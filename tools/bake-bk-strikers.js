// 바나나킥 선생님 화면의 차는 선수(문어·꽃게·거북이·복어) 그림 한 장 — 3D 점토 그림(clay/mascots3d.js)을 미리 뽑아 둠
//   node tools/bake-bk-strikers.js   → public/img/baked/bk/strikers.webp
// 첫 슛 때 실시간 그림이 아직 없으면 bk-host-art.js 의 SHEET 가 이 그림을 씀. 가로 = 뒤·집중·기쁨, 세로 = 문어·꽃게·거북이·복어. 칸 크기는 SHEET 와 같아야 함
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), net = require('net');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'public/img/baked/bk/strikers.webp');
(async () => {
  const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  const srv = spawn('node', ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: port }), stdio: 'ignore' }), url = 'http://127.0.0.1:' + port;
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(url); break; } catch (e) { await new Promise((r) => setTimeout(r, 100)); } }
    const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
    await p.goto(url + '/clay/baked.js'); await p.setContent('<body></body>');
    const data = await p.evaluate(async (url) => {
      const m = await import(url + '/clay/mascots3d.js'), C = { w: 530, h: 385, ax: 230, ay: 360, ppu: 300 };
      const B = [['octo', { hat: 'band', restBoot: true, ph: 0, frames: 6 }], ['crab', { restBoot: true, y: 0.42 }], ['turtle', {}], ['puffer', {}]], P = [{ back: true }, { mood: 'focus' }, { mood: 'happy' }];
      const c = document.createElement('canvas'); c.width = C.w * P.length; c.height = C.h * B.length; const g = c.getContext('2d');
      for (let i = 0; i < B.length; i++) for (let j = 0; j < P.length; j++) {
        const r = await m.mascotImage(B[i][0], Object.assign({}, B[i][1], { set: 'mg' }, P[j]), C.ppu), im = new Image(); im.src = r.url; await im.decode();
        const k = C.ppu / r.ppu, x = j * C.w, y = i * C.h; g.save(); g.beginPath(); g.rect(x, y, C.w, C.h); g.clip(); g.drawImage(im, x + C.ax - r.ax * k, y + C.ay - r.ay * k, r.w * k, r.h * k); g.restore();
      }
      return c.toDataURL('image/webp', 0.88);
    }, url);
    fs.writeFileSync(OUT, Buffer.from(data.split(',')[1], 'base64')); console.log(OUT, Math.round(fs.statSync(OUT).size / 1024) + 'KB'); await b.close();
  } finally { srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
