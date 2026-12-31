// 화면에 놓는 펫 한 마리. 지금의 <img>를 그대로 두고 그 위에 캔버스를 얹는다: 안 되면 언제든 지금 그림으로 돌아간다.
import { buildMesh, deform, SIZE } from './pet-rig.js';
import { Motion, SCENES } from './pet-motion.js';
import { Stage, atlasOf } from './pet-gl.js';
export const PADDING = .14; // 폴짝 · 꼬리가 나갈 자리(그림 크기의 14%)
const pictures = new Map();
const picture = src => { let p = pictures.get(src); if (!p) { const i = new Image(); i.src = src; p = i.decode().then(() => i); pictures.set(src, p); p.catch(() => pictures.delete(src)); if (pictures.size > 12) pictures.delete(pictures.keys().next().value); } return p; };

// 펫 하나의 자료: 자동 값 + 몸 종류 + (있으면) 표시. 화면 하나에 여러 번 써도 된다.
export function petInfo(pet, form, { auto, kinds = {}, rigs = {} }) {
  const word = form === 0 ? kinds[`${pet}-0`] ?? 'egg' : kinds[`${pet}-${form}`] ?? kinds[pet] ?? 'stand', [k, y, calm] = String(word).split(':'); // 종류:받침 높이:얌전한 정도
  const rig = rigs[pet]?.[form] || null;
  return { pet, form, mood: form === 0 && word === 'egg' ? 'egg' : rigs[pet]?.mood || 'basic', calm: Number(calm || 1), kind: { k, y: y ? Number(y) : undefined }, auto: pose => auto[pose ? `${form}-${pose}` : `${form}`] || null, rig: pose => rig?.[pose || 'still'] || null, has: pose => !!auto[`${form}-${pose}`], first: rig?.still || null };
}

