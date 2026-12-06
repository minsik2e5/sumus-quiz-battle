// 빔 화면 공용 도우미 (DOM, 애니메이션, 한국어 조사 등)

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** html`...` 같은 간단 템플릿 → Element (첫 요소) */
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function debounce(fn, ms) {
  let t = 0;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.flush = (...a) => { clearTimeout(t); fn(...a); };
  return d;
}

/** 받침 있으면 a, 없으면 b (영문/숫자는 b) */
export function josa(name, a, b) {
  const s = String(name || '');
  const c = s.charCodeAt(s.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return s + (((c - 0xac00) % 28) ? a : b);
  return s + b;
}

export const ANIMAL_EMOJI = {
  bear: '🐻', cat: '🐱', rabbit: '🐰', bunny: '🐰', dog: '🐶', puppy: '🐶', fox: '🦊', panda: '🐼', pig: '🐷',
  frog: '🐸', chick: '🐥', bird: '🐦', penguin: '🐧', tiger: '🐯', koala: '🐨', monkey: '🐵', mouse: '🐭',
  hamster: '🐹', lion: '🦁', unicorn: '🦄', duck: '🦆', cow: '🐮', owl: '🦉', sheep: '🐑', lamb: '🐑',
  raccoon: '🦝', otter: '🦦', seal: '🦭', whale: '🐳', dino: '🦖', dinosaur: '🦖', dragon: '🐲', hedgehog: '🦔',
  squirrel: '🐿️', deer: '🦌', elephant: '🐘', giraffe: '🦒', horse: '🐴', octopus: '🐙', turtle: '🐢', wolf: '🐺',
  sloth: '🦥', alpaca: '🦙', llama: '🦙', capybara: '🦫', beaver: '🦫', shiba: '🐕', quokka: '🐹', axolotl: '🦎',
};

/* ---------- 아바타 그림 (shared/clay.js avatarImage, v2 스펙 그대로 넘김) ----------
   avatarHtml 은 바로 그릴 수 있게 글자를 돌려주고, 그림이 준비되면 같은 키의 .ava 를 모두 <img> 로 바꾼다. */
const AV_URL = new Map();       // key → dataURL
const AV_WAIT = new Set();      // 그리는 중인 key
let clayP = null;
const AV_SIZE = 192;            // 한 크기로만 그려서 캐시를 아낀다 (CSS 로 줄임)
function avKey(a, opts) { return JSON.stringify([a || {}, opts.teamColor || '', opts.mood || '']); }
function avRequest(key, a, opts) {
  if (AV_WAIT.has(key)) return;
  AV_WAIT.add(key);
  clayP ??= import('/shared/clay.js').catch(e => { console.warn('clay.js', e); return null; });
  clayP.then(m => m?.avatarImage?.(a || {}, AV_SIZE, { mood: opts.mood || undefined, teamColor: opts.teamColor || undefined }))
    .then(url => {
      if (!url) return;
      AV_URL.set(key, url);
      for (const n of document.querySelectorAll('.ava[data-avk]')) {
        if (n.dataset.avk !== key || n.classList.contains('img')) continue;
        n.classList.add('img'); n.innerHTML = `<img src="${url}" alt="" draggable="false">`;
      }
    })
    .catch(e => console.warn('avatarImage', e))
    .finally(() => AV_WAIT.delete(key));
}
/** 아바타 (클레이 그림). opts: { teamColor, mood } */
export function avatarHtml(p, size = 48, opts = {}) {
  const a = p?.avatar || {};
  const key = avKey(a, opts);
  const url = AV_URL.get(key);
  if (!url) avRequest(key, a, opts);
  const col = /^#[0-9a-f]{3,8}$/i.test(a.color || '') ? a.color : '#ffe3ec';
  const inner = url ? `<img src="${url}" alt="" draggable="false">` : (ANIMAL_EMOJI[a.animal] || '');
  return `<span class="ava ${url ? 'img' : ''}" data-avk="${esc(key)}" style="--ava:${col};width:${size}px;height:${size}px;font-size:${Math.round(size * 0.55)}px">${inner}</span>`;
}

/** 숫자 카운트업 (textContent 만 바꿈) */
export function countUp(node, from, to, ms = 900, fmt = v => Math.round(v).toLocaleString('ko-KR')) {
  const t0 = performance.now();
  const ease = x => 1 - Math.pow(1 - x, 3);
  return new Promise(res => {
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      node.textContent = fmt(from + (to - from) * ease(k));
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}

/** FLIP: 먼저 first 위치를 재고 → mutate() → 새 위치로 미끄러지게 */
export function flip(nodes, mutate, { duration = 900, easing = 'cubic-bezier(.2,.9,.25,1.15)', stagger = 40 } = {}) {
  const first = new Map(nodes.map(n => [n, n.getBoundingClientRect()]));
  mutate();
  const anims = [];
  nodes.forEach((n, i) => {
    const a = first.get(n), b = n.getBoundingClientRect();
    const scale = n.closest('#frame') ? (window.__frameScale || 1) : 1;
    const dx = (a.left - b.left) / scale, dy = (a.top - b.top) / scale;
    if (!dx && !dy) return;
    anims.push(n.animate([
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: 'translate(0,0)' },
    ], { duration, easing, delay: i * stagger, fill: 'backwards' }).finished.catch(() => {}));
  });
  return Promise.all(anims);
}

/** 긴 글자가 넘치면 글자 크기를 줄인다 (문제마다 1번만) */
export function fitText(node, maxPx, minPx = 36, { lines = 1 } = {}) {
  let size = maxPx;
  node.style.fontSize = size + 'px';
  const box = node.parentElement;
  const maxW = box.clientWidth;
  const maxH = lines > 1 ? box.clientHeight : Infinity;
  let guard = 40;
  while (guard-- > 0 && size > minPx && (node.scrollWidth > maxW + 1 || node.scrollHeight > maxH + 1)) {
    size = Math.max(minPx, Math.round(size * 0.92));
    node.style.fontSize = size + 'px';
  }
  return size;
}

export const POS_NAME = { '동': '동사', '명': '명사', '형': '형용사', '부': '부사', '전': '전치사', '접': '접속사', '대': '대명사', '감': '감탄사' };

export function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

export function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }
export function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
export function ssGet(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }
export function ssSet(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} }
