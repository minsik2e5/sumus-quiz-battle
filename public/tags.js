// SUMUS ISLAND — 이름표 비켜서기 (선생님 화면 공용). 캐릭터가 모여도 이름표끼리 겹치지 않게 위·옆으로 비켜 세움.
// 그리기만 함: 서버 위치·게임 판정은 건드리지 않음. 바탕: 캔버스 2D, 이름표 하나 = 미리 그려 둔 작은 그림 한 장(drawImage)
//   const T = TAGS.create();
//   매 프레임: T.begin({ bounds: [x0, y0, x1, y1], avoid: [[x, y, w, h], ...] });   // bounds 안에서만, avoid(글자판·구역 이름표)는 피함
//              T.add(id, { x, top, name, color, fs, alpha, r });                    // (x, top) = 머리 꼭대기, fs = 글자 크기 px, r = 머리 반너비(얼굴 가리지 않게)
//                         hx, hy = 되도록 서고 싶은 자리(머리에서 얼마나 옮길지, 없으면 바로 위). 한꺼번에 뭉쳤을 때 부채꼴로 펴는 용도
//              T.draw(ctx);
// 튀지 않게: 자리는 0.1초마다 정하되 지금 자리가 괜찮으면 그대로 두고(버티기), 바뀌면 미끄러지듯 옮김. 멀리 비켜선 이름표는 머리까지 가는 선으로 이어 줌
window.TAGS = (() => {
  const SPR = new Map();   // 이름표 그림 보관
  let fontsOk = false;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { SPR.clear(); fontsOk = true; });
  const FONT = (px) => `800 ${px}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function sprite(name, color, fs, k) {
    const key = name + '|' + color + '|' + fs + '|' + k; let s = SPR.get(key); if (s) return s;
    if (SPR.size > 500) SPR.clear();
    const cv = document.createElement('canvas'), c = cv.getContext('2d');
    const bot = /\(봇\)$/.test(name), main = bot ? name.slice(0, -3) : name, sm = Math.max(8, Math.round(fs * 0.62));
    c.font = FONT(fs); const w1 = c.measureText(main).width; c.font = FONT(sm); const w2 = bot ? c.measureText('봇').width + fs * 0.18 : 0;
    const w = Math.ceil(w1 + w2 + fs * 0.95), h = Math.ceil(fs * 1.5), lw = Math.max(1.6, fs * 0.15), pad = Math.ceil(lw + 3);
    cv.width = Math.ceil((w + pad * 2) * k); cv.height = Math.ceil((h + pad * 2) * k); c.scale(k, k); c.translate(pad, pad);
    c.fillStyle = 'rgba(40,20,50,.20)'; rr(c, 0, 2, w, h, h / 2); c.fill();
    c.fillStyle = '#fff'; rr(c, 0, 0, w, h, h / 2); c.fill(); c.strokeStyle = color; c.lineWidth = lw; c.stroke();
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = FONT(fs); c.fillStyle = '#1b2433'; const x0 = (w - w1 - w2) / 2; c.fillText(main, x0, h / 2 + fs * 0.05);
    if (bot) { c.font = FONT(sm); c.fillStyle = '#9a90a6'; c.fillText('봇', x0 + w1 + fs * 0.18, h / 2 + fs * 0.1); }
    s = { cv, w, h, pad }; SPR.set(key, s); return s;
  }
  const hit = (ax, ay, aw, ah, b, m) => ax < b[0] + b[2] + m && ax + aw + m > b[0] && ay < b[1] + b[3] + m && ay + ah + m > b[1];
  const area = (ax, ay, aw, ah, b) => Math.max(0, Math.min(ax + aw, b[0] + b[2]) - Math.max(ax, b[0])) * Math.max(0, Math.min(ay + ah, b[1] + b[3]) - Math.max(ay, b[1]));
  const DX = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.9, -1.9, 2.6, -2.6];

  function create(opt = {}) {
    const st = new Map(); let list = [], bounds = null, avoid = [], lastSolve = 0, lastT = 0;
    const SOLVE = opt.solve || 100, EASE = opt.ease || 13;
    function begin(o = {}) { list = []; bounds = o.bounds || null; avoid = o.avoid || []; }
    function add(id, o) {
      const s = sprite(o.name, o.color, Math.max(9, Math.round(o.fs)), opt.k || Math.min(2, window.devicePixelRatio || 1));
      let e = st.get(id); if (!e) { e = { ox: 0, oy: 0, dx: 0, dy: 0, tx: 0, ty: 0, at: 0, fresh: true }; st.set(id, e); }
      e.id = id; e.s = s; e.x = o.x; e.top = o.top - (o.gap == null ? s.h * 0.12 : o.gap); e.color = o.color; e.alpha = o.alpha == null ? 1 : o.alpha; e.r = o.r || s.h; e.hx = o.hx || 0; e.hy = o.hy || 0; e.seen = true;
      list.push(e);
    }
    // 자리 정하기: 앞(아래)에 있는 학생부터. 겹치지 않는 가장 가까운 자리, 다른 학생 얼굴은 되도록 안 가림
    function solve(now) {
      const Y = (e) => e.top + e.hy, order = list.slice().sort((a, b) => (Math.abs(Y(b) - Y(a)) > 6 ? Y(b) - Y(a) : a.x - b.x) || (a.id < b.id ? -1 : 1));
      const heads = list.map(e => [e.x - e.r * 0.62, e.top + e.r * 0.25, e.r * 1.24, e.r * 1.0, e]), put = [];
      const cost = (e, ox, oy) => {
        const w = e.s.w, h = e.s.h, x = e.x + e.hx + ox - w / 2, y = e.top + e.hy + oy - h;
        if (bounds && (x < bounds[0] || x + w > bounds[2] || y < bounds[1] || y + h > bounds[3])) return 1e6 + Math.abs(ox) + Math.abs(oy);
        let c = Math.abs(oy) + Math.abs(ox) * 0.85;   // 서고 싶은 자리에서 멀수록 나쁨
        for (const b of put) if (hit(x, y, w, h, b, 1.5)) c += 4000 + area(x, y, w, h, b) * 40;
        for (const b of avoid) if (hit(x, y, w, h, b, 2)) c += 3000 + area(x, y, w, h, b) * 20;
        for (const b of heads) if (b[4] !== e) { const a = area(x, y, w, h, b); if (a) c += a * 0.10; }
        return c;
      };
      for (const e of order) {
        const step = e.s.h + 2, cur = cost(e, e.tx, e.ty); let best = 1e12, bx = 0, by = 0;
        for (let k = 0; k <= 11; k++) { if (k * step > best) break; for (const d of DX) { if (k * step + Math.abs(d) * e.s.w * 0.85 > best) continue; const c = cost(e, d * e.s.w, -k * step); if (c < best) { best = c; bx = d * e.s.w; by = -k * step; } } }
        // 지금 자리가 겹치지 않으면 웬만하면 그대로 (확실히 나아질 때만, 0.6초에 한 번)
        const keep = cur < 3000 && !(cur - best > step * 0.9 && now - e.at > 600);
        if (!keep && (Math.abs(bx - e.tx) > 0.5 || Math.abs(by - e.ty) > 0.5)) { e.tx = bx; e.ty = by; e.at = now; }
        if (e.fresh) { e.dx = e.tx; e.dy = e.ty; e.fresh = false; }
        put.push([e.x + e.hx + e.tx - e.s.w / 2, e.top + e.hy + e.ty - e.s.h, e.s.w, e.s.h]);
      }
    }
    function draw(ctx) {
      const now = performance.now(), dt = Math.min(0.1, (now - (lastT || now)) / 1000); lastT = now;
      if (now - lastSolve > SOLVE || list.some(e => e.fresh)) { solve(now); lastSolve = now; }
      const k = 1 - Math.exp(-dt * EASE);
      for (const e of list) { e.dx += (e.tx - e.dx) * k; e.dy += (e.ty - e.dy) * k; e.ox = e.hx + e.dx; e.oy = e.hy + e.dy; }
      ctx.save(); ctx.lineCap = 'round';
      for (const e of list) {   // 머리까지 잇는 선 (멀리 비켜섰을 때만)
        const gap = -e.oy; if (gap < e.s.h * 0.8 && Math.abs(e.ox) < e.s.w * 0.62) continue;
        ctx.globalAlpha = e.alpha; const x1 = e.x + Math.max(-e.s.w * 0.35, Math.min(e.s.w * 0.35, -e.ox)) + e.ox, y1 = e.top + e.oy - 2, y2 = e.top + e.s.h * 0.2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(e.x, y2); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = e.color; ctx.lineWidth = 2; ctx.stroke();
      }
      for (const e of list) { const s = e.s; ctx.globalAlpha = e.alpha; ctx.drawImage(s.cv, e.x + e.ox - s.w / 2 - s.pad, e.top + e.oy - s.h - s.pad, s.w + s.pad * 2, s.h + s.pad * 2); }
      ctx.restore();
      if (st.size > list.length + 60) for (const [id, e] of st) if (!e.seen) st.delete(id);
      for (const e of st.values()) { if (!e.seen) e.fresh = true; e.seen = false; }
    }
    // 점검용: 지금 이름표 상자들
    const rects = () => list.map(e => [e.x + e.ox - e.s.w / 2, e.top + e.oy - e.s.h, e.s.w, e.s.h, e.id]);
    return { begin, add, draw, rects, widthOf: (name, fs) => sprite(name, '#888', Math.max(9, Math.round(fs)), 1).w };
  }
  /** 인원에 맞는 이름표 글자 크기 (H = 화면 높이) */
  const sizeFor = (n, H) => Math.max(11, Math.round(H * (n <= 12 ? 0.0225 : n <= 22 ? 0.0205 : n <= 32 ? 0.0185 : 0.0170)));
  return { create, sizeFor, fontsReady: () => fontsOk };
})();
