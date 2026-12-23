// bd-ch.js — PART 7 의자 뺏기 선생님 화면 배경 (3D 점토 한 장). backdrop3d.js 가 import 해서 쓴다.
// 섬 위 원형 무대: 줄무늬 옆면 + 꼬마 전구, 윗면에 학생들이 도는 고리 길(라벤더)과 가운데 조개 의자 자리(민트 꽃판),
// 뒤쪽 큰 조개 껍데기 가림막·스피커·음표, 양옆 야자수·덤불, 둘레 바다·먼 섬·구름.
// 조개 의자·캐릭터·이름표는 움직이므로 2D/실시간 3D 가 그 위에 그린다.
//
// P = { u, gy, cx, cy, half, rx, ry, hz }  (그림 px)
//   u, gy = 실시간 3D 캐릭터와 같은 정사영 카메라 (HK.live3d: orthoCam(w, h, u, gy, 24°)) → 캐릭터 발(바닥 y=0)이 무대 윗면에 선다
//   cx, cy = 고리 가운데(화면), rx, ry = 학생들이 도는 고리(타원) 반지름(화면), half = 화면(대기실 제외) 반폭, hz = 수평선
import { H3 } from './backdrop3d.js';

const C5 = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C', '#a77bff'];

export default function (scene, W, H, P) {
  const { T, k, PI, rnd, mk, rbox, gradTex, basic, cloud, palm, hill, orthoCam, zAt, lighter } = H3;
  const u = P.u, gy = P.gy, e = 24 * PI / 180, se = Math.sin(e), ce = Math.cos(e);
  const cam = orthoCam(W, H, u, gy, e);
  const hw = W / 2 / u;
  const X = (px) => (px - W / 2) / u;
  const Z = (py, y0 = 0) => zAt(py, gy, u, e, y0);
  const YAt = (py, z) => ((gy - py) / u + z * se) / ce;   // 깊이 z 에서 화면 y 에 보이는 높이
  const yW = -.75, yI = -.4;                                // 바다 높이 · 섬 땅 높이 (무대 윗면 = 0)
  const zFar = Z(P.hz, yW), zFront = Z(H + u * 3, yW);
  const cxW = X(P.cx), czW = Z(P.cy);
  // 무대 (화면 px 반지름) · 섬
  const sRx = P.rx * 1.26, sRy = P.ry * 1.3;
  const stRx = sRx / u, stRz = sRy / u / se;
  const iRx = Math.max(P.half * .97, sRx * 1.12) / u, iRz = stRz * 1.32;
  const izW = czW - .3;

  // ── 하늘 ──
  const hz = P.hz / H;
  scene.background = gradTex([[0, '#62c4ff'], [hz * .6, '#a6e0ff'], [hz * .95, '#dcf4ff'], [hz, '#eefaff'], [1, '#eefaff']]);
  { const zS = zFar - 4; scene.add(mk(k.sph(40), basic('#fff6d0'), [X(W * .83), YAt(H * .13, zS), zS], [H * .05 / u, H * .05 / u, .2])); }
  [[.06, .14, .7], [.3, .05, .5], [.62, .2, .55], [.95, .24, .5], [.42, .22, .38]].forEach(([fx, fy, s]) => {
    const zc = zFar - 6; scene.add(cloud(X(W * fx), YAt(H * fy, zc), zc, s * H / u / 9, '#ffffff'));
  });

  // ── 바다 ──
  const seaM = k.Mt('chSea', () => new T.MeshPhysicalMaterial({ color: '#4fc0ea', roughness: .2, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: .7 }));
  const plane = () => k.G('chPlane', () => new T.PlaneGeometry(1, 1));
  const sea = mk(plane(), seaM, [0, yW, (zFar + zFront) / 2], [hw * 2 + 40, zFront - zFar, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  { const m = k.Mt('chShallow', () => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128);
      gr.addColorStop(0, 'rgba(170,246,236,.95)'); gr.addColorStop(.6, 'rgba(150,238,232,.6)'); gr.addColorStop(1, 'rgba(120,220,235,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
      return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
    });
    const s = mk(plane(), m, [cxW, yW + .02, izW], [iRx * 2.35, iRz * 2.4, 1], [-PI / 2, 0, 0]);
    s.castShadow = s.receiveShadow = false; s.renderOrder = 2; scene.add(s); }
  for (let i = 0; i < 70; i++) {
    const zz = zFar + .3 + rnd() * (zFront - zFar - 1), xx = (rnd() - .5) * hw * 2.1;
    if (((xx - cxW) / (iRx * 1.3)) ** 2 + ((zz - izW) / (iRz * 1.3)) ** 2 < 1) continue;
    scene.add(mk(k.sph(8), basic('#ffffff'), [xx, yW + .03, zz], [.1 + rnd() * .2, .01, .025]));
  }
  [[-.88, 2, .4, '#93d08a'], [-.66, .9, .22, '#a7d995'], [.66, 1, .25, '#a3d38e'], [.88, 2.2, .45, '#9fd48d']].forEach(([fx, sx, sy, col]) =>
    scene.add(hill(fx * hw, yW - .05, zFar + .5, sx, sy, .8, col)));

  // ── 섬: 모래 + 잔디 (윗면 yI) ──
  scene.add(mk(k.cyl(1, 1.02, .5, 96), k.clay('#f8dfa6'), [cxW, yI - .25, izW], [iRx, 1, iRz]));
  scene.add(mk(k.sph(64), k.clay('#efcc8c'), [cxW, yI - .5, izW], [iRx * 1.05, .48, iRz * 1.07]));
  scene.add(mk(k.cyl(1, 1, .06, 96), k.clay('#8ed877'), [cxW, yI + .02, izW - .1], [iRx * .88, 1, iRz * .86]));
  // 물가 거품: 섬 둘레를 따라 살짝 굽이치는 납작한 흰 띠 두 줄
  for (const [rr0, tr] of [[1.04, .13], [1.075, .05]]) {
    const pts = [];
    for (let i = 0; i < 120; i++) { const a = i / 120 * PI * 2, rr = rr0 + Math.sin(i * 1.3) * .006 + rnd() * .004; pts.push(new T.Vector3(cxW + Math.cos(a) * iRx * rr, 0, izW + Math.sin(a) * iRz * rr)); }
    const m = mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 360, tr, 8, true), k.clay('#ffffff'), [0, yW + .01, 0], [1, .3, 1]);
    m.castShadow = false; scene.add(m);
  }

  // ── 원형 무대 (윗면 y=0) ──
  const stripeM = k.Mt('chStripe', () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d');
    for (let i = 0; i < 48; i++) { g.fillStyle = i % 2 ? '#fff4f7' : '#ffa8c4'; g.fillRect(i * 1024 / 48, 0, 1024 / 48 + 1, 64); }
    g.fillStyle = '#ffd84a'; g.fillRect(0, 0, 1024, 9);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return new T.MeshPhysicalMaterial({ map: t, roughness: .55, sheen: .4, sheenColor: new T.Color('#fff0f6'), envMapIntensity: .5 });
  });
  const stageH = -yI;
  scene.add(mk(k.cyl(1, 1.02, stageH, 128, true), stripeM, [cxW, -stageH / 2, czW], [stRx, 1, stRz]));
  scene.add(mk(k.cyl(1, 1, .02, 128), k.clay('#fff0f4'), [cxW, -.012, czW], [stRx, 1, stRz]));
  // 윗면 그림 (화면 좌표로 그린 캔버스: 캔버스 위 = 화면 위)
  {
    const TW = 2048, TH = Math.round(TW * sRy / sRx), c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d'), sx = TW / (2 * sRx), sy = TH / (2 * sRy), ox = TW / 2, oy = TH / 2;
    const ell = (rx, ry) => { g.beginPath(); g.ellipse(ox, oy, rx * sx, ry * sy, 0, 0, PI * 2); };
    g.fillStyle = '#fff1f5'; g.fillRect(0, 0, TW, TH);
    // 바깥 테두리 물결 (분홍)
    g.fillStyle = '#ffd3e1'; ell(sRx, sRy); g.fill();
    g.fillStyle = '#fff4f7'; ell(sRx * .95, sRy * .94); g.fill();
    // 학생들이 도는 고리 길 (라벤더, 가운데 흰 점선)
    const pw = Math.min(H * .1, P.rx * .3);            // 길 폭(px)
    g.lineWidth = pw * sx; g.strokeStyle = '#e6dbff'; ell(P.rx, P.ry); g.stroke();
    g.lineWidth = 5 * sx; g.strokeStyle = '#c9b6ff';
    ell(P.rx + pw / 2, P.ry + pw / 2 * P.ry / P.rx); g.stroke(); ell(P.rx - pw / 2, P.ry - pw / 2 * P.ry / P.rx); g.stroke();
    g.setLineDash([26 * sx, 30 * sx]); g.lineWidth = 6 * sx; g.strokeStyle = 'rgba(255,255,255,.9)'; ell(P.rx, P.ry); g.stroke(); g.setLineDash([]);
    // 가운데 의자 자리: 민트 꽃판 (조개 의자가 놓이는 곳)
    const irx = P.rx - pw * .75, iry = P.ry - pw * .75 * P.ry / P.rx;
    g.fillStyle = '#d8f5ea'; ell(irx, iry); g.fill();
    g.save(); ell(irx, iry); g.clip();
    g.fillStyle = '#c4eedf';
    for (let i = 0; i < 16; i += 2) { g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, TW, i / 16 * PI * 2, (i + 1) / 16 * PI * 2); g.closePath(); g.fill(); }
    g.restore();
    g.lineWidth = 6 * sx; g.strokeStyle = '#ffffff'; ell(irx, iry); g.stroke();
    g.fillStyle = '#fff8e6'; ell(irx * .2, iry * .2); g.fill(); g.lineWidth = 5 * sx; g.strokeStyle = '#ffd36b'; ell(irx * .2, iry * .2); g.stroke();
    // 고리 둘레 음표 무늬 (아주 옅게)
    g.font = `900 ${Math.round(40 * sx)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 14; i++) {
      const a = (i + .5) / 14 * PI * 2, r = 1 + (sRx * .97 / P.rx - 1) * .5;
      g.fillStyle = i % 2 ? 'rgba(255,140,180,.55)' : 'rgba(150,120,255,.45)';
      g.fillText(i % 3 ? '♪' : '♫', ox + Math.cos(a) * P.rx * r * sx, oy + Math.sin(a) * P.ry * (1 + (sRy * .96 / P.ry - 1) * .5) * sy);
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const geo = new T.CircleGeometry(1, 128); geo.rotateX(-PI / 2);
    const m = mk(geo, new T.MeshStandardMaterial({ map: t, roughness: .85, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2 }),
      [cxW, .002, czW], [stRx, 1, stRz]);
    m.castShadow = false; scene.add(m);
  }
  // 무대 가장자리 꼬마 전구
  { const N = Math.max(28, Math.round((stRx + stRz) * 3)), bc = ['#ffe28a', '#ff9cc7', '#9fd3ff', '#b6f5c9'];
    for (let i = 0; i < N; i++) {
      const a = i / N * PI * 2, x = cxW + Math.cos(a) * stRx * 1.012, z = czW + Math.sin(a) * stRz * 1.012;
      scene.add(mk(k.sph(12), basic(bc[i % 4]), [x, -stageH * .55, z], .07));
    } }

  // ── 뒤쪽: 큰 조개 껍데기 가림막 + 스피커 + 음표 ──
  const zB = czW - stRz * .98;
  { const g = new T.Group(), N = 11, Lmax = Math.min(H * .17 / u / ce, stRx * .5);
    for (let i = 0; i < N; i++) {
      const a = (i / (N - 1) - .5) * PI * .92, L = Lmax * (.9 + .1 * Math.cos(a * 2)), w = Lmax * .17;
      const d = new T.Vector3(Math.sin(a), Math.cos(a), 0);
      const rib = mk(k.sph(28), k.clay(i % 2 ? '#ffc4d8' : '#fff1e8'), [d.x * L * .5, d.y * L * .5, (i % 2 ? .06 : 0)], [w, L * .52, .22]);
      rib.rotation.z = -a; g.add(rib);
    }
    g.add(mk(k.sph(24), k.clay('#ffb3cb'), [0, .05, .25], [Lmax * .16, Lmax * .12, .25]));
    g.add(mk(k.sph(20), basic('#fff6d0'), [0, Lmax * .62, .32], [Lmax * .07, Lmax * .07, .05]));   // 가운데 진주 (빛 번짐)
    g.position.set(cxW, -.05, zB - .4); g.rotation.x = -.12;
    scene.add(g);
  }
  const speaker = (x, z, s) => {
    scene.add(rbox(.8 * s, 1.15 * s, .65 * s, k.clay('#5b5f9e'), [x, 0, z], .1 * s));
    for (const [yy, r] of [[.84, .19], [.4, .27]]) {
      scene.add(mk(k.sph(24), k.clay('#ff9cc0'), [x, yy * s, z + .44 * s], [r * s, r * s, .05 * s]));
      scene.add(mk(k.sph(20), k.clay('#3a3d6a'), [x, yy * s, z + .48 * s], [r * .5 * s, r * .5 * s, .04 * s]));
    }
  };
  for (const sd of [-1, 1]) speaker(cxW + sd * stRx * .5, zB + .35, .8);
  // 음표 (떠 있는 점토)
  const note = (x, y, z, s, col, dbl) => {
    const g = new T.Group(), M = k.clay(col);
    const head = (hx) => { g.add(mk(k.sph(20), M, [hx, 0, 0], [.22, .16, .14], [0, 0, .4])); g.add(mk(k.cyl(.035, .035, .62, 10), M, [hx + .19, .3, 0])); };
    head(0);
    if (dbl) { head(.5); g.add(mk(k.G('chBeam', () => new T.BoxGeometry(1, 1, 1)), M, [.44, .6, 0], [.56, .09, .07])); }
    else g.add(mk(k.sph(14), M, [.3, .5, 0], [.14, .08, .05], [0, 0, -.7]));
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.z = (rnd() - .5) * .5; scene.add(g);
  };
  note(cxW - stRx * .5 - .2, 1.85, zB + .2, .9, '#ff6fa0', false);
  note(cxW + stRx * .5 - .1, 2.0, zB + .2, .85, '#7b8cff', true);
  note(cxW - stRx * .78, 1.3, zB + .8, .7, '#ffb347', true);
  note(cxW + stRx * .8, 1.25, zB + .9, .7, '#22c39c', false);

  // ── 섬 양옆: 야자수 · 덤불 · 꽃 ──
  const bush = (x, z, s) => [[0, 0, 1], [.7, -.1, .75], [-.7, -.12, .7], [.2, .35, .65]].forEach(([a, b, r]) =>
    scene.add(mk(k.sph(20), k.clay(r > .8 ? '#5cc26c' : '#6fd07c'), [x + a * s, yI + (.3 + b) * s, z + (rnd() - .5) * s * .3], [r * s, r * s * .8, r * s * .8])));
  for (const sd of [-1, 1]) {
    const ex = Math.max(stRx + .9, iRx * .86);
    scene.add(palm(cxW + sd * ex, yI, izW - iRz * .3, 3.4, -sd));
    scene.add(palm(cxW + sd * (ex - 1.3), yI, zB - .6, 2.6, -sd));
    bush(cxW + sd * (stRx * .82), zB - .3, .55);
    bush(cxW + sd * (ex + .2), izW + iRz * .25, .5);
  }
  // 불가사리·조개 (섬 앞 모래)
  [[-.86, .55, 'star', '#ff8a6b', .3], [.88, .5, 'star', '#ffb347', .28], [-.7, .78, 'shell', '#ffd3e2', .22], [.72, .76, 'shell', '#fff1d6', .2]].forEach(([fx, fz, kind, col, s]) => {
    const x = cxW + fx * iRx, z = izW + fz * iRz;
    if (kind === 'star') scene.add(mk(k.star(1, .45, .3), k.clay(col), [x, yI + .05, z], s, [-PI / 2, 0, rnd() * PI]));
    else scene.add(mk(k.sph(20), k.clay(col), [x, yI + .04, z], [s, s * .45, s * .8]));
  });

  scene.updateMatrixWorld(true);
  const wp = new T.Vector3();
  scene.traverse((o) => { if (o.isMesh) { o.getWorldPosition(wp); if (wp.z < zFar + 2 || wp.y > 7) o.castShadow = false; } });
  return {
    cam,
    light(L) { L.sun.position.set(5, 9, 7); L.fill.position.set(-5, 2.5, 4); L.rim.intensity = 1.6; },
    shadowBox: [hw + 3, 24],
    blur: { y0: P.hz - H * .04, y1: P.hz + H * .04, px: 1.6 },
  };
}
