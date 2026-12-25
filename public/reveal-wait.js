// 학생 폰 공용: 선생님 화면 시상식에서 1등이 나올 때까지(길어야 6초) 폰의 결과를 가려 둔다.
// - 한 판이 끝났을 때: 단계(phase)가 올 때마다 REVEAL.phase(지금, 앞 단계, 시상대 인원, 선생님 화면이 시작 전에 쉬는 시간 ms, 다시 그리는 함수)
//   → REVEAL.on 이면 결과를 그리지 않고 기다림. 때가 되면 다시 그리는 함수를 불러 줌. 방에서 나가면 REVEAL.cancel()
// - 리그 최종 정산: REVEAL.start(시상대 인원, 0, 보여 줄 함수) · 발표 뒤에 띄울 알림: REVEAL.after(ms, 함수)
// - 새로고침·재입장으로 끝 화면에 들어왔거나 시상대가 없으면(0명) 기다리지 않음
// - 다음 판·대기실·다른 게임으로 바뀌면 기다리던 것을 모두 버림 (예전 카드가 나중에 떠서 게임을 가리지 않게)
window.REVEAL = (() => {
  const WIN = [0, 2.1, 3.2, 3.95]; // 시상대 0~3명일 때 1등이 나오는 시각(초) = ceremony.js timeline() 의 win (한 판이 끝난 뒤에는 「그만!」 1초가 더 있음 = delay 1000)
  const ms = (podium, delay) => { const w = WIN[Math.max(0, Math.min(3, podium | 0))]; return w ? Math.min(6000, (delay || 0) + w * 1000 + 250) : 0; };
  let timer = 0, el = null, lost = false, todo = [], later = [];
  function hide() { clearTimeout(timer); timer = 0; if (el) { el.remove(); el = null; } }
  function cancel() { hide(); todo = []; later.forEach(clearTimeout); later = []; }
  function start(podium, delay, again, deep) { // deep: 뒤에 앞 게임의 결과 카드가 있으니 배경을 진하게
    const wait = ms(podium, delay); if (!wait) return again();
    hide(); todo.push(again);
    el = document.createElement('div'); el.id = 'rvWait'; if (deep) el.className = 'deep'; el.setAttribute('role', 'status');
    el.innerHTML = '<div><b>결과 발표 중!</b><p>선생님 화면을 봐 주세요</p><i></i><i></i><i></i></div>';
    document.body.appendChild(el);
    timer = setTimeout(() => { const l = todo; todo = []; hide(); l.forEach(f => f()); }, wait);
  }
  function phase(ph, prev, podium, delay, again) {
    const back = lost; lost = false;
    if (ph !== 'end') { if (ph !== prev) cancel(); return; }
    if (prev === 'end' || prev === 'none' || back || !podium) return;
    start(podium, delay, again);
  }
  function after(ms, fn) { const go = () => { later.push(setTimeout(fn, ms)); }; if (timer) todo.push(go); else go(); }
  // 연결이 끊긴 사이에 끝난 판은 이미 발표가 지났을 수 있으니 기다리지 않는다. phase() 를 안 부르는 폰(무궁화)도 다음 단계로 가면 버리게 여기서 한 번 더 듣는다
  const hook = () => { const s = window.PK && PK.socket || (typeof socket !== 'undefined' ? socket : null); if (!s) return;
    s.on('disconnect', () => { lost = true; }); s.onAny((ev, p) => { if (/(^|:)phase$/.test(ev) && p && p.phase && p.phase !== 'end' && p.phase !== seen) cancel(); if (/(^|:)phase$/.test(ev) && p) seen = p.phase; }); };
  let seen = '';
  if (document.readyState === 'complete') hook(); else addEventListener('load', hook);
  return { phase, start, after, cancel, ms, get on() { return !!timer; } };
})();
