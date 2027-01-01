// 선부동 게임의 부딪히기: 같은 편끼리만 말랑하게 밀리고(쫓는 쪽과 쫓기는 쪽은 그대로 잡힘), 일하는 자리에서는 안 밀려나고, 숨은 좀비가 티 나지 않아야 함
// 몸이 밀리는 셈 자체는 21-walk 가 확인함. 여기서는 게임에 넣은 것(town-game.js 의 봇 · 편 나누기 · 몰리는 자리)
const { assert } = require('./lib'), T = require('../public/town-map.js'), Z = require('../public/zt-map.js'), C = require('../public/cr-map.js'), META = require('../public' + T.DIR + 'town.json'), V = T.V;
const B = require('../town-game')({ rand: (a, b) => (a + b) / 2, io: { to: () => ({ volatile: { emit() { } } }) } }, () => ({ kind: 'zt', emit() { }, toPlayer() { } }));
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** 봇 두셋을 세우고 sec 초 움직임. each = [{x, z(학원 앞에서), f 표시, go 가는 쪽, dash}] */
function play(each, sec, team) {
  const r = { g: {}, players: new Map(), pin: '1', phase: 'play' }; B.world(r, null); let now = 1e6, near = 9;
  const L = each.map((e, i) => { const p = Object.assign({ id: 'b' + i, bot: 1, connected: true, f: e.f, go: e.go }, B.body()); p.x = T.START.x + e.x; p.z = T.START.z + e.z; if (e.dash) { p.dashEnd = now + 9e9; p.dx = e.go.x; p.dz = e.go.z; } r.players.set(p.id, p); return p; });
  for (let t = 0; t < sec; t += .025) { now += 25; B.move(r, now, .025, { speed: () => V.walk, team, flag: (p) => p.f, think: (p) => { p.ai.x = p.go ? p.go.x : 0; p.ai.z = p.go ? p.go.z : 0; } }); near = Math.min(near, gap(L[0], L[1])); } return { L, near };
}
const R = { x: 1, z: 0 }, Lf = { x: -1, z: 0 };

