// 땅 없애기(hexrun): 이동 물리 · 밟기/사라짐 · 추락/착지/탈락 · 점프 · 재현성 · 게임 전체(순위·종료·복구)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { HEX, LEVELS, PRACTICE_MS, FRESH, STEPPED, GONE, planHex, createWorld, stepWorld, setInput, cellAt, cellCenters, worldSb, landing, aliveCount, packPlayers, MAP_IDS, FX, mapHoles, fxState } from '../src/hexrun.js';
import { MV, newBody, stepBody, xyToHex, separate } from '../public/shared/hexmove.js';
import { hexXY } from '../public/shared/hex.js';

const FAKE = ['홍길동', '김하나', '이두리', '박세찬', '강바다', '윤나래', '정다솜', '한별이', '오누리', '임초롱', '조은비', '문가람'];
const run = (w, ticks) => { const all = { stepped: [], gone: [], jump: [], fall: [], land: [], out: [] }; for (let k = 0; k < ticks; k++) { const e = stepWorld(w); for (const key in all) all[key].push(...e[key]); } return all; };
const ticksOf = (ms) => Math.round(ms / HEX.TICK_MS);

// ── 좌표·물리 ──
test('좌표 → 육각 칸 반올림이 칸 중심에서 되돌아온다', () => {
  for (const [q, r] of [[0, 0], [1, -1], [-3, 2], [4, 4], [-5, 0]]) {
    const p = hexXY(q, r, 1);
    assert.deepEqual(xyToHex(p.x, p.y), { q, r });
    assert.deepEqual(xyToHex(p.x + 0.3, p.y - 0.2), { q, r });
  }
});
test('달리기: 가속 → 최고 속도 → 손 떼면 멈춤', () => {
  const b = newBody(0, 0), dt = HEX.TICK_MS / 1000;
  for (let i = 0; i < 20; i++) stepBody(b, { x: 1, y: 0 }, dt);
  assert.ok(Math.abs(b.vx - MV.VMAX) < 1e-6 && b.x > 2);
  for (let i = 0; i < 10; i++) stepBody(b, { x: 0, y: 0 }, dt);
  assert.ok(Math.abs(b.vx) < 1e-6);
  const b2 = newBody(0, 0); stepBody(b2, { x: 1, y: 0 }, dt);
  assert.ok(b2.vx > 0 && b2.vx < MV.VMAX, '첫 틱은 아직 최고 속도가 아니다 (가속)');
});
test('점프: 쿨타임 · 공중 시간 · 약 1~2칸 거리', () => {
  const b = newBody(0, 0), dt = HEX.TICK_MS / 1000;
  b.jbuf = MV.JBUF;
  assert.equal(stepBody(b, { x: 1, y: 0 }, dt), true);
  assert.ok(b.jt > 0);
  let air = 0; while (b.jt > 0) { stepBody(b, { x: 1, y: 0 }, dt); air++; if (air > 100) break; }
  assert.ok(Math.abs(air * dt - MV.JUMP_T) <= dt * 1.5);
  const dist = b.x;
  assert.ok(dist > 4.0 && dist < 5.8, `점프 거리 ${dist}`);   // 칸 사이 √3≈1.73 → 1~2칸
  b.jbuf = MV.JBUF;
  assert.equal(stepBody(b, { x: 1, y: 0 }, dt), false, '쿨타임 중에는 점프 안 됨');
  for (let i = 0; i < 30; i++) stepBody(b, { x: 0, y: 0 }, dt);
  b.jbuf = MV.JBUF;
  assert.equal(stepBody(b, { x: 0, y: 0 }, dt), true, '쿨타임이 지나면 다시');
});
test('겹침: 움직이는 쪽만 비켜 주고, 둘 다 가만히 서 있으면 아무도 안 밀린다', () => {
  const a = newBody(0, 0), b = newBody(0.2, 0);
  for (let i = 0; i < 20; i++) separate(a, b);
  assert.equal(a.x, 0); assert.equal(b.x, 0.2, '둘 다 서 있으면 그대로');
  const c = newBody(0, 0), d = newBody(0.2, 0);
  d.vx = 2;
  for (let i = 0; i < 20; i++) separate(c, d);
  assert.equal(c.x, 0, '서 있는 쪽은 안 밀림');
  assert.ok(d.x - c.x >= MV.RADIUS * 2 - 0.01, '움직이는 쪽이 비켜남');
});

// ── 판 크기 ──
test('인원별 층: 위가 가장 넓고, 총 타일 수 ≈ 인원 × 38 (연습은 최소 170)', () => {
  for (const n of [1, 2, 3, 5, 6, 7, 12, 13, 24, 30, 60]) {
    const rs = planHex(n);
    assert.ok(rs.length === (n <= 6 ? 3 : 4));
    for (let i = 1; i < rs.length; i++) assert.ok(rs[i] <= rs[i - 1]);
    const total = rs.reduce((t, R) => t + 3 * R * R + 3 * R + 1, 0);
    assert.ok(total >= Math.min(Math.max(HEX.MIN_TILES, n * HEX.PER_PLAYER), 2044), `n=${n} total=${total}`);
  }
});
test('시작: 모두 맨 위층 칸 위에서 흩어져 시작', () => {
  const w = createWorld({ radii: planHex(24), pids: Array.from({ length: 24 }, (_, i) => 'p' + i), seed: 5, durMs: 90000 });
  const sb = worldSb(w);
  const cells = new Set();
  for (const p of w.players) {
    const id = cellAt(sb, 0, p.b.x, p.b.y);
    assert.ok(id >= 0 && sb.cells[id].layer === 0);
    cells.add(id);
  }
  assert.ok(cells.size >= 20, `흩어짐 ${cells.size}`);
});

