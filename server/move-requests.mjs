// V13.275 예비중1 → 중1 옮기기 요청 · 승인(초등 책임 → 관리자).
//
//   GET  /api/teacher/move-requests          맡은 초등 학교의 요청(기다리는 것 · 돌려보낸 것)과 고를 수 있는 중학교. 보기 전용.
//   POST /api/teacher/move-requests          { student_ids: [...], to_school_id }  책임 · 관리자. 맡은 초등 학교의 예비중1만.
//   POST /api/teacher/move-requests/decide   { ids: [...], action: 'approve' | 'return', note? }  관리자만.
//
// 요청은 학생을 옮기지 않는다. 승인할 때 관리자가 지금까지 쓰던 옮기기(여러 명 처리 'move'와 같은 함수)로 옮긴다.
// 관리자의 "오늘 할 일"(server/teacher-todo.mjs)에 카드로 뜬다.
//
// 크기: state.moveRequests는 학생마다 많아야 한 줄, 모두 MOVE_REQUESTS_MAX줄(server/perf-budget.mjs moveRequests).
//   - 승인하면 그 줄을 지운다(누가 했는지는 teacherLog에 남는다).
//   - 돌려보낸 줄은 RETURNED_DAYS일 뒤, 또는 자리가 모자라면 오래된 것부터 지운다.
//   - 학생이 지워지거나 다른 길로 옮겨져 더는 예비중1이 아니면 그 줄도 지운다. 기다리는 요청은 자동으로 지우지 않는다(꽉 차면 새 요청을 막는다).
import { randomUUID } from 'node:crypto';
import { PREM1_CLASS, crossDivisionMove, schoolClasses } from '../public/modules/school-classes.js';

const DAY = 86400000;
export const MOVE_REQUESTS_MAX = 120, RETURNED_DAYS = 14, RETURN_NOTE_MAX = 60;
export const MOVE_TO_CLASS = '중1';
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const str = (value, max) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const list = state => Array.isArray(state.moveRequests) ? state.moveRequests : [];

// 요청할 수 있는 중학교(중1 반이 있는 켜진 중등 학교). 이름만 쓴다(학생 수 · 학생은 보내지 않는다).
export const moveTargets = state => state.schools.filter(s => s.active !== false && s.division === 'middle' && schoolClasses(s).includes(MOVE_TO_CLASS));
// 아직 살아 있는 줄 → 그 학생(그 학교의 예비중1일 때만).
function liveStudents(state) {
  const rows = list(state), want = new Map(rows.map(r => [r.student_id, r])), out = new Map();
  if (!want.size) return out;
  for (const x of state.profiles) {
    const r = want.get(x.id);
    if (r && x.role === 'student' && x.division === 'elementary' && x.class_name === PREM1_CLASS && x.school_id === r.from_school_id) out.set(x.id, x);
  }
  return out;
}
const row = (r, x, schoolName) => ({
  id: r.id, student_id: x.id, name: x.display_name, class_name: x.class_name, avatar_key: x.avatar_key, school_id: r.from_school_id,
  to_school_id: r.to_school_id, to_school: schoolName(r.to_school_id), to_class: MOVE_TO_CLASS, status: r.status, at: r.at, by: r.by, by_name: r.by_name,
  ...(r.status === 'returned' ? { done_at: r.done_at, done_by: r.done_by, note: r.note || '' } : {})
});
// 보기용 줄(맡은 학교 것만, 오래된 것부터). 아무것도 쓰지 않는다.
export function moveRequestRows(state, schools, now = Date.now()) {
  if (!list(state).length) return [];
  const mine = new Set(schools.map(s => s.id)), live = liveStudents(state);
  const schoolName = id => state.schools.find(s => s.id === id)?.name || '';
  return list(state).filter(r => mine.has(r.from_school_id) && live.has(r.student_id) && (r.status === 'waiting' || now - Number(r.done_at || 0) < RETURNED_DAYS * DAY))
    .map(r => row(r, live.get(r.student_id), schoolName)).sort((a, b) => a.at - b.at);
}
export function moveRequestsView(state, schools, now = Date.now()) {
  const rows = moveRequestRows(state, schools, now);
  return { schools: moveTargets(state).map(s => ({ id: s.id, name: s.name })), waiting: rows.filter(r => r.status === 'waiting'), returned: rows.filter(r => r.status === 'returned').reverse(), max: MOVE_REQUESTS_MAX };
}

