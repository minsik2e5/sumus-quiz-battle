// 구운 무대(BAKED) + 실시간 3D 캐릭터(LIVE3D) 를 같은 원근 카메라로 맞추는 도우미 — 의자 뺏기·눈치게임·반응속도 선생님 화면
// 식은 tools/blender/stage/bake_ch_nc_rx.py 의 gamecam 과 같다: 기준 그림 1920×1080 에서 무대 바닥 가운데(원점)가 (x, y),
// 카메라는 거리 D 에서 e 도 내려다봄, 원점에서 1칸 = ppu px.  좌표 = three 와 같게 (x 오른쪽, y 위, z 앞쪽)
//   const C = BAKECAM({ e, D, ppu, x, y });
//   C.view(cx, cy, k)            원점을 화면 (cx, cy) 에, 기준 그림을 k 배로        C.pj(x, y, z) → { x, y, s }  (s = 그 자리에서 1칸 몇 px)
//   C.live()                     HK.l3begin 에 넘길 카메라 값                       C.init(cv, { light, shadow })  HK.live3d 대신 (구운 무대용)
//   C.compose(W, H, DPR, bg, [[im, x, y, w, h], ...])   배경 + 조각들을 한 장으로 합쳐 둔 캔버스 (값이 바뀔 때만 다시 합침). 조각 자리는 기준 그림 px
window.BAKECAM = (o) => {
  const e = o.e * Math.PI / 180, se = Math.sin(e), ce = Math.cos(e), f = o.D * o.ppu;
  let cx = 960, cy = 540, k = 1, key = '', cv = null;
  const C = {
    get k() { return k; }, get cx() { return cx; }, get cy() { return cy; },
    view(x, y, s) { cx = x; cy = y; k = s; return C; },
    pj(x, y, z) { const d = o.D - z * ce - y * se, s = f * k / d; return { x: cx + x * s, y: cy + (z * se - y * ce) * s, s }; },
    /** 바닥에 선 캐릭터의 화면 y → 원근 배율 (가운데 = 1, 앞은 크게 뒤는 작게) */
    sy(y) { const q = (y - cy) / k, z = q * o.D / (f * se + q * ce); return o.D / (o.D - z * ce); },
    /** 기준 그림 px → 화면 px */
    X: (bx) => cx + (bx - o.x) * k, Y: (by) => cy + (by - o.y) * k,
    live: () => ({ F: f * k, D: o.D, e, cx, cy }),
    camera(H3, w, h, P) {
      if (!P.F) return H3.orthoCam(w, h, P.u || h / 10, P.gy ?? h * 0.5, (P.e ?? o.elev ?? 26) * Math.PI / 180);   // 구운 그림이 없을 때: 예전 정사영
      const cam = new H3.T.PerspectiveCamera(2 * Math.atan(h / 2 / P.F) * 180 / Math.PI, w / h, 1, 120);
      cam.position.set(0, P.D * Math.sin(P.e), P.D * Math.cos(P.e)); cam.lookAt(0, 0, 0);
      cam.setViewOffset(w, h, w / 2 - P.cx, h / 2 - P.cy, w, h); cam.updateProjectionMatrix(); return cam;
    },
    init(under, q) { if (window.LIVE3D) LIVE3D.init(Object.assign({ under, camera: C.camera }, q)); },
    compose(W, H, DPR, bg, parts, ay = 0) {
      const kk = [W, H, DPR, cx, cy, k].map(v => Math.round(v * 100)).join();
      if (kk === key) return cv; key = kk;
      cv = cv || document.createElement('canvas'); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      const g = cv.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.imageSmoothingQuality = 'high';
      BAKED.cover(g, bg, W, H, 0.5, ay);
      for (const [im, x, y, w, h] of parts) g.drawImage(im, C.X(x), C.Y(y), w * k, h * k);
      return cv;
    },
  };
  return C;
};
