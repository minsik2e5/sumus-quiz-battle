// bd-deco.js — 게임 밖 화면(홈 · 캐릭터 꾸미기 · 리그 창)의 3D 점토 장식 그림. 화면에서는 굽지 않는다!
//   tools/bake-phone-bg.js 가 PC 에서 미리 구워 public/img/deco/<이름>.webp 로 저장 → 화면은 CSS 배경으로 그림만 깐다.
// P = { theme }
//   home    (가로 1600×900)  홈: 위쪽 띠 = 하늘 + 왼쪽·오른쪽 작은 섬에 마스코트 (가운데는 제목 자리) / 그 아래는 잔잔한 바다 (설정 카드가 올라감)
//   avbg    (세로 540×1100)  꾸미기 화면 바탕: 연한 하늘 → 잔잔한 바다 (카드 사이로만 보임, 아주 단순하게)
//   avbgw   (가로 1920×1080) 꾸미기 화면 바탕의 넓은 화면(PC·가로) 판: avbg 와 같은 색, 양옆·아래 바다에 작은 섬들
//   avstage (가로 2700×300)  꾸미기 미리보기 무대: 가운데 둥근 모래섬(캐릭터가 서는 곳) + 양쪽 야자수. 가장자리는 하늘·바다뿐(넓은 화면에서 CSS 색으로 이어짐)
//   league  (가로 1600×150)  리그 창 머리띠: 파스텔 하늘 + 오른쪽에 시상대(문어·꽃게·거북) + 트로피. 왼쪽은 제목 자리
import { H3 } from './backdrop3d.js';
import { buildTrophy } from './clay.js';

const C5 = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C', '#a77bff'];

const THEMES = {
  home: { sky: ['#9fd8ff', '#cdeeff', '#f2fbff'], sea: '#62cfe6', sea2: '#a6ecf2', hz: .118, u: 1 / 17 },
  avbg: { sky: ['#ffd3e4', '#ffe9dc', '#fff6ea'], sea: '#8fdcec', sea2: '#d2f4f4', hz: .2, u: 1 / 8 },
  avbgw: { sky: ['#ffd3e4', '#ffe9dc', '#fff6ea'], sea: '#8fdcec', sea2: '#d2f4f4', hz: .2, u: 1 / 17 },
  avstage: { sky: ['#bfe3ff', '#dcf0ff', '#f4fbff'], sea: '#7fd7ea', sea2: '#c4f1f4', hz: .44, u: 0 },
  league: { sky: ['#d9ccff', '#ffd6ea', '#fff1dc'], sea: '#8fdcec', sea2: '#c8f2f4', hz: .84, u: 0 },
};

