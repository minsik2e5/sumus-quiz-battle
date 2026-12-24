// bd-mg.js — PART 2 무궁화 선생님 화면 배경 (3D 점토 한 장). backdrop3d.js 가 import 해서 쓴다.
// 바다 위 모래 둑길(캔디색 4줄 트랙) → 결승선 → 문어 술래가 서는 작은 섬. 하늘·구름·먼 섬.
//
// P = { HZ, Y0, HW, fp }  (그림 px)
//   mg-host.html 의 2D 원근과 똑같이 맞춘다: 화면 = [W/2 + x·HW·s, HZ + (Y0-HZ)·s],  s = 1/(1+K·z), K = 1.2
//   이건 "수평으로 바라보는 카메라가 바닥을 본 것"과 같은 식이라 원근 카메라로 정확히 겹친다.
//     카메라 높이 h, 초점거리 f(px), z=0 까지 거리 d0, 세계 가로 X = A·x 이면
//     바닥 점(깊이 d = d0(1+K z)) → 화면 y = HZ + f·h/d,  x = W/2 + f·A·x/d
//     ⇒ f·h/d0 = Y0-HZ,  f·A/d0 = HW.  f 는 보기 좋은 화각으로 고르고 나머지를 정한다.
//   fp = 결승 깃대 높이(2D 에서 120·s px) — 깃발 천은 2D 로 펄럭인다.
import { H3 } from './backdrop3d.js';

export const MG_K = 1.2;
/** 문어 무대 (배경 굽기 + 선생님 화면이 전구를 켤 때 같이 씀). z = 트랙 자리, rx = 트랙 x, rz·h = 세계 단위 */
export const MG_STAGE = { z: 1.2, rx: 1.02, rz: 1.45, h: .5,
  lamps: (S) => Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (.06 + .88 * i / 10); return [Math.cos(a) * S.rx * 1.03, S.h * .55, Math.sin(a) * S.rz * 1.03]; }) };
/**
 * 무궁화 카메라 (배경 굽기 + 선생님 화면 실시간 3D 캐릭터 LIVE3D 가 같이 씀 → 캐릭터가 구운 둑길 위에 정확히 선다)
 * P.m = 화면 당겨 보기 배율(없으면 1). 배율만 바뀌면 카메라 자리·세계 치수는 그대로이고 렌즈만 길어진다
 * W, H, P 는 같은 배율이면 css px · 그림 px 어느 쪽이든 결과 카메라가 같다.
 * 돌려줌: { cam, A, f, d0, h, Lz, zc, camZ }
 */
