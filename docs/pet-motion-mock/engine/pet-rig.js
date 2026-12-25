// 펫 그림 한 장을 휘는 계산(그리기 · 화면과 무관한 순수 계산). 좌표는 512 그림 좌표, y는 아래쪽이 +.
// 순서: 부위(꼬리 · 귀) → 머리(목을 축으로) → 몸(숨 · 움츠림 · 기울기) → 전체(뒤뚱 · 폴짝).
// 무게는 처음 한 번만 계산해 두고, 매 프레임은 곱셈 · 덧셈만 한다.
export const SIZE = 512, STRIP = 128, EYE_STRIP = 112, ATLAS_H = SIZE + STRIP + EYE_STRIP, CELLS = 32, NODES = 9;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
// 몸 높이 h(0 발 · 1 정수리)마다의 값. 얼굴이 있는 위쪽 절반은 값이 일정해서 '통째로' 돌고 거의 찌그러지지 않는다.
const FACE = .35; export const TURN = 9;
const T = 128, table = f => { const a = new Float32Array(T + 1); for (let i = 0; i <= T; i++) a[i] = f(i / T); return a; };
const integral = f => { const a = new Float32Array(T + 1); let s = 0; for (let i = 1; i <= T; i++) { s += f((i - .5) / T) / T; a[i] = s; } return a; };
const at = (a, h) => a[Math.round(clamp(h) * T)];
const profile = (lo, hi) => ({ v: table(h => smooth(lo, hi, h)), i: integral(h => smooth(lo, hi, h)) });
const BODY = profile(.02, .5), LAG = profile(.3, .62), EGG = profile(.0, .3);
const softness = h => 1 - (1 - FACE) * smooth(.4, .62, h);
const STRETCH = integral(softness);
const CHEST = table(h => smooth(.05, .3, h) * (1 - smooth(.42, .66, h)));

// 떨어진 장식 조각을 띠에 놓을 자리(analyze.py의 pack과 같은 순서).
export function packIslands(list, cut = {}) {
  const out = []; let x = 0, y = 0, row = 0;
  for (let k = 0; k < list.length; k += 4) {
    const w = list[k + 2], h = list[k + 3];
    if (x + w > SIZE) { x = 0; y += row; row = 0; }
    out.push({ x: list[k], y: list[k + 1], w, h, u: x, v: SIZE + y, cut: cut[k / 4] });
    x += w; row = Math.max(row, h);
  }
  return out;
}

