// 2D 색종이 (3D 무대 색종이 위에 겹쳐 쓰는 층: 리본·별·동그라미·조각). 화면 위 canvas, 파티클 없으면 rAF 정지.
const COLORS = ['#ff5d7d', '#3d9bff', '#ffb21e', '#22c27a', '#ffcf3f', '#b98cff', '#ff9ec0'];
const GOLD = ['#ffcf3f', '#ffb21e', '#fff1a8', '#ffe27a', '#ffffff'];
const MAX_PARTS = 520;   // 약한 교실 PC: 동시에 이만큼만
const KINDS = {
  mix: ['rect', 'dot', 'rect', 'dot', 'ribbon', 'star'],
  rect: ['rect', 'dot'],
  fancy: ['ribbon', 'ribbon', 'star', 'star', 'rect', 'dot'],
  gold: ['star', 'rect', 'dot', 'ribbon'],
};
const reduced = () => { try { return !!matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export function createConfetti(canvas) {
  const ctx = canvas.getContext('2d');
  let parts = [];
  let running = false;
  let w = 0, h = 0, dpr = 1;

  function resize() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  }
  resize();
  window.addEventListener('resize', resize);

  const pick = a => a[(Math.random() * a.length) | 0];
  function spawn(x, y, a, v, o) {
    const kind = pick(o.kinds), k = h / 1080;
    parts.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: (kind === 'ribbon' ? 8 + Math.random() * 6 : kind === 'star' ? 10 + Math.random() * 8 : 6 + Math.random() * 8) * k,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * (kind === 'ribbon' ? 0.16 : 0.3), flap: Math.random() * 6,
      c: pick(o.colors), life: 0, max: (o.life || 140) + Math.random() * 80, kind, drag: o.drag || .985,
    });
  }
  function push(n, fn, o) {
    if (reduced()) n = Math.ceil(n * .3);
    for (let i = 0; i < n; i++) fn(i);
    if (parts.length > MAX_PARTS) parts = parts.slice(-MAX_PARTS);
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  // 위로 터지는 한 방 (기본)
  function burst(n = 140, { x = 0.5, y = 0.35, spread = 1, kinds = 'rect', colors } = {}) {
    const o = { kinds: KINDS[kinds] || KINDS.rect, colors: colors || COLORS };
    push(n, () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1 * spread;
      spawn(x * w, y * h, a, (8 + Math.random() * 12) * (h / 1080), o);
    });
  }
  // 양쪽 아래 모서리에서 대포처럼 (시상식)
  function cannon(n = 90, { kinds = 'fancy', colors, side = 'both' } = {}) {
    const o = { kinds: KINDS[kinds] || KINDS.fancy, colors: colors || COLORS, life: 170 };
    const k = h / 1080;
    push(n, i => {
      const left = side === 'l' || (side === 'both' && i % 2 === 0);
      const a = left ? -Math.PI * (.5 - .2 - Math.random() * .2) : -Math.PI * (.5 + .2 + Math.random() * .2);
      spawn(left ? w * .02 : w * .98, h * (1.02), a, (17 + Math.random() * 11) * k, o);
    });
  }
  // 위에서 살랑살랑 내리는 비
  function rain(n = 60, { kinds = 'fancy', colors } = {}) {
    const o = { kinds: KINDS[kinds] || KINDS.fancy, colors: colors || COLORS, life: 230, drag: .992 };
    push(n, () => spawn(Math.random() * w, -20 - Math.random() * h * .15, Math.PI / 2 + (Math.random() - .5) * .8, (1.5 + Math.random() * 2.5) * (h / 1080), o));
  }

  function draw(p) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (p.max - p.life) / 30);
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    switch (p.kind) {
      case 'rect': ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); break;
      case 'ribbon': ctx.scale(1, Math.cos(p.flap)); ctx.fillRect(-p.r * 1.7, -p.r * .16, p.r * 3.4, p.r * .32); break;
      case 'star': {
        const R = p.r * .62, r = R * .45; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
        ctx.closePath(); ctx.fill(); break;
      }
      default: ctx.beginPath(); ctx.arc(0, 0, p.r / 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const g = 0.32 * (h / 1080);
    parts = parts.filter(p => p.life < p.max && p.y < h + 60);
    for (const p of parts) {
      p.life++; p.vy += g * (p.kind === 'ribbon' ? .55 : 1); p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.flap += .22;
      draw(p);
    }
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, w, h); }
  }

  // 새 문제가 시작되면 남은 색종이를 바로 치운다
  function clear() { parts = []; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }

  return { burst, cannon, rain, clear, GOLD, COLORS, get count() { return parts.length; } };
}

// 마지막 문제 긴장감: 낮은 심장 박동 (WebAudio 합성, shared/sfx.js 에 없는 소리라 빔에서 따로 만든다)
let hbCtx = null;
export function heartbeat(beats = 3, gapMs = 720) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    hbCtx ??= new AC();
    if (hbCtx.state === 'suspended') hbCtx.resume().catch(() => {});
    const c = hbCtx, out = c.createGain(); out.gain.value = 0.9; out.connect(c.destination);
    const thump = (t, f, v) => {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 260;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.16);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
    };
    const t0 = c.currentTime + 0.02;
    for (let i = 0; i < beats; i++) { const t = t0 + i * gapMs / 1000; thump(t, 78, 0.8); thump(t + 0.17, 64, 0.55); }
  } catch { /* 소리 없이 */ }
}
