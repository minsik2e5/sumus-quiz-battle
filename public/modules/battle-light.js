// V13.285 야차전 타격 빛. 속성마다 그림이 다르고(assets/arena/mat-*), 약하게 · 세게 맞은 것이 크기와 조각 · 자국으로 다르다.
// reward-light.js 엔진을 경기장 크기의 캔버스 한 장으로 쓴다. 조각마다 요소를 만들던 것(필터 그림자 포함)을 대신해 더 가볍다.
// 준비(그림 받기 · 물들이기)는 대결 화면이 뜰 때 한 번. 준비 전 · 몬스터의 공격은 battle-fx.js가 그대로 그린다.
import { light, warm, image, cutout } from './reward-light.js';
import { ELEMENTS, fxIsLite } from './battle-fx.js';

const rnd = (a, b) => a + Math.random() * (b - a), OVER = 'source-over';
// 속성마다 쓰는 그림: [이름, 방법] (c: 검은 바탕 → 투명, i: 흰 바탕 자국, 없으면 투명 그림 그대로)
export const HIT_ART = {
  flame: [['flame', 'c'], ['smoke'], ['scorch', 'i']], ice: [['frost', 'c'], ['shard'], ['crack-star', 'i']], water: [['splash'], ['drop']], leaf: [['leaf'], ['petal'], ['swirl']],
  earth: [['rock-a'], ['rock-b'], ['dust'], ['pebbles'], ['crater', 'i']], wind: [['swirl'], ['speed']], toxic: [['bubble'], ['smoke']], star: [['stardust', 'c']]
};
// 세기 1 약하게 · 2 보통 · 3 세게 · 4 치명타와 스킬: 타격 크기(px) · 튀는 조각 · 파편 · 남는 시간(초)
export const HIT_POWER = { 1: { R: 46, sparks: 9, bits: 5, stay: .42 }, 2: { R: 54, sparks: 12, bits: 6, stay: .46 }, 3: { R: 63, sparks: 17, bits: 9, stay: .58 }, 4: { R: 74, sparks: 22, bits: 12, stay: .74 } };

