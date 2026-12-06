// items.js — 캐릭터 꾸미기 아이템 3D (모자·얼굴·옷·손·효과 + 2차: 눈·입·무늬·등·신발·펫)
// 슬롯/아이템 목록은 catalog.js(순수 데이터)에서 온다. 이 파일은 clay.js 를 import 하지 않는다
// (clay.js → items.js 한 방향). clay.js 의 buildAvatar 가 clayKit 결과(k)를 넘겨 준다.
//   addItems(THREE, av, spec, k)      — buildAvatar 결과 av 에 spec(v2)의 아이템을 붙인다
//   teamScarf(THREE, av, color, k)    — 팀색 목도리 (팀전 + 옷 없음일 때)
//   customEye / customMouth / patternMaterial — clay.js 가 얼굴·몸을 만들 때 부른다 (눈·입은 평소 표정, 반응 표정이 우선)
//   펫은 av.group 의 자식 'pet'(av.pet) — 그 안의 'petBody' 가 스스로 통통 뛴다. 무대는 'pet' 위치만 살짝 움직이면 된다
import { ITEM_SLOTS, SLOTS, VEST_COLORS } from './catalog.js';

export { ITEM_SLOTS, SLOTS };
const A = .70, B = .66, C = .64, PI = Math.PI;
const IDS = Object.fromEntries(SLOTS.map(k => [k, new Set(ITEM_SLOTS[k].map(i => i.id))]));

/** spec(v2) 에서 아이템 필드만 정리 */
export function normItems(it) {
  it = it || {};
  const o = {};
  for (const k of SLOTS) o[k] = IDS[k].has(it[k]) ? it[k] : 'none';
  o.vestColor = typeof it.vestColor === 'string' && /^#[0-9a-f]{6}$/i.test(it.vestColor) ? it.vestColor.toLowerCase() : VEST_COLORS[0];
  const n = Number.parseInt(it.vestNum, 10);
  o.vestNum = Number.isFinite(n) && n >= 0 && n <= 99 ? n : 7;
  return o;
}
function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = s => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}
const darker = (h, t = .2) => mix(h, '#2b1f2e', t);

// ---------- 동물별 맞춤값 (clay.js cfg를 옮겨 적은 값 + 아이템용 보정) ----------
const FIT = {
  bear: { eyeY: .10, neck: -.42, must: [-.205, .115], hat: { y: .02 } },
  bunny: { mouthY: -.15, neck: -.31, must: [-.115, .025], hat: { s: .94, z: .07, rx: .12 }, band: [.29, .3] },
  cat: { neck: -.32, must: [-.11, .025] },
  penguin: { cheekX: .38, neck: -.33, must: [-.135, .055], slabLift: .055, beak: true },
  chick: { neck: -.31, must: [-.135, .055], beak: true, hat: { y: .04 } },
  frog: { cheekX: .42, cheekY: -.04, neck: -.33, must: [-.06, .02], slabLift: .05, hat: { s: .72, y: -.02, z: -.2, rx: -.32 }, crownY: .3, band: [-.02, .3], frog: true },
  pig: { eyeY: .13, neck: -.37, must: [-.255, .045], hat: { y: .02 } },
  panda: { neck: -.37, must: [-.21, .1] },
  fox: { neck: -.4, must: [-.205, .11], slabLift: .02, hat: { y: .02 } },
  hamster: { neck: -.37, must: [-.12, .025], slabLift: .05 },
  koala: { eyeX: .27, eyeY: .1, cheekX: .42, neck: -.37, must: [-.235, .07], hat: { y: .04 }, crownSpan: 1.05 },
  tiger: { neck: -.36, must: [-.155, .075], band: [.3, .27] },
};
function fitOf(an) {
  const d = FIT[an] || {};
  return Object.assign({ eyeX: .23, eyeY: .07, cheekX: .4, cheekY: -.1, mouthY: -.14, neck: -.32, must: [-.11, .02], slabLift: 0, crownY: .43, crownSpan: 1.5, band: [.26, .32] },
    d, { hat: Object.assign({ s: 1, y: 0, z: 0, rx: 0, rz: 0 }, d.hat) });
}

// ---------- geometry helpers ----------
const bodyR = y => A * Math.sqrt(Math.max(0, 1 - y * y / (B * B)));
const bodyRz = y => C * Math.sqrt(Math.max(0, 1 - y * y / (B * B)));

function kit(T, k) {
  const G = (key, f) => k.G('it:' + key, f), Mt = (key, f) => k.Mt('it:' + key, f);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const Z = V(0, 0, 1);
  const surf = (x, y, side = 1) => {
    const t = Math.max(0, 1 - x * x / (A * A) - y * y / (B * B)), z = side * C * Math.sqrt(t);
    return { p: V(x, y, z), n: V(x / (A * A), y / (B * B), z / (C * C)).normalize() };
  };
  const sphP = (lon, lat, lift = 0) => {
    const dx = Math.sin(lon) * Math.cos(lat), dy = Math.sin(lat), dz = Math.cos(lon) * Math.cos(lat);
    const n = V(dx / A, dy / B, dz / C).normalize();
    return { p: V(A * dx, B * dy, C * dz).addScaledVector(n, lift), n };
  };
  const ll = (x, y) => {
    const t = Math.max(0, 1 - x * x / (A * A) - y * y / (B * B)), z = C * Math.sqrt(t);
    return { lon: Math.atan2(x / A, z / C), lat: Math.asin(Math.max(-1, Math.min(1, y / B))) };
  };
  const mk = (geo, mat, p, s, r) => {
    const m = new T.Mesh(geo, mat);
    if (p) m.position.set(p[0], p[1], p[2]);
    if (s != null) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(s[0], s[1], s[2]);
    if (r) m.rotation.set(r[0], r[1], r[2]);
    return m;
  };
  const face = (obj, p, n, spin = 0) => { obj.position.copy(p); obj.quaternion.setFromUnitVectors(Z, n.clone().normalize()); if (spin) obj.rotateZ(spin); return obj; };
  const stick = (obj, x, y, lift = 0, spin = 0) => { const { p, n } = surf(x, y); return face(obj, p.addScaledVector(n, lift), n, spin); };

  // tapered tube along a curve: rf(t) radius
  const tube = (pts, rf, seg = 48, rad = 14) => {
    const curve = new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(p[0], p[1], p[2])));
    const fr = curve.computeFrenetFrames(seg, false), pos = [], nor = [], idx = [], uv = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, P = curve.getPointAt(t), N = fr.normals[i], Bn = fr.binormals[i], r = typeof rf === 'function' ? rf(t) : rf;
      for (let j = 0; j <= rad; j++) {
        const a = j / rad * PI * 2, c = Math.cos(a), s = Math.sin(a);
        const nx = -c * N.x + s * Bn.x, ny = -c * N.y + s * Bn.y, nz = -c * N.z + s * Bn.z;
        pos.push(P.x + r * nx, P.y + r * ny, P.z + r * nz); nor.push(nx, ny, nz); uv.push(t, j / rad);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
      const a = i * (rad + 1) + j, b = (i + 1) * (rad + 1) + j; idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return g;
  };
  // soft clay patch that hugs the body ellipsoid (height field, edges dip into the body)
  const slab = o => {
    const n = o.segs || 64, pos = [], uv = [], idx = [], ca = Math.cos(o.rot || 0), sa = Math.sin(o.rot || 0), edge = o.edge ?? .45;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, v = j / n * 2 - 1, lx = u * o.w / 2, ly = v * o.h / 2;
      const x = lx * ca - ly * sa, y = lx * sa + ly * ca;
      const lat = o.lat + y / B, lon = o.lon + x / (A * Math.max(.3, Math.cos(lat)));
      const e = o.shape(u, v, lx, ly);
      let h;
      if (e < 1) { const q = e <= 1 - edge ? 0 : (e - (1 - edge)) / edge; h = (o.liftF ? o.liftF(u, v) : (o.lift || 0)) + o.t * Math.sqrt(Math.max(0, 1 - q * q)); }
      else h = -.035;
      const { p } = sphP(lon, lat, h * (o.scaleLift || 1));
      pos.push(p.x, p.y, p.z); uv.push((u + 1) / 2, (v + 1) / 2);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    const g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals(); return g;
  };
  const se = (nn = 5) => (u, v) => Math.pow(Math.pow(Math.abs(u), nn) + Math.pow(Math.abs(v), nn), 1 / nn);
  const lathe = (key, pts, seg = 40, ps = 0, pl = PI * 2) => G('la' + key, () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg, ps, pl));
  const ringGeo = (R, tube_, arc = PI * 2, rs = 14, ts = 64) => G(`ri${R.toFixed(3)}|${tube_}|${arc.toFixed(3)}`, () => new T.TorusGeometry(R, tube_, rs, ts, arc));
  // horizontal ring around the body at height y (front of arc = +z)
  const ring = (R, tb, mat, y, zs = C / A, arc = PI * 2, rot = 0) => { const m = mk(ringGeo(R, tb, arc), mat, [0, y, 0], [1, zs, 1], [PI / 2, 0, 0]); if (rot) m.rotation.z = rot; return m; };
  const extr = (key, shapeF, depth = .25, bev = .1) => G('ex' + key, () => {
    const g = new T.ExtrudeGeometry(shapeF(), { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * .8, bevelSegments: 4, curveSegments: 16 });
    g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
  });
  const heartPath = (P, s = 1, dy = 0) => {
    P.moveTo(0, (-.95 + dy) * s); P.bezierCurveTo(-.3 * s, (-.62 + dy) * s, -1.05 * s, (-.25 + dy) * s, -1.05 * s, (.3 + dy) * s);
    P.bezierCurveTo(-1.05 * s, (.85 + dy) * s, -.4 * s, (1.05 + dy) * s, 0, (.55 + dy) * s);
    P.bezierCurveTo(.4 * s, (1.05 + dy) * s, 1.05 * s, (.85 + dy) * s, 1.05 * s, (.3 + dy) * s);
    P.bezierCurveTo(1.05 * s, (-.25 + dy) * s, .3 * s, (-.62 + dy) * s, 0, (-.95 + dy) * s); return P;
  };
  const starPath = (P, ro = 1, ri = .5) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? ri : ro, a = PI / 2 + i * PI / 5; i ? P.lineTo(Math.cos(a) * r, Math.sin(a) * r) : P.moveTo(Math.cos(a) * r, Math.sin(a) * r); } P.closePath(); return P; };
  const rrPath = (P, w, h, r) => { const x = -w / 2, y = -h / 2; P.moveTo(x + r, y); P.lineTo(x + w - r, y); P.quadraticCurveTo(x + w, y, x + w, y + r); P.lineTo(x + w, y + h - r); P.quadraticCurveTo(x + w, y + h, x + w - r, y + h); P.lineTo(x + r, y + h); P.quadraticCurveTo(x, y + h, x, y + h - r); P.lineTo(x, y + r); P.quadraticCurveTo(x, y, x + r, y); return P; };
  const sparkPath = (P, r = 1, w = .16) => { P.moveTo(0, r); P.quadraticCurveTo(w, w, r, 0); P.quadraticCurveTo(w, -w, 0, -r); P.quadraticCurveTo(-w, -w, -r, 0); P.quadraticCurveTo(-w, w, 0, r); return P; };
  const heartGeo = () => extr('heart', () => heartPath(new T.Shape()), .35, .14);
  const ringShape = (key, outer, inner) => extr('rs' + key, () => { const s = outer(new T.Shape()); s.holes.push(inner(new T.Path())); return s; }, .22, .08);

  // materials
  const M = {
    clay: h => k.clay(h), gloss: h => k.gloss(h), std: (h, r) => k.std(h, r), gold: () => k.gold(),
    clay2: (h, side = T.DoubleSide) => Mt('c2' + h + side, () => new T.MeshPhysicalMaterial({ color: new T.Color(h), roughness: .72, metalness: 0, sheen: .8, sheenRoughness: .5, sheenColor: new T.Color('#ffffff'), envMapIntensity: .5, side })),
    tint: (h, op = .35) => Mt('tint' + h + op, () => new T.MeshPhysicalMaterial({ color: new T.Color(h), roughness: .05, clearcoat: 1, transparent: true, opacity: op, depthWrite: false, envMapIntensity: 1 })),
    glass: () => Mt('glass', () => new T.MeshPhysicalMaterial({ color: new T.Color('#eaf6ff'), roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: .15, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.6 })),
    glow: (h, op = .85, ei = .9) => Mt('glow' + h + op + ei, () => new T.MeshStandardMaterial({ color: new T.Color(h), emissive: new T.Color(h), emissiveIntensity: ei, roughness: .6, transparent: true, opacity: op, depthWrite: false })),
    silver: () => Mt('silver', () => new T.MeshPhysicalMaterial({ color: new T.Color('#d3d7e3'), roughness: .3, metalness: .55, clearcoat: .6, envMapIntensity: 1.1 })),
    tex: (key, draw, w, h, opts = {}) => Mt('tx' + key, () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      if (opts.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
      return new T.MeshPhysicalMaterial({ map: t, roughness: .72, metalness: 0, sheen: .6, sheenRoughness: .5, sheenColor: new T.Color('#ffffff'), envMapIntensity: .5, side: opts.side || T.FrontSide });
    }),
  };
  return { T, k, G, Mt, V, Z, surf, sphP, ll, mk, face, stick, tube, slab, se, lathe, ring, ringGeo, extr, heartPath, starPath, rrPath, sparkPath, heartGeo, ringShape, M, sph: k.sph(24), sph40: k.sph(40) };
}

// ---------- 모자 (pivot = 정수리 (0,B,0), 동물별 s/y/z/rx로 보정) ----------
function dome(c, mat, th, sc, lift) { return c.mk(c.G('dome' + th, () => new c.T.SphereGeometry(1, 44, 22, 0, PI * 2, 0, th)), mat, [0, -B + lift, 0], [A * sc, B * sc, C * sc]); }
// 머리 윗부분을 감싸는 반구: 높이 yr(절대)에서 테두리, 반지름 = 그 높이 몸통 반경 × sx, 높이 ry
function halfDome(c, mat, yr, sx, ry) { return c.mk(c.G('hdome', () => new c.T.SphereGeometry(1, 48, 20, 0, PI * 2, 0, PI / 2)), mat, [0, yr - B, 0], [bodyR(yr) * sx, ry, bodyRz(yr) * sx]); }
function domeRim(th, sc, lift) { return { y: -B + lift + B * sc * Math.cos(th), r: A * sc * Math.sin(th) }; }