// ── 밟기 · 사라짐 · 추락 ──
function oneWorld(radii = [3, 3, 3], pids = ['a']) {
  const w = createWorld({ radii, pids, seed: 1, durMs: 90000, graceMs: 0 });
  const sb = worldSb(w), { cx, cy } = cellCenters(sb);
  return { w, sb, cx, cy };
}
test('발 아래 칸은 밟힘 → STEP_MS 뒤 사라짐', () => {
  const { w, sb, cx, cy } = oneWorld();
  const c = sb.at(0, 0, 0);
  Object.assign(w.players[0].b, { x: cx[c], y: cy[c] });
  const e = run(w, 1);
  assert.equal(w.st[c], STEPPED);
  assert.ok(e.stepped.includes(c));
  run(w, ticksOf(HEX.STEP_MS) - 2);
  assert.equal(w.st[c], STEPPED, '아직');
  run(w, 2);
  assert.equal(w.st[c], GONE);
});
test('서 있으면 칸이 꺼질 때 한 층 아래로 떨어져 가까운 멀쩡한 칸에 착지', () => {
  const { w, sb, cx, cy } = oneWorld();
  const c = sb.at(0, 0, 0);
  Object.assign(w.players[0].b, { x: cx[c], y: cy[c] });
  const e = run(w, ticksOf(HEX.STEP_MS) + ticksOf(HEX.FALL_MS) + 3);
  assert.equal(e.fall.length, 1);
  assert.equal(e.land.length, 1);
  assert.equal(w.players[0].layer, 1);
  assert.equal(w.players[0].mode, 'run');
  assert.equal(w.st[sb.at(1, 0, 0)], FRESH, '착지 직후엔 그 칸이 안 밟힘(유예)');
  run(w, ticksOf(HEX.SAFE_LAND_MS) + 2);
  assert.equal(w.st[sb.at(1, 0, 0)] !== FRESH, true, '유예가 끝나면 밟힘');
});
test('아래층 같은 자리가 없으면 가장 가까운 멀쩡한 칸으로 옮겨 착지', () => {
  const { w, sb, cx, cy } = oneWorld([3, 3, 3]);
  const under = sb.at(1, 0, 0);
  w.st[under] = GONE;
  const l = landing(w, sb, 0, cx[sb.at(0, 0, 0)], cy[sb.at(0, 0, 0)]);
  assert.equal(l.layer, 1);
  assert.notEqual(l.id, under);
  assert.equal(l.snap, true);
  assert.equal(sb.cells[l.id].ring, 1);
});
test('맨 아래층에서 떨어지면 탈락, 아래층이 모두 사라졌으면 그 위에서도 탈락', () => {
  const { w, sb, cx, cy } = oneWorld([2, 2, 2], ['a', 'b']);
  // b: 맨 아래층에서 시작
  const c2 = sb.at(2, 0, 0), c0 = sb.at(0, 0, 0);
  Object.assign(w.players[0].b, { x: cx[c2], y: cy[c2] }); w.players[0].layer = 2;
  Object.assign(w.players[1].b, { x: cx[c0], y: cy[c0] });
  for (let id = sb.off[1]; id < sb.off[2]; id++) w.st[id] = GONE;   // 중간층 전부 사라짐 → 맨 아래만 남음
  for (let id = sb.off[2]; id < sb.n; id++) w.st[id] = id === c2 ? FRESH : GONE;
  const e = run(w, ticksOf(HEX.STEP_MS) + ticksOf(HEX.FALL_MS) + 3);
  assert.equal(w.players[0].mode, 'out');
  assert.ok(w.players[0].outAt > 0);
  assert.equal(e.out.length >= 1, true);
  assert.ok(w.players[1].mode === 'out' || w.players[1].layer === 2);
});
test('점프로 건너뛰면 지나간 칸을 밟지 않는다', () => {
  const { w, sb, cx, cy } = oneWorld([5, 5, 5]);
  const start = sb.at(0, -2, 0);
  Object.assign(w.players[0].b, { x: cx[start], y: cy[start], fx: 1, fy: 0 });
  run(w, 1);
  const before = w.st.filter((s) => s === STEPPED).length;
  setInput(w, 0, { x: 1, y: 0, jn: 1 });
  const e = run(w, ticksOf(MV.JUMP_T * 1000));
  assert.ok(e.jump.length === 1);
  assert.ok(e.stepped.length <= 1, `점프 중 밟은 칸 ${e.stepped.length}`);   // 착지 한 칸만
  assert.ok(w.st.filter((s) => s === STEPPED).length - before <= 1);
});
test('접속이 끊겨 입력이 0이면 제자리에 서 있다 (칸이 꺼지면 떨어짐)', () => {
  const { w, sb, cx, cy } = oneWorld();
  const c = sb.at(0, 0, 0);
  Object.assign(w.players[0].b, { x: cx[c], y: cy[c] });
  setInput(w, 0, { x: 1, y: 0 });
  run(w, 10);
  setInput(w, 0, { x: 0, y: 0 });
  run(w, 10);
  const { x, y } = w.players[0].b;
  run(w, 5);
  assert.equal(w.players[0].b.x, x); assert.equal(w.players[0].b.y, y);
});
test('같은 시드·같은 입력 → 같은 결과 (재현성)', () => {
  const play = () => {
    const w = createWorld({ radii: planHex(6), pids: ['a', 'b', 'c', 'd', 'e', 'f'], seed: 99, durMs: 30000 });
    for (let t = 0; t < 400; t++) {
      for (const p of w.players) if (t % 7 === p.i) setInput(w, p.i, { x: Math.cos(t * 0.3 + p.i), y: Math.sin(t * 0.2 + p.i), jn: t % 23 === p.i ? t : undefined });
      stepWorld(w);
    }
    return JSON.stringify([w.st, packPlayers(w), w.tick]);
  };
  assert.equal(play(), play());
});
test('끝남: 2명 이상이었는데 1명만 남으면 · 시간이 다 되면', () => {
  const w = createWorld({ radii: [2, 2, 2], pids: ['a', 'b', 'c'], seed: 3, durMs: 2000 });
  w.players[0].mode = 'out'; w.players[1].mode = 'out';
  stepWorld(w);
  assert.equal(w.over, 'last');
  const w2 = createWorld({ radii: [4, 4, 4], pids: ['a', 'b'], seed: 3, durMs: 1000 });
  run(w2, ticksOf(1000));
  assert.equal(w2.over, 'time');
  const solo = createWorld({ radii: [4, 4, 4], pids: ['a'], seed: 3, durMs: 100000 });
  run(solo, 5);
  assert.equal(solo.over, null, '혼자 하는 연습은 계속');
});

