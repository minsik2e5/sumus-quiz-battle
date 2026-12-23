// PART 8 — 반응속도 결투 (서버)
// 반 전체가 동시에: "기다려…" → ⚡ 신호! 가 뜨면 가장 빨리 탭. 신호 전에 누르면 부정 출발(탈락).
// 판마다 늦은 사람(약 30%)과 부정 출발·안 누른 사람이 빠지고, 2명이 남으면 큰 화면 1:1 결승(3판 2선승).
// 2판부터 가짜 신호(🐟)가 섞임 — 눌렀다간 부정 출발
// 반응 시간은 폰이 "신호를 받은 순간 ~ 탭한 순간"을 직접 재서 보냄 → 와이파이가 느린 폰도 공정
const makeGame = require('./minigame');

module.exports = function createRX(ctx) {
  const { rand } = ctx;
  const GO_MS = 2500;       // 신호 뒤 이 시간 안에 탭
  const LATE = 450;         // 늦게 도착하는 탭 기다림
  const FAKE_MS = 900;
  const BREAK_MS = 4200, FINAL_BREAK = 3600;
  const MIN_MS = 80;        // 이보다 빠르면 미리 누른 것으로 봄
  const CUT = 0.3;

  const ins = (r) => [...r.players.values()].filter(p => p.state === 'in');
  const field = (r) => r.g.final ? r.g.duel.ids.map(id => r.players.get(id)).filter(Boolean) : ins(r);

  function sig(r, s) { const g = r.g; g.sigN++; g.sub = s; game.emit(r, 'sig', { n: g.sigN, s, round: g.round }); }

  function startRound(r, now) {
    const g = r.g;
    g.round++; g.results = []; g.outs = []; g.taps = new Map(); g.winner = null;
    if (g.final) g.duel.n++;
    const wait = rand(1800, 4300);
    g.goPlan = now + wait; g.fakePlan = 0;
    if (r.cfg.fake && (g.round >= 2 || g.final) && Math.random() < 0.6 && wait > 2600) g.fakePlan = now + rand(1100, wait - 1300);
    g.fakeEnd = 0; g.goAt = 0; g.goEnd = 0;
    for (const p of field(r)) { p.botAt = 0; if (p.bot) p.botEarly = Math.random() < 0.025 ? now + rand(500, wait - 100) : 0; }
    r.phase = 'play';
    sig(r, 'wait');
    game.emitPhase(r); game.emitRoster(r);
  }

  function tap(r, p, d, now) {
    const g = r.g;
    if (r.phase !== 'play' || !field(r).includes(p) || g.taps.has(p.id)) return;
    let early = !!d.early || g.sub === 'wait' || g.sub === 'fake';
    if (!early && d.n !== g.sigN) early = true;                  // 폰이 아직 이번 신호를 못 받은 채 누름
    let ms = Math.round(Number(d.ms));
    if (!early && (!isFinite(ms) || ms < MIN_MS)) early = true;
    if (!early && ms > GO_MS) return;
    g.taps.set(p.id, early ? { early: true, fake: g.sub === 'fake' } : { ms });
    game.emit(r, 'tap', { id: p.id, early, ms: early ? null : ms, fake: g.sub === 'fake' });
    if (early) game.toPlayer(p, 'me', { early: true, fake: g.sub === 'fake', final: !!g.final });
    else game.toPlayer(p, 'me', { ms });
    if (!early) { p.reacts.push(ms); p.best = p.best == null ? ms : Math.min(p.best, ms); }
    else p.falses++;
    if (early && g.sub !== 'go' && !g.final && field(r).every(x => g.taps.has(x.id) && g.taps.get(x.id).early)) { g.goPlan = now; } // 모두 부정 출발 → 바로 정리
  }

  function resolve(r, now) {
    const g = r.g, f = field(r);
    const res = f.map(p => { const t = g.taps.get(p.id) || {}; return { id: p.id, ms: t.ms == null ? null : t.ms, early: !!t.early, fake: !!t.fake }; });
    res.sort((a, b) => (a.early - b.early) || ((a.ms == null) - (b.ms == null)) || ((a.ms || 0) - (b.ms || 0)));
    g.results = res;
    if (g.final) {
      const [x, y] = g.duel.ids.map(id => res.find(e => e.id === id));
      const ok = (e) => e && !e.early && e.ms != null;
      let w = null;
      if (ok(x) && ok(y)) w = x.ms <= y.ms ? x.id : y.id;
      else if (ok(x)) w = x.id; else if (ok(y)) w = y.id;
      else if (x && y && x.early !== y.early) w = x.early ? y.id : x.id;
      g.winner = w;
      if (w) g.duel.wins[w] = (g.duel.wins[w] || 0) + 1;
      for (const e of res) { const p = r.players.get(e.id); if (p && e.ms != null) p.score += 1; }
    } else {
      const fine = res.filter(e => !e.early && e.ms != null);
      let keep;
      if (!fine.length) keep = f.map(p => p.id);                 // 아무도 통과 못 하면 이번 판은 없던 걸로
      else if (g.startTotal === 1) keep = fine.map(e => e.id);
      else keep = fine.slice(0, Math.max(Math.min(2, fine.length), Math.ceil(fine.length * (1 - CUT)))).map(e => e.id);
      if (!fine.length) g.redo = true; else g.redo = false;
      for (const p of f) {
        const e = res.find(x => x.id === p.id);
        if (keep.includes(p.id)) { p.survived++; continue; }
        p.state = 'out'; p.outRound = g.round; p.why = e.early ? (e.fake ? 'fake' : 'early') : e.ms == null ? 'miss' : 'slow';
        g.outs.push({ id: p.id, why: p.why, ms: e.ms });
        game.toPlayer(p, 'me', { out: true, why: p.why });
      }
      res.forEach((e, i) => { const p = r.players.get(e.id); if (p && e.ms != null && keep.includes(e.id)) p.score += Math.max(1, 10 - i); });
    }
    r.phase = 'break'; g.sub = 'res'; g.nextAt = now + (g.final ? FINAL_BREAK : BREAK_MS);
    game.emit(r, 'round', { round: g.round, final: !!g.final, results: res, outs: g.outs, winner: g.winner, wins: g.final ? g.duel.wins : null, redo: !!g.redo });
    game.emitPhase(r); game.emitRoster(r);
  }

  function afterBreak(r, now) {
    const g = r.g;
    if (g.final) {
      const [a, b] = g.duel.ids;
      if ((g.duel.wins[a] || 0) >= 2 || (g.duel.wins[b] || 0) >= 2 || g.duel.n >= 7 || field(r).length < 2) return game.finish(r, 'done');
      return startRound(r, now);
    }
    const n = ins(r).length;
    if (g.startTotal === 1) { if (g.round >= 3) return game.finish(r, 'done'); return startRound(r, now); }
    if (n <= 1) return game.finish(r, 'done');
    if (n === 2) { // 결승
      const ids = ins(r).sort((x, y) => (x.best || 9e9) - (y.best || 9e9)).map(p => p.id);
      g.final = true; g.duel = { ids, wins: {}, n: 0 };
      game.emit(r, 'final', { ids });
    }
    startRound(r, now);
  }

  const game = makeGame(ctx, {
    kind: 'rx', name: 'PART 8 반응속도 결투', readyMs: 4000, recKey: () => 'rx',
    cfg(c) { return { fake: c.fake === false || c.fake === 'off' || c.fake === 0 ? false : true }; },
    label: (res) => res.final ? `결승 ${res.finalNames.join(' vs ')}` : `${res.rounds}판`,
    initPlayer(r, p, late) {
      Object.assign(p, { state: late && r.phase !== 'lobby' ? 'out' : 'in', best: null, reacts: [], falses: 0, survived: 0, outRound: 0, why: '', score: 0, late: false });
      if (p.state === 'out') p.late = true;
    },
    pub: (p) => ({ state: p.state, best: p.best, survived: p.survived, outRound: p.outRound, late: !!p.late }),
    phaseExtra(r) {
      const g = r.g;
      return { round: g.round || 0, sub: g.sub || '', sigN: g.sigN || 0, final: !!g.final, duel: g.duel || null, results: g.results || [], outs: g.outs || [], winner: g.winner || null, nextAt: g.nextAt || 0, aliveN: ins(r).length, redo: !!g.redo };
    },
    start(r) { Object.assign(r.g, { round: 0, sub: '', sigN: 0, final: false, duel: null, results: [], outs: [], taps: new Map(), startTotal: r.players.size }); },
    play(r, now) {
      const g = r.g;
      if (ins(r).length === 2) { g.final = true; g.duel = { ids: ins(r).map(p => p.id), wins: {}, n: 0 }; }
      startRound(r, now);
    },
    tick(r, now) {
      const g = r.g;
      if (r.phase === 'break') { if (now >= g.nextAt) afterBreak(r, now); return; }
      if (r.phase !== 'play') return;
      const f = field(r);
      if (g.sub === 'wait' || g.sub === 'fake') {
        for (const p of f) if (p.bot && p.botEarly && now >= p.botEarly) { p.botEarly = 0; tap(r, p, { early: true }, now); }
        if (g.sub === 'fake' && now >= g.fakeEnd) { sig(r, 'wait'); game.emitPhase(r); }
        else if (g.sub === 'wait' && g.fakePlan && now >= g.fakePlan) {
          g.fakePlan = 0; g.fakeEnd = now + FAKE_MS; sig(r, 'fake'); game.emitPhase(r);
          for (const p of f) if (p.bot && Math.random() < 0.06) p.botEarly = now + rand(200, 600);
        } else if (g.sub === 'wait' && now >= g.goPlan) {
          g.goAt = now; g.goEnd = now + GO_MS + LATE; sig(r, 'go'); game.emitPhase(r);
          for (const p of f) if (p.bot && !g.taps.has(p.id)) { const ms = Math.round(Math.max(150, rand(170, 300) + (1 - p.skill) * 380 + (Math.random() - 0.5) * 90)); p.botAt = now + ms; p.botMs = ms; }
        }
        return;
      }
      if (g.sub === 'go') {
        for (const p of f) if (p.bot && p.botAt && now >= p.botAt) { p.botAt = 0; tap(r, p, { n: g.sigN, ms: p.botMs }, now); }
        if (now >= g.goEnd || f.every(p => g.taps.has(p.id))) resolve(r, now);
      }
      if (g.sub === 'wait' && !f.length) game.finish(r, 'done');
    },
    act: { tap(r, p, d, now) { tap(r, p, d || {}, now); } },
    host: {},
    rank(r) {
      const g = r.g;
      const fin = g.final && g.duel ? g.duel.ids : [];
      const w = g.duel ? fin.slice().sort((a, b) => (g.duel.wins[b] || 0) - (g.duel.wins[a] || 0)) : [];
      const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
      const ranking = [...r.players.values()].sort((a, b) => {
        const fa = w.indexOf(a.id), fb = w.indexOf(b.id);
        if (fa >= 0 || fb >= 0) return (fa < 0 ? 9 : fa) - (fb < 0 ? 9 : fb);
        return ((b.state === 'in') - (a.state === 'in')) || (b.outRound - a.outRound) || ((a.best == null ? 9e9 : a.best) - (b.best == null ? 9e9 : b.best));
      }).map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, best: p.best, avg: avg(p.reacts), falses: p.falses, survived: p.survived, outRound: p.outRound, why: p.why, late: !!p.late,
        finalist: fin.includes(p.id), duelWins: g.duel ? (g.duel.wins[p.id] || 0) : 0 }));
      return { rounds: g.round || 0, final: !!g.final, finalNames: fin.map(id => (r.players.get(id) || {}).name || '?'), ranking };
    },
    rec(res) {
      const rk = res.ranking.filter(e => !e.bot && e.best != null); if (!rk.length) return null;
      const b = rk.reduce((a, e) => (e.best < a.best ? e : a));
      return { key: 'rx', label: 'PART 8 반응속도 · 가장 빠른 반응', v: b.best, text: b.best + 'ms', low: true, e: { id: b.id, name: b.name, color: b.color } };
    },
  });
  return game;
};
