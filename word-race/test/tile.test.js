// 사라지는 땅 (v2): 격자·층 크기·이동 판정·붕괴·추락·부활·종료·시뮬레이션
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { TILE, FRESH, STEPPED, GONE, planStack, stackTotal, makeRng, roundRng, placeStart, moveTimes, moveOptions, checkMove, landing, resolveRound, reviveCell, isOver, freshTl } from '../src/tile.js';
import { hexBoard, stackBoard, hexDist, within } from '../public/shared/hex.js';

// ── 격자 ──
test('육각 판: 칸 수·이웃·거리', () => {
  for (const R of [1, 2, 3, 4, 5]) assert.equal(hexBoard(R).n, 3 * R * R + 3 * R + 1);
  const b = hexBoard(3);
  assert.equal(b.nbr[b.key(0, 0)].length, 6);
  assert.equal(b.cells.filter((c) => b.nbr[c.id].length === 3).length, 6);   // 꼭짓점 6개
  assert.equal(hexDist(0, 0, 2, -1), 2);
  assert.equal(within(b, b.key(0, 0), 1).length, 7);
});
test('여러 층 판: 번호가 겹치지 않고 아래 칸·뛰어내릴 칸이 맞다', () => {
  const sb = stackBoard([2, 3, 4]);
  assert.equal(sb.n, 19 + 37 + 61);
  assert.equal(new Set(sb.cells.map((c) => c.id)).size, sb.n);
  const top = sb.at(0, 1, -1), under = sb.at(1, 1, -1);
  assert.equal(sb.jump[top][0], under);
  assert.equal(sb.jump[top].length, 7);
  assert.equal(sb.jump[sb.at(2, 0, 0)].length, 0);   // 맨 아래층은 뛰어내릴 곳 없음
  for (const c of sb.cells) for (const n of sb.nbr[c.id]) assert.equal(sb.cells[n].layer, c.layer);
});

// ── 층 크기 공식 ──
test('총 타일 수 ≥ 인원 × 라운드 × 1.1 (층 크기 한계 안에서), 맨 위층은 인원보다 넉넉', () => {
  for (const n of [1, 2, 3, 5, 8, 12, 16, 24, 30]) {
    for (const q of [5, 10, 20, 30]) {
      const rs = planStack(n, q), total = stackTotal(rs), sb = stackBoard(rs);
      assert.ok(total >= Math.ceil(n * q * TILE.SLACK) || rs.slice(1).every((R) => R === TILE.MAX_R), `n=${n} q=${q} total=${total}`);
      assert.ok(sb.layers[0].n >= n, `top n=${n}`);
      assert.ok(rs.length >= 3 && rs.length <= 4);
      for (let i = 1; i < rs.length; i++) assert.ok(rs[i] >= rs[i - 1], '아래층이 더 넓다');
    }
  }
});

// ── 시작 배치 ──
test('시작 배치: 모두 맨 위층의 서로 다른 칸 · 시드 재현', () => {
  const sb = stackBoard(planStack(20, 20)), pids = Array.from({ length: 20 }, (_, i) => 'p' + i);
  const a = placeStart(sb, pids, makeRng(5)), b = placeStart(sb, pids, makeRng(5)), c = placeStart(sb, pids, makeRng(6));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(new Set(Object.values(a)).size, 20);
  for (const cell of Object.values(a)) assert.equal(sb.cells[cell].layer, 0);
  const one = placeStart(sb, ['x'], makeRng(1));
  assert.equal(Object.keys(one).length, 1);
});

