// V13.250 새 학교 단원중(중학교) + 중2 기말고사 단어(동아 윤정미 중2 7과 66 · 8과 72 = 138단어) 검사.
// - 학교: 새 state · 옛 state(운영)에 단원중이 더해지고 선생님 담당 학교에 들어간다. 학생 · 가입 코드는 옮기지 않는다.
// - 이름이 비슷한 단원고 · 단원고2와 학교 찾기(이름 · 줄임말 · 전체 이름)가 헷갈리지 않는다.
// - 반 목록: 원일중과 같은 중2 · 중3 · 예비고1. 책: 단원중 중2에게만 7과 · 8과(기말), 다른 학교 학생 화면은 그대로.
// - 어법 · 빈칸영작: 원일중 교과서 자료가 단원중에는 보이지 않고 "자료 준비 중" 안내.
// - 학교 옮기기(원일중 중2 → 단원중 중2, 황승우 경우): 단원중 책만 보이고 펫 · 코인 · 경험치 · 레벨 · 연습 수는 그대로.
// - 학년 묶음: 단원중 중2와 원일중 중2는 같은 학년(중2)이라 다른 학교 야차전 · 순위 · 대회 대상으로 함께, 교실 게임 · 학교 대항전 팀은 학교마다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState, DEFAULT_SCHOOLS } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service, allBooks, scopedWords, settleBattle } from './service.mjs';
import { selfSignup, signupCodeRows } from './signup.mjs';
import { rankGrade, sameGradeBand } from './competition.mjs';
import { teamOf } from './school-league.mjs';
import { danwonMiddleBooks, DANWON_MIDDLE_COUNTS } from './danwon-middle-vocab.mjs';
import { schoolClasses, schoolGrades, gradeTargets, middleTextbookSchool } from '../public/modules/school-classes.js';
import { grade } from '../public/modules/core.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
// 단원중을 넣기 전(V13.249.0) 학생 화면: 학교, 반, 책 수, 범위 수, 단어 수. 바뀌면 안 된다.
const BEFORE = [
  ['wonil-middle', '중2', 4, 4, 246], ['wonil-middle', '중3', 3, 3, 212], ['wonil-middle', '예비고1', 1, 60, 1800],
  ['danwon-high', '고1A', 6, 27, 1273], ['danwon-high', '고1B', 6, 27, 1273], ['danwon-high-2', '고2', 1, 15, 572],
  ['seonbu-high', '고1A', 5, 28, 1059], ['gangseo-high', '고1B', 6, 26, 1131]
];
const SCHOOLS = { 'wonil-middle': '원일중', 'danwon-middle': '단원중', 'danwon-high': '단원고', 'danwon-high-2': '단원고2', 'seonbu-high': '선부고', 'gangseo-high': '강서고' };

