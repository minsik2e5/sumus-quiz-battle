// V13.272 놀이터 B "표지 간판": 지금 큰 카드 4장 그대로, 위에 게임 표지를 비스듬히. 안쪽 목록은 표지 + 한 줄. 이 안을 고른 학생만 불러온다.
import { esc, num, icon } from '../modules/ui.js';
import { arcadeWords, wordsLabel } from '../modules/arcade-games.js';
import { playgroundHtml as original, todayLeft, pgHeading, pgWallet, pgBack } from '../modules/playground-menu.js';
import { sum, img, games, duels, leftText } from './play-common.js';

const sign = (view, title, line, left, keys) => `<button type="button" class="pgb-card pgb-${view}" data-pg="${view}"><span class="pgb-sign n${keys.length}">${keys.map(k => `<i>${img(k)}</i>`).join('')}</span><span class="pgb-foot"><span><h2>${title}</h2><small>${line}</small></span>${left == null ? '' : `<em>${leftText(left)}</em>`}<span class="study-hub-arrow">${icon('arrow')}</span></span></button>`;
function hubB(A, o) {
  const r = A.data.rewards || {}, n = tab => sum(todayLeft(r, o.yabawi, tab));
  return `<div class="pgb-top">${pgHeading('놀이터')}<span>${leftText(n('all'))}</span></div>${pgWallet(o.balance)}<div class="pgb-hub">
    ${sign('arcade', '미니게임', '게임 9가지', n('arcade'), ['wall', 'reel', 'claw'])}
    ${sign('tajja', '코인 승부', o.yabawi ? '가위바위보 · 야바위' : '가위바위보', n('tajja'), o.yabawi ? ['rps', 'yabawi'] : ['rps'])}
    ${sign('shop', '상점', '코인 뽑기 · 알 상점', n('shop'), ['lucky', 'egg'])}
    ${sign('records', '기록', '최고 기록 · 도감', null, ['records'])}
    ${r.market_open ? '<button type="button" class="pgb-market" data-pg="market">📈 증권거래소 · 지금 열렸어요</button>' : ''}</div>`;
}
const row = g => `<article class="pgb-row ${g.pill[1]}"><span class="pgb-pic" aria-hidden="true">${img(g.key)}</span><div><h2>${g.name}</h2><p>${[/판$/.test(g.pill[0]) ? `<b>오늘 ${g.pill[0]}</b>` : `<b>${g.pill[0]}</b>`, ...g.stat.map(([k, v]) => `${k} ${v}`)].map(x => `<span>${x}</span>`).join('')}</p>${g.todo ? `<small>${g.todo}</small>` : ''}</div><button type="button" class="yl-cta" ${g.pg ? `data-pg="${g.pg}"` : `data-action="${g.act}"`} ${g.off ? 'disabled' : ''} aria-label="${g.name} 시작">${g.go || '시작'}</button></article>`;
function listB(A, o, view) {
  const r = A.data.rewards || {}, n = sum(todayLeft(r, o.yabawi, view)), w = arcadeWords(A), mini = view === 'arcade';
  return `${pgBack(n ? `오늘 ${num(n)}판` : '오늘 다 했어요')}<div class="page-heading grammar-heading pg-heading"><h1>${mini ? '미니게임' : '코인 승부'}</h1></div>
  ${mini ? `<div class="pgb-words"><span>게임 단어</span><b>${w.picked.length ? `${esc(wordsLabel(A, w.picked))} · ${num(w.n)}단어` : '아직 안 골랐어요'}</b><button type="button" class="btn small" data-action="arcade-words">바꾸기</button></div>` : ''}
  <section class="pgb-list">${(mini ? games(A) : duels(A, o)).map(row).join('')}</section>`;
}

export function playgroundHtml(A, state, o) {
  const view = state.view;
  if (view === 'arcade') return listB(A, o, 'arcade') + o.party();
  if (view === 'tajja') return listB(A, o, 'tajja');
  if (['shop', 'records', 'market', 'rps', 'yabawi'].includes(view)) return original(A, state, o);
  return hubB(A, o) + o.party();
}
