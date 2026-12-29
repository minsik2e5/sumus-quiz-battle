// V13.269 듣기(고등 학습 → 듣기) 규칙 한 곳. 화면(public/listen.js · modules/teacher-listen.js)과 서버(server/listen.mjs)가 함께 쓴다.
// 이 파일에는 시험 문제 · 대본 · 정답 · 음원이 없다(저장소가 공개라서). 자료는 선생님이 .listen 파일로 올리고 비공개 보관함에만 있다.
//
// 문항(item) = 음원 하나. 16~17번처럼 음원 하나에 문제가 둘이면 n: 16, k: '35'(정답 두 자리).
export const LISTEN = {
  SETS_MAX: 20, ITEMS_MAX: 40, AUDIO_MAX: 4 * 1024 * 1024, SCRIPT_MAX: 40000, GAPS_MAX: 8,
  LINK_MS: 10 * 60000,      // 음원 · 대본 주소가 살아 있는 시간
  UPLOAD_MS: 60 * 60000     // 자료 올리기 주소가 살아 있는 시간
};
export const CONF = { o: ['○', '확실해요'], t: ['△', '헷갈려요'], x: ['✕', '찍었어요'] };
export const GAP_NAMES = { p: '고르기', w: '단어 쓰기', c: '덩어리 쓰기' };
export const SPEAK_NAMES = ['', '멈추고 따라 하기', '보며 동시에', '덮고 동시에', '녹음 비교'];
export const SELF_CHECKS = ['끊는 곳', '이어지는 소리', '속도'];

export const setIdOk = id => /^[a-z0-9]{1,12}$/.test(String(id));
export const lastNo = item => Number(item.n) + String(item.k).length - 1;
export const itemLabel = item => String(item.k).length > 1 ? `${item.n}~${lastNo(item)}번` : `${item.n}번`;
// 번호로 문항 찾기(17번 QR은 16~17번 문항을 연다).
export const findItem = (set, n) => (set?.items || []).find(x => Number(n) >= x.n && Number(n) <= lastNo(x)) || null;
// QR 주소 /?go=listen-g1-1 → { set: 'g1', n: 1 }
export function parseListenGo(go) {
  const m = /^listen-([a-z0-9]{1,12})-(\d{1,2})$/.exec(String(go || ''));
  return m ? { set: m[1], n: Number(m[2]) } : null;
}
// 문제 하나의 결과: 맞음 O · 찍어서 맞음 G(틀린 것으로 셈) · 틀림 X · 아직 '.'
export function resultOf(item, rec, i = 0) {
  if (!rec) return '.';
  if (String(rec.a)[i] !== String(item.k)[i]) return 'X';
  return rec.c === 'x' ? 'G' : 'O';
}
export const solidItem = (item, rec) => [...String(item.k)].every((_, i) => resultOf(item, rec, i) === 'O');

// 빈칸 채점: 대소문자 · 문장부호 · 따옴표 모양은 보지 않는다.
export const gapNorm = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
export const gapOk = (typed, answer) => !!gapNorm(typed) && gapNorm(typed) === gapNorm(answer);
export const gapHint = answer => String(answer).split(' ').map(w => w[0] + ' _'.repeat(Math.max(0, w.length - 1))).join('   ');

// ---------- 자료 파일(.listen) ----------
// 'SVLP1' + 머리 길이(4바이트, 큰 쪽 먼저) + 머리 JSON + 음원을 차례로 이은 것.
// 머리: { id, title, lv, items: [{ n, k, t, p, size, script? }] }
export const PACK_MAGIC = 'SVLP1';
export function buildPack(head, audios) {
  const text = new TextEncoder().encode(JSON.stringify({ ...head, items: head.items.map((x, i) => ({ ...x, size: audios[i].length })) }));
  const out = new Uint8Array(9 + text.length + audios.reduce((n, a) => n + a.length, 0));
  out.set(new TextEncoder().encode(PACK_MAGIC), 0);
  new DataView(out.buffer).setUint32(5, text.length);
  out.set(text, 9);
  let at = 9 + text.length;
  for (const a of audios) { out.set(a, at); at += a.length; }
  return out;
}
export function readPack(buffer) {
  const bytes = new Uint8Array(buffer), bad = () => { throw new Error('듣기 자료 파일(.listen)이 아니거나 파일이 잘렸어요.'); };
  if (bytes.length < 10 || new TextDecoder().decode(bytes.subarray(0, 5)) !== PACK_MAGIC) bad();
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(5);
  let head;
  try { head = JSON.parse(new TextDecoder().decode(bytes.subarray(9, 9 + size))); } catch { bad(); }
  let at = 9 + size;
  const items = (head.items || []).map(({ size: n, script, ...item }) => { const audio = bytes.subarray(at, at + Number(n)); at += Number(n); return { ...item, audio, script: script || null }; });
  if (!items.length || at !== bytes.length) bad();
  return { id: head.id, title: head.title, lv: head.lv, items };
}
// 서버에 보내는 목록(정답 · 제목 · 쪽 · 빈칸 답). 음원과 대본은 보관함으로 따로 간다.
export const packMeta = pack => ({
  id: pack.id, title: pack.title, lv: pack.lv,
  items: pack.items.map(x => ({ n: x.n, k: String(x.k), t: x.t, p: x.p || 0, ...(x.script ? { b: x.script.gaps.map(g => g.a) } : {}) }))
});
