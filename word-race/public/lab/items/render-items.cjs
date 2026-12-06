// 아이템 제안 시트를 PNG로 뽑는 Playwright 스크립트 (lab 전용)
// 사용: python3 -m http.server 8796 --directory word-race/public &
//       NODE_PATH=$(npm root -g) node word-race/public/lab/items/render-items.cjs [출력폴더] [시트...]
// 시트: hats face outfit hand fx combos thumbs fit-hat fit-face fit-outfit fit-hand fit-fx
// 폰트: PRETENDARD_DIR(woff2 폴더)를 주면 ./_font/ 요청을 그 폴더로 연결, 없으면 시스템 sans.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const OUT = process.argv[2] || path.join(process.cwd(), 'items-out');
const SHEETS = process.argv.slice(3).length ? process.argv.slice(3) : ['hats', 'face', 'outfit', 'hand', 'fx', 'combos', 'thumbs'];
const BASE = process.env.ITEMS_BASE || 'http://127.0.0.1:8796/lab/items/index.html';
const FONT_DIR = process.env.PRETENDARD_DIR || '';
const NAME = s => s.startsWith('dbg') ? 'dbg.png' : (s === 'combos' ? 'combos' : s === 'thumbs' ? 'editor-thumbs' : s.startsWith('fit-') ? s : 'items-' + s) + '.png';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 2400, height: 1400 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text().slice(0, 300)); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.route('**/lab/items/_font/*', route => {
    const f = path.join(FONT_DIR, path.basename(new URL(route.request().url()).pathname));
    if (FONT_DIR && fs.existsSync(f)) return route.fulfill({ status: 200, contentType: 'font/woff2', body: fs.readFileSync(f) });
    return route.fulfill({ status: 404, body: '' });
  });
  for (const s of SHEETS) {
    const t0 = Date.now();
    await page.goto(s.startsWith('dbg:') ? `${BASE}?sheet=dbg&${s.slice(4)}` : `${BASE}?sheet=${encodeURIComponent(s)}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 600000 });
    const err = await page.evaluate(() => window.__err);
    if (err) console.log('ERR', s, err);
    const el = await page.$('#sheet');
    const file = path.join(OUT, NAME(s));
    await el.screenshot({ path: file });
    console.log('saved', file, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
