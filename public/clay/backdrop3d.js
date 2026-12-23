// backdrop3d.js — 선생님 화면(빔) 배경을 three.js 점토로 "한 장" 굽는다. 게임은 그 그림을 drawImage 로 깔고 그 위에 2D 로 그린다.
// 고급 마감: 접촉 그림자(GTAO) · 빛 번짐(bloom) · 색 보정·가장자리 어둡게 · 위쪽(먼 곳) 흐림(미니어처 초점)
// 학생 폰에서는 쓰지 않는다 (무겁다). 한 화면 크기에 한 번만 굽고, 화면 크기가 바뀌면 다시 굽는다.
//
// render(kind, P, w, h) → canvas(w×h)   P = 게임이 넘겨 주는 배치 값(px). 장면마다 아래 SCENES[kind] 참고.
import * as T from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { clayKit, clayLook, lighter } from './clay.js';
import { BUILDERS } from './mascots3d.js';
import { EffectComposer } from './jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './jsm/postprocessing/RenderPass.js';
import { GTAOPass } from './jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from './jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './jsm/postprocessing/OutputPass.js';
import { ShaderPass } from './jsm/postprocessing/ShaderPass.js';

const PI = Math.PI;
const k = clayKit(T);
// 같은 그림을 다시 만들 때 모양이 똑같도록 정해진 난수
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 작은 도우미 ──
function mk(geo, mat, p, s, r) {
  const m = new T.Mesh(geo, mat);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s != null) typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(s[0], s[1], s[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  m.castShadow = m.receiveShadow = true; return m;
}
const box = (w, h, d, mat, p, r) => mk(k.G(`bx${w}|${h}|${d}`, () => new T.BoxGeometry(w, h, d)), mat, p, null, r);
// 둥근 모서리 상자 (바닥 y=0 기준, 가운데 x·z)
function rbox(w, h, d, mat, p, rad = .04) {
  rad = Math.min(rad, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const g = k.G(`rb${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${rad.toFixed(3)}`, () => {
    const s = new T.Shape(), x = w / 2 - rad, y = d / 2 - rad;
    s.absarc(x, y, rad, 0, PI / 2); s.absarc(-x, y, rad, PI / 2, PI); s.absarc(-x, -y, rad, PI, PI * 1.5); s.absarc(x, -y, rad, PI * 1.5, PI * 2);
    const e = new T.ExtrudeGeometry(s, { depth: Math.max(.001, h - rad * 2), bevelEnabled: true, bevelThickness: rad, bevelSize: rad * .9, bevelSegments: 4, curveSegments: 8 });
    e.rotateX(-PI / 2); e.translate(0, rad, 0); return e;
  });
  return mk(g, mat, p);
}
function gradTex(stops, w = 4, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, col]) => gr.addColorStop(Math.max(0, Math.min(1, o)), col));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function woodTex(base) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(120,70,30,${.05 + rnd() * .08})`; g.lineWidth = 1 + rnd() * 2; g.beginPath();
    const y = rnd() * 64; g.moveTo(0, y); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * .03 + i) * 3); g.stroke();
  }
  for (let i = 0; i < 2; i++) { g.fillStyle = 'rgba(110,60,25,.22)'; g.beginPath(); g.ellipse(40 + rnd() * 180, 10 + rnd() * 44, 6, 3, 0, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const woodM = (h) => k.Mt('wood' + h, () => new T.MeshPhysicalMaterial({ map: woodTex(h), roughness: .7, sheen: .3, sheenColor: new T.Color('#fff0dd'), envMapIntensity: .5 }));
const basic = (h) => k.Mt('basic' + h, () => new T.MeshBasicMaterial({ color: h }));
function cloud(x, y, z, s, col = '#ffffff') {
  const g = new T.Group(), M = k.clay(col);
  [[0, 0, 0, 1], [.8, -.1, 0, .75], [-.8, -.15, 0, .7], [.35, .35, 0, .7]].forEach(([a, b, c, r]) => g.add(mk(k.sph(24), M, [a, b, c], [r, r * .8, r * .7])));
  g.position.set(x, y, z); g.scale.setScalar(s); return g;
}
function masc(kind, o, x, y, z, s, ry = 0) {
  const g = BUILDERS[kind](T, k, o || {}); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = ry;
  g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g;
}
const palm = (x, y, z, h, lean = 1) => masc('palm', { lean }, x, y, z, h);
function foam(x, y, z, r) { return mk(k.G('foam', () => new T.TorusGeometry(1, .12, 8, 40)), k.clay('#ffffff'), [x, y, z], [r, r, .35], [PI / 2, 0, 0]); }
function hill(x, y, z, sx, sy, sz, col) { return mk(k.sph(40), k.clay(col), [x, y, z], [sx, sy, sz]); }

// ── 정사영(앞에서 비스듬히 내려다봄) 카메라: 화면 px 와 세계를 맞춘다 ──
// 세계 1 = u px. 세계 원점 (0,0,0) = 화면 (W/2, gy). 바닥(y=0) 위 깊이 z 는 화면에서 -z·sin(e)·u 만큼 위, 높이 y 는 y·cos(e)·u 만큼 위.
function orthoCam(W, H, u, gy, e) {
  const cam = new T.OrthographicCamera(-W / 2 / u, W / 2 / u, gy / u, -(H - gy) / u, .1, 400);
  const fwd = new T.Vector3(0, -Math.sin(e), -Math.cos(e));
  cam.position.copy(fwd.clone().multiplyScalar(-150)); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0);
  return cam;
}
// 화면 y(px) → 바닥(높이 y0) 위 깊이 z
const zAt = (py, gy, u, e, y0 = 0) => (y0 * Math.cos(e) - (gy - py) / u) / Math.sin(e);

/* ═════════ 장면 ═════════ */
const SCENES = {   // 장면별 파일 bd-<kind>.js 가 있으면 그걸 쓴다 (export default function(scene, W, H, P) → 같은 모양)
  /**
   * PART 3 단체 줄넘기 — 노을 부두.
   * P = { s0, groundY, HZ, deckBack, deckFront, face, waterY, hLx, hRx }
   */
  jr(scene, W, H, P) {
    const u = P.s0, e = 30 * PI / 180, gy = P.groundY, ce = Math.cos(e), se = Math.sin(e);
    const cam = orthoCam(W, H, u, gy, e);
    const zB = zAt(P.deckBack, gy, u, e), zF = zAt(P.deckFront, gy, u, e), face = P.face / u / ce;
    const yW = -face - (P.waterY - P.deckFront - P.face) / u / ce;   // 물 높이
    const zFar = zAt(P.HZ, gy, u, e, yW);                              // 바다 끝(수평선)
    const hw = W / 2 / u;
    // 하늘 (수평선 위치에 맞춘 세로 그라데이션)
    const hz = P.HZ / H;
    scene.background = gradTex([[0, '#ffb0c8'], [hz * .55, '#ffc8b4'], [hz * .9, '#ffe0b0'], [hz, '#fff0c8'], [1, '#fff0c8']]);
    // 해 (수평선에 반쯤) — 빛 번짐이 둘레를 감싼다
    scene.add(mk(k.sph(40), basic('#fff4c8'), [hw * .0, yW + .2, zFar - 2], [2.3, 2.3, .4]));
    // 바다
    const sea = mk(k.G('sea', () => new T.PlaneGeometry(1, 1)), k.Mt('seaM', () => new T.MeshPhysicalMaterial({ color: '#86c9e6', roughness: .22, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .6 })),
      [0, yW, (zFar + zF + 8) / 2], [hw * 2 + 40, (zF + 8) - zFar, 1], [-PI / 2, 0, 0]);
    sea.castShadow = false; scene.add(sea);
    // 수평선 쪽 밝은 띠 + 반짝임
    for (let i = 0; i < 70; i++) { const zz = zFar + 1 + rnd() * (zB - zFar - 3); scene.add(mk(k.sph(8), basic('#fff6dc'), [(rnd() - .5) * hw * 2, yW + .01, zz], [.15 + rnd() * .3, .01, .035])); }
    // 먼 섬과 야자수
    [[-.62, 4.2, 1.2, '#9ccf8a'], [-.36, 1.6, .5, '#a9d792'], [.58, 5, 1, '#b5dc9c'], [.84, 2.2, .6, '#a3d38e']].forEach(([fx, sx, sy, col]) => scene.add(hill(fx * hw, yW - .2, zFar + 1.5, sx, sy, 1.6, col)));
    scene.add(palm(-.66 * hw, yW + .6, zFar + 1.6, 2.2, 1)); scene.add(palm(.6 * hw, yW + .5, zFar + 1.4, 1.8, -1));
    // 구름
    [[-.55, 5.5, .9], [.25, 7.4, 1.2], [.75, 4.6, .8], [-.1, 9, .7]].forEach(([fx, vy, s]) => scene.add(cloud(fx * hw, vy, zFar - 1, s, '#fff2f0')));
    // 갑판 판자 (깊이 방향으로 긴 판자를 가로로 늘어놓음)
    const PW = 1.1, n = Math.ceil(hw * 2 / PW) + 2, wood = ['#e0ab73', '#d49b62', '#e6b884', '#d8a46d'];
    for (let i = 0; i < n; i++) {
      const x = -hw - PW / 2 + i * PW + PW / 2, b = rbox(PW - .07, face * .55, zF - zB, woodM(wood[i % 4]), [x, -face * .55 + (rnd() - .5) * .02, (zB + zF) / 2], .05);
      b.rotation.y = (rnd() - .5) * .012; scene.add(b);
    }
    // 판자 아래 받침(앞면 그늘) + 기둥 + 물거품
    scene.add(box(hw * 2 + 2, face * .5, .4, k.clay('#a8743f'), [0, -face * .78, zF - .25]));
    const nP = Math.max(6, Math.round(W / 190));
    for (let i = 0; i <= nP; i++) {
      const x = ((i + .5) / (nP + 1) - .5) * hw * 2;
      scene.add(mk(k.cyl(.2, .22, -yW + 1.2, 28), k.clay('#b07a45'), [x, (yW - .6) / 2 - .3, zF - .3]));
      scene.add(foam(x, yW + .02, zF - .3, .36));
    }
    // 뒤쪽 난간 (낮은 기둥 + 하얀 줄)
    const nR = Math.max(8, Math.round(W / 150));
    for (let i = 0; i <= nR; i++) {
      const x = (i / nR - .5) * hw * 2 * .96;
      scene.add(mk(k.cyl(.07, .08, .9, 20), k.clay('#c48a50'), [x, .45, zB + .15]));
      scene.add(mk(k.sph(20), k.clay(i % 2 ? '#FF6286' : '#FFC23C'), [x, .95, zB + .15], .11));
    }
    scene.add(mk(k.cyl(.035, .035, hw * 2, 12), k.clay('#fff3e0'), [0, .72, zB + .15], null, [0, 0, PI / 2]));
    // 갑판 뒤 양쪽 야자수 + 화분
    [[-.93, 1], [.93, -1]].forEach(([fx, ln]) => { scene.add(palm(fx * hw, 0, zB - .6, 3.6, ln)); scene.add(palm(fx * hw + ln * 1.1, 0, zB - 1.2, 2.6, ln)); });
    // 조명: 노을 (오른쪽 뒤에서 따뜻한 빛)
    return { cam, light(L) { L.sun.color.set('#ffdcb8'); L.sun.position.set(6, 9, 8); L.rim.color.set('#ff9fbf'); L.rim.intensity = 2.4; L.hemi.color.set('#fff0f4'); },
      shadowBox: [hw + 2, 18], blur: { y0: P.HZ - u * 1, y1: P.deckBack - u * .6, px: 2.6 } };
  },
};

/* ═════════ 굽기 ═════════ */
let R = null;
function renderer() {
  if (!R) {
    const canvas = document.createElement('canvas');
    const r = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    R = { r, canvas };
  }
  return R;
}
const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 d=vUv-.5;c.rgb*=1.-dot(d,d)*.5;'
    + 'c.rgb=mix(c.rgb,c.rgb*vec3(1.03,1.,.97),.6);c.rgb=clamp((c.rgb-.5)*1.07+.5,0.,1.);float l=dot(c.rgb,vec3(.299,.587,.114));c.rgb=mix(vec3(l),c.rgb,1.1);gl_FragColor=vec4(c.rgb,1.);}',
};

/** 장면 하나를 w×h(px) 그림으로. hq=false 면 후처리 없이 (느린 PC 용) */
export async function render(kind, P, w, h, { hq = true, ss = 1.25 } = {}) {
  let build = SCENES[kind];
  if (!build) build = (await import(`./bd-${kind}.js`)).default;
  if (!build) throw new Error('no scene ' + kind);
  seed = 12345;
  const { r, canvas } = renderer();
  const scene = new T.Scene(), L = clayLook(T, r, scene, RoomEnvironment, { shadow: true, shadowSize: 2048 });
  scene.add(L.sun.target);
  const out = build(scene, w, h, P);
  out.light && out.light(L);
  const sh = L.sun.shadow, [sw, sf] = out.shadowBox || [20, 30], sc = sh.camera;
  sc.left = sc.bottom = -sw; sc.right = sc.top = sw; sc.near = .1; sc.far = sf * 4; sh.radius = 5; sh.bias = -.0004; sh.normalBias = .03;
  L.sun.position.normalize().multiplyScalar(sf * 1.6); L.sun.target.position.set(0, 0, 0); sc.updateProjectionMatrix();
  scene.traverse((m) => { if (m.isMesh && m.material && m.material.transparent) m.castShadow = false; });
  const bw = Math.round(w * ss), bh = Math.round(h * ss);
  r.setSize(bw, bh, false);
  if (!hq) { r.render(scene, out.cam); }
  else {
    const comp = new EffectComposer(r, new T.WebGLRenderTarget(bw, bh, { type: T.HalfFloatType, samples: 4 }));
    comp.setPixelRatio(1); comp.setSize(bw, bh);
    comp.addPass(new RenderPass(scene, out.cam));
    const ao = new GTAOPass(scene, out.cam, bw, bh);
    ao.updateGtaoMaterial({ radius: .5, distanceExponent: 1.5, thickness: 1, scale: 1.1, samples: 16 }); ao.blendIntensity = .85;
    const ov = ao.overrideVisibility.bind(ao);   // 반투명·평면 그림은 AO 계산에서 뺀다 (검은 네모 방지)
    ao.overrideVisibility = function () { ov(); scene.traverse((o) => { if (o.isSprite || (o.isMesh && o.material && (o.material.transparent || o.material.isMeshBasicMaterial))) o.visible = false; }); };
    comp.addPass(ao);
    comp.addPass(new UnrealBloomPass(new T.Vector2(bw, bh), .14, .5, .93));
    comp.addPass(new OutputPass());
    comp.addPass(new ShaderPass(GRADE));
    comp.render();
    comp.dispose(); ao.dispose && ao.dispose();
  }
  // 줄이기 + 먼 곳 흐림
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h);
  const B = out.blur;
  if (hq && B && B.px > 0 && 'filter' in g) {
    const bl = document.createElement('canvas'); bl.width = w; bl.height = h; const q = bl.getContext('2d');
    q.filter = `blur(${B.px}px)`; q.drawImage(c, 0, 0); q.filter = 'none';
    // 위(먼 곳)는 흐리게, y0~y1 사이에서 점점 또렷하게
    q.globalCompositeOperation = 'destination-in';
    const m = q.createLinearGradient(0, B.y0, 0, B.y1); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = m; q.fillRect(0, 0, w, h);
    g.drawImage(bl, 0, 0);
  }
  // 정리
  scene.traverse((m) => { if (m.isMesh && m.geometry && !k.cached.has(m.geometry)) m.geometry.dispose(); });
  if (scene.background && scene.background.dispose) scene.background.dispose();
  L.env && L.env.dispose();
  return c;
}
/** 렌더러를 놓아 준다 (배경을 다 구운 뒤 GPU 메모리 돌려주기) */
export function release() { if (R) { try { R.r.dispose(); R.r.forceContextLoss(); } catch (e) { } R = null; } }
export { SCENES };
// 장면 파일(bd-*.js)에서 쓰는 도구
export const H3 = { T, k, PI, rnd: () => rnd(), mk, box, rbox, gradTex, woodTex, woodM, basic, cloud, masc, palm, foam, hill, orthoCam, zAt, lighter };
