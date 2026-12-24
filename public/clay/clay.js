// clay.js — 말랑 워드 레이스 클레이 동물 캐릭터 [3D]
// 캐릭터 스펙 v2: { animal, color: 0..9 | '#hex', hat, face, outfit, hand, fx, vestColor, vestNum } (REDESIGN.md §2)
// 아이템 3D 는 items.js (clay.js → items.js 한 방향 import, 순환 없음). 목록·정리는 catalog.js.
import { normAvatar, FREE_ITEMS, SLOTS, SLOTS_3D, ITEM_SLOTS, SLOT_NAMES, VEST_COLORS } from './catalog.js';
import { LOOKS, lookOn, soften } from './looks.js';
import { addItems, teamScarf, customEye, customMouth, patternMaterial } from './items.js';

export { ITEM_SLOTS, SLOT_NAMES, VEST_COLORS, normAvatar };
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
// (예전 v1 호환) acc 목록 — v2 에서는 catalog.normAvatar 가 beanie/cap → hat, glasses → face 로 바꾸고 나머지는 버린다
export const ACCS = [
  { id: 'none', name: '없음', emoji: '🚫' }, { id: 'beanie', name: '털모자', emoji: '🧶' },
  { id: 'cap', name: '야구모자', emoji: '🧢' }, { id: 'glasses', name: '안경', emoji: '👓' },
];
const MOODS = new Set(['idle', 'happy', 'sad', 'wow', 'sleep']);

/** v2 로 정리 + color 를 '#hex' 로 (그림용). 색이 없거나 틀리면 그 동물 기본색 */
export function normSpec(s) {
  s = s || {};
  const o = normAvatar(s);
  let color = s.color;
  if (typeof color === 'number') color = COLORS[color] || COLORS[0];
  if (typeof color !== 'string' || !/^#?[0-9a-f]{6}$/i.test(color)) color = ANIMALS.find(a => a.id === o.animal).color;
  if (color[0] !== '#') color = '#' + color;
  o.color = color.toLowerCase();
  return o;
}
/** 무작위 캐릭터 (v2, 무료 아이템만). color 는 COLORS 번호 */
export function randomAvatar(free = FREE_ITEMS) {
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const a = rnd(ANIMALS), def = COLORS.indexOf(a.color);
  const o = { animal: a.id, color: Math.random() < .45 && def >= 0 ? def : Math.floor(Math.random() * COLORS.length) };
  for (const k of SLOTS) {
    const ids = free.filter(x => x.startsWith(k + ':')).map(x => x.slice(k.length + 1));
    o[k] = ids.length && Math.random() < (k === 'fx' ? .3 : .5) ? rnd(ids) : 'none';
  }
  o.vestColor = rnd(VEST_COLORS); o.vestNum = Math.floor(Math.random() * 100);
  return o;
}
function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = s => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}
export const lighter = (h, t = .5) => mix(h, '#ffffff', t);
export const darker = (h, t = .2) => mix(h, '#2b1f2e', t);

