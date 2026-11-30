// clay.js — 말랑 워드 레이스 클레이 동물 캐릭터 [3D]
export const ANIMALS = [
  { id: 'bear', name: '곰', emoji: '🐻', color: '#c69472' },
  { id: 'bunny', name: '토끼', emoji: '🐰', color: '#fff3e0' },
  { id: 'cat', name: '고양이', emoji: '🐱', color: '#b8bfcc' },
  { id: 'penguin', name: '펭귄', emoji: '🐧', color: '#72b8ff' },
  { id: 'chick', name: '병아리', emoji: '🐥', color: '#ffd85a' },
  { id: 'frog', name: '개구리', emoji: '🐸', color: '#8edb75' },
  { id: 'pig', name: '돼지', emoji: '🐷', color: '#ff9cbb' },
  { id: 'panda', name: '판다', emoji: '🐼', color: '#fff3e0' },
  { id: 'fox', name: '여우', emoji: '🦊', color: '#ffb35c' },
  { id: 'hamster', name: '햄스터', emoji: '🐹', color: '#ffb35c' },
  { id: 'koala', name: '코알라', emoji: '🐨', color: '#b8bfcc' },
  { id: 'tiger', name: '호랑이', emoji: '🐯', color: '#ffb35c' },
];
export const COLORS = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
export const COLOR_NAMES = ['분홍', '주황', '노랑', '연두', '민트', '하늘', '보라', '갈색', '회색', '크림'];
export const ACCS = [
  { id: 'none', name: '없음', emoji: '🚫' }, { id: 'beanie', name: '털모자', emoji: '🧶' }, { id: 'bow', name: '리본', emoji: '🎀' },
  { id: 'cap', name: '야구모자', emoji: '🧢' }, { id: 'crown', name: '티아라', emoji: '👑' }, { id: 'glasses', name: '안경', emoji: '👓' },
  { id: 'headphones', name: '헤드폰', emoji: '🎧' }, { id: 'sprout', name: '새싹', emoji: '🌱' }, { id: 'flower', name: '꽃', emoji: '🌸' },
  { id: 'star', name: '별핀', emoji: '⭐' },
];
const AIDS = new Set(ANIMALS.map(a => a.id)), CIDS = new Set(ACCS.map(a => a.id));
const MOODS = new Set(['idle', 'happy', 'sad', 'wow', 'sleep']);

export function normSpec(s) {
  s = s || {};
  const animal = AIDS.has(s.animal) ? s.animal : 'bear';
  let color = s.color;
  if (typeof color === 'number') color = COLORS[color] || COLORS[0];
  if (typeof color !== 'string' || !/^#?[0-9a-f]{6}$/i.test(color)) color = ANIMALS.find(a => a.id === animal).color;
  if (color[0] !== '#') color = '#' + color;
  return { animal, color: color.toLowerCase(), acc: CIDS.has(s.acc) ? s.acc : 'none' };
}
export function randomAvatar() {
  const a = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  const color = Math.random() < .45 ? a.color : COLORS[Math.floor(Math.random() * COLORS.length)];
  return { animal: a.id, color, acc: ACCS[Math.floor(Math.random() * ACCS.length)].id };
}
function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = s => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}
export const lighter = (h, t = .5) => mix(h, '#ffffff', t);
export const darker = (h, t = .2) => mix(h, '#2b1f2e', t);

