// 좀비 동네: 숨은 좀비 비밀 유지 · 공개 · 잡기 · 스위치와 막차 · 해독제와 음료 · 마지막 생존자 · 왕좀비 · 빗나간 덮치기 · 아슬아슬 · 순간이동 막기 · 재접속 · 판 이어짐
// 규칙은 진짜 zt.js 를 이 안에서 빨리감기(sim)로 돌려 확인하고, 소켓이 오가는 것은 진짜 서버로 확인함
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, connect, COLORS, URL } = require('./lib');
const M = require('../public/zt-map.js'), META = require('../public' + require('../public/town-map.js').DIR + 'town.json'), W = M.world(META);

// 폰 흉내: 거리표를 따라 목표까지 정해진 속도로 걸음 (벽은 폰이 막으므로 여기서도 slide)
function body(p) {
  const b = { x: 0, z: 0, ep: -1, hid: false, to: null, f: 1, sx: 0, sz: 0 };
  p.on('zt:me', (d) => { b.x = d.x; b.z = d.y; b.ep = d.ep; b.hid = d.z; });
  p.on('zt:s', (a) => { const i = a.indexOf(p.pid); if (i >= 0) { b.sx = a[i + 1] / 100; b.sz = a[i + 2] / 100; b.f = a[i + 3]; } b.all = a; });
  b.goto = (x, z) => { b.to = { x, z, f: W.field([{ x, z }]) }; };
  b.timer = setInterval(() => {
    if (b.ep < 0 || !b.to || b.f & 80) return; const t = b.to, d = Math.hypot(t.x - b.x, t.z - b.z); if (d > .35) { const q = d < 1.2 && W.line(b.x, b.z, t.x, t.z) ? { x: (t.x - b.x) / d, z: (t.z - b.z) / d } : W.down(t.f, b.x, b.z); if (q) { const s = Math.min(d, M.speed(!!(b.f & 8)) * 0.05); W.slide(b, q.x * s, q.z * s); } }
    p.emit('zt:a', { k: 'p', v: [b.x, b.z, b.ep] });
  }, 50); b.timer.unref();
  p.on('disconnect', () => clearInterval(b.timer)); return b;
}
async function room(n, cfg) {
  const s = await createSession({ first: 'zt', zt: Object.assign({ rounds: 1, time: 150, tut: 'off' }, cfg) }), h = await hostFor(s, 'zt'), ps = [];
  for (let i = 0; i < n; i++) { const p = await phone('zt', s.pin, '친구' + i, COLORS[i]); p.b = body(p); ps.push(p); } return { s, h, ps };
}