const A = .70, B = .66, C = .64;
const EYE = .62, TONE = .3;   // 손그림 점 눈 크기 (1 = 예전 큰 눈)
let K = null, GRAIN = null;
// 점토 결: 작은 반복 노멀맵 (값 노이즈 2겹 → 높이 → 법선). 한 번만 만든다.
function clayGrain(T) {
  if (GRAIN && GRAIN.T === T) return GRAIN.tex;
  const N = 128, h = new Float32Array(N * N), rnd = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const sm = t => t * t * (3 - 2 * t);
  const noise = (x, y, f, s) => { const X = x * f / N, Y = y * f / N, i = Math.floor(X), j = Math.floor(Y), u = sm(X - i), v = sm(Y - j), w = q => ((q % f) + f) % f;
    const a = rnd(w(i), w(j), s), b = rnd(w(i + 1), w(j), s), c = rnd(w(i), w(j + 1), s), d = rnd(w(i + 1), w(j + 1), s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = noise(x, y, 16, 1) * .6 + noise(x, y, 40, 2) * .4;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const H = (a, b) => h[((b + N) % N) * N + ((a + N) % N)], dx = (H(x + 1, y) - H(x - 1, y)) * 2, dy = (H(x, y + 1) - H(x, y - 1)) * 2, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    d[i] = (-dx / l * .5 + .5) * 255; d[i + 1] = (-dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  const tex = new T.DataTexture(d, N, N, T.RGBAFormat); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(5, 3); tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.magFilter = T.LinearFilter; tex.needsUpdate = true;
  GRAIN = { T, tex }; return tex;
}
export function clayKit(T) {
  if (K && K.T === T) return K;
  const geos = new Map(), mats = new Map();
  const cached = new WeakSet();
  const G = (k, f) => { let g = geos.get(k); if (!g) { g = f(); geos.set(k, g); cached.add(g); } return g; };
  const Mt = (k, f) => { let m = mats.get(k); if (!m) { m = f(); mats.set(k, m); } return m; };
  const col = h => new T.Color(h);
  K = {
    T, geos, mats, G, Mt, cached,
    // 점토: 넓은 부드러운 광택 + 겉 솜털(sheen) + 아주 옅은 결(노멀맵) + 그늘 쪽 따뜻한 빛 스며듦 흉내(같은 색 emissive 조금)
    clay: h => Mt('c' + h, () => new T.MeshPhysicalMaterial({ color: col(h), roughness: .58, metalness: 0, sheen: .45, sheenRoughness: .55, sheenColor: col(lighter(h, .6)),
      normalMap: clayGrain(T), normalScale: new T.Vector2(.05, .05), emissive: col(h).multiplyScalar(.07), envMapIntensity: .5 })),
    std: (h, r = .8) => Mt('s' + h + r, () => new T.MeshStandardMaterial({ color: col(h), roughness: Math.min(r, .7), metalness: 0, emissive: col(h).multiplyScalar(.06), envMapIntensity: .5 })),
    gloss: h => Mt('g' + h, () => new T.MeshPhysicalMaterial({ color: col(h), roughness: .25, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .35 })),
    gold: () => Mt('gold', () => new T.MeshPhysicalMaterial({ color: col('#ffc93c'), roughness: .28, metalness: .65, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: 1.2 })),
    // 트로피 금색: 금속 반사는 줄이고 말랑한 노란빛 + 겉 광택 (gold 와 같은 물리 재질 종류라 셰이더가 새로 생기지 않는다)
    trophyGold: () => Mt('trophyGold', () => new T.MeshPhysicalMaterial({ color: col('#ffc42f'), roughness: .42, metalness: .1, clearcoat: .9, clearcoatRoughness: .18, envMapIntensity: 1 })),
    white: () => Mt('white', () => new T.MeshBasicMaterial({ color: 0xffffff })),
    sweat: () => Mt('sweat', () => new T.MeshPhysicalMaterial({ color: col('#8fd0ff'), roughness: .1, clearcoat: 1, transparent: true, opacity: .85 })),
    lens: () => Mt('lens', () => new T.MeshPhysicalMaterial({ color: col('#d8efff'), roughness: .05, transparent: true, opacity: .3, depthWrite: false })),
    sph: (s = 20) => G('sph' + s, () => new T.SphereGeometry(1, Math.round(s * 1.6), Math.round(s * 1.1))),   // 촘촘하게 (그림은 한 번만 만든다)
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
  // ---- 손그림 스티커 느낌: 2단 툰 음영 + 검은 외곽선 ----
  const grad = new T.DataTexture(new Uint8Array([222, 214, 222, 255, 255, 255, 255, 255]), 2, 1, T.RGBAFormat);
  grad.magFilter = grad.minFilter = T.NearestFilter; grad.needsUpdate = true;
  K.grad = grad;
  K.outline = new T.ShaderMaterial({
    side: T.BackSide, uniforms: { th: { value: .03 } },
    vertexShader: 'uniform float th; attribute vec3 onormal; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * onormal); mv.xyz += n * th; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.17,0.13,0.16,1.0); }',
  });
  K.ink = new T.MeshBasicMaterial({ color: 0x2b2129 });
  const TOON = new WeakMap();
  // 외곽선용 부드러운 법선: 같은 자리 꼭짓점의 법선을 평균 (모서리가 갈라지지 않게). 지오메트리마다 한 번.
  K.olGeo = g => {
    if (g.attributes.onormal) return g;
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, key = new Array(n), acc = new Map();
    for (let i = 0; i < n; i++) {
      const kk = Math.round(P.getX(i) * 1e4) + '|' + Math.round(P.getY(i) * 1e4) + '|' + Math.round(P.getZ(i) * 1e4); key[i] = kk;
      let a = acc.get(kk); if (!a) acc.set(kk, a = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i);
    }
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = acc.get(key[i]), l = Math.hypot(a[0], a[1], a[2]) || 1; arr[i * 3] = a[0] / l; arr[i * 3 + 1] = a[1] / l; arr[i * 3 + 2] = a[2] / l; }
    g.setAttribute('onormal', new T.BufferAttribute(arr, 3)); return g;
  };
  // 물리 재질 → 툰 재질 (색·무늬 그림·투명도 유지). 아주 어두운 색(눈·코·입)은 평평한 먹색.
  K.toonMat = m => {
    if (!m || m.isMeshToonMaterial || m.isMeshBasicMaterial || m.isShaderMaterial || !(m.isMeshStandardMaterial)) return m;
    let t = TOON.get(m); if (t) return t;
    const c = m.color || new T.Color(1, 1, 1);
    if (!m.map && !m.transparent && (c.r + c.g + c.b) / 3 < .12) t = K.ink;
    else if (m.transparent) t = new T.MeshBasicMaterial({ color: c, map: m.map || null, transparent: true, opacity: Math.min(1, (m.opacity ?? 1) + .1), depthWrite: m.depthWrite, side: m.side });
    else t = new T.MeshToonMaterial({ color: c, map: m.map || null, gradientMap: grad, side: m.side, emissive: m.emissive || new T.Color(0), emissiveIntensity: m.emissiveIntensity ?? 1 });
    TOON.set(m, t); return t;
  };
  // 무리 전체를 툰으로 + 큰 덩어리에 외곽선 (이미 한 것은 건너뜀)
  K.toonify = (root, { outline = true, min = .1 } = {}) => {
    const list = []; root.traverse(o => { if (o.isMesh && !o.userData.ol && !o.userData.toon) list.push(o); });
    const ws = new T.Vector3();
    for (const m of list) {
      m.userData.toon = 1;
      if (Array.isArray(m.material)) continue;
      m.material = K.toonMat(m.material);
      if (!outline || m.userData.noOutline || !m.material.isMeshToonMaterial || !m.geometry || !m.geometry.attributes.normal) continue;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      m.getWorldScale(ws); const r = m.geometry.boundingSphere.radius * Math.max(ws.x, ws.y, ws.z) / Math.max(1e-6, root.getWorldScale(new T.Vector3()).x);
      if (r < min) continue;
      const o = new T.Mesh(K.olGeo(m.geometry), K.outline); o.userData.ol = 1; o.renderOrder = -1; o.castShadow = false; o.receiveShadow = false; o.raycast = () => {};
      m.add(o);
    }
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

export function buildAvatar(T, specIn, { teamColor, look = 'soft' } = {}) {
  const toon = look === 'toon';   // 'soft'(기본) = 블렌더 같은 부드러운 점토 / 'toon' = 예전 2단 음영 + 먹선
  const k = clayKit(T), spec = normSpec(specIn), an = spec.animal, col = mix(spec.color, '#fff8f0', TONE);   // 손그림 느낌: 고른 색을 살짝 연하게
  const Z = new T.Vector3(0, 0, 1);
  const surf = (x, y, side = 1) => {
    const t = Math.max(0, 1 - x * x / (A * A) - y * y / (B * B)), z = side * C * Math.sqrt(t);
    return { p: new T.Vector3(x, y, z), n: new T.Vector3(x / (A * A), y / (B * B), z / (C * C)).normalize() };
  };
  const group = new T.Group(), emote = new T.Group(), squash = new T.Group(), lean = new T.Group(), core = new T.Group();
  // emote: 세리머니(emotes.js)가 자유롭게 움직이는 마디
  emote.name = 'emote'; group.add(emote); emote.add(squash); squash.add(lean); lean.add(core); core.position.y = B;
  const bodyM = k.clay(col), lightM = k.clay(lighter(col, toon ? .55 : .72)), creamM = k.clay('#fff8ee'), darkM = k.clay('#4a3f52');
  const pinkM = k.std('#ffb3c6', .9), eyeM = k.gloss('#1e1822'), noseM = k.gloss('#3a2c38'), orangeM = k.clay('#ffa53d');
  const S = k.sph(20), S40 = k.sph(48);
  const add = (m, par = core) => { par.add(m); return m; };
  const stick = (obj, x, y, lift = 0, spin = 0, side = 1, par = core) => {
    const { p, n } = surf(x, y, side); obj.position.copy(p).addScaledVector(n, lift); obj.quaternion.setFromUnitVectors(Z, n);
    if (spin) obj.rotateZ(spin); par.add(obj); return obj;
  };
  const body = add(mk(k, S40, patternMaterial(T, k, spec.pattern, col) || bodyM, [0, 0, 0], [A, B, C])); body.castShadow = true; body.receiveShadow = true;
  const tail = m => { m.userData.tail = true; return m; };

  const cfg = { eyeX: .23, eyeY: .07, mouthY: -.14, mouthLift: .005, cheekX: .4, cheekY: -.1, beak: false, flipper: false, armM: bodyM, footM: k.clay(darker(col, .12)), hatS: 1, hatY: 0, extraTop: .06, wideMouth: false, eyeAt: null, mouthPar: null, mouthPos: null };
  const each = f => [-1, 1].forEach(f);
  const muzzle = (y, w, h, d, m = lightM) => { const g = new T.Group(); stick(g, 0, y, -.02); add(mk(k, S, m, [0, 0, 0], [w, h, d]), g); return g; };

  ({
    bear() {
      each(s => { add(mk(k, S, bodyM, [s * .44, .5, -.04], [.2, .2, .15])); add(mk(k, S, lightM, [s * .44, .5, .08], [.11, .11, .06])); });
      const g = muzzle(-.17, .24, .17, .13); add(mk(k, S, noseM, [0, .07, .12], [.07, .05, .045]), g);
      cfg.mouthPar = g; cfg.mouthPos = [0, -.04, .125]; cfg.eyeY = .1;
      tail(add(mk(k, S, bodyM, [0, -.36, -.6], .12))); cfg.extraTop = .14;
    },
    bunny() {
      each(s => { const e = add(mk(k, k.cap(.11, .42), bodyM, [s * .2, .8, -.05], [1, 1, .65], [0, 0, -s * .14])); e.castShadow = true;
        add(mk(k, k.cap(.06, .32), pinkM, [s * .205, .78, .02], [1, 1, .5], [0, 0, -s * .14])); });
      stick(mk(k, S, pinkM, null, [.045, .032, .03]), 0, -.07, .01);
      each(s => stick(mk(k, S, k.white(), null, [.026, .04, .02]), s * .027, -.21, .005));
      tail(add(mk(k, S, creamM, [0, -.3, -.6], .15))); cfg.extraTop = .6; cfg.mouthY = -.15;
    },
    cat() {
      each(s => { add(mk(k, k.cone(.2, .32), bodyM, [s * .38, .6, -.02], 1, [0, 0, -s * .42])); add(mk(k, k.cone(.11, .18), pinkM, [s * .37, .57, .08], 1, [0, 0, -s * .42])); });
      stick(mk(k, S, pinkM, null, [.045, .03, .03]), 0, -.07, .01);
      each(s => { const g = new T.Group(); stick(g, s * .34, -.11, .005);
        [-.15, .15].forEach((r, i) => add(mk(k, k.cyl(.008, .008, .22, 6), darkM, [s * .1, i * .04 - .02, .01], 1, [0, 0, Math.PI / 2 + r * s]), g)); });
      const tl = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, -.45, -.5), new T.Vector3(.05, -.35, -.85), new T.Vector3(.15, 0, -.95), new T.Vector3(.25, .3, -.85)]), 20, .07, 8);
      tail(add(new T.Mesh(k.G('cattail', () => tl), bodyM))); cfg.extraTop = .2;
    },
    penguin() {
      const w = k.clay('#fffaf2');
      each(s => stick(mk(k, S, w, null, [.25, .3, .14]), s * .15, .04, -.09));
      stick(mk(k, S, w, null, [.36, .3, .12]), 0, -.2, -.07);
      cfg.beak = true; cfg.flipper = true; cfg.footM = orangeM; cfg.mouthY = -.06; cfg.cheekX = .38; cfg.eyeLift = .035; cfg.cmLift = .05;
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
      tail(add(mk(k, k.torus(.07, .022, Math.PI * 1.7), sm, [0, -.3, -.64], 1))); cfg.mouthY = -.27; cfg.eyeY = .13; cfg.extraTop = .1;
    },
    panda() {
      const dk = k.clay('#463c4e'); cfg.armM = dk; cfg.footM = dk;
      each(s => { add(mk(k, S, dk, [s * .42, .52, -.02], [.17, .17, .13])); stick(mk(k, S, dk, null, [.12, .15, .04]), s * .22, .05, .0, s * .5); });
      const g = muzzle(-.18, .17, .12, .1, k.clay('#ffffff')); add(mk(k, S, noseM, [0, .05, .09], [.05, .035, .035]), g);
      cfg.mouthPar = g; cfg.mouthPos = [0, -.03, .095]; tail(add(mk(k, S, dk, [0, -.36, -.6], .1))); cfg.extraTop = .12;
    },
    fox() {
      each(s => { add(mk(k, k.cone(.21, .4), bodyM, [s * .37, .62, -.04], 1, [0, 0, -s * .35])); add(mk(k, k.cone(.12, .22), creamM, [s * .36, .58, .06], 1, [0, 0, -s * .35]));
        add(mk(k, k.cone(.085, .13), darkM, [s * .37 + s * .1, .8, -.04], 1, [0, 0, -s * .35])); });
      each(s => stick(mk(k, S, creamM, null, [.24, .17, .09]), s * .17, -.2, -.04));
      const g = new T.Group(); stick(g, 0, -.12, .0); add(mk(k, S, creamM, [0, 0, .02], [.13, .1, .14]), g); add(mk(k, S, noseM, [0, .02, .15], .04), g);
      const tl = tail(add(mk(k, S, bodyM, [.18, -.15, -.75], [.2, .2, .45], [-.8, .3, 0]))); tl.castShadow = true;
      tail(add(mk(k, S, creamM, [.25, .15, -1.0], .13))); cfg.mouthY = -.25; cfg.extraTop = .28; cfg.cmLift = .05;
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
    open.add(mk(k, k.sph(10), k.white(), [.028, .04, .05], .029)); open.add(mk(k, k.sph(8), k.white(), [-.025, -.03, .05], .014));
    const happy = mk(k, k.torus(.065, .02, Math.PI), eyeM, [0, -.03, .02]); eg.add(happy);
    const closed = mk(k, k.torus(.06, .018, Math.PI), eyeM, [0, .03, .02], [1, .6, 1], [0, 0, Math.PI]); eg.add(closed);
    const brow = mk(k, k.cap(.017, .1), eyeM, [0, .17, .02], 1, [0, 0, Math.PI / 2 + (s < 0 ? .35 : -.35)]); eg.add(brow);
    const custom = customEye(T, k, spec.eyes, s, cfg.eyeLift || 0); if (custom) eg.add(custom);
    const tear = new T.Group(); tear.visible = false; eg.add(tear);
    tear.add(mk(k, k.torus(.075, .02, Math.PI), k.sweat(), [0, -.01, .035], [1.05, .9, .6], [0, 0, Math.PI]));
    const stream = mk(k, k.cap(.028, .13), k.sweat(), [s * .025, -.19, .03], [1, 1, .45], [0, 0, s * .12]); tear.add(stream);
    const drop = mk(k, S, k.sweat(), [s * .03, -.3, .04], [.034, .044, .028]); tear.add(drop);
    eyes.push({ eg, open, happy, closed, brow, s, custom, tear, drop });
  });
  const cheeks = [];
  const blushM = k.Mt('blush', () => new T.MeshBasicMaterial({ color: 0xffc6d2 })), hatchM = k.Mt('hatch', () => new T.MeshBasicMaterial({ color: 0xf07d99 }));
  each(s => {
    const c = mk(k, S, blushM, null, [.1, .062, .03]); stick(c, s * cfg.cheekX, cfg.cheekY, 0); cheeks.push(c);
    [-1, 0, 1].forEach(i => stick(mk(k, k.cap(.012, .045), hatchM, null, [1, 1, .5]), s * cfg.cheekX + i * .036, cfg.cheekY, .026, -.55));
  });
  // 기쁠 때 머리 둘레 반짝이 별
  const twinkle = new T.Group(); twinkle.visible = false; core.add(twinkle);
  [[-.8, 1.2, .26, .14], [.84, 1.05, .3, .11], [-.7, .42, .34, .085], [.76, .46, .32, .09]].forEach(([x, y, z, sc], i) => {
    const st = mk(k, k.star(1, .42, .35), k.gold(), [x, y - B, z], sc, [0, 0, i * .5]); st.userData.base = sc; st.userData.ph = i * 1.7; st.userData.noOutline = 1; twinkle.add(st);
  });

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
  const cm = customMouth(T, k, spec.mouth, { beak: cfg.beak, wide: cfg.wideMouth });
  if (cm) { cm.group.position.z += cfg.cmLift || 0; mg.add(cm.group); mouth.custom = cm.group; mouth.beakOpen = cm.beakOpen; }

  // arms & feet
  const arms = [], feet = [];
  each(s => {
    const p = new T.Group(); p.position.set(s * .6, -.16, .06); core.add(p);
    const a = mk(k, k.cap(.13, .2), cfg.armM, [0, -.17, 0], cfg.flipper ? [.55, 1.1, 1] : 1); a.castShadow = true; p.add(a);
    p.rotation.z = s * .32; arms.push(p);
    const ft = mk(k, S, cfg.footM, [s * .27, .06, .3], [.17, .1, .2]); squash.add(ft); feet.push(ft);
  });

  const crownAnchor = new T.Group(); crownAnchor.position.y = B * 2 - .05; lean.add(crownAnchor);

  // sweat
  const sweat = new T.Group(); stick(sweat, .5, .3, .04); sweat.add(mk(k, S, k.sweat(), [0, 0, 0], [.05, .065, .035]));
  sweat.add(mk(k, k.cone(.04, .07, 10), k.sweat(), [0, .07, 0], [1, 1, .7])); sweat.visible = false;

  // 팀색 목도리: 옷 슬롯이 비었을 때만 (api 를 만든 뒤 씌운다)
  let scarf = null;
  const setTeamColor = c => {
    if (scarf) { scarf.removeFromParent(); scarf = null; }
    if (!c || spec.outfit !== 'none') return;
    scarf = teamScarf(T, api, c, k); if (toon) k.toonify(group);
  };

  group.traverse(o => { if (o.isMesh && !o.castShadow) o.castShadow = false; });
  const st = { mood: 'idle', blink: 1 + Math.random() * 3, sq: 0, sv: 0, ph: Math.random() * 10 };
  const api = {
    group, spec, crownAnchor, squash, lean, emote, body, arms, feet, pet: null, lift: 0, air: 0, walk: 0,
    height: B * 2 + cfg.extraTop,
    topY: B * 2,
    setTeamColor,
    bounce(a = .3) { st.sq = Math.min(.5, st.sq + a); st.sv = 0; },
    get mood() { return st.mood; },
    setMood(m) {
      if (!MOODS.has(m)) m = 'idle'; st.mood = m;
      const hp = m === 'happy', sd = m === 'sad', wo = m === 'wow', sl = m === 'sleep';
      const idle = m === 'idle';   // 고른 눈·입은 평소 얼굴. 반응 표정(happy/sad/wow/sleep)이면 반응이 우선
      eyes.forEach(e => { const cu = !!e.custom && idle; if (e.custom) e.custom.visible = cu; e.open.visible = !hp && !sl && !cu; e.happy.visible = hp; e.closed.visible = sl; e.brow.visible = sd; });
      const cmo = !!mouth.custom && idle; if (mouth.custom) mouth.custom.visible = cmo;
      if (mouth.low) mouth.low.rotation.x = hp || wo ? .55 : cmo ? mouth.beakOpen : 0;
      else { mouth.smile.visible = idle && !cmo; mouth.open.visible = hp; mouth.o.visible = wo || sl; mouth.o.scale.set(sl ? .03 : .045, sl ? .035 : .06, .025); mouth.frown.visible = sd; }
      sweat.visible = false;
      eyes.forEach(e => { e.tear.visible = sd; });
      twinkle.visible = hp;
      cheeks.forEach(c => c.scale.set(hp ? .125 : .1, hp ? .075 : .062, .03));
    },
    tick(dt, t) {
      dt = Math.min(dt || 0, .05); const tt = t + st.ph, m = st.mood;
      st.blink -= dt; if (st.blink < 0) st.blink = 2 + Math.random() * 3.5;
      const bl = st.blink < .12 ? .12 : 1;
      st.sv += (-170 * st.sq - 12 * st.sv) * dt; st.sq += st.sv * dt;
      let br = 1 + Math.sin(tt * 2.6) * .022, armT = .32 + Math.sin(tt * 2.6) * .04, armX = 0, lx = 0, lz = 0, bob = 0, es = 1;
      if (m === 'happy') { armT = 2.5 + Math.sin(tt * 13) * .3; lz = Math.sin(tt * 7) * .09; bob = Math.abs(Math.sin(tt * 7)) * .06; }
      else if (m === 'sad') {
        armT = .08; armX = -.25; lx = -.06; br = 1 + Math.sin(tt * 1.6) * .015; es = 1.1; lz = Math.sin(tt * 9) * .025;
        eyes.forEach((e, i) => { const q = (tt * 1.5 + i * .5) % 1; e.drop.position.y = -.27 - q * .32; e.drop.scale.setScalar(.04 * (1 - q * .5)); e.drop.scale.y *= 1.3; });
        if (mouth.frown) mouth.frown.scale.x = mw * (1.15 + Math.sin(tt * 16) * .1);
      }
      else if (m === 'wow') { armT = 1.25 + Math.sin(tt * 20) * .05; armX = -.35; lx = -.1; es = 1.22; }
      if (m === 'happy') twinkle.children.forEach(c => { const v = .75 + Math.sin(tt * 6 + c.userData.ph) * .35; c.scale.setScalar(c.userData.base * v); c.rotation.z = tt * 1.5 + c.userData.ph; });
      else if (m === 'sleep') { armT = .12; lz = .13; lx = .06; br = 1 + Math.sin(tt * 1.3) * .04; }
      const sw = Math.sin(tt * 14) * .7 * (api.walk || 0), f = Math.min(1, dt * 10);
      arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z += (s * armT - a.rotation.z) * f; a.rotation.x += (armX + s * sw - a.rotation.x) * f; });
      const air = api.air || 0;
      const sy = (1 - st.sq) * br * (1 + air * .14), sx = (1 + st.sq * .55) * (1 - air * .06) / Math.sqrt(br);
      squash.scale.set(sx, sy, sx); squash.position.y = bob + (api.lift || 0);
      lean.rotation.x += (lx - lean.rotation.x) * f; lean.rotation.z += (lz - lean.rotation.z) * f;
      eyes.forEach(e => { e.open.scale.set(es * EYE, es * bl * EYE, 1); if (e.custom) e.custom.scale.set(1, bl, 1); });
    },
    // 장면에서 빼고, 이 캐릭터만 쓰던 지오메트리(합친 것·튜브 등, 공용 캐시 제외)를 정리
    dispose() { group.removeFromParent(); group.traverse(o => { if (o.isMesh && o.geometry && !k.cached.has(o.geometry)) o.geometry.dispose(); }); },
  };
  api.setMood('idle');
  api.tick(0, 0);
  api.itemSet = addItems(T, api, spec, k);   // 모자·얼굴·옷·손·효과 (tick 을 감싸고 topY/height/crownAnchor 를 고친다)
  setTeamColor(teamColor);
  if (toon) k.toonify(group);
  else group.traverse(o => { if (o.isMesh && !o.material?.transparent) { o.castShadow = true; o.receiveShadow = true; } });
  return api;
}

