// PART 10 그림 맞히기: 그리는 사람만 단어 · 획 전달 · 정답/가까움/오답 · 점수(빠를수록, 그린 사람도) · 차례 돌기 · 내 단어 · 리그/기록
const { assert, ask, waitFor, sleep, lastOf, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');
const sub = (s, pred, ms) => phaseOf(s, 'dr', (p) => p.phase === 'play' && pred(p), ms || 15000);

module.exports = [
  { name: 'turn: only drawer sees word, strokes reach host, guess ok/close/no, scores, all guessed → reveal; turns rotate; league + record', timeout: 60000, async fn() {
    const s = await createSession({ first: 'dr', dr: { lang: 'ko', turns: 3, time: 45 } });
    const h = await hostFor(s, 'dr');
    const a = await phone('dr', s.pin, '그림이', COLORS[1]), b = await phone('dr', s.pin, '맞춤이', COLORS[2]), c = await phone('dr', s.pin, '셋째', COLORS[3]);
    const byId = { [a.pid]: a, [b.pid]: b, [c.pid]: c };
    let picks = []; for (const p of [a, b, c]) p.on('dr:pick', (d) => picks.push([p.pid, d]));
    let words = []; for (const p of [a, b, c]) p.on('dr:word', (d) => words.push([p.pid, d.word]));
    const pk = sub(h, (p) => p.sub === 'pick', 8000);
    assert.equal((await ask(h, 'dr:start', null)).ok, true);
    const P = await pk; assert.equal(P.turn, 1); assert.equal(P.word, null); assert.equal(P.hint, null);
    await sleep(150);
    assert.equal(picks.length, 1); assert.equal(picks[0][0], P.drawer); assert.equal(picks[0][1].opts.length, 3);
    const D = byId[P.drawer], G = [a, b, c].filter(x => x !== D);
    const dw = sub(h, (p) => p.sub === 'draw');
    D.emit('dr:a', { k: 'pick', i: 1 });
    const Q = await dw; await sleep(100);
    const word = words.find(w => w[0] === D.pid)[1]; assert.equal(word, picks[0][1].opts[1]);
    assert.equal(words.length, 1, 'only drawer gets the word');
    assert.equal(Q.word, null); assert.equal(Q.hint.join(''), '_'.repeat([...word].length));
    // 획
    const st = waitFor(h, 'dr:s', (d) => d.id === 1 && d.pts.length === 4);
    D.emit('dr:a', { k: 's', id: 1, c: 2, w: 1, pts: [10, 20, 900, 9999] });
    const sd = await st; assert.deepEqual(sd.pts, [10, 20, 900, 1000]); assert.equal(sd.c, 2);
    G[0].emit('dr:a', { k: 's', id: 2, pts: [1, 1] }); // 그리는 사람이 아니면 무시
    const un = waitFor(h, 'dr:undo', (d) => d.id === 1); D.emit('dr:a', { k: 'undo' }); await un;
    // 오답은 모두에게, 정답 글자는 안 퍼짐
    const ch = waitFor(h, 'dr:chat', (d) => d.text === '모르겠다');
    const meNo = waitFor(G[0], 'dr:me', (d) => d.res === 'no');
    G[0].emit('dr:a', { k: 'g', text: '모르겠다' }); await ch; await meNo;
    const ok1 = waitFor(G[0], 'dr:me', (d) => d.res === 'ok');
    const hOk = waitFor(h, 'dr:ok', (d) => d.id === G[0].pid);
    G[0].emit('dr:a', { k: 'g', text: ' ' + word + ' ' });
    const o1 = await ok1, ho = await hOk; assert.ok(o1.pts > 90 && o1.pts <= 100, String(o1.pts)); assert.equal(ho.order, 1); assert.equal(ho.text, undefined);
    const rv = sub(h, (p) => p.sub === 'reveal');
    G[1].emit('dr:a', { k: 'g', text: word });
    const R = await rv; assert.equal(R.word, word); assert.equal(R.why, 'all'); assert.equal(R.hits.length, 2);
    const p2 = sub(h, (p) => p.sub === 'pick' && p.turn === 2);
    const ro = await ask(h, 'dr:h', { k: 'skip' }); assert.equal(ro.ok, true); // 공개 화면 건너뛰기 → 다음 차례
    const P2 = await p2;
    assert.notEqual(P2.drawer, P.drawer, 'next drawer');
    const r2 = sub(h, (p) => p.sub === 'reveal' && p.turn === 2);
    await ask(h, 'dr:h', { k: 'skip' }); // 고르기 중 넘김 → 공개
    await r2;
    const p3 = sub(h, (p) => p.sub === 'pick' && p.turn === 3);
    await ask(h, 'dr:h', { k: 'skip' });
    const P3 = await p3;
    assert.ok(![P.drawer, P2.drawer].includes(P3.drawer), 'everyone draws once');
    const end = phaseOf(h, 'dr', (p) => p.phase === 'end', 20000);
    const r3 = sub(h, (p) => p.sub === 'reveal' && p.turn === 3);
    await ask(h, 'dr:h', { k: 'skip' }); await r3; await ask(h, 'dr:h', { k: 'skip' });
    const res = (await end).result;
    assert.equal(res.why, 'done'); assert.equal(res.turnsDone, 3); assert.equal(res.log[0].word, word); assert.equal(res.log[0].hits, 2);
    const top = res.ranking[0]; assert.equal(top.id, G[0].pid);
    const dr = res.ranking.find(e => e.id === D.pid); assert.equal(dr.drawPts, 28); assert.equal(dr.score, 28);
    assert.ok(res.ranking.every(e => e.av && e.av.animal));
    assert.equal(res.rec.key, 'dr'); assert.equal(res.rec.low, true); assert.equal(res.rec.e.id, G[0].pid);
    const L = await ask(h, 'league:get', null);
    assert.equal(L.rounds[0].kind, 'dr'); assert.equal(L.rounds[0].counted, true); assert.match(L.rounds[0].label, /한국어 · 3턴/);
  } },

  { name: 'close guess is private; already-guessed and drawer cannot guess; bots guess; host skip reveals; late joiner gets strokes', timeout: 40000, async fn() {
    const s = await createSession({ first: 'dr', dr: { lang: 'en', turns: 3, time: 45 } });
    const h = await hostFor(s, 'dr');
    const a = await phone('dr', s.pin, '그림이');
    h.emit('dr:bots', 6); await waitFor(h, 'dr:roster', (l) => l.length === 7);
    let word = null; a.on('dr:word', (d) => { word = d.word; });
    const pk = sub(a, (p) => p.sub === 'pick', 8000);
    assert.equal((await ask(h, 'dr:start', null)).ok, true);
    const P = await pk; assert.equal(P.drawer, a.pid, 'only human draws');
    const dw = sub(h, (p) => p.sub === 'draw'); a.emit('dr:a', { k: 'pick', i: 0 }); await dw; await sleep(100);
    assert.match(word, /^[a-z ]+$/);
    a.emit('dr:a', { k: 's', id: 1, c: 0, w: 1, pts: [100, 100, 200, 200] });
    await sleep(100);
    const late = await phone('dr', s.pin, '늦게');
    await sleep(100); const all = lastOf(late, 'dr:all');
    assert.equal(all.strokes.length, 1); assert.deepEqual(all.strokes[0].pts, [100, 100, 200, 200]);
    if (word.length >= 3) {
      const close = word.slice(0, -1) + (word.slice(-1) === 'z' ? 'y' : 'z');
      let leaked = false; h.on('dr:chat', (d) => { if (d.text === close) leaked = true; });
      const cl = waitFor(late, 'dr:me', (d) => d.res === 'close'); late.emit('dr:a', { k: 'g', text: close }); await cl;
      await sleep(150); assert.equal(leaked, false);
    }
    let drawerOk = false; h.on('dr:ok', (d) => { if (d.id === a.pid) drawerOk = true; });
    a.emit('dr:a', { k: 'g', text: word });
    const bot1 = waitFor(h, 'dr:ok', (d) => d.id.startsWith('bot_'), 32000);
    h.emit('dr:a', { k: 'g', text: word });
    const okL = waitFor(late, 'dr:me', (d) => d.res === 'ok'); late.emit('dr:a', { k: 'g', text: word.toUpperCase() }); await okL;
    let again = null; late.on('dr:me', (d) => { again = d; }); late.emit('dr:a', { k: 'g', text: word }); await sleep(150); assert.equal(again, null);
    const bo = await bot1; assert.ok(bo.pts >= 50 && bo.pts < 100);
    const rv = sub(h, (p) => p.sub === 'reveal', 3000); await ask(h, 'dr:h', { k: 'skip' });
    assert.equal(drawerOk, false); assert.equal((await rv).why, 'skip');
    h.emit('dr:stop'); const end = await phaseOf(h, 'dr', (p) => p.phase === 'end', 3000);
    assert.equal(end.result.why, 'stop');
  } },

  { name: 'start rules + teacher words: bots only → refused, mine needs 3 words, mine-only words used, / alternatives accepted', timeout: 25000, async fn() {
    const s = await createSession({ first: 'dr', dr: { src: 'mine', turns: 3 } });
    const h = await hostFor(s, 'dr');
    h.emit('dr:bots', 3); await waitFor(h, 'dr:roster', (l) => l.length === 3);
    const r1 = await ask(h, 'dr:start', null); assert.equal(r1.ok, false); assert.match(r1.error, /봇 말고/);
    const a = await phone('dr', s.pin, '학생');
    const r2 = await ask(h, 'dr:start', null); assert.equal(r2.ok, false); assert.match(r2.error, /내 단어/);
    const w = await ask(h, 'dr:h', { k: 'words', text: '사과/apple\n학원, 선생님/teacher\n\n사과\n칠판' });
    assert.equal(w.n, 4);
    let opts = null; a.on('dr:pick', (d) => { opts = d.opts; });
    const pk = sub(h, (p) => p.sub === 'pick', 8000);
    assert.equal((await ask(h, 'dr:start', null)).ok, true);
    const P = await pk; assert.equal(P.myWords, 4); await sleep(100);
    assert.ok(opts.every(o => ['사과', '학원', '선생님', '칠판'].includes(o)), opts.join());
    const i = opts.indexOf('사과') >= 0 ? opts.indexOf('사과') : opts.indexOf('선생님');
    const dw = sub(h, (p) => p.sub === 'draw'); a.emit('dr:a', { k: 'pick', i: i >= 0 ? i : 0 }); await dw;
    h.emit('dr:stop'); await phaseOf(h, 'dr', (p) => p.phase === 'end', 3000);
    const { parseWords, norm } = require('../dr')({ io: { to: () => ({ emit() {} }) }, rand: (a, b) => a + Math.random() * (b - a) });
    assert.deepEqual(parseWords('Ice Cream / 아이스크림, ,x'), [['Ice Cream', '아이스크림'], ['x']]);
    assert.equal(norm(' Ice-cream! '), 'icecream');
  } },

  { name: 'base word packs: chosen cats only (ko/en pairs), bad keys dropped, all = empty, label shows packs', timeout: 25000, async fn() {
    const s = await createSession({ first: 'dr', dr: { lang: 'en', turns: 3, cats: ['job', 'verb', 'nope'] } });
    const h = await hostFor(s, 'dr');
    const P0 = h.phase0;
    assert.deepEqual(P0.cfg.cats, ['job', 'verb']);
    assert.ok(P0.catInfo.length >= 6 && P0.catInfo.every(c => c[2] >= 15), JSON.stringify(P0.catInfo));
    const D = require('../dr')({ io: { to: () => ({ emit() {} }) }, rand: (a, b) => a + Math.random() * (b - a) });
    const ok = new Set(D.BASE.filter(w => w[2] === 'job' || w[2] === 'verb').map(w => w[1]));
    const a = await phone('dr', s.pin, '학생');
    h.emit('dr:bots', 2); await waitFor(h, 'dr:roster', (l) => l.length === 3);
    let opts = null; a.on('dr:pick', (d) => { opts = d.opts; });
    const pk = sub(h, (p) => p.sub === 'pick', 8000);
    assert.equal((await ask(h, 'dr:start', null)).ok, true); await pk; await sleep(100);
    assert.ok(opts.every(o => ok.has(o)), opts.join());
    h.emit('dr:stop'); await phaseOf(h, 'dr', (p) => p.phase === 'end', 3000);
    const L = await ask(h, 'league:get', null); // 멈춘 판은 기본 미반영이라 label 은 직접 확인
    assert.match(D.label({ cfg: { lang: 'en', src: 'base', cats: ['job', 'verb'] }, turnsDone: 2 }), /영어 · 2턴 · 직업·동사/);
    h.emit('dr:reset'); await phaseOf(h, 'dr', (p) => p.phase === 'lobby', 3000);
    h.emit('dr:config', { cats: D.BASE.map(w => w[2]).filter((v, i, x) => x.indexOf(v) === i) });
    const P1 = await phaseOf(h, 'dr', (p) => p.phase === 'lobby' && p.cfg.cats.length === 0, 3000);
    assert.deepEqual(P1.cfg.cats, []); assert.ok(L);
    assert.ok(D.BASE.length >= 150 && new Set(D.BASE.map(w => w[2] + w[1])).size === D.BASE.length);
  } },
];
