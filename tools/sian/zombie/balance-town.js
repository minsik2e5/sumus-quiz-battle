// 좀비 동네 규칙 재기: 진짜 서버 규칙(zt.js)을 봇만으로 빨리감기해서 여러 판 돌림
//   node tools/sian/zombie/balance-town.js <사람 수> [판 수]
Object.assign(require('../../../public/zt-map.js').V, JSON.parse(process.env.V || '{}'));   // V='{"zombie":0.9}' 처럼 숫자를 바꿔 볼 수 있음
const make = require(process.env.ZR || '../../../zt');
function run(N, games) {
  const out = [], on = {}, quiet = { emit() {}, volatile: { emit() {} } }; let evs = [];
  const io = { to: () => ({ emit: (n, d) => { if (n === 'zt:e') evs.push(Object.assign({ at: T }, d)); }, volatile: { emit() {} } }) }; let T = 0;
  const g = make({ io, uid: () => Math.random().toString(36).slice(2, 9), rand: (a, b) => a + Math.random() * (b - a), COLORS: ['#fff'], linked: () => false, inactive: () => false, carryFrom: () => null, activeRedirect: () => null, removeFromPeers() {} });
  for (let k = 0; k < games; k++) {
    const r = g.newRoom('1', { time: 120, rounds: 3, tut: 'off' }); g.rooms.clear(); g.rooms.set('1', r);
    const sock = Object.assign({ data: { role: 'zthost', pin: '1' }, join() {} }, quiet); g.setup(sock, (e, f) => { on[e] = f; });
    for (let n = N; n > 0; n -= 30) on['zt:bots'](Math.min(30, n)); on['zt:start'](null, () => {});
    let now = Date.now(), t = 0, last = null; evs = [];
    while (r.phase !== 'end') { now += 25; T = now; g.tick(now, t++); if (r.g.sum && r.g.sum !== last) { last = r.g.sum; const f = evs.find(e => e.k === 'reveal'), b1 = evs.find(e => e.k === 'bite'), bt = evs.find(e => e.k === 'bus');
      const ps = [...r.players.values()], z = ps.filter(p => p.born);
      out.push({ esc: last.esc.length, stay: last.stay.length, len: (now - r.g.at) / 1000, boat: bt ? (bt.at - r.g.at) / 1000 : 0, lamps: r.g.lit.filter(Boolean).length, b1: b1 ? (b1.at - f.at) / 1000 : 120, zp: z.reduce((a, p) => a + p.rp, 0) / z.length, hp: ps.filter(p => !p.born).reduce((a, p) => a + p.rp, 0) / (N - z.length), top: Math.max(...ps.map(p => p.rp)), none: ps.filter(p => !p.born && !p.bites && p.rs === 'bit').length / N }); evs = []; } if (t > 20000) throw new Error('안 끝남'); }
  }
  const m = (f) => +(out.reduce((a, x) => a + f(x), 0) / out.length).toFixed(1), pc = (f) => Math.round(out.filter(f).length / out.length * 100) + '%';
  return { 인원: N, 배온판: pc(x => x.boat), 전멸: pc(x => !x.esc && !x.stay), 탈출: m(x => x.esc), 버팀: m(x => x.stay), 배시각: +(out.filter(x => x.boat).reduce((a, x) => a + x.boat, 0) / Math.max(1, out.filter(x => x.boat).length)).toFixed(0), 켠등: m(x => x.lamps), 한판초: m(x => x.len), 첫잡기: m(x => x.b1), 첫좀비점수: m(x => x.zp), 사람점수: m(x => x.hp), 최고점: m(x => x.top) };
}
for (const n of (process.argv[2] || '8,14,20,30').split(',')) console.log(JSON.stringify(run(+n, +(process.argv[3] || 12))));
process.exit(0);
