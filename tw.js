// PART 5 — 줄다리기 (서버)
// 빨강(0, 왼쪽) vs 파랑(1, 오른쪽). 3판 2선승. 줄 가운데 표시(x)가 -1 에 닿으면 빨강, +1 이면 파랑이 그 판 승리.
// 팀 힘 = 팀원이 낸 힘의 합 ÷ 팀 인원 → 인원이 달라도 공정 (평균 힘으로 겨룸)
// 모드 beat(영차): 박자에 맞춰 탭 — PERFECT 1.0 / GOOD 0.6 / MISS -0.35(막 누르면 손해), 한 박자에 한 번만
// 모드 quiz(영어): 수업 방 퀴즈 문제를 각자 폰에 — 맞히면 크게 당김, 틀리면 1.5초 쉼
const makeGame = require('./minigame');

const SAMPLE_Q = [
  { text: 'apple', options: ['사과', '바나나', '포도', '수박'], answer: 0 },
  { text: 'library', options: ['도서관', '병원', '시장', '공원'], answer: 0 },
  { text: '고양이', options: ['dog', 'cat', 'cow', 'pig'], answer: 1 },
  { text: 'I ___ a student.', options: ['is', 'are', 'am', 'be'], answer: 2 },
  { text: 'beautiful', options: ['못생긴', '아름다운', '시끄러운', '배고픈'], answer: 1 },
  { text: 'yesterday', options: ['내일', '오늘', '어제', '모레'], answer: 2 },
  { text: '빠른', options: ['slow', 'fast', 'tall', 'short'], answer: 1 },
  { text: 'She ___ to school every day.', options: ['go', 'goes', 'going', 'gone'], answer: 1 },
  { text: 'kitchen', options: ['부엌', '침실', '욕실', '거실'], answer: 0 },
  { text: '행복한', options: ['sad', 'angry', 'happy', 'tired'], answer: 2 },
  { text: 'winter', options: ['봄', '여름', '가을', '겨울'], answer: 3 },
  { text: 'There ___ two cats.', options: ['is', 'are', 'am', 'be'], answer: 1 },
];

