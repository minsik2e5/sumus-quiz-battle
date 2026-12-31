// V13.285 나머지 순간(칭호 · 카드 등급 업 · 다 모음 · 선생님 선물)은 reward-scenes.js가 이 파일의 도구를 같이 쓴다.
// V13.280 기쁜 순간 연출: 레벨업(홈) · 부화 · 진화(pet-moments) · 시험 만점(sessions). 필요할 때만 받는다(import()).
// 흐름은 셋 다 같다: 어두워짐 → 빛이 모임 → 하얀 실루엣 → 아주 짧은 멈춤 → 폭발 → 주인공 → 여운. 빛은 reward-light.js, 몸짓은 Web Animations(transform · opacity).
// 글자는 앱 글꼴 SUIT 800 그대로: 테두리 없이 크기 · 자간 · 빛으로만 꾸민다.
import { petSrc, reduced } from './sudoku-show.js';
import { noteRate } from './sudoku-rules.js';
import { playSound, preloadSound } from './sound.js';
import { esc } from './ui.js';
import { PET_FORM_LEVELS, PET_FORMS, CHARACTERS } from './core.js';
import { light, warm, silhouette, shards, image } from './reward-light.js';

export const OUT = 'cubic-bezier(.16,.84,.3,1)', INOUT = 'cubic-bezier(.6,0,.2,1)', GOLD = '#ffc64d', WARM = '#ff9a3d', MINT = '#4fe3b0', PALE = '#fff1c2';
const SPARK = ['streak', 'star'];
export const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
export const note = (d, gain = .6) => playSound('sd-note', { rate: noteRate(d), gain });
export const wait = ms => new Promise(r => setTimeout(r, ms)), soon = (p, ms = 500) => Promise.race([p, wait(ms)]);
export const petColor = key => { const c = CHARACTERS[key]?.light || CHARACTERS[key]?.color; return /^#[0-9a-f]{6}$/i.test(c || '') ? c : GOLD; };

export function director() {
  const timers = new Set(), anims = new Set(); let live = true;
  return {
    at(ms, fn) { const id = setTimeout(() => { timers.delete(id); if (live) fn(); }, ms); timers.add(id); },
    move(el, frames, opts = {}) { if (!el || !live) return null; const a = el.animate(frames, { easing: OUT, fill: 'both', ...opts }); anims.add(a); return a; },
    stop() { live = false; timers.forEach(clearTimeout); timers.clear(); anims.forEach(a => a.cancel()); anims.clear(); }
  };
}
// 카메라 흔들림: 처음이 크고 빨리 잦아든다.
export const shake = (d, el, p = 9, ms = 420, base = '') => d.move(el, Array.from({ length: 10 }, (_, i) => { const k = p * (1 - i / 9) ** 1.8; return { transform: `${base} translate(${(i % 2 ? 1 : -1) * k}px,${Math.cos(i * 2.3) * k}px)` }; }), { duration: ms, easing: 'linear' });
export const tremble = (n, p) => Array.from({ length: n }, (_, i) => ({ transform: `translate(${(i % 2 ? 1 : -1) * p * (i / n) ** 1.4}px,${Math.sin(i * 1.7) * p * .4 * i / n}px) scale(${1 - .05 * (i / n)})` }));
export const hop = (h = 12) => [{ transform: 'none', easing: 'ease-out' }, { transform: 'scale(1.05,.93)', offset: .18, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: `translateY(-${h}%) scale(.98,1.04)`, offset: .5, easing: 'cubic-bezier(.6,0,.8,.5)' }, { transform: 'scale(1.045,.95)', offset: .82, easing: 'ease-out' }, { transform: 'none' }];
export const chars = t => [...t].map(c => `<b>${c === ' ' ? '&nbsp;' : esc(c)}</b>`).join('');
// 글자가 바깥에서 제자리로 모이며 초점이 맞는다.
export const focusIn = (d, el, delay = 0, step = 28, spread = 14) => { const b = [...el.children], m = (b.length - 1) / 2; b.forEach((x, i) => d.move(x, [{ transform: `translateX(${(i - m) * spread}px) scale(1.25)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: delay + Math.abs(i - m) * step })); };
export const SHELL = '<canvas class="rw-back"></canvas>', FRONT = '<canvas class="rw-front soft"></canvas><canvas class="rw-front crisp"></canvas>';

/* ---------- ① 레벨업 (2.9초) ---------- */
export async function levelUpShow({ section, level, from = level - 1, pet, percent = 0 }) {
  const card = section?.querySelector('.partner-card'), art = section?.querySelector('.partner-art img'); if (!card || !art) return;
  const src = art.getAttribute('src'), cheer = petSrc(pet, 'cheer'), tone = petColor(pet.key), colors = [GOLD, tone, PALE, WARM], next = PET_FORM_LEVELS.find(n => n > level);
  const [, white, white2] = await soon(Promise.all([warm([[SPARK, colors], [['ember'], [GOLD, tone]], [['glow', 'ring'], [GOLD, tone]], [['burst'], [GOLD]], [['rays'], [tone]]]), silhouette(src), silhouette(cheer)]), 700) || [];
  const p = art.getBoundingClientRect(), d = director(), root = document.createElement('div'), size = Math.min(innerWidth * .68, 300, innerHeight * .36), cx = innerWidth / 2, cy = innerHeight * .39;
  root.className = 'rw rw-level'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', `레벨 업! 레벨 ${level}`);
  root.innerHTML = `<div class="rw-dim"></div><div class="rw-world">${SHELL}
    <div class="rw-pet" style="left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px"><span><i><img class="a" src="${src}" alt=""><img class="b" src="${cheer}" alt=""></i></span></div>
    ${FRONT}<div class="rw-lv" style="top:${cy + size * .56}px"><p class="rw-kick">${chars('LEVEL UP')}</p><div class="rw-num"><span class="old">${from}</span><span class="new">${level}</span></div><p class="rw-sub">${next ? `다음 진화까지 <b>${next - level}레벨</b>` : '최종 진화 완료'}</p><div class="rw-line"><i></i></div></div></div><div class="rw-white"></div>`;
  document.querySelector('#modal-root').append(root);
  const $ = s => root.querySelector(s), body = $('.rw-pet'), mid = $('.rw-pet span'), inner = $('.rw-pet i'), world = $('.rw-world'), sil = [white, white2].map(c => { if (c) { c.className = 'rw-sil'; inner.append(c); } return c; });
  return new Promise(resolve => {
    let ended = false, L = null; const hide = art.style.visibility;
    const end = (ms = 300) => { if (ended) return; ended = true; art.style.visibility = hide; root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => { d.stop(); L?.stop(); root.remove(); resolve(); }; };
    root.addEventListener('pointerdown', () => end(140));
    if (reduced()) { root.classList.add('still'); d.at(1100, () => end(1)); return; }
    preloadSound(['sd-note', 'swoosh', 'levelup', 'reel-sparkle', 'ult-riser']); L = light($('.rw-back'), $('.rw-front.crisp'), $('.rw-front.soft'));
    const home = `translate(${p.left + p.width / 2 - cx}px,${p.top + p.height / 2 - cy}px) scale(${p.width > p.height ? p.height / size : p.width / size})`;
    art.style.visibility = 'hidden';
    // 카드에서 떠올라 어둠 한가운데로.
    d.move($('.rw-dim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); d.move(body, [{ transform: home }, { transform: 'none' }], { duration: 520, easing: INOUT }); playSound('swoosh', { gain: .6, rate: .85 });
    // 빛이 모이고 하얗게 변한다.
    d.at(200, () => { L.gather(cx, cy, { n: 74, ms: 800, colors, r: [150, 380] }); L.add({ kind: 'glow', z: 0, x: cx, y: cy, color: tone, s: [size * .9, size * 2.3], a: [.5, .97], max: .84, op: .85 }); L.dust(20, { colors: [GOLD, tone], ms: 3200 }); });
    [1, 2, 3, 5, 6, 8].forEach((k, i) => d.at(240 + i * 105, () => note(k, .4 + i * .07)));
    d.move(sil[0], [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: 560, delay: 380, easing: 'ease-in' }); d.move(inner, tremble(22, 5), { duration: 560, delay: 420, easing: 'linear' }); d.move(world, [{ transform: 'none' }, { transform: 'scale(1.07)' }], { duration: 760, delay: 220, easing: 'ease-in' });
    // 멈칫(70ms) → 폭발.
    d.at(990, () => L.freeze(.07)); d.move($('.rw-white'), [{ opacity: 0 }, { opacity: 1, offset: .14 }, { opacity: .3, offset: .42 }, { opacity: 0 }], { duration: 400, delay: 1010, easing: 'linear' });
    d.at(1060, () => {
      playSound('levelup'); playSound('reel-sparkle', { at: .06, gain: .8 }); buzz([14, 30, 50]); body.classList.add('up');
      L.burst(cx, cy, { R: size, colors, n: 60, stars: 26 }); L.shine(cx, cy, { R: size * 1.35, color: tone, ms: 1900 }); shake(d, world, 11);
      if (sil[0]) sil[0].style.display = 'none'; d.move(sil[1], [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); d.move(mid, [{ transform: 'scale(1.42)' }, { transform: 'scale(.95)', offset: .4 }, { transform: 'scale(1.03)', offset: .7 }, { transform: 'none' }], { duration: 620 });
      focusIn(d, $('.rw-kick'), 60);
      d.move($('.rw-num .old'), [{ transform: 'none', opacity: .5 }, { transform: 'translateY(-46%) scale(.8)', opacity: 0 }], { duration: 260, delay: 60 });
      d.move($('.rw-num .new'), [{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: .55 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 210 });
      d.at(440, () => { const b = $('.rw-num').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; L.add({ kind: 'ring', z: 2, x, y, color: GOLD, s: [40, 300], ease: 3, a: [.05, .2], max: .6, op: .7 }); L.add({ kind: 'glow', z: 0, x, y, color: GOLD, s: [120, 300], ease: 2, a: [.05, .2], max: .9, op: .6 }); });
      d.move($('.rw-sub'), [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 480 }); d.move($('.rw-line'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 480 }); d.move($('.rw-line i'), [{ transform: 'scaleX(0)' }, { transform: `scaleX(${Math.max(4, percent) / 100})` }], { duration: 720, delay: 540 });
    });
    d.at(1720, () => d.move(mid, hop(13), { duration: 520 }));
    // 카드 속 제자리로 돌아간다.
    d.at(2540, () => { playSound('swoosh', { gain: .45 }); body.classList.remove('up'); d.move(body, [{ transform: 'none' }, { transform: home }], { duration: 360, easing: INOUT }); d.move($('.rw-lv'), [{ opacity: 1 }, { opacity: 0 }], { duration: 180 }); d.move($('.rw-dim'), [{ opacity: 1 }, { opacity: 0 }], { duration: 360 }); });
    d.at(2890, () => end(90));
  });
}

/* ---------- ② 부화 (두드린 뒤 3.7초) ---------- */
async function measureEgg(src) {
  const im = await image(src), fall = { top: 5, cut: 44, l: 12, r: 88 }; if (!im) return fall;
  const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n); const px = g.getImageData(0, 0, n, n).data, rows = [];
  for (let y = 0; y < n; y++) { let a = -1, b = -1; for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 120) { if (a < 0) a = x; b = x; } rows.push([a, b]); }
  const first = rows.findIndex(r => r[1] - r[0] > 3), last = n - 1 - [...rows].reverse().findIndex(r => r[1] - r[0] > 3); if (first < 0) return fall;
  const cut = Math.round(first + (last - first) * .4), row = rows[cut]; return { top: first / n * 100, cut: cut / n * 100, l: row[0] / n * 100, r: (row[1] + 1) / n * 100 };
}
export function hatchShow(body, key, name, onHatched) {
  const TAPS = 3, d = director(), modal = body.closest('.pet-moment'), egg0 = `/assets/pets/${key}-0.webp`, pet = { key, form: 1 }, normal = petSrc(pet), happy = petSrc(pet, 'happy'), tone = petColor(key), colors = [GOLD, PALE, tone, WARM];
  modal?.classList.add('rwh-full'); modal?.parentElement?.classList.add('rwh-back');
  body.innerHTML = `<div class="rwh" data-step="0"><div class="rwh-world">
      <div class="rwh-bg night"></div><div class="rwh-bg day"></div><div class="rwh-vig"></div>${SHELL}
      <div class="rwh-stage" role="button" tabindex="0" aria-label="알 두드리기"><div class="rwh-shade"></div>
        <div class="rwh-egg"><div class="rwh-in"></div><div class="rwh-peek"><span><img src="${normal}" alt=""></span></div><img class="low" src="${egg0}" alt="" draggable="false"><img class="cap" src="${egg0}" alt="" draggable="false"><svg viewBox="0 0 100 100" aria-hidden="true"></svg></div>
        <div class="rwh-pet"><span><img src="${happy}" alt="${esc(name)}"></span></div></div>${FRONT}</div>
    <div class="rw-white"></div><div class="rwh-top"></div>
    <div class="rwh-copy"><p class="rwh-msg" aria-live="polite">알이 움직여요. 톡톡 두드려 보세요</p><div class="rwh-dots">${'<i></i>'.repeat(TAPS)}</div><button type="button" class="rwh-auto">자동으로 보기</button></div>
    <div class="rwh-name" aria-hidden="true"><p>${chars('새 친구가 태어났어요')}</p><h2>${chars(name)}</h2></div></div>`;
  const $ = s => body.querySelector(s), box = $('.rwh'), stage = $('.rwh-stage'), egg = $('.rwh-egg'), svg = $('.rwh-egg svg'), msg = $('.rwh-msg'), world = $('.rwh-world'), glow = [];
  let taps = 0, opening = false, done = false, geo = null, zig = [], chips = [], L = null, petals = [];
  preloadSound(['sd-note', 'wiggle', 'crack', 'pop', 'swoosh', 'fanfare-basic', 'reel-sparkle', 'step', 'burst']);
  const still = reduced(), at = (x = 50, y = 50) => { const s = stage.getBoundingClientRect(); return [s.left + s.width * x / 100, s.top + s.height * y / 100, s.width]; };
  const prepared = Promise.all([measureEgg(egg0), warm([[SPARK, [...colors, MINT]], [['ember', 'glow'], ['#b9ffd8', '#ffe9a0']], [['glow', 'ring', 'burst'], [GOLD, PALE]], [['ring'], [MINT]], [['rays', 'beam'], [GOLD]]]), silhouette(egg0), silhouette(normal), silhouette(happy), image('/assets/hunt/bg-forest-day.webp'), image('/assets/hunt/bg-forest-night.webp'), image('/assets/arena/mat-petal.webp')]).then(async ([g, , wEgg, wPeek, wPet, , , petal]) => {
    geo = g; const w = g.r - g.l, k = 11, jag = [2, -3.6, 1.2, -1.8, 3.8, -2.6, 2.6, -4, 1, -2.4, 3, -1];
    zig = Array.from({ length: k + 1 }, (_, i) => [g.l + w * Math.min(1, Math.max(0, i / k + (i && i < k ? Math.sin(i * 5.7) * .028 : 0))), g.cut + jag[i]]);
    const line = zig.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`);
    $('.cap').style.clipPath = `polygon(${g.l}% 0,${g.r}% 0,${[...line].reverse().join(',')})`; $('.low').style.clipPath = `polygon(0 0,${g.l}% 0,${line.join(',')},${g.r}% 0,100% 0,100% 100%,0 100%)`;
    $('.rwh-in').style.cssText = `left:${g.l + 2}%;width:${w - 4}%;top:${g.cut - 5}%;height:14%`; $('.rwh-peek').style.clipPath = `inset(-60% -10% ${(100 - g.cut - 5).toFixed(1)}% -10%)`;
    const s = Math.min(.9, w / 100 * 1.16); $('.rwh-peek span').style.cssText = `width:${s * 100}%;left:${(g.l + g.r) / 2 - s * 50}%;top:${g.cut + 6}%`;
    for (const [c, to] of [[wEgg, egg], [wPeek, $('.rwh-peek span')], [wPet, $('.rwh-pet span')]]) { c.className = 'rw-sil'; to.append(c); glow.push(c); }
    const seg = (a, b) => 'M' + zig.slice(a, b + 1).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'), arm = (i, q) => `M${zig[i][0].toFixed(1)} ${zig[i][1].toFixed(1)}${q}`;
    svg.innerHTML = [[seg(4, 7), 1], [arm(5, 'l-1.6-4.6 2.2-3.4-.8-3.6'), 1], [seg(1, 4), 2], [seg(7, 10), 2], [arm(7, 'l3-4-.6-4.4 3-3'), 2], [arm(3, 'l-2 5 1.6 3.4'), 2], [seg(0, 1), 3], [seg(10, 11), 3], [arm(8, 'l1.6 6-2 3.4'), 3], [arm(3, 'l1-5.6-2.4-4 1.4-3'), 3]].map(([q, t]) => `<g data-t="${t}"><path class="halo" d="${q}"/><path class="hot" d="${q}"/><path class="cut" d="${q}"/></g>`).join('');
    chips = await shards(egg0, g); petals = [petal].filter(Boolean);
    if (!still && box.isConnected) { L = light($('.rw-back'), $('.rw-front.crisp'), $('.rw-front.soft')); L.dust(26, { colors: ['#b9ffd8', '#ffe9a0'], ms: 6000 }); }
  });
  const born = () => { if (done) return; done = true; msg.textContent = ''; onHatched(); const next = body.querySelector('.pet-moment-next'); if (next && !still) next.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, easing: OUT, fill: 'backwards' }); };
  const finale = () => { if (done) return; d.stop(); L?.stop(); box.dataset.step = 'born'; box.classList.add('still'); born(); };
  const open = async () => {
    opening = true; await prepared; await soon(image(happy)); if (done) return; if (still) return finale();
    msg.textContent = ''; box.dataset.step = 'open';
    const [cx, cy, w] = at(50, 52), [, ry] = at(50, geo.cut), peek = $('.rwh-peek span'), [wEgg, wPeek, wPet] = glow;
    // 빛이 모이고 알이 하얗게(0~0.85초).
    L.gather(cx, cy, { n: 84, ms: 860, colors, r: [150, 420], size: 28 }); L.add({ kind: 'glow', z: 0, x: cx, y: cy, color: GOLD, s: [w * .8, w * 2.4], a: [.6, .98], max: .9 });
    d.move(world, [{ transform: 'none' }, { transform: 'scale(1.12)' }], { duration: 850, easing: 'ease-in' }); d.move(egg, tremble(30, 7), { duration: 850, easing: 'linear' }); d.move(wEgg, [{ opacity: 0 }, { opacity: .15, offset: .35 }, { opacity: 1 }], { duration: 820, easing: 'ease-in' });
    [1, 2, 3, 4, 5, 6, 8].forEach((k, i) => d.at(i * 112, () => note(k, .4 + i * .07)));
    d.at(860, () => L.freeze(.08)); d.move($('.rw-white'), [{ opacity: 0 }, { opacity: 1, offset: .14 }, { opacity: .9, offset: .26 }, { opacity: .3, offset: .5 }, { opacity: 0 }], { duration: 560, delay: 880, easing: 'linear' });
    // 뚜껑이 날아가고 빛 기둥 속에서 빼꼼(0.95~2.0초).
    d.at(950, () => {
      playSound('burst', { gain: .7 }); playSound('crack'); buzz([30, 20, 70]); box.dataset.step = 'peek'; wEgg.style.visibility = 'hidden';
      L.burst(cx, ry, { R: w * .85, colors, n: 58, stars: 22, up: 160 }); L.chips(chips, cx, ry - 14, 18); L.add({ kind: 'beam', z: 0, x: cx, y: ry + 18, color: GOLD, s: [w * .55, w * 1.05], tall: innerHeight * .8, a: [.06, .4], max: 1.7, op: .8 }); L.shine(cx, ry, { R: w * 1.2, color: GOLD, ms: 1900, op: .8 }); shake(d, world, 13, 480);
      d.move($('.cap'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(22%,-74%) rotate(46deg)', opacity: 1, offset: .38 }, { transform: 'translate(58%,-72%) rotate(130deg)', opacity: 1, offset: .66 }, { transform: 'translate(98%,10%) rotate(240deg)', opacity: 0 }], { duration: 1050, easing: 'cubic-bezier(.15,.7,.6,1)' });
      d.move(egg, [{ transform: 'scale(1.1,.88)' }, { transform: 'scale(.97,1.04)', offset: .4 }, { transform: 'none' }], { duration: 460 });
      const y = v => `translateY(-${v}%)`; d.move(wPeek, [{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 640, delay: 120, easing: 'linear' });
      d.move(peek, [{ transform: y(0) }, { transform: y(82), offset: .28, easing: OUT }, { transform: y(75), offset: .38 }, { transform: `translateX(-5%) ${y(77)} rotate(-7deg)`, offset: .52 }, { transform: `translateX(-5%) ${y(77)} rotate(-7deg)`, offset: .6 }, { transform: `translateX(5%) ${y(78)} rotate(7deg)`, offset: .74 }, { transform: `translateX(5%) ${y(78)} rotate(7deg)`, offset: .86 }, { transform: y(28) }], { duration: 1130, delay: 110, easing: 'ease-in-out' });
      d.at(520, () => playSound('wiggle', { rate: 1.4, gain: .5 })); d.at(800, () => playSound('wiggle', { rate: 1.55, gain: .5 }));
    });
    // 폴짝(2.1초) → 내려앉는 순간 아침이 온다(2.65초).
    d.at(2130, () => {
      playSound('swoosh'); d.move(egg, [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: .3 }, { transform: 'none' }], { duration: 400 }); d.at(130, () => { peek.style.visibility = 'hidden'; });
      d.move($('.rwh-pet'), [{ transform: 'translateY(4%) scale(.5,.44)', opacity: 0 }, { transform: 'translateY(-14%) scale(.62,.78)', opacity: 1, offset: .15 }, { transform: 'translateY(-54%) scale(.9,.98) rotate(-7deg)', opacity: 1, offset: .48, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'translateY(3%) scale(1.13,.86)', opacity: 1, offset: .78, easing: 'ease-out' }, { transform: 'translateY(-3%) scale(.97,1.05)', opacity: 1, offset: .9 }, { transform: 'none', opacity: 1 }], { duration: 720, easing: 'cubic-bezier(.2,.7,.4,1)' });
      d.at(200, () => { for (let i = 0; i < 14; i++) L.add({ kind: 'star', x: cx + (Math.random() - .5) * w * .7, y: ry - Math.random() * w * .5, vy: 40, color: colors[i % 4], s: [34, 6], max: .7, delay: i * .02, blink: 14 }); });
    });
    d.at(2690, () => {
      box.dataset.step = 'born'; buzz([20, 30, 80]); playSound('fanfare-basic'); playSound('reel-sparkle', { at: .1 }); playSound('step', { gain: .8 });
      const [x, y] = at(50, 92); L.add({ kind: 'ring', z: 2, x, y, color: PALE, s: [60, innerWidth * 2.2], ease: 2.4, a: [.03, .2], max: .9 }); L.add({ kind: 'glow', z: 0, x, y, color: PALE, s: [w, innerWidth * 3.4], ease: 2.2, a: [.05, .2], max: .9 });
      L.burst(x, y - w * .45, { R: w * .8, colors: [PALE, GOLD, MINT, tone], n: 34, stars: 26, up: 120 }); if (petals.length) L.fall(petals, 22, { ms: 4200, size: [16, 30] });
      shake(d, world, 7, 340, 'scale(1.05)'); d.at(340, () => d.move(world, [{ transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 900 }));
      focusIn(d, $('.rwh-name p'), 120, 18, 8); focusIn(d, $('.rwh-name h2'), 220, 50, 40);
    });
    d.at(3180, () => d.move($('.rwh-pet span'), hop(13), { duration: 560 })); d.at(3740, () => d.move($('.rwh-pet span'), hop(7), { duration: 460 })); d.at(3720, born);
  };
  const tap = () => {
    if (done) return; if (opening) return finale();
    taps++; box.dataset.step = String(taps); body.querySelectorAll('.rwh-dots i').forEach((s, i) => s.classList.toggle('on', i < taps)); svg.querySelectorAll('g').forEach(g => g.classList.toggle('on', Number(g.dataset.t) <= taps));
    playSound('wiggle', { rate: 1 + taps * .12 }); if (taps > 1) playSound('crack', { rate: .9 + taps * .08, gain: .7, at: .04 }); note([1, 3, 5][taps - 1], .7); buzz(14 + taps * 8);
    if (!still) {
      d.move(egg, [0, -9, 8, -5, 2.5, 0].map((r, i) => ({ transform: `rotate(${r * (.7 + taps * .2)}deg) scale(${i && i < 5 ? 1.04 : 1})` })), { duration: 440 });
      if (geo && L) { const [x, y, w] = at(50, geo.cut); L.add({ kind: 'glow', z: 0, x, y, color: GOLD, s: [w * .6, w * (1.1 + taps * .3)], ease: 2, a: [.08, .3], max: .8, op: .5 + taps * .12 }); L.add({ kind: 'burst', z: 2, x, y, color: GOLD, s: [w * .2, w * (.5 + taps * .16)], ease: 3, a: [.05, .2], max: .36 }); L.chips(chips, x, y, 2 + taps * 2, { v: [140, 320], size: [9, 18] }); if (taps > 1) L.shine(x, y, { R: w * (.5 + taps * .16), color: GOLD, ms: 1200, op: .5 }); }
    }
    if (taps < TAPS) { msg.textContent = taps === 1 ? '금이 갔어요' : '한 번만 더'; return; }
    msg.textContent = ''; d.at(still ? 0 : 240, open); opening = true;
  };
  box.addEventListener('click', e => { if (e.target.closest('.rwh-auto')) { e.target.closest('.rwh-auto').disabled = true; const step = () => { if (!opening && !done) { tap(); if (!opening) d.at(620, step); } }; step(); return; } if (opening || e.target.closest('.rwh-stage')) tap(); });
  setTimeout(() => stage.focus({ preventScroll: true }), 60);
  stage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  const watch = new MutationObserver(() => { if (!box.isConnected) { watch.disconnect(); done = true; d.stop(); L?.stop(); } }); watch.observe(document.querySelector('#modal-root'), { childList: true, subtree: true });
}

/* ---------- ④ 진화 (단추를 누른 뒤 4.5초) ---------- */
const FLICK = [330, 280, 240, 200, 165, 140, 115, 95, 80, 70, 60, 60];
export function evolveShow(body, key, name, from, to, onEvolved) {
  const d = director(), modal = body.closest('.pet-moment'), before = petSrc({ key, form: from }), after = petSrc({ key, form: to }, 'happy'), tone = petColor(key), colors = [GOLD, PALE, tone, WARM], last = to >= 3;
  modal?.classList.add('rwh-full'); modal?.parentElement?.classList.add('rwh-back');
  body.innerHTML = `<div class="rwh rwe" data-step="ready"><div class="rwh-world">
      <div class="rwh-bg night"></div><div class="rwh-bg day"></div><div class="rwh-vig"></div>${SHELL}
      <div class="rwh-stage"><div class="rwh-shade"></div><div class="rwe-lift"><span class="rwe-pet from"><img src="${before}" alt=""></span><span class="rwe-pet to"><i><img src="${after}" alt="${esc(name)}"></i></span></div></div>${FRONT}</div>
    <div class="rw-white"></div><div class="rwh-top"></div>
    <div class="rwh-copy"><p class="rwh-msg" aria-live="polite">${esc(name)}의 모습이 달라지려고 해요</p><button type="button" class="btn primary rwe-go">진화 시작</button></div>
    <div class="rwh-name" aria-hidden="true"><p>${chars(`${PET_FORMS[to]} 모습으로 진화했어요`)}</p><h2>${chars(name)}</h2></div></div>`;
  const $ = s => body.querySelector(s), box = $('.rwh'), stage = $('.rwh-stage'), world = $('.rwh-world'), a = $('.rwe-pet.from'), b = $('.rwe-pet.to'), msg = $('.rwh-msg'), still = reduced();
  let L = null, sil = [], petals = [], started = false, done = false;
  preloadSound(['sd-note', 'swoosh', 'tick', 'burst', 'levelup', 'fanfare-epic', 'reel-sparkle', 'step']);
  const prepared = Promise.all([silhouette(before), silhouette(after), warm([[SPARK, colors], [['ember', 'glow'], [GOLD, tone]], [['glow', 'ring', 'burst'], [GOLD, PALE]], [['ring'], [tone]], [['rays'], [tone, GOLD]], [['beam'], [GOLD]]]), image('/assets/arena/mat-petal.webp'), image('/assets/hunt/bg-field-day.webp')]).then(([x, y, , petal]) => {
    sil = [x, y]; sil.forEach((c, i) => { c.className = 'rw-sil'; (i ? $('.rwe-pet.to i') : a).append(c); }); petals = [petal].filter(Boolean);
    if (!still && box.isConnected) { L = light($('.rw-back'), $('.rw-front.crisp'), $('.rw-front.soft')); L.dust(24, { colors: [GOLD, tone], ms: 6000 }); }
  });
  const born = () => { if (done) return; done = true; msg.textContent = ''; onEvolved(); const next = body.querySelector('.pet-moment-next'); if (next && !still) next.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 480, easing: OUT, fill: 'backwards' }); };
  const finale = () => { if (done) return; d.stop(); L?.stop(); box.dataset.step = 'born'; box.classList.add('still'); born(); };
  const start = async () => {
    if (started) return; started = true; $('.rwe-go').disabled = true; await soon(prepared, 1500); if (done) return; if (still || !L || sil.length < 2) return finale();
    msg.textContent = ''; box.dataset.step = 'charge';
    const s = stage.getBoundingClientRect(), w = s.width, cx = s.left + w / 2, cy = s.top + w * .5, foot = s.top + w * .92;
    const show = (el, ms, k = .95) => d.move(el, [{ opacity: 1, transform: `scale(${k})` }, { opacity: 1, transform: 'none' }], { duration: ms }), hide = el => d.move(el, [{ opacity: 0 }, { opacity: 0 }], { duration: 1 });
    // 떠오르며 빛을 모은다(0~1초).
    d.move($('.rwe-lift'), [{ transform: 'none' }, { transform: 'translateY(-7%)' }], { duration: 1000, easing: INOUT }); d.move($('.rwh-shade'), [{ transform: 'none', opacity: 1 }, { transform: 'scale(.72)', opacity: .5 }], { duration: 1000, easing: INOUT });
    d.move(world, [{ transform: 'none' }, { transform: 'scale(1.1)' }], { duration: 3000, easing: 'ease-in' }); d.move(a, tremble(24, 4), { duration: 1000, easing: 'linear' }); d.move(sil[0], [{ opacity: 0 }, { opacity: .1, offset: .3 }, { opacity: 1 }], { duration: 980, easing: 'ease-in' });
    playSound('swoosh', { gain: .6, rate: .8 }); [1, 2, 3, 4, 5].forEach((k, i) => d.at(100 + i * 180, () => note(k, .4 + i * .06)));
    L.gather(cx, cy, { n: 70, ms: 1000, colors, r: [150, 420], size: 27 }); L.add({ kind: 'glow', z: 0, x: cx, y: cy, color: tone, s: [w * .8, w * 2.2], a: [.3, .94], max: 3.15, op: .9 });
    // 하얀 그림자가 옛 모습과 새 모습을 오간다. 갈수록 빨라진다(1~2.8초).
    d.at(1000, () => { box.dataset.step = 'flick'; sil[1].style.opacity = 1; }); let t = 1000;
    FLICK.forEach((gap, i) => { d.at(t, () => { const on = i % 2 ? a : b, off = i % 2 ? b : a; show(on, Math.max(90, gap)); hide(off); playSound('tick', { rate: 1 + i * .07, gain: .55 }); if (i < 9) L.add({ kind: 'ring', z: 2, x: cx, y: cy, color: i % 2 ? PALE : tone, s: [w * .5, w * (1.1 + i * .06)], ease: 2.4, a: [.06, .25], max: .5, op: .3 + i * .05 }); }); t += gap; });
    d.at(1500, () => L.gather(cx, cy, { n: 60, ms: 1300, colors, r: [180, 460], size: 24 })); d.at(2350, () => L.shine(cx, cy, { R: w * .8, color: GOLD, ms: 900, op: .7 }));
    // 한 점으로 웅크렸다가(2.84초) 멈칫 → 폭발(3.15초).
    d.at(t, () => { hide(b); d.move(a, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.72)' }], { duration: 290, easing: 'cubic-bezier(.6,0,.9,.4)' }); }); const boom = t + 310;
    d.at(boom - 60, () => L.freeze(.07)); d.move($('.rw-white'), [{ opacity: 0 }, { opacity: 1, offset: .14 }, { opacity: .9, offset: .26 }, { opacity: .28, offset: .5 }, { opacity: 0 }], { duration: 560, delay: boom - 50, easing: 'linear' });
    d.at(boom, () => {
      box.dataset.step = 'born'; buzz([30, 20, 90]); playSound('burst', { gain: .8 }); playSound(last ? 'fanfare-epic' : 'levelup', { at: .08 }); playSound('reel-sparkle', { at: .16 }); hide(a);
      d.move(b, [{ opacity: 1, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(.94)', offset: .45 }, { opacity: 1, transform: 'scale(1.03)', offset: .72 }, { opacity: 1, transform: 'none' }], { duration: 680 }); d.move(sil[1], [{ opacity: 1 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 620, easing: 'linear' });
      L.burst(cx, cy, { R: w * .95, colors, n: 62, stars: last ? 34 : 24, up: 60 }); L.shine(cx, cy, { R: w * 1.25, color: tone, ms: last ? 2600 : 1900 }); L.add({ kind: 'beam', z: 0, x: cx, y: foot, color: GOLD, s: [w * .7, w * 1.5], tall: innerHeight * .9, a: [.06, .3], max: 1.1, op: .8 }); shake(d, world, 13, 480, 'scale(1.04)');
      if (petals.length) L.fall(petals, last ? 28 : 18, { ms: 4000, size: [16, 30] });
      focusIn(d, $('.rwh-name p'), 260, 16, 8); focusIn(d, $('.rwh-name h2'), 340, 50, 40);
      // 땅에 내려앉는다.
      d.at(520, () => { d.move($('.rwe-lift'), [{ transform: 'translateY(-7%)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.6,0,.9,.6)' }); d.move($('.rwh-shade'), [{ transform: 'scale(.72)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 240 }); d.move(world, [{ transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 900 }); });
      d.at(750, () => { playSound('step', { gain: .8 }); d.move(b.firstElementChild, hop(12), { duration: 540 }); L.add({ kind: 'ring', z: 2, x: cx, y: foot, color: PALE, s: [60, w * 1.7], ease: 2.4, a: [.04, .2], max: .7, op: .7 }); });
      if (last) d.at(620, () => { for (const [x, y] of [[-.55, -.2], [.55, -.3]]) L.burst(cx + w * x, cy + w * y, { R: w * .42, colors, n: 16, stars: 10 }); });
    });
    d.at(boom + 1330, born);
  };
  $('.rwe-go').addEventListener('click', e => { e.stopPropagation(); void start(); }); box.addEventListener('click', () => { if (started) finale(); });
  setTimeout(() => $('.rwe-go')?.focus({ preventScroll: true }), 60);
  const watch = new MutationObserver(() => { if (!box.isConnected) { watch.disconnect(); done = true; d.stop(); L?.stop(); } }); watch.observe(document.querySelector('#modal-root'), { childList: true, subtree: true });
}

/* ---------- ③ 시험 만점 (5.7초) ---------- */
const O = 'M24 5C11 3 4 12 5 22 6 33 15 38 24 36 34 34 38 25 36 17 34 8 25 3 15 8';
const HUNDRED = ['M34 48C45 41 52 31 58 18 57 52 54 86 51 120', 'M116 22C90 22 80 48 82 76 84 106 99 120 115 116 136 111 143 84 139 57 136 33 124 18 102 27', 'M194 19C167 21 158 47 160 74 162 104 176 117 192 113 213 108 220 81 216 54 213 31 201 15 180 24', 'M30 146C90 134 158 129 228 131'];
const PENCIL = `<svg viewBox="0 0 120 120"><defs><linearGradient id="rwpA" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff8a7e"/><stop offset=".34" stop-color="#f2434f"/><stop offset=".66" stop-color="#d3203b"/><stop offset="1" stop-color="#8f0f2b"/></linearGradient><linearGradient id="rwpB" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3c9"/><stop offset=".5" stop-color="#e9b64e"/><stop offset="1" stop-color="#96641a"/></linearGradient><linearGradient id="rwpC" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe9c7"/><stop offset="1" stop-color="#c98f52"/></linearGradient></defs><g transform="rotate(45 4 116) translate(4 116)"><path d="M0 0-8-27H8Z" fill="url(#rwpC)"/><path d="M0 0-2.6-9H2.6Z" fill="#b8142f"/><path d="M-8-27q2.7 4 5.3 0 2.7 4 5.4 0 2.6 4 5.3 0V-118H-8Z" fill="url(#rwpA)"/><path d="M-3-27V-118H-1V-27Z" fill="#fff" opacity=".28"/><path d="M-8-118H8V-130H-8Z" fill="url(#rwpB)"/><path d="M-8-130H8V-137q0-6-8-6t-8 6Z" fill="#7a1024"/></g></svg>`;
export async function perfectShow({ words = [], total = words.length, title = '실전시험', range = '', student = '', pet, target }) {
  const d = director(), root = document.createElement('div'), rows = words.slice(0, 10), src = petSrc(pet, 'cheer'), tone = petColor(pet?.key), colors = [GOLD, PALE, WARM, tone];
  root.className = 'rw rw-perfect'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', '100점! 모든 문항을 맞혔어요');
  root.innerHTML = `<div class="rwp-bg"></div><div class="rw-world">${SHELL}<div class="rwp-fly"><div class="rwp-jolt"><div class="rwp-paper">
      <header><div><small>SUMUS VOCA</small><b>${esc(title)}</b></div><div class="r"><span>${esc(range)}</span><em>${esc(student)}</em></div></header>
      <ol>${rows.map((w, i) => `<li><i>${i + 1}</i><b>${esc(w.word)}</b><span>${esc(w.answer)}</span><svg viewBox="0 0 42 42"><path pathLength="1" d="${O}"/></svg></li>`).join('')}</ol>${total > rows.length ? `<p class="rwp-more">모두 ${total}문제</p>` : ''}
      <div class="rwp-veil"></div><svg class="rwp-score" viewBox="0 0 250 170"><defs><linearGradient id="rwpS" x2="0" y2="1"><stop stop-color="#ff5a62"/><stop offset="1" stop-color="#d5163a"/></linearGradient></defs>${HUNDRED.map((p, i) => `<path class="ink${i > 2 ? ' line' : ''}" pathLength="1" d="${p}"/><path class="wax${i > 2 ? ' line' : ''}" pathLength="1" d="${p}"/>`).join('')}</svg>
      <div class="rwp-shine"><div class="rwp-sheen"></div></div><img class="rwp-stamp" src="/assets/ui/result-perfect.webp" alt=""></div><div class="rwp-pencil">${PENCIL}</div></div></div>
    <div class="rwp-pet"><span><img src="${src}" alt=""></span></div>${FRONT}</div>
    <div class="rwp-word"><h2>${chars('PERFECT')}</h2><p>모든 문제를 맞혔어요</p></div><div class="rw-white"></div>`;
  root.style.visibility = reduced() ? '' : 'hidden'; document.querySelector('#modal-root').append(root); if (target) target.style.visibility = 'hidden';
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)], paper = $('.rwp-paper'), fly = $('.rwp-fly'), pencil = $('.rwp-pencil'), world = $('.rw-world'); let L = null, ended = false;
  const ready = reduced() ? null : soon(Promise.all([warm([[SPARK, colors], [['ember', 'glow'], ['#ffe2a8', '#bff5dd']], [['glow', 'burst', 'ring'], [GOLD]], [['ring'], [PALE]], [['rays'], ['#ffb35c']]]), image(src), image('/assets/ui/result-perfect.webp')]), 500);
  return new Promise(resolve => {
    const close = () => { d.stop(); L?.stop(); root.remove(); if (target) target.style.visibility = ''; resolve(); };
    const end = (ms = 520) => {
      if (ended) return; ended = true; const a = paper.getBoundingClientRect(), b = target?.getBoundingClientRect(), to = b?.width ? `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${b.width / a.width})` : 'scale(.6)';
      if (target) { target.style.visibility = ''; target.animate([{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 400, delay: ms * .7, fill: 'backwards', easing: OUT }); }
      if (ms > 200) playSound('swoosh', { gain: .6 }); d.move(fly, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .6 }, { transform: to, opacity: 0 }], { duration: ms, easing: INOUT });
      ['.rwp-bg', '.rwp-pet', '.rwp-word', '.rw-back', '.rw-front', '.rw-white'].forEach(s => $$(s).forEach(el => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: ms * .8, fill: 'forwards' }))); setTimeout(close, ms + 20);
    };
    root.addEventListener('pointerdown', () => end(200));
    if (!ready) { root.classList.add('still'); d.at(1300, close); return; }
    preloadSound(['sd-note', 'swoosh', 'type-key', 'stamp', 'fanfare-epic', 'reel-sparkle']);
    void ready.then(() => {
      if (ended) return; root.style.visibility = ''; L = light($('.rw-back'), $('.rw-front.crisp'), $('.rw-front.soft')); const W = innerWidth, H = innerHeight, base = $('.rwp-jolt').getBoundingClientRect(), k = base.width / 300;
      L.add({ kind: 'glow', z: 0, x: W / 2, y: H * .4, color: '#ffe2a8', s: [W * 1.5, W * 2.1], a: [.12, .8], max: 6.4, op: .34 }); L.dust(26, { colors: ['#ffe2a8', '#bff5dd'], ms: 6400 });
      const spot = (path, u) => { const pt = path.getPointAtLength(path.getTotalLength() * u).matrixTransform(path.getScreenCTM()); return [pt.x - base.left, pt.y - base.top]; };
      paper.style.transform = 'rotate(-2deg)'; let key = [], t = 480;
      const spots = new Map($$('.rwp-paper li path, .rwp-score .ink').map(q => { const m = q.getScreenCTM(), len = q.getTotalLength(); return [q, Array.from({ length: 9 }, (_, i) => { const pt = q.getPointAtLength(len * i / 8).matrixTransform(m); return [pt.x - base.left, pt.y - base.top]; })]; }));
      const draw = (paths, start, ms) => { paths.forEach(p => d.move(p, [{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: .03 }, { strokeDashoffset: 0, opacity: 1 }], { duration: ms, delay: start, easing: 'cubic-bezier(.45,.1,.5,.95)' })); for (let i = 0; i <= 8; i++) { const [x, y] = spots.get(paths[0])[i]; key.push({ t: start + ms * i / 8, x, y }); } };
      $$('.rwp-paper li path').forEach((p, i) => { const ms = 150 - i * 6; draw([p], t, ms); d.at(t, () => note([1, 2, 3, 4, 5, 6, 7, 8, 9, 9][i], .45 + i * .03)); t += ms + 22 - i; });
      d.move($('.rwp-veil'), [{ opacity: 0 }, { opacity: .86 }], { duration: 260, delay: t }); d.move(world, [{ transform: 'none' }, { transform: 'scale(1.05)' }], { duration: 1300, delay: t, easing: 'ease-in-out' });
      let s = t + 170; const ink = $$('.rwp-score .ink'), wax = $$('.rwp-score .wax');
      ink.forEach((p, i) => { const ms = [210, 300, 300, 190][i]; draw([p, wax[i]], s, ms); d.at(s, () => playSound('type-key', { rate: .8 + i * .1, gain: 1.2 })); s += ms + [60, 50, 70, 0][i]; });
      key = [{ t: 300, x: 340 * k, y: -70 * k, o: 0 }, { t: 410, x: 190 * k, y: 30 * k, o: 1 }, ...key.filter(q => q.t > 420)]; const span = s - 300;
      d.move(pencil, key.map(q => ({ transform: `translate(${q.x}px,${q.y}px) rotate(${Math.sin(q.t / 60) * 2.5}deg)`, opacity: q.o ?? 1, offset: Math.min(1, (q.t - 300) / span) })), { duration: span, delay: 300, easing: 'linear' }); d.move(pencil.firstElementChild, [{ transform: 'none', opacity: 1 }, { transform: 'translate(150px,-110px) rotate(30deg)', opacity: 0 }], { duration: 340, delay: s + 10, easing: 'ease-in' });
      playSound('swoosh'); d.move($('.rwp-bg'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); d.move(paper, [{ transform: 'perspective(900px) translateY(-105vh) rotateX(50deg) rotate(-16deg)' }, { transform: 'perspective(900px) translateY(8px) rotateX(-4deg) rotate(-1deg) scale(1.015)', offset: .74 }, { transform: 'perspective(900px) rotateX(0) rotate(-2deg)' }], { duration: 480 });
      // 100을 따라 금빛이 번진 뒤 메달이 쾅.
      d.at(s + 20, () => { ink.slice(0, 3).forEach((p, i) => { for (let j = 0; j < 7; j++) { const [x, y] = spot(p, j / 6); L.add({ kind: 'star', x: x + base.left, y: y + base.top, color: j % 2 ? GOLD : PALE, s: [46, 14], a: [.3, .5], max: .42, delay: (i * 7 + j) * .012, rot: j }); } }); note(8, .7); });
      const boom = s + 330; d.move($('.rwp-stamp'), [{ transform: 'scale(3.4) rotate(-40deg)', opacity: 0 }, { transform: 'scale(2.4) rotate(-20deg)', opacity: 1, offset: .35 }, { transform: 'scale(.9) rotate(10deg)', opacity: 1, offset: .7 }, { transform: 'rotate(8deg)', opacity: 1 }], { duration: 340, delay: boom - 230, easing: 'cubic-bezier(.5,0,.8,.6)' });
      d.at(boom - 10, () => { playSound('stamp'); playSound('fanfare-epic', { at: .04 }); playSound('reel-sparkle', { at: .13 }); L.freeze(.05); });
      d.move($('.rw-white'), [{ opacity: 0 }, { opacity: .9, offset: .15 }, { opacity: .25, offset: .42 }, { opacity: 0 }], { duration: 360, delay: boom, easing: 'linear' });
      d.at(boom + 40, () => {
        buzz([30, 30, 100]); const m = $('.rwp-stamp').getBoundingClientRect(), p = paper.getBoundingClientRect(), mx = m.left + m.width / 2, my = m.top + m.height / 2, px = p.left + p.width / 2, py = p.top + p.height * .45;
        L.burst(mx, my, { R: p.width * .72, colors, n: 58, stars: 26, up: 90 }); L.add({ kind: 'glow', z: 0, x: px, y: py, color: GOLD, s: [p.width, p.width * 3], ease: 2.4, a: [.05, .5], max: 2.6, op: .75 }); L.shine(px, py, { R: p.width * 1.5, color: '#ffb35c', ms: 2700, op: 1 }); shake(d, world, 13, 460, 'scale(1.03)');
        d.move($('.rwp-jolt'), [{ transform: 'none' }, { transform: 'translateY(10px) rotate(1.6deg) scale(.975)', offset: .2 }, { transform: 'translateY(-6px) rotate(-.7deg) scale(1.015)', offset: .55 }, { transform: 'none' }], { duration: 480 });
        focusIn(d, $('.rwp-word h2'), 140, 34, 26); d.move($('.rwp-word p'), [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 400, delay: 420 });
        d.move($('.rwp-pet'), [{ transform: 'translateY(110%) rotate(-10deg)', opacity: 1 }, { transform: 'translateY(-13%) rotate(4deg) scale(.98,1.05)', opacity: 1, offset: .5 }, { transform: 'translateY(3%) scale(1.05,.94)', opacity: 1, offset: .78 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: 90 });
        d.move($('.rwp-sheen'), [{ transform: 'translateX(-130%) skewX(-18deg)' }, { transform: 'translateX(230%) skewX(-18deg)' }], { duration: 900, delay: 520, easing: 'ease-in-out' });
      });
      d.at(boom + 850, () => d.move($('.rwp-pet span'), hop(12), { duration: 520 })); d.at(boom + 1600, () => end());
    });
  });
}