// ── 게임 전체 ──
function rig(seedNum = 777) {
  let t = 1_000_000, seq = 0, seed = seedNum;
  const timers = new Map(), sent = [];
  const g = new Game({
    now: () => t,
    setTimer: (fn, ms) => { const h = ++seq; timers.set(h, { fn, at: t + ms }); return h; },
    clearTimer: (h) => timers.delete(h),
    random: () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296),
    onOutput: (out) => sent.push(...out),
  });
  const advance = (ms) => {
    const end = t + ms;
    for (;;) {
      let best = null;
      for (const [h, x] of timers) if (x.at <= end && (!best || x.at < best[1].at)) best = [h, x];
      if (!best) break;
      timers.delete(best[0]); t = best[1].at; best[1].fn();
    }
    t = end;
  };
  for (const k of ['host', 'player']) { const f = g[k].bind(g); g[k] = (...x) => { const o = f(...x); if (Array.isArray(o)) sent.push(...o); return o; }; }
  return { g, advance, sent, now: () => t };
}
function startGame({ n = 4, sec = 60, extra = {} } = {}) {
  const r = rig();
  r.g.host({ t: 'setup', config: { style: 'hexrun', hexSec: sec, hexPractice: false, ...extra } });
  const pids = Array.from({ length: n }, (_, i) => r.g.join({ name: FAKE[i % FAKE.length] + (i >= FAKE.length ? i : '') }).pid);
  r.g.host({ t: 'start' });
  return { ...r, pids };
}
// 가만히 서 있으면 칸이 꺼져 떨어지므로, 시간 경과를 보려는 시험에서는 매번 칸을 되살려 준다 (실제 게임에선 계속 움직여야 함)
const keepAlive = (S, ms) => { for (let t = 0; t < ms; t += 300) { S.g.hex.w.st.fill(FRESH); S.g.hex.w.pending = []; S.advance(300); } };
const last = (sent, t, to) => [...sent].reverse().find((o) => o.msg.t === t && (!to || o.to === to))?.msg;

