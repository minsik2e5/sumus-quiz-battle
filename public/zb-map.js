// 좀비 섬(맛보기) 지도와 움직임 규칙 — 서버(zb.js)·학생 폰·선생님 화면이 같이 씀
// 좌표: 섬 = 반지름 1 인 원 (x 오른쪽 +, y 화면 아래쪽 +). 그림(tools/sian/zombie/plate.py) 의 X/17, -Y/12 와 같은 자리
// 속도·닿는 거리는 '칸'(지금 퀴즈쇼 섬 반지름) 으로 적고, 섬 크기 R(칸) 로 나눠 씀: 사람이 많으면 섬이 넓어짐
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.ZB = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const LIM = 0.93;                       // 걸어 다닐 수 있는 끝
  const RATIO = 0.611;                    // 화면 세로 비율 (60도에서 내려다본 그림)
  const PLATE = { w: 44 / 17, h: 44 / 17 * 0.5625 };   // 바닥 그림 한 장이 담는 넓이 (x 반지름 단위, 세로는 화면 비율까지 곱한 값)
  // 부딪히는 것 [x, y, 반지름]: 수풀·바위·오두막
  const SOLID = [[-.63, .375, .105], [.5, -.4, .115], [.03, -.725, .1], [.69, .385, .075], [-.3, .72, .06], [.29, .715, .07],
    [.33, -.16, .06], [-.288, .325, .05], [.488, .117, .045], [-.2, -.517, .05], [-.035, .615, .042], [.19, -.86, .07], [-.52, -.77, .06]];
  const POND = { x: -.506, y: -.217, rx: .165, ry: .14, bridge: .075, slow: .55 };   // 젤리 늪: 다리 말고는 느려짐
  const LAMPS = [[-.24, -.31], [.26, -.47], [.02, .34], [-.61, .1], [.65, -.03]];         // 등불 다섯 개
  const DOCKS = [{ x: 0, y: .9, bx: 0, by: 1.1, name: '아래쪽' }, { x: -.845, y: .31, bx: -1.06, by: .4, name: '왼쪽' }, { x: .845, y: .31, bx: 1.06, by: .4, name: '오른쪽' }];
  const V = { walk: .7, zombie: .82, rush: .06, dash: 1.85, dashMs: 300, rollCd: 6000, lungeCd: 5000, touch: .088, lampR: .2, dockR: .24 };
  const radius = (n) => Math.max(1.35, Math.min(3.4, 0.5 * Math.sqrt(n)));             // 사람 수 → 섬 크기(칸)
  const inPond = (x, y) => { const dx = x - POND.x, dy = y - POND.y; return (dx / POND.rx) ** 2 + (dy / POND.ry) ** 2 < 1 && Math.abs(dx) > POND.bridge; };
  /** 섬 밖·바위 속으로 못 들어가게 고친 자리 (o.x, o.y 를 바꿈) */
  function solve(o) {
    for (const [x, y, r] of SOLID) { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy); if (d < r) { if (d < 1e-6) o.y = y + r; else { o.x = x + dx / d * r; o.y = y + dy / d * r; } } }
    const d = Math.hypot(o.x, o.y); if (d > LIM) { o.x *= LIM / d; o.y *= LIM / d; }
    return o;
  }
  /** 빠르기 (섬 반지름/초). z = 좀비로 드러난 사람, rush = 막판 */
  const speed = (R, z, rush, x, y) => V.walk * (z ? V.zombie + (rush ? V.rush : 0) : 1) * (inPond(x, y) ? POND.slow : 1) / R;
  return { LIM, RATIO, PLATE, SOLID, POND, LAMPS, DOCKS, V, radius, inPond, solve, speed };
});
