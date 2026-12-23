// bd-tw.js — PART 5 줄다리기 선생님 화면 배경 (3D 점토 한 장). backdrop3d.js 가 import 해서 쓴다.
// 섬 위 모래 경기장: 가운데 민트 잔디 코트(가운데 선·승리 선은 2D 가 그 위에 그림), 왼쪽 빨강·오른쪽 파랑 팀 자리,
// 뒤쪽 깃발 줄(번팅)·큰 팀 깃발·야자수, 둘레 바다·먼 섬·구름.
//
// P = { u, gy, cx, half, D, cy, ry, gy0, gy1, hz }  (그림 px)
//   u, gy  = 실시간 3D 캐릭터와 같은 정사영 카메라 (HK.live3d: orthoCam(w, h, u, gy, 24°)) → 캐릭터 발(바닥 y=0)이 이 모래 위에 선다
//   cx, half = 경기장 가운데 x · 반폭 (대기실에서는 오른쪽으로 비켜 있음), D = 가운데 → 승리 선 거리
//   cy, ry = 섬 가운데 y · 섬 세로 반지름(화면), gy0~gy1 = 가운데 선·승리 선이 그려지는 세로 범위, hz = 수평선
import { H3 } from './backdrop3d.js';

const RED = '#ff4d6d', BLUE = '#3d7bff';

