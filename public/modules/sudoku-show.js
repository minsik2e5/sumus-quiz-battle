import { expressionSrc, petKey } from './character.js';
import { playSound } from './sound.js';
import { noteRate } from './sudoku-rules.js';

// V13.268 스도쿠 손맛과 완성 연출. 움직임은 transform · opacity만 쓰고(Web Animations), "움직임 줄이기"면 하지 않는다.
// 완성하면 판이 마지막 칸부터 한 칸씩 뒤집혀 내 펫이 있는 그림이 된다. 저사양 폰은 상자 9장으로 줄여 뒤집는다.
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowEnd = () => (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 3;
const animate = (el, frames, opts) => { if (el?.animate && !reduced()) return el.animate(frames, { easing: 'cubic-bezier(.2,.8,.3,1)', ...opts }); return null; };

/* ---------- 소리 ---------- */
export const SUDOKU_SFX = ['sd-note', 'type-key', 'swoosh', 'fanfare-basic', 'reel-sparkle', 'type-ok', 'type-wrong', 'card-flip', 'tm-reveal', 'tm-record', 'stamp', 'coins'];
export const sound = {
  put: d => playSound('sd-note', { rate: noteRate(d) }),
  memo: () => playSound('type-key', { vary: .08, gain: .7 }),
  undo: () => [5, 3].forEach((d, i) => playSound('sd-note', { rate: noteRate(d) / 2, at: i * .06, gain: .7 })),
  clash: () => playSound('type-wrong'),
  // 줄 완성: 음이 차례로 올라감 · 상자 완성: 화음 · 한 숫자를 다 찾음: 그 숫자의 음이 세 번 높아짐.
  line: () => [1, 2, 3, 5].forEach((d, i) => playSound('sd-note', { rate: noteRate(d), at: .07 + i * .06, gain: .8 })),
  box: () => { [1, 3, 4, 6, 8].forEach((d, i) => playSound('sd-note', { rate: noteRate(d), at: .06 + i * .045, gain: .9 })); },
  // 완성: 판이 뒤집히는 동안 다섯 음 음계가 올라가고, 그림이 나타날 때 팡파르와 반짝임. 동시에 낼 수 있는 소리가 14개라(sound.js) 큰 소리부터 예약하고 모두 10개만 쓴다.
  finale: () => {
    playSound('fanfare-basic', { at: 1.2, gain: .6 }); playSound('reel-sparkle', { at: 1.3, gain: .8 });
    [0, 2, 4, 7, 9, 12, 16, 21].forEach((m, i) => playSound('sd-note', { rate: 2 ** ((m - 12) / 12), at: i * .13, gain: .6 + i * .04 }));
  },
  digit: d => [1, 1.5, 2].forEach((k, i) => playSound('sd-note', { rate: Math.min(3.6, noteRate(d) * k), at: .1 + i * .08, gain: .7 }))
};

/* ---------- 칸 움직임 ---------- */
export const pop = el => animate(el?.firstElementChild, [{ transform: 'scale(.4)', opacity: .2 }, { transform: 'scale(1.22)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 230 });
export const wipe = el => animate(el, [{ transform: 'scale(.82)', opacity: .4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 170 });
export const shake = el => animate(el?.firstElementChild || el, [0, -4, 4, -3, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 300, easing: 'linear' });
// 줄 · 상자가 다 찼을 때: 방금 둔 칸에서 가까운 칸부터 톡톡 뛴다.
export function hop(cells, elements, from, size) {
  const at = c => [Math.floor(c / size), c % size], [r, k] = at(from);
  for (const c of cells) {
    const [y, x] = at(c);
    animate(elements[c]?.firstElementChild, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-16%) scale(1.2)', offset: .4 }, { transform: 'translateY(0) scale(1)' }], { duration: 340, delay: 60 + Math.hypot(y - r, x - k) * 42 });
  }
}

/* ---------- 완성 그림 ---------- */
// 네 가지 배경(SVG를 그 자리에서 그린다: 새 그림 파일 없음). 난이도 · 오늘의 문제마다 다르다.
const SKY = {
  easy: ['#bdf0ff', '#eafbe8', '#8fd6a0', '#5cb982', '#ffd45e'],
  normal: ['#ffd9b8', '#fff1d6', '#7cc7b8', '#3f9c93', '#ff9d6b'],
  hard: ['#23315f', '#5b5fa8', '#3c4a86', '#232d5b', '#fff3b8'],
  daily: ['#a7e6d2', '#fff7d9', '#5dbf9b', '#0f8a63', '#ffcf4d']
};
const scenes = new Map();
export function scene(kind) {
  if (scenes.has(kind)) return scenes.get(kind);
  const [top, low, hill, front, sun] = SKY[kind] || SKY.normal, night = kind === 'hard';
  const rays = Array.from({ length: 12 }, (_, i) => `<path d="M150 118 L${150 + 260 * Math.cos((i * 30 - 6) * Math.PI / 180)} ${118 + 260 * Math.sin((i * 30 - 6) * Math.PI / 180)} L${150 + 260 * Math.cos((i * 30 + 6) * Math.PI / 180)} ${118 + 260 * Math.sin((i * 30 + 6) * Math.PI / 180)}Z"/>`).join('');
  const bits = night ? [[30, 40], [70, 22], [112, 52], [205, 30], [248, 58], [275, 24], [46, 96], [262, 108]].map(([x, y], i) => `<path transform="translate(${x} ${y}) scale(${i % 3 ? .7 : 1})" d="M0-7 2-2 7 0 2 2 0 7-2 2-7 0-2-2Z" fill="#fff3b8"/>`).join('')
    : `<g fill="#fff" opacity=".85"><path d="M22 66a14 14 0 0 1 14-14 18 18 0 0 1 34 4 11 11 0 0 1 1 22H34a12 12 0 0 1-12-12Z"/><path d="M226 44a11 11 0 0 1 11-11 15 15 0 0 1 28 3 9 9 0 0 1 1 18h-30a10 10 0 0 1-10-10Z"/></g>`;
  const flowers = night ? '' : [[24, 262], [58, 282], [232, 280], [270, 258], [204, 266], [92, 268]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><g fill="${i % 2 ? '#fff' : sun}"><circle cx="-4" r="4"/><circle cx="4" r="4"/><circle cy="-4" r="4"/><circle cy="4" r="4"/></g><circle r="2.8" fill="${i % 2 ? sun : '#fff'}"/></g>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" preserveAspectRatio="none"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".75" stop-color="${low}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><g fill="#fff" opacity="${night ? .06 : .3}">${rays}</g><circle cx="150" cy="118" r="92" fill="${sun}" opacity="${night ? .22 : .45}"/>${bits}<path d="M0 214q70-46 150-14t150-20v120H0Z" fill="${hill}"/><path d="M0 246q84-30 158-8t142-10v72H0Z" fill="${front}"/>${flowers}</svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  scenes.set(kind, url);
  return url;
}
export const petSrc = (pet, pose = '') => { const key = petKey(pet?.key), form = Math.max(0, Math.min(3, Number(pet?.form ?? 1))); return (pose && expressionSrc(key, form, pose)) || `/assets/pets/${key}-${form}.webp`; };
export const picture = (kind, pet, pose = 'happy') => `<span class="sd-picture" style="--scene:${scene(kind).replace(/"/g, "'")}"><img src="${petSrc(pet, pose)}" alt="" draggable="false"></span>`;

// 판 → 그림. 다 끝나면 이어서 부른 쪽이 결과를 그린다. sleep은 화면을 나가면 멈추는 기다림(sudoku.js wait).
export async function reveal({ box, cells, size, from, kind, pet, sleep }) {
  const src = petSrc(pet, 'happy'), img = new Image();
  img.src = src;
  sound.finale();
  if (reduced()) { box.insertAdjacentHTML('beforeend', `<div class="sd-reveal done">${picture(kind, pet)}</div>`); return sleep(900); }
  await Promise.race([img.decode?.().catch(() => {}), sleep(350)]);
  const n = lowEnd() ? 3 : size, k = size / n, at = [Math.floor(from / size) / k, from % size / k], show = document.createElement('div');
  show.className = 'sd-reveal';
  show.setAttribute('aria-hidden', 'true');
  show.style.cssText = `--t:${n};--scene:${scene(kind)};--pet:url("${src}")`;
  show.innerHTML = Array.from({ length: n * n }, (_, i) => `<i style="--x:${i % n};--y:${Math.floor(i / n)}"></i>`).join('');
  box.appendChild(show);
  const step = n === 3 ? 170 : size === 6 ? 88 : 62;
  let last = 0;
  [...show.children].forEach((el, i) => {
    const delay = Math.hypot(Math.floor(i / n) - at[0], i % n - at[1]) * step;
    last = Math.max(last, delay);
    // 숫자 칸이 옆으로 서고(반), 그 자리에 그림 조각이 선 채로 나타나 펴진다(반).
    if (n === size) animate(cells[i], [{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(90deg) scale(1.08)' }], { duration: 170, delay, easing: 'ease-in', fill: 'forwards' });
    animate(el, [{ transform: 'rotateY(-90deg) scale(1.08)', opacity: 1 }, { transform: 'rotateY(0) scale(1)', opacity: 1 }], { duration: 260, delay: delay + 170, fill: 'both' });
  });
  await sleep(last + 460);
  // 조각을 한 장으로 바꾸고 펫이 그림에서 폴짝, 숫자 색종이.
  show.className = 'sd-reveal done';
  show.innerHTML = picture(kind, pet);
  animate(show.querySelector('img'), [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(2%) scale(1.06,.92)', offset: .18 }, { transform: 'translateY(-13%) scale(.97,1.07)', offset: .45 }, { transform: 'translateY(0) scale(1.05,.94)', offset: .72 }, { transform: 'translateY(0) scale(1)' }], { duration: 760, iterations: 2 });
  burst(box, size);
  await sleep(1500);
}
export function burst(box, size = 9, count = lowEnd() ? 10 : 22) {
  if (reduced()) return;
  const layer = document.createElement('div');
  layer.className = 'sd-burst'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = Array.from({ length: count }, (_, i) => `<b class="c${i % 5}">${i % size + 1}</b>`).join('');
  box.appendChild(layer);
  const w = box.clientWidth;
  [...layer.children].forEach((el, i) => {
    const a = (i / count) * Math.PI * 2 + Math.random() * .4, r = w * (.42 + Math.random() * .24), x = Math.cos(a) * r, y = Math.sin(a) * r - w * .08, turn = (Math.random() - .5) * 420;
    animate(el, [{ transform: 'translate(0,0) scale(.3)', opacity: 0 }, { transform: `translate(${x * .8}px,${y * .9}px) rotate(${turn * .6}deg) scale(1.15)`, opacity: 1, offset: .35 }, { transform: `translate(${x}px,${y + w * .3}px) rotate(${turn}deg) scale(.9)`, opacity: 0 }], { duration: 1500 + Math.random() * 500, delay: Math.random() * 120, fill: 'both' });
  });
  setTimeout(() => layer.remove(), 2300);
}
// 완성 그림이 판 자리에서 결과 카드의 액자 자리로 옮겨 간다.
export function fly(el, from) {
  if (!el || !from) return;
  const to = el.getBoundingClientRect();
  if (to.width) animate(el, [{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,.9,.3,1)' });
}
export function rise(list) { list.forEach((el, i) => animate(el, [{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 160 + i * 80, fill: 'backwards' })); }
export function stampIn(el, delay = 700) { if (!el) return; animate(el, [{ transform: 'scale(2.4) rotate(-24deg)', opacity: 0 }, { transform: 'scale(.92) rotate(4deg)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 380, delay, fill: 'backwards' }); playSound('stamp', { at: (delay + 230) / 1000, gain: .7 }); }
