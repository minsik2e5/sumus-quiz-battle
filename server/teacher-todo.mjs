// V13.259 선생님 화면 2.0 ② 오늘 할 일(GET /api/teacher/todo).
// 선생님이 맡은 모든 학교의 할 일 네 가지를 한 번에 보낸다. 화면이 맡은 학교 칩(전체 · 학교 하나)과 반 칩으로 거른다.
//   disputes: 검토 대기 뜻 이의신청(같은 단어 · 같은 답은 한 묶음).
//   signups:  최근 7일 가입 코드로 들어온 학생 중 이 선생님이 그 학교에서 아직 "반 확인"을 안 한 학생.
//   tests:    어제 · 오늘 끝난 실전시험(학생이 끝낸 실전시험 + 마감이 지난 선생님 시험) 중 아직 "결과 보기"를 안 한 것.
//   idle:     n일(기본 5일, 관리자가 3 · 5 · 7일로 바꿈) 넘게 안 들어온 활성 학생. 오늘 "응원 코인"이나 "이름 보기"로 처리하면 그 학교는 내일까지 숨긴다.
//   moves:    V13.275 (관리자만) 책임 선생님이 보낸 예비중1 → 중1 옮기기 요청 중 기다리는 것. 승인하거나 돌려보내면 사라진다(server/move-requests.mjs).
// "처리함" 표시는 선생님마다 학교마다 따로(profile.todo_marks = { [학교 id]: { s: 가입 확인 때, t: 결과 본 때, i: 쉼 처리한 날 } }).
//   학교 수만큼만 있어서 끝없이 쌓이지 않는다(맡지 않은 학교 칸은 쓸 때 지운다).
// 보기 전용 GET이고 아무것도 쓰지 않는다. 학생 마지막 활동은 전체 보기 요약(teacher-overview.mjs, 1분 캐시)의 값을 그대로 쓰고,
// 시험은 어제부터의 기록만 본다. 선생님마다 1분 캐시(50개 상한, 상태에 저장하지 않음). 처리 POST는 그 선생님 캐시만 지운다.
const DAY = 86400000;
export const TODO_CACHE_MS = 60000, TODO_CACHE_MAX = 50;
export const IDLE_DAY_CHOICES = [3, 5, 7];
export const IDLE_DAYS_DEFAULT = 5;
export const TODO_LIST_MAX = { disputes: 30, signups: 60, tests: 40, idle: 300 };
export const CHEER_AMOUNTS = [10, 30, 50, 100];
export const CHEER_MAX = 300;
const cache = new Map();
export const clearTodoCache = (teacherId = null) => {
  if (!teacherId) return cache.clear();
  for (const key of [...cache.keys()]) if (key.startsWith(teacherId + '|')) cache.delete(key);
};
export const idleDays = state => {
  const n = Number(state.teacherSettings?.idle_days);
  return IDLE_DAY_CHOICES.includes(n) ? n : IDLE_DAYS_DEFAULT;
};
const marksOf = (p, schoolId) => p.todo_marks?.[schoolId] || {};

