// 땅 없애기(hexrun) — 순수 규칙 엔진. WebSocket·타이머·시계 없음: 고정 틱(TICK_MS)마다 stepWorld 를 부르면 같은 입력 → 같은 결과.
// 판: 여러 층 육각 타일 (shared/hex.js stackBoard, 0번 = 맨 위층 = 가장 넓음). 칸 상태 st[id]: 0 멀쩡 · 1 밟힘(곧 사라짐) · 2 사라짐.
// 규칙: 서 있는(공중이 아닌) 발 아래 칸이 멀쩡하면 '밟힘' → STEP_MS 뒤 '사라짐'. 발 아래 칸이 사라졌거나 판 밖이면 한 층 아래로 추락 → 가까운 멀쩡한 칸에 착지. 맨 아래에서 떨어지면 탈락.

import { stackBoard, hexXY } from '../public/shared/hex.js';
import { MV, newBody, stepBody, xyToHex, separate, clampInput, levelMV } from '../public/shared/hexmove.js';

export const HEX = {
  TICK_MS: 50,          // 서버 틱 20Hz
  STEP_MS: 1600,        // 밟은 뒤 사라지기까지 (걸어 다니면 여유, 서 있으면 떨어짐)
  GRACE_START_MS: 3000, // 출발 직후엔 아무 칸도 밟히지 않음 (반응할 시간)
  SAFE_LAND_MS: 1200,   // 떨어져 착지한 뒤 잠깐은 그 칸이 안 밟힘
  FALL_MS: 520,         // 추락(한 층 내려가는 시간)
  SECS: [60, 90, 120],  // 판 길이 선택지
  SEC_DEF: 90,
  PER_PLAYER: 170,      // 사람당 타일 수 (모든 층 합, 층 크기 한계 안에서)
  MIN_TILES: 500,
};
export const FRESH = 0, STEPPED = 1, GONE = 2;
/** 난이도 표: 땅이 사라지기까지(stepMs) · 출발 유예 · 착지 유예. 이동 물리는 shared/hexmove.js LEVEL_MV */
export const LEVELS = {
  easy: { name: '쉬움', stepMs: 2000, graceMs: 4500, safeMs: 1800 },
  normal: { name: '보통', stepMs: 1600, graceMs: 3000, safeMs: 1200 },
  hard: { name: '어려움', stepMs: 1100, graceMs: 2000, safeMs: 800 },
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const PRACTICE_MS = 10000;   // 시작 전 연습 시간
const hexCount = (R) => 3 * R * R + 3 * R + 1;

/** 인원 → 층별 반지름 (0번이 맨 위 = 가장 넓음). 총 타일 수 ≈ 인원 × PER_PLAYER (연습 1~3명은 최소 MIN_TILES) */
export function planHex(n) {
  n = Math.max(1, n | 0);
  const L = n <= 6 ? 3 : 4;
  const need = Math.max(HEX.MIN_TILES, n * HEX.PER_PLAYER);
  let R0 = 4;
  const rs = (r) => Array.from({ length: L }, (_, i) => Math.max(2, r - i));
  while (R0 < 14 && rs(R0).reduce((t, R) => t + hexCount(R), 0) < need) R0++;
  return rs(R0);
}

/** 시드 난수 (mulberry32) — 타일 판 번호가 같으면 서버·화면이 같은 칸 번호를 쓴다 */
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

const centers = new Map();
/** 칸 중심 좌표 배열 (stackBoard 칸 번호 순서) */
export function cellCenters(sb) {
  const key = sb.radii.join(',');
  let c = centers.get(key);
  if (!c) {
    const cx = new Float32Array(sb.n), cy = new Float32Array(sb.n);
    for (const k of sb.cells) { const p = hexXY(k.q, k.r, 1); cx[k.id] = p.x; cy[k.id] = p.y; }
    c = { cx, cy };
    centers.set(key, c);
  }
  return c;
}

/** (층, x, y) 가 올라선 칸 번호 | -1 (판 밖) */
export function cellAt(sb, layer, x, y) {
  const h = xyToHex(x, y);
  return sb.at(layer, h.q, h.r);
}

/** 새 판. pids = 시작하는 학생 pid 배열. */
export function createWorld({ radii, pids, seed = 1, durMs = HEX.SEC_DEF * 1000, level = 'normal', graceMs, practice = false, teamOf = null }) {
  const lv = LEVELS[level] || LEVELS.normal;
  if (graceMs == null) graceMs = lv.graceMs;
  const sb = stackBoard(radii);
  const rng = makeRng(seed);
  const order = pids.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const top = sb.layers[0], R = top.R, n = order.length, { cx, cy } = cellCenters(sb);
  const players = order.map((pid, i) => {
    // 황금각 나선: 고르게 흩어 시작 (바깥 가장자리에서 한 칸 안쪽까지)
    const ang = i * 2.399963 + rng() * 0.3, rad = Math.max(0, R - 1.2) * 1.5 * Math.sqrt((i + 0.5) / n);
    let x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
    let id = cellAt(sb, 0, x, y);
    if (id < 0) { let best = 0, bd = 1e9; for (let c = 0; c < top.n; c++) { const d = (cx[c] - x) ** 2 + (cy[c] - y) ** 2; if (d < bd) { bd = d; best = c; } } id = best; }
    x = cx[id]; y = cy[id];
    const b = newBody(x, y);
    return { pid, i, team: teamOf && teamOf[pid] != null ? teamOf[pid] : null, b, layer: 0, mode: 'run', fallT: 0, safeT: 0, outAt: -1, outLayer: -1, steps: 0, inp: { x: 0, y: 0 }, jn: 0 };
  });
  return {
    radii: radii.slice(), seed, durMs, tick: 0, over: null, graceTicks: Math.round(graceMs / HEX.TICK_MS),
    level: LEVELS[level] ? level : 'normal', mv: levelMV(level), stepMs: lv.stepMs, safeMs: lv.safeMs, practice: !!practice,
    st: new Array(sb.n).fill(FRESH), goneAt: new Array(sb.n).fill(-1), pending: [],
    players, start: n,
  };
}

/** 팀전이면 팀별 살아 있는 사람 수 {team: n}, 아니면 null */
export function teamAlive(w) {
  if (!w.players.some((p) => p.team != null)) return null;
  const out = {};
  for (const p of w.players) if (p.team != null) out[p.team] = (out[p.team] || 0) + (p.mode === 'out' ? 0 : 1);
  return out;
}

export const worldSb = (w) => stackBoard(w.radii);

/** 늦게 들어온 친구를 판에 세운다 (연습 중이거나 출발 직후): 살아 있는(멀쩡한) 칸 중 임의의 칸, 가장 위층부터. 착지 직후와 같은 유예(safeT)를 준다. → 새 번호 i */
export function addPlayer(w, pid, rng, team = null) {
  const sb = worldSb(w), { cx, cy } = cellCenters(sb);
  let cell = -1;
  for (let l = 0; l < sb.L && cell < 0; l++) {
    const lo = sb.off[l], fresh = [];
    for (let c = lo; c < lo + sb.layers[l].n; c++) if (w.st[c] === FRESH) fresh.push(c);
    if (fresh.length) { cell = fresh[Math.floor(rng() * fresh.length)]; }
  }
  if (cell < 0) return -1;   // 설 땅이 없음
  const i = w.players.length, layer = sb.cells[cell].layer;
  w.players.push({ pid, i, team, b: newBody(cx[cell], cy[cell]), layer, mode: 'run', fallT: 0, safeT: (w.safeMs || HEX.SAFE_LAND_MS) / 1000, outAt: -1, outLayer: -1, steps: 0, inp: { x: 0, y: 0 }, jn: 0 });
  w.start++;
  return i;
}
export const elapsedMs = (w) => w.tick * HEX.TICK_MS;
export const aliveCount = (w) => w.players.reduce((n, p) => n + (p.mode === 'out' ? 0 : 1), 0);
export function freshCount(w) { let n = 0; for (let i = 0; i < w.st.length; i++) if (w.st[i] === FRESH) n++; return n; }
export const tlString = (w) => w.st.join('');

/** 입력 설정 (폰에서 온 값을 서버가 다듬는다). jn = 점프 버튼을 누른 횟수(바뀌면 점프 누름) */
export function setInput(w, i, { x, y, jn }) {
  const p = w.players[i];
  if (!p) return;
  p.inp = clampInput(x, y);
  if (Number.isInteger(jn) && jn !== p.jn) { p.jn = jn; p.b.jbuf = MV.JBUF; }
}
export function stopInput(w, i) { const p = w.players[i]; if (p) p.inp = { x: 0, y: 0 }; }

/** 착지 칸: 한 층 아래부터 — 같은 자리 칸이 멀쩡하면 그대로, 아니면 그 층에서 가장 가까운 멀쩡한 칸, 층이 비었으면 더 아래. 없으면 null */
export function landing(w, sb, fromLayer, x, y) {
  const { cx, cy } = cellCenters(sb);
  for (let l = fromLayer + 1; l < sb.L; l++) {
    const here = cellAt(sb, l, x, y);
    if (here >= 0 && w.st[here] === FRESH) return { id: here, layer: l, snap: false };
    let best = -1, bd = 1e9;
    const lo = sb.off[l], hi = lo + sb.layers[l].n;
    for (let c = lo; c < hi; c++) {
      if (w.st[c] !== FRESH) continue;
      const d = (cx[c] - x) ** 2 + (cy[c] - y) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    if (best >= 0) return { id: best, layer: l, snap: true };
  }
  return null;
}

/** 한 틱 진행 → 이벤트 {stepped:[칸], gone:[칸], jump:[i], fall:[{i,layer}], land:[{i,layer,x,y}], out:[{i,layer}]} */
export function stepWorld(w) {
  const dt = HEX.TICK_MS / 1000, sb = worldSb(w), { cx, cy } = cellCenters(sb);
  const ev = { stepped: [], gone: [], jump: [], fall: [], land: [], out: [] };
  w.tick++;
  const stepTicks = Math.round((w.stepMs || HEX.STEP_MS) / HEX.TICK_MS), fallS = HEX.FALL_MS / 1000, nowMs = w.tick * HEX.TICK_MS;

  // 1) 몸 움직이기 · 추락 진행
  for (const p of w.players) {
    if (p.mode === 'out') continue;
    if (p.mode === 'fall') {
      p.fallT -= dt;
      if (p.fallT > 0) continue;
      const to = landing(w, sb, p.layer, p.b.x, p.b.y);
      if (!to) {   // 내려앉을 곳 없음 → 탈락
        p.mode = 'out'; p.outAt = nowMs; p.outLayer = p.layer;
        ev.out.push({ i: p.i, layer: p.layer });
        continue;
      }
      p.layer = to.layer; p.mode = 'run';
      if (to.snap) { p.b.x = cx[to.id]; p.b.y = cy[to.id]; }
      p.b.vx = p.b.vy = 0; p.b.jt = 0; p.safeT = (w.safeMs || HEX.SAFE_LAND_MS) / 1000;
      ev.land.push({ i: p.i, layer: p.layer, x: p.b.x, y: p.b.y });
      continue;
    }
    if (p.safeT > 0) p.safeT = Math.max(0, p.safeT - dt);
    if (stepBody(p.b, p.inp, dt, w.mv || MV)) ev.jump.push(p.i);
  }

  // 2) 서로 밀치기(겹치면 살짝 밀려남): 같은 층 땅 위에 있는 것끼리
  const ground = w.players.filter((p) => p.mode === 'run' && p.b.jt <= 0);
  for (let a = 0; a < ground.length; a++) {
    for (let c = a + 1; c < ground.length; c++) {
      if (ground[a].layer !== ground[c].layer) continue;
      if (Math.abs(ground[a].b.x - ground[c].b.x) > MV.RADIUS * 2 || Math.abs(ground[a].b.y - ground[c].b.y) > MV.RADIUS * 2) continue;
      separate(ground[a].b, ground[c].b);
    }
  }

  // 3) 발 아래: 멀쩡하면 밟힘, 사라졌거나 판 밖이면 추락
  for (const p of w.players) {
    if (p.mode !== 'run' || p.b.jt > 0) continue;
    const id = cellAt(sb, p.layer, p.b.x, p.b.y);
    if (w.practice) {   // 연습: 땅이 안 깨지고 추락도 없음 (가장자리 밖으로 나가면 제일 가까운 칸으로 돌려놓음)
      if (id < 0) { let best = 0, bd = 1e9; const lo = sb.off[p.layer], hi = lo + sb.layers[p.layer].n; for (let c = lo; c < hi; c++) { const d = (cx[c] - p.b.x) ** 2 + (cy[c] - p.b.y) ** 2; if (d < bd) { bd = d; best = c; } } p.b.x = cx[best]; p.b.y = cy[best]; p.b.vx = p.b.vy = 0; }
      continue;
    }
    if (id < 0 || w.st[id] === GONE) {
      p.mode = 'fall'; p.fallT = fallS; p.b.vx = p.b.vy = 0; p.b.jt = 0;
      ev.fall.push({ i: p.i, layer: p.layer });
    } else if (w.st[id] === FRESH && w.tick > (w.graceTicks || 0) && !(p.safeT > 0)) {
      w.st[id] = STEPPED; w.goneAt[id] = w.tick + stepTicks; w.pending.push(id);
      p.steps++;
      ev.stepped.push(id);
    }
  }

  // 4) 시간이 다 된 밟힘 → 사라짐
  if (w.pending.length) {
    const keep = [];
    for (const id of w.pending) { if (w.goneAt[id] <= w.tick) { w.st[id] = GONE; ev.gone.push(id); } else keep.push(id); }
    w.pending = keep;
  }

  // 5) 끝났나
  const alive = aliveCount(w);
  if (!w.over && !w.practice) {
    const ta = teamAlive(w);
    if (alive <= 0) w.over = 'all';
    else if (ta && Object.keys(ta).length >= 2 && Object.values(ta).filter((n) => n > 0).length <= 1) w.over = 'last';   // 팀전: 남은 팀이 하나
    else if (!ta && w.start >= 2 && alive <= 1) w.over = 'last';
    else if (nowMs >= w.durMs) w.over = 'time';
  }
  return ev;
}

/** 순위용: 탈락한 시각(ms, 살아 있으면 Infinity) */
export const survivedMs = (p) => (p.mode === 'out' ? p.outAt : Infinity);

/** 화면으로 보낼 위치 목록 (한 사람 = [i, x×100, y×100, 층, 상태, 진행×100, vx×100, vy×100]) 상태 0 달림 · 1 공중(점프) · 2 추락 · 3 탈락 */
export function packPlayers(w) {
  const out = [];
  for (const p of w.players) {
    const mode = p.mode === 'out' ? 3 : p.mode === 'fall' ? 2 : p.b.jt > 0 ? 1 : 0;
    const prog = mode === 1 ? Math.round((1 - p.b.jt / (w.mv || MV).JUMP_T) * 100) : mode === 2 ? Math.round((1 - Math.max(0, p.fallT) / (HEX.FALL_MS / 1000)) * 100) : 0;
    out.push([p.i, Math.round(p.b.x * 100), Math.round(p.b.y * 100), p.layer, mode, prog, Math.round(p.b.vx * 100), Math.round(p.b.vy * 100)]);
  }
  return out;
}

/** 저장/복구 (JSON 으로 바로 쓸 수 있는 모양 그대로) */
export const worldSnapshot = (w) => JSON.parse(JSON.stringify(w));
export const worldRestore = (s) => s;