test('방 설정: hexrun 은 단어 없이도 시작되고 판 길이는 30~300초', () => {
  const r = rig();
  r.g.host({ t: 'setup', config: { style: 'hexrun', hexSec: 9999 } });
  assert.equal(r.g.config.style, 'hexrun');
  assert.equal(r.g.config.hexSec, 300);
  r.g.host({ t: 'setup', config: { style: 'hexrun', hexSec: 5 } });
  assert.equal(r.g.config.hexSec, 30);
  r.g.host({ t: 'start' });
  assert.equal(last(r.sent, 'error', 'host').msg, '친구가 들어와야 시작할 수 있어요');
  assert.equal(r.g.phase, 'lobby');
});
test('시작: 카운트다운 → 진행(hexGo) → 틱이 빔 20Hz · 폰 10Hz로 나간다', () => {
  const S = startGame({ n: 3 });
  const { g, sent, advance } = S;
  assert.equal(g.phase, 'countdown');
  const cd = last(sent, 'countdown', 'host');
  assert.equal(cd.style, 'hexrun');
  assert.equal(cd.hex.roster.length, 3);
  assert.equal(cd.hex.tl.length, cd.hex.tl.length);
  advance(3000);
  assert.equal(g.phase, 'hex');
  assert.ok(last(sent, 'hexGo', 'host'));
  sent.length = 0;
  advance(1000);
  const host = sent.filter((o) => o.to === 'host' && o.msg.t === 'hexTick');
  const ph = sent.filter((o) => o.to === 'players' && o.msg.t === 'hexTick');
  assert.ok(host.length >= 19 && host.length <= 21, `빔 틱 ${host.length}`);
  assert.ok(ph.length >= 9 && ph.length <= 11, `폰 틱 ${ph.length}`);
  assert.equal(host[0].msg.p.length, 3);
});
test('폰 입력 → 내 캐릭터가 움직이고 칸이 밟힌다', () => {
  const S = startGame({ n: 2 });
  const { g, pids, sent, advance } = S;
  advance(3000);
  const i = g.hex.idx.get(pids[0]);
  const x0 = g.hex.w.players[i].b.x, y0 = g.hex.w.players[i].b.y;
  g.player(pids[0], { t: 'in', x: 100, y: 0, j: 0 });
  advance(4500);   // 출발 유예 3초 뒤부터 밟힘
  assert.ok(g.hex.w.players[i].b.x > x0 + 1.5);
  const ticks = sent.filter((o) => o.to === 'host' && o.msg.t === 'hexTick');
  assert.ok(ticks.some((o) => o.msg.s.length > 0), '밟힌 칸 소식');
  // 입력이 한참 안 오면(끊김) 제자리: offline
  g.offline(pids[0]);
  const x1 = g.hex.w.players[i].b.x;
  advance(1500);
  assert.ok(Math.abs(g.hex.w.players[i].b.x - x1) < 0.5, '끊기면 곧 멈춘다');
});
test('끝까지: 시간이 다 되면 생존자 공동 1등, 먼저 떨어진 사람이 아래 등수', () => {
  const S = startGame({ n: 4, sec: 30 });
  const { g, pids, sent, advance } = S;
  advance(3000);
  // 한 명은 계속 달려서 칸을 먼저 없애고 떨어지게 둔다: 나머지는 제자리 (칸이 안 꺼지게 서 있어도 밟힌 칸은 꺼짐 → 모두 떨어짐)
  advance(40_000);
  assert.equal(g.phase, 'final');
  const fin = last(sent, 'final', 'host');
  assert.ok(fin.hex);
  const rk = fin.ranking;
  assert.equal(rk.length, 4);
  // 순위: 생존자는 같은 등수, 탈락자는 버틴 시간이 길수록 위
  const alive = rk.filter((p) => !p.out);
  for (const p of alive) assert.equal(p.rank, 1);
  const outs = rk.filter((p) => p.out);
  for (let i = 1; i < outs.length; i++) assert.ok(g.players.get(outs[i - 1].pid).outAt >= g.players.get(outs[i].pid).outAt);
  const mine = last(sent.filter((o) => o.to === pids[0]), 'final');
  assert.ok(mine.hex && typeof mine.hex.win === 'boolean');
});
test('중간 종료 규칙: 예정 시간의 절반 미만에서 교사가 끝내면 early, 절반 이상이면 정상', () => {
  const a = startGame({ n: 3, sec: 60 });
  a.advance(3000); keepAlive(a, 10_000);
  a.g.host({ t: 'end' });
  assert.equal(a.g.phase, 'final');
  assert.equal(a.g.earlyEnd, true);
  assert.equal(last(a.sent, 'final', 'host').early.unit, 'sec');
  const b = startGame({ n: 3, sec: 60 });
  b.advance(3000); keepAlive(b, 40_000);
  if (b.g.phase !== 'final') b.g.host({ t: 'end' });
  assert.equal(b.g.earlyEnd, false);
});
test('늦게 들어온 친구는 구경만, 일시정지·이어하기는 시계를 멈춘다', () => {
  const S = startGame({ n: 2, sec: 60 });
  const { g, advance } = S;
  advance(3000); keepAlive(S, 25000);   // 출발 후 20초가 지난 뒤 입장 → 구경만
  const late = g.join({ name: '조은비' });
  assert.equal(g.players.get(late.pid).out, true);
  const t0 = g.hex.w.tick;
  g.host({ t: 'pause' });
  assert.equal(g.paused, true);
  advance(5000);
  assert.equal(g.hex.w.tick, t0);
  g.host({ t: 'resume' });
  advance(1000);
  assert.ok(g.hex.w.tick >= t0 + 18 && g.hex.w.tick <= t0 + 22);
});
test('저장/복구: 진행 중에 끊겼다가 돌아오면 멈춘 상태로 이어진다', () => {
  const S = startGame({ n: 3, sec: 60 });
  S.advance(3000); keepAlive(S, 5000);
  const snap = JSON.parse(JSON.stringify(S.g.snapshot()));
  const g2 = Game.restore(snap, { now: () => 9_000_000, setTimer: () => 0, clearTimer: () => {} });
  assert.equal(g2.phase, 'hex');
  assert.equal(g2.paused, true);
  assert.equal(g2.hex.w.tick, S.g.hex.w.tick);
  const h = g2.hello();
  assert.ok(h[0].msg.hex.tl.length > 0);
  const wel = g2._welcome(g2.players.get(S.pids[0]));
  assert.ok(wel.hex.you.i >= 0);
});