// ---------- 공통 조명·색감 (빔 무대와 이미지가 같은 느낌) ----------
// 블렌더 기준 그림(tools/blender/render_av.py)과 같은 배치: 왼쪽 위 앞 큰 주광 + 오른쪽 낮은 따뜻한 보조광 + 뒤쪽 분홍 가장자리 빛,
// 분홍빛 도는 환경. Neutral 톤매핑으로 파스텔이 탁해지지 않게.
export function clayLook(T, renderer, scene, RoomEnvironment, { shadow = false, shadowSize = 2048 } = {}) {
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping ?? T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const pm = new T.PMREMGenerator(renderer); const env = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environment = env; pm.dispose();
  scene.environmentIntensity = .65;
  const hemi = new T.HemisphereLight(0xfff6f8, 0xe8c4c4, .85);
  const sun = new T.DirectionalLight(0xfffaf4, 3.8); sun.position.set(-4.5, 7, 6);
  const fill = new T.DirectionalLight(0xfff0e0, .6); fill.position.set(5, 2.5, 4);
  const rim = new T.DirectionalLight(0xffe6f0, 1.9); rim.position.set(2, 5, -6);
  scene.add(hemi, sun, fill, rim);
  if (shadow) { sun.castShadow = true; sun.shadow.mapSize.set(shadowSize, shadowSize); }
  return { hemi, sun, fill, rim, env };
}


