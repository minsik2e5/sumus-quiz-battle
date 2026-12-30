// 좀비 동네 숫자와 자리 — 서버(zt.js)·학생 폰·선생님 화면이 같이 씀. 지도·벽·길 찾기는 두 게임 공용 town-map.js (먼저 불러와야 함)
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./town-map.js')); else root.ZT = make(root.TOWN); })(typeof self !== 'undefined' ? self : this, (T) => {
  // zombie = 좀비 빠르기(사람의 몇 배), rush = 막판에 더해지는 만큼, rollCd·lungeCd = 다시 구르기·덮치기까지, swR = 스위치 켜는 거리, busR = 버스에 타는 거리,
  // swMs = 혼자 스위치를 켜는 시간, lightR·lightK = 켜진 스위치 둘레 이만큼은 환해서 좀비가 이만큼 느려짐, first = 첫 좀비는 이 인원마다 한 명
  const V = Object.assign({}, T.V, { zombie: .96, rush: .1, rollCd: 6000, lungeCd: 4500, swR: 1.7, busR: 2.2, swMs: 7000, lightR: 13, lightK: .82, first: 5.4 });
  // 스위치가 놓일 수 있는 자리. 출발하는 학원 앞에는 안 둠(모두 거기로 몰림). 판마다 놀이 구역 안에서 몇 곳을 고름
  const SPOTS = ['hosp', 'bakery', 'bowl', 'carpark', 'carwash', 'post', 'gateS', 'gateN', 'gateE', 'gateW', 'fountain', 'stage', 'playP', 'court', 'nonghyup', 'bank', 'market', 'marketN', 'food', 'foodW', 'nwAlley', 'west', 'restW', 'apt11', 'apt13', 'apt14'].map(k => T.PLACES[k]);
  const { START, STOPS } = T;
  /** 사람 수 → 놀이 구역(안개 벽 동그라미): 적으면 학원 둘레만, 많으면 동네 거의 전체. 학원 앞(출발)은 늘 안쪽 */
  function zone(n) { const t = Math.max(0, Math.min(1, (n - 4) / 20)), k = (a, b) => a + (b - a) * t; return { x: +T.wx(k(1345, 1080)).toFixed(2), z: +T.wz(k(945, 765)).toFixed(2), r: +k(26, 72).toFixed(2) }; }
  const swCount = (n) => (n <= 5 ? 3 : n <= 9 ? 4 : 5), swOpen = () => 2;   // 스위치 모두 몇 개, 그 가운데 한 번에 전기가 들어오는 것(하나를 켜면 다음 하나가 열림)
  /** 켜진 스위치 둘레(환한 곳)인지. pos = [{x, z}] 또는 [[x, z]] */
  const bright = (pos, lit, x, z) => { for (let i = 0; i < pos.length; i++) if (lit[i]) { const p = pos[i], X = (p.x ?? p[0]) - x, Q = (p.z ?? p[1]) - z; if (X * X + Q * Q < V.lightR * V.lightR) return true; } return false; };
  const speed = (z, rush, light) => V.walk * (z ? (V.zombie + (rush ? V.rush : 0)) * (light ? V.lightK : 1) : 1);

  return Object.assign({}, T, { V, SPOTS, STOPS, START, zone, swCount, swOpen, bright, speed });
});
