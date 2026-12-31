// V13.276 새 선생님 초대 카드 · 첫 로그인 안내 검사. 바뀐 규칙마다:
// - 초대 카드: 주소 · 아이디 · 권한 · 맡은 반 · 로그인 3줄. 비밀번호는 카드 · 복사 글 · 서버 응답 · 기록 어디에도 없다.
// - 안내: 관리자가 만든 계정의 첫 로그인에만 켜진다(이미 쓰던 선생님 · 원장님은 안 뜸). 실제로 한 일은 저절로 체크, 끝내면 다시 안 나오고 내 계정에서만 다시.
// - 저장은 내 프로필의 짧은 칸뿐(새 묶음 · 새 GET · 자동 새로고침 없음).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service } from './service.mjs';
import { START_STEPS, SEEN_STEPS, beginStart, startActive } from './teacher-start.mjs';
import { teacherRoute } from './teacher-roles.mjs';
import { inviteText, inviteUrl, inviteClasses, PASSWORD_LINE } from '../public/modules/teacher-invite.js';
import { START_STEPS as UI_STEPS, startOn, startCard, startCoach, stepInfo, bookMode, nextStep, seenStep, emptyClasses } from '../public/modules/teacher-start.js';
import { ELEMENTARY_SCHOOL_ID as ES } from '../public/modules/school-classes.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const WORDS = ['apple 사과', 'river 강', 'winter 겨울', 'pencil 연필', 'window 창문', 'doctor 의사', 'yellow 노란색', 'kitchen 부엌', 'monkey 원숭이', 'bridge 다리', 'summer 여름', 'garden 정원'].map(line => { const [word, meaning] = line.split(' '); return { range_code: '1', word, meaning }; });

