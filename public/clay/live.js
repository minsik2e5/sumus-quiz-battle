// live.js — 실시간 3D 무대용: 그리기 수(draw call) 줄이기.
// 캐릭터 한 명 = 원래 조각 ~65개(그림자까지 ~120번 그림). 여기서는
//  1) 어떤 마디가 움직이는지 직접 돌려 보고 정한다: 여러 기분(mood)으로 tick 을 돌리고 걷기·점프도 시켜 보며
//     위치·회전·크기·보이기가 바뀌는 물체를 "움직이는 것"으로 표시.
//  2) 나머지 정지 조각은 가장 가까운 움직이는 조상 안에서 "재질 종류"별로 하나로 합친다.
//     색만 다른 점토 재질끼리는 색을 꼭짓점 색으로 옮겨 한 덩어리로 (재질 종류 = 색을 뺀 성질이 같은 것).
import { makeMotion } from './motion.js';

const MOODS = ['idle', 'happy', 'wow', 'sad', 'sleep'];

function snap(o) {
  const p = o.position, q = o.quaternion, s = o.scale;
  return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, o.visible ? 1 : 0];
}
const differs = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 1e-5);

// 색을 뺀 재질 성질 → 같은 열쇠면 꼭짓점 색으로 합칠 수 있음
const PROPS = ['type', 'roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'transparent', 'opacity', 'side', 'depthWrite', 'depthTest', 'envMapIntensity', 'alphaTest', 'flatShading', 'toneMapped', 'fog', 'blending', 'transmission', 'iridescence', 'shininess'];
function sigOf(m) {
  if (m.map || m.alphaMap || m.emissiveMap || m.vertexColors || m.userData?.noMerge) return null;
  return PROPS.map((p) => String(m[p])).join('|') + '|' + (m.normalMap ? m.normalMap.uuid + m.normalScale.x : '-');
}
const shared = new Map();   // sig → 꼭짓점 색 재질 (모든 캐릭터가 같이 씀)
function vcMaterial(sig, src) {
  let m = shared.get(sig);
  if (!m) {
    m = src.clone(); m.vertexColors = true; m.color.set(0xffffff);
    if (m.emissive) m.emissive.set(0x000000);
    if (m.sheenColor && m.isMeshPhysicalMaterial) m.sheenColor.set(0xffffff).multiplyScalar(.75);
    shared.set(sig, m);
  }
  return m;
}

// list 의 조각들을 parent 좌표로 옮겨 한 지오메트리로. colors=true 면 각 조각의 재질 색(+emissive)을 꼭짓점 색으로
function bake(T, list, parent, mat, colors) {
  parent.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(parent.matrixWorld).invert(), m4 = new T.Matrix4(), n3 = new T.Matrix3(), v = new T.Vector3(), c = new T.Color();
  let nv = 0, ni = 0;
  for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = colors ? new Float32Array(nv * 3) : null;
  const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let vb = 0, ib = 0, cast = false, recv = false;
  for (const o of list) {
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
    m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
    if (colors) { c.copy(o.material.color); if (o.material.emissive) { c.r += o.material.emissive.r; c.g += o.material.emissive.g; c.b += o.material.emissive.b; } }
    for (let i = 0; i < P.count; i++) {
      const j = vb + i;
      v.fromBufferAttribute(P, i).applyMatrix4(m4); pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z;
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor[j * 3] = v.x; nor[j * 3 + 1] = v.y; nor[j * 3 + 2] = v.z;
      if (U) { uv[j * 2] = U.getX(i); uv[j * 2 + 1] = U.getY(i); }
      if (colors) { col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b; }
    }
    const flip = m4.determinant() < 0, n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, cc = I ? I.getX(i + 2) : i + 2;
      idx[ib++] = vb + a; idx[ib++] = vb + (flip ? cc : b); idx[ib++] = vb + (flip ? b : cc);
    }
    vb += P.count; cast ||= o.castShadow; recv ||= o.receiveShadow;
    o.removeFromParent();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const mm = new T.Mesh(g, mat); mm.castShadow = cast; mm.receiveShadow = recv; mm.renderOrder = list[0].renderOrder; mm.userData.live = 1;
  parent.add(mm); return mm;
}

// [mesh, holder] 목록을 holder 마다 재질 종류별로 합친다
function mergeInto(T, pairs) {
  const groups = new Map();
  for (const [o, h] of pairs) {
    const sig = sigOf(o.material), key = sig ?? o.material.uuid;
    if (!groups.has(h)) groups.set(h, new Map());
    const bm = groups.get(h); if (!bm.has(key)) bm.set(key, { sig, list: [] }); bm.get(key).list.push(o);
  }
  groups.forEach((bm, h) => bm.forEach(({ sig, list }) => {
    if (list.length < 2) return;
    if (!sig || list.every((o) => o.material === list[0].material)) bake(T, list, h, list[0].material, false);
    else bake(T, list, h, vcMaterial(sig, list[0].material), true);
  }));
}
const okMesh = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && !Array.isArray(o.material)
  && o.geometry?.attributes?.normal && !o.geometry.morphAttributes?.position;

/** api: buildAvatar 결과 (setMood 로 기분을 정한 뒤 부른다). 반환: { before, after } 보이는 조각 수 */
export function optimizeAvatar(T, api, { mood = 'idle' } = {}) {
  const root = api.group;
  const all = []; root.traverse((o) => all.push(o));
  const base = new Map(all.map((o) => [o, snap(o)]));
  const dyn = new Set([root]);
  const check = () => { for (const o of all) if (!dyn.has(o) && differs(base.get(o), snap(o))) dyn.add(o); };
  // 1) 움직여 보기
  const m = makeMotion(api, 7);
  let t = 0;
  for (const md of MOODS) {
    api.setMood(md);
    for (let i = 0; i < 24; i++) { t += 0.07; api.tick(0.07, t); check(); }
  }
  api.setMood(mood);
  for (let i = 0; i < 40; i++) {
    const sp = i < 14 ? 1.2 : i < 28 ? 3 : 0, h = i >= 28 ? Math.max(0, Math.sin((i - 28) / 12 * Math.PI)) * 0.4 : 0;
    m.update(0.05, { speed: sp, jumpH: h, jumpV: h ? (i < 34 ? 2 : -2) : 0 }); check();
  }
  for (const o of all) { const s = base.get(o); o.position.set(s[0], s[1], s[2]); o.quaternion.set(s[3], s[4], s[5], s[6]); o.scale.set(s[7], s[8], s[9]); o.visible = !!s[10]; }
  api.setMood(mood); api.lift = 0; api.air = 0; api.walk = 0; api.tick(0.016, 0);

  // 2) 움직이는 마디마다 그 아래 정지 조각 합치기
  let before = 0; root.traverse((o) => { if (o.isMesh && o.visible) before++; });
  const holderOf = (o) => { let p = o.parent; while (p && !dyn.has(p)) p = p.parent; return p; };
  const pairs = [];
  for (const o of all) {
    if (!okMesh(o) || dyn.has(o) || o.children.length) continue;
    const h = holderOf(o); let hidden = false; for (let p = o.parent; p && p !== h; p = p.parent) if (!p.visible) hidden = true;
    if (h && !hidden) pairs.push([o, h]);
  }
  mergeInto(T, pairs);
  let after = 0; root.traverse((o) => { if (o.isMesh && o.visible) after++; });
  return { before, after };
}

/** 통째로만 움직이는(안쪽은 정지) 물체들을 합친다. 무대 소품: mergeStatic(T, scene, [...소품]) · 마스코트: mergeStatic(T, masc, [...masc.children]) */
export function mergeStatic(T, parent, objs) {
  const pairs = [];
  objs.forEach((r) => r.traverse((o) => { if (okMesh(o)) { let hidden = false; for (let p = o; p && p !== parent; p = p.parent) if (!p.visible) hidden = true; if (!hidden) pairs.push([o, parent]); } }));
  mergeInto(T, pairs);
}
