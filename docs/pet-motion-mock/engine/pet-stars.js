// 펫마다 다른 연출. 연기는 시간표(목표값)로 적고, 채널마다 빠르기와 출렁임이 다른 용수철이 따라간다. 이어지는 흔들림(날갯짓 · 헤엄 · 꼬리 치기)은 run()이 만든다.
import { Signal } from './pet-kit.js';
const PI2 = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
//             빠르기  출렁(작을수록)
const COMMON = { stretch: [3.1, .36], lean: [2, .5], headA: [2.5, .5], headX: [2.6, .55], headY: [2.7, .5], turn: [3.2, .65], ears: [4.6, .3], x: [2, .6], y: [1.6, .5], rot: [1.5, .55], gust: [1.4, .7] };
class Star {
  constructor({ seed = 7, auto = true, mesh = null } = {}) {
    this.r = rng(seed); this.auto = auto; this.t = 0; this.ph = Array.from({ length: 8 }, () => this.r() * PI2); this.ch = {}; for (const [k, [f, z]] of Object.entries({ ...COMMON, ...this.channels })) this.ch[k] = { v: 0, to: 0, s: 0, w: PI2 * f, z };
    this.sw = {}; this.act = null; this.now = 'idle'; this.rest = 1.5; this.bag = []; this.blinkAt = 1; this.blinkLen = .16; this.breathClock = 0; this.s = { time: 0, breath: 0, stretch: 1, lean: 0, lag: 0, headA: 0, headX: 0, headY: 0, turn: 0, x: 0, y: 0, rot: 0, jump: 0, rump: 0, shut: 0, smile: 0, gust: 0, drive: {}, cheer: 0 };
    for (const [n, lag] of Object.entries(this.parts)) this.s.drive[n] = { a: new Signal(), f: new Signal(), lag, amp: 0, clock: this.r() * 6, curl: 0 }; this.v = {}; for (let i = 0; i < 240; i++) this.step(1 / 120); this.t = 0;
  }
  drift(i, T) { const t = this.t / T * PI2, p = this.ph; return Math.sin(t + p[i]) * .55 + Math.sin(t * .618 + p[i + 1]) * .3 + Math.sin(t * 1.71 + p[i + 2]) * .15; }
  play(name) { const def = this.acts[name]; if (!def) return; this.act = { name, def, t: 0, i: 0, size: name === 'sign' || name === 'tap' ? 1 : .85 + this.r() * .3 }; for (const k in this.ch) this.ch[k].to = 0; this.sw = {}; }
  release() { for (const k in this.ch) this.ch[k].to = 0; this.sw = {}; this.act = null; }
  tap() { this.play('tap'); }
  scene(name) { if (name === this.now) return; if (name === 'cheer' || this.now === 'cheer') { this.swapAt = this.t + .13; this.swapTo = name; this.release(); this.ch.stretch.to = -.13; } else this.now = name; if (name === 'idle') this.rest = 1; }
  spring(k, to, f, z, dt) { const c = this.v[k] ||= { v: 0, s: 0 }, w = PI2 * f; c.s += (w * w * (to - c.v) - 2 * z * w * c.s) * dt; c.v += c.s * dt; return c.v; }
  hop(h) { this.hopAt = this.t; this.hopH = h; this.landed = false; }
  step(dt) {
    this.t += dt; const { s, ch, sw } = this, t = this.t;
    if (this.swapAt && t >= this.swapAt) { this.swapAt = 0; this.now = this.swapTo; s.cheer = this.now === 'cheer' ? 1 : 0; this.since = t; ch.stretch.to = 0; ch.stretch.s = 2.2; if (this.now === 'cheer') this.beat = t + .05; }
    if (this.auto && !this.act && this.now === 'idle' && (this.rest -= dt) <= 0) { if (!this.bag.length) { const all = Object.keys(this.acts).filter(k => k !== 'tap'); while (all.length) this.bag.push(all.splice(this.r() * all.length | 0, 1)[0]); if (this.bag.length > 1 && this.bag.at(-1) === this.last) this.bag.unshift(this.bag.pop()); } this.last = this.bag.pop(); this.play(this.last); this.rest = 1.2 + this.r() ** 1.5 * 4.5; }
    const a = this.act; if (a) { a.t += dt; const K = a.def.keys; while (a.i < K.length && K[a.i][0] <= a.t) { const k = K[a.i++][1]; for (const n in k) if (ch[n]) ch[n].to = k[n] * a.size; else if (n === 'hop') this.hop(k[n]); else sw[n] = k[n]; } if (a.t >= a.def.len) this.release(); }
    for (const k in ch) { const c = ch[k]; c.s += (c.w * c.w * (c.to - c.v) - 2 * c.z * c.w * c.s) * dt; c.v += c.s * dt; }
    const M = this.mood; this.breathClock += dt / M.breath * PI2; const b = this.breathClock + .5 * Math.sin(this.breathClock); s.breath = Math.sin(b) * M.deep;
    s.jump = 0; if (this.hopAt >= 0) { const q = (t - this.hopAt) / (.3 + .16 * Math.sqrt(this.hopH)); if (q < 1) s.jump = 4 * q * (1 - q) * 52 * this.hopH; else { this.hopAt = -1; ch.stretch.s -= 2.2; ch.headY.s += 70; } }
    s.time = t; s.stretch = clamp(1 + ch.stretch.v, .8, 1.16); s.lean = ch.lean.v + this.drift(0, M.swayT) * M.sway * .03; s.lag = -ch.lean.s * .02; s.headA = ch.headA.v + this.drift(2, M.swayT * 1.3) * .03 * M.nod; s.headX = ch.headX.v + this.drift(4, M.swayT * .9) * 1.6 * M.nod; s.headY = ch.headY.v - s.breath * 1.4; s.turn = ch.turn.v + this.drift(1, M.swayT * .7) * .35 * M.nod; s.x = ch.x.v; s.y = -ch.y.v; s.rot = ch.rot.v; s.gust = ch.gust.v; s.rump = 0;
    if (t > this.blinkAt + this.blinkLen) this.blinkAt = t + M.blink * (.5 + this.r()); const q = (t - this.blinkAt) / this.blinkLen; s.shut = sw.shut || q > 0 && q < 1 ? 1 : 0; s.smile = sw.smile ? 1 : 0;
    this.run(dt, s, ch, sw); for (const n in s.drive) { const d = s.drive[n]; d.a.push(d.va || 0); d.f.push(d.vf || 0); }
  }
  advance(dt) { this.left = (this.left || 0) + Math.min(.1, dt); while (this.left >= 1 / 120 - 1e-7) { this.step(1 / 120); this.left -= 1 / 120; } return this.s; }
}
// 몽이: 급하고 신난 아이. 꼬리를 치면 엉덩이가 따라 흔들리고, 망토는 한 박자 늦게 부푼다
class Dog extends Star {
  get channels() { return { wag: [2.6, .8], wind: [1.5, .5], perk: [5, .28] }; }
  get mood() { return { breath: 2.3, deep: 1.3, swayT: 4.1, sway: .8, nod: 1.3, blink: 2.6 }; }
  get acts() {
    return { sign: { len: 3.7, keys: [[0, { stretch: -.1, lean: .05, headY: 13, headA: .06, wag: .05, ears: .2, wind: -.5 }], [.34, { stretch: .03, lean: -.02, headY: -4, headA: -.05, wag: 1, ears: -.12, wind: 1, gust: 1 }], [.42, { hop: .55 }], [1.0, { headA: .09, headX: 6 }], [1.12, { hop: .4 }], [1.35, { headA: -.08, headX: -5, shut: 1 }], [1.95, { headA: .05, headX: 3 }], [2.4, { shut: 0, headA: 0, headX: 0, headY: 0, wag: .55, gust: 0, stretch: 0, lean: 0, ears: 0 }], [3, { wag: 0, wind: 0 }]] },
      tap: { len: 1.8, keys: [[0, { stretch: -.09, headY: 11, ears: .15, shut: 1 }], [.16, { stretch: .05, headY: -6, headA: .13, headX: 9, wag: .8, wind: .4 }], [.6, { headA: -.1, headX: -7 }], [1.05, { headA: 0, headX: 0, headY: 0, stretch: 0, ears: 0, shut: 0 }]] },
      tilt: { len: 2, keys: [[0, { headA: -.05, ears: -.12 }], [.14, { headA: .2, headX: 7, headY: 3, ears: .1, wag: .25 }], [1.3, { headA: 0, headX: 0, headY: 0, ears: 0, wag: 0 }]] },
      sniff: { len: 1.9, keys: [[0, { headY: 9, headX: 8, lean: .035, turn: .8 }], [.35, { sniff: 1 }], [1.2, { sniff: 0, headY: -4, headX: 0, lean: 0, turn: 0 }], [1.5, { headY: 0 }]] } };
  }
  get fields() { return [['tail', 205, 268, -.85, -.5, 20, 110, 1.3, .55], ['cape', 215, 285, -.9, .5, 40, 220, .8, .35]]; }
  run(dt, s, ch, sw) {
    const d = s.drive, cheer = s.cheer ? 1 : 0, wag = clamp(ch.wag.v + cheer * .8, 0, 1.2); this.wp = (this.wp || 0) + dt * PI2 * (1.15 + 2.9 * clamp(wag)); const w = Math.sin(this.wp);
    d.tail.va = w * (.1 + .44 * wag) + .06 * wag; d.tail.lag = .05 + .05 * wag; d.tail.curl = Math.cos(this.wp) * .1 * wag; s.rump = -Math.sin(this.wp - .7) * 11 * wag; s.headX -= s.rump * .22; s.headA += s.rump * .0018; if (sw.sniff) s.headY += Math.sin(this.t * PI2 * 4.5) * 2;
    const e = ch.ears.v - ch.headY.s * .0014 + s.rump * .004; d.earL.va = -e; d.earR.va = e * .9; const wind = ch.wind.v + cheer * .5; d.cape.amp = 3.2 + 11 * Math.abs(wind) + 3 * wag; d.cape.clock += dt * (2.2 + 8 * clamp(Math.abs(wind)) + 4 * wag); d.cape.k = .03;
    d.cape.va = this.spring('cape', clamp(wind * .2 + s.jump * .004 - ch.stretch.s * .02, -.12, .4), 1.7, .3, dt); d.sash.va = this.spring('sash', -s.rump * .012 - ch.lean.s * .3 - s.headX * .01, 1.9, .16, dt); this.bounce(cheer, .9);
  }
  bounce(on, h) { if (on && this.t > this.beat) { this.beat = this.t + .62; this.hop(h); } }
}
// 호야: 느리고 뽐내는 아이. 꼬리를 뒤로 크게 젖혔다가 몸 앞으로 휘감고, 그 안에서 눈을 감는다
class Fox extends Star {
  get channels() { return { tail: [.95, .52], curl: [1.1, .45] }; }
  get mood() { return { breath: 3.9, deep: 1.1, swayT: 6.6, sway: .7, nod: 1, blink: 3.6 }; }
  get acts() {
    return { sign: { len: 5.2, keys: [[0, { tail: -.62, curl: -.25, lean: .03, headA: .04, turn: -.7, stretch: -.03 }], [.55, { tail: 1.55, curl: .5, lean: -.045, turn: .5, gust: 1, headA: -.05 }], [.62, { wrap: 1 }], [1.15, { headA: .1, headY: 13, stretch: -.055, shut: 1, ears: .16, gust: 0 }], [2.7, { shut: 0, headY: 2, headA: -.03 }], [2.95, { tail: -.5, curl: -.4, stretch: .04, headY: -6, lean: .02, ears: -.1, gust: .7 }], [3.75, { tail: 0, curl: 0, stretch: 0, headY: 0, headA: 0, lean: 0, ears: 0, turn: 0, gust: 0 }]] },
      tap: { len: 2.1, keys: [[0, { stretch: -.06, headY: 8, ears: .15, tail: -.12 }], [.16, { stretch: .045, headY: -5, headA: -.1, headX: -5, turn: -.9, tail: .3, curl: .25 }], [.8, { headA: .07, headX: 5, turn: .7, shut: 1, tail: -.15 }], [1.4, { shut: 0, headA: 0, headX: 0, headY: 0, turn: 0, tail: 0, curl: 0, stretch: 0, ears: 0 }]] },
      proud: { len: 2.6, keys: [[0, { headY: -8, headA: -.09, stretch: .035, tail: .16 }], [.5, { shut: 1 }], [1.3, { shut: 0 }], [1.7, { headY: 0, headA: 0, stretch: 0, tail: 0 }]] },
      flick: { len: 2, keys: [[0, { tail: .14, curl: .2 }], [.35, { tail: -.2, curl: -.35, turn: -.6 }], [.9, { tail: 0, curl: .1, turn: 0 }], [1.3, { curl: 0 }]] } };
  }
  get fields() { return [['tail', 205, 345, -.55, -.85, 50, 150, 1.05]]; }
  run(dt, s, ch, sw) {
    const d = s.drive, c = s.cheer; this.cp = (this.cp || 0) + dt * PI2 / (c ? 1.1 : 4.6); d.tail.va = ch.tail.v + (c ? .16 : .055) * Math.sin(this.cp); d.tail.lag = .3; d.tail.curl = ch.curl.v + (c ? .15 : .1) * Math.sin(this.cp - 1.3);
    const over = d.tail.va > .35; this.front = this.front ? d.tail.va > .3 : over && sw.wrap; d.tail.front = this.front ? 1 : 0; s.glow = 1 - ease(.05, .3, Math.abs(d.tail.va));
    const e = ch.ears.v - ch.headY.s * .0014; d.earL.va = -e; d.earR.va = e; d.star.va = this.spring('star', -ch.lean.s * .35 - ch.stretch.s * .06, 1.6, .15, dt); if (c && this.t > this.beat) { this.beat = this.t + .9; this.hop(1.15); }
  }
}
// 올리: 무게 있는 날갯짓. 내리치면 몸이 솟고, 올릴 때 가라앉는다. 책은 바람에 밀렸다가 돌아온다
class Owl extends Star {
  get channels() { return { beat: [1.8, .8], up: [1.5, .5], book: [.9, .35] }; }
  get mood() { return { breath: 3.2, deep: .7, swayT: 5.2, sway: .4, nod: 1.1, blink: 3 }; }
  get acts() {
    return { sign: { len: 4.6, keys: [[0, { up: .34, y: -10, headY: 5, headA: .04, stretch: -.04 }], [.5, { up: 0, beat: 1, stretch: .02, gust: .9, headY: -3 }], [2.7, { beat: .1, up: .12, rot: -.085, x: -8, y: 10, shut: 1, gust: 0 }], [3.4, { rot: 0, x: 0, y: 0, up: 0, shut: 0, beat: 0 }]] },
      tap: { len: 1.9, keys: [[0, { stretch: -.09, headY: 8, up: -.28, shut: 1 }], [.18, { up: .3, stretch: .05, headY: -5, y: 18, headA: .1, book: 1 }], [.55, { up: 0, beat: .45, headA: -.08 }], [1.1, { shut: 0, beat: 0, headA: 0, headY: 0, stretch: 0, y: 0, book: 0 }]] },
      read: { len: 2.8, keys: [[0, { headA: .06, headX: 6, turn: 1.1, book: -.5 }], [1.6, { headA: -.05, headX: -2, turn: 0, shut: 1 }], [2, { shut: 0, headA: 0, headX: 0, book: 0 }]] },
      tilt: { len: 2.2, keys: [[0, { headA: -.16, headX: -4 }], [1.3, { headA: 0, headX: 0 }]] } };
  }
  get fields() { return [['wingL', 195, 262, -.9, -.45, 15, 150, 1.25, .8], ['wingR', 322, 300, 1, .3, 15, 150, .95, .75]]; }
  run(dt, s, ch, sw) {
    const d = s.drive, c = s.cheer, beat = clamp(ch.beat.v + c * .55, 0, 1.1); this.wp = (this.wp || 0) + dt * PI2 * (.62 + .85 * beat); const p = this.wp + .45 * Math.sin(this.wp), f = Math.sin(p), v = Math.cos(p), A = .1 + .4 * beat, a = f * A + ch.up.v; // 내리칠 때 빠르고 올릴 때 느리다
    d.wingL.va = a; d.wingR.va = -a * .85; d.wingL.vf = (.18 + .62 * beat) * clamp(.35 - v * .55, -.4, .9); d.wingR.vf = d.wingL.vf * .9; d.wingL.lag = .13 + .05 * beat; d.wingR.lag = .15 + .05 * beat;
    s.y += this.spring('lift', f * (4 + 26 * beat), 1.5, .5, dt); s.rot += this.drift(5, 5.3) * .025; s.stretch *= 1 - v * .025 * beat; s.headY += v * 3.5 * beat; d.tail.va = this.spring('tail', -v * (.03 + .13 * beat) - s.rot, 1.6, .35, dt); d.tail.lag = .14;
    d.tassel.va = this.spring('tassel', v * .25 * beat - ch.headA.s * .12 + s.headA, 1.8, .14, dt); const push = this.spring('push', beat * Math.max(0, -v), 1.1, .3, dt); d.book.x = 5 * Math.sin(this.t * 1.1) + push * 13 + ch.book.v * 10; d.book.y = 7 * Math.sin(this.t * 1.55 + 1) - push * 11 - ch.book.v * 16; d.book.r = .05 * Math.sin(this.t * 1.3) + push * .12 + ch.book.v * .14;
  }
}
// 나풀: 가볍고 변덕스러운 아이. 날개를 끝까지 접었다가 탁 펴고, 파르르 떤다
class Butterfly extends Star {
  get channels() { return { fold: [2.3, .42], flut: [3, .8], antL: [3.6, .22], antR: [3.9, .22] }; }
  get mood() { return { breath: 2.7, deep: .8, swayT: 3.7, sway: .4, nod: 1.2, blink: 2.8 }; }
  get acts() {
    return { sign: { len: 4.2, keys: [[0, { fold: 1.22, y: -7, stretch: -.05, headY: 5, antL: .22, antR: .2 }], [.85, { fold: -.38, y: 24, stretch: .06, headY: -5, antL: -.25, antR: -.22, gust: 1, rot: -.05 }], [1.35, { fold: .95, y: 8 }], [1.75, { fold: -.2, flut: 1, y: 30, rot: .04, antL: .1, antR: -.12, shut: 1 }], [2.75, { flut: 0, y: 6, rot: 0, gust: 0, shut: 0, antL: 0, antR: 0 }], [3.2, { fold: .3, y: 0, stretch: 0, headY: 0 }], [3.7, { fold: 0 }]] },
      tap: { len: 1.8, keys: [[0, { stretch: -.08, headY: 7, shut: 1, fold: .75, antL: .35, antR: -.3 }], [.2, { stretch: .05, y: 20, headY: -5, headA: .1, fold: -.2, flut: .8 }], [.8, { headA: -.08, flut: 0 }], [1.2, { headA: 0, y: 0, fold: 0, stretch: 0, headY: 0, shut: 0, antL: 0, antR: 0 }]] },
      feel: { len: 2, keys: [[0, { antL: .28 }], [.25, { antL: -.08, antR: .26, turn: .6 }], [.55, { antR: -.1, antL: .16 }], [1, { antL: 0, antR: 0, turn: 0 }]] },
      slow: { len: 2.7, keys: [[0, { fold: .85, y: -3 }], [1.2, { fold: -.12, y: 5 }], [2, { fold: 0, y: 0 }]] } };
  }
  get fields() { return [['fore', 282, 262, -.8, -.6, 20, 170, .72, .8], ['hind', 262, 300, -.95, .32, 20, 180, .62, .7]]; }
  run(dt, s, ch, sw) {
    const d = s.drive, c = s.cheer, fl = clamp(ch.flut.v + c * .5, 0, 1); this.fp = (this.fp || 0) + dt * PI2 * (.42 + 5 * fl); const q = Math.sin(this.fp), fold = ch.fold.v + .2 + .2 * Math.sin(this.fp * (fl > .05 ? 0 : 1)) + fl * .55 * q; const shut = fold > .5 ? .5 + .62 * Math.tanh((fold - .5) / .62) : fold; // 선처럼 얇아지기 전에 멈춘다
    for (const [n, k, late] of [['fore', 1, .1], ['hind', .9, .2], ['back', 1, .1], ['far', .95, .11]]) { const x = d[n]; x.vf = shut * k; x.va = c ? q * .13 : (n === 'far' ? 1 : -1) * -.05 * shut; x.lag = late * (fl > .3 ? .55 : 1); }
    s.y += Math.sin(this.t * 2.1) * 3 - this.spring('bob', -ch.fold.s * .02 + fl * q * 1.6, 2.4, .5, dt) * 5; d.cape.amp = 2.4 + 8 * clamp(Math.abs(ch.fold.s) * .1 + fl); d.cape.clock += dt * (2.4 + 7 * fl + 3 * Math.abs(s.gust)); d.cape.k = .036; d.cape.near = 1 - .42 * (1 - Math.cos(clamp(d.hind.f.ago(.12), 0, 1.2))); d.cape.va = this.spring('cape', clamp(-ch.fold.s * .012 + ch.y.v * -.004, -.16, .16), 1.8, .3, dt); d.veil.amp = 2; d.veil.clock += dt * 3; d.veil.va = d.cape.va * .7;
    const nod = -ch.headY.s * .002 - ch.y.s * .0011; d.antL.va = ch.antL.v + this.spring('al', nod, 3, .18, dt) + .05 * Math.sin(this.t * 1.9); d.antR.va = ch.antR.v + this.spring('ar', nod, 3.4, .18, dt) + .05 * Math.sin(this.t * 2.3 + 1); d.antL.lag = d.antR.lag = .1;
    d.petalA.y = 6 * Math.sin(this.t * 1.2) - 5 * s.gust; d.petalA.x = -14 * s.gust; d.petalA.r = .25 * Math.sin(this.t * .9) - .5 * s.gust; d.petalB.y = 5 * Math.sin(this.t * 1.4 + 2); d.petalB.x = -10 * s.gust; d.petalB.r = .2 * Math.sin(this.t * 1.1 + 1) - .4 * s.gust;
  }
}
// 천마: 느리고 장엄하게. 날개를 높이 들었다가 한 번에 내리치고, 갈기와 꼬리는 바람을 오래 품는다
class Cheonma extends Star {
  get channels() { return { lift: [1.05, .55], cup: [1.2, .55], wind: [.8, .6] }; }
  get mood() { return { breath: 4.2, deep: .7, swayT: 7.4, sway: .3, nod: .9, blink: 3.9 }; }
  get acts() {
    return { sign: { len: 5, keys: [[0, { lift: .3, cup: .5, y: -9, rot: .03, headY: 5, headA: .05, wind: .2 }], [.8, { lift: -.52, cup: -.55, y: 32, rot: -.075, headY: -5, headA: -.05, wind: 1, gust: 1 }], [1.6, { lift: .32, cup: .6, y: 14, rot: -.03 }], [2.25, { lift: -.5, cup: -.5, y: 36, rot: -.08, shut: 1 }], [3.2, { lift: .06, cup: .1, y: 8, rot: 0, headA: 0, headY: 0, gust: 0, wind: .4, shut: 0 }], [4, { lift: 0, cup: 0, y: 0, wind: 0, smile: 0 }]] },
      tap: { len: 2.2, keys: [[0, { headY: 7, headA: .08, lift: -.12, shut: 1, smile: 1, stretch: -.04 }], [.25, { headA: -.1, headX: -4, headY: -5, lift: .2, cup: .3, wind: .6, y: 9, stretch: .03 }], [.95, { headA: .04, headX: 3 }], [1.4, { headA: 0, headX: 0, headY: 0, lift: 0, cup: 0, y: 0, shut: 0, smile: 0, stretch: 0, wind: 0 }]] },
      toss: { len: 2.6, keys: [[0, { headA: .08, headY: 5 }], [.35, { headA: -.13, headY: -5, wind: .8 }], [1.2, { headA: 0, headY: 0, wind: 0 }]] } };
  }
  get fields() { return [['wingL', 275, 225, -.75, -.65, 15, 170, .85, .8], ['wingR', 385, 190, .5, -.85, 15, 130, .8, .7], ['tail', 240, 300, -.95, .3, 60, 230, .8]]; }
  run(dt, s, ch, sw) {
    const d = s.drive, c = s.cheer; this.cp = (this.cp || 0) + dt * PI2 / (c ? 1.25 : 3.4); const q = Math.sin(this.cp), a = ch.lift.v + q * (c ? .2 : .055), f = ch.cup.v + (c ? .3 : .12) * Math.cos(this.cp);
    d.wingL.va = a; d.wingR.va = -a * .5; d.wingL.vf = f; d.wingR.vf = f * .9; d.wingL.lag = .26; d.wingR.lag = .24; s.y += Math.sin(this.cp - 1) * -5; const w = clamp(ch.wind.v + c * .5, 0, 1.2), pull = this.spring('pull', clamp(ch.y.s * .0021, -.2, .2), 1, .35, dt);
    d.tail.amp = 6.5 + 13 * w; d.tail.k = .026; d.tail.clock += dt * (1.7 + 2.6 * w); d.tail.va = -pull * 1.1 + (c ? .05 * q : 0); d.tail.lag = .35; d.mane.amp = 3 + 7 * w; d.mane.k = .04; d.mane.clock += dt * (2 + 3 * w); d.mane.va = pull * .8 + w * .06; d.mane.lag = .3;
    d.sash.amp = 3 + 6 * w; d.sash.k = .05; d.sash.clock += dt * (2.4 + 4 * w); d.sash.va = -pull; d.tuft.amp = 3 + 4 * w; d.tuft.k = .05; d.tuft.clock += dt * 2.4; d.tuft.va = pull * .6;
  }
}
// 별고래: 물속의 무게. 힘은 몸에서 꼬리로 천천히 건너가고, 지느러미는 물에 끌린다. 행성은 앞뒤로 돈다
class Whale extends Star {
  get channels() { return { swim: [.8, .8], fin: [.9, .5], go: [.55, .85] }; }
  get mood() { return { breath: 5, deep: .8, swayT: 8, sway: .3, nod: 0, blink: 4.2 }; }
  get acts() {
    return { sign: { len: 6, keys: [[0, { rot: .07, y: -14, fin: .25, swim: .3 }], [.7, { rot: -.1, y: 26, x: 12, swim: 1, fin: -.36, go: 1, gust: .5 }], [2.2, { rot: .03, y: 12, fin: .3 }], [3.2, { rot: -.05, y: 18, fin: -.25, shut: 1, smile: 1 }], [4.1, { rot: 0, y: 0, x: 0, fin: 0, swim: .2, shut: 0, gust: 0 }], [4.4, { go: 0, smile: 0 }]] },
      tap: { len: 2.6, keys: [[0, { stretch: -.05, y: -8, fin: .3, shut: 1, smile: 1 }], [.3, { stretch: .035, y: 14, rot: -.06, fin: -.3, swim: .7 }], [1.3, { rot: .02, fin: .1 }], [1.9, { rot: 0, y: 0, fin: 0, swim: 0, stretch: 0, shut: 0, smile: 0 }]] },
      fin: { len: 3, keys: [[0, { fin: -.4, rot: -.03 }], [1.1, { fin: .15, rot: .02 }], [2, { fin: 0, rot: 0 }]] } };
  }
  get fields() { return [['body', 420, 185, -1, .1, 90, 330, 1.15]]; }
  run(dt, s, ch, sw) {
    const d = s.drive, c = s.cheer, w = clamp(ch.swim.v + c * .5, 0, 1.1); this.cp = (this.cp || 0) + dt * PI2 / (3.6 - 1.7 * w); const q = Math.sin(this.cp); d.body.va = q * (.05 + .13 * w); d.body.lag = .75; s.rot += Math.sin(this.cp + .9) * (.012 + .03 * w); s.y += Math.sin(this.cp + 1.9) * (5 + 9 * w);
    d.fluke.va = Math.sin(this.cp - 2.3) * (.08 + .2 * w); d.fluke.lag = .3; d.finN.va = ch.fin.v * .5 + Math.sin(this.cp - .9) * (.06 + .08 * w); d.finN.vf = ch.fin.v * .9 + Math.sin(this.cp - 1.5) * (.16 + .22 * w); d.finN.lag = .45; d.finF.va = -ch.fin.v * .5 - Math.sin(this.cp - .6) * (.07 + .07 * w); d.finF.vf = Math.abs(ch.fin.v) * .7; d.finF.lag = .4; d.crown.va = this.spring('crown', -s.rot * .5 - ch.y.s * .0012, 1.8, .2, dt);
    this.op = (this.op || 0) + dt * PI2 / 4.6 * clamp(ch.go.v, 0, 1); if (ch.go.v < .02) this.op = 0; const g = ease(0, 1, ch.go.v);
    for (const [n, x, y, u0] of [['planetA', 220, 113, -2.2], ['planetB', 100, 315, 2.7]]) { const u = u0 + this.op, near = Math.sin(u), X = 262 + 218 * Math.cos(u) + 36 * near, Y = 240 + 82 * near - 88 * Math.cos(u), p = d[n], bob = Math.sin(this.t * 1.1 + u0) * 4; p.x = (X - x) * g + Math.cos(this.t * .8 + u0) * 3 * (1 - g); p.y = (Y - y) * g + bob * (1 - g); p.z = 1 + (near * .26) * g; p.light = 1 + near * .12 * g; p.r = Math.sin(this.t * .7 + u0) * .06; p.front = g > .25 && near > 0 ? 1 : 0; }
  }
}
Object.defineProperty(Dog.prototype, 'parts', { get: () => ({ tail: .1, cape: .3, earL: .06, earR: .07, sash: .1 }) });
Object.defineProperty(Fox.prototype, 'parts', { get: () => ({ tail: .3, earL: .06, earR: .07, star: .06 }) });
Object.defineProperty(Owl.prototype, 'parts', { get: () => ({ wingL: .16, wingR: .18, tail: .14, tassel: .08, book: 0 }) });
Object.defineProperty(Butterfly.prototype, 'parts', { get: () => ({ fore: .1, hind: .2, back: .22, far: .11, cape: .25, veil: .2, antL: .1, antR: .1, petalA: 0, petalB: 0 }) });
Object.defineProperty(Cheonma.prototype, 'parts', { get: () => ({ wingL: .26, wingR: .24, tail: .35, mane: .3, sash: .25, tuft: .2 }) });
Object.defineProperty(Whale.prototype, 'parts', { get: () => ({ body: .75, fluke: .3, finN: .45, finF: .4, crown: .05, planetA: 0, planetB: 0 }) });
export const STARS = { dog: Dog, fox: Fox, owl: Owl, butterfly: Butterfly, cheonma: Cheonma, whale: Whale };
