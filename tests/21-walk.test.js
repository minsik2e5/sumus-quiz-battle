// 3D 선부동 폰 시험(/walk): 페이지·구운 동네 파일이 서로 맞는지, 걷는 길이 안 막혔는지 (화면은 브라우저로 따로 확인)
const { assert, URL } = require('./lib'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const TOWN = require('../public/town-map');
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
  { name: '블렌더로 새로 만든 동네(/walk?new=1): 칸 파일이 표와 맞고, 기둥·울타리·나무가 몸을 막고, 길은 이어짐', async fn() {
    const D2 = path.join(__dirname, '../public/img/town2'), N = JSON.parse(fs.readFileSync(path.join(D2, 'town.json'))), W = require('../public/zt-map.js').world(N), zip = (f) => require('node:zlib').gzipSync(fs.readFileSync(path.join(D2, f)), { level: 9 }).length; assert.equal(N.v, 3);
    // 칸(tiles)·땅(ground) 표 → 파일마다 꼭짓점·색인 수. 파일 = 꼭짓점 17바이트 + 색인 3바이트, 엔진의 unpack 으로 풀어 색인이 꼭짓점 밖을 안 가리키는지까지
    const files = {}, add = (n, nv, ni, box) => { assert.ok(ni % 3 === 0 && nv > 0, n + ' 세모가 안 떨어짐'); const f = files[n] = files[n] || { nv: 0, ni: 0, q: [], near: 1e9 }; f.q.push([f.nv, nv, f.ni, ni]); f.nv += nv; f.ni += ni; const [sx, sz] = N.tour[0]; f.near = Math.min(f.near, Math.hypot(Math.max(box[0] - sx, 0, sx - box[3]), Math.max(box[2] - sz, 0, sz - box[5]))); };
    for (const t of N.tiles) { add('b' + t[8], t[10], t[11] + t[12], t.slice(2, 8)); if (t[9] >= 0) add('d' + t[9], t[13], t[14] + t[15], t.slice(2, 8)); for (const c of [t[16], t[17]]) { assert.equal(c.length, N.cut.length); c.forEach((v, i) => assert.ok(!i || v >= c[i - 1], '자세함 표가 거꾸로')); } } for (const g of N.ground) add('b' + g[8], g[9], g[10], g.slice(2, 8));
    const unpack = new Function('return ' + fs.readFileSync(path.join(__dirname, '../public/zt-3d.js'), 'utf8').match(/function unpack\([\s\S]*?\n}/)[0])(); for (const [n, f] of Object.entries(files)) { const B = fs.readFileSync(path.join(D2, n + '.bin')); assert.equal(B.length, f.nv * 17 + f.ni * 3, n); for (const q of f.q) { const r = unpack(B, f.nv, ...q, N.q); assert.ok(r.f.every(v => v < q[1]), n + ' 색인이 밖을 가리킴'); } }
    assert.deepEqual(fs.readdirSync(D2).filter(f => /\.bin$/.test(f)).sort(), Object.keys(files).map(n => n + '.bin').sort(), '안 쓰는 파일이 섞임');
    // 내려받기: 시작할 때(가까운 칸 + 작은 그림) 5MB, 끝까지 다 받아도 12MB 아래
    let first = zip('town.json'), all = first; const pages = [...Array(N.pages).keys()].map(i => 'p' + i); for (const f of [...pages.map(p => p + '-s'), 'lm-s', 'sky', 'paint', ...N.gk.map(g => g[0])]) { const r = await get('/img/town2/' + f + '.webp'); assert.equal(r.code, 200, f); first += r.n; all += r.n; } for (const f of [...pages, 'lm']) { const r = await get('/img/town2/' + f + '.webp'); assert.equal(r.code, 200, f); all += r.n; } for (const [n, f] of Object.entries(files)) { const z = zip(n + '.bin'); all += z; if (f.near < (n[0] === 'b' ? 40 : 14)) first += z; }
    assert.ok(first < 5e6, '처음 내려받기가 너무 큼: ' + first); assert.ok(all < 12e6, '내려받기가 너무 큼: ' + all); const z = await fetch(URL() + '/img/town2/' + Object.keys(files)[0] + '.bin?v=' + N.rev, { headers: { 'accept-encoding': 'gzip' } }); assert.equal(z.headers.get('content-encoding'), 'gzip'); assert.match(z.headers.get('cache-control'), /immutable/);
    const x = (a) => (a - N.O[0]) * N.U, y = (a) => (a - N.O[1]) * N.U; for (const p of [N.tour, ...N.paths]) for (const q of p) assert.ok(!W.wall(...q), '길이 막힘 ' + q); assert.ok(!W.wall(x(1440), y(1040))); assert.ok(W.wall(x(1363), y(1019)));
    const f = W.field([{ x: x(1403), z: y(1011) }]), far = (a, b) => { const [p, q] = W.free(x(a), y(b)); assert.ok(Math.hypot(p - x(a), q - y(b)) < 1.5, `둘레가 다 막힘 ${a},${b}`); return W.at(f, p, q); };   // 그 자리에 물건이 있으면 바로 옆에서 잼
    for (const [a, b] of [[1294, 939], [1299, 850], [1210, 980], [1470, 1052], [1371, 1058], [1412, 985], [1420, 880], [1313, 1077]]) assert.ok(far(a, b) < 60, `못 가는 곳 ${a},${b}`); for (const [a, b] of [[884, 742], [690, 660], [1150, 740], [1185, 470], [716, 937]]) assert.ok(far(a, b) < 200, `못 가는 곳 ${a},${b}`); assert.ok(N.grid.low && N.grid.drop > 0);
  } },
  { name: '부딪히기: 몸끼리 안 겹치고, 정면으로 만나면 옆으로 미끄러지고, 길을 막혀도 0.5초쯤 밀면 지나감', async fn() {
    const V = TOWN.V, B = TOWN.BODY; assert.ok(B.R < V.touch, '몸이 닿기 전에 잡혀야 함(술래잡기 거리보다 작아야)');
    const go = (half, others, sp = 3.5, T = 4) => { const push = TOWN.bodies(), me = { x: 0, z: 0 }, mv = (o, x, z) => { o.x += x; o.z = Math.max(-half, Math.min(half, o.z + z)); }, end = others[0][0] + .5; let near = 9, t = 0, hit = 0; for (; t < T && me.x < end; t += 1 / 60) { mv(me, sp / 60, 0); hit = Math.max(hit, push(me, others.map(([x, z], id) => ({ id, x, z })), 1 / 60, { x: 1, z: 0 }, mv)); near = Math.min(near, ...others.map(q => Math.hypot(me.x - q[0], me.z - q[1]))); } return { near, late: t - end / sp, hit }; };
    const a = go(9, [[4, 0]]); assert.ok(a.near > .55, '친구 몸을 뚫고 지나감 ' + a.near); assert.ok(a.late < .35, '정면으로 만나면 너무 오래 걸림 ' + a.late); assert.ok(a.hit > .2);
    const b = go(.12, [[4, 0]]), c = go(.7, [[4, -.6], [4, 0], [4, .6]]); for (const q of [b, c]) assert.ok(q.late > .35 && q.late < 1.1, '길을 막았을 때 지나가는 시간 ' + q.late);
    const f = go(9, [[4, 3]]); assert.ok(f.late < .02 && !f.hit, '닿지도 않았는데 밀림'); const p = TOWN.bodies(), me = { x: 0, z: 0 }; for (let i = 0; i < 90; i++) p(me, [{ id: 1, x: .2, z: .1 }], 1 / 60, null, (o, x, z) => { o.x += x; o.z += z; }); assert.ok(Math.hypot(me.x - .2, me.z - .1) > .6, '겹쳐 서 있으면 저절로 떨어져야 함');
  } },
  { name: '해 질 녘 샘플(/walk?new=real1): 카메라를 막는 것 지도가 맞고, 벽에 붙어 걸어도 몸이 벽에 안 들어감', async fn() {
    const N = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/img/town2-real1/town.json'))), W = TOWN.world(N), g = N.grid, cam = Buffer.from(g.cam, 'base64'); assert.equal(cam.length, g.w * g.h);
    const at = (x, z) => cam[Math.floor((z - g.z) / g.s) * g.w + Math.floor((x - g.x) / g.s)]; for (const q of N.tour) assert.ok((at(...q) & 15) < 3, '걷는 길에 카메라를 막는 것이 서 있음 ' + q); let tall = 0; for (const v of cam) { assert.ok((v >> 4) >= (v & 15) || (v & 15) === 15, '높이가 뒤집힘 ' + v); if ((v & 15) > 8) tall++; } assert.ok(tall > 500, '건물이 카메라를 안 막음 ' + tall);
    let seed = 11, n = 0, sum = 0; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, near = (o) => { for (let r = .01; r < .2; r += .01) for (let a = 0; a < 16; a++) if (W.hit(o.x + Math.sin(a * .3927) * r, o.z + Math.cos(a * .3927) * r)) return r; return 0; };
    for (let k = 0; k < 300; k++) { const o = { x: g.x + R() * g.w * g.s, z: g.z + R() * g.h * g.s }, a = R() * 6.283; if (W.hit(o.x, o.z)) continue; for (let i = 0; i < 120; i++) { W.slide(o, Math.sin(a) * .058, Math.cos(a) * .058); W.ease(o, 1 / 60); } assert.ok(!W.hit(o.x, o.z), '벽 속으로 밀려 들어감'); const d = near(o); if (d) { n++; sum += d; } } assert.ok(n > 30 && sum / n > .08, '벽에 너무 붙음 ' + sum / n);
  } }];
