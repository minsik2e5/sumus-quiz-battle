// 선부동 게임 둘의 첫 판 튜토리얼(town-tut.js)과 소리(town-snd.js): 화면의 설명·단계 표가 서버와 맞물려 끝까지 이어지는지, 부르는 소리가 모두 진짜로 나는지
const fs = require('fs'), path = require('path'), os = require('os'), { assert, ask, waitFor, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');
const PUB = path.join(__dirname, '../public'), read = (f) => fs.readFileSync(path.join(PUB, f), 'utf8'), SRC = read('town-tut.js'), cut = SRC.slice(SRC.indexOf('const STEP = {'), SRC.indexOf('const YAY =')), { STEP, BOOK } = new Function(cut + ';return { STEP, BOOK };')();
const plain = (h) => h.replace(/<[^>]+>/g, ''), KINDS = Object.keys(BOOK).filter(k => fs.existsSync(path.join(__dirname, '..', k + '.js')));
async function room(kind, n, cfg) { const s = await createSession({ first: kind, [kind]: Object.assign({ rounds: 1, tut: 'on' }, cfg) }), h = await hostFor(s, kind), ps = []; for (let i = 0; i < n; i++) ps.push(await phone(kind, s.pin, '친구' + i, COLORS[i])); return { s, h, ps }; }

module.exports = [
  { name: '튜토리얼 글: 장면마다 그림이 있고, 단계마다 할 일·쉬운 말·칭찬이 있고, 글이 짧음', async fn() {
    for (const [k, C] of Object.entries(BOOK)) {
      assert.equal(C.show.length, 3); for (const [id, h, sub] of C.show) { assert.ok(fs.existsSync(path.join(PUB, 'img/tut', id + '.webp')), id + ' 그림 없음'); assert.ok(plain(h).length <= 24, '큰 글자가 김: ' + h); assert.ok(plain(sub).length <= 24); }
      for (const s of C.steps) { const q = STEP[s]; assert.ok(q, '단계 없음 ' + s); for (const f of ['n', 't', 's', 'h', 'ok']) assert.ok(q[f], s + '.' + f); assert.ok(plain(q.t).length <= 20 && plain(q.s).length <= 22 && plain(q.h).length <= 26, '안내가 김: ' + s); }
      for (const [r, q] of Object.entries(C.role)) { assert.equal(q.l.length, 3, k + ' ' + r); for (const l of q.l) assert.ok(plain(l).length <= 28, '역할 카드가 김: ' + l); } for (const l of Object.values(C.hint)) assert.ok(plain(l).length <= 34, '도움말이 김: ' + l);
    }
  } },
  ...KINDS.flatMap(kind => [
    { name: `${kind}: 보기 → 따라 하기 → 모두 해내면 진짜 판 (화면의 단계 표 = 서버 단계)`, timeout: 60000, async fn() {
      const steps = BOOK[kind].steps, { h, ps } = await room(kind, 3), first = phaseOf(h, kind, (p) => p.phase === 'play', 8000); assert.equal((await ask(h, kind + ':start')).ok, true); const p = await first;
      assert.equal(p.sub, 'tut'); assert.deepEqual(p.tut.steps, steps); assert.equal(p.tut.show, BOOK[kind].show.length); assert.equal(p.tut.n, 3); assert.equal(p.tut.done, 0);
      const act = (q, i) => q.emit(kind + ':a', { k: 't', i }), says = []; h.on(kind + ':e', (d) => { if (d.k === 'tut') says.push(d.id + d.i); }); act(ps[0], 1); await sleep(300); assert.equal(says.length, 0, '보기 중에는 안 받음');
      await sleep(Math.max(0, p.tut.tryIn - 300)); act(ps[0], 2); await sleep(200); assert.equal(says.length, 0, '단계를 건너뛸 수 없음');
      const real = phaseOf(h, kind, (q) => q.phase === 'play' && q.sub !== 'tut', 15000), over = phaseOf(h, kind, (q) => q.tut && q.tut.over, 12000), mid = phaseOf(h, kind, (q) => q.tut && q.tut.by[0] === 3 && !q.tut.over, 6000); for (const q of ps) act(q, 1); assert.equal((await mid).tut.done, 0);
      for (let i = 2; i <= steps.length; i++) { for (const q of ps) act(q, i); await sleep(120); } const o = await over; assert.equal(o.tut.done, 3); assert.deepEqual(o.tut.by, steps.map(() => 3)); assert.equal(says.length, steps.length * 3); const r = await real; assert.equal(r.round, 1); assert.equal(r.tut, null); assert.ok(r.left > 60000, '연습 시간이 판 시간을 먹지 않음');
    } },
    { name: `${kind}: 선생님이 건너뛰면 바로 진짜 판, 「처음만」이면 다음 게임에는 안 나옴`, timeout: 40000, async fn() {
      const { h } = await room(kind, 3, { tut: 'first' }), one = phaseOf(h, kind, (p) => p.phase === 'play', 8000); await ask(h, kind + ':start'); assert.equal((await one).sub, 'tut'); const real = phaseOf(h, kind, (p) => p.phase === 'play' && p.sub !== 'tut', 6000); h.emit(kind + ':h', { k: 'skip' }); await real;
      const lob = phaseOf(h, kind, (p) => p.phase === 'lobby', 4000); h.emit(kind + ':reset'); await lob; const two = phaseOf(h, kind, (p) => p.phase === 'play', 8000); await ask(h, kind + ':start'); assert.notEqual((await two).sub, 'tut');
    } },
  ]),
  { name: '도움말 편 나누기 · 빔 큰 글자의 토씨(이/가, 을/를)', async fn() {
    const { SIDE } = new Function(SRC.slice(SRC.indexOf('const SIDE = {'), SRC.indexOf('const YAY =')) + ';return { SIDE };')();
    for (const [k, w] of Object.entries(SIDE)) { for (const n of [...w.run, ...w.chase]) assert.ok(BOOK[k].hint[n], `${k}: 없는 도움말 ${n}`); assert.equal(w.run.filter(n => w.chase.includes(n)).length, 0, k + ': 두 편에 다 있음'); }
    const SHOW = read('town-show.js'), at = SHOW.indexOf('const josa ='), josa = new Function(SHOW.slice(at, SHOW.indexOf('\n', at)) + ';return josa;')();
    for (const [n, want] of [['민지', '가'], ['준', '이'], ['서연(봇)', '이'], ['하나 ⭐', '가'], ['Tom', '이'], ['Mia', '가'], ['7', '이'], ['2', '가']]) assert.equal(josa(n, '이', '가'), want, n);
  } },
  { name: '소리: 화면이 부르는 이름이 모두 있고, 만든 소리가 깨지지 않고, 크기가 고름', timeout: 60000, async fn() {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'snd-')), 'snd.mjs'); fs.copyFileSync(path.join(PUB, 'town-snd.js'), tmp); const { bake, lufs, SONGS, FX, CUE, COMMON, ONLY } = await import(tmp), SHOW = read('town-show.js'), zi = SHOW.indexOf('  zt(K, H) {'), ci = SHOW.indexOf('  cr(K, H) {'), ce = SHOW.indexOf('/** 선생님 화면. 공용 틀'), pick = (t) => [...t.matchAll(/\bsnd\('(\w+)'/g)].map(m => m[1]), inShow = (k) => pick(k === 'zt' ? SHOW.slice(zi, ci) : SHOW.slice(ci, ce)).concat(pick(SHOW.slice(0, zi) + SHOW.slice(ce))), names = (f) => (fs.existsSync(path.join(PUB, f)) ? [...read(f).matchAll(/\bsnd\('(\w+)'/g)].map(m => m[1]) : []);
    for (const kind of Object.keys(BOOK)) { const have = new Set([...COMMON, ...ONLY[kind], 'left']), sc = SRC.slice(SRC.indexOf(kind + '1: {', SRC.indexOf('const SCENE')), kind === 'zt' ? SRC.indexOf('cr1: {', SRC.indexOf('const SCENE')) : SRC.indexOf('/** 빔 화면')), use = new Set([...names('town-host.js'), ...inShow(kind), ...names('town-play.js'), ...names(kind + '-host.js'), ...names(kind + '-play.js'), ...[...sc.matchAll(/snd\('(\w+)'/g)].map(m => m[1])]);
      for (const n of use) { const L = CUE[kind][n]; if (L) for (const [k] of L) assert.ok(k === 'groan*' || (FX[k] && have.has(k)), `${kind} ${n} → ${k}`); else assert.ok(have.has(n), `${kind}: 소리 없음 '${n}'`); } }
    for (const k of [...Object.keys(FX), ...Object.keys(SONGS)]) { const { L, R } = bake(k); let pk = 0; for (const x of R ? [L, R] : [L]) for (const v of x) { assert.ok(v >= -1 && v <= 1, k + ' 깨짐'); pk = Math.max(pk, Math.abs(v)); } assert.ok(pk > .05, k + ' 조용함'); if (SONGS[k]) { assert.ok(Math.abs(lufs(L, R) + 15.5) < .6, k + ' 크기'); assert.ok(R && L.length > 20 * 32000); } }
  } },
];
