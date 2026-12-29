// V13.269 듣기 자료 보관함: 음원과 대본 문장. 메인 상태 객체와 따로 된 Durable Object 하나(이름 'main')라서
// 음원을 받는 동안 다른 학생의 저장이 기다리지 않고, 메인 상태 크기도 늘지 않는다.
//
// 길: /api/listen/media/<자료>/<문항>?k=a|s|u&e=<끝나는 시각>&s=<서명>   k: a 음원 받기 · s 대본 문장 받기 · u 자료 올리기
//   - 서명 주소는 로그인한 학생 · 관리자에게 메인 객체가 만들어 준다(받기 10분, 올리기 1시간). 서명이 없거나 지났으면 403.
//   - 주소에는 자료 번호 · 문항 번호 · 시각만 있다(학생 정보 없음).
//   - 워커가 서명을 확인한 뒤에만 이 객체를 부른다(verifyListen).
import { LISTEN, setIdOk } from '../public/modules/listen-rules.js';

export const LISTEN_PATH = /^\/api\/listen\/media\/([a-z0-9]{1,12})\/(\d{1,2})$/;
const CHUNK = 512 * 1024; // 한 줄 상한(2MB)보다 작게 나눈다
const enc = new TextEncoder();
const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

async function hmacKey(env) {
  if (!env.VOCA_STATE_SECRET) throw new Error('listen secret missing');
  return crypto.subtle.importKey('raw', enc.encode(`${env.VOCA_STATE_SECRET}:listen`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const message = (kind, set, n, until, ver) => enc.encode(`${kind}|${set}|${n}|${until}|${ver}`);
const hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
async function link(env, kind, set, n, until, ver = 0) {
  return `/api/listen/media/${set}/${n}?k=${kind}&e=${until}${ver ? `&v=${ver}` : ''}&s=${hex(await crypto.subtle.sign('HMAC', await hmacKey(env), message(kind, set, n, until, ver)))}`;
}
// 메인 객체의 답(_listen)에 주소를 붙인다. 자료 올리기는 자료마다 서명 하나(문항 번호 0)로 모든 문항을 올린다.
// v는 등록한 판(set.at): 끊긴 채 섞인 옛 음원을 새 자료로 세지 않게 줄마다 적어 둔다.
export async function attachListenLinks(env, result, now = Date.now()) {
  const want = result?._listen;
  if (!want) return result;
  delete result._listen;
  if (want.audio) result.audio = await link(env, 'a', ...want.audio, now + LISTEN.LINK_MS);
  if (want.script) result.script = await link(env, 's', ...want.script, now + LISTEN.LINK_MS);
  if (want.upload) result.upload = await link(env, 'u', want.upload[0], 0, now + LISTEN.UPLOAD_MS, want.upload[1]);
  return result;
}
export async function verifyListen(env, url, method, now = Date.now()) {
  const m = LISTEN_PATH.exec(url.pathname), kind = url.searchParams.get('k') || '', until = Number(url.searchParams.get('e')), sign = url.searchParams.get('s') || '', ver = Number(url.searchParams.get('v') || 0);
  if (!m || !setIdOk(m[1]) || !/^[0-9a-f]{64}$/.test(sign) || !Number.isInteger(until)) return null;
  if (method === 'PUT' ? kind !== 'u' : !(method === 'GET' && (kind === 'a' || kind === 's'))) return null;
  const bytes = Uint8Array.from(sign.match(/../g), x => parseInt(x, 16));
  if (!await crypto.subtle.verify('HMAC', await hmacKey(env), bytes, message(kind, m[1], kind === 'u' ? 0 : m[2], until, ver)) || until < now) return null;
  return { set: m[1], n: Number(m[2]), kind, ver };
}
// 워커가 부르는 문: 서명 확인 → 보관함.
export async function listenMedia(request, env, url) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && new URL(origin).host !== url.host)) return json({ error: '허용되지 않은 요청입니다.' }, 403);
  const ok = await verifyListen(env, url, request.method);
  if (!ok) return json({ error: '주소가 오래됐어요. 문항을 다시 열어 주세요.' }, 403);
  const what = url.searchParams.get('w') === 's' ? 's' : 'a';
  const max = what === 's' ? LISTEN.SCRIPT_MAX : LISTEN.AUDIO_MAX;
  if (ok.kind === 'u' && !(Number(request.headers.get('content-length') || 0) <= max)) return json({ error: '파일이 너무 커요.' }, 413);
  const stub = env.LISTEN_STORE.get(env.LISTEN_STORE.idFromName('main'));
  const at = `https://listen/${ok.set}/${ok.n}/${ok.kind === 'u' ? `${what}/${ok.ver}` : ok.kind}`;
  return ok.kind === 'u' ? stub.fetch(at, { method: 'PUT', body: await request.arrayBuffer() }) : stub.fetch(at);
}
// 자료를 열기 전에 메인 객체가 묻는다: 어떤 문항이 올라와 있나.
export async function listenStored(env, set) {
  if (!setIdOk(set)) return null;
  const res = await env.LISTEN_STORE.get(env.LISTEN_STORE.idFromName('main')).fetch(`https://listen/${set}`);
  return res.ok ? res.json() : null;
}

