// 학생 폰 배경 그림 굽기 (PC 에서 한 번만 돌림 → 결과 webp 를 저장소에 넣음. 폰은 그림만 받아 씀)
//   node tools/bake-phone-bg.js            → 10게임 전부
//   node tools/bake-phone-bg.js tw nc      → 일부만
// 장면: public/clay/bd-phone.js (THEMES 에 게임별 색·소품). 결과: public/img/phone/<게임>.webp (세로 540×1100, 약 20~60KB)
// 필요: playwright (전역 설치된 것도 찾음). 서버는 이 도구가 빈 포트로 잠깐 띄웠다가 끔.
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), net = require('net');
const ROOT = path.join(__dirname, '..');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const ALL = ['quiz', 'mg', 'jr', 'bk', 'tw', 'nc', 'ch', 'rx', 'ld', 'dr'];
const W = 540, H = 1100, Q = +(process.env.Q || .8);
const OUT = path.join(ROOT, 'public', 'img', 'phone');

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
  const kinds = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
  fs.mkdirSync(OUT, { recursive: true });
  const port = await freePort();
  const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    const base = 'http://localhost:' + port;
    for (let i = 0; i < 50; i++) { try { await fetch(base + '/games.js'); break; } catch (e) { await new Promise(r => setTimeout(r, 200)); } }
    const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await br.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
    await page.goto(base + '/games.js');
    for (const kind of kinds) {
      const t0 = Date.now();
      const url = await page.evaluate(async ({ kind, W, H, Q }) => {
        const B = await import('/clay/backdrop3d.js');
        const c = await B.render('phone', { theme: kind }, W, H, { ss: 1.5 });
        return c.toDataURL('image/webp', Q);
      }, { kind, W, H, Q });
      if (!url.startsWith('data:image/webp')) throw new Error('webp not supported');
      const buf = Buffer.from(url.split(',')[1], 'base64');
      fs.writeFileSync(path.join(OUT, kind + '.webp'), buf);
      console.log(kind.padEnd(5), (buf.length / 1024).toFixed(1) + ' KB', ((Date.now() - t0) / 1000).toFixed(1) + 's');
    }
    await br.close();
  } finally { srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
