// PART 7 — 의자 뺏기 · 조개 의자 (서버)
// 음악이 흐르는 동안 캐릭터들이 섬을 빙글빙글. 음악이 멈추면 폰에 조개 의자가 열리고, 먼저 누른 사람이 앉는다.
// 의자는 사람보다 적음: cut 'auto' = 남은 사람의 25%(최소 1)가 못 앉음 / 'one' = 한 명씩
// 음악 중에 누르면(가짜 멈춤 포함) early 'slow' = 앉기 1초 늦게 처리 / 'out' = 바로 탈락
// 가짜 멈춤(fake): 2판부터 음악이 잠깐(0.7초) 멈췄다가 다시 나옴 — 의자는 안 열림
// 앉기 순서는 폰이 보낸 "누른 순간의 서버 시각 추정값(ts)"으로 (도착을 BUF ms 기다려 ts 순으로 처리)
const makeGame = require('./minigame');

module.exports = function createCH(ctx) {
  const { rand } = ctx;
  const BUF = 160;          // 앉기 요청 모아서 ts 순으로 처리
  const SEAT_MS = 6000;     // 의자가 열린 뒤 이 시간이 지나면 못 앉은 사람 탈락
  const BREAK_MS = 4800;
  const FAKE_MS = 700;
  const PEN = 1000;         // early 'slow' 벌칙
  const MUSIC = [6500, 12500];

  const ins = (r) => [...r.players.values()].filter(p => p.state === 'in');

  function out(r, p, why) {
    const g = r.g;
    p.state = 'out'; p.outRound = g.round; p.why = why;
    g.outs.push({ id: p.id, why });
    game.toPlayer(p, 'me', { out: true, why });
  }

  function startRound(r, now) {
    const g = r.g;
    g.round++; g.sub = 'music'; g.outs = []; g.reqs = [];
    const alive = ins(r).length;
    const cut = r.cfg.cut === 'one' ? 1 : Math.max(1, Math.round(alive * 0.25));
    g.chairs = Math.max(1, alive - cut); g.startN = alive;
    g.seats = Array(g.chairs).fill(null);
    g.stopAt = now + rand(MUSIC[0], MUSIC[1]);
    g.fakes = [];
    if (r.cfg.fake && g.round >= 2) {
      const n = Math.random() < 0.55 ? 1 : Math.random() < 0.5 ? 2 : 0;
      for (let i = 0; i < n; i++) { const at = now + rand(2200, g.stopAt - now - 1600); if (at > now + 1500) g.fakes.push(at); }
      g.fakes.sort((a, b) => a - b);
    }
    g.fakeEnd = 0; g.stopT = 0; g.seatEnd = 0;
    for (const p of r.players.values()) {
      p.seat = -1; p.pen = 0; p.early = false; p.react = 0;
      if (p.bot && p.state === 'in') { p.botAt = 0; p.botEarly = Math.random() < 0.05; }
    }
    r.phase = 'play';
    game.emitPhase(r); game.emitRoster(r);
  }
  function openSeats(r, now) {
    const g = r.g;
    g.sub = 'seat'; g.stopT = now; g.seatEnd = now + SEAT_MS;
    for (const p of ins(r)) if (p.bot) p.botAt = now + rand(260, 900) * (1.6 - p.skill) + (p.pen || 0);
    game.emitPhase(r);
  }
  function endRound(r, now) {
    const g = r.g;
    for (const p of ins(r)) if (p.seat < 0) out(r, p, 'stand');
    for (const p of ins(r)) { p.survived++; }
    g.sub = 'done'; r.phase = 'break'; g.nextAt = now + BREAK_MS;
    game.emit(r, 'round', { round: g.round, outs: g.outs, seats: g.seats });
    game.emitPhase(r); game.emitRoster(r);
  }
  const over = (r) => { const n = ins(r).length; return n === 0 || (r.g.startTotal >= 2 && n <= 1) || (r.g.startTotal < 2 && r.g.round >= 1); };

  function press(r, p, d, now) { // 음악 중 누름 → 벌칙, 의자 열림 → 앉기 요청
    const g = r.g;
    if (r.phase !== 'play' || p.state !== 'in' || p.seat >= 0) return;
    if (g.sub === 'music' || g.sub === 'fake') {
      if (p.early) return;
      p.early = true; p.earlies++;
      if (r.cfg.early === 'out') { out(r, p, 'early'); game.emit(r, 'early', { id: p.id, out: true }); game.emitRoster(r); }
      else { p.pen = PEN; game.toPlayer(p, 'me', { early: true, pen: PEN }); game.emit(r, 'early', { id: p.id, out: false }); }
      return;
    }
    if (g.sub !== 'seat') return;
    const i = Number.isInteger(d.i) && d.i >= 0 && d.i < g.chairs ? d.i : -1;
    const ts = Math.max(g.stopT, game.clampTs(d.ts, now)) + (p.pen || 0);
    if (g.reqs.some(q => q.id === p.id)) return;
    g.reqs.push({ id: p.id, i, ts, at: now });
  }
  function seatReqs(r, now) {
    const g = r.g;
    const ready = g.reqs.filter(q => q.at + BUF <= now && q.ts <= now);
    if (!ready.length) return;
    g.reqs = g.reqs.filter(q => !ready.includes(q));
    ready.sort((a, b) => a.ts - b.ts);
    for (const q of ready) {
      const p = r.players.get(q.id); if (!p || p.state !== 'in' || p.seat >= 0) continue;
      let i = q.i;
      if (i < 0 || g.seats[i]) { // 고른 의자가 이미 찼으면 실패 (다른 의자를 눌러야 함). i=-1 은 아무 빈 의자
        if (q.i >= 0) { game.toPlayer(p, 'me', { taken: q.i, by: (r.players.get(g.seats[q.i]) || {}).name || '' }); continue; }
        i = g.seats.findIndex(s => !s); if (i < 0) continue;
      }
      g.seats[i] = p.id; p.seat = i; p.react = q.ts - g.stopT;
      p.best = p.best == null ? p.react : Math.min(p.best, p.react); p.reacts.push(p.react);
      game.emit(r, 'seat', { i, id: p.id, ms: p.react });
      game.toPlayer(p, 'me', { seat: i, ms: p.react });
    }
  }

  const game = makeGame(ctx, {
    kind: 'ch', name: 'PART 7 의자 뺏기', readyMs: 4000, recKey: () => 'ch',
    cfg(c) { return { cut: c.cut === 'one' ? 'one' : 'auto', early: c.early === 'out' ? 'out' : 'slow', fake: c.fake === false || c.fake === 'off' || c.fake === 0 ? false : true }; },
    label: (res) => `${res.rounds}판 · ${res.cfg.early === 'out' ? '먼저 누르면 탈락' : '먼저 누르면 1초 늦게'}`,
    initPlayer(r, p, late) {
      Object.assign(p, { state: late && r.phase !== 'lobby' ? 'out' : 'in', seat: -1, pen: 0, early: false, earlies: 0, react: 0, best: null, reacts: [], survived: 0, outRound: 0, why: '', late: false });
      if (p.state === 'out') p.late = true;
    },
    pub: (p) => ({ state: p.state, seat: p.seat, early: !!p.early, survived: p.survived, outRound: p.outRound, late: !!p.late }),
    phaseExtra(r) {
      const g = r.g;
      return { round: g.round || 0, sub: g.sub || '', chairs: g.chairs || 0, startN: g.startN || 0, seats: g.seats || [], seatEnd: g.seatEnd || 0, stopT: g.stopT || 0, nextAt: g.nextAt || 0, outs: g.outs || [], aliveN: ins(r).length };
    },
    start(r) { Object.assign(r.g, { round: 0, sub: '', outs: [], reqs: [], seats: [], startTotal: r.players.size }); },
    play(r, now) { startRound(r, now); },
    tick(r, now) {
      const g = r.g;
      if (r.phase === 'break') { if (now >= g.nextAt) { if (over(r)) game.finish(r, 'done'); else startRound(r, now); } return; }
      if (r.phase !== 'play') return;
      if (g.sub === 'music') {
        if (g.fakes.length && now >= g.fakes[0]) { g.fakes.shift(); g.sub = 'fake'; g.fakeEnd = now + FAKE_MS; game.emitPhase(r); }
        else if (now >= g.stopAt) openSeats(r, now);
        // 봇이 가끔 가짜 멈춤에 속음
      } else if (g.sub === 'fake') {
        for (const p of ins(r)) if (p.bot && p.botEarly && !p.early && Math.random() < 0.08) press(r, p, {}, now);
        if (now >= g.fakeEnd) { g.sub = 'music'; game.emitPhase(r); }
      } else if (g.sub === 'seat') {
        for (const p of ins(r)) if (p.bot && p.botAt && now >= p.botAt && p.seat < 0) {
          const free = g.seats.map((s, i) => s ? -1 : i).filter(i => i >= 0);
          if (free.length) press(r, p, { i: free[Math.floor(Math.random() * free.length)], ts: now - Math.round(rand(0, 40)) - (p.pen || 0) }, now);
          p.botAt = now + rand(350, 650); // 놓치면 다른 의자로
        }
        seatReqs(r, now);
        if (!g.seats.includes(null) || now >= g.seatEnd || !ins(r).some(p => p.seat < 0)) { seatReqs(r, now + BUF); endRound(r, now); }
        else if (!ins(r).length) endRound(r, now);
      }
    },
    act: { sit(r, p, d, now) { press(r, p, d || {}, now); } },
    rank(r) {
      const g = r.g;
      const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
      const ranking = [...r.players.values()].sort((a, b) => ((b.state === 'in') - (a.state === 'in')) || (b.outRound - a.outRound) || (b.survived - a.survived) || ((a.best == null ? 9e9 : a.best) - (b.best == null ? 9e9 : b.best)))
        .map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, alive: p.state === 'in', survived: p.survived, outRound: p.outRound, why: p.why, best: p.best, avg: avg(p.reacts), earlies: p.earlies, late: !!p.late }));
      return { rounds: g.round || 0, ranking };
    },
    rec(res) {
      const rk = res.ranking.filter(e => !e.bot && e.best != null); if (!rk.length) return null;
      const b = rk.reduce((a, e) => (e.best < a.best ? e : a));
      return { key: 'ch', label: 'PART 7 의자 뺏기 · 가장 빨리 앉기', v: b.best, text: (b.best / 1000).toFixed(2) + '초', low: true, e: { id: b.id, name: b.name, color: b.color } };
    },
  });
  return game;
};
