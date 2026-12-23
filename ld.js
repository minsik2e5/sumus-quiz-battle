// PART 9 — 섬 땅따먹기 (서버)
// 섬 지도(세로 10×14 칸)를 팀 색으로 칠하기. 2~4팀, 팀마다 본진(절대 안 뺏김)에서 시작.
// 칠할 수 있는 칸 = 우리 땅과 붙은 칸(상하좌우). 빈 칸 1번, 우리 칸은 누르면 튼튼해짐(최대 3), 상대 칸은 튼튼함만큼 눌러야 뺏음.
// 한 사람마다 쿨타임 0.6초. 시간이 끝났을 때 땅이 가장 넓은 팀 승리.
const makeGame = require('./minigame');

const MAP = [ // # 땅 · . 바다 (세로 지도: 선생님 화면·폰 모두 같은 방향)
  '..####....',
  '.#######..',
  '.########.',
  '##########',
  '##########',
  '###..#####',
  '###..#####',
  '##########',
  '##########',
  '.#########',
  '.########.',
  '..#######.',
  '...#####..',
  '....##....',
];
const MW = 10, MH = MAP.length;
const LAND = MAP.join('').split('').map(c => c === '#' ? 1 : 0);
const nb = (i) => { const x = i % MW, y = (i / MW) | 0, o = []; if (x > 0) o.push(i - 1); if (x < MW - 1) o.push(i + 1); if (y > 0) o.push(i - MW); if (y < MH - 1) o.push(i + MW); return o.filter(j => LAND[j]); };
const dist = (a, b) => Math.hypot(a % MW - b % MW, ((a / MW) | 0) - ((b / MW) | 0));
const BASES = { // 서로 멀리 떨어진 땅 칸
  2: [4, 125],
  3: [3, 101, 108],
  4: [11, 28, 112, 118],
};
for (const k of Object.keys(BASES)) for (const b of BASES[k]) if (!LAND[b]) throw new Error('ld base on water ' + b);