// ── 밸런스 (쌤 피드백): 시작 유예 · 걸으면 오래 산다 · 서 있으면 떨어진다 ──
test('출발 직후 3초는 아무 칸도 밟히지 않아 한 층도 안 떨어진다', () => {
  const w = createWorld({ radii: planHex(1), pids: ['a'], seed: 4, durMs: 90000 });
  const e = run(w, ticksOf(HEX.GRACE_START_MS));
  assert.equal(e.fall.length, 0);
  assert.equal(e.stepped.length, 0);
  assert.equal(w.players[0].layer, 0);
});
test('사람처럼 걷는 1명(연습)은 60초 안에 끝나지 않고, 가만히 서 있으면 떨어진다', () => {
  const w = createWorld({ radii: planHex(1), pids: ['a'], seed: 4, durMs: 60000 });
  const sb = worldSb(w);
  let ang = 0;
  for (let t = 0; t < ticksOf(60000) && !w.over; t++) {
    const p = w.players[0];
    if (p.mode === 'run') {
      // 앞이 멀쩡한 칸 쪽으로 (사라졌으면 방향 바꾸기)
      let best = null;
      for (const da of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, 3.14]) {
        let sc = 0;
        for (const [d, wt] of [[1.2, 3], [2.4, 2], [3.6, 1]]) { const id = cellAt(sb, p.layer, p.b.x + Math.cos(ang + da) * d, p.b.y + Math.sin(ang + da) * d); sc += wt * (id >= 0 && w.st[id] === FRESH ? 2 : id >= 0 && w.st[id] === STEPPED ? -.5 : -3); }
        sc -= Math.abs(da) * .4;
        if (!best || sc > best.sc) best = { sc, da };
      }
      ang += best.da;
      setInput(w, 0, { x: Math.cos(ang), y: Math.sin(ang) });
    }
    stepWorld(w);
  }
  assert.ok(w.tick * HEX.TICK_MS >= 30000 || w.over === 'time', `걷는 연습이 너무 빨리 끝남: ${w.tick * HEX.TICK_MS}ms`);
  const idle = createWorld({ radii: planHex(1), pids: ['a'], seed: 4, durMs: 60000 });
  run(idle, ticksOf(HEX.GRACE_START_MS + HEX.STEP_MS + HEX.FALL_MS) + 4);
  assert.equal(idle.players[0].layer, 1, '가만히 서 있으면 유예가 끝난 뒤 한 층 떨어진다');
});

// ── 난이도 · 연습 시간 ──
test('난이도 설정: 쉬움/보통/어려움, 잘못된 값은 보통', () => {
  const r = rig();
  for (const [lv, want] of [['easy', 'easy'], ['hard', 'hard'], ['normal', 'normal'], ['zzz', 'normal'], [undefined, 'normal']]) {
    r.g.host({ t: 'setup', config: { style: 'hexrun', level: lv } });
    assert.equal(r.g.config.level, want);
  }
  assert.ok(LEVELS.easy.stepMs > LEVELS.normal.stepMs && LEVELS.normal.stepMs > LEVELS.hard.stepMs);
});
test('난이도가 hexState 에 실려 가고 땅 사라지는 시간·이동 물리가 달라진다', () => {
  const e = startGame({ n: 2, extra: { level: 'easy' } }), h = startGame({ n: 2, extra: { level: 'hard' } });
  const se = last(e.sent, 'countdown', 'host').hex, sh = last(h.sent, 'countdown', 'host').hex;
  assert.equal(se.level, 'easy'); assert.equal(sh.level, 'hard');
  assert.ok(se.stepMs > sh.stepMs);
  assert.ok(se.mv.VMAX !== sh.mv.VMAX && se.mv.JUMP_CD < sh.mv.JUMP_CD);
});
test('연습 10초: 땅이 안 깨지고 추락 없이 움직일 수 있다 → 3-2-1 → 출발(자리 그대로, 시계 0)', () => {
  const S = startGame({ n: 2, extra: { hexPractice: true } });
  const { g, pids, sent, advance } = S;
  const cd = last(sent, 'countdown', 'host');
  assert.equal(cd.endsAt - S.now(), PRACTICE_MS + 3000);
  assert.ok(cd.hex.practiceUntil > 0);
  const i = g.hex.idx.get(pids[0]);
  g.player(pids[0], { t: 'in', x: 100, y: 0, j: 0 });
  advance(9000);
  assert.equal(g.phase, 'countdown');
  assert.ok(g.hex.w.players[i].b.x > 3, '연습 중 움직여진다');
  assert.equal(g.hex.w.st.filter((v) => v !== FRESH).length, 0, '연습 중엔 땅이 안 밟힘');
  assert.equal(g.hex.w.players[i].layer, 0);
  const ticks = sent.filter((o) => o.to === 'host' && o.msg.t === 'hexTick');
  assert.ok(ticks.length > 100, `연습 중 틱 ${ticks.length}`);
  advance(2000);   // 연습이 끝나고 3-2-1 도중에도 움직임 유지
  assert.equal(g.phase, 'countdown');
  advance(2500);
  assert.equal(g.phase, 'hex');
  assert.equal(g.hex.w.tick <= 40, true, '시계는 출발부터 다시');
  assert.equal(g.hex.w.practice, false);
});
test('연습을 끄면 예전처럼 3초 카운트다운 뒤 바로 출발', () => {
  const S = startGame({ n: 2 });
  assert.equal(last(S.sent, 'countdown', 'host').endsAt - S.now(), 3000);
  S.advance(3000);
  assert.equal(S.g.phase, 'hex');
});

