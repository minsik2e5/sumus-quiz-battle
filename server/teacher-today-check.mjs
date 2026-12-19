// V13.259 선생님 화면 2.0 ② 틀 + 오늘 할 일 검사(npm run check).
//   1. 메뉴 5개(오늘 · 학생 · 수업 · 결과 · 관리), 관리는 관리자만. 위쪽 검색(/ 키) · 더보기(미리보기 · 펫 도감 · 앱 설치 QR · 계정 · 로그아웃), 새로고침 버튼 없음, 글꼴은 SUIT 그대로.
//   2. 오늘 할 일은 보기 전용 GET(/api/teacher/todo) + 선생님마다 1분 캐시, 상태를 바꾸지 않고, 예산(KB) 안.
//   3. 안 들어온 학생 기준은 기본 5일, 관리자만 3 · 5 · 7일로 바꾼다.
//   4. 선생님 역할 계정은 맡은 학교 학생 · 할 일만. "처리함"은 선생님마다 학교마다 따로.
//   5. 응원 코인은 고른 학생만(맡은 학교만), 주면 그 학교 쉼 카드는 오늘 숨긴다.
//   6. 새 요청은 모두 server/teacher-roles.mjs 표에 있고, 쓰기 요청은 전체 학생을 훑지 않는다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { service } from './service.mjs';
import { hashToken } from './auth.mjs';
import { tidyState } from './teacher-tidy-check.mjs';
import { RESPONSE_BUDGET_KB, STATE_BUDGET_KB } from './perf-budget.mjs';
import { PRUNE_RULES } from './autoclean.mjs';
import { TODO_CACHE_MS, IDLE_DAYS_DEFAULT, IDLE_DAY_CHOICES, CHEER_AMOUNTS, clearTodoCache } from './teacher-todo.mjs';
import { clearOverviewCache } from './teacher-overview.mjs';
import { teacherRoute } from './teacher-roles.mjs';
import { READ_POSTS, VIEW_POSTS } from './mutation-coordinator.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const kb = value => JSON.stringify(value).length / 1024;
const DAY = 86400000;
const ids = list => list.map(x => x.id || x.student_id).sort().join();

function todayState(now) {
  const state = tidyState(now);
  // 원일중만 맡은 선생님 역할 계정.
  state.profiles.push({ id: 'tt-role', username: 'tt_role', display_name: '원일 선생님', role: 'teacher', teacher_role: 'teacher', active: true, password_hash: 'x', school_ids: ['wonil-middle'], division_ids: ['middle'], active_division: 'middle', active_school_id: 'wonil-middle', created_at: now });
  state.tokens.push({ hash: hashToken('tt-role-token'), user_id: 'tt-role', expires_at: now + DAY });
  return state;
}

