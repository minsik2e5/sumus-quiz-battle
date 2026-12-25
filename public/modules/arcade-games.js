// V13.151 놀이터 '게임' 묶음: 낚시터 · 짝 맞추기 타임어택 · 몬스터 사냥(V13.162) · 10초 맞추기(V13.180) · 교실 게임 참가(V13.158부터 맨 아래 한 줄).
// 짝 맞추기와 교실 게임은 야차전 '게임' 탭에 있다가 놀이터로 옮겨 왔다(야차전은 겨루기만: 대결 · 몬스터 · 던전 · 기록).
// 게임 단어는 야차전 '단어 범위'와 같은 저장값(sumus-yacha-ranges:<학생>)을 쓴다. 한쪽에서 바꾸면 다른 쪽도 같다.
import { esc, num, toast, rangeLabel } from './ui.js';
import { getRanges, periodGroups, noWordsYet } from './student.js';
import { openSheet } from './sheet.js';
import { uiArt, coin } from './emblems.js';
import { matchTime } from './match-rules.js';
import { rodOf } from './reel-rules.js';
import { CLAW, clawOpen } from './claw-rules.js';
import { sudokuTime } from './sudoku-rules.js';

export const GAME_WORDS_MIN = 8;
const rangesKey = A => `sumus-yacha-ranges:${A.data.profile.id}`;
const readPref = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const writePref = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

// 게임 단어: 저장한 범위(8단어 이상) → 학습 범위 → 8단어가 넘는 첫 과. battle.js lobbyRanges와 같은 순서.
export function arcadeWords(A) {
  const { words, codes, selected } = getRanges(A, A.school, A.data.profile.class_name, { shared: false });
  const counts = new Map(); for (const w of words) counts.set(w.range_code, (counts.get(w.range_code) || 0) + 1);
  let saved = []; try { saved = JSON.parse(readPref(rangesKey(A), '[]')); } catch {}
  const known = list => (Array.isArray(list) ? list : []).map(String).filter(code => codes.includes(code));
  const enough = list => list.reduce((n, c) => n + (counts.get(c) || 0), 0) >= GAME_WORDS_MIN;
  const picked = [known(saved), known(selected)].find(enough) || codes.filter(c => (counts.get(c) || 0) >= GAME_WORDS_MIN).slice(0, 1);
  const n = picked.reduce((a, code) => a + (counts.get(code) || 0), 0);
  return { codes, counts, picked, n, ok: n >= GAME_WORDS_MIN, list: words.filter(x => picked.includes(String(x.range_code))) };
}
export function wordsLabel(A, codes) {
  const labels = (codes || []).map(code => rangeLabel(A.data.profile.school, code));
  return labels.length > 2 ? `${labels.slice(0, 2).join(' · ')} 외 ${labels.length - 2}` : labels.join(' · ');
}

