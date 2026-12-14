// hexrun.js — 땅 없애기: 실시간 액션 서바이벌 3D 무대 (빔 화면) [3D]
// 서버가 20Hz 로 보내는 위치(hexTick)를 1~2틱 늦게 보간해서 부드럽게 그린다. 규칙·메시지: docs/TILE-ACTION-SPEC.md · HEXRUN-PROTOCOL.md
// 타일·조각·캐릭터 굽기는 tile.js 가 내보낸 것을 그대로 쓴다 (사라지는 땅 방식은 그대로).
//
// 화면: 3D 는 창 전체, 글씨 겹(.hx-ov)은 1920×1080 설계 틀(tile.js 와 같은 방식). 글씨 모양은 hexrun.css.
//
// 성능 (tile.js 와 같은 원칙 — 새 셰이더 없음):
//  - 타일은 층마다 InstancedMesh 하나, 사라진 칸은 크기 0. 조각·먼지·그림자는 풀링한 InstancedMesh
//  - 밟힌(번쩍이는) 칸만 매 프레임 다시 쓴다. 그림자 맵은 칸 모양이 바뀔 때 0.25초에 한 번만 다시 굽는다
//  - 느리면 해상도 → 외곽선 순서로 화질을 낮춘다
import * as T from 'three';
import { RoomEnvironment } from '/vendor/RoomEnvironment.js';
import { buildAvatar, clayKit, clayLook } from '../shared/clay.js';
import { stackBoard, hexXY } from '../shared/hex.js';
import { MV } from '../shared/hexmove.js';
import { icon } from './ic.js';
import { TH, CH, GRAV, tileGeo, wedgeGeo, bakeAvatar } from './tile.js';