// deps: { schools, sameSchool, dayKey, overview: () => 전체 보기 요약(students: id · school_id · last · active …) }
export function teacherTodo(state, teacher, deps, now = Date.now()) {
  const today = deps.dayKey(now);
  const key = `${teacher.id}|${deps.schools.map(s => s.id).join(',')}|${today}|${idleDays(state)}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < TODO_CACHE_MS) return hit.value;
  const value = computeTodo(state, teacher, deps, now, today);
  cache.set(key, { at: now, value });
  if (cache.size > TODO_CACHE_MAX) cache.delete(cache.keys().next().value);
  return value;
}

function computeTodo(state, teacher, { schools, sameSchool, dayKey, overview, moves }, now, today) {
  const ov = overview();
  const schoolById = new Map(schools.map(s => [s.id, s]));
  const rows = new Map(ov.students.map(r => [r.id, r]));
  const profile = new Map();
  for (const x of state.profiles) if (rows.has(x.id)) profile.set(x.id, x);
  const who = id => { const r = rows.get(id); return r ? { student_id: id, name: r.name, class_name: r.class_name, avatar_key: r.avatar_key } : null; };
  const counts = Object.fromEntries(schools.map(s => [s.id, { disputes: 0, signups: 0, tests: 0, idle: 0 }]));

  // 1. 뜻 이의신청: 같은 학교 · 단어 · 답은 한 묶음(인정 · 거절이 묶음째 처리된다).
  const groups = new Map();
  for (const d of state.meaningDisputes || []) {
    if (d.status !== 'pending') continue;
    const school = schoolById.get(d.school_id);
    if (!school || school.division !== d.division) continue;
    const g = `${d.school_id}|${d.word_id}|${d.answer_normalized}`;
    const prior = groups.get(g);
    if (prior) { prior.count++; continue; }
    groups.set(g, { id: d.id, school_id: d.school_id, word: d.word, answer: d.answer, meaning: d.meaning, created_at: d.created_at, count: 1, ...(who(d.student_id) || { name: '학생', class_name: '' }) });
  }
  const disputes = [...groups.values()].sort((a, b) => a.created_at - b.created_at);
  for (const g of disputes) counts[g.school_id].disputes++;

  // 2. 새로 가입한 학생(가입 코드, 최근 7일) 중 이 선생님이 반 확인을 안 한 학생.
  const signups = [];
  for (const r of ov.students) {
    const x = profile.get(r.id);
    if (!x?.self_signup || !r.active) continue;
    const at = Number(x.created_at || 0);
    if (at < now - 7 * DAY || at <= Number(marksOf(teacher, r.school_id).s || 0)) continue;
    signups.push({ ...who(r.id), school_id: r.school_id, created_at: at });
  }
  signups.sort((a, b) => b.created_at - a.created_at);
  for (const s of signups) counts[s.school_id].signups++;

  // 3. 끝난 시험(어제 0시부터, 결과 보기 전): 학생이 끝낸 실전시험 + 마감이 지난 선생님 시험.
  const from = new Date(`${deps_yesterday(dayKey, now)}T00:00:00+09:00`).getTime();
  const tests = [];
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const s = state.sessions[i];
    const t = Number(s.ended_at || s.created_at || 0);
    if (s.run_mode !== 'test' || t < from) continue;
    const r = rows.get(s.student_id);
    if (!r || !sameSchool(s, schoolById.get(r.school_id))) continue;
    if (t <= Number(marksOf(teacher, r.school_id).t || 0)) continue;
    tests.push({ kind: 'self', id: s.id, school_id: r.school_id, ended_at: t, score: s.score ?? (s.total ? Math.round(s.correct / s.total * 100) : 0), range_codes: (s.range_codes || []).slice(0, 6), division: s.division, school: schoolById.get(r.school_id).name, ...who(r.id) });
  }
  for (const e of state.exams || []) {
    const due = Number(e.due_at || 0);
    if (!e.active || due < from || due > now) continue;
    const school = schools.find(s => s.division === e.division && sameSchool(e, s));
    if (!school || due <= Number(marksOf(teacher, school.id).t || 0)) continue;
    const done = (state.examAttempts || []).filter(a => a.exam_id === e.id && a.status === 'submitted');
    const avg = done.length ? Math.round(done.reduce((n, a) => n + Number(a.score || 0), 0) / done.length) : 0;
    tests.push({ kind: 'exam', id: e.id, school_id: school.id, ended_at: due, title: e.title, class_name: e.class_name === '__ALL__' ? '' : e.class_name, submitted: done.length, avg });
  }
  tests.sort((a, b) => b.ended_at - a.ended_at);
  for (const t of tests) counts[t.school_id].tests++;

  // 4. n일 넘게 안 들어온 활성 학생(마지막 활동 · 가입 중 늦은 때 기준). 오늘 처리한 학교는 숨긴다.
  const days = idleDays(state), idle = [];
  for (const r of ov.students) {
    if (!r.active || marksOf(teacher, r.school_id).i === today) continue;
    const last = Math.max(Number(r.last || 0), Number(profile.get(r.id)?.created_at || 0));
    if (now - last < days * DAY) continue;
    idle.push({ ...who(r.id), school_id: r.school_id, last: Number(r.last || 0) });
  }
  idle.sort((a, b) => a.last - b.last || a.name.localeCompare(b.name, 'ko'));
  for (const s of idle) counts[s.school_id].idle++;

  return {
    idle_days: days, counts, at: now,
    moves: moves ? moves(now) : [], // 상한은 요청 목록(MOVE_REQUESTS_MAX)
    disputes: disputes.slice(0, TODO_LIST_MAX.disputes),
    signups: signups.slice(0, TODO_LIST_MAX.signups),
    tests: tests.slice(0, TODO_LIST_MAX.tests),
    idle: idle.slice(0, TODO_LIST_MAX.idle)
  };
}
const deps_yesterday = (dayKey, now) => dayKey(now - DAY);

// 처리 표시(POST /api/teacher/todo/done): { kind: 'signups' | 'tests' | 'idle', school_ids }. 맡은 학교만, 그 선생님 프로필에만 쓴다.
export function markTodo(teacher, schools, body, dayKey, now = Date.now()) {
  const kind = body?.kind;
  if (!['signups', 'tests', 'idle'].includes(kind)) fail('처리할 일을 골라 주세요.');
  const mine = new Set(schools.map(s => s.id));
  const ids = [...new Set((Array.isArray(body.school_ids) ? body.school_ids : []).map(String))].filter(id => mine.has(id));
  if (!ids.length) fail('맡은 학교를 골라 주세요.', 403);
  const marks = {};
  for (const [id, m] of Object.entries(teacher.todo_marks || {})) if (mine.has(id)) marks[id] = m; // 맡지 않은 학교 칸은 정리
  for (const id of ids) marks[id] = { ...(marks[id] || {}), ...(kind === 'signups' ? { s: now } : kind === 'tests' ? { t: now } : { i: dayKey(now) }) };
  teacher.todo_marks = marks;
  clearTodoCache(teacher.id);
  return { kind, school_ids: ids };
}
// 관리자 설정(POST /api/teacher/settings): 안 들어온 학생 기준 3 · 5 · 7일. state.teacherSettings는 작은 칸 하나(server/perf-budget.mjs).
export function setTeacherSettings(state, body) {
  const n = Number(body?.idle_days);
  if (!IDLE_DAY_CHOICES.includes(n)) fail(`안 들어온 학생 기준은 ${IDLE_DAY_CHOICES.join(' · ')}일 중에서 골라 주세요.`);
  state.teacherSettings = { ...(state.teacherSettings || {}), idle_days: n };
  clearTodoCache();
  return { teacher_settings: { idle_days: n } };
}
function fail(message, status = 400) { throw Object.assign(new Error(message), { status }); }
