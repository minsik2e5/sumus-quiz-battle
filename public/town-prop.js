// town-prop.js — 「해 질 녘」 동네에 세우는 게임 물건: 전기 스위치 상자, 막차. 감옥·천막(cr-3d.js)도 여기 Clay 를 씀
// 빛은 town-look.js 의 PROP(하늘빛 + 둘레 등불)과 엔진의 하늘·안개·색 맞춤(E.env)을 그대로 써서 동네와 한 장면으로 보임
import * as T from '/clay/three.module.min.js';
import { PROP, OUT } from '/town-look.js';

/** 색이 다른 조각들을 한 덩어리로. 색의 네 번째 값 = 스스로 빛나는 정도 */
export class Clay {
  constructor() { this.p = []; this.n = []; this.c = []; this.ix = []; }
  add(g, col, o = {}) {
    const m = new T.Matrix4().compose(new T.Vector3(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]), 'YXZ')), new T.Vector3(...(Array.isArray(o.s) ? o.s : Array(3).fill(o.s ?? 1)))); if (o.m) m.premultiply(o.m); const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), c = new T.Color(col), P = g.attributes.position, N = g.attributes.normal, s = this.p.length / 3;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b, o.glow || 0); } const I = g.index, l = I ? I.count : P.count; for (let i = 0; i < l; i++) this.ix.push(s + (I ? I.getX(i) : i)); return this;
  }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 4)); g.setIndex(this.ix); g.computeBoundingSphere(); return g; }
}

/** 모서리가 둥근 상자. 무늬 자리(uv)는 네모 상자와 같고 늘어나지 않음. k = 모서리를 나누는 수 */
export function rbox(w, h, d, r, k = 3) {
  const n = 2 * k + 1, g = new T.BoxGeometry(2, 2, 2, n, n, n), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, H = [w / 2, h / 2, d / 2], at = (i, H) => (i <= k ? -H + r * i / k : H - r * (n - i) / k), v = new T.Vector3(), q = new T.Vector3(), F = (n + 1) ** 2, A = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  for (let i = 0; i < P.count; i++) {
    const a = [0, 1, 2].map(j => { const x = P.getComponent(i, j); return at(Math.round((x + 1) / 2 * n), H[j]); }); v.set(...a); q.set(...a.map((x, j) => Math.max(-H[j] + r, Math.min(H[j] - r, x)))); v.sub(q).normalize(); N.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r);
    const [a0, a1] = A[i / F | 0]; U.setXY(i, at(Math.round(U.getX(i) * n), H[a0]) / H[a0] / 2 + .5, at(Math.round(U.getY(i) * n), H[a1]) / H[a1] / 2 + .5);
  } return g;
}
/** 동네 빛을 받는 재질. map = 그림, lit = 스스로 빛나는 곳(흰색), on = 그 세기 { value } */
export function propMat(E, { map, lit, on } = {}) {
  return new T.ShaderMaterial({ defines: map ? { MAP: 1 } : {}, uniforms: Object.assign({}, E.env.u, { uMap: { value: map || null }, uLit: { value: lit || null }, uOn: on || { value: 1 } }),
    vertexShader: `attribute vec4 color; varying vec4 vC; varying vec2 vU; varying vec3 vN; varying vec3 vW; ${E.env.vs} void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vU = uv; vC = color; fogAt(vW); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec4 vC; varying vec2 vU; varying vec3 vN; varying vec3 vW; varying vec4 vF; uniform float uD, uOn; uniform sampler2D uMap, uLit; ${E.env.fs}
#ifdef MAP
#define vC kC
#endif
      void main(){
#ifdef MAP
        vec4 kC = vec4(texture2D(uMap, vU).rgb, texture2D(uLit, vU).r * uOn);
#endif
        vec3 v = normalize(cameraPosition - vW), n = normalize(vN); ${PROP} c = mix(c, vF.rgb, vF.a);${OUT}` });
}
const cnv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n), S1 = new T.SphereGeometry(1, 14, 10);

