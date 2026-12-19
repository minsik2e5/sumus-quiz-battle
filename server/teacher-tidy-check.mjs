// V13.252 선생님 화면 정리 검사(npm run check).
//   1. 탭 4개(오늘 · 학생 · 결과 · 단어), 폰 아래 탭 글자는 한 줄, 펫 도감은 더보기 · 만들기 기능은 "만들기" 메뉴 하나.
//   2. 위쪽 한 줄: 보는 범위 칩(전체 · 중등 학교 · 고등 학교), 학교를 고르면 반 칩, 중등/고등 스위치 없음. 다른 부 학교도 칩 하나로 간다.
//   3. 전체 보기 숫자 = 학교별 합, 학교 줄 = 그 학교를 고른 화면의 숫자(같은 기준).
//   4. 전체 보기는 보기 전용 GET(/api/teacher/overview) + 1분 캐시, 상태를 바꾸지 않고, 예산(KB) 안. 선생님 첫 화면도 400KB 안.
//   5. 이모지 · 영어 라벨 없음, 화면마다 큰 버튼은 하나, 빈 안내는 한 줄.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { service } from './service.mjs';
import { hashToken } from './auth.mjs';
import { teacherHomeState } from './teacher-home-check.mjs';
import { RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { OVERVIEW_CACHE_MS, clearOverviewCache } from './teacher-overview.mjs';
import { READ_POSTS, VIEW_POSTS } from './mutation-coordinator.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const kb = value => JSON.stringify(value).length / 1024;
const DAY = 86400000;
const EMOJI = /\p{Extended_Pictographic}/u;

// 선생님 화면 모듈은 브라우저용이라 잠깐 필요한 것만 흉내 내서 불러오고, 끝나면 되돌린다.
async function withBrowserStubs(run) {
  const keys = ['document', 'window', 'localStorage', 'matchMedia', 'fetch'];
  const saved = Object.fromEntries(keys.map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const noop = () => {};
  const stub = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  if (typeof globalThis.document === 'undefined') stub('document', { addEventListener: noop, getElementById: () => ({}), querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, setAttribute: noop, appendChild: noop }), documentElement: { style: {} }, head: { appendChild: noop }, body: {} });
  if (typeof globalThis.window === 'undefined') stub('window', globalThis);
  stub('localStorage', { getItem: () => null, setItem: noop, removeItem: noop });
  if (typeof globalThis.matchMedia === 'undefined') stub('matchMedia', () => ({ matches: false, addEventListener: noop }));
  try { return await run(stub); }
  finally { for (const k of keys) { if (saved[k]) Object.defineProperty(globalThis, k, saved[k]); else delete globalThis[k]; } }
}

