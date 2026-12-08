// 2D 색종이 (3D 무대가 없을 때 대신 씀). 화면 위 canvas, 파티클 없으면 rAF 정지.
const COLORS = ['#ff5d7d', '#3d9bff', '#ffb21e', '#22c27a', '#ffcf3f', '#b98cff', '#ff9ec0'];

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

  function burst(n = 140, { x = 0.5, y = 0.35, spread = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1 * spread;
      const v = (8 + Math.random() * 12) * (h / 1080);
      parts.push({
        x: x * w, y: y * h, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: (6 + Math.random() * 8) * (h / 1080), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        c: COLORS[(Math.random() * COLORS.length) | 0], life: 0, max: 140 + Math.random() * 80, shape: Math.random() < 0.5,
      });
    }
    if (parts.length > 700) parts = parts.slice(-700);
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const g = 0.32 * (h / 1080);
    parts = parts.filter(p => p.life < p.max && p.y < h + 40);
    for (const p of parts) {
      p.life++; p.vy += g; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (p.max - p.life) / 30);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      if (p.shape) ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      else { ctx.beginPath(); ctx.arc(0, 0, p.r / 2.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, w, h); }
  }

  // 새 문제가 시작되면 남은 색종이를 바로 치운다
  function clear() { parts = []; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }

  return { burst, clear };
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