module.exports = [
  { name: '같은 편끼리만 밀림: 마주 오면 비켜 지나가고, 다른 편·구르는 중·못 움직이는 친구와는 안 부딪힘', async fn() {
    const two = (a, b, team) => play([Object.assign({ x: -1.5, z: 0, go: R }, a), Object.assign({ x: 1.5, z: .02, go: Lf }, b)], 2, team), same = two({ f: 1 }, { f: 1 }), z = two({ f: 9 }, { f: 9 });
    for (const q of [same, z]) { assert.ok(q.near > .4, '같은 편이 겹쳐 지나감 ' + q.near); assert.ok(q.L[0].x > T.START.x + 1.5 && q.L[1].x < T.START.x - 1.5, '막혀서 못 지나감'); }
    for (const [a, b, n] of [[{ f: 1 }, { f: 9 }, '좀비와 사람'], [{ f: 1, dash: 1 }, { f: 1 }, '구르는 중'], [{ f: 1 }, { f: 1 | 16 }, '잡힌 친구'], [{ f: 1 }, { f: 64 }, '없는 사람']]) assert.ok(two(a, b).near < .25, n + '인데 밀림 ' + two(a, b).near);
    assert.equal(C.team(1 | 512), -1, '감옥 마당은 좁아서 안 밀림'); assert.equal(C.team(8), 8); assert.equal(Z.team(1), Z.team(1 | 256 | 1024), '물건을 들어도 같은 편'); assert.ok(V.body > .7 && V.body < 1, '몸 거리 ' + V.body);
  } },
  { name: '일하는 중(스위치·보석)이면 친구가 밀어도 안 밀려나고, 그냥 서 있으면 겹친 만큼만 비켜남', async fn() {
    const a = play([{ x: 0, z: 0, f: 1 | 128 }, { x: .3, z: 0, f: 1 }], 1.5), b = play([{ x: 0, z: 0, f: 1 }, { x: .3, z: 0, f: 1 }], 1.5);
    assert.ok(Math.hypot(a.L[0].x - T.START.x, a.L[0].z - T.START.z) < .02, '스위치를 켜던 사람이 밀림'); for (const q of [a, b]) { const d = gap(...q.L); assert.ok(d > .6 && d < V.body + .05, '비켜선 거리 ' + d); }
  } },
  { name: '몰리는 자리: 셋이 스위치에, 둘이 보석에 모여도 모두 자리 안에 가만히 섬', async fn() {   // 2.5초 뒤에는 자리 안에 들어온 사람은 손을 뗌(게임 규칙이 「가만히 서기」)
    const crowd = (W, at, R, n, stop) => { const f = W.field([at]), L = []; for (let i = 0; i < 40 && L.length < n; i++) { const a = i * 2.4, [x, z] = W.free(at.x + Math.cos(a) * 2.8, at.z + Math.sin(a) * 2.8); if (W.at(f, x, z) < 9 && L.every(q => Math.hypot(q.x - x, q.z - z) > .85)) L.push({ id: i, x, z, vx: 0, vz: 0, push: T.bodies({ R: V.body }) }); }
      for (let t = 0; t < 5; t += 1 / 40) for (const p of L) { const d = gap(p, at); if (t > 2.5 && d < R) p.done = 1; const w = !p.done && d > stop ? W.down(f, p.x, p.z) || { x: at.x - p.x, z: at.z - p.z } : null, l = w ? Math.hypot(w.x, w.z) || 1 : 1, q = w && { x: w.x / l, z: w.z / l }, x = p.x, z = p.z; if (q) W.slide(p, q.x * V.walk / 40, q.z * V.walk / 40); W.ease(p, 1 / 40, V.arm); if (q || !p.busy) p.push(p, L.filter(o => o !== p), 1 / 40, q, W.slide); p.mv = Math.hypot(p.x - x, p.z - z) * 40 > .45; p.busy = !p.mv && gap(p, at) < R; }
      return [L.filter(p => p.busy).length, L.length]; };
    const z = Z.world(META), c = C.world(META); for (const s of Z.SPOTS) { z.boxes = [s]; const [a, b] = crowd(z, s, Z.V.swR, 3, Z.V.boxR + .4); assert.equal(a, b, `${s.n}: 스위치에 ${b}명 가운데 ${a}명만 섬`); } for (const s of C.SPOTS) { const [a, b] = crowd(c, s, C.V.pickR, 2, .9); assert.equal(a, b, `${s.n}: 보석 곁에 ${b}명 가운데 ${a}명만 섬`); }
  } },
  { name: '두 동네 그림(해 질 녘 · 예전 보랏빛)은 벽·걷는 칸이 한 칸도 안 다름: 폰마다 다른 그림으로 봐도 같은 판', async fn() {
    const N = require('../public' + T.DIR + 'town.json'), O = require('../public' + T.OLD + 'town.json'); assert.notEqual(T.DIR, T.OLD); assert.equal(N.look, 'dusk'); assert.ok(!O.look);
    for (const k of Object.keys(O.grid)) assert.deepEqual(N.grid[k], O.grid[k], '벽 지도가 다름: ' + k); for (const k of ['U', 'O', 'tour', 'paths']) assert.deepEqual(N[k], O[k], k + ' 가 다름');
  } },
  { name: '잡기 점수: 적은 반은 10점, 많은 반은 15점, 줄어드는 곳 없음', async fn() { let last = 0; for (let n = 3; n <= 40; n++) { const p = C.catchPt(n); assert.ok(p >= last && Number.isInteger(p)); last = p; } assert.equal(C.catchPt(4), 10); assert.equal(C.catchPt(8), 10); assert.equal(C.catchPt(18), 15); assert.equal(C.catchPt(40), 15); } },
  { name: '부딪히면 흔들리는 고깔·입간판: 두 동네에 같은 목록, 막힌 자리 위에 있고, 밀린 쪽으로 기울었다 스스로 서며, 지나가는 먼 사람에게는 안 흔들림', async fn() {
    const { sways, KIND, MAX } = await import('../public/town-sway.js'), old = require('../public' + T.OLD + 'town.json').sway, W = T.world(META), S = sways(META.sway); assert.deepEqual(old, META.sway); assert.ok(META.sway.length > 50 && META.sway.every(q => q.length === 7 && KIND[q[0]] && q[5] < 2));
    for (const p of S.all) assert.ok(W.hit ? W.hit(p.x, p.z) : W.wall(p.x, p.z), '벽이 없는 자리에 흔들리는 물건 ' + [p.x, p.z]);
    for (const k of [0, 1, 2]) for (const side of [0, 1]) {   // 앞에서, 옆에서 걸어와 물건 겉에서 멈춤
      const p = S.all.find(q => q.k === k), a = side ? [p.c, -p.s] : [p.s, p.c], far = (side ? p.w : p.d) + .2, w = { id: 'a', x: p.x + a[0] * 2, z: p.z + a[1] * 2 }, by = { id: 'b', x: p.x + a[0] * 2, z: p.z + a[1] * 2 }; let top = 0, way = 0; S.live.clear(); p.hit.clear();
      for (let t = 0; t < 1.2; t += 1 / 30) { by.x += 3.5 / 30 * a[1]; by.z -= 3.5 / 30 * a[0]; S.step([by], p.x, p.z, 1 / 30); } assert.ok(!S.live.has(p), '멀리 지나갔는데 흔들림');
      for (let t = 0; t < 1.5; t += 1 / 30) { const d = Math.hypot(w.x - p.x, w.z - p.z); if (d > far) { w.x -= a[0] * 3.5 / 30; w.z -= a[1] * 3.5 / 30; } S.step([w], p.x, p.z, 1 / 30); const l = Math.hypot(p.ax, p.az); if (l > top) { top = l; way = -(p.ax * a[0] + p.az * a[1]) / l; } }
      assert.ok(top > .04 && top <= KIND[k].max + .001 && way > .9, `${k}번 물건: 기운 각 ${top.toFixed(2)}, 방향 ${way.toFixed(2)}`); for (let t = 0; t < 3; t += 1 / 30) S.step([], p.x, p.z, 1 / 30); assert.ok(!S.live.size && !p.ax && !S.n, k + '번 물건이 안 멈춤');
    }
    const many = S.all.filter(q => q.k).slice(0, 12).map((q, i) => ({ id: i, x: q.x + .3, z: q.z })); S.step(many, 0, 0, .03, 999); for (const w of many) w.x -= .1; S.step(many, 0, 0, .03, 999); assert.ok(S.live.size > MAX && S.n === MAX, '한 번에 그리는 수 ' + S.n);
  } },
];
