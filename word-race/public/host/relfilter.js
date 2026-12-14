// 표제어/파생어 종류 필터 (순수 함수 — 화면 코드와 테스트가 같이 쓴다)
export const REL_ALL = 'all', REL_HEAD = 'head', REL_DERIV = 'deriv';
export const REL_LABEL = { head: '표', deriv: '파' };

// 교재 단어에 rel(head|deriv)이 하나라도 있으면 종류 칩을 보여 준다
export const bookHasRel = b => !!b && Array.isArray(b.words) && b.words.some(w => w.rel === REL_HEAD || w.rel === REL_DERIV);
export const cleanRel = v => (v === REL_HEAD || v === REL_DERIV ? v : REL_ALL);
// 이 단어가 현재 칩에 맞는가 (rel 없는 교재·단어는 항상 통과)
export const relOk = (b, w, rel) => rel === REL_ALL || !b || !b.hasRel || w.rel === rel;
// 교재의 단어 중 칩에 맞는 것
export const visibleWords = (b, rel) => (rel === REL_ALL || !b.hasRel ? b.words : b.words.filter(w => w.rel === rel));
// 고른 번호 집합 중 칩에 맞는 것만 (원래 집합은 건드리지 않는다 → '전체'로 돌리면 그대로 복원)
export const effectiveSel = (b, sel, rel) => (rel === REL_ALL || !b.hasRel ? sel : new Set(b.words.filter(w => w.rel === rel && sel.has(w.n)).map(w => w.n)));