// 부위 하나 = 뿌리에서 끝까지 이은 선 + 굵기. 선을 따라 갈수록 많이 휜다.
function chainOf(part) {
  const r = [].concat(part.r);
  const p = part.p, seg = [0], n = p.length / 2;
  for (let i = 1; i < n; i++) seg.push(seg[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
  const len = seg[n - 1], X = new Float32Array(NODES), Y = new Float32Array(NODES);
  for (let k = 0; k < NODES; k++) {
    const d = len * k / (NODES - 1); let i = 1; while (i < n - 1 && seg[i] < d) i++;
    const f = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1);
    X[k] = p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * f; Y[k] = p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * f;
  }
  return { kind: part.k, len, slim: part.k === 'ear' ? 1 : Math.min(1, len / (2.6 * (r[1] ?? r[0]))), // 짧고 통통한 꼬리는 조금만 휜다
     X, Y, r0: r[0], r1: r[1] ?? r[0], NX: new Float32Array(NODES), NY: new Float32Array(NODES), C: new Float32Array(NODES), S: new Float32Array(NODES) };
}

// auto: { b:[왼,위,오른,아래], f:발 가운데, i:조각 } · kind: { k, y, calm } · rig: { head, parts, eyes, shut }(없어도 된다)
export function buildMesh(auto, kind = { k: 'stand' }, rig = null, glow = false) {
  const [L, top, R, bottom] = auto.b, egg = kind.k === 'egg', hang = kind.k === 'hang', free = kind.k === 'fly' || kind.k === 'swim';
  const base = kind.y ?? bottom, H = Math.max(40, base - top), W = R - L, cx = free ? (L + R) / 2 : kind.x ?? auto.f, cy = (top + bottom) / 2;
  const side = CELLS + 1, chains = (rig?.parts || []).map(chainOf), islands = packIslands(auto.i || [], auto.c), eyes = rig?.eyes && rig.shut ? rig.eyes : [];
  const EG = 4, count = 4 + side * side + eyes.length * EG * EG + islands.length * 4 + (glow ? 4 : 0);
  const x = new Float32Array(count), y = new Float32Array(count), u = new Float32Array(count), v = new Float32Array(count), index = [];
  let n = 0; const put = (px, py, pu, pv) => { x[n] = px; y[n] = py; u[n] = pu / SIZE; v[n] = pv / ATLAS_H; return n++; };
  const quad = (a, b, c, d) => index.push(a, b, c, b, d, c);
  const eyeV = SIZE + STRIP, sw = W * .74, sh = clamp(W * .1, 16, 40);
  // 0 바닥 그림자(띠의 오른쪽 아래 64×32칸)
  quad(put(cx - sw / 2, base - sh * .62, 448, ATLAS_H - 32), put(cx + sw / 2, base - sh * .62, 512, ATLAS_H - 32), put(cx - sw / 2, base + sh * .38, 448, ATLAS_H), put(cx + sw / 2, base + sh * .38, 512, ATLAS_H));
  const g0 = n, step = SIZE / CELLS;
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) put(i * step, j * step, i * step, j * step);
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const a = g0 + j * side + i; quad(a, a + 1, a + side, a + side + 1); }
  const e0 = n; let eu = 0;
  const eyeAt = eyes.map(e => { // 감은 눈 조각: 웃는 그림에서 눈만 오려 붙인 것
    const w = Math.ceil(e[2] * 2), h = Math.ceil(e[3] * 2), a = n, spot = { x: e[0], y: e[1], w, h, u: eu, v: eyeV };
    for (let j = 0; j < EG; j++) for (let i = 0; i < EG; i++) put(e[0] - w / 2 + w * i / (EG - 1), e[1] - h / 2 + h * j / (EG - 1), eu + w * i / (EG - 1), eyeV + h * j / (EG - 1));
    for (let j = 0; j < EG - 1; j++) for (let i = 0; i < EG - 1; i++) { const q = a + j * EG + i; quad(q, q + 1, q + EG, q + EG + 1); }
    eu += w + 2; return spot;
  });
  const i0 = n;
  for (const s of islands) { const a = put(s.x, s.y, s.u, s.v); put(s.x + s.w, s.y, s.u + s.w, s.v); put(s.x, s.y + s.h, s.u, s.v + s.h); put(s.x + s.w, s.y + s.h, s.u + s.w, s.v + s.h); quad(a, a + 1, a + 2, a + 3); }
  const glowAt = glow ? n : 0; if (glow) { const a = put(cx - 235, top - 10, 320, ATLAS_H - 96); put(cx + 215, top - 10, 448, ATLAS_H - 96); put(cx - 235, base - 30, 320, ATLAS_H); put(cx + 215, base - 30, 448, ATLAS_H); index.unshift(a, a + 1, a + 2, a + 1, a + 3, a + 2); } // 몸 뒤의 은은한 빛
  // 미리 계산해 두는 무게(그물 + 눈 조각)
  const m = i0, W1 = () => new Float32Array(m), hs = W1(), st = W1(), sf = W1(), ch = W1(), ba = W1(), bi = W1(), la = W1(), li = W1(), hw = W1(), tail = W1();
  const P = egg ? EGG : BODY, head = rig?.head;
  for (let k = g0; k < m; k++) {
    const h = clamp(hang ? (y[k] - top) / H : (base - y[k]) / H, 0, 1.15);
    hs[k] = h; st[k] = at(STRETCH, h) + Math.max(0, h - 1) * FACE; sf[k] = softness(h); ch[k] = at(CHEST, h);
    ba[k] = at(P.v, h); bi[k] = at(P.i, h) + Math.max(0, h - 1); la[k] = at(LAG.v, h); li[k] = at(LAG.i, h) + Math.max(0, h - 1);
    tail[k] = clamp((R - x[k]) / W) ** 1.8;
    if (head) hw[k] = 1 - smooth(1, 1 + 46 / Math.min(head[2], head[3]), Math.hypot((x[k] - head[0]) / head[2], (y[k] - head[1]) / head[3]));
  }
  // 꼬리 · 귀: 가까운 정도로 무게를 주고, 어느 마디에 붙는지(t)는 부드럽게 평균 내어 그물이 찢어지지 않게 한다.
  const DENSE = 24;
  chains.forEach(c => {
    c.w = W1(); c.t = W1();
    for (let k = g0; k < m; k++) {
      let best = 9, sum = 0, ts = 0;
      for (let q = 0; q <= DENSE; q++) {
        const t = q / DENSE, f = t * (NODES - 1), i = Math.min(NODES - 2, f | 0), g = f - i;
        const px = c.X[i] + (c.X[i + 1] - c.X[i]) * g, py = c.Y[i] + (c.Y[i + 1] - c.Y[i]) * g, d = Math.hypot(x[k] - px, y[k] - py) / (c.r0 + (c.r1 - c.r0) * t);
        if (d < best) best = d; const e = Math.exp(-d * d * 3.2); sum += e; ts += e * t;
      }
      c.w[k] = 1 - smooth(1.08, c.kind === 'wing' ? 2.4 : 1.95, best); c.t[k] = sum > 1e-9 ? ts / sum : 0;
      if (head && c.kind !== 'ear') c.w[k] *= smooth(.92, 1.2, Math.hypot((x[k] - head[0]) / head[2], (y[k] - head[1]) / head[3])); // 얼굴은 꼬리를 따라가지 않는다
    }
  });
  if (chains.length > 1) for (let k = g0; k < m; k++) { let s = 0; for (const c of chains) s += c.w[k]; if (s > 1) for (const c of chains) c.w[k] /= s; }
  // 실제로 움직이는 점만 모아 둔다
  chains.forEach(c => { const a = []; for (let k = g0; k < m; k++) if (c.w[k] > .004) a.push(k); c.list = Uint16Array.from(a); });
  let heads = null; if (head) { const a = []; for (let k = g0; k < m; k++) if (hw[k] > .004) a.push(k); heads = Uint16Array.from(a); }
  return { glowAt, count, x, y, u, v, index: Uint16Array.from(index), g0, e0, i0, m, side, islands, eyes: eyeAt, chains, head, heads, hw, hs, st, sf, ch, ba, bi, la, li, tail, top, base, H, W, cx, cy, L, R, bottom, kind: kind.k, free, hang, egg, dx: new Float32Array(m), dy: new Float32Array(m), out: new Float32Array(count * 3) };
}

