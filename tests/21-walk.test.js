// 3D 선부동 폰 시험(/walk): 페이지·구운 동네 파일이 서로 맞는지, 걷는 길이 안 막혔는지 (화면은 브라우저로 따로 확인)
const { assert, URL } = require('./lib'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const DIR = path.join(__dirname, '../public/img/town'), M = JSON.parse(fs.readFileSync(path.join(DIR, 'town.json'))), G = M.grid, bits = Buffer.from(G.walk, 'base64');
const hit = (x, z) => { const i = Math.floor((x - G.x) / G.s), j = Math.floor((z - G.z) / G.s); if (i < 0 || j < 0 || i >= G.w || j >= G.h) return 1; const k = j * G.w + i; return bits[k >> 3] >> (k & 7) & 1; };
const get = (u) => new Promise((ok, no) => http.get(URL() + u, (r) => { let n = 0, s = ''; r.on('data', d => { n += d.length; if (n < 2e5) s += d; }); r.on('end', () => ok({ code: r.statusCode, n, s })); }).on('error', no));
module.exports = [
  { name: '폰 시험 페이지와 구운 동네 파일이 모두 열림, 합쳐서 4.5MB 아래', async fn() {
    const p = await get('/walk'); assert.equal(p.code, 200); assert.match(p.s, /zb-walk\.js/); assert.match((await get('/zb-walk.js')).s, /OpenStreetMap/);
    let sum = 0; for (const f of ['town.json', 'town.bin', ...[0, 1, 2].flatMap(i => [`p${i}.webp`, `p${i}-s.webp`, `g${i}.webp`, `g${i}-s.webp`])]) { const r = await get('/img/town/' + f); assert.equal(r.code, 200, f); assert.ok(r.n > 5000, f + ' 이 너무 작음'); sum += r.n; } assert.ok(sum < 4.5e6, '내려받기가 너무 큼: ' + sum);
  } },
  { name: '구운 동네: 파일 크기·구역 표가 맞고, 저절로 걷는 길과 친구들 길이 안 막힘', async fn() {
    assert.equal(fs.statSync(path.join(DIR, 'town.bin')).size, M.nv * 16 + M.ni * 2); let v = 0, n = 0; for (const [pg, a, c, i, k] of M.chunks) { assert.equal(a, v); assert.equal(i, n); assert.ok(pg < M.pages && c < 65536 && k % 3 === 0); v += c; n += k; } assert.equal(v, M.nv); assert.equal(n, M.ni); assert.ok(M.chunks.length < 45, '구역(그리기)이 너무 많음');
    assert.ok(M.tour.length > 30); for (const q of M.tour) assert.ok(!hit(...q), '저절로 걷는 길이 막힘 ' + q); assert.ok(M.paths.length > 15); for (const p of M.paths) for (const q of p) assert.ok(!hit(...q), '친구들 길이 막힘 ' + q);
    const x = (a) => (a - M.O[0]) * M.U, z = (a) => (a - M.O[1]) * M.U; assert.ok(!hit(x(1440), z(1040)), '학원 앞 시작 자리가 막힘'); assert.ok(hit(x(1363), z(1019)), '학원 건물 속으로 걸어 들어감');
  } },
  { name: '블렌더로 새로 만든 동네(/walk?new=1): 파일이 맞고, 기둥·울타리·나무가 몸을 막고, 길은 이어짐', async fn() {
    const D2 = path.join(__dirname, '../public/img/town2'), N = JSON.parse(fs.readFileSync(path.join(D2, 'town.json'))), W = require('../public/zt-map.js').world(N); assert.equal(N.v, 2); assert.equal(fs.statSync(path.join(D2, 'town.bin')).size, N.nv * 16 + N.ni * 2);
    let v = 0, n = 0; for (const [pg, a, c, i, k] of N.chunks) { assert.equal(a, v); assert.equal(i, n); assert.ok(pg === -1 || pg < N.pages || N.gk[pg - 10]); assert.ok(c < 65536 && k % 3 === 0); v += c; n += k; } assert.equal(v, N.nv); assert.equal(n, N.ni); assert.ok(N.chunks.length < 60);
    let sum = 0; for (const f of ['town.json', 'p0.webp', 'p0-s.webp', 'p1.webp', 'p1-s.webp', 'lm.webp', 'lm-s.webp', ...N.gk.map(g => g[0] + '.webp')]) { const r = await get('/img/town2/' + f); assert.equal(r.code, 200, f); sum += r.n; } const z = await fetch(URL() + '/img/town2/town.bin', { headers: { 'accept-encoding': 'gzip' } }); assert.equal(z.headers.get('content-encoding'), 'gzip'); sum += require('node:zlib').gzipSync(fs.readFileSync(path.join(D2, 'town.bin')), { level: 9 }).length; assert.ok(sum < 5e6, '내려받기가 너무 큼: ' + sum);
    const x = (a) => (a - N.O[0]) * N.U, y = (a) => (a - N.O[1]) * N.U; for (const p of [N.tour, ...N.paths]) for (const q of p) assert.ok(!W.wall(...q), '길이 막힘 ' + q); assert.ok(!W.wall(x(1440), y(1040))); assert.ok(W.wall(x(1363), y(1019)));
    const f = W.field([{ x: x(1403), z: y(1011) }]); for (const [a, b] of [[1294, 939], [1299, 850], [1210, 980], [1470, 1052], [1371, 1058], [1412, 985], [1420, 880], [1300, 1060]]) assert.ok(W.at(f, x(a), y(b)) < 60, `못 가는 곳 ${a},${b}`); assert.ok(N.grid.low && N.grid.drop > 0);
  } }];
