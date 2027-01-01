// town-sway.js — 부딪히면 흔들리는 가벼운 물건(고깔·입간판·학원 앞 배너). 자리는 town.json 의 sway(tools/blender/town/sway.py 가 적음)
// 그림만 흔들림: 막는 벽·점수·서버는 그대로이고, 폰과 빔이 저마다 눈에 보이는 사람들의 움직임으로 셈함. 기울이기는 타일 셰이더(zt-3d.js TV)가 물건의 가운데 점(aL)을 보고 함
export const MAX = 6, REACH = .62, PICK = .14;   // 한 번에 흔들리는 수 · 몸 가운데가 물건 겉에 이만큼 가까우면 닿음(벽과 팔 띄우기 때문에 보통 .48, 멀면 .61 까지만 다가갈 수 있음) · 물건 가운데에서 이 안의 조각이 함께 기움
// hz 1초에 몇 번 흔들리나 · z 잦아드는 정도 · peak 걷다가 부딪혔을 때 기우는 각 · max 가장 크게 · lean 기대고 있는 동안 · side 넓은 쪽으로는 덜 기움
export const KIND = [{ hz: 2.2, z: .15, peak: .40, max: .62, lean: .16, side: 1 }, { hz: 2.5, z: .17, peak: .38, max: .48, lean: .10, side: .6 }, { hz: 1.5, z: .18, peak: .13, max: .20, lean: .05, side: .6 }];

export function sways(list) {
  const cell = (x, z) => Math.floor(x / 3) * 4096 + Math.floor(z / 3), H = new Map(), live = new Set(), near = [];
  const all = (list || []).map(([k, x, z, w, d, h, ry]) => { const p = { k, x, z, w: w / 2, d: d / 2, h, s: Math.sin(ry), c: Math.cos(ry), ax: 0, az: 0, vx: 0, vz: 0, tx: 0, tz: 0, hit: new Map() }; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const n = cell(x + i * 3, z + j * 3); H.has(n) ? H.get(n).push(p) : H.set(n, [p]); } return p; });
  const S = {
    /** on(물건, 사람, 정면 정도 0~1) = 방금 부딪힘(소리·떨림용) */
    all, live, on: null, pos: new Float32Array(MAX * 4), rot: new Float32Array(MAX * 4), n: 0, t: 0,
    /** 사람 가운데(x, z)에서 물건 겉까지의 거리 */
    gap: (p, x, z) => { const a = x - p.x, b = z - p.z; return Math.hypot(Math.max(0, Math.abs(a * p.c - b * p.s) - p.w), Math.max(0, Math.abs(a * p.s + b * p.c) - p.d)); },
    /** who = 사람들 [{ id, x, z, on }], (cx, cz) = 카메라 자리, r = 이 안에서만 셈 */
    step(who, cx, cz, dt, r = 24) {
      if (!all.length || !(dt > 0)) return; dt = Math.min(.05, dt); S.t += dt;
      for (const w of who) {
        const x0 = w.swx ?? w.x, z0 = w.swz ?? w.z; w.swx = w.x; w.swz = w.z; if (w.on === false || Math.abs(w.x - cx) > r || Math.abs(w.z - cz) > r) continue; const L = H.get(cell(w.x, w.z)); if (!L) continue;
        const mx = w.x - x0, mz = w.z - z0, v = Math.hypot(mx, mz) / dt; if (v > 30) continue;   // 순간 이동
        for (const p of L) {
          const g = S.gap(p, w.x, w.z); if (g >= REACH) continue; let nx = p.x - w.x, nz = p.z - w.z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const into = (mx * nx + mz * nz) / dt, old = S.t - (p.hit.get(w.id) ?? -9) > .25; p.hit.set(w.id, S.t); live.add(p); const K = KIND[p.k];
          if (v > .3) { nx = nx * .6 + mx / dt / v * .4; nz = nz * .6 + mz / dt / v * .4; }   // 미는 쪽: 나에게서 물건 쪽 + 가던 쪽
          const t = (1 - g / REACH) * K.lean; p.tx += nx * t; p.tz += nz * t; if (old && v > .5 && into > -.4 * v) { const i = Math.min(2, (.5 * v + .5 * Math.max(0, into)) / 3.5) * K.peak * K.hz * 6.283; p.vx += nx * i; p.vz += nz * i; if (S.on) S.on(p, w, into / v); }
        }
      }
      for (const p of live) {
        const K = KIND[p.k], o = K.hz * 6.283, n = Math.ceil(dt / .012), h = dt / n; if (K.side < 1) { const a = p.tx * p.c - p.tz * p.s, b = p.tx * p.s + p.tz * p.c; p.tx = a * K.side * p.c + b * p.s; p.tz = -a * K.side * p.s + b * p.c; const e = p.vx * p.c - p.vz * p.s, q = (1 - Math.exp(-dt * 30)) * (1 - K.side) * e; p.vx -= q * p.c; p.vz += q * p.s; }
        for (let i = 0; i < n; i++) { p.vx += (-(p.ax - p.tx) * o * o - 2 * K.z * o * p.vx) * h; p.vz += (-(p.az - p.tz) * o * o - 2 * K.z * o * p.vz) * h; p.ax += p.vx * h; p.az += p.vz * h; } const l = Math.hypot(p.ax, p.az); if (l > K.max) { p.ax *= K.max / l; p.az *= K.max / l; p.vx *= .4; p.vz *= .4; }
        if (!p.tx && !p.tz && l < .003 && Math.hypot(p.vx, p.vz) < .05) { p.ax = p.az = p.vx = p.vz = 0; p.hit.clear(); live.delete(p); } p.tx = p.tz = 0;
      }
      near.length = 0; for (const p of live) near.push(p); if (near.length > MAX) near.sort((a, b) => (a.x - cx) ** 2 + (a.z - cz) ** 2 - (b.x - cx) ** 2 - (b.z - cz) ** 2); S.n = Math.min(MAX, near.length);
      for (let i = 0; i < S.n; i++) { const p = near[i], l = Math.hypot(p.ax, p.az) || 1e-6, s = Math.sin(l), a = p.ax / l, b = p.az / l, e = Math.abs(a * p.c - b * p.s) * p.w + Math.abs(a * p.s + b * p.c) * p.d; S.pos.set([p.x, p.z, PICK, s * e * .9], i * 4); S.rot.set([a, b, s, Math.cos(l)], i * 4); }   // 넷째 값 = 밑동 모서리가 땅에 안 박히게 들어 올리는 만큼
    },
  }; return S;
}
/** 타일 셰이더에 끼우는 조각. c = 조각의 가운데, p = 점 */
export const SWAY = `uniform vec4 uWa[${MAX}], uWb[${MAX}]; uniform int uWn; void sway(vec3 c, inout vec3 p){ if (c.y > 1.05) return; for (int i = 0; i < ${MAX}; i++) { if (i >= uWn) break; vec4 a = uWa[i], b = uWb[i]; vec2 e = c.xz - a.xy; if (dot(e, e) > a.z * a.z) continue; vec2 q = p.xz - a.xy; float l = dot(q, b.xy), y = p.y; p.xz += b.xy * (l * (b.w - 1.) + y * b.z); p.y = y * b.w - l * b.z + a.w; return; } }\n`;
