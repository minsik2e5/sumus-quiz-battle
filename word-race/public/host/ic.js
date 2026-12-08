// 빔 화면 아이콘: shared/icons.js (Tabler) 를 그대로 다시 내보낸다 (빔 전용 아이콘도 이제 shared/icons.js 에 있다)
import { icon as baseIcon, hydrateIcons } from '/shared/icons.js';

// 빔에서만 쓰는 아이콘 (Tabler 와 같은 굵기·모양 규칙, 우리가 그린 것)
const EXTRA = {
  // 카트 레이스: 옆에서 본 작은 카트 (뒤 날개 + 운전석 + 바퀴 2개)
  kart: '<path d="M3 15.5v-2.2l3.2 -1l1.6 -3.3h3.4l1.4 3.3h5.4l2.5 1.4v1.8" /><path d="M8 9v-2.2h-2.5" /><circle cx="6.5" cy="16.5" r="2.2" /><circle cx="17.5" cy="16.5" r="2.2" /><path d="M8.7 16.5h6.6" />',
};
export function icon(name, cls = '', sw = 2) {
  const p = EXTRA[name];
  if (!p) return baseIcon(name, cls, sw);
  return '<svg class="ic ' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
}
export { hydrateIcons };
/** 아이콘 + 글자 (버튼 안) */
export const ic = (name, cls = '') => icon(name, cls);
