// 좀비 동네(3D 걷는 맛보기): 숨은 좀비 비밀 유지 · 공개 · 잡기 · 스위치 차례로 열림과 막차 · 순간이동 막기 · 재접속 · 판 이어짐
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, connect, COLORS, URL } = require('./lib');
const M = require('../public/zt-map.js'), META = require('../public/img/town2/town.json'), W = M.world(META);

// 폰 흉내: 거리표를 따라 목표까지 정해진 속도로 걸음 (벽은 폰이 막으므로 여기서도 slide)
function body(p) {
  const b = { x: 0, z: 0, ep: -1, hid: false, to: null, f: 1, sx: 0, sz: 0 };
  p.on('zt:me', (d) => { b.x = d.x; b.z = d.y; b.ep = d.ep; b.hid = d.z; });
  p.on('zt:s', (a) => { const i = a.indexOf(p.pid); if (i >= 0) { b.sx = a[i + 1] / 100; b.sz = a[i + 2] / 100; b.f = a[i + 3]; } b.all = a; });
  b.goto = (x, z) => { b.to = { x, z, f: W.field([{ x, z }]) }; };
  b.timer = setInterval(() => {
    if (b.ep < 0 || !b.to || b.f & 80) return; const t = b.to, d = Math.hypot(t.x - b.x, t.z - b.z); if (d > .35) { const q = d < 1.2 && W.line(b.x, b.z, t.x, t.z) ? { x: (t.x - b.x) / d, z: (t.z - b.z) / d } : W.down(t.f, b.x, b.z); if (q) { const s = Math.min(d, M.speed(!!(b.f & 8), false, false) * 0.05); W.slide(b, q.x * s, q.z * s); } }
    p.emit('zt:a', { k: 'p', v: [b.x, b.z, b.ep] });
  }, 50); b.timer.unref();
  p.on('disconnect', () => clearInterval(b.timer)); return b;
}
async function room(n, cfg) {
  const s = await createSession({ first: 'zt', zt: Object.assign({ rounds: 1, time: 90, tut: 'off' }, cfg) }), h = await hostFor(s, 'zt'), ps = [];
  for (let i = 0; i < n; i++) { const p = await phone('zt', s.pin, '친구' + i, COLORS[i]); p.b = body(p); ps.push(p); } return { s, h, ps };
}

