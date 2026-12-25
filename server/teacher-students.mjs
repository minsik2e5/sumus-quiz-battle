// V13.260 선생님 화면 2.0 ③ 학생 표 + 상세 창 + 여러 명 처리.
//
//   GET  /api/teacher/student-card/:id   상세 창 한 명(최근 기록 숫자 3개 · 요일 막대 · 최근 3건 · 활동 · 시험범위 정복). 보기 전용.
//   POST /api/teacher/students/bulk      여러 명 처리 한 번에: { action: 'coin' | 'move' | 'notice', student_ids: [...] (BULK_MAX명까지) }.
//                                         상세 창의 "코인 주기"도 한 명짜리로 이 요청을 쓴다.
//
// 학생 표(이름 · 학교 · 반 · 마지막 공부 · 이번 주 7칸 · 맞힌 단어 · 정답률 · 코인)는 새 요청이 아니라 전체 보기 요약
// (GET /api/teacher/overview, 선생님마다 1분 캐시)의 학생 칸을 그대로 쓴다. 쓰기 요청 안에서 표 숫자를 다시 계산하지 않는다.
//
// 권한(server/teacher-roles.mjs 표에도 있다):
//   - 선생님 권한 계정은 맡은 학교 학생만 보고 처리한다. 여러 명 처리에 맡지 않은 학교 학생이 하나라도 섞이면 아무것도 바꾸지 않고 막는다(403).
//   - 맡지 않은 학교로 옮기기는 관리자만(선생님 권한은 맡은 학교만 가지므로 같은 검사로 막힌다). 부(중등 · 고등)를 넘어 옮기지는 않는다.
import { randomUUID } from 'node:crypto';

export const BULK_MAX = 60;                       // 여러 명 처리 한 번에 최대 인원(한 반 크기 넉넉히)
export const BULK_ACTIONS = ['coin', 'move', 'notice'];
export const BULK_COIN_AMOUNTS = [10, 30, 50, 100]; // 상세 창 · 띠 코인 주기(오늘 할 일 응원 코인과 같은 칸)
export const BULK_NOTE_MAX = 60;
export const STUDENT_NOTICE_MAX = 200;            // 학생 프로필 공지 칸 한 줄(최근 1개만)
export const CARD_RECENT = 3, CARD_LIST = 5, CARD_ACTIVITY = 30;
export const OUT_OF_SCOPE_MESSAGE = '맡은 학교 학생만 고를 수 있어요. 고른 학생을 확인해 주세요.';
export const OTHER_SCHOOL_MESSAGE = '맡지 않은 학교로는 관리자만 옮길 수 있어요.';

const DAY = 86400000;
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const str = (value, max = 200) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

// 고른 id들 → 학생. 하나라도 없거나 맡은 학교 밖이면 전체를 막는다(일부만 처리하지 않는다).
// deps: { schools: 선생님이 맡은 학교, schoolOf(student) }
export function pickTargets(state, ids, deps) {
  const list = [...new Set((Array.isArray(ids) ? ids : []).map(value => str(String(value ?? ''), 80)).filter(Boolean))];
  if (!list.length) fail('학생을 한 명 이상 골라 주세요.');
  if (list.length > BULK_MAX) fail(`한 번에 ${BULK_MAX}명까지 처리할 수 있어요.`);
  const want = new Set(list), mine = new Set(deps.schools.map(s => s.id));
  const found = state.profiles.filter(x => want.has(x.id) && x.role === 'student' && !x.preview_owner_id);
  if (found.length !== list.length) fail(OUT_OF_SCOPE_MESSAGE, 403);
  for (const x of found) {
    const school = deps.schoolOf(x);
    if (!school || !mine.has(school.id) || school.division !== x.division) fail(OUT_OF_SCOPE_MESSAGE, 403);
  }
  return found;
}

export const namesLabel = targets => targets.length === 1 ? targets[0].display_name : `${targets[0].display_name} 외 ${targets.length - 1}명`;

// 학생 프로필 공지(여러 명 처리 "공지"): 학교 공지(push.notices)와 달리 고른 학생에게만. 학생마다 최근 1개만 둔다(끝없이 쌓이지 않음).
export function setStudentNotice(student, { text, from, now, id = randomUUID() }) {
  student.notice = { id, text, at: now, from_name: from };
}
// 학생 홈의 공지 한 줄: 학교 · 반 공지와 내 공지 중 더 최근 것.
export function pickNotice(schoolNotice, student, now, showDays) {
  const own = student?.notice && now - Number(student.notice.at || 0) < showDays * DAY ? student.notice : null;
  if (!own) return schoolNotice;
  const mine = { id: own.id, text: own.text, at: own.at, from_name: own.from_name, class_name: '' };
  return !schoolNotice || Number(own.at) >= Number(schoolNotice.at || 0) ? mine : schoolNotice;
}

