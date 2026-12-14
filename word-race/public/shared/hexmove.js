// 땅 없애기(hexrun) — 이동 물리 (서버 엔진 · 폰 예측 · 점검 봇이 똑같이 씀). 순수 함수, 시계·난수 없음.
// 평면 좌표: 육각 칸 바깥 반지름 = 1 (shared/hex.js 의 hexXY(q, r, 1)). 칸 중심 사이 거리 = √3 ≈ 1.73.

export const MV = {
  VMAX: 3.0,        // 최고 속도 (칸/초가 아니라 평면 단위/초 → 약 1.7칸/초)
  ACC: 15,          // 가속 (0 → 최고 속도까지 0.2초)
  DEC: 20,          // 감속 (손 떼면 0.15초 안에 멈춤)
  AIR_ACC: 3.5,     // 공중에서 방향 바꾸기
  JUMP_V: 5.4,      // 점프 속도
  JUMP_T: 0.55,     // 공중에 떠 있는 시간 (초) → 약 3.0 단위 ≈ 타일 1~2칸
  JUMP_CD: 1.0,     // 점프 쿨타임 (이륙부터, 초)
  JBUF: 0.25,       // 점프 버튼을 미리 눌러 둔 것을 인정하는 시간 (초)
  RADIUS: 0.42,     // 몸 반지름 (서로 겹치면 밀려남)
};

const SQ3 = Math.sqrt(3);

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
export function stepBody(b, inp, dt) {
  let jumped = false;
  if (b.jbuf > 0) b.jbuf = Math.max(0, b.jbuf - dt);
  if (b.jcd > 0) b.jcd = Math.max(0, b.jcd - dt);
  const dx = inp.x, dy = inp.y;
  if (b.jt <= 0) {
    if (b.jbuf > 0 && b.jcd <= 0) {   // 이륙: 입력 방향 → 지금 움직이는 방향 → 바라보던 방향
      let ux = dx, uy = dy, l = Math.hypot(ux, uy);
      if (l < 0.2) { ux = b.vx; uy = b.vy; l = Math.hypot(ux, uy); }
      if (l < 0.3) { ux = b.fx; uy = b.fy; l = Math.hypot(ux, uy) || 1; }
      b.vx = (ux / l) * MV.JUMP_V; b.vy = (uy / l) * MV.JUMP_V;
      b.jt = MV.JUMP_T; b.jcd = MV.JUMP_CD; b.jbuf = 0; jumped = true;
    } else {   // 땅 위: 가속/감속
      const tx = dx * MV.VMAX, ty = dy * MV.VMAX;
      const ex = tx - b.vx, ey = ty - b.vy, el = Math.hypot(ex, ey);
      const a = (Math.hypot(tx, ty) > Math.hypot(b.vx, b.vy) ? MV.ACC : MV.DEC) * dt;
      if (el <= a) { b.vx = tx; b.vy = ty; } else { b.vx += (ex / el) * a; b.vy += (ey / el) * a; }
    }
  } else {   // 공중: 살짝만 방향 틀기
    const tx = dx * MV.VMAX, ty = dy * MV.VMAX;
    const ex = tx - b.vx, ey = ty - b.vy, el = Math.hypot(ex, ey), a = MV.AIR_ACC * dt;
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

/** 두 몸이 겹치면 서로 밀어내기 (같은 층에서 땅 위에 있는 것끼리 서버가 부른다). 겹침 정도만큼 반반 */
export function separate(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = MV.RADIUS * 2;
  if (d2 >= min * min) return false;
  let d = Math.sqrt(d2), nx, ny;
  if (d < 1e-6) { nx = 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
  const push = (min - d) / 2 * 0.6;   // 한 번에 다 밀지 않고 부드럽게
  a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  return true;
}
