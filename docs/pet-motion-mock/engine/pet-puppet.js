// 부분 그림 인형(2단계): 부분마다 작은 그물을 갖고, 부모를 따라 움직인다. 몸 → 꼬리 · 앞다리 · 별 · 머리 → 귀 · 눈 · 입.
// 그물은 하나로 이어 담아서 그리기 명령은 한 번뿐이다. 자료는 parts/<펫>-<단계>/puppet.json(tools/make-parts.py가 만든다).
import { bodyAt, dome, smooth, SIZE, TURN } from './pet-rig.js';
import { ActMotion } from './pet-acts.js';
const NODES = 11, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const STEP = { body: 17, tail: 17, head: 15, leg: 13, earL: 14, earR: 14, far: 20 };
export function buildPuppet(spec, box, foot) {
  const [L, top, R, base] = box, V = [], U = [], index = [], [AW, AH] = spec.atlas; let n = 0;
  const put = (x, y, u, v) => { V.push(x, y); U.push(u / AW, v / AH); return n++; };
  const grid = (b, uv, nx, ny) => { const a = n, w = b[2] - b[0], h = b[3] - b[1]; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) put(b[0] + w * i / nx, b[1] + h * j / ny, uv[0] + uv[2] * i / nx, uv[1] + uv[3] * j / ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = a + j * (nx + 1) + i; index.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1); } return [a, n, nx, ny]; };
  const cx = foot, H = base - top, halo = grid([cx - 235, top - 10, cx + 215, base - 30], [896, 384, 128, 96], 1, 1), shadow = grid([cx - 145, base - 24, cx + 145, base + 14], [896, 480, 128, 32], 1, 1);
  const layers = spec.layers.map(l => {
    const st = STEP[l.n] || 16, w = l.box[2] - l.box[0], h = l.box[3] - l.box[1], g = grid(l.box, [...l.uv, w, h], Math.max(l.show ? 3 : 2, Math.ceil(w / st)), Math.max(l.show ? 5 : 2, Math.ceil(h / st))), o = { ...l, from: g[0], to: g[1], nx: g[2], ny: g[3] };
    if (l.bend) { // 휘는 선을 고르게 나누고, 점마다 선의 어디쯤인지(t)를 부드럽게 정한다
      const p = l.bend, m = p.length / 2, seg = [0]; for (let i = 1; i < m; i++) seg.push(seg[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
      o.X = new Float32Array(NODES); o.Y = new Float32Array(NODES); for (let k = 0; k < NODES; k++) { const d = seg[m - 1] * k / (NODES - 1); let i = 1; while (i < m - 1 && seg[i] < d) i++; const f = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1); o.X[k] = p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * f; o.Y[k] = p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * f; }
      o.t = new Float32Array(o.to - o.from); const soft = l.n === 'tail' ? 42 : 24;
      for (let q = o.from; q < o.to; q++) { let sum = 0, ts = 0, near = 1e9; const d2 = []; for (let e = 0; e <= 40; e++) { const f = e / 40 * (NODES - 1), i = Math.min(NODES - 2, f | 0), g = f - i, d = (V[q * 2] - o.X[i] - (o.X[i + 1] - o.X[i]) * g) ** 2 + (V[q * 2 + 1] - o.Y[i] - (o.Y[i + 1] - o.Y[i]) * g) ** 2; d2.push(d); near = Math.min(near, d); } d2.forEach((d, e) => { const w = Math.exp((near - d) / (soft * soft)); sum += w; ts += w * e / 40; }); o.t[q - o.from] = ts / sum; }
      if (l.n === 'tail') for (let r = 0; r < 26; r++) { const t = o.t.slice(), w = o.nx + 1; for (let j = 0; j <= o.ny; j++) for (let i = 0; i < w; i++) { const at = (a, b) => t[clamp(b, 0, o.ny) * w + clamp(a, 0, o.nx)]; o.t[j * w + i] = (at(i, j) * 2 + at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 6; } } // 안쪽 모서리가 접히지 않게 옆 점과 고르게
    }
    return o;
  });
  const sparks = spec.sparks.map(k => { const w = k.box[2] - k.box[0], h = k.box[3] - k.box[1]; return { x: (k.box[0] + k.box[2]) / 2, y: (k.box[1] + k.box[3]) / 2, big: clamp(Math.hypot(w, h) / 90), from: grid(k.box, [...k.uv, w, h], 1, 1)[0] }; });
  const count = n, x = new Float32Array(n), y = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n); for (let i = 0; i < n; i++) { x[i] = V[i * 2]; y[i] = V[i * 2 + 1]; u[i] = U[i * 2]; v[i] = U[i * 2 + 1]; }
  const head = spec.layers.find(l => l.n === 'head').at; return { count, x, y, u, v, index: Uint16Array.from(index), layers, sparks, halo: halo[0], shadow: shadow[0], neck: head, face: spec.face, geo: { cx, base, H }, top, base, H, W: R - L, cx, out: new Float32Array(n * 3) };
}
const o = [0, 0, 0], NX = new Float32Array(NODES), NY = new Float32Array(NODES), C = new Float32Array(NODES), S = new Float32Array(NODES);
const into = (v, max) => v > 0 ? max * Math.tanh(v / max) : v; // 꼬리는 몸 쪽으로 덜 휜다
const angle = { // 선을 따라 t만큼 간 곳이 얼마나 도나
  tail: (s, t) => (.12 * Math.sin(s.tailClock) + into(s.tail, .24) - s.lean * .5) * smooth(0, .4, t) + (.2 * Math.sin(s.tailClock - 1.1) + into(s.tip, .3)) * smooth(.22, 1, t) + .1 * t * Math.sin(s.tailClock * 1.37 - 3.2 * t),
  leg: (s, t) => s.raise * (-.82 + .05 * s.wag) + (s.raise * -1.22 + s.wag * .3) * smooth(.14, .92, t),
  earL: (s, t) => -s.earL * (.75 + .5 * t), earR: (s, t) => s.earR * (.75 + .5 * t)
};
export function deformPuppet(m, s) {
  const { x, y, out, geo, neck, face } = m, turn = s.turn * TURN * 1.25;
  bodyAt(neck[0], neck[1], s, geo, o); const hx = o[0] + s.headX, hy = o[1] + s.headY, ha = o[2] + s.headA, hc = Math.cos(ha), hs = Math.sin(ha), jump = s.jump;
  for (const l of m.layers) {
    const { from, to, n } = l; let ax = 0, ay = 0, c = 1, d = 0, bent = false;
    if (l.bend) { const f = angle[n]; let px = l.X[0], py = l.Y[0], prev = f(s, 0); NX[0] = px; NY[0] = py; C[0] = Math.cos(prev); S[0] = Math.sin(prev); for (let i = 1; i < NODES; i++) { const th = f(s, i / (NODES - 1)), a = (th + prev) / 2, co = Math.cos(a), si = Math.sin(a), ex = l.X[i] - l.X[i - 1], ey = l.Y[i] - l.Y[i - 1]; px += ex * co - ey * si; py += ex * si + ey * co; NX[i] = px; NY[i] = py; C[i] = Math.cos(th); S[i] = Math.sin(th); prev = th; } bent = true; }
    const onHead = l.on === 'head' || n === 'head', rigid = n === 'tail' || n === 'star' || n === 'leg', loose = n === 'leg' ? clamp(s.raise * 4) : 1;
    if (rigid) { bodyAt(l.at[0], l.at[1], s, geo, o); ax = o[0]; ay = o[1]; const th = o[2] * (n === 'tail' ? .6 : 1) + (n === 'star' ? s.swing || 0 : 0); c = Math.cos(th); d = Math.sin(th); }
    const alpha = l.show === 'meow' ? (s.meow && !s.yawn ? 1 : 0) : l.show === 'yawn' ? (s.yawn ? 1 : 0) : 1, ear = n === 'earL' ? -.32 : n === 'earR' ? -.2 : 0;
    for (let k = from; k < to; k++) {
      let X = x[k], Y = y[k];
      if (bent) { const f = l.t[k - from] * (NODES - 1), i = f >= NODES - 1 ? NODES - 2 : f | 0, g = f - i, h = 1 - g, rx = X - l.X[i] * h - l.X[i + 1] * g, ry = Y - l.Y[i] * h - l.Y[i + 1] * g, co = C[i] * h + C[i + 1] * g, si = S[i] * h + S[i + 1] * g; X = NX[i] * h + NX[i + 1] * g + rx * co - ry * si; Y = NY[i] * h + NY[i + 1] * g + rx * si + ry * co; }
      if (onHead) { X += turn * (ear || dome(X, Y, face)); const rx = X - neck[0], ry = Y - neck[1]; X = hx + rx * hc - ry * hs; Y = hy + rx * hs + ry * hc; }
      else if (rigid) { const rx = X - l.at[0], ry = Y - l.at[1], gx = ax + rx * c - ry * d, gy = ay + rx * d + ry * c; if (loose < 1) { bodyAt(X, Y, s, geo, o); X = o[0] + (gx - o[0]) * loose; Y = o[1] + (gy - o[1]) * loose; } else { X = gx; Y = gy; } }
      else { bodyAt(X, Y, s, geo, o); X = o[0]; Y = o[1]; }
      out[k * 3] = X + s.x; out[k * 3 + 1] = Y - jump; out[k * 3 + 2] = l.show === 'shut' ? clamp(s.shut * 2.2 - ((k - from) / (l.nx + 1) | 0) / l.ny * 1.2) : alpha;
    }
  }
  // 뒤쪽 빛 · 그림자는 몸과 반대로 조금 움직여 깊이가 생긴다
  const lift = clamp(jump / 70), hz = 1 + .035 * s.breath, hm = [m.cx - 10, (m.top + m.base) / 2];
  for (let i = 0; i < 4; i++) {
    let k = m.halo + i; out[k * 3] = hm[0] + (x[k] - hm[0]) * hz - s.lean * 110 - s.turn * 3; out[k * 3 + 1] = hm[1] + (y[k] - hm[1]) * hz - jump * .35; out[k * 3 + 2] = .62 + .16 * s.breath * .5;
    k = m.shadow + i; out[k * 3] = m.cx + (x[k] - m.cx) * (1 - lift * .3 + (1 - s.stretch) * .5) + s.lean * 50; out[k * 3 + 1] = y[k]; out[k * 3 + 2] = .95 - lift * .5;
  }
  sparkle(m.sparks, x, y, out, s); return out;
}
// 반짝이: 가까운 것 · 먼 것이 다른 만큼 움직이고, 하나씩 차례로 반짝인다
export function sparkle(list, x, y, out, s) {
  list.forEach((q, i) => {
    const far = .35 + (i * .37 % 1) * .9, p = s.time * (1 + (i % 5) * .15) + i * 2.4, tw = Math.max(0, Math.sin(s.time * .9 - i * 1.13)) ** 6, z = .9 + .12 * Math.sin(p * 1.7) + tw * .42 * (1.2 - q.big), r = Math.sin(p * .7) * .12 + tw * .35, c = Math.cos(r) * z, d = Math.sin(r) * z;
    const ox = Math.sin(p * .63) * 3 - (s.lean * 95 + s.turn * 6) * far, oy = Math.sin(p) * 4.4 * far - s.jump * .3 * far - (s.stretch - 1) * 60 * far, al = .72 + .1 * Math.sin(p * 1.7) + tw * .2;
    for (let k = q.from; k < q.from + 4; k++) { const rx = x[k] - q.x, ry = y[k] - q.y; out[k * 3] = q.x + rx * c - ry * d + ox; out[k * 3 + 1] = q.y + rx * d + ry * c + oy; out[k * 3 + 2] = al; }
  });
}
// 판에 빛 · 그림자를 그려 넣는다(오른쪽 아래 128칸)
export function puppetAtlas(img, spec) {
  const c = document.createElement('canvas'), [w, h] = spec.atlas; c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const soft = (x, y, rx, ry, stops) => { g.save(); g.translate(x, y); g.scale(rx, ry); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([a, b]) => f.addColorStop(a, b)); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore(); };
  soft(960, 432, 62, 46, [[0, '#fff3c0b0'], [.45, '#ffefb458'], [1, '#ffedb000']]); soft(960, 496, 62, 14, [[0, '#1b3c3260'], [.55, '#1b3c3234'], [1, '#1b3c3200']]); return c;
}
export class PuppetPlayer {
  constructor(stage, spec, img, info, { seed = 7, auto = true } = {}) {
    const a = info.auto(''), b = a.b; this.stage = stage; this.mesh = buildPuppet(spec, b, a.f); this.gl = stage.add(puppetAtlas(img, spec), this.mesh);
    this.motion = new ActMotion({ mood: info.mood, kind: info.kind.k, size: b[3] - b[1], seed, big: true, auto }); this.swing = { v: 0, s: 0 };
  }
  scene(name) { this.motion.setScene(name); }
  update(dt) { const s = this.motion.advance(dt), w = this.swing, l = this.motion.ch.lean.s + this.motion.lean.s * 1.5; for (let i = 0; i < 4; i++) { const d = dt / 4; w.s += (-170 * w.v - 5 * w.s - l * 26 - this.motion.stretch.s * 3) * d; w.v += w.s * d; } s.swing = clamp(w.v, -.45, .45); s.shut = Math.max(s.shut, this.motion.scene === 'pet' ? 1 : 0); return s; }
  draw(box) { this.stage.draw(this.gl, deformPuppet(this.mesh, this.motion.s), box); }
  end() { this.stage.drop(this.gl); }
}
// 누른 곳: 머리 · 배 · 꼬리(512 그림 좌표)
export const zoneOf = (x, y, info) => { const h = info.first?.head, t = info.first?.parts?.find(p => p.k === 'tail'); if (h && Math.hypot((x - h[0]) / (h[2] * 1.15), (y - h[1]) / (h[3] * 1.15)) < 1) return 'head'; if (t && Math.min(...[0, 1, 2].map(i => Math.hypot(x - t.p[i * 2], y - t.p[i * 2 + 1]))) < (t.r[1] ?? t.r) * .95) return 'tail'; return 'belly'; };
// 부분 그림이 있으면 2단계, 없거나 못 읽으면 1단계(지금 그림 한 장)로
export async function bestPlayer(stage, info, { src, dir, seed, fallback }) {
  try { const r = await fetch(`${dir}/puppet.json`); if (!r.ok) throw 0; const spec = await r.json(), img = new Image(); img.src = `${dir}/parts.webp`; await img.decode(); return new PuppetPlayer(stage, spec, img, info, { seed }); }
  catch { const p = new fallback(stage, info, { src, seed, acts: ActMotion }); await p.start(); return p; }
}
