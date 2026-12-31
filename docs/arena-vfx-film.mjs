// V13.287 펫 아레나 스킬 영상: 진짜 아레나 화면(HUD · 버튼 · 규칙 · 무대)을 가짜 시계로 한 장씩 돌려 끊김 없는 영상 · 연속 사진을 만든다(바꾸기 전 · 뒤 비교용, 서버 없음).
//   서버 대신 이 도구가 판을 만들고, 상대는 가만히 서 있다. 내 펫의 쿨타임 · 게이지만 도구가 채운다. 앱 파일은 바꾸지 않는다(내보낼 때 R을 볼 수 있는 한 줄만 덧붙임).
// 사용: npm run build:assets 뒤에
//   node docs/arena-vfx-film.mjs --el flame|water|star|leaf|ice|toxic|earth|wind --out 폴더 [--root 다른 작업 폴더] [--fps 30] [--scale 2] [--at 0.3,1.2,...(초, 이 순간만 사진)] [--tier 3] [--floor volcano(맵 바닥)] [--acts atk,skill,skill2a,skill2b,ult,win(이기는 장면)] [--px (칠한 넓이 · 새 캔버스 세기)]
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = resolve(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = resolve(arg('root', here)), PUB = resolve(ROOT, 'public'), OUT = resolve(arg('out', '.')), EL = arg('el', 'flame'), FPS = Number(arg('fps', 30)), SCALE = Number(arg('scale', 2)), AT = arg('at', '').split(',').filter(Boolean).map(Number), PXON = process.argv.includes('--px'), FLOOR = arg('floor', '');
const { chromium } = require('playwright');
const { fighter } = await import(pathToFileURL(resolve(PUB, 'modules/arena-rules.js')).href);
const MINE = { flame: 'dragon', water: 'cheongryong', star: 'robot', leaf: 'monkey', ice: 'polarbear', toxic: 'stego', earth: 'hippo', wind: 'pony' }, FOE = { flame: 'bear', water: 'hamster' };
const S2 = [0, 1], BOTH = !['water', 'star'].includes(EL); // 두 번째 스킬이 둘 다 보여 줄 만한 속성
const ACTS = arg('acts', BOTH ? 'atk,skill,skill2a,skill2b,ult' : 'atk,skill,skill2a,ult').split(',');
const LEN = { atk: 1.5, skill: 1.7, skill2a: 1.9, skill2b: 2.2, ult: 3.3, win: 3.6 };
const brief = (key, s2) => { const f = fighter({ key, form: 3, level: 20, s2 }); return { key, form: 3, level: 20, s2, hp: f.hp, atk: f.atk, el: f.el, shape: f.shape, rank: f.rank, skill: f.skill, ult: f.ult }; };
const second = ACTS.includes('skill2b') && !ACTS.includes('skill2a') ? 1 : 0;
const MATCH = { id: 'film', seed: 12345, foe_level: 1, me: [brief(MINE[EL], S2[second] ?? 0), brief(MINE[EL], 1)], foe: { name: '친구', bot: false, team: [brief((FOE[EL] || 'bear'), 0)] }, team: [MINE[EL]], left: 5, tickets: 3, coin_play: true, wins: 0, streak: 0, best_streak: 0 };
const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.bundle.css"></head><body><div id="app"></div><script type="module">
const { openArena } = await import('/modules/arena.js');
openArena({ data: { profile: { id: 'me', display_name: '나', role: 'student' }, stats: { pets: ${JSON.stringify([{ key: MINE[EL], form: 3, level: 20, active: true }])}, points_balance: 100 }, rewards: {} }, screen: 'arena' }, () => {});
setTimeout(() => document.querySelector('[data-ar="start"]')?.click(), 600);</script></body></html>`;
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), json = b => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(b)); };
  if (p === '/film') { r.setHeader('content-type', 'text/html'); return r.end(PAGE); }
  if (p === '/api/games/arena/start') return json(MATCH); if (p.startsWith('/api/')) return json({});
  try { const f = resolve(PUB, '.' + p); if (!f.startsWith(PUB)) throw 0; let b = await readFile(f); if (p === '/modules/arena.js') b = String(b).replace('floor: () => curBg,', FLOOR ? `floor: () => '${FLOOR}',` : 'floor: () => curBg,') + '\nwindow.__R = () => R;'; r.setHeader('content-type', MIME[extname(p)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); await mkdir(OUT, { recursive: true });
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true }), page = await ctx.newPage();
page.on('pageerror', e => console.error('[pageerror]', e.message));
// 가짜 시계: 시간 · 타이머 · 화면 갱신 · CSS 움직임을 모두 __tick(ms)으로만 넘긴다.
await page.addInitScript(({ tier, pxon }) => {
  if (tier !== 'auto') window.__arenaTierFix = Number(tier); let now = 1000, id = 1, s = 7; const T = new Map(), F = new Map(), base = Date.now(), real = window.setTimeout.bind(window);
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; performance.now = () => now; Date.now = () => base + now;
  window.setTimeout = (f, ms = 0, ...a) => { T.set(++id, { at: now + Math.max(0, ms), f: () => f(...a) }); return id; }; window.setInterval = (f, ms = 0, ...a) => { T.set(++id, { at: now + ms, every: Math.max(1, ms), f: () => f(...a) }); return id; }; window.clearTimeout = window.clearInterval = i => T.delete(i);
  window.requestAnimationFrame = f => { F.set(++id, f); return id; }; window.cancelAnimationFrame = i => F.delete(i);
  const P = window.__px = { cur: 0, log: [], made: 0, fight: false, by: {}, top: 0, topBy: null, who: [] };
  // 화면 안에 실제로 칠한 넓이만 센다(화면 밖으로 나간 부분은 뺀다). 어떤 그림이 큰지도 함께 남긴다.
  if (pxon) { const C = CanvasRenderingContext2D.prototype, di = C.drawImage, fr = C.fillRect, ce = Document.prototype.createElement, name = (im, sy) => { const src = im.src || ''; if (im.width === 1024 && im.height === 1776) return 'vfx:' + (sy < 575 ? 'stream' : sy < 1087 ? 'burst' : sy < 1407 ? 'pillar' : sy < 1519 ? 'ball' : 'ring·scar'); return `${im.width}x${im.height}`; };
    const add = (g, x, y, w, h, k) => { if (g.canvas.id !== 'ar-cv') return; const m = g.getTransform(), W = g.canvas.width, H = g.canvas.height, X = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]), x0 = Math.min(...X.map(p => p[0])), x1 = Math.max(...X.map(p => p[0])), y0 = Math.min(...X.map(p => p[1])), y1 = Math.max(...X.map(p => p[1])), box = (x1 - x0) * (y1 - y0) || 1, seen = Math.max(0, Math.min(W, x1) - Math.max(0, x0)) * Math.max(0, Math.min(H, y1) - Math.max(0, y0)), A = Math.abs(w * h * (m.a * m.d - m.b * m.c)) * seen / box; P.cur += A; P.by[k] = (P.by[k] || 0) + A; };
    C.drawImage = function (...a) { const n = a.length; if (n > 5) add(this, a[5], a[6], a[7], a[8], name(a[0], a[2])); else add(this, a[1], a[2], n > 3 ? a[3] : a[0].width, n > 3 ? a[4] : a[0].height, name(a[0], 0)); return di.apply(this, a); }; C.fillRect = function (x, y, w, h) { add(this, x, y, w, h, 'fill'); return fr.call(this, x, y, w, h); };
    Document.prototype.createElement = function (t, o) { if (P.fight && String(t).toLowerCase() === 'canvas') { P.made++; P.who.push((new Error().stack || '').split('\n').slice(2, 5).map(l => l.trim().split(' ')[1]).join('<')); } return ce.call(this, t, o); }; }
  window.__tick = async ms => {
    now += ms; for (const [i, t] of [...T]) if (t.at <= now && T.has(i)) { if (t.every) t.at = now + t.every; else T.delete(i); try { t.f(); } catch (e) { console.error(e); } }
    P.cur = 0; P.by = {}; const fs = [...F.values()]; F.clear(); for (const f of fs) f(now); P.log.push(Math.round(P.cur)); if (P.cur > P.top) { P.top = P.cur; P.topBy = P.by; }
    for (const a of document.getAnimations()) { if (a.playState === 'running') a.pause(); if (a.__t == null) a.__t = Number(a.currentTime) || 0; a.__t += ms; const e = a.effect?.getComputedTiming?.().endTime; if (e !== Infinity && a.__t >= e) { a.finish(); if (a.effect?.getTiming?.().fill === 'none') a.cancel(); } else a.currentTime = a.__t; }
    await new Promise(r => real(r, 0));
  };
}, { tier: arg('tier', '3'), pxon: PXON });
await page.goto(`http://127.0.0.1:${server.address().port}/film`); await page.waitForLoadState('networkidle').catch(() => {});
const run = (n, ms = 1000 / 60) => page.evaluate(async ([n, ms]) => { for (let i = 0; i < n; i++) await window.__tick(ms); }, [n, ms]);
for (let i = 0; i < 90 && !(await page.evaluate(() => !!document.getElementById('ar-pad'))); i++) await run(12);
for (let i = 0; i < 40 && !(await page.evaluate(() => !!window.__R?.()?.started)); i++) { await run(12); await new Promise(r => setTimeout(r, 25)); }
await run(75); // FIGHT! 글자가 지나간 뒤부터
// 판 다루기: 상대는 가만히(공격 · 걷기 없음), 두 쪽 체력은 줄지 않게, 정해진 자리에서 시작
await page.evaluate(() => { const R = window.__R(), S = R.sim.S, step = R.sim.step; const hold = window.__hold = { on: true }; R.sim.step = () => { const f = S.foe; if (hold.on) { Object.assign(f, { cd: 99, skill: 99, skill2: 99, dodgeCd: 99, gauge: 0 }); } for (const p of [S.me, S.foe]) if (!hold.win) for (const t of p.team) t.cur = Math.max(t.cur, t.hp * .55); const ev = step(); if (hold.on && hold.at && !(f.kb > 0)) { f.x += (hold.at[0] - f.x) * .25; f.y += (hold.at[1] - f.y) * .25; } return ev; }; window.__px.fight = true; });
const place = (mx, my, fx, fy) => page.evaluate(([mx, my, fx, fy]) => { const R = window.__R(), S = R.sim.S; Object.assign(S.me, { x: mx, y: my, skill: 0, skill2: 0, cd: 0, gauge: 100 }); Object.assign(S.foe, { x: fx, y: fy }); window.__hold.at = [fx, fy]; const l = Math.hypot(fx - mx, fy - my); S.me.fx = (fx - mx) / l; S.me.fy = (fy - my) / l; }, [mx, my, fx, fy]);
const key = (type, code) => page.evaluate(([t, c]) => document.dispatchEvent(new KeyboardEvent(t, { code: c, bubbles: true })), [type, code]);
let T = 0, n = 0; const step = 1000 / FPS, shots = AT.length ? [...AT] : null, times = [];
async function frame() { T += step; for (let k = 0, m = Math.round(60 / FPS); k < m; k++) await run(1, step / m); const due = shots ? shots.length && T / 1000 >= shots[0] : true; if (!due) return; if (shots) shots.shift(); n++; times.push(+(T / 1000).toFixed(2)); await page.screenshot({ path: `${OUT}/${EL}-${String(n).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
const SPOT = { atk: [34, 62, 62, 44], skill: [30, 64, 66, 42], skill2a: [32, 62, 58, 42], skill2b: [34, 66, 60, 44], ult: [34, 64, 60, 44], win: [40, 58, 58, 46] };
const log = {}, marks = {};
for (const act of ACTS) {
  await place(...SPOT[act]); await page.evaluate(b => { const R = window.__R(), m = R.sim.S.me; if (b && m.team[1]) { m.idx = 1; R.prev = R.cur = R.sim.view(); } }, act === 'skill2b' && !second); const t0 = T, l0 = await page.evaluate(() => window.__px.log.length); marks[act] = +(t0 / 1000).toFixed(2);
  const N = Math.round(LEN[act] * FPS), press = { atk: 'KeyJ', skill: 'KeyK', skill2a: 'KeyI', skill2b: 'KeyI', ult: 'KeyL', win: 'KeyJ' }[act];
  if (act === 'win') await page.evaluate(() => { const S = window.__R().sim.S; window.__hold.win = true; S.foe.team.forEach(t => { t.cur = 1; }); });
  for (let i = 0; i < N; i++) {
    if (i === Math.round(.12 * FPS)) await key('keydown', press); if (i === Math.round(.9 * FPS) && act === 'atk') await key('keyup', press); if (i === Math.round(.2 * FPS) && act !== 'atk') await key('keyup', press);
    if (act === 'skill' || act.startsWith('skill2')) { if (i === Math.round(.42 * FPS)) await key('keydown', 'KeyD'); if (i === Math.round(.95 * FPS)) await key('keyup', 'KeyD'); }
    await frame();
  }
  const px = await page.evaluate(l => window.__px.log.slice(l), l0); if (PXON) { const s = [...px].sort((a, b) => a - b); log[act] = { avg: Math.round(px.reduce((a, b) => a + b, 0) / px.length / 1000), p95: Math.round(s[Math.floor(s.length * .95)] / 1000), max: Math.round(s[s.length - 1] / 1000), top: await page.evaluate(() => { const P = window.__px, o = Object.entries(P.topBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${Math.round(v / 1000)}`).join(' · '); P.top = 0; P.topBy = null; return o; }) }; }
}
console.log(JSON.stringify({ el: EL, frames: n, marks, times: AT.length ? times : undefined, ...(PXON ? { paint_kpx: log, ...await page.evaluate(() => { const P = window.__px; return { new_canvas: P.made, made_by: P.who }; }) } : {}) }));
await browser.close(); server.close();
