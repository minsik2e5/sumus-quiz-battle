// 펫 아레나 연출 모음(그리기 전용): 속성이 보이는 공격 모양 · 스킬 세 가지(불 뿜기 · 번개 연쇄 · 독구름) · 필살기 장면(속성 여덟 가지).
//   arena-stage.js가 판마다 한 번 만든다. 규칙 · 판정은 모르고, 받은 자리 · 방향만 그린다. 그림 71 재료(mat-*)를 먼저 쓴다.
//   필살기 장면: 내 것은 경기장이 어두워지고 → 내 펫이 제자리에서 크게 자라 나와 → 다시 제자리로 돌아가며 기술이 터진다(규칙의 멈춤 1.2초 안).
//   상대 것은 펫이 제자리에서만 부풀고, 어둠 · 번쩍임 없이 작게 터진다(화면을 가리지 않는다).
const TAU = Math.PI * 2, HALF = Math.PI / 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - t) ** 3, easeIn = t => t * t * t, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
// 정해진 흩뿌림(같은 i면 늘 같은 값): 프레임마다 모양이 튀지 않게.
const hash = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const BAKE_MAX = 5e6, SLOW_ULT = 4;
export const ULT_IN = 1.2, ULT_OUT = { me: 1.35, foe: .75 };
// 필살기 장면의 글자 · 어둠 색
const LOOK = {
  flame: { ink: '#7f1d0b', dark: '20,6,2', flash: '255,196,120' }, star: { ink: '#4c2a9c', dark: '8,6,30', flash: '255,255,255' }, toxic: { ink: '#4c1d6b', dark: '14,4,24', flash: '214,255,160' },
  water: { ink: '#0b4a86', dark: '2,12,30', flash: '190,230,255' }, ice: { ink: '#155e8a', dark: '4,14,30', flash: '225,245,255' }, leaf: { ink: '#14532d', dark: '4,18,8', flash: '210,255,190' }, earth: { ink: '#5b3a17', dark: '18,10,4', flash: '255,230,190' }, wind: { ink: '#0f5f4a', dark: '4,18,16', flash: '220,255,245' }
};
export function createFx(K) {
  const { mat, tint, view, pets, size } = K;
  // 필살기 장면은 화면을 가장 많이 칠한다. '중간' 이하 단계는 장면의 조각 수를 '낮음'과 같게 하고,
  // '높음'이어도 장면 도중 늦은 프레임이 SLOW_ULT개 쌓이면(느린 폰의 첫 판) 그 판은 구운 그림 · 적은 조각으로 바꾼다. 좋은 폰은 그대로.
  let easy = false, late = 0, U = null;
  const low = () => K.low() || (easy && !!U), lite = () => K.lite() || (!!U && low());
  const pace = ms => { if (U && !easy && ms > 26 && ms < 400 && ++late >= SLOW_ULT) easy = true; if (!U) late = 0; };
  let ctx = K.ctx, baking = false;
  /* ---------- 굽기(렉 방지): 품질이 '높음'보다 낮을 때 ---------- */
  // 늘리고 돌려 그리는 일이 느린 폰에서 가장 무겁다. 같은 모양(크기 · 각도 · 움직임 칸을 조금씩 끊어 묶음)은 화면 크기로 한 번만 구워 두고 그대로 찍는다.
  //   '높음'(좋은 폰)은 예전처럼 매번 그린다(끊김 없는 움직임). BAKE_MAX: 구워 둔 그림의 칸 수 상한 — 넘으면 오래 안 쓴 것부터 버린다.
  const bakes = new Map(); let bakePx = 0;
  const qz = (v, st = .09) => v > 0 ? Math.exp(Math.round(Math.log(v) / st) * st) : 0;
  // draw(a, g): (x, y)를 원점으로 그린다. w · h는 원점이 가운데인 칸.
  function bake(key, x, y, w, h, a, draw, op = 'source-over') {
    if (!(a > .003)) return;
    const m = low() && !baking ? ctx.getTransform() : null;
    if (!m || Math.abs(m.b) + Math.abs(m.c) > 1e-4 || m.a <= 0 || Math.abs(m.d - m.a) > 1e-3) { ctx.save(); ctx.translate(x, y); if (op !== 'source-over') ctx.globalCompositeOperation = op; draw(Math.min(1, a), ctx); ctx.restore(); return; }
    const k = qz(m.a, lite() ? .07 : .045), id = `${key}|${k.toFixed(3)}`; let c = bakes.get(id);
    if (c) { bakes.delete(id); bakes.set(id, c); }
    else {
      c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.max(1, Math.ceil(h * k));
      const g = c.getContext('2d'), old = ctx; g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
      ctx = g; baking = true; try { draw(1, g); } finally { ctx = old; baking = false; }
      bakes.set(id, c); bakePx += c.width * c.height;
      if (bakePx > BAKE_MAX) for (const [o, d] of bakes) { if (bakePx < BAKE_MAX * .75) break; bakes.delete(o); bakePx -= d.width * d.height; }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = op;
    ctx.drawImage(c, Math.round(m.a * x + m.e - c.width / 2), Math.round(m.d * y + m.f - c.height / 2));
    ctx.globalCompositeOperation = 'source-over'; ctx.setTransform(m);
  }
  const flush = () => { bakes.clear(); bakePx = 0; };
  const FULL = { x: 0, y: 0, w: 1, h: 1 };
  const many = n => Math.max(1, Math.round(n * K.mult()));
  const img = (k, x, y, w, h = w, rot = 0, a = 1) => {
    const im = mat[k]; if (!im || !(a > 0) || !(w > 0)) return;
    if (low() && !baking) {
      const B = im.nb || FULL, W2 = qz(w), H2 = w === h ? W2 : qz(h), n = rot ? ((Math.round(rot / TAU * 24) % 24) + 24) % 24 : 0, g = n / 24 * TAU, dx = (B.x + B.w / 2 - .5) * W2, dy = (B.y + B.h / 2 - .5) * H2, c = Math.cos(g), s = Math.sin(g), bw = B.w * W2, bh = B.h * H2;
      bake(`i|${k}|${W2 | 0}|${H2 | 0}|${n}`, x + dx * c - dy * s, y + dx * s + dy * c, Math.abs(bw * c) + Math.abs(bh * s) + 2, Math.abs(bw * s) + Math.abs(bh * c) + 2, a, (al, q) => { q.globalAlpha = al; if (n) q.rotate(g); q.drawImage(im, B.x * im.width, B.y * im.height, B.w * im.width, B.h * im.height, -bw / 2, -bh / 2, bw, bh); });
      return;
    }
    ctx.globalAlpha = clamp(a, 0, 1); if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); } else ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
  };
  // 큰 그림(fx-*): 가운데 (x, y) · 가로 w. 없으면 그리지 않고 false.
  const pic = (name, x, y, w, rot = 0, a = 1, sy = 1) => { const im = K.artReady(name); if (!im) return false; const h = w * im.height / im.width * sy; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); return true; };
  const add = on => { ctx.globalCompositeOperation = on ? 'lighter' : 'source-over'; };
  const glow = (x, y, r, rgb, a) => { ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(tint('halo', rgb), x - r, y - r, r * 2, r * 2); };
  // 불꽃 한 송이: 밑동(x, y)에서 위로 h만큼. 좌우로 뒤집히며 일렁인다.
  const flame = (x, y, w, h, t, i, a = 1, rot = 0) => {
    if (low() && !baking && !rot) {
      const L = lite(), st = L ? .22 : .14, P = L ? 4 : 6, W2 = qz(w, st), H2 = qz(h, st), n = Math.floor((((t * 2.2 + i * .382) % 1) + 1) % 1 * P), odd = i & 1, B = mat.flame.nb || FULL;
      bake(`f|${W2 | 0}|${H2 | 0}|${n}|${odd}`, x, y - H2 * (.96 - B.y - B.h / 2), B.w * W2 * 1.24 + 4, B.h * H2 * 1.16, a, (al, q) => { const f = Math.sin(n / P * TAU), u = Math.sin(n / P * TAU + 2); q.globalAlpha = al; q.translate(0, H2 * (.96 - B.y - B.h / 2)); q.rotate(u * .07); q.scale((odd ? -1 : 1) * (1 + f * .1), 1 + u * .1); q.drawImage(mat.flame, -W2 / 2, -H2 * .96, W2, H2); });
      return;
    }
    const f = Math.sin(t * 17 + i * 2.4), g = Math.sin(t * 11 + i * 5.1);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot + g * .07); ctx.scale((Math.floor(t * 9 + i) % 2 ? -1 : 1) * (1 + f * .1), 1 + g * .12);
    ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(mat.flame, -w / 2, -h * .96, w, h); ctx.restore();
  };

  /* ---------- 번개 줄기: 꺾인 길 + 곁가지 ---------- */
  // 큰 꺾임 몇 번 + 그 사이 잔떨림(자연 번개처럼 굵기 · 간격이 고르지 않게).
  function crooked(x0, y0, x1, y1, jag, depth, out) {
    if (!depth) { out.push([x1, y1]); return; }
    const u = rr(.36, .64), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, o = (rnd() < .5 ? -1 : 1) * jag * rr(.45, 1), mx = x0 + dx * u - dy / L * o, my = y0 + dy * u + dx / L * o;
    crooked(x0, y0, mx, my, jag * .52, depth - 1, out); crooked(mx, my, x1, y1, jag * .52, depth - 1, out);
  }
  function boltPath(x0, y0, x1, y1, jag, n = 11, branch = 2) {
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, main = [[x0, y0]], ang = Math.atan2(y1 - y0, x1 - x0); crooked(x0, y0, x1, y1, jag, n > 8 ? 4 : n > 4 ? 3 : 2, main);
    const paths = [main];
    for (let b = 0; b < branch; b++) { const at = main[1 + Math.floor(rnd() * (main.length - 3))], a = ang + (rnd() < .5 ? -1 : 1) * rr(.35, .95), l = L * rr(.12, .3), p = [at]; crooked(at[0], at[1], at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l, jag * .4, 3, p); paths.push(p); }
    return paths;
  }
  function boltDraw(paths, w, a = 1, violet = '124,58,237') {
    ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; ctx.miterLimit = 3;
    const line = (k, color, al) => { ctx.strokeStyle = color; ctx.globalAlpha = clamp(al * a, 0, 1); paths.forEach((p, i) => { ctx.lineWidth = w * k * (i ? .45 : 1); ctx.beginPath(); p.forEach(([x, y], j) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }); };
    if (!lite()) line(4.2, `rgb(${violet})`, .22);
    line(1.9, `rgb(${violet})`, .8); line(1.05, '#ffe14d', 1); line(.5, '#ffffff', 1);
  }

  /* ---------- 날아가는 공격: 속성마다 다른 모양 ---------- */
  // d: 맞는 원의 지름(px, 그대로) · ang: 날아가는 쪽
  function shot(s, x, y, d, ang, tt) {
    const el = s.el, big = s.kind === 'skill', foe = s.from === 'foe' || s.enemy;
    if (el === 'flame' && rnd() < .4 * K.mult()) K.glowAt(x - Math.cos(ang) * d, y - 18 - Math.sin(ang) * d, rr(-20, 20), rr(-46, -14), rr(.3, .6), rr(7, 13), 'flame');
    if (!low()) return void shotDraw(el, big, foe, x, y, d, ang, tt, s.x);
    const N = lite() ? 16 : 32, n = ((Math.round(ang / TAU * N) % N) + N) % N, g = n / N * TAU, c = Math.cos(g), v = Math.sin(g), D = qz(d), fr = lite() ? Math.floor(tt * 10) % 2 * 2 : Math.floor(tt * 16) % 4, ox = -c * D * 1.05, oy = -v * D * 1.05 - 8;
    bake(`s|${el}|${+big}|${+!!foe}|${D | 0}|${n}|${fr}`, x + ox, y + oy, D * (1.9 + 2.7 * Math.abs(c)), D * (1.9 + 2.7 * Math.abs(v)) + 20, 1, () => shotDraw(el, big, foe, -ox, -oy, D, g, fr / 16, 0));
  }
  function shotDraw(el, big, foe, x, y, d, ang, tt, sx) {
    // 바닥 그림자: 누구 것인지 색으로(상대 것은 빨강 고리)
    ctx.save(); ctx.translate(x, y + 6); ctx.scale(1, .42);
    ctx.globalAlpha = .3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, d * .42, 0, TAU); ctx.fill();
    if (foe) { ctx.globalAlpha = .9; ctx.lineWidth = 3; ctx.strokeStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(0, 0, d * .5, 0, TAU); ctx.stroke(); }
    ctx.restore();
    y -= 18; ctx.save(); ctx.translate(x, y); // 펫 몸 높이로 떠서 난다(판정은 바닥 자리 그대로)
    if (el === 'flame') {
      ctx.rotate(ang);
      const fl = 1 + .12 * Math.sin(tt * 40);
      img('streak', -d * 1.05, 0, d * 3.5, d * 1.35 * fl);
      ctx.save(); ctx.translate(d * .42, 0); ctx.rotate(-HALF);
      for (let i = 0; i < (lite() ? 1 : 3); i++) flame((i - 1) * d * .2 * (lite() ? 0 : 1), d * .1, d * .95, d * (i === 1 ? 2.1 : 1.45), tt * 1.6, i * 3, .95);
      ctx.restore();
      if (!lite()) { add(true); glow(d * .12, 0, d * .5, '255,214,120', .95); add(false); }
    } else if (el === 'toxic') {
      const w = 1 + .14 * Math.sin(tt * 19 + sx), n = lite() ? 1 : 3;
      for (let i = n; i >= 1; i--) { const u = i * .62 + .15 * Math.sin(tt * 9 + i), o = Math.sin(tt * 13 + i * 2) * d * .2; img('bubble', -Math.cos(ang) * d * u - Math.sin(ang) * o, -Math.sin(ang) * d * u + Math.cos(ang) * o, d * (.62 - i * .13), undefined, 0, .92 - i * .16); }
      ctx.save(); ctx.rotate(ang); ctx.scale(w, 2 - w); img('bubble', 0, 0, d * (big ? 1.5 : 1.35)); ctx.restore();
    } else if (el === 'star') {
      ctx.rotate(ang);
      const q = Math.floor(tt * 26); if (s0.q !== q) { s0.q = q; s0.p = [boltPath(-d * 2.1, rr(-2, 2), d * .3, 0, d * .42, 7, 2), boltPath(-d * 1.5, rr(-4, 4), d * .3, 0, d * .5, 6, 1)]; }
      boltDraw(s0.p[0], Math.max(2.4, d * .1)); boltDraw(s0.p[1], Math.max(1.4, d * .05), .8);
      img('star', d * .2, 0, d * 1.7, undefined, tt * 5); if (!lite()) { add(true); glow(d * .2, 0, d * .45, '255,244,170', .9); add(false); }
    } else if (el === 'water') {
      ctx.rotate(ang); for (let i = lite() ? 1 : 3; i >= 1; i--) img('drop', -d * .6 * i, Math.sin(tt * 14 + i * 2) * d * .16, d * (.72 - i * .13), undefined, -HALF, .9 - i * .15);
      ctx.scale(1.15 + .1 * Math.sin(tt * 20), 1); img('drop', 0, 0, d * 1.35, undefined, -HALF);
    } else if (el === 'ice') { ctx.rotate(ang); img('streak', -d * .9, 0, 0); img('shard', -d * .75, d * .2, d * .7, undefined, Math.PI / 4, .5); img('shard', 0, 0, d * 1.6, undefined, Math.PI / 4); }
    else if (el === 'leaf') { for (let i = 2; i >= 0; i--) img(i ? 'petal' : 'leaf', -Math.cos(ang) * d * .6 * i, -Math.sin(ang) * d * .6 * i, d * (i ? .7 : 1.35), undefined, tt * (9 + i * 3) + i, i ? .8 : 1); }
    else if (el === 'wind') { img('swirl', 0, 0, d * 1.9, undefined, tt * 16); img('swirl', 0, 0, d * 1.1, undefined, -tt * 22, .8); }
    else { img('clod', 0, 0, d * 1.3, undefined, tt * 10); }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  const s0 = { q: -1, p: null };

  /* ---------- 맞는 순간(기본 공격이 닿은 자리) ---------- */
  const HIT_T = { flame: .42, toxic: .4, star: .26, water: .3 };
  function hit(at, el) {
    const dur = HIT_T[el]; if (!dur) return false; let D = null;
    if (el === 'toxic') K.addSmoke(at.x, at.y, 2, 3, 10, 6);
    K.addFx(dur, (t, q) => {
      if (!low()) { ctx.save(); ctx.translate(at.x, at.y); (D ||= hitDraw(el))(t, q); ctx.restore(); return; }
      const n = Math.min(6, Math.floor(q * 7)), u = (n + .5) / 7; bake(`h|${el}|${n}`, at.x, at.y - 6, 124, 124, 1, () => { ctx.translate(0, 6); hitDraw(el)(u * dur, u); });
    });
    return true;
  }
  function hitDraw(el) {
    const x = 0, y = 0;
    if (el === 'flame') return (t, q) => { const n = lite() ? 3 : 6; img('burst', x, y, 34 + 70 * easeOut(q), undefined, q, 1 - q); for (let i = 0; i < n; i++) { const a = i / n * TAU + .4, r = 26 * easeOut(q); flame(x + Math.cos(a) * r, y + Math.sin(a) * r * .7 + 8, 20 * (1 - q * .5), 34 * (1 - q * .6), t, i, 1 - q * q); } };
    if (el === 'toxic') return (t, q) => { for (let i = 0; i < (lite() ? 4 : 8); i++) { const a = i / 8 * TAU + hash(i), r = (16 + 30 * hash(i + 9)) * easeOut(q); img('bubble', x + Math.cos(a) * r, y + Math.sin(a) * r * .7 - 30 * q + 46 * q * q, (8 + 10 * hash(i + 3)) * (1 - q * .5), undefined, 0, 1 - q * q); } };
    if (el === 'star') { const p = Array.from({ length: lite() ? 3 : 5 }, (_, i) => { const a = i / 5 * TAU + rr(-.3, .3), r = rr(26, 44); return boltPath(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * .8, 7, 4, 0); }); return (t, q) => { p.forEach(b => boltDraw(b, 2.6, 1 - q)); img('star', x, y, 74 * (1 - q * .4), undefined, .4, 1 - q); }; }
    return (t, q) => { const w = 26 + 34 * easeOut(q); img('splash', x, y + 6, w, w * .8, 0, 1 - q); };
  }

  /* ---------- 스킬: 불 뿜기 — 입에서 뿜는 불길이 앞으로 흐른다 ---------- */
  function breath(x, y, len, ang, tt, grow) {
    if (rnd() < .5 * K.mult()) { const r = rr(.5, 1) * len * grow, a = ang + rr(-.4, .4); K.glowAt(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(a) * 40, -40 + Math.sin(a) * 40, rr(.4, .8), rr(8, 15), 'flame'); }
    if (!low()) return void breathDraw(x, y, len, ang, tt, grow);
    // 불길은 0.476초마다 되풀이된다: 여덟 칸으로 구워 돌린다
    const n = ((Math.round(ang / TAU * 48) % 48) + 48) % 48, g = n / 48 * TAU, gr = Math.max(.25, Math.round(grow * 4) / 4), fr = Math.floor(tt * 2.1 * 8) % 8, c = Math.cos(g), v = Math.sin(g), L = len * gr, ox = c * L * .52, oy = v * L * .52;
    bake(`b|${n}|${gr}|${len | 0}|${fr}`, x + ox, y + oy, L * (1.1 * Math.abs(c) + 1.05 * Math.abs(v)) + 90, L * (1.1 * Math.abs(v) + 1.05 * Math.abs(c)) + 90, 1, () => breathDraw(-ox, -oy, len, g, fr / 8 / 2.1, gr));
  }
  function breathDraw(x, y, len, ang, tt, grow) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const n = lite() ? 14 : 34, L = len * grow, up = ang > -HALF && ang < HALF ? 1 : -1;
    ctx.save(); ctx.scale(1, .8); add(true); glow(L * .55, 0, L * .62, '255,120,30', lite() ? 0 : .35); add(false); ctx.restore();
    // 멀리 있는 불꽃부터(가까운 것이 위로)
    for (let k = n - 1; k >= 0; k--) {
      const ph = (tt * 2.1 + hash(k)) % 1, u = ph, r = u * L, side = (hash(k + 40) - .5) * 2, o = side * r * .46 + Math.sin(tt * 10 + k) * 3;
      const sz = lerp(14, 58, u) * (.8 + .5 * hash(k + 7)), a = u < .1 ? u / .1 : u > .72 ? 1 - (u - .72) / .28 : 1;
      ctx.save(); ctx.translate(r, o); ctx.rotate(HALF + side * .35 * up); flame(0, sz * .4, sz * .9, sz * 1.5, tt + k, k, a); ctx.restore();
    }
    add(true); glow(10, 0, 26, '255,226,150', .9); add(false);
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /* ---------- 스킬: 번개 연쇄 — 프레임마다 다시 꺾이는 줄기 ---------- */
  function chain(from, len, thick, ang) {
    const ex = from.x + Math.cos(ang) * len, ey = from.y + Math.sin(ang) * len; let q0 = -1, P = null;
    const arcs = () => Array.from({ length: lite() ? 2 : 5 }, () => { const a = rnd() * TAU, r = rr(24, 52); return boltPath(ex, ey, ex + Math.cos(a) * r, ey + Math.sin(a) * r * .75, 8, 4, 0); });
    K.addFx(.42, (t, q) => {
      const step = Math.floor(t / .045); if (step !== q0) { q0 = step; P = [boltPath(from.x, from.y, ex, ey, thick * .85, 12, lite() ? 1 : 4), boltPath(from.x, from.y, ex, ey, thick * 1.25, 9, 1), arcs()]; }
      const a = q < .6 ? 1 : 1 - (q - .6) / .4;
      boltDraw(P[1], thick * .07, a * .8); boltDraw(P[0], thick * .15, a); P[2].forEach(b => boltDraw(b, 2.6, a));
      img('star', from.x, from.y, 60, undefined, t * 6, a * .9); img('star', ex, ey, 110 * (1 - q * .3), undefined, -t * 4, a);
    });
  }

  /* ---------- 스킬: 독구름 — 웅덩이 · 뭉게뭉게 · 터지는 방울 ---------- */
  function puddle(R, a) {
    ctx.save(); ctx.scale(1, .56);
    const gr = ctx.createRadialGradient(-R * .1, -R * .15, R * .1, 0, 0, R); gr.addColorStop(0, '#a3e635'); gr.addColorStop(.38, '#65a30d'); gr.addColorStop(.62, '#7e22ce'); gr.addColorStop(1, '#4c1277');
    ctx.globalAlpha = .7 * a; ctx.fillStyle = gr; ctx.beginPath();
    for (let i = 0; i <= 72; i++) { const g = i / 72 * TAU, r = R * (.88 + .07 * Math.sin(g * 5 + 1) + .05 * Math.sin(g * 9)); ctx.lineTo(Math.cos(g) * r, Math.sin(g) * r); } ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .55 * a; ctx.lineWidth = 2.5; ctx.strokeStyle = '#e9d5ff'; ctx.beginPath(); ctx.arc(0, 0, R * .8, 3.5, 4.6); ctx.stroke();
    ctx.restore();
  }
  function bubbles(R, tt, n, h, seed = 0) {
    for (let i = 0; i < n; i++) {
      const sp = .55 + .5 * hash(i + seed + 20), ph = (tt * sp + hash(i + seed)) % 1, g = hash(i + seed + 5) * TAU, r = R * .82 * Math.sqrt(hash(i + seed + 11)), sz = (9 + 17 * hash(i + seed + 2)) * (ph < .15 ? ph / .15 : 1);
      const x = Math.cos(g) * r + Math.sin(tt * 4 + i) * 3, y = Math.sin(g) * r * .56 - h * ph;
      if (ph > .9) { ctx.globalAlpha = (1 - ph) * 10; ctx.strokeStyle = '#d9f99d'; ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, r0 = sz * .4, r1 = sz * (.55 + (ph - .9) * 5); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke(); } }
      else img('bubble', x, y, sz, undefined, 0, .95);
    }
  }
  function mist(R, tt, n, a, h = .3) {
    for (let i = 0; i < n; i++) { const g = i / n * TAU + tt * .25, k = .55 + .4 * hash(i), sz = R * (.95 + .12 * Math.sin(tt * 2.4 + i * 2)); const im = tint('smoke', i % 3 === 1 ? '150,226,92' : i % 3 ? '176,102,236' : '132,60,200'); ctx.globalAlpha = a * (.5 + .16 * hash(i + 4)); ctx.drawImage(im, Math.cos(g) * R * k - sz / 2, Math.sin(g) * R * k * .56 - R * h - sz / 2, sz, sz); }
  }
  // 장판(지속): born 뒤 흐른 초 · fade 사라지는 몫
  function cloud(x, y, R, tt, age, fade) {
    const s = age < .3 ? back(age / .3) : 1; if (s <= 0) return;
    if (low() && s === 1) { const fr = Math.floor(tt / 1.6 * 14) % 14; bake(`c|${R | 0}|${fr}`, x, y - 14, R * 2.6, R * 1.6 + 66, fade, () => { ctx.translate(0, 14); if (!swirl(R, fr * 1.6 / 14, 1)) puddle(R, 1); bubbles(R, fr * 1.6 / 14, lite() ? 5 : 9, 46, 3); }); return; }
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (!swirl(R, tt, fade)) { puddle(R, fade); mist(R * .82, tt, lite() ? 4 : 8, .85 * fade, .16); }
    bubbles(R, tt, lite() ? 4 : 11, 46, 3); ctx.restore(); ctx.globalAlpha = 1;
  }
  // 독구름 그림(fx-poison-cloud)을 두 겹으로 천천히 일렁이게
  function swirl(R, tt, fade) {
    const art = K.artReady('fx-poison-cloud'); if (!art) return false;
    const w = R * 2.36, h = w * art.height / art.width, b = Math.sin(tt * 2.1), one = (k, dx, dy, a, flip) => { ctx.save(); ctx.globalAlpha = a * fade; ctx.translate(dx, dy); ctx.scale(flip ? -k : k, k); ctx.drawImage(art, -w / 2, -h / 2, w, h); ctx.restore(); };
    one(1 + .025 * b, 0, 0, 1); if (!lite()) one(.8 - .03 * b, Math.sin(tt * .9) * R * .1, -R * .1, .55, 1);
    mist(R * .7, tt, lite() ? 2 : 5, .4 * fade, .2);
    return true;
  }

  /* ---------- 운석: 불꼬리를 끌며 떨어지고, 닿으면 불기둥 ---------- */
  function meteor(at, dur, s) {
    const art = K.artReady('fx-meteor');
    K.addFx(dur, (t, q) => {
      const p = q * q * (.6 + .4 * q), x = at.x - 130 * (1 - p), y = at.y - 300 * (1 - p), k = .7 + .5 * p, a = Math.min(1, q * 5), ang = Math.atan2(300, 130);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); img('streak', -s * k * 1.1, 0, s * k * 4.4, s * k * 1.6, 0, a); ctx.save(); ctx.translate(s * .3, 0); ctx.rotate(-HALF); for (let i = -1; i < 2; i++) flame(i * s * .26, 0, s * k, s * k * 2.2, t, i + 5, a); ctx.restore(); ctx.restore();
      if (art) { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(.35); ctx.drawImage(art, -s * k * .62, -s * k * .62, s * k * 1.24, s * k * 1.24); ctx.restore(); }
    });
  }
  function pillars(at, n, R, H, dur, delay = 0, kill = .55) {
    const L = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + .3, r: R * (.75 + .3 * hash(i + 2)), h: H * (.7 + .5 * hash(i + 6)), d: i * .028 })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
    K.addFx(dur, t => {
      for (let i = 0; i < L.length; i++) { const o = L[i], u = (t - o.d) / (dur - o.d - .02); if (u <= 0 || u >= 1) continue; const k = u < .16 ? easeOut(u / .16) : u < kill ? 1 : 1 - (u - kill) / (1 - kill), x = at.x + Math.cos(o.a) * o.r * (1 + u * .12), y = at.y + Math.sin(o.a) * o.r * .56 + 6; low() ? flame(x, y + (1 - k) * 26, o.h * .5, o.h, t, i, Math.min(1, k * 1.3)) : flame(x, y, o.h * .5 * (.6 + .4 * k), o.h * k, t, i, Math.min(1, k * 1.6)); }
    }, 1, delay);
  }

  /* ---------- 속성별 필살기(물 · 얼음 · 풀 · 땅 · 바람): 날아감 fly · 터짐 OUT · 뒤 back · 앞 front ---------- */
  // 던져져 올랐다 떨어지는 조각들(물방울 · 얼음 · 잎 · 돌)
  function toss(k, at, n, dur, spread, up, sz, spin = 0, grav = 520) {
    const V = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + rr(-.25, .25), v: spread * rr(.45, 1), z: up * rr(.5, 1), s: sz * rr(.6, 1.2), r: rr(0, TAU), w: rr(-1, 1) * spin, k: Array.isArray(k) ? k[i % k.length] : k }));
    K.addFx(dur, (t, q) => { for (const o of V) { const z = o.z * t - grav * t * t / 2; if (z < -6) continue; img(o.k, at.x + Math.cos(o.a) * o.v * t, at.y + Math.sin(o.a) * o.v * t * .56 - z - 10, o.s, undefined, o.r + o.w * t, Math.min(1, (1 - q) * 4)); } });
  }
  // 둘레에서 솟아올랐다 가라앉는 것(얼음 기둥 · 바위): 뒤쪽부터 그린다. rot는 그림이 위를 보게 하는 각도
  function rise(k, at, n, R, size, dur, rot, o = {}) {
    const L = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + .35, r: R * (.7 + .4 * hash(i + 3)), s: size * (.65 + .55 * hash(i + 8)), d: i * (o.gap ?? .025), k: Array.isArray(k) ? k[i % k.length] : k })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
    K.addFx(dur, t => { for (const e of L) { const u = (t - e.d) / (dur - e.d - .02); if (u <= 0 || u >= 1) continue; const g = u < .16 ? back(u / .16) : u < .68 ? 1 : 1 - easeIn((u - .68) / .32), x = at.x + Math.cos(e.a) * e.r, y = at.y + Math.sin(e.a) * e.r * .56 + 8, lean = Math.cos(e.a) * (o.lean ?? .34); img(e.k, x, y - e.s * .42 * g, e.s * (o.thin ?? 1) * Math.max(.2, g), e.s * Math.max(.05, g), rot + lean, Math.min(1, (1 - u) * 5)); } }, 1, o.delay || 0);
  }
  const OUT = {
    water(at, k, mine) {
      const big = (d, w) => K.addFx(.62, (t, q) => { const s = w * k * (.35 + .75 * easeOut(q)); img('splash', at.x, at.y - 18 - 26 * k * Math.sin(q * Math.PI), s, s * (1.15 - .35 * q), 0, 1 - q * q * q); }, 1, d);
      big(0, 230); if (mine) { big(.13, 170); big(.27, 250); }
      toss('drop', at, mine ? (lite() ? 9 : 24) : 6, mine ? 1 : .6, 190 * k, 330 * k, 26 * k); K.stamp('scorch', at, 150 * k, 90 * k, .28);
      for (let i = 0; i < many(mine ? 22 : 6); i++) K.glowAt(at.x + rr(-60, 60) * k, at.y + rr(-20, 20) * k, rr(-60, 60), rr(-190, -60), rr(.5, 1), rr(6, 12), 'water');
    },
    ice(at, k, mine) {
      rise('shard', at, mine ? (lite() ? 6 : 11) : 4, 66 * k, 132 * k, mine ? 1.15 : .65, -Math.PI / 4); if (mine) rise('shard', at, lite() ? 2 : 4, 22, 178, 1.05, -Math.PI / 4, { delay: .08, lean: .2 });
      toss('shard', at, mine ? (lite() ? 7 : 18) : 5, mine ? .9 : .55, 210 * k, 250 * k, 28 * k, 9); K.stamp('crack-star', at, 140 * k, 90 * k, .5);
      for (let i = 0; i < many(mine ? 26 : 7); i++) K.glowAt(at.x + rr(-80, 80) * k, at.y - rr(0, 80) * k, rr(-16, 16), rr(-30, 24), rr(.7, 1.3), rr(6, 12), 'ice');
    },
    leaf(at, k, mine) {
      const vine = (d, w, sp) => K.addFx(mine ? 1.05 : .6, (t, q) => { const s = w * k * (q < .22 ? back(q / .22) : 1); if (s > 0) pic('fx-vine', at.x, at.y - s * .26, s, Math.sin(t * sp) * .12, q > .7 ? (1 - q) / .3 : 1); }, 1, d);
      vine(0, 170, 9); if (mine) vine(.12, 236, -7);
      // 잎 · 꽃잎 회오리: 바깥으로 돌며 퍼진다
      const n = mine ? (lite() ? 10 : 26) : 7; K.addFx(mine ? 1.1 : .6, (t, q) => { for (let i = 0; i < n; i++) { const g = i / n * TAU * 3 + t * (5 + 2 * hash(i)), r = (20 + 120 * easeOut(q) * (.45 + .55 * hash(i + 4))) * k; img(i % 3 ? 'leaf' : 'petal', at.x + Math.cos(g) * r, at.y - 20 + Math.sin(g) * r * .56 - 70 * q * hash(i + 9), (15 + 15 * hash(i + 2)) * (1 - q * .3), undefined, g * 1.7, Math.min(1, (1 - q) * 3)); } });
      K.addSmoke(at.x, at.y, mine ? 4 : 2, 2, 24 * k, 30 * k);
    },
    earth(at, k, mine) {
      K.stamp('crater', at, 140 * k, 92 * k, .8); K.stamp('crack-star', at, 200 * k, 130 * k, .85); K.addDebris(at.x, at.y, mine ? 34 : 9, 1.35 * k); K.addSmoke(at.x, at.y, mine ? 9 : 3, 1, 36 * k, 46 * k);
      rise(['rock-a', 'rock-b', 'clod'], at, mine ? (lite() ? 6 : 12) : 4, 74 * k, 96 * k, mine ? 1.1 : .6, 0, { lean: .5, gap: .03 });
      toss(['rock-a', 'clod', 'rock-b'], at, mine ? (lite() ? 7 : 18) : 5, mine ? 1.05 : .6, 200 * k, 380 * k, 34 * k, 7, 760);
    },
    wind(at, k, mine) {
      const T = mine ? 1.2 : .62; K.addFx(T, (t, q) => {
        const g = q < .16 ? back(q / .16) : q > .76 ? 1 - (q - .76) / .24 * .5 : 1, a = q > .76 ? (1 - q) / .24 : 1, x = at.x + Math.sin(t * 7) * 12 * k, w = 190 * k * Math.max(0, g); if (w <= 0) return;
        ctx.save(); ctx.translate(x, at.y + 4); ctx.scale(1, .42); for (let i = 0; i < 2; i++) { ctx.save(); ctx.rotate(t * (i ? 11 : -8)); ctx.globalAlpha = a * .8; const s = w * (i ? 1.05 : 1.45); ctx.drawImage(mat.swirl, -s / 2, -s / 2, s, s); ctx.restore(); } ctx.restore();
        // 회오리 몸: 좌우로 뒤집혀 돌아 보이게
        const f = Math.cos(t * 16); ctx.save(); ctx.translate(x, at.y - w * .5); ctx.scale(.9 + .12 * f, 1); pic('fx-tornado', 0, 0, w * 1.15, Math.sin(t * 7) * .07, a, 1.12); ctx.restore();
        for (let i = 0, n = mine ? (lite() ? 5 : 13) : 4; i < n; i++) { const h = (hash(i) + t * .7) % 1, r = w * (.16 + .42 * h), p = t * 10 + i * 2.1; img(i % 3 ? 'leaf' : 'rock-a', x + Math.cos(p) * r, at.y - h * w * 1.1 + Math.sin(p) * r * .3, 12 + 10 * hash(i + 5), undefined, p, a); }
      });
      K.stamp('scorch', at, 130 * k, 80 * k, .25); K.addSmoke(at.x, at.y, mine ? 5 : 2, 3, 40 * k, 30 * k);
    }
  };
  // 펫 → 상대로 날아가는 모습(터지기 직전 0.22초). f: 0 → 1
  function fly(el, f, x, y, a, at, k, t) {
    if (el === 'water') { const L = lerp(90, 250, f) * k; if (!pic('fx-water-jet', x - Math.cos(a) * L * .32, y - Math.sin(a) * L * .32, L, a)) img('drop', x, y, 80 * k); for (let i = 0; i < 4; i++) img('drop', x - Math.cos(a) * 34 * i * k + Math.sin(t * 40 + i) * 12, y - Math.sin(a) * 34 * i * k - 20 * hash(i), 20 * k, undefined, 0, .9); }
    else if (el === 'ice') { if (!pic('fx-ice-spear', x - Math.cos(a) * 50 * k, y - Math.sin(a) * 50 * k, 210 * k, a)) img('shard', x, y, 90 * k, undefined, a + Math.PI / 4); }
    else if (el === 'leaf') for (let i = 0, n = lite() ? 6 : 14; i < n; i++) { const b = i / n, o = Math.sin(t * 26 + i * 2) * 26 * k * (.4 + b); img(i % 3 ? 'leaf' : 'petal', x - Math.cos(a) * 130 * b * k - Math.sin(a) * o, y - Math.sin(a) * 130 * b * k + Math.cos(a) * o, (34 - 16 * b) * k, undefined, t * 18 + i, 1 - b * .5); }
    else if (el === 'earth') { const u = easeIn(f), s = 150 * k; if (!pic('fx-boulder', at.x - 60 * (1 - u) * k, at.y - 40 * k - 330 * (1 - u) * k, s, 0)) img('rock-a', at.x, at.y - 330 * (1 - u) * k, s, undefined, t * 8); }
    else if (el === 'wind') { const s = lerp(60, 170, f) * k; ctx.save(); ctx.translate(x, y); ctx.scale(.9 + .12 * Math.cos(t * 26), 1); pic('fx-tornado', 0, 0, s, .12); ctx.restore(); img('swirl', x, y + s * .4, s * .8, s * .34, 0, .8); }
  }
  // 큰 장면의 물결 한 줄: 위아래가 다 출렁이는 물 띠(그라데이션 없이 세 가지 물색 + 흰 거품 줄)
  function wave(W, y, amp, thick, t, seed, col, foam, a) {
    const top = x => y + Math.sin(x * .021 + t * 5 + seed) * amp + Math.sin(x * .053 - t * 7 + seed * 2) * amp * .4, st = lite() ? 26 : 13;
    ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); for (let x = -14; x <= W + 26; x += st) ctx.lineTo(x, top(x)); for (let x = W + 26; x >= -26; x -= st) ctx.lineTo(x, y + thick + Math.sin(x * .034 - t * 4 + seed) * amp * .7 + Math.sin(x * .09 + seed) * 5); ctx.closePath(); ctx.fill();
    if (foam) { ctx.strokeStyle = '#e6f8ff'; ctx.lineWidth = foam; ctx.lineJoin = 'round'; ctx.beginPath(); for (let x = -14; x <= W + 26; x += st) ctx.lineTo(x, top(x)); ctx.stroke(); }
  }
  // 큰 장면의 뒤쪽 · 앞쪽(펫을 사이에 둔다). gy: 발 높이 · on: 보이는 정도 · t: 장면 시각
  const BACK = {
    water(B, W, gy, on, t) { const u = easeOut(clamp(t / .34, 0, 1)); wave(W, gy - B.h * .34 * u, 20, B.h * .3, t, 1, '#0a4f93', 0, on); wave(W, gy - B.h * .2 * u, 16, B.h * .22, t * 1.1, 3, '#1279c4', 3, on);
      for (let i = 0, n = lite() ? 3 : 6; i < n; i++) { const x = W * ((i + .5) / n), s = B.h * (.3 + .22 * hash(i)) * u; img('splash', x, gy - B.h * (.34 + .1 * Math.sin(t * 6 + i)) * u, s, s, 0, on * .95); }
      for (let i = 0, n = lite() ? 5 : 14; i < n; i++) { const p = (t * (.8 + .5 * hash(i)) + hash(i + 7)) % 1; img('drop', W * hash(i + 2), gy - B.h * (.2 + 1.5 * p - 1.1 * p * p), 12 + 18 * hash(i + 5), undefined, 0, on * (1 - p * p)); } },
    ice(B, W, gy, on, t) { const n = lite() ? 7 : 13; for (let i = 0; i < n; i++) { const u = i / (n - 1), e = Math.abs(u - .5) * 2, g = back(clamp((t - e * .1) / .26, 0, 1)), h = B.h * lerp(.42, 1.0, e) * (.75 + .4 * hash(i)) * Math.max(0, g); img('shard', lerp(-6, W + 6, u), gy - h * .3, h, undefined, -Math.PI / 4 + (u - .5) * .7, on); }
      for (let i = 0, m = lite() ? 4 : 11; i < m; i++) { const p = (t * .35 + hash(i + 3)) % 1; img('frost', W * hash(i + 11) + Math.sin(t * 3 + i) * 8, lerp(gy - B.h * 1.15, gy - 20, p), 18 + 26 * hash(i + 6), undefined, t * (hash(i) - .5) * 3, on * Math.sin(p * Math.PI)); } },
    leaf(B, W, gy, on, t) { const g = back(clamp(t / .34, 0, 1)); if (g > 0) pic('fx-vine', B.cx, B.cy + B.h * .02, B.h * 1.34 * g, Math.sin(t * 2.2) * .07, on); for (let i = 0, n = lite() ? 8 : 22; i < n; i++) { const p = i / n * TAU * 2 + t * (2.6 + hash(i)), r = B.h * (.46 + .26 * hash(i + 4)); img(i % 3 ? 'leaf' : 'petal', B.cx + Math.cos(p) * r, B.cy + Math.sin(p) * r * .82, 18 + 22 * hash(i + 8), undefined, p * 1.6, on); } },
    earth(B, W, gy, on, t) { pic('fx-crack-field', B.cx, gy - 6, W * 1.18 * easeOut(clamp(t / .3, 0, 1)), 0, on); for (let i = 0, n = lite() ? 7 : 15; i < n; i++) { const p = (t * (.5 + .35 * hash(i)) + hash(i + 3)) % 1, s = i % 2 ? 1 : -1, x = B.cx + s * W * (.24 + .28 * hash(i + 9)); img(['rock-a', 'clod', 'rock-b'][i % 3], x, gy - B.h * 1.05 * p, (24 + 40 * hash(i + 5)) * (1 - p * .3), undefined, t * (hash(i) - .5) * 5 + i, on * Math.min(1, (1 - p) * 4, p * 8)); } },
    wind(B, W, gy, on, t) { for (const s of [-1, 1]) { ctx.save(); ctx.translate(B.cx + s * W * .33 + Math.sin(t * 6 + s) * 7, gy - B.h * .5); ctx.scale(s * (.9 + .1 * Math.cos(t * 15 + s)), 1); pic('fx-tornado', 0, 0, B.h * .84 * easeOut(clamp(t / .34, 0, 1)), Math.sin(t * 6) * .05, on * .95, 1.22); ctx.restore(); }
      for (let i = 0, n = lite() ? 7 : 18; i < n; i++) { const p = i / n * TAU * 2 + t * (6 + 2 * hash(i)), r = W * (.3 + .22 * hash(i + 4)), h = hash(i + 6); img('leaf', B.cx + Math.cos(p) * r, gy - B.h * h + Math.sin(p) * 22, 14 + 14 * hash(i + 8), undefined, p * 1.4, on); } }
  };
  const FRONT = {
    water(B, W, gy, on, t) { const u = easeOut(clamp(t / .3, 0, 1)); wave(W, gy - 6 * u, 10, 34, t * 1.25, 5, '#2aa3e6', 3.5, on); for (let i = 0, n = lite() ? 2 : 4; i < n; i++) { const s = (70 + 50 * hash(i + 4)) * u; img('splash', W * ((i + .5) / n), gy + 2 + Math.sin(t * 8 + i) * 4, s, s * .8, 0, on); } },
    ice(B, W, gy, on, t) { for (let i = 0, n = lite() ? 4 : 8; i < n; i++) { const u = (i + .5) / n, h = (46 + 46 * hash(i + 20)) * Math.max(0, back(clamp((t - .06) / .24, 0, 1))); img('shard', W * u, gy + 18 - h * .25, h, undefined, -Math.PI / 4 + (hash(i + 2) - .5) * 1.1, on); } },
    leaf(B, W, gy, on, t) { for (let i = 0, n = lite() ? 6 : 12; i < n; i++) { const u = (i + .5) / n; img(i % 4 ? 'leaf' : 'petal', W * u, gy + 14 + 9 * hash(i + 1), 44 + 30 * hash(i + 3), undefined, -.5 + (u - .5) * 1.8 + Math.sin(t * 5 + i) * .12, on); } },
    earth(B, W, gy, on, t) { const g = easeOut(clamp(t / .26, 0, 1)); for (let i = 0, n = lite() ? 5 : 9; i < n; i++) { const s = (46 + 44 * hash(i + 12)) * g; img(['rock-b', 'rock-a', 'clod'][i % 3], W * ((i + .5) / n), gy + 20 + 8 * hash(i) + Math.sin(t * 40 + i) * 1.5, s, undefined, (hash(i + 5) - .5) * .8, on); } },
    wind(B, W, gy, on, t) { ctx.save(); ctx.translate(B.cx, gy + 6); ctx.scale(1, .3); for (let i = 0; i < (lite() ? 1 : 3); i++) { ctx.save(); ctx.rotate(t * (i % 2 ? -9 : 11) + i); ctx.globalAlpha = on * .85; const s = W * (.72 + .24 * i); ctx.drawImage(mat.swirl, -s / 2, -s / 2, s, s); ctx.restore(); } ctx.restore(); }
  };

  /* ---------- 필살기 장면 ---------- */
  const hsize = () => { const { W, H, inset } = size(); return { cx: W / 2, cy: (inset.top + H - inset.bot) / 2, h: Math.min(W * .86, (H - inset.top - inset.bot) * .62) }; };
  // 움직임 줄이기: 큰 장면은 흔들림 · 확대 · 번쩍임 없이 스르르 나타났다 사라진다(시각 t를 멈춘 값으로 그린다).
  function ultIn(o) { U = { ...o, still: K.still(), t: 0, out: -1, mine: o.who === 'me', bolts: null, bq: -1, fired: false }; const p = pets.get(o.who); if (p) p.ultT = ULT_IN; }
  function ultOut(o) {
    if (!U || U.who !== o.who) U = { ...o, mine: o.who === 'me', t: ULT_IN, bolts: null, bq: -1 };
    U.t = ULT_IN; U.out = 0; U.to = o.to; U.from = o.from; const at = o.to, el = U.el, k = U.mine ? 1 : .55;
    const boom = OUT[el]; if (o.plain) return;
    if (boom) return void boom(at, k, U.mine);
    if (el === 'flame') {
      pillars(at, U.mine ? (lite() ? 7 : 13) : 5, 62 * k, 190 * k, U.mine ? 1.15 : .6); if (U.mine) pillars(at, lite() ? 3 : 7, 26, 250, 1.0, .06);
      K.stamp('crater', at, 120 * k, 80 * k, .75); K.stamp('scorch', at, 190 * k, 130 * k, .6); K.addSmoke(at.x, at.y - 20, U.mine ? 9 : 3, 0, 26 * k, 40 * k); K.addDebris(at.x, at.y, U.mine ? 26 : 8, 1.2 * k);
      for (let i = 0; i < many(U.mine ? 46 : 12); i++) K.glowAt(at.x + rr(-70, 70) * k, at.y + rr(-30, 20) * k, rr(-24, 24), rr(-190, -60), rr(.6, 1.3), rr(8, 17), 'flame');
    } else if (el === 'star') {
      U.hits = U.mine ? [0, .1, .19, .3, .44] : [0, .14]; K.stamp('crack-star', at, 150 * k, 100 * k, .7); K.stamp('scorch', at, 110 * k, 70 * k, .4); K.addDebris(at.x, at.y, U.mine ? 18 : 6, 1.1 * k);
      for (let i = 0; i < many(U.mine ? 26 : 8); i++) { const a = rnd() * TAU, v = rr(60, 230) * k; K.glowAt(at.x, at.y, Math.cos(a) * v, Math.sin(a) * v * .7 - 40, rr(.4, .9), rr(8, 16), 'star'); }
    } else if (el === 'toxic') {
      K.addSmoke(at.x, at.y - 16, U.mine ? 8 : 3, 3, 30 * k, 46 * k);
      const n = U.mine ? (lite() ? 12 : 26) : 8, V = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + rr(-.2, .2), v: rr(70, 210) * k, z: rr(90, 230) * k, s: rr(10, 26) * (U.mine ? 1 : .7) }));
      K.addFx(U.mine ? .95 : .6, t => { for (const o2 of V) { const z = o2.z * t - 420 * t * t, gone = z < 0; if (gone) continue; img('bubble', at.x + Math.cos(o2.a) * o2.v * t, at.y + Math.sin(o2.a) * o2.v * t * .56 - z - 20, o2.s * (1 - t * .3), o2.s * (1 - t * .3) * (1 + .15 * Math.sin(t * 20 + o2.a)), 0, 1); } });
      K.stamp('scorch', at, 170 * k, 110 * k, .35);
    }
  }
  const dimAt = () => { if (!U) return 0; if (!U.mine) return 0; if (U.out < 0) return Math.min(1, U.t / .2); return U.plain ? Math.max(0, 1 - U.out / .35) : U.out < .45 ? 1 : Math.max(0, 1 - (U.out - .45) / .6); };
  function update(dt) {
    if (!U) return;
    U.t += dt; if (U.out >= 0) { U.out += dt; if (U.out > (U.mine ? ULT_OUT.me : ULT_OUT.foe)) U = null; } else if (U.t > ULT_IN + .4) U = null;
  }
  // 경기장만 어둡게(펫 · 기술은 밝게): 바닥 바로 위에 한 겹
  const solo = () => !!U && U.mine && U.out < 0 && low() && U.t > .24 && U.t < .9;
  function dim() {
    if (solo()) return; // 장면이 덮는 동안은 hero가 한 번에 칠한다
    const a = dimAt(); if (a <= 0) return; const { W, H } = size(), D = LOOK[U.el] || LOOK.star;
    ctx.globalAlpha = 1; ctx.fillStyle = `rgba(${D.dark},${(.8 * a).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  }
  // 바닥 위 · 펫 아래: 상대 필살기 자리 표시 · 독 웅덩이 · 번개 바닥 갈래
  function under(tt) {
    if (!U) return; const el = U.el, q = U.out, at = U.to;
    if (!U.mine && q < 0 && !U.plain) {
      // 상대가 노리는 부채꼴(규칙의 ±35°)을 바닥에: 짧게 깜빡
      const g = Math.min(1, U.t / .25), L = 60 * size().U, a = Math.atan2(U.ny, U.nx);
      ctx.save(); ctx.translate(U.from.x, U.from.y); ctx.scale(1, size().tilt); ctx.globalAlpha = .2 + .1 * Math.sin(U.t * 16); ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L * easeOut(g), a - .61, a + .61); ctx.closePath(); ctx.fill(); ctx.globalAlpha = .75; ctx.lineWidth = 2; ctx.strokeStyle = '#fecdd3'; ctx.stroke(); ctx.restore();
    }
    if (el === 'toxic' && at && !U.plain && (q >= 0 || U.t > 1)) { const k = U.mine ? 1 : .55, g = q < 0 ? (U.t - 1) / .2 * .5 : Math.min(1, .5 + q / .2), f = q < 0 ? 1 : clamp(1 - (q - .7) / .6, 0, 1); ctx.save(); ctx.translate(at.x, at.y); if (!swirl(110 * k * g, U.t, f)) puddle(110 * k * g, f); ctx.restore(); ctx.globalAlpha = 1; }
    const F = { water: ['', 170], ice: ['fx-ice-field', 210], leaf: ['fx-petal-field', 220], earth: ['fx-crack-field', 230] }[el];
    if (F && at && q >= 0 && !U.plain) {
      const k = U.mine ? 1 : .55, g = easeOut(clamp(q / .2, 0, 1)), f = clamp(1 - (q - (U.mine ? .75 : .35)) / .45, 0, 1), w = F[1] * k * g;
      if (F[0]) pic(F[0], at.x, at.y, w, 0, f);
      else { ctx.save(); ctx.translate(at.x, at.y); ctx.scale(1, .5); ctx.globalAlpha = .75 * f; ctx.fillStyle = '#1579c2'; ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, TAU); ctx.fill(); ctx.globalAlpha = f; ctx.strokeStyle = '#c9f0ff'; ctx.lineWidth = 3; for (let i = 0; i < 2; i++) { const r = w / 2 * ((q * 1.6 + i * .5) % 1); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); } ctx.restore(); ctx.globalAlpha = 1; }
    }
    if (el === 'star' && at && q >= 0 && !U.plain) {
      const step = Math.floor(q / .055), k = U.mine ? 1 : .55; if (U.gq !== step) { U.gq = step; U.g = Array.from({ length: lite() ? 3 : 7 }, () => { const a = rnd() * TAU, r = rr(60, 130) * k; return boltPath(at.x, at.y, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * .6, 12, 6, 1); }); }
      const a = clamp(1 - (q - .35) / .4, 0, 1); if (a > 0) U.g.forEach(b => boltDraw(b, 2.8, a));
    }
  }
  // 펫 위: 날아가는 기술 · 떨어지는 번개 · 부푸는 방울
  function over(tt) {
    if (!U || U.plain) return; const el = U.el, q = U.out, at = U.to, t = U.t, k = U.mine ? 1 : .55;
    if (!at) return;
    // 터지기 직전 0.22초: 펫 → 상대로 기술이 간다
    const fly01 = clamp((t - .98) / .22, 0, 1);
    if (q < 0 && t > .98) {
      const x = lerp(U.from.x, at.x, fly01), y = lerp(U.from.y, at.y, fly01) - 24 - Math.sin(fly01 * Math.PI) * 40 * k, a = Math.atan2(at.y - U.from.y, at.x - U.from.x);
      if (el === 'flame') { ctx.save(); ctx.translate(x, y); ctx.rotate(a); img('streak', -60 * k, 0, 230 * k, 96 * k); ctx.rotate(-HALF); for (let i = -1; i < 2; i++) flame(i * 16 * k, 20 * k, 66 * k, 130 * k, t, i + 9); ctx.restore(); add(true); glow(x, y, 44 * k, '255,220,140', 1); add(false); }
      else if (el === 'toxic') { const s = lerp(40, 176, easeIn(fly01)) * k, w = 1 + .1 * Math.sin(t * 30); ctx.save(); ctx.translate(x, y); ctx.scale(w, 2 - w); img('bubble', 0, 0, s, undefined, 0, .92); ctx.restore(); }
      else if (el !== 'star') fly(el, fly01, x, y, a, at, k, t);
      else { for (let i = 0; i < 5; i++) { const g = i / 5 * TAU + t * 3, r = 60 * (1 - fly01) * k; img('star', at.x + Math.cos(g) * r, at.y - 150 * k + Math.sin(g) * r * .5, (30 + 60 * fly01) * k, undefined, t * 5 + i, fly01); } }
    }
    if (q < 0) return;
    if (el === 'flame') { if (q < .3) { const g = q / .3; img('burst', at.x, at.y - 24, (90 + 230 * easeOut(g)) * k, undefined, .3, 1 - g); add(true); glow(at.x, at.y - 30, 120 * k, '255,170,70', (1 - g) * .9); add(false); } }
    if (el === 'star') {
      const top = (U.mine ? -view.oy / view.k - 30 : at.y - 190); U.hits.forEach((h, i) => {
        const u = (q - h) / .2; if (u < 0 || u >= 1) return; U.b ||= []; const step = u < .5 ? 0 : 1, key = i * 2 + step, main = i === U.hits.length - 1 || i === 0;
        const o = main ? 0 : (hash(i) - .5) * 110; U.b[key] ||= boltPath(at.x + o * 1.6 + rr(-50, 50), top, at.x + o, at.y - (main ? 14 : 0), 30, 13, lite() ? 1 : 4);
        boltDraw(U.b[key], (main ? 9 : 5) * k, u < .5 ? 1 : 1 - (u - .5) * 2); img('star', at.x + o, at.y - 12, (main ? 190 : 110) * k * (1 - u * .5), undefined, i, 1 - u);
      });
    }
    if (el === 'toxic') {
      if (q < .09) { const w = 1 + q * 2.4; img('bubble', at.x, at.y - 24, 176 * k * w, undefined, 0, 1 - q * 5); }
      if (q < .35) { const g = q / .35; ctx.globalAlpha = 1 - g; ctx.strokeStyle = '#d9f99d'; ctx.lineWidth = 7 * (1 - g) + 1; ctx.beginPath(); ctx.ellipse(at.x, at.y - 10, (70 + 90 * easeOut(g)) * k, (50 + 56 * easeOut(g)) * k, 0, 0, TAU); ctx.stroke(); }
      const f = clamp(q / .15, 0, 1) * clamp(1 - (q - .65) / .65, 0, 1), R = 88 * k; ctx.save(); ctx.translate(at.x, at.y); mist(R, tt, lite() ? 5 : 10, f * .85, .34 + q * .2); if (f > .05) bubbles(R, tt, lite() ? 4 : 12, 90 * k, 31); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // 화면에 붙는 층: 내 펫이 크게 나오는 장면 · 기술 이름
  function hero(tt) {
    if (!U || !U.mine) return; const { W, H } = size(), el = U.el, D = LOOK[el] || LOOK.star, p = pets.get('me'), still = U.still, t = still && U.out < 0 ? .7 : U.t;
    if (U.out >= 0 && still) return;
    if (U.out >= 0) { const f = U.plain ? 0 : el === 'star' ? Math.max(...(U.hits || [0]).map((h, i) => U.out >= h ? (i === 0 || i === 4 ? .75 : .3) * (1 - (U.out - h) / .1) : 0)) : .6 * (1 - U.out / .14); if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = `rgb(${D.flash})`; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } return; }
    const im = U.pic, im2 = U.pic2 || im; if (!im || !p?.drawn) return;
    const B = hsize(), gy = B.cy + B.h * .44, inn = back(clamp(t / .3, 0, 1)), ret = easeIn(clamp((t - .9) / .16, 0, 1)), on = still ? clamp(U.t / .25, 0, 1) * clamp((1.08 - U.t) / .2, 0, 1) : clamp(t / .22, 0, 1) * (1 - ret);
    const px = p.drawn.sx, py = p.drawn.sy, ps = p.sz * view.k, m = inn * (1 - ret), punch = t > .5 ? .1 * Math.max(0, 1 - (t - .5) / .22) : 0;
    ctx.globalAlpha = solo() ? 1 : (low() ? .85 : .62) * on; ctx.fillStyle = `rgb(${D.dark})`; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; // 장면 동안 상대 · 막대도 뒤로 물러난다
    const cx = lerp(px, B.cx, m), cy = lerp(py, B.cy, m), sz = lerp(ps, B.h, m) * (low() ? 1 : 1 + .05 * t + punch);
    if (el === 'flame') {
      const n = lite() ? 7 : low() ? 11 : 19; if (!low()) { add(true); glow(B.cx, gy - B.h * .3, B.h * 1.05, '255,96,20', on * .5); add(false); }
      for (let i = 0; i < n; i++) { const u = i / (n - 1), x = lerp(-10, W + 10, u), e = Math.abs(u - .5) * 2, h = B.h * lerp(.5, 1.15, e * e) * (.75 + .5 * hash(i)), g = on * easeOut(clamp((t - e * .06) / .3, 0, 1)), y = gy + 26 - (1 - e) * 26; low() ? flame(x, y + (1 - g) * 60, h * .52, h, t, i, g) : flame(x, y, h * g * .52, h * g, t, i, on); }
      if (!still && rnd() < .9) K.spark2(rr(0, W), gy - rr(0, 60), rr(-20, 20), rr(-260, -120), rr(.5, .9), rr(6, 13), 'flame');
    } else if (el === 'star') {
      const step = Math.floor(t / .06); if (U.bq !== step) { U.bq = step; U.bolts = Array.from({ length: lite() ? 2 : 4 }, (_, i) => { const s = i % 2 ? 1 : -1, x = B.cx + s * rr(.3, .5) * W; return boltPath(x, -20, B.cx + s * rr(.12, .42) * W, gy + rr(-10, 24), 26, 12, 3); }); }
      if (step % 4 !== 3) U.bolts.forEach((b, i) => boltDraw(b, i < 2 ? 4.5 : 2.4, on * (i < 2 ? .95 : .6)));
      for (let i = 0; i < (lite() ? 3 : 12); i++) { const a = .5 + .5 * Math.sin(t * 9 + i * 2); img('star', W * hash(i + 3), lerp(B.cy - B.h * .75, gy, hash(i + 17)), 14 + 26 * hash(i + 8), undefined, 0, a * on); }
      if (!low()) { add(true); glow(B.cx, B.cy, B.h * .7, '150,110,255', on * .5); add(false); }
    } else if (el === 'toxic') {
      ctx.save(); ctx.translate(B.cx, gy + 4); puddle(W * .5 * easeOut(clamp(t / .4, 0, 1)), on); if (!low()) mist(W * .46, tt, 11, on * .8, .32); ctx.restore();
      ctx.save(); ctx.translate(B.cx, gy + 8); ctx.globalAlpha = on; if (on > .05) bubbles(W * .5, t * 1.15 + .4, lite() ? 7 : 20, B.h * .95, 60); ctx.restore();
    } else BACK[el]?.(B, W, gy, on, t);
    // 펫: 제자리에서 자라 나와 → 0.5초에 기술 자세로 → 제자리로
    const pose = t > .5 ? im2 : im, a = still ? on : clamp(t / .06, 0, 1), sk = t > .82 && ret < 1 ? Math.sin(clamp((t - .82) / .1, 0, 1) * HALF) * .1 * (1 - ret) : 0;
    const pd = pose === im ? 1 : U.pad || 1, B2 = pose === im ? U.box : pose.box && { x: pose.box.x / pose.width, y: pose.box.y / pose.height, w: pose.box.w / pose.width, h: pose.box.h / pose.height }, b = B2 || FULL, flip = p.drawn.flip ? -1 : 1;
    const put = (g, z, al) => { const w = z * pd; g.globalAlpha = al; g.drawImage(pose, b.x * pose.width, b.y * pose.height, b.w * pose.width, b.h * pose.height, (b.x - .5) * w, -z * (.5 + pd * .5) + b.y * w, b.w * w, b.h * w); };
    if (low()) { const z = qz(sz, .05), w = z * pd, dx = (b.x + b.w / 2 - .5) * w * flip, dy = -z * (.5 + pd * .5) + (b.y + b.h / 2) * w; bake(`hero|${pose === im ? 0 : 1}|${U.key}|${z | 0}|${flip}`, cx + dx, cy + sz * .5 + dy, b.w * w + 2, b.h * w + 2, a, (al, g) => { g.translate(-dx, -dy); g.scale(flip, 1); put(g, z, al); }); }
    else { ctx.save(); ctx.translate(cx, cy + sz * .5); ctx.scale(flip * (1 + sk), 1 - sk); put(ctx, sz, a); ctx.restore(); }
    // 앞쪽 불 · 방울 몇 개로 발밑을 덮어 배경과 이어지게
    if (el === 'flame') for (let i = 0, n = lite() ? 3 : low() ? 6 : 11; i < n; i++) { const u = (i + .5 + (hash(i + 90) - .5) * .9) / n, e = Math.abs(u - .5) * 2, h = lerp(34, 120, e) * (.6 + .8 * hash(i + 50)) * (low() ? 1 : on); flame(W * u, gy + 22 + 18 * hash(i + 60), h * .62, h, t, i + 30, on); }
    if (el === 'toxic') for (let i = 0; i < 5; i++) img('bubble', B.cx + (i - 2) * W * .19, gy + 6 + 10 * hash(i + 2) + Math.sin(t * 6 + i) * 4, (26 + 26 * hash(i + 70)) * easeOut(clamp(t / .35, 0, 1)), undefined, 0, on);
    FRONT[el]?.(B, W, gy, on, t);
    // 기술 이름: 한 글자씩 쾅
    const S = U.word; if (S && t < 1.1) { let w = 0; for (const c of S) w += c.w; let x = W / 2 - w / 2; const y = Math.min(H - 60, gy + 66); S.forEach((c, i) => { const u = clamp((t - .3 - i * .045) / .12, 0, 1), s = lerp(2.1, 1, easeOut(u)); if (u > 0) { ctx.globalAlpha = still ? on : u * (1 - clamp((t - .98) / .12, 0, 1)); ctx.drawImage(c.c, x + c.w / 2 - c.pw * s / 2, y - c.h * s / 2 + (i % 2 ? 3 : -3), c.pw * s, c.h * s); } x += c.w; }); }
    ctx.globalAlpha = 1;
  }
  // 이겼을 때: 둘레만 살짝 어둡게 + '승리!' 글자(한 글자씩)
  let V = null;
  function winIn(word) { V = { t: 0, word }; }
  function winUnder(dt) { if (!V) return; V.t += dt; const { W, H } = size(); ctx.globalAlpha = .5 * Math.min(1, V.t / .3); ctx.fillStyle = '#0a0c22'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  function winOver() {
    if (!V) return; const { W } = size(), y = hsize().cy + 96; let w = 0; for (const c of V.word) w += c.w; let x = W / 2 - w / 2;
    V.word.forEach((c, i) => { const u = clamp((V.t - .12 - i * .09) / .16, 0, 1), s = lerp(2.4, 1, easeOut(u)), j = V.t > .7 ? Math.sin((V.t - .7) * 7 - i * .8) * 3 : 0; if (u > 0) { ctx.globalAlpha = u; ctx.drawImage(c.c, x + c.w / 2 - c.pw * s / 2, y - c.h * s / 2 + j, c.pw * s, c.h * s); } x += c.w; }); ctx.globalAlpha = 1;
  }
  // 펫 칸이 물어본다: 큰 장면 동안 작은 펫은 숨긴다 · 상대는 부푼다
  const hidden = who => !!U && U.mine && who === U.who && U.out < 0 && U.t > .04 && U.t < 1.06;
  const swell = who => U && !U.mine && who === U.who && U.out < 0 ? 1 + .28 * Math.sin(clamp(U.t / 1.2, 0, 1) * Math.PI * .85) : 1;
  return { pace, bake, qz, flush, get bakePx() { return bakePx; }, shot, hit, breath, chain, cloud, meteor, pillars, ultIn, ultOut, update, dim, under, over, hero, hidden, swell, word: () => LOOK, get on() { return !!U; }, get solo() { return solo(); }, ink: el => (LOOK[el] || LOOK.star).ink, foeAura: who => U && !U.mine && who === U.who && U.out < 0 ? { el: U.el, t: U.t } : null, flame, bubbles, boltPath, boltDraw, img, winIn, winUnder, winOver, get won() { return !!V; } };
}
