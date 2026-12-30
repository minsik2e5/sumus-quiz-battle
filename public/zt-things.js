// zt-things.js — 좀비 동네의 3D 물건을 폰(zt-play.js)과 빔(zt-host.js)이 같이 씀: 전기 스위치·해독제·음료·왕관·마지막 생존자 빛기둥·막차
// 같은 물건은 모두 한 번에 그림(InstancedMesh·판) → 다 나와도 그리기 11번쯤. 엔진의 X.switches 는 7곳까지라(불빛 자리가 6개) 스위치는 여기서 그리고, 불빛은 보는 곳에서 가까운 켜진 스위치 6곳에 나눠 줌
import { T, CK, TAU, cnv } from '/zt-3d.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), col = (c) => new T.Color(c);

/* ── 모양: 색 입힌 조각을 한 덩어리로. 위·앞에서 오는 빛을 색에 미리 섞어 둠 ── */
const SUN = new T.Vector3(-.4, .85, .55).normalize(), UP = new T.Vector3(0, 1, 0);
function weld(parts) {
  const p = [], c = [], n = new T.Vector3(), v = new T.Vector3();
  for (const [g0, color, at = [0, 0, 0], rot = [0, 0, 0], s = 1, flat] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, N = g.attributes.normal, k = col(color), m = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)), nm = new T.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); const l = flat ? 1 : .46 + .3 * (n.dot(UP) * .5 + .5) + .42 * Math.max(0, n.dot(SUN)); p.push(v.x, v.y, v.z); c.push(k.r * l, k.g * l, k.b * l); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeBoundingSphere(); return g;
}
const poly = (L) => { const s = new T.Shape(); L.forEach((q, i) => s[i ? 'lineTo' : 'moveTo'](q[0], q[1])); s.closePath(); return s; };
const slab = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
/** 두께 d 로 밀어 올린 모양(가운데가 0). b = 모서리 둥글림 */
const push = (shape, d, b = 0) => new T.ExtrudeGeometry(shape, { depth: Math.max(.001, d - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, -(d - b * 2) / 2), face = (shape) => new T.ShapeGeometry(shape, 3);   // face = 앞면만(납작한 판)
const BOLT = poly([[.10, .34], [-.21, -.05], [-.02, -.05], [-.10, -.36], [.22, .06], [.03, .06]]), CROSS = poly([[-.3, -1], [.3, -1], [.3, -.3], [1, -.3], [1, .3], [.3, .3], [.3, 1], [-.3, 1], [-.3, .3], [-1, .3], [-1, -.3], [-.3, -.3]]);

/** 동네 전기함: 네 면에 번개, 위에 전구, 옆에 손잡이. on = 켜진 모습 */
function switchGeo(on) {
  const L = [], body = on ? '#58c47a' : '#ffbe2b', door = on ? '#b6f2b4' : '#ffdc76', dark = '#2c2450', bolt = on ? '#ffffff' : '#2c2450', H = .98, W = .84;
  L.push([push(slab(W + .16, W + .16, .1), .16, .03), '#7d74a8', [0, .08, 0], [Math.PI / 2, 0, 0]], [push(slab(W, W, .11), H, .03), body, [0, .16 + H / 2, 0], [Math.PI / 2, 0, 0]], [push(slab(W + .1, W + .1, .13), .12, .04), dark, [0, .16 + H + .05, 0], [Math.PI / 2, 0, 0]]);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = Math.sin(a), k = Math.cos(a), at = (y, d) => [s * d, y, k * d]; L.push([face(slab(.62, .62, .08)), door, at(.76, W / 2 + .042), [0, a, 0]], [face(BOLT), bolt, at(.76, W / 2 + .054), [0, a, 0], .78, 1]);
    for (let q = -2; q < 3; q++) L.push([face(poly([[-.06, -.08], [.02, -.08], [.08, .08], [0, .08]])), dark, [s * (W / 2 + .042) + k * q * .155, .29, k * (W / 2 + .042) - s * q * .155], [0, a, 0], 1, 1]); }
  // 손잡이(오른쪽): 꺼짐 = 아래, 켜짐 = 위
  const r = on ? -.5 : -2.5; L.push([new T.CylinderGeometry(.1, .1, .12, 12), dark, [W / 2 + .1, .8, 0], [0, 0, Math.PI / 2]], [new T.CylinderGeometry(.038, .038, .46, 8).translate(0, .23, 0), '#d9d4ee', [W / 2 + .17, .8, 0], [r, 0, -.1]], [new T.SphereGeometry(.11, 9, 6), on ? '#4be07a' : '#ff5a6e', [W / 2 + .21, .8 + Math.cos(r) * .47, Math.sin(r) * .47]]);
  // 전구
  L.push([new T.CylinderGeometry(.15, .19, .12, 11), '#8b83b8', [0, 1.3, 0]], [new T.SphereGeometry(.2, 13, 9), on ? '#fff6c8' : '#b98a2e', [0, 1.5, 0], [0, 0, 0], [1, 1.12, 1], on ? 1 : 0]);
  return weld(L);
}
/** 해독제: 둥근 약병(분홍 물약)에 하얀 더하기 표시 */
function cureGeo() {
  const V = (l) => l.map(([x, y]) => new T.Vector2(x, y));
  return weld([[new T.LatheGeometry(V([[0, -.3], [.14, -.29], [.25, -.2], [.29, -.06], [.27, .06], [.2, .15]]), 16), '#ff5fa5'], [new T.LatheGeometry(V([[.2, .15], [.12, .2], [.095, .25], [.095, .36]]), 16), '#ffd3e6'], [new T.TorusGeometry(.1, .028, 5, 14), '#ffffff', [0, .35, 0], [Math.PI / 2, 0, 0], 1, 1], [new T.CylinderGeometry(.085, .075, .14, 12), '#a9713e', [0, .43, 0]],
    ...[0, Math.PI].flatMap(a => [[push(CROSS, .5, .12), '#ffffff', [Math.sin(a) * .265, -.05, Math.cos(a) * .265], [0, a, 0], [.115, .115, .1], 1]])]);
}
/** 음료: 하늘색 캔에 하얀 띠와 빨대, 번개 하나 */
function colaGeo() {
  return weld([[new T.CylinderGeometry(.19, .19, .5, 18, 1, true), '#2fa8ff'], [new T.CylinderGeometry(.194, .194, .16, 18, 1, true), '#ffffff', [0, 0, 0], [0, 0, 0], 1, 1], [new T.CylinderGeometry(.155, .19, .05, 18), '#e4ecf8', [0, .275, 0]], [new T.CylinderGeometry(.19, .155, .05, 18), '#c4d0e4', [0, -.275, 0]], [new T.CylinderGeometry(.024, .024, .34, 7), '#ff5f7e', [.07, .42, 0], [0, 0, -.22], 1, 1],
    ...[0, Math.PI].map(a => [push(BOLT, .02), '#ff9d1e', [Math.sin(a) * .2, 0, Math.cos(a) * .2], [0, a, 0], .5, 1])]);
}
/** 왕관: 다섯 뾰족이 금관에 구슬 */
function crownGeo() {
  const n = 5, p = [], c = [], G = col('#ffc928'), D = col('#d98b12'), B = 60, R = .3, h = (a) => { const u = (a / TAU * n) % 1; return .13 + .2 * Math.pow(Math.abs(u - .5) * 2, 1.25); };
  for (let i = 0; i < B; i++) { const a = i / B * TAU, b = (i + 1) / B * TAU, q = (t, r, y) => [Math.sin(t) * r, y, Math.cos(t) * r]; for (const [r, s] of [[1, 0], [.94, 1]]) { const A = q(a, R * r, 0), C = q(b, R * r, 0), E = q(b, R * r * 1.12, h(b)), F = q(a, R * r * 1.12, h(a)); for (const v of s ? [A, E, C, A, F, E] : [A, C, E, A, E, F]) { p.push(...v); const k = s ? .62 : .8 + .3 * Math.sin(a * 2 + 1); const x = (v[1] < .01 ? D : G); c.push(x.r * k, x.g * k, x.b * k); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map(() => 0), 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  const L = [[new T.TorusGeometry(R, .035, 6, 30), '#ffdb63', [0, .02, 0], [Math.PI / 2, 0, 0]]]; for (let i = 0; i < n; i++) { const a = i / n * TAU; L.push([new T.SphereGeometry(.05, 9, 7), '#fff1a8', [Math.sin(a) * R * 1.12, .36, Math.cos(a) * R * 1.12]], [new T.SphereGeometry(.045, 9, 7), i % 2 ? '#ff5fa5' : '#4fd6ff', [Math.sin(a + TAU / n / 2) * R * 1.04, .08, Math.cos(a + TAU / n / 2) * R * 1.04]]); }
  const j = weld(L), P = new Float32Array(p.length + j.attributes.position.array.length), C = new Float32Array(P.length); P.set(p); P.set(j.attributes.position.array, p.length); C.set(c); C.set(j.attributes.color.array, c.length); const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('color', new T.BufferAttribute(C, 3)); o.computeBoundingSphere(); return o;
}

/** 막차: 둥근 마을버스. 앞 = +z, 길이 5 · 너비 1.8 · 높이 2.2. 글자판(막차 · 행선지)은 따로 한 장 */
function busGeo() {
  const Y = '#ffc640', R = '#f0624d', D = '#2b2350', G = '#ffeeb0', W = 1.7, X = W / 2 + .06, L = [], side = Math.PI / 2;
  const box = (l, h, r, w, c, y, z = 0, b = .06) => L.push([push(slab(l, h, r), w, b), c, [0, y, z], [0, side, 0]]);   // 옆모습을 너비만큼 밀어 냄
  box(4.9, 1.6, .34, W, Y, 1.3); box(4.94, .46, .16, W + .06, R, .66); box(4.3, .16, .07, W - .3, '#fff3d6', 2.17); box(1.2, .2, .08, .9, '#e9dcc0', 2.3, -.7); box(5.02, .16, .06, W + .08, D, .42);
  for (const s of [-1, 1]) {   // 옆창 넷과 문 하나(안쪽 불빛), 바퀴
    for (let i = 0; i < 4; i++) { const z = -1.75 + i * .86; L.push([face(slab(.76, .66, .12)), D, [s * (X + .012), 1.52, z], [0, s * side, 0]], [face(slab(.66, .56, .09)), G, [s * (X + .026), 1.52, z], [0, s * side, 0], 1, 1]); }
    L.push([face(slab(.82, 1.36, .1)), D, [s * (X + .04), 1.18, 1.62], [0, s * side, 0]], ...[-.18, .18].map(q => [face(slab(.32, 1.24, .06)), G, [s * (X + .054), 1.18, 1.62 + q], [0, s * side, 0], 1, 1]));
    for (const z of [-1.5, .82]) L.push([new T.CylinderGeometry(.44, .44, .1, 18), '#7e3a44', [s * (W / 2 + .03), .46, z], [0, 0, side]], [new T.CylinderGeometry(.38, .38, .26, 18), '#231c3b', [s * (W / 2 - .02), .38, z], [0, 0, side]], [new T.CylinderGeometry(.19, .19, .28, 14), '#cfc8e6', [s * (W / 2 - .01), .38, z], [0, 0, side]]);
    L.push([new T.CylinderGeometry(.17, .17, .08, 16), '#fff7d0', [s * .58, .78, 2.5], [side, 0, 0], 1, 1], [push(slab(.22, .34, .07), .06), '#ff4b4b', [s * .66, .84, -2.5], [0, 0, 0], 1, 1], [push(slab(.14, .3, .05), .1), D, [s * (W / 2 + .24), 1.62, 2.24]], [new T.CylinderGeometry(.025, .025, .24, 6), D, [s * (W / 2 + .13), 1.74, 2.24], [0, 0, side]]);
  }
  L.push([push(slab(1.44, .78, .16), .05), D, [0, 1.36, 2.49]], [push(slab(1.32, .66, .12), .05), '#ffe9a0', [0, 1.36, 2.515], [0, 0, 0], 1, 1], [push(slab(1.2, .56, .14), .05), D, [0, 1.52, -2.49]], [push(slab(1.08, .44, .1), .05), G, [0, 1.52, -2.515], [0, 0, 0], 1, 1]);
  return weld(L);
}
function busSigns() {
  const map = cnv(512, 256, (c) => { const say = (t, x, y, f, k) => { c.font = f + 'px C, sans-serif'; c.fillStyle = k; c.fillText(t, x, y); }; c.textAlign = 'center'; c.textBaseline = 'middle'; c.clearRect(0, 0, 512, 256); c.fillStyle = '#1b1538'; c.beginPath(); c.roundRect ? c.roundRect(4, 4, 248, 88, 22) : c.rect(4, 4, 248, 88); c.fill(); say('막차', 128, 50, 62, '#ffc93a'); say('막차 · 선부동', 256, 186, 68, '#ffffff'); }, 1), p = [], u = [], ix = [];
  const quad = (at, yaw, w, h, [x0, y0, x1, y1]) => { const s = Math.sin(yaw), k = Math.cos(yaw), b = p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(at[0] + k * i * w / 2, at[1] + j * h / 2, at[2] - s * i * w / 2); u.push((i < 0 ? x0 : x1) / 512, 1 - (j < 0 ? y1 : y0) / 256); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([0, 1.93, 2.53], 0, .92, .34, [0, 0, 256, 96]); quad([0, 1.97, -2.53], Math.PI, .8, .3, [0, 0, 256, 96]); for (const s of [-1, 1]) quad([s * .945, .68, -.34], s * Math.PI / 2, 1.72, .4, [40, 130, 472, 240]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); return new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true }));
}

/* ── 바닥 동그라미 한 판: a < 1.5 = 차오르는 고리(진행), 2~3 = 옅은 자리, 4~5 = 퍼지는 물결 ── */
const FLOOR = `float r = length(vQ), a = atan(vQ.x, vQ.y) / 6.2832; if (a < 0.) a += 1.; vec4 c;
 if (vC.a > 3.5) { float k = vC.a - 4.; c = vec4(vC.rgb, k * (smoothstep(.70, .96, r) * (1. - smoothstep(.97, 1., r)))); }
 else if (vC.a > 1.75) { float k = vC.a - 2.; c = vec4(vC.rgb, k * (.85 * smoothstep(.80, .88, r) * (1. - smoothstep(.96, 1., r)) + .30 * (1. - smoothstep(.2, 1., r)))); }
 else { float e = smoothstep(.79, .83, r) * (1. - smoothstep(.97, 1., r)), p = step(a, vC.a); c = vec4(mix(vec3(1.), vC.rgb, max(p, .30)), e * mix(.42, 1., p) + (1. - smoothstep(.84, .9, r)) * (.10 + .22 * p)); }`;

/** 물건들. big = 물건 크기(빔은 멀리서 보므로 크게), tag = 이름표 크기 [거리당, 가장 작게, 가장 크게] */
export function ztThings(E, V, { big = 1, tag = [.1, .6, 1.5] } = {}) {
  const { scene, boards } = E, F = window.ZT.F, SW = 12, NC = 6, NK = 16, mat = new T.MeshBasicMaterial({ vertexColors: true }), uEye = { value: new T.Vector4() }, M4 = new T.Matrix4(), Q = new T.Quaternion(), Ps = new T.Vector3(), Sc = new T.Vector3(), Eu = new T.Euler();
  // 보는 사람과 카메라 사이에 낀 물건은 점점이 비침 (내 캐릭터가 전기함 뒤에 안 숨게)
  mat.onBeforeCompile = (q) => { q.uniforms.uEye = uEye; q.vertexShader = 'varying vec3 vW;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
 vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
 #else
 vW = (modelMatrix * vec4(transformed, 1.)).xyz;
 #endif`); q.fragmentShader = 'uniform vec4 uEye; varying vec3 vW;\n' + q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 if (uEye.w > .05) { vec3 a = uEye.xyz - cameraPosition, q = vW - cameraPosition; float l = dot(a, a), u = dot(q, a) / l; if (u < 1. - .3 / sqrt(l)) { float d = length(q - a * u) / uEye.w, n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (d < .75 + n * .4) discard; } }`); };
  const many = (g, n) => { const m = new T.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return m; }, off = many(switchGeo(0), SW), on = many(switchGeo(1), SW), cureM = many(cureGeo(), NC), colaM = many(colaGeo(), NK);
  // 화면 밖·안개 너머는 안 그림 (한 묶음은 통째로 그려지므로 하나씩 고름)
  const fr = new T.Frustum(), ball = new T.Sphere(), aim = () => { E.cam.updateMatrixWorld(); fr.setFromProjectionMatrix(M4.multiplyMatrices(E.cam.projectionMatrix, E.cam.matrixWorldInverse)); };
  const put = (m, x, y, z, yaw, s, tilt = 0) => { if (m.count >= m.instanceMatrix.count) return; ball.center.set(x, y + .7, z); ball.radius = 1.5; if (!fr.intersectsSphere(ball) || ball.center.distanceTo(E.cam.position) > scene.fog.far) return; Eu.set(tilt, yaw, 0, 'YXZ'); m.setMatrixAt(m.count++, M4.compose(Ps.set(x, y, z), Q.setFromEuler(Eu), Sc.setScalar(s))); };
  const ray = cnv(32, 128, (c) => { const g = c.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.08, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 128); c.globalCompositeOperation = 'destination-in'; const h = c.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(0, 0, 32, 128); });
  // 빛 그림 두 칸: 왼쪽 번지는 빛, 오른쪽 비눗방울(되살아나 안 잡히는 동안)
  const soft = cnv(256, 128, (c) => { let g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); g = c.createRadialGradient(192, 64, 20, 192, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(.75, 'rgba(255,255,255,.22)'); g.addColorStop(.92, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(192, 64, 62, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(192, 64, 44, Math.PI * 1.08, Math.PI * 1.42); c.stroke(); });
  const kinds = { floor: boards(40, null, { mode: 1, order: 2, frag: FLOOR }), beam: boards(16, ray, { mode: 2, add: 1, order: 4, fade: 0 }), glow: boards(48, soft, { add: 1, order: 5 }) }, used = {}, was = {};
  const begin = () => { for (const k in kinds) used[k] = 0; off.count = on.count = cureM.count = colaM.count = 0; }, end = () => { for (const k in kinds) { const b = kinds[k]; for (let i = used[k]; i < (was[k] ?? b.n); i++) b.S.setXY(i, 0, 0); was[k] = used[k]; b.g.instanceCount = Math.max(1, used[k]); b.mesh.visible = used[k] > 0; b.flush(); } kinds.glow.B.needsUpdate = true; for (const m of [off, on, cureM, colaM]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } };
  const add = (k, x, y, z, w, h, c, a) => { const b = kinds[k], i = used[k]; if (i >= b.n) return -1; used[k]++; b.P.setXYZ(i, x, y, z); b.S.setXY(i, w, h); b.C.setXYZW(i, c.r, c.g, c.b, a); return i; };
  const glow = (x, y, z, s, c, a, ball) => { const i = add('glow', x, y, z, s, s, c, a); if (i >= 0) kinds.glow.B.setXYZW(i, ball ? .5 : 0, 0, .5, 1); };
  const C = { open: col('#ffb226'), warm: col('#ffe08a'), pink: col('#ff6fb4'), blue: col('#5cc4ff'), gold: col('#ffd23f'), mint: col('#8dffc8'), lamp: col('#ffc861'), go: col('#46ff95'), red: col('#ff5a4a') };

  /* ── 왕좀비: 크게 + 왕관 + 금색 이름표 ── */
  const crown = new T.Mesh(crownGeo(), mat), heads = new WeakMap(); let king = '', kingTag = null, kt = null;
  /** 머리 꼭대기 높이(귀·모자는 빼고 가운데만) */
  const head = (g) => { let y = heads.get(g); if (y == null) { const P = g.attributes.position; y = 1.2; let b = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < .16 && Math.abs(P.getZ(i)) < .16) b = Math.max(b, P.getY(i)); if (b > .8) y = b; heads.set(g, y); } return y; };
  function kingName(name) { if (kt && kt.n === name) return; if (!kt) { const c = document.createElement('canvas'); c.width = 320; c.height = 96; kt = { c, t: new T.CanvasTexture(c) }; kt.t.colorSpace = T.SRGBColorSpace; kingTag = boards(1, kt.t, { order: 7 }); }
    kt.n = name; const x = kt.c.getContext('2d'); x.clearRect(0, 0, 320, 96); x.textAlign = 'left'; x.textBaseline = 'middle'; let f = 48; x.font = f + 'px C, sans-serif'; let w = x.measureText(name).width; if (w > 210) { f *= 210 / w; w = 210; x.font = f + 'px C, sans-serif'; } const W = w + 92, l = (320 - W) / 2; x.fillStyle = '#ffd23f'; x.strokeStyle = '#7a4a00'; x.lineWidth = 5; x.beginPath(); x.roundRect ? x.roundRect(l, 10, W, 74, 30) : x.rect(l, 10, W, 74); x.fill(); x.stroke(); x.fillStyle = '#7a4a00'; x.beginPath(); for (const [i, j] of [[0, 14], [-20, 14], [-24, -12], [-10, 0], [0, -18], [10, 0], [24, -12], [20, 14]]) x.lineTo(l + 40 + i, 47 + j); x.fill(); x.fillStyle = '#3a2300'; x.fillText(name, l + 72, 49); kt.t.needsUpdate = true; }
  function reign(id, name, tags) {
    if (id !== king) { const w = E.who.get(king); if (w) { w.m.scale.setScalar(CK); w.noTag = false; } if (crown.parent) crown.parent.remove(crown); king = id; }
    const w = id && E.who.get(id); if (!w) { if (kingTag) kingTag.mesh.visible = false; return; }
    if (crown.parent !== w.m) w.m.add(crown); w.m.scale.setScalar(CK * 1.3); crown.position.set(0, head(w.m.geometry) - .06, 0); crown.rotation.set(-.08, 0, .06); crown.visible = true; w.noTag = true; kingName(name);
    const c = E.cam.position, e = Math.hypot(w.x - c.x, w.z - c.z, c.y - .8), s = w.on && w.m.visible && tags && !w.me && e < 60 ? clamp(e * tag[0], tag[1], tag[2]) * 1.25 : 0; kingTag.mesh.visible = s > 0; kingTag.P.setXYZ(0, w.x, 1.78 + s * .12 + Math.max(0, w.m.position.y), w.z); kingTag.S.setXY(0, s, s * .3); kingTag.flush();
    if (w.on) add('floor', w.x, .05, w.z, 1.7, 1.7, C.gold, 2.85);
  }

  /* ── 막차 ── b = { x, z(타는 곳), at: { x, z, yaw, dx, dz } }, u = 0 멀리 → 1 도착, go = 0 → 1 떠남 */
  const bus = new T.Group(), body = new T.Mesh(busGeo(), mat), signs = busSigns(); bus.add(body, signs); bus.visible = false; scene.add(bus); let stopAt = 0;
  function ride(b, u, go, t) {
    bus.visible = !!(b && b.at) && go < 1; if (!bus.visible) { stopAt = 0; return; }
    const q = b.at, s = -36 * (1 - u) ** 2 + 42 * go * go, S = Math.sin(q.yaw), K = Math.cos(q.yaw), on = u < 1 || go > 0, X = q.x + q.dx * s, Z = q.z + q.dz * s, y = -E.low(X, Z), now = performance.now(); if (u >= 1 && !stopAt) stopAt = now; const j = stopAt ? Math.exp(-(now - stopAt) / 260) * Math.sin((now - stopAt) / 60) : 0;   // 멈출 때 꾸벅
    bus.position.set(X, y + (on ? Math.abs(Math.sin(t * 17)) * .035 : Math.abs(Math.sin(t * 10)) * .014), Z); bus.rotation.set(0, q.yaw, 0); body.rotation.x = signs.rotation.x = j * .045 + (go > 0 ? -.02 : 0);
    for (const i of [-1, 1]) { const f = [X + S * 2.62 + K * i * .58, Z + K * 2.62 - S * i * .58], r = [X - S * 2.6 + K * i * .66, Z - K * 2.6 - S * i * .66]; glow(f[0], y + .8, f[1], 1.5, C.warm, .9); glow(r[0], y + .84, r[1], u >= 1 && go <= 0 ? 1.1 : .7, C.red, .8); }
    add('floor', X + S * 4.6, y + .05, Z + K * 4.6, 5.4, 5.4, C.warm, 2.3); if (go > 0) return;
    const w = .5 + .5 * Math.sin(t * 5); add('floor', b.x, .05 - E.low(b.x, b.z), b.z, V.busR * 2, V.busR * 2, C.go, u); add('beam', b.x, .2, b.z, 3, 20, C.go, (.62 + .2 * w) * (1 - .55 * u)); if (u >= 1) add('floor', b.x, .06 - E.low(b.x, b.z), b.z, V.busR * 2 + w * 1.6, V.busR * 2 + w * 1.6, C.go, 4 + .55 * (1 - w));
  }

  /* ── 스위치: 자리마다 트인 쪽을 보고 섬 ── */
  const yaws = new Map(), lit = new Map(), waves = [], slots = Array(6).fill('');
  const yaw = (W, x, z) => { const k = x + ',' + z; let y = yaws.get(k); if (y == null) { y = 0; let b = -1; if (W) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; let d = .6; while (d < 9 && !W.wall(x + Math.sin(a) * d, z + Math.cos(a) * d)) d += .4; if (d > b) { b = d; y = a; } } if (W) yaws.set(k, y); } return y; };
  /** 바닥에 퍼지는 물결 */
  const wave = (x, z, c, r = 9, ms = 900) => { waves.push({ x, z, c: col(c), r, ms, t: performance.now() }); if (waves.length > 8) waves.shift(); };

  /** 매 장면. o = { pos, lit, pw(%), items, W, eye {x, z}, map(자리들), last, king, name(id), my, T, dt, sw 스위치를 보일지, live 판이 도는 중인지, bus [막차, 온 정도, 떠난 정도], tags } */
  function draw(o) {
    begin(); aim(); const { T: t, dt, eye, map } = o; if (big > 1) uEye.value.w = 0; else uEye.value.set(eye.x, .6, eye.z, o.live ? .62 : 0); const open = [], P = o.sw ? o.pos : [];
    P.forEach(([x, z], i) => {
      const k = x + ',' + z, isOn = !!o.lit[i], y = -E.low(x, z), Y = yaw(o.W, x, z); let u = lit.get(k) ?? (isOn ? 1 : 0); u += ((isOn ? 1 : 0) - u) * Math.min(1, dt * 1.6); lit.set(k, u);
      put(isOn ? on : off, x, y, z, Y, big > 1 ? 1.15 : 1);
      const s = big > 1 ? 1.15 : 1, p = clamp((o.pw[i] || 0) / 100, 0, 1);
      if (isOn) { glow(x, y + 1.5 * s, z, 2.6 + Math.sin(t * 2 + i) * .15, C.warm, .85 * u); if (u > .01) open.push({ k, x, z, u, d: Math.hypot(x - eye.x, z - eye.z) }); }
      else if (o.live) { const b = .5 + .5 * Math.sin(t * (p ? 14 : 4.5) + i * 2); add('floor', x, y + .05, z, V.swR * 2, V.swR * 2, C.open, p); add('beam', x, y + .3, z, 1.5 + p * .9, 15, C.open, .5 + .14 * b + p * .2); glow(x, y + 1.5 * s, z, 1 + b * .5 + p * 1.6, C.lamp, .35 + .4 * b + p * .25); }
    });
    if (!P.length && lit.size) lit.clear();
    // 불빛: 보는 곳에서 가까운 켜진 스위치 여섯. 이미 자리를 잡은 것은 그대로 둬 깜빡이지 않게. (튜토리얼은 제 불빛을 쓰므로 스위치가 없을 때는 한 번만 끔)
    if (open.length || slots.some(Boolean)) { open.sort((a, b) => a.d - b.d); const L = open.slice(0, 6), keep = new Set(L.map(q => q.k)); slots.forEach((k, i) => { if (k && !keep.has(k)) { slots[i] = ''; E.lights[i + 1].w = 0; } }); for (const q of L) { let i = slots.indexOf(q.k); if (i < 0) { i = slots.indexOf(''); slots[i] = q.k; } E.lights[i + 1].set(q.x, q.z, Math.max(1, V.lightR * (.25 + .75 * q.u)), q.u); } }
    // 놓인 물건
    if (o.live) for (const [id, kind, x, z] of o.items || []) { const y = -E.low(x, z), h = .78 + Math.sin(t * 2.4 + id) * .09, cure = kind === 'cure'; put(cure ? cureM : colaM, x, y + h, z, t * 1.7 + id, (cure ? 1.35 : 1.15) * (big > 1 ? 1.06 : 1), .12); const c = cure ? C.pink : C.blue; glow(x, y + h, z, (cure ? 2.5 : 1.7) * big + Math.sin(t * 4 + id) * .16, c, cure ? .72 : .55); add('floor', x, y + .05, z, cure ? 1.9 : 1.4, cure ? 1.9 : 1.4, c, 2.9); add('beam', x, y + .2, z, cure ? 1.5 : .9, cure ? 12 : 3.4, c, cure ? .62 : .42); }
    // 사람마다: 든 물건·방울·비틀거림·마지막 생존자
    if (o.live) for (const [id, w] of E.who) {
      if (!w.on || String(id)[0] === '~') continue; const e = map.get(id); if (!e) continue; const f = e.f, y = w.m.position.y, me = id === o.my;
      if (me && f & (F.CURE | F.COLA) && !(f & 24)) { const a = E.cam.matrixWorld.elements, X = w.x + a[0] * .62, Z = w.z + a[2] * .62, h = y + .82 + Math.sin(t * 3) * .04, c = f & F.CURE; put(c ? cureM : colaM, X, h, Z, t * 2, .55, 0); glow(X, h, Z, .95, c ? C.pink : C.blue, .55); if (c) add('floor', w.x, .05 - (w.lo || 0), w.z, 1.5, 1.5, C.pink, 2.6); }   // 내 것은 어깨 옆에(앞을 안 가리게)
      else if (f & F.CURE) { put(cureM, w.x, y + 1.62 + Math.sin(t * 3) * .05, w.z, t * 2, .85 * (big > 1 ? 1.15 : 1), 0); glow(w.x, y + 1.62, w.z, 1.5 * big, C.pink, .6); add('floor', w.x, .05 - (w.lo || 0), w.z, 1.5, 1.5, C.pink, 2.8); }
      else if (f & F.COLA && !(f & 24)) put(colaM, w.x, y + 1.5 + Math.sin(t * 3) * .04, w.z, t * 2, .6 * (big > 1 ? 1.15 : 1), 0);
      if (f & F.SAFE) glow(w.x, y + .75, w.z, 1.44 + Math.sin(t * 9) * .04, C.mint, .8, 1);
      if (f & F.SLOW) { w.m.rotation.z += Math.sin(t * 13) * .22; for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3; glow(w.x + Math.sin(a) * .34, y + 1.22, w.z + Math.cos(a) * .34, .32, C.gold, .95); } }
      if (id === o.last && !(f & 88)) { add('floor', w.x, .05 - (w.lo || 0), w.z, 1.9 + Math.sin(t * 5) * .1, 1.9 + Math.sin(t * 5) * .1, C.gold, 2.95); if (!me) add('beam', w.x, .2, w.z, 1.7, 17, C.gold, .6 + .12 * Math.sin(t * 5)); }
    }
    const now = performance.now(); for (let i = waves.length - 1; i >= 0; i--) { const q = waves[i], u = (now - q.t) / q.ms; if (u >= 1) { waves.splice(i, 1); continue; } const r = q.r * 2 * (1 - (1 - u) ** 2); add('floor', q.x, .06 - E.low(q.x, q.z), q.z, r, r, q.c, 4 + .9 * (1 - u)); }
    if (o.bus) ride(...o.bus, t); else ride(null); reign(o.live ? o.king || '' : '', o.king ? o.name(o.king) : '', o.tags !== false); end();
  }
  return { draw, wave, get king() { return king; } };
}
