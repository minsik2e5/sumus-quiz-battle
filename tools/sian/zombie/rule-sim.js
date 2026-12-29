// 좀비 섬 규칙 모의 실험. 길이 단위 = 지금 퀴즈쇼 섬 반지름, 사람 속도 0.92/초 (server.js SPEED)
let VH = 0.92; const DT = 0.05, BODY = 0.085; // 닿는 거리(캐릭터 몸통쯤)
const rnd = (a, b) => a + Math.random() * (b - a);
function play(o) {
  const { N, R, z0, vz, T, rush = 0, rushV = 0, dash = true, lunge = true, cure = 0, walk = 0.92 } = o; VH = walk; let cured = 0;
  const obs = []; const nOb = Math.round(R * R * 1.6); for (let i = 0; i < nOb; i++) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * R * 0.85; obs.push([Math.cos(a) * r, Math.sin(a) * r, 0.13]); }
  const P = []; for (let i = 0; i < N; i++) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * R * 0.9; P.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: false, sk: rnd(0.55, 1), dx: 0, dy: 0, nx: 0, cd: rnd(0, 3), d: 0, st: 0, k: 0, at: 0, near: 0 }); }
  for (let i = 0; i < z0; i++) { P[i].z = true; P[i].x = rnd(-0.1, 0.1); P[i].y = rnd(-0.1, 0.1); P[i].st = 3; P[i].at = 0; }  // 좀비는 가운데서 3초 뒤 출발
  let end = T, half = null; const hist = [];
  for (let t = 0; t < T; t += DT) {
    const hs = P.filter(p => !p.z).length; if (!hs) { end = t; break; } if (half === null && hs <= (N - z0) / 2) half = t;
    if (cure && t > 5 && t < T - 15 && Math.floor(t / cure) !== Math.floor((t - DT) / cure)) { const zs = P.filter(p => p.z && p.at > 0); if (zs.length > 1) { const c = zs[Math.floor(Math.random() * zs.length)]; c.z = false; c.st = 1; c.safe = t + 3; cured++; } }
    for (const p of P) {
      if (p.st > 0) { p.st -= DT; continue; }
      p.cd -= DT; p.d -= DT; p.nx -= DT;
      if (p.nx <= 0) { p.nx = rnd(0.18, 0.42) / p.sk;           // 사람은 0.2~0.7초마다 방향을 다시 정함
        if (p.z) { let b = null, bd = 9e9; for (const q of P) if (!q.z) { const d = Math.hypot(q.x - p.x, q.y - p.y) * rnd(0.8, 1.25); if (d < bd) bd = d, b = q; }
          if (b) { const lead = Math.min(0.5, bd / VH) * p.sk; let x = b.x + b.dx * VH * lead - p.x, y = b.y + b.dy * VH * lead - p.y, m = Math.hypot(x, y) || 1; p.dx = x / m; p.dy = y / m; if (lunge && bd < 0.34 && p.cd <= 0) { p.d = 0.3; p.cd = 5; } } }
        else { let x = 0, y = 0, mn = 9e9; for (const q of P) if (q.z) { const ax = p.x - q.x, ay = p.y - q.y, d = Math.hypot(ax, ay) || .01; if (d < 1.1) { x += ax / d / (d * d + .02); y += ay / d / (d * d + .02); } if (d < mn) mn = d; }
          const r = Math.hypot(p.x, p.y), w = Math.max(0, r / R - 0.7) * 26; x -= p.x / (r || 1) * w; y -= p.y / (r || 1) * w;
          if (mn > 1.1) { if (Math.random() < 0.5) { const a = rnd(0, 6.283); x += Math.cos(a) * 3; y += Math.sin(a) * 3; } else { x = y = 0; } }
          const a = Math.atan2(y, x) + rnd(-1, 1) * (1.15 - p.sk) * 1.1, m = Math.hypot(x, y) < .01 ? 0 : 1; p.dx = Math.cos(a) * m; p.dy = Math.sin(a) * m; if (dash && mn < 0.26 && p.cd <= 0 && Math.random() < p.sk) { p.d = 0.3; p.cd = 6; } } }
      const v = VH * (p.z ? vz + (t > T - rush ? rushV : 0) : 1) * (p.d > 0 ? 1.8 : 1); p.x += p.dx * v * DT; p.y += p.dy * v * DT;
      for (const b of obs) { const ax = p.x - b[0], ay = p.y - b[1], d = Math.hypot(ax, ay); if (d < b[2]) { p.x = b[0] + ax / d * b[2]; p.y = b[1] + ay / d * b[2]; } }
      const r = Math.hypot(p.x, p.y); if (r > R) { p.x *= R / r; p.y *= R / r; }
    }
    for (const p of P) if (p.z && p.st <= 0) for (const q of P) if (!q.z && !(q.safe > t) && Math.hypot(p.x - q.x, p.y - q.y) < BODY) { q.z = true; q.st = 1.5; q.at = t; p.k++; for (const w of P) if (w.z && w !== p && w !== q && Math.hypot(w.x - q.x, w.y - q.y) < 0.55) w.as = (w.as || 0) + 1; p.st = 0.6; break; }
  }
  const Z = P.filter(p => p.z);
  return { surv: N - Z.length, end, half: half ?? T, zero: Z.filter(p => !p.k && !p.as).length / Math.max(1, Z.length), early: P.filter(p => p.z && p.at > 0 && p.at < 10).length / N, top: Math.max(...P.map(p => p.k)) };
}
function many(o, n) { const a = []; for (let i = 0; i < n; i++) a.push(play(o)); const q = (f, p) => a.map(f).sort((x, y) => x - y)[Math.floor(p * (n - 1))], m = f => a.reduce((s, x) => s + f(x), 0) / n;
  return { 생존평균: +m(x => x.surv).toFixed(1), 전멸판: Math.round(m(x => x.surv === 0) * 100) + '%', 끝난시간: Math.round(m(x => x.end)), 절반감염: Math.round(q(x => x.half, .5)), 잡기도도움도0: Math.round(m(x => x.zero) * 100) + '%', '10초안탈락': Math.round(m(x => x.early) * 100) + '%' }; }
module.exports = { many };
if (require.main === module) { const part = process.argv[2];
  const [N, set] = [+process.argv[2], process.argv[3]];
  const c = { 가: { c: .5, walk: .7 }, 나: { c: .58, walk: .7 }, 다: { c: .65, walk: .92 } }[set];
  for (const rushV of [0.04, 0.08]) { const R = Math.max(1.35, +(c.c * Math.sqrt(N)).toFixed(2)); console.log(`${N}명 ${set} 섬${R}배 걸음${c.walk} 막판+${rushV}`, JSON.stringify(many({ N, R, walk: c.walk, z0: Math.max(1, Math.round(N / 8)), vz: 0.92, T: 75, rush: 15, rushV, cure: 15 }, N > 20 ? 40 : 100))); }
}
