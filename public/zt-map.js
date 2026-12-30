// 좀비 동네 숫자와 자리 — 서버(zt.js)·학생 폰·선생님 화면이 같이 씀. 지도·벽·길 찾기는 두 게임 공용 town-map.js (먼저 불러와야 함)
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./town-map.js')); else root.ZT = make(root.TOWN); })(typeof self !== 'undefined' ? self : this, (T) => {
  const V = Object.assign({}, T.V, {
    // 빠르기(걷는 사람의 몇 배): zombie 좀비 [혼자일 때, 모두 좀비일 때](늘어날수록 느려져 끝까지 팽팽하게) · few 사람이 적은 방(5명)의 좀비에게 더해지고 many 많은 방(30명)에서 빠지는 만큼 · rush 마지막 30초와 막차 때 좀비에게 더해지는 만큼(hungry 는 오래 못 잡아 배고플 때, 둘이 겹치지는 않음) · lightK 환한 곳의 좀비 · missK 덮치기가 빗나간 좀비 · lastK 마지막 생존자 · colaK 음료
    zombie: [1.04, .87], few: .05, many: .01, rush: .1, hungry: .08, lightK: .82, missK: .5, lastK: 1.1, colaK: 1.25,
    // 거리: swR 스위치 켜기 · boxR 전기함에 부딪히는 반지름 · busR 버스 타기 · lightR 켜진 스위치가 비추는 둘레 · itemR 물건 줍기 · cureR 해독제가 닿는 곳 · nearIn·nearOut 아슬아슬(이 안에 들어갔다가 이 밖으로 벗어나면) · preyR 좀비 폰이 사람을 알아채는 곳
    swR: 1.7, boxR: .95, busR: 2.2, lightR: 13, itemR: 1.3, cureR: 4.5, nearIn: 3, nearOut: 4.6, preyR: 26,
    // 시간(ms): 다시 구르기·덮치기 · 혼자 스위치 켜기 [5명일 때, 24명일 때](사람이 많으면 여럿이 붙어서 금방 켜짐) · 빗나간 뒤 느린 동안 · 음료 힘 · 되살아난 뒤 안 잡히는 동안 · 아슬아슬 다시 받기까지 · 아무도 못 잡으면 배고픈 좀비(빨라지고 화살표가 멀리까지)가 되기까지 [6명까지, 18명부터] · 마지막 몇 초
    rollCd: 6000, lungeCd: 4500, swMs: [9000, 14000], missMs: 1000, colaMs: 5000, safeMs: 3000, nearCd: 5000, hungryMs: [18000, 22000], rushMs: 30000,
    rushSw: 1.6,   // 마지막 30초에는 스위치도 이만큼 빨리 켜짐
    first: 6.2,    // 첫 좀비는 이 인원마다 한 명
    need: [[1, 2], [2, 3], [4, 4], [7, 5], [12, 6], [16, 7], [99, 8]],   // [사람 몇 명까지, 켤 스위치 수]
    zone: [[1345, 945, 26], [1110, 790, 64]],   // 놀이 구역 동그라미(지도 점 x, y, 반지름): 4명일 때 → 24명일 때. 학원 앞(출발)은 늘 안쪽
    cureAt: 25000, colaGap: 16000,   // 해독제가 나타나는 때(공개 뒤) · 음료를 주운 뒤 다음 음료까지
  });
  // 스위치가 놓일 수 있는 자리. 출발하는 학원 앞에는 안 둠(모두 거기로 몰림). 판마다 놀이 구역 안에서 몇 곳을 고름
  const SPOTS = ['hosp', 'bakery', 'bowl', 'carpark', 'carwash', 'post', 'gateS', 'gateN', 'gateE', 'gateW', 'fountain', 'stage', 'playP', 'court', 'nonghyup', 'bank', 'market', 'marketN', 'food', 'foodW', 'nwAlley', 'west', 'restW', 'apt11', 'apt12', 'apt13', 'apt14'].map(k => T.PLACES[k]);
  // 물건(해독제·음료)이 놓일 수 있는 자리: 스위치가 없는 곳 가운데서 고름
  const ITEMS = [...SPOTS, ...['clock', 'maze', 'police'].map(k => T.PLACES[k])];
  const { START, STOPS } = T, ramp = (n, a, b) => Math.max(0, Math.min(1, (n - a) / (b - a)));
  /** 사람 수 → 놀이 구역(안개 벽 동그라미): 적으면 학원 둘레만, 많으면 광장과 시장까지 */
  function zone(n) { const t = ramp(n, 4, 24), k = (i) => V.zone[0][i] + (V.zone[1][i] - V.zone[0][i]) * t; return { x: +T.wx(k(0)).toFixed(2), z: +T.wz(k(1)).toFixed(2), r: +k(2).toFixed(2) }; }
  /** 동네에 있는 사람 h 명이 켜야 하는 스위치 수. 판 중간에 사람이 줄면 이 값으로 줄어듦 */
  const swNeed = (h) => V.need.find(q => h <= q[0])[1], swOpen = (n) => (n < 24 ? 2 : 3);   // swOpen = 한 번에 전기가 들어와 있는 곳(하나를 켜면 다음 하나가 열림)
  const swMs = (n) => V.swMs[0] + (V.swMs[1] - V.swMs[0]) * ramp(n, 5, 24);
  const hungryMs = (n) => V.hungryMs[0] + (V.hungryMs[1] - V.hungryMs[0]) * ramp(n, 6, 18);
  const colaCount = (n) => Math.min(4, Math.ceil(n / 8)), cureCount = (n) => (n < 16 ? 1 : 2);   // 한 번에 놓인 음료 · 한 판에 나오는 해독제
  /** 켜진 스위치 둘레(환한 곳)인지. pos = [{x, z}] 또는 [[x, z]] */
  const bright = (pos, lit, x, z) => { for (let i = 0; i < pos.length; i++) if (lit[i]) { const p = pos[i], X = (p.x ?? p[0]) - x, Q = (p.z ?? p[1]) - z; if (X * X + Q * Q < V.lightR * V.lightR) return true; } return false; };
  /** 좀비 z 명, 사람 h 명일 때 좀비 빠르기 */
  const zombieK = (z, h) => V.zombie[0] + (V.zombie[1] - V.zombie[0]) * z / Math.max(1, z + h) + V.few * ramp(z + h, 18, 5) - V.many * ramp(z + h, 18, 30);
  /** 지금 빠르기. z 좀비인지, o = { k(zombieK 값), rush, hungry, light, slow(빗나감) } 좀비 · { last, cola } 사람 */
  const speed = (z, o = {}) => V.walk * (z ? ((o.k || V.zombie[0]) + (o.rush ? V.rush : o.hungry ? V.hungry : 0)) * (o.light ? V.lightK : 1) * (o.slow ? V.missK : 1) : (o.last ? V.lastK : 1) * (o.cola ? V.colaK : 1));
  // 위치 소식의 표시 비트 (1·2·8·16·32·64·128 은 두 게임 공용, docs/town-games.md)
  const F = { CURE: 256, COLA: 512, FAST: 1024, SAFE: 2048, SLOW: 4096 };   // 해독제를 들고 있음 · 음료를 들고 있음 · 음료를 마셔 빠름 · 되살아나 안 잡힘 · 빗나가 비틀거림

  /** 스위치 전기함(w.boxes = [[x, z] 또는 {x, z}], 판마다 바뀜)에 부딪히는 지도 */
  const base = T.world;   // 화면이 TOWN.world 를 이것으로 바꿔 끼우므로 원래 것을 잡아 둠
  function world(meta) {
    const w = base(meta), slide = w.slide; w.boxes = [];
    w.slide = (o, dx, dz) => { slide(o, dx, dz); for (const q of w.boxes) { const X = q.x ?? q[0], Z = q.z ?? q[1], x = o.x - X, z = o.z - Z, e = Math.hypot(x, z); if (e < V.boxR && e > .01) { const a = X + x / e * V.boxR, b = Z + z / e * V.boxR; if (!w.wall(a, b)) { o.x = a; o.z = b; } } } return o; };
    return w;
  }

  return Object.assign({}, T, { world, V, F, SPOTS, ITEMS, STOPS, START, zone, swNeed, swOpen, swMs, hungryMs, colaCount, cureCount, bright, zombieK, speed });
});
