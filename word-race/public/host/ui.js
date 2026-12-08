// 토스트 / 모달 / 배너
import { $, el, esc } from './util.js';

export function toast(html, { cls = '', ms = 2600, max = 5 } = {}) {
  const box = $('#toasts');
  const t = el(`<div class="toast ${cls}">${html}</div>`);
  box.prepend(t);
  while (box.children.length > max) box.lastElementChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 420); }, ms);
  return t;
}

export function feed(html, { color = '', ms = 4200 } = {}) {
  const box = $('#itemFeed');
  const t = el(`<div class="feed" style="${color ? `--tc:${color}` : ''}">${html}</div>`);
  box.append(t);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 420); }, ms);
}

/** 큰 배너 (새로운 1등!, 상식 퀴즈! 등). 한 번에 하나씩: 앞 배너가 끝나면 다음 배너 (겹치지 않게).
 *  너무 오래 기다린 배너(4초+)는 건너뛴다. 새 문제가 오면 clearBanners() 로 줄을 비운다 */
const bq = [];
let bCur = null, bTimer = 0;
const BANNER_STALE = 4000;
export function banner(html, { cls = '', ms = 2200 } = {}) {
  const t = el(`<div class="banner ${cls}">${html}</div>`);
  bq.push({ t, ms, at: performance.now() });
  if (!bCur) nextBanner();
  return t;
}
function nextBanner() {
  clearTimeout(bTimer); bCur = null;
  let it;
  while ((it = bq.shift()) && performance.now() - it.at > BANNER_STALE) { /* 늦은 배너는 버림 */ }
  if (!it) return;
  bCur = it;
  $('#frame').append(it.t);
  bTimer = setTimeout(() => {
    it.t.classList.add('out');
    setTimeout(() => it.t.remove(), 450);
    // 다음 배너는 앞 배너가 사라지기 시작하고 조금 뒤에
    bTimer = setTimeout(nextBanner, 260);
  }, it.ms);
}
export function clearBanners() {
  bq.length = 0; clearTimeout(bTimer);
  if (bCur) { const t = bCur.t; t.classList.add('out'); setTimeout(() => t.remove(), 450); }
  bCur = null;
}

let modalResolve = null;
export function modal({ title, body = '', buttons = [{ label: '확인', value: true, cls: 'primary' }] }) {
  const m = $('#modal');
  if (modalResolve) modalResolve(null);
  m.hidden = false;
  m.innerHTML = `<div class="modal"><h2>${title}</h2>${body ? `<p>${body}</p>` : ''}
    <div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-mi="${i}" ${b.style ? `style="${b.style}"` : ''}>${b.label}</button>`).join('')}</div></div>`;
  return new Promise(res => {
    modalResolve = res;
    m.onclick = e => {
      const b = e.target.closest('[data-mi]');
      if (b) closeModal(buttons[+b.dataset.mi].value);
      else if (e.target === m) closeModal(null);
    };
  });
}
export function closeModal(v = null) {
  const m = $('#modal');
  m.hidden = true; m.innerHTML = '';
  const r = modalResolve; modalResolve = null;
  r?.(v);
}
export const modalOpen = () => !$('#modal').hidden;

export function nameTag(p, teamColors) {
  const c = p && p.team != null && teamColors ? teamColors[p.team] : '';
  return `<span class="nm" ${c ? `style="--tc:${c}"` : ''}>${c ? '<i class="tdot"></i>' : ''}${esc(p?.name || '?')}</span>`;
}
