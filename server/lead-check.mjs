// V13.275 초등 책임 · 초등 단어장 등록 · 예비중1 → 중1 요청/승인 검사. 바뀐 규칙마다:
// - 책임은 teacher_role 'teacher' + lead: true로만 저장(옛 버전으로 되돌리면 일반 선생님, 관리자가 되지 않음).
// - 책임으로 관리자 전용 요청 전부 막힘 · 맡지 않은 부의 학교/학생/시험으로 모든 선생님 요청을 보내도 바뀌는 것 · 새는 것 없음.
// - 단어 파일: 초5 · 초6(관리자 · 책임), 예비중1 · 고등은 안 됨, 앱에 든 책 · 다른 학교 책은 그대로. 올린 단어로 연습 · 시험 · 과제 · 야차전 · 몬스터 · 던전 · 놀이터가 된다.
// - 학년 올리기: 책임은 바로 다음 반으로만. 예비중1 → 중1은 요청만, 승인 · 돌려보내기는 관리자만. 요청 목록 상한 · 정리.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service, allBooks } from './service.mjs';
import { examAdmin } from './exam-admin.mjs';
import { STATE_BUDGET_KB } from './perf-budget.mjs';
import { PRUNE_RULES } from './autoclean.mjs';
import { clearOverviewCache } from './teacher-overview.mjs';
import { clearTodoCache } from './teacher-todo.mjs';
import { prehigh1Book } from './prehigh1-vocab.mjs';
import { TEACHER_ROUTES, isAdmin, isLead, teacherRole, roleName, ADMIN_ONLY_MESSAGE, LEAD_ONLY_MESSAGE, migrateTeacherAccounts } from './teacher-roles.mjs';
import { MOVE_REQUESTS_MAX, RETURNED_DAYS, tidyMoveRequests, addMoveRequests } from './move-requests.mjs';
import { ELEMENTARY_SCHOOL_ID as ES, importClasses, schoolClasses, leadLabel } from '../public/modules/school-classes.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const call = async (state, method, path, body, token) => {
  const admin = await examAdmin(state, method, path, body || {}, token);
  return admin !== undefined ? admin : service(state, method, path, body || {}, token);
};
const caught = async fn => { try { await fn(); return null; } catch (error) { return error; } };
const pathOf = (match, id) => typeof match === 'string' ? match : match.source.replace(/^\^/, '').replace(/\$$/, '').replace(/\[\^\/\]\+|\[\\w-\]\+/g, id).replace(/\\\//g, '/');
// 시험용 단어(운영 데이터가 아니다).
const TEST_WORDS = ['apple 사과', 'river 강', 'winter 겨울', 'pencil 연필', 'window 창문', 'doctor 의사', 'yellow 노란색', 'kitchen 부엌', 'teacher 교사', 'monkey 원숭이', 'bridge 다리', 'summer 여름', 'garden 정원', 'planet 행성', 'spoon 숟가락', 'mirror 거울', 'ticket 표', 'island 섬', 'blanket 담요', 'hammer 망치']
  .map((line, i) => { const [word, meaning] = line.split(' '); return { range_code: i < 10 ? '1' : '2', word, meaning }; });

export async function runLeadChecks(assert, expectStatus) {
  const state = emptyState();
  const hash = await passwordHash('QaLead-12345');
  const NAMES = { [ES]: 'SUMUS 초등', 'wonil-middle': '원일중', 'danwon-middle': '단원중', 'danwon-high': '단원고' }, DIV = { [ES]: 'elementary', 'wonil-middle': 'middle', 'danwon-middle': 'middle', 'danwon-high': 'high' };
  const student = (id, schoolId, cls, name = id) => ({ id, username: id, display_name: name, role: 'student', active: true, class_name: cls, school_id: schoolId, school: NAMES[schoolId], division: DIV[schoolId], password_hash: hash, created_at: Date.now() - 86400000, avatar_key: 'dog', pets: [{ key: 'dog', first: true, acquired_at: 1 }] });
  state.profiles.push({ id: 'ld-admin', username: 'ld_admin', display_name: '원장', role: 'teacher', teacher_role: 'admin', owner: true, active: true, password_hash: hash, school_ids: [], active_division: 'elementary', active_school_id: ES },
    student('ld-5a', ES, '초5', '초오가'), student('ld-5b', ES, '초5', '초오나'), student('ld-6a', ES, '초6', '초육가'),
    student('ld-pa', ES, '예비중1', '예비가'), student('ld-pb', ES, '예비중1', '예비나'), student('ld-pc', ES, '예비중1', '예비다'),
    student('ld-w2', 'wonil-middle', '중2', '쉿쉿중학생'), student('ld-d1', 'danwon-middle', '중1', '쉿쉿단원중'), student('ld-h1', 'danwon-high', '고1A', '쉿쉿고등학생'));
  migrateState(state);
  const profile = id => state.profiles.find(p => p.id === id);
  const login = async (username, division, password = 'QaLead-12345') => (await service(state, 'POST', '/login', { username, password, division }, null))._cookie;
  const t = { admin: await login('ld_admin', 'elementary') };
  for (const id of ['ld-5a', 'ld-5b', 'ld-6a', 'ld-pa']) t[id] = await login(id, 'elementary');

  /* ---------- 1. 책임 계정: 저장 모양 · 이름 · 되돌리기 ---------- */
  const make = async (username, role, school_ids) => {
    const out = await service(state, 'POST', '/teacher/accounts', { username, display_name: username, role, school_ids, password: 'First-pass-1' }, t.admin), p = profile(out.account.id);
    let token = await login(username, 'high', 'First-pass-1');
    await service(state, 'PATCH', '/profile/password', { current_password: 'First-pass-1', new_password: 'QaLead-12345' }, token);
    return { ...out.account, p, token: await login(username, 'high') };
  };
  const lead = await make('ld_lead', 'lead', [ES]), plain = await make('ld_plain', 'teacher', [ES]), mid = await make('ld_mid', 'lead', ['danwon-middle']);
  t.lead = lead.token; t.plain = plain.token; t.mid = mid.token;
  assert(lead.p.teacher_role === 'teacher' && lead.p.lead === true && lead.role === 'lead' && lead.role_name === '초등 책임' && isLead(lead.p) && !isAdmin(lead.p), 'V13.275 책임 계정: teacher_role은 teacher 그대로, lead: true를 따로 표시 · 초등만 맡으면 "초등 책임"');
  // 옛 버전(13.270)의 관리자 판정 그대로: lead를 모르는 코드에서도 관리자가 아니다.
  const oldIsAdmin = p => p?.role === 'teacher' && (p.owner === true || p.teacher_role !== 'teacher');
  assert(!oldIsAdmin(lead.p) && !oldIsAdmin(mid.p) && oldIsAdmin(profile('ld-admin')), 'V13.275 옛 버전으로 되돌리면 책임은 일반 선생님으로 보인다(관리자가 되지 않는다)');
  assert(mid.role_name === '중등 책임' && roleName({ ...lead.p, division_ids: ['elementary', 'middle'] }) === '책임' && leadLabel(['elementary']) === '초등 책임' && roleName(plain.p) === '선생님' && !plain.p.lead, 'V13.275 이름: 중등만 맡으면 "중등 책임", 여러 부면 "책임", 일반 선생님은 표시 없음');
  assert(lead.p.division_ids.join() === 'elementary' && lead.p.school_ids.join() === ES && lead.p.active_school_id === ES, 'V13.275 책임도 맡은 학교 · 부만');
  await expectStatus(400, () => service(state, 'POST', '/teacher/accounts', { username: 'ld_none', display_name: '없음', role: 'lead', school_ids: [], password: 'First-pass-1' }, t.admin), 'V13.275 책임은 맡은 학교가 있어야 한다');
  await expectStatus(400, () => service(state, 'POST', '/teacher/accounts', { username: 'ld_odd', display_name: '이상', role: 'owner', school_ids: [ES], password: 'First-pass-1' }, t.admin), 'V13.275 없는 권한 이름은 안 된다');
  await expectStatus(409, () => service(state, 'PATCH', '/teacher/accounts/ld-admin', { role: 'lead' }, t.admin), 'V13.275 원래 관리자는 책임으로도 내릴 수 없다');
  const change = async (id, body) => (await service(state, 'PATCH', `/teacher/accounts/${id}`, body, t.admin)).account;
  await change(plain.id, { lead: true });
  assert(!plain.p.lead && teacherRole(plain.p) === 'teacher', 'V13.275 권한은 role로만 바뀐다(lead 칸을 직접 보내도 안 바뀜)');
  assert((await change(plain.id, { role: 'lead' })).role === 'lead' && plain.p.lead === true && (await change(plain.id, { role: 'admin' })).role === 'admin' && !('lead' in plain.p) && plain.p.teacher_role === 'admin'
    && (await change(plain.id, { role: 'teacher', school_ids: [ES] })).role === 'teacher' && !('lead' in plain.p) && plain.p.teacher_role === 'teacher', 'V13.275 권한 바꾸기: 선생님 → 책임 → 관리자 → 선생님, 책임 표시는 책임일 때만 남는다');
  const odd = { profiles: [{ id: 'a', role: 'teacher', owner: true, teacher_role: 'admin', active: true, lead: true }, { id: 'b', role: 'teacher', teacher_role: 'teacher', active: true, lead: 'yes' }], teacherLog: [] };
  migrateTeacherAccounts(odd);
  assert(odd.profiles.every(p => !('lead' in p)), 'V13.275 시작 정리: 관리자나 이상한 값의 책임 표시는 지운다');

  /* ---------- 2. 관리자 전용 요청 전부 막힘 · 책임 줄은 책임 · 관리자만 ---------- */
  const adminRoutes = TEACHER_ROUTES.filter(r => r.need === 'admin'), leadRoutes = TEACHER_ROUTES.filter(r => r.need === 'lead');
  for (const route of adminRoutes) {
    const copy = structuredClone(state), error = await caught(() => call(copy, route.method, pathOf(route.match, 'x1'), {}, t.lead));
    assert(error?.status === 403 && error.message === ADMIN_ONLY_MESSAGE, `V13.275 책임도 막힘(관리자만): ${route.method} ${pathOf(route.match, 'x1')}`);
  }
  const names = list => list.map(r => `${r.method} ${pathOf(r.match, 'x1')}`);
  for (const must of ['DELETE /students/x1', 'POST /teacher/storage-trim', 'GET /teacher/storage-trim', 'GET /teacher/storage-archive', 'GET /teacher/accounts', 'POST /teacher/accounts', 'PATCH /teacher/accounts/x1', 'POST /teacher/accounts/x1/password', 'POST /teacher/settings', 'POST /teacher/battle-settings', 'POST /teacher/timing-daily', 'POST /meaning-aliases/x1', 'DELETE /meaning-aliases/x1', 'DELETE /meaning-aliases/x1/x1', 'POST /teacher/move-requests/decide'])
    assert(names(adminRoutes).includes(must), `V13.275 표: 관리자만 ${must}`);
  assert(names(leadRoutes).sort().join() === ['GET /teacher/class-move', 'GET /teacher/move-requests', 'POST /teacher/class-move', 'POST /teacher/move-requests', 'POST /vocab-import/commit', 'POST /vocab-import/preview'].join(), 'V13.275 표: 책임이 더 할 수 있는 일은 단어장 등록 · 학년 올리기 · 옮기기 요청뿐');
  for (const route of leadRoutes) {
    const no = await caught(() => call(structuredClone(state), route.method, route.match, {}, t.plain)), yes = await caught(() => call(structuredClone(state), route.method, route.match, {}, t.lead));
    assert(no?.status === 403 && no.message === LEAD_ONLY_MESSAGE && (!yes || ![ADMIN_ONLY_MESSAGE, LEAD_ONLY_MESSAGE].includes(yes.message)), `V13.275 일반 선생님은 막히고 책임은 지나간다: ${route.method} ${route.match}`);
  }

  /* ---------- 3. 다른 부: 모든 선생님 요청에 중등 · 고등 학교 · 학생 · 시험을 넣어 본다 ---------- */
  const now = Date.now();
  for (const [sid, school, cls] of [['ld-w2', 'wonil-middle', '중2'], ['ld-h1', 'danwon-high', '고1A']]) {
    state.exams.push({ id: `ex-${sid}`, title: `쉿쉿시험-${sid}`, class_name: cls, division: DIV[school], school_id: school, school: NAMES[school], range_codes: ['7'], exam_type: 'write_meaning', question_count: 4, active: true, start_at: now, due_at: now + 9e6, created_at: now, teacher_id: 'ld-admin' });
    state.assignments.push({ id: `as-${sid}`, title: `쉿쉿과제-${sid}`, class_name: cls, division: DIV[school], school_id: school, school: NAMES[school], range_codes: ['7'], active: true, due_at: now + 9e6, created_at: now, teacher_id: 'ld-admin' });
    state.sessions.push({ id: `ss-${sid}`, student_id: sid, division: DIV[school], school_id: school, school: NAMES[school], total: 10, correct: 9, created_at: now, ended_at: now, run_mode: 'test', range_codes: ['7'] });
    state.meaningDisputes.push({ id: `di-${sid}`, student_id: sid, division: DIV[school], school_id: school, school: NAMES[school], word_id: 'w', word: `쉿쉿단어-${sid}`, answer: 'x', answer_normalized: 'x', status: 'pending', created_at: now, source_type: 'practice', source_id: 'none' });
    state.examAttempts.push({ id: `at-${sid}`, exam_id: `ex-${sid}`, student_id: sid, status: 'submitted', score: 50, details: [], created_at: now, submitted_at: now });
  }
  // 다른 부에 있는 것만 뽑은 모습(하나라도 바뀌거나 늘면 다르다).
  const outside = s => JSON.stringify([s.profiles.filter(p => p.role === 'student' && p.division !== 'elementary'), ...['exams', 'assignments', 'sessions', 'meaningDisputes', 'extraBooks', 'tournaments', 'parties', 'rewardEvents'].map(k => (s[k] || []).filter(x => (x.school_id || x.school_ids?.[0] || '') !== ES)),
    s.examAttempts, s.signupCodes?.filter(c => c.school_id !== ES), (s.push?.notices || []).filter(n => n.school_id !== ES), s.meaningAliases, s.profiles.filter(p => p.role === 'teacher' && p.id !== lead.id)]);
  let sweeps = 0;
  for (const [school, sid, cls] of [['wonil-middle', 'ld-w2', '중2'], ['danwon-high', 'ld-h1', '고1A']]) {
    const next = cls === '중2' ? '중3' : '고1B', before = outside(state);
    const base = { school_id: school, schools: [{ school_id: school, range_codes: ['7'] }], school_ids: [school], student_ids: [sid], student_id: sid, division: DIV[school], grade: cls, class_name: cls, from: cls, to: next, count: 1, rows: TEST_WORDS, title: '바꿔치기', name: '바꿔치기', text: '바꿔치기', range_codes: ['7'],
      exam_type: 'write_meaning', question_count: 4, duration_sec: 300, passing_score: 80, max_attempts: 1, release_result: true, available_at: now, start_at: now, due_at: now + 9e6, target_questions: 10, amount: 10, multiplier: 2, start: now, end: now + 9e6, regenerate: true, active: false, username: 'ldx_new', password: 'Student-1234', display_name: '바꿔치기', action: 'approve_global', number: 1, correct: true, attempt_id: `at-${sid}`, minutes: 5 };
    for (const route of [...TEACHER_ROUTES].filter(r => ['teacher', 'lead'].includes(r.need))) for (const id of typeof route.match === 'string' ? [''] : [sid, `ex-${sid}`, `ss-${sid}`, `di-${sid}`, `at-${sid}`, `as-${sid}`]) {
      const path = pathOf(route.match, id), variants = [base, { ...base, school_id: undefined }];
      if (path === '/teacher/students/bulk') for (const action of ['coin', 'move', 'notice']) variants.push({ ...base, action }, { ...base, action, school_id: undefined });
      for (const body of variants) {
        const copy = structuredClone(state);
        clearOverviewCache(); clearTodoCache();
        let out = null; const error = await caught(async () => { out = await call(copy, route.method, path, body, t.lead); });
        sweeps++;
        const label = `${route.method} ${path}${body.school_id ? ` (school_id: ${school})` : ''}`;
        assert(outside(copy) === before, `V13.275 책임이 다른 부에 쓰지 못한다: ${label}`);
        assert(!/쉿쉿|바꿔치기.*ld-[wh]/.test(JSON.stringify(out || {})), `V13.275 책임에게 다른 부 학생 · 시험 · 단어가 새지 않는다: ${label}`);
        // 시험 관리 요청은 시험 번호로 학교를 정한다. 없는 번호는 404.
        if (body.school_id) assert(error?.status === 403 || (error?.status === 404 && path.startsWith('/admin/exams/') && id !== `ex-${sid}`), `V13.275 다른 부 school_id를 직접 보내면 403: ${label} (${error ? `${error.status} ${error.message}` : 'ok'})`);
      }
    }
  }
  clearOverviewCache(); clearTodoCache();
  assert(sweeps > 200, `V13.275 다른 부 요청을 모두 넣어 봤다(${sweeps}번)`);
  await expectStatus(403, () => service(structuredClone(state), 'POST', '/teacher/class-move', { school_id: 'wonil-middle', from: '중2', to: '중3', count: 1 }, t.mid), 'V13.275 중등 책임도 맡지 않은 중학교(원일중)의 학년은 올릴 수 없다');
  await expectStatus(403, () => service(structuredClone(state), 'POST', '/vocab-import/commit', { school: '원일중', grade: '중2', rows: TEST_WORDS }, t.mid), 'V13.275 학교 이름으로 보내도 맡지 않은 학교 단어장은 못 올린다');
  const leadBoot = await service(state, 'GET', '/bootstrap', {}, t.lead);
  assert(leadBoot.profile.lead === true && leadBoot.all_schools.map(s => s.id).join() === ES && !JSON.stringify(leadBoot).includes('쉿쉿') && leadBoot.signup_codes.every(r => r.school_id === ES), 'V13.275 책임 첫 화면: 초등만(중고등 학생 · 가입 코드 없음)');

  /* ---------- 4. 초등 단어장 등록 ---------- */
  assert(importClasses({ id: ES, division: 'elementary' }).join() === '초5,초6' && importClasses({ id: 'wonil-middle', division: 'middle' }).join() === schoolClasses('wonil-middle').join() && !importClasses({ id: 'danwon-high', division: 'high' }).length, 'V13.275 단어 파일을 올릴 반: 초5 · 초6, 중등은 전처럼, 고등은 없음');
  const boot = id => service(state, 'GET', '/bootstrap', {}, t[id]);
  assert((await boot('ld-5a')).books.length === 0, 'V13.275 (준비) 올리기 전 초5는 단어장이 없다');
  const builtin = JSON.stringify(allBooks(state).map(b => [b.id, b.words.length])), prem = JSON.stringify(prehigh1Book);
  for (const who of ['lead', 'admin']) for (const path of ['/vocab-import/preview', '/vocab-import/commit']) await expectStatus(400, () => service(state, 'POST', path, { school_id: ES, grade: '예비중1', rows: TEST_WORDS }, t[who]), `V13.275 예비중1에는 따로 올릴 수 없다(1800 단어장을 중등과 함께 봄): ${who} ${path}`);
  await expectStatus(400, () => service(state, 'POST', '/vocab-import/commit', { grade: '중2', rows: TEST_WORDS }, t.lead), 'V13.275 초등에 없는 학년(중2)으로는 못 올린다');
  await expectStatus(403, () => service(state, 'POST', '/vocab-import/commit', { school_id: ES, grade: '초5', rows: TEST_WORDS }, t.plain), 'V13.275 일반 초등 선생님은 단어장을 못 올린다');
  await expectStatus(403, () => service(state, 'POST', '/vocab-import/preview', { school_id: 'danwon-high', grade: '고1A', rows: TEST_WORDS }, t.admin), 'V13.275 고등은 관리자도 전처럼 단어 파일을 못 올린다');
  const preview = await service(state, 'POST', '/vocab-import/preview', { grade: '초5', rows: TEST_WORDS }, t.lead);
  assert(preview.school_id === ES && preview.grade === '초5' && preview.valid === 20 && preview.ranges.length === 2 && !state.extraBooks.length, 'V13.275 책임의 초5 미리보기(아직 저장 안 함)');
  const saved = await service(state, 'POST', '/vocab-import/commit', { school_id: ES, grade: '초5', rows: TEST_WORDS }, t.lead);
  await service(state, 'POST', '/vocab-import/commit', { school_id: ES, grade: '초6', rows: TEST_WORDS.slice(0, 10) }, t.admin);
  const bookId = `import:${ES}:초5`;
  assert(saved.book_id === bookId && saved.count === 20 && state.extraBooks.map(b => b.id).join() === `${bookId},import:${ES}:초6` && state.teacherLog.some(l => l.by === lead.id && l.act === '단어 파일 등록' && l.target.includes('초5')), 'V13.275 책임은 초5를, 관리자는 초6을 올린다(누가 무엇을 올렸는지 기록)');
  assert(JSON.stringify(allBooks(state).filter(b => !b.id.startsWith('import:')).map(b => [b.id, b.words.length])) === builtin && JSON.stringify(prehigh1Book) === prem, 'V13.275 단어 파일을 올려도 1800 · 중등 · 고등 책은 그대로');
  const b5 = await boot('ld-5a'), b6 = await boot('ld-6a'), bp = await boot('ld-pa');
  assert(b5.books.length === 1 && b5.books[0].id === bookId && b5.books[0].words.length === 20 && b6.books.length === 1 && b6.books[0].words.length === 10 && bp.books.length === 1 && bp.books[0].id === prehigh1Book.id, 'V13.275 초5 · 초6은 자기 학년 새 단어장(안내가 사라짐), 예비중1은 1800 그대로');
  // 올린 단어로 실제로 풀기: 연습 끝까지.
  const words = b5.books[0].words;
  let q = await service(state, 'POST', '/practice/start', { range_codes: ['1'], mode: 'write_meaning', word_ids: words.slice(0, 3).map(w => w.id), cover_all: true, run_mode: 'practice' }, t['ld-5a']);
  const pid = q.id;
  for (let i = 0; i < 6 && !q.finished; i++) {
    const word = words.find(w => w.word === q.question?.prompt || w.word === q.question?.word || JSON.stringify(q.question || q).includes(`"${w.word}"`));
    await service(state, 'POST', `/practice/${pid}/answer`, { question_id: q.question_id, answer: word?.meaning || '' }, t['ld-5a']);
    q = await service(state, 'POST', `/practice/${pid}/next`, {}, t['ld-5a']);
  }
  const done = state.sessions.find(s => s.id === pid);
  assert(q.finished && done?.total === 3 && done.correct === 3 && done.division === 'elementary' && Object.keys(state.mastery['ld-5a']).every(id => id.startsWith(`import:${ES}:초5:`)), 'V13.275 초5가 올린 단어로 연습을 끝까지 풀고 기록 · 숙련도가 남는다');
  // 시험 · 과제(책임이 만들고 학생이 본다).
  const exam = await service(state, 'POST', '/exams', { school_id: ES, title: '초5 시험', class_name: '초5', range_codes: ['1'], exam_type: 'eng2mean_mc', question_count: 5, duration_sec: 300, passing_score: 80, max_attempts: 1, release_result: true, available_at: now - 1000, due_at: now + 9e6 }, t.lead);
  const attempt = (await service(state, 'POST', '/exams/start', { exam_id: exam.id }, t['ld-5a'])).attempt;
  const answers = Object.fromEntries(attempt.questions.map((x, i) => [i, words.find(w => x.options.includes(w.meaning) && JSON.stringify(x).includes(`"${w.word}"`))?.meaning || x.options[0]]));
  const submitted = await service(state, 'POST', `/attempts/${attempt.id}/submit`, { lease: attempt.lease, revision: attempt.revision, answers }, t['ld-5a']);
  assert(attempt.questions.length === 5 && attempt.questions.every(x => x.options?.length >= 4) && state.examAttempts.find(a => a.id === attempt.id).status === 'submitted' && state.examAttempts.find(a => a.id === attempt.id).score === 100 && submitted, 'V13.275 책임이 만든 초5 시험을 초5가 풀고 낸다(객관식 보기 4개)');
  const roster = await call(state, 'GET', `/admin/exams/${exam.id}/roster`, {}, t.lead), results = await service(state, 'GET', '/teacher/results', { school: ES }, t.lead);
  assert(JSON.stringify(roster).includes('초오가') && JSON.stringify(results).includes('초5 시험'), 'V13.275 책임이 초5 시험 결과를 본다');
  const asg = await service(state, 'POST', '/assignments', { school_id: ES, title: '초5 과제', class_name: '초5', range_codes: ['2'], target_questions: 10, modes: ['write_meaning'], mode: 'write_meaning', start_at: now - 1000, due_at: now + 9e6 }, t.lead);
  assert((await boot('ld-5b')).assignments.some(a => a.id === asg.id) && !(await boot('ld-6a')).assignments.length, 'V13.275 책임이 낸 초5 과제는 초5에게만');
  // 단어를 쓰는 놀이: 야차전(친구) · 몬스터 · 짝 맞추기 · 벽 통과 · 스도쿠 힌트 · 던전 · 교실 게임.
  const room = await service(state, 'POST', '/battle/rooms', { stake: 0, range_codes: ['1'], mode: 'speed' }, t['ld-5a']).catch(async error => /판돈/.test(error.message) ? service(state, 'POST', '/battle/rooms', { stake: 10, range_codes: ['1'], mode: 'speed' }, t['ld-5a']) : Promise.reject(error));
  assert(room && state.battles.some(b => b.host_id === 'ld-5a' && b.grade === '초5'), 'V13.275 초5가 올린 단어로 야차전 방을 연다');
  for (const [name, path, body] of [['몬스터', '/monster/start', { stage: 1, level: 'easy', range_codes: ['1'] }], ['짝 맞추기', '/games/match/start', { range_codes: ['1'] }], ['벽 통과', '/games/wall/start', { range_codes: ['1'] }]]) {
    const error = await caught(() => service(state, 'POST', path, body, t['ld-5b']));
    assert(!error, `V13.275 초5가 올린 단어로 ${name}을 시작한다${error ? ` (${error.status} ${error.message})` : ''}`);
  }
  const sudoku = await service(state, 'POST', '/games/sudoku/start', { mode: 'free', level: 'easy' }, t['ld-5b']), hint = await service(state, 'POST', '/games/sudoku/hint', { id: sudoku.id, cell: sudoku.puzzle.indexOf('.'), range_codes: ['1'] }, t['ld-5b']);
  assert(hint.question && words.some(w => JSON.stringify(hint).includes(`"${w.word}"`)), 'V13.275 초5가 올린 단어로 스도쿠 힌트 문제가 나온다');
  await service(state, 'POST', '/teacher/party', { kind: 'treasure', class_name: '초5', range_codes: ['1'], minutes: 5 }, t.lead);
  assert(state.parties.some(x => x.school_id === ES && x.class_name === '초5'), 'V13.275 책임이 초5 교실 게임을 연다');
  // 다시 올리면 그 학년 책만 바뀐다. 같은 범위 · 같은 단어는 id가 같아 기록이 이어진다.
  // 던전은 원래 120단어부터(앱 규칙)라, 임의로 만든 시험용 낱말 110개를 3번 범위로 더해 연다.
  const abc = 'abcdefghijk', more = Array.from({ length: 110 }, (_, i) => ({ range_code: '3', word: `test${abc[Math.floor(i / 10)]}${abc[i % 10]}`, meaning: `시험낱말${i}` }));
  const again = await service(state, 'POST', '/vocab-import/commit', { school_id: ES, grade: '초5', rows: [...TEST_WORDS, ...more] }, t.lead);
  assert(again.count === 130 && state.extraBooks.length === 2 && words.every(w => state.extraBooks.find(b => b.id === bookId).words.some(x => x.id === w.id)) && state.extraBooks.find(b => b.id === `import:${ES}:초6`).words.length === 10, 'V13.275 초5를 다시 올리면 초5 책만 바뀌고 단어 id(학습 기록)는 이어진다');
  const dungeon = await caught(() => service(state, 'POST', '/dungeon/rooms', { cut: 'c3', range_codes: ['1', '2', '3'] }, t['ld-5b']));
  assert(!dungeon, `V13.275 초5가 올린 단어(120단어 이상)로 던전을 연다${dungeon ? ` (${dungeon.status} ${dungeon.message})` : ''}`);

  /* ---------- 5. 학년 올리기(책임) ---------- */
  await expectStatus(403, () => service(state, 'GET', '/teacher/class-move', { from: '초6', to: '초5' }, t.lead), 'V13.275 책임은 거꾸로(초6 → 초5) 옮길 수 없다');
  await expectStatus(403, () => service(state, 'GET', '/teacher/class-move', { from: '초5', to: '예비중1' }, t.lead), 'V13.275 책임은 한 학년씩만(초5 → 예비중1 안 됨)');
  await expectStatus(403, () => service(state, 'GET', '/teacher/class-move', { from: '예비중1', to: '초6' }, t.lead), 'V13.275 예비중1은 학년 올리기로 못 옮긴다');
  assert((await service(state, 'GET', '/teacher/class-move', { school_id: ES, from: '초6', to: '예비중1' }, t.lead)).already === 3, 'V13.275 책임의 초6 → 예비중1 미리보기(예비중1이 남아 있으면 먼저 옮기라고 나옴)');
  await expectStatus(409, () => service(state, 'POST', '/teacher/class-move', { from: '초6', to: '예비중1', count: 1 }, t.lead), 'V13.275 예비중1이 남아 있으면 책임도 막힌다');

  /* ---------- 6. 예비중1 → 중1 요청 · 승인 ---------- */
  const req = (body, who = 'lead') => service(state, 'POST', '/teacher/move-requests', body, t[who]);
  const decide = (body, who = 'admin') => service(state, 'POST', '/teacher/move-requests/decide', body, t[who]);
  const todo = async who => { clearOverviewCache(); return service(state, 'GET', '/teacher/todo', {}, t[who]); };
  await expectStatus(403, () => service(state, 'PATCH', '/students/ld-pa', { school_id: 'wonil-middle', class_name: '중1' }, t.lead), 'V13.275 책임은 예비중1을 직접 중1로 옮길 수 없다(상세 창)');
  await expectStatus(403, () => service(state, 'POST', '/teacher/students/bulk', { action: 'move', student_ids: ['ld-pa'], school_id: 'wonil-middle', class_name: '중1' }, t.lead), 'V13.275 책임은 예비중1을 직접 중1로 옮길 수 없다(여러 명 처리)');
  await expectStatus(403, () => req({ student_ids: ['ld-pa'], to_school_id: 'wonil-middle' }, 'plain'), 'V13.275 일반 선생님은 옮기기를 요청할 수 없다');
  await expectStatus(403, () => req({ student_ids: ['ld-pa', 'ld-w2'], to_school_id: 'danwon-middle' }), 'V13.275 맡지 않은 학생이 섞이면 요청 전체가 막힌다');
  await expectStatus(400, () => req({ student_ids: ['ld-pa', 'ld-6a'], to_school_id: 'wonil-middle' }), 'V13.275 예비중1이 아닌 학생이 섞이면 요청할 수 없다');
  await expectStatus(400, () => req({ student_ids: ['ld-pa'], to_school_id: 'danwon-high' }), 'V13.275 고등학교로는 요청할 수 없다');
  assert(!state.moveRequests.length, 'V13.275 막힌 요청은 아무것도 남기지 않는다');
  const view = await service(state, 'GET', '/teacher/move-requests', {}, t.lead);
  assert(view.schools.map(s => s.id).join() === 'wonil-middle,danwon-middle' && view.schools.every(s => Object.keys(s).join() === 'id,name'), 'V13.275 책임에게 가는 중학교는 이름뿐(학생 수 · 학생 없음)');
  const first = await req({ student_ids: ['ld-pa', 'ld-pb'], to_school_id: 'wonil-middle' });
  await req({ student_ids: ['ld-pb', 'ld-pc'], to_school_id: 'danwon-middle' });
  assert(first.count === 2 && state.moveRequests.length === 3 && state.moveRequests.find(r => r.student_id === 'ld-pb').to_school_id === 'danwon-middle' && ['ld-pa', 'ld-pb', 'ld-pc'].every(id => profile(id).class_name === '예비중1' && profile(id).school_id === ES), 'V13.275 요청은 학생을 옮기지 않는다 · 같은 학생을 다시 요청하면 새 요청으로 바뀐다(학생마다 한 줄)');
  assert((await todo('admin')).moves.length === 3 && (await todo('admin')).moves[0].by_name === 'ld_lead' && !(await todo('lead')).moves.length && !(await todo('plain')).moves.length, 'V13.275 관리자의 오늘 할 일에만 요청 3명이 뜬다');
  const id = sid => state.moveRequests.find(r => r.student_id === sid)?.id;
  await expectStatus(403, () => decide({ ids: [id('ld-pa')], action: 'approve' }, 'lead'), 'V13.275 책임은 자기 요청을 승인할 수 없다');
  await expectStatus(400, () => decide({ ids: [id('ld-pa')], action: 'delete' }), 'V13.275 승인 · 돌려보내기만 된다');
  const token = t['ld-pa'], coins = JSON.stringify(profile('ld-pa').pets);
  const ok = await decide({ ids: [id('ld-pa')], action: 'approve' });
  assert(ok.count === 1 && profile('ld-pa').school_id === 'wonil-middle' && profile('ld-pa').class_name === '중1' && profile('ld-pa').division === 'middle' && JSON.stringify(profile('ld-pa').pets) === coins && !id('ld-pa'), 'V13.275 관리자가 승인하면 원일중 중1로 옮겨지고(펫 그대로) 요청이 사라진다');
  await expectStatus(401, () => service(state, 'GET', '/bootstrap', {}, token), 'V13.275 승인은 지금까지의 옮기기와 같다(학교가 바뀌면 다시 로그인)');
  await decide({ ids: [id('ld-pb')], action: 'return', note: '중학교를 다시 확인해 주세요' });
  const back = await service(state, 'GET', '/teacher/move-requests', {}, t.lead);
  assert(profile('ld-pb').school_id === ES && back.waiting.length === 1 && back.returned.length === 1 && back.returned[0].note === '중학교를 다시 확인해 주세요' && back.returned[0].done_by === '원장' && (await todo('admin')).moves.length === 1, 'V13.275 돌려보내면 학생은 그대로, 책임이 까닭을 보고 관리자 할 일에서 빠진다');
  await expectStatus(409, () => decide({ ids: [id('ld-pb')], action: 'approve' }), 'V13.275 이미 처리한 요청은 다시 승인할 수 없다');
  await req({ student_ids: ['ld-pb'], to_school_id: 'wonil-middle' });
  await service(state, 'PATCH', '/students/ld-pc', { school_id: 'danwon-middle', class_name: '중1' }, t.admin);
  assert((await todo('admin')).moves.map(m => m.student_id).join() === 'ld-pb', 'V13.275 관리자가 상세 창에서 먼저 옮긴 학생의 요청은 할 일에서 빠진다');
  await decide({ ids: [id('ld-pb'), id('ld-pc')], action: 'approve' });
  assert(profile('ld-pb').school_id === 'wonil-middle' && profile('ld-pc').school_id === 'danwon-middle' && !state.moveRequests.length, 'V13.275 다시 요청하면 승인할 수 있고, 이미 옮겨진 학생은 건드리지 않는다');
  assert(['예비중1 → 중1 옮기기 요청', '예비중1 → 중1 옮기기 승인', '예비중1 → 중1 요청 돌려보내기'].every(act => state.teacherLog.some(l => l.act === act)), 'V13.275 요청 · 승인 · 돌려보내기가 누가 했는지 기록에 남는다');
  // 예비중1이 비었으니 책임이 초6 → 예비중1, 초5 → 초6을 올린다.
  await service(state, 'POST', '/teacher/class-move', { school_id: ES, from: '초6', to: '예비중1', count: 1 }, t.lead);
  await service(state, 'POST', '/teacher/class-move', { school_id: ES, from: '초5', to: '초6', count: 2 }, t.lead);
  assert(profile('ld-6a').class_name === '예비중1' && profile('ld-5a').class_name === '초6' && profile('ld-5b').class_name === '초6' && (await boot('ld-6a')).books[0].id === prehigh1Book.id, 'V13.275 책임이 초6 → 예비중1, 초5 → 초6을 올린다(예비중1이 되면 1800)');

  /* ---------- 7. 요청 목록 상한 · 정리 · 예산 ---------- */
  await service(state, 'POST', '/teacher/move-requests', { student_ids: ['ld-6a'], to_school_id: 'wonil-middle' }, t.lead);
  await service(state, 'DELETE', '/students/ld-6a', {}, t.admin);
  assert(!state.moveRequests.length, 'V13.275 학생 계정을 지우면 그 요청도 지워진다');
  const big = { schools: state.schools, profiles: Array.from({ length: MOVE_REQUESTS_MAX + 30 }, (_, i) => student(`bulk-student-${i}-aaaaaaaa-bbbb-cccc`, ES, '예비중1', '이름이긴학생이름')), moveRequests: [] };
  const who = { id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', display_name: '초등 책임 선생님' };
  for (let i = 0; i < 2; i++) addMoveRequests(big, who, big.profiles.slice(i * 60, i * 60 + 60), 'wonil-middle');
  const full = await caught(() => addMoveRequests(big, who, big.profiles.slice(120, 121), 'wonil-middle'));
  assert(big.moveRequests.length === MOVE_REQUESTS_MAX && full?.status === 409, `V13.275 기다리는 요청은 ${MOVE_REQUESTS_MAX}명까지(넘으면 막고, 기다리는 것을 지우지 않는다)`);
  big.moveRequests.slice(0, 40).forEach((r, i) => Object.assign(r, { status: 'returned', done_at: now + i, done_by: '원장', note: '가'.repeat(60) }));
  const kb = Buffer.byteLength(JSON.stringify(big.moveRequests)) / 1024;
  assert(kb < STATE_BUDGET_KB.moveRequests && PRUNE_RULES.moveRequests?.kind === 'fixed', `V13.275 예산표 · 정리 규칙에 moveRequests(다 차도 ${kb.toFixed(1)}KB / ${STATE_BUDGET_KB.moveRequests}KB)`);
  addMoveRequests(big, who, big.profiles.slice(120, 150), 'wonil-middle');
  assert(big.moveRequests.length === MOVE_REQUESTS_MAX && big.moveRequests.filter(r => r.status === 'waiting').length === 110, 'V13.275 자리가 모자라면 돌려보낸 오래된 줄부터 지운다');
  tidyMoveRequests(big, now + (RETURNED_DAYS + 1) * 86400000);
  assert(big.moveRequests.every(r => r.status === 'waiting') && big.moveRequests.length === 110, `V13.275 돌려보낸 줄은 ${RETURNED_DAYS}일 뒤 지운다`);
  const old = { ...emptyState() }; delete old.moveRequests; migrateState(old);
  assert(Array.isArray(old.moveRequests) && !migrateState(old), 'V13.275 운영 state에는 빈 요청 목록만 더해진다(한 번)');

  /* ---------- 8. 화면 ---------- */
  const ui = source('../public/modules/teacher.js'), adminUi = source('../public/modules/teacher-admin.js'), today = source('../public/modules/teacher-today.js'), app = source('../public/app.js'), mr = source('../public/modules/move-requests.js');
  assert(ui.includes("const LEAD_TABS = ['books', 'admin-move', 'admin-codes'];") && ui.includes("lead ? { 'admin-codes': adminCodes, 'admin-move': adminMove } : {}"), 'V13.275 책임의 관리 메뉴: 단어장 · 학년 올리기 · 가입 코드 탭만');
  assert(ui.includes('A.isAdmin = admin;') && ui.includes('const admin = isAdminTeacher(A)') || ui.includes('admin = isAdminTeacher(A)'), 'V13.275 학생 계정 삭제 칸은 관리자에게만(책임은 관리자로 세지 않는다)');
  assert(adminUi.includes("['admin', 'lead', 'teacher'].map(") && adminUi.includes("f.role !== 'admin' ? { school_ids"), 'V13.275 선생님 계정 창: 관리자 · 책임 · 선생님');
  assert(today.includes("const CARD_KEYS = ['moves',") && today.includes('movesCard(t.moves)') && mr.includes('data-mr-approve') && mr.includes('돌려보내기'), 'V13.275 오늘 할 일: 옮기기 요청 카드(승인 · 골라 보기)');
  assert(!/setInterval/.test(mr) && app.includes("api('/vocab-import/commit', { school_id, grade:") && app.includes('const canEditAliases = isAdminTeacher(A);'), 'V13.275 자동 새로고침 없음 · 단어 등록은 고른 학교를 함께 보냄 · 허용 뜻은 관리자만');
}
