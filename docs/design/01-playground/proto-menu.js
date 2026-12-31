// 놀이터 시안 A/B(앱 코드 아님). preview.mjs가 로컬 브라우저에서만 /modules/playground-menu.js 대신 넣는다. 원래 파일은 ?orig로 그대로 쓴다.
export * from '/modules/playground-menu.js?orig';
import { playgroundHtml as before, todayLeft } from '/modules/playground-menu.js?orig';
import { esc, num, icon } from '/modules/ui.js';
import { arcadeWords, wordsLabel } from '/modules/arcade-games.js';
import { matchTime } from '/modules/match-rules.js';
import { rodOf } from '/modules/reel-rules.js';
import { sudokuTime } from '/modules/sudoku-rules.js';
import { coin } from '/modules/emblems.js';

const V = window.__PROTO || 'a';
const sum = rows => rows.reduce((n, [, x]) => n + x, 0);
const img = key => `<img src="/proto/covers/${key}.webp" alt="" width="480" height="360" loading="lazy" decoding="async" draggable="false">`;
const plays = left => left > 0 ? [`${num(left)}판`, ''] : ['오늘 끝', 'done'];

// 게임마다: 이름, 표지 알약(오늘 남은 판 · 없으면 가진 것), 짧은 기록 줄, 오늘 할 것, 버튼
function games(A) {
  const r = A.data.rewards || {}, m = r.match || {}, w = r.wall || {}, s = r.sudoku || {}, a = r.arena || {}, h = r.hunt || {}, c = r.claw || {}, t = r.timing || {}, k = r.runner || {}, f = r.reel || {};
  const ok = arcadeWords(A).ok, balls = Number(h.basic || 0) + Number(h.good || 0) + Number(h.gold || 0), d = s.daily || {};
  const pets = (A.data.stats?.pets || []).some(x => Number(x.form) >= 1), open = c.open ?? true;
  return [
    { key: 'reel', name: '낚시터', pill: [`미끼 ${num(f.bait || 0)}`, ''], stat: [['낚싯대', `${rodOf(f.rod).level}단계`], ['진주', num(f.pearls || 0)]], act: 'reel-open' },
    { key: 'match', name: '짝 맞추기', pill: plays(m.left ?? 5), stat: [['내 최고', m.best ? matchTime(m.best) : '—']], act: 'arcade-match', off: !ok },
    { key: 'wall', name: '벽 통과', pill: plays(w.left ?? 5), stat: [['최고 점수', w.best ? num(w.best) : '—']], act: 'wall-open', off: !ok },
    { key: 'sudoku', name: '스도쿠', pill: plays(s.left ?? 3), stat: [['푼 판', num(s.games || 0)]], todo: d.done ? `오늘의 스도쿠 완료 ${sudokuTime(d.done.ms)}` : d.live ? '오늘의 스도쿠 푸는 중' : '오늘의 스도쿠 아직!', act: 'sudoku-open', go: d.live || s.free ? '이어서' : '' },
    { key: 'arena', name: '펫 아레나', pill: plays(a.left ?? 5), stat: [['승리', num(a.wins || 0)], ['입장권', num(a.tickets || 0)]], todo: '연습 끝까지 · 출석하면 입장권', act: 'arena-open', off: !pets, go: pets ? '' : '펫 먼저' },
    { key: 'hunt', name: '몬스터 사냥', pill: [`공 ${num(balls)}`, ''], stat: [['별조각', num(h.stars || 0)], ['도감', `${num(h.kinds || 0)}/${num(h.all || 34)}`]], act: 'hunt-open' },
    { key: 'claw', name: '인형뽑기', pill: [`집게권 ${num(c.tickets || 0)}`, ''], stat: [['도감', `${num(c.kinds || 0)}/${num(c.all || 12)}`], ['오늘 코인', `${num(c.coin_today || 0)}/${num(c.coin_daily || 0)}`]], act: 'claw-open', off: !open, go: open ? '' : '곧 열려요' },
    { key: 'timing', name: '10초 맞추기', pill: plays(t.left ?? 3), stat: [['내 최고', t.best == null ? '—' : `±${(t.best / 1000).toFixed(2)}`], ['연속 완벽', num(t.streak_best || 0)]], todo: t.daily ? `오늘의 챌린지 ${(t.daily.target / 1000).toFixed(2)}초${t.daily.left ? '' : ' 완료'}` : '', act: 'timing-open' },
    { key: 'runner', name: '펫 대행진', pill: [`코인 ${num(k.coin_today || 0)}/${num(k.coin_daily || 40)}`, ''], stat: [['별', num(k.total || 0)], ['스테이지', num(k.st || 0)]], todo: k.raid && k.daily ? [k.raid.claim ? `반 보스 보상 +${num(k.raid.claim)}` : '', k.daily.best ? '' : '오늘의 도전 아직!', `반 보스 ${k.raid.killed ? '격파!' : `HP ${100 - Math.min(100, k.raid.pct | 0)}%`}`].filter(Boolean).join(' · ') : '', act: 'runner-open' },
  ];
}
function duels(A, o) {
  const r = A.data.rewards || {}, x = r.rps || {}, y = r.yabawi || {};
  return [
    { key: 'rps', pg: 'rps', name: '가위바위보', pill: plays(x.left ?? 5), stat: [['최고 연승', num(x.best || 0)], ['이긴 판', num(x.stats?.wins || 0)]], go: x.live ? '이어서' : '' },
    ...(o.yabawi ? [{ key: 'yabawi', pg: 'yabawi', name: '야바위', pill: plays(y.left ?? 5), stat: [['최고 연승', num(y.best || 0)], ['맞힌 판', num(y.stats?.wins || 0)]], go: y.live ? '이어서' : '' }] : []),
  ];
}
const heading = '<div class="page-heading study-simple-heading premium-page-heading pg-heading"><h1>놀이터</h1></div>';
const wallet = b => `<button type="button" class="arcade-wallet" data-action="coins" aria-label="코인 지갑 열기"><span>${coin()}<b id="ga-balance">${num(b)}</b> 코인</span><small>코인 지갑 ${icon('chevron')}</small></button>`;
const back = (pill, to = 'hub', label = '놀이터') => `<div class="study-subhead"><button type="button" class="study-back" data-pg="${to}">${icon('back')} ${label}</button>${pill ? `<span class="pill green pg-left-pill">${pill}</span>` : ''}</div>`;
const leftText = n => n ? `오늘 ${num(n)}판 남음` : '오늘 다 했어요';