export default function (scene, W, H, P) {
  const { T, k, PI, rnd, mk, rbox, gradTex, basic, cloud, masc, palm, orthoCam, zAt, lighter } = H3;
  const id = P.theme in THEMES ? P.theme : 'home', th = THEMES[id];
  const u = id === 'avstage' ? H / 3.1 : id === 'league' ? H / 1.25 : W * th.u, e = 30 * PI / 180, ce = Math.cos(e);
  const gy = H * 1.05, cam = orthoCam(W, H, u, gy, e), hw = W / 2 / u;
  const yW = -.12, HZ = H * th.hz;
  const zOf = (py, y0 = 0) => zAt(py, gy, u, e, y0);
  const zFar = zOf(HZ, yW), zFront = zOf(H + u * 3);
  const yUp = (py, z) => (gy - py) / u / ce + z * Math.tan(e);   // 화면 y 에 보이는, 깊이 z 의 높이 (하늘 소품용)
  const X = (px) => (px - W / 2) / u;                              // 화면 x(px) → 세계 x

  // ── 하늘 ──
  const hz = HZ / H;
  scene.background = gradTex([[0, th.sky[0]], [hz * .55, th.sky[1]], [hz * .97, th.sky[2]], [hz, th.sky[2]], [1, th.sky[2]]]);

  // ── 바다 ──
  const seaM = new T.MeshPhysicalMaterial({ color: th.sea, roughness: .2, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: .65 });
  const sea = mk(new T.PlaneGeometry(1, 1), seaM, [0, yW, (zFar + zFront + 2) / 2], [hw * 2 + 40, zFront + 2 - zFar, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  { // 수평선 쪽 밝은 띠
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, th.sea2); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const d = id === 'home' ? 3.2 : id === 'avbg' || id === 'avbgw' ? 5 : 2.2;
    const m = mk(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, depthWrite: false }), [0, yW + .01, zFar + d / 2], [hw * 2 + 40, d, 1], [-PI / 2, 0, 0]);
    m.castShadow = m.receiveShadow = false; m.renderOrder = 2; scene.add(m);
  }
  const sparkle = (n, y0, y1, xs = 1) => {
    for (let i = 0; i < n; i++) {
      const t = Math.pow(rnd(), 1.6), py = y0 + t * (y1 - y0), zz = zOf(py, yW);
      scene.add(mk(k.sph(8), basic(i % 3 ? '#ffffff' : '#fff6dc'), [(rnd() - .5) * hw * 2.1 * xs, yW + .01, zz], [.1 + rnd() * .3 * (.5 + t), .01, .025 + t * .02]));
    }
  };
  const sun = (fx, py, s, col = '#fffbe0') => { const z = zFar - 4; scene.add(mk(k.sph(40), basic(col), [fx * hw, yUp(py, z), z], [s, s, .1])); };
  const clouds = (list, col = '#ffffff') => list.forEach(([fx, py, s]) => { const z = zFar - 3; scene.add(cloud(fx * hw, yUp(py, z), z, s, col)); });
  // 바다 위 작은 모래섬 (위에서 본 납작한 타원 + 물가 거품)
  const islet = (x, py, s, col = '#f6e2b0', grass) => {
    const z = zOf(py, yW);
    scene.add(mk(k.sph(40), k.clay(lighter(col, -.08)), [x, yW - .06, z], [s * 1.04, .26 * s, s * .62]));
    scene.add(mk(k.sph(40), k.clay(col), [x, yW - .02, z - .02], [s, .3 * s, s * .58]));
    if (grass) scene.add(mk(k.sph(32), k.clay(grass), [x, yW + .02, z - .06], [s * .72, .26 * s, s * .4]));
    for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; scene.add(mk(k.sph(10), k.clay('#ffffff'), [x + Math.cos(a) * s * 1.06, yW + .01, z + Math.sin(a) * s * .66], [.14 * s, .03, .07 * s])); }
    return { z, y: yW + .26 * s * .9 };
  };
  const buoy = (x, py, s, c1 = '#FF6286') => {
    const g = new T.Group();
    for (let i = 0; i < 8; i++) g.add(mk(k.torus(1, .36, PI / 4 + .01), k.clay(i % 2 ? '#ffffff' : c1), [0, 0, 0], null, [0, 0, i * PI / 4]));
    g.position.set(x, yW + .05, zOf(py, yW)); g.rotation.x = -PI / 2 + .15; g.scale.setScalar(s); scene.add(g);
  };
  const flag = (x, y, z, col, h = 1.1) => {
    scene.add(mk(k.cyl(.035, .04, h, 12), k.clay('#fff6ea'), [x, y + h / 2, z]));
    const f = mk(k.sph(16), k.clay(col), [x + .26, y + h - .17, z], [.27, .16, .04]); f.rotation.z = -.08; scene.add(f);
    scene.add(mk(k.sph(12), k.clay('#FFC23C'), [x, y + h + .03, z], .06));
  };
  const bush = (x, y, z, s, flowers) => {
    [[0, 0, 1], [.7, -.1, .75], [-.7, -.12, .7], [.2, .35, .65]].forEach(([a, b, r]) => scene.add(mk(k.sph(20), k.clay(r > .8 ? '#4fb862' : '#5fc672'), [x + a * s, y + (.35 + b) * s, z + (rnd() - .5) * s * .3], [r * s, r * s * .8, r * s * .8])));
    if (flowers) for (let i = 0; i < 4; i++) scene.add(mk(k.sph(12), k.clay(flowers[i % flowers.length]), [x + (rnd() - .5) * s * 1.4, y + (.6 + rnd() * .3) * s, z + s * .5], [.16 * s, .14 * s, .1 * s]));
  };
  const shell = (x, y, z, s, col) => scene.add(mk(k.star(1, .45, .3), k.clay(col), [x, y + .03, z], s, [-PI / 2, 0, rnd() * PI]));

  if (id === 'home') {
    // 하늘: 해 + 구름 (제목 뒤는 비움)
    sun(.3, H * .045, .42);
    clouds([[-.46, H * .03, .42], [.12, H * .018, .3], [-.18, H * .065, .22], [.62, H * .07, .26]]);
    sparkle(160, HZ + 4, H);
    // 왼쪽 섬: 문어 + 꽃게 + 불가사리 + 야자수
    { const x = X(W * .12), I = islet(x, H * .158, 1.75, '#f6e2b0', '#8fdc7a');
      scene.add(palm(x - 1.45, I.y - .05, I.z - .45, .95, 1));
      bush(x + 1.5, I.y - .1, I.z - .4, .36, ['#FF6FA0', '#ffffff', '#FFC23C']);
      scene.add(masc('octo', { mood: 'happy', hat: 'captain' }, x - .3, I.y, I.z + .05, .98, .3));
      scene.add(masc('crab', { mood: 'happy', band: true, claws: { L: 'up', R: 'up' } }, x + .95, I.y, I.z + .3, .7, -.35));
      shell(x - 1.1, I.y, I.z + .55, .15, '#FFC23C'); }
    // 오른쪽 섬: 거북 + 물개 + 복어 + 야자수
    { const x = X(W * .88), I = islet(x, H * .158, 1.75, '#f6e2b0', '#8fdc7a');
      scene.add(palm(x + 1.45, I.y - .05, I.z - .45, 1, -1));
      scene.add(masc('turtle', { mood: 'happy', restBoot: false }, x + .45, I.y, I.z + .05, .92, -.3));
      scene.add(masc('fan', { kind: 'seal', color: '#9fb6d6', mood: 'happy' }, x - .6, I.y, I.z + .3, .95, .3));
      scene.add(masc('puffer', { mood: 'happy', restBoot: false }, x - 1.45, I.y, I.z + .1, .55, .4));
      shell(x + 1.2, I.y, I.z + .55, .14, '#FF6FA0'); }
    // 카드 사이·가장자리로 살짝 보이는 것들 (바다 위)
    buoy(X(W * .02), H * .42, .34); buoy(X(W * .985), H * .62, .32, '#4FA3FF'); buoy(X(W * .5), H * .995, .3, '#FFC23C');
    { const I = islet(X(W * .99), H * .3, .8); scene.add(palm(X(W * .99) - .1, I.y, I.z, .9, -1)); }
    { const I = islet(X(W * .008), H * .78, .9); flag(X(W * .008) + .2, I.y, I.z, '#FF6286', .9); }
    { const I = islet(X(W * .99), H * .9, .7); scene.add(masc('fan', { kind: 'star', color: '#FFC23C', mood: 'happy' }, X(W * .99) - .2, I.y, I.z + .1, .5, -.3)); }
    scene.add(masc('fan', { kind: 'fish', color: '#FF8a6b', mood: 'happy' }, X(W * .012), yW, zOf(H * .57, yW), .55, .5));
  } else if (id === 'avbg') {
    sun(-.55, H * .07, .5, '#fff6d8');
    clouds([[-.15, H * .05, .5], [.55, H * .11, .42], [-.7, H * .15, .32]], '#fffafc');
    sparkle(90, HZ + 3, H);
    buoy(-hw * .82, H * .46, .3); buoy(hw * .84, H * .74, .28, '#4FA3FF');
    { const I = islet(hw * .86, H * .32, .75); scene.add(palm(hw * .86, I.y, I.z, 1.1, -1)); }
    { const I = islet(-hw * .9, H * .62, .65); scene.add(masc('fan', { kind: 'star', color: '#FFC23C', mood: 'happy' }, -hw * .9, I.y, I.z + .1, .5, .3)); }
    { const I = islet(hw * .88, H * .93, .7); scene.add(masc('fan', { kind: 'fish', color: '#FF8a6b', mood: 'happy' }, hw * .82, I.y, I.z + .1, .5, -.3)); }
  } else if (id === 'avbgw') { // 가운데는 카드가 덮으니 비워 두고, 양옆·아래에 섬이 보이게
    sun(-.72, H * .07, .7, '#fff6d8');
    clouds([[-.4, H * .06, .7], [.2, H * .1, .6], [.62, H * .05, .55], [-.88, H * .15, .45]], '#fffafc');
    sparkle(160, HZ + 3, H);
    { const I = islet(-hw * .86, H * .3, 1.2, '#f6e2b0', '#8fdc7a'); scene.add(palm(-hw * .86, I.y, I.z - .1, 1.3, 1)); scene.add(masc('octo', { mood: 'happy', hat: 'captain' }, -hw * .8 + .5, I.y, I.z + .2, .55, .3)); }
    { const I = islet(hw * .84, H * .33, 1.1); scene.add(palm(hw * .84, I.y, I.z, 1.25, -1)); scene.add(masc('crab', { mood: 'happy', claws: { L: 'up', R: 'up' } }, hw * .84 - .6, I.y, I.z + .25, .42, -.3)); }
    { const I = islet(-hw * .9, H * .66, 1); scene.add(masc('fan', { kind: 'star', color: '#FFC23C', mood: 'happy' }, -hw * .9, I.y, I.z + .1, .6, .3)); }
    { const I = islet(hw * .9, H * .7, 1, '#f6e2b0', '#8fdc7a'); scene.add(masc('fan', { kind: 'fish', color: '#FF8a6b', mood: 'happy' }, hw * .9, I.y, I.z + .1, .6, -.3)); }
    { const I = islet(-hw * .35, H * .95, 1.1); scene.add(palm(-hw * .35, I.y, I.z - .1, 1.1, 1)); }
    { const I = islet(hw * .4, H * .97, 1); scene.add(masc('turtle', { mood: 'happy', restBoot: false }, hw * .4, I.y, I.z + .1, .55, -.2)); }
    buoy(-hw * .6, H * .5, .42); buoy(hw * .62, H * .55, .4, '#4FA3FF'); buoy(0, H * .82, .38, '#FFC23C'); buoy(-hw * .12, H * .42, .3, '#22C39C');
  } else if (id === 'avstage') {
    sun(.11, H * .1, .45);
    clouds([[-.1, H * .12, .42], [.07, H * .06, .34], [.2, H * .2, .3], [-.05, H * .26, .22], [-.36, H * .1, .4], [.42, H * .08, .38], [-.7, H * .18, .34], [.74, H * .2, .32]]);
    sparkle(90, HZ + 2, H, .9);
    // 가운데 무대 섬 (캐릭터 발밑 = 아래에서 약 20%)
    const z = zOf(H * .81, 0), R = 1.65;
    scene.add(mk(k.sph(64), k.clay('#e7c98f'), [0, -.2, z], [R * 1.05, .34, R * .5]));
    scene.add(mk(k.sph(64), k.clay('#f7e4b4'), [0, -.12, z - .03], [R, .34, R * .47]));
    for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2; scene.add(mk(k.sph(10), k.clay('#ffffff'), [Math.cos(a) * R * 1.08, yW + .01, z + Math.sin(a) * R * .54], [.16, .03, .07])); }
    shell(-1.1, .12, z + .25, .1, '#FF8a6b'); shell(1.2, .1, z + .1, .09, '#FFC23C'); shell(.95, .12, z + .45, .07, '#FF6FA0');
    // 뒤쪽 양옆 야자수 (폰 화면 가장자리에 걸쳐 보임) + 넓은 화면용 작은 섬
    scene.add(palm(X(W * .5 - H * .74), 0, z - 1.4, 1.05, 1)); bush(X(W * .5 - H * .6), -.05, z - 1.1, .2, ['#FF6FA0', '#ffffff']);
    scene.add(palm(X(W * .5 + H * .76), 0, z - 1.5, .95, -1));
    scene.add(mk(k.sph(40), k.clay('#f6e2b0'), [X(W * .5 - H * .7), -.1, z - 1.3], [.7, .24, .32]));
    scene.add(mk(k.sph(40), k.clay('#f6e2b0'), [X(W * .5 + H * .74), -.1, z - 1.4], [.65, .24, .3]));
    { const x = X(W * .5 - H * 1.45), I = islet(x, H * .7, .6, '#f6e2b0', '#8fdc7a'); scene.add(masc('fan', { kind: 'star', color: '#FFC23C', mood: 'happy' }, x, I.y, I.z + .1, .4, .3)); }
    { const x = X(W * .5 + H * 1.45), I = islet(x, H * .72, .6, '#f6e2b0', '#8fdc7a'); scene.add(masc('fan', { kind: 'fish', color: '#FF8a6b', mood: 'happy' }, x, I.y, I.z + .1, .4, -.3)); }
    buoy(X(W * .5 - H * 1.9), H * .86, .16); buoy(X(W * .5 + H * 1.9), H * .9, .15, '#4FA3FF');
    // 아주 넓은 화면(PC)에서만 보이는 먼 섬들
    { const x = X(W * .5 - H * 2.6), I = islet(x, H * .62, .7, '#f6e2b0', '#8fdc7a'); scene.add(palm(x, I.y, I.z - .1, 1, 1)); }
    { const x = X(W * .5 + H * 2.7), I = islet(x, H * .64, .72, '#f6e2b0', '#8fdc7a'); scene.add(palm(x - .1, I.y, I.z - .1, .95, -1)); scene.add(masc('crab', { mood: 'happy', claws: { L: 'up', R: 'up' } }, x + .35, I.y, I.z + .2, .32, -.3)); }
    { const x = X(W * .5 - H * 3.6), I = islet(x, H * .78, .6); scene.add(masc('octo', { mood: 'happy' }, x, I.y, I.z + .1, .36, .3)); }
    { const x = X(W * .5 + H * 3.7), I = islet(x, H * .8, .55); scene.add(masc('fan', { kind: 'jelly', color: '#c3a6ff', mood: 'happy' }, x, I.y, I.z + .1, .4, -.3)); }
    buoy(X(W * .5 - H * 3.1), H * .92, .15, '#FFC23C'); buoy(X(W * .5 + H * 3.2), H * .9, .15, '#22C39C');
  } else if (id === 'league') {
    // 종이 꽃가루 (하늘에 떠 있는 점토 조각)
    for (let i = 0; i < 46; i++) {
      const px = W * (.45 + rnd() * .55), py = H * (.06 + rnd() * .5), z = zFar - 2;
      const m = i % 3 ? mk(k.sph(10), k.clay(C5[i % 5]), [X(px), yUp(py, z), z], [.05, .025, .015], [0, 0, rnd() * PI]) : mk(k.star(1, .45, .2), k.clay(C5[i % 5]), [X(px), yUp(py, z), z], .06, [0, 0, rnd() * PI]);
      m.castShadow = false; scene.add(m);
    }
    clouds([[-.3, H * .3, .32], [.05, H * .5, .26], [-.72, H * .55, .22]], '#fff8fc');
    sparkle(40, HZ + 2, H);
    // 시상대 (2·1·3) + 마스코트 + 트로피 — 오른쪽 끝
    const cx = X(W - H * 2.1), z = zOf(H * .9, 0), bw = .62;
    [[-1, .36, '#4FA3FF', 'crab'], [0, .5, '#FF6286', 'octo'], [1, .26, '#FFC23C', 'turtle']].forEach(([i, h, col, who]) => {
      const x = cx + i * (bw + .04);
      scene.add(rbox(bw, h, .7, k.clay(col), [x, 0, z], .08));
      scene.add(mk(k.sph(16), k.clay('#ffffff'), [x, h * .55, z + .36], [.14, .14, .03]));
      const o = who === 'octo' ? { mood: 'happy', hat: 'captain' } : who === 'crab' ? { mood: 'happy', band: true, claws: { L: 'up', R: 'up' } } : { mood: 'happy', restBoot: false };
      scene.add(masc(who, o, x, h, z, who === 'octo' ? .5 : .44, -i * .25));
    });
    { const t = buildTrophy(T); t.position.set(cx + 1.55, 0, z + .1); t.scale.setScalar(.4); t.rotation.y = -.25; scene.add(t); }
    { const t = buildTrophy(T); t.position.set(cx - 1.45, 0, z + .2); t.scale.setScalar(.24); t.rotation.y = .3; scene.add(t); }
    // 모래 띠
    scene.add(mk(k.sph(48), k.clay('#f6e2b0'), [cx, -.22, z - .1], [2.6, .3, .9]));
    scene.add(palm(cx + 2.35, 0, z - .6, .95, -1));
    scene.add(palm(cx - 2.3, 0, z - .6, .8, 1));
  }

  // 먼 것은 그림자 드리우지 않게
  scene.updateMatrixWorld(true);
  const wp = new T.Vector3();
  scene.traverse((o) => { if (o.isMesh) { o.getWorldPosition(wp); if (wp.z < zFar + 1) o.castShadow = false; } });
  return {
    cam,
    light(L) {
      L.sun.color.set('#fff6ea'); L.sun.intensity = 3.3; L.sun.position.set(-4, 9, 7);
      L.hemi.color.set(th.sky[2]); L.hemi.groundColor.set('#f0d8b8'); L.hemi.intensity = 1.05;
      L.rim.color.set(id === 'league' ? '#ffd8f0' : '#ffe0ee'); L.rim.intensity = 1.5;
    },
    shadowBox: [hw + 3, 24],
    vignette: id === 'home' ? .12 : 0,   // 가장자리를 어둡게 하지 않음: CSS 색으로 이어 붙이는 그림
    blur: id === 'avbg' || id === 'avbgw' ? { y0: HZ - H * .02, y1: HZ + H * .1, px: 1.2 } : null,
  };
}
