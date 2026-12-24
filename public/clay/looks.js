// looks.js — 선생님 화면 캐릭터의 빛. 시안(블렌더로 구운 배경, tools/blender/stage)의 해·하늘과 같은 값이라 배경과 한 그림처럼 보인다.
//   실시간 3D(live3d-core.js)와 그림 캐릭터(clay.js avatarImage 의 soft)가 같이 쓴다. 휴대폰·꾸미기·마스코트는 예전 빛(clay.js clayLook) 그대로.
// 게임에서 쓰는 법: LIVE3D.init({ …, light: 'day' | 'sunset' | 'night' })  (함수를 넘기면 예전 방식)
//   해 방향만 다르면 light: { look: 'day', dir: [x, y, z] }. → 3D 캐릭터 빛 + 2D 그림 캐릭터 색(AV.look)이 같이 바뀐다
// sun: [색, 세기, 방향] · sky / ground: 위 하늘빛 / 바닥에서 되비치는 빛(= 그늘 쪽 색. 밝은 모래·타일이라 따뜻하고 환하다) [빨, 초, 파] · exp: 노출
export const LOOKS = {
  day: { sun: ['#ffeecb', 3.9, [-5, 8, 5]], sky: [.45, .59, .72], ground: [.78, .55, .5], exp: .9 },
  sunset: { sun: ['#ffd3a6', 2.9, [-6, 5, 3.5]], sky: [.86, .7, .64], ground: [.82, .5, .46], exp: .9 },
  night: { sun: ['#ffedd6', 2.7, [-2.5, 8, 7]], sky: [.42, .37, .56], ground: [.6, .38, .4], exp: .9 },   // 달빛 + 앞 위에서 비추는 무대 조명
};

/** 조명·색감을 look 으로 바꾼다. 되돌리는 함수를 돌려줌 (그림 만드는 곳은 마스코트와 조명을 같이 쓰므로 그리고 나서 되돌린다) */
export function lookOn(T, renderer, L, light) {
  const k = LOOKS[light.look || light] || LOOKS.day, ls = [L.sun, L.hemi, L.fill, L.rim];
  const keep = ls.map((l) => [l, l.color.clone(), l.intensity, l.groundColor && l.groundColor.clone(), l.visible, l.position.clone()]), tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
  L.sun.color.set(k.sun[0]); L.sun.intensity = k.sun[1]; L.sun.position.set(...(light.dir || k.sun[2]));
  L.hemi.color.setRGB(...k.sky); L.hemi.groundColor.setRGB(...k.ground); L.hemi.intensity = Math.PI;
  L.fill.visible = L.rim.visible = false;   // 해 하나 + 하늘빛 (시안과 같게. 조명이 줄어 더 가볍다)
  renderer.toneMapping = T.LinearToneMapping; renderer.toneMappingExposure = k.exp;
  return () => { for (const [l, c, i, g, v, p] of keep) { l.color.copy(c); l.intensity = i; if (g) l.groundColor.copy(g); l.visible = v; l.position.copy(p); } renderer.toneMapping = tm; renderer.toneMappingExposure = ex; };
}

// 점토·천 재질 → 가벼운 재질 (주변 반사·솜털·결 계산 없음). 눈·금색·유리처럼 반짝이는 것은 반사만 조금 줄인다
const SOFT = new WeakMap();
export function softMaterial(T, m) {
  let s = SOFT.get(m); if (s) return s;
  const matte = m.isMeshStandardMaterial && !m.transparent && !(m.clearcoat > 0) && !(m.transmission > 0) && m.metalness < .2 && m.roughness > .3 && !m.userData?.keep;
  if (!matte) {
    s = m;
    if (m.isMeshPhysicalMaterial && m.clearcoat > 0 && !m.transparent) { s = m.clone(); s.clearcoat = Math.min(m.clearcoat, .3); s.clearcoatRoughness = Math.max(.25, m.clearcoatRoughness); if (m.metalness < .3) { s.roughness = Math.max(.42, m.roughness); s.specularIntensity = .5; } }   // 선글라스 알처럼 납작한 곳이 해를 그대로 비춰 하얗게 뜨지 않게
  }
  else {
    s = new T.MeshPhongMaterial({ color: m.color, map: m.map, alphaTest: m.alphaTest, side: m.side, vertexColors: m.vertexColors, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, specular: 0x2a2622, shininess: 14 });
    s.name = m.name;
  }
  SOFT.set(m, s); return s;
}
/** 캐릭터 한 명의 재질을 통째로 바꿔 끼움 */
export function soften(T, root) { root.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material)) o.material = softMaterial(T, o.material); }); }
