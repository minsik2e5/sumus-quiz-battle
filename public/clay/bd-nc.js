// bd-nc.js — PART 6 눈치게임 선생님 화면 배경 (3D 점토 한 장). backdrop3d.js 가 import 해서 쓴다.
// 동그란 파스텔 섬 광장: 뒤쪽에 낮은 계단식 관람석(반원), 가운데 크림색 광장, 둘레 숫자 돌, 양옆 야자수·꽃덤불, 바다·먼 섬·구름.
// 위 가운데(큰 숫자 공·안내 띠 자리)는 하늘만 두어 2D 글자가 잘 읽히게.
//
// P = { u, gy, hz }  (그림 px)  u = 바닥 1칸 px(H/9), gy = 세계 원점(캐릭터 발 기준) 화면 y(H·0.72), hz = 수평선 화면 y(H·0.34)
//   카메라는 정사영 22° (nc-host.html 의 LIVE3D 캐릭터와 같은 ncCam) → 캐릭터 발(바닥 y=0)이 섬 윗면에 정확히 선다.
//   섬은 화면 가운데(W/2)에 고정. 대기실에서 캐릭터 무리가 오른쪽으로 비켜도 섬이 넓어서 그대로 섬 위다 (배경 다시 굽지 않음).
// islandBase() 는 bd-rx.js(PART 8)도 같이 쓴다.
import { H3 } from './backdrop3d.js';

export const NC_E = 22 * Math.PI / 180;
/** 눈치게임 카메라 (배경 굽기 + LIVE3D 캐릭터가 같이 씀). P = { u, gy } — css px · 그림 px 어느 쪽이든 같은 배율이면 같은 카메라 */
export function ncCam(h3, W, H, P) { return h3.orthoCam(W, H, P.u, P.gy, NC_E); }
/** 섬 광장 빛 (배경 + LIVE3D 캐릭터 같은 빛) */
export function ncLight(L) {   // (예전 LIVE3D 빛 그대로: 캐릭터 모습 안 바뀜)
  L.sun.color.set('#fff1d6'); L.sun.position.set(-5, 10, 7); L.hemi.color.set('#eaf6ff');
}

/**
 * 공용 섬 바탕 (하늘·바다·먼 섬·구름·해·섬 몸통). 돌려줌: 장면을 꾸밀 도구와 치수
 * o = { back, front }  섬 윗면 뒤·앞 가장자리의 화면 y 비율(H 대비), o.palette 로 색 바꾸기
 */
