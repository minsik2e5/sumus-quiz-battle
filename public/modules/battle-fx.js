// V13.115 전투 효과 2탄: 펫 속성별 공격 · 스킬 컷인 · 막기 · 회복 · 파워업 · 독 · 콤보 등급 · 속도선.
// Presentation only (the rules are in battle-engine.js). Everything is drawn over the arena element
// with the Web Animations API and removes itself; the caller (battle.js) never calls these when the
// player asked for less motion. At most FX2_MAX pieces live at once, so a slow phone is never swamped.

/* ---------- 속성 ---------- */
export const ELEMENTS = {
  flame: { name: '불꽃', c1: '#ff7a1a', c2: '#ffd23f', c3: '#e5172f' },
  ice: { name: '얼음', c1: '#8fdcff', c2: '#effaff', c3: '#3da5e0' },
  water: { name: '물', c1: '#4fb6ff', c2: '#d4f1ff', c3: '#1f7fd1' },
  leaf: { name: '풀', c1: '#6bd36a', c2: '#d4f5a0', c3: '#2f9e4a' },
  earth: { name: '바위', c1: '#c68f58', c2: '#f3dbb0', c3: '#7a5330' },
  wind: { name: '바람', c1: '#8fe0c8', c2: '#f0fffa', c3: '#3fb594' },
  toxic: { name: '독', c1: '#b266e8', c2: '#ecd0ff', c3: '#6b2fa8' },
  star: { name: '별빛', c1: '#ffd23f', c2: '#fff6c8', c3: '#f29a1f' }
};
// Which element a pet attacks with (by its look). A pet not listed attacks with star light.
export const PET_ELEMENT = {
  dragon: 'flame', phoenix: 'flame', fox: 'flame', redpanda: 'flame', jujak: 'flame', pumpkincat: 'flame',
  penguin: 'ice', arcticfox: 'ice', sheep: 'ice', baekho: 'ice',
  shark: 'water', otter: 'water', elephant: 'water', chinchilla: 'ice', meerkat: 'earth', guineapig: 'earth', hippo: 'earth', raccoondog: 'leaf', sloth: 'leaf', longtit: 'wind', platypus: 'toxic', duck: 'water', whale: 'water', seal: 'water', octopus: 'water', dolphin: 'water', seahorse: 'water', hermitcrab: 'water', frog: 'water', turtle: 'water', cheongryong: 'water', capybara: 'water',
  panda: 'leaf', koala: 'leaf', deer: 'leaf', squirrel: 'leaf', rabbit: 'leaf', alpaca: 'leaf',
  bear: 'earth', hedgehog: 'earth', hamster: 'earth', pig: 'earth', hyeonmu: 'earth',
  wolf: 'wind', owl: 'wind', parrot: 'wind', cat: 'wind', sapsaree: 'wind', cheonma: 'wind', dog: 'wind',
  snake: 'toxic', crocodile: 'toxic', ghost: 'toxic', gumiho: 'toxic',
  // V13.168 새 펫 14종(별빛: 윙윙 · 황룡)
  mouse: 'earth', calf: 'earth', tiger: 'flame', pony: 'wind', monkey: 'leaf', rooster: 'flame',
  flamingo: 'wind', quokka: 'leaf', chameleon: 'toxic', polarbear: 'ice', snowleopard: 'ice', samjogo: 'flame',
  // V13.195 곤충 · 공룡 시리즈(별빛: 반짝이). 물은 낚시 혜택이 있어 넣지 않았다.
  ladybug: 'leaf', bee: 'toxic', ant: 'earth', rhinobeetle: 'toxic', butterfly: 'wind',
  tricera: 'flame', stego: 'toxic', brachio: 'ice', ptera: 'ice', ankylo: 'toxic', tyranno: 'flame',
  // V13.207 특별 한정(별빛: 치이카와). 별빛이 11마리를 넘지 않게 얼음 · 독에 하나씩.
  hachiware: 'ice', usagi: 'toxic',
  // V13.219 특별 한정 5마리 더: 87→92마리라 한 속성 12마리까지(가장 많은 속성과 적은 속성 차이 1 이하).
  furuhonya: 'wind', kurimanju: 'earth', momonga: 'leaf', rakko: 'ice', shisa: 'flame',
  // V13.221 특별 한정 6마리 더: 98마리라 한 속성 13마리까지(차이 1 이하). 세이렌은 인어라 물(낚시 혜택 있음 · 선생님 확인).
  kani: 'ice', siren: 'water', horned: 'flame', islandman: 'earth', anoko: 'star', beetle: 'toxic'
};
export const elementOf = key => PET_ELEMENT[key] || 'star';
export const paletteOf = key => ELEMENTS[elementOf(key)];

