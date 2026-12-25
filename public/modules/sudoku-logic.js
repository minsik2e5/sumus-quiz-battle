import { boxShape, peersOf } from './sudoku-rules.js';

// V13.268 스도쿠 "왜 이 숫자인지": 지금 판에 보이는 숫자만으로 까닭을 찾는다(답을 모른다. 답은 힌트를 맞혔을 때 서버가 준다).
//   nextCell(): 지금 바로 알 수 있는 칸 가운데 가장 쉬운 칸(단어 힌트의 "쉬운 칸 찾아 줘").
//   explain(): 그 칸이 그 숫자인 까닭을 2 ~ 4장면으로(화면 sudoku.js가 한 장면씩 판에 비춘다).
// 쓰는 방법은 넷: 줄 · 상자에서 남은 자리 하나 / 한 칸에 남은 숫자 하나 / 상자와 줄이 겹치는 곳 / 두 칸 짝.
// 문제 은행의 모든 판은 이 네 가지로 끝까지 풀린다(server/sudoku-check.mjs가 확인).
const bit = d => 1 << (d - 1);
const count = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const digits = m => { const out = []; for (let d = 1; m; d++, m >>= 1) if (m & 1) out.push(d); return out; };
const ENDS = [0, 1, 0, 1, 0, 0, 1, 1, 1, 0];        // 받침이 있는 숫자: 1 · 3 · 6 · 7 · 8
export const josa = (d, pair) => { const [a, b] = pair.split('/'); return `${d}${ENDS[d] ? a : b}`; };
const list = ds => ds.join(', ');

