// 이름표 비켜서기 (섬 대기실): 캐릭터가 모여도 이름표끼리 겹치지 않게 위·옆으로 비켜 세운다. sumus-island 의 tags.js 를 DOM 이름표용으로 줄인 것.
//   매 프레임: begin({ bounds }) → add(id, { x, top, w, h, r }) … → solve() 뒤 each(e → e.ox, e.oy) 로 자리를 읽는다. 그리는 일은 부르는 쪽이 한다.
//   (x, top) = 머리 꼭대기, w·h = 이름표 크기, r = 머리 반너비(얼굴을 덜 가리게). 0.1초마다 정하고, 지금 자리가 괜찮으면 그대로 둔다.
const hit = (x, y, w, h, b, m) => x < b[0] + b[2] + m && x + w + m > b[0] && y < b[1] + b[3] + m && y + h + m > b[1];
const area = (x, y, w, h, b) => Math.max(0, Math.min(x + w, b[0] + b[2]) - Math.max(x, b[0])) * Math.max(0, Math.min(y + h, b[1] + b[3]) - Math.max(y, b[1]));
const DX = [0, .3, -.3, .6, -.6, .95, -.95, 1.35, -1.35, 1.9, -1.9];
export function createTags() {
  const st = new Map(); let list = [], bounds = null, lastSolve = 0, lastT = 0;
  function solve(now) {
    const order = list.slice().sort((a, b) => (Math.abs(b.top - a.top) > 6 ? b.top - a.top : a.x - b.x) || (a.id < b.id ? -1 : 1));
    const heads = list.map(e => [e.x - e.r * .62, e.top + e.r * .25, e.r * 1.24, e.r, e]), put = [];
    const cost = (e, ox, oy) => {
      const w = e.w, h = e.h, x = e.x + ox - w / 2, y = e.top + oy - h;
      let c = Math.abs(oy) + Math.abs(ox) * .85;
      if (bounds) c += 60 * (Math.max(0, bounds[0] - x) + Math.max(0, x + w - bounds[2]) + Math.max(0, bounds[1] - y) + Math.max(0, y + h - bounds[3]));   // 칸 밖은 비싸게
      for (const b of put) if (hit(x, y, w, h, b, 1.5)) c += 4000 + area(x, y, w, h, b) * 40;
      for (const b of heads) if (b[4] !== e) { const a = area(x, y, w, h, b); if (a) c += a * .1; }
      return c;
    };
    for (const e of order) {
      const step = e.h + 2, cur = cost(e, e.tx, e.ty); let best = 1e12, bx = 0, by = 0;
      for (let k = 0; k <= 8; k++) { if (k * step > best) break; for (const d of DX) { if (k * step + Math.abs(d) * e.w * .85 > best) continue; const c = cost(e, d * e.w, -k * step); if (c < best) { best = c; bx = d * e.w; by = -k * step; } } }
      const keep = cur < 1500 && !(cur - best > step * .9 && now - e.at > 600);
      if (!keep && (Math.abs(bx - e.tx) > .5 || Math.abs(by - e.ty) > .5)) { e.tx = bx; e.ty = by; e.at = now; }
      if (e.fresh) { e.dx = e.tx; e.dy = e.ty; e.fresh = false; }
      put.push([e.x + e.tx - e.w / 2, e.top + e.ty - e.h, e.w, e.h]);
    }
  }
  return {
    begin(o = {}) { list = []; bounds = o.bounds || null; },
    add(id, o) {
      let e = st.get(id); if (!e) st.set(id, e = { id, dx: 0, dy: 0, tx: 0, ty: 0, at: 0, fresh: true });
      Object.assign(e, o); list.push(e); return e;
    },
    solve(now) {
      if (now - lastSolve > 100 || list.some(e => e.fresh)) { solve(now); lastSolve = now; }
      const k = 1 - Math.exp(-Math.min(.1, (now - (lastT || now)) / 1000) * 13); lastT = now;
      for (const e of list) { e.dx += (e.tx - e.dx) * k; e.dy += (e.ty - e.dy) * k; }
      return list;
    },
    drop(id) { st.delete(id); },
  };
}