export async function runTeacherTodayChecks(assert, expectStatus) {
  const now = Date.now();
  const state = todayState(now);
  const get = (token, path = '/teacher/todo') => service(state, 'GET', path, {}, token);

  /* ---------- 1. 보기 전용 GET · 캐시 · 예산 ---------- */
  clearTodoCache(); clearOverviewCache();
  const before = JSON.stringify(state);
  const all = await get('tt-all-token');
  assert(JSON.stringify(state) === before, 'V13.259 오늘 할 일을 열어도 상태가 바뀌지 않는다(보기 전용)');
  assert(!READ_POSTS.has('/api/teacher/todo') && !VIEW_POSTS.has('/api/teacher/todo') && teacherRoute('GET', '/teacher/todo')?.need === 'teacher', 'V13.259 오늘 할 일은 GET(보기 규칙 1번), 선생님 표에 있다');
  await expectStatus(405, () => service(state, 'POST', '/teacher/todo', {}, 'tt-all-token'), 'V13.259 오늘 할 일은 GET만');
  assert(kb(all) <= RESPONSE_BUDGET_KB.teacher_todo, `V13.259 오늘 할 일 응답 ${kb(all).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_todo}KB`);
  assert(TODO_CACHE_MS >= 60000 && (await get('tt-all-token')).at === all.at, 'V13.259 오늘 할 일은 선생님마다 1분 캐시(같은 1분 안에는 다시 계산하지 않는다)');
  assert(all.idle_days === IDLE_DAYS_DEFAULT && IDLE_DAYS_DEFAULT === 5 && IDLE_DAY_CHOICES.join() === '3,5,7', 'V13.259 안 들어온 학생 기준은 기본 5일(3 · 5 · 7일 중)');

  // 네 가지 할 일이 실제로 모인다: 이의신청(원일중) · 새 가입(원일 하나) · 끝난 시험(원일 하나) · 쉼(선부 쉼).
  assert(all.disputes.some(d => d.id === 'tt-d1' && d.school_id === 'wonil-middle'), 'V13.259 오늘 할 일: 뜻 이의신청');
  assert(all.signups.some(s => s.student_id === 'tt-w1'), 'V13.259 오늘 할 일: 새로 가입한 학생(최근 7일, 스스로 가입)');
  assert(all.tests.some(t => t.student_id === 'tt-w1' || t.id === 'tt-s2'), 'V13.259 오늘 할 일: 끝난 시험(어제부터)');
  assert(all.idle.some(s => s.student_id === 'tt-sb') && !all.idle.some(s => ['tt-w1', 'tt-w2', 'tt-w3', 'tt-wpv'].includes(s.student_id)), 'V13.259 오늘 할 일: 5일 넘게 안 들어온 활성 학생만(쉬는 학생 · 미리보기 · 최근 학생 빼고)');

  /* ---------- 2. 선생님 역할 계정은 맡은 학교만 ---------- */
  const role = await get('tt-role-token');
  const roleRows = [...role.disputes, ...role.signups, ...role.tests, ...role.idle];
  assert(roleRows.length > 0 && roleRows.every(r => r.school_id === 'wonil-middle') && Object.keys(role.counts).join() === 'wonil-middle', 'V13.259 선생님 역할 계정은 맡은 학교(원일중) 할 일만 본다');

  /* ---------- 3. 처리함: 선생님마다 · 학교마다 ---------- */
  await expectStatus(403, () => service(state, 'POST', '/teacher/todo/done', { kind: 'signups', school_ids: ['seonbu-high'] }, 'tt-role-token'), 'V13.259 맡지 않은 학교는 처리할 수 없다');
  await expectStatus(400, () => service(state, 'POST', '/teacher/todo/done', { kind: 'all', school_ids: ['wonil-middle'] }, 'tt-role-token'), 'V13.259 처리할 일 종류는 셋 중 하나');
  const profilesBefore = state.profiles.filter(p => p.id !== 'tt-role').map(p => JSON.stringify(p)).join();
  await service(state, 'POST', '/teacher/todo/done', { kind: 'signups', school_ids: ['wonil-middle'] }, 'tt-role-token');
  await service(state, 'POST', '/teacher/todo/done', { kind: 'tests', school_ids: ['wonil-middle'] }, 'tt-role-token');
  assert(state.profiles.filter(p => p.id !== 'tt-role').map(p => JSON.stringify(p)).join() === profilesBefore, 'V13.259 처리함은 그 선생님 프로필에만 쓴다');
  const role2 = await get('tt-role-token'), all2 = await get('tt-all-token');
  assert(!role2.signups.length && !role2.tests.length && all2.signups.some(s => s.student_id === 'tt-w1') && all2.tests.length === all.tests.length, 'V13.259 반 확인 · 결과 보기는 그 선생님 화면에서만 사라진다(다른 선생님은 그대로)');
  assert(state.teacherLog?.some(l => l.actor_id === 'tt-role' || l.by === 'tt-role' || JSON.stringify(l).includes('새 가입 반 확인')), 'V13.259 처리함도 누가 했는지 기록에 남는다');

  /* ---------- 4. 이의신청: 맡은 학교면 지금 고른 학교가 아니어도 처리, 아니면 404 ---------- */
  state.meaningDisputes.push({ id: 'tt-d2', status: 'pending', school_id: 'seonbu-high', division: 'high', student_id: 'tt-sb', word_id: 'w2', answer: 'b', answer_normalized: 'b', word: 'bee', meaning: '벌', created_at: now - 1000 });
  await expectStatus(404, () => service(state, 'PATCH', '/meaning-disputes/tt-d2/resolve', { action: 'reject' }, 'tt-role-token'), 'V13.259 맡지 않은 학교의 이의신청은 처리할 수 없다');
  const allProfile = state.profiles.find(p => p.id === 'tt-all');
  assert(allProfile.active_school_id === 'gangseo-high', 'V13.259 (준비) 전체 선생님은 강서고를 보고 있다');
  await service(state, 'PATCH', '/meaning-disputes/tt-d2/resolve', { action: 'reject' }, 'tt-all-token');
  assert(state.meaningDisputes.find(d => d.id === 'tt-d2').status !== 'pending' && !(await get('tt-all-token')).disputes.some(d => d.id === 'tt-d2'), 'V13.259 전체 보기 카드에서 다른 학교 이의신청도 바로 처리하고 목록에서 빠진다');

  /* ---------- 5. 응원 코인 ---------- */
  await expectStatus(400, () => service(state, 'POST', '/teacher/todo/cheer', { amount: 7, student_ids: ['tt-sb'] }, 'tt-all-token'), 'V13.259 응원 코인은 정해진 개수만');
  await expectStatus(403, () => service(state, 'POST', '/teacher/todo/cheer', { amount: 30, student_ids: ['tt-sb'] }, 'tt-role-token'), 'V13.259 맡지 않은 학교 학생에게는 응원 코인을 줄 수 없다');
  const sb = state.profiles.find(p => p.id === 'tt-sb'), others = state.profiles.filter(p => p.id !== 'tt-sb' && p.role === 'student').map(p => JSON.stringify(p.gifts || p.inbox || null)).join();
  const cheer = await service(state, 'POST', '/teacher/todo/cheer', { amount: 30, student_ids: ['tt-sb'] }, 'tt-all-token');
  assert(CHEER_AMOUNTS.join() === '10,30,50,100' && cheer.sent === 1 && cheer.total === 30 && JSON.stringify(sb).includes('보고 싶어요'), 'V13.259 응원 코인은 고른 학생에게만 간다');
  assert(state.profiles.filter(p => p.id !== 'tt-sb' && p.role === 'student').map(p => JSON.stringify(p.gifts || p.inbox || null)).join() === others, 'V13.259 다른 학생에게는 가지 않는다');
  assert(!(await get('tt-all-token')).idle.some(s => s.school_id === 'seonbu-high'), 'V13.259 응원 코인을 주면 그 학교 쉼 카드는 오늘 숨긴다');

  /* ---------- 6. 기준 바꾸기(관리자만) ---------- */
  await expectStatus(403, () => service(state, 'POST', '/teacher/settings', { idle_days: 3 }, 'tt-role-token'), 'V13.259 선생님 역할 계정은 기준을 바꿀 수 없다');
  await expectStatus(400, () => service(state, 'POST', '/teacher/settings', { idle_days: 4 }, 'tt-all-token'), 'V13.259 기준은 3 · 5 · 7일 중 하나');
  await service(state, 'POST', '/teacher/settings', { idle_days: 3 }, 'tt-all-token');
  assert((await get('tt-all-token')).idle_days === 3 && (await get('tt-role-token', '/teacher/settings')).teacher_settings.idle_days === 3, 'V13.259 관리자가 바꾼 기준이 바로(캐시 무시) 모든 선생님에게 쓰인다');
  assert(STATE_BUDGET_KB.teacherSettings > 0 && kb(state.teacherSettings) <= STATE_BUDGET_KB.teacherSettings && PRUNE_RULES.teacherSettings, 'V13.259 새 데이터 묶음 teacherSettings는 예산 · 정리 규칙이 있다');

  /* ---------- 7. 표 · 렉 방지 ---------- */
  for (const [m, path] of [['GET', '/teacher/todo'], ['POST', '/teacher/todo/done'], ['POST', '/teacher/todo/cheer'], ['GET', '/teacher/settings'], ['POST', '/teacher/settings']]) {
    assert(teacherRoute(m, path), `V13.259 ${m} ${path}는 선생님 권한 표에 있다`);
  }
  assert(teacherRoute('POST', '/teacher/settings').need === 'admin', 'V13.259 기준 바꾸기는 관리자 줄');
  const todoSrc = source('./teacher-todo.mjs');
  const markSrc = todoSrc.slice(todoSrc.indexOf('export function markTodo'), todoSrc.indexOf('export function setTeacherSettings'));
  assert(markSrc && !/state\.profiles|state\.sessions/.test(markSrc), 'V13.259 처리함 쓰기는 전체 학생을 훑지 않는다(규칙 3번)');
  const serviceSrc = source('./service.mjs');
  const cheerSrc = serviceSrc.slice(serviceSrc.indexOf("path === '/teacher/todo/cheer'"), serviceSrc.indexOf("path === '/teacher/settings' && method === 'GET'"));
  assert(!/teacherOverview\(|teacherTodo\(|state\.sessions/.test(cheerSrc), 'V13.259 응원 코인 쓰기는 요약 · 기록 전체를 다시 계산하지 않는다');

  /* ---------- 8. 화면 ---------- */
  const teacherSrc = source('../public/modules/teacher.js'), todaySrc = source('../public/modules/teacher-today.js'), appSrc = source('../public/app.js'), css = source('../public/v13259.css');
  assert(/const navFor = A => NAV\.filter\(\(\[id\]\) => id !== 'admin' \|\| isAdminTeacher\(A\)\)/.test(teacherSrc), 'V13.259 관리 메뉴는 관리자만 보인다');
  for (const key of ['id="preview-grade"', 'data-go="petdex"', 'install-qr', 'data-action="account"', 'data-action="logout"']) assert(teacherSrc.includes(key), `V13.259 더보기: ${key}`);
  assert(teacherSrc.includes('id="t2-search"') && appSrc.includes("event.key !== '/'") && appSrc.includes("$('#t2-search')"), 'V13.259 위쪽 학생 이름 검색, PC는 / 키로 바로');
  assert(!/data-action="refresh-teacher"|aria-label="새로고침"/.test(teacherSrc.slice(teacherSrc.indexOf('export function teacherPage'))), 'V13.259 위쪽 새로고침 버튼 없음(열 때 받고 1분 캐시)');
  for (const kind of ['data-todo-dispute="approve_global"', 'data-todo-dispute="reject"', 'data-todo-done="signups"', 'data-todo-done="tests"', 'data-todo-cheer', 'data-todo-done="idle"', '오늘 할 일 끝', 't2-progress']) assert(todaySrc.includes(kind), `V13.259 오늘 카드: ${kind}`);
  assert(!/font-family\s*:\s*(?!var\(--font\))[^;}]*Pretendard/i.test(css) && !/font-size\s*:[^;}]*;[^}]*\bbody\b/.test(css), 'V13.259 글꼴은 SUIT(var(--font)) 그대로, 앱 전체 글자 크기는 바꾸지 않는다');
  assert(css.includes('.t2-num-3{display:none!important}'), 'V13.259 폰은 숫자 2개');
  assert(source('./build-assets.mjs').includes('"v13259.css"') && source('../public/sw.js').includes('"/modules/teacher-today.js"'), 'V13.259 새 CSS는 묶음에, 새 모듈은 미리 받아 둔다(sw)');
  assert(/setInterval/.test(todaySrc) === false, 'V13.259 오늘 할 일은 자동 새로고침 없이 열 때 받는다(1분 캐시)');
  console.log(`[teacher-today] 오늘 할 일 ${kb(all).toFixed(1)}KB · 이의 ${all.disputes.length} · 가입 ${all.signups.length} · 시험 ${all.tests.length} · 쉼 ${all.idle.length}`);
}
