// bd-bk.js — PART 4 바나나킥 선생님 화면 3D 배경: 바다 위 모래섬의 사탕색 경기장 (한 장 굽기, backdrop3d.js 가 불러 씀)
// 2D(bk-host-art.js)의 원근과 똑같이 맞춘다: 깊이 u 의 바닥은 화면 y = yH + (yB-yH)/z, 크기 ∝ Z/z (z = 1+(Z-1)u).
// → 수평으로 바라보는 원근 카메라(중심점 = 골대 가운데, 수평선 높이)로 그대로 재현된다.
// 세계 단위: 가로 1 = 골대 반쪽 너비(GWp px @골라인), 높이 같은 단위, 깊이 = z·S. 골라인 = 세계 z 0, 카메라는 +z 쪽에서 -z 를 봄.
// P (그림 px, 그림 왼쪽 = 화면 -M) = { cx, Wv, M, GWp, GHp, yG, yB, yH, Z, uB, hb, boardTop, boardBot, standTop, fsz }
// 굽는 것: 하늘·바다·섬·잔디·흰 선·골대(기둥·뒤 받침)·광고판 틀·관중석·뒤쪽 관중·깃발·야자수·구름
// 2D 로 남는 것: 그물(출렁임), 골키퍼, 공, 슈터, 앞줄 응원단(drawFans), 광고판 글자 효과, 앞 기둥은 이 그림에서 잘라 키퍼 위에 다시 그림
import { H3 } from './backdrop3d.js';

