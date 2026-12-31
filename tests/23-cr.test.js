// 경찰과 도둑: 자리·울타리 · 기다리는 경찰 · 보석 나르기 · 잡기와 감옥 · 탈옥 · 연막·호루라기 · 끊김과 늦게 온 사람 · 튜토리얼 · 이상한 값
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, connect, lastOf, COLORS, URL } = require('./lib');
const C = require('../public/cr-map.js'), META = require('../public' + require('../public/town-map.js').DIR + 'town.json'), W = C.world(META), V = C.V;

// 폰 흉내: 거리표를 따라 걸음. 벽과 울타리는 폰이 막으므로 여기서도 slide. 갇히면 마당 안만
function body(p) {
  const b = { x: 0, z: 0, ep: -1, to: null, f: 1, sx: 0, sz: 0, me: null, jail: false };
  p.on('cr:e', (d) => { if (d.k === 'my') b.me = Object.assign({}, b.me, d); });   // 자리는 그대로, 형편만
  p.on('cr:me', (d) => { b.me = d; b.jail = d.st === 'j'; if (d.ep !== b.ep) { b.x = d.x; b.z = d.y; b.ep = d.ep; } });
  p.on('cr:s', (a, t, q) => { const i = a.indexOf(p.pid); if (i >= 0) { b.sx = a[i + 1] / 100; b.sz = a[i + 2] / 100; b.f = a[i + 3]; } b.all = a; b.q = q; });
  b.goto = (x, z) => { b.to = x == null ? null : { x, z, f: W.field([{ x, z }]) }; };
  b.timer = setInterval(() => {
    if (b.ep < 0 || b.f & 80) return; const t = b.to; if (t) { const d = Math.hypot(t.x - b.x, t.z - b.z); if (d > .3) { const q = b.jail || (d < 1.4 && W.line(b.x, b.z, t.x, t.z)) ? { x: (t.x - b.x) / d, z: (t.z - b.z) / d } : W.down(t.f, b.x, b.z); if (q) { const s = Math.min(d, C.speed({ cop: b.me.st === 'c', jw: b.me.jw >= 0, slow: b.me.slow }) * .05); W.slide(b, q.x * s, q.z * s); } } }
    p.emit('cr:a', { k: 'p', v: [b.x, b.z, b.ep] });
  }, 50); b.timer.unref(); p.on('disconnect', () => clearInterval(b.timer)); return b;
}
async function room(n, cfg) {
  const s = await createSession({ first: 'cr', cr: Object.assign({ rounds: 1, time: 150, tut: 'off' }, cfg) }), h = await hostFor(s, 'cr'), ps = [];
  for (let i = 0; i < n; i++) { const p = await phone('cr', s.pin, '친구' + i, COLORS[i]); p.b = body(p); ps.push(p); } return { s, h, ps };
}
const start = async (h) => { const pl = phaseOf(h, 'cr', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'cr:start')).ok, true); return pl; };
const until = async (f, ms, what) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('안 일어남: ' + what); await sleep(50); } };
const E = (h, k, ms, f = () => true) => waitFor(h, 'cr:e', (d) => d.k === k && f(d), ms);

