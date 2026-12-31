// V13.262 초등부(SUMUS 초등: 초5 · 초6 · 예비중1) · 원일중 · 단원중 중1 검사.
// - 부 · 학년 규칙: 부는 초등 · 중등 · 고등. 초5 · 초6 · 예비중1은 야차전 · 순위 · 대회 · 교실 게임 · 학교 대항전 · 펫 아레나에서 자기 학년끼리만.
// - 운영 state: 서버가 켜질 때 SUMUS 초등만 더한다. 기존 학교 순서 · id · 학생 · 기록 · 가입 코드는 그대로.
// - 단어: 「뜯어먹는 중학영단어 1800」을 예비중1도 함께 본다(책 복사 없음, 같은 단어 id). 원일중 예비고1에게 보이던 것은 그대로.
//   초5 · 초6은 책이 없어 "단어 준비 중"(화면이 깨지지 않음).
// - 학년 올리기: 초5 → 초6 → 예비중1, 중1 → 중2(기존 중2 → 중3 · 중3 → 예비고1 그대로).
// - 부를 넘는 옮기기: 초등 예비중1 → 중학교 중1만, 관리자만(학생 상세 창 · 여러 명 처리). 중등 ↔ 고등은 그대로 막힌다.
// - 선생님 권한: 맡은 부가 초등이면 초등 학생만 본다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState, DEFAULT_SCHOOLS } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service } from './service.mjs';
import { clearOverviewCache } from './teacher-overview.mjs';
import { signupCodeRows, checkSignupCode } from './signup.mjs';
import { rankGrade, gradeOf, sameGradeBand } from './competition.mjs';
import { rankBand } from './arena-rank.mjs';
import { teamOf } from './school-league.mjs';
import { gradeExtraMs } from './dungeon-engine.mjs';
import { prehigh1Book } from './prehigh1-vocab.mjs';
import { bookForSchool } from './book-reach.mjs';
import { visibleSharedBooks } from './shared-books.mjs';
import { READ_POSTS, VIEW_POSTS } from './mutation-coordinator.mjs';
import { DIVISIONS, divisionLabel, schoolClasses, schoolGrades, gradeTargets, gradeOfClass, GRADE_BAND, nextClassOf, crossDivisionMove, gradeBooks, ELEMENTARY_SCHOOL_ID } from '../public/modules/school-classes.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const ES = ELEMENTARY_SCHOOL_ID;

