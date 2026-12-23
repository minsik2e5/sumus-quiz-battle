// PART 5 줄다리기: 팀 배정 · 박자 탭 판정 · 줄 당기기 · 3판 2선승 · 영어 모드(수업 방 문제) · 리그/기록
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');

// 받은 phase 의 박자(beatStart + k*beatMs)마다 정확히 탭
function beatTapper(p) {
  let timer = null;
  const run = (ph) => {
    clearTimeout(timer);
    if (ph.phase !== 'play' || ph.cfg.mode !== 'beat') return;
    const next = () => {
      const now = Date.now(), k = Math.max(0, Math.ceil((now - ph.beatStart) / ph.beatMs)), at = ph.beatStart + k * ph.beatMs;
      timer = setTimeout(() => { p.emit('tw:a', { k: 'tap', ts: at }); next(); }, Math.max(0, at - now));
    };
    next();
  };
  p.on('tw:phase', run);
  return () => { clearTimeout(timer); p.off('tw:phase', run); };
}

module.exports = [
  { name: 'teams: auto-balanced on join, move / shuffle in lobby', timeout: 15000, async fn() {
    const s = await createSession({ first: 'tw' });
    const h = await hostFor(s, 'tw');
    assert.equal(h.phase0.cfg.mode, 'beat'); assert.equal(h.phase0.cfg.time, 50);
    const a = await phone('tw', s.pin, '하나'), b = await phone('tw', s.pin, '둘'), c = await phone('tw', s.pin, '셋');
    const teams = [a, b, c].map(x => x.join.me.team);
    assert.ok(teams.every(t => t === 0 || t === 1));
    const n0 = teams.filter(t => t === 0).length; assert.ok(n0 === 1 || n0 === 2, 'balanced: ' + teams);
    const mv = waitFor(h, 'tw:roster', (l) => l.find(p => p.id === a.pid).team !== a.join.me.team);
    assert.equal((await ask(h, 'tw:h', { k: 'move', id: a.pid })).ok, true); await mv;
    assert.equal((await ask(h, 'tw:h', { k: 'shuffle' })).ok, true);
    // 설정 바꾸기
    const cf = phaseOf(h, 'tw', (p) => p.cfg.mode === 'quiz' && p.cfg.time === 40);
    h.emit('tw:config', { mode: 'quiz', time: 40 }); await cf;
  } },

  { name: 'beat mode: on-beat tapper beats idle team 2:0 → end, ranking, league, record hint', timeout: 50000, async fn() {
    const s = await createSession({ first: 'tw', tw: { mode: 'beat', time: 40 } });
    const h = await hostFor(s, 'tw');
    const a = await phone('tw', s.pin, '영차왕', COLORS[1]);
    const b = await phone('tw', s.pin, '쉬는중', COLORS[2]);
    assert.notEqual(a.join.me.team, b.join.me.team);
    const stop = beatTapper(a);
    try {
      const ready = phaseOf(a, 'tw', (p) => p.phase === 'ready');
      const play = phaseOf(a, 'tw', (p) => p.phase === 'play' && p.round === 1, 8000);
      assert.equal((await ask(h, 'tw:start', null)).ok, true);
      const rp = await ready; assert.ok(rp.readyRemain > 3000);
      const pl = await play;
      assert.equal(pl.beatMs, 700); assert.deepEqual(pl.wins, [0, 0]); assert.ok(pl.roundEnd - pl.serverT > 39000);
      // 박자 판정: 정확히 맞춘 탭 → PERFECT
      const r1 = await waitFor(a, 'tw:r', (d) => d.k === 'beat', 4000);
      assert.equal(r1.res, 2, 'on-beat tap should be PERFECT: ' + JSON.stringify(r1));
      // 같은 박자에 두 번 → MISS
      const dbl = waitFor(a, 'tw:r', (d) => d.k === 'beat' && d.res === 0, 3000);
      a.emit('tw:a', { k: 'tap', ts: r1.beat * pl.beatMs + pl.beatStart });
      await dbl;
      // 한 판: a 팀이 끝까지 끌어옴
      const rd = await waitFor(h, 'tw:round', () => true, 20000);
      assert.equal(rd.winner, a.join.me.team); assert.equal(rd.how, 'pull'); assert.equal(rd.round, 1);
      const br = await phaseOf(h, 'tw', (p) => p.phase === 'break' || (p.wins && p.wins[a.join.me.team] === 1), 2000).catch(() => null);
      const rd2 = await waitFor(h, 'tw:round', (r) => r.round === 2, 30000);
      assert.equal(rd2.winner, a.join.me.team);
      const end = await phaseOf(a, 'tw', (p) => p.phase === 'end', 9000);
      const res = end.result;
      assert.equal(res.why, 'done'); assert.equal(res.winner, a.join.me.team);
      assert.equal(res.wins[a.join.me.team], 2);
      assert.deepEqual(res.ranking.map(e => e.id), [a.pid, b.pid]);
      assert.ok(res.ranking[0].perfect >= 5 && res.ranking[0].power > 5 && res.ranking[0].miss >= 1);
      assert.ok(res.ranking[0].av && res.ranking[0].av.animal, 'ranking has av');
      assert.equal(res.rec.key, 'tw:beat'); assert.equal(res.rec.e.id, a.pid); assert.equal(res.rec.low, false);
      const L = await ask(h, 'league:get', null);
      assert.equal(L.rounds[0].kind, 'tw'); assert.equal(L.rounds[0].counted, true); assert.match(L.rounds[0].label, /영차/);
      assert.equal(L.rounds[0].entries[0].pts, 10);
    } finally { stop(); }
  } },

  { name: 'quiz mode: questions from the class quiz room, wrong → lock, right → pull; stop → not counted', timeout: 25000, async fn() {
    const QS = [
      { text: 'dog', options: [{ text: '개' }, { text: '고양이' }], answer: 0, time: 10 },
      { text: 'red', options: [{ text: '파랑' }, { text: '빨강' }, { text: '초록' }], answer: 1, time: 10 },
      { text: 'sun', options: [{ text: '달' }, { text: '별' }, { text: '해' }], answer: 2, time: 10 },
    ];
    const ANS = { dog: 0, red: 1, sun: 2 };
    const s = await createSession({ first: 'tw', quiz: { questions: QS }, tw: { mode: 'quiz', time: 60 } });
    const h = await hostFor(s, 'tw');
    const a = await phone('tw', s.pin, '영어왕'), b = await phone('tw', s.pin, '친구');
    const q1p = waitFor(a, 'tw:q', () => true, 9000);
    h.emit('tw:start');
    const q1 = await q1p;
    assert.ok(ANS[q1.text] != null, 'question from class quiz: ' + q1.text);
    assert.equal(q1.answer, undefined, 'answer must not be sent');
    // 틀리기 → 잠금
    const wr = waitFor(a, 'tw:r', (d) => d.k === 'ans', 3000);
    a.emit('tw:a', { k: 'ans', n: q1.n, c: (ANS[q1.text] + 1) % q1.options.length });
    const w = await wr; assert.equal(w.ok, false); assert.equal(w.lock, 1500);
    // 잠긴 동안 답해도 무시
    a.emit('tw:a', { k: 'ans', n: q1.n, c: ANS[q1.text] });
    const q2 = await waitFor(a, 'tw:q', (q) => q.n === q1.n + 1, 3000);
    const okp = waitFor(a, 'tw:r', (d) => d.k === 'ans', 3000);
    const st = waitFor(h, 'tw:s', (v) => v[0] !== 0, 3000);
    a.emit('tw:a', { k: 'ans', n: q2.n, c: ANS[q2.text] });
    assert.equal((await okp).ok, true);
    const x = (await st)[0];
    assert.ok(a.join.me.team === 0 ? x < 0 : x > 0, 'rope moves toward a: ' + x);
    const end = phaseOf(h, 'tw', (p) => p.phase === 'end', 3000);
    h.emit('tw:stop');
    const e = await end; assert.equal(e.result.why, 'stop'); assert.equal(e.result.ranking[0].id, a.pid); assert.equal(e.result.ranking[0].correct, 1);
    const L = await ask(h, 'league:get', null);
    assert.equal(L.rounds[0].counted, false);
  } },

  { name: 'bots pull in both modes', timeout: 20000, async fn() {
    for (const mode of ['beat', 'quiz']) {
      const s = await createSession({ first: 'tw', tw: { mode, time: 40 } });
      const h = await hostFor(s, 'tw');
      h.emit('tw:bots', 6); await waitFor(h, 'tw:roster', (l) => l.length === 6);
      let n = 0; h.on('tw:p', (a) => { n += a.length / 2; });
      h.emit('tw:start');
      await phaseOf(h, 'tw', (p) => p.phase === 'play', 7000);
      await sleep(4500);
      assert.ok(n >= 6, mode + ': bots should pull, got ' + n);
      h.emit('tw:stop');
    }
  } },

  { name: 'class switching: quiz → tw redirect for /play students, tw → bk goto', timeout: 15000, async fn() {
    const s = await createSession({ first: 'quiz' });
    const hq = await hostFor(s, 'quiz');
    const sw = await ask(hq, 'sess:switch', 'tw');
    assert.equal(sw.ok, true); assert.equal(sw.active, 'tw'); assert.ok(sw.tw && sw.tw.hostKey);
    const p = await phone('quiz', s.pin, '학생');
    assert.equal(p.join.ok, false); assert.match(p.join.redirect, /^\/tp\?pin=\d{4}&auto=1$/);
    const t = await phone('tw', s.pin, '학생');
    assert.equal(t.join.ok, true);
    const ht = await hostFor({ pin: s.pin, ...sw }, 'tw');
    const go = waitFor(t, 'goto', () => true, 3000);
    const sw2 = await ask(ht, 'sess:switch', 'bk'); assert.equal(sw2.ok, true);
    assert.match(await go, /^\/b\?pin=/);
  } },
];