// s: pet-motion.js가 만드는 이번 프레임의 자세. fit: 표정이 바뀔 때 두 그림의 키 · 가운데 · 머리 자리를 맞추는 값.
export const dome = (x, y, f) => { const a = (x - f[0]) / f[2], b = (y - f[1]) / f[3], r = 1 - a * a - b * b; return r > 0 ? Math.sqrt(r) * (1.5 - .5 * r) : 0; };
export function deform(mesh, s, fade = 1, fit = null) {
  const { x, y, g0, e0, i0, m, dx, dy, out, H, base, cx, cy } = mesh;
  dx.fill(0); dy.fill(0);
  mesh.chains.forEach((c, ci) => {
    const a = s.parts[ci]; if (!a) return;
    let px = c.X[0], py = c.Y[0]; c.NX[0] = px; c.NY[0] = py; c.C[0] = 1; c.S[0] = 0; let prev = 0;
    for (let i = 1; i < NODES; i++) {
      const t = i / (NODES - 1), th = (a.base * smooth(0, c.kind === 'ear' ? .45 : .6, t) + a.tip * smooth(.08, .85, t) + a.wave * t * Math.sin(a.phase - 3.4 * t)) * c.slim, mid = (th + prev) / 2, co = Math.cos(mid), si = Math.sin(mid), ex = c.X[i] - c.X[i - 1], ey = c.Y[i] - c.Y[i - 1];
      px += ex * co - ey * si; py += ex * si + ey * co; c.NX[i] = px; c.NY[i] = py; c.C[i] = Math.cos(th); c.S[i] = Math.sin(th); prev = th;
    }
    const { list, t, w, X, Y, NX, NY, C, S } = c;
    for (let q = 0; q < list.length; q++) {
      const k = list[q], f = t[k] * (NODES - 1), i = f >= NODES - 1 ? NODES - 2 : f | 0, g = f - i, h = 1 - g;
      const rx = x[k] - (X[i] * h + X[i + 1] * g), ry = y[k] - (Y[i] * h + Y[i + 1] * g), co = C[i] * h + C[i + 1] * g, si = S[i] * h + S[i + 1] * g;
      dx[k] += w[k] * (NX[i] * h + NX[i + 1] * g + rx * co - ry * si - x[k]); dy[k] += w[k] * (NY[i] * h + NY[i + 1] * g + rx * si + ry * co - y[k]);
    }
  });
  if (mesh.heads) {
    const { heads, hw, head } = mesh, turn = s.turn || 0; if (turn) for (let q = 0; q < heads.length; q++) { const k = heads[q]; dx[k] += turn * TURN * dome(x[k], y[k], head); }
    const nx = head[4], ny = head[5], co = Math.cos(s.headA) - 1, si = Math.sin(s.headA);
    for (let q = 0; q < heads.length; q++) { const k = heads[q], w = hw[k], rx = x[k] + dx[k] - nx, ry = y[k] + dy[k] - ny; dx[k] += w * (rx * co - ry * si + s.headX); dy[k] += w * (rx * si + ry * co + s.headY); }
  }
  const lag = mesh.heads ? s.lag * .35 : s.lag + s.headA * .55, headDrop = mesh.heads ? 0 : s.headY * .6, headShift = mesh.heads ? 0 : s.headX * .5;
  const wide = 1 / Math.sqrt(Math.max(.3, s.stretch)) - 1, br = s.breath, ky = fit ? fit.ky : 1, fx = fit ? fit.x : 0, hx = fit?.hx || 0, hy = fit?.hy || 0;
  const cr = Math.cos(s.rot), sr = Math.sin(s.rot), px = mesh.free ? cx : mesh.hang ? cx : cx + s.pivot, py = mesh.free ? cy : mesh.hang ? mesh.top : base, sg = mesh.hang ? -1 : 1;
  const { st, sf, ch, ba, bi, la, li, tail } = mesh;
  for (let k = g0; k < m; k++) {
    const th = s.lean * ba[k] + lag * la[k], d = (x[k] - cx) * (1 + wide * sf[k] + br * .013 * ch[k]);
    let X = cx + d * (1 - th * th / 2) + sg * H * (s.lean * bi[k] + lag * li[k]) + dx[k] + headShift * la[k];
    let Y = y[k] + d * th - sg * H * ((s.stretch - 1) * st[k] + br * .011 * smoothTop(k, mesh)) + dy[k] + headDrop * la[k];
    if (s.swim) Y += s.swim * tail[k] * Math.sin(s.swimPhase + tail[k] * 1.6);
    if (ky !== 1) Y = base - (base - Y) * ky;
    X += fx + hx * la[k]; Y += hy * la[k]; const rx = X - px, ry = Y - py;
    out[k * 3] = px + rx * cr - ry * sr + s.x; out[k * 3 + 1] = py + rx * sr + ry * cr + s.y - s.jump; out[k * 3 + 2] = fade;
  }
  for (let k = e0; k < i0; k++) out[k * 3 + 2] = fade * clamp(s.blink * 1.8 - (((k - e0) >> 2) & 3) * .267); // 눈꺼풀처럼 위에서 아래로 감긴다
  // 그림자: 뛰면 작고 옅어진다
  const lift = clamp(s.jump / 70), sc = 1 - lift * .28;
  for (let k = 0; k < 4; k++) { out[k * 3] = cx + (x[k] - cx) * sc + s.x * .6 + fx; out[k * 3 + 1] = y[k]; out[k * 3 + 2] = mesh.kind === 'stand' ? (1 - lift * .5) * (fit?.shade ?? 1) * .9 : 0; }
  // 떨어진 반짝이 · 하트: 몸과 따로 떠다닌다
  mesh.islands.forEach((q, i) => {
    const a = i0 + i * 4, mx = q.x + q.w / 2, my = q.y + q.h / 2, big = clamp(Math.hypot(q.w, q.h) / 90), p = s.time * (1.1 + (i % 5) * .17) + i * 2.4;
    const z = (1 + Math.sin(p * 1.7) * .1 * (1 - big)) * (s.pop ?? 1), r = Math.sin(p * .7) * .1 * (1 - big * .7), c = Math.cos(r) * z, d = Math.sin(r) * z;
    const ox = Math.sin(p * .63) * 2.4 + s.x * .5 + fx - (s.lean * 60 + (s.turn || 0) * 5) * (.4 + (i % 3) * .3), oy = Math.sin(p) * (3.4 - big) + s.y * .5 - s.jump * .22, al = fade * (.86 + .14 * Math.sin(p * 1.7));
    for (let k = 0; k < 4; k++) { const rx = x[a + k] - mx, ry = y[a + k] - my; out[(a + k) * 3] = mx + rx * c - ry * d + ox; out[(a + k) * 3 + 1] = my + rx * d + ry * c + oy; out[(a + k) * 3 + 2] = al; }
  });
  if (mesh.glowAt) for (let i = 0; i < 4; i++) { const k = mesh.glowAt + i, my = (mesh.top + base) / 2, z = 1 + .035 * br; out[k * 3] = cx - 10 + (x[k] - cx + 10) * z - s.lean * 110 - (s.turn || 0) * 3 + fx; out[k * 3 + 1] = my + (y[k] - my) * z - s.jump * .35; out[k * 3 + 2] = .62 + .08 * br; }
  return out;
}
// 숨: 가슴까지 부풀고 그 위(얼굴)는 모양 그대로 들려 올라간다
const LIFT = table(h => smooth(.04, .6, h));
const smoothTop = (k, mesh) => at(LIFT, mesh.hs[k]);