export async function runTeacherStartChecks(assert, expectStatus) {
  const state = emptyState(), OLD = 'Old-pass-123', FIRST = 'First-Secret-93', NEXT = 'Next-Secret-57';
  const hash = await passwordHash(OLD);
  state.profiles.push({ id: 'ts-admin', username: 'ts_admin', display_name: '원장', role: 'teacher', teacher_role: 'admin', owner: true, active: true, password_hash: hash, school_ids: [], active_division: 'elementary', active_school_id: ES, last_login_at: 1 },
    { id: 'ts-old', username: 'ts_old', display_name: '원래샘', role: 'teacher', teacher_role: 'teacher', active: true, password_hash: hash, school_ids: [ES], created_by: 'ts-admin', created_at: 1, last_login_at: 5 });
  migrateState(state);
  const responses = [];
  const run = async (method, path, body, token) => { const out = await service(state, method, path, body || {}, token || null); responses.push(JSON.stringify({ ...out, _cookie: undefined })); return out; };
  const login = async (username, password, division = 'elementary') => (await run('POST', '/login', { username, password, division }))._cookie;
  const profile = id => state.profiles.find(p => p.id === id);
  const home = token => run('GET', '/bootstrap', {}, token);
  const admin = await login('ts_admin', OLD), old = await login('ts_old', OLD);

  /* ---------- 1. 이미 쓰던 선생님에게는 안 뜬다 ---------- */
  assert(!profile('ts-admin').start_guide && !profile('ts-old').start_guide && !(await home(admin)).profile.start_guide && !(await home(old)).profile.start_guide, 'V13.276 이미 쓰던 선생님 · 원장님은 로그인해도 첫 안내가 생기지 않는다');
  await run('POST', '/teacher/accounts/ts-old/password', { password: 'Reset-Secret-31' }, admin);
  const reset = await login('ts_old', 'Reset-Secret-31');
  assert(profile('ts-old').must_change_password && !profile('ts-old').start_guide, 'V13.276 쓰던 선생님의 비밀번호를 초기화해도 첫 안내는 뜨지 않는다');
  await run('PATCH', '/profile/password', { current_password: 'Reset-Secret-31', new_password: OLD }, reset);
  const untouched = JSON.stringify(profile('ts-old'));
  await run('POST', '/teacher/first-steps', { seen: 'class' }, reset); await run('POST', '/teacher/first-steps', { end: true }, reset); await run('POST', '/teacher/first-steps', { fold: true }, reset);
  assert(JSON.stringify(profile('ts-old')) === untouched, 'V13.276 안내가 없는 선생님이 체크 · 접기 · 끝내기를 보내도 아무것도 바뀌지 않는다');

  /* ---------- 2. 계정 만들기 → 초대 카드 ---------- */
  const make = async (username, name, role) => (await run('POST', '/teacher/accounts', { username, display_name: name, role, school_ids: [ES], password: FIRST }, admin)).account;
  const lead = await make('ts_lead', '한가람', 'lead'), plain = await make('ts_plain', '윤바다', 'teacher');
  const { schools, log } = await run('GET', '/teacher/accounts', {}, admin);
  assert(!profile(lead.id).start_guide, 'V13.276 안내는 계정을 만들 때가 아니라 처음 로그인할 때 생긴다');
  const text = inviteText(lead, schools, 'https://voca.example/');
  assert(text.includes('https://voca.example/?teacher') && text.includes('아이디: ts_lead') && text.includes('권한: 초등 책임') && text.includes('초5 · 초6 · 예비중1') && /\n1\. .+\n2\. .+\n3\. .+$/.test(text), 'V13.276 초대 글: 앱 주소 · 아이디 · 권한 · 맡은 반 · 첫 로그인 3줄');
  assert(text.includes(PASSWORD_LINE) && PASSWORD_LINE === '비밀번호는 따로 알려 드려요.' && inviteText({ ...lead, password: FIRST, password_hash: 'HASH' }, schools, 'https://voca.example').indexOf(FIRST) < 0, 'V13.276 초대 글: "비밀번호는 따로 알려 드려요"만 있고 비밀번호 값은 넣지 않는다');
  assert(inviteText(plain, schools, 'x').includes('권한: 선생님') && inviteClasses({ school_ids: null }, schools).join() === '모든 학교' && inviteUrl('https://a.b/') === 'https://a.b/?teacher', 'V13.276 초대 글: 권한마다 이름 · 관리자는 모든 학교 · 선생님 로그인 주소');
  assert(!inviteText({ ...plain, must_change_password: false }, schools, 'x').includes('따로 받은'), 'V13.276 이미 로그인한 선생님의 카드에는 "처음 비밀번호" 말이 없다');

  /* ---------- 3. 첫 로그인 → 안내 ---------- */
  const enter = async (account, username) => {
    const first = await login(username, FIRST);
    assert(startActive(profile(account.id)) && profile(account.id).start_guide.done.length === 0, `V13.276 ${username}: 첫 로그인에 안내가 켜진다`);
    await expectStatus(403, () => service(state, 'POST', '/teacher/first-steps', { seen: 'class' }, first), 'V13.276 새 비밀번호로 바꾸기 전에는 안내 요청도 막힌다');
    await run('PATCH', '/profile/password', { current_password: FIRST, new_password: NEXT }, first);
    return first;
  };
  const t = { lead: await enter(lead, 'ts_lead'), plain: await enter(plain, 'ts_plain') };
  const step = (who, body) => run('POST', '/teacher/first-steps', body, t[who]);
  const done = account => profile(account.id).start_guide.done.join();
  await expectStatus(400, () => service(state, 'POST', '/teacher/first-steps', { seen: 'exam' }, t.plain), 'V13.276 시험 단계는 화면이 "했다"고 보낼 수 없다(실제로 만들어야 체크)');
  await expectStatus(400, () => service(state, 'POST', '/teacher/first-steps', { seen: 'x'.repeat(500) }, t.plain), 'V13.276 없는 단계는 저장하지 않는다');
  await step('plain', { seen: 'class' }); await step('plain', { seen: 'class' });
  assert(done(plain) === 'class', 'V13.276 같은 단계를 두 번 보내도 한 번만 적는다');

  // 화면 상태(A): 서버 첫 화면 그대로.
  const A = async who => { const data = await home(t[who]); return { data, tab: 'dashboard', school: data.profile.active_school, teacherAll: false }; };
  let a = await A('lead'), b = await A('plain');
  assert(bookMode(a) === 'add' && stepInfo(a, 'book').title === '단어장 올리기' && stepInfo(a, 'code').tab === 'admin-codes', 'V13.276 초등 책임 · 단어가 빈 학교: "단어장 올리기" · 가입 코드는 관리 메뉴');
  assert(bookMode(b) === 'check' && stepInfo(b, 'book').title === '단어장 확인' && stepInfo(b, 'book').look && startCard(b).includes('확인만') && stepInfo(b, 'code').tab === 'students' && !startCard(b).includes('단어장 올리기'), 'V13.276 일반 선생님: "단어장 확인"으로 바뀌고 "확인만" 표시 · 가입 코드는 학생 메뉴');
  assert(emptyClasses(a).join() === '초5,초6' && nextStep(a) === 'class' && nextStep(b) === 'code', 'V13.276 단어가 없는 반 · 다음 할 일');
  const seen = (x, tab, data = null) => seenStep({ ...x, tab, rsSel: 'exam~1' }, { overview: () => ({ data }), item: () => ({ data }) });
  assert(!seen(a, 'dashboard') && !seen(a, 'students') && seen(a, 'students', {}) === 'class' && !seen(a, 'results') && seen(a, 'results', {}) === 'result' && !seen(a, 'books', {}) && seen(b, 'books', {}) === 'book', 'V13.276 보기 단계는 그 화면의 자료가 실제로 뜬 뒤에만 체크 · 단어장 올리기는 보기만으로 체크되지 않는다');
  a.tab = 'books'; a.startStep = 'book';
  assert(startCoach(a).includes('[단어 파일 등록]') && !startCoach({ ...a, tab: 'results' }), 'V13.276 단계를 누르고 간 화면에서만 무엇을 누르는지 알려 준다');

  // 실제로 한 일은 같은 저장으로 체크.
  await run('POST', '/vocab-import/commit', { school_id: ES, grade: '초5', rows: WORDS }, t.lead);
  assert(done(lead) === 'book', 'V13.276 단어 파일을 등록하면 단어장 단계가 저절로 체크');
  await run('POST', '/teacher/signup-codes', { school_id: ES, class_name: '초5', active: true }, t.lead);
  assert(done(lead) === 'code,book', 'V13.276 가입 코드를 켜거나 새로 만들면 체크(순서는 늘 1~5)');
  const exam = { title: '첫 시험', school_id: ES, class_name: '초5', range_codes: ['1'], exam_type: 'write_meaning', question_count: 'all', duration_sec: 600, passing_score: 80, max_attempts: 1, available_at: Date.now() - 1000, due_at: Date.now() + 86400000, release_result: true };
  await expectStatus(400, () => service(state, 'POST', '/exams', { ...exam, title: '' }, t.lead), 'V13.276 시험 만들기 실패');
  assert(done(lead) === 'code,book', 'V13.276 실패한 시험 만들기는 체크되지 않는다');
  await run('POST', '/exams', exam, t.lead);
  assert(done(lead) === 'code,book,exam' && done(plain) === 'class', 'V13.276 시험을 만들면 체크 · 다른 선생님의 안내는 그대로');
  await step('lead', { seen: 'class' }); await step('lead', { seen: 'result' });
  a = await A('lead');
  assert(done(lead) === START_STEPS.join() && nextStep(a) === null && startCard(a).includes('다 했어요') && startCard(a).includes('data-start-end'), 'V13.276 다섯 가지를 다 하면 "다 했어요"와 끝내기');
  // 학생이 가입 코드로 들어오면 코드 단계 체크.
  assert(seen({ ...b, data: { ...b.data, profiles: [{ self_signup: true, created_at: profile(plain.id).created_at + 5 }] } }, 'dashboard') === 'code' && !seen({ ...b, data: { ...b.data, profiles: [{ self_signup: true, created_at: 1 }] } }, 'dashboard'), 'V13.276 내가 온 뒤 가입한 학생이 있으면 가입 코드 단계 체크(예전 학생은 아님)');

  /* ---------- 4. 접기 · 끝내기 · 다시 보기 ---------- */
  await step('plain', { fold: true }); b = await A('plain');
  assert(b.data.profile.start_guide.fold === true && startCard(b).includes('t1st-card fold') && (await step('plain', { fold: false })).start_guide.fold === undefined, 'V13.276 접기 · 펼치기는 프로필에 남는다');
  await step('plain', { end: true }); await step('plain', { seen: 'book' }); b = await A('plain');
  assert(!startOn(b) && startCard(b) === '' && startCoach({ ...b, startStep: 'class', tab: 'students' }) === '' && done(plain) === 'class', 'V13.276 끝내면 다시 나오지 않고 더 체크하지도 않는다');
  const again = await login('ts_plain', NEXT);
  assert(!startActive(profile(plain.id)), 'V13.276 끝낸 뒤 다시 로그인해도 안 뜬다');
  await run('POST', '/teacher/first-steps', { again: true }, again);
  assert(startActive(profile(plain.id)) && done(plain) === 'class', 'V13.276 내 계정에서 다시 보기: 한 것은 체크된 채로');
  await run('POST', '/teacher/first-steps', { again: true }, admin);
  assert(startActive(profile('ts-admin')) && Object.keys(profile('ts-admin').start_guide).join() === 'done', 'V13.276 이미 쓰던 선생님도 원하면 내 계정에서 켤 수 있다');

  /* ---------- 5. 짧은 저장 · 비밀번호 없음 ---------- */
  assert(state.profiles.filter(p => p.start_guide).every(p => JSON.stringify(p.start_guide).length < 100) && !('start_guide' in profile('ts-old')), 'V13.276 안내 저장은 한 사람에 100바이트 아래');
  const student = { role: 'student', created_by: 'x', must_change_password: true }; beginStart(student);
  assert(!student.start_guide && teacherRoute('POST', '/teacher/first-steps')?.need === 'teacher' && !teacherRoute('GET', '/teacher/first-steps') && !teacherRoute('POST', '/teacher/first-steps').audit, 'V13.276 안내 요청은 선생님만 · 누가 했는지 기록(200줄)을 쓰지 않는다 · 새 GET 없음');
  const secrets = [FIRST, NEXT, OLD, 'Reset-Secret-31', profile(lead.id).password_hash, profile(plain.id).password_hash];
  assert(responses.length > 25 && secrets.every(s => !responses.some(r => r.includes(s)) && !JSON.stringify(state.teacherLog).includes(s) && !JSON.stringify(log).includes(s)), 'V13.276 비밀번호(해시 포함)는 어떤 응답에도, 기록에도 없다');

  /* ---------- 6. 화면 코드 ---------- */
  const invite = source('../public/modules/teacher-invite.js'), start = source('../public/modules/teacher-start.js'), adminUi = source('../public/modules/teacher-admin.js'), app = source('../public/app.js'), css = source('../public/v13276.css');
  assert(UI_STEPS.join() === START_STEPS.join() && SEEN_STEPS.join() === 'class,code,book,result', 'V13.276 화면과 서버의 단계 이름이 같다');
  assert(!/\.password\b|password_hash/.test(invite) && adminUi.includes('openInvite(a, adm.data.schools, { made })') && adminUi.includes('data-adm=\\"invite\\"'.replace(/\\/g, '')) && adminUi.includes('if (made) inviteCard(made, true)'), 'V13.276 초대 카드는 계정 목록 줄로만 만든다(비밀번호 칸을 읽지 않음) · 만든 직후와 목록에서 연다');
  assert(!/setInterval|setTimeout/.test(start + invite) && (start.match(/api\('/g) || []).length === 1, 'V13.276 안내 · 카드에는 자동 새로고침이 없고 요청은 체크 하나뿐');
  assert(app.includes("has('teacher')) A.role = 'teacher'") && app.includes('id="start-again"') && app.includes('data-code-copy') === false && app.includes('d.codeCopy'), 'V13.276 초대 주소는 선생님 로그인 · 내 계정의 다시 보기 · 가입 코드 복사');
  assert(!/@keyframes t1st-pulse\{[^}]*\b(width|height|top|left|margin)\b/.test(css), 'V13.276 테두리 연출은 투명도만 움직인다');
}
