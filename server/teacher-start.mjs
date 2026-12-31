// V13.276 첫 로그인 안내(선생님 "오늘" 화면 위 5단계: 반 확인 → 가입 코드 → 단어장 → 첫 시험 → 결과 보기).
//
// 저장은 그 선생님 프로필의 짧은 칸 하나뿐이다: start_guide: { done: ['class', …], fold?: true, end?: 끝낸 때 }(0.1KB 아래, 새 데이터 묶음 없음).
// - 관리자가 만든 계정이 **처음 로그인할 때** 생긴다(beginStart). 이미 쓰고 있는 선생님 · 원래 관리자는 이 칸이 없어서 안내가 뜨지 않는다.
// - 시험 만들기 · 단어 파일 등록 · 가입 코드 바꾸기는 그 요청이 성공할 때 같은 저장으로 체크한다(noteStart, 새 요청 없음).
// - 보기만 하면 되는 단계(반 · 가입 코드 · 단어장 확인 · 결과)는 화면이 실제로 연 뒤 한 번 알려 준다(POST /teacher/first-steps, 단계마다 평생 한 번).
// - 끝내면 다시 나오지 않는다. 내 계정 → "처음 안내 다시 보기"로만 다시 켠다.
export const START_STEPS = ['class', 'code', 'book', 'exam', 'result'];
// 화면이 "봤다"고 알려 줄 수 있는 단계. 시험은 실제로 만들어야만 체크된다.
export const SEEN_STEPS = START_STEPS.filter(step => step !== 'exam');
const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };

export const startActive = p => !!p?.start_guide && !p.start_guide.end;
const tick = (p, step) => {
  if (!startActive(p)) return;
  const done = Array.isArray(p.start_guide.done) ? p.start_guide.done : [];
  if (!done.includes(step)) p.start_guide = { ...p.start_guide, done: START_STEPS.filter(s => s === step || done.includes(s)) };
};
// 로그인할 때(last_login_at을 적기 전에) 부른다.
export function beginStart(p) {
  if (p.role !== 'teacher' || !p.created_by || !p.must_change_password || p.last_login_at || p.start_guide) return;
  p.start_guide = { done: [] };
}
// 성공한 선생님 쓰기 요청마다: 안내에 있는 일이면 체크.
export function noteStart(p, method, path) {
  if (method !== 'POST' || !startActive(p)) return;
  if (path === '/exams' || /^\/exams\/[^/]+\/clone$/.test(path)) tick(p, 'exam');
  else if (path === '/vocab-import/commit') tick(p, 'book');
  else if (path === '/teacher/signup-codes') tick(p, 'code');
}
// POST /teacher/first-steps: { seen: 단계 } · { fold: true/false } · { end: true } · { again: true }. 내 프로필만 바꾼다.
export function startAction(state, p, body, now = Date.now()) {
  if (body?.again === true) {
    const done = new Set(p.start_guide?.done || []);
    if (state.exams.some(e => e.teacher_id === p.id)) done.add('exam');
    p.start_guide = { done: START_STEPS.filter(s => done.has(s)) };
  } else if (body?.end === true) {
    if (startActive(p)) p.start_guide = { done: p.start_guide.done || [], end: now };
  } else if (typeof body?.fold === 'boolean') {
    if (startActive(p)) { const { fold, ...rest } = p.start_guide; p.start_guide = body.fold ? { ...rest, fold: true } : rest; }
  } else if (SEEN_STEPS.includes(body?.seen)) tick(p, body.seen);
  else fail('안내 단계를 확인해 주세요.');
  return { start_guide: p.start_guide || null };
}
