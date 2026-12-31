// V13.285 남은 이펙트 5개(칭호 · 카드 등급 업 · 야차전 보통 공격 · 곤충 공룡 다 모음 · 선생님 선물) 촬영 · 측정 도구. 검사에는 넣지 않는다.
// 테스트 데이터로 켠 로컬 서버(127.0.0.1)의 진짜 앱 화면만 본다. 운영 · 테스트 서버에는 연결하지 않는다. 바뀌기 전은 옛 커밋을 다른 폴더에 꺼내 따로 켠 서버를 --base로 준다.
// 사용: node docs/design/03-rewards/capture-five.mjs --base http://127.0.0.1:4395 --only title-legendary --shots 300,900 --out 폴더
//   --fps 30: 프레임마다 저장(영상용) · --perf [--cpu 4]: 진짜 시간으로 프레임 간격과 남은 요소를 잰다 · --skip 600: 그때 화면을 누른다 · --reduce: 움직임 줄이기
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? (process.argv[i + 1]?.startsWith('--') ? true : process.argv[i + 1] ?? true) : f; };
const BASE = arg('base', 'http://127.0.0.1:4395'), OUT = resolve(arg('out', '.')), CPU = Number(arg('cpu', 4)), PERF = !!arg('perf', false), REDUCE = !!arg('reduce', false), SKIP = arg('skip') ? Number(arg('skip')) : null;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(BASE)) throw Error('로컬 서버만 찍어요.');
const SHOTS = arg('shots') ? String(arg('shots')).split(',').map(Number) : null, FPS = Number(arg('fps', 30)), [W, H] = String(arg('size', '390x844')).split('x').map(Number), TAG = arg('tag', 'after');
await mkdir(OUT, { recursive: true });
const titles = (key, tier) => ({ user: 'ts1', ms: 4200, fix: d => { d.titles.fresh = key; d.titles.unlocked = [...new Set([...d.titles.unlocked, ...key])]; }, wait: '.tt-moment' });
const card = (from, to) => ({ user: 'ts1', ms: 5200, store: { 'sumus:card-level:test-s1:dog': String(from) }, pet: { level: to, form: to >= 20 ? 3 : to >= 10 ? 2 : to >= 3 ? 1 : 0 }, wait: '.card-up-v1378' });
const gift = (list, coins) => ({ user: 'ts1', ms: 5600, fix: d => { d.gifts = list; }, open: { gifts: list, coins }, tap: ['[data-gift-go]', 500], wait: '.cel-gift' });
const G = (o = {}) => ({ id: 'g' + Math.random(), from_name: '김민식', note: '이번 주 정말 열심히 했어요!', amount: 0, ...o });
const CASES = {
  'title-common': titles(['coin1k']), 'title-rare': titles(['attend30']), 'title-epic': titles(['combo20']), 'title-legendary': titles(['combo50']), 'title-limited': titles(['weekly1']), 'title-two': titles(['coin1k', 'combo50']),
  'card-rr': card(9, 10), 'card-r': card(5, 6), 'card-sr': card(19, 20), 'card-ur': card(29, 30), 'card-ssr': card(39, 40), 'card-lgd': card(49, 50),
  battle: { user: 'ts1', ms: 15000, battle: true, fix: d => { const key = arg('pet', ''); if (key && d.stats?.pet) { d.stats.pet.key = key; d.profile.avatar_key = key; } } },
  gather: { user: 'ts2', ms: 9000, gather: true, wait: '.series-done' },
  'gift-coins': gift([G({ kind: 'coins', amount: 100 })], 100), 'gift-egg': gift([G({ kind: 'egg', egg: { key: 'penguin', tier: 'epic' } })], 0),
  'gift-pet': gift([G({ kind: 'pet', had: 'dog', amount: 300 })], 300), 'gift-mix': gift([G({ kind: 'coins', amount: 200 }), G({ kind: 'egg', egg: { key: 'penguin', tier: 'epic' } }), G({ kind: 'pet', egg: { key: 'rabbit', tier: 'basic', pick: true } })], 200)
};
const browser = await pw.chromium.launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
async function run(name) {
  const C = CASES[name], ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: PERF ? 3 : Number(arg('scale', 1)), hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: REDUCE ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/401/.test(m.text())) errors.push(m.text()); });
  // 어떤 소리가 언제 났는지 적는다(영상에 소리를 입힐 때와 확인할 때 쓴다).
  await page.route('**/modules/sound.js*', async r => { const res = await r.fetch(), s = await res.text(); await r.fulfill({ response: res, body: s.replace("  if (!always && !soundOn()) return false;", "  window.__snd?.push({ key, rate, gain: gain * (SOUND_GAIN[key] || .8), at, t: performance.now() });\n  if (!always && !soundOn()) return false;") }); });
  await page.route('**/api/bootstrap*', async r => { const res = await r.fetch(), d = await res.json(); if (d.titles) Object.assign(d.titles, { fresh: [], intro: false, unpaid: [], batch: [] }); d.gifts = []; if (d.legend_egg) Object.assign(d.legend_egg, { due: false, waiting: 0, reward: null }); if (C.pet && d.stats?.pet) Object.assign(d.stats.pet, C.pet); if (d.stats) C.fix?.(d); await r.fulfill({ response: res, json: d }); });
  await page.route('**/api/titles/seen', r => r.fulfill({ json: { paid: [], paid_coins: 0, points_balance: 500 } }));
  await page.route('**/api/gifts/open', r => r.fulfill({ json: { ...C.open, points_balance: 900 } }));
  await page.route('**/modules/battle.js*', async r => { const res = await r.fetch(), t = await res.text(); await r.fulfill({ response: res, body: t.replace('const questions = practiceQuestions(picked, B.mode);', 'const questions = practiceQuestions(picked, B.mode); window.__ans = questions;') }); });
  await page.addInitScript(store => {
    window.__snd = [];
    if (sessionStorage.getItem('go')) for (const [k, v] of Object.entries(store)) if (!sessionStorage.getItem(k)) { localStorage.setItem(k, v); sessionStorage.setItem(k, '1'); }
    addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.install-banner,[class*=install-],[class*=pwa-]{display:none!important}'; document.head.append(st); });
    const seen = new WeakSet();
    window.__tick = dt => { for (const a of document.getAnimations()) { if (!seen.has(a)) { seen.add(a); if (a.playState === 'paused') continue; a.pause(); a.currentTime = Number(a.currentTime) || 0; } if (a.__done) continue; const end = a.effect?.getComputedTiming().endTime ?? 0, t = Number(a.currentTime) + dt * (a.playbackRate || 1); if (t >= end) { a.__done = true; a.finish(); } else a.currentTime = t; } };
  }, C.store || {});
  await page.goto(BASE + '/'); await page.waitForSelector('input[name=username]');
  await page.fill('input[name=username]', C.user); await page.fill('input[name=password]', 'test1234'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-go]', { state: 'attached' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('go', '1'); localStorage.setItem('sumus-yacha-lite', 'off'); const day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); for (const id of ['test-s1', 'test-s2']) { for (const k of ['saved', 'repair']) localStorage.setItem(`sumus:guard-${k}:${id}`, day); for (const p of ['dog', 'cat']) localStorage.setItem(`sumus:v13:pet-form:${id}:${p}`, '3'); } });
  const step = async ms => { await page.clock.runFor(ms); await page.evaluate(dt => window.__tick(dt), ms); };
  if (!PERF) { const t = Date.now(); await page.clock.install({ time: t }); await page.clock.pauseAt(t + 1000); }
  const go = page.goto(BASE + '/');
  const until = async (fn, a, max = 900) => { for (let i = 0; i < max; i++) { if (await page.evaluate(fn, a).catch(() => false)) return true; if (PERF) await page.waitForTimeout(16); else { await step(16); await page.waitForTimeout(6); } } throw Error(`${name}: 기다린 화면이 안 나왔어요`); };
  await go; await until(() => !!document.querySelector('[data-go]')); await page.evaluate(() => document.fonts.ready.then(() => 1));
  if (C.battle) { await page.evaluate(() => { document.querySelector('#modal-root').style.display = 'none'; document.querySelector('[data-go=yacha]').click(); }); await until(() => !!document.querySelector('[data-yb=bot]')); await page.evaluate(() => document.querySelector('[data-yb=bot]').click()); await until(() => !!document.querySelector('.yb-answer:not([disabled])')); }
  if (C.gather) { for (let i = 0; i < 20; i++) PERF ? await page.waitForTimeout(16) : await step(50); await page.evaluate(() => { void import('/modules/pet-moments.js').then(m => m.seriesDoneShow({ data: { stats: { pets: [] } } }, { key: 'tyranno', done: { frame: 'bugdino', coins: 500 } })); }); }
  if (C.wait) await until(q => !!document.querySelector(q), C.wait);
  const answer = ok => page.evaluate(k => { const bs = [...document.querySelectorAll('.yb-answer:not([disabled])')], text = document.getElementById('yb-arena').parentElement.textContent; const q = (window.__ans || []).find(x => text.includes(x.prompt) && x.options.every((o, i) => bs[i]?.textContent.includes(o))); bs[q ? (k ? q.answer : (q.answer + 1) % bs.length) : 0]?.click(); }, ok);
  let due = 700, turn = 0; const DELAYS = [2600, 4800, 700, 3400, 1500, 5200, 900];
  const play = async at => { if (at < due) return; if (await page.$('.yb-answer:not([disabled])')) { await answer(turn % 6 !== 5); turn++; due = at + DELAYS[turn % DELAYS.length]; } };
  if (PERF) {
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await page.evaluate(() => { const P = window.__p = [], F = window.__f = []; let last = 0; const f = t => { if (last) { P.push(t - last); if (document.querySelector('#yb-arena [data-fx]')) F.push(t - last); } last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const t0 = Date.now(); let tapped = false;
    while (Date.now() - t0 < (C.battle ? Number(arg('seconds', 40)) * 1000 : C.ms)) {
      const at = Date.now() - t0; if (C.battle) await play(at);
      if (C.tap && !tapped && at > C.tap[1]) { tapped = true; await page.evaluate(q => document.querySelector(q)?.click(), C.tap[0]); }
      if (SKIP !== null && at > SKIP + (C.tap?.[1] || 0) && !page.__s) { page.__s = true; await page.touchscreen.tap(W / 2, H * .3); }
      await page.waitForTimeout(80);
    }
    const r = await page.evaluate(() => ({ p: window.__p, f: window.__f, canvases: document.querySelectorAll('#modal-root canvas').length, running: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('#modal-root')).length, snd: window.__snd.map(s => s.key) }));
    const stat = xs => { const s = [...xs].sort((a, b) => a - b), sum = s.reduce((a, b) => a + b, 0); return s.length ? { fps: +(s.length / sum * 1000).toFixed(1), avg: +(sum / s.length).toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(1), max: +s.at(-1).toFixed(1), over50: s.filter(x => x > 50).length } : null; };
    console.log(name, TAG, `CPU ${CPU}배`, JSON.stringify({ ...stat(r.p), ...(C.battle ? { fx: stat(r.f) } : {}), canvases: r.canvases, running: r.running }), [...new Set(r.snd)].join(' '), errors.length ? errors : ''); await ctx.close(); return;
  }
  await page.evaluate(() => { window.__snd.length = 0; window.__zero = performance.now(); });
  const frames = Math.round(Number(arg('ms', C.ms)) / 1000 * FPS), dir = resolve(OUT, `${name}-${TAG}`); if (!SHOTS) await mkdir(dir, { recursive: true });
  let clock = 0, tapped = false, skipped = false, shots = [...(SHOTS || [])];
  for (let i = 0; i < frames && (!SHOTS || shots.length); i++) {
    const at = i * 1000 / FPS; if (C.battle) await play(at);
    if (C.tap && !tapped && at >= C.tap[1]) { tapped = true; await page.evaluate(q => document.querySelector(q)?.click(), C.tap[0]); await page.waitForTimeout(60); }
    if (SKIP !== null && !skipped && at >= SKIP) { skipped = true; await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.click?.(); }, [W / 2, H * .3]); }
    if (!SHOTS) await page.screenshot({ path: resolve(dir, `${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
    else if (at >= shots[0]) await page.screenshot({ path: resolve(OUT, `${name}-${TAG}-${String(shots.shift()).padStart(5, '0')}.png`) });
    const next = Math.round((i + 1) * 1000 / FPS); await step(next - clock); clock = next; if (i < 12) await page.waitForTimeout(25);
  }
  const snd = await page.evaluate(() => window.__snd.map(s => ({ ...s, t: s.t - window.__zero }))); if (!SHOTS) await writeFile(resolve(OUT, `${name}-${TAG}.json`), JSON.stringify({ frames, fps: FPS, snd }));
  console.log(name, TAG, snd.map(s => `${s.key}@${Math.round(s.t + s.at * 1000)}`).join(' '), errors.length ? errors : ''); await ctx.close();
}
for (const name of String(arg('only', Object.keys(CASES).join(','))).split(',')) await run(name).catch(e => console.log(name, String(e.message).slice(0, 300)));
await browser.close();
