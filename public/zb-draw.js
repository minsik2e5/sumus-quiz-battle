// 좀비 섬(맛보기) 그리기 도구 — 선생님 화면·학생 폰 공용. 그림은 tools/sian/zombie/plate.py → public/img/zb/
window.ZD = (() => {
  const IM = {};
  for (const n of ['plate', 'sea', 'lamp0', 'lamp1', 'boat']) { const im = new Image(); im.decoding = 'async'; im.onload = () => { IM[n] = im; }; im.src = `/img/zb/${n}.webp`; }
  const P = ZB.PLATE, RT = ZB.RATIO;
  /** 섬 바닥. (cx, cy) = 섬 가운데의 화면 자리, k = 섬 반지름 px. 그림 밖은 이어지는 바다 무늬(sea.webp) */
  let pat = null;
  function ground(ctx, cx, cy, k, W, H) {
    const w = P.w * k, h = P.h * k, x = cx - w / 2, y = cy - h / 2, im = IM.plate, z = w / 2560;
    ctx.fillStyle = '#5250c0'; ctx.fillRect(0, 0, W, H);
    if (IM.sea && (x > -99 * z || y > -99 * z || x + w < W + 99 * z || y + h < H + 99 * z)) { pat = pat || ctx.createPattern(IM.sea, 'repeat'); ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.fillStyle = pat; ctx.fillRect(-x / z, -y / z, W / z, H / z); ctx.restore(); }
    if (im) ctx.drawImage(im, x, y, w, h);
  }
  const glow = (ctx, x, y, r, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  /** 밤 그늘: 등불을 켤수록 밝아짐 */
  function night(ctx, W, H, lit) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(84,70,170,${0.62 - lit * 0.08})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  /** 등불 아래: 바닥 빛 + 켜는 자리 동그라미 + 진행 고리. ch = 캐릭터 키 px, r = 켜는 자리 반지름 px */
  function lampFloor(ctx, x, y, ch, r, v, lit, t, busy) {
    ctx.save();
    if (lit) { ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, RT); glow(ctx, 0, 0, ch * 3.1, '255,176,84', 0.46 + 0.04 * Math.sin(t * 5 + x)); ctx.restore(); return; }
    ctx.translate(x, y); ctx.scale(1, RT); ctx.lineWidth = Math.max(2, ch * 0.05);
    ctx.fillStyle = `rgba(255,226,140,${busy ? 0.26 : 0.12})`; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.setLineDash([ch * 0.16, ch * 0.12]); ctx.lineDashOffset = -t * ch * 0.25; ctx.strokeStyle = 'rgba(255,240,190,.85)'; ctx.stroke(); ctx.setLineDash([]);
    if (v > 0) { ctx.strokeStyle = '#ffc13d'; ctx.lineWidth = Math.max(4, ch * 0.13); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v); ctx.stroke(); }
    ctx.restore();
  }
  function lamp(ctx, x, y, ch, lit, t) {
    const im = IM[lit ? 'lamp1' : 'lamp0'], w = ch * 3.3; if (!im) return;
    ctx.drawImage(im, x - w * 0.42, y - w * 0.6875, w, w);
    if (lit) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + w * 0.163, y - w * 0.32, ch * (0.85 + 0.05 * Math.sin(t * 7 + y)), '255,196,110', 0.6); ctx.restore(); }
  }
  /** 배. u = 0(멀리) → 1(나루터에 도착). dir = 떠나는 쪽 */
  function boat(ctx, x, y, ch, u, t, dx, dy) {
    const im = IM.boat, w = ch * 4.4; if (!im) return; const far = (1 - u) * (1 - u) * ch * 9;
    const X = x + dx * far, Y = y + dy * far + Math.sin(t * 1.8) * ch * 0.05;
    ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.sin(t * 1.3) * 0.03); ctx.drawImage(im, -w / 2, -w * 0.8 * 0.637, w, w * 0.8); ctx.restore();
  }
  /* 2D 좀비 그림: 원래 그림에 연두를 입힘 (3D 를 못 쓰는 폰·예비용). 그림이 늦게 준비되므로 몇 번 다시 만듦 */
  const TINT = new Map();
  function tinted(av, id, pose, h, dpr) {
    const key = id + '|' + pose + '|' + Math.round(h / 8), now = performance.now(); let s = TINT.get(key);
    if (s && (s.n >= 5 || now < s.next)) return s;
    if (!s) { if (TINT.size > 160) TINT.clear(); s = { cv: document.createElement('canvas'), n: 0 }; TINT.set(key, s); }
    const w = Math.ceil(h * 1.7 * dpr), hh = Math.ceil(h * 1.5 * dpr), base = tinted.c || (tinted.c = document.createElement('canvas')); base.width = w; base.height = hh; const b = base.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0); AV.draw(b, av, h * 0.85, h * 1.36, h, { pose, still: true });
    s.cv.width = w; s.cv.height = hh; const g = s.cv.getContext('2d'); g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'color'; g.fillStyle = '#7ddc2f'; g.globalAlpha = 0.86; g.fillRect(0, 0, w, hh);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.35; g.fillStyle = '#6fd23a'; g.fillRect(0, 0, w, hh);
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(base, 0, 0);
    s.w = h * 1.7; s.h = h * 1.5; s.next = now + [300, 700, 1500, 3000, 0][s.n]; s.n++; return s;
  }
  /** 폰용 캐릭터. o = { z 좀비, turn 0~1(변하는 중), moving, face, t, dash, alpha } */
  function who(ctx, av, id, x, y, h, o, dpr) {
    const mv = o.moving ? 1 : 0, ph = o.t * (o.dash ? 22 : 12) + (AV.hash(id) % 7), hop = mv * Math.abs(Math.sin(ph)) * h * 0.07, rot = mv * Math.sin(ph) * 0.07 + (o.dash ? (o.face < 0 ? -0.3 : 0.3) : 0) + (o.z ? Math.sin(o.t * 2.3 + ph * 0.1) * 0.05 : 0);
    ctx.fillStyle = o.z ? 'rgba(80,200,40,.34)' : 'rgba(40,20,70,.26)'; ctx.beginPath(); ctx.ellipse(x, y, h * (o.z ? 0.42 : 0.33), h * (o.z ? 0.2 : 0.15), 0, 0, 7); ctx.fill();
    const pose = o.z ? 'wow' : o.dash ? 'happy' : 'idle', shake = o.turn != null ? Math.sin(o.t * 55) * h * 0.03 : 0;
    ctx.save(); if (o.alpha != null) ctx.globalAlpha *= o.alpha; ctx.translate(x + shake, y - hop); ctx.rotate(rot); ctx.scale(o.face > 0 ? -1 : 1, 1);
    if (!o.z || o.turn != null) AV.draw(ctx, av, 0, 0, h, { pose: o.turn != null ? 'sad' : pose, still: true });
    if (o.z || o.turn != null) {
      const s = tinted(av, id, o.turn != null ? 'sad' : 'wow', h, dpr), u = o.turn == null ? 1 : o.turn;   // 변신: 아래에서부터 연두가 차오름
      const y0 = s.cv.height * (1 - u); ctx.drawImage(s.cv, 0, y0, s.cv.width, s.cv.height - y0, -h * 0.85, -h * 1.36 + s.h * (1 - u), s.w, s.h * u);
    }
    ctx.restore();
  }
  const zspec = (av) => Object.assign({}, av, { color: '#93e04c', eyes: 'dizzy' });   // 3D 좀비: 몸은 연두, 눈은 빙글
  const font = (px, w = 800) => `${w} ${px}px Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
  /** 발밑 이름들. l = [{ x, y, text, kind: '' | 'me' | 'z' }]. 겹치면 한 줄씩 아래로 비켜서고, 그래도 겹치면 안 씀(내 이름은 늘 씀) */
  function names(ctx, l, fs) {
    ctx.font = font(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.34; const R = [], rank = { me: 0, z: 1 };
    for (const q of l.slice().sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2) || b.y - a.y)) {
      const w = ctx.measureText(q.text).width + fs * 0.3, h = fs * 1.05; let y = q.y, n = 0;
      while (n < 3 && R.some(r => Math.abs(r.x - q.x) < (r.w + w) / 2 && Math.abs(r.y - y) < h)) { y += h; n++; }
      if (n > 2 && q.kind !== 'me') continue; R.push({ x: q.x, y, w });
      ctx.strokeStyle = q.kind === 'z' ? 'rgba(22,66,10,.92)' : 'rgba(34,20,74,.9)'; ctx.strokeText(q.text, q.x, y); ctx.fillStyle = q.kind === 'me' ? '#ffe15a' : q.kind === 'z' ? '#c8ff8a' : '#fff'; ctx.fillText(q.text, q.x, y);
    }
  }
  /** 좀비 머리 위 표시: 원래 초록색인 친구와 헷갈리지 않게 */
  function badge(ctx, x, y, r) { ctx.fillStyle = '#25410f'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = r * 0.18; ctx.strokeStyle = '#b9ff5e'; ctx.stroke(); ctx.font = `${r * 1.25}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('🧟', x, y + r * 0.1); }
  return { IM, ground, night, lampFloor, lamp, boat, who, zspec, names, badge, glow, font };
})();
