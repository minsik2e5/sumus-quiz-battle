// V13.273 학습 첫 화면 B 오늘의 길. 스타일은 public/screens/study-b.css.
import { PET_FORMS } from '../modules/core.js';
import { esc } from '../modules/ui.js';
import { artOr } from '../modules/emblems.js';
import { today, petOf, cta, others } from './study-common.js';

/* B — 오늘의 길: 펫이 깃발까지 걸어간다. 푼 만큼 발자국이 차고 펫이 앞으로 간다. 큰 버튼은 늘 엄지 자리(메뉴 바로 위)에 있다. */
const ROAD = [[34, 150], [62, 141], [92, 137], [122, 139], [152, 146], [182, 152], [212, 151], [240, 143], [264, 130], [282, 115]];
export function render(A, h) {
  const t = today(A, h), p = petOf(A), k = t.goal ? t.done / t.goal : 0, at = Math.round(k * (ROAD.length - 1));
  const sum = t.tiles.reduce((n, [, v]) => n + (Number(v) || 0), 0), mixed = t.tiles.some(([, , x]) => x === 'wrong');
  return `<div class="stl stl-v-b"><h1 class="stl-sr">학습</h1><section class="stl-b is-${t.kind}" aria-label="오늘 학습">
    <div class="stl-scene">
      <svg class="stl-land" viewBox="0 0 350 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="l1" d="M0 96Q60 58 130 88T262 74T350 92V190H0Z"/><path class="l2" d="M0 128Q80 98 170 124T350 104V190H0Z"/><path class="road" d="M14 160Q90 124 150 146T246 142T292 108"/>
        ${ROAD.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4.2" class="${t.goal && i <= at && k > 0 ? 'on' : ''}"/>`).join('')}</svg>
      <div class="stl-say"><small>${esc(t.eyebrow)}</small><strong>${esc(t.title)}</strong></div>
      <span class="stl-flag">${artOr('study-daily', '', 'stl-flag-art')}</span>
      <span class="stl-pet" style="--k:${k.toFixed(3)}">${p.draw(t.pose)}</span>
      <span class="stl-who"><i>${PET_FORMS[p.form]}</i><b>${esc(p.name)}</b> Lv.${p.level}</span>
      ${t.goal ? `<span class="stl-count"><b>${t.done}</b>/${t.goal}</span>` : ''}
    </div>
    ${t.tiles.length ? `<div class="stl-mix ${mixed ? 'by-size' : ''}">${t.tiles.map(([n, v, x]) => `<span class="k-${x}" style="flex-grow:${mixed && sum ? Math.max(4, Number(v) || 0) : 1}"><b>${v}</b><small>${n}</small></span>`).join('')}</div>` : t.note ? `<p class="stl-note">${esc(t.note)}</p>` : ''}
  </section>${others(A, h, t)}<div class="stl-dock">${cta(t)}</div></div>`;
}
