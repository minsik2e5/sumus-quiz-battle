// V13.261 선생님 화면 2.0 ④ 수업 · 결과 검사(npm run check).
//   1. 결과 GET /teacher/results · /teacher/results/:id: GET만(405) · 보기 전용(상태 그대로) · 권한 표에 있음 · 예산(KB) 안.
//   2. 맡은 학교만: 선생님 권한 계정은 맡지 않은 학교 목록 403, 그 학교 시험 404.
//   3. 내용: 응시 · 평균 · 반 평균 흐름(최근 6번까지) · 많이 틀린 단어(학생 수) · 결과표(점수순, 미응시 줄 뒤).
//   4. 1분 캐시는 보기에서만 만들고, 선생님이 무언가 쓰면(재채점 · 시험 만들기 · 과제) 비운다(쓰기 요청 안에서 전체를 훑지 않음).
//   5. 화면: 수업(카드 4장 · 3단계 마법사 · 예전 시험/과제 만들기 칸 전부 · 미리보기 · 진행 중 · 그 밖에),
//      결과(시험 · 과제별 / 학생별 흐름 탭 · 내보내기 · 결과표 · 응원 코인 · 재채점 버튼),
//      학생 이름 → ③ 상세 창, 옛 기록 창 파일 없음, 학교 칩 줄 잘림 고침, SUIT 글꼴, 자동 새로고침 없음.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { service } from './service.mjs';
import { hashToken } from './auth.mjs';
import { tidyState } from './teacher-tidy-check.mjs';
import { RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { teacherRoute } from './teacher-roles.mjs';
import { READ_POSTS, VIEW_POSTS } from './mutation-coordinator.mjs';
import { RESULTS_TREND, RESULTS_WRONG_TOP, RESULTS_ROWS_MAX, clearResultsCache } from './teacher-results.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const kb = value => JSON.stringify(value).length / 1024;
const DAY = 86400000, HOUR = 3600000;
const wonil = { school_id: 'wonil-middle', school: '원일중', division: 'middle' };

function resultsState(now) {
  const state = tidyState(now);
  // 선부고만 맡은 선생님 권한 계정(원일중 결과는 못 본다).
  state.profiles.push({ id: 'cr-role', username: 'cr_role', display_name: '선부 선생님', role: 'teacher', teacher_role: 'teacher', active: true, password_hash: 'x', school_ids: ['seonbu-high'], division_ids: ['high'], active_division: 'high', active_school_id: 'seonbu-high', created_at: now });
  state.tokens.push({ hash: hashToken('cr-role-token'), user_id: 'cr-role', expires_at: now + DAY });
  state.profiles.push({ id: 'cr-w5', username: 'cr_w5', display_name: '원일 다섯', role: 'student', active: true, password_hash: 'x', class_name: '중2', ...wonil, created_at: now - 30 * DAY }); // 시험을 안 본 학생
  state.profiles.push({ id: 'cr-w4', username: 'cr_w4', display_name: '원일 넷', role: 'student', active: true, password_hash: 'x', class_name: '중2', ...wonil, created_at: now - 30 * DAY });
  // 같은 반(중2) 선생님 시험 8개: 앞 7개는 끝났고 마지막은 진행 중. 흐름은 최근 6번만.
  state.exams ||= []; state.examAttempts ||= [];
  for (let i = 0; i < 8; i++) {
    const live = i === 7, due = live ? now + DAY : now - (8 - i) * HOUR;
    state.exams.push({ id: 'cr-e' + i, title: `원일 시험 ${i + 1}`, ...wonil, class_name: '중2', range_codes: ['1'], exam_type: 'write_meaning', question_count: 3, duration_sec: 600, passing_score: 80, max_attempts: 1,
      available_at: due - 2 * DAY, due_at: due, release_result: true, active: true, created_at: due - 2 * DAY });
    const details = [{ number: 1, word: 'apple', meaning: '사과', correct: false }, { number: 2, word: 'river', meaning: '강', correct: i % 2 === 0 }, { number: 3, word: 'cloud', meaning: '구름', correct: true }];
    state.examAttempts.push({ id: 'cr-a' + i, exam_id: 'cr-e' + i, student_id: 'tt-w2', status: 'submitted', score: 40 + i * 5, correct: 1 + (i % 2 === 0 ? 1 : 0), total: 3, started_at: due - DAY - 300000, submitted_at: due - DAY, details });
  }
  // 넷째는 진행 중 시험에서 apple만 틀렸다 → apple 2명.
  state.examAttempts.push({ id: 'cr-a7b', exam_id: 'cr-e7', student_id: 'cr-w4', status: 'submitted', score: 67, correct: 2, total: 3, started_at: now - 2 * HOUR, submitted_at: now - HOUR,
    details: [{ number: 1, word: 'apple', meaning: '사과', correct: false }, { number: 2, word: 'river', meaning: '강', correct: true }, { number: 3, word: 'cloud', meaning: '구름', correct: true }] });
  // 연습 과제 하나(중2 · 목표 20문제).
  state.assignments ||= [];
  state.assignments.push({ id: 'cr-g1', title: '원일 과제', ...wonil, class_name: '중2', range_codes: ['1'], target_questions: 20, due_at: now + 3 * DAY, active: true, created_at: now - DAY });
  state.sessions.push({ ...wonil, id: 'cr-gs1', student_id: 'tt-w2', assignment_id: 'cr-g1', created_at: now - HOUR, total: 20, correct: 15, xp: 10, range_codes: ['1'], mode: 'write_meaning' });
  return state;
}

export async function runTeacherClassResultsChecks(assert, expectStatus) {
  const now = Date.now();
  const state = resultsState(now);
  clearResultsCache();

  /* ---------- 1. GET만 · 보기 전용 · 권한 표 · 예산 ---------- */
  assert(teacherRoute('GET', '/teacher/results')?.need === 'teacher' && teacherRoute('GET', '/teacher/results/exam~x')?.need === 'teacher'
    && !READ_POSTS.has('/api/teacher/results') && !VIEW_POSTS.has('/api/teacher/results'), 'V13.261 결과 목록 · 한 시험 결과는 GET(보기 규칙 1번)이고 권한 표에 있다');
  await expectStatus(405, () => service(state, 'POST', '/teacher/results', {}, 'tt-all-token'), 'V13.261 결과 목록은 GET만');
  await expectStatus(405, () => service(state, 'POST', '/teacher/results/exam~cr-e7', {}, 'tt-all-token'), 'V13.261 한 시험 결과는 GET만');
  const before = JSON.stringify(state);
  const list = await service(state, 'GET', '/teacher/results', { school: 'wonil-middle' }, 'tt-all-token');
  const item = await service(state, 'GET', '/teacher/results/exam~cr-e7', {}, 'tt-all-token');
  assert(JSON.stringify(state) === before, 'V13.261 결과 화면을 열어도 상태가 바뀌지 않는다(보기 전용 · 계산은 상태에 저장하지 않음)');
  assert(kb(list) <= RESPONSE_BUDGET_KB.teacher_results && kb(item) <= RESPONSE_BUDGET_KB.teacher_result_item,
    `V13.261 결과 목록 ${kb(list).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_results}KB · 한 시험 ${kb(item).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_result_item}KB`);

  /* ---------- 2. 맡은 학교만 ---------- */
  await expectStatus(403, () => service(state, 'GET', '/teacher/results', { school: 'wonil-middle' }, 'cr-role-token'), 'V13.261 선생님 권한 계정은 맡지 않은 학교 결과 목록을 못 본다');
  await expectStatus(404, () => service(state, 'GET', '/teacher/results/exam~cr-e7', {}, 'cr-role-token'), 'V13.261 선생님 권한 계정은 맡지 않은 학교 시험 결과를 못 본다');
  const roleAll = await service(state, 'GET', '/teacher/results', { school: 'all' }, 'cr-role-token');
  assert(roleAll.items.every(x => x.school_id === 'seonbu-high'), 'V13.261 선생님 권한 계정의 "전체" 목록은 맡은 학교(선부고)만');
  await expectStatus(404, () => service(state, 'GET', '/teacher/results/exam~nothing', {}, 'tt-all-token'), 'V13.261 없는 시험은 404');

  /* ---------- 3. 내용 ---------- */
  const ids = list.items.map(x => x.id);
  assert(ids.includes('exam~cr-e7') && ids.includes('asg~cr-g1') && list.items.some(x => x.kind === 'self') && list.items.every(x => x.week === list.week_start || x.week === list.last_week_start),
    'V13.261 목록: 선생님 시험 · 연습 과제 · 학생 실전시험(학교 · 반 · 범위 · 주로 묶음), 이번 주 · 지난주로 나뉜다');
  assert(list.items.find(x => x.id === 'exam~cr-e7').live === true && list.items.find(x => x.id === 'exam~cr-e7').taken === 2, 'V13.261 진행 중 시험 표시 · 응시 인원');
  assert(item.taken === 2 && item.avg === Math.round((75 + 67) / 2) && item.trend.length === RESULTS_TREND && item.trend.length <= 6 && item.trend.at(-1).id === 'exam~cr-e7' && item.prev_avg === 70 && item.diff === item.avg - 70,
    `V13.261 응시 · 평균 · 반 평균 흐름(최근 ${RESULTS_TREND}번) · 지난번보다 몇 점`);
  assert(item.wrong[0]?.word === 'apple' && item.wrong[0].n === 2 && item.wrong.length <= RESULTS_WRONG_TOP, 'V13.261 많이 틀린 단어는 틀린 학생 수로 센다(apple 2명)');
  const taken = item.rows.filter(r => !r.missing), absent = item.rows.filter(r => r.missing);
  assert(taken.length === 2 && taken[0].score >= taken[1].score && taken.every(r => r.attempt_id && typeof r.duration_sec === 'number' && typeof r.correct === 'number')
    && absent.length >= 1 && absent.every(r => r.id !== 'tt-w3') && item.rows.findIndex(r => r.missing) > item.rows.findLastIndex(r => !r.missing) && item.rows.length <= RESULTS_ROWS_MAX,
    'V13.261 결과표: 점수순(맞힌 수 · 걸린 시간 · 답안 칸), 미응시 학생은 뒤에(숨긴 학생 제외)');
  const asg = await service(state, 'GET', '/teacher/results/asg~cr-g1', {}, 'tt-all-token');
  assert(asg.kind === 'asg' && asg.target === 20 && asg.rows.find(r => r.id === 'tt-w2')?.total === 20, 'V13.261 연습 과제 결과: 목표 문제 · 푼 문제');
  const self = list.items.find(x => x.kind === 'self');
  const selfItem = await service(state, 'GET', '/teacher/results/' + encodeURIComponent(self.id), {}, 'tt-all-token');
  assert(selfItem.kind === 'self' && selfItem.rows.some(r => r.session_id), 'V13.261 학생 실전시험 묶음도 열리고 줄마다 답안 보기(기록 id)');

  /* ---------- 4. 캐시: 보기에서만 만들고 쓰기 뒤에 비운다 ---------- */
  const exam = state.exams.find(e => e.id === 'cr-e7');
  exam.title = '이름 바뀜(캐시 확인)';
  const stale = await service(state, 'GET', '/teacher/results', { school: 'wonil-middle' }, 'tt-all-token');
  assert(stale.items.find(x => x.id === 'exam~cr-e7').title === '원일 시험 8', 'V13.261 결과 목록은 1분 동안 같은 값(보기마다 전체를 다시 훑지 않음)');
  await service(state, 'POST', '/teacher/scope', { school_id: 'wonil-middle' }, 'tt-all-token').catch(() => null);
  await service(state, 'PATCH', '/students/tt-w2', { display_name: '원일 둘', class_name: '중2', school_id: 'wonil-middle', active: true }, 'tt-all-token').catch(() => null);
  const fresh = await service(state, 'GET', '/teacher/results', { school: 'wonil-middle' }, 'tt-all-token');
  assert(fresh.items.find(x => x.id === 'exam~cr-e7').title === '이름 바뀜(캐시 확인)', 'V13.261 선생님이 무언가 쓰면 결과 캐시를 비운다(다음 보기에서 새로 계산)');
  const svc = source('./service.mjs'), mod = source('./teacher-results.mjs');
  assert(svc.includes("if (gate && method !== 'GET') clearResultsCache();") && source('./exam-admin.mjs').includes('clearResultsCache()') && !/clearResultsCache\(\)[^\n]*resultsList|resultItem\([^)]*\)[^\n]*method !== 'GET'/.test(svc)
    && mod.includes('RESULTS_CACHE_MAX') && /cache\.size > RESULTS_CACHE_MAX/.test(mod), 'V13.261 결과 계산은 보기(GET) 안에서만, 캐시는 상한(50개)이 있고 쓰기 뒤에는 비우기만 한다');

  /* ---------- 5. 화면 ---------- */
  const teacher = source('../public/modules/teacher.js'), cls = source('../public/modules/teacher-class.js'), res = source('../public/modules/teacher-results.js');
  const app = source('../public/app.js'), students = source('../public/modules/teacher-students.js'), ops = source('../public/exam-ops.js');
  const css = source('../public/v13261.css'), build = source('./build-assets.mjs');
  // 수업: 카드 4장 · 3단계 · 미리보기 · 진행 중 · 그 밖에
  assert(['시험 만들기', '과제 내기', '교실 게임', '야차 대회'].every(t => teacher.includes(`'${t}'`)) && teacher.includes('data-wz-open="exam"') && teacher.includes('data-wz-open="asg"'),
    'V13.261 수업 맨 위 카드 4장: 시험 만들기 · 과제 내기 · 교실 게임(TV) · 야차 대회');
  assert(cls.includes("[1, '대상']") && cls.includes("[2, '범위']") && cls.includes("[3, '확인']") && cls.includes('고른 범위 단어 ${num(r.total)}개 · ${num(r.questions)}문제') && cls.includes("row('단어장'") && cls.includes("row('범위'") && cls.includes("'문제 방식'") && cls.includes("row('시간 · 기간'"),
    'V13.261 만들기 3단계(대상 → 범위 → 확인), 범위 단계에 단어장 · 범위 칩 · 문제 수 · 문제 방식 · 시간 · 기간 · "고른 범위 단어 n개 · n문제"');
  // 예전 시험 만들기(#exam-form) · 과제 만들기 칸이 하나도 빠지지 않았다.
  const examKeys = ['title', 'school', 'range_codes', 'class_name', 'exam_type', 'question_count', 'duration_sec', 'passing_score', 'max_attempts', 'available_at', 'due_at', 'release_result'];
  const asgKeys = ['school_id', 'title', 'class_name', 'target_questions', 'range_codes', 'due_at'];
  const payload = cls.slice(cls.indexOf('export function wizardPayload'), cls.indexOf('export function previewHtml'));
  const [asgPart, examPart] = payload.split("return { path: '/exams'");
  assert(examKeys.every(k => examPart.includes(k)) && asgKeys.every(k => asgPart.includes(k)) && cls.includes('ALL_CLASSES') && cls.includes("export const EXAM_COUNTS = [['10', '10'], ['20', '20'], ['30', '30'], ['all', '단어 전체']]"),
    'V13.261 예전 시험 만들기 칸(이름 · 범위 · 문제 방식 · 대상/학교 전체 · 문제 수 10/20/30/전체 · 제한시간 · 통과 점수 · 응시 시작/마감 · 횟수 · 결과 공개)과 과제 칸(목표 문제 · 마감일)이 그대로');
  assert(cls.includes('data-wz-field="passing_score"') && cls.includes('data-wz-field="max_attempts"') && cls.includes('data-wz-field="release_result"') && cls.includes('data-wz-field="available"') && cls.includes('data-wz-field="due"') && cls.includes('data-wz-field="minutes"') && cls.includes('data-wz-field="target_questions"') && cls.includes('data-wz-field="due_date"') && cls.includes('data-wz-field="title"'),
    'V13.261 마법사 칸: 시험 이름 · 제한시간 · 시작 · 마감 · 통과 점수 · 횟수 · 결과 공개 · 목표 문제 · 마감일');
  assert(app.includes("const made = await api(path, body);") && app.includes('function bindWizardFields()') && app.includes("startsWith('wz') || k.startsWith('rs')"), 'V13.261 마법사는 예전과 같은 요청(POST /exams · /assignments)을 한 번 보낸다');
  assert(teacher.includes('<h3>미리보기</h3>') && teacher.includes('previewHtml(A)') && teacher.includes('<h3>진행 중</h3>') && teacher.includes('function nowList(A)') && teacher.includes('반 대항전') && teacher.includes('classLeaguePanel(A.data.class_league)')
    && teacher.includes('<h3>그 밖에</h3>') && ['공지', '코인 선물', '학습 보상 이벤트', '10초 맞추기'].every(t => teacher.includes(`<span>${t}</span>`)), 'V13.261 오른쪽: 문제 예시 미리보기 · 진행 중(시험 · 반 대항전 · 대회) · 그 밖에(공지 · 코인 선물 · 학습 보상 이벤트 · 10초 맞추기)');
  // 결과
  assert(teacher.includes("[['results', '시험 · 과제별'], ['results-flow', '학생별 흐름'], ['results-listen', '듣기']]") && teacher.includes('data-action="export-results"') && teacher.includes('${grammarPage(A)}') && teacher.includes('grammar: resultsFlow'),
    'V13.261 결과: 시험 · 과제별 / 학생별 흐름 탭, 오른쪽 위 [내보내기](예전 내보내기 그대로), 어법·어휘 분석은 학생별 흐름 탭으로');
  assert(res.includes("'/teacher/results?school='") && res.includes("'/teacher/results/'") && res.includes('이번 주') && res.includes('지난주') && res.includes('반 평균 흐름') && res.includes('많이 틀린 단어') && res.includes('rs-bar') && res.includes('걸린 시간') && res.includes('data-rs-cheer') && res.includes('응원 코인'),
    'V13.261 결과 화면: 왼쪽 시험 목록(이번 주 · 지난주) · 응시 · 평균 · 반 평균 흐름 · 많이 틀린 단어 · 결과표(점수 막대 · 맞힌 수 · 걸린 시간 · 미응시 줄 응원 코인)');
  assert(res.includes('data-exam-answer-open') && ops.includes("closest('button[data-exam-answer-open]')") && ops.includes('openAnswer(button.dataset.examId, button.dataset.examAnswerOpen)') && res.includes('data-exam-ops') && res.includes('data-practice-record'),
    'V13.261 재채점(답안 창) · 응시 현황 · 학생 실전시험 답안 보기(이의제기 포함)가 결과표에서 그대로 열린다');
  assert(app.includes("apiOnce('/teacher/students/bulk', { action: 'coin', student_ids: ids, amount, note: CHEER_NOTE })") && res.includes('CHEER_MAX = 60'), 'V13.261 응원 코인은 여러 명 처리 한 번(60명까지)');
  // 학생 이름 누르기 통일 · 옛 기록 창 삭제
  assert(app.includes('if (d.student) return stOpen(d.student);') && students.includes('export const studentPanel') && teacher.includes('st2-float') && teacher.includes('studentPanel(A, A.stOpen)'),
    'V13.261 학생 이름은 어디서나(오늘 · 결과 · 수업) ③의 상세 창을 연다');
  assert(!existsSync(fileURLToPath(new URL('../public/teacher-enhancements.js', import.meta.url))) && !app.includes("import('./teacher-enhancements.js')") && !app.includes('function studentModal('), 'V13.261 옛 학생 기록 창 파일 · 함수가 없다');
  // 학교 칩 줄 잘림 · 디자인 · 자동 새로고침
  assert(css.includes(':has(.st2-open) .tt-scope{') && css.includes('mask-image') && css.includes(':has(.st2-open) .tt-scope button{height:34px'), 'V13.261 상세 창이 열려도 맨 위 학교 칩이 잘려 보이지 않는다(작은 칩 + 옆으로 밀기 + 오른쪽 흐림)');
  assert(build.includes('"v13261.css"') && css.includes('var(--font)') && !/Pretendard/i.test(css + cls + res) && css.includes('@media (max-width:860px)'), 'V13.261 새 화면 글꼴은 SUIT(var(--font)), 폰 폭 CSS');
  assert(!/setInterval/.test(cls + res) && !/setTimeout\([^)]*render/.test(cls + res), 'V13.261 수업 · 결과 화면은 자동 새로고침을 하지 않는다');
  return { listKb: +kb(list).toFixed(1), itemKb: +kb(item).toFixed(1) };
}
