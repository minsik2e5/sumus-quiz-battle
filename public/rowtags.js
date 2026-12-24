// SUMUS ISLAND — 줄 이름표 (선생님 화면: 바나나킥·줄넘기). 몇 줄로 선 무리의 이름표를 탑처럼 쌓지 않고 "가로줄"로 붙인다. 그리기만 함
//   맨 앞줄 = 발밑 한 줄, 뒷줄들 = 머리 위로 뒤에서부터 한 줄씩 (맨 뒷줄이 가장 아래). 사람은 자기 자리 바로 위·아래, 붙어 서면 옆으로만 조금 밀림
//   const R = ROWTAGS.create();
//   매 프레임: R.draw(ctx, list, { fs, x0, x1, front, tops: [앞줄 머리 y, …, 뒷줄 머리 y], dt, k })
//     list = [{ id, name, color, x, row(0 = 맨 앞), gold, alpha, up(지금 뛰어오른 높이. 머리 위 이름 줄은 가장 높이 뛴 사람만큼 한 덩어리로 올라감 → 서로 겹치지도, 얼굴을 가리지도 않음) }],  front = 앞줄 이름표 윗변 y,  x0·x1 = 이름표가 나가면 안 되는 좌우 끝
//   R.top = 이름표 묶음의 맨 위 y (WOW 같은 글자를 그 위에 띄울 때), R.widthOf(name, fs), R.at(id) → { x, y, w, h }
window.ROWTAGS = (() => {
  const SPR = new Map(), F = (px) => `800 ${px}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => SPR.clear());
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  function sprite(name, color, fs, k, gold) {
    const key = name + '|' + color + '|' + fs + '|' + k + (gold ? 'g' : ''); let s = SPR.get(key); if (s) return s;
    if (SPR.size > 500) SPR.clear();
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), bot = /\(봇\)$/.test(name), main = bot ? name.slice(0, -3) : name, sm = Math.max(8, Math.round(fs * 0.62));
    c.font = F(fs); const w1 = c.measureText(main).width; c.font = F(sm); const w2 = bot ? c.measureText('봇').width + fs * 0.16 : 0;
    const w = Math.ceil(w1 + w2 + fs * 0.85), h = Math.ceil(fs * 1.46), lw = Math.max(1.6, fs * 0.14), pad = Math.ceil(lw + 3);
    cv.width = Math.ceil((w + pad * 2) * k); cv.height = Math.ceil((h + pad * 2) * k); c.scale(k, k); c.translate(pad, pad);
    c.fillStyle = 'rgba(40,20,50,.20)'; rr(c, 0, 2, w, h, h / 2); c.fill();
    c.fillStyle = gold ? '#FFE9A3' : '#fff'; rr(c, 0, 0, w, h, h / 2); c.fill(); c.strokeStyle = gold ? '#F0A800' : color; c.lineWidth = lw; c.stroke();
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = F(fs); c.fillStyle = '#1b2433'; const x0 = (w - w1 - w2) / 2; c.fillText(main, x0, h / 2 + fs * 0.05);
    if (bot) { c.font = F(sm); c.fillStyle = '#9a90a6'; c.fillText('봇', x0 + w1 + fs * 0.16, h / 2 + fs * 0.1); }
    s = { cv, w, h, pad }; SPR.set(key, s); return s;
  }
  // 줄 안의 순서: 지난 순서를 지키다가 이름표 반 개 넘게 앞질렀을 때만 자리를 바꿈 (엎치락뒤치락할 때 이름이 서로 지나다니지 않게)
  function order(L) {
    L.sort((a, b) => a.n - b.n || a.want - b.want);
    for (let k = 0, hit = true; hit && k < L.length; k++) { hit = false; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], lim = a.n < 1e6 && b.n < 1e6 ? Math.min(a.w, b.w) * 0.5 : 0; if (a.want - b.want > lim) { L[i - 1] = b; L[i] = a; hit = true; } } }
    L.forEach((e, i) => { e.n = i; });
  }
  // 순서를 지키며 가장 조금만 밀어 겹치지 않게 (묶음 평균)
  function pack(L, x0, x1) {
    let off = 0; const B = [];
    for (const e of L) { e.o = off + e.w / 2; off += e.w + 3; B.push([e.want - e.o, 1]); while (B.length > 1 && B[B.length - 2][0] > B[B.length - 1][0]) { const q = B.pop(), p = B[B.length - 1]; p[0] = (p[0] * p[1] + q[0] * q[1]) / (p[1] + q[1]); p[1] += q[1]; } }
    const lo = x0, hi = Math.max(x0, x1 - (off - 3)); let i = 0;
    for (const [v, n] of B) for (let j = 0; j < n; j++, i++) L[i].want = Math.min(hi, Math.max(lo, v)) + L[i].o;
  }
  function create() {
    const st = new Map(), me = { top: 0, draw, at: (id) => st.get(id), widthOf: (name, fs) => sprite(name, '#888', Math.max(9, Math.round(fs)), 1).w };
    function draw(ctx, list, o) {
      const fs = Math.max(9, Math.round(o.fs)), k = o.k || Math.min(2, window.devicePixelRatio || 1), ease = 1 - Math.exp(-Math.min(0.1, o.dt || 0.016) * 12), R = o.tops.length, U = list.reduce((m, g) => Math.max(m, g.up || 0), 0), rows = Array.from({ length: R }, () => []), seen = performance.now();
      for (const g of list) {
        const s = sprite(g.name, g.color, fs, k, g.gold); let e = st.get(g.id); if (!e) st.set(g.id, (e = { id: g.id }));
        const fresh = e.seen == null || seen - e.seen > 400 || e.row !== Math.min(R - 1, g.row); if (fresh) { e.n = 1e6; if (e.seen == null || seen - e.seen > 400) e.x = null; } e.mv = e.x == null ? 0 : g.x - e.hx; e.seen = seen; e.s = s; e.w = s.w; e.h = s.h; e.hx = g.x; e.want = g.x; e.color = g.color; e.up = g.up || 0; e.alpha = g.alpha == null ? 1 : g.alpha; e.row = Math.min(R - 1, g.row); rows[e.row].push(e);
      }
      const h = Math.ceil(fs * 1.46), gap = Math.max(2, Math.round(fs * 0.2)); let y = o.tops[R - 1] - h; me.top = o.tops[R - 1]; const line = [o.front];
      for (let r = R - 1; r >= 1; r--) { line[r] = y; if (rows[r].length) { me.top = y; y -= h + gap; } }
      rows.forEach((L, r) => {
        if (!L.length) return; order(L); pack(L, o.x0, o.x1);
        const mv = L.reduce((m, e) => m + e.mv, 0) / L.length;   // 무리가 옆으로 뛰면 이름 줄도 바로 같이 (늦게 따라오지 않게)
        for (const e of L) { e.x = e.x == null ? e.want : e.x + mv + (e.want - e.x - mv) * ease; e.y = e.y0 == null || e.r0 !== r ? line[r] : e.y0 + (line[r] - e.y0) * ease; e.y0 = e.y; e.r0 = r; }
        if (L.every((e, i) => !i || e.x > L[i - 1].x)) { for (const e of L) e.want = e.x; pack(L, o.x0, o.x1); for (const e of L) e.x = e.want; }   // 미끄러지는 중에도 안 겹치게
      });
      ctx.save(); ctx.lineCap = 'round';
      for (let r = 0; r < R; r++) for (const e of rows[r]) {   // 바로 위·아래가 아니면 머리(앞줄은 발)까지 선으로 이어 줌
        const dx = e.hx - e.x, far = Math.abs(dx) > e.w * 0.42, up = r > 0; if (!far && (!up || line[r] + h > o.tops[r] - h * 0.5)) continue;
        const x1 = e.x + Math.max(-e.w * 0.3, Math.min(e.w * 0.3, dx)), y1 = up ? e.y + h - 1 - U : e.y + 1, y2 = up ? o.tops[r] + h * 0.15 - e.up : o.front - h * 0.3;
        ctx.globalAlpha = e.alpha; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(e.hx, y2); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = e.color; ctx.lineWidth = 1.8; ctx.stroke();
      }
      for (const L of rows) for (const e of L) { const s = e.s; ctx.globalAlpha = e.alpha; ctx.drawImage(s.cv, e.x - s.w / 2 - s.pad, e.y - (e.row ? U : 0) - s.pad, s.w + s.pad * 2, s.h + s.pad * 2); }
      ctx.restore();
      if (st.size > list.length + 60) for (const [id, e] of st) if (e.seen !== seen) st.delete(id);
    }
    return me;
  }
  /** 인원에 맞는 글자 크기 (H = 화면 높이). tags.js 와 같음 */
  const sizeFor = (n, H) => Math.max(11, Math.round(H * (n <= 12 ? 0.0225 : n <= 22 ? 0.0205 : n <= 32 ? 0.0185 : 0.0170)));
  return { create, sizeFor };
})();