// V13.158 놀이터 순서: 코인 지갑 → 게임(낚시터 · 짝 맞추기, 그림이 크게 들어간 카드) → 상점 · 뽑기 → 교실 게임 참가(맨 아래 한 줄).
// 그림은 있을 때만 쓴다: 낚시터는 FISHING_ART(reel.js), 짝 맞추기는 MATCH_ART(match-game.js)의 'entry'(주문서 32).
// 그림 목록은 arcade.js가 넘긴다(검사에서 빈 목록을 넘겨 그림이 없을 때 모습도 본다).
const fishArt = (art, name, fallback, cls = '') => art?.fishing?.has(name) ? `<img class="ag-ico ${cls}" src="/assets/fishing/${name}.webp" alt="" draggable="false">` : fallback;
export function reelCard(A, art) {
  const v = A.data.rewards?.reel || {}, rod = rodOf(v.rod);
  const bg = art?.fishing?.has('bg-entry') ? '<img class="ag-big-bg" src="/assets/fishing/bg-entry.webp" alt="" draggable="false" decoding="async">' : '<span class="ag-big-bg ag-sea"><i class="w1"></i><i class="w2"></i></span>';
  return `<article class="ag-big ag-reel">
    <div class="ag-big-art" aria-hidden="true">${bg}<span class="ag-big-title"><small>손맛 낚시</small><strong>낚시터</strong><em>공부로 받은 미끼로 낚고, 물고기를 진주로 바꿔요</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 낚시">
        <li>${fishArt(art, 'bait-can', '<i class="ag-ico">🪱</i>')}<b>${num(v.bait || 0)}</b><small>미끼</small></li>
        <li>${fishArt(art, `icon-rod-${rod.level}`, '<i class="ag-ico">🎣</i>')}<b>${rod.level}단계</b><small>낚싯대</small></li>
        <li>${fishArt(art, 'pearl', '<i class="ag-ico">⚪</i>')}<b>${num(v.pearls || 0)}</b><small>진주</small></li>
      </ul>
      <button type="button" class="yl-cta ag-go" data-action="reel-open" aria-label="낚시터 들어가기">들어가기</button>
    </div>
  </article>`;
}
export function matchCard(A, art) {
  const w = arcadeWords(A), m = A.data.rewards?.match || {};
  const pic = art?.match?.has('entry') ? '<img class="ag-big-bg" src="/assets/match/entry.webp" alt="" draggable="false" decoding="async">'
    : '<span class="ag-big-bg ag-stage"><span class="gm-mini en">brave</span><span class="gm-mini ko">용감한</span><span class="gm-mini en">calm</span><span class="gm-mini ko">차분한</span><i class="ag-spark"></i></span>';
  return `<article class="ag-big ag-match">
    <div class="ag-big-art" aria-hidden="true">${pic}<span class="ag-big-title"><small>혼자 · 타임어택</small><strong>짝 맞추기</strong><em>영어와 뜻 카드를 3라운드 동안 가장 빨리 지워요</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 기록">
        <li><b>${m.best ? matchTime(m.best) : '—'}</b><small>내 최고</small></li>
        <li><b>${num(m.left ?? 5)}</b><small>오늘 코인 판</small></li>
      </ul>
      <div class="ag-words"><span>게임 단어</span><b class="${w.ok ? 'ok' : 'need'}">${w.picked.length ? `${esc(wordsLabel(A, w.picked))} · ${num(w.n)}단어` : !w.codes.length && noWordsYet(A) ? '새 단어 준비 중' : '아직 안 골랐어요'}</b><button type="button" class="btn small" data-action="arcade-words">바꾸기</button></div>
      <button type="button" class="yl-cta ag-go" data-action="arcade-match" ${w.ok ? '' : 'disabled'}>시작</button>
    </div>
  </article>`;
}
// V13.222 벽 통과: 짝 맞추기처럼 게임 단어(야차전 범위와 같은 저장값)로. 그림은 주문서 64(wall/entry)가 있으면 쓴다.
export function wallCard(A, art) {
  const w = arcadeWords(A), v = A.data.rewards?.wall || {};
  const pic = art?.entry?.has('wall') ? '<img class="ag-big-bg" src="/assets/wall/entry.webp" alt="" draggable="false" decoding="async">'
    : '<span class="ag-big-bg ag-wall-bg"><i class="ag-wall-face">🧱</i><i class="ag-wall-pool"></i></span>';
  return `<article class="ag-big ag-wall">
    <div class="ag-big-art" aria-hidden="true">${pic}<span class="ag-big-title"><small>혼자 · 단어 게임쇼</small><strong>벽 통과</strong><em>다가오는 벽, 맞는 단어 구멍으로 쏙! 틀리면 풀장에 풍덩</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 벽 통과">
        <li><i class="ag-ico">🧱</i><b>${v.best ? num(v.best) : '—'}</b><small>최고 점수</small></li>
        <li><b>${num(v.left ?? 5)}</b><small>오늘 코인 판</small></li>
      </ul>
      <div class="ag-words"><span>게임 단어</span><b class="${w.ok ? 'ok' : 'need'}">${w.picked.length ? `${esc(wordsLabel(A, w.picked))} · ${num(w.n)}단어` : !w.codes.length && noWordsYet(A) ? '새 단어 준비 중' : '아직 안 골랐어요'}</b><button type="button" class="btn small" data-action="arcade-words">바꾸기</button></div>
      <button type="button" class="yl-cta ag-go" data-action="wall-open" ${w.ok ? '' : 'disabled'}>시작</button>
    </div>
  </article>`;
}
// V13.268 스도쿠: 카드 그림은 SVG로 그린다(그림 파일 없음). 힌트에 쓰는 단어는 게임 단어와 같고, 단어가 없어도 할 수 있다.
const SUDOKU_ART = (() => {
  const S = 34, X = 150, Y = 8, cell = (r, c, body) => `<g transform="translate(${X + c * S} ${Y + r * S})">${body}</g>`;
  const digits = [[0, 0, 5], [0, 3, 2], [1, 1, 3], [1, 4, 6], [2, 0, 1], [2, 2, 4], [2, 5, 5], [3, 3, 3], [4, 1, 6]].map(([r, c, d]) => cell(r, c, `<text x="17" y="24" text-anchor="middle">${d}</text>`)).join('');
  const lines = Array.from({ length: 5 }, (_, i) => `<path d="M${X + (i + 1) * S} ${Y}v170M${X} ${Y + (i + 1) * S}h204" stroke-width="${i === 2 ? 3 : 1}"/>`).join('');
  return `<svg class="ag-big-bg ag-sd-bg" viewBox="0 0 368 207" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect x="${X - 6}" y="${Y - 6}" width="216" height="220" rx="16" fill="#fff"/><rect x="${X + 3 * S}" y="${Y + S}" width="${S}" height="${S}" fill="#a7f3d0"/><rect x="${X}" y="${Y + S}" width="204" height="${S}" fill="#d1fae5" opacity=".6"/><g stroke="#0f766e" fill="none">${lines}<path d="M${X} ${Y + 2 * S}h204M${X} ${Y + 4 * S}h204" stroke-width="3"/></g><g fill="#134e4a" font-size="21" font-weight="800">${digits}</g><g transform="translate(24 30) rotate(-10 50 40)"><rect width="84" height="84" rx="22" fill="#fbbf24"/><text x="42" y="60" text-anchor="middle" fill="#713f12" font-size="52" font-weight="800">9</text></g></svg>`;
})();
export function sudokuCard(A) {
  const w = arcadeWords(A), v = A.data.rewards?.sudoku || {}, d = v.daily || {}, on = d.live || v.free;
  const daily = d.done ? `오늘의 스도쿠 완료 ${sudokuTime(d.done.ms)}` : d.live ? '오늘의 스도쿠 푸는 중' : '오늘의 스도쿠 아직!';
  return `<article class="ag-big ag-sudoku">
    <div class="ag-big-art" aria-hidden="true">${SUDOKU_ART}<span class="ag-big-title"><small>혼자 · 숫자 퍼즐</small><strong>스도쿠</strong><em>다 채우면 판이 내 펫 그림으로! 막히면 단어로 힌트를 받아요</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 스도쿠">
        <li><b>${num(v.games || 0)}</b><small>푼 판</small></li>
        <li><b>${num(v.left ?? 3)}</b><small>오늘 코인 판</small></li>
      </ul>
      <p class="ag-note">${daily}</p>
      <div class="ag-words"><span>힌트 단어</span><b class="${w.ok ? 'ok' : 'need'}">${w.picked.length ? `${esc(wordsLabel(A, w.picked))} · ${num(w.n)}단어` : w.codes.length ? '아직 안 골랐어요' : '단어 준비 중'}</b>${w.codes.length ? '<button type="button" class="btn small" data-action="arcade-words">바꾸기</button>' : ''}</div>
      <button type="button" class="yl-cta ag-go" data-action="sudoku-open" aria-label="스도쿠 들어가기">${on ? '이어서 하기' : '들어가기'}</button>
    </div>
  </article>`;
}
// V13.225 펫 아레나 2: 내 펫 3마리를 직접 조종하는 팀 대전. 코인 판 입장권은 단어 연습 · 출석으로. 그림은 주문서 65(arena/entry)가 있으면 쓴다.
export function arenaCard(A, art) {
  const v = A.data.rewards?.arena || {};
  const ready = (A.data.stats?.pets || []).filter(x => Number(x.form) >= 1).length;
  const pic = art?.entry?.has('arena') ? '<img class="ag-big-bg" src="/assets/arena/entry.webp" alt="" draggable="false" decoding="async">'
    : '<span class="ag-big-bg ag-arena-bg"><i class="ag-arena-face">VS</i></span>';
  return `<article class="ag-big ag-arena">
    <div class="ag-big-art" aria-hidden="true">${pic}<span class="ag-big-title"><small>3 대 3 · 펫 대전</small><strong>펫 아레나</strong><em>내 펫을 직접 조종! 스킬 · 회피 · 필살기</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 펫 아레나">
        <li><i class="ag-ico">🏆</i><b>${num(v.wins || 0)}</b><small>승리</small></li>
        <li><i class="ag-ico">🎟️</i><b>${num(v.tickets || 0)}</b><small>입장권</small></li>
        <li><b>${num(v.left ?? 5)}</b><small>오늘 코인 판</small></li>
      </ul>
      <p class="ag-note">단어 연습을 끝까지 풀면 입장권 1장(하루 3장) · 출석 1장</p>
      <button type="button" class="yl-cta ag-go" data-action="arena-open" ${ready ? '' : 'disabled'}>${ready ? '시작' : '펫을 먼저 키워 주세요'}</button>
    </div>
  </article>`;
}
// V13.162 몬스터 사냥(처음 이름 펫 사냥): 낚시터 · 짝 맞추기처럼 그림 카드. 그림은 HUNT_ART(hunt.js)의 'entry'(주문서 34)가 있으면 쓴다.
const huntArt = (art, name, fallback) => art?.hunt?.has(name) ? `<img class="ag-ico" src="/assets/hunt/${name}.webp" alt="" draggable="false">` : fallback;
export function huntCard(A, art) {
  const v = A.data.rewards?.hunt || {};
  const pic = art?.hunt?.has('entry') ? '<img class="ag-big-bg" src="/assets/hunt/entry.webp" alt="" draggable="false" decoding="async">'
    : '<span class="ag-big-bg ag-meadow"><i class="ag-hunt-sun"></i><i class="ag-hunt-hill"></i><i class="ag-hunt-pet"></i><i class="ag-hunt-ring"></i><i class="ag-hunt-ball"><b></b></i><i class="ag-hunt-grass"></i></span>';
  return `<article class="ag-big ag-hunt">
    <div class="ag-big-art" aria-hidden="true">${pic}<span class="ag-big-title"><small>공 던져 잡기</small><strong>몬스터 사냥</strong><em>지도 위 야생 몬스터를 잡아 별조각으로 바꾸고, 가끔 펫도 만나요</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 공">
        <li>${huntArt(art, 'ball-basic', '<i class="ag-ico">🟢</i>')}<b>${num(Number(v.basic || 0) + Number(v.good || 0) + Number(v.gold || 0))}</b><small>공</small></li>
        <li><i class="ag-ico">✦</i><b>${num(v.stars || 0)}</b><small>별조각</small></li>
        <li><i class="ag-ico">📖</i><b>${num(v.kinds || 0)}/${num(v.all || 34)}</b><small>도감</small></li>
      </ul>
      <button type="button" class="yl-cta ag-go" data-action="hunt-open" aria-label="몬스터 사냥 들어가기">들어가기</button>
    </div>
  </article>`;
}
// V13.180 인형뽑기: 몬스터 사냥 옆 그림 카드. 그림(주문서 44 claw/entry)이 있으면 쓴다. 그림 게이트(clawOpen)가 닫혀 있으면 '곧 열려요'.
export function clawCard(A, art) {
  const v = A.data.rewards?.claw || {}, open = v.open ?? clawOpen();
  const pic = art?.claw?.has('entry') ? '<img class="ag-big-bg" src="/assets/claw/entry.webp" alt="" draggable="false" decoding="async">'
    : '<span class="ag-big-bg ag-clawbox"><i class="ag-claw-glass"></i><i class="ag-claw-toy">🧸</i></span>';
  const ticketIco = art?.claw?.has('icon-ticket') ? '<img class="ag-ico" src="/assets/claw/icon-ticket.webp" alt="" draggable="false">' : '<i class="ag-ico">🎟️</i>';
  return `<article class="ag-big ag-claw${open ? '' : ' soon'}">
    <div class="ag-big-art" aria-hidden="true">${pic}<span class="ag-big-title"><small>집게로 쏙</small><strong>인형뽑기</strong><em>공부로 받은 집게권으로 열두 띠 인형을 뽑아 도감을 채워요</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 인형뽑기">
        <li>${ticketIco}<b>${num(v.tickets || 0)}</b><small>집게권</small></li>
        <li><i class="ag-ico">🧸</i><b>${num(v.kinds || 0)}/${num(v.all || 12)}</b><small>도감</small></li>
        <li>${coin()}<b>${num(v.coin_today || 0)}/${num(v.coin_daily || CLAW.COIN_DAILY)}</b><small>오늘 코인</small></li>
      </ul>
      <button type="button" class="yl-cta ag-go" data-action="claw-open" aria-label="인형뽑기 들어가기" ${open ? '' : 'disabled'}>${open ? '들어가기' : '곧 열려요'}</button>
    </div>
  </article>`;
}
// V13.180 10초 맞추기: 그림 없이 코드로 그린 카드(빨간 LED 숫자판 + 입체 빨간 버튼). V13.210: 그림 63(timing/entry)이 들어오면 그 그림.
export function timingCard(A, art) {
  const v = A.data.rewards?.timing || {}, best = v.best ?? null;
  return `<article class="ag-big ag-timing">
    <div class="ag-big-art" aria-hidden="true">${art?.entry?.has('timing') ? '<img class="ag-big-bg" src="/assets/timing/entry.webp" alt="" draggable="false" decoding="async">' : '<span class="ag-big-bg ag-tm-bg"><span class="ag-tm-led"><b>10</b><i>:</i><b>00</b></span><span class="ag-tm-btn"><i></i></span></span>'}<span class="ag-big-title"><small>혼자 · 감각 게임</small><strong>10초 맞추기</strong><em>숫자가 사라지면 속으로 세어 딱 10초에 버튼! 딱 10.00이면 100코인</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 10초 맞추기">
        <li><i class="ag-ico">⏱</i><b>${v.left ?? 3}</b><small>오늘 판</small></li>
        <li><i class="ag-ico">🎯</i><b>${best == null ? '—' : `±${(best / 1000).toFixed(2)}`}</b><small>내 최고</small></li>
        <li><i class="ag-ico">🔥</i><b>${v.streak_best || 0}</b><small>연속 완벽</small></li>
      </ul>
      ${v.daily ? `<p class="ag-tm-daily${v.daily.left ? '' : ' done'}">🎯 오늘의 챌린지 <b>${(v.daily.target / 1000).toFixed(2)}초</b>${v.daily.left ? ' · 도전 가능' : ' · 완료'}</p>` : ''}
      <button type="button" class="yl-cta ag-go" data-action="timing-open" aria-label="10초 맞추기 들어가기">들어가기</button>
    </div>
  </article>`;
}
// V13.241 펫 대행진: 코드로 그린 카드(하늘 다리 · 정령 무리). 그림 74(runner/entry)가 들어오면 그 그림.
// V13.243 놀이터 카드 칩: 오늘의 도전 · 반 보스 HP · 받을 보상(첫 화면 요약 숫자만, 요청 없음)
function runnerMetaChips(v) {
  const r = v.raid, d = v.daily;
  if (!r || !d) return '';
  const chips = [r.claim ? `<li class="hot">반 보스 보상 +${num(r.claim)}</li>` : '', d.best ? '' : '<li>오늘의 도전 아직!</li>', `<li>반 보스 ${r.killed ? '격파!' : `HP ${100 - Math.min(100, r.pct | 0)}%`}</li>`].filter(Boolean);
  return `<ul class="ag-rn-meta" aria-label="오늘 할 것">${chips.join('')}</ul>`;
}
export function runnerCard(A, art) {
  const v = A.data.rewards?.runner || {}, has = art?.entry?.has?.('runner');   // v13.243 입구 그림(public/assets/runner/entry.webp)은 ENTRY_ART로(다른 게임과 같게)
  return `<article class="ag-big ag-runner">
    <div class="ag-big-art" aria-hidden="true">${has ? '<img class="ag-big-bg" src="/assets/runner/entry.webp" alt="" draggable="false" decoding="async">' : '<span class="ag-big-bg ag-rn-bg"><i class="ag-rn-road"></i><i class="ag-rn-gate g"><b>×2</b></i><i class="ag-rn-gate b"><b>−5</b></i><i class="ag-rn-crowd"></i><i class="ag-rn-castle"></i></span>'}<span class="ag-big-title"><small>혼자 · 액션 게임</small><strong>펫 대행진</strong><em>정령 무리를 불려 바위를 깨고, 갇힌 내 펫을 구해 성을 무너뜨려요</em></span></div>
    <div class="ag-big-body">
      <ul class="ag-stats" aria-label="내 펫 대행진">
        <li><i class="ag-ico">⭐</i><b>${num(v.total || 0)}</b><small>별</small></li>
        <li><i class="ag-ico">🏰</i><b>${num(v.st || 0)}</b><small>스테이지</small></li>
        <li>${coin()}<b>${num(v.coin_today || 0)}/${num(v.coin_daily || 40)}</b><small>오늘 코인</small></li>
      </ul>
      ${runnerMetaChips(v)}
      <button type="button" class="yl-cta ag-go" data-action="runner-open" aria-label="펫 대행진 들어가기">들어가기</button>
    </div>
  </article>`;
}
export function gamesSection(A, art) {
  return `<section class="ag-group" aria-label="게임"><h2 class="ag-head">게임</h2>
    ${reelCard(A, art)}
    ${matchCard(A, art)}
    ${wallCard(A, art)}
    ${sudokuCard(A)}
    ${arenaCard(A, art)}
    ${huntCard(A, art)}
    ${clawCard(A, art)}
    ${timingCard(A, art)}
    ${runnerCard(A, art)}
  </section>
  <h2 class="ag-head">상점 · 뽑기</h2>`;
}
// 교실 게임 참가: 놀이터 맨 아래 한 줄(번호 4자리 + 들어가기).
export function partyRow() {
  return `<section class="ag-party" aria-label="교실 게임 참가">
    <span class="ag-party-copy"><b>교실 게임 참가</b><small>TV에 나온 번호 4자리</small></span>
    <form class="ag-join"><input id="gm-code" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0000" aria-label="방 번호 4자리"><button type="button" class="yl-cta" data-action="arcade-party">들어가기</button></form>
  </section>`;
}

