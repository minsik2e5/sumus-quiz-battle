// 전(왼쪽) · 후(오른쪽) 장면들을 제목과 함께 mp4 하나로 붙인다.
// 사용: node compose.mjs --before <폴더> --after <폴더> --out <파일.mp4> [--kbps 1230]
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SCENES, ORDER } from './scenes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const before = resolve(arg('before')), after = resolve(arg('after')), out = resolve(arg('out')), kbps = arg('kbps', '1230'), tmp = resolve(dirname(after), 'compose');
const W = 468, H = 1012, GAP = 8, HEAD = 68, FULL = W * 2 + GAP;
await mkdir(tmp, { recursive: true });
const font = (await readFile(resolve(dirname(fileURLToPath(import.meta.url)), '../../../../public/assets/fonts/SUIT-Variable-2.0.5.woff2'))).toString('base64');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: FULL, height: HEAD } });
const names = ORDER.filter(n => existsSync(resolve(before, n, '0000.jpg')) && existsSync(resolve(after, n, '0000.jpg')));
for (const n of names) {
  await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font});font-weight:100 900}*{margin:0}body{background:#15171c;color:#fff;font:800 27px S;height:${HEAD}px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center}i{font-style:normal;font-size:24px;color:#aeb4c0}b{font-size:24px;color:#ffd54a}</style><i>전</i><span>${SCENES[n].title}</span><b>후</b>`);
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: resolve(tmp, `${n}.png`) });
}
await b.close();
const ff = (a, o = {}) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a], { stdio: 'inherit', ...o });
const inp = [], fl = [];
names.forEach((n, i) => {
  inp.push('-framerate', '60', '-i', resolve(before, n, '%04d.jpg'), '-framerate', '60', '-i', resolve(after, n, '%04d.jpg'), '-loop', '1', '-framerate', '60', '-i', resolve(tmp, `${n}.png`));
  const k = i * 3;
  fl.push(`[${k}]scale=${W}:${H}:flags=lanczos,pad=${FULL}:${H + HEAD}:0:${HEAD}:0x15171c[l${i}]`, `[${k + 1}]scale=${W}:${H}:flags=lanczos[r${i}]`, `[l${i}][r${i}]overlay=${W + GAP}:${HEAD}:shortest=1[m${i}]`, `[m${i}][${k + 2}]overlay=0:0:shortest=1,setsar=1,format=yuv420p[v${i}]`);
});
const graph = `${fl.join(';')};${names.map((_, i) => `[v${i}]`).join('')}concat=n=${names.length}:v=1[v]`;
const mid = resolve(tmp, 'mid.mp4');
ff([...inp, '-filter_complex', graph, '-map', '[v]', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '10', mid]);
const enc = ['-i', mid, '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-pix_fmt', 'yuv420p', '-passlogfile', resolve(tmp, 'x')];
ff([...enc, '-pass', '1', '-an', '-f', 'null', '/dev/null']); ff([...enc, '-pass', '2', '-movflags', '+faststart', '-an', out]);
console.log(names.join(' '), out);
