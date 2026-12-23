// bd-ld.js — PART 9 섬 땅따먹기 선생님 화면 3D 배경 (한 장 굽기, backdrop3d.js 가 불러 씀)
// 바다 위 모래섬(지도 모양 그대로) + 빈 땅 칸(풀빛 점토 타일) + 양옆 작은 야자수 섬 + 먼 하늘 띠.
// 팀 색 칸·튼튼함 점·본진 깃발·효과는 ld-host.html 이 2D 로 위에 그린다 (칸 자리는 화면 px 와 정확히 같음).
//
// 카메라 = 실시간 3D 캐릭터(HK.live3d, elev 32)와 같은 정사영: u = H/10, 원점 = 화면 (W/2, H/2), 32° 내려다봄
//   → 타일 윗면 = 세계 y 0 = 캐릭터가 서는 바닥. 화면 점 (px, py) 의 바닥 = (wx(px), 0, zAt(py)).
// P (그림 px) = { ox, oy, cs, mw, mh, land: '0101…'(mw·mh 글자), pad, side, lobby }
//   ox, oy = 지도 왼쪽 위, cs = 한 칸, pad = 칸 여백, side = 2D 칸 옆면 두께(px)
import { H3 } from './backdrop3d.js';

export const LD_ELEV = 32;
export default function (scene, W, H, P) {
  const { T, k, PI, mk, gradTex, basic, cloud, masc, hill } = H3;
  const rnd = H3.rnd;
  const e = LD_ELEV * PI / 180, ce = Math.cos(e), se = Math.sin(e);
  const u = H / 10, gy = H / 2;
  const cam = H3.orthoCam(W, H, u, gy, e);
  const wx = (px) => (px - W / 2) / u;
  const wz = (py, y0 = 0) => H3.zAt(py, gy, u, e, y0);
  const { ox, oy, cs, mw, mh } = P;
  const land = String(P.land || '');
  const hw = W / 2 / u;

  // 높이들 (세계): 타일 두께 t (화면에서 옆면 side px), 모래 절벽 hs, 물 높이 yW
  const t = (P.side || cs * .12) / (u * ce);
  const hs = cs * .3 / (u * ce);
  const ySand = -t, yW = -t - hs * .78;

  // ── 하늘 (지도 위에 자리가 있을 때만 얇게) ──
  const HZ = oy - cs * 1.75;
  const sky = false;   // (지도 위 자리가 좁아 하늘 띠는 뺌 — 위에서 내려다본 바다만)
  const hz = sky ? HZ / H : 0;
  scene.background = sky ? gradTex([[0, '#8fd3ff'], [hz * .7, '#c4ebff'], [hz, '#eaf8ff'], [Math.min(1, hz + .002), '#7fd0ee'], [1, '#2e95cf']])
    : gradTex([[0, '#7fd0ee'], [1, '#2e95cf']]);

  // ── 바다: 먼 곳은 밝은 청록, 가까운 곳은 짙은 파랑 ──
  const zTop = sky ? wz(HZ, yW) : wz(-H * .3, yW), zBot = wz(H * 1.3, yW);
  const seaTex = gradTex([[0, '#45b8e0'], [.5, '#2a9ad4'], [1, '#1677b8']]);
  const sea = mk(k.G('ldSea', () => new T.PlaneGeometry(1, 1)), new T.MeshPhysicalMaterial({ map: seaTex, roughness: .3, clearcoat: .5, clearcoatRoughness: .25, envMapIntensity: .45 }),
    [0, yW, (zTop + zBot) / 2], [hw * 2 + 30, zBot - zTop, 1], [-PI / 2, 0, 0]);
  sea.castShadow = false; scene.add(sea);
  // 물 반짝임 (가로로 납작한 흰 점)
  const spark = basic('#eafaff');
  for (let i = 0; i < 60; i++) {
    const px = rnd() * W, py = (sky ? HZ : 0) + rnd() * (H - (sky ? HZ : 0));
    const s = .05 + rnd() * .13, m = mk(k.sph(8), spark, [wx(px), yW + .004, wz(py, yW)], [s, .004, s * .22 / se]);
    m.castShadow = m.receiveShadow = false; scene.add(m);
  }

  // ── 먼 수평선 섬 · 구름 (하늘 띠가 있을 때) ──
  if (sky) {
    const zF = zTop + .6;
    [[-.78, 2.6, .5, '#9ccf8a'], [-.6, 1.3, .3, '#b0da98'], [.66, 2.2, .45, '#a6d590'], [.86, 1.2, .28, '#b8dea0']].forEach(([fx, sx, sy, col]) => {
      const m = hill(fx * hw, yW - .1, zF, sx, sy / ce, 1, col); m.castShadow = false; scene.add(m);
    });
    scene.add(H3.palm(-.74 * hw, yW + .25, zF + .2, 1.1, 1)); scene.add(H3.palm(.7 * hw, yW + .2, zF + .2, .9, -1));
    [[-.4, .45, .5], [.32, .3, .42], [.95, .55, .35], [-.95, .3, .38]].forEach(([fx, fy, s]) => {
      const py = HZ * fy, z = zTop - 4, y = ((gy - py) / u + z * se) / ce;   // 수평선 뒤, 화면 py 높이에 떠 있는 구름
      scene.add(cloud(fx * hw, y, z, s, '#ffffff'));
    });
  }

  // ── 지도 섬 ──
  // 둥근 윗모서리 원기둥 (윗면 y=0, 바닥 y=-1, 반지름 1) — 화면에서 동그랗게 보이도록 z 로 1/sin 늘림
  const blob = k.G('ldBlob', () => {
    const pr = [[0, 0], [.72, 0], [.86, -.035], [.95, -.12], [.99, -.3], [1.01, -.6], [1.03, -1]].map(([x, y]) => new T.Vector2(x, y)).reverse();   // 아래 → 위 순서라야 겉면이 바깥을 봄
    return new T.LatheGeometry(pr, 48);
  });
  const disc = k.G('ldDisc', () => new T.CylinderGeometry(1, 1, .01, 48));
  const cells = [];
  for (let i = 0; i < mw * mh; i++) if (land[i] === '1') cells.push([ox + (i % mw) * cs + cs / 2, oy + ((i / mw) | 0) * cs + cs / 2]);
  const sandTop = k.clay('#efc77c');
  const shallow = new T.MeshPhysicalMaterial({ color: '#7fe0dc', roughness: .35, clearcoat: .4, envMapIntensity: .4 });
  const foamM = k.clay('#ffffff');
  const R = cs * .86 / u;
  for (const [px, py] of cells) {
    // 얕은 물빛 · 거품 (물 위에 아주 얇게)
    const zs = wz(py + cs * .12, yW);
    const a = mk(disc, shallow, [wx(px), yW + .003, zs], [R * 1.62, 1, R * 1.62 / se]); a.castShadow = false; scene.add(a);
    const f = mk(disc, foamM, [wx(px), yW + .008, zs], [R * 1.2, 1, R * 1.2 / se]); f.castShadow = false; scene.add(f);
    // 모래 (윗면이 화면에서 칸 가운데에 오도록 그 높이에서 z 를 잡음)
    scene.add(mk(blob, sandTop, [wx(px), ySand, wz(py, ySand)], [R, hs, R / se]));
  }

  // 빈 땅 타일: 풀빛 점토 (2D 팀 칸이 이 위를 덮는다 — 2D 칸보다 조금 작게)
  const pad = P.pad ?? cs * .06, sz = (cs - pad * 2) * .94;
  const tileGeo = k.G(`ldTile${sz.toFixed(2)}|${t.toFixed(4)}`, () => {
    const w = sz / u, d = sz / u, rc = w * .22, b = Math.min(t * .45, w * .08);
    const s = new T.Shape(), x = w / 2 - rc, y = d / 2 - rc;
    s.absarc(x, y, rc, 0, PI / 2); s.absarc(-x, y, rc, PI / 2, PI); s.absarc(-x, -y, rc, PI, PI * 1.5); s.absarc(x, -y, rc, PI * 1.5, PI * 2);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, t - b * 2), bevelEnabled: true, bevelThickness: b, bevelSize: b * .9, bevelSegments: 3, curveSegments: 6 });
    g.rotateX(-PI / 2); g.translate(0, b - t, 0); return g;   // 윗면 y=0
  });
  const grass = [k.clay('#62b83c'), k.clay('#5cb236'), k.clay('#68bd42')];
  cells.forEach(([px, py], j) => scene.add(mk(tileGeo, grass[(j * 7 + (j >> 2)) % 3], [wx(px), 0, wz(py)], [1, 1, 1 / se])));

  // ── 양옆 작은 야자수 섬 (지도·팀 판을 가리지 않는 바다 위) ──
  const isl = (px, py, rPx, palms, rocks) => {
    const r = rPx / u, top = yW + .22, z = wz(py, top);
    scene.add(masc('island', { th: .32, palms, rocks }, wx(px), top, z, r));
    const a = mk(disc, shallow, [wx(px), yW + .003, z], [r * 1.45, 1, r * 1.45]); a.castShadow = false; scene.add(a);
    scene.add(H3.foam(wx(px), yW + .01, z, r * 1.08));
  };
  const lobby = !!P.lobby;
  if (!lobby) {
    const sx = Math.min(ox * .5, ox - cs * 2.4);
    if (sx > cs * 1.8) {
      isl(sx, H * .7, cs * 1.8, [{ x: -.25, z: -.1, h: 1.25, lean: -1 }, { x: .3, z: .15, h: .8, lean: 1 }], [{ x: .5, z: -.3, s: 1.4 }]);
      isl(W - sx, H * .68, cs * 1.6, [{ x: .2, z: -.1, h: 1.3, lean: 1 }], [{ x: -.45, z: .2, s: 1.2 }, { x: -.2, z: .5, s: .8 }]);
    }
  } else {
    const rx = (ox + mw * cs + W) / 2, room = W - (ox + mw * cs);
    if (room > cs * 4) isl(rx, H * .8, Math.min(cs * 1.6, room * .3), [{ x: .1, z: -.1, h: 1.3, lean: 1 }], [{ x: -.45, z: .2, s: 1.2 }]);
  }

  return {
    cam,
    // 실시간 3D 캐릭터(host-kit live3d 기본 빛)와 같은 쪽에서 비춤: 오른쪽 위 앞
    light(L) { scene.environmentIntensity = .45; L.sun.intensity = 2.9; L.hemi.intensity = .6; L.sun.position.set(5, 9, 7); L.fill.position.set(-5, 2.5, 4); L.hemi.color.set('#f4fbff'); L.hemi.groundColor.set('#d8e8f0'); L.rim.intensity = 1.2; },
    shadowBox: [Math.max(hw, 10 / se) + 2, 22],
    blur: sky ? { y0: 0, y1: HZ + 4, px: 1.6 } : null,
  };
}
