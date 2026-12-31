// 디자인 ③ 시안 촬영 도구(검사에는 넣지 않는다). 테스트 데이터로 켠 로컬 서버의 진짜 앱 화면에서 지금 연출과 새 연출을 찍는다. 운영 · 테스트 서버에는 연결하지 않는다.
// 새 연출은 앱 파일을 고치지 않고, 브라우저가 받는 파일 세 개(card-levelup · pet-moments · sessions)를 여기서 바꿔 끼워 보여 준다(PATCH).
// 사용: node docs/design/03-rewards/capture.mjs --base http://127.0.0.1:4395 --out 폴더 [--only level,hatch,perfect] [--mode before|after] [--shots 500,1200(ms)] [--fps 60]
//   측정: --perf [--cpu 4] → 화면을 찍지 않고 진짜 시간으로 돌려 프레임 간격과 남은 요소를 잰다. --skip 1000(ms): 그때 화면을 누른다. --reduce: 움직임 줄이기.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), modules = resolve(here, '../../../public/modules');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? (process.argv[i + 1]?.startsWith('--') ? true : process.argv[i + 1] ?? true) : f; };
const BASE = arg('base', 'http://127.0.0.1:4395'), OUT = resolve(arg('out', '.')), FPS = Number(arg('fps', 60)), CPU = Number(arg('cpu', 4)), PERF = !!arg('perf', false), SKIP = arg('skip') ? Number(arg('skip')) : null, REDUCE = !!arg('reduce', false);
const SHOTS = arg('shots') ? String(arg('shots')).split(',').map(Number) : null, SIZE = String(arg('size', '390x844')).split('x').map(Number);
await mkdir(OUT, { recursive: true });
const swap = (s, a, b) => { if (!s.includes(a)) throw Error('바꿀 줄을 찾지 못했어요: ' + a); return s.replace(a, () => b); };
const PATCH = {
  'card-levelup.js': s => `import { levelUpShow } from '/proto/reward-show.js';\n` + swap(s, 'else setTimeout(() => bump(level), 900);', `else setTimeout(() => { open = true; window.__t0?.(); levelUpShow({ section: document.querySelector('#app .partner-card-v1358'), level, from: seen, pet, percent: Number(pet.percent || 0) }).then(() => { open = false; window.__ended = true; }); }, 900);`),
  'pet-moments.js': s => `import { hatchShow } from '/proto/reward-show.js';\n` + swap(s, 'if (seen === 0) hatchScene(body, key,', 'if (seen === 0) hatchShow(body, key,'),
  'sessions.js': s => `import { perfectShow } from '/proto/reward-show.js';\n` + swap(s, "if (x.run_mode === 'test' && !interrupted) animateTestResult(score, perfect);", `if (x.run_mode === 'test' && !interrupted && perfect) { window.__t0?.(); perfectShow({ words: durable.map(r => ({ word: r.word, answer: r.answer || r.meaning })), total: targetCount, title: modeLabel, range: rangeText, student: A.data.profile.display_name, pet: A.data.stats?.pet, target: $('.result-number') }).then(() => { window.__ended = true; }); } else if (x.run_mode === 'test' && !interrupted) animateTestResult(score, perfect);`)
};
const WORDS = [['improve', '향상시키다'], ['ancient', '고대의'], ['deliver', '배달하다'], ['courage', '용기'], ['explore', '탐험하다'], ['harvest', '수확'], ['gentle', '온화한'], ['journey', '여행'], ['protect', '보호하다'], ['wisdom', '지혜']];
const now = Date.now(), PERFECT = { id: 'demo', finished: true, run_mode: 'test', mode: 'write_meaning', school: '단원고', range_codes: ['L1'], score: 100, perfect: true, score_correct: 10, score_total: 10, wrong_count: 0, unanswered_count: 0, target: 10, started_at: now - 74000, ended_at: now, reward_points: 10, xp: 60, word_ids: [], answer_records: WORDS.map(([word, meaning], i) => ({ question_id: `q${i}`, word_id: `w${i}`, word, meaning, answer: meaning, correct: true, type: 'write_meaning' })) };
const CASES = {
  level: { user: 'ts1', ms: 3000, before: 2600, store: { 'sumus:v13:pet-form:test-s1:dog': '1', 'sumus:card-level:test-s1:dog': '3' } },
  hatch: { user: 'ts2', ms: 6000, before: 6000, store: {}, taps: [300, 850, 1400] },
  perfect: { user: 'ts2', ms: 6000, before: 6000, store: { 'sumus:v13:pet-form:test-s2:cat': '1' } }
};
const browser = await pw.chromium.launch({ args: ['--mute-audio'] });

