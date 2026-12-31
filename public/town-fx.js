// town-fx.js — 빔의 큰 순간에 쓰는 말랑한 물건들: 「변신!」 젤리(웅덩이·솟는 줄기), 튀는 방울, 「체포!」·「탈옥!」 별
// 모두 묶음 그리기(InstancedMesh)라 다 나와도 그리기 네 번 + 물드는 몸 한 번. 안 쓸 때는 0번. town-show.js 가 부름
import { T, TAU, CK, turn } from '/zt-3d.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u, io = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, pop = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);
const LIME = ['#7bea1f', '#92f02c', '#6ede1c'], PALE = ['#f3ff8a', '#fff7a0', '#e4ff7a'];

/** 굽은 줄기: 굵기 r(u) 로 가늘어지고, 끝에 공이 달림(ball > 0) */
function stem(pts, r, ball, n = 14, m = 9) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, n, 1, m), P = g.attributes.position, v = new T.Vector3(), o = new T.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); const k = r(i / n); for (let j = 0; j <= m; j++) { const q = i * (m + 1) + j; v.fromBufferAttribute(P, q).sub(o).multiplyScalar(k).add(o); P.setXYZ(q, v.x, v.y, v.z); } } g.computeVertexNormals();
  if (!ball) return g; const s = new T.SphereGeometry(ball, 14, 10), e = pts[pts.length - 1]; s.translate(...e); return join([g, s]);
}
function join(L) { const p = [], n = [], ix = []; let b = 0; for (const g of L) { p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) ix.push(i + b); b += g.attributes.position.count; } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setIndex(ix); return o; }
/** 가장자리가 울퉁불퉁한 납작한 웅덩이 */
function puddle() { const g = new T.LatheGeometry([[1.01, 0], [1, .022], [.94, .05], [.82, .06], [.55, .055], [0, .05]].map(q => new T.Vector2(...q)), 48), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, z), k = 1 + (.09 * Math.sin(a * 5 + 1) + .06 * Math.sin(a * 8 + 2.4)) * Math.hypot(x, z); P.setX(i, x * k); P.setZ(i, z * k); } g.computeVertexNormals(); return g; }
/** 통통한 별 */
function star() { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .52 : 1, a = i / 10 * TAU; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .12, bevelThickness: .14, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -.11); return g; }