module.exports = [
  { name: '자리와 숫자: 보석·아지트·숨는 곳은 늘 걸어서 닿고, 울타리는 밖에서 못 들어가고 안에서 못 나감', timeout: 20000, fn() {
    const Q = C.world(META);
    // 맵 크기 설정: 모르는 값은 자동, 넓은 동그라미는 좁은 것을 품고, 가장 작은 맵도 지름 104
    assert.deepEqual(C.SIZES, ['auto', 'wide', 'full']); assert.equal(C.zone(3).r, 52); assert.deepEqual(C.zone(12), C.zone(12, 'auto')); let big = null;
    for (const n of [3, 5, 8, 12, 20, 26, 30, 45]) { const [a, b, c] = C.SIZES.map(s => C.zone(n, s)), holds = (o, i) => Math.hypot(o.x - i.x, o.z - i.z) + i.r <= o.r + .1; assert.ok(a.r < b.r && b.r <= c.r, n + '명 크기 차례'); assert.ok(holds(b, a) && holds(c, b), n + '명: 넓은 맵이 좁은 맵을 못 품음'); if (big) assert.ok(holds(a, big)); big = a; }
    for (const size of C.SIZES) for (const n of [3, 5, 6, 9, 12, 20, 30, 45]) {
      const z = C.zone(n, size); Q.setZone(z); const f = Q.field([C.COPS]), ok = C.SPOTS.filter(s => !Q.out(s.x, s.z, 2)), hs = C.HIDES.filter(s => !Q.out(s.x, s.z, 2)), k = C.cops(n), th = n - k, j = C.jewels(th), g = C.goal(th, k, 180, 1, z);
      assert.ok(!Q.out(C.COPS.x, C.COPS.z, 2) && C.GATES.every(q => !Q.out(q.x, q.z, 3)), n + '명: 파출소·감옥이 구역 밖'); assert.ok(ok.length >= j + 5, `${n}명: 자리 ${ok.length}, 보석 ${j}`); assert.ok(hs.length >= 5); assert.ok(k >= 1 && k <= Math.ceil(n / 3)); assert.ok(g >= 3 && g <= 60 && g >= th * .9, `${n}명 목표 ${g}`);
      for (const s of [...ok, ...hs]) { const [x, y] = Q.free(s.x, s.z); assert.ok(Q.at(f, x, y) < 9e3, n + '명: ' + s.n + ' 에 못 감'); }
    }
    Q.setZone(null); for (const q of C.GATES) { const o = C.out(q.a, V.jailR + .95); assert.ok(!Q.wall(o.x, o.z), '문 앞이 막힘'); }
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) { const a = r() * 6.28, o = Object.assign({}, C.out(a, V.jailR + 3)); if (Q.wall(o.x, o.z)) continue; for (let k = 0; k < 80; k++) Q.slide(o, (C.JAIL.x - o.x) * .05, (C.JAIL.z - o.z) * .05); assert.ok(C.fromJail(o.x, o.z) > V.jailR, '울타리를 뚫고 들어감'); }
    for (let k = 0; k < 24; k++) { const o = Object.assign({ jail: true }, C.cell(k)); assert.ok(C.inYard(o.x, o.z)); for (let i = 0; i < 60; i++) { Q.slide(o, (r() - .5) * 2, (r() - .5) * 2); assert.ok(C.inYard(o.x, o.z), '마당 밖으로 나감'); } }
    // 아지트 천막: 정면으로 걸으면 부딪히고, 어느 쪽에서 와도 보석을 넣을 거리에는 닿음
    for (const p of C.SPOTS) { const [x, z] = Q.free(p.x, p.z); Q.dens = [{ x, z }]; let hit = 0; for (let k = 0; k < 8; k++) { const a = k * .785, [ox, oz] = Q.free(x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6), o = { x: ox, z: oz }; for (let i = 0; i < 40; i++) Q.slide(o, (x - o.x) * .12, (z - o.z) * .12); const d = Math.hypot(o.x - x, o.z - z); if (d < V.denR) hit++; if (d < V.tentR - .02) assert.ok(Q.wall(x + (o.x - x) / d * V.tentR, z + (o.z - z) / d * V.tentR), p.n + ': 천막을 뚫고 들어감'); } assert.ok(hit >= 3, `${p.n}: 아지트에 닿는 길이 ${hit}쪽뿐`); } Q.dens = [];
  } },

  { name: '시작 자리: 보석 곁에서 시작하는 도둑이 없음 (4~45명, 맵 크기마다)', timeout: 40000, fn() {
    const quiet = { emit() {}, volatile: { emit() {} } }, G = require('../cr')({ io: { to: () => quiet }, uid: () => Math.random().toString(36).slice(2, 9), rand: (a, b) => a + Math.random() * (b - a), COLORS: ['#fff'], linked: () => false, inactive: () => false, carryFrom: () => null, activeRedirect: () => null, removeFromPeers() {} });
    for (const size of C.SIZES) for (const n of [4, 6, 12, 20, 30, 45]) for (let k = 0; k < 4; k++) {
      const on = {}, r = G.newRoom('1', { time: 180, rounds: 1, tut: 'off', size }); G.rooms.clear(); G.rooms.set('1', r); G.setup(Object.assign({ data: { role: 'crhost', pin: '1' }, join() {} }, quiet), (e, f) => { on[e] = f; }); for (let m = n; m > 0; m -= 30) on['cr:bots'](Math.min(30, m)); on['cr:start'](null, () => {}); for (let q = Date.now(), t = 0; r.phase !== 'play' && t < 4000; t++) G.tick(q += 25, t);
      const H = [...r.players.values()].filter(p => p.st === 'h'); assert.equal(r.phase, 'play'); assert.ok(H.length >= 2); for (const p of H) for (const j of r.g.jw) assert.ok(Math.hypot(j.x - p.x, j.z - p.z) > V.pickR + 1, `${size} ${n}명: 보석에서 ${Math.hypot(j.x - p.x, j.z - p.z).toFixed(1)} 떨어져 시작`);
    }
  } },
  { name: '한 판: 경찰은 10초 기다림 → 보석을 집어 아지트로 → 잡히면 감옥 → 친구가 문을 열면 풀려남 → 모두 갇히면 경찰 승·점수·리그', timeout: 170000, async fn() {
    const { h, ps } = await room(4), p1 = await start(h);
    assert.equal(p1.sub, 'hide'); assert.ok(p1.revealIn > 9000); assert.equal(p1.jw.length, 3); assert.equal(p1.dens.length, 2); assert.equal(p1.goal, C.goal(3, 1, 150)); assert.deepEqual(p1.n, { c: 1, h: 3, j: 0 }); await sleep(300);
    let ph = p1; h.on('cr:phase', (p) => { ph = p; }); const P = ps.filter(p => p.b.me.st === 'c'), [A, B, D] = ps.filter(p => p.b.me.st === 'h'), K = P[0]; assert.equal(P.length, 1);
    // 기다리는 경찰은 폰이 뭐라고 보내도 안 움직임
    const x0 = K.b.sx, z0 = K.b.sz; assert.ok(K.b.f & 8 && K.b.f & 16); K.emit('cr:a', { k: 'p', v: [x0 + 3, z0, K.b.ep] }); await sleep(400); assert.ok(Math.hypot(K.b.sx - x0, K.b.sz - z0) < .1, '기다리는 경찰이 움직임'); K.b.x = x0; K.b.z = z0;
    // A: 가장 가까운 보석으로 → 가만히 1.5초 → 들고 아지트로
    const d = (p, q) => Math.hypot(p.b.sx - q[0], p.b.sz - q[1]), j = ph.jw.slice().sort((a, b) => d(A, a) - d(A, b))[0], pick = E(h, 'pick', 30000, (e) => e.id === A.pid); A.b.goto(j[0], j[1]); B.b.goto(C.out(C.GATES[0].a, V.jailR + 6).x, C.out(C.GATES[0].a, V.jailR + 6).z); const pk = await pick; assert.equal(pk.again, 0); await sleep(150); assert.ok(A.b.f & 256, '보석 든 표시'); assert.ok(A.b.me.jw >= 0); assert.equal(ph.jw[pk.i][3], 1); assert.equal(ph.jw[pk.i][4], A.pid);
    const den = ph.dens.slice().sort((a, b) => d(A, a) - d(A, b))[0], hm = E(h, 'home', 45000); A.b.goto(den[0], den[1]); const o = await hm; assert.equal(o.id, A.pid); assert.equal(o.n, 1); await sleep(100); assert.equal(ph.got, 1); assert.equal(ph.jw[pk.i][3], 0, '새 보석이 열림'); assert.equal(A.b.me.jw, -1);
    // 경찰이 A 를 쫓아가 잡음 → 1.2초 뒤 감옥. 연막 속에서는 안 잡힘
    A.b.goto(null); await until(() => ph.sub === 'hunt', 12000, '경찰 출발'); const near = () => Math.hypot(K.b.sx - A.b.sx, K.b.sz - A.b.sz); let q = E(h, 'catch', 60000); K.b.goto(A.b.sx, A.b.sz); await until(() => near() < 3, 45000, '경찰이 다가감'); const sm = E(h, 'smoke', 2000); A.emit('cr:a', { k: 's' }); await sm; const t0 = Date.now(); await sleep(60); assert.equal(A.b.me.smoke, 0);
    const c1 = await q; assert.equal(c1.id, A.pid); assert.equal(c1.by, K.pid); assert.equal(c1.left, 2); assert.equal(c1.pt, 10); assert.ok(Date.now() - t0 > V.smokeMs - 300, '연막 속에서 잡힘'); await E(h, 'jail', 3000); await sleep(200); assert.ok(A.b.f & 512); assert.equal(A.b.me.st, 'j'); assert.ok(C.inYard(A.b.sx, A.b.sz));
    // 갇힌 사람은 밖으로 못 나감
    A.emit('cr:a', { k: 'p', v: [C.JAIL.x + 9, C.JAIL.z, A.b.ep] }); A.b.to = { x: C.JAIL.x + 9, z: C.JAIL.z, f: null }; await sleep(900); assert.ok(C.fromJail(A.b.sx, A.b.sz) < V.jailR, '감옥을 걸어서 나감');
    // B 가 울타리에서 버티고 A 는 두드림 → 도둑 셋이면 혼자 6.9초, 끝까지 두드리면 4.6초
    const G = C.out(C.GATES[0].a, V.jailR + 1), knock = setInterval(() => A.emit('cr:a', { k: 'k' }), 120), fr = E(h, 'free', 40000), sh = E(h, 'shake', 38000).then(() => Date.now()); K.b.goto(C.COPS.x, C.COPS.z); B.b.goto(G.x, G.z); const f = await fr, took = Date.now() - await sh; clearInterval(knock); A.b.to = null;
    assert.deepEqual(f.ids, [A.pid]); if (f.by.length) { assert.deepEqual(f.by, [B.pid]); assert.equal(f.pt, 10, '한 명 구하면 10점'); assert.ok(took > C.breakMs(3) / (1 + V.knock) - 400 && took < C.breakMs(3) - 900, '두드리면 빨라짐 ' + took); } await sleep(150); assert.equal(A.b.me.st, 'h'); assert.ok(A.b.f & 2048, '막 풀려난 표시'); assert.ok(C.fromJail(A.b.sx, A.b.sz) > V.jailR);
    // 호루라기: 둘레 도둑이 드러나고 12초 뒤에 다시
    const wh = E(h, 'whistle', 2000); K.emit('cr:a', { k: 's' }); const w1 = await wh; assert.equal(w1.id, K.pid); K.emit('cr:a', { k: 's' }); await sleep(200); assert.equal(h.log.filter(l => l.ev === 'cr:e' && l.args[0].k === 'whistle').length, 1); assert.ok(K.b.me.wh > 10000);
    // 셋 다 가만히: 차례로 잡혀 모두 갇히면 끝
    const over = phaseOf(h, 'cr', (p) => p.phase === 'break', 120000), lg = waitFor(h, 'league:update', () => true, 140000), fin = phaseOf(h, 'cr', (p) => p.phase === 'end', 140000), chase = setInterval(() => { const a = K.b.all || []; let b = null; for (let i = 0; i < a.length; i += 4) if (a[i] !== K.pid && !(a[i + 3] & (16 | 64 | 512 | 2048))) { const x = a[i + 1] / 100, y = a[i + 2] / 100, e = Math.hypot(x - K.b.x, y - K.b.z); if (!b || e < b.e) b = { e, x, y }; } if (b) K.b.goto(b.x, b.y); }, 500);
    const g = Object.assign({}, C.out(C.GATES[1].a, V.jailR + 9)); for (const p of [A, B, D]) p.b.goto(g.x, g.z); const br = await over; clearInterval(chase); assert.ok(['all', 'time'].includes(br.sum.why), br.sum.why); assert.equal(br.sum.win, 'c'); assert.deepEqual(br.sum.cops, [K.pid]);
    const end = await fin, R = end.result.ranking, k = R.find(e => e.id === K.pid), a = R.find(e => e.id === A.pid); await lg; assert.equal(k.wins, 1); assert.ok(k.catches >= 3, '잡은 수 ' + k.catches); assert.equal(k.score, k.catches * C.catchPt(4) + 20); assert.equal(a.jewels, 1); assert.ok(a.score >= 20); assert.equal(R.find(e => e.id === B.pid).saves, f.by.length ? 1 : 0);
  } },

  { name: '나갔다 들어와도 이어짐: 보석 든 채 끊기면 떨어지고, 경찰이 나가면 새 경찰, 늦게 온 사람은 도둑', timeout: 90000, async fn() {
    const { s, h, ps } = await room(5), p1 = await start(h); await sleep(300); let ph = p1; h.on('cr:phase', (p) => { ph = p; }); const K = ps.find(p => p.b.me.st === 'c'), T = ps.filter(p => p !== K), d = (p, q) => Math.hypot(p.b.sx - q[0], p.b.sz - q[1]);
    const L = T.flatMap(p => ph.jw.map(j => ({ p, j, v: d(p, j) }))).sort((a, b) => a.v - b.v)[0], A = L.p, pick = E(h, 'pick', 30000, (e) => e.id === A.pid); A.b.goto(L.j[0], L.j[1]); const pk = await pick;
    // 보석 든 채 끊김 → 8초 뒤 그 자리에 떨어지고 없는 사람이 됨 → 같은 pid 로 돌아오면 이어서
    const drop = E(h, 'drop', 12000), at = { x: A.b.sx, z: A.b.sz }; aw = waitFor(h, 'cr:roster', (l) => l.find(e => e.id === A.pid).away, 14000); A.disconnect(); const dr = await drop; assert.equal(dr.i, pk.i); await sleep(60); assert.equal(ph.jw[pk.i][3], 2); await aw;
    const A2 = await connect(), back = waitFor(h, 'cr:roster', (l) => !l.find(e => e.id === A.pid).away, 3000); A2.pid = A.pid; A2.b = body(A2); const got = waitFor(A2, 'cr:me', () => true, 3000), j = await ask(A2, 'cr:join', { pin: s.pin, pid: A.pid }); assert.equal(j.pid, A.pid); const m = await got; await back; assert.equal(m.st, 'h'); assert.ok(Math.hypot(m.x - at.x, m.y - at.z) < .4, '자리가 바뀜'); assert.ok(m.safe > 1000);
    // 늦게 온 사람: 도둑으로 바로
    const Z = await phone('cr', s.pin, '지각이', COLORS[7]); Z.b = body(Z); await sleep(300); const lz = lastOf(Z, 'cr:me'); assert.equal(lz.st, 'h'); assert.ok(lz.safe > 0); assert.equal(lz.smoke, 1); assert.ok(ph.jw.length >= 3);
    // 경찰이 나감 → 새 경찰이 정해지고 판은 계속
    const nc = E(h, 'newcop', 14000); K.disconnect(); const n = await nc; assert.notEqual(n.id, K.pid); await sleep(300); assert.equal(ph.phase, 'play'); assert.equal(ph.n.c, 1); const N = [A2, Z, ...T].find(p => p.pid === n.id && p.connected); assert.equal(N.b.me.st, 'c');
    const kick = waitFor(h, 'cr:roster', (l) => !l.some(e => e.id === Z.pid), 3000); h.emit('cr:kick', Z.pid); await kick; await sleep(200); assert.equal(ph.phase, 'play');
    const end = phaseOf(h, 'cr', (p) => p.phase === 'end', 4000); h.emit('cr:stop'); assert.equal((await end).result.why, 'stop');
  } },

  { name: '3명부터, 첫 판 튜토리얼과 건너뛰기, 봇과 30명 판, 이상한 값에도 멀쩡, 화면이 열림', timeout: 60000, async fn() {
    const { h, ps } = await room(1, { rounds: 3, tut: 'on', time: 180, size: 'full' }), no = await ask(h, 'cr:start'); assert.equal(no.ok, false); assert.ok(/3명/.test(no.error)); assert.equal(h.phase0.cfg.time, 180);
    const set = async (size) => { const w = phaseOf(h, 'cr', (p) => p.phase === 'lobby', 3000); h.emit('cr:config', { size }); return w; }; assert.equal(h.phase0.cfg.size, 'full'); assert.deepEqual(h.phase0.zone, C.zone(1, 'full')); let q = await set('엄청 크게'); assert.equal(q.cfg.size, 'auto'); q = await set('wide'); assert.equal(q.cfg.size, 'wide'); assert.deepEqual(q.zone, C.zone(1, 'wide')); q = await set('full'); assert.equal(q.cfg.size, 'full');
    const ros = waitFor(h, 'cr:roster', (l) => l.length === 30); h.emit('cr:bots', 29); await ros; const t = await start(h); assert.equal(t.sub, 'tut'); assert.deepEqual(t.tut.steps, ['walk', 'look', 'dash', 'jewel', 'rescue']); assert.equal(t.jw.length, 0); const hide = phaseOf(h, 'cr', (p) => p.sub === 'hide', 6000); assert.equal((await ask(h, 'cr:h', { k: 'skip' })).ok, true); const p1 = await hide;
    assert.equal(p1.n.c, 8); assert.equal(p1.n.h, 22); assert.equal(p1.jw.length, C.jewels(22)); assert.deepEqual(p1.zone, C.zone(30, 'full')); assert.equal(p1.goal, C.goal(22, 8, 180, 1, p1.zone)); assert.equal(new Set(p1.jw.map(j => j[5]).concat(p1.den)).size, p1.jw.length + 2, '자리가 겹침');
    for (const v of [{ k: 'p', v: ['x', null] }, { k: 'd', x: 'a' }, { k: 'p' }, null, 7, { k: 'p', v: [1e9, -1e9, 1] }, { k: 's' }, { k: 'k' }, { k: 't', i: 99 }, { k: 'constructor' }]) ps[0].emit('cr:a', v);
    await E(h, 'go', 12000); await sleep(9000); const n = lastOf(h, 'cr:s'); assert.equal(n.length, 120); assert.ok(h.log.some(l => l.ev === 'cr:e' && l.args[0].k === 'pick'), '봇이 보석을 안 집음');
    h.emit('cr:stop'); const end = await phaseOf(h, 'cr', (p) => p.phase === 'end', 4000); assert.equal(end.result.ranking.length, 30);
    for (const u of ['/cr', '/crp', '/cr-host.js', '/cr-play.js', '/cr-3d.js', '/cr-map.js', '/town-host.js', '/town-play.js', '/town.css', '/zt-3d.js']) assert.equal((await fetch(URL() + u)).status, 200, u); for (const [u, js] of [['/cr', '/cr-host.js'], ['/crp', '/cr-play.js']]) { const t = await (await fetch(URL() + u)).text(); assert.ok(t.includes('/cr-map.js') && t.includes(js) && !t.includes('/zt-play.js') && !t.includes('/zt-host.js'), u + ' 가 부르는 파일'); } const lob = phaseOf(h, 'cr', (p) => p.phase === 'lobby', 4000); h.emit('cr:reset'); await lob;
  } },
].filter((_, i) => !process.env.ONE || process.env.ONE.split(',').includes(String(i)));
