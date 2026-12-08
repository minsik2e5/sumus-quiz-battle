// 골든벨 모드 공용 그림·글자 (빔 화면). 그림은 직접 그린 SVG (원본).
import { esc } from './util.js';

export const HEART_SVG = '<svg class="hp-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4s-7.6-4.6-9.2-9.4C1.6 7.4 3.7 4.2 7.1 4.2c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.4 0 5.5 3.2 4.3 6.8-1.6 4.8-9.2 9.4-9.2 9.4z" fill="currentColor"/></svg>';

// 금종: 둥근 몸통 + 아래 테두리 + 추 + 꼭지, 진한 외곽선(스티커 느낌)
export function bellSvg(cls = '') {
  return `<svg class="bell-svg ${cls}" viewBox="0 0 120 124" aria-hidden="true">
    <defs><linearGradient id="bellG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset=".55" stop-color="#FFC23C"/><stop offset="1" stop-color="#F2A516"/></linearGradient></defs>
    <g class="bell-body">
      <circle cx="60" cy="15" r="8" fill="#FFC23C" stroke="#3A3046" stroke-width="5"/>
      <path d="M60 21C37 21 30 42 30 61c0 14-4 22-15 30h90c-11-8-15-16-15-30 0-19-7-40-30-40z" fill="url(#bellG)" stroke="#3A3046" stroke-width="5" stroke-linejoin="round"/>
      <path d="M45 37c-5 8-6 18-5 29" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"/>
      <rect x="11" y="87" width="98" height="13" rx="6.5" fill="#F2A516" stroke="#3A3046" stroke-width="5"/>
    </g>
    <circle class="bell-clap" cx="60" cy="109" r="9" fill="#E5A00F" stroke="#3A3046" stroke-width="5"/>
  </svg>`;
}

// 문제 수준(level 0~4) → 단계: 0 객관식, 1 문법, 2 뜻 쓰기, 3 철자
export const STAGE_NAMES = ['객관식', '문법', '뜻 쓰기', '철자'];
export const stageOf = level => (level == null ? 0 : level <= 1 ? 0 : level === 2 ? 1 : level === 3 ? 2 : 3);
/** 이번 게임에 나오는 단계들 (설정 + 이미 본 문제 수준) */
export function stagesOf(config, levels) {
  const on = new Set();
  const kinds = config?.kinds || [];
  if ((config?.count | 0) > 0 || (config?.words || []).length) {
    if (kinds.some(k => k === 'mc_en_ko' || k === 'mc_ko_en')) on.add(0);
    if (kinds.includes('type_ko')) on.add(2);
    if (kinds.includes('type_en')) on.add(3);
  }
  const g = config?.grammar || [];
  if (g.length && ((config?.grammarCount | 0) > 0 || (config?.passageCount | 0) > 0)) {
    if (g.some(it => it.type !== 'type')) on.add(1);
    if (g.some(it => it.type === 'type')) on.add(3);
  }
  for (const l of levels || []) on.add(stageOf(l));
  return [0, 1, 2, 3].filter(s => on.has(s));
}

/** 이름 여러 개: 4명까지 · 로 잇고 나머지는 '외 N명' */
export function namesHtml(list, max = 4) {
  const ns = list.filter(Boolean).map(p => esc(p.name || ''));
  return ns.slice(0, max).join(' · ') + (ns.length > max ? ` <small class="more">외 ${ns.length - max}명</small>` : '');
}