export class ListenStore {
  constructor(ctx) {
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS listen_media (set_id TEXT NOT NULL, n INTEGER NOT NULL, kind TEXT NOT NULL, part INTEGER NOT NULL, ver INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (set_id, n, kind, part)) WITHOUT ROWID');
  }
  async fetch(request) {
    try {
      const [, set, n, kind, ver] = new URL(request.url).pathname.split('/');
      if (!n) {
        const rows = this.sql.exec('SELECT n, kind, ver FROM listen_media WHERE set_id = ? AND part = 0', set).toArray();
        return json({ audio: rows.filter(r => r.kind === 'a').map(r => [r.n, r.ver]), script: rows.filter(r => r.kind === 's').map(r => [r.n, r.ver]) });
      }
      if (request.method === 'PUT') return await this.put(set, Number(n), kind, Number(ver), new Uint8Array(await request.arrayBuffer()));
      const parts = this.sql.exec('SELECT data FROM listen_media WHERE set_id = ? AND n = ? AND kind = ? ORDER BY part', set, Number(n), kind).toArray().map(r => new Uint8Array(r.data));
      if (!parts.length) return json({ error: '음원을 찾지 못했어요. 선생님께 알려 주세요.' }, 404);
      const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
      let at = 0;
      for (const p of parts) { out.set(p, at); at += p.length; }
      return new Response(out, { headers: { 'Content-Type': kind === 's' ? 'application/json; charset=utf-8' : 'audio/mpeg', 'Content-Length': String(out.length) } });
    } catch (error) {
      console.error('[listen-store]', error?.message);
      return json({ error: '듣기 자료를 읽지 못했어요. 잠시 후 다시 해 주세요.' }, 500);
    }
  }
  async put(set, n, kind, ver, bytes) {
    if (!bytes.length || bytes.length > (kind === 's' ? LISTEN.SCRIPT_MAX : LISTEN.AUDIO_MAX)) return json({ error: '파일 크기를 확인해 주세요.' }, 413);
    const mp3 = (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) || (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33);
    if (kind === 'a' && !mp3) return json({ error: 'MP3 음원만 올릴 수 있어요.' }, 415);
    if (kind === 's') { try { const s = JSON.parse(new TextDecoder().decode(bytes)); if (!Array.isArray(s.gaps) || !s.lines || !s.speak) throw 0; } catch { return json({ error: '대본 자료의 형식을 확인해 주세요.' }, 415); } }
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM listen_media WHERE set_id = ? AND n = ? AND kind = ?', set, n, kind).toArray();
      for (let i = 0, part = 0; i < bytes.length; i += CHUNK, part += 1) this.sql.exec('INSERT INTO listen_media (set_id, n, kind, part, ver, data) VALUES (?, ?, ?, ?, ?, ?)', set, n, kind, part, ver, bytes.slice(i, i + CHUNK)).toArray();
    });
    return json({ ok: true, size: bytes.length });
  }
}