test('이동 시간: 빠른 1/3 → 6초, 중간 → 5초, 나머지 → 4초', () => {
  const m = moveTimes(['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual([m.a, m.b, m.c, m.d, m.e, m.f], [6000, 6000, 5000, 5000, 4000, 4000]);
  assert.deepEqual(moveTimes(['solo']), { solo: 6000 });
});

// ── 이동 판정 ──
test('이동 판정: 걷기·뛰어내리기·먼 칸·찬 칸·사라진 칸·밟힌 칸·같은 칸 충돌', () => {
  const sb = stackBoard([2, 3, 4]);
  const from = sb.at(0, 0, 0);
  let tl = freshTl(sb);
  const set = (i, ch) => { tl = tl.slice(0, i) + ch + tl.slice(i + 1); };
  set(from, STEPPED);
  const occ = new Set([from]);
  const o = moveOptions(sb, tl, occ, from);
  assert.equal(o.walk.length, 6);
  assert.equal(o.jump.length, 7);
  const w = o.walk[0], j = o.jump[0], reserved = new Map();
  assert.deepEqual(checkMove({ sb, tl, occ, reserved, pid: 'a', from, to: w }), { ok: true, kind: 'walk' });
  assert.deepEqual(checkMove({ sb, tl, occ, reserved, pid: 'a', from, to: j }), { ok: true, kind: 'jump' });
  assert.equal(checkMove({ sb, tl, occ, reserved, pid: 'a', from, to: sb.at(2, 0, 0) }).why, 'far');   // 두 층 아래
  assert.equal(checkMove({ sb, tl, occ, reserved, pid: 'a', from, to: -3 }).why, 'bad');
  reserved.set(w, 'b');
  assert.equal(checkMove({ sb, tl, occ, reserved, pid: 'a', from, to: w }).why, 'taken');
  assert.equal(checkMove({ sb, tl, occ, reserved, pid: 'b', from, to: w }).ok, true);   // 본인 예약은 OK
  set(w, STEPPED);
  assert.equal(checkMove({ sb, tl, occ, reserved: new Map(), pid: 'a', from, to: w }).why, 'gone');
  set(j, GONE);
  assert.equal(checkMove({ sb, tl, occ, reserved: new Map(), pid: 'a', from, to: j }).why, 'gone');
  occ.add(o.walk[1]);
  assert.equal(checkMove({ sb, tl, occ, reserved: new Map(), pid: 'a', from, to: o.walk[1] }).why, 'occupied');
});

// ── 붕괴·추락 ──
test('붕괴: 걸은 학생은 새 칸으로, 제자리는 바로 아래 칸으로 추락, 밟은 칸은 사라진다', () => {
  const sb = stackBoard([2, 3, 4]);
  const a = sb.at(0, 0, 0), b = sb.at(0, 1, 0);
  let tl = freshTl(sb);
  for (const c of [a, b]) tl = tl.slice(0, c) + STEPPED + tl.slice(c + 1);
  const target = sb.nbr[a].find((c) => c !== b);
  const r = resolveRound({ sb, tl, pos: { A: a, B: b }, sel: { A: target }, rng: makeRng(1) });
  assert.equal(r.pos.A, target);
  assert.equal(r.tl[target], STEPPED);
  assert.equal(r.tl[a], GONE); assert.equal(r.tl[b], GONE);
  assert.deepEqual(r.gone.sort((x, y) => x - y), [a, b].sort((x, y) => x - y));
  assert.deepEqual(r.moves, [{ pid: 'A', from: a, to: target, kind: 'walk' }]);
  const fall = r.falls.find((f) => f.pid === 'B');
  assert.equal(fall.to, sb.at(1, 1, 0));   // 바로 아래 칸
  assert.equal(r.tl[fall.to], STEPPED);
  assert.equal(r.pos.B, fall.to);
});
test('뛰어내리기: 아래층 칸으로 가고 밟힌다', () => {
  const sb = stackBoard([2, 3, 4]);
  const a = sb.at(0, 0, 0);
  let tl = freshTl(sb); tl = tl.slice(0, a) + STEPPED + tl.slice(a + 1);
  const to = sb.jump[a][2];
  const r = resolveRound({ sb, tl, pos: { A: a }, sel: { A: to }, rng: makeRng(2) });
  assert.equal(r.moves[0].kind, 'jump');
  assert.equal(sb.cells[r.pos.A].layer, 1);
});
test('추락: 아래 칸이 차 있으면 가장 가까운 빈 칸, 층이 꽉 차면 더 아래, 맨 아래층이면 탈락', () => {
  const sb = stackBoard([1, 2, 3]);
  const a = sb.at(0, 0, 0);
  let tl = freshTl(sb);
  const set = (i, ch) => { tl = tl.slice(0, i) + ch + tl.slice(i + 1); };
  set(a, STEPPED);
  const under = sb.at(1, 0, 0);
  const occ = new Set([under]);
  const near = landing(sb, tl, occ, a);
  assert.ok(near != null && near !== under && sb.cells[near].layer === 1);
  assert.equal(stackBoard([1, 2, 3]).cells[near].layer, 1);
  // 2층 전체를 막으면 3층
  const L1 = new Set(); for (let i = sb.off[1]; i < sb.off[2]; i++) L1.add(i);
  const deep = landing(sb, tl, L1, a);
  assert.equal(sb.cells[deep].layer, 2);
  // 맨 아래층은 탈락
  const bottom = sb.at(2, 0, 0); set(bottom, STEPPED);
  assert.equal(landing(sb, tl, new Set(), bottom), null);
  const r = resolveRound({ sb, tl, pos: { Z: bottom }, sel: {}, rng: makeRng(3) });
  assert.deepEqual(r.falls, [{ pid: 'Z', from: bottom, to: null }]);
  assert.equal(r.pos.Z, undefined);
});
test('추락한 두 학생이 같은 칸에 겹치지 않는다', () => {
  const sb = stackBoard([2, 3, 4]);
  let tl = freshTl(sb);
  const cells = [sb.at(0, 0, 0), sb.at(0, 1, 0), sb.at(0, 0, 1), sb.at(0, -1, 1)];
  const pos = {}; cells.forEach((c, i) => { pos['p' + i] = c; tl = tl.slice(0, c) + STEPPED + tl.slice(c + 1); });
  const r = resolveRound({ sb, tl, pos, sel: {}, rng: makeRng(9) });
  assert.equal(new Set(Object.values(r.pos)).size, 4);
});

test('부활 자리: 맨 아래층의 멀쩡하고 빈 칸 / 없으면 null', () => {
  const sb = stackBoard([1, 2, 3]);
  const tl = freshTl(sb), c = reviveCell(sb, tl, new Set(), makeRng(4));
  assert.equal(sb.cells[c].layer, 2);
  const all = tl.split('').map((_, i) => (i >= sb.off[2] ? GONE : FRESH)).join('');
  assert.equal(reviveCell(sb, all, new Set(), makeRng(4)), null);
});
test('종료 조건', () => {
  assert.equal(isOver({ alive: 0, start: 1 }), true);
  assert.equal(isOver({ alive: 1, start: 1 }), false);   // 혼자 하는 방은 계속
  assert.equal(isOver({ alive: 1, start: 3 }), true);
  assert.equal(isOver({ alive: 2, start: 3 }), false);
});

// ── 게임 전체 시뮬레이션 ──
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
const W = Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, word: `word${i}`, meaning: `뜻${i}`, pos: '명', pic: '' }));
const FAKE = ['홍길동', '김하나', '이두리', '박세찬', '강바다', '윤나래', '정다솜', '한별이', '오누리', '임초롱', '조은비', '문가람'];