// 털모자·야구모자: 예전 clay.js ACC 모양 그대로 (core 좌표, 개구리만 작게)
// 개구리는 눈이 머리 위에 있어 core 좌표에 두면 머리에 묻힌다 → 다른 모자처럼 정수리 pivot(H, 동물별 보정)에 붙인다
function coreHat(c, ctx, H) {
  const g = new c.T.Group();
  if (ctx.an === 'frog') { g.position.y = -B + .04; H.add(g); return g; }
  ctx.core.add(g); ctx.roots.hat.push(g); return g;
}
const HATS = {
  beanie(c, H, ctx) {
    const g = coreHat(c, ctx, H), m = c.M.clay('#ff7aa2'), w = c.M.clay('#fff4e6');
    g.add(c.mk(c.G('bdome', () => new c.T.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI / 2.4)), m, [0, .12, 0], [A * 1.04, B * 1.06, C * 1.08]));
    g.add(c.mk(c.k.torus(.66, .075), w, [0, .3, 0], [1, 1, .95], [PI / 2, 0, 0]));
    g.add(c.mk(c.k.sph(20), w, [0, .85, 0], .14));
  },
  cap(c, H, ctx) {
    const g = coreHat(c, ctx, H), m = c.M.clay('#3d8bff');
    g.add(c.mk(c.G('cdome', () => new c.T.SphereGeometry(1, 28, 12, 0, PI * 2, 0, PI / 2.6)), m, [0, .18, 0], [A * 1.03, B * 1.0, C * 1.05]));
    g.add(c.mk(c.k.cyl(.32, .32, .04, 24), m, [0, .42, .5], [1, 1, .75], [.15, 0, 0]));
    g.add(c.mk(c.k.sph(20), c.M.clay('#ffffff'), [0, .84, 0], .05));
  },
  beret(c, H) {
    const m = c.M.clay('#ff7a8a'), g = new c.T.Group(); g.position.set(-.02, -.05, -.02); g.rotation.set(-.08, 0, .24); H.add(g);
    g.add(c.mk(c.sph40, m, [0, 0, 0], [.5, .16, .48]));
    g.add(c.mk(c.ringGeo(.4, .045), c.M.clay('#e95c70'), [0, -.07, 0], [1, .93, 1], [PI / 2, 0, 0]));
    g.add(c.mk(c.k.cap(.03, .05), m, [0, .17, 0]));
  },
  party(c, H) {
    const g = new c.T.Group(); g.position.set(.04, -.08, .04); g.rotation.set(.1, 0, -.22); g.scale.setScalar(1.22); H.add(g);
    const cone = c.lathe('party', [[0, 0], [.22, 0], [.215, .04], [.15, .25], [.08, .44], [.03, .56], [0, .58]], 40);
    g.add(c.mk(cone, c.M.clay('#8f87ff')));
    const dots = ['#ffd43b', '#ff8fb1', '#5fd3be', '#ffffff'];
    for (let i = 0; i < 9; i++) {
      const y = .08 + (i % 3) * .14, a = i * 2.1 + (i % 3) * .5, r = .215 - y * .33;
      g.add(c.face(c.mk(c.sph, c.M.clay(dots[i % 4]), null, [.032, .032, .012]), c.V(Math.sin(a) * r, y, Math.cos(a) * r), c.V(Math.sin(a), .35, Math.cos(a))));
    }
    g.add(c.mk(c.ringGeo(.215, .035), c.M.clay('#ffd43b'), [0, .02, 0], 1, [PI / 2, 0, 0]));
    g.add(c.mk(c.sph, c.M.clay('#ff8fb1'), [0, .6, 0], .075));
  },
  wizard(c, H) {
    const pm = c.M.clay('#6f60ea'), g = new c.T.Group(); g.position.set(0, -.04, 0); g.rotation.set(-.06, 0, .05); H.add(g);
    const brim = c.lathe('wbrim', [[.25, -.12], [.6, -.135], [.67, -.115], [.665, -.085], [.6, -.075], [.25, -.07]], 56);
    g.add(c.mk(brim, pm, null, [1, 1, .93]));
    const cone = c.k.G('it:wcone', () => c.tube([[0, -.12, 0], [0, .12, -.01], [.0, .34, -.03], [.08, .5, -.06], [.24, .6, -.08]], t => .40 * Math.pow(1 - t, 1.15) + .012, 56, 28));
    g.add(c.mk(cone, pm, null, [1, 1, .93]));
    g.add(c.mk(c.ringGeo(.38, .04), c.M.clay('#ffd43b'), [0, -.03, 0], [1, .93, 1], [PI / 2, 0, 0]));
    g.add(c.mk(c.k.star(1, .45, .3), c.M.gold(), [-.06, .14, .27], .07, [-.35, 0, .2]));
    g.add(c.mk(c.k.star(1, .45, .3), c.M.gold(), [.12, .28, .16], .045, [-.5, .4, -.3]));
    g.add(c.mk(c.sph, c.M.gold(), [.255, .6, -.08], .035));
  },
  chef(c, H) {
    const w = c.M.clay('#fffdf8'), g = new c.T.Group(); g.position.set(0, -.02, -.01); g.rotation.set(-.08, 0, -.04); H.add(g);
    g.add(c.mk(c.k.cyl(.44, .47, .2, 40), w, [0, -.06, 0], [1, 1, .94]));
    for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; g.add(c.mk(c.k.cap(.022, .12), c.M.clay('#f4eee6'), [Math.sin(a) * .458, -.06, Math.cos(a) * .458 * .94])); }
    g.add(c.mk(c.sph40, w, [0, .25, 0], [.34, .25, .32]));
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + .3; g.add(c.mk(c.sph40, w, [Math.sin(a) * .3, .14, Math.cos(a) * .27], .21)); }
  },
  bucket(c, H) {
    const m = c.M.clay('#ffcc4d'), yr = .4, R = bodyR(yr) * 1.1, ry = .4;
    H.add(halfDome(c, m, yr, 1.1, ry));
    const y = yr - B, Rz = R * C / A;
    const brim = c.lathe('bbrim', [[R - .05, y + .03], [R + .25, y - .1], [R + .28, y - .075], [R + .26, y - .05], [R - .03, y + .07]], 64);
    H.add(c.mk(brim, m, null, [1, 1, C / A]));
    H.add(c.ring(R + .012, .05, c.M.clay('#ff8a65'), y + .07));
    const fl = new c.T.Group(); c.face(fl, c.V(R * .55, y + .1, Rz * .86), c.V(.55, .1, .85)); H.add(fl);
    for (let i = 0; i < 5; i++) { const a = i * PI * .4; fl.add(c.mk(c.sph, c.M.clay('#ffffff'), [Math.cos(a) * .05, Math.sin(a) * .05, 0], [.045, .045, .022])); }
    fl.add(c.mk(c.sph, c.M.clay('#ffd54a'), [0, 0, .015], .028));
  },
  grad(c, H) {
    const m = c.M.clay('#3f4170'), yr = .44, ry = .3;
    H.add(halfDome(c, m, yr, 1.08, ry)); H.add(c.ring(bodyR(yr) * 1.08, .035, m, yr - B));
    const g = new c.T.Group(); g.position.set(0, yr - B + ry - .015, 0); g.rotation.set(-.1, PI / 4, 0); H.add(g);
    g.add(c.mk(c.k.rbox(.92, .06, .92, .025), m));
    g.add(c.mk(c.sph, c.M.clay('#ffc93c'), [0, .04, 0], [.045, .025, .045]));
    const cord = c.tube([[0, .045, 0], [.25, .04, .25], [.43, .02, .43], [.47, -.15, .47], [.47, -.25, .47]], .012, 30, 8);
    g.add(c.mk(cord, c.M.clay('#ffc93c')));
    g.add(c.mk(c.lathe('tassel', [[0, 0], [.03, -.01], [.05, -.12], [0, -.13]], 18), c.M.clay('#ffc93c'), [.47, -.25, .47]));
  },
  santa(c, H) {
    const red = c.M.clay('#f2424f'), w = c.M.clay('#fffaf3'), yr = .36, R = bodyR(yr) * 1.07, ry = .5;
    H.add(halfDome(c, red, yr, 1.07, ry));
    H.add(c.ring(R + .01, .085, w, yr - B + .02));
    const top = yr - B + ry;
    const tip = c.k.G('it:santatip2', () => c.tube([[0, -.12, 0], [.02, .04, -.03], [.14, .14, -.07], [.3, .09, -.09], [.4, -.06, -.07]], t => .3 * Math.pow(1 - t, .9) + .03, 48, 24));
    const tg = new c.T.Group(); tg.position.y = top; H.add(tg); tg.add(c.mk(tip, red));
    tg.add(c.mk(c.sph40, w, [.42, -.09, -.065], .1));
  },
  pirate(c, H) {
    const m = c.M.clay('#3a3346'), yr = .42, R = bodyR(yr) * 1.08, ry = .4, y = yr - B;
    H.add(halfDome(c, m, yr, 1.08, ry));
    const def = (x, yy, z) => {
      const r = Math.hypot(x, z) || 1e-6, ph = Math.atan2(x, z), sOut = Math.max(0, r - R), kk = Math.pow((1 - Math.cos(3 * ph)) / 2, .8);
      const rr = R + sOut * (1 - .78 * kk) * (1 + .3 * Math.pow(1 - kk, 3)) + Math.min(0, r - R);
      return [x / r * rr, yy + sOut * kk * 1.05, z / r * rr * C / A];
    };
    const brim = c.G('tricorn2', () => {
      const g = new c.T.LatheGeometry([[R - .08, y], [R + .24, y - .025], [R + .27, y + .005], [R + .24, y + .035], [R - .08, y + .05]].map(p => new c.T.Vector2(p[0], p[1])), 120);
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const [x, yy, z] = def(P.getX(i), P.getY(i), P.getZ(i)); P.setXYZ(i, x, yy, z); }
      g.computeVertexNormals(); return g;
    });
    H.add(c.mk(brim, m));
    const trim = []; for (let i = 0; i <= 96; i++) { const ph = i / 96 * PI * 2, r = R + .27; trim.push(def(Math.sin(ph) * r, y + .005, Math.cos(ph) * r)); }
    trim.pop(); H.add(c.mk(c.G('tritrim', () => { const cv = new c.T.CatmullRomCurve3(trim.map(p => c.V(...p)), true); return new c.T.TubeGeometry(cv, 160, .02, 8, true); }), c.M.gold()));
    const e = new c.T.Group(); e.position.set(0, y + .17, bodyRz(yr) * 1.08 + .005); e.rotation.x = -.5; H.add(e);
    e.add(c.mk(c.sph, c.M.clay('#fffaf3'), [0, .01, 0], [.075, .065, .03]));
    e.add(c.mk(c.sph, c.M.clay('#fffaf3'), [0, -.045, 0], [.045, .03, .025]));
    [-1, 1].forEach(s => { e.add(c.mk(c.sph, c.M.gloss('#3a3346'), [s * .027, .015, .026], [.018, .02, .01]));
      e.add(c.mk(c.k.cap(.014, .16), c.M.clay('#fffaf3'), [0, -.01, -.012], 1, [0, 0, s * .8])); });
  },
  helmet(c, H, ctx) {
    // 동물 머리(귀 포함) 크기에 맞춰 유리 돔 크기를 정한다 → core 좌표계에 직접 붙임
    const hb = ctx.headBox, cy = .16, collarY = -.3;
    const ry = Math.max(.86, hb.top - cy + .26); let rx = .86, rz = .8;
    hb.pts.forEach(([x, y, z]) => { if (y < collarY) return; const k = Math.sqrt(Math.max(.08, 1 - ((y - cy) / ry) ** 2)); rx = Math.min(1.02, Math.max(rx, Math.abs(x) / k + .04)); if (z > -.5) rz = Math.min(.95, Math.max(rz, Math.abs(z) / k + .04)); });
    const ct = (collarY - cy) / ry, th = Math.acos(Math.max(-.99, ct)), ringR = rx * Math.sin(th);
    const g = new c.T.Group(); ctx.core.add(g); ctx.roots.hat.push(g);
    g.add(c.mk(c.G(`hdome${th.toFixed(3)}`, () => new c.T.SphereGeometry(1, 48, 28, 0, PI * 2, 0, th)), c.M.glass(), [0, cy, 0], [rx, ry, rz]));
    const w = c.M.clay('#f6f3ff');
    g.add(c.ring(Math.max(ringR, bodyR(collarY) + .04), .1, w, collarY + .02, rz / rx));
    g.add(c.ring(Math.max(ringR, bodyR(collarY) + .04) + .02, .03, c.M.clay('#8f87ff'), collarY + .07, rz / rx));
    [-1, 1].forEach(s => g.add(c.mk(c.sph, c.M.gloss(s < 0 ? '#ff6b8a' : '#5fd3be'), [s * (ringR + .04) * .72, collarY + .05, (ringR + .04) * .7 * rz / rx], .045)));
    const hl = c.tube([[-rx * .55, cy + ry * .55, rz * .55], [-rx * .3, cy + ry * .78, rz * .52], [-rx * .02, cy + ry * .9, rz * .4]], t => .03 * Math.sin(PI * Math.min(.98, Math.max(.02, t))) + .004, 24, 8);
    g.add(c.mk(hl, c.M.glow('#ffffff', .7, .4)));
  },
  flowercrown(c, H, ctx) {
    const f = ctx.f, y = f.crownY, rx = bodyR(y), rz = bodyRz(y), g = new c.T.Group(); ctx.core.add(g); ctx.roots.hat.push(g);
    g.add(c.ring(rx + .005, .022, c.M.clay('#6cc47e'), y));
    const cols = ['#ffb3c7', '#fff1a8', '#c9b8ff', '#ffc9a8'], span = f.crownSpan, N = Math.round(span * 4.2) * 2 + 1;
    for (let i = 0; i < N; i++) {
      const a = -span + i / (N - 1) * span * 2, big = i % 2 === 0;
      const p = c.V(rx * Math.sin(a), y, rz * Math.cos(a)), n = c.V(p.x / (A * A), p.y / (B * B), p.z / (C * C)).normalize();
      if (big) {
        const fl = new c.T.Group(); c.face(fl, p.clone().addScaledVector(n, .035), n, a * .3); g.add(fl);
        const pm = c.M.clay(cols[(i / 2) % cols.length]);
        for (let j = 0; j < 5; j++) { const b = j * PI * .4; fl.add(c.mk(c.sph, pm, [Math.cos(b) * .065, Math.sin(b) * .065, 0], [.06, .06, .03])); }
        fl.add(c.mk(c.sph, c.M.clay('#ffd54a'), [0, 0, .025], .035));
      } else {
        const lf = new c.T.Group(); c.face(lf, p.clone().addScaledVector(n, .02), n, PI / 2 + .5); g.add(lf);
        lf.add(c.mk(c.sph, c.M.clay('#7fd28a'), [0, 0, 0], [.06, .028, .02]));
      }
    }
  },
  bunnyband(c, H, ctx) {
    const f = ctx.f, g = new c.T.Group(); ctx.core.add(g); ctx.roots.hat.push(g);
    const zc = -.04, pm = c.M.clay('#ff8fb1'), pts = [];
    for (let i = 0; i <= 16; i++) { const a = .08 * PI + i / 16 * .84 * PI; pts.push([Math.cos(a) * (A * Math.sqrt(1 - zc * zc / (C * C)) + .025), Math.sin(a) * (B + .025), zc]); }
    g.add(c.mk(c.tube(pts, .035, 64, 10), pm));
    const w = c.M.clay('#fff6f0'), pk = c.M.clay('#ffb3c6');
    const [ex, ey] = f.band;
    [-1, 1].forEach(s => {
      const e = new c.T.Group(); e.position.set(s * ex, B * Math.sqrt(Math.max(0, 1 - ex * ex / (A * A))) - .03 + (f.frog ? .03 : 0), zc); e.rotation.z = -s * .22; g.add(e);
      if (s > 0) {
        e.add(c.mk(c.k.cap(.085, .14), w, [0, .14, 0], [1, 1, .6]));
        e.add(c.mk(c.k.cap(.05, .1), pk, [0, .14, .035], [1, 1, .4]));
        const up = new c.T.Group(); up.position.set(0, .27, 0); up.rotation.set(-.2, 0, -1.0); e.add(up);
        up.add(c.mk(c.k.cap(.085, .12), w, [0, .1, 0], [1, 1, .6])); up.add(c.mk(c.k.cap(.05, .08), pk, [0, .1, .035], [1, 1, .4]));
      } else {
        e.add(c.mk(c.k.cap(.085, ey), w, [0, ey / 2 + .08, 0], [1, 1, .6]));
        e.add(c.mk(c.k.cap(.05, ey - .06), pk, [0, ey / 2 + .08, .035], [1, 1, .4]));
      }
    });
  },
  tiara(c, H) {
    const gm = c.M.gold(), g = new c.T.Group(); g.position.set(0, -.13, .02); g.rotation.x = -.2; g.scale.setScalar(1.15); H.add(g);
    const R = .38, zs = .92, span = 1.25;
    g.add(c.mk(c.ringGeo(R, .026, span * 2, 10, 48), gm, [0, 0, 0], [1, zs, 1], [PI / 2, 0, PI / 2 - span]));
    const tips = [[-.9, .07], [-.45, .11], [0, .17], [.45, .11], [.9, .07]];
    tips.forEach(([a, h], i) => {
      const x = Math.sin(a) * R, z = Math.cos(a) * R * zs, sp = new c.T.Group(); sp.position.set(x, 0, z); sp.rotation.y = a; sp.rotation.x = -.15; g.add(sp);
      sp.add(c.mk(c.lathe('tsp' + h, [[0, 0], [.045, 0], [.03, h * .5], [.012, h], [0, h + .005]], 16), gm));
      sp.add(c.mk(c.sph, i === 2 ? c.M.gloss('#ff6f91') : c.M.gloss('#fffaf3'), [0, h + .015, 0], i === 2 ? .035 : .024));
    });
    const gem = new c.T.Group(); gem.position.set(0, .05, R * zs + .02); gem.rotation.x = -.15; g.add(gem);
    gem.add(c.mk(c.heartGeo(), c.M.gloss('#ff6f91'), [0, 0, 0], .045));
  },
};

