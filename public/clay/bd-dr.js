// bd-dr.js — PART 10 그림 맞히기 선생님 화면 3D 배경: 바닷가 그림 작업실 (한 장 굽기, backdrop3d.js 가 불러 씀)
// 모래밭 위 나무 이젤(가운데 그림판 자리) · 물감 통 · 팔레트 · 붓 통 · 야자수 · 바다 · 하늘 · 해 · 구름.
// 그림판(DOM #paperBox)은 이 그림의 이젤 판 위에 정확히 얹힌다: 판은 카메라를 똑바로 보게 세워서 화면 px 와 1:1.
// 대기실에서는 종이가 숨겨져 있어 구운 빈 판(크림색)이 그대로 보인다.
//
// P (그림 px) = { x, y, w, h }  = #paperBox 자리
import { H3 } from './backdrop3d.js';

export default function (scene, W, H, P) {
  const { T, k, PI, mk, rbox, gradTex, basic, cloud, masc, palm, foam, hill, woodM } = H3;
  const rnd = H3.rnd;
  const e = 14 * PI / 180, ce = Math.cos(e), se = Math.sin(e);
  const u = H / 10, gy = H * .9;
  const cam = H3.orthoCam(W, H, u, gy, e);
  const hw = W / 2 / u;
  const wx = (px) => (px - W / 2) / u;
  const wz = (py, y0 = 0) => H3.zAt(py, gy, u, e, y0);
  // 화면 (px, py) 에 보이는 점 중 세계 z 가 z 인 곳
  const at = (px, py, z) => new T.Vector3(wx(px), ((gy - py) / u + z * se) / ce, z);
  const bx = P.x, by = P.y, bw = P.w, bh = P.h, bcx = bx + bw / 2, bcy = by + bh / 2;

  // ── 하늘 · 수평선 · 바닷가 ──
  const HZ = Math.round(H * .5), BEACH = Math.round(H * .66);
  const hz = HZ / H;
  scene.background = gradTex([[0, '#7cc8ff'], [hz * .6, '#b4e4ff'], [hz * .97, '#e4f6ff'], [hz, '#f2fbff'], [1, '#f2fbff']]);
  const yW = -.06, zFar = wz(HZ, yW), zBeach = wz(BEACH, 0), zNear = wz(H * 1.4, 0);
  const seaTex = gradTex([[0, '#8fdcf2'], [.5, '#4fbbe6'], [1, '#33a6dc']]);
  const sea = mk(k.G('drSea', () => new T.PlaneGeometry(1, 1)), new T.MeshPhysicalMaterial({ map: seaTex, roughness: .25, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .5 }),
    [0, yW, (zFar + zBeach) / 2 + 1], [hw * 2 + 40, zBeach - zFar + 2, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  for (let i = 0; i < 60; i++) {
    const py = HZ + 4 + rnd() * (BEACH - HZ - 10), s = .08 + rnd() * .2;
    const m = mk(k.sph(8), basic('#f4fcff'), [(rnd() - .5) * hw * 2.1, yW + .005, wz(py, yW)], [s, .005, s * .25]); m.castShadow = false; scene.add(m);
  }
  // 모래밭 (앞쪽 끝이 물결 모양)
  const sand = k.clay('#f3d79a');
  const sandM = mk(k.G('drSand', () => new T.PlaneGeometry(1, 1)), sand, [0, 0, (zBeach + zNear) / 2], [hw * 2 + 40, zNear - zBeach, 1], [-PI / 2, 0, 0]);
  sandM.castShadow = false; scene.add(sandM);
  const nB = Math.ceil(hw * 2 / .9) + 2;
  for (let i = 0; i < nB; i++) {
    const x = -hw - .9 + i * .9 + (rnd() - .5) * .2, r = .55 + rnd() * .25;
    const b = mk(k.sph(24), sand, [x, 0, zBeach + .05], [r, .06, r * .5]); b.castShadow = false; scene.add(b);
    const f = mk(k.sph(16), k.clay('#ffffff'), [x + .1, yW + .02, zBeach - r * .45], [r * .9, .03, .18]); f.castShadow = false; scene.add(f);
  }
  // 모래 위 조개·불가사리 몇 개
  const star = (px, py, s, col) => {
    const g = new T.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; g.add(mk(k.sph(12), k.clay(col), [Math.cos(a) * .5, 0, Math.sin(a) * .5], [.55, .2, .2], [0, -a, 0])); }
    g.add(mk(k.sph(12), k.clay(col), [0, .02, 0], [.32, .22, .32])); const p = at(px, py, 0); g.position.set(p.x, .03, wz(py)); g.scale.setScalar(s); g.rotation.y = rnd() * 3; scene.add(g);
  };

  // ── 해 · 구름 · 먼 섬 ──
  const zSky = zFar - 3;
  { const p = at(W * .1, HZ * .32, zSky - 2); scene.add(mk(k.sph(40), basic('#fff3c4'), [p.x, p.y, p.z], [H * .07 / u, H * .07 / u, .3])); }
  [[.18, .62, .7], [.3, .2, .5], [.74, .28, .6], [.88, .66, .75], [.5, .1, .45], [.62, .55, .4]].forEach(([fx, fy, s]) => {
    const p = at(W * fx, HZ * fy, zSky); scene.add(cloud(p.x, p.y, p.z, s, '#ffffff'));
  });
  [[.05, 2.4, .55, '#9ccf8a'], [.2, 1.3, .32, '#b0da98'], [.84, 2, .5, '#a6d590'], [.97, 1.3, .3, '#b8dea0']].forEach(([fx, sx, sy, col]) => {
    const m = hill(wx(W * fx), yW - .1, zFar + .8, sx, sy / ce, 1, col); m.castShadow = false; scene.add(m);
  });
  scene.add(palm(wx(W * .07), yW + .3, zFar + 1, 1.1, 1));
  scene.add(palm(wx(W * .86), yW + .25, zFar + 1, .9, -1));

  // ── 이젤 ──
  const zE = wz(H * .97) - 1.2;                          // 판이 서 있는 깊이 (다리 발보다 조금 뒤)
  const q = cam.quaternion.clone();
  const board = new T.Group(); board.quaternion.copy(q); { const c = at(bcx, bcy, zE); board.position.copy(c); } scene.add(board);
  const toB = (px, py) => [(px - bcx) / u, (bcy - py) / u];   // 화면 px → 판 안 좌표
  // 판 (camera 를 보는 판): rbox(w, 두께, h) 를 세워서
  const panel = (pw, ph, d, mat, px, py, z, rad) => {
    const m = rbox(pw / u, d, ph / u, mat, null, rad); m.rotation.x = PI / 2; const [lx, ly] = toB(px, py); m.position.set(lx, ly, z - d); board.add(m); return m;
  };
  const wood = woodM('#c98a4e'), woodD = k.clay('#a8693a'), cream = k.clay('#fffaf0');
  const FR = Math.max(16, bw * .03);                    // 나무 틀 폭 (DOM 금색 테두리 8px 밖으로 보이는 만큼)
  // 기둥 (판 뒤 가운데, 위로 조금 솟음)
  panel(bw * .06, bh + FR * 2 + H * .06, .12, woodD, bcx, bcy - H * .03, -.14, .05);
  panel(bw + FR * 2, bh + FR * 2, .12, wood, bcx, bcy, 0, .08);
  panel(bw + 12, bh + 12, .03, cream, bcx, bcy, .035, .02);
  // 위 집게
  panel(bw * .14, FR * 1.6, .1, woodD, bcx, by - FR * .6, .1, .04);
  // 아래 받침 선반 + 분필·붓
  { const shelfY = by + bh + FR * 1.1, sw = bw + FR * 3.2;
    const sh = rbox(sw / u, .1, .5, wood, null, .04); const [lx, ly] = toB(bcx, shelfY); sh.position.set(lx, ly - .05, .02); board.add(sh);
    const lip = rbox(sw / u, .16, .06, woodD, null, .03); lip.position.set(lx, ly - .05, .5); board.add(lip);
    const cols = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C', '#a77bff'];
    for (let i = 0; i < 5; i++) {
      const m = mk(k.cyl(.05, .05, .5, 16), k.clay(cols[i]), [lx + (i - 2) * .55 + (i > 2 ? sw / u * .25 : -sw / u * .25), ly + .1, .25], null, [0, 0, PI / 2 + (rnd() - .5) * .3]);
      board.add(m);
    } }
  // 다리 (앞 둘은 판 아래 양쪽에서 바깥 앞으로, 뒤 하나는 기둥에서 뒤로)
  board.updateMatrixWorld(true);
  const rod = (A, B, r, mat) => {
    const m = mk(k.cyl(r, r * 1.1, A.distanceTo(B), 18), mat);
    m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); scene.add(m); return m;
  };
  const bp = (px, py, z = -.1) => { const [lx, ly] = toB(px, py); return board.localToWorld(new T.Vector3(lx, ly, z)); };
  const footY = Math.min(H * .985, by + bh + H * .3);
  for (const s of [-1, 1]) {
    const top = bp(bcx + s * bw * .3, by + bh * .15, -.16), foot = new T.Vector3(wx(bcx + s * (bw * .5 + FR * 2)), 0, wz(footY) - .2);
    rod(top, foot, .1, woodD);
  }
  { const top = bp(bcx, by + bh * .1, -.3), foot = new T.Vector3(wx(bcx), 0, zE - 2.4); rod(top, foot, .09, woodD); }

  // ── 물감 통 · 팔레트 · 붓 통 (이젤 발치, 판 아래 모래 위) ──
  const pot = (px, py, s, col) => {
    const z = wz(py), x = wx(px), g = new T.Group();
    g.add(mk(k.cyl(.3, .27, .42, 32), k.clay('#f4f6fb'), [0, .21, 0]));
    g.add(mk(k.cyl(.31, .31, .06, 32), k.clay('#d9dee8'), [0, .42, 0]));
    g.add(mk(k.cyl(.27, .27, .02, 32), k.gloss(col), [0, .44, 0]));
    g.add(mk(k.sph(16), k.gloss(col), [.29, .3, .05], [.06, .14, .06]));            // 흘러내린 물감
    g.add(mk(k.cyl(.31, .31, .1, 32), k.clay(col), [0, .12, 0]));                   // 통 띠
    g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  };
  const palette = (px, py, s) => {
    const g = new T.Group(); g.add(mk(k.sph(32), woodM('#e6b77e'), [0, .02, 0], [.9, .05, .62]));
    const cols = ['#FF6286', '#FFC23C', '#4FA3FF', '#22C39C', '#a77bff', '#ffffff'];
    cols.forEach((c, i) => { const a = -2.4 + i * .75; g.add(mk(k.sph(16), k.gloss(c), [Math.cos(a) * .58, .07, Math.sin(a) * .38], [.14, .07, .12])); });
    g.add(mk(k.sph(20), k.clay('#f3d79a'), [.35, .05, .2], [.14, .06, .1]));      // 엄지 구멍 (모래 보임)
    g.position.set(wx(px), 0, wz(py)); g.scale.setScalar(s); g.rotation.y = .3; scene.add(g);
  };
  const jar = (px, py, s) => {
    const g = new T.Group(); g.add(mk(k.cyl(.22, .2, .5, 28), k.gloss('#8fd3ff'), [0, .25, 0]));
    const cols = ['#FF6286', '#FFC23C', '#22C39C'];
    cols.forEach((c, i) => {
      const a = (i - 1) * .28, h = .9 + i * .08;
      g.add(mk(k.cyl(.035, .035, h, 12), woodM('#e0b07a'), [Math.sin(a) * .5 * h / 2, h / 2 + .2, (i - 1) * .05], null, [0, 0, -a]));
      g.add(mk(k.sph(12), k.clay(c), [Math.sin(a) * h + Math.sin(a) * .02, h + .22, (i - 1) * .05], [.07, .14, .07], [0, 0, -a]));
    });
    g.position.set(wx(px), 0, wz(py)); g.scale.setScalar(s); scene.add(g);
  };
  const s0 = H / 720;
  pot(bx + bw * .16, H * .925, 1.05 * s0, '#FF6286');
  pot(bx + bw * .25, H * .975, .8 * s0, '#4FA3FF');
  pot(bx + bw * .86, H * .93, .95 * s0, '#FFC23C');
  palette(bx + bw * .7, H * .98, 1 * s0);
  jar(bx + bw * 1.07, H * .965, 1 * s0);
  star(bx + bw * .36, H * .99, .32 * s0, '#ff9a7a');
  star(W * .04, H * .8, .3 * s0, '#ffb86b');

  // ── 양옆 야자수 · 비치 파라솔 ──
  scene.add(palm(wx(W * .04), 0, wz(H * .74), 3.7, 1));
  scene.add(palm(wx(W * .14), 0, wz(H * .7), 2.6, 1));
  scene.add(palm(wx(W * .965), 0, wz(H * .75), 3.6, -1));
  { const p = new T.Vector3(wx(W * .9), 0, wz(H * .86)), g = new T.Group();
    g.add(mk(k.cyl(.04, .04, 2.2, 12), k.clay('#ffffff'), [0, 1.1, 0]));
    const cols = ['#FF6286', '#ffffff'];
    for (let i = 0; i < 8; i++) g.add(mk(k.G('drUmb', () => new T.SphereGeometry(1, 8, 8, 0, PI / 4, 0, PI / 2)), k.clay(cols[i % 2]), [0, 2.05, 0], [1.2, .45, 1.2], [0, i * PI / 4, 0]));
    g.add(mk(k.sph(12), k.clay('#FFC23C'), [0, 2.52, 0], .08));
    g.position.copy(p); g.rotation.z = -.12; scene.add(g);
  }

  return {
    cam,
    light(L) { L.sun.position.set(-5, 8, 7); L.sun.intensity = 2.9; scene.environmentIntensity = .55; L.fill.position.set(5, 2.5, 5); L.hemi.color.set('#f6fbff'); L.hemi.groundColor.set('#f0dcc0'); },
    shadowBox: [hw + 3, 22],
    blur: null,   // (먼 곳 흐림은 뺌: 이젤 윗부분도 수평선 위라 같이 흐려짐)
  };
}
