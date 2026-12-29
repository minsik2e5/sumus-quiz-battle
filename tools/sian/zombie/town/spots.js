// 알아볼 만한 자리 네 곳 찍기: 서버를 켜고  node spots.js <port> <out> [번호]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), fs = require('fs'); const [, , port, out, only] = process.argv, want = only ? only.split(',').map(Number) : null; fs.mkdirSync(out, { recursive: true });
const SPOTS = [
  ['썸어스 학원 앞 화정로', 1457, 1034, 3.2, 1378, 994, 2.9, [[1420, 1024, -1.9], [1410, 1015, -1.9], [1408, 1029, -1.9], [1362, 984, .95], [1350, 980, .95]]],
  ['병원 사거리', 1352, 976, 3.6, 1262, 921, 2.9, [[1316, 958, -2.1], [1307, 948, -2.1], [1305, 962, -2.1], [1276, 944, .9], null]],
  ['선부광장1로 빵집 앞', 1304, 930, 3.4, 1286, 800, 3.0, [[1301, 893, 3.3], [1294, 882, 3.3], [1306, 878, 3.2], [1299, 838, 0], null]],
  ['빵집 모퉁이', 1333, 808, 3.6, 1256, 836, 2.9, [[1304, 822, -1.4], [1297, 813, -1.4], [1297, 830, -1.4], null, [1262, 826, 1.4]]],
  ['컨테이너 건물과 복지관', 1156, 1028, 3.3, 1050, 1016, 2.9, [[1120, 1027, -1.9], [1110, 1018, -1.9], [1108, 1034, -1.9], [1074, 1036, 1.1], [1062, 1030, 1.1]]],
  ['요양병원 앞', 1250, 974, 3.3, 1150, 984, 3.0, [[1214, 978, -1.9], [1204, 970, -1.9], [1203, 986, -1.9], [1172, 996, 1.1], null]],
  ['선부역 3번 출구에서 상가 쪽', 918, 676, 3.9, 1062, 826, 2.3, [[946, 716, .75], [962, 722, .8], [950, 734, .75], [1000, 770, 3.9], [1016, 768, 3.9]]]];
(async () => { const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DPR || 1) }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('**/__real.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/real.js') })); await p.route('**/__logo.webp', r => r.fulfill({ contentType: 'image/webp', body: fs.readFileSync(__dirname + '/logo.webp') })); await p.route('**/__town.json', r => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(__dirname + '/town.json') })); await p.route('**/__town*', r => r.request().url().includes('json') ? r.fallback() : r.fulfill({ contentType: 'text/html', body: fs.readFileSync(__dirname + '/street3d.html') }));
  await p.goto(`http://127.0.0.1:${port}/__town?v=host&lit=1${process.env.DAY ? '&day=1' : ''}&dpr=${process.env.DPR || 1}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  for (let i = 0; i < SPOTS.length; i++) { if (want && !want.includes(i)) continue; await p.evaluate(a => { S3.spot(...a); S3.draw(); }, SPOTS[i]); await p.screenshot({ path: `${out}/spot${i}.jpg`, type: 'jpeg', quality: 92 }); } await br.close(); })().catch(e => { console.log('FAIL', e.message.slice(0, 300)); process.exit(1); });
