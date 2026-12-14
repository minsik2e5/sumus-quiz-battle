// 육각 격자 공용 도구 (서버 엔진 · 빔 · 폰이 똑같이 씀). 축 좌표 (q, r), 꼭짓점이 위로 뾰족한(pointy-top) 배치.
// 칸 번호(id)는 반지름 R 만 알면 누구나 같은 순서로 만든다: r 이 작은 줄부터, 줄 안에서는 q 가 작은 쪽부터.

export const HEX_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];   // 오른쪽에서 시작해 시계 반대 방향
const SQ3 = Math.sqrt(3);
const cache = new Map();

/** 반지름 R 육각 판 → { R, cells:[{id,q,r,ring}], n, nbr:[[id…]], key(q,r)→id|-1 } (같은 R 이면 캐시) */
export function hexBoard(R) {
  R = Math.max(0, Math.min(12, R | 0));
  let b = cache.get(R);
  if (b) return b;
  const cells = [], map = new Map();
  for (let r = -R; r <= R; r++) {
    for (let q = Math.max(-R, -r - R); q <= Math.min(R, -r + R); q++) {
      const id = cells.length;
      cells.push({ id, q, r, ring: hexDist(0, 0, q, r) });
      map.set(q + ',' + r, id);
    }
  }
  const key = (q, r) => { const v = map.get(q + ',' + r); return v === undefined ? -1 : v; };
  const nbr = cells.map((c) => HEX_DIRS.map(([dq, dr]) => key(c.q + dq, c.r + dr)).filter((i) => i >= 0));
  b = { R, cells, n: cells.length, nbr, key };
  cache.set(R, b);
  return b;
}

export const hexDist = (q1, r1, q2, r2) => (Math.abs(q1 - q2) + Math.abs(r1 - r2) + Math.abs(q1 + r1 - q2 - r2)) / 2;
export const cellDist = (b, a, c) => hexDist(b.cells[a].q, b.cells[a].r, b.cells[c].q, b.cells[c].r);

/** 칸 중심의 평면 좌표 (한 칸 바깥 반지름 = size). x 오른쪽, y 아래쪽 */
export function hexXY(q, r, size = 1) { return { x: size * SQ3 * (q + r / 2), y: size * 1.5 * r }; }

/** 한 칸에서 반지름 d 이내 칸들 (자기 자신 포함) */
export function within(b, id, d) {
  const out = [], c = b.cells[id];
  for (const o of b.cells) if (hexDist(c.q, c.r, o.q, o.r) <= d) out.push(o.id);
  return out;
}

/** 바깥 고리 칸을 시계 방향 순서로 (각도순). ring 이 0 이면 중앙 한 칸 */
export function ringCells(b, ring) {
  const list = b.cells.filter((c) => c.ring === ring);
  const ang = (c) => { const p = hexXY(c.q, c.r, 1); return Math.atan2(p.y, p.x); };
  return list.sort((a, c) => ang(a) - ang(c)).map((c) => c.id);
}

// ───────── 여러 층 (사라지는 땅) ─────────
// radii[0] = 맨 위층(가장 작음) … 마지막 = 맨 아래층(가장 넓음). 모든 층의 중심(0,0)이 같은 위아래 줄에 있다.
// 칸 번호는 위층부터 이어 붙인다: 전역 id = 층 시작 번호 + 그 층 안의 번호 (hexBoard 순서).
const stackCache = new Map();
export function stackBoard(radii) {
  const rs = radii.map((r) => Math.max(0, Math.min(14, r | 0)));
  const ck = rs.join(',');
  let s = stackCache.get(ck);
  if (s) return s;
  const layers = rs.map((R) => hexBoard(R));
  const off = [];
  let n = 0;
  for (const b of layers) { off.push(n); n += b.n; }
  const cells = [];
  layers.forEach((b, l) => b.cells.forEach((c) => cells.push({ id: off[l] + c.id, layer: l, q: c.q, r: c.r, ring: c.ring, lid: c.id })));
  const nbr = cells.map((c) => layers[c.layer].nbr[c.lid].map((i) => off[c.layer] + i));
  const at = (l, q, r) => { if (l < 0 || l >= layers.length) return -1; const i = layers[l].key(q, r); return i < 0 ? -1 : off[l] + i; };
  // 아래층의 같은 자리 칸 + 그 이웃 (뛰어내릴 수 있는 7칸)
  const jump = cells.map((c) => {
    if (c.layer >= layers.length - 1) return [];
    const base = at(c.layer + 1, c.q, c.r);
    if (base < 0) return [];
    return [base, ...nbr[base]];
  });
  s = { radii: rs, L: rs.length, layers, off, n, cells, nbr, jump, at, layerOf: (id) => cells[id].layer };
  stackCache.set(ck, s);
  return s;
}
export const stackDist = (s, a, b) => hexDist(s.cells[a].q, s.cells[a].r, s.cells[b].q, s.cells[b].r);