// 부분 그림(pet-puppet.js)이 몸통을 따라가게 하는 값: 그림의 한 점이 숨 · 기울기 · 움츠림으로 어디로 가나. o = [x, y, 도는 각도]
export function bodyAt(x, y, s, g, o) {
  const h = clamp((g.base - y) / g.H, 0, 1.15), over = Math.max(0, h - 1), th = s.lean * at(BODY.v, h) + s.lag * at(LAG.v, h), d = (x - g.cx) * (1 + (1 / Math.sqrt(Math.max(.3, s.stretch)) - 1) * softness(h) + s.breath * .013 * at(CHEST, h));
  o[0] = g.cx + d * (1 - th * th / 2) + g.H * (s.lean * (at(BODY.i, h) + over) + s.lag * (at(LAG.i, h) + over)); o[1] = y + d * th - g.H * ((s.stretch - 1) * (at(STRETCH, h) + over * FACE) + s.breath * .011 * at(LIFT, h)); o[2] = th; return o;
}

// 그물이 접히거나 너무 늘어난 곳이 있는지(검사용): 칸 넓이가 원래의 몇 배인지 가장 작은 값 · 큰 값
export function strain(mesh, solid) { // solid: 그림이 있는 칸만 본다(빈 칸은 접혀도 보이지 않는다)
  const { side, g0, out } = mesh; let lo = 9, hi = 0, where = 0; const cell = (SIZE / CELLS) ** 2;
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const a = (g0 + j * side + i) * 3, b = a + 3, c = a + side * 3, r = ((out[b] - out[a]) * (out[c + 1] - out[a + 1]) - (out[b + 1] - out[a + 1]) * (out[c] - out[a])) / cell;
    if (solid && !solid[j * CELLS + i]) continue; if (r < lo) { lo = r; where = j * CELLS + i; } if (r > hi) hi = r;
  }
  return [lo, hi, where];
}