export function islandBase(scene, W, H, P, o = {}) {
  const { T, k, PI, mk, gradTex, basic, cloud, hill, palm, zAt } = H3;
  const rnd = H3.rnd;
  const u = P.u, gy = P.gy, hz = P.hz, e = NC_E, ce = Math.cos(e), se = Math.sin(e);
  const cam = ncCam(H3, W, H, P);
  const hw = W / 2 / u;
  const Z = (py, y0 = 0) => zAt(py, gy, u, e, y0);              // 화면 y → 깊이
  const Yat = (py, z) => ((gy - py) / u + z * se) / ce;           // 깊이 z 에서 화면 y 에 보이는 높이
  const yW = -.55;                                                // 바다 높이
  const zFar = Z(hz, yW);                                         // 수평선(바다 끝)

  // ── 하늘 ──
  const h = hz / H;
  scene.background = gradTex([[0, '#86ccff'], [h * .5, '#b4e3ff'], [h * .9, '#dcf3ff'], [h, '#f2fbff'], [h + .002, '#9fe0ee'], [1, '#9fe0ee']]);
  // 해 (오른쪽 위 — 오른쪽 위 버튼·패널보다 아래 왼쪽)
  { const z = zFar - 6; scene.add(mk(k.sph(40), basic('#fff6cf'), [hw * .58, Yat(H * .2, z), z], [.6, .6, .2])); }
  // 구름 (가운데 위는 비움)
  [[-.8, .2, .55], [-.6, .1, .38], [-.42, .26, .3], [.4, .27, .32], [.82, .3, .5], [.95, .14, .34]].forEach(([fx, fy, s]) => {
    const z = zFar - 3 - rnd() * 2; scene.add(cloud(fx * hw, Yat(H * fy, z), z, s * hw / 7.5, '#ffffff'));
  });

  // ── 바다 ──
  const sea = mk(k.G('ncSea', () => new T.PlaneGeometry(1, 1)),
    k.Mt('ncSeaM', () => new T.MeshPhysicalMaterial({ color: '#58c8e4', roughness: .18, clearcoat: .7, clearcoatRoughness: .2, envMapIntensity: .6 })),
    [0, yW, (zFar + 30) / 2], [hw * 2 + 60, 30 - zFar, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  // 섬 둘레 얕은 물 (가운데 밝은 옥색 → 가장자리 사라짐)
  const shallowM = k.Mt('ncShallow', () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(200,250,238,.9)'); gr.addColorStop(.6, 'rgba(170,240,232,.6)'); gr.addColorStop(1, 'rgba(140,228,232,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  });
  // 수평선 쪽 밝은 띠 + 반짝임
  for (let i = 0; i < 60; i++) { const z = zFar + .3 + rnd() * 9; scene.add(mk(k.sph(8), basic('#ffffff'), [(rnd() - .5) * hw * 2.1, yW + .01, z], [.12 + rnd() * .3, .01, .03])); }
  // 먼 섬 (수평선, 양옆만)
  [[-.86, 2.6, .55, '#93d08a'], [-.62, 1.3, .32, '#a7d995'], [.6, 2.1, .45, '#9fd48d'], [.86, 1.2, .3, '#b2de9c']].forEach(([fx, sx, sy, col]) => {
    scene.add(hill(fx * hw, yW - .05, zFar + .9, sx * hw / 8, sy, .9, col));
  });
  scene.add(palm(-.84 * hw, yW + .35, zFar + 1, 1.1, 1)); scene.add(palm(.58 * hw, yW + .3, zFar + 1, .9, -1));

  // ── 섬 몸통 (둥근 네모 = 초타원: 앞쪽 모서리까지 넓어서 앞줄 끝 캐릭터도 섬 위) ──
  const zB = Z(H * (o.back ?? .47)), zF = Z(H * (o.front ?? .93));
  const cz = (zB + zF) / 2, A = hw * (o.wide ?? .94), B = (zF - zB) / 2;
  const sq = (s, n = 3.2, N = 96) => {   // 초타원 모양 (가운데 0,0 · 반지름 s·A, s·B)
    const sh = new T.Shape();
    for (let i = 0; i <= N; i++) {
      const a = i / N * PI * 2, c = Math.cos(a), si = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * A * s, y = Math.sign(si) * Math.pow(Math.abs(si), 2 / n) * B * s;
      i ? sh.lineTo(x, y) : sh.moveTo(x, y);
    }
    return sh;
  };
  // 납작한 판: 윗면 = top, 두께 th, 둥근 가장자리 bev
  const slab = (shape, top, th, bev, mat) => {
    const g = new T.ExtrudeGeometry(shape, { depth: Math.max(.001, th - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 4 });
    g.rotateX(-PI / 2);   // 모양의 y → -z, 두께 → +y
    g.translate(0, top - (th - bev), cz);
    g.computeVertexNormals();
    return mk(g, mat);
  };
  // 얕은 물
  { const m = mk(k.G('ncPlane', () => new T.PlaneGeometry(1, 1)), shallowM, [0, yW + .02, cz + .4], [A * 2.35, B * 2.6, 1], [-PI / 2, 0, 0]); m.castShadow = m.receiveShadow = false; m.renderOrder = 3; scene.add(m); }
  const pal = Object.assign({ cliff: '#e8bf80', sand: '#f7e1ab', grass: '#8ad672', grass2: '#b9e99a' }, o.palette || {});
  scene.add(slab(sq(1.02), yW - .05, .5, .12, k.clay('#dcae6c')));                    // 물속 밑둥
  scene.add(slab(sq(1), -.07, -yW + .3, .16, k.clay(pal.sand)));                     // 모래 (가장자리 둥글게)
  scene.add(slab(sq(.9), 0, .12, .05, k.clay(pal.grass)));                            // 잔디 (윗면 = 바닥 y 0)
  // 물가 거품 (섬 앞쪽 반 바퀴)
  for (let i = 0; i < 70; i++) {
    const a = PI * (.02 + .96 * i / 69), c = Math.cos(a), si = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / 3.2) * A * 1.035, z = cz + Math.pow(si, 2 / 3.2) * B * 1.05;
    scene.add(mk(k.sph(10), k.clay('#ffffff'), [x, yW + .03, z + (rnd() - .5) * .08], [.32 + rnd() * .3, .04, .1 + rnd() * .05], [0, -Math.atan2(Math.pow(si, 2 / 3.2) * B, x) + PI / 2, 0]));
  }
  // 그림자 안 드리울 먼 것 정리 (그림자 상자 밖)
  const finish = () => {
    scene.updateMatrixWorld(true);
    const wp = new T.Vector3();
    scene.traverse((m) => { if (m.isMesh) { m.getWorldPosition(wp); if (wp.z < zB - 3 || Math.abs(wp.x) > A + 3) m.castShadow = false; } });
  };
  return { T, k, PI, mk, rnd, u, gy, hz, hw, Z, Yat, yW, zFar, zB, zF, cz, A, B, sq, slab, cam, finish, e, ce, se };
}

/** 장식 도구 (두 장면 공용) */
export function decor(I) {
  const { T, k, PI, mk, rnd } = I;
  const flower = (x, y, z, s, col) => {
    const g = new T.Group(), M = k.clay(col);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; g.add(mk(k.sph(12), M, [Math.cos(a) * .55, 0, Math.sin(a) * .55], [.5, .16, .4], [0, -a, 0])); }
    g.add(mk(k.sph(10), k.clay('#FFC23C'), [0, .12, 0], .26));
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.set(-.5, rnd() * PI, 0); return g;
  };
  const bush = (scene, x, z, s, cols = ['#FF8FB1', '#ffffff', '#FFC9E0']) => {
    [[0, 0, 1], [.75, -.12, .72], [-.72, -.14, .7], [.2, .32, .62]].forEach(([a, b, r]) => scene.add(mk(k.sph(18), k.clay(r > .8 ? '#5fbf6c' : '#72cc7c'), [x + a * s, (.32 + b) * s, z + (rnd() - .5) * s * .3], [r * s, r * s * .78, r * s * .78])));
    for (let i = 0; i < 5; i++) scene.add(flower(x + (rnd() - .5) * s * 1.7, (.5 + rnd() * .3) * s, z + s * .45, s * .24, cols[i % cols.length]));
  };
  // 숫자 돌 (윗면에 숫자) — 눈치게임 1·2·3…
  const numTex = (n, bg, fg) => k.Mt('ncNum' + n + bg, () => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
    g.font = '900 84px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = fg; g.fillText(String(n), 64, 70);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return new T.MeshPhysicalMaterial({ map: t, roughness: .55, sheen: .4, sheenColor: new T.Color('#ffffff'), envMapIntensity: .5 });
  });
  const numStone = (scene, x, z, r, n, bg, fg = '#ffffff') => {
    scene.add(mk(k.cyl(r, r * 1.05, .1, 40), k.clay(bg), [x, .01, z]));
    const top = mk(k.G('ncDisk', () => new T.CircleGeometry(1, 40)), numTex(n, bg, fg), [x, .062, z], [r * .96, r * .96, 1], [-PI / 2, 0, 0]);
    top.castShadow = false; scene.add(top);
  };
  return { flower, bush, numStone };
}

