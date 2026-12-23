// live3d.js — 실시간 3D 캐릭터 무대 불러오기 (classic 스크립트). 실제 일은 /clay/live3d-core.js
// 게임에서 쓰는 법 (선생님 화면):
//   LIVE3D.init({ kind, under: 게임캔버스, camera(H3, W, H, P) → THREE 카메라, light(L, T) })
//   매 프레임: const oc = LIVE3D.begin(W, H, DPR, 카메라값);   // 3D 켜져 있으면 위 2D 캔버스(이름표·효과용), 아니면 null
//              if (!LIVE3D.put(id, av, { x, y, s, lift, face, mood, rot })) 예전처럼 2D 로 그림
//              LIVE3D.end();
//   끄기: 주소에 ?live=0  · 강제로 켜기(휴대폰 등): ?live=1 · 느려도 안 끄기(시험): ?live=force (localStorage 'sumus-live3d' 도 됨)
(function () {
  let q = new URLSearchParams(location.search).get('live');
  try { q = q || localStorage.getItem('sumus-live3d'); } catch (e) { }   // 시험용: '0' 끄기 · 'force' 느려도 끄지 않음
  const coarse = matchMedia && matchMedia('(pointer: coarse)').matches;
  const want = q === '1' || q === 'force' || (q !== '0' && !coarse && !/[?&]bg=2d/.test(location.search));
  let core = null, pending = null, failed = false;
  const L = {
    get ready() { return !!core; },
    get on() { return !!core && core.on; },
    get api() { return core; },
    init(opts) {
      if (!want || pending || failed) return;
      pending = import('/clay/live3d-core.js').then((m) => {
        try { core = m.create(q === 'force' ? { ...opts, auto: false, fallback: false } : opts); } catch (e) { failed = true; console.warn('[LIVE3D] 시작 실패', e); }
      }).catch((e) => { failed = true; console.warn('[LIVE3D] 불러오기 실패', e); });
    },
    begin(W, H, DPR, P) { return core && core.on ? core.begin(W, H, DPR, P) : null; },
    put(id, av, o) { return core && core.on ? core.put(id, av, o) : false; },
    warm(id, av, o) { if (core && core.on) core.warm(id, av, o || {}); },
    end() { if (core && core.on) core.end(); },
    off() { core && core.off(); },
  };
  window.LIVE3D = L;
})();
