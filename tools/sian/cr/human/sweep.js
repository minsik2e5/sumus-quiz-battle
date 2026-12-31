// 경찰과 도둑 균형 재기(사람처럼 뛰는 봇). 여러 조건을 코어 수만큼 나란히 재고 표로 냄. 표의 「도둑승·모두갇힘·10초안에풀림·감옥몫」은 %, 점수는 한 판 평균
//   node tools/sian/cr/human/sweep.js '{"n":[5,20],"rounds":60}'                      지금 규칙 그대로(목표는 표대로, 판마다 맞추기는 빼고)
//   node …/sweep.js '{"n":[4,5,6,8,12,20,30],"size":"wide","rounds":180,"real":1}'     진짜 수업처럼: 방마다 3판, 판마다 목표 맞추기까지. 마지막 확인은 이것으로(4코어에서 약 95초)
//   node …/sweep.js '{"name":"문 5초","n":[5,20],"v":{"breakMs":5000}}' '{"n":[5,20]}'   cr-map.js 의 숫자를 바꿔 보고 지금과 견주기
//   조건 하나 = 따옴표 묶음 하나. 배열로 준 값(n·size·lv·hc…)은 모두 조합함. 사람 같은 봇의 솜씨·비율(hc·hr·lv·arrow·mix)은 human.js 첫머리. 아무것도 안 주면 모두 사람, 한 반처럼 솜씨가 제각각
//   GOAL=1 승률이 50% 가 되는 목표를 찾아 줌(real 없이. GOAL=2 는 표도 그 목표로 셈) · SAVE=파일 판 기록을 남김 → node sweep.js @파일 로 표만 다시 · PT='{…}' 점수를 바꿔 셈 · CORES=4
//   한 조건 60판은 ±13%p, 180판은 ±7%p 쯤 흔들림. 목표 하나 차이는 적은 인원에서 12~15%p, 20명부터 6~8%p
const { fork } = require('child_process'), fs = require('fs'), os = require('os'), CR = require('../../../../public/cr-map.js'), PT = JSON.parse(process.env.PT || '{"jewel":20,"save":10,"win":20,"near":3}');
/** 목표가 g 개였다면 언제·누가 이겼나 */
const cut = (r, g) => (r.home.length >= g ? { win: 1, t: r.home[g - 1] } : { win: 0, t: r.len });
const rate = (R, g) => R.reduce((a, r) => a + cut(r, typeof g === 'function' ? g(r) : g).win, 0) / R.length * 100;
function row(R, g = (r) => r.goal) {
  const m = (f) => R.reduce((a, r) => a + f(r, cut(r, g(r))), 0) / R.length, n = R[0].n, c = R[0].c, th = n - c, st = R.flatMap(r => { const e = cut(r, g(r)).t; return r.stay.filter(s => s[0] < e).map(s => ({ d: (s[1] < 0 || s[1] > e ? e : s[1]) - s[0], done: s[1] >= 0 && s[1] <= e })); }), d = st.filter(s => s.done).map(s => s.d).sort((a, b) => a - b), b = (L, t) => L.filter(x => (Array.isArray(x) ? x[0] : x) <= t);
  return { 판: R.length, 도둑승: Math.round(rate(R, g)), 첫판: Math.round(rate(R.filter(r => r.i === 1), g)), 모두갇힘: Math.round(m((r, q) => (!q.win && r.why === 'all' ? 100 : 0))), 목표: +m(r => g(r)).toFixed(1), 보석: +m((r, q) => b(r.home, q.t).length).toFixed(1), 초: Math.round(m((r, q) => q.t)), 경찰한명잡기: +m((r, q) => b(r.cat, q.t).length / c).toFixed(1), 구출: +m((r, q) => b(r.save, q.t).reduce((a, s) => a + s[1], 0)).toFixed(1), 갇힌초: +(d.reduce((a, x) => a + x, 0) / Math.max(1, d.length)).toFixed(1), '10초안에풀림': Math.round(d.filter(x => x < 10).length / Math.max(1, st.length) * 100), 감옥몫: Math.round(st.reduce((a, s) => a + s.d, 0) / R.length / th / m((r, q) => q.t) * 100),
    도둑점: Math.round(m((r, q) => (b(r.home, q.t).length * PT.jewel + b(r.save, q.t).reduce((a, s) => a + s[1] * s[2], 0) * PT.save + b(r.near, q.t).length * PT.near) / th + (q.win ? PT.win : 0))), 경찰점: Math.round(m((r, q) => b(r.cat, q.t).length * (PT.catch || CR.catchPt(r.n)) / c + (q.win ? 0 : PT.win))) };
}
/** 승률이 want % 에 가장 가까운 목표 */
const fit = (R, want = 50) => { let b = null; for (let g = 2; g <= 70; g++) { const v = rate(R, g); if (!b || Math.abs(v - want) < Math.abs(b.v - want)) b = { g, v }; } return b; };
const combos = (q) => Object.entries(q).reduce((L, [k, v]) => (Array.isArray(v) ? L.flatMap(o => v.map(x => Object.assign({}, o, { [k]: x }))) : L.map(o => Object.assign({}, o, { [k]: v }))), [{}]);
const key = (J) => JSON.stringify(Object.assign({}, J, { rounds: undefined, rooms: undefined }));
async function sweep(specs, say = () => {}) {
  const jobs = specs.flatMap(combos).map(J => Object.assign(J.arrow === undefined ? { hc: 1, hr: 1, lv: 1, mix: 1, rounds: 60 } : { hc: 1, hr: 1, lv: 1, rounds: 60 }, J)), res = new Map(jobs.map(J => [key(J), { J, R: [] }])), Q = [];
  for (const J of jobs) { let left = Math.ceil(J.rounds / 3); const chunk = J.keep ? 10 : Math.max(2, Math.ceil(60 / J.n)); while (left > 0) { const k = Math.min(chunk, left); left -= k; Q.push(Object.assign({}, J, { rooms: k })); } } Q.sort((a, b) => b.n * b.rooms - a.n * a.rooms);
  const one = () => new Promise((ok, no) => { const J = Q.shift(); if (!J) return ok(false); const p = fork(__dirname + '/sim.js'); p.on('message', (rows) => { res.get(key(J)).R.push(...rows); if (process.env.SAVE) fs.appendFileSync(process.env.SAVE, rows.map(r => JSON.stringify({ J: key(J), r })).join('\n') + '\n'); say(res.get(key(J))); }); p.on('exit', (c) => (c ? no(new Error('실패 ' + key(J))) : ok(true))); p.send(J); });
  await Promise.all(Array.from({ length: +(process.env.CORES || os.cpus().length) }, async () => { while (await one()); })); return [...res.values()];
}
const show = (L) => { const T = {}; for (const { J, R } of L) if (R.length) { const { n, ...o } = J; for (const k of ['rounds', 'rooms']) delete o[k]; const nm = `${o.name || JSON.stringify(o)} · ${n}명`; const f = process.env.GOAL && fit(R); T[nm] = f && process.env.GOAL > 1 ? row(R, () => f.g) : row(R); if (f) { T[nm]['맞는목표'] = f.g; T[nm]['그승률'] = Math.round(f.v); T[nm]['±1'] = Math.round(rate(R, f.g - 1)) + '/' + Math.round(rate(R, f.g + 1)); } } const ks = Object.keys(Object.values(T)[0]); console.log('| 조건 | ' + ks.join(' | ') + ' |'); for (const [k, o] of Object.entries(T)) console.log('| ' + k + ' | ' + ks.map(q => o[q]).join(' | ') + ' |'); };
module.exports = { combos, sweep, row, fit, rate, cut, show };
if (require.main === module) (async () => {
  const a = process.argv.slice(2); if (a[0] && a[0][0] === '@') { const M = new Map(); for (const f of a) for (const l of fs.readFileSync(f.slice(1), 'utf8').trim().split('\n')) { const { J, r } = JSON.parse(l); if (!M.has(J)) M.set(J, { J: JSON.parse(J), R: [] }); M.get(J).R.push(r); } return show([...M.values()]); }
  const t = Date.now(); show(await sweep(a.map(s => JSON.parse(s)))); console.log(((Date.now() - t) / 1000).toFixed(0) + '초');
})();
