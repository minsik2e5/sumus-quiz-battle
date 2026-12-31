// V13.285 기쁜 순간 연출 2: 칭호 획득 · 카드 등급 업 · 곤충 공룡 다 모음 · 선생님 선물. 그 순간에만 받는다(import()).
// 빛은 reward-light.js, 몸짓 도구는 reward-show.js 것을 그대로 쓴다. 순간마다 주인공이 다르다: 메달 · 카드 테두리 · 펫 12마리 · 선물 상자.
// 글자는 언제나 빛과 코인보다 위에 있다. 화면을 누르면 마지막 모습으로 건너뛰고, 끝나면 타이머 · 그리기를 모두 치운다.
import { petSrc, reduced } from './sudoku-show.js';
import { playSound, preloadSound } from './sound.js';
import { light, warm, silhouette, image, cutout } from './reward-light.js';
import { director, shake, tremble, hop, focusIn, note, buzz, wait, petColor, SHELL, FRONT, OUT, INOUT } from './reward-show.js';

const GOLD = '#ffc64d', PALE = '#fff1c2', SPARK = ['streak', 'star'];
const soon = (p, ms = 600) => Promise.race([p, wait(ms)]);
// 연출 하나의 공통 틀: 빛 캔버스를 깔고, 창이 닫히면 정리하고, 누르면 건너뛴다.
function scene(box, { last, can = () => true }) {
  const d = director(); let L = null, ended = false;
  const $ = s => box.querySelector(s);
  const finish = (fast = true) => { if (ended) return; ended = true; if (fast) { d.stop(); L?.stop(); box.querySelectorAll('canvas').forEach(c => c.remove()); } box.classList.remove('is-playing'); box.classList.add('is-done'); if (fast) box.classList.add('is-still'); last?.(fast); };
  // 연출이 도는 동안에만: 그 전(파일을 받는 중 · 상자를 열기 전)에는 아무 일도 없다.
  const tap = e => { if (!ended && can() && box.classList.contains('is-playing') && !e.target.closest('.pet-moment-actions, .modal-close, .up-ok')) finish(); };
  box.addEventListener('pointerdown', tap);
  const watch = new MutationObserver(() => { if (!box.isConnected) { watch.disconnect(); ended = true; d.stop(); L?.stop(); } });
  watch.observe(document.querySelector('#modal-root'), { childList: true, subtree: true });
  return { d, $, finish, get over() { return ended || !box.isConnected; }, lamp() { return L ||= light($('.rw-back'), $('.rw-front.crisp'), $('.rw-front.soft')); } };
}
export const LAYERS = { back: SHELL, front: FRONT };
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; };
const rise = (d, els, delay = 0, gap = 70) => [...els].forEach((el, i) => el && d.move(el, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: delay + i * gap }));

