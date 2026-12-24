// live3d.js — 실시간 3D 캐릭터 무대 불러오기 (classic 스크립트). 실제 일은 /clay/live3d-core.js
// 게임에서 쓰는 법 (선생님 화면):
//   LIVE3D.init({ kind, under: 게임캔버스, camera(H3, W, H, P) → THREE 카메라, light: 'day'|'sunset'|'night' (시안과 같은 빛, looks.js) })
//   매 프레임: const oc = LIVE3D.begin(W, H, DPR, 카메라값);   // 3D 켜져 있으면 위 2D 캔버스(이름표·효과용), 아니면 null
//              if (!LIVE3D.put(id, av, { x, y, s, lift, face, mood, rot })) 예전처럼 2D 로 그림
//              LIVE3D.end();
//   끄기: 주소에 ?live=0  · 강제로 켜기(휴대폰 등): ?live=1 · 느려도 안 끄기(시험): ?live=force (localStorage 'sumus-live3d' 도 됨)
(function () {
  let q = new URLSearchParams(location.search).get('live');
  try { q = q || localStorage.getItem('sumus-live3d'); } catch (e) { }   // 시험용: '0' 끄기 · 'force' 느려도 끄지 않음
  const coarse = matchMedia && matchMedia('(pointer: coarse)').matches;
  const want = q === '1' || q === 'force' || (q !== '0' && !coarse && !/[?&]bg=2d/.test(location.search));
  let core = null, pending = null, failed = false, paused = false;
  const warmed = new Set();
  const SUN = { day: [-5, 8, 5], sunset: [-6, 5, 3.5], night: [-2.5, 8, 7] };   // looks.js 의 해 방향과 같은 값
  const FLAT = { ld: .74, mg: .49, quiz: .52, jr: .5 };   // 2D 바닥 그림자의 세로 비율 = 그 게임 카메라가 내려다보는 정도 (없으면 .4)
  const L = {
    get ready() { return !!core; },
    get on() { return !!core && core.on; },
    get api() { return core; },
    init(opts) {
      if (window.AV) AV.look = opts.light && (opts.light.look || typeof opts.light === 'string') ? opts.light.look || opts.light : 'day';   // 2D 그림 캐릭터도 같은 빛깔로 (3D 를 안 쓰는 PC 에서도)
      if (window.AV) { const l = opts.light, k = l && (l.look || l); AV.sun = SUN[k] ? { dir: l.dir || SUN[k], flat: FLAT[opts.kind], ...opts.shadow } : null; }   // 2D 바닥 그림자(AV.shade)도 같은 쪽으로
      if (!want || pending || failed) return;
      pending = import('/clay/live3d-core.js').then((m) => {
        try { core = m.create(q === 'force' ? { ...opts, auto: false, fallback: false } : opts); } catch (e) { failed = true; console.warn('[LIVE3D] 시작 실패', e); }
      }).catch((e) => { failed = true; console.warn('[LIVE3D] 불러오기 실패', e); });
    },
    // 시상식(.cer)이 화면을 덮고 있으면 이 게임의 3D 는 쉰다 (GPU 아끼기 · 화질 자동 조절이 헷갈리지 않게). 그동안은 2D 로 그림(가려져 안 보임)
    begin(W, H, DPR, P) {
      if (!core || !core.on) { if (window.AV) AV.hold = false; return null; }
      const pause = !!document.querySelector('.cer');
      if (pause !== paused) { paused = pause; core.pause(pause); }
      if (window.AV) AV.hold = !paused;   // 3D 로 그리는 동안에는 2D 손동작 장을 만들지 않음 (av.js)
      return paused ? null : core.begin(W, H, DPR, P);
    },
    put(id, av, o) {
      // 2D 그림(기본 자세)도 뒤에서 하나씩 미리 만들어 둠: 느린 PC 에서 3D 가 꺼져 2D 로 돌아갈 때 '얼굴 없는 동그라미'가 안 보이게
      if (!warmed.has(id) && window.AV && AV.isSpec(av)) { warmed.add(id); AV.warm(av, ['idle']); }
      if (window.AV) AV.hideBlob = true;   // 이 화면은 3D 를 썼음 → 2D 로 돌아가도 임시 동그라미는 안 보이게(av.js)
      return core && core.on && !paused ? core.put(id, av, o) : false;
    },
    warm(id, av, o) { if (core && core.on) core.warm(id, av, o || {}); },
    end() { if (core && core.on && !paused) core.end(); },
    off() { core && core.off(); },
  };
  window.LIVE3D = L;
})();
