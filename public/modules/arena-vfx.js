// V13.287 펫 아레나 스킬 그림(움직이는 그림 한 장 vfx-<속성>.webp를 잘라 찍기). arena-stage.js가 판마다 한 번 만든다. 보기만의 것이라 판정 · 서버를 모른다.
//   네 단계: 예비(모이는 소용돌이) → 발사(입에서 이어지는 줄기 · 덩이) → 맞음(섬광 · 덩어리 터짐 · 솟는 기둥 · 바닥 고리) → 자국(달아오른 금 · 남은 불 · 물웅덩이).
//   렉 방지: 그림은 docs/arena-vfx-bake.py로 미리 구운 한 장이라 싸우는 동안 새 캔버스 · 그러데이션 · 흐림이 없다. 줄기 하나 = 잘라 찍기 몇 번.
//   그림이 아직 안 왔거나 없는 속성은 has()가 false → arena-fx-art.js의 예전 연출이 그대로 나온다.
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const out3 = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
export const VFX_ELS = ['flame', 'water', 'star'];
// 칸 자리(docs/arena-vfx-bake.py bake()와 같다): [x, y, 너비, 높이, 한 줄 칸 수, 장 수]
export const CELLS = { stream: [0, 0, 512, 144, 2, 8], burst: [0, 576, 256, 256, 4, 8], pillar: [0, 1088, 170, 320, 6, 6], ball: [0, 1408, 160, 112, 6, 6], ring: [0, 1520, 256, 256, 1, 1], scar: [256, 1520, 192, 192, 1, 1], hot: [448, 1520, 192, 192, 1, 1], bit: [640, 1520, 64, 64, 2, 4], swirl: [768, 1520, 256, 256, 1, 1] };
// 칸마다 그림이 있는 자리(왼 · 위 · 오른 · 아래, 32등분, 0~w). 투명한 여백은 칠하지 않는다. docs/arena-vfx-ink.py가 다시 적는다.
export const INK = {
  flame: { burst: '32sr11vu12tt00vu00vu00vu00vt00vt', pillar: '10vw20sw00uw20uw20sw20vw', ball: '03vu02vu04vu03vu02vv03vu', ring: '00ww', scar: '20wt', hot: '25tq', bit: '38wn43vu51qs21ss', swirl: '12uv' },
  water: { burst: '77qq54st33tt01vw00ww01ww12ww13ww', pillar: '20tw20vw10vw20vw10vw20uw', ball: '04vs04vs04vs04vs04vs04vs', ring: '00ww', scar: '30vt', hot: '30vt', bit: '63qq51rr40ss20uu', swirl: '12uv' },
  star: { burst: '67qq44sr23tt22uu01vv01wv11vv21vv', pillar: '50uw30sw60rw50sw50rw50qw', ball: '05wu04wt05wr05wu02wr01us', ring: '00ww', scar: '20wt', hot: '25tq', bit: '22uu44ss22uu22uu', swirl: '12uv' }
};
export const SHEET = { w: 1024, h: 1776 };
const HIT = [0, 116, 210, 322], HIT_T = [0, .3, .44, .64];
const BOLT = [[4.4, '#1d1270', .9], [2.9, '#5b4bff', 1], [1.7, '#ffd23f', 1], [.8, '#ffffff', 1]];

