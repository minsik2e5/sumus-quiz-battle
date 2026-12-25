// 펫의 '마음': 장면(가만히 · 쓰다듬기 · 밥 · 시무룩 · 폴짝)마다 이번 프레임의 자세를 만든다. 그림 · 화면과 무관하다.
const PI2 = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 아무리 흔들려도 이 각도를 넘지 않게 부드럽게 막는다(그림이 접히지 않게)
const soft = (v, max) => max * Math.tanh(v / max);
const ease = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// 용수철: 목표를 조금 지나쳤다 돌아온다(탄력). f 빠르기(Hz) · z 0에 가까울수록 출렁
class Spring {
  constructor(v = 0, f = 2, z = .5) { this.v = v; this.to = v; this.s = 0; this.f = f; this.z = z; }
  step(dt) { const w = PI2 * this.f; this.s += (w * w * (this.to - this.v) - 2 * this.z * w * this.s) * dt; this.v += this.s * dt; }
}
// 성격: 숫자만 다르고 코드는 같다. 표시가 없는 펫은 basic을 쓴다.
export const MOODS = {
  basic: { breath: 3.3, sway: .85, swayT: 5.3, nod: 1, tail: 1, tailT: 2.6, twitch: 3.4, blink: 3.3, hop: 1, hopT: .44 },
  // 나비: 느긋하게. 천천히 숨 쉬고 꼬리도 천천히, 가끔 끝만 까딱
  easy: { breath: 4.3, sway: .7, swayT: 7.7, nod: 1.1, tail: 1, tailT: 4.1, twitch: 4.2, blink: 3.9, hop: .95, hopT: .46, slowBlink: .35, flick: 1 },
  // 펭이: 뒤뚱뒤뚱. 가끔 발을 번갈아 디디며 몸통째 기운다
  waddle: { breath: 3.0, sway: .6, swayT: 4.6, nod: 1, tail: 1, tailT: 3.1, twitch: 3.0, blink: 3.0, hop: .8, hopT: .40, waddle: 1 },
  // 미호: 우아하게. 꼬리마다 박자가 조금씩 어긋난다
  grace: { breath: 4.0, sway: .6, swayT: 6.4, nod: .9, tail: 1, tailT: 5.2, twitch: 4.4, blink: 3.6, hop: .8, hopT: .56, fan: 1 },
  egg: { breath: 9, sway: 0, swayT: 5, nod: 0, tail: 0, tailT: 3, twitch: 9, blink: 9, hop: .4, hopT: .4 }
};
export const SCENES = { idle: null, pet: 'happy', eat: 'eat', sad: 'sad', cheer: 'cheer' };

