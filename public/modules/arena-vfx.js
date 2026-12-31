// V13.287 펫 아레나 스킬 그림(움직이는 그림 한 장 vfx-<속성>.webp를 잘라 찍기). arena-stage.js가 판마다 한 번 만든다. 보기만의 것이라 판정 · 서버를 모른다.
//   네 단계: 예비(모이는 소용돌이) → 발사(입에서 이어지는 줄기 · 덩이) → 맞음(섬광 · 덩어리 터짐 · 솟는 기둥 · 바닥 고리) → 자국(달아오른 금 · 남은 불 · 물웅덩이).
//   속성마다 움직임이 다르다: 얼음 · 바위는 바닥을 따라 차례로 솟고, 풀은 덩굴이 땅을 뚫고 감고, 독은 끓어오르고, 바람은 회오리로 빨아들이고, 별은 번개 기둥과 별똥별.
//   렉 방지: 그림은 docs/arena-vfx-bake.py · arena-vfx-bake2.py로 미리 구운 한 장이라 싸우는 동안 새 캔버스 · 그러데이션 · 흐림이 없다. 줄기 하나 = 잘라 찍기 몇 번.
//   그림이 아직 안 왔거나 없는 속성은 has()가 false → arena-fx-art.js의 예전 연출이 그대로 나온다.
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const out3 = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
export const VFX_ELS = ['flame', 'water', 'star', 'leaf', 'ice', 'toxic', 'earth', 'wind'];
// 칸 자리(docs/arena-vfx-bake.py bake()와 같다): [x, y, 너비, 높이, 한 줄 칸 수, 장 수]
export const CELLS = { stream: [0, 0, 512, 144, 2, 8], burst: [0, 576, 256, 256, 4, 8], pillar: [0, 1088, 170, 320, 6, 6], ball: [0, 1408, 160, 112, 6, 6], ring: [0, 1520, 256, 256, 1, 1], scar: [256, 1520, 192, 192, 1, 1], hot: [448, 1520, 192, 192, 1, 1], bit: [640, 1520, 64, 64, 2, 4], swirl: [768, 1520, 256, 256, 1, 1], lamp: [640, 1648, 128, 128, 1, 1] };
// 칸마다 그림이 있는 자리(왼 · 위 · 오른 · 아래, 32등분, 0~w). 투명한 여백은 칠하지 않는다. docs/arena-vfx-ink.py가 다시 적는다.
export const INK = {
  flame: { burst: '50rr20wu12tt00vu00vu00vu00vt00vt', pillar: '10vw20sw00uw20uw20sw20vw', ball: '03vu02vu04vu03vu02vv03vu', ring: '00ww', scar: '10ww', hot: '23vu', bit: '38wn43vu51qs21ss', swirl: '12uv', lamp: '22uu' },
  water: { burst: '8aos53rs20ut00wt01ws05wr05wq06wu', pillar: '20tw20vw10vw20vw10vw20uw', ball: '04vs04vs04vs04vs04vs04vs', ring: '00ww', scar: '40ws', hot: '40ws', bit: '63qq51rr40ss20uu', swirl: '12uv', lamp: '22uu' },
  star: { burst: '77pp68qr59qr53rq42qr46uu15qs53ut', pillar: '50tw40rw60rw50rw50rw50qw', ball: '15wt15ws15wr15wu12vr12us', ring: '00wv', scar: '20wt', hot: '25tq', bit: '22uu44ss22uu22uu', swirl: '12uv', lamp: '22uu' },
  leaf: { burst: '21wu43ut22ut00vv00ww00ww00ww00ww', pillar: '11vw01ww31tw21uw21uw31tw', ball: '12wu12wu02wu02wu02wu02wu', ring: '01ww', scar: '30ws', hot: '13sq', bit: '28uo28uo45ts28uo', swirl: '22uu', lamp: '22uu' },
  ice: { burst: '32vt53vt20vw00ww00ww00ww00ww00ww', pillar: '01ww04ww01ww04ww02ww01ww', ball: '05wr05wr05wr05wr05wr05wr', ring: '00wv', scar: '20wt', hot: '34ut', bit: '19un0auq0aut0atv', swirl: '22uu', lamp: '22uu' },
  toxic: { burst: '67pq54st57sq36ur25vs15wu14wv14ww', pillar: '31sw31sw21sw22sw22tw21tw', ball: '03wt02wu03wu03wt24ws04ws', ring: '00ww', scar: '13vu', hot: '75rp', bit: '55rr44ss33tt22uu', swirl: '22uv', lamp: '22uu' },
  earth: { burst: '7apr58su27tt06uu05wu05wt06wt08ww', pillar: '03ww02ww01ww01vw03vw05ww', ball: '04vt14vs05vs04ws04vs05vs', ring: '11vv', scar: '32uu', hot: '23rt', bit: '44tt13vt32us13uu', swirl: '21uu', lamp: '22uu' },
  wind: { burst: '75ro64sq54uq44ur12ut21uu71uu70wu', pillar: '02ww00ww10ww02ww00ww00ww', ball: '02wu02wu02wu02wu02wu02wu', ring: '23ww', scar: '21tu', hot: '24tv', bit: 'c3tt29snc3tt29sn', swirl: '22uv', lamp: '22uu' }
};
export const SHEET = { w: 1024, h: 1776 };
const HIT = [0, 100, 184, 322], HIT_T = [0, .28, .44, .66], REACH = .1; // REACH: 입에서 나온 줄기 끝이 상대에게 닿을 때까지(초). 터짐 · 숫자는 닿는 순간에 나온다(arena.js REACH_MS와 같다);
const BOLT = [[2.3, '#2a1c8f', .5], [1.8, '#7a6bff', .75], [1.3, '#ffe27a', .95], [.85, '#ffffff', 1]]; // 보라 테두리는 얇게, 흰 심지를 굵게

