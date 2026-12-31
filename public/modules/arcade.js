import { api, apiOnce, esc, num, icon, toast, modal } from './ui.js';
import { avatar } from './character.js';
import { ATTENDANCE_REWARDS, GACHA_ITEMS, GACHA_KEYS, GACHA_TIERS, GACHA_TIER_KEYS, GACHA_KINDS, ownedDecorations, LUCKY_BETS, LUCKY_DAILY, LUCKY_ODDS, LUCKY_TICKET_BET, LEGENDARY_RATE, LEGENDARY_PITY } from './rewards.js';
import { titleEmblem, coin, uiArt, artOr, ART_READY } from './emblems.js';
import { TITLES } from './titles.js';
import { titleState } from './titles-ui.js';
import { CHARACTERS, STANDARD_PET_KEYS, EPIC_PET_KEYS, LEGENDARY_PET_KEYS, EGG_PRICE, EPIC_EGG_PRICE, SEASONS, seasonKeys, seasonOnSale, seasonsInEpic, seriesEggNew } from './core.js';
import { luckyCard, luckyShow, machineSpin, machineDrop, unlockSound } from './lucky.js';
import { rpsCard, rpsMatch } from './rps.js';
import { yabawiCard, yabawiGame, yabawiOn } from './yabawi.js';
import { YABAWI } from './yabawi-rules.js';
import { stocksCard, loadMarket, openStock, startStockClock } from './stocks.js';
import { RPS_BETS } from './rewards.js';
import { gamesSection, partyRow, reelCard, matchCard, wallCard, sudokuCard, arenaCard, huntCard, clawCard, timingCard, runnerCard } from './arcade-games.js';
import { ENTRY_ART } from './entry-art.js';
import { pgMenuOn, pgRead, pgWrite, playgroundHtml } from './playground-menu.js';
import { registerScreen, screenView, screenLoading, screenMoodCard, askScreen } from './screen-choice.js';
import { YABAWI_ART } from './yabawi-art.js';
import { SERIES_EGG_ART } from './pet-art.js';
import { FISHING_ART } from './reel.js';
import { MATCH_ART } from './match-game.js';
import { HUNT_ART } from './hunt.js';
import { CLAW_ART } from './claw-art.js';
import { RUNNER_ART } from './runner-art.js';

// 놀이터: the coin capsule (코인 뽑기, V13.68) and the egg shop, plus the decorations kept from the retired V13.67 capsule machine (모은 꾸미기, under 나). The server
// decides everything (server/rewards.mjs); this module draws `[data-arcade]` and keeps it up to
// date without redrawing the whole app.

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Capsules piled in the dome (left, bottom in px).
const rewards = A => A.data.rewards ||= { attendance: null, gacha: { items: {}, tickets: 0 }, lucky: null };
const luckyState = A => rewards(A).lucky || { bets: LUCKY_BETS, daily: LUCKY_DAILY, left: LUCKY_DAILY, odds: LUCKY_ODDS, tickets: Number(rewards(A).gacha?.tickets || 0) };

const byTier = keys => [...keys].sort((a, b) => GACHA_TIER_KEYS.indexOf(GACHA_ITEMS[b].tier) - GACHA_TIER_KEYS.indexOf(GACHA_ITEMS[a].tier) || GACHA_KEYS.indexOf(a) - GACHA_KEYS.indexOf(b));

// The coin chip in the header follows every change here.
function setBalance(A, balance) {
  if (typeof balance !== 'number') return;
  A.data.stats.points_balance = balance;
  document.querySelectorAll('.coin-chip-v1366 b').forEach(b => { b.textContent = num(balance); });
  const wallet = document.getElementById('ga-balance'); if (wallet) wallet.textContent = num(balance);
}

