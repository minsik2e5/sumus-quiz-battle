// 폰용 캐릭터 이미지 (스펙 v2: animal/color + hat/face/outfit/hand/fx + vestColor/vestNum, 표정 mood)
// clay.js(three.js)는 필요할 때만 지연 로드한다. 문제 화면에서는 절대 그리지 않는다(setRenderGate).
// 만든 그림은 localStorage 에 캐시(전체 v2 스펙 + 표정 + 크기). 다른 화면은 캐시만 쓰고, 없으면 동그라미로 대신한다.
import { normAvatar, SLOTS_3D, ITEM_SLOTS } from '/clay/catalog.js';
import { plateHtml, titleHtml } from '/clay/plate.js';

// clay.COLORS 와 같은 순서 (서버는 색을 인덱스로 저장)
export const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
export const COLOR_NAMES = ['분홍', '주황', '노랑', '연두', '민트', '하늘', '보라', '갈색', '회색', '크림'];
export const ANIMALS = [
  ['bear', '곰', 7], ['bunny', '토끼', 9], ['cat', '고양이', 8], ['penguin', '펭귄', 5], ['chick', '병아리', 2], ['frog', '개구리', 3],
  ['pig', '돼지', 0], ['panda', '판다', 9], ['fox', '여우', 1], ['hamster', '햄스터', 1], ['koala', '코알라', 8], ['tiger', '호랑이', 1],
].map(([id, name, color]) => ({ id, name, color }));
export const animalName = (id) => ANIMALS.find((a) => a.id === id)?.name || '';
export const colorHex = (c) => (typeof c === 'number' ? PALETTE[c] || PALETTE[0] : (/^#[0-9a-f]{6}$/i.test(String(c)) ? c : PALETTE[0]));
export const norm = (s, unlocked) => normAvatar(s, unlocked);

let clayP = null;
/** clay.js 를 한 번만 불러온다. 실패하면 null. */
export function loadClay() {
  if (!clayP) clayP = import('/clay/clay.js').catch((e) => { console.warn('[play] clay.js 로드 실패', e); clayP = null; return null; });
  return clayP;
}
let gate = () => true;
/** 그림을 새로 그려도 되는지 (문제 화면이면 false) */
export function setRenderGate(fn) { gate = fn; }

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch { /* */ } }

// 그림에 영향을 주는 칸 (이름표·칭호·세리머니는 그림과 상관없음 → 캐시 열쇠에 넣지 않는다)
const SLOT_KEYS = SLOTS_3D;
/** 캐시 열쇠: 그림에 영향을 주는 값 전부 (조끼 색/번호는 조끼를 입었을 때만) */
export function sigOf(spec, size, mood = '') {
  const s = normAvatar(spec);
  const parts = [s.animal, String(s.color).replace('#', ''), ...SLOT_KEYS.map((k) => s[k])];
  if (s.outfit === 'vest') parts.push(s.vestColor.replace('#', ''), s.vestNum);
  return `wr.av3.${parts.join('.')}.${mood || 'idle'}.${size}`;
}
const hasItems = (s) => SLOT_KEYS.some((k) => s[k] && s[k] !== 'none');

// 오래된 캐시를 지우며 저장 (종류별 색인)
function remember(idxKey, max, k, url) {
  let idx = [];
  try { idx = JSON.parse(lsGet(idxKey) || '[]'); } catch { idx = []; }
  idx = idx.filter((x) => x !== k);
  idx.push(k);
  while (idx.length > max) lsDel(idx.shift());
  while (!lsSet(k, url) && idx.length > 1) lsDel(idx.shift());
  lsSet(idxKey, JSON.stringify(idx));
}
// 옛 캐시(v1 툰 · v2 툰) 정리: 한 번만 — v3 = 부드러운 점토 그림
try { if (!lsGet('wr.av3.clean')) { ['wr.av.idx', 'wr.av2.idx'].forEach(ix => { JSON.parse(lsGet(ix) || '[]').forEach(lsDel); lsDel(ix); }); lsDel('wr.av2.clean'); lsSet('wr.av3.clean', '1'); } } catch { /* */ }

// PNG → WebP 로 줄여서 저장 (지원 안 하면 PNG 그대로)
function compact(url) {
  return new Promise((res) => {
    if (!url || !url.startsWith('data:image/png')) { res(url); return; }
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        const w = c.toDataURL('image/webp', 0.86);
        res(w.startsWith('data:image/webp') && w.length < url.length ? w : url);
      } catch { res(url); }
    };
    img.onerror = () => res(url);
    img.src = url;
  });
}