export async function runDanwonMiddleChecks(assert, expectStatus) {
  /* ---------- 책 ---------- */
  const [b7, b8] = danwonMiddleBooks;
  assert(danwonMiddleBooks.length === 2 && b7.id === 'middle:donga-yoon:danwon:grade2:final:lesson7' && b8.id === 'middle:donga-yoon:danwon:grade2:final:lesson8'
    && danwonMiddleBooks.every(b => b.school_id === 'danwon-middle' && b.school === '단원중' && b.division === 'middle' && b.grade === '중2' && b.exam_period === 'final'),
    'V13.250 단원중 책 2권: 동아(윤정미) 중2 7과 · 8과, 단원중 · 중등부 · 중2 · 기말고사');
  assert(b7.words.length === 66 && b8.words.length === 72 && DANWON_MIDDLE_COUNTS[7] === 66 && DANWON_MIDDLE_COUNTS[8] === 72
    && b7.words.filter(w => w.section === '대화문').length === 18 && b7.words.filter(w => w.section === '본문').length === 48 && b8.words.every(w => w.section === '본문'),
    'V13.250 7과 66개(대화문 18 · 본문 48), 8과 72개(본문), 모두 138개');
  const words = [...b7.words, ...b8.words];
  assert(danwonMiddleBooks.every(b => b.words.every((w, i) => w.id === `${b.id}:${String(i + 1).padStart(3, '0')}` && w.book_id === b.id && w.order === i + 1 && w.range_code === b.id.slice(-1)
    && w.school_id === 'danwon-middle' && w.grade === '중2' && w.exam_period === 'final' && w.word && w.meaning && !w.example)), 'V13.250 단어 id는 middle:donga-yoon:danwon:grade2:final:lesson7:001 꼴, 범위 7 · 8, 예문 없음');
  const runtime = allBooks({ extraBooks: [] });
  const otherIds = new Set(runtime.filter(b => b.school_id !== 'danwon-middle').flatMap(b => b.words || []).map(w => w.id));
  assert(new Set(words.map(w => w.id)).size === 138 && words.every(w => !otherIds.has(w.id)) && runtime.filter(b => b.school_id === 'danwon-middle').map(b => b.id).join() === `${b7.id},${b8.id}`,
    'V13.250 단원중 단어 id는 서로 · 기존 책과 겹치지 않고, 단원중 책은 이 두 권(allBooks)');
  const tsv = source('../docs/word-sources/danwon-middle-g2-donga-yoon-l7-l8.tsv').trim().split('\n').slice(1).map(line => line.split('\t'));
  assert(tsv.length === 138 && tsv.every(([lesson, section, word, meaning], i) => words[i].range_code === lesson && words[i].section === section && words[i].word === word && words[i].meaning === meaning),
    'V13.250 과 · 구분 · 단어 · 뜻은 단어표(docs/word-sources)와 한 글자도 다르지 않다(겹치는 단어도 그대로)');
  const dup = name => words.filter(w => w.word === name).length;
  assert(dup('festival') === 2 && dup('fireworks') === 2 && dup('possible') === 2 && dup('dead') === 2, 'V13.250 두 번 나오는 단어(festival · fireworks · possible · dead)는 그대로 둔다');
  // 채점: 뜻의 갈래(쉼표 · [ ] · 괄호 · 앞의 ~ + 조사)를 넓혀 받는다. 틀린 뜻은 받지 않는다.
  const w = name => words.find(x => x.word === name);
  const ok = (name, answer) => grade('write_meaning', answer, w(name));
  assert(ok('order', '주문하다') && ok('order', '~을 주문하다') && ok('wear', '입고 있다') && ok('wear', '쓰고 있다') && ok('wear', '신고 있다') && ok('follow', '따르다') && ok('follow', '규칙 등을 따르다')
    && ok('name', '말하다') && ok('name', '지정하다') && ok('say', '쓰여 있다') && ok('set', '지다') && ok('set', '해가 지다') && ok('call', '부르다') && ok('except', '빼고') && ok('except', '제외하고')
    && ok('celebrate', '기념하다') && ok('celebrate', '축하하다') && ok('spicy', '매운') && ok('festival', '기념제') && ok('cause', '초래하다') && ok('away', '떨어져') && ok('toward', '쪽으로'),
    'V13.250 뜻쓰기: 쉼표 · [ ] · 괄호 · 앞의 "~을" 같은 조사를 뺀 답도 정답(주문하다 · 쓰고 있다 · 따르다 · 해가 지다 · 빼고 …)');
  assert(!ok('order', '맛있는') && !ok('wear', '있다') && !ok('dinosaur', '가능한') && !ok('follow', '규칙') && words.every(x => grade('write_meaning', x.meaning, x)),
    'V13.250 틀린 뜻 · 반쪽 답은 받지 않고, 표의 뜻 그대로는 모두 정답');
  assert(words.every(x => !x.accepted_meanings || (x.accepted_meanings.length && x.accepted_meanings.every(a => a && !/^[~(]/.test(a) && !/^(을|를|에게|에서|에|로|라고|의) /.test(a)))),
    'V13.250 정답 인정 목록에는 ~ · 괄호 · 조사로 시작하는 말이 없다');

  /* ---------- 학교 ---------- */
  const dm = DEFAULT_SCHOOLS.find(s => s.id === 'danwon-middle');
  assert(dm?.name === '단원중' && dm.full_name === '단원중학교' && dm.division === 'middle' && dm.active && dm.sort_order === 6
    && DEFAULT_SCHOOLS.map(s => s.id).join() === 'sumus-elementary,wonil-middle,danwon-middle,danwon-high,danwon-high-2,seonbu-high,gangseo-high' /* V13.262 초등(SUMUS 초등)이 맨 앞, 나머지 순서 그대로 */, 'V13.250 학교 단원중(danwon-middle)이 원일중 바로 다음에 있다');
  // 운영 state(단원중이 없던 옛 state): 서버가 켜질 때 더해진다. 학생 · 가입 코드는 그대로.
  const old = emptyState();
  old.schools = old.schools.filter(s => s.id !== 'danwon-middle');
  old.signupCodes = old.signupCodes.filter(r => r.school_id !== 'danwon-middle');
  old.profiles.push(
    { id: 'old-teacher', role: 'teacher', username: 'old_teacher', display_name: '선생님', active: true, school_ids: ['wonil-middle', 'danwon-high', 'danwon-high-2', 'seonbu-high', 'gangseo-high'], active_division: 'middle', active_school_id: 'wonil-middle' },
    { id: 'old-m2', role: 'student', username: 'old_m2', display_name: '원일중2', active: true, class_name: '중2', school_id: 'wonil-middle', school: '원일중', division: 'middle' },
    // 학교 id 없이 이름만 있는 옛 학생: 이름이 비슷한 학교로 잘못 붙지 않는다.
    { id: 'old-ref-dh', role: 'student', username: 'old_ref_dh', display_name: '단원고 이름', active: true, class_name: '고1A', school: '단원고', division: 'high' },
    { id: 'old-ref-dh2', role: 'student', username: 'old_ref_dh2', display_name: '단원고2 이름', active: true, class_name: '고2', school: '단원고등학교 2학년', division: 'high' },
    { id: 'old-ref-dm', role: 'student', username: 'old_ref_dm', display_name: '단원중 이름', active: true, class_name: '중2', school: '단원중학교', division: 'middle' }
  );
  const codesBefore = JSON.stringify(old.signupCodes);
  migrateState(old);
  const op = id => old.profiles.find(p => p.id === id);
  assert(old.schools.filter(s => s.id === 'danwon-middle').length === 1 && old.schools.map(s => s.id).join() === 'sumus-elementary,wonil-middle,danwon-middle,danwon-high,danwon-high-2,seonbu-high,gangseo-high' /* V13.262 초등(SUMUS 초등)이 맨 앞, 나머지 순서 그대로 */
    && op('old-teacher').school_ids.includes('danwon-middle') && op('old-teacher').active_school_id === 'wonil-middle', 'V13.250 운영 state에도 단원중이 원일중 다음에 한 번만 더해지고 선생님 담당 학교에 들어간다(지금 고른 학교는 그대로)');
  assert(op('old-m2').school_id === 'wonil-middle' && op('old-m2').school === '원일중' && op('old-m2').class_name === '중2' && JSON.stringify(old.signupCodes) === codesBefore,
    'V13.250 기존 학생(원일중 중2)과 가입 코드는 옮기거나 바꾸지 않는다(황승우는 선생님이 직접 옮긴다)');
  assert(op('old-ref-dh').school_id === 'danwon-high' && op('old-ref-dh2').school_id === 'danwon-high-2' && op('old-ref-dm').school_id === 'danwon-middle' && op('old-ref-dm').school === '단원중',
    'V13.250 학교 찾기: 단원고 → 단원고, 단원고등학교 2학년 → 단원고2, 단원중학교 → 단원중(이름이 비슷해도 헷갈리지 않는다)');
  migrateState(old);
  assert(old.schools.filter(s => s.id === 'danwon-middle').length === 1, 'V13.250 서버가 다시 켜져도 단원중은 한 번만');
  const oldRows = signupCodeRows(old, old.schools).filter(r => r.school_id === 'danwon-middle');
  assert(oldRows.map(r => r.class_name).join() === '중1,중2,중3,예비고1' /* V13.262 중1 더함 */ && oldRows.every(r => !r.code && !r.active), 'V13.250 운영 가입 코드 표에는 단원중 중2 · 중3 · 예비고1 줄이 "코드 없음"으로 보인다(선생님이 새 코드를 만든다)');

  /* ---------- 반 목록 ---------- */
  const state = emptyState();
  const school = id => state.schools.find(s => s.id === id);
  assert(schoolClasses(school('danwon-middle')).join() === '중1,중2,중3,예비고1' /* V13.262 중1 더함 */ && schoolClasses(school('wonil-middle')).join() === '중1,중2,중3,예비고1' /* V13.262 중1 더함 */
    && schoolClasses(school('danwon-high')).join() === '고1A,고1B' && schoolClasses(school('danwon-high-2')).join() === '고2' && schoolClasses(school('seonbu-high')).join() === '고1A,고1B' && schoolClasses(school('gangseo-high')).join() === '고1A,고1B',
    'V13.250 반 목록: 단원중은 원일중과 같은 중2 · 중3 · 예비고1, 다른 학교는 그대로');
  assert(schoolGrades(school('danwon-middle')).join() === '중1,중2,중3,예비고1' /* V13.262 중1 더함 */ && JSON.stringify(gradeTargets(school('danwon-middle'))) === '[["중1","중1"],["중2","중2"],["중3","중3"],["예비고1","예비고1"]]', 'V13.250 단원중 대회 · 교실 게임 대상: 중2 · 중3 · 예비고1');
  const codeRows = signupCodeRows(state, state.schools);
  assert(codeRows.filter(r => r.school_id === 'danwon-middle').map(r => r.class_name).join() === '중1,중2,중3,예비고1' /* V13.262 중1 더함 */ && codeRows.filter(r => r.school_id === 'danwon-middle').every(r => r.code && r.active), 'V13.250 새 state는 단원중 반마다 가입 코드를 만든다');
  const code = state.signupCodes.find(r => r.school_id === 'danwon-middle' && r.class_name === '중2').code;
  await selfSignup(state, { username: 'qa_dm_join', password: 'QaDmJoin123!', display_name: '단원중가입', code });
  const joined = state.profiles.find(p => p.username === 'qa_dm_join');
  assert(joined?.class_name === '중2' && joined.school_id === 'danwon-middle' && joined.school === '단원중' && joined.division === 'middle', 'V13.250 단원중 중2 코드로 가입하면 단원중 · 중2 학생이 된다');

  /* ---------- 학생들 ---------- */
  const hash = await passwordHash('QaDmpass1!');
  const student = (id, schoolId, cls, extra = {}) => ({ id, username: id, display_name: id, role: 'student', active: true, class_name: cls, school_id: schoolId, school: SCHOOLS[schoolId], division: schoolId.endsWith('middle') ? 'middle' : 'high', password_hash: hash, created_at: Date.now() - 86400000, pets: [{ key: 'dog', first: true, acquired_at: 1 }], avatar_key: 'dog', ...extra });
  state.profiles.push(
    { id: 'qa-dm-teacher', username: 'qa_dm_teacher', display_name: '중등 선생님', role: 'teacher', active: true, password_hash: hash, school_ids: [], division_ids: ['middle', 'high'], active_division: 'middle', active_school_id: 'wonil-middle' },
    student('qa-dm-a', 'danwon-middle', '중2'), student('qa-dm-b', 'danwon-middle', '중2'), student('qa-dm-3', 'danwon-middle', '중3'), student('qa-dm-p', 'danwon-middle', '예비고1'),
    student('qa-dm-w2', 'wonil-middle', '중2'), student('qa-dm-w3', 'wonil-middle', '중3'), student('qa-dm-wp', 'wonil-middle', '예비고1'),
    student('qa-dm-mv', 'wonil-middle', '중2', { pets: [{ key: 'dog', first: true, acquired_at: 1 }, { key: 'cat', acquired_at: 2 }], avatar_key: 'cat' }),
    student('qa-dm-1a', 'danwon-high', '고1A'), student('qa-dm-1b', 'danwon-high', '고1B'), student('qa-dm-h2', 'danwon-high-2', '고2'), student('qa-dm-sb', 'seonbu-high', '고1A'), student('qa-dm-gs', 'gangseo-high', '고1B')
  );
  for (const p of state.profiles.filter(x => x.role === 'student')) state.sessions.push({ id: 'qa-dm-coins-' + p.id, student_id: p.id, division: p.division, school_id: p.school_id, school: p.school, total: 10, correct: 9, answered_count: 10, xp: 120, reward_points: 1000, created_at: Date.now() - 3600000, range_codes: [] });
  migrateState(state);
  const t = {};
  for (const p of state.profiles.filter(x => x.id.startsWith('qa-dm-'))) t[p.id] = (await service(state, 'POST', '/login', { username: p.username, password: 'QaDmpass1!', division: p.division || 'middle', role: p.role === 'teacher' ? 'teacher' : undefined }, null))._cookie;
  const boot = id => service(state, 'GET', '/bootstrap', {}, t[id]);
  const tt = t['qa-dm-teacher'];
  const setTeacherSchool = id => { state.profiles.find(p => p.id === 'qa-dm-teacher').active_school_id = id; };

  /* ---------- 선생님이 단원중을 고른다 ---------- */
  const teacherMiddle = await boot('qa-dm-teacher');
  assert(teacherMiddle.schools.map(s => s.id).join() === 'wonil-middle,danwon-middle' && teacherMiddle.signup_codes.filter(r => r.school_id === 'danwon-middle').length === 4 /* V13.262 중1 · 중2 · 중3 · 예비고1 */, 'V13.250 선생님 중등 학교 목록 · 가입 코드 표에 단원중(중2 · 중3 · 예비고1)이 있다');
  assert(!teacherMiddle.books.some(b => b.school_id === 'danwon-middle') && !teacherMiddle.profiles.some(p => p.id === 'qa-dm-a'), 'V13.250 선생님이 원일중을 고르면 단원중 책 · 학생은 안 보인다');
  setTeacherSchool('danwon-middle');
  const teacherDm = await boot('qa-dm-teacher');
  assert(teacherDm.profile.active_school_id === 'danwon-middle' && teacherDm.books.map(b => b.id).join() === `${b7.id},${b8.id}` && teacherDm.profiles.some(p => p.id === 'qa-dm-a') && !teacherDm.profiles.some(p => p.id === 'qa-dm-w2'),
    'V13.250 선생님이 단원중을 고르면 단원중 책 2권 · 단원중 학생만 보인다');

  /* ---------- 단원중 중2는 7 · 8과만, 다른 학교는 전과 같음 ---------- */
  const dmBoot = await boot('qa-dm-a');
  const rangesOf = b => [...new Set(b.books.flatMap(x => x.words || []).map(w => w.range_code))].join();
  assert(dmBoot.books.map(b => b.id).join() === `${b7.id},${b8.id}` && rangesOf(dmBoot) === '7,8' && dmBoot.books.flatMap(b => b.words).length === 138 && dmBoot.books.every(b => b.exam_period === 'final'),
    'V13.250 단원중 중2 학생 화면: 기말고사 7과 · 8과(138단어)만, 원일중 YBM 책은 없다');
  for (const id of ['qa-dm-3', 'qa-dm-p']) assert((await boot(id)).books.every(b => !(b.words || []).length), `V13.250 단원중 ${id === 'qa-dm-3' ? '중3' : '예비고1'} 학생에게는 아직 책이 없다(원일중 책도 안 보이고 "새 단어 준비 중")`);
  const ids = list => list.flatMap(b => b.words || []).map(w => w.id).sort().join();
  const who = { 'wonil-middle|중2': 'qa-dm-w2', 'wonil-middle|중3': 'qa-dm-w3', 'wonil-middle|예비고1': 'qa-dm-wp', 'danwon-high|고1A': 'qa-dm-1a', 'danwon-high|고1B': 'qa-dm-1b', 'danwon-high-2|고2': 'qa-dm-h2', 'seonbu-high|고1A': 'qa-dm-sb', 'gangseo-high|고1B': 'qa-dm-gs' };
  for (const [schoolId, cls, nBooks, nRanges, nWords] of BEFORE) {
    const b = (await boot(who[`${schoolId}|${cls}`])).books;
    const before = runtime.filter(x => x.school_id === schoolId && (!x.grade || x.grade === cls));
    const ws = b.flatMap(x => x.words || []);
    assert(b.length === nBooks && new Set(ws.map(x => x.range_code)).size === nRanges && ws.length === nWords && ids(b) === ids(before) && !b.some(x => x.school_id === 'danwon-middle'),
      `V13.250 ${SCHOOLS[schoolId]} ${cls} 학생 책 ${nBooks}권 · 범위 ${nRanges}개 · 단어 ${nWords}개 · 단어 id가 전(V13.249.0)과 같고 단원중 책은 안 보인다`);
  }
  // 같은 범위 이름(7)이라도 학교마다 갈린다: 원일중 중2 7과(YBM 59개) · 단원중 중2 7과(동아 66개).
  const w7 = new Set(scopedWords(state, 'wonil-middle', ['7'], '중2').map(x => x.id)), d7 = scopedWords(state, 'danwon-middle', ['7'], '중2'), byName = scopedWords(state, '단원중', ['8'], '중2');
  assert(w7.size === 59 && d7.length === 66 && d7.every(x => !w7.has(x.id) && x.school_id === 'danwon-middle') && byName.length === 72 && byName.every(x => x.book_id === b8.id),
    'V13.250 같은 범위 이름(7과)이라도 원일중은 YBM 59개, 단원중은 동아 66개(이름 "단원중"으로 찾아도 단원중)');
  await expectStatus(400, () => Promise.resolve().then(() => scopedWords(state, '단원고', ['7'], '중2')), 'V13.250 "단원고"로는 단원중 7과를 찾지 않는다');

  /* ---------- 연습 · 시험 ---------- */
  const started = await service(state, 'POST', '/practice/start', { school: '단원중', range_codes: ['7', '8'], mode: 'write_meaning', target: 10, run_mode: 'practice', exam_style: true }, t['qa-dm-a']);
  const practice = state.practices.find(x => x.id === started.id);
  assert(practice.words.length >= 10 && practice.words.every(id => id.startsWith('middle:donga-yoon:danwon:grade2:final:')), 'V13.250 단원중 중2 학생이 7 · 8과로 연습을 시작하면 단원중 단어만 나온다');
  const now = Date.now();
  const exam = await service(state, 'POST', '/exams', { title: 'QA 단원중 시험', class_name: '중2', school: '단원중', range_codes: ['7'], exam_type: 'eng2mean_mc', question_count: 4, duration_sec: 300, passing_score: 70, max_attempts: 1, available_at: now - 1000, due_at: now + 3600000, release_result: true }, tt);
  const [ea, ew] = [await boot('qa-dm-a'), await boot('qa-dm-w2')];
  assert(ea.exams.some(e => e.id === exam.id) && !ew.exams.some(e => e.id === exam.id), 'V13.250 단원중 중2 시험은 단원중 중2 학생에게만 간다(원일중 중2에게는 안 감)');

  /* ---------- 학교 옮기기: 원일중 중2 → 단원중 중2(황승우 경우) ---------- */
  setTeacherSchool('wonil-middle');
  const mvWord = scopedWords(state, 'wonil-middle', ['7'], '중2')[0];
  state.mastery['qa-dm-mv'] = { [mvWord.id]: { correct: 3, wrong: 1, recent_results: [{ correct: true, at: now }] } };
  const mvBefore = await boot('qa-dm-mv');
  const keep = b => JSON.stringify({ pets: b.profile.pets, avatar: b.profile.avatar_key, coins: b.stats.points_balance, xp: b.stats.points, level: b.stats.level, practices: b.stats.practice_count });
  const mvSessions = JSON.stringify(state.sessions.filter(x => x.student_id === 'qa-dm-mv'));
  assert(mvBefore.books.some(b => b.id.startsWith('middle:ybm-park:grade2')) && !mvBefore.books.some(b => b.school_id === 'danwon-middle') && mvBefore.stats.points_balance > 0 && mvBefore.stats.points > 0, 'V13.250 옮기기 전: 원일중 중2 학생은 원일중 YBM 책을 보고 코인 · 경험치가 있다');
  const mv = await service(state, 'PATCH', '/students/qa-dm-mv', { school_id: 'danwon-middle', class_name: '중2' }, tt);
  await expectStatus(401, () => boot('qa-dm-mv'), 'V13.250 학교를 옮기면 그 학생은 로그아웃된다(다시 로그인하면 단원중 화면)');
  t['qa-dm-mv'] = (await service(state, 'POST', '/login', { username: 'qa-dm-mv', password: 'QaDmpass1!', division: 'middle' }, null))._cookie;
  const mvAfter = await boot('qa-dm-mv');
  assert(mv.school_id === 'danwon-middle' && mv.school === '단원중' && mv.class_name === '중2' && mvAfter.profile.school === '단원중' && mvAfter.profile.division === 'middle', 'V13.250 원일중 중2 학생을 단원중 · 중2로 옮긴다');
  assert(mvAfter.books.map(b => b.id).join() === `${b7.id},${b8.id}` && rangesOf(mvAfter) === '7,8' && !mvAfter.books.some(b => b.school_id === 'wonil-middle'), 'V13.250 옮긴 학생은 단원중 7과 · 8과만 보고 원일중 책은 안 본다');
  assert(keep(mvAfter) === keep(mvBefore) && JSON.stringify(state.sessions.filter(x => x.student_id === 'qa-dm-mv')) === mvSessions && state.mastery['qa-dm-mv'][mvWord.id]?.correct === 3,
    'V13.250 옮겨도 펫 · 대표 펫 · 코인 · 경험치 · 레벨 · 연습 수 · 연습 기록 · 단어 기록은 그대로');
  setTeacherSchool('danwon-middle');
  const mvRow = (await boot('qa-dm-teacher')).profiles.find(x => x.id === 'qa-dm-mv');
  assert(mvRow?.class_name === '중2' && mvRow.stats.practice_count === mvBefore.stats.practice_count && mvRow.stats.points_balance === mvBefore.stats.points_balance, 'V13.250 선생님 단원중 학생 관리에 옮긴 학생이 연습 수 · 코인 그대로 보인다');
  // 학생 정보 창: 학교를 바꾸면 반 목록이 그 학교 것으로(app.js student-update school_id change → schoolClasses).
  // V13.261 옛 학생 정보 창은 지웠다: 학생 상세 창(teacher-students.js)의 학교 고르기 → 반 목록이 그 학교 것, 같은 반이 있으면 그대로.
  const app = source('../public/app.js'), stUi = source('../public/modules/teacher-students.js');
  assert(app.includes("if (input.id === 'st2-mv-school') { A.stMvSchool = input.value;") && stUi.includes('moveClasses(mvTarget, division)') /* V13.262 같은 부 학교는 schoolClasses, 예비중1 → 중학교는 중1만 */ && stUi.includes('classes.includes(s.class_name) ? s.class_name : classes[0]')
    && schoolClasses({ id: 'danwon-middle', division: 'middle' }).join() === '중1,중2,중3,예비고1' /* V13.262 중1 더함 */ && schoolClasses({ id: 'danwon-middle', division: 'middle' }).includes('중2'),
    'V13.250 학생 정보 창에서 학교를 단원중으로 바꾸면 반 목록이 단원중 것(중2 · 중3 · 예비고1)으로 바뀌고 중2는 그대로 남는다');
  await expectStatus(400, () => service(state, 'PATCH', '/students/qa-dm-b', { school_id: 'danwon-middle', class_name: '고1A' }, tt), 'V13.250 단원중에는 고1A 반이 없다');

  /* ---------- 어법 · 빈칸영작: 원일중 교과서 자료는 단원중에 안 보임 ---------- */
  const studentUi = source('../public/modules/student.js');
  assert(middleTextbookSchool({ school_id: 'wonil-middle' }) && !middleTextbookSchool({ school_id: 'danwon-middle' }) && middleTextbookSchool({ school: '원일중' }) && !middleTextbookSchool({ school: '단원중' }) && !middleTextbookSchool(null),
    'V13.250 중등 교과서 어법 · 빈칸영작 자료가 있는 학교는 원일중뿐');
  assert(studentUi.includes("|| !middleTextbookSchool(A.data.profile));") && studentUi.includes("wordsComingCard(A, '그동안 단어 학습을 해 주세요.', '어법 자료')") && studentUi.includes("wordsComingCard(A, '그동안 단어 학습을 해 주세요.', '빈칸영작 자료')")
    && studentUi.includes('const passages = middleTextbookOff(A) ? [] : grammarPassagesForSchool(A);') && app.includes("if (division === 'middle' && middleTextbookSchool(A.data.profile)) {"),
    'V13.250 단원중 학생: 어법 · 빈칸영작은 "자료 준비 중" 안내, 원일중 교과서 자료는 불러오지도 홈에 띄우지도 않는다');

  /* ---------- 학년 묶음 ---------- */
  const dm2 = { division: 'middle', class_name: '중2' };
  assert(sameGradeBand(dm2, { division: 'middle', class_name: '중2' }) && !sameGradeBand(dm2, { division: 'middle', class_name: '중3' }) && rankGrade(dm2) === '중2', 'V13.250 단원중 중2 · 원일중 중2는 같은 학년(중2), 중3과는 따로');
  const schoolOf = (s, x) => s.schools.find(y => y.id === x.school_id);
  const tA = teamOf(state, state.profiles.find(p => p.id === 'qa-dm-a'), schoolOf), tW = teamOf(state, state.profiles.find(p => p.id === 'qa-dm-w2'), schoolOf);
  assert(tA.key === 'danwon-middle:중2' && tW.key === 'wonil-middle:중2' && tA.key !== tW.key, 'V13.250 학교 대항전: 단원중 중2와 원일중 중2는 다른 팀');
  const friends = (await service(state, 'GET', '/battle/friends', {}, t['qa-dm-a'])).friends.map(f => f.id);
  assert(friends.includes('qa-dm-b') && friends.includes('qa-dm-w2') && !friends.some(id => ['qa-dm-3', 'qa-dm-w3', 'qa-dm-p', 'qa-dm-1a'].includes(id)), 'V13.250 야차전 친구: 단원중 중2와 원일중 중2(다른 학교 대결 켜짐), 중3 · 예비고1 · 고1은 없다');
  const ch = await service(state, 'POST', '/battle/challenge', { friend_id: 'qa-dm-b', stake: 10, range_codes: ['7'] }, t['qa-dm-a']);
  const row = state.battles.find(b => b.id === ch.id);
  assert(ch.challenge && row?.grade === '중2' && row.school_id === 'danwon-middle', 'V13.250 단원중 중2 학생끼리 7과로 야차전 도전이 잡힌다');
  for (const b of state.battles) if (['waiting', 'active'].includes(b.status)) settleBattle(state, { id: b.id, reason: 'cancelled' });
  const cross = await service(state, 'POST', '/battle/challenge', { friend_id: 'qa-dm-w2', stake: 10, range_codes: ['8'] }, t['qa-dm-a']);
  const crossRow = state.battles.find(b => b.id === cross.id);
  assert(crossRow?.challenge && crossRow.invite_id === 'qa-dm-w2' && crossRow.grade === '중2' && cross.range_mode === 'each', 'V13.250 단원중 중2 ↔ 원일중 중2 야차전은 다른 학교 대결(각자 자기 학교 범위)로 잡힌다');
  for (const b of state.battles) if (['waiting', 'active'].includes(b.status)) settleBattle(state, { id: b.id, reason: 'cancelled' });
  await expectStatus(404, () => service(state, 'POST', '/battle/challenge', { friend_id: 'qa-dm-3', stake: 10, range_codes: ['7'] }, t['qa-dm-a']), 'V13.250 단원중 중2와 중3은 학년이 달라 야차전 도전이 안 된다');
  const pool = await service(state, 'GET', '/teacher/tournament-pool', { grade: '중2' }, tt);
  const pd = pool.schools.find(s => s.id === 'danwon-middle'), pw = pool.schools.find(s => s.id === 'wonil-middle');
  assert(pd && pw && pd.ranges.map(r => r.code).join() === '7,8' && pd.ranges.every(r => r.period === 'final') && pd.students.some(s => s.id === 'qa-dm-a') && !pd.students.some(s => s.id === 'qa-dm-3') && pw.ranges.find(r => r.code === '7')?.count === 59 && pd.ranges.find(r => r.code === '7')?.count === 66,
    'V13.250 대회 만들기 중2: 단원중(7 · 8과 기말)과 원일중이 학교마다 따로 나온다(같은 학년이라 함께 고를 수 있음)');
  const party = await service(state, 'POST', '/teacher/party', { kind: 'treasure', class_name: '중2', minutes: 8, range_codes: ['7'] }, tt);
  assert(/^\d{4}$/.test(party?.party?.code || ''), 'V13.250 교실 게임을 단원중 중2 대상으로 연다(지금 고른 학교 학생만)');
}