/** 빨리감기 방: 소켓 없이 규칙만. n 명(첫 사람부터 a, b, c …)이 판을 시작한 상태. z = 숨은 좀비로 만들 사람 수. at(p, x, z) 로 자리를 옮기고 run(초) 로 시간을 보냄 */
function sim(n, o = {}) {
  const real = Date.now; let T = real(); const log = [], to = (room) => { const f = { emit: (ev, ...a) => log.push({ room, ev, a, t: T }) }; f.volatile = f; return f; }, on = {}, S = {};
  const make = require('../zt'), g = make({ io: { to }, uid: () => Math.random().toString(36).slice(2, 9), rand: (a, b) => a + Math.random() * (b - a), COLORS, linked: () => false, inactive: () => false, carryFrom: () => null, activeRedirect: () => null, removeFromPeers() { } });
  const say = console.log, in_ = (f) => { Date.now = () => T; console.log = () => { }; try { return f(); } finally { Date.now = real; console.log = say; } };
  const sock = (id, data) => { const h = {}, s = { id, data, join() { }, emit: (ev, ...a) => log.push({ room: id, ev, a, t: T }), h }; g.setup(s, (e, f) => { h[e] = f; }); return s; };
  const r = in_(() => { const r = g.newRoom('7', Object.assign({ rounds: 1, time: 180, tut: 'off' }, o.cfg)); g.rooms.set('7', r); return r; }), host = sock('host', { role: 'zthost', pin: '7' });
  if (!o.bots) for (let i = 0; i < n; i++) in_(() => sock('s' + i, {}).h['zt:join']({ pin: '7', name: '친구' + i }, () => { })); else in_(() => host.h['zt:bots'](n));
  let k = 0; Object.defineProperty(S, 'T', { get: () => T }); Object.assign(S, { g, r, log, host, ps: [...r.players.values()], e: (kind) => log.filter(m => m.ev === 'zt:e' && m.a[0].k === kind).map(m => m.a[0]),
    run(sec, each) { in_(() => { for (let i = 0; i < sec * 40; i++) { T += 25; g.tick(T, k++); if (each && each(S) === false) return; } }); return S; }, until: (f, max = 400) => { let ok = false; S.run(max, () => { ok = !!f(); return !ok; }); assert.ok(ok, '기다리던 일이 안 일어남'); return S; },
    at: (p, x, z) => { const [X, Z] = r.g.w.free(x, z); Object.assign(p, { x: X, z: Z, cx: X, cz: Z, cAt: 0, vx: 0, vz: 0, sp: 0 }); return p; }, act: (p, d) => in_(() => g.rooms.get('7') && spec(p, d)), look: () => in_(() => { log.length = 0; host.h['zt:resume']({ pin: '7', hostKey: r.hostKey }, () => { }); return { phase: log.find(m => m.ev === 'zt:phase').a[0], roster: log.find(m => m.ev === 'zt:roster').a[0] }; }) });
  const socks = new Map(), spec = (p, d) => { let s = socks.get(p.id); if (!s) socks.set(p.id, s = sock(p.socketId || p.id, { role: 'ztplayer', pin: '7', pid: p.id })); s.h['zt:a'](d); };
  in_(() => host.h['zt:start'](null, (a) => assert.ok(a.ok, a.error))); S.until(() => r.phase === 'play', 8);
  S.hunt = () => { S.until(() => r.g.sub === 'hunt', 12); S.Z = S.ps.filter(p => p.st === 'z'); S.H = S.ps.filter(p => p.st === 'h'); S.park(); S.run(1.6); return S; };   // 공개까지 가서 좀비를 멀리 떼어 놓음
  S.park = (...ps) => { const g = r.g, q = Array.from({ length: 160 }, () => { const a = Math.random() * 6.3, d = Math.sqrt(Math.random()) * (g.zone.r - 2), [x, z] = g.w.free(g.zone.x + Math.cos(a) * d, g.zone.z + Math.sin(a) * d); return { x, z }; }).map(s => ({ s, d: Math.min(...[M.START, ...g.pos, ...(g.bus ? [g.bus] : []), ...S.ps.filter(p => p.st === 'h')].map(o => Math.hypot(o.x - s.x, o.z - s.z))) })).sort((a, b) => b.d - a.d)[0]; assert.ok(q.d > 7, '떼어 놓을 곳이 없음'); (ps.length ? ps : S.ps.filter(p => p.st === 'z' || p.st === 't')).forEach((p, i) => S.at(p, q.s.x + i * .2, q.s.z)); return S; };   // 사람·스위치·막차에서 가장 먼 자리로
  return S;
}
const flagOf = (S, p) => { const m = S.log.filter(m => m.ev === 'zt:s').pop().a[0]; return m[m.indexOf(p.id) + 3]; }, F = M.F;