export function cachedAvatar(spec, size, mood = '') {
  if (!spec || !spec.animal) return null;
  return lsGet(sigOf(spec, size, mood));
}

// WebGL 은 한 번에 하나만: 줄 세우기
let chain = Promise.resolve();
const inflight = new Map();
export function renderAvatar(spec, size = 256, { mood = '' } = {}) {
  const k = sigOf(spec, size, mood);
  const hit = lsGet(k);
  if (hit) return Promise.resolve(hit);
  if (inflight.has(k)) return inflight.get(k);
  const p = (chain = chain.then(async () => {
    const again = lsGet(k);
    if (again) return again;
    if (!gate()) return null;
    const clay = await loadClay();
    if (!clay || !clay.avatarImage || !gate()) return null;
    try {
      const s = normAvatar(spec);
      const url = await clay.avatarImage(s, size, mood ? { mood } : {});
      // clay 가 아직 v2 아이템을 모르면(itemThumb 없음) 아이템 달린 그림은 저장하지 않는다
      if (url && (typeof clay.itemThumb === 'function' || !hasItems(s))) remember('wr.av3.idx', 40, k, await compact(url));
      return url || null;
    } catch (e) { console.warn('[play] avatarImage 실패', e); return null; }
  })).finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

// 칸 아이콘 (그림이 없을 때 자리 표시) · 세리머니 아이콘
export const SLOT_IC = {
  hat: 'crown', face: 'mood-smile', outfit: 'shirt', hand: 'backpack', fx: 'wand', eyes: 'eye', mouth: 'mood-happy', pattern: 'palette',
  back: 'backpack', shoes: 'paw', pet: 'paw', plate: 'id', title: 'bookmark', dance: 'confetti',
};
export const DANCE_IC = { none: 'x', v: 'star', bow: 'mood-happy', jump: 'arrow-big-up', spin: 'rotate', hearts: 'heart', groove: 'music', flip: 'refresh' };
const is3D = (slot) => SLOTS_3D.includes(slot);
export { is3D };
/**
 * 그림(썸네일) 없이 HTML 로 보여 주는 칸(이름표·칭호·세리머니)의 미리보기. 3D 칸이면 null.
 * name: 이름표에 쓸 이름
 */
export function flatPreview(slot, id, { name = '이름', size = 'sm', iconFn = null } = {}) {
  if (slot === 'plate') return plateHtml(name || '이름', { plate: id }, { size, titlePos: 'none' });
  if (slot === 'title') return id === 'none' ? null : titleHtml(id, { size });
  if (slot === 'dance') return iconFn ? `<span class="dance-ic d-${id}">${iconFn(DANCE_IC[id] || 'confetti')}</span>` : null;
  return null;
}
export const itemLabel = (slot, id) => (ITEM_SLOTS[slot] || []).find((x) => x.id === id)?.name || id;

/** 아이템 단독 썸네일 (clay.itemThumb). 없으면 null → 이름 타일로 대신 */
const thumbMem = new Map();
export function cachedThumb(slot, id, size) { return thumbMem.get(`${slot}.${id}.${size}`) || lsGet(`wr.th2.${slot}.${id}.${size}`); }
export function itemThumb(slot, id, size = 96) {
  if (!is3D(slot)) return Promise.resolve(null);
  const mk = `${slot}.${id}.${size}`;
  const hit = cachedThumb(slot, id, size);
  if (hit) return Promise.resolve(hit);
  if (inflight.has('th:' + mk)) return inflight.get('th:' + mk);
  const p = (chain = chain.then(async () => {
    if (!gate()) return null;
    const clay = await loadClay();
    if (!clay || typeof clay.itemThumb !== 'function') return null;
    try {
      const url = await clay.itemThumb(slot, id, size);
      if (!url) return null;
      const small = await compact(url);
      thumbMem.set(mk, small);
      remember('wr.th2.idx', 90, `wr.th2.${slot}.${id}.${size}`, small);
      return small;
    } catch (e) { console.warn('[play] itemThumb 실패', slot, id, e); return null; }
  })).finally(() => inflight.delete('th:' + mk));
  inflight.set('th:' + mk, p);
  return p;
}

/** 표정 그림 미리 만들어 두기 (대기실 등 한가할 때) */
export function warmMoods(spec, size = 256, moods = ['idle', 'happy', 'sad', 'wow']) {
  if (!spec || !spec.animal) return;
  // 한꺼번에 그리면 오래된 폰이 잠깐씩 멈춰서, 1.2초 간격으로 하나씩 (화면이 숨겨져 있으면 미룸)
  moods.forEach((m, i) => setTimeout(function go() {
    if (document.hidden) return setTimeout(go, 1500);
    const md = m === 'idle' ? '' : m; if (!cachedAvatar(spec, size, md)) renderAvatar(spec, size, { mood: md });
  }, i * 1200));
}

/** el 안에 캐릭터를 그린다. render=true 면 캐시가 없을 때 만들어서 바꿔 끼운다. */
export function fillAvatar(el, spec, size, { render = false, pop = false, mood = '' } = {}) {
  if (!el || !spec) return;
  const sig = sigOf(spec, size, mood);
  el.dataset.sig = sig;
  const url = cachedAvatar(spec, size, mood) || (mood && cachedAvatar(spec, size)) || (size !== 256 && (cachedAvatar(spec, 256, mood) || cachedAvatar(spec, 256)));
  if (url) setImg(el, url);
  else setBlob(el, spec);
  if (render && !cachedAvatar(spec, size, mood)) {
    el.classList.add('loading');
    renderAvatar(spec, size, { mood }).then((u) => {
      if (el.dataset.sig !== sig) return;
      el.classList.remove('loading');
      if (u) setImg(el, u);
    });
  }
  if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

function setImg(el, url) {
  let img = el.querySelector('img');
  if (!img) { el.textContent = ''; img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; el.appendChild(img); }
  if (img.getAttribute('src') !== url) img.src = url;
}
const PAW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 13.5c-1.1 -2 -1.441 -2.5 -2.7 -2.5c-1.259 0 -1.736 .755 -2.836 2.747c-.942 1.703 -2.846 1.845 -3.321 3.291c-.097 .265 -.145 .677 -.143 .962c0 1.176 .787 2 1.8 2c1.259 0 3 -1 4.5 -1s3.241 1 4.5 1c1.013 0 1.8 -.823 1.8 -2c0 -.285 -.049 -.697 -.146 -.962c-.475 -1.451 -2.512 -1.835 -3.454 -3.538"/><circle cx="6" cy="10" r="1.6"/><circle cx="18" cy="10" r="1.6"/><circle cx="9.5" cy="6" r="1.6"/><circle cx="14.5" cy="6" r="1.6"/></svg>';
/** 그림이 없을 때: 몸 색 동그라미 + 발바닥 */
export function blobHtml(spec) { return `<span class="av-blob" style="--av-c:${colorHex(spec && spec.color)}">${PAW}</span>`; }
function setBlob(el, spec) { el.innerHTML = blobHtml(spec); }