function setupGame({ n = 4, count = 8, revive = true, seed } = {}) {
  const r = rig(seed);
  const { g } = r;
  g.host({ t: 'setup', config: { style: 'tile', revive, kinds: ['mc_en_ko'], words: W, count, order: 'sequential' } });
  const pids = Array.from({ length: n }, (_, i) => g.join({ name: FAKE[i % FAKE.length] + (i >= FAKE.length ? i : '') }).pid);
  g.host({ t: 'start' });
  r.advance(3000);
  return { ...r, pids };
}
/** 한 라운드: policy(pid, i) → 'ok' | 'bad';  mover 는 걷기/뛰어내리기/제자리를 pickMove 가 정한다 */
function playRound(S, policy, pickMove = (opts, rng) => [...opts.walk, ...opts.jump][Math.floor(rng() * (opts.walk.length + opts.jump.length))]) {
  const { g, advance, pids } = S;
  assert.equal(g.phase, 'question');
  pids.forEach((pid, i) => {
    const ok = policy(pid, i) === 'ok';
    g.player(pid, { t: 'answer', qi: g.qi, choice: ok ? g.q.answer : (g.q.answer + 1) % 4 });
  });
  assert.equal(g.phase, 'reveal');
  const r = g.tile.round;
  advance(TILE.MOVE_AT + 10);
  const rng = makeRng(g.qi * 31 + 7);
  for (const [pid, m] of Object.entries(r.movers)) {
    const to = pickMove(m, rng);
    if (to != null) g.player(pid, { t: 'move', qi: g.qi, to });
  }
  advance(7000 + TILE.JUMP_MS + 500);
  assert.equal(r.phase, 'done');
}
const alivePos = (g) => Object.values(g.tilePos());
function checkInvariants(g) {
  const pos = g.tilePos(), cells = Object.values(pos), sb = g.tileSb();
  assert.equal(new Set(cells).size, cells.length, '같은 칸에 둘');
  for (const c of cells) assert.equal(g.tile.tl[c], STEPPED, '선 칸은 밟힘 상태');
  assert.equal(g.tile.tl.split('').filter((x) => x === STEPPED).length, cells.length, '밟힌 칸 = 서 있는 학생 수');
  for (const p of g.players.values()) assert.equal(p.out, p.cell == null, '탈락 ⇔ 칸 없음');
  assert.equal(g.tile.tl.length, sb.n);
}

