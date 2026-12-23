// stage-test.js — 실시간 3D 무대 시험 (선생님 PC 성능 재기 + 줄넘기 시제품)
// 캐릭터·마스코트·배경을 한 three.js 장면에서 매 프레임 그린다. 화면 HUD 에 FPS·그리기 수·그래픽카드 이름.
import * as T from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { clayLook, buildAvatar, randomAvatar } from './clay.js';
import { H3 } from './backdrop3d.js';
import { makeMotion } from './motion.js';
import { optimizeAvatar, mergeStatic } from './live.js';
import { EffectComposer } from './jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './jsm/postprocessing/OutputPass.js';
import { ShaderPass } from './jsm/postprocessing/ShaderPass.js';

const { k, mk, rbox, gradTex, woodM, basic, cloud, masc, palm, foam, hill } = H3;
const PI = Math.PI, $ = (s) => document.querySelector(s);
const Q = new URLSearchParams(location.search);
if (Q.has('seed')) { let a = +Q.get('seed') || 1; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }   // 비교용: 같은 캐릭터

/* ═════════ 렌더러 ═════════ */
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new T.Scene();
const L = clayLook(T, renderer, scene, RoomEnvironment, { shadow: true, shadowSize: 2048 });
renderer.info.autoReset = false;   // 후처리까지 합친 그리기 수
scene.add(L.sun.target);
{ // 노을 빛
  L.sun.color.set('#ffdcb8'); L.sun.position.set(5, 11, 9); L.rim.color.set('#ff9fbf'); L.rim.intensity = 2.4; L.hemi.color.set('#fff0f4');
  const sh = L.sun.shadow, c = sh.camera; c.left = -9; c.right = 9; c.top = 7; c.bottom = -7; c.near = 1; c.far = 40; sh.radius = 5; sh.bias = -.0004; sh.normalBias = .03;
  c.updateProjectionMatrix();
}
const cam = new T.PerspectiveCamera(34, 16 / 9, .5, 200);
cam.position.set(0, 5.6, 16.5); cam.lookAt(0, .55, -.6);

