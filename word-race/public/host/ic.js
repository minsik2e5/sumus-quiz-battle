// 빔 화면 아이콘: shared/icons.js (Tabler) 를 그대로 다시 내보낸다 (빔 전용 아이콘도 이제 shared/icons.js 에 있다)
import { icon as baseIcon, hydrateIcons } from '/shared/icons.js';

// 빔에서만 쓰는 아이콘 (Tabler 와 같은 굵기·모양 규칙, 우리가 그린 것)
const EXTRA = {
  // 채운 ▶ (시작 단추)
  play: '<path d="M7.5 4.6l12.2 7.4l-12.2 7.4z" fill="currentColor" stroke-width="1.6" />',
  // 카트 레이스: 옆에서 본 작은 카트 (뒤 날개 + 운전석 + 바퀴 2개)
  // 협동 보스전: 뿔 달린 작은 먹구름 (까먹구름)
  boss: '<path d="M7 18.5a4 4 0 0 1 -.6 -7.95a5.6 5.6 0 0 1 11.1 .4a3.8 3.8 0 0 1 .5 7.55z" /><path d="M8.6 6.6l-1.4 -3.1l3 1.6" /><path d="M15.4 6.6l1.4 -3.1l-3 1.6" /><path d="M10 13.2v.01" /><path d="M14 13.2v.01" /><path d="M10.6 15.8q1.4 .9 2.8 0" />',
  tile: '<path d="M12 3.2l4.2 2.4v4.8l-4.2 2.4l-4.2 -2.4v-4.8z" /><path d="M7.8 12.2l4.2 2.4l4.2 -2.4" /><path d="M7.8 15.6l4.2 2.4l4.2 -2.4" /><path d="M7.8 12.2v3.4" /><path d="M16.2 12.2v3.4" />',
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
