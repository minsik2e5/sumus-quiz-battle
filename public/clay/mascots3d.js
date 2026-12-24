// mascots3d.js — 섬 마스코트(문어·꽃게·바다거북·복어)와 응원단(물고기·불가사리·해파리·물범)을 학생 캐릭터와 같은
// 점토 재질(clayKit)·조명·점 눈·스티커 테두리로 three.js 에서 만든다. 그림은 clay.js renderScene 으로 한 장씩 굽고,
// 화면(2D 캔버스)은 /clay/mascot.js(MASCOT) 가 그 그림을 drawImage 로 그린다.
// 단위: 세계 1 = 게임 2D 코드의 G(크기) 1. 바닥 y = 0, 앞 = +z, 위 = +y.
import { clayKit, renderScene, queueScene, lighter, darker } from './clay.js';

const PI = Math.PI;
function mk(k, geo, mat, p, s, r) {
  const m = new k.T.Mesh(geo, mat);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s != null) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(s[0], s[1], s[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  return m;
}
// 두께가 줄어드는 관(촉수·다리). pts = [[x,y,z]...], r0 → r1
function taperTube(T, pts, r0, r1, seg = 28, rad = 12) {
  const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
  const fr = curve.computeFrenetFrames(seg, false), P = [], N = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u), r = r0 + (r1 - r0) * Math.pow(u, .9), nn = fr.normals[i], bb = fr.binormals[i];
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * PI * 2, cs = Math.cos(a), sn = Math.sin(a);
      const nx = cs * nn.x + sn * bb.x, ny = cs * nn.y + sn * bb.y, nz = cs * nn.z + sn * bb.z;
      P.push(c.x + r * nx, c.y + r * ny, c.z + r * nz); N.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I);
  return { g, curve };
}
// 두 점 사이 캡슐 (팔·다리 마디)
function limb(k, a, b, r, mat) {
  const T = k.T, A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const m = new T.Mesh(k.cap(r, Math.max(.001, L)), mat); m.position.copy(A).add(B).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m;
}

// ── 얼굴 (학생 캐릭터와 같은 점 눈·볼 빗금·작은 입) ──
// head: 머리 무리(가운데 = 머리 중심), (A,B,C) = 머리 타원 반지름. f = { eyeX, eyeY, mouthY, cheekX, cheekY, s(크기), mood }
function onEll(T, A, B, C, x, y) {
  const t = Math.max(0, 1 - x * x / (A * A) - y * y / (B * B)), z = C * Math.sqrt(t);
  return { p: new T.Vector3(x, y, z), n: new T.Vector3(x / (A * A), y / (B * B), z / (C * C)).normalize() };
}
function face(k, head, A, B, C, f) {
  const T = k.T, Z = new T.Vector3(0, 0, 1), s = f.s || 1, mood = f.mood || 'idle';
  const eyeM = k.gloss('#1e1822'), white = k.white();
  const stick = (obj, x, y, lift = 0, spin = 0) => { const { p, n } = onEll(T, A, B, C, x, y); obj.position.copy(p).addScaledVector(n, lift); obj.quaternion.setFromUnitVectors(Z, n); if (spin) obj.rotateZ(spin); head.add(obj); return obj; };
  for (const sd of [-1, 1]) {
    const eg = new T.Group(); stick(eg, sd * f.eyeX, f.eyeY, 0);
    if (mood === 'happy') eg.add(mk(k, k.torus(.06 * s, .019 * s, PI), eyeM, [0, -.02 * s, .01]));
    else if (mood === 'squint' || mood === 'dizzy') {
      // > < 꼭 감은 눈
      for (const q of [-1, 1]) eg.add(mk(k, k.cap(.016 * s, .06 * s), eyeM, [-sd * .012 * s, q * .022 * s, .01], 1, [0, 0, PI / 2 + q * sd * .55]));
    } else {
      const big = mood === 'gasp' || mood === 'wow' ? 1.18 : 1;
      eg.add(mk(k, k.sph(14), eyeM, [0, 0, 0], [.068 * s * big, .084 * s * big, .04 * s]));
      eg.add(mk(k, k.sph(8), white, [.022 * s, .03 * s, .034 * s], .02 * s * big)); eg.add(mk(k, k.sph(6), white, [-.02 * s, -.024 * s, .034 * s], .01 * s));
    }
    // 눈썹: look/focus = 화남(안쪽이 내려감), sad = 걱정(안쪽이 올라감)
    if (mood === 'look' || mood === 'focus' || mood === 'sad') {
      const ang = (mood === 'sad' ? -1 : 1) * sd * .45;
      eg.add(mk(k, k.cap(.015 * s, .07 * s), eyeM, [0, .125 * s, .01], 1, [0, 0, PI / 2 + ang]));
    }
  }
  // 볼 + 빗금
  const blushM = k.Mt('blush', () => new T.MeshBasicMaterial({ color: 0xffc6d2 })), hatchM = k.Mt('hatch', () => new T.MeshBasicMaterial({ color: 0xf07d99 }));
  for (const sd of [-1, 1]) {
    stick(mk(k, k.sph(12), blushM, null, [.085 * s, .052 * s, .025 * s]), sd * f.cheekX, f.cheekY, 0);
    [-1, 0, 1].forEach(i => stick(mk(k, k.cap(.01 * s, .036 * s), hatchM, null, [1, 1, .5]), sd * f.cheekX + i * .03 * s, f.cheekY, .02 * s, -.55));
  }
  // 입
  const mg = new T.Group(); stick(mg, 0, f.mouthY, .004);
  const mw = s * (f.mouthW || 1);
  if (mood === 'happy' || mood === 'cheer') {
    mg.add(mk(k, k.sph(14), k.gloss('#5a1f2c'), [0, -.01 * s, 0], [.06 * mw, .05 * s, .02 * s]));
    mg.add(mk(k, k.sph(10), k.std('#ff8a9a', .6), [0, -.03 * s, .012 * s], [.032 * mw, .02 * s, .012 * s]));
  } else if (mood === 'sad') mg.add(mk(k, k.torus(.04 * mw, .013 * s, PI), eyeM, [0, -.03 * s, 0]));
  else if (mood === 'look' || mood === 'gasp' || mood === 'wow') mg.add(mk(k, k.torus(.026 * s, .012 * s), eyeM, [0, 0, 0], [1, 1.25, 1]));
  else if (mood === 'focus') mg.add(mk(k, k.cap(.012 * s, .05 * mw), eyeM, [0, 0, 0], 1, [0, 0, PI / 2]));
  else if (mood === 'dizzy') { for (let i = 0; i < 4; i++) mg.add(mk(k, k.cap(.01 * s, .025 * s), eyeM, [(i - 1.5) * .022 * s, 0, 0], 1, [0, 0, (i % 2 ? .7 : -.7)])); }
  else mg.add(mk(k, k.torus(.042 * mw, .013 * s, PI), eyeM, [0, .005 * s, 0], 1, [0, 0, PI]));
  return head;
}

