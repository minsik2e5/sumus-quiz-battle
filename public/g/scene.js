// SUMUS ISLAND — PART 5~10 공용 캔버스 배경 (하늘·바다·섬·야자수·구름)
// 모양을 바꾸고 싶으면 이 파일만 고치면 됨 (게임 화면은 SCENE.* 만 부름). 외부 이미지 없음.
window.SCENE = (() => {
  const TAU = Math.PI * 2;
  function sky(ctx, W, H, horizon, t) {
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, '#5cc2ff'); g.addColorStop(0.65, '#a9e2ff'); g.addColorStop(1, '#dff5ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 2);
    // 해
    const sx = W * 0.84, sy = horizon * 0.28, sr = Math.min(W, H) * 0.06;
    const sg = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 3);
    sg.addColorStop(0, 'rgba(255,250,210,.95)'); sg.addColorStop(0.3, 'rgba(255,240,170,.45)'); sg.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
    ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
    // 구름
    const cs = [[0.12, 0.25, 1], [0.38, 0.12, 0.7], [0.62, 0.3, 0.85], [0.95, 0.5, 0.6]];
    for (const [cx, cy, k] of cs) {
      const x = ((cx * W + t * 0.012 * W * k) % (W * 1.3)) - W * 0.15, y = cy * horizon, s = Math.min(W, H) * 0.05 * k;
      cloud(ctx, x, y, s);
    }
  }
  function cloud(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU); ctx.arc(x + s * 1.1, y - s * 0.4, s * 1.2, 0, TAU); ctx.arc(x + s * 2.3, y, s * 0.95, 0, TAU);
    ctx.ellipse(x + s * 1.1, y + s * 0.35, s * 2.2, s * 0.6, 0, 0, TAU); ctx.fill();
  }
  function sea(ctx, W, H, top, t) {
    const g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#46b6e8'); g.addColorStop(0.35, '#1d8fcc'); g.addColorStop(1, '#0b5e93');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
    // 반짝이는 물결
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1.5, H * 0.0022); ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const yy = top + ((i * 0.618) % 1) * (H - top), xx = ((i * 0.377 * W + t * 0.02 * W * (0.5 + (i % 3) * 0.2)) % (W * 1.2)) - W * 0.1, w = W * (0.025 + (i % 4) * 0.008);
      const a = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.globalAlpha = 0.25 + a * 0.5;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + w / 2, yy - w * 0.18, xx + w, yy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // 위에서 비스듬히 본 모래섬 (cx, cy 중심, rx, ry 반지름) — 윗면 잔디 비율 grass(0..1)
  function island(ctx, cx, cy, rx, ry, o = {}) {
    const th = ry * 0.22;
    // 얕은 물빛
    const lg = ctx.createRadialGradient(cx, cy + th * 0.5, Math.min(rx, ry) * 0.8, cx, cy + th * 0.5, Math.max(rx, ry) * 1.25);
    lg.addColorStop(0, 'rgba(150,240,235,.75)'); lg.addColorStop(1, 'rgba(150,240,235,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(cx, cy + th * 0.6, rx * 1.25, ry * 1.3, 0, 0, TAU); ctx.fill();
    // 옆면
    ctx.fillStyle = '#d9a866'; ctx.beginPath(); ctx.ellipse(cx, cy + th, rx, ry, 0, 0, TAU); ctx.fill();
    // 모래 윗면
    const sg = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    sg.addColorStop(0, '#fff1c4'); sg.addColorStop(1, '#f4d48a');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    // 잔디
    if (o.grass !== 0) {
      const k = o.grass || 0.78;
      const gg = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
      gg.addColorStop(0, '#9be36b'); gg.addColorStop(1, '#5fbf4a');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(cx, cy - ry * 0.03, rx * k, ry * k, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = Math.max(2, ry * 0.02); ctx.beginPath(); ctx.ellipse(cx, cy - ry * 0.03, rx * k, ry * k, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    }
  }
  function palm(ctx, x, y, s, t, flip) {
    const sw = Math.sin((t || 0) * 1.3 + x) * 0.05;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.strokeStyle = '#9b6a3a'; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.25, -s * 0.6, s * 0.12 + sw * s, -s * 1.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = s * 0.03;
    for (let i = 1; i < 6; i++) { const u = i / 6; const px = s * 0.25 * 2 * u * (1 - u) + (s * 0.12 + sw * s) * u * u, py = -s * 1.15 * u; ctx.beginPath(); ctx.moveTo(px - s * 0.05, py); ctx.lineTo(px + s * 0.05, py + s * 0.02); ctx.stroke(); }
    const tx = s * 0.12 + sw * s, ty = -s * 1.15;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.62 + sw * 2;
      ctx.fillStyle = i % 2 ? '#3f9e3a' : '#58bf47';
      ctx.beginPath(); ctx.moveTo(tx, ty);
      const ex = tx + Math.cos(a) * s * 0.7, ey = ty + Math.sin(a) * s * 0.45 + s * 0.22;
      ctx.quadraticCurveTo(tx + Math.cos(a - 0.3) * s * 0.5, ty + Math.sin(a - 0.3) * s * 0.5 - s * 0.05, ex, ey);
      ctx.quadraticCurveTo(tx + Math.cos(a + 0.3) * s * 0.35, ty + Math.sin(a + 0.3) * s * 0.3, tx, ty);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4b22'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + k * s * 0.05, ty + s * 0.07, s * 0.055, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // 둥근 사각형 경로
  function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  // 캐릭터 이름표 (발 아래)
  function tag(ctx, x, y, name, color, size, me) {
    const fs = Math.max(10, size);
    ctx.font = `800 ${fs}px Pretendard, 'Malgun Gothic', sans-serif`;
    const w = ctx.measureText(name).width + fs * 0.9, h = fs * 1.45;
    ctx.fillStyle = me ? '#ffe15a' : 'rgba(255,255,255,.92)'; rr(ctx, x - w / 2, y, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = color || '#0b2a4a'; ctx.lineWidth = Math.max(1.5, fs * 0.14); ctx.stroke();
    ctx.fillStyle = '#0b2a4a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, x, y + h / 2 + fs * 0.04);
  }
  // 그림자
  // 선생님 화면은 3D 와 같은 해 방향의 부드러운 그림자(AV.shade), 휴대폰은 예전 타원
  function shadow(ctx, x, y, w, a) { if (window.AV && AV.shade && AV.shade(ctx, x, y, w, a == null ? 1 : a / 0.18)) return; ctx.fillStyle = `rgba(0,30,60,${a == null ? 0.22 : a})`; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.28, 0, 0, TAU); ctx.fill(); }
  return { sky, sea, island, palm, cloud, rr, tag, shadow };
})();
