// 아파트 겉모습 표. 동 그림은 areas/apt.py 가 처음부터 새로 세움(town.py 의 상자 그림은 지움) → 여기는 층수·단지 색·간판만
// st = { c: 단지, k: 5(다섯 층 계단식) | 15(높은 판상형) | n(큰길 건너 새 아파트), w 벽, b 띠, a 단지 색(현관·놀이터·문주), e 옆벽, g 아랫단 }
const C = {
  11: { w: '#f3ead6', b: '#f2b48a', a: '#ef7d5c', e: '#efe4cd', g: '#d8a27c' },   // 11단지: 미색 + 살구 띠 (고래 놀이터)
  14: { w: '#f1edda', b: '#a9d3a0', a: '#4aa878', e: '#ebe8d2', g: '#a9b78e' },   // 14단지: 미색 + 연두, 박공지붕
  12: { w: '#f4f3ef', b: '#9fb6cc', a: '#e8a83a', e: '#a3b7ca', g: '#a06a4c' },   // 12단지: 흰 벽 + 회청 옆벽 + 노랑 (버섯 놀이터)
  13: { w: '#f4f3ef', b: '#8fb0cf', a: '#4a86d8', e: '#9db4ca', g: '#96604a' },   // 13단지: 흰 벽 + 회청 옆벽 + 파랑 (로켓 놀이터)
  15: { w: '#f5f1ee', b: '#c3a9d6', a: '#9a68c8', e: '#b9a8d0', g: '#8a5f58' },   // 15단지: 흰 벽 + 보라 (성 놀이터)
  9: { w: '#efe6d6', b: '#d8b490', a: '#c88a5a', e: '#e6dac4', g: '#c09a7c' }, 10: { w: '#ece8de', b: '#a8c0b8', a: '#5a9a90', e: '#e0ddd0', g: '#a89a8a' }, 1: { w: '#e4e6ee', b: '#8890b8', a: '#6a78b8', e: '#ccd0e0', g: '#8a8494' } };
const NEW = { '107w': 28, 118: 25, 119: 27, 120: 22, 121: 20, 116: 29, 117: 24, 114: 26, 113: 23, 108: 20, 109: 18, 110: 18, 111: 18, 112: 18, 101: 20, 102: 18, 103: 21, 104: 18 };   // 층수: 지도에 있는 것은 그대로, 없는 것은 같은 단지에 맞춰 정함
export const apt = (name, b) => {
  const [x, y] = b.c, c = /^1[1-5]\d\d$/.test(name) ? +name.slice(0, 2) : /^10\d\d$/.test(name) ? 10 : /^9\d\d$/.test(name) ? 9 : 1;
  const tower = c === 1 && (x < 700 && y > 800 || x > 960 && x < 1200 && y < 240 || x > 1240 && y < 330 && /^10[1-4]$/.test(name)), n = tower ? NEW[name === '107' ? '107w' : name] || 20 : b.f || (/^12\d\d$/.test(name) ? 15 : 5), k = tower ? 'n' : n > 9 ? '15' : '5';
  return { n, wall: ['plain', '#f2efe6'], win: 'none', roof: '#d9d6d0', apt: name, end: ['plain', '#eeeeee', '#eeeeee', 1], sides: [], def: { parts: [{ w: 0, win: 'none' }] }, st: { c, k, ...C[c] } };
};
const S = (t, bg, fg = '#ffffff', v = 0) => [t, bg, fg, v], DONG = { 11: [1120, 1121, 1122, 1123, 1124, 1125, 1126], 12: [1204, 1205, 1206], 13: [1301, 1302], 14: [1401, 1402, 1411, 1412, 1413, 1414, 1415], 15: [1501, 1502, 1503, 1504, 1507, 1508] };
const signs = [...Object.entries(DONG).flatMap(([c, L]) => L.map(n => S(n + '동', C[c].a))), ...Object.keys(DONG).map(c => S(c + '단지', C[c].a)), S('경비실', '#3a4a5c'), S('분리수거', '#2f9a5a'), S('관리사무소', '#2f6fc0'), S('경로당', '#c8703a'), S('자전거 보관대', '#3a86c8')];
export const look = [
  { at: [-9999, -9999], signs },
  // 15단지 관리사무소(낮은 두 층)
  { at: [1420.88, 522.28], n: 2, wall: ['tile', '#d8a888'], win: 'bay', frame: '#ffffff', roof: '#c9b8c8', trim: '#9a68c8', sides: [{ a: 93, ground: 'lobby', s: [[2, 'over', '관리사무소', '#2f6fc0', '#ffffff', .04, .6]] }, { a: 180, ground: 'lobby', s: [[1, 'over', '경로당', '#c8703a', '#ffffff', .1, .9]] }], def: { ground: 'win' } },
  // 12단지 상가: 지도에 없는 단지 안 작은 상가
  { add: 1, at: [1474, 1137], poly: [[1463.5, 1118], [1486, 1119.5], [1484, 1156], [1461.5, 1154.5]], n: 2, wall: ['tile', '#e8c49a'], win: 'bay', frame: '#ffffff', roof: '#e0b060', trim: '#e8a83a', sides: [
    { a: 183, shops: [['마트', '#e8503c', '#ffffff', 1.5, '#e8503c'], ['세탁소', '#46a7c0', '#ffffff', 1], ['미용실', '#e05a8a', '#ffffff', 1], ['분식', '#f5d63c', '#3c2b10', 1.1, '#e8a83a']], s: [[2, 'over', '피아노 학원', '#5a4fc0', '#ffffff', .04, .42], [2, 'win', '태권도', '#f4f4ee', '#c8302c', .52, .96]], v0: [['상가', '#e8a83a', '#ffffff']] },
    { a: -87, shops: [['마트', '#e8503c', '#ffffff', 1.3, '#e8503c']], s: [[2, 'over', '단지 상가', '#e8a83a', '#ffffff', .06, .94]] }], def: { ground: 'none' } },
  // 큰길 건너 낮은 건물(배경)
  { at: [434.97, 402.6], n: 2, wall: ['plain', '#ffe3a8'], win: 'sq', frame: '#ffffff', roof: '#f08a6a', trim: '#f08a6a', sides: [], def: { ground: 'win', s: [[2, 'over', '유치원', '#4aa878', '#ffffff', .1, .8]] } },
  { at: [1256.43, 355.93], n: 3, wall: ['stone', '#dcd6cc'], win: 'ribbon', frame: '#eef4f2', roof: '#c0bcb4', sides: [], def: { shops: [['마트', '#e8503c', '#ffffff', 1.4], ['약국', '#1f9d55', '#ffffff', 1], ['빵집', '#c8703a', '#ffffff', 1], ['편의점', '#2a9ad0', '#ffffff', 1], ['식당', '#c8604a', '#ffffff', 1.2]] } },
  { at: [1147.61, 226.56], n: 4, wall: ['tile', '#d8b89a'], win: 'bay', frame: '#ffffff', roof: '#b9a58a', sides: [], def: { ground: 'win' } },
  { at: [479.14, 953.78], n: 2, wall: ['panel', '#e4e6ea'], win: 'ribbon', frame: '#7f95a4', roof: '#cfd6da', sides: [], def: { shops: [['카페', '#8a6248', '#ffffff', 1], ['편의점', '#2a9ad0', '#ffffff', 1], ['부동산', '#2c86dc', '#ffffff', 1]] } },
  { at: [428.87, 812.53], n: 4, wall: ['plain', '#efe4d2'], win: 'sq', frame: '#ffffff', roof: '#d8b08a', trim: '#e0986a', sides: [], def: { ground: 'win' } },
];
