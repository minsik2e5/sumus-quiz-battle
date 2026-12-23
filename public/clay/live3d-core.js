// live3d-core.js — 실시간 3D 캐릭터 무대 (선생님 화면). 불러오는 쪽: /clay/live3d.js (window.LIVE3D)
// 게임은 지금처럼 2D 화면 좌표로 자리를 계산하고, 캐릭터만 이 층(투명 WebGL 캔버스)이 3D 로 그린다.
//   배경(구운 3D 그림·2D) = 게임 캔버스 / 캐릭터 = 이 캔버스 / 이름표·효과 = 위 2D 캔버스(overlay)
// 화면 좌표 → 세계: 게임이 준 카메라에서 바닥(y=0)으로 광선을 쏴 맞춘다. 그래서 정사영·원근 카메라 모두 같은 방식.
import * as T from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { clayLook, buildAvatar, randomAvatar } from './clay.js';
import { H3 } from './backdrop3d.js';
import { makeMotion } from './motion.js';
import { optimizeAvatar } from './live.js';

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
  gl.style.cssText = css + ';filter:saturate(1.06) contrast(1.03)'; ov.style.cssText = css;
  if (opts.z != null) { gl.style.zIndex = opts.z; ov.style.zIndex = opts.z; }
  under.insertAdjacentElement('afterend', gl); gl.insertAdjacentElement('afterend', ov);
  const octx = ov.getContext('2d');

  const renderer = new T.WebGLRenderer({ canvas: gl, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const L = clayLook(T, renderer, scene, RoomEnvironment, { shadow: true, shadowSize: 2048 });
  scene.add(L.sun.target);
  if (light) light(L, T);
  const sunDir = L.sun.position.clone().normalize();
  // 그림자 받는 투명 바닥 (구운 배경 위에 그림자만 얹힘)
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: shadow.opacity ?? .26, color: new T.Color(shadow.color || '#3a1a10') }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = shadow.y ?? 0; ground.receiveShadow = true; ground.renderOrder = -1; scene.add(ground);

  let W = 0, H = 0, DPR = 1, camKey = '', cam = null, lvl = 0;
  const actors = new Map(), queue = [], failedBuild = new WeakSet();
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), v2 = new T.Vector2(), hit = new T.Vector3(), tmp = new T.Vector3();
  const stats = { fps: 60, frames: 0, t0: performance.now(), slow: 0, bad: 0, last: performance.now(), drawn: 0 };
  const api = { on: true, level: 0, octx, gl, ov, stats, actors, scene, T };

  function applyLevel() {
    const Lv = LEVELS[lvl];
    renderer.setPixelRatio(DPR * Lv.scale);
    renderer.setSize(W, H, false);
    const shOn = Lv.shadow > 0;
    if (renderer.shadowMap.enabled !== shOn || (shOn && (renderer.shadowMap.type === T.PCFSoftShadowMap) !== !!Lv.soft)) {
      renderer.shadowMap.enabled = shOn; renderer.shadowMap.type = Lv.soft ? T.PCFSoftShadowMap : T.PCFShadowMap;
      scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; });
    }
    if (shOn && L.sun.shadow.mapSize.x !== Lv.shadow) { L.sun.shadow.mapSize.set(Lv.shadow, Lv.shadow); if (L.sun.shadow.map) { L.sun.shadow.map.dispose(); L.sun.shadow.map = null; } }
    ground.visible = shOn;
    api.level = lvl;
  }
  // 해 그림자 상자를 지금 화면에 보이는 바닥에 맞춤
  function fitShadow() {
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
    try { optimizeAvatar(T, av, { mood: a.mood || 'idle' }); } catch (e) { console.warn('[LIVE3D] optimize', e); }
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
        c.opacity = (m.userData.mat0.opacity ?? 1) * op; m.material = c; m.castShadow = false;
      } else if (m.userData.mat0) { m.material = m.userData.mat0; m.castShadow = !m.material.transparent; }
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