/* ---------- A 표지 진열대: 첫 화면에서 모든 게임이 표지로 보이고, 누르면 그 게임 카드 한 장 ---------- */
const poster = (g, cls = '') => `<button type="button" class="pa-cover ${cls} ${g.pill?.[1] || ''}" data-pg="${g.pg || `g-${g.key}`}" aria-label="${g.name}${g.pill ? ` · ${g.pill[0]}` : ''}">${img(g.key)}${g.pill ? `<em>${g.pill[0]}</em>` : ''}<b>${g.name}</b></button>`;
const shelf = (title, n, body) => `<section class="pa-shelf"><header><h2>${title}</h2>${n == null ? '' : `<span>${leftText(n)}</span>`}</header><div class="pa-grid">${body}</div></section>`;
function hubA(A, o) {
  const r = A.data.rewards || {}, n = tab => sum(todayLeft(r, o.yabawi, tab)), gs = games(A);
  return `<div class="pa-top">${heading}<span>${leftText(n('all'))}</span></div>${wallet(o.balance)}
  ${shelf('미니게임', n('arcade'), gs.map((g, i) => poster(g, i ? '' : 'wide')).join(''))}
  ${shelf('코인 승부', n('tajja'), duels(A, o).map(g => poster(g)).join(''))}
  ${shelf('상점 · 기록', null, [{ key: 'lucky', pg: 'shop', name: '코인 뽑기', pill: plays(r.lucky?.left ?? 5) }, { key: 'egg', pg: 'shop', name: '알 상점' }, { key: 'records', pg: 'records', name: '최고 기록 · 도감' }].map((g, i) => poster(g, i === 2 ? 'wide' : '')).join(''))}
  ${r.market_open ? shelf('증권거래소', null, '<button type="button" class="pa-market" data-pg="market">📈 지금 열렸어요</button>') : ''}`;
}
function gameA(A, key, o) {
  const cards = o.games().split(/(?=<article class="ag-big)/).filter(x => x.startsWith('<article')), gs = games(A), i = gs.findIndex(g => g.key === key);
  return `${back('')}<section class="ag-group pg-games">${cards[i]}</section><section class="pa-shelf"><header><h2>다른 게임</h2></header><div class="pa-row">${gs.filter(g => g.key !== key).map(g => poster(g)).join('')}</div></section>`;
}

/* ---------- B 표지 간판: 지금 큰 카드 4개 그대로, 위에 게임 표지를 비스듬히. 안쪽 목록은 표지 + 한 줄 ---------- */
const sign = (view, title, line, left, keys) => `<button type="button" class="pb-card pb-${view}" data-pg="${view}"><span class="pb-sign n${keys.length}">${keys.map(k => `<i>${img(k)}</i>`).join('')}</span><span class="pb-foot"><span><h2>${title}</h2><small>${line}</small></span>${left == null ? '' : `<em>${leftText(left)}</em>`}<span class="study-hub-arrow">${icon('arrow')}</span></span></button>`;
function hubB(A, o, original) {
  const r = A.data.rewards || {}, n = tab => sum(todayLeft(r, o.yabawi, tab)), at = original.indexOf('<div class="study-hub-grid');
  return `${original.slice(0, at)}<div class="pb-hub">
    ${sign('arcade', '미니게임', '게임 9가지', n('arcade'), ['wall', 'reel', 'claw'])}
    ${sign('tajja', '코인 승부', o.yabawi ? '가위바위보 · 야바위' : '가위바위보', n('tajja'), o.yabawi ? ['rps', 'yabawi'] : ['rps'])}
    ${sign('shop', '상점', '코인 뽑기 · 알 상점', n('shop'), ['lucky', 'egg'])}
    ${sign('records', '기록', '최고 기록 · 도감', null, ['records'])}
    ${r.market_open ? '<button type="button" class="pa-market" data-pg="market">📈 증권거래소 · 지금 열렸어요</button>' : ''}</div>`;
}
const row = g => `<article class="pb-row ${g.pill[1]}"><span class="pb-pic" aria-hidden="true">${img(g.key)}</span><div><h2>${g.name}</h2><p>${[g.pill[1] ? '오늘 판 끝' : /판$/.test(g.pill[0]) ? `<b>오늘 ${g.pill[0]}</b>` : `<b>${g.pill[0]}</b>`, ...g.stat.map(([k, v]) => `${k} ${v}`)].map(x => `<span>${x}</span>`).join('')}</p>${g.todo ? `<small>${g.todo}</small>` : ''}</div><button type="button" class="yl-cta" ${g.pg ? `data-pg="${g.pg}"` : `data-action="${g.act}"`} ${g.off ? 'disabled' : ''} aria-label="${g.name} 시작">${g.go || '시작'}</button></article>`;
function listB(A, o, view) {
  const r = A.data.rewards || {}, n = sum(todayLeft(r, o.yabawi, view)), w = arcadeWords(A), mini = view === 'arcade';
  return `${back(n ? `오늘 ${num(n)}판` : '오늘 다 했어요')}<div class="page-heading grammar-heading pg-heading"><h1>${mini ? '미니게임' : '코인 승부'}</h1></div>
  ${mini ? `<div class="pb-words"><span>게임 단어</span><b>${w.picked.length ? `${esc(wordsLabel(A, w.picked))} · ${num(w.n)}단어` : '아직 안 골랐어요'}</b><button type="button" class="btn small" data-action="arcade-words">바꾸기</button></div>` : ''}
  <section class="pb-list">${(mini ? games(A) : duels(A, o)).map(row).join('')}</section>`;
}

export function playgroundHtml(A, state, o) {
  const view = state.view, orig = () => before(A, state, o);
  if (V === 'a') {
    if (view === 'hub' || view === 'arcade' || view === 'tajja') return hubA(A, o) + o.party();
    if (view.startsWith('g-')) return gameA(A, view.slice(2), o);
    return orig().replace(/data-pg="tajja">([\s\S]*?) 코인 승부</, 'data-pg="hub">$1 놀이터<');
  }
  if (view === 'hub') return hubB(A, o, orig()) + o.party();
  if (view === 'arcade') return listB(A, o, 'arcade') + o.party();
  if (view === 'tajja') return listB(A, o, 'tajja');
  return orig();
}
