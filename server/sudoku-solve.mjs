// V13.266 스도쿠 풀이기 · 난이도 매기기. 문제 은행을 만들 때(server/sudoku-make.mjs)와 검사할 때(server/sudoku-check.mjs)만 쓴다.
// 학생 요청 안에서는 부르지 않는다(답은 은행에 같이 들어 있다).
import { boxShape } from '../public/modules/sudoku-rules.js';
import { openCells } from '../public/modules/sudoku-logic.js';

const bitCount = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const digitOf = m => 32 - Math.clz32(m);
const geoCache = new Map();
// 줄 · 세로줄 · 상자마다 칸 번호, 칸마다 같은 줄 · 세로줄 · 상자의 다른 칸.
export function geometry(size) {
  if (geoCache.has(size)) return geoCache.get(size);
  const { h, w } = boxShape(size), rows = [], cols = [], boxes = [];
  for (let i = 0; i < size; i++) { rows.push([]); cols.push([]); boxes.push([]); }
  for (let c = 0; c < size * size; c++) {
    const r = Math.floor(c / size), k = c % size;
    rows[r].push(c); cols[k].push(c); boxes[Math.floor(r / h) * (size / w) + Math.floor(k / w)].push(c);
  }
  const units = [...rows, ...cols, ...boxes];
  const peers = Array.from({ length: size * size }, (_, c) => [...new Set(units.filter(u => u.includes(c)).flat())].filter(x => x !== c));
  const geo = { size, rows, cols, boxes, units, peers, full: (1 << size) - 1 };
  geoCache.set(size, geo);
  return geo;
}
export const parse = text => [...text].map(ch => ch === '.' || ch === '0' ? 0 : Number(ch));

// 답을 limit개까지 찾는다(비트마스크 되짚기, 후보가 가장 적은 칸부터).
export function solutions(puzzle, limit = 2, random = null) {
  const size = Math.sqrt(puzzle.length), geo = geometry(size), g = parse(puzzle), out = [];
  const free = c => { let m = geo.full; for (const p of geo.peers[c]) if (g[p]) m &= ~(1 << (g[p] - 1)); return m; };
  for (let c = 0; c < g.length; c++) if (g[c] && geo.peers[c].some(p => g[p] === g[c])) return [];
  const step = () => {
    let best = -1, mask = 0, n = 99;
    for (let c = 0; c < g.length; c++) if (!g[c]) { const m = free(c), k = bitCount(m); if (k < n) { best = c; mask = m; n = k; if (k < 2) break; } }
    if (best < 0) { out.push(g.join('')); return out.length >= limit; }
    let digits = []; for (let m = mask; m; m &= m - 1) digits.push(digitOf(m & -m));
    if (random) digits = digits.map(d => [random(), d]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const d of digits) { g[best] = d; if (step()) return true; }
    g[best] = 0;
    return false;
  };
  step();
  return out;
}

// 사람처럼 푼다. 쓴 방법의 단계: 1 = 한 칸에 들어갈 수가 하나(naked) · 줄 · 상자에 그 수가 들어갈 칸이 하나(hidden),
// 2 = 상자와 줄이 겹치는 곳(locked) · 두 칸 짝(pair), 3 = 세 칸 짝(triple) · 네모꼴(xwing). max보다 어려운 방법은 쓰지 않는다.
export function humanSolve(puzzle, { max = 3, hidden = true } = {}) {
  const size = Math.sqrt(puzzle.length), geo = geometry(size), g = parse(puzzle), cand = g.map(() => geo.full), used = {};
  let tier = 0;
  const place = (c, d) => { g[c] = d; cand[c] = 0; for (const p of geo.peers[c]) cand[p] &= ~(1 << (d - 1)); };
  g.forEach((d, c) => { if (d) place(c, d); });
  const cut = (cells, mask) => { let hit = false; for (const c of cells) if (cand[c] & mask) { cand[c] &= ~mask; hit = true; } return hit; };
  const naked = () => { for (let c = 0; c < g.length; c++) if (!g[c] && bitCount(cand[c]) === 1) { place(c, digitOf(cand[c])); return true; } return false; };
  const single = () => {
    for (const u of geo.units) for (let d = 1; d <= size; d++) { const at = u.filter(c => cand[c] & (1 << (d - 1))); if (at.length === 1) { place(at[0], d); return true; } }
    return false;
  };
  const locked = () => {
    for (const box of geo.boxes) for (const line of [...geo.rows, ...geo.cols]) {
      const both = box.filter(c => line.includes(c)); if (both.length < 2) continue;
      const inBox = box.filter(c => !line.includes(c)), inLine = line.filter(c => !box.includes(c));
      for (let b = 1; b <= geo.full; b <<= 1) {
        if (!both.some(c => cand[c] & b)) continue;
        if (!inBox.some(c => cand[c] & b) && cut(inLine, b)) return true;
        if (!inLine.some(c => cand[c] & b) && cut(inBox, b)) return true;
      }
    }
    return false;
  };
  const group = n => {
    for (const u of geo.units) {
      const open = u.filter(c => !g[c]); if (open.length <= n) continue;
      const cells = open.filter(c => bitCount(cand[c]) <= n);
      const pick = (from, chosen, mask) => {
        if (chosen.length === n) return bitCount(mask) === n && cut(open.filter(c => !chosen.includes(c)), mask);
        for (let i = from; i < cells.length; i++) { const m = mask | cand[cells[i]]; if (bitCount(m) <= n && pick(i + 1, [...chosen, cells[i]], m)) return true; }
        return false;
      };
      if (pick(0, [], 0)) return true;
      if (n > 2) continue;
      for (let a = 1; a <= size; a++) for (let b = a + 1; b <= size; b++) { // 숨은 두 칸 짝
        const mask = (1 << (a - 1)) | (1 << (b - 1)), at = open.filter(c => cand[c] & mask);
        if (at.length === 2 && at.every(c => (cand[c] & mask) === mask) && cut(at, geo.full & ~mask)) return true;
      }
    }
    return false;
  };
  const xwing = () => {
    for (const [lines, cross] of [[geo.rows, geo.cols], [geo.cols, geo.rows]]) for (let b = 1; b <= geo.full; b <<= 1) {
      const two = lines.map(line => line.map((c, i) => cand[c] & b ? i : -1).filter(i => i >= 0));
      for (let i = 0; i < size; i++) for (let j = i + 1; j < size; j++) {
        if (two[i].length !== 2 || two[i].join() !== two[j].join()) continue;
        if (cut(two[i].flatMap(k => cross[k]).filter(c => !lines[i].includes(c) && !lines[j].includes(c)), b)) return true;
      }
    }
    return false;
  };
  const ways = [['naked', 1, naked], ...(hidden ? [['hidden', 1, single]] : []), ['locked', 2, locked], ['pair', 2, () => group(2)], ['triple', 3, () => group(3)], ['xwing', 3, xwing]].filter(w => w[1] <= max);
  for (;;) {
    const way = ways.find(([, , run]) => run());
    if (!way) break;
    used[way[0]] = (used[way[0]] || 0) + 1; tier = Math.max(tier, way[1]);
  }
  return { solved: g.every(Boolean), tier, used, grid: g.join('') };
}

