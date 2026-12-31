// 경찰과 도둑 균형 재기: 진짜 서버 규칙(cr.js)을 봇만으로 빨리감기해서 여러 판 돌림. 사람끼리의 균형은 human/sweep.js 로 잴 것(게임 봇은 사람과 다르게 뜀)
//   node tools/sian/cr/balance.js <인원,…> [방 수(방마다 3판)]      예) node tools/sian/cr/balance.js 6,12,20,30 8
//   V='{"cop":1.05}' 를 앞에 붙이면 cr-map.js 의 숫자를 바꿔 볼 수 있음 · TIME=150 한 판 시간 · SIZE=wide 맵 크기 · RAW=1 판마다 한 줄 · ADJ=1 목표 맞추기를 방끼리 이어 감(같은 반이 여러 번 할 때)
const C = require('../../../public/cr-map.js'); Object.assign(C.V, JSON.parse(process.env.V || '{}'));
const make = require('../../../cr'), TIME = +(process.env.TIME || 180);
function run(N, games) {
  const out = [], on = {}, quiet = { emit() {}, volatile: { emit() {} } }; let evs = [], T = 0, keep = 0;
  const io = { to: () => ({ emit: (n, d) => { if (n === 'cr:e') evs.push(Object.assign({ at: T }, d)); }, volatile: { emit() {} } }) };
  const g = make({ io, uid: () => Math.random().toString(36).slice(2, 9), rand: (a, b) => a + Math.random() * (b - a), COLORS: ['#fff'], linked: () => false, inactive: () => false, carryFrom: () => null, activeRedirect: () => null, removeFromPeers() {} });
  for (let k = 0; k < games; k++) {
    const r = g.newRoom('1', { time: TIME, rounds: 3, tut: 'off', size: process.env.SIZE }); g.rooms.clear(); g.rooms.set('1', r);
    g.setup(Object.assign({ data: { role: 'crhost', pin: '1' }, join() {} }, quiet), (e, f) => { on[e] = f; }); for (let n = N; n > 0; n -= 30) on['cr:bots'](Math.min(30, n)); on['cr:start'](null, () => {});
    let now = Date.now(), t = 0, last = null; evs = []; const cpu = process.cpuUsage().user; if (keep) r.adj = keep;
    while (r.phase !== 'end') {
      now += 25; T = now; g.tick(now, t++); if (t > 40000) throw new Error('안 끝남');
      if (!r.g.sum || r.g.sum === last) continue; last = r.g.sum; const ps = [...r.players.values()], th = ps.filter(p => p.st !== 'c'), cs = ps.filter(p => p.st === 'c'), len = (now - r.g.at) / 1000, n = (f) => evs.filter(f).length, jt = th.map(p => p.jailT / 1000 / len).sort((a, b) => a - b), f1 = evs.find(e => e.k === 'catch');
      const o = { win: last.win, why: last.why, got: last.got, goal: last.goal, len, first: f1 ? (f1.at - r.g.at) / 1000 - 10 : 170, catches: n(e => e.k === 'catch'), drops: n(e => e.k === 'drop'), save: evs.filter(e => e.k === 'free' && e.by.length).reduce((a, e) => a + e.ids.length, 0), auto: n(e => e.k === 'free' && !e.by.length), smoke: n(e => e.k === 'smoke'), whistle: n(e => e.k === 'whistle'), near: n(e => e.k === 'near'), jail: jt.reduce((a, b) => a + b, 0) / jt.length, jail9: jt[Math.floor(jt.length * .9)], over: jt.filter(v => v > 1 / 3).length / jt.length, tp: th.reduce((a, p) => a + p.rp, 0) / th.length, cp: cs.reduce((a, p) => a + p.rp, 0) / cs.length, top: Math.max(...ps.map(p => p.rp)) };
      out.push(o); if (process.env.RAW) console.log(JSON.stringify(o)); evs = [];
    }
    if (process.env.ADJ) keep = r.adj;
    run.cpu = (run.cpu || 0) + (process.cpuUsage().user - cpu) / 1e3; run.ms = (run.ms || 0) + t * 25;
  }
  const m = (f, d = 1) => +(out.reduce((a, x) => a + f(x), 0) / out.length).toFixed(d), pc = (f) => Math.round(out.filter(f).length / out.length * 100) + '%';
  return { 인원: N, 판: out.length, 도둑승: pc(x => x.win === 'r'), 전원감옥: pc(x => x.why === 'all'), 시간끝: pc(x => x.why === 'time'), 보석: m(x => x.got) + '/' + m(x => x.goal), 한판초: m(x => x.len, 0), 첫잡기: m(x => x.first, 0), 잡기: m(x => x.catches), 구출: m(x => x.save), 저절로: m(x => x.auto), 연막: m(x => x.smoke), 호루라기: m(x => x.whistle), 아슬: m(x => x.near), 감옥시간: m(x => x.jail * 100, 0) + '%', 위10: m(x => x.jail9 * 100, 0) + '%', 셋째넘음: m(x => x.over * 100, 0) + '%', 도둑점수: m(x => x.tp), 경찰점수: m(x => x.cp), 최고점: m(x => x.top), CPU: (run.cpu / run.ms * 100).toFixed(1) + '%' };
}
for (const n of (process.argv[2] || '6,12,20,30').split(',')) { run.cpu = run.ms = 0; console.log(JSON.stringify(run(+n, +(process.argv[3] || 6)))); }
process.exit(0);
