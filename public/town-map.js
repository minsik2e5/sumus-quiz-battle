// 선부동 새 맵에서 노는 게임들(좀비 동네 zt · 경찰과 도둑 cr)이 같이 쓰는 지도와 움직임 — 서버·폰·빔이 같은 파일을 읽음
// 좌표: 세계 단위(1 = 약 4.5m). x 동쪽 +, z 남쪽 +. 지도 점(X, Y) → ((X-1090)*.15, (Y-930)*.15). 벽·걷는 칸은 구운 동네 town.json 의 grid
// 동네 그림은 둘: DIR(해 질 녘, 게임이 씀)과 OLD(예전 보랏빛). 벽·걷는 칸이 한 칸도 안 다르므로(tests/26) 폰마다 다른 그림을 써도 같은 판을 함 → 해 질 녘이 버거운 폰만 OLD
// 게임마다 다른 숫자(속도·인원 비율·놀이 구역)는 여기가 아니라 zt-map.js · cr-map.js 에 둠
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.TOWN = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const U = .15, wx = (x) => (x - 1090) * U, wz = (y) => (y - 930) * U, TAU = Math.PI * 2, DIR = '/img/town3/', OLD = '/img/town2/';
  // 두 게임이 똑같이 쓰는 움직임 숫자: walk = 1초에 가는 거리, dash = 구르기·덮치기 때 몇 배, dashMs = 그 시간, touch = 잡히는 거리, body = 같은 편끼리 닿는 거리(두 몸 가운데 사이), arm = 벽에서 띄우는 만큼
  const V = { walk: 3.5, dash: 1.95, dashMs: 340, touch: .8, body: .82, arm: .17 };
  /** 이름 붙은 자리: 지도 점과 부르는 이름. 모두 걸어서 갈 수 있는 곳(테스트가 확인함). 줄 끝 숫자 = 학원 앞에서 걸어서 몇 초 */
  const PLACES = Object.fromEntries(Object.entries({
    academy: [1440, 1040, '학원 앞'], hosp: [1290, 946, '병원 앞'], bakery: [1306, 862, '빵집 앞'], bowl: [1140, 765, '볼링장 앞'], carpark: [1211, 894, '공영주차장'], carwash: [1078, 985, '세차장'], post: [978, 1088, '우체국 앞'],   // 0·9·11·21·14·19·23
    police: [850, 1058, '파출소 앞'], gateS: [905, 945, '광장 남쪽 출구'], gateN: [912, 462, '광장 북쪽 출구'], gateE: [1140, 650, '광장 동쪽 입구'], gateW: [672, 700, '광장 서쪽 입구'],   // 28·29·39·25·42
    clock: [925, 640, '시계탑'], fountain: [872, 611, '바닥분수'], stage: [862, 846, '야외무대'], maze: [840, 771, '초록 미로'], playP: [1040, 608, '광장 놀이터'], court: [738, 735, '농구장'],   // 33·36·31·34·31·39
    nonghyup: [1310, 703, '농협 사거리'], bank: [1240, 600, '은행 골목'], market: [1131, 435, '전통시장'], marketN: [1050, 352, '시장 북쪽 문'], north: [905, 255, '북쪽 사거리'],   // 18·27·34·40·46
    food: [661, 906, '먹자골목'], foodW: [590, 950, '먹자골목 끝'], nwAlley: [643, 455, '북서 골목'], west: [640, 600, '서쪽 큰길'], restW: [600, 850, '서쪽 쉼터'],   // 39·41·49·45·43
    apt11: [1268, 1062, '11단지'], apt12: [1366, 1142, '버섯 놀이터'], apt13: [1321, 842, '13단지'], apt14: [1454, 836, '14단지'],   // 10·7·12·10
  }).map(([k, [x, y, n]]) => [k, { id: k, x: wx(x), z: wz(y), n }]));
  const TOWER = { x: wx(897), z: wz(667) };   // 광장 한가운데 시계탑 기둥(걸을 수 없음)
  // 버스가 서는 자리(공개 지도의 정류장)
  const STOPS = [[1416, 1026, '학원 앞'], [1249, 955, '병원 앞'], [1197, 996, '선부광장1로'], [1397, 727, '농협 사거리'], [1064, 833, '선부광장로'], [1108, 564, '광장 동쪽'], [748, 503, '광장 북서쪽'], [824, 258, '북쪽 사거리'], [552, 936, '먹자골목'], [505, 482, '서쪽 큰길']].map(([x, y, n]) => ({ x: wx(x), z: wz(y), n }));
  const START = { x: wx(1440), z: wz(1040) }, LOOK = { x: wx(1366), z: wz(1012) };   // 대기실: 썸어스 학원 앞 길, 학원 건물

  const E8 = Array.from({ length: 8 }, (_, i) => [Math.cos(i / 8 * TAU), Math.sin(i / 8 * TAU)]);
  /** 몸끼리 부딪히기: 닿으면 말랑하게 밀리고 옆으로 미끄러짐. push(나 {x, z}, 남들 [{id, x, z}…], dt, 가려는 쪽 {x, z} 또는 null, 옮기기(o, dx, dz)) → 닿은 세기 0~1.
   *  R = 두 몸 가운데 사이 거리(잡히는 거리 V.touch 보다 짧아서 잡기에는 영향이 없음). 한 사람을 PASS 초쯤 밀고 있으면 힘이 빠져 비집고 지나감(길막기로 못 가두게) */
  const BODY = { R: .66, soft: .14, pass: .5, idle: .9 };
  /** 부딪히는 사이: 위치 소식의 표시 비트 → 편 번호. 같은 번호끼리만 밀리고 -1 은 아무와도 안 부딪힘(못 움직임·구르는 중·없음).
   *  모두에게 보이는 비트로만 정함: 숨은 좀비처럼 아직 비밀인 편은 부딪혀 봐도 티가 안 나야 함 */
  const team = (f) => (f & (16 | 32 | 64) ? -1 : f & 8);
  function bodies(o = {}) {
    const B = Object.assign({}, BODY, o), P = new Map();
    return function push(me, others, dt, want, move) {
      let hit = 0; for (const q of P.values()) q.on = 0;
      for (const w of others) {
        let nx = me.x - w.x, nz = me.z - w.z, d = Math.hypot(nx, nz); if (d > B.R + .3) continue; let p = P.get(w.id); if (!p) P.set(w.id, p = { t: 0, s: 0, on: 0 }); p.on = 1; if (d >= B.R) { if (d > B.R + .12) { p.t = Math.max(0, p.t - dt * 2); p.s = 0; } continue; }
        if (d < .01) { const a = String(w.id).length * 2.4 + dt; nx = Math.cos(a); nz = Math.sin(a); d = 1; } nx /= d; nz /= d; const into = want ? -(want.x * nx + want.z * nz) : 0;
        if (into > .3) p.t = Math.min(B.pass + .5, p.t + dt); else if (!want) p.t = Math.max(0, p.t - dt); const k = 1 - Math.min(1, Math.max(0, p.t - B.pass) / .35) * .93, deep = Math.min(1, (B.R - Math.hypot(me.x - w.x, me.z - w.z)) / B.soft); hit = Math.max(hit, deep * k);
        const v = (want ? 1.1 + 3.9 * into * (into > 0 ? 1 : 0) : B.idle) * deep * k * dt; let sx = 0, sz = 0;
        if (into > .3) { if (!p.s) { const c = want.x * -nz + want.z * nx; p.s = Math.abs(c) > .12 ? Math.sign(c) : 1; if (move) { const a = { x: me.x, z: me.z }, b = { x: me.x, z: me.z }; move(a, -nz * p.s * .5, nx * p.s * .5); move(b, nz * p.s * .5, -nx * p.s * .5); if (Math.hypot(a.x - me.x, a.z - me.z) < .3 && Math.hypot(b.x - me.x, b.z - me.z) > .3) p.s = -p.s; } } const g = 2.1 * into * deep * k * dt * p.s; sx = -nz * g; sz = nx * g; } else p.s = 0;   // 정면으로 부딪히면 트인 쪽으로 미끄러짐
        const dx = nx * v + sx, dz = nz * v + sz; if (move) move(me, dx, dz); else { me.x += dx; me.z += dz; }
      }
      for (const [k, q] of P) if (!q.on) { q.t -= dt * 2; if (q.t <= 0) P.delete(k); }
      return hit;
    };
  }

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
    /** 벽에 바짝 붙으면 살짝 밀어냄(팔이 벽에 안 들어가게). 양쪽이 다 막힌 좁은 틈에서는 서로 비겨서 가운데로 지나감 */
    function ease(o, dt, m = .10, v = 4.5) { let x = 0, z = 0; for (let i = 0; i < 8; i++) { const c = E8[i][0], s = E8[i][1]; if (wall(o.x + c * m, o.z + s * m)) { x -= c; z -= s; } } const l = Math.hypot(x, z); if (l < .5) return o; x /= l; z /= l;
      let d = 0, e = m; for (let i = 0; i < 7; i++) { const q = (d + e) / 2; if (wall(o.x - x * q, o.z - z * q)) e = q; else d = q; } const k = Math.min(m - d, dt * v); if (k > 0 && !hit(o.x + x * k, o.z + z * k)) { o.x += x * k; o.z += z * k; } return o; }
    // 길 찾기 칸(한 칸 0.5): 작은 칸 넷 가운데 둘 넘게 막히면 막힌 칸
    const NS = 2, nw = G.w / NS | 0, nh = G.h / NS | 0, S = G.s * NS, solid = new Uint8Array(nw * nh), FAR = 65535, ox = new Float32Array(nw * nh), oz = new Float32Array(nw * nh); let open = solid;   // ox·oz = 한쪽이 막힌 칸은 가운데 대신 트인 쪽으로
    for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { let c = 0; for (let b = 0; b < NS; b++) for (let a = 0; a < NS; a++) if (wall(G.x + (i * NS + a + .5) * G.s, G.z + (j * NS + b + .5) * G.s)) { c++; ox[j * nw + i] += a ? -.1 : .1; oz[j * nw + i] += b ? -.1 : .1; } solid[j * nw + i] = c > 1 || !i || !j || i === nw - 1 || j === nh - 1 ? 1 : 0; }
    const cell = (x, z) => Math.max(0, Math.min(nw - 1, Math.floor((x - G.x) / S))) + nw * Math.max(0, Math.min(nh - 1, Math.floor((z - G.z) / S))), cx = (k) => G.x + (k % nw + .5) * S + ox[k], cz = (k) => G.z + ((k / nw | 0) + .5) * S + oz[k];
    function setZone(q) { Z = q; open = solid; if (q) { open = solid.slice(); for (let k = 0; k < open.length; k++) if (out(cx(k), cz(k), .5)) open[k] = 1; } }
    /** 이 자리의 길 찾기 칸. 칸이 막혔으면(기둥 옆) 벽 너머 말고 곧장 갈 수 있는 가장 가까운 칸 */
    const near = (x, z) => {
      const k = cell(x, z); if (!open[k]) return k; let b = -1, bd = 1e9, c = -1, cd = 1e9;
      for (let r = 1; r < 5; r++) { for (let v = -r; v <= r; v++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(v)) !== r) continue; const q = k + a + v * nw; if (q < 0 || q >= open.length || open[q]) continue; const d = (cx(q) - x) ** 2 + (cz(q) - z) ** 2; if (d < cd) { cd = d; c = q; } if (d < bd && line(x, z, cx(q), cz(q))) { bd = d; b = q; } } if (b >= 0 && r > 1) return b; }
      return b >= 0 ? b : c;
    };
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
    return { G, hit, wall, out, free, slide, ease, field, down, flee, line, near, setZone, FAR, get zone() { return Z; }, at: (f, x, z) => { const k = near(x, z); return k < 0 ? 1e4 : f[k] / 4; } };
  }
  /** 버스가 서는 모양: 가장 가까운 큰길에 나란히. meta = town.json, s = {x, z} → {x, z, yaw} */
  function busAt(meta, s) {
    const X = s.x / U + 1090, Y = s.z / U + 930; let b = null;
    for (const [w, l] of meta.map.r) if (w >= 20) for (let k = 1; k < l.length; k++) { const [ax, ay] = l[k - 1], [bx, by] = l[k], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy || 1))), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(X - qx, Y - qy); if (!b || d < b.d) b = { d, dx, dy, qx, qy }; }
    const m = Math.hypot(b.dx, b.dy); let nx = -b.dy / m, ny = b.dx / m; if ((b.qx - X) * nx + (b.qy - Y) * ny < 0) { nx = -nx; ny = -ny; } let ux = b.dx / m, uy = b.dy / m; if (ux * ny - uy * nx > 0) { ux = -ux; uy = -uy; }   // 문이 타는 곳을 보게
    return { x: s.x + nx * 1.75, z: s.z + ny * 1.75, yaw: Math.atan2(ux, uy), dx: ux, dz: uy };
  }
  return { U, wx, wz, DIR, OLD, V, PLACES, TOWER, STOPS, START, LOOK, TAU, BODY, bodies, team, world, busAt };
});
