// PART 7 의자 뺏기: 음악 → 멈춤 → 조개 앉기(ts 순) · 자리 뺏김 · 못 앉으면 탈락 · 반칙(1초 늦게 / 바로 탈락) · 리그/기록
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');

const sit = (p, i, ts) => p.emit('ch:a', { k: 'sit', i, ts: ts == null ? Date.now() : ts });
const seatOpen = (s, round, ms = 16000) => phaseOf(s, 'ch', (p) => p.phase === 'play' && p.sub === 'seat' && p.round === round, ms);

module.exports = [
  { name: 'seats by press time (not arrival), taken seat → try another, standing → out, winner → league/record', timeout: 60000, async fn() {
    const s = await createSession({ first: 'ch', ch: { cut: 'auto', early: 'slow', fake: 'off' } });
    const h = await hostFor(s, 'ch');
    assert.equal(h.phase0.cfg.fake, false);
    const a = await phone('ch', s.pin, '빠름', COLORS[1]), b = await phone('ch', s.pin, '느림', COLORS[2]), c = await phone('ch', s.pin, '셋', COLORS[3]);
    const music = phaseOf(a, 'ch', (p) => p.phase === 'play' && p.sub === 'music', 8000);
    assert.equal((await ask(h, 'ch:start', null)).ok, true);
    const m1 = await music;
    assert.equal(m1.chairs, 2); assert.equal(m1.seats.length, 2); assert.equal(m1.stopAt, undefined, 'stop time is secret');
    const o1 = await seatOpen(a, 1);
    // b 가 먼저 도착하지만 누른 시각은 a 가 더 빠름 → a 가 0번
    const t = o1.stopT; await sleep(Math.max(0, t + 170 - Date.now()));
    const mb = waitFor(b, 'ch:me', (d) => d.taken === 0, 3000), ma = waitFor(a, 'ch:me', (d) => d.seat === 0, 3000);
    sit(b, 0, t + 120); sit(a, 0, t + 60);
    const sa = await ma; assert.equal(sa.ms, 60);
    assert.equal((await mb).by, '빠름');
    // c 가 1번 → 의자가 다 차서 판 끝, b 탈락
    const rd = waitFor(h, 'ch:round', () => true, 4000);
    sit(c, 1);
    const r1 = await rd;
    assert.deepEqual(r1.outs, [{ id: b.pid, why: 'stand' }]);
    // 2판: 2명 · 의자 1개
    const o2 = await seatOpen(a, 2, 25000);
    assert.equal(o2.chairs, 1);
    sit(a, 0);
    const end = await phaseOf(a, 'ch', (p) => p.phase === 'end', 12000);
    const res = end.result;
    assert.equal(res.why, 'done'); assert.equal(res.rounds, 2);
    assert.deepEqual(res.ranking.map(e => e.id), [a.pid, c.pid, b.pid]);
    assert.equal(res.ranking[0].alive, true); assert.ok(res.ranking[0].best <= 60);
    assert.ok(res.ranking[0].av && res.ranking[0].av.animal);
    assert.equal(res.rec.key, 'ch'); assert.equal(res.rec.low, true); assert.equal(res.rec.v, res.ranking[0].best); assert.equal(res.rec.e.id, a.pid);
    const L = await ask(h, 'league:get', null);
    assert.equal(L.rounds[0].kind, 'ch'); assert.equal(L.rounds[0].counted, true);
    assert.equal(L.rounds[0].entries.find(e => e.name === '빠름').pts, 10);
  } },

  { name: 'early press during music: slow → +1s on the sit time; out → eliminated at once; stop → not counted', timeout: 45000, async fn() {
    // slow
    const s = await createSession({ first: 'ch', ch: { early: 'slow', fake: 'off' } });
    const h = await hostFor(s, 'ch');
    const a = await phone('ch', s.pin, '성급'), b = await phone('ch', s.pin, '침착'), c = await phone('ch', s.pin, '셋');
    const music = phaseOf(a, 'ch', (p) => p.phase === 'play' && p.sub === 'music', 8000);
    assert.equal((await ask(h, 'ch:start', null)).ok, true);
    await music; await sleep(300);
    const ea = waitFor(a, 'ch:me', (d) => d.early, 2000), eh = waitFor(h, 'ch:early', () => true, 2000);
    sit(a, 0); assert.equal((await ea).pen, 1000); assert.equal((await eh).out, false);
    const o = await seatOpen(a, 1);
    const mb = waitFor(b, 'ch:me', (d) => d.seat === 0, 3000), ma = waitFor(a, 'ch:me', (d) => d.taken === 0, 3000);
    await sleep(Math.max(0, o.stopT + 520 - Date.now()));
    sit(a, 0, o.stopT + 10); await sleep(20); sit(b, 0, o.stopT + 500);
    await mb; await ma;
    const end1 = phaseOf(h, 'ch', (p) => p.phase === 'end', 3000);
    h.emit('ch:stop'); assert.equal((await end1).result.why, 'stop');
    const L = await ask(h, 'league:get', null);
    assert.ok(!L.rounds.length || L.rounds[0].counted === false);
    // out
    const s2 = await createSession({ first: 'ch', ch: { early: 'out', fake: 'off' } });
    const h2 = await hostFor(s2, 'ch');
    const x = await phone('ch', s2.pin, '반칙'), y = await phone('ch', s2.pin, '정상');
    const mu = phaseOf(x, 'ch', (p) => p.phase === 'play' && p.sub === 'music', 8000);
    assert.equal((await ask(h2, 'ch:start', null)).ok, true);
    await mu; await sleep(200);
    const mx = waitFor(x, 'ch:me', (d) => d.out, 2000);
    sit(x, 0); assert.equal((await mx).why, 'early');
    const ro = await waitFor(h2, 'ch:roster', (l) => l.find(p => p.id === x.pid).state === 'out', 2000);
    assert.ok(ro);
    // 늦게 온 학생은 구경
    const late = await phone('ch', s2.pin, '지각');
    assert.equal(late.join.me.state, 'out');
  } },

  { name: 'bots sit after the stop; extra people are out', timeout: 30000, async fn() {
    const s = await createSession({ first: 'ch', ch: { cut: 'auto', fake: 'on' } });
    const h = await hostFor(s, 'ch');
    h.emit('ch:bots', 8); await waitFor(h, 'ch:roster', (l) => l.length === 8);
    assert.equal((await ask(h, 'ch:start', null)).ok, true);
    const r = await waitFor(h, 'ch:round', () => true, 26000);
    assert.equal(r.seats.length, 6); assert.ok(r.seats.every(Boolean), 'all shells taken');
    assert.equal(r.outs.length, 2);
  } },

  { name: 'class switching: quiz → ch redirect for /play students, ch → nc goto', timeout: 15000, async fn() {
    const s = await createSession({ first: 'quiz' });
    const hq = await hostFor(s, 'quiz');
    const sw = await ask(hq, 'sess:switch', 'ch');
    assert.equal(sw.ok, true); assert.equal(sw.active, 'ch');
    const p = await phone('quiz', s.pin, '학생');
    assert.match(p.join.redirect, /^\/cp\?pin=\d{4}&auto=1$/);
    const t = await phone('ch', s.pin, '학생'); assert.equal(t.join.ok, true);
    const hc = await hostFor({ pin: s.pin, ...sw }, 'ch');
    const go = waitFor(t, 'goto', () => true, 3000);
    assert.equal((await ask(hc, 'sess:switch', 'nc')).ok, true);
    assert.match(await go, /^\/np\?pin=/);
  } },
];