// ── 축구화 (바나나킥) ── 앞(+z)을 보는 신발, 바닥 y=0
function boot(k, col, stripe, s = 1) {
  const T = k.T, g = new T.Group();
  g.add(mk(k, k.rbox(.2 * s, .12 * s, .3 * s, .05 * s), k.clay(col), [0, .07 * s, .02 * s]));
  g.add(mk(k, k.rbox(.21 * s, .035 * s, .32 * s, .015 * s), k.clay('#eef1f6'), [0, .018 * s, .02 * s]));
  for (let i = 0; i < 3; i++) g.add(mk(k, k.rbox(.026 * s, .07 * s, .02 * s, .009 * s), k.clay(stripe), [.103 * s, .075 * s, (-.04 + i * .05) * s], 1, [0, 0, .25]));
  for (let i = 0; i < 3; i++) g.add(mk(k, k.rbox(.026 * s, .07 * s, .02 * s, .009 * s), k.clay(stripe), [-.103 * s, .075 * s, (-.04 + i * .05) * s], 1, [0, 0, -.25]));
  return g;
}
// 머리띠 (바나나킥 선수): 머리 타원(A,B,C) 의 높이 y 둘레
function headband(k, head, A, B, C, y, col, stripe, back = true) {
  const T = k.T, r = Math.sqrt(Math.max(0, 1 - y * y / (B * B)));
  const band = mk(k, k.torus(1, .1, PI * 2), k.clay(col), [0, y, 0], [A * r * 1.02, C * r * 1.02, 1], [PI / 2, 0, 0]); band.scale.z = .45; head.add(band);
  const st = mk(k, k.torus(1, .05, PI * 2), k.clay(stripe), [0, y + .004, 0], [A * r * 1.05, C * r * 1.05, 1], [PI / 2, 0, 0]); st.scale.z = .3; head.add(st);
  if (back) for (const sd of [-1, 1]) {   // 뒤로 묶은 끈 두 가닥
    const t = mk(k, k.sph(14), k.clay(col), [sd * .05, y - .07, -C * r - .02], [.035, .1, .02], [0, 0, sd * .5]); head.add(t);
  }
  head.add(mk(k, k.sph(12), k.clay(col), [0, y, -C * r - .01], [.04, .035, .03]));
}

// 줄 잡은 문어 팔: 어깨(sh) → 손(to). 손끝이 줄 끝을 한 바퀴 감싼다 (줄 끝 = to 자리)
function ropeArm(T, k, M, sk, sh, to, sd) {
  const g = new T.Group(), [hx, hy] = to, z = sh[2] + .06, dx = hx - sh[0], dy = hy - sh[1];
  const pts = [sh, [sh[0] + sd * (.1 + Math.abs(dx) * .4), sh[1] + dy * .04, z + .02], [hx + sd * .03, sh[1] + dy * .42, z + .05], [hx + sd * .035, hy - .1, z + .02], [hx - sd * .035, hy - .035, z + .075], [hx - sd * .05, hy + .035, z + .03], [hx + sd * .01, hy + .06, z - .02]];
  const { g: geo, curve } = taperTube(T, pts, .085, .036, 48); g.add(new T.Mesh(geo, M)); g.add(mk(k, k.sph(14), M, pts[6], .036)); g.add(mk(k, k.sph(16), M, sh, .085));
  for (let j = 0; j < 5; j++) { const p = curve.getPointAt(.2 + j * .1); g.add(mk(k, k.sph(10), sk, [p.x - sd * (.03 + j * .006), p.y + .02, p.z + .066 - j * .006], [.026 - j * .002, .026 - j * .002, .012])); }
  return g;
}

