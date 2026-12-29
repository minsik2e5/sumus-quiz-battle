// 알아볼 만한 자리 네 곳 찍기: 서버를 켜고  node spots.js <port> <out> [번호]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), fs = require('fs'); const [, , port, out, only] = process.argv, want = only ? only.split(',').map(Number) : null; fs.mkdirSync(out, { recursive: true });
const SPOTS = [
  ['썸어스 학원 앞 화정로', 1450, 1032, 2.2, 1378, 994, 2.75, [[1420, 1020, -1.9], [1411, 1010, -1.9], [1407, 1025, -1.9], [1380, 1000, .95], [1366, 988, .95]]],
  ['병원 사거리', 1344, 972, 2.5, 1260, 921, 2.75, [[1318, 958, -2.1], [1310, 947, -2.1], [1305, 960, -2.1], [1284, 945, .9], [1272, 938, .9]]],
  ['선부광장1로 빵집 앞', 1304, 922, 2.4, 1286, 800, 2.9, [[1300, 893, 3.3], [1294, 882, 3.3], [1305, 876, 3.2], [1299, 850, 0], [1293, 838, 0]]],
  ['빵집 모퉁이', 1331, 808, 2.6, 1256, 836, 2.8, [[1304, 819, -1.4], [1295, 811, -1.4], [1293, 825, -1.4], [1274, 822, 1.4], [1260, 826, 1.4]]],
  ['컨테이너 건물과 복지관', 1150, 1026, 2.3, 1050, 1016, 2.8, [[1122, 1026, -1.9], [1112, 1018, -1.9], [1110, 1031, -1.9], [1086, 1032, 1.1], [1074, 1026, 1.1]]],
  ['요양병원 앞', 1246, 974, 2.3, 1150, 982, 2.9, [[1217, 979, -1.9], [1207, 972, -1.9], [1206, 985, -1.9], [1184, 991, 1.1], [1170, 990, 1.1]]],
  ['선부역 3번 출구에서 상가 쪽', 924, 684, 3.0, 1062, 826, 2.3, [[948, 716, .75], [961, 722, .8], [952, 731, .75], [985, 752, 3.9], [998, 756, 3.9]]]];
(async () => { const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DPR || 1) }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('**/__real.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/real.js') })); await p.route('**/__logo.webp', r => r.fulfill({ contentType: 'image/webp', body: fs.readFileSync(__dirname + '/logo.webp') })); await p.route('**/__town.json', r => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(__dirname + '/town.json') })); await p.route('**/__town*', r => r.request().url().includes('json') ? r.fallback() : r.fulfill({ contentType: 'text/html', body: fs.readFileSync(__dirname + '/street3d.html') }));
  await p.goto(`http://127.0.0.1:${port}/__town?v=host&lit=1${process.env.DAY ? '&day=1' : ''}&k=${process.env.K || .55}&dpr=${process.env.DPR || 1}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  for (let i = 0; i < SPOTS.length; i++) { if (want && !want.includes(i)) continue; await p.evaluate(a => { S3.spot(...a); S3.draw(); }, SPOTS[i]); await p.screenshot({ path: `${out}/spot${i}.jpg`, type: 'jpeg', quality: 92 }); } await br.close(); })().catch(e => { console.log('FAIL', e.message.slice(0, 300)); process.exit(1); });
