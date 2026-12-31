// V13.277 학생 메모(선생님끼리만) — 선생님이 바뀌거나 예비중1이 중1로 올라갈 때 학생 정보를 넘기려는 것.
//
//   POST   /api/teacher/student-notes/:학생id             메모 쓰기 { text }
//   PATCH  /api/teacher/student-notes/:학생id/:메모id     고치기 { text }
//   DELETE /api/teacher/student-notes/:학생id/:메모id     지우기
//   보기는 학생 상세 창(GET /teacher/student-card/:id)과 인계 카드(GET /teacher/handover/:id)에만 실린다. 학생 표에는 "메모 있음" 표시만.
//
// 저장: state.studentNotes = { 학생 id: [{ id, at, by, name, text, eat?, ename? }] } (오래된 것 → 새것).
//   학생 프로필 안에 두지 않는다: 프로필은 학생 화면 · 랭킹 · 친구 보기로 나가는 길이 많다. 따로 둔 묶음이라 두 GET 말고는 나갈 길이 없다
//   (server/student-notes-check.mjs가 학생이 받는 모든 응답과, 이 묶음을 읽는 코드 자리를 확인한다).
//   학생 id로 묶여 있어 학교를 옮기면 메모도 함께 가고, 볼 수 있는 선생님은 지금 학교로 정해진다. 학생 계정을 지우면 같이 지운다.
//   한 학생에 최근 NOTE_KEEP개(넘으면 가장 오래된 것부터 빠진다), 하나에 NOTE_MAX자. 예산은 server/perf-budget.mjs.
import { randomUUID } from 'node:crypto';

export const NOTE_KEEP = 10, NOTE_MAX = 200;
const SAME_MS = 60000;      // 응답이 끊겨 같은 글을 다시 보냈을 때 두 줄이 되지 않게
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const listOf = (state, id) => Array.isArray(state.studentNotes?.[id]) ? state.studentNotes[id] : [];
const nameOf = teacher => String(teacher.display_name || teacher.username || '선생님').replace(/\s+/g, ' ').trim().slice(0, 30);

export function cleanNote(value) {
  const text = typeof value === 'string' ? value.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim() : '';
  if (!text) fail('메모 내용을 적어 주세요.');
  if (text.length > NOTE_MAX) fail(`메모는 ${NOTE_MAX}자까지 적을 수 있어요.`);
  return text;
}

export const hasNotes = (state, id) => listOf(state, id).length > 0;
// 화면에 보낼 모양(새것 먼저).
export const notesView = (state, id) => listOf(state, id).map(n => ({ id: n.id, at: n.at, name: n.name, text: n.text, ...(n.eat ? { edited_at: n.eat, edited_by: n.ename } : {}) })).reverse();
const reply = (state, student) => ({ student_id: student.id, display_name: student.display_name, notes: notesView(state, student.id) });

export function addNote(state, teacher, student, body, now = Date.now()) {
  const text = cleanNote(body?.text), list = listOf(state, student.id), last = list.at(-1);
  if (last && last.by === teacher.id && last.text === text && now - last.at < SAME_MS) return reply(state, student);
  state.studentNotes ??= {};
  state.studentNotes[student.id] = [...list, { id: randomUUID().slice(0, 8), at: now, by: teacher.id, name: nameOf(teacher), text }].slice(-NOTE_KEEP);
  return reply(state, student);
}
// 고치기 · 지우기는 그 학생을 맡은 선생님이면 누구나(새로 온 선생님이 지난 메모를 정리할 수 있게). 누가 고쳤는지 남긴다.
export function editNote(state, teacher, student, noteId, body, now = Date.now()) {
  const note = listOf(state, student.id).find(n => n.id === noteId);
  if (!note) fail('메모를 찾을 수 없어요. 다른 선생님이 지웠을 수 있어요.', 404);
  const text = cleanNote(body?.text);
  if (text !== note.text) Object.assign(note, { text, eat: now, ename: nameOf(teacher) });
  return reply(state, student);
}
export function removeNote(state, student, noteId) {
  const list = listOf(state, student.id), rest = list.filter(n => n.id !== noteId);
  if (rest.length === list.length) fail('메모를 찾을 수 없어요. 이미 지워졌을 수 있어요.', 404);
  if (rest.length) state.studentNotes[student.id] = rest; else dropNotes(state, student.id);
  return reply(state, student);
}
// 학생 계정을 지울 때.
export function dropNotes(state, studentId) { if (state.studentNotes) delete state.studentNotes[studentId]; }

// 시작할 때(migrateState): 없는 학생의 메모를 지우고 상한을 지킨다. 묶음이 없으면 만들지 않는다.
export function tidyStudentNotes(state) {
  const all = state.studentNotes;
  if (all === undefined) return false;
  if (!all || typeof all !== 'object' || Array.isArray(all)) { delete state.studentNotes; return true; }
  const students = new Set(state.profiles.filter(p => p.role === 'student').map(p => p.id));
  let changed = false;
  for (const [id, list] of Object.entries(all)) {
    if (!students.has(id) || !Array.isArray(list) || !list.length) { delete all[id]; changed = true; }
    else if (list.length > NOTE_KEEP) { all[id] = list.slice(-NOTE_KEEP); changed = true; }
  }
  return changed;
}
