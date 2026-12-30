// V13.269 듣기 서버 쪽(고등 학습 → 듣기). 종이 연습지의 QR과 이어진다.
//
// 어디에 무엇이 있나:
//   - 음원 · 대본 문장: 메인 상태에 두지 않는다. 따로 된 보관함 객체(cloudflare/listen-store.mjs)에만 있고, 이 파일은 "어떤 주소를 만들지"만
//     _listen으로 알려 준다. 워커가 10분짜리 서명 주소를 붙인다. 저장소가 공개라서 자료를 코드에 넣지 않는다.
//   - state.listenSets [{ id, title, lv, on, at, items: [{ n, k: 정답, t: 제목, p: 연습지 쪽, b?: [빈칸 답] }] }] 최대 20개 × 40문항.
//   - 학생 기록 p.listen { [자료 id]: { [문항 번호]: { a: 낸 답, c: 확신도 o·t·x, n: 들은 횟수, s: 1 답 냄 · 2 정답 봄 · 3 끝냄, m?: 놓친 빈칸, f?: 스스로 다르다고 한 것, at } } }
//     문항마다 한 칸이라 끝없이 쌓이지 않는다(한 칸 약 50바이트). 처음 낸 답은 바뀌지 않는다.
// 정답은 학생이 답을 내고 "종이 뒷면을 끝냈어요"에 표시한 뒤에만 보낸다. 코인 · 경험치는 주지 않는다(1차).
import { LISTEN, CONF, setIdOk, findItem, solidItem, itemLabel } from '../public/modules/listen-rules.js';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export const listenStudent = p => p?.role === 'student' && (p.division || (/^중/.test(String(p.class_name || '')) ? 'middle' : 'high')) === 'high';
const openSets = state => (state.listenSets || []).filter(s => s.on);
const recOf = (p, set, item) => p.listen?.[set.id]?.[item.n] || null;

function pick(state, p, body) {
  if (!listenStudent(p)) fail('듣기는 고등부 학생만 할 수 있어요.', 403);
  const set = openSets(state).find(s => s.id === String(body?.set || ''));
  if (!set) fail('아직 열리지 않은 듣기 자료예요. 선생님께 물어보세요.', 404);
  const item = findItem(set, body?.n);
  if (!item) fail('듣기 문항을 찾지 못했어요. QR을 다시 찍어 주세요.', 404);
  return { set, item, rec: recOf(p, set, item) };
}
// 학생에게 보이는 기록. 정답 여부는 정답을 연 뒤에만.
const recView = (item, rec) => rec ? { a: rec.a, c: rec.c, n: rec.n, s: rec.s, ...(rec.s >= 2 ? { solid: solidItem(item, rec) } : {}), ...(rec.s >= 3 && item.b ? { m: rec.m || [] } : {}) } : null;
const itemView = (item, rec) => ({ n: item.n, q: String(item.k).length, label: itemLabel(item), t: item.t, p: item.p, gaps: item.b?.length || 0, rec: recView(item, rec) });

// 첫 화면: 열린 자료가 있는 고등부 학생만 { total, done }. 없으면 null(카드가 안 보인다).
export function listenHome(state, p) {
  if (!listenStudent(p)) return null;
  const sets = openSets(state);
  if (!sets.length) return null;
  return { total: sets.reduce((n, s) => n + s.items.length, 0), done: sets.reduce((n, s) => n + s.items.filter(x => recOf(p, s, x)?.s >= 3).length, 0) };
}
export function listenList(state, p) {
  if (!listenStudent(p)) fail('듣기는 고등부 학생만 할 수 있어요.', 403);
  return { sets: openSets(state).map(s => ({ id: s.id, title: s.title, lv: s.lv, items: s.items.map(x => itemView(x, recOf(p, s, x))) })) };
}
// 문항 하나. 음원 주소는 늘, 대본 문장(빈칸 · 따라 말하기) 주소와 정답은 정답을 연 뒤에만.
function itemReply(set, item, rec) {
  const open = rec?.s >= 2;
  return { set: { id: set.id, title: set.title, lv: set.lv }, item: itemView(item, rec), ...(open ? { key: item.k } : {}),
    _listen: { audio: [set.id, item.n], ...(open && item.b ? { script: [set.id, item.n] } : {}) } };
}
export function listenItem(state, p, body) { const { set, item, rec } = pick(state, p, body); return itemReply(set, item, rec); }

