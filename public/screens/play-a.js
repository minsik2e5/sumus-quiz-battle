// V13.272 놀이터 A "표지 진열대": 첫 화면에서 모든 게임이 표지로 보이고, 누르면 그 게임 카드 한 장(지금 카드 그대로). 이 안을 고른 학생만 불러온다.
import { playgroundHtml as original, todayLeft, pgHeading, pgWallet, pgBack } from '../modules/playground-menu.js';
import { sum, img, plays, games, duels, leftText } from './play-common.js';

const poster = (g, cls = '') => `<button type="button" class="pga-cover ${cls} ${g.pill?.[1] || ''}" data-pg="${g.pg || `g-${g.key}`}"${g.to ? ` data-pg-to="${g.to}"` : ''} aria-label="${g.name}${g.pill ? ` · ${g.pill[0]}` : ''}">${img(g.key)}${g.pill ? `<em>${g.pill[0]}</em>` : ''}<b>${g.name}</b></button>`;
const shelf = (title, n, body) => `<section class="pga-shelf"><header><h2>${title}</h2>${n == null ? '' : `<span>${leftText(n)}</span>`}</header><div class="pga-grid">${body}</div></section>`;
function hubA(A, o) {
  const r = A.data.rewards || {}, n = tab => sum(todayLeft(r, o.yabawi, tab)), gs = games(A);
  return `<div class="pga-top">${pgHeading('놀이터')}<span>${leftText(n('all'))}</span></div>${pgWallet(o.balance)}
  ${shelf('미니게임', n('arcade'), gs.map((g, i) => poster(g, i ? '' : 'wide')).join(''))}
  ${shelf('코인 승부', n('tajja'), duels(A, o).map(g => poster(g)).join(''))}
  ${shelf('상점 · 기록', null, [{ key: 'lucky', pg: 'shop', name: '코인 뽑기', pill: plays(r.lucky?.left ?? 5) }, { key: 'egg', pg: 'shop', name: '알 상점', to: 'egg-stand' }, { key: 'records', pg: 'records', name: '최고 기록 · 도감' }].map((g, i) => poster(g, i === 2 ? 'wide' : '')).join(''))}
  ${r.market_open ? shelf('증권거래소', null, '<button type="button" class="pga-market" data-pg="market">📈 지금 열렸어요</button>') : ''}`;
}
function gameA(A, key, o) {
  const gs = games(A);
  return `${pgBack('')}<section class="ag-group pg-games">${o.game(key)}</section><section class="pga-shelf"><header><h2>다른 게임</h2></header><div class="pga-row">${gs.filter(g => g.key !== key).map(g => poster(g)).join('')}</div></section>`;
}

export function playgroundHtml(A, state, o) {
  const view = String(state.view || 'hub');
  if (view.startsWith('g-') && o.game(view.slice(2))) return gameA(A, view.slice(2), o);
  if (['shop', 'records', 'market', 'rps', 'yabawi'].includes(view)) return original(A, state, { ...o, duelBack: ['hub', '놀이터'] });
  return hubA(A, o) + o.party();   // 원래 화면에서 보던 미니게임 · 코인 승부 목록도 여기 다 있다
}
