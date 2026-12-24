// live3d-core.js — 실시간 3D 캐릭터 무대 (선생님 화면). 불러오는 쪽: /clay/live3d.js (window.LIVE3D)
// 게임은 지금처럼 2D 화면 좌표로 자리를 계산하고, 캐릭터만 이 층(투명 WebGL 캔버스)이 3D 로 그린다.
//   배경(구운 3D 그림·2D) = 게임 캔버스 / 캐릭터 = 이 캔버스 / 이름표·효과 = 위 2D 캔버스(overlay)
// 화면 좌표 → 세계: 게임이 준 카메라에서 바닥(y=0)으로 광선을 쏴 맞춘다. 그래서 정사영·원근 카메라 모두 같은 방식.
import * as T from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { clayLook, clayKit, buildAvatar, randomAvatar } from './clay.js';
import { H3 } from './backdrop3d.js';
import { makeMotion } from './motion.js';
import { optimizeAvatar } from './live.js';
import { lookOn, soften } from './looks.js';

// 화질 단계: 그림 배율, 그림자
const LEVELS = [
  { scale: 1, shadow: 2048, soft: true },
  { scale: .85, shadow: 1024, soft: true },
  { scale: .7, shadow: 1024, soft: false },
  { scale: .6, shadow: 0 },
];