/* ---------- 도형 (SVG, 24×24) ---------- */
const SHAPES = {
  flame: (a, b) => `<path d="M12 1c1.2 4.6 6.4 6.2 6.4 12.4a6.4 6.4 0 0 1-12.8 0c0-3.2 2.1-4.6 3.2-7.4 1.1 1 1.9 2.2 2 4 1.3-2.7 1.5-5.6 1.2-9z" fill="${a}"/><path d="M12 11c.7 2 3 2.9 3 5.6a3 3 0 0 1-6 0c0-1.6 1.3-2.4 3-5.6z" fill="${b}"/>`,
  ice: (a, b) => `<path d="M12 1l5.2 11L12 23 6.8 12z" fill="${a}" stroke="${b}" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 4l2.2 8L12 20" fill="none" stroke="${b}" stroke-width="1.1" opacity=".8"/>`,
  water: (a, b) => `<path d="M12 1.5c4.2 6 7.2 9.3 7.2 13.3a7.2 7.2 0 0 1-14.4 0c0-4 3-7.3 7.2-13.3z" fill="${a}"/><ellipse cx="9" cy="14.5" rx="1.8" ry="3" fill="${b}" opacity=".85" transform="rotate(18 9 14.5)"/>`,
  leaf: (a, b) => `<path d="M3 21C3 10 10 3 21.5 3 21.5 14 15 21 3 21z" fill="${a}"/><path d="M5.5 18.5C10 13 14 9 18.5 6" fill="none" stroke="${b}" stroke-width="1.6" stroke-linecap="round"/>`,
  earth: (a, b) => `<path d="M3.5 16.5l3.2-9.4 8-3.4 6 7.6-3 9.2-9.8 1z" fill="${a}"/><path d="M6.7 7.1l5.3 4.2 8.7.4M12 11.3l-1 8.4" fill="none" stroke="${b}" stroke-width="1.2" opacity=".75"/>`,
  wind: (a, b) => `<path d="M2 21C8 7 16.5 3 22.5 4 15.5 8.5 11 14.5 2 21z" fill="${a}"/><path d="M5 17.5C10 10 15 6.5 20 5.2" fill="none" stroke="${b}" stroke-width="1.4" stroke-linecap="round"/>`,
  toxic: (a, b) => `<circle cx="12" cy="12" r="9.5" fill="${a}"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="${b}" stroke-width="1.6"/><ellipse cx="8.6" cy="8.4" rx="2.6" ry="1.6" fill="${b}" opacity=".9" transform="rotate(-35 8.6 8.4)"/>`,
  star: (a, b) => `<path d="M12 1l2.9 8.1L23 12l-8.1 2.9L12 23l-2.9-8.1L1 12l8.1-2.9z" fill="${a}" stroke="${b}" stroke-width="1.2" stroke-linejoin="round"/>`
};
const svgc = (kind, c1, c2, size) => `<svg viewBox="0 0 24 24" width="${Math.round(size)}" height="${Math.round(size)}" aria-hidden="true" focusable="false">${SHAPES[kind](c1, c2)}</svg>`;
const svg = (kind, el, size) => `<svg viewBox="0 0 24 24" width="${Math.round(size)}" height="${Math.round(size)}" aria-hidden="true" focusable="false">${SHAPES[kind](ELEMENTS[el].c1, ELEMENTS[el].c2)}</svg>`;

