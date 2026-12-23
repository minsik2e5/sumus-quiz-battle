// PART 9 섬 땅따먹기: 팀 배정 · 붙은 칸만 · 빈 칸/튼튼하게/상대 칸 뺏기 · 본진 · 쿨타임 · 시간 끝 승패 · 리그/기록
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');
const tapAck = (p, i) => { const w = waitFor(p, 'ld:me', (d) => d.i === i, 3000); p.emit('ld:a', { k: 'tap', i }); return w; };
const near = (P, i) => [i + 1, i - 1, i + P.w, i - P.w].filter(j => j >= 0 && j < P.land.length && P.land[j] && Math.abs((j % P.w) - (i % P.w)) <= 1);

module.exports = [
  { name: 'rules: only cells next to your land, capture, fortify, cooldown; stop → not counted', timeout: 20000, async fn() {
    const s = await createSession({ first: 'ld', ld: { teams: 2, time: 60 } });
    const h = await hostFor(s, 'ld');
    assert.equal(h.phase0.w, 10); assert.equal(h.phase0.h, 14); assert.equal(h.phase0.bases.length, 2);
    const a = await phone('ld', s.pin, '빨강이', COLORS[1]), b = await phone('ld', s.pin, '파랑이', COLORS[2]);
    assert.notEqual(a.join.me.team, b.join.me.team);
    const play = phaseOf(a, 'ld', (p) => p.phase === 'play', 8000);
    assert.equal((await ask(h, 'ld:start', null)).ok, true);
    const P = await play;
    const ta = a.join.me.team, ba = P.bases[ta], bb = P.bases[1 - ta];
    assert.equal(P.own[ba], ta); assert.equal(P.hp[ba], 99);
    assert.equal((await tapAck(a, near(P, bb)[0])).res, 'far');
    const mine = near(P, ba).find(i => P.own[i] === ta);
    assert.equal((await tapAck(a, mine)).res, 'up');
    assert.equal((await tapAck(a, mine)).res, 'cd');
    await sleep(620);
    const free = near(P, mine).find(i => P.own[i] === -1);
    const cev = waitFor(h, 'ld:c', (d) => { for (let k = 0; k < d.c.length; k += 3) if (d.c[k] === free) return true; return false; }, 3000);
    assert.equal((await tapAck(a, free)).res, 'cap');
    const ce = await cev; assert.equal(ce.t[0], a.pid); assert.equal(ce.n[ta], P.counts[ta] + 1);
    const r1 = (await tapAck(b, ba)).res; assert.ok(r1 === 'far' || r1 === 'base', r1);
    const end = phaseOf(h, 'ld', (p) => p.phase === 'end', 3000);
    h.emit('ld:stop'); assert.equal((await end).result.why, 'stop');
    const L = await ask(h, 'league:get', null);
    assert.ok(!L.rounds.length || L.rounds[0].counted === false);
  } },

  { name: 'bots spread, fronts meet and steal; bases never fall; time up → bigger team wins → league, record', timeout: 45000, async fn() {
    const s = await createSession({ first: 'ld', ld: { teams: 2, time: 30 } });
    const h = await hostFor(s, 'ld');
    const a = await phone('ld', s.pin, '사람', COLORS[1]);
    h.emit('ld:bots', 9); await waitFor(h, 'ld:roster', (l) => l.length === 10);
    const play = phaseOf(a, 'ld', (p) => p.phase === 'play', 8000);
    assert.equal((await ask(h, 'ld:start', null)).ok, true);
    const P = await play;
    // 봇이 같은 빈칸을 먼저 칠할 수 있으니, 지금 비어 있는 옆 칸을 골라 될 때까지 몇 번 누름
    const ta = a.join.me.team, own = P.own.slice(); let got = null;
    h.on('ld:c', (d) => { for (let k = 0; k < d.c.length; k += 3) own[d.c[k]] = d.c[k + 1]; });
    for (let n = 0; n < 6 && got !== 'cap'; n++) {
      await sleep(n ? 680 : 300);
      got = (await tapAck(a, own.findIndex((o, i) => o === -1 && P.land[i] && near(P, i).some(j => own[j] === ta)))).res;
    }
    assert.equal(got, 'cap');
    let steals = 0; h.on('ld:c', (d) => { for (let k = 2; k < d.t.length; k += 3) if (d.t[k] === 2) steals++; });
    const end = await phaseOf(h, 'ld', (p) => p.phase === 'end', 40000);
    const res = end.result;
    assert.equal(res.why, 'done'); assert.equal(res.total, P.land.reduce((x, y) => x + y, 0));
    assert.ok(steals > 0, 'fronts should meet and steal');
    assert.equal(end.own[P.bases[0]], 0); assert.equal(end.own[P.bases[1]], 1);
    const best = Math.max(...res.counts); assert.equal(res.winner, res.counts[0] === res.counts[1] ? null : res.counts.indexOf(best));
    assert.ok(res.ranking.every(e => e.av && e.av.animal));
    assert.equal(res.rec.key, 'ld'); assert.equal(res.rec.e.id, a.pid); assert.ok(res.rec.v >= 1);
    const L = await ask(h, 'league:get', null);
    assert.equal(L.rounds[0].kind, 'ld'); assert.equal(L.rounds[0].counted, true); assert.match(L.rounds[0].label, /2팀/);
  } },

  { name: 'teams: 3-team config balances players, move cycles team, shuffle', timeout: 15000, async fn() {
    const s = await createSession({ first: 'ld', ld: { teams: 3 } });
    const h = await hostFor(s, 'ld');
    const ps = []; for (let i = 0; i < 6; i++) ps.push(await phone('ld', s.pin, '학생' + i));
    const n = [0, 0, 0]; for (const p of ps) n[p.join.me.team]++;
    assert.deepEqual(n, [2, 2, 2]);
    const mv = waitFor(h, 'ld:roster', (l) => l.find(p => p.id === ps[0].pid).team === (ps[0].join.me.team + 1) % 3);
    assert.equal((await ask(h, 'ld:h', { k: 'move', id: ps[0].pid })).ok, true); await mv;
    assert.equal((await ask(h, 'ld:h', { k: 'shuffle' })).ok, true);
    const cf = waitFor(h, 'ld:roster', (l) => l.every(p => p.team === 0 || p.team === 1));
    h.emit('ld:config', { teams: 2 }); await cf;
  } },

  { name: 'class switching: quiz → ld redirect for /play students, ld → rx goto', timeout: 15000, async fn() {
    const s = await createSession({ first: 'quiz' });
    const hq = await hostFor(s, 'quiz');
    const sw = await ask(hq, 'sess:switch', 'ld');
    assert.equal(sw.ok, true); assert.equal(sw.active, 'ld');
    const p = await phone('quiz', s.pin, '학생');
    assert.match(p.join.redirect, /^\/lp\?pin=\d{4}&auto=1$/);
    const t = await phone('ld', s.pin, '학생'); assert.equal(t.join.ok, true);
    const hl = await hostFor({ pin: s.pin, ...sw }, 'ld');
    const go = waitFor(t, 'goto', () => true, 3000);
    assert.equal((await ask(hl, 'sess:switch', 'rx')).ok, true);
    assert.match(await go, /^\/rp\?pin=/);
  } },
];