export function createVfx({ ctx, art, tint, rgb, pal, lite, tilt, addFx, addSmoke, stampCell, mk, petAt, top, clock, screen, near }) {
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
    const now = clock(); if (!main) a *= clamp((now - ultT - .7) / .35, 0, 1); if (lite() || a <= .02) return; // 필살기 동안은 필살기 빛 하나만
    if (now - coverT > .05) cover = null;
    if (cover && R < cover.R && Math.hypot(x - cover.x, y - cover.y) < cover.R * .85) { a *= 1 - Math.min(1, cover.a * 1.25); if (a < .08) return; } else if (R > 90) { cover = { x, y, R, a }; coverT = now; }
    const h = tilt * .7; cell(el, 'lamp', 0, x, y, R * 2, R * 2 * h, 0, a, 1, FLOOR_CAP);
  };
  // 땅에서 솟는 기둥: 밑동이 (x, y)
  //   얼음 · 바위는 움직이지 않는 덩어리라 솟을 때 고른 한 장을 끝까지 쓴다.
  const HOLD = { ice: 1, earth: 1 };
  const column = (el, f, x, y, w, h, k, a = 1, flip = 1) => { if (k <= 0) return; if (HOLD[el]) f = Math.round(h) + (flip > 0 ? 0 : 3); cell(el, 'pillar', f, x, y - h * k * .47, w, h * k, 0, a, flip); };

  /* ---------- 줄기: 점들을 따라 그림을 가늘게 잘라 이어 붙인다(휘어도 끊기지 않게 자른 칸마다 방향을 조금씩 튼다) ---------- */
  //   at(s): 0(입) ~ 1(끝)의 자리. u0 ~ 1만 그린다(쏘기가 끝나면 입 쪽부터 떨어져 나간다).
  const P0 = { x: 0, y: 0 }, P1 = { x: 0, y: 0 };
  function hose(el, at, f, H, a = 1, n = 8, u0 = 0, flip = 1) {
    if (a <= .01 || H < 2) return; const [im, sx, sy, sw, sh] = src(el, 'stream', f); n = lite() ? Math.ceil(n / 2) : n; const lap = H * .035;
    ctx.globalAlpha = Math.min(1, a);
    for (let i = 0; i < n; i++) {
      const s0 = lerp(u0, 1, i / n), s1 = lerp(u0, 1, (i + 1) / n); at(s0, P0); at(s1, P1);
      const dx = P1.x - P0.x, dy = P1.y - P0.y, L = Math.hypot(dx, dy); if (L < .3) continue; const c = dx / L, s = dy / L;
      const w = (s1 - s0) * sw, ex = i ? lap : 0, k = u0 > 0 ? Math.min(1, .16 + (i + .5) / n * 1.3) : 1; used += L * H * k / full; // 끊긴 뿌리는 뾰족하게
      ctx.save(); ctx.transform(c, s, -s * flip, c * flip, P0.x, P0.y); ctx.drawImage(im, sx + s0 * sw - ex / L * w, sy + 1, Math.max(1, w * (1 + ex / L)), sh - 2, -ex, -H * k / 2, L + ex, H * k); ctx.restore();
    }
  }
  // 입 자리: 펫이 움직이면 줄기의 뿌리도 따라간다.
  function mouth(who, x, y, nx, ny, o) { const p = who && petAt(who), sz = p?.sz || 65; if (p) { x = p.x; y = p.y; } o.x = x + nx * sz * .32; o.y = y - sz * .26 + ny * sz * .2; return o; }
  // 입(지금 바라보는 쪽으로 나감) → 끝: 부드러운 곡선. 펫이 돌거나 움직이면 휜다.
  const M = { x: 0, y: 0 };
  function curve(who, x, y, nx, ny, hx, hy) {
    mouth(who, x, y, nx, ny, M); const x0 = M.x, y0 = M.y, L = Math.hypot(hx - x0, hy - y0), p = who && petAt(who); let fx = nx, fy = ny;
    if (p?.fx != null) { const d = p.fx * nx + p.fy * ny; if (d > -.2) { fx = lerp(nx, p.fx, .42); fy = lerp(ny, p.fy, .42); } }
    const cx = x0 + fx * L * .5, cy = y0 + fy * L * .5;
    return (s, o) => { const q = 1 - s; o.x = q * q * x0 + 2 * q * s * cx + s * s * hx; o.y = q * q * y0 + 2 * q * s * cy + s * s * hy; };
  }
  /* ---------- 번개 줄: 굵은 흰 줄기 하나 + 가는 가지 3~5개. 씨앗(seed)이 같으면 같은 모양 → 2~3프레임마다 씨앗을 바꿔 깜빡인다 ---------- */
  const flick = t => Math.floor(t * 24), blink = f => f % 3 === 2 ? .55 : 1;
  function zig(x0, y0, x1, y1, amp, n, seed, w, a, forks = 4) {
    let s = (seed * 7919 + 13) % 2147483647 || 1; const R = () => (s = s * 16807 % 2147483647) / 2147483647, L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, P = [[x0, y0]]; let walk = 0;
    for (let i = 1; i < n; i++) { const t = (i + (R() - .5) * .8) / n; walk = walk * .45 + (R() * 2 - 1) * 1.5; const o = walk * amp * L * Math.min(1, 4 * t, 4 * (1 - t) + .3); P.push([lerp(x0, x1, t) - uy * o, lerp(y0, y1, t) + ux * o]); } P.push([x1, y1]);
    const side = []; if (forks && !lite()) for (let k = 0; k < forks; k++) { const q = P[1 + Math.floor(R() * (P.length - 2))], g = Math.atan2(uy, ux) + (k % 2 ? 1 : -1) * (.45 + .5 * R()), b = (.10 + .12 * R()) * Math.min(L, 260), g2 = g + (R() - .5) * 1.1; side.push([q, [q[0] + Math.cos(g) * b * .5, q[1] + Math.sin(g) * b * .5], [q[0] + Math.cos(g) * b * .5 + Math.cos(g2) * b * .6, q[1] + Math.sin(g) * b * .5 + Math.sin(g2) * b * .6]]); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'miter'; ctx.miterLimit = 3;
    for (const [paths, k] of [[side, .36], [[P], 1]]) if (paths.length) { ctx.beginPath(); for (const p of paths) p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); for (const [m, c, o] of BOLT) { ctx.globalAlpha = a * o; ctx.lineWidth = w * k * m; ctx.strokeStyle = c; ctx.stroke(); } }
  }

  // 튀는 덩어리(불똥 · 물방울 · 별 조각): 효과 한 칸 안에서 한꺼번에
  const FALL = { flame: 620, water: 620, star: 90, leaf: 170, ice: 760, toxic: 700, earth: 900, wind: 40 }; // 떨어지는 빠르기: 잎은 하늘하늘, 돌은 뚝
  function chunks(at, el, n, pow, size) {
    n = lite() ? Math.ceil(n / 2) : n; const L = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + rr(-.3, .3), v = pow * rr(.5, 1); return { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - pow * .55, s: size * rr(.6, 1.25), r: rr(-7, 7), d: rr(.45, .8), k: i }; }), g = FALL[el];
    addFx(.8, t => { for (const p of L) { if (t > p.d) continue; const s = p.s * (1 - .55 * t / p.d); cell(el, 'bit', p.k, at.x + p.vx * t, at.y + p.vy * t + g * t * t / 2, s, s, el === 'water' || el === 'toxic' ? 0 : p.r * t, 1); } }, 0); // 펫 뒤에서 튄다(맞은 펫 얼굴을 가리지 않게)
  }
  /* ---------- 자국: 판 끝까지 남는 어두운 얼룩 + 잠깐 달아오른 금(또는 물결) + 남은 불 · 김 ---------- */
  function residue(at, el, R, sec) {
    const turn = rnd() < .5 ? 1 : -1, rot = turn > 0 ? 0 : Math.PI, [im, sx, sy, sw, sh] = src(el, 'scar', 0); stampCell(im, sx, sy, sw, sh, at, R * 2, R * 2, rot, (el === 'water' ? .75 : .85) * (R > 60 ? 1 : .7), 2);
    const fires = el !== 'flame' ? [] : Array.from({ length: lite() ? 2 : Math.round(1 + R / 21) }, (_, i) => { const a = i * 2.4 + rot, d = R * rr(.15, .72); return { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d * tilt * .8, h: rr(.55, 1) * (22 + R * .28), p: i * 1.7, e: rr(.7, 1) }; }).sort((a, b) => a.y - b.y);
    // 남는 것: 별빛은 깜빡이는 별 조각, 독은 부글거리는 거품, 풀 · 바람은 떠도는 잎
    const LEFT = { star: 7, toxic: 7, leaf: 5, wind: 5, ice: 4 }[el] || 0, bits = Array.from({ length: lite() ? LEFT >> 1 : R > 60 ? LEFT : LEFT >> 1 }, (_, i) => ({ a: i * 2.4 + rot, d: R * rr(.2, .85), s: rr(.7, 1.3), p: rnd(), k: i }));
    const left = (t, a) => { for (const b of bits) { const u = (t * (el === 'toxic' ? 1.5 : .8) + b.p) % 1, g = b.a + (el === 'wind' ? t * 4 : 0), x = at.x + Math.cos(g) * b.d, y = at.y + Math.sin(g) * b.d * tilt; if (el === 'toxic') cell(el, 'bit', b.k, x, y - u * 16, 17 * b.s * (.4 + .8 * u), 17 * b.s * (.4 + .8 * u), 0, a * (u > .85 ? 0 : 1)); else if (el === 'star' || el === 'ice') { const z = 20 * b.s * Math.sin(Math.PI * u); cell(el, el === 'ice' ? 'lamp' : 'bit', b.k, x, y - (el === 'star' ? u * 12 : 0), z, z, el === 'star' ? u * 1.5 : 0, a); } else cell(el, 'bit', b.k, x, y - (el === 'wind' ? u * 26 : 6 * Math.sin(u * TAU)), 15 * b.s, 15 * b.s, g + u * 3, a * Math.sin(Math.PI * u)); } };
    addFx(sec, (t, q) => {
      const a = q < .12 ? q / .12 : 1 - (q - .12) / .88, beat = .8 + .2 * Math.sin(t * 11); if (R > 60) light(el, at.x, at.y, R * 1.25, a * .55 * beat);
      ctx.save(); ctx.translate(at.x, at.y); ctx.scale(turn, tilt * turn); cell(el, 'hot', 0, 0, 0, R * 2 * (el === 'water' ? .75 + .45 * q : 1), R * 2 * (el === 'water' ? .75 + .45 * q : 1), 0, a * (el === 'star' ? .6 + .4 * rnd() : beat)); ctx.restore();
      left(t, a);
      for (const f of fires) { const k = clamp((f.e - q) / .25, 0, 1) * Math.min(1, t / .12); if (k > 0) column('flame', t * 15 + f.p, f.x, f.y, f.h * .74, f.h * 1.5, k, 1, f.p % 2 > 1 ? -1 : 1); }
    }, 0, .26); // 자국은 터짐이 걷힐 때부터
    if (el === 'water') addSmoke(at.x, at.y - 6, R > 60 ? 6 : 3, 2, 14, R * .5); else if (el === 'flame') plume(at, R); else if (el === 'earth') dust(at, R); else if (el === 'toxic') haze(at, R); // 물: 김, 불: 말려 오르는 검은 연기
  }

  // 터짐이 끝난 뒤 검은 연기 덩어리가 위로 말려 올라간다(터짐 그림의 끝 장을 다시 쓴다)
  function plume(at, R) { const n = R > 60 ? 3 : 2; for (let i = 0; i < n; i++) { const dir = i % 2 ? -1 : 1, s = R * (1.15 - i * .2); addFx(.95, (t, q) => { const u = out3(q); cell('flame', 'burst', 5 + Math.min(1.9, q * 2.2), at.x + dir * Math.sin(q * 4 + i) * R * .22, at.y - 18 - u * (R * 1.25 + i * 16), s * (.7 + .7 * u), s * (.7 + .7 * u), 0, .85 * (1 - q * q), dir); }, 0, .3 + i * .12); } }
  // 흙먼지: 바위 터짐 끝 장이 옆으로 퍼지며 가라앉는다. 독 안개: 보라 빛 덩이가 천천히 떠오른다.
  function dust(at, R) { for (const i of lite() ? [0] : [-1, 1]) addFx(1, (t, q) => { const u = out3(q), z = R * (1.2 + .7 * u); cell('earth', 'burst', 6 + q * 1.4, at.x + i * R * (.3 + .6 * u), at.y - 14 - 14 * u, z, z, 0, .7 * (1 - q), i || 1); }, 0, .28); }
  function haze(at, R) { const n = lite() ? 2 : R > 60 ? 4 : 2; addFx(1.7, (t, q) => { for (let i = 0; i < n; i++) { const g = i * 1.7 + t * .5, z = R * (1 + .7 * q); cell('toxic', 'lamp', 0, at.x + Math.cos(g) * R * .55, at.y - 8 - (26 + i * 8) * q + Math.sin(g) * 10, z * 1.3, z, 0, .8 * Math.sin(Math.PI * Math.min(1, q + .12))); } }, 0, .2); }
  // 상대 몸에 튀는 잔전기: 세 프레임마다 짧은 줄 둘
  function crackle(at, sec) { addFx(sec, (t, q) => { const p = near(at) || at, f = flick(t * .8), a = blink(f) * (1 - q * q), z = (p.sz || 65) * .42; for (let i = 0; i < 2; i++) { const g = f * 2.4 + i * 2.6, x = p.x + Math.cos(g) * z * .7, y = p.y - z * .5 + Math.sin(g * 1.7) * z * .8; zig(x, y, x + Math.cos(g * 3.1) * z, y + Math.sin(g * 2.3) * z * .8, .2, 5, f * 5 + i, 1.7, a, 0); } }, 1, .12); }

  // 별똥별 꼬리: 줄기 그림을 곧게 한 번
  const hoseTail = (x, y, a, L, H) => { if (L > 8) hose('star', (s, o) => { o.x = x - Math.cos(a) * L * (1 - s); o.y = y - Math.sin(a) * L * (1 - s); }, clock() * 24, H, .95, 4); };

  // 장판 바닥(자국 + 안쪽 무늬 + 가장자리)을 속성마다 작은 그림 한 장으로 합쳐 둔다(카운트다운 때 prep) → 장판 하나를 매 화면 세 번 겹쳐 칠하지 않는다.
  const disks = {}, DW = 288, DH = Math.round(DW * tilt * .66);
  function disk(el, x, y, R, a) { const c = disks[el]; if (!c) return false; const w = R * 2.4, h = w * tilt * .66; ctx.globalAlpha = a * room(w * h, ALL_CAP); ctx.drawImage(c, x - w / 2, y - h / 2, w, h); return true; }

  const live = new Map(); // 날아가는 줄기의 끝(쏜 펫 + 갈래마다 하나, 끝나면 0.26초 만에 떨어져 나간다)
  const V = {
    has: el => !!sheet(el),
    prep(el) { if (disks[el] || !mk || !sheet(el)) return; const c = mk(DW, DH), g = c.getContext('2d'); g.scale(DW / 2.4, DH / 2.4); for (const [k, D, o] of [['scar', 2.25, .9], ['hot', 2, .6], ['ring', 2.32, .95]]) { const [im, sx, sy, sw, sh] = src(el, k, 0); g.globalAlpha = o; g.drawImage(im, sx + 1, sy + 1, sw - 2, sh - 2, 1.2 - D / 2, 1.2 - D / 2, D, D); } disks[el] = c; },
    names: els => [...els].filter(e => VFX_ELS.includes(e)).map(e => `vfx-${e}`),
    // 화면을 그리기 시작할 때마다: 칠한 넓이를 0부터
    frame() { used = 0; full = screen() || 1; },
    clear() { live.clear(); cover = null; ultT = -9; },
    // 예비: 바깥에서 입으로 빨려 드는 소용돌이 + 바닥 빛. big 1 기술 · 2 필살기
    charge(who, at, el, sec, big = 1, nx = 0, ny = 0) {
      const S = [70, 116, 230][big], dir = rnd() < .5 ? -1 : 1, O = { x: 0, y: 0 }, n = lite() ? 6 : [5, 9, 34][big], L = Array.from({ length: n }, (_, i) => ({ a: i * 2.4 + rr(-.3, .3), r: S * rr(.55, .95), d: i / n * .74, s: rr(.7, 1.35) * [11, 15, 27][big], k: i }));
      // 펫 뒤: 바닥 빛 · 소용돌이(펫을 가리지 않는다)
      addFx(sec + .04, (t, q) => { const p = petAt(who), x = p?.x ?? at.x, y = p?.y ?? at.y, a = Math.min(1, q * 4); if (big) light(el, x, y + 6, S * (.42 + .16 * q), a * (.45 + .25 * q)); mouth(who, at.x, at.y, nx, ny, O); const u = (q * (big > 1 ? 2.4 : 1.4)) % 1, z = S * (1.1 - .7 * u); cell(el, 'swirl', 0, O.x, O.y, z, z, dir * (t * 8), a * .9 * Math.sin(Math.PI * Math.min(1, u * .9 + .1))); }, 0);
      // 빨려 드는 불씨 · 물방울 · 별빛: 나선으로 입에 모인다
      addFx(sec, (t, q) => { mouth(who, at.x, at.y, nx, ny, O); for (const m of L) { const u = clamp((q - m.d) / .28, 0, 1); if (u <= 0 || u >= 1) continue; const v = 1 - u * u, g = m.a + dir * u * 1.6; cell(el, 'bit', m.k, O.x + Math.cos(g) * m.r * v, O.y + Math.sin(g) * m.r * v * .8, m.s, m.s, g, Math.min(1, u * 5)); } const b = [16, 26, 46][big] * (.3 + .7 * q); cell(el, 'lamp', 0, O.x, O.y, b * 1.6, b * 1.6, 0, 1); cell(el, 'lamp', 0, O.x, O.y, b * .8, b * .8, 0, 1); });
    },
    // 강해지기 · 지키기: 발밑에서 고리가 퍼지고 둘레로 기운이 솟는다(펫 뒤 · 앞 두 겹)
    buff(who, el) {
      addFx(.7, (t, q) => { const p = petAt(who); if (!p) return; const R = 40 + 34 * out3(q); ctx.save(); ctx.translate(p.x, p.y + 6); ctx.scale(1, tilt * .62); cell(el, 'ring', 0, 0, 0, R * 2, R * 2, el === 'wind' ? q * 4 : 0, 1 - q * q); ctx.restore(); for (let i = 0; i < 3; i++) column(el, t * 18 + i * 2, p.x + (i - 1) * 27, p.y + 2 - (i === 1 ? 8 : 0), 40, 92, back(clamp((q - i * .05) / .25, 0, 1)), 1 - clamp((q - .55) / .45, 0, 1), i % 2 ? -1 : 1); }, 0);
      addFx(.6, (t, q) => { const p = petAt(who); if (p) for (const s of [-1, 1]) column(el, t * 18 + s, p.x + s * 24, p.y + 13, 26, 48, back(Math.min(1, q / .25)), .9 * (1 - clamp((q - .5) / .5, 0, 1)), s); });
    },
    // 쏘는 순간 입 앞 섬광
    muzzle(at, nx, ny, el, who, big = 0) {
      const s = [52, 78, 124][big], O = { x: 0, y: 0 }, r = Math.atan2(ny, nx);
      addFx([.12, .15, .2][big], (t, q) => { mouth(who, at.x, at.y, nx, ny, O); const x = O.x + nx * s * .16, y = O.y + ny * s * .16, z = s * (.7 + .5 * q), a = 1 - q * q; cell(el, 'lamp', 0, x, y, z * 1.3, z * 1.3, 0, a); if (el === 'star') for (let i = 0; i < 3; i++) { const g = r + (i - 1) * .8; zig(x, y, x + Math.cos(g) * z * .5, y + Math.sin(g) * z * .5, .16, 5, flick(t) * 3 + i, 2 + big * .6, a, 0); } else if (el !== 'water') cell(el, 'burst', q * 1.9, x, y, z, z, 0, a, nx < 0 ? -1 : 1); }, 0);
      if (el === 'water' || el === 'toxic') chunks(O.x ? O : { x: at.x + nx * 20, y: at.y - 16 + ny * 14 }, el, 4 + big * 2, 90 + big * 40, 11 + big * 3);
    },
    // 날아가는 공격. 평타는 덩이 하나, 기술은 입에서 이어지는 줄기 + 덩이(맞는 자리는 규칙의 덩이 그대로).
    shot(x, y, d, ang, el, skill, tt, foe, from, key) {
      // 입에서 막 나올 때는 작게 → 날아가며 제 크기(펫을 덮지 않는다)
      const pf = from && petAt(from), far = pf ? Math.hypot(x - pf.x, y - pf.y) : 99, w = d * (skill ? (el === 'water' ? 2.7 : 3) : 2.4) * clamp(.42 + (far - 16) / 90, .42, 1), f = tt * 20;
      if (skill) light(el, x, y + 4, w * .42, .8); // 평타는 덩이 둘레 빛으로 충분
      if (skill) { let o = live.get(key); if (!o) { o = { t0: tt, x0: x, y0: y }; live.set(key, o); } Object.assign(o, { el, from, x, y: y - 14, nx: Math.cos(ang), ny: Math.sin(ang), H: d * 2.7, at: tt, k: 1 }); V.trail(o, tt); }
      cell(el, 'ball', f, x - Math.cos(ang) * w * .19, y - 14 - Math.sin(ang) * w * .19, w, w * .7, ang);
      if (foe) { ctx.globalAlpha = .9; ctx.lineWidth = 2; ctx.strokeStyle = '#fb7185'; ctx.beginPath(); ctx.arc(x, y - 14, d * .62, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    },
    trail(o, tt) { const grow = Math.min(1, (tt - o.t0) / .1); mouth(o.from, o.x0, o.y0, o.nx, o.ny, M); const L = Math.hypot(o.x - M.x, o.y - M.y) * o.k; hose(o.el, curve(o.from, o.x0, o.y0, o.nx, o.ny, o.x, o.y), tt * 24, Math.min(o.H, 14 + L * .52) * (.45 + .55 * grow), o.k ** .6, 11, 1 - o.k); if (o.el === 'star') { mouth(o.from, o.x0, o.y0, o.nx, o.ny, M); const f = flick(tt); zig(lerp(M.x, o.x, 1 - o.k), lerp(M.y, o.y, 1 - o.k), o.x, o.y, .055, 9, f, 3.4 * o.k, o.k * blink(f), 3); } },
    // 덩이가 맞거나 사라진 줄기: 입 쪽부터 떨어지며 끝으로 빨려 간다
    ends(tt, stop) { for (const [k, o] of live) { if (o.at === tt) continue; const age = tt - o.at; if (age > .26 || age < 0) { live.delete(k); continue; } o.k = 1 - age / .26; V.trail(o, tt); } },
    // 불 뿜기(이어지는 부채꼴): 돌면 먼저 나간 불은 예전 쪽으로 가고 뿌리만 돈다 → 휘어진다.
    breath(p, x, y, ang, len, tt) {
      const h = p.hist ||= []; if (!h.length || tt - h[h.length - 1][0] > .3) { h.length = 0; p.hist0 = tt; } h.push([tt, ang]); while (h.length > 2 && tt - h[0][0] > .3) h.shift();
      const angAt = s => { const w = tt - s * .24; for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= w) { const [a, b] = [h[i - 1], h[i]]; return lerp(a[1], b[1], clamp((w - a[0]) / (b[0] - a[0] || 1), 0, 1)); } return h[0][1]; };
      const nx = Math.cos(ang), ny = Math.sin(ang), sz = p.sz || 65, x0 = x + nx * sz * .3, y0 = y - sz * .26 + ny * sz * .18, g = out3(clamp((tt - p.hist0) / .2, 0, 1)), sway = .05 * Math.sin(tt * 9), R = len * 1.08 * g, at = (s, o) => { const a = angAt(s) + sway * s; o.x = x0 + Math.cos(a) * R * s; o.y = y0 + Math.sin(a) * R * s; };
      light('flame', x0 + nx * R * .55, y0 + ny * R * .55 + 16, R * .5, .85);
      if (!lite()) hose('flame', at, tt * 19 + 3, len * 1.05 * g, .72, 9, 0, -1);
      hose('flame', at, tt * 25, len * .84 * g, 1, 12);
      ctx.globalAlpha = 1;
    },
    // 굵은 줄기 한 번(물대포 · 번개 연쇄 · 필살기 광선): 뻗고 → 흐르고 → 입 쪽부터 끊겨 나간다
    jet(who, from, len, ang, el, H, sec, big = 1) {
      if (HOLD[el]) { V.march(from, len, ang, el, big > 1 ? 7 : 5, big > 1 ? 74 : 50, big > 1 ? 118 : 74, sec); return V.muzzle(from, Math.cos(ang), Math.sin(ang), el, who, big); }
      const nx = Math.cos(ang), ny = Math.sin(ang), hx = from.x + nx * len, hy = from.y + ny * len - 14, ph = rnd() * 8, X = { x: 0, y: 0 };
      addFx(sec, (t, q) => { const g = Math.min(1, t / REACH); light(el, from.x + nx * len * .55 * g, from.y + ny * len * .55 * g + 8, Math.min(110, 34 + len * .34), .8 * (1 - q * q)); }, 0);
      addFx(sec, (t, q) => {
        const g = Math.min(1, t / REACH), gone = clamp((q - .6) / .4, 0, 1); let at0 = curve(who, from.x, from.y, nx, ny, hx, hy); if (el === 'star') { const mx = M.x, my = M.y; at0 = (s, o) => { o.x = lerp(mx, hx, s); o.y = lerp(my, hy, s); }; } const at = (s, o) => at0(s * g, o), W = Math.min(H, Math.max(H * .42, len * .58)) * (.28 + .72 * g) * (1 + .05 * Math.sin(t * 46)) * (1 - .35 * gone), a = 1 - gone ** 3;
        hose(el, at, t * 26 + ph, W, a, 13, gone * .92); if (el === 'leaf' && !lite()) hose(el, at, t * 22 + ph + 3, W * .8, a, 11, gone * .92, -1); // 덩굴은 두 줄이 꼬인다
        if (el === 'star') { const f = flick(t); at(gone * .92, X); const x0 = X.x, y0 = X.y; at(1, X); zig(x0, y0, X.x, X.y, .05, 10, f + ph * 100 | 0, big > 1 ? 8 : 5, a * blink(f), 5); }
      });
      V.muzzle(from, nx, ny, el, who, big);
    },
    // 바닥을 따라 차례로 솟는 얼음 · 바위: 상대 바로 앞까지 0.1초에 닿고, 앞에서부터 부서지거나 가라앉는다(펫 뒤에 그린다)
    march(from, len, ang, el, n, w, h, sec) {
      const nx = Math.cos(ang), ny = Math.sin(ang); n = lite() ? Math.ceil(n / 2) : n;
      addFx(sec, (t, q) => { light(el, from.x + nx * len * .55, from.y + ny * len * .55 + 6, Math.min(116, 30 + len * .36), .75 * (1 - q * q)); for (let i = 0; i < n; i++) { const u = (i + .9) / (n + .4), d = u * REACH, k = clamp((t - d) / .13, 0, 1), o = clamp((t - d - sec * .45) / (sec * .42), 0, 1), s = .62 + .5 * u, side = (i % 2 ? 1 : -1) * w * .10; if (k > 0 && o < 1) column(el, 0, from.x + nx * len * u - ny * side, from.y + ny * len * u + nx * side + 8, w * s, h * s + i % 3, back(k) * (el === 'earth' ? 1 - o : 1), el === 'earth' ? 1 : 1 - o * o, i % 2 ? -1 : 1); } }, 0);
      const end = { x: from.x + nx * len * .5, y: from.y + ny * len * .5 }; if (n > 3) { const f = addFx(.02, () => {}, 0, sec * .5); if (f) f.start = () => chunks(end, el, 7, 150, 17); }
    },
    arc(from, to) { addFx(.3, (t, q) => { const f = flick(t); zig(from.x, from.y - 12, to.x, to.y - 12, .08, 7, f, 3.4 * (1 - q * .5), (1 - q * q) * blink(f), 3); }); },
    // 맞음: 흰 섬광 → 덩어리 터짐(1 평타 · 2 기술 · 3 필살) + 바닥을 훑는 고리
    hit(at, el, n = 1, k = 1) {
      const s = HIT[n] * k * (el === 'star' && n < 3 ? 1.4 : el === 'earth' && n > 2 ? .8 : 1), flip = rnd() < .5 ? -1 : 1, crown = el === 'water' || el === 'earth';
      // 터짐은 펫 뒤에 그린다 → 맞은 펫이 흰 실루엣으로 앞에 또렷이 보인다. 물은 발밑에서 위로 솟는 왕관(칸의 바닥선 .71).
      addFx(HIT_T[n], (t, q) => { const u = 1 - (1 - q) ** 1.35, g = .82 + .18 * out3(q), z = s * g * (crown ? 1.12 : 1); cell(el, 'burst', u * 7.4, at.x, crown ? at.y + 14 - z * .21 : at.y - (n > 1 ? 10 : 6), z, z, 0, 1, flip); }, 0);
      addFx(.09, (t, q) => { const z = [0, 38, 50, 58][n] * (.8 + .5 * q); cell(el, 'lamp', 0, at.x, at.y - 10, z * 1.7, z * 1.7, 0, 1 - q); }); // 닿는 순간 앞쪽 짧은 번쩍
      if (n > 1 || !lite()) addFx(n > 1 ? .42 : .3, (t, q) => { const u = out3(q), R = s * (.22 + (n > 2 ? .34 : .44) * u); ctx.save(); ctx.translate(at.x, at.y + 10); ctx.scale(1, tilt * .66); cell(el, 'ring', 0, 0, 0, R * 2, R * 2, el === 'star' ? flick(t) * 1.3 : 0, q < .4 ? 1 : 1 - (q - .4) / .6, 1, FLOOR_CAP); ctx.restore(); }, 0);
      if (n === 1 && !lite()) addFx(.7, (t, q) => { ctx.save(); ctx.translate(at.x, at.y + 12); ctx.scale(1, tilt); cell(el, 'hot', 0, 0, 0, 46, 46, 0, .8 * (1 - q)); ctx.restore(); }, 0, .12); // 평타의 작은 자국(굽지 않고 사라진다)
      if (el === 'star') crackle(at, [0, .3, .6, .95][n]); if (el === 'leaf' && n > 1) V.wrap(at, n > 2 ? 1.1 : .8);
      chunks({ x: at.x, y: at.y - 8 }, el, [0, 4, crown ? 10 : 7, crown ? 16 : 12][n], [0, 130, 220, 330][n], [0, 13, 18, 27][n]);
    },
    // 덩굴이 발밑 둘레에서 솟아 감는다: 뒤 셋은 크게, 앞 둘은 무릎 높이(얼굴은 보인다)
    wrap(at, sec) {
      for (const front of [0, 1]) addFx(sec, (t, q) => { const p = near(at) || at, z = p.sz || 65, k = out3(clamp(t / .22, 0, 1)) * (1 - clamp((q - .8) / .2, 0, 1)); for (const [dx, dy, h, f] of front ? [[-.34, .16, .5, 1], [.36, .15, .46, -1]] : [[-.5, -.02, 1.05, 1], [.5, -.03, 1, -1]]) column('leaf', t * 7 + dx * 4, p.x + dx * z * (1.25 - .25 * k), p.y + dy * z, h * z * .5, h * z, k, 1, f); }, front, .04);
    },
    // 맞은 자리에서 솟는 기둥(펫 뒤에 그려 펫이 보인다) + 자국
    erupt(at, el, n = 2) {
      if (n > 2 && el !== 'water') { const h = 250, w = h * .5, ph = rnd() * 6; addFx(.7, (t, q) => { const k = back(Math.min(1, q / .28)), o = clamp((q - .55) / .45, 0, 1); if (el === 'star') { const f = flick(t); zig(at.x + ((f * 37) % 40 - 20), Math.max(top(), at.y - h * 1.5), at.x, at.y + 6, .045, 9, f, 9 * (1 - o * .6), (1 - o) * blink(f), 4); } else column(el, t * 17 + ph, at.x, at.y - 16, w * (1 - o * (HOLD[el] ? 0 : .5)), h, k * (el === 'earth' ? 1 - o : 1), 1 - o * o); }, 0, el === 'star' ? 0 : .08); }
      residue(at, el, n > 2 ? 84 : 46, n > 2 ? 1.9 : 1.15);
    },
    // 하늘에서 떨어지는 불덩이
    meteor(at, sec, mini, im) {
      const s = mini ? 120 : 230, a0 = Math.atan2(330, -120);
      addFx(sec, (t, q) => { const p = q * q; light('flame', at.x, at.y, (mini ? 60 : 120) * (.4 + .6 * p), .3 + .65 * p); }, 0);
      addFx(sec, (t, q) => { const p = q * q * (.6 + .4 * q), x = at.x + 120 * (1 - p), y = at.y - 330 * (1 - p) - 6, k = .6 + .4 * p; cell('flame', 'ball', t * 20, x - Math.cos(a0) * s * .19 * k, y - Math.sin(a0) * s * .19 * k, s * k * 1.25, s * k * .88, a0); if (im && !mini) { const m = s * .42 * k; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 1; ctx.drawImage(im, -m * .62, -m * .62, m * 1.1, m * 1.1); ctx.restore(); } });
    },
    blast(at, el, R) { ultT = clock(); addFx(.9, (t, q) => light(el, at.x, at.y, 124, 1 - q * q, 1), 0); V.hit(at, el, 3, clamp(R / 100, .8, 1)); V.erupt(at, el, 3); },
    // 필살기 마무리: 속성마다 경기장을 덮는 큰 장면
    ult(at, el, from) {
      const x = at.x, y = at.y, few = lite(); ultT = clock();
      if (el === 'flame') { // 화염 폭풍: 불기둥이 상대 뒤와 양옆에서 차례로 솟는다(앞은 비운다)
        const L = [[-92, -12, .92, 0], [94, -8, .95, .05], [-46, -46, .8, .11], [50, -48, .82, .15]].slice(0, few ? 2 : 4);
        addFx(1.2, (t, q) => { light('flame', x, y, 128, 1 - q * q, 1); }, 0);
        for (const [i, [dx, dy, k, d]] of L.entries()) addFx(.95, (t, q) => { const o = clamp((q - .58) / .42, 0, 1); column('flame', t * 18 + i * 2, x + dx * (1 + .08 * Math.sin(t * 5 + i)), y + dy, 118 * k * (1 - .5 * o), 250 * k, back(Math.min(1, q / .22)), 1 - o * o, i % 2 ? -1 : 1); }, 0, d);
      } else if (el === 'water') { // 대해일: 물 벽이 상대 뒤에서 솟아 양옆으로 무너진다
        const L = [[-98, -6, .74, .02], [98, -4, .74, .06], [-52, -34, .95, 0], [54, -36, .95, .05], [0, -50, 1.08, .02]].slice(few ? 2 : 0);
        addFx(1.1, (t, q) => { light('water', x, y, 128, 1 - q * q, 1); }, 0);
        for (const [i, [dx, dy, k, d]] of L.entries()) addFx(.9, (t, q) => { const o = clamp((q - .5) / .5, 0, 1); column('water', t * 17 + i * 1.6, x + dx * (1 + .22 * out3(q)), y + dy, 112 * k * (1 + .15 * o), 196 * k * (1 - .75 * o * o), back(Math.min(1, q / .24)), 1 - o ** 3, i % 2 ? -1 : 1); }, 0, d);
        for (const d of [.2]) addFx(.6, (t, q) => { const R = 60 + 130 * out3(q); ctx.save(); ctx.translate(x, y + 12); ctx.scale(1, tilt * .66); cell('water', 'ring', 0, 0, 0, R * 2, R * 2, 0, 1 - q, 1, FLOOR_CAP); ctx.restore(); }, 0, d); // 바닥에 번지는 물결
      } else if (el === 'star') { // 굵은 흰 번개 기둥이 상대 뒤로 한 번, 이어 양옆에 작게 두 번 → 바닥에 금이 번지며 빛나고 → 별똥별 셋이 꼬리를 끌며 떨어진다
        const L = [[4, -24, 0, 1], [-92, -10, .15, .5], [94, -14, .25, .5]];
        addFx(1.15, (t, q) => { light('star', x, y, 128, (1 - q * q) * (q < .5 ? 1 : blink(flick(t))), 1); }, 0);
        for (const [i, [dx, dy, d, k]] of L.entries()) addFx(k > .9 ? .5 : .32, (t, q) => {
          const f = flick(t) + i * 9, bx = x + dx, by = y + dy, sky = Math.max(top(), by - 430), o = 1 - q ** 3, w = 215 * k * (1 - .5 * q), H = (by - sky) * 1.06; cell('star', 'pillar', f, bx, by + 8 - H * .5, w, H, 0, o * .95, f % 2 ? 1 : -1);
          const T = 21 * k * (1 - q * .65); for (const e of k > .9 ? [-1, 1] : []) zig(bx + e * 34, sky, bx + e * 7, by, .05, 9, f * 3 + e + 2, 3.4 * (1 - q * .5), blink(f + e) * o, 2);
          zig(bx + (i % 2 ? 20 : -14), sky, bx, by, .028, 8, f, T, o, 5); const z = (k > .9 ? 270 : 130) * (.75 + .25 * out3(q)); cell('star', 'burst', q * 7, bx, by, z, z, 0, 1, i % 2 ? -1 : 1);
        }, 0, d);
        addFx(1.5, (t, q) => { const R = 40 + 124 * out3(Math.min(1, q * 2.6)), a = (q < .5 ? 1 : 1 - (q - .5) / .5) * (.72 + .28 * Math.sin(t * 19)); ctx.save(); ctx.translate(x, y - 8); ctx.scale(1, tilt * .8); cell('star', 'hot', 0, 0, 0, R * 2, R * 2, .5, a, 1, FLOOR_CAP); ctx.restore(); }, 0, .03);
        for (const [i, [dx, dy]] of [[-66, 26], [72, 20], [-14, -58]].slice(few ? 2 : 0).entries()) V.star({ x: x + dx, y: y + dy }, .34, .34 + i * .11);
      } else {
        const T = { ice: 1.25, earth: 1.2, leaf: 1.3, toxic: 1.25, wind: 1.3 }[el]; addFx(T, (t, q) => { light(el, x, y, 128, 1 - q * q, 1); }, 0);
        // [옆, 앞뒤, 크기, 늦게]. 상대 앞은 비운다.
        const L = { ice: [[-58, 6, .62, .02], [60, 4, .62, .05], [-100, -16, .72, .08], [102, -18, .74, .11], [-50, -44, .98, .14], [52, -46, 1, .17]],
          earth: [[-66, 2, .7, .02], [68, 0, .72, .05], [-108, -26, .62, .10], [110, -28, .64, .13], [-44, -48, .9, .09], [48, -50, .94, .12]],
          leaf: [[-88, -4, .82, .02], [90, -6, .82, .07], [-46, -40, 1.02, .05], [50, -42, 1.05, .1], [2, -58, 1.12, .14]],
          toxic: [[-82, -8, .7, .02], [84, -10, .74, .1], [-40, -46, .92, .07], [46, -48, .96, .15]],
          wind: [[0, -30, 1.42, 0]] }[el].slice(few ? -2 : 0);
        for (const [i, [dx, dy, k, d]] of L.entries()) addFx(T - .22, (t, q) => {
          const o = clamp((q - .62) / .38, 0, 1), k0 = el === 'leaf' ? out3(Math.min(1, t / .3)) : back(Math.min(1, t / .18)), sw = el === 'leaf' ? 1 - .22 * out3(Math.min(1, t / .5)) : el === 'wind' ? 1 : 1 + .05 * o;
          column(el, t * (el === 'leaf' ? 9 : 18) + i * 2, x + dx * sw + (el === 'wind' ? Math.sin(t * 6) * 9 : 0), y + dy, 126 * k * (HOLD[el] || el === 'leaf' ? 1 : 1 - .4 * o), (el === 'leaf' ? 210 : 220) * k, k0 * (el === 'earth' || el === 'leaf' ? 1 - o * o : 1), el === 'earth' ? 1 : 1 - o * o, i % 2 ? -1 : 1);
        }, 0, d);
        if (el === 'ice' || el === 'earth') { const f = addFx(.02, () => {}, 0, el === 'ice' ? .72 : .14); if (f) f.start = () => { chunks({ x: x - 50, y: y - 50 }, el, 9, 230, 23); chunks({ x: x + 52, y: y - 50 }, el, 9, 230, 23); }; } // 얼음은 마지막에 깨지고, 바위는 솟을 때 튄다
        if (el === 'wind') for (const s of [-1, 1]) addFx(.95, (t, q) => { const g = t * 7 * s + (s > 0 ? 0 : 2), R = 104 - 26 * q, bx = x + Math.cos(g) * R, by = y - 12 + Math.sin(g) * R * .42; if (Math.sin(g) < .55) cell('wind', 'ball', t * 22, bx, by - 26, 118, 82, g + s * Math.PI / 2, 1 - q ** 3); }, 0, .06); // 둘레를 도는 초승달 칼날(상대 앞을 지날 때는 숨는다)
        if (el === 'wind' || el === 'leaf') addFx(1.05, (t, q) => { for (let i = 0, n = few ? 7 : 18; i < n; i++) { const u = (t * .9 + i / n) % 1, v = el === 'wind' ? 1 - u : .35 + .65 * u, g = i * 2.4 + t * (el === 'wind' ? 7 : 2.6), sy = Math.sin(g) * 58 * v; cell(el, 'bit', i, x + Math.cos(g) * 138 * v, y + sy - 20 - u * (el === 'wind' ? 150 : 40), 24, 24, g * 2, Math.min(1, u * 5, (1 - u) * 5) * (1 - q ** 4)); } }, 0, .05); // 바람은 잎이 빨려 들고, 풀은 꽃잎이 퍼진다
        if (el === 'toxic') { haze({ x: x - 46, y: y - 14 }, 78); haze({ x: x + 50, y: y - 20 }, 78); addFx(1, (t, q) => { for (let i = 0; i < (few ? 5 : 13); i++) { const u = (t * 1.1 + i * .37) % 1, g = i * 2.4, z = (13 + 17 * (i % 3) / 2) * (.4 + .8 * u); if (u < .9) cell(el, 'bit', i, x + Math.cos(g) * (46 + i * 6), y + Math.sin(g) * 34 - 14 - u * 74, z, z, 0, 1 - q ** 3); } }, 0, .1); }
        if (el === 'ice' || el === 'earth' || el === 'wind') addFx(.6, (t, q) => { const R = 60 + 120 * out3(q); ctx.save(); ctx.translate(x, y + 10); ctx.scale(1, tilt * .66); cell(el, 'ring', 0, 0, 0, R * 2, R * 2, el === 'wind' ? q * 4 : 0, 1 - q, 1, FLOOR_CAP); ctx.restore(); }, 0, .08);
      }
    },
    // 별똥별 하나: 비스듬히 꼬리를 끌며 떨어져 별 조각이 퍼진다
    star(at, sec, delay = 0) {
      const a0 = Math.atan2(300, -150), s = 104;
      addFx(sec, (t, q) => { const p = q ** 1.6, x = at.x + 150 * (1 - p), y = at.y - 300 * (1 - p); hoseTail(x, y, a0, 190 * Math.min(1, q * 3), 30); cell('star', 'ball', t * 20, x - Math.cos(a0) * s * .19, y - Math.sin(a0) * s * .19, s, s * .7, a0); cell('star', 'bit', 0, x, y, 40, 40, t * 9); }, 0, delay);
      const f = addFx(.45, (t, q) => cell('star', 'burst', q * 7.4, at.x, at.y - 8, 112, 112, 0, 1), 0, delay + sec - .02); if (f) f.start = () => chunks({ x: at.x, y: at.y - 8 }, 'star', 7, 190, 22);
    },
    // 바닥에서 터지는 것(지진 · 함정 · 분신 폭발): 돌이나 가시가 한 번 솟고 자국이 남는다
    boom(at, el, big) {
      V.hit(at, el, 2, big ? 1 : .7); if (el === 'star') return; const n = lite() ? 2 : big ? 4 : 2, w = big ? 62 : 42, h = big ? 104 : 66;
      addFx(.62, (t, q) => { const o = clamp((q - .55) / .45, 0, 1); for (let i = 0; i < n; i++) { const g = -Math.PI / 2 + (i - (n - 1) / 2) * 1.15, R = big ? 44 : 24; column(el, t * 16 + i * 2, at.x + Math.cos(g) * R * 1.2, at.y + Math.sin(g) * R * .7 + 10, w, h + i % 2, back(clamp((t - i * .03) / .14, 0, 1)) * (el === 'earth' ? 1 - o : 1), 1 - o * o, i % 2 ? -1 : 1); } }, 0);
      residue(at, el, big ? 58 : 38, 1.3);
    },
    // 돌진: 떠난 자리에서 펫까지 줄기가 따라붙는다(풀은 덩굴, 바람은 회오리 줄)
    rush(who, el, sec = .42) { const p0 = petAt(who); if (!p0) return; const x0 = p0.x, y0 = p0.y; addFx(sec, (t, q) => { const p = petAt(who); if (!p) return; const L = Math.hypot(p.x - x0, p.y - y0), u = clamp((q - .45) / .55, 0, 1); if (L < 14) return; hose(el, (s, o) => { o.x = lerp(x0, p.x, s); o.y = lerp(y0, p.y, s) - 16; }, t * 26, Math.min(96, 24 + L * .6), 1 - u ** 3, 9, u * .9); }, 0); chunks({ x: x0, y: y0 - 6 }, el, 5, 120, 17); },
    // 할퀴기 · 베기: 초승달 칼날(바람)이나 잎 칼(풀)이 앞으로 휙 지나간다
    slash(at, nx, ny, el) { const a = Math.atan2(ny, nx), z = el === 'wind' ? 128 : 104; addFx(.24, (t, q) => { const d = 6 + 46 * out3(q), s = z * (.7 + .4 * q); cell(el, 'ball', t * 26, at.x + nx * d, at.y - 18 + ny * d, s, s * .7, a, 1 - q ** 3); }, 0); },
    // 바닥 장판(규칙의 원 그대로 · 바닥에 눕힌 자국 + 안에서 살아 움직이는 것). 가장자리 고리는 정확히 규칙의 반지름이다.
    zone(id, el, x, y, R, tt, a) {
      const flat = (kind, D, rot, al) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, tilt * .66); cell(el, kind, 0, 0, 0, D, D, rot, al); ctx.restore(); }, few = lite();
      if (id === 'tornado') { flat('ring', R * 2.2, tt * 5, a * .9); column(el, tt * 18, x + Math.sin(tt * 5) * R * .1, y + R * .25, R * 1.75, R * 3, 1, a); if (!few) for (let i = 0; i < 6; i++) { const u = (tt * .8 + i / 6) % 1, g = i * 2.4 + tt * 7; cell(el, 'bit', i, x + Math.cos(g) * R * 1.2 * (1 - u * .7), y + Math.sin(g) * R * .4 - u * R * 2, 17, 17, g * 2, a * Math.min(1, (1 - u) * 4)); } return; }
      disk(el, x, y, R, a); if (few) return; if (id === 'crack') flat('hot', R * 2, 0, a * Math.abs(Math.sin(tt * 4)));
      if (id === 'icefield') for (const [dx, dy, h, f] of [[-.72, -.32, .62, 1], [.7, -.36, .7, -1], [.05, -.58, .5, 1]]) column(el, 0, x + dx * R, y + dy * R, R * h * .8, R * h * 1.3, 1, a, f);
      if (id === 'cloud') { for (let i = 0; i < 2; i++) { const g = i * Math.PI + tt * .7; cell(el, 'lamp', 0, x + Math.cos(g) * R * .4, y - R * .22 + Math.sin(g) * R * .18, R * 1.5, R * 1.05, 0, a * .9); } }
      if (id !== 'icefield') for (let i = 0; i < 7; i++) { const u = (tt * (id === 'crack' ? .9 : .55) + i * .37) % 1, g = i * 2.4 + (id === 'petal' ? tt * .8 : 0), d = R * (.25 + .6 * ((i * 5) % 7) / 7), z = (id === 'cloud' ? 13 + 9 * u : 16) * (1 + (i % 3) * .2), up = id === 'crack' ? R * .8 * 4 * u * (1 - u) : u * R * .7; cell(el, 'bit', i, x + Math.cos(g) * d, y + Math.sin(g) * d * tilt * .66 - up, z, z, id === 'cloud' ? 0 : g + u * 4, a * Math.min(1, u * 5, (1 - u) * 5)); }
    },
    // 승리: 뒤에서 솟는 기운 다섯 + 둘레 고리 + 하늘에서 흩날리는 속성 조각
    victory(who, at, el) {
      const n = lite() ? 3 : 5;
      addFx(1.4, (t, q) => { light(el, at.x, at.y, 120, 1 - q ** 4, 1); const o = clamp((q - .72) / .28, 0, 1); for (let i = 0; i < n; i++) { const g = i - (n - 1) / 2, k = back(clamp((t - Math.abs(g) * .07) / .24, 0, 1)); column(el, t * 15 + i * 2, at.x + g * 40, at.y - 16 + Math.abs(g) * 9, 74, 168 - Math.abs(g) * 34, k * (el === 'earth' || el === 'leaf' ? 1 - o : 1), 1 - o * o, i % 2 ? -1 : 1); } }, 0);
      const L = Array.from({ length: lite() ? 12 : 30 }, (_, i) => ({ x: rr(-150, 150), v: rr(120, 210), d: rr(0, .5), s: rr(13, 26), r: rr(-5, 5), k: i }));
      addFx(1.5, (t, q) => { for (const p of L) { const u = t - p.d; if (u > 0) cell(el, 'bit', p.k, at.x + p.x + Math.sin(u * 3 + p.k) * 14, at.y - 250 + p.v * u, p.s, p.s, p.r * u, Math.min(1, u * 6) * (1 - q ** 6)); } }, 0);
    },
    // 묶임: 발밑 덩굴
    bind(x, y, sz, tt) { for (const [dx, f] of [[-.36, 1], [.36, -1]]) column('leaf', tt * 6 + dx * 5, x + dx * sz, y, sz * .3, sz * .56, 1, ctx.globalAlpha, f); },
    // 두 번째 필살기: 내 둘레 원 · 일직선
    round(at, el, R) {
      if (el === 'star') { const n = lite() ? 3 : 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + .4; V.star({ x: at.x + Math.cos(a) * R * .78, y: at.y + Math.sin(a) * R * .78 * tilt }, .3, i * .06); } addFx(.9, (t, q) => { const u = out3(q); light(el, at.x, at.y, R * 1.2, 1 - q); ctx.save(); ctx.translate(at.x, at.y); ctx.scale(1, tilt); cell(el, 'ring', 0, 0, 0, R * 2.5 * (.2 + .8 * u), R * 2.5 * (.2 + .8 * u), el === 'wind' ? q * 3 : 0, 1 - q * q); ctx.restore(); }, 0); return residue(at, el, 92, 2.4); } // 은하 폭발: 별똥별이 둘레에 쏟아진다
      const n = lite() ? 6 : 10; addFx(.8, (t, q) => { const u = out3(q); light(el, at.x, at.y, R * 1.2, 1 - q); ctx.save(); ctx.translate(at.x, at.y); ctx.scale(1, tilt); cell(el, 'ring', 0, 0, 0, R * 2.5 * (.2 + .8 * u), R * 2.5 * (.2 + .8 * u), el === 'wind' ? q * 3 : 0, 1 - q * q); ctx.restore(); }, 0);
      for (const front of [0, 1]) addFx(.95, (t, q) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, s = Math.sin(a); if ((s > 0 ? 1 : 0) !== front) continue; const u = clamp((q - .06) / .22, 0, 1), o = clamp((q - .6) / .4, 0, 1); column(el, t * 17 + i * 1.7, at.x + Math.cos(a) * R * .8, at.y + s * R * .8 * tilt + 10, (front ? 52 : 78) * (1 - o * .5), front ? 74 : 146, back(u) * (u > 0 ? 1 : 0), 1 - o * o, i % 2 ? -1 : 1); } }, front);
      residue(at, el, 92, 2.4);
    },
    line(from, len, w, ang, el, who) { const nx = Math.cos(ang), ny = Math.sin(ang), n = lite() ? 3 : 5; for (let i = 0; i < n; i++) { const s = (i + .8) / n, p = { x: from.x + nx * len * s, y: from.y + ny * len * s }; addFx(.7, (t, q) => { const o = clamp((q - .5) / .5, 0, 1); column(el, t * 17 + i * 2, p.x, p.y + 10, 92 * (1 - o * .5), 168, back(Math.min(1, q / .25)), 1 - o * o, i % 2 ? -1 : 1); }, 0, .06 + i * .05); } residue({ x: from.x + nx * len * .6, y: from.y + ny * len * .6 }, el, 70, 2.2); }
  };
  return V;
}
