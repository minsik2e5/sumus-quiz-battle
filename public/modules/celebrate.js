import { $, api, esc, num, icon, toast } from './ui.js';
import { coin } from './emblems.js';
import { CHARACTERS, petTier } from './core.js';
import { giftEggShow } from './pet-moments.js';

// V13.73 celebrations shared by the title moment and the teacher's coin gift: coins raining
// over a pop-up, a number counting up, and the gift box a student opens.

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Coins falling over `box` (an element with position:relative). `wave` > 1 adds later waves.
export function coinShower(box, count = 24, wave = 1) {
  if (!box || reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'cel-coins';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = Array.from({ length: count * wave }, (_, i) => {
    const x = Math.random() * 100, delay = Math.floor(i / count) * 520 + Math.random() * 420, size = 16 + Math.random() * 14, spin = 360 + Math.random() * 540;
    return `<i style="--x:${x}%;--d:${delay}ms;--s:${size}px;--r:${spin}deg;--t:${1100 + Math.random() * 700}ms"></i>`;
  }).join('');
  box.appendChild(layer);
  setTimeout(() => layer.remove(), 2600 + wave * 520);
}
// "+60" counting up from 0.
export function countUp(el, to, ms = 900) {
  if (!el) return;
  if (reducedMotion() || to <= 0) { el.textContent = num(to); return; }
  const start = performance.now();
  const step = t => {
    const k = Math.min(1, (t - start) / ms), eased = 1 - Math.pow(1 - k, 3);
    el.textContent = num(Math.round(to * eased));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// The coin line under a title or a gift: "+60 코인" that counts up and pops.
export const coinReward = (amount, label = '코인') => `<div class="cel-reward" aria-label="${num(amount)} ${label}">${coin()}<b>+<span data-cel-count="${amount}">0</span></b><small>${label}</small></div>`;
export function playReward(root, delay = 350) {
  const el = root?.querySelector('[data-cel-count]');
  if (!el) return;
  setTimeout(() => { el.closest('.cel-reward')?.classList.add('on'); countUp(el, Number(el.dataset.celCount)); }, reducedMotion() ? 0 : delay);
}

// Gifts waiting for the student (bootstrap `gifts`): one box for all of them. Opening it asks
// the server to mark them opened (the coins were already counted when they were sent).
// V13.111 선생님 알: what each egg gift became (its egg picture, the pet's name and tier).
const TIER_KO = { basic: '기본', epic: '영웅', legendary: '전설', mythic: '신화', limited: '한정' };
// V13.218 선생님이 고른 펫(kind 'pet')도 알처럼: 펫이 되면 알 깨기 연출, 이미 가진 펫이면 코인 카드.
const petGift = g => g.kind === 'egg' || g.kind === 'pet';
function eggCards(gifts) {
  const eggs = gifts.filter(petGift);
  if (!eggs.length) return '';
  return `<div class="cel-eggs">${eggs.map(g => {
    if (!g.egg && g.had && CHARACTERS[g.had]) return `<div class="cel-egg full"><span class="cel-egg-art">${coin()}</span><b>${esc(CHARACTERS[g.had].ko)}${/[가-힣]/.test(CHARACTERS[g.had].ko.slice(-1)) && (CHARACTERS[g.had].ko.slice(-1).charCodeAt(0) - 0xAC00) % 28 ? '은' : '는'} 이미 내 친구예요!</b><small>대신 ${num(g.amount)}코인</small></div>`;
    if (!g.egg) return `<div class="cel-egg full"><span class="cel-egg-art">${coin()}</span><b>펫을 모두 모았어요!</b><small>대신 ${num(g.amount)}코인</small></div>`;
    const c = CHARACTERS[g.egg.key] || {}, tier = g.egg.tier || petTier(g.egg.key);
    return `<div class="cel-egg ${tier}" style="--pc:${c.color || '#8b5cf6'}"><span class="cel-egg-art"><img src="/assets/pets/${g.egg.key}-0.webp" alt="" width="96" height="96"></span><i class="cel-egg-tier">${tier === 'basic' ? '' : '★ '}${TIER_KO[tier] || ''}</i><b>${esc(c.ko || '새 친구')}의 알</b><small>${esc(c.type || '')}</small></div>`;
  }).join('')}</div><p class="cel-egg-note">새 알은 <b>내 펫</b>에 들어갔어요. 파트너로 바꾸면 함께 공부하며 자라요.</p>`;
}
// V13.285 상자에서 떠오르는 그림.
const EGG_ART = { epic: '/assets/ui/epic-egg.webp', legendary: '/assets/lucky/legend-egg.webp', mythic: '/assets/ui/mythic-egg.webp', limited: '/assets/ui/event-egg.webp' };
const giftItems = eggs => eggs.filter(g => g.egg?.key || CHARACTERS[g.had]).slice(0, 3).map(g => `<span class="rwb-item"><img src="${g.egg?.key ? EGG_ART[g.egg.tier || petTier(g.egg.key)] || `/assets/pets/${g.egg.key}-0.webp` : `/assets/pets/${g.had}-1-happy.webp`}" alt="" draggable="false"></span>`).join('');
export function giftMoment(A, gifts, done) {
  const total = gifts.reduce((n, g) => n + Number(g.amount || 0), 0);
  const hasEgg = gifts.some(petGift);
  const from = [...new Set(gifts.map(g => g.from_name).filter(Boolean))];
  // V13.111: the same words sent with several gifts (e.g. three eggs at once) show once.
  const notes = [...new Map(gifts.filter(g => g.note).map(g => [g.note, g])).values()].slice(-3);
  $('#modal-root').innerHTML = `<div class="modal-backdrop rwh-back"><section class="modal cel-gift rws-full" role="dialog" aria-modal="true" aria-label="${hasEgg ? '선생님의 선물' : '선생님의 코인 선물'}"><div class="rws rwb">
    <div class="rwb-dim" aria-hidden="true"></div><canvas class="rw-back"></canvas>
    <div class="rwb-in">
      <div class="rwb-top"><span class="cel-kicker">${from.length ? `${esc(from.map(n => /선생님$/.test(n) ? n : `${n} 선생님`).join(', '))}의 선물` : '선생님의 선물'}</span>
        <h2 class="cel-gift-title">선물이 도착했어요!</h2>
        ${notes.length ? `<div class="cel-notes">${notes.map(g => `<p>“${esc(g.note)}”</p>`).join('')}</div>` : ''}</div>
      <div class="rwb-stage"><div class="rwb-items" aria-hidden="true"></div>
        <button type="button" class="rwb-box" data-gift-open aria-label="선물 상자 열기"><img class="rwb-body" src="/assets/ui/gift-body.webp" alt="" draggable="false"><img class="rwb-lid" src="/assets/ui/gift-lid.webp" alt="" draggable="false"></button></div>
      <div class="rwb-foot"><div class="cel-gift-eggs rwb-got" hidden></div>
        <div class="cel-gift-reward rwb-got" hidden>${coinReward(total)}${gifts.length > 1 ? `<small class="cel-gift-count">선물 ${gifts.length}개</small>` : ''}</div>
        <div class="pet-moment-actions"><button type="button" class="btn primary full" data-gift-go>${icon('sparkle')}상자 열기</button></div></div>
    </div>
    <canvas class="rw-front soft"></canvas><canvas class="rw-front crisp"></canvas><div class="rw-white"></div>
  </div></section></div>`;
  const stage = $('.rwb'), button = $('[data-gift-go]');
  // V13.285 상자 연출(reward-scenes.js giftShow)은 그 순간에만 받는다. 못 받으면 연출 없이 바로 열린다.
  const showing = import('./reward-scenes.js').then(m => stage.isConnected ? m.giftShow(stage) : null).catch(() => null);
  let opened = false;
  const open = async () => {
    if (opened) return;
    opened = true;
    button.disabled = true;
    const show = await Promise.race([showing, new Promise(r => setTimeout(r, 1200, null))]);
    show?.charge();
    let res = null;
    try { res = await api('/gifts/open', {}); }
    catch (err) { show?.calm(); toast(err.message); opened = false; button.disabled = false; return; }
    if (res?.points_balance !== undefined && A.data?.stats) A.data.stats.points_balance = res.points_balance;
    A.data.gifts = [];
    // Already opened on another phone: nothing new to show (the coins were counted once).
    if (Array.isArray(res?.gifts) && !res.gifts.length) { $('#modal-root').innerHTML = ''; toast('선물은 이미 받았어요.'); done?.(); return; }
    // What the server just opened, not this phone's older list.
    if (Number.isFinite(Number(res?.coins))) {
      const reward = $('.cel-gift-reward [data-cel-count]');
      if (reward) reward.dataset.celCount = String(Number(res.coins));
      $('.cel-gift-reward .cel-reward')?.setAttribute('aria-label', `${num(res.coins)} 코인`);
      const count = $('.cel-gift-count');
      if (count && Array.isArray(res.gifts)) { count.textContent = `선물 ${res.gifts.length}개`; count.hidden = res.gifts.length < 2; }
    }
    // V13.111: egg gifts show the pets they became (the pets are in 내 펫 now).
    const openedGifts = Array.isArray(res?.gifts) ? res.gifts : gifts;
    const eggs = openedGifts.filter(petGift), coinsNow = Number(res?.coins ?? total);
    if (res?.stats && A.data) A.data.stats = res.stats;
    if (res?.profile && A.data) A.data.profile = { ...A.data.profile, ...res.profile };
    const say = text => { const t = $('.cel-gift-title'); if (t) t.textContent = text; };
    let title = !eggs.length ? '코인 선물 받았어요!' : openedGifts.some(g => !petGift(g)) ? '선물을 받았어요!' : eggs.some(g => g.kind === 'pet') ? '선생님이 고른 펫이 왔어요!' : '선생님 알을 받았어요!';
    // V13.160 알은 상자에서 바로 보여 주지 않고, 알 상점과 같은 알 깨기 연출로 하나씩 깬다(펫을 다 모아 코인으로 바뀐 알만 카드로).
    const hatch = eggs.filter(g => g.egg?.key && CHARACTERS[g.egg.key]);
    if (eggs.length > hatch.length) {
      const box = $('.cel-gift-eggs');
      box.innerHTML = eggCards(openedGifts.filter(g => !hatch.includes(g)));
      box.hidden = false;
    }
    if (hatch.length) title = hatch.every(g => g.kind === 'pet') ? (hatch.length > 1 ? `선생님이 고른 펫 ${hatch.length}마리가 왔어요!` : '선생님이 고른 펫이 왔어요!') : hatch.length > 1 ? `선생님 알 ${hatch.length}개가 왔어요!` : '선생님 알이 왔어요!';
    $('.cel-gift-reward').hidden = !(coinsNow > 0);
    // 상자에서 나온 것: 알은 등급에 맞는 알 그림(어떤 펫인지는 깨 봐야 안다), 이미 가진 펫은 그 펫(최대 3개).
    $('.rwb-items').innerHTML = giftItems(eggs) || (coinsNow > 0 ? '<span class="rwb-item"><img src="/assets/ui/coin.webp" alt="" draggable="false"></span>' : '');
    let paid = false;
    const reveal = fast => { say(title); if (!paid) { paid = true; playReward(stage, fast ? 0 : 200); } };
    if (show) await show.open({ coins: coinsNow, done: reveal }); else { stage.classList.add('is-open'); reveal(true); }
    if (!button.isConnected) return;
    button.innerHTML = hatch.length ? `${icon('sparkle')}알 깨 보기${hatch.length > 1 ? ` (${hatch.length}개)` : ''}` : '고마워요!';
    button.disabled = false;
    button.onclick = async () => {
      $('#modal-root').innerHTML = '';
      for (const g of hatch) await giftEggShow(g.egg, g.from_name);
      done?.();
    };
    button.focus({ preventScroll: true });
  };
  button.onclick = open;
  $('[data-gift-open]').onclick = open;
  button.focus({ preventScroll: true });
}
