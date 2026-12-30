import { DIVISION_CLASSES } from './school-classes.js';

// V13.268 스도쿠(놀이터): 서버(server/sudoku.mjs) · 화면(sudoku.js) · 검사가 같이 쓰는 규칙과 숫자. 화면 코드는 없다.
// 답은 이 파일에 없다. 겹친 숫자는 규칙(같은 줄 · 세로줄 · 상자)으로만 찾는다.
export const SUDOKU = {
  DAILY: 3,                                      // 하루에 코인을 받는 판(자유 판 + 오늘의 스도쿠)
  COINS: { easy: 5, normal: 10, hard: 15 },      // 판을 다 풀면 받는 코인
  HINTS: 3,                                      // 한 판 힌트(단어 문제를 맞히면 한 칸)
  STALE_MS: 24 * 3600000,                        // 시작하고 하루가 지나면 그 판은 무효
  MIN_MS: { easy: 12000, normal: 60000, hard: 90000 }, // 이보다 빠르면 사람이 푼 기록으로 보지 않는다
  WORDS_MIN: 8,                                  // 힌트 단어 문제에 필요한 단어 수(다른 단어 게임과 같다)
  BOARD_ROWS: 30, BOARD_TOP: 20, BOARD_DAYS: 3   // 오늘의 순위: 학년마다 30명 저장 · 20명 보임 · 3일 보관
};
export const LEVELS = {
  easy: { label: '쉬움', size: 6, note: '6×6 · 1부터 6까지' },
  normal: { label: '보통', size: 9, note: '9×9 · 줄과 상자를 살펴요' },
  hard: { label: '어려움', size: 9, note: '9×9 · 메모가 필요해요' }
};
export const LEVEL_KEYS = Object.keys(LEVELS);
export const isElementary = p => p?.division === 'elementary' || (!p?.division && (DIVISION_CLASSES.elementary.includes(p?.class_name) || /^초/.test(p?.class_name || '')));
// 오늘의 스도쿠: 초등부는 6×6, 중 · 고등은 9×9 보통. 자유 판에서 처음 골라져 있는 난이도도 같다.
export const dailyLevel = p => isElementary(p) ? 'easy' : 'normal';

export const boxShape = size => size === 6 ? { h: 2, w: 3 } : { h: 3, w: 3 };
const peerCache = new Map();
// 칸마다 같은 줄 · 세로줄 · 상자의 다른 칸.
export function peersOf(size) {
  if (peerCache.has(size)) return peerCache.get(size);
  const { h, w } = boxShape(size), n = size * size, at = c => [Math.floor(c / size), c % size];
  const list = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => b).filter(b => {
    const [r, c] = at(a), [y, x] = at(b);
    return a !== b && (r === y || c === x || (Math.floor(r / h) === Math.floor(y / h) && Math.floor(c / w) === Math.floor(x / w)));
  }));
  peerCache.set(size, list);
  return list;
}
// 겹친 칸: 같은 줄 · 세로줄 · 상자에 같은 숫자가 있는 칸 번호. values는 숫자 배열(빈칸 0).
export function conflicts(values, size) {
  const peers = peersOf(size), out = new Set();
  values.forEach((v, c) => { if (v && peers[c].some(p => values[p] === v)) out.add(c); });
  return out;
}
// 남은 숫자 개수: { 1: 4, … }
export function remaining(values, size) {
  const left = Object.fromEntries(Array.from({ length: size }, (_, i) => [i + 1, size]));
  for (const v of values) if (v) left[v]--;
  return left;
}
export const isDone = (values, size) => values.length === size * size && values.every(v => v >= 1 && v <= size) && !conflicts(values, size).size;
export const sudokuTime = ms => { const s = Math.max(0, Math.floor(Number(ms || 0) / 1000)), h = Math.floor(s / 3600), pad = n => String(n).padStart(2, '0'); return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`; };

// 숫자마다 다른 음(화면 소리): 도 레 미 솔 라 도 레 미 솔. 어떤 순서로 눌러도 어울린다. sd-note(도)를 몇 배로 낼지.
export const noteRate = d => 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][d - 1] / 12);

// V13.270 손가락은 누르는 동안 조금 미끄러진다. slipped: 칸 크기의 3/4도 못 민 것은 여러 칸 고르기가 아니다.
// grazed: 두 칸만 잠깐(0.22초 안) 스친 것도 처음 누른 칸을 누른 것으로 본다.
export const slipped = (dx, dy, cell) => Math.hypot(dx, dy) < cell * .75;
export const grazed = (cells, ms) => cells <= 2 && ms < 220;