const A = .70, B = .66, C = .64;
let K = null;
export function clayKit(T) {
  if (K && K.T === T) return K;
  const geos = new Map(), mats = new Map();
  const G = (k, f) => { let g = geos.get(k); if (!g) { g = f(); geos.set(k, g); } return g; };
  const Mt = (k, f) => { let m = mats.get(k); if (!m) { m = f(); mats.set(k, m); } return m; };
  const col = h => new T.Color(h);
  K = {
    T, geos, mats, G, Mt,
    clay: h => Mt('c' + h, () => new T.MeshPhysicalMaterial({ color: col(h), roughness: .72, metalness: 0, sheen: .8, sheenRoughness: .5, sheenColor: col('#ffffff'), envMapIntensity: .5 })),
    std: (h, r = .8) => Mt('s' + h + r, () => new T.MeshStandardMaterial({ color: col(h), roughness: r, metalness: 0, envMapIntensity: .45 })),
    gloss: h => Mt('g' + h, () => new T.MeshPhysicalMaterial({ color: col(h), roughness: .18, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .9 })),
    gold: () => Mt('gold', () => new T.MeshPhysicalMaterial({ color: col('#ffc93c'), roughness: .28, metalness: .65, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: 1.2 })),
    white: () => Mt('white', () => new T.MeshBasicMaterial({ color: 0xffffff })),
    sweat: () => Mt('sweat', () => new T.MeshPhysicalMaterial({ color: col('#8fd0ff'), roughness: .1, clearcoat: 1, transparent: true, opacity: .85 })),
    lens: () => Mt('lens', () => new T.MeshPhysicalMaterial({ color: col('#d8efff'), roughness: .05, transparent: true, opacity: .3, depthWrite: false })),
    sph: (s = 20) => G('sph' + s, () => new T.SphereGeometry(1, s, Math.round(s * .7))),
    torus: (r, t, arc = Math.PI * 2) => G(`to${r}|${t}|${arc}`, () => new T.TorusGeometry(r, t, 8, 24, arc)),
    cone: (r, h, s = 16) => G(`co${r}|${h}|${s}`, () => new T.ConeGeometry(r, h, s)),
    cyl: (a, b, h, s = 18, open = false) => G(`cy${a}|${b}|${h}|${s}|${open}`, () => new T.CylinderGeometry(a, b, h, s, 1, open)),
    cap: (r, l) => G(`ca${r}|${l}`, () => new T.CapsuleGeometry(r, l, 6, 12)),
    star: (ro = 1, ri = .45, d = .3) => G(`st${ro}|${ri}|${d}`, () => {
      const s = new T.Shape();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? ri : ro, a = Math.PI / 2 + i * Math.PI / 5; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: d * .5, bevelSize: ro * .12, bevelSegments: 3, curveSegments: 4 });
      g.translate(0, 0, -d / 2); g.computeVertexNormals(); return g;
    }),
    rbox: (w, h, d, r) => {
      r = Math.min(r, h / 2 - .001, w / 2 - .001, d / 2 - .001);
      return G(`rb${[w, h, d, r].map(v => v.toFixed(3))}`, () => {
        const s = new T.Shape(), ww = w - 2 * r, dd = d - 2 * r, rr = Math.max(.0001, Math.min(r * .6, ww / 2, dd / 2)), x = -ww / 2, y = -dd / 2;
        s.moveTo(x + rr, y); s.lineTo(x + ww - rr, y); s.quadraticCurveTo(x + ww, y, x + ww, y + rr); s.lineTo(x + ww, y + dd - rr); s.quadraticCurveTo(x + ww, y + dd, x + ww - rr, y + dd);
        s.lineTo(x + rr, y + dd); s.quadraticCurveTo(x, y + dd, x, y + dd - rr); s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
        const g = new T.ExtrudeGeometry(s, { depth: Math.max(h - 2 * r, .001), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 8 });
        g.rotateX(-Math.PI / 2); g.translate(0, -(h - 2 * r) / 2, 0); g.computeVertexNormals(); return g;
      });
    },
  };
  return K;
}
export function disposeClayCache() {
  if (!K) return;
  K.geos.forEach(g => g.dispose()); K.mats.forEach(m => m.dispose()); K = null;
}