// ---------- 얼굴 ----------
function eyeAt(c, an, f, s) {
  if (f.frog) { const ce = c.V(s * .3, .48, .14), d = c.V(s * .25, .35, 1).normalize(); return { p: ce.addScaledVector(d, .2), n: d }; }
  return c.surf(s * f.eyeX, f.eyeY);
}
function spectacles(c, ctx, o) {
  const { an, f } = ctx, g = new c.T.Group(); ctx.core.add(g); ctx.roots.face.push(g);
  const ends = [];
  [-1, 1].forEach(s => {
    const e = eyeAt(c, an, f, s), eg = new c.T.Group(); c.face(eg, e.p.clone().addScaledVector(e.n, o.lift ?? .05), e.n, o.spin ? s * o.spin : 0); g.add(eg);
    o.frame(eg, s); if (o.lens) o.lens(eg, s);
    eg.updateMatrix();
    ends.push({ s, inner: c.V(-s * o.R, o.by || 0, 0).applyMatrix4(eg.matrix), outer: c.V(s * o.R, o.by || 0, 0).applyMatrix4(eg.matrix), n: e.n });
  });
  if (o.bridge !== false) {
    const a = ends[0].inner, b = ends[1].inner, mid = a.clone().add(b).multiplyScalar(.5); mid.y += .025; mid.z += .02;
    g.add(c.mk(c.tube([a, mid, b], o.bt || .016, 16, 8), o.frameM));
  }
  if (o.temples) ends.forEach(({ s, outer }) => {
    const { lon, lat } = c.ll(outer.x * .98, outer.y);
    const pts = [outer]; for (let i = 1; i <= 4; i++) pts.push(c.sphP(lon + s * i * .3, lat + .02, .02).p);
    g.add(c.mk(c.tube(pts, .016, 24, 8), o.frameM));
  });
  return g;
}
const FACES = {
  glasses(c, ctx) {
    const fm = c.M.gloss('#8a5640');
    spectacles(c, ctx, { R: .145, frameM: fm, temples: true, frame: eg => eg.add(c.mk(c.ringGeo(.145, .022, PI * 2, 12, 40), fm)),
      lens: eg => eg.add(c.mk(c.G('lensc', () => new c.T.CircleGeometry(.135, 32)), c.M.tint('#d8efff', .28), [0, 0, .005])) });
  },
  sunglasses(c, ctx) {
    const fm = c.M.gloss('#ff5c8a');
    spectacles(c, ctx, { R: .17, frameM: fm, temples: true, lift: .06, spin: -.06, bt: .02,
      frame: eg => eg.add(c.mk(c.ringShape('sunf', P => c.rrPath(P, 1, .8, .34), P => c.rrPath(P, .8, .6, .26)), fm, [0, 0, 0], [.34, .34, .3])),
      lens: (eg, s) => { eg.add(c.mk(c.extr('sunl', () => c.rrPath(new c.T.Shape(), .84, .64, .28), .12, .06), c.M.gloss('#2c2336'), [0, 0, -.005], [.34, .34, .3]));
        eg.add(c.mk(c.k.cap(.012, .05), c.M.tint('#ffffff', .85), [-.06, .04, .03], 1, [0, 0, -.8])); } });
  },
  starglasses(c, ctx) {
    const fm = c.M.gloss('#ffc53d');
    spectacles(c, ctx, { R: .15, frameM: fm, lift: .06, by: .0, bt: .02,
      frame: (eg, s) => eg.add(c.mk(c.ringShape('starf', P => c.starPath(P, 1, .55), P => c.starPath(P, .66, .36)), fm, [0, 0, 0], [.2, .2, .25], [0, 0, s * .12])),
      lens: (eg, s) => eg.add(c.mk(c.G('starl', () => new c.T.ShapeGeometry(c.starPath(new c.T.Shape(), .7, .38))), c.M.tint('#a0d8ff', .3), [0, 0, -.01], .2, [0, 0, s * .12])) });
  },
  heartglasses(c, ctx) {
    const fm = c.M.gloss('#ff4f7b');
    spectacles(c, ctx, { R: .16, frameM: fm, lift: .06, bt: .02,
      frame: (eg, s) => eg.add(c.mk(c.ringShape('heartf', P => c.heartPath(P, 1), P => c.heartPath(P, .72, .02)), fm, [0, .0, 0], [.16, .16, .22], [0, 0, -s * .12])),
      lens: (eg, s) => eg.add(c.mk(c.G('heartl', () => new c.T.ShapeGeometry(c.heartPath(new c.T.Shape(), .78, .02))), c.M.tint('#ff9fc0', .38), [0, 0, -.01], .16, [0, 0, -s * .12])) });
  },
  monocle(c, ctx) {
    const { an, f } = ctx, gm = c.M.gold(), g = new c.T.Group(); ctx.core.add(g); ctx.roots.face.push(g);
    const e = eyeAt(c, an, f, 1), eg = new c.T.Group(); c.face(eg, e.p.clone().addScaledVector(e.n, .05), e.n); g.add(eg);
    eg.add(c.mk(c.ringGeo(.15, .024, PI * 2, 12, 40), gm)); eg.add(c.mk(c.G('lensm', () => new c.T.CircleGeometry(.14, 32)), c.M.tint('#e6f4ff', .3), [0, 0, .004]));
    eg.updateMatrix();
    const a = c.V(.1, -.11, 0).applyMatrix4(eg.matrix);
    const { lon, lat } = c.ll(a.x, a.y), pts = [a];
    for (let i = 1; i <= 4; i++) pts.push(c.sphP(lon + i * .12, lat - i * .12, .03 + .012 * i).p);
    const curve = new c.T.CatmullRomCurve3(pts), L = curve.getLength(), n = Math.floor(L / .022);
    for (let i = 1; i <= n; i++) g.add(c.mk(c.sph, gm, curve.getPointAt(i / n).toArray(), .011));
  },
  stickers(c, ctx) {
    const { f } = ctx, g = new c.T.Group(); ctx.core.add(g); ctx.roots.face.push(g);
    [-1, 1].forEach(s => {
      const st = new c.T.Group(); c.stick(st, s * f.cheekX * .97, f.cheekY + .01, .035, s * .25); st.scale.setScalar(1.35); g.add(st);
      if (s < 0) { st.add(c.mk(c.heartGeo(), c.M.clay('#ffffff'), [0, 0, 0], [.085, .085, .03])); st.add(c.mk(c.heartGeo(), c.M.gloss('#ff6f9a'), [0, .002, .008], [.064, .064, .03])); }
      else { st.add(c.mk(c.k.star(1, .5, .3), c.M.clay('#ffffff'), [0, 0, 0], [.095, .095, .05])); st.add(c.mk(c.k.star(1, .5, .3), c.M.gloss('#ffc53d'), [0, 0, .01], [.072, .072, .05])); }
    });
  },
  bandage(c, ctx) {
    const { f } = ctx, g = new c.T.Group(); ctx.core.add(g); ctx.roots.face.push(g);
    const [x, y] = f.frog ? [.0, .3] : f.beak ? [.26, .36] : [.27, .33];
    const b = new c.T.Group(); c.stick(b, x, y, .012, -.55); g.add(b);
    b.scale.setScalar(1.2);
    b.add(c.mk(c.k.rbox(.3, .024, .1, .012), c.M.clay('#f2b07c'), [0, 0, 0], 1, [PI / 2, 0, 0]));
    b.add(c.mk(c.k.rbox(.11, .03, .085, .012), c.M.clay('#fff3e6'), [0, 0, .006], 1, [PI / 2, 0, 0]));
    [-1, 1].forEach(s => [[.03, .02], [.06, -.02], [.03, -.02], [.06, .02]].forEach(([dx, dy]) => b.add(c.mk(c.sph, c.M.clay('#c98450'), [s * (.06 + dx), dy, .013], [.009, .009, .004]))));
  },
  mustache(c, ctx) {
    const { f } = ctx, g = new c.T.Group(); c.stick(g, 0, f.must[0], f.must[1]); ctx.core.add(g); ctx.roots.face.push(g);
    const m = c.M.clay('#5a3b2e');
    const geo = c.k.G('it:must', () => c.tube([[0, -.005, 0], [.06, -.02, .005], [.12, -.01, 0], [.165, .025, -.01], [.155, .06, -.015], [.125, .055, -.012]], t => .036 * Math.sin(PI * (.12 + .88 * t)) * (1 - .55 * t) + .008, 40, 14));
    [-1, 1].forEach(s => g.add(c.mk(geo, m, [0, 0, 0], [s, 1, 1])));
    g.add(c.mk(c.sph, m, [0, -.005, 0], [.04, .032, .03]));
  },
};