const DH = 1080;
const DY = 3.0;                 // 층 사이 높이
const DELAY = 2;                // 화면은 서버보다 2틱(100ms) 늦게 그린다 (보간용)
const CS = 1.45;                // 캐릭터를 타일 대비 크게 (빔에서 멀리서도 보이게)
const CHS = CH * CS;
const SHOW_FRAC = .068;          // 화면 높이 대비 캐릭터 키 (카메라가 이보다 멀어지지 않게)
const jumpH = () => clamp(MV.JUMP_V * .28, 1, 2.6);   // 점프 호 높이는 이동 물리(shared/hexmove.js)에서
const PAL = {                   // 분홍 → 파랑 → 주황 → 보라 (맨 위가 첫 색)
  summer: ['#FF9EC6', '#8FB8FF', '#FFB873', '#B79BFF'],
  winter: ['#FFDDEC', '#CBE0FF', '#FFE3C4', '#DCD0FF'],   // 겨울 스킨: 눈빛 도는 연한 캔디색 (층 구분은 그대로)
};
const LAYER_NAME = ['맨 위', '2층', '3층', '4층'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const ease2 = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const nowMs = () => performance.now();
const reducedMotion = () => { try { return !!matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ── 화질 (느리면 낮춤; 이 탭에서 다음 판에도 이어서) ──
const Q = (() => { let lv = 0; try { lv = +sessionStorage.getItem('wr.hex.q') || 0; } catch (e) { } return { lv }; })();
const saveQ = () => { try { sessionStorage.setItem('wr.hex.q', String(Q.lv)); } catch (e) { } };

export async function createHexrun(container, opts = {}) {
  const sfx = opts.sfx || (() => { });
  const bgmFn = opts.bgm || (() => { });
  const srvNow = opts.now || (() => Date.now());
  const high = opts.quality === 'high';
  const root = document.createElement('div'); root.className = 'hx-root'; root.style.visibility = 'hidden';
  const ov = document.createElement('div'); ov.className = 'hx-ov';
  container.appendChild(root);
  try { await Promise.race([document.fonts.load('80px Ssurround'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { }

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  root.appendChild(renderer.domElement); root.appendChild(ov);
  const scene = new T.Scene();
  const look = clayLook(T, renderer, scene, RoomEnvironment);
  const sun = look.sun; sun.position.set(-12, 30, 20); sun.intensity = 2.5; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 100 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  sun.target.position.set(0, 4, 0); scene.add(sun.target);
  const cam = new T.PerspectiveCamera(32, 1920 / DH, .5, 500); scene.add(cam);
  const k = clayKit(T);
  const outlineWas = k.outline.visible;
  const own = [look.env];
  const O = x => { own.push(x); return x; };

  // ── 재질 ──
  const grad3 = O(new T.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat));
  grad3.magFilter = grad3.minFilter = T.NearestFilter; grad3.needsUpdate = true;
  const tileMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad3 }));
  const kartMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: k.grad }));
  const vcBasic = O(new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }));
  const bakeShared = { toon: kartMat, basic: vcBasic, outline: k.outline, cached: k.cached };
  const cloudMat = O(new T.MeshToonMaterial({ color: 0xffffff, gradientMap: k.grad }));
  function cTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = O(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; return t; }
  const blobTex = cTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(70,45,100,.34)'); gr.addColorStop(.6, 'rgba(70,45,100,.18)'); gr.addColorStop(1, 'rgba(60,40,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const blobM = O(new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const blobG = O(new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2));
  // 위층 타일에 가려진 아래층 친구 자리를 알려 주는 고리 (깊이 검사 없이 그린다)
  const ringTex = cTex(64, 64, (g, w) => { g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 6, 0, 6.2832); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(90,60,130,.5)'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 11, 0, 6.2832); g.stroke(); });
  const ringM = O(new T.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: .8, depthWrite: false, depthTest: false }));
  const puffM = O(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92, depthWrite: false }));
  const tmat = (hex) => new T.Color(hex);

  // ── 하늘 아래 구름바다 ──
  {
    const list = [];
    for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, d = rnd(14, 44), y = rnd(-30, -20); for (const [dx, dy, r] of [[0, 0, 1], [1.2, -.2, .75], [-1.2, -.25, .7]]) list.push({ p: [Math.cos(a) * d + dx * 2.6, y + dy * 1.8, Math.sin(a) * d - 6], s: r * rnd(2.8, 4.6) }); }
    const im = new T.InstancedMesh(k.sph(10), cloudMat, list.length); im.frustumCulled = false;
    const m = new T.Matrix4(), sc = new T.Vector3(), q0 = new T.Quaternion(), ps = new T.Vector3();
    list.forEach((it, i) => { ps.set(...it.p); sc.set(it.s, it.s * .62, it.s); m.compose(ps, q0, sc); im.setMatrixAt(i, m); });
    scene.add(im); own.push(im);
  }

  /* ================= 서버가 알려 준 판 정보 ================= */
  const H = { radii: null, roster: [], startAt: 0, durMs: 90000, tickMs: 50, stepMs: 800, fallMs: 520, start: 0, alive: 0, running: false, paused: false, pausedAt: 0, over: null };

  /* ================= 판 (층별 InstancedMesh) ================= */
  let sb = null, L = 0, ims = [], layerCol = [], cellX = [], cellZ = [], cellY = [], winter = false, boardKey = '';
  const V = { tl: [], t1: new Map(), stepped: new Set(), bump: new Map(), gAt: new Map(), fade: new Map(), cracked: new Set() };   // gAt: 사라진 시각 · fade: 드러나는 아래층 칸 · cracked: 떨림 소리 낸 칸   // 지금 화면에 보이는 칸 상태: 0 멀쩡 · 1 밟힘 · 2 사라짐
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1), _c = new T.Color();
  const WHITE = new T.Color(1.55, 1.55, 1.58), SKY = new T.Color('#52E0FF');
  const layerOfCell = id => sb.cells[id].layer;
  const Y = l => (L - 1 - clamp(l, 0, L - 1)) * DY;   // 층 l 의 바닥 높이
  const wantWinter = () => { try { return !!window.Season?.state?.().winter; } catch (e) { return false; } };
  let shadowDirty = true;
  const sunk = [];   // 아무도 없는 위층: 아래로 가라앉아 사라진다 (층 번호 → 시작 시각)
  function buildBoard(radii) {
    const key = radii.join(',') + (winter ? 'w' : '');
    if (sb && boardKey === key) return;
    const keep = sb && sb.n === stackBoard(radii).n ? V.tl.slice() : null;
    ims.forEach(im => { im.removeFromParent(); im.dispose(); });
    sb = stackBoard(radii); L = sb.L; boardKey = key; ims = []; sunk.length = 0; V.gAt.clear(); V.fade.clear(); V.cracked.clear(); V.t1.clear(); V.stepped.clear(); V.bump.clear();
    const pal = PAL[winter ? 'winter' : 'summer'];
    layerCol = Array.from({ length: L }, (_, l) => tmat(pal[Math.min(l, 3)]));
    cellX = []; cellZ = []; cellY = [];
    for (const c of sb.cells) { const p = hexXY(c.q, c.r, 1); cellX[c.id] = p.x; cellZ[c.id] = p.y; cellY[c.id] = Y(c.layer); }
    for (let l = 0; l < L; l++) {
      const n = sb.layers[l].n, im = new T.InstancedMesh(tileGeo(), tileMat, n);
      im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
      for (let i = 0; i < n; i++) im.setColorAt(i, layerCol[l]);
      scene.add(im); ims.push(im);
    }
    V.tl = keep || new Array(sb.n).fill(0);
    if (keep) for (let id = 0; id < sb.n; id++) if (V.tl[id] === 1) { V.stepped.add(id); V.t1.set(id, nowMs() - 200); }
    const R = radii[0] * 1.8 + 3; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.set(0, (L - 1) * DY * .5, 0);
    refreshAllCells();
  }
  // 칸 하나의 모양(위치·크기·떨림)과 색을 인스턴스에 쓴다
  function writeCell(id, tnow = 0) {
    const c = sb.cells[id], im = ims[c.layer], i = c.lid, st = V.tl[id];
    let sc = st === 2 ? 0 : 1, x = cellX[id], y = cellY[id] - TH / 2, z = cellZ[id], rx = 0, rz = 0;
    let age = 0;
    if (st === 1) {
      age = tnow - (V.t1.get(id) ?? tnow);
      y -= .07;   // 밟으면 살짝 가라앉음
      const late = (age - H.stepMs * .5) / (H.stepMs * .5);
      if (late > 0) { const amp = clamp(.3 + late, .3, 1.4), w = tnow * .062 + id; x += Math.sin(w * 9.1) * .05 * amp; z += Math.cos(w * 7.3) * .05 * amp; y += Math.sin(w * 11.7) * .035 * amp; rz = Math.sin(w * 8.2) * .055 * amp; rx = Math.cos(w * 6.4) * .055 * amp; }
    }
    const bp = V.bump.get(id);
    if (bp && sc) { const p = (tnow - bp.t0) / 380; if (p < 1) y -= Math.sin(p * Math.PI) * .2; }
    _p.set(x, y, z); _e.set(rx, 0, rz); _q.setFromEuler(_e); _s.set(sc, sc, sc); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
    if (st === 1) {   // 하늘색으로 번쩍 → 점점 빠르게 깜빡
      const f = .5 + .5 * Math.sin(age * (.012 + age / Math.max(300, H.stepMs) * .016));
      const a = clamp(.72 + .2 * f + age / Math.max(300, H.stepMs) * .08, 0, .98);
      _c.copy(layerCol[c.layer]).lerp(SKY, a);
      if (age < 160) _c.lerp(WHITE, (1 - age / 160) * .6);
    } else _c.copy(layerCol[c.layer]);
    if (c.layer > 0 && st !== 1) _c.multiplyScalar(darkOf(c, tnow));
    im.setColorAt(i, _c);
  }
  // 위층에 덮여 있는 아래층은 어둡게, 위층 칸이 사라지면 0.7초에 걸쳐 밝아진다
  function darkOf(c, tnow) {
    if (sunk[c.layer - 1]) return 1;
    const ab = sb.at(c.layer - 1, c.q, c.r);
    if (ab < 0) return 1;
    if (V.tl[ab] !== 2) return .8;
    const f = V.fade.get(c.id);
    return f ? .8 + .2 * clamp((tnow - f) / 700, 0, 1) : 1;
  }
  function flushIms() { ims.forEach(im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }); }
  function refreshAllCells() { const t = nowMs(); for (let id = 0; id < sb.n; id++) writeCell(id, t); flushIms(); shadowDirty = true; }
  // 번쩍이는·튀는 칸만 매 프레임 다시 쓴다
  function tickCells(tnow) {
    if (!V.stepped.size && !V.bump.size && !V.fade.size) return;
    const touched = new Set();
    V.stepped.forEach(id => { writeCell(id, tnow); touched.add(layerOfCell(id)); if (!V.cracked.has(id) && tnow - (V.t1.get(id) ?? tnow) > H.stepMs * .5) { V.cracked.add(id); sf('crack', 90); } });
    V.fade.forEach((t0, id) => { writeCell(id, tnow); touched.add(layerOfCell(id)); if (tnow - t0 > 720) V.fade.delete(id); });
    V.bump.forEach((b, id) => { if (tnow - b.t0 > 400) V.bump.delete(id); if (V.tl[id] !== 1) writeCell(id, tnow); touched.add(layerOfCell(id)); });
    touched.forEach(l => { ims[l].instanceMatrix.needsUpdate = true; ims[l].instanceColor.needsUpdate = true; });
  }
  function setCell(id, st) {
    if (id < 0 || id >= V.tl.length || V.tl[id] === st) return;
    V.tl[id] = st;
    if (st === 1) { V.stepped.add(id); V.t1.set(id, nowMs()); V.bump.set(id, { t0: nowMs() }); } else { V.stepped.delete(id); V.t1.delete(id); V.bump.delete(id); V.cracked.delete(id); }
    writeCell(id, nowMs()); const im = ims[layerOfCell(id)]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; shadowDirty = true;
    if (st === 1 && burst++ < 8) puff(cellX[id], cellY[id] + .1, cellZ[id], rnd(.07, .11), rnd(-1.2, 1.2), rnd(1, 2.2), rnd(-1.2, 1.2), rnd(.35, .6), SPARK[id % 4], 6, .4);
  }
  const tlArr = s => Array.from(String(s || ''), ch => ch === '1' ? 1 : ch === '2' ? 2 : 0);
  function setAllCells(tl) {
    const arr = tlArr(tl); if (!sb || arr.length !== sb.n) return;
    V.tl = arr; V.t1.clear(); V.stepped.clear(); V.bump.clear(); V.fade.clear(); V.cracked.clear();
    for (let id = 0; id < arr.length; id++) if (arr[id] === 1) { V.stepped.add(id); V.t1.set(id, nowMs() - 250); }
    refreshAllCells();
  }

  /* ================= 조각 · 먼지 (풀링한 InstancedMesh) ================= */
  const CHUNK_MAX = 1000, PUFF_MAX = 520;
  const chunkIM = new T.InstancedMesh(wedgeGeo(), tileMat, CHUNK_MAX); chunkIM.frustumCulled = false; scene.add(chunkIM);
  const chunks = Array.from({ length: CHUNK_MAX }, () => ({ life: 0, max: 1, p: new T.Vector3(), v: new T.Vector3(), base: 0, ax: new T.Vector3(0, 1, 0), w: 0, ang: 0 }));
  const puffIM = new T.InstancedMesh(k.sph(8), puffM, PUFF_MAX); puffIM.frustumCulled = false; scene.add(puffIM);
  const puffs = Array.from({ length: PUFF_MAX }, () => ({ life: 0, max: 1, s: 1, p: new T.Vector3(), v: new T.Vector3(), g: 0, grow: 1 }));
  chunkIM.count = 0; puffIM.count = 0;
  let chunkHead = 0, puffHead = 0, chunkDirty = false, puffDirty = false, chunkDraw = false;
  const ZERO = (() => { const o = new T.Object3D(); o.scale.setScalar(0); o.updateMatrix(); return o.matrix.clone(); })();
  for (let i = 0; i < CHUNK_MAX; i++) { chunkIM.setMatrixAt(i, ZERO); chunkIM.setColorAt(i, WHITE); }
  for (let i = 0; i < PUFF_MAX; i++) { puffIM.setMatrixAt(i, ZERO); puffIM.setColorAt(i, WHITE); }
  const DUST = ['#ffffff', '#f4ecff', '#ffe9f2'].map(c => new T.Color(c));
  const SPARK = ['#fff6c8', '#ffffff', '#ffd1e6', '#c9f1ff'].map(c => new T.Color(c));
  function puff(x, y, z, s, vx, vy, vz, life, c, g = 0, grow = 1.5) {
    const i = puffHead; puffHead = (puffHead + 1) % PUFF_MAX; const q = puffs[i];
    q.p.set(x, y, z); q.v.set(vx, vy, vz); q.s = s; q.life = q.max = life; q.g = g; q.grow = grow; puffIM.setColorAt(i, c || DUST[0]); puffIM.instanceColor.needsUpdate = true;
  }
  let burst = 0;   // 한 틱에 칸이 많이 부서지면 먼지는 줄인다
  function spawnChunks(id) {   // 한 칸이 6조각으로 갈라져 떨어진다
    const col = layerCol[layerOfCell(id)], x = cellX[id], y = cellY[id] - TH / 2, z = cellZ[id];
    for (let j = 0; j < 6; j++) {
      const i = chunkHead; chunkHead = (chunkHead + 1) % CHUNK_MAX; const c = chunks[i];
      const mid = Math.PI / 2 + Math.PI / 6 + j * Math.PI / 3 + rnd(-.25, .25), sp = rnd(.8, 2.4);
      c.p.set(x, y, z); c.v.set(Math.cos(mid) * sp, rnd(.5, 3.2), Math.sin(mid) * sp);
      c.base = -j * Math.PI / 3; c.ax.set(rnd(-1, 1), rnd(-.3, .3), rnd(-1, 1)).normalize(); c.w = rnd(3, 9) * (Math.random() < .5 ? -1 : 1); c.ang = 0;
      c.life = c.max = rnd(.95, 1.35); chunkIM.setColorAt(i, _c.copy(col).multiplyScalar(rnd(.9, 1.04)));
    }
    chunkIM.instanceColor.needsUpdate = true;
    if (burst < 6) for (let j = 0; j < 2; j++) puff(x, y + .25, z, rnd(.06, .1), rnd(-2.2, 2.2), rnd(1.4, 3.4), rnd(-2.2, 2.2), rnd(.45, .8), SPARK[j % 4], 7, .4);
    const np = burst++ < 6 ? 3 : 1;
    for (let j = 0; j < np; j++) { const a = Math.random() * 6.28; puff(x + Math.cos(a) * .5, y + .1, z + Math.sin(a) * .5, rnd(.22, .4), Math.cos(a) * rnd(.6, 1.8), rnd(.4, 1.6), Math.sin(a) * rnd(.6, 1.8), rnd(.5, .9), winter ? SPARK[(j + 1) % 4] : DUST[j % 3], 0, 1.7); }
  }
  const _qa = new T.Quaternion(), _qb = new T.Quaternion(), _yv = new T.Vector3(0, 1, 0), _sv = new T.Vector3();
  function tickParts(dt) {
    let any = false, hi = 0;
    for (let i = 0; i < CHUNK_MAX; i++) {
      const c = chunks[i]; if (c.life <= 0) continue; any = true; hi = i + 1;
      c.life -= dt; c.v.y -= GRAV * dt; c.p.addScaledVector(c.v, dt); c.ang += c.w * dt;
      const a = Math.max(0, c.life / c.max), sc = c.life > 0 ? Math.min(1, a * 3) : 0;
      _qa.setFromAxisAngle(_yv, c.base); _qb.setFromAxisAngle(c.ax, c.ang); _qb.multiply(_qa);
      _sv.setScalar(sc); _m.compose(c.p, _qb, _sv); chunkIM.setMatrixAt(i, _m);
    }
    if (any || chunkDirty) { chunkIM.instanceMatrix.needsUpdate = true; chunkDirty = any; }
    chunkIM.count = chunkDraw ? CHUNK_MAX : hi;
    any = false; hi = 0;
    for (let i = 0; i < PUFF_MAX; i++) {
      const q = puffs[i]; if (q.life <= 0) continue; any = true; hi = i + 1;
      q.life -= dt; q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - dt * 2.2); q.v.y -= q.g * dt;
      const a = Math.max(0, q.life / q.max); _sv.setScalar(q.life > 0 ? q.s * (1 + (1 - a) * q.grow * .4) * Math.min(1, a * 3.5) : 0);
      _m.compose(q.p, _qa.identity(), _sv); puffIM.setMatrixAt(i, _m);
    }
    if (any || puffDirty) { puffIM.instanceMatrix.needsUpdate = true; puffDirty = any; }
    puffIM.count = chunkDraw ? PUFF_MAX : hi;
  }
  function dustRing(x, y, z, n = 9, s = 1) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * .5, sp = rnd(1.2, 2.6) * s; puff(x + Math.cos(a) * .4, y + .08, z + Math.sin(a) * .4, rnd(.2, .34) * s, Math.cos(a) * sp, rnd(.3, 1), Math.sin(a) * sp, rnd(.45, .75), DUST[i % 3], 0, 1.6); }
  }

  /* ================= 그림자 · 위치 고리 ================= */
  let blobIM = null, ringIM = null;
  function ensureBlobs(n) {
    if (blobIM && blobIM.userData.cap >= n) return;
    const cap = Math.max(16, Math.ceil(n * 1.5));
    if (blobIM) { blobIM.removeFromParent(); blobIM.dispose(); }
    if (ringIM) { ringIM.removeFromParent(); ringIM.dispose(); }
    blobIM = new T.InstancedMesh(blobG, blobM, cap); blobIM.userData.cap = cap; blobIM.count = 0; blobIM.frustumCulled = false; blobIM.renderOrder = 1; scene.add(blobIM);
    ringIM = new T.InstancedMesh(blobG, ringM, cap); ringIM.count = 0; ringIM.frustumCulled = false; ringIM.renderOrder = 5; scene.add(ringIM);
    for (let i = 0; i < cap; i++) ringIM.setColorAt(i, WHITE);
  }
  ensureBlobs(16);

  /* ================= 캐릭터 ================= */
  const chars = new Map();   // pid → c
  let order = 0;
  function buildChar(d) {
    const av = buildAvatar(T, d.avatar || {});
    av.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const rootG = new T.Group(), holder = new T.Group(); rootG.add(holder); holder.add(av.group); scene.add(rootG);
    av.group.scale.setScalar(CHS);
    try { bakeAvatar(av, bakeShared); } catch (e) { console.warn('[hexrun] bake', e); }
    const c = {
      pid: d.pid, data: d, idx: order++, i: -1, av, root: rootG, holder, vis: false, ph: Math.random() * 6, mood: 'idle', moodUntil: 0,
      x: 0, y: 0, z: 0, hop: 0, ground: 0, layer: 0, mode: 0, rmode: 0, prog: 0, sq: 0, yaw: 0, spin: 0, gscale: 1, sy: 1, speed: 0, dx: 0, dz: 1,
      protect: false, outAnim: null, dead: false, olOn: true, tagW: null, dy: 0, inited: false,
    };
    c.topY = (av.height || 1.4) * CHS + .25;
    c.avOl = []; av.group.traverse(o => { if (o.userData.ol) c.avOl.push(o); });
    rootG.visible = false;
    c.anchor = document.createElement('div'); c.anchor.className = 'hx-a'; c.anchor.style.display = 'none';
    c.tag = document.createElement('div'); c.tag.className = 'hx-tag';
    c.tag.innerHTML = '<span></span>'; c.anchor.appendChild(c.tag); ov.appendChild(c.anchor);
    chars.set(d.pid, c); updTag(c); ensureBlobs(chars.size);
    return c;
  }
  function updTag(c) {
    const sp = c.tag.querySelector('span'), nm = c.data.name || '';
    if (sp.textContent !== nm) { sp.textContent = nm; c.tagW = null; }
    c.tag.classList.toggle('off', c.data.online === false);
    c.tag.classList.toggle('out', !!(c.data.out || c.dead));
  }
  function removeChar(c) { try { c.av.dispose(); } catch (e) { } c.root.removeFromParent(); c.anchor.remove(); chars.delete(c.pid); }
  function setMood(c, m, ms = 0) { if (c.mood !== m) { c.mood = m; try { c.av.setMood(m); } catch (e) { } } c.moodUntil = ms ? nowMs() + ms : 0; }
  function showChar(c, on) { c.vis = on; c.root.visible = on; c.anchor.style.display = on ? '' : 'none'; if (!on) c._t = null; }
  const nameOf = c => c?.data?.name || '친구';
  const byIdx = i => { const pid = H.roster[i]; return pid ? chars.get(pid) : null; };
  const aliveChars = () => { const a = []; chars.forEach(c => { if (c.vis && !c.outAnim && !c.dead) a.push(c); }); return a; };

  /* ================= 시간표 (실제 시계 기준) ================= */
  const tweens = [], sched = [];
  function tween(delay, dur, upd, end) { const tw = { t0: nowMs() + delay * 1000, dur: dur * 1000, upd, end }; tweens.push(tw); return tw; }
  function at(ms, f) { const s = { t: nowMs() + ms, f }; sched.push(s); return s; }
  function stepTimeline(tnow) {
    for (let i = sched.length - 1; i >= 0; i--) { const s = sched[i]; if (tnow >= s.t) { sched.splice(i, 1); try { s.f(); } catch (e) { console.error('[hexrun.at]', e); } } }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i]; if (tnow < w.t0) continue;
      const p = clamp((tnow - w.t0) / w.dur, 0, 1);
      try { w.upd(p); } catch (e) { console.error('[hexrun.tween]', e); }
      if (p >= 1) { tweens.splice(tweens.indexOf(w), 1); try { w.end && w.end(); } catch (e) { console.error('[hexrun.end]', e); } }
    }
  }
  function cancelAll() { sched.length = 0; tweens.length = 0; }
  const lastSfx = {};
  function sf(name, gap = 140, o) { gap = Math.max(80, gap); const t = nowMs(); if (t - (lastSfx[name] || 0) < gap) return; lastSfx[name] = t; try { sfx(name, o); } catch (e) { } }

  /* ================= 서버 소식 (틱 기록 → 보간) ================= */
  let hist = [], pending = [], latestK = 0, rt = 0, haveTick = false;
  const rowsOf = pl => { const rows = []; for (const r of pl || []) rows[r[0]] = r; return rows; };
  function setRoster(roster) {
    H.roster = roster || [];
    chars.forEach(c => { c.i = H.roster.indexOf(c.pid); });
  }
  // 서버 hexState(countdown · hello) 를 받아 판·친구 자리를 맞춘다
  function applyHex(hx) {
    if (!hx) return;
    if (hx.radii) H.radii = hx.radii;
    for (const kk of ['startAt', 'durMs', 'tickMs', 'stepMs', 'fallMs', 'start', 'alive', 'over']) if (hx[kk] !== undefined) H[kk] = hx[kk];
    if (hx.roster) setRoster(hx.roster);
    if (!H.start) H.start = H.roster.length;
    if (H.radii) {
      winter = wantWinter(); buildBoard(H.radii);
      if (hx.tl) setAllCells(hx.tl);
    }
  }
  function placeFromRows(rows, { instant = true } = {}) {
    chars.forEach(c => {
      const r = c.i >= 0 ? rows[c.i] : null;
      if (!r) { if (!c.protect && !c.outAnim) { showChar(c, false); } return; }
      const mode = r[4];
      c.layer = r[3]; c.mode = c.rmode = mode; c.prog = r[5]; c.dead = mode === 3; c.outAnim = null;
      c.x = r[1] / 100; c.z = r[2] / 100; c.ground = Y(c.layer); c.y = c.ground; c.hop = 0; c.sq = 0; c.gscale = 1; c.spin = 0; c.sy = 1; c.inited = true;
      c.av.walk = 0; c.av.air = 0; setMood(c, 'idle');
      showChar(c, mode !== 3 && !c.protect ? true : c.vis);
      if (mode === 3) showChar(c, false);
      updTag(c);
    });
  }
  function ingestTick(m) {
    if (!sb || !m || !Array.isArray(m.p)) return;
    const rows = rowsOf(m.p);
    if (hist.length && m.k <= hist[hist.length - 1].k) return;   // 중복·옛 소식
    hist.push({ k: m.k, rows }); if (hist.length > 48) hist.shift();
    latestK = m.k;
    if (!haveTick) { haveTick = true; rt = Math.max(hist[0].k, m.k - DELAY); }
    if (m.alive != null) H.alive = m.alive;
    if ((m.s && m.s.length) || (m.g && m.g.length) || (m.ev && m.ev.length)) pending.push({ k: m.k, s: m.s || [], g: m.g || [], ev: m.ev || [] });
  }
  // 칸이 사라진 자리 아래(같은 자리 + 이웃)의 칸을 밝아지게
  function revealBelow(id) {
    const c = sb.cells[id]; if (c.layer >= L - 1) return;
    const b = sb.at(c.layer + 1, c.q, c.r); if (b < 0) return;
    const t = nowMs(), list = [b, ...sb.nbr[b]];
    for (const j of list) { V.fade.set(j, t); }
  }
  // 화면 시각(rt)이 소식의 틱에 닿으면 칸·소리·말풍선 연출
  function playPending() {
    while (pending.length && pending[0].k <= rt) {
      const p = pending.shift(); burst = 0;
      for (const id of p.s) setCell(id, 1);
      if (p.g.length) {
        for (const id of p.g) {
          if (V.tl[id] === 2) continue;
          spawnChunks(id); V.tl[id] = 2; V.stepped.delete(id); V.t1.delete(id); V.bump.delete(id); V.cracked.delete(id); writeCell(id, nowMs());
          revealBelow(id);
        }
        flushIms(); shadowDirty = true;
        if (p.g.length > 6) camShake = Math.max(camShake, .12);
      }
      for (const e of p.ev) {
        const c = byIdx(e[1]);
        if (e[0] === 1 && c) { if (aliveN() <= 14) sticker(c, 'aah', '으아~!', 1100); sf('wrong', 500, { vol: .5 }); }
        else if (e[0] === 2) { sf('land', 120); }
        else if (e[0] === 3 && c) {
          sf('out', 250); c.dead = true; updTag(c);
          if (aliveN() <= 10) sticker(c, 'bye', '탈락!', 1500);
          if (aliveN() <= 6 || !H.over) bgmCheck();
          sideKey = ''; hudKey = '';
        }
      }
    }
  }
  const aliveN = () => { let n = 0; chars.forEach(c => { if (c.i >= 0 && !c.dead) n++; }); return n; };
  function bgmCheck() { const a = aliveN(); if (a <= 3 || (H.start >= 6 && a <= H.start * .25)) bgmFn('climax'); }
  // 모두 아래층으로 내려가서 비어 버린 위층은 아래로 가라앉아 사라진다 (남은 친구가 위층 타일에 가리지 않게)
  function checkSink(instant) {
    if (!sb || !running) return;
    let m = L;
    chars.forEach(c => { if (c.i >= 0 && !c.dead && !c.outAnim && c.vis) m = Math.min(m, c.layer); });
    for (let l = 0; l < Math.min(m, L - 1); l++) {
      if (sunk[l]) continue;
      sunk[l] = instant ? nowMs() - 5000 : nowMs();
      if (!instant) { banner(`${icon('stack-2')}${l === 0 && L > 1 ? '맨 위' : (l + 1) + '층'}이 모두 사라졌어요!`); sf('rankup', 400); camShake = Math.max(camShake, .15); }
    }
  }
  function stepSink(tnow) {
    for (let l = 0; l < L; l++) {
      if (!sunk[l] || !ims[l] || !ims[l].visible) continue;
      const p = (tnow - sunk[l]) / 1300;
      if (p >= 1) { ims[l].visible = false; ims[l].position.y = 0; shadowDirty = true; continue; }
      ims[l].position.y = -p * p * 30; shadowDirty = true;
    }
  }
  const layerLeft = () => { const a = new Array(L).fill(0); for (let id = 0; id < V.tl.length; id++) if (V.tl[id] !== 2) a[layerOfCell(id)]++; return a; };

  // 한 친구의 지금 모습: 기록에서 rt 앞뒤 두 틱을 찾아 섞는다
  function sampleChar(c, dt) {
    if (c.i < 0 || !hist.length) return;
    let b = hist.length - 1;
    while (b > 0 && hist[b - 1].k >= rt) b--;
    let a = Math.max(0, b - 1);
    if (hist[b].k < rt) a = b;   // 가장 최근 소식보다 앞서가지 않는다
    const A = hist[a], B = hist[b];
    const f = A === B ? 0 : clamp((rt - A.k) / Math.max(1, B.k - A.k), 0, 1);
    let ra = A.rows[c.i] || B.rows[c.i], rb = B.rows[c.i] || ra;
    if (!ra) return;
    const fx = ra[4] === 2 && rb[4] !== 2 ? (f >= .5 ? 1 : 0) : f;   // 착지로 칸에 붙을 땐 순간 이동
    const x = lerp(ra[1], rb[1], fx) / 100, z = lerp(ra[2], rb[2], fx) / 100;
    const mode = f < .999 ? ra[4] : rb[4], layer = f < .999 ? ra[3] : rb[3];
    const vx = lerp(ra[6], rb[6], f) / 100, vz = lerp(ra[7], rb[7], f) / 100;
    c.x = x; c.z = z; c.layer = layer;
    if (mode !== c.rmode) onModeChange(c, c.rmode, mode);
    c.rmode = mode;
    // 높이 · 점프 호 · 추락
    let h = Y(layer), hop = 0, prog = 0;
    if (mode === 2) {
      prog = lerp(ra[5], rb[4] === 2 ? rb[5] : 100, f) / 100;
      h = lerp(Y(layer), layer + 1 < L ? Y(layer + 1) : Y(layer) - DY, prog * prog);
    } else if (mode === 1) {
      prog = lerp(ra[5], rb[4] === 1 ? rb[5] : 100, f) / 100;
      hop = 4 * jumpH() * prog * (1 - prog);
    }
    c.prog = prog;
    if (!c.inited) { c.y = h; c.inited = true; }
    const d = h - c.y;
    if (d < -.4) c.y += Math.max(d, -24 * dt); else c.y = h;   // 여러 층을 한꺼번에 떨어졌을 때만 부드럽게 따라감
    c.hop = hop; c.ground = mode === 2 ? (layer + 1 < L ? Y(layer + 1) : Y(layer) - DY) : Y(layer);
    const sp = Math.hypot(vx, vz);
    c.speed = sp;
    if (sp > .3) { c.dx = vx / sp; c.dz = vz / sp; }
    if (mode === 2) { c.spin = prog * 6.5; c.gscale = 1 - .3 * prog; c.sy = 1 + .1 * prog; }
    else { c.spin = 0; c.gscale = 1; }
  }
  function onModeChange(c, from, to) {
    if (to === 1) { c.sq = -.5; c.av.bounce?.(.1); if (nearCam(c, 8)) sf('jump', 90, { vol: .6 }); }   // 이륙: 쭉 늘어남
    else if (from === 1 && to === 0) { c.sq = .55; c.av.bounce?.(.2); if (c.layer < L) dustRing(c.x, Y(c.layer) + .02, c.z, 6, .6); }   // 점프 착지: 납작
    else if (to === 2) { setMood(c, 'wow'); sf('fall', 90); }
    else if (from === 2 && to === 0) {
      c.sq = .9; c.av.bounce?.(.5); setMood(c, 'sad', 1000);
      dustRing(c.x, Y(c.layer) + .02, c.z, 10, 1.1); camShake = Math.max(camShake, .08);
      c.tag.classList.remove('lnd'); void c.tag.offsetWidth; c.tag.classList.add('lnd');
    } else if (to === 3) startOut(c);
  }
  // 카메라 과녁에 가까운 순서로 n 명 안인가 (소리를 가까운 친구만 내려고)
  function nearCam(c, n) {
    let k0 = 0; const dd = Math.hypot(c.x - camS.look.x, c.z - camS.look.z);
    chars.forEach(o => { if (o !== c && o.vis && !o.outAnim && Math.hypot(o.x - camS.look.x, o.z - camS.look.z) < dd) k0++; });
    return k0 < n;
  }
  function startOut(c) {
    if (c.outAnim) return;
    const t0 = nowMs();
    if (t0 > slowCool && !reducedMotion() && aliveN() > 0 && aliveN() <= 8) { slowUntil = t0 + 600; slowCool = t0 + 2600; }   // 마지막 몇 명 남았을 때 탈락 순간 짧은 슬로모션 (여럿이 한꺼번에 떨어져도 한 번만, 너무 자주 걸리지 않게)
    c.dead = true; updTag(c);
    c.outAnim = { t: 0, y0: c.y + c.hop, v0: from2(c) };
    setMood(c, 'wow');
  }
  const from2 = c => 2 * DY / (H.fallMs / 1000);   // 추락이 끝나는 순간의 아래 방향 속도
  function stepOut(c, sdt) {
    c.outAnim.t += sdt; const t = c.outAnim.t;
    c.y = c.outAnim.y0 - c.outAnim.v0 * t - .5 * GRAV * t * t; c.hop = 0;
    c.spin = 6.5 + t * 6; c.gscale = Math.max(0, 1 - t * .5);
    if (t > 1.5 || c.y < -40) { c.outAnim = null; showChar(c, false); sideKey = ''; }
  }

  /* ================= 화면 틀 · 카메라 ================= */
  let DW = 1920, fs = 1, VW = 1920, VH = DH, OX = 0, OY = 0;
  function band() {
    const b = { x: 0, y: 0, w: DW, h: DH };
    b.y -= OY; b.h += OY; b.h += OY * .85; b.x -= OX; b.w += OX;
    return b;
  }
  const camS = { pos: new T.Vector3(0, 30, 34), look: new T.Vector3(0, 3, 0), band: band(), fov: 32 };
  function applyCam() {
    const b = camS.band; cam.fov = camS.fov; cam.aspect = b.w / b.h;
    cam.setViewOffset(b.w, b.h, -(b.x + OX), -(b.y + OY), VW, VH); cam.updateProjectionMatrix();
    cam.position.copy(camS.pos);
    if (camShake > .001) cam.position.add(_sv.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(camShake));
    cam.lookAt(camS.look);
  }
  let camShake = 0, camK = 1.6, goalCache = null, goalAt = 0, camSnap = true;
  const _f = new T.Vector3(), _r = new T.Vector3(), _u = new T.Vector3(), _v = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const dirOf = (az, el) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  // 점들이 화면 칸(band)에 다 들어오는 카메라 (방향 dir 고정, 거리·과녁만 찾음)
  function fit(points, dir, b, fov = 32, mx = .9, my = .84, minD = 12, maxD = 120) {
    const aspect = b.w / b.h, tv = Math.tan(fov / 2 * Math.PI / 180), th = tv * aspect;
    const bb = new T.Box3().setFromPoints(points), t = bb.getCenter(new T.Vector3());
    let D = Math.max(minD, bb.getSize(_v).length() * 1.1);
    _f.copy(dir).negate().normalize(); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f).normalize();
    for (let it = 0; it < 12; it++) {
      const c = t.clone().addScaledVector(dir, D);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of points) { _v.subVectors(p, c); const z = Math.max(.5, _v.dot(_f)); const x = _v.dot(_r) / (z * th), y = _v.dot(_u) / (z * tv); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = Math.max((x1 - x0) / 2 / mx, (y1 - y0) / 2 / my);
      t.addScaledVector(_r, cx * D * th).addScaledVector(_u, cy * D * tv);
      D = clamp(D * Math.pow(s, it < 6 ? .8 : 1), minD, maxD);
    }
    return { pos: t.clone().addScaledVector(dir, D), look: t, band: { ...b }, fov };
  }
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const AZ = .2, EL = .86;   // 약 49° 내려다보기
  // 카메라: 사람들이 모여 있는 곳(가장 북적이는 자리)을 크게 잡는다. 캐릭터 키가 화면의 SHOW_FRAC 아래로 작아지지 않게 거리를 제한하고,
  // 인원이 줄면 남은 친구들이 모두 들어오는 만큼 더 다가간다. 자리는 자꾸 바뀌지 않게 이전 자리를 우선한다.
  let focusPid = null;
  function goal() {
    const b = band(), pts = [], list = aliveChars();
    const crowd = list.length;
    const hC = (list[0]?.topY || 2.2) * Math.cos(EL);   // 화면에 보이는 캐릭터 키(월드 단위, 대략)
    const dCap = clamp(hC / (SHOW_FRAC * 2 * Math.tan(16 * Math.PI / 180)), 18, 60);
    let use = list, maxD = 120;
    if (crowd > 5) {
      const RC = 14, dens = c => { let n = 0; for (const o of list) if (Math.hypot(o.x - c.x, o.z - c.z) < RC) n++; return n; };
      let best = null, bs = -1; for (const c of list) { const d = dens(c); if (d > bs) { bs = d; best = c; } }
      const cur = focusPid && list.find(c => c.pid === focusPid);
      if (!cur || dens(cur) < bs * .75) focusPid = best.pid;
      const f = list.find(c => c.pid === focusPid) || best;
      use = list.filter(o => Math.hypot(o.x - f.x, o.z - f.z) < RC + 2); maxD = dCap;
    } else focusPid = null;
    const mg = use.length > 12 ? 2.6 : use.length > 4 ? 3.4 : 4.6;
    for (const c of use) {
      const g = c.mode === 2 ? c.ground : Y(c.layer);
      pts.push(V3(c.x - mg, g - .3, c.z - mg * .8), V3(c.x + mg, g - .3, c.z - mg * .8), V3(c.x - mg, g - .3, c.z + mg * .8), V3(c.x + mg, g - .3, c.z + mg * .8), V3(c.x, g + c.topY + 1.2, c.z));   // 머리 위 이름표까지
    }
    if (!pts.length) {   // 친구가 아직 없을 때: 맨 위층 가운데
      const top = Y(0); pts.push(V3(-9, top - 1, -8), V3(9, top - 1, -8), V3(-9, top - 1, 8), V3(9, top - 1, 8), V3(0, top + 4, 0));
    }
    const g = fit(pts, dirOf(AZ, EL), b, 32, .9, .84, Math.max(13, dCap * .7), maxD);
    return g;
  }
  function updCam(dt) {
    camShake = reducedMotion() ? 0 : camShake * Math.pow(.02, dt);
    const t = nowMs();
    if (!goalCache || t - goalAt > 160) { goalCache = goal(); goalAt = t; }
    const g = goalCache;
    if (camSnap) { camS.pos.copy(g.pos); camS.look.copy(g.look); camS.fov = g.fov; Object.assign(camS.band, g.band); camSnap = false; }
    else {
      const a = 1 - Math.exp(-dt * camK);
      camS.pos.lerp(g.pos, a); camS.look.lerp(g.look, a); camS.fov += (g.fov - camS.fov) * a;
      for (const kk of ['x', 'y', 'w', 'h']) camS.band[kk] += (g.band[kk] - camS.band[kk]) * a;
    }
    applyCam();
  }

  /* ================= 화면 위 글씨 (HUD) ================= */
  const hudEl = document.createElement('div'); hudEl.className = 'hx-hud'; ov.appendChild(hudEl);
  hudEl.innerHTML = `
    <div class="hx-chips">
      <div class="hx-chip al">${icon('users')}<small>살아 있어요</small><b id="hxAl">0</b><i id="hxSt">/ 0명</i></div>
      <div class="hx-chip tm" id="hxTmChip">${icon('clock')}<small>남은 시간</small><b id="hxTm">0:00</b></div>
    </div>`;
  const layersEl = document.createElement('div'); layersEl.className = 'hx-layers'; ov.appendChild(layersEl);
  const sideEl = document.createElement('div'); sideEl.className = 'hx-side off'; ov.appendChild(sideEl);
  const toastEl = document.createElement('div'); toastEl.className = 'hx-toasts'; ov.appendChild(toastEl);
  const bannerEl = document.createElement('div'); bannerEl.className = 'hx-banner'; ov.appendChild(bannerEl);
  const pauseEl = document.createElement('div'); pauseEl.className = 'hx-paused'; pauseEl.hidden = true;
  pauseEl.innerHTML = `<div>${icon('player-pause')}잠깐 멈춤!</div><small>선생님이 다시 시작하면 계속해요</small>`; ov.appendChild(pauseEl);
  const $h = id => hudEl.querySelector('#' + id);
  const elAl = $h('hxAl'), elSt = $h('hxSt'), elTm = $h('hxTm'), elTmChip = $h('hxTmChip');
  let hudKey = '', sideKey = '', hudT = 0, tmText = '';
  function remainMs() {
    if (!H.startAt) return H.durMs;
    const now = H.paused && H.pausedAt ? H.pausedAt : srvNow();
    return clamp(H.startAt + H.durMs - now, 0, H.durMs);
  }
  function fmt(ms) { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); }
  function hud(force) {
    if (!sb) return;
    const rem = remainMs(), tt = fmt(rem);
    if (tt !== tmText) { tmText = tt; elTm.textContent = tt; elTmChip.classList.toggle('last', running && rem <= 10000 && rem > 0); }
    if (!force && nowMs() - hudT < 200) return; hudT = nowMs();
    const live = aliveN();
    const perL = Array.from({ length: L }, () => ({ left: 0, ppl: 0 }));
    for (let id = 0; id < V.tl.length; id++) if (V.tl[id] !== 2 && !sunk[layerOfCell(id)]) perL[layerOfCell(id)].left++;
    chars.forEach(c => { if (c.i >= 0 && !c.dead && c.vis) perL[clamp(c.layer, 0, L - 1)].ppl++; });
    const top = perL.findIndex(p => p.ppl > 0);
    const key = [live, H.start, perL.map(p => p.left + ':' + p.ppl).join('|'), winter, top].join('/');
    renderSide();
    if (key === hudKey) return; hudKey = key;
    elAl.textContent = live; elSt.textContent = '/ ' + (H.start || live) + '명';
    const pal = PAL[winter ? 'winter' : 'summer'];
    layersEl.innerHTML = `<div class="hx-lh">${icon('stack-2')}가장 높은 층 <b>${top < 0 ? '-' : (top === 0 && L > 1 ? '맨 위' : (top + 1) + '층')}</b></div>` +
      perL.map((p, l) => `<div class="hx-ly ${p.left ? '' : 'gone'} ${p.ppl ? 'on' : ''} ${l === top ? 'hi' : ''}"><i style="--c:${pal[Math.min(l, 3)]}"></i><b>${l === 0 && L > 1 ? '맨 위' : (l + 1) + '층'}</b><span>${p.ppl ? `<em>${p.ppl}</em>명` : ''}</span><small>${p.left ? p.left + '칸' : '사라짐'}</small></div>`).join('');
  }
  // 오른쪽 아래: 탈락해서 구경 중인 친구들 (회색)
  function renderSide() {
    const outs = [...chars.values()].filter(c => c.i >= 0 && c.dead && !c.outAnim).sort((a, b) => a.idx - b.idx);
    const key = outs.map(c => c.pid).join(',');
    if (key === sideKey) return; sideKey = key;
    if (!outs.length) { sideEl.classList.add('off'); return; }
    const max = outs.length > 18 ? 14 : 18;
    sideEl.classList.remove('off');
    sideEl.innerHTML = `<div class="hs-h">${icon('mood-sad')}구경 중<b>${outs.length}</b>명</div><div class="hs-l">${outs.slice(0, max).map(c => `<span>${esc(nameOf(c))}</span>`).join('')}${outs.length > max ? `<span class="more">외 ${outs.length - max}명</span>` : ''}</div>`;
  }
  function banner(html, ms = 2200) {
    const d = document.createElement('div'); d.className = 'hx-bn'; d.innerHTML = html; bannerEl.innerHTML = ''; bannerEl.appendChild(d); setTimeout(() => d.remove(), ms);
  }
  let stkN = 0, stkAt = 0;
  function sticker(c, cls, html, ms = 1400) {
    const t = nowMs(); if (t - stkAt > 700) { stkAt = t; stkN = 0; } if (stkN++ >= 4) return;
    const d = document.createElement('div'); d.className = 'hx-stk ' + cls; d.innerHTML = html; d.style.setProperty('--ms', ms + 'ms'); c.anchor.appendChild(d); setTimeout(() => d.remove(), ms + 50);
  }

  /* ================= 단계: 카운트다운 · 시작 · 복원 ================= */
  let running = false, active = false, disposed = false;
  function countdown(hx) {
    cancelAll(); applyHex(hx); running = false; H.running = false; haveTick = false; hist = []; pending = []; latestK = 0;
    H.paused = false; pauseEl.hidden = true;
    const rows = rowsOf(hx?.pl); hist = [{ k: hx?.tick || 0, rows }];
    chars.forEach(c => { c.protect = false; });
    placeFromRows(rows);
    // 친구들이 하나씩 통통 나타난다
    let i = 0;
    chars.forEach(c => {
      if (!c.vis) return; c.protect = true; c.gscale = .01;
      tween(.05 * (i++ % 20) + rnd(0, .15), .6, p => { c.gscale = easeOut(Math.min(1, p * 1.5)); c.hop = 4 * .7 * p * (1 - p); }, () => { c.gscale = 1; c.hop = 0; c.protect = false; c.av.bounce?.(.3); });
    });
    camSnap = false; goalCache = null;
    const g0 = goal(); camS.pos.copy(g0.pos).add(_sv.set(0, 6, 10)); camS.look.copy(g0.look); camS.fov = g0.fov; Object.assign(camS.band, g0.band); applyCam();
    camK = 1.4; hud(true);
  }
  function go(m) {
    if (m) { for (const kk of ['startAt', 'tickMs', 'durMs']) if (m[kk] !== undefined) H[kk] = m[kk]; }
    running = H.running = true; H.paused = false; pauseEl.hidden = true; goalCache = null; camK = 1.6;
    chars.forEach(c => { c.protect = false; c.gscale = 1; });
    sf('go', 0); hud(true);
  }
  // 새로고침 복원: 서버 hexState 로 칸·친구 자리를 다시 맞춘다
  function restore(hx, { paused = false } = {}) {
    cancelAll(); pending = []; hist = []; haveTick = false; applyHex(hx);
    const rows = rowsOf(hx?.pl); hist = [{ k: hx?.tick || 0, rows }];
    latestK = hx?.tick || 0; rt = latestK;
    chars.forEach(c => { c.protect = false; c.outAnim = null; c.dead = false; });
    placeFromRows(rows);
    running = H.running = !!hx?.running; H.paused = !!(paused || hx?.paused); H.pausedAt = H.paused ? srvNow() : 0; pauseEl.hidden = !H.paused;
    goalCache = null; camSnap = true; hudKey = sideKey = ''; checkSink(true); stepSink(nowMs()); hud(true);
  }

  /* ================= 그리기 ================= */
  let slowUntil = 0, slowCool = 0, timeScale = 1, sinkT = 0, raf = 0, lastR = 0, clock = 0, prFactor = 1, frames = [], fps = 60, tagT = 0, shadowT = 0, wCheck = 0, liveCount = 0;
  const stats = { n: 0, sum: 0 };
  const v3 = new T.Vector3();
  const qLevels = () => { prFactor = [1, .8, .8, .66, .55][Math.min(4, Q.lv)]; k.outline.visible = Q.lv >= 2 ? false : outlineWas; };
  function resize() {
    const W = window.innerWidth || root.clientWidth || 1920, Hh = window.innerHeight || root.clientHeight || DH;
    DW = window.__frameW === 1440 ? 1440 : 1920;
    fs = window.__frameScale || Math.min(W / DW, Hh / DH);
    VW = W / fs; VH = Hh / fs; OX = (VW - DW) / 2; OY = (VH - DH) / 2;
    ov.style.width = DW + 'px';
    ov.style.transform = `translate(${((W - DW * fs) / 2).toFixed(2)}px,${((Hh - DH * fs) / 2).toFixed(2)}px) scale(${fs})`;
    const pr = Math.max(.5, Math.min(1.5, window.devicePixelRatio || 1) * prFactor);
    renderer.setPixelRatio(pr); renderer.setSize(W, Hh, false);
    goalCache = null; camSnap = true; chars.forEach(c => { c.tagW = null; }); applyCam();
  }
  let rzRaf = 0;
  const onResize = () => { cancelAnimationFrame(rzRaf); rzRaf = requestAnimationFrame(resize); };
  function frame(tnow) {
    raf = 0; if (disposed || !active || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if ((window.__frameScale && window.__frameScale !== fs) || (window.__frameW || 1920) !== DW) resize();
    let dt = lastR ? (tnow - lastR) / 1000 : 1 / 60; lastR = tnow; const rdt = Math.min(dt, .2); dt = Math.min(dt, .1);
    clock += dt;
    try { step(dt, rdt, tnow); } catch (e) { console.error('[hexrun]', e); }
    if (shadowDirty && (tnow - shadowT > 250)) { shadowDirty = false; shadowT = tnow; renderer.shadowMap.needsUpdate = true; }
    try { renderer.render(scene, cam); } catch (e) { console.error('[hexrun render]', e); }
    try { overlay(rdt); } catch (e) { }
    if (!high) {
      frames.push(rdt);
      if (frames.length >= 30) {
        const avg = frames.reduce((a, b) => a + b) / frames.length; frames = [];
        if (avg > 1 / 22 && Q.lv < 4) { Q.lv++; saveQ(); qLevels(); resize(); console.info('[hexrun] 화질 낮춤', Q.lv, (avg * 1000).toFixed(1) + 'ms'); }
      }
    }
    stats.n++; stats.sum += rdt;
  }
  const _bm = new T.Matrix4(), _bq = new T.Quaternion(), _bs = new T.Vector3(), _bp = new T.Vector3(), _tq = new T.Quaternion(), _ax = new T.Vector3();
  function step(dt, rdt, tnow) {
    timeScale += ((tnow < slowUntil ? .35 : 1) - timeScale) * Math.min(1, dt * 14);
    const sdt = dt * timeScale;   // 슬로모션이 걸리는 시간 (서버 시각·파편·몸짓)
    stepTimeline(tnow);
    // 화면 시각 rt: 서버 틱보다 DELAY 만큼 뒤를 부드럽게 따라간다 (일시정지·시작 전에는 멈춤)
    if (haveTick && running && !H.paused) {
      const target = latestK - DELAY, err = target - rt;
      // 슬로모션 때 뒤처진 만큼은 조금 빠르게 따라잡는다 (너무 뒤처지면 한 번에 맞춤)
      if (err > 16 || err < -8) rt = target; else rt += sdt * 1000 / H.tickMs * (timeScale < .9 ? 1 : 1 + clamp(err, 0, 10) * .12) + (timeScale < .9 ? 0 : err < 0 ? err * Math.min(1, dt * 1.5) : 0);
      rt = Math.min(rt, latestK);
    }
    playPending();
    tickCells(tnow); tickParts(sdt);
    if (tnow - sinkT > 300) { sinkT = tnow; checkSink(false); }
    stepSink(tnow);
    if (wCheck < tnow) {
      wCheck = tnow + 1000; const w = wantWinter();
      if (w !== winter && H.radii) { winter = w; boardKey = ''; buildBoard(H.radii); checkSink(true); }
    }
    let bi = 0, ri = 0;
    chars.forEach(c => {
      if (!c.vis) return;
      if (c.moodUntil && tnow > c.moodUntil) setMood(c, 'idle');
      if (c.outAnim) stepOut(c, sdt);
      else if (running && haveTick) sampleChar(c, dt);
      if (!c.vis) return;
      // 몸짓: 달리는 방향으로 몸을 기울이고 그쪽을 본다
      c.sq *= Math.exp(-dt * 11);
      const run = c.rmode === 0 ? clamp(c.speed / MV.VMAX, 0, 1) : c.rmode === 1 ? .5 : 0;
      if (c.speed > .3 && c.rmode !== 2) c.yaw += angDiff(c.yaw, Math.atan2(c.dx, c.dz)) * Math.min(1, dt * 12);
      _q.setFromAxisAngle(_yv, c.yaw + c.spin);
      const tilt = c.rmode === 2 ? Math.sin(clock * 22 + c.ph) * .22 : run * .3 + (c.rmode === 1 ? .12 : 0);
      if (tilt > .001 || tilt < -.001) { _ax.set(c.dz, 0, -c.dx).normalize(); _tq.setFromAxisAngle(_ax, c.rmode === 2 ? tilt : tilt); _q.premultiply(_tq); }
      c.holder.quaternion.copy(_q);
      const sq = c.sq, jmp = c.rmode === 1 ? 1 + .14 * Math.sin(c.prog * Math.PI) : 1;
      const sy = c.sy * (1 - sq * .3) * jmp, gs = c.gscale;
      c.holder.scale.set(gs / Math.sqrt(sy), gs * sy, gs / Math.sqrt(sy));
      if (c.rmode === 0 && run > .5 && tnow > (c.stepAt || 0)) { c.stepAt = tnow + 300 + Math.random() * 120; if (nearCam(c, 3)) sf('step', 90, { vol: .35 }); }
      c.av.walk = c.rmode === 0 ? run : 0; c.av.air = c.rmode === 1 ? 1 : 0;
      c.root.position.set(c.x, c.y + c.hop, c.z);
      c.av.tick(sdt, clock);
      // 바닥 그림자 · (아래층이면) 위치 고리
      const gy = c.rmode === 2 ? c.ground : Y(c.layer), hh = clamp(c.y + c.hop - gy, 0, 8), sc = gs * Math.max(.3, 1 - hh * .1);
      if (gs > .05 && !c.outAnim && bi < blobIM.userData.cap) { _bq.identity(); _bp.set(c.x, gy + .035, c.z); _bs.set(sc, 1, sc); _bm.compose(_bp, _bq, _bs); blobIM.setMatrixAt(bi++, _bm); }
      if (c.layer >= 1 && !c.outAnim && c.rmode !== 2 && ri < ringIM.userData.cap) {
        _bq.identity(); _bp.set(c.x, c.y + c.hop + .05, c.z); _bs.set(.8, 1, .8); _bm.compose(_bp, _bq, _bs); ringIM.setMatrixAt(ri, _bm);
        ringIM.setColorAt(ri, layerCol[Math.min(c.layer, L - 1)]); ri++;
      }
    });
    blobIM.count = bi; blobIM.instanceMatrix.needsUpdate = true;
    ringIM.count = ri; ringIM.instanceMatrix.needsUpdate = true; if (ringIM.instanceColor) ringIM.instanceColor.needsUpdate = true;
    // 멀리 있으면 캐릭터 외곽선을 끈다 (친구가 많을수록 가까운 친구만)
    const olD = liveCount > 20 ? 34 : liveCount > 12 ? 46 : 64;
    chars.forEach(c => { if (!c.vis) return; const d = cam.position.distanceTo(c.root.position), on = c.olOn ? d < olD + 3 : d < olD; if (on !== c.olOn) { c.olOn = on; c.avOl.forEach(o => { o.visible = on; }); } });
    updCam(rdt);
    hud();
  }
  function project(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * VW - OX, (1 - v3.y) / 2 * VH - OY, v3.z]; }
  const placed = [];
  function overlay(rdt) {
    const vis = [];
    chars.forEach(c => {
      if (!c.vis) return;
      const [x, y, z] = project(c.x, c.y + c.hop + c.topY * c.gscale, c.z);
      const on = z < 1 && x > -200 - OX && x < DW + OX + 200 && y > -100 - OY && y < DH + OY + 200;
      const t = on && c.gscale > .25 ? `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` : 'translate3d(-9999px,0,0)';
      if (t !== c._t) { c.anchor.style.transform = t; c._t = t; }
      c.sx = x; c.sy2 = y;
      if (on) vis.push(c);
    });
    tagT -= rdt || 0; if (tagT > 0) return; tagT = .15;
    // 이름표끼리 겹치면 위로 한 칸씩 쌓기 (그래도 겹치면 이름 없이 점으로)
    const n = liveCount = aliveN();
    ov.classList.toggle('dense', n > 16); ov.classList.toggle('many', n > 24);
    placed.length = 0;
    vis.forEach(c => { c._d = cam.position.distanceTo(c.root.position); });
    vis.sort((a, b) => a._d - b._d || a.idx - b.idx);   // 가까운 친구의 이름표를 먼저 자리 잡는다 (멀리 있는 것이 점으로 줄어듦)
    for (const c of vis) {
      if (c.tagW == null) { const had = c.tag.classList.contains('mini'); if (had) c.tag.classList.remove('mini'); c.tagW = c.tag.offsetWidth || 120; c.tagH = c.tag.offsetHeight || 40; if (had) c.tag.classList.add('mini'); }
      const w = c.tagW + 6, h = c.tagH;
      let dy = 0, okp = false;
      for (let s = 0; s < 3 && !okp; s++) {
        dy = -s * (h + 2);
        const x0 = c.sx - w / 2, y0 = c.sy2 + dy - h;
        okp = !placed.some(b => x0 < b.x1 && x0 + w > b.x0 && y0 < b.y1 && y0 + h > b.y0);
        if (okp) placed.push({ x0, x1: x0 + w, y0, y1: y0 + h });
      }
      c.tag.classList.toggle('mini', !okp);
      if (!okp) dy = 0;
      if (dy !== c.dy) { c.dy = dy; c.tag.style.setProperty('--dy', dy + 'px'); }
    }
  }
  const onVis = () => { if (!document.hidden && active && !raf && !disposed) { lastR = 0; if (haveTick) rt = Math.max(rt, latestK - DELAY); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(onResize); ro.observe(root); window.addEventListener('resize', onResize);
  qLevels(); resize();

  // ── 미리 준비: 모든 재질·효과를 한꺼번에 컴파일 + 그림자 한 번 굽기 ──
  let warmP = null, prepared = false;
  function warm(sub) {
    let p = null;
    const was = [chunkIM.visible, puffIM.visible]; chunkIM.visible = puffIM.visible = true; chunkDraw = true; chunkIM.count = CHUNK_MAX; puffIM.count = PUFF_MAX;
    const bc = blobIM.count, rc = ringIM.count; blobIM.count = Math.max(1, bc); ringIM.count = Math.max(1, rc);
    try { p = renderer.compileAsync ? renderer.compileAsync(sub || scene, cam, scene) : (renderer.compile(sub || scene, cam, scene), null); } catch (e) { console.warn('[hexrun.warm]', e); }
    finally { chunkIM.visible = was[0]; puffIM.visible = was[1]; blobIM.count = bc; ringIM.count = rc; chunkDraw = false; chunkIM.count = 0; puffIM.count = 0; }
    const seen = new Set(); (sub || scene).traverse(o => { const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => ['map', 'gradientMap'].forEach(kk => { const t = m[kk]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { } } })); });
    return Promise.resolve(p).catch(() => { });
  }

  /* ================= 밖으로 ================= */
  const api = {
    get active() { return active; },
    get running() { return running; },
    // 학생 목록 (들어오고 나감 · 이름·접속·탈락 바뀜)
    setPlayers(list = []) {
      const seen = new Set(), fresh = [];
      for (const d of list) {
        if (!d || !d.pid) continue; seen.add(d.pid);
        let c = chars.get(d.pid);
        if (!c) { c = buildChar(d); c.i = H.roster.indexOf(d.pid); fresh.push(c); }
        else {
          const ak = a => JSON.stringify(a || {});
          if (ak(c.data.avatar) !== ak(d.avatar)) {
            const vis = c.vis; c.av.dispose(); c.holder.clear();
            c.av = buildAvatar(T, d.avatar || {}); c.av.group.scale.setScalar(CHS); c.holder.add(c.av.group); try { bakeAvatar(c.av, bakeShared); } catch (e) { }
            c.avOl = []; c.av.group.traverse(o => { if (o.userData.ol) c.avOl.push(o); }); c.topY = (c.av.height || 1.4) * CHS + .25; fresh.push(c); c.vis = vis;
          }
          c.data = { ...c.data, ...d };
        }
        if (d.out && c.i >= 0 && !c.dead && c.rmode !== 2 && !c.outAnim && running) { c.dead = true; }
        updTag(c);
      }
      chars.forEach(c => { if (!seen.has(c.pid)) removeChar(c); });
      if (fresh.length && sb) {
        const sub = fresh.map(c => c.root);
        const run = async () => {
          const vis = fresh.map(c => c.root.visible); fresh.forEach(c => { c.root.visible = true; });
          const p = warm(sub.length === 1 ? sub[0] : scene);
          fresh.forEach((c, i) => { c.root.visible = vis[i]; });
          await p;
        };
        warmP = (warmP || Promise.resolve()).then(run);
      }
      sideKey = hudKey = '';
    },
    // 대기실에서 미리: 판·친구·효과를 다 만들고 컴파일 (화면에는 아직 안 보임)
    async prepare() {
      await (warmP || Promise.resolve());
      if (prepared) return; prepared = true;
      if (!sb) { winter = wantWinter(); buildBoard([6, 5, 4]); }
      const tmp = []; let i = 0; const ids = sb.layers[0].n;
      chars.forEach(c => { if (!c.vis) { c.x = cellX[(i * 3) % ids]; c.z = cellZ[(i * 3) % ids]; c.y = Y(0); i++; c.root.position.set(c.x, c.y, c.z); c.root.visible = true; tmp.push(c); } });
      spawnChunks(0); puff(0, 0, 0, .3, 0, 0, 0, .01);
      applyCam();
      await warm();
      try { renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); } catch (e) { }
      tmp.forEach(c => { c.root.visible = false; });
      chunks.forEach(c => { c.life = 0; }); puffs.forEach(q => { q.life = 0; });
      for (let j = 0; j < CHUNK_MAX; j++) chunkIM.setMatrixAt(j, ZERO); chunkIM.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < PUFF_MAX; j++) puffIM.setMatrixAt(j, ZERO); puffIM.instanceMatrix.needsUpdate = true;
      sb = null; boardKey = '';   // 임시 판은 버린다 (진짜 판은 countdown 에서)
      ims.forEach(im => { im.removeFromParent(); im.dispose(); }); ims = [];
    },
    show() {
      if (active || disposed) return;
      active = true; root.style.visibility = '';
      resize();
      lastR = 0; if (!raf) raf = requestAnimationFrame(frame);
      hud(true);
    },
    hide() { active = false; root.style.visibility = 'hidden'; cancelAnimationFrame(raf); raf = 0; cancelAll(); },
    countdown, go, restore,
    tick: ingestTick,
    pause(on, hx) {
      if (on) { if (!H.paused) { H.paused = true; H.pausedAt = srvNow(); } pauseEl.hidden = false; }
      else { H.paused = false; H.pausedAt = 0; if (hx?.startAt) H.startAt = hx.startAt; pauseEl.hidden = true; if (haveTick) rt = Math.max(rt, latestK - DELAY); }
      hud(true);
    },
    screenPos(pid) { const c = chars.get(pid); if (!c || c.sx == null || !active || !c.vis) return null; return { x: c.sx * fs, y: c.sy2 * fs }; },
    stats() { const r = renderer.info; return { fps: stats.n ? stats.n / stats.sum : 0, frames: stats.n, calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length, q: Q.lv, pr: renderer.getPixelRatio(), chars: chars.size, cells: sb?.n || 0, layers: L }; },
    resetStats() { stats.n = 0; stats.sum = 0; },
    _dbg: { H, V, chars, get timeScale() { return timeScale; }, get rt() { return rt; }, get latestK() { return latestK; }, get hist() { return hist; } },
    dispose() {
      if (disposed) return; disposed = true; active = false; cancelAll(); cancelAnimationFrame(raf); cancelAnimationFrame(rzRaf);
      ro.disconnect(); window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
      try {
        chars.forEach(c => { try { c.av.dispose(); } catch (e) { } });
        ims.forEach(im => im.dispose()); chunkIM.dispose(); puffIM.dispose(); if (blobIM) blobIM.dispose(); if (ringIM) ringIM.dispose();
        own.forEach(o => { try { o.dispose(); } catch (e) { } });
        k.outline.visible = outlineWas;
        renderer.dispose(); renderer.forceContextLoss();
      } catch (e) { }
      root.remove();
    },
    renderer, scene, cam,
  };
  return api;
}
