// V13.268 스도쿠 문제 은행 만들기(손으로 한 번 돌린다: node server/sudoku-make.mjs). 결과는 server/sudoku-bank.mjs.
// 앱과 학생 요청은 이 파일을 쓰지 않는다. 씨앗이 정해져 있어 다시 돌려도 같은 은행이 나온다.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { solutions, gradePuzzle, CLUES } from './sudoku-solve.mjs';

const COUNT = { easy: 60, normal: 100, hard: 60 };
let seed = 20261224;
const random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const shuffled = list => list.map(x => [random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

// 답 하나에서 마주 보는 두 칸씩 지운다(점대칭). 답이 둘이 되면 되돌린다.
function carve(size, level) {
  const n = size * size, solution = solutions('.'.repeat(n), 1, random)[0], puzzle = [...solution];
  const [low, high] = CLUES[level], target = low + Math.floor(random() * (high - low + 1));
  let clues = n;
  for (const c of shuffled(Array.from({ length: Math.ceil(n / 2) }, (_, i) => i))) {
    const pair = [...new Set([c, n - 1 - c])];
    if (clues - pair.length < target) continue;
    const keep = pair.map(i => puzzle[i]);
    pair.forEach(i => { puzzle[i] = '.'; });
    if (solutions(puzzle.join(''), 2).length !== 1) pair.forEach((i, k) => { puzzle[i] = keep[k]; }); else clues -= pair.length;
  }
  return [puzzle.join(''), solution];
}
const bank = {};
for (const [level, count] of Object.entries(COUNT)) {
  const list = bank[level] = [], size = level === 'easy' ? 6 : 9;
  for (let tries = 0; list.length < count; tries++) {
    if (tries > 200000) throw Error(`${level} 문제를 다 만들지 못했어요`);
    const [puzzle, solution] = carve(size, level);
    if (gradePuzzle(puzzle) === level && !list.some(x => x[0] === puzzle)) list.push([puzzle, solution]);
  }
  console.log(level, list.length);
}
writeFileSync(fileURLToPath(new URL('./sudoku-bank.mjs', import.meta.url)), `// 만든 곳: server/sudoku-make.mjs (손으로 고치지 않는다). [문제, 답] 묶음. 서버에만 있고 화면(public)으로 보내지 않는다.
// 모든 문제는 답이 하나뿐이다(server/sudoku-check.mjs가 확인). 숫자 · 줄을 바꿔(server/sudoku.mjs vary) 판마다 다르게 낸다.
export const SUDOKU_BANK = {
${Object.entries(bank).map(([k, list]) => `  ${k}: [\n${list.map(x => `    ['${x[0]}', '${x[1]}']`).join(',\n')}\n  ]`).join(',\n')}
};
`);