// ═════════ 문어 ═════════
// o = { mood, hat: 'captain'|'band', legs(개수 기본 8), ph(다리 흔들기 0..1), cheer(손 흔드는 팔), restBoot,
//       col(몸 색), eye(눈·입 크기 배율), arms: 'eyes'(두 다리로 눈을 가림: 술래가 셀 때) | 'up'(두 다리를 번쩍: 돌아봤을 때),
//       hold(오른쪽 앞다리 하나를 비움: 줄 잡는 팔은 따로 그림), wave(왼쪽 앞다리를 들어 흔듦), only:'arm' + to:[x,y](줄 잡은 팔만, 손 자리) }
const OCTO = '#ff8d80';
function buildOcto(T, k, o) {
  const g = new T.Group(), col = o.col || OCTO, M = k.clay(col), Ml = k.clay(lighter(col, .55)), sk = k.clay('#ffd3cb');
  const hy = .66, A = .36, B = .38, C = .34;
  if (o.only === 'arm') return ropeArm(T, k, M, sk, [.25, .33, .1], o.to || [.45, .9], 1);
  const head = new T.Group(); head.position.set(0, hy, 0); g.add(head);
  head.add(mk(k, k.sph(30), M, [0, 0, 0], [A, B, C]));
  // 머리 점 무늬
  for (const [x, y, z, r] of [[-.2, .2, .2, .045], [.16, .26, .22, .035], [.27, .05, .2, .03], [-.29, -.02, .16, .03], [.05, .33, .12, .03], [-.12, .3, -.2, .04], [.2, .1, -.26, .045], [-.25, .05, -.2, .035], [0, -.05, -.33, .05]]) {
    const d = new T.Vector3(x / A, y / B, z / C).normalize(), p = new T.Vector3(d.x * A, d.y * B, d.z * C);
    const m = mk(k, k.sph(12), Ml, [p.x, p.y, p.z], [r, r, r * .35]); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), d); head.add(m);
  }
  const es = o.eye || 1;
  face(k, head, A, B, C, { eyeX: .13 * (es > 1 ? 1.12 : 1), eyeY: .02, cheekX: .23 * (es > 1 ? 1.1 : 1), cheekY: -.1 - (es - 1) * .05, mouthY: -.12 - (es - 1) * .1, s: 1.25 * es, mood: o.mood });
  // 모자
  if (o.hat === 'captain') {
    const hat = new T.Group(); hat.position.set(0, B * .88, -.02); hat.rotation.x = -.18; head.add(hat);
    const navy = k.clay('#2c4f86');
    hat.add(mk(k, k.cyl(.25, .27, .1, 40), k.clay('#ffffff'), [0, .02, 0]));
    hat.add(mk(k, k.sph(30), navy, [0, .09, 0], [.29, .09, .29]));
    hat.add(mk(k, k.cyl(.255, .255, .025, 40), navy, [0, .07, 0]));
    if (o.arms) { // 술래: 뒤에서 봐도 선장 모자로 보이게 뒤쪽 리본 두 가닥 + 꼭대기 단추
      const red = k.clay('#ff5a6e');
      hat.add(mk(k, k.cyl(.262, .272, .034, 40), red, [0, .015, 0]));
      hat.add(mk(k, k.sph(16), red, [0, .185, 0], [.05, .035, .05]));
      hat.add(mk(k, k.sph(14), red, [0, -.005, -.285], [.05, .04, .03]));
      for (const sd of [-1, 1]) hat.add(mk(k, k.cap(.03, .15), red, [sd * .065, -.1, -.325], [1.25, 1, .4], [.18, 0, sd * .32]));
    }
    const visor = mk(k, k.sph(24), k.clay('#1d355e'), [0, -.015, .2], [.21, .03, .13]); hat.add(visor);
    const badge = mk(k, k.star(.045, .02, .02), k.gold(), [0, .03, .26]); hat.add(badge);
  } else if (o.hat === 'band') headband(k, head, A, B, C, .2, '#ffffff', '#4f8dff');
  // 다리: 머리 아래에서 바깥으로 뻗어 바닥에 닿고 끝이 말려 올라감
  const n = o.legs || 8, ph = (o.ph || 0) * PI * 2;
  for (let i = 0; i < n; i++) {
    if (o.arms && (i === 1 || i === 2)) continue;   // 앞쪽 두 다리는 팔로 씀
    if (o.hold && i === 0 || o.wave && i === 3) continue;
    const a = (i + .5) / n * PI * 2 + PI / n * .2, sw = Math.sin(ph + i * 1.7) * .14, cs = Math.cos(a + sw * .35), sn = Math.sin(a + sw * .35);
    const R0 = .1, R1 = .38 + .03 * Math.sin(i * 2.3), R2 = .52 + sw * .1;
    const pts = [[cs * R0, hy - .2, sn * R0], [cs * (R0 + .12), hy - .38, sn * (R0 + .12)], [cs * R1, .1 + Math.max(0, sw) * .05, sn * R1], [cs * R2, .05, sn * R2], [cs * (R2 + .05), .13 + sw * .06, sn * (R2 + .05)], [cs * (R2 - .01), .18 + sw * .08, sn * (R2 - .01)]];
    const { g: geo, curve } = taperTube(T, pts, .1, .022);
    g.add(new T.Mesh(geo, M)); g.add(mk(k, k.sph(10), M, pts[5], .022));
    for (let j = 0; j < 4; j++) { const p = curve.getPointAt(.45 + j * .12); g.add(mk(k, k.sph(10), sk, [p.x * 1.03, p.y - .045 + j * .006, p.z * 1.03], [.022, .012, .022])); }
  }
  if (o.arms) for (const sd of [-1, 1]) {
    const w = Math.sin(ph + (sd > 0 ? 0 : 1.2)) * .03;
    const pts = o.arms === 'up'
      ? [[sd * .12, hy - .2, .06], [sd * .44, hy - .22, .2], [sd * .65, hy + .06, .22], [sd * .64 + w, hy + .34, .2], [sd * .5 + w, hy + .44, .2], [sd * .43 + w, hy + .34, .22]]
      : [[sd * .1, hy - .22, .06], [sd * .42, hy - .24 + w, .26], [sd * .47, hy - .02 + w, .32], [sd * .3, hy + .08, .4], [sd * .12, hy + .04, .42], [sd * .06, hy - .02, .42]];
    const { g: geo, curve } = taperTube(T, pts, .09, .046);
    g.add(new T.Mesh(geo, M)); g.add(mk(k, k.sph(14), M, pts[5], .046));
    if (o.arms === 'up') for (let j = 0; j < 4; j++) { const p = curve.getPointAt(.42 + j * .13); g.add(mk(k, k.sph(10), sk, [p.x - sd * .012, p.y, p.z + .07 - j * .008], [.032 - j * .003, .032 - j * .003, .014])); }
  }
  if (o.wave) {   // 왼팔을 들어 흔듦 (신날 때)
    const w = Math.sin(ph) * .09, pts = [[-.12, hy - .2, .05], [-.42, hy - .18, .17], [-.6 - w * .4, hy + .08, .2], [-.6 - w, hy + .32, .18], [-.5 - w * 1.4, hy + .44, .18], [-.43 - w * 1.4, hy + .38, .2]];
    const { g: geo, curve } = taperTube(T, pts, .095, .035); g.add(new T.Mesh(geo, M)); g.add(mk(k, k.sph(14), M, pts[5], .035));
    for (let j = 0; j < 4; j++) { const p = curve.getPointAt(.42 + j * .13); g.add(mk(k, k.sph(10), sk, [p.x + .012, p.y, p.z + .06 - j * .008], [.028 - j * .003, .028 - j * .003, .013])); }
  }
  if (o.restBoot) { const b = boot(k, '#2a3a64', '#ff6a5e', .9); b.position.set(-.38 * (o.back ? -1 : 1), 0, .16); b.rotation.y = .4; g.add(b); }
  return g;
}

