// V13.260 선생님 화면 2.0 ③ 학생 표 + 상세 창 + 여러 명 처리 검사(npm run check).
//   1. 학생 표는 전체 보기 요약(GET, 1분 캐시)의 칸을 쓰고, 코인 칸은 학생 화면 지갑과 같은 값. 응답은 예산(KB) 안.
//   2. 상세 창 GET /teacher/student-card/:id: 보기 전용(상태 그대로) · GET만 · 맡은 학교 학생만(지금 고른 학교가 아니어도) · 예산 안.
//   3. 여러 명 처리 POST /teacher/students/bulk: 코인 · 반 옮기기 · 공지, 고른 학생만, BULK_MAX명 상한,
//      맡지 않은 학교 학생이 섞이면 아무것도 바꾸지 않고 403, 맡지 않은 학교로 옮기기는 관리자만, 부를 넘지 않음.
//   4. 학생 고치기(PATCH)는 전체 보기에서도(지금 고른 부가 아니어도) 맡은 학교 학생이면 된다. 삭제는 관리자만.
//   5. 새 요청은 권한 표에 있고, 쓰기 요청은 요약을 다시 계산하지 않으며, 공지 칸은 학생마다 1개.
//   6. 화면: 표 열 · 상세 창 · 띠 · 폰 목록/시트 · 맨 위 검색 → 상세 창 · 글꼴 SUIT · ②의 흠(역할 줄 한 줄) · 자동 새로고침 없음.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { service } from './service.mjs';
import { hashToken } from './auth.mjs';
import { tidyState } from './teacher-tidy-check.mjs';
import { RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { clearOverviewCache } from './teacher-overview.mjs';
import { clearTodoCache } from './teacher-todo.mjs';
import { teacherRoute } from './teacher-roles.mjs';
import { READ_POSTS, VIEW_POSTS } from './mutation-coordinator.mjs';
import { BULK_MAX, BULK_COIN_AMOUNTS } from './teacher-students.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const kb = value => JSON.stringify(value).length / 1024;
const DAY = 86400000;

function studentsState(now) {
  const state = tidyState(now);
  // 원일중만 맡은 선생님 권한 계정.
  state.profiles.push({ id: 'ts-role', username: 'ts_role', display_name: '원일 선생님', role: 'teacher', teacher_role: 'teacher', active: true, password_hash: 'x', school_ids: ['wonil-middle'], division_ids: ['middle'], active_division: 'middle', active_school_id: 'wonil-middle', created_at: now });
  state.tokens.push({ hash: hashToken('ts-role-token'), user_id: 'ts-role', expires_at: now + DAY });
  // 코인 계산이 학생 지갑과 같은지 보려고 연습 보상 · 보너스 · 쓴 코인을 넣는다.
  state.sessions.push({ division: 'middle', school_id: 'wonil-middle', school: '원일중', id: 'ts-rp1', student_id: 'tt-w2', created_at: now - 3 * DAY, total: 10, correct: 8, xp: 10, reward_points: 70, range_codes: ['1'], mode: 'write_meaning' });
  const w2 = state.profiles.find(p => p.id === 'tt-w2');
  w2.points_spent = 20;
  return state;
}

export async function runTeacherStudentsChecks(assert, expectStatus) {
  const now = Date.now();
  const state = studentsState(now);
  clearOverviewCache(); clearTodoCache();

  /* ---------- 1. 학생 표 = 전체 보기 요약 칸 ---------- */
  const ov = await service(state, 'GET', '/teacher/overview', {}, 'tt-all-token');
  const w2Row = ov.students.find(r => r.id === 'tt-w2');
  const wallet = await service(state, 'GET', '/bootstrap', {}, (() => { state.tokens.push({ hash: hashToken('ts-w2-token'), user_id: 'tt-w2', expires_at: now + DAY }); return 'ts-w2-token'; })());
  assert(w2Row && w2Row.coins === wallet.stats.points_balance && w2Row.coins === 50, `V13.260 학생 표 코인 칸은 학생 지갑과 같은 값(표 ${w2Row?.coins} · 지갑 ${wallet.stats.points_balance})`);
  assert(ov.students.every(r => typeof r.coins === 'number') && ov.students.some(r => Array.isArray(r.wd) && r.wd.length === 7), 'V13.260 표 칸: 코인 · 이번 주 7칸 막대(요일별 맞힌 단어)');
  assert(kb(ov) <= RESPONSE_BUDGET_KB.teacher_overview, `V13.260 학생 표(전체 보기 요약) ${kb(ov).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_overview}KB`);
  const roleOv = await service(state, 'GET', '/teacher/overview', {}, 'ts-role-token');
  assert(roleOv.students.length > 0 && roleOv.students.every(r => r.school_id === 'wonil-middle'), 'V13.260 선생님 권한 계정의 학생 표는 맡은 학교(원일중) 학생만');

  /* ---------- 2. 상세 창 GET ---------- */
  const before = JSON.stringify(state);
  const card = await service(state, 'GET', '/teacher/student-card/tt-w1', {}, 'tt-all-token');
  assert(JSON.stringify(state) === before, 'V13.260 상세 창을 열어도 상태가 바뀌지 않는다(보기 전용)');
  assert(teacherRoute('GET', '/teacher/student-card/x')?.need === 'teacher' && !READ_POSTS.has('/api/teacher/student-card') && !VIEW_POSTS.has('/api/teacher/student-card'), 'V13.260 상세 창은 GET(보기 규칙 1번), 권한 표에 있다');
  await expectStatus(405, () => service(state, 'POST', '/teacher/student-card/tt-w1', {}, 'tt-all-token'), 'V13.260 상세 창은 GET만');
  assert(state.profiles.find(p => p.id === 'tt-all').active_school_id === 'gangseo-high' && card.student.school_id === 'wonil-middle', 'V13.260 지금 고른 학교(강서고 · 고등)가 아니어도 맡은 학교 학생 창이 열린다');
  assert(card.wd.length === 7 && card.recent.length <= 3 && card.recent.length > 0 && typeof card.coins === 'number' && 'accuracy' in card && 'word_mastery' in card && Array.isArray(card.activity) && Array.isArray(card.practices) && Array.isArray(card.exams),
    'V13.260 상세 창: 숫자 3개(이번 주 단어 · 정답률 · 코인) · 요일 막대 · 최근 3건 · 활동 · 시험범위 정복 · 최근 연습/시험');
  assert(kb(card) <= RESPONSE_BUDGET_KB.teacher_student_card, `V13.260 상세 창 응답 ${kb(card).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_student_card}KB`);
  await expectStatus(404, () => service(state, 'GET', '/teacher/student-card/tt-sb', {}, 'ts-role-token'), 'V13.260 맡지 않은 학교(선부고) 학생 창은 열 수 없다');
  await expectStatus(404, () => service(state, 'GET', '/teacher/student-card/tt-wpv', {}, 'tt-all-token'), 'V13.260 미리보기 계정은 학생 창이 없다');
  assert((await service(state, 'GET', '/teacher/student-card/tt-w2', {}, 'ts-role-token')).student.id === 'tt-w2', 'V13.260 선생님 권한 계정도 맡은 학교 학생 창은 연다');

  /* ---------- 3. 여러 명 처리 ---------- */
  const bulk = (token, body) => service(state, 'POST', '/teacher/students/bulk', body, token);
  assert(teacherRoute('POST', '/teacher/students/bulk')?.need === 'teacher', 'V13.260 여러 명 처리는 권한 표에 있다(선생님 · 관리자)');
  await expectStatus(405, () => service(state, 'GET', '/teacher/students/bulk', {}, 'tt-all-token'), 'V13.260 여러 명 처리는 POST만');
  await expectStatus(400, () => bulk('tt-all-token', { action: 'delete', student_ids: ['tt-w1'] }), 'V13.260 처리할 일은 코인 · 반 옮기기 · 공지 셋 중 하나');
  await expectStatus(400, () => bulk('tt-all-token', { action: 'coin', amount: 50, student_ids: [] }), 'V13.260 학생을 한 명 이상 골라야 한다');
  await expectStatus(400, () => bulk('tt-all-token', { action: 'coin', amount: 50, student_ids: Array.from({ length: BULK_MAX + 1 }, (_, i) => `x${i}`) }), `V13.260 한 번에 ${BULK_MAX}명까지`);
  await expectStatus(400, () => bulk('tt-all-token', { action: 'coin', amount: 7, student_ids: ['tt-w1'] }), 'V13.260 코인은 10 · 30 · 50 · 100 중에서');
  // 섞이면 막는다: 원일중(맡음) + 선부고(안 맡음) → 아무도 받지 않는다.
  const gifts = () => state.profiles.filter(p => p.role === 'student').map(p => JSON.stringify(p.gifts || p.inbox || null)).join();
  const g0 = gifts();
  await expectStatus(403, () => bulk('ts-role-token', { action: 'coin', amount: 30, student_ids: ['tt-w1', 'tt-sb'] }), 'V13.260 맡지 않은 학교 학생이 섞인 여러 명 처리는 막는다');
  await expectStatus(403, () => bulk('ts-role-token', { action: 'notice', text: '안내', student_ids: ['tt-w2', 'tt-sb'] }), 'V13.260 (공지도) 섞이면 막는다');
  await expectStatus(403, () => bulk('ts-role-token', { action: 'move', class_name: '중3', student_ids: ['tt-w2', 'nobody'] }), 'V13.260 없는 학생이 섞여도 막는다');
  await expectStatus(403, () => bulk('tt-all-token', { action: 'coin', amount: 30, student_ids: ['tt-wpv'] }), 'V13.260 미리보기 계정은 고를 수 없다');
  assert(gifts() === g0 && !state.profiles.some(p => p.notice), 'V13.260 막힌 요청은 아무것도 바꾸지 않는다(일부만 처리하지 않음)');
  const coin = await bulk('tt-all-token', { action: 'coin', amount: 30, note: '잘했어요', student_ids: ['tt-w1', 'tt-sb', 'tt-w1'] });
  assert(BULK_COIN_AMOUNTS.join() === '10,30,50,100' && coin.count === 2 && coin.total === 60 && JSON.stringify(state.profiles.find(p => p.id === 'tt-sb')).includes('잘했어요') && JSON.stringify(state.profiles.find(p => p.id === 'tt-w1')).includes('잘했어요'), 'V13.260 코인 주기: 고른 학생(겹친 id는 한 번)에게 한 번의 요청으로');
  assert(!JSON.stringify(state.profiles.find(p => p.id === 'tt-w2')).includes('잘했어요'), 'V13.260 고르지 않은 학생은 받지 않는다');
  assert(state.teacherLog.some(l => l.act === '여러 명 코인 주기'), 'V13.260 여러 명 처리도 누가 했는지 기록에 남는다');
  // 반 옮기기
  await expectStatus(403, () => bulk('ts-role-token', { action: 'move', class_name: '중2', school_id: 'danwon-middle', student_ids: ['tt-w2'] }), 'V13.260 선생님 권한은 맡지 않은 학교로 옮길 수 없다(관리자만)');
  await expectStatus(400, () => bulk('tt-all-token', { action: 'move', class_name: '중3', student_ids: ['tt-w2', 'tt-sb'] }), 'V13.260 선부고에는 중3 반이 없으면 아무도 옮기지 않는다');
  assert(state.profiles.find(p => p.id === 'tt-w2').class_name === '중2', 'V13.260 (위) 실패한 옮기기는 아무도 바꾸지 않는다');
  await expectStatus(400, () => bulk('tt-all-token', { action: 'move', class_name: '고1A', school_id: 'seonbu-high', student_ids: ['tt-w2'] }), 'V13.260 중등 · 고등을 넘어서는 옮기지 않는다');
  const mv = await bulk('ts-role-token', { action: 'move', class_name: '중3', student_ids: ['tt-w2', 'tt-w3'] });
  assert(mv.count === 2 && state.profiles.filter(p => ['tt-w2', 'tt-w3'].includes(p.id)).every(p => p.class_name === '중3'), 'V13.260 반 옮기기: 맡은 학교 안에서 고른 학생만');
  const mvAdmin = await bulk('tt-all-token', { action: 'move', class_name: '중2', school_id: 'danwon-middle', student_ids: ['tt-w3'] });
  assert(mvAdmin.count === 1 && state.profiles.find(p => p.id === 'tt-w3').school_id === 'danwon-middle', 'V13.260 관리자는 다른 학교로 옮길 수 있다');
  // 공지
  const nt = await bulk('tt-all-token', { action: 'notice', text: '내일 단어 시험!', student_ids: ['tt-w1'] });
  const w1Home = await service(state, 'GET', '/bootstrap', {}, (() => { state.tokens.push({ hash: hashToken('ts-w1-token'), user_id: 'tt-w1', expires_at: now + DAY }); return 'ts-w1-token'; })());
  const w2Home = await service(state, 'GET', '/bootstrap', {}, 'ts-w2-token');
  assert(nt.count === 1 && w1Home.notice?.text === '내일 단어 시험!' && w2Home.notice?.text !== '내일 단어 시험!', 'V13.260 공지: 고른 학생 홈에만 보인다');
  await bulk('tt-all-token', { action: 'notice', text: '두 번째', student_ids: ['tt-w1'] });
  assert(state.profiles.find(p => p.id === 'tt-w1').notice.text === '두 번째' && kb(state.profiles.find(p => p.id === 'tt-w1').notice) < 1, 'V13.260 학생 공지 칸은 최근 1개만(쌓이지 않음, 1KB 아래)');

  /* ---------- 4. 학생 고치기 · 삭제 ---------- */
  await service(state, 'PATCH', '/students/tt-w1', { display_name: '원일 하나둘' }, 'tt-all-token');
  assert(state.profiles.find(p => p.id === 'tt-w1').display_name === '원일 하나둘', 'V13.260 전체 보기(고등을 보는 중)에서도 맡은 중등 학생 이름을 바꾼다');
  clearOverviewCache();
  assert((await service(state, 'GET', '/teacher/overview', {}, 'tt-all-token')).students.find(r => r.id === 'tt-w1').name === '원일 하나둘', 'V13.260 고친 뒤 학생 표에 바로 보인다');
  await expectStatus(403, () => service(state, 'PATCH', '/students/tt-sb', { active: false }, 'ts-role-token'), 'V13.260 맡지 않은 학교 학생은 숨길 수 없다');
  await expectStatus(403, () => service(state, 'PATCH', '/students/tt-w2', { school_id: 'danwon-middle', class_name: '중2' }, 'ts-role-token'), 'V13.260 선생님 권한은 한 명도 맡지 않은 학교로 옮길 수 없다');
  await expectStatus(403, () => service(state, 'DELETE', '/students/tt-w2', {}, 'ts-role-token'), 'V13.260 학생 삭제는 관리자만');
  assert(teacherRoute('DELETE', '/students/x')?.need === 'admin', 'V13.260 (표) 삭제는 관리자 줄');

  /* ---------- 5. 렉 방지 ---------- */
  const serviceSrc = source('./service.mjs');
  const bulkSrc = serviceSrc.slice(serviceSrc.indexOf("if (path === '/teacher/students/bulk')"), serviceSrc.indexOf("// V13.259 선생님 화면 2.0 ② 오늘 할 일(server/teacher-todo.mjs)"));
  assert(bulkSrc.length > 200 && !/teacherOverview\(|teacherTodo\(|state\.sessions|coinBalance\(/.test(bulkSrc), 'V13.260 여러 명 처리(쓰기)는 요약 · 기록 전체를 다시 계산하지 않는다(규칙 4번)');
  const modSrc = source('./teacher-students.mjs');
  assert(/BULK_MAX = 60/.test(modSrc) && /student\.notice = \{/.test(modSrc), 'V13.260 상한 60명 · 공지는 학생 칸 하나');

  /* ---------- 6. 화면 ---------- */
  const ui = source('../public/modules/teacher-students.js'), teacherSrc = source('../public/modules/teacher.js'), appSrc = source('../public/app.js'), css = source('../public/v13260.css');
  for (const key of ['c-check', 'c-name', 'c-school', 'c-class', 'c-last', 'c-week', 'c-words', 'c-acc', 'c-coins']) assert(ui.includes(`'${key}'`) || ui.includes(`"${key}"`) || ui.includes(`c-num ${key}`) || ui.includes(`class="${key}`), `V13.260 학생 표 열: ${key}`);
  for (const key of ["['today', '오늘 안 함']", "'새 가입'", '일 넘게 쉼', 'data-st-class', 'id="student-search"', 'data-action="add-student"', 'data-pick-school="add-student"']) assert(ui.includes(key), `V13.260 위쪽: ${key}`);
  for (const key of ['최근 기록', '코인 주기', '반 · 학교 옮기기', '비밀번호 초기화', '이름 바꾸기', '숨기기', 'data-st-delete', '기록 더 보기', '시험범위 정복', '오늘 뭘 했나']) assert(ui.includes(key), `V13.260 상세 창: ${key}`);
  assert(/A\.isAdmin \? `<details class="st2-danger">/.test(ui), 'V13.260 삭제는 관리자만, 더보기 안에');
  for (const key of ['data-st-pop="${k}"', "'코인 주기'", "'반 옮기기'", "'공지'", 'data-st-clear', '해제']) assert(ui.includes(key), `V13.260 여러 명 띠: ${key}`);
  assert(appSrc.includes("apiOnce('/teacher/students/bulk', body)") && !/for \([^)]*\) [^;]*api(?:Once)?\('\/teacher\/students\/bulk'/.test(appSrc), 'V13.260 여러 명 처리는 한 번에 묶어 보낸다(학생마다 요청하지 않음)');
  assert(/\.st2-open \.st2-table \.c-week,\.st2-open \.st2-table \.c-acc,\.st2-open \.st2-table \.c-coins\{display:none\}/.test(css) && /width:384px/.test(css), 'V13.260 상세 창(384px)이 열리면 이번 주 막대 · 정답률 · 코인 열을 숨긴다');
  assert(/@media \(max-width:860px\)\{[\s\S]*\.st2-table-wrap\{display:none\}[\s\S]*\.st2-list\{display:block\}[\s\S]*border-radius:22px 22px 0 0/.test(css), 'V13.260 폰: 표 대신 줄 목록, 상세는 아래 시트');
  assert(teacherSrc.includes('data-st-open="${esc(r.id)}" data-st-go="students"') && appSrc.includes('if (d.stOpen)'), 'V13.260 맨 위 검색에서 고르면 학생 메뉴의 상세 창이 바로 열린다');
  assert(/\.tt-role\{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis/.test(css), 'V13.260 (②의 흠) 왼쪽 아래 권한 줄은 한 줄');
  assert(!/Pretendard/i.test(css) && !/font-family\s*:\s*(?!var\(--font\))/.test(css), 'V13.260 글꼴은 SUIT(var(--font)) 그대로');
  assert(!/setInterval/.test(ui) && ui.includes("api('/teacher/student-card/'") && /PAGE = 50/.test(ui), 'V13.260 자동 새로고침 없음, 상세 창은 열 때 GET, 표는 50줄씩');
  assert(teacherSrc.includes('signupCodePanel(A)') && teacherSrc.includes('activityFold(A.data)'), 'V13.260 옮긴 기능: 가입 코드(선생님 권한) · 학생 활동 · 인기(결과)');
  assert(source('./build-assets.mjs').includes('"v13260.css"') && source('../public/sw.js').includes('"/modules/teacher-students.js"'), 'V13.260 새 CSS는 묶음에, 새 모듈은 미리 받아 둔다(sw)');
  console.log(`[teacher-students] 학생 표 ${kb(ov).toFixed(1)}KB(학생 ${ov.students.length}명) · 상세 창 ${kb(card).toFixed(1)}KB · 여러 명 상한 ${BULK_MAX}명`);
}
