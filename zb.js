// 좀비 섬 (맛보기 = 시험판) — 서버. 지도·속도는 public/zb-map.js, 화면과 주고받는 말은 docs/zb-protocol.md
// 한 판: 숨은 좀비(10초, 좀비 폰만 앎) → 정체 공개 → 사냥. 사람은 등불 다섯 개를 켜면 배가 오고, 타면 탈출.
// 좀비에게 닿으면 1.5초 뒤 좀비가 됨. 시간이 다 되거나 섬에 사람이 없으면 판 끝. 세 판의 점수를 더해 순위.
// 숨은 좀비가 새지 않게: 공개 전에는 명단·단계·위치 어디에도 표시가 없고, 그 사람 폰에만 'zb:me' 로 알림
const makeGame = require('./minigame');
const M = require('./public/zb-map.js');

module.exports = function createZB(ctx) {
  const { rand } = ctx, V = M.V;
  const HIDE = 10000, REVEAL = 1500, TURN = 1500, BOAT_IN = 3000, BOAT_WAIT = 16000, RUSH = 15000, BREAK_MS = 7000;
  const LAMP_MS = 6500, MORE = 0.4;   // 한 사람이 등불 하나를 켜는 시간, 한 명 더 붙을 때마다 빨라지는 만큼 (셋까지)
  const PT = { live: 1, boat: 60, stay: 30, lamp: 12, bite: 25, help: 10 };   // live = 사람으로 버틴 1초마다
  const hum = (p) => p.st === 'h' || p.st === 'r';   // 섬 위의 사람 (r = 숨은 좀비)
  const here = (p) => p.connected || p.bot;
  const all = (r) => [...r.players.values()];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const zed = (p) => p.st === 'z';

  function me(r, p) { game.toPlayer(p, 'me', { z: p.st === 'r', st: p.st === 'r' ? 'h' : p.st, x: p.x, y: p.y, ep: p.ep }); }
  /** 서버가 자리를 정해 줌 (폰은 새 ep 를 받을 때까지 보낸 자리가 무시됨) */
  function place(r, p, x, y) { M.solve(Object.assign(p, { x, y })); p.ep = (p.ep | 0) + 1; p.cx = p.x; p.cy = p.y; p.cAt = 0; p.vx = p.vy = 0; p.mv = false; }

  function startRound(r, now) {
    const g = r.g, ps = all(r); g.round++;
    // 숨은 좀비: 덜 해 본 사람 먼저 (8명에 한 명)
    const n = Math.max(1, Math.round(ps.length / 8)), pool = ps.filter(here).sort((a, b) => a.firsts - b.firsts || Math.random() - 0.5);
    const first = new Set(pool.slice(0, Math.min(n, Math.max(1, ps.length - 1))).map(p => p.id));
    const a0 = rand(0, 6.283);
    ps.sort(() => Math.random() - 0.5).forEach((p, i) => {
      const a = a0 + i / ps.length * 6.283, d = 0.45 + 0.3 * Math.sqrt(Math.random());
      const z = first.has(p.id);
      Object.assign(p, { st: z ? 'r' : 'h', born: z, turnAt: 0, cd: 0, dashAt: 0, dashEnd: 0, near: new Map(), rp: 0, rs: '', late: false, ai: null });
      if (z) p.firsts++;
      place(r, p, Math.cos(a) * d, Math.sin(a) * d);
    });
    Object.assign(g, { sub: 'hide', at: now, revealAt: now + HIDE, endAt: now + r.cfg.time * 1000, lamps: M.LAMPS.map(() => 0), lit: M.LAMPS.map(() => 0), boat: null, R: M.radius(ps.length), sum: null, half: 0, n: ps.length });
    r.phase = 'play';
    for (const p of ps) me(r, p);
    game.emitPhase(r); game.emitRoster(r);
  }

  function reveal(r, now) {
    const g = r.g; g.sub = 'hunt';
    const ids = all(r).filter(p => p.st === 'r').map(p => { p.st = 'z'; p.stun = now + REVEAL; p.cd = 0; return p.id; });
    game.emit(r, 'e', { k: 'reveal', ids });
    game.emitPhase(r); game.emitRoster(r);
  }

  function bite(r, z, p, now) {
    const g = r.g;
    p.st = 't'; p.turnAt = now + TURN; p.lived = now - g.at; p.dashEnd = 0;
    z.bites++; z.rp += PT.bite; p.rs = 'bit'; p.by = z.id;
    const help = [];   // 도움: 방금 3초 안에 가까이 몰아 준 다른 좀비
    for (const [id, t] of p.near) if (id !== z.id && now - t < 3000) { const q = r.players.get(id); if (q && zed(q)) { q.helps++; q.rp += PT.help; help.push(id); } }
    const left = all(r).filter(hum).length;
    game.emit(r, 'e', { k: 'bite', id: p.id, by: z.id, help, left, x: +p.x.toFixed(3), y: +p.y.toFixed(3) });
    game.emitRoster(r);
  }

  function light(r, i, now) {
    const g = r.g, by = all(r).filter(p => hum(p) && p.lamp === i);
    g.lit[i] = 1; g.lamps[i] = 1;
    for (const p of by) { p.lamps++; p.rp += PT.lamp; }
    const n = g.lit.filter(Boolean).length;
    game.emit(r, 'e', { k: 'lamp', i, n, by: by.map(p => p.id) });
    if (n === M.LAMPS.length) {
      const d = Math.floor(Math.random() * M.DOCKS.length);
      g.boat = { d, in: now + BOAT_IN, out: now + BOAT_IN + BOAT_WAIT }; g.endAt = g.boat.out;   // 배가 떠나면 판도 끝
      game.emit(r, 'e', { k: 'boat', d });
    }
    game.emitPhase(r);
  }

  function endRound(r, now, why) {
    const g = r.g, ps = all(r), esc = [], stay = [];
    for (const p of ps) {
      if (p.st === 'e') { esc.push(p.id); }
      else if (hum(p)) { p.lived = now - g.at; p.rs = 'stay'; p.stays++; p.rp += PT.stay; stay.push(p.id); }
      if (!p.born && !p.late) { p.rp += Math.round(Math.min(p.lived, now - g.at) / 1000) * PT.live; p.life = Math.max(p.life, Math.round(p.lived / 1000)); }
      p.score += p.rp;
    }
    g.sum = { round: g.round, why, esc, stay, first: ps.filter(p => p.born).map(p => p.id), n: ps.length,
      top: ps.slice().sort((a, b) => b.rp - a.rp).slice(0, 3).map(p => ({ id: p.id, pt: p.rp })), pts: ps.map(p => [p.id, p.rp]) };
    r.phase = 'break'; g.nextAt = now + BREAK_MS;
    game.emitPhase(r); game.emitRoster(r);
  }

  /* ── 봇: 사람은 등불 켜기·도망, 좀비는 쫓기 (서버가 움직임) ── */
  function think(r, p, now) {
    const g = r.g, R = g.R, ai = p.ai || (p.ai = { t: 0, x: 0, y: 0, go: null });
    if (now < ai.t) return;
    ai.t = now + rand(160, 420) / p.skill;
    const seen = g.sub === 'hunt', ps = all(r), z = p.st === 'z';
    let x = 0, y = 0;
    if (z || p.st === 'r') {
      const prey = ps.filter(q => q !== p && q.st === 'h');
      if (!z) { // 숨은 좀비: 사람 곁으로 슬쩍 (등불 켜는 척)
        if (!ai.go || Math.random() < 0.1) ai.go = M.LAMPS[Math.floor(Math.random() * 5)];
        x = ai.go[0] - p.x; y = ai.go[1] - p.y; if (Math.hypot(x, y) < V.lampR / R * 0.7) x = y = 0;
      } else {
        let b = null, bd = 9;
        for (const q of prey) { const d = dist(p, q) * rand(0.75, 1.3); if (d < bd) { bd = d; b = q; } }
        if (b) {
          const k = Math.min(0.5, bd) * p.skill; x = b.x + (b.vx || 0) * k - p.x; y = b.y + (b.vy || 0) * k - p.y;
          for (const q of ps) if (q !== p && q.st === 'z') { const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) * R || 0.01; if (d < 0.24) { const w = (0.24 - d) * 1.6 / R; x += dx * R / d * w; y += dy * R / d * w; } }   // 좀비끼리 한 점에 뭉치지 않게
          if (dist(p, b) * R < 0.32 && now >= p.cd && Math.random() < p.skill * 0.7) dash(r, p, x, y, now);
        }
      }
    } else {
      let mn = 9;
      if (seen) for (const q of ps) if (q.st === 'z' || q.st === 't') { const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) * R || 0.01; mn = Math.min(mn, d); if (d < 0.85) { const w = 1 / (d * d + 0.02); x += dx * R / d * w; y += dy * R / d * w; } }
      const rr = Math.hypot(p.x, p.y); if (rr > 0.7) { const w = (rr - 0.7) * 22; x -= p.x / rr * w; y -= p.y / rr * w; }
      const dock = g.boat && M.DOCKS[g.boat.d];
      if (mn > (dock ? 0.4 : 0.62)) {
        if (dock) { x = dock.x - p.x; y = dock.y - p.y; }
        else {
          if (!ai.go || g.lit[ai.go.i] || Math.random() < 0.03) { const l = M.LAMPS.map((q, i) => ({ x: q[0] + Math.cos(p.seed) * 0.13 / R, y: q[1] + Math.sin(p.seed) * 0.13 / R, i })).filter(q => !g.lit[q.i]).sort((a, b) => dist(p, a) * rand(0.6, 1.5) - dist(p, b) * rand(0.6, 1.5)); ai.go = l[0] || null; }
          if (ai.go) { x = ai.go.x - p.x; y = ai.go.y - p.y; if (Math.hypot(x, y) < 0.05 / R) x = y = 0; }
        }
      } else if (dock && mn > 0.2) { const dx = dock.x - p.x, dy = dock.y - p.y, d = Math.hypot(dx, dy) || 1; x += dx / d * 3; y += dy / d * 3; }
      if (seen && mn < 0.27 && now >= p.cd && Math.random() < p.skill * 0.75) dash(r, p, x, y, now);
    }
    const m = Math.hypot(x, y); if (m < 0.004) { ai.x = ai.y = 0; return; }
    const a = Math.atan2(y, x) + rand(-1, 1) * (1.1 - p.skill) * 0.9; ai.x = Math.cos(a); ai.y = Math.sin(a);
  }

  function dash(r, p, dx, dy, now) {
    const g = r.g; if (r.phase !== 'play' || g.sub !== 'hunt' && p.st !== 'h' && p.st !== 'r' || now < p.cd - 60 || !(hum(p) || zed(p)) || now < (p.stun || 0)) return false;
    const m = Math.hypot(dx, dy) || 1, z = zed(p);
    p.dashEnd = now + V.dashMs; p.dx = dx / m; p.dy = dy / m; p.cd = now + (z ? V.lungeCd : V.rollCd);
    if (!z) p.rolls++;
    game.emit(r, 'd', [p.id, z ? 1 : 0]);
    return true;
  }

  function move(r, now, dt) {
    const g = r.g, R = g.R, hunt = g.sub === 'hunt', rush = hunt && g.endAt - now < RUSH;
    for (const p of r.players.values()) {
      if (p.st === 'e' || p.st === 't' || now < (p.stun || 0)) { p.mv = false; p.vx = p.vy = 0; continue; }
      const z = zed(p), dashing = now < p.dashEnd, sp = M.speed(R, z, rush, p.x, p.y) * (dashing ? V.dash : 1), ox = p.x, oy = p.y;
      if (p.bot) {
        think(r, p, now);
        const ix = dashing ? p.dx : p.ai.x, iy = dashing ? p.dy : p.ai.y, k = Math.min(1, dt * 12);
        p.vx += (ix * sp - p.vx) * k; p.vy += (iy * sp - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt;
      } else if (p.cAt && now - p.cAt < 700) { // 폰이 계산해 보낸 자리를 따라감. 순간이동은 막음 (구르기 직후는 넉넉히)
        let dx = p.cx - p.x, dy = p.cy - p.y; const d = Math.hypot(dx, dy), mx = (now < p.dashEnd + 250 ? V.walk * V.dash / R : sp) * 1.4 * dt + 0.003;
        if (d > mx) { dx *= mx / d; dy *= mx / d; }
        p.x += dx; p.y += dy; p.vx += (dx / dt - p.vx) * 0.3; p.vy += (dy / dt - p.vy) * 0.3;
      } else { p.vx = p.vy = 0; }
      M.solve(p);
      const v = Math.hypot(p.x - ox, p.y - oy) / dt * R; p.sp = (p.sp || 0) * 0.7 + v * 0.3;
      p.mv = p.sp > 0.1; if (Math.abs(p.vx) > 0.03) p.face = p.vx < 0 ? -1 : 1;
    }
  }

  function tickPlay(r, now, tickN) {
    const g = r.g, R = g.R, dt = 0.025;
    if (g.sub === 'hide' && now >= g.revealAt) reveal(r, now);
    const ps = all(r); let changed = false;
    for (const p of ps) if (p.st === 't' && now >= p.turnAt) { p.st = 'z'; p.cd = now + 800; p.near.clear(); changed = true; }
    move(r, now, dt);
    // 등불: 정체가 공개된 뒤부터, 가까이 멈춰 서 있으면 켜짐
    if (!g.boat && g.sub === 'hunt') for (let i = 0; i < M.LAMPS.length; i++) {
      if (g.lit[i]) continue;
      let n = 0; const [lx, ly] = M.LAMPS[i];
      for (const p of ps) { const on = hum(p) && here(p) && !p.mv && Math.hypot(p.x - lx, p.y - ly) * R < V.lampR; if (on) { p.lamp = i; n++; } else if (p.lamp === i) p.lamp = -1; }
      if (n) { g.lamps[i] = Math.min(1, g.lamps[i] + dt * 1000 / LAMP_MS * (1 + MORE * Math.min(2, n - 1))); if (g.lamps[i] >= 1) light(r, i, now); }
    }
    if (g.sub === 'hunt') {
      const zs = ps.filter(p => zed(p) && now >= (p.stun || 0));
      for (const p of ps) {
        if (p.st !== 'h' || now < p.dashEnd) continue;            // 구르는 동안은 안 잡힘
        for (const z of zs) {
          const d = dist(p, z) * R;
          if (d < 0.4) p.near.set(z.id, now);
          if (d < V.touch) { bite(r, z, p, now); changed = true; break; }
        }
      }
      if (g.boat && now >= g.boat.in) {
        const k = M.DOCKS[g.boat.d];
        for (const p of ps) if (p.st === 'h' && here(p) && Math.hypot(p.x - k.x, p.y - k.y) * R < V.dockR) {
          p.st = 'e'; p.rs = 'esc'; p.escs++; p.rp += PT.boat; p.lived = now - g.at; changed = true;
          game.emit(r, 'e', { k: 'esc', id: p.id, left: ps.filter(hum).length });
        }
      }
    }
    if (changed) game.emitRoster(r);
    const left = ps.filter(hum).length;
    if (!left && !ps.some(p => p.st === 't')) return endRound(r, now, ps.some(p => p.st === 'e') ? 'boat' : 'all');
    if (now >= g.endAt) return endRound(r, now, g.boat ? 'boat' : 'time');
    if (tickN % 2 === 0) snap(r, now);
  }

  // 위치 20Hz: [id, x·1000, y·1000, 표시] (common.js IQ.applyState 와 같은 꼴) 표시: 1 섬에 있음, 2 걷는 중, 4 왼쪽 봄, 8 좀비, 16 변하는 중, 32 구르기·덮치기, 64 탈출, 128 등불 켜는 중
  function snap(r, now) {
    const g = r.g, a = [];
    for (const p of r.players.values()) a.push(p.id, Math.round(p.x * 1000), Math.round(p.y * 1000), (p.st === 'e' ? 64 : 1) | (p.mv ? 2 : 0) | (p.face === -1 ? 4 : 0) | (p.st === 'z' ? 8 : 0) | (p.st === 't' ? 16 : 0) | (now < p.dashEnd ? 32 : 0) | (hum(p) && p.lamp >= 0 && !g.lit[p.lamp] ? 128 : 0));
    ctx.io.to('zb' + r.pin).volatile.emit('zb:s', a, now, g.lamps.map(v => Math.round(v * 100)));
  }

  const game = makeGame(ctx, {
    kind: 'zb', name: '좀비 섬 (맛보기)', readyMs: 3600,
    cfg(c) { const t = +c.time, n = +c.rounds; return { time: [60, 75, 90].includes(t) ? t : 75, rounds: [1, 2, 3].includes(n) ? n : 3 }; },
    label: (res) => `${res.rounds}판`,
    initPlayer(r, p, late) {
      const run = r.phase === 'play' || r.phase === 'ready' || r.phase === 'break';
      Object.assign(p, { st: 'h', x: 0, y: 0, vx: 0, vy: 0, face: 1, mv: false, near: new Map(), cd: 0, dashEnd: 0, stun: 0, turnAt: 0, lamp: -1, rp: 0, rs: '', lived: 0, born: false, ai: null,
        score: 0, bites: 0, helps: 0, lamps: 0, escs: 0, stays: 0, rolls: 0, life: 0, firsts: 0, late: false });
      if (late && run) { // 판 중간에 들어옴: 공개 뒤면 좀비로 바로 놀고, 아니면 사람
        p.late = true; if (r.phase === 'play' && r.g.sub === 'hunt') { p.st = 'z'; p.stun = Date.now() + 1200; }
        const a = rand(0, 6.283); place(r, p, Math.cos(a) * 0.5, Math.sin(a) * 0.5);
      }
    },
    pub: (p) => ({ st: p.st === 'r' ? 'h' : p.st, score: p.score, bites: p.bites, lamps: p.lamps }),   // 숨은 좀비는 사람으로 보임
    phaseExtra(r) {
      const g = r.g, now = Date.now();
      return { round: g.round || 0, rounds: r.cfg.rounds, sub: g.sub || '', R: g.R || M.radius(r.players.size), left: g.endAt ? Math.max(0, g.endAt - now) : 0, revealIn: g.sub === 'hide' ? Math.max(0, g.revealAt - now) : 0,
        lit: g.lit || [], lamps: (g.lamps || []).map(v => Math.round(v * 100)), boat: g.boat ? { d: g.boat.d, in: Math.max(0, g.boat.in - now), out: Math.max(0, g.boat.out - now) } : null, sum: r.phase === 'break' ? g.sum : null, nextIn: r.phase === 'break' ? Math.max(0, g.nextAt - now) : 0 };
    },
    canStart: (r) => (r.players.size >= 3 ? true : '3명부터 할 수 있어요. 혼자 볼 때는 「봇 10명 추가」를 누르세요.'),
    start(r) { Object.assign(r.g, { round: 0, sub: '', lit: [], lamps: [] }); for (const p of r.players.values()) p.st = 'h'; },
    play(r, now) { startRound(r, now); },
    tick(r, now, tickN) {
      if (r.phase === 'play') tickPlay(r, now, tickN);
      else if (r.phase === 'break' && now >= r.g.nextAt) { if (r.g.round >= r.cfg.rounds || r.players.size < 2) game.finish(r, 'done'); else startRound(r, now); }
    },
    sendPlayer: (r, p) => { if (r.phase === 'play') { place(r, p, p.x, p.y); me(r, p); } },
    onLeave(r) { if (r.phase === 'play' && r.players.size < 2) endRound(r, Date.now(), 'time'); },
    act: {
      p(r, p, d) { const v = d.v; if (r.phase !== 'play' || !Array.isArray(v) || v[3] !== p.ep) return; const x = +v[0], y = +v[1]; if (!isFinite(x) || !isFinite(y)) return; p.cx = x; p.cy = y; p.cAt = Date.now(); p.face = v[2] < 0 ? -1 : 1; },
      d(r, p, d, now) { const x = +d.x, y = +d.y; if (isFinite(x) && isFinite(y)) dash(r, p, x, y, now); },
    },
    rank(r) {
      if (r.phase === 'play') { const g = r.g, now = Date.now(); for (const p of all(r)) { if (!p.born && !p.late) p.rp += Math.round((hum(p) ? now - g.at : p.lived) / 1000) * PT.live; p.score += p.rp; } }
      const ranking = all(r).sort((a, b) => b.score - a.score || b.bites - a.bites).map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, score: p.score, bites: p.bites, helps: p.helps, lamps: p.lamps, escs: p.escs, stays: p.stays, rolls: p.rolls, life: p.life }));
      return { rounds: r.g.round || 0, ranking };
    },
  });
  return game;
};
