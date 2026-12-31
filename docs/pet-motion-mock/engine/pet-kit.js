// 부분 그림 공용 엔진: 펫마다 puppet.json(tools/cut-parts.py)과 연출(pet-stars.js)만 다르다. 그리기 명령은 한 번.
// 부분이 움직이는 방법은 넷: twist 돌기(뿌리에서 끝으로 늦게 전해진다) · wing 입체로 접히는 날개 · cloth 천과 털의 물결 · orbit/float/pin 따로 떠 있기.
// twist · wing은 '뿌리에서의 거리'마다 다른 때의 신호를 쓰므로 아무리 크게 움직여도 그림이 접히지 않는다.
import { bodyAt, dome, smooth, TURN } from './pet-rig.js';
import { Stage } from './pet-gl.js';
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, N = 17, HZ = 120, LONG = 180;
export function buildKit(spec) {
  const V = [], U = [], index = [], [AW, AH] = spec.atlas; let n = 0;
  const grid = (b, uv, nx, ny, cells) => {
    const w = b[2] - b[0], h = b[3] - b[1], at = new Int32Array((nx + 1) * (ny + 1)).fill(-1), from = n, on = k => !cells || parseInt(cells[k >> 2], 16) >> 3 - (k & 3) & 1;
    const p = (i, j) => { const q = j * (nx + 1) + i; if (at[q] < 0) { V.push(b[0] + w * i / nx, b[1] + h * j / ny); U.push((uv[0] + w * i / nx) / AW, (uv[1] + h * j / ny) / AH); at[q] = n++; } return at[q]; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (on(j * nx + i)) { const a = p(i, j), c = p(i + 1, j), d = p(i, j + 1), e = p(i + 1, j + 1); index.push(a, c, d, c, e, d); } return [from, n];
  };
  const [L, top, R, base] = spec.area, cx = (L + R) / 2, stand = spec.kind === 'quad', shadow = grid([cx - 150, spec.base - 15, cx + 150, spec.base + 15], [2, AH - 31, 0, 0], 1, 1);
  if (spec.shadow !== 0) for (let i = 0; i < 4; i++) { U[(shadow[0] + i) * 2] = (V[(shadow[0] + i) * 2] < cx ? 2 : 124) / AW; U[(shadow[0] + i) * 2 + 1] = (AH - (V[(shadow[0] + i) * 2 + 1] < spec.base ? 31 : 1)) / AH; }
  const layers = spec.layers.map(l => { const [from, to] = grid(l.box, l.uv, l.cells[0], l.cells[1], l.cells[2]), o = { ...l, from, to, hist: null }; if (l.at && l.r) { o.th = new Float32Array(N); o.F = new Float32Array(N); o.Z = new Float32Array(N); o.P = new Float32Array(N); } return o; });
  const by = Object.fromEntries(layers.map(l => [l.n, l])), sparks = spec.sparks.map(k => ({ x: (k.box[0] + k.box[2]) / 2, y: (k.box[1] + k.box[3]) / 2, big: clamp(Math.hypot(k.box[2] - k.box[0], k.box[3] - k.box[1]) / 90), from: grid(k.box, k.uv, 1, 1)[0] }));
  const x = new Float32Array(n), y = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n); for (let i = 0; i < n; i++) { x[i] = V[i * 2]; y[i] = V[i * 2 + 1]; u[i] = U[i * 2]; v[i] = U[i * 2 + 1]; }
  return { spec, stand, count: n, x, y, u, v, index: Uint16Array.from(index), layers, by, sparks, shadow: shadow[0], stride: 4, geo: { cx, base: spec.base, H: spec.base - top }, mid: [cx, (top + base) / 2], out: new Float32Array(n * 4) };
}
// 신호 기록: 1/120초마다 하나. 끝으로 갈수록 옛 신호를 쓴다
export class Signal { constructor() { this.b = new Float32Array(LONG); this.i = 0; } push(v) { this.i = (this.i + 1) % LONG; this.b[this.i] = v; } fill(v) { this.b.fill(v); } ago(sec) { const q = clamp(sec * HZ, 0, LONG - 2), k = q | 0, g = q - k, a = this.b[(this.i - k + LONG) % LONG], b = this.b[(this.i - k - 1 + LONG) % LONG]; return a + (b - a) * g; } }
const o = [0, 0, 0], q0 = [0, 0, 0], q1 = [0, 0, 0];
function prepare(l, s) { // 이번 프레임의 각도표(뿌리 → 끝)
  const d = s.drive[l.of || l.n]; l.d = d; if (!l.th) return; const lag = d?.lag ?? .12, hold = l.hold || 0; let F = 0, Z = 0, last = 0;
  for (let i = 0; i < N; i++) { const t = i / (N - 1) * 1.15, w = hold ? smooth(0, hold, t) : 1; l.th[i] = d ? d.a.ago(lag * t) * w + (d.curl || 0) * t * t : 0; if (l.move === 'wing') { const p = d ? d.f.ago(lag * t) * (.75 + .35 * t) : 0, h = l.r * 1.15 / (N - 1); if (i) { const m = (p + last) / 2; F += Math.cos(m) * h; Z += Math.sin(m) * h; } l.F[i] = F; l.Z[i] = Z; l.P[i] = p; last = p; } }
}
const look = (a, f) => { const i = f >= N - 1 ? N - 2 : f | 0, g = f - i; return a[i] + (a[i + 1] - a[i]) * g; };
function own(l, X, Y, s, q) { // 부분 자신의 움직임. q = [x, y, 밝기]
  const d = l.d; q[2] = 1; if (!d || !l.at) { q[0] = X; q[1] = Y; return; } let rx = X - l.at[0], ry = Y - l.at[1];
  if (l.move === 'twist' || l.move === 'wing') {
    const f = Math.min(1.15, Math.hypot(rx, ry) / l.r) / 1.15 * (N - 1), th = look(l.th, f), c = Math.cos(th), k = Math.sin(th), x = rx * c - ry * k, y = rx * k + ry * c; rx = x; ry = y;
    if (l.move === 'wing') { const D = rx * l.ex + ry * l.ey; if (D > 0) { const g = Math.min(1.15, D / l.r) / 1.15 * (N - 1), F = look(l.F, g), Z = look(l.Z, g), p = look(l.P, g), z = 1 + Z * .0008; rx = (rx + l.ex * (F - D)) * z + l.up[0] * Z; ry = (ry + l.ey * (F - D)) * z + l.up[1] * Z; const n = Math.sin(p); q[2] = 1 - .12 * n * n - .06 * n; } }
  } else if (l.move === 'cloth') { // 매인 곳은 그대로, 멀수록 크게. 물결은 끝 쪽으로 흘러간다
    const r = Math.hypot(rx, ry), t = Math.min(1.2, r / l.r), w = t ** 1.35, k = r || 1, p = r * (d.k || .034) - d.clock, wave = (Math.sin(p) + .35 * Math.sin(p * 1.7 + 1.3 + ry * .02)) * d.amp * w, th = d.a.ago((d.lag ?? .2) * t) * w, c = Math.cos(th), n = Math.sin(th), nx = -ry / k, ny = rx / k;
    const x = rx * c - ry * n, y = rx * n + ry * c; rx = (x + nx * wave) * (d.near ?? 1); ry = y + ny * wave; q[2] = 1 + Math.cos(p) * Math.min(.1, d.amp * w * .008);
  }
  q[0] = l.at[0] + rx; q[1] = l.at[1] + ry;
}
function body(m, X, Y, s, q) { // 몸: 서 있는 펫은 발이 붙은 채 휘고, 떠 있는 펫은 통째로 기울고 오르내린다
  if (m.stand) { bodyAt(X + s.rump * (1 - smooth(110, 330, X)) * smooth(.12, .5, (m.geo.base - Y) / m.geo.H), Y, s, m.geo, q); q[0] += s.x; q[1] -= s.jump; return; }
  const [cx, cy] = m.mid, k = 1 / Math.sqrt(s.stretch), c = Math.cos(s.rot), d = Math.sin(s.rot), b = 1 + s.breath * .008, rx = (X - cx) * k * b, ry = (Y - cy) * s.stretch * b; q[0] = cx + rx * c - ry * d + s.x; q[1] = cy + rx * d + ry * c + s.y; q[2] = s.rot;
}
export function deformKit(m, s) {
  const { x, y, out, spec, by } = m, neck = spec.neck, turn = s.turn * TURN * 1.25; for (const l of m.layers) prepare(l, s);
  let hx, hy, hc, hs; if (neck) { body(m, neck[0], neck[1], s, q0); hx = q0[0] + s.headX; hy = q0[1] + s.headY; const a = q0[2] + s.headA; hc = Math.cos(a); hs = Math.sin(a); }
  const inBody = by.body.move ? by.body : null; // 몸 자체가 물결치는 펫(고래): 매달린 것은 매달린 자리의 틀을 따른다
  for (const l of m.layers) {
    const { from, to } = l, d = l.d, show = l.show ? s[l.show] ?? s.shut : l.front ? d?.front || 0 : l.move === 'orbit' ? 1 - (s.drive[l.n + '2'] ? 0 : d?.front || 0) : 1;
    if (show <= .01) { for (let k = from; k < to; k++) { out[k * 4] = out[k * 4 + 1] = -99; out[k * 4 + 2] = 0; out[k * 4 + 3] = 1; } continue; }
    const onHead = l.on === 'head' || l.n === 'head'; let fx, fy, fc = 1, fs = 0; const pinned = !l.on && l.n !== 'body';
    if (inBody && l.on === 'body' && l.at && l.n !== 'ribbon' && !l.show) { own(inBody, l.at[0], l.at[1], s, q0); own(inBody, l.at[0] + 6, l.at[1], s, q1); fx = q0[0]; fy = q0[1]; const a = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]); fc = Math.cos(a); fs = Math.sin(a); }
    const slow = l.n === 'ribbon' ? .6 : 1;
    for (let k = from; k < to; k++) {
      let X = x[k], Y = y[k], light = 1; const ox = X, oy = Y;
      if (l.move === 'orbit' || l.move === 'float') { const f = d || (l.still ||= {}); if (!d) { const w = l.at[0] * .03; f.x = 6 * Math.sin(s.time * .8 + w) - s.gust * 22; f.y = 6 * Math.sin(s.time * 1.2 + w) - s.gust * 6; f.r = .2 * Math.sin(s.time + w) - s.gust * .5; } const z = f.z ?? 1, c = Math.cos(f.r || 0) * z, e = Math.sin(f.r || 0) * z, rx = X - l.at[0], ry = Y - l.at[1]; X = l.at[0] + rx * c - ry * e + (f.x || 0); Y = l.at[1] + rx * e + ry * c + (f.y || 0); light = f.light ?? 1; }
      else {
        if (l.on === 'head' && l.d || l.on !== 'head' && l.move && l !== inBody) { own(l, X, Y, s, o); X = o[0]; Y = o[1]; light = o[2]; }
        if (onHead) { X += turn * dome(X, Y, spec.face); const rx = X - neck[0], ry = Y - neck[1]; X = hx + rx * hc - ry * hs; Y = hy + rx * hs + ry * hc; }
        else if (!pinned) {
          if (fx !== undefined) { const rx = X - l.at[0], ry = Y - l.at[1]; X = fx + rx * fc - ry * fs; Y = fy + rx * fs + ry * fc; } else if (inBody) { own(inBody, X, Y, s, o); X += (o[0] - X) * slow; Y += (o[1] - Y) * slow; }
          body(m, X, Y, s, o); X += (o[0] - X) * slow; Y += (o[1] - Y) * slow;
        }
      }
      let a = show; if (l.front && l.r && l.move === 'twist') a *= smooth(.1, .24, Math.hypot(ox - l.at[0], oy - l.at[1]) / l.r); if (l.n === 'glow') a *= s.glow ?? 1;
      out[k * 4] = X; out[k * 4 + 1] = Y; out[k * 4 + 2] = a; out[k * 4 + 3] = light * (l.n === 'tailF' ? .97 : 1);
    }
  }
  const up = clamp((m.stand ? s.jump : -s.y + 14) / 110), g = m.geo; for (let i = 0; i < 4; i++) { const k = m.shadow + i, w = spec.shadow === 0 ? 0 : 1; out[k * 4] = g.cx + (x[k] - g.cx) * (1 - up * .35) + s.x * .8 + s.rump * .4; out[k * 4 + 1] = y[k]; out[k * 4 + 2] = w * (m.stand ? .9 : .6) * (1 - up * .6); out[k * 4 + 3] = 1; }
  m.sparks.forEach((p, i) => { // 반짝이 · 꽃잎 · 나뭇잎: 바람(gust)을 타고 따로 떠다닌다
    const far = .4 + (i * .37 % 1) * .9, t = s.time * (.8 + (i % 5) * .14) + i * 2.4, tw = Math.max(0, Math.sin(s.time * .9 - i * 1.13)) ** 6, z = .92 + .1 * Math.sin(t * 1.7) + tw * .35 * (1.2 - p.big), r = Math.sin(t * .8) * (.1 + p.big * .5) + s.gust * far * .5, c = Math.cos(r) * z, d = Math.sin(r) * z, ox = Math.sin(t * .63) * 5 * far - s.gust * 26 * far + s.x * .3, oy = Math.sin(t) * 6 * far - s.gust * 9 * far * Math.sin(i * 1.9) + (m.stand ? -s.jump * .25 : s.y * .3) * far;
    for (let k = p.from; k < p.from + 4; k++) { const rx = x[k] - p.x, ry = y[k] - p.y; out[k * 4] = p.x + rx * c - ry * d + ox; out[k * 4 + 1] = p.y + rx * d + ry * c + oy; out[k * 4 + 2] = .82 + .16 * tw; out[k * 4 + 3] = 1 + tw * .25; }
  }); return out;
}
export function kitAtlas(img, spec) { // 판 왼쪽 아래에 그림자를 그려 넣는다
  const c = document.createElement('canvas'), [w, h] = spec.atlas; c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0); if (spec.shadow === 0) return c;
  g.clearRect(0, h - 32, 126, 32); g.translate(63, h - 16); g.scale(60, 14); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, '#1b3c3258'); f.addColorStop(.55, '#1b3c3230'); f.addColorStop(1, '#1b3c3200'); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); return c;
}
// 기쁠 때 쓰는 응원 그림 한 장: 부분으로 나누지 않고, 날개 · 꼬리 자리만 부드럽게 돌린다. fields = [[신호 이름, x, y, 방향 x, 방향 y, 시작 거리, 끝 거리, 벌어진 각도, 세기], …]
export function buildSheet(fields, kind, info, img) {
  const C = 26, g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), K = C * 4; g.canvas.width = g.canvas.height = K; g.drawImage(img, 0, 0, K, K); const px = g.getImageData(0, 0, K, K).data; let bits = '';
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { let on = 0; for (let b = Math.max(0, j * 4 - 1); b < Math.min(K, j * 4 + 5) && !on; b++) for (let a = Math.max(0, i * 4 - 1); a < Math.min(K, i * 4 + 5); a++) if (px[(b * K + a) * 4 + 3] > 2) { on = 1; break; } bits += on; } bits += '000'; let cells = ''; for (let i = 0; i + 3 < bits.length; i += 4) cells += parseInt(bits.slice(i, i + 4), 2).toString(16); // 비어 있는 칸은 그리지 않는다
  const m = buildKit({ atlas: [512, 512], kind, area: info.b, base: info.base, shadow: 0, layers: [{ n: 'body', box: [0, 0, 512, 512], uv: [0, 0], cells: [C, C, cells] }], sparks: [] });
  m.fields = fields.map(([n, x, y, dx, dy, r0, r1, open, k = 1]) => { const w = new Float32Array(m.count), l = Math.hypot(dx, dy), t = new Float32Array(m.count); for (let i = 0; i < m.count; i++) { const rx = m.x[i] - x, ry = m.y[i] - y, r = Math.hypot(rx, ry), c = (rx * dx + ry * dy) / l / (r || 1); w[i] = smooth(r0, r1, r) * smooth(Math.cos(open), Math.cos(open * .45), c) * k; t[i] = Math.min(1, r / 260); } return { n, x, y, w, t }; }); return m;
}
export function deformSheet(m, s) {
  const { x, y, out } = m; for (let k = 0; k < m.count; k++) { let X = x[k], Y = y[k]; for (const f of m.fields) if (f.w[k] > .001) { const d = s.drive[f.n], th = d ? d.a.ago((d.lag ?? .12) * f.t[k]) * f.w[k] : 0, c = Math.cos(th), e = Math.sin(th), rx = X - f.x, ry = Y - f.y; X = f.x + rx * c - ry * e; Y = f.y + rx * e + ry * c; } body(m, X, Y, s, o); out[k * 4] = o[0]; out[k * 4 + 1] = o[1]; out[k * 4 + 2] = 1; out[k * 4 + 3] = 1; }
  for (let i = 0; i < 4; i++) out[(m.shadow + i) * 4 + 2] = 0; return out;
}
export class KitPlayer { // 가만히 · 대표 동작 · 누르기는 부분 그림, 기쁠 때는 응원 그림
  constructor(stage, spec, img, info, Star, { seed = 7, auto = true, cheer = null } = {}) {
    for (const l of spec.layers) if (l.e) { const k = Math.hypot(...l.e); l.ex = l.e[0] / k; l.ey = l.e[1] / k; } this.stage = stage; this.mesh = buildKit(spec); this.gl = stage.add(kitAtlas(img, spec), this.mesh); this.star = new Star({ seed, auto, mesh: this.mesh });
    if (cheer) { const a = info.auto('cheer'); this.sheet = buildSheet(this.star.fields, spec.kind, { b: a.b, base: a.b[3] - 4 }, cheer); this.sheetGl = stage.add(cheer, this.sheet); }
  }
  scene(name) { this.star.scene(name); } tap(x, y) { this.star.tap(x, y); }
  update(dt) { this.star.advance(dt); return this.star.s; }
  draw(box) { const s = this.star.s; if (s.cheer && this.sheet) this.stage.draw(this.sheetGl, deformSheet(this.sheet, s), box); else this.stage.draw(this.gl, deformKit(this.mesh, s), box); }
  end() { this.stage.drop(this.gl); if (this.sheet) this.stage.drop(this.sheetGl); }
}
export { Stage };