export function listenAnswer(state, p, body, now = Date.now()) {
  const { set, item, rec } = pick(state, p, body);
  if (rec) return { ...itemReply(set, item, rec), again: true }; // 처음 낸 답만 남긴다(다시 보내도 같은 결과)
  const a = String(body.a ?? '');
  if (!new RegExp(`^[1-5]{${String(item.k).length}}$`).test(a)) fail('답을 골라 주세요.');
  if (!Object.hasOwn(CONF, String(body.c))) fail('얼마나 확실한지 골라 주세요.');
  const mine = (p.listen ||= {}), box = (mine[set.id] ||= {});
  box[item.n] = { a, c: String(body.c), n: Math.max(1, Math.min(99, Math.floor(Number(body.plays) || 1))), s: 1, at: now };
  return itemReply(set, item, box[item.n]);
}
export function listenOpen(state, p, body) {
  const { set, item, rec } = pick(state, p, body);
  if (!rec) fail('먼저 듣고 답을 내 주세요.', 409);
  if (rec.s < 2) rec.s = 2;
  return itemReply(set, item, rec);
}
const picks = (value, size) => [...new Set((Array.isArray(value) ? value : []).slice(0, 20).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < size))].sort((a, b) => a - b);
export function listenDone(state, p, body, now = Date.now()) {
  const { set, item, rec } = pick(state, p, body);
  if (!rec || rec.s < 2) fail('먼저 정답을 확인해 주세요.', 409);
  if (rec.s >= 3) return { ...itemReply(set, item, rec), again: true }; // 다시 연습해도 처음 기록은 그대로
  const missed = picks(body.missed, item.b?.length || 0), self = picks(body.self, 3);
  Object.assign(rec, { s: 3, at: now }, body.skip === true && set.lv === 5 && solidItem(item, rec) ? { k: 1 } : {}, missed.length ? { m: missed } : {}, self.length ? { f: self } : {});
  return { ...itemReply(set, item, rec), first: true };
}

// ---------- 선생님 ----------
// 자료 목록 등록(관리자). 음원은 이 뒤에 보관함으로 바로 올리고, 다 올라간 것을 확인한 뒤 열 수 있다.
export function listenSave(state, body, now = Date.now()) {
  const id = String(body?.id || ''), title = text(body?.title, 30), lv = Number(body?.lv);
  if (!setIdOk(id) || !title || ![1, 2, 3, 4, 5].includes(lv)) fail('듣기 자료 파일의 이름 · 단계를 확인해 주세요.');
  const items = (Array.isArray(body.items) ? body.items : []).map(x => ({
    n: Number(x?.n), k: String(x?.k ?? ''), t: text(x?.t, 40), p: Math.max(0, Math.min(999, Math.floor(Number(x?.p) || 0))),
    ...(Array.isArray(x?.b) && x.b.length ? { b: x.b.slice(0, LISTEN.GAPS_MAX).map(w => text(w, 60)) } : {})
  })).sort((a, b) => a.n - b.n);
  const ok = items.length && items.length <= LISTEN.ITEMS_MAX && items.every((x, i) => Number.isInteger(x.n) && x.n >= 1 && x.n <= 99 && /^[1-5]{1,3}$/.test(x.k) && x.t && (!i || x.n > items[i - 1].n + items[i - 1].k.length - 1));
  if (!ok) fail('듣기 자료 파일의 문항을 확인해 주세요.');
  const sets = (state.listenSets ||= []), at = sets.findIndex(s => s.id === id);
  if (at < 0 && sets.length >= LISTEN.SETS_MAX) fail(`듣기 자료는 ${LISTEN.SETS_MAX}개까지 둘 수 있어요.`, 409);
  // 같은 이름으로 다시 올리면 목록만 바꾼다. 학생 기록은 그대로. 음원을 새로 다 올릴 때까지는 닫아 둔다.
  const set = { id, title, lv, on: false, at: now, items };
  if (at < 0) sets.push(set); else sets[at] = set;
  return { set: setRow(set), _listen: { upload: [id, now] } };
}
const setRow = s => ({ id: s.id, title: s.title, lv: s.lv, on: !!s.on, at: s.at, count: s.items.length });
// stored: 보관함에 있는 [문항 번호, 올린 판](워커가 확인해서 넣는다). 이번에 등록한 판(set.at)의 음원 · 대본만 센다:
// 다시 올리다 끊기면 옛 음원과 새 정답이 섞이므로 열지 않는다.
export function listenSwitch(state, body, stored) {
  const set = (state.listenSets || []).find(s => s.id === String(body?.id || ''));
  if (!set) fail('듣기 자료를 찾지 못했어요.', 404);
  if (body.on === true) {
    const now = list => new Set((list || []).filter(x => x[1] === set.at).map(x => x[0])), have = now(stored?.audio), text = now(stored?.script);
    const missing = set.items.filter(x => !have.has(x.n) || (x.b && !text.has(x.n)));
    if (missing.length) fail(`아직 올라가지 않은 음원이 있어요: ${missing.slice(0, 5).map(itemLabel).join(', ')}${missing.length > 5 ? ` 외 ${missing.length - 5}개` : ''}. 자료 파일을 다시 올려 주세요.`, 409);
  }
  set.on = body.on === true;
  return { set: setRow(set) };
}
// 결과표(보기 GET). students: 맡은 학교의 고등부 학생. 기록이 있는 학생만 줄로 보낸다.
export function listenTable(state, students, query = {}) {
  const sets = state.listenSets || [], set = sets.find(s => s.id === String(query.set || '')) || sets.find(s => s.on) || sets[0] || null;
  if (!set) return { sets: [], set: null, rows: [], students: students.length };
  const rows = students.filter(p => p.listen?.[set.id] && Object.keys(p.listen[set.id]).length)
    .map(p => ({ id: p.id, name: p.display_name, school_id: p.school_id, class_name: p.class_name, r: p.listen[set.id] }))
    .sort((a, b) => String(a.class_name).localeCompare(String(b.class_name), 'ko') || String(a.name).localeCompare(String(b.name), 'ko'));
  return { sets: sets.map(setRow), set: { ...setRow(set), items: set.items }, rows: rows.slice(0, 200), more: Math.max(0, rows.length - 200), students: students.length };
}
