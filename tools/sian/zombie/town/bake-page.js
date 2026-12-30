// 폰용 가벼운 동네 굽기(브라우저 안쪽). bake.js 가 street3d.html?bake=1 에 끼워 부름.
// 벽·간판 그림 + 빛·그림자·가로등을 미리 계산해 큰 그림 몇 장(page)에 모으고, 소품은 꼭짓점 색으로 굽는다.
// 결과: 구역(chunk) 하나 = 그리기 한 번. 좌표는 street3d.html 의 세계 좌표 그대로.
const PG = 2048, PAD = 4, CH = 26;                       // 그림 한 장 크기 · 조각 사이 여백 · 구역 크기(세계 단위)
export const AREA = { x0: 850, y0: 640, x1: 1480, y1: 1160 };   // 걸을 수 있는 네모(지도 점)
const TILE = { x0: 835, y0: 625, x1: 1495, y1: 1175 };          // 바닥을 또렷하게 굽는 네모

export async function bake({ T, R, scene, L, C, D, U, wx, wz, LP, gt, GX, GY, GS, SG }) {
  for (const q of C) scene.remove(q.a.group);
  const X0 = wx(GX), X1 = wx(GX + GS), Z0 = wz(GY), Z1 = wz(GY + GS), cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, up = new T.Vector3(0, 1, 0);
  // 달빛 그림자: 동네 전체를 한 번에
  L.sun.target.position.set(cx, 0, cz); L.sun.position.set(cx - 45, 85, cz + 35); const sc = L.sun.shadow.camera; sc.left = sc.bottom = -72; sc.right = sc.top = 72; sc.near = 1; sc.far = 230; sc.updateProjectionMatrix();
  L.sun.shadow.mapSize.set(8192, 8192); L.sun.shadow.bias = -.0004; L.sun.shadow.normalBias = .06; if (L.sun.shadow.map) { L.sun.shadow.map.dispose(); L.sun.shadow.map = null; } L.hemi.intensity = 2.35; L.sun.intensity = 1.45;
  scene.fog = null; R.setPixelRatio(1); R.setSize(PG, PG, false); scene.updateMatrixWorld(true);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); R.shadowMap.needsUpdate = true; R.render(scene, cam); R.shadowMap.autoUpdate = false;

  // 1) 조각 모으기
  const quads = [], props = [], glass = [], v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), solid = [];
  const chunkOf = (x, z) => Math.floor((x - X0) / CH) + ',' + Math.floor((z - Z0) / CH); let odd = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.visible) return; const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, VC = g.attributes.color, I = g.index, cnt = I ? I.count : P.count, at = i => I ? I.getX(i) : i;
    nm.getNormalMatrix(o.matrixWorld); const W = i => v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(), NW = i => n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray();
    const gs = Array.isArray(o.material) ? g.groups.map(q => [q.start, q.count, o.material[q.materialIndex]]) : [[0, cnt, o.material]], bb = new T.Box3().setFromObject(o), ctr = bb.getCenter(new T.Vector3()), flip = o.matrixWorld.determinant() < 0;
    for (const [st, ct, m] of gs) {
      if (m.fog === false || m.blending === T.AdditiveBlending || m.map === gt) continue;
      if (m.map) { for (let i = st; i < st + ct; i += 6) { const id = [...new Set([0, 1, 2, 3, 4, 5].map(j => at(i + j)))], ps = id.map(W), nn = NW(id[0]); if (id.length !== 4 || Math.abs(nn[1]) > .2) { odd++; continue; }
        const r = up.clone().cross(new T.Vector3(...nn)).normalize(), s = ps.map(q => q[0] * r.x + q[2] * r.z), y = ps.map(q => q[1]), s0 = Math.min(...s), s1 = Math.max(...s), y0 = Math.min(...y), y1 = Math.max(...y), uv = {}; id.forEach((k, j) => { uv[(s[j] > (s0 + s1) / 2 ? 'R' : 'L') + (y[j] > (y0 + y1) / 2 ? 'T' : 'B')] = [UV.getX(k), UV.getY(k)]; });
        const bl = ps.reduce((a, q, j) => s[j] < (s0 + s1) / 2 && y[j] < (y0 + y1) / 2 ? q : a, null), w = s1 - s0, h = y1 - y0; if (!bl || !uv.LB || !uv.RB || !uv.LT || !uv.RT || w < .02) { odd++; continue; }
        const mx = bl[0] + r.x * w / 2, mz = bl[2] + r.z * w / 2, big = VC || o.userData.d, out = mx < wx(TILE.x0) || mx > wx(TILE.x1) || mz < wz(TILE.y0) || mz > wz(TILE.y1);
        const vc = VC ? [VC.getX(id[0]), VC.getY(id[0]), VC.getZ(id[0])] : [1, 1, 1]; quads.push({ bl, r: [r.x, r.z], w, h, n: nn, uv, m, vc, d: (o.userData.d || (VC ? 24 : 62)) * (out ? .6 : 1), ch: chunkOf(big ? ctr.x : mx, big ? ctr.z : mz) }); } continue; }
      const id = new Map(), a = { p: [], n: [], c: [], i: [], lit: !m.isMeshBasicMaterial, ch: chunkOf(ctr.x, ctr.z) }, put = k => { let j = id.get(k); if (j == null) { id.set(k, j = a.p.length / 3); a.p.push(...W(k)); a.n.push(...NW(k)); const f = VC && m.vertexColors ? [VC.getX(k), VC.getY(k), VC.getZ(k)] : [1, 1, 1]; a.c.push(m.color.r * f[0], m.color.g * f[1], m.color.b * f[2]); } return j; };
      for (let i = st; i < st + ct; i += 3) { const q = [at(i), at(i + 1), at(i + 2)].map(put); if (flip) q.reverse(); a.i.push(...q); }
      // 땅에 붙은 아래쪽 면은 안 보이므로 뺌
      a.i = a.i.filter((_, i) => { const t = (i / 3 | 0) * 3; return !(a.i.slice(t, t + 3).every(k => a.n[k * 3 + 1] < -.98 && a.p[k * 3 + 1] < .12)); });
      (m.transparent ? glass : props).push(a);
      // 몸이 막히는 물건: 무릎 높이에 있고 너비 0.3 넘는 것
      const s = bb.getSize(new T.Vector3()); if (bb.min.y < .3 && s.y > .12 && Math.max(s.x, s.z) > .3) { const pt = []; for (let k = 0; k < a.p.length; k += 3) if (a.p[k + 1] < .8) pt.push([a.p[k], a.p[k + 2]]); if (pt.length > 2) solid.push(pt); }
    } });

  for (const l of [props, glass]) for (const a of l) if (a.p.some(q => !Number.isFinite(q))) throw new Error('좌표가 숫자가 아닌 소품이 있음');
  // 2) 그림 장마다 자리 잡기: 가까운 구역끼리 같은 장에
  const chs = [...new Set(quads.map(q => q.ch))].sort((a, b) => { const [p, q] = a.split(',').map(Number), [r, s] = b.split(',').map(Number); return p - r || q - s; }); let scale = 1, pages, NPG = 3;
  const pack = () => { const area = q => (Math.ceil(q.w * q.d * scale) + PAD * 2) * (Math.ceil(q.h * q.d * scale) + PAD * 2), tot = quads.reduce((a, q) => a + area(q), 0), pg = Array.from({ length: NPG }, () => []); let cur = 0, k = 0; for (const c of chs) { const l = quads.filter(q => q.ch === c); pg[k].push(...l); cur += l.reduce((a, q) => a + area(q), 0); if (cur >= tot * (k + 1) / NPG && k < NPG - 1) k++; }
    for (const l of pg) { l.sort((a, b) => b.h * b.d - a.h * a.d); let x = 24, y = 0, sh = 0; for (const q of l) { q.pw = Math.max(2, Math.ceil(q.w * q.d * scale)); q.ph = Math.max(2, Math.ceil(q.h * q.d * scale)); if (q.pw + PAD * 2 > PG) q.pw = PG - PAD * 2; if (x + q.pw + PAD * 2 > PG) { x = 0; y += sh; sh = 0; } if (y + q.ph + PAD * 2 > PG) return null; q.x = x + PAD; q.y = y + PAD; x += q.pw + PAD * 2; sh = Math.max(sh, q.ph + PAD * 2, x < 60 ? 24 : 0); } } return pg; };
  while (!(pages = pack())) scale *= .97;

  // 3) 그림으로 굽기: 펼친 자리에 진짜 빛 계산 그대로 그림
  const hide = []; scene.traverse(o => { if ((o.isMesh || o.isSprite) && o.visible) hide.push(o); }); hide.forEach(o => { o.visible = false; });
  const patch = (m, pt) => { m.fog = false; m.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 aClip;\n' + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\n gl_Position = vec4(aClip, 0., 1.);${pt ? ' gl_PointSize = 1.;' : ''}`); }; m.customProgramCacheKey = () => 'bk' + !!pt; m.depthTest = m.depthWrite = false; return m; };
  const lam = new Map(), matOf = m => { if (!lam.has(m)) lam.set(m, patch(m.isMeshBasicMaterial ? new T.MeshBasicMaterial({ color: m.color, map: m.map }) : new T.MeshLambertMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity * 1.15, vertexColors: m.vertexColors }))); return lam.get(m); };
  const geo = (o) => { const g = new T.BufferGeometry(); for (const [k, [a, s]] of Object.entries(o)) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g; }, shoot = () => { R.setClearColor('#000000', 1); R.render(scene, cam); };
  const jpg = (q, w = PG, h = PG) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, w, h); return c.toDataURL('image/webp', q); };
  const out = { pages: [], ground: [] };
  for (const l of pages) { const by = new Map(), tmp = []; for (const q of l) { if (!by.has(q.m)) by.set(q.m, { p: [], n: [], u: [], c: [], k: [], i: [] }); const a = by.get(q.m), s = a.p.length / 3, ex = PAD / q.pw, ey = PAD / q.ph;
      for (const [i, j] of [[-ex, -ey], [1 + ex, -ey], [1 + ex, 1 + ey], [-ex, 1 + ey]]) { a.p.push(q.bl[0] + q.r[0] * q.w * i, q.bl[1] + q.h * j, q.bl[2] + q.r[1] * q.w * i); a.n.push(...q.n); a.c.push(...q.vc); for (const t of [0, 1]) a.u.push((q.uv.LB[t] * (1 - i) + q.uv.RB[t] * i) * (1 - j) + (q.uv.LT[t] * (1 - i) + q.uv.RT[t] * i) * j); a.k.push((q.x + q.pw * i) / PG * 2 - 1, (q.y + q.ph * j) / PG * 2 - 1); } a.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    for (const [m, a] of by) { const g = geo({ position: [a.p, 3], normal: [a.n, 3], uv: [a.u, 2], color: [a.c, 3], aClip: [a.k, 2] }); g.setIndex(a.i); const q = new T.Mesh(g, matOf(m)); q.frustumCulled = false; q.receiveShadow = true; scene.add(q); tmp.push(q); }
    { const g = geo({ position: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3], aClip: [[-1, -1, 20 / PG * 2 - 1, -1, 20 / PG * 2 - 1, 20 / PG * 2 - 1, -1, 20 / PG * 2 - 1], 2] }); g.setIndex([0, 1, 2, 0, 2, 3]); const m = patch(new T.MeshBasicMaterial({ color: '#fff' })); m.toneMapped = false; const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 9; scene.add(q); tmp.push(q); }
    shoot(); out.pages.push({ hi: jpg(.84), lo: jpg(.84, PG / 2, PG / 2) }); tmp.forEach(q => { scene.remove(q); q.geometry.dispose(); }); }

  // 4) 바닥: 또렷한 두 장 + 둘레는 흐린 한 장
  { const m = patch(new T.MeshLambertMaterial({ map: gt })), tile = (x0, y0, x1, y1, w, h) => { const g = geo({ position: [[x0, y1, x1, y1, x1, y0, x0, y0].reduce((a, q, i, l) => i % 2 ? a : [...a, wx(q), 0, wz(l[i + 1])], []), 3], normal: [[0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3], uv: [[x0, y1, x1, y1, x1, y0, x0, y0].map((q, i) => i % 2 ? 1 - (q - GY) / GS : (q - GX) / GS), 2], aClip: [[-1, -1, 1, -1, 1, 1, -1, 1], 2] }); g.setIndex([0, 1, 2, 0, 2, 3]); const q = new T.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; scene.add(q); shoot(); const r = { hi: jpg(.84, w, h), lo: jpg(.82, w / 2, h / 2), b: [x0, y0, x1, y1] }; scene.remove(q); return r; }, mid = (TILE.x0 + TILE.x1) / 2;
    out.ground = [tile(TILE.x0, TILE.y0, mid, TILE.y1, 2048, 2048), tile(mid, TILE.y0, TILE.x1, TILE.y1, 2048, 2048), tile(GX, GY, GX + GS, GY + GS, 1024, 1024)]; }

  // 5) 소품 빛: 꼭짓점 하나 = 점 하나로 그려서 읽음
  const lit = (list) => { for (const basic of [false, true]) { const l = list.filter(a => a.lit !== basic), tot = l.reduce((s, a) => s + a.p.length / 3, 0); if (!tot) continue; if (tot > PG * PG) throw new Error('꼭짓점이 너무 많음'); const p = [], n2 = [], c = [], k = []; let i = 0; for (const a of l) for (let j = 0; j < a.p.length / 3; j++, i++) { p.push(a.p[j * 3], a.p[j * 3 + 1], a.p[j * 3 + 2]); n2.push(a.n[j * 3], a.n[j * 3 + 1], a.n[j * 3 + 2]); c.push(a.c[j * 3], a.c[j * 3 + 1], a.c[j * 3 + 2]); k.push(((i % PG) + .5) / PG * 2 - 1, ((i / PG | 0) + .5) / PG * 2 - 1); }
      const g = geo({ position: [p, 3], normal: [n2, 3], color: [c, 3], aClip: [k, 2] }), m = patch(basic ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }), true), q = new T.Points(g, m); q.frustumCulled = false; q.receiveShadow = true; scene.add(q); shoot(); const gl = R.getContext(), rows = Math.ceil(tot / PG), buf = new Uint8Array(PG * rows * 4); gl.readPixels(0, 0, PG, rows, gl.RGBA, gl.UNSIGNED_BYTE, buf); scene.remove(q); i = 0; for (const a of l) { a.rgb = []; for (let j = 0; j < a.p.length / 3; j++, i++) a.rgb.push(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]); } } };
  lit(props); lit(glass);

  // 6) 구역마다 한 덩어리로
  const groups = new Map(), grp = (ch, pg) => { const k = ch + '|' + pg; if (!groups.has(k)) groups.set(k, { pg, p: [], u: [], c: [], i: [] }); return groups.get(k); }, pageOf = {}; pages.forEach((l, i) => l.forEach(q => { pageOf[q.ch] = i; }));
  const near = (ch) => { if (pageOf[ch] != null) return pageOf[ch]; const [a, b] = ch.split(',').map(Number); let best = 0, bd = 1e9; for (const k in pageOf) { const [c, d] = k.split(',').map(Number), e = Math.hypot(a - c, b - d); if (e < bd) { bd = e; best = pageOf[k]; } } return best; };
  pages.forEach((l, i) => l.forEach(q => { const a = grp(q.ch, i), s = a.p.length / 3; for (const [f, g] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { a.p.push(q.bl[0] + q.r[0] * q.w * f, q.bl[1] + q.h * g, q.bl[2] + q.r[1] * q.w * f); a.u.push((q.x + q.pw * f) / PG, (q.y + q.ph * g) / PG); a.c.push(255, 255, 255); } a.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }));
  const addP = (a, q) => { const s = a.p.length / 3; a.p.push(...q.p); a.c.push(...q.rgb); for (let j = 0; j < q.p.length / 3; j++) a.u.push(10 / PG, 10 / PG); for (const k of q.i) a.i.push(s + k); };
  for (const q of props) addP(grp(q.ch, near(q.ch)), q); const ga = { pg: -1, p: [], u: [], c: [], i: [] }; for (const q of glass) addP(ga, q); const all = [...groups.values(), ga], nv = all.reduce((s, a) => s + a.p.length / 3, 0), ni = all.reduce((s, a) => s + a.i.length, 0);
  const pos = new Int16Array(nv * 4), uv = new Uint16Array(nv * 2), col = new Uint8Array(nv * 4), idx = new Uint16Array(ni), Q = 500, chunks = []; let vb = 0, ib = 0, over = 0;
  for (const a of all) { const c = a.p.length / 3; if (c > 65535) throw new Error('구역이 너무 큼 ' + c); for (let j = 0; j < c; j++) { [a.p[j * 3] - cx, a.p[j * 3 + 1], a.p[j * 3 + 2] - cz].forEach((x, k) => { const r = Math.round(x * Q); if (Math.abs(r) > 32767) over++; pos[(vb + j) * 4 + k] = Math.max(-32767, Math.min(32767, r)); }); uv[(vb + j) * 2] = Math.round(a.u[j * 2] * 65535); uv[(vb + j) * 2 + 1] = Math.round(a.u[j * 2 + 1] * 65535); col.set([a.c[j * 3], a.c[j * 3 + 1], a.c[j * 3 + 2], 255], (vb + j) * 4); } idx.set(a.i, ib); chunks.push([a.pg, vb, c, ib, a.i.length]); vb += c; ib += a.i.length; }

  // 7) 걷는 칸(몸이 막힘)·카메라 칸(건물만)
  const CS = .25, gx = wx(AREA.x0), gz = wz(AREA.y0), gw = Math.round((wx(AREA.x1) - gx) / CS), gh = Math.round((wz(AREA.y1) - gz) / CS);
  const grid = (r, extra) => { const c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.lineWidth = r * 2 / CS; const poly = (l) => { x.beginPath(); l.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] - gx) / CS, (q[1] - gz) / CS)); x.closePath(); x.fill(); if (r) x.stroke(); };
    for (const b of D.b) poly(b.p.map(q => [wx(b.c[0] + (q[0] - b.c[0]) * SG), wz(b.c[1] + (q[1] - b.c[1]) * SG)])); if (extra) for (const pt of solid) { pt.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = []; for (const l of [pt, [...pt].reverse()]) { const s = h.length; for (const q of l) { while (h.length >= s + 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); } poly(h); }
    const d = x.getImageData(0, 0, gw, gh).data, a = new Uint8Array(gw * gh); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 110 ? 1 : 0; return a; };
  const walk = grid(.27, true), tall = grid(.12, false), B = { tertiary: 24, secondary: 26, residential: 13, service: 10, living_street: 10 };
  const free = (x, z, r = 0) => { const i = Math.floor((x - gx) / CS), j = Math.floor((z - gz) / CS); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const p = i + a, q = j + b; if (p < 1 || q < 1 || p >= gw - 1 || q >= gh - 1 || walk[q * gw + p]) return false; } return true; };
  // 친구들이 오가는 길: 막힌 곳에서 자르고 짧은 것은 버림
  const paths = []; for (const r of D.r) { if (!B[r.c]) continue; let run = []; const end = () => { if (run.length > 14) paths.push(run.filter((_, i) => i % 2 === 0 || i === run.length - 1).map(q => q.map(t => +t.toFixed(2)))); run = []; }; for (let i = 1; i < r.p.length; i++) { const [ax, ay] = r.p[i - 1], [bx, by] = r.p[i], l = Math.hypot(bx - ax, by - ay), k = Math.max(1, Math.round(l / 4)); for (let s = 0; s < k; s++) { const x = wx(ax + (bx - ax) * s / k), z = wz(ay + (by - ay) * s / k); free(x, z, 1) ? run.push([x, z]) : end(); } } end(); }
  // 저절로 걷는 길: 큰 자리들을 넓은 곳 위주로 이음
  const key = [[1310, 950], [1297, 905], [1303, 828], [1255, 820], [1205, 822], [1200, 888], [1130, 921], [1076, 950], [1030, 968]], dist = new Float32Array(gw * gh).fill(99); { const qu = []; for (let i = 0; i < walk.length; i++) if (walk[i]) { dist[i] = 0; qu.push(i); } for (let h = 0; h < qu.length; h++) { const i = qu[h], x = i % gw; for (const [d, ok] of [[1, x < gw - 1], [-1, x > 0], [gw, i + gw < walk.length], [-gw, i >= gw]]) if (ok && dist[i + d] > dist[i] + 1) { dist[i + d] = dist[i] + 1; qu.push(i + d); } } }
  const cell = ([x, y]) => Math.floor((wz(y) - gz) / CS) * gw + Math.floor((wx(x) - gx) / CS), route = (a, b) => { const cost = new Float32Array(gw * gh).fill(1e9), from = new Int32Array(gw * gh).fill(-1), bk = [[a]]; cost[a] = 0; for (let c = 0; c < bk.length; c++) for (const i of bk[c] || []) { if (cost[i] < c) continue; if (i === b) { const o = []; for (let k = b; k >= 0; k = from[k]) o.push(k); return o.reverse(); } for (const d of [1, -1, gw, -gw, gw + 1, gw - 1, -gw + 1, -gw - 1]) { const j = i + d; if (j < 0 || j >= walk.length || walk[j]) continue; const w = c + (Math.abs(d) === 1 || Math.abs(d) === gw ? 10 : 14) + Math.max(0, 7 - dist[j]) * 6; if (w < cost[j]) { cost[j] = w; from[j] = i; (bk[w] || (bk[w] = [])).push(j); } } } return null; };
  const tour = []; for (let i = 1; i < key.length; i++) { const r = route(cell(key[i - 1]), cell(key[i])); if (!r) throw new Error('걷는 길이 끊김: ' + key[i]); tour.push(...r.filter((_, k) => k % 6 === 0).map(k => [+(gx + (k % gw + .5) * CS).toFixed(2), +(gz + ((k / gw | 0) + .5) * CS).toFixed(2)])); }
  const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, bits = (a) => { const u = new Uint8Array(Math.ceil(a.length / 8)); a.forEach((q, i) => { if (q) u[i >> 3] |= 1 << (i & 7); }); return b64(u); };
  const f1 = (l) => l.map(q => q.map(t => +t.toFixed(1)));
  out.bin = [b64(pos), b64(uv), b64(col), b64(idx)]; out.meta = { v: 1, U, O: [1090, 930], c: [+cx.toFixed(3), +cz.toFixed(3)], q: Q, nv, ni, chunks, pages: pages.length, ground: out.ground.map(g => g.b.map((t, i) => +(i % 2 ? wz(t) : wx(t)).toFixed(3))), grid: { x: gx, z: gz, s: CS, w: gw, h: gh, walk: bits(walk), tall: bits(tall) }, lamps: LP.map(([x, y]) => [+wx(x).toFixed(2), +wz(y).toFixed(2)]), paths, tour, map: { a: [AREA.x0, AREA.y0, AREA.x1, AREA.y1], r: D.r.filter(r => B[r.c]).map(r => [B[r.c], f1(r.p)]), b: D.b.map(b => f1(b.p.map((q) => q.map((t, k) => b.c[k] + (t - b.c[k]) * SG)))), h: D.b.map(b => +(b.h || 2).toFixed(1)), g: D.g.map(f1) } };
  out.info = { quads: quads.length, props: props.length, odd, over, scale: +scale.toFixed(3), tris: ni / 3, nv, chunks: chunks.length, biggest: Math.max(...chunks.map(c => c[2])), lamps: LP.length, paths: paths.length, tour: tour.length };
  return out;
}
