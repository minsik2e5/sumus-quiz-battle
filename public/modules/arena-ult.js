// V13.286 펫 아레나 필살기 큰 장면(그리기 전용) + 느린 폰용 '굽기'. arena-stage.js가 판마다 한 번 만든다. 규칙 · 판정은 모르고 받은 자리 · 방향만 그린다.
//   내 필살기: 경기장이 어두워지고 → 내 펫이 제자리에서 크게 자라 나와(속성마다 다른 뒤 · 앞 그림) → 제자리로 돌아가며 기술이 날아간다(규칙의 멈춤 1.2초 안).
//     터지는 모습은 arena-fx-art.js(V13.283)가 그대로 그린다.
//   상대 필살기: 화면을 가리지 않는다. 상대 펫만 제자리에서 부풀고, 바닥에 위험한 부채꼴만 보인다.
const TAU = Math.PI * 2, HALF = Math.PI / 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - t) ** 3, easeIn = t => t * t * t, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
// 정해진 흩뿌림(같은 i면 늘 같은 값): 프레임마다 모양이 튀지 않게.
const hash = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const BAKE_MAX = 5e6, SLOW_ULT = 4;
export const ULT_IN = 1.2, ULT_OUT = .3;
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
  const bakes = new Map(), once = new Set(); let bakePx = 0, uses = 0;
  const qz = (v, st = .09) => v > 0 ? Math.exp(Math.round(Math.log(v) / st) * st) : 0;
  let lastA = 0, lastK = 1, lastS = '';
  // draw(a, g): (x, y)를 원점으로 그린다. w · h는 원점이 가운데인 칸.
  function bake(key, x, y, w, h, a, draw, op = 'source-over', M = null) { // M: 지금 화면 배율을 부르는 쪽이 알면 넘긴다(물어보는 값을 아낀다)
    if (!(a > .003)) return;
    const plain = () => { ctx.save(); ctx.translate(x, y); if (op !== 'source-over') ctx.globalCompositeOperation = op; draw(Math.min(1, a), ctx); ctx.restore(); };
    const m = low() && !baking ? M || ctx.getTransform() : null;
    if (!m || Math.abs(m.b) + Math.abs(m.c) > 1e-4 || m.a <= 0 || Math.abs(m.d - m.a) > 1e-3) return plain();
    if (m.a !== lastA) { lastA = m.a; lastK = qz(m.a, lite() ? .07 : .045); lastS = lastK.toFixed(3); } const k = lastK, id = `${key}|${lastS}`; let c = bakes.get(id);
    if (!c) {
      // 새로 굽는 값이 그냥 찍는 값의 수십 배다: 처음 나온 모양은 그 자리에 그리고, 두 번째부터 굽는다.
      if (!once.has(id)) { if (once.size > 600) once.clear(); once.add(id); return plain(); }
      c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.max(1, Math.ceil(h * k));
      const g = c.getContext('2d'), old = ctx; g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
      ctx = g; baking = true; try { draw(1, g); } finally { ctx = old; baking = false; }
      bakes.set(id, c); bakePx += c.width * c.height;
      if (bakePx > BAKE_MAX) for (const [o, d] of [...bakes].sort((p, q) => p[1].used - q[1].used)) { if (bakePx < BAKE_MAX * .75) break; bakes.delete(o); bakePx -= d.width * d.height; }
    }
    c.used = ++uses; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, a); if (op !== 'source-over') ctx.globalCompositeOperation = op;
    ctx.drawImage(c, Math.round(m.a * x + m.e - c.width / 2), Math.round(m.d * y + m.f - c.height / 2));
    if (op !== 'source-over') ctx.globalCompositeOperation = 'source-over'; ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
  }
  // 이펙트 그림 한 장(arena-fx-art.js put): 크기는 12% · 각도는 15도 단위로 묶는다. 지금 합성 방식(더하기 · 보통)은 그대로 둔다.
  let picN = 0;
  function blit(im, x, y, w, h, rot, a) {
    const W = qz(w, .12), H = qz(h, .12), n = Math.round(rot / (Math.PI / 12)) % 24, R = n * Math.PI / 12, co = Math.abs(Math.cos(R)), si = Math.abs(Math.sin(R)), op = ctx.globalCompositeOperation;
    bake(`a|${im.n ||= ++picN}|${W | 0}|${H | 0}|${n}`, x, y, W * co + H * si + 2, W * si + H * co + 2, a, (al, g) => { g.globalAlpha = al; if (n) g.rotate(R); g.drawImage(im, -W / 2, -H / 2, W, H); }, op);
    ctx.globalCompositeOperation = op;
  }
  const flush = () => { bakes.clear(); bakePx = 0; };
  const FULL = { x: 0, y: 0, w: 1, h: 1 };
  const img = (k, x, y, w, h = w, rot = 0, a = 1) => {
    const im = (U && K.big(k)) || mat[k]; if (!im || !(a > 0) || !(w > 0)) return;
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
      const L = lite(), st = L ? .22 : .14, P = L ? 4 : 6, W2 = qz(w, st), H2 = qz(h, st), n = Math.floor((((t * 2.2 + i * .382) % 1) + 1) % 1 * P), odd = i & 1, F0 = K.big('flame') || mat.flame, B = F0.nb || FULL;
      bake(`f|${W2 | 0}|${H2 | 0}|${n}|${odd}`, x, y - H2 * (.96 - B.y - B.h / 2), B.w * W2 * 1.24 + 4, B.h * H2 * 1.16, a, (al, q) => { const f = Math.sin(n / P * TAU), u = Math.sin(n / P * TAU + 2); q.globalAlpha = al; q.translate(0, H2 * (.96 - B.y - B.h / 2)); q.rotate(u * .07); q.scale((odd ? -1 : 1) * (1 + f * .1), 1 + u * .1); q.drawImage(F0, -W2 / 2, -H2 * .96, W2, H2); });
      return;
    }
    const f = Math.sin(t * 17 + i * 2.4), g = Math.sin(t * 11 + i * 5.1);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot + g * .07); ctx.scale((Math.floor(t * 9 + i) % 2 ? -1 : 1) * (1 + f * .1), 1 + g * .12);
    ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(K.big('flame') || mat.flame, -w / 2, -h * .96, w, h); ctx.restore();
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

  /* ---------- 독: 웅덩이 · 뭉게뭉게 · 터지는 방울 ---------- */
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
  function swirl(R, tt, fade) {
    const art = K.artReady('fx-poison-cloud'); if (!art) return false;
    const w = R * 2.36, h = w * art.height / art.width, b = Math.sin(tt * 2.1), one = (k, dx, dy, a, flip) => { ctx.save(); ctx.globalAlpha = a * fade; ctx.translate(dx, dy); ctx.scale(flip ? -k : k, k); ctx.drawImage(art, -w / 2, -h / 2, w, h); ctx.restore(); };
    one(1 + .025 * b, 0, 0, 1); if (!lite()) one(.8 - .03 * b, Math.sin(tt * .9) * R * .1, -R * .1, .55, 1);
    mist(R * .7, tt, lite() ? 2 : 5, .4 * fade, .2);
    return true;
  }

  /* ---------- 속성별 조각: 날아감 fly · 큰 장면의 뒤 BACK · 앞 FRONT ---------- */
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
  function ultOut(o) { if (!U || U.who !== o.who) return; U.t = ULT_IN; U.out = 0; U.to = o.to; }
  const dimAt = () => !U || !U.mine ? 0 : U.out < 0 ? Math.min(1, U.t / .2) : Math.max(0, 1 - U.out / ULT_OUT);
  function update(dt) {
    if (!U) return;
    U.t += dt; if (U.out >= 0) { U.out += dt; if (U.out > ULT_OUT) U = null; } else if (U.t > ULT_IN + .4) U = null;
  }
  // 경기장만 어둡게(펫 · 기술은 밝게): 바닥 바로 위에 한 겹
  const solo = () => !!U && U.mine && U.out < 0 && low() && U.t > .24 && U.t < .9;
  function dim() {
    if (solo()) return; // 장면이 덮는 동안은 hero가 한 번에 칠한다
    const a = dimAt(); if (a <= 0) return; const { W, H } = size(), D = LOOK[U.el] || LOOK.star;
    ctx.globalAlpha = 1; ctx.fillStyle = `rgba(${D.dark},${(.8 * a).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  }
  // 바닥 위 · 펫 아래: 상대 필살기가 닿는 자리
  function under(tt) {
    if (!U) return; const q = U.out;
    if (!U.mine && q < 0 && !U.plain) {
      // 상대가 노리는 부채꼴(규칙의 ±35°)을 바닥에: 짧게 깜빡
      const g = Math.min(1, U.t / .25), L = 60 * size().U, a = Math.atan2(U.ny, U.nx);
      ctx.save(); ctx.translate(U.from.x, U.from.y); ctx.scale(1, size().tilt); ctx.globalAlpha = .2 + .1 * Math.sin(U.t * 16); ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L * easeOut(g), a - .61, a + .61); ctx.closePath(); ctx.fill(); ctx.globalAlpha = .75; ctx.lineWidth = 2; ctx.strokeStyle = '#fecdd3'; ctx.stroke(); ctx.restore();
    }
  }
  // 펫 위: 터지기 직전 0.22초, 펫 → 상대로 기술이 간다(속성마다 다르다)
  function over(tt) {
    if (!U || U.plain) return; const el = U.el, q = U.out, at = U.to, t = U.t, k = U.mine ? 1 : .55;
    if (!at) return;
    const fly01 = clamp((t - .98) / .22, 0, 1);
    if (q < 0 && t > .98) {
      const x = lerp(U.from.x, at.x, fly01), y = lerp(U.from.y, at.y, fly01) - 24 - Math.sin(fly01 * Math.PI) * 40 * k, a = Math.atan2(at.y - U.from.y, at.x - U.from.x);
      if (el === 'flame') { ctx.save(); ctx.translate(x, y); ctx.rotate(a); img('streak', -60 * k, 0, 230 * k, 96 * k); ctx.rotate(-HALF); for (let i = -1; i < 2; i++) flame(i * 16 * k, 20 * k, 66 * k, 130 * k, t, i + 9); ctx.restore(); add(true); glow(x, y, 44 * k, '255,220,140', 1); add(false); }
      else if (el === 'toxic') { const s = lerp(40, 176, easeIn(fly01)) * k, w = 1 + .1 * Math.sin(t * 30); ctx.save(); ctx.translate(x, y); ctx.scale(w, 2 - w); img('bubble', 0, 0, s, undefined, 0, .92); ctx.restore(); }
      else if (el !== 'star') fly(el, fly01, x, y, a, at, k, t);
      else { for (let i = 0; i < 5; i++) { const g = i / 5 * TAU + t * 3, r = 60 * (1 - fly01) * k; img('star', at.x + Math.cos(g) * r, at.y - 150 * k + Math.sin(g) * r * .5, (30 + 60 * fly01) * k, undefined, t * 5 + i, fly01); } }
    }
    ctx.globalAlpha = 1;
  }
  // 화면에 붙는 층: 내 펫이 크게 나오는 장면 · 기술 이름
  function hero(tt) {
    if (!U || !U.mine) return; const { W, H } = size(), el = U.el, D = LOOK[el] || LOOK.star, p = pets.get('me'), still = U.still, t = still && U.out < 0 ? .7 : U.t;
    if (U.out >= 0 && still) return;
    if (U.out >= 0) { const f = U.plain ? 0 : .5 * (1 - U.out / .14); if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = `rgb(${D.flash})`; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } return; }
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
  return { pace, bake, blit, qz, flush, get bakePx() { return bakePx; }, ultIn, ultOut, update, dim, under, over, hero, hidden, swell, word: () => LOOK, get on() { return !!U; }, get solo() { return solo(); }, ink: el => (LOOK[el] || LOOK.star).ink, foeAura: who => U && !U.mine && who === U.who && U.out < 0 ? { el: U.el, t: U.t } : null, flame, bubbles, winIn, winUnder, winOver, get won() { return !!V; } };
}
