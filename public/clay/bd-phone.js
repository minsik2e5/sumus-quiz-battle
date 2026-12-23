// bd-phone.js — 학생 폰 화면 배경 (세로, 3D 점토 한 장). 폰에서는 굽지 않는다!
//   tools/bake-phone-bg.js 가 PC 에서 미리 구워 public/img/phone/<게임>.webp 로 저장 → 폰은 그 그림만 CSS 배경으로 깐다.
// 구성: 위 = 하늘·구름 / 가운데 = 잔잔한 바다 (버튼·글자가 올라가는 곳이라 비워 둠) / 아래 끝 = 모래섬 + 게임별 소품·마스코트
// P = { theme }  theme = quiz | mg | jr | bk | tw | nc | ch | rx | ld | dr
import { H3 } from './backdrop3d.js';

const C5 = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C', '#a77bff'];

// 게임별 색·소품
const THEMES = {
  // 퀴즈쇼: 폰 화면 가운데에 2D 모래 원판이 떠 있음 → 아래 모래섬 없이 탁 트인 바다
  quiz: { sky: ['#8fd3ff', '#c4ecff', '#eefaff'], sea: '#5ccfe6', sea2: '#8fe3ef', sand: null, sun: [.62, .055], cloud: '#ffffff' },
  mg: { sky: ['#86ccff', '#bfe8ff', '#eaf8ff'], sea: '#62d0e4', sea2: '#9fe8ee', sand: '#f6e2b0', sun: [.62, .055], cloud: '#ffffff' },
  jr: { sky: ['#ffa9c6', '#ffc9b6', '#fff0cc'], sea: '#8ec9e8', sea2: '#ffd9c8', sand: 'wood', sun: [0, .235], cloud: '#fff1f0' },
  bk: { sky: ['#7fc6ff', '#b8e4ff', '#e6f7ff'], sea: '#4fc3d9', sea2: '#8fdfe6', sand: 'grass', sun: [-.15, .04], cloud: '#ffffff' },
  tw: { sky: ['#8fd0ff', '#c8ecff', '#f0fbff'], sea: '#5fd0e4', sea2: '#a0eaee', sand: '#f6dfae', sun: [.62, .055], cloud: '#ffffff' },
  nc: { sky: ['#b9b0ff', '#d9d2ff', '#f6efff'], sea: '#86b9f0', sea2: '#c4dcff', sand: '#f8e2c4', sun: [-.15, .04], cloud: '#fdf6ff' },
  ch: { sky: ['#ffb6d9', '#ffd6ea', '#fff2f8'], sea: '#7fd4ea', sea2: '#c8f0f2', sand: '#f9e0c0', sun: [.62, .055], cloud: '#fff8fb' },
  rx: { sky: ['#ffc58f', '#ffdcb0', '#fff3d6'], sea: '#6cc7df', sea2: '#ffe6c0', sand: '#f6d9a8', sun: [-.15, .04], cloud: '#fff6ea' },
  ld: { sky: ['#8ad8ff', '#c2f0ff', '#effcff'], sea: '#4fc8d8', sea2: '#94e6e0', sand: '#f4e0b0', sun: [.62, .055], cloud: '#ffffff' },
  dr: { sky: ['#a8e6d6', '#d4f5e8', '#fffbe8'], sea: '#70d0dc', sea2: '#b8f0e6', sand: '#f8e4bc', sun: [.62, .055], cloud: '#ffffff' },
};