test('게임: 시작 → 한 라운드(일부 정답) → 이동·붕괴·추락', () => {
  const S = setupGame({ n: 4, count: 6 });
  const { g, pids } = S;
  assert.equal(g.isTile, true);
  assert.equal(g.tile.start, 4);
  checkInvariants(g);
  assert.ok(alivePos(g).every((c) => g.tileSb().cells[c].layer === 0));
  const before = { ...g.tilePos() };
  playRound(S, (pid, i) => (i < 2 ? 'ok' : 'bad'), (m) => m.walk[0]);
  checkInvariants(g);
  // 정답 둘은 걸어서 같은 층 새 칸, 오답 둘은 한 층 아래
  assert.equal(g.tileSb().cells[g.players.get(pids[0]).cell].layer, 0);
  assert.notEqual(g.players.get(pids[0]).cell, before[pids[0]]);
  assert.equal(g.tileSb().cells[g.players.get(pids[2]).cell].layer, 1);
  assert.equal(g.tileSb().cells[g.players.get(pids[3]).cell].layer, 1);
  assert.equal(g.tile.tl[before[pids[0]]], GONE);
});

test('게임: 같은 칸을 둘이 고르면 먼저 온 쪽이 이기고 진 쪽은 다시 고를 수 있다', () => {
  const S = setupGame({ n: 3, count: 6 });
  const { g, advance, sent, pids } = S;
  for (const pid of pids) g.player(pid, { t: 'answer', qi: g.qi, choice: g.q.answer });
  advance(TILE.MOVE_AT + 10);
  const r = g.tile.round, [a, b] = pids;
  const common = r.movers[a].walk.find((c) => r.movers[b].walk.includes(c)) ?? r.movers[a].jump.find((c) => r.movers[b].jump.includes(c));
  if (common == null) return;   // 시작 칸이 멀면 겹치는 칸이 없을 수 있음
  sent.length = 0;
  g.player(a, { t: 'move', qi: g.qi, to: common });
  g.player(b, { t: 'move', qi: g.qi, to: common });
  assert.ok(sent.some((o) => o.to === a && o.msg.t === 'tileMoveOk'));
  const fail = sent.find((o) => o.to === b && o.msg.t === 'tileMoveFail');
  assert.equal(fail.msg.why, 'taken');
  const other = r.movers[b].walk.find((c) => c !== common);
  g.player(b, { t: 'move', qi: g.qi, to: other });
  assert.ok(sent.some((o) => o.to === b && o.msg.t === 'tileMoveOk' && o.msg.to === other));
});