// What a decoration looks like: an aura on the student's own pet, or the title's medal.
export function capsuleArt(A, key, size = 'md') {
  const item = GACHA_ITEMS[key];
  if (!item) return '';
  if (item.kind === 'aura') {
    const pet = A.data.stats?.pet;
    return `<span class="ga-art aura ${size}">${avatar(pet?.key || 'dog', { form: Math.max(1, pet?.form ?? 1), frame: item.wear, size: size === 'sm' ? 'mini' : '' })}</span>`;
  }
  return `<span class="ga-art title ${size}">${titleEmblem(item.title, { size: size === 'lg' ? 'lg' : 'md' })}</span>`;
}
const tierTag = tier => `<span class="ga-tier t-${tier}">${GACHA_TIERS[tier].name}</span>`;

/* ---------- page ---------- */
export function arcadePage(A) {
  // V13.206 테스트 앱 · 로컬은 학습 탭 같은 메뉴(playground-menu.js). 화면 전체를 draw()가 그린다.
  if (pgMenuOn()) return '<div data-arcade data-arcade-view="menu" data-arcade-menu="1"></div>';
  return `<div class="page-heading arcade-head">${uiArt('arcade', 'arcade-head-art')}<h1>놀이터</h1><p>낚시 · 짝 맞추기 · 벽 통과 · 스도쿠 · 펫 아레나 · 몬스터 사냥 · 인형뽑기 · 10초 맞추기, 모은 코인으로 뽑기와 알 상점, 그리고 교실 게임.</p></div>
    <button type="button" class="arcade-wallet" data-action="coins" aria-label="코인 지갑 열기"><span>${coin()}<b id="ga-balance">${num(A.data.stats?.points_balance || 0)}</b> 코인</span><small>코인 지갑 ${icon('chevron')}</small></button>
    ${gamesSection(A, { fishing: FISHING_ART, match: MATCH_ART, hunt: HUNT_ART, claw: CLAW_ART })}
    <div data-arcade></div>
    ${partyRow()}`;
}
// V13.68: decorations pulled from the retired capsule machine, under 나 (only for their owners).
export function gachaBookPage() {
  return `<button type="button" class="page-back-v1368" data-go="me">${icon('back')}나</button>
    <div class="page-heading arcade-head"><h1>모은 꾸미기</h1><p>예전 뽑기 머신에서 모은 오라와 칭호예요. 눌러서 착용해요.</p></div>
    <div data-arcade data-arcade-view="book"></div>`;
}
// V13.107 알 상점: a stand on the page like the capsule machine and 가위바위보, the two eggs side by
// side with their price and a buy button (a second tap buys; see app.js `egg-buy`).
function eggSlot(A, kind) {
  const g = A.data.stats || {}, has = key => (g.pets || []).some(pet => pet.key === key);
  const epic = kind === 'epic', price = epic ? EPIC_EGG_PRICE : EGG_PRICE;
  const missing = (epic ? EPIC_PET_KEYS : STANDARD_PET_KEYS).filter(key => !has(key)).length;
  // V13.197: 못 만난 전설이 남아 있으면 영웅 알의 1% 전설 찬스가 있다(학생당 1마리 제한 없음).
  const legendsLeft = LEGENDARY_PET_KEYS.some(key => !has(key));
  // V13.207 특별(영웅 한정) 기간에는 아직 없는 특별 펫이 영웅 결과에서 `rate`%로 나온다.
  const special = epic ? seasonsInEpic().find(x => SEASONS[x.id].epic_only && seasonKeys(x.id).some(key => !has(key))) : null;
  const short = Math.max(0, price - Number(g.points_balance || 0));
  const art = epic ? artOr('epic-egg', '<span class="egg-slot-plain epic">★</span>') : uiArt('egg-shop');
  const label = !missing ? '모두 모았어요' : short ? `<span>${coin()}${num(price)}</span><small>${num(short)}코인 부족</small>` : `<span>${coin()}${num(price)}</span><small>사기</small>`;
  return `<div class="egg-slot ${kind}${!missing ? ' done' : ''}">
    <span class="egg-slot-tag">${epic ? '★ 영웅' : '기본'}</span>
    <div class="egg-slot-art" aria-hidden="true">${art}</div>
    <b class="egg-slot-name">${epic ? '영웅 알' : '랜덤 알'}</b>
    <small class="egg-slot-sub">${missing ? `못 만난 친구 ${missing}마리` : (epic ? '영웅 펫을 다 모았어요' : '기본 펫을 다 모았어요')}</small>
    ${epic && missing && legendsLeft ? '<em class="egg-slot-legend">1% 전설 찬스</em>' : ''}
    ${epic && missing && special ? `<em class="egg-slot-legend special">${SEASONS[special.id].mark || '★'} ${num(special.rate)}% ${esc(SEASONS[special.id].name)} 한정</em>` : ''}
    <button type="button" class="egg-slot-buy" data-action="egg-buy" data-egg="${kind}" ${!missing || short ? 'disabled' : ''} aria-label="${epic ? '영웅 알' : '랜덤 알'} ${num(price)}코인${short ? `, ${num(short)}코인 부족` : ''}">${label}</button>
  </div>`;
}
// V13.109 한정 알: while a season is on, its egg leads the stand (with the last day of the sale).
function seasonSlot(A) {
  const s = seasonOnSale(); if (!s) return '';
  const g = A.data.stats || {}, missing = s.keys.filter(key => !(g.pets || []).some(pet => pet.key === key)).length;
  const short = Math.max(0, s.price - Number(g.points_balance || 0));
  const kst = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const days = Math.round((Date.parse(s.end) - Date.parse(kst)) / 86400000);
  const label = !missing ? '모두 모았어요' : short ? `<span>${coin()}${num(s.price)}</span><small>${num(short)}코인 부족</small>` : `<span>${coin()}${num(s.price)}</span><small>사기</small>`;
  return `<div class="egg-slot season ${s.id}${!missing ? ' done' : ''}">
    <span class="egg-season-deco moon" aria-hidden="true">${uiArt('event-deco-autumn')}</span>
    <span class="egg-season-deco pumpkins" aria-hidden="true">${uiArt('event-deco-cheer')}</span>
    <div class="egg-slot-art" aria-hidden="true">${uiArt('event-egg')}</div>
    <div class="egg-season-text">
      <span class="egg-slot-tag">${uiArt('event-badge', 'egg-season-badge')}${esc(s.badge || `${s.name} 한정`)}</span>
      <b class="egg-slot-name">${esc(s.egg)}</b>
      <small class="egg-slot-sub">${missing ? `이벤트 펫 19마리(가을 5 · 특별 14) 중 못 만난 친구 ${missing}마리` : '이벤트 펫 19마리를 다 모았어요'}</small>
      <em class="egg-season-until">${Number(s.end.slice(5, 7))}/${Number(s.end.slice(8))}까지 판매${days >= 0 ? ` · ${days ? `D-${days}` : '오늘 마지막!'}` : ''}</em>
      <button type="button" class="egg-slot-buy" data-action="egg-buy" data-egg="season" ${!missing || short ? 'disabled' : ''} aria-label="${esc(s.egg)} ${num(s.price)}코인${short ? `, ${num(short)}코인 부족` : ''}">${label}</button>
    </div>
  </div>`;
}
// V13.197.1 곤충 · 공룡 알(시리즈 알): 가을 알 아래 가로 칸. 남은 수 · 진행만 보이고 어떤 펫이 나올지는 서버가 정한다.
function seriesSlot(A) {
  const se = A.data.series_egg; if (!se?.ready) return '';
  const short = Math.max(0, se.price - Number(A.data.stats?.points_balance || 0));
  const label = se.done ? '모두 모았어요' : short ? `<span>${coin()}${num(se.price)}</span><small>${num(short)}코인 부족</small>` : `<span>${coin()}${num(se.price)}</span><small>사기</small>`;
  const legend = se.odds?.legendary;
  return `<div class="egg-slot series${se.done ? ' done' : ''}">
    <div class="egg-slot-art" aria-hidden="true">${uiArt(SERIES_EGG_ART)}</div>
    <div class="egg-season-text">
      <span class="egg-slot-tag">🦕 곤충 · 공룡 시리즈${seriesEggNew(se) ? '<em class="egg-tab-new">새 알</em>' : ''}</span>
      <b class="egg-slot-name">곤충 · 공룡 알</b>
      <small class="egg-slot-sub">${se.done ? '곤충 · 공룡 친구를 다 모았어요' : `못 만난 친구 ${num(se.left)}마리 · 중복 없음`}</small>
      <em class="egg-series-prog">곤충 ${num(se.bug.owned)}/${num(se.bug.total)} · 공룡 ${num(se.dino.owned)}/${num(se.dino.total)}${legend && !se.done ? ` · 전설 렉스 ${legend}%` : ''}${se.done ? '' : ` · 다 모으면 특별 테두리 + ${num(se.reward?.coins || 0)}코인`}</em>
      <button type="button" class="egg-slot-buy" data-action="egg-buy" data-egg="series" ${se.done || short ? 'disabled' : ''} aria-label="곤충 · 공룡 알 ${num(se.price)}코인${short ? `, ${num(short)}코인 부족` : ''}">${label}</button>
    </div>
  </div>`;
}
// V13.197.1 전설 알: 곤충 · 공룡 알 아래 금빛 가로 칸. 받은 알이 있으면 '열기', 아니면 상점 값(서버 /legend-egg/buy · open이 정한다).
function legendSlot(A) {
  const le = A.data.legend_egg; if (!le) return '';
  const short = Math.max(0, le.price - Number(A.data.stats?.points_balance || 0));
  const can = le.waiting || le.can_buy;
  const label = le.waiting ? '<span>전설 알</span><small>열기!</small>'
    : !le.can_buy ? (le.all ? '전설을 모두 만났어요' : '지금은 살 수 없어요')
    : short ? `<span>${coin()}${num(le.price)}</span><small>${num(short)}코인 부족</small>` : `<span>${coin()}${num(le.price)}</span><small>사기</small>`;
  const n = Math.min(le.epic, le.need);
  return `<div class="egg-slot legend${can ? '' : ' done'}">
    <div class="egg-slot-art" aria-hidden="true"><i class="legend-egg-halo"></i><img src="/assets/lucky/legend-egg.webp" alt="" width="132" height="132" decoding="async"></div>
    <div class="egg-season-text">
      <span class="egg-slot-tag">♛ 전설</span>
      <b class="egg-slot-name">전설 알</b>
      <small class="egg-slot-sub">${le.waiting ? '받은 전설 알이 기다리고 있어요!' : le.all ? '전설 펫을 모두 만났어요' : `못 만난 전설 ${num(le.left)}마리 중 한 마리 · 여러 마리 함께해요`}</small>
      <em class="egg-legend-prog">영웅 ${num(le.epic)}/${num(le.need)}마리 모으면 한 개 선물<i style="--p:${Math.round(n / le.need * 100)}%"></i></em>
      <button type="button" class="egg-slot-buy" data-action="egg-buy" data-egg="legend" ${!can || (!le.waiting && short) ? 'disabled' : ''} aria-label="전설 알 ${le.waiting ? '열기' : `${num(le.price)}코인${short ? `, ${num(short)}코인 부족` : ''}`}">${label}</button>
    </div>
  </div>`;
}
function shopHtml(A) {
  // V13.251 알 상점은 한 겹(바깥 초록 카드 없이 알 카드만). 코인은 위쪽 코인 칩 한 곳에만 둔다.
  return `<section class="egg-stand flat-v13251" id="egg-stand">
    <div class="egg-stand-head"><div><h2>알 상점</h2></div></div>
    <p class="egg-stand-lead">새 알은 바로 파트너가 되고, 함께 공부하면 <b>Lv.3</b>에 태어나요.</p>
    ${seasonSlot(A)}
    ${seriesSlot(A)}
    ${legendSlot(A)}
    <div class="egg-stand-grid">${eggSlot(A, 'basic')}${eggSlot(A, 'epic')}</div>
    <p class="lk-note">랜덤 알은 아직 못 만난 기본 펫, 영웅 알은 아직 못 만난 영웅 펫${A.data.series_egg?.ready ? ', 곤충 · 공룡 알은 아직 못 만난 곤충 · 공룡 펫' : ''}이 나와요 · 사기 버튼을 한 번 더 누르면 사요</p>
  </section>`;
}
// V13.68 coin capsule: the machine and its show live in lucky.js.
let luckyBet = LUCKY_BETS[0];
function machineHtml(A) {
  return luckyCard(luckyState(A), luckyBet, Number(A.data.stats?.points_balance || 0));
}
// Decorations the student pulled from the V13.67 machine (the page shows only those).
function collectionHtml(A) {
  const items = rewards(A).gacha.items || {};
  const have = ownedDecorations(items);
  const p = A.data.profile;
  const worn = key => { const item = GACHA_ITEMS[key]; return item.kind === 'aura' ? p.avatar_frame === item.wear : titleState(A).equipped === item.title; };
  if (!have.length) return '<section class="ga-card ga-book"><p class="ga-note">모은 꾸미기가 없어요.</p></section>';
  return `<section class="ga-card ga-book">
    <div class="ga-book-head"><h2>모은 꾸미기</h2><b>${have.length}<small>개</small></b></div>
    <div class="ga-grid">${byTier(have).map(key => {
      const item = GACHA_ITEMS[key];
      return `<button type="button" class="ga-item on t-${item.tier}${worn(key) ? ' worn' : ''}" data-ga="item" data-key="${key}" aria-label="${esc(item.name)} · ${GACHA_TIERS[item.tier].name} ${GACHA_KINDS[item.kind]}">
        ${capsuleArt(A, key, 'sm')}
        <b>${esc(item.name)}</b><small>${GACHA_TIERS[item.tier].name} ${GACHA_KINDS[item.kind]}</small>
        ${worn(key) ? '<i class="ga-worn">착용 중</i>' : ''}
      </button>`;
    }).join('')}</div>
  </section>`;
}