export default function (scene, W, H, P) {
  const { T, k, PI, rnd, mk, rbox, gradTex, basic, cloud, masc, palm, lighter } = H3;
  const S = 2, Z = P.Z, GW = P.GWp, F = GW * Z * S;            // F = 초점 거리(px)
  const camH = (P.yB - P.yH) / (GW * Z);                         // 카메라 높이 (세계)
  const dOf = (u) => (1 + (Z - 1) * u) * S;                      // 깊이 u → 카메라에서 거리
  const zW = (d) => Z * S - d;                                   // 거리 → 세계 z
  const Yfor = (y, d) => camH - (y - P.yH) * d / F;               // 거리 d 에서 화면 y 에 오는 높이
  const Xof = (x, d) => (x - P.cx) * d / F;                       // 거리 d 에서 화면 x 에 오는 가로 위치
  const xHalf = (d) => Math.max(P.cx, W - P.cx) * d / F;          // 그림 가로 끝까지

  // ── 카메라: 수평 시선, 중심점(cx, yH) — setViewOffset 으로 중심을 옮긴다 ──
  //    ※ bk-host.html 의 LIVE3D.init camera 가 이 카메라를 그대로 복사해 쓴다 (3D 골키퍼가 이 바닥에 서도록). 바꾸면 두 곳을 같이 고칠 것
  const cx = P.cx, cy = P.yH, fw = 2 * Math.max(cx, W - cx), fh = 2 * Math.max(cy, H - cy);
  const cam = new T.PerspectiveCamera(2 * Math.atan(fh / 2 / F) * 180 / PI, fw / fh, .5, 400);
  cam.setViewOffset(fw, fh, fw / 2 - cx, fh / 2 - cy, W, H);
  cam.position.set(0, camH, Z * S); cam.lookAt(0, camH, 0);

  const C = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C'];
  const white = k.clay('#ffffff'), pink = k.clay('#FF6FA0');
  function rod(a, b, r, mat, seg = 16) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), m = mk(k.cyl(r, r, A.distanceTo(B), seg), mat);
    m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m;
  }

  // ── 하늘 (수평선 위치에 맞춘 세로 그라데이션) ──
  const hz = P.yH / H;
  scene.background = gradTex([[0, '#7cc4ff'], [hz * .55, '#a9dcff'], [hz * .92, '#dff3ff'], [hz, '#f4fbff'], [1, '#f4fbff']]);

  // ── 바다 ──
  const sea = mk(k.G('bkSea', () => new T.PlaneGeometry(1, 1)), k.Mt('bkSeaM', () => new T.MeshPhysicalMaterial({ color: '#5cc4e4', roughness: .25, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .6 })),
    [0, -.16, -190], [1200, 400, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  for (let i = 0; i < 60; i++) { const d = 22 + rnd() * 90; scene.add(mk(k.sph(8), basic('#f2fbff'), [(rnd() - .5) * xHalf(d) * 2.2, -.15, zW(d)], [.12 + rnd() * .3, .01, .04])); }

  // ── 깊이 기준값 ──
  const dB = dOf(2.4), zBoard = zW(dB);                          // 광고판 앞면
  const Yb = Yfor(P.boardTop, dB);                                // 광고판 높이
  const step = P.fsz * 1.15, dz = .55, d0 = dB + .16;              // 관중석 한 칸 (2D 응원단 줄 간격과 같게)
  const N = Math.max(3, Math.min(4, Math.round((P.boardTop - P.standTop) / step * .8)));   // 위쪽은 하늘이 보이게 4줄까지
  const dEnd = d0 + N * dz;                                       // 관중석 뒤 끝
  const islandBack = zW(dEnd + 2.2);

  // ── 모래섬 + 잔디 (세로 줄무늬) ──
  const zFront = zW(.8), XL = xHalf(dEnd) + 1.5;
  const sand = k.clay('#f6e2b0');
  scene.add(rbox(XL * 2 + 2.4, .32, zFront - islandBack + 1.2, sand, [0, -.34, (zFront + islandBack) / 2], .18));
  // 섬 가장자리 물거품 (뒤쪽)
  for (let i = 0; i < 26; i++) { const x = (i / 25 - .5) * (XL * 2 + 2); scene.add(mk(k.sph(14), white, [x, -.16, islandBack - .55], [.35 + rnd() * .25, .05, .12])); }
  const SW = .5, nS = Math.ceil(XL / SW) * 2 + 1, zPB = zW(dB + .3), pitchD = zFront - zPB;
  for (let i = 0; i < nS; i++) {
    const x = (i - (nS - 1) / 2) * SW;
    scene.add(rbox(SW - .004, .06, pitchD, k.clay(i % 2 ? '#8cdb76' : '#6cc25a'), [x, -.06, (zFront + zPB) / 2], .012));
  }
  // 흰 선 (2D 와 같은 자리: 골라인 · 골 에어리어 · 페널티 박스 · 페널티 점 · 아크)
  const LH = .0025, LX = .013, LZ = .12, ly = .0;   // 선 두께는 아주 얇게 (높이만큼 화면에서 위로 뜸)
  const hline = (Xa, Xb, u) => scene.add(mk(k.G('bkUnit', () => new T.BoxGeometry(1, 1, 1)), white, [(Xa + Xb) / 2, ly + LH / 2, zW(dOf(u))], [Xb - Xa + LX, LH, LZ]));
  const vline = (X, ua, ub) => { const za = zW(dOf(ua)), zb = zW(dOf(ub)); scene.add(mk(k.G('bkUnit'), white, [X, ly + LH / 2, (za + zb) / 2], [LX, LH, Math.abs(za - zb) + LZ * .5])); };
  hline(-9, 9, 1);
  vline(-2.5, .775, 1); vline(2.5, .775, 1); hline(-2.5, 2.5, .775);
  vline(-5.5, .325, 1); vline(5.5, .325, 1); hline(-5.5, 5.5, .325);
  scene.add(mk(k.cyl(1, 1, 1, 32), white, [0, ly + LH / 2, zW(dOf(.55))], [.03, LH, .16]));
  { let prev = null;
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * PI, X = 2.5 * Math.cos(a), u = .55 - .375 * Math.sin(a), p = [X, zW(dOf(u))];
      if (u < .325 && prev) {
        const dx = p[0] - prev[0], dzz = p[1] - prev[1], L = Math.hypot(dx, dzz), c = Math.abs(dx) / L, th = LX + (LZ - LX) * c * c;
        const m = mk(k.G('bkUnit'), white, [(p[0] + prev[0]) / 2, ly + LH / 2, (p[1] + prev[1]) / 2], [L + .01, LH, th]); m.rotation.y = -Math.atan2(dzz, dx); scene.add(m);
      }
      prev = u < .325 ? p : null;
    } }

  // ── 골대: 흰 점토 기둥 + 분홍 꼭지 + 뒤 받침 (그물은 2D) ──
  const Yc = P.GHp / GW, rP = .017, zG = 0, zN = zW(dOf(P.uB)), Yn = P.hb * Yc;
  const gW = white, gPk = pink;
  for (const s of [-1, 1]) {
    scene.add(mk(k.cyl(rP, rP, Yc, 28), gW, [s, Yc / 2, zG]));
    scene.add(mk(k.sph(24), gPk, [s, Yc, zG], rP * 2));
    scene.add(mk(k.cyl(rP * 1.9, rP * 2.2, .016, 28), gPk, [s, .008, zG]));
    const rb = rP * .5;
    scene.add(rod([s, .006, zG], [s, .006, zN], rb, gW));
    scene.add(rod([s, 0, zN], [s, Yn, zN], rb, gW));
    scene.add(rod([s, Yc, zG], [s, Yn, zN], rb, gW));
  }
  scene.add(mk(k.cyl(rP, rP, 2, 28), gW, [0, Yc, zG], null, [0, 0, PI / 2]));
  scene.add(rod([-1, .006, zN], [1, .006, zN], rP * .5, gW));
  scene.add(rod([-1, Yn, zN], [1, Yn, zN], rP * .5, gW));

  // ── 광고판: 분홍 틀 + 보라 LED 판 (글자는 굽고, 골·선방 때 2D 가 그 위에 흐르는 글자) ──
  const BW = xHalf(dB) + .4;
  scene.add(rbox(BW * 2, Yb + .012, .12, pink, [0, 0, zBoard - .06], .02));
  { const pxW = BW * 2 * F / dB, pxH = Yb * F / dB, cw = Math.min(8192, Math.round(pxW * 1.3)), sc = cw / pxW, ch = Math.max(16, Math.round(pxH * sc));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
    g.fillStyle = '#2b1d4a'; g.fillRect(0, 0, cw, ch);
    const msgs = [['SUMUS ISLAND', '#7fe7ff'], ['바나나킥 SOCCER', '#ffd84d'], ['PART 4', '#ff7fb0'], ['GOALKEEPER CUP', '#8dffad']];
    const pw = Math.max(P.fsz * 3, P.Wv * .19) * sc, mid = (P.cx - (P.cx - BW * F / dB)) * sc;
    g.font = `900 ${ch * .56}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const i0 = Math.ceil(mid / pw) + 1;
    for (let i = -i0; i * pw + mid - pw / 2 < cw; i++) {
      const x = mid + i * pw, [txt, col] = msgs[((i % 4) + 4) % 4];
      g.fillStyle = '#35255c'; g.fillRect(x - pw / 2 + 3 * sc, 3 * sc, pw - 6 * sc, ch - 6 * sc);
      g.save(); g.shadowColor = col; g.shadowBlur = ch * .35; g.fillStyle = col; g.fillText(txt, x, ch * .54); g.restore();
    }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const led = mk(k.G('bkUnitPl', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), [0, Yb / 2, zBoard + .02], [BW * 2, Yb, 1]);
    led.castShadow = false; scene.add(led);
  }

  // ── 관중석: 한 칸 위 가장자리가 2D 응원단 발 높이(boardTop, boardTop-step, …)에 오도록 ──
  const TC = ['#FF8FAB', '#7DBBFF', '#FFD36B', '#5FD9B9'];
  const tiers = [];
  for (let i = 0; i < N; i++) {
    const d = d0 + i * dz, Y = Yfor(P.boardTop - 2 - i * step, d);
    const half = (P.Wv * (.5 + i * .012)) * d / F;                   // 화면 양 끝까지 (위로 갈수록 조금 넓게)
    tiers.push({ d, Y, half });
    const depth = dEnd - d + .2;
    scene.add(rbox(half * 2, Y, depth, k.clay(TC[i % 4]), [0, 0, zW(d) - depth / 2], .05));
    scene.add(rbox(half * 2 + .02, .028, .09, k.clay('#fffaf2'), [0, Y - .012, zW(d) - .03], .012));   // 하얀 가장자리
  }
  const top = tiers[N - 1];
  // 통로 계단 (하얀 세로 띠로 구역 나누기)
  const nA = Math.max(3, Math.round(P.Wv / (P.fsz * 7)));
  for (let j = 1; j < nA; j++) {
    const fx = j / nA - .5;
    for (let i = 0; i < N; i++) {
      const t = tiers[i], depth = dEnd - t.d + .2, x = fx * 2 * tiers[0].half * (t.d / tiers[0].d);
      scene.add(rbox(P.fsz * .55 * t.d / F, t.Y + .006, depth, k.clay('#fffaf2'), [x, 0, zW(t.d) - depth / 2 + .06], .02));
    }
  }
  // 관중석 양 끝 둥근 기둥 (사탕 줄무늬)
  for (const s of [-1, 1]) {
    const d = top.d - .1, x = s * (top.half + .12);
    for (let j = 0; j < 6; j++) scene.add(rbox(.34, top.Y / 6 + .002, .34, k.clay(j % 2 ? '#ffffff' : '#FF6FA0'), [x, j * top.Y / 6, zW(d)], .05));
    scene.add(mk(k.sph(24), k.clay('#FFC23C'), [x, top.Y + .1, zW(d)], .14));
  }
  // 뒤쪽 관중 (점토 응원단) — 앞 두 줄은 2D 응원단이 서는 양옆을 비우고 가운데(골대 뒤)만
  const KINDS = ['fish', 'star', 'jelly', 'seal'];
  const freeHalf = GW * 1.1 - P.fsz * .5;                         // 2D 응원단이 없는 가운데 폭(px, 화면)
  let fi = 0;
  for (let i = 0; i < N; i++) {
    const t = tiers[i], gap = P.fsz * (1.35 + rnd() * .1), fs = P.fsz * .9 * t.d / F;
    for (let x = -t.half + gap * .5 * t.d / F; x < t.half - gap * .3 * t.d / F; x += gap * t.d / F * (.85 + rnd() * .3)) {
      const sx = x * F / t.d;
      if (i < 2 && Math.abs(sx) > freeHalf) continue;
      if (rnd() < .12) continue;
      const kind = KINDS[(fi + i) % 4], col = C[(fi * 3 + i) % 4]; fi++;
      scene.add(masc('fan', { kind, color: lighter(col, .1), mood: rnd() < .6 ? 'happy' : 'idle' }, x, t.Y, zW(t.d) - .16, fs * (.9 + rnd() * .2), (rnd() - .5) * .3));
    }
  }
  // 맨 윗줄 깃발 (사탕색)
  const nF = Math.max(4, Math.round(P.Wv / (P.fsz * 6)));
  for (let i = 0; i < nF; i++) {
    const fx = ((i + .5) / nF - .5) * 2 * top.half * .94, z = zW(dEnd) + .15, ph = .55;
    scene.add(mk(k.cyl(.012, .014, ph, 12), white, [fx, top.Y + ph / 2, z]));
    scene.add(mk(k.sph(16), k.clay('#FFC23C'), [fx, top.Y + ph + .01, z], .028));
    const f = rbox(.26, .15, .016, k.clay(C[i % 4]), [fx + .14, top.Y + ph - .17, z], .012); f.rotation.y = -.15; scene.add(f);
  }
  // 깃발 사이 삼각 깃발 줄
  { const z = zW(dEnd) + .1, n = Math.round(nF * 7);
    for (let i = 0; i < n; i++) {
      const fx = ((i + .5) / n - .5) * 2 * top.half * .94, sag = Math.sin(((i + .5) / n * nF % 1) * PI) * .09;
      const m = mk(k.G('bkPen', () => new T.ConeGeometry(1, 1, 3)), k.clay(C[i % 4]), [fx, top.Y + .36 - sag, z], [.035, .07, .012], [PI, 0, 0]); scene.add(m);
    } }

  // ── 야자수 (관중석 양 끝 뒤, 섬 위) ──
  for (const s of [-1, 1]) {
    scene.add(palm(s * (top.half + .7), 0, zW(dEnd - .2), 1.55, -s));
    scene.add(palm(s * (top.half + 1.6), 0, zW(dEnd + .6), 1.15, -s));
  }
  // ── 구름 ──
  [[-.42, .08, 3.2], [.08, .04, 2.6], [.46, .1, 3.6], [-.78, .16, 2.4], [.8, .03, 2.8]].forEach(([fx, fy, s]) => {
    const d = 95, x = Xof(P.cx + fx * P.Wv, d), Y = Yfor(fy * H, d);
    scene.add(cloud(x, Y, zW(d), s, '#ffffff'));
  });

  // 조명: 맑은 낮 (앞 오른쪽 위에서 해)
  const sb = Math.max(XL, -islandBack) + 2;
  return {
    cam,
    light(L) { L.sun.color.set('#fff6ea'); L.sun.intensity = 3.6; L.sun.position.set(4, 10, 8); L.rim.color.set('#dff0ff'); L.rim.intensity = 1.4; L.hemi.color.set('#f4fbff'); L.hemi.groundColor.set('#cfe8c0'); },
    shadowBox: [sb * .75, sb], blur: { y0: 0, y1: Math.max(4, P.yG - P.GHp - GW * .06), px: 1.4 * H / 1080 },
  };
}