// 운영 크기 상태(강서고 44명) + 맡은 학교 전체(중등 + 고등) 선생님 + 원일중 · 단원고 학생.
export function tidyState(now) {
  const state = teacherHomeState(now);
  const allIds = state.schools.filter(s => s.active !== false).map(s => s.id);
  state.profiles.push(
    { id: 'tt-all', username: 'tt_all', display_name: '전체 선생님', role: 'teacher', active: true, password_hash: 'x', school_ids: allIds, division_ids: ['middle', 'high'], active_division: 'high', active_school_id: 'gangseo-high', created_at: now },
    { id: 'tt-high', username: 'tt_high', display_name: '고등 선생님', role: 'teacher', active: true, password_hash: 'x', school_ids: allIds, division_ids: ['high'], active_division: 'high', active_school_id: 'gangseo-high', created_at: now },
    { id: 'tt-w1', username: 'tt_w1', display_name: '원일 하나', role: 'student', active: true, password_hash: 'x', class_name: '중3', school_id: 'wonil-middle', school: '원일중', division: 'middle', self_signup: true, created_at: now - DAY },
    { id: 'tt-w2', username: 'tt_w2', display_name: '원일 둘', role: 'student', active: true, password_hash: 'x', class_name: '중2', school_id: 'wonil-middle', school: '원일중', division: 'middle', created_at: now - 30 * DAY },
    { id: 'tt-w3', username: 'tt_w3', display_name: '원일 셋', role: 'student', active: false, password_hash: 'x', class_name: '중2', school_id: 'wonil-middle', school: '원일중', division: 'middle', created_at: now - 30 * DAY },
    { id: 'tt-sb', username: 'tt_sb', display_name: '선부 쉼', role: 'student', active: true, password_hash: 'x', class_name: '고1B', school_id: 'seonbu-high', school: '선부고', division: 'high', created_at: now - 30 * DAY },
    { id: 'tt-wpv', username: 'tt_wpv', display_name: '미리보기', role: 'student', active: true, password_hash: 'x', class_name: '중2', school_id: 'wonil-middle', school: '원일중', division: 'middle', preview_owner_id: 'tt-all', created_at: now }
  );
  const mid = { division: 'middle', school_id: 'wonil-middle', school: '원일중', total: 20, correct: 12, xp: 20, range_codes: ['1'], mode: 'write_meaning' };
  state.sessions.push(
    { ...mid, id: 'tt-s1', student_id: 'tt-w1', created_at: now - 60000, score: 60 },
    { ...mid, id: 'tt-s2', student_id: 'tt-w1', created_at: now - 50000, score: 80, correct: 16, run_mode: 'test', ended_at: now - 40000 },
    { ...mid, id: 'tt-s3', student_id: 'tt-w2', created_at: now - 2 * DAY, score: 50, correct: 10 },
    { ...mid, id: 'tt-s4', student_id: 'tt-wpv', created_at: now - 1000 }
  );
  state.meaningDisputes.push({ id: 'tt-d1', status: 'pending', school_id: 'wonil-middle', division: 'middle', student_id: 'tt-w2', word_id: 'w', answer: 'a', answer_normalized: 'a', word: 'apple', meaning: '사과', created_at: now - 1000 });
  for (const [id, token] of [['tt-all', 'tt-all-token'], ['tt-high', 'tt-high-token']]) state.tokens.push({ hash: hashToken(token), user_id: id, expires_at: now + DAY });
  return state;
}