function mk(k, geo, mat, p, s, r) {
  const m = new k.T.Mesh(geo, mat);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s != null) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(s[0], s[1], s[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  return m;
}

export function buildAvatar(T, specIn, { teamColor } = {}) {
  const k = clayKit(T), spec = normSpec(specIn), an = spec.animal, col = spec.color;
  const Z = new T.Vector3(0, 0, 1);
  const surf = (x, y, side = 1) => {
    const t = Math.max(0, 1 - x * x / (A * A) - y * y / (B * B)), z = side * C * Math.sqrt(t);
    return { p: new T.Vector3(x, y, z), n: new T.Vector3(x / (A * A), y / (B * B), z / (C * C)).normalize() };
  };
  const group = new T.Group(), squash = new T.Group(), lean = new T.Group(), core = new T.Group();
  group.add(squash); squash.add(lean); lean.add(core); core.position.y = B;
  const bodyM = k.clay(col), lightM = k.clay(lighter(col, .55)), creamM = k.clay('#fff8ee'), darkM = k.clay('#4a3f52');
  const pinkM = k.std('#ffb3c6', .9), eyeM = k.gloss('#1e1822'), noseM = k.gloss('#3a2c38'), orangeM = k.clay('#ffa53d');
  const S = k.sph(20), S40 = k.sph(40);
  const add = (m, par = core) => { par.add(m); return m; };
  const stick = (obj, x, y, lift = 0, spin = 0, side = 1, par = core) => {
    const { p, n } = surf(x, y, side); obj.position.copy(p).addScaledVector(n, lift); obj.quaternion.setFromUnitVectors(Z, n);
    if (spin) obj.rotateZ(spin); par.add(obj); return obj;
  };
  const body = add(mk(k, S40, bodyM, [0, 0, 0], [A, B, C])); body.castShadow = true; body.receiveShadow = true;

  const cfg = { eyeX: .23, eyeY: .07, mouthY: -.14, mouthLift: .005, cheekX: .4, cheekY: -.1, beak: false, flipper: false, armM: bodyM, footM: k.clay(darker(col, .12)), hatS: 1, hatY: 0, extraTop: .06, wideMouth: false, eyeAt: null, mouthPar: null, mouthPos: null };
  const each = f => [-1, 1].forEach(f);
  const muzzle = (y, w, h, d, m = lightM) => { const g = new T.Group(); stick(g, 0, y, -.02); add(mk(k, S, m, [0, 0, 0], [w, h, d]), g); return g; };

  ({
    bear() {
      each(s => { add(mk(k, S, bodyM, [s * .44, .5, -.04], [.2, .2, .15])); add(mk(k, S, lightM, [s * .44, .5, .08], [.11, .11, .06])); });
      const g = muzzle(-.17, .24, .17, .13); add(mk(k, S, noseM, [0, .07, .12], [.07, .05, .045]), g);
      cfg.mouthPar = g; cfg.mouthPos = [0, -.04, .125]; cfg.eyeY = .1;
      add(mk(k, S, bodyM, [0, -.36, -.6], .12)); cfg.extraTop = .14;
    },
    bunny() {
      each(s => { const e = add(mk(k, k.cap(.11, .42), bodyM, [s * .2, .8, -.05], [1, 1, .65], [0, 0, -s * .14])); e.castShadow = true;
        add(mk(k, k.cap(.06, .32), pinkM, [s * .205, .78, .02], [1, 1, .5], [0, 0, -s * .14])); });
      stick(mk(k, S, pinkM, null, [.045, .032, .03]), 0, -.07, .01);
      each(s => stick(mk(k, S, k.white(), null, [.026, .04, .02]), s * .027, -.21, .005));
      add(mk(k, S, creamM, [0, -.3, -.6], .15)); cfg.extraTop = .6; cfg.mouthY = -.15;
    },
    cat() {
      each(s => { add(mk(k, k.cone(.2, .32), bodyM, [s * .38, .6, -.02], 1, [0, 0, -s * .42])); add(mk(k, k.cone(.11, .18), pinkM, [s * .37, .57, .08], 1, [0, 0, -s * .42])); });
      stick(mk(k, S, pinkM, null, [.045, .03, .03]), 0, -.07, .01);
      each(s => { const g = new T.Group(); stick(g, s * .34, -.11, .005);
        [-.15, .15].forEach((r, i) => add(mk(k, k.cyl(.008, .008, .22, 6), darkM, [s * .1, i * .04 - .02, .01], 1, [0, 0, Math.PI / 2 + r * s]), g)); });
      const tail = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, -.45, -.5), new T.Vector3(.05, -.35, -.85), new T.Vector3(.15, 0, -.95), new T.Vector3(.25, .3, -.85)]), 20, .07, 8);
      add(new T.Mesh(k.G('cattail', () => tail), bodyM)); cfg.extraTop = .2;
    },
    penguin() {
      const w = k.clay('#fffaf2');
      each(s => stick(mk(k, S, w, null, [.25, .3, .14]), s * .15, .04, -.09));
      stick(mk(k, S, w, null, [.36, .3, .12]), 0, -.2, -.07);
      cfg.beak = true; cfg.flipper = true; cfg.footM = orangeM; cfg.mouthY = -.06; cfg.cheekX = .38;
    },
    chick() {
      [-.5, 0, .5].forEach(r => add(mk(k, S, k.clay(darker(col, .08)), [Math.sin(r) * .1, .7, 0], [.06, .16, .06], [0, 0, -r])));
      cfg.beak = true; cfg.flipper = true; cfg.footM = orangeM; cfg.mouthY = -.06; cfg.extraTop = .15;
    },
    frog() {
      const bump = [];
      each(s => { const b = add(mk(k, S, bodyM, [s * .3, .48, .14], .21)); b.castShadow = true; bump.push(b.position); });
      cfg.eyeAt = s => { const c = new T.Vector3(s * .3, .48, .14), d = new T.Vector3(s * .25, .35, 1).normalize(); return { p: c.addScaledVector(d, .2), n: d }; };
      stick(mk(k, S, lightM, null, [.36, .24, .08]), 0, -.38, -.03);
      cfg.wideMouth = true; cfg.mouthY = -.12; cfg.cheekY = -.04; cfg.cheekX = .42; cfg.hatS = .7; cfg.hatY = .05; cfg.extraTop = .1;
    },
    pig() {
      const sm = k.clay(mix(col, '#ff7fa0', .3)); const g = new T.Group(); stick(g, 0, -.08, .02);
      add(mk(k, k.cyl(.16, .16, .1, 22), sm, [0, 0, 0], 1, [Math.PI / 2, 0, 0]), g);
      each(s => add(mk(k, S, noseM, [s * .055, 0, .052], [.03, .045, .02]), g));
      each(s => add(mk(k, k.cone(.15, .24), bodyM, [s * .38, .55, .05], 1, [.55, 0, -s * .5])));
      add(mk(k, k.torus(.07, .022, Math.PI * 1.7), sm, [0, -.3, -.64], 1)); cfg.mouthY = -.27; cfg.eyeY = .13; cfg.extraTop = .1;
    },
    panda() {
      const dk = k.clay('#463c4e'); cfg.armM = dk; cfg.footM = dk;
      each(s => { add(mk(k, S, dk, [s * .42, .52, -.02], [.17, .17, .13])); stick(mk(k, S, dk, null, [.12, .15, .04]), s * .22, .05, .0, s * .5); });
      const g = muzzle(-.18, .17, .12, .1, k.clay('#ffffff')); add(mk(k, S, noseM, [0, .05, .09], [.05, .035, .035]), g);
      cfg.mouthPar = g; cfg.mouthPos = [0, -.03, .095]; add(mk(k, S, dk, [0, -.36, -.6], .1)); cfg.extraTop = .12;
    },
    fox() {
      each(s => { add(mk(k, k.cone(.21, .4), bodyM, [s * .37, .62, -.04], 1, [0, 0, -s * .35])); add(mk(k, k.cone(.12, .22), creamM, [s * .36, .58, .06], 1, [0, 0, -s * .35]));
        add(mk(k, k.cone(.085, .13), darkM, [s * .37 + s * .1, .8, -.04], 1, [0, 0, -s * .35])); });
      each(s => stick(mk(k, S, creamM, null, [.24, .17, .09]), s * .17, -.2, -.04));
      const g = new T.Group(); stick(g, 0, -.12, .0); add(mk(k, S, creamM, [0, 0, .02], [.13, .1, .14]), g); add(mk(k, S, noseM, [0, .02, .15], .04), g);
      const tl = add(mk(k, S, bodyM, [.18, -.15, -.75], [.2, .2, .45], [-.8, .3, 0])); tl.castShadow = true;
      add(mk(k, S, creamM, [.25, .15, -1.0], .13)); cfg.mouthY = -.25; cfg.extraTop = .28;
    },
    hamster() {
      each(s => { add(mk(k, S, bodyM, [s * .36, .55, 0], [.13, .13, .08])); add(mk(k, S, pinkM, [s * .36, .55, .05], [.08, .08, .04]));
        stick(mk(k, S, creamM, null, [.21, .16, .1]), s * .3, -.18, -.04); });
      stick(mk(k, S, creamM, null, [.32, .22, .08]), 0, -.42, -.03);
      stick(mk(k, S, pinkM, null, [.04, .03, .03]), 0, -.08, .01);
      each(s => stick(mk(k, S, k.white(), null, [.022, .035, .018]), s * .023, -.2, .005)); cfg.extraTop = .08;
    },
    koala() {
      const fl = k.clay('#fffaf4');
      each(s => { const e = add(mk(k, S, bodyM, [s * .56, .36, -.05], [.28, .27, .14])); e.castShadow = true; add(mk(k, S, fl, [s * .56, .35, .05], [.17, .17, .07])); });
      stick(mk(k, S, noseM, null, [.11, .15, .08]), 0, -.07, .01);
      cfg.eyeX = .27; cfg.eyeY = .1; cfg.mouthY = -.28; cfg.cheekX = .42; cfg.extraTop = .05;
    },
    tiger() {
      const st = k.clay('#4a3540');
      each(s => { add(mk(k, S, bodyM, [s * .42, .5, -.02], [.16, .16, .12])); add(mk(k, S, creamM, [s * .42, .5, .08], [.09, .09, .05])); });
      [[0, .44, 0, .1], [-.13, .41, -.35, .08], [.13, .41, .35, .08]].forEach(([x, y, r, l]) => stick(mk(k, k.cap(.028, l), st, null, [1, 1, .4]), x, y, 0, r));
      each(s => { [[-.02, .15], [-.14, -.1]].forEach(([y, r]) => stick(mk(k, k.cap(.026, .1), st, null, [1, 1, .4]), s * .6, y, 0, Math.PI / 2 + r * s)); });
      each(s => stick(mk(k, S, creamM, null, [.12, .1, .09]), s * .085, -.18, -.02));
      stick(mk(k, S, pinkM, null, [.05, .035, .03]), 0, -.1, .02); cfg.mouthY = -.25; cfg.extraTop = .1;
    },
  })[an]();

  // eyes
  const eyes = [];
  each(s => {
    const eg = new T.Group();
    if (cfg.eyeAt) { const { p, n } = cfg.eyeAt(s); eg.position.copy(p); eg.quaternion.setFromUnitVectors(Z, n); core.add(eg); }
    else stick(eg, s * cfg.eyeX, cfg.eyeY, 0);
    const open = new T.Group(); eg.add(open);
    open.add(mk(k, S, eyeM, [0, 0, 0], [.085, .105, .05]));
    open.add(mk(k, k.sph(10), k.white(), [.028, .04, .045], .027)); open.add(mk(k, k.sph(8), k.white(), [-.025, -.03, .045], .013));
    const happy = mk(k, k.torus(.065, .02, Math.PI), eyeM, [0, -.03, .02]); eg.add(happy);
    const closed = mk(k, k.torus(.06, .018, Math.PI), eyeM, [0, .03, .02], [1, .6, 1], [0, 0, Math.PI]); eg.add(closed);
    const brow = mk(k, k.cap(.017, .1), eyeM, [0, .17, .02], 1, [0, 0, Math.PI / 2 + (s < 0 ? .35 : -.35)]); eg.add(brow);
    eyes.push({ eg, open, happy, closed, brow, s });
  });
  each(s => { const c = mk(k, S, k.std('#ff9fb3', .9), null, [.095, .06, .03]); stick(c, s * cfg.cheekX, cfg.cheekY, 0); });

  // mouth
  const mg = new T.Group();
  if (cfg.mouthPar) { mg.position.set(...cfg.mouthPos); cfg.mouthPar.add(mg); } else stick(mg, 0, cfg.mouthY, cfg.mouthLift);
  const mw = cfg.wideMouth ? 1.8 : 1;
  const mouth = {};
  if (cfg.beak) {
    const up = mk(k, k.cone(.085, .17), orangeM, [0, .02, .06], [1, 1, .6], [Math.PI / 2, 0, 0]); mg.add(up);
    const lowP = new T.Group(); lowP.position.set(0, -.01, .0); mg.add(lowP);
    lowP.add(mk(k, k.cone(.06, .12), orangeM, [0, 0, .05], [1, 1, .5], [Math.PI / 2, 0, 0]));
    mouth.low = lowP;
  } else {
    mouth.smile = mk(k, k.torus(.055, .016, Math.PI), eyeM, [0, .02, 0], [mw, 1, 1], [0, 0, Math.PI]); mg.add(mouth.smile);
    const bowl = new T.Group(); mg.add(bowl);
    bowl.add(mk(k, k.G('bowl', () => new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), k.std('#6b2433', .6), [0, .02, 0], [.085 * mw, .08, .03]));
    bowl.add(mk(k, S, k.std('#ff7f98', .7), [0, -.04, .012], [.045 * mw, .025, .02]));
    mouth.open = bowl;
    mouth.o = mk(k, S, k.std('#6b2433', .6), [0, -.01, 0], [.045, .06, .025]); mg.add(mouth.o);
    mouth.frown = mk(k, k.torus(.05, .015, Math.PI), eyeM, [0, -.03, 0], [mw, 1, 1]); mg.add(mouth.frown);
  }

  // arms & feet
  const arms = [];
  each(s => {
    const p = new T.Group(); p.position.set(s * .6, -.16, .06); core.add(p);
    const a = mk(k, k.cap(.13, .2), cfg.armM, [0, -.17, 0], cfg.flipper ? [.55, 1.1, 1] : 1); a.castShadow = true; p.add(a);
    p.rotation.z = s * .32; arms.push(p);
    squash.add(mk(k, S, cfg.footM, [s * .27, .06, .3], [.17, .1, .2]));
  });

  // accessory
  const hat = new T.Group(); hat.position.y = cfg.hatY; hat.scale.setScalar(cfg.hatS); core.add(hat);
  let accTop = 0;
  const ACC = {
    beanie() { const c = k.clay('#ff7aa2'), w = k.clay('#fff4e6');
      hat.add(mk(k, k.G('dome', () => new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2.4)), c, [0, .12, 0], [A * 1.04, B * 1.06, C * 1.08]));
      hat.add(mk(k, k.torus(.66, .075), w, [0, .3, 0], [1, 1, .95], [Math.PI / 2, 0, 0])); hat.add(mk(k, S, w, [0, .85, 0], .14)); accTop = .2; },
    cap() { const c = k.clay('#3d8bff');
      hat.add(mk(k, k.G('cdome', () => new T.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2.6)), c, [0, .18, 0], [A * 1.03, B * 1.0, C * 1.05]));
      hat.add(mk(k, k.cyl(.32, .32, .04, 24), c, [0, .42, .5], [1, 1, .75], [.15, 0, 0])); hat.add(mk(k, S, k.clay('#ffffff'), [0, .84, 0], .05)); accTop = .1; },
    bow() { const c = k.clay('#ff5c8a');
      each(s => core.add(mk(k, S, c, [.3 + s * .15, .58, .1], [.15, .1, .07], [0, 0, s * .3]))); core.add(mk(k, S, c, [.3, .58, .13], .06)); },
    crown() { const g = new T.Group(); g.position.set(-.22, .62, .08); g.rotation.z = .35; core.add(g); const gm = k.gold();
      g.add(mk(k, k.cyl(.15, .14, .08, 18, true), gm));
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .5; g.add(mk(k, k.cone(.035, .1, 8), gm, [Math.cos(a) * .15, .08, -Math.sin(a) * .15 * -1]));
        g.add(mk(k, k.sph(8), k.gloss('#ff6f91'), [Math.cos(a) * .15, .14, Math.sin(a) * .15], .025)); } },
    glasses() { const gm = k.gloss('#3a3340');
      eyes.forEach(e => { e.eg.add(mk(k, k.torus(.12, .018), gm, [0, 0, .04])); e.eg.add(mk(k, k.G('lensd', () => new T.CircleGeometry(.11, 20)), k.lens(), [0, 0, .045])); });
      const a = eyes[0].eg.position, b = eyes[1].eg.position; const br = mk(k, k.cyl(.013, .013, b.x - a.x - .2, 6), gm, [(a.x + b.x) / 2, (a.y + b.y) / 2 + .02, (a.z + b.z) / 2 + .06], 1, [0, 0, Math.PI / 2]); core.add(br); },
    headphones() { const c = k.clay('#a99bff'), p = k.clay('#fff4e6');
      core.add(mk(k, k.torus(.74, .05, Math.PI), c, [0, .02, 0]));
      each(s => { core.add(mk(k, k.cyl(.18, .18, .14, 20), c, [s * .72, .02, 0], 1, [0, 0, Math.PI / 2])); core.add(mk(k, k.cyl(.14, .14, .06, 20), p, [s * .64, .02, 0], 1, [0, 0, Math.PI / 2])); }); },
    sprout() { const g = k.clay('#6cc47e'); hat.add(mk(k, k.cyl(.02, .02, .25, 6), g, [0, .76, 0]));
      each(s => hat.add(mk(k, S, g, [s * .12, .9, 0], [.13, .055, .08], [0, 0, s * .5]))); accTop = .2; },
    flower() { const g = new T.Group(); stick(g, -.36, .46, .02); const pm = k.clay('#ffd0e0');
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; g.add(mk(k, S, pm, [Math.cos(a) * .08, Math.sin(a) * .08, 0], [.065, .065, .03])); }
      g.add(mk(k, S, k.clay('#ffd54a'), [0, 0, .02], .045)); },
    star() { const s = mk(k, k.star(1, .45, .3), k.gold(), [.32, .58, .15], .14, [0, 0, -.3]); core.add(s); },
  };
  if (ACC[spec.acc]) ACC[spec.acc]();
  const crownAnchor = new T.Group(); crownAnchor.position.y = B * 2 + accTop * cfg.hatS - .05 + (cfg.hatY || 0); lean.add(crownAnchor);

  // sweat
  const sweat = new T.Group(); stick(sweat, .5, .3, .04); sweat.add(mk(k, S, k.sweat(), [0, 0, 0], [.05, .065, .035]));
  sweat.add(mk(k, k.cone(.04, .07, 10), k.sweat(), [0, .07, 0], [1, 1, .7])); sweat.visible = false;

  // scarf
  let scarf = null;
  const setTeamColor = c => {
    if (scarf) { core.remove(scarf); scarf = null; }
    if (!c) return;
    const m = k.clay(c); scarf = new T.Group(); scarf.position.y = -.3;
    scarf.add(mk(k, k.torus(.62, .085), m, [0, 0, 0], [1, 1, .93], [Math.PI / 2, 0, 0]));
    scarf.add(mk(k, k.cap(.07, .14), m, [.26, -.16, .55], [1, 1, .5], [.2, 0, .3]));
    core.add(scarf);
  };
  setTeamColor(teamColor);

  group.traverse(o => { if (o.isMesh && !o.castShadow) o.castShadow = false; });
  const st = { mood: 'idle', blink: 1 + Math.random() * 3, sq: 0, sv: 0, ph: Math.random() * 10 };
  const api = {
    group, spec, crownAnchor, squash, lean, air: 0, walk: 0,
    height: B * 2 + cfg.extraTop + accTop,
    topY: B * 2 + accTop,
    setTeamColor,
    bounce(a = .3) { st.sq = Math.min(.5, st.sq + a); st.sv = 0; },
    get mood() { return st.mood; },
    setMood(m) {
      if (!MOODS.has(m)) m = 'idle'; st.mood = m;
      const hp = m === 'happy', sd = m === 'sad', wo = m === 'wow', sl = m === 'sleep';
      eyes.forEach(e => { e.open.visible = !hp && !sl; e.happy.visible = hp; e.closed.visible = sl; e.brow.visible = sd; });
      if (mouth.low) mouth.low.rotation.x = hp || wo ? .55 : 0;
      else { mouth.smile.visible = m === 'idle'; mouth.open.visible = hp; mouth.o.visible = wo || sl; mouth.o.scale.set(sl ? .03 : .045, sl ? .035 : .06, .025); mouth.frown.visible = sd; }
      sweat.visible = sd;
    },
    tick(dt, t) {
      dt = Math.min(dt || 0, .05); const tt = t + st.ph, m = st.mood;
      st.blink -= dt; if (st.blink < 0) st.blink = 2 + Math.random() * 3.5;
      const bl = st.blink < .12 ? .12 : 1;
      st.sv += (-170 * st.sq - 12 * st.sv) * dt; st.sq += st.sv * dt;
      let br = 1 + Math.sin(tt * 2.6) * .022, armT = .32 + Math.sin(tt * 2.6) * .04, armX = 0, lx = 0, lz = 0, bob = 0, es = 1;
      if (m === 'happy') { armT = 2.5 + Math.sin(tt * 13) * .3; lz = Math.sin(tt * 7) * .09; bob = Math.abs(Math.sin(tt * 7)) * .06; }
      else if (m === 'sad') { armT = .08; armX = -.25; lx = .17; br = 1 + Math.sin(tt * 1.6) * .015; sweat.position.y = .3 - ((tt * .6) % 1) * .18; }
      else if (m === 'wow') { armT = 1.25 + Math.sin(tt * 20) * .05; armX = -.35; lx = -.1; es = 1.22; }
      else if (m === 'sleep') { armT = .12; lz = .13; lx = .06; br = 1 + Math.sin(tt * 1.3) * .04; }
      const sw = Math.sin(tt * 14) * .7 * (api.walk || 0), f = Math.min(1, dt * 10);
      arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z += (s * armT - a.rotation.z) * f; a.rotation.x += (armX + s * sw - a.rotation.x) * f; });
      const air = api.air || 0;
      const sy = (1 - st.sq) * br * (1 + air * .14), sx = (1 + st.sq * .55) * (1 - air * .06) / Math.sqrt(br);
      squash.scale.set(sx, sy, sx); squash.position.y = bob;
      lean.rotation.x += (lx - lean.rotation.x) * f; lean.rotation.z += (lz - lean.rotation.z) * f;
      eyes.forEach(e => e.open.scale.set(es, es * bl, 1));
    },
    dispose() { group.removeFromParent(); },
  };
  api.setMood('idle');
  api.tick(0, 0);
  return api;
}

