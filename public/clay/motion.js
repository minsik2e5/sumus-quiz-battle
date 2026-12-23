// motion.js — 실시간 3D 캐릭터(clay.js buildAvatar)의 걷기·뛰기·점프 움직임.
// 매 프레임: m.update(dt, { speed, jumpH, jumpV }) → 그다음 api.tick(dt, t) 를 부르면 안 됨 (이 함수가 tick 을 부르고 그 위에 덮어씀)
//   speed  = 땅 위 이동 속도 (세계 단위/초). 0 이면 서 있기, ~1.2 걷기, 2.5 이상 뛰기
//   jumpH  = 지금 높이 (세계 단위, 0 = 땅). 부르는 쪽이 계산 (줄넘기 박자 등)
//   jumpV  = 세로 속도 (올라가면 +). 착지 순간 찌그러짐·튕김에 씀
// 몸 방향(rotation.y)·위치(x, z)는 부르는 쪽이 api.group 에 직접 놓는다.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function makeMotion(api, seed = 0) {
  const feet0 = api.feet.map((f) => f.position.clone());
  const st = { ph: seed * 1.7, amp: 0, run: 0, air: 0, wasAir: false, t: seed * 3.1, crouch: 0 };
  function update(dt, o = {}) {
    dt = Math.min(dt, 0.05); st.t += dt;
    const speed = Math.max(0, o.speed || 0), h = Math.max(0, o.jumpH || 0), v = o.jumpV || 0;
    // 걸음 세기(0~1)와 뛰기 정도(0~1)를 부드럽게
    const amp = clamp(speed / 1.1, 0, 1), run = clamp((speed - 1.3) / 1.4, 0, 1);
    st.amp += (amp - st.amp) * Math.min(1, dt * 8); st.run += (run - st.run) * Math.min(1, dt * 6);
    // 걸음 박자: 빠를수록 빨리, 하지만 보폭도 커지므로 박자는 천천히 늘어난다
    st.ph += dt * (4.2 + speed * 2.4) * (st.amp > 0.02 ? 1 : 0);
    const inAir = h > 0.02;
    if (st.wasAir && !inAir) api.bounce(clamp(-v * 0.12, 0.12, 0.38));   // 착지: 찌그러짐
    st.wasAir = inAir;
    // 공중: 늘어나기 / 쪼그림(뛰기 직전, v>0 이고 아주 낮을 때)
    const airK = inAir ? clamp(v * 0.25 + 0.4, 0, 1) : 0;
    st.air += (airK - st.air) * Math.min(1, dt * 14);
    api.air = st.air;
    const A = st.amp * (inAir ? 0.2 : 1), R = st.run;
    const s = Math.sin(st.ph), bob = Math.abs(Math.sin(st.ph)) * (0.035 + R * 0.05) * A;
    api.lift = bob; api.walk = 0;
    api.tick(dt, st.t);
    // ── tick 이 놓은 자세 위에 덮어쓰기 ──
    // 발: 번갈아 앞뒤로, 앞으로 나갈 때 살짝 들기
    api.feet.forEach((f, i) => {
      const p = feet0[i], q = Math.sin(st.ph + i * Math.PI);
      f.position.z = p.z + q * (0.13 + R * 0.08) * A;
      f.position.y = p.y + Math.max(0, Math.cos(st.ph + i * Math.PI)) * (0.07 + R * 0.06) * A + (inAir ? 0.05 : 0);
      f.rotation.x = -q * 0.5 * A;
    });
    // 팔: 발과 반대로 앞뒤 (뛰면 더 크게·조금 들고), 공중에서는 위로
    api.arms.forEach((a, i) => {
      const sg = i ? 1 : -1, q = Math.sin(st.ph + i * Math.PI);
      const z = 0.36 + R * 0.25 + st.air * 1.5, x = -q * (0.55 + R * 0.5) * A;
      if (A > 0.02 || inAir) { a.rotation.z = sg * z; a.rotation.x = x; }
    });
    // 몸: 뛰면 앞으로 기울고, 걸음마다 좌우로 살짝 흔들
    if (A > 0.02) {
      api.lean.rotation.x = (0.04 + R * 0.09) * A;
      api.lean.rotation.z = s * 0.05 * A;
    }
  }
  return { update, st };
}
