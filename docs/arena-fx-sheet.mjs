// V13.283 전투 연출 연속 사진: 공격 · 움직임 하나를 시간 순서로 찍어 한 장에 붙인다(바꾸기 전 · 뒤를 눈으로 비교).
//   진짜 무대(arena-stage.js)와 진짜 사건 연결(arena.js onEvent)을 가짜 시계로 돌린다. 서버 · 규칙은 돌지 않는다.
// 사용: npm run build:assets 뒤에 node docs/arena-fx-sheet.mjs --out 폴더 [--only run,claw,ult-flame] [--tier 3] [--root 다른 작업 폴더]
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = resolve(arg('root', here)), OUT = resolve(arg('out', '.')), ONLY = arg('only', ''), TIER = Number(arg('tier', 3));
const { chromium } = require('playwright');
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.html': 'text/html' };
const PAGE = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/app.bundle.css"><style>body{margin:0;background:#223}.ar-field{position:absolute!important;inset:0!important;height:560px!important;border-radius:0!important}</style>
<div id="ar-app" class="ar-app"><div class="ar-stage" id="ar-stage"></div><div class="ar-main"><div class="ar-play cam"><div class="ar-field yb-arena cv cam" id="ar-field"><div class="ar-world" id="ar-world"><canvas class="ar-ground" id="ar-ground"></canvas><div class="ar-ring"></div></div><canvas class="ar-cv" id="ar-cv"></canvas></div></div></div></div>`;
const server = http.createServer(async (q, r) => {
  const p = q.url.split('?')[0];
  if (p === '/sheet') { r.setHeader('content-type', 'text/html'); return r.end(PAGE); }
  try { const b = await readFile(ROOT + '/public' + p); r.setHeader('content-type', TYPE[extname(p)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
});
await new Promise(ok => server.listen(0, ok));
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 390, height: 560 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.error('[pageerror]', e.message));
await page.addInitScript(t => { window.__arenaTierFix = t; let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.requestAnimationFrame = () => 0; }, TIER);
await page.goto(`http://127.0.0.1:${server.address().port}/sheet`);
const names = await page.evaluate(async only => {
  const [mod, rules, art, fx] = await Promise.all(['arena-stage', 'arena-rules', 'arena-art', 'battle-fx'].map(m => import(`/modules/${m}.js`)));
  const pets = await import('/modules/pets.js').catch(() => ({}));
  const src = await (await fetch('/modules/arena.js')).text();
  const a = src.indexOf('function onEvent('), b = src.indexOf('function pop(text, x, y'), pick = (s, e) => { const i = src.indexOf(s); return src.slice(i, src.indexOf(e, i) + e.length); };
  const V = { t: 0, q: [] }, noop = () => {};
  const side = (who, x, y, el) => ({ who, x, y, fx: who === 'me' ? 1 : -1, fy: 0, idx: 0, gauge: 0, enter: 0, stun: 0, slow: 0, boost: 0, shield: 0, poison: 0, inv: 0, dash: 0, chan: 0, bubble: 0, burn: 0, root: 0, slide: 0, power2: 0, combo: 0, out: -1, cnx: 1, cny: 0, team: [{ cur: 70, hp: 100, el }] });
  const R = { cur: null, prev: null, multi: false, names: {}, numN: 0, teams: { me: [{ el: 'star' }], foe: [{ el: 'flame' }] }, forms: { me: [1], foe: [1] }, playing: true, lite: false };
  const field = document.getElementById('ar-field'), scene = { slots: ['me', 'foe'], face: false, ally: () => false, coneRange: 30, aim: null };
  const st = mod.createStage(field, { scene: () => { scene.cur = R.cur; scene.prev = R.prev; return scene; }, floor: () => 'plaza', reduced: () => false, lite: () => false });
  R.stage = st;
  const env = { R, ...rules, ...fx, ...art, pal: el => fx.ELEMENTS[el] || fx.ELEMENTS.star, $: () => null, app: () => null, geo: () => st.world(), px: (x, y) => { const g = st.world(); return { x: x / 100 * g.w, y: y / 100 * g.h }; },
    later: (f, ms) => V.q.push([V.t + (ms || 0), f]), requestAnimationFrame: f => V.q.push([V.t + 1, f]), sfx: noop, buzz: noop, arenaSound: noop, arenaHitSound: noop, reduced: () => false, isAlly: () => false, elOf: w => R.teams[w][0].el, banner: noop, faintText: () => '', drawHud: noop, drawMon: noop, petName: () => '', petImg: () => '', SLOTS: () => ['me', 'foe'], METEOR_HIT: 0, STATUS_POP: new Set(), HITSTOP: { atk: 30, skill: 70, skill2: 70, ult: 130 } };
  const artCode = [/const ART = \{[\s\S]*?\};/, /const artName = .*/].map(r => (src.match(r) || [''])[0]).join('\n');
  const run = new Function('env', `with (env) { ${artCode}\n${src.slice(a, b)}\nfunction pop(text, x, y, cls = '') { stage()?.pop(text, px(x, y), cls); }\nfunction faintFx(e) { stage()?.faint(e.who, { x: e.x, y: e.y }); }\n return onEvent; }`)(env);
  const ev = e => run(e, true);
  const pick0 = 'gumiho-2.webp', pick1 = 'phoenix-2.webp';
  st.setPet('me', { key: 'a', form: 1, src: '/assets/pets/' + (pick0), team: 'me', name: '나' });
  st.setPet('foe', { key: 'b', form: 1, src: '/assets/pets/' + (pick1), team: 'foe', name: '친구' });
  st.preload([...art.ARENA_ART].filter(n => /^fx-/.test(n)));
  const step = ms => { const n = Math.round(ms / 16); for (let i = 0; i < n; i++) { V.t += 16; for (const x of V.q.filter(x => x[0] <= V.t)) { V.q.splice(V.q.indexOf(x), 1); x[1](); } R.tick?.(V.t - R.t0); st.render(V.t, 1); } };
  const EL = ['flame', 'ice', 'water', 'leaf', 'earth', 'wind', 'toxic', 'star'], S = {};
  const pose = (mx = 38, my = 56, fx2 = 64, fy = 44, el = 'star') => { R.cur = { me: side('me', mx, my, el), foe: side('foe', fx2, fy, 'flame'), shots: [], zones: [], quakes: [], mines: [], lines: [], minions: [] }; R.prev = R.cur; };
  const dir = (() => { const d = Math.hypot(26, -12); return { nx: 26 / d, ny: -12 / d }; })();
  const dmg = (el, kind, o = {}) => ev({ e: 'dmg', who: 'foe', by: 'me', x: 64, y: 44, dmg: kind === 'atk' ? 18 : 86, kind, el, m: 1, crit: false, combo: 0, ...o });
  S.run = [[80, 180, 280, 380, 480, 580], () => { pose(34, 60); R.tick = t => { R.cur.me.x = 34 + t * .04; R.cur.me.y = 60 - t * .008; R.cur.foe.x = 64 - Math.sin(t / 300) * 10; }; }];
  S.dash = [[40, 100, 160, 240, 340, 500], () => { pose(34, 60); ev({ e: 'dodge', who: 'me', x: 34, y: 60 }); R.tick = t => { const k = Math.min(1, t / 220); R.cur.me.x = 34 + 24 * k; R.cur.me.dash = k < 1 ? 3 : 0; R.cur.me.inv = k < 1 ? 3 : 0; }; }];
  S.claw = [[30, 80, 130, 190, 280, 400], () => { pose(50, 50, 64, 44); ev({ e: 'atk', who: 'me', x: 50, y: 50, nx: .92, ny: -.39, el: 'leaf', shape: 'claw' }); env.later(() => dmg('leaf', 'atk'), 60); }];
  for (const el of EL) S[`shot-${el}`] = [[60, 150, 250, 340, 420, 540], () => { pose(38, 56, 64, 44, el); ev({ e: 'atk', who: 'me', x: 38, y: 56, ...dir, el, shape: 'orb' }); let hit = false; R.tick = t => { const k = t / 330; R.cur.shots = k < 1 ? [{ x: 38 + 26 * k, y: 56 - 12 * k, vx: dir.nx * 3, vy: dir.ny * 3, r: 3, el, from: 'me', kind: 'skill' }] : []; if (k >= 1 && !hit) { hit = true; ev({ e: 'pop', x: 64, y: 44, el, kind: 'skill' }); dmg(el, 'skill'); } }; }];
  for (const [id, el] of [['jet', 'water'], ['vine', 'leaf'], ['chain', 'star']]) S[id] = [[30, 90, 170, 270, 380, 520], () => { pose(38, 56, 64, 44, el); ev({ e: 'stream', who: 'me', id, x: 38, y: 56, ...dir, len: 46, w: 4, el, hit: true, tx: 64, ty: 44 }); dmg(el, 'skill2'); }];
  S.meteor = [[150, 420, 640, 720, 860, 1100], () => { pose(); ev({ e: 'skill2', who: 'me', id: 'meteor', x: 38, y: 56, tx: 64, ty: 44, ...dir, el: 'flame', warn: 13 }); env.later(() => { ev({ e: 'boom', id: 'meteor', x: 64, y: 44, r: 13, el: 'flame' }); dmg('flame', 'skill2'); }, 660); }];
  S.quake = [[40, 110, 200, 320, 480, 700], () => { pose(52, 52); ev({ e: 'boom', x: 52, y: 52, r: 16, el: 'earth', kind: 'skill' }); dmg('earth', 'skill'); }];
  S.crit = [[30, 90, 170, 270, 400, 600], () => { pose(); ev({ e: 'pop', x: 64, y: 44, el: 'star', kind: 'skill' }); dmg('star', 'skill', { crit: true, m: 1.3 }); }];
  for (const el of EL) S[`ult-${el}`] = [[60, 180, 320, 520, 760, 1050], () => { pose(38, 56, 64, 44, el); ev({ e: 'ult', who: 'me', x: 38, y: 56, tx: 64, ty: 44, ...dir, el, hit: true }); dmg(el, 'ult', { m: 1.3 }); }];
  S['ult2-ring'] = [[60, 180, 320, 520, 760, 950], () => { pose(50, 52, 64, 44, 'ice'); ev({ e: 'ult', u2: 'ring', who: 'me', x: 50, y: 52, tx: 64, ty: 44, r: 30, el: 'ice', hit: true }); dmg('ice', 'ult'); }];
  S['ult2-line'] = [[60, 180, 320, 520, 760, 950], () => { pose(30, 60, 64, 44, 'wind'); ev({ e: 'ult', u2: 'line', who: 'me', x: 30, y: 60, tx: 64, ty: 44, ...dir, len: 70, w: 7, el: 'wind', hit: true }); dmg('wind', 'ult'); }];
  S.faint = [[60, 200, 400, 600, 850, 1100], () => { pose(); ev({ e: 'faint', who: 'foe', x: 64, y: 44, idx: 0 }); R.cur.foe.out = 1; }];
  S.entry = [[60, 160, 280, 420, 600, 900], () => { pose(); st.entry('me'); st.entry('foe'); }];
  window.__go = name => { R.tick = null; V.q.length = 0; st.clear(); st.floor?.(); st.resize(); pose(); step(400); R.t0 = V.t; S[name][1](); return S[name][0]; };
  window.__step = step; pose(); await new Promise(r => setTimeout(r, 900)); step(200);
  return Object.keys(S).filter(n => !only || only.split(',').some(o => n === o || n.startsWith(o + '-')));
}, ONLY).catch(e => { console.error(e); process.exit(1); });
for (const n of names) {
  const times = await page.evaluate(k => window.__go(k), n), shots = []; let t = 0;
  for (const x of times) { await page.evaluate(ms => window.__step(ms), x - t); t = x; shots.push((await page.screenshot({ clip: { x: 0, y: 110, width: 390, height: 330 } })).toString('base64')); }
  const p2 = await browser.newPage({ viewport: { width: 1200, height: 172 } });
  await p2.setContent(`<body style="margin:0;background:#fff;display:flex;gap:4px;font:700 13px sans-serif">${shots.map((s, i) => `<div style="position:relative"><img width="196" src="data:image/png;base64,${s}"><b style="position:absolute;left:3px;top:3px;background:#000a;color:#fff;padding:1px 4px">${i ? '' : n + ' '}${times[i]}ms</b></div>`).join('')}`);
  await p2.screenshot({ path: `${OUT}/${n}.png` }); await p2.close();
}
console.log(names.join(' ')); await browser.close(); server.close();
