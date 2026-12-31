// 한 조건을 여러 판 돌려 「무슨 일이 언제 일어났나」만 적어 냄 (sweep.js 가 여러 개를 나란히 부름)
// 보석 목표를 아주 크게 두고 끝까지 돌린 뒤 보석이 들어간 시각을 적음 → 봇은 목표를 안 보므로, 한 번 돌린 판으로 목표가 몇 개일 때든 승률을 셀 수 있음
//   J = { n 인원, v {숫자 바꿔 보기}, hc, hr, lv, arrow, mix, size, time, rooms 방 수(방마다 3판), real 1 이면 진짜 목표와 판마다 맞추기(adj)까지 그대로 }
const C = require('../../../../public/cr-map.js'), load = require('./load.js');
module.exports = (J) => {
  Object.assign(C.V, J.v || {}); if (J.zone) C.zone = () => J.zone; const goal = C.goal; if (!J.real) C.goal = () => 9999; const make = load(J), out = [], on = {}, quiet = { emit() {}, volatile: { emit() {} } }; let evs = [], T = 0, keep = 0;
  const io = { to: () => ({ emit: (n, d) => { if (n === 'cr:e') evs.push(Object.assign({ at: T }, d)); }, volatile: { emit() {} } }) };
  const g = make({ io, uid: () => Math.random().toString(36).slice(2, 9), rand: (a, b) => a + Math.random() * (b - a), COLORS: ['#fff'], linked: () => false, inactive: () => false, carryFrom: () => null, activeRedirect: () => null, removeFromPeers() {} });
  for (let k = 0; k < (J.rooms || 1); k++) {
    const r = g.newRoom('1', { time: J.time || 180, rounds: 3, tut: 'off', size: J.size }); g.rooms.clear(); g.rooms.set('1', r); if (keep) r.adj = keep;
    g.setup(Object.assign({ data: { role: 'crhost', pin: '1' }, join() {} }, quiet), (e, f) => { on[e] = f; }); for (let n = J.n; n > 0; n -= 30) on['cr:bots'](Math.min(30, n)); on['cr:start'](null, () => {});
    let now = Date.now(), t = 0, last = null; evs = [];
    while (r.phase !== 'end') {
      now += 25; T = now; g.tick(now, t++); if (t > 40000) throw new Error('안 끝남'); if (!r.g.sum || r.g.sum === last) continue; last = r.g.sum; const a = r.g.at, s = (q) => +((q.at - a) / 1000).toFixed(1), ps = [...r.players.values()], cs = ps.filter(p => p.st === 'c').length, is = (k) => evs.filter(e => e.k === k), J2 = new Map(), stay = [];
      for (const e of evs) if (e.k === 'jail') J2.set(e.id, s(e)); else if (e.k === 'free') for (const i of e.ids) if (J2.has(i)) { stay.push([J2.get(i), s(e), e.by.length ? 1 : 0]); J2.delete(i); } for (const [, v] of J2) stay.push([v, -1, 0]);
      out.push({ n: J.n, c: cs, i: last.round, why: last.why, win: last.win, goal: J.real ? last.goal : goal(ps.length - cs, cs, r.cfg.time, 1, r.g.zone), len: +((now - a) / 1000).toFixed(1), T: r.cfg.time, home: is('home').map(s), cat: is('catch').map(s), save: is('free').filter(e => e.by.length).map(e => [s(e), e.ids.length, e.by.length]), near: is('near').map(s), stay }); evs = [];
    }
    if (J.keep) keep = r.adj;
  }
  return out;
};
if (require.main === module) process.on('message', (J) => { const rows = module.exports(J); process.send(rows, () => process.exit(0)); });