async function run(name, mode) {
  const C = CASES[name], ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: SHOTS || PERF ? (PERF ? 3 : 1) : 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: REDUCE ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const js = body => ({ contentType: 'text/javascript', body });
  await page.route('**/proto/*', async r => { const f = r.request().url().split('/').pop(); await r.fulfill({ contentType: f.endsWith('css') ? 'text/css' : 'text/javascript', body: await readFile(resolve(here, f), 'utf8') }); });
  await page.route('**/modules/sound.js*', async r => r.fulfill(js(swap(await readFile(resolve(modules, 'sound.js'), 'utf8'), '  if (!always && !soundOn()) return false;', '  if (window.__snd) { window.__snd.push({ key, rate, gain: gain * (SOUND_GAIN[key] || .8), at, t: performance.now() }); return true; }\n  if (!always && !soundOn()) return false;'))));
  if (mode === 'after') for (const f of Object.keys(PATCH)) await page.route(`**/modules/${f}*`, async r => r.fulfill(js(PATCH[f](await readFile(resolve(modules, f), 'utf8')))));
  await page.route('**/api/practice/start', r => r.request().method() === 'POST' ? r.fulfill({ json: PERFECT }) : r.continue());
  // 다른 순간(칭호 · 선물 · 앱 설치 안내)은 뜨지 않게 한다: 찍을 순간만 남긴다.
  await page.route('**/api/bootstrap*', async r => { const res = await r.fetch(), d = await res.json(); if (d.titles) { d.titles.fresh = []; d.titles.intro = false; d.titles.unpaid = []; d.titles.batch = []; } d.gifts = []; if (name === 'hatch' && d.stats?.pet) d.stats.pet.name = ''; await r.fulfill({ response: res, json: d }); });
  await page.addInitScript(([store, css]) => {
    window.__snd = []; window.__t0 = () => { window.__start ??= performance.now(); };
    for (const [k, v] of Object.entries(store)) if (localStorage.getItem('demo-set') === '1') { if (!sessionStorage.getItem(k)) { localStorage.setItem(k, v); sessionStorage.setItem(k, '1'); } }
    addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.install-banner,[class*=install-],[class*=pwa-]{display:none!important}'; document.head.append(st); if (css) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/proto/reward-show.css'; document.head.append(l); } });
    // 촬영용 시계: 화면의 모든 움직임을 세워 두고 한 프레임씩 넘긴다(느린 컴퓨터에서도 60프레임으로 찍힌다).
    const seen = new WeakSet();
    window.__tick = dt => { for (const a of document.getAnimations()) { if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = Number(a.currentTime) || 0; } if (a.__done) continue; const end = a.effect?.getComputedTiming().endTime ?? 0, t = Number(a.currentTime) + dt; if (t >= end) { a.__done = true; a.finish(); } else a.currentTime = t; } };
  }, [C.store, mode === 'after']);
  await page.goto(BASE + '/'); await page.waitForSelector('input[name=username]');
  await page.fill('input[name=username]', C.user); await page.fill('input[name=password]', 'test1234'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-go]', { state: 'attached' });
  // 로그인한 채로 다시 열어 그 순간을 처음부터 본다.
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('demo-set', '1'); const day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); for (const id of ['test-s1', 'test-s2']) for (const k of ['saved', 'repair']) localStorage.setItem(`sumus:guard-${k}:${id}`, day); for (const [k] of Object.entries(sessionStorage)) sessionStorage.removeItem(k); });
  if (name === 'hatch') await page.evaluate(() => { localStorage.setItem('sumus:v13:pet-form:test-s2:cat', '0'); });
    const step = async ms => { await page.clock.runFor(ms); await page.evaluate(dt => window.__tick(dt), ms); };
  // 시계를 멈춘 채 열고, 화면이 뜰 때까지 조금씩 넘긴다(진짜 시간이 흘러 타이머와 움직임이 어긋나지 않게).
  if (!PERF) { const t = Date.now(); await page.clock.install({ time: t }); await page.clock.pauseAt(t + 1000); }
  await page.goto(BASE + '/');
  if (PERF) await page.waitForSelector('[data-go]', { state: 'attached' });
  else for (let i = 0; i < 200 && !await page.$('[data-go]'); i++) { await step(16); await page.waitForTimeout(20); }
  await page.evaluate(() => document.fonts.ready.then(() => 1));
  if (PERF) await page.waitForTimeout(name === 'level' ? 0 : 1200); else { await page.waitForTimeout(400); if (name !== 'level') for (let i = 0; i < 20; i++) await step(50); }
  if (name === 'perfect') { await page.evaluate(() => { if (window.__closePet) window.__closePet(); void import('/modules/sessions.js').then(m => m.startPractice({ wordIds: ['x'], mode: 'write_meaning', runMode: 'test', confirmed: true })); }); await page.waitForSelector('.result-number', { state: 'attached', timeout: 8000 }); }
  const tap = async ms => { const s = mode === 'after' ? '.rwh-stage' : '.pet-hatch-egg'; await page.evaluate(q => document.querySelector(q)?.dispatchEvent(new MouseEvent('click', { bubbles: true })), s); return ms; };
  if (PERF) {
    if (name === 'level') await page.waitForSelector(mode === 'after' ? '.rw-level' : '.lv-float', { state: 'attached' });
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await page.evaluate(() => { const P = window.__p = []; let last = 0; const f = t => { if (last) P.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    if (C.taps) for (const [i, t] of C.taps.entries()) { await page.waitForTimeout(t - (C.taps[i - 1] || 0)); await tap(); }
    if (SKIP) { await page.waitForTimeout(SKIP); await page.touchscreen.tap(SIZE[0] / 2, SIZE[1] / 2); await page.waitForTimeout(700); } else await page.waitForTimeout(name === 'level' ? 2700 : name === 'hatch' ? 5400 : 6200);
    const r = await page.evaluate(() => ({ p: window.__p, left: document.querySelectorAll('#modal-root .rw, .rw-spray').length, anims: document.getAnimations().filter(a => a.effect?.target?.closest?.('.rw,.rwh') && a.playState === 'running').length, state: document.querySelector('.rwh')?.dataset.step || '', name: !!document.querySelector('.pet-name-form'), score: document.querySelector('.result-number') ? getComputedStyle(document.querySelector('.result-number')).visibility : '' }));
    const s = [...r.p].sort((a, b) => a - b), sum = s.reduce((a, b) => a + b, 0);
    console.log(name, mode, `CPU ${CPU}배`, JSON.stringify({ fps: +(s.length / sum * 1000).toFixed(1), p50: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(1), max: +s.at(-1).toFixed(1), over50: s.filter(x => x > 50).length, left: r.left, running: r.anims, step: r.state, name: r.name, score: r.score }), errors.length ? errors : '');
    await ctx.close(); return;
  }
  // 레벨업은 카드가 톡 튀기 직전부터 찍는다(홈이 열리고 0.9초 뒤에 시작).
  if (name === 'level') { for (let i = 0; i < 60 && !await page.evaluate(m => !!document.querySelector(m === 'after' ? '.rw-level' : '.lv-float'), mode); i++) await step(25); }
  await page.evaluate(() => { window.__snd.forEach(s => { s.pre = true; }); window.__zero = performance.now(); });
  const total = mode === 'after' ? C.ms : C.before, frames = Math.round(total / 1000 * FPS), dir = resolve(OUT, `${name}-${mode}`);
  await mkdir(dir, { recursive: true });
  let clock = 0, taps = [...(C.taps || [])], shots = [...(SHOTS || [])];
  for (let i = 0; i < frames; i++) {
    const at = i * 1000 / FPS;
    if (taps.length && at >= taps[0]) { taps.shift(); await tap(); }
    if (!SHOTS) await page.screenshot({ path: resolve(dir, `${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
    else if (shots.length && at >= shots[0]) await page.screenshot({ path: resolve(OUT, `${name}-${mode}-${shots.shift()}.png`) });
    const next = Math.round((i + 1) * 1000 / FPS); await step(next - clock); clock = next;
  }
  const snd = await page.evaluate(() => window.__snd.map(s => ({ ...s, t: s.t - window.__zero })).filter(s => !s.pre || s.t > -80));
  await writeFile(resolve(OUT, `${name}-${mode}.json`), JSON.stringify({ frames, fps: FPS, total, snd }));
  console.log(name, mode, frames, '프레임 · 소리', snd.length, errors.length ? errors : '');
  await ctx.close();
}
const only = arg('only') ? String(arg('only')).split(',') : Object.keys(CASES), modes = arg('mode') ? [arg('mode')] : ['before', 'after'];
for (const name of only) for (const mode of modes) await run(name, mode);
await browser.close();
