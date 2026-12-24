// 홈 화면(/) 게임 고르기 그림 만들기: 게임마다 봇을 넣고 실제로 시작해서 선생님 화면을 찍음 → public/img/home/<id>.webp (800×450, 장당 20~50KB)
//   node tools/shoot-home.js          → 전부 (/games.js 목록)
//   node tools/shoot-home.js mg rx    → 일부만. 새 게임을 넣거나 게임 화면이 많이 바뀌면 다시 돌림 (그림이 없으면 홈은 이모지로 보여 줌)
//   환경 변수 OUT=폴더 (저장할 곳), RAW=1 (자르지 않은 화면 전체)
// 이름표·막대·설명 카드는 숨기고 찍음. 필요: playwright. 서버는 빈 포트로 잠깐 띄웠다가 끔
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), net = require('net');
const ROOT = path.join(__dirname, '..'), OUT = process.env.OUT || path.join(ROOT, 'public', 'img', 'home');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
// 게임별: n = 봇 수, wait = 시작 뒤 몇 ms, clip = 찍을 곳 [x, y, 너비] (1600×900 화면, 높이는 너비 × 9/16), freeze = 이 순간에 멈추는 코드
const SHOT = {
  quiz: { n: 24, wait: 11000, clip: [250, 250, 1100] },
  mg: { n: 14, wait: 1500, clip: [230, 70, 1140], freeze: "(() => { chantHUD = () => {}; const o = onWatch; onWatch = (a) => { o(a); if (W8.main === 'look') { socket.off('mg:w'); socket.off('mg:s'); window.__ok = 1; } }; })()" },
  jr: { n: 12, wait: 7000, clip: [60, 60, 1480] }, bk: { n: 10, wait: 8000, clip: [380, 195, 1190] }, tw: { n: 14, wait: 4200, clip: [100, 110, 1400] },
  nc: { n: 10, wait: 4500, clip: [280, 300, 1040] }, ch: { n: 10, wait: 7000, clip: [170, 110, 1260] }, rx: { n: 16, wait: 1500, clip: [130, 60, 1400], keep: '#lamp', freeze: "(() => { const t = setInterval(() => { if (document.querySelector('#lamp').classList.contains('go')) { clearInterval(t); socket.off(); window.__ok = 1; } }, 30); })()" }, ld: { n: 14, wait: 14000, clip: [330, 150, 1000] },
  dr: { n: 6, wait: 6000, clip: [200, 10, 1240], draw: true },
};
(async () => {
  const port = await freePort(), base = 'http://localhost:' + port, srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(base + '/games.js'); break; } catch (e) { await sleep(200); } }
    const br = await pw.chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
    const p0 = await br.newPage(); await p0.goto(base + '/games.js'); const all = await p0.evaluate(async () => { const s = document.createElement('script'); s.src = '/games.js'; document.head ? document.head.append(s) : document.documentElement.append(s); await new Promise(r => (s.onload = r)); return SUMUS_GAMES.map(g => ({ id: g.id, host: g.host })); }); await p0.close();
    const want = process.argv.slice(2), jobs = all.filter(g => !want.length || want.includes(g.id));
    const one = async (g) => {
      const S = SHOT[g.id] || { n: 10, wait: 9000 }, cx = await br.newContext({ viewport: { width: 1600, height: 900 } });
      await cx.addInitScript(() => { try { localStorage.setItem('sumus-live3d', 'force'); } catch (e) {}
        let T; Object.defineProperty(window, 'TAGS', { get: () => T, set(v) { const mk = v.create; T = { ...v, create: (o) => Object.assign(mk(o), { draw() {} }) }; } }); });   // 공용 이름표(/tags.js) 끄기
      const p = await cx.newPage(); p.on('pageerror', (e) => console.log(g.id, 'pageerror', e.message));
      try {
        await p.goto(base + '/', { waitUntil: 'domcontentloaded' });
        await p.evaluate((first) => new Promise(ok => socket.emit('sess:create', { first, mg: { level: 1, dist: 1, mode: 'back' } }, (r) => { sessionStorage.setItem('sumus-sess', JSON.stringify({ pin: r.pin, key: r.key })); for (const x of SUMUS_GAMES) sessionStorage.setItem(x.key, JSON.stringify(r[x.id])); ok(); })), g.id);
        await p.goto(base + g.host, { waitUntil: 'domcontentloaded' }); await sleep(2500);
        await p.evaluate(([k, n]) => socket.emit(k === 'quiz' ? 'host:bots' : k + ':bots', n), [g.id, S.n]); await sleep(5000); await p.waitForFunction(() => !window.MASCOT || !MASCOT.pending(), null, { timeout: 30000 }).catch(() => {});
        await p.evaluate(() => { // 이름표 끄기
          if (window.TAGS && typeof tagger !== 'undefined') tagger.draw = () => {}; if (window.IQ) IQ.nameTag = () => {}; if (typeof plate === 'function') plate = () => {}; if (typeof drawTags === 'function') drawTags = () => {}; if (typeof SCENE !== 'undefined') try { SCENE.tag = () => {}; } catch (e) {} });
        await p.evaluate((k) => socket.emit(k === 'quiz' ? 'host:next' : k + ':start'), g.id);
        await sleep(S.wait);
        if (S.freeze) { await p.evaluate(S.freeze); await p.waitForFunction('window.__ok', null, { timeout: 25000 }); await sleep(900); }
        if (S.draw) await p.evaluate(() => { // 그림 맞히기: 봇은 그림을 안 그리므로 고래 한 마리
          const el = (cx, cy, rx, ry, a0 = 0, a1 = 6.4) => Array.from({ length: 41 }, (_, i) => { const a = a0 + (a1 - a0) * i / 40; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
          const put = (c, w, pts) => { pctx.setTransform(paper.width / 1000, 0, 0, paper.height / 750, 0, 0); pctx.strokeStyle = c; pctx.lineWidth = w; pctx.lineCap = pctx.lineJoin = 'round'; pctx.beginPath(); pts.forEach(([x, y], i) => i ? pctx.lineTo(x, y) : pctx.moveTo(x, y)); pctx.stroke(); };
          document.querySelector('#over').innerHTML = ''; document.querySelector('#paperBox').classList.remove('hidden');
          put('#3b8cff', 16, el(450, 420, 240, 160)); put('#3b8cff', 16, [[675, 370], [760, 330], [800, 230], [860, 300], [940, 270], [900, 380], [780, 440], [690, 450]]);
          put('#33283f', 26, [[340, 390], [341, 392]]); put('#33283f', 12, el(330, 440, 60, 40, .3, 2.4)); put('#ff6fa0', 22, [[270, 450], [285, 450]]);
          put('#31c6e8', 14, [[430, 240], [425, 170], [370, 130], [340, 170]]); put('#31c6e8', 14, [[430, 170], [490, 125], [530, 165]]);
          put('#ffb52e', 14, el(150, 150, 60, 60)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; put('#ffb52e', 12, [[150 + Math.cos(a) * 85, 150 + Math.sin(a) * 85], [150 + Math.cos(a) * 115, 150 + Math.sin(a) * 115]]); }
          put('#22c39c', 14, Array.from({ length: 41 }, (_, i) => [60 + i * 22, 640 + Math.sin(i * .8) * 22])); });
        await p.evaluate(() => { window.requestAnimationFrame = () => 0; });   // 여기서 멈춤
        await p.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important} canvas:not(#ovAv){visibility:visible!important}' + (S.keep ? ` ${S.keep},${S.keep} *{visibility:visible!important}` : '') }); await sleep(150);
        const [x, y, w] = process.env.RAW || !S.clip ? [0, 0, 1600] : S.clip, png = await p.screenshot({ clip: { x, y, width: w, height: Math.round(w * 9 / 16) } });
        const url = await p.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 800; c.height = 450; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(im, 0, 0, 800, 450); return c.toDataURL('image/webp', 0.8); }, png.toString('base64'));
        const buf = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, g.id + '.webp'), buf); console.log(g.id.padEnd(5), Math.round(buf.length / 1024) + ' KB');
      } catch (e) { console.log(g.id, '실패', e.message.split('\n')[0]); } finally { await cx.close(); }
    };
    for (let i = 0; i < jobs.length; i += 2) await Promise.all(jobs.slice(i, i + 2).map(one));   // 두 게임씩
    await br.close();
  } finally { srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