/* ═════════ 무대: 노을 부두 ═════════ */
scene.background = gradTex([[0, '#ffb0c8'], [.32, '#ffc8b4'], [.46, '#ffe0b0'], [.5, '#fff0c8'], [1, '#fff0c8']]);
{
  const sea = mk(new T.PlaneGeometry(240, 240), k.Mt('seaM', () => new T.MeshPhysicalMaterial({ color: '#86c9e6', roughness: .22, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .6 })), [0, -.4, -60], null, [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  scene.add(mk(k.sph(40), basic('#fff4c8'), [1.5, 1.2, -80], [4.2, 4.2, 1]));
  [[-14, 4.2, 1.2, '#9ccf8a'], [-6, 1.6, .5, '#a9d792'], [13, 5, 1, '#b5dc9c'], [21, 2.2, .6, '#a3d38e']].forEach(([x, sx, sy, col]) => scene.add(hill(x, -.6, -40, sx * 2, sy * 2, 3, col)));
  scene.add(palm(-14, .9, -40, 4, 1)); scene.add(palm(12, .8, -40, 3.4, -1));
  [[-12, 9, -45, 2.2], [6, 12, -50, 2.8], [18, 8, -45, 1.8]].forEach(([x, y, z, s]) => scene.add(cloud(x, y, z, s, '#fff2f0')));
  const wood = ['#e0ab73', '#d49b62', '#e6b884', '#d8a46d'];
  for (let i = 0; i < 15; i++) { const b = rbox(.96, .2, 6.4, woodM(wood[i % 4]), [-7 + i, -.2 + ((i * 37) % 7 - 3) * .004, -.6], .04); b.rotation.y = ((i * 53) % 9 - 4) * .002; scene.add(b); }
  scene.add(mk(new T.BoxGeometry(15.4, .18, .4), k.clay('#a8743f'), [0, -.3, 2.4]));
  for (let i = 0; i < 9; i++) { const x = -7.2 + i * 1.8; for (const z of [-3.6, 2.3]) { scene.add(mk(k.cyl(.17, .19, 1.4, 24), k.clay('#b07a45'), [x, -.9, z])); scene.add(foam(x, -.38, z, .32)); } }
  for (let i = 0; i < 11; i++) { const x = -6.6 + i * 1.32; scene.add(mk(k.cyl(.06, .07, .8, 16), k.clay('#c48a50'), [x, .4, -3.55])); scene.add(mk(k.sph(16), k.clay(i % 2 ? '#FF6286' : '#FFC23C'), [x, .84, -3.55], .1)); }
  scene.add(mk(k.cyl(.03, .03, 13.6, 10), k.clay('#fff3e0'), [0, .62, -3.55], null, [0, 0, PI / 2]));
  scene.add(palm(-7.4, 0, -4.4, 3.4, 1)); scene.add(palm(-8.4, 0, -5, 2.6, 1)); scene.add(palm(7.4, 0, -4.4, 3.1, -1)); scene.add(palm(8.5, 0, -5.2, 2.4, -1));
}
// 정지 소품을 재질별로 합치기 (그리기 수 줄이기). ?merge=0 이면 끔
const MERGE = Q.get('merge') !== '0';
if (MERGE) mergeStatic(T, scene, scene.children.filter((o) => (o.isMesh || o.isGroup) && !o.isLight));
// 줄 돌리는 문어·꽃게 (살랑살랑)
const octo = masc('octo', { mood: 'happy', hat: 'captain' }, -6.7, 0, .3, 1.6, .5); scene.add(octo);
const crab = masc('crab', { mood: 'happy', claws: { L: 'none', R: 'up' }, y: .36 }, 6.7, 0, .3, 1.6, -.5); scene.add(crab);
if (MERGE) [octo, crab].forEach((g) => mergeStatic(T, g, [...g.children]));
// 줄
// 줄: 두 끝을 잇는 축을 중심으로 돈다. 빨리 도는 줄처럼 가운데가 넓게 부풀고(sin^0.35), 바닥 밑으로는 안 내려간다.
// 학생은 줄이 도는 원 안쪽(축에서 앞뒤 ±0.65, 좌우 ±3.2)에만 서서, 줄이 자기 발밑을 지나는 순간에 맞춰 뛴다.
const ROPE = { a: new T.Vector3(-5.9, 1.5, .3), b: new T.Vector3(5.9, 1.5, .3), R: 2.0, period: 1.15 };
const ropeR = (x) => ROPE.R * Math.pow(Math.max(0, Math.sin(PI * (x - ROPE.a.x) / (ROPE.b.x - ROPE.a.x))), .35);
const ropeM = k.clay('#FF6FA0'); let ropeMesh = null;
const ropePts = Array.from({ length: 25 }, () => new T.Vector3());
function ropeAt(th) {
  for (let i = 0; i < ropePts.length; i++) {
    const s = i / (ropePts.length - 1), r = ROPE.R * Math.pow(Math.sin(PI * s), .35);
    ropePts[i].lerpVectors(ROPE.a, ROPE.b, s).add(new T.Vector3(0, Math.cos(th) * r, Math.sin(th) * r));
    ropePts[i].y = Math.max(.04, ropePts[i].y);
  }
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(ropePts), 48, .045, 8);
  if (ropeMesh) { ropeMesh.geometry.dispose(); ropeMesh.geometry = g; } else { ropeMesh = mk(g, ropeM); scene.add(ropeMesh); }
}

/* ═════════ 학생 ═════════ */
let kids = [];
function setKids(n) {
  kids.forEach((c) => c.api.dispose()); kids = [];
  const rows = n > 24 ? 3 : n > 10 ? 2 : 1, cols = Math.ceil(n / rows), sc = n > 24 ? .5 : n > 12 ? .58 : .7, span = Math.min(6.2, cols * .95);
  const specs = Array.from({ length: n }, () => randomAvatar()), rnd = specs.map(() => [Math.random(), Math.random(), Math.random(), Math.random()]);
  for (let i = 0; i < n; i++) {
    const api = buildAvatar(T, specs[i], {}), mood = i % 3 ? 'happy' : 'idle'; api.setMood(mood);
    api.group.traverse((m) => { if (m.isMesh && !m.material?.transparent) { m.castShadow = true; m.receiveShadow = true; } });
    if (MERGE) api.opt = optimizeAvatar(T, api, { mood });
    const c = i % cols, r = Math.floor(i / cols);
    const home = new T.Vector3(cols > 1 ? (c / (cols - 1) - .5) * span + (r % 2) * .3 : 0, 0, (r - (rows - 1) / 2) * .62 + .3 + ((c % 2) - .5) * .1);
    api.group.position.copy(home); api.group.scale.setScalar(sc); scene.add(api.group);
    kids.push({ api, mood, m: makeMotion(api, i), home, pos: home.clone(), dir: 0, ph: rnd[i][0] * 10, lag: (rnd[i][1] - .5) * .04, path: { r: 1.6 + rnd[i][2] * 3, w: 0, a: rnd[i][3] * PI * 2 } });
  }
  $('#nKids').textContent = n;
}

/* ═════════ 후처리: 빛 번짐 + 미니어처 초점(위·아래 흐림) + 색 보정 ═════════ */
const TILT = {
  uniforms: { tDiffuse: { value: null }, res: { value: new T.Vector2(1, 1) }, dir: { value: new T.Vector2(1, 0) }, focus: { value: .45 }, band: { value: .16 }, maxR: { value: 5 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 res,dir;uniform float focus,band,maxR;varying vec2 vUv;
  void main(){float d=max(0.,abs(vUv.y-focus)-band)/(1.-band);float r=maxR*smoothstep(0.,1.,d*1.8);
  if(r<.3){gl_FragColor=texture2D(tDiffuse,vUv);return;}vec2 st=dir*r/res/3.;vec4 c=texture2D(tDiffuse,vUv)*.2;
  c+=(texture2D(tDiffuse,vUv+st)+texture2D(tDiffuse,vUv-st))*.18;c+=(texture2D(tDiffuse,vUv+st*2.)+texture2D(tDiffuse,vUv-st*2.))*.13;c+=(texture2D(tDiffuse,vUv+st*3.)+texture2D(tDiffuse,vUv-st*3.))*.09;gl_FragColor=c;}`,
};
const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: TILT.vertexShader,
  fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 d=vUv-.5;c.rgb*=1.-dot(d,d)*.5;'
    + 'c.rgb=mix(c.rgb,c.rgb*vec3(1.03,1.,.97),.6);c.rgb=clamp((c.rgb-.5)*1.07+.5,0.,1.);float l=dot(c.rgb,vec3(.299,.587,.114));c.rgb=mix(vec3(l),c.rgb,1.1);gl_FragColor=vec4(c.rgb,1.);}',
};
let comp = null, bloom = null, tiltH = null, tiltV = null;
function buildComposer(w, h) {
  if (comp) comp.dispose();
  comp = new EffectComposer(renderer, new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: Q_ .msaa ? 4 : 0 }));
  comp.setPixelRatio(1); comp.setSize(w, h);
  comp.addPass(new RenderPass(scene, cam));
  if (Q_.bloom) { bloom = new UnrealBloomPass(new T.Vector2(w / 2, h / 2), .14, .5, .93); comp.addPass(bloom); }
  comp.addPass(new OutputPass());
  if (Q_.tilt) {
    tiltH = new ShaderPass(TILT); tiltH.uniforms.res.value.set(w, h); tiltH.uniforms.dir.value.set(1, 0); tiltH.uniforms.maxR.value = 5 * h / 1080;
    tiltV = new ShaderPass(TILT); tiltV.uniforms.res.value.set(w, h); tiltV.uniforms.dir.value.set(0, 1); tiltV.uniforms.maxR.value = 5 * h / 1080;
    comp.addPass(tiltH); comp.addPass(tiltV);
  }
  comp.addPass(new ShaderPass(GRADE));
}

/* ═════════ 화질 단계 ═════════ */
const QUALITY = [
  { name: '최고', scale: 1, shadow: 2048, soft: true, bloom: true, tilt: true, msaa: true, post: true },
  { name: '높음', scale: .85, shadow: 2048, soft: true, bloom: true, tilt: true, msaa: false, post: true },
  { name: '중간', scale: .7, shadow: 1024, soft: true, bloom: false, tilt: true, msaa: false, post: true },
  { name: '낮음', scale: .6, shadow: 1024, soft: false, bloom: false, tilt: false, msaa: false, post: false },
  { name: '최저', scale: .5, shadow: 0, soft: false, bloom: false, tilt: false, msaa: false, post: false },
];
let qi = +(Q.get('q') ?? 0), Q_ = QUALITY[qi], auto = Q.get('auto') !== '0';
function applyQuality() {
  Q_ = QUALITY[qi];
  const shadowOn = Q_.shadow > 0;
  if (renderer.shadowMap.enabled !== shadowOn || (renderer.shadowMap.type === T.PCFSoftShadowMap) !== Q_.soft) {
    renderer.shadowMap.enabled = shadowOn; renderer.shadowMap.type = Q_.soft ? T.PCFSoftShadowMap : T.PCFShadowMap;
    scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; });
  }
  if (shadowOn && L.sun.shadow.mapSize.x !== Q_.shadow) { L.sun.shadow.mapSize.set(Q_.shadow, Q_.shadow); if (L.sun.shadow.map) { L.sun.shadow.map.dispose(); L.sun.shadow.map = null; } }
  resize();
  $('#qName').textContent = Q_.name + (auto ? ' (자동)' : '');
  document.querySelectorAll('[data-q]').forEach((b) => b.classList.toggle('on', +b.dataset.q === qi && !auto));
}
let W = 1, H = 1, PR = 1;
function resize() {
  W = innerWidth; H = innerHeight; PR = Math.min(2, devicePixelRatio || 1) * Q_.scale;
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  cam.aspect = W / H; cam.fov = W / H < 1.5 ? 34 * 1.6 / (W / H) : 34; cam.updateProjectionMatrix();
  if (Q_.post) buildComposer(Math.round(W * PR), Math.round(H * PR)); else if (comp) { comp.dispose(); comp = null; }
}
addEventListener('resize', resize);

/* ═════════ 장면 모드 ═════════ */
let mode = Q.get('mode') || 'jr';
const MODES = { jr: '줄넘기', walk: '걷기·뛰기', mg: '무궁화(뛰다 멈춤)' };
function setMode(m) {
  mode = m; document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  ropeMesh && (ropeMesh.visible = m === 'jr');
  kids.forEach((c) => { c.pos.copy(c.home); c.dir = 0; });
}

// 옆으로 갈 때도 얼굴이 반쯤 보이게 (동글한 캐릭터는 옆모습이 누운 것처럼 보임). 멀어질 때만 뒷모습
const faceYaw = (d) => { const a = Math.abs(d); return a > 2.5 ? d : Math.sign(d) * Math.min(a, .7); };
/* ═════════ 매 프레임 ═════════ */
let last = performance.now(), t0 = last, frames = 0, fpsAcc = 0, fpsT = last, fps = 0, slowFor = 0;
const hist = [];
const MANUAL = Q.has('manual');
function frame(now) {
  if (!MANUAL) requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
  // 마스코트
  octo.position.y = Math.abs(Math.sin(t * 2 * PI / ROPE.period)) * .05; octo.rotation.z = Math.sin(t * 2.2) * .05;
  crab.position.y = Math.abs(Math.sin(t * 2 * PI / ROPE.period + 1)) * .05; crab.rotation.z = Math.sin(t * 2.6 + 1) * .05;
  if (mode === 'jr') {
    const th = (t / ROPE.period) * 2 * PI; ropeAt(th);
    // 줄이 바닥(θ=π)을 지날 때 점프: 바닥 지나는 시각 기준 ±0.24초 공중
    kids.forEach((c, i) => {
      // 줄이 이 학생 자리(앞뒤 dz)를 바닥 근처에서 지나는 각도 θc = π − asin(dz/r) 에 점프 한가운데를 맞춘다
      const rk = ropeR(c.home.x), thc = PI - Math.asin(Math.max(-1, Math.min(1, (c.home.z - ROPE.a.z) / Math.max(.3, rk))));
      const ph = (((t + c.lag) / ROPE.period - thc / (2 * PI)) % 1 + 1) % 1;   // 0 = 줄이 발밑
      const u = (ph < .5 ? ph : ph - 1) * ROPE.period, air = .25, hmax = .42;
      const x = u / air;   // -1..1 공중
      const h = Math.abs(x) < 1 ? hmax * (1 - x * x) : 0, v = Math.abs(x) < 1 ? -2 * hmax * x / air : 0;
      c.api.group.position.set(c.home.x, h, c.home.z); c.api.group.rotation.y = 0;
      c.m.update(dt, { speed: 0, jumpH: h, jumpV: v });
    });
  } else if (mode === 'walk') {
    kids.forEach((c, i) => {
      // 사람마다 걷다 뛰다 서다
      const seg = Math.floor((t + i * 1.3) / 3.2) % 3, sp = [1.0, 2.9, 0][(seg + i) % 3];
      c.path.w = sp / c.path.r; c.path.a += c.path.w * dt * (i % 2 ? 1 : -1);
      const x = Math.cos(c.path.a) * c.path.r * 1.3, z = Math.sin(c.path.a) * c.path.r * .55 - .3;
      const dx = x - c.pos.x, dz = z - c.pos.z; c.pos.set(x, 0, z);
      if (sp > 0.05) c.dir = Math.atan2(dx, dz);
      c.api.group.position.copy(c.pos); c.api.group.rotation.y = faceYaw(c.dir);
      c.m.update(dt, { speed: sp });
    });
  } else if (mode === 'pose') {   // 제자리 걷기/뛰기: 방향별로 비교 (?sp=속도)
    const sp = +(Q.get('sp') ?? 1.2);
    kids.forEach((c, i) => { c.api.group.position.copy(c.home); c.api.group.rotation.y = (i / Math.max(1, kids.length - 1)) * PI; c.m.update(dt, { speed: sp }); });
  } else {
    const go = (t % 5) < 3.2;   // 3.2초 달리기 → 1.8초 멈춤
    kids.forEach((c, i) => {
      const sp = go ? 2.4 + (i % 4) * .25 : 0;
      c.pos.z -= sp * dt * .45; if (c.pos.z < -3) c.pos.z = 2.2;
      c.api.group.position.set(c.home.x, 0, c.pos.z); c.api.group.rotation.y = PI;
      c.api.setMood(go ? 'idle' : 'wow');
      c.m.update(dt, { speed: sp });
    });
  }
  renderer.info.reset();
  if (Q_.post && comp) comp.render(); else renderer.render(scene, cam);
  // FPS
  frames++;
  if (now - fpsT > 1000) {
    fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; hist.push(fps); if (hist.length > 10) hist.shift();
    const info = renderer.info.render;
    $('#fps').textContent = fps.toFixed(0); $('#fps').className = fps >= 50 ? 'ok' : fps >= 30 ? 'mid' : 'bad';
    $('#calls').textContent = info.calls; $('#tris').textContent = (info.triangles / 1000).toFixed(0) + 'k';
    $('#res').textContent = Math.round(W * PR) + '×' + Math.round(H * PR);
    // 자동: 3초 넘게 45 아래면 한 단계 낮춤
    if (auto && t > 4) { slowFor = fps < 45 ? slowFor + 1 : 0; if (slowFor >= 3 && qi < QUALITY.length - 1) { qi++; slowFor = 0; applyQuality(); } }
  }
}

/* ═════════ 화면 단추 ═════════ */
function gpuName() {
  try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return '?'; }
}
$('#gpu').textContent = gpuName();
document.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => { setKids(+b.dataset.n); document.querySelectorAll('[data-n]').forEach((x) => x.classList.toggle('on', x === b)); }));
document.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { auto = false; qi = +b.dataset.q; applyQuality(); }));
$('#autoBtn').onclick = () => { auto = true; qi = 0; applyQuality(); };
document.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
$('#copy').onclick = () => {
  const avg = hist.length ? hist.reduce((a, b) => a + b, 0) / hist.length : fps;
  const txt = `[3D 시험] 그래픽: ${gpuName()} / 화면 ${innerWidth}×${innerHeight} (배율 ${devicePixelRatio}) / 학생 ${kids.length}명 / 화질 ${Q_.name}${auto ? '(자동)' : ''} / 장면 ${MODES[mode]} / 평균 FPS ${avg.toFixed(0)} / 그리기 ${renderer.info.render.calls}`;
  navigator.clipboard?.writeText(txt).then(() => { $('#copy').textContent = '복사됨!'; setTimeout(() => ($('#copy').textContent = '결과 복사'), 1500); }, () => prompt('아래 글을 복사해 주세요', txt));
};
$('#hide').onclick = () => document.body.classList.toggle('clean');

setKids(+(Q.get('n') || 20));
document.querySelector(`[data-n="${kids.length}"]`)?.classList.add('on');
applyQuality(); setMode(mode);
if (MANUAL) { last = t0 = 0; } else requestAnimationFrame(frame);
let fake = 0;
if (Q.get('cam') === 'close') { cam.position.set(0, 2.6, 7.5); cam.lookAt(0, .6, 0); }
window.STAGE = { optimizeAll: () => kids.forEach((c) => (c.api.opt = optimizeAvatar(T, c.api, { mood: c.mood }))), info: () => ({ ...renderer.info.render }), rope: () => ropePts, step(ms) { fake += ms; frame(fake); }, kids: () => kids, get fps() { return fps; }, setKids, setMode, get q() { return Q_.name; } };
