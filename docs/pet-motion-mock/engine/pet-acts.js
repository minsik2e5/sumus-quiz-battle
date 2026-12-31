// 동작 감독: 기본 움직임(pet-motion.js) 위에 '준비 → 동작 → 여운'이 있는 짧은 연기를 얹는다. 그림 한 장을 휘는 1단계와 부분 그림 2단계가 같이 쓴다.
// 연기 = 시간표. 목표만 적고, 따라가는 것은 부위마다 빠르기가 다른 용수철이라 머리 → 귀 → 꼬리 순서로 여운이 남는다.
import { Motion } from './pet-motion.js';
const PI2 = Math.PI * 2;
//               빠르기  출렁(작을수록)
const CHANNELS = { stretch: [3.3, .34], lean: [2.1, .46], headA: [2.7, .46], headX: [2.8, .5], headY: [2.8, .46], turn: [3.4, .62], earL: [4.8, .3], earR: [5.2, .3], tail: [1.9, .34], tip: [2.6, .27], raise: [2.9, .5], x: [3, .6] };
const SWITCH = ['shut', 'meow', 'yawn']; // 눈 · 입은 서서히 겹치지 않고 바로 바뀐다
// 값: stretch 몸 높이 · lean 기울기(+ 앞으로) · headA 고개(+ 앞으로 숙임) · turn 얼굴 방향(−1 뒤, +1 앞) · ear 귀(+ 눕힘) · tail 꼬리 뿌리 · tip 꼬리 끝 · raise 앞발
export const ACTS = {
  tilt: { len: 2.3, keys: [[0, { headA: -.045, earL: -.08 }], [.16, { headA: .17, headX: 5, headY: 3, earL: .2, earR: -.12, lean: .012, tail: -.05 }], [.95, { headA: .145, earR: .1 }], [1.12, { earR: -.1 }], [1.55, { headA: -.03, headX: 0, headY: 0, earL: 0, earR: 0, lean: 0 }], [1.78, { headA: 0, tail: 0 }]], blinks: [.12, 1.5] },
  look: { len: 3.1, keys: [[0, { earL: -.16, earR: -.1, headY: 2 }], [.14, { turn: -1.15, headA: -.06, headX: -8, headY: -2 }], [1.05, { headY: 3 }], [1.18, { turn: 1.2, headA: .07, headX: 9, headY: -3, earL: -.04, earR: -.18, lean: .018 }], [2.2, { turn: 0, headA: 0, headX: 0, headY: 0, lean: 0, earL: 0, earR: 0 }]], blinks: [.13, 1.17, 2.2] },
  stretch: { len: 3.7, keys: [[0, { stretch: .03, headA: -.03, headY: -3 }], [.3, { stretch: -.095, lean: .085, headA: -.17, headX: 6, headY: 3, tail: .2, tip: .12, earL: .2, earR: .2 }], [.55, { shut: 1 }], [.7, { stretch: -.105, tremble: 1 }], [1.55, { tremble: 0, stretch: .065, lean: -.03, headA: .02, headX: 0, headY: -5, tail: -.08, tip: -.1 }], [1.95, { stretch: 0, lean: 0, shut: 0, headY: 0, tail: 0, tip: 0, earL: 0, earR: 0, headA: 0 }], [2.3, { shake: 1, shut: 1 }], [2.75, { shake: 0, shut: 0 }]] },
  flick: { len: 1.9, keys: [[0, { tail: .1, tip: .16 }], [.24, { tail: -.16, tip: -.34, earL: -.12, earR: -.12 }], [.42, { tail: .06, tip: .24, headY: -3, turn: -.35 }], [.62, { tail: 0, tip: 0 }], [1.1, { turn: 0, headY: 0, earL: 0, earR: 0 }]], blinks: [1.05] },
  // 앉아 있는 곳을 고쳐 디디는 작은 움직임(연기 사이사이)
  shift: { len: 1.2, keys: [[0, { stretch: -.022, lean: .016 }], [.22, { stretch: .012, lean: -.02, headA: .03 }], [.6, { stretch: 0, lean: 0, headA: 0 }]] },
  // 누른 곳마다 다른 반응
  tapHead: { len: 1.9, keys: [[0, { headY: 9, stretch: -.05, earL: .24, earR: .24, shut: 1 }], [.18, { headY: -6, stretch: .035, headA: .1, headX: 7, lean: .025, tail: .12, tip: .16 }], [.55, { headA: -.07, headX: -6 }], [.92, { headA: .08, headX: 6 }], [1.3, { headA: 0, headX: 0, headY: 0, stretch: 0, lean: 0, earL: 0, earR: 0, tail: 0, tip: 0, shut: 0 }]] },
  tapBelly: { len: 1.6, keys: [[0, { stretch: -.085, headA: .09, headY: 5, shut: 1, meow: 1, earL: .14, earR: .14 }], [.12, { giggle: 1 }], [.75, { giggle: 0, stretch: .05, headA: -.05, headY: -4, meow: 0 }], [1.0, { stretch: 0, headA: 0, headY: 0, shut: 0, earL: 0, earR: 0 }]] },
  tapTail: { len: 2.1, keys: [[0, { tail: -.2, tip: -.3, earL: .26, earR: .26, stretch: -.045 }], [.1, { stretch: .06, headY: -8, hop: .75, tail: .16, tip: .3 }], [.5, { turn: -1.2, headA: -.09, headX: -9, headY: 0, stretch: 0, earL: -.1, earR: .05, tail: -.04, tip: .12 }], [.95, { tip: -.16 }], [1.2, { tip: .1 }], [1.45, { turn: 0, headA: 0, headX: 0, earL: 0, earR: 0, tail: 0, tip: 0 }]], blinks: [.48, 1.45] }
};
// 부분 그림이 있을 때만 하는 큰 동작
export const BIG_ACTS = {
  sweep: { len: 3, keys: [[0, { tail: .16, tip: .12, lean: .01 }], [.32, { tail: -.42, tip: -.5, lean: -.012, turn: -.6 }], [.85, { tail: .3, tip: .46 }], [1.4, { tail: -.34, tip: -.42, turn: 0 }], [1.95, { tail: .14, tip: .2 }], [2.35, { tail: 0, tip: 0, lean: 0 }]], blinks: [.8] },
  wave: { len: 2.9, keys: [[0, { stretch: -.045, lean: .02, headY: 4 }], [.2, { raise: 1, lean: -.045, stretch: .02, headY: -3, headA: -.05, tail: .1, turn: .4 }], [.5, { waving: 1, meow: 1 }], [1.15, { meow: 0 }], [1.35, { meow: 1 }], [1.8, { waving: 0, meow: 0 }], [2.0, { raise: 0, lean: .025, headA: .03 }], [2.24, { stretch: -.04, lean: 0, headA: 0, headY: 0, tail: 0, turn: 0 }], [2.4, { stretch: 0 }]], blinks: [.3] },
  yawn: { len: 3.3, keys: [[0, { headY: 3, headA: .03 }], [.3, { shut: 1, meow: 1, headA: -.08, stretch: .025, headY: -3 }], [.5, { meow: 0, yawn: 1, headA: -.17, headX: -4, stretch: .045, earL: .24, earR: .24, tail: .14 }], [.8, { tremble: 1 }], [1.45, { tremble: 0 }], [1.6, { yawn: 0, meow: 1, headA: .06, headX: 2, stretch: -.03, headY: 4 }], [1.75, { meow: 0, tail: 0 }], [2.2, { stretch: 0, headA: 0, headX: 0, headY: 0, earL: 0, earR: 0, shut: 0 }]], blinks: [2.6] }
};
export class ActMotion extends Motion {
  constructor(options = {}) {
    super(options); this.big = !!options.big; this.auto = options.auto !== false; this.m = { ...this.m, sway: this.m.sway * 1.5, nod: this.m.nod * 1.25, tailT: this.m.tailT * .82 };
    this.ch = {}; for (const k in CHANNELS) { const [f, z] = CHANNELS[k]; this.ch[k] = { v: 0, to: 0, s: 0, w: PI2 * f, z }; }
    this.sw = { shut: 0, meow: 0, yawn: 0, tremble: 0, shake: 0, giggle: 0, waving: 0 }; this.act = null; this.queue = []; this.bag = []; this.rest = 1.6; this.last = '';
    this.table = this.big ? { ...ACTS, ...BIG_ACTS } : ACTS;
    Object.assign(this.s, { turn: 0, shut: 0, meow: 0, yawn: 0, raise: 0, wag: 0, earL: 0, earR: 0, tail: 0, tip: 0, tailClock: 0 });
  }
  // 연기 하나 시작. 매번 크기 · 빠르기가 조금씩 다르고, 갸웃은 가끔 반대쪽이다
  play(name) {
    if (!this.table[name]) return; const tap = name.startsWith('tap'); if (this.act) this.release();
    this.act = { name, def: this.table[name], t: 0, i: 0, b: 0, speed: tap ? 1 : .92 + this.r() * .16, size: tap ? 1 : .9 + this.r() * .22 }; this.last = name; this.next.nod = this.t + 3; this.nodTo = 0;
  }
  release() { for (const k in this.ch) this.ch[k].to = 0; for (const k in this.sw) this.sw[k] = 0; this.act = null; }
  tap(zone) { this.play({ head: 'tapHead', belly: 'tapBelly', tail: 'tapTail' }[zone]); }
  setScene(name) { super.setScene(name); this.release(); this.rest = 2.5; }
  choose() { // 주머니에서 하나씩 꺼낸다: 모두 한 번씩 나온 뒤에야 다시 섞고, 같은 연기가 이어지지 않는다
    if (!this.bag.length) { const all = Object.keys(this.table).filter(k => !k.startsWith('tap') && k !== 'shift'); while (all.length) this.bag.push(all.splice(this.r() * all.length | 0, 1)[0]); if (this.bag.at(-1) === this.last) this.bag.unshift(this.bag.pop()); }
    return this.bag.pop();
  }
  step(dt) {
    const s = super.step(dt), { ch, sw } = this, t = this.t;
    if (this.auto && !this.act && this.scene === 'idle' && (this.rest -= dt) <= 0) {
      const small = !this.wasSmall && this.r() < .35, last = this.last; this.wasSmall = small; this.play(small ? 'shift' : this.choose()); if (small) this.last = last; // 고쳐 디디기는 순서에서 뺀다
      this.rest = (.9 + this.r() ** 1.6 * 4.6) * (small ? .6 : 1); // 쉬는 길이가 들쑥날쑥해야 기계처럼 보이지 않는다
    }
    const a = this.act;
    if (a) {
      a.t += dt * a.speed; const { keys, blinks, len } = a.def;
      while (a.i < keys.length && keys[a.i][0] <= a.t) { const k = keys[a.i++][1]; for (const n in k) if (n in ch) ch[n].to = k[n] * a.size; else if (n === 'hop') this.hop(k[n]); else sw[n] = k[n]; }
      while (blinks && a.b < blinks.length && blinks[a.b] <= a.t) { a.b++; this.blinkAt = t; this.blinkLen = .19; this.next.blink = t + 1.6; }
      if (a.t >= len) this.release();
    }
    for (const k in ch) { const c = ch[k]; c.s += (c.w * c.w * (c.to - c.v) - 2 * c.z * c.w * c.s) * dt; c.v += c.s * dt; }
    const shiver = sw.tremble ? Math.sin(t * PI2 * 11) : 0, shake = sw.shake ? Math.sin(t * PI2 * 5.6) : 0, giggle = sw.giggle ? Math.sin(t * PI2 * 5.2) : 0, quiet = a ? .45 : 1;
    // 숨은 더 크게: 가슴이 부풀 때 머리 · 귀가 조금 늦게 따라온다
    s.breath *= 2.1; s.stretch += ch.stretch.v + shiver * .004 + giggle * .012; s.lean = s.lean * quiet + ch.lean.v + giggle * .022; s.lag += -ch.lean.s * .02 - giggle * .02;
    s.headA = s.headA * quiet + ch.headA.v + shake * .06 + shiver * .006; s.headX = s.headX * quiet + ch.headX.v + shake * 4; s.headY += ch.headY.v; s.x = (this.free ? s.x : 0) + ch.x.v;
    s.turn = ch.turn.v + shake * .5; if (sw.shut) s.blink = 1; s.shut = s.blink; s.meow = sw.meow; s.yawn = sw.yawn;
    s.raise = ch.raise.v; s.wag = sw.waving ? Math.sin((t - (this.wagAt ??= t)) * PI2 * 2.7) : (this.wagAt = undefined, 0);
    const ears = -ch.headY.s * .0011 + shake * .1; s.earL = ch.earL.v + ears; s.earR = ch.earR.v + ears; s.tail = ch.tail.v; s.tip = ch.tip.v; s.tailClock = this.tailClock;
    // 1단계(그림 한 장): 표시한 부위의 각도에 더한다. 2단계는 위 값을 바로 쓴다
    if (!this.big) { const a = s.headX + s.turn * 5; if (a < -4) s.headX += -4 + 3 * Math.tanh((a + 4) / 3) - a; } // 볼이 꼬리 쪽으로 너무 가지 않게
    if (!this.big && this.scene !== 'idle') { s.headX = 7 * Math.tanh(s.headX / 7); s.headY = 9 * Math.tanh(s.headY / 9); } // 하트 · 든 팔이 머리에 바짝 붙은 표정 그림
    let n = 0; for (const p of this.part) { if (p.kind === 'ear') { p.base += (n++ ? s.earR : s.earL) * Math.sign(p.amp) * .8; } else if (p.kind === 'tail') { p.base = this.cap(p.base * 1.15 + s.tail, .22, .07); p.tip = this.cap(p.tip * 1.15 + s.tip, .3, .13); } }
    return s;
  }
  cap(v, out, into) { const max = v < 0 ? out : into; return max * Math.tanh(v / max); } // 몸 쪽으로는 덜 휜다(볼 털과 붙어 있어 접히기 쉽다)
}