test('게임: 오답자·탈락자는 움직일 수 없고, 너무 이른/늦은 선택은 거절', () => {
  const S = setupGame({ n: 3, count: 6 });
  const { g, advance, sent, pids } = S;
  g.player(pids[0], { t: 'answer', qi: g.qi, choice: g.q.answer });
  g.player(pids[1], { t: 'answer', qi: g.qi, choice: (g.q.answer + 1) % 4 });
  g.player(pids[2], { t: 'answer', qi: g.qi, choice: g.q.answer });
  const r = g.tile.round;
  const to = r.movers[pids[0]].walk[0];
  sent.length = 0;
  g.player(pids[0], { t: 'move', qi: g.qi, to });            // 이동 시간 전
  assert.equal(sent.find((o) => o.msg.t === 'tileMoveFail')?.msg.why, 'early');
  advance(TILE.MOVE_AT + 10);
  sent.length = 0;
  g.player(pids[1], { t: 'move', qi: g.qi, to });            // 오답자
  assert.equal(sent.find((o) => o.msg.t === 'tileMoveFail')?.msg.why, 'no');
  advance(TILE.MOVE_AT + 7000);
  sent.length = 0;
  g.player(pids[0], { t: 'move', qi: g.qi, to });            // 마감 뒤
  assert.equal(sent.find((o) => o.msg.t === 'tileMoveFail')?.msg.why, 'late');
});

test('게임: 선택을 바꾸면 마지막 선택이 유효, 취소하면 제자리(추락)', () => {
  const S = setupGame({ n: 2, count: 6 });
  const { g, advance, pids } = S;
  for (const pid of pids) g.player(pid, { t: 'answer', qi: g.qi, choice: g.q.answer });
  advance(TILE.MOVE_AT + 10);
  const r = g.tile.round, m = r.movers[pids[0]], from = m.from;
  g.player(pids[0], { t: 'move', qi: g.qi, to: m.walk[0] });
  g.player(pids[0], { t: 'move', qi: g.qi, to: m.walk[1] });
  g.player(pids[1], { t: 'move', qi: g.qi, to: r.movers[pids[1]].walk[0] });
  g.player(pids[1], { t: 'move', qi: g.qi, to: null });
  advance(8000);
  assert.equal(g.players.get(pids[0]).cell, m.walk[1]);
  assert.equal(g.tileSb().cells[g.players.get(pids[1]).cell].layer, 1);   // 취소 → 추락
  assert.equal(g.tile.tl[from], GONE);
});

test('게임: 아무도 움직일 수 없으면 이동 시간 없이 바로 붕괴', () => {
  const S = setupGame({ n: 3, count: 6 });
  const { g, advance, sent, pids } = S;
  for (const pid of pids) g.player(pid, { t: 'answer', qi: g.qi, choice: (g.q.answer + 1) % 4 });
  const r = g.tile.round;
  assert.equal(Object.keys(r.movers).length, 0);
  advance(TILE.NOMOVE_END + TILE.GRACE_MS + TILE.JUMP_NONE_MS + 50);
  assert.equal(r.phase, 'done');
  assert.ok(sent.some((o) => o.msg.t === 'tileCollapse'));
});

test('게임: 맨 아래층에서 틀리면 탈락, 마지막 1명이면 끝', () => {
  const S = setupGame({ n: 2, count: 12 });
  const { g, pids } = S;
  // 둘 다 오답: 층 0→1→2, 그 다음 오답에 탈락 (둘 다 같이 떨어지면 둘 다 탈락 = 끝)
  for (let i = 0; i < 2; i++) { playRound(S, () => 'bad'); g.host({ t: 'next' }); checkInvariants(g); }
  assert.equal(g.phase, 'question');
  const s = g.tileSb();
  assert.ok(pids.every((p) => s.cells[g.players.get(p).cell].layer === 2 || g.tile.radii.length === 4));
  // A 는 정답(걷기), B 는 오답 → B 탈락 → 생존자 1명 → 끝
  const layers = g.tile.radii.length;
  while (g.phase === 'question' && !g.players.get(pids[1]).out) { playRound(S, (pid) => (pid === pids[0] ? 'ok' : 'bad'), (m) => m.walk[0]); if (g.phase === 'reveal') g.host({ t: 'next' }); }
  assert.ok(layers >= 3);
  assert.equal(g.players.get(pids[1]).out, true);
  assert.equal(g.phase, 'final');
  assert.equal(g.players.get(pids[0]).rank, 1);
  assert.equal(g.players.get(pids[1]).rank, 2);
});