module.exports = [
  { name: '안내 길: 화살표대로만 걸어도 어디서든 스위치·정류장에 닿음(모서리에 안 걸림)', timeout: 20000, async fn() {
    const Q = M.world(META); Q.setZone(M.zone(30)); let s = 11, n = 0, bad = 0, shut = 0; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const T = [...M.SPOTS, ...M.STOPS].filter(q => !Q.out(q.x, q.z, 1)).map(q => { const [x, z] = Q.free(q.x, q.z); return { x, z, f: Q.field([{ x, z }]) }; }); assert.ok(T.length > 18);
    for (let i = 0; i < 1500; i++) { const [x, z] = Q.free(-1 + (r() - .5) * 130, -26 + (r() - .5) * 130); if (Q.out(x, z, .5)) continue; const g = T[i % T.length], d0 = Q.at(g.f, x, z); if (d0 > 9e3) { shut++; continue; } const o = { x, z }, sp = [.0875, .14, .175][i % 3]; let ok = false; n++; for (let k = 0; k < d0 / sp * 1.6 + 60 && !ok; k++) { if (Math.hypot(o.x - g.x, o.z - g.z) < 1) ok = true; else { const q = Q.down(g.f, o.x, o.z); if (q) Q.slide(o, q.x * sp, q.z * sp); } } if (!ok) bad++; }
    assert.ok(n > 1200 && bad / n < .01, `걸림 ${bad}/${n}`); assert.ok(shut < 40, '건물로 막힌 안마당 ' + shut);
  } },
  { name: '숨은 좀비는 그 폰에만 알림 → 공개 → 닿으면 좀비, 순간이동 막힘, 끊겼다 와도 이어짐, 점수·리그', timeout: 90000, async fn() {
    const { s, h, ps } = await room(3); assert.equal(h.phase0.cfg.rounds, 1);
    const play = phaseOf(h, 'zt', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'zt:start')).ok, true); const p1 = await play, t0 = Date.now(); assert.equal(p1.sub, 'hide'); assert.equal(p1.swN, 3); assert.equal(p1.sw.length, 2, '한 번에 두 곳만 열림'); await sleep(700);
    const z = ps.filter(p => p.b.hid); assert.equal(z.length, 1, '3명이면 숨은 좀비 1명'); const Z = z[0], hs = ps.filter(p => p !== Z);
    // 순간이동: 멀리 보내도 서버는 제 속도로만
    const x0 = Z.b.sx, z0 = Z.b.sz; Z.emit('zt:a', { k: 'p', v: [x0 - 25, z0, Z.b.ep] }); await sleep(300); assert.ok(Math.hypot(Z.b.sx - x0, Z.b.sz - z0) < 2.6, '순간이동이 됨'); await sleep(900);
    // 끊김 → 같은 pid 로 재입장: 숨은 좀비 역할·자리 그대로
    const [ax, az] = W.free(Z.b.sx, Z.b.sz), at = { x: ax, z: az };   // 벽 속이었으면 서버가 옆 빈자리로 옮겨 줌
    Z.disconnect(); await sleep(300); const Z2 = await connect(), B = []; Z2.on('zt:me', (d) => B.push(d)); Z2.pid = Z.pid; Z2.b = body(Z2); const j = await ask(Z2, 'zt:join', { pin: s.pin, pid: Z.pid }); assert.equal(j.pid, Z.pid); await sleep(200);
    assert.equal(B.length, 1); assert.equal(B[0].z, true); assert.ok(Math.hypot(B[0].x - at.x, B[0].y - at.z) < 0.2);
    // 공개 전: 선생님 화면과 다른 폰이 받은 어떤 소식에도 좀비 표시가 없음
    for (const q of [h, ...hs]) for (const l of q.log) {
      if (l.ev === 'zt:s') for (let i = 3; i < l.args[0].length; i += 4) assert.equal(l.args[0][i] & 24, 0, '위치 소식에 좀비 표시');
      if (l.ev === 'zt:roster') for (const p of l.args[0]) assert.ok(p.st === 'h' && !('born' in p) && !('firsts' in p), '명단에 좀비 표시');
      if (l.ev === 'zt:phase') assert.ok(!JSON.stringify(l.args[0]).includes(Z.pid), '단계 소식에 좀비 id'); if (l.ev === 'zt:me') assert.equal(l.args[0].z, false);
    }
    const rv = await waitFor(h, 'zt:e', (d) => d.k === 'reveal', 12000); assert.deepEqual(rv.ids, [Z.pid]); assert.ok(Date.now() - t0 > 9000, '너무 일찍 공개');
    const chase = setInterval(() => { const a = Z2.b.all || []; let b = null; for (let i = 0; i < a.length; i += 4) if (a[i] !== Z.pid && !(a[i + 3] & 88)) { const x = a[i + 1] / 100, y = a[i + 2] / 100, d = Math.hypot(x - Z2.b.x, y - Z2.b.z); if (!b || d < b.d) b = { d, x, y }; } if (b) Z2.b.goto(b.x, b.y); }, 400);
    const over = phaseOf(h, 'zt', (p) => p.phase === 'break', 45000), bite = await waitFor(h, 'zt:e', (d) => d.k === 'bite', 25000), Q = ps.find(p => p.pid === bite.id); assert.equal(bite.by, Z.pid); assert.equal(bite.left, 1);
    await sleep(500); assert.ok(Q.b.f & 16, '변하는 중'); await sleep(1400); assert.ok(Q.b.f & 8, '좀비가 됨');
    const lg = waitFor(h, 'league:update', () => true, 60000), fin = phaseOf(h, 'zt', (p) => p.phase === 'end', 60000), br = await over; clearInterval(chase); assert.equal(br.sum.why, 'all'); assert.deepEqual(br.sum.first, [Z.pid]);
    const end = await fin, rk = end.result.ranking; await lg; assert.equal(rk.length, 3); assert.equal(rk.reduce((a, e) => a + e.bites, 0), 2); assert.ok(rk.find(e => e.id === Z.pid).score >= 50); for (let i = 1; i < 3; i++) assert.ok(rk[i - 1].score >= rk[i].score);
  } },

  { name: '스위치를 하나 켜면 다음이 열리고, 모두 켜면 막차가 와서 타면 탈출', timeout: 100000, async fn() {
    const { h, ps } = await room(5, { time: 150 }); const play = phaseOf(h, 'zt', (p) => p.phase === 'play', 8000); await ask(h, 'zt:start'); await play; await sleep(500);
    const Z = ps.find(p => p.b.hid), hs = ps.filter(p => p !== Z), on = []; let ph = null; h.on('zt:phase', (p) => { ph = p; go(); }); h.on('zt:e', (d) => { if (d.k === 'sw') on.push(d); });
    const go = () => { if (!ph || !ph.pos || ph.bus) return; const i = ph.lit.findIndex(v => !v); if (i >= 0) hs.forEach((p, k) => { if (p.goal !== i) { p.goal = i; p.b.goto(ph.pos[i][0] + (k % 2 ? .5 : -.5), ph.pos[i][1] + (k > 1 ? .5 : -.5)); } }); };
    const bus = waitFor(h, 'zt:e', (d) => d.k === 'bus', 85000), over = phaseOf(h, 'zt', (p) => p.phase === 'break', 95000); await waitFor(h, 'zt:e', (d) => d.k === 'reveal', 12000); assert.equal(on.length, 0, '공개 전에 켜짐');
    const d = await bus; assert.equal(on.length, 3); assert.ok(on[0].next >= 0 && M.SPOTS[on[0].next], '다음 스위치 알림'); assert.equal(on[2].next, -1); assert.ok(M.STOPS[d.d]); await sleep(100); assert.ok(ph.bus && ph.bus.d === d.d); hs.forEach(p => p.b.goto(ph.bus.x, ph.bus.z));
    const b = await over; assert.ok(b.sum.esc.length >= 1, '아무도 못 탐'); const end = await phaseOf(h, 'zt', (p) => p.phase === 'end', 12000), top = end.result.ranking[0]; assert.equal(top.escs, 1); assert.ok(top.score >= 60 + 45, '점수 ' + top.score);
  } },

  { name: '3명부터 시작, 봇과 30명 판·이상한 값에도 멀쩡·멈추기·대기실로, 화면과 동네 파일이 열림', timeout: 50000, async fn() {
    for (const u of ['/zt', '/ztp', '/zt-host.js', '/zt-play.js', '/town-host.js', '/town-play.js', '/town.css', '/town-map.js', '/zt-map.js', '/zt-3d.js']) assert.equal((await fetch(URL() + u)).status, 200, u);
    const tj = await fetch(URL() + '/img/town2/town.json'), bin = await fetch(URL() + '/img/town2/b0.bin', { headers: { 'accept-encoding': 'gzip' } }); assert.equal(bin.status, 200); assert.equal((await tj.json()).v, 3, '새 동네 표'); assert.ok((await bin.arrayBuffer()).byteLength > 1e5, '새 동네 칸 파일');
    const { h, ps } = await room(1, { rounds: 3 }), no = await ask(h, 'zt:start'); assert.equal(no.ok, false); assert.ok(/3명/.test(no.error));
    const ros = waitFor(h, 'zt:roster', (l) => l.length === 30); h.emit('zt:bots', 29); await ros; const pl = phaseOf(h, 'zt', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'zt:start')).ok, true); const p1 = await pl; assert.equal(p1.swN, 5); assert.ok(p1.zone.r > 50);
    for (const v of [{ k: 'p', v: ['x', null] }, { k: 'd', x: 'a' }, { k: 'p' }, null, 7, { k: 'p', v: [1e9, -1e9, 1] }]) ps[0].emit('zt:a', v);
    const rv = await waitFor(h, 'zt:e', (d) => d.k === 'reveal', 13000); assert.ok(rv.ids.length >= 5 && rv.ids.length <= 7, '첫 좀비 ' + rv.ids.length); await sleep(1500);
    h.emit('zt:stop'); const end = await phaseOf(h, 'zt', (p) => p.phase === 'end', 4000); assert.equal(end.result.why, 'stop'); assert.equal(end.result.ranking.length, 30);
    const lob = phaseOf(h, 'zt', (p) => p.phase === 'lobby', 4000); h.emit('zt:reset'); await lob;
  } },
];
