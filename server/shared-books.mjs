// V13.253 공용 단어장(학교마다 복사하지 않는 책): 능률VOCA 어원편(고등, 2025 개정) 3,001단어.
// 거르는 규칙은 이 파일 한 곳(sharedBookVisible)이다.
//   shared: 'high' → 고등부 모든 학교(앞으로 생길 고등학교 포함) + 예비고1 반(지금 원일중 · 단원중 안). 중2 · 중3에는 안 보인다.
// 학교 책(allBooks)과 섞지 않는다: 학교 책 · 범위 · 단어 수, 첫 화면 단어 목록, 오늘의 추천 학습 · 몬스터 · 칭호 범위 수는 전과 같다.
// 이 책은 범위를 골라야만 쓰인다(scopedWords · 고른 단어 id).
//
// 렉 방지:
//   - 첫 화면(bootstrap)에는 단원 목록과 단원별 표제어/파생어 개수만(sharedBooksForClient, 약 3KB).
//   - 단어는 단원을 고를 때 GET /api/shared-words로 그 단원만(sharedUnitPayload, 단원마다 한 번 만들어 둠). 정답 인정 목록은 안 보낸다.
//   - 단어 찾기는 id · 단원 Map(처음 한 번 만듦)이라 3,001개를 훑지 않는다.
//
// 표제어 · 파생어 고르기: 범위 이름 뒤에 @h(표제어만) · @d(파생어만)를 붙인다('DAY 01@h').
// 서버는 화면이 보낸 단어를 믿지 않고 이 이름으로 다시 거른다(scopedWords). 시험 · 과제는 범위 이름을 그대로 저장하므로
// 나중에 문제를 만들 때도 같은 유형만 나온다.
import { neEtymBook } from './ne-etym-vocab.mjs';
import { gradeOfClass, schoolClasses } from '../public/modules/school-classes.js';

export const SHARED_BOOKS = [neEtymBook];
export const SHARED_PERIOD_LABEL = { etym: '능률VOCA 어원편' };
export const WORD_KINDS = { h: '표제어', d: '파생어' };
const PREHIGH = '예비고1';

// 예비고1 반이 있는 학교(지금 원일중 · 단원중)인지: 선생님 화면에 예비고1용으로 보여 줄 때.
export const schoolHasPrehigh = school => !!school && schoolClasses(school).includes(PREHIGH);
// 이 책이 이 학교 · 반(학년)에게 보이는가. grade가 없으면(고등 선생님 · 고등 '전체' 대상) 고등학교에만 보인다.
export function sharedBookVisible(book, school, grade = null) {
  if (!book?.shared || !school) return false;
  if (book.shared !== 'high') return false;
  if (school.division === 'high') return true;
  return gradeOfClass(grade) === PREHIGH;
}
export const visibleSharedBooks = (school, grade = null) => SHARED_BOOKS.filter(book => sharedBookVisible(book, school, grade));

// 'DAY 01@h' → { base: 'DAY 01', kind: 'h' }. @가 없으면 kind ''(전체).
export function splitSharedCode(code) {
  const text = String(code ?? '');
  const m = /^(.*)@([hd])$/.exec(text);
  return m ? { base: m[1], kind: m[2] } : { base: text, kind: '' };
}

// 책마다 한 번: id → 단어, 단원 → 단어 목록, 단원 요약(표 · 파 개수 · 설명).
const indexes = new WeakMap();
function bookIndex(book) {
  let idx = indexes.get(book);
  if (!idx) {
    const byId = new Map(), byUnit = new Map();
    for (const word of book.words) {
      byId.set(word.id, word);
      if (!byUnit.has(word.range_code)) byUnit.set(word.range_code, []);
      byUnit.get(word.range_code).push(word);
    }
    const units = book.units.map(({ code, desc }) => {
      const list = byUnit.get(code) || [];
      return { code, ...(desc ? { desc } : {}), h: list.filter(w => w.kind === 'h').length, d: list.filter(w => w.kind === 'd').length };
    });
    idx = { byId, byUnit, units, payloads: new Map() };
    indexes.set(book, idx);
  }
  return idx;
}
export const sharedUnits = book => bookIndex(book).units;
const allIds = () => SHARED_BOOKS.map(bookIndex);
export const sharedWordById = id => { for (const idx of allIds()) { const w = idx.byId.get(id); if (w) return w; } return null; };
// 이 학교 · 학년에게 보이는 공용 단어인지(id로).
export function visibleSharedWord(id, school, grade = null) {
  for (const book of visibleSharedBooks(school, grade)) { const w = bookIndex(book).byId.get(id); if (w) return w; }
  return null;
}
export const allSharedWords = () => SHARED_BOOKS.flatMap(book => book.words);

