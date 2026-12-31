// 사람처럼 하는 경찰·도둑 (균형 재기에만 씀). 진짜 cr.js 에 끼워서 돌림: load.js 가 파일을 읽어 메모리에서만 이어 붙이므로 서버에서는 켜질 수 없음
// 앞만 보이고, 반응이 느리고, 가까운 것만 알아챔. 다만 폰이 알려 주는 것(가까운 도둑 화살표·「동네 자리」·호루라기)은 사람도 앎
//   경찰은 감옥 문이 흔들린다는 진동을 받으면 가끔 막으러 감
//   P.hc·P.hr = 경찰·도둑 가운데 사람처럼 하는 비율(나머지는 게임 봇) · P.lv = 솜씨(1 보통, .7 서툶, 1.3 잘함) · P.arrow = 가까운 도둑 화살표를 따라가는 비율(화면은 24 안을 벽 너머까지 가리킴)
//   P.mix = 1 이면 한 반처럼 사람마다 다름: 솜씨는 lv 의 .7~1.3 배, 화살표를 따라가는 비율은 0~1 에서 제각각
module.exports = (S, P) => {
  const { C, V, B, all, dist, free, cop, misty, way, dash, smoke, whistle, rand } = S, kid = (p) => p.kid || (p.kid = P.mix ? { lv: (P.lv || 1) * rand(.7, 1.3), arrow: Math.random() } : { lv: P.lv || 1, arrow: P.arrow || 0 });   // 한 사람의 솜씨
  // 안 움직이는 자리까지의 거리표는 판이 바뀌어도 같으니 한 번만 만듦(재는 시간 줄이기)
  const memo = new Map(), still = (r, o) => { const k = `${o.x.toFixed(2)},${o.z.toFixed(2)},${JSON.stringify(r.g.zone)}`; let f = memo.get(k); if (!f) memo.set(k, f = r.g.w.field([o])); return f; };
  const gate = (r) => { const k = 'g' + JSON.stringify(r.g.zone); let f = memo.get(k); if (!f) memo.set(k, f = r.g.w.field(C.GATES.map(q => C.out(q.a, V.jailR + V.resR * .6)))); return f; };
  const face = (p) => { const e = Math.hypot(p.vx || 0, p.vz || 0); if (e > .4) p.fc = Math.atan2(p.vx, p.vz); return p.fc || 0; };
  const front = (p, q, half) => { const a = Math.atan2(q.x - p.x, q.z - p.z) - face(p); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half; };
  function humCop(r, p, now) {
    const K = kid(p), L0 = K.lv;
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0 }); face(p); if (now < ai.t) return; ai.t = now + rand(260, 480) / L0; if (g.sub !== 'hunt') return B.steer(p, null);
    const m = .3 / L0; let s = null; const T = all(r).filter(q => free(q) && now > q.safe - 300 && !misty(g, q, now)), see = T.filter(q => (g.seen.get(q.id) || 0) > now || dist(p, q) < 3 || (dist(p, q) < 24 && front(p, q, 1) && w.line(p.x, p.z, q.x, q.z)));
    // 「감옥 문이 흔들려요!」 진동: 가까이 있고 눈앞에 도둑이 없으면 열에 넷쯤은 달려감
    if (g.shook && ai.sk !== g.shook) { ai.sk = g.shook; ai.def = C.fromJail(p.x, p.z) < 32 && Math.random() < .4 * L0 ? now + 7000 : 0; } if (g.shook && now < ai.def && !see.some(q => dist(p, q) < 6)) { ai.last = null; return B.steer(p, C.fromJail(p.x, p.z) > V.jailR + 1.2 ? w.down(gate(r), p.x, p.z) : null, m); }
    if (!see.length && K.arrow) { if (!(now < ai.arT)) { ai.arT = now + 2500; ai.ar = Math.random() < K.arrow; } if (ai.ar) { const q = T.filter(q => dist(p, q) < 24).sort((a, b) => dist(p, a) - (a.jw >= 0 ? 6 : 0) - dist(p, b) + (b.jw >= 0 ? 6 : 0))[0]; if (q) { if (!ai.af || ai.af.id !== q.id || now - ai.af.at > 700) ai.af = { id: q.id, at: now, f: w.field([q], 130) }; ai.last = null; return B.steer(p, w.down(ai.af.f, p.x, p.z), m); } } }
    see.sort((a, b) => dist(p, a) * (a.id === ai.tg ? .6 : 1) * (a.jw >= 0 ? .8 : 1) - dist(p, b) * (b.id === ai.tg ? .6 : 1) * (b.jw >= 0 ? .8 : 1)); const q = see[0];
    if (q) { ai.tg = q.id; ai.last = { x: q.x, z: q.z, at: now, n: 0 }; const d = dist(p, q), k = Math.min(.25, d / 10) * L0, x = q.x + (q.vx || 0) * k - p.x, z = q.z + (q.vz || 0) * k - p.z, e = Math.hypot(x, z) || 1; s = { x: x / e, z: z / e }; if (d < 2.1 && now >= p.cd && Math.random() < .5 * L0) { const j = rand(-.3, .3) / L0, c = Math.cos(j), n = Math.sin(j); dash(r, p, s.x * c - s.z * n, s.x * n + s.z * c, now); } }
    else if (ai.last && now - ai.last.at < 4000 && dist(p, ai.last) > 1) s = w.down(ai.last.f || (ai.last.f = w.field([ai.last], 130)), p.x, p.z);   // 마지막으로 본 곳까지
    else {
      ai.tg = null; if (now >= p.wh && Math.random() < .12) whistle(r, p, now);
      if (!ai.sp || now > ai.sp.end || dist(p, ai.sp) < 2.4) { const t = all(r).filter(free).sort((a, b) => dist(p, a) - dist(p, b))[0]; if (t) { const o = g.ok.map(i => C.SPOTS[i]).sort((a, b) => dist(a, t) - dist(b, t))[0], [x, z] = w.free(o.x, o.z); ai.sp = dist(p, { x, z }) < 2.6 ? { x: t.x, z: t.z, end: now + 2500 } : { x, z, spot: 1, end: now + 5000 }; } }   // 폰이 알려 주는 「동네 자리」로
      if (ai.sp) s = w.down(ai.sp.f || (ai.sp.f = ai.sp.spot ? still(r, ai.sp) : w.field([ai.sp], 260)), p.x, p.z);
    }
    B.steer(p, s, m);
  }
  function humThief(r, p, now) {
    const L0 = kid(p).lv;
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0, go: null, till: 0 }); face(p); if (now < ai.t) return; ai.t = now + rand(260, 480) / L0; const awake = g.sub === 'hunt', m = .3 / L0; let s = null;
    const c = !awake ? null : all(r).filter(q => cop(q) && (dist(p, q) < 3.2 || (dist(p, q) < 7 && Math.random() < .55 * L0) || (dist(p, q) < 18 && front(p, q, 1) && w.line(p.x, p.z, q.x, q.z)))).sort((a, b) => dist(p, a) - dist(p, b))[0], cd = c ? dist(p, c) : 99, jail = all(r).filter(q => q.st === 'j').length;
    if (!ai.go || now > ai.till || (p.jw >= 0) !== (ai.go.k === 'd') || (ai.go.k === 'j' && (!g.jw[ai.go.i] || g.jw[ai.go.i] !== ai.go.o || ai.go.o.st === 1)) || (ai.go.k === 's' && !jail)) {
      const L = []; ai.till = now + rand(5000, 9000); if (p.jw >= 0) g.dens.forEach((o, i) => L.push({ k: 'd', i, o, v: w.at(still(r, o), p.x, p.z) })); else { g.jw.forEach((o, i) => { if (o.st !== 1) L.push({ k: 'j', i, o, v: (w.at(o.st === 0 ? still(r, o) : way(r, o), p.x, p.z) + 3) * rand(.7, 1.35) }); }); if (jail) L.push({ k: 's', i: 0, o: { x: C.JAIL.x, z: C.JAIL.z }, v: (w.at(gate(r), p.x, p.z) + 12) * rand(.7, 1.5) - Math.min(3, jail) * 3 }); } ai.go = L.sort((a, b) => a.v - b.v)[0] || null; }
    const T = ai.go, goal = !T ? null : T.k === 's' ? gate(r) : T.o.st ? way(r, T.o) : still(r, T.o), gd = goal ? w.at(goal, p.x, p.z) : 99;
    if (cd < 7 && now > p.safe - 400 && !(T && T.k === 'd' && gd < 5 && gd < cd + 1)) {
      let x = p.x - c.x, z = p.z - c.z, e = Math.hypot(x, z) || 1; x /= e; z /= e; let best = null, bv = -1e9; for (const j of [0, .6, -.6, 1.2, -1.2]) { const X = x * Math.cos(j) - z * Math.sin(j), Z = x * Math.sin(j) + z * Math.cos(j); const v = (w.line(p.x, p.z, p.x + X * 3.5, p.z + Z * 3.5) ? 0 : -3) - Math.abs(j) + rand(0, .6) + (ai.fx ? (X * ai.fx + Z * ai.fz) * .6 : 0); if (v > bv) { bv = v; best = { x: X, z: Z }; } } s = best; ai.fx = s.x; ai.fz = s.z;   // 앞이 트인 쪽으로 도망
      if (cd < 2.2) { if (now >= p.cd && Math.random() < .5 * L0) dash(r, p, s.x, s.z, now); else if (now < p.cd && p.smokes && Math.random() < .2 * L0) smoke(r, p, now); }
    } else if (goal) { ai.fx = 0; if (T.k === 's') { if (C.fromJail(p.x, p.z) > V.jailR + V.resR * .8) s = w.down(goal, p.x, p.z); } else { const d = dist(p, T.o); if (d > (T.k === 'j' ? V.pickR * .55 : .5)) s = d < 1.6 && w.line(p.x, p.z, T.o.x, T.o.z) ? { x: T.o.x - p.x, z: T.o.z - p.z } : w.down(goal, p.x, p.z); } }
    B.steer(p, s, m);
  }
  return {
    cop: (bot) => (r, p, now) => { if (p.hum === undefined) p.hum = Math.random() < (P.hc || 0); (p.hum ? humCop : bot)(r, p, now); },
    thief: (bot) => (r, p, now) => { if (p.humT === undefined) p.humT = Math.random() < (P.hr || 0); (p.humT && p.st !== 'j' ? humThief : bot)(r, p, now); },
  };
};
