// 사라지는 땅 (v2) — 순수 규칙 함수 (시드 난수; WebSocket·타이머 없음). game.js 가 부르고 test/tile.test.js 가 검증한다.
// 판: 여러 층 육각 타일 (public/shared/hex.js stackBoard). 칸 상태 문자열 tl: '0' 멀쩡 · '1' 밟힘(흰 점멸, 이번 붕괴 때 사라짐) · '2' 사라짐

import { hexBoard, stackBoard, stackDist, ringCells } from '../public/shared/hex.js';

export const TILE = {
  MOVE_MS: [6000, 5000, 4000],   // 정답 속도 빠른 1/3 · 중간 · 나머지
  MOVE_AT: 2400,                 // 정답 공개 → 이동 시간 시작
  NOMOVE_END: 2700,              // 움직일 사람이 없을 때 붕괴 단계까지
  JUMP_MS: 1400,                 // 이동 결과 → 붕괴 사이 (점프 연출)
  JUMP_NONE_MS: 450,
  GRACE_MS: 350,                 // 이동 마감 직후 도착한 선택 허용
  REVIVE_RUN: 2,                 // 부활권: 연속 정답 수
  SLACK: 1.1,                    // 총 타일 수 ≥ 인원 × 라운드 × SLACK
  MAX_R: 12,                     // 한 층 최대 반지름
};
export const FRESH = '0', STEPPED = '1', GONE = '2';

const hexCount = (R) => 3 * R * R + 3 * R + 1;

/** 인원·라운드 수 → 층별 반지름 (위가 작고 아래가 넓음). 총 타일 수 ≥ 인원×라운드×1.1 (층 크기 한계 안에서) */
export function planStack(n, rounds) {
  n = Math.max(1, n | 0); rounds = Math.max(1, rounds | 0);
  const L = n <= 12 ? 3 : 4;
  let R0 = 2;
  while (hexCount(R0) < Math.ceil(n * 1.3) && R0 < TILE.MAX_R) R0++;
  const rs = Array.from({ length: L }, (_, i) => R0 + i);
  const need = Math.ceil(n * rounds * TILE.SLACK);
  const total = () => rs.reduce((t, R) => t + hexCount(R), 0);
  // 부족하면 맨 아래층부터 차례로 한 칸 반지름씩 (위층이 아래층보다 커지지 않게)
  let guard = 5000;
  while (total() < need && guard-- > 0) {
    let grew = false;
    for (let i = L - 1; i >= 1 && total() < need; i--) {
      if (rs[i] < TILE.MAX_R) { rs[i]++; grew = true; }
    }
    if (!grew) break;
  }
  return rs;
}
export const stackTotal = (rs) => rs.reduce((t, R) => t + hexCount(R), 0);

/** 시드 난수 (mulberry32) */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const roundRng = (seed, round) => makeRng((seed ^ Math.imul(round + 1, 0x9e3779b1)) >>> 0);

export const freshTl = (sb) => '0'.repeat(sb.n);
const setCh = (tl, i, ch) => tl.slice(0, i) + ch + tl.slice(i + 1);
export const countState = (tl, ch) => { let n = 0; for (let i = 0; i < tl.length; i++) if (tl[i] === ch) n++; return n; };

/** 시작 배치: 맨 위층 바깥 고리에 균등 간격 (고리보다 사람이 많으면 안쪽 고리까지) → {pid: 칸} */
export function placeStart(sb, pids, rng) {
  const order = pids.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const top = sb.layers[0], pos = {};
  let ring = top.R, left = order.length, k = 0;
  while (left > 0 && ring >= 0) {
    const cells = ringCells(top, ring);
    const take = Math.min(left, cells.length);
    const off = Math.floor(rng() * cells.length);
    for (let i = 0; i < take; i++) pos[order[k++]] = sb.off[0] + cells[(off + Math.floor((i * cells.length) / take)) % cells.length];
    left -= take; ring--;
  }
  return pos;
}

/** 정답 속도 순서(빠른 순 pid 배열) → {pid: 이동 시간 ms} */
export function moveTimes(order) {
  const n = order.length, out = {};
  order.forEach((pid, i) => { out[pid] = i < Math.ceil(n / 3) ? TILE.MOVE_MS[0] : i < Math.ceil((2 * n) / 3) ? TILE.MOVE_MS[1] : TILE.MOVE_MS[2]; });
  return out;
}

/** 갈 수 있는 칸: walk = 같은 층 이웃 중 멀쩡하고 비어 있는 칸 / jump = 한 층 아래 (내 아래 칸과 그 이웃) 중 멀쩡하고 빈 칸 */
export function moveOptions(sb, tl, occ, from) {
  const ok = (c) => tl[c] === FRESH && !occ.has(c);
  return { walk: sb.nbr[from].filter(ok), jump: sb.jump[from].filter(ok) };
}