export class PetPlayer { // 그림 묶음 + 움직임. 캔버스는 밖에서 받는다(한 마리용 · 모음용 공용)
  constructor(stage, info, { src, seed = 7, acts = null, auto = true } = {}) { // acts: 동작 감독(pet-acts.js의 ActMotion)
    this.stage = stage; this.info = info; this.src = src; this.cards = new Map(); this.now = null; this.old = null; this.k = 1;
    const b = info.auto('').b, wide = (b[2] - b[0]) / (b[3] - b[1]);
    this.acts = !!acts; this.motion = new (acts || Motion)({ auto, mood: info.mood, kind: info.kind.k, calm: Math.min(1, 1.15 / wide) * info.calm, parts: info.first?.parts || [], size: b[3] - b[1], seed });
  }
  async card(pose) {
    let c = this.cards.get(pose); if (c) return c;
    const auto = this.info.auto(pose), rig = this.info.rig(pose), blink = rig?.eyes && rig.shut && this.info.has('happy');
    const [img, happy] = await Promise.all([picture(this.src(pose)), blink ? picture(this.src('happy')) : null]);
    c = this.cards.get(pose); if (c) return c; if (this.ended) return null;
    const mesh = buildMesh(auto, this.info.kind.y && pose ? { ...this.info.kind, y: baseOf(this.info, pose) } : this.info.kind, rig, this.acts);
    c = { pose, mesh, gl: this.stage.add(atlasOf(img, mesh, rig, happy), mesh) }; this.cards.set(pose, c); return c;
  }
  async start() { this.now = await this.card(''); }
  // 장면 바꾸기: 새 그림을 다 풀어 둔 뒤 움츠리고, 가장 낮을 때 그림을 바꾸고, 펴지며 이어진다
  async scene(name) {
    const want = SCENES[name] || '', pose = want && this.info.has(want) ? want : ''; const ask = this.ask = (this.ask || 0) + 1;
    const next = await this.card(pose); if (ask !== this.ask || !next) return;
    if (next !== this.now) { this.next = next; this.wait = .12; this.motion.state = null; this.motion.air = false; this.motion.crouch(); }
    this.motion.setScene(name);
  }
  update(dt) {
    const s = this.motion.advance(dt);
    if (this.next) { this.wait -= dt; if (this.wait <= 0) { this.old = this.now; this.now = this.next; this.next = null; this.k = this.acts ? 1 : 0; this.settle = this.acts ? 1 : 0; this.motion.spring(1.7); if (this.acts) this.tidy(); } }
    if (this.settle > 0) this.settle = Math.max(0, this.settle - dt / .18);
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / .1); if (this.k === 1) { this.old = null; this.tidy(); } }
    return s;
  }
  // 그림 판은 셋까지만(가만히 + 지금 + 바로 전): 그래픽 기억 공간이 계속 늘지 않는다
  tidy() { for (const [pose, c] of this.cards) if (this.cards.size > 3 && pose && c !== this.now && c !== this.next) { this.stage.drop(c.gl); this.cards.delete(pose); } }
  draw(box) {
    if (!this.now) return; const s = this.motion.s, k = this.k, e = k * k * (3 - 2 * k);
    if (this.settle > 0 && this.old) { // 겹치지 않고 바로 바꾸되, 새 그림을 앞 그림의 키 · 머리 자리에서 출발시켜 제자리로 데려온다
      const a = this.old.mesh, b = this.now.mesh, g = this.settle ** 2 * (3 - 2 * this.settle), ky = 1 + ((a.base - a.top) / (b.base - b.top) - 1) * g, x = (a.cx - b.cx) * g, h = a.head && b.head;
      return this.paint(this.now, 1, { ky, x, shade: 1, hx: h ? (a.head[0] - b.head[0]) * g - x : 0, hy: h ? b.head[1] + (a.head[1] - b.head[1]) * g - (b.base - (b.base - b.head[1]) * ky) : 0 }, box);
    }
    if (this.old && k < 1) { // 두 그림의 키 · 가운데를 서로 맞춰 가며 겹친다. 뒤 그림은 불투명하게 두어 몸이 비치지 않는다
      const a = this.old.mesh, b = this.now.mesh, ha = a.base - a.top, hb = b.base - b.top, high = ha + (hb - ha) * e, mid = a.cx + (b.cx - a.cx) * e;
      const back = k < .5 ? 1 : 2 - 2 * k, front = Math.min(1, k * 2);
const fit = (m, go) => { // 이 그림을 두 그림 사이(go: 상대 쪽으로 간 정도)로 옮긴다. 머리 표시가 있으면 얼굴 자리도 맞춘다
        const o = m === a ? b : a, shade = 1 - go, ky = high / (m.base - m.top), x = mid - m.cx; if (!a.head || !b.head) return { ky, x, shade };
        const X = m.head[0] + (o.head[0] - m.head[0]) * go, Y = m.head[1] + (o.head[1] - m.head[1]) * go; return { ky, x, shade, hx: X - m.head[0] - x, hy: Y - (m.base - (m.base - m.head[1]) * ky) };
      };
      s.pop = 1; this.paint(this.old, back, fit(a, e), box); s.pop = .5 + .5 * e; this.paint(this.now, front, fit(b, 1 - e), box); s.pop = 1;
    } else this.paint(this.now, 1, null, box);
  }
  paint(card, fade, fit, box) { this.stage.draw(card.gl, deform(card.mesh, this.motion.s, fade, fit), box); }
  end() { this.ended = true; for (const c of this.cards.values()) this.stage.drop(c.gl); this.cards.clear(); }
}
// 받침(바위 · 가지) 높이는 단계마다 한 번만 적고, 표정 그림에는 발 위치 차이만큼 옮겨 쓴다
const baseOf = (info, pose) => info.kind.y + info.auto(pose).b[3] - info.auto('').b[3];