// ---------- 무대 소품: 트로피 · 월계관 · 겨울 트리/눈 (빔 무대 3D 전용) ----------
// 규칙: 새 셰이더를 만들지 않는다. 재질은 clayKit 의 trophyGold/gold/gloss/clay/std 와 인스턴스용 MeshStandardMaterial(k.std) 뿐.
// 같은 재질로 칠하는 조각은 지오메트리를 하나로 합쳐(위치를 미리 구워) 그리기 수를 줄인다.
// 지오메트리·재질은 clayKit 캐시(k.G / k.Mt)에 있어 disposeClayCache 가 정리한다.
const PROP_PAL = { mint: '#4ED1B0', yellow: '#FFD23F', coral: '#FF7A6B', navy: '#23305E' };
export { PROP_PAL };
function smoothProfile(T, pts, n) {
  return new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(n).map(q => new T.Vector2(Math.max(0, q.x), q.y));
}
// 회전체 모양(profile)의 높이 y 에서 바깥 반지름
function radiusAt(prof, y) {
  let r = 0;
  for (let i = 0; i < prof.length - 1; i++) {
    const a = prof[i], b = prof[i + 1];
    if (a.y !== b.y && (a.y - y) * (b.y - y) <= 0) r = Math.max(r, a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
  }
  return r;
}
/** 여러 지오메트리를 [지오메트리, 행렬] 목록으로 받아 하나로 합친다 (위치·법선만, 캐시 키 key) */
export function mergeParts(T, key, parts) {
  const k = clayKit(T);
  return k.G(key, () => {
    const pos = [], nor = [], idx = []; let off = 0;
    const v = new T.Vector3(), m3 = new T.Matrix3();
    for (const [g, mat] of parts) {
      const P = g.attributes.position, N = g.attributes.normal; m3.getNormalMatrix(mat);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(mat); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(m3).normalize(); nor.push(v.x, v.y, v.z);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < P.count; i++) idx.push(off + i);
      off += P.count;
      if (!k.cached.has(g)) g.dispose();
    }
    const o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setIndex(idx);
    o.computeBoundingSphere(); return o;
  });
}

