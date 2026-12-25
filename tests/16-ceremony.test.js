// 결과 발표 시간표: 선생님 화면(ceremony.js)과 학생 폰(reveal-wait.js)의 시각이 맞는지 — 폰에서 답이 먼저 새면 안 된다
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
// 화면 없이 계산만 꺼내 씀 (그리기는 브라우저로 따로 확인)
function load(file) {
  const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : t[k] ?? el()), set: (t, k, v) => { t[k] = v; return true; }, apply: () => el() });
  const w = { addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} }, location: { search: '', pathname: '/' }, navigator: {}, performance, console, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false }), URLSearchParams, Image: function () {}, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 };
  w.document = { readyState: 'loading', addEventListener() {}, querySelector: () => el(), querySelectorAll: () => [], createElement: () => el(), head: el(), body: el(), documentElement: el(), fonts: { load: () => Promise.resolve() } };
  w.window = w; vm.createContext(w); vm.runInContext(read(file), w, { filename: file }); return w;
}
module.exports = [
  { name: '결과 발표: 폰은 선생님 화면에서 1등이 나온 뒤에만 열린다', fn: async () => {
    const C = load('ceremony.js').CEREMONY, R = load('reveal-wait.js').REVEAL;
    for (const stop of [true, false]) for (const P of [0, 1, 2, 3]) {
      const tl = C.timeline(P, 5, { stop, awards: 0, league: false }), ms = R.ms(P, stop ? 1000 : 0);
      if (!P) { assert.strictEqual(tl.win, null); assert.strictEqual(ms, 0); continue; }
      assert.ok(ms >= tl.win * 1000, `시상대 ${P}명 stop=${stop}: 폰 ${ms}ms < 선생님 화면 ${tl.win}초`);
      assert.ok(ms <= tl.win * 1000 + 600, `시상대 ${P}명: 폰이 너무 늦음 ${ms}ms`);
    }
    // 특별상 카드·리그 순위도 선생님 화면보다 먼저 나오지 않게
    for (const P of [0, 1, 2, 3]) for (const awards of [0, 1, 3]) for (const league of [false, true]) {
      const tl = C.timeline(P, 5, { stop: true, awards, league });
      for (let i = 0; i < awards; i++) { const m = R.awardMs(P, 1000, i), on = (tl.award + 0.06 + i * 0.2) * 1000; assert.ok(m >= on && m <= on + 600, `특별상 ${i}: 폰 ${m} 선생님 ${on}`); }
      if (league) { const m = R.leagueMs(P, 1000, awards), on = (tl.league + 1.54) * 1000; assert.ok(m >= on && m <= on + 600, `리그: 폰 ${m} 선생님 ${on}`); assert.ok(m <= (tl.end + 1) * 1000); }
    }
  } },
  { name: '결과 발표: 장면이 차례대로 이어지고 10초쯤에 끝난다', fn: async () => {
    const C = load('ceremony.js').CEREMONY;
    for (const P of [1, 2, 3]) for (const awards of [0, 2, 3]) for (const league of [false, true]) {
      const t = C.timeline(P, 10, { stop: true, awards, league });
      const seq = [t.s0, t.reveal[3], t.reveal[2], t.dark, t.win, t.award, t.league, t.trans, t.table, t.end].filter(x => x != null);
      for (let i = 1; i < seq.length; i++) assert.ok(seq[i] > seq[i - 1], `${P}명 순서: ${seq.join(' → ')}`);
      assert.ok(t.trans <= 11.5, '너무 김 ' + t.trans); assert.strictEqual(t.award != null, awards > 0); assert.strictEqual(t.league != null, league);
    }
  } },
];
