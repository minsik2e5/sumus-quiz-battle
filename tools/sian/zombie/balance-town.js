// 좀비 동네 균형 재기: 진짜 서버 규칙(zt.js)을 봇만으로 빨리감기해서 정한 시간 동안 여러 판 돌림. 인원마다 따로 동시에 돎
//   node tools/sian/zombie/balance-town.js [6,12,20,30] [초 = 45]        V='{"zombie":0.9}' 로 숫자를, TIME=150 으로 한 판 길이를 바꿔 볼 수 있음
// 목표(docs/town-games.md): 막차 온 판 50~70% · 사람 가운데 탈출·버틴 비율 30~55% · 첫 잡기 공개 뒤 25초 안
const M = require('../../../public/zt-map.js'); Object.assign(M.V, JSON.parse(process.env.V || '{}'));
const Ns = (process.argv[2] || '6,12,20,30').split(','), SEC = +(process.argv[3] || 45);
if (Ns[0] !== 'one') { let left = Ns.length; const by = new Map(); for (const n of Ns) require('child_process').execFile(process.execPath, [__filename, 'one,' + n, SEC], { env: process.env, maxBuffer: 1e8 }, (e, o, er) => { let l = []; try { l = JSON.parse(o); } catch (_) { console.log(n, String(er || e).slice(0, 600)); } by.set(n, (by.get(n) || []).concat(l)); if (!--left) for (const k of [...by.keys()].sort((a, b) => a - b)) console.log(JSON.stringify(show(+k, by.get(k)))); }); }   // 같은 인원을 여러 번 적으면(30,30) 나눠 돌려 합침
else { process.stdout.write(JSON.stringify(run(+Ns[1])), () => process.exit(0)); }

function run(N) {
  const make = require(process.env.ZR || '../../../zt'), real = Date.now, t0 = real(), out = [], on = {}; let evs = [], T = t0; Date.now = () => T;   // 서버가 보는 시각도 빨리감기
  const io = { to: () => ({ emit: (n, d) => { if (n === 'zt:e') evs.push(Object.assign({ t: T }, d)); }, volatile: { emit() { } } }) }, quiet = { emit() { }, volatile: { emit() { } } };
  const g = make({ io, uid: () => Math.random().toString(36).slice(2, 9), rand: (a, b) => a + Math.random() * (b - a), COLORS: ['#fff'], linked: () => false, inactive: () => false, carryFrom: () => null, activeRedirect: () => null, removeFromPeers() { } });
  while (real() - t0 < SEC * 1000) {
    const r = g.newRoom('1', { time: +(process.env.TIME || 180), rounds: 3, tut: 'off' }); g.rooms.clear(); g.rooms.set('1', r);
    const sock = Object.assign({ data: { role: 'zthost', pin: '1' }, join() { } }, quiet); g.setup(sock, (e, f) => { on[e] = f; }); on['zt:bots'](N); on['zt:start'](null, () => { });
    let k = 0, last = null; evs = [];
    while (r.phase !== 'end') {
      T += 25; g.tick(T, k++); if (k > 40000) throw new Error('안 끝남'); if (r.phase !== 'break' || r.g.sum === last) continue; last = r.g.sum;
      const at = r.g.at, c = (q) => evs.filter(e => e.k === q).length, f = (q) => { const e = evs.find(e => e.k === q); return e ? (e.t - at) / 1000 : 0; }, ps = [...r.players.values()], z = ps.filter(p => p.born), h = ps.filter(p => !p.born), big = evs.filter(e => ['bite', 'sw', 'bus', 'cure', 'esc', 'last'].includes(e.k)).map(e => e.t).concat(T);
      out.push({ len: (T - at) / 1000, bus: f('bus'), b1: (f('bite') || 999) - f('reveal'), live: (last.esc.length + last.stay.length) / h.length, esc: last.esc.length, stay: last.stay.length, all: last.why === 'all', lit: last.lit, need: last.need, last: c('last') > 0, lastWin: c('last') > 0 && last.esc.length + last.stay.length > 0, near: c('near') / N, miss: c('miss') / N, cure: c('cure'), got: evs.filter(e => e.k === 'got' && e.it === 'cure').length, cola: c('cola'), hungry: c('hungry') > 0,
        gap: Math.max(...big.map((t, i) => t - (i ? big[i - 1] : at + 10000))) / 1000, zp: z.reduce((a, p) => a + p.rp, 0) / z.length, hp: h.reduce((a, p) => a + p.rp, 0) / h.length, top: Math.max(...ps.map(p => p.rp)) }); evs = [];
    }
  }
  return out;
}
function show(N, out) {
  if (!out.length) return { 인원: N, 판: 0 }; const m = (k, d = 1) => +(out.reduce((a, x) => a + +x[k], 0) / out.length).toFixed(d), pc = (f) => Math.round(out.filter(f).length / out.length * 100) + '%', mean = (k) => { const l = out.filter(x => x[k]); return Math.round(l.reduce((a, x) => a + x[k], 0) / Math.max(1, l.length)); }, med = (k) => { const l = out.map(x => x[k]).sort((a, b) => a - b); return +l[l.length >> 1].toFixed(0); };
  return { 인원: N, 판: out.length, 막차: pc(x => x.bus), 생존: Math.round(m('live', 3) * 100) + '%', 첫잡기: med('b1') + '초(평균 ' + Math.round(out.reduce((a, x) => a + Math.min(170, x.b1), 0) / out.length) + ')', 첫잡기늦음: pc(x => x.b1 > 25), 전멸: pc(x => x.all), 탈출: m('esc'), 버팀: m('stay'), 막차시각: mean('bus'), 판길이: m('len', 0), 켠수: m('lit') + '/' + m('need'), 마지막한명: pc(x => x.last), 그중성공: pc(x => x.lastWin), 아슬아슬: m('near'), 빗나감: m('miss'), 해독제: m('cure') + '/' + m('got'), 음료: m('cola'), 배고픔: pc(x => x.hungry), 조용한틈: m('gap', 0), 첫좀비점: m('zp', 0), 사람점: m('hp', 0), 최고: m('top', 0) };
}
