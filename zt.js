// 좀비 동네 (시험판) — 서버. 숫자·자리는 public/zt-map.js, 두 게임 공용 틀은 town-game.js, 화면과 주고받는 말은 docs/zt-protocol.md
// 한 판: 숨은 좀비(10초, 좀비 폰만 앎) → 정체 공개 → 추격. 사람은 정전된 동네의 스위치(늘 두 곳이 열림)를 정한 수만큼 켜면 막차가 오고, 타면 탈출.
// 좀비에게 닿으면 1.5초 뒤 좀비가 됨. 사람이 줄면 켤 스위치도 줄고, 해독제로 좀비 친구를 되돌릴 수 있음. 시간이 다 되거나 동네에 사람이 없으면 판 끝. (둥근 섬에서 하는 것은 zb.js)
// 숨은 좀비가 새지 않게: 공개 전에는 명단·단계·위치 어디에도 표시가 없고, 그 사람 폰에만 'zt:me' 로 알림
const makeGame = require('./minigame');
const M = require('./public/zt-map.js'), town = require('./town-game');

module.exports = function createZT(ctx) {
  const { rand } = ctx, V = M.V, B = town(ctx, () => game), { all, here, dist, pick } = B;
  const HIDE = 10000, REVEAL = 1500, TURN = 1500, LOST = 6000, BUS_IN = 5000, BUS_WAIT = 18000, BREAK_MS = 8000;
  const MORE = 0.4;     // 스위치에 한 명 더 붙을 때마다 빨라지는 만큼 (셋까지). 혼자 켜는 시간은 M.swMs(인원)
  const PT = { live: 1, bus: 60, stay: 30, sw: 15, bite: 25, help: 10, near: 3, cure: 20 };   // live = 사람으로 버틴 2초마다
  const hum = (p) => p.st === 'h' || p.st === 'r', zed = (p) => p.st === 'z';   // hum = 동네에 있는 사람 (r = 숨은 좀비)
  const lits = (g) => g.lit.filter(Boolean).length, R2 = (v) => +v.toFixed(2);
  /** 마지막 30초 (막차가 와 있는 동안도 좀비는 빨라짐) */
  const rushing = (g, now) => g.sub === 'hunt' && g.endAt - now < V.rushMs;
  /** 사람으로 지낸 시간을 셈 (되살아나면 그때부터 다시) */
  const lived = (p, now) => { if (p.humAt) { const ms = now - p.humAt; p.lived += ms; p.life = Math.max(p.life, Math.round(ms / 1000)); p.humAt = 0; } };

  const me = (r, p) => B.me(p, { z: p.st === 'r', st: p.st === 'r' ? 'h' : p.st });
  const TUT = { show: 3, steps: ['walk', 'look', 'dash', 'switch'] };   // 첫 판 튜토리얼: 설명 장면 수와 따라 할 것 (그림과 판정은 화면 town-tut.js)
  const FRESH = () => ({ st: 'h', born: false, turnAt: 0, cd: 0, dashEnd: 0, near: new Map(), rp: 0, rs: '', late: false, ai: null, sw: -1, humAt: 0, lived: 0, rb: 0, rl: 0, rn: 0, rc: 0, it: '', fastEnd: 0, safe: 0, lunge: 0, slowEnd: 0, close: 0, nearAt: 0 });   // 판마다 새로. rb·rl·rn·rc = 이 판의 잡기·스위치·아슬아슬·구조

  function startRound(r, now) {
    const g = r.g, ps = all(r), n = ps.length; g.round++; g.w = g.w || M.world(B.META); B.world(r, M.zone(n)); g.w.boxes = [];
    // 숨은 좀비: 덜 해 본 사람 먼저 (대여섯에 한 명쯤)
    const k = Math.max(1, Math.round(n / V.first)), pool = ps.filter(here).sort((a, b) => a.firsts - b.firsts || Math.random() - 0.5), first = new Set(pool.slice(0, Math.min(k, Math.max(1, n - 1))).map(p => p.id));
    ps.sort(() => Math.random() - 0.5).forEach((p) => { const z = first.has(p.id); Object.assign(p, FRESH(), z ? { st: 'r', born: true } : { humAt: now }); if (z) p.firsts++; });
    B.gather(r, ps, M.START);
    // 켤 수보다 더 정해 둠 → 마지막 하나를 켤 때도 두 곳 넘게 열려 있어 좀비가 한 곳만 지킬 수 없음
    const need = M.swNeed(n - first.size); g.sw = B.apart(g.w, M.SPOTS, need + M.swOpen(n) - 1); g.need = Math.min(need, g.sw.length); g.open = Math.min(g.sw.length, M.swOpen(n)); g.pos = g.sw.map(i => { const s = M.SPOTS[i], [x, z] = g.w.free(s.x, s.z); return { x, z }; }); g.w.boxes = g.pos.slice(0, g.open);
    Object.assign(g, { sub: 'hide', at: now, revealAt: now + HIDE, endAt: now + r.cfg.time * 1000, pw: g.sw.map(() => 0), lit: g.sw.map(() => 0), bus: null, sum: null, last: '', noZ: 0, hungry: false, biteAt: 0, rushed: false, items: [], itN: 0, cures: M.cureCount(n), cureAt: 0, colaAt: 0, n0: n, F: { sw: [], it: {}, bus: null, z: null, h: null, at: 0, hAt: 0, far: false } });
    r.phase = 'play';
    for (const p of ps) me(r, p);
    game.emitPhase(r); game.emitRoster(r);
  }

  function reveal(r, now) {
    const g = r.g; Object.assign(g, { sub: 'hunt', biteAt: now, cureAt: now + V.cureAt, colaAt: now });
    const ids = all(r).filter(p => p.st === 'r').map(p => { p.st = 'z'; p.stun = now + REVEAL; p.cd = 0; return p.id; });
    game.emit(r, 'e', { k: 'reveal', ids }); game.emitPhase(r); game.emitRoster(r);
  }

  /** 쫓을 좀비가 한 명도 없으면(폰이 꺼지거나 나감) 잠시 뒤 남은 사람 가운데 한 명이 새 좀비로 드러남. 덜 해 본 사람 먼저 */
  function heir(r, now, ps) {
    const g = r.g; if (ps.some(p => (zed(p) || p.st === 't') && here(p))) { g.noZ = 0; return false; } if (!g.noZ) g.noZ = now; if (now - g.noZ < LOST) return false;
    const p = ps.filter(q => hum(q) && here(q)).sort((a, b) => a.firsts - b.firsts || Math.random() - 0.5); if (p.length < 2) return false;
    const z = p[0], fell = z.it === 'cure' && drop(r, 'cure', z); lived(z, now); Object.assign(z, { st: 'z', born: true, stun: now + REVEAL, cd: 0, dashEnd: 0, fastEnd: 0, close: 0, sw: -1, it: '' }); z.firsts++; z.near.clear(); g.noZ = 0; g.biteAt = now; g.hungry = false;
    game.emit(r, 'e', { k: 'reveal', ids: [z.id] }); if (fell) game.emit(r, 'e', { k: 'drop', id: z.id, i: fell.id }); game.emitPhase(r); return true;
  }

  function bite(r, z, p, now) {
    const g = r.g;
    p.st = 't'; p.turnAt = now + TURN; lived(p, now); p.dashEnd = 0; p.fastEnd = 0; p.close = 0; p.rs = 'bit'; p.by = z.id; z.bites++; z.rb++; z.rp += PT.bite; z.lunge = 0; g.biteAt = now;
    const fell = p.it === 'cure' && drop(r, 'cure', p); p.it = '';   // 들고 있던 해독제는 그 자리에 떨어짐
    const help = [];   // 도움: 방금 3초 안에 가까이 몰아 준 다른 좀비
    for (const [id, t] of p.near) if (id !== z.id && now - t < 3000) { const q = r.players.get(id); if (q && zed(q)) { q.helps++; q.rp += PT.help; help.push(id); } }
    game.emit(r, 'e', { k: 'bite', id: p.id, by: z.id, help, left: all(r).filter(hum).length, x: R2(p.x), y: R2(p.z) });
    if (fell) game.emit(r, 'e', { k: 'drop', id: p.id, i: fell.id }); if (g.hungry || fell) { g.hungry = false; game.emitPhase(r); }
    game.emitRoster(r);
  }

  /** 사람 수가 바뀐 뒤: 켤 스위치를 줄이고(적어도 하나는 더 켜야 함), 혼자 남았으면 마지막 생존자 */
  function tally(r, now) {
    const g = r.g; if (g.sub !== 'hunt') return; const hs = all(r).filter(hum), n = Math.max(lits(g) + 1, Math.min(g.need, M.swNeed(hs.length))), last = hs.length === 1 ? hs[0].id : ''; let say = false;
    if (!g.bus && n < g.need && hs.length) { g.need = n; say = true; game.emit(r, 'e', { k: 'need', n, left: n - lits(g) }); }
    if (last !== g.last) { g.last = last; say = true; if (last) game.emit(r, 'e', { k: 'last', id: last }); }
    if (say) game.emitPhase(r);
  }

  function light(r, i, now) {
    const g = r.g, by = all(r).filter(p => hum(p) && p.sw === i);
    g.lit[i] = 1; g.pw[i] = 1; for (const p of by) { p.lamps++; p.rl++; p.rp += PT.sw; }
    const n = lits(g), done = n >= g.need, was = g.open; if (!done) g.open = Math.min(g.sw.length, was + 1); g.w.boxes = g.pos.slice(0, g.open);
    game.emit(r, 'e', { k: 'sw', i, n, left: Math.max(0, g.need - n), by: by.map(p => p.id), next: g.open > was ? g.sw[was] : -1 });
    if (done) callBus(r, now); game.emitPhase(r);
  }

  /** 막차: 사람들이 걸어서 너무 멀지도 바로 앞도 아닌 정류장. 멀리 있는 사람도 뛰면 탈 수 있게 조금 더 기다려 줌 */
  function callBus(r, now) {
    const g = r.g, hs = all(r).filter(p => p.st === 'h'), far = (s) => hs.map(p => dist(p, s) * 1.25).sort((a, b) => a - b);
    const L = M.STOPS.map((s, d) => { const l = far(s); return { s, d, far: l[l.length >> 1] || 0, max: l[Math.floor(l.length * 0.8)] || 0 }; }).filter(q => !g.w.out(q.s.x, q.s.z, 1.5)), ok = L.filter(q => q.far > 14 && q.far < 44), t = pick(ok) || L.sort((a, b) => Math.abs(a.far - 26) - Math.abs(b.far - 26))[0];
    const s = M.STOPS[t.d], [x, z] = g.w.free(s.x, s.z), wait = Math.max(BUS_WAIT, Math.min(BUS_WAIT + 9000, t.max / V.walk * 1000 + 5000 - BUS_IN)); g.bus = { d: t.d, x, z, in: now + BUS_IN, out: now + BUS_IN + wait }; g.endAt = g.bus.out; g.hungry = false;   // 막차가 떠나면 판도 끝
    game.emit(r, 'e', { k: 'bus', d: t.d });
  }

  /* ── 물건: 해독제(좀비 친구 하나를 사람으로)·음료(잠깐 빠르게). 사람만 줍고, 한 사람이 하나씩 ── */
  function drop(r, k, at) { const g = r.g, [x, z] = g.w.free(at.x, at.z), o = { id: ++g.itN, k, x, z, at: at.n ? at.id : '' }; g.items.push(o); return o; }
  function spawn(r, k) {
    const g = r.g, busy = [...g.pos.slice(0, g.open).filter((_, i) => !g.lit[i]), ...g.items], L = M.ITEMS.filter(s => !g.w.out(s.x, s.z, 2) && busy.every(q => dist(q, s) > 6)); if (!L.length) return;
    // 해독제는 스위치에서 먼 쪽으로 (가지러 갈지 고민되게)
    const s = k === 'cola' ? pick(L) : L.map(s => ({ s, d: Math.min(60, ...busy.map(q => dist(q, s))) * rand(0.6, 1.4) })).sort((a, b) => b.d - a.d)[0].s, o = drop(r, k, s);
    game.emit(r, 'e', { k: 'item', it: k, i: o.id, at: s.id }); game.emitPhase(r);
  }
  function stock(r, now) {
    const g = r.g; if (g.bus) return;
    if (g.cures && now >= g.cureAt) { g.cures--; g.cureAt = Infinity; spawn(r, 'cure'); }   // 다음 해독제는 앞의 것을 쓴 뒤에
    if (now >= g.colaAt && g.items.filter(o => o.k === 'cola').length < M.colaCount(g.n0)) { g.colaAt = now + 1500; spawn(r, 'cola'); }
  }
  function grab(r, p, now) {
    const g = r.g; if (!g.items.length || p.it === 'cure') return; const o = g.items.find(o => dist(p, o) < V.itemR && (o.k === 'cure' || !p.it)); if (!o) return;
    if (p.it === 'cola') drink(r, p, now);   // 음료를 들고 해독제를 밟으면 음료는 바로 마심
    g.items.splice(g.items.indexOf(o), 1); p.it = o.k; if (o.k === 'cola') g.colaAt = Math.max(g.colaAt, now + V.colaGap);
    game.emit(r, 'e', { k: 'got', id: p.id, it: o.k, i: o.id }); game.emitPhase(r);
  }
  function drink(r, p, now) { p.it = ''; p.fastEnd = now + V.colaMs; p.colas++; game.emit(r, 'e', { k: 'cola', id: p.id }); }
  /** 해독제가 닿는 가장 가까운 좀비 친구 (막 변하는 중인 친구도 됨) */
  const sick = (r, p) => { let b = null, bd = V.cureR; for (const q of r.players.values()) if ((zed(q) || q.st === 't') && here(q)) { const d = dist(p, q); if (d < bd && r.g.w.line(p.x, p.z, q.x, q.z)) { bd = d; b = q; } } return b; };
  function use(r, p, now) {
    const g = r.g; if (r.phase !== 'play' || g.sub !== 'hunt' || p.st !== 'h' || !p.it) return false; if (p.it === 'cola') { drink(r, p, now); return true; }
    const q = sick(r, p); if (!q) return false;
    p.it = ''; p.cures++; p.rc++; p.rp += PT.cure; Object.assign(q, { st: 'h', rs: '', humAt: now, turnAt: 0, stun: 0, dashEnd: 0, cd: now, safe: now + V.safeMs, lunge: 0, slowEnd: 0, close: 0, it: '', sw: -1, ai: null }); q.near.clear();
    if (g.cures) g.cureAt = now + 12000;
    game.emit(r, 'e', { k: 'cure', id: q.id, by: p.id, left: all(r).filter(hum).length, x: R2(q.x), y: R2(q.z) }); game.emitRoster(r); tally(r, now); return true;
  }

  function endRound(r, now, why) {
    const g = r.g, ps = all(r), esc = [], stay = [];
    for (const p of ps) {
      if (p.st === 'e') esc.push(p.id);
      else if (hum(p)) { lived(p, now); p.rs = 'stay'; p.stays++; p.rp += PT.stay; stay.push(p.id); }
      if (!p.late) p.rp += Math.round(p.lived / 2000) * PT.live; p.score += p.rp;
    }
    const top = (k) => { const p = ps.slice().sort((a, b) => b[k] - a[k] || b.rp - a.rp)[0]; return p && p[k] ? [p.id, p[k]] : null; }, best = { bite: top('rb'), lamp: top('rl'), near: top('rn'), cure: top('rc') };
    g.king = best.bite ? best.bite[0] : '';   // 다음 판에 좀비가 되면 왕좀비 모습
    g.sum = { round: g.round, why, esc, stay, first: ps.filter(p => p.born).map(p => p.id), n: ps.length, best, king: g.king, lit: lits(g), need: g.need, top: ps.slice().sort((a, b) => b.rp - a.rp).slice(0, 3).map(p => ({ id: p.id, pt: p.rp })), pts: ps.map(p => [p.id, p.rp]) };
    r.phase = 'break'; g.nextAt = now + BREAK_MS;
    game.emitPhase(r); game.emitRoster(r);
  }

  /* ── 봇: 사람은 스위치 켜기·물건 줍기·도망, 좀비는 쫓기. 아는 것은 폰에 보이는 만큼만. 길은 거리표(field)를 따라감 ── */
  function maps(r, now) { // 좀비·사람까지의 거리표는 0.3초마다 (봇이 있을 때만). 멀리까지 다 재는 표는 느려서 드문드문
    const g = r.g, F = g.F; if (now < F.at) return F; F.at = now + 300; const ps = all(r), far = g.hungry || g.last || !!g.bus;   // far = 좀비가 멀리 있는 사람까지 아는 때
    F.z = g.w.field(ps.filter(p => zed(p) || p.st === 't'), 104); if (now >= F.hAt || far !== F.far) { F.far = far; F.hAt = now + (far ? 800 : 0); F.h = g.w.field(ps.filter(p => p.st === 'h' && now >= p.safe - 800), far ? undefined : V.preyR * 1.3 * 4); } return F;
  }
  const swField = (g, i) => g.F.sw[i] || (g.F.sw[i] = g.w.field([g.pos[i]]));
  function think(r, p, now) {
    const g = r.g, w = g.w, ai = p.ai || (p.ai = { t: 0, x: 0, z: 0, go: -1, item: 0, bold: Math.random() }); if (now < ai.t) return;
    ai.t = now + rand(150, 380) / p.skill; const F = maps(r, now), hunt = g.sub === 'hunt'; let s = null, m = 1.15 - p.skill;
    if (zed(p)) {
      s = w.down(F.h, p.x, p.z);   // 길로 preyR 의 1.3배 안에 사람이 있을 때만 값이 있음
      if (s) {
        let b = null, bd = 5; for (const q of r.players.values()) if (q.st === 'h' && now >= q.safe) { const d = dist(p, q); if (d < bd) { bd = d; b = q; } }
        if (b && w.line(p.x, p.z, b.x, b.z)) { const k = Math.min(0.5, bd / 6) * p.skill, x = b.x + (b.vx || 0) * k - p.x, z = b.z + (b.vz || 0) * k - p.z, d = Math.hypot(x, z) || 1; s = { x: x / d, z: z / d }; if (bd < 2.5 && now >= p.cd && Math.random() < p.skill * 0.65) dash(r, p, s.x, s.z, now); }
        for (const q of r.players.values()) if (q !== p && zed(q)) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 0.01; if (d < 1.4) { s.x += dx / d * (1.4 - d) * 0.7; s.z += dz / d * (1.4 - d) * 0.7; } }   // 좀비끼리 한 줄로 뭉치지 않게
      } else { // 아무도 안 보이면 불 꺼진 스위치 쪽을 돌아다님
        if (ai.go < 0 || g.lit[ai.go] || ai.go >= g.open || Math.random() < 0.01) { const L = g.pos.map((_, i) => i).filter(i => i < g.open && !g.lit[i]); ai.go = L.length ? pick(L) : -1; }
        if (ai.go >= 0 && dist(p, g.pos[ai.go]) > 4) s = w.down(swField(g, ai.go), p.x, p.z);
      }
    } else {
      const zd = hunt ? w.at(F.z, p.x, p.z) : 99, bus = g.bus, safe = now < p.safe; if (bus && !F.bus) F.bus = w.field([bus]);
      if (p.it === 'cure' && zd < V.cureR && Math.random() < p.skill * 0.5) use(r, p, now); else if (p.it === 'cola' && (zd < 3.5 || (bus && now > bus.in)) && Math.random() < p.skill * 0.5) use(r, p, now);
      // 숨은 좀비는 사람 곁을 맴돎 (그 봇이 좀비인 것은 자리로만 짐작할 수 있음)
      if (p.st === 'r' && ai.bold < 0.7) { let b = null, bd = 1e9; for (const q of r.players.values()) if (q.st === 'h') { const d = dist(p, q); if (d < bd) { bd = d; b = q; } } if (b && bd > 1.6 && bd < 12 && w.line(p.x, p.z, b.x, b.z)) { B.steer(p, { x: b.x - p.x, z: b.z - p.z }, 0.5); return; } }
      if (!bus && (ai.go < 0 || g.lit[ai.go] || Math.random() < 0.02)) { const L = g.pos.map((q, i) => ({ i, v: (dist(p, q) + 4) * rand(0.5, 1.6) - (hunt ? Math.min(20, w.at(F.z, q.x, q.z)) * 0.5 : 0) })).filter(q => !g.lit[q.i] && q.i < g.open).sort((a, b) => a.v - b.v); ai.go = L.length ? (hunt ? L[0] : pick(L)).i : -1; }
      let goal = bus ? F.bus : ai.go >= 0 ? swField(g, ai.go) : null, q = bus || g.pos[ai.go], R = bus ? 0.6 : V.boxR + 0.15 + (V.swR - V.boxR - 0.3) * (p.seed % 1);
      // 물건: 가까우면 들렀다 감 (해독제는 조금 멀어도)
      if (hunt && !bus && p.it !== 'cure') for (const o of g.items) { if (o.k === 'cola' && p.it) continue; if (dist(p, o) > (o.k === 'cure' ? 16 + 26 * ai.bold : 12)) continue; goal = F.it[o.id] || (F.it[o.id] = w.field([o])); q = o; R = 0.4; if (o.k === 'cure') break; }
      const gd = goal ? w.at(goal, p.x, p.z) : 99;
      if (!safe && zd < (bus ? (gd < zd ? 2 : 4.5) : 6 + p.skill * 2)) { s = ai.fl = w.flee(F.z, p.x, p.z, bus ? goal : null, ai.fl); m *= 0.4; if (zd < 2 && now >= p.cd && Math.random() < p.skill * 0.7 && s) dash(r, p, s.x, s.z, now); }
      else if (goal) { ai.fl = null; if (dist(p, q) > R) s = w.down(goal, p.x, p.z) || null; }
    }
    B.steer(p, s, m * 0.8);
  }

  function dash(r, p, dx, dz, now) { const z = zed(p); if (!z && !hum(p)) return false; if (!B.dash(r, p, dx, dz, now, z ? V.lungeCd : V.rollCd, z)) return false; if (z) p.lunge = p.dashEnd; else p.rolls++; return true; }
  function move(r, now, dt) {
    const g = r.g, rush = rushing(g, now), ps = all(r), k = M.zombieK(ps.filter(zed).length, ps.filter(hum).length);
    B.move(r, now, dt, { flag: flag(g, now), still: (p) => p.st === 'e' || p.st === 't', think: (p) => think(r, p, now), speed: (p) => (zed(p) ? M.speed(true, { k, rush, hungry: g.hungry, light: M.bright(g.pos, g.lit, p.x, p.z), slow: now < p.slowEnd }) : M.speed(false, { last: g.last === p.id, cola: now < p.fastEnd })) });
  }

  function hunt(r, now, dt, ps) {
    const g = r.g; let changed = false;
    if (!g.bus && !g.rushed && rushing(g, now)) { g.rushed = true; game.emit(r, 'e', { k: 'rush' }); }
    // 아무도 못 잡은 지 오래면 배고픈 좀비: 조금 빨라지고, 좀비 폰에 가장 가까운 사람 화살표가 멀리까지
    if (!g.bus && !g.hungry && now - g.biteAt > M.hungryMs(g.n0)) { g.hungry = true; game.emit(r, 'e', { k: 'hungry' }); game.emitPhase(r); }
    stock(r, now);
    // 스위치: 가까이 멈춰 서 있으면 올라감
    if (!g.bus) for (let i = 0; i < g.sw.length && !g.bus; i++) {
      if (g.lit[i] || i >= g.open) continue; let n = 0; const q = g.pos[i];
      for (const p of ps) { const on = hum(p) && here(p) && !p.mv && dist(p, q) < V.swR; if (on) { p.sw = i; n++; } else if (p.sw === i) p.sw = -1; }
      if (n) { g.pw[i] = Math.min(1, g.pw[i] + dt * 1000 / M.swMs(g.n0) * (1 + MORE * Math.min(2, n - 1)) * (g.rushed ? V.rushSw : 1)); if (g.pw[i] >= 1) light(r, i, now); }
    }
    const zs = ps.filter(p => zed(p) && now >= (p.stun || 0));
    for (const p of ps) {
      if (p.st !== 'h') continue; grab(r, p, now); const safe = now < p.safe;   // 막 되살아난 3초: 안 잡히지만 줍고 타는 것은 됨
      let m = 99, by = null; const roll = safe || now < p.dashEnd;   // 구르는 동안은 안 잡힘
      for (const z of zs) { const d = dist(p, z); if (d < 4) p.near.set(z.id, now); if (d < m) { m = d; by = z; } if (!roll && d < V.touch && g.w.line(p.x, p.z, z.x, z.z)) { bite(r, z, p, now); changed = true; break; } }
      if (p.st !== 'h') continue;
      // 아슬아슬: 좀비 코앞까지 갔다가 벗어남
      if (safe) p.close = 0; else if (!p.close) { if (m < V.nearIn && g.w.line(p.x, p.z, by.x, by.z)) p.close = now; }
      else if (m > V.nearOut) { p.close = 0; if (now >= p.nearAt) { p.nearAt = now + V.nearCd; p.nears++; p.rn++; p.rp += PT.near; game.emit(r, 'e', { k: 'near', id: p.id }); } }
      if (g.bus && now >= g.bus.in && here(p) && dist(p, g.bus) < V.busR) {
        const close = p.close ? 1 : 0; if (close) { p.nears++; p.rn++; p.rp += PT.near; } p.close = 0;
        lived(p, now); p.st = 'e'; p.rs = 'esc'; p.escs++; p.rp += PT.bus; p.it = ''; changed = true; game.emit(r, 'e', { k: 'esc', id: p.id, close, left: ps.filter(hum).length });
      }
    }
    // 덮치기가 빗나가면 1초 동안 비틀거림
    for (const z of zs) if (z.lunge && now > z.lunge + 60) { z.lunge = 0; z.slowEnd = now + V.missMs; game.emit(r, 'e', { k: 'miss', id: z.id }); }
    if (changed) tally(r, now); return changed;
  }

  function tickPlay(r, now, tickN) {
    const g = r.g, dt = 0.025, ps = all(r); let changed = false;
    if (g.sub === 'hide' && now >= g.revealAt) reveal(r, now);
    for (const p of ps) if (p.st === 't' && now >= p.turnAt) { p.st = 'z'; p.cd = now + 800; p.near.clear(); changed = true; }
    move(r, now, dt);
    if (g.sub === 'hunt') { if (heir(r, now, ps)) { tally(r, now); changed = true; } changed = hunt(r, now, dt, ps) || changed; }
    if (changed) game.emitRoster(r);
    if (!ps.some(p => hum(p) || p.st === 't')) return endRound(r, now, ps.some(p => p.st === 'e') ? 'bus' : 'all');
    if (now >= g.endAt) return endRound(r, now, g.bus ? 'bus' : 'time');
    if (tickN % 2 === 0) snap(r, now);
  }

  // 위치 표시: 1 동네에 있음, 8 좀비, 16 변하는 중, 64 탈출, 128 스위치 켜는 중 (2 걷는 중 · 32 구르기는 공용), 나머지는 M.F. 숨은 좀비는 사람과 똑같이 나감
  const flag = (g, now) => (p) => (p.st === 'e' ? 64 : 1) | (p.st === 'z' ? 8 : 0) | (p.st === 't' ? 16 : 0) | (hum(p) && p.sw >= 0 && !g.lit[p.sw] ? 128 : 0)
    | (p.it === 'cure' ? M.F.CURE : p.it === 'cola' ? M.F.COLA : 0) | (now < p.fastEnd ? M.F.FAST : 0) | (now < p.safe ? M.F.SAFE : 0) | (zed(p) && now < p.slowEnd ? M.F.SLOW : 0);
  const snap = (r, now) => B.snap(r, now, flag(r.g, now), r.g.pw.map(v => Math.round(v * 100)));

  const game = makeGame(ctx, {
    kind: 'zt', name: '좀비 동네 (맛보기)', readyMs: 3600,
    cfg(c) { const t = +c.time, n = +c.rounds; return { time: [150, 180, 210].includes(t) ? t : 180, rounds: [1, 2, 3].includes(n) ? n : 2, tut: B.tut.cfg(c.tut) }; },
    label: (res) => `${res.rounds}판`,
    initPlayer(r, p, late) {
      Object.assign(p, B.body(), FRESH(), { score: 0, bites: 0, helps: 0, lamps: 0, escs: 0, stays: 0, rolls: 0, nears: 0, cures: 0, colas: 0, life: 0, firsts: 0 });
      if (late && ['play', 'ready', 'break'].includes(r.phase)) { // 판 중간에 들어옴: 공개 뒤면 좀비로 바로 놀고, 아니면 사람
        p.late = true; if (r.phase === 'play' && r.g.sub === 'hunt') { p.st = 'z'; p.stun = Date.now() + 1200; } B.place(r, p, M.START.x + rand(-2, 2), M.START.z + rand(-2, 2));
      }
    },
    pub: (p, r) => ({ st: p.st === 'r' ? 'h' : p.st, score: p.score, bites: p.bites, lamps: p.lamps, king: p.st === 'z' && r.g.king === p.id ? 1 : 0 }),   // 숨은 좀비는 사람으로 보임. 왕좀비 표시도 좀비가 된 뒤에만
    phaseExtra(r) {
      const g = r.g, now = Date.now(), b = g.bus;
      return { round: g.round || 0, rounds: r.cfg.rounds, sub: g.sub || '', tut: B.tut.pub(r, now), zone: g.zone || M.zone(r.players.size), left: g.endAt ? Math.max(0, g.endAt - now) : 0, revealIn: g.sub === 'hide' ? Math.max(0, g.revealAt - now) : 0, rush: V.rushMs,
        swN: g.need || 0, sw: (g.sw || []).slice(0, g.open), pos: (g.pos || []).slice(0, g.open).map(q => [R2(q.x), R2(q.z)]), lit: g.lit || [], pw: (g.pw || []).map(v => Math.round(v * 100)), last: g.last || '', hungry: !!g.hungry, items: (g.items || []).map(o => [o.id, o.k, R2(o.x), R2(o.z), o.at]),
        bus: b ? { d: b.d, x: b.x, z: b.z, in: Math.max(0, b.in - now), out: Math.max(0, b.out - now) } : null, sum: r.phase === 'break' ? g.sum : null, nextIn: r.phase === 'break' ? Math.max(0, g.nextAt - now) : 0 };
    },
    canStart: (r) => (r.players.size >= 3 ? true : '3명부터 할 수 있어요. 혼자 볼 때는 「봇 10명 추가」를 누르세요.'),
    start(r) { Object.assign(r.g, { round: 0, sub: '', sw: [], lit: [], pw: [], pos: [], items: [], king: '' }); for (const p of r.players.values()) p.st = 'h'; },
    play(r, now) { if (!B.tut.need(r)) return startRound(r, now); B.tut.begin(r, now, TUT, () => startRound(r, Date.now())); for (const p of all(r)) me(r, p); },
    tick(r, now, tickN) {
      if (r.phase === 'play') r.g.sub === 'tut' ? B.tut.tick(r, now, tickN) : tickPlay(r, now, tickN);
      else if (r.phase === 'break' && now >= r.g.nextAt) { if (r.g.round >= r.cfg.rounds || r.players.size < 2) game.finish(r, 'done'); else startRound(r, now); }
    },
    sendPlayer: (r, p) => { if (r.phase === 'play') { B.place(r, p, p.x, p.z); me(r, p); } },
    onLeave(r, p) { if (r.phase !== 'play') return; if (p && p.it === 'cure' && r.g.w) { drop(r, 'cure', p); game.emitPhase(r); } if (r.players.size < 2) endRound(r, Date.now(), 'time'); else tally(r, Date.now()); },
    act: {
      p: B.accept, t: (r, p, d) => B.tut.step(r, p, d), i: (r, p, d, now) => use(r, p, now),
      d(r, p, d, now) { const x = +d.x, z = +d.y; if (isFinite(x) && isFinite(z)) dash(r, p, x, z, now); },
    },
    host: { skip: (r, d, ack) => { B.tut.skip(r); ack({ ok: true }); } },   // 튜토리얼 건너뛰기
    rank(r) {
      if (r.phase === 'play' && r.g.sub !== 'tut') { const now = Date.now(); for (const p of all(r)) { if (hum(p)) lived(p, now); if (!p.late) p.rp += Math.round(p.lived / 2000) * PT.live; p.score += p.rp; } }
      return { rounds: r.g.round || 0, ranking: all(r).sort((a, b) => b.score - a.score || b.bites - a.bites).map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, score: p.score, bites: p.bites, helps: p.helps, lamps: p.lamps, escs: p.escs, stays: p.stays, rolls: p.rolls, nears: p.nears, cures: p.cures, colas: p.colas, life: p.life })) };
    },
  });
  return game;
};