/** 트로피 (높이 약 2.02, 받침 가운데가 원점·바닥이 y=0, 앞이 +z). 금색 컵+손잡이 한 덩어리 + 줄무늬(코랄·민트) + 컵 별 배지 = 4조각 */
export function buildTrophy(T) {
  const k = clayKit(T), grp = new T.Group(), I = new T.Matrix4();
  const prof = smoothProfile(T, [[0, 0], [.66, 0], [.74, .05], [.72, .12], [.61, .17], [.47, .26], [.33, .38], [.21, .54], [.15, .7], [.14, .83], [.2, .9], [.24, .96], [.2, 1.02], [.17, 1.07],
    [.3, 1.13], [.5, 1.25], [.62, 1.43], [.66, 1.62], [.67, 1.82], [.65, 1.96], [.68, 2.0], [.63, 2.025], [.57, 2.0], [.53, 1.9], [0, 1.84]], 80);
  const handle = s => new T.TubeGeometry(new T.CubicBezierCurve3(new T.Vector3(s * .56, 1.74, 0), new T.Vector3(s * 1.2, 2.0, 0), new T.Vector3(s * 1.3, 1.12, 0), new T.Vector3(s * .42, 1.2, 0)), 30, .078, 10);
  const body = mergeParts(T, 'tro-body', [[new T.LatheGeometry(prof, 40), I], [handle(1), I], [handle(-1), I]]);
  // 줄무늬: 몸 모양을 따라 살짝 부풀린 폭 있는 띠 (가는 고리가 아니라 말랑한 띠)
  const band = (y0, y1, off) => { const pts = prof.filter(q => q.y >= y0 && q.y <= y1).map(q => new T.Vector2(q.x + off, q.y)); return [new T.LatheGeometry(pts, 40), new T.Matrix4()]; };
  const coral = mergeParts(T, 'tro-coral', [band(.69, .84, .02), band(.025, .15, .018)]);
  const mint = mergeParts(T, 'tro-mint', [band(.28, .43, .02)]);
  const add = (g, m, n) => { const o = new T.Mesh(g, m); o.name = n; o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
  add(body, k.trophyGold(), 'cup'); add(coral, k.gloss('#FF7A6B'), 'coral'); add(mint, k.gloss('#4ED1B0'), 'mint');
  const st = add(k.star(1, .46, .3), k.clay('#fff8ee'), 'badge'); st.scale.setScalar(.21); st.position.set(0, 1.4, radiusAt(prof, 1.4) - .03);
  grp.userData.height = 2.03;
  return grp;
}

/** 월계관: 반지름 1 의 둥근 화환(위가 열림), 잎 + 줄기 조각을 InstancedMesh 한 개로. 앞이 +z. 잎 색은 민트·노랑·코랄·남색이 번갈아 */
export function buildLaurel(T) {
  const k = clayKit(T);
  const leaf = k.G('laurel-leaf', () => {
    const w = .34, pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new T.Vector2(w * Math.pow(Math.sin(Math.PI * Math.pow(t, .82)), .9) + (i === 0 || i === 12 ? 0 : .004), t)); }
    const g = new T.LatheGeometry(pts, 12); g.scale(1, 1, .3); return g;
  });
  const seq = [0, 1, 2, 0, 1, 3, 2, 1, 0, 2, 1, 3, 2, 0], pal = [PROP_PAL.mint, PROP_PAL.yellow, PROP_PAL.coral, PROP_PAL.navy].map(c => new T.Color(c).multiplyScalar(.9));   // 무대 조명이 밝아 살짝 눌러 준다
  const items = [], NL = 14, NS = 20, A0 = -Math.PI / 2 - .13, A1 = Math.PI / 2 - .36;
  for (const side of [1, -1]) {
    for (let j = 0; j < NS; j++) {   // 줄기: 얇게 늘인 잎 조각을 이어 붙임
      const a = A0 + (A1 - A0) * j / (NS - 1);
      items.push({ a, side, stem: true, ci: 0 });
    }
    for (let i = 0; i < NL; i++) {
      const u = i / (NL - 1), a = A0 + .06 + (A1 - A0 - .06) * u;
      items.push({ a, side, stem: false, outer: i % 2 === 0, u, ci: seq[(i + (side > 0 ? 0 : 5)) % seq.length], roll: (i % 3 - 1) * .3 });
    }
  }
  const im = new T.InstancedMesh(leaf, k.std('#ffffff', .6), items.length); im.frustumCulled = false;
  const q = new T.Quaternion(), qz = new T.Quaternion(), qr = new T.Quaternion(), e = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), m = new T.Matrix4(), Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0);
  items.forEach((it, i) => {
    const a = it.a, x = Math.cos(a), y = Math.sin(a), tx = -Math.sin(a), ty = Math.cos(a), nx = x, ny = y;
    let dx, dy, len, wd;
    if (it.stem) { dx = tx; dy = ty; len = .24; wd = .26; P.set(x - tx * .06, y - ty * .06, -.01); }
    else { const b = .6, sg = it.outer ? 1 : -1; dx = tx * Math.cos(b) + nx * Math.sin(b) * sg; dy = ty * Math.cos(b) + ny * Math.sin(b) * sg; len = .56 - .12 * it.u; wd = 1.05; P.set(x, y, it.outer ? .02 : -.01); }
    // 왼쪽은 오른쪽을 좌우로 뒤집은 것
    if (it.side < 0) { P.x = -P.x; dx = -dx; }
    qz.setFromAxisAngle(Z, Math.atan2(dy, dx) - Math.PI / 2);
    qr.setFromAxisAngle(Y, it.stem ? 0 : it.roll * it.side); q.copy(qz).multiply(qr);
    S.set(len * wd, len, len); m.compose(P, q, S); im.setMatrixAt(i, m);
    im.setColorAt(i, it.stem ? pal[0] : pal[it.ci]);
  });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = im.receiveShadow = false;   // 그림자는 쓰지 않는다 (인스턴스용 깊이 셰이더가 새로 생기지 않게)
  return im;
}

/** 겨울 소품 데이터: 트리(말랑한 3단 + 눈 모자 + 줄기), 눈 언덕·눈덩이를 한 덩어리씩 합쳐 돌려준다.
 *  spec: { trees:[{x,z,s,ry}], hills:[{x,y,z,sx,sy,sz}], balls:[{x,y,z,r}] } (로비 세트 기준 좌표)
 *  → { tiers, trunks, snow, stars:[{x,y,z,s}], bulbs:[{x,y,z,c}] } (지오메트리는 clayKit 캐시) */
