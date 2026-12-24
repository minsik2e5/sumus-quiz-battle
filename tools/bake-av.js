// 캐릭터 임시 그림 굽기: 동물 12 × 색 10 (꾸미기 없음) 을 게임과 같은 코드(clay.js)로 찍어 한 장에 모은다.
//   node server.js 를 켜 둔 채  →  node tools/bake-av.js [http://localhost:3000]
//   선생님 화면에서 쓰는 그림 그대로 굽는다 (테두리 없음)
//   → public/img/baked/av/{idle,back}.webp + 칸 크기 표(av.js 의 STAND 에 붙임). 동물 모양·색(clay.js)을 바꾸면 다시 굽기
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const BASE = process.argv[2] || 'http://localhost:3000', OUT = path.join(__dirname, '../public/img/baked/av'), TIER = 192;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ deviceScaleFactor: 1 });
  // 선생님 화면과 같은 조건(candy.css)의 빈 페이지 → AV.soft 가 켜짐
  await p.route('**/bake-av', (r) => r.fulfill({ contentType: 'text/html', body: '<link rel="stylesheet" href="/clay/candy.css"><script src="/clay/av.js"></script>' }));
  await p.goto(BASE + '/bake-av', { waitUntil: 'load' });
  fs.mkdirSync(OUT, { recursive: true });
  const table = {};
  for (const pose of ['idle', 'back']) {
    const r = await p.evaluate(async ([pose, TIER]) => {
      const clay = await import('/clay/clay.js'), cells = [];
      for (let c = 0; c < 10; c++) for (const animal of AV.ANIMALS) {
        const im = new Image(); im.src = await clay.avatarImage({ animal, color: c }, TIER, { ...AV.POSES[pose], soft: true }); await im.decode();
        const t = AV.trim(im), c2 = document.createElement('canvas'); c2.width = t.bw; c2.height = t.bh;   // 자르는 자리는 게임(av.js)과 같게. 둘레 그늘은 게임이 쓸 때 칠함
        c2.getContext('2d').drawImage(im, -Math.round(t.f[0] * im.width), -Math.round(t.f[1] * im.height)); cells.push({ cv: c2, w: t.bw, h: t.bh });
      }
      const n = AV.ANIMALS.length, wh = AV.ANIMALS.map((_, i) => { const q = cells.filter((_, k) => k % n === i); return [Math.max(...q.map(v => v.w)), Math.max(...q.map(v => v.h)), Math.max(...q.map(v => v.w)) - Math.min(...q.map(v => v.w))]; });
      const cw = Math.max(...wh.map(v => v[0])) + 2, ch = Math.max(...wh.map(v => v[1])) + 2, out = document.createElement('canvas'); out.width = cw * n; out.height = ch * 10; const g = out.getContext('2d');
      cells.forEach((c, k) => g.drawImage(c.cv, (k % n) * cw + 1, Math.floor(k / n) * ch + 1));
      return { url: out.toDataURL('image/webp', pose === 'idle' ? .74 : .8), cw, ch, wh };
    }, [pose, TIER]);
    const buf = Buffer.from(r.url.split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, pose + '.webp'), buf);
    table[pose] = { cw: r.cw, ch: r.ch, wh: r.wh.map(v => v.slice(0, 2)) };
    console.log(pose, Math.round(buf.length / 1024) + 'KB', '색에 따른 폭 차이(px)', Math.max(...r.wh.map(v => v[2])));
  }
  console.log('STAND = ' + JSON.stringify(table).replace(/"(\w+)":/g, '$1: '));
  await b.close();
})();
