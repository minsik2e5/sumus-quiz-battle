// 좀비 동네 홈 그림 찍기: 서버를 켜고 node tools/shoot-zt.js <port> <저장할 png> → 800x450 webp 로 줄여 public/img/home/zt.webp
process.env.SUMUS_TEST_URL = 'http://127.0.0.1:' + process.argv[2]; const lib = require('../tests/lib.js'); let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
(async () => {
  const s = await lib.createSession({ first: 'zt', zt: { rounds: 1, time: 90 } }), br = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await br.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })).newPage();
  await p.addInitScript(([s]) => { sessionStorage.setItem('sumus-sess', JSON.stringify({ pin: s.pin, key: s.key })); sessionStorage.setItem('sumus-zt:host', JSON.stringify({ pin: s.pin, hostKey: s.zt.hostKey })); }, [s]);
  await p.goto(`${process.env.SUMUS_TEST_URL}/zt?lv=2`); await p.waitForFunction(() => window.ZTH && ZTH.ready, null, { timeout: 40000 }); await p.evaluate(() => HK.socket.emit('zt:bots', 9)); await p.waitForTimeout(3500); await p.addStyleTag({ content: 'body>*:not(#gl){visibility:hidden!important}' });
  // 앞줄 둘은 좀비 모습으로, 이름표 없이
  await p.evaluate(() => { let i = 0; for (const w of ZTH.E.who.values()) { w.noTag = true; if ([1, 4, 7].includes(i++)) Object.defineProperty(w, 'zom', { get: () => 1, set() { } }); } HK.start(); });
  await p.waitForFunction(() => HK.phase.phase === 'ready'); await p.waitForTimeout(1600); await p.screenshot({ path: process.argv[3], clip: { x: 225, y: 190, width: 768, height: 432 } }); await br.close(); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