/** 스스로 밝은 말랑한 살: 속이 비치는 가장자리 + 창문 모양 반짝임 */
const jelly = () => new T.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vC; void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.); vW = w.xyz; vN = mat3(m) * normal; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vN; varying vec3 vW; varying vec3 vC; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW), s = normalize(cross(vec3(0., 1., 0.), v)), f = normalize(v + vec3(0., .95, 0.) - s * .7); float a = clamp(dot(n, f) * .55 + .45, 0., 1.), r = 1. - max(dot(n, v), 0.), up = n.y * .5 + .5;
    vec3 c = vC * mix(vec3(.42, .62, .55), vec3(1.05), a * a) + vC * vC * vec3(.5, .55, .3) * (1. - up) * .5 + mix(vC, vec3(1., 1., .75), .45) * r * r * .42; vec3 h = normalize(v + f); float d = dot(n, h); c += vec3(1., 1., .96) * (smoothstep(.972, .985, d) * .78 + pow(max(d, 0.), 26.) * .22); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }`,
});

export function townFx(E) {
  const { scene, who } = E, mat = jelly(), M4 = new T.Matrix4(), Q = new T.Quaternion(), P3 = new T.Vector3(), S3 = new T.Vector3(), Eu = new T.Euler(), C = new T.Color();
  const many = (g, n) => { const m = new T.InstancedMesh(g, mat, n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return m; };
  const stems = many(stem([[0, -.04, 0], [0, .34, .05], [0, .68, .2], [0, .92, .42]], (u) => mix(.10, .036, Math.min(1, u * 1.25)), .098), 18), pool = many(puddle(), 2), drops = many(new T.SphereGeometry(1, 14, 10), 90), stars = many(star(), 60);
  const all = [stems, pool, drops, stars];
  const put = (m, x, y, z, rx, ry, rz, sx, sy, sz, col) => { if (m.count >= m.instanceMatrix.count) return; Eu.set(rx, ry, rz, 'YXZ'); m.setMatrixAt(m.count, M4.compose(P3.set(x, y, z), Q.setFromEuler(Eu), S3.set(sx, sy ?? sx, sz ?? sx))); C.set(col); m.instanceColor.setXYZ(m.count++, C.r, C.g, C.b); };
  const bits = []; let mo = null, mats = null;

  /** 방울(kind 'drop')이나 별('star')을 튀김. o = { n, cols, pow 옆으로, up 위로, size, ms, y } */
  function burst(x, y, z, o = {}) { const n = o.n || 16; for (let i = 0; i < n && bits.length < 130; i++) { const a = (i + Math.random() * .8) / n * TAU, p = (o.pow || 2.4) * (.55 + Math.random() * .7); bits.push({ k: o.kind || 'drop', x: x + Math.sin(a) * (o.r || .2), y, z: z + Math.cos(a) * (o.r || .2), vx: Math.sin(a) * p, vz: Math.cos(a) * p, vy: (o.up || 3) * (.6 + Math.random() * .65), s: (o.size || .07) * (.55 + Math.random() * .9), t: 0, ms: (o.ms || 1100) * (.75 + Math.random() * .5), a: Math.random() * TAU, w: (Math.random() - .5) * 9, c: (o.cols || LIME)[i % (o.cols || LIME).length], g: o.g ?? 7, lo: o.lo ?? 0 }); } }

  /** 엔진의 캐릭터 살에 「어느 높이까지만」을 더한 두 벌: 위는 원래 모습, 아래는 좀비 모습 */
  function skins(src) {
    if (mats && mats.src === src) return mats; if (!/varying vec3 vW/.test(src.fragmentShader || '')) return null; const uCut = { value: new T.Vector4() };
    const make = (z) => { let f = src.fragmentShader.replace('void main(){', `uniform vec4 uCut; void main(){ float cw = atan(vW.x - uCut.z, vW.z - uCut.w), cy = vW.y - uCut.x - sin(cw * 5. + uCut.y) * .035 - sin(cw * 9. - uCut.y * 1.7) * .022 - max(sin(cw * 3. + 1.), 0.) * .05; if (${z ? 'cy > 0.' : 'cy < 0.'}) discard; `).replace('z = uA.w', `z = ${z}.`); const i = f.lastIndexOf('}'); f = f.slice(0, i) + (z ? ' gl_FragColor.rgb += vec3(.30, .34, .10) * smoothstep(-.07, 0., cy);' : ' gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.42, .66, .16), smoothstep(.055, 0., cy) * .8);') + f.slice(i); return new T.ShaderMaterial({ uniforms: Object.assign({}, src.uniforms, { uCut }), vertexShader: src.vertexShader, fragmentShader: f }); };
    return (mats = { src, uCut, h: make(0), z: make(1) });
  }
  const ghost = new T.Mesh(new T.BufferGeometry(), mat); ghost.visible = false; ghost.scale.setScalar(CK); ghost.rotation.order = 'YXZ'; scene.add(ghost);

  /** 「변신!」 시작: 젤리가 솟고 몸이 아래부터 연두로 물듦. at() = 시작한 때, ms = 다 물드는 때까지 */
  function morph(id, at, ms = 1350) { stop(); const w = who.get(id); if (!w) return false; w.fx = null; mo = { id, w, at, ms, src: w.m.material, seed: Math.random() * 9, k: 0, x: w.x, z: w.z }; return true; }
  function stop() { if (!mo) return; const w = mo.w; if (w.m.material !== mo.src) w.m.material = mo.src; w.noTag = false; ghost.visible = false; mo = null; }

  function jam(t, dt) {
    const { w, ms } = mo, q = t - mo.at(), u = clamp((q - 260) / (ms - 260), 0, 1), out = io((q - ms - 420) / 420), y0 = -(w.lo || 0); if (q > ms + 900 || who.get(mo.id) !== w) { stop(); return; }
    mo.x += (w.x - mo.x) * Math.min(1, dt * 3); mo.z += (w.z - mo.z) * Math.min(1, dt * 3); const X = mo.x, Z = mo.z;
    // 몸: 다 물들면 원래 그리기로 돌려줌
    const S = u < 1 && w.on && skins(mo.src), G = S && (E.geoMap.get(w.key + 'z0') || E.geoMap.get(w.key + 'z1'));
    if (G) { if (!G.boundingBox) G.computeBoundingBox(); const y = w.m.position.y, sh = Math.sin(t / 19) * .018 * (1 - u); w.zom = 0; w.look = 0; w.glow = 0; w.noTag = true; w.a.w = io(q / 420) * .8; w.m.position.x += sh; w.m.material = S.h; ghost.geometry = G; ghost.material = S.z; ghost.visible = w.m.visible; ghost.position.copy(w.m.position); ghost.rotation.copy(w.m.rotation); ghost.onBeforeRender = w.m.onBeforeRender; S.uCut.value.set(y - .06 + (G.boundingBox.max.y * CK + .16) * u, t / 260, w.m.position.x, w.m.position.z); }
    else { if (w.m.material !== mo.src) w.m.material = mo.src; ghost.visible = false; w.noTag = false; const j = clamp((q - ms) / 420, 0, 1); if (j < 1) { w.m.position.y += Math.sin(j * Math.PI) * .42; w.m.scale.set(CK * (1 - .12 * Math.sin(j * Math.PI * 2)), CK * (1 + .16 * Math.sin(j * Math.PI * 2)), CK * (1 - .12 * Math.sin(j * Math.PI * 2))); } else w.m.scale.setScalar(CK); }
    const k = pop(q / 420) * (1 - out); if (k > .01) put(pool, X, y0 + .012, Z, 0, mo.seed, 0, .96 * k, .9 + .1 * Math.sin(t / 200), .96 * k, '#66d61a');
    const eye = Math.atan2(E.cam.position.x - X, E.cam.position.z - Z);   // 카메라 앞쪽 줄기는 낮게: 얼굴이 보이게
    for (let i = 0; i < 13; i++) { const a = mo.seed + i / 13 * TAU + (i % 3) * .13, h = (.46 + .34 * ((i * 7 % 5) / 4)) * pop((q - 60 - (i * 5 % 13) * 26) / 430) * (1 - io((q - ms - 180 - i * 14) / 420)) * (1 - .5 * Math.max(0, Math.cos(a - eye))); if (h < .02) continue; const r = .56 + .14 * (i % 2), s = .72 + .22 * (i * 3 % 4) / 3; put(stems, X + Math.sin(a) * r, y0, Z + Math.cos(a) * r, .1 * Math.sin(t / 210 + i * 1.7), a, .12 * Math.sin(t / 260 + i), s, h, s, LIME[i % 3]); }
    for (const [i, [a, n]] of [[240, 12], [760, 10], [ms, 22]].entries()) if (mo.k === i && q >= a) { mo.k++; burst(X, y0 + .25 + i * .22, Z, { n, pow: 1.5 + i * .45, up: 3 + i * .5, size: .062, lo: y0, r: .4, cols: i === 1 ? PALE : [...LIME, PALE[0]] }); }
  }

  /** 처음 나올 때 안 멈칫하게, 대기실에서 그리는 법을 미리 만들어 둠 */
  let ready = false;
  function warm() { const w = who.values().next().value; if (ready || !w) return; ready = true; const S = skins(w.m.material), g = new T.Group(); if (S) for (const m of [S.h, S.z]) g.add(new T.Mesh(w.m.geometry, m)); try { for (const o of [g, ...all]) E.R.compile(o, E.cam, scene); } catch (e) { console.warn('town-fx', e.message); } }

  return {
    burst, morph, stop, warm, get id() { return mo && mo.id; },
    /** 매 장면: 틀이 사람 자리를 정한 뒤 */
    draw(t, dt) {
      for (const m of all) m.count = 0; if (mo) jam(t, dt);
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt * 1000; if (b.t > b.ms) { bits.splice(i, 1); continue; } b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const r = b.s; if (b.y < b.lo + r && b.vy < 0) { b.y = b.lo + r; b.vy *= -.42; b.vx *= .6; b.vz *= .6; } const s = r * Math.min(1, b.t / 90) * clamp((b.ms - b.t) / 260, 0, 1); if (s < .002) continue; b.a += b.w * dt; if (b.k === 'star') put(stars, b.x, b.y, b.z, 0, Math.atan2(E.cam.position.x - b.x, E.cam.position.z - b.z) + Math.sin(b.a) * .7, b.a, s, s, s, b.c); else { const q = 1 + clamp(Math.abs(b.vy) * .05, 0, .3); put(drops, b.x, b.y, b.z, 0, 0, 0, s / q, s * q, s / q, b.c); } }
      for (const m of all) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
    },
  };
}
