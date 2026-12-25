// 폰 결과 발표 그림 굽기: 누구인지 알 수 없는 그림자(who.webp)와 왕관(crown.webp)
//   node server.js 를 켜 둔 채  →  node tools/bake-phone-cer.js [http://localhost:3000]
//   그림자는 모든 폰에 똑같이 나온다 (귀가 없는 둥근 모양 하나 → 1등 동물이 폰에서 먼저 새지 않게). 왕관은 시상식 조각(img/baked/cer/bits.webp)에서 오림
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const BASE = process.argv[2] || 'http://localhost:3000', OUT = path.join(__dirname, '../public/img/phone');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ deviceScaleFactor: 1 });
  await p.route('**/bake-cer', (r) => r.fulfill({ contentType: 'text/html', body: '<link rel="stylesheet" href="/clay/candy.css"><script src="/clay/av.js"></script>' }));
  await p.goto(BASE + '/bake-cer', { waitUntil: 'load' });
  const r = await p.evaluate(async () => {
    const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; }), mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const clay = await import('/clay/clay.js'), im = await load(await clay.avatarImage({ animal: 'penguin', color: 4 }, 420, { soft: true, mood: 'idle', arms: [.8, 0, .8, 0] })), S = 640, c = mk(S, S), g = c.getContext('2d'), k = 550, m = (S - k) / 2;
    const flat = (fill) => { const t = mk(S, S), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(im, m, m, k, k); q.globalCompositeOperation = 'source-in'; q.fillStyle = typeof fill === 'function' ? fill(q) : fill; q.fillRect(0, 0, S, S); return t; };
    const rim = flat('#ffd98a'); for (const bl of [34, 14, 5]) { g.filter = `blur(${bl}px)`; g.drawImage(rim, 0, 0); } g.filter = 'none';
    g.drawImage(flat((q) => { const l = q.createLinearGradient(0, S * .2, 0, S * .8); l.addColorStop(0, '#3b1f73'); l.addColorStop(1, '#160a36'); return l; }), 0, 0);
    // 빈 가장자리 자르기
    const d = g.getImageData(0, 0, S, S).data; let x0 = S, x1 = 0, y0 = S, y1 = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const who = mk(x1 - x0 + 1, y1 - y0 + 1); who.getContext('2d').drawImage(c, -x0, -y0);
    const bits = await load('/img/baked/cer/bits.webp'), cr = mk(271, 178); cr.getContext('2d').drawImage(bits, 863, 445, 271, 178, 0, 0, 271, 178);
    return { who: who.toDataURL('image/webp', .8), crown: cr.toDataURL('image/webp', .9), size: [who.width, who.height] };
  });
  for (const n of ['who', 'crown']) { const buf = Buffer.from(r[n].split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, n + '.webp'), buf); console.log(n, (buf.length / 1024).toFixed(1) + 'KB', n === 'who' ? r.size.join('×') : ''); }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
