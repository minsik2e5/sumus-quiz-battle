// 말랑 워드 레이스 — Workers 진입점. 방 하나 = Durable Object 하나 (idFromName(code)).
export { GameRoom } from './room.js';
export { Academy } from './academy.js';
import { STATIC } from './static.gen.js';

// 정적 파일: 번들에 들어 있는 public/ 파일을 돌려준다 (소리 파일은 base64 → 바이트, 한 번만 풀어서 캐시)
const BIN = new Map();
function serveStatic(path) {
  if (path === '/') path = '/index.html';
  else if (path === '/host' || path === '/host/') path = '/host.html';
  else if (path === '/play' || path === '/play/') path = '/play.html';
  else if (path === '/teacher' || path === '/teacher/') path = '/teacher.html';
  else if (path === '/me' || path === '/me/') path = '/me.html';
  const f = STATIC[path];
  if (!f) return new Response('찾을 수 없어요', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  let body = f.body;
  if (f.bin) { body = BIN.get(path); if (!body) { body = Uint8Array.from(atob(f.body), (c) => c.charCodeAt(0)); BIN.set(path, body); } }
  const cache = path.startsWith('/vendor/') || path.startsWith('/sounds/') ? 'public, max-age=86400' : 'no-cache';
  return new Response(body, { headers: { 'content-type': f.type, 'cache-control': cache } });
}

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const roomStub = (env, code) => env.ROOM.get(env.ROOM.idFromName(code));

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/health') return json({ ok: true });

    // 비공개 지문 묶음: 선생님 로그인한 경우에만
    if (path === '/api/teacher/packs' && request.method === 'GET') {
      const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const stub = env.ACADEMY.get(env.ACADEMY.idFromName('academy'));
      const ok = await (await stub.fetch('https://academy/internal/teacher', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) })).json();
      if (!ok.ok) return json({ error: '선생님 로그인이 필요해요' }, 401);
      const packs = env.CONTENT ? await env.CONTENT.get('packs', 'json') : null;
      return json({ packs: packs || [] });
    }

    // 명단 · 썸어스 포인트 (학원 전체 Durable Object 하나)
    if (path.startsWith('/api/teacher/') || path.startsWith('/api/student/') || path.startsWith('/api/academy/')) {
      const stub = env.ACADEMY.get(env.ACADEMY.idFromName('academy'));
      return stub.fetch(new Request(`https://academy${path}${url.search}`, request));
    }

    // 새 방: 빈 4자리 코드를 찾을 때까지 DO 에 물어본다
    if (path === '/api/room' && request.method === 'POST') {
      for (let i = 0; i < 25; i++) {
        const code = String(1000 + Math.floor(Math.random() * 9000));
        const res = await roomStub(env, code).fetch(`https://room/claim?code=${code}`, { method: 'POST' });
        const out = await res.json();
        if (out.ok) return json({ code, hostKey: out.hostKey });
      }
      return json({ error: '방을 만들 수 없어요. 잠시 후 다시 해 주세요' }, 503);
    }

    let m = path.match(/^\/api\/room\/(\d{4})$/);
    if (m && request.method === 'GET') {
      const res = await roomStub(env, m[1]).fetch(`https://room/info?code=${m[1]}`);
      return json(await res.json());
    }

    m = path.match(/^\/ws\/(\d{4})$/);
    if (m) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
      const q = new URLSearchParams();
      q.set('code', m[1]);
      q.set('role', url.searchParams.get('role') === 'host' ? 'host' : 'player');
      q.set('key', (url.searchParams.get('key') || '').slice(0, 64));
      q.set('origin', url.origin); // joinUrl 은 요청한 주소 기준
      return roomStub(env, m[1]).fetch(new Request(`https://room/ws?${q}`, request));
    }

    m = path.match(/^\/p\/(\d{4})\/?$/);
    if (m) return Response.redirect(`${url.origin}/play?code=${m[1]}`, 302);

    if (path.startsWith('/api/') || path.startsWith('/ws/')) return json({ error: 'not found' }, 404);
    return serveStatic(path);
  },
};