export function buildWinterSet(T, spec) {
  const k = clayKit(T), key = JSON.stringify(spec);
  const tp = [[0, 0], [.78, 0], [.96, .06], [1, .19], [.93, .32], [.7, .54], [.42, .77], [.2, .93], [.07, .99], [0, 1]];
  const TIERS = [{ y: .42, R: 1.08, h: 1.2 }, { y: 1.22, R: .84, h: 1.05 }, { y: 1.9, R: .6, h: .92 }];   // 아래 → 위
  const profs = TIERS.map(t => smoothProfile(T, tp.map(([r, y]) => [r * t.R, y * t.h]), 20));
  const surf = y => Math.max(0, ...TIERS.map((t, i) => radiusAt(profs[i], y - t.y)));
  const M = (x, y, z, s, ry = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s));
  const tiers = [], trunks = [], snow = [], stars = [], bulbs = [];
  const cols = [PROP_PAL.coral, PROP_PAL.yellow, PROP_PAL.mint, '#7fc4ff'];
  (spec.trees || []).forEach((tr, ti) => {
    const base = M(tr.x, 0, tr.z, tr.s, tr.ry || 0);
    TIERS.forEach((t, i) => {
      const lg = new T.LatheGeometry(profs[i].map(p => new T.Vector2(p.x, p.y)), 24); lg.translate(0, t.y, 0);
      tiers.push([lg, base]);
      // 눈 모자: 윗부분만 살짝 부풀려 덮는다
      const cut = [.6, .56, .5][i], cap = profs[i].filter(p => p.y >= t.h * cut).map(p => new T.Vector2(p.x * 1.045, p.y * 1.0 + .018));
      if (cap.length > 2) { const cg = new T.LatheGeometry(cap, 24); cg.translate(0, t.y, 0); snow.push([cg, base]); }
    });
    trunks.push([new T.CylinderGeometry(.17, .22, .55, 12), base.clone().multiply(new T.Matrix4().makeTranslation(0, .22, 0))]);
    snow.push([new T.SphereGeometry(1, 16, 10).scale(1.25, .32, 1.25), base.clone().multiply(new T.Matrix4().makeTranslation(0, .02, 0))]);   // 발밑 눈더미
    const top = base.clone().multiply(new T.Matrix4().makeTranslation(0, 2.98, 0)), tv = new T.Vector3().setFromMatrixPosition(top);
    stars.push({ x: tv.x, y: tv.y, z: tv.z, s: .3 * tr.s });
    const n = 20;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), y = .62 + u * 2.0, a = u * Math.PI * 2 * 3.1 + ti * 1.3, r = surf(y) + .035;
      const v = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyMatrix4(base); bulbs.push({ x: v.x, y: v.y, z: v.z, c: cols[i % cols.length], s: tr.s });
    }
  });
  (spec.hills || []).forEach(h => snow.push([new T.SphereGeometry(1, 18, 12), new T.Matrix4().compose(new T.Vector3(h.x, h.y, h.z), new T.Quaternion(), new T.Vector3(h.sx, h.sy, h.sz))]));
  (spec.balls || []).forEach(b => snow.push([new T.SphereGeometry(1, 14, 10), new T.Matrix4().compose(new T.Vector3(b.x, b.y + b.r * .8, b.z), new T.Quaternion(), new T.Vector3(b.r, b.r * .92, b.r))]));
  return {
    tiers: tiers.length ? mergeParts(T, 'win-tiers' + key, tiers) : null, trunks: trunks.length ? mergeParts(T, 'win-trunks' + key, trunks) : null,
    snow: snow.length ? mergeParts(T, 'win-snow' + key, snow) : null, stars, bulbs,
  };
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
async function ensureR() {
  const T = await import('/clay/three.module.min.js');
  if (!R) {
    const { RoomEnvironment } = await import('/clay/RoomEnvironment.js');
    const canvas = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;   // 귀·팔·모자가 몸에 드리우는 부드러운 그림자
    const scene = new T.Scene(); const L = clayLook(T, renderer, scene, RoomEnvironment, { shadow: true, shadowSize: 1024 });
    const sh = L.sun.shadow; sh.radius = 6; sh.bias = -.0005; sh.normalBias = .02; sh.camera.near = .1; sh.camera.far = 30;
    scene.add(L.sun.target);
    const cam = new T.PerspectiveCamera(24, 1, .1, 50);
    R = { T, renderer, scene, cam, canvas, sun: L.sun, L };
  }
  clearTimeout(rTimer);
  return R;
}
// 큰 그림을 (w, h) 크기로 반씩 줄이기 (한 번에 줄이면 거칠어서)
function downsample(src, w, h = w) {
  let cur = src, cw = src.width, ch = src.height;
  while (cw > w || ch > h) {
    const nw = Math.max(w, Math.round(cw / 2)), nh = Math.max(h, Math.round(ch / 2)), c = document.createElement('canvas'); c.width = nw; c.height = nh;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, nw, nh); cur = c; cw = nw; ch = nh;
  }
  return cur;
}
// 스티커 테두리 칠하기 (제자리): 그림 둘레에 흰 띠(wW) + 먹색 띠(wB). 그림을 한 번만 읽어 거리(테두리까지 몇 px)를 계산한다.
function stickerBand(g, w, h, wB, wW) {
  const id = g.getImageData(0, 0, w, h), d = id.data, n = w * h, INF = 1e9, D = new Float32Array(n);
  for (let i = 0; i < n; i++) D[i] = d[i * 4 + 3] > 110 ? 0 : INF;   // 반 넘게 불투명한 곳 = 그림 (희미한 점은 털처럼 번지지 않게 뺀다)
  // 2번 훑는 거리 근사 (가로·세로 1, 대각선 1.414)
  const R2 = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = D[i]; if (!v) continue;
    if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - w] + 1); if (x) v = Math.min(v, D[i - w - 1] + R2); if (x < w - 1) v = Math.min(v, D[i - w + 1] + R2); } D[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = D[i]; if (!v) continue;
    if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) { v = Math.min(v, D[i + w] + 1); if (x < w - 1) v = Math.min(v, D[i + w + 1] + R2); if (x) v = Math.min(v, D[i + w - 1] + R2); } D[i] = v; }
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  for (let i = 0; i < n; i++) {
    const dd = D[i]; if (dd > wB + 1) continue;
    const j = i * 4, aB = cl(wB + .5 - dd), aW = cl(wW + .5 - dd);
    // 띠 색: 흰 띠(안쪽) 위에 먹색 띠(바깥) → 띠 알파 aB, 흰 비율 aW/aB
    const k = aB ? aW / aB : 0, rr = 43 + (255 - 43) * k, gg = 33 + (255 - 33) * k, bb = 41 + (255 - 41) * k;
    const sa = d[j + 3] / 255, oa = sa + aB * (1 - sa);
    if (oa <= 0) { d[j + 3] = 0; continue; }
    d[j] = (d[j] * sa + rr * aB * (1 - sa)) / oa; d[j + 1] = (d[j + 1] * sa + gg * aB * (1 - sa)) / oa; d[j + 2] = (d[j + 2] * sa + bb * aB * (1 - sa)) / oa; d[j + 3] = oa * 255;
  }
  g.putImageData(id, 0, 0);
}
// 선생님 화면(av.js 가 정함)은 캐릭터·마스코트 모두 테두리 없이
const hostSoft = () => !!globalThis.AV?.soft;
// 손그림 스티커 테두리 (아바타, 휴대폰·꾸미기 화면): 그림은 테두리 자리만큼 살짝 줄여 가운데
function stickerize(src, px) {
  const out = document.createElement('canvas'); out.width = out.height = px; const g = out.getContext('2d', { willReadFrequently: true });
  const pad = Math.round(px * .06), inner = px - pad * 2;
  g.drawImage(src, pad, pad, inner, inner);
  stickerBand(g, px, px, Math.max(2, px * .032), Math.max(1.5, px * .022));
  return out.toDataURL('image/png');
}
/**
 * 아무 3D 무리(마스코트·배경 소품)를 캐릭터와 같은 조명·그림자·스티커 테두리로 한 장 그린다.
 * build(T, k) → Object3D (바닥 y=0, 앞 = +z). o: { rect:[x0,y0,x1,y1] 보일 범위(세계 단위), ppu: 세계 1 = 몇 px(화면 배율 곱하기 전),
 *   rotY, tilt(앞으로 기울여 위에서 본 듯, 라디안), sticker(기본: 휴대폰·꾸미기 true, 선생님 화면 false), band(테두리 굵기, 세계 단위), shadow(기본 true),
 *   light(L): 이 그림만 다른 빛으로 (돌려준 값 = 해 방향), ground: 바닥 그림자 진하기(0~1, 없으면 안 그림), filter: 다 그린 뒤 캔버스 색 보정 }
 * 돌려줌: { url, w, h, ax, ay(세계 원점 = 발 기준점의 그림 px), ppu(그림 px / 세계 1) }
 */
