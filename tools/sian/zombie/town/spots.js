// 알아볼 만한 자리 네 곳 찍기: 서버를 켜고  node spots.js <port> <out> [번호]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), fs = require('fs'); const [, , port, out, only] = process.argv, want = only ? only.split(',').map(Number) : null; fs.mkdirSync(out, { recursive: true });
const SPOTS = [
  ['썸어스 학원 앞', 1488, 1071, 2.5, 1396, 1017, 2.6, [[1461, 1054, -2.1], [1451, 1043, -2.1], [1445, 1051, -2.1], [1423, 1028, .95], [1411, 1018, .95]]],
  ['병원 사거리', 1344, 972, 2.5, 1260, 921, 2.75, [[1318, 958, -2.1], [1310, 947, -2.1], [1305, 960, -2.1], [1284, 945, .9], [1272, 938, .9]]],
  ['선부광장1로 빵집 앞', 1304, 922, 2.4, 1286, 800, 2.9, [[1300, 893, 3.3], [1294, 882, 3.3], [1305, 876, 3.2], [1299, 850, 0], [1293, 838, 0]]],
  ['빵집 모퉁이', 1331, 808, 2.6, 1256, 836, 2.8, [[1304, 819, -1.4], [1295, 811, -1.4], [1293, 825, -1.4], [1274, 822, 1.4], [1260, 826, 1.4]]],
  ['컨테이너 건물과 복지관', 1150, 1026, 2.3, 1050, 1016, 2.8, [[1122, 1026, -1.9], [1112, 1018, -1.9], [1110, 1031, -1.9], [1086, 1032, 1.1], [1074, 1026, 1.1]]],
  ['요양병원 앞', 1246, 974, 2.3, 1150, 982, 2.9, [[1217, 979, -1.9], [1207, 972, -1.9], [1206, 985, -1.9], [1184, 991, 1.1], [1170, 990, 1.1]]],
  ['선부역 3번 출구에서 상가 쪽', 924, 684, 3.0, 1062, 826, 2.3, [[948, 716, .75], [961, 722, .8], [952, 731, .75], [985, 752, 3.9], [998, 756, 3.9]]],
  ['마트 주차장 골목', 1262, 819, 2.3, 1160, 806, 2.75, [[1236, 818, -1.6], [1226, 812, -1.6], [1226, 822, -1.6], [1204, 814, 1.5], [1194, 820, 1.5]]],
  ['공영주차장 뒷골목', 1198, 889, 2.2, 1104, 933, 2.7, [[1173, 901, -2], [1163, 899, -2], [1162, 909, -2], [1141, 916, 1.1], [1129, 921, 1.1]]],
  ['세차장 뒷골목', 1120, 930, 2.2, 1030, 966, 2.6, [[1101, 935, -1.95], [1092, 933, -1.95], [1090, 943, -1.95], [1068, 948, 1.1], [1056, 955, 1.1]]],
  ['우체국 앞 벽화 담장 길', 1036, 1066, 2.4, 930, 1112, 2.4, [[1012, 1077, -2], [1002, 1074, -2], [1002, 1086, -2], [980, 1090, 1.1], [968, 1097, 1.1]]],
  ['선부파출소 사거리', 866, 1140, 2.8, 960, 1066, 2.5, [[887, 1123, 2.2], [896, 1122, 2.2], [889, 1112, 2.2], [908, 1106, -.9], [918, 1098, -.9]]]];
(async () => { const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DPR || 1) }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('**/__real.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/real.js') })); await p.route('**/__logo.webp', r => r.fulfill({ contentType: 'image/webp', body: fs.readFileSync(__dirname + '/logo.webp') })); await p.route('**/__town.json', r => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(__dirname + '/town.json') })); await p.route('**/__town*', r => r.request().url().includes('json') ? r.fallback() : r.fulfill({ contentType: 'text/html', body: fs.readFileSync(__dirname + '/street3d.html') }));
  await p.goto(`http://127.0.0.1:${port}/__town?v=host&lit=1${process.env.DAY ? '&day=1' : ''}&k=${process.env.K || .55}&dpr=${process.env.DPR || 1}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  for (let i = 0; i < SPOTS.length; i++) { if (want && !want.includes(i)) continue; await p.evaluate(a => { S3.spot(...a); S3.draw(); }, SPOTS[i]); await p.screenshot({ path: `${out}/spot${i}.jpg`, type: 'jpeg', quality: 92 }); } await br.close(); })().catch(e => { console.log('FAIL', e.message.slice(0, 300)); process.exit(1); });
