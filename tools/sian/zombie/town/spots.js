// 알아볼 만한 자리 네 곳 찍기: 서버를 켜고  node spots.js <port> <out> [번호]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), fs = require('fs'); const [, , port, out, only] = process.argv; fs.mkdirSync(out, { recursive: true });
const SPOTS = [
  ['선부역 3번 출구에서 상가 쪽', 918, 676, 3.9, 1062, 826, 2.3, [[946, 716, .75], [962, 722, .8], [950, 734, .75], [1000, 770, 3.9], [1016, 768, 3.9]]],
  ['화정로 병원 앞', 1286, 968, 3.4, 1150, 985, 2.2, [[1240, 980, -1.9], [1226, 990, -1.9], [1214, 982, -1.9], [1258, 978, -1.8], null]],
  ['선부광장1로 빵집 앞', 1307, 996, 3.6, 1294, 830, 2.2, [[1304, 952, 3.1], [1297, 934, 3.1], [1309, 922, 3.1], [1299, 880, 0], null]],
  ['우체국 모퉁이', 893, 1122, 3.4, 975, 1040, 2, [[920, 1108, 2.4], [935, 1100, 2.3], null, [960, 1088, -.9], [972, 1092, -.8]]],
  ['썸어스 학원 앞', 1466, 990, 4.3, 1378, 1014, 2.5, [[1420, 1001, -1.85], [1411, 992, -1.85], [1408, 1009, -1.85], [1391, 1031, 1.5], [1386, 1040, 1.4]]]];
(async () => { const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DPR || 1) }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('**/__logo.webp', r => r.fulfill({ contentType: 'image/webp', body: fs.readFileSync(__dirname + '/logo.webp') })); await p.route('**/__town.json', r => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(__dirname + '/town.json') })); await p.route('**/__town*', r => r.request().url().includes('json') ? r.fallback() : r.fulfill({ contentType: 'text/html', body: fs.readFileSync(__dirname + '/street3d.html') }));
  await p.goto(`http://127.0.0.1:${port}/__town?v=host&lit=1&dpr=${process.env.DPR || 1}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  for (let i = 0; i < SPOTS.length; i++) { if (only != null && +only !== i) continue; await p.evaluate(a => { S3.spot(...a); S3.draw(); }, SPOTS[i]); await p.screenshot({ path: `${out}/spot${i}.jpg`, type: 'jpeg', quality: 92 }); } await br.close(); })().catch(e => { console.log('FAIL', e.message.slice(0, 300)); process.exit(1); });