export class Motion {
  constructor({ mood = 'basic', kind = 'stand', calm = 1, parts = [], size = 420, seed = 7 } = {}) {
    this.m = MOODS[mood] || MOODS.basic; this.kind = kind; this.calm = calm; this.size = size; this.parts = parts; this.r = rng(seed);
    this.free = kind === 'fly' || kind === 'swim'; this.ground = kind === 'stand';
    this.ph = Array.from({ length: 12 }, () => this.r() * PI2);
    this.t = 0; this.scene = 'idle'; this.since = 0; this.energy = 1;
    this.stretch = new Spring(1, 3.1, .3); this.lean = new Spring(0, 1.15, .75); this.lag = new Spring(0, 1.7, .32);
    this.headA = new Spring(0, 1.5, .7); this.headX = new Spring(0, 1.8, .7); this.headY = new Spring(0, 1.9, .62); this.amp = new Spring(1, .8, 1);
    this.part = parts.map((p, i) => ({ kind: p.k, amp: p.a ?? 1, wag: new Spring(0, p.k === 'ear' ? 5 : 1.6 - Math.min(.5, i * .05), p.k === 'ear' ? .34 : .4), base: 0, tip: 0, wave: 0, phase: 0, off: i * (p.k === 'cloth' ? .3 : .55), twitch: 0 }));
    this.next = { blink: 1.2, twitch: 1.8, nod: 2.2, flick: 3, walk: 1.3, rock: 1.2 };
    this.blinkAt = -9; this.blinkLen = .16; this.hopAt = -9; this.hopH = 0; this.flickAt = -9; this.walkAt = -9; this.walkN = 0; this.rockAt = -9; this.air = false;
    this.pointer = null; this.pv = 0; this.clock = 0; this.tailClock = this.r() * PI2;
    this.s = { time: 0, breath: 0, stretch: 1, lean: 0, lag: 0, headA: 0, headX: 0, headY: 0, rot: 0, pivot: 0, x: 0, y: 0, jump: 0, swim: 0, swimPhase: 0, blink: 0, pop: 1, parts: this.part };
  }
  // 여러 박자를 섞은 흔들림: 서로 나누어떨어지지 않아서 10초를 봐도 같은 모양이 돌아오지 않는다
  drift(i, T) { const t = this.t / T * PI2, p = this.ph; return Math.sin(t + p[i]) * .55 + Math.sin(t * .618 + p[i + 1]) * .3 + Math.sin(t * 1.71 + p[i + 2]) * .15; }
  // 아래에서 위로 움츠렸다 펴기(표정이 바뀔 때도 같은 동작이 다리가 된다)
  crouch() { this.stretch.to = .9; this.stretch.s -= .6; }
  spring(v = 1.5) { this.stretch.to = 1; this.stretch.s += v; }
  hop(h = 1) { if (this.air || this.t - this.hopAt < .1) return; this.hopAt = this.t; this.hopH = h * this.m.hop; this.state = 'crouch'; this.crouch(); }
  setScene(name) { this.scene = name; this.since = this.t; this.beat = 0; if (name !== 'pet') this.pointer = null; }
  pet(x, y) { this.pointer = [x, y]; }
  step(dt) {
    const { m, s, scene } = this, k = this.calm, S = this.size / 420; this.t += dt; const t = this.t, on = t - this.since, r = this.r;
    const sad = scene === 'sad', eat = scene === 'eat', petting = scene === 'pet', cheer = scene === 'cheer';
    this.amp.to = sad ? .35 : cheer ? 1.35 : petting ? 1.25 : eat ? .9 : 1; this.amp.step(dt); const A = this.amp.v;
    // 숨: 들이쉬기는 조금 빠르게, 내쉬기는 천천히
    this.clock += dt / (sad ? m.breath * 1.45 : cheer ? m.breath * .6 : eat ? m.breath * .8 : m.breath) * PI2;
    const b = this.clock + .5 * Math.sin(this.clock); s.breath = Math.sin(b) * (sad ? 1.35 : 1) * (this.kind === 'egg' ? 0 : 1);
    // 기울기 · 고개
    let lean = this.drift(0, m.swayT) * m.sway * .034 * k, ha = this.drift(3, m.swayT * 1.3) * .02 * m.nod, hx = this.drift(6, m.swayT * .9) * 1.6, hy = s.breath * -.8;
    if (this.kind === 'egg') { lean = 0; ha = 0; }
    if (scene === 'idle') {
      if (t > this.next.nod) { this.next.nod = t + 2.6 + r() * 3.6; this.nodTo = r() < .3 ? 0 : (r() - .42) * .3 * m.nod; }
      ha += (this.nodTo || 0) * k; hx += (this.nodTo || 0) * 26;
    }
    if (sad) { ha += .055; hy += 9 * ease(0, 1.2, on); lean += .008; if (on > 1.6 && on % 3.4 < .5) hx += Math.sin(on * 38) * 1.3; } // 고개를 떨구고 가끔 훌쩍
    if (eat) { const c = on * 2.3 % 1, dip = on % 2.6 < 1.9; hy += dip ? 3 + 4.2 * Math.sin(c * PI2) : -5; ha += dip ? .018 * Math.sin(c * PI2 + .6) : -.03; this.stretch.to = this.state ? this.stretch.to : 1 - (dip ? .008 * (1 + Math.sin(c * PI2)) : 0); }
    if (petting && this.pointer) { // 손가락 쪽으로 기울고, 닿으면 머리를 부빈다
      const px = clamp(this.pointer[0], -1, 1), py = clamp(this.pointer[1], 0, 1);
      lean += px * .042 * k; ha += px * .08; hx += px * (px < 0 ? 4 : 9); hy += 5 * py;
    }
    if (cheer) ha -= .03;
    // 뒤뚱뒤뚱: 디딘 발을 축으로 몸통째 기운다(다른 발이 살짝 들린다)
    let rot = 0, pivot = 0;
    if (m.waddle && this.ground) {
      if (scene === 'idle' && t > this.next.walk) { this.next.walk = t + 4.6 + r() * 3.2; this.walkAt = t; this.walkN = 2 + Math.round(r()); }
      const w = t - this.walkAt, T = this.walkN * .74, on2 = cheer || petting ? 1 : 0, q = w < T ? Math.sin(w / .74 * PI2) * ease(0, .3, w) * (1 - ease(T - .35, T, w)) : on2 ? Math.sin(on * PI2 / .8) * .55 * ease(0, .5, on) : 0;
      rot = q * .085; pivot = (rot > 0 ? 1 : -1) * 46 * S; lean -= q * .04; ha -= q * .03;
      this.flap = Math.abs(q);
    }
    // 떠 있는 펫
    if (this.free) { const f = this.kind === 'fly' ? 1.7 : 1; s.x = this.drift(0, 5.1 / f) * 7 * A; s.y = Math.sin(t * PI2 / (2.9 / f) + this.ph[4]) * 7 * (sad ? .6 : 1) - 4 + (sad ? 8 : 0) + (petting && this.pointer ? this.pointer[1] * 5 : 0); rot = this.drift(6, 4.4) * .035; s.swim = this.kind === 'swim' ? 9 * Math.min(1.5, A) * S : 3.2 * S; s.swimPhase = t * PI2 / (this.kind === 'swim' ? 2.1 : 2.7) * -1; lean *= .6; }
    if (this.kind === 'hang') lean = this.drift(0, 4.2) * .035;
    if (this.kind === 'egg') { // 알: 가끔 두세 번 갸우뚱(그림이 따뜻할 때는 더 자주)
      if (t > this.next.rock) { this.next.rock = t + (scene === 'idle' ? 3.2 : 1.5) + r() * 2.2; this.rockAt = t; this.rockTo = (r() < .5 ? -1 : 1) * (.05 + r() * .03); }
      const w = t - this.rockAt; lean = w < 1.5 ? Math.sin(w * PI2 * 1.9) * Math.exp(-w * 2.5) * this.rockTo * 1.7 * ease(0, .08, w) : 0;
    }
    // 폴짝: 움츠림 → 뜀 → 착지
    if (cheer && !this.state && on > .12 && t - this.hopAt > (this.beat % 3 === 2 ? 1.5 : .86)) { this.beat = (this.beat || 0) + 1; this.hop(this.beat % 3 === 0 ? .55 : 1); }
    let jump = 0;
    if (this.state === 'crouch' && t - this.hopAt > .15) { this.state = 'air'; this.air = true; this.up = t; this.spring(this.ground ? 2.6 : 2); }
    if (this.state === 'air') {
      const q = (t - this.up) / m.hopT;
      if (q >= 1) { this.state = null; this.air = false; this.stretch.to = 1; this.stretch.s = -1.9; this.headY.s += 70; for (const p of this.part) p.wag.s += p.kind === 'ear' ? 1.6 : .8; }
      else jump = this.ground || this.free ? 4 * q * (1 - q) * 46 * S * this.hopH : 0; // 바위 · 가지 위의 펫은 뜨지 않고 늘어났다 줄기만
    }
    this.lean.to = lean; this.headA.to = ha; this.headX.to = hx; this.headY.to = hy;
    const v0 = this.lean.v; this.lean.step(dt); this.lag.to = -(this.lean.v - v0) / dt * .16; this.lag.step(dt); // 머리는 몸보다 조금 늦게
    this.headA.step(dt); this.headX.step(dt); this.headY.step(dt); this.stretch.step(dt);
    this.stretch.v = clamp(this.stretch.v, .82, 1.13);
    // 눈 깜빡임(감은 눈 조각이 있는 펫만 보인다). 웃는 그림 · 먹는 그림은 이미 감은 눈이다
    if (t > this.next.blink) { this.next.blink = t + m.blink * (.55 + r() * 1.1); this.blinkAt = t; const slow = r() < (m.slowBlink || 0); this.blinkLen = slow ? .62 : .17; if (!slow && r() < .22) this.next.blink = t + .34; }
    const bq = (t - this.blinkAt) / this.blinkLen; s.blink = petting || eat || bq < 0 || bq > 1 ? 0 : ease(0, .3, bq) * (1 - ease(.68, 1, bq));
    // 꼬리 · 귀 · 천
    this.tailClock += dt * PI2 / m.tailT * (sad ? .55 : cheer ? 1.9 : petting ? 1.35 : 1);
    if (t > this.next.twitch) { this.next.twitch = t + m.twitch * (.5 + r()) * (sad ? 1.6 : 1); const ears = this.part.filter(p => p.kind === 'ear'); if (ears.length) { const e = ears[r() * ears.length | 0]; e.twitch = t; e.wag.s += (r() < .5 ? -1 : 1) * 4.6; } }
    if (m.flick && t > this.next.flick) { this.next.flick = t + 3.4 + r() * 4; this.flickAt = t; }
    const fq = t - this.flickAt, flick = fq < .9 ? Math.sin(fq * PI2 * 1.6) * Math.exp(-fq * 3) * .5 : 0, drag = soft(-this.lean.s * .45 - this.headY.s * .0006, .1);
    for (const p of this.part) {
      const c = this.tailClock * (1 + (m.fan ? .06 * Math.sin(p.off * 5) : 0)) + (m.fan ? p.off : 0), a = p.amp;
      if (p.kind === 'ear') { p.wag.to = (sad ? .14 : petting ? .05 : 0) * Math.sign(a) + drag * .4; p.wag.step(dt); p.base = p.wag.v * Math.abs(a); p.tip = p.wag.v * .25 * Math.abs(a); p.wave = 0; }
      else if (p.kind === 'wing') { const f = (this.flap || 0) * .16 + (cheer ? .12 * Math.sin(on * PI2 * 3.2) : 0) + .022 * Math.sin(this.clock) + (petting ? .05 * Math.sin(on * 7) : 0); p.wag.to = f + jump * .0035; p.wag.step(dt); p.base = p.wag.v * a; p.tip = p.wag.v * .15 * a; p.wave = 0; }
      else if (p.kind === 'cloth') { p.wag.to = drag * 1.3 - rot * .8 + (this.air ? .1 : 0); p.wag.step(dt); p.base = soft(p.wag.v + .05 * Math.sin(c), .16) * a; p.tip = soft(p.wag.v * .7 + .07 * Math.sin(c * 1.31 - 1), .16) * a; p.wave = .09 * a * Math.min(1.5, .5 + A * .5); p.phase = c * 1.7 + p.off; }
      else { p.wag.to = drag + (sad ? -.06 : 0) * Math.sign(a) + (this.air ? .07 : 0); p.wag.step(dt); p.base = soft(p.wag.v + .13 * A * Math.sin(c), .17) * a; p.tip = soft(.17 * A * Math.sin(c - 1.15) + flick, .2) * a; p.wave = .06 * Math.min(A, 1.1) * a; p.phase = c - .6; }
    }
    s.time = t; s.stretch = this.stretch.v; s.lean = this.lean.v; s.lag = this.lag.v; s.headA = this.headA.v; s.headX = this.headX.v; s.headY = this.headY.v; s.rot = rot; s.pivot = pivot; s.jump = jump;
    return s;
  }
  // 화면 간격이 들쑥날쑥해도 같은 움직임: 1/120초씩 나눠 계산
  advance(dt) { let left = Math.min(.1, dt); while (left > 1e-6) { const d = Math.min(1 / 120, left); this.step(d); left -= d; } return this.s; }
}
