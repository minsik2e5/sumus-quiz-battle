// 경찰과 도둑 (3D 선부동을 걷는 맛보기 = 시험판) — 서버. 숫자·자리는 public/cr-map.js, 공용 틀은 town-game.js, 화면과 주고받는 말은 docs/cr-protocol.md
// 한 판: 도둑이 먼저 흩어짐(10초, 경찰은 파출소에서 기다림) → 도둑은 보석을 집어 아지트로 나르고, 경찰은 닿으면 잡아 시계탑 감옥에 넣음.
// 남은 도둑이 감옥 울타리에서 버티면 문이 열려 친구가 풀림. 보석 목표를 채우면 도둑 승, 모두 갇히거나 시간이 다 되면 경찰 승. 판 점수를 더해 순위.
const makeGame = require('../../../../minigame');
const C = require('../../../../public/cr-map.js'), town = require('../../../../town-game');

module.exports = function createCR(ctx) {
  const { rand } = ctx, V = C.V, B = town(ctx, () => game), { all, here, dist, pick } = B;
  const RUSH = 30000, BREAK_MS = 8000, HOLD = 700, GONE = 8000, DROP_MS = 18000;   // 막판 · 쉬는 시간 · 잡은 경찰이 멈칫하는 시간 · 끊긴 지 이만큼이면 없는 사람 · 떨어진 보석이 새 자리로 옮겨지기까지
  const PT = { jewel: 20, save: 12, catch: 15, win: 20, near: 3 };
  const TUT = { show: 3, steps: ['walk', 'look', 'dash', 'jewel', 'rescue'] };   // 첫 판 튜토리얼 (장면과 판정은 화면 town-tut.js)
  // p.st: 'c' 경찰 · 'h' 도둑 · 't' 막 잡힌 도둑 · 'j' 감옥 안. p.away = 끊긴 지 오래돼 없는 사람(화면에 안 나오고 세지 않음)
  const cop = (p) => p.st === 'c' && !p.away, free = (p) => p.st === 'h' && !p.away, thief = (p) => p.st !== 'c' && !p.away;
  const misty = (g, p, now) => g.fog.some(f => now < f.end && dist(f, p) < V.smokeR);
  const hot = (g, now) => g.sub === 'hunt' && g.endAt - now < RUSH;

  /** 그 사람 폰에만: 내 형편. 서버가 자리를 옮겼으면 me(폰이 그 자리로 감), 아니면 e 의 k: 'my'(자리·보던 쪽은 그대로) */
  function me(r, p, now = Date.now()) {
    const o = { st: p.st, jw: p.jw >= 0 && r.g.jw[p.jw] ? r.g.jw[p.jw].c : -1, slow: p.slow ? 1 : 0, safe: Math.max(0, p.safe - now), smoke: p.smokes, wh: Math.max(0, p.wh - now), hold: Math.max(0, p.stun - now), auto: p.st === 'j' && !p.autoed ? Math.max(0, p.jailAt + V.autoMs - now) : 0 };
    if (p.epS !== p.ep) { p.epS = p.ep; B.me(p, o); } else game.toPlayer(p, 'e', Object.assign({ k: 'my' }, o));
  }
  const fresh = (p) => Object.assign(p, { st: 'h', jw: -1, on: -1, pw: 0, turnAt: 0, jailAt: 0, jailT: 0, jail: false, autoed: false, safe: 0, smokes: 1, wh: 0, guardT: 0, offT: 0, slow: false, tapE: 0, close: 0, nearAt: 0, cd: 0, dashEnd: 0, stun: 0, rp: 0, late: false, away: false, goneAt: 0, freeAt: 0, ai: null });
  const map = (r) => r.g.w || (r.g.w = C.world(B.META));

  /* ── 보석 ── */
  /** 새 보석이 놓일 자리 번호: 다른 보석·아지트와 멀고, 경찰 코앞이 아닌 곳 */
  function spot(r) {
    const g = r.g, cs = all(r).filter(cop); let b = -1, bv = -1;
    g.ok.forEach((i) => { const s = C.SPOTS[i]; if (g.den.includes(i) || g.jw.some(j => j.i === i && j.st === 0)) return; const v = Math.min(26, ...g.jw.filter(j => j.st === 0).map(j => dist(j, s))) * 1.2 + Math.min(18, ...cs.map(q => dist(q, s))) + (i === g.last ? -20 : 0) + rand(0, 16); if (v > bv) { bv = v; b = i; } });
    return b < 0 ? pick(g.ok) : b;
  }
  function lay(r, k, i) { const g = r.g, s = C.SPOTS[i], [x, z] = g.w.free(s.x, s.z); g.last = i; g.jw[k] = { i, c: g.tint++ % C.TINT.length, x, z, st: 0, by: null, at: 0, f: null }; }
  function take(r, p, k, now) {
    const g = r.g, j = g.jw[k], again = j.st === 2; j.st = 1; j.by = p.id; j.f = null; p.jw = k; p.on = -1; p.pw = 0;
    if (!again) g.pings.push({ x: j.x, z: j.z, at: now }); game.emit(r, 'e', { k: 'pick', id: p.id, i: k, c: j.c, x: +j.x.toFixed(2), y: +j.z.toFixed(2), again: again ? 1 : 0 }); me(r, p, now); game.emitPhase(r);
  }
  function drop(r, p, now) { const g = r.g, k = p.jw; if (k < 0 || !g.jw[k]) return; const j = g.jw[k], [x, z] = g.w.free(p.x, p.z); Object.assign(j, { st: 2, by: null, x, z, at: now, f: null }); p.jw = -1; game.emit(r, 'e', { k: 'drop', id: p.id, i: k, c: j.c, x: +x.toFixed(2), y: +z.toFixed(2) }); game.emitPhase(r); }
  function home(r, p, d, now) {
    const g = r.g, k = p.jw, c = g.jw[k].c; p.jw = -1; p.jewels++; p.rp += PT.jewel; g.got++; g.jw[k].st = 3; lay(r, k, spot(r));
    game.emit(r, 'e', { k: 'home', id: p.id, i: k, c, d, n: g.got, goal: g.goal }); me(r, p, now); if (g.got >= g.goal) return endRound(r, now, 'goal'); game.emitPhase(r); game.emitRoster(r);
  }

  /* ── 한 판 ── */
  function startRound(r, now) {
    const g = r.g, ps = all(r), L = ps.filter(here), n = L.length; g.round++; map(r); B.world(r, C.zone(n));
    for (const p of ps) { fresh(p); if (!here(p)) p.away = true; }
    const nc = C.cops(n), cs = new Set(L.slice().sort((a, b) => a.cops - b.cops || Math.random() - .5).slice(0, nc)); for (const p of cs) { p.st = 'c'; p.cops++; }
    const th = L.filter(p => p.st === 'h');
    // 보석·아지트: 놀이 구역 안에서. 아지트 둘은 파출소·감옥에서 멀고 서로도 멀게
    g.ok = C.SPOTS.map((s, i) => i).filter(i => !g.w.out(C.SPOTS[i].x, C.SPOTS[i].z, 2)); const fp = g.w.field([C.COPS]), far = g.ok.map(i => { const s = C.SPOTS[i]; return { i, s, v: Math.min(50, g.w.at(fp, s.x, s.z)) + Math.min(34, C.fromJail(s.x, s.z)) * 1.2 + rand(0, 22) }; }).sort((a, b) => b.v - a.v);
    const d1 = far[0], d2 = far.slice(1).map(q => ({ q, v: q.v + Math.min(50, dist(q.s, d1.s)) * 1.3 })).sort((a, b) => b.v - a.v)[0].q; g.den = [d1.i, d2.i]; g.dens = g.den.map(i => { const s = C.SPOTS[i], [x, z] = g.w.free(s.x, s.z); return { x, z, f: null }; }); g.w.dens = g.dens;
    Object.assign(g, { sub: 'hide', at: now, goAt: now + V.hideMs, endAt: now + r.cfg.time * 1000, got: 0, goal: C.goal(th.length, cs.size, r.cfg.time, r.adj || 1), jw: [], tint: Math.floor(rand(0, 6)), last: -1, fog: [], pings: [], seen: new Map(), pwJ: 0, knock: 0, shook: 0, sum: null, F: { at: 0, c: null, tg: new Map(), ass: 0, gate: null } });
    const J = B.apart(g.w, g.ok.filter(i => !g.den.includes(i)).map(i => Object.assign({ i }, C.SPOTS[i])), C.jewels(th.length)), pool = g.ok.filter(i => !g.den.includes(i)); J.forEach((k, a) => lay(r, a, pool[k]));
    B.gather(r, ps.filter(p => p.st === 'c'), C.COPS, 1.0);
    const hs = C.HIDES.filter(s => !g.w.out(s.x, s.z, 2)).sort(() => Math.random() - .5); ps.filter(p => p.st === 'h').forEach((p, i) => { const s = hs[i % hs.length]; B.place(r, p, s.x + rand(-1.2, 1.2), s.z + rand(-1.2, 1.2)); });
    r.phase = 'play'; for (const p of ps) { if (p.st === 'c') p.stun = g.goAt; me(r, p, now); } game.emitPhase(r); game.emitRoster(r);
  }
  function go(r) { r.g.sub = 'hunt'; for (const p of all(r)) if (p.st === 'c') { p.stun = 0; me(r, p); } game.emit(r, 'e', { k: 'go' }); game.emitPhase(r); }

  function caught(r, c, p, now) {
    const g = r.g, jw = p.jw >= 0; p.st = 't'; p.turnAt = now + V.catchMs; p.dashEnd = 0; p.on = -1; p.pw = 0; c.catches++; c.rp += PT.catch; c.stun = now + HOLD; p.life = Math.max(p.life, Math.round((now - (p.freeAt || g.at)) / 1000));
    game.emit(r, 'e', { k: 'catch', id: p.id, by: c.id, jw: jw ? 1 : 0, left: all(r).filter(free).length, x: +p.x.toFixed(2), y: +p.z.toFixed(2) }); if (jw) drop(r, p, now); me(r, p, now); me(r, c, now);
  }
  function lock(r, p, now) { const J = all(r).filter(q => q.st === 'j'), n = J.length; let k = 0; while (k < 40 && J.some(q => dist(q, C.cell(k)) < .7)) k++; const s = C.cell(k); p.st = 'j'; p.jail = true; p.jailAt = now; p.tapE = 0; B.place(r, p, s.x, s.z); p.x = p.cx = s.x; p.z = p.cz = s.z; game.emit(r, 'e', { k: 'jail', id: p.id, n: n + 1 }); me(r, p, now); }
  /** 감옥 문이 열림. by = 구한 사람들, 없으면 저절로 */
  function open(r, ps, by, now) {
    const g = r.g, m = by.length ? by.reduce((a, p) => ({ x: a.x + p.x / by.length, z: a.z + p.z / by.length }), { x: 0, z: 0 }) : null, G = m ? C.GATES.slice().sort((a, b) => dist(a, m) - dist(b, m))[0] : pick(C.GATES);
    ps.forEach((p, i) => { const o = C.out(G.a + (i - (ps.length - 1) / 2) * .22, V.jailR + .95); p.st = 'h'; p.jail = false; p.jailT += now - p.jailAt; p.jailAt = 0; p.safe = now + V.safeMs; p.freeAt = now; p.close = 0; if (!by.length) p.autoed = true; B.place(r, p, o.x, o.z); });
    for (const p of by) { p.saves += ps.length; p.rp += PT.save * ps.length; }
    g.pwJ = 0; g.shook = 0; game.emit(r, 'e', { k: 'free', ids: ps.map(p => p.id), by: by.map(p => p.id), a: G.a, left: all(r).filter(p => p.st === 'j').length }); for (const p of ps) me(r, p, now); game.emitPhase(r); game.emitRoster(r);
  }
  /** 경찰이 모두 나가 버리면 덜 해 본 도둑 한 명이 경찰이 됨 */
  function deputize(r, now) {
    const g = r.g, p = all(r).filter(q => free(q) && here(q)).sort((a, b) => a.cops - b.cops || !!a.bot - !!b.bot)[0]; if (!p || all(r).filter(thief).length < 2) return false;
    drop(r, p, now); p.st = 'c'; p.cops++; p.slow = false; p.wh = 0; B.place(r, p, C.COPS.x, C.COPS.z); p.stun = Math.max(g.goAt, now + 2500); game.emit(r, 'e', { k: 'newcop', id: p.id }); me(r, p, now); game.emitPhase(r); game.emitRoster(r); return true;
  }

  function endRound(r, now, why) {
    const g = r.g, ps = all(r), win = why === 'goal' ? 'r' : 'c';
    for (const p of ps) {
      if (p.st === 'j') p.jailT += now - p.jailAt; const side = p.st === 'c' ? 'c' : 'r'; if (side === 'r' && free(p)) p.life = Math.max(p.life, Math.round((now - (p.freeAt || g.at)) / 1000));
      if (side === win && !p.away && !(p.late && now - p.late < 30000)) { p.rp += PT.win; p.wins++; } p.score += p.rp;
    }
    // 다음 판 목표를 이 반에 맞춤: 도둑이 일찍 끝냈으면 조금 많이, 시간이 모자랐으면 조금 적게 (방이 살아 있는 동안 이어짐)
    if (why !== 'left') r.adj = Math.max(.4, Math.min(1.6, (r.adj || 1) * (why === 'goal' ? 1.03 + Math.min(.3, (g.endAt - now) / (r.cfg.time * 1000) * .6) : why === 'all' ? .88 : Math.max(.7, Math.min(.98, g.got / g.goal)) ** .6)));
    g.sum = { round: g.round, why, win, got: g.got, goal: g.goal, cops: ps.filter(p => p.st === 'c').map(p => p.id), free: ps.filter(free).map(p => p.id), jail: ps.filter(p => p.st === 'j' || p.st === 't').map(p => p.id), n: ps.length, top: ps.slice().sort((a, b) => b.rp - a.rp).slice(0, 3).map(p => ({ id: p.id, pt: p.rp })), pts: ps.map(p => [p.id, p.rp]) };
    r.phase = 'break'; g.nextAt = now + BREAK_MS; game.emitPhase(r); game.emitRoster(r);
  }

  /* ── 기술 ── */
  function dash(r, p, dx, dz, now) { if (p.away || (p.st !== 'c' && p.st !== 'h')) return false; const c = p.st === 'c'; if (!B.dash(r, p, dx, dz, now, c ? V.lungeCd : V.rollCd, c)) return false; if (!c) p.rolls++; return true; }
  function whistle(r, p, now) {
    const g = r.g; if (r.phase !== 'play' || g.sub !== 'hunt' || !cop(p) || now < p.wh - 60 || now < p.stun) return false; p.wh = now + V.whistleCd;
    const L = all(r).filter(q => free(q) && dist(p, q) < V.whistleR && !misty(g, q, now)); for (const q of L) g.seen.set(q.id, now + V.whistleMs); p.spots += L.length;
    game.emit(r, 'e', { k: 'whistle', id: p.id, x: +p.x.toFixed(2), y: +p.z.toFixed(2), ids: L.map(q => q.id) }); me(r, p, now); return true;
  }
  function smoke(r, p, now) { const g = r.g; if (r.phase !== 'play' || g.sub === 'tut' || !free(p) || p.smokes < 1) return false; p.smokes--; g.fog.push({ x: p.x, z: p.z, end: now + V.smokeMs }); game.emit(r, 'e', { k: 'smoke', id: p.id, x: +p.x.toFixed(2), y: +p.z.toFixed(2), ms: V.smokeMs }); me(r, p, now); return true; }

  /* ── 봇 ── 도둑: 보석 나르기·도망·구하기·연막, 경찰: 나눠서 쫓기(보석 든 도둑 먼저)·순찰·호루라기. 경찰 봇은 본 것만 앎 */
  function maps(r, now) { const g = r.g, F = g.F; if (now < F.at) return F; F.at = now + 300; F.c = g.w.field(all(r).filter(p => cop(p))); if (!F.gate) F.gate = g.w.field(C.GATES.map(q => C.out(q.a, V.jailR + V.resR * .6))); return F; }
  const way = (r, o) => o.f || (o.f = r.g.w.field([o]));   // 안 움직이는 것(보석·아지트·순찰 자리)까지의 거리표는 한 번만
  function sees(r, c, q, now) { const g = r.g, d = dist(c, q); if ((g.seen.get(q.id) || 0) > now) return true; return d < 7 || (d < V.see * (q.jw >= 0 ? 1.4 : 1) && g.w.line(c.x, c.z, q.x, q.z)); }
  /** 경찰 봇끼리 나눠 쫓기 */
  function assign(r, now) {
    const g = r.g, F = g.F; if (now < F.ass) return; F.ass = now + 400; const ts = all(r).filter(p => free(p) && now > p.safe - 600 && !misty(g, p, now)), load = new Map(), L = [];
    for (const c of all(r)) if (c.bot && cop(c)) { const o = ts.filter(q => sees(r, c, q, now)).map(q => ({ q, v: dist(c, q) * (q.jw >= 0 ? .55 : 1) * (c.ai && c.ai.tg === q.id ? .75 : 1) })).sort((a, b) => a.v - b.v); if (c.ai && !o.length) { if (c.ai.tg) { const q = r.players.get(c.ai.tg); if (q && free(q)) c.ai.sp = { x: q.x, z: q.z, end: now + 9000 }; } c.ai.tg = null; } if (o.length) L.push({ c, o }); }
    L.sort((a, b) => a.o[0].v - b.o[0].v); for (const { c, o } of L) { let b = null, bv = 1e9; for (const { q, v } of o) { const n = load.get(q.id) || 0, k = v + n * (n > 1 ? 16 : 9); if (k < bv) { bv = k; b = q; } } if (!c.ai) c.ai = { t: 0, x: 0, z: 0 }; c.ai.tg = b.id; load.set(b.id, (load.get(b.id) || 0) + 1); }
  }

  // ── 시험용: 사람처럼 하는 경찰·도둑 (앞만 보임, 반응 느림, 짐작으로 움직임)
  const L0 = +(process.env.LV || 1);   // 1 보통, .7 서툼
  const face = (p) => { const e = Math.hypot(p.vx || 0, p.vz || 0); if (e > .4) p.fc = Math.atan2(p.vx, p.vz); return p.fc || 0; };
  const front = (p, q, half) => { const a = Math.atan2(q.x - p.x, q.z - p.z) - face(p); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half; };
  function humCop(r, p, now) {
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0 }); face(p); if (now < ai.t) return; ai.t = now + rand(260, 480) / L0; if (g.sub !== 'hunt') return B.steer(p, null);
    const m = .3 / L0; let s = null; const see = all(r).filter(q => free(q) && now > q.safe - 300 && !misty(g, q, now) && ((g.seen.get(q.id) || 0) > now || dist(p, q) < 3 || (dist(p, q) < 24 && front(p, q, 1) && w.line(p.x, p.z, q.x, q.z))));
    see.sort((a, b) => dist(p, a) * (a.id === ai.tg ? .6 : 1) * (a.jw >= 0 ? .8 : 1) - dist(p, b) * (b.id === ai.tg ? .6 : 1) * (b.jw >= 0 ? .8 : 1)); const q = see[0];
    if (q) { ai.tg = q.id; ai.last = { x: q.x, z: q.z, at: now, n: 0 }; const d = dist(p, q), k = Math.min(.25, d / 10) * L0, x = q.x + (q.vx || 0) * k - p.x, z = q.z + (q.vz || 0) * k - p.z, e = Math.hypot(x, z) || 1; s = { x: x / e, z: z / e }; if (d < 2.1 && now >= p.cd && Math.random() < .5 * L0) { const j = rand(-.3, .3) / L0, c = Math.cos(j), n = Math.sin(j); dash(r, p, s.x * c - s.z * n, s.x * n + s.z * c, now); } }
    else if (ai.last && now - ai.last.at < 4000 && dist(p, ai.last) > 1) s = w.down(ai.last.f || (ai.last.f = w.field([ai.last])), p.x, p.z);   // 마지막으로 본 곳까지
    else {
      ai.tg = null; if (now >= p.wh && Math.random() < .12) whistle(r, p, now);
      if (!ai.sp || now > ai.sp.end || dist(p, ai.sp) < 2.4) { const t = all(r).filter(free).sort((a, b) => dist(p, a) - dist(p, b))[0]; if (t) { const o = g.ok.map(i => C.SPOTS[i]).sort((a, b) => dist(a, t) - dist(b, t))[0], [x, z] = w.free(o.x, o.z); ai.sp = dist(p, { x, z }) < 2.6 ? { x: t.x, z: t.z, end: now + 2500 } : { x, z, end: now + 5000 }; } }   // 폰이 알려 주는 「동네 자리」로
      if (ai.sp) s = w.down(way(r, ai.sp), p.x, p.z);
    }
    B.steer(p, s, m);
  }
  function humThief(r, p, now) {
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0, go: null, till: 0 }); face(p); if (now < ai.t) return; ai.t = now + rand(260, 480) / L0; const awake = g.sub === 'hunt', m = .3 / L0; let s = null;
    const c = !awake ? null : all(r).filter(q => cop(q) && (dist(p, q) < 3.2 || (dist(p, q) < 7 && Math.random() < .55 * L0) || (dist(p, q) < 18 && front(p, q, 1) && w.line(p.x, p.z, q.x, q.z)))).sort((a, b) => dist(p, a) - dist(p, b))[0], cd = c ? dist(p, c) : 99, jail = all(r).filter(q => q.st === 'j').length;
    if (!ai.go || now > ai.till || (p.jw >= 0) !== (ai.go.k === 'd') || (ai.go.k === 'j' && (!g.jw[ai.go.i] || g.jw[ai.go.i] !== ai.go.o || ai.go.o.st === 1)) || (ai.go.k === 's' && !jail)) {
      const L = []; ai.till = now + rand(5000, 9000); if (p.jw >= 0) g.dens.forEach((o, i) => L.push({ k: 'd', i, o, v: w.at(way(r, o), p.x, p.z) })); else { g.jw.forEach((o, i) => { if (o.st !== 1) L.push({ k: 'j', i, o, v: (w.at(way(r, o), p.x, p.z) + 3) * rand(.7, 1.35) }); }); if (jail) L.push({ k: 's', i: 0, o: { x: C.JAIL.x, z: C.JAIL.z }, v: (w.at(maps(r, now).gate, p.x, p.z) + 12) * rand(.7, 1.5) - Math.min(3, jail) * 3 }); } ai.go = L.sort((a, b) => a.v - b.v)[0] || null; }
    const T = ai.go, goal = !T ? null : T.k === 's' ? maps(r, now).gate : way(r, T.o), gd = goal ? w.at(goal, p.x, p.z) : 99;
    if (cd < 7 && now > p.safe - 400 && !(T && T.k === 'd' && gd < 5 && gd < cd + 1)) {
      let x = p.x - c.x, z = p.z - c.z, e = Math.hypot(x, z) || 1; x /= e; z /= e; let best = null, bv = -1e9; for (const j of [0, .6, -.6, 1.2, -1.2]) { const X = x * Math.cos(j) - z * Math.sin(j), Z = x * Math.sin(j) + z * Math.cos(j); const v = (w.line(p.x, p.z, p.x + X * 3.5, p.z + Z * 3.5) ? 0 : -3) - Math.abs(j) + rand(0, .6) + (ai.fx ? (X * ai.fx + Z * ai.fz) * .6 : 0); if (v > bv) { bv = v; best = { x: X, z: Z }; } } s = best; ai.fx = s.x; ai.fz = s.z;   // 앞이 트인 쪽으로 도망
      if (cd < 2.2) { if (now >= p.cd && Math.random() < .5 * L0) dash(r, p, s.x, s.z, now); else if (now < p.cd && p.smokes && Math.random() < .2 * L0) smoke(r, p, now); }
    } else if (goal) { ai.fx = 0; if (T.k === 's') { if (C.fromJail(p.x, p.z) > V.jailR + V.resR * .8) s = w.down(goal, p.x, p.z); } else { const d = dist(p, T.o); if (d > (T.k === 'j' ? V.pickR * .55 : .5)) s = d < 1.6 && w.line(p.x, p.z, T.o.x, T.o.z) ? { x: T.o.x - p.x, z: T.o.z - p.z } : w.down(goal, p.x, p.z); } }
    B.steer(p, s, m);
  }
  function thinkCop(r, p, now) {
    if (p.hum === undefined) p.hum = Math.random() < +(process.env.HC || 0) ? 1 : 0; if (p.hum) return humCop(r, p, now);
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0, x: 0, z: 0 }); if (now < ai.t) return; ai.t = now + rand(150, 340) / p.skill; if (g.sub !== 'hunt') return B.steer(p, null); assign(r, now); let s = null, m = (1.15 - p.skill) * .8; const q = ai.tg && r.players.get(ai.tg);
    if (q && free(q)) {
      const d = dist(p, q); if (w.line(p.x, p.z, q.x, q.z)) { const k = Math.min(.55, d / 6) * p.skill, x = q.x + (q.vx || 0) * k - p.x, z = q.z + (q.vz || 0) * k - p.z, e = Math.hypot(x, z) || 1; s = { x: x / e, z: z / e }; if (d < 2.3 && now >= p.cd && Math.random() < p.skill * .6) dash(r, p, s.x, s.z, now); }
      else { let f = g.F.tg.get(q.id); if (!f || now - f.at > 500) g.F.tg.set(q.id, f = { at: now, f: w.field([q], 220) }); s = w.down(f.f, p.x, p.z); }
      for (const o of r.players.values()) if (o !== p && cop(o) && s) { const dx = p.x - o.x, dz = p.z - o.z, e = Math.hypot(dx, dz) || .01; if (e < 1.5) s = { x: s.x + dx / e * (1.5 - e) * .7, z: s.z + dz / e * (1.5 - e) * .7 }; }   // 한 줄로 뭉치지 않게
    } else {
      if (now >= p.wh && Math.random() < .2 * p.skill) whistle(r, p, now);
      const ping = g.pings.find(q => now - q.at < 4500 && dist(p, q) < 34); if (ping && ai.pg !== ping && Math.random() < .5) { ai.pg = ping; ai.sp = { x: ping.x, z: ping.z, end: now + 11000 }; }
      if (g.pwJ > .08 && ai.pg !== 'J' && C.fromJail(p.x, p.z) < 26 && Math.random() < .5 * p.skill) { ai.pg = 'J'; ai.sp = Object.assign(C.out(C.GATES[0].a, V.jailR + 1.4), { end: now + 6000 }); }
      if (!ai.sp || now > ai.sp.end || dist(p, ai.sp) < 2.4) { const L = g.ok.map(i => C.SPOTS[i]), cs = all(r).filter(o => o !== p && cop(o)), z = pick(L.map(o => ({ o, v: Math.abs(dist(p, o) - 20) - Math.min(24, ...cs.map(c => dist(c, o))) + (C.fromJail(o.x, o.z) < 14 ? 12 : 0) + rand(0, 16) })).sort((a, b) => a.v - b.v).slice(0, 3)).o, [x, y] = w.free(z.x, z.z); ai.sp = { x, z: y, end: now + 16000 }; if (ai.pg === 'J') ai.pg = null; }
      s = w.down(way(r, ai.sp), p.x, p.z);
    }
    B.steer(p, s, m);
  }
  function thinkThief(r, p, now) {
    if (p.humT === undefined) p.humT = Math.random() < +(process.env.HR || 0) ? 1 : 0; if (p.humT && p.st !== 'j') return humThief(r, p, now);
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0, x: 0, z: 0, go: null, till: 0 }); if (now < ai.t) return; ai.t = now + rand(150, 360) / p.skill;
    if (p.st === 'j') { if (g.shook) p.tapE = Math.max(p.tapE, .5 * p.skill + .3); ai.t = now + rand(500, 1500); return B.steer(p, Math.random() < .4 ? null : { x: rand(-1, 1), z: rand(-1, 1) }, 0); }
    const F = maps(r, now), awake = g.sub === 'hunt', cd = awake ? w.at(F.c, p.x, p.z) : 99, jail = all(r).filter(q => q.st === 'j').length; let s = null, m = (1.15 - p.skill) * .8;
    const others = all(r).filter(q => q !== p && q.bot && free(q) && q.ai && q.ai.go), busy = (k, i) => others.filter(q => q.ai.go.k === k && q.ai.go.i === i).length, danger = (o) => (awake ? Math.max(0, 16 - w.at(F.c, o.x, o.z)) : 0);
    // 할 일 고르기: 나르기 > 구하기 · 줍기 · 보석
    const gone = !ai.go || now > ai.till || (ai.go.k === 'j' && (!g.jw[ai.go.i] || g.jw[ai.go.i] !== ai.go.o || ai.go.o.st === 1)) || (ai.go.k === 's' && !jail) || (p.jw >= 0) !== (ai.go.k === 'd');
    if (gone) {
      const L = []; ai.till = now + rand(2500, 5000);
      if (p.jw >= 0) g.dens.forEach((o, i) => L.push({ k: 'd', i, o, v: w.at(way(r, o), p.x, p.z) + danger(o) * 1.4 + (ai.go && ai.go.k === 'd' && ai.go.i === i ? -5 : 0) }));
      else { g.jw.forEach((o, i) => { if (o.st !== 1) L.push({ k: 'j', i, o, v: (w.at(way(r, o), p.x, p.z) + 3) * rand(.7, 1.35) * (o.st === 2 ? .8 : 1) + busy('j', i) * 14 + danger(o) * .9 }); }); if (jail) L.push({ k: 's', i: 0, o: { x: C.JAIL.x, z: C.JAIL.z }, v: (w.at(F.gate, p.x, p.z) + 7) * rand(.7, 1.3) - Math.min(4, jail) * 4.5 + Math.max(0, busy('s', 0) - (jail > 4 ? 1 : 0)) * 14 + (awake ? Math.max(0, 15 - w.at(F.c, C.GATES[0].x, C.GATES[0].z + 2)) * 1.1 : 0) }); }
      ai.go = L.sort((a, b) => a.v - b.v)[0] || null;
    }
    const T = ai.go, goal = !T ? null : T.k === 's' ? F.gate : way(r, T.o), gd = goal ? w.at(goal, p.x, p.z) : 99, safe = now < p.safe - 500;
    const stay = T && ((T.k === 's' && g.pwJ > .55 && cd > 2.6) || (T.k === 'j' && p.pw > .6 && cd > 2.2) || (T.k === 'd' && gd < 5 && gd < cd + 1));
    if (!safe && !stay && cd < (T && T.k === 'd' ? 5 : 6) + p.skill * 2) {
      s = ai.fl = w.flee(F.c, p.x, p.z, T && T.k === 'd' ? goal : null, ai.fl); m *= .4; if (T && T.k !== 'd' && cd < 5) ai.till = 0;
      if (cd < 2.2 && s) { if (now >= p.cd && Math.random() < p.skill * .6) dash(r, p, s.x, s.z, now); else if (now < p.cd && cd < 1.9 && p.smokes && Math.random() < p.skill * .3) smoke(r, p, now); }
    } else if (goal) { ai.fl = null; if (T.k === 's') { const d = C.fromJail(p.x, p.z); if (d > V.jailR + V.resR * .8) s = w.down(goal, p.x, p.z); } else { const d = dist(p, T.o); if (d > (T.k === 'j' ? V.pickR * .55 : .5)) s = d < 1.6 && w.line(p.x, p.z, T.o.x, T.o.z) ? { x: T.o.x - p.x, z: T.o.z - p.z } : w.down(goal, p.x, p.z); } }
    B.steer(p, s, m);
  }

  /* ── 매 순간 ── */
  function tickPlay(r, now, tickN) {
    const g = r.g, dt = .025, ms = 25, ps = all(r); let changed = false;
    for (const p of ps) { if (here(p)) p.goneAt = 0; else if (!p.goneAt) p.goneAt = now; else if (!p.away && now - p.goneAt > GONE) { drop(r, p, now); p.away = true; changed = true; } }
    if (g.sub === 'hide' && now >= g.goAt) go(r);
    for (const p of ps) if (p.st === 't' && now >= p.turnAt) { lock(r, p, now); changed = true; } else if (p.st === 'j') { p.tapE = Math.max(0, p.tapE - dt * 1.1); if (!p.autoed && !p.away && now - p.jailAt > V.autoMs) open(r, [p], [], now); }
    const rush = hot(g, now); g.fog = g.fog.filter(f => now < f.end); if (g.pings.length && now - g.pings[0].at > 9000) g.pings.shift();
    B.move(r, now, dt, { still: (p) => p.away || p.st === 't', speed: (p) => (p.st === 'j' ? V.walk * .6 : C.speed({ cop: p.st === 'c', jw: p.jw >= 0, slow: p.slow, mist: p.st === 'c' && g.fog.length && misty(g, p, now), rush })), think: (p) => (p.st === 'c' ? thinkCop(r, p, now) : thinkThief(r, p, now)) });

    const cs = ps.filter(cop), fs = ps.filter(free), js = ps.filter(p => p.st === 'j' && !p.away);
    // 보석: 가만히 있으면 집고, 떨어진 것은 지나가며 줍고, 아지트에 닿으면 넣음
    for (const p of fs) {
      if (p.jw >= 0) { const d = g.dens.findIndex(o => dist(o, p) < V.denR); if (d >= 0) { home(r, p, d, now); if (r.phase !== 'play') return; } continue; }
      let k = g.jw.findIndex(j => j.st === 2 && dist(j, p) < V.grabR); if (k >= 0) { take(r, p, k, now); continue; }
      k = p.mv ? -1 : g.jw.findIndex(j => j.st === 0 && dist(j, p) < V.pickR); if (k !== p.on) { p.on = k; p.pw = 0; } if (k >= 0) { p.pw += ms / V.pickMs; if (p.pw >= 1) take(r, p, k, now); }
    }
    g.jw.forEach((j, k) => { if (j.st === 2 && now - j.at > DROP_MS) { const c = j.c; lay(r, k, spot(r)); g.jw[k].c = c; game.emit(r, 'e', { k: 'moved', i: k }); game.emitPhase(r); } });
    if (g.sub === 'hunt') {
      // 잡기: 구르는 동안·연막 속·막 풀려난 사람은 안 잡힘
      for (const p of fs) {
        let nd = 99; const ok = now > p.safe && now >= p.dashEnd && !(g.fog.length && misty(g, p, now));
        for (const c of cs) { if (now < c.stun) continue; const d = dist(p, c); if (d < nd) nd = d; if (ok && d < V.touch && g.w.line(p.x, p.z, c.x, c.z)) { caught(r, c, p, now); changed = true; break; } }
        if (p.st !== 'h') continue; if (nd < V.near) p.close = now; else if (p.close && nd > V.near + 2.5) { if (now - p.close < 6000 && now > p.nearAt) { p.nearAt = now + V.nearCd; p.nears++; p.rp += PT.near; game.emit(r, 'e', { k: 'near', id: p.id }); } p.close = 0; }
      }
      // 감옥·아지트 지키기 막기: 쫓는 사람 없이 가까이 서 있으면 느려짐
      for (const c of cs) {
        const by = C.fromJail(c.x, c.z) < V.jailR + V.guardR || g.dens.some(o => dist(o, c) < V.guardR), was = c.slow;
        if (by) { c.offT = 0; if (!c.slow && !fs.some(p => now > p.safe && dist(p, c) < 8)) c.guardT += ms; if (c.guardT > V.guardMs) c.slow = true; } else { c.offT += ms; if (c.offT > V.guardOff) { c.slow = false; c.guardT = 0; } } if (was !== c.slow) me(r, c, now);
      }
    }
    // 탈옥: 울타리 바깥에서 버티면 문이 열림. 갇힌 사람이 두드리면 더 빨리
    g.by = js.length ? fs.filter(p => C.fromJail(p.x, p.z) < V.jailR + V.resR && p.st === 'h') : [];
    if (g.by.length) {
      g.knock = Math.min(1, js.reduce((a, p) => a + p.tapE, 0) / Math.max(1, js.length * .5)); if (!g.shook) { g.shook = now; game.emit(r, 'e', { k: 'shake', by: g.by.map(p => p.id), n: js.length }); }
      g.pwJ += ms / V.breakMs * (1 + V.more * Math.min(2, g.by.length - 1)) * (1 + V.knock * g.knock); if (g.pwJ >= 1) open(r, js.slice().sort((a, b) => a.jailAt - b.jailAt).slice(0, V.freeN), g.by, now);
    } else { g.pwJ = Math.max(0, g.pwJ - dt * .5); g.knock = 0; if (!g.pwJ) g.shook = 0; }

    if (changed) { game.emitRoster(r); game.emitPhase(r); }
    if (!ps.some(cop) && !deputize(r, now)) return endRound(r, now, 'left');
    if (!ps.some(p => thief(p) && (p.st === 'h' || p.st === 't'))) return endRound(r, now, ps.some(p => p.st === 'j') ? 'all' : 'left');
    if (now >= g.endAt) return endRound(r, now, 'time');
    if (tickN % 2 === 0) B.snap(r, now, flag(g, now), [Math.round(g.pwJ * 100), Math.round(g.knock * 100)]);
  }
  // 위치 표시: 8 경찰 · 16 못 움직임(기다리는 경찰·잡힌 순간) · 64 없음 · 128 보석 집는 중/문 여는 중 · 256 보석 듦 · 512 감옥 안 · 1024 연막 속 · 2048 막 풀려나 안 잡힘 · 4096 지키고 서서 느려진 경찰
  const flag = (g, now) => (p) => (p.away ? 64 : 1) | (p.st === 'c' ? 8 : 0) | (p.st === 't' || (p.st === 'c' && now < p.stun) ? 16 : 0) | (p.st === 'h' && (p.on >= 0 || (g.by && g.by.includes(p))) ? 128 : 0) | (p.jw >= 0 ? 256 : 0) | (p.st === 'j' ? 512 : 0) | (g.fog.length && misty(g, p, now) ? 1024 : 0) | (p.st === 'h' && now < p.safe ? 2048 : 0) | (p.slow ? 4096 : 0);

  const game = makeGame(ctx, {
    kind: 'cr', name: '경찰과 도둑 (맛보기)', readyMs: 3600,
    cfg(c) { const t = +c.time, n = +c.rounds; return { time: [150, 180, 210].includes(t) ? t : 180, rounds: [1, 2, 3].includes(n) ? n : 3, tut: B.tut.cfg(c.tut) }; },
    label: (res) => `${res.rounds}판`,
    initPlayer(r, p, late) {
      Object.assign(p, B.body(), { score: 0, jewels: 0, saves: 0, catches: 0, spots: 0, nears: 0, rolls: 0, wins: 0, life: 0, cops: 0 }); fresh(p);
      if (late && ['play', 'ready', 'break'].includes(r.phase)) { // 판 중간에 들어옴: 바로 도둑으로
        const now = Date.now(), g = r.g; if (r.phase === 'play' && g.sub !== 'tut' && g.w) { p.late = now; p.safe = now + V.safeMs; p.freeAt = now; const L = C.HIDES.filter(s => !g.w.out(s.x, s.z, 2)), cs = all(r).filter(cop), s = L.sort((a, b) => Math.min(...cs.map(c => dist(c, b)), 60) - Math.min(...cs.map(c => dist(c, a)), 60))[0]; B.place(r, p, s.x + rand(-1, 1), s.z + rand(-1, 1)); } else B.place(r, p, C.START.x + rand(-2, 2), C.START.z + rand(-2, 2));
      }
    },
    pub: (p) => ({ st: p.st, score: p.score, jewels: p.jewels, saves: p.saves, catches: p.catches, away: !!p.away }),
    phaseExtra(r) {
      const g = r.g, now = Date.now(), ps = all(r), live = r.phase === 'play' && g.sub !== 'tut' && !!g.jw;
      return { round: g.round || 0, rounds: r.cfg.rounds, sub: g.sub || '', tut: B.tut.pub(r, now), zone: g.zone || C.zone(ps.filter(here).length), left: live ? Math.max(0, g.endAt - now) : 0, revealIn: g.sub === 'hide' ? Math.max(0, g.goAt - now) : 0, rush: RUSH,
        got: g.got || 0, goal: g.goal || 0, jw: (g.jw || []).map(j => [+j.x.toFixed(2), +j.z.toFixed(2), j.c, j.st, j.by || '', j.i]), den: (g.den || []), dens: (g.dens || []).map(o => [+o.x.toFixed(2), +o.z.toFixed(2)]),
        n: { c: ps.filter(cop).length, h: ps.filter(free).length, j: ps.filter(p => !p.away && (p.st === 'j' || p.st === 't')).length }, sum: r.phase === 'break' ? g.sum : null, nextIn: r.phase === 'break' ? Math.max(0, g.nextAt - now) : 0 };
    },
    canStart: (r) => (all(r).filter(here).length >= 3 ? true : '3명부터 할 수 있어요. 혼자 볼 때는 「봇 10명 추가」를 누르세요.'),
    start(r) { Object.assign(r.g, { round: 0, sub: '', got: 0, goal: 0 }); },
    play(r, now) { if (!B.tut.need(r)) return startRound(r, now); map(r); B.tut.begin(r, now, TUT, () => startRound(r, Date.now())); for (const p of all(r)) me(r, p); },
    tick(r, now, tickN) {
      if (r.phase === 'play') r.g.sub === 'tut' ? B.tut.tick(r, now, tickN) : tickPlay(r, now, tickN);
      else if (r.phase === 'break' && now >= r.g.nextAt) { if (r.g.round >= r.cfg.rounds || all(r).filter(here).length < 3) game.finish(r, 'done'); else startRound(r, now); }
    },
    sendPlayer(r, p) { // 다시 들어옴: 그 자리에서 이어서
      if (r.phase !== 'play') return; if (p.away) { p.away = false; p.safe = Date.now() + V.safeMs; game.emitRoster(r); } p.goneAt = 0; if (p.jail) p.ep = (p.ep | 0) + 1; else B.place(r, p, p.x, p.z); me(r, p);
    },
    onLeave(r, p) { if (r.phase === 'play' && r.g.sub !== 'tut' && r.g.jw) { drop(r, p, Date.now()); if (r.players.size < 2) endRound(r, Date.now(), 'left'); } },
    act: {
      p(r, p, d) { if (!p.jail) return B.accept(r, p, d); const v = d.v; if (r.phase !== 'play' || !Array.isArray(v) || v[2] !== p.ep || !isFinite(+v[0]) || !isFinite(+v[1]) || !C.inYard(+v[0], +v[1])) return; p.cx = +v[0]; p.cz = +v[1]; p.cAt = Date.now(); },
      t: (r, p, d) => B.tut.step(r, p, d),
      d(r, p, d, now) { const x = +d.x, z = +d.y; if (isFinite(x) && isFinite(z)) dash(r, p, x, z, now); },
      s: (r, p, d, now) => { p.st === 'c' ? whistle(r, p, now) : smoke(r, p, now); },   // 기술 단추: 경찰 호루라기 · 도둑 연막
      k(r, p) { if (r.phase === 'play' && p.st === 'j') p.tapE = Math.min(1, p.tapE + .24); },   // 감옥 안에서 두드리기
    },
    host: { skip: (r, d, ack) => { B.tut.skip(r); ack({ ok: true }); } },
    rank(r) {
      if (r.phase === 'play' && r.g.sub !== 'tut') for (const p of all(r)) p.score += p.rp;
      return { rounds: r.g.round || 0, ranking: all(r).sort((a, b) => b.score - a.score || b.jewels + b.catches - a.jewels - a.catches).map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, score: p.score, jewels: p.jewels, saves: p.saves, catches: p.catches, spots: p.spots, nears: p.nears, rolls: p.rolls, wins: p.wins, life: p.life, cops: p.cops })) };
    },
  });
  return game;
};