// ═════════ 꽃게 ═════════
// o = { mood, claws: {L, R} 각 'down'|'up'|'none', y(몸 높이), band, restBoot, only:'claw' + to:[x,y](줄 잡은 왼쪽 집게만, 줄 끝 자리), step(다리 번갈아 들기 0|1) }
const CRAB = '#ff9066';
function crabClaw(k, M, Ml, sd, up, y) {
  const T = k.T, g = new T.Group(), sx = sd * .3, sy = y - .02;
  const ex = sd * (up ? .46 : .5), ey = up ? y + .36 : y - .06, cx = sd * (up ? .5 : .56), cy = up ? y + .5 : y + .06;
  g.add(limb(k, [sx, sy, .06], [ex, ey, .1], .045, M));
  g.add(limb(k, [ex, ey, .1], [cx, cy - .06, .12], .04, M));
  const palm = mk(k, k.sph(20), M, [cx, cy, .12], [.12, .1, .085], [0, 0, sd * (up ? .3 : .6)]); g.add(palm);
  const open = up ? .5 : .25;
  for (const q of [-1, 1]) {   // 집게 두 쪽
    const f = mk(k, k.sph(16), q > 0 ? Ml : M, [0, 0, 0], [.04, .1, .045]);
    const piv = new T.Group(); piv.position.set(cx + sd * .02, cy + .07, .12); piv.rotation.z = -sd * (.1 + q * open * .5); f.position.set(q * .045, .06, 0); piv.add(f); g.add(piv);
  }
  return g;
}
function buildCrab(T, k, o) {
  const g = new T.Group(), col = CRAB, M = k.clay(col), Ml = k.clay(lighter(col, .45)), y = o.y ?? .4;
  const A = .38, B = .22, C = .28;
  if (o.only === 'claw') {   // 어깨 → 팔꿈치 → 손목 → 줄을 문 집게 (집게 사이 = to)
    const [hx, hy] = o.to || [-.5, .9], el = [-.6, y + (hy - y) * .22, .14], wr = [hx - .035, hy - .17, .14];
    g.add(limb(k, [-.37, y - .07, .06], el, .045, M)); g.add(limb(k, el, wr, .042, M)); g.add(mk(k, k.sph(20), M, [wr[0], wr[1] + .05, .14], [.1, .085, .075], [0, 0, -.2]));
    for (const q of [-1, 1]) { const f = mk(k, k.sph(18), q > 0 ? Ml : M, [q * .048, .062, 0], [.036, .092, .042], [0, 0, q * .22]), piv = new T.Group(); piv.position.set(hx, hy - .07, .14); piv.rotation.z = -.12; piv.add(f); g.add(piv); }
    return g;
  }
  const body = new T.Group(); body.position.set(0, y, 0); g.add(body);
  body.add(mk(k, k.sph(32), M, [0, 0, 0], [A, B, C]));
  for (const [x, z] of [[-.16, -.1], [.14, -.14], [0, -.2], [-.24, .02], [.24, .04]]) body.add(mk(k, k.sph(12), Ml, [x, B * .9 * Math.sqrt(Math.max(0, 1 - x * x / (A * A) - z * z / (C * C))), z], [.04, .016, .04]));
  face(k, body, A, B, C, { eyeX: .2, eyeY: .05, cheekX: .24, cheekY: -.04, mouthY: -.04, s: .9, mood: o.mood === 'look' ? 'look' : o.mood, mouthW: 1.1 });
  // 얼굴의 점 눈은 몸 앞에 두고, 위로 솟은 눈자루 끝에는 동그란 눈알 (꽃게다움)
  for (const sd of [-1, 1]) {
    body.add(limb(k, [sd * .08, .14, .08], [sd * .12, .34, .1], .028, M));
    body.add(mk(k, k.sph(16), k.clay('#fff8f2'), [sd * .12, .37, .1], .062));
    body.add(mk(k, k.sph(12), k.gloss('#1e1822'), [sd * .125, .375, .155], [.03, .036, .016]));
    body.add(mk(k, k.sph(6), k.white(), [sd * .125 + .01, .39, .167], .008));
  }
  if (o.band) headband(k, body, A, B, C, .08, '#ffffff', '#ffd23f', false);
  // 다리 3쌍: 몸 옆에서 부채꼴로 (앞·옆·뒤), 무릎이 위로 꺾였다 바닥으로
  const Mk = k.clay(darker(col, .06));
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    if (o.restBoot && sd === (o.back ? 1 : -1) && i === 2) continue;
    const a = (i - 1) * .6 - .25, dx = sd * Math.cos(a), dz = Math.sin(a), bx = sd * .3, bz = dz * .14;
    const lift = o.step != null && (i + (sd > 0 ? 1 : 0)) % 2 === o.step ? .05 : 0, knee = [bx + dx * .2, y + .1 - i * .025 + lift * .5, bz + dz * .22], foot = [bx + dx * .32, .03 + lift, bz + dz * .36];
    g.add(limb(k, [bx, y - .03, bz], knee, .034, M)); g.add(mk(k, k.sph(12), Mk, knee, .036)); g.add(limb(k, knee, foot, .028, M));
    g.add(mk(k, k.sph(10), Mk, foot, .03));
  }
  if (o.restBoot) { const b = boot(k, '#253048', '#ffd23f', .75); b.position.set(-.62 * (o.back ? -1 : 1), 0, .1); b.rotation.y = .5; g.add(b); }
  const cl = o.claws || { L: 'down', R: 'down' };
  if (cl.L !== 'none') g.add(crabClaw(k, M, Ml, -1, cl.L === 'up', y));
  if (cl.R !== 'none') g.add(crabClaw(k, M, Ml, 1, cl.R === 'up', y));
  return g;
}

