// V13.253 공용 단어장(학교마다 복사하지 않는 책): 능률VOCA 어원편(고등, 2025 개정) 3,001단어.
// 첫 화면(/bootstrap)에는 단원 목록과 단원별 표제어(h) · 파생어(d) 개수만 온다(A.data.shared_books).
// 단어는 단원을 고를 때 그 단원만 GET /api/shared-words로 받고, 이 화면에서는 다시 묻지 않는다(아래 cache).
// 표제어만 · 파생어만: 범위 이름 뒤에 @h · @d를 붙여 서버에 보낸다('DAY 01@h'). 서버가 이 이름으로 다시 거른다.
// 이 파일은 칩 · 폴더 · 단원 불러오기를 작게 나눠 둔 것이라, 학습 화면 범위 고르기 구조가 바뀌어도 그대로 가져다 쓸 수 있다.
import { api, esc } from './ui.js';
import { gradeOfClass } from './school-classes.js';

export const KIND_LABEL = { h: '표제어', d: '파생어' };
export const SHARED_PERIOD = 'etym';
// 'DAY 01@h' → { base: 'DAY 01', kind: 'h' }
export function splitCode(code) {
  const m = /^(.*)@([hd])$/.exec(String(code ?? ''));
  return m ? { base: m[1], kind: m[2] } : { base: String(code ?? ''), kind: '' };
}

// 이 화면(학생, 또는 선생님이 고른 대상 학년)에 보이는 공용 책. 선생님 중학교 화면의 책은 grade: '예비고1'이라 그 대상에서만.
export function sharedBooks(A, grade = null) {
  return (A.data?.shared_books || []).filter(book => !book.grade || gradeOfClass(grade) === book.grade);
}
// 단원 찾기(범위 이름 → { book, unit }). 첫 화면 데이터가 바뀌면 다시 만든다.
const unitMaps = new WeakMap();
function unitMap(A) {
  const list = A.data?.shared_books || [];
  let map = unitMaps.get(list);
  if (!map) {
    map = new Map();
    for (const book of list) for (const unit of book.units || []) map.set(unit.code, { book, unit });
    unitMaps.set(list, map);
  }
  return map;
}
export const sharedUnitOf = (A, code) => unitMap(A).get(splitCode(code).base) || null;
export const isSharedCode = (A, code) => !!sharedUnitOf(A, code);
export const sharedUnitCodes = (A, grade = null) => sharedBooks(A, grade).flatMap(book => (book.units || []).map(unit => unit.code));
export const hasSharedUnits = A => (A.data?.shared_books || []).some(book => (book.units || []).length);
export const sharedPeriodLabel = A => (A.data?.shared_books || [])[0]?.period_label || '능률VOCA 어원편';
// 단원 설명(혼동 1 → 접사에 따라 뜻이 달라지는 혼동 어휘 1).
export const sharedUnitDesc = (A, code) => sharedUnitOf(A, code)?.unit?.desc || '';

// 단원의 단어 수: kind를 주면 그 유형만. 'DAY 01@h'처럼 이름에 유형이 있으면 그것을 쓴다.
export function sharedCount(A, code, kind = '') {
  const hit = sharedUnitOf(A, code);
  if (!hit) return 0;
  const k = splitCode(code).kind || kind;
  return k === 'h' ? Number(hit.unit.h || 0) : k === 'd' ? Number(hit.unit.d || 0) : Number(hit.unit.h || 0) + Number(hit.unit.d || 0);
}