// ---------- 옷 ----------
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function slabAt(c, x, y, o) { const { lon, lat } = c.ll(x, y); return c.slab(Object.assign({ lon, lat }, o)); }
// 몸을 감싸는 옷 껍데기: φ=0이 정면, 윗선 yTop(φ), 아랫선 yBot, 반지름 rF(y, t, φ)
function garment(c, o) {
  const nu = o.nu || 96, nv = o.nv || 28, ps = o.ps ?? -PI, pl = o.pl ?? PI * 2, pos = [], uv = [], idx = [], top = [];
  const yMax = o.yMax ?? .2;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const ph = ps + i / nu * pl, yT = o.yTop(ph), t = j / nv, y = o.yBot + (yT - o.yBot) * t, r = o.rF(y, t, ph);
    const p = [r * Math.sin(ph), y, r * Math.cos(ph) * (C / A)];
    pos.push(...p); uv.push(i / nu, (y - o.yBot) / (yMax - o.yBot));
    if (j === nv) top.push(c.V(...p));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, cc = a + nu + 1, d = cc + 1; idx.push(a, b, d, a, d, cc); }
  const g = new c.T.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new c.T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new c.T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return { geo: g, top };
}
const hem = (c, pts, r, mat, closed = false) => c.mk(closed ? new c.T.TubeGeometry(new c.T.CatmullRomCurve3(pts.slice(0, -1), true), pts.length * 2, r, 8, true) : c.tube(pts, r, pts.length * 2, 8), mat);
const fitR = (sc, lift = 0) => (y) => bodyR(y) * sc + lift;
function sleeves(c, ctx, mat, stripes) {
  ctx.arms.forEach(arm => {
    const cap = arm.children.find(o => o.isMesh); if (!cap) return;
    const sl = new c.T.Group(); cap.add(sl); ctx.roots.outfit.push(sl);
    sl.add(c.mk(c.k.cyl(.142, .142, .16, 24), mat, [0, .06, 0]));
    stripes.forEach((h, i) => sl.add(c.mk(c.k.cyl(.146, .146, .035, 24), c.M.clay(h), [0, -.035 - i * .036, 0])));
  });
}
function collarFlaps(c, g, mat, yy, lift, sz = 1) {
  [-1, 1].forEach(s => g.add(c.mk(slabAt(c, s * .12 * sz, yy - .07 * sz, { w: .27 * sz, h: .16 * sz, rot: s * .5, t: .03, lift, edge: .55, shape: (u, v) => {
    const vv = (v + 1) / 2, hw = .2 + .8 * vv; return Math.max(Math.abs(u) / Math.max(.05, hw), Math.abs(v));
  } }), mat)));
}
// 줄무늬 목도리 (col + 크림색). 팀전 목도리도 이것을 쓴다
function scarfOf(c, ctx, col, light = '#fff4e6') {
  const { f } = ctx, y = f.neck + .02, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
  const mat = c.M.tex('scarf' + col, (x, w, h) => { const n = 28; for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? light : col; x.fillRect(i * w / n, 0, w / n + 1, h); } }, 512, 32);
  g.add(c.mk(c.G('scarfT' + y.toFixed(3), () => new c.T.TorusGeometry(bodyR(y) + .03, .1, 16, 72)), mat, [0, y, 0], [1, C / A, 1], [PI / 2, 0, 0]));
  const tm = c.M.tex('scarft' + col, (x, w, h) => { const n = 6; for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? light : col; x.fillRect(0, i * h / n, w, h / n + 1); } }, 32, 256);
  [[.2, .3, .16, .12], [.32, .24, .2, -.12]].forEach(([x, len, rz, ry]) => {
    const z0 = c.surf(x, y - .05).p.z + .06, t = new c.T.Group(); t.position.set(x, y - .06, z0); t.rotation.set(.32, ry, rz); g.add(t);
    t.add(c.mk(c.k.rbox(.13, len, .05, .024), tm, [0, -len / 2, 0]));
    for (let i = 0; i < 4; i++) t.add(c.mk(c.k.cap(.012, .03), c.M.clay(col), [-.045 + i * .03, -len - .02, 0]));
  });
  return g;
}
const bowLobe = c => c.lathe('bowl', [[0, -.13], [.07, -.1], [.09, 0], [.06, .09], [0, .11]], 24);
const OUTFITS = {
  scarf(c, ctx) { scarfOf(c, ctx, '#ff6b6b'); },
  bowtie(c, ctx) {
    const { f } = ctx, y = f.neck + .01, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const m = c.M.clay('#ff4f6d'), dm = c.M.clay('#ffffff');
    g.add(c.ring(bodyR(y) + .005, .024, m, y));
    const b = new c.T.Group(); c.stick(b, 0, y - .015, .05 + f.slabLift * .7); b.scale.setScalar(1.35); g.add(b);
    [-1, 1].forEach(s => {
      b.add(c.mk(bowLobe(c), m, [s * .095, 0, 0], [1, .82, .5], [0, 0, s * (PI / 2 + .12)]));
      [[.08, .03], [.13, -.025], [.07, -.045], [.12, .04]].forEach(([dx, dy]) => b.add(c.mk(c.sph, dm, [s * dx, dy, .042], [.013, .013, .006])));
    });
    b.add(c.mk(c.sph, m, [0, 0, .02], [.045, .05, .04]));
  },
  necktie(c, ctx) {
    const { f } = ctx, y = f.neck, L = f.slabLift, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const wm = c.M.clay('#fffdf8');
    collarFlaps(c, g, wm, y + .03, L, 1.1);
    g.add(c.ring(bodyR(y + .02) + .006, .024, wm, y + .02));
    const mat = c.M.tex('tie', (x, w, h) => { x.fillStyle = '#3e5bb0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffd43b'; x.lineWidth = 16;
      for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(i * 56, h); x.lineTo(i * 56 + h * .5, 0); x.stroke(); } }, 256, 512);
    const yb = -.64, yt = y - .03, h = yt - yb;
    g.add(c.mk(slabAt(c, 0, (yt + yb) / 2, { w: .26, h, t: .03, edge: .5, segs: 72, liftF: (u, v) => L + .02 + .07 * Math.pow((1 - v) / 2, 2), shape: (u, v) => {
      const vv = (v + 1) / 2, hw = (.6 + .4 * (1 - vv)) * Math.min(1, (vv + .02) / .2); return Math.max(Math.abs(u) / Math.max(.03, hw), Math.abs(v) > .98 ? 1 : 0); } }), mat));
    const kn = new c.T.Group(); c.stick(kn, 0, y - .03, .045 + L); g.add(kn);
    kn.add(c.mk(c.lathe('knot', [[0, -.05], [.04, -.045], [.06, .035], [0, .045]], 18), c.M.clay('#3e5bb0'), [0, 0, 0], [1.3, 1.3, .8]));
  },
  cape(c, ctx) {
    const { f } = ctx, N = f.neck, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const d = .02, yTop = ph => N + (.26 - N) * Math.pow(Math.max(0, -Math.cos(ph)), 1.1);
    // 아래로 갈수록 퍼지고, 보는 쪽(+x)으로 살짝 바람에 날림
    const rF = (y, t, ph) => {
      const wind = 1 + .45 * Math.max(0, Math.sin(ph)), drop = Math.max(0, -y - .02) / .6;
      return (y > -.02 ? bodyR(y) * 1.05 + .012 : A * 1.05 + .012) + .26 * Math.pow(drop, 1.4) * wind;
    };
    const opt = { ps: PI / 2 + d, pl: PI - 2 * d, yTop, yBot: -.58, nu: 72, nv: 30 };
    const out = garment(c, Object.assign({ rF }, opt)), inn = garment(c, Object.assign({ rF: (y, t, ph) => rF(y, t, ph) - .014 }, opt));
    g.add(c.mk(out.geo, c.M.clay2('#e8435a', c.T.FrontSide)));
    g.add(c.mk(inn.geo, c.M.clay2('#b92f4b', c.T.BackSide)));
    g.add(hem(c, out.top, .022, c.M.gold()));
    g.add(c.ring(bodyR(N) + .012, .024, c.M.gold(), N, C / A, PI + .3, -.15));
    const cl = new c.T.Group(); c.stick(cl, 0, N, .035 + f.slabLift * .6); g.add(cl);
    cl.add(c.mk(c.lathe('clasp', [[0, -.02], [.065, -.02], [.07, 0], [.055, .02], [0, .024]], 24), c.M.gold(), [0, 0, 0], 1, [PI / 2, 0, 0]));
    cl.add(c.mk(c.sph, c.M.gloss('#e8435a'), [0, 0, .022], [.032, .032, .016]));
  },
  apron(c, ctx) {
    const { f } = ctx, N = f.neck, L = f.slabLift, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const yTop = ph => N - .01 - (N + .44) * smooth(.38, 1.15, Math.abs(ph));
    const rF = (y, t) => bodyR(Math.max(y, -.5)) * 1.04 + .012 + L * .8 + (y < -.5 ? 0 : 0) + .05 * Math.pow(1 - t, 2);
    const { geo, top } = garment(c, { ps: -1.3, pl: 2.6, yTop, yBot: -.6, rF, nu: 72, nv: 24 });
    g.add(c.mk(geo, c.M.clay2('#fffaf2')));
    g.add(hem(c, top, .022, c.M.clay('#ff8fb1')));
    const bot = []; for (let i = 0; i <= 40; i++) { const ph = -1.3 + i / 40 * 2.6, r = rF(-.6, 0) + .005; bot.push(c.V(r * Math.sin(ph), -.6 + .025 * Math.sin(i * 1.6), r * Math.cos(ph) * C / A)); }
    g.add(c.mk(c.tube(bot, .03, 120, 10), c.M.clay('#ff8fb1')));
    const pk = new c.T.Group(); pk.position.set(0, -.5, rF(-.5, .45) * C / A + .02); pk.rotation.x = .55; g.add(pk);
    pk.add(c.mk(c.k.rbox(.17, .1, .02, .01), c.M.clay('#ff8fb1'), [0, 0, 0], 1, [PI / 2, 0, 0]));
    pk.add(c.mk(c.heartGeo(), c.M.clay('#fffaf2'), [0, 0, .015], [.03, .03, .015]));
    g.add(c.ring(bodyR(N) + .006, .018, c.M.clay('#ff8fb1'), N));
  },
  overalls(c, ctx) {
    const { f } = ctx, N = f.neck, L = f.slabLift, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const den = c.M.clay('#5b8def'), dk = c.M.clay('#4573cf'), yw = Math.min(-.36, N - .08);
    const rF = y => bodyR(y) * 1.035 + .006 + L * .6;
    const { geo, top } = garment(c, { yTop: () => yw, yBot: -.63, rF, nu: 96, nv: 16 });
    g.add(c.mk(geo, den)); g.add(hem(c, top, .022, dk, true));
    const yt = N - .02;
    g.add(c.mk(slabAt(c, 0, (yt + yw) / 2 - .01, { w: .38, h: yt - yw + .06, t: .026, lift: L + .022, edge: .45, shape: c.se(6) }), den));
    g.add(c.mk(slabAt(c, 0, (yt + yw) / 2 - .015, { w: .15, h: .09, t: .014, lift: L + .046, edge: .5, shape: c.se(4) }), dk));
    [-1, 1].forEach(s => {
      const b0 = c.ll(s * .14, yt - .02), pts = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, y = yt - .02 + (-.17 - yt) * Math.sin(Math.min(1, t / .55) * PI / 2) - (t > .55 ? (yw + .17) * -1 * smooth(.55, 1, t) : 0); pts.push(c.sphP(b0.lon + s * t * 2.2, Math.asin(Math.max(-1, Math.min(1, y / B))), L + .03).p); }
      g.add(c.mk(c.tube(pts, .032, 48, 10), den));
      const bt = new c.T.Group(); c.stick(bt, s * .14, yt - .02, L + .06); g.add(bt);
      bt.add(c.mk(c.lathe('btn', [[0, -.012], [.032, -.012], [.036, 0], [.028, .012], [0, .014]], 20), c.M.gold(), [0, 0, 0], 1, [PI / 2, 0, 0]));
    });
  },
  collar(c, ctx) {
    const { f } = ctx, N = f.neck, L = f.slabLift, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    g.add(c.ring(bodyR(N + .02) + .006, .028, c.M.clay('#fffdf8'), N + .02));
    collarFlaps(c, g, c.M.clay('#fffdf8'), N + .035, L, 1.25);
    [-1, 1].forEach(s => g.add(c.mk(slabAt(c, s * .15, N - .045, { w: .22, h: .03, rot: s * .5, t: .008, lift: L + .033, edge: .5, shape: c.se(4) }), c.M.clay('#3e4f9a'))));
    const b = new c.T.Group(); c.stick(b, 0, N - .02, .06 + L); b.scale.setScalar(1.25); g.add(b);
    const m = c.M.clay('#ff5c7a');
    [-1, 1].forEach(s => {
      b.add(c.mk(bowLobe(c), m, [s * .065, 0, 0], [.7, .6, .45], [0, 0, s * (PI / 2 + .2)]));
      b.add(c.mk(c.k.cap(.022, .1), m, [s * .03, -.08, -.01], [1, 1, .5], [0, 0, s * .3]));
    });
    b.add(c.mk(c.sph, m, [0, 0, .015], [.03, .034, .03]));
  },
  vest(c, ctx) {
    const { f, items } = ctx, N = f.neck, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const col = items.vestColor, num = String(items.vestNum), yb = -.62, yMax = -.02;
    const yTop = ph => N - .01 + (-.1 - N) * smooth(.3, 1.3, Math.abs(ph)) + .06 * smooth(1.8, PI, Math.abs(ph));
    const sc = 1.035 + f.slabLift * .5, rF = y => bodyR(y) * sc + .008;
    const mat = c.M.tex('vest' + col, (x, w, h) => {
      x.fillStyle = col; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(0, h * .86, w, h * .05);
      x.fillStyle = darker(col, .08); for (let i = 0; i < 64; i++) x.fillRect(i * w / 64, 0, 3, h * .8);
    }, 1024, 256);
    // 등번호: 몸 오른쪽 앞(카메라 쪽) 데칼. 알파 테스트로 숫자만 보임
    const decal = c.Mt('vnum' + col + num, () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
      x.font = `800 ${num.length > 1 ? 150 : 200}px "Pretendard","Ssurround",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = darker(col, .4); x.strokeText(num, 128, 140);
      x.fillStyle = '#ffffff'; x.fillText(num, 128, 140);
      const t = new c.T.CanvasTexture(cv); t.colorSpace = c.T.SRGBColorSpace; t.anisotropy = 4;
      return new c.T.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .6, envMapIntensity: .5 });
    });
    const NP = .78, yNum = Math.min(yTop(NP) - .12, -.3), xNum = bodyR(yNum) * Math.sin(NP);
    g.add(c.mk(slabAt(c, xNum, yNum, { w: .3, h: .3, rot: -.12, t: 0, lift: .045 + f.slabLift * .5, edge: .01, segs: 24, shape: () => 0 }), decal));
    const { geo, top } = garment(c, { yTop, yBot: yb, yMax, rF, nu: 120, nv: 30 });
    g.add(c.mk(geo, mat));
    g.add(hem(c, top, .026, c.M.clay('#fffaf3'), true));
    g.add(c.ring(bodyR(yb) * sc + .01, .024, c.M.clay(darker(col, .15)), yb));
  },
  hanbok(c, ctx) {
    const { f } = ctx, N = f.neck, L = f.slabLift, g = new c.T.Group(); ctx.core.add(g); ctx.roots.outfit.push(g);
    const body = '#ffe9a3', git = '#ff7aa2', gor = '#e8436c';
    const yTop = ph => N + .01 + (-.06 - N) * smooth(.35, 1.3, Math.abs(ph)) + .04 * smooth(1.8, PI, Math.abs(ph));
    const sc = 1.03 + L * .5, rF = (y, t) => bodyR(y) * sc + .006 + .02 * Math.pow(1 - t, 2);
    const { geo, top } = garment(c, { yTop, yBot: -.63, rF, nu: 120, nv: 30 });
    g.add(c.mk(geo, c.M.clay(body)));
    g.add(hem(c, top, .02, c.M.clay(body), true));
    const lift = L + .035;
    const strip = (x0, y0, x1, y1, w, t, lf, mat, segs = 64) => {
      const xm = (x0 + x1) / 2, ymm = (y0 + y1) / 2, len = Math.hypot(x1 - x0, y1 - y0) + w, ang = Math.atan2(y1 - y0, x1 - x0);
      return c.mk(slabAt(c, xm, ymm, { w: len, h: w, rot: ang, t, lift: lf, edge: .55, segs, shape: c.se(4) }), mat);
    };
    g.add(strip(-.32, N + .02, .04, N - .17, .11, .02, lift, c.M.clay(git)));
    g.add(strip(.34, N + .02, -.12, -.54, .11, .022, lift + .016, c.M.clay(git)));
    g.add(strip(.32, N + .045, -.08, -.46, .042, .012, lift + .038, c.M.clay('#ffffff')));
    const kn = new c.T.Group(); c.stick(kn, -.1, -.47, lift + .05); g.add(kn);
    const m = c.M.clay(gor);
    kn.add(c.mk(c.sph, m, [0, 0, 0], [.05, .04, .03]));
    kn.add(c.mk(bowLobe(c), m, [-.07, .015, -.005], [.65, .6, .4], [0, 0, PI / 2 + .3]));
    [[-.02, .22, .14], [.035, .16, -.05]].forEach(([x, len, rz]) => kn.add(c.mk(c.k.rbox(.06, len, .022, .011), m, [x - Math.sin(rz) * len / 2, -len / 2 - .02, -.01], 1, [.25, 0, rz])));
    sleeves(c, ctx, c.M.clay(body), ['#ff7aa2', '#7ec8ff', '#8edb75', '#ffd43b']);
  },
};

// ---------- 손 소품 (오른팔에 쥠, 항상 위를 향하게 보정) ----------
const HOLD = { z: .55, x: -.55 };
const HAND_SCALE = { pencil: 1.5, book: 1.3, balloon: 1.15, flag: 1.2, mic: 1.6, magnifier: 1.5, icecream: 1.6, trophy: 1.45 };
const HANDS = {
  pencil(c, h) {
    const g = new c.T.Group(); g.rotation.set(0, 0, -.32); h.add(g);
    g.add(c.mk(c.k.cyl(.042, .042, .46, 6), c.M.clay('#ffd43b'), [0, .1, 0]));
    g.add(c.mk(c.k.cyl(.044, .044, .05, 16), c.M.silver(), [0, .355, 0]));
    g.add(c.mk(c.k.cap(.042, .03), c.M.clay('#ff8fb1'), [0, .4, 0]));
    g.add(c.mk(c.lathe('ptip', [[0, -.22], [.012, -.205], [.042, -.13], [0, -.13]], 16), c.M.clay('#f3d2a2')));
    g.add(c.mk(c.lathe('pgr', [[0, -.225], [.014, -.205], [0, -.2]], 12), c.M.gloss('#4a3f52')));
  },
  book(c, h) {
    const g = new c.T.Group(); g.position.set(.03, .17, -.07); g.rotation.set(-.1, -.2, -.1); h.add(g);
    g.add(c.mk(c.k.rbox(.34, .44, .085, .03), c.M.clay('#5fa8ff')));
    g.add(c.mk(c.k.rbox(.31, .41, .07, .015), c.M.clay('#fffaf0'), [.02, 0, 0]));
    g.add(c.mk(c.k.rbox(.2, .07, .02, .01), c.M.clay('#fffaf0'), [.01, .1, .044]));
    g.add(c.mk(c.k.star(1, .45, .3), c.M.gold(), [.01, -.06, .05], .05));
    g.add(c.mk(c.k.cyl(.045, .045, .44, 16), c.M.clay('#4a8de6'), [-.165, 0, 0]));
  },
  balloon(c, h) {
    const g = new c.T.Group(); h.add(g);
    g.add(c.mk(c.tube([[0, -.02, .02], [.03, .25, .02], [.0, .5, -.02], [.1, .68, -.04]], .006, 32, 6), c.M.clay('#fffaf3')));
    g.add(c.mk(c.lathe('balloon', [[0, -.27], [.04, -.26], [.13, -.2], [.21, -.05], [.22, .06], [.18, .18], [.1, .25], [0, .27]], 32), c.M.gloss('#ff6b8a'), [.12, .95, -.05]));
    g.add(c.mk(c.lathe('bknot', [[0, -.03], [.03, -.03], [.012, .02], [0, .02]], 12), c.M.gloss('#ff6b8a'), [.11, .66, -.045]));
    g.add(c.mk(c.k.cap(.02, .07), c.M.tint('#ffffff', .8), [.04, 1.03, .13], 1, [0, 0, .5]));
  },
  flag(c, h, ctx) {
    const g = new c.T.Group(); g.rotation.z = -.1; h.add(g);
    g.add(c.mk(c.k.cyl(.022, .022, 1.0, 12), c.M.clay('#f4ede4'), [0, .25, 0]));
    g.add(c.mk(c.sph, c.M.gold(), [0, .77, 0], .04));
    const col = ctx.items.vestColor;
    const geo = c.G('flagcloth', () => { const p = new c.T.PlaneGeometry(.46, .3, 24, 6); p.translate(.25, 0, 0); const P = p.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, Math.sin(x * 11) * .035 * (x / .46)); P.setY(i, P.getY(i) - x * x * .15); } p.computeVertexNormals(); return p; });
    g.add(c.mk(geo, c.M.clay2(col), [0, .58, 0]));
    g.add(c.mk(c.k.star(1, .45, .3), c.M.clay('#ffffff'), [.24, .58, .02], .07, [0, 0, .2]));
  },
  mic(c, h) {
    const g = new c.T.Group(); g.rotation.set(-.2, 0, .6); h.add(g);
    g.add(c.mk(c.lathe('mich', [[0, -.18], [.032, -.18], [.04, -.16], [.05, .12], [0, .12]], 20), c.M.gloss('#3a3346')));
    g.add(c.mk(c.k.cyl(.058, .058, .04, 20), c.M.gloss('#ff6f91'), [0, .135, 0]));
    g.add(c.mk(c.k.sph(28), c.M.silver(), [0, .22, 0], .095));
    for (let i = 0; i < 3; i++) g.add(c.mk(c.ringGeo(.088 - Math.abs(i - 1) * .02, .006, PI * 2, 6, 32), c.M.clay('#9aa0b4'), [0, .19 + i * .03, 0], 1, [PI / 2, 0, 0]));
  },
  magnifier(c, h) {
    const g = new c.T.Group(); g.position.set(.06, 0, .06); g.rotation.set(0, 0, -.12); h.add(g);
    g.add(c.mk(c.k.cap(.034, .2), c.M.clay('#b06a3f'), [0, -.05, 0]));
    g.add(c.mk(c.k.cyl(.04, .04, .05, 14), c.M.gold(), [0, .09, 0]));
    g.add(c.mk(c.ringGeo(.13, .026, PI * 2, 12, 40), c.M.gold(), [0, .245, 0]));
    g.add(c.mk(c.G('maglens', () => new c.T.CircleGeometry(.12, 32)), c.M.tint('#cfeaff', .32), [0, .245, 0]));
    g.add(c.mk(c.k.cap(.012, .05), c.M.tint('#ffffff', .85), [-.05, .29, .01], 1, [0, 0, -.7]));
  },
  icecream(c, h) {
    const g = new c.T.Group(); g.rotation.z = .18; h.add(g);
    const wm = c.M.tex('waffle', (x, w, hh) => { x.fillStyle = '#e9b46c'; x.fillRect(0, 0, w, hh); x.strokeStyle = '#c98e4a'; x.lineWidth = 5;
      for (let i = -10; i < 20; i++) { x.beginPath(); x.moveTo(i * 26, 0); x.lineTo(i * 26 + hh, hh); x.stroke(); x.beginPath(); x.moveTo(i * 26, hh); x.lineTo(i * 26 + hh, 0); x.stroke(); } }, 256, 128);
    g.add(c.mk(c.lathe('cone', [[0, -.22], [.02, -.2], [.085, .08], [.095, .1], [.07, .11], [0, .11]], 28), wm));
    g.add(c.mk(c.sph40, c.M.clay('#ffa8c8'), [0, .17, 0], [.11, .095, .11]));
    g.add(c.mk(c.sph40, c.M.clay('#a8ecc9'), [.005, .285, 0], [.095, .085, .095]));
    [[.07, .12, .07], [-.08, .13, .04], [.02, .1, .1]].forEach(([x, y, z]) => g.add(c.mk(c.sph, c.M.clay('#ffa8c8'), [x, y, z], [.03, .045, .03])));
    g.add(c.mk(c.sph, c.M.gloss('#ff3b5c'), [0, .39, 0], .035));
    g.add(c.mk(c.tube([[0, .41, 0], [.01, .45, 0], [.04, .48, 0]], .005, 8, 5), c.M.clay('#6cc47e')));
  },
  trophy(c, h) {
    const g = new c.T.Group(); g.position.set(0, .02, .02); h.add(g);
    const gm = c.M.gold();
    g.add(c.mk(c.k.rbox(.2, .06, .16, .02), c.M.clay('#7a5cff'), [0, -.13, 0]));
    g.add(c.mk(c.lathe('troph', [[0, -.1], [.07, -.1], [.075, -.08], [.03, -.06], [.022, .02], [.04, .05], [.11, .1], [.13, .2], [.135, .28], [.12, .285], [.0, .27]], 40), gm));
    g.add(c.mk(c.k.cyl(.12, .12, .01, 32), c.M.clay('#e0a92c'), [0, .277, 0]));
    [-1, 1].forEach(s => g.add(c.mk(c.ringGeo(.055, .016, PI * 1.25, 10, 24), gm, [s * .13, .2, 0], 1, [0, s < 0 ? PI : 0, -PI * .62])));
    g.add(c.mk(c.k.star(1, .45, .3), c.M.gloss('#fffaf3'), [0, .19, .125], .045, [-.12, 0, 0]));
  },
};
const HOLD_POSE = { trophy: { z: 2.25, x: -.25 }, balloon: { z: .5, x: -.2 }, flag: { z: .7, x: -.3 } };

// ---------- 효과 (squash 밖, avatar.group에 붙임) ----------
const FXS = {
  sparkle(c, g) {
    const geo = c.extr('spark', () => c.sparkPath(new c.T.Shape(), 1, .2), .16, .07);
    const list = [[-.88, 1.1, .2, .17, '#ffd43b'], [.88, 1.32, .1, .13, '#ff8fbf'], [1.0, .55, .25, .1, '#ffd43b'], [-1.0, .42, .15, .11, '#7cc8ff'], [-.52, 1.55, .05, .085, '#ff8fbf'], [.42, 1.65, 0, .08, '#ffd43b'], [-.05, 1.8, -.05, .06, '#7cc8ff']];
    const out = [];
    list.forEach(([x, y, z, s, col], i) => { const m = c.mk(geo, col === '#ffd43b' ? c.M.gold() : c.M.gloss(col), [x, y, z], s, [0, .3, 0]); m.userData.base = s; m.userData.ph = i * 1.3; g.add(m); out.push(m); });
    [[-.7, .82, .3], [.72, .98, .3], [.25, 1.45, .2], [-.3, 1.3, .3], [.95, .95, .1]].forEach(([x, y, z], i) => g.add(c.mk(c.sph, i % 2 ? c.M.gold() : c.M.gloss('#ff8fbf'), [x, y, z], .03)));
    return (dt, t) => out.forEach(m => { const k = .8 + .3 * Math.sin(t * 4 + m.userData.ph); m.scale.setScalar(m.userData.base * k); m.rotation.z = Math.sin(t * 1.5 + m.userData.ph) * .3; });
  },
  hearts(c, g) {
    const list = [[-.78, 1.05, .2, .09, -.3], [.8, 1.25, .1, .075, .35], [-.5, 1.5, 0, .06, -.15], [.95, .7, .25, .06, .4], [.4, 1.62, -.05, .05, .2]];
    const out = [];
    list.forEach(([x, y, z, s, r], i) => { s *= 1.3; const m = c.mk(c.heartGeo(), c.M.gloss(i % 2 ? '#ff8fb1' : '#ff5c8a'), [x, y, z], [s, s, s * .8], [0, -.2, r]); m.userData.y = y; m.userData.ph = i * 1.7; g.add(m); out.push(m); });
    return (dt, t) => out.forEach(m => { m.position.y = m.userData.y + Math.sin(t * 2 + m.userData.ph) * .05; });
  },
  flame(c, g) {
    const tongue = (k, bend) => c.G('flt' + k, () => c.tube([[0, 0, 0], [0, .2, 0], [bend * .5, .42, 0], [bend * .2, .62, 0], [bend * 1.1, .8, 0]], t => .2 * Math.pow(1 - t, .75) * (t < .12 ? Math.sqrt(t / .12) * .85 + .15 : 1) + .006, 40, 18));
    const outerM = c.M.glow('#ff5a1f', .93, .18), innerM = c.M.glow('#ffb21e', .96, .22);
    const out = [];
    const ring = [[-1.35, .5, 1.05, .12], [-.8, .46, 1.3, -.1], [-.25, .44, 1.5, .1], [.3, .44, 1.45, -.12], [.85, .46, 1.25, .1], [1.4, .5, 1.0, -.1]];
    ring.forEach(([a, r, s, bend], i) => {
      const x = Math.sin(a) * r * 1.05, z = -Math.cos(a) * r - .08;
      const fl = new c.T.Group(); fl.position.set(x, .0, z); fl.rotation.set(-.12, 0, -a * .38); g.add(fl);
      fl.add(c.mk(tongue(i % 2 ? 'a' : 'b', bend), outerM, [0, 0, 0], [s * 1.25, s * 1.45, s * .9]));
      fl.add(c.mk(tongue(i % 2 ? 'a' : 'b', bend), innerM, [0, .02, .08], [s * .78, s * 1.05, s * .6]));
      fl.userData.ph = i; out.push(fl);
    });
    [[-.82, 1.32, .15, .05], [.78, 1.5, .05, .04], [.12, 1.82, -.15, .035], [-.35, 1.66, -.05, .03]].forEach(([x, y, z, r]) => g.add(c.mk(c.lathe('drop', [[0, -1], [.6, -.6], [.7, 0], [.35, .7], [0, 1.4]], 16), outerM, [x, y, z], r)));
    return (dt, t) => out.forEach(f => { f.scale.set(1, 1 + Math.sin(t * 9 + f.userData.ph * 1.7) * .07, 1); });
  },
  rainbow(c, g) {
    const cols = ['#ff8a8a', '#ffb870', '#ffe27a', '#8fe39a', '#7cc4ff', '#b49bff'];
    const r0 = 1.08, gr = new c.T.Group(); gr.position.set(0, .5, -.62); gr.rotation.x = -.12; g.add(gr);
    cols.forEach((h, i) => gr.add(c.mk(c.ringGeo(r0 - i * .062, .034, PI, 12, 64), c.M.clay(h))));
    [-1, 1].forEach(s => { const cl = new c.T.Group(); cl.position.set(s * (r0 - .155), -.02, .1); gr.add(cl);
      [[0, 0, .14], [-.14, -.03, .1], [.14, -.03, .1], [.06, .09, .1], [-.07, .07, .09]].forEach(([x, y, r]) => cl.add(c.mk(c.sph, c.M.clay('#ffffff'), [x, y, 0], [r, r * .9, r * .8]))); });
    return (dt, t) => { gr.position.y = .5 + Math.sin(t * 1.5) * .02; };
  },
};

// ======================================================================
// 2차 확장: 눈 · 입 · 무늬 · 등 · 신발 · 펫
// ======================================================================

// 같은 재질끼리 메시를 하나로 합친다 (드로우콜 줄이기). userData.keep 이 있는 가지는 건드리지 않는다
const _keep = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.keep) return true; return false; };
export function mergeStatic(T, root) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert(), by = new Map();
  root.traverse(o => { if (o.isMesh && o !== root && o.visible && !_keep(o) && o.geometry.attributes.normal) { const l = by.get(o.material) || []; l.push(o); by.set(o.material, l); } });
  const m4 = new T.Matrix4(), n3 = new T.Matrix3(), v = new T.Vector3();
  by.forEach((list, mat) => {
    if (list.length < 2) return;
    const pos = [], nor = [], uv = [], idx = []; let base = 0;
    list.forEach(o => {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
        if (U) uv.push(U.getX(i), U.getY(i)); else uv.push(0, 0);
      }
      const flip = m4.determinant() < 0, I = g.index;
      const tri = I ? I.count : P.count;
      for (let i = 0; i < tri; i += 3) {
        const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
        flip ? idx.push(base + a, base + c, base + b) : idx.push(base + a, base + b, base + c);
      }
      base += P.count; o.removeFromParent();
    });
    const g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = new T.Mesh(g, mat); m.castShadow = false; root.add(m);
  });
  // 빈 그룹 정리
  const empty = []; root.traverse(o => { if (o !== root && o.isGroup && !o.children.length && !o.userData.keep && !o.name) empty.push(o); }); empty.forEach(o => o.removeFromParent());
  return root;
}

// ---------- 눈 (eye group 로컬: 원점=눈 자리 표면, +z=바깥) ----------
const EYE_DARK = '#1e1822';
const EYES = {
  half(c, s) {
    const g = new c.T.Group(), geo = c.extr('halfeye', () => {
      const P = new c.T.Shape(); P.absellipse(0, -.035, .095, .1, 0, PI, false); P.absellipse(0, -.035, .06, .052, PI, 0, true); return P;
    }, .02, .012);
    g.add(c.mk(geo, c.M.gloss(EYE_DARK), [0, 0, .012]));
    return g;
  },
  wink(c, s) {
    const g = new c.T.Group(), d = c.M.gloss(EYE_DARK);
    if (s < 0) { // 뜬 눈 (기본 눈 모양)
      g.add(c.mk(c.sph, d, [0, 0, 0], [.085, .105, .05]));
      g.add(c.mk(c.k.sph(10), c.k.white(), [.028, .04, .045], .027)); g.add(c.mk(c.k.sph(8), c.k.white(), [-.025, -.03, .045], .013));
    } else { // > 모양 (꼭짓점이 가운데 쪽)
      [-1, 1].forEach(u => g.add(c.mk(c.k.cap(.02, .085), d, [s * .015, u * .03, .02], 1, [0, 0, u * s * 1.0])));
    }
    return g;
  },
  heart(c, s) {
    const g = new c.T.Group();
    g.add(c.mk(c.heartGeo(), c.M.std('#ff4f7b', .35), [0, 0, .02], [.1, .1, .06], [0, 0, -s * .1]));
    g.add(c.mk(c.k.sph(10), c.k.white(), [-.035, .045, .045], [.022, .018, .01]));
    return g;
  },
  star(c, s) {
    const g = new c.T.Group();
    g.add(c.mk(c.k.star(1, .48, .3), c.M.gloss('#3a2a48'), [0, 0, .008], [.13, .13, .05], [0, 0, s * .1]));
    g.add(c.mk(c.k.star(1, .48, .3), c.M.std('#ffc53d', .35), [0, 0, .024], [.1, .1, .05], [0, 0, s * .1]));
    g.add(c.mk(c.k.sph(10), c.k.white(), [-.025, .03, .04], .016));
    return g;
  },
  sleepy(c, s) {
    const g = new c.T.Group(), d = c.M.gloss(EYE_DARK);
    g.add(c.mk(c.G('lowhemi', () => new c.T.SphereGeometry(1, 20, 8, 0, PI * 2, PI / 2, PI / 2)), d, [0, .01, 0], [.088, .07, .05]));
    g.add(c.mk(c.k.cap(.016, .15), d, [0, .01, .03], 1, [0, 0, PI / 2 - s * .14]));
    g.add(c.mk(c.k.sph(8), c.k.white(), [.02, -.03, .045], .014));
    return g;
  },
  sparkle(c, s) {
    const g = new c.T.Group();
    g.add(c.mk(c.sph, c.M.gloss('#241b45'), [0, 0, 0], [.1, .125, .055]));
    g.add(c.mk(c.sph, c.M.gloss('#7a63e8'), [0, -.05, .034], [.065, .045, .02]));
    g.add(c.mk(c.k.sph(10), c.k.white(), [.03, .045, .052], .036));
    g.add(c.mk(c.k.sph(8), c.k.white(), [-.035, -.04, .05], .018));
    g.add(c.mk(c.extr('spark4', () => c.sparkPath(new c.T.Shape(), 1, .18), .1, .04), c.k.white(), [-.04, .05, .055], .028));
    return g;
  },
  dizzy(c, s) {
    const g = new c.T.Group(), pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * PI * 5 * s, r = .012 + t * .075; pts.push([Math.cos(a) * r, Math.sin(a) * r, .022]); }
    g.add(c.mk(c.G('dizzy' + s, () => c.tube(pts, .012, 80, 8)), c.M.gloss(EYE_DARK)));
    return g;
  },
  dot(c, s) {
    const g = new c.T.Group();
    g.add(c.mk(c.sph, c.M.gloss(EYE_DARK), [0, -.01, 0], [.045, .05, .035]));
    g.add(c.mk(c.k.sph(8), c.k.white(), [.014, .01, .03], .012));
    return g;
  },
};
/** 고른 눈 모양 (s = -1 | 1). 없으면 null */
export function customEye(T, k, id, s, lift = 0) {
  if (!EYES[id]) return null;
  const g = EYES[id](kit(T, k), s); g.position.z = lift; g.traverse(o => { o.userData.item = 'eyes'; if (o.isMesh) o.castShadow = false; });
  return g;
}

// ---------- 입 (mouth group 로컬, w = 개구리처럼 넓은 입이면 1.8) ----------
const MOUTH_RED = '#6b2433', TONGUE = '#ff7f98';
const smileGeo = (c, r = .055) => c.ringGeo(r, .016, PI, 8, 24);
const MOUTHS = {
  cat(c, w) {
    const g = new c.T.Group(), d = c.M.gloss(EYE_DARK);
    [-1, 1].forEach(s => g.add(c.mk(c.ringGeo(.032, .014, PI, 8, 20), d, [s * .032 * Math.min(w, 1.4), .015, 0], 1, [0, 0, PI])));
    return g;
  },
  tongue(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(smileGeo(c), c.M.gloss(EYE_DARK), [0, .02, 0], [w, 1, 1], [0, 0, PI]));
    const t = new c.T.Group(); t.position.set(.012, -.03, .012); t.rotation.z = -.15; g.add(t);
    t.add(c.mk(c.sph, c.k.std(TONGUE, .6), [0, 0, 0], [.035, .045, .02]));
    t.add(c.mk(c.k.cap(.004, .03), c.k.std('#e0607e', .6), [0, -.005, .018]));
    return g;
  },
  grin(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(c.G('bowl2', () => new c.T.SphereGeometry(1, 20, 8, 0, PI * 2, PI / 2, PI / 2)), c.k.std(MOUTH_RED, .6), [0, .025, 0], [.095 * w, .07, .03]));
    g.add(c.mk(c.sph, c.k.white(), [0, .015, .012], [.075 * w, .016, .018]));
    g.add(c.mk(c.sph, c.k.std(TONGUE, .7), [0, -.03, .014], [.045 * w, .018, .015]));
    return g;
  },
  flat(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(c.k.cap(.015, .07 * w), c.M.gloss(EYE_DARK), [0, -.005, .005], 1, [0, 0, PI / 2]));
    return g;
  },
  open(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(c.sph, c.k.std(MOUTH_RED, .6), [0, -.015, 0], [.065 * Math.min(w, 1.3), .08, .032]));
    g.add(c.mk(c.sph, c.k.std(TONGUE, .7), [0, -.06, .016], [.045 * Math.min(w, 1.3), .025, .02]));
    g.add(c.mk(c.sph, c.k.white(), [0, .05, .014], [.035, .012, .014]));
    return g;
  },
  fang(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(smileGeo(c, .06), c.M.gloss(EYE_DARK), [0, .02, 0], [w, 1, 1], [0, 0, PI]));
    g.add(c.mk(c.k.cone(.017, .045, 10), c.k.white(), [.03 * w, -.04, .01], [1, 1, .6], [0, 0, PI]));
    return g;
  },
  whistle(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(c.ringGeo(.024, .013, PI * 2, 8, 20), c.k.std('#ff8fa8', .7), [0, -.01, .006]));
    g.add(c.mk(c.sph, c.k.std(MOUTH_RED, .6), [0, -.01, 0], [.017, .02, .012]));
    const n = new c.T.Group(); n.position.set(.13, .05, .03); n.rotation.z = -.2; g.add(n); const nm = c.M.gloss('#7a5cff');
    n.add(c.mk(c.sph, nm, [0, 0, 0], [.024, .018, .012], [0, 0, .4])); n.add(c.mk(c.k.cyl(.005, .005, .07, 6), nm, [.02, .035, 0]));
    n.add(c.mk(c.k.cap(.006, .025), nm, [.034, .065, 0], 1, [0, 0, -1.0]));
    return g;
  },
  smirk(c, w) {
    const g = new c.T.Group();
    g.add(c.mk(c.G('smirk', () => c.tube([[-.05, .0, 0], [-.01, -.014, 0], [.03, -.008, 0], [.055, .018, 0]], .015, 24, 8)), c.M.gloss(EYE_DARK), [0, 0, .004], [w, 1, 1]));
    return g;
  },
};
// 부리 동물: 입 모양마다 부리를 벌리는 정도 + 부리 아래 작은 장식
const BEAK_OPEN = { tongue: .45, open: .7, grin: .45 };
/** 고른 입 모양. o: {wide, beak}. 돌려줌 {group, beakOpen} 또는 null */
export function customMouth(T, k, id, o = {}) {
  if (!MOUTHS[id]) return null;
  const c = kit(T, k); let g, beakOpen = 0;
  if (o.beak) {
    beakOpen = BEAK_OPEN[id] || 0; g = new T.Group();
    if (id === 'tongue') g.add(c.mk(c.sph, c.k.std(TONGUE, .6), [0, -.07, .1], [.035, .022, .04], [-.3, 0, 0]));
    else if (id === 'open' || id === 'grin') g.add(c.mk(c.sph, c.k.std(TONGUE, .7), [0, -.045, .075], [.04, .015, .035]));
    else if (id === 'whistle') { const m = MOUTHS.whistle(c, 1); m.children.slice(0, 2).forEach(x => x.visible = false); m.position.set(.03, .03, .04); g.add(m); }
    else { const m = MOUTHS[id](c, 1); m.position.set(0, -.095, -.01); m.scale.setScalar(.7); g.add(m); }
  } else g = MOUTHS[id](c, o.wide ? 1.8 : 1);
  g.traverse(x => { x.userData.item = 'mouth'; if (x.isMesh) x.castShadow = false; });
  return { group: g, beakOpen };
}

// ---------- 무늬: 몸 색에서 자동 배색한 작은 캔버스 텍스처 (몸통 구 UV: u=.25 가 정면, 위=캔버스 위) ----------
class Tc { constructor(h) { const x = parseInt(h.slice(1), 16); this.r = (x >> 16 & 255) / 255; this.g = (x >> 8 & 255) / 255; this.b = (x & 255) / 255; } }
function hueShift(hex, deg, sat = 0, lit = 0) {
  const { r, g, b } = new Tc(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  h = (h + deg + 360) % 360; const S = Math.min(1, Math.max(0, s + sat)), L = Math.min(.95, Math.max(.05, l + lit));
  const f = n => { const k2 = (n + h / 30) % 12, a = S * Math.min(L, 1 - L); return L - a * Math.max(-1, Math.min(k2 - 3, 9 - k2, 1)); };
  return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
// 무늬용 진한 색: 어둡게 + 채도 올림 (탁해지지 않게). 아주 밝은 색(크림·흰색)은 조금 더 진하게
const deep = h => hueShift(h, -6, .18, lum(h) > .82 ? -.26 : -.2);
const lum = h => { const { r, g, b } = new Tc(h); return .3 * r + .59 * g + .11 * b; };
const PATTERNS = {
  // 위는 몸 색, 아래 절반은 옅은 색 (물결 경계)
  twotone(x, w, h, col) {
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    x.fillStyle = lum(col) > .82 ? hueShift(col, 0, .15, -.18) : mix(col, '#ffffff', .62);
    x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 64; i++) { const u = i / 64; x.lineTo(u * w, h * (.6 + .025 * Math.sin(u * PI * 16))); } x.lineTo(w, h); x.closePath(); x.fill();
  },
  belly(x, w, h, col) {
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    x.fillStyle = lum(col) > .82 ? hueShift(col, 0, .2, -.16) : mix(col, '#fffaf2', .78);
    x.beginPath(); x.ellipse(w * .25, h * .7, w * .12, h * .22, 0, 0, PI * 2); x.fill();
  },
  stripes(x, w, h, col) {
    x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = deep(col);
    for (let k = 0; k < 7; k++) { // 옆·뒤에서 앞으로 가늘어지는 줄 (얼굴 쪽은 비움)
      const y0 = h * (.2 + k * .1);
      [[.5, 1], [.0, 1]].forEach(([u0]) => {
        x.beginPath(); const len = .16, uc = u0 === 0 ? 1.0 : .5;
        for (let s = -1; s <= 1; s += 2) { /* 양쪽으로 뻗는 쐐기 */
          x.moveTo(uc * w, y0 - h * .022); x.quadraticCurveTo((uc + s * len * .5) * w, y0 - h * .03, (uc + s * len) * w, y0 + h * .005); x.quadraticCurveTo((uc + s * len * .5) * w, y0 + h * .02, uc * w, y0 + h * .022);
        }
        x.fill();
        if (uc === 1.0) { x.save(); x.translate(-w, 0); x.beginPath(); for (let s = -1; s <= 1; s += 2) { x.moveTo(uc * w, y0 - h * .022); x.quadraticCurveTo((uc + s * len * .5) * w, y0 - h * .03, (uc + s * len) * w, y0 + h * .005); x.quadraticCurveTo((uc + s * len * .5) * w, y0 + h * .02, uc * w, y0 + h * .022); } x.fill(); x.restore(); }
      });
    }
  },
  spots(x, w, h, col) {
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    const dk = deep(col), lt = mix(col, '#ffffff', .7);
    let seed = 7; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) {
      const u = r(), v = .12 + r() * .8;
      if (Math.abs(((u - .25 + 1.5) % 1) - .5) < .14 && v < .62) continue; // 얼굴 비움
      x.fillStyle = i % 4 === 3 ? lt : dk; const rr = (8 + r() * 10) * w / 256;
      [0, -w, w].forEach(o => { x.beginPath(); x.ellipse(u * w + o, v * h, rr, rr * 1.15 / Math.max(.45, Math.sin(v * PI)) * .55, 0, 0, PI * 2); x.fill(); });
    }
  },
  gradient(x, w, h, col) {
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, mix(col, '#ffffff', .2)); gr.addColorStop(.3, col); gr.addColorStop(.95, hueShift(col, 70, .25, -.06));
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
  },
  shiny(x, w, h, col) {
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    const gr = x.createLinearGradient(0, 0, w, h * .6);
    [0, 60, 140, 220, 300, 360].forEach((d, i, a) => gr.addColorStop(i / (a.length - 1), hueShift('#ff5fb8', d, .2, 0)));
    x.globalCompositeOperation = 'overlay'; x.globalAlpha = .55; x.fillStyle = gr; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    let seed = 3; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 70; i++) {
      const u = r() * w, v = (.08 + r() * .86) * h, s = (1.5 + r() * 3.5) * w / 256;
      x.fillStyle = `rgba(255,255,255,${.55 + r() * .45})`;
      x.beginPath(); x.moveTo(u, v - s * 2); x.lineTo(u + s * .5, v - s * .5); x.lineTo(u + s * 2, v); x.lineTo(u + s * .5, v + s * .5); x.lineTo(u, v + s * 2); x.lineTo(u - s * .5, v + s * .5); x.lineTo(u - s * 2, v); x.lineTo(u - s * .5, v - s * .5); x.fill();
    }
  },
};
/** 몸통 재질 (무늬). 없으면 null → 기본 clay 색 */
export function patternMaterial(T, k, id, col) {
  if (!PATTERNS[id]) return null;
  return k.Mt('pat' + id + col, () => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; PATTERNS[id](cv.getContext('2d'), 256, 128, col);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const shiny = id === 'shiny';
    return new T.MeshPhysicalMaterial({ map: t, roughness: shiny ? .3 : .72, metalness: 0, sheen: shiny ? .5 : .8, sheenRoughness: .4, sheenColor: new T.Color(shiny ? '#ffd6f5' : '#ffffff'),
      clearcoat: shiny ? 1 : 0, clearcoatRoughness: .12, envMapIntensity: shiny ? .8 : .5, emissive: new T.Color(shiny ? '#2a1f30' : '#000000'), emissiveIntensity: shiny ? .2 : 0 });
  });
}

// ---------- 등 (core 좌표, 뒤 = -z) ----------
// 몸 표면을 따라가는 끈: (lon, lat) 점들
const strapAlong = (c, ll2, r, lift = .03) => c.tube(ll2.map(([lo, la]) => c.sphP(lo, la, lift).p), r, ll2.length * 6, 8);
const BACKS = {
  backpack(c, g) {
    const m = c.M.clay('#ff8a5c'), dk = c.M.clay('#e86f45'), cr = c.M.clay('#fff1d6');
    const b = new c.T.Group(); b.position.set(0, -.14, -bodyRz(-.14) - .08); b.rotation.x = .12; g.add(b);
    b.add(c.mk(c.k.rbox(.62, .6, .3, .12), m));
    b.add(c.mk(c.k.rbox(.64, .24, .32, .1), dk, [0, .2, -.005]));
    b.add(c.mk(c.k.rbox(.4, .2, .1, .05), dk, [0, -.13, -.16]));
    b.add(c.mk(c.k.rbox(.3, .03, .03, .012), cr, [0, -.06, -.21]));
    b.add(c.mk(c.lathe('bpbtn', [[0, -.012], [.03, -.012], [.034, 0], [.026, .012], [0, .014]], 16), c.M.gold(), [0, .1, -.17], 1, [PI / 2, 0, 0]));
    b.add(c.mk(c.k.torus(.06, .016, PI), dk, [0, .31, 0], 1));
    [-1, 1].forEach(s => g.add(c.mk(strapAlong(c, [[s * 2.5, .45], [s * 1.95, .2], [s * 1.45, -.12], [s * 1.3, -.5], [s * 1.5, -.9], [s * 2.3, -.75]], .035, .025), dk)));
  },
  crossbag(c, g) {
    const m = c.M.clay('#7cc8ff'), dk = c.M.clay('#4f9be0');
    g.add(c.mk(strapAlong(c, [[-2.6, .2], [-1.6, -.25], [-1.0, -.62], [-.3, -.82], [.4, -.78], [.95, -.6]], .028, .03), dk));
    g.add(c.mk(strapAlong(c, [[-2.6, .2], [-3.2, -.4], [-3.9, -.7], [-4.6, -.75], [-5.15, -.62]], .028, .03), dk));
    const { p, n } = c.sphP(.95, -.62, .07), bag = new c.T.Group(); c.face(bag, p, n); bag.rotateZ(.2); g.add(bag);
    bag.add(c.mk(c.k.rbox(.26, .2, .1, .05), m, [0, 0, 0], 1, [PI / 2, 0, 0]));
    bag.add(c.mk(c.k.rbox(.27, .1, .03, .015), dk, [0, .055, .045], 1, [PI / 2, 0, 0]));
    bag.add(c.mk(c.heartGeo(), c.M.gloss('#ff8fb1'), [0, .02, .065], [.03, .03, .02]));
  },
  angel(c, g, ctx) { wings(c, g, ctx, false); },
  bat(c, g, ctx) { wings(c, g, ctx, true); },
  rocket(c, g, ctx) {
    const b = new c.T.Group(); b.position.set(0, -.04, -bodyRz(-.04) - .02); b.scale.setScalar(1.15); g.add(b);
    b.add(c.mk(c.k.rbox(.62, .42, .1, .04), c.M.silver(), [0, 0, 0]));
    const flames = [];
    [-1, 1].forEach(s => {
      const r = new c.T.Group(); r.position.set(s * .3, .04, -.14); r.rotation.z = -s * .12; b.add(r);
      r.add(c.mk(c.k.cyl(.12, .12, .46, 20), c.M.clay(s < 0 ? '#ff6b6b' : '#ff6b6b')));
      r.add(c.mk(c.lathe('rnose', [[0, .32], [.06, .3], [.11, .22], [.12, .16], [0, .16]], 20), c.M.clay('#fff4e6'), [0, .07, 0]));
      r.add(c.mk(c.k.cyl(.125, .125, .05, 20), c.M.clay('#ffd43b'), [0, .08, 0]));
      r.add(c.mk(c.lathe('rnoz', [[.06, 0], [.1, -.08], [.11, -.1], [.0, -.1]], 16), c.M.silver(), [0, -.22, 0]));
      [0, 2.1, 4.2].forEach(a => r.add(c.mk(c.k.rbox(.025, .16, .1, .01), c.M.clay('#4d8bff'), [Math.sin(a) * .13, -.16, Math.cos(a) * .13], 1, [0, a, 0])));
      const fl = new c.T.Group(); fl.position.set(0, -.33, 0); fl.userData.keep = 1; r.add(fl);
      fl.add(c.mk(c.lathe('rflame', [[0, .05], [.08, 0], [.07, -.1], [.03, -.22], [0, -.26]], 16), c.M.glow('#ff8a1f', .9, .6)));
      fl.add(c.mk(c.lathe('rflame2', [[0, .04], [.045, 0], [.035, -.08], [0, -.15]], 12), c.M.glow('#ffe066', .95, .8)));
      flames.push(fl);
    });
    return (dt, t) => flames.forEach((f, i) => { const k = 1 + Math.sin(t * 25 + i * 2) * .12; f.scale.set(1, k, 1); });
  },
  guitar(c, g) {
    g.add(c.mk(strapAlong(c, [[-2.4, .35], [-1.55, -.1], [-.9, -.55], [-.2, -.8], [.5, -.75], [1.1, -.45], [1.9, -.1]], .026, .03), c.M.clay('#8a5640')));
    const b = new c.T.Group(); b.position.set(.04, -.08, -bodyRz(-.08) - .1); b.rotation.set(-.05, PI, -.8); b.scale.setScalar(1.15); g.add(b);
    const wood = c.M.clay('#ff9f43'), face = c.M.clay('#ffd9a8'), dk = c.M.clay('#7a4a2e');
    b.add(c.mk(c.sph, wood, [0, -.18, 0], [.27, .25, .09])); b.add(c.mk(c.sph, wood, [0, .07, 0], [.2, .18, .085]));
    b.add(c.mk(c.sph, face, [0, -.18, .03], [.24, .22, .065])); b.add(c.mk(c.sph, face, [0, .07, .03], [.17, .15, .06]));
    b.add(c.mk(c.G('ghole', () => new c.T.CircleGeometry(.07, 24)), c.k.std('#3a2a20', .8), [0, -.07, .093]));
    b.add(c.mk(c.k.rbox(.12, .035, .03, .012), dk, [0, -.27, .09]));
    b.add(c.mk(c.k.rbox(.08, .74, .045, .02), dk, [0, .55, .02]));
    b.add(c.mk(c.k.rbox(.13, .16, .05, .03), wood, [0, .98, .02]));
    [-1, 1].forEach(s => [.94, 1.02].forEach(y => b.add(c.mk(c.sph, c.M.silver(), [s * .075, y, .03], .018))));
  },
  shell(c, g, ctx) {
    const ps = PI + .42, pl = PI - .84, ts = .62, tl = PI - .98;
    const mat = c.M.tex('shellhex', (x, w, h) => {
      x.fillStyle = '#7fcf86'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3f8f55'; x.lineWidth = 7; x.fillStyle = '#9ee09f';
      const R = 30; for (let j = -1; j < 7; j++) for (let i = -1; i < 10; i++) {
        const cx = i * R * 1.5, cy = j * R * 1.73 + (i % 2 ? R * .86 : 0); x.beginPath();
        for (let a = 0; a < 6; a++) { const q = a * PI / 3; a ? x.lineTo(cx + Math.cos(q) * R * .9, cy + Math.sin(q) * R * .9) : x.moveTo(cx + Math.cos(q) * R * .9, cy + Math.sin(q) * R * .9); }
        x.closePath(); x.fill(); x.stroke();
      }
    }, 256, 256);
    const sx = A * 1.07, sy = B * 1.04, sz = C * 1.3, cy = -.04;
    g.add(c.mk(c.G('shellG', () => new c.T.SphereGeometry(1, 40, 24, ps, pl, ts, tl)), mat, [0, cy, .02], [sx, sy, sz]));
    const rim = []; const P = (ph, th) => [-Math.cos(ph) * Math.sin(th) * sx, Math.cos(th) * sy + cy, Math.sin(ph) * Math.sin(th) * sz + .02];
    for (let i = 0; i <= 24; i++) rim.push(P(ps, ts + tl * i / 24));
    for (let i = 1; i <= 24; i++) rim.push(P(ps + pl * i / 24, ts + tl));
    for (let i = 1; i <= 24; i++) rim.push(P(ps + pl, ts + tl * (1 - i / 24)));
    for (let i = 1; i < 24; i++) rim.push(P(ps + pl * (1 - i / 24), ts));
    rim.push(rim[0].slice());
    g.add(c.mk(c.G('shellRim', () => new c.T.TubeGeometry(new c.T.CatmullRomCurve3(rim.slice(0, -1).map(p => c.V(...p)), true), 160, .035, 8, true)), c.M.clay('#4fa860')));
    ctx.hideTail = true;
  },
};
function wings(c, g, ctx, bat) {
  const shape = () => {
    const P = new c.T.Shape();
    if (!bat) { P.moveTo(0, .05); P.bezierCurveTo(.2, .42, .6, .62, 1.0, .52); P.quadraticCurveTo(1.0, .3, .82, .27); P.quadraticCurveTo(.88, .08, .63, .08);
      P.quadraticCurveTo(.66, -.12, .42, -.07); P.quadraticCurveTo(.38, -.24, .16, -.13); P.quadraticCurveTo(.02, -.1, 0, .05); }
    else { P.moveTo(0, .05); P.bezierCurveTo(.2, .3, .6, .52, 1.0, .55); P.quadraticCurveTo(.92, .2, .95, -.05); P.quadraticCurveTo(.8, .02, .7, -.12); P.quadraticCurveTo(.6, -.02, .45, -.15);
      P.quadraticCurveTo(.36, -.02, .2, -.12); P.quadraticCurveTo(.15, -.02, 0, .05); }
    return P;
  };
  const geo = c.extr(bat ? 'batw' : 'angw', shape, .03, .025);
  const out = c.M.clay(bat ? '#5b4a7a' : '#fffaf3'), inn = c.M.clay(bat ? '#8a73b8' : '#fff0c9');
  const flaps = [];
  [-1, 1].forEach(s => {
    const piv = new c.T.Group(); piv.position.set(s * .2, -.02, -bodyRz(-.02) + .04); piv.userData.keep = 1; g.add(piv);
    const w = new c.T.Group(); w.rotation.set(0, s * -.55, 0); w.scale.set(s * .85, .85, .85); piv.add(w);
    w.add(c.mk(geo, out, [0, 0, 0]));
    if (bat) [[.25, .2, .95, .5], [.25, .2, .95, -.05], [.25, .2, .7, -.1], [.25, .2, .45, -.13]].forEach(([x0, y0, x1, y1], i) => {
      const L = Math.hypot(x1 - x0, y1 - y0); w.add(c.mk(c.k.cap(.018, L), c.M.clay('#463860'), [(x0 + x1) / 2, (y0 + y1) / 2, .03], 1, [0, 0, Math.atan2(y1 - y0, x1 - x0) - PI / 2]));
    });
    else w.add(c.mk(geo, inn, [.03, .1, .022], [.6, .55, .7]));
    piv.userData.s = s; flaps.push(piv);
    mergeStatic(c.T, w);
  });
  ctx.backTick = (dt, t) => flaps.forEach(f => { f.rotation.y = f.userData.s * (Math.sin(t * (bat ? 5 : 3)) * .18 - .05); });
}

// ---------- 신발 (발 자리: squash 로컬 [±.27, .06, .3], 앞 = +z). 몸이 위를 덮으니 장식은 앞코·옆에 ----------
function shoeBase(c, upper, sole, o = {}) {
  const g = new c.T.Group(); g.position.z = .05; g.scale.setScalar(1.1);
  g.add(c.mk(c.sph, upper, [0, .01, -.01], [.185, .11, .225]));
  g.add(c.mk(c.k.cyl(1, 1, 1, 20), sole, [0, -.055, 0], [.19, .05, .235]));
  if (o.toe) g.add(c.mk(c.sph, o.toe, [0, -.02, .13], [.13, .065, .1]));
  return g;
}
const SHOES = {
  sneakers(c, s) {
    const w = c.M.clay('#fffdf8'), g = shoeBase(c, c.M.clay('#5fa8ff'), w, { toe: w });
    [0, 1].forEach(i => g.add(c.mk(c.k.cap(.012, .08), w, [0, .08 - i * .022, .1 + i * .04], 1, [PI / 2 - .9, 0, PI / 2])));
    g.add(c.mk(c.k.cap(.016, .11), c.M.clay('#ff6b8a'), [s * .178, .0, .02], 1, [.9, 0, 0]));
    return g;
  },
  slippers(c, s) {
    const g = shoeBase(c, c.M.clay('#ffb3c7'), c.M.clay('#ff8fb1'));
    g.add(c.mk(c.sph, c.M.clay('#fff6f0'), [0, .07, .15], .06));
    [-1, 1].forEach(u => g.add(c.mk(c.k.cap(.028, .06), c.M.clay('#ffb3c7'), [u * .05, .1, .1], [1, 1, .6], [-.5, 0, -u * .35])));
    [-1, 1].forEach(u => g.add(c.mk(c.sph, c.M.gloss('#2b2433'), [u * .045, .04, .19], [.014, .018, .01])));
    return g;
  },
  boots(c, s) {
    const y = c.M.gloss('#ffd43b'), g = shoeBase(c, y, c.M.clay('#5a4a3a'), { toe: c.M.gloss('#ffe27a') });
    g.add(c.mk(c.k.cyl(.14, .13, .2, 24), y, [0, .12, -.04]));
    g.add(c.mk(c.k.torus(.14, .025), c.M.gloss('#ffe27a'), [0, .22, -.04], 1, [PI / 2, 0, 0]));
    g.add(c.mk(c.k.star(1, .45, .3), c.M.clay('#ffffff'), [s * .15, .0, .06], .04, [0, s * 1.2, 0]));
    return g;
  },
  skates(c, s) {
    const p = c.M.clay('#ff8fb1'), g = shoeBase(c, c.M.clay('#ffffff'), p, { toe: p });
    g.position.y = .05;
    [0, 1].forEach(i => g.add(c.mk(c.k.cap(.011, .08), p, [0, .08 - i * .022, .1 + i * .04], 1, [PI / 2 - .9, 0, PI / 2])));
    g.add(c.mk(c.k.rbox(.08, .025, .3, .01), c.M.silver(), [0, -.09, 0]));
    [-1, 1].forEach(z => [-1, 1].forEach(x => g.add(c.mk(c.k.cyl(.048, .048, .04, 18), c.M.gloss('#5fd3be'), [x * .07, -.115, z * .11], 1, [0, 0, PI / 2]))));
    g.add(c.mk(c.sph, c.M.gloss('#ff6f91'), [0, -.07, .2], .03));
    return g;
  },
  flippers(c, s) {
    const m = c.M.gloss('#3dc1ff'), g = shoeBase(c, m, m);
    const fin = c.extr('flipper', () => { const P = new c.T.Shape(); P.moveTo(-.12, 0); P.lineTo(-.2, .3); P.quadraticCurveTo(-.15, .36, -.1, .32); P.quadraticCurveTo(-.05, .38, 0, .33); P.quadraticCurveTo(.05, .38, .1, .32); P.quadraticCurveTo(.15, .36, .2, .3); P.lineTo(.12, 0); P.closePath(); return P; }, .02, .012);
    g.add(c.mk(fin, m, [0, -.07, .05], 1, [PI / 2, 0, 0]));
    [-.08, 0, .08].forEach(x => g.add(c.mk(c.k.cap(.01, .2), c.M.gloss('#249fd8'), [x, -.06, .22], 1, [PI / 2, 0, 0])));
    return g;
  },
  glow(c, s) {
    const neon = h => c.Mt('neon' + h, () => new c.T.MeshBasicMaterial({ color: new c.T.Color(h), toneMapped: false }));
    const cy = neon('#5ffcff'), pk = neon('#ff8ae0'), g = shoeBase(c, c.M.clay('#4b4590'), cy, { toe: c.M.clay('#5b55a8') });
    g.add(c.mk(c.k.torus(.1, .014), cy, [0, -.02, .135], [1, .62, 1], [PI / 2 - .25, 0, 0]));
    [0, 1].forEach(i => g.add(c.mk(c.k.cap(.012, .08), pk, [0, .08 - i * .022, .1 + i * .04], 1, [PI / 2 - .9, 0, PI / 2])));
    g.add(c.mk(c.k.cap(.016, .12), cy, [s * .18, .0, .02], 1, [.9, 0, 0]));
    return g;
  },
};

// ---------- 펫 (avatar.group 에 붙는 'pet' 그룹, 캐릭터 왼쪽 옆, 약 35% 크기) ----------
const petEyes = (c, g, y, z, dx = .1, r = .045) => [-1, 1].forEach(s => { g.add(c.mk(c.sph, c.M.gloss(EYE_DARK), [s * dx, y, z], [r, r * 1.2, r * .6])); g.add(c.mk(c.k.sph(8), c.k.white(), [s * dx + .015, y + .02, z + r * .5], r * .35)); });
const petCheeks = (c, g, y, z, dx = .2) => [-1, 1].forEach(s => g.add(c.mk(c.sph, c.k.std('#ff9fb3', .9), [s * dx, y, z], [.05, .03, .02])));
const PETS = {
  chick(c, b) {
    const y = c.M.clay('#ffd85a'), o = c.M.clay('#ffa53d');
    b.add(c.mk(c.sph, y, [0, .38, 0], [.4, .37, .38]));
    [-1, 1].forEach(s => { b.add(c.mk(c.sph, y, [s * .38, .36, -.02], [.1, .16, .08], [0, 0, s * .5])); b.add(c.mk(c.sph, o, [s * .14, .02, .1], [.1, .05, .13])); });
    [-.4, 0, .4].forEach(r => b.add(c.mk(c.sph, y, [Math.sin(r) * .06, .76, 0], [.04, .1, .04], [0, 0, -r])));
    b.add(c.mk(c.k.cone(.07, .13), o, [0, .37, .38], [1, 1, .6], [PI / 2, 0, 0]));
    petEyes(c, b, .48, .32, .14); petCheeks(c, b, .33, .3, .25);
    return (dt, t, bd) => { bd.position.y = Math.abs(Math.sin(t * 4)) * .12; };
  },
  slime(c, b) {
    const m = c.Mt('slimeM', () => new c.T.MeshPhysicalMaterial({ color: new c.T.Color('#74e0c0'), roughness: .12, clearcoat: 1, clearcoatRoughness: .05, transparent: true, opacity: .88, envMapIntensity: 1.1 }));
    b.add(c.mk(c.lathe('slime', [[0, 0], [.36, .01], [.45, .1], [.44, .24], [.33, .44], [.16, .6], [.05, .7], [0, .72]], 32), m));
    b.add(c.mk(c.sph, c.M.tint('#ffffff', .8), [-.18, .45, .2], [.05, .08, .03], [0, 0, .5]));
    petEyes(c, b, .3, .36, .12, .05); b.add(c.mk(c.ringGeo(.04, .012, PI, 8, 16), c.M.gloss(EYE_DARK), [0, .2, .4], 1, [0, 0, PI]));
    return (dt, t, bd) => { const k = Math.sin(t * 3.5); bd.scale.set(1 + k * .06, 1 - k * .08, 1 + k * .06); };
  },
  ghost(c, b) {
    const m = c.Mt('ghostM', () => new c.T.MeshPhysicalMaterial({ color: new c.T.Color('#fbf8ff'), roughness: .5, sheen: .8, sheenColor: new c.T.Color('#d9ccff'), transparent: true, opacity: .93, envMapIntensity: .6 }));
    const g = new c.T.Group(); g.position.y = .25; b.add(g);
    g.add(c.mk(c.lathe('ghost', [[0, 0], [.36, .0], [.38, .2], [.35, .42], [.24, .6], [0, .67]], 32), m));
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; g.add(c.mk(c.sph, m, [Math.sin(a) * .3, -.01, Math.cos(a) * .3], [.1, .09, .1])); }
    [-1, 1].forEach(s => g.add(c.mk(c.sph, m, [s * .38, .28, .05], [.08, .1, .07], [0, 0, s * .6])));
    petEyes(c, g, .4, .3, .11, .05); petCheeks(c, g, .3, .3, .21);
    g.add(c.mk(c.sph, c.k.std(MOUTH_RED, .6), [0, .27, .34], [.035, .045, .02]));
    return (dt, t, bd) => { bd.position.y = Math.sin(t * 2.2) * .08 + .05; bd.rotation.z = Math.sin(t * 1.7) * .08; };
  },
  cloud(c, b) {
    const m = c.M.clay('#ffffff'), g = new c.T.Group(); g.position.y = .35; b.add(g);
    [[0, .12, 0, .3], [-.27, 0, 0, .22], [.27, 0, 0, .22], [-.13, -.06, .08, .22], [.13, -.06, .08, .22], [0, -.02, -.12, .24]].forEach(([x, y, z, r]) => g.add(c.mk(c.sph, m, [x, y, z], r)));
    petEyes(c, g, .07, .27, .1, .04); petCheeks(c, g, -.02, .25, .2);
    g.add(c.mk(c.ringGeo(.035, .011, PI, 8, 16), c.M.gloss(EYE_DARK), [0, -.01, .29], 1, [0, 0, PI]));
    [-.15, .05, .2].forEach((x, i) => g.add(c.mk(c.lathe('drop', [[0, -1], [.6, -.6], [.7, 0], [.35, .7], [0, 1.4]], 12), c.M.gloss('#8fd0ff'), [x, -.3 - i % 2 * .08, .05], .035)));
    return (dt, t, bd) => { bd.position.y = Math.sin(t * 1.8) * .06; bd.position.x = Math.sin(t * .9) * .03; };
  },
  fish(c, b) {
    const glass = c.M.glass(), water = c.Mt('waterM', () => new c.T.MeshPhysicalMaterial({ color: new c.T.Color('#7cc8ff'), roughness: .1, transparent: true, opacity: .3, depthWrite: false, envMapIntensity: .8 }));
    b.add(c.mk(c.G('bowlG', () => new c.T.SphereGeometry(1, 32, 18, 0, PI * 2, .55, PI - .55)), glass, [0, .36, 0], .38));
    b.add(c.mk(c.G('waterG', () => new c.T.SphereGeometry(1, 28, 14, 0, PI * 2, 1.05, PI - 1.05)), water, [0, .36, 0], .35));
    b.add(c.mk(c.ringGeo(.32, .025, PI * 2, 8, 40), c.M.tint('#d8f0ff', .6), [0, .68, 0], 1, [PI / 2, 0, 0]));
    [[-.1, .06, .05, '#ffb3c7'], [.08, .06, -.06, '#fff1a8'], [.02, .05, .12, '#b8e6c0']].forEach(([x, y, z, h]) => b.add(c.mk(c.sph, c.M.clay(h), [x, y, z], [.06, .035, .06])));
    const f = new c.T.Group(); f.position.y = .36; f.userData.keep = 1; b.add(f);
    const fi = new c.T.Group(); fi.position.x = .1; fi.scale.setScalar(1.45); f.add(fi);
    const om = c.M.std('#ff7a1f', .35);
    fi.add(c.mk(c.sph, om, [0, 0, 0], [.07, .06, .11]));
    fi.add(c.mk(c.k.cone(.06, .1, 12), om, [0, 0, -.13], [.3, 1, 1], [-PI / 2, 0, 0]));
    fi.add(c.mk(c.sph, c.M.gloss(EYE_DARK), [.05, .02, .05], .014)); fi.add(c.mk(c.sph, c.M.gloss(EYE_DARK), [-.05, .02, .05], .014));
    mergeStatic(c.T, fi);
    return (dt, t) => { f.rotation.y = t * 1.3; fi.position.y = Math.sin(t * 3) * .03; };
  },
  drone(c, b) {
    const g = new c.T.Group(); g.position.y = .45; g.scale.setScalar(1.3); b.add(g);
    const w = c.M.clay('#f4f1ff'), ac = c.M.clay('#8f87ff');
    g.add(c.mk(c.k.rbox(.36, .16, .36, .07), w)); g.add(c.mk(c.k.rbox(.24, .06, .24, .03), ac, [0, .09, 0]));
    g.add(c.mk(c.sph, c.M.gloss('#2c2336'), [0, -.01, .18], [.06, .06, .03])); g.add(c.mk(c.k.sph(8), c.k.white(), [.02, .01, .2], .015));
    g.add(c.mk(c.sph, c.M.glow('#5fff9a', 1, 1), [.12, .07, .17], .02));
    const rot = [];
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => {
      const arm = new c.T.Group(); arm.rotation.y = Math.atan2(x, z); g.add(arm);
      arm.add(c.mk(c.k.cyl(.022, .022, .26, 8), ac, [0, .03, .17], 1, [PI / 2, 0, 0]));
      arm.add(c.mk(c.k.cyl(.05, .05, .05, 14), w, [0, .05, .36]));
      const r = new c.T.Group(); r.position.set(x * .255, .085, z * .255); r.userData.keep = 1; g.add(r);
      r.add(c.mk(c.k.rbox(.3, .012, .045, .005), c.M.tint('#c9c4e8', .7))); rot.push(r);
    });
    return (dt, t, bd) => { bd.position.y = Math.sin(t * 2.4) * .05; bd.rotation.z = Math.sin(t * 1.3) * .06; rot.forEach((r, i) => { r.rotation.y = t * 30 * (i % 2 ? 1 : -1); }); };
  },
};
export const PET_POS = [-1.0, 0, .3];  // 캐릭터 기준 펫 자리 (group 로컬)
export const PET_SCALE = .58;

// ---------- main ----------
export function addItems(T, av, itemsIn, k) {
  const items = normItems(itemsIn), c = kit(T, k), an = av.spec.animal, f = fitOf(an);
  const core = av.lean.children[0];
  const arms = core.children.filter(o => o.isGroup && Math.abs(Math.abs(o.position.x) - .6) < 1e-6 && Math.abs(o.position.y + .16) < 1e-6).sort((a, b) => a.position.x - b.position.x);
  const roots = { hat: [], face: [], outfit: [], hand: [], fx: [], back: [], shoes: [], pet: [] };
  // head box (core local, without arms) for helmet sizing
  const hb = { ex: A, ez: C, top: B, pts: [] };
  core.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(core.matrixWorld).invert(), bx = new T.Box3();
  core.children.forEach(ch => { if (arms.includes(ch)) return; ch.traverse(o => { if (!o.isMesh) return; bx.setFromObject(o); bx.applyMatrix4(inv); if (bx.max.y > -.3) { [bx.min.x, bx.max.x].forEach(x => [bx.min.y, bx.max.y].forEach(y => [bx.min.z, bx.max.z].forEach(z => hb.pts.push([x, y, z])))); hb.ex = Math.max(hb.ex, Math.abs(bx.min.x), bx.max.x); hb.top = Math.max(hb.top, bx.max.y); if (bx.min.z > -.4) hb.ez = Math.max(hb.ez, bx.max.z); } }); });
  const ctx = { T, c, an, f, core, arms, roots, items, headBox: hb, av };

  if (items.hat !== 'none' && HATS[items.hat]) {
    const H = new T.Group(); H.position.set(0, B + f.hat.y, f.hat.z); H.rotation.set(f.hat.rx, 0, f.hat.rz); H.scale.setScalar(f.hat.s); core.add(H); roots.hat.push(H);
    HATS[items.hat](c, H, ctx);
  }
  if (items.face !== 'none' && FACES[items.face]) FACES[items.face](c, ctx);
  if (items.outfit !== 'none' && OUTFITS[items.outfit]) OUTFITS[items.outfit](c, ctx);

  let holder = null, arm = null, pose = HOLD;
  if (items.hand !== 'none' && HANDS[items.hand] && arms[1]) {
    arm = arms[1]; pose = HOLD_POSE[items.hand] || HOLD;
    holder = new T.Group(); holder.position.set(0, -.3, .02); arm.add(holder); roots.hand.push(holder);
    const inner = new T.Group(); inner.scale.setScalar(HAND_SCALE[items.hand] || 1); inner.rotation.y = .35; inner.position.set(.05, 0, .12); holder.add(inner);
    HANDS[items.hand](c, inner, ctx);
    mergeStatic(T, inner);
  }
  // 모자·얼굴·옷은 움직이지 않으니 재질별로 합친다 (캐릭터 15명이면 드로우콜이 크게 준다)
  [...roots.hat, ...roots.face, ...roots.outfit].forEach(r => mergeStatic(T, r));
  let fxTick = null;
  if (items.fx !== 'none' && FXS[items.fx]) { const g = new T.Group(); av.group.add(g); roots.fx.push(g); fxTick = FXS[items.fx](c, g, ctx); }

  // 등 · 신발 · 펫 (2차)
  let backTick = null, petTick = null, petBody = null;
  if (items.back !== 'none' && BACKS[items.back]) {
    const g = new T.Group(); core.add(g); roots.back.push(g);
    backTick = BACKS[items.back](c, g, ctx) || ctx.backTick || null;
    mergeStatic(T, g);
    if (ctx.hideTail) core.traverse(o => { if (o.userData.tail) o.visible = false; });
  }
  if (items.shoes !== 'none' && SHOES[items.shoes] && av.feet) {
    const pair = new T.Group(); av.feet[0].parent.add(pair); roots.shoes.push(pair);   // 두 짝을 한 그룹에서 합친다
    av.feet.forEach(foot => {
      const s = Math.sign(foot.position.x) || 1, w = new T.Group(); w.position.copy(foot.position); pair.add(w);
      w.add(SHOES[items.shoes](c, s)); foot.visible = false;
    });
    mergeStatic(T, pair);
    if (items.shoes === 'skates') av.lift = .055;
  }
  if (items.pet !== 'none' && PETS[items.pet]) {
    const pg = new T.Group(); pg.name = 'pet'; pg.position.set(...PET_POS); pg.scale.setScalar(PET_SCALE); av.group.add(pg); roots.pet.push(pg);
    petBody = new T.Group(); petBody.name = 'petBody'; pg.add(petBody);
    petTick = PETS[items.pet](c, petBody, ctx); mergeStatic(T, petBody);
    pg.userData.base = pg.position.clone(); av.pet = pg;
  }

  Object.values(roots).forEach((list, i) => list.forEach(r => r.traverse(o => { o.userData.item = Object.keys(roots)[i]; if (o.isMesh) o.castShadow = false; })));

  const qInv = new T.Quaternion();
  const syncHand = () => {
    if (!holder) return;
    if (av.mood !== 'happy') { arm.rotation.z = Math.max(arm.rotation.z, pose.z); arm.rotation.x = pose.x; }
    arm.updateMatrix(); qInv.copy(arm.quaternion).invert(); holder.quaternion.copy(qInv);
  };
  const orig = av.tick.bind(av);
  av.tick = (dt, t) => { orig(dt, t); syncHand(); if (fxTick) fxTick(dt || 0, t || 0); if (backTick) backTick(dt || 0, t || 0); if (petTick) petTick(dt || 0, (t || 0) + petPh, petBody); };
  const petPh = Math.random() * 6;
  syncHand(); if (fxTick) fxTick(0, 0); if (backTick) backTick(0, 0); if (petTick) petTick(0, petPh, petBody);

  // 모자 높이 반영 (리더 왕관 위치 등)
  if (roots.hat.length) {
    core.updateMatrixWorld(true); const b = new T.Box3(); roots.hat.forEach(r => b.expandByObject(r));
    const topCore = b.max.y - core.getWorldPosition(new T.Vector3()).y;
    if (topCore > B) { const extra = topCore - B; av.topY = B * 2 + extra; av.height = Math.max(av.height, B * 2 + extra + .05); av.crownAnchor.position.y = B * 2 + extra - .02; }
  }
  return { items, roots, dispose() { Object.values(roots).flat().forEach(r => r.removeFromParent()); } };
}

/** 팀색 목도리. 돌려준 그룹을 removeFromParent() 하면 벗겨진다 */
export function teamScarf(T, av, color, k) {
  const c = kit(T, k), core = av.lean.children[0], roots = { outfit: [] };
  const g = scarfOf(c, { f: fitOf(av.spec.animal), core, roots }, String(color).toLowerCase());
  mergeStatic(T, g);
  g.traverse(o => { o.userData.item = 'outfit'; if (o.isMesh) o.castShadow = false; });
  return g;
}
