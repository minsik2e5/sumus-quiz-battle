// 땅 없애기(hexrun) — 이동 물리 (서버 엔진 · 폰 예측 · 점검 봇이 똑같이 씀). 순수 함수, 시계·난수 없음.
// 평면 좌표: 육각 칸 바깥 반지름 = 1 (shared/hex.js 의 hexXY(q, r, 1)). 칸 중심 사이 거리 = √3 ≈ 1.73.

export const MV = {
  VMAX: 4.2,        // 최고 속도 (평면 단위/초 → 약 2.4칸/초)
  ACC: 20,          // 가속 (0 → 최고 속도까지 0.2초)
  DEC: 26,          // 감속 (손 떼면 0.15초 안에 멈춤)
  AIR_ACC: 4.5,     // 공중에서 방향 바꾸기
  JUMP_V: 8.0,      // 점프 속도
  JUMP_T: 0.6,      // 공중에 떠 있는 시간 (초) → 약 3.0 단위 ≈ 타일 1~2칸
  JUMP_CD: 0.9,     // 점프 쿨타임 (이륙부터, 초)
  JBUF: 0.25,       // 점프 버튼을 미리 눌러 둔 것을 인정하는 시간 (초)
  RADIUS: 0.42,     // 몸 반지름 (서로 겹치면 밀려남)
};

const SQ3 = Math.sqrt(3);

// 난이도: 이동 물리 값 (서버가 판마다 골라 hexState.mv 로 보내고, 폰 예측도 그 값으로 stepBody(b, inp, dt, mv) 를 부른다)
//  쉬움 = 빠르고 멀리 뛰고 쿨타임 짧음 / 어려움 = 약간 느리고 점프 쿨타임 김. 땅이 사라지는 시간·유예는 src/hexrun.js LEVELS.
export const LEVEL_MV = {
  easy: { VMAX: 4.0, JUMP_V: 8.4, JUMP_CD: 0.8 },
  normal: {},
  hard: { VMAX: 4.4, JUMP_V: 7.4, JUMP_CD: 1.1 },
};
export const levelMV = (level) => ({ ...MV, ...(LEVEL_MV[level] || {}) });

/** 번개 신발: 달리기만 1.3배 (점프는 그대로). 서버와 폰 예측이 같은 값을 쓴다 */
const fastC = new WeakMap();
export function fastMV(P) { let f = fastC.get(P); if (!f) { f = { ...P, VMAX: P.VMAX * 1.3, ACC: P.ACC * 1.3 }; fastC.set(P, f); } return f; }

/** 몸 상태 하나 만들기 */
export const newBody = (x = 0, y = 0) => ({ x, y, vx: 0, vy: 0, jt: 0, jcd: 0, jbuf: 0, fx: 0, fy: 1 });

/** 입력 방향을 길이 1 이하로 */
export function clampInput(ix, iy) {
  ix = Number(ix) || 0; iy = Number(iy) || 0;
  const l = Math.hypot(ix, iy);
  if (l > 1) { ix /= l; iy /= l; }
  return { x: ix, y: iy };
}

/** 한 틱(dt 초) 움직이기. inp = {x, y} (길이 ≤ 1). jump 는 body.jbuf 로 미리 걸어 둔다(점프 버튼 누르면 jbuf = JBUF).
 *  → 점프를 시작했으면 true */
export function stepBody(b, inp, dt, P = MV) {
  let jumped = false;
  if (b.jbuf > 0) b.jbuf = Math.max(0, b.jbuf - dt);
  if (b.jcd > 0) b.jcd = Math.max(0, b.jcd - dt);
  const dx = inp.x, dy = inp.y;
  if (b.jt <= 0) {
    if (b.jbuf > 0 && b.jcd <= 0) {   // 이륙: 입력 방향 → 지금 움직이는 방향 → 바라보던 방향
      let ux = dx, uy = dy, l = Math.hypot(ux, uy);
      if (l < 0.2) { ux = b.vx; uy = b.vy; l = Math.hypot(ux, uy); }
      if (l < 0.3) { ux = b.fx; uy = b.fy; l = Math.hypot(ux, uy) || 1; }
      b.vx = (ux / l) * P.JUMP_V; b.vy = (uy / l) * P.JUMP_V;
      b.jt = P.JUMP_T; b.jcd = P.JUMP_CD; b.jbuf = 0; jumped = true;
    } else {   // 땅 위: 가속/감속
      const tx = dx * P.VMAX, ty = dy * P.VMAX;
      const ex = tx - b.vx, ey = ty - b.vy, el = Math.hypot(ex, ey);
      const a = (Math.hypot(tx, ty) > Math.hypot(b.vx, b.vy) ? P.ACC : P.DEC) * dt;
      if (el <= a) { b.vx = tx; b.vy = ty; } else { b.vx += (ex / el) * a; b.vy += (ey / el) * a; }
    }
  } else {   // 공중: 살짝만 방향 틀기
    const tx = dx * P.VMAX, ty = dy * P.VMAX;
    const ex = tx - b.vx, ey = ty - b.vy, el = Math.hypot(ex, ey), a = P.AIR_ACC * dt;
    if (dx || dy) { if (el <= a) { b.vx = tx; b.vy = ty; } else { b.vx += (ex / el) * a; b.vy += (ey / el) * a; } }
    b.jt = Math.max(0, b.jt - dt);
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 0.25) { b.fx = b.vx / sp; b.fy = b.vy / sp; }
  return jumped;
}

/** 좌표 → 축 좌표 (육각 반올림) */
export function xyToHex(x, y) {
  const qf = (SQ3 / 3 * x - y / 3), rf = (2 / 3 * y);
  let q = Math.round(qf), r = Math.round(rf), s = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - (-qf - rf));
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
  return { q: q + 0, r: r + 0 };   // -0 → 0
}

/** 두 몸이 겹치면 밀어내기 (같은 층에서 땅 위에 있는 것끼리 서버가 부른다).
 *  가만히 서 있는 몸은 밀지 않는다(내 폰은 모르는 밀림 때문에 가만히 있는데 미끄러지는 일이 없게):
 *  둘 다 서 있으면 아무도 안 밀리고, 한 쪽만 움직이면 움직이는 쪽만 비켜 주고, 둘 다 움직이면 반반 */
export function separate(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = MV.RADIUS * 2;
  if (d2 >= min * min) return false;
  const ma = Math.hypot(a.vx, a.vy) > 0.4, mb = Math.hypot(b.vx, b.vy) > 0.4;
  if (!ma && !mb) return false;
  let d = Math.sqrt(d2), nx, ny;
  if (d < 1e-6) { nx = 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
  const push = (min - d) * 0.6;
  const wa = ma ? (mb ? 0.5 : 1) : 0, wb = mb ? (ma ? 0.5 : 1) : 0;
  a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * wb; b.y += ny * push * wb;
  return true;
}
