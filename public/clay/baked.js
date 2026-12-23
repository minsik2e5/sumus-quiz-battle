// 미리 구운 고화질 배경 그림 (블렌더 Cycles → public/img/baked/<이름>.webp) — 선생님 화면 공용 불러오개
// 사용:  const im = window.BAKED && BAKED.get('bk/field');   // 준비되면 그림, 아직이거나 없으면 null
//        if (im) BAKED.cover(ctx, im, W, H); else (예전 BACKDROP / 2D 배경 그대로)
//   이름 = '<게임>/<조각>'. 처음 get 할 때 불러온다. 파일이 없으면 계속 null → 예전 배경이 그대로 나온다.
//   끄기 ?bake=0 (이 PC 에 기억) · 다시 켜기 ?bake=1 — 퀴즈쇼 섬(common.js)과 같은 스위치. ?bg=2d 일 때도 안 쓴다.
window.BAKED = (() => {
  const q = new URLSearchParams(location.search), b = q.get('bake');
  let off = b === '0' || q.get('bg') === '2d';
  try {
    if (b === '0') localStorage.setItem('sumus-bake', '0'); else if (b === '1') localStorage.removeItem('sumus-bake');
    if (localStorage.getItem('sumus-bake') === '0') off = true;
  } catch (e) { /* 저장 못 하는 브라우저 */ }
  const S = new Map();   // 이름 → { im, ok }
  function get(name) {
    if (off) return null;
    let s = S.get(name);
    if (!s) {
      S.set(name, (s = { im: new Image(), ok: false }));
      s.im.decoding = 'async';
      s.im.onload = () => { const done = () => { s.ok = true; }; s.im.decode ? s.im.decode().then(done, done) : done(); };   // 다 풀린 뒤에 써서 첫 장면이 안 끊기게
      s.im.src = '/img/baked/' + name + '.webp';
    }
    return s.ok ? s.im : null;
  }
  /** 화면에 꽉 차게 (비율 유지, 넘치는 쪽을 자름). ax·ay = 남길 쪽 0~1 (기본 가운데). 그려진 자리 { x, y, w, h, k } 를 돌려준다 */
  function cover(ctx, im, W, H, ax = 0.5, ay = 0.5) {
    const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    const r = { x: (W - w) * ax, y: (H - h) * ay, w, h, k };
    ctx.drawImage(im, r.x, r.y, w, h); return r;
  }
  return { get off() { return off; }, get, cover };
})();