const cache = new Map();
// 줄 · 세로줄 · 상자: { kind, no(1부터), cells }
export function unitsOf(size) {
  if (cache.has(size)) return cache.get(size);
  const { h, w } = boxShape(size), seq = Array.from({ length: size }, (_, i) => i), across = size / w;
  const units = [
    ...seq.map(r => ({ kind: 'row', no: r + 1, cells: seq.map(c => r * size + c) })),
    ...seq.map(c => ({ kind: 'col', no: c + 1, cells: seq.map(r => r * size + c) })),
    ...seq.map(b => ({ kind: 'box', no: b + 1, cells: seq.map(i => (Math.floor(b / across) * h + Math.floor(i / w)) * size + (b % across) * w + i % w) }))
  ];
  cache.set(size, units);
  return units;
}
const NAME = { row: '가로줄', col: '세로줄', box: '상자' };
const NTH = ['', '첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
export const unitName = u => u.kind === 'box' ? '상자' : `${NTH[u.no]} 번째 ${NAME[u.kind]}`;

function candidates(values, size) {
  const peers = peersOf(size), full = (1 << size) - 1;
  return values.map((v, c) => { if (v) return 0; let m = full; for (const p of peers[c]) if (values[p]) m &= ~bit(values[p]); return m; });
}
// 한 칸을 정하는 방법. 상자에서 자리 하나 → 가로 · 세로줄에서 자리 하나 → 숫자 하나 남음 순(배우기 쉬운 순).
const ORDER = { box: 0, row: 1, col: 1 };
function singles(cand, size) {
  const out = [];
  for (const u of unitsOf(size)) for (let d = 1; d <= size; d++) { const at = u.cells.filter(c => cand[c] & bit(d)); if (at.length === 1) out.push({ way: 'place', cell: at[0], value: d, unit: u, cost: ORDER[u.kind] }); }
  cand.forEach((m, c) => { if (m && count(m) === 1) out.push({ way: 'last', cell: c, value: digits(m)[0], cost: 2 }); });
  return out;
}
// 후보를 줄이는 방법. 실제로 줄어드는 것만.
function cuts(cand, size) {
  const units = unitsOf(size), boxes = units.filter(u => u.kind === 'box'), lines = units.filter(u => u.kind !== 'box'), out = [];
  const add = x => { x.off = x.off.filter(([c, m]) => cand[c] & m); if (x.off.length) out.push(x); };
  for (const box of boxes) for (const line of lines) {
    const both = box.cells.filter(c => line.cells.includes(c));
    if (both.length < 2) continue;
    const inBox = box.cells.filter(c => !both.includes(c)), inLine = line.cells.filter(c => !both.includes(c));
    for (let d = 1; d <= size; d++) {
      const at = both.filter(c => cand[c] & bit(d));
      if (at.length < 2) continue;
      if (!inBox.some(c => cand[c] & bit(d))) add({ way: 'locked', from: box, to: line, d, at, off: inLine.map(c => [c, bit(d)]) });
      if (!inLine.some(c => cand[c] & bit(d))) add({ way: 'locked', from: line, to: box, d, at, off: inBox.map(c => [c, bit(d)]) });
    }
  }
  for (const u of units) {
    const open = u.cells.filter(c => cand[c]);
    for (let a = 1; a < size; a++) for (let b = a + 1; b <= size; b++) {
      const m = bit(a) | bit(b), only = open.filter(c => cand[c] === m), at = open.filter(c => cand[c] & m);
      if (only.length === 2) add({ way: 'pair', unit: u, a, b, at: only, off: open.filter(c => !only.includes(c)).map(c => [c, m]) });
      else if (at.length === 2 && at.every(c => (cand[c] & m) === m)) add({ way: 'hiddenPair', unit: u, a, b, at, off: at.map(c => [c, ~m & ((1 << size) - 1)]) });
    }
  }
  return out;
}
const apply = (cand, cut) => { const next = [...cand]; for (const [c, m] of cut.off) next[c] &= ~m; return next; };
// 목표를 만족하는 한 수와, 그 전에 줄인 후보들. 먼저 줄이기 0번 · 1번으로 찾고, 안 되면 차례로 쌓는다.
function reach(values, size, want) {
  let cand = candidates(values, size);
  const best = c => singles(c, size).filter(want).sort((a, b) => a.cost - b.cost)[0];
  const now = best(cand);
  if (now) return { move: now, path: [] };
  for (const x of cuts(cand, size)) { const move = best(apply(cand, x)); if (move) return { move, path: [x] }; }
  const path = [];
  for (let i = 0; i < 60; i++) {
    const all = cuts(cand, size);
    if (!all.length) return null;
    for (const x of all) { path.push(x); cand = apply(cand, x); }
    const move = best(cand);
    if (move) return { move, path };
  }
  return null;
}
export function nextCell(values, size) {
  const found = reach(values, size, () => true);
  return found ? { cell: found.move.cell, value: found.move.value, way: found.move.way, steps: found.path.length } : null;
}
// 지금 알 수 있는 칸 모두: { cut: 후보를 줄여야 했나, cells: Map(칸 → 숫자) }. 난이도를 매길 때 쓴다(판을 돌리거나 뒤집어도 같은 값).
export function openCells(values, size) {
  let cand = candidates(values, size);
  const all = list => new Map(list.flatMap(c => singles(c, size)).map(m => [m.cell, m.value]));
  const now = all([cand]);
  if (now.size) return { cut: 0, cells: now };
  for (let i = 1; i < 60; i++) {
    const xs = cuts(cand, size);
    if (!xs.length) break;
    const one = i === 1 ? all(xs.map(x => apply(cand, x))) : new Map();
    if (one.size) return { cut: 1, cells: one };
    for (const x of xs) cand = apply(cand, x);
    const more = all([cand]);
    if (more.size) return { cut: i + 1, cells: more };
  }
  return { cut: 0, cells: new Map() };
}
// 처음 숫자에서 끝까지 이 네 가지 방법으로 푼다(힌트로 줄 쉬운 칸을 고를 때 · 검사). 결과는 채점에 쓰지 않는다(채점은 서버).
export function walk(values, size) {
  const g = [...values], used = { place: 0, last: 0, cut: 0 };
  for (;;) { const s = nextCell(g, size); if (!s) break; g[s.cell] = s.value; used[s.way]++; if (s.steps) used.cut++; }
  return { solved: g.every(Boolean), values: g, used };
}

const cutText = x => x.way === 'locked'
  ? `이 ${NAME[x.from.kind]}에서 ${josa(x.d, '은/는')} 표시한 칸에만 들어갈 수 있어요. 그래서 ${x.to.kind === 'box' ? '상자' : unitName(x.to)}의 다른 칸에는 못 들어가요.`
  : x.way === 'pair' ? `표시한 두 칸에는 ${x.a}, ${x.b}만 들어갈 수 있어요. 그래서 이 ${NAME[x.unit.kind]}의 다른 칸에는 ${x.a}, ${x.b}를 못 써요.`.replace(/(\d)를 못/, (_, d) => `${josa(d, '을/를')} 못`)
    : `이 ${NAME[x.unit.kind]}에서 ${x.a}, ${josa(x.b, '은/는')} 표시한 두 칸에만 들어갈 수 있어요. 그래서 두 칸에 다른 숫자는 못 써요.`;
// 장면: { text, area: 비출 칸, marks: 까닭이 되는 칸, beams?: 그 숫자가 막는 줄, target?: 정답 칸 }
export function explain(values, size, cell, value) {
  const g = values.map((v, c) => c === cell ? 0 : v), found = reach(g, size, m => m.cell === cell && m.value === value);
  if (!found) return null;
  const { move, path } = found, scenes = [];
  // 줄인 것이 여럿이면 이 칸과 이어지는 마지막 둘만 보여 준다.
  const near = new Set([cell, ...(move.unit?.cells || peersOf(size)[cell])]);
  const shown = path.filter(x => x.off.some(([c]) => near.has(c))).slice(-2);
  if (path.length > shown.length) scenes.push({ text: '이 칸은 조금 어려운 칸이에요. 여러 칸의 메모를 먼저 줄여야 해요.', area: [cell], marks: [] });
  for (const x of shown) scenes.push({ text: cutText(x), area: (x.from || x.unit).cells, marks: x.at });
  if (move.way === 'place') {
    const u = move.unit, others = u.cells.filter(c => c !== cell && !g[c]), blockers = blockersFor(g, size, others, value);
    scenes.push({ text: `이 ${NAME[u.kind]}에는 아직 ${josa(value, '이/가')} 없어요.`, area: u.cells, marks: [] });
    if (blockers.length) scenes.push({ text: `표시한 ${josa(value, '과/와')} 같은 줄이나 상자에는 ${josa(value, '이/가')} 또 들어갈 수 없어요.`, area: u.cells, marks: blockers, beams: beamsFor(size, others, blockers) });
    scenes.push({ text: `남은 자리는 여기 하나! 그래서 ${value}이에요.`.replace(/(\d)이에요/, (_, d) => ENDS[d] ? `${d}이에요` : `${d}예요`), area: u.cells, marks: blockers, beams: beamsFor(size, others, blockers), target: cell });
  } else {
    const seen = new Map(); for (const p of peersOf(size)[cell]) if (g[p] && !seen.has(g[p])) seen.set(g[p], p);
    scenes.push({ text: '이 칸과 같은 가로줄, 세로줄, 상자를 함께 봐요.', area: [cell, ...peersOf(size)[cell]], marks: [] });
    scenes.push({ text: `${list([...seen.keys()].sort())}${ENDS[Math.max(...seen.keys())] ? '은' : '는'} 이미 있어서 이 칸에 못 써요.`, area: [cell, ...peersOf(size)[cell]], marks: [...seen.values()] });
    scenes.push({ text: `남은 숫자는 ${value} 하나! 그래서 ${value}${ENDS[value] ? '이에요' : '예요'}.`, area: [cell], marks: [], target: cell });
  }
  return { way: path.length ? path.at(-1).way : move.way, scenes };
}
// 다른 빈칸들을 막고 있는 같은 숫자들(가장 적은 수로 골라 보여 준다).
function blockersFor(g, size, open, value) {
  const peers = peersOf(size), left = new Set(open), out = [];
  const same = g.map((v, c) => v === value ? c : -1).filter(c => c >= 0);
  while (left.size) {
    const best = same.map(c => [c, peers[c].filter(p => left.has(p))]).sort((a, b) => b[1].length - a[1].length)[0];
    if (!best?.[1].length) break;
    out.push(best[0]); best[1].forEach(p => left.delete(p));
  }
  return out;
}
// 까닭이 되는 숫자에서 빈칸을 지나가는 가로 · 세로줄(판에 옅게 비춘다).
function beamsFor(size, open, blockers) {
  const out = new Set();
  for (const u of unitsOf(size)) if (u.kind !== 'box' && open.some(c => u.cells.includes(c)) && blockers.some(c => u.cells.includes(c))) u.cells.forEach(c => out.add(c));
  return [...out];
}