/* ---------- mount and actions ---------- */
let current = null;
export function mountArcade(el, A) {
  if (!el || el.dataset.mounted) return;
  el.dataset.mounted = '1';
  current = { el, A };
  draw();
  // V13.272 놀이터 첫 화면에 처음 들어오면 한 번만 묻는다.
  if (el.dataset.arcadeMenu) askScreen(A, 'play', () => el.isConnected && A.tab === 'arcade' && !A.screen && !current?.busy && pg.view === 'hub');
  // Fresh numbers (attendance may have given a ticket since the app loaded).
  api('/rewards').then(res => {
    if (current?.el !== el || current.busy) return;
    const r = rewards(A);
    r.attendance = res.attendance; r.gacha = res.gacha; r.lucky = res.lucky; r.rps = res.rps; r.yabawi = res.yabawi; r.market_open = res.market_open; r.bot = res.bot;
    A.data.stats.gacha = res.gacha.items;
    setBalance(A, res.points_balance);
    draw();
  }).catch(() => {});
  el.addEventListener('click', event => {
    const g = event.target.closest('[data-ga]');
    if (g && !g.disabled) {
      if (g.dataset.ga === 'bet') { luckyBet = Number(g.dataset.bet); return draw(); }
      if (g.dataset.ga === 'pull') return pull(A, false, g);
      if (g.dataset.ga === 'ticket') return pull(A, true, g);
      if (g.dataset.ga === 'odds') return oddsModal();
      if (g.dataset.ga === 'item') return itemModal(A, g.dataset.key);
    }
    // V13.82 가위바위보 and 문법 증권거래소.
    const r = event.target.closest('[data-rps]');
    if (r && !r.disabled && !current?.busy) {
      if (r.dataset.rps === 'bet') { rpsBet = Number(r.dataset.bet); return draw(); }
      return playRps(A, r.dataset.rps === 'resume');
    }
    // V13.205 야바위(테스트 앱 · 로컬에서만 카드가 나온다).
    const y = event.target.closest('[data-yw]');
    if (y && !y.disabled && !current?.busy) {
      if (y.dataset.yw === 'bet') { ybBet = Number(y.dataset.bet); return draw(); }
      return playYabawi(A, y.dataset.yw === 'resume');
    }
    // V13.209 놀이터 메뉴: 큰 카드(미니게임 · 코인 승부 · 상점 · 기록 · 증권거래소)와 '← 놀이터'.
    const t = event.target.closest('[data-pg]');
    if (t && !current?.busy) {
      pg = { view: t.dataset.pg };
      pgWrite(pg);
      draw();
      window.scrollTo(0, 0);
      if (t.dataset.pgTo) document.getElementById(t.dataset.pgTo)?.scrollIntoView({ block: 'start' });
      if (pg.view === 'market' && rewards(A).market_open) loadMarket().then(() => { quietDraw(); startStockClock(quietDraw); }).catch(() => {});
      return;
    }
    const k = event.target.closest('[data-stk]');
    if (k) return openStock(k.dataset.key, { onBalance: value => setBalance(A, value), onChange: draw });
  });
  // A redraw waits while a capsule or a match is on screen (it would replace the machine).
  const quietDraw = () => { if (!current?.busy) draw(); };
  if (el.dataset.arcadeView !== 'book' && rewards(A).market_open) loadMarket().then(() => { quietDraw(); startStockClock(quietDraw); }).catch(() => {});
}
let rpsBet = RPS_BETS[0];
async function playRps(A, resume) {
  current.busy = true;
  const live = resume ? rewards(A).rps?.live : null;
  await rpsMatch(A, { bet: rpsBet, live, onBalance: value => setBalance(A, value) });
  current.busy = false;
  draw();
}
let ybBet = YABAWI.BETS[0];
async function playYabawi(A, resume) {
  current.busy = true;
  const live = resume ? rewards(A).yabawi?.live : null;
  await yabawiGame(A, { bet: ybBet, live, onBalance: value => setBalance(A, value) });
  current.busy = false;
  draw();
}
// V13.272 놀이터 화면 고르기(원래 · A · B). 안마다 파일이 따로 있고(public/screens/play-*.js) 고른 안만 불러온다.
registerScreen('play', {
  title: '놀이터', names: { o: '원래', a: '표지 진열대', b: '표지 간판' },
  shots: { o: '/assets/screens/play-o.webp', a: '/assets/screens/play-a.webp', b: '/assets/screens/play-b.webp' },
  views: { a: '/screens/play-a.js', b: '/screens/play-b.js' }, css: { a: '/screens/play-a.css', b: '/screens/play-b.css' }
});
let pg = pgRead();
function menuHtml(A) {
  const balance = Number(A.data.stats?.points_balance || 0), r = rewards(A), art = { fishing: FISHING_ART, match: MATCH_ART, hunt: HUNT_ART, runner: RUNNER_ART, claw: CLAW_ART, entry: ENTRY_ART };
  // V13.272 게임 카드 하나씩(A 안은 고른 게임 한 장만 그린다). 원래 화면은 아래 순서 그대로 모두.
  const cards = { reel: () => `${reelCard(A, art)}`, match: () => `${matchCard(A, art)}`, wall: () => `${wallCard(A, art)}`, sudoku: () => `${sudokuCard(A)}`, arena: () => `${arenaCard(A, art)}`, hunt: () => `${huntCard(A, art)}`, claw: () => `${clawCard(A, art)}`, timing: () => `${timingCard(A, art)}`, runner: () => `${runnerCard(A, art)}` };
  const skin = screenView(A, 'play', () => { if (!current?.busy) draw(); });
  if (skin === 'loading') return screenLoading();
  const top = pg.view === 'hub' || !pg.view ? screenMoodCard(A, 'play') : '';
  return top + (skin?.playgroundHtml || playgroundHtml)(A, pg, {
    game: key => Object.hasOwn(cards, key) ? cards[key]() : '',
    balance, yabawi: yabawiOn(), art: YABAWI_ART,
    games: () => Object.values(cards).map(card => card()).join(''),
    party: partyRow,
    rps: () => rpsCard(r.rps, rpsBet, balance),
    yabawiGame: () => yabawiCard(r.yabawi, ybBet, balance),
    market: stocksCard,
    shop: () => `${machineHtml(A)}${shopHtml(A)}`,
    collection: () => collectionHtml(A),
  });
}
function draw() {
  if (!current?.el.isConnected) return;
  if (current.el.dataset.arcadeMenu) { current.el.innerHTML = menuHtml(current.A); return; }
  current.el.innerHTML = current.el.dataset.arcadeView === 'book' ? collectionHtml(current.A) : `${machineHtml(current.A)}${shopHtml(current.A)}${rpsCard(rewards(current.A).rps, rpsBet, Number(current.A.data.stats?.points_balance || 0))}${yabawiOn() ? yabawiCard(rewards(current.A).yabawi, ybBet, Number(current.A.data.stats?.points_balance || 0)) : ''}${rewards(current.A).market_open ? stocksCard() : ''}`;
}

