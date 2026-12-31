// 전후 영상 시안 찍기: 진짜 전투 화면(public/modules/arena.js)을 가짜 서버로 열고, 시계를 손으로 넘기며(가상 시계) 60fps로 한 장씩 찍는다.
//   같은 규칙 · 같은 씨앗 · 같은 조작이라 전/후가 틱 하나까지 같은 싸움이다. 운영 서버에는 연결하지 않는다.
// 사용: node record.mjs --root <저장소> --out <폴더> --scenes a,b [--fps 60] [--stills 0.5,1.2] [--floor <그림 72 폴더>] [--dsf 2]
import http from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SCENES, ORDER, OFF } from './scenes.mjs';
const require = createRequire(import.meta.url);
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const root = resolve(arg('root', '.')), pub = resolve(root, 'public'), out = resolve(arg('out', 'frames')), FPS = Number(arg('fps', 60)), DSF = Number(arg('dsf', 2)), floorDir = arg('floor', '');
const stills = arg('stills', '') ? arg('stills', '').split(',').map(Number) : null;
const { fighter } = await import(pathToFileURL(resolve(pub, 'modules/arena-rules.js')).href);
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };
let scene = null;
const brief = (key, s2) => { const f = fighter({ key, form: 3, level: 20, s2 }); return { key, form: 3, level: 20, s2, hp: f.hp, atk: f.atk, el: f.el, shape: f.shape, rank: f.rank, skill: f.skill, ult: f.ult }; };
const page = () => { const pets = scene.me.map((key, i) => ({ key, form: 3, level: 20 - i, active: i === 0 })); return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="/app.bundle.css"></head><body><div id="app"></div><script type="module">
window.__demo = { init: ${scene.init}, off: ${OFF}, in: ${JSON.stringify(scene.in.map(([t, ...x]) => [t + OFF, ...x]))}, foeIn: ${JSON.stringify(scene.foeIn.map(([t, ...x]) => [t + OFF, ...x]))}, at: (s, x, y) => { s.x = x; s.y = y; } };
const { openArena } = await import('/modules/arena.js');
openArena({ data: { profile: { id: 'me', display_name: '나', role: 'student' }, stats: { pets: ${JSON.stringify(pets)}, points_balance: 100 }, rewards: {} }, screen: 'arena' }, () => {});
const go = setInterval(() => { const b = document.querySelector('[data-ar="start"]'); if (b) { clearInterval(go); b.click(); } }, 200);
</script></body></html>`; };
// 장면 놓기: createArena를 감싸 시작 상태를 놓고 두 쪽 조작을 미리 넣는다(규칙 코드는 그대로).
const DEMO = `
export function createArena(o) { const D = globalThis.__demo; if (!D) return createArena0(o); const sim = createArena0({ ...o, foeHuman: true }); globalThis.at = D.at; D.init(sim.S); const st = sim.step, S = sim.S; // 공격 · 스킬은 그 순간 상대 쪽으로 조준
  const feed = (list, a, b, push) => { for (const x of list) if (x[0] === S.t) push(x[1] >= 10 && x[1] !== 13 && x.length < 3 ? [S.t, x[1], aimCode(b.x - a.x, b.y - a.y)] : x); };
  sim.step = () => { if (S.t === D.off) D.init(S); feed(D.in, S.me, S.foe, sim.push); feed(D.foeIn, S.foe, S.me, sim.pushFoe); return st(); }; globalThis.__sim = sim; return sim; }`;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), json = b => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(b)); };
  if (url.pathname === '/arena.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page()); }
  if (url.pathname === '/api/games/arena/start') return json({ id: 'mock', seed: 777, foe_level: 1, me: scene.me.map(k => brief(k, scene.s2)), foe: { name: '친구', bot: false, team: scene.foe.map(k => brief(k, 0)) }, team: scene.me, left: 5, tickets: 3, coin_play: true, wins: 0, streak: 0, best_streak: 0, deco: { bg: scene.floor } });
  if (url.pathname === '/api/games/arena/finish') return json({ winner: 'me', paid: false, reason: 'short' });
  if (url.pathname.startsWith('/api/')) return json({});
  try {
    let body, file = resolve(pub, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(pub)) throw Error('bad');
    const fl = floorDir && /\/floor-(\w+)\.webp$/.exec(url.pathname);
    if (fl && !existsSync(file)) file = resolve(floorDir, `floor-${scene.floor}.webp`);
    body = await readFile(file);
    if (url.pathname.endsWith('/arena-rules.js')) body = body.toString().replace('export function createArena(', 'function createArena0(') + DEMO;
    if (url.pathname.endsWith('/arena-stage.js')) body = body.toString().replace('whenImg(art.img.src, () =>', 'whenImg(`/assets/arena/floor-${floorKey}.webp`, () =>'); // 전(지금) 코드: 바닥 그림이 늦게 오면 되부르기가 끝나지 않는 것만 막는다
    if (url.pathname.endsWith('/arena-art.js') && floorDir) body = body.toString() + "\nfor (const k of ['plaza','forest','night','sky','glacier','volcano','galaxy']) ARENA_ART.add('floor-' + k);";
    if (fl) body = await readFile(resolve(floorDir && existsSync(resolve(floorDir, `floor-${scene.floor}.webp`)) ? floorDir : resolve(pub, 'assets/arena'), `floor-${scene.floor}.webp`));
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const CLOCK = () => {
  const V = window.__V = { t: 0, raf: new Map(), tm: new Map(), n: 1, an: new WeakMap() }, real = { st: window.setTimeout.bind(window), raf: window.requestAnimationFrame.bind(window) };
  performance.now = () => V.t; const base = 1.8e12; Date.now = () => base + V.t;
  let seed = 11; Math.random = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 16777216; };
  V.reseed = () => { seed = 11; };
  window.requestAnimationFrame = f => { const id = V.n++; V.raf.set(id, f); return id; }; window.cancelAnimationFrame = id => V.raf.delete(id);
  window.setTimeout = (f, ms = 0, ...a) => { const id = V.n++; V.tm.set(id, { at: V.t + Math.max(0, ms), f: () => typeof f === 'function' && f(...a) }); return id; };
  window.setInterval = (f, ms, ...a) => { const id = V.n++; V.tm.set(id, { at: V.t + ms, every: Math.max(1, ms), f: () => f(...a) }); return id; };
  window.clearTimeout = window.clearInterval = id => V.tm.delete(id);
  window.matchMedia = (m => q => /reduced-motion/.test(q) ? { matches: false, addEventListener() {}, addListener() {} } : m.call(window, q))(window.matchMedia);
  V.step = async (ms, wait = 0) => {
    V.t += ms;
    for (let g = 0; g < 50; g++) { const due = [...V.tm].filter(([, x]) => x.at <= V.t).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; const [id, x] = due; if (x.every) x.at += x.every; else V.tm.delete(id); try { x.f(); } catch (e) { console.error(e); } }
    const q = [...V.raf.values()]; V.raf.clear(); for (const f of q) try { f(V.t); } catch (e) { console.error(e); }
    await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    for (const a of document.getAnimations()) { let s = V.an.get(a); if (s == null) { a.pause(); V.an.set(a, s = V.t); } const end = a.effect?.getComputedTiming?.().endTime ?? Infinity, c = V.t - s; try { if (c >= end) a.finish(); else a.currentTime = c; } catch {} }
    if (wait) await new Promise(r => real.st(r, wait));
  };
};
const pw = ['playwright', '/opt/node-tools/node_modules/playwright'].map(n => { try { return require(n); } catch { return null; } }).find(Boolean);
const browser = await pw.chromium.launch();
for (const name of (arg('scenes', '') || ORDER.join(',')).split(',')) {
  scene = SCENES[name]; const dir = resolve(out, name); await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true }), me = await ctx.newPage();
  me.on('pageerror', e => console.error(`[${name}]`, e.message)); me.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.error(`[${name}]`, m.text()));
  await me.addInitScript(CLOCK); await me.addInitScript(() => { window.__arenaTierFix = 3; });
  const cdp = await ctx.newCDPSession(me);
  await me.goto(`http://127.0.0.1:${server.address().port}/arena.html`);
  // 준비(대기실 → VS → 카운트다운)는 찍지 않고 넘긴다. 그림이 다 올 때까지 진짜 시간도 조금씩 준다.
  const tick = () => me.evaluate(() => (window.__sim ? window.__sim.S.t : -1));
  for (let i = 0; i < 150 && await me.evaluate(() => !document.getElementById('ar-pad')); i++) await me.evaluate(async () => { for (let k = 0; k < 6; k++) await window.__V.step(33, 4); });
  if (await tick() < 0) throw Error('전투가 시작되지 않았어요');
  while (await tick() < (OFF + scene.from)) await me.evaluate(async f => { for (let k = 0; k < 6 && window.__sim.S.t < f; k++) await window.__V.step(1000 / 60, 6); }, (OFF + scene.from));
  await me.evaluate(() => window.__V.reseed());
  const total = Math.round(((scene.to - scene.from) * 50 + (scene.tail || 0)) / 1000 * FPS);
  let over = 0;
  for (let i = 0; i < total; i++) {
    await me.evaluate(ms => window.__V.step(ms), 1000 / FPS);
    if (stills && !stills.some(s => Math.round(s * FPS) === i)) continue;
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, clip: { x: 0, y: 0, width: 390, height: 844, scale: DSF } });
    await writeFile(resolve(dir, stills ? `${(i / FPS).toFixed(2)}.jpg` : `${String(i).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
  }
  console.log(name, total, 'frames', await me.evaluate(() => JSON.stringify({ t: window.__sim.S.t, over: window.__sim.S.over, hp: window.__sim.S.foe.team.map(f => Math.round(f.cur)), stage: window.__arenaStage?.count?.() })));
  await ctx.close();
}
await browser.close(); server.close(); process.exit(0);
