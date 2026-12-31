// 선부동 게임 폰의 화면 방향(town-view.js): 눕혔을 때 손가락 자리·모양 글 뒤집기. 셈만 확인하고, 화면은 브라우저로 따로 봄
const fs = require('fs'), path = require('path'), os = require('os'), { assert } = require('./lib'), PUB = path.join(__dirname, '../public'), read = (f) => fs.readFileSync(path.join(PUB, f), 'utf8');
let mod = null; const load = async () => mod || (mod = await import((() => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'view-')), 'view.mjs'); fs.copyFileSync(path.join(PUB, 'town-view.js'), f); return require('url').pathToFileURL(f).href; })()));
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} ≠ ${b}`);

module.exports = [
  { name: '눕히기: 고른 방향과 폰을 든 방향이 다를 때만', async fn() {
    const { turnFor } = await load(); for (const m of ['auto', 'land', 'port']) assert.equal(turnFor(m, 390, 844), m === 'land' ? 90 : 0, m); assert.equal(turnFor('auto', 844, 390), 0); assert.equal(turnFor('land', 844, 390), 0);
    assert.equal(turnFor('port', 844, 390, 90), -90); assert.equal(turnFor('port', 844, 390, 270), 90); assert.equal(turnFor('port', 844, 390, -90), 90); assert.equal(turnFor('port', 844, 390), -90);
  } },
  { name: '좌표: 유리판 ↔ 눕힌 화면이 CSS 가 돌린 것과 같고, 갔다 오면 제자리', async fn() {
    const { toView, toGlass, boxView } = await load();
    for (const [turn, w, h] of [[0, 390, 844], [90, 390, 844], [-90, 844, 390]]) {
      // 브라우저가 하는 셈: translate 뒤 rotate (원점 0 0)
      const a = turn * Math.PI / 180, css = (u, v) => ({ x: (turn === 90 ? w : 0) + u * Math.cos(a) - v * Math.sin(a), y: (turn === -90 ? h : 0) + u * Math.sin(a) + v * Math.cos(a) }), W = turn ? h : w, H = turn ? w : h;
      for (const [u, v] of [[0, 0], [W, H], [W * .2, H * .7], [W - 30, 12]]) { const g = toGlass(u, v, turn, w, h), c = css(u, v), b = toView(g.x, g.y, turn, w, h); near(g.x, c.x, turn + ' x'); near(g.y, c.y, turn + ' y'); near(b.x, u, turn + ' 되돌림 x'); near(b.y, v, turn + ' 되돌림 y'); assert.ok(g.x >= 0 && g.x <= w && g.y >= 0 && g.y <= h, '유리판 밖'); }
      const p = toGlass(40, 60, turn, w, h), q = toGlass(140, 90, turn, w, h), r = boxView({ left: Math.min(p.x, q.x), right: Math.max(p.x, q.x), top: Math.min(p.y, q.y), bottom: Math.max(p.y, q.y) }, turn, w, h); near(r.left, 40, '네모'); near(r.top, 60, '네모'); near(r.width, 100, '네모'); near(r.height, 30, '네모'); near(r.right, 140, '네모');
    }
  } },
  { name: '끄는 쪽: 눕혀도 눈에 보이는 위·오른쪽으로 끌면 위·오른쪽', async fn() {
    const { toView } = await load(), d = (dx, dy, t) => { const a = toView(100, 200, t, 390, 844), b = toView(100 + dx, 200 + dy, t, 390, 844); return [b.x - a.x, b.y - a.y]; };
    assert.deepEqual(d(0, 50, 90), [50, 0]); assert.deepEqual(d(50, 0, 90), [0, -50]);   // 오른쪽으로 눕힘: 유리판 아래쪽 = 화면 오른쪽, 유리판 오른쪽 = 화면 위
    assert.deepEqual(d(0, -50, -90), [50, 0]); assert.deepEqual(d(-50, 0, -90), [0, -50]); assert.deepEqual(d(50, -20, 0), [50, -20]);
  } },
  { name: '모양 글 뒤집기: 너비·높이·노치 자리·@media, 안 눕히면 그대로', async fn() {
    const { flip, flipMedia, scale } = await load(), s = 'width: min(94vw, 40dvh); --u: min(1vw, .56vh); inset: 0 0 200vmax; background: url(/a/5vw.png)';
    assert.equal(flip(s, 0), s); assert.equal(flip('width: min(94vw, 40dvh); --u: min(1vw, .56vh); right: 200vmax', 90), 'width: min(94vh, 40dvw); --u: min(1vh, .56vw); right: 200vmax');
    const e = (a) => `env(safe-area-inset-${a})`; assert.equal(flip(['top', 'right', 'bottom', 'left'].map(e).join(), 90), ['right', 'bottom', 'left', 'top'].map(e).join()); assert.equal(flip(['top', 'right', 'bottom', 'left'].map(e).join(), -90), ['left', 'top', 'right', 'bottom'].map(e).join());
    assert.equal(flipMedia('(orientation: landscape) and (max-height: 520px)', 90), '(orientation: portrait) and (max-width: 520px)'); assert.equal(flipMedia('(prefers-reduced-motion: reduce)', 90), '(prefers-reduced-motion: reduce)'); assert.equal(flipMedia('(max-width: 359px)', 0), '(max-width: 359px)');
    for (const [w, h] of [[360, 740], [390, 844], [430, 932], [740, 360], [844, 390], [568, 320], [320, 568], [1024, 768]]) { const k = scale(w, h); assert.ok(k >= .9 && k <= 1.5, `${w}x${h} ${k}`); assert.ok((w > h ? 102 : 88) * k >= 88, '단추가 작음'); }
  } },
  { name: '화면 가운데는 한 번에 하나: 큰 글자가 뜨면 알림이 비켰다가 다시 나오고, 설정 카드를 열면 「느려요」 질문이 닫힘', async fn() {
    const P = read('town-play.js'), a = P.indexOf('  const big = ()'), b = P.indexOf('\n  }\n', P.indexOf('function toast(')) + 4, ph = { phase: 'play' }; assert.ok(a > 0 && b > a, 'toast 를 못 찾음'); const wait = (ms) => new Promise(ok => setTimeout(ok, ms));
    const el = (...c) => { const s = new Set(c); return { innerHTML: '', play: 'finished', classList: { add: (k) => s.add(k), remove: (k) => s.delete(k), contains: (k) => s.has(k) }, getAnimations() { return [{ playState: this.play }]; } }; }, fx = el('pop'), t = el('hidden'), on = () => !t.classList.contains('hidden'), card = { open: false };
    const toast = new Function('$', 'SET', 'tut', 'P', P.slice(a, b) + '; return toast;')((q) => (q === '#pkFx' ? fx : t), card, { on: false }, () => ph); toast('해독제', 300); await wait(60); assert.ok(on(), '알림이 안 뜸'); assert.equal(t.innerHTML, '해독제');
    fx.play = 'running'; await wait(130); assert.ok(!on(), '큰 글자가 떴는데 알림이 안 비킴'); fx.play = 'finished'; await wait(130); assert.ok(on(), '알림이 다시 안 나옴'); await wait(1500); assert.ok(!on(), '알림이 안 없어짐');
    toast('같은 때', 300); fx.play = 'running'; await wait(60); assert.ok(!on(), '뒤이어 뜬 큰 글자와 겹침'); fx.play = 'finished'; await wait(130); card.open = true; await wait(130); assert.ok(!on(), '설정 카드 뒤에 알림이 남음'); card.open = false; await wait(130); assert.ok(on(), '카드를 닫아도 알림이 안 나옴'); ph.phase = 'break'; await wait(130); assert.ok(!on(), '판 결과 카드와 알림이 겹침'); ph.phase = 'play';
    assert.match(P, /opened: \(\) => \$\('#slow'\)\.classList\.add\('hidden'\)/); assert.match(P, /!asked && !\(SET && SET\.open\)/); assert.match(read('town-tut.js'), /const busy = .*K\.busy/);
  } },
  { name: '폰 화면: 좌표를 town-view.js 밖에서 바로 안 쓰고, 그래픽 고른 값이 폰 시험 결과(sumus-3d)를 안 덮어쓰고, 지도 자료 줄이 있음', async fn() {
    const P = read('town-play.js'), T = read('town-tut.js'), css = read('town.css'); assert.ok(!/client[XY]|getBoundingClientRect|innerWidth|innerHeight/.test(P), 'town-play.js 가 유리판 좌표를 바로 씀'); assert.ok(!/client[XY]|getBoundingClientRect|innerWidth/.test(T.slice(T.indexOf('export function tutPlay'))), 'town-tut.js 폰 쪽');
    for (const f of ['town-play.js', 'town-view.js', 'town-host.js']) assert.ok(!/(setItem|save)\('sumus-3d'/.test(read(f)), f); assert.match(P, /지도 자료 © OpenStreetMap 기여자/); assert.match(read('town-host.js'), /지도 자료 © OpenStreetMap 기여자/);
    for (const m of css.slice(0, css.indexOf('/* ── 빔')).matchAll(/font(?:-size)?:(?:[\w ]*?)(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 15, '15px 아래 글자 ' + m[0]);
  } },
];