/* coin capsule */
async function pull(A, ticket, button) {
  if (current?.busy) return;
  current.busy = true;
  if (button) button.disabled = true;
  unlockSound();
  const machine = document.getElementById('lk-machine');
  try {
    const [res] = await Promise.all([apiOnce('/lucky/pull', ticket ? { ticket: true } : { bet: luckyBet }), machineSpin(machine)]);
    rewards(A).lucky = res.lucky;
    if (rewards(A).gacha) rewards(A).gacha.tickets = res.lucky.tickets;
    await machineDrop(machine);
    const balance = Number(res.points_balance);
    if (res.mythic || res.legendary || res.epic) {
      if (res.profile) Object.assign(A.data.profile, res.profile);
      if (res.stats) Object.assign(A.data.stats, res.stats);
    }
    const canAgain = !ticket && res.lucky.left > 0 && balance >= luckyBet;
    // The header coins change only after the show, so the result is not spoiled.
    const again = await luckyShow(res, { again: canAgain, againLabel: `${coin()}${luckyBet}` });
    setBalance(A, balance);
    current.busy = false;
    draw();
    if (again) pull(A, false, null);
    return;
  } catch (err) { toast(err.message); }
  current.busy = false;
  draw();
}
// Aura -> frame (saved with the rest of the pet style), title -> equipped.
async function wear(A, key) {
  const item = GACHA_ITEMS[key], p = A.data.profile;
  if (item.kind === 'title') {
    await api('/profile/title', { key: item.title });
    if (A.data.titles) A.data.titles.equipped = item.title;
    p.avatar_title = item.title;
    return;
  }
  const style = { avatar_key: p.avatar_key, avatar_accessory: p.avatar_accessory || 'none', avatar_frame: p.avatar_frame || 'basic', avatar_title: titleState(A).equipped };
  style.avatar_frame = item.wear;
  const saved = await api('/profile/style', style);
  Object.assign(p, { avatar_accessory: saved.avatar_accessory, avatar_frame: saved.avatar_frame });
}
function oddsModal() {
  const avg = LUCKY_ODDS.reduce((n, o) => n + o.mult * o.rate, 0);
  modal(`<h2>코인 뽑기 확률</h2><p>뽑을 때마다 아래 확률로 나와요. 앞에 뽑은 결과와 상관없이 매번 같아요.</p>
    <ul class="ga-odds-list">${LUCKY_ODDS.map(o => `<li><span>${o.mult === 1 ? '본전 (1배)' : o.mult ? `${o.mult}배` : '꽝'} <small>${o.mult ? `건 코인의 ${o.mult}배를 받아요` : '건 코인을 잃어요'}</small></span><b>${o.rate}%</b></li>`).join('')}</ul>
    <p class="ga-note"><b>전설 펫은 별도로 ${LEGENDARY_RATE}%</b> 확률로 나타나요. 아직 전설 펫이 없다면 ${LEGENDARY_PITY}번째 뽑기에는 반드시 만나요. 그 뒤에도 아직 못 만난 전설이 남아 있으면 같은 확률로 또 만날 수 있어요(같은 전설은 다시 안 나와요).</p>
    <p class="ga-note">100코인을 걸면 평균 ${num(avg)}코인이 돌아와요. 코인은 공부로 모으는 게 가장 좋아요! 하루 ${LUCKY_DAILY}번까지 뽑을 수 있어요.</p>`, '코인 뽑기 확률');
}
function itemModal(A, key) {
  const item = GACHA_ITEMS[key], owned = Number(rewards(A).gacha.items?.[key] || 0);
  if (!owned) return;
  const close = modal(`<div class="ga-item-modal">${capsuleArt(A, key, 'lg')}${tierTag(item.tier)}<h2>${esc(item.name)}</h2><p>${esc(item.desc)}</p><small>${GACHA_KINDS[item.kind]}</small><button type="button" class="btn primary full" id="ga-wear">${item.kind === 'title' ? '칭호 달기' : '착용하기'}</button></div>`, '모은 꾸미기');
  document.getElementById('ga-wear').onclick = async e => {
    e.currentTarget.disabled = true;
    try { await wear(A, key); close(); toast(`${item.name}을(를) ${item.kind === 'title' ? '달았어요' : '착용했어요'}!`); draw(); }
    catch (err) { toast(err.message); }
  };
}