// ---------- avatarImage (phones) ----------
const IMG = new Map();
let R = null, rTimer = 0, chain = Promise.resolve();
function fallbackImg(s, size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = s.color; g.beginPath(); g.arc(size / 2, size * .55, size * .38, 0, 7); g.fill();
  g.fillStyle = '#1e1822'; [-1, 1].forEach(x => { g.beginPath(); g.ellipse(size / 2 + x * size * .12, size * .52, size * .035, size * .045, 0, 0, 7); g.fill(); });
  g.fillStyle = '#ff9fb3'; [-1, 1].forEach(x => { g.beginPath(); g.arc(size / 2 + x * size * .22, size * .6, size * .04, 0, 7); g.fill(); });
  return c.toDataURL('image/png');
}
async function renderImg(s, size, mood) {
  const T = await import('three');
  if (!R) {
    const { RoomEnvironment } = await import('/vendor/RoomEnvironment.js');
    const canvas = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
    renderer.setClearColor(0x000000, 0);
    const scene = new T.Scene(); const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    scene.add(new T.HemisphereLight(0xfff6f8, 0xb9a6d3, 1.4));
    const sun = new T.DirectionalLight(0xfff0e4, 3.2); sun.position.set(3, 6, 6); scene.add(sun);
    const cam = new T.PerspectiveCamera(24, 1, .1, 50);
    R = { T, renderer, scene, cam, canvas };
  }
  clearTimeout(rTimer);
  const { renderer, scene, cam } = R;
  const av = buildAvatar(R.T, s); av.setMood(mood || 'idle'); av.tick(0, 0);
  av.group.rotation.y = -.35; scene.add(av.group); av.group.updateMatrixWorld(true);
  const box = new R.T.Box3().setFromObject(av.group), c = box.getCenter(new R.T.Vector3()), sz = box.getSize(new R.T.Vector3());
  const ext = Math.max(sz.x, sz.y) * .62 + .08, dist = ext / Math.tan(12 * Math.PI / 180);
  cam.position.set(c.x, c.y + dist * .18, c.z + dist); cam.lookAt(c);
  renderer.setSize(size, size, false); renderer.render(scene, cam);
  const url = R.canvas.toDataURL('image/png');
  scene.remove(av.group);
  rTimer = setTimeout(() => { try { R.renderer.dispose(); R.renderer.forceContextLoss(); } catch (e) { } R = null; }, 2500);
  return url;
}
export function avatarImage(spec, size = 256, opts = {}) {
  const s = normSpec(spec), key = `${s.animal}|${s.color}|${s.acc}|${size}|${opts.mood || ''}`;
  if (IMG.has(key)) return IMG.get(key);
  const p = chain = chain.then(() => renderImg(s, size, opts.mood)).catch(e => { console.warn('avatarImage fallback', e); return fallbackImg(s, size); });
  IMG.set(key, p); return p;
}
