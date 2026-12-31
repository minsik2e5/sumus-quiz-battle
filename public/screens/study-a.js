// V13.273 학습 첫 화면 A 펫 카드. 스타일은 public/screens/study-a.css.
import { PET_FORMS } from '../modules/core.js';
import { esc } from '../modules/ui.js';
import { today, petOf, bar, cta, others } from './study-common.js';

/* A — 펫 카드: 홈 펫 카드의 학습판. 등급 테두리 · 그림 창 · 펫 색을 그대로 쓰고, 기술 칸 자리에 오늘 할 양을 넣는다. */
export function render(A, h) {
  const t = today(A, h), p = petOf(A);
  return `<div class="stl stl-v-a"><h1 class="stl-sr">학습</h1><section class="partner-card-v1358 tier-${p.tier.key} stl-a is-${t.kind}" style="--pet:${p.c.color};--pet-light:${p.c.light};--pet-soft:${p.c.soft}" aria-label="오늘 학습">
    <div class="partner-face partner-front"><div class="partner-inner">
      <span class="partner-head"><span class="partner-stage">${PET_FORMS[p.form]}</span><span class="partner-name">${esc(p.name)}</span><span class="partner-lv"><small>Lv.</small><b>${p.level}</b></span></span>
      <span class="partner-art">${p.draw(t.pose)}${t.kind === 'done' ? `<span class="stl-stamp">${t.stamp || '오늘 끝!'}</span>` : ''}</span>
      <div class="stl-what"><small>${esc(t.eyebrow)}</small><strong>${esc(t.title)}</strong>${t.note ? `<p>${esc(t.note)}</p>` : ''}</div>
      ${t.tiles.length ? `<div class="stl-tiles n${t.tiles.length}">${t.tiles.map(([n, v, k]) => `<span class="k-${k}"><b>${v}</b><small>${n}</small></span>`).join('')}</div>` : ''}
      ${bar(t, t.title)}
      ${cta(t)}
    </div></div>
  </section>${others(A, h, t)}</div>`;
}