// ═════════ 바다거북 ═════════
const TURTLE = '#86d473', SHELL = '#4f9c55';
function buildTurtle(T, k, o) {
  const g = new T.Group(), Ms = k.clay(TURTLE), sy = .56;
  // 몸(등껍질 + 배)
  g.add(mk(k, k.sph(30), Ms, [0, sy, 0], [.3, .36, .22]));
  g.add(mk(k, k.sph(30), k.clay('#f6e3a0'), [0, sy - .01, .07], [.26, .32, .17]));
  for (let i = -2; i <= 2; i++) { const yy = sy + i * .1, w = .25 * Math.sqrt(Math.max(0, 1 - (i * .1 / .32) ** 2)); g.add(mk(k, k.cap(.008, w * 1.5), k.clay('#d8bd6c'), [0, yy, .07 + .17 * Math.sqrt(Math.max(0, 1 - (i * .1 / .32) ** 2)) - .005], 1, [0, 0, PI / 2])); }
  const shell = new T.Group(); shell.position.set(0, sy, -.03); g.add(shell);
  shell.add(mk(k, k.sph(32), k.clay(SHELL), [0, 0, 0], [.34, .4, .24]));
  shell.add(mk(k, k.torus(1, .06, PI * 2), k.clay('#d8b46a'), [0, 0, .02], [.34, .4, .6]));
  const plate = k.clay(lighter(SHELL, .35));
  for (const [x, y] of [[0, 0], [0, .22], [0, -.22], [-.17, .11], [.17, .11], [-.17, -.11], [.17, -.11]]) {
    const z = -.24 * Math.sqrt(Math.max(0, 1 - x * x / .1156 - y * y / .16));
    const m = mk(k, k.sph(6), plate, [x, y, z - .005], [.085, .085, .025]); m.lookAt(new T.Vector3(x * 3, y * 3, -1)); shell.add(m);
  }
  // 머리
  const hy = sy + .44, head = new T.Group(); head.position.set(0, hy, .02); g.add(head);
  head.add(mk(k, k.sph(28), Ms, [0, 0, 0], [.2, .19, .18]));
  face(k, head, .2, .19, .18, { eyeX: .085, eyeY: .02, cheekX: .14, cheekY: -.07, mouthY: -.08, s: .8, mood: o.mood });
  headband(k, head, .2, .19, .18, .12, '#ff5a6e', '#ffffff');
  // 팔
  const up = o.mood === 'happy';
  for (const sd of [-1, 1]) g.add(limb(k, [sd * .27, sy + .14, .02], up ? [sd * .38, sy + .52, .06] : [sd * .44, sy - .02, .08], .055, Ms));
  // 쉬는 다리 + 축구화 (차는 다리는 화면이 그린다)
  const bs = o.back ? -1 : 1;
  g.add(limb(k, [-.14 * bs, .3, 0], [-.2 * bs, .1, .04], .07, Ms));
  if (o.restBoot !== false) { const b = boot(k, '#1f2a44', '#4fe3ff', .85); b.position.set(-.2 * bs, 0, .06); b.rotation.y = .3; g.add(b); }
  return g;
}

