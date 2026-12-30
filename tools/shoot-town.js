// 선부동 게임 홈 그림 찍기: 서버를 켜고 node tools/shoot-town.js <port> <zt|cr> <저장할 png> [튜토리얼 장면 0~2 또는 lobby] [기다릴 ms] (CLIP=x,y,너비 로 자름) → 800x450 webp 로 줄여 public/img/home/<종류>.webp
process.env.SUMUS_TEST_URL = 'http://127.0.0.1:' + process.argv[2]; const lib = require('../tests/lib.js'); let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
(async () => {
  const [, , , k, out, scene = '1', wait = '2600'] = process.argv, s = await lib.createSession({ first: k, [k]: { rounds: 1, tut: 'on' } }), br = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await br.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25 })).newPage();
  await p.addInitScript(([s, k]) => { sessionStorage.setItem('sumus-sess', JSON.stringify({ pin: s.pin, key: s.key })); sessionStorage.setItem('sumus-' + k + ':host', JSON.stringify({ pin: s.pin, hostKey: s[k].hostKey })); }, [s, k]);
  await p.goto(`${process.env.SUMUS_TEST_URL}/${k}?lv=2`); await p.waitForFunction(() => window.TH && TH.ready && window.TUT, null, { timeout: 60000 }); await p.evaluate((k) => HK.socket.emit(k + ':bots', 9), k); await p.waitForTimeout(1500);
  const lobby = scene === 'lobby', bare = () => p.evaluate((lobby) => { let i = 0; for (const w of TH.E.who.values()) { Object.defineProperty(w, 'noTag', { get: () => true, set() { }, configurable: true }); if (lobby && [1, 4, 7].includes(i++)) Object.defineProperty(w, 'zom', { get: () => 1, set() { } }); } }, lobby);   // 이름표 없이, 대기실 사진이면 셋은 좀비로
  if (!lobby) { await p.evaluate(() => HK.start()); await p.waitForFunction((n) => TUT.scene === n, +scene, { timeout: 40000 }); } await bare(); await p.waitForTimeout(+wait);
  await p.addStyleTag({ content: 'body *{visibility:hidden!important} canvas#gl{visibility:visible!important}' }); const [x, y, w] = (process.env.CLIP || '0,0,1280').split(',').map(Number); await p.screenshot({ path: out, clip: { x, y, width: w, height: w * 9 / 16 } }); await br.close(); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