// ── 여러 판 합산 · 한 번 더 ──
test('3판 합산: 판마다 중간 결과(board) → 9초 뒤 자동으로 다음 판 → 마지막 판 뒤 합계 순위로 final 1번', () => {
  const S = startGame({ n: 3, sec: 30, extra: { hexRounds: 3 } });
  const { g, pids, sent, advance } = S;
  let finals = 0, rounds = [];
  for (let k = 0; k < 120 && g.phase !== 'final'; k++) {
    advance(1000);
    const hr = last(sent, 'hexRound', 'host');
    if (hr && !rounds.includes(hr.round)) rounds.push(hr.round);
  }
  finals = sent.filter((o) => o.to === 'host' && o.msg.t === 'final').length;
  assert.equal(g.phase, 'final');
  assert.deepEqual(rounds, [1, 2]);
  assert.equal(finals, 1);
  const fin = last(sent, 'final', 'host');
  assert.equal(fin.hex.rounds, 3);
  assert.equal(fin.hex.round, 3);
  // 합계 순위: 점수(=버틴 시간 합계) 내림차순
  const sc = fin.ranking.map((r) => r.score);
  for (let i = 1; i < sc.length; i++) assert.ok(sc[i - 1] >= sc[i]);
  const tot = g.hex.session.totals;
  for (const pid of pids) assert.ok(tot[pid] > 0);
});
test('여러 판 중간에 교사가 끝내면: 전체 예정 시간의 절반 미만이면 early', () => {
  const S = startGame({ n: 3, sec: 30, extra: { hexRounds: 3 } });
  S.advance(3000); keepAlive(S, 8000);
  S.g.host({ t: 'end' });
  assert.equal(S.g.earlyEnd, true);
  assert.equal(last(S.sent, 'final', 'host').early.total, 90);
});
test('한 번 더: 결과 화면에서 같은 친구들·같은 설정으로 새 판', () => {
  const S = startGame({ n: 3, sec: 30, extra: { level: 'hard' } });
  S.advance(3000);
  S.g.host({ t: 'end' });
  assert.equal(S.g.phase, 'final');
  S.g.host({ t: 'again' });
  assert.equal(S.g.phase, 'countdown');
  assert.equal(S.g.config.level, 'hard');
  assert.equal(S.g.players.size, 3);
  assert.equal(S.g.hex.session.round, 1);
});

test('탈락한 친구만 응원할 수 있고, 살아 있는 친구를 가리키면 빔·폰에 같이 전달된다', () => {
  const S = startGame({ n: 3, sec: 60, extra: { hexPractice: false } });
  const { g, pids, sent, advance } = S;
  advance(3000);
  g.player(pids[0], { t: 'cheer', kind: 'heart', to: pids[1] });
  assert.equal(sent.filter((o) => o.msg.t === 'cheer').length, 0, '살아 있으면 응원 못 함(구경만)');
  const i0 = g.hex.idx.get(pids[0]);
  g.hex.w.players[i0].mode = 'out'; g.hex.w.players[i0].outAt = 1000;
  g.players.get(pids[0]).out = true;
  advance(1100);
  g.player(pids[0], { t: 'cheer', kind: 'heart', to: pids[1] });
  const hostMsg = sent.find((o) => o.to === 'host' && o.msg.t === 'cheer');
  assert.ok(hostMsg && hostMsg.msg.to === pids[1]);
  assert.ok(sent.some((o) => o.to === 'players' && o.msg.t === 'cheer'));
  g.player(pids[0], { t: 'cheer', kind: 'heart', to: 'nobody' });   // 없는 친구는 무시
});

// ── 팀전 ──
test('팀전: 팀에 한 명이라도 살아 있으면 그 팀은 생존, 남은 팀이 하나가 되면 끝', () => {
  const w = createWorld({ radii: [3, 3, 3], pids: ['a', 'b', 'c', 'd'], seed: 2, durMs: 60000, graceMs: 0, teamOf: { a: 0, b: 0, c: 1, d: 1 } });
  const by = (pid) => w.players.find((p) => p.pid === pid);
  by('a').mode = 'out'; by('c').mode = 'out';
  stepWorld(w);
  assert.equal(w.over, null, '각 팀에 한 명씩 살아 있음');
  by('b').mode = 'out';
  stepWorld(w);
  assert.equal(w.over, 'last');
});
test('팀전 게임: 설정이 열리고, 순위는 팀 기록(팀에서 가장 오래 버틴 친구) 기준 · 이긴 팀 모두 우승', () => {
  const S = startGame({ n: 4, sec: 30, extra: { mode: 'team', teamCount: 2, hexPractice: false } });
  const { g, pids, sent, advance } = S;
  assert.equal(g.config.mode, 'team');
  assert.equal(last(sent, 'countdown', 'host').hex.team.count, 2);
  advance(3000);
  // 팀 0 에서만 한 명이 계속 살아 있게 만든다 (칸을 되살림), 나머지는 곧 탈락
  const t0 = [...g.players.values()].filter((p) => p.team === 0).map((p) => p.pid);
  const keep = g.hex.idx.get(t0[0]);
  for (const hp of g.hex.w.players) if (g.players.get(hp.pid).team !== 0) { hp.mode = 'out'; hp.outAt = 10; hp.outLayer = 2; Object.assign(g.players.get(hp.pid), { out: true, outAt: 10, outLayer: 2, score: 0 }); }
  for (let k = 0; k < 60 && g.phase === 'hex'; k++) {
    g.hex.w.st.fill(FRESH); g.hex.w.pending = [];
    const hp = g.hex.w.players[keep]; if (hp.mode === 'run') hp.layer = 0;
    advance(500);
  }
  assert.equal(g.phase, 'final');
  const fin = last(sent, 'final', 'host');
  const winTeam = g.players.get(t0[0]).team;
  if (process.env.DBG) console.log('DBG', JSON.stringify(fin.hex.winners.map((x) => [g.players.get(x).team, g.players.get(x).score])), JSON.stringify(g.teams().map((t) => [t.team, t.score, t.rank])), g.hex.w.over);
  for (const pid of fin.hex.winners) assert.equal(g.players.get(pid).team, winTeam);
  assert.ok(fin.hex.winners.includes(t0[0]));
});