// ═════════ 복어 ═════════
const PUFF = '#ffd860';
function buildPuffer(T, k, o) {
  const g = new T.Group(), M = k.clay(PUFF), cy = .62, R = .33;
  const body = new T.Group(); body.position.set(0, cy, 0); g.add(body);
  body.add(mk(k, k.sph(32), M, [0, 0, 0], R));
  body.add(mk(k, k.sph(28), k.clay('#fff4cf'), [0, -.12, .1], [.25, .2, .24]));
  // 가시
  const spM = k.clay('#f0b13a'), up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 46; i++) {
    const yy = 1 - (i + .5) / 46 * 2, rr = Math.sqrt(1 - yy * yy), a = i * 2.39996, d = new T.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr);
    if (d.z > .55 && d.y < .5 && d.y > -.6) continue;   // 얼굴 자리는 비움
    const m = mk(k, k.cone(.035, .09, 10), spM); m.position.copy(d).multiplyScalar(R + .03); m.quaternion.setFromUnitVectors(up, d); body.add(m);
  }
  face(k, body, R, R, R, { eyeX: .13, eyeY: .06, cheekX: .21, cheekY: -.06, mouthY: -.08, s: 1.05, mood: o.mood });
  headband(k, body, R, R, R, .2, '#ffffff', '#8a5cff');
  // 옆지느러미 + 꼬리
  const fin = k.clay('#ffae4a');
  for (const sd of [-1, 1]) body.add(mk(k, k.sph(16), fin, [sd * (R + .03), -.02, .02], [.04, .1, .07], [0, 0, sd * .5]));
  body.add(mk(k, k.sph(18), k.clay('#7cc8ff'), [0, -.02, -R - .05], [.16, .12, .04], [.3, 0, 0]));
  // 지느러미 다리 + 축구화
  for (const sd of (o.restBoot !== false ? [o.back ? 1 : -1] : [])) {
    g.add(limb(k, [sd * .13, cy - .26, .05], [sd * .2, .1, .07], .045, fin));
    const b = boot(k, '#2c2150', '#ff8ad8', .8); b.position.set(sd * .2, 0, .08); b.rotation.y = .3; g.add(b);
  }
  return g;
}

