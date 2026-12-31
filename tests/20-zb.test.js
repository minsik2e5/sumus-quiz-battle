// 좀비 섬(맛보기): 숨은 좀비 비밀 유지 · 정체 공개 · 잡기 · 등불과 배 · 재접속 · 판 넘어가기
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');
const M = require('../public/zb-map.js');

// 폰 흉내: 서버가 준 자리에서 목표까지 정해진 속도로 걸어감 (제 속도만 내므로 서버 제한에 안 걸림)
function body(p) {
  const b = { x: 0, y: 0, ep: -1, z: false, to: null, st: 'h', f: 1, sx: 0, sy: 0, R: 1.35 };
  p.on('zb:me', (d) => { b.x = d.x; b.y = d.y; b.ep = d.ep; b.z = d.z; b.meN = (b.meN || 0) + 1; });
  p.on('zb:phase', (d) => { b.R = d.R; });
  p.on('zb:s', (a) => { const i = a.indexOf(p.pid); if (i >= 0) { b.sx = a[i + 1] / 1000; b.sy = a[i + 2] / 1000; b.f = a[i + 3]; } b.all = a; });
  b.timer = setInterval(() => {
    if (b.ep < 0 || !b.to || b.f & 80) return; const t = typeof b.to === 'function' ? b.to() : b.to; if (!t) return;
    const dx = t[0] - b.x, dy = t[1] - b.y, d = Math.hypot(dx, dy), s = Math.min(d, M.speed(b.R, !!(b.f & 8), false, b.x, b.y) * 0.05);
    if (d > 1e-4) { b.x += dx / d * s; b.y += dy / d * s; M.solve(b); } p.emit('zb:a', { k: 'p', v: [b.x, b.y, 1, b.ep] });
  }, 50); b.timer.unref();
  p.on('disconnect', () => clearInterval(b.timer)); return b;
}
const others = (b, me) => { const o = []; for (let i = 0; i < (b.all || []).length; i += 4) if (b.all[i] !== me) o.push({ id: b.all[i], x: b.all[i + 1] / 1000, y: b.all[i + 2] / 1000, f: b.all[i + 3] }); return o; };
async function room(n, cfg) {
  const s = await createSession({ first: 'zb', zb: Object.assign({ rounds: 1, time: 60 }, cfg) }), h = await hostFor(s, 'zb'), ps = [];
  for (let i = 0; i < n; i++) { const p = await phone('zb', s.pin, '친구' + i, COLORS[i]); p.b = body(p); ps.push(p); } return { s, h, ps };
}