// 끝난 줄 정리(쓸 때마다 · 시작할 때). 바뀌었으면 true. 시작할 때는 묶음이 없으면 빈 목록을 만든다.
export function tidyMoveRequests(state, now = Date.now()) {
  if (!Array.isArray(state.moveRequests)) { state.moveRequests = []; return true; }
  if (!state.moveRequests.length) return false;
  const live = liveStudents(state);
  let next = state.moveRequests.filter(r => live.has(r.student_id) && (r.status === 'waiting' || now - Number(r.done_at || 0) < RETURNED_DAYS * DAY));
  if (next.length > MOVE_REQUESTS_MAX) {
    const extra = new Set(next.filter(r => r.status !== 'waiting').sort((a, b) => a.done_at - b.done_at).slice(0, next.length - MOVE_REQUESTS_MAX));
    next = next.filter(r => !extra.has(r));
  }
  if (next.length === state.moveRequests.length) return false;
  state.moveRequests = next;
  return true;
}

// 요청하기. targets: pickTargets로 고른(맡은 학교 학생인지 이미 확인한) 학생. 한 명이라도 안 되면 아무도 요청하지 않는다.
export function addMoveRequests(state, teacher, targets, toSchoolId, now = Date.now()) {
  const to = moveTargets(state).find(s => s.id === str(toSchoolId, 80));
  if (!to) fail('옮길 중학교를 골라 주세요.');
  for (const x of targets) if (!crossDivisionMove(x.division, x.class_name, to.division, MOVE_TO_CLASS)) fail('예비중1 학생만 중1로 옮겨 달라고 요청할 수 있어요.');
  tidyMoveRequests(state, now);
  const ids = new Set(targets.map(x => x.id));
  const rest = state.moveRequests.filter(r => !ids.has(r.student_id)); // 이미 요청한 학생은 새 요청으로 바꾼다(학생마다 한 줄)
  if (rest.filter(r => r.status === 'waiting').length + targets.length > MOVE_REQUESTS_MAX) fail(`기다리는 요청이 많아요(${MOVE_REQUESTS_MAX}명까지). 관리자가 처리한 뒤 다시 요청해 주세요.`, 409);
  state.moveRequests = [...rest, ...targets.map(x => ({ id: randomUUID(), student_id: x.id, from_school_id: x.school_id, to_school_id: to.id, at: now, by: teacher.id, by_name: str(teacher.display_name, 30) || '선생님', status: 'waiting' }))];
  tidyMoveRequests(state, now);
  return to;
}

// 처리할 요청 고르기(관리자): 기다리는 줄만. 그사이 다른 관리자가 처리했거나 학생이 옮겨진 줄은 빠진다. 하나도 없으면 409.
export function pickMoveRequests(state, ids, now = Date.now()) {
  const want = new Set((Array.isArray(ids) ? ids : []).slice(0, MOVE_REQUESTS_MAX).map(v => str(String(v ?? ''), 80)).filter(Boolean));
  if (!want.size) fail('처리할 요청을 골라 주세요.');
  tidyMoveRequests(state, now);
  const live = liveStudents(state);
  const picked = state.moveRequests.filter(r => want.has(r.id) && r.status === 'waiting').map(request => ({ request, student: live.get(request.student_id) }));
  if (!picked.length) fail('이미 처리한 요청이에요. 화면을 새로 열어 주세요.', 409);
  return picked;
}
export function closeMoveRequests(state, picked, { action, teacher, note, now = Date.now() }) {
  const ids = new Set(picked.map(p => p.request.id));
  if (action === 'approve') { state.moveRequests = state.moveRequests.filter(r => !ids.has(r.id)); return; }
  const text = str(note, RETURN_NOTE_MAX);
  for (const r of state.moveRequests) if (ids.has(r.id)) Object.assign(r, { status: 'returned', done_at: now, done_by: str(teacher.display_name, 30) || '관리자', ...(text ? { note: text } : {}) });
}