// ═════════ 응원단 ═════════
// o = { kind: fish|star|jelly|seal, color, mood: idle|happy|gasp }
function buildFan(T, k, o) {
  const g = new T.Group(), col = o.color || '#ff8a5c', M = k.clay(col), Md = k.clay(darker(col, .15)), mood = o.mood === 'happy' ? 'happy' : o.mood === 'gasp' ? 'gasp' : 'idle';
  const armUp = mood === 'happy' ? 1 : mood === 'gasp' ? .6 : 0;
  if (o.kind === 'star') {
    const st = new T.Group(); st.position.set(0, .48, 0); g.add(st);
    const m = mk(k, k.star(.46, .22, .18), M); st.add(m);
    for (let i = 0; i < 5; i++) { const a = PI / 2 + i * PI * 2 / 5; st.add(mk(k, k.sph(8), k.clay(lighter(col, .6)), [Math.cos(a) * .28, Math.sin(a) * .28, .12], .03)); }
    const fh = new T.Group(); fh.position.set(0, -.02, .1); st.add(fh); face(k, fh, .3, .3, .06, { eyeX: .09, eyeY: .03, cheekX: .15, cheekY: -.05, mouthY: -.07, s: .9, mood });
    if (mood === 'happy') st.rotation.z = .15;
  } else if (o.kind === 'jelly') {
    const bell = new T.Group(); bell.position.set(0, .45, 0); g.add(bell);
    const dome = mk(k, new T.SphereGeometry(1, 40, 20, 0, PI * 2, 0, PI / 2), M, [0, 0, 0], [.38, .34, .34]); bell.add(dome);
    bell.add(mk(k, k.cyl(.38, .38, .02, 40), Md, [0, 0, 0]));
    const fh = new T.Group(); fh.position.set(0, .1, 0); bell.add(fh); face(k, fh, .36, .26, .33, { eyeX: .11, eyeY: 0, cheekX: .19, cheekY: -.06, mouthY: -.07, s: .95, mood });
    for (let i = 0; i < 5; i++) { const x = (i - 2) * .12, z = (i % 2 ? .05 : -.05); const { g: geo } = taperTube(T, [[x, .44, z], [x + .04, .3, z], [x - .03, .16, z], [x + .02, .03, z]], .03, .015, 16, 8); g.add(new T.Mesh(geo, Md)); }
  } else if (o.kind === 'seal') {
    const body = new T.Group(); body.position.set(0, .4, 0); g.add(body);
    body.add(mk(k, k.sph(30), M, [0, 0, 0], [.32, .4, .28]));
    body.add(mk(k, k.sph(24), k.clay(lighter(col, .55)), [0, -.06, .1], [.22, .26, .2]));
    face(k, body, .32, .4, .28, { eyeX: .1, eyeY: .16, cheekX: .17, cheekY: .06, mouthY: .02, s: .9, mood });
    body.add(mk(k, k.sph(10), k.gloss('#2a2130'), [0, .1, .27], [.035, .028, .02]));
    for (const sd of [-1, 1]) body.add(mk(k, k.sph(16), Md, [sd * .3, -.05 + armUp * .25, .04], [.07, .17, .06], [0, 0, sd * (.5 + armUp * 1.6)]));
  } else { // fish
    const body = new T.Group(); body.position.set(0, .5, 0); g.add(body);
    body.add(mk(k, k.sph(30), M, [0, 0, 0], [.4, .32, .3]));
    body.add(mk(k, k.sph(24), k.clay(lighter(col, .55)), [0, -.1, .09], [.28, .16, .22]));
    face(k, body, .4, .32, .3, { eyeX: .12, eyeY: .05, cheekX: .2, cheekY: -.06, mouthY: -.07, s: .95, mood });
    const tail = mk(k, k.sph(18), Md, [0, .05, -.33], [.04, .2, .12], [.5, 0, 0]); body.add(tail);
    body.add(mk(k, k.sph(16), Md, [0, .3, -.05], [.03, .1, .14]));
    for (const sd of [-1, 1]) body.add(mk(k, k.sph(16), Md, [sd * .38, -.02 + armUp * .18, .04], [.06, .14, .05], [0, 0, sd * (.6 + armUp * 1.4)]));
  }
  return g;
}


// ═════════ 배경 소품: 야자수 · 바위 · 섬 ═════════
// 야자수: 바닥에서 키 1, o = { lean(±1) }
function palmTree(k, lean = 1) {
  const T = k.T, g = new T.Group(), bark = k.clay('#b07a45'), barkD = k.clay('#8f5f33');
  const top = [lean * .22, 1, 0];
  const { g: geo, curve } = taperTube(T, [[0, 0, 0], [lean * .02, .35, 0], [lean * .1, .7, 0], top], .055, .035, 24, 12);
  g.add(new T.Mesh(geo, bark));
  for (let i = 1; i < 9; i++) { const p = curve.getPointAt(i / 9.5), r = .058 - i * .0025; g.add(mk(k, k.torus(1, .18), barkD, [p.x, p.y, p.z], [r, r, r * 1.4], [PI / 2, 0, 0])); }
  const leafA = k.clay('#5cc06a'), leafB = k.clay('#46a858');
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * PI * 2 + .2, len = .34 + (i % 2) * .06, L = new T.Group(); L.position.set(...top); L.rotation.y = a; g.add(L);
    const M = i % 2 ? leafA : leafB;
    const s1 = mk(k, k.sph(16), M, [len * .45, .02, 0], [len * .5, .028, .085], [0, 0, .25]); L.add(s1);
    const s2 = mk(k, k.sph(16), M, [len * .95, -.1, 0], [len * .38, .024, .07], [0, 0, -.55]); L.add(s2);
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.1; g.add(mk(k, k.sph(14), k.clay('#7a5530'), [top[0] + Math.cos(a) * .05, top[1] - .05, Math.sin(a) * .05], .045)); }
  return g;
}
function rock(k, s = 1) {
  const T = k.T, g = new T.Group(), M = k.clay('#a9adb6'), Ml = k.clay('#c9ccd3');
  g.add(mk(k, k.sph(20), M, [0, .02 * s, 0], [.14 * s, .09 * s, .11 * s]));
  g.add(mk(k, k.sph(16), Ml, [-.05 * s, .06 * s, .03 * s], [.08 * s, .05 * s, .07 * s]));
  return g;
}
function buildPalm(T, k, o) { const g = palmTree(k, o.lean ?? 1); return g; }
// 퀴즈 섬: 윗면 = 반지름 1 원판(y=0), 옆면 두께 th. 화면 타원 비율 ratio 가 되도록 renderScene tilt = asin(ratio)
function buildIsland(T, k, o) {
  const g = new T.Group(), th = o.th || .1;
  const sand = k.clay('#f7e4b4'), cliff = k.clay('#d8b06f'), wet = k.clay('#bf9256');
  g.add(mk(k, k.cyl(1, .99, th * .55, 160), cliff, [0, -th * .275, 0]));
  g.add(mk(k, k.cyl(.99, .97, th * .45, 160), wet, [0, -th * .55 - th * .225, 0]));
  g.add(mk(k, k.sph(72), sand, [0, -.004, 0], [1, .028, 1]));
  // 가장자리 모래 둔덕
  g.add(mk(k, k.G('islandRim', () => new T.TorusGeometry(1, .025, 10, 160)), k.clay('#efd59b'), [0, 0, 0], [.985, .985, .6], [PI / 2, 0, 0]));
  const P = (x, z, obj) => { obj.position.x += x; obj.position.z += z; g.add(obj); return obj; };
  for (const pl of o.palms || []) { const p = palmTree(k, pl.lean); p.scale.setScalar(pl.h); P(pl.x, pl.z, p); }
  for (const r of o.rocks || []) { const q = rock(k, r.s); P(r.x, r.z, q); }
  return g;
}

