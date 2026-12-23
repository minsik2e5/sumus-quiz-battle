// SUMUS ISLAND 선생님 화면 3D 배경 — /clay/backdrop3d.js 로 한 장 굽고 2D 캔버스에 drawImage.
// 사용: const bg = BACKDROP.get('jr', P, W, H, dpr);  bg 가 있으면 ctx.drawImage(bg, 0, 0, W, H), 없으면(아직 굽는 중·실패) 예전 2D 배경.
//   P = 장면 배치 값(px, 화면 좌표). 값이나 화면 크기가 바뀌면 0.6초 기다렸다가 다시 굽고, 그동안은 예전 그림을 늘려 쓴다.
//   주소에 ?bg=2d 를 붙이면 3D 배경을 끈다(느린 PC 용). ?bg=lite 는 후처리 없이 가볍게.
window.BACKDROP = (() => {
  const q = new URLSearchParams(location.search).get('bg');
  const off = q === '2d', hq = q !== 'lite';
  const S = new Map();   // kind → { img, key, want, timer, busy, fail }
  let modP = null;
  const load = () => (modP ||= import('/clay/backdrop3d.js').catch((e) => { console.warn('[BACKDROP]', e); return null; }));
  const keyOf = (P, w, h) => w + 'x' + h + '|' + JSON.stringify(P, (k, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v));
  function bake(kind) {
    const s = S.get(kind); if (!s || s.busy || !s.want) return;
    const job = s.want; s.want = null; s.busy = true;
    load().then(async (m) => {
      if (!m) throw new Error('module');
      const t0 = performance.now();
      const c = await m.render(kind, job.P, job.pw, job.ph, { hq });
      s.img = c; s.key = job.key; s.ms = Math.round(performance.now() - t0);
      m.release();
    }).catch((e) => { console.warn('[BACKDROP] ' + kind, e); if (!s.img) s.fail = true; })
      .finally(() => { s.busy = false; if (s.want) setTimeout(() => bake(kind), 50); });
  }
  /** 그림(캔버스) 또는 null. dpr = 화면 배율(최대 2) */
  function get(kind, P, w, h, dpr = 1) {
    if (off) return null;
    let s = S.get(kind); if (!s) S.set(kind, (s = { img: null, key: '', want: null, timer: 0, busy: false, fail: false }));
    if (s.fail) return null;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr), key = keyOf(P, pw, ph);
    s.cur = key;
    if (key !== s.key && (!s.want || s.want.key !== key)) {
      // 화면 px 기준 배치를 그림 px 로 (배율 곱하기)
      const PP = {}; for (const k in P) PP[k] = typeof P[k] === 'number' ? P[k] * dpr : P[k];
      s.want = { key, P: PP, pw, ph };
      clearTimeout(s.timer); s.timer = setTimeout(() => bake(kind), s.img ? 600 : 0);
    }
    return s.img;
  }
  /** 마지막 get 에 준 배치 그대로 구운 그림인가 (배치가 바뀌어 다시 굽는 동안은 false — 칸처럼 자리가 꼭 맞아야 하는 화면용) */
  function fresh(kind) { const s = S.get(kind); return !!(s && s.img && s.key === s.cur); }
  function ready(kind) { const s = S.get(kind); return !!(s && s.img); }
  function info(kind) { const s = S.get(kind); return s ? { ready: !!s.img, ms: s.ms, busy: s.busy, fail: s.fail } : null; }
  return { get, ready, fresh, info, off };
})();
