// 영상 찍기: film.html을 한 프레임씩 넘기며 찍어 mp4로 묶는다. node tools/film.mjs <이름> <초> "<주소 뒤 값>" [--frames 폴더 간격]
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { spawn } from 'node:child_process'; import { extname, join, resolve } from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); const root = resolve(import.meta.dirname, '../../..');
export const serve = () => new Promise(ok => { const s = createServer(async (q, r) => { try { const p = join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root)) throw 0; const b = await readFile(p); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.css': 'text/css' }[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, () => ok(s)); });
export const base = s => `http://localhost:${s.address().port}/docs/pet-motion-mock/`;
export const open = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (process.argv[1] === import.meta.filename) {
  const [name, seconds, query] = process.argv.slice(2), fi = process.argv.indexOf('--frames'), dir = fi > 0 ? process.argv[fi + 1] : null, gap = fi > 0 ? Number(process.argv[fi + 2]) : 0, FPS = Number(process.env.FPS || 30), total = Math.round(seconds * FPS);
  const s = await serve(), b = await open(), page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(process.env.SCALE || 1) }); page.on('pageerror', e => console.log('오류', e.message)); page.on('console', m => m.type() === 'error' && console.log(m.text()));
  await page.goto(base(s) + (process.env.PAGE || 'film.html') + '?' + query); await page.waitForFunction('window.ready', null, { timeout: 120000 });
  const ff = dir ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', process.env.CRF || '23', '-preset', 'slow', '-movflags', '+faststart', name], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < total; i++) { await page.evaluate(d => window.step(d), 1 / FPS); if (dir) { if (i % gap === 0) await page.screenshot({ path: `${dir}/${name}-${String(i).padStart(4, '0')}.png` }); } else { const f = await page.screenshot({ type: 'jpeg', quality: 95 }); if (!ff.stdin.write(f)) await new Promise(r => ff.stdin.once('drain', r)); } }
  if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); } await b.close(); s.close();
}
