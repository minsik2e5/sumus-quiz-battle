// V13.277 학생 메모(선생님끼리만) · 인계 카드 검사(npm run check).
//   1. 메모: 쓰기 · 고치기 · 지우기, 누가 언제, 최근 10개 · 200자, 같은 글 두 번 보내도 한 줄, 민감한 내용 안내.
//   2. 권한: 맡은 학교 학생만. 학교를 옮기면 메모도 가고 전 학교만 맡은 선생님은 못 본다. 학생 계정을 지우면 메모도 지워진다.
//   3. 새지 않음: 학생이 부를 수 있는 모든 요청(service.mjs에서 뽑는다) · 학생 미리보기 · TV · 로그인 전 · 선생님 다른 화면 · 최근 기록에 메모 글이 없다.
//      메모를 응답에 싣는 자리는 상세 창 · 인계 카드 · 메모 쓰기 세 곳뿐이다.
//   4. 인계 카드: 숫자가 학생 첫 화면 · 상세 창 · 결과 화면과 같다. 보기 전용 GET, 예산 안.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { service } from './service.mjs';
import { hashToken, publicProfile } from './auth.mjs';
import { emptyState, migrateState } from './state.mjs';
import { STATE_BUDGET_KB, RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { PRUNE_RULES } from './autoclean.mjs';
import { clearOverviewCache } from './teacher-overview.mjs';
import { clearResultsCache } from './teacher-results.mjs';
import { teacherRoute } from './teacher-roles.mjs';
import { NOTE_KEEP, NOTE_MAX } from './student-notes.mjs';
import { BULK_MAX } from './teacher-students.mjs';
import { tidyState } from './teacher-tidy-check.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const kb = value => JSON.stringify(value).length / 1024;
const DAY = 86400000, SECRET = '메모새면안됨';

function notesState(now) {
  const state = emptyState();
  const pw = { password_hash: 'x', active: true, created_at: now - 60 * DAY };
  const student = (id, name, school_id, school, class_name, division) => ({ ...pw, id, username: id.replace(/-/g, '_'), display_name: name, role: 'student', class_name, school_id, school, division });
  state.profiles.push(
    { ...pw, id: 'sn-admin', username: 'sn_admin', display_name: '관리 선생님', role: 'teacher', teacher_role: 'admin', owner: true },
    { ...pw, id: 'sn-el', username: 'sn_el', display_name: '초등 선생님', role: 'teacher', teacher_role: 'teacher', school_ids: ['sumus-elementary'], active_division: 'elementary', active_school_id: 'sumus-elementary' },
    { ...pw, id: 'sn-wm', username: 'sn_wm', display_name: '원일 선생님', role: 'teacher', teacher_role: 'teacher', school_ids: ['wonil-middle'], active_division: 'middle', active_school_id: 'wonil-middle' },
    student('sn-a', '김가온', 'sumus-elementary', 'SUMUS 초등', '예비중1', 'elementary'),
    student('sn-b', '이나래', 'sumus-elementary', 'SUMUS 초등', '예비중1', 'elementary'),
    student('sn-w', '박다솜', 'wonil-middle', '원일중', '중1', 'middle')
  );
  migrateState(state);
  for (const id of ['sn-admin', 'sn-el', 'sn-wm', 'sn-a', 'sn-b', 'sn-w']) state.tokens.push({ hash: hashToken(id + '-t'), user_id: id, expires_at: now + DAY });
  return state;
}

export async function runStudentNotesChecks(assert, expectStatus) {
  const now = Date.now(), state = notesState(now);
  clearOverviewCache(); clearResultsCache();
  const call = (who, method, path, body = {}) => service(state, method, path, body, who + '-t');
  const card = (who, id) => call(who, 'GET', '/teacher/student-card/' + id);
  const add = (who, id, text) => call(who, 'POST', '/teacher/student-notes/' + id, { text });

  /* ---------- 1. 쓰기 · 고치기 · 지우기 ---------- */
  assert(state.studentNotes === undefined && (await card('sn-el', 'sn-a')).notes.length === 0, 'V13.277 메모가 없으면 묶음을 만들지 않고 상세 창에는 빈 목록');
  const first = await add('sn-el', 'sn-a', `  ${SECRET} 조용한 편 \n\n\n 발음이 약함  `);
  assert(first.notes.length === 1 && first.notes[0].text === `${SECRET} 조용한 편\n발음이 약함` && first.notes[0].name === '초등 선생님' && Math.abs(first.notes[0].at - now) < 60000, 'V13.277 메모 쓰기: 글을 다듬고 누가 · 언제를 남긴다');
  assert((await add('sn-el', 'sn-a', `${SECRET} 조용한 편\n발음이 약함`)).notes.length === 1, 'V13.277 응답이 끊겨 같은 글을 바로 다시 보내도 한 줄');
  await expectStatus(400, () => add('sn-el', 'sn-a', '   \n '), 'V13.277 빈 메모는 남기지 않는다');
  await expectStatus(400, () => add('sn-el', 'sn-a', { a: 1 }), 'V13.277 글이 아닌 값은 받지 않는다');
  await expectStatus(400, () => add('sn-el', 'sn-a', '가'.repeat(NOTE_MAX + 1)), `V13.277 메모는 ${NOTE_MAX}자까지`);
  const path = `/teacher/student-notes/sn-a/${first.notes[0].id}`;
  const edited = await call('sn-admin', 'PATCH', path, { text: `${SECRET} 고친 글` });
  assert(edited.notes[0].text === `${SECRET} 고친 글` && edited.notes[0].name === '초등 선생님' && edited.notes[0].edited_by === '관리 선생님' && edited.notes[0].edited_at >= now, 'V13.277 고치기: 쓴 사람은 그대로, 고친 사람 · 때가 붙는다');
  await expectStatus(404, () => call('sn-el', 'PATCH', '/teacher/student-notes/sn-a/nope', { text: '글' }), 'V13.277 없는 메모는 고칠 수 없다');
  await expectStatus(404, () => call('sn-el', 'DELETE', `/teacher/student-notes/sn-b/${first.notes[0].id}`), 'V13.277 다른 학생 자리로는 지울 수 없다');
  for (let i = 0; i < NOTE_KEEP + 3; i++) await add('sn-el', 'sn-b', `${SECRET} ${i} ` + '가'.repeat(NOTE_MAX - 12));
  const full = (await card('sn-el', 'sn-b')).notes;
  assert(NOTE_KEEP === 10 && NOTE_MAX === 200 && full.length === NOTE_KEEP && full[0].text.startsWith(`${SECRET} ${NOTE_KEEP + 2} `) && full.at(-1).text.startsWith(`${SECRET} 3 `), 'V13.277 한 학생에 최근 10개(새것 먼저), 넘으면 오래된 것부터 빠진다');
  assert(kb(state.studentNotes['sn-b']) * 90 < STATE_BUDGET_KB.studentNotes && PRUNE_RULES.studentNotes?.kind === 'keep', `V13.277 예산: 90명이 다 차도(${Math.round(kb(state.studentNotes['sn-b']) * 90)}KB) ${STATE_BUDGET_KB.studentNotes}KB 안 · 정리 규칙 keep`);
  assert(kb(await card('sn-el', 'sn-b')) < RESPONSE_BUDGET_KB.teacher_student_card && kb(await call('sn-el', 'GET', '/teacher/handover/sn-b')) < RESPONSE_BUDGET_KB.teacher_handover, 'V13.277 메모가 다 찬 학생도 상세 창 · 인계 카드 응답이 예산 안');
  await expectStatus(405, () => call('sn-admin', 'GET', '/teacher/student-notes/sn-a'), 'V13.277 메모만 받는 GET은 없다(상세 창 · 인계 카드에 실린다)');

  /* ---------- 2. 권한 ---------- */
  for (const [method, p] of [['GET', '/teacher/handover/x'], ['POST', '/teacher/student-notes/x'], ['PATCH', '/teacher/student-notes/x/y'], ['DELETE', '/teacher/student-notes/x/y']]) assert(teacherRoute(method, p)?.need === 'teacher', `V13.277 권한 표에 있다: ${method} ${p}`);
  await expectStatus(404, () => card('sn-wm', 'sn-a'), 'V13.277 맡지 않은 학교 학생의 메모(상세 창)는 볼 수 없다');
  await expectStatus(404, () => call('sn-wm', 'GET', '/teacher/handover/sn-a'), 'V13.277 맡지 않은 학교 학생의 인계 카드는 볼 수 없다');
  await expectStatus(404, () => add('sn-wm', 'sn-a', '글'), 'V13.277 맡지 않은 학교 학생에게 쓸 수 없다');
  await expectStatus(404, () => call('sn-wm', 'PATCH', path, { text: '글' }), 'V13.277 맡지 않은 학교 학생 메모를 고칠 수 없다');
  await expectStatus(404, () => call('sn-wm', 'DELETE', path), 'V13.277 맡지 않은 학교 학생 메모를 지울 수 없다');
  for (const [method, p] of [['POST', '/teacher/student-notes/sn-a'], ['PATCH', path], ['DELETE', path], ['GET', '/teacher/handover/sn-a'], ['GET', '/teacher/student-card/sn-a']]) await expectStatus(403, () => call('sn-a', method, p, { text: '글' }), `V13.277 학생은 자기 메모도 볼 수도 쓸 수도 없다: ${method} ${p}`);

  /* ---------- 3. 새지 않음 ---------- */
  const leaks = [], svc = source('./service.mjs');
  const spy = async (label, run) => { let out; try { out = await run(); } catch (error) { out = { error: error.message, ...error }; } if ((JSON.stringify(out) || '').includes(SECRET)) leaks.push(label); return out; };
  // 학생이 부를 수 있는 요청을 코드에서 모두 뽑아 GET · POST로 한 번씩(새 요청이 생기면 저절로 들어온다). 쓰기가 다음 검사에 섞이지 않게 사본에서.
  const open = [...new Set([...svc.matchAll(/path === '(\/[^']+)'/g)].map(m => m[1]).filter(p => !p.startsWith('/teacher')))];
  const body = { id: 'sn-a', student_id: 'sn-a', friend_id: 'sn-a', opponent_id: 'sn-a', username: 'sn_a', school: 'SUMUS 초등', range_codes: ['1일'], mode: 'write_meaning', target: 10, run_mode: 'practice' };
  for (const p of open) for (const method of ['GET', 'POST']) for (const who of ['sn-a', 'sn-b']) {
    const copy = structuredClone(state);
    await spy(`${who} ${method} ${p}`, () => service(copy, method, p, { ...body }, who + '-t'));
  }
  for (const p of ['/tv/bracket', '/tv/classes', '/health']) await spy(`로그인 전 ${p}`, () => service(structuredClone(state), 'GET', p, { key: 'x' }, null));
  assert(open.length > 80 && open.includes('/bootstrap') && open.includes('/battle/friends') && open.includes('/dungeon/friends'), `V13.277 학생이 부를 수 있는 요청 ${open.length}가지를 모두 불러 본다`);
  assert(!leaks.length, `V13.277 학생이 받는 응답(첫 화면 · 랭킹 · 친구 · 놀이터 …) 어디에도 메모가 없다 ${leaks.join(', ')}`);
  const boot = await call('sn-b', 'GET', '/bootstrap');
  assert(boot.profile.id === 'sn-b' && !/student_?notes|"memo"/i.test(JSON.stringify({ ...boot, books: null })), 'V13.277 학생 첫 화면에는 메모가 있다는 표시도 없다');
  const preview = await call('sn-admin', 'POST', '/teacher/student-preview', { school_id: 'sumus-elementary', grade: '예비중1' });
  if (preview?._cookie) await spy('학생 미리보기 첫 화면', () => service(state, 'GET', '/bootstrap', {}, preview._cookie));
  assert(preview?._cookie, 'V13.277 (학생 미리보기를 열어 본다)');
  for (const p of ['/bootstrap', '/teacher/overview', '/teacher/todo', '/teacher/records', '/teacher/student-detail/sn-a', '/teacher/activity', '/teacher/activity/sn-a', '/teacher/results', '/teacher/accounts', '/teacher/settings', '/teacher/class-league', '/teacher/class-move', '/teacher/storage-archive']) await spy(`선생님 ${p}`, () => call('sn-admin', 'GET', p));
  assert(!leaks.length, `V13.277 학생 미리보기 · 선생님의 다른 화면(학생 표 · 최근 기록 · 결과 · 정리 파일)에도 메모 글이 없다 ${leaks.join(', ')}`);
  const log = state.teacherLog.filter(l => /메모/.test(l.act));
  assert(log.some(l => l.act === '학생 메모 쓰기' && l.target === '김가온') && log.some(l => l.act === '학생 메모 고치기') && !JSON.stringify(state.teacherLog).includes(SECRET), 'V13.277 최근 기록(teacherLog)에는 누가 어느 학생에게만 남고 메모 글은 없다');
  assert(!JSON.stringify(state.profiles).includes(SECRET) && !JSON.stringify(state.profiles.map(publicProfile)).includes(SECRET), 'V13.277 메모는 학생 · 선생님 프로필 안에 두지 않는다');
  const reads = readdirSync(fileURLToPath(new URL('.', import.meta.url))).filter(f => f.endsWith('.mjs') && !f.endsWith('-check.mjs') && /\bstudentNotes\b/.test(source('./' + f))).sort();
  assert(reads.join() === 'autoclean.mjs,perf-budget.mjs,student-notes.mjs' && svc.split('notesView(').length === 3, 'V13.277 메모 묶음을 읽는 코드는 student-notes.mjs뿐이고, 응답에 싣는 자리는 상세 창 · 인계 카드 두 곳이다');
  clearOverviewCache();
  const rows = (await call('sn-admin', 'GET', '/teacher/overview')).students;
  assert(rows.find(r => r.id === 'sn-a').memo === true && !('memo' in rows.find(r => r.id === 'sn-w')), 'V13.277 학생 표에는 "메모 있음" 표시만');

  /* ---------- 옮기기 · 지우기 ---------- */
  await call('sn-admin', 'PATCH', '/students/sn-a', { school_id: 'wonil-middle', class_name: '중1' });
  assert((await card('sn-wm', 'sn-a')).notes[0].text === `${SECRET} 고친 글`, 'V13.277 예비중1 → 중1로 옮기면 메모도 함께 가서 새 학교 선생님이 본다');
  await expectStatus(404, () => card('sn-el', 'sn-a'), 'V13.277 옮긴 뒤 전 학교만 맡은 선생님은 볼 수 없다');
  await expectStatus(404, () => call('sn-el', 'GET', '/teacher/handover/sn-a'), 'V13.277 (인계 카드도)');
  await expectStatus(404, () => call('sn-el', 'DELETE', path), 'V13.277 (지우기도)');
  const gone = await call('sn-wm', 'DELETE', path);
  assert(!gone.notes.length && !('sn-a' in state.studentNotes) && !(await call('sn-admin', 'GET', '/teacher/overview')).students.find(r => r.id === 'sn-a').memo, 'V13.277 마지막 메모를 지우면 그 학생 칸도 없어지고 표의 표시도 사라진다');
  await call('sn-admin', 'DELETE', '/students/sn-b');
  assert(!('sn-b' in state.studentNotes) && !JSON.stringify(state).includes(SECRET), 'V13.277 학생 계정을 지우면 메모도 지워진다(상태 어디에도 남지 않는다)');
  state.studentNotes = { nobody: [{ id: 'x', at: now, by: 'sn-el', name: 'x', text: 'x' }], 'sn-w': Array.from({ length: 14 }, (_, i) => ({ id: 'n' + i, at: now, by: 'sn-el', name: 'x', text: 't' + i })) };
  migrateState(state);
  assert(!state.studentNotes.nobody && state.studentNotes['sn-w'].length === NOTE_KEEP && state.studentNotes['sn-w'].at(-1).text === 't13', 'V13.277 시작할 때 없는 학생의 메모를 지우고 상한을 지킨다');

  /* ---------- 4. 인계 카드 ---------- */
  const big = tidyState(now), w1 = big.profiles.find(p => p.id === 'tt-w1');
  const words = (await service(big, 'GET', '/bootstrap', {}, (big.tokens.push({ hash: hashToken('sn-w1-t'), user_id: 'tt-w1', expires_at: now + DAY }), 'sn-w1-t'))).books.flatMap(b => b.words.map(w => ({ ...w, title: b.title })));
  const range = words[0].range_code, inRange = words.filter(w => w.range_code === range);
  big.mastery['tt-w1'] = Object.fromEntries(inRange.map((w, i) => [w.id, { mastery: i < 3 ? 20 : 100, correct: 9, wrong: i < 3 ? 5 - i : 0, recent_results: Array.from({ length: 3 }, () => ({ ok: true, at: now })) }]));
  big.mastery['tt-w1']['없는단어'] = { mastery: 10, correct: 0, wrong: 99, recent_results: [] };
  // 옮기기 전 학교(초등)의 실전시험 · 선생님 시험 두 번 응시.
  big.sessions.push({ id: 'sn-old', student_id: 'tt-w1', division: 'elementary', school_id: 'sumus-elementary', school: 'SUMUS 초등', grade: '예비중1', total: 20, correct: 13, score: 65, xp: 5, range_codes: ['2일'], run_mode: 'test', created_at: now - 9 * DAY, ended_at: now - 9 * DAY });
  big.exams.push({ id: 'sn-ex', title: '3과 단어 시험', class_name: '중3', school_id: 'wonil-middle', school: '원일중', division: 'middle', range_codes: [range], active: true, available_at: now - 3 * DAY, due_at: now + DAY, exam_type: 'write_meaning', question_count: 10 });
  big.examAttempts.push({ id: 'sn-at1', exam_id: 'sn-ex', student_id: 'tt-w1', status: 'submitted', score: 50, correct: 5, started_at: now - 2 * DAY, submitted_at: now - 2 * DAY, details: [] }, { id: 'sn-at2', exam_id: 'sn-ex', student_id: 'tt-w1', status: 'submitted', score: 90, correct: 9, started_at: now - 3600000, submitted_at: now - 3500000, details: [] });
  clearResultsCache(); clearOverviewCache();
  const before = JSON.stringify(big), t0 = performance.now();
  const h = await service(big, 'GET', '/teacher/handover/tt-w1', {}, 'tt-all-token'), ms = performance.now() - t0;
  assert(JSON.stringify(big) === before, 'V13.277 인계 카드를 봐도 상태가 바뀌지 않는다(보기 전용)');
  await expectStatus(405, () => service(big, 'POST', '/teacher/handover/tt-w1', {}, 'tt-all-token'), 'V13.277 인계 카드는 GET만');
  await expectStatus(404, () => service(big, 'GET', '/teacher/handover/tt-wpv', {}, 'tt-all-token'), 'V13.277 미리보기 계정은 인계 카드가 없다');
  const me = await service(big, 'GET', '/bootstrap', {}, 'sn-w1-t'), sc = await service(big, 'GET', '/teacher/student-card/tt-w1', {}, 'tt-all-token');
  assert(h.study.streak === me.stats.streak && h.study.week_correct === me.stats.week_correct && h.study.accuracy === me.stats.accuracy && h.study.practice_count === me.stats.practice_count, `V13.277 연속 학습 · 이번 주 · 정답률 · 연습 수 = 학생 첫 화면(${h.study.streak}일 · ${h.study.week_correct}개 · ${h.study.accuracy}%)`);
  assert(h.study.week_correct === sc.week_correct && h.study.wd.join() === sc.wd.join() && h.study.last === sc.last && h.study.week_days === sc.wd.filter(Boolean).length, 'V13.277 이번 주 · 요일 · 마지막 공부 = 상세 창');
  assert(h.progress.mastered === me.word_mastery.mastered && h.progress.total === me.word_mastery.total_ranges && h.progress.conquest === me.word_mastery.conquest && h.progress.conquest === sc.word_mastery.conquest, 'V13.277 진도 합계 = 학생 화면 시험범위 정복');
  const book = h.progress.books.find(b => b.title === words[0].title);
  assert(book?.mastered === 1 && book.conquest === 100 && h.progress.books.reduce((n, b) => n + b.mastered, 0) === me.word_mastery.mastered, 'V13.277 단어장마다 외운 범위 · 정복도');
  assert(h.wrong.total === me.stats.weak && h.wrong.list.map(w => w.wrong).join() === '5,4,3' && h.wrong.list[0].word === inRange[0].word && h.wrong.list[0].meaning, 'V13.277 자주 틀리는 단어: 많이 틀린 순, 없어진 단어는 빼고, 수는 학생 목록의 약한 단어 수와 같다');
  const list = await service(big, 'GET', '/teacher/results', { school: 'wonil-middle' }, 'tt-all-token');
  const score = async id => (await service(big, 'GET', '/teacher/results/' + encodeURIComponent(id), {}, 'tt-all-token')).rows.find(r => r.id === 'tt-w1');
  const examRow = await score('exam~sn-ex'), selfRow = await score(list.items.find(i => i.kind === 'self' && i.class_name === '중3').id);
  const ex = h.tests.find(t => t.kind === 'exam'), self = h.tests.find(t => t.kind === 'self' && t.school === '원일중');
  assert(ex.score === examRow.score && ex.score === 90 && ex.tries === examRow.tries && ex.tries === 2 && self.score === selfRow.score && self.at === selfRow.at, `V13.277 시험 점수 · 본 횟수 = 결과 화면(선생님 시험 ${ex.score}점 ${ex.tries}번 · 실전시험 ${self.score}점)`);
  assert(h.tests.some(t => t.school === 'SUMUS 초등' && t.score === 65 && t.division === 'elementary') && h.tests.every((t, i, a) => !i || a[i - 1].at >= t.at), 'V13.277 옮기기 전 학교에서 본 시험도 학교 이름과 함께 나온다(새것 먼저)');
  assert(h.study.last_week_correct >= 0 && kb(h) < RESPONSE_BUDGET_KB.teacher_handover, `V13.277 인계 카드 응답 ${kb(h).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.teacher_handover}KB`);
  assert(ms < 300, `V13.277 인계 카드 한 명은 그 학생 기록만 훑어 가볍다(${ms.toFixed(0)}ms)`);
  // 예비중1 때 공부한 단어장은 중1이 된 뒤에도 "옮기기 전"으로 남는다.
  const pre = notesState(now), a = pre.profiles.find(p => p.id === 'sn-a');
  const preBook = (await service(pre, 'GET', '/bootstrap', {}, 'sn-a-t')).books[0];
  pre.mastery['sn-a'] = Object.fromEntries(preBook.words.filter(w => w.range_code === preBook.words[0].range_code).map(w => [w.id, { mastery: 100, correct: 5, wrong: 0, recent_results: [{ ok: true, at: now }] }]));
  pre.sessions.push({ id: 'sn-p', student_id: 'sn-a', division: 'elementary', school_id: 'sumus-elementary', school: 'SUMUS 초등', grade: '예비중1', total: 10, correct: 10, xp: 1, range_codes: ['1일'], created_at: now - DAY });
  const h0 = await service(pre, 'GET', '/teacher/handover/sn-a', {}, 'sn-admin-t');
  await service(pre, 'PATCH', '/students/sn-a', { school_id: 'wonil-middle', class_name: '중1' }, 'sn-admin-t');
  const h1 = await service(pre, 'GET', '/teacher/handover/sn-a', {}, 'sn-wm-t');
  assert(a.class_name === '중1' && h0.progress.before === null && h0.progress.books[0].mastered === 1 && h1.progress.before?.school === 'SUMUS 초등' && h1.progress.before.class_name === '예비중1' && h1.progress.before.books[0].mastered === 1, 'V13.277 중1로 올라간 뒤에는 예비중1 단어장 진도를 "옮기기 전"으로 보여 준다');

  /* ---------- 화면 ---------- */
  // 브라우저용 모듈이라 불러오는 동안만 document를 흉내 낸다.
  const hadDocument = 'document' in globalThis;
  if (!hadDocument) globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
  let handover; try { handover = await import('../public/modules/handover.js'); } finally { if (!hadDocument) delete globalThis.document; }
  const { handoverSheet, HANDOVER_MAX } = handover;
  const sheet = handoverSheet({ ...h, notes: [{ id: 'n', at: now, name: '초등 <b>', text: '줄1\n<img src=x>' }] }, { by: '전체 선생님' });
  for (const key of ['학생 인계 카드', '최근 학습량', '연속 학습', '이번 주 맞힌 단어', '단어장 진도', '최근 시험', '자주 틀리는 단어', '선생님 메모', '3과 단어 시험', '원일 하나', '중3']) assert(sheet.includes(key), `V13.277 인계 카드 한 장: ${key}`);
  assert(sheet.includes('줄1<br>&lt;img') && !sheet.includes('<img') && !sheet.includes('초등 <b>'), 'V13.277 메모 글은 글자로만 보인다(태그로 읽히지 않음)');
  const ui = source('../public/modules/teacher-students.js'), app = source('../public/app.js'), ho = source('../public/modules/handover.js'), css = source('../public/v13277.css');
  assert(ui.includes('건강 · 가정 사정 같은 민감한 내용은 적지 마세요.') && ui.includes('학생에게는 안 보여요') && ui.includes('인계 카드 보기 · 인쇄') && ui.includes(`NOTE_KEEP = ${NOTE_KEEP}, NOTE_MAX = ${NOTE_MAX};`), 'V13.277 상세 창: 메모 칸 · 민감한 내용 안내 · 인계 카드 버튼 · 서버와 같은 상한');
  assert(ui.includes('data-st-handover="__sel"') && HANDOVER_MAX === BULK_MAX && /for \(const \[i, id\] of list\.entries\(\)\) \{[\s\S]*?await api\('\/teacher\/handover\/'/.test(ho) && !/Promise\.all|setInterval/.test(ho), `V13.277 여러 명 인계 카드는 ${HANDOVER_MAX}명까지 한 명씩 차례로 받는다(한꺼번에 부르지 않음)`);
  assert(/@page\{size:A4 portrait;margin:0\}/.test(css) && css.includes('.ho-sheet{--ho:1;flex:none;width:210mm;height:297mm') && css.includes('.ho.no-notes .ho-notes,.ho.no-notes .ho-with{display:none}') && ho.includes('data-ho-notes') && ho.includes('window.print()'), 'V13.277 A4 한 장 인쇄 · 메모 빼고 인쇄');
  assert(app.includes('keepMemoDraft') && ho.includes('aria-label="닫기"') && source('./build-assets.mjs').includes('"v13277.css"') && source('../public/sw.js').includes('"/modules/handover.js"') && !/font-family\s*:\s*(?!var\(--font\))/.test(css), 'V13.277 쓰던 메모는 묻고 버린다 · 뒤로가기로 닫힌다 · 묶음에 들어 있다');
  console.log(`[student-notes] 학생 요청 ${open.length}가지에 메모 없음 · 메모 10개 ${kb(full).toFixed(1)}KB · 인계 카드 ${kb(h).toFixed(1)}KB ${ms.toFixed(0)}ms`);
}
