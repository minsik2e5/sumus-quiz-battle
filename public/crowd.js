// SUMUS ISLAND — 자연스러운 무리 자리 (선생님 화면: 눈치게임·반응속도). 그리는 자리만 정한다. 서버·판정과 상관없음
// 반듯한 줄 대신 앞뒤·좌우로 조금씩 어긋나고 서로 조금 다른 쪽을 보게 세우되, 아래 세 가지는 꼭 지킨다:
//   ① 이름표가 남의 얼굴을 안 가림  ② 이름표끼리 안 겹침  ③ 앞사람 몸이 뒷사람 얼굴을 안 가림 (안 되면 캐릭터를 조금씩 줄여 다시)
// 자리는 key(판 번호 등)·사람 목록이 바뀔 때만 한 번 계산(40명 약 50ms, 20명 약 10ms)하고 그동안은 고정. 같은 사람들이면 늘 같은 자리(새로고침해도)
//   const C = CROWD.create();
//   const S = C.seats(key, people, o);   → Map(id → { x, z, yaw, room })  +  S.U = 캐릭터 키(바닥 칸)
//     people = [{ id, w: 이름표 폭(px), low: 얼굴이 낮은 동물(토끼) }]
//     o = { pj(x, y, z) → {x, y, s} 화면 자리(px), U: 바라는 키, min: 가장 작은 키, rows: 줄 수, z: [뒤, 앞], half(z) → 그 깊이에서 서도 되는 반너비,
//           label: [윗변 = 발에서 키의 몇 배 위, 높이 px], split: 가운데 비워 둘 반너비(두 무리), gap: 사람 사이 가장 넓은 간격(키의 배수),
//           spots: [[x, z]…] 무리마다 맨 앞줄 가운데 (반응속도의 매트. 주면 rows·z 대신 매트마다 7명까지 모여 섬, pitch = 줄 사이),
//           block: [[x0, y0, x1, y1]] 가리면 안 되는 화면 자리, from(id) → [x, z] 지난 자리 (가까운 자리로 옮기게) }
window.CROWD = (() => {
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const SPOT = [[], [1], [2], [1, 2], [2, 2], [2, 3], [3, 3], [2, 3, 2]];
  function solve(people, o, U, seed, pad, jit, warm) {   // pad = 얼굴 둘레에 더 두는 여유 (키의 배수). 자리가 넉넉하면 귀·모자까지 안 가리게
    const n = people.length, R = rng(seed), spots = o.spots, rows = spots ? 1 : Math.min(n, o.rows), [zb, zf] = o.z, sp = o.split || 0, lab = o.label;
    // 1) 바탕 자리: 벽돌처럼 엇갈린 줄 + 흔들림. 가운데 줄이 넓은 타원 무리
    const zs = Array.from({ length: rows }, (_, r) => (rows === 1 ? (zb + zf) / 2 : zb + (zf - zb) * r / (rows - 1))), pitch = spots ? o.pitch : rows > 1 ? (zf - zb) / (rows - 1) : (zf - zb);
    const wd = zs.map((z) => Math.max(0.1, o.half(z) - sp)), tot = wd.reduce((a, b) => a + b, 0), cnt = wd.map((w) => Math.floor(n * w / tot));
    for (let i = 0, d = n - cnt.reduce((a, b) => a + b, 0); i < d; i++) cnt[(rows - 1 - i % rows + rows) % rows]++;
    const seats = [];
    if (spots) spots.forEach(([cx, cz], q) => {   // 매트마다 한 무리 (뒤 → 앞 줄 인원)
      const m = Math.floor(n / spots.length) + (q < n % spots.length ? 1 : 0), L = SPOT[m] || SPOT[7], g = U * (o.gap || 1.5);
      L.forEach((c, r) => { const eq = r ? L[r - 1] === c : L[1] === c; for (let j = 0; j < c; j++) seats.push({ x: cx + ((j - (c - 1) / 2) + (eq ? (r % 2 ? 0.2 : -0.2) : 0) + (R() - 0.5) * 0.4 * jit) * g, z: cz - (L.length - 1 - r + (R() - 0.5) * 0.5 * jit + (c === 3 && j === 1 ? -0.12 : 0)) * pitch }); });
    }); else cnt.forEach((c, r) => {
      const g = Math.min(2 * wd[r] / Math.max(1, c), U * (o.gap || 1.5)), sh = rows > 1 && c > 1 ? (r % 2 ? 0.22 : -0.22) * g : 0;
      for (let j = 0; j < c; j++) {
        let x = (j - (c - 1) / 2) * g + sh; if (sp) x += (x < 0 || (x === 0 && r % 2) ? -1 : 1) * sp;
        const y = 1 - (x / (o.half(zs[r]) + 0.01)) ** 2;
        seats.push({ x: x + (R() - 0.5) * 0.55 * jit * g, z: zs[r] + (R() - 0.5) * 0.8 * jit * pitch - (r === rows - 1 ? (1 - y) * 0.3 * pitch : 0) });
      }
    });
    for (const s of seats) { s.bx = s.x; s.bz = s.z; }
    // 2) 누가 어느 자리로: 지난 자리에서 가까운 곳으로 (판이 바뀔 때 서로 가로지르지 않게)
    const left = seats.slice(), P = people.map((p, i) => ({ p, i, from: o.from && o.from(p.id) })), A = new Array(n);
    for (const q of P) { let b = 0; if (q.from) { let bd = 1e9; left.forEach((s, k) => { const d = (s.x - q.from[0]) ** 2 + 2 * (s.z - q.from[1]) ** 2; if (d < bd) { bd = d; b = k; } }); } else b = Math.floor(R() * left.length); A[q.i] = left.splice(b, 1)[0]; }
    if (warm) A.forEach((s, i) => { s.x = s.bx = warm[i].x; s.z = s.bz = warm[i].z; });   // 앞 시도에서 거의 다 풀린 자리에서 이어서 (조금 작게)
    // 3) 조금씩 밀어 보며 가림을 없앰. 한 사람 = 숫자 17개: 발 x·y, 키, 얼굴 x0·y0·x1·y1, 이름표 x0·y0·x1·y1, 몸 x0·y0·x1·y1, 1/얼굴 넓이, 안 씀
    const K = 17, D = new Float64Array(n * K), T = new Float64Array(K), block = o.block || [];
    function box(a, k, x, z, i) {
      const q = o.pj(x, 0, z), h = U * q.s, p = people[i], w = p.w / 2 + 2 + pad * h / 2, m = pad * h, lw = p.low;
      a[k] = q.x; a[k + 1] = q.y; a[k + 2] = h; a[k + 3] = q.x - (lw ? 0.23 : 0.30) * h - m; a[k + 4] = q.y - (lw ? 0.60 : 0.80) * h - m; a[k + 5] = q.x + (lw ? 0.23 : 0.30) * h + m; a[k + 6] = q.y - (lw ? 0.20 : 0.26) * h + m / 2;
      a[k + 7] = q.x - w; a[k + 8] = q.y - lab[0] * h; a[k + 9] = q.x + w; a[k + 10] = q.y - lab[0] * h + lab[1] + 2; a[k + 11] = q.x - 0.34 * h; a[k + 12] = q.y - (lw ? 0.70 : 0.86) * h; a[k + 13] = q.x + 0.34 * h; a[k + 14] = q.y - 0.06 * h; a[k + 15] = 1 / (0.30 * h * h);
    }
    const lap = (a, p, b, q) => { const w = Math.min(a[p + 2], b[q + 2]) - Math.max(a[p], b[q]); if (w <= 0) return 0; const h = Math.min(a[p + 3], b[q + 3]) - Math.max(a[p + 1], b[q + 1]); return h > 0 ? w * h : 0; };
    function hard(a, k, i) {   // 이 사람이 만드는 가림의 합
      let c = 0;
      for (let j = 0, q = 0; j < n; j++, q += K) {
        if (j === i || Math.max(a[k + 9], a[k + 13]) < Math.min(D[q + 7], D[q + 11]) || Math.min(a[k + 7], a[k + 11]) > Math.max(D[q + 9], D[q + 13]) || a[k + 10] < D[q + 4] - 1 && a[k + 14] < D[q + 4] || D[q + 10] < a[k + 4] - 1 && D[q + 14] < a[k + 4]) continue;
        c += (lap(a, k + 7, D, q + 3) + lap(a, k + 3, D, q + 7)) * 6 + lap(a, k + 7, D, q + 7) * 6 + (a[k + 1] > D[q + 1] ? lap(a, k + 11, D, q + 3) : lap(D, q + 11, a, k + 3)) * 3;
      }
      for (const b of block) c += (lap(a, k + 3, b, 0) + lap(a, k + 7, b, 0)) * 6;
      return c * a[k + 15];
    }
    const soft = (x, z, s) => {   // 바탕 자리에서 멀어질수록, 서도 되는 곳을 벗어날수록 나쁨
      const out = Math.max(0, Math.abs(x) - o.half(z)) + Math.max(0, zb - 0.35 * pitch - z) + Math.max(0, z - zf - 0.12 * pitch) + (sp ? Math.max(0, sp * 0.75 - Math.abs(x)) : 0);
      return (spots ? 0.05 : 0.012) * ((x - s.bx) ** 2 + (z - s.bz) ** 2) / (U * U) + out * 8;
    };
    A.forEach((s, i) => box(D, i * K, s.x, s.z, i));
    const RUN = n > 24 ? 110 : 160;
    for (let r = 0; r < RUN; r++) {
      let busy = 0; const hot = 1 - r / RUN;
      for (let i = 0; i < n; i++) {
        const s = A[i], k = i * K, h = hard(D, k, i); if (h < 0.004 && soft(s.x, s.z, s) < 0.3) continue; busy++;
        let was = h + soft(s.x, s.z, s);
        for (let t = 0; t < 4; t++) {
          const st = t ? 0.2 + 1.6 * hot * R() : 0.15, x = s.x + (R() - 0.5) * U * st * 2, z = s.z + (R() - 0.5) * U * st * 2; let now = soft(x, z, s); if (now >= was) continue;
          box(T, 0, x, z, i); now += hard(T, 0, i); if (now < was) { s.x = x; s.z = z; D.set(T, k); was = now; }
        }
      }
      if (!busy) break;
      if (r === 45) { let q = 0; for (let i = 0; i < n; i++) q += hard(D, i * K, i); if (q > n * 0.2) break; }   // 자리가 모자라면 일찍 그만두고 다음 크기로
    }
    let bad = 0; A.forEach((s, i) => { bad += hard(D, i * K, i) + Math.max(0, soft(s.x, s.z, s) - 0.3); });
    // 4) 바라보는 쪽: 카메라(가운데)를 보되 저마다 조금 다르게
    A.forEach((s) => { s.yaw = -s.x * (o.turn == null ? 0.055 : o.turn) + (R() - 0.5) * 0.7; });
    return { A, bad: bad / 2 };
  }

  const TRY = [[0.12, 1, 1], [0.10, 0.95, 1], [0.06, 1, 1], [0.05, 0.94, 0.9], [0.02, 0.94, 0.8], [0.02, 0.88, 0.7], [0, 0.88, 0.6], [0, 0.84, 0.5], [0, 0.80, 0.4], [0, 0.76, 0.3], [0, 0.72, 0.3]];   // [얼굴 둘레 여유, 크기, 흩어짐]
  function create() {
    let key = '', ids = new Set(), last = null;
    return {
      seats(k, people, o) {
        // 판 도중에 나간 사람이 있어도 남은 사람 자리는 그대로. 새 사람이 오거나 판이 바뀌면 다시
        if (last && k === key && people.every((p) => ids.has(p.id))) return last;
        key = k; ids = new Set(people.map((p) => p.id));
        const sd = hash(people.map((p) => p.id).join() + '|' + k); let best = null, warm = null, U; const n = people.length;
        for (let g = 0; g < 2 && !(best && best.bad < 0.1); g++) for (const [pad, sc, jit] of (n > 24 ? TRY.slice(2) : TRY)) {   // 여유 있게 → 안 되면 조금 좁게 → 캐릭터를 조금 작게 → 덜 흩어지게
          U = Math.max(o.min, o.U * sc); const r = solve(people, o, U, sd + g * 104729 + Math.round(sc * 1000) + Math.round(pad * 7919), pad, jit, warm); r.U = U; r.pad = pad; warm = r.bad < n * 0.1 ? r.A : null; if (!best || r.bad < best.bad - 0.02 || pad < best.pad) best = r;
          if (r.bad < 0.04) break;
        }
        last = new Map(people.map((p, i) => [p.id, best.A[i]])); last.U = best.U; last.bad = best.bad; last.pad = best.pad;
        return last;
      },
      reset() { key = ''; last = null; },
    };
  }
  return { create };
})();
