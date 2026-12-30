// node check.mjs <일거리 폴더> <town.json> — 막는 물건(기둥·나무·울타리·차…) 하나하나에 여덟 쪽에서 걸어가 부딪혀 보고, 사거리 네 갈래와 건널목이 이어지는지 확인
import fs from 'fs'; import { createRequire } from 'module'; const Z = createRequire(import.meta.url)('../../../public/zt-map.js'), [, , W, T] = process.argv, M = JSON.parse(fs.readFileSync(T)), S = JSON.parse(fs.readFileSync(W + '/lights.json')).solids, w = Z.world(M);
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
let n = 0, thru = 0, open = 0, far = 0; const bad = {};
for (const [k, P] of S) {
  if (P.length < 4) continue; const xs = P.map(p => p[0]), zs = P.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; if (cx < -39 || cx > 57 || cz < -43 || cz > 33) { far++; continue; } n++; let t = 0, tries = 0;
  const pts = [[cx, cz]]; if (k === 'line' || k === 'path') for (let i = 0; i < P.length - 1; i += 1) pts.push([(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]);
  for (const [X, Q] of pts.slice(0, 12)) for (let a = 0; a < 8; a++) { const ux = Math.cos(a * Math.PI / 4), uz = Math.sin(a * Math.PI / 4), o = { x: X + ux * 1.3, z: Q + uz * 1.3 }; if (w.hit(o.x, o.z)) continue; tries++; for (let s = 0; s < 60; s++) { w.slide(o, -ux * .06, -uz * .06); if (inside(P, o.x, o.z)) { t++; break; } } }
  if (!tries) open++; if (t) { thru++; bad[k] = (bad[k] || 0) + 1; }
}
console.log('막는 물건', n, '· 뚫린 것', thru, JSON.stringify(bad), '· 둘레가 다 막혀 못 가 본 것', open, '· 놀이 구역 밖', far);
const wp = (x, y) => [(x - 1090) * .15, (y - 930) * .15], A = wp(1403, 1011), f = w.field([{ x: A[0], z: A[1] }]); const spots = { 병원사거리: [1294, 939], 북쪽큰길: [1299, 850], 서쪽큰길: [1210, 980], 동쪽큰길: [1470, 1052], 학원골목: [1371, 1058], 북쪽샛길: [1412, 985], 병원앞보도: [1262, 940], 학원앞보도: [1375, 1003], 건너편보도: [1385, 985], '13단지안': [1420, 880], '12단지안': [1300, 1060], 솔숲: [1475, 1010] };
for (const [k, p] of Object.entries(spots)) { const [x, z] = wp(...p), d = w.at(f, x, z); console.log(d > 1e3 ? '✗' : '✓', k, d > 1e3 ? '못 감' : (d).toFixed(1)); }
let tot = 0, reach = 0; for (let x = -39; x < 57; x += .5) for (let z = -43; z < 33; z += .5) if (!w.wall(x, z)) { tot++; w.at(f, x, z) < 1e3 && reach++; } console.log('걸을 수 있는 땅 가운데 이어진 곳', (reach / tot * 100).toFixed(1) + '%');