export function mgCam(T, W, H, P) {
  const HZ = P.HZ, Y0 = P.Y0, HW = P.HW, K = MG_K;
  const A = 3;                              // 트랙 x 1 = 세계 3
  const f = H * 1.25 * (P.m || 1);          // 초점거리(px)
  const d0 = f * A / HW, h = A * (Y0 - HZ) / HW, Lz = d0 * K;   // Lz = 트랙 z 1 의 세계 길이
  const zc = .55;                           // 세계 원점 = 트랙 z 0.55 (그림자 상자 가운데)
  // 카메라: 수평으로 바라봄. 수평선이 화면 HZ 에 오도록 큰 틀의 가운데를 수평선에 두고 잘라 쓴다
  const fullH = 2 * Math.max(HZ, H - HZ);
  const cam = new T.PerspectiveCamera(2 * Math.atan(fullH / 2 / f) * 180 / Math.PI, W / fullH, 1.5, 700);   // 가깝다/멀다 범위는 좁게 (깊이 정밀도)
  cam.setViewOffset(W, fullH, 0, fullH / 2 - HZ, W, H);
  const camZ = Lz * zc + d0;
  cam.position.set(0, h, camZ); cam.lookAt(0, h, camZ - 10); cam.updateProjectionMatrix();
  return { cam, A, f, d0, h, Lz, zc, camZ };
}
/** 무궁화 빛 (배경 굽기 + LIVE3D 캐릭터 같은 빛) */
export function mgLight(L) {
  L.sun.color.set('#fff4e4'); L.sun.intensity = 3.6; L.sun.position.set(-5, 10, 6);
  L.hemi.color.set('#eaf6ff'); L.hemi.groundColor.set('#f0d8b8'); L.hemi.intensity = .95;
  L.rim.color.set('#ffe0ee'); L.rim.intensity = 1.6;
}
export default function (scene, W, H, P) {
  const { T, k, PI, mk, box, rbox, gradTex, basic, cloud, masc, palm, foam, hill, lighter } = H3;
  const rnd = H3.rnd;
  const HZ = P.HZ, Y0 = P.Y0, HW = P.HW;
  const { cam, A, f, h, Lz, zc, camZ } = mgCam(T, W, H, P);
  const X = (x) => A * x, Z = (z) => -Lz * (z - zc);
  // 화면 y(px) 에 보이는, 카메라에서 깊이 D 인 곳의 높이
  const yAt = (py, D) => h + (HZ - py) / f * D;
  const xAt = (fx, D) => fx * W / 2 / f * D;   // fx: -1(왼쪽 끝) ~ 1(오른쪽 끝)

  // ── 하늘 (수평선 위치에 맞춘 세로 그라데이션) ──
  const hz = HZ / H;
  scene.background = gradTex([[0, '#7cc8ff'], [hz * .55, '#aee0ff'], [hz * .92, '#d6f0ff'], [hz, '#e8f7ff'], [hz + .01, '#bfeaf2'], [1, '#bfeaf2']]);
  // 해 (오른쪽 위) — 빛 번짐이 둘레를 감싼다
  { const D = 400; scene.add(mk(k.sph(40), basic('#fff6d2'), [xAt(.66, D), yAt(HZ * .36, D), camZ - D], [D * .045, D * .045, 2])); }
  // 구름 (멀리, 가운데 위 글자판은 피해서)
  [[-.86, .62, 2.1], [-.5, .82, 1.3], [.44, .84, 1.4], [.9, .66, 1.7]].forEach(([fx, fy, s]) => {
    const D = 95 + rnd() * 20; scene.add(cloud(xAt(fx, D), yAt(HZ * fy, D), camZ - D, s * D / 40, '#ffffff'));
  });

  // ── 바다: 깊은 바닥 + 둑길 둘레 얕은 모래톱 + 반투명 물 ──
  const yW = -.28;
  const floor = mk(k.G('mgFloor', () => new T.PlaneGeometry(1, 1)), k.Mt('mgFloorM', () => new T.MeshStandardMaterial({ color: '#2f9fc6', roughness: .9 })),
    [0, -2.2, camZ - 700], [3000, 1500, 1], [-PI / 2, 0, 0]);
  floor.castShadow = false; scene.add(floor);
  // 둑길·섬 둘레 얕은 물: 가운데가 밝고 가장자리로 사라지는 연한 옥색 판 (물 위에 겹침)
  const shallowM = k.Mt('mgShallow', () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(190,246,236,.85)'); gr.addColorStop(.55, 'rgba(160,236,230,.55)'); gr.addColorStop(1, 'rgba(120,220,230,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  });
  const shallow = (x, z, sx, sz) => { const m = mk(k.G('mgPlane', () => new T.PlaneGeometry(1, 1)), shallowM, [x, yW + .015, z], [sx, sz, 1], [-PI / 2, 0, 0]); m.castShadow = m.receiveShadow = false; m.renderOrder = 3; scene.add(m); };
  const sea = mk(k.G('mgSea', () => new T.PlaneGeometry(1, 1)),
    k.Mt('mgSeaM', () => new T.MeshPhysicalMaterial({ color: '#5fd0e6', roughness: .15, clearcoat: .8, clearcoatRoughness: .15, transparent: true, opacity: .72, envMapIntensity: .7, depthWrite: false })),
    [0, yW, camZ - 900], [4000, 1900, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; sea.receiveShadow = true; sea.renderOrder = 2; scene.add(sea);
  shallow(0, Z(.45), X(4.2), Lz * 2.1); shallow(0, Z(1.34), X(7.4), Lz * 1.0);
  // 수평선 반짝임
  for (let i = 0; i < 60; i++) { const D = 60 + rnd() * 260; scene.add(mk(k.sph(8), basic('#ffffff'), [xAt((rnd() - .5) * 2.2, D), yW + .02, camZ - D], [.4 + rnd() * .9, .01, .09])); }

  // ── 먼 섬들 (수평선) ──
  [[-.82, 260, 26, 5, '#93d08a'], [-.52, 320, 14, 3, '#a7d995'], [.6, 280, 22, 4.5, '#9fd48d'], [.9, 230, 12, 3, '#b2de9c']].forEach(([fx, D, sx, sy, col]) => {
    scene.add(hill(xAt(fx, D), yW - .4, camZ - D, sx, sy, 8, col));
  });
  scene.add(palm(xAt(-.8, 255), yW + 3.2, camZ - 250, 9, 1)); scene.add(palm(xAt(-.88, 262), yW + 2.4, camZ - 256, 7, 1));
  scene.add(palm(xAt(.62, 275), yW + 2.8, camZ - 270, 8, -1));

  // ── 모래 둑길 (윗면 y=0) ──
  const zs = -.4, ze = 1.06, len = Lz * (ze - zs), zm = Z((zs + ze) / 2);
  scene.add(rbox(X(1.08) * 2, .7, len, k.clay('#f6e2b0'), [0, -.7, zm], .22));
  scene.add(rbox(X(1.2) * 2, .5, len + .6, k.clay('#ead09a'), [0, -.72, zm], .3));    // 젖은 모래 가장자리
  // 물가 거품 (둑길 양옆): 살짝 굽이치는 납작한 흰 띠
  for (const sd of [-1, 1]) for (const [off, r] of [[.12, .16], [.5, .07]]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const z = zs + (ze - zs) * i / 40; pts.push(new T.Vector3(sd * (X(1.2) + off + Math.sin(i * 1.7 + sd) * .08 + rnd() * .04), 0, Z(z))); }
    const m = mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, r, 8), k.clay('#ffffff'), [0, yW + .01, 0], [1, .3, 1]);
    m.castShadow = false; scene.add(m);
  }
  // 캔디색 4줄 트랙
  const C = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C'];
  const tz0 = -.4, tz1 = .975, tl = Lz * (tz1 - tz0);
  for (let i = 0; i < 4; i++) {
    const x0 = -1 + i * .5;
    scene.add(rbox(X(.5) - .1, .06, tl, k.clay(lighter(C[i], .5)), [X(x0 + .25), -.045, Z((tz0 + tz1) / 2)], .03));
  }
  // 거리 표시 (아주 옅은 흰 줄)
  for (let i = 1; i < 10; i++) scene.add(box(X(2) - .1, .02, .07, k.clay('#fffaf0'), [0, .012, Z(i / 10)]));
  // 출발선 + START 글자
  scene.add(rbox(X(2.08), .05, .22, k.clay('#ffffff'), [0, -.02, Z(0)], .02));
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.font = '900 104px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText('START', 256, 68);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
    const m = mk(k.G('mgStart', () => new T.PlaneGeometry(1, 1)), new T.MeshStandardMaterial({ map: tx, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }),
      [0, .02, Z(0) + .75], [2.4, .6, 1], [-PI / 2, 0, 0]);
    m.castShadow = false; scene.add(m);
  }
  // 결승선 (체크무늬, z 1 을 가운데로)
  { const n = 16, rows = 2, dz = .025;
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const xa = -1.06 + 2.12 * (i + .5) / n, za = 1 + (j - rows / 2 + .5) * dz;
      scene.add(box(X(2.12 / n) - .01, .05, Lz * dz - .01, k.clay((i + j) % 2 ? '#3a2f3c' : '#ffffff'), [X(xa), -.005, Z(za)]));
    }
  }
  // 결승 깃대 (천은 2D 로 펄럭임)
  const poleH = (P.fp || 120) * A / HW;
  for (const sd of [-1, 1]) {
    scene.add(mk(k.cyl(.07, .08, poleH, 18), k.clay('#fff6ea'), [X(sd * 1.1), poleH / 2, Z(1)]));
    scene.add(mk(k.sph(20), k.clay(sd < 0 ? '#FF6286' : '#4FA3FF'), [X(sd * 1.1), poleH + .05, Z(1)], .13));
    scene.add(mk(k.cyl(.22, .26, .12, 24), k.clay('#e6c98f'), [X(sd * 1.1), .04, Z(1)]));
  }

  // ── 술래 섬 (결승선 너머) ──
  const zI = 1.34;
  scene.add(mk(k.sph(72), k.clay('#f6e2b0'), [0, -.62, Z(zI)], [X(2.9), .66, Lz * .36]));
  scene.add(mk(k.sph(72), k.clay('#ead09a'), [0, -.8, Z(zI)], [X(3.05), .6, Lz * .38]));
  // 섬 가장자리 거품
  for (let i = 0; i < 40; i++) {
    const a = PI * (i / 39), ex = Math.cos(a) * X(3.08), ez = Z(zI) + Math.sin(a) * Lz * .39;
    if (Math.abs(ex) < X(1.3)) continue;
    scene.add(mk(k.sph(12), k.clay('#ffffff'), [ex, yW + .02, ez + (rnd() - .5) * .3], [.6 + rnd() * .4, .05, .25]));
  }
  // 문어 무대: 앞면에 전구가 줄지어 박힌 납작한 단 (윗면에 2D 문어가 서고, 전구 불빛은 mg-host.html 이 초록·빨강으로 켠다)
  { const RX = X(MG_STAGE.rx), RZ = MG_STAGE.rz, HH = MG_STAGE.h, z = Z(MG_STAGE.z);
    scene.add(mk(k.cyl(1, 1.03, HH, 72), k.clay('#FF6FA0'), [0, HH / 2 - .02, z], [RX, 1, RZ]));
    scene.add(mk(k.cyl(1.045, 1.06, .12, 72), k.clay('#ffffff'), [0, .05, z], [RX, 1, RZ]));
    scene.add(mk(k.cyl(.99, 1.03, .1, 72), k.clay('#fff1f6'), [0, HH, z], [RX, 1, RZ]));
    for (const [x, y, zz] of MG_STAGE.lamps(MG_STAGE)) scene.add(mk(k.sph(18), k.clay('#fff6da'), [X(x), y, z + zz], .13)); }
  // 야자수 (섬 뒤쪽, 문어 양옆)
  scene.add(palm(X(-.58), 0, Z(1.26), 4.6, 1)); scene.add(palm(X(-1.05), 0, Z(1.42), 3.8, 1));
  scene.add(palm(X(1.1), 0, Z(1.36), 4.4, -1)); scene.add(palm(X(1.6), 0, Z(1.48), 3.4, -1));
  scene.add(palm(X(-1.9), 0, Z(1.5), 3.2, 1));
  // 덤불 + 무궁화(분홍 꽃)
  const flower = (x, y, z, s, col) => {
    const g = new T.Group(), M = k.clay(col);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; g.add(mk(k.sph(14), M, [Math.cos(a) * .55, 0, Math.sin(a) * .55], [.55, .16, .42], [0, -a, 0])); }
    g.add(mk(k.sph(12), k.clay('#c8326a'), [0, .06, 0], [.32, .12, .32]));
    g.add(mk(k.sph(10), k.clay('#FFC23C'), [0, .2, 0], .12));
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.set(-.5, rnd() * PI, 0); return g;
  };
  const bush = (x, z, s) => {
    [[0, 0, 1], [.7, -.1, .75], [-.7, -.12, .7], [.2, .35, .65]].forEach(([a, b, r]) => scene.add(mk(k.sph(20), k.clay(r > .8 ? '#4fb862' : '#5fc672'), [x + a * s, (.35 + b) * s, z + (rnd() - .5) * s * .4], [r * s, r * s * .8, r * s * .8])));
    for (let i = 0; i < 4; i++) scene.add(flower(x + (rnd() - .5) * s * 1.6, (.55 + rnd() * .3) * s, z + s * .5, s * .28, rnd() < .5 ? '#FF6FA0' : '#ff9cc0'));
  };
  bush(X(-1.55), Z(1.3), 1.1); bush(X(-2.3), Z(1.42), .9); bush(X(1.75), Z(1.3), 1.05); bush(X(2.4), Z(1.44), .85);
  // 무궁화 꽃 고리 (섬 오른쪽 앞)
  { const cx = X(1.55), cz = Z(1.1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; scene.add(flower(cx + Math.cos(a) * .85, .14, cz + Math.sin(a) * .55, .34, i % 2 ? '#FF6FA0' : '#ffffff')); }
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI * 2; scene.add(mk(k.sph(12), k.clay('#4fb862'), [cx + Math.cos(a) * .85, .08, cz + Math.sin(a) * .55], [.2, .08, .14])); }
  }
  // 튜브 (분홍·흰 줄무늬) — 섬 왼쪽 앞
  { const g = new T.Group();
    for (let i = 0; i < 8; i++) g.add(mk(k.torus(1, .36, PI / 4 + .01), k.clay(i % 2 ? '#ffffff' : '#FF6286'), [0, 0, 0], null, [0, 0, i * PI / 4]));
    g.position.set(X(-1.6), .22, Z(1.12)); g.rotation.x = -PI / 2 + .25; g.scale.setScalar(.55); scene.add(g); }
  // 불가사리·조개 (모래 위 작은 장식)
  const starM = ['#FFC23C', '#FF8a6b', '#FF6FA0'];
  [[-1.25, 1.18, .28], [1.35, 1.24, .24], [-.8, 1.38, .3], [.75, 1.4, .26]].forEach(([x, z, s], i) => scene.add(mk(k.star(1, .45, .3), k.clay(starM[i % 3]), [X(x), .06, Z(z)], [s, s, s * .6], [-PI / 2, 0, rnd() * PI])));

  // ── 꽃게 바위 (둑길 오른쪽 물속, 2D 꽃게가 올라오는 곳) ──
  { const x = X(1.55), z = Z(.82);
    scene.add(mk(k.sph(24), k.clay('#7a8290'), [x, yW, z], [1.3, .7, .9]));
    scene.add(mk(k.sph(20), k.clay('#99a1ad'), [x - .6, yW + .15, z + .35], [.65, .45, .5]));
    scene.add(mk(k.sph(16), k.clay('#4fb862'), [x + .3, yW + .62, z - .1], [.35, .1, .3])); }   // 이끼
  // 물속 작은 바위 몇 개
  [[-1.75, .32, .45], [-2.3, .7, .6], [2.5, .45, .5]].forEach(([x, z, s]) => {
    scene.add(mk(k.sph(18), k.clay('#7a8290'), [X(x), yW, Z(z)], [s * 1.1, s * .75, s * .85]));
    scene.add(mk(k.sph(14), k.clay('#99a1ad'), [X(x) - s * .5, yW + s * .1, Z(z) + s * .3], [s * .5, s * .4, s * .45]));
  });

  // 먼 것(하늘·구름·먼 섬)은 그림자를 드리우지 않게 (그림자 상자 밖이라 엉뚱한 네모 그늘이 생김)
  scene.updateMatrixWorld(true);
  const wp = new T.Vector3();
  scene.traverse((o) => { if (o.isMesh) { o.getWorldPosition(wp); if (Math.abs(wp.z) > 24 || Math.abs(wp.x) > 20 || wp.y > 9) o.castShadow = false; } });
  return {
    cam,
    light: mgLight,
    shadowBox: [16, 30],
    // 먼 곳(섬 너머) 흐림 → 결승선부터 또렷
    blur: { y0: HZ + (Y0 - HZ) * .12, y1: HZ + (Y0 - HZ) * .29, px: 2.2 },
  };
}