// 범위 이름 하나가 공용 책 범위면 그 단어(유형으로 거른 것)를, 아니면 null. 보이지 않는 책이면 null.
export function sharedRangeWords(code, school, grade = null) {
  const { base, kind } = splitSharedCode(code);
  for (const book of visibleSharedBooks(school, grade)) {
    const list = bookIndex(book).byUnit.get(base);
    if (list) return kind ? list.filter(w => w.kind === kind) : list;
  }
  return null;
}
// 공용 책 범위 이름인지(보이는지와 상관없이): 다른 학교 대결에서 두 학교가 같은 범위를 쓰는지 볼 때.
export const isSharedCode = code => { const { base } = splitSharedCode(code); return SHARED_BOOKS.some(book => bookIndex(book).byUnit.has(base)); };

// 고른 단어 id(연습 문제의 직접 고르기)에 유형을 다시 건다: 화면이 보낸 유형(word_kind)과 다른 공용 단어는 뺀다.
export const kindOf = value => value === 'h' || value === 'd' ? value : '';
export const keepKind = (words, kind) => kind ? words.filter(w => !w.kind || w.kind === kind) : words;

// 첫 화면(bootstrap)에 싣는 것: 책 이름 · 시험 묶음 · 단원 목록 · 단원별 표/파 개수. 단어는 싣지 않는다.
// 선생님 화면의 중학교(예비고1 반이 있는 학교)에는 grade: '예비고1'을 붙여 예비고1 대상 시험 · 과제에서만 범위가 나온다.
const clientMeta = new WeakMap();
function bookMeta(book) {
  if (!clientMeta.has(book)) clientMeta.set(book, { id: book.id, title: book.title, source: book.source, exam_period: book.exam_period, period_label: SHARED_PERIOD_LABEL[book.exam_period] || book.title, units: sharedUnits(book) });
  return clientMeta.get(book);
}
export function sharedBooksForClient(school, { teacher = false, grade = null } = {}) {
  if (!school) return [];
  if (teacher) {
    if (school.division === 'high') return SHARED_BOOKS.filter(book => book.shared === 'high').map(bookMeta);
    return schoolHasPrehigh(school) ? SHARED_BOOKS.filter(book => book.shared === 'high').map(book => ({ ...bookMeta(book), grade: PREHIGH })) : [];
  }
  return visibleSharedBooks(school, grade).map(bookMeta);
}

// GET /api/shared-words?book=&unit=: 그 단원 단어만(화면이 쓰는 칸). 단원마다 한 번 만들어 둔다(얼린 객체).
export function sharedUnitPayload(book, unit) {
  const idx = bookIndex(book);
  if (!idx.byUnit.has(unit)) return null;
  if (!idx.payloads.has(unit)) {
    const words = idx.byUnit.get(unit).map(w => Object.freeze({
      id: w.id, range_code: w.range_code, kind: w.kind, ...(w.head ? { head: w.head } : {}), word: w.word, meaning: w.meaning, ...(w.alt_spellings ? { alt_spellings: w.alt_spellings } : {})
    }));
    const meta = idx.units.find(u => u.code === unit);
    idx.payloads.set(unit, Object.freeze({ book: book.id, unit, ...(meta.desc ? { desc: meta.desc } : {}), h: meta.h, d: meta.d, words: Object.freeze(words) }));
  }
  return idx.payloads.get(unit);
}
export const sharedBookById = id => SHARED_BOOKS.find(book => book.id === id) || null;
