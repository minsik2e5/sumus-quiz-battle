// 섬 대기실 조종기: 넓은 칸을 누르고 끌면 조이스틱, 오른쪽 버튼은 점프. 내 캐릭터는 빔 화면의 섬에서 움직인다 (계산은 빔이 한다).
// 값이 바뀔 때만 보내고(최소 110ms 간격, 마지막 값은 반드시), 누르고 있는 동안은 1초에 한 번 살아 있음을 알린다. 손을 떼면 바로 0.
const GAP = 110, KEEP = 1000, STEP = 20;   // STEP: 잘게 흔들리는 값은 묶어서 보내는 횟수를 줄인다
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPad(root, { send, buzz = () => {} }) {
  const zone = root.querySelector('.hx-stick'), base = root.querySelector('.hx-base'), knob = root.querySelector('.hx-knob'), jump = root.querySelector('.lp-jump');
  let on = false, pid = null, ox = 0, oy = 0, R = 50, x = 0, y = 0, j = 0, sx = 0, sy = 0, sj = 0, at = 0, timer = 0, keep = 0;
  const keys = new Set();

  function push(now) {
    clearTimeout(timer); timer = 0;
    if (!on || (x === sx && y === sy && j === sj)) return;
    const wait = GAP - (performance.now() - at);
    if (!now && wait > 0) { timer = setTimeout(push, wait); return; }
    out();
  }
  function out() { sx = x; sy = y; sj = j; at = performance.now(); send({ t: 'lv', x, y, j }); }
  function set(nx, ny) {
    const q = (v) => Math.round(v * 100 / STEP) * STEP;
    x = clamp(q(nx), -100, 100); y = clamp(q(ny), -100, 100);
    push(!x && !y);
    clearInterval(keep); keep = 0;
    if (x || y) keep = setInterval(() => { if (on && (x || y) && performance.now() - at > KEEP - 100) out(); }, KEEP);
  }
  function place(px, py) { base.style.left = px + 'px'; base.style.top = py + 'px'; }
  function release() {
    if (pid != null) { try { zone.releasePointerCapture(pid); } catch { /* */ } }
    pid = null; zone.classList.remove('on'); base.style.left = '50%'; base.style.top = '50%'; knob.style.transform = '';
    keys.clear(); set(0, 0);
  }
  function drag(e) {
    let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    const m = Math.min(1, d / R); if (m < .16) set(0, 0); else set(dx / R, dy / R);
  }
  zone.addEventListener('pointerdown', (e) => {
    if (!on || pid != null) return;
    e.preventDefault(); pid = e.pointerId; try { zone.setPointerCapture(pid); } catch { /* */ }
    const r = zone.getBoundingClientRect(); R = clamp(Math.min(r.width, r.height) * .3, 36, 60); zone.style.setProperty('--hxr', R + 'px');
    ox = e.clientX; oy = e.clientY; zone.classList.add('on');
    place(clamp(ox - r.left, R + 4, r.width - R - 4), clamp(oy - r.top, R + 4, r.height - R - 4)); drag(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === pid) { e.preventDefault(); drag(e); } });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, (e) => { if (e.pointerId === pid) release(); });
  document.addEventListener('touchcancel', () => { if (pid != null) release(); }, true);
  document.addEventListener('touchend', (e) => { if (pid != null && !e.touches.length) release(); }, true);
  for (const el of [zone, jump]) { el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); }
  let hop = 0;
  const doJump = () => { const t = performance.now(); if (!on || t - hop < 350) return; hop = t; j = (j + 1) & 255; push(true); buzz(); jump.classList.remove('hit'); void jump.offsetWidth; jump.classList.add('hit'); };
  jump.addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); });
  // PC·키보드로 들어온 친구
  const KEY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  const byKey = () => { let a = 0, b = 0; keys.forEach((k) => { a += KEY[k][0]; b += KEY[k][1]; }); const l = Math.hypot(a, b) || 1; set(a / l, b / l); };
  addEventListener('keydown', (e) => { if (!on || /INPUT|TEXTAREA/.test(e.target.tagName || '')) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) doJump(); } else if (KEY[e.code]) { e.preventDefault(); keys.add(e.code); byKey(); } });
  addEventListener('keyup', (e) => { if (keys.delete(e.code)) byKey(); });
  addEventListener('blur', () => { if (on) release(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && on) release(); });

  return { show(v) { v = !!v; if (v === on) return; if (!v) release(); on = v; root.hidden = !v; }, get on() { return on; } };
}