test('부활: 탈락자가 연속 2문제 정답이면 다음 라운드에 맨 아래층 빈 칸으로 돌아온다', () => {
  const S = setupGame({ n: 3, count: 30, seed: 4242 });
  const { g, pids } = S;
  // pids[2] 만 계속 오답 → 아래층까지 내려가 탈락
  let guard = 12;
  while (!g.players.get(pids[2]).out && guard-- > 0 && g.phase === 'question') { playRound(S, (pid) => (pid === pids[2] ? 'bad' : 'ok'), (m) => m.walk[0] ?? m.jump[0]); if (g.phase === 'reveal') g.host({ t: 'next' }); }
  assert.equal(g.players.get(pids[2]).out, true);
  assert.equal(g.phase, 'question');
  // 이제 연속 정답 2번
  playRound(S, () => 'ok', (m) => m.walk[0] ?? m.jump[0]);
  assert.equal(g.players.get(pids[2]).run, 1);
  assert.equal(g.players.get(pids[2]).ticket, false);
  g.host({ t: 'next' });
  playRound(S, () => 'ok', (m) => m.walk[0] ?? m.jump[0]);
  assert.equal(g.players.get(pids[2]).ticket, true);
  const sent = S.sent; sent.length = 0;
  g.host({ t: 'next' });   // 다음 라운드 시작 → 부활
  const p = g.players.get(pids[2]);
  assert.equal(p.out, false);
  assert.equal(g.tileSb().cells[p.cell].layer, g.tile.radii.length - 1);
  assert.ok(sent.some((o) => o.msg.t === 'tileRevive' && o.msg.revived[0].pid === pids[2]));
  checkInvariants(g);
});
test('부활 끄기: 탈락 뒤 연속 정답이어도 돌아오지 못한다', () => {
  const S = setupGame({ n: 3, count: 30, revive: false, seed: 4242 });
  const { g, pids } = S;
  let guard = 12;
  while (!g.players.get(pids[2]).out && guard-- > 0 && g.phase === 'question') { playRound(S, (pid) => (pid === pids[2] ? 'bad' : 'ok'), (m) => m.walk[0] ?? m.jump[0]); if (g.phase === 'reveal') g.host({ t: 'next' }); }
  for (let i = 0; i < 3 && g.phase === 'question'; i++) { playRound(S, () => 'ok', (m) => m.walk[0] ?? m.jump[0]); if (g.phase === 'reveal') g.host({ t: 'next' }); }
  assert.equal(g.players.get(pids[2]).out, true);
});

// ── 반드시 끝난다 (전원 정답 / 전원 오답 / 섞임, 인원 1~30) ──
for (const [label, pol] of [
  ['전원 정답', () => 'ok'],
  ['전원 오답', () => 'bad'],
  ['섞임', (pid, i) => ((i * 7 + 3) % 5 < 3 ? 'ok' : 'bad')],
]) {
  test(`시뮬레이션: ${label} — 인원 1~30 모두 끝까지 가고 규칙이 안 깨진다`, () => {
    for (const n of [1, 2, 3, 5, 8, 12, 17, 24, 30]) {
      const count = n > 16 ? 14 : 10;
      const S = setupGame({ n, count, seed: 100 + n });
      const { g } = S;
      let rounds = 0;
      while (g.phase === 'question' && rounds++ < count + 2) {
        playRound(S, pol);
        checkInvariants(g);
        if (g.phase === 'reveal') g.host({ t: 'next' });
      }
      assert.equal(g.phase, 'final', `${label} n=${n}`);
      assert.ok(rounds <= count + 1);
      const ranks = [...g.players.values()].map((p) => p.rank);
      assert.ok(ranks.every((r) => r >= 1 && r <= n));
      if (n >= 2) assert.ok(ranks.includes(1));
    }
  });
}

test('시뮬레이션: 걷기만/뛰어내리기만/가만히 — 끝까지 가고 규칙이 안 깨진다', () => {
  for (const [label, pick] of [['걷기', (m) => m.walk[0]], ['뛰기', (m) => m.jump[0]], ['가만히', () => null]]) {
    for (const n of [2, 6, 20]) {
      const S = setupGame({ n, count: 12, seed: 900 + n });
      const { g } = S;
      let guard = 20;
      while (g.phase === 'question' && guard-- > 0) { playRound(S, (pid, i) => (i % 4 === 3 ? 'bad' : 'ok'), pick); checkInvariants(g); if (g.phase === 'reveal') g.host({ t: 'next' }); }
      assert.equal(g.phase, 'final', `${label} n=${n}`);
    }
  }
});