/* ---------- 바탕 도구 ---------- */
export const FX2_MAX = 44;
// A rarer pet gets a grander show: the cap grows with the pet's rank (0 basic · 1 epic · 2 legendary · 3 mythic).
export const FX2_CAP = [44, 52, 60, 66];
let capNow = FX2_MAX;
// V13.200 시리즈 펫(곤충 · 공룡)은 시리즈 등급(rank)으로: 렉스는 전설, 장수 · 나풀 · 휘익 · 단단이는 영웅 연출.
export const tierOf = c => c?.mythic ? 3 : c?.legendary || c?.rank === 'legendary' ? 2 : c?.epic || c?.rank === 'epic' ? 1 : 0;
// V13.217 저사양 단계(lite): a phone that keeps dropping frames in a match (battle.js) draws the same
// effects with fewer pieces: a lower cap, fewer afterimages and bits. The default look is unchanged.
export const FX2_LITE_CAP = 28;
let lite = false;
export const fxLite = on => { lite = !!on; };
export const fxIsLite = () => lite;
export const fxCap = rank => { capNow = lite ? FX2_LITE_CAP : FX2_CAP[Math.max(0, Math.min(3, rank | 0))]; };
// V13.235 렉 방지: 조각 수는 경기장마다 센다(조각마다 querySelectorAll로 경기장 전체를 훑지 않는다).
//   같은 그림(SVG 글)은 한 번만 읽어 두고 복사한다(조각마다 innerHTML로 SVG를 새로 읽지 않는다). 보이는 모습은 같다.
const counts = new WeakMap(), TEMPLATES = new Map();
const live = arena => counts.get(arena) || 0;
function fill(el, html) {
  let t = TEMPLATES.get(html);
  if (!t) { t = document.createElement('template'); t.innerHTML = html; if (!t.content) { el.innerHTML = html; return; } if (TEMPLATES.size > 400) TEMPLATES.clear(); TEMPLATES.set(html, t); }
  el.appendChild(t.content.cloneNode(true));
}
function piece(arena, className, css, ms, html = '') {
  if (!arena) return null;
  // 상한에 닿았다고 셀 때만 실제로 다시 센다(밖에서 지운 조각이 있으면 바로잡는다).
  if (live(arena) >= capNow) { const n = arena.querySelectorAll('[data-fx]').length; counts.set(arena, n); if (n >= capNow) return null; }
  const el = document.createElement('div');
  el.dataset.fx = '';
  el.className = `fx2 ${className}`;
  // (A custom property such as --c1 only takes with setProperty; Object.assign would drop it.)
  for (const [key, value] of Object.entries(css)) key.startsWith('--') ? el.style.setProperty(key, value) : (el.style[key] = value);
  if (html) fill(el, html);
  arena.appendChild(el);
  counts.set(arena, live(arena) + 1);
  setTimeout(() => { el.remove(); counts.set(arena, Math.max(0, live(arena) - 1)); }, ms);
  return el;
}
const run = (el, frames, opts) => { if (!el) return null; try { return el.animate(frames, { fill: 'forwards', ...opts }); } catch { return null; } };
const rand = (a, b) => a + Math.random() * (b - a);
const tr = (x, y, extra = '') => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) ${extra}`;

/* ---------- 날아가는 공격 ---------- */
// A shot of the pet's element flies from `from` to `to` (arena pixels). `big`: a bigger one.
export function fxShot(arena, from, to, el, { big = false, ms = 230, rank = 0 } = {}) {
  const dx = to.x - from.x, dy = to.y - from.y, ang = Math.atan2(dy, dx), size = Math.round((big ? 46 : 32) * (1 + .14 * rank));
  const kind = el === 'wind' ? 'wind' : el;
  const shot = piece(arena, `fx2-shot ${el}`, { left: from.x + 'px', top: from.y + 'px', '--c1': ELEMENTS[el].c1 }, ms + 260, svg(kind, el, size));
  if (!shot) return;
  const spin = el === 'wind' ? 0 : el === 'ice' || el === 'earth' || el === 'leaf' ? 540 : el === 'star' ? 360 : 0;
  const baseRot = el === 'wind' || el === 'flame' ? `rotate(${ang * 180 / Math.PI + (el === 'flame' ? 90 : 20)}deg)` : '';
  run(shot, [
    { transform: tr(0, 0, `${baseRot} scale(.5)`), opacity: .3 },
    { transform: tr(dx, dy, `${baseRot} rotate(${spin}deg) scale(${big ? 1.35 : 1})`), opacity: 1 }
  ], { duration: ms, easing: 'cubic-bezier(.3,.05,.7,1)' });
  // A trail of copies behind the shot: 3 small afterimages, 2 more for each rank.
  const ghosts = lite ? 1 : 3 + rank * 2, k = .5 / ghosts;
  for (let i = 1; i <= ghosts; i++) {
    const ghost = piece(arena, `fx2-ghost ${el}`, { left: from.x + 'px', top: from.y + 'px', opacity: 0 }, ms + 200, svg(kind, el, Math.max(10, Math.round(size * (1 - i * k)))));
    run(ghost, [
      { transform: tr(0, 0, `${baseRot} scale(.45)`), opacity: 0 },
      { transform: tr(dx * (1 - i * .07), dy * (1 - i * .07), `${baseRot} rotate(${spin * (1 - i * .07)}deg)`), opacity: Math.max(.1, .55 - i * .08) },
      { transform: tr(dx * (1 - i * .07), dy * (1 - i * .07), `${baseRot} rotate(${spin * (1 - i * .07)}deg) scale(.5)`), opacity: 0 }
    ], { duration: ms + 120, easing: 'ease-out', delay: i * 18 });
  }
}

/* ---------- 맞는 순간 ---------- */
// The hit: a burst that depends on the element. tier 1 small, 2 medium, 3 big (skill, fever, K.O.).
// V13.285 lit: 속성 조각과 고리는 battle-light.js가 캔버스에 그렸다. 여기서는 등급(영웅 · 전설 · 신화) 연출만 더한다.
export function fxImpact(arena, at, el, tier = 1, rank = 0, lit = false) {
  const n = Math.ceil((tier >= 3 ? 12 : tier === 2 ? 9 : 6) * (lite ? .5 : 1)), P = ELEMENTS[el], put = (kind, x, y, size, ms, frames, delay = 0) => run(piece(arena, `fx2-bit ${el}`, { left: at.x + 'px', top: at.y + 'px' }, ms + delay + 80, svg(kind, el, size)), frames, { duration: ms, delay, easing: 'cubic-bezier(.1,.8,.3,1)' });
  const ring = (size, ms, c = P.c1, squash = 1, delay = 0) => run(piece(arena, 'fx2-ring', { left: at.x + 'px', top: at.y + 'px', width: size + 'px', height: size * squash + 'px', borderColor: c, boxShadow: `0 0 14px ${c}` }, ms + delay + 80), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: ms, delay, easing: 'cubic-bezier(.1,.9,.3,1)' });
  if (!lit) for (let i = 0; i < n; i++) {
    const a = Math.PI * 2 * i / n + rand(-.25, .25), d = rand(46, 66) + tier * 14, s = rand(13, 20) + tier * 3, x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (el === 'flame') put('flame', 0, 0, s + 4, 520, [{ transform: tr(0, 0, 'scale(.4)'), opacity: 1 }, { transform: tr(x * .8, y * .8 - 26, `scale(1.1)`), opacity: .9, offset: .5 }, { transform: tr(x, y - 58, 'scale(.2)'), opacity: 0 }]);
    else if (el === 'ice') put('ice', 0, 0, s + 2, 480, [{ transform: tr(0, 0, 'rotate(0deg) scale(.3)'), opacity: 1 }, { transform: tr(x * 1.15, y * 1.15, `rotate(${rand(-220, 220)}deg) scale(1)`), opacity: 1, offset: .6 }, { transform: tr(x * 1.3, y * 1.3 + 12, `rotate(${rand(-300, 300)}deg) scale(.6)`), opacity: 0 }]);
    else if (el === 'water') put('water', 0, 0, s, 640, [{ transform: tr(0, 0, 'scale(.4)'), opacity: 1 }, { transform: tr(x * .7, -Math.abs(y) - 36, 'scale(1)'), opacity: 1, offset: .45 }, { transform: tr(x * 1.1, 34 + Math.abs(y) * .2, 'scale(.7)'), opacity: 0 }]);
    else if (el === 'leaf') put('leaf', 0, 0, s + 2, 700, [{ transform: tr(0, 0, 'rotate(0deg) scale(.4)'), opacity: 1 }, { transform: tr(Math.cos(a + .9) * d * .8, Math.sin(a + .9) * d * .8, `rotate(${rand(200, 300)}deg) scale(1)`), opacity: 1, offset: .55 }, { transform: tr(Math.cos(a + 1.6) * d * 1.1, Math.sin(a + 1.6) * d * 1.1 + 18, `rotate(${rand(400, 560)}deg) scale(.5)`), opacity: 0 }]);
    else if (el === 'earth') put('earth', 0, 0, s + 3, 620, [{ transform: tr(0, 0, 'scale(.4)'), opacity: 1 }, { transform: tr(x * .7, -Math.abs(y) - 40, `rotate(${rand(-180, 180)}deg)`), opacity: 1, offset: .4 }, { transform: tr(x, 30 + Math.abs(y) * .3, `rotate(${rand(-360, 360)}deg) scale(.8)`), opacity: 0 }]);
    else if (el === 'wind') put('wind', 0, 0, s + 6, 460, [{ transform: tr(0, 0, `rotate(${a * 180 / Math.PI}deg) scale(.3)`), opacity: 1 }, { transform: tr(x * 1.2, y * 1.2, `rotate(${a * 180 / Math.PI + 120}deg) scale(1)`), opacity: 1, offset: .55 }, { transform: tr(x * 1.5, y * 1.5, `rotate(${a * 180 / Math.PI + 220}deg) scale(.5)`), opacity: 0 }]);
    else if (el === 'toxic') put('toxic', 0, 0, s + 2, 700, [{ transform: tr(0, 0, 'scale(.3)'), opacity: 1 }, { transform: tr(x * .8, y * .5 - 30, 'scale(1)'), opacity: .95, offset: .5 }, { transform: tr(x, y * .3 - 70, 'scale(1.3)'), opacity: 0 }]);
    else put('star', 0, 0, s, 520, [{ transform: tr(0, 0, 'rotate(0deg) scale(.3)'), opacity: 1 }, { transform: tr(x, y, `rotate(${rand(-180, 180)}deg) scale(1)`), opacity: 1, offset: .6 }, { transform: tr(x * 1.25, y * 1.25, 'scale(.3)'), opacity: 0 }]);
  }
  // The element's signature mark at the hit.
  if (lit) { /* battle-light.js */ }
  else if (el === 'ice') { ring(120 + tier * 40, 480, '#ffffff'); put('ice', 0, 0, 54 + tier * 14, 520, [{ transform: tr(0, 0, 'rotate(0deg) scale(.1)'), opacity: 1 }, { transform: tr(0, 0, 'rotate(60deg) scale(1)'), opacity: .95, offset: .4 }, { transform: tr(0, 0, 'rotate(90deg) scale(1.15)'), opacity: 0 }]); }
  else if (el === 'water') { ring(130 + tier * 36, 560, P.c2, .42); ring(90 + tier * 28, 560, P.c1, .42, 90); }
  else if (el === 'earth') { ring(140 + tier * 44, 520, P.c2, .5); ring(100 + tier * 30, 520, P.c1, .5, 70); }
  else if (el === 'flame') { ring(110 + tier * 40, 460, P.c2); }
  else if (el === 'toxic') { ring(110 + tier * 36, 560, P.c2, .6); }
  else if (el === 'leaf') { ring(110 + tier * 36, 520, P.c2); }
  else if (el === 'wind') {
    for (const rot of [-32, 28]) run(piece(arena, 'fx2-slash', { left: at.x + 'px', top: at.y + 'px', '--c': P.c2, '--cg': P.c1, width: 150 + tier * 40 + 'px' }, 460), [{ transform: `translate(-50%,-50%) rotate(${rot}deg) scaleX(.1)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${rot}deg) scaleX(1)`, opacity: 1, offset: .35 }, { transform: `translate(-50%,-50%) rotate(${rot}deg) scaleX(1.05)`, opacity: 0 }], { duration: 440, easing: 'cubic-bezier(.1,.9,.3,1)' });
  } else { ring(120 + tier * 40, 480, P.c2); }
  // Rank: epic = a second, golden ring; legendary = + a dome of the element and star glitter; mythic = + a prismatic ring.
  if (rank >= 1) ring((150 + tier * 36) * 1.2, 620, '#ffd23f', 1, 110);
  if (rank >= 2) {
    fxDome(arena, at, el);
    for (let i = 0; i < (lite ? 3 : 6); i++) { const a = rand(0, 6.28), d = rand(46, 100); run(piece(arena, 'fx2-bit star', { left: at.x + 'px', top: at.y + 'px' }, 760, svg('star', 'star', Math.round(rand(12, 20)))), [{ transform: tr(0, 0, 'scale(.2)'), opacity: 1 }, { transform: tr(Math.cos(a) * d, Math.sin(a) * d, 'rotate(90deg) scale(1)'), opacity: 1, offset: .5 }, { transform: tr(Math.cos(a) * d * 1.2, Math.sin(a) * d * 1.2 - 16, 'scale(.2)'), opacity: 0 }], { duration: 640, delay: i * 30, easing: 'ease-out' }); }
  }
  if (rank >= 3) fxPrism(arena, at);
}
// A big translucent dome of the element's colors that swells over the hit (legendary and up).
export function fxDome(arena, at, el) {
  const P = ELEMENTS[el];
  run(piece(arena, 'fx2-dome', { left: at.x + 'px', top: at.y + 'px', '--c1': P.c1, '--c2': P.c2 }, 820), [{ transform: 'translate(-50%,-50%) scale(.25)', opacity: .95 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: .75, offset: .45 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }], { duration: 740, easing: 'cubic-bezier(.1,.8,.3,1)' });
}
// A rainbow ring (mythic).
export function fxPrism(arena, at) {
  run(piece(arena, 'fx2-prism', { left: at.x + 'px', top: at.y + 'px' }, 900), [{ transform: 'translate(-50%,-50%) scale(.2) rotate(0deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(120deg)', opacity: .9, offset: .55 }, { transform: 'translate(-50%,-50%) scale(1.5) rotate(200deg)', opacity: 0 }], { duration: 820, easing: 'cubic-bezier(.1,.8,.3,1)' });
}
// The whole arena washes over in the element's color for a moment (a legendary or mythic skill).
export function fxWash(arena, el) {
  const P = ELEMENTS[el];
  run(piece(arena, 'fx2-wash', { '--c1': P.c1, '--c2': P.c2 }, 1000), [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: .8, offset: .7 }, { opacity: 0 }], { duration: 920 });
}

/* ---------- 신화 필살 연출 (펫마다 하나) ---------- */
export const SIGNATURE_KEYS = ['gumiho', 'cheongryong', 'baekho', 'jujak', 'hyeonmu', 'hwangryong', 'samjogo'];
// A mythic pet's own move on a skill or a critical hit: nine fox-fires, a lightning bolt, three
// silver claw marks, columns of fire, a star map in a tide (from and to are arena pixels).
// V13.168 황룡: 오방색 구슬 다섯 개가 소용돌이치며 날아가 금빛 고리로 터진다. 삼족오: 태양 고리와 금빛 불꽃 세 줄기(세 발).
export function fxSignature(arena, from, to, key) {
  const bit = (kind, c1, c2, size, x0, y0, frames, ms, delay = 0) => run(piece(arena, 'fx2-bit', { left: x0 + 'px', top: y0 + 'px' }, ms + delay + 100, svgc(kind, c1, c2, size)), frames, { duration: ms, delay, easing: 'cubic-bezier(.3,.1,.6,1)' });
  const dx = to.x - from.x, dy = to.y - from.y;
  if (key === 'gumiho') {
    for (let i = 0; i < 9; i++) {
      const spread = (i - 4) * 16, hue = ['#7fd0ff', '#b69cff', '#ff9ad5', '#9af0c8', '#ffe08a'][i % 5];
      bit('flame', hue, '#ffffff', 26, from.x, from.y, [{ transform: tr(0, 0, 'scale(.4)'), opacity: 0 }, { transform: tr(dx * .3, dy * .3 + spread, 'scale(1.05)'), opacity: 1, offset: .35 }, { transform: tr(dx, dy, 'scale(1.2)'), opacity: 1, offset: .85 }, { transform: tr(dx, dy, 'scale(.5)'), opacity: 0 }], 520, i * 42);
    }
  } else if (key === 'cheongryong') {
    const bolt = piece(arena, 'fx2-bolt', { left: to.x + 'px', top: '0px', height: to.y + 'px' }, 760, '<svg viewBox="0 0 60 100" preserveAspectRatio="none" width="60" height="100%" aria-hidden="true"><path d="M34 0 L18 34 L33 38 L12 100 L46 46 L30 42 Z" fill="#effaff" stroke="#4fb6ff" stroke-width="3" stroke-linejoin="round"/></svg>');
    run(bolt, [{ opacity: 0, transform: 'translateX(-50%) scaleY(.2)' }, { opacity: 1, transform: 'translateX(-50%) scaleY(1)', offset: .15 }, { opacity: .2, offset: .3 }, { opacity: 1, offset: .45 }, { opacity: 0, transform: 'translateX(-50%) scaleY(1)' }], { duration: 640 });
    run(piece(arena, 'fx2-ring', { left: to.x + 'px', top: to.y + 'px', width: '170px', height: '170px', borderColor: '#9fd8ff', boxShadow: '0 0 20px #4fb6ff' }, 700), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 560, delay: 120 });
  } else if (key === 'baekho') {
    [-38, 4, 40].forEach((rot, i) => run(piece(arena, 'fx2-slash', { left: to.x + 'px', top: to.y + 'px', '--c': '#ffffff', '--cg': '#9fb7ff', width: '210px' }, 620), [{ transform: `translate(-50%,-50%) rotate(${rot}deg) scaleX(.1)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${rot}deg) scaleX(1)`, opacity: 1, offset: .3 }, { transform: `translate(-50%,-50%) rotate(${rot}deg) scaleX(1.05)`, opacity: 0 }], { duration: 520, delay: i * 90, easing: 'cubic-bezier(.1,.9,.3,1)' }));
  } else if (key === 'jujak') {
    for (let i = 0; i < 5; i++) bit('flame', '#ff4a2a', '#ffd23f', 54, to.x + (i - 2) * 30, to.y + 34, [{ transform: tr(0, 20, 'scaleY(.2)'), opacity: 0 }, { transform: tr(0, -20, 'scaleY(1.25)'), opacity: 1, offset: .4 }, { transform: tr(0, -70, 'scaleY(.8)'), opacity: 0 }], 640, i * 60);
  } else if (key === 'hyeonmu') {
    [150, 110, 70].forEach((size, i) => run(piece(arena, 'fx2-ring', { left: to.x + 'px', top: to.y + 18 + 'px', width: size + 'px', height: size * .4 + 'px', borderColor: '#7fe8ff', boxShadow: '0 0 14px #34c6d8' }, 800), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }], { duration: 640, delay: i * 110, easing: 'ease-out' }));
    for (let i = 0; i < 7; i++) { const a = rand(0, 6.28), d = rand(30, 82); bit('star', '#bff6ff', '#ffffff', Math.round(rand(11, 18)), to.x, to.y - 10, [{ transform: tr(0, 0, 'scale(.2)'), opacity: 0 }, { transform: tr(Math.cos(a) * d, Math.sin(a) * d - 20, 'scale(1)'), opacity: 1, offset: .4 }, { transform: tr(Math.cos(a) * d, Math.sin(a) * d - 30, 'scale(.4)'), opacity: 0 }], 700, i * 50); }
  } else if (key === 'hwangryong') {
    ['#4fb6ff', '#ff4a2a', '#ffd23f', '#ffffff', '#3b3f6b'].forEach((c, i) => {
      const a = i / 5 * 6.28, r = 46;
      bit('star', c, '#fff6c8', 30, from.x, from.y, [{ transform: tr(0, 0, 'scale(.3)'), opacity: 0 }, { transform: tr(Math.cos(a) * r + dx * .4, Math.sin(a) * r + dy * .4, 'scale(1.1) rotate(120deg)'), opacity: 1, offset: .45 }, { transform: tr(dx, dy, 'scale(1.3) rotate(260deg)'), opacity: 1, offset: .85 }, { transform: tr(dx, dy, 'scale(.4)'), opacity: 0 }], 760, i * 40);
    });
    run(piece(arena, 'fx2-ring', { left: to.x + 'px', top: to.y + 'px', width: '190px', height: '190px', borderColor: '#ffd23f', boxShadow: '0 0 24px #f29a1f' }, 1100), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 520, delay: 620 });
  } else if (key === 'samjogo') {
    run(piece(arena, 'fx2-ring', { left: to.x + 'px', top: to.y + 'px', width: '150px', height: '150px', borderColor: '#ffd23f', boxShadow: '0 0 30px #ff7a1a, inset 0 0 22px #ffd23f' }, 900), [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }], { duration: 760 });
    [-26, 0, 26].forEach((off, i) => bit('flame', '#ffd23f', '#e5172f', 44, from.x, from.y + off, [{ transform: tr(0, 0, 'rotate(90deg) scale(.4)'), opacity: 0 }, { transform: tr(dx * .5, dy * .5 - off * .5, 'rotate(90deg) scale(1.1)'), opacity: 1, offset: .4 }, { transform: tr(dx, dy - off, 'rotate(90deg) scale(1.2)'), opacity: 1, offset: .8 }, { transform: tr(dx, dy - off, 'scale(.4)'), opacity: 0 }], 620, 120 + i * 70));
  } else fxPrism(arena, to);
}

/* ---------- 몸짓: 공격하러 튀어 나가기 · 맞고 움찔하기 ---------- */
// The pet itself moves (the individual translate, scale and rotate properties, so they add to the
// CSS transforms the arena already has): a crouch, a lunge and a squash on the attacker; a
// recoil, a tilt and a squash on the one hit. dir: +1 moves right, -1 left.
export function fxLunge(el, dir = 1) {
  if (!el) return;
  try { el.animate([{ translate: '0 0', scale: '1 1' }, { translate: `${-8 * dir}px 3px`, scale: '.94 1.07', offset: .28 }, { translate: `${30 * dir}px -6px`, scale: '1.12 .92', offset: .55 }, { translate: '0 0', scale: '1 1' }], { duration: 380, easing: 'ease-out' }); } catch {}
}
export function fxRecoil(el, dir = 1) {
  if (!el) return;
  try { el.animate([{ translate: '0 0', rotate: '0deg', scale: '1 1' }, { translate: `${16 * dir}px -4px`, rotate: `${-9 * dir}deg`, scale: '.92 1.08', offset: .2 }, { translate: `${9 * dir}px 0`, rotate: `${-5 * dir}deg`, scale: '1.04 .96', offset: .5 }, { translate: '0 0', rotate: '0deg', scale: '1 1' }], { duration: 420, easing: 'ease-out' }); } catch {}
}

/* ---------- 속도선 · 화면 쿵 ---------- */
// Radial speed lines around the one hit (a fast, fever or skill hit).
export function fxSpeedLines(arena, at, el) {
  const P = ELEMENTS[el];
  run(piece(arena, 'fx2-lines', { left: at.x + 'px', top: at.y + 'px', '--c': P.c2 }, 520), [{ transform: 'translate(-50%,-50%) scale(.5) rotate(0deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(6deg)', opacity: .95, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1.3) rotate(10deg)', opacity: 0 }], { duration: 480, easing: 'ease-out' });
}
// A small zoom punch of the whole arena (the `scale` property, so it adds to the shake).
export function fxPunch(arena, amount = .045) {
  try { arena.animate([{ scale: 1 }, { scale: 1 + amount, offset: .22 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); } catch {}
}

/* ---------- 스킬 컷인 ---------- */
// A pet skill goes off: a diagonal band in the element's colors sweeps in with the pet's picture
// and the skill's name, holds a blink, and sweeps out (~0.95 s). It never blocks taps.
export function fxSkillCutIn(arena, { side, portrait = '', name = '', desc = '', petName = '', el = 'star', rank = 0 }) {
  const P = ELEMENTS[el];
  const box = piece(arena, `fx2-cut ${side} t${rank}`, { '--c1': P.c1, '--c2': P.c2, '--c3': P.c3 }, 1100, `<div class="fx2-cut-dim"></div><div class="fx2-cut-band"><div class="fx2-cut-lines"></div><div class="fx2-cut-pet">${portrait}</div><div class="fx2-cut-text"><small>${petName}</small><b>${name}</b><em>${desc}</em></div></div>`);
  if (!box) return;
  box.setAttribute('aria-hidden', 'true');
  // Rank: epic = glitter around the band and a gold edge; legendary = + the whole arena washes in the element's color.
  if (rank >= 2) fxWash(arena, el);
  if (rank >= 1) for (let i = 0; i < (lite ? 2 : 5 + rank * 2); i++) run(piece(arena, 'fx2-bit star', { left: rand(8, 92) + '%', top: rand(24, 72) + '%' }, 1000, svg('star', 'star', Math.round(rand(11, 20)))), [{ transform: tr(0, 0, 'scale(.1)'), opacity: 0 }, { transform: tr(0, -8, 'scale(1) rotate(60deg)'), opacity: 1, offset: .4 }, { transform: tr(0, -22, 'scale(.2) rotate(120deg)'), opacity: 0 }], { duration: 760, delay: 120 + i * 70 });
  const from = side === 'me' ? '-110%' : '110%';
  const band = box.querySelector('.fx2-cut-band'), dim = box.querySelector('.fx2-cut-dim');
  // (Easing is set per step: the way in is fast, the hold is still, the way out accelerates.)
  run(band, [
    { transform: `translateX(${from}) skewY(-5deg)`, opacity: 0, easing: 'cubic-bezier(.15,.85,.25,1)' },
    { transform: 'translateX(0) skewY(-5deg)', opacity: 1, offset: .2 },
    { transform: 'translateX(0) skewY(-5deg) scale(1.03)', opacity: 1, offset: .78, easing: 'cubic-bezier(.6,0,.9,.35)' },
    { transform: `translateX(${side === 'me' ? '110%' : '-110%'}) skewY(-5deg)`, opacity: 0 }
  ], { duration: 950, easing: 'linear' });
  run(dim, [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .78 }, { opacity: 0 }], { duration: 950 });
  const pet = box.querySelector('.fx2-cut-pet');
  run(pet, [{ transform: 'translateX(-30px) scale(.8)' }, { transform: 'translateX(0) scale(1.08)', offset: .25 }, { transform: 'translateX(8px) scale(1.12)' }], { duration: 950, easing: 'ease-out' });
}

/* ---------- 막기 · 회복 · 파워업 · 독 ---------- */
export function fxShield(arena, at, color = '#7fd0ff', broke = false) {
  const el = piece(arena, 'fx2-shield', { left: at.x + 'px', top: at.y + 'px', '--c': color }, 760);
  run(el, [{ transform: 'translate(-50%,-52%) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,-52%) scale(1.05)', opacity: .95, offset: .22 }, { transform: 'translate(-50%,-52%) scale(1)', opacity: .9, offset: .6 }, { transform: `translate(-50%,-52%) scale(${broke ? 1.25 : 1.1})`, opacity: 0 }], { duration: 700, easing: 'ease-out' });
}
export function fxHeal(arena, at) {
  for (let i = 0; i < 7; i++) {
    const x = rand(-44, 44), el = piece(arena, 'fx2-plus', { left: at.x + x + 'px', top: at.y + rand(-4, 22) + 'px' }, 1000 + i * 60, '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="#5be08a" stroke="#d9ffe6" stroke-width="1.6" stroke-linejoin="round"/></svg>');
    run(el, [{ transform: tr(0, 10, 'scale(.4)'), opacity: 0 }, { transform: tr(rand(-8, 8), -22, 'scale(1)'), opacity: 1, offset: .25 }, { transform: tr(rand(-14, 14), -80, 'scale(.7)'), opacity: 0 }], { duration: 900, delay: i * 60, easing: 'ease-out' });
  }
  fxShield(arena, at, '#5be08a');
}
export function fxPowerUp(arena, at, el = 'star') {
  const P = ELEMENTS[el];
  run(piece(arena, 'fx2-ring', { left: at.x + 'px', top: at.y + 'px', width: '130px', height: '130px', borderColor: P.c1, boxShadow: `0 0 18px ${P.c1}` }, 700), [{ transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.7)', opacity: 1, offset: .4 }, { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0 }], { duration: 620, easing: 'ease-in' });
  for (let i = 0; i < 6; i++) {
    const x = rand(-46, 46), bit = piece(arena, 'fx2-up', { left: at.x + x + 'px', top: at.y + 40 + 'px', '--c1': P.c1, '--c2': P.c2 }, 900 + i * 50);
    run(bit, [{ transform: tr(0, 0, 'scaleY(.3)'), opacity: 0 }, { transform: tr(0, -30, 'scaleY(1)'), opacity: 1, offset: .3 }, { transform: tr(0, -110, 'scaleY(.6)'), opacity: 0 }], { duration: 760, delay: i * 50, easing: 'ease-out' });
  }
}
export function fxToxic(arena, at) {
  for (let i = 0; i < 6; i++) {
    const x = rand(-40, 40), el = piece(arena, 'fx2-bit toxic', { left: at.x + x + 'px', top: at.y + rand(0, 26) + 'px' }, 1000 + i * 70, svg('toxic', 'toxic', Math.round(rand(14, 24))));
    run(el, [{ transform: tr(0, 6, 'scale(.3)'), opacity: 0 }, { transform: tr(rand(-8, 8), -26, 'scale(1)'), opacity: .95, offset: .3 }, { transform: tr(rand(-14, 14), -78, 'scale(1.25)'), opacity: 0 }], { duration: 900, delay: i * 70, easing: 'ease-out' });
  }
}

/* ---------- 가장자리 (HP 위험 · 피버) ---------- */
// A glow along the arena edge that stays while it is on: `low` (my HP is almost gone: a red
// heartbeat) and `fever` (the last seconds: flames along the floor). Not counted in FX2_MAX.
export function fxEdge(arena, kind, on) {
  if (!arena) return;
  const id = `fx2-edge-${kind}`, el = arena.querySelector('#' + id);
  if (on && !el) {
    const box = document.createElement('div');
    box.id = id; box.className = `fx2-edge ${kind}`; box.setAttribute('aria-hidden', 'true');
    arena.appendChild(box);
  } else if (!on && el) el.remove();
}

/* ---------- 콤보 등급 ---------- */
export const COMBO_RANKS = [[12, 'UNSTOPPABLE!', '#ff2d55'], [8, 'AMAZING!', '#b266ff'], [5, 'GREAT!', '#ff7a1a'], [3, 'NICE!', '#ffd23f']];
export const comboRank = n => COMBO_RANKS.find(([min]) => n === min) || null;
export function fxRank(arena, at, text, color) {
  const el = piece(arena, 'fx2-rank', { left: at.x + 'px', top: at.y + 'px', '--c': color }, 1100, `<b>${text}</b>`);
  run(el, [{ transform: 'translate(-50%,-50%) scale(.3) rotate(-8deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.25) rotate(-5deg)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-62%) scale(1) rotate(-5deg)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,-90%) scale(.9) rotate(-5deg)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,1.4,.4,1)' });
}
// Rings of heat around my pet while the combo is hot (n >= 5): a class the CSS draws.
export const auraLevel = n => n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0;
