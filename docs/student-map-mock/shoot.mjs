// 섬 지도 시안 촬영 도구(검사에는 넣지 않는다). 화면별 그림 5장 · 모음 그림 1장 · 영상 1개를 만든다.
// 사용: node docs/student-map-mock/shoot.mjs [--now 지금앱홈.png]
//   --now: 지금 앱 홈 화면 그림(node docs/app-audit.mjs --only s-home --shots 로 찍은 것). 없으면 저장된 00-now-home.jpg를 쓴다.
// 필요한 것: playwright(설치된 것을 찾는다), ffmpeg. 운영 · 테스트 서버에 연결하지 않고 저장소 파일만 띄운다.
import { createServer } from 'node:http';
import { readFile, mkdir, rm, readdir, rename, copyFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(root, 'docs/screenshots/student-map');
const arg = n => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : null; };
const require = createRequire(import.meta.url);
const { chromium } = (() => { for (const n of [process.env.PLAYWRIGHT, 'playwright', '/opt/node-tools/node_modules/playwright'].filter(Boolean)) { try { return require(n); } catch {} } throw Error('playwright가 없어요'); })();

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  try { const p = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (!p.startsWith(root)) throw 0; res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(await readFile(p)); }
  catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const BASE = `http://127.0.0.1:${server.address().port}/docs/student-map-mock/`;
const SCREENS = [['01-home', '① 홈: 섬 지도'], ['02-zone', '② 놀이터 구역'], ['03-list', '③ 게임 목록'], ['04-ranking', '④ 랭킹'], ['05-guide', '⑤ 7일 성장 가이드']];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

// 1) 화면별 그림(2배)
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  for (const [name] of SCREENS) {
    await page.goto(BASE + name + '.html'); await page.waitForTimeout(1800);
    const png = resolve(tmpdir(), `${name}.png`);
    await page.screenshot({ path: png });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-q:v', '3', resolve(OUT, `${name}.jpg`)]);
  }
  await page.close();
}

// 2) 모음 그림: 지금 앱 홈 + 시안 5장
{
  const nowSrc = arg('now');
  if (nowSrc) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', nowSrc, '-vf', 'scale=780:-1', '-q:v', '3', resolve(OUT, '00-now-home.jpg')]);
  const img = n => `<figure><img src="/docs/screenshots/student-map/${n}.jpg"><figcaption>${SCREENS.find(s => s[0] === n)?.[1] || '지금 앱 홈'}</figcaption></figure>`;
  const html = `<!doctype html><meta charset="utf-8"><style>
    @font-face{font-family:Jua;src:url(/public/assets/fonts/jua-korean.woff2)}
    body{margin:0;background:#1d1838;font-family:Jua,sans-serif;color:#fff}
    .wrap{display:flex;gap:28px;padding:56px 40px 40px;align-items:flex-start}
    figure{margin:0;width:390px}figure img{width:390px;height:844px;object-fit:cover;object-position:top;border-radius:28px;border:3px solid #3b3270;display:block}
    figcaption{text-align:center;font-size:22px;margin-top:14px}
    figure:first-child img{filter:saturate(.85);border-color:#665e8f}figure:first-child figcaption{color:#c9c2ff}
    .arrow{align-self:center;font-size:40px;color:#ffd23f;margin:0 -10px}
    h1{position:absolute;left:40px;top:10px;margin:0;font-weight:400;font-size:26px;color:#ffd23f}
    .note{position:absolute;right:40px;top:16px;font:15px system-ui;color:#c9c2ff}
  </style><h1>SUMUS 섬 지도 시안 — 지금 앱(맨 왼쪽)과 비교</h1><p class="note">지도 · 건물 · 장면 그림은 임시 그림입니다(그림 주문서로 교체)</p>
  <div class="wrap">${img('00-now-home')}<div class="arrow">→</div>${SCREENS.map(s => img(s[0])).join('')}</div>`;
  const page = await browser.newPage({ viewport: { width: 6 * 390 + 5 * 28 + 80 + 40, height: 1000 }, deviceScaleFactor: 1 });
  await page.route('**/collage', r => r.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(BASE.replace('/docs/student-map-mock/', '/collage')); await page.waitForTimeout(800);
  const png = resolve(tmpdir(), 'collage.png');
  await page.screenshot({ path: png, fullPage: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-q:v', '3', resolve(OUT, 'collage.jpg')]);
  await page.close();
}

// 3) 영상: 화면을 차례로 누르며 넘김
{
  const vdir = resolve(tmpdir(), 'sumus-map-video'); await rm(vdir, { recursive: true, force: true });
  // 화면 녹화는 기기 배율을 따르지 않으므로, 창을 2배로 열고 맨 위 문서만 2배 확대한다.
  const ctx = await browser.newContext({ viewport: { width: 780, height: 1688 }, recordVideo: { dir: vdir, size: { width: 780, height: 1688 } } });
  await ctx.addInitScript(() => { if (window.top === window) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = '2'; }); });
  // 누른 곳에 동그라미(손가락 표시)
  await ctx.addInitScript(() => {
    addEventListener('pointerdown', e => {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;z-index:99;left:${e.clientX - 22}px;top:${e.clientY - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.55);border:3px solid #2b2140;pointer-events:none;transition:transform .45s ease-out,opacity .45s ease-out`;
      document.body.append(d); requestAnimationFrame(() => { d.style.transform = 'scale(1.6)'; d.style.opacity = '0'; }); setTimeout(() => d.remove(), 600);
    }, true);
  });
  const page = await ctx.newPage();
  const tap = async sel => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); };
  const wait = ms => page.waitForTimeout(ms);
  await page.goto(BASE + '01-home.html'); await wait(3600);
  await tap('#z-playground'); await page.waitForURL(/02-zone/); await wait(3200);
  await tap('#c-match'); await page.waitForURL(/03-list/); await wait(1600);
  await tap('#s-new'); await wait(1600);
  await tap('[data-tab=rank]'); await page.waitForURL(/04-ranking/); await wait(2200);
  await tap('#t-school'); await wait(1400);
  await tap('[data-tab=home]'); await page.waitForURL(/01-home/); await wait(1500);
  await tap('#b-guide'); await page.waitForURL(/05-guide/); await wait(2600);
  await tap('#claim'); await wait(2600);
  await ctx.close();
  const webm = resolve(vdir, (await readdir(vdir)).find(f => f.endsWith('.webm')));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-vf', 'fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(OUT, 'student-map-walkthrough.mp4')]);
}
await browser.close(); server.close();
console.log('완료:', OUT);
