// 좀비 동네(걷는 맛보기) 지도와 움직임 규칙 — 서버(zt.js)·학생 폰·선생님 화면이 같이 씀
// 좌표: 세계 단위(1 = 약 4.5m). x 동쪽 +, z 남쪽 +. 지도 점(X, Y) → ((X-1090)*.15, (Y-930)*.15). 벽·걷는 칸은 구운 동네 public/img/town/town.json 의 grid
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.ZT = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const U = .15, wx = (x) => (x - 1090) * U, wz = (y) => (y - 930) * U, TAU = Math.PI * 2;
  // 속도 = 1초에 가는 거리, touch = 잡히는 거리, swR = 스위치 켜는 거리, busR = 버스에 타는 거리,
  // swMs = 혼자 스위치를 켜는 시간, lightR·lightK = 켜진 스위치 둘레 이만큼은 환해서 좀비가 이만큼 느려짐, first = 첫 좀비는 이 인원마다 한 명
  const V = { walk: 3.5, zombie: .96, rush: .1, dash: 1.95, dashMs: 340, rollCd: 6000, lungeCd: 4500, touch: .8, swR: 1.7, busR: 2.2, swMs: 7000, lightR: 13, lightK: .82, first: 5.4 };
  // 스위치가 놓일 수 있는 자리(지도 점, 이름). 출발하는 학원 앞에는 안 둠(모두 거기로 몰림). 판마다 이 가운데 몇 곳을 고름
  const SPOTS = [[1266, 950, '병원 앞'], [1283, 862, '빵집 앞'], [1214, 817, '마트 골목'], [1178, 902, '공영주차장'], [1086, 982, '세차장'], [985, 1068, '우체국 앞'], [905, 1098, '파출소 사거리'],
    [945, 728, '선부역 3번 출구'], [1322, 734, '농협 사거리'], [1444, 925, '14단지'], [1354, 1096, '12단지'], [1296, 1010, '11단지 놀이터'], [1142, 775, '볼링장 앞'], [1010, 800, '선부광장'], [1325, 1042, '11단지'], [1345, 882, '13단지'], [1225, 985, '큰길 건널목']].map(([x, y, n]) => ({ x: wx(x), z: wz(y), n }));
  // 막차가 설 수 있는 자리: 타는 곳(지도 점), 이름
  const STOPS = [[1416, 1026, '학원 앞'], [1212, 1004, '선부광장1로'], [1100, 806, '광장 앞'], [1012, 1062, '우체국 앞'], [1392, 716, '농협 사거리'], [1284, 806, '빵집 앞'], [1340, 950, '복지관 앞']].map(([x, y, n]) => ({ x: wx(x), z: wz(y), n }));
  const START = { x: wx(1440), z: wz(1040) };   // 썸어스 학원 앞 길
  /** 사람 수 → 놀이 구역(안개 벽 동그라미): 적으면 학원 둘레만, 많으면 동네 전체 */
  function zone(n) { const t = Math.max(0, Math.min(1, (n - 4) / 20)), k = (a, b) => a + (b - a) * t; return { x: +k(43, 12).toFixed(2), z: +k(9, -3).toFixed(2), r: +k(20, 56).toFixed(2) }; }
  const swCount = (n) => (n <= 5 ? 3 : n <= 9 ? 4 : 5), swOpen = () => 2;   // 스위치 모두 몇 개, 그 가운데 한 번에 전기가 들어오는 것(하나를 켜면 다음 하나가 열림)
  /** 켜진 스위치 둘레(환한 곳)인지. pos = [{x, z}] 또는 [[x, z]] */
  const bright = (pos, lit, x, z) => { for (let i = 0; i < pos.length; i++) if (lit[i]) { const p = pos[i], X = (p.x ?? p[0]) - x, Q = (p.z ?? p[1]) - z; if (X * X + Q * Q < V.lightR * V.lightR) return true; } return false; };
  const speed = (z, rush, light) => V.walk * (z ? (V.zombie + (rush ? V.rush : 0)) * (light ? V.lightK : 1) : 1);

  /** 구운 동네의 걷는 칸으로 벽 판정·길 찾기를 만듦. meta = town.json */
  function world(meta) {
    const G = meta.grid, un = (s) => (typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0))), W = un(G.walk);
    let Z = null;   // 지금 놀이 구역 {x, z, r}
    const wall = (x, z) => { const i = Math.floor((x - G.x) / G.s), j = Math.floor((z - G.z) / G.s); if (i < 0 || j < 0 || i >= G.w || j >= G.h) return 1; const k = j * G.w + i; return W[k >> 3] >> (k & 7) & 1; };
    const out = (x, z, m = .35) => Z && (x - Z.x) ** 2 + (z - Z.z) ** 2 > (Z.r - m) ** 2;
    const hit = (x, z) => wall(x, z) || out(x, z);
    /** 가까운 빈자리 */
    function free(x, z) { for (let r = 0; r < 80; r++) for (let a = 0; a < 14; a++) { const X = x + Math.cos(a / 14 * TAU) * r * .25, Q = z + Math.sin(a / 14 * TAU) * r * .25; if (!hit(X, Q) && !hit(X + .3, Q) && !hit(X - .3, Q) && !hit(X, Q + .3) && !hit(X, Q - .3)) return [X, Q]; } return [x, z]; }
    /** 벽을 따라 미끄러지며 (dx, dz) 만큼. 한 번에 멀리 가도 얇은 벽을 못 뚫게 잘게 나눔 */
    function slide(o, dx, dz) {
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .2)), a = dx / n, b = dz / n, m = Math.hypot(a, b); if (!m) return o; const ux = a / m, uz = b / m;
      for (let i = 0; i < n; i++) {
        if (!hit(o.x + a, o.z + b)) { o.x += a; o.z += b; continue; }
        const X = !hit(o.x + a, o.z), Q = !hit(o.x, o.z + b); if (X && (!Q || Math.abs(a) >= Math.abs(b)) && Math.abs(a) > m * .3) { o.x += a; continue; } if (Q && Math.abs(b) > m * .3) { o.z += b; continue; }
        // 모서리·기둥에 정면으로 걸림: 조금만 비켜서면 앞이 트이는 쪽으로 돌아 나감
        let go = 0; for (let e = .12; e < .62 && !go; e += .12) for (const s of [1, -1]) { const px = -uz * s, pz = ux * s; if (!hit(o.x + px * e, o.z + pz * e) && !hit(o.x + px * e + ux * .2, o.z + pz * e + uz * .2) && !hit(o.x + px * m, o.z + pz * m)) { o.x += px * m; o.z += pz * m; go = 1; break; } } if (!go) break;
      }
      return o;
    }
    // 길 찾기 칸(한 칸 0.5): 작은 칸 넷 가운데 둘 넘게 막히면 막힌 칸
    const NS = 2, nw = G.w / NS | 0, nh = G.h / NS | 0, S = G.s * NS, solid = new Uint8Array(nw * nh), FAR = 65535, ox = new Float32Array(nw * nh), oz = new Float32Array(nw * nh); let open = solid;   // ox·oz = 한쪽이 막힌 칸은 가운데 대신 트인 쪽으로
    for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { let c = 0; for (let b = 0; b < NS; b++) for (let a = 0; a < NS; a++) if (wall(G.x + (i * NS + a + .5) * G.s, G.z + (j * NS + b + .5) * G.s)) { c++; ox[j * nw + i] += a ? -.1 : .1; oz[j * nw + i] += b ? -.1 : .1; } solid[j * nw + i] = c > 1 || !i || !j || i === nw - 1 || j === nh - 1 ? 1 : 0; }
    const cell = (x, z) => Math.max(0, Math.min(nw - 1, Math.floor((x - G.x) / S))) + nw * Math.max(0, Math.min(nh - 1, Math.floor((z - G.z) / S))), cx = (k) => G.x + (k % nw + .5) * S + ox[k], cz = (k) => G.z + ((k / nw | 0) + .5) * S + oz[k];
    function setZone(q) { Z = q; open = solid; if (q) { open = solid.slice(); for (let k = 0; k < open.length; k++) if (out(cx(k), cz(k), .5)) open[k] = 1; } }
    const near = (x, z) => { let k = cell(x, z); if (!open[k]) return k; for (let r = 1; r < 5; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = k + a + b * nw; if (q >= 0 && q < open.length && !open[q]) return q; } return -1; };
    const D8 = [[1, 2], [-1, 2], [nw, 2], [-nw, 2], [nw + 1, 3], [nw - 1, 3], [-nw + 1, 3], [-nw - 1, 3]];
    /** 여러 자리에서 퍼지는 거리표. 값 4 = 거리 1. max 를 주면 그만큼만 */
    function field(from, max = 60000) {
      const d = new Uint16Array(open.length).fill(FAR), B = [[], [], [], []]; let left = 0;
      for (const p of from) { const k = near(p.x, p.z); if (k >= 0 && d[k]) { d[k] = 0; B[0].push(k); left++; } }
      for (let c = 0; left && c <= max; c++) { const L = B[c & 3]; B[c & 3] = []; left -= L.length; for (const k of L) { if (d[k] !== c) continue; for (let i = 0; i < 8; i++) { const q = k + D8[i][0]; if (open[q]) continue; if (i > 3) { const h = D8[i][0], v = h > 0 ? nw : -nw; if (open[k + v] || open[k + h - v]) continue; } const w = c + D8[i][1]; if (w < d[q]) { d[q] = w; B[w & 3].push(q); left++; } } } }
      return d;
    }
    const line = (x, z, X, Q) => { const n = Math.ceil(Math.hypot(X - x, Q - z) / .24); for (let i = 1; i <= n; i++) if (hit(x + (X - x) * i / n, z + (Q - z) * i / n)) return false; return true; };
    /** 거리표를 따라 내려가는 쪽 {x, z(길이 1), d(남은 거리), tx, tz}. 없으면 null */
    function down(f, x, z, steps = 9) {
      let k = near(x, z); if (k < 0 || f[k] === FAR) return null; const d = f[k] / 4, k0 = k; let best = -1, one = k;
      for (let s = 0; s < steps && f[k]; s++) { let n = k; for (let i = 0; i < 8; i++) { const h = D8[i][0], q = k + h; if (open[q] || f[q] >= f[n]) continue; if (i > 3) { const v = h > 0 ? nw : -nw; if (open[k + v] || open[k + h - v]) continue; } n = q; } if (n === k) break; k = n; if (!s) one = k; if (line(x, z, cx(k), cz(k))) best = k; else if (s > 1) break; }
      if (best < 0) best = Math.hypot(cx(k0) - x, cz(k0) - z) > .12 && line(x, z, cx(k0), cz(k0)) ? k0 : one;   // 다음 칸이 모서리에 가리면 먼저 지금 칸 가운데로
      const X = cx(best) - x, Q = cz(best) - z, m = Math.hypot(X, Q) || 1; return { x: X / m, z: Q / m, d, tx: cx(best), tz: cz(best) };
    }
    /** 도망갈 쪽 {x, z}: 갈림길마다 「좀비보다 먼저 닿을 수 있는 땅」이 얼마나 넓은지 세어 가장 넓은 쪽으로 (구석에 몰리면 옆으로 돌아 나감).
     *  goal(거리표)이 있으면 그쪽을 조금 더, last(지난 방향)와 같은 쪽을 조금 더 좋아함 */
    const seen = new Int32Array(open.length), cost = new Int16Array(open.length), root = new Int32Array(open.length); let stamp = 0;
    function flee(zf, x, z, goal, last, reach = 52) {
      const k0 = near(x, z); if (k0 < 0) return null; stamp++; const B = Array.from({ length: reach + 4 }, () => []), A = new Map(); seen[k0] = stamp; cost[k0] = 0; root[k0] = -1; B[0].push(k0);
      for (let c = 0; c <= reach; c++) for (const k of B[c]) {
        if (cost[k] !== c || root[k] === -2) continue; const m = zf[k] - c * 1.05; if (m < 1 && k !== k0) { root[k] = -2; continue; }
        if (root[k] === -1 && c >= 6) root[k] = k; if (root[k] >= 0) A.set(root[k], (A.get(root[k]) || 0) + Math.min(m, 36) + 4);
        for (let i = 0; i < 8; i++) { const q = k + D8[i][0], n = c + D8[i][1]; if (open[q] || n > reach || (seen[q] === stamp && cost[q] <= n)) continue; seen[q] = stamp; cost[q] = n; root[q] = root[k]; B[n].push(q); }
      }
      // 이웃한 갈림길은 묶어서 봄 (넓은 들판에서 한 칸 차이로 흔들리지 않게)
      const R = [...A].map(([k, v]) => { const X = cx(k) - x, Q = cz(k) - z, m = Math.hypot(X, Q) || 1; return { x: X / m, z: Q / m, v, k }; }); let b = null, bv = -1;
      for (const q of R) { let v = 0; for (const o of R) { const d = q.x * o.x + q.z * o.z; if (d > .5) v += o.v * (d - .5) * 2; } if (last) v *= 1 + .22 * (q.x * last.x + q.z * last.z); if (goal && goal[q.k] < FAR) v *= 1 + .5 * Math.max(-1, Math.min(1, (goal[k0] - goal[q.k]) / 7)); if (v > bv) { bv = v; b = q; } }
      return b && { x: b.x, z: b.z };
    }
    return { G, hit, wall, out, free, slide, field, down, flee, line, near, setZone, FAR, get zone() { return Z; }, at: (f, x, z) => { const k = near(x, z); return k < 0 ? 1e4 : f[k] / 4; } };
  }
  /** 버스가 서는 모양: 가장 가까운 큰길에 나란히. meta = town.json → {x, z, yaw} */
  function busAt(meta, i) {
    const s = STOPS[i], X = s.x / U + 1090, Y = s.z / U + 930; let b = null;
    for (const [w, l] of meta.map.r) if (w >= 20) for (let k = 1; k < l.length; k++) { const [ax, ay] = l[k - 1], [bx, by] = l[k], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy || 1))), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(X - qx, Y - qy); if (!b || d < b.d) b = { d, dx, dy, qx, qy }; }
    const m = Math.hypot(b.dx, b.dy); let nx = -b.dy / m, ny = b.dx / m; if ((b.qx - X) * nx + (b.qy - Y) * ny < 0) { nx = -nx; ny = -ny; } let ux = b.dx / m, uy = b.dy / m; if (ux * ny - uy * nx > 0) { ux = -ux; uy = -uy; }   // 문이 타는 곳을 보게
    return { x: s.x + nx * 1.75, z: s.z + ny * 1.75, yaw: Math.atan2(ux, uy), dx: ux, dz: uy };
  }
  return { U, wx, wz, V, SPOTS, STOPS, START, zone, swCount, swOpen, bright, speed, world, busAt };
});