export function create(opts) {
  const { under, camera, light, shadow = {}, debug = false } = opts;
  const gl = document.createElement('canvas'), ov = document.createElement('canvas');
  const css = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:block';
  const look = typeof light === 'string' || (light && light.look) ? light : null;   // 시안과 같은 빛 묶음(looks.js). 함수면 예전 방식(구운 배경이 없을 때)
  gl.style.cssText = css + (look ? '' : ';filter:saturate(1.06) contrast(1.03)'); ov.style.cssText = css;
  if (opts.z != null) { gl.style.zIndex = opts.z; ov.style.zIndex = opts.z; }
  under.insertAdjacentElement('afterend', gl); gl.insertAdjacentElement('afterend', ov);
  const octx = ov.getContext('2d');

  const renderer = new T.WebGLRenderer({ canvas: gl, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const L = clayLook(T, renderer, scene, RoomEnvironment, { shadow: true, shadowSize: 2048 });
  scene.add(L.sun.target);
  if (look) lookOn(T, renderer, L, look); else if (light) light(L, T);
  const sunDir = L.sun.position.clone().normalize();
  // 그림자 받는 투명 바닥 (구운 배경 위에 그림자만 얹힘)
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: shadow.opacity ?? .26, color: new T.Color(shadow.color || '#3a1a10') }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = shadow.y ?? 0; ground.receiveShadow = true; ground.renderOrder = -1; scene.add(ground);
  const noSun = !!look && shadow.opacity === 0;   // 바닥 그림자를 게임이 직접 그리는 곳(시상식)


  let W = 0, H = 0, DPR = 1, camKey = '', cam = null, lvl = 0;
  const actors = new Map(), queue = [], failedBuild = new WeakSet();
  const contact = look && !noSun ? contactShadow(shadow) : null;
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), v2 = new T.Vector2(), hit = new T.Vector3(), tmp = new T.Vector3();
  const stats = { fps: 60, frames: 0, t0: performance.now(), slow: 0, bad: 0, last: performance.now(), drawn: 0 };
  const api = { on: true, level: 0, octx, gl, ov, stats, actors, scene, T };

  function applyLevel() {
    const Lv = LEVELS[lvl];
    renderer.setPixelRatio(DPR * Lv.scale);
    renderer.setSize(W, H, false);
    const shOn = Lv.shadow > 0;
    const type = Lv.soft || look ? T.PCFSoftShadowMap : T.PCFShadowMap, size = look ? L.sun.shadow.mapSize.x : Lv.shadow;   // 새 빛의 그림자 크기는 hug 가 정함
    if (renderer.shadowMap.enabled !== shOn || (shOn && renderer.shadowMap.type !== type)) {
      renderer.shadowMap.enabled = shOn; renderer.shadowMap.type = type;
      scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; });
    }
    if (shOn && L.sun.shadow.mapSize.x !== size) { L.sun.shadow.mapSize.set(size, size); if (L.sun.shadow.map) { L.sun.shadow.map.dispose(); L.sun.shadow.map = null; } }
    ground.visible = shOn && !noSun;
    api.level = lvl;
  }
  // 해 그림자 상자를 지금 화면에 보이는 바닥에 맞춤
  function fitShadow() {
    if (look) { box.r = 0; return; }   // 새 빛: 매 장면 캐릭터가 선 자리에 맞춤 (hug)
    const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([x, y]) => { v2.set(x, y); ray.setFromCamera(v2, cam); return ray.ray.intersectPlane(plane, new T.Vector3()) || new T.Vector3(); });
    const c = new T.Vector3(); let r = 4;
    // 화면 가운데 아래쪽 바닥을 중심으로, 너무 먼 곳(수평선 근처)은 잘라냄
    pts.forEach((p) => c.add(p)); c.divideScalar(pts.length);
    pts.forEach((p) => { r = Math.max(r, Math.min(shadow.maxR ?? 30, p.distanceTo(c))); });
    const sc = L.sun.shadow.camera, far = shadow.dist ?? 40;
    L.sun.target.position.copy(c); L.sun.position.copy(c).addScaledVector(sunDir, far);
    sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = .5; sc.far = far * 2.2; sc.updateProjectionMatrix();
    const sh = L.sun.shadow; sh.radius = 4; sh.bias = -.0005; sh.normalBias = .03;
  }

  // 그림자 상자·그림자 받는 바닥을 캐릭터가 모인 곳에만 맞춤 (화면 전체를 계산하지 않아 가볍고, 그림자는 더 곱다)
  // 상자는 모자라거나 너무 클 때만 다시 잡는다: 매번 바꾸면 그림자 가장자리가 자글거림
  const box = { x: 0, z: 0, r: 0 };
  function hug() {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0, top = 0;
    for (const a of actors.values()) { if (!a.seen || !a.api || !a.api.group.visible) continue; const p = a.api.group.position, t = a.api.group.scale.x * a.h0; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); h = Math.max(h, t); top = Math.max(top, p.y + t); }
    if (!h) { if (contact) contact.count = 0; return; }
    const len = top * Math.hypot(sunDir.x, sunDir.z) / sunDir.y, sx = -sunDir.x / Math.hypot(sunDir.x, sunDir.z), sz = -sunDir.z / Math.hypot(sunDir.x, sunDir.z);   // 그림자가 뻗는 길이·쪽
    if (contact) contact.fit();
    if (!ground.visible && !noSun) return;
    const gx0 = x0 + Math.min(0, sx * len) - h, gx1 = x1 + Math.max(0, sx * len) + h, gz0 = z0 + Math.min(0, sz * len) - h, gz1 = z1 + Math.max(0, sz * len) + h;
    ground.scale.set((gx1 - gx0) / 400, (gz1 - gz0) / 400, 1); ground.position.set((gx0 + gx1) / 2, ground.position.y, (gz0 + gz1) / 2);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, need = Math.min(shadow.maxR ?? 30, Math.hypot(x1 - x0, z1 - z0) / 2 + top * 1.05), off = Math.hypot(cx - box.x, cz - box.z);
    if (box.r && need + off <= box.r && box.r < need * 1.7 + .01) return;
    box.x = cx; box.z = cz; box.r = need * 1.15;
    const sc = L.sun.shadow.camera, far = box.r * 2 + top * 2, sh = L.sun.shadow;
    L.sun.target.position.set(cx, top * .4, cz); L.sun.position.copy(L.sun.target.position).addScaledVector(sunDir, far);
    sc.left = sc.bottom = -box.r; sc.right = sc.top = box.r; sc.near = .1; sc.far = far * 2.2; sc.updateProjectionMatrix();
    // 그림자 그림 한 점 = 캐릭터 키의 2% 안팎: 너무 촘촘하면 가장자리가 칼같고(시안은 부드러운 해), 성기면 뭉개짐
    const want = box.r * 2 / (h * .02), size = want > 1400 ? 2048 : want > 700 ? 1024 : 512, texel = box.r * 2 / size;
    if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); if (sh.map) { sh.map.dispose(); sh.map = null; } }
    sh.bias = -.0004; sh.normalBias = texel * 2;
  }
  // 발밑 접촉 그늘: 모든 캐릭터를 한 번에 그린다(그리기 1번). 뜨면 작고 옅어짐
  function contactShadow(o) {
    const MAX = 128, mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { c: { value: new T.Color(o.color || '#3a1a10').convertLinearToSRGB() }, k: { value: o.contact ?? .5 } },
      vertexShader: 'varying vec2 p; varying float a; void main(){ p = position.xy; a = instanceMatrix[1][1]; vec4 t = instanceMatrix[3]; gl_Position = projectionMatrix * viewMatrix * vec4(t.x + p.x * instanceMatrix[0][0], t.y, t.z + p.y * instanceMatrix[2][2], 1.); }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 p; varying float a; void main(){ float d = 1. - min(1., length(p)); gl_FragColor = vec4(c, k * a * d * d * (3. - 2. * d)); }', side: T.DoubleSide });
    const im = new T.InstancedMesh(new T.PlaneGeometry(2, 2), mat, MAX), m4 = new T.Matrix4(); im.frustumCulled = false; im.renderOrder = -1; im.count = 0; scene.add(im);
    const y = (o.y ?? 0) + .003, l = Math.hypot(sunDir.x, sunDir.z), dx = -sunDir.x / l * .06, dz = -sunDir.z / l * .06;
    im.fit = () => { let n = 0;
      for (const a of actors.values()) { if (!a.seen || !a.api || !a.api.group.visible || !a.px || n >= MAX) continue;
        const h = a.api.group.scale.x * a.h0, up = Math.max(0, a.lu || 0) / a.h0, q = 1 / (1 + up * 1.6);
        m4.makeScale(h * .56 * q, (a.ghost || 1) * q * q, h * .46 * q).setPosition(a.px.x + dx * h, y, a.px.z + dz * h); im.setMatrixAt(n++, m4); }
      im.count = n; im.instanceMatrix.needsUpdate = true; };
    return im;
  }

  /** 화면 (x, y px) 의 바닥 점 + 그 자리의 '세로 1칸 = 몇 px' */
  function groundAt(x, y) {
    v2.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(v2, cam);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    tmp.copy(hit).y += 1; tmp.project(cam);
    const py = (-tmp.y + 1) / 2 * H, dy = Math.max(1e-3, y - py);
    return { p: hit.clone(), dy };
  }

  function build(a) {
    const spec = a.av || randomAvatar();
    const av = buildAvatar(T, spec, { teamColor: a.team });
    av.group.traverse((m) => { if (m.isMesh && !m.material?.transparent) { m.castShadow = true; m.receiveShadow = true; } });
    av.setMood(a.mood || 'idle');
    if (look) { soften(T, av.group); av.group.updateMatrixWorld(true); const k = clayKit(T), S = k.sph(20); av.group.traverse((m) => { if (!m.isMesh || m.geometry !== S) return; const w = m.getWorldScale(tmp), r = Math.max(w.x, w.y, w.z); if (r < .2) m.geometry = k.sph(r < .13 ? 11 : 14); }); }   // 눈·볼·발 같은 작은 공은 덜 촘촘하게 (화면에서는 같아 보임)
    try { optimizeAvatar(T, av, { mood: a.mood || 'idle' }); } catch (e) { console.warn('[LIVE3D] optimize', e); }
    if (look) { // 몸통·팔·큰 소품만 그림자를 만든다. 눈·볼·입·반짝이 별·발은 몸 그림자(발은 발밑 그늘)에 묻히는데 그리기만 늘어남
      av.group.traverse((m) => { if (!m.isMesh || !m.castShadow) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (m.material.isMeshBasicMaterial || m.userData.ph != null || m.geometry.boundingSphere.radius * m.getWorldScale(tmp).x < .12) m.castShadow = false; });
      av.feet.forEach((f) => f.traverse((m) => { m.castShadow = false; }));
    }
    av.group.rotation.order = 'ZXY';   // 방향(yaw) → 카메라 쪽 젖힘 → 화면 기울기(rot) 순: 뒤돌아 있어도 rot 이 화면에서 같은 쪽으로 기움
    a.api = av; a.m = makeMotion(av, (a.seed || 0) % 97); a.h0 = av.height || 1.3;
    av.group.visible = false; scene.add(av.group);
    // 셰이더를 화면을 멈추지 않고 미리 준비 (다 되면 2D 그림과 바꿔 끼움). 못 하는 환경이거나 너무 늦으면 그냥 그린다
    a.ok = false; const go = () => { a.ok = true; };
    try { renderer.compileAsync(av.group, cam, scene).then(go, go); } catch (e) { go(); }
    setTimeout(go, 6000);
  }
  const avKey = (av) => { try { return JSON.stringify(av || null); } catch (e) { return ''; } };

  // 화질 낮추기·3D 끄기는 '다음 장면을 그리기 직전'에 한다 (그린 뒤에 하면 캔버스가 지워져 캐릭터가 한 장면 통째로 사라짐)
  let relevel = false, quit = false;
  api.begin = (w, h, dpr, camP) => {
    if (quit) { quit = false; api.off(); return null; }
    if (relevel) { relevel = false; applyLevel(); }
    const k = JSON.stringify(camP || {});
    if (w !== W || h !== H || dpr !== DPR) { W = w; H = h; DPR = dpr; ov.width = Math.round(W * DPR); ov.height = Math.round(H * DPR); applyLevel(); camKey = ''; }
    if (k !== camKey || !cam) { camKey = k; cam = camera(H3, W, H, camP || {}); cam.updateMatrixWorld(true); fitShadow(); }
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); octx.setTransform(DPR, 0, 0, DPR, 0, 0);
    stats.drawn = 0;
    for (const a of actors.values()) a.seen = false;
    return octx;
  };
  /** 미리 만들기 (대기실에서). 그리기 전에 불러도 되고 안 불러도 됨 */
  api.warm = (id, av, o = {}) => {
    let a = actors.get(id); const key = avKey(av);
    if (a && a.key !== key) { api.drop(id); a = null; }
    if (!a) { a = { id, av, key, seed: o.seed || 0, team: o.team, mood: 'idle', api: null, seen: false, lastSeen: performance.now(), px: null }; actors.set(id, a); queue.push(a); }
    return a;
  };
  /**
   * 캐릭터 한 명 놓기. 3D 로 그렸으면 true (게임은 2D 그림을 건너뜀), 아직 준비 중이면 false (게임이 2D 로 그림)
   * o = { x, y: 발 자리(화면 px), s: 크기(px, 2D 그림 높이 ≈ s·2.1), lift: 뜬 높이(px), face: -1|1 (바라보는 쪽, 0 정면), yaw: 직접 방향(라디안),
   *       mood: idle|happy|wow|sad|sleep, rot: 화면에서 기울기(라디안, 시계방향 +), hide, seed, team }
   */
  api.put = (id, av, o) => {
    if (!api.on || !cam) return false;
    const a = api.warm(id, av, o);
    a.seen = true; a.lastSeen = performance.now();
    // 아직 만드는 중: 2D 임시 그림(AV.stand: 미리 구운 동물·색)이 있으면 그걸로 그리게 하고, 없으면 '얼굴 없는 동그라미'가 안 보이게 비워 둠
    // (만들었어도 셰이더 준비가 덜 끝났으면(ok 아님) 아직 2D 로: 준비 중에 그리면 화면이 통째로 멈춘다)
    if (!a.api || !a.ok) { const st = !!(window.AV && AV.stand && AV.stand(av)); if (!a.api || st) { if (a.api) a.api.group.visible = false; return !failedBuild.has(a) && !st; } }
    const g = a.api.group;
    if (o.hide) { g.visible = false; return true; }
    const G = groundAt(o.x, o.y); if (!G) { g.visible = false; return true; }
    const sc = (o.s * 2.1 * (o.k ?? opts.k ?? .86)) / G.dy / a.h0;
    const lift = (o.lift || 0) / G.dy;
    g.visible = true; g.scale.setScalar(sc);
    setGhost(a, o.ghost ? (typeof o.ghost === 'number' ? o.ghost : .4) : 0);
    g.position.set(G.p.x, G.p.y + lift, G.p.z);
    const yaw = o.yaw ?? (o.face ? o.face * .38 : 0);
    // 카메라가 내려다보는 만큼 몸을 뒤로 젖혀 얼굴이 카메라를 보게 (2D 그림은 거의 정면 7° 에서 찍었다). 발은 그대로
    cam.getWorldPosition(tmp); const dir = tmp.sub(G.p).normalize(), pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    g.rotation.set(-Math.max(0, pitch - .12) * (o.tilt ?? .85), yaw, -(o.rot || 0));
    // 걸음: 바닥에서 움직인 빠르기(캐릭터 크기 기준)
    const now = performance.now(), dt = a.pt ? Math.min(.1, (now - a.pt) / 1000) : .016; a.pt = now;
    let speed = 0;
    if (a.px && dt > 0) speed = Math.hypot(G.p.x - a.px.x, G.p.z - a.px.z) / dt / sc;
    a.px = G.p; a.sp = (a.sp ?? 0) + (Math.min(speed, 6) - (a.sp ?? 0)) * Math.min(1, dt * 10);
    const md = o.mood || 'idle'; if (md !== a.mood) { a.mood = md; a.api.setMood(md); }
    const lu = lift / sc, v = a.lu != null && dt > 0 ? (lu - a.lu) / dt : 0; a.lu = lu;
    if (a.pitch) { a.api.lean.rotation.x -= a.pitch; a.pitch = 0; }   // 지난 프레임에 더한 젖힘을 빼고 움직임 계산
    a.m.update(dt, { speed: o.still ? 0 : (o.speed ?? (a.sp < .25 ? 0 : a.sp)), jumpH: lu, jumpV: v });
    if (o.pitch) { a.pitch = o.pitch; a.api.lean.rotation.x += o.pitch; }   // 몸 앞뒤 기울기 (+ 앞으로, − 뒤로 젖힘: 줄다리기)
    stats.drawn++;
    return true;
  };
  // 흐리게(탈락·연결 끊김): 이 캐릭터만 반투명 재질로 바꿔 끼움 (재질은 여럿이 같이 쓰므로 복사본)
  function setGhost(a, op) {
    if ((a.ghost || 0) === op) return;
    a.ghost = op;
    a.api.group.traverse((m) => {
      if (!m.isMesh) return;
      if (op) {
        a.gm ||= new Map();
        if (!m.userData.mat0) m.userData.mat0 = m.material;
        let c = a.gm.get(m.userData.mat0);
        if (!c) { c = m.userData.mat0.clone(); c.transparent = true; c.depthWrite = false; a.gm.set(m.userData.mat0, c); }
        c.opacity = (m.userData.mat0.opacity ?? 1) * op; m.userData.cast ??= m.castShadow; m.material = c; m.castShadow = false;
      } else if (m.userData.mat0) { m.material = m.userData.mat0; m.castShadow = m.userData.cast ?? !m.material.transparent; }
    });
  }
  api.drop = (id) => { const a = actors.get(id); if (!a) return; if (a.api) a.api.dispose(); actors.delete(id); const i = queue.indexOf(a); if (i >= 0) queue.splice(i, 1); };
  api.end = () => {
    if (!cam) return;
    const now = performance.now();
    // 이번 장면에 안 나온 캐릭터는 숨김, 오래 안 나오면 정리
    for (const a of [...actors.values()]) {
      if (a.seen) continue;
      if (a.api) a.api.group.visible = false;
      if (now - a.lastSeen > 20000) api.drop(a.id);
    }
    // 만들기: 한 프레임에 12ms 까지(최소 1명) — 빠른 PC 는 대기실에서 한꺼번에, 느린 PC 는 나눠서
    const t0 = performance.now();
    do { const i = Math.max(0, queue.findIndex((q) => q.seen)), a = queue.splice(i, 1)[0]; if (!a) break;   // 지금 화면에 나온 사람부터
      try { build(a); } catch (e) { failedBuild.add(a); console.warn('[LIVE3D] 캐릭터 만들기 실패', e); } } while (queue.length && performance.now() - t0 < 12);
    if (look) hug();
    if (api.on) renderer.render(scene, cam);
    // 빠르기 재기 → 화질 자동
    const dt = now - stats.last; stats.last = now; stats.frames++;
    if (now - stats.t0 > 1000) {
      stats.fps = stats.frames * 1000 / (now - stats.t0); stats.frames = 0; stats.t0 = now;
      if (!document.hidden && opts.auto !== false) {
        stats.slow = stats.fps < 42 ? stats.slow + 1 : 0;
        if (stats.slow >= 2 && lvl < LEVELS.length - 1) { lvl++; stats.slow = 0; relevel = true; console.info('[LIVE3D] 화질 낮춤 →', lvl); }
        stats.bad = lvl === LEVELS.length - 1 && stats.fps < 22 ? stats.bad + 1 : 0;
        if (stats.bad >= 4 && opts.fallback !== false) { console.warn('[LIVE3D] 너무 느려서 3D 끔'); quit = true; stats.bad = 0; }
      }
    }
    void dt;
  };
  api.off = () => { api.on = false; gl.style.display = 'none'; octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); for (const a of actors.values()) if (a.api) a.api.group.visible = false; };
  api.resetStats = () => { const n = performance.now(); stats.t0 = stats.last = n; stats.frames = 0; stats.slow = 0; stats.bad = 0; };
  api.pause = (p) => {
    gl.style.visibility = ov.style.visibility = p ? 'hidden' : '';
    if (p) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); } else api.resetStats();
  };
  api.setLevel = (n) => { lvl = Math.max(0, Math.min(LEVELS.length - 1, n)); applyLevel(); };
  api.groundAt = (x, y) => (cam ? groundAt(x, y) : null);
  if (debug) window.__L3 = api;
  return api;
}