/** 전기 스위치 상자. 앞뒤에 번개, 위에 등. { g 몸, parts 다리와 전선, off·on 재질, legs } */
export function switchBox(E) {
  const draw = (on, m) => cnv(256, 256, (c) => { c.scale(2, 2); const Y = m ? '#000' : on ? '#e9f5d6' : '#e9a91c', K = m ? (on ? '#fff' : '#000') : on ? '#6fd04a' : '#221d26'; c.fillStyle = Y; c.fillRect(0, 0, 128, 128); c.lineWidth = 11; c.strokeStyle = K; for (let i = -2; i < 10; i++) { c.beginPath(); c.moveTo(i * 24 + 4, 6); c.lineTo(i * 24 - 14, 24); c.moveTo(i * 24 + 4, 104); c.lineTo(i * 24 - 14, 122); c.stroke(); }
    if (!m) { c.strokeStyle = on ? '#b9d79c' : '#b97f12'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(12, 30, 104, 68, 7); c.stroke(); c.fillStyle = on ? '#8fb070' : '#8a5f10'; for (const [x, y] of [[18, 36], [110, 36], [18, 92], [110, 92]]) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } c.fillStyle = '#4b4250'; c.beginPath(); c.roundRect(100, 56, 7, 17, 3); c.fill(); }
    c.fillStyle = m ? (on ? '#fff' : '#3a3a3a') : on ? '#2f8a0c' : '#221d26'; c.beginPath(); c.moveTo(72, 33); c.lineTo(41, 69); c.lineTo(60, 69); c.lineTo(52, 95); c.lineTo(86, 56); c.lineTo(66, 56); c.closePath(); c.fill(); });
  const g = rbox(1.0, 1.0, .46, .09), U = g.attributes.uv, F = U.count / 6; for (let i = 0; i < F * 4; i++) U.setXY(i, .05, .5);   // 옆·위·아래는 민무늬
  const P = new Clay(); P.add(rbox(.78, .10, .40, .04), '#4a4654', { p: [0, .05, 0] }).add(rbox(.34, .46, .26, .05), '#5a5666', { p: [0, .29, 0] }).add(cyl(.045, .045, .5, 10), '#6d6878', { p: [.33, .25, 0] }).add(cyl(.11, .13, .06, 14), '#3c3946', { p: [0, 1.52, 0] }).add(S1, '#ffb03a', { p: [0, 1.59, 0], s: [.095, .11, .095], glow: 1 });
  return { g, parts: P.geo(), partM: propMat(E), off: propMat(E, { map: draw(0, 0), lit: draw(0, 1), on: { value: .35 } }), on: propMat(E, { map: draw(1, 0), lit: draw(1, 1), on: { value: 1 } }) };
}

