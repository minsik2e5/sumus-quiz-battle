// 폰용 캐릭터 이미지: clay.avatarImage 를 (입장 화면에서만) 지연 로드해 PNG 로 만들고 localStorage 에 캐시.
// 다른 화면은 캐시된 이미지만 쓰고, 없으면 이모지 동그라미로 대신한다 (three.js 를 다시 부르지 않음).

const EMOJI = {
  bear: '🐻', cat: '🐱', dog: '🐶', puppy: '🐶', rabbit: '🐰', bunny: '🐰', fox: '🦊', panda: '🐼', pig: '🐷',
  frog: '🐸', chick: '🐥', chicken: '🐔', duck: '🦆', penguin: '🐧', tiger: '🐯', lion: '🦁', koala: '🐨',
  monkey: '🐵', mouse: '🐭', hamster: '🐹', cow: '🐮', owl: '🦉', unicorn: '🦄', sheep: '🐑', raccoon: '🦝',
  seal: '🦭', dino: '🦖', dinosaur: '🦖', whale: '🐳', otter: '🦦', hedgehog: '🦔', deer: '🦌', elephant: '🐘',
  giraffe: '🦒', bird: '🐦', octopus: '🐙', turtle: '🐢', horse: '🐴', wolf: '🐺', squirrel: '🐿️', sloth: '🦥',
  alpaca: '🦙', llama: '🦙', shiba: '🐕', ghost: '👻', bee: '🐝', dragon: '🐲', capybara: '🦫', beaver: '🦫', hippo: '🦛',
};
export const emojiFor = (id) => EMOJI[id] || '🐾';
// clay.COLORS 와 같은 순서 (서버는 색을 인덱스로 저장) — 이모지 대체 그림 배경용
const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
export const colorHex = (c) => (typeof c === 'number' ? PALETTE[c] || PALETTE[0] : (/^#[0-9a-f]{6}$/i.test(String(c)) ? c : PALETTE[0]));

let clayP = null;
/** clay.js 를 한 번만 불러온다 (입장 화면 전용). 실패하면 null. */
export function loadClay() {
  if (!clayP) clayP = import('/shared/clay.js').catch((e) => { console.warn('[play] clay.js 로드 실패', e); clayP = null; return null; });
  return clayP;
}

const key = (s, size) => `wr.av.${s.animal}.${String(s.color).replace('#', '')}.${s.acc || 'none'}.${size}`;
const IDX = 'wr.av.idx';
const MAX_KEEP = 36;

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch { /* */ } }

export function cachedAvatar(spec, size) {
  if (!spec || !spec.animal) return null;
  return lsGet(key(spec, size));
}

function remember(k, url) {
  let idx = [];
  try { idx = JSON.parse(lsGet(IDX) || '[]'); } catch { idx = []; }
  idx = idx.filter((x) => x !== k);
  idx.push(k);
  while (idx.length > MAX_KEEP) lsDel(idx.shift());
  // 용량이 꽉 차면 오래된 것부터 지우며 재시도
  while (!lsSet(k, url) && idx.length > 1) lsDel(idx.shift());
  lsSet(IDX, JSON.stringify(idx));
}

// WebGL 컨텍스트를 한 번에 하나만 쓰도록 줄 세우기
let chain = Promise.resolve();
const inflight = new Map();
export function renderAvatar(spec, size = 256) {
  const k = key(spec, size);
  const hit = lsGet(k);
  if (hit) return Promise.resolve(hit);
  if (inflight.has(k)) return inflight.get(k);
  const p = (chain = chain.then(async () => {
    const again = lsGet(k);
    if (again) return again;
    const clay = await loadClay();
    if (!clay || !clay.avatarImage) return null;
    try {
      const url = await clay.avatarImage({ animal: spec.animal, color: spec.color, acc: spec.acc || 'none' }, size);
      if (url) remember(k, url);
      return url || null;
    } catch (e) { console.warn('[play] avatarImage 실패', e); return null; }
  })).finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

/** el 안에 캐릭터를 그린다. render=true 면(입장 화면) 캐시가 없을 때 만들어서 바꿔 끼운다. */
export function fillAvatar(el, spec, size, { render = false, pop = false } = {}) {
  if (!el || !spec) return;
  const sig = key(spec, size);
  el.dataset.sig = sig;
  const url = cachedAvatar(spec, size) || (size !== 256 && cachedAvatar(spec, 256));
  if (url) setImg(el, url);
  else {
    setEmoji(el, spec);
    if (render) {
      el.classList.add('loading');
      renderAvatar(spec, size).then((u) => {
        if (el.dataset.sig !== sig) return;
        el.classList.remove('loading');
        if (u) setImg(el, u);
      });
    }
  }
  if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

function setImg(el, url) {
  let img = el.querySelector('img');
  if (!img) { el.textContent = ''; img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; el.appendChild(img); }
  if (img.src !== url) img.src = url;
}
function setEmoji(el, spec) {
  el.textContent = '';
  const d = document.createElement('div');
  d.className = 'av-emoji';
  d.style.setProperty('--av-c', colorHex(spec.color));
  d.textContent = emojiFor(spec.animal);
  el.appendChild(d);
}