// 게임 단어 고르기 창(야차전 '단어 범위'와 같은 저장값). 닫으면 onDone으로 놀이터를 다시 그린다.
export function openWordsSheet(A, onDone) {
  const { codes, counts } = arcadeWords(A);
  if (!codes.length) { toast(noWordsYet(A) ? `${A.data.profile.class_name || ''} 새 단어 준비 중이에요. 단어가 올라오면 고를 수 있어요.` : '고를 수 있는 단어 범위가 없어요.'); return; } // V13.249
  const ranges = new Set(arcadeWords(A).picked);
  const groups = periodGroups(A, codes), tabbed = !!groups[0].period;
  let period = tabbed ? (groups.find(group => group.codes.some(code => ranges.has(code))) || groups[0]).period : null;
  const total = () => [...ranges].reduce((n, c) => n + (counts.get(c) || 0), 0);
  const draw = () => {
    const shown = tabbed ? groups.find(group => group.period === period).codes : codes, ok = ranges.size && total() >= GAME_WORDS_MIN;
    return `<div class="rs-head"><h2>${uiArt('study-vocab', 'rs-art')}게임 단어</h2></div>
      ${tabbed ? `<div class="ya-seg" role="group" aria-label="시험 구분">${groups.map(group => `<button type="button" data-rs-period="${group.period}" class="${period === group.period ? 'on' : ''}" aria-pressed="${period === group.period}">${esc(group.label)}</button>`).join('')}</div>` : ''}
      <div class="rs-codes">${shown.map(code => `<button type="button" data-rs-code="${esc(code)}" class="${ranges.has(code) ? 'on' : ''}" aria-pressed="${ranges.has(code)}"><b>${esc(rangeLabel(A.data.profile.school, code))}</b><small>${num(counts.get(code) || 0)}단어</small></button>`).join('')}</div>
      <button type="button" class="yl-cta" data-rs-done ${ok ? '' : 'disabled'}>${ok ? `${esc(wordsLabel(A, codes.filter(code => ranges.has(code))))} · ${num(total())}단어로 하기` : `${num(total())}단어 · ${GAME_WORDS_MIN}단어 이상 골라 주세요`}</button>`;
  };
  const sheet = openSheet(draw(), '게임 단어', { className: 'rs-sheet', onClose: onDone });
  const redraw = focus => { sheet.set(draw()); if (focus) sheet.box.querySelector(focus)?.focus(); };
  sheet.box.addEventListener('click', event => {
    const periodButton = event.target.closest('[data-rs-period]');
    if (periodButton) { period = periodButton.dataset.rsPeriod; return redraw(`[data-rs-period="${period}"]`); }
    const codeButton = event.target.closest('[data-rs-code]');
    if (codeButton) {
      const code = codeButton.dataset.rsCode;
      ranges.has(code) ? ranges.delete(code) : ranges.add(code);
      writePref(rangesKey(A), JSON.stringify([...ranges]));
      return redraw(`[data-rs-code="${CSS.escape(code)}"]`);
    }
    if (event.target.closest('[data-rs-done]')) sheet.close();
  });
}

export function partyCode() {
  const code = (document.getElementById('gm-code')?.value || '').replace(/\D/g, '').slice(0, 4);
  if (code.length !== 4) { toast('TV에 나온 번호 4자리를 넣어 주세요.'); return null; }
  return code;
}
