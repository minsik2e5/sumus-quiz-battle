// 이름표(plate) + 칭호(title) — 3D 없이 HTML/CSS 로만 그린다. 스타일: /shared/plate.css
//   plateHtml('홍길동', avatarSpec, { size: 'sm'|'md'|'lg', rank, titlePos: 'top'|'side'|'none' })
//   → <span class="np np-md np-p-wood np-t-top"> [칭호 리본] <span class="np-plate"><span class="np-name">홍길동</span></span></span>
// 크기는 모두 em 이라 부모가 .np { --np-fs: 24px } 로 바꿀 수 있다. 칭호 리본은 'top' 이면 이름표 위에 겹쳐
// 띄우므로(absolute) 칭호가 있든 없든 자리 크기가 같다. 'side' 는 이름 오른쪽에 붙는다(줄 목록용).
import { ITEM_SLOTS } from './catalog.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLATES = new Set(ITEM_SLOTS.plate.map((i) => i.id));
const TITLES = new Map(ITEM_SLOTS.title.map((i) => [i.id, i.name]));

export const plateId = (spec) => (spec && PLATES.has(spec.plate) ? spec.plate : 'none');
export const titleId = (spec) => (spec && spec.title && spec.title !== 'none' && TITLES.has(spec.title) ? spec.title : '');
export const titleText = (id) => (id && id !== 'none' ? TITLES.get(id) || '' : '');

/** 칭호 리본만 (꾸미기 타일·잠금 해제 카드용). id 가 없으면 '' */
export function titleHtml(id, { size = 'md', cls = '' } = {}) {
  const t = titleText(id);
  if (!t) return '';
  return `<span class="np-rib np-rib-solo np-${size} r-${esc(id)} ${cls}">${esc(t)}</span>`;
}

/** 학생 이름표 HTML. spec 은 캐릭터 스펙(plate/title 만 본다). */
export function plateHtml(name, spec, { size = 'md', rank = null, titlePos = null, cls = '' } = {}) {
  const p = plateId(spec);
  const t = titleId(spec);
  const pos = titlePos || (size === 'sm' ? 'side' : 'top');
  const rib = t && pos !== 'none' ? `<span class="np-rib r-${t}">${esc(TITLES.get(t))}</span>` : '';
  const rk = rank != null && rank !== '' ? `<span class="np-rk${rank >= 1 && rank <= 3 ? ' m' + rank : ''}">${esc(rank)}</span>` : '';
  return `<span class="np np-${size} np-p-${p}${rib ? ' np-has-t np-t-' + pos : ''}${cls ? ' ' + cls : ''}">`
    + (pos === 'top' ? rib : '')
    + `<span class="np-plate">${rk}<span class="np-name">${esc(name ?? '')}</span></span>`
    + (pos === 'side' ? rib : '')
    + '</span>';
}