/** 이동 선택 검사 (서버 판정). reserved: Map 칸→pid (다른 사람이 먼저 고른 칸) */
export function checkMove({ sb, tl, occ, reserved, pid, from, to }) {
  if (!Number.isInteger(to) || to < 0 || to >= sb.n) return { ok: false, why: 'bad' };
  const isWalk = sb.nbr[from].includes(to), isJump = sb.jump[from].includes(to);
  if (!isWalk && !isJump) return { ok: false, why: 'far' };
  if (tl[to] !== FRESH) return { ok: false, why: 'gone' };
  if (occ.has(to)) return { ok: false, why: 'occupied' };
  const who = reserved.get(to);
  if (who != null && who !== pid) return { ok: false, why: 'taken' };
  return { ok: true, kind: isJump ? 'jump' : 'walk' };
}

/** 떨어질 자리: 한 층 아래부터 (바로 아래 칸 → 가장 가까운 멀쩡하고 빈 칸), 그 층이 꽉 차면 더 아래 층. 없으면 null (탈락) */
export function landing(sb, tl, occ, from) {
  const c = sb.cells[from];
  for (let l = c.layer + 1; l < sb.L; l++) {
    let best = -1, bd = 1e9;
    const lo = sb.off[l], hi = lo + sb.layers[l].n;
    for (let i = lo; i < hi; i++) {
      if (tl[i] !== FRESH || occ.has(i)) continue;
      const d = stackDist(sb, from, i);
      if (d < bd) { bd = d; best = i; if (d === 0) break; }
    }
    if (best >= 0) return best;
  }
  return null;
}

/**
 * 한 라운드 붕괴 계산.
 *  pos {pid: 칸}(라운드 시작 때 서 있던 칸 = 모두 '밟힘'), sel {pid: 도착 칸} (서버가 이미 검사한 선택), rng
 *  → { tl (새 상태), pos (살아남은 학생의 새 칸), moves:[{pid,from,to,kind}], falls:[{pid,from,to|null}] (제자리 → 추락·탈락), gone:[사라진 칸] }
 */
export function resolveRound({ sb, tl, pos, sel, rng }) {
  const gone = [];
  let next = tl.split('');
  for (let i = 0; i < next.length; i++) if (next[i] === STEPPED) { next[i] = GONE; gone.push(i); }
  const newPos = {}, moves = [], stay = [];
  const occ = new Set();
  for (const [pid, from] of Object.entries(pos)) {
    const to = sel[pid];
    if (to != null && tl[to] === FRESH && !occ.has(to)) {
      newPos[pid] = to; occ.add(to); next[to] = STEPPED;
      moves.push({ pid, from, to, kind: sb.cells[to].layer > sb.cells[from].layer ? 'jump' : 'walk' });
    } else stay.push(pid);
  }
  // 제자리: 서 있던 칸이 꺼져 추락 (순서는 난수로 섞어 공평하게)
  for (let i = stay.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [stay[i], stay[j]] = [stay[j], stay[i]]; }
  const falls = [];
  const cur = next.join('');
  let tl2 = cur;
  for (const pid of stay) {
    const from = pos[pid];
    const to = landing(sb, tl2, occ, from);
    if (to == null) { falls.push({ pid, from, to: null }); continue; }
    occ.add(to); tl2 = setCh(tl2, to, STEPPED);
    newPos[pid] = to;
    falls.push({ pid, from, to });
  }
  return { tl: tl2, pos: newPos, moves, falls, gone };
}

/** 부활 자리: 맨 아래층의 멀쩡하고 빈 칸 (이웃에 사람이 적은 곳) → 칸 | null */
export function reviveCell(sb, tl, occ, rng) {
  const l = sb.L - 1, lo = sb.off[l], hi = lo + sb.layers[l].n;
  const free = [];
  for (let i = lo; i < hi; i++) if (tl[i] === FRESH && !occ.has(i)) free.push(i);
  if (!free.length) return null;
  const crowd = (c) => sb.nbr[c].filter((n) => occ.has(n)).length;
  const best = Math.min(...free.map(crowd));
  const list = free.filter((c) => crowd(c) === best);
  return list[Math.floor(rng() * list.length)];
}

/** 끝났나: 시작 때 2명 이상이었는데 생존자 1명 이하 · 아무도 없음 */
export function isOver({ alive, start }) { return alive <= 0 || (start >= 2 && alive <= 1); }

export { hexBoard, stackBoard };