module.exports = function createTW(ctx) {
  const { rand } = ctx;
  const DT = 0.025;
  const PULL = 0.5;             // 힘 → 줄 속도 (깃발이 한쪽으로 쏠릴수록 조금씩 더 빨라짐)
  const DAMP = 0.92;            // 틱마다 속도 감쇠
  const BEAT_MS = [700, 640, 580]; // 판마다 조금씩 빨라짐
  const PERFECT = 90, GOOD = 180;
  const Q_POWER = 3.4, Q_LOCK = 1500;
  const BREAK_MS = 6000;
  const opp = (t) => 1 - t;

  function questionsFor(r) {
    const quiz = ctx.KINDS && ctx.KINDS.quiz && ctx.KINDS.quiz.rooms.get(r.pin);
    const qs = ((quiz && quiz.questions) || []).filter(q => q.options && q.options.length >= 2 && q.options.every(o => o.text) && (q.text || '').trim())
      .map(q => ({ text: q.text, options: q.options.map(o => o.text), answer: q.answer }));
    return qs.length >= 3 ? qs : SAMPLE_Q;
  }
  const members = (r, t) => [...r.players.values()].filter(p => p.team === t);
  const activeN = (r, t) => Math.max(1, members(r, t).filter(p => p.connected || p.bot).length);
  function teamN(r) { return [members(r, 0).length, members(r, 1).length]; }
  function smallerTeam(r) { const [a, b] = teamN(r); return a < b ? 0 : b < a ? 1 : (Math.random() < 0.5 ? 0 : 1); }
  function shuffleTeams(r) {
    const ps = [...r.players.values()];
    for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; }
    const first = Math.random() < 0.5 ? 0 : 1;
    ps.forEach((p, i) => { p.team = i % 2 === 0 ? first : opp(first); });
  }
  function rebalance(r) { // 인원 차이가 2명 이상이면 맞춤
    let [a, b] = teamN(r);
    while (Math.abs(a - b) > 1) {
      const big = a > b ? 0 : 1, mv = members(r, big).sort((x, y) => (x.bot ? 0 : 1) - (y.bot ? 0 : 1))[0];
      mv.team = opp(big); [a, b] = teamN(r);
    }
  }

  function nextQuestion(r, p) {
    const g = r.g, qs = g.qs || (g.qs = questionsFor(r));
    if (!p.qOrder || p.qi >= p.qOrder.length) { p.qOrder = qs.map((_, i) => i).sort(() => Math.random() - 0.5); p.qi = 0; }
    const i = p.qOrder[p.qi++], q = qs[i];
    p.q = { n: (p.qn = (p.qn || 0) + 1), i, at: Date.now() };
    game.toPlayer(p, 'q', { n: p.q.n, text: q.text, options: q.options });
  }

  function pull(r, p, power) {
    const g = r.g;
    g.imp[p.team] += power / activeN(r, p.team);
    if (power > 0) { p.power += power; g.rp[p.team] += power / activeN(r, p.team); }
  }

  function startRound(r, now) {
    const g = r.g;
    g.round = (g.round || 0) + 1; g.x = 0; g.vel = 0; g.imp = [0, 0]; g.rp = [0, 0];
    g.roundEnd = now + r.cfg.time * 1000; g.beatMs = BEAT_MS[Math.min(2, g.round - 1)]; g.beatStart = now + 400; g.nextAt = 0;
    r.phase = 'play';
    for (const p of r.players.values()) { p.lastBeat = -1; p.combo = 0; p.lock = 0; p.bk = -1; p.bt = 0; }
    if (r.cfg.mode === 'quiz') for (const p of r.players.values()) { p.botAt = now + rand(1500, 4000); nextQuestion(r, p); }
    game.emitPhase(r);
  }
  function endRound(r, now, winner, how) {
    const g = r.g;
    g.wins[winner]++;
    g.last = { round: g.round, winner, how, x: Math.round(g.x * 1000) / 1000 };
    g.history.push(g.last);
    r.phase = 'break'; g.nextAt = now + BREAK_MS; g.vel = 0;
    game.emit(r, 'round', g.last);
    game.emitPhase(r); game.emitRoster(r);
  }

  function beatOf(r, ts) { const g = r.g; return Math.round((ts - g.beatStart) / g.beatMs); }

  const game = makeGame(ctx, {
    kind: 'tw', name: 'PART 5 줄다리기', readyMs: 4500, recKey: (r) => 'tw:' + r.cfg.mode,
    cfg(c) { return { mode: c.mode === 'quiz' ? 'quiz' : 'beat', time: [40, 50, 60].includes(+c.time) ? +c.time : 50 }; },
    label: (res) => (res.cfg.mode === 'quiz' ? '영어 모드' : '영차 모드') + (res.winner != null ? ' · ' + (res.winner === 0 ? '빨강' : '파랑') + ' 승' : ''),
    initPlayer(r, p, late) {
      if (p.team !== 0 && p.team !== 1) p.team = smallerTeam(r);
      Object.assign(p, { power: 0, perfect: 0, good: 0, miss: 0, correct: 0, wrong: 0, combo: 0, best: 0, lastBeat: -1, lock: 0, q: null, qOrder: null, qi: 0 });
      if (late && r.phase === 'play' && r.cfg.mode === 'quiz') setTimeout(() => { if (r.phase === 'play' && r.players.has(p.id)) nextQuestion(r, p); }, 50);
    },
    onReset(r) { },
    pub: (p) => ({ team: p.team, power: Math.round(p.power * 10) / 10, perfect: p.perfect, correct: p.correct, combo: p.combo }),
    phaseExtra(r) {
      const g = r.g;
      return { round: g.round || 0, wins: g.wins || [0, 0], roundEnd: g.roundEnd || 0, beatStart: g.beatStart || 0, beatMs: g.beatMs || BEAT_MS[0], nextAt: g.nextAt || 0,
        last: g.last || null, teamN: teamN(r), x: g.x || 0, history: g.history || [] };
    },
    start(r, now) {
      rebalance(r);
      Object.assign(r.g, { round: 0, wins: [0, 0], x: 0, vel: 0, imp: [0, 0], rp: [0, 0], history: [], qs: questionsFor(r) });
    },
    play(r, now) { r.phase = 'play'; startRound(r, now); },
    tick(r, now, tickN) {
      const g = r.g;
      if (r.phase === 'break' && now >= g.nextAt) {
        if (g.wins[0] >= 2 || g.wins[1] >= 2) return game.finish(r, 'done');
        startRound(r, now); return;
      }
      if (r.phase !== 'play') return;
      // 봇
      for (const p of r.players.values()) {
        if (!p.bot) continue;
        if (r.cfg.mode === 'beat') {
          const k = Math.floor((now - g.beatStart) / g.beatMs) + 1; // 다가오는 박자
          if (p.bk < k && !p.bt) {
            p.bk = k;
            if (Math.random() < 0.8 + p.skill * 0.18) {
              p.bt = g.beatStart + k * g.beatMs + (Math.random() + Math.random() + Math.random() - 1.5) * (300 - p.skill * 260);
              if (Math.random() < 0.03) p.bt += g.beatMs * 0.5; // 가끔 엇박
            }
          }
          if (p.bt && now >= p.bt) { tap(r, p, Math.round(p.bt)); p.bt = 0; }
        } else if (now >= (p.botAt || 0) && now >= p.lock) {
          p.botAt = now + rand(1800, 4800) - p.skill * 1200;
          answer(r, p, { n: p.q && p.q.n, c: Math.random() < 0.45 + p.skill * 0.5 ? g.qs[p.q ? p.q.i : 0].answer : -1 });
        }
      }
      // 줄 움직임
      g.vel = g.vel * DAMP + (g.imp[1] - g.imp[0]) * PULL * (1 + Math.abs(g.x) * 0.8); g.imp = [0, 0];
      g.x += g.vel * DT;
      if (g.x <= -1) { g.x = -1; return endRound(r, now, 0, 'pull'); }
      if (g.x >= 1) { g.x = 1; return endRound(r, now, 1, 'pull'); }
      if (now >= g.roundEnd) {
        let w = Math.abs(g.x) >= 0.02 ? (g.x < 0 ? 0 : 1) : g.rp[0] !== g.rp[1] ? (g.rp[0] > g.rp[1] ? 0 : 1) : (Math.random() < 0.5 ? 0 : 1);
        return endRound(r, now, w, 'time');
      }
      if (tickN % 2 === 0) {
        game.emit(r, 's', [Math.round(g.x * 1000), Math.round(g.vel * 1000), now]);
        if (g.pq && g.pq.length) { game.emit(r, 'p', g.pq); g.pq = []; }
      }
    },
    act: {
      tap(r, p, d, now) { if (r.phase === 'play' && r.cfg.mode === 'beat') tap(r, p, game.clampTs(d.ts, now)); },
      ans(r, p, d) { if (r.phase === 'play' && r.cfg.mode === 'quiz') answer(r, p, d); },
    },
    sendPlayer(r, p) { // 다시 들어온 폰에 지금 문제
      if (r.phase === 'play' && r.cfg.mode === 'quiz') {
        if (!p.q) nextQuestion(r, p);
        else { const q = r.g.qs[p.q.i]; game.toPlayer(p, 'q', { n: p.q.n, text: q.text, options: q.options, lock: Math.max(0, p.lock - Date.now()) }); }
      }
    },
    host: {
      shuffle(r, d, ack) { if (r.phase !== 'lobby') return ack({ ok: false }); shuffleTeams(r); game.emitRoster(r); game.emitPhase(r); ack({ ok: true }); },
      move(r, d, ack) { const p = r.players.get(d.id); if (!p || r.phase !== 'lobby') return ack({ ok: false }); p.team = opp(p.team); game.emitRoster(r); game.emitPhase(r); ack({ ok: true }); },
    },
    onJoin(r) { if (r.phase === 'lobby') game.emitPhase(r); },
    onLeave(r) { game.emitPhase(r); },
    rank(r, why) {
      const g = r.g, ws = g.wins || [0, 0];
      const winner = ws[0] === ws[1] ? (g.x < 0 ? 0 : g.x > 0 ? 1 : null) : (ws[0] > ws[1] ? 0 : 1);
      const ps = [...r.players.values()];
      const ranking = ps.sort((a, b) => ((b.team === winner) - (a.team === winner)) || b.power - a.power || b.perfect - a.perfect)
        .map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, team: p.team, win: p.team === winner, power: Math.round(p.power * 10) / 10,
          perfect: p.perfect, good: p.good, miss: p.miss, correct: p.correct, wrong: p.wrong, best: p.best }));
      return { winner, wins: ws, history: g.history || [], teamN: teamN(r), ranking };
    },
    rec(res) {
      const rk = res.ranking.filter(e => !e.bot);
      if (!rk.length) return null;
      if (res.cfg.mode === 'quiz') { const b = rk.reduce((a, e) => (e.correct > a.correct ? e : a)); return b.correct > 0 && { key: 'tw:quiz', label: 'PART 5 줄다리기 · 영어 모드 최다 정답', v: b.correct, text: b.correct + '개', low: false, e: { id: b.id, name: b.name, color: b.color } }; }
      const b = rk.reduce((a, e) => (e.perfect > a.perfect ? e : a));
      return b.perfect > 0 && { key: 'tw:beat', label: 'PART 5 줄다리기 · 영차 모드 최다 PERFECT', v: b.perfect, text: b.perfect + '번', low: false, e: { id: b.id, name: b.name, color: b.color } };
    },
  });

  function tap(r, p, ts) {
    const g = r.g, k = beatOf(r, ts);
    if (k < 0) return;
    const d = ts - (g.beatStart + k * g.beatMs);
    let res;
    if (p.lastBeat === k || Math.abs(d) > GOOD) { res = 0; p.miss++; p.combo = 0; pull(r, p, -0.35); }
    else {
      res = Math.abs(d) <= PERFECT ? 2 : 1; p.lastBeat = k; p.combo++; p.best = Math.max(p.best, p.combo);
      if (res === 2) p.perfect++; else p.good++;
      pull(r, p, (res === 2 ? 1 : 0.6) * (1 + Math.min(p.combo, 10) * 0.04));
    }
    (g.pq || (g.pq = [])).push(p.id, res);
    game.toPlayer(p, 'r', { k: 'beat', res, d: Math.round(d), combo: p.combo, beat: k });
  }
  function answer(r, p, d) {
    const g = r.g, now = Date.now();
    if (!p.q || (d.n != null && d.n !== p.q.n) || now < p.lock) return;
    const q = g.qs[p.q.i], ok = Number(d.c) === q.answer;
    if (ok) { p.correct++; p.combo++; p.best = Math.max(p.best, p.combo); pull(r, p, Q_POWER * (1 + Math.min(p.combo, 5) * 0.06)); }
    else { p.wrong++; p.combo = 0; p.lock = now + Q_LOCK; }
    (g.pq || (g.pq = [])).push(p.id, ok ? 3 : 0);
    game.toPlayer(p, 'r', { k: 'ans', ok, answer: q.answer, combo: p.combo, lock: ok ? 0 : Q_LOCK });
    if (ok) nextQuestion(r, p);
    else setTimeout(() => { if (r.phase === 'play' && p.q && p.q.n === d.n) nextQuestion(r, p); }, Q_LOCK);
  }

  game.SAMPLE_Q = SAMPLE_Q;
  return game;
};
module.exports.SAMPLE_Q = SAMPLE_Q;
