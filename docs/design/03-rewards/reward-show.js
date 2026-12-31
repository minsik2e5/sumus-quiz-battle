// 디자인 ③ 기쁜 순간 연출 시안(레벨업 · 부화 · 시험 만점). 앱에는 아직 들어 있지 않다.
// 기준은 스도쿠 완성 연출(public/modules/sudoku-show.js): 움직임은 Web Animations의 transform · opacity만 쓴다
// (만점의 빨간 색연필 획만 stroke-dashoffset). 끝나거나 건너뛰면 요소 · 타이머 · 애니메이션을 모두 치운다.
import { scene, petSrc, reduced } from '/modules/sudoku-show.js';
import { noteRate } from '/modules/sudoku-rules.js';
import { playSound, preloadSound } from '/modules/sound.js';
import { esc } from '/modules/ui.js';
import { PET_FORM_LEVELS } from '/modules/core.js';

const lowEnd = () => (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 3;
const OUT = 'cubic-bezier(.2,.8,.3,1)', BACK = 'cubic-bezier(.3,1.5,.5,1)', IN = 'cubic-bezier(.5,0,.9,.6)';
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const note = (d, at = 0, gain = .7) => playSound('sd-note', { rate: noteRate(d), at, gain });
const ready = (src, ms = 350) => { const i = new Image(); i.src = src; return Promise.race([i.decode?.().catch(() => {}), new Promise(r => setTimeout(r, ms))]); };

// 한 장면의 타이머 · 움직임을 모아 두었다가 한 번에 치운다.
function director() {
  const timers = new Set(), anims = new Set();
  let live = true;
  return {
    get live() { return live; },
    at(ms, fn) { const id = setTimeout(() => { timers.delete(id); if (live) fn(); }, ms); timers.add(id); },
    move(el, frames, opts = {}) { if (!el || !live) return null; const a = el.animate(frames, { easing: OUT, fill: 'both', ...opts }); anims.add(a); return a; },
    stop() { live = false; timers.forEach(clearTimeout); timers.clear(); anims.forEach(a => a.cancel()); anims.clear(); }
  };
}

const STAR = '<svg viewBox="-10 -10 20 20"><path d="M0-10 2.6-2.6 10 0 2.6 2.6 0 10-2.6 2.6-10 0-2.6-2.6Z"/></svg>';
const LEAF = '<svg viewBox="-10 -10 20 20"><path d="M-8 8C-9-4-1-9 9-9 9 2 3 9-8 8Z"/><path d="M-7 7 4-4" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.4"/></svg>';
const RING = '<svg viewBox="-10 -10 20 20"><circle r="7.4" fill="none" stroke="currentColor" stroke-width="3.4"/></svg>';
const SHELL = '<svg viewBox="-10 -10 20 20"><path d="M-8-3-2-8 7-5 9 3 2 8-6 5Z" stroke="#d9b98a" stroke-width="1.4"/></svg>';
const SHAPES = { star: STAR, leaf: LEAF, ring: RING, shell: SHELL };
// 가운데에서 퍼졌다가 떨어지는 조각(개수 상한 26, 저사양 폰은 절반).
function spray(d, root, x, y, { count = 18, r = 150, shapes = ['star', 'leaf'], colors, size = 18, fall = 90, ms = 1250, up = 30 }) {
  const n = Math.min(26, lowEnd() ? Math.ceil(count / 2) : count), layer = document.createElement('div');
  layer.className = 'rw-spray'; layer.style.transform = `translate(${x}px,${y}px)`;
  layer.innerHTML = Array.from({ length: n }, (_, i) => `<i style="--s:${Math.round(size * (.65 + (i * 7 % 5) * .16))}px;color:${colors[i % colors.length]}">${SHAPES[shapes[i % shapes.length]]}</i>`).join('');
  root.appendChild(layer);
  [...layer.children].forEach((el, i) => {
    const a = i / n * Math.PI * 2 + (i % 3) * .22, q = r * (.62 + (i * 5 % 7) * .075), px = Math.cos(a) * q, py = Math.sin(a) * q - up, t = (i % 2 ? 1 : -1) * (140 + i * 13 % 200);
    d.move(el, [{ transform: 'translate(0,0) scale(.2)', opacity: 0 }, { transform: `translate(${px * .82}px,${py * .9}px) rotate(${t * .5}deg) scale(1.15)`, opacity: 1, offset: .34 }, { transform: `translate(${px}px,${py + fall * .35}px) rotate(${t * .8}deg) scale(1)`, opacity: 1, offset: .7 }, { transform: `translate(${px * 1.04}px,${py + fall}px) rotate(${t}deg) scale(.7)`, opacity: 0 }], { duration: ms + i % 5 * 70, easing: 'cubic-bezier(.15,.7,.4,1)' });
  });
  d.at(ms + 400, () => layer.remove());
}
const letters = text => [...text].map(c => `<b>${c === ' ' ? '&nbsp;' : esc(c)}</b>`).join('');
const popLetters = (d, el, delay = 0, step = 55) => [...el.children].forEach((b, i) => d.move(b, [{ transform: 'translateY(26px) scale(.2) rotate(-14deg)', opacity: 0 }, { transform: 'translateY(-12px) scale(1.18) rotate(5deg)', opacity: 1, offset: .55 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: delay + i * step }));
const squashJump = (h = 16) => [{ transform: 'none' }, { transform: 'scale(1.07,.9)', offset: .2 }, { transform: `translateY(-${h}%) scale(.96,1.07)`, offset: .5 }, { transform: 'scale(1.06,.93)', offset: .82 }, { transform: 'none' }];

/* ---------- ① 레벨업 (2.5초): 내 펫이 카드 밖으로 뛰어나온다 ---------- */
// section: 홈의 파트너 카드. 카드를 그 자리에 복사해 그 위에서만 움직이고, 끝나면 치운다. 아무 데나 누르면 바로 끝난다.
export function levelUpShow({ section, level, from = level - 1, pet, percent = 0 }) {
  const card = section?.querySelector('.partner-card'), art = section?.querySelector('.partner-art img');
  if (!card || !art) return Promise.resolve();
  const c = card.getBoundingClientRect(), p = art.getBoundingClientRect(), d = director(), root = document.createElement('div');
  // 카드가 화면 밖으로 밀려 있으면 보이는 곳으로 옮겨서 보여 준다.
  const shift = Math.max(70 - c.top, 0) || Math.min(innerHeight - 90 - c.bottom, 0), next = PET_FORM_LEVELS.find(n => n > level);
  root.className = 'rw rw-level'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', `레벨 업! 레벨 ${level}`);
  root.innerHTML = `<div class="rw-dim"></div><div class="rw-world" style="transform:translateY(${shift}px)">
    <div class="rw-rays" style="left:${p.left + p.width / 2}px;top:${p.top + p.height / 2}px"></div>
    <div class="rw-card" style="left:${c.left}px;top:${c.top}px;width:${c.width}px"></div>
    <div class="rw-halo" style="left:${p.left + p.width / 2}px;top:${p.top + p.height * .55}px;width:${p.width * 1.25}px"></div>
    <div class="rw-ring" style="left:${p.left + p.width / 2}px;top:${p.top + p.height * .93}px"></div>
    <div class="rw-shade" style="left:${p.left + p.width / 2}px;top:${p.top + p.height * .96}px;width:${p.width * .62}px"></div>
    <div class="rw-pet" style="left:${p.left}px;top:${p.top}px;width:${p.width}px;height:${p.height}px"><span><img src="${art.getAttribute('src')}" alt=""><img class="to" src="${petSrc(pet, 'cheer')}" alt=""></span></div>
    <div class="rw-plate" style="left:${c.left + 9}px;top:${p.top + p.height + 3}px;width:${c.width - 18}px;height:${c.bottom - p.bottom - 12}px"></div>
    <div class="rw-lv" style="left:${c.left + c.width / 2}px;top:${p.bottom}px;height:${c.bottom - p.bottom - 6}px"><div class="rw-word">${letters('레벨 업!')}</div><div class="rw-num"><small>Lv.</small><span class="old">${from}</span><span class="new">${level}</span></div>${next ? `<p>Lv.${next}에 진화해요 · ${next - level}레벨 남았어요</p>` : ''}</div>
  </div>`;
  const clone = section.cloneNode(true);
  clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  [...clone.children].forEach(el => { if (!el.classList.contains('partner-card-btn')) el.remove(); });
  clone.querySelector('.lv-float')?.remove();
  clone.classList.remove('flipped', 'lv-bump');
  clone.querySelector('.partner-card-btn')?.setAttribute('tabindex', '-1');
  const lv = clone.querySelector('.partner-lv b'), bar = clone.querySelector('.partner-bar i');
  if (lv) lv.textContent = from;
  if (bar) bar.style.cssText = 'width:100%;transform-origin:0 50%;transition:none';
  root.querySelector('.rw-card').append(clone);
  document.querySelector('#modal-root').append(root);
  const $ = s => root.querySelector(s), body = $('.rw-pet'), jump = body.firstElementChild, world = $('.rw-world');
  return new Promise(resolve => {
    let ended = false;
    const end = (ms = 260) => {
      if (ended) return; ended = true;
      const out = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
      out.onfinish = () => { d.stop(); root.remove(); resolve(); };
    };
    root.addEventListener('pointerdown', () => end(140));
    if (reduced()) { if (lv) lv.textContent = level; root.classList.add('still'); d.at(1000, () => end(1)); return; }
    preloadSound(['sd-note', 'swoosh', 'levelup', 'reel-sparkle']);
    clone.querySelector('.partner-art img').style.visibility = 'hidden';
    d.move($('.rw-dim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    // 1) 경험치 막대가 끝까지 차고, 빛 방울이 막대에서 펫에게 모인다.
    d.move(bar, [{ transform: 'scaleX(.55)' }, { transform: 'scaleX(1)' }], { duration: 400, easing: 'ease-in' });
    [1, 2, 3, 5, 6].forEach((k, i) => d.at(i * 85, () => note(k, 0, .55 + i * .06)));
    const b = bar?.parentElement.getBoundingClientRect(), n = lowEnd() ? 5 : 10;
    if (b) for (let i = 0; i < n; i++) {
      const dot = document.createElement('i'), x = b.left + b.width * (.1 + .85 * i / n);
      dot.className = 'rw-bead'; dot.style.left = `${x}px`; dot.style.top = `${b.top - shift}px`; world.append(dot);
      const dx = p.left + p.width / 2 - x, dy = p.top + p.height * .6 - b.top + shift, side = (i % 2 ? 1 : -1) * 42;
      d.move(dot, [{ transform: 'scale(.2)', opacity: 0 }, { transform: `translate(${dx * .35 + side}px,${dy * .5}px) scale(1.2)`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 }], { duration: 430, delay: 60 + i * 34, easing: 'ease-in' });
    }
    d.move($('.rw-halo'), [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.8)', opacity: .9, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: .62 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: .75 }], { duration: 1100, delay: 200 });
    // 2) 웅크렸다가 → 카드 밖으로 크게 뛰어 → 쿵 내려앉는다.
    d.move(jump, [
      { transform: 'none', easing: 'ease-out' }, { transform: 'translateY(4%) scale(1.14,.78)', offset: .26, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: 'translateY(-58%) scale(1.2,1.34) rotate(-5deg)', offset: .5, easing: 'ease-in-out' }, { transform: 'translateY(-60%) scale(1.3) rotate(4deg)', offset: .6, easing: 'ease-in' },
      { transform: 'translateY(0) scale(1.42,1.12)', offset: .82, easing: 'ease-out' }, { transform: 'translateY(-4%) scale(1.24,1.3)', offset: .91 }, { transform: 'scale(1.28)' }], { duration: 900, delay: 330, easing: 'linear' });
    d.move($('.rw-shade'), [{ transform: 'translate(-50%,-50%) scale(1)', opacity: .5 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: .6, offset: .26 }, { transform: 'translate(-50%,-50%) scale(.5)', opacity: .2, offset: .58 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: .6, offset: .82 }, { transform: 'translate(-50%,-50%) scale(1.2)', opacity: .5 }], { duration: 900, delay: 330 });
    d.at(600, () => { playSound('swoosh', { gain: .9 }); body.classList.add('cheer'); });
    d.at(1060, () => {
      playSound('levelup'); playSound('reel-sparkle', { at: .05, gain: .8 }); buzz([18, 30, 40]);
      if (lv) lv.textContent = level;
      if (bar) d.move(bar, [{ transform: 'scaleX(0)' }, { transform: `scaleX(${Math.max(3, percent) / 100})` }], { duration: 500, delay: 150 });
      d.move($('.rw-card'), [{ transform: 'none' }, { transform: 'translateY(9px) scale(.985)', offset: .25 }, { transform: 'translateY(-4px) scale(1.01)', offset: .6 }, { transform: 'none' }], { duration: 340 });
      d.move($('.rw-rays'), [{ transform: 'translate(-50%,-50%) scale(.4) rotate(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(9deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1.06) rotate(34deg)', opacity: 1 }], { duration: 1500, easing: 'ease-out' });
      d.move($('.rw-ring'), [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: 620 });
      spray(d, world, p.left + p.width / 2, p.top + p.height * .55, { count: 20, r: Math.min(200, innerWidth * .48), size: 25, colors: ['#ffd45e', '#3fc79a', '#fff', '#ff9d6b', '#8fe3c4'] });
      d.move($('.rw-lv'), [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
      d.move($('.rw-plate'), [{ transform: 'scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200 });
      popLetters(d, $('.rw-word'), 0, 45);
      d.move($('.rw-num'), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: 90 });
      d.move($('.rw-num .old'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-90%)', opacity: 0 }], { duration: 260, delay: 330 });
      d.move($('.rw-num .new'), [{ transform: 'translateY(90%) scale(.7)', opacity: 0 }, { transform: 'translateY(-8%) scale(1.3)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 340 });
      d.move($('.rw-lv p'), [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: 480 });
    });
    d.at(1420, () => { d.move(body, squashJump(13), { duration: 460 }); });
    d.at(1900, () => { d.move(body, squashJump(8), { duration: 380 }); });
    // 3) 펫이 카드 안으로 돌아가며 끝난다.
    d.at(2330, () => { body.classList.remove('cheer'); d.move(jump, [{ transform: 'scale(1.28)' }, { transform: 'none' }], { duration: 230 }); end(270); });
  });
}

/* ---------- ② 부화 (두드린 뒤 3.6초): 껍데기가 갈라지고 펫이 빼꼼 → 폴짝 ---------- */
// 알 그림마다 알의 자리가 달라(둥지 · 얼음 받침) 그림을 64칸으로 줄여 한 번 재서 금이 갈 높이와 너비를 정한다.
async function measureEgg(src) {
  const fall = { top: 5, cut: 44, l: 12, r: 88 };
  try {
    const img = new Image(); img.src = src; await img.decode();
    const n = 64, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
    const px = g.getImageData(0, 0, n, n).data, on = (x, y) => px[(y * n + x) * 4 + 3] > 120, rows = [];
    for (let y = 0; y < n; y++) { let a = -1, b = -1; for (let x = 0; x < n; x++) if (on(x, y)) { if (a < 0) a = x; b = x; } rows.push([a, b]); }
    const first = rows.findIndex(r => r[1] - r[0] > 3), last = n - 1 - [...rows].reverse().findIndex(r => r[1] - r[0] > 3);
    if (first < 0) return fall;
    const cut = Math.round(first + (last - first) * .4), row = rows[cut];
    return { top: first / n * 100, cut: cut / n * 100, l: row[0] / n * 100, r: (row[1] + 1) / n * 100 };
  } catch { return fall; }
}
// body: 펫 순간 창의 안쪽(pet-moments.js openOverlay). 다 끝나면 onHatched()가 이름 짓기를 붙인다.
export function hatchShow(body, key, name, onHatched) {
  const TAPS = 3, d = director(), modal = body.closest('.pet-moment'), eggSrc = `/assets/pets/${key}-0.webp`, pet = { key, form: 1 };
  modal?.classList.add('rwh-full'); modal?.parentElement?.classList.add('rwh-back');
  body.innerHTML = `<div class="rwh" data-step="0">
    <div class="rwh-sky night" style='background-image:${scene('hard')}'></div><div class="rwh-sky dawn" style='background-image:${scene('normal')}'></div><div class="rwh-sky day" style='background-image:${scene('easy')}'></div>
    <div class="rwh-rays"></div>
    <div class="rwh-stage" role="button" tabindex="0" aria-label="알 두드리기">
      <div class="rwh-shade"></div><div class="rwh-ring"></div><div class="rwh-glow"></div>
      <div class="rwh-egg"><div class="rwh-in"></div><div class="rwh-peek"><img src="${petSrc(pet)}" alt=""></div><img class="low" src="${eggSrc}" alt="" draggable="false"><img class="cap" src="${eggSrc}" alt="" draggable="false"><svg viewBox="0 0 100 100" aria-hidden="true"></svg></div>
      <div class="rwh-pet"><span><img src="${petSrc(pet, 'happy')}" alt="${esc(name)}"></span></div>
    </div>
    <div class="rwh-flash"></div>
    <div class="rwh-copy"><p class="pet-moment-msg" aria-live="polite">알이 꿈틀거려요! 톡톡 두드려 보세요</p><div class="rwh-dots">${'<i></i>'.repeat(TAPS)}</div><button type="button" class="rwh-auto">자동으로 보기</button></div>
    <h2 class="rwh-name" aria-hidden="true"><span></span><em></em></h2>
  </div>`;
  const $ = s => body.querySelector(s), box = $('.rwh'), stage = $('.rwh-stage'), egg = $('.rwh-egg'), svg = $('.rwh-egg svg'), msg = $('.pet-moment-msg');
  let taps = 0, opening = false, done = false, geo = null, zig = [];
  preloadSound(['sd-note', 'wiggle', 'crack', 'pop', 'swoosh', 'fanfare-basic', 'reel-sparkle', 'step']);
  const geometry = measureEgg(eggSrc).then(g => {
    geo = g; const w = g.r - g.l, k = 8;
    zig = Array.from({ length: k + 1 }, (_, i) => [g.l + .5 + (w - 1) * i / k, g.cut + (i % 2 ? -3.4 : 3.4)]);
    const line = zig.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`), y0 = zig[0][1].toFixed(1), y1 = zig[k][1].toFixed(1);
    $('.cap').style.clipPath = `polygon(${g.l}% 0,${g.r}% 0,${g.r}% ${y1}%,${[...line].reverse().join(',')},${g.l}% ${y0}%)`;
    $('.low').style.clipPath = `polygon(0 0,${g.l}% 0,${g.l}% ${y0}%,${line.join(',')},${g.r}% ${y1}%,${g.r}% 0,100% 0,100% 100%,0 100%)`;
    $('.cap').style.transformOrigin = `${g.r}% ${g.cut}%`;
    $('.rwh-in').style.cssText = `left:${g.l + 1.5}%;width:${w - 3}%;top:${g.cut - 5}%;height:15%`;
    $('.rwh-peek').style.clipPath = `inset(-60% -10% ${(100 - g.cut - 5).toFixed(1)}% -10%)`;
    const s = Math.min(.86, w / 100 * 1.12), im = $('.rwh-peek img');
    im.style.cssText = `width:${s * 100}%;left:${(g.l + g.r) / 2 - s * 50}%;top:${g.cut + 6}%`;
    // 금은 껍데기가 갈라질 선을 따라 두드릴 때마다 길어진다. 금 사이로 빛이 샌다.
    const seg = (a, b) => 'M' + zig.slice(a, b + 1).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
    svg.innerHTML = [[3, 5], [1, 3], [5, 7], [0, 1], [7, 8]].map(([a, b], i) => `<g data-t="${[1, 2, 2, 3, 3][i]}"><path class="lit" d="${seg(a, b)}"/><path d="${seg(a, b)}"/></g>`).join('') + `<g data-t="2"><path d="M${zig[3][0]} ${zig[3][1]}l-3-8 4-6"/></g><g data-t="3"><path d="M${zig[5][0]} ${zig[5][1]}l4-7-3-6"/></g>`;
  });
  const born = () => {
    if (done) return; done = true;
    msg.innerHTML = '';
    onHatched();
    const next = body.querySelector('.pet-moment-next');
    if (next && !reduced()) next.animate([{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: OUT, fill: 'backwards' });
  };
  const nameText = () => { const code = name.charCodeAt(name.length - 1) - 0xac00, tail = code >= 0 && code <= 11171 && code % 28 ? '이' : '가'; $('.rwh-name span').innerHTML = letters(name + tail); $('.rwh-name em').textContent = '태어났어요!'; };
  // 건너뛰기: 움직임을 모두 멈추고 마지막 모습(낮 · 펫 · 이름 짓기)으로 바로 간다.
  const finale = () => { if (done) return; d.stop(); nameText(); box.dataset.step = 'born'; box.classList.add('still'); body.querySelectorAll('.rw-spray').forEach(el => el.remove()); born(); };
  const at = () => { const s = stage.getBoundingClientRect(), b = box.getBoundingClientRect(); return [s.left - b.left + s.width / 2, s.top - b.top, s.width]; };
  const open = async () => {
    opening = true; await geometry; await ready(petSrc(pet, 'happy'));
    if (done) return;
    if (reduced()) return finale();
    msg.textContent = '';
    box.dataset.step = 'open';
    const move = d.move, [cx, cy, w] = at(), peek = $('.rwh-peek img'), up = 76;
    // 1) 떨림이 커지고 빛이 모인다(0~0.75초).
    move(egg, Array.from({ length: 13 }, (_, i) => ({ transform: `translateX(${(i % 2 ? 1 : -1) * i * .16}%) rotate(${(i % 2 ? 1 : -1) * i * .34}deg) scale(${1 + i * .006})` })), { duration: 750, easing: 'linear' });
    move($('.rwh-glow'), [{ transform: 'scale(.5)', opacity: .3 }, { transform: 'scale(1.25)', opacity: 1 }], { duration: 750, easing: 'ease-in' });
    [1, 2, 3, 4, 5, 6, 8].forEach((k, i) => d.at(i * 100, () => note(k, 0, .45 + i * .06)));
    // 2) 뚜껑이 날아가고 펫이 눈만 빼꼼(0.75~1.75초).
    d.at(750, () => {
      playSound('crack'); playSound('pop', { at: .03 }); buzz([30, 20, 50]);
      box.dataset.step = 'peek';
      move($('.rwh-flash'), [{ opacity: 0 }, { opacity: .85, offset: .18 }, { opacity: 0 }], { duration: 420 });
      move($('.cap'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(14%,-62%) rotate(38deg)', opacity: 1, offset: .4 }, { transform: 'translate(46%,-52%) rotate(120deg)', opacity: 1, offset: .7 }, { transform: 'translate(74%,20%) rotate(210deg)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.2,.6,.6,1)' });
      move(egg, [{ transform: 'scale(1.09)' }, { transform: 'scale(1.08,.94)', offset: .3 }, { transform: 'none' }], { duration: 360 });
      spray(d, box, cx, cy + w * geo.cut / 100, { count: 20, r: w * .62, shapes: ['shell', 'star', 'shell'], colors: ['#fff7e6', '#ffd45e', '#fffdf6', '#ffe9b8'], fall: 170, size: 17, ms: 1000 });
      move(peek, [{ transform: 'translateY(0)' }, { transform: `translateY(-${up * .95}%)`, offset: .24, easing: OUT }, { transform: `translateY(-${up * .8}%)`, offset: .34 }, { transform: `translate(-5%,-${up * .84}%) rotate(-7deg)`, offset: .5 }, { transform: `translate(-5%,-${up * .84}%) rotate(-7deg)`, offset: .6 }, { transform: `translate(5%,-${up * .86}%) rotate(7deg)`, offset: .76 }, { transform: `translate(5%,-${up * .86}%) rotate(7deg)`, offset: .86 }, { transform: 'translateY(6%)' }], { duration: 1080, delay: 60, easing: 'ease-in-out' });
      playSound('wiggle', { at: .42, rate: 1.35, gain: .6 }); playSound('wiggle', { at: .7, rate: 1.5, gain: .6 });
    });
    // 3) 껍데기에서 폴짝 뛰어나와 내려앉으면 아침이 된다(1.85~2.5초).
    d.at(1850, () => {
      playSound('swoosh');
      move(egg, [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: .25 }, { transform: 'scale(.98,1.03)', offset: .5 }, { transform: 'none' }], { duration: 420 });
      move($('.rwh-pet'), [{ transform: 'translateY(6%) scale(.45,.4)', opacity: 0 }, { transform: 'translateY(-10%) scale(.6,.74)', opacity: 1, offset: .16 }, { transform: 'translateY(-50%) scale(.86,.94) rotate(-6deg)', opacity: 1, offset: .46, easing: 'ease-in' }, { transform: 'translateY(4%) scale(1.14,.86)', opacity: 1, offset: .8, easing: 'ease-out' }, { transform: 'translateY(-3%) scale(.97,1.04)', opacity: 1, offset: .91 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: 'cubic-bezier(.2,.7,.4,1)' });
      d.at(150, () => { peek.style.visibility = 'hidden'; });
    });
    d.at(2440, () => {
      box.dataset.step = 'born'; nameText(); buzz([20, 30, 70]);
      playSound('fanfare-basic'); playSound('reel-sparkle', { at: .1 }); playSound('step', { gain: .8 });
      move($('.rwh-ring'), [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }], { duration: 700 });
      move($('.rwh-rays'), [{ transform: 'translate(-50%,-50%) scale(.3) rotate(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(10deg)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scale(1) rotate(40deg)', opacity: 1 }], { duration: 4200, easing: 'linear' });
      spray(d, box, cx, cy + w * .5, { count: 24, r: Math.min(w * .8, innerWidth * .47), shapes: ['star', 'leaf', 'star'], colors: ['#ffd45e', '#3fc79a', '#fff', '#ff9fb2', '#ff9d6b'], size: 20, ms: 1500 });
      popLetters(d, $('.rwh-name span'), 60, 80);
      move($('.rwh-name em'), [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: 240 });
    });
    d.at(2900, () => move($('.rwh-pet span'), squashJump(14), { duration: 520 }));
    d.at(3420, () => move($('.rwh-pet span'), squashJump(8), { duration: 420 }));
    d.at(3500, born);
  };
  const tap = () => {
    if (done) return;
    if (opening) return finale();
    taps++;
    box.dataset.step = String(taps);
    body.querySelectorAll('.rwh-dots i').forEach((s, i) => s.classList.toggle('on', i < taps));
    svg.querySelectorAll('g').forEach(g => g.classList.toggle('on', Number(g.dataset.t) <= taps));
    playSound('wiggle', { rate: 1 + taps * .12 }); if (taps > 1) playSound('crack', { rate: .9 + taps * .08, gain: .7, at: .04 }); note([1, 3, 5][taps - 1], .05, .8); buzz(14 + taps * 8);
    if (!reduced()) {
      d.move(egg, [0, -10, 9, -6, 3, 0].map((r, i) => ({ transform: `rotate(${r * (.7 + taps * .2)}deg) scale(${i && i < 5 ? 1.04 : 1})` })), { duration: 440 });
      if (geo) { const [cx, cy, w] = at(); spray(d, box, cx, cy + w * geo.cut / 100, { count: 4 + taps * 2, r: w * .4, shapes: ['shell', 'star'], colors: ['#fff7e6', '#ffd45e'], size: 13, ms: 620, fall: 80 }); }
    }
    if (taps < TAPS) { msg.textContent = taps === 1 ? '앗, 금이 갔어요!' : '한 번만 더! 빛이 새어 나와요'; return; }
    d.at(reduced() ? 0 : 260, open);
    opening = true;
  };
  box.addEventListener('click', e => { if (e.target.closest('.rwh-auto')) { e.target.closest('.rwh-auto').disabled = true; const step = () => { if (!opening && !done) { tap(); if (!opening) d.at(620, step); } }; step(); return; } if (opening || e.target.closest('.rwh-stage')) tap(); });
  stage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  // 창을 닫으면(닫기 단추 · 이름 짓기 끝) 남은 타이머 · 움직임도 치운다.
  const watch = new MutationObserver(() => { if (!box.isConnected) { watch.disconnect(); d.stop(); } });
  watch.observe(document.querySelector('#modal-root'), { childList: true, subtree: true });
}

/* ---------- ③ 시험 만점 (5초): 시험지에 동그라미가 차례로 → 빨간 색연필로 100 → 도장 ---------- */
const O = 'M22 5C10 5 4 13 5 22 6 32 14 37 23 36 33 35 38 27 36 18 34 9 27 4 17 7';
const HUNDRED = ['M36 44C46 38 52 30 57 20 57 52 55 84 53 116', 'M112 22C88 24 80 48 82 74 84 102 98 116 114 113 134 109 142 84 138 58 135 34 124 20 104 25', 'M188 20C164 22 156 46 158 72 160 100 174 114 190 111 210 107 218 82 214 56 211 32 200 18 180 23', 'M34 140C92 130 158 126 222 128', 'M52 156C104 146 158 142 210 144'];
const PENCIL = '<svg viewBox="0 0 90 90"><path d="M4 86 12 62 28 78Z" fill="#f3d3a4"/><path d="M4 86 7 77 13 83Z" fill="#d92f35"/><path d="M12 62 62 12 78 28 28 78Z" fill="#e5484d"/><path d="M17 67 67 17 73 23 23 73Z" fill="#ff7a75"/><path d="M62 12 69 5 85 21 78 28Z" fill="#ffd45e"/></svg>';
// words: [{ word, answer }] 앞에서 10개만 시험지에 쓴다. target: 결과 화면의 점수 카드(시험지가 그리로 날아간다).
export async function perfectShow({ words = [], total = words.length, title = '실전시험', range = '', student = '', pet, target }) {
  const d = director(), root = document.createElement('div'), rows = words.slice(0, 10), src = petSrc(pet, 'cheer');
  root.className = 'rw rw-perfect'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', '100점! 모든 문항을 맞혔어요');
  root.innerHTML = `<div class="rwp-desk"></div><div class="rwp-rays"></div>
    <div class="rwp-fly"><div class="rwp-jolt"><div class="rwp-paper">
      <header><small>SUMUS VOCA</small><b>${esc(title)}</b><span>${esc(range)}</span><em>이름 <u>${esc(student)}</u></em></header>
      <ol>${rows.map((w, i) => `<li><i>${i + 1}</i><b>${esc(w.word)}</b><span>${esc(w.answer)}</span><svg viewBox="0 0 42 42"><path pathLength="1" d="${O}"/></svg></li>`).join('')}</ol>
      ${total > rows.length ? `<p class="rwp-more">… 모두 ${total}문제</p>` : ''}
      <div class="rwp-veil"></div>
      <svg class="rwp-score" viewBox="0 0 250 170">${HUNDRED.map((p, i) => `<path class="${i > 2 ? 'line' : ''}" pathLength="1" d="${p}"/>`).join('')}</svg>
      <img class="rwp-stamp" src="/assets/ui/result-perfect.webp" alt="">
    </div><div class="rwp-pencil">${PENCIL}</div></div></div>
    <div class="rwp-ring"></div><div class="rwp-pet"><span><img src="${src}" alt=""></span></div>
    <h2 class="rwp-word"><span>${letters('모두 맞혔어요!')}</span></h2>`;
  document.querySelector('#modal-root').append(root);
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)], paper = $('.rwp-paper'), fly = $('.rwp-fly'), pencil = $('.rwp-pencil');
  if (target) target.style.visibility = 'hidden';
  return new Promise(resolve => {
    let ended = false;
    const close = () => { d.stop(); root.remove(); if (target) target.style.visibility = ''; resolve(); };
    // 끝: 시험지가 결과 화면의 점수 카드 자리로 날아가고 결과가 나타난다(건너뛰기도 같은 길로, 더 짧게).
    const end = (ms = 480) => {
      if (ended) return; ended = true;
      const a = paper.getBoundingClientRect(), b = target?.getBoundingClientRect(), to = b?.width ? `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${b.width / a.width})` : 'scale(.6)';
      if (target) { target.style.visibility = ''; target.animate([{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: ms * .7, fill: 'backwards', easing: OUT }); }
      if (ms > 200) playSound('swoosh', { gain: .7 });
      d.move(fly, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .65 }, { transform: to, opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.5,0,.3,1)' });
      ['.rwp-desk', '.rwp-rays', '.rwp-pet', '.rwp-word', '.rw-spray'].forEach(s => $$(s).forEach(el => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: ms * .8, fill: 'forwards' })));
      setTimeout(close, ms + 20);
    };
    root.addEventListener('pointerdown', () => end(200));
    if (reduced()) { root.classList.add('still'); d.at(1200, close); return; }
    preloadSound(['sd-note', 'swoosh', 'type-key', 'stamp', 'fanfare-epic', 'reel-sparkle']);
    const scale = paper.clientWidth / 300, base = $('.rwp-jolt').getBoundingClientRect();
    // 색연필 끝이 획을 따라간다(획을 8점으로 나눠 transform만).
    const spot = (path, k) => { const pt = path.getPointAtLength(path.getTotalLength() * k).matrixTransform(path.getScreenCTM()); return `translate(${pt.x - base.left}px,${pt.y - base.top}px)`; };
    const draw = (path, start, ms) => {
      d.move(path, [{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: .04 }, { strokeDashoffset: 0, opacity: 1 }], { duration: ms, delay: start, easing: 'ease-in-out' });
      return Array.from({ length: 9 }, (_, i) => ({ t: start + ms * i / 8, transform: spot(path, i / 8) }));
    };
    let key = [];
    const circles = $$('.rwp-paper li path'); let t = 470;
    circles.forEach((path, i) => { const ms = 150 - i * 6; key.push(...draw(path, t, ms)); d.at(t, () => note([1, 2, 3, 4, 5, 6, 7, 8, 9, 9][i], 0, .5 + i * .03)); t += ms + 22 - i; });
    const s0 = t + 170;
    d.move($('.rwp-veil'), [{ opacity: 0 }, { opacity: .8 }], { duration: 240, delay: t });
    d.move($('.rwp-paper ol'), [{ transform: 'none' }, { transform: 'scale(.98)' }], { duration: 240, delay: t });
    let s = s0;
    $$('.rwp-score path').forEach((path, i) => { const ms = [190, 280, 280, 130, 110][i]; key.push(...draw(path, s, ms)); s += ms + [60, 50, 70, 40, 0][i]; });
    [0, .25, .57, .9, 1.06].forEach((x, i) => d.at(s0 + x * 1000, () => playSound('type-key', { rate: .8 + i * .1, gain: 1.2 })));
    const span = s - 300;
    key = [{ t: 300, transform: `translate(${330 * scale}px,${-60 * scale}px)`, opacity: 0 }, { t: 400, transform: `translate(${200 * scale}px,${20 * scale}px)`, opacity: 1 }, ...key.filter(k => k.t > 400).map(k => ({ ...k, opacity: 1 }))];
    d.move(pencil, key.map(({ t: at, ...f }) => ({ ...f, offset: Math.min(1, (at - 300) / span) })).sort((a, b) => a.offset - b.offset), { duration: span, delay: 300, easing: 'linear' });
    d.move(pencil.firstElementChild, [{ transform: 'none', opacity: 1 }, { transform: 'translate(120px,-90px) rotate(40deg)', opacity: 0 }], { duration: 320, delay: s + 20, easing: 'ease-in' });
    // 시험지가 책상에 툭.
    playSound('swoosh');
    d.move($('.rwp-desk'), [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    d.move(paper, [{ transform: 'translateY(-110vh) rotate(-14deg)' }, { transform: 'translateY(10px) rotate(-1deg) scale(1.02)', offset: .75 }, { transform: 'rotate(-2deg)' }], { duration: 440 });
    // 도장 쾅 + 내 펫이 옆에서 뛰어나와 축하.
    const boom = s + 130;
    // 소리는 그때그때 낸다: 한꺼번에 예약하면 동시에 낼 수 있는 14개(sound.js)를 넘고, 건너뛰어도 계속 난다.
    d.at(boom + 120, () => { playSound('stamp'); playSound('fanfare-epic', { at: .04 }); playSound('reel-sparkle', { at: .13 }); });
    d.move($('.rwp-stamp'), [{ transform: 'scale(3) rotate(-30deg)', opacity: 0 }, { transform: 'scale(.88) rotate(10deg)', opacity: 1, offset: .55 }, { transform: 'scale(1.06) rotate(10deg)', opacity: 1, offset: .78 }, { transform: 'rotate(10deg)', opacity: 1 }], { duration: 330, delay: boom, easing: 'ease-in' });
    d.at(boom + 170, () => {
      buzz([30, 30, 90]);
      d.move($('.rwp-jolt'), [{ transform: 'none' }, { transform: 'translateY(9px) rotate(1.2deg) scale(.985)', offset: .25 }, { transform: 'translateY(-5px) rotate(-.6deg) scale(1.01)', offset: .6 }, { transform: 'none' }], { duration: 380 });
      const p = paper.getBoundingClientRect(), cx = p.left + p.width / 2, cy = p.top + p.height * .46;
      $('.rwp-ring').style.cssText = `left:${cx}px;top:${cy}px`;
      d.move($('.rwp-ring'), [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: 700 });
      d.move($('.rwp-rays'), [{ transform: 'translate(-50%,-50%) scale(.4) rotate(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(8deg)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scale(1) rotate(30deg)', opacity: 1 }], { duration: 2400, easing: 'ease-out' });
      spray(d, root, cx, cy, { count: 26, r: Math.min(260, p.width * .72), shapes: ['ring', 'star', 'leaf', 'star'], colors: ['#e5484d', '#ffd45e', '#3fc79a', '#fff', '#ff9d6b'], size: 24, fall: 150, ms: 1500 });
      popLetters(d, $('.rwp-word span'), 120, 50);
      d.move($('.rwp-pet'), [{ transform: 'translate(-30%,110%) rotate(-14deg)', opacity: 1 }, { transform: 'translateY(-16%) rotate(5deg) scale(.97,1.06)', opacity: 1, offset: .55 }, { transform: 'translateY(3%) scale(1.06,.93)', opacity: 1, offset: .8 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 60 });
    });
    d.at(boom + 860, () => d.move($('.rwp-pet span'), squashJump(14), { duration: 460 }));
    d.at(boom + 1340, () => d.move($('.rwp-pet span'), squashJump(9), { duration: 420 }));
    d.at(boom + 1900, () => end());
  });
}
