// 빔 화면 아이콘: shared/icons.js (Tabler) 를 그대로 다시 내보낸다 (빔 전용 아이콘도 이제 shared/icons.js 에 있다)
import { icon, hydrateIcons } from '/shared/icons.js';

export { icon, hydrateIcons };
/** 아이콘 + 글자 (버튼 안) */
export const ic = (name, cls = '') => icon(name, cls);