// V13.282 도장은 벽에 걸린 달력에 찍히고, 아래 일곱 칸에 지금까지 찍은 도장이 보인다.
// The stamp moment after today's attendance: a big stamp, the coins, and the ticket on the 7th.
export function attendanceMoment(res, onArcade) {
  const box = document.createElement('div');
  box.className = `att-moment${reduced() ? ' still' : ''}`;
  box.innerHTML = `<div class="att-moment-card" role="dialog" aria-modal="true" aria-label="출석 완료">
    <div class="att-board-v13282" aria-hidden="true"><div class="att-moment-stamp"><span>출석</span><b>${res.stamp}</b></div><ol>${ATTENDANCE_REWARDS.map((_, i) => `<li${i < res.stamp ? ' class="on"' : ''}>${i < ATTENDANCE_REWARDS.length - 1 || i < res.stamp ? i + 1 : uiArt('gift')}</li>`).join('')}</ol></div>
    <h2>출석 완료!</h2>
    <p class="att-moment-coins">${coin()}+${num(res.coins)}</p>
    ${res.tickets ? `<p class="att-moment-ticket">7번째 도장 보너스 · <b>뽑기권 ${res.tickets}장</b>${res.streak_guard ? ' + <b>연속 보호권 1장</b>' : ''}을 받았어요!</p>` : `<p>${res.attendance.streak >= 2 ? `${res.attendance.streak}일 연속 출석 중!` : '내일 또 도장을 찍어요.'} 내일은 ${coin()}${num(res.attendance.next)}</p>`}
    <div class="att-moment-actions">${res.tickets ? '<button type="button" class="btn primary full" data-att="arcade">뽑으러 가기</button>' : ''}<button type="button" class="btn full${res.tickets ? '' : ' primary'}" data-att="close">확인</button></div>
  </div>`;
  box.onclick = e => {
    const b = e.target.closest('[data-att]');
    if (!b && e.target !== box) return;
    box.remove();
    if (b?.dataset.att === 'arcade') onArcade?.();
  };
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add('open'));
  box.querySelector('[data-att]').focus({ preventScroll: true });
}