export async function runTeacherTidyChecks(assert, expectStatus) {
  const now = Date.now();
  const state = tidyState(now);
  const teacherSrc = source('../public/modules/teacher.js'), appSrc = source('../public/app.js'), css = source('../public/v13252.css') + source('../public/v13259.css'), service_ = source('./service.mjs');

  /* ---------- 서버: 전체 보기 요약 ---------- */
  clearOverviewCache();
  const before = JSON.stringify(state);
  const t0 = performance.now();
  const ov = await service(state, 'GET', '/teacher/overview', {}, 'tt-all-token');
  const firstMs = performance.now() - t0;
  const t1 = performance.now();
  const again = await service(state, 'GET', '/teacher/overview', {}, 'tt-all-token');
  const cachedMs = performance.now() - t1;
  assert(JSON.stringify(state) === before, 'V13.252 전체 보기(GET /teacher/overview)는 상태를 바꾸지 않는다');
  assert(ov.schools.map(s => s.id).join() === 'wonil-middle,danwon-middle,danwon-high,danwon-high-2,seonbu-high,gangseo-high', 'V13.252 전체 보기는 맡은 모든 학교(중등 먼저 · 학교 순서)를 한 줄씩');
  for (const key of ['students', 'today', 'week_correct', 'disputes', 'signups', 'tests']) {
    assert(ov.totals[key] === ov.schools.reduce((n, s) => n + s[key], 0), `V13.252 전체 보기 숫자 = 학교별 합 (${key} ${ov.totals[key]})`);
  }
  const wonil = ov.schools.find(s => s.id === 'wonil-middle');
  assert(wonil.students === 2 && wonil.today === 1 && wonil.disputes === 1 && wonil.signups === 1 && wonil.tests === 1 && wonil.week_correct >= 28, 'V13.252 원일중 줄: 활성 학생 2(일시 중지 · 미리보기 제외) · 오늘 1 · 이의제기 1 · 새 가입 1 · 오늘 끝난 시험 1');
  assert(!ov.students.some(r => r.id === 'tt-wpv') && ov.students.some(r => r.id === 'tt-w3' && !r.active) && ov.students.every(r => r.school_id && 'class_name' in r && !('password_hash' in r) && !('pets' in r)), 'V13.252 학생 줄은 표 칸만(미리보기 제외, 일시 중지 학생은 active:false로)');
  assert(again.at === ov.at && OVERVIEW_CACHE_MS === 60000 && cachedMs < 20, `V13.252 같은 선생님은 1분 동안 캐시(두 번째 ${cachedMs.toFixed(1)}ms)`);
  state.sessions.push({ division: 'middle', school_id: 'wonil-middle', school: '원일중', id: 'tt-s5', student_id: 'tt-w2', created_at: Date.now(), total: 10, correct: 10, score: 100 });
  const stale = await service(state, 'GET', '/teacher/overview', {}, 'tt-all-token');
  clearOverviewCache();
  const fresh = await service(state, 'GET', '/teacher/overview', {}, 'tt-all-token');
  assert(stale.schools[0].today === 1 && fresh.schools[0].today === 2, 'V13.252 캐시 안에서는 같은 답, 캐시가 지나면 새 기록이 들어간다');
  const ovKb = kb(fresh);
  assert(ovKb <= RESPONSE_BUDGET_KB.teacher_overview, `V13.252 전체 보기 답이 ${RESPONSE_BUDGET_KB.teacher_overview}KB 아래 (${ovKb.toFixed(1)}KB, 학생 ${fresh.students.length}명)`);
  assert(firstMs < 400, `V13.252 운영 크기 상태에서 전체 보기 계산이 짧다 (${firstMs.toFixed(0)}ms, 캐시 없이)`);
  await expectStatus(405, () => service(state, 'POST', '/teacher/overview', {}, 'tt-all-token'), 'V13.252 전체 보기는 GET만');
  await expectStatus(403, () => service(state, 'GET', '/teacher/overview', {}, 'th-s-token'), 'V13.252 학생은 전체 보기를 못 연다');
  const other = await service(state, 'GET', '/teacher/overview', {}, 'th-t2-token');
  assert(other.schools.map(s => s.id).join() === 'danwon-high' && other.students.every(r => r.school_id === 'danwon-high'), 'V13.252 다른 선생님은 자기가 맡은 학교만 본다');
  assert(!READ_POSTS.has('/api/teacher/overview') && !VIEW_POSTS.has('/api/teacher/overview') && /path === '\/teacher\/overview'[\s\S]{0,120}method !== 'GET'/.test(service_), 'V13.252 전체 보기는 POST가 아니라 GET(보기 규칙 1번)');

  /* ---------- 서버: 학교 칩(다른 부 학교로 바로) · 첫 화면 크기 ---------- */
  const boot = await service(state, 'GET', '/bootstrap', {}, 'tt-all-token');
  assert(boot.all_schools.map(s => s.id).join() === ov.schools.map(s => s.id).join() && boot.all_schools.every(s => Object.keys(s).join() === 'id,name,division'), 'V13.252 선생님 첫 화면에 보는 범위 칩용 학교 목록(맡은 모든 학교, 이름 · 부만)');
  const bootKb = kb(boot);
  assert(bootKb <= RESPONSE_BUDGET_KB.teacher_bootstrap, `V13.252 선생님 첫 화면(운영 크기) ${Math.round(bootKb)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_bootstrap}KB`);
  await expectStatus(403, () => service(state, 'PATCH', '/teacher/school', { school_id: 'wonil-middle' }, 'tt-high-token'), 'V13.252 중등부를 맡지 않은 선생님은 중학교 칩으로 갈 수 없다');

  /* ---------- 화면: 같은 기준의 숫자 · 탭 · 칩 · 정리 ---------- */
  await withBrowserStubs(async stub => {
    const ui = await import('../public/modules/teacher.js');
    const overviewUi = await import('../public/modules/teacher-overview.js');
    const todayUi = await import('../public/modules/teacher-today.js');
    // 학교마다 그 학교를 고른 화면의 숫자 = 전체 보기의 그 학교 줄.
    for (const row of fresh.schools) {
      await service(state, 'PATCH', '/teacher/school', { school_id: row.id }, 'tt-all-token');
      const b = await service(state, 'GET', '/bootstrap', {}, 'tt-all-token');
      assert(b.profile.active_school_id === row.id && b.profile.active_division === row.division, `V13.252 학교 칩 하나로 ${row.name}(${row.division === 'middle' ? '중등' : '고등'})에 간다(부도 함께)`);
      const n = ui.todayNumbers(b);
      for (const key of ['students', 'today', 'week_correct', 'accuracy', 'disputes', 'signups', 'tests']) {
        assert(n[key] === row[key], `V13.252 ${row.name} ${key}: 학교 화면 ${n[key]} = 전체 보기 줄 ${row[key]}`);
      }
    }
    await service(state, 'PATCH', '/teacher/school', { school_id: 'gangseo-high' }, 'tt-all-token');
    const b = await service(state, 'GET', '/bootstrap', {}, 'tt-all-token');
    const A = { data: b, tab: 'dashboard', school: b.profile.active_school, ranges: {}, teacherAll: false };

    // V13.259 메뉴 5개(오늘 · 학생 · 수업 · 결과 · 관리), 관리는 관리자만. 글자는 두 글자 한 줄, 예전 탭 이름도 열린다.
    assert(ui.TEACHER_TABS.join() === 'dashboard,students,class,results,admin', 'V13.259 선생님 메뉴 5개: 오늘 · 학생 · 수업 · 결과 · 관리');
    const labels = [...teacherSrc.matchAll(/\['(dashboard|students|class|results|admin)', '([^']+)', '[a-z]+'\]/g)].map(m => m[2]);
    assert(labels.join() === '오늘,학생,수업,결과,관리' && labels.every(l => l.length <= 2 && !/\s/.test(l)), 'V13.259 폰 아래 탭 글자는 두 글자 한 줄');
    const page = ui.teacherPage(A);
    const bottom = page.slice(page.indexOf('<nav class="tv2-bottom-nav"'));
    assert((bottom.match(/data-go="/g) || []).length === 5 && (page.match(/<nav aria-label="교사 메뉴">[\s\S]*?<\/nav>/)?.[0].match(/data-go="/g) || []).length === 5, 'V13.259 관리자는 옆 메뉴 · 폰 아래 탭 모두 5개');
    assert(/\.tv2-bottom-nav\{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax\(0,1fr\)\}/.test(css) && /\.tv2-tab span\{white-space:nowrap/.test(css) && source('./build-assets.mjs').includes('"v13259.css"'), 'V13.259 폰 아래 탭은 메뉴 수만큼 칸, 글자는 줄을 바꾸지 않는다');
    for (const tab of ['tournaments', 'disputes', 'petdex']) { A.tab = tab; assert(ui.teacherPage(A).includes('class="tv2-tab active"') || tab === 'petdex', `V13.259 예전 탭 ${tab}도 열리고 묶인 메뉴(수업 · 관리)가 켜진다`); }

    // 위쪽 한 줄: 보는 범위 칩 · 반 칩 · 더보기. 중등/고등 스위치와 학교 고르기 칸은 없다.
    A.tab = 'dashboard';
    const top = ui.teacherPage(A);
    assert(top.includes('data-scope="all"') && b.all_schools.every(s => top.includes(`data-scope="${s.id}"`)) && top.includes('aria-label="중등"') && top.includes('aria-label="고등"') && !top.includes('data-teacher-division') && !top.includes('id="teacher-school"'), 'V13.252 위쪽은 보는 범위 칩 한 줄(전체 · 중등 · 고등 묶음), 중등/고등 스위치 없음');
    assert(top.includes('data-scope-class=""') && top.includes('data-scope-class="고1A"') && top.includes('class="tt-pop tt-more"') && top.includes('id="preview-grade"') && top.includes('data-action="logout"') && top.includes('data-action="account"') && top.includes('data-go="petdex"'), 'V13.252 학교를 고르면 반 칩, 계정 · 로그아웃 · 미리보기 · 펫 도감은 더보기');
    assert(top.indexOf('class="t2-nums"') > 0 && !top.includes('id="care-panel"') && !top.includes('rev-entry-v13142') && !top.includes('tmd-entry-v13192') && !top.includes('class="tt-pop tt-make"') && /오늘 할 일을 모으는 중|class="t2-todos"|오늘 할 일 끝/.test(top), 'V13.259 오늘: 할 일 카드(또는 모으는 중 · 끝) → 숫자, 색 배너 · 만들기 메뉴는 수업으로');
    assert((top.match(/class="t2-num[" ]/g) || []).length === 3 && top.includes('오늘 공부한 학생') && top.includes('이번 주 맞힌 단어') && top.includes('이번 주 시험'), 'V13.259 오늘 아래 숫자 3개(폰은 2개)');
    A.scopeClass = '고1A';
    const cls = ui.teacherPage(A), n1a = ui.todayNumbers(b, '고1A'), f1a = todayUi.todayFigures(A, false, '고1A', fresh);
    assert(n1a.students === b.profiles.filter(p => p.active && p.class_name === '고1A').length && f1a.students === fresh.students.filter(r => r.active && r.school_id === 'gangseo-high' && r.class_name === '고1A').length && cls.includes('data-scope-class="고1A"'), 'V13.259 반 칩을 고르면 숫자 · 할 일이 그 반만');
    A.scopeClass = '';

    // 이모지 · 영어 라벨 없음, 큰 버튼은 화면마다 하나(펫 도감은 펫 그림 화면이라 뺀다).
    for (const tab of ['dashboard', 'students', 'class', 'results', 'grammar', 'tournaments', 'books', 'disputes', 'admin', 'admin-settings']) {
      A.tab = tab;
      const html = ui.teacherPage(A);
      assert(!EMOJI.test(html.replace(/<svg[\s\S]*?<\/svg>/g, '')), `V13.252 ${tab}: 이모지 없음`);
      assert((html.match(/class="btn primary/g) || []).length <= 1, `V13.252 ${tab}: 큰 버튼은 하나 (${(html.match(/class="btn primary/g) || []).length})`);
    }
    assert(!/SUMUS ENGLISH ACADEMY|선생님 워크스페이스|MASTER|`PASS |TODAY CONTROL|📢|🎉|🎯|📲|🎮|📵|✓/.test(teacherSrc), 'V13.252 선생님 화면 소스에 영어 꼬리표 · 이모지 없음');
    assert(!/[^.]empty\('/.test(teacherSrc.slice(teacherSrc.indexOf('export function teacherPage'), teacherSrc.indexOf('function assignments(A)'))) && teacherSrc.includes('const emptyLine ='), 'V13.252 빈 안내는 한 줄(큰 빈 화면 그림 없음)');

    // 전체 보기 화면: 서버 요약을 그대로(숫자 합 · 학교 줄 · 학생 표), 결과 · 단어는 학교부터.
    stub('fetch', async () => new Response(JSON.stringify(fresh), { status: 200, headers: { 'content-type': 'application/json' } }));
    overviewUi.clearTeacherOverview();
    A.teacherAll = true; A.tab = 'dashboard';
    ui.teacherPage(A);
    for (let i = 0; i < 20 && !overviewUi.teacherOverview().data; i++) await new Promise(r => setTimeout(r, 5));
    const allToday = ui.teacherPage(A);
    const fAll = todayUi.todayFigures(A, true, '', fresh);
    assert(fAll.today === fresh.totals.today && fAll.students === fresh.totals.students && allToday.includes('class="t2-fold"') && (allToday.match(/class="tt-school-row" role="row" data-scope="/g) || []).length === fresh.schools.length && !allToday.includes('data-scope-class='), 'V13.259 전체 보기 오늘: 숫자는 학교별 합, 학교별 한 줄 표는 접어서 아래에(누르면 그 학교)');
    A.tab = 'students';
    const allStudents = ui.teacherPage(A);
    assert((allStudents.match(/<tr class="[^"]*" data-st-row="/g) || []).length === Math.min(50, fresh.students.length) && allStudents.includes('data-student-sort="school"') && allStudents.includes('class="c-school"') && allStudents.includes('id="student-search"') && allStudents.includes('data-pick-school="add-student"'), 'V13.252 (V13.260) 전체 보기 학생: 모든 학교 학생 한 표(학교 · 반 열 · 검색, 50명씩), 학생 등록은 학교부터');
    // V13.261 결과 → 시험 · 과제별은 맡은 학교 전체의 시험을 한 목록으로(시험마다 학교 이름이 붙는다). 학생별 흐름(예전 결과)은 그대로 학교를 먼저 고른다.
    A.tab = 'results';
    const allItems = ui.teacherPage(A);
    assert(!allItems.includes('학교를 골라 주세요') && !allItems.includes('id="results-search"') && allItems.includes('시험 · 과제별') && allItems.includes('data-action="export-results"'), 'V13.261 전체 보기 결과 → 시험 · 과제별은 맡은 학교 전체 목록(학교를 고르지 않아도 됨)');
    for (const tab of ['results-flow', 'tournaments', 'books', 'disputes']) {
      A.tab = tab;
      const html = ui.teacherPage(A);
      assert(html.includes('학교를 골라 주세요') && fresh.schools.every(s => html.includes(`data-scope="${s.id}"`)) && !html.includes('id="vocab-table"') && !html.includes('id="results-search"'), `V13.252 전체 보기 ${tab}: 범위 이름이 학교마다 달라 학교를 먼저 고른다`);
    }
    A.tab = 'class';
    assert(ui.teacherPage(A).includes('data-pick-school="notice"') && ui.teacherPage(A).includes('data-pick-school="gift"') && ui.teacherPage(A).includes('data-pick-school="party-new"'), 'V13.259 전체 보기 수업: 학교가 필요한 공지 · 코인 선물 · 교실 게임은 학교부터');
    overviewUi.clearTeacherOverview();
  });
  assert(appSrc.includes('function chooseTeacherScope(') && appSrc.includes('function pickSchoolModal(') && appSrc.includes('if (d.scope !== undefined) return chooseTeacherScope(d.scope);') && appSrc.includes("localStorage.setItem('sumus:teacher-all:'") && appSrc.includes('clearTeacherOverview();'), 'V13.252 app.js: 칩으로 범위를 바꾸고(이 폰에 기억), 학교가 필요한 기능은 학교를 고른 뒤 연다');
  assert(source('../public/sw.js').includes('"/modules/teacher-overview.js"'), 'V13.252 새 화면 모듈은 미리 받아 둔다(sw)');
  console.log(`[teacher-tidy] 선생님 첫 화면 ${Math.round(bootKb)}KB · 전체 보기 ${ovKb.toFixed(1)}KB(학생 ${fresh.students.length}명) · 계산 ${firstMs.toFixed(0)}ms · 캐시 ${cachedMs.toFixed(1)}ms`);
}
