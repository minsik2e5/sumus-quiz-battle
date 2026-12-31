// 선부동 새 맵 게임의 공용 서버 틀 — 자리 정하기·폰 자리 따라가기·구르기·위치 소식·봇 길 찾기·첫 판 튜토리얼
// 규칙·점수·판정은 게임마다(zt.js · cr.js). 화면과 주고받는 말은 docs/town-games.md
//   const B = require('./town-game')(ctx, () => game);
const T = require('./public/town-map.js'), META = require('./public' + T.DIR + 'town.json');
const SHOW_MS = 6500, TRY_MS = 50000, OUT_MS = 2200;   // 튜토리얼: 설명 한 장면 · 따라 하기 최대 · 끝나고 넘어가기까지

module.exports = function townGame(ctx, G) {
  const V = T.V, { rand } = ctx;
  const all = (r) => [...r.players.values()], here = (p) => !!(p.connected || p.bot), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = (l) => l[Math.floor(Math.random() * l.length)];

  /** 이 방의 동네(벽·길 찾기). zone = {x, z, r} 놀이 구역, null 이면 동네 전체 */
  function world(r, zone) { const g = r.g; if (!g.w) g.w = T.world(META); g.zone = zone || null; g.w.setZone(g.zone); return g.w; }
  /** 새 사람의 움직임 값 */
  const body = () => ({ x: T.START.x, z: T.START.z, cx: 0, cz: 0, cAt: 0, vx: 0, vz: 0, mv: false, sp: 0, ep: 0, cd: 0, dashEnd: 0, dx: 0, dz: 0, stun: 0, ai: null, tut: 0 });
  /** 서버가 자리를 정해 줌 (폰은 새 ep 를 받을 때까지 보낸 자리가 무시됨). 부른 쪽이 me 를 보내야 폰이 앎 */
  function place(r, p, x, z) { if (r.g.w) [x, z] = r.g.w.free(x, z); p.x = p.cx = x; p.z = p.cz = z; p.ep = (p.ep | 0) + 1; p.cAt = 0; p.vx = p.vz = 0; p.mv = false; }
  /** 여럿을 한 자리 둘레에 해바라기씨처럼 흩어 세움 */
  function gather(r, ps, at, gap = 1.1) { ps.forEach((p, i) => { const a = i * 2.4, d = gap * Math.sqrt(i + 0.6); place(r, p, at.x + Math.cos(a) * d, at.z + Math.sin(a) * d); }); }
  /** 그 사람 폰에만: 내 자리와 내 비밀. o 에 게임마다 다른 값 */
  function me(p, o) { G().toPlayer(p, 'me', Object.assign({ x: p.x, y: p.z, ep: p.ep }, o)); }
  /** 자리 목록에서 서로 멀리 떨어진 n 곳의 번호. list = [{x, z}] */
  function apart(w, list, n, jitter = 0.3) {
    const L = list.map((s, i) => ({ s, i })).filter(q => !w.out(q.s.x, q.s.z, 2)); if (!L.length) return []; const o = [pick(L)];
    while (o.length < Math.min(n, L.length)) { const c = L.filter(q => !o.includes(q)).map(q => ({ q, d: Math.min(...o.map(p => dist(p.s, q.s))) * rand(1 - jitter, 1 + jitter) })).sort((a, b) => b.d - a.d); o.push(c[0].q); }
    return o.map(q => q.i);
  }
  /** 구르기·덮치기. side = 1 이면 쫓는 쪽(좀비·경찰) 모습 */
  function dash(r, p, dx, dz, now, cd, side) {
    if (r.phase !== 'play' || now < p.cd - 60 || now < (p.stun || 0)) return false;
    const m = Math.hypot(dx, dz) || 1; p.dashEnd = now + V.dashMs; p.dx = dx / m; p.dz = dz / m; p.cd = now + cd;
    G().emit(r, 'd', [p.id, side ? 1 : 0]); return true;
  }
  /** 폰이 보낸 자리를 적어 둠 */
  function accept(r, p, d) { const v = d.v, w = r.g.w; if (r.phase !== 'play' || !w || !Array.isArray(v) || v[2] !== p.ep) return; const x = +v[0], z = +v[1]; if (!isFinite(x) || !isFinite(z) || w.wall(x, z) || w.out(x, z, 0)) return; p.cx = x; p.cz = z; p.cAt = Date.now(); }
  /** 한 번(25ms) 움직임. o.speed(p) = 지금 빠르기(구르기 배수는 여기서 곱함) · o.still(p) = 못 움직이는지 · o.think(p) = 봇이 p.ai.x/z 를 정함 · o.flag(p) = 위치 소식의 표시 비트(누구와 부딪히는지), o.team = 비트 → 편 번호 */
  function move(r, now, dt, o) {
    const w = r.g.w, L = o.flag && all(r); if (L && L.some(p => p.bot)) for (const p of L) { p.sees = o.flag(p); p.team = now < p.dashEnd ? -1 : (o.team || T.team)(p.sees); }   // 봇도 같은 편과 부딪힘(폰은 제 화면에서 스스로 밀림)
    for (const p of r.players.values()) {
      if (now < (p.stun || 0) || (o.still && o.still(p))) { p.mv = false; p.vx = p.vz = 0; continue; }
      const dashing = now < p.dashEnd, sp = o.speed(p) * (dashing ? V.dash : 1), ox = p.x, oz = p.z;
      if (p.bot) {
        if (!p.ai) p.ai = { t: 0, x: 0, z: 0 }; o.think(p); const ix = dashing ? p.dx : p.ai.x, iz = dashing ? p.dz : p.ai.z, k = Math.min(1, dt * 11);
        p.vx += (ix * sp - p.vx) * k; p.vz += (iz * sp - p.vz) * k; w.slide(p, p.vx * dt, p.vz * dt);
        if (L && p.team >= 0) { const go = ix || iz; if (go || !(p.sees & 128)) (p.push || (p.push = T.bodies({ R: V.body })))(p, L.filter(q => q !== p && q.team === p.team && Math.abs(q.x - p.x) < 1.2 && Math.abs(q.z - p.z) < 1.2), dt, go ? { x: ix, z: iz } : null, w.slide); w.ease(p, dt, V.arm); }
      } else if (p.cAt && now - p.cAt < 700) { // 폰이 계산해 보낸 자리를 따라감(벽은 폰이 막음). 순간이동은 막음 (구르기 직후는 넉넉히)
        let dx = p.cx - p.x, dz = p.cz - p.z; const d = Math.hypot(dx, dz), mx = (now < p.dashEnd + 250 ? V.walk * V.dash : sp) * 1.4 * dt + 0.01; if (d > mx) { dx *= mx / d; dz *= mx / d; }
        p.x += dx; p.z += dz; p.vx += (dx / dt - p.vx) * 0.3; p.vz += (dz / dt - p.vz) * 0.3;
      } else p.vx = p.vz = 0;
      p.sp = (p.sp || 0) * 0.7 + Math.hypot(p.x - ox, p.z - oz) / dt * 0.3; p.mv = p.sp > 0.45;
    }
  }
  /** 봇이 가는 쪽을 정함: s = {x, z} 방향(없으면 멈춤), wild = 비틀거리는 정도 0~1 */
  function steer(p, s, wild = 0.4) { const ai = p.ai; if (!s) { ai.x = ai.z = 0; return; } const a = Math.atan2(s.x, s.z) + rand(-1, 1) * wild; ai.x = Math.sin(a); ai.z = Math.cos(a); }
  /** 위치 20Hz: [id, x·100, z·100, 표시, …], 시각, extra. 표시 1 = 동네에 있음 · 2 = 걷는 중 · 32 = 구르기는 여기서, 나머지는 flag(p) */
  function snap(r, now, flag, extra) {
    const a = []; for (const p of r.players.values()) a.push(p.id, Math.round(p.x * 100), Math.round(p.z * 100), (p.mv ? 2 : 0) | (now < p.dashEnd ? 32 : 0) | flag(p));
    ctx.io.to(G().kind + r.pin).volatile.emit(G().kind + ':s', a, now, extra);
  }

  /* ── 첫 판 튜토리얼 ── r.phase 는 'play', g.sub 는 'tut'. ① 빔이 설명 장면(show)을 차례로 보여 주고 ② 다 같이 자기 폰으로 따라 하기(steps)
   *  spec = { show: 장면 수, steps: ['walk', 'look', 'dash', …] } — 무엇을 보여 주고 어떻게 판정하는지는 화면(town-tut.js)이 정하고, 서버는 시간과 「몇 명이 해냈나」만 셈 */
  const tut = {
    cfg: (v) => (['first', 'on', 'off'].includes(v) ? v : 'first'),
    /** 이번에 튜토리얼을 할지. first = 이 방에서 처음 할 때만 */
    need: (r) => r.cfg.tut === 'on' || (r.cfg.tut === 'first' && !r.tutored),
    begin(r, now, spec, then) {
      const g = r.g; world(r, null); r.tutored = true; g.sub = 'tut'; g.tut = { at: now, tryAt: now + spec.show * SHOW_MS, endAt: now + spec.show * SHOW_MS + TRY_MS, steps: spec.steps, show: spec.show, out: 0, then };
      const ps = all(r); for (const p of ps) { p.tut = 0; p.cd = 0; p.dashEnd = 0; p.stun = 0; if (p.bot) p.ai = { t: 0, x: 0, z: 0, tn: 0 }; } gather(r, ps, T.START, 1.15);
    },
    /** 단계 소식에 실을 값 */
    pub(r, now) { const t = r.g.tut; if (r.g.sub !== 'tut' || !t) return null; const L = all(r).filter(here); return { show: t.show, showMs: SHOW_MS, tryIn: t.tryAt - now, left: Math.max(0, t.endAt - now), steps: t.steps, n: L.length, done: L.filter(p => p.tut >= t.steps.length).length, by: t.steps.map((_, i) => L.filter(p => p.tut > i).length), over: !!t.out }; },
    /** 폰이 「k 번째까지 해냈어요」. 점수와 상관없는 연습이라 폰 말을 믿되 한 칸씩만 */
    step(r, p, d) { const t = r.g.tut; if (r.g.sub !== 'tut' || !t || Date.now() < t.tryAt - 400) return; const i = d.i | 0; if (i !== p.tut + 1 || i > t.steps.length) return; p.tut = i; G().emit(r, 'e', { k: 'tut', id: p.id, i }); this.say(r); },
    say(r) { const t = r.g.tut; if (t && !t.wait) { t.wait = true; setTimeout(() => { t.wait = false; if (r.g.tut === t && r.g.sub === 'tut') G().emitPhase(r); }, 250); } },
    skip(r) { const t = r.g.tut; if (r.g.sub === 'tut' && t && !t.out) { t.out = Date.now(); G().emitPhase(r); } },
    /** sub 가 'tut' 인 동안 게임의 tick 대신 부름. flag 는 snap 과 같음 */
    tick(r, now, tickN, flag) {
      const g = r.g, t = g.tut, L = all(r).filter(here), trying = now >= t.tryAt;
      if (trying) for (const p of L) if (p.bot && now > p.ai.tn) { if (p.ai.tn) { if (p.tut < t.steps.length) { p.tut++; G().emit(r, 'e', { k: 'tut', id: p.id, i: p.tut }); tut.say(r); } } p.ai.tn = now + rand(1800, 5200); }
      move(r, now, 0.025, { speed: () => V.walk, flag: flag || (() => 1), still: () => !trying, think: (p) => { if (now > p.ai.t) { p.ai.t = now + rand(500, 1600); const home = Math.hypot(p.x - T.START.x, p.z - T.START.z) > 9; steer(p, p.tut >= t.steps.length || Math.random() < 0.35 ? null : home ? { x: T.START.x - p.x, z: T.START.z - p.z } : { x: rand(-1, 1), z: rand(-1, 1) }, 0); } } });
      if (!t.out && trying && L.length && L.filter(p => p.tut >= t.steps.length).length >= Math.ceil(L.length * 0.9)) { t.out = now; G().emitPhase(r); }
      if (!t.out && now >= t.endAt) { t.out = now; G().emitPhase(r); }
      if (t.out && now - t.out > OUT_MS) { g.sub = ''; g.tut = null; return t.then(); }
      if (tickN % 2 === 0) snap(r, now, flag || (() => 1));
    },
  };
  return { T, V, META, all, here, dist, pick, world, body, place, gather, me, apart, dash, accept, move, steer, snap, tut };
};
