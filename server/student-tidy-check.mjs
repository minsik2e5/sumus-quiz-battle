// V13.251 학생 화면 정리 검사 (지금 디자인 그대로, 지적된 곳만):
// 1. 학생 화면에 영어 작은 꼬리표(LEARNING · VOCAB · GRAMMAR · PLAYGROUND · SHOP · COIN CAPSULE · MY SUMUS …)가 다시 생기지 않는다.
// 2. 단어 학습 범위 고르기는 어느 학교든(단원고 · 단원고2 · 선부고 · 강서고 · 원일중 · 단원중 · 예비고1) 보이는 고르기 줄이 두 겹 이하.
// 3. 학습 카드에 진도 한 줄 · 야차전 위쪽 카드는 대결 탭만 크게 · 놀이터 코인 줄/오늘 남은 판은 첫 화면 한 곳 · 랭킹 기간 칩 · 나 메뉴 하나.
// 화면만 바뀌고 서버 · 규칙 · 데이터는 그대로다(고른 결과는 기존 A.rangePeriod · A.memorizeRangeType · A.memorizeRange).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service } from './service.mjs';
import { studentPage, vocabRangeChoices, studyHubProgress } from '../public/modules/student.js';
import { playgroundHtml } from '../public/modules/playground-menu.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

// 영어 꼬리표로 보이는 것: 태그 사이의 대문자 영어 낱말(3글자 이상). 남겨 두는 것만 적는다.
//   SUMUS · VOCA: 왼쪽 위 앱 이름 로고 · MAX: 펫 카드 최고 단계 왕관(그림 일부) · PASS: 시험 화면의 넘기기 버튼 이름
//   MYTHIC · JACKPOT: 신화 펫 · 3배 당첨 뽑기 연출, START: 야바위 게임판 안 시작 버튼(퀄리티 높게 지정한 연출 · 게임 화면 안은 건드리지 않음)
const KEEP = new Set(['SUMUS', 'VOCA', 'SUMUS VOCA', 'MAX', 'PASS', 'MYTHIC', 'JACKPOT', 'START']);
export const englishLabels = html => [...String(html).matchAll(/>\s*([A-Z][A-Z0-9 &·'!-]{2,}?)\s*</g)].map(m => m[1].trim()).filter(word => /[A-Z]{3}/.test(word) && !KEEP.has(word));

// 학생 화면 모듈(게임 화면 안 · 선생님 · TV 화면은 빼고). 게임 안 글자(COMBO · FEVER · READY …)는 연출이라 그대로 둔다.
const STUDENT_FILES = ['../public/modules/student.js', '../public/modules/playground-menu.js', '../public/modules/arcade.js', '../public/modules/petbook.js', '../public/modules/titles-ui.js',
  '../public/modules/lucky.js', '../public/modules/rps.js', '../public/modules/yabawi.js', '../public/modules/stocks.js', '../public/modules/arena-rank-ui.js', '../public/modules/league-ui.js',
  '../public/modules/streak-guard-ui.js', '../public/modules/reward-events-ui.js', '../public/modules/timing-daily-ui.js', '../public/modules/word-minigame-ui.js', '../public/modules/tournament-ui.js'];

const STUDENTS = [
  ['tidy-dh', '단원고', 'danwon-high', 'high', '고1A'],
  ['tidy-dh2', '단원고2', 'danwon-high-2', 'high', '고2'],
  ['tidy-sb', '선부고', 'seonbu-high', 'high', '고1A'],
  ['tidy-gs', '강서고', 'gangseo-high', 'high', '고1A'],
  ['tidy-wm', '원일중', 'wonil-middle', 'middle', '중2'],
  ['tidy-dm', '단원중', 'danwon-middle', 'middle', '중2'],
  ['tidy-pre', '원일중', 'wonil-middle', 'middle', '예비고1']
];

// 보이는 고르기 줄 수: 접힌 범위 줄(펼치면 그 안의 줄들) + 접히지 않은 20개 묶음 칸 줄.
export function vocabPickerRows(html) {
  const details = html.match(/<details class="vr-pick-v13251[^"]*"[^>]*>([\s\S]*?)<\/details>/);
  const open = details && /<details class="vr-pick-v13251[^"]*"[^>]*\sopen[\s>]/.test(details[0]);
  const inside = details ? details[1] : '';
  const rest = details ? html.replace(details[0], '') : html;
  const rows = [];
  if (/vr-pick-v13251/.test(html)) rows.push('범위 줄');
  if (open) {
    if (/vr-combos-v13251/.test(inside)) rows.push('시험·종류 칩');
    if (/memorize-range-strip/.test(inside)) rows.push('범위 칩');
  } else if (/hp-tiles-v13127/.test(rest)) rows.push('20개 묶음');
  if (/memorize-range-strip/.test(rest)) rows.push('범위 칩(바깥)');
  if (/data-memorize-period|memorize-source-tabs/.test(html)) rows.push('예전 시험/종류 탭');
  return { rows, open: Boolean(open) };
}

export async function runStudentTidyChecks(assert) {
  /* ---------- 1. 영어 꼬리표: 소스 ---------- */
  for (const file of STUDENT_FILES) {
    const text = source(file).replace(/\/\/.*$/gm, '');
    const found = englishLabels(text);
    assert(!found.length, `V13.251 학생 화면에 영어 꼬리표가 없다: ${file.replace('../public/', '')} ${found.slice(0, 5).join(', ')}`);
    assert(!/premium-eyebrow">[A-Z]|class="eyebrow">[A-Z]|class="pill[^"]*">[A-Z]{3}|<small>[A-Z]{3}/.test(text), `V13.251 eyebrow · pill · 카드 머리 small에 영어가 없다: ${file.replace('../public/', '')}`);
  }
  const pg = source('../public/modules/playground-menu.js');
  assert(!/(heading|subhead|top)\('[A-Z]/.test(pg), 'V13.251 놀이터 제목 줄에 영어 꼬리표(PLAYGROUND · ARCADE · SHOP …)를 넘기지 않는다');
  const app = source('../public/app.js');
  assert(!/auth-title-v1327"><span>[A-Z]/.test(app) && !app.includes('JOIN SUMUS'), 'V13.251 로그인 · 가입 화면의 STUDENT · TEACHER · JOIN SUMUS 꼬리표를 뺐다(로고 SUMUS VOCA는 그대로)');
  assert(englishLabels('<b>LEARNING</b><span>VOCA</span><small>SHOP</small>').join() === 'LEARNING,SHOP', 'V13.251 영어 꼬리표 찾기가 로고(VOCA)는 두고 LEARNING · SHOP은 찾는다');

  /* ---------- 학교마다 학생 화면을 그려 본다 ---------- */
  const css = source('../public/app.bundle.css');
  const hadMatchMedia = 'matchMedia' in globalThis;
  if (!hadMatchMedia) globalThis.matchMedia = () => ({ matches: false }); // 나 화면의 앱 설치 · 알림 안내가 브라우저 기능을 묻는다(Node에는 없음). 끝나면 지운다.
  try {
  const state = emptyState(), hash = await passwordHash('QaTidy1!');
  for (const [id, school, schoolId, division, cls] of STUDENTS) state.profiles.push({ id, username: id, display_name: '정리', role: 'student', active: true, class_name: cls, school_id: schoolId, school, division, password_hash: hash, pets: [{ key: 'cat', first: true }], pet_key: 'cat' });
  assert(css.includes('.vr-pick-v13251[open] ~ .hp-card-v13127{display:none}'), 'V13.251 범위 줄을 펼친 동안에는 20개 묶음 카드가 숨는다(보이는 고르기 줄은 두 겹 이하)');
  assert(css.includes('.yl-hero h1 span{word-break:keep-all'), 'V13.251 "나비와 출전 준비!"는 낱말 단위로 줄을 바꾼다("준 / 비!"로 끊기지 않음)');
  for (const [id, school, , division, cls] of STUDENTS) {
    const token = (await service(state, 'POST', '/login', { username: id, password: 'QaTidy1!', division }, null))._cookie;
    const boot = await service(state, 'GET', '/bootstrap', {}, token);
    const A = { data: boot, tab: 'practice', school: boot.profile.school || school, ranges: {}, mode: 'write_meaning', target: 30, role: 'student', division, studyView: 'hub', memorizeFilter: 'all', memorizeShowAll: false, memorizeRange: '', memStars: [], memRevealed: [] };
    const who = `${school} ${cls}`;
    // 학습 첫 화면: 진도 한 줄, 영어 꼬리표 없음
    const hub = studentPage(A);
    assert(!englishLabels(hub).length && (hub.match(/study-hub-progress/g) || []).length >= 2, `V13.251 ${who} 학습 카드: 영어 꼬리표 대신 진도 한 줄 (${englishLabels(hub).join(', ')})`);
    const line = studyHubProgress(A);
    assert(line.vocab && line.grammar && !/undefined|NaN/.test(Object.values(line).join()), `V13.251 ${who} 학습 카드 진도 줄이 비거나 깨지지 않는다: ${JSON.stringify(line)}`);
    // 단어 학습: 접힌 상태 · 펼친 상태 모두 두 겹 이하, 모든 범위를 고를 수 있다
    A.studyView = 'vocab';
    const closed = studentPage(A), c = vocabPickerRows(closed);
    assert(c.rows.length <= 2 && !c.rows.some(r => /바깥|예전/.test(r)), `V13.251 ${who} 단어 학습: 보이는 고르기 줄 ${c.rows.length}겹(${c.rows.join(' → ')})`);
    assert(!englishLabels(closed).length, `V13.251 ${who} 단어 학습에 영어 꼬리표가 없다: ${englishLabels(closed).join(', ')}`);
    const choice = vocabRangeChoices(A);
    const reachable = new Set(choice.combos.length ? choice.combos.flatMap(x => x.codes) : choice.codes);
    const all = [...new Set(boot.books.flatMap(book => book.words || []).map(word => String(word.range_code)))];
    assert(all.every(code => reachable.has(code)), `V13.251 ${who} 단어 학습: 모든 범위(${all.length}개)를 칩으로 고를 수 있다`);
    if (all.length) {
      A.vocabPickOpen = true;
      const opened = studentPage(A), o = vocabPickerRows(opened);
      // 펼치면 [시험·종류 칩 → 범위 칩] 두 겹이고, 묶음 카드는 CSS로 숨는다(위에서 확인).
      assert(!/details/.test(closed.match(/data-vocab-range-pick[^>]*/)?.[0] || '') || o.open, `V13.251 ${who} 범위 줄을 펼칠 수 있다`);
      assert(o.rows.filter(r => r !== '범위 줄').length <= 2 && !o.rows.some(r => /바깥|예전/.test(r)), `V13.251 ${who} 범위 줄을 펼쳐도 고르기 칩은 두 겹 이하(${o.rows.join(' → ')})`);
      A.vocabPickOpen = false;
      // 칩 하나를 골라도 화면이 깨지지 않고 그 범위의 묶음이 나온다(서버 요청 없음).
      for (const code of all.slice(0, 4)) {
        A.memorizeRange = code;
        const combo = choice.combos.find(x => x.codes.includes(code));
        if (combo) { A.rangePeriod = combo.period || A.rangePeriod; A.memorizeRangeType = combo.type; }
        const html = studentPage(A);
        assert(vocabRangeChoices(A).active === code && html.includes('data-vocab-range-pick'), `V13.251 ${who} ${code} 범위를 고르면 그 범위가 열린다`);
      }
    }
    // 나: 같은 곳으로 가는 길은 한 번만
    A.tab = 'me';
    const me = studentPage(A);
    for (const go of ['studio', 'ranking', 'titles', 'petbook', 'records']) assert((me.match(new RegExp(`data-go="${go}"`, 'g')) || []).length === 1, `V13.251 ${who} 나 화면: ${go}로 가는 버튼은 하나`);
    assert(!me.includes('me-tiles-v1368') && me.includes('me-menu-one-v13251') && !englishLabels(me).length, `V13.251 ${who} 나 화면은 메뉴 하나(큰 카드 4개를 메뉴에 합침), 영어 꼬리표 없음`);
    // 랭킹: 기간은 칩, 학년 · 기준은 접힌 줄 안
    A.tab = 'ranking';
    const rank = studentPage(A);
    assert(rank.includes('data-rank-period="week"') && rank.includes('data-rank-period="all"') && !rank.includes('data-rank-period-select')
      && /<details class="rank-more-v13251[\s\S]*data-rank-scope-select[\s\S]*data-rank-mode-select[\s\S]*<\/details>/.test(rank), `V13.251 ${who} 랭킹: 이번 주 · 통합 칩 + 접힌 학년 · 기준`);
  }

  } finally { if (!hadMatchMedia) delete globalThis.matchMedia; }

  /* ---------- 놀이터: 코인 줄 · 오늘 남은 판은 첫 화면 한 곳 ---------- */
  const A = { data: { rewards: { match: { left: 5 }, wall: { left: 5 }, lucky: { left: 5 }, rps: { left: 5 } }, stats: { points_balance: 950 } } };
  const o = { balance: 950, yabawi: false, art: new Set(), games: () => '<i data-games></i>', party: () => '', rps: () => '', yabawiGame: () => '', market: () => '', shop: () => '<i data-shop></i>', collection: () => '' };
  const hubHtml = playgroundHtml(A, { view: 'hub' }, o);
  assert(hubHtml.includes('arcade-wallet') && hubHtml.includes('pg-today') && !englishLabels(hubHtml).length, 'V13.251 놀이터 첫 화면 위쪽에 코인 줄 · 오늘 남은 판 카드(영어 꼬리표 없음)');
  for (const view of ['arcade', 'tajja', 'shop', 'records', 'rps']) {
    const html = playgroundHtml(A, { view }, o);
    assert(!html.includes('arcade-wallet') && !html.includes('pg-today') && !englishLabels(html).length, `V13.251 놀이터 ${view} 화면에는 코인 줄 · 오늘 남은 판 카드가 다시 나오지 않는다`);
  }
  assert(playgroundHtml(A, { view: 'arcade' }, o).includes('오늘 13판'), 'V13.251 미니게임 제목 줄 오른쪽에 그 화면 게임만 센 "오늘 n판"');
  const arcade = source('../public/modules/arcade.js');
  assert(arcade.includes('egg-stand flat-v13251') && !arcade.includes('egg-stand-wallet') && css.includes('.egg-stand.flat-v13251{'), 'V13.251 알 상점은 한 겹(바깥 초록 카드 · 두 번째 코인 표시 없음)');
  assert(css.includes('.lk-card .lk-legend-status,.lk-card .lk-epic-status{'), 'V13.251 코인 뽑기 카드 안의 흰 상자를 줄로 바꿨다(카드 안 카드 한 겹)');

  /* ---------- 야차전: 위쪽 카드는 대결 탭에서만 크게 ---------- */
  const battle = source('../public/modules/battle.js');
  assert(battle.includes("yl-hero${tab === 'play' ? '' : ' yl-hero-slim'}") && css.includes('.yl-hero.yl-hero-slim{'), 'V13.251 야차전 몬스터 · 던전 · 기록 탭의 위쪽 카드는 작은 한 줄');
}