module.exports = function createLD(ctx) {
  const { rand } = ctx;
  const CD = 600, CD_SLACK = 70;
  const MAX_HP = 3;

  const members = (r, t) => [...r.players.values()].filter(p => p.team === t);
  const teamN = (r) => Array.from({ length: r.cfg.teams }, (_, t) => members(r, t).length);
  function smallerTeam(r) { const n = teamN(r), m = Math.min(...n), c = n.map((v, i) => v === m ? i : -1).filter(i => i >= 0); return c[Math.floor(Math.random() * c.length)]; }
  function shuffleTeams(r) {
    const ps = [...r.players.values()];
    for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; }
    const off = Math.floor(Math.random() * r.cfg.teams);
    ps.forEach((p, i) => { p.team = (i + off) % r.cfg.teams; });
  }
  function rebalance(r) {
    for (const p of r.players.values()) if (!(p.team >= 0 && p.team < r.cfg.teams)) p.team = smallerTeam(r);
    for (let k = 0; k < 50; k++) {
      const n = teamN(r), hi = n.indexOf(Math.max(...n)), lo = n.indexOf(Math.min(...n));
      if (n[hi] - n[lo] <= 1) break;
      const mv = members(r, hi).sort((x, y) => (x.bot ? 0 : 1) - (y.bot ? 0 : 1))[0]; mv.team = lo;
    }
  }

  function initMap(r) {
    const g = r.g;
    g.own = LAND.map(l => l ? -1 : -2); g.hp = LAND.map(() => 0);
    g.bases = BASES[r.cfg.teams].slice();
    g.bases.forEach((b, t) => { g.own[b] = t; g.hp[b] = 99; for (const j of nb(b)) { g.own[j] = t; g.hp[j] = 2; } });
    g.batch = []; g.taps = [];
  }
  const counts = (r) => { const c = Array(r.cfg.teams).fill(0); for (const o of r.g.own) if (o >= 0) c[o]++; return c; };
  const canReach = (r, t, i) => LAND[i] && (r.g.own[i] === t || nb(i).some(j => r.g.own[j] === t));

  function tap(r, p, i, now) {
    const g = r.g;
    if (r.phase !== 'play' || !(i >= 0 && i < LAND.length) || !LAND[i]) return 'bad';
    if (now - p.lastTap < CD - CD_SLACK) return 'cd';
    const t = p.team, o = g.own[i];
    if (!canReach(r, t, i)) return 'far';
    p.lastTap = now; p.taps++;
    let res;
    if (o === t) { if (g.hp[i] >= MAX_HP) { return 'full'; } g.hp[i]++; res = 'up'; p.ups++; }
    else if (o === -1) { g.own[i] = t; g.hp[i] = 2; res = 'cap'; p.caps++; p.score += 2; }
    else if (g.bases.includes(i)) return 'base';
    else { g.hp[i]--; if (g.hp[i] <= 0) { g.own[i] = t; g.hp[i] = 1; res = 'steal'; p.steals++; p.caps++; p.score += 3; } else { res = 'hit'; p.score += 1; } }
    if (res === 'up') p.score += 0.5;
    g.batch.push(i, g.own[i], g.hp[i]); g.taps.push(p.id, i, res === 'steal' ? 2 : res === 'cap' ? 1 : 0);
    return res;
  }

  function botTick(r, p, now) {
    if (now < p.botAt) return;
    p.botAt = now + CD + rand(80, 700) * (1.6 - p.skill);
    const g = r.g, t = p.team, opts = [];
    for (let i = 0; i < LAND.length; i++) {
      if (!LAND[i] || !canReach(r, t, i) || g.bases.includes(i) && g.own[i] !== t) continue;
      const o = g.own[i];
      let w = o === -1 ? 6 : o === t ? (g.hp[i] < 2 && nb(i).some(j => g.own[j] >= 0 && g.own[j] !== t) ? 2 : 0.15) : (3.5 - g.hp[i]);
      if (o === t && g.hp[i] >= MAX_HP) w = 0;
      if (p.focus === i && o !== t) w += 6;
      if (w > 0) opts.push([i, w]);
    }
    if (!opts.length) return;
    let s = Math.random() * opts.reduce((a, b) => a + b[1], 0), pick = opts[0][0];
    for (const [i, w] of opts) { s -= w; if (s <= 0) { pick = i; break; } }
    const res = tap(r, p, pick, now);
    p.focus = res === 'hit' ? pick : -1;
  }

  const game = makeGame(ctx, {
    kind: 'ld', name: 'PART 9 섬 땅따먹기', readyMs: 4000, recKey: () => 'ld',
    cfg(c) { return { teams: [2, 3, 4].includes(+c.teams) ? +c.teams : 2, time: [30, 60, 90, 120].includes(+c.time) ? +c.time : 90 }; },
    label: (res) => `${res.cfg.teams}팀 · ${res.winner != null ? ['빨강', '파랑', '노랑', '초록'][res.winner] + ' 승' : '무승부'}`,
    initPlayer(r, p, late) {
      if (!(p.team >= 0 && p.team < r.cfg.teams)) p.team = smallerTeam(r);
      Object.assign(p, { lastTap: 0, taps: 0, caps: 0, steals: 0, ups: 0, score: 0, botAt: 0, focus: -1 });
      void late;
    },
    onConfig(r) { for (const p of r.players.values()) if (p.team >= r.cfg.teams) p.team = -1; for (const p of r.players.values()) if (p.team < 0) p.team = smallerTeam(r); rebalance(r); game.emitRoster(r); },
    pub: (p) => ({ team: p.team, caps: p.caps, steals: p.steals, score: Math.round(p.score) }),
    phaseExtra(r) {
      const g = r.g;
      return { w: MW, h: MH, land: LAND, own: g.own || null, hp: g.hp || null, bases: g.bases || BASES[r.cfg.teams], roundEnd: g.roundEnd || 0, counts: g.own ? counts(r) : Array(r.cfg.teams).fill(0), teamN: teamN(r), winner: g.winner == null ? null : g.winner, cd: CD };
    },
    start(r) { rebalance(r); initMap(r); game.emitRoster(r); },
    play(r, now) { r.g.roundEnd = now + r.cfg.time * 1000; for (const p of r.players.values()) { p.lastTap = 0; if (p.bot) p.botAt = now + rand(200, 1200); } },
    tick(r, now) {
      const g = r.g;
      if (r.phase !== 'play') return;
      for (const p of r.players.values()) if (p.bot) botTick(r, p, now);
      if (g.batch.length) { game.emit(r, 'c', { c: g.batch, t: g.taps, n: counts(r) }); g.batch = []; g.taps = []; }
      if (now >= g.roundEnd) {
        const c = counts(r), m = Math.max(...c), top = c.map((v, i) => v === m ? i : -1).filter(i => i >= 0);
        g.winner = top.length === 1 ? top[0] : null;
        game.finish(r, 'done');
      }
    },
    act: {
      tap(r, p, d, now) {
        const res = tap(r, p, d.i | 0, now);
        game.toPlayer(p, 'me', { i: d.i | 0, res, cd: CD, n: d.n });
      },
    },
    host: {
      move(r, d, ack) { const p = r.players.get(d.id); if (!p || r.phase !== 'lobby') return ack({ ok: false }); p.team = (p.team + 1) % r.cfg.teams; game.emitRoster(r); game.emitPhase(r); ack({ ok: true }); },
      shuffle(r, d, ack) { if (r.phase !== 'lobby') return ack({ ok: false }); shuffleTeams(r); game.emitRoster(r); game.emitPhase(r); ack({ ok: true }); },
    },
    onJoin(r) { if (r.phase === 'lobby') game.emitPhase(r); },
    rank(r) {
      const g = r.g, c = g.own ? counts(r) : Array(r.cfg.teams).fill(0);
      const order = c.map((v, t) => [t, v]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
      const ranking = [...r.players.values()].sort((a, b) => (order.indexOf(a.team) - order.indexOf(b.team)) || b.score - a.score || b.caps - a.caps)
        .map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, team: p.team, score: Math.round(p.score), caps: p.caps, steals: p.steals, ups: p.ups, taps: p.taps }));
      return { winner: g.winner == null ? null : g.winner, counts: c, total: LAND.reduce((a, b) => a + b, 0), ranking };
    },
    rec(res) {
      const rk = res.ranking.filter(e => !e.bot && e.caps > 0); if (!rk.length) return null;
      const b = rk.reduce((a, e) => (e.caps > a.caps ? e : a));
      return { key: 'ld', label: 'PART 9 땅따먹기 · 혼자 가장 많이 차지한 칸', v: b.caps, text: b.caps + '칸', low: false, e: { id: b.id, name: b.name, color: b.color } };
    },
  });
  game.MAP = { w: MW, h: MH, land: LAND, bases: BASES, nb };
  return game;
};