export default function (scene, W, H, P) {
  const I = islandBase(scene, W, H, P, { back: .47, front: .93 });
  const { T, k, PI, mk, rnd, hw, Z, zB, zF, cz, A, B, sq, slab, cam } = I;
  const D = decor(I);

  // ── 가운데 광장: 크림색 둥근 마당 + 옅은 동심원 무늬 ──
  scene.add(slab(sq(.66, 2.4), .012, .03, .012, k.clay('#fff0cc')));
  for (const [s, col] of [[.56, '#ffdcae'], [.36, '#ffe3bb']]) {
    const g = new T.RingGeometry(1 - .035 / s, 1, 96);
    const m = mk(g, k.clay(col), [0, .03, cz], [A * s * .92, B * s * .92, 1], [-PI / 2, 0, 0]); m.castShadow = false; scene.add(m);
  }

  // ── 뒤쪽 계단식 관람석 (반원 3단, 파스텔) — 뒷줄 캐릭터 뒤에 낮게 ──
  {
    const cols = ['#ffa9c6', '#ffcb85', '#9edfc4'];
    const cxz = cz + B * .9;   // 반원 중심 (섬 앞쪽)
    const R0 = (cxz - zB) - B * .42;   // 첫 단 반지름 (뒷가장자리 안쪽)
    const span = Math.min(.24 * PI, Math.asin(Math.min(1, A * .8 / (R0 + 1.52))));   // 좁은 화면(4:3)에서도 섬 밖으로 안 나가게
    for (let i = 0; i < 3; i++) {
      const r0 = R0 + i * .5, r1 = r0 + .52, h = .16 + i * .15;
      const sh = new T.Shape();
      sh.absarc(0, 0, r1, PI / 2 - span, PI / 2 + span, false);
      sh.absarc(0, 0, r0, PI / 2 + span, PI / 2 - span, true);
      const g = new T.ExtrudeGeometry(sh, { depth: h - .08, bevelEnabled: true, bevelThickness: .04, bevelSize: .06, bevelSegments: 3, curveSegments: 48 });
      g.rotateX(-PI / 2); g.translate(0, .04, cxz); g.computeVertexNormals();
      scene.add(mk(g, k.clay(cols[i])));
      // 단 위 동글동글 방석
      const nC = 9 + i * 2;
      for (let j = 0; j < nC; j++) {
        const a = PI / 2 - span * .92 + (span * 1.84) * (j + .5) / nC, r = (r0 + r1) / 2;
        scene.add(mk(k.sph(14), k.clay(['#ffffff', '#fff6c8', '#ffe3ee'][j % 3]), [Math.cos(a) * r, h + .02, cxz - Math.sin(a) * r], [.17, .07, .15]));
      }
    }
  }

  // ── 둘레 숫자 돌 (양옆 앞쪽 — 캐릭터 줄 밖) ──
  const nCol = ['#FF6286', '#FFB23C', '#22C39C', '#4FA3FF', '#9b7bff', '#FF6286'];
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = i / 3, x = sd * (A * .86 - t * A * .06), z = cz + B * (-.05 + t * .62);
      D.numStone(scene, x, z, .34, sd < 0 ? i + 1 : 8 - i, nCol[(i + (sd > 0 ? 3 : 0)) % 6]);
    }
  }
  // ── 야자수 (뒤 양쪽) + 꽃덤불 ──
  scene.add(H3.palm(-A * .9, 0, zB + B * .35, 2.7, 1)); scene.add(H3.palm(-A * .74, 0, zB + B * .12, 1.9, 1));
  scene.add(H3.palm(A * .9, 0, zB + B * .35, 2.6, -1)); scene.add(H3.palm(A * .76, 0, zB + B * .14, 1.8, -1));
  D.bush(scene, -A * .55, zB + B * .2, .55); D.bush(scene, A * .55, zB + B * .2, .55);
  D.bush(scene, -A * .9, cz - B * .32, .42, ['#FFC23C', '#ffffff']); D.bush(scene, A * .9, cz - B * .32, .42, ['#FFC23C', '#ffffff']);
  // 작은 불가사리·조개 (앞쪽 모래)
  const starC = ['#FFC23C', '#FF8a6b', '#FF6FA0'];
  [[-.62, .97], [-.2, 1.0], [.3, .99], [.7, .96]].forEach(([fx, fz], i) => {
    const s = .2; scene.add(mk(k.star(1, .45, .3), k.clay(starC[i % 3]), [fx * A, -.02, cz + fz * B], [s, s, s * .6], [-PI / 2, 0, rnd() * PI]));
  });

  I.finish();
  return {
    cam,
    light: ncLight,
    shadowBox: [hw + 2, 22],
    blur: { y0: P.hz - P.u * .2, y1: P.hz + P.u * .9, px: 1.6 },
  };
}
