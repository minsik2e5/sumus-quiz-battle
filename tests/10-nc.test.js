// PART 6 눈치게임: 숫자 차지 · 동시(판정 시간 안) 누르면 💥 · 마지막 한 사람 · 하트 모드 · 늦게 온 학생 · 리그/기록
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');

const press = (p, ts) => p.emit('nc:a', { k: 'press', ts: ts == null ? Date.now() : ts });

module.exports = [
  { name: 'out mode: claim 1, two near-simultaneous presses crash → winner, ranking, league, record', timeout: 25000, async fn() {
    const s = await createSession({ first: 'nc', nc: { mode: 'out', win: 450, time: 10 } });
    const h = await hostFor(s, 'nc');
    assert.equal(h.phase0.cfg.mode, 'out'); assert.equal(h.phase0.cfg.win, 450);
    const a = await phone('nc', s.pin, '눈치왕', COLORS[1]), b = await phone('nc', s.pin, '둘', COLORS[2]), c = await phone('nc', s.pin, '셋', COLORS[3]);
    const play = phaseOf(a, 'nc', (p) => p.phase === 'play' && p.round === 1, 8000);
    assert.equal((await ask(h, 'nc:start', null)).ok, true);
    const pl = await play;
    assert.equal(pl.count, 0); assert.equal(pl.aliveN, 3); assert.ok(pl.roundEnd - pl.serverT > 9000);
    // 1: 혼자 → 성공
    const c1 = waitFor(h, 'nc:claim', (x) => x.n === 1, 3000), m1 = waitFor(a, 'nc:me', () => true, 3000);
    press(a); assert.deepEqual((await c1).ids, [a.pid]); assert.equal((await m1).ok, true);
    // 2: b·c 가 0.3초 차이로 (판정 시간 0.45초 안) → 둘 다 💥
    await sleep(100);
    const t = Date.now();
    const c2 = waitFor(h, 'nc:claim', (x) => x.n === 2, 3000), mb = waitFor(b, 'nc:me', () => true, 3000), rdP = waitFor(h, 'nc:round', () => true, 5000);
    press(b, t); await sleep(300); press(c, t + 300);
    const cr = await c2;
    assert.equal(cr.crash, true); assert.deepEqual([...cr.ids].sort(), [b.pid, c.pid].sort());
    const me = await mb; assert.equal(me.crash, true); assert.equal(me.out, true); assert.deepEqual(me.with, ['셋']);
    // 판 끝 → 1명 남음 → 결과
    const rd = await rdP;
    assert.equal(rd.round, 1); assert.equal(rd.outs.length, 2);
    const end = await phaseOf(a, 'nc', (p) => p.phase === 'end', 9000);
    const res = end.result;
    assert.equal(res.why, 'done'); assert.equal(res.rounds, 1);
    assert.equal(res.ranking[0].id, a.pid); assert.equal(res.ranking[0].alive, true); assert.equal(res.ranking[0].best, 1);
    assert.ok(res.ranking[0].av && res.ranking[0].av.animal, 'ranking has av');
    assert.equal(res.ranking[1].crashes, 1);
    assert.equal(res.rec.key, 'nc:out'); assert.equal(res.rec.e.id, a.pid);
    const L = await ask(h, 'league:get', null);
    assert.equal(L.rounds[0].kind, 'nc'); assert.equal(L.rounds[0].counted, true); assert.match(L.rounds[0].label, /탈락전/);
    assert.equal(L.rounds[0].entries.find(e => e.name === '눈치왕').pts, 10);
  } },

  { name: 'life mode: presses far apart are separate numbers, last one waiting loses a heart, late joiner watches; stop → not counted', timeout: 25000, async fn() {
    const s = await createSession({ first: 'nc', nc: { mode: 'life', win: 300, time: 10 } });
    const h = await hostFor(s, 'nc');
    const a = await phone('nc', s.pin, '하나'), b = await phone('nc', s.pin, '둘'), c = await phone('nc', s.pin, '느림보');
    const play = phaseOf(a, 'nc', (p) => p.phase === 'play', 8000);
    assert.equal((await ask(h, 'nc:start', null)).ok, true);
    const pl = await play; assert.equal(pl.maxRounds, 8);
    const c1 = waitFor(h, 'nc:claim', (x) => x.n === 1, 3000);
    press(a); assert.deepEqual((await c1).ids, [a.pid]);
    await sleep(50);
    const c2 = waitFor(h, 'nc:claim', (x) => x.n === 2, 3000), c3 = waitFor(h, 'nc:claim', (x) => x.n === 3, 3000), mc = waitFor(c, 'nc:me', () => true, 3000);
    press(b);
    assert.equal((await c2).ok, true);
    const last = await c3; assert.equal(last.last, true); assert.deepEqual(last.ids, [c.pid]);
    const m = await mc; assert.equal(m.last, true); assert.equal(m.hearts, 2); assert.equal(m.out, false);
    // 늦게 들어온 학생은 구경
    const late = await phone('nc', s.pin, '지각생');
    assert.equal(late.join.me.state, 'out');
    // 다음 판에서 c 도 다시 참가
    const p2 = await phaseOf(h, 'nc', (p) => p.phase === 'play' && p.round === 2, 8000);
    assert.equal(p2.aliveN, 3);
    const end = phaseOf(h, 'nc', (p) => p.phase === 'end', 3000);
    h.emit('nc:stop'); const e = await end;
    assert.equal(e.result.why, 'stop');
    const L = await ask(h, 'league:get', null);
    assert.ok(!L.rounds.length || L.rounds[0].counted === false, 'stopped game is not counted');
  } },

  { name: 'bots press numbers and the round resolves', timeout: 25000, async fn() {
    const s = await createSession({ first: 'nc', nc: { mode: 'out', win: 450, time: 10 } });
    const h = await hostFor(s, 'nc');
    h.emit('nc:bots', 8); await waitFor(h, 'nc:roster', (l) => l.length === 8);
    const claims = []; h.on('nc:claim', (c) => claims.push(c));
    assert.equal((await ask(h, 'nc:start', null)).ok, true);
    const rd = await waitFor(h, 'nc:round', () => true, 18000);
    assert.equal(rd.round, 1);
    assert.ok(claims.length >= 2, 'bots should claim numbers: ' + claims.length);
    assert.ok(claims.every(c => c.ids.length >= 1));
    const ns = claims.filter(c => !c.time).map(c => c.n); assert.deepEqual(ns, ns.map((_, i) => i + 1), 'numbers go 1,2,3…');
  } },

  { name: 'class switching: quiz → nc redirect for /play students, nc → tw goto', timeout: 15000, async fn() {
    const s = await createSession({ first: 'quiz' });
    const hq = await hostFor(s, 'quiz');
    const sw = await ask(hq, 'sess:switch', 'nc');
    assert.equal(sw.ok, true); assert.equal(sw.active, 'nc'); assert.ok(sw.nc && sw.nc.hostKey);
    const p = await phone('quiz', s.pin, '학생');
    assert.equal(p.join.ok, false); assert.match(p.join.redirect, /^\/np\?pin=\d{4}&auto=1$/);
    const t = await phone('nc', s.pin, '학생');
    assert.equal(t.join.ok, true);
    const hn = await hostFor({ pin: s.pin, ...sw }, 'nc');
    const go = waitFor(t, 'goto', () => true, 3000);
    const sw2 = await ask(hn, 'sess:switch', 'tw'); assert.equal(sw2.ok, true);
    assert.match(await go, /^\/tp\?pin=/);
  } },
];