export async function runElementaryChecks(assert, expectStatus) {
  /* ---------- 부 · 반 · 학년 규칙 ---------- */
  assert(DIVISIONS.join() === 'elementary,middle,high' && divisionLabel('elementary') === '초등부' && divisionLabel('middle') === '중등부' && divisionLabel('high') === '고등부', 'V13.262 부는 초등부 · 중등부 · 고등부');
  const es = DEFAULT_SCHOOLS.find(s => s.id === ES);
  assert(es?.name === 'SUMUS 초등' && es.division === 'elementary' && es.active && schoolClasses(es).join() === '초5,초6,예비중1', 'V13.262 학교 SUMUS 초등(sumus-elementary) · 반 초5 · 초6 · 예비중1');
  assert(['wonil-middle', 'danwon-middle'].every(id => schoolClasses(DEFAULT_SCHOOLS.find(s => s.id === id)).join() === '중1,중2,중3,예비고1'), 'V13.262 원일중 · 단원중 반은 중1 · 중2 · 중3 · 예비고1');
  assert(['초5', '초6', '예비중1', '중1', '예비고1'].every(g => gradeOfClass(g) === g && GRADE_BAND.test(g)) && gradeOfClass('예비중1') !== gradeOfClass('예비고1') && GRADE_BAND.test('초1') && !GRADE_BAND.test('초7'), 'V13.262 학년 규칙이 초1~6 · 예비중1을 알아본다(예비중1 · 예비고1은 서로 다른 학년)');
  assert(schoolGrades(es).join() === '초5,초6,예비중1' && JSON.stringify(gradeTargets(es)) === '[["초5","초5"],["초6","초6"],["예비중1","예비중1"]]', 'V13.262 대회 · 교실 게임 대상: 초5 · 초6 · 예비중1 한 학년씩');
  const e5 = { division: 'elementary', class_name: '초5' }, e6 = { division: 'elementary', class_name: '초6' }, pm = { division: 'elementary', class_name: '예비중1' }, m1 = { division: 'middle', class_name: '중1' };
  assert(sameGradeBand(e5, e5) && sameGradeBand(pm, pm) && !sameGradeBand(e5, e6) && !sameGradeBand(e6, pm) && !sameGradeBand(pm, m1) && !sameGradeBand(pm, { division: 'middle', class_name: '예비고1' }), 'V13.262 야차전 학년: 초5 · 초6 · 예비중1은 자기 학년끼리만(중1 · 예비고1과 안 붙는다)');
  assert(rankGrade(e5) === '초5' && rankGrade(e6) === '초6' && rankGrade(pm) === '예비중1' && rankGrade(m1) === '중1' && gradeOf('예비중1') === '예비중1', 'V13.262 순위 학년: 초5 · 초6 · 예비중1 · 중1이 따로');
  assert(rankBand({ class_name: '예비중1' }, es) === `${ES}|elementary|예비중1` && rankBand({ class_name: '초5' }, es) !== rankBand({ class_name: '초6' }, es), 'V13.262 펫 아레나 랭크 묶음: 초등 학년마다 따로');
  const sOf = () => es;
  assert(teamOf({}, pm, sOf)?.name === '예비중1' && teamOf({}, pm, sOf).key !== teamOf({}, e6, sOf).key && teamOf({}, e5, sOf).school === 'SUMUS 초등', 'V13.262 학교 대항전: 초등도 학년마다 한 팀');
  assert(gradeExtraMs('초5') >= gradeExtraMs('초6') && gradeExtraMs('초6') >= gradeExtraMs('예비중1') && gradeExtraMs('예비중1') >= gradeExtraMs('중2'), 'V13.262 던전 생각 시간: 초등은 중학생보다 조금 더');
  assert(gradeBooks('elementary') && gradeBooks('middle') && !gradeBooks('high'), 'V13.262 초등 학생 화면은 중등처럼 학년 단어장 · 범위 하나씩 고르기');

  /* ---------- 학년 올리기 흐름 · 부를 넘는 옮기기 규칙 ---------- */
  const wonilRef = DEFAULT_SCHOOLS.find(s => s.id === 'wonil-middle');
  assert(nextClassOf(es, '초5') === '초6' && nextClassOf(es, '초6') === '예비중1' && nextClassOf(es, '예비중1') === '' && nextClassOf(wonilRef, '중1') === '중2' && nextClassOf(wonilRef, '중2') === '중3' && nextClassOf(wonilRef, '중3') === '예비고1', 'V13.262 반 전체 학년 올리기 순서: 초5 → 초6 → 예비중1, 중1 → 중2 → 중3 → 예비고1');
  assert(crossDivisionMove('elementary', '예비중1', 'middle', '중1') && !crossDivisionMove('elementary', '예비중1', 'middle', '중2') && !crossDivisionMove('elementary', '초6', 'middle', '중1')
    && !crossDivisionMove('middle', '예비고1', 'high', '고1A') && !crossDivisionMove('high', '고1A', 'middle', '중3') && !crossDivisionMove('middle', '중1', 'elementary', '예비중1'), 'V13.262 부를 넘는 옮기기는 예비중1 → 중1만(중등 ↔ 고등 · 거꾸로는 안 됨)');

  /* ---------- 운영 state: 새 학교와 반만 더한다 ---------- */
  const old = emptyState();
  old.schools = old.schools.filter(s => s.id !== ES);
  old.signupCodes = old.signupCodes.filter(r => r.school_id !== ES && r.class_name !== '중1'); // 운영 state에는 중1 코드가 없다
  old.profiles.push(
    { id: 'old-admin', role: 'teacher', username: 'old_admin', display_name: '관리자', owner: true, teacher_role: 'admin', active: true, school_ids: old.schools.map(s => s.id), division_ids: ['middle', 'high'], active_division: 'high', active_school_id: 'danwon-high' },
    { id: 'old-w2', role: 'student', username: 'old_w2', display_name: '원일중2', active: true, class_name: '중2', school_id: 'wonil-middle', school: '원일중', division: 'middle' },
    { id: 'old-h1', role: 'student', username: 'old_h1', display_name: '단원고1', active: true, class_name: '고1A', school_id: 'danwon-high', school: '단원고', division: 'high' }
  );
  old.sessions.push({ id: 'old-s1', student_id: 'old-w2', division: 'middle', school_id: 'wonil-middle', school: '원일중', total: 10, correct: 9, created_at: 1 });
  const before = { order: old.schools.map(s => s.id).join(), schools: JSON.stringify(old.schools), codes: JSON.stringify(old.signupCodes), students: JSON.stringify(old.profiles.filter(p => p.role === 'student')), sessions: JSON.stringify(old.sessions) };
  migrateState(old);
  const admin = old.profiles.find(p => p.id === 'old-admin');
  assert(old.schools.filter(s => s.id === ES).length === 1 && old.schools.filter(s => s.id !== ES).map(s => s.id).join() === before.order && JSON.stringify(old.schools.filter(s => s.id !== ES)) === before.schools,
    'V13.262 운영 state: SUMUS 초등이 한 번 더해지고 기존 학교(순서 · id · 칸)는 그대로');
  assert(JSON.stringify(old.profiles.filter(p => p.role === 'student')) === before.students && JSON.stringify(old.sessions) === before.sessions && JSON.stringify(old.signupCodes) === before.codes, 'V13.262 기존 학생 · 기록 · 가입 코드는 바뀌지 않는다');
  assert(admin.school_ids.includes(ES) && admin.division_ids.join() === 'elementary,middle,high' && admin.active_school_id === 'danwon-high', 'V13.262 관리자 담당에 SUMUS 초등 · 초등부가 더해진다(지금 보던 학교는 그대로)');
  const oldRows = signupCodeRows(old, old.schools);
  assert(oldRows.filter(r => r.school_id === ES).map(r => r.class_name).join() === '초5,초6,예비중1' && oldRows.filter(r => r.school_id === ES || r.class_name === '중1').every(r => !r.code && !r.active)
    && oldRows.filter(r => r.class_name === '중1').map(r => r.school_id).join() === 'wonil-middle,danwon-middle', 'V13.262 가입 코드 표: 초5 · 초6 · 예비중1 · 중1 줄은 "코드 없음"(선생님이 새 코드를 만든다)');
  migrateState(old);
  assert(old.schools.filter(s => s.id === ES).length === 1 && !migrateState(old), 'V13.262 서버가 다시 켜져도 SUMUS 초등은 한 번만, 더 바뀌는 것 없음');

  /* ---------- 학생 · 선생님 ---------- */
  const state = emptyState();
  const hash = await passwordHash('QaElPass1!');
  const NAMES = { [ES]: 'SUMUS 초등', 'wonil-middle': '원일중', 'danwon-middle': '단원중', 'danwon-high': '단원고' };
  const DIV = { [ES]: 'elementary', 'wonil-middle': 'middle', 'danwon-middle': 'middle', 'danwon-high': 'high' };
  const student = (id, schoolId, cls) => ({ id, username: id, display_name: id, role: 'student', active: true, class_name: cls, school_id: schoolId, school: NAMES[schoolId], division: DIV[schoolId], password_hash: hash, created_at: Date.now() - 86400000 });
  state.profiles.push(
    { id: 'qa-el-admin', username: 'qa_el_admin', display_name: '관리자', role: 'teacher', teacher_role: 'admin', owner: true, active: true, password_hash: hash, school_ids: state.schools.map(s => s.id), active_division: 'elementary', active_school_id: ES },
    { id: 'qa-el-t', username: 'qa_el_t', display_name: '초등 선생님', role: 'teacher', teacher_role: 'teacher', active: true, password_hash: hash, school_ids: [ES] },
    student('qa-el-5a', ES, '초5'), student('qa-el-5b', ES, '초5'), student('qa-el-6a', ES, '초6'),
    student('qa-el-pa', ES, '예비중1'), student('qa-el-pb', ES, '예비중1'), student('qa-el-pc', ES, '예비중1'),
    student('qa-el-w3', 'wonil-middle', '예비고1'), student('qa-el-w1', 'wonil-middle', '중2'), student('qa-el-d3', 'danwon-middle', '예비고1'), student('qa-el-h1', 'danwon-high', '고1A')
  );
  migrateState(state);
  const elT = state.profiles.find(p => p.id === 'qa-el-t');
  assert(elT.division_ids.join() === 'elementary' && elT.active_division === 'elementary' && elT.active_school_id === ES, 'V13.262 초등만 맡은 선생님 계정: 맡은 부 초등 · 보는 학교 SUMUS 초등');
  const t = {};
  for (const p of state.profiles.filter(x => x.id.startsWith('qa-el-'))) t[p.id] = (await service(state, 'POST', '/login', { username: p.username, password: 'QaElPass1!', division: p.role === 'teacher' ? 'elementary' : p.division, role: p.role === 'teacher' ? 'teacher' : undefined }, null))._cookie;
  await expectStatus(403, () => service(state, 'POST', '/login', { username: 'qa-el-pa', password: 'QaElPass1!', division: 'middle' }, null), 'V13.262 초등 학생이 중등부로 로그인하면 "초등부로 로그인해 주세요"');
  const boot = id => service(state, 'GET', '/bootstrap', {}, t[id]);

  /* ---------- 단어: 1800을 예비중1도 함께(복사 없이) ---------- */
  const pa = await boot('qa-el-pa');
  const view = pa.books.find(b => b.id === prehigh1Book.id);
  const ids = list => list.map(w => w.id).join();
  assert(pa.books.length === 1 && view && view.grade === '예비중1' && view.school_id === ES && view.words.length === 1800 && ids(view.words) === ids(prehigh1Book.words) && view.words.every(w => !w.accepted_meanings) && view.source === prehigh1Book.source,
    'V13.262 예비중1 학생 첫 화면: 1800 단어장 하나(같은 책 id · 같은 단어 id 1800개, 정답 인정 목록은 안 보냄)');
  assert(pa.profile.division === 'elementary' && pa.profile.school === 'SUMUS 초등' && pa.profile.class_name === '예비중1' && pa.schools.length === 1 && pa.schools[0].id === ES && !pa.daily_quest, 'V13.262 예비중1 학생: 초등부 · SUMUS 초등 · 예비중1(학교는 자기 학교만)');
  assert(!pa.shared_books.length && !visibleSharedBooks(es, '예비중1').length, 'V13.262 고등 공용 단어장(능률VOCA 어원편)은 예비중1에게 안 보인다');
  assert(bookForSchool(prehigh1Book, es) === bookForSchool(prehigh1Book, es) && prehigh1Book.grade === '예비고1' && prehigh1Book.school_id === 'wonil-middle' && prehigh1Book.words.every(w => w.grade === '예비고1'), 'V13.262 보기는 학교마다 한 번 만들고, 원래 책(원일중 · 예비고1)은 바뀌지 않는다');
  const w3 = await boot('qa-el-w3');
  const own = w3.books.find(b => b.id === prehigh1Book.id);
  assert(own && own.school_id === 'wonil-middle' && own.grade === '예비고1' && own.title === prehigh1Book.title && own.words.length === 1800 && ids(own.words) === ids(prehigh1Book.words), 'V13.262 원일중 예비고1에게 보이던 1800은 그대로');
  const d3 = await boot('qa-el-d3'), w1 = await boot('qa-el-w1'), h1 = await boot('qa-el-h1'), b5 = await boot('qa-el-5a');
  assert(!d3.books.some(b => b.id === prehigh1Book.id) && !w1.books.some(b => b.id === prehigh1Book.id) && !h1.books.some(b => b.id === prehigh1Book.id), 'V13.262 1800은 단원중 예비고1 · 원일중 중2 · 고등학생에게는 전처럼 안 보인다');
  assert(b5.books.length === 0 && b5.profile.class_name === '초5' && !b5.daily_quest, 'V13.262 초5는 아직 단어장이 없다(PR 2에서 넣음)');
  const studentUi = source('../public/modules/student.js');
  assert(studentUi.includes('export const noWordsYet = A => A.data?.profile?.role === \'student\' && !(A.data.books || []).some(book => (book.words || []).length) && !hasSharedUnits(A);') && studentUi.includes('준비 중이에요</b>'),
    'V13.262 초5 · 초6은 단어장 자리에 "단어 준비 중" 안내(빈 화면 · 오류 없음)');
  const started = await service(state, 'POST', '/practice/start', { school: 'SUMUS 초등', range_codes: ['1일'], mode: 'write_meaning', target: 10, run_mode: 'practice' }, t['qa-el-pa']);
  const practice = state.practices.find(x => x.id === started.id);
  assert(practice && practice.words.length === 30 && practice.words.every((id, i) => id === prehigh1Book.words[i].id) && practice.division === 'elementary', 'V13.262 예비중1이 1일로 연습을 시작하면 1800의 1일 30단어(같은 id)에서 나온다');
  const picked = prehigh1Book.words.slice(30, 35).map(w => w.id);
  const byIds = await service(state, 'POST', '/practice/start', { school: 'SUMUS 초등', mode: 'write_meaning', word_ids: picked, cover_all: true, run_mode: 'practice' }, t['qa-el-pb']);
  assert(state.practices.find(x => x.id === byIds.id)?.words.slice().sort().join() === picked.slice().sort().join(), 'V13.262 예비중1 단어 학습에서 고른 단어로 시험(중등과 같은 길)');
  await expectStatus(400, () => service(state, 'POST', '/practice/start', { school: 'SUMUS 초등', range_codes: ['1일'], mode: 'write_meaning', target: 10, run_mode: 'practice' }, t['qa-el-5a']), 'V13.262 초5는 1800 범위로 연습할 수 없다(자기 반 책만)');

  /* ---------- 선생님 화면 ---------- */
  const adminBoot = await boot('qa-el-admin');
  assert(adminBoot.divisions.join() === 'elementary,middle,high' && adminBoot.all_schools[0]?.id === ES && adminBoot.all_schools.some(s => s.id === 'wonil-middle') && adminBoot.schools.map(s => s.id).join() === ES, 'V13.262 관리자 첫 화면: 부 셋 · 학교 칩 맨 앞에 SUMUS 초등');
  assert(adminBoot.signup_codes.filter(r => r.school_id === ES).map(r => r.class_name).join() === '초5,초6,예비중1' && adminBoot.books.some(b => b.id === prehigh1Book.id && b.grade === '예비중1'), 'V13.262 관리자 SUMUS 초등: 가입 코드 표 초5 · 초6 · 예비중1, 단어 탭에 예비중1 1800');
  const code = await service(state, 'POST', '/teacher/signup-codes', { school_id: ES, class_name: '초5', regenerate: true }, t['qa-el-admin']);
  const check = checkSignupCode(state, { code: code.code.code });
  assert(check.school === 'SUMUS 초등' && check.class_name === '초5' && check.division === 'elementary', 'V13.262 초5 가입 코드를 만들면 가입 화면 확인에 "SUMUS 초등 · 초5"');
  const tBoot = await boot('qa-el-t');
  assert(tBoot.all_schools.map(s => s.id).join() === ES && tBoot.divisions.join() === 'elementary' && tBoot.profiles.every(p => p.school_id === ES), 'V13.262 초등을 맡은 선생님: 학교 칩 · 학생 목록에 초등만');
  const ov = await service(state, 'GET', '/teacher/overview', {}, t['qa-el-t']);
  assert(ov.students.length === 6 && ov.students.every(r => r.school_id === ES) && ov.schools.map(s => s.id).join() === ES, 'V13.262 초등 선생님의 학생 표: 초등 학생 6명만');
  const adminOv = await service(state, 'GET', '/teacher/overview', {}, t['qa-el-admin']);
  assert(adminOv.schools[0]?.id === ES && adminOv.schools[0].division === 'elementary' && adminOv.students.some(r => r.school_id === ES) && adminOv.students.some(r => r.school_id === 'danwon-high'), 'V13.262 관리자 학생 표 · 학교별 숫자에 SUMUS 초등');
  await expectStatus(403, () => service(state, 'PATCH', '/students/qa-el-w1', { display_name: '원일 바꿈' }, t['qa-el-t']), 'V13.262 초등 선생님은 중학생을 고칠 수 없다');
  await expectStatus(404, () => service(state, 'GET', '/teacher/student-card/qa-el-h1', {}, t['qa-el-t']), 'V13.262 초등 선생님은 고등학생 상세 창을 못 연다(맡지 않은 학교 학생은 없는 학생처럼)');
  await expectStatus(403, () => service(state, 'POST', '/teacher/students/bulk', { action: 'move', student_ids: ['qa-el-pa'], school_id: 'wonil-middle', class_name: '중1' }, t['qa-el-t']), 'V13.262 초등 선생님은 예비중1을 중학교로 옮길 수 없다(맡지 않은 학교 · 관리자만)');

  /* ---------- 반 전체 학년 올리기(관리자, SUMUS 초등) ---------- */
  const tt = t['qa-el-admin'];
  const preview = await service(state, 'GET', '/teacher/class-move', { from: '초6', to: '예비중1' }, tt);
  assert(preview.school_id === ES && preview.count === 1 && preview.already === 3 && !READ_POSTS.has('/api/teacher/class-move') && !VIEW_POSTS.has('/api/teacher/class-move'), 'V13.262 미리보기 초6 → 예비중1(GET): 예비중1이 이미 있으면 먼저 옮기라고 알려 준다');
  await expectStatus(409, () => service(state, 'POST', '/teacher/class-move', { from: '초6', to: '예비중1', count: 1 }, tt), 'V13.262 예비중1 반에 학생이 남아 있으면 초6 → 예비중1을 막는다(두 반이 섞이지 않게)');
  await expectStatus(400, () => service(state, 'GET', '/teacher/class-move', { from: '예비중1', to: '중1' }, tt), 'V13.262 반 전체 학년 올리기는 같은 학교 안에서만(예비중1 → 중1은 학생 상세 창 · 여러 명 처리로)');

  /* ---------- 예비중1 → 중1(관리자만) ---------- */
  const pa0 = state.profiles.find(p => p.id === 'qa-el-pa');
  pa0.pets = [{ key: 'dog', first: true, acquired_at: 1 }];
  state.mastery['qa-el-pa'] = { [prehigh1Book.words[0].id]: { correct: 2, wrong: 0, streak: 2 } };
  // V13.263 옮기기 전후로 코인 · 레벨 · 연속 학습 · 펫 · 최근 공부가 같게 보인다(기록의 division은 그대로 elementary).
  const DAY = 86400000;
  state.practices = state.practices.filter(x => x.student_id !== 'qa-el-pa'); // 풀던 연습이 옮길 때 끝나며 기록이 하나 늘지 않게
  for (let i = 0; i < 6; i++) state.sessions.push({ id: `qa-el-h${i}`, student_id: 'qa-el-pa', division: 'elementary', school_id: ES, school: 'SUMUS 초등', grade: '예비중1', mode: 'write_meaning', run_mode: 'practice', range_codes: ['1일'],
    total: 40, correct: 38, score: 95, score_total: 40, score_correct: 38, answered_count: 40, xp: 900, points: 30, reward_points: 30, best_combo: 9, created_at: Date.now() - (5 - i) * DAY, ended_at: Date.now() - (5 - i) * DAY });
  const seen = async () => {
    clearOverviewCache();
    const b = await boot('qa-el-pa'), row = (await service(state, 'GET', '/teacher/overview', {}, tt)).students.find(r => r.id === 'qa-el-pa'), card = await service(state, 'GET', '/teacher/student-card/qa-el-pa', {}, tt);
    return { b, row, card };
  };
  // 학교 · 반 이름처럼 옮기면 바뀌는 칸은 빼고 모두 비교한다.
  const pick = ({ b, row, card }) => {
    const { school_id: _a, class_name: _b, ...cells } = row, { student: _c, practices: _d, at: _e, server_time: _s, word_mastery: _f, ...sheet } = card;
    return { stats: b.stats, cells, sheet };
  };
  const beforeMove = pick(await seen());
  await service(state, 'PATCH', '/students/qa-el-pa', { school_id: 'wonil-middle', class_name: '중1' }, tt);
  t['qa-el-pa'] = (await service(state, 'POST', '/login', { username: 'qa-el-pa', password: 'QaElPass1!', division: 'middle' }, null))._cookie;
  const afterMove = pick(await seen());
  assert(beforeMove.stats.points_balance > 0 && beforeMove.stats.level > 1 && beforeMove.stats.streak >= 5 && beforeMove.stats.pets.length === 1 && beforeMove.cells.last > 0 && beforeMove.sheet.practice_count === 6, `V13.263 (준비) 옮기기 전 예비중1 학생에게 코인 · 레벨 · 연속 학습이 있다`);
  assert(JSON.stringify(afterMove) === JSON.stringify(beforeMove), `V13.263 예비중1 → 중1로 옮겨도 코인 · 경험치 · 레벨 · 연속 학습 · 펫 · 최근 공부가 그대로 보인다(학생 · 선생님 표 · 상세 창)`);
  const moved = state.profiles.find(p => p.id === 'qa-el-pa');
  assert(moved.school_id === 'wonil-middle' && moved.school === '원일중' && moved.division === 'middle' && moved.class_name === '중1' && moved.pets.length === 1 && state.mastery['qa-el-pa'][prehigh1Book.words[0].id].correct === 2 && state.sessions.every(s => s.student_id !== 'qa-el-pa' || s.division === 'elementary'),
    'V13.262 학생 상세 창: 관리자가 예비중1 → 원일중 중1로 옮긴다(펫 · 단어 기록 그대로, 지난 기록은 바꾸지 않음)');
  await expectStatus(400, () => service(state, 'PATCH', '/students/qa-el-5a', { school_id: 'wonil-middle', class_name: '중1' }, tt), 'V13.262 초5는 중학교로 옮길 수 없다(예비중1만)');
  await expectStatus(400, () => service(state, 'PATCH', '/students/qa-el-pb', { school_id: 'wonil-middle', class_name: '중2' }, tt), 'V13.262 예비중1은 중1로만 옮긴다(중2는 막힘)');
  await expectStatus(400, () => service(state, 'PATCH', '/students/qa-el-w3', { school_id: 'danwon-high', class_name: '고1A' }, tt), 'V13.262 중등 → 고등 옮기기는 그대로 막힌다');
  await expectStatus(400, () => service(state, 'PATCH', '/students/qa-el-h1', { school_id: 'wonil-middle', class_name: '중3' }, tt), 'V13.262 고등 → 중등 옮기기도 그대로 막힌다');
  await expectStatus(400, () => service(state, 'POST', '/teacher/students/bulk', { action: 'move', student_ids: ['qa-el-pb', 'qa-el-6a'], school_id: 'danwon-middle', class_name: '중1' }, tt), 'V13.262 여러 명 처리: 예비중1이 아닌 학생이 섞이면 아무도 옮기지 않는다');
  assert(state.profiles.find(p => p.id === 'qa-el-pb').school_id === ES && state.profiles.find(p => p.id === 'qa-el-6a').class_name === '초6', 'V13.262 막히면 한 명도 바뀌지 않는다');
  const bulk = await service(state, 'POST', '/teacher/students/bulk', { action: 'move', student_ids: ['qa-el-pb', 'qa-el-pc'], school_id: 'danwon-middle', class_name: '중1' }, tt);
  assert(bulk.count === 2 && ['qa-el-pb', 'qa-el-pc'].every(id => { const x = state.profiles.find(p => p.id === id); return x.school_id === 'danwon-middle' && x.class_name === '중1' && x.division === 'middle'; }), 'V13.262 여러 명 처리: 관리자가 예비중1 2명을 단원중 중1로 옮긴다');
  const after = await service(state, 'GET', '/teacher/class-move', { from: '초6', to: '예비중1' }, tt);
  assert(after.already === 0 && after.count === 1, 'V13.262 예비중1을 모두 중학교로 옮긴 뒤에는 초6 → 예비중1을 할 수 있다');
  const go = await service(state, 'POST', '/teacher/class-move', { from: '초6', to: '예비중1', count: 1 }, tt);
  const go2 = await service(state, 'POST', '/teacher/class-move', { from: '초5', to: '초6', count: 2 }, tt);
  assert(go.moved === 1 && go2.moved === 2 && state.profiles.find(p => p.id === 'qa-el-6a').class_name === '예비중1' && state.profiles.filter(p => p.class_name === '초6').length === 2 && state.profiles.find(p => p.id === 'qa-el-6a').school_id === ES, 'V13.262 반 전체 학년 올리기: 초6 → 예비중1, 초5 → 초6(같은 학교 안)');
  const nowPm = await boot('qa-el-6a');
  assert(nowPm.books.length === 1 && nowPm.books[0].id === prehigh1Book.id && nowPm.books[0].grade === '예비중1', 'V13.262 예비중1이 된 학생은 다음 첫 화면부터 1800을 본다');
  const wonilT = state.profiles.find(p => p.id === 'qa-el-admin');
  wonilT.active_division = 'middle'; wonilT.active_school_id = 'wonil-middle';
  const m12 = await service(state, 'GET', '/teacher/class-move', { from: '중1', to: '중2' }, tt);
  assert(m12.count === 1 && m12.already === 1 && m12.from === '중1', 'V13.262 원일중 중1 → 중2 미리보기(중2가 남아 있으면 막힌다: 중2 → 중3을 먼저)');
  await expectStatus(403, () => service(state, 'PATCH', '/students/qa-el-5b', { school_id: 'wonil-middle', class_name: '중1' }, t['qa-el-t']), 'V13.262 선생님 권한은 중학교로 옮기기를 못 한다');

  /* ---------- 화면 코드 ---------- */
  const app = source('../public/app.js'), teacherUi = source('../public/modules/teacher.js'), adminUi = source('../public/modules/teacher-admin.js'), classUi = source('../public/modules/teacher-class.js'), stUi = source('../public/modules/teacher-students.js'), teacherRoles = source('./teacher-roles.mjs'), svc = source('./service.mjs');
  assert(app.includes('data-division="elementary"') && app.includes('>초등부</button>') && app.includes('const divisionName = divisionLabel(division);'), 'V13.262 학생 로그인 화면에 초등부 · 중등부 · 고등부');
  assert(teacherUi.includes('${DIVISIONS.map(d => group(d, divisionShort(d))).join(\'\')}') && classUi.includes('const chips = DIVISIONS.map(d => group(d))') && adminUi.includes('const DIV = DIVISIONS.map(d => [d, divisionShort(d)]);'), 'V13.262 선생님 학교 칩 · 수업 학교 고르기 · 선생님 계정 "맡은 부와 학교"에 초등 묶음');
  assert(!/const DIVISIONS = \['middle', 'high'\]/.test(svc + teacherRoles) && svc.includes("import { schoolClassAllowed, schoolGrades, schoolClasses, DIVISIONS, divisionLabel, crossDivisionMove }") && teacherRoles.includes("import { DIVISIONS, leadLabel } from '../public/modules/school-classes.js';"), 'V13.262 부 목록은 school-classes.js 한 곳(서버 · 권한 표가 같이 쓴다)');
  assert(stUi.includes('const moveSchools = (A, division, classNames) =>') && stUi.includes("A.isAdmin && classNames.length && classNames.every(c => crossDivisionMove(division, c, x.division, '중1'))") && teacherUi.includes('nextClassOf('), 'V13.262 학생 상세 창 · 여러 명 처리: 관리자에게만 예비중1 → 중학교 중1, 학년 올리기는 다음 반을 자동으로');
}