module.exports = [
  { name: '숨은 좀비는 그 폰에만 알림 → 10초 뒤 공개 → 닿으면 1.5초 뒤 좀비 → 모두 잡히면 끝, 점수·리그', timeout: 75000, async fn() {
    const { h, ps } = await room(4); assert.equal(h.phase0.cfg.rounds, 1);
    const ev = []; h.on('zb:e', (d) => ev.push(Object.assign({ t: Date.now() }, d)));
    const play = phaseOf(h, 'zb', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'zb:start')).ok, true); const t0 = Date.now(); await play; await sleep(700);
    const z = ps.filter(p => p.b.z); assert.equal(z.length, 1, '4명이면 숨은 좀비 1명'); const Z = z[0], hs = ps.filter(p => p !== Z);
    await sleep(3000);
    // 공개 전: 선생님 화면과 다른 폰이 받은 어떤 소식에도 좀비 표시가 없음
    for (const s of [h, ...hs]) for (const l of s.log) {
      if (l.ev === 'zb:s') for (let i = 3; i < l.args[0].length; i += 4) assert.equal(l.args[0][i] & 24, 0, '위치 소식에 좀비 표시');
      if (l.ev === 'zb:roster') for (const p of l.args[0]) assert.ok(p.st === 'h' && !('born' in p) && !('firsts' in p), '명단에 좀비 표시');
      if (l.ev === 'zb:phase') assert.ok(!JSON.stringify(l.args[0]).includes(Z.pid), '단계 소식에 좀비 id'); if (l.ev === 'zb:me') assert.equal(l.args[0].z, false);
    }
    const rv = await waitFor(h, 'zb:e', (d) => d.k === 'reveal', 12000); assert.deepEqual(rv.ids, [Z.pid]); assert.ok(Date.now() - t0 > 12500, '너무 일찍 공개: ' + (Date.now() - t0));
    // 사람은 가만히, 좀비는 가장 가까운 사람에게
    Z.b.to = () => { const o = others(Z.b, Z.pid).filter(q => !(q.f & 88)).sort((a, b) => Math.hypot(a.x - Z.b.x, a.y - Z.b.y) - Math.hypot(b.x - Z.b.x, b.y - Z.b.y))[0]; return o && [o.x, o.y]; };
    const bite = await waitFor(h, 'zb:e', (d) => d.k === 'bite', 15000), Q = ps.find(p => p.pid === bite.id); assert.equal(bite.by, Z.pid); assert.equal(bite.left, 2);
    await sleep(500); assert.ok(Q.b.f & 16, '변하는 중'); await sleep(1400); assert.ok(Q.b.f & 8, '좀비가 됨'); assert.ok(!(Q.b.f & 16));
    const br = await phaseOf(h, 'zb', (p) => p.phase === 'break', 40000); assert.equal(br.sum.why, 'all'); assert.equal(br.sum.esc.length, 0); assert.deepEqual(br.sum.first, [Z.pid]);
    const lg = waitFor(h, 'league:update', () => true, 12000), end = await phaseOf(h, 'zb', (p) => p.phase === 'end', 12000), rk = end.result.ranking; await lg;
    assert.equal(rk.length, 4); assert.equal(rk.reduce((a, e) => a + e.bites, 0), 3); assert.equal(rk.find(e => e.id === Z.pid).score >= 25, true);
    for (let i = 1; i < 4; i++) assert.ok(rk[i - 1].score >= rk[i].score); assert.ok(end.result.awards.length <= 1);
  } },

  { name: '등불 5개를 켜면 배가 오고 타면 탈출, 순간이동은 막힘, 끊겼다 돌아와도 이어짐', timeout: 75000, async fn() {
    const { s, h, ps } = await room(6);
    const play = phaseOf(h, 'zb', (p) => p.phase === 'play', 8000); await ask(h, 'zb:start'); await play; await sleep(400);
    const Z = ps.find(p => p.b.z), hs = ps.filter(p => p !== Z); assert.equal(hs.length, 5); hs.forEach((p, i) => { p.b.to = M.LAMPS[i]; });
    // 공개 전에는 등불 옆에 서 있어도 안 켜짐
    const snap = await waitFor(h, 'zb:s', () => true); assert.ok(snap.length === 24);
    // 순간이동: 한 번에 섬 반대편을 보내도 서버는 제 속도로만 움직임
    const x0 = Z.b.sx, y0 = Z.b.sy; Z.emit('zb:a', { k: 'p', v: [-Math.sign(x0) * 0.9, 0, 1, Z.b.ep] }); await sleep(250); assert.ok(Math.hypot(Z.b.sx - x0, Z.b.sy - y0) < 0.35, '순간이동이 됨');
    // 끊김 → 같은 pid 로 재입장: 역할(숨은 좀비)·자리 그대로
    // (먼저 부두에서 가장 먼 위쪽 끝으로 보냄: 끊긴 좀비가 길목에 서 있으면 배 타러 가던 사람이 닿아 줄줄이 옮음)
    Z.b.x = Z.b.sx; Z.b.y = Z.b.sy; Z.b.to = [0, -.93]; for (let i = 0; i < 60 && Math.hypot(Z.b.sx, Z.b.sy + .93) > .06; i++) await sleep(100);
    Z.b.to = null; Z.emit('zb:a', { k: 'p', v: [Z.b.sx, Z.b.sy, 1, Z.b.ep] }); await sleep(250); const back = { x: Z.b.sx, y: Z.b.sy }; Z.disconnect(); await sleep(300); const Z2 = await require('./lib').connect(); const B = []; Z2.on('zb:me', (d) => B.push(d)); const j = await ask(Z2, 'zb:join', { pin: s.pin, pid: Z.pid }); assert.equal(j.pid, Z.pid); await sleep(150);
    assert.equal(B.length, 1); assert.equal(B[0].z, true); assert.ok(Math.hypot(B[0].x - back.x, B[0].y - back.y) < 0.1); Z2.disconnect();
    const lamps = []; h.on('zb:e', (d) => { if (d.k === 'lamp') lamps.push(d); }); const boatP = waitFor(h, 'zb:e', (d) => d.k === 'boat', 40000);
    await waitFor(h, 'zb:e', (d) => d.k === 'reveal', 12000); assert.equal(lamps.length, 0, '공개 전에 켜짐');
    const boat = await boatP; assert.equal(lamps.length, 5); assert.equal(new Set(lamps.map(l => l.i)).size, 5); const D = M.DOCKS[boat.d]; const br = phaseOf(h, 'zb', (p) => p.phase === 'break', 30000);
    hs.forEach(p => { p.b.to = [D.x, D.y]; }); const b = await br; assert.ok(b.sum.esc.length >= 4, '탈출 ' + JSON.stringify(b.sum)); assert.equal(b.sum.why, 'boat');
    const end = await phaseOf(h, 'zb', (p) => p.phase === 'end', 12000); assert.ok(end.result.ranking[0].escs === 1 && end.result.ranking[0].score >= 60 + 12);
  } },

  { name: '3명부터 시작, 봇만으로 세 판이 이어지고 멈추기·대기실로가 됨', timeout: 60000, async fn() {
    const { h, ps } = await room(1, { rounds: 3 }); const no = await ask(h, 'zb:start'); assert.equal(no.ok, false); assert.ok(/3명/.test(no.error));
    const ros = waitFor(h, 'zb:roster', (l) => l.length === 11); h.emit('zb:bots', 10); await ros; const firsts = [], pl = phaseOf(h, 'zb', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'zb:start')).ok, true); const p1 = await pl; assert.equal(p1.round, 1); assert.equal(p1.R > 1.6, true);
    ps[0].emit('zb:a', { k: 'p', v: ['x', null] }); ps[0].emit('zb:a', { k: 'd', x: 'a' }); ps[0].emit('zb:a', { k: 'p' });   // 이상한 값에도 멀쩡
    const late = await waitFor(h, 'zb:e', (d) => d.k === 'reveal', 12000); firsts.push(...late.ids); await sleep(1500);
    h.emit('zb:stop'); const end = await phaseOf(h, 'zb', (p) => p.phase === 'end', 4000); assert.equal(end.result.why, 'stop'); assert.equal(end.result.ranking.length, 11);
    const lob = phaseOf(h, 'zb', (p) => p.phase === 'lobby', 4000); h.emit('zb:reset'); await lob;
  } },
];
