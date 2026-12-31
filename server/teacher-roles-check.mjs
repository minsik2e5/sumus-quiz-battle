// V13.258 선생님 계정 · 권한 검사(server/teacher-roles.mjs). 바뀐 규칙마다:
// 요청 표가 service.mjs의 선생님 요청을 모두 담는지 · 권한별 허용/거부(요청마다) · 원래 관리자는 끄거나 내릴 수 없음 ·
// 마지막 관리자 · 꺼진 계정은 로그인 못 함(열린 로그인도 끊김) · 처음 비밀번호 바꾸기 · 아이디 겹침 · 비밀 값이 응답/기록에 없음 ·
// 맡지 않은 학교의 학생은 볼 수 없음 · 두 선생님이 같은 학생을 동시에 고침 · 기록 상한 · 예산 · 화면.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service } from './service.mjs';
import { examAdmin } from './exam-admin.mjs';
import { createMutationCoordinator } from './mutation-coordinator.mjs';
import { STATE_BUDGET_KB } from './perf-budget.mjs';
import { PRUNE_RULES } from './autoclean.mjs';
import {
  TEACHER_ROUTES, teacherRoute, isAdmin, ADMIN_ONLY_MESSAGE, LEAD_ONLY_MESSAGE, MUST_CHANGE_MESSAGE, TEACHER_LOG_MAX, TEACHER_LOG_VIEW,
  recordTeacherAction, updateTeacherAccount, migrateTeacherAccounts
} from './teacher-roles.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const call = async (state, method, path, body, token) => {
  const admin = await examAdmin(state, method, path, body || {}, token);
  return admin !== undefined ? admin : service(state, method, path, body || {}, token);
};
const caught = async fn => { try { await fn(); return null; } catch (error) { return error; } };
// 표의 정규식 요청에 넣어 볼 주소(:id 자리에 x1).
const sample = match => typeof match === 'string' ? match
  : match.source.replace(/^\^/, '').replace(/\$$/, '').replace(/\[\^\/\]\+|\[\\w-\]\+|\[\\w-\]\{1,64\}/g, 'x1').replace(/\\\//g, '/');

export async function runTeacherRolesChecks(assert, expectStatus) {
  /* ---------- 1. 요청 표가 service.mjs · exam-admin.mjs의 선생님 요청을 모두 담는다 ---------- */
  {
    const svc = source('./service.mjs');
    const body = svc.slice(svc.indexOf('async function serviceRoutes(')).slice(svc.slice(svc.indexOf('async function serviceRoutes(')).indexOf('const p = state.profiles.find(p => p.id === auth?.user_id && p.active);'));
    const lines = body.split('\n');
    const found = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!/\bpath\b/.test(line) || !/^\s*(if \(|const \w+ = path\.match)/.test(line)) continue;
      const near = lines.slice(i, i + 4).join('\n');
      // 선생님이 쓰는 요청: 선생님 확인(requireRole teacher) · 선생님 분기(teacher && · teacher ||) · /teacher/ · /admin/ 주소
      const teacherBlock = /requireRole\(p, 'teacher'\)|\(teacher \|\||teacher && |p\.role === 'teacher'/.test(near) || /'\/teacher\/|\\\/teacher\\\//.test(line);
      if (!teacherBlock) continue;
      const method = /method === '(GET|POST|PATCH|DELETE)'/.exec(line)?.[1] || null;
      const paths = [
        ...[...line.matchAll(/path === '(\/[^']*)'/g)].map(m => m[1]),
        ...[...line.matchAll(/path\.startsWith\('(\/[^']*)'\)/g)].map(m => 'prefix:' + m[1]),
        ...[...line.matchAll(/\/\^((?:\\\/|[^/\n])+)\$\/\.(?:test|exec)\(path\)|path\.match\(\/\^((?:\\\/|[^/\n])+)\$\/\)/g)].map(m => sample(new RegExp('^' + (m[1] || m[2]) + '$')).replace(/\(\?:\/\(\?:[^)]*\)\)\?/, '').replace(/\(\[\^\/\]\+\)|\(\[\^\/\]\{1,80\}\)/g, 'x1').replace(/\((\w+)\|\w+\)/, '$1').replace(/\(\?:(\w+)\|[^)]*\)/, '$1'))
      ];
      for (const path of paths) found.push({ line: i, method, path });
    }
    assert(found.length >= 40, `V13.258 service.mjs에서 선생님 요청을 찾는다(${found.length}개)`);
    const missing = found.filter(f => f.path.startsWith('prefix:') ? !TEACHER_ROUTES.some(r => sample(r.match).startsWith(f.path.slice(7))) : f.method ? !teacherRoute(f.method, f.path) : !['GET', 'POST', 'PATCH', 'DELETE'].some(m => teacherRoute(m, f.path)));
    assert(!missing.length, 'V13.258 선생님 요청은 모두 server/teacher-roles.mjs 표에 있다(빠진 요청: ' + missing.map(f => `${f.method || '*'} ${f.path}`).join(', ') + ')');
    for (const action of ['roster', 'attempt/x1']) assert(teacherRoute('GET', `/admin/exams/x1/${action}`), `V13.258 시험 운영 GET ${action}도 표에 있다`);
    for (const action of ['regrade', 'retry', 'extend']) assert(teacherRoute('POST', `/admin/exams/x1/${action}`)?.need === 'teacher', `V13.258 시험 운영 ${action}는 선생님 권한`);
    const admin = TEACHER_ROUTES.filter(r => r.need === 'admin').map(r => `${r.method} ${sample(r.match)}`);
    for (const must of ['POST /teacher/accounts', 'PATCH /teacher/accounts/x1', 'POST /teacher/accounts/x1/password', 'GET /teacher/accounts', 'POST /teacher/move-requests/decide', 'POST /teacher/storage-trim', 'DELETE /students/x1'])
      assert(admin.includes(must), `V13.258 관리자만: ${must}`);
    for (const [m, p] of [['PATCH', '/students/x1'], ['POST', '/students'], ['POST', '/exams'], ['POST', '/assignments'], ['POST', '/teacher/gifts'], ['POST', '/teacher/notice'], ['POST', '/teacher/party'], ['GET', '/teacher/records']])
      assert(teacherRoute(m, p)?.need === 'teacher', `V13.258 선생님도: ${m} ${p}`);
    assert(svc.includes('const gate = teacherGate(state, method, path, token);') && source('./exam-admin.mjs').includes('const gate = teacherGate(state, method, path, token);'), 'V13.258 서버 문(teacherGate)은 service · 시험 운영 모든 요청 앞에 있다');
  }

  /* ---------- 준비: 원래 관리자 · 관리자 · 선생님(원일중만) · 두 학교 학생 ---------- */
  const state = emptyState();
  const hash = await passwordHash('Owner-pass-1234');
  state.profiles.push({ id: 'owner', role: 'teacher', username: 'teacher', display_name: '원장', class_name: '고1A', active: true, password_hash: hash, school_ids: [], active_school_id: 'danwon-high' });
  state.profiles.push({ id: 'old2', role: 'teacher', username: 'teacher2', display_name: '옛 선생님', class_name: '고1A', active: true, password_hash: hash, school_ids: ['danwon-high'] });
  const studentHash = await passwordHash('Student-1234');
  const student = (id, school, cls, division) => ({ id, role: 'student', username: id, display_name: id, class_name: cls, division, school_id: school, school: state.schools.find(s => s.id === school).name, active: true, password_hash: studentHash, created_at: 1 });
  state.profiles.push(student('stu_w1', 'wonil-middle', '중2', 'middle'), student('stu_w2', 'wonil-middle', '중3', 'middle'), student('stu_d1', 'danwon-high', '고1A', 'high'));
  migrateState(state);
  const owner = state.profiles.find(p => p.id === 'owner'), old2 = state.profiles.find(p => p.id === 'old2');
  assert(owner.owner === true && owner.teacher_role === 'admin' && !old2.owner && old2.teacher_role === 'admin', 'V13.258 시작 정리: 처음 만든 교사 계정 = 원래 관리자, 옛 교사 계정은 관리자(지금처럼)');
  assert(owner.school_ids.length === state.schools.length && old2.school_ids.length === state.schools.length && owner.division_ids.join() === 'elementary,middle,high', 'V13.258 관리자는 지금처럼 모든 학교 · 모든 부(V13.262 초등 · 중등 · 고등)');
  assert(!migrateState(state), 'V13.258 시작 정리는 한 번만(다시 돌려도 바뀌는 것 없음)');
  const login = async (username, password, division = 'high') => (await service(state, 'POST', '/login', { username, password, division }, null))._cookie;
  const ownerToken = await login('teacher', 'Owner-pass-1234');

  /* ---------- 2. 선생님 계정 만들기(관리자) · 비밀 값은 응답 · 기록에 없음 ---------- */
  const secret = 'First-Pass-9876';
  const created = await service(state, 'POST', '/teacher/accounts', { username: 'Jiwoo.k', display_name: '강지우', role: 'teacher', school_ids: ['wonil-middle', 'nope'], password: secret }, ownerToken);
  const tId = created.account.id;
  let t = state.profiles.find(p => p.id === tId);
  assert(t.username === 'jiwoo.k' && t.teacher_role === 'teacher' && t.school_ids.join() === 'wonil-middle' && t.division_ids.join() === 'middle' && t.active_school_id === 'wonil-middle' && t.must_change_password === true, 'V13.258 새 선생님: 아이디 소문자 · 맡은 학교(없는 학교는 뺌) · 그 부 · 처음 비밀번호 바꾸기 표시');
  assert(!JSON.stringify(created).includes(secret) && !JSON.stringify(created).includes('password_hash'), 'V13.258 만들기 응답에 비밀번호 · 해시가 없다');
  await expectStatus(409, () => service(state, 'POST', '/teacher/accounts', { username: 'stu_w1', display_name: '겹침', role: 'teacher', school_ids: ['wonil-middle'], password: secret }, ownerToken), 'V13.258 학생 아이디와 겹치는 선생님 아이디는 안 된다');
  await expectStatus(409, () => service(state, 'POST', '/teacher/accounts', { username: 'TEACHER', display_name: '겹침', role: 'admin', password: secret }, ownerToken), 'V13.258 대소문자만 다른 아이디도 겹침');
  await expectStatus(400, () => service(state, 'POST', '/teacher/accounts', { username: 'no school', display_name: '이름', role: 'teacher', school_ids: [], password: secret }, ownerToken), 'V13.258 아이디는 영문 · 숫자');
  await expectStatus(400, () => service(state, 'POST', '/teacher/accounts', { username: 'noschool', display_name: '이름', role: 'teacher', school_ids: [], password: secret }, ownerToken), 'V13.258 선생님 권한은 맡은 학교가 있어야 한다');
  await expectStatus(400, () => service(state, 'POST', '/teacher/accounts', { username: 'shortpw', display_name: '이름', role: 'teacher', school_ids: ['wonil-middle'], password: '1234' }, ownerToken), 'V13.258 처음 비밀번호는 8자 이상');
  // 학생 가입도 선생님 아이디와 겹치면 안 된다(기존 검사가 모든 계정을 본다).
  await expectStatus(400, () => service(state, 'POST', '/students', { username: 'jiwoo.k', password: 'Student-1234', display_name: '학생', class_name: '고1A', school_id: 'danwon-high' }, ownerToken), 'V13.258 학생 아이디도 선생님 아이디와 겹치지 않는다');

  /* ---------- 3. 처음 로그인: 비밀번호 바꾸기 전에는 자기 화면만 ---------- */
  const tLoginOut = await service(state, 'POST', '/login', { username: 'jiwoo.k', password: secret, division: 'high' }, null);
  let tToken = tLoginOut._cookie;
  assert(tLoginOut.profile.must_change_password === true && t.active_division === 'middle' && t.active_school_id === 'wonil-middle', 'V13.258 고등부 로그인을 눌러도 맡은 부(중등) · 맡은 학교로 들어간다');
  const firstBoot = await service(state, 'GET', '/bootstrap', {}, tToken);
  assert(firstBoot.profile.must_change_password === true && !JSON.stringify(firstBoot).includes('password_hash'), 'V13.258 첫 화면은 열리고 "비밀번호 바꾸기"를 알린다');
  const mustErr = await caught(() => service(state, 'GET', '/teacher/overview', {}, tToken));
  assert(mustErr?.status === 403 && mustErr.message === MUST_CHANGE_MESSAGE, 'V13.258 처음 비밀번호를 바꾸기 전에는 다른 선생님 요청을 막는다');
  await service(state, 'PATCH', '/profile/password', { current_password: secret, new_password: 'Jiwoo-new-5555' }, tToken);
  assert(!t.must_change_password, 'V13.258 비밀번호를 바꾸면 표시가 지워진다');

  /* ---------- 4. 맡지 않은 학교의 학생은 볼 수 없다 ---------- */
  const tBoot = await service(state, 'GET', '/bootstrap', {}, tToken);
  assert(tBoot.schools.map(s => s.id).join() === 'wonil-middle' && tBoot.all_schools.map(s => s.id).join() === 'wonil-middle' && tBoot.divisions.join() === 'middle', 'V13.258 선생님 첫 화면: 맡은 학교 · 부만');
  assert(tBoot.profiles.map(p => p.id).sort().join() === 'stu_w1,stu_w2' && !JSON.stringify(tBoot).includes('stu_d1'), 'V13.258 선생님 첫 화면에 맡지 않은 학교 학생이 없다');
  const overview = await service(state, 'GET', '/teacher/overview', {}, tToken);
  assert(!JSON.stringify(overview).includes('stu_d1') && !JSON.stringify(overview).includes('danwon-high'), 'V13.258 전체 보기도 맡은 학교만');
  await expectStatus(404, () => service(state, 'GET', '/teacher/student-detail/stu_d1', {}, tToken), 'V13.258 맡지 않은 학교 학생 기록 창은 열리지 않는다');
  await expectStatus(404, () => service(state, 'GET', '/teacher/activity/stu_d1', {}, tToken), 'V13.258 맡지 않은 학교 학생 활동도');
  await expectStatus(403, () => service(state, 'PATCH', '/students/stu_d1', { display_name: '바꿈' }, tToken), 'V13.258 맡지 않은 학교 학생은 고칠 수 없다');
  await expectStatus(403, () => service(state, 'PATCH', '/teacher/school', { school_id: 'danwon-high' }, tToken), 'V13.258 맡지 않은 학교로 보기를 바꿀 수 없다');
  await expectStatus(403, () => service(state, 'PATCH', '/students/stu_w1', { school_id: 'danwon-middle' }, tToken), 'V13.258 맡지 않은 학교로 학생을 옮길 수 없다');
  await expectStatus(403, () => service(state, 'POST', '/teacher/student-preview', { school_id: 'danwon-high', grade: '고1A' }, tToken), 'V13.258 맡지 않은 학교 학생 미리보기도 안 된다');
  // 맡은 학교 안: 반 옮기기 · 비밀번호 초기화는 된다.
  await service(state, 'PATCH', '/students/stu_w1', { class_name: '중3' }, tToken);
  await service(state, 'PATCH', '/students/stu_w2', { password: 'Reset-Pw-7777' }, tToken);
  assert(state.profiles.find(p => p.id === 'stu_w1').class_name === '중3', 'V13.258 맡은 학교 안 반 옮기기는 된다');

  /* ---------- 5. 권한별 허용 · 거부(표의 모든 요청) ---------- */
  // V13.275 책임(lead) 줄은 일반 선생님에게는 관리자 줄처럼 막힌다. 책임 권한은 server/lead-check.mjs.
  const adminOnly = TEACHER_ROUTES.filter(r => ['admin', 'lead'].includes(r.need));
  for (const route of adminOnly) {
    const copy = structuredClone(state);
    const error = await caught(() => call(copy, route.method, sample(route.match), {}, tToken));
    assert(error?.status === 403 && error.message === (route.need === 'lead' ? LEAD_ONLY_MESSAGE : ADMIN_ONLY_MESSAGE), `V13.258 선생님 권한은 막힘: ${route.method} ${sample(route.match)}`);
  }
  for (const route of TEACHER_ROUTES.filter(r => !adminOnly.includes(r) && !(r.method === 'POST' && r.match === '/logout'))) {
    for (const [who, token] of [['선생님', tToken], ['관리자', ownerToken]]) {
      const copy = structuredClone(state);
      const error = await caught(() => call(copy, route.method, sample(route.match), {}, token));
      assert(!error || (error.message !== ADMIN_ONLY_MESSAGE && error.message !== MUST_CHANGE_MESSAGE), `V13.258 ${who}는 쓸 수 있음: ${route.method} ${sample(route.match)} (${error?.message || 'ok'})`);
    }
  }
  for (const route of adminOnly) {
    const copy = structuredClone(state);
    const error = await caught(() => call(copy, route.method, sample(route.match), {}, ownerToken));
    assert(!error || ![ADMIN_ONLY_MESSAGE, LEAD_ONLY_MESSAGE].includes(error.message), `V13.258 관리자는 쓸 수 있음: ${route.method} ${sample(route.match)}`);
  }
  const unknown = await caught(() => service(structuredClone(state), 'POST', '/teacher/not-in-table', {}, tToken));
  assert(unknown?.status === 403 && unknown.message === ADMIN_ONLY_MESSAGE, 'V13.258 표에 없는 선생님 요청은 선생님 권한이면 막힌다');
  const stuToken = await login('stu_d1', 'Student-1234');
  await expectStatus(403, () => service(state, 'GET', '/teacher/accounts', {}, stuToken), 'V13.258 학생은 선생님 계정 목록을 볼 수 없다');
  await expectStatus(403, () => service(state, 'GET', '/teacher/accounts', {}, tToken), 'V13.258 선생님 권한은 선생님 계정 목록을 볼 수 없다');

  /* ---------- 6. 원래 관리자 · 마지막 관리자 ---------- */
  const adminView = await service(state, 'GET', '/teacher/accounts', {}, ownerToken);
  assert(adminView.accounts[0].id === 'owner' && adminView.accounts[0].owner && !JSON.stringify(adminView).includes('password_hash') && !JSON.stringify(adminView).includes(secret), 'V13.258 계정 목록: 원래 관리자가 맨 위 · 비밀 값 없음');
  const old2Token = await login('teacher2', 'Owner-pass-1234');
  await expectStatus(409, () => service(state, 'PATCH', '/teacher/accounts/owner', { active: false }, old2Token), 'V13.258 원래 관리자는 끌 수 없다');
  await expectStatus(409, () => service(state, 'PATCH', '/teacher/accounts/owner', { role: 'teacher' }, old2Token), 'V13.258 원래 관리자는 권한을 내릴 수 없다');
  await expectStatus(409, () => service(state, 'POST', '/teacher/accounts/owner/password', { password: 'Another-pass-1' }, old2Token), 'V13.258 원래 관리자 비밀번호는 다른 관리자가 초기화하지 않는다');
  assert(!/DELETE/.test(TEACHER_ROUTES.filter(r => String(r.match).includes('accounts')).map(r => r.method).join()), 'V13.258 계정은 지우지 않는다(지우는 요청이 없다)');
  {
    const lone = { profiles: [{ id: 'a', role: 'teacher', teacher_role: 'admin', active: true, school_ids: [] }, { id: 'b', role: 'teacher', teacher_role: 'teacher', active: true, school_ids: ['wonil-middle'] }], schools: structuredClone(state.schools), tokens: [] };
    const e1 = await caught(() => updateTeacherAccount(lone, { id: 'x' }, 'a', { active: false }));
    const e2 = await caught(() => updateTeacherAccount(lone, { id: 'x' }, 'a', { role: 'teacher' }));
    assert(e1?.status === 409 && e2?.status === 409 && isAdmin(lone.profiles[0]) && lone.profiles[0].active, 'V13.258 마지막 켜진 관리자는 끄거나 내릴 수 없다');
    const fresh = { profiles: [{ id: 'q', role: 'teacher', active: false }], schools: [], tokens: [] };
    migrateTeacherAccounts(fresh);
    assert(fresh.profiles[0].owner === true && fresh.profiles[0].active === true && fresh.profiles[0].teacher_role === 'admin', 'V13.258 원래 관리자는 시작할 때 늘 켜진 관리자');
  }

  /* ---------- 7. 두 선생님이 같은 학생을 동시에 고친다 ---------- */
  {
    let saved = 0;
    const co = createMutationCoordinator({ async read() { return { state: {}, revision: 0 }; }, async commit() { saved++; } }, { state, revision: 0 }, { flushDelay: 20, groupMs: () => 0 });
    await service(state, 'PATCH', '/teacher/school', { school_id: 'wonil-middle' }, ownerToken);
    await Promise.all([
      co.durable(s => service(s, 'PATCH', '/students/stu_w2', { display_name: '새이름' }, ownerToken)),
      co.durable(s => service(s, 'PATCH', '/students/stu_w2', { class_name: '예비고1' }, tToken))
    ]);
    const live = co.current().state, stu = live.profiles.find(p => p.id === 'stu_w2');
    assert(stu.display_name === '새이름' && stu.class_name === '예비고1', 'V13.258 두 선생님이 같은 학생을 동시에 고쳐도 둘 다 남는다(저장 줄이 한 번에 하나씩)');
    const names = live.teacherLog.slice(-2).map(e => e.name).sort().join();
    assert(names === ['강지우', '원장'].sort().join(), 'V13.258 기록에 각자 이름이 남는다');
    await co.close?.();
    Object.assign(state, live);
    t = state.profiles.find(p => p.id === tId);
  }

  /* ---------- 8. 꺼진 계정은 로그인할 수 없고, 열린 로그인도 끊긴다 ---------- */
  await service(state, 'PATCH', `/teacher/accounts/${tId}`, { active: false }, ownerToken);
  await expectStatus(401, () => service(state, 'GET', '/bootstrap', {}, tToken), 'V13.258 끈 계정의 열려 있던 로그인은 끊긴다');
  assert(!state.tokens.some(x => x.user_id === tId), 'V13.258 끈 계정의 로그인 기록(토큰)을 지운다');
  await expectStatus(401, () => service(state, 'POST', '/login', { username: 'jiwoo.k', password: 'Jiwoo-new-5555', division: 'middle' }, null), 'V13.258 끈 계정은 로그인할 수 없다');
  await service(state, 'PATCH', `/teacher/accounts/${tId}`, { active: true, school_ids: ['wonil-middle', 'danwon-middle'] }, ownerToken);
  assert(t.school_ids.join() === 'wonil-middle,danwon-middle', 'V13.258 다시 켜고 맡은 학교를 바꿀 수 있다');
  await service(state, 'POST', `/teacher/accounts/${tId}/password`, { password: 'Reset-Teach-4321' }, ownerToken);
  tToken = await login('jiwoo.k', 'Reset-Teach-4321', 'middle');
  assert(t.must_change_password === true && tToken, 'V13.258 비밀번호를 초기화하면 다음 로그인 때 다시 바꾸게 한다');
  // 관리자로 올리면 모든 학교.
  await service(state, 'PATCH', `/teacher/accounts/${tId}`, { role: 'admin' }, ownerToken);
  assert(t.school_ids.length === state.schools.length && isAdmin(t), 'V13.258 관리자로 올리면 모든 학교');
  await service(state, 'PATCH', `/teacher/accounts/${tId}`, { role: 'teacher', school_ids: ['danwon-high'] }, ownerToken);
  assert(t.school_ids.join() === 'danwon-high' && t.active_school_id === 'danwon-high' && t.active_division === 'high', 'V13.258 권한을 내리면 맡은 학교로 보기도 옮긴다');

  /* ---------- 9. 누가 했는지 기록 · 상한 · 비밀 값 없음 ---------- */
  const log = state.teacherLog;
  const acts = log.map(e => e.act);
  for (const act of ['선생님 계정 만들기', '학생 반 · 학교 옮기기', '학생 비밀번호 초기화', '선생님 계정 바꾸기', '선생님 비밀번호 초기화'])
    assert(acts.includes(act), `V13.258 기록: ${act}`);
  const logText = JSON.stringify(log);
  for (const value of [secret, 'Reset-Pw-7777', 'Reset-Teach-4321', 'Jiwoo-new-5555', 'password', 'hash']) assert(!logText.includes(value), `V13.258 기록에 비밀 값이 없다(${value.slice(0, 4)}…)`);
  const view = await service(state, 'GET', '/teacher/accounts', {}, ownerToken);
  assert(view.log.length <= TEACHER_LOG_VIEW && view.log[0].at >= view.log.at(-1).at, 'V13.258 관리 화면 최근 기록은 최근 것부터 20줄까지');
  const gate = { p: state.profiles.find(p => p.id === 'owner'), route: { audit: '시험 만들기' } };
  for (let i = 0; i < TEACHER_LOG_MAX + 50; i++) recordTeacherAction(state, gate, { method: 'POST', path: '/exams', body: { title: '시험 ' + i }, out: { title: '시험 ' + i } });
  assert(state.teacherLog.length === TEACHER_LOG_MAX && state.teacherLog.at(-1).target === `시험 ${TEACHER_LOG_MAX + 49}`, `V13.258 기록은 최근 ${TEACHER_LOG_MAX}줄만(끝없이 쌓이지 않는다)`);
  state.teacherLog = [...state.teacherLog, ...state.teacherLog];
  migrateState(state);
  assert(state.teacherLog.length === TEACHER_LOG_MAX, 'V13.258 시작할 때도 상한으로 줄인다');
  const kb = JSON.stringify(state.teacherLog).length / 1024;
  assert(STATE_BUDGET_KB.teacherLog >= kb && PRUNE_RULES.teacherLog?.kind === 'fixed', `V13.258 예산표 · 정리 규칙에 teacherLog(${kb.toFixed(1)}KB / ${STATE_BUDGET_KB.teacherLog}KB)`);
  // GET은 기록에 남지 않는다.
  const before = state.teacherLog.length, lastAt = state.teacherLog.at(-1);
  await service(state, 'GET', '/teacher/accounts', {}, ownerToken);
  assert(state.teacherLog.length === before && state.teacherLog.at(-1) === lastAt, 'V13.258 보기(GET)는 기록하지 않는다');

  /* ---------- 10. 로그인 시도 제한 · 화면 ---------- */
  const worker = source('../cloudflare/worker.mjs'), node = source('./index.mjs');
  assert(worker.includes("url.pathname === '/api/login'") && node.includes("url.pathname === '/api/login'"), 'V13.258 선생님 로그인도 같은 /api/login 시도 제한(5분에 10번)을 쓴다');
  const ui = source('../public/modules/teacher.js'), admin = source('../public/modules/teacher-admin.js'), app = source('../public/app.js');
  assert(ui.includes("['admin', '관리', 'cog']") && ui.includes("NAV.filter(([id]) => id !== 'admin' || canManage(A))"), 'V13.258(V13.259 왼쪽 메뉴 5번째) "관리"는 관리자에게만(V13.275 책임은 일부 탭만)');
  assert(admin.includes('선생님 계정') && admin.includes('최근 기록') && admin.includes('/teacher/accounts') && admin.includes('끌 수 없음') && admin.includes('비밀번호 초기화'), 'V13.258 관리 화면: 선생님 계정 목록 · 끌 수 없음 · 비밀번호 초기화 · 최근 기록');
  assert(admin.includes('아이디 (영문 · 숫자)') && admin.includes('맡은 부와 학교') && admin.includes('처음 비밀번호'), 'V13.258 선생님 추가 창: 아이디 · 이름 · 권한 · 맡은 부와 학교 · 처음 비밀번호');
  assert(app.includes('must_change_password') && app.includes('mustChangePassword'), 'V13.258 처음 로그인하면 비밀번호 바꾸기 화면');
}