export async function renderScene(build, o = {}) {
  const { T, renderer, scene, canvas, sun, L } = await ensureR();
  const k = clayKit(T), root = new T.Group(), obj = build(T, k);
  root.add(obj); obj.rotation.y = o.rotY || 0; root.rotation.x = o.tilt ?? .12; scene.add(root);
  obj.traverse(m => { if (m.isMesh && !m.material?.transparent) { m.castShadow = o.shadow !== false; m.receiveShadow = true; } });
  let gm = null;
  if (o.ground) { gm = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShadowMaterial({ color: '#5a2a3a', opacity: o.ground })); gm.rotation.x = -Math.PI / 2; gm.position.y = .004; gm.receiveShadow = true; root.add(gm); }
  const keep = o.light ? [L.sun, L.hemi, L.rim].map((l) => [l, l.color.clone(), l.intensity, l.groundColor && l.groundColor.clone()]) : null;
  const dir = (o.light && o.light(L)) || [-4.5, 7, 6];
  root.updateMatrixWorld(true);
  const [x0, y0, x1, y1] = o.rect || [-1, 0, 1, 2], dpr = Math.min(2, Math.max(1, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1)));
  const ppu = (o.ppu || 200) * dpr, w = Math.max(2, Math.round((x1 - x0) * ppu)), h = Math.max(2, Math.round((y1 - y0) * ppu));
  const cam = new T.OrthographicCamera(x0, x1, y1, y0, .1, 60); cam.position.set(0, 0, 20); cam.lookAt(0, 0, 0);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = Math.max(x1 - x0, y1 - y0) * .75, sc = sun.shadow.camera;
  sun.target.position.set(cx, cy, 0); sun.position.set(cx, cy, 0).add(new T.Vector3(...dir).normalize().multiplyScalar(10));
  sc.left = sc.bottom = -rad; sc.right = sc.top = rad; sc.far = 40; sc.updateProjectionMatrix(); sun.target.updateMatrixWorld(); sun.shadow.needsUpdate = true;
  const ss = w * h <= 700 * 700 ? 2 : 1.5, bw = Math.round(w * ss), bh = Math.round(h * ss);
  renderer.setSize(bw, bh, false); renderer.render(scene, cam);
  if (keep) for (const [l, c, i, gc] of keep) { l.color.copy(c); l.intensity = i; if (gc) l.groundColor.copy(gc); }
  if (gm) { gm.material.dispose(); }
  const src = downsample(canvas, w, h);
  let out = src;
  if (o.filter) { out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d'); if ('filter' in g) g.filter = o.filter; g.drawImage(src, 0, 0); }
  if (o.sticker ?? !hostSoft()) {
    out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
    const band = (o.band || .035) * ppu; stickerBand(g, w, h, Math.max(2, band), Math.max(1.5, band * .68));
  }
  const url = out.toDataURL('image/png');
  root.removeFromParent(); root.traverse(m => { if (m.isMesh && m.geometry && !k.cached.has(m.geometry)) m.geometry.dispose(); });
  clearTimeout(rTimer); rTimer = setTimeout(() => { try { R.renderer.dispose(); R.renderer.forceContextLoss(); } catch (e) { } R = null; }, 90000);
  return { url, w, h, ax: (0 - x0) * ppu, ay: (y1 - 0) * ppu, ppu };
}
/** renderScene 을 아바타 그림과 같은 줄(한 번에 하나)에 세운다 */
export function queueScene(key, build, o) { return queue('sc|' + key, () => renderScene(build, o), () => null); }
// 아바타 하나를 그려 PNG dataURL 로. o: {mood, teamColor, rotY, elev, ghost, minExt}
// ghost 면 아이템만 화면에 꽉 차게 잡는다 (꾸미기 탭 썸네일). 몸은 ghost:'hide' 면 안 보이게(깊이만 써서 몸 뒤 부분은 가림),
// ghost:'soft' 거나 아이템이 없으면(none) 옅은 실루엣으로 그린다.
export const ARM_ZOOM = 1.3;   // 손동작 그림은 팔이 잘리지 않게 이만큼 넓게 찍는다 (av.js 가 크기를 되돌린다)
// 선생님 화면은 같은 캐릭터를 여러 자세·방향으로 이어서 찍으므로 마지막 한 명을 들고 있는다 (매번 다시 만들지 않게)
let LAST = null;
function softActor(T, s, team) {
  const key = JSON.stringify(s) + (team || '');
  if (!LAST || LAST.key !== key || LAST.T !== T) {
    if (LAST) LAST.av.dispose();
    const av = buildAvatar(T, s, { teamColor: team || null }); soften(T, av.group);   // 시안과 같은 낮 빛용 재질 (looks.js, 실시간 3D 와 같음)
    LAST = { T, key, av, rest: [] };
    av.group.traverse((m) => { if (m.userData.ph != null) m.castShadow = false; LAST.rest.push([m, m.position.clone(), m.quaternion.clone(), m.scale.clone()]); });   // 반짝이 별 그림자가 몸에 얼룩처럼 지지 않게
  }
  for (const [m, p, q, z] of LAST.rest) { m.position.copy(p); m.quaternion.copy(q); m.scale.copy(z); }   // 지난 자세의 흔적(팔·기울기·숨은 별 크기) 없이
  return LAST.av;
}
async function renderImg(s, size, o = {}) {
  const { T, renderer, scene, cam, canvas, sun, L } = await ensureR();
  const av = o.soft ? softActor(T, s, o.teamColor) : buildAvatar(T, s, { teamColor: o.teamColor || null }); av.setMood(o.mood || 'idle'); av.tick(0, 0);
  if (o.emote) { // 세리머니 한 장면 (dance 썸네일)
    const { playEmote } = await import('./emotes.js');
    const em = playEmote(T, av, o.emote, { loop: false, seed: 1 });
    for (let t = 0; t < o.emoteT; t += 1 / 30) { av.tick(1 / 30, t); em.update(1 / 30); }
  }
  av.group.rotation.y = o.rotY ?? -.35; scene.add(av.group); av.group.updateMatrixWorld(true);
  const box = new T.Box3();
  if (o.frame) { // 몸(core) 좌표 상자만 화면에 (눈·입 썸네일)
    const core = av.lean.children[0]; core.updateMatrixWorld(true);
    const [x0, y0, x1, y1, z] = o.frame; [[x0, y0], [x1, y1], [x0, y1], [x1, y0]].forEach(([x, y]) => box.expandByPoint(core.localToWorld(new T.Vector3(x, y, z))));
  } else if (o.ghost) {
    av.group.traverse(m => { if (m.isMesh && m.userData.item) box.expandByObject(m); });
    const empty = box.isEmpty();
    const gm = empty || o.ghost === 'soft' ? (R.ghostM || (R.ghostM = new T.MeshBasicMaterial({ color: 0xf3ede6, toneMapped: false }))) : (R.hideM || (R.hideM = new T.MeshBasicMaterial({ colorWrite: false })));
    av.group.traverse(m => { if (m.isMesh && !m.userData.item) m.material = gm; });
    if (empty) box.setFromObject(av.group);
    const s0 = box.getSize(new T.Vector3()), minE = o.minExt || .5;
    if (Math.max(s0.x, s0.y) < minE) box.expandByVector(new T.Vector3(minE / 2, minE / 2, 0));
  } else box.setFromObject(av.group);
  const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
  const ext = (Math.max(sz.x, sz.y) * .62 + .08) * (o.arms ? ARM_ZOOM : 1), dist = ext / Math.tan(12 * Math.PI / 180);
  cam.position.set(c.x, c.y + dist * (o.elev ?? .18), c.z + dist); cam.lookAt(c);
  // 그림자 상자를 캐릭터에 맞춘다 (주광 방향 그대로, 캐릭터 중심 기준)
  const rad = Math.max(sz.x, sz.y, sz.z) * .75 + .1, sc = sun.shadow.camera;
  sun.target.position.copy(c); sun.position.copy(c).add(new T.Vector3(...(o.soft ? LOOKS.day.sun[2] : [-4.5, 7, 6])).normalize().multiplyScalar(8));
  sc.left = sc.bottom = -rad; sc.right = sc.top = rad; sc.updateProjectionMatrix(); sun.target.updateMatrixWorld(); sun.shadow.needsUpdate = true;
  if (o.arms) { // 손동작 한 장면 (카메라는 팔을 내린 몸 기준으로 이미 맞춰 둠 → 기본 자세 그림과 크기·위치가 같다): 팔 들기(z)·앞뒤(x) 를 바로 놓는다. arms = [왼z, 왼x, 오른z, 오른x], lz = 몸 기울기
    const A = o.arms; av.arms.forEach((a, i) => { const sg = i ? 1 : -1; a.rotation.z = sg * A[i * 2]; a.rotation.x = A[i * 2 + 1]; });
    if (o.lz) av.lean.rotation.z = o.lz;
    av.group.updateMatrixWorld(true);
  }
  const px = Math.round(size * Math.min(2, Math.max(1, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1))));
  // 2배로 그려 줄이기: 테두리·눈이 매끈하게 (큰 그림은 화면 버퍼 한도 안에서)
  const ss = px <= 768 ? 2 : 1.5, big = Math.round(px * ss);
  const back = o.soft ? lookOn(T, renderer, L, 'day') : null, at = sun.position.clone();
  if (back) sun.position.copy(at);
  renderer.setSize(big, big, false); renderer.render(scene, cam); if (back) back();
  const src = big === px ? canvas : downsample(canvas, px, px);
  const url = o.canvas ? src : o.ghost || o.frame || o.soft ? src.toDataURL('image/png') : stickerize(src, px);   // canvas: PNG 로 바꿨다 푸는 일 없이 바로
  if (o.soft) av.group.removeFromParent(); else av.dispose();
  // 그림 도구(WebGL)는 90초 동안 살려 둔다: 친구가 들어올 때마다 새로 만들면 셰이더를 다시 만드느라 화면이 멈칫한다
  rTimer = setTimeout(() => { try { R.renderer.dispose(); R.renderer.forceContextLoss(); } catch (e) { } R = null; }, 90000);
  return url;
}
const queue = (key, job, fb) => {
  if (IMG.has(key)) return IMG.get(key);
  const p = chain = chain.then(job).catch(e => { console.warn('avatarImage fallback', e); return fb(); });
  IMG.set(key, p); return p;
};
/** 캐릭터 PNG dataURL (Promise). 캐시 키 = 동물·색·3D 아이템 전부 + 크기 + 표정(+팀색, 방향). opts: {mood, teamColor, rotY(기본 -0.35, 뒤 보기 ≈ 2.8), soft(테두리 없이 — 선생님 화면)} */
export function avatarImage(spec, size = 256, opts = {}) {
  const s = normSpec(spec), mood = MOODS.has(opts.mood) ? opts.mood : 'idle', team = opts.teamColor || '', rotY = Number.isFinite(opts.rotY) ? opts.rotY : -.35;
  const arms = Array.isArray(opts.arms) && opts.arms.length === 4 && opts.arms.every(Number.isFinite) ? opts.arms : null, lz = +opts.lz || 0;
  const key = ['av', s.animal, s.color, ...SLOTS_3D.map(k => s[k]), s.vestColor, s.vestNum, size, mood, team, rotY, arms ? arms.join(',') + ',' + lz : '', opts.soft ? 'soft' : ''].join('|');
  return queue(key, () => renderImg(s, size, { mood, teamColor: team, rotY, arms, lz, soft: !!opts.soft }), () => fallbackImg(s, size));
}
/** 선생님 화면용(av.js): 테두리 없는 그림을 캔버스로 바로 돌려줌. 못 그리면 null. 보관은 av.js 가 한다 */
export function avatarCanvas(spec, size = 256, { mood, teamColor, rotY, arms, lz } = {}) {
  const s = normSpec(spec), p = chain = chain.then(() => renderImg(s, size, { mood: MOODS.has(mood) ? mood : 'idle', teamColor, rotY: rotY ?? -.35, arms, lz: +lz || 0, soft: true, canvas: true })).catch((e) => { console.warn('avatarCanvas', e); return null; });
  return p;
}
/** 아이템 하나만 보이는 썸네일 dataURL (Promise, 캐시). id 'none' 이면 빈 실루엣(눈·입·무늬는 기본 얼굴/몸). 꾸미기 화면 슬롯 탭용.
 *  plate/title 은 3D 가 없어서 '' (화면 쪽 plate.js 가 그린다). dance 는 기본 곰이 그 세리머니를 하는 한 장면 */
