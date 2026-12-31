// 학습 첫 화면(원래 · A · B)을 로컬 앱으로 찍는다. 테스트 데이터(server/test-seed.mjs)와 임시 DB만 쓰고 운영 · 테스트 서버에 연결하지 않는다.
// 사용: node docs/design/02-study/run.mjs [--v before,a,b] [--who start,mid] [--size 390x844,360x640] [--out 폴더] [--scale 2] [--full] [--audit]
import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../../..'), require = createRequire(import.meta.url);
const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : f; };
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const OUT = resolve(arg('out', resolve(tmpdir(), 'study-mock'))), PORT = Number(arg('port', 4517)), BASE = `http://127.0.0.1:${PORT}`;
const DAY = 86400000, now = Date.now();

// 장면 = 학생 한 명
export const WHO = {
  start: { label: '고등 · 오늘 시작 전', id: 'ds-start', div: 'high', cls: '고1A', pet: 'fox', xp: 5200, look: ['starpin', 'legend'] },
  part: { label: '고등 · 8개 풀고 온 뒤', id: 'ds-part', div: 'high', cls: '고1A', pet: 'dragon', xp: 30000, half: 8, look: ['crown', 'legend'] },
  done: { label: '고등 · 오늘 몫 끝', id: 'ds-done', div: 'high', cls: '고1A', pet: 'fox', xp: 5200, daily: 20, look: ['starpin', 'legend'] },
  mid: { label: '중등', id: 'ds-mid', div: 'middle', school: 'wonil-middle', cls: '중2', pet: 'rabbit', xp: 2500 },
  el: { label: '초등(예비중1)', id: 'el-ds', div: 'elementary', school: 'sumus-elementary', cls: '예비중1', pet: 'hamster', xp: 1200 },
  soon: { label: '초5 · 단어장 준비 중', id: 'el-soon', div: 'elementary', school: 'sumus-elementary', cls: '초5', pet: 'penguin', xp: 900 },
  egg: { label: '고등 · 알', id: 'ds-egg', div: 'high', cls: '고1A', pet: 'cat', fresh: true },
  eggsoon: { label: '초6 · 알 · 준비 중', id: 'el-egg', div: 'elementary', school: 'sumus-elementary', cls: '초6', pet: 'dog', fresh: true },
  known: { label: '중등 · 다 외움', id: 'ds-known', div: 'middle', school: 'wonil-middle', cls: '중2', pet: 'bear', xp: 2500, known: true }
};
async function startServer() {
  const dir = resolve(tmpdir(), `sumus-study-${process.pid}`), db = resolve(dir, 'mock.sqlite');
  await mkdir(dir, { recursive: true });
  for (const k of Object.keys(process.env)) if (/^(SUPABASE|STATE_BRIDGE)/.test(k)) delete process.env[k];
  const { repository } = await import(resolve(root, 'server/repository.mjs'));
  const { testSeedState } = await import(resolve(root, 'server/test-seed.mjs'));
  const repo = await repository(db), { revision } = await repo.read(), seed = await testSeedState(), base = seed.profiles.find(p => p.id === 'test-s1');
  const { allBooks } = await import(resolve(root, 'server/service.mjs'));
  for (const w of Object.values(WHO)) {
    const school = w.school ? seed.schools.find(s => s.id === w.school) : seed.schools.find(s => s.id === base.school_id);
    seed.profiles.push({ ...structuredClone(base), id: w.id, username: w.id, display_name: '하늘', school_id: school.id, school: school.name, division: w.div, class_name: w.cls, avatar_key: w.pet,
      pets: [{ key: w.pet, first: true, acquired_at: now - 40 * DAY }], reel: {}, streak_guard: undefined, avatar_accessory: w.look?.[0] || 'none', avatar_frame: w.look?.[1] || 'basic' });
    const add = (d, extra = {}) => seed.sessions.push({ id: `${w.id}-${d}-${extra.daily_quest ? 'q' : 'p'}`, student_id: w.id, created_at: d ? now - d * DAY : now - 60000, total: 20, correct: 18, answered_count: 20, xp: 100, reward_points: 50, range_codes: ['24'], mode: 'write_meaning', score: 90, division: w.div, school_id: school.id, school: school.name, grade: w.cls, ...extra });
    for (const d of w.fresh ? [] : [1, 2, 3, 4, 5]) add(d, d === 5 ? { xp: w.xp } : {});
    if (w.daily) add(0, { daily_quest: true, total: w.daily, answered_count: w.daily, correct: Math.round(w.daily * .85), xp: w.daily * 6 });
    if (w.div === 'high') { // 틀린 단어 · 오래 안 본 단어가 섞이게
      const words = allBooks(seed).filter(b => b.school_id === school.id).flatMap(b => b.words || []), m = (seed.mastery ||= {})[w.id] = {};
      words.slice(0, 30).forEach((x, i) => { const bad = i < 8; m[x.id] = { correct: bad ? 1 : 3, wrong: bad ? 2 : 0, mastery: bad ? 40 : 90, last_seen: now - (2 + i % 4) * DAY, last_wrong_at: bad ? now - DAY : 0, recent_results: [{ ok: !bad, at: now - DAY }] }; });
    }
  }
  await repo.commit(seed, revision); repo.close();
  const child = spawn(process.execPath, ['--no-warnings', resolve(root, 'server/index.mjs')], { env: { ...process.env, DATA_PATH: db, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  for (let i = 0; i < 80; i++) { if (await fetch(BASE + '/api/health').then(r => r.ok, () => false)) break; await new Promise(r => setTimeout(r, 250)); }
  return { stop: async () => { child.kill(); await rm(dir, { recursive: true, force: true }); } };
}
const server = await startServer();
try {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch(), errors = [];
  const jobs = [], halves = {};
  for (const size of arg('size', '390x844').split(',')) for (const v of arg('v', 'before,a,b').split(',')) for (const who of arg('who', Object.keys(WHO).join(',')).split(',')) jobs.push([size, v, who]);
  const run = async ([size, v, who]) => {
    const [width, height] = size.split('x').map(Number), w = WHO[who];
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(arg('scale', 1)), isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    // 고른 화면은 내 프로필의 screens.study로 온다. 시험이라 여기서 바로 넣는다.
    await ctx.route('**/api/bootstrap*', async r => { const res = await r.fetch(), body = await res.json().catch(() => ({})); if (body.profile) body.profile.screens = { play: { v: 'o', at: Date.now(), n: 0 }, study: { v: v === 'before' ? 'o' : v, at: Date.now(), n: 0 } }; await r.fulfill({ response: res, json: body }); });
    await ctx.addInitScript(() => localStorage.setItem('sumus:pwa-hint:v1326', 'dismissed'));
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${v}/${who} ${e.message}`));
    // 앱은 들어오면 풀던 문제를 바로 연다. 학습 첫 화면을 보려고 들어올 때만 막는다.
    if (w.half) await page.route('**/api/practice/*', r => r.request().method() === 'GET' ? r.abort() : r.continue());
    await page.goto(BASE + '/'); await page.waitForSelector('input[name=username]');
    if (w.div !== 'high') await page.click(`[data-division="${w.div}"]`);
    await page.fill('input[name=username]', w.id); await page.fill('input[name=password]', 'test1234'); await page.keyboard.press('Enter');
    await page.waitForSelector('[data-go]', { state: 'attached', timeout: 15000 }); await page.waitForTimeout(700);
    if (w.half) { // 진짜로 추천 학습을 시작해 몇 문제를 푼 뒤 다시 들어온다(한 번만)
      halves[who] ||= page.evaluate(async n => {
        const post = async (path, body) => { const r = await fetch('/api' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw Error(path + ' ' + d.error); return d; };
        let x = await post('/practice/start', { daily_quest: true, mode: 'write_meaning', run_mode: 'practice', target: 20 });
        for (let i = 0; i < n; i++) { x = await post(`/practice/${x.id}/answer`, { question_id: x.question_id, answer: '모름' }); x = await post(`/practice/${x.id}/next`, {}); }
      }, w.half);
      await halves[who];
      await page.reload(); await page.waitForSelector('[data-go]', { state: 'attached' }); await page.waitForTimeout(900); await page.unroute('**/api/practice/*');
    }
    if (w.known) await page.evaluate(async id => { const b = await (await fetch('/api/bootstrap')).json(); localStorage.setItem(`sumus:fc-known:${id}`, JSON.stringify(b.books.flatMap(x => x.words || []).map(x => x.id))); }, w.id);
    for (let i = 0; i < 6; i++) { // 처음 뜨는 창 닫기
      const b = page.locator('#modal-root button:visible').filter({ hasText: /^(×|닫기|확인|나중에|자동으로 보기|좋아요|건너뛰기|계속)/ }).last();
      if (await b.count()) { await b.click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(500); } else await page.waitForTimeout(150);
    }
    await page.evaluate(() => { document.querySelector('#modal-root')?.replaceChildren(); document.querySelector('[data-go="practice"]').click(); scrollTo(0, 0); });
    if (v !== 'before') await page.waitForSelector(`.stl-v-${v}`, { timeout: 5000 }); await page.waitForTimeout(700);
    await page.evaluate(() => document.querySelector('#toast')?.classList.remove('visible'));
    await page.waitForTimeout(350);
    await page.screenshot({ path: resolve(OUT, `${v}-${who}-${width}.png`), fullPage: process.argv.includes('--full') });
    if (process.argv.includes('--html')) await (await import('node:fs/promises')).writeFile(resolve(OUT, `${v}-${who}.html`), await page.evaluate(() => document.querySelector('#app').outerHTML));
    if (process.argv.includes('--tap')) { // 큰 버튼을 눌러 진짜로 넘어가는지
      await page.locator('.stl-cta:visible, .study-daily-v1371:visible').first().click(); await page.waitForTimeout(1500); if (w.half) console.log('열린 창:', (await page.locator('#modal-root').innerText()).replace(/\s+/g, ' ').slice(0, 120));
      console.log(v, who, '→', (await page.evaluate(() => document.querySelector('#app').innerText)).replace(/\s+/g, ' ').slice(0, 130));
    }
    await ctx.close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await run(jobs.shift()); }));
  if (errors.length) console.log('오류', errors);
  await browser.close(); console.log('저장:', OUT);
} finally { await server.stop(); }