/** 막차: 불 켜진 창, 행선판, 앞뒤 등. 앞이 +z, 가운데가 원점 위 1.2 */
export function lastBus(E) {
  // 그림 자리: 0~128 왼쪽 옆면 · 128~256 오른쪽(문이 늘 앞쪽, 글자는 바로) · 아래 줄: 앞 · 뒤 · 지붕. lit = 빛나는 곳만
  const draw = (m) => cnv(1024, 768, (c) => { c.scale(2, 2); const no = '#000', F = (k) => (m ? no : k), rr = (x, y, w, h, r, k) => { c.fillStyle = k; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }, say = (t, x, y, f, k) => { c.fillStyle = k; c.font = f + 'px C, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); };
    const win = (x, y, w, h, seat = 1) => { rr(x - 3, y - 3, w + 6, h + 6, 7, F('#241f33')); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, m ? '#d8d8d8' : '#fff0bd'); g.addColorStop(1, m ? '#7a7a7a' : '#f0b75e'); rr(x, y, w, h, 5, g); if (seat) for (const q of [.24, .72]) { rr(x + w * q - 7, y + h * .52, 14, h * .48, 5, m ? '#2a2a2a' : '#8a4a3a'); c.fillStyle = m ? '#3a3a3a' : '#a4604a'; c.beginPath(); c.arc(x + w * q, y + h * .50, 4.5, 0, 7); c.fill(); } c.fillStyle = m ? no : 'rgba(255,255,255,.30)'; if (!m) { c.beginPath(); c.moveTo(x + 6, y + h); c.lineTo(x + 18, y); c.lineTo(x + 28, y); c.lineTo(x + 16, y + h); c.fill(); } };
    c.fillStyle = F('#f0b73a'); c.fillRect(0, 0, 512, 384);
    for (const q of [0, 1]) { c.save(); c.translate(q ? 512 : 0, q * 128); if (q) c.scale(-1, 1); c.fillStyle = F('#f2b93c'); c.fillRect(0, 0, 512, 128); c.fillStyle = F('#fff2d2'); c.fillRect(0, 70, 512, 7); for (let i = 0; i < 7; i++) if (i !== 2) win(20 + i * 69, 18, 56, 42); c.fillStyle = F('#d2453a'); c.fillRect(0, 84, 512, 44); c.fillStyle = F('#a8322b'); c.fillRect(0, 116, 512, 12); rr(154, 10, 64, 112, 7, F('#241f33')); for (const x of [159, 188]) { win(x + 1, 18, 23, 58, 0); win(x + 1, 86, 23, 28, 0); } c.restore(); say('막차 · 선부동', q ? 512 - 318 : 318, q * 128 + 103, 24, m ? '#6a6a6a' : '#fff'); }
    c.fillStyle = F('#d2453a'); c.fillRect(0, 256, 256, 128); c.fillStyle = F('#f2b93c'); c.fillRect(0, 256, 256, 26); c.fillRect(128, 256, 128, 76); win(12, 290, 104, 42, 0); if (!m) { c.strokeStyle = '#241f33'; c.lineWidth = 3; c.beginPath(); c.moveTo(34, 332); c.lineTo(58, 308); c.moveTo(74, 332); c.lineTo(98, 308); c.stroke(); } rr(22, 260, 84, 22, 5, F('#15121c')); say('막차', 64, 272, 18, m ? '#fff' : '#ffb52e'); for (const x of [22, 106]) { c.fillStyle = m ? '#fff' : '#fff6d8'; c.beginPath(); c.arc(x, 354, 9.5, 0, 7); c.fill(); if (!m) { c.lineWidth = 2.5; c.strokeStyle = '#7d2620'; c.stroke(); } } rr(42, 346, 44, 18, 4, F('#7d2620'));
    win(146, 280, 92, 40, 0); for (const x of [136, 230]) rr(x, 340, 16, 24, 5, m ? '#d0d0d0' : '#ff3b2a'); rr(168, 346, 48, 16, 4, F('#fff'));
    c.fillStyle = F('#d9a231'); c.fillRect(256, 256, 256, 128); rr(282, 278, 204, 84, 10, F('#e6b34a')); });
  const g = rbox(1.75, 1.75, 5, .20, 4), U = g.attributes.uv, n = U.count / 6, put = (f, x0, y0, x1, y1) => { for (let i = f * n; i < (f + 1) * n; i++) U.setXY(i, (x0 + U.getX(i) * (x1 - x0)) / 512, 1 - (y0 + (1 - U.getY(i)) * (y1 - y0)) / 384); };
  put(0, 0, 0, 512, 128); put(1, 0, 128, 512, 256); put(2, 258, 258, 510, 382); put(3, 300, 330, 304, 334); put(4, 0, 256, 128, 384); put(5, 128, 256, 256, 384); g.translate(0, 1.2, 0);
  const P = new Clay(), W = cyl(.36, .36, .26, 20).rotateZ(Math.PI / 2), H = cyl(.19, .19, .28, 14).rotateZ(Math.PI / 2); for (const x of [-.78, .78]) for (const z of [1.6, -1.5]) P.add(W, '#191722', { p: [x, .36, z] }).add(H, '#b9b6c4', { p: [x, .36, z] });
  P.add(rbox(1.8, .20, .20, .07), '#3a3644', { p: [0, .42, 2.50] }).add(rbox(1.8, .20, .20, .07), '#3a3644', { p: [0, .42, -2.50] }).add(rbox(1.0, .20, 1.3, .08), '#e9dfc8', { p: [0, 2.15, -.7] }); for (const x of [-1, 1]) P.add(cyl(.02, .02, .34, 6), '#2a2632', { p: [x * .98, 1.72, 2.36], r: [0, 0, x * .9] }).add(rbox(.12, .30, .09, .04), '#2a2632', { p: [x * 1.10, 1.52, 2.38] });
  return { g, parts: P.geo(), partM: propMat(E), m: propMat(E, { map: draw(0), lit: draw(1), on: { value: .62 } }) };
}
