// bd-cer.js — 시상식(/ceremony.js) 3D 점토 배경: 밤바다 해변 무대 (보라→분홍 하늘, 풍선 아치, 야자수, 응원단, 꼬마 전구)
// 시상대 블록·캐릭터·이름표·꽃가루는 움직이므로(커지고 옮겨짐) 2D 로 그린다. 여기는 움직이지 않는 것만.
// P = { hz, shore, gy }  (px, 그림 좌표)
//   hz    = 수평선(하늘과 바다 경계) 화면 y
//   shore = 바다와 모래 경계 화면 y (이보다 아래는 전부 모래 — 시상대가 어디에 서도 모래 위)
//   gy    = 세계 원점(바닥 y=0, z=0)이 놓이는 화면 y — 화면 아래 밖에 둔다 (원점 근처에 GTAO 네모 얼룩이 생김)
import { H3 } from './backdrop3d.js';

const C5 = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C', '#FF6FA0'];

// 모래 무늬(작은 점·조개 부스러기) 텍스처
function sandTex(T, rnd) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#f6d8b2'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = .6 + rnd() * 1.6, d = rnd();
    g.fillStyle = d < .5 ? `rgba(196,140,96,${.06 + rnd() * .1})` : d < .85 ? `rgba(255,248,236,${.18 + rnd() * .25})` : `rgba(255,170,190,${.12 + rnd() * .12})`;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // 바람 결 (아주 옅게)
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(214,160,112,${.05 + rnd() * .05})`; g.lineWidth = 2 + rnd() * 3; g.beginPath();
    const y = rnd() * 512; g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * .02 + i) * 6); g.stroke();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}

export default function (scene, W, H, P) {
  const { T, k, PI, rnd, mk, gradTex, basic, cloud, masc, palm, hill, orthoCam, zAt, lighter } = H3;
  const u = H / 10.5, e = 26 * PI / 180, gy = P.gy, ce = Math.cos(e);
  const cam = orthoCam(W, H, u, gy, e);
  const hw = W / 2 / u;                              // 화면 반폭 (세계 단위)
  const zOf = (py, y0 = 0) => zAt(py, gy, u, e, y0); // 화면 y → 깊이
  const yW = -.12;                                   // 바다 높이
  const zFar = zOf(P.hz, yW), zSh = zOf(P.shore, yW);
  const zFront = zOf(H + u * 2);
  const hpx = (y) => y * ce * u;                      // 세계 높이 → 화면 px

  // ── 하늘: 밤 보라 → 수평선 분홍 노을 ──
  const hz = P.hz / H;
  scene.background = gradTex([[0, '#211f62'], [hz * .3, '#2f2f86'], [hz * .62, '#5a48b4'], [hz * .86, '#a873d0'], [hz * .97, '#ff9fca'], [hz, '#ffc2d8'], [1, '#ffc2d8']]);
  // 달 (왼쪽 위) + 달무리
  { const mx = -hw * .62, my = (gy - H * .14) / u / ce, mz = zFar - 6;
    scene.add(mk(k.sph(40), basic('#fff6dc'), [mx, my, mz], [.62, .62, .1]));
    scene.add(mk(k.sph(24), basic('#ffe7b8'), [mx + .16, my + .14, mz + .2], [.12, .12, .02])); }
  // 먼 구름 (보랏빛)
  [[-.86, .3, .75], [.78, .24, .9], [.34, .1, .55]].forEach(([fx, fy, s]) => {
    const vy = (gy - H * fy) / u / ce; scene.add(cloud(fx * hw, vy, zFar - 5, s, '#b9a6ec'));
  });

  // ── 바다 ──
  const seaM = k.Mt('cerSea', () => new T.MeshPhysicalMaterial({ color: '#7f86e3', roughness: .2, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: .7 }));
  const sea = mk(k.G('cerSeaG', () => new T.PlaneGeometry(1, 1)), seaM, [0, yW, (zFar + zSh) / 2 - .5], [hw * 2 + 40, zSh - zFar + 1, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  // 수평선 노을빛 반짝임 + 물결 줄
  for (let i = 0; i < 60; i++) {
    const zz = zFar + .3 + rnd() * (zSh - zFar - .8), near = (zz - zFar) / (zSh - zFar);
    scene.add(mk(k.sph(8), basic(i % 3 ? '#ffd6ea' : '#fff4dc'), [(rnd() - .5) * hw * 2.1, yW + .01, zz], [.12 + rnd() * .35 * (1 - near * .5), .01, .03]));
  }
  // 먼 섬 실루엣
  [[-.7, 3.2, .7, '#7c69c8'], [-.48, 1.4, .38, '#8a78d2'], [.6, 3.8, .62, '#7465c4'], [.86, 1.6, .4, '#8574cf']].forEach(([fx, sx, sy, col]) =>
    scene.add(hill(fx * hw, yW - .1, zFar + .8, sx, sy, 1.2, col)));
  scene.add(palm(-.72 * hw, yW + .35, zFar + .9, .95, 1)); scene.add(palm(.62 * hw, yW + .35, zFar + .8, .8, -1));

  // ── 모래 ──
  const sandM = k.Mt('cerSand', () => { const t = sandTex(T, rnd); t.repeat.set(hw / 3, (zFront - zSh) / 3); return new T.MeshStandardMaterial({ map: t, roughness: .92, metalness: 0, envMapIntensity: .55 }); });
  const sand = mk(k.G('cerSandG', () => new T.PlaneGeometry(1, 1)), sandM, [0, 0, (zSh + zFront) / 2], [hw * 2 + 6, zFront - zSh, 1], [-PI / 2, 0, 0]);
  scene.add(sand);
  // 젖은 모래 띠 + 물거품 (바다와 모래 경계를 부드럽게)
  scene.add(mk(k.G('cerWet', () => new T.PlaneGeometry(1, 1)), k.clay('#e7bf98'), [0, .005, zSh + .28], [hw * 2 + 6, .6, 1], [-PI / 2, 0, 0]));
  const foamM = k.clay('#ffffff');
  for (let x = -hw - .5; x < hw + .6; x += .34) {
    const w = .28 + rnd() * .2; scene.add(mk(k.sph(16), foamM, [x + (rnd() - .5) * .12, .0, zSh + .02 + (rnd() - .5) * .08], [w, .05, .1 + rnd() * .05]));
  }
  // 모래 둔덕 (아주 낮게)
  [[-.8, .78, 2.4], [.82, .8, 2.2], [-.3, .9, 1.6], [.45, .95, 1.8]].forEach(([fx, fy, s]) =>
    scene.add(mk(k.sph(32), k.clay('#f4d2a8'), [fx * hw, -.02, zOf(H * fy)], [s, .1, s * .45])));

  // ── 풍선 아치 (시상대 뒤) ──
  const archZ = zOf(P.shore + H * .045), baseY = P.shore + H * .045;
  const ax = hw * .9, ayPx = baseY - H * .275, ay = ayPx / ce / u;  // 아치 꼭대기 = 화면 위 27.5% (제목 아래)
  const rB = Math.min(H * .036, W * .024) / u;                    // 풍선 반지름
  const arcLen = PI * Math.sqrt((ax * ax + ay * ay) / 2), n = Math.max(18, Math.round(arcLen / (rB * 1.55)));
  const strand = (dz, ph, sc, off) => {
    for (let i = 0; i <= n; i++) {
      const a = PI * (i + ph) / n; if (a > PI + .001) continue;
      const tw = Math.sin(i * 1.7 + off) * rB * .35;
      const x = Math.cos(a) * (ax + tw), y = Math.sin(a) * (ay + tw) + rB * .7, r = rB * sc * (.92 + rnd() * .16);
      const b = mk(k.sph(28), k.gloss(C5[(i + off) % 5]), [x, y, archZ + dz], [r, r * 1.12, r]);
      b.rotation.z = -Math.cos(a) * .4; scene.add(b);
    }
  };
  strand(-.25, 0, 1, 0); strand(.2, .5, .92, 2);
  // 아치 발치 풍선 뭉치
  for (const sd of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const r = rB * (1 + rnd() * .3), x = sd * ax + (rnd() - .5) * rB * 3.2, y = r * (.9 + (j % 3) * .9 + rnd() * .3), z = archZ + (rnd() - .5) * 1.1;
      scene.add(mk(k.sph(28), k.gloss(C5[(j * 2 + (sd > 0 ? 1 : 0)) % 5]), [x, y, z], [r, r * 1.12, r]));
    }
  }
  // 아치 위 반짝 별 (흰색·노랑)
  [[-.55, .78, '#ffffff', .32], [.5, .84, '#FFC23C', .3], [-.1, .99, '#ffffff', .22], [.82, .45, '#ffffff', .26], [-.86, .5, '#FFC23C', .24]].forEach(([fa, fh, col, s]) => {
    const st = mk(k.star(1, .48, .32), k.clay(col), [fa * ax, fh * ay + rB * 2.6, archZ + .5], s); st.rotation.z = (rnd() - .5) * .6; scene.add(st);
  });

  // ── 야자수 (양쪽) ──
  const pz = zOf(P.shore + H * .03), ph = (P.shore - H * .02) / ce / u / 1.32;  // 화면 위 끝까지 닿는 높이
  [[-1, 1], [1, -1]].forEach(([sd, ln]) => {
    scene.add(palm(sd * (hw - .25), 0, pz, ph, ln));
    scene.add(palm(sd * (hw - 1.5), 0, pz - .9, ph * .62, ln));
  });
  // 꼬마 전구 줄: 야자수 줄기 → 아치 어깨 (축 늘어진 줄)
  const bulbC = ['#ffe28a', '#ff9cc7', '#9fd3ff', '#b6f5c9', '#ffd0a0'];
  for (const sd of [-1, 1]) {
    const x0 = sd * (hw - .35), y0 = ph * .78, x1 = sd * ax * .62, y1 = ay * .83 + rB, z0 = pz + .1, z1 = archZ + .4, N = 15;
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new T.Vector3(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * PI) * 1.1, z0 + (z1 - z0) * t)); }
    const curve = new T.CatmullRomCurve3(pts);
    scene.add(mk(new T.TubeGeometry(curve, 60, .022, 6, false), k.clay('#5a3f6e')));
    for (let i = 1; i < N; i++) {
      const p = curve.getPoint(i / N);
      scene.add(mk(k.sph(12), basic(bulbC[i % 5]), [p.x, p.y - .1, p.z], [.085, .11, .085]));
    }
  }

  // ── 응원단 (아치 발치 양옆, 시상대보다 뒤) ──
  const fz = zOf(P.shore + H * .085), fs = Math.min(1.25, H * .13 / u);
  [[-1, 'fish', C5[0], .0], [-1, 'star', C5[2], 1.25], [1, 'jelly', C5[1], .0], [1, 'seal', C5[3], 1.25]].forEach(([sd, kind, color, o], i) => {
    const x = sd * (hw * .8 - o * fs), z = fz + o * .6;
    scene.add(masc('fan', { kind, color, mood: 'happy' }, x, 0, z, fs * (o ? .9 : 1), -sd * .45));
  });

  // ── 모래 위 소품: 불가사리·조개·떨어진 꽃가루 ──
  const prop = (fx, fy, kind, col, s) => {
    const z = zOf(H * fy), x = fx * hw;
    if (kind === 'star') { const m = mk(k.star(1, .45, .3), k.clay(col), [x, .06, z], s, [-PI / 2, 0, rnd() * PI]); scene.add(m); }
    else if (kind === 'shell') { const m = mk(k.sph(20), k.clay(col), [x, .04, z], [s, s * .45, s * .8]); scene.add(m); }
  };
  prop(-.93, .9, 'star', '#ff8a6b', .3); prop(.9, .94, 'star', '#ffb347', .26); prop(-.62, .97, 'shell', '#ffd3e2', .2); prop(.66, .86, 'shell', '#fff1d6', .17);
  prop(.06, .985, 'shell', '#ffe0ec', .14);
  for (let i = 0; i < 46; i++) {
    const z = zOf(P.shore + H * .04 + rnd() * (H - P.shore)), x = (rnd() - .5) * hw * 2;
    scene.add(mk(k.G('cerConf', () => new T.BoxGeometry(.14, .02, .07)), k.clay(C5[i % 5]), [x, .02, z], null, [0, rnd() * PI, 0]));
  }

  // ── 조명: 달빛 + 분홍 무대 빛 ──
  return {
    cam,
    light(L) {
      L.hemi.color.set('#d8d2ff'); L.hemi.groundColor.set('#f4c6d8'); L.hemi.intensity = 1.05;
      L.sun.color.set('#fff1ea'); L.sun.intensity = 3.3; L.sun.position.set(-5, 9, 8);
      L.fill.color.set('#c8c0ff'); L.fill.intensity = .7;
      L.rim.color.set('#ff8fc7'); L.rim.intensity = 2.6;
    },
    shadowBox: [hw + 3, 22],
    blur: { y0: P.hz - H * .03, y1: P.shore, px: 1.2 },
  };
}