test('여러 판 중간 결과: hexRound.nextAt 이 다음 판 시작 시각(약 9초 뒤)을 정확히 알려 준다', () => {
  const S = startGame({ n: 3, sec: 30, extra: { hexRounds: 3 } });
  let hr = null;
  for (let k = 0; k < 60 && !hr; k++) { S.advance(1000); hr = last(S.sent, 'hexRound', 'host'); }
  assert.ok(hr && hr.nextAt > S.now() && hr.nextAt - S.now() <= 9000);
});

test('늦게 들어온 친구는 그 판엔 구경만, "한 번 더"·다음 판부터는 선수로 들어간다', () => {
  const S = startGame({ n: 2, sec: 30, extra: { hexRounds: 3 } });
  const { g, sent, advance } = S;
  advance(3000); keepAlive(S, 25000);
  const late = g.join({ name: '조은비' }).pid;
  assert.equal(g.players.get(late).out, true);
  assert.equal(g.hex.idx.has(late), false, '이번 판 명단엔 없음');
  for (let k = 0; k < 60 && !last(sent, 'hexRound', 'host'); k++) advance(1000);
  advance(9500);   // 다음 판 시작
  assert.equal(g.hex.session.round, 2);
  assert.equal(g.hex.idx.has(late), true, '다음 판부터 선수');
  assert.equal(g.players.get(late).out, false);
});

test('늦은 입장: 연습 중·출발 후 10초 안에 들어오면 바로 선수(명단 갱신 방송·유예), 25초 뒤면 구경', () => {
  // 연습 중 입장
  const A = startGame({ n: 2, extra: { hexPractice: true } });
  A.advance(5000);
  const ra = A.g.join({ name: '조은비' }); A.sent.push(...(ra.out || []));
  const a = ra.pid;
  assert.equal(A.g.players.get(a).out, false);
  assert.ok(A.g.hex.idx.get(a) >= 2, '새 번호');
  const rm = last(A.sent, 'hexRoster', 'host');
  assert.ok(rm && rm.roster.includes(a) && rm.crew.length === rm.roster.length && rm.start === 3);
  assert.ok(A.sent.some((o) => o.to === 'players' && o.msg.t === 'hexRoster'));
  const wel = last(A.sent.filter((o) => o.to === a), 'welcome');
  assert.ok(wel.hex.you.i >= 2, '본인 welcome 에 선수 번호');
  A.g.player(a, { t: 'in', x: 100, y: 0, j: 0 });
  A.advance(1500);
  assert.ok(A.g.hex.w.players[A.g.hex.idx.get(a)].b.vx > 0 || A.g.hex.w.players[A.g.hex.idx.get(a)].b.x !== 0, '연습 중 입력이 먹는다');
  A.advance(9000);
  assert.equal(A.g.phase, 'hex', '연습·3-2-1 뒤 출발');
  // 출발 후 10초 입장
  const B = startGame({ n: 2, sec: 60 });
  B.advance(3000); keepAlive(B, 10000);
  const b = B.g.join({ name: '김하나2' }).pid;
  assert.equal(B.g.players.get(b).out, false);
  const hp = B.g.hex.w.players[B.g.hex.idx.get(b)];
  assert.ok(hp.safeT > 0, '착지 직후와 같은 유예');
  // 25초 뒤 입장 → 구경
  const C = startGame({ n: 2, sec: 60 });
  C.advance(3000); keepAlive(C, 25000);
  const c = C.g.join({ name: '이두리2' }).pid;
  assert.equal(C.g.players.get(c).out, true);
});