// 상세 창 한 명. deps: { school, weekStart, dayKey, coins(student), activity(student), wordMastery(student), sessionRow(s), examTitle(id) }
// 그 학생의 연습 기록 · 시험 응시만 한 번 훑는다(다른 학생 것은 보지 않음).
export function studentCard(state, student, deps, now = Date.now()) {
  const school = deps.school, week = deps.weekStart(now), today = deps.dayKey(now);
  const own = [], stat = [];
  for (const s of state.sessions) {
    if (s.student_id !== student.id) continue;
    const mine = s.division === school.division && deps.sameSchool(s, school);
    if (mine) own.push(s);
    // V13.263 숫자(이번 주 · 정답률 · 연습 수 · 마지막 학습)와 최근 3건은 옮기기 전 학교 · 부의 기록까지(학생 표와 같게). 연습 기록 목록은 지금 학교 것만.
    if (mine || s.school_id) stat.push(s);
  }
  own.sort((a, b) => b.created_at - a.created_at);
  stat.sort((a, b) => b.created_at - a.created_at);
  const wd = [0, 0, 0, 0, 0, 0, 0];
  let weekCorrect = 0, todayTotal = 0;
  for (const s of stat) {
    const t = Number(s.created_at || 0);
    if (deps.dayKey(t) === today) todayTotal += Number(s.total || 0);
    if (t >= week.start && t < week.end) { weekCorrect += Number(s.correct || 0); wd[Math.min(6, Math.floor((t - week.start) / DAY))] += Number(s.correct || 0); }
  }
  const recent20 = stat.slice(0, 20), total = recent20.reduce((n, s) => n + Number(s.total || 0), 0), correct = recent20.reduce((n, s) => n + Number(s.correct || 0), 0);
  const exams = new Map(state.exams.map(e => [e.id, e]));
  const attempts = (state.examAttempts || []).filter(a => a.student_id === student.id && a.status === 'submitted' && exams.has(a.exam_id) && deps.sameSchool(exams.get(a.exam_id), school))
    .sort((a, b) => Number(b.submitted_at || 0) - Number(a.submitted_at || 0));
  const grammar = Object.values(state.grammarProgress?.[student.id] || {}).filter(item => !item?.school_id || item.school_id === school.id);
  const activity = deps.activity(student).slice(0, CARD_ACTIVITY);
  const last = Math.max(Number(stat[0]?.created_at || 0), Number(attempts[0]?.submitted_at || 0), Number(activity[0]?.at || 0), Number(deps.lastActiveAt(student) || 0),
    ...grammar.map(item => Number(item.updated_at || 0)));
  // 최근 3건: 활동 기록(연습 · 시험 · 야차전 · 놀이터, 모드마다 한 줄)이 있으면 그것, 없으면 연습 · 시험 기록.
  const recent = activity.length ? activity.slice(0, CARD_RECENT).map(x => ({ at: x.at, k: x.k, t: x.t }))
    : [...stat.slice(0, CARD_RECENT).map(s => ({ at: s.created_at, k: s.run_mode === 'test' ? 'test' : 'practice', t: `${s.run_mode === 'test' ? '실전시험' : '단어 연습'} · ${Number(s.total || 0)}문제`, r: `${Number(s.correct || 0)}/${Number(s.total || 0)}` })),
      ...attempts.slice(0, CARD_RECENT).map(a => ({ at: a.submitted_at, k: 'exam', t: str(exams.get(a.exam_id)?.title, 40) || '선생님 시험', r: `${a.score ?? '-'}점` }))]
      .sort((a, b) => b.at - a.at).slice(0, CARD_RECENT);
  return {
    student: {
      id: student.id, name: student.display_name, username: student.username, school_id: school.id, school: school.name, division: school.division,
      class_name: student.class_name || '', active: !!student.active, avatar_key: student.avatar_key || null, created_at: Number(student.created_at || 0),
      ...(student.self_signup && Number(student.created_at || 0) >= now - 7 * DAY ? { new: true } : {})
    },
    week_start: week.start, wd, week_correct: weekCorrect, accuracy: total ? Math.round(correct / total * 100) : 0, coins: deps.coins(student),
    today_total: todayTotal, practice_count: stat.length, attempts: attempts.length, last,
    recent, activity,
    practices: own.slice(0, CARD_LIST).map(deps.sessionRow),
    exams: attempts.slice(0, CARD_LIST).map(a => ({ id: a.id, title: str(exams.get(a.exam_id)?.title, 60) || '선생님 시험', score: a.score ?? null, submitted_at: a.submitted_at || 0, auto: !!a.auto_submitted })),
    word_mastery: deps.wordMastery(student),
    grammar: { mastered: grammar.filter(item => item.mastered).length, items: grammar.length, recent_at: Math.max(0, ...grammar.map(item => Number(item.updated_at || 0))) },
    at: now
  };
}