// 막히는 정도: 지금 알 수 있는 칸을 모두 채우는 것을 한 물결로 세어, 물결마다 몇 칸이 보이는지 본다. 사람에게 어려운 까닭은
// 방법의 어려움과 고를 수 있는 수가 적은 것 둘이다(docs/sudoku-research.md의 난이도 연구).
// few = 두 칸 이하만 보이는 물결 수(마지막 한 줄 몫은 빼고), cuts = 메모를 줄여야 하는 물결 수, deep = 가장 깊이 줄인 단계.
export function openness(puzzle) {
  const size = Math.sqrt(puzzle.length), g = parse(puzzle);
  let few = 0, cuts = 0, deep = 0, waves = 0;
  for (;;) {
    const blank = g.filter(v => !v).length;
    if (!blank) return { few, cuts, deep, waves };
    const { cut, cells } = openCells(g, size);
    if (!cells.size) return null;
    if (cut) { cuts++; deep = Math.max(deep, cut); } else if (blank > size && cells.size <= 2) few++;
    waves++;
    for (const [c, d] of cells) g[c] = d;
  }
}
// 점대칭: 처음 주는 숫자의 자리가 판을 반 바퀴 돌려도 같다.
export const isSymmetric = puzzle => [...puzzle].every((ch, i) => (ch === '.') === (puzzle[puzzle.length - 1 - i] === '.'));

// 난이도: 빈칸 수가 아니라 필요한 방법 + 막히는 정도로 정한다. 어느 난이도에도 안 맞으면 null.
//   쉬움(6×6): 1단계 방법으로 풀리고, 늘 채울 칸이 여럿 보인다.
//   보통(9×9): 1단계로 풀리지만 "한 칸 후보 하나"만 봐서는 안 풀림(줄 · 상자를 같이 봐야 함). 길게 막히는 곳은 없다.
//   어려움(9×9): 1단계로는 막히고 2단계(두 칸 짝 · 겹치는 줄)가 꼭 필요함. 그보다 어려운 방법 · 찍기가 필요한 문제는 넣지 않는다
//     (그래서 막힌 곳이면 어디든 화면이 까닭을 설명할 수 있다: public/modules/sudoku-logic.js).
export const CLUES = { easy: [14, 18], normal: [30, 36], hard: [24, 30] };
export function gradePuzzle(puzzle) {
  const clues = [...puzzle].filter(ch => ch !== '.').length, fits = k => clues >= CLUES[k][0] && clues <= CLUES[k][1];
  const h = humanSolve(puzzle, { max: 2 });
  if (!h.solved) return null;
  const o = openness(puzzle);
  if (!o) return null;
  if (puzzle.length === 36) return h.tier === 1 && fits('easy') && !o.few ? 'easy' : null;
  if (h.tier === 1) return fits('normal') && o.few <= 1 && !humanSolve(puzzle, { max: 1, hidden: false }).solved ? 'normal' : null;
  return fits('hard') && o.cuts + o.few >= 2 && o.cuts <= 3 && o.deep <= 2 ? 'hard' : null;
}
