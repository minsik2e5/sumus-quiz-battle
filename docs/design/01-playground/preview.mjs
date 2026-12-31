// 놀이터 시안을 로컬 앱에서 실제로 돌려 본다(운영 · 테스트 서버에 연결하지 않음. 테스트 데이터는 임시 폴더).
// 사용: node docs/design/01-playground/preview.mjs --out 폴더   → 전 · A · B 화면 사진 + 누르기 확인. (--open: 창을 띄워 직접 눌러 보기, a 또는 b)
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../../..'), arg = (n, f) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : f; };
const OUT = resolve(arg('out', join(tmpdir(), 'pg-proto'))), OPEN = arg('open', ''), PORT = 4397, BASE = `http://127.0.0.1:${PORT}`;
for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY', 'STATE_BRIDGE_URL', 'STATE_BRIDGE_SECRET']) delete process.env[k];
const { chromium } = createRequire(import.meta.url)('playwright');
const { repository } = await import(root + '/server/repository.mjs'), { testSeedState } = await import(root + '/server/test-seed.mjs');
const dir = await mkdtemp(join(tmpdir(), 'pg-proto-')), db = join(dir, 'x.sqlite'), repo = await repository(db);
await repo.commit(await testSeedState(), (await repo.read()).revision); repo.close(); await mkdir(OUT, { recursive: true });
const child = spawn(process.execPath, ['--no-warnings', root + '/server/index.mjs'], { env: { ...process.env, DATA_PATH: db, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + '/api/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
const browser = await chromium.launch({ headless: !OPEN });
async function open(v) {
  const ctx = await browser.newContext({ viewport: { width: Number(arg('width', 390)), height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.kb = 0; page.errors = []; page.api = [];
  page.on('pageerror', e => page.errors.push(e.message)); page.on('request', r => r.url().includes('/api/') && page.api.push(r.url().replace(BASE, '')));
  if (v !== 'before') {
    await page.addInitScript(x => { window.__PROTO = x; }, v);
    await ctx.route(u => u.pathname === '/modules/playground-menu.js' && !u.searchParams.has('orig'), async r => r.fulfill({ contentType: 'text/javascript', body: await readFile(here + '/proto-menu.js') }));
    await ctx.route('**/proto/covers/*', async r => { const b = await readFile(here + '/covers/' + r.request().url().split('/').pop()); page.kb += b.length / 1000; await r.fulfill({ contentType: 'image/webp', body: b }); });
  }
  await page.goto(BASE); await page.fill('input[name=username]', 'ts2'); await page.fill('input[name=password]', 'test1234'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-go]', { state: 'attached' }); await page.waitForTimeout(1200);
  if (v !== 'before') await page.addStyleTag({ content: await readFile(here + '/proto.css', 'utf8') });
  await page.addStyleTag({ content: '[class*=install],.tt-moment-backdrop,#modal-root>*,[class*=-moment]{display:none!important}body{overflow:auto!important}' });   // 처음 뜨는 축하 창 · 앱 설치 안내는 사진에서 숨긴다
  await page.locator('[data-go=arcade]:visible').first().click(); await page.waitForTimeout(900);
  return page;
}
async function shot(page, name) {   // 긴 화면: 아래 메뉴를 숨기고 끝까지 한 번 내려 lazy 그림을 받은 뒤 찍는다
  const first = Math.round(page.kb);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); }); await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}-phone.png` });
  const tag = await page.addStyleTag({ content: '.bottom-nav{display:none!important}' }); await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); await tag.evaluate(e => e.remove());
  console.log(name, await page.evaluate(() => ({ 높이: document.documentElement.scrollHeight, 가로넘침: document.documentElement.scrollWidth - innerWidth, 깨진그림: [...document.images].filter(i => i.complete && !i.naturalWidth).length })), page.kb ? `표지 처음 ${first}KB → 끝까지 ${Math.round(page.kb)}KB` : '');
}
const jobs = {
  async before() { const p = await open('before'); await shot(p, 'before-hub'); await p.click('[data-pg=arcade]'); await p.waitForTimeout(500); await shot(p, 'before-list'); return p; },
  async a() { const p = await open('a'); await shot(p, 'a-hub'); const n = p.api.length; await p.click('[data-pg=g-sudoku]'); await p.waitForTimeout(500); await shot(p, 'a-game'); console.log('A 새 서버 요청:', p.api.length - n); await p.click('[data-pg=hub]'); await p.click('[data-pg=rps]'); await p.click('.study-back'); await p.click('[data-pg=g-timing]'); await p.click('[data-action=timing-open]'); await p.waitForTimeout(700); console.log('A 게임 열림:', !(await p.locator('.pa-shelf:visible').count())); return p; },
  async b() { const p = await open('b'); await shot(p, 'b-hub'); const n = p.api.length; await p.click('[data-pg=arcade]'); await p.waitForTimeout(500); await shot(p, 'b-list'); await p.click('[data-pg=hub]'); await p.click('[data-pg=tajja]'); await p.waitForTimeout(300); await shot(p, 'b-tajja'); console.log('B 새 서버 요청:', p.api.length - n); await p.click('[data-pg=hub]'); await p.click('[data-pg=arcade]'); await p.click('[data-action=timing-open]'); await p.waitForTimeout(700); console.log('B 게임 열림:', !(await p.locator('.pb-list:visible').count())); return p; },
};
try {
  if (OPEN) { const p = await open(OPEN); await p.waitForEvent('close', { timeout: 0 }); }
  else await Promise.all(Object.entries(jobs).map(async ([k, f]) => { try { const p = await f(); if (p.errors.length) console.log(k, '오류', p.errors); } catch (e) { console.log(k, '실패', e.message.slice(-500)); } }));
} finally { await browser.close(); child.kill(); await rm(dir, { recursive: true, force: true }); }