export const BUILDERS = { octo: buildOcto, crab: buildCrab, turtle: buildTurtle, puffer: buildPuffer, fan: buildFan, palm: buildPalm, island: buildIsland };
// 그림 범위 (세계 단위): 모든 자세가 같은 범위·같은 발 기준점이라 자세를 바꿔도 크기·자리가 그대로
export const RECTS = { octo: [-.86, -.1, .86, 1.42], crab: [-.92, -.1, .92, 1.3], turtle: [-.64, -.1, .64, 1.38], puffer: [-.62, -.1, .62, 1.12], fan: [-.72, -.12, .72, 1.08], palm: [-.62, -.08, .82, 1.32] };
// 배경 장면별 빛 (구운 배경 bd-*.js 의 light 와 같은 값) + 배경 마감(대비·채도, backdrop3d.js GRADE)과 같은 색 보정
const SETS = {
  jr: { filter: 'saturate(1.08)', light(L) { L.sun.color.set('#ffd9b0'); L.sun.intensity = 2.9; L.hemi.color.set('#ffe6e0'); L.hemi.groundColor.set('#e8a878'); L.hemi.intensity = .85; L.rim.color.set('#ff9fbf'); L.rim.intensity = 1.1; return [-6, 5.6, 4.4]; } },
  mg: { filter: 'contrast(1.06) saturate(1.1)', light(L) { L.sun.color.set('#fff4e4'); L.sun.intensity = 3.6; L.hemi.color.set('#eaf6ff'); L.hemi.groundColor.set('#f0d8b8'); L.hemi.intensity = .95; L.rim.color.set('#ffe0ee'); L.rim.intensity = 1.6; return [-5, 10, 6]; } },
};
/** 한 장 그리기 (캐시는 clay.js 줄). key 는 부르는 쪽이 opts 로 만든 문자열 */
export function mascotImage(kind, opts = {}, ppu = 200) {
  const b = BUILDERS[kind]; if (!b) return Promise.resolve(null);
  const key = [kind, JSON.stringify(opts), ppu].join('|');
  if (kind === 'island') { // 섬: 윗면 타원 비율에 맞춰 기울이고, 테두리 없이 (가장자리는 2D 파도가 감쌈)
    const e = Math.asin(opts.ratio || .52), th = opts.th || .1;
    return queueScene(key, (T, k) => b(T, k, opts), { rect: [-1.12, -(Math.sin(e) + th * Math.cos(e) + .06), 1.12, Math.sin(e) * .8 + .45], ppu, rotY: 0, tilt: e, sticker: false });
  }
  // set: 구운 배경 속에 서는 마스코트 — 스티커 테두리 없이, 그 장면과 같은 빛·색 보정, 바닥에 지는 부드러운 그림자까지 한 장에
  if (opts.set) {
    const look = SETS[opts.set] || {}, R = RECTS[kind];
    return queueScene(key, (T, k) => b(T, k, opts), { rect: [R[0] - .22, R[1] - .1, R[2] + .4, R[3] + .06], ppu, rotY: opts.rotY ?? (opts.back ? PI : 0), tilt: opts.tilt ?? .133, sticker: false, ground: .34, light: look.light, filter: look.filter });
  }
  return queueScene(key, (T, k) => b(T, k, opts), { rect: RECTS[kind], ppu, rotY: opts.back ? PI : (opts.rotY ?? (kind === 'fan' ? 0 : -.18)), tilt: opts.tilt ?? .14, band: opts.band ?? .03 });
}
export { renderScene };