export default function (scene, W, H, P) {
  const { T, k, PI, rnd, mk, rbox, gradTex, basic, cloud, palm, hill, orthoCam, zAt, lighter } = H3;
  const u = P.u, gy = P.gy, e = 24 * PI / 180, se = Math.sin(e), ce = Math.cos(e);
  const cam = orthoCam(W, H, u, gy, e);
  const hw = W / 2 / u;
  const X = (px) => (px - W / 2) / u;                 // 화면 x → 세계 x
  const Z = (py, y0 = 0) => zAt(py, gy, u, e, y0);    // 화면 y → 깊이 (높이 y0 바닥)
  const Y = (px) => px / ce / u;                      // 화면 높이 px → 세계 높이
  const YAt = (py, z) => ((gy - py) / u + z * se) / ce; // 깊이 z 에서 화면 y 에 보이는 높이
  const yW = -.55;                                     // 바다 높이
  const zFar = Z(P.hz, yW), zFront = Z(H + u * 3, yW);

  // ── 하늘 ──
  const hz = P.hz / H;
  scene.background = gradTex([[0, '#62c4ff'], [hz * .6, '#a6e0ff'], [hz * .95, '#dcf4ff'], [hz, '#eefaff'], [1, '#eefaff']]);
  // 해 (오른쪽 위, 파랑 팀 판과 힘 막대 사이)
  { const zS = zFar - 4; scene.add(mk(k.sph(40), basic('#fff6d0'), [X(W * .74), YAt(H * .19, zS), zS], [H * .055 / u, H * .055 / u, .2])); }
  // 구름
  [[.08, .2, .8], [.34, .06, .55], [.6, .22, .6], [.94, .3, .55], [.25, .3, .4]].forEach(([fx, fy, s]) => {
    const zc = zFar - 6; scene.add(cloud(X(W * fx), YAt(H * fy, zc), zc, s * H / u / 9, '#ffffff'));
  });

  // ── 바다 ──
  const seaM = k.Mt('twSea', () => new T.MeshPhysicalMaterial({ color: '#4fc0ea', roughness: .2, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: .7 }));
  const sea = mk(k.G('twPlane', () => new T.PlaneGeometry(1, 1)), seaM, [0, yW, (zFar + zFront) / 2], [hw * 2 + 40, zFront - zFar, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  // 섬 둘레 얕은 물 (옥색으로 번짐)
  const cxW = X(P.cx), czW = Z(P.cy), rx = P.half * .98 / u, rz = P.ry / u / se;
  { const m = k.Mt('twShallow', () => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128);
      gr.addColorStop(0, 'rgba(170,246,236,.95)'); gr.addColorStop(.6, 'rgba(150,238,232,.6)'); gr.addColorStop(1, 'rgba(120,220,235,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
      return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
    });
    const s = mk(k.G('twPlane', () => new T.PlaneGeometry(1, 1)), m, [cxW, yW + .02, czW], [rx * 2.35, rz * 2.4, 1], [-PI / 2, 0, 0]);
    s.castShadow = s.receiveShadow = false; s.renderOrder = 2; scene.add(s); }
  // 반짝임
  for (let i = 0; i < 70; i++) {
    const zz = zFar + .3 + rnd() * (zFront - zFar - 1), xx = (rnd() - .5) * hw * 2.1;
    if (((xx - cxW) / (rx * 1.15)) ** 2 + ((zz - czW) / (rz * 1.2)) ** 2 < 1) continue;
    scene.add(mk(k.sph(8), basic('#ffffff'), [xx, yW + .03, zz], [.12 + rnd() * .3, .01, .03]));
  }
  // 먼 섬
  [[-.86, 2.2, .45, '#93d08a'], [-.64, 1, .25, '#a7d995'], [.6, 1.1, .28, '#a3d38e'], [.84, 2.4, .5, '#9fd48d']].forEach(([fx, sx, sy, col]) =>
    scene.add(hill(fx * hw, yW - .05, zFar + .5, sx, sy, .8, col)));
  scene.add(palm(-.86 * hw, yW + .3, zFar + .6, .8, 1)); scene.add(palm(.84 * hw, yW + .35, zFar + .5, .9, -1));

  // ── 섬 (모래 경기장) : 윗면 y=0 ──
  const sandM = k.clay('#f8dfa6');
  scene.add(mk(k.cyl(1, 1.015, .62, 96), sandM, [cxW, -.31, czW], [rx, 1, rz]));                    // 모래 판
  scene.add(mk(k.sph(64), k.clay('#efcc8c'), [cxW, -.62, czW], [rx * 1.05, .5, rz * 1.07]));        // 젖은 모래 비탈
  // 물가 거품
  // 물가 거품: 섬 둘레를 따라 살짝 굽이치는 납작한 흰 띠 두 줄
  for (const [rr0, tr] of [[1.04, .13], [1.075, .05]]) {
    const pts = [];
    for (let i = 0; i < 120; i++) { const a = i / 120 * PI * 2, rr = rr0 + Math.sin(i * 1.3) * .006 + rnd() * .004; pts.push(new T.Vector3(cxW + Math.cos(a) * rx * rr, 0, czW + Math.sin(a) * rz * rr)); }
    const m = mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 360, tr, 8, true), k.clay('#ffffff'), [0, yW + .01, 0], [1, .3, 1]);
    m.castShadow = false; scene.add(m);
  }

  // ── 경기장 바닥 그림 (화면 좌표로 그린 캔버스를 타원판에 붙임: 캔버스 위 = 화면 위) ──
  const prx = P.half * .9, pry = P.ry * .9;            // 바닥 그림 타원 (화면 px)
  {
    const TW = 2048, TH = Math.round(TW * pry / prx), c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d'), sx = TW / (2 * prx), sy = TH / (2 * pry);
    const px = (x) => (x - (P.cx - prx)) * sx, py = (y) => (y - (P.cy - pry)) * sy;
    // 모래
    g.fillStyle = '#fbe8b8'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 5000; i++) {
      const d = rnd(); g.fillStyle = d < .5 ? `rgba(200,150,90,${.05 + rnd() * .08})` : `rgba(255,252,240,${.2 + rnd() * .3})`;
      g.beginPath(); g.arc(rnd() * TW, rnd() * TH, 1 + rnd() * 2.2, 0, 7); g.fill();
    }
    const yA = P.gy0 - H * .03, yB = P.gy1 + H * .025;   // 선이 그려지는 세로 범위 (조금 넉넉히)
    const rrect = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    // 팀 자리 (빨강·파랑 옅은 판, 줄무늬)
    for (const [sd, col] of [[-1, RED], [1, BLUE]]) {
      const xIn = P.cx + sd * P.D * 1.12, xOut = P.cx + sd * prx * 1.05;
      const x = Math.min(xIn, xOut), w = Math.abs(xOut - xIn);
      g.save(); rrect(px(x), py(yA), w * sx, (yB - yA) * sy, 40 * sx); g.clip();
      g.fillStyle = lighter(col, .72); g.fillRect(0, 0, TW, TH);
      g.fillStyle = lighter(col, .62);
      for (let s = -TH; s < TW; s += 70) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + 34, 0); g.lineTo(s + 34 + TH * .5, TH); g.lineTo(s + TH * .5, TH); g.closePath(); g.fill(); }
      g.restore();
      g.strokeStyle = lighter(col, .4); g.lineWidth = 7 * sx; rrect(px(x), py(yA), w * sx, (yB - yA) * sy, 40 * sx); g.stroke();
    }
    // 가운데 코트 (민트 잔디: 흰 가운데 점선·빨강/파랑 승리 선이 잘 보이게)
    { const x = P.cx - P.D * 1.06, w = P.D * 2.12;
      rrect(px(x), py(yA), w * sx, (yB - yA) * sy, 34 * sx);
      const gr = g.createLinearGradient(0, py(yA), 0, py(yB)); gr.addColorStop(0, '#9fdc86'); gr.addColorStop(1, '#79c96a');
      g.fillStyle = gr; g.fill();
      g.save(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.09)';
      for (let i = 0; i < 8; i++) if (i % 2) g.fillRect(px(x + w * i / 8), 0, w * sx / 8, TH);
      g.restore();
      g.strokeStyle = '#fffaf0'; g.lineWidth = 6 * sx; rrect(px(x), py(yA), w * sx, (yB - yA) * sy, 34 * sx); g.stroke(); }
    // 경기장 둘레 하얀 점선
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 8 * sx; g.setLineDash([30 * sx, 22 * sx]);
    g.beginPath(); g.ellipse(TW / 2, TH / 2, TW / 2 - 14 * sx, TH / 2 - 14 * sy, 0, 0, 7); g.stroke(); g.setLineDash([]);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const geo = new T.CircleGeometry(1, 128); geo.rotateX(-PI / 2);
    const m = mk(geo, new T.MeshStandardMaterial({ map: t, roughness: .9, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2 }),
      [X(P.cx), .004, Z(P.cy)], [prx / u, 1, pry / u / se]);
    m.castShadow = false; scene.add(m);
  }

  // ── 승리 선 깃대 (선 윗끝, 2D 선이 이 밑에서 시작) ──
  const flagM = (col) => k.Mt('twFlag' + col, () => new T.MeshPhysicalMaterial({ color: col, roughness: .55, sheen: .5, sheenColor: new T.Color(lighter(col, .6)), side: T.DoubleSide, envMapIntensity: .5 }));
  const flagGeo = (w, h) => k.G(`twFlagG${w}|${h}`, () => {
    const g = new T.PlaneGeometry(w, h, 16, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + w / 2; p.setZ(i, Math.sin(x / w * PI * 1.6) * w * .1); p.setY(i, p.getY(i) - x * .08); }
    g.translate(w / 2, 0, 0); g.computeVertexNormals(); return g;
  });
  const flag = (x, z, hgt, col, sd, fw) => {
    scene.add(mk(k.cyl(.05, .06, hgt, 16), k.clay('#fffaf2'), [x, hgt / 2, z]));
    scene.add(mk(k.sph(16), k.clay('#ffd84a'), [x, hgt + .04, z], .1));
    scene.add(mk(k.cyl(.16, .2, .08, 20), k.clay('#e7c890'), [x, .03, z]));
    const f = mk(flagGeo(fw, fw * .62), flagM(col), [x, hgt - fw * .34, z]); if (sd < 0) f.rotation.y = PI; scene.add(f);
  };
  for (const [sd, col] of [[-1, RED], [1, BLUE]]) flag(X(P.cx + sd * P.D), Z(P.gy0 - H * .012), Y(H * .075), col, sd, .5);

  // ── 뒤쪽: 깃발 줄(번팅) + 큰 팀 깃발 + 야자수 ──
  const zBack = Z(P.cy - P.ry * .93), xs = [-1, 1];
  // 큰 팀 깃발 (뒤 양쪽)
  for (const sd of xs) flag(cxW + sd * rx * .62, zBack + .3, Y(H * .15), sd < 0 ? RED : BLUE, sd, 1.1);
  // 번팅: 큰 깃대 꼭대기 사이를 축 늘어진 줄로
  { const x0 = cxW - rx * .62, x1 = cxW + rx * .62, y0 = Y(H * .15) - .1, z0 = zBack + .3, N = 22, pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new T.Vector3(x0 + (x1 - x0) * t, y0 - Math.sin(t * PI) * .7, z0)); }
    const curve = new T.CatmullRomCurve3(pts);
    scene.add(mk(new T.TubeGeometry(curve, 60, .022, 6, false), k.clay('#fff3e0')));
    const cols = [RED, '#ffd84a', BLUE, '#ffffff'];
    for (let i = 1; i < N; i++) {
      const p = curve.getPoint(i / N), col = i < N / 2 - .5 ? [RED, '#ffd84a', '#ffffff'][i % 3] : i > N / 2 + .5 ? [BLUE, '#ffd84a', '#ffffff'][i % 3] : cols[1];
      scene.add(mk(k.cone(1, 1, 3), k.clay(col), [p.x, p.y - .17, p.z], [.15, .3, .03], [PI, 0, 0]));
    }
  }
  // 바깥쪽 번팅 (큰 깃대 → 야자수)
  // 야자수 (섬 뒤 양쪽 끝)
  for (const sd of xs) {
    scene.add(palm(cxW + sd * rx * .9, 0, czW - rz * .25, 3.4, -sd));
    scene.add(palm(cxW + sd * rx * .78, 0, zBack - .2, 2.5, -sd));
  }
  // 뒤쪽 덤불
  const bush = (x, z, s) => [[0, 0, 1], [.7, -.1, .75], [-.7, -.12, .7], [.2, .35, .65]].forEach(([a, b, r]) =>
    scene.add(mk(k.sph(20), k.clay(r > .8 ? '#5cc26c' : '#6fd07c'), [x + a * s, (.3 + b) * s, z + (rnd() - .5) * s * .3], [r * s, r * s * .8, r * s * .8])));
  for (const sd of xs) { bush(cxW + sd * rx * .36, zBack - .15, .5); bush(cxW + sd * rx * .76, zBack + .7, .45); }
  // 응원 북 (뒤 양쪽, 팀 색)
  for (const sd of xs) {
    const x = cxW + sd * rx * .5, z = zBack + .25;
    scene.add(mk(k.cyl(.3, .3, .36, 32), k.clay(sd < 0 ? '#ff8aa0' : '#7aa6ff'), [x, .2, z]));
    scene.add(mk(k.cyl(.31, .31, .05, 32), k.clay('#fffaf0'), [x, .39, z]));
    scene.add(mk(k.cyl(.32, .32, .06, 32), k.clay('#ffd84a'), [x, .04, z]));
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3; scene.add(mk(k.sph(10), k.clay('#ffd84a'), [x + Math.cos(a) * .31, .2, z + Math.sin(a) * .31], .045)); }
    scene.add(mk(k.cap(.035, .45), k.clay('#c88a52'), [x + sd * .12, .5, z + .05], null, [0, 0, sd * .9]));
  }

  // ── 앞쪽 물가 소품 (아래 가운데 박자 표시는 비워 둠) ──
  const prop = (fx, fz, kind, col, s) => {
    const x = cxW + fx * rx, z = czW + fz * rz;
    if (kind === 'star') scene.add(mk(k.star(1, .45, .3), k.clay(col), [x, .05, z], s, [-PI / 2, 0, rnd() * PI]));
    else scene.add(mk(k.sph(20), k.clay(col), [x, .04, z], [s, s * .45, s * .8]));
  };
  prop(-.8, .5, 'star', '#ff8a6b', .3); prop(.82, .48, 'star', '#ffb347', .28); prop(-.62, .72, 'shell', '#ffd3e2', .2); prop(.64, .7, 'shell', '#fff1d6', .2);
  // 비치볼 (왼쪽 앞)
  { const g = new T.Group(), C = ['#ff6286', '#ffffff', '#4fa3ff', '#ffffff', '#ffc23c', '#ffffff'];
    for (let i = 0; i < 6; i++) g.add(mk(new T.SphereGeometry(1, 8, 16, i / 6 * PI * 2, PI / 3), k.clay(C[i])));
    g.position.set(cxW - rx * .9, .3, czW + rz * .28); g.scale.setScalar(.3); g.rotation.set(.4, .3, .2); scene.add(g); }

  // 먼 것은 그림자를 드리우지 않게
  scene.updateMatrixWorld(true);
  const wp = new T.Vector3();
  scene.traverse((o) => { if (o.isMesh) { o.getWorldPosition(wp); if (wp.z < zFar + 2 || wp.y > 6) o.castShadow = false; } });
  return {
    cam,
    // 실시간 3D 캐릭터(host-kit 기본 빛)와 같은 쪽: 오른쪽 위 앞
    light(L) { L.sun.position.set(5, 9, 7); L.fill.position.set(-5, 2.5, 4); L.rim.intensity = 1.6; },
    shadowBox: [hw + 3, 22],
    blur: { y0: P.hz - H * .04, y1: P.hz + H * .05, px: 1.6 },
  };
}
