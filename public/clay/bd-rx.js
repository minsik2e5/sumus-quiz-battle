// bd-rx.js — PART 8 반응속도 결투 선생님 화면 배경 (3D 점토 한 장). backdrop3d.js 가 import 해서 쓴다.
// 섬 결투장: 둥근 네모 무대 매트(전구 테두리 · 가운데 나눔선 · 결승 두 사람 발판), 뒤 가운데 신호등 기둥(가로 3구 신호등),
// 양옆 분홍·파랑 깃발 —
// 2D 큰 신호 동그라미(#lamp)가 그 기둥 바로 위에 얹힌 것처럼 보이게. 야자수, 바다·먼 섬·구름.
//
// P = { u, gy, hz, lampB }  (그림 px)  u = H/9, gy = H·0.75, hz = 수평선(H·0.34), lampB = 2D 신호 동그라미 아래 끝 화면 y
//   카메라는 bd-nc.js 의 섬 카메라(정사영 22°)와 같은 식 — rx-host.html 의 LIVE3D 캐릭터도 rxCam 을 쓴다.
import { H3 } from './backdrop3d.js';
import { islandBase, decor, ncCam, ncLight } from './bd-nc.js';

/** 반응속도 카메라 = 섬 카메라 (P = { u, gy }) */
export const rxCam = ncCam;
export const rxLight = ncLight;

export default function (scene, W, H, P) {
  const I = islandBase(scene, W, H, P, { back: .48, front: .955 });
  const { T, k, PI, mk, rnd, hw, Z, Yat, zB, zF, cz, A, B, sq, slab, cam } = I;
  const D = decor(I);

  // ── 무대 매트 (둥근 네모, 연보라) + 흰 테두리 ──
  scene.add(slab(sq(.8, 5), .014, .04, .014, k.clay('#ffffff')));
  scene.add(slab(sq(.77, 5), .03, .04, .014, k.clay('#e7dcff')));
  // 가운데 나눔선 (점선, 앞뒤로)
  { const z0 = cz - B * .7, z1 = cz + B * .74, n = 9;
    for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + .5) / n; scene.add(H3.rbox(.14, .03, (z1 - z0) / n * .55, k.clay('#ffffff'), [0, .028, z], .01)); } }
  // 결승 두 사람 발판 (왼쪽 분홍 · 오른쪽 파랑) — rx-host 결승 자리 x = ±0.42·(W/2), 발 = H·0.88
  { const zD = Z(H * .88);
    [[-1, '#FF8FA8', '#ffd3de'], [1, '#7DB8FF', '#d4e7ff']].forEach(([sd, c1, c2]) => {
      const x = sd * .42 * hw;
      scene.add(mk(k.cyl(.95, .98, .04, 48), k.clay(c1), [x, .03, zD], [1, 1, .62]));
      scene.add(mk(k.cyl(.72, .72, .04, 48), k.clay(c2), [x, .045, zD], [1, 1, .62]));
    }); }
  // 매트 둘레 전구 (노랑·흰 번갈아)
  { const N = 64;
    for (let i = 0; i < N; i++) {
      const a = i / N * PI * 2, c = Math.cos(a), si = Math.sin(a), n = 5;
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * A * .8, z = cz - Math.sign(si) * Math.pow(Math.abs(si), 2 / n) * B * .8;
      scene.add(mk(k.sph(10), k.gloss(i % 2 ? '#fff3b0' : '#ffd25a'), [x, .07, z], .07));
    } }

  // ── 뒤 가운데 신호등 기둥 (가로 3구) — 머리 위쪽이 2D 신호 동그라미 바로 아래 ──
  { const zP = zB + B * .16, hh = .5, hwid = 1.62;
    const top = Math.max(.9, Yat(P.lampB != null ? P.lampB - 2 : H * .4, zP));
    const hy = top - hh / 2, poleH = hy - hh / 2;
    scene.add(mk(k.cyl(.42, .5, .16, 36), k.clay('#fff6ea'), [0, .06, zP]));          // 받침
    scene.add(mk(k.cyl(.11, .13, poleH, 20), k.clay('#fff6ea'), [0, poleH / 2, zP]));   // 기둥
    for (let i = 0; i < 4; i++) scene.add(mk(k.cyl(.135, .135, .09, 20), k.clay('#FF6286'), [0, poleH * (.22 + i * .2), zP]));   // 사탕 줄
    scene.add(H3.rbox(hwid - .29, hh, .2, k.clay('#4a5474'), [0, hy - hh / 2, zP], .16));   // 신호등 몸통 (rbox 는 둥근 테두리만큼 가로·깊이가 .29 커짐 → 앞면 zP+.24)
    [['#ff7086', -1], ['#ffd45e', 0], ['#5ee89a', 1]].forEach(([c, j]) => {
      const x = j * hwid * .3;
      scene.add(mk(k.sph(20), k.clay(c), [x, hy, zP + .21], [.17, .17, .1]));            // 불 (동글)
      scene.add(mk(k.sph(10), H3.basic('#ffffff'), [x - .05, hy + .06, zP + .31], [.045, .035, .01]));   // 반짝
      scene.add(mk(k.torus(.21, .04, PI), k.clay('#3a4256'), [x, hy + .01, zP + .28], [1, 1, 1]));   // 차양
    });
  }

  // ── 양옆 깃발 기둥 (왼쪽 분홍 · 오른쪽 파랑 — 결투 두 편) ──
  for (const sd of [-1, 1]) {
    const x = sd * A * .62, z = zB + B * .22, h = 2.2, col = sd < 0 ? '#FF8FA8' : '#7DB8FF';
    scene.add(mk(k.cyl(.3, .36, .14, 28), k.clay('#fff6ea'), [x, .06, z]));
    scene.add(mk(k.cyl(.06, .07, h, 16), k.clay('#fff6ea'), [x, h / 2, z]));
    scene.add(mk(k.sph(16), k.clay('#FFC23C'), [x, h + .06, z], .12));
    const sh = new T.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(-sd * .55, -.32, -sd * 1.05, -.3); sh.quadraticCurveTo(-sd * .55, -.4, 0, -.7); sh.lineTo(0, 0);
    const g = new T.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2 });
    scene.add(mk(g, k.clay(col), [x, h - .05, z], null, [0, sd * .25, 0]));
  }
  // ── 야자수 + 덤불 (뒤 양쪽 끝) ──
  scene.add(H3.palm(-A * .9, 0, zB + B * .36, 2.7, 1)); scene.add(H3.palm(-A * .78, 0, zB + B * .12, 1.9, 1));
  scene.add(H3.palm(A * .9, 0, zB + B * .36, 2.6, -1)); scene.add(H3.palm(A * .8, 0, zB + B * .12, 1.8, -1));
  D.bush(scene, -A * .4, zB + B * .14, .5, ['#FF8FB1', '#ffffff']); D.bush(scene, A * .4, zB + B * .14, .5, ['#7DB8FF', '#ffffff']);
  D.bush(scene, -A * .93, cz + B * .55, .45, ['#FFC23C', '#ffffff']); D.bush(scene, A * .93, cz + B * .55, .45, ['#FFC23C', '#ffffff']);
  const starC = ['#FFC23C', '#FF8a6b', '#FF6FA0'];
  [[-.66, .97], [-.25, 1.0], [.28, .99], [.68, .96]].forEach(([fx, fz], i) => {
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