/* ---------- ⑤ 칭호 획득 (0.9~1.9초): 메달이 주인공 ---------- */
// 등급마다 메달이 나타나는 몸짓 · 빛 · 소리가 다르다. boom: 메달이 자리 잡는 때(ms).
export const TITLE_SHOW = {
  common: { colors: ['#8ff0c4', '#ffffff', '#4fd6a0'], boom: 340, sounds: [['card-flip', 0, .8], ['stamp', 330, .55], ['coin', 420, .8]] },
  rare: { colors: ['#8cc4ff', '#ffffff', '#4a93ff'], boom: 520, sounds: [['swoosh', 0, .9], ['levelup', 500, .85], ['coins', 640, .8]] },
  epic: { colors: ['#c79bff', '#ffffff', '#8b52ff', '#ffb3f0'], boom: 860, sounds: [['swoosh', 0, .7], ['fanfare-epic', 850, .8], ['reel-sparkle', 930, .7], ['coins', 1100, .7]] },
  legendary: { colors: [GOLD, PALE, '#ff9a3d', '#ffffff'], boom: 1180, sounds: [['ult-riser', 0, .5], ['burst', 1170, .6], ['fanfare-legend', 1210, .85], ['reel-sparkle', 1300, .8], ['coins', 1500, .7]] },
  limited: { colors: ['#ff9fd6', '#8fc8ff', '#ffffff', '#c9a2ff'], boom: 1060, sounds: [['rod-shimmer', 0, 1.2], ['pop', 1050, .8], ['tm-record', 1080, .9], ['reel-sparkle', 1190, .9], ['coins', 1400, .7]] }
};
export async function titleShow(box, { tier = 'common', coins, reward }) {
  const T = TITLE_SHOW[tier] || TITLE_SHOW.common, C = T.colors, [main] = C, s = scene(box, { last: fast => { if (fast) reward?.(0); } }), { d, $ } = s;
  if (reduced()) { s.finish(); return; }
  preloadSound(T.sounds.map(x => x[0]));
  const medal = $('.rwt-medal'), art = medal.querySelector('img');
  const [white] = await soon(Promise.all([art ? silhouette(art.getAttribute('src')) : null, warm([[SPARK, C], [['glow', 'ring', 'rays'], tier === 'limited' ? C.slice(0, 2) : [main]], [['burst'], [main]], ...(tier === 'legendary' ? [[['beam'], [GOLD]]] : [])])]), 700) || [];
  if (s.over) return;
  box.classList.remove('is-waiting'); box.classList.add('is-playing');
  const L = s.lamp(), [x, y, w] = mid($('.rwt-stage')), B = T.boom;
  if (white) { white.className = 'rw-sil'; medal.append(white); }
  for (const [key, at, gain] of T.sounds) d.at(at, () => playSound(key, { gain }));
  const glow = (ms, op = .7) => L.add({ kind: 'glow', z: 0, x, y, color: main, s: [w * .8, w * 2.2], a: [.3, .9], max: ms / 1000, op });
  if (tier === 'common') {
    // 위에서 톡 떨어져 두 번 튄다.
    d.move(medal, [{ transform: 'translateY(-130%) rotate(-30deg)', opacity: 0 }, { transform: 'translateY(0) rotate(6deg) scale(1.08,.9)', opacity: 1, offset: .52, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: 'translateY(-13%) rotate(-3deg)', offset: .74, easing: 'cubic-bezier(.6,0,.8,.5)' }, { transform: 'none', opacity: 1 }], { duration: 640, easing: 'cubic-bezier(.5,0,.9,.6)' });
  } else if (tier === 'rare') {
    // 동전처럼 세 바퀴 돌며 앞으로 나온다.
    glow(700, .5); d.move(medal, [{ transform: 'perspective(700px) scale(.15) rotateY(-1080deg)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'perspective(700px) scale(1.1) rotateY(0)', offset: .82 }, { transform: 'none', opacity: 1 }], { duration: 680, easing: 'cubic-bezier(.2,.6,.3,1)' });
    [1, 3, 5].forEach((k, i) => d.at(80 + i * 130, () => note(k, .5)));
  } else {
    // 빛이 모여 하얀 메달이 되고, 멈칫한 뒤 터진다. 한정은 두 빛이 돌다가 하나로 합쳐진다.
    glow(B + 200); [1, 2, 3, 5, 6, 8].slice(0, tier === 'epic' ? 5 : 6).forEach((k, i) => d.at(60 + i * (B - 160) / 6, () => note(k, .4 + i * .07)));
    if (tier === 'limited') for (const side of [0, 1]) for (let i = 0; i < 9; i++) L.add({ kind: i ? 'star' : 'glow', z: 1, x, y, color: C[side], s: i ? [44 - i * 3, 20 - i] : [120, 60], a: [.15, .95], delay: i * .022, max: B / 1000 - .02, op: 1 - i * .09, path: (p, u) => { const a = side * Math.PI + u * u * 9.4, r = w * .95 * (1 - u ** 2.4); p.x = x + Math.cos(a) * r; p.y = y + Math.sin(a) * r * .8; } });
    else L.gather(x, y, { n: tier === 'legendary' ? 78 : 50, ms: B - 60, colors: C, r: [130, tier === 'legendary' ? 400 : 300] });
    d.move(medal, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.62)', opacity: 1, offset: .5 }, { transform: 'scale(.78)', opacity: 1 }], { duration: B, easing: 'ease-in' });
    if (white) d.move(white, [{ opacity: 1 }, { opacity: 1 }], { duration: B });
    d.move(medal.firstElementChild, tremble(20, 4), { duration: B * .6, delay: B * .4, easing: 'linear' });
    d.at(B - 60, () => L.freeze(.06));
  }
  d.at(B, () => {
    const big = { common: .5, rare: .72, epic: .95, limited: 1.05, legendary: 1.25 }[tier], R = w * big;
    if (tier === 'common') { L.add({ kind: 'ring', z: 2, x, y: y + w * .3, color: main, s: [30, w * 1.6], ease: 3, a: [.04, .2], max: .6, op: .8 }); L.add({ kind: 'glow', z: 0, x, y, color: main, s: [w * .8, w * 2], ease: 2, a: [.08, .3], max: 1.6, op: .8 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, v = 190 + i % 3 * 70; L.add({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .93, color: C[i % 3], s: [34, 8], a: [.05, .5], max: 1, blink: 11 }); } }
    else { L.burst(x, y, { R, colors: C, n: Math.round(34 * big), stars: Math.round(22 * big), up: 40 }); L.shine(x, y, { R: w * (.9 + big * .35), color: main, ms: 2600, op: .8 }); if (tier === 'limited') L.shine(x, y, { R: w * 1.5, color: C[1], ms: 3000, op: .7 }); }
    if (tier === 'legendary') { L.add({ kind: 'beam', z: 0, x, y: y + w * .5, color: GOLD, s: [w * .6, w * 1.3], tall: innerHeight * .8, a: [.05, .3], max: 1.3, op: .8 }); d.move($('.rw-white'), [{ opacity: 0 }, { opacity: .85, offset: .15 }, { opacity: .25, offset: .45 }, { opacity: 0 }], { duration: 380, easing: 'linear' }); shake(d, $('.rwt-stage'), 9, 420); }
    if (tier !== 'common' && tier !== 'rare') { d.move(medal, [{ transform: 'scale(1.5)', opacity: 1 }, { transform: 'scale(.94)', opacity: 1, offset: .5 }, { transform: 'scale(1.03)', opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], { duration: 620 }); if (white) d.move(white, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); }
    buzz(tier === 'legendary' || tier === 'limited' ? [40, 60, 90, 60, 140] : tier === 'epic' ? [40, 60, 90] : 30);
    L.dust(tier === 'common' ? 8 : 16, { colors: C.slice(0, 2), ms: 4200 });
    coins?.(); rise(d, box.querySelectorAll('.rwt-text>*'), 90); reward?.(330);
  });
  // 메달에 빛이 한 번 스친 뒤 단추가 나온다.
  d.at(B + 430, () => { const [a, b] = [x - w * .28, y - w * .28]; L.add({ kind: 'star', z: 1, x: a, y: b, color: '#ffffff', s: [30, w * .62], a: [.4, .55], max: .5, rot: .2, vr: 1.4 }); });
  d.at(B + 520, () => { rise(d, [$('.pet-moment-actions')]); s.finish(false); });
}

/* ---------- ⑥ 카드 등급 업 (2.6초): 새 테두리가 주인공 ---------- */
export const TIER_LIGHT = { c: ['#d9e6e0'], u: ['#dfeaf0', '#a9c3d2'], r: ['#cfe2ff', '#8fb4e8'], rr: [GOLD, PALE], rrr: ['#ffd76a', '#ffb13b', PALE], sr: ['#ffe08a', '#7fe3c7', PALE], hr: ['#ff9ac6', '#ffe27a', '#8ff0c8', '#8cc8ff', '#c9a2ff'], ur: ['#ffcf4a', '#fff1b8', '#ff9a3d'], ssr: ['#ffb0dc', '#a8e6ff', '#fff3a8', '#c9a2ff'], lgd: ['#ffd76a', '#b78cff', '#fff3c4', '#7a5cff'] };
export async function cardUpShow(box, { oldCard, newCard, tier, rank = 1, stamp, ready }) {
  const C = TIER_LIGHT[tier] || TIER_LIGHT.rr, s = scene(box, { last: fast => { if (fast) { hold.replaceChildren(newCard); hold.append(stamp); } ready?.(); } }), { d, $ } = s, hold = $('.up-card');
  if (reduced()) { s.finish(); return; }
  preloadSound(['swoosh', 'sd-note', 'card-flip', 'stamp', 'reel-sparkle', rank >= 8 ? 'fanfare-legend' : rank >= 5 ? 'fanfare-epic' : 'levelup']);
  await soon(warm([[SPARK, C], [['glow'], C], [['ring', 'rays', 'burst'], [C[0]]], [['ember'], C.slice(0, 2)]]), 700); if (s.over) return;
  const L = s.lamp(), front = hold.querySelector('.partner-card') || hold, r = front.getBoundingClientRect(), pad = 3, W = r.width - pad * 2, H = r.height - pad * 2, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  // 카드 둘레의 점: u=0 아래 가운데 → 0.5 위 가운데(오른쪽), side -1은 왼쪽.
  const edge = (u, side = 1) => { const half = W + H, t = Math.max(0, Math.min(1, u)) * half, q = 20; let x, y; if (t < W / 2) { x = W / 2 + t; y = H; } else if (t < W / 2 + H) { x = W; y = H - (t - W / 2); } else { x = W - (t - W / 2 - H); y = 0; } if (x > W - q && (y > H - q || y < q)) { const ox = W - q, oy = y > H / 2 ? H - q : q, l = Math.hypot(x - ox, y - oy) || 1; x = ox + (x - ox) / l * q; y = oy + (y - oy) / l * q; } if (side < 0) x = W - x; return [r.left + pad + x, r.top + pad + y]; };
  box.classList.add('is-playing');
  d.move(hold, [{ transform: 'translateY(26px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420 }); d.move($('.up-title'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 200 }); playSound('swoosh', { gain: .6 });
  L.dust(18, { colors: C.slice(0, 2), ms: 5200 });
  // 빛 두 줄기가 테두리를 따라 올라가며 지나온 길을 밝힌다(0.35~1.3초).
  const from = 350, run = 950, N = 30, pace = u => u * u * (3 - 2 * u);
  d.at(from, () => {
    for (const side of [1, -1]) {
      for (let i = 0; i < 7; i++) L.add({ kind: i ? 'star' : 'glow', z: 1, x: cx, y: r.bottom, color: i ? C[i % C.length] : '#ffffff', s: i ? [42 - i * 4, 26 - i * 3] : [74, 74], a: [.05, .95], op: 1 - i * .11, delay: i * .026, max: run / 1000, path: (p, u) => { [p.x, p.y] = edge(pace(u), side); } });
      for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = edge(u, side); let t = u; for (let k = 0; k < 6; k++) t -= (pace(t) - u) / Math.max(.2, 6 * t * (1 - t)); t = Math.max(0, Math.min(1, t)); L.add({ kind: 'glow', z: 1, x, y, color: C[i % C.length], s: [38, 24], a: [.08, .82], op: .75, delay: t * run / 1000, max: (run * (1 - t) + 420) / 1000 }); }
    }
  });
  [1, 2, 3, 5, 6, 8, 9].forEach((k, i) => d.at(from + 40 + i * 128, () => note(k, .4 + i * .06)));
  // 만난 순간 카드가 돌아 새 모습이 된다.
  const flip = from + run + 40, FLIP = 'perspective(1100px)';
  d.at(flip, () => { playSound('card-flip', { gain: 1.3 }); const [x, y] = edge(1); L.add({ kind: 'burst', z: 2, x, y, color: C[0], s: [40, 240], ease: 3, a: [.05, .2], max: .4 }); });
  d.move(hold.firstElementChild, [{ transform: `${FLIP} rotateY(0) scale(1)` }, { transform: `${FLIP} rotateY(90deg) scale(1.06)` }], { duration: 210, delay: flip, easing: 'ease-in' });
  d.at(flip + 210, () => { hold.replaceChildren(newCard); d.move(newCard, [{ transform: `${FLIP} rotateY(-90deg) scale(1.1)` }, { transform: `${FLIP} rotateY(8deg) scale(1.05)`, offset: .7 }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.8,.4,1)' }); });
  const land = flip + 440;
  d.at(land, () => {
    box.classList.add('lit'); buzz([20, 40, 60]); playSound(rank >= 8 ? 'fanfare-legend' : rank >= 5 ? 'fanfare-epic' : 'levelup', { gain: .85 }); playSound('reel-sparkle', { at: .08, gain: .8 });
    L.shine(cx, cy, { R: r.width * (1.25 + rank * .05), color: C[0], ms: 4600, op: .85 }); L.add({ kind: 'glow', z: 0, x: cx, y: cy, color: C[0], s: [r.width * 1.2, r.width * 3], ease: 2.4, a: [.05, .3], max: 2.4, op: .8 });
    // 테두리에서 바깥으로 빛이 튀고, 새 테두리가 은은하게 숨을 쉰다.
    for (let i = 0; i < 46 + rank * 4; i++) { const side = i % 2 ? 1 : -1, [x, y] = edge((i * .618) % 1, side), a = Math.atan2(y - cy, x - cx), v = 130 + (i * 53) % 260; L.add({ kind: i % 3 ? 'streak' : 'star', long: i % 3 ? 420 : 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, drag: .93, g: i % 3 ? 120 : 10, color: C[i % C.length], s: i % 3 ? [26, 8] : [36, 6], a: [.02, .45], max: .7 + (i % 5) * .14, blink: i % 3 ? 0 : 12 }); }
    for (let k = 0; k < 2; k++) for (const side of [1, -1]) for (let i = 0; i < 12; i++) { const [x, y] = edge((i + k * .5) / 12, side); L.add({ kind: 'glow', z: 1, x, y, color: C[(i + k) % C.length], s: [54, 30], a: [.2, .4], op: .6, delay: k * .75 + i * .02, max: 1.1 }); }
    shake(d, hold, 5, 300);
  });
  // 등급 글자가 카드 오른쪽 위 모서리에 찍힌다(펫과 글자를 가리지 않는다).
  d.at(land + 180, () => { hold.append(stamp); d.move(stamp.firstElementChild, [{ transform: 'scale(2.6) rotate(-16deg)', opacity: 0 }, { transform: 'scale(.92) rotate(7deg)', opacity: 1, offset: .6 }, { transform: 'scale(1) rotate(5deg)', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.4,0,.6,1)' }); d.at(190, () => { playSound('stamp', { gain: .7 }); const [x, y] = mid(stamp.firstElementChild); L.add({ kind: 'ring', z: 2, x, y, color: C[0], s: [30, 190], ease: 3, a: [.04, .2], max: .5 }); }); });
  d.at(land + 480, () => s.finish(false));
}

/* ---------- ⑦ 곤충 · 공룡 다 모음 (약 7초): 12마리가 모두 모인다 ---------- */
// x · y: 무대 안 자리(%, 발밑 가운데), w: 크기(%), fly: 날아오는 친구. 뒤줄(공룡) → 앞줄(곤충) 순서로 그린다.
export const GATHER = [
  { key: 'brachio', x: 19, y: 55, w: 37 }, { key: 'stego', x: 81, y: 55, w: 35 }, { key: 'ptera', x: 21, y: 21, w: 27, fly: 1 },
  { key: 'tricera', x: 21, y: 78, w: 33 }, { key: 'ankylo', x: 79, y: 78, w: 33 }, { key: 'butterfly', x: 80, y: 21, w: 25, fly: 1 },
  { key: 'rhinobeetle', x: 36, y: 97, w: 27 }, { key: 'ant', x: 12, y: 98, w: 24 }, { key: 'ladybug', x: 63, y: 97, w: 25 }, { key: 'bee', x: 88, y: 97, w: 24, fly: 1 },
  { key: 'firefly', x: 50, y: 17, w: 23, fly: 1 }, { key: 'tyranno', x: 50, y: 75, w: 46, star: 1 }
];
export const gatherHtml = forms => `<div class="rwg-bg night"></div><div class="rwg-bg day"></div><div class="rwg-vig"></div>${SHELL}<div class="rwg-stage" aria-hidden="true">${GATHER.map((g, i) => `<span class="rwg-pet${g.fly ? ' fly' : ''}" data-i="${i}" style="left:${g.x - g.w / 2}%;top:${g.y - g.w}%;width:${g.w}%;z-index:${g.star ? 8 : Math.round(g.y / 8)}"><s></s><i><img src="${petSrc({ key: g.key, form: forms?.[g.key] || 1 }, 'happy')}" alt="" draggable="false"></i></span>`).join('')}</div>${FRONT}<div class="rw-white"></div>`;
export async function gatherShow(box, { reward }) {
  const C = ['#b6f07a', GOLD, PALE, '#ff9a6b'], s = scene(box, { last: fast => { if (fast) reward?.(0); } }), { d, $ } = s, pets = [...box.querySelectorAll('.rwg-pet')];
  if (reduced()) { s.finish(); return; }
  preloadSound(['sd-note', 'swoosh', 'step', 'pop', 'smash', 'burst', 'fanfare-legend', 'reel-sparkle', 'coins']);
  const [, , petal, leaf, dust] = await soon(Promise.all([warm([[SPARK, C], [['glow', 'ember'], C.slice(0, 2)], [['ring', 'burst', 'rays'], [GOLD]], [['beam'], [GOLD]]]), Promise.all(pets.map(p => image(p.querySelector('img').getAttribute('src')))), image('/assets/arena/mat-petal.webp'), image('/assets/arena/mat-leaf.webp'), image('/assets/arena/mat-dust.webp'), image('/assets/hunt/bg-field-day.webp')]), 1600) || [];
  if (s.over) return;
  box.classList.remove('is-waiting'); box.classList.add('is-playing');
  const L = s.lamp(), world = $('.rwg-stage'), st = world.getBoundingClientRect(), at = g => [st.left + st.width * g.x / 100, st.top + st.height * g.y / 100, st.width * g.w / 100];
  L.dust(26, { colors: ['#d8ff9a', GOLD], ms: 9000 });
  // 한 마리씩: 곤충은 하늘에서 휘어 날아오고, 공룡은 옆에서 쿵 내려선다. 음이 한 칸씩 올라간다.
  let t = 150; const gap = i => 330 - i * 13;
  GATHER.slice(0, 11).forEach((g, i) => {
    const el = pets[i], [x, y, w] = at(g), left = g.x < 50 ? -1 : 1, start = t; t += gap(i);
    if (g.fly) d.move(el, [{ transform: `translate(${left * 160}%,-190%) rotate(${left * 28}deg) scale(.5)`, opacity: 0 }, { transform: `translate(${-left * 70}%,-70%) rotate(${-left * 16}deg) scale(.9)`, opacity: 1, offset: .5 }, { transform: 'translate(0,6%)', opacity: 1, offset: .85 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: start, easing: 'cubic-bezier(.3,.3,.3,1)' });
    else d.move(el, [{ transform: `translate(${left * 120}%,-60%) scale(.8)`, opacity: 0 }, { transform: `translate(${left * 40}%,-95%)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'scale(1.14,.82)', opacity: 1, offset: .74, easing: 'ease-out' }, { transform: 'translateY(-6%) scale(.97,1.04)', opacity: 1, offset: .87 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: start, easing: 'ease-out' });
    d.at(start + 380, () => {
      note(i + 1, .75); playSound(g.fly ? 'pop' : 'step', { gain: g.fly ? .35 : .8, rate: g.fly ? 1.3 : .8 });
      L.add({ kind: 'glow', z: 0, x, y: y - w * .5, color: petColor(g.key), s: [w * .6, w * 2], ease: 2, a: [.1, .3], max: .8, op: .75 });
      if (g.fly) for (let k = 0; k < 6; k++) L.add({ kind: 'star', x: x + (k - 2.5) * w * .16, y: y - w * .4, vy: 30 + k * 9, vx: (k - 2.5) * 22, color: C[k % 3], s: [26, 5], max: .7, blink: 13 });
      else { L.add({ kind: 'ring', z: 2, x, y, color: PALE, s: [w * .3, w * 1.5], ease: 3, a: [.04, .2], max: .5, op: .5 }); if (dust) L.add({ img: dust, mix: 'source-over', z: 2, x, y: y - w * .1, s: [w * .7, w * 1.5], ease: 2, a: [.05, .2], max: .6, op: .55 }); }
    });
  });
  // 마지막 한 자리: 빛이 모이고 렉스가 뛰어내린다.
  const rex = GATHER[11], [rx, ry, rw] = at(rex), jump = t + 620;
  d.at(t + 60, () => { playSound('swoosh', { rate: .75 }); L.gather(rx, ry - rw * .5, { n: 60, ms: 640, colors: C, r: [130, 330] }); L.add({ kind: 'beam', z: 0, x: rx, y: ry, color: GOLD, s: [rw * .4, rw * .9], tall: ry, a: [.3, .8], max: 1, op: .7 }); });
  d.move(pets[11], [{ transform: 'translateY(-260%) scale(.9)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'scale(1.2,.76)', opacity: 1, offset: .55, easing: 'ease-out' }, { transform: 'translateY(-9%) scale(.96,1.06)', opacity: 1, offset: .78 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: jump, easing: 'cubic-bezier(.6,0,.9,.6)' });
  const boom = jump + 340;
  d.at(boom, () => {
    playSound('smash', { rate: .8, gain: .8 }); playSound('burst', { at: .03, gain: .5 }); note(12, .9); buzz([60, 40, 60]); L.freeze(.05); shake(d, world, 14, 460); L.burst(rx, ry - rw * .4, { R: rw * 1.1, colors: C, n: 44, stars: 18, up: 80 });
    if (dust) for (const k of [-1, 1]) L.add({ img: dust, mix: 'source-over', z: 2, x: rx + k * rw * .5, y: ry - 6, vx: k * 130, drag: .94, s: [rw * .8, rw * 1.7], ease: 2, a: [.04, .2], max: .8, op: .7 });
    pets.slice(0, 11).forEach((p, i) => d.move(p.querySelector('i'), [{ transform: 'none' }, { transform: 'translateY(-16%)', offset: .4 }, { transform: 'none' }], { duration: 340, delay: 40 + Math.abs(GATHER[i].x - 50) * 2.4 }));
  });
  // 열두 줄기 빛이 가운데로 모였다가 터지고, 아침이 온다.
  const dawn = boom + 760, mx = st.left + st.width / 2, my = st.top + st.height * .5;
  d.at(boom + 330, () => { GATHER.forEach((g, i) => { const [x, y, w] = at(g), sx = x, sy = y - w * .5; for (let k = 0; k < 5; k++) L.add({ kind: k ? 'star' : 'glow', z: 1, x: sx, y: sy, color: k ? C[(i + k) % 4] : petColor(g.key), s: k ? [30 - k * 4, 14] : [70, 44], a: [.1, .95], delay: k * .025, max: .44, path: (p, u) => { const e = u * u, q = Math.sin(u * Math.PI) * 46 * (i % 2 ? 1 : -1); p.x = sx + (mx - sx) * e + q; p.y = sy + (my - sy) * e - Math.abs(q) * .6; } }); }); });
  d.move($('.rw-white'), [{ opacity: 0 }, { opacity: 1, offset: .16 }, { opacity: .8, offset: .3 }, { opacity: 0 }], { duration: 700, delay: dawn - 60, easing: 'linear' });
  d.at(dawn, () => {
    box.classList.add('dawn'); buzz([30, 30, 120]); playSound('fanfare-legend'); playSound('reel-sparkle', { at: .12 });
    L.burst(mx, my, { R: st.width * .62, colors: C, n: 66, stars: 34, up: 60 }); L.shine(mx, my, { R: st.width * 1.15, color: GOLD, ms: 3800, op: .75 });
    const drop = [petal, leaf].filter(Boolean); if (drop.length) L.fall(drop, 30, { ms: 5200, size: [16, 30] });
    focusIn(d, $('.rwg-title'), 120, 26, 16); rise(d, [$('.rwg-kick')], 60);
    // 가운데부터 바깥으로 만세 물결 두 번.
    for (const wave of [520, 1180]) pets.forEach((p, i) => d.move(p.querySelector('i'), hop(GATHER[i].star ? 13 : 18), { duration: 500, delay: wave + Math.abs(GATHER[i].x - 50) * 5 }));
    for (const [k, x, y] of [[700, .16, .2], [1050, .84, .26], [1500, .5, .06]]) d.at(k, () => { playSound('pop', { gain: .4, rate: .8 + x * .5 }); L.burst(st.left + st.width * x, st.top + st.height * y, { R: 88, colors: [C[(x * 10 | 0) % 4], PALE, GOLD], n: 16, stars: 10 }); });
  });
  d.at(dawn + 1500, () => { rise(d, $('.rwg-foot').children, 0, 110); playSound('coins', { at: .2, gain: .7 }); reward?.(300); });
  d.at(dawn + 1950, () => s.finish(false));
}

/* ---------- ⑧ 선생님 선물 (누른 뒤 약 2.6초): 상자가 주인공 ---------- */
// 누르면 charge(): 서버 답을 기다리는 동안 점점 세게 흔들린다. 답이 오면 open(): 뚜껑이 날아가고 받은 것이 솟는다.
export function giftShow(box) {
  const C = [GOLD, PALE, '#63e6b0', '#ffffff'], still = reduced(); let shown = null;
  const s = scene(box, { last: fast => { if (opened || still) box.classList.add('is-open'); if (box.classList.contains('is-open')) shown?.(fast); }, can: () => opened }), { d, $ } = s, gift = $('.rwb-box'), lid = $('.rwb-lid'), body = $('.rwb-body');
  let began = 0, opened = false, busy = false, round = 0, coin = null;
  if (!still) { preloadSound(['wiggle', 'sd-note', 'ult-riser', 'burst', 'pop', 'fanfare-epic', 'reel-sparkle', 'coins', 'swoosh']); box.classList.add('is-ready'); }
  const ready = still ? null : Promise.all([warm([[SPARK, C], [['glow', 'ring'], [GOLD, PALE]], [['burst', 'rays', 'beam'], [GOLD]], [['ember'], [GOLD, PALE]]]), image('/assets/ui/coin.webp').then(i => { coin = i; })]).then(() => { if (!s.over && !opened) s.lamp().dust(16, { colors: [GOLD, PALE], ms: 5000 }); });
  const at = (px = .5, py = .5) => { const r = gift.getBoundingClientRect(); return [r.left + r.width * px, r.top + r.height * py, r.width]; };
  // 한 번 덜컹: 갈수록 크고, 틈으로 빛이 샌다.
  const knock = () => {
    if (!busy || opened || s.over) return; round++; const k = Math.min(4, round), [x, y, w] = at(.5, .5), L = s.lamp();
    playSound('wiggle', { rate: .85 + k * .1, gain: .7 + k * .08 }); note([1, 3, 5, 8][k - 1], .55); buzz(10 + k * 8);
    d.move(gift, [0, -5, 5, -3.4, 2.4, 0].map((a, i) => ({ transform: `translateY(${i % 2 ? -k * 1.6 : 0}%) rotate(${a * (.55 + k * .28)}deg)` })), { duration: 280 });
    d.move(lid, [{ transform: 'none' }, { transform: `translateY(${-2 - k * 1.8}%) rotate(${k % 2 ? -2.5 : 2.5}deg)`, offset: .35 }, { transform: 'none' }], { duration: 280 });
    L.add({ kind: 'glow', z: 0, x, y, color: GOLD, s: [w * .7, w * (1 + k * .3)], ease: 2, a: [.15, .3], max: .5, op: .4 + k * .12 });
    for (let i = 0; i < 4 + k * 3; i++) { const side = i % 2 ? 1 : -1; L.add({ kind: 'streak', long: 420, x: x + side * w * .22, y, vx: side * (120 + i * 26), vy: -60 - i * 14, drag: .93, g: 160, color: C[i % 3], s: [22, 6], a: [.03, .4], max: .5 }); }
    d.at(340 - k * 25, knock);
  };
  return {
    charge() { if (still || s.over) return; began = performance.now(); round = 0; busy = true; box.classList.remove('is-ready'); box.classList.add('is-playing'); knock(); },
    // 서버가 답하지 못했을 때: 상자를 처음처럼 둔다.
    calm() { busy = false; box.classList.remove('is-playing'); },
    async open({ coins = 0, count = 0, done }) {
      shown = done;
      if (still) { box.classList.add('is-open'); s.finish(); return; }
      if (s.over) { box.classList.add('is-open'); done?.(true); return; }
      await soon(ready, 600); const left = 1000 - (performance.now() - began); if (left > 0) await wait(left); if (s.over) { box.classList.add('is-open'); done?.(true); return; }
      opened = true; const L = s.lamp(), [x, y, w] = at(.5, .5), items = [...box.querySelectorAll('.rwb-item')];
      // 웅크렸다가(0.24초) 멈칫 → 뚜껑이 날아가고 빛 기둥.
      playSound('ult-riser', { gain: .4, rate: 1.5, dur: .5 }); d.move(gift, [{ transform: 'none' }, { transform: 'scale(1.12,.8)' }], { duration: 240, easing: 'ease-in' }); L.gather(x, y, { n: 40, ms: 260, colors: C, r: [90, 220] });
      d.at(230, () => L.freeze(.06)); d.move($('.rw-white'), [{ opacity: 0 }, { opacity: .95, offset: .14 }, { opacity: .3, offset: .42 }, { opacity: 0 }], { duration: 480, delay: 270, easing: 'linear' });
      d.at(300, () => {
        box.classList.add('is-open'); buzz([30, 50, 120]); playSound('burst', { gain: .7 }); playSound('fanfare-epic', { at: .05, gain: .85 }); playSound('reel-sparkle', { at: .15 });
        d.move(gift, [{ transform: 'scale(.88,1.16)' }, { transform: 'scale(1.06,.94)', offset: .4 }, { transform: 'none' }], { duration: 460 });
        d.move(lid, [{ transform: 'none', opacity: 1 }, { transform: 'translate(30%,-95%) rotate(50deg)', opacity: 1, offset: .4 }, { transform: 'translate(85%,-60%) rotate(140deg) scale(.9)', opacity: 1, offset: .72 }, { transform: 'translate(125%,40%) rotate(230deg) scale(.8)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.15,.7,.6,1)' });
        L.burst(x, y, { R: w * .8, colors: C, n: 50, stars: 24, up: 170 }); L.add({ kind: 'beam', z: 0, x, y: y + w * .06, color: GOLD, s: [w * .5, w * 1.05], tall: y + 40, a: [.06, .5], max: 2.2, op: .85 }); L.shine(x, y - w * .3, { R: w * 1.2, color: GOLD, ms: 3600, op: .75 }); shake(d, $('.rwb-stage'), 11, 420);
        // 코인은 앱의 진짜 코인 그림으로 상자에서 솟아 옆으로 떨어진다(글자는 언제나 위에 있다).
        if (coins > 0 && coin) { playSound('coins', { at: .3 }); for (let i = 0; i < Math.min(34, 16 + coins / 12); i++) { const a = -Math.PI / 2 + ((i * .618) % 1 - .5) * 1.5, v = 430 + (i * 97) % 330; L.add({ img: coin, mix: 'source-over', z: 1, x: x + ((i * 31) % 40 - 20), y: y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 860, drag: .992, rot: i, vr: (i % 2 ? 1 : -1) * 2, flip: 5 + i % 4, s: Array(2).fill(20 + i % 4 * 5), a: [.02, .8], max: 1.5, delay: (i % 12) * .03 }); } }
        // 알 · 펫은 빛을 두르고 상자 위로 떠오른다.
        items.forEach((el, i) => { d.move(el, [{ transform: `translate(${(items.length - 1) / 2 * 100 - i * 100}%,130%) scale(.3)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(-14%) scale(1.08)', opacity: 1, offset: .62 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: 120 + i * 150 }); d.at(140 + i * 150, () => { playSound('pop', { rate: 1 + i * .12, gain: .8 }); note([3, 5, 8][i % 3], .7); }); d.at(700 + i * 150, () => { const [a, b, c] = mid(el); L.add({ kind: 'glow', z: 0, x: a, y: b, color: PALE, s: [c, c * 2.2], ease: 2, a: [.15, .6], max: 2.6, op: .7 }); }); });
        rise(d, box.querySelectorAll('.rwb-got'), 420, 90); d.at(420, () => shown?.(false, 'reward'));
      });
      d.at(1250, () => { L.dust(14, { colors: [GOLD, PALE], ms: 4200 }); s.finish(false); });
    }
  };
}
