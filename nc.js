// PART 6 — 눈치게임 (서버)
// 한 판: 1부터 차례로 숫자를 외친다(폰 버튼). 같은 숫자를 거의 동시에(판정 시간 win ms 안) 누른 사람은 모두 탈락(💥),
// 끝까지 안 누른 마지막 한 사람도 탈락. 제한 시간이 끝날 때까지 안 누른 사람도 탈락. 판을 거듭해 줄여 나감.
// 모드 out: 한 번 걸리면 탈락 / life: 하트 3개 (최대 8판)
// 동시 판정은 폰이 보낸 "누른 순간의 서버 시각 추정값(ts)"으로 — 와이파이가 느린 폰도 공정하게
const makeGame = require('./minigame');

module.exports = function createNC(ctx) {
  const { rand } = ctx;
  const DELAY = 280;        // 늦게 도착하는 누르기를 기다린 뒤 판정(ms)
  const BREAK_MS = 5200;
  const LIFE_ROUNDS = 8;

  const ins = (r) => [...r.players.values()].filter(p => p.state === 'in');
  const waiting = (r) => ins(r).filter(p => !p.claimed && !p.pending);

  function hit(r, p, why) {
    const g = r.g;
    p.claimed = -1; p.pending = false;
    if (r.cfg.mode === 'life') { p.hearts--; if (p.hearts <= 0) { p.state = 'out'; p.outRound = g.round; } }
    else { p.hearts = 0; p.state = 'out'; p.outRound = g.round; }
    if (why === 'crash') p.crashes++;
    g.outs.push({ id: p.id, why, out: p.state === 'out' });
  }

  function startRound(r, now) {
    const g = r.g;
    g.round++; g.count = 0; g.groups = []; g.claims = []; g.outs = []; g.lastT = 0; g.nextAt = 0;
    g.roundEnd = now + r.cfg.time * 1000; g.startN = ins(r).length;
    for (const p of r.players.values()) {
      p.claimed = 0; p.pending = false;
      if (p.bot && p.state === 'in') p.botAt = Math.random() < 0.06 ? 0 : now + rand(400, r.cfg.time * 1000 * 0.92) * (0.6 + Math.random() * 0.5);
    }
    r.phase = 'play';
    game.emitPhase(r); game.emitRoster(r);
  }
  function endRound(r, now) {
    const g = r.g;
    for (const p of ins(r)) if (p.claimed > 0) { p.survived++; p.score += 50; }
    r.phase = 'break'; g.nextAt = now + BREAK_MS;
    game.emit(r, 'round', { round: g.round, claims: g.claims, outs: g.outs });
    game.emitPhase(r); game.emitRoster(r);
  }
  function over(r) {
    const n = ins(r).length;
    if (n === 0) return true;
    if (r.g.startTotal >= 2 && n <= 1) return true;
    if (r.cfg.mode === 'life' && r.g.round >= LIFE_ROUNDS) return true;
    return false;
  }

  function press(r, p, ts, now) {
    const g = r.g;
    if (r.phase !== 'play' || p.state !== 'in' || p.claimed || p.pending || now > g.roundEnd + 200) return;
    if (ts <= g.lastT) ts = g.lastT + 1;            // 이미 판정한 숫자보다 앞선 시각은 인정하지 않음
    p.pending = true;
    let grp = g.groups.find(x => ts >= x.t0 - r.cfg.win && ts <= x.t0 + r.cfg.win);
    if (grp) { grp.ids.push(p.id); grp.t0 = Math.min(grp.t0, ts); }
    else { grp = { t0: ts, ids: [p.id] }; g.groups.push(grp); g.groups.sort((a, b) => a.t0 - b.t0); }
    game.emit(r, 'press', { id: p.id });             // 화면 연출: 손 들기 (숫자는 판정 후)
    game.emitRoster(r);                              // '아직 안 누른 사람' 수
  }
  function resolve(r, grp) {
    const g = r.g, n = ++g.count;
    g.lastT = grp.t0 + r.cfg.win;
    const ps = grp.ids.map(id => r.players.get(id)).filter(Boolean);
    for (const p of ps) p.wait = Math.max(p.wait || 0, n);   // 누른 가장 큰 숫자 (부딪쳤어도. 특별상 기록)
    let c;
    if (ps.length === 1) {
      const p = ps[0]; p.claimed = n; p.pending = false; p.score += 100 + n * 10; p.best = Math.max(p.best, n);
      c = { n, ids: [p.id], ok: true };
    } else {
      for (const p of ps) hit(r, p, 'crash');
      c = { n, ids: ps.map(p => p.id), crash: true };
    }
    g.claims.push(c);
    game.emit(r, 'claim', c);
    for (const p of ps) game.toPlayer(p, 'me', { n, ok: !!c.ok, crash: !!c.crash, with: c.crash ? ps.filter(x => x !== p).map(x => x.name) : [], hearts: p.hearts, out: p.state === 'out' });
    game.emitRoster(r);
  }

  const game = makeGame(ctx, {
    kind: 'nc', rosterMs: 400, name: 'PART 6 눈치게임', readyMs: 4000, recKey: (r) => 'nc:' + r.cfg.mode,
    cfg(c) { return { mode: c.mode === 'life' ? 'life' : 'out', win: [300, 450, 600].includes(+c.win) ? +c.win : 450, time: [10, 15, 20].includes(+c.time) ? +c.time : 15 }; },
    label: (res) => (res.cfg.mode === 'life' ? '하트 3개' : '탈락전') + ' · ' + res.rounds + '판',
    initPlayer(r, p, late) {
      Object.assign(p, { state: late && r.phase !== 'lobby' ? 'out' : 'in', hearts: r.cfg.mode === 'life' ? 3 : 1, claimed: 0, pending: false, score: 0, survived: 0, outRound: 0, crashes: 0, best: 0, wait: 0 });
      if (p.state === 'out') { p.hearts = 0; p.late = true; } else p.late = false;
    },
    pub: (p) => ({ state: p.state, hearts: p.hearts, claimed: p.claimed, pending: !!p.pending, score: p.score, survived: p.survived, outRound: p.outRound, late: !!p.late }),
    phaseExtra(r) {
      const g = r.g;
      return { round: g.round || 0, count: g.count || 0, roundEnd: g.roundEnd || 0, nextAt: g.nextAt || 0, claims: g.claims || [], outs: g.outs || [], aliveN: ins(r).length, maxRounds: r.cfg.mode === 'life' ? LIFE_ROUNDS : 0 };
    },
    start(r) { Object.assign(r.g, { round: 0, count: 0, groups: [], claims: [], outs: [], startTotal: r.players.size }); },
    play(r, now) { startRound(r, now); },
    tick(r, now) {
      const g = r.g;
      if (r.phase === 'break') { if (now >= g.nextAt) { if (over(r)) game.finish(r, 'done'); else startRound(r, now); } return; }
      if (r.phase !== 'play') return;
      for (const p of r.players.values()) if (p.bot && p.state === 'in' && p.botAt && now >= p.botAt) { p.botAt = 0; press(r, p, now - Math.round(rand(0, 60)), now); }
      // 판정 (도착 지연을 기다린 뒤, 먼저 누른 묶음부터)
      while (g.groups.length && g.groups[0].t0 + r.cfg.win + DELAY <= now) resolve(r, g.groups.shift());
      if (g.groups.length) return;
      const w = waiting(r);
      if (g.startN >= 2 && w.length === 1 && ins(r).length >= 1) { // 마지막 한 사람 = 눈치 없음
        const p = w[0], n = ++g.count; hit(r, p, 'last');
        const c = { n, ids: [p.id], last: true }; g.claims.push(c); game.emit(r, 'claim', c);
        game.toPlayer(p, 'me', { n, last: true, hearts: p.hearts, out: p.state === 'out' });
        return endRound(r, now);
      }
      if (!w.length) return endRound(r, now);
      if (now >= g.roundEnd) {
        const c = { n: g.count + 1, ids: w.map(p => p.id), time: true };
        for (const p of w) { hit(r, p, 'time'); game.toPlayer(p, 'me', { time: true, hearts: p.hearts, out: p.state === 'out' }); }
        g.claims.push(c); game.emit(r, 'claim', c);
        return endRound(r, now);
      }
    },
    act: { press(r, p, d, now) { press(r, p, game.clampTs(d.ts, now), now); } },
    rank(r, why) {
      const g = r.g, life = r.cfg.mode === 'life';
      const ranking = [...r.players.values()].sort((a, b) => ((b.state === 'in') - (a.state === 'in')) || (life ? b.hearts - a.hearts : 0) || (b.outRound - a.outRound) || b.score - a.score)
        .map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, alive: p.state === 'in', hearts: p.hearts, score: p.score, survived: p.survived, outRound: p.outRound, crashes: p.crashes, best: p.best, wait: p.wait || 0, late: !!p.late }));
      return { rounds: g.round || 0, ranking };
    },
    rec(res) {
      const rk = res.ranking.filter(e => !e.bot); if (!rk.length) return null;
      const b = rk.reduce((a, e) => (e.score > a.score ? e : a));
      return b.score > 0 && { key: 'nc:' + res.cfg.mode, label: `PART 6 눈치게임 · 최고 점수 (${res.cfg.mode === 'life' ? '하트 3개' : '탈락전'})`, v: b.score, text: b.score.toLocaleString() + '점', low: false, e: { id: b.id, name: b.name, color: b.color } };
    },
  });
  return game;
};