export async function battleLight(arena, { w, h }, keys) {
  const els = [...new Set(keys)].filter(k => HIT_ART[k]), art = {};
  // 하나씩 나누어 준비한다(대결 화면이 뜰 때 한 번에 몰리지 않게). 쓰는 색만 물들인다.
  const rest = () => new Promise(r => setTimeout(r, 16));
  for (const [name, how] of els.flatMap(k => HIT_ART[k])) if (!art[name]) { art[name] = await (how ? cutout(name, { ink: how === 'i' }) : image(`/assets/arena/mat-${name}.webp`)); await rest(); }
  for (const k of els) { const { c1, c2, c3 } = ELEMENTS[k]; for (const row of [[['glow'], [c1]], [['ring'], [c3, c2]], [['burst'], [c1]], [['streak', 'star'], [c1, c3]], [['ember'], [c1, c2]], [['star'], ['#ffffff']]]) { await warm([row]); await rest(); } }
  // 하얀 그림(연기 · 바람)은 밝은 경기장에서 안 보여서 속성 색을 입혀 둔다.
  const dye = (name, color, k) => { const im = art[name]; if (!im) return null; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 192; c.height = Math.round(192 * im.height / im.width); g.drawImage(im, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = k; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; };
  if (els.includes('toxic')) art.fog = dye('smoke', ELEMENTS.toxic.c1, .72);
  if (els.includes('wind')) { art.gust = dye('swirl', ELEMENTS.wind.c1, .62); art.dash = dye('speed', ELEMENTS.wind.c1, .5); }
  if (!arena.isConnected) return null;
  const cv = document.createElement('canvas'); cv.className = 'yb-light'; cv.setAttribute('aria-hidden', 'true'); arena.appendChild(cv);
  const L = light(cv, null, null, { w, h, k: fxIsLite() ? .6 : 1, cap: 90, q: 1 });
  const pic = (name, o) => art[name] && L.add({ img: art[name], mix: OVER, ...o });
  const n = v => Math.max(1, Math.round(v * (fxIsLite() ? .5 : 1)));
  return {
    w, h, arena, has: el => els.includes(el), freeze: L.freeze, stop() { L.stop(); cv.remove(); },
    // 날아가는 공격: 빛 덩어리와 꼬리, 속성 그림 하나.
    shot(from, to, el, { big = false, ms = 230 } = {}) {
      const P = ELEMENTS[el], C = [P.c1, P.c2], dx = to.x - from.x, dy = to.y - from.y, side = Math.random() < .5 ? -1 : 1, s = big ? 62 : 42, bend = big ? 14 : 26;
      const go = (p, u) => { const e = u * u * (3 - 2 * u) * .4 + u * u * .6, q = Math.sin(u * Math.PI) * bend * side, l = Math.hypot(dx, dy) || 1; p.x = from.x + dx * e - dy / l * q; p.y = from.y + dy * e + dx / l * q; };
      for (let i = 0; i < n(big ? 8 : 6); i++) L.add({ kind: i ? 'ember' : 'glow', x: from.x, y: from.y, color: C[i % 2], s: i ? [s * (.8 - i * .07), s * .2] : [s * 1.2, s * 1.7], a: [.12, .97], op: i ? .9 - i * .08 : 1, delay: i * .016, max: ms / 1000, path: go });
      const head = { flame: 'flame', ice: 'shard', water: 'drop', leaf: 'leaf', earth: 'rock-a', wind: 'gust', toxic: 'bubble' }[el], a = Math.atan2(dy, dx);
      if (head) pic(head, { x: from.x, y: from.y, s: [s * .6, s * (el === 'flame' ? 1.2 : .9)], a: [.1, .97], max: ms / 1000, rot: el === 'flame' || el === 'water' ? a + Math.PI / 2 : 0, vr: el === 'flame' || el === 'water' || el === 'toxic' ? 0 : 16, path: go, mix: el === 'flame' ? 'lighter' : OVER });
      else L.add({ kind: 'star', x: from.x, y: from.y, color: C[0], s: [s * .7, s * 1.2], a: [.1, .97], max: ms / 1000, vr: 9, path: go });
    },
    // 맞은 순간. 파편은 때린 쪽의 반대로 더 많이 튄다.
    hit(at, from, el, power = 1) {
      const P = ELEMENTS[el], C = [P.c1, P.c2], { R, sparks, bits, stay } = HIT_POWER[power], { x, y } = at, aim = Math.atan2(y - from.y, x - from.x), foot = y + R * .5;
      const out = (spread = 1.1) => aim + (Math.random() + Math.random() - 1) * spread * 1.6;
      // 경기장이 밝아서 큰 빛을 더하기로 겹치면 하얗게만 보인다: 큰 빛은 얹기(OVER)로 옅게, 색이 보이게.
      L.add({ kind: 'glow', mix: OVER, x, y, color: P.c1, s: [R * 1.2, R * 2.8], ease: 3, a: [.02, .2], max: .34 + power * .05, op: .42 });
      L.add({ kind: 'burst', mix: OVER, x, y, color: P.c1, s: [R * .7, R * 2.3], ease: 4, a: [.02, .3], max: .2 + power * .05, op: .7, rot: rnd(0, 6) });
      if (power >= 2) L.add({ kind: 'ring', mix: OVER, x, y, color: P.c3, s: [R * .4, R * 3], ease: 3, a: [.02, .2], max: .42, op: .9 });
      if (power >= 3) L.add({ kind: 'ring', x, y, color: P.c2, s: [R * .3, R * 3.6], ease: 2.6, a: [.02, .2], max: .5, delay: .07, op: .75 });
      if (power === 4) for (const r of [-.5, .5]) L.add({ kind: 'star', x, y, color: '#ffffff', s: [R * 1.7, R * .4], a: [.02, .3], max: .28, rot: r });
      for (let i = 0; i < n(sparks); i++) { const a = i % 4 ? out() : rnd(0, 6.283), v = R * rnd(2.4, 6.2); L.add({ kind: 'streak', mix: OVER, long: 300, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .9, g: 220, color: i % 2 ? P.c3 : P.c1, s: [rnd(14, 20) + power * 3, 6], a: [.02, .4], max: rnd(.34, .54) + power * .05 }); }
      const chunk = (name, k, o = {}) => { for (let i = 0; i < n(bits * k); i++) { const a = out(1.3), v = R * rnd(1.6, 3.8); pic(name, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, g: 620, drag: .97, rot: rnd(0, 6), vr: rnd(-10, 10), s: Array(2).fill(rnd(12, 18) + power * 2.6), a: [.02, .65], max: stay + rnd(.1, .3), ...o }); } };
      if (el === 'flame') {
        if (power >= 3) pic('scorch', { x, y: foot, s: [R * 1.5, R * 1.7], a: [.05, .5], max: stay + .5, op: .5 });
        for (let i = 0; i < n(3 + power * 2); i++) { const a = out(1.6), d = R * rnd(.1, .7); pic('flame', { mix: 'lighter', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * .6, vy: -rnd(40, 110) - power * 14, s: [R * rnd(.5, .8), R * rnd(1, 1.5)], ease: 2, a: [.12, .3], max: stay + rnd(0, .2), delay: i * .014, rot: rnd(-.3, .3) }); }
        for (let i = 0; i < n(bits); i++) L.add({ kind: 'ember', x: x + rnd(-R, R) * .6, y, vx: rnd(-50, 50), vy: -rnd(60, 170), color: P.c2, s: [rnd(10, 18), 4], a: [.1, .5], max: stay + rnd(.2, .5), blink: 14 });
        if (power >= 3) pic('smoke', { x, y: y - R * .2, vy: -50, s: [R, R * 2], ease: 2, a: [.3, .4], max: stay + .4, op: .28, delay: .08 });
      } else if (el === 'ice') {
        pic('frost', { x, y, s: [R * .5, R * 2.5], ease: 4, a: [.03, .35], max: stay + .1, rot: rnd(0, 1), vr: .6 }); chunk('shard', 1);
        if (power >= 3) pic('crack-star', { x, y, s: [R * 1.8, R * 2], ease: 5, a: [.02, .5], max: stay + .15, op: .55, rot: rnd(0, 6) });
      } else if (el === 'water') {
        pic('splash', { x, y: y - R * .15, s: [R * .7, R * (1.9 + power * .12)], ease: 3, a: [.04, .4], max: stay }); if (power >= 3) pic('splash', { x: x + Math.cos(aim) * R * .5, y: y - R * .1, s: [R * .4, R * 1.5], ease: 3, a: [.04, .4], max: stay, delay: .07, rot: .4, op: .8 });
        chunk('drop', 1.3, { g: 760, vr: 0, rot: 0 });
      } else if (el === 'leaf') {
        pic('swirl', { x, y, s: [R * .8, R * 2.5], ease: 2.4, a: [.06, .35], max: stay, vr: 9, op: .7 });
        for (let i = 0; i < n(bits * 1.5); i++) { const a0 = rnd(0, 6.283), r1 = R * rnd(.8, 1.7), t = rnd(3, 5); pic(i % 4 ? 'leaf' : 'petal', { x, y, s: Array(2).fill(rnd(15, 22) + power * 2), a: [.05, .6], max: stay + rnd(.2, .45), rot: a0, vr: rnd(5, 11), flip: rnd(4, 9), path: (p, u) => { const e = 1 - (1 - u) ** 2.4, a = a0 + e * t; p.x = x + Math.cos(a) * r1 * e + Math.cos(aim) * R * .5 * e; p.y = y + Math.sin(a) * r1 * e * .8 + u * u * 26; } }); }
      } else if (el === 'earth') {
        if (power >= 2) pic('crater', { x, y: foot, s: [R * 1.3, R * 1.7], ease: 5, a: [.02, .55], max: stay + .45, op: power >= 3 ? .6 : .35 });
        for (const k of power >= 2 ? [-1, 1] : [0]) pic('dust', { x: x + k * R * .3, y: foot - 6, vx: k * 90, drag: .92, s: [R * .8, R * 1.8], ease: 2.4, a: [.05, .25], max: stay + .2, op: .75 });
        chunk('rock-a', .6, { g: 860 }); chunk('rock-b', .5, { g: 860 }); if (power >= 3) pic('pebbles', { x, y, s: [R, R * 2.4], ease: 3, a: [.02, .4], max: stay });
      } else if (el === 'wind') {
        for (let i = 0; i < (power >= 3 ? 2 : 1); i++) pic('gust', { x, y, s: [R * .5, R * (2.6 + i * .7)], ease: 3, a: [.04, .4], max: stay + i * .08, rot: i * 2, vr: i ? -15 : 17, op: .9, delay: i * .05 });
        for (let i = 0; i < n(1 + power); i++) { const q = (i - power / 2) * R * .34; pic('dash', { x: x - Math.sin(aim) * q, y: y + Math.cos(aim) * q, vx: Math.cos(aim) * R * 4, vy: Math.sin(aim) * R * 4, drag: .9, s: [R * 1.1, R * 2], a: [.05, .3], max: .3 + power * .03, rot: aim, delay: i * .018, op: .85 }); }
      } else if (el === 'toxic') {
        for (let i = 0; i < n(1 + power); i++) pic('fog', { x: x + rnd(-R, R) * .4, y: y + rnd(-R, R) * .25, vy: -34, s: [R * .6, R * 1.6], ease: 2, a: [.12, .3], max: stay + .3, op: .5, vr: rnd(-1, 1) });
        chunk('bubble', 1.5, { g: -150, vr: 0, rot: 0, drag: .955, max: stay + rnd(.25, .5) });
      } else {
        pic('stardust', { x, y, s: [R * .7, R * 2.7], ease: 3, a: [.04, .4], max: stay + .12, vr: 1.2 });
        for (let i = 0; i < n(bits * 1.2); i++) { const a = out(1.9), v = R * rnd(1.6, 4); L.add({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, drag: .92, g: 90, vr: rnd(-5, 5), mix: OVER, color: i % 3 ? P.c1 : P.c3, s: [rnd(24, 34) + power * 4, 8], a: [.03, .5], max: stay + rnd(.1, .35), blink: 15 }); }
      }
    }
  };
}