test('시드 재현: 같은 시드·같은 행동이면 판이 똑같이 굴러간다', () => {
  const run = () => {
    const S = setupGame({ n: 6, count: 8, seed: 31 });
    const { g } = S;
    let guard = 10;
    while (g.phase === 'question' && guard-- > 0) { playRound(S, (pid, i) => (i % 3 ? 'ok' : 'bad'), (m) => m.walk[0] ?? m.jump[0]); if (g.phase === 'reveal') g.host({ t: 'next' }); }
    return JSON.stringify([g.tile.tl, g.tilePos(), [...g.players.values()].map((p) => p.rank)]);
  };
  assert.equal(run(), run());
});

test('순위: 오래 버틴 사람 > 같은 라운드면 높은 층 > 정답 수', () => {
  const S = setupGame({ n: 3, count: 12, seed: 5 });
  const { g, pids } = S;
  let guard = 12;
  while (g.phase === 'question' && guard-- > 0) { playRound(S, (pid, i) => (i === 0 ? 'ok' : 'bad'), (m) => m.walk[0] ?? m.jump[0]); if (g.phase === 'reveal') g.host({ t: 'next' }); }
  assert.equal(g.phase, 'final');
  assert.equal(g.players.get(pids[0]).rank, 1);   // 계속 맞힌 사람
});

test('중간 종료: 사라지는 땅도 절반 미만에서 끝내면 early', () => {
  const S = setupGame({ n: 3, count: 8 });
  const { g, pids } = S;
  playRound(S, () => 'ok', (m) => m.walk[0]); g.host({ t: 'next' });
  assert.equal(g.phase, 'question');
  g.host({ t: 'end' });
  assert.equal(g.phase, 'final');
  assert.equal(g.earlyEnd, true);
});

test('새로고침·재접속: hello / welcome 에 판 상태가 실린다', () => {
  const S = setupGame({ n: 3, count: 6 });
  const { g, sent, pids } = S;
  for (const pid of pids) g.player(pid, { t: 'answer', qi: g.qi, choice: g.q.answer });
  const hello = g.hello().find((o) => o.msg.t === 'hello').msg;
  assert.equal(hello.tile.round.phase, 'move');
  assert.equal(hello.tile.layers.length >= 3, true);
  sent.length = 0;
  const j = g.join({ pid: pids[0] });
  const w = j.out.find((o) => o.msg.t === 'welcome').msg;
  assert.equal(w.tile.you.mover, true);
  assert.ok(w.tile.you.walk.length > 0);
});

test('저장·복구: 이동 도중에 서버가 다시 떠도 판이 이어진다', () => {
  const S = setupGame({ n: 3, count: 6 });
  const { g, pids } = S;
  for (const pid of pids) g.player(pid, { t: 'answer', qi: g.qi, choice: g.q.answer });
  const snap = JSON.parse(JSON.stringify(g.snapshot()));
  const g2 = Game.restore(snap, { now: () => 5_000_000, setTimer: () => 0, clearTimer: () => {} });
  assert.equal(g2.phase, 'reveal');
  assert.equal(g2.tile.round.phase, 'done');
  const cells = Object.values(g2.tilePos());
  assert.equal(new Set(cells).size, 3);
});

test('방식 설정: tile 은 개인전, revive 는 기본 켬', async () => {
  const { sanitizeConfig } = await import('../src/game.js');
  const c = sanitizeConfig({ style: 'tile', mode: 'team' });
  assert.equal(c.style, 'tile'); assert.equal(c.mode, 'solo'); assert.equal(c.revive, true); assert.equal(c.boardEvery, 0);
  assert.equal(sanitizeConfig({ style: 'tile', revive: false }).revive, false);
  assert.equal(sanitizeConfig({ style: 'classic' }).style, 'classic');
});
