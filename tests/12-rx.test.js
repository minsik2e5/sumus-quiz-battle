// PART 8 반응속도 결투: 신호 → 탭(폰이 잰 ms) · 부정 출발 탈락 · 느린 30% 탈락 · 2명 남으면 1:1 결승(3판 2선승) · 리그/기록
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');

// plan(round, final) → ms(숫자) | 'early' | null(안 누름)
function bot(p, plan) {
  let last = 0;
  p.on('rx:sig', (d) => {
    last = d.n;
    const v = plan(d.round, p.final);
    if (d.s === 'wait' && v === 'early') setTimeout(() => p.emit('rx:a', { k: 'tap', early: true, n: last }), 150);
    if (d.s === 'go' && typeof v === 'number') setTimeout(() => p.emit('rx:a', { k: 'tap', n: d.n, ms: v }), 30);
  });
  p.on('rx:final', () => { p.final = true; });
}

module.exports = [
  { name: 'early → out, slowest 30% out, miss → out, 2 left → final best of 3 → ranking, league, record', timeout: 70000, async fn() {
    const s = await createSession({ first: 'rx', rx: { fake: 'off' } });
    const h = await hostFor(s, 'rx');
    assert.equal(h.phase0.cfg.fake, false);
    const ps = [];
    for (const [i, nm] of ['번개', '바람', '거북', '달팽', '성급'].entries()) ps.push(await phone('rx', s.pin, nm, COLORS[i + 1]));
    const [a, b, c, d, e] = ps;
    bot(a, () => 150);
    bot(b, (r, f) => f ? 300 : r === 1 ? 200 : 250);
    bot(c, (r) => r === 1 ? 300 : null);
    bot(d, () => 400);
    bot(e, () => 'early');
    assert.equal((await ask(h, 'rx:start', null)).ok, true);
    const r1 = await waitFor(h, 'rx:round', (x) => x.round === 1, 15000);
    assert.equal(r1.final, false);
    assert.deepEqual(r1.results.map(x => x.id), [a.pid, b.pid, c.pid, d.pid, e.pid]);
    assert.deepEqual(r1.outs.map(o => [o.id, o.why]), [[d.pid, 'slow'], [e.pid, 'early']]);
    const r2 = await waitFor(h, 'rx:round', (x) => x.round === 2, 16000);
    assert.deepEqual(r2.outs.map(o => [o.id, o.why]), [[c.pid, 'miss']]);
    const fin = await waitFor(h, 'rx:final', () => true, 6000);
    assert.deepEqual(fin.ids, [a.pid, b.pid]);
    const f1 = await waitFor(h, 'rx:round', (x) => x.final, 15000);
    assert.equal(f1.winner, a.pid); assert.equal(f1.wins[a.pid], 1);
    const end = await phaseOf(a, 'rx', (p) => p.phase === 'end', 20000);
    const res = end.result;
    assert.equal(res.why, 'done'); assert.equal(res.final, true);
    assert.deepEqual(res.ranking.map(x => x.id), [a.pid, b.pid, c.pid, d.pid, e.pid]);
    assert.equal(res.ranking[0].duelWins, 2); assert.equal(res.ranking[0].best, 150);
    assert.ok(res.ranking[0].av && res.ranking[0].av.animal);
    assert.equal(res.rec.key, 'rx'); assert.equal(res.rec.v, 150); assert.equal(res.rec.low, true);
    const L = await ask(h, 'league:get', null);
    assert.equal(L.rounds[0].kind, 'rx'); assert.equal(L.rounds[0].counted, true); assert.match(L.rounds[0].label, /번개 vs 바람/);
    assert.equal(L.rounds[0].entries.find(x => x.name === '번개').pts, 10);
  } },

  { name: 'two players → straight to final; stale signal / too-fast tap = false start (point lost, not out); stop → not counted', timeout: 30000, async fn() {
    const s = await createSession({ first: 'rx', rx: { fake: 'off' } });
    const h = await hostFor(s, 'rx');
    const a = await phone('rx', s.pin, '하나'), b = await phone('rx', s.pin, '둘');
    let waitN = 0;
    a.on('rx:sig', (d) => { if (d.s === 'wait') waitN = d.n; if (d.s === 'go') setTimeout(() => a.emit('rx:a', { k: 'tap', n: waitN, ms: 200 }), 20); }); // 지난 신호 번호 → 미리 누른 것
    b.on('rx:sig', (d) => { if (d.s === 'go') setTimeout(() => b.emit('rx:a', { k: 'tap', n: d.n, ms: 40 }), 20); });   // 40ms → 너무 빠름
    const play = phaseOf(h, 'rx', (p) => p.phase === 'play', 8000);
    assert.equal((await ask(h, 'rx:start', null)).ok, true);
    const p0 = await play; assert.equal(p0.final, true); assert.deepEqual([...p0.duel.ids].sort(), [a.pid, b.pid].sort());
    const ea = waitFor(a, 'rx:me', (m) => m.early, 8000), eb = waitFor(b, 'rx:me', (m) => m.early, 8000), rP = waitFor(h, 'rx:round', () => true, 10000);
    await ea; await eb;
    const r = await rP;
    assert.equal(r.winner, null); assert.equal(r.outs.length, 0);
    const late = await phone('rx', s.pin, '지각'); assert.equal(late.join.me.state, 'out');
    const end = phaseOf(h, 'rx', (p) => p.phase === 'end', 3000);
    h.emit('rx:stop'); assert.equal((await end).result.why, 'stop');
    const L = await ask(h, 'league:get', null);
    assert.ok(!L.rounds.length || L.rounds[0].counted === false);
  } },

  { name: 'bots react after the signal; about 30% are cut in round 1', timeout: 25000, async fn() {
    const s = await createSession({ first: 'rx', rx: { fake: 'on' } });
    const h = await hostFor(s, 'rx');
    h.emit('rx:bots', 10); await waitFor(h, 'rx:roster', (l) => l.length === 10);
    assert.equal((await ask(h, 'rx:start', null)).ok, true);
    const r = await waitFor(h, 'rx:round', () => true, 16000);
    const ok = r.results.filter(x => x.ms != null);
    assert.ok(ok.length >= 8, 'bots tap: ' + ok.length);
    assert.ok(ok.every(x => x.ms >= 150 && x.ms < 1200));
    assert.ok(r.outs.length >= 2 && r.outs.length <= 5, 'cut ' + r.outs.length);
  } },

  { name: 'class switching: quiz → rx redirect for /play students, rx → ch goto', timeout: 15000, async fn() {
    const s = await createSession({ first: 'quiz' });
    const hq = await hostFor(s, 'quiz');
    const sw = await ask(hq, 'sess:switch', 'rx');
    assert.equal(sw.ok, true); assert.equal(sw.active, 'rx');
    const p = await phone('quiz', s.pin, '학생');
    assert.match(p.join.redirect, /^\/rp\?pin=\d{4}&auto=1$/);
    const t = await phone('rx', s.pin, '학생'); assert.equal(t.join.ok, true);
    const hr = await hostFor({ pin: s.pin, ...sw }, 'rx');
    const go = waitFor(t, 'goto', () => true, 3000);
    assert.equal((await ask(hr, 'sess:switch', 'ch')).ok, true);
    assert.match(await go, /^\/cp\?pin=/);
  } },
];