export default function (scene, W, H, P) {
  const { T, k, PI, rnd, mk, box, rbox, gradTex, basic, cloud, masc, palm, hill, orthoCam, zAt, lighter } = H3;
  const th = THEMES[P.theme] || THEMES.mg, id = P.theme;
  const u = W / 8, e = 30 * PI / 180, gy = H * .96, ce = Math.cos(e);
  const cam = orthoCam(W, H, u, gy, e);
  const hw = W / 2 / u;
  const zOf = (py, y0 = 0) => zAt(py, gy, u, e, y0);
  const yW = -.12;
  const HZ = H * .25, SH = th.sand ? H * .835 : H * 1.2;      // 수평선 · 바다/모래 경계 (화면 px)
  const zFar = zOf(HZ, yW), zSh = zOf(SH, yW), zFront = zOf(H + u * 3);
  const yUp = (py, z) => (gy - py) / u / ce + z * Math.tan(e);  // 화면 y 에 보이는, 깊이 z 의 높이 (먼 하늘 소품용)

  // ── 하늘 ──
  const hz = HZ / H;
  scene.background = gradTex([[0, th.sky[0]], [hz * .55, th.sky[1]], [hz * .97, th.sky[2]], [hz, th.sky[2]], [1, th.sky[2]]]);
  { const [fx, fy] = th.sun, z = zFar - 4, s = id === 'jr' ? 1.35 : .62;
    scene.add(mk(k.sph(40), basic(id === 'jr' ? '#fff4c8' : '#fffbe0'), [fx * hw, id === 'jr' ? yW + .1 : yUp(H * fy, z), z], [s, s, .1])); }
  [[-.6, .07, .5], [.12, .15, .62], [.82, .2, .4], [-.86, .19, .3]].forEach(([fx, fy, s]) => {
    const z = zFar - 3; scene.add(cloud(fx * hw, yUp(H * fy, z), z, s, th.cloud));
  });

  // ── 바다 ──
  const seaM = new T.MeshPhysicalMaterial({ color: th.sea, roughness: .2, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: .65 });
  const sea = mk(new T.PlaneGeometry(1, 1), seaM, [0, yW, (zFar + zFront) / 2], [hw * 2 + 40, zFront - zFar + 2, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  // 수평선 쪽 밝은 띠 (먼 바다가 하늘색으로 녹아듦)
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, th.sea2); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const m = mk(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, depthWrite: false }), [0, yW + .01, zFar + 2.4], [hw * 2 + 40, 5, 1], [-PI / 2, 0, 0]);
    m.castShadow = m.receiveShadow = false; m.renderOrder = 2; scene.add(m); }
  // 잔물결 반짝임 (멀수록 촘촘, 가운데는 아주 옅게)
  for (let i = 0; i < 70; i++) {
    const t = Math.pow(rnd(), 1.8), zz = zFar + .3 + t * (Math.min(zSh, zFront) - zFar - 1);
    scene.add(mk(k.sph(8), basic(i % 3 ? '#ffffff' : '#fff6dc'), [(rnd() - .5) * hw * 2.2, yW + .01, zz], [.1 + rnd() * .28 * (1 - t * .6), .01, .025]));
  }
  // 먼 섬
  [[-.76, 1.3, .5, '#8fd08a'], [-.55, .6, .3, '#a6da95'], [.7, 1.1, .42, '#9cd48c']].forEach(([fx, sx, sy, col]) => scene.add(hill(fx * hw, yW - .02, zFar + .25, sx, sy, .35, col)));
  scene.add(palm(-.78 * hw, yW + .3, zFar + .3, .7, 1)); scene.add(palm(.68 * hw, yW + .28, zFar + .3, .55, -1));

  // ── 바다 위 작은 것 (가장자리에만) ──
  const buoy = (x, py, s, c1 = '#FF6286') => {
    const g = new T.Group();
    for (let i = 0; i < 8; i++) g.add(mk(k.torus(1, .36, PI / 4 + .01), k.clay(i % 2 ? '#ffffff' : c1), [0, 0, 0], null, [0, 0, i * PI / 4]));
    g.position.set(x, yW + .05, zOf(py, yW)); g.rotation.x = -PI / 2 + .15; g.scale.setScalar(s); scene.add(g);
  };
  const islet = (x, py, s, col = '#f4e0b0') => {
    const z = zOf(py, yW);
    scene.add(mk(k.sph(32), k.clay(col), [x, yW - .05, z], [s, .28 * s, s * .7]));
    for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; scene.add(mk(k.sph(10), k.clay('#ffffff'), [x + Math.cos(a) * s * 1.02, yW + .01, z + Math.sin(a) * s * .72], [.16 * s, .03, .08 * s])); }
    return z;
  };
  const flag = (x, z, col, h = 1.1, y = 0) => {
    scene.add(mk(k.cyl(.035, .04, h, 12), k.clay('#fff6ea'), [x, y + h / 2, z]));
    const f = mk(k.sph(16), k.clay(col), [x + .26, y + h - .17, z], [.27, .16, .04]); f.rotation.z = -.08; scene.add(f);
    scene.add(mk(k.sph(12), k.clay('#FFC23C'), [x, y + h + .03, z], .06));
  };

  // ── 모래섬 (아래 끝) ──
  const zS = (fy) => zOf(H * fy);
  if (th.sand === 'wood') {
    // 줄넘기: 노을 부두 판자
    const n = Math.ceil(hw * 2 / 1.0) + 2, wood = ['#e0ab73', '#d49b62', '#e6b884', '#d8a46d'];
    for (let i = 0; i < n; i++) { const x = -hw - .5 + i + .5; scene.add(rbox(.94, .35, zFront - zSh + 1, H3.woodM(wood[i % 4]), [x, -.35, (zSh + zFront) / 2 + .5], .05)); }
    for (let i = 0; i < 7; i++) { const x = (i / 6 - .5) * hw * 1.9; scene.add(mk(k.cyl(.07, .08, .8, 16), k.clay('#c48a50'), [x, .4, zSh + .3])); scene.add(mk(k.sph(16), k.clay(C5[i % 5]), [x, .85, zSh + .3], .1)); }
    scene.add(mk(k.cyl(.03, .03, hw * 2, 10), k.clay('#fff3e0'), [0, .66, zSh + .3], null, [0, 0, PI / 2]));
  } else if (th.sand) {
    const grass = th.sand === 'grass';
    const top = grass ? '#8fdc7a' : th.sand, edge = grass ? '#f3dca8' : lighter(th.sand, -.1);
    // 둥근 섬 가장자리: 납작한 큰 타원 여러 개
    scene.add(mk(k.sph(64), k.clay(edge), [0, -.25, zSh + (zFront - zSh) * .6], [hw * 1.6, .3, (zFront - zSh) * .75]));
    scene.add(mk(k.sph(64), k.clay(top), [0, -.18, zSh + (zFront - zSh) * .64], [hw * 1.52, .3, (zFront - zSh) * .7]));
    // 물가 거품
    for (let i = 0; i < 46; i++) {
      const a = PI * (i / 45), ex = -Math.cos(a) * hw * 1.62, ez = zSh + (zFront - zSh) * .6 - Math.sin(a) * (zFront - zSh) * .76;
      scene.add(mk(k.sph(10), k.clay('#ffffff'), [ex, yW + .01, ez + (rnd() - .5) * .15], [.25 + rnd() * .18, .03, .1]));
    }
    if (grass) for (let i = 0; i < 28; i++) scene.add(mk(k.cone(.06, .22, 6), k.clay(i % 2 ? '#5fc672' : '#4fb862'), [(rnd() - .5) * hw * 1.9, .1, zS(.87 + rnd() * .12)]));
    else for (let i = 0; i < 4; i++) scene.add(mk(k.star(1, .45, .3), k.clay(['#FFC23C', '#FF8a6b', '#FF6FA0', '#ffffff'][i]), [(i % 2 ? 1 : -1) * hw * (.2 + i * .12), .08, zS(.92 + (i % 2) * .04)], .17, [-PI / 2, 0, rnd() * PI]));
  }
  const ground = th.sand ? 0 : yW;
  const P0 = (fx, fy) => [fx * hw, ground, zS(fy)];
  // 양쪽 모서리 야자수 (위로 크게 → 가운데는 비움)
  const palms = (h1 = 3.4, h2 = 2.2) => { [[-1, 1], [1, -1]].forEach(([sd, ln]) => { scene.add(palm(sd * (hw - .15), 0, zS(.9), h1, ln)); scene.add(palm(sd * (hw - .95), 0, zS(.86), h2, ln)); }); };
  const bush = (x, z, s, flowers) => {
    [[0, 0, 1], [.7, -.1, .75], [-.7, -.12, .7], [.2, .35, .65]].forEach(([a, b, r]) => scene.add(mk(k.sph(20), k.clay(r > .8 ? '#4fb862' : '#5fc672'), [x + a * s, (.35 + b) * s, z + (rnd() - .5) * s * .4], [r * s, r * s * .8, r * s * .8])));
    if (flowers) for (let i = 0; i < 4; i++) scene.add(mk(k.sph(12), k.clay(flowers[i % flowers.length]), [x + (rnd() - .5) * s * 1.4, (.6 + rnd() * .3) * s, z + s * .55], [.16 * s, .14 * s, .1 * s]));
  };
  const M = (kind, o, fx, fy, s, ry = 0) => { const [x, y, z] = P0(fx, fy); scene.add(masc(kind, o, x, y, z, s * 1.45, ry)); };

  switch (id) {
    case 'quiz': {
      buoy(-hw * .78, H * .62, .4); buoy(hw * .8, H * .9, .36, '#4FA3FF');
      const z1 = islet(-hw * .82, H * .36, .9); scene.add(palm(-hw * .82, yW + .2, z1, 1.4, 1));
      const z2 = islet(hw * .84, H * .44, .7); scene.add(masc('turtle', { mood: 'happy', restBoot: false }, hw * .84, yW + .1, z2, .75, -.4));
      break;
    }
    case 'mg': {
      palms();
      M('octo', { mood: 'happy', hat: 'band' }, .5, .93, 1.25, -.25);
      bush(-hw * .55, zS(.92), .75, ['#FF6FA0', '#ff9cc0', '#ffffff']); bush(hw * .05, zS(.985), .5, ['#FF6FA0', '#ffffff']);
      buoy(-hw * .8, H * .58, .32);
      break;
    }
    case 'jr': {
      // 부두 뒤 양쪽 야자수 + 응원 물고기
      [[-1, 1], [1, -1]].forEach(([sd, ln]) => scene.add(palm(sd * (hw - .2), 0, zSh + .1, 3.4, ln)));
      M('fan', { kind: 'fish', color: '#FF8a6b', mood: 'happy' }, -.55, .93, 1.1, .3);
      M('fan', { kind: 'star', color: '#FFC23C', mood: 'happy' }, .55, .93, 1.1, -.3);
      // 줄넘기 줄 (부두 위로 크게 휜 줄)
      { const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new T.Vector3((t - .5) * hw * 1.2, .35 + Math.sin(t * PI) * 1.3, zS(.95))); }
        scene.add(mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .05, 8), k.clay('#ffffff'))); }
      break;
    }
    case 'bk': {
      palms(3, 2);
      // 작은 골대 + 공 + 꽃게 골키퍼
      { const z = zS(.885), gw = 2.4, gh = 1.1, pm = k.clay('#ffffff');
        for (const sd of [-1, 1]) scene.add(mk(k.cyl(.06, .06, gh, 14), pm, [sd * gw / 2, gh / 2, z]));
        scene.add(mk(k.cyl(.06, .06, gw + .12, 14), pm, [0, gh, z], null, [0, 0, PI / 2]));
        for (let i = 1; i < 8; i++) scene.add(mk(k.cyl(.012, .012, gh, 6), k.clay('#e6f4ff'), [-gw / 2 + gw * i / 8, gh / 2, z - .3]));
        for (let i = 1; i < 4; i++) scene.add(mk(k.cyl(.012, .012, gw, 6), k.clay('#e6f4ff'), [0, gh * i / 4, z - .3], null, [0, 0, PI / 2]));
        scene.add(masc('crab', { mood: 'happy', band: true, claws: { L: 'up', R: 'up' } }, 0, 0, z + .3, .9)); }
      { const [x, , z] = P0(-.4, .975); scene.add(mk(k.sph(32), k.clay('#ffffff'), [x, .26, z], .26));
        for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; scene.add(mk(k.sph(12), k.clay('#3a2f3c'), [x + Math.cos(a) * .17, .3 + Math.sin(a) * .13, z + .14], [.07, .07, .03])); } }
      break;
    }
    case 'tw': {
      palms();
      // 빨강 문어 vs 파랑 꽃게, 사이에 밧줄
      M('octo', { mood: 'happy', hat: 'band' }, -.5, .93, 1.05, .35);
      M('crab', { mood: 'happy', band: true, claws: { L: 'up', R: 'down' } }, .52, .935, .95, -.35);
      { const z = zS(.95), pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new T.Vector3((t - .5) * hw * 1.05, .55 - Math.sin(t * PI) * .18, z)); }
        scene.add(mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .07, 10), k.clay('#f0d39a')));
        scene.add(mk(k.sph(16), k.clay('#ffd23f'), [0, .39, z], [.12, .2, .12])); }
      scene.add(mk(k.cyl(.04, .04, .02, 8), k.clay('#ffffff'), [0, .01, zS(.97)], [1, 1, 40]));
      flag(-hw * .3, zS(.88), '#FF6286', 1); flag(hw * .32, zS(.88), '#4FA3FF', 1);
      break;
    }
    case 'nc': {
      palms(3, 2);
      M('puffer', { mood: 'look', restBoot: false }, 0, .93, 1.05);
      M('fan', { kind: 'jelly', color: '#c3a6ff', mood: 'idle' }, -.48, .92, 1, .3);
      M('fan', { kind: 'fish', color: '#7fc8ff', mood: 'gasp' }, .5, .925, 1, -.3);
      // 숫자 1·2·3 조약돌
      [[-.25, .975, '#FFC23C'], [.02, .99, '#FF6FA0'], [.28, .975, '#4FA3FF']].forEach(([fx, fy, col]) => { const [x, , z] = P0(fx, fy); scene.add(mk(k.sph(24), k.clay(col), [x, .06, z], [.26, .1, .2])); });
      buoy(hw * .78, H * .6, .3, '#a77bff');
      break;
    }
    case 'ch': {
      palms(3.2, 2);
      // 알록달록 의자 4개 + 물개
      [[-.6, '#FF6286'], [-.22, '#FFC23C'], [.2, '#22C39C'], [.58, '#4FA3FF']].forEach(([fx, col], i) => {
        const [x, , z] = P0(fx, .91 + (i % 2) * .02), cm = k.clay(col);
        scene.add(rbox(.62, .1, .6, cm, [x, .42, z], .04));
        scene.add(rbox(.62, .62, .1, cm, [x, .5, z - .28], .04));
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) scene.add(mk(k.cyl(.035, .035, .42, 8), k.clay('#fff6ea'), [x + a * .25, .21, z + b * .24]));
      });
      M('fan', { kind: 'seal', color: '#9fb6d6', mood: 'happy' }, .02, .985, .95);
      // 깃발 줄 (야자수 사이)
      { const z = zS(.86), pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new T.Vector3((t - .5) * hw * 1.7, 2.6 - Math.sin(t * PI) * .7, z)); }
        const cv = new T.CatmullRomCurve3(pts); scene.add(mk(new T.TubeGeometry(cv, 60, .02, 6), k.clay('#ffffff')));
        for (let i = 1; i < 12; i++) { const p = cv.getPoint(i / 12); const t = mk(k.cone(.16, .34, 3), k.clay(C5[i % 5]), [p.x, p.y - .2, p.z], [1, 1, .3], [PI, 0, 0]); scene.add(t); } }
      break;
    }
    case 'rx': {
      palms(3.2, 2);
      // 마주 보는 두 친구 + 가운데 신호등 (빨강·초록)
      M('turtle', { mood: 'happy', restBoot: false }, -.5, .93, 1.05, .5);
      M('fan', { kind: 'star', color: '#FFC23C', mood: 'gasp' }, .5, .93, 1.05, -.5);
      { const [x, , z] = P0(0, .9); scene.add(mk(k.cyl(.05, .05, 1.2, 12), k.clay('#fff6ea'), [x, .6, z]));
        scene.add(rbox(.5, 1, .3, k.clay('#3a4256'), [x, 1.15, z], .12));
        scene.add(mk(k.sph(20), k.gloss('#ff5d73'), [x, 1.88, z + .16], [.15, .15, .06]));
        scene.add(mk(k.sph(20), k.gloss('#5cf09a'), [x, 1.5, z + .16], [.15, .15, .06])); }
      break;
    }
    case 'ld': {
      // 바다 위 작은 땅 + 팀 깃발
      [[-.75, .4, .8, '#FF6286'], [.78, .5, .7, '#4FA3FF'], [-.8, .66, .6, '#22C39C'], [.82, .74, .65, '#FFC23C']].forEach(([fx, fy, s, col]) => {
        const z = islet(fx * hw, H * fy, s, '#8fdc7a'); flag(fx * hw - .1, z, col, .9, yW + .15);
      });
      palms(3, 1.9);
      M('crab', { mood: 'happy', claws: { L: 'up', R: 'up' } }, -.45, .935, .9, .3);
      M('octo', { mood: 'happy', hat: 'captain' }, .48, .93, .95, -.3);
      flag(0, zS(.9), '#FF6286', 1.2);
      break;
    }
    case 'dr': {
      palms(3, 2);
      // 이젤 + 그림 + 물감 팔레트 + 물개 화가
      { const [x, , z] = P0(-.42, .9);
        for (const [a, b] of [[-.3, .1], [.3, .1], [0, -.25]]) { const l = mk(k.cyl(.04, .04, 1.9, 8), H3.woodM('#d49b62'), [x + a * .7, .9, z + b]); l.rotation.set(-b * .5, 0, -a * .35); scene.add(l); }
        scene.add(rbox(1.25, .95, .06, k.clay('#ffffff'), [x, 1.1, z + .14], .03));
        scene.add(mk(k.sph(16), k.clay('#FF6286'), [x - .25, 1.62, z + .19], [.18, .18, .02]));
        scene.add(mk(k.torus(.22, .04, PI), k.clay('#4FA3FF'), [x + .18, 1.42, z + .19], null, [0, 0, 0]));
        scene.add(mk(k.star(1, .45, .2), k.clay('#FFC23C'), [x + .3, 1.75, z + .19], .14)); }
      { const [x, , z] = P0(.05, .975), pm = k.clay('#f6d7a8'); scene.add(mk(k.sph(32), pm, [x, .06, z], [.5, .05, .36]));
        C5.forEach((c, i) => { const a = i / 5 * PI * 1.4 + .3; scene.add(mk(k.sph(12), k.clay(c), [x + Math.cos(a) * .3, .12, z + Math.sin(a) * .2], [.08, .05, .08])); }); }
      M('fan', { kind: 'seal', color: '#a7c0e0', mood: 'happy' }, .48, .925, 1.05, -.35);
      break;
    }
  }

  // 먼 것은 그림자 드리우지 않게
  scene.updateMatrixWorld(true);
  const wp = new T.Vector3();
  scene.traverse((o) => { if (o.isMesh) { o.getWorldPosition(wp); if (wp.z < zFar + 3) o.castShadow = false; } });
  return {
    cam,
    light(L) {
      L.sun.color.set(id === 'jr' || id === 'rx' ? '#ffe2c4' : '#fff6ea'); L.sun.intensity = 3.4; L.sun.position.set(-4, 9, 7);
      L.hemi.color.set(th.sky[2]); L.hemi.groundColor.set('#f0d8b8'); L.hemi.intensity = 1;
      L.rim.color.set(id === 'nc' ? '#d8c8ff' : '#ffe0ee'); L.rim.intensity = 1.6;
    },
    shadowBox: [hw + 3, 24],
    blur: { y0: HZ - H * .02, y1: HZ + H * .12, px: 1.4 },
  };
}
