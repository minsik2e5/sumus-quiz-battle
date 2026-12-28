// tile.js — 사라지는 땅: 여러 층 육각 타일 3D 무대 (빔 화면) [3D]
// 카운트다운·문제·정답 공개 동안 교실 무대(stage.js) 대신 보인다 (race.js 와 같은 방식). 시상식은 무대가 맡는다.
// 우리 그림: 캔디색 두툼한 육각 타일이 층층이 쌓인 하늘섬 + 말랑 동물 친구 (shared/clay.js buildAvatar)
//
// 규칙·메시지: docs/TILE-MODE-SPEC.md · TILE-PROTOCOL.md. 서버는 판정만 하고 연출은 여기서 한다.
//   question → 정답 공개(reveal, 이동 시간 HUD) → tilePick(✓) → tileMoved(폴짝) → tileCollapse(떨림 → 조각 → 추락·탈락) → (tileRevive) → question …
//
// 화면: 3D 는 창 전체, 글씨 겹(.tl-ov)은 1920×1080 설계 틀(race.js 와 같은 방식). 글씨 모양은 tile.css.
//
// 성능 (race.js 와 같은 원칙 — 새 셰이더 없음):
//  - 타일은 층마다 InstancedMesh 하나 (인스턴스 색·위치·크기만 바꿈). 사라진 칸은 크기 0
//  - 부서지는 조각·먼지·그림자는 풀링한 InstancedMesh 한 묶음씩 (칸이 많이 부서져도 메시를 새로 만들지 않음)
//  - 재질은 타일끼리/캐릭터끼리 공유, 캐릭터는 안 움직이는 부품을 합쳐 굽는다 (bakeAvatar)
//  - 그림자는 타일 모양이 바뀔 때만 다시 굽는다 (정적), 문제 동안은 30fps, 느리면 해상도 → 외곽선 순서로 화질을 낮춘다
//  - 대기실에서 미리 만들어 compileAsync (prepare) → 시작 순간 멈칫하지 않게
import * as T from 'three';
import { RoomEnvironment } from '/vendor/RoomEnvironment.js';
import { soften, softKart } from '../shared/looks.js';
import { buildAvatar, clayKit, clayLook } from '../shared/clay.js';
import { stackBoard, hexXY } from '../shared/hex.js';
import { icon } from './ic.js';

const DH = 1080;
// ── 판 크기 (월드 단위) ──
export const RT = .93;                // 타일 바깥 반지름 (칸 간격 1.0 에서 틈을 남김)
export const TH = .62;                // 타일 두께
const DY = 3.3;                // 층 사이 높이
export const CH = .8;                 // 캐릭터 크기
export const GRAV = 26;
export const PAL = {
  summer: ['#FF9EC6', '#74DDBD', '#FFD66A', '#B79BFF'],
  winter: ['#D5EDFF', '#BDE1FF', '#A2D2F8', '#8BC0EF'],
};
const LAYER_NAME = ['맨 위', '2층', '3층', '4층'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const ease2 = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const nowMs = () => performance.now();
const reducedMotion = () => { try { return !!matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

// ── 화질 (느리면 낮춤; 이 탭에서 다음 판에도 이어서) ──
const Q = (() => { let lv = 0; try { lv = +sessionStorage.getItem('wr.tile.q') || 0; } catch (e) { } return { lv }; })();
const saveQ = () => { try { sessionStorage.setItem('wr.tile.q', String(Q.lv)); } catch (e) { } };

// ── 공용 지오메트리 (타일·조각 모양은 판이 바뀌어도 다시 만들지 않음) ──
const GEO = {};
export function hexShape(r, cr, reverse = false) {   // 모서리가 둥근 육각 (꼭짓점이 ±z 쪽)
  const P = [], s = new T.Shape();
  for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + k * Math.PI / 3; P.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const t = cr / r;
  P.forEach((v, k) => {
    const pr = P[(k + 5) % 6], nx = P[(k + 1) % 6];
    const a = [v[0] + (pr[0] - v[0]) * t, v[1] + (pr[1] - v[1]) * t], b = [v[0] + (nx[0] - v[0]) * t, v[1] + (nx[1] - v[1]) * t];
    if (k === 0) s.moveTo(a[0], a[1]); else s.lineTo(a[0], a[1]);
    s.quadraticCurveTo(v[0], v[1], b[0], b[1]);
  });
  s.closePath();
  return s;
}
// 면 방향별 밝기를 정점 색에 구워 둔다 (윗면 밝게 · 옆면 어둡게 · 아래 더 어둡게) → 인스턴스 색과 곱해진다
export function shadeGeo(g, top = 1.04, side = .8, bot = .62) {
  const n = g.attributes.normal, col = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const ny = n.getY(i);
    const c = ny > .9 ? top : ny < -.9 ? bot : side + (top - side) * clamp(ny * 1.25 + .1, 0, 1);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}
export function extrude(shape, depth, bt, seg = 2, cs = 2) {
  const g = new T.ExtrudeGeometry(shape, { depth: Math.max(.001, depth - 2 * bt), bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelSegments: seg, curveSegments: cs });
  g.rotateX(-Math.PI / 2); g.translate(0, -(depth - 2 * bt) / 2, 0); g.computeVertexNormals(); return g;
}
function mergeGeos(list) {
  const pos = [], nor = [], col = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.push(...g.attributes.color.array);
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  o.computeBoundingSphere(); return o;
}
export function tileGeo() {   // 두툼한 판 + 가운데 볼록한 판 (한 덩어리)
  if (GEO.tile) return GEO.tile;
  const bt = .13, base = shadeGeo(extrude(hexShape(RT - bt, .16), TH, bt, 2, 2));
  const inlay = shadeGeo(extrude(hexShape(RT * .66, .1), .06, .02, 1, 1), 1.16, .9, .9); inlay.translate(0, TH / 2 + .0, 0);
  GEO.tile = mergeGeos([base, inlay]); base.dispose(); inlay.dispose(); return GEO.tile;
}
export function wedgeGeo() {   // 타일의 6분의 1 조각 (꼭짓점 두 개 + 중심)
  if (GEO.wedge) return GEO.wedge;
  const a0 = Math.PI / 2, a1 = a0 + Math.PI / 3, r = RT * .97, s = new T.Shape();
  s.moveTo(0, 0); s.lineTo(Math.cos(a0) * r, -Math.sin(a0) * r); s.lineTo(Math.cos(a1) * r, -Math.sin(a1) * r); s.closePath();
  GEO.wedge = shadeGeo(extrude(s, TH * .96, .05, 1, 1)); return GEO.wedge;
}

// ── 캐릭터 굽기 (race.js 와 같은 방법): 안 움직이는 부품을 '움직이는 가장 가까운 마디' 아래에서 재질별로 한 덩어리로 ──
const PROBE_MOODS = ['happy', 'sad', 'wow', 'sleep', 'idle'];
export function bakeAvatar(av, shared) {
  const root = av.group, nodes = [];
  root.traverse(o => nodes.push(o));
  const base = nodes.map(o => { o.updateMatrix(); return { e: o.matrix.elements.slice(), v: o.visible }; });
  const dyn = new Set();
  const cmp = () => {
    for (let i = 0; i < nodes.length; i++) {
      const o = nodes[i]; if (dyn.has(o)) continue;
      if (o.visible !== base[i].v) { dyn.add(o); continue; }
      o.updateMatrix(); const e = o.matrix.elements, b = base[i].e;
      for (let j = 0; j < 16; j++) if (Math.abs(e[j] - b[j]) > 1e-5) { dyn.add(o); break; }
    }
  };
  let t = 0;
  try {
    for (const m of PROBE_MOODS) { av.setMood(m); cmp(); for (let i = 0; i < 24; i++) { t += .05; av.tick(.05, t); cmp(); } }
    for (let i = 0; i < 130; i++) { t += .05; av.tick(.05, t); cmp(); }
  } catch (e) { return 0; }
  av.setMood('idle'); av.tick(0, 0);
  dyn.add(root);
  const ok = new Map();
  const canBake = o => {
    if (ok.has(o)) return ok.get(o);
    let r = o.isMesh && !dyn.has(o) && o.visible && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !!o.geometry?.attributes?.position;
    if (r) for (const c of o.children) if (!canBake(c)) { r = false; break; }
    ok.set(o, r); return r;
  };
  const anchorOf = o => { let p = o.parent; while (p && !dyn.has(p)) { if (!p.visible) return null; p = p.parent; } return p; };
  const buckets = new Map();
  for (const o of nodes) {
    if (!canBake(o)) continue;
    const a = anchorOf(o); if (!a) continue;
    const m = o.material; let key, kind;
    if (m === shared.outline) { kind = 'ol'; key = 'ol'; }
    else if (m.isMeshToonMaterial && !m.map && !m.transparent && m.side === T.FrontSide && !(m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0) && !m.vertexColors) { kind = 'toon'; key = 'toon'; }
    else if (m.isMeshPhongMaterial && !m.map && !m.transparent && m.side === T.FrontSide && !m.vertexColors) { kind = 'soft'; key = 'soft'; }   // 점토 캐릭터 (looks.js soften)
    else if (m.isMeshBasicMaterial && !m.map && !m.transparent && m.side === T.FrontSide && !m.vertexColors) { kind = 'basic'; key = 'basic'; }
    else { kind = 'same'; key = 'm' + m.id; }
    const bk = a.id + '|' + key; let b = buckets.get(bk);
    if (!b) buckets.set(bk, b = { a, kind, mat: m, list: [] });
    b.list.push(o);
  }
  const inv = new T.Matrix4(), rel = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), c = new T.Color();
  let removed = 0;
  root.updateMatrixWorld(true);
  buckets.forEach(b => {
    if (b.list.length < 2 && b.kind === 'same') return;
    const needUv = b.kind === 'same' && !!(b.mat.map || b.mat.alphaMap), vc = b.kind === 'toon' || b.kind === 'soft' || b.kind === 'basic', on = b.kind === 'ol';
    if (b.list.some(o => !o.geometry.attributes.normal || (on && !o.geometry.attributes.onormal) || (needUv && !o.geometry.attributes.uv))) return;
    inv.copy(b.a.matrixWorld).invert();
    let nv = 0, ni = 0;
    for (const o of b.list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = vc ? new Float32Array(nv * 3) : null, onr = on ? new Float32Array(nv * 3) : null, uv = needUv ? new Float32Array(nv * 2) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const o of b.list) {
      const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, oa = g.attributes.onormal, ua = g.attributes.uv, n = pa.count;
      rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel);
      const flip = rel.determinant() < 0;
      if (vc) c.copy(o.material.color || c.setRGB(1, 1, 1));
      for (let i = 0; i < n; i++) {
        const j = (vo + i) * 3;
        v.fromBufferAttribute(pa, i).applyMatrix4(rel); pos[j] = v.x; pos[j + 1] = v.y; pos[j + 2] = v.z;
        v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor[j] = v.x; nor[j + 1] = v.y; nor[j + 2] = v.z;
        if (onr) { v.fromBufferAttribute(oa, i).applyMatrix3(nm).normalize(); onr[j] = v.x; onr[j + 1] = v.y; onr[j + 2] = v.z; }
        if (col) { col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b; }
        if (uv) { uv[(vo + i) * 2] = ua.getX(i); uv[(vo + i) * 2 + 1] = ua.getY(i); }
      }
      const cnt = g.index ? g.index.count : n;
      for (let i = 0; i < cnt; i += 3) {
        const a0 = g.index ? g.index.getX(i) : i, a1 = g.index ? g.index.getX(i + 1) : i + 1, a2 = g.index ? g.index.getX(i + 2) : i + 2;
        idx[io++] = vo + a0; idx[io++] = vo + (flip ? a2 : a1); idx[io++] = vo + (flip ? a1 : a2);
      }
      vo += n;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3));
    if (onr) geo.setAttribute('onormal', new T.BufferAttribute(onr, 3));
    if (uv) geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, b.kind === 'soft' ? shared.soft : b.kind === 'toon' ? shared.toon : b.kind === 'basic' ? shared.basic : b.mat);
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.toon = 1; mesh.userData.baked = 1;
    if (on) { mesh.renderOrder = -1; mesh.userData.ol = 1; mesh.raycast = () => { }; }
    b.a.add(mesh);
    for (const o of b.list) { o.removeFromParent(); removed++; if (!shared.cached.has(o.geometry) && !o.geometry.userData?.keep) o.geometry.dispose(); }
  });
  return removed;
}

