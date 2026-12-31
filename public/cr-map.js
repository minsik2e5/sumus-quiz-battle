// 경찰과 도둑 숫자와 자리 — 서버(cr.js)·학생 폰·선생님 화면이 같이 씀. 지도·벽·길 찾기는 두 게임 공용 town-map.js (먼저 불러와야 함)
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./town-map.js')); else root.CR = make(root.TOWN); })(typeof self !== 'undefined' ? self : this, (T) => {
  const { wx, wz, TAU } = T, base = T.world;   // base = 울타리 없는 지도(화면에서는 공용 틀이 T.world 를 부르므로 아래 world 로 바꿔 끼움)
  // 빠르기는 모두 걷기(walk)의 몇 배. cop = 경찰, carry = 보석 든 도둑, guard = 감옥·아지트를 지키고 선 경찰, mist = 연막 속 경찰, rush = 막판에 경찰이 더 빨라지는 만큼
  const V = Object.assign({}, T.V, {
    cop: 1.1, carry: .9, guard: .7, mist: .45, rush: .06, rollCd: 6000, lungeCd: 4500,
    hideMs: 10000, catchMs: 1200, pickMs: 1500, pickR: 1.35, grabR: 1.15, denR: 2.3, tentR: 1.15,        // 숨는 시간 · 잡히고 감옥까지 · 보석 집기(가만히) · 집는 거리 · 떨어진 보석 줍는 거리 · 아지트에 넣는 거리 · 천막(부딪힘) 반지름
    jailR: 4.5, jailIn: 2.8, resR: 1.5, freeN: 3, breakMs: 3000, more: .4, knock: .5, safeMs: 3000, autoMs: 25000,   // 울타리 반지름 · 시계탑 화단 · 구하는 자리(울타리 바깥 폭) · 한 번에 풀리는 수 · 혼자 여는 시간 · 한 명 더마다 · 두드리기로 더해지는 최대 · 풀린 뒤 안 잡힘 · 저절로 풀림
    guardR: 7, guardMs: 3000, guardOff: 6000, whistleCd: 12000, whistleR: 16, whistleMs: 3000, smokeMs: 2500, smokeR: 3, pingMs: 2000,
    cops: 3.6, jewels: .5, jewelMax: 10, goal: .54, goalFew: 3.4, goalN: { 3: 8, 4: 13, 5: 17, 6: 11, 7: 14, 8: 16, 9: 12, 10: 17, 11: 19 }, near: 3, nearCd: 5000, see: 24,   // 경찰은 이 인원마다 한 명 · 한 번에 열리는 보석(도둑 수의 몇 배) · 목표를 정하는 숫자 둘(아래 goal) · 아슬아슬 거리 · 경찰 봇이 트인 곳에서 도둑을 알아보는 거리
  });
  // 감옥 마당: 시계탑 둘레. 남서쪽에 지하철 입구가 바짝 붙어 있어 가운데를 북동쪽으로 조금 비켜 잡음
  const TOWER = T.TOWER, JAIL = { x: +(TOWER.x + .5).toFixed(2), z: +(TOWER.z - 1.2).toFixed(2), r: V.jailR };
  // 문 네 곳(각도, 0 = 남쪽 z+, 시계 반대로 x+). 지하철 입구(-25도) 쪽은 비켜 둠
  const GATES = [.75, 2.3, 3.85, 5.1].map(a => ({ a, x: JAIL.x + Math.sin(a) * JAIL.r, z: JAIL.z + Math.cos(a) * JAIL.r }));
  const out = (a, r) => ({ x: JAIL.x + Math.sin(a) * r, z: JAIL.z + Math.cos(a) * r });

  // 보석·아지트 자리: 이름 붙은 자리(town-map.js) + 광장 안 몇 곳. 판마다 놀이 구역 안에서 서로 먼 곳을 고름
  const at = (x, z, n) => ({ x, z, n }), P = T.PLACES;
  const SPOTS = ['hosp', 'bakery', 'bowl', 'carpark', 'carwash', 'post', 'gateS', 'gateN', 'gateE', 'gateW', 'stage', 'maze', 'playP', 'court', 'nonghyup', 'bank', 'market', 'marketN', 'north', 'food', 'foodW', 'nwAlley', 'west', 'restW'].map(k => P[k]).concat([
    at(-44.3, -33.3, '정자 옆'), at(-44.3, -47.4, '꽃밭 옆'), at(-22.9, -57.6, '덩굴 쉼터'), at(-1.8, -8.4, '남동쪽 상가'), at(-56.6, -64.5, '포장마차 앞'), at(-3.2, -63.3, '북동쪽 건널목'), at(-60.3, -13, '꽃집 앞'), at(-8.2, -16.2, '물결 마당')]);
  const COPS = P.police;   // 경찰이 10초 기다리는 곳
  // 도둑이 흩어져 시작하는 곳(광장 둘레)
  const HIDES = ['gateN', 'gateE', 'gateW', 'maze', 'playP', 'court', 'stage', 'fountain'].map(k => P[k]).concat(SPOTS.slice(24, 27));
  const TINT = ['#ff5c8a', '#3fb6ff', '#ffd23f', '#49dc8b', '#b57bff', '#ff8f3f'];   // 보석 색

  /** 사람 수 → 놀이 구역 동그라미: 적으면 파출소와 광장만, 많으면 동네 거의 전체 */
  function zone(n) { const t = Math.max(0, Math.min(1, (n - 5) / 21)), k = (a, b) => +(a + (b - a) * t).toFixed(2); return { x: k(-29, -22), z: k(-17, -38), r: k(42, 74) }; }
  const cops = (n) => Math.max(1, Math.min(n - 1, Math.round(n / V.cops)));
  const jewels = (robbers) => Math.max(3, Math.min(V.jewelMax, Math.round(robbers * V.jewels)));
  /** 날라야 할 보석 수. 경찰 한 명이 맡을 도둑이 많을수록, 놀이 구역이 좁을수록(사람이 적을수록) 많이. k = 지난 판 결과로 맞춘 배수 */
  const goal = (robbers, cops, sec = 180, k = 1) => { const n = robbers + cops, few = n - robbers === Math.max(1, Math.round(n / V.cops)) && V.goalN[n];   // 작은 반은 경찰이 한 명 늘 때마다 식이 널뛰어서(5명 20개 → 6명 9개) 봇으로 잰 표를 씀
    return Math.max(3, Math.min(60, Math.round((few || robbers * robbers / Math.max(1, cops) * (V.goal + V.goalFew / n)) * sec / 180 * k))); };
  /** 지금 빠르기. q = {cop, jw 보석 듦, slow 한곳을 지킴, mist 연막 속, rush 막판} */
  const speed = (q) => V.walk * (q.cop ? (V.cop + (q.rush ? V.rush : 0)) * (q.slow ? V.guard : 1) * (q.mist ? V.mist : 1) : q.jw ? V.carry : 1);

  const fromJail = (x, z) => Math.hypot(x - JAIL.x, z - JAIL.z), fromTower = (x, z) => Math.hypot(x - TOWER.x, z - TOWER.z);
  /** 감옥 마당 안(걸을 수 있는 곳)인지 */
  const inYard = (x, z, m = .4) => fromJail(x, z) <= JAIL.r - m + .02 && fromTower(x, z) >= V.jailIn - .02;
  /** 감옥 안에서 (dx, dz) 만큼 걷기: 울타리와 화단에 부딪히면 따라 미끄러짐 */
  function yard(o, dx, dz) {
    let x = o.x + dx, z = o.z + dz;
    for (let k = 0; k < 4; k++) {
      let d = fromJail(x, z), m = JAIL.r - .4; if (d > m) { x = JAIL.x + (x - JAIL.x) / d * m; z = JAIL.z + (z - JAIL.z) / d * m; }
      d = fromTower(x, z); if (d < V.jailIn) { const a = d > .01 ? 1 / d : 0; x = TOWER.x + (a ? (x - TOWER.x) * a : 1) * V.jailIn; z = TOWER.z + (z - TOWER.z) * a * V.jailIn; }
    }
    o.x = x; o.z = z; return o;
  }
  /** 잡힌 순서 k 번째가 설 마당 안 자리 (북동쪽 넓은 곳부터 부채꼴로) */
  function cell(k) { const a = 2.75 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .36, o = { x: TOWER.x, z: TOWER.z }, r = 3.35 + (k % 3) * .55; return yard(o, Math.sin(a) * r, Math.cos(a) * r); }

  // 동네에 감옥 울타리를 벽으로 더한 지도. 갇힌 사람(o.jail)만 마당 안을 걸음
  const memo = new Map();
  function fenced(meta) {
    let q = memo.get(meta); if (q) return q; const G = meta.grid, node = typeof Buffer !== 'undefined', b = node ? new Uint8Array(Buffer.from(G.walk, 'base64')) : Uint8Array.from(atob(G.walk), c => c.charCodeAt(0));
    const R = JAIL.r + .3, i0 = Math.floor((JAIL.x - R - G.x) / G.s), i1 = Math.ceil((JAIL.x + R - G.x) / G.s), j0 = Math.floor((JAIL.z - R - G.z) / G.s), j1 = Math.ceil((JAIL.z + R - G.z) / G.s);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (fromJail(G.x + (i + .5) * G.s, G.z + (j + .5) * G.s) < R) { const k = j * G.w + i; b[k >> 3] |= 1 << (k & 7); }
    let walk; if (node) walk = Buffer.from(b).toString('base64'); else { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); walk = btoa(s); }
    q = Object.assign({}, meta, { grid: Object.assign({}, G, { walk }) }); memo.set(meta, q); return q;
  }
  /** 감옥 울타리 + 아지트 천막(w.dens = [{x, z}], 판마다 바뀜)에 부딪히는 지도 */
  function world(meta) {
    const w = base(fenced(meta)), slide = w.slide; w.dens = [];
    w.slide = (o, dx, dz) => { if (o.jail) return yard(o, dx, dz); slide(o, dx, dz); for (const d of w.dens) { const x = o.x - d.x, z = o.z - d.z, e = Math.hypot(x, z); if (e < V.tentR && e > .01) { const X = d.x + x / e * V.tentR, Z = d.z + z / e * V.tentR; if (!w.wall(X, Z)) { o.x = X; o.z = Z; } } } return o; };
    return w;
  }

  return Object.assign({}, T, { V, JAIL, GATES, SPOTS, COPS, HIDES, TINT, TAU, zone, cops, jewels, goal, speed, inYard, fromJail, yard, cell, out, world });
});