export function itemThumb(slot, id, size = 96) {
  if (slot === 'plate' || slot === 'title') return Promise.resolve('');
  const ok = (ITEM_SLOTS[slot] || []).some(i => i.id === id);
  if (!ok) { slot = 'hat'; id = 'none'; }
  const s = normSpec({ animal: 'bear', color: '#c69472', [slot]: slot === 'dance' ? 'none' : id, vestColor: VEST_COLORS[4], vestNum: 7 });
  const o = { ghost: slot === 'hat' || slot === 'hand' || slot === 'pet' ? 'hide' : 'soft', minExt: slot === 'face' ? .55 : slot === 'hand' ? .5 : .7 };
  if (id === 'none' || slot === 'fx' || (slot === 'hat' && id === 'helmet')) o.minExt = 1.2;
  if (slot === 'outfit' && id !== 'none') { o.elev = .06; o.minExt = .8; if (id === 'cape') o.rotY = -2.3; }
  if (slot === 'face') o.minExt = .7;
  if (slot === 'eyes') Object.assign(o, { ghost: null, rotY: 0, elev: .05, frame: [-.4, -.1, .4, .26, .62] });
  if (slot === 'mouth') Object.assign(o, { ghost: null, rotY: 0, elev: .05, frame: [-.2, -.3, .2, -.06, .72] });
  if (slot === 'pattern') Object.assign(o, { ghost: null, rotY: -.45, elev: .12 });
  if (slot === 'back' && id !== 'none') Object.assign(o, { rotY: id === 'crossbag' ? -.5 : Math.PI - .6, elev: .12, minExt: 1 });
  if (slot === 'shoes' && id !== 'none') Object.assign(o, { elev: .4, minExt: .25, rotY: -.5 });
  if (slot === 'pet' && id !== 'none') Object.assign(o, { minExt: .3, rotY: .25, elev: .1 });
  if (slot === 'dance') Object.assign(o, id === 'none' ? { minExt: 1.2 } : { ghost: null, mood: 'happy', emote: id, emoteT: EMOTE_THUMB_T[id] ?? .8, rotY: id === 'flip' ? -1.2 : -.3 });
  return queue(['th', slot, id, size].join('|'), () => renderImg(s, size, o), () => fallbackImg(s, size));
}
// 세리머니 썸네일에 쓸 순간 (초)
const EMOTE_THUMB_T = { v: .9, bow: .7, jump: .55, spin: 1.0, hearts: 1.3, groove: .45, flip: .75 };