// 한 마리 화면: 안 보이면 멈추고, '움직임 줄이기' · 느린 폰 · WebGL 없음이면 지금 그림으로
export class PetLive {
  constructor(box, info, options) {
    this.box = box; this.info = info; this.o = options; this.img = box.querySelector('img'); this.mode = 'still'; this.why = ''; this.slow = 0; this.cap = 0; this.cost = 0; this.seen = true;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.onCalm = () => this.calm.matches ? this.still('움직임 줄이기') : this.start(); this.calm.addEventListener('change', this.onCalm);
    this.onHide = () => this.run(); document.addEventListener('visibilitychange', this.onHide);
    this.eye = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.run(); }); this.eye.observe(box);
    this.ready = this.start();
  }
  async start() {
    if (this.mode === 'live') return; if (this.calm.matches && !this.o.force) return this.still('움직임 줄이기');
    try {
      const c = this.canvas = document.createElement('canvas'); c.className = 'pet-live'; const css = this.box.clientWidth, full = css * (1 + PADDING * 2), dpr = Math.min(devicePixelRatio || 1, 2);
      c.width = c.height = Math.round(full * dpr); Object.assign(c.style, { position: 'absolute', left: -PADDING * 100 + '%', top: -PADDING * 100 + '%', width: (1 + PADDING * 2) * 100 + '%', height: (1 + PADDING * 2) * 100 + '%', pointerEvents: 'none' });
      this.stage = new Stage(c, this.o.gl); this.player = new PetPlayer(this.stage, this.info, this.o); await this.player.start(); if (this.ended) return;
      c.addEventListener('webglcontextlost', () => this.mode === 'live' && this.still('그래픽 기억 공간이 비워짐'));
      const pad = c.width * PADDING / (1 + PADDING * 2); this.place = [pad, pad, c.width - pad * 2];
      this.mode = 'live'; this.paint(0); this.box.append(c); this.img.style.visibility = 'hidden'; this.run();
    } catch (error) { this.still('WebGL 없음: ' + error.message); }
  }
  still(why) { this.mode = 'still'; this.why = why; cancelAnimationFrame(this.raf); this.raf = 0; this.player?.end(); this.stage?.end(); this.canvas?.remove(); this.player = this.stage = null; this.img.style.visibility = ''; this.o.onStill?.(why); }
  run() {
    const go = this.mode === 'live' && this.seen && !document.hidden && !this.o.manual; if (!go) { cancelAnimationFrame(this.raf); this.raf = 0; return; }
    if (this.raf) return; let last = 0;
    const loop = now => {
      this.raf = requestAnimationFrame(loop); const gap = now - last; if (!last) { last = now; return; }
      if (this.cap && gap < this.cap - 4) return; last = now;
      // 긴 프레임이 이어지는 폰: 먼저 1초 30번으로, 그래도 느리면 지금 그림으로
      this.slow = gap > (this.cap ? 48 : 26) && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - .5);
      if (this.slow > 45) { this.slow = 0; if (this.cap) return this.still('느린 폰'); this.cap = 33; }
      this.paint(Math.min(.1, gap / 1000));
    };
    this.raf = requestAnimationFrame(loop);
  }
  paint(dt) { const t = performance.now(); this.player.update(dt); this.stage.clear(); this.player.draw(this.place); this.cost = this.cost * .95 + (performance.now() - t) * .05; this.o.onFrame?.(this); }
  scene(name) { this.name = name; return this.player?.scene(name); }
  // 손가락 자리(상자 기준 px) → 몸 가운데에서 얼마나 옆 · 머리에 얼마나 닿았나
  touch(x, y) { const w = this.box.clientWidth, m = this.player?.now?.mesh; if (!m) return; const px = x / w * SIZE, py = y / w * SIZE; this.player.motion.pet((px - (m.head?.[0] ?? m.cx)) / (m.W * .38), 1 - Math.min(1, Math.abs(py - m.top - m.H * .08) / (m.H * .4))); }
  end() { this.ended = true; this.still('끝'); this.eye.disconnect(); document.removeEventListener('visibilitychange', this.onHide); this.calm.removeEventListener('change', this.onCalm); }
}
