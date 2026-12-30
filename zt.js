// 좀비 동네 (걷는 맛보기 = 시험판) — 서버. 지도·속도·길 찾기는 public/zt-map.js, 화면과 주고받는 말은 docs/zt-protocol.md
// 한 판: 숨은 좀비(10초, 좀비 폰만 앎) → 정체 공개 → 추격. 사람은 정전된 동네의 스위치(두 곳씩 차례로 열림)를 모두 켜면 막차가 오고, 타면 탈출.
// 좀비에게 닿으면 1.5초 뒤 좀비가 됨. 시간이 다 되거나 동네에 사람이 없으면 판 끝. 판 점수를 더해 순위. (둥근 섬에서 하는 것은 zb.js)
// 숨은 좀비가 새지 않게: 공개 전에는 명단·단계·위치 어디에도 표시가 없고, 그 사람 폰에만 'zt:me' 로 알림
const makeGame = require('./minigame');
const M = require('./public/zt-map.js'), town = require('./town-game');

module.exports = function createZT(ctx) {
  const { rand } = ctx, V = M.V, B = town(ctx, () => game), { all, here, dist, pick } = B;
  const HIDE = 10000, REVEAL = 1500, TURN = 1500, BUS_IN = 5000, BUS_WAIT = 18000, RUSH = 20000, BREAK_MS = 7000;
  const MORE = 0.4;     // 스위치에 한 명 더 붙을 때마다 빨라지는 만큼 (셋까지). 혼자 켜는 시간은 V.swMs
  const PT = { live: 1, bus: 60, stay: 30, sw: 15, bite: 25, help: 10 };   // live = 사람으로 버틴 2초마다
  const hum = (p) => p.st === 'h' || p.st === 'r', zed = (p) => p.st === 'z';   // hum = 동네에 있는 사람 (r = 숨은 좀비)
  const live = (p, ms) => Math.round(ms / 2000) * PT.live;

  const me = (r, p) => B.me(p, { z: p.st === 'r', st: p.st === 'r' ? 'h' : p.st });
  const TUT = { show: 3, steps: ['walk', 'look', 'dash', 'switch'] };   // 첫 판 튜토리얼: 설명 장면 수와 따라 할 것 (그림과 판정은 화면 town-tut.js)

  function startRound(r, now) {
    const g = r.g, ps = all(r), n = ps.length; g.round++; B.world(r, M.zone(n));
    // 숨은 좀비: 덜 해 본 사람 먼저 (대여섯에 한 명쯤)
    const k = Math.max(1, Math.round(n / V.first)), pool = ps.filter(here).sort((a, b) => a.firsts - b.firsts || Math.random() - 0.5), first = new Set(pool.slice(0, Math.min(k, Math.max(1, n - 1))).map(p => p.id));
    ps.sort(() => Math.random() - 0.5).forEach((p) => {
      const z = first.has(p.id);
      Object.assign(p, { st: z ? 'r' : 'h', born: z, turnAt: 0, cd: 0, dashEnd: 0, near: new Map(), rp: 0, rs: '', late: false, ai: null, sw: -1 });
      if (z) p.firsts++;
    });
    B.gather(r, ps, M.START);
    g.sw = B.apart(g.w, M.SPOTS, M.swCount(n)); g.open = Math.min(g.sw.length, M.swOpen(n)); g.pos = g.sw.map(i => { const s = M.SPOTS[i], [x, z] = g.w.free(s.x, s.z); return { x, z }; });
    Object.assign(g, { sub: 'hide', at: now, revealAt: now + HIDE, endAt: now + r.cfg.time * 1000, pw: g.sw.map(() => 0), lit: g.sw.map(() => 0), bus: null, sum: null, F: { sw: [], bus: null, z: null, h: null, at: 0 } });
    r.phase = 'play';
    for (const p of ps) me(r, p);
    game.emitPhase(r); game.emitRoster(r);
  }

  function reveal(r, now) {
    r.g.sub = 'hunt';
    const ids = all(r).filter(p => p.st === 'r').map(p => { p.st = 'z'; p.stun = now + REVEAL; p.cd = 0; return p.id; });
    game.emit(r, 'e', { k: 'reveal', ids }); game.emitPhase(r); game.emitRoster(r);
  }

  function bite(r, z, p, now) {
    const g = r.g;
    p.st = 't'; p.turnAt = now + TURN; p.lived = now - g.at; p.dashEnd = 0; z.bites++; z.rp += PT.bite; p.rs = 'bit'; p.by = z.id;
    const help = [];   // 도움: 방금 3초 안에 가까이 몰아 준 다른 좀비
    for (const [id, t] of p.near) if (id !== z.id && now - t < 3000) { const q = r.players.get(id); if (q && zed(q)) { q.helps++; q.rp += PT.help; help.push(id); } }
    game.emit(r, 'e', { k: 'bite', id: p.id, by: z.id, help, left: all(r).filter(hum).length, x: +p.x.toFixed(2), y: +p.z.toFixed(2) });
    game.emitRoster(r);
  }

  function light(r, i, now) {
    const g = r.g, by = all(r).filter(p => hum(p) && p.sw === i);
    g.lit[i] = 1; g.pw[i] = 1; for (const p of by) { p.lamps++; p.rp += PT.sw; }
    const n = g.lit.filter(Boolean).length, was = g.open; g.open = Math.min(g.sw.length, was + 1); game.emit(r, 'e', { k: 'sw', i, n, by: by.map(p => p.id), next: g.open > was ? g.sw[was] : -1 });
    if (n === g.sw.length) { // 막차: 사람들한테서 너무 멀지도 바로 앞도 아닌 정류장
      const hs = all(r).filter(p => p.st === 'h'), mid = { x: hs.reduce((a, p) => a + p.x, 0) / (hs.length || 1), z: hs.reduce((a, p) => a + p.z, 0) / (hs.length || 1) };
      const L = M.STOPS.map((s, d) => ({ s, d, far: dist(s, mid) })).filter(q => !g.w.out(q.s.x, q.s.z, 1.5)), ok = L.filter(q => q.far > 9 && q.far < 38), d = (pick(ok) || L.sort((a, b) => a.far - b.far)[0]).d;
      const [x, z] = g.w.free(M.STOPS[d].x, M.STOPS[d].z); g.bus = { d, x, z, in: now + BUS_IN, out: now + BUS_IN + BUS_WAIT }; g.endAt = g.bus.out;   // 막차가 떠나면 판도 끝
      game.emit(r, 'e', { k: 'bus', d });
    }
    game.emitPhase(r);
  }

  function endRound(r, now, why) {
    const g = r.g, ps = all(r), esc = [], stay = [];
    for (const p of ps) {
      if (p.st === 'e') esc.push(p.id);
      else if (hum(p)) { p.lived = now - g.at; p.rs = 'stay'; p.stays++; p.rp += PT.stay; stay.push(p.id); }
      if (!p.born && !p.late) { p.rp += live(p, Math.min(p.lived, now - g.at)); p.life = Math.max(p.life, Math.round(p.lived / 1000)); }
      p.score += p.rp;
    }
    g.sum = { round: g.round, why, esc, stay, first: ps.filter(p => p.born).map(p => p.id), n: ps.length, top: ps.slice().sort((a, b) => b.rp - a.rp).slice(0, 3).map(p => ({ id: p.id, pt: p.rp })), pts: ps.map(p => [p.id, p.rp]) };
    r.phase = 'break'; g.nextAt = now + BREAK_MS;
    game.emitPhase(r); game.emitRoster(r);
  }

  /* ── 봇: 사람은 스위치 켜기·도망, 좀비는 쫓기. 길은 거리표(field)를 따라감 ── */
  function maps(r, now) { // 좀비·사람까지의 거리표는 0.3초마다 (봇이 있을 때만)
    const g = r.g, F = g.F; if (now < F.at) return F; F.at = now + 300; const ps = all(r);
    F.z = g.w.field(ps.filter(p => zed(p) || p.st === 't')); F.h = g.w.field(ps.filter(p => p.st === 'h')); return F;
  }
  function think(r, p, now) {
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0, x: 0, z: 0, go: -1 }); if (now < ai.t) return;
    ai.t = now + rand(150, 380) / p.skill; const F = maps(r, now), hunt = g.sub === 'hunt'; let s = null, m = 1.15 - p.skill;
    if (zed(p)) {
      s = w.down(F.h, p.x, p.z);
      if (s) {
        let b = null, bd = 5; for (const q of r.players.values()) if (q.st === 'h') { const d = dist(p, q); if (d < bd) { bd = d; b = q; } }
        if (b && w.line(p.x, p.z, b.x, b.z)) { const k = Math.min(0.5, bd / 6) * p.skill, x = b.x + (b.vx || 0) * k - p.x, z = b.z + (b.vz || 0) * k - p.z, d = Math.hypot(x, z) || 1; s = { x: x / d, z: z / d }; if (bd < 2.3 && now >= p.cd && Math.random() < p.skill * 0.65) dash(r, p, s.x, s.z, now); }
        for (const q of r.players.values()) if (q !== p && zed(q)) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 0.01; if (d < 1.4) { s.x += dx / d * (1.4 - d) * 0.7; s.z += dz / d * (1.4 - d) * 0.7; } }   // 좀비끼리 한 줄로 뭉치지 않게
      }
    } else {
      const zd = hunt ? w.at(F.z, p.x, p.z) : 99, bus = g.bus; if (bus && !F.bus) F.bus = w.field([bus]);
      if (!bus && (ai.go < 0 || g.lit[ai.go] || Math.random() < 0.02)) { const L = g.pos.map((q, i) => ({ i, v: (dist(p, q) + 4) * rand(0.5, 1.6) - (hunt ? Math.min(20, w.at(F.z, q.x, q.z)) * 0.5 : 0) })).filter(q => !g.lit[q.i] && q.i < g.open).sort((a, b) => a.v - b.v); ai.go = L.length ? (hunt ? L[0] : pick(L)).i : -1; }
      const goal = bus ? F.bus : ai.go >= 0 ? F.sw[ai.go] || (F.sw[ai.go] = w.field([g.pos[ai.go]])) : null, gd = goal ? w.at(goal, p.x, p.z) : 99;
      if (zd < (bus ? (gd < zd ? 2 : 4.5) : 6 + p.skill * 2)) { s = ai.fl = w.flee(F.z, p.x, p.z, bus ? goal : null, ai.fl); m *= 0.4; if (zd < 2 && now >= p.cd && Math.random() < p.skill * 0.7 && s) dash(r, p, s.x, s.z, now); }
      else if (goal) { ai.fl = null; const q = bus || g.pos[ai.go], R = bus ? 0.6 : V.swR * (0.35 + 0.5 * (p.seed % 1)); if (dist(p, q) > R) s = w.down(goal, p.x, p.z) || null; }
    }
    if (!s) { ai.x = ai.z = 0; return; }
    const a = Math.atan2(s.x, s.z) + rand(-1, 1) * m * 0.8; ai.x = Math.sin(a); ai.z = Math.cos(a);
  }

  function dash(r, p, dx, dz, now) { const z = zed(p); if (!z && !hum(p)) return false; if (!B.dash(r, p, dx, dz, now, z ? V.lungeCd : V.rollCd, z)) return false; if (!z) p.rolls++; return true; }
  function move(r, now, dt) {
    const g = r.g, rush = g.sub === 'hunt' && g.endAt - now < RUSH;
    B.move(r, now, dt, { still: (p) => p.st === 'e' || p.st === 't', speed: (p) => M.speed(zed(p), rush, zed(p) && M.bright(g.pos, g.lit, p.x, p.z)), think: (p) => think(r, p, now) });
  }

  function tickPlay(r, now, tickN) {
    const g = r.g, dt = 0.025, ps = all(r); let changed = false;
    if (g.sub === 'hide' && now >= g.revealAt) reveal(r, now);
    for (const p of ps) if (p.st === 't' && now >= p.turnAt) { p.st = 'z'; p.cd = now + 800; p.near.clear(); changed = true; }
    move(r, now, dt);
    if (g.sub === 'hunt') {
      // 스위치: 정체가 공개된 뒤부터, 가까이 멈춰 서 있으면 올라감
      if (!g.bus) for (let i = 0; i < g.sw.length && !g.bus; i++) {
        if (g.lit[i] || i >= g.open) continue; let n = 0; const q = g.pos[i];
        for (const p of ps) { const on = hum(p) && here(p) && !p.mv && dist(p, q) < V.swR; if (on) { p.sw = i; n++; } else if (p.sw === i) p.sw = -1; }
        if (n) { g.pw[i] = Math.min(1, g.pw[i] + dt * 1000 / V.swMs * (1 + MORE * Math.min(2, n - 1))); if (g.pw[i] >= 1) light(r, i, now); }
      }
      const zs = ps.filter(p => zed(p) && now >= (p.stun || 0));
      for (const p of ps) {
        if (p.st !== 'h' || now < p.dashEnd) continue;            // 구르는 동안은 안 잡힘
        for (const z of zs) { const d = dist(p, z); if (d < 4) p.near.set(z.id, now); if (d < V.touch && g.w.line(p.x, p.z, z.x, z.z)) { bite(r, z, p, now); changed = true; break; } }
      }
      if (g.bus && now >= g.bus.in) for (const p of ps) if (p.st === 'h' && here(p) && dist(p, g.bus) < V.busR) {
        p.st = 'e'; p.rs = 'esc'; p.escs++; p.rp += PT.bus; p.lived = now - g.at; changed = true; game.emit(r, 'e', { k: 'esc', id: p.id, left: ps.filter(hum).length });
      }
    }
    if (changed) game.emitRoster(r);
    if (!ps.some(p => hum(p) || p.st === 't')) return endRound(r, now, ps.some(p => p.st === 'e') ? 'bus' : 'all');
    if (now >= g.endAt) return endRound(r, now, g.bus ? 'bus' : 'time');
    if (tickN % 2 === 0) snap(r, now);
  }

  // 위치 표시: 1 동네에 있음, 8 좀비, 16 변하는 중, 64 탈출, 128 스위치 켜는 중 (2 걷는 중 · 32 구르기는 공용)
  const flag = (g) => (p) => (p.st === 'e' ? 64 : 1) | (p.st === 'z' ? 8 : 0) | (p.st === 't' ? 16 : 0) | (hum(p) && p.sw >= 0 && !g.lit[p.sw] ? 128 : 0);
  const snap = (r, now) => B.snap(r, now, flag(r.g), r.g.pw.map(v => Math.round(v * 100)));

  const game = makeGame(ctx, {
    kind: 'zt', name: '좀비 동네 (맛보기)', readyMs: 3600,
    cfg(c) { const t = +c.time, n = +c.rounds; return { time: [90, 120, 150].includes(t) ? t : 120, rounds: [1, 2, 3].includes(n) ? n : 2, tut: B.tut.cfg(c.tut) }; },
    label: (res) => `${res.rounds}판`,
    initPlayer(r, p, late) {
      Object.assign(p, B.body(), { st: 'h', near: new Map(), turnAt: 0, sw: -1, rp: 0, rs: '', lived: 0, born: false, score: 0, bites: 0, helps: 0, lamps: 0, escs: 0, stays: 0, rolls: 0, life: 0, firsts: 0, late: false });
      if (late && ['play', 'ready', 'break'].includes(r.phase)) { // 판 중간에 들어옴: 공개 뒤면 좀비로 바로 놀고, 아니면 사람
        p.late = true; if (r.phase === 'play' && r.g.sub === 'hunt') { p.st = 'z'; p.stun = Date.now() + 1200; } B.place(r, p, M.START.x + rand(-2, 2), M.START.z + rand(-2, 2));
      }
    },
    pub: (p) => ({ st: p.st === 'r' ? 'h' : p.st, score: p.score, bites: p.bites, lamps: p.lamps }),   // 숨은 좀비는 사람으로 보임
    phaseExtra(r) {
      const g = r.g, now = Date.now(), b = g.bus;
      return { round: g.round || 0, rounds: r.cfg.rounds, sub: g.sub || '', tut: B.tut.pub(r, now), zone: g.zone || M.zone(r.players.size), left: g.endAt ? Math.max(0, g.endAt - now) : 0, revealIn: g.sub === 'hide' ? Math.max(0, g.revealAt - now) : 0, rush: RUSH,
        swN: (g.sw || []).length, sw: (g.sw || []).slice(0, g.open), pos: (g.pos || []).slice(0, g.open).map(q => [+q.x.toFixed(2), +q.z.toFixed(2)]), lit: g.lit || [], pw: (g.pw || []).map(v => Math.round(v * 100)), bus: b ? { d: b.d, x: b.x, z: b.z, in: Math.max(0, b.in - now), out: Math.max(0, b.out - now) } : null, sum: r.phase === 'break' ? g.sum : null, nextIn: r.phase === 'break' ? Math.max(0, g.nextAt - now) : 0 };
    },
    canStart: (r) => (r.players.size >= 3 ? true : '3명부터 할 수 있어요. 혼자 볼 때는 「봇 10명 추가」를 누르세요.'),
    start(r) { Object.assign(r.g, { round: 0, sub: '', sw: [], lit: [], pw: [], pos: [] }); for (const p of r.players.values()) p.st = 'h'; },
    play(r, now) { if (!B.tut.need(r)) return startRound(r, now); B.tut.begin(r, now, TUT, () => startRound(r, Date.now())); for (const p of all(r)) me(r, p); },
    tick(r, now, tickN) {
      if (r.phase === 'play') r.g.sub === 'tut' ? B.tut.tick(r, now, tickN) : tickPlay(r, now, tickN);
      else if (r.phase === 'break' && now >= r.g.nextAt) { if (r.g.round >= r.cfg.rounds || r.players.size < 2) game.finish(r, 'done'); else startRound(r, now); }
    },
    sendPlayer: (r, p) => { if (r.phase === 'play') { B.place(r, p, p.x, p.z); me(r, p); } },
    onLeave(r) { if (r.phase === 'play' && r.players.size < 2) endRound(r, Date.now(), 'time'); },
    act: {
      p: B.accept, t: (r, p, d) => B.tut.step(r, p, d),
      d(r, p, d, now) { const x = +d.x, z = +d.y; if (isFinite(x) && isFinite(z)) dash(r, p, x, z, now); },
    },
    host: { skip: (r, d, ack) => { B.tut.skip(r); ack({ ok: true }); } },   // 튜토리얼 건너뛰기
    rank(r) {
      if (r.phase === 'play' && r.g.sub !== 'tut') { const g = r.g, now = Date.now(); for (const p of all(r)) { if (!p.born && !p.late) p.rp += live(p, hum(p) ? now - g.at : p.lived); p.score += p.rp; } }
      return { rounds: r.g.round || 0, ranking: all(r).sort((a, b) => b.score - a.score || b.bites - a.bites).map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, score: p.score, bites: p.bites, helps: p.helps, lamps: p.lamps, escs: p.escs, stays: p.stays, rolls: p.rolls, life: p.life })) };
    },
  });
  return game;
};
