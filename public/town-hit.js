// town-hit.js — 선부동 게임 학생 폰의 손맛: 잡고 잡힐 때 멈칫+흔들림, 구르기·덮치기 잔상, 판 끝에 내 캐릭터가 주인공인 장면
// 모두 그리기만 한다: 내 움직임 계산과 서버로 보내는 자리는 그대로. 움직임 줄이기를 켠 폰은 흔들림·잔상이 없음
import { T, TAU } from '/zt-3d.js';
export const STOP = 100, SHAKE = 300, CUT = 1800, GHOST = 280;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function townHit(K) {
  let stop = 0, shook = -1e9, pow = 0, pool = null, born = 0, made = 0, cut = null; const $ = K.$, H = {
    get cut() { return cut; },
    /** 멈칫 + 흔들림. p = 세기(잡혔을 때 1, 잡았을 때 .7) */
    hit(t, p = 1) { stop = t + STOP; if (!calm.matches) { shook = stop; pow = p; } },
    frozen: (t) => t < stop,
    /** 카메라가 자리를 잡은 뒤 살짝 흔듦 → 지금 세기 0~1 */
    shake(cam, t) { const u = (t - shook) / SHAKE; if (u < 0 || u >= 1) return 0; const k = (1 - u) * (1 - u) * pow; if (cam) { cam.translateX(Math.sin(t * .083) * .15 * k); cam.translateY(Math.cos(t * .107) * .11 * k); cam.rotateZ(Math.sin(t * .071) * .02 * k); } return k; },
    /** 잔상: 구르는 동안 내 몸을 몇 장 남김. lv 0(가볍게)은 두 장 */
    ghosts(E, w, t, on, end, ms, col, lv) {
      if (!pool || pool.E !== E) { if (!on || calm.matches) return; pool = Object.assign([0, 1, 2, 3].map(() => { const m = new T.Mesh(w.m.geometry, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })); m.rotation.order = 'YXZ'; m.visible = false; m.renderOrder = 2; E.scene.add(m); return m; }), { E, i: 0 }); }
      const n = lv ? 4 : 2; if (on && !calm.matches && w.on) { if (end !== made) { made = end; born = 0; } if (born < n && t >= end - ms + (born + .4) * ms / n) { born++; const m = pool[pool.i++ % 4]; m.geometry = w.m.geometry; m.position.copy(w.m.position); m.rotation.copy(w.m.rotation); m.scale.copy(w.m.scale).multiplyScalar(.96); m.material.color.set(col); m.at = t; m.visible = true; } }
      for (const m of pool) if (m.visible) { const u = (t - m.at) / GHOST; if (u >= 1) m.visible = false; else m.material.opacity = .42 * (1 - u); }
    },
    /** 판 끝 장면 시작. 가장 트인 쪽에서 내 얼굴을 봄 */
    start(win, t) {
      const me = K.me, W = K.W; let a = K.cy + Math.PI, bv = -1; if (W) for (let i = 0; i < 24; i++) { const q = K.cy + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 24; let d = .6; while (d < 4 && !W.wall(me.x + Math.sin(q) * d, me.z + Math.cos(q) * d)) d += .2; const v = d - i * .02; if (v > bv + .01) { bv = v; a = q; } }
      cut = { at: t, win, a, D: clamp(bv, 2.7, 3.5), up: clamp((2.7 - bv) * .7, 0, .9), n: 0 }; $('#tw').classList.add('cutting'); const e = $('#cutT'); e.textContent = win ? '이겼다!' : '아쉽다!'; e.className = win ? 'win' : 'lose'; if (!K.snd(win ? 'fanfare' : 'miss')) PK.sfx(win ? 'win' : 'out'); if (win) PK.buzz([40, 40, 40, 40, 120]);
    },
    end() { if (!cut) return; cut = null; $('#tw').classList.remove('cutting'); $('#cutT').className = 'hidden'; },
    /** 끝났으면 참 */
    over: (t) => !!cut && t - cut.at >= CUT,
    /** 걷는 몸짓을 셈한 뒤: 이기면 폴짝폴짝 두 팔 번쩍, 지면 고개를 떨구고 도리도리 */
    pose(w, t, X) {
      const u = t - cut.at, m = w.m, soft = calm.matches ? .35 : 1, L = X && u > cut.n * 260; if (L) cut.n++;
      if (cut.win) { w.yaw = m.rotation.y = cut.a + Math.sin(u / 190) * .3 * soft; m.position.y += Math.abs(Math.sin(u / 145)) * .42 * soft; m.rotation.z = Math.sin(u / 145) * .1 * soft; w.a.w = .9; if (L) X.puff(m.position.x + Math.sin(cut.n * 2.4) * .5, 1.35, m.position.z + Math.cos(cut.n * 2.4) * .5, ['#ffe15a', '#ff9fdc', '#9dffc4', '#8fd0ff'][cut.n % 4], 9, 2.2, 900, .7); }
      else { const k = clamp(u / 420, 0, 1); w.yaw = m.rotation.y = cut.a + .3 + Math.sin(u / 150) * .26 * soft * clamp((u - 350) / 300, 0, 1); m.rotation.x = .34 * k; m.rotation.z = -.07 * k; m.position.y -= .03 * k; if (L) X.puff(m.position.x + Math.sin(cut.a) * .3, .95, m.position.z + Math.cos(cut.a) * .3, '#8fd0ff', 2, .7, 700, .5); }
    },
    camera(E, t) {
      const me = K.me, u = clamp((t - cut.at) / CUT, 0, 1), e = 1 - (1 - u) ** 3, D = cut.D - (calm.matches ? .4 : e * .6) + (K.view.land && cut.win ? .5 : 0), a = cut.a + (calm.matches ? .2 : .5 - e * .45), s = Math.sin(a), k = Math.cos(a), c = E.cam;
      for (const w of E.who.values()) if (w.id !== K.my() && w.on) { const x = w.x - me.x, z = w.z - me.z, f = x * s + z * k; if (f > -.3 && f < D + .6 && Math.abs(x * k - z * s) < 1) w.on = false; }   // 카메라와 나 사이에 선 친구는 잠깐 숨김
      c.position.set(me.x + s * D, (cut.win ? .8 : 1.25) + cut.up, me.z + k * D); c.lookAt(me.x, cut.win ? .82 : .62, me.z);
    },
  }; return H;
}