export const geoInfo = () => ({ tile: tileGeo().attributes.position.count / 3, wedge: wedgeGeo().attributes.position.count / 3 });   // 점검용: 삼각형 수
export async function createTile(container, opts = {}) {
  const sfx = opts.sfx || (() => { });
  const bgmFn = opts.bgm || (() => { });
  const srvNow = opts.now || (() => Date.now());
  const high = opts.quality === 'high';
  const root = document.createElement('div'); root.className = 'tl-root'; root.style.visibility = 'hidden';
  const ov = document.createElement('div'); ov.className = 'tl-ov';
  container.appendChild(root);
  try { await Promise.race([document.fonts.load('80px Ssurround'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { }

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  root.appendChild(renderer.domElement); root.appendChild(ov);
  const scene = new T.Scene();
  const look = clayLook(T, renderer, scene, RoomEnvironment);
  const sun = look.sun; sun.position.set(-12, 30, 20); sun.intensity = 2.5; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  sun.target.position.set(0, 4, 0); scene.add(sun.target);
  const cam = new T.PerspectiveCamera(32, 1920 / DH, .5, 500); scene.add(cam);
  const k = clayKit(T);
  const outlineWas = k.outline.visible;
  const own = [look.env];
  const O = x => { own.push(x); return x; };

  // ── 재질 (타일·조각이 같이 씀) ──
  const grad3 = O(new T.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat));
  grad3.magFilter = grad3.minFilter = T.NearestFilter; grad3.needsUpdate = true;
  const tileMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad3 }));
  const kartMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: k.grad }));   // 캐릭터 굽기용 (정점 색)
  const vcBasic = O(new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }));
  const bakeShared = { toon: kartMat, soft: O(softKart(T)), basic: vcBasic, outline: k.outline, cached: k.cached };
  const cloudMat = O(new T.MeshToonMaterial({ color: 0xffffff, gradientMap: k.grad }));
  function cTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = O(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; return t; }
  const blobTex = cTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(70,45,100,.34)'); gr.addColorStop(.6, 'rgba(70,45,100,.18)'); gr.addColorStop(1, 'rgba(60,40,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const blobM = O(new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const blobG = O(new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2));
  const puffM = O(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92, depthWrite: false }));
  const tmat = (hex) => new T.Color(hex);

  // ── 하늘 아래 구름바다 (깊이감) ──
  {
    const list = [];
    for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, d = rnd(9, 34), y = rnd(-26, -17); for (const [dx, dy, r] of [[0, 0, 1], [1.2, -.2, .75], [-1.2, -.25, .7]]) list.push({ p: [Math.cos(a) * d + dx * 2.6, y + dy * 1.8, Math.sin(a) * d - 6], s: r * rnd(2.6, 4.2) }); }
    const im = new T.InstancedMesh(k.sph(10), cloudMat, list.length); im.frustumCulled = false;
    const m = new T.Matrix4(), sc = new T.Vector3(), q0 = new T.Quaternion(), ps = new T.Vector3();
    list.forEach((it, i) => { ps.set(...it.p); sc.set(it.s, it.s * .62, it.s); m.compose(ps, q0, sc); im.setMatrixAt(i, m); });
    scene.add(im); own.push(im);
  }

  /* ================= 판 (층별 InstancedMesh) ================= */
  let sb = null, L = 0, ims = [], layerCol = [], cellX = [], cellZ = [], cellY = [], winter = false, boardKey = '';
  const V = { tl: [], shake: new Map(), bump: new Map() };    // 지금 화면에 보이는 칸 상태: 0 멀쩡 · 1 밟힘 · 2 사라짐
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1), _c = new T.Color();
  const WHITE = new T.Color(1.55, 1.55, 1.58);
  const layerOfCell = id => sb.cells[id].layer;
  const wantWinter = () => { try { return !!window.Season?.state?.().winter; } catch (e) { return false; } };
  function buildBoard(layers) {
    const key = layers.join(',') + (winter ? 'w' : '');
    if (sb && boardKey === key) return;
    ims.forEach(im => { im.removeFromParent(); im.dispose(); });
    sb = stackBoard(layers); L = sb.L; boardKey = key; ims = []; V.shake.clear(); V.bump.clear();
    const pal = PAL[winter ? 'winter' : 'summer'];
    layerCol = Array.from({ length: L }, (_, l) => tmat(pal[Math.min(l + (L === 3 ? 0 : 0), 3)]));
    cellX = []; cellZ = []; cellY = [];
    for (const c of sb.cells) { const p = hexXY(c.q, c.r, 1); cellX[c.id] = p.x; cellZ[c.id] = p.y; cellY[c.id] = (L - 1 - c.layer) * DY; }
    for (let l = 0; l < L; l++) {
      const n = sb.layers[l].n, im = new T.InstancedMesh(tileGeo(), tileMat, n);
      im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
      for (let i = 0; i < n; i++) im.setColorAt(i, layerCol[l]);
      scene.add(im); ims.push(im);
    }
    V.tl = new Array(sb.n).fill(0);
    // 그림자 카메라 범위: 맨 아래 층 크기에 맞춤
    const R = layers[L - 1] * 1.8 + 3; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.set(0, (L - 1) * DY * .5, 0);
    refreshAllCells();
  }
  // 칸 하나의 모양(위치·크기·흔들림)과 색을 인스턴스에 쓴다
  function writeCell(id, tnow = 0) {
    const c = sb.cells[id], im = ims[c.layer], i = c.lid, st = V.tl[id];
    let sc = st === 2 ? 0 : 1, x = cellX[id], y = cellY[id] - TH / 2, z = cellZ[id], rx = 0, rz = 0;
    const sh = V.shake.get(id);
    if (sh && sc) {
      const amp = sh.amp(tnow), w = tnow * 0.062 + id;
      x += Math.sin(w * 9.1) * .045 * amp; z += Math.cos(w * 7.3) * .045 * amp; y += Math.sin(w * 11.7) * .035 * amp; rz = Math.sin(w * 8.2) * .05 * amp; rx = Math.cos(w * 6.4) * .05 * amp;
    }
    const bp = V.bump.get(id);
    if (bp && sc) { const p = (tnow - bp.t0) / 380; if (p < 1) y -= Math.sin(p * Math.PI) * .2; }
    _p.set(x, y, z); _e.set(rx, 0, rz); _q.setFromEuler(_e); _s.set(sc, sc, sc); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
    // 색: 밝아졌다 반짝 (밟힘) — 붕괴가 가까울수록 빠르고 세게
    if (st === 1) {
      const fast = sh ? 1 : 0, f = .5 + .5 * Math.sin(tnow * (fast ? .021 : .0072) + id * .7);
      const a = fast ? .45 + .55 * f : .22 + .42 * f;
      _c.copy(layerCol[c.layer]).lerp(WHITE, a);
    } else _c.copy(layerCol[c.layer]);
    im.setColorAt(i, _c);
  }
  function refreshAllCells() { const t = nowMs(); for (let id = 0; id < sb.n; id++) writeCell(id, t); ims.forEach(im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }); shadowDirty = true; }
  let shadowDirty = true;
  // 깜빡이는(밟힘)·흔들리는·튀는 칸만 매 프레임 다시 쓴다
  function tickCells(tnow) {
    let any = false; const touched = new Set();
    for (let id = 0; id < V.tl.length; id++) if (V.tl[id] === 1) { writeCell(id, tnow); touched.add(layerOfCell(id)); any = true; }
    V.shake.forEach((_, id) => { if (V.tl[id] !== 1) { writeCell(id, tnow); touched.add(layerOfCell(id)); any = true; } });
    V.bump.forEach((b, id) => { if (tnow - b.t0 > 400) { V.bump.delete(id); writeCell(id, tnow); } else if (V.tl[id] !== 1) writeCell(id, tnow); touched.add(layerOfCell(id)); any = true; });
    if (any) touched.forEach(l => { ims[l].instanceMatrix.needsUpdate = true; ims[l].instanceColor.needsUpdate = true; });
  }
  function setCellState(id, st) {
    if (V.tl[id] === st) return;
    V.tl[id] = st; writeCell(id, nowMs()); const im = ims[layerOfCell(id)]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; shadowDirty = true;
  }
  const cellTop = id => ({ x: cellX[id], y: cellY[id], z: cellZ[id] });

  /* ================= 조각 · 먼지 (풀링한 InstancedMesh) ================= */
  const CHUNK_MAX = 420, PUFF_MAX = 260;
  const chunkIM = new T.InstancedMesh(wedgeGeo(), tileMat, CHUNK_MAX); chunkIM.frustumCulled = false; scene.add(chunkIM);
  const chunks = Array.from({ length: CHUNK_MAX }, () => ({ life: 0, max: 1, p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), ax: new T.Vector3(0, 1, 0), w: 0, rot: 0, ang: 0 }));
  const puffIM = new T.InstancedMesh(k.sph(8), puffM, PUFF_MAX); puffIM.frustumCulled = false; scene.add(puffIM);
  const puffs = Array.from({ length: PUFF_MAX }, () => ({ life: 0, max: 1, s: 1, p: new T.Vector3(), v: new T.Vector3(), g: 0, grow: 1 }));
  chunkIM.count = 0; puffIM.count = 0;
  let chunkHead = 0, puffHead = 0, chunkDirty = false, puffDirty = false;
  const ZERO = (() => { const o = new T.Object3D(); o.scale.setScalar(0); o.updateMatrix(); return o.matrix.clone(); })();
  for (let i = 0; i < CHUNK_MAX; i++) { chunkIM.setMatrixAt(i, ZERO); chunkIM.setColorAt(i, WHITE); }
  for (let i = 0; i < PUFF_MAX; i++) { puffIM.setMatrixAt(i, ZERO); puffIM.setColorAt(i, WHITE); }
  const DUST = ['#ffffff', '#f4ecff', '#ffe9f2'].map(c => new T.Color(c));
  const SPARK = ['#fff6c8', '#ffffff', '#ffd1e6', '#c9f1ff'].map(c => new T.Color(c));
  function puff(x, y, z, s, vx, vy, vz, life, c, g = 0, grow = 1.5) {
    const i = puffHead; puffHead = (puffHead + 1) % PUFF_MAX; const q = puffs[i];
    q.p.set(x, y, z); q.v.set(vx, vy, vz); q.s = s; q.life = q.max = life; q.g = g; q.grow = grow; puffIM.setColorAt(i, c || DUST[0]); puffIM.instanceColor.needsUpdate = true;
  }
  function spawnChunks(id) {   // 한 칸이 6조각으로 갈라져 떨어진다
    const col = layerCol[layerOfCell(id)], x = cellX[id], y = cellY[id] - TH / 2, z = cellZ[id];
    for (let j = 0; j < 6; j++) {
      const i = chunkHead; chunkHead = (chunkHead + 1) % CHUNK_MAX; const c = chunks[i];
      const mid = Math.PI / 2 + Math.PI / 6 + j * Math.PI / 3 + rnd(-.25, .25), sp = rnd(.8, 2.4);
      c.p.set(x, y, z); c.v.set(Math.cos(mid) * sp, rnd(.5, 3.2), Math.sin(mid) * sp);
      c.base = -j * Math.PI / 3; c.ax.set(rnd(-1, 1), rnd(-.3, .3), rnd(-1, 1)).normalize(); c.w = rnd(3, 9) * (Math.random() < .5 ? -1 : 1); c.ang = 0;
      c.life = c.max = rnd(1.05, 1.5); chunkIM.setColorAt(i, _c.copy(col).multiplyScalar(rnd(.9, 1.04)));
    }
    chunkIM.instanceColor.needsUpdate = true;
    for (let j = 0; j < 4; j++) { const a = Math.random() * 6.28; puff(x + Math.cos(a) * .5, y + .1, z + Math.sin(a) * .5, rnd(.22, .4), Math.cos(a) * rnd(.6, 1.8), rnd(.4, 1.6), Math.sin(a) * rnd(.6, 1.8), rnd(.5, .9), winter ? SPARK[(j + 1) % 4] : DUST[j % 3], 0, 1.7); }
    if (winter) for (let j = 0; j < 3; j++) puff(x, y + .2, z, rnd(.07, .12), rnd(-2.4, 2.4), rnd(1, 3.4), rnd(-2.4, 2.4), rnd(.5, .9), SPARK[j], 7, .4);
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
    chunkIM.count = chunkDraw ? CHUNK_MAX : hi;   // 안 쓰는 칸은 그리지 않는다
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
  let chunkDraw = false;   // 컴파일할 때만 전부 그린다
  function dustRing(x, y, z, n = 9, s = 1) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * .5, sp = rnd(1.2, 2.6) * s; puff(x + Math.cos(a) * .4, y + .08, z + Math.sin(a) * .4, rnd(.2, .34) * s, Math.cos(a) * sp, rnd(.3, 1), Math.sin(a) * sp, rnd(.45, .75), DUST[i % 3], 0, 1.6); }
  }
  function sparkleBurst(x, y, z, n = 8) { for (let i = 0; i < n; i++) puff(x, y, z, rnd(.07, .13), rnd(-2.6, 2.6), rnd(1.5, 4.2), rnd(-2.6, 2.6), rnd(.5, .9), SPARK[i % 4], 8, .4); }

  /* ================= 그림자 (캐릭터 발밑) ================= */
  let blobIM = null;
  function ensureBlobs(n) {
    if (blobIM && blobIM.userData.cap >= n) return;
    const cap = Math.max(16, Math.ceil(n * 1.5));
    if (blobIM) { blobIM.removeFromParent(); blobIM.dispose(); }
    blobIM = new T.InstancedMesh(blobG, blobM, cap); blobIM.userData.cap = cap; blobIM.count = 0; blobIM.frustumCulled = false; blobIM.renderOrder = 1; scene.add(blobIM);
  }
  ensureBlobs(16);

  /* ================= 캐릭터 ================= */
  const chars = new Map();
  let order = 0;
  function buildChar(d) {
    const av = buildAvatar(T, d.avatar || {}); soften(T, av.group);
    av.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const rootG = new T.Group(), holder = new T.Group(); rootG.add(holder); holder.add(av.group); scene.add(rootG);
    av.group.scale.setScalar(CH);
    try { bakeAvatar(av, bakeShared); } catch (e) { console.warn('[tile] bake', e); }
    const c = { pid: d.pid, data: d, idx: order++, av, root: rootG, holder, cell: null, x: 0, y: 0, z: 0, hop: 0, sy: 1, lean: 0, vis: false, ph: Math.random() * 6, mood: 'idle', moodUntil: 0, picked: false, answered: false, wob: 0, ground: 0, anim: 0, protect: false, gscale: 1, spin: 0, olOn: true, tagW: null, dy: 0 };
    c.topY = (av.height || 1.4) * CH + .25;
    c.avOl = []; av.group.traverse(o => { if (o.userData.ol) c.avOl.push(o); });
    rootG.visible = false;
    c.anchor = document.createElement('div'); c.anchor.className = 'tl-a'; c.anchor.style.display = 'none';
    c.tag = document.createElement('div'); c.tag.className = 'tl-tag';
    c.tag.innerHTML = `<i>${icon('check', '', 3.2)}</i><span></span>`; c.anchor.appendChild(c.tag); ov.appendChild(c.anchor);
    chars.set(d.pid, c); updTag(c); ensureBlobs(chars.size);
    return c;
  }
  function updTag(c) {
    const sp = c.tag.querySelector('span'), nm = c.data.name || '';
    if (sp.textContent !== nm) { sp.textContent = nm; c.tagW = null; }
    c.tag.classList.toggle('off', c.data.online === false);
  }
  function removeChar(c) { try { c.av.dispose(); } catch (e) { } c.root.removeFromParent(); c.anchor.remove(); chars.delete(c.pid); }
  function setMood(c, m, ms = 0) { if (c.mood !== m) { c.mood = m; try { c.av.setMood(m); } catch (e) { } } c.moodUntil = ms ? nowMs() + ms : 0; }
  function placeOn(c, cell) { c.cell = cell; const g = cellTop(cell); c.x = g.x; c.y = g.y; c.z = g.z; c.ground = g.y; }
  function showChar(c, on) { c.vis = on; c.root.visible = on; c.anchor.style.display = on ? '' : 'none'; if (!on) c.tagV = null; }

  /* ================= 시간표 (실제 시계 기준 — 느린 화면에서도 서버 메시지와 박자가 맞게) ================= */
  const tweens = [], sched = [];
  function tween(delay, dur, upd, end, o = {}) { const tw = { t0: nowMs() + delay * 1000, dur: dur * 1000, upd, end, started: false, ...o }; tweens.push(tw); return tw; }
  function at(ms, f) { const s = { t: nowMs() + ms, f }; sched.push(s); return s; }
  function stepTimeline(tnow) {
    for (let i = sched.length - 1; i >= 0; i--) { const s = sched[i]; if (tnow >= s.t) { sched.splice(i, 1); try { s.f(); } catch (e) { console.error('[tile.at]', e); } } }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i]; if (tnow < w.t0) continue;
      const p = clamp((tnow - w.t0) / w.dur, 0, 1);
      try { w.upd(p); } catch (e) { console.error('[tile.tween]', e); }
      if (p >= 1) { tweens.splice(tweens.indexOf(w), 1); try { w.end && w.end(); } catch (e) { console.error('[tile.end]', e); } }
    }
  }
  // 진행 중인 연출을 모두 끝 상태로 (다음 단계 메시지가 먼저 왔을 때 · 교사가 '다음'을 눌렀을 때)
  // (keep 표시가 있는 연출 — 부활 등장 — 은 다음 문제가 바로 시작해도 끝까지 보여 준다)
  function finishAll(skipKeep = false) {
    const ss = sched.filter(s => !(skipKeep && s.keep)); ss.forEach(s => sched.splice(sched.indexOf(s), 1)); ss.sort((a, b) => a.t - b.t); for (const s of ss) { try { s.f(); } catch (e) { console.error(e); } }
    const ts = tweens.filter(w => !(skipKeep && w.keep)); ts.forEach(w => tweens.splice(tweens.indexOf(w), 1)); for (const w of ts) { try { w.upd(1); w.end && w.end(); } catch (e) { console.error(e); } }
  }
  function cancelAll() { sched.length = 0; tweens.length = 0; }

  /* ================= 상태 (서버가 알려 준 판 모습) ================= */
  const S = { layers: null, tl: '', pos: {}, alive: 0, start: 0, fresh: 0, round: 1, rounds: 1, revive: true, need: 2 };
  let round = null, phase = 'idle', pendingRound = null, started = true;
  function setServer(info) {
    if (!info) return;
    if (info.layers) S.layers = info.layers;
    for (const kk of ['tl', 'pos', 'alive', 'start', 'fresh', 'round', 'rounds', 'revive', 'need', 'tickets']) if (info[kk] !== undefined) S[kk] = info[kk];
  }
  const tlArr = s => Array.from(String(s || ''), ch => ch === '1' ? 1 : ch === '2' ? 2 : 0);
  // 판 전체를 이 상태로 맞춘다 (보호 중인 연출 · 막 부활한 친구는 건드리지 않음)
  function applyState(tl, pos, { keepAnim = true } = {}) {
    if (!S.layers) return;
    winter = wantWinter(); buildBoard(S.layers);
    const arr = tlArr(tl); if (arr.length === sb.n) { V.tl = arr; V.shake.clear(); V.bump.clear(); refreshAllCells(); }
    chars.forEach(c => {
      const cell = pos?.[c.pid];
      if (cell == null) { if (!(keepAnim && c.protect)) { showChar(c, false); c.cell = null; } return; }
      if (keepAnim && c.protect) return;
      placeOn(c, cell); c.hop = 0; c.sy = 1; c.lean = 0; c.spin = 0; c.gscale = 1; if (!c.vis) showChar(c, true);
    });
    hud();
  }
  const aliveIds = () => [...chars.values()].filter(c => c.vis);

  /* ================= 화면 틀 · 카메라 ================= */
  let DW = 1920, fs = 1, VW = 1920, VH = DH, OX = 0, OY = 0;
  function band(name) {
    const X0 = winter ? 356 : 300;   // 왼쪽은 HUD 칸 (겨울 스킨은 트리를 피해 조금 더 넓게)
    const b = name === 'q' ? { x: X0, y: 648, w: DW - X0 - 400, h: 420 }
      : name === 'rv' ? { x: X0, y: 134, w: DW - X0 - 392, h: DH - 134 }
        : { x: 0, y: 0, w: DW, h: DH };
    if (b.y <= 0) { b.y -= OY; b.h += OY; }
    if (b.y + b.h >= DH) b.h += OY * .85;
    if (b.x <= 0) { b.x -= OX; b.w += OX; }
    return b;   // (왼쪽 300px 은 HUD 칸 — 장면은 그 오른쪽에 맞춘다)
  }
  const camS = { pos: new T.Vector3(0, 24, 30), look: new T.Vector3(0, 3, 0), band: band('full'), fov: 32 };
  let camFrom = null, camGoal = null, camT = 0, camD = 0, camK = 4, camBand = 'full', camShake = 0;
  const snapCam = () => ({ pos: camS.pos.clone(), look: camS.look.clone(), band: { ...camS.band }, fov: camS.fov });
  function camTo(goalFn, d = 1, kk = 4) { camFrom = snapCam(); camGoal = goalFn; camT = 0; camD = d; camK = kk; }
  function applyCam() {
    const b = camS.band; cam.fov = camS.fov; cam.aspect = b.w / b.h;
    cam.setViewOffset(b.w, b.h, -(b.x + OX), -(b.y + OY), VW, VH); cam.updateProjectionMatrix();
    cam.position.copy(camS.pos);
    if (camShake > .001) cam.position.add(_sv.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(camShake));
    cam.lookAt(camS.look);
  }
  const BK = ['x', 'y', 'w', 'h'];
  function updCam(dt) {
    camShake = reducedMotion() ? 0 : camShake * Math.pow(.02, dt);
    if (!camGoal) return;
    const g = camGoal();
    if (camFrom && camT < camD) {
      camT += dt; const e = ease2(Math.min(1, camT / camD));
      camS.pos.lerpVectors(camFrom.pos, g.pos, e); camS.look.lerpVectors(camFrom.look, g.look, e); camS.fov = lerp(camFrom.fov, g.fov, e);
      for (const kk of BK) camS.band[kk] = lerp(camFrom.band[kk], g.band[kk], e);
      if (camT >= camD) camFrom = null;
    } else {
      const a = 1 - Math.exp(-dt * camK);
      camS.pos.lerp(g.pos, a); camS.look.lerp(g.look, a); camS.fov += (g.fov - camS.fov) * a;
      for (const kk of BK) camS.band[kk] += (g.band[kk] - camS.band[kk]) * a;
    }
    applyCam();
  }
  const _f = new T.Vector3(), _r = new T.Vector3(), _u = new T.Vector3(), _v = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const dirOf = (az, el) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  // 점들을 화면 칸(band)에 맞추는 카메라 (방향 dir 고정, 거리·과녁만 찾음)
  function fit(points, dir, b, fov = 32, mx = .88, my = .84, minD = 12, maxD = 90) {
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
  let focus = null;   // { pts, until } 붕괴·추락 때 그 자리로 다가가기
  const AZ = .2, EL = .9;   // 약 50° 내려다보기 (위층 타일에 아래층 친구가 덜 가리게)
  function overviewGoal(bandName, o = {}) {
    return () => {
      const b = band(bandName);
      const pts = [], mg = o.margin ?? 4.8;
      const list = o.pids ? o.pids.map(p => chars.get(p)).filter(Boolean) : aliveIds();
      for (const c of list) {
        pts.push(V3(c.x - mg, c.ground - .3, c.z - mg * .8), V3(c.x + mg, c.ground - .3, c.z - mg * .8), V3(c.x - mg, c.ground - .3, c.z + mg * .8), V3(c.x + mg, c.ground - .3, c.z + mg * .8), V3(c.x, c.ground + 3.6, c.z));   // 머리 위 이름표까지
      }
      if (!pts.length) { const R = sb ? sb.radii[L - 1] * 1.6 + 2 : 9, Y = sb ? (L - 1) * DY + 2 : 8; pts.push(V3(-R, 0, -R), V3(R, 0, -R), V3(-R, 0, R), V3(R, 0, R), V3(0, Y, 0)); }
      return fit(pts, dirOf(AZ, EL), b, 32, .9, bandName === 'q' ? .8 : .86, o.minD ?? 19);
    };
  }
  let goalMode = 'overview';
  function goalFn() {
    return () => {
      if (focus && nowMs() < focus.until) return overviewGoal(camBand, { pids: focus.pids, margin: focus.margin ?? 4, minD: focus.minD ?? 14 })();
      return overviewGoal(camBand)();
    };
  }
  let goalCache = null, goalAt = 0;
  const cachedGoal = () => { const t = nowMs(); if (!goalCache || t - goalAt > 140) { goalCache = goalFn()(); goalAt = t; } return goalCache; };
  function setCamBand(name, d = 1.0, kk = 3.2) { camBand = name; goalCache = null; camTo(cachedGoal, d, kk); }

  /* ================= 화면 위 글씨 (HUD) ================= */
  const hudEl = document.createElement('div'); hudEl.className = 'tl-hud'; ov.appendChild(hudEl);
  hudEl.innerHTML = `
    <div class="tl-chips">
      <div class="tl-chip rd"><small>라운드</small><b id="tlRd">1</b><i id="tlRds">/ 1</i></div>
      <div class="tl-chip al">${icon('users')}<small>살아 있어요</small><b id="tlAl">0</b><i id="tlSt">/ 0명</i></div>
      <div class="tl-chip fr">${icon('tile')}<small>남은 칸</small><b id="tlFr">0</b></div>
    </div>
    <div class="tl-layers" id="tlLayers"></div>`;
  const moveEl = document.createElement('div'); moveEl.className = 'tl-move'; moveEl.hidden = true;
  moveEl.innerHTML = `<div class="tm-l"><b id="tmLab">이동 시간!</b><small id="tmSub">맞힌 친구는 폰에서 칸을 눌러요</small></div><div class="tm-bar"><i id="tmFill"></i></div><div class="tm-n" id="tmN">0</div>`;
  const toastEl = document.createElement('div'); toastEl.className = 'tl-toasts';
  const sideEl = document.createElement('div'); sideEl.className = 'tl-side off';
  const bannerEl = document.createElement('div'); bannerEl.className = 'tl-banner';
  ov.append(moveEl, toastEl, bannerEl, sideEl);
  const $h = id => hudEl.querySelector('#' + id);
  const tmFill = moveEl.querySelector('#tmFill'), tmN = moveEl.querySelector('#tmN'), tmLab = moveEl.querySelector('#tmLab'), tmSub = moveEl.querySelector('#tmSub');
  let hudKey = '';
  function hud() {
    if (!sb) return;
    const live = aliveIds();
    let fresh = 0; const perL = Array.from({ length: L }, () => ({ left: 0, ppl: 0 }));
    for (let id = 0; id < V.tl.length; id++) { if (V.tl[id] === 0) fresh++; if (V.tl[id] !== 2) perL[layerOfCell(id)].left++; }
    for (const c of live) if (c.cell != null) perL[layerOfCell(c.cell)].ppl++;
    const key = [S.round, S.rounds, live.length, S.start, fresh, perL.map(p => p.left + ':' + p.ppl).join('|'), winter].join('/');
    renderSide();
    if (key === hudKey) return; hudKey = key;
    $h('tlRd').textContent = S.round; $h('tlRds').textContent = '/ ' + S.rounds;
    $h('tlAl').textContent = live.length; $h('tlSt').textContent = '/ ' + (S.start || live.length) + '명';
    $h('tlFr').textContent = fresh;
    const pal = PAL[winter ? 'winter' : 'summer'];
    $h('tlLayers').innerHTML = perL.map((p, l) => `<div class="tl-ly ${p.left ? '' : 'gone'} ${p.ppl ? 'on' : ''}"><i style="--c:${pal[Math.min(l, 3)]}"></i><b>${l === 0 && L > 1 ? '맨 위' : (l + 1) + '층'}</b><span>${p.ppl ? `<em>${p.ppl}</em>명` : ''}</span><small>${p.left ? p.left + '칸' : '사라짐'}</small></div>`).join('');
    liveCount = live.length;
  }
  let liveCount = 0, sideTop = 476, sideKey = '';
  // 오른쪽: 탈락해서 구경 중인 친구들 (부활권이 있으면 ♥ — 다음 판에 돌아와요)
  function renderSide() {
    const tk = new Set(S.tickets || []);
    const outs = [...chars.values()].filter(c => !c.vis && !c.protect && S.pos && S.layers && S.pos[c.pid] == null && started).sort((a, b) => (tk.has(b.pid) - tk.has(a.pid)) || a.idx - b.idx);
    const key = outs.map(c => c.pid + (tk.has(c.pid) ? '*' : '') + (c.data.online === false ? '~' : '')).join(',') + '|' + (S.revive ? 1 : 0) + '|' + (S.need || 2);
    sideEl.style.top = sideTop + 'px';
    if (key === sideKey) return; sideKey = key;
    if (!outs.length) { sideEl.classList.add('off'); return; }
    const max = outs.length > 18 ? 14 : 18;
    sideEl.classList.remove('off');
    sideEl.innerHTML = `<div class="ts-h">${icon('mood-sad')}구경 중<b>${outs.length}</b>명</div>
      <div class="ts-l">${outs.slice(0, max).map(c => `<span class="${tk.has(c.pid) ? 'tk' : ''}">${tk.has(c.pid) ? icon('heart') : ''}${esc(nameOf(c))}</span>`).join('')}${outs.length > max ? `<span class="more">외 ${outs.length - max}명</span>` : ''}</div>
      <div class="ts-n">${S.revive ? `${icon('heart')}연속 ${S.need || 2}문제를 맞히면 다시 돌아와요` : '탈락하면 끝이에요'}</div>`;
  }
  function toast(html, cls = '', ms = 2800) {
    const d = document.createElement('div'); d.className = 'tl-toast ' + cls; d.innerHTML = html; toastEl.appendChild(d);
    while (toastEl.children.length > 4) toastEl.firstChild.remove();
    setTimeout(() => d.remove(), ms);
  }
  function banner(html, cls = '', ms = 2200) {
    const d = document.createElement('div'); d.className = 'tl-bn ' + cls; d.innerHTML = html; bannerEl.innerHTML = ''; bannerEl.appendChild(d); setTimeout(() => d.remove(), ms);
  }
  function sticker(c, cls, html, ms = 1400) {
    const d = document.createElement('div'); d.className = 'tl-stk ' + cls; d.innerHTML = html; d.style.setProperty('--ms', ms + 'ms'); c.anchor.appendChild(d); setTimeout(() => d.remove(), ms + 50);
  }
  const nameOf = c => c?.data?.name || '친구';

  /* ================= 이동 시간 HUD ================= */
  let mv = null;   // { startsAt, endsAt, lastSec }
  function startMoveHud(r) {
    mv = { startsAt: r.moveStartsAt, endsAt: r.endsAt, lastSec: null, total: Math.max(1, r.endsAt - r.moveStartsAt), nm: (r.movers || []).filter(m => (m.walk?.length || m.jump?.length)).length };
    moveEl.hidden = false; moveEl.classList.remove('go', 'last', 'none'); tickMove();
  }
  function stopMoveHud() { mv = null; moveEl.hidden = true; }
  function tickMove() {
    if (!mv) return;
    const n = srvNow(), toStart = mv.startsAt - n, left = mv.endsAt - n;
    if (toStart > 0) {
      tmLab.textContent = '곧 이동 시간!'; tmSub.textContent = '맞힌 친구만 움직일 수 있어요'; tmFill.style.transform = 'scaleX(1)'; tmN.textContent = Math.ceil(toStart / 1000) > 9 ? '' : '';
      moveEl.classList.remove('go'); return;
    }
    if (!mv.nm) { tmLab.textContent = '아무도 못 움직여요'; tmSub.textContent = '제자리에 있으면 아래층으로!'; tmFill.style.transform = 'scaleX(0)'; tmN.textContent = ''; moveEl.classList.add('none'); return; }
    if (left <= 0) { tmLab.textContent = '점프!'; tmSub.textContent = ''; tmFill.style.transform = 'scaleX(0)'; tmN.textContent = '0'; return; }
    tmLab.textContent = '이동 시간!'; tmSub.textContent = '맞힌 친구는 폰에서 칸을 눌러요';
    moveEl.classList.add('go'); moveEl.classList.toggle('last', left <= 3000);
    tmFill.style.transform = `scaleX(${clamp(left / mv.total, 0, 1).toFixed(3)})`;
    const sec = Math.ceil(left / 1000); tmN.textContent = sec;
    if (sec !== mv.lastSec) { mv.lastSec = sec; if (sec <= 3 && sec > 0) sfx('tick', { n: sec }); }
  }

  /* ================= 라운드 연출 ================= */
  function clearMarks() { chars.forEach(c => { c.picked = false; c.answered = false; c.tag.classList.remove('ok', 'pick', 'stuck'); }); }
  function moodsReset() { chars.forEach(c => { if (c.vis && !c.protect) setMood(c, 'idle'); }); }

  function reveal(r) {
    const rd = r?.tile; if (!rd) return { ms: 0, done: Promise.resolve() };
    finishAll();
    round = rd; phase = 'move'; setServer(rd);
    applyState(rd.tl0 || rd.tl, rd.pos0 || rd.pos);
    clearMarks();
    const stuck = new Set(rd.stuck || []), mover = new Set((rd.movers || []).filter(m => m.walk?.length || m.jump?.length).map(m => m.pid));
    chars.forEach(c => {
      if (!c.vis) return;
      if (stuck.has(c.pid) || (round.movers && !mover.has(c.pid))) { setMood(c, 'sad'); c.tag.classList.add('stuck'); c.wob = 1; }
      else setMood(c, 'happy');
    });
    for (const pid of rd.picked || []) { const c = chars.get(pid); if (c) { c.picked = true; c.tag.classList.add('pick'); } }
    startMoveHud(rd);
    setCamBand('rv', 1.1, 3);
    hud();
    return { ms: 1100, done: new Promise(res => setTimeout(res, 1100)) };
  }
  function onPick(m) {
    const c = chars.get(m.pid); if (!c) return;
    c.picked = !!m.picked; c.tag.classList.toggle('pick', !!m.picked);
    if (m.picked && c.vis && phase === 'move') { c.hop = .22; c.av.bounce?.(.14); sfx('pop'); }
  }

  // ── 이동: 폴짝 (걷기는 작게 · 뛰어내리기는 아래층으로 큰 호) ──
  function onMoved(m) {
    if (!sb) return;
    finishAll();
    phase = 'jump'; stopMoveHud();
    const moves = m.moves || [];
    const prev1 = []; for (let id = 0; id < V.tl.length; id++) if (V.tl[id] === 1) prev1.push(id);
    if (!active) {   // 화면이 안 보이는 동안: 결과만 반영
      for (const mm of moves) { const c = chars.get(mm.pid); if (c) { placeOn(c, mm.to); if (!c.vis) showChar(c, true); } V.tl[mm.to] = 1; }
      if (sb) refreshAllCells(); return;
    }
    moodsReset(); sfx('whoosh');
    let first = true;
    for (const mm of moves) {
      const c = chars.get(mm.pid); if (!c) continue;
      const jump = mm.kind === 'jump', delay = rnd(0, .22), dur = jump ? 1.0 : .7, H = jump ? 2.2 : 1.05;
      const A = cellTop(mm.from), B = cellTop(mm.to);
      c.protect = true; setMood(c, 'happy');
      tween(delay, dur, p => {
        const ex = ease2(p), ey = jump ? p : ex;
        c.x = lerp(A.x, B.x, ex); c.z = lerp(A.z, B.z, ex);
        c.ground = lerp(A.y, B.y, ey); c.y = c.ground; c.hop = 4 * H * p * (1 - p);
        c.sy = p < .16 ? 1 - .22 * Math.sin(p / .16 * Math.PI / 2) : p > .9 ? 1 - .2 * Math.sin((p - .9) / .1 * Math.PI) : 1 + .12 * Math.sin((p - .16) / .74 * Math.PI);
        c.lean = clamp((B.x - A.x) * .06, -.3, .3) * Math.sin(p * Math.PI);
      }, () => {
        placeOn(c, mm.to); c.hop = 0; c.sy = 1; c.lean = 0; c.protect = false;
        c.av.bounce?.(.38); setMood(c, 'idle');
        setCellState(mm.to, 1); V.bump.set(mm.to, { t0: nowMs() });
        dustRing(B.x, B.y + .05, B.z, 7, .8); sfx('land');
        if (jump) camShake = Math.max(camShake, .12);
        hud();
      });
      if (first) { first = false; }
    }
    // 이어서 붕괴할 칸 (지금 밟힌 칸 전부 — 방금 도착한 칸은 빼고)을 서서히 떨리게 + 점멸이 빨라진다
    const t0 = nowMs() + 650;
    at(650, () => {
      for (const id of prev1) { if (V.tl[id] === 1 && !V.shake.has(id)) V.shake.set(id, { t0: nowMs(), amp: tn => clamp((tn - t0 - 400) / 900, .25, 1.3) }); }
      sfx('crack');
    });
  }

  // ── 붕괴: 떨림 → 조각 → 추락 · 탈락 ──
  function onCollapse(m) {
    if (!sb) { setServer(m); return; }
    finishAll();
    phase = 'collapse'; stopMoveHud(); setServer(m);
    const gone = m.gone || [], falls = m.falls || [], outs = new Set((m.out || []).map(o => o.pid));
    const finalTl = m.tl, finalPos = m.pos;
    const prevLeft = layerLeft();
    if (!active) { applyState(m.tl, m.pos, { keepAnim: false }); return; }
    const delay = V.shake.size ? .22 : .55;
    // 떨림 (아직 안 떨던 칸)
    const tS = nowMs();
    for (const id of gone) if (!V.shake.has(id)) V.shake.set(id, { t0: tS, amp: tn => clamp(.4 + (tn - tS) / 500, .4, 1.4) });
    sfx('crack');
    // 제자리인 친구: 으아~
    const fallers = falls.map(f => ({ ...f, c: chars.get(f.pid) })).filter(f => f.c);
    for (const f of fallers) { f.c.protect = true; setMood(f.c, 'wow'); f.c.wob = 1; if (fallers.length <= 4) sticker(f.c, 'aah', '으아~!', 1300); }
    if (fallers.length) sfx('wrong');
    // 카메라: 떨어지는 자리로 다가가기
    if (fallers.length) { focus = { pids: fallers.map(f => f.pid), until: nowMs() + 2100, margin: 5.4, minD: 16 }; goalCache = null; camK = 3.2; }
    // 조각나며 사라짐
    at(delay * 1000, () => {
      for (const id of gone) { spawnChunks(id); V.shake.delete(id); V.tl[id] = 2; writeCell(id, nowMs()); }
      ims.forEach(im => { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; });
      shadowDirty = true; sfx('fall'); camShake = Math.max(camShake, gone.length > 8 ? .22 : .12);
      hud();
      // 떨어지기 시작
      if (outs.size > 3) toast(`${icon('arrow-down')}<b>${outs.size}명</b> 탈락!`, 'out');
      for (const f of fallers) {
        const c = f.c, A = { x: c.x, y: c.y, z: c.z }, out = f.to == null;
        const B = out ? { x: A.x + rnd(-.6, .6), y: cellY[f.from] - 30, z: A.z + rnd(-.3, .8) } : cellTop(f.to);
        const dist = A.y - B.y, dur = out ? 2.3 : Math.sqrt(2 * dist / GRAV) + .06;
        if (out) { sfx('out'); if (outs.size <= 3) toast(`${icon('arrow-down')}<b>${esc(nameOf(c))}</b> 탈락!`, 'out'); if (outs.size <= 4) sticker(c, 'bye', '탈락!', 1800); }
        c.wob = 0;
        tween(0, dur, p => {
          if (out) { const e = p * p; c.y = lerp(A.y, B.y, e); c.x = lerp(A.x, B.x, p); c.z = lerp(A.z, B.z, p); c.spin = p * 5; c.gscale = 1 - .25 * p; }
          else { const e = p * p; c.y = lerp(A.y, B.y, e); c.x = lerp(A.x, B.x, e); c.z = lerp(A.z, B.z, e); }
          c.ground = out ? A.y : lerp(A.y, B.y, p > .9 ? 1 : 0); c.sy = 1 + .15 * p; c.hop = 0;
        }, () => {
          if (out) { showChar(c, false); c.cell = null; c.protect = false; c.spin = 0; c.gscale = 1; return; }
          placeOn(c, f.to); c.hop = 0; c.sy = 1; c.spin = 0; c.protect = false;
          c.av.bounce?.(.55); setMood(c, 'sad', 1300);
          setCellState(f.to, 1); V.bump.set(f.to, { t0: nowMs() });
          dustRing(B.x, B.y + .05, B.z, 11, 1.15); sparkleBurst(B.x, B.y + .5, B.z, 5); sfx('land'); camShake = Math.max(camShake, .3);
          hud();
        });
      }
    });
    // 마무리: 서버 상태로 확정 · 안내
    at(delay * 1000 + 2500, () => {
      for (const c of chars.values()) if (c.vis && c.mood === 'wow') setMood(c, 'idle');
    });
    at(delay * 1000 + 1500, () => {
      const outsN = outs.size;
      if (outsN) toast(`${icon('users')}남은 친구 <b>${m.alive}</b>명`, 'info', 2400);
      const left = layerLeft();
      for (let l = 0; l < L; l++) if (prevLeft[l] > 0 && left[l] === 0) { banner(`${icon('stack-2')}${l === 0 && L > 1 ? '맨 위' : (l + 1) + '층'}이 모두 사라졌어요!`, 'layer', 2400); sfx('rankup'); break; }
      if (m.alive <= 3 || m.fresh <= Math.max(6, m.alive * 2)) bgmFn('climax');
      applyState(finalTl, finalPos);   // 서버 상태로 확정 (조각·흔들림 정리, 칸 상태 맞춤)
      phase = 'done'; hud();
    });
    at(delay * 1000 + 2300, () => { focus = null; goalCache = null; camK = 3; });
  }
  const layerLeft = () => { const a = new Array(L).fill(0); for (let id = 0; id < V.tl.length; id++) if (V.tl[id] !== 2) a[layerOfCell(id)]++; return a; };

  // ── 부활: 맨 아래층에 폴짝 등장 ──
  function onRevive(m) {
    if (!sb) { setServer(m); return; }
    setServer(m);
    const list = m.revived || [];
    if (!active) { applyState(m.tl, m.pos); return; }
    let any = false;
    for (const rv of list) {
      const c = chars.get(rv.pid); if (!c) continue; any = true;
      const B = cellTop(rv.cell);
      c.protect = true; placeOn(c, rv.cell); showChar(c, true); setMood(c, 'happy');
      if (V.tl[rv.cell] !== 1) setCellState(rv.cell, 1);
      c.gscale = .01; c.hop = 0;
      tween(rnd(0, .35), .85, p => { c.gscale = easeOut(Math.min(1, p * 1.6)); c.hop = 4 * 2.4 * p * (1 - p); c.sy = p > .88 ? 1 - .2 * Math.sin((p - .88) / .12 * Math.PI) : 1 + .1 * Math.sin(p * Math.PI); }, () => {
        c.gscale = 1; c.hop = 0; c.sy = 1; c.protect = false; c.av.bounce?.(.4); setMood(c, 'happy', 1200);
        dustRing(B.x, B.y + .05, B.z, 8, .9); sparkleBurst(B.x, B.y + 1, B.z, 10); V.bump.set(rv.cell, { t0: nowMs() });
      }, { keep: true });
      toast(`${icon('heart')}<b>${esc(nameOf(c))}</b> 부활!`, 'rev'); sticker(c, 'back', '부활!', 1800);
    }
    if (any) { sfx('boost'); focus = { pids: list.map(r => r.pid), until: nowMs() + 1800, margin: 5.4, minD: 16, keep: true }; goalCache = null; }
    hud();
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  /* ================= 단계 ================= */
  function question({ restore = false, n = 0, total = 0 } = {}) {
    if (n) S.round = n; if (total > 0) S.rounds = total;
    if (restore && pendingRound) { const r = pendingRound; pendingRound = null; return resumeRound(r); }
    finishAll(true); if (!focus?.keep) focus = null; phase = 'question'; round = null; stopMoveHud(); clearMarks();
    applyState(S.tl, S.pos); moodsReset();
    sideTop = 476; sideKey = '';
    setCamBand('q', restore ? 0 : 1.0, 3);
    hud();
  }
  function resumeRound(r) {
    finishAll(); focus = null; round = r; phase = r.phase === 'done' ? 'done' : r.phase === 'jump' ? 'jump' : 'move'; clearMarks();
    setServer(r);
    if (r.phase === 'done') applyState(r.tl, r.pos);
    else if (r.phase === 'jump') {
      const tl = tlArr(r.tl0), pos = { ...r.pos0 };
      for (const mm of r.moves || []) { pos[mm.pid] = mm.to; tl[mm.to] = 1; }
      applyState(tl.join(''), pos);
    } else applyState(r.tl0 || r.tl, r.pos0 || r.pos);
    const stuck = new Set(r.stuck || []);
    chars.forEach(c => { if (!c.vis) return; if (r.phase === 'move') { if (stuck.has(c.pid)) { setMood(c, 'sad'); c.tag.classList.add('stuck'); } else setMood(c, 'happy'); } else setMood(c, 'idle'); });
    for (const pid of r.picked || []) { const c = chars.get(pid); if (c) { c.picked = true; c.tag.classList.add('pick'); } }
    if (r.phase === 'move') startMoveHud(r); else stopMoveHud();
    setCamBand('rv', 0, 3);
    hud();
  }
  function countdown() {
    finishAll(); focus = null; phase = 'countdown'; round = null; stopMoveHud(); clearMarks();
    applyState(S.tl, S.pos);
    sideTop = 476; sideKey = '';
    // 친구들이 하나씩 통통 나타난다
    let i = 0;
    chars.forEach(c => {
      if (!c.vis) return; c.protect = true; c.gscale = .01;
      tween(.08 * (i++ % 18) + rnd(0, .15), .6, p => { c.gscale = easeOut(Math.min(1, p * 1.5)); c.hop = 4 * .7 * p * (1 - p); }, () => { c.gscale = 1; c.hop = 0; c.protect = false; c.av.bounce?.(.3); });
    });
    const g0 = overviewGoal('full')(); camS.pos.copy(g0.pos).add(_sv.set(0, 5, 9)); camS.look.copy(g0.look); camS.fov = g0.fov; Object.assign(camS.band, g0.band); applyCam();
    setCamBand('full', 2.6, 3);
    hud();
  }
  function after(bottom) { sideTop = Math.max(40, Math.min(760, bottom || 476)); sideKey = ''; renderSide(); }
  function restore(info, { phase: ph = 'question', round: rd = null } = {}) {
    setServer(info);
    pendingRound = ph === 'reveal' && rd ? rd : null;
    if (S.layers) { winter = wantWinter(); buildBoard(S.layers); applyState(S.tl, S.pos); }
  }

  /* ================= 그리기 ================= */
  let raf = 0, lastR = 0, clock = 0, active = false, disposed = false, prFactor = 1, frames = [], fps = 30, tagT = 0, shadowT = 0, wCheck = 0;
  const stats = { n: 0, sum: 0 };
  const v3 = new T.Vector3();
  const qLevels = () => { prFactor = [1, .8, .8, .66, .55][Math.min(4, Q.lv)]; k.outline.visible = Q.lv >= 2 ? false : outlineWas; };
  function resize() {
    const W = window.innerWidth || root.clientWidth || 1920, H = window.innerHeight || root.clientHeight || DH;
    DW = window.__frameW === 1440 ? 1440 : 1920;
    fs = window.__frameScale || Math.min(W / DW, H / DH);
    VW = W / fs; VH = H / fs; OX = (VW - DW) / 2; OY = (VH - DH) / 2;
    ov.style.width = DW + 'px';
    ov.style.transform = `translate(${((W - DW * fs) / 2).toFixed(2)}px,${((H - DH * fs) / 2).toFixed(2)}px) scale(${fs})`;
    const pr = Math.max(.5, Math.min(1.5, window.devicePixelRatio || 1) * prFactor);
    renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
    goalCache = null; chars.forEach(c => { c.tagW = null; }); applyCam();
  }
  let rzRaf = 0;
  const onResize = () => { cancelAnimationFrame(rzRaf); rzRaf = requestAnimationFrame(resize); };
  function frame(tnow) {
    raf = 0; if (disposed || !active || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if ((window.__frameScale && window.__frameScale !== fs) || (window.__frameW || 1920) !== DW) resize();
    if (fps < 60 && tnow - lastR < 1000 / fps - 4) return;
    let dt = lastR ? (tnow - lastR) / 1000 : 1 / 60; lastR = tnow; const rdt = Math.min(dt, .2); dt = Math.min(dt, .1);
    clock += dt;
    try { step(dt, rdt); } catch (e) { console.error('[tile]', e); }
    if (shadowDirty && (tnow - shadowT > 90)) { shadowDirty = false; shadowT = tnow; renderer.shadowMap.needsUpdate = true; }
    try { renderer.render(scene, cam); } catch (e) { console.error('[tile render]', e); }
    try { overlay(rdt); } catch (e) { }
    if (!high) {
      frames.push(rdt);
      if (frames.length >= 24) {
        const avg = frames.reduce((a, b) => a + b) / frames.length; frames = [];
        if (avg > 1 / 22 && Q.lv < 4) { Q.lv++; saveQ(); qLevels(); resize(); console.info('[tile] 화질 낮춤', Q.lv, (avg * 1000).toFixed(1) + 'ms'); }
      }
    }
    stats.n++; stats.sum += rdt;
  }
  const _bm = new T.Matrix4(), _bq = new T.Quaternion(), _bs = new T.Vector3(), _bp = new T.Vector3();
  function step(dt, rdt) {
    const tnow = nowMs();
    fps = phase === 'question' || phase === 'countdown' ? 30 : 60;
    stepTimeline(tnow);
    tickCells(tnow);
    tickParts(dt);
    tickMove();
    if (wCheck < tnow) { wCheck = tnow + 1000; const w = wantWinter(); if (w !== winter && S.layers) { winter = w; boardKey = ''; buildBoard(S.layers); applyState(S.tl, S.pos); } }
    let bi = 0;
    chars.forEach(c => {
      if (!c.vis) return;
      if (c.moodUntil && tnow > c.moodUntil) setMood(c, 'idle');
      // 제자리 친구는 불안하게 달달달
      const wob = c.wob ? Math.sin(clock * 38 + c.ph) * .035 * (phase === 'collapse' ? 2.4 : 1) : 0;
      c.root.position.set(c.x + wob, c.y + c.hop, c.z);
      const gs = c.gscale;
      c.holder.scale.set(gs / Math.sqrt(c.sy), gs * c.sy, gs / Math.sqrt(c.sy));
      c.holder.rotation.z = c.lean + (c.wob ? Math.sin(clock * 30 + c.ph) * .09 : 0); c.holder.rotation.y = c.spin;
      c.av.tick(dt, clock);
      // 바닥 그림자
      const hh = clamp(c.y + c.hop - c.ground, 0, 6), sc = gs * Math.max(.35, 1 - hh * .12);
      if (c.y + c.hop > -8 && c.gscale > .05 && !(phase === 'collapse' && c.y < c.ground - .5 && c.cell == null)) { _bq.identity(); _bp.set(c.x, c.ground + .035, c.z); _bs.set(sc, 1, sc); _bm.compose(_bp, _bq, _bs); blobIM.setMatrixAt(bi++, _bm); }
    });
    blobIM.count = bi; blobIM.instanceMatrix.needsUpdate = true;
    // 멀리 있으면 캐릭터 외곽선을 끈다
    const olD = liveCount > 20 ? 30 : liveCount > 12 ? 42 : 60;   // 친구가 많으면 작게 보이니 외곽선은 가까운 친구만 (그리기 삼각형 절반)
    chars.forEach(c => { if (!c.vis) return; const d = cam.position.distanceTo(c.root.position), on = c.olOn ? d < olD + 3 : d < olD; if (on !== c.olOn) { c.olOn = on; c.avOl.forEach(o => { o.visible = on; }); } });
    updCam(rdt);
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
    const n = liveCount;
    ov.classList.toggle('dense', n > 16); ov.classList.toggle('many', n > 24);
    placed.length = 0;
    vis.sort((a, b) => b.sy2 - a.sy2 || a.idx - b.idx);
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
  const onVis = () => { if (!document.hidden && active && !raf && !disposed) { lastR = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(onResize); ro.observe(root); window.addEventListener('resize', onResize);
  qLevels(); resize();

  // ── 미리 준비: 모든 재질·효과를 한꺼번에 컴파일 + 그림자 한 번 굽기 ──
  let warmP = null, baked = false, prepared = false;
  function warm(sub) {
    let p = null;
    const was = [chunkIM.visible, puffIM.visible]; chunkIM.visible = puffIM.visible = true; chunkDraw = true; chunkIM.count = CHUNK_MAX; puffIM.count = PUFF_MAX;
    // 조각·먼지·그림자를 잠깐 보이게 해 한꺼번에 컴파일
    const bc = blobIM.count; blobIM.count = Math.max(1, bc);
    try { p = renderer.compileAsync ? renderer.compileAsync(sub || scene, cam, scene) : (renderer.compile(sub || scene, cam, scene), null); } catch (e) { console.warn('[tile.warm]', e); }
    finally { chunkIM.visible = was[0]; puffIM.visible = was[1]; blobIM.count = bc; chunkDraw = false; chunkIM.count = 0; puffIM.count = 0; }
    const seen = new Set(); (sub || scene).traverse(o => { const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => ['map', 'gradientMap'].forEach(kk => { const t = m[kk]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { } } })); });
    return Promise.resolve(p).catch(() => { });
  }

  /* ================= 밖으로 ================= */
  const api = {
    get active() { return active; },
    get phase() { return phase; },
    setInfo(info) { if (info) setServer(info); },
    // 학생 목록 (들어오고 나감 · 이름·접속 바뀜). 새 친구는 컴파일이 끝날 때까지 숨겨 둔다
    setPlayers(list = []) {
      const seen = new Set(), fresh = [];
      for (const d of list) {
        if (!d || !d.pid) continue; seen.add(d.pid);
        let c = chars.get(d.pid);
        if (!c) { c = buildChar(d); fresh.push(c); }
        else {
          const ak = a => JSON.stringify(a || {});
          if (ak(c.data.avatar) !== ak(d.avatar)) {
            const vis = c.vis, cell = c.cell; c.av.dispose(); c.holder.clear();
            c.av = buildAvatar(T, d.avatar || {}); soften(T, c.av.group); c.av.group.scale.setScalar(CH); c.holder.add(c.av.group); try { bakeAvatar(c.av, bakeShared); } catch (e) { }
            c.avOl = []; c.av.group.traverse(o => { if (o.userData.ol) c.avOl.push(o); }); c.topY = (c.av.height || 1.4) * CH + .25; fresh.push(c); c.vis = vis; c.cell = cell;
          }
          c.data = { ...c.data, ...d }; updTag(c);
        }
      }
      chars.forEach(c => { if (!seen.has(c.pid)) removeChar(c); });
      // 게임 중 늦게 온 친구는 칸이 없다 (구경만) — 상태에 있으면 놓는다
      if (S.layers && S.pos) chars.forEach(c => { const cell = S.pos[c.pid]; if (cell != null && !c.vis && !c.protect) { placeOn(c, cell); showChar(c, active); c.root.visible = active; } });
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
      hud();
    },
    // 대기실에서 미리: 판·친구·효과를 다 만들고 컴파일 (화면에는 아직 안 보임)
    async prepare(cfg) {
      await (warmP || Promise.resolve());
      if (prepared) return; prepared = true;
      if (!sb) { winter = wantWinter(); buildBoard([3, 4, 5]); }
      // 친구들을 맨 위 층 칸에 잠깐 세워 컴파일에 포함
      const tmp = [], top = sb.layers[0].n; let i = 0;
      chars.forEach(c => { if (!c.vis) { placeOn(c, (i++ * 2) % top); c.root.visible = true; tmp.push(c); } });
      spawnChunks(0); puff(0, 0, 0, .3, 0, 0, 0, .01);
      baked = false; applyCam();
      await warm();
      try { renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); } catch (e) { }
      tmp.forEach(c => { c.root.visible = false; c.cell = null; });
      chunks.forEach(c => { c.life = 0; }); puffs.forEach(q => { q.life = 0; });
      for (let j = 0; j < CHUNK_MAX; j++) chunkIM.setMatrixAt(j, ZERO); chunkIM.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < PUFF_MAX; j++) puffIM.setMatrixAt(j, ZERO); puffIM.instanceMatrix.needsUpdate = true;
      baked = true;
    },
    show() {
      if (active || disposed) return;
      active = true; root.style.visibility = '';
      resize();
      chars.forEach(c => { if (c.cell != null || S.pos?.[c.pid] != null) { if (c.cell == null) placeOn(c, S.pos[c.pid]); showChar(c, true); } });
      lastR = 0; if (!raf) raf = requestAnimationFrame(frame);
      hud();
    },
    hide() { active = false; root.style.visibility = 'hidden'; cancelAnimationFrame(raf); raf = 0; cancelAll(); },
    countdown, question, reveal, after, restore,
    onPick, onMoved, onCollapse, onRevive,
    markAnswered(pid) { const c = chars.get(pid); if (c) { c.answered = true; c.tag.classList.add('ok'); } },
    itemFx(pid, item) { const c = chars.get(pid); if (!c) return; sticker(c, 'item', item === 'double' ? `${icon('multiplier-2x')}더블!` : icon('sparkles'), 1800); },
    screenPos(pid) { const c = chars.get(pid); if (!c || c.sx == null || !active) return null; return { x: c.sx * fs, y: c.sy2 * fs }; },
    stats() { const r = renderer.info; return { fps: stats.n ? stats.n / stats.sum : 0, frames: stats.n, calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length, q: Q.lv, pr: renderer.getPixelRatio(), chars: chars.size, cells: sb?.n || 0, layers: L }; },
    resetStats() { stats.n = 0; stats.sum = 0; },
    // 점검용: 다음 장면으로 바로 (finishAll)
    _dbg: { get S() { return S; }, get V() { return V; }, chars, finishAll, get round() { return round; } },
    dispose() {
      if (disposed) return; disposed = true; active = false; cancelAll(); cancelAnimationFrame(raf); cancelAnimationFrame(rzRaf);
      ro.disconnect(); window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
      try {
        chars.forEach(c => { try { c.av.dispose(); } catch (e) { } });
        ims.forEach(im => im.dispose()); chunkIM.dispose(); puffIM.dispose(); if (blobIM) blobIM.dispose();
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