export function createVfx({ ctx, art, tint, rgb, pal, lite, tilt, addFx, addSmoke, stampCell, petAt, top, clock, screen }) {
  const pics = {}, sheet = el => pics[el] || (VFX_ELS.includes(el) ? (pics[el] = art(`vfx-${el}`) || undefined) : null);
  const src = (el, kind, f) => { const im = sheet(el), [x, y, w, h, cols, n] = CELLS[kind], i = ((f | 0) % n + n) % n, k = im.width / SHEET.w; return [im, (x + i % cols * w) * k, (y + (i / cols | 0) * h) * k, w * k, h * k]; };
  // 이번 화면에 칠한 넓이(화면 몇 장). 바닥 쪽(빛 · 고리 · 기둥)은 FLOOR_CAP, 모두 합쳐 ALL_CAP에 다가가면 새로 겹치는 것부터 옅어지다 빠진다.
  const FLOOR_CAP = .75, ALL_CAP = 1.6; let used = 0, full = 1;
  const room = (px, cap) => { const k = clamp((cap - used) / (cap * .25), 0, 1); if (k > .05) used += px / full; return k > .05 ? k : 0; };
  // 칸 하나를 가운데(x, y)에. 그림이 있는 자리만 잘라 찍는다(옆 칸이 묻어나지 않게 한 점 안쪽).
  const cell = (el, kind, f, x, y, w, h, rot = 0, a = 1, flip = 1, cap = ALL_CAP) => {
    if (a <= .01 || w < 1 || h < 1) return; const [im, sx, sy, sw, sh] = src(el, kind, f), B = INK[el][kind], n = B.length / 4, o = (((f | 0) % n + n) % n) * 4, x0 = parseInt(B[o], 36) / 32, y0 = parseInt(B[o + 1], 36) / 32, x1 = parseInt(B[o + 2], 36) / 32, y1 = parseInt(B[o + 3], 36) / 32, dw = (x1 - x0) * w, dh = (y1 - y0) * h;
    const m = room(dw * dh * (kind === 'ring' || kind === 'hot' ? tilt * .66 : 1), cap); if (!m) return; ctx.globalAlpha = Math.min(1, a) * m;
    const ax = sx + x0 * sw + 1, ay = sy + y0 * sh + 1, aw = (x1 - x0) * sw - 2, ah = (y1 - y0) * sh - 2, bx = (x0 - .5) * w, by = (y0 - .5) * h;
    if (!rot && flip > 0) { ctx.drawImage(im, ax, ay, aw, ah, x + bx, y + by, dw, dh); return; }
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (flip < 0) ctx.scale(-1, 1); ctx.drawImage(im, ax, ay, aw, ah, bx, by, dw, dh); ctx.restore();
  };
  // 바닥에 비치는 색 빛(납작한 원). 큰 빛 하나가 비치는 동안 그 안의 작은 빛은 그 세기만큼 뺀다 → 겹쳐 칠하는 넓이가 늘지 않는다.
  let cover = null, coverT = -1, ultT = -9;
  const light = (el, x, y, R, a, main = 0) => {
    const now = clock(); if (!main) a *= clamp((now - ultT - .7) / .35, 0, 1); if (lite() || a <= .02) return; // 필살기 동안은 필살기 빛 하나만 if (now - coverT > .05) cover = null;
    if (cover && R < cover.R && Math.hypot(x - cover.x, y - cover.y) < cover.R * .85) { a *= 1 - Math.min(1, cover.a * 1.25); if (a < .08) return; } else if (R > 90) { cover = { x, y, R, a }; coverT = now; }
    const h = tilt * .62, m = room(R * R * 4 * h, FLOOR_CAP); if (!m) return; ctx.globalAlpha = Math.min(1, a) * m; ctx.drawImage(tint('glow', rgb(pal(el).c1)), x - R, y - R * h, R * 2, R * 2 * h);
  };
  // 땅에서 솟는 기둥: 밑동이 (x, y)
  const column = (el, f, x, y, w, h, k, a = 1, flip = 1) => { if (k <= 0) return; cell(el, 'pillar', f, x, y - h * k * .47, w, h * k, 0, a, flip); };

  /* ---------- 줄기: 점들을 따라 그림을 가늘게 잘라 이어 붙인다(휘어도 끊기지 않게 자른 칸마다 방향을 조금씩 튼다) ---------- */
  //   at(s): 0(입) ~ 1(끝)의 자리. u0 ~ 1만 그린다(쏘기가 끝나면 입 쪽부터 떨어져 나간다).
  const P0 = { x: 0, y: 0 }, P1 = { x: 0, y: 0 };
  function hose(el, at, f, H, a = 1, n = 8, u0 = 0, flip = 1) {
    if (a <= .01 || H < 2) return; const [im, sx, sy, sw, sh] = src(el, 'stream', f); n = lite() ? Math.ceil(n / 2) : n; const lap = H * .035;
    ctx.globalAlpha = Math.min(1, a);
    for (let i = 0; i < n; i++) {
      const s0 = lerp(u0, 1, i / n), s1 = lerp(u0, 1, (i + 1) / n); at(s0, P0); at(s1, P1);
      const dx = P1.x - P0.x, dy = P1.y - P0.y, L = Math.hypot(dx, dy); if (L < .3) continue; const c = dx / L, s = dy / L;
      const w = (s1 - s0) * sw, ex = i ? lap : 0, k = u0 > 0 ? Math.min(1, .3 + i * .24) : 1; used += L * H * k / full; // 끊긴 뿌리는 뾰족하게
      ctx.save(); ctx.transform(c, s, -s * flip, c * flip, P0.x, P0.y); ctx.drawImage(im, sx + s0 * sw - ex / L * w, sy + 1, Math.max(1, w * (1 + ex / L)), sh - 2, -ex, -H * k / 2, L + ex, H * k); ctx.restore();
    }
  }
  // 입 자리: 펫이 움직이면 줄기의 뿌리도 따라간다.
  function mouth(who, x, y, nx, ny, o) { const p = who && petAt(who), sz = p?.sz || 65; if (p) { x = p.x; y = p.y; } o.x = x + nx * sz * .32; o.y = y - sz * .26 + ny * sz * .2; return o; }
  // 입(지금 바라보는 쪽으로 나감) → 끝: 부드러운 곡선. 펫이 돌거나 움직이면 휜다.
  const M = { x: 0, y: 0 };
  function curve(who, x, y, nx, ny, hx, hy) {
    mouth(who, x, y, nx, ny, M); const x0 = M.x, y0 = M.y, L = Math.hypot(hx - x0, hy - y0), p = who && petAt(who); let fx = nx, fy = ny;
    if (p?.fx != null) { const d = p.fx * nx + p.fy * ny; if (d > -.2) { fx = lerp(nx, p.fx, .8); fy = lerp(ny, p.fy, .8); } }
    const cx = x0 + fx * L * .5, cy = y0 + fy * L * .5;
    return (s, o) => { const q = 1 - s; o.x = q * q * x0 + 2 * q * s * cx + s * s * hx; o.y = q * q * y0 + 2 * q * s * cy + s * s * hy; };
  }
  /* ---------- 번개 줄: 그릴 때마다 지그재그를 새로 정한다. 선 하나를 굵기만 바꿔 네 번 → 가까이서도 또렷하다 ---------- */
  function zig(x0, y0, x1, y1, amp, n) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L; ctx.moveTo(x0, y0); for (let i = 1; i < n; i++) { const t = i / n, o = (rnd() - .5) * 2 * amp * L * Math.sin(Math.PI * Math.min(1, t * 1.2 + .1)); const x = lerp(x0, x1, t) + nx * o, y = lerp(y0, y1, t) + ny * o; ctx.lineTo(x, y); if (i % 4 === 2 && !lite()) { const b = rr(.08, .16) * L, g = Math.atan2(y1 - y0, x1 - x0) + rr(-1, 1); ctx.lineTo(x + Math.cos(g) * b, y + Math.sin(g) * b); ctx.moveTo(x, y); } } ctx.lineTo(x1, y1); }
  function stroke(w, a) { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const [k, c, o] of BOLT) { ctx.globalAlpha = a * o; ctx.lineWidth = w * k; ctx.strokeStyle = c; ctx.stroke(); } }

  // 튀는 덩어리(불똥 · 물방울 · 별 조각): 효과 한 칸 안에서 한꺼번에
  function chunks(at, el, n, pow, size) {
    n = lite() ? Math.ceil(n / 2) : n; const L = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + rr(-.3, .3), v = pow * rr(.5, 1); return { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - pow * .55, s: size * rr(.6, 1.25), r: rr(-7, 7), d: rr(.45, .8), k: i }; }), g = el === 'star' ? 90 : 620;
    addFx(.8, t => { for (const p of L) { if (t > p.d) continue; const s = p.s * (1 - .55 * t / p.d); cell(el, 'bit', p.k, at.x + p.vx * t, at.y + p.vy * t + g * t * t / 2, s, s, el === 'water' ? 0 : p.r * t, 1); } });
  }
  /* ---------- 자국: 판 끝까지 남는 어두운 얼룩 + 잠깐 달아오른 금(또는 물결) + 남은 불 · 김 ---------- */
  function residue(at, el, R, sec) {
    const rot = rr(-.6, .6), [im, sx, sy, sw, sh] = src(el, 'scar', 0); stampCell(im, sx, sy, sw, sh, at, R * 2, R * 2, rot, el === 'water' ? .75 : .85, 2);
    const fires = el !== 'flame' ? [] : Array.from({ length: lite() ? 2 : Math.round(1 + R / 21) }, (_, i) => { const a = i * 2.4 + rot, d = R * rr(.15, .72); return { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d * tilt * .8, h: rr(.55, 1) * (22 + R * .28), p: i * 1.7, e: rr(.7, 1) }; }).sort((a, b) => a.y - b.y);
    addFx(sec, (t, q) => {
      const a = q < .12 ? q / .12 : 1 - (q - .12) / .88, beat = .8 + .2 * Math.sin(t * 11); if (R > 60) light(el, at.x, at.y, R * 1.25, a * .55 * beat);
      ctx.save(); ctx.translate(at.x, at.y); ctx.scale(1, tilt); cell(el, 'hot', 0, 0, 0, R * 2 * (el === 'water' ? .75 + .45 * q : 1), R * 2 * (el === 'water' ? .75 + .45 * q : 1), rot, a * (el === 'star' ? .6 + .4 * rnd() : beat)); ctx.restore();
      for (const f of fires) { const k = clamp((f.e - q) / .25, 0, 1) * Math.min(1, t / .12); if (k > 0) column('flame', t * 15 + f.p, f.x, f.y, f.h * .74, f.h * 1.5, k, 1, f.p % 2 > 1 ? -1 : 1); }
    }, 0, .26); // 자국은 터짐이 걷힐 때부터
    if (el === 'water') addSmoke(at.x, at.y - 6, 3, 2, 14, R * .5); else if (el === 'flame') addSmoke(at.x, at.y - 14, 3, 0, 13, R * .4);
  }

  const live = new Map(); // 날아가는 줄기의 끝(쏜 펫 + 갈래마다 하나, 끝나면 0.26초 만에 떨어져 나간다)
  const V = {
    has: el => !!sheet(el),
    names: els => [...els].filter(e => VFX_ELS.includes(e)).map(e => `vfx-${e}`),
    // 화면을 그리기 시작할 때마다: 칠한 넓이를 0부터
    frame() { used = 0; full = screen() || 1; },
    clear() { live.clear(); cover = null; ultT = -9; },
    // 예비: 바깥에서 입으로 빨려 드는 소용돌이 + 바닥 빛. big 1 기술 · 2 필살기
    charge(who, at, el, sec, big = 1, nx = 0, ny = 0) {
      const S = big > 1 ? 250 : 132, dir = rnd() < .5 ? -1 : 1, O = { x: 0, y: 0 };
      addFx(sec + .06, (t, q) => { const p = petAt(who), x = p?.x ?? at.x, y = p?.y ?? at.y; light(el, x, y, S * .62, .85 * Math.min(1, q * 2)); }, 0);
      addFx(sec, (t, q) => {
        mouth(who, at.x, at.y, nx, ny, O); const k = big > 1 ? 1 : 1 - q * .55, a = Math.min(1, q * 5);
        for (let i = lite() ? 1 : 0; i < 2; i++) { const u = (q * (big > 1 ? 3 : 1.6) + i * .5) % 1; cell(el, 'swirl', 0, O.x, O.y, S * k * (1.15 - .75 * u), S * k * (1.15 - .75 * u), dir * (t * 9 + i * 1.3), a * Math.sin(Math.PI * Math.min(1, u * .9 + .1))); }
        const b = (big > 1 ? 96 : 52) * (.35 + .65 * q); cell(el, 'burst', q > .8 ? 1 : 0, O.x, O.y, b * 1.5, b * 1.5, t * 6, a);
      });
    },
    // 강해지기 · 지키기: 발밑에서 고리가 퍼지고 둘레로 기운이 솟는다(펫 뒤 · 앞 두 겹)
    buff(who, el) {
      addFx(.7, (t, q) => { const p = petAt(who); if (!p) return; const R = 40 + 34 * out3(q); light(el, p.x, p.y + 4, 92, 1 - q); ctx.save(); ctx.translate(p.x, p.y + 6); ctx.scale(1, tilt * .62); cell(el, 'ring', 0, 0, 0, R * 2, R * 2, q * 2, 1 - q * q); ctx.restore(); for (let i = 0; i < 3; i++) column(el, t * 18 + i * 2, p.x + (i - 1) * 27, p.y + 2 - (i === 1 ? 8 : 0), 40, 92, back(clamp((q - i * .05) / .25, 0, 1)), 1 - clamp((q - .55) / .45, 0, 1), i % 2 ? -1 : 1); }, 0);
      addFx(.6, (t, q) => { const p = petAt(who); if (p) for (const s of [-1, 1]) column(el, t * 18 + s, p.x + s * 24, p.y + 13, 26, 48, back(Math.min(1, q / .25)), .9 * (1 - clamp((q - .5) / .5, 0, 1)), s); });
    },
    // 쏘는 순간 입 앞 섬광
    muzzle(at, nx, ny, el, who, big = 0) { const s = big ? 170 : 74, O = { x: 0, y: 0 }, r = rnd() * TAU; addFx(big ? .2 : .13, (t, q) => { mouth(who, at.x, at.y, nx, ny, O); cell(el, 'burst', q * 2, O.x, O.y, s * (.8 + .4 * q), s * (.8 + .4 * q), r, 1 - q * q * .6); }); },
    // 날아가는 공격. 평타는 덩이 하나, 기술은 입에서 이어지는 줄기 + 덩이(맞는 자리는 규칙의 덩이 그대로).
    shot(x, y, d, ang, el, skill, tt, foe, from, key) {
      const w = d * (skill ? 3.4 : 2.5), f = tt * 20;
      light(el, x, y + 4, w * .5, skill ? .8 : .6);
      if (skill) { let o = live.get(key); if (!o) { o = { t0: tt, x0: x, y0: y }; live.set(key, o); } Object.assign(o, { el, from, x, y: y - 14, nx: Math.cos(ang), ny: Math.sin(ang), H: d * 2.7, at: tt, k: 1 }); V.trail(o, tt); }
      cell(el, 'ball', f, x - Math.cos(ang) * w * .19, y - 14 - Math.sin(ang) * w * .19, w, w * .7, ang);
      if (foe) { ctx.globalAlpha = .9; ctx.lineWidth = 2; ctx.strokeStyle = '#fb7185'; ctx.beginPath(); ctx.arc(x, y - 14, d * .62, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    },
    trail(o, tt) { const grow = Math.min(1, (tt - o.t0) / .1); hose(o.el, curve(o.from, o.x0, o.y0, o.nx, o.ny, o.x, o.y), tt * 24, o.H * (.45 + .55 * grow) * (.35 + .65 * o.k), o.k ** .6, 11, 1 - o.k); if (o.el === 'star' && !lite()) { mouth(o.from, o.x0, o.y0, o.nx, o.ny, M); ctx.beginPath(); zig(M.x, M.y, o.x, o.y, .09, 9); stroke(1.9 * o.k, o.k); } },
    // 덩이가 맞거나 사라진 줄기: 입 쪽부터 떨어지며 끝으로 빨려 간다
    ends(tt, stop) { for (const [k, o] of live) { if (o.at === tt) continue; const age = tt - o.at; if (age > .26 || age < 0) { live.delete(k); continue; } o.k = 1 - age / .26; V.trail(o, tt); } },
    // 불 뿜기(이어지는 부채꼴): 돌면 먼저 나간 불은 예전 쪽으로 가고 뿌리만 돈다 → 휘어진다.
    breath(p, x, y, ang, len, tt) {
      const h = p.hist ||= []; if (!h.length || tt - h[h.length - 1][0] > .3) { h.length = 0; p.hist0 = tt; } h.push([tt, ang]); while (h.length > 2 && tt - h[0][0] > .3) h.shift();
      const angAt = s => { const w = tt - s * .24; for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= w) { const [a, b] = [h[i - 1], h[i]]; return lerp(a[1], b[1], clamp((w - a[0]) / (b[0] - a[0] || 1), 0, 1)); } return h[0][1]; };
      const nx = Math.cos(ang), ny = Math.sin(ang), sz = p.sz || 65, x0 = x + nx * sz * .3, y0 = y - sz * .26 + ny * sz * .18, g = out3(clamp((tt - p.hist0) / .2, 0, 1)), sway = .05 * Math.sin(tt * 9), R = len * 1.08 * g, at = (s, o) => { const a = angAt(s) + sway * s; o.x = x0 + Math.cos(a) * R * s; o.y = y0 + Math.sin(a) * R * s; };
      light('flame', x0 + nx * R * .55, y0 + ny * R * .55 + 16, R * .72, .85);
      if (!lite()) hose('flame', at, tt * 19 + 3, len * 1.12, .72, 9, 0, -1);
      hose('flame', at, tt * 25, len * .92, 1, 12);
      ctx.globalAlpha = 1;
    },
    // 굵은 줄기 한 번(물대포 · 번개 연쇄 · 필살기 광선): 뻗고 → 흐르고 → 입 쪽부터 끊겨 나간다
    jet(who, from, len, ang, el, H, sec) {
      const nx = Math.cos(ang), ny = Math.sin(ang), hx = from.x + nx * len, hy = from.y + ny * len - 14, ph = rnd() * 8, X = { x: 0, y: 0 };
      addFx(sec, (t, q) => { const g = out3(Math.min(1, t / .11)); for (const s of [.3, .9]) light(el, from.x + nx * len * s * g, from.y + ny * len * s * g, H * .8, .72 * (1 - q * q)); }, 0);
      addFx(sec, (t, q) => {
        const g = out3(Math.min(1, t / .11)), cut = clamp((q - .62) / .38, 0, 1), at0 = curve(who, from.x, from.y, nx, ny, hx, hy), at = (s, o) => at0(s * g, o), W = H * (1 + .05 * Math.sin(t * 46)) * (1 - .45 * cut), a = 1 - cut * cut;
        hose(el, at, t * 26 + ph, W, a, 13, cut * .85);
        if (el === 'star') { at(cut * .85, X); const x0 = X.x, y0 = X.y; at(1, X); for (let i = lite() ? 1 : 0; i < 2; i++) { ctx.beginPath(); zig(x0, y0, X.x, X.y, i ? .10 : .17, 11); stroke(H * (i ? .034 : .022), a); } }
        at(1, X); const s = Math.min(112, H * 1.25) * (1 + .1 * Math.sin(t * 38)); if (cut < 1) cell(el, 'burst', 2 + (t * 20) % 2, X.x, X.y, s, s, ph + ((t * 20) | 0) * 1.9, a);
      });
      V.muzzle(from, nx, ny, el, who, 1);
    },
    arc(from, to) { addFx(.3, (t, q) => { ctx.beginPath(); zig(from.x, from.y - 12, to.x, to.y - 12, .16, 9); stroke(4.2 * (1 - q * .6), 1 - q * q); }); },
    // 맞음: 흰 섬광 → 덩어리 터짐(1 평타 · 2 기술 · 3 필살) + 바닥을 훑는 고리
    hit(at, el, n = 1, k = 1) {
      const s = HIT[n] * k, r = n > 1 ? 0 : rnd() * TAU, flip = rnd() < .5 ? -1 : 1;
      addFx(HIT_T[n], (t, q) => { const u = 1 - (1 - q) ** 1.35, g = .82 + .18 * out3(q); cell(el, 'burst', u * 6.99, at.x, at.y - (n > 1 ? 10 : 6), s * g, s * g, r, 1, flip); });
      if (n > 1) addFx(.36, (t, q) => { const u = out3(q), R = s * (.25 + (n > 2 ? .34 : .5) * u); light(el, at.x, at.y + 6, s * (n > 2 ? .5 : .62), .95 * (1 - q)); ctx.save(); ctx.translate(at.x, at.y + 8); ctx.scale(1, tilt * .66); cell(el, 'ring', 0, 0, 0, R * 2, R * 2, r + q, q < .4 ? 1 : 1 - (q - .4) / .6, 1, FLOOR_CAP); ctx.restore(); }, 0);
      chunks({ x: at.x, y: at.y - 8 }, el, [0, 4, 9, 14][n], [0, 150, 250, 340][n], [0, 17, 24, 32][n]);
    },
    // 맞은 자리에서 솟는 기둥(펫 뒤에 그려 펫이 보인다) + 자국
    erupt(at, el, n = 2) {
      const h = n > 2 ? 270 : 160, w = h * .56, sec = n > 2 ? .8 : .5, ph = rnd() * 6;
      addFx(sec, (t, q) => { const k = back(Math.min(1, q / .28)), o = clamp((q - .6) / .4, 0, 1); column(el, t * 17 + ph, at.x, at.y + 12, w * (1 - o * .55), h, k * (1 + o * .12), 1 - o * o); if (el === 'star') { ctx.beginPath(); zig(at.x + rr(-14, 14), at.y - h * 1.5, at.x, at.y + 6, .12, 10); stroke(n > 2 ? 5 : 3.4, 1 - o); } }, 0, el === 'star' ? .03 : .1); // 터짐이 퍼진 다음에 솟는다(한 화면에 몰아 칠하지 않게)
      residue(at, el, n > 2 ? 84 : 50, n > 2 ? 1.9 : 1.15);
    },
    // 하늘에서 떨어지는 불덩이
    meteor(at, sec, mini, im) {
      const s = mini ? 120 : 230, a0 = Math.atan2(330, -120);
      addFx(sec, (t, q) => { const p = q * q; light('flame', at.x, at.y, (mini ? 60 : 120) * (.4 + .6 * p), .3 + .65 * p); }, 0);
      addFx(sec, (t, q) => { const p = q * q * (.6 + .4 * q), x = at.x + 120 * (1 - p), y = at.y - 330 * (1 - p) - 6, k = .6 + .4 * p; cell('flame', 'ball', t * 20, x - Math.cos(a0) * s * .19 * k, y - Math.sin(a0) * s * .19 * k, s * k * 1.25, s * k * .88, a0); if (im && !mini) { const m = s * .42 * k; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 1; ctx.drawImage(im, -m * .62, -m * .62, m * 1.1, m * 1.1); ctx.restore(); } });
    },
    blast(at, el, R) { ultT = clock(); addFx(.9, (t, q) => light(el, at.x, at.y, 160, 1 - q * q, 1), 0); V.hit(at, el, 3, clamp(R / 100, .8, 1)); V.erupt(at, el, 3); addSmoke(at.x, at.y - 20, 6, 0, 22, R * .5); },
    // 필살기 마무리: 속성마다 경기장을 덮는 큰 장면
    ult(at, el, from) {
      const x = at.x, y = at.y, few = lite(); ultT = clock();
      if (el === 'flame') { // 화염 폭풍: 불기둥이 차례로 솟아 둘레를 감싼다
        const L = [[-78, -30, 1, 0], [80, -24, 1.02, .06], [-50, 36, .84, .14], [58, 42, .88, .2]].slice(0, few ? 2 : 4);
        addFx(1.35, (t, q) => { light('flame', x, y, 180, 1 - q * q, 1); }, 0);
        for (const [i, [dx, dy, k, d]] of L.entries()) addFx(1.15, (t, q) => { const o = clamp((q - .62) / .38, 0, 1); column('flame', t * 18 + i * 2, x + dx * (1 + .12 * Math.sin(t * 5 + i)), y + dy, 124 * k * (1 - .5 * o), 256 * k, back(Math.min(1, q / .2)), (1 - o * o) * (dy > 0 ? .9 : 1), i % 2 ? -1 : 1); }, dy > 0 ? 1 : 0, d);
        for (const [dx, dy] of [[-74, -30], [76, -24]]) residue({ x: x + dx, y: y + dy }, 'flame', 48, 2.2);
      } else if (el === 'water') { // 대해일: 물 벽이 쏜 쪽에서 밀려와 맞은 자리를 지나간다
        const dx0 = x - from.x, dy0 = y - from.y, D = Math.hypot(dx0, dy0) || 1, nx = dx0 / D, ny = dy0 / D, n = few ? 3 : 5, go = [];
        for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; go.push({ o: o * 58, k: 1 - Math.abs(o) * .13, l: Math.abs(o) * .05 }); }
        addFx(1.1, (t, q) => { const s = lerp(-90, 120, out3(q)); light('water', x + nx * s, y + ny * s, 180, 1 - q * q, 1); }, 0);
        for (const [i, w] of go.entries()) { const front = -nx * w.o > 0 || (Math.abs(nx) < .2 && ny > 0); addFx(1.05, (t, q) => { const u = clamp((q - w.l) / (1 - w.l), 0, 1), s = lerp(-95, 125, out3(u)), o = clamp((u - .55) / .45, 0, 1); column('water', t * 17 + i * 1.6, x + nx * s - ny * w.o, y + ny * s + nx * w.o * tilt + 14, 118 * w.k, 204 * w.k * (1 - .5 * o), back(Math.min(1, u / .2)), 1 - o * o, i % 2 ? -1 : 1); }, front ? 1 : 0); }
        residue({ x: x + nx * 40, y: y + ny * 40 }, 'water', 96, 2.6); addSmoke(x, y - 20, 6, 2, 24, 70);
      } else { // 별똥별 낙하 → 하늘에서 큰 번개가 차례로 내리꽂힌다
        const L = [[0, 0, 0], [-82, -26, .1], [80, -10, .2], [-34, 44, .3], [50, 48, .4]].slice(0, few ? 3 : 5);
        addFx(1.1, (t, q) => { light('star', x, y, 180, (1 - q * q) * (.6 + .4 * rnd()), 1); }, 0);
        for (const [i, [dx, dy, d]] of L.entries()) {
          addFx(.34, (t, q) => { const bx = x + dx, by = y + dy, up = Math.min(by - 330, top()); ctx.beginPath(); zig(bx + rr(-40, 40), up, bx, by, .07, 15); stroke((i ? 6 : 9) * (1 - q * .5), q < .6 ? 1 : 1 - (q - .6) / .4); if (!few) { ctx.beginPath(); zig(bx + rr(-60, 60), up, bx + rr(-10, 10), by, .1, 12); stroke(2.6, 1 - q); } }, 1, d);
          if (i) addFx(.36, (t, q) => cell('star', 'burst', q * 7.99, x + dx, y + dy - 6, 156, 156, i), 1, d);
        }
        for (const [dx, dy] of [[-82, -26], [80, -10]]) residue({ x: x + dx, y: y + dy }, 'star', 46, 2);
      }
    },
    // 두 번째 필살기: 내 둘레 원 · 일직선
    round(at, el, R) {
      const n = lite() ? 6 : 10; addFx(.8, (t, q) => { const u = out3(q); light(el, at.x, at.y, R * 1.2, 1 - q); ctx.save(); ctx.translate(at.x, at.y); ctx.scale(1, tilt); cell(el, 'ring', 0, 0, 0, R * 2.5 * (.2 + .8 * u), R * 2.5 * (.2 + .8 * u), q, 1 - q * q); ctx.restore(); }, 0);
      for (const front of [0, 1]) addFx(.95, (t, q) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, s = Math.sin(a); if ((s > 0 ? 1 : 0) !== front) continue; const u = clamp((q - .06) / .22, 0, 1), o = clamp((q - .6) / .4, 0, 1); column(el, t * 17 + i * 1.7, at.x + Math.cos(a) * R * .8, at.y + s * R * .8 * tilt + 10, 78 * (1 - o * .5), 146, back(u) * (u > 0 ? 1 : 0), 1 - o * o, i % 2 ? -1 : 1); } }, front);
      residue(at, el, 92, 2.4);
    },
    line(from, len, w, ang, el, who) { const nx = Math.cos(ang), ny = Math.sin(ang), n = lite() ? 3 : 5; for (let i = 0; i < n; i++) { const s = (i + .8) / n, p = { x: from.x + nx * len * s, y: from.y + ny * len * s }; addFx(.7, (t, q) => { const o = clamp((q - .5) / .5, 0, 1); column(el, t * 17 + i * 2, p.x, p.y + 10, 92 * (1 - o * .5), 168, back(Math.min(1, q / .25)), 1 - o * o, i % 2 ? -1 : 1); }, 0, .06 + i * .05); } residue({ x: from.x + nx * len * .6, y: from.y + ny * len * .6 }, el, 70, 2.2); }
  };
  return V;
}