module.exports = [
  { name: '안내 길: 화살표대로만 걸어도 어디서든 스위치·정류장에 닿음(모서리에 안 걸림)', timeout: 20000, async fn() {
    const Q = M.world(META); Q.setZone(M.zone(30)); let s = 11, n = 0, bad = 0, shut = 0; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const T = [...M.SPOTS, ...M.STOPS].filter(q => !Q.out(q.x, q.z, 1)).map(q => { const [x, z] = Q.free(q.x, q.z); return { x, z, f: Q.field([{ x, z }]) }; }); assert.ok(T.length > 18);
    for (let i = 0; i < 1500; i++) { const [x, z] = Q.free(-1 + (r() - .5) * 130, -26 + (r() - .5) * 130); if (Q.out(x, z, .5)) continue; const g = T[i % T.length], d0 = Q.at(g.f, x, z); if (d0 > 9e3) { shut++; continue; } const o = { x, z }, sp = [.0875, .14, .175][i % 3]; let ok = false; n++; for (let k = 0; k < d0 / sp * 1.6 + 60 && !ok; k++) { if (Math.hypot(o.x - g.x, o.z - g.z) < 1) ok = true; else { const q = Q.down(g.f, o.x, o.z); if (q) Q.slide(o, q.x * sp, q.z * sp); } } if (!ok) bad++; }
    assert.ok(n > 1200 && bad / n < .01, `걸림 ${bad}/${n}`); assert.ok(shut < 40, '건물로 막힌 안마당 ' + shut);
  } },
  { name: '숨은 좀비는 그 폰에만 알림 → 공개 → 닿으면 좀비, 순간이동 막힘, 끊겼다 와도 이어짐, 점수·리그', timeout: 90000, async fn() {
    const { s, h, ps } = await room(3); assert.equal(h.phase0.cfg.rounds, 1);
    const play = phaseOf(h, 'zt', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'zt:start')).ok, true); const p1 = await play, t0 = Date.now(); assert.equal(p1.sub, 'hide'); assert.equal(p1.swN, M.swNeed(2)); assert.equal(p1.sw.length, 2, '한 번에 두 곳만 열림'); assert.equal(p1.cfg.time, 150); await sleep(700);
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

  { name: '숨은 좀비가 어디로도 안 샘: 봇 14명 두 판, 공개 전의 모든 소식(위치·명단·단계·한 번짜리)을 뒤짐', timeout: 20000, fn() {
    const S = sim(14, { bots: 1, cfg: { rounds: 2 } }), g = S.r.g; let seen = 0;
    for (let round = 1; round <= 2; round++) {
      S.until(() => g.round === round && g.sub === 'hide' && S.r.phase === 'play'); const hid = S.ps.filter(p => p.st === 'r'); assert.ok(hid.length >= 2, '숨은 좀비 수'); S.log.length = 0; const t0 = S.T;
      while (g.sub === 'hide' && g.revealAt - S.T > 60) {
        S.run(.5, () => g.revealAt - S.T > 60); const all = S.log.slice(), q = S.look(); assert.equal(q.phase.last, ''); assert.equal(q.phase.items.length, 0, `물건 ${round} ${g.sub} ${g.revealAt - S.T}`);
        for (const m of all) { if (m.ev === 'zt:me') continue; if (m.ev === 'zt:s') { const a = m.a[0]; for (let i = 3; i < a.length; i += 4) { assert.equal(a[i] & ~(1 | 2 | 32), 0, '위치 표시 ' + a[i]); seen++; } } else if (m.ev === 'zt:e') assert.fail('공개 전에 나간 소식 ' + JSON.stringify(m.a[0])); else assert.ok(!hid.some(p => m.ev !== 'zt:roster' && m.ev !== 'zt:d' && JSON.stringify(m.a).includes(p.id)), m.ev); }
        for (const p of q.roster) { assert.equal(p.st, 'h'); assert.equal(p.king, 0); assert.ok(!('born' in p) && !('firsts' in p) && !('it' in p)); } const keys = new Set(q.roster.map(p => Object.keys(p).join())); assert.equal(keys.size, 1, '명단 모양이 사람마다 다름'); assert.ok(!hid.some(p => JSON.stringify(q.phase).includes(p.id)), '단계 소식에 숨은 좀비');
      }
      assert.ok(S.T - t0 > 8000); S.until(() => S.r.phase !== 'play'); if (round === 1) { const s = S.look().phase.sum; assert.deepEqual(s.first.slice().sort(), hid.map(p => p.id).sort()); }
    }
    assert.ok(seen > 2000);
  } },

  { name: '스위치를 하나 켜면 다음이 열리고(늘 두 곳), 정한 수를 켜면 막차가 와서 타면 탈출. 사람이 줄면 켤 수도 줆', timeout: 20000, fn() {
    const S = sim(6), { r } = S, g = r.g; assert.equal(g.need, M.swNeed(5)); assert.equal(g.sw.length, g.need + 1); assert.equal(S.look().phase.sw.length, 2, '한 번에 두 곳만 열림'); S.hunt(); const [A, B2, C] = S.H, Z = S.Z[0];
    S.at(A, g.pos[0].x, g.pos[0].z); S.until(() => g.lit[0], 14); let e = S.e('sw')[0]; assert.deepEqual([e.i, e.n, e.left, e.by, e.next], [0, 1, g.need - 1, [A.id], g.sw[2]]); assert.ok(A.rp >= 15); S.run(.1); assert.ok(!(flagOf(S, A) & 128), '켠 뒤에는 표시가 꺼짐');
    const two = [S.at(A, g.pos[1].x, g.pos[1].z), S.at(B2, g.pos[1].x + .4, g.pos[1].z)], t0 = S.T; S.run(1); assert.ok(two.every(p => flagOf(S, p) & 128)); S.until(() => g.lit[1], 14); assert.ok(S.T - t0 < M.swMs(6) * .8, '둘이면 더 빨리'); S.at(A, M.START.x, M.START.z); S.at(B2, M.START.x + 1, M.START.z);
    // 셋이 잡힘 → 둘 남음: 켤 수가 줄지만 하나는 더 켜야 함
    const was = g.need; for (const p of S.H.slice(2)) { S.park(p); S.at(Z, p.x, p.z); S.until(() => p.st !== 'h', 3); S.park(); } assert.ok(g.need < was, '켤 수가 안 줆'); assert.equal(g.need, Math.max(3, M.swNeed(2))); assert.equal(S.e('need').pop().n, g.need); assert.ok(!g.bus);
    S.at(A, g.pos[2].x, g.pos[2].z); S.until(() => g.bus, 14); assert.equal(S.e('bus').length, 1); assert.equal(S.e('sw').pop().left, 0); assert.equal(S.e('sw').pop().next, -1); assert.ok(g.pos.length > g.need || g.open <= g.sw.length);
    S.park(); S.at(A, g.bus.x, g.bus.z); S.run(2); assert.equal(A.st, 'h', '도착 전에는 못 탐'); S.at(B2, g.bus.x + .5, g.bus.z); B2.safe = g.bus.out + 9e5; /* 막 되살아나 안 잡히는 동안에도 탈 수 있어야 함 */ S.until(() => r.phase === 'break', 8); assert.equal(g.sum.why, 'bus'); assert.deepEqual(g.sum.esc.slice().sort(), [A.id, B2.id].sort()); assert.ok(A.rp >= 60 + 45); assert.equal(g.sum.king, Z.id); assert.equal(g.sum.best.bite[1], 3);
  } },

  { name: '마지막 생존자(빨라지고 모두에게 보임) · 빗나간 덮치기는 1초 느려짐 · 아슬아슬 +3 · 배고픈 좀비 · 마지막 30초', timeout: 20000, fn() {
    const S = sim(3), { r } = S, g = r.g; S.hunt(); const Z = S.Z[0], [A, B2] = S.H, x0 = M.START.x, z0 = M.START.z; assert.equal(S.look().phase.last, ''); S.at(B2, g.zone.x, g.zone.z - g.zone.r * .6);
    // 아슬아슬: 2.4 까지 다가왔다가 멀어짐 → +3, 5초 안에 또 하면 없음
    const near = () => { S.at(A, x0, z0); S.at(Z, x0 + 2.4, z0); S.run(.2); S.at(Z, x0 + 9, z0); S.run(.2); }; const p0 = A.rp; near(); assert.equal(A.rp, p0 + 3); assert.deepEqual(S.e('near').map(e => e.id), [A.id]); near(); assert.equal(A.rp, p0 + 3); S.run(5); near(); assert.equal(A.rp, p0 + 6);
    // 빗나간 덮치기
    S.at(Z, x0 + 9, z0); S.act(Z, { k: 'd', x: 1, y: 0 }); assert.ok(S.T < Z.dashEnd); S.run(.45); assert.deepEqual(S.e('miss').map(e => e.id), [Z.id]); assert.ok(flagOf(S, Z) & F.SLOW); S.run(1.1); assert.ok(!(flagOf(S, Z) & F.SLOW)); assert.ok(M.speed(true, { slow: 1 }) < M.speed(true) * .7);
    // 배고픈 좀비 → 잡으면 풀림, 혼자 남으면 마지막 생존자
    S.at(A, x0, z0); S.at(B2, x0 + 4, z0); S.park(); S.until(() => g.hungry, 40); assert.equal(S.e('hungry').length, 1); assert.equal(S.look().phase.hungry, true); assert.ok(M.speed(true, { hungry: 1 }) > M.speed(true));
    S.log.length = 0; S.at(Z, B2.x, B2.z); S.run(.1); assert.equal(B2.st, 't'); assert.equal(g.hungry, false); assert.deepEqual(S.e('last').map(e => e.id), [A.id]); assert.equal(S.look().phase.last, A.id); assert.ok(M.speed(false, { last: 1 }) > M.speed(false)); S.park(); S.run(2); S.park(); assert.equal(B2.st, 'z');
    S.log.length = 0; S.until(() => S.e('rush').length, 200); assert.ok(g.endAt - S.T <= M.V.rushMs); S.until(() => r.phase === 'break', 40); assert.equal(g.sum.why, 'time'); assert.deepEqual(g.sum.stay, [A.id]); assert.equal(A.stays, 1); assert.equal(A.life, 180);
  } },

  { name: '하나뿐인 좀비의 폰이 꺼지면 6초 뒤 남은 사람 하나가 새 좀비로 드러남. 잠깐 끊긴 것은 그대로, 혼자 남았으면 안 바뀜', timeout: 20000, fn() {
    const S = sim(5); S.hunt(); const Z = S.Z[0], zs = () => S.ps.filter(p => p.st === 'z'); assert.equal(S.Z.length, 1); assert.equal(S.e('reveal').length, 1);
    Z.connected = false; S.run(4); Z.connected = true; S.run(1); Z.connected = false; S.run(5); assert.equal(zs().length, 1); assert.equal(S.e('reveal').length, 1);
    S.run(1.5); assert.equal(zs().length, 2); const N = zs().find(p => p !== Z); assert.deepEqual(S.e('reveal')[1].ids, [N.id]); assert.equal(N.firsts, 1); assert.equal(N.born, true); assert.ok(flagOf(S, N) & 8);
    N.connected = false; const left = S.ps.filter(p => p.st === 'h'); assert.equal(left.length, 3); left[0].connected = left[1].connected = false; S.run(8); assert.equal(zs().length, 2);
  } },
  { name: '해독제(좀비 친구를 되돌림, 잡히면 떨어뜨림) · 음료(5초 빠르게) · 왕좀비는 다음 판에 좀비가 된 뒤에만 보임', timeout: 20000, fn() {
    const S = sim(4, { cfg: { rounds: 2 } }), { r } = S, g = r.g; S.hunt(); const Z = S.Z[0], [A, B2, C] = S.H, x0 = M.START.x, z0 = M.START.z, put = (k, p) => { const o = { id: 900 + g.items.length, k, x: p.x, z: p.z, at: '' }; g.items.push(o); return o; };
    [A, B2, C].forEach((p, i) => S.at(p, x0 + i * 2, z0)); S.park(); S.until(() => g.items.some(o => o.k === 'cola'), 5); assert.ok(S.look().phase.items.length); S.until(() => g.items.some(o => o.k === 'cure'), 30); g.items.forEach(o => { assert.ok(!g.w.hit(o.x, o.z)); assert.ok(g.pos.slice(0, 2).every(q => Math.hypot(q.x - o.x, q.z - o.z) > 3), '스위치와 겹침'); });
    // 음료: 주워서 단추로 마심
    g.items.length = 0; put('cola', A); S.run(.1); assert.equal(A.it, 'cola'); assert.ok(flagOf(S, A) & F.COLA); S.act(A, { k: 'i' }); S.run(.1); assert.ok(flagOf(S, A) & F.FAST); assert.equal(A.it, ''); assert.ok(M.speed(false, { cola: 1 }) > M.speed(false) * 1.2); S.run(5); assert.ok(!(flagOf(S, A) & F.FAST));
    // 해독제: 좀비가 멀면 안 써지고, 잡히면 그 자리에 떨어지고, 주운 사람이 되돌림
    put('cure', A); S.run(.1); assert.equal(A.it, 'cure'); assert.ok(flagOf(S, A) & F.CURE); S.act(A, { k: 'i' }); assert.equal(A.it, 'cure'); S.at(Z, A.x, A.z); S.run(.05); assert.equal(A.st, 't'); assert.equal(g.items.filter(o => o.k === 'cure').length, 1); assert.equal(S.e('drop').length, 1);
    S.act(Z, { k: 'i' }); const o = g.items.find(o => o.k === 'cure'); S.at(Z, x0 + 30, z0); S.at(B2, o.x, o.z); S.run(.1); assert.equal(B2.it, 'cure'); S.act(B2, { k: 'i' }); const e = S.e('cure').pop(); assert.deepEqual([e.id, e.by], [A.id, B2.id]); assert.equal(A.st, 'h'); assert.equal(B2.cures, 1); assert.ok(B2.rp >= 20);
    S.at(Z, A.x, A.z); S.at(B2, x0 + 8, z0 + 1); S.at(C, x0 - 8, z0); S.run(1); assert.equal(A.st, 'h', '되살아난 뒤 3초는 안 잡힘'); assert.ok(flagOf(S, A) & F.SAFE); S.run(2.2); assert.ok(A.st !== 'h', '3초가 지나면 다시 잡힘');
    for (const p of [B2, C]) { S.at(Z, p.x, p.z); S.run(.2); assert.notEqual(p.st, 'h'); } S.until(() => r.phase === 'break', 5); assert.equal(g.king, Z.id); assert.equal(g.sum.best.cure[0], B2.id);
    // 다음 판: 왕은 좀비가 된 뒤에만 표시
    S.until(() => g.round === 2 && g.sub === 'hide', 12); assert.ok(S.look().roster.every(p => p.king === 0)); S.until(() => g.sub === 'hunt', 12); if (Z.st === 'h') { const z = S.ps.find(p => p.st === 'z'); S.at(z, x0 + 20, z0); S.run(1.6); S.at(Z, x0, z0); S.at(z, x0, z0); S.until(() => Z.st === 'z', 4); } assert.deepEqual(S.look().roster.filter(p => p.king).map(p => p.id), [Z.id]);
  } },

  { name: '3명부터 시작, 봇과 30명 판·이상한 값에도 멀쩡·멈추기·대기실로, 화면과 동네 파일이 열림', timeout: 50000, async fn() {
    for (const u of ['/zt', '/ztp', '/zt-host.js', '/zt-play.js', '/town-host.js', '/town-play.js', '/town.css', '/town-map.js', '/zt-map.js', '/zt-3d.js']) assert.equal((await fetch(URL() + u)).status, 200, u);
    const tj = await fetch(URL() + '/img/town3/town.json'), bin = await fetch(URL() + '/img/town3/b0.bin', { headers: { 'accept-encoding': 'gzip' } }); assert.equal(bin.status, 200); assert.equal((await tj.json()).v, 3, '새 동네 표'); assert.ok((await bin.arrayBuffer()).byteLength > 1e5, '새 동네 칸 파일');
    const { h, ps } = await room(1, { rounds: 3 }), no = await ask(h, 'zt:start'); assert.equal(no.ok, false); assert.ok(/3명/.test(no.error));
    const ros = waitFor(h, 'zt:roster', (l) => l.length === 30); h.emit('zt:bots', 29); await ros; const pl = phaseOf(h, 'zt', (p) => p.phase === 'play', 8000); assert.equal((await ask(h, 'zt:start')).ok, true); const p1 = await pl; assert.equal(p1.swN, M.swNeed(25)); assert.ok(p1.zone.r > 50); assert.equal(p1.cfg.time, 150);
    for (const v of [{ k: 'p', v: ['x', null] }, { k: 'd', x: 'a' }, { k: 'p' }, null, 7, { k: 'i' }, { k: 'i', x: {} }, { k: 'p', v: [1e9, -1e9, 1] }]) ps[0].emit('zt:a', v);
    const rv = await waitFor(h, 'zt:e', (d) => d.k === 'reveal', 13000); assert.ok(rv.ids.length >= 4 && rv.ids.length <= 6, '첫 좀비 ' + rv.ids.length); await sleep(1500);
    h.emit('zt:stop'); const end = await phaseOf(h, 'zt', (p) => p.phase === 'end', 4000); assert.equal(end.result.why, 'stop'); assert.equal(end.result.ranking.length, 30);
    const lob = phaseOf(h, 'zt', (p) => p.phase === 'lobby', 4000); h.emit('zt:reset'); await lob;
  } },
];
