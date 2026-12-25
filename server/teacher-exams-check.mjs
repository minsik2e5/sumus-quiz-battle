// V13.264 선생님이 낸 시험 · 과제가 학생 화면에 보임 + 선생님 화면 버그 검사(npm run check).
//   1. 학생: 홈 카드(할 일이 있을 때만) · 시험 목록(예정 · 진행 중 · 제출함 · 마감) · 과제 진행도.
//   2. 시험 한 바퀴: 만들기 → 학생 첫 화면 → 응시 → 제출 → 결과표 → 결과 공개 → 학생 결과. 과제: 만들기 → 연습 → 진행도 = 선생님 결과표.
//   3. 결과: 맞힌 수 / 전체 · 검토 수 · 예정 표시 · 이전 시험(30개씩, GET, 예산 안, 맡은 학교만) · 이전 시험 고치기.
//   4. 대회 취소 · 승자 지정: 관리자 · 만든 선생님 · 참가 학교를 모두 맡은 선생님만.
//   5. 문구 · 다시 그리기 · 제출 실패 안내(화면 코드).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { service } from './service.mjs';
import { examAdmin } from './exam-admin.mjs';
import { hashToken } from './auth.mjs';
import { tidyState } from './teacher-tidy-check.mjs';
import { createTournament } from './tournament.mjs';
import { RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { RESULTS_OLDER_PAGE, clearResultsCache } from './teacher-results.mjs';
import { examStatus, assignmentStatus, assignmentRun, assignedHome, assignedList } from '../public/modules/assigned.js';
import { wizardPayload, wizardRanges } from '../public/modules/teacher-class.js';
import { recordRangeLabel } from '../public/modules/ui.js';
import { divisionShort, gradeOfClass } from '../public/modules/school-classes.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const DAY = 86400000, HOUR = 3600000;
const wonil = { school_id: 'wonil-middle', school: '원일중', division: 'middle' };

export async function runTeacherExamsChecks(assert, expectStatus) {
  const now = Date.now();
  const state = tidyState(now);
  state.exams = []; state.examAttempts = []; state.assignments = [];
  const teacher = (id, schools, division, role = 'teacher') => {
    state.profiles.push({ id, username: id, display_name: id, role: 'teacher', teacher_role: role, active: true, password_hash: 'x', school_ids: schools, division_ids: [division], active_division: division, active_school_id: schools[0], created_at: now });
    state.tokens.push({ hash: hashToken(id + '-token'), user_id: id, expires_at: now + DAY });
  };
  teacher('te-mid', ['wonil-middle'], 'middle'); teacher('te-el', ['sumus-elementary'], 'elementary');
  teacher('te-one', ['seonbu-high'], 'high'); teacher('te-two', ['seonbu-high', 'danwon-high'], 'high'); teacher('te-maker', ['danwon-high'], 'high');
  state.tokens.push({ hash: hashToken('te-w2-token'), user_id: 'tt-w2', expires_at: now + DAY });
  clearResultsCache();
  const T = (method, path, body = {}) => service(state, method, path, body, 'te-mid-token');
  const S = (method, path, body = {}) => service(state, method, path, body, 'te-w2-token');

  /* ---------- 1 · 2. 시험 한 바퀴 ---------- */
  const view = async () => ({ data: await S('GET', '/bootstrap') });
  assert(assignedHome(await view()) === '' && assignedList(await view()) === '', 'V13.264 낸 시험 · 과제가 없으면 학생 홈 · 시험 화면은 전과 같다(카드 없음)');
  const range = String(Object.keys((await T('GET', '/bootstrap')).books.filter(b => b.grade === '중2').flatMap(b => b.words).reduce((m, w) => (m[w.range_code] = 1, m), {}))[0]);
  const exam = await T('POST', '/exams', { school_id: 'wonil-middle', title: '검사 시험', class_name: '중2', range_codes: [range], exam_type: 'write_meaning', question_count: 3, duration_sec: 600, passing_score: 50, max_attempts: 1, available_at: now - HOUR, due_at: now + DAY, release_result: false });
  const task = await T('POST', '/assignments', { school_id: 'wonil-middle', title: '검사 과제', class_name: '중2', range_codes: [range], target_questions: 10, due_at: now + DAY });
  let A = await view();
  assert(assignedHome(A).includes(`data-exam="${exam.id}"`) && assignedHome(A).includes(`data-assignment="${task.id}"`) && assignedHome(A).includes('검사 시험') && assignedHome(A).includes('0 / 10문제'), 'V13.264 학생 홈에 진행 중인 시험 · 과제 카드(제목 · 진행)');
  assert(assignedList(A).includes('선생님이 낸 시험') && assignedList(A).includes('진행 중'), 'V13.264 학생 시험 화면에 "선생님이 낸 시험" 목록');
  const started = await S('POST', '/exams/start', { exam_id: exam.id });
  assert(examStatus(exam, (await view()).data.attempts).state === 'resume', 'V13.264 보던 시험은 "이어서 보기"');
  // 첫 문제는 맞게, 둘째는 비슷하게(선생님 검토), 셋째는 빈칸.
  const raw = state.examAttempts.find(a => a.id === started.attempt.id);
  const right = raw.keys[0].meaning;
  await S('POST', `/attempts/${raw.id}/submit`, { answers: { 0: right }, revision: started.attempt.revision, lease: started.attempt.lease });
  Object.assign(raw.details[1], { meaning: '사과', answer: '사과나', correct: false });
  A = await view();
  assert(!assignedHome(A).includes('data-exam=') && assignedList(A).includes('제출함') && assignedList(A).includes('결과 공개 전') && assignedList(A).includes(`data-result="${raw.id}"`), 'V13.264 제출하면 홈 카드가 사라지고 목록에 "제출함 · 결과 공개 전"');
  const item = await T('GET', `/teacher/results/exam~${exam.id}`);
  const row = item.rows.find(r => r.id === 'tt-w2');
  assert(row.total === 3 && row.correct === 1, `V13.264 결과표 맞힌 수가 "${row.correct}/${row.total}"(예전에는 "1/0")`);
  const roster = await examAdmin(state, 'GET', `/admin/exams/${exam.id}/roster`, {}, 'te-mid-token');
  assert(row.review === 1 && row.review === roster.students.find(s => s.id === 'tt-w2').attempt.review_pending, 'V13.264 결과표 "검토 n개"가 시험 운영 창과 같은 수');
  await T('PATCH', `/exams/${exam.id}`, { release_result: true });
  const result = await S('GET', `/attempts/${raw.id}`);
  assert(Number.isFinite(result.attempt.score) && assignedList(await view()).includes(`${result.attempt.score}점`), 'V13.264 결과를 공개하면 학생이 점수를 본다');

  /* ---------- 과제: 진행도 · 완료 ---------- */
  assert(assignmentRun({ target: 40, solved: 0 }) === 20 && assignmentRun({ target: 40, solved: 30 }) === 10 && assignmentRun({ target: 20, solved: 18 }) === 5, 'V13.264 과제 연습은 남은 만큼(한 번에 20문제까지, 서버 최소 5문제)');
  let run = await S('POST', '/practice/start', { range_codes: task.range_codes, mode: 'write_meaning', run_mode: 'practice', exam_style: true, target: 10, assignment_id: task.id });
  assert(state.practices.find(x => x.id === run.id).assignment_id === task.id, 'V13.264 과제 창에서 시작한 연습은 그 과제로 센다');
  for (let i = 0; i < 30 && !run.finished; i++) {
    run = await S('POST', `/practice/${run.id}/answer`, { question_id: run.question_id || run.question?.id, answer: 'x' });
    if (!run.finished) run = await S('POST', `/practice/${run.id}/next`, {}).catch(() => S('GET', `/practice/${run.id}`));
  }
  A = await view();
  const progress = assignmentStatus(task, A.data.sessions);
  clearResultsCache();
  const asg = await T('GET', `/teacher/results/asg~${task.id}`);
  assert(progress.state === 'done' && progress.solved === asg.rows.find(r => r.id === 'tt-w2').total && !assignedHome(A).includes('data-assignment=') && assignedList(A).includes('완료'), `V13.264 과제 진행도 ${progress.solved}/${progress.target}가 선생님 결과표와 같고 다 하면 완료`);

  /* ---------- 상태 네 가지 ---------- */
  const base = { id: 'x', max_attempts: 2, available_at: now - DAY, due_at: now + DAY }, sent = { exam_id: 'x', status: 'submitted', submitted_at: now - 5 };
  assert(examStatus({ ...base, available_at: now + 1000 }, [], now).state === 'upcoming' && examStatus(base, [], now).state === 'open' && examStatus({ ...base, due_at: now - 1 }, [], now).state === 'closed'
    && examStatus(base, [sent], now).state === 'submitted' && examStatus(base, [sent], now).again === true && examStatus(base, [sent, sent], now).again === false && examStatus({ ...base, due_at: now - 1 }, [sent], now).again === false, 'V13.264 시험 상태: 예정 · 진행 중 · 제출함(횟수가 남으면 한 번 더) · 마감');

  /* ---------- 3. 예정 · 이전 시험 ---------- */
  const make = (id, available_at, due_at) => ({ id, title: id, ...wonil, class_name: '중2', range_codes: [range], exam_type: 'write_meaning', question_count: 3, duration_sec: 600, passing_score: 50, max_attempts: 1, release_result: false, active: true, available_at, due_at, created_at: available_at });
  state.exams.push(make('te-soon', now + DAY, now + 2 * DAY), ...Array.from({ length: 35 }, (_, i) => make('te-old' + i, now - (40 + i) * DAY, now - (30 + i) * DAY)));
  state.examAttempts.push({ id: 'te-oa', exam_id: 'te-old0', student_id: 'tt-w2', status: 'submitted', score: 67, correct: 2, total: 3, submitted_at: now - 31 * DAY, details: [] });
  clearResultsCache();
  const before = JSON.stringify(state);
  const list = await T('GET', '/teacher/results', { school: 'wonil-middle' });
  const soon = list.items.find(x => x.id === 'exam~te-soon');
  assert(soon.upcoming === true && soon.live === false && soon.start_at > now, 'V13.264 아직 시작 안 한 시험은 "예정"(예전에는 "끝남")');
  assert(list.older_total === 35 && !list.items.some(x => x.id.startsWith('exam~te-old')), 'V13.264 첫 목록은 이번 주 · 지난주만, 이전 시험은 개수만');
  const p0 = await T('GET', '/teacher/results', { school: 'wonil-middle', older: '1', page: '0' }), p1 = await T('GET', '/teacher/results', { school: 'wonil-middle', older: '1', page: '1' });
  assert(p0.items.length === RESULTS_OLDER_PAGE && p1.items.length === 35 - RESULTS_OLDER_PAGE && p0.items[0].id === 'exam~te-old0' && p0.items[0].taken === 1 && p0.items[0].avg === 67, 'V13.264 이전 시험은 30개씩, 최근 끝난 것부터');
  assert(JSON.stringify(state) === before && JSON.stringify(p0).length / 1024 <= RESPONSE_BUDGET_KB.teacher_results, 'V13.264 이전 시험 목록은 보기 전용 GET이고 결과 목록 예산 안');
  await expectStatus(403, () => service(state, 'GET', '/teacher/results', { school: 'wonil-middle', older: '1' }, 'te-one-token'), 'V13.264 맡지 않은 학교의 이전 시험은 못 본다');
  await T('PATCH', '/exams/te-old0', { title: '고친 이름', release_result: true, active: true });
  assert(state.exams.find(e => e.id === 'te-old0').title === '고친 이름' && (await T('GET', '/teacher/results/exam~te-old0')).release_result === true, 'V13.264 끝난 시험도 마감을 안 바꾸면 이름 · 결과 공개를 고칠 수 있다');
  await T('DELETE', '/exams/te-old1');
  assert(!state.exams.some(e => e.id === 'te-old1'), 'V13.264 응시 기록이 없는 이전 시험은 지울 수 있다');

  /* ---------- 4. 대회 취소 권한 ---------- */
  const cup = id => createTournament({ id, name: id, teacher: { id: 'te-maker' }, school: { id: 'danwon-high', name: '단원고', division: 'high' }, grade: '고1', players: ['th-other', 'tt-sb'], rangeCodes: ['24'], prize: 0, schoolRanges: { 'danwon-high': ['24'], 'seonbu-high': ['1'] }, now });
  state.tournaments = ['c1', 'c2', 'c3'].map(cup);
  const match = state.tournaments[0].rounds[0][0];
  await expectStatus(403, () => service(state, 'POST', '/teacher/tournaments/c1/cancel', {}, 'te-one-token'), 'V13.264 맡지 않은 학교가 낀 대회는 취소할 수 없다');
  await expectStatus(403, () => service(state, 'POST', '/teacher/tournaments/c1/winner', { match_id: match.id, winner_id: match.a }, 'te-one-token'), 'V13.264 맡지 않은 학교가 낀 대회는 승자를 정할 수 없다');
  assert((await service(state, 'GET', '/teacher/tournaments/c1', {}, 'te-one-token')).tournament.can_manage === false, 'V13.264 보기는 그대로 되고 화면에는 버튼을 감춘다');
  for (const [id, token, who] of [['c1', 'te-maker-token', '만든 선생님'], ['c2', 'te-two-token', '참가 학교를 모두 맡은 선생님'], ['c3', 'tt-all-token', '관리자']]) assert((await service(state, 'POST', `/teacher/tournaments/${id}/cancel`, {}, token)).ok === true, `V13.264 ${who}은(는) 대회를 취소할 수 있다`);

  /* ---------- 5. 문구 · 화면 ---------- */
  const elementary = await service(state, 'POST', '/exams', { school_id: 'sumus-elementary', title: 't', class_name: '고1A', range_codes: ['1'] }, 'te-el-token').catch(e => e.message);
  assert(elementary === '초등부 반을 선택해주세요.', 'V13.264 초등 시험의 반 오류는 "초등부 반을 선택해주세요."');
  assert(recordRangeLabel({ division: 'middle', school: '원일중' }, '1일') === '1일' && recordRangeLabel({ division: 'elementary' }, '2') === '2과' && divisionShort('elementary') === '초등' && gradeOfClass('예비고1') === '예비고1' && gradeOfClass('고1A') !== '고1A', 'V13.264 "1일과"가 아니라 "1일" · SUMUS 초등은 "초등" · 예비고1은 학년 전체 대상');
  // 단어가 문제 수보다 적은 범위(3단어에 20문제)
  const W = { school: '원일중', ranges: {}, data: { profile: { role: 'teacher', active_division: 'middle', active_school_id: 'wonil-middle', division: 'middle' }, schools: [], profiles: [], books: [{ id: 'b', school_id: 'wonil-middle', school: '원일중', grade: '중2', words: ['a', 'b', 'c'].map(word => ({ id: word, word, meaning: word, range_code: '1' })) }] } };
  const w = { kind: 'exam', class_name: '중2', question_count: '20', exam_type: 'write_meaning', minutes: 10, available: '2026-01-01T00:00', due: '2026-01-02T00:00' };
  const info = wizardRanges(W, w); W.ranges[info.key] = ['1'];
  assert(wizardRanges(W, w).questions === 3 && wizardPayload(W, w).body.question_count === 'all' && wizardPayload(W, { ...w, question_count: '2' }).body.question_count === 2, 'V13.264 범위 단어가 문제 수보다 적으면 있는 단어 전부로 시험을 만든다');
  const app = source('../public/app.js'), student = source('../public/modules/student.js'), sessions = source('../public/modules/sessions.js'), ops = source('../public/exam-ops.js'), res = source('../public/modules/teacher-results.js');
  assert(student.includes('${assignedHome(A)}') && student.includes('${assignedList(A)}') && app.includes('openAssignment(A, d.assignment') && app.includes('assignment_id: task.id'), 'V13.264 학생 홈 · 시험 화면이 카드와 목록을 그린다');
  const failed = sessions.slice(sessions.indexOf('async function submitExam'), sessions.indexOf('export async function openResult'));
  assert(failed.lastIndexOf('renderExam()') > 0 && failed.lastIndexOf('renderExam()') < failed.indexOf("$('#submit-error'); if (node)") && failed.includes('다시 제출'), 'V13.264 시험 제출 실패 안내가 남는다(다시 그린 뒤에 안내)');
  assert(app.includes("!['results', 'results-flow', 'grammar'].includes(A.tab)") && /\['dashboard', 'results', 'results-flow', 'grammar', 'tournaments'\]/.test(app), 'V13.264 학생별 흐름 탭도 기록이 오면 다시 그린다');
  assert((ops.match(/examChanged\(examId\);/g) || []).length === 3 && app.includes("addEventListener('sumus:exam-changed'") && app.includes("addEventListener('sumus:exam-closed'") && app.includes('values.due === localDateTime(exam.due_at) ? {}'), 'V13.264 연장 · 재응시 · 재채점 뒤 시험 정보를 새로 받아 옛 마감일로 돌아가지 않는다');
  assert(res.includes('시작 예정') && res.includes('data-rs-older') && res.includes('waiting || rows.some') && app.includes('d.rsOlder !== undefined'), 'V13.264 결과 화면: 예정 표시 · 이전 시험 보기 · 다시 받는 동안 고른 시험을 지킨다');
  assert(!app.includes("s.division === 'middle' ? '중등' : '고등'") && !app.includes('target.length === 2') && !app.includes('middle ? `${code}과`') && !student.includes("state.range_code + '과'"), 'V13.264 대회 만들기 · 학교 고르기 · 배지 문구');
}