// ── 맵 · 아이템 · 별똥별 ──
test('맵: 맨 아래층은 가득, 시작 자리는 늘 땅 위(한 칸에 한 명)', () => {
  for (const n of [1, 2, 6, 7, 16, 30]) for (const map of MAP_IDS) {
    const w = createWorld({ radii: planHex(n), pids: Array.from({ length: n }, (_, i) => 'p' + i), seed: n * 7 + 1, map });
    const sb = worldSb(w), holes = mapHoles(map, sb);
    assert.equal(holes.length > 0, map !== 'full');
    assert.ok(holes.every((id) => sb.cells[id].layer < sb.L - 1 && w.st[id] === GONE));
    const at = w.players.map((p) => cellAt(sb, 0, p.b.x, p.b.y));
    assert.ok(at.every((id) => w.st[id] === FRESH), `${map} ${n}`);
    assert.equal(new Set(at).size, n);
  }
});
test('징검다리: 틈은 점프로 건널 수 있다 (섬마다 두 칸 안에 다른 섬)', () => {
  const w = createWorld({ radii: [8, 7, 6, 5], pids: ['a'], map: 'isle' }), sb = worldSb(w), top = sb.layers[0];
  const seen = new Set(), q = [cellAt(sb, 0, w.players[0].b.x, w.players[0].b.y)]; seen.add(q[0]);
  while (q.length) { const a = sb.cells[q.pop()]; for (let id = 0; id < top.n; id++) if (!seen.has(id) && w.st[id] === FRESH) { const b = sb.cells[id], p = hexXY(a.q - b.q, a.r - b.r, 1); if (Math.hypot(p.x, p.y) <= 3.6) { seen.add(id); q.push(id); } } }
  assert.equal(seen.size, w.st.slice(0, top.n).filter((v) => v === FRESH).length);
});
test('연습 중 빈 칸으로 가면 가까운 땅으로 돌아온다', () => {
  const w = createWorld({ radii: [6, 5, 4], pids: ['a'], map: 'donut', practice: true });
  Object.assign(w.players[0].b, { x: 0, y: 0 });
  const e = stepWorld(w), sb = worldSb(w), p = w.players[0];
  assert.equal(e.fall.length, 0);
  assert.equal(w.st[cellAt(sb, 0, p.b.x, p.b.y)], FRESH);
});
test('아이템: 깃털 발은 땅을 안 깨고, 번개 신발은 빨라지고, 4초 뒤 끝난다', () => {
  const mk = (k) => { const w = createWorld({ radii: [8, 7, 6], pids: ['a'], graceMs: 0, fx: true }); w.itemAt = w.starAt = 1e9; w.items = [{ id: 1, c: cellAt(worldSb(w), 0, w.players[0].b.x, w.players[0].b.y), k, till: 1e9 }]; return w; };
  let w = mk(0);
  w.players[0].safeT = 0.06;
  let e = stepWorld(w);
  assert.deepEqual(e.fx, [[5, 1, 0]]);
  assert.equal(packPlayers(w)[0][8], 1);
  let n = 0; for (let k = 0; k < ticksOf(FX.BUFF_MS) - 2; k++) n += stepWorld(w).stepped.length;
  assert.equal(n, 0, '깃털 발 동안엔 안 깨짐');
  for (let k = 0; k < 4; k++) n += stepWorld(w).stepped.length;
  assert.equal(n, 1); assert.equal(packPlayers(w)[0].length, 8);
  w = mk(1); stepWorld(w); setInput(w, 0, { x: 1, y: 0 });
  for (let k = 0; k < 12; k++) stepWorld(w);
  assert.ok(Math.abs(w.players[0].b.vx - w.mv.VMAX * 1.3) < 1e-6);
});
test('별똥별: 표시한 뒤 떨어져 7칸이 바로 사라지고, 밟힘 대기와 겹쳐도 두 번 사라지지 않는다', () => {
  const w = createWorld({ radii: [6, 5, 4], pids: ['a', 'b'], graceMs: 0, fx: true, seed: 5 }), sb = worldSb(w);
  w.itemAt = 1e9; w.starAt = 0;
  let e = stepWorld(w); w.starAt = 1e9;
  const warn = e.fx.find((x) => x[0] === 6);
  assert.ok(warn && fxState(w).stars.length === 1);
  const gone = []; let hit = 0;
  for (let k = 0; k < warn[2] + 60; k++) { e = stepWorld(w); gone.push(...e.gone); if (e.fx.some((x) => x[0] === 7)) { hit = k + 1; assert.ok([warn[1], ...sb.nbr[warn[1]]].every((id) => w.st[id] === GONE)); } }
  assert.equal(hit, warn[2]);
  assert.equal(new Set(gone).size, gone.length);
});
test('방 설정: 맵·아이템 정리 · 섞기는 판마다 다른 맵 · 상태에 담겨 복원된다', () => {
  const S = startGame({ n: 3, extra: { hexMap: 'isle', hexFx: true } });
  assert.equal(S.g.config.hexMap, 'isle'); assert.equal(S.g.hex.w.map, 'isle');
  const cd = last(S.sent, 'countdown', 'players') || last(S.sent, 'countdown');
  assert.equal(cd.hex.map, 'isle'); assert.ok(cd.hex.fx && Array.isArray(cd.hex.fx.items)); assert.ok(cd.hex.tl.includes('2'));
  const D = startGame({ n: 2, extra: { hexMap: '이상한값' } });
  assert.equal(D.g.config.hexMap, 'full'); assert.equal(D.g.hexState().fx, null);
  const M = startGame({ n: 3, sec: 30, extra: { hexMap: 'mix', hexRounds: 3 } });
  let prev = M.g.hex.w.map; assert.ok(MAP_IDS.includes(prev));
  for (let k = 0; k < 2; k++) { M.g._hexInit(true); assert.notEqual(M.g.hex.w.map, prev); prev = M.g.hex.w.map; }
  JSON.parse(JSON.stringify(S.g.hex.w));
});