/* ---------- 표제어 · 파생어 칩 ---------- */
export const chosenKind = A => (A.wordKind === 'h' || A.wordKind === 'd' ? A.wordKind : '');
const sharedOf = (A, codes) => (codes || []).map(String).filter(code => isSharedCode(A, code));
const sum = (A, codes, kind) => codes.reduce((n, code) => n + sharedCount(A, splitCode(code).base, kind), 0);
// 칩을 보일지: 고른 범위에 공용 단원이 있고 파생어가 하나라도 있을 때(혼동 단원만이면 숨김).
export const kindChipsShown = (A, codes) => { const shared = sharedOf(A, codes); return shared.length > 0 && sum(A, shared, 'd') > 0; };
// 지금 쓰는 유형: 칩이 숨겨졌거나 고른 범위에 그 유형이 0개면 전체('').
export function effectiveKind(A, codes) {
  const kind = chosenKind(A), shared = sharedOf(A, codes);
  if (!kind || !kindChipsShown(A, codes)) return '';
  return sum(A, shared, kind) > 0 ? kind : '';
}
// 서버에 보낼 범위 이름: 공용 단원에 유형을 붙이고(그 유형이 0개인 단원은 뺀다), 학교 범위는 그대로.
export function withKind(A, codes) {
  const kind = effectiveKind(A, codes);
  if (!kind) return (codes || []).map(String);
  return (codes || []).map(String).flatMap(code => !isSharedCode(A, code) ? [code] : sharedCount(A, splitCode(code).base, kind) > 0 ? [`${splitCode(code).base}@${kind}`] : []);
}
// 범위들의 단어 수(유형 반영). count(code)는 학교 범위 단어 수를 세는 함수.
export const kindTotal = (A, codes, count) => withKind(A, codes).reduce((n, code) => n + (isSharedCode(A, code) ? sharedCount(A, code) : count(code)), 0);
// [전체] [표제어만] [파생어만] 한 줄. 고른 범위에 그 유형이 0개면 누를 수 없다. attr: 누를 때 app.js가 읽는 data- 이름.
export function kindChips(A, codes, { attr = 'data-word-kind', label = '단어 종류', extra = '' } = {}) {
  if (!kindChipsShown(A, codes)) return '';
  const shared = sharedOf(A, codes), now = effectiveKind(A, codes);
  const chip = (kind, text) => {
    const n = kind ? sum(A, shared, kind) : sum(A, shared, '');
    const off = kind && !n;
    return `<button type="button" ${extra} ${attr}="${kind || 'all'}" class="${now === kind ? 'selected' : ''}" aria-pressed="${now === kind}" ${off ? 'disabled' : ''}>${text}<small>${n}</small></button>`;
  };
  return `<div class="segment word-kind-chips-v13253" role="group" aria-label="${esc(label)}">${chip('', '전체')}${chip('h', '표제어만')}${chip('d', '파생어만')}</div>`;
}
export function setKind(A, value) { A.wordKind = value === 'h' || value === 'd' ? value : ''; }

/* ---------- 단원 단어 불러오기 (GET, 이 화면에서 한 번) ---------- */
const cache = new Map(), pending = new Map();
const keyOf = (book, unit) => `${book}|${unit}`;
export function loadedUnit(A, code) {
  const hit = sharedUnitOf(A, code);
  return hit ? cache.get(keyOf(hit.book.id, hit.unit.code)) || null : null;
}
export const isUnitLoaded = (A, code) => !!loadedUnit(A, code);
// 범위 하나의 단어(불러온 것만). 이름에 유형이 있으면 그 유형만.
export function sharedWords(A, code) {
  const data = loadedUnit(A, code), kind = splitCode(code).kind;
  if (!data) return [];
  return kind ? data.words.filter(word => word.kind === kind) : data.words;
}
export const loadedSharedWords = A => [...cache.values()].flatMap(data => data.words);
export async function loadUnit(A, code) {
  const hit = sharedUnitOf(A, code);
  if (!hit) return null;
  const key = keyOf(hit.book.id, hit.unit.code);
  if (cache.has(key)) return cache.get(key);
  if (!pending.has(key)) {
    pending.set(key, api(`/shared-words?book=${encodeURIComponent(hit.book.id)}&unit=${encodeURIComponent(hit.unit.code)}`).then(data => {
      cache.set(key, data);
      if (data?.mastery) { A.sharedMastery ||= {}; A.sharedMastery[hit.unit.code] = data.mastery; }
      return data;
    }).finally(() => pending.delete(key)));
  }
  return pending.get(key);
}
export const loadUnits = (A, codes) => Promise.all(sharedOf(A, codes).map(code => loadUnit(A, code)));
// 화면을 그리다가 아직 안 받은 단원이 있으면 받고 나서 한 번 다시 그린다(같은 단원은 한 번만 묻는다).
export function ensureUnit(A, code, redraw) {
  if (!isSharedCode(A, code) || isUnitLoaded(A, code)) return true;
  const hit = sharedUnitOf(A, code), key = keyOf(hit.book.id, hit.unit.code);
  if (!pending.has(key)) loadUnit(A, code).then(() => redraw?.()).catch(error => { A.sharedLoadError = error?.message || '단어를 불러오지 못했어요.'; redraw?.(); });
  return false;
}
// 단원 정복 상태(범위 칩의 정답률)는 그 단원을 처음 받을 때 것이다. 앱을 다시 열면 새로 받는다.
// 파생어 줄에 붙이는 "progress →".
export const headLine = word => word?.kind === 'd' && word.head ? `<span class="ne-head-v13253">${esc(word.head)} →</span>` : '';
export const loadingCard = () => '<div class="ne-loading-v13253" role="status"><span aria-hidden="true"></span>단어를 불러오는 중…</div>';
