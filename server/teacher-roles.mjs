// V13.258 선생님 계정 · 권한(선생님 화면 2.0 ①).
//
// 권한은 세 가지(V13.275 책임을 더함):
//   admin   관리자 — 지금까지의 교사 계정과 같다(모든 학교 · 단어장 · 데이터 정리 · 학년 올리기 · 선생님 계정 관리).
//   teacher 선생님 — 맡은 부 · 학교만(profile.school_ids). 그 학교의 학생 관리 · 결과 · 시험 · 과제 · 교실 게임 · 공지 · 코인 선물.
//   lead    책임 — 선생님 권한 + 맡은 학교 안에서 단어장 등록 · 학년 올리기(바로 다음 반) · 예비중1 → 중1 옮기기 요청. 초등만 맡으면 "초등 책임".
//           저장하는 값은 teacher_role: 'teacher' + lead: true다. teacher_role에 새 값을 넣지 않는 까닭: isAdmin이 'teacher'가 아니면 관리자로 보므로,
//           빠뜨린 곳이나 옛 버전으로 되돌렸을 때 책임이 관리자가 된다. 이렇게 두면 되돌려도 일반 선생님이다(안전한 쪽).
// 처음 만든 교사 계정은 owner(원래 관리자): 끄거나 권한을 내릴 수 없다. 계정은 지우지 않고 끈다(active: false).
//
// 선생님 요청마다 필요한 권한은 아래 표(TEACHER_ROUTES) 한 곳에 있다. 서버(service.mjs · exam-admin.mjs)가 모든 선생님 요청에서
// teacherGate로 확인한다(화면에서 버튼을 숨기는 것만으로 끝내지 않는다). 표에 없는 요청은 선생님 권한이면 막는다(빠진 요청이
// 새어 나가지 않게). server/teacher-roles-check.mjs가 service.mjs의 선생님 요청이 모두 표에 있는지 확인한다.
// 학교 범위(맡지 않은 학교)는 각 요청이 이미 하는 profile.school_ids 검사로 막는다. 선생님 권한은 school_ids가 맡은 학교만이라서
// 같은 검사가 그대로 범위를 좁힌다(관리자는 모든 학교).
import { randomUUID } from 'node:crypto';
import { hashToken, passwordHash, verifyPassword } from './auth.mjs';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
// V13.262 부 목록은 public/modules/school-classes.js 한 곳(초등 · 중등 · 고등).
import { DIVISIONS, leadLabel } from '../public/modules/school-classes.js';
export const ROLE_LABEL = { admin: '관리자', lead: '책임', teacher: '선생님' };
export const ROLES = Object.keys(ROLE_LABEL);
export const LEAD_ONLY_MESSAGE = '관리자나 책임 선생님만 할 수 있는 일이에요. 관리자 선생님께 부탁해 주세요.';
export const ADMIN_ONLY_MESSAGE = '관리자만 할 수 있는 일이에요. 관리자 선생님께 부탁해 주세요.';
export const MUST_CHANGE_MESSAGE = '처음 비밀번호를 새 비밀번호로 바꾼 뒤에 쓸 수 있어요.';
export const TEACHER_LOG_MAX = 200;      // 누가 했는지 기록: 최근 200줄만(server/perf-budget.mjs teacherLog)
export const TEACHER_LOG_VIEW = 20;      // 관리 화면 "최근 기록"
export const TEACHER_ACCOUNTS_MAX = 60;  // 선생님 계정 수 상한(끈 계정 포함)

// 옛 교사 계정(teacher_role이 없음)은 지금까지처럼 관리자다.
export const isAdmin = p => p?.role === 'teacher' && (p.owner === true || p.teacher_role !== 'teacher');
// V13.275 책임: 관리자가 아닌 선생님 계정에 lead: true. 관리자면 lead가 있어도 관리자다.
export const isLead = p => p?.role === 'teacher' && !isAdmin(p) && p.lead === true;
export const teacherRole = p => isAdmin(p) ? 'admin' : isLead(p) ? 'lead' : 'teacher';
// 화면에 보일 이름: 한 부만 맡은 책임은 "초등 책임"처럼 부 이름을 붙인다.
export const roleName = p => { const role = teacherRole(p); return role === 'lead' ? leadLabel(p.division_ids) : ROLE_LABEL[role]; };

// ---------- 요청 표 ----------
// need: self(로그인한 누구나, 처음 비밀번호 바꾸기 전에도) · teacher(선생님 · 책임 · 관리자) · lead(책임 · 관리자) · admin(관리자만)
// audit: 누가 했는지 기록에 남길 이름(쓰기 요청만). 함수면 (body, out) => 이름.
const studentPatchLabel = body => body?.password ? '학생 비밀번호 초기화'
  : (body?.school_id || body?.school || body?.class_name) ? '학생 반 · 학교 옮기기'
    : typeof body?.active === 'boolean' ? (body.active ? '학생 계정 켜기' : '학생 계정 끄기') : '학생 정보 바꾸기';
export const TEACHER_ROUTES = [
  // 로그인한 누구나
  ['GET', '/bootstrap', 'self'], ['GET', '/session', 'self'], ['GET', '/session/who', 'self'], ['POST', '/logout', 'self'],
  ['PATCH', '/profile/password', 'self'],
  // 보는 학교 고르기 · 둘러보기(맡은 학교 안에서만, 각 요청이 school_ids로 확인)
  ['PATCH', '/teacher/division', 'teacher'], ['PATCH', '/teacher/school', 'teacher'],
  ['GET', '/teacher/overview', 'teacher'], ['GET', '/teacher/records', 'teacher'], ['GET', /^\/teacher\/student-detail\/[^/]+$/, 'teacher'],
  // V13.259 오늘 할 일(보기 GET · 처리 표시 · 응원 코인, 맡은 학교만). 처리 표시는 내 프로필만 바꾼다.
  ['GET', '/teacher/todo', 'teacher'], ['POST', '/teacher/todo/done', 'teacher', body => body?.kind === 'tests' ? '끝난 시험 확인' : body?.kind === 'signups' ? '새 가입 반 확인' : '쉰 학생 확인'],
  ['POST', '/teacher/first-steps', 'teacher'], // V13.276 첫 로그인 안내 체크 · 접기 · 끝내기(내 프로필만)
  ['POST', '/teacher/todo/cheer', 'teacher', '응원 코인'], ['GET', '/teacher/settings', 'teacher'],
  ['GET', '/teacher/activity', 'teacher'], ['GET', /^\/teacher\/activity\/[^/]+$/, 'teacher'],
  ['GET', '/shared-words', 'teacher'], ['GET', /^\/sessions\/[^/]+$/, 'teacher'],
  ['GET', /^\/attempts\/[^/]+$/, 'teacher'],
  ['POST', '/teacher/student-preview', 'teacher'],
  // 학생 관리(맡은 학교 안: 등록 · 이름 · 반 옮기기 · 비밀번호 초기화 · 끄기, 가입 코드)
  ['POST', '/students', 'teacher', '학생 등록'],
  ['PATCH', /^\/students\/[^/]+$/, 'teacher', studentPatchLabel],
  ['POST', '/teacher/signup-codes', 'teacher', '가입 코드 바꾸기'],
  // V13.260 학생 상세 창(보기 GET) · 여러 명 처리(코인 주기 · 반 옮기기 · 공지, 맡은 학교 학생만 · BULK_MAX명까지, server/teacher-students.mjs)
  ['GET', /^\/teacher\/student-card\/[^/]+$/, 'teacher'],
  ['POST', '/teacher/students/bulk', 'teacher', body => body?.action === 'move' ? '여러 명 반 옮기기' : body?.action === 'notice' ? '여러 명 공지' : '여러 명 코인 주기'],
  // V13.277 학생 메모(선생님끼리만, server/student-notes.mjs) · 인계 카드(보기 GET, server/student-handover.mjs). 맡은 학교 학생만. 기록에는 학생 이름만 남고 메모 글은 남지 않는다.
  ['GET', /^\/teacher\/handover\/[^/]+$/, 'teacher'],
  ['POST', /^\/teacher\/student-notes\/[^/]+$/, 'teacher', '학생 메모 쓰기'],
  ['PATCH', /^\/teacher\/student-notes\/[^/]+\/[^/]+$/, 'teacher', '학생 메모 고치기'], ['DELETE', /^\/teacher\/student-notes\/[^/]+\/[^/]+$/, 'teacher', '학생 메모 지우기'],
  // 시험 · 과제 · 결과
  ['POST', '/exams', 'teacher', '시험 만들기'], ['POST', '/assignments', 'teacher', '과제 만들기'],
  ['PATCH', /^\/exams\/[^/]+$/, 'teacher', '시험 바꾸기'], ['POST', /^\/exams\/[^/]+\/clone$/, 'teacher', '시험 복사'],
  ['DELETE', /^\/exams\/[^/]+$/, 'teacher', '시험 지우기'],
  ['GET', /^\/admin\/exams\/[^/]+\/roster$/, 'teacher'], ['GET', /^\/admin\/exams\/[^/]+\/attempt\/[^/]+$/, 'teacher'],
  ['POST', /^\/admin\/exams\/[^/]+\/regrade$/, 'teacher', '시험 재채점'], ['POST', /^\/admin\/exams\/[^/]+\/retry$/, 'teacher', '시험 다시 보게 하기'],
  ['POST', /^\/admin\/exams\/[^/]+\/extend$/, 'teacher', '시험 시간 연장'],
  // V13.261 결과 메뉴(보기 GET): 시험 · 과제별 목록 · 고른 시험 한 개(맡은 학교 것만, server/teacher-results.mjs)
  ['GET', '/teacher/results', 'teacher'], ['GET', /^\/teacher\/results\/[^/]+$/, 'teacher'],
  ['GET', '/teacher/listen', 'teacher'], // V13.269 듣기 결과표
  ['PATCH', /^\/meaning-disputes\/[^/]+\/resolve$/, 'teacher', '뜻 이의제기 처리'],
  // 교실 게임 · 대회 · 공지 · 선물 · 이벤트 · 반 대항전
  ['GET', '/teacher/party', 'teacher'], ['POST', '/teacher/party', 'teacher', '교실 게임 열기'], ['POST', '/teacher/party/close', 'teacher', '교실 게임 닫기'],
  ['GET', '/teacher/tournament-pool', 'teacher'], ['POST', '/teacher/tournaments', 'teacher', '야차 대회 만들기'],
  ['GET', /^\/teacher\/tournaments\/[^/]+$/, 'teacher'], ['POST', /^\/teacher\/tournaments\/[^/]+\/tv$/, 'teacher'],
  ['POST', /^\/teacher\/tournaments\/[^/]+\/winner$/, 'teacher', '대회 승자 정하기'], ['POST', /^\/teacher\/tournaments\/[^/]+\/cancel$/, 'teacher', '대회 취소'],
  ['POST', '/teacher/notice', 'teacher', '공지 보내기'],
  ['POST', '/teacher/gifts', 'teacher', body => body?.kind === 'egg' ? '알 선물' : body?.kind === 'pet' ? '펫 선물' : '코인 선물'],
  ['GET', '/teacher/gifts/pet-owners', 'teacher'],
  ['GET', '/teacher/reward-events', 'teacher'], ['POST', '/teacher/reward-events', 'teacher', '보상 이벤트 만들기'],
  ['POST', /^\/teacher\/reward-events\/[\w-]+\/end$/, 'teacher', '보상 이벤트 끝내기'], ['POST', /^\/teacher\/reward-events\/[\w-]+\/delete$/, 'teacher', '보상 이벤트 지우기'],
  ['GET', '/teacher/class-league', 'teacher'], ['POST', '/teacher/class-league/tv', 'teacher'],
  ['GET', '/teacher/timing-daily', 'teacher'],
  // ---- 책임 · 관리자(V13.275): 맡은 학교 안에서만(각 요청이 leadSchool로 확인) ----
  ['POST', '/vocab-import/preview', 'lead'], ['POST', '/vocab-import/commit', 'lead', '단어 파일 등록'],
  ['GET', '/teacher/class-move', 'lead'], ['POST', '/teacher/class-move', 'lead', '반 전체 학년 올리기'],
  ['GET', '/teacher/move-requests', 'lead'], ['POST', '/teacher/move-requests', 'lead', '예비중1 → 중1 옮기기 요청'],
  // ---- 관리자만 ----
  ['POST', '/teacher/move-requests/decide', 'admin', body => body?.action === 'approve' ? '예비중1 → 중1 옮기기 승인' : '예비중1 → 중1 요청 돌려보내기'],
  ['POST', '/teacher/timing-daily', 'admin', '10초 챌린지 바꾸기'],          // 모든 학교에 걸리는 설정
  ['POST', '/teacher/battle-settings', 'admin', '다른 학교 대결 설정'],      // 모든 학교에 걸리는 설정
  ['POST', '/teacher/settings', 'admin', '안 들어온 학생 기준 바꾸기'],  // V13.259 모든 선생님 오늘 할 일에 걸리는 설정
  ['POST', '/teacher/listen/save', 'admin', '듣기 자료 올리기'],              // 모든 학교 고등부에 보이는 자료
  ['POST', '/teacher/listen/switch', 'admin', body => body?.on === true ? '듣기 자료 열기' : '듣기 자료 닫기'],
  ['GET', '/teacher/screens', 'admin'], // V13.272 화면 고르기 반응
  ['DELETE', /^\/students\/[^/]+$/, 'admin', '학생 계정 지우기'],
  ['POST', /^\/meaning-aliases\/[^/]+$/, 'admin', '허용 뜻 더하기'], ['DELETE', /^\/meaning-aliases\/[^/]+$/, 'admin', '허용 뜻 지우기'],
  ['DELETE', /^\/meaning-aliases\/[^/]+\/[^/]+$/, 'admin', '허용 뜻 지우기'],
  ['GET', '/teacher/storage-trim', 'admin'], ['POST', '/teacher/storage-trim', 'admin', '데이터 정리'], ['GET', '/teacher/storage-archive', 'admin'],
  ['GET', '/teacher/accounts', 'admin'], ['POST', '/teacher/accounts', 'admin', '선생님 계정 만들기'],
  ['PATCH', /^\/teacher\/accounts\/[^/]+$/, 'admin', '선생님 계정 바꾸기'],
  ['POST', /^\/teacher\/accounts\/[^/]+\/password$/, 'admin', '선생님 비밀번호 초기화']
].map(([method, match, need, audit]) => ({ method, match, need, audit: audit || null }));

export function teacherRoute(method, path) {
  for (const route of TEACHER_ROUTES) {
    if (route.method !== method) continue;
    if (typeof route.match === 'string' ? route.match === path : route.match.test(path)) return route;
  }
  return null;
}

// 선생님 요청의 문. 학생 · 로그인 전 요청에는 아무 일도 하지 않는다(null).
// 돌려주는 것: { p, route } — 요청이 성공하면 recordTeacherAction이 기록에 쓴다.
export function teacherGate(state, method, path, token) {
  if (!token || path === '/login' || path === '/health' || path.startsWith('/tv/')) return null;
  const auth = state.tokens.find(t => t.hash === hashToken(token) && t.expires_at > Date.now());
  const p = auth && state.profiles.find(x => x.id === auth.user_id && x.active);
  if (!p || p.role !== 'teacher') return null;
  const route = teacherRoute(method, path);
  if (p.must_change_password && route?.need !== 'self') fail(MUST_CHANGE_MESSAGE, 403);
  if (!route) { if (!isAdmin(p)) fail(ADMIN_ONLY_MESSAGE, 403); return null; }
  if (route.need === 'admin' && !isAdmin(p)) fail(ADMIN_ONLY_MESSAGE, 403);
  if (route.need === 'lead' && !isAdmin(p) && !isLead(p)) fail(LEAD_ONLY_MESSAGE, 403);
  return { p, route };
}

// V13.275 보낸 학교(school_id · school)가 맡은 학교가 아니면 어떤 요청이든 403(관리자는 모든 학교). 지금 고른 학교에 쓰는 요청(공지 · 선물 …)이
// 보낸 학교를 못 본 척하고 그대로 처리하지 않게, 서버 문 바로 뒤 한 곳에서 막는다.
export const OTHER_SCOPE_MESSAGE = '맡은 학교에서만 할 수 있어요. 다른 학교 일은 관리자 선생님께 부탁해 주세요.';
export function checkSentSchool(state, gate, body) {
  if (!gate || isAdmin(gate.p) || !body) return;
  for (const ref of [body.school_id, body.school]) {
    const school = typeof ref === 'string' && ref.trim() ? schoolRef(state, ref) : null;
    if (school && !gate.p.school_ids?.includes(school.id)) fail(OTHER_SCOPE_MESSAGE, 403);
  }
}

// ---------- 누가 했는지 기록 ----------
// state.teacherLog = [{ at, by, name, act, target?, school? }] 최근 TEACHER_LOG_MAX줄. 비밀번호 같은 비밀 값은 넣지 않는다
// (보낸 내용 중 이름 · 제목 · 반 이름만 고른다). 계정이 여러 명일 때 "누가 했는지"를 보는 용도라 짧게.
const short = (value, max = 40) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
function logTarget(state, route, path, body, out) {
  const named = short(out?.display_name) || short(out?.title) || short(out?.event?.name) || short(out?.account?.display_name);
  if (named) return named;
  if (/^\/teacher\/accounts\//.test(path)) return short(state.profiles.find(x => x.id === decodeURIComponent(path.split('/')[3] || ''))?.display_name);
  if (/^\/students\/[^/]+$/.test(path)) return short(state.profiles.find(x => x.id === path.split('/')[2])?.display_name);
  if (/^\/admin\/exams\//.test(path) || /^\/exams\//.test(path)) return short(state.exams.find(x => x.id === path.split('/')[path.startsWith('/admin/') ? 3 : 2])?.title);
  if (path === '/teacher/gifts') return short(out?.gifts_sent?.[0]?.label);
  if (path === '/vocab-import/commit') return out?.grade ? `${short(out.school, 20)} ${short(out.grade, 12)} · ${out.count}개` : '';
  if (path === '/teacher/class-move') return out?.from && out?.to ? `${short(out.from, 12)} → ${short(out.to, 12)}` : '';
  return short(body?.title) || short(body?.name) || short(body?.class_name, 20);
}
export function recordTeacherAction(state, gate, { method, path, body, out }) {
  if (!gate?.route?.audit || method === 'GET') return;
  const { p, route } = gate;
  const act = typeof route.audit === 'function' ? route.audit(body, out) : route.audit;
  const school = state.schools?.find(s => s.id === p.active_school_id)?.name;
  const entry = { at: Date.now(), by: p.id, name: short(p.display_name, 30) || p.username, act };
  const target = logTarget(state, route, path, body, out);
  if (target) entry.target = target;
  if (school && !/^\/teacher\/accounts/.test(path)) entry.school = school;
  if (!Array.isArray(state.teacherLog)) state.teacherLog = [];
  state.teacherLog.push(entry);
  if (state.teacherLog.length > TEACHER_LOG_MAX) state.teacherLog.splice(0, state.teacherLog.length - TEACHER_LOG_MAX);
}
// 시작할 때 정리(migrateState): 없으면 빈 목록을 만들고(묶음 순서가 저장 줄마다 같게), 상한보다 길면 오래된 것부터 줄인다.
export function tidyTeacherLog(state) {
  if (!Array.isArray(state.teacherLog)) { state.teacherLog = []; return true; }
  if (state.teacherLog.length <= TEACHER_LOG_MAX) return false;
  state.teacherLog = state.teacherLog.slice(-TEACHER_LOG_MAX);
  return true;
}

// ---------- 맡은 부 · 학교 정리 ----------
const normalizeRef = value => String(value || '').trim().replace(/\s+/g, '');
const schoolRef = (state, value) => {
  const raw = String(value || '').trim(), n = normalizeRef(raw);
  return state.schools.find(s => s.id === raw || normalizeRef(s.name) === n || normalizeRef(s.full_name) === n);
};
// 관리자: 지금까지처럼 모든 학교 · 두 부. 선생님: 맡은 학교(켜진 학교만)와 그 학교들의 부.
// 보던 부 · 학교가 맡은 범위 밖이면 맡은 첫 학교로 옮긴다. 바뀌었으면 true.
export function normalizeTeacherScope(state, profile) {
  let changed = false;
  const before = JSON.stringify([profile.school_ids, profile.division_ids, profile.active_division, profile.active_school_id]);
  const active = state.schools.filter(s => s.active !== false);
  const ids = [...new Set((Array.isArray(profile.school_ids) ? profile.school_ids : []).map(v => schoolRef(state, v)?.id).filter(Boolean))];
  if (isAdmin(profile)) {
    for (const s of active) if (!ids.includes(s.id)) ids.push(s.id);
    profile.school_ids = ids;
    if (!Array.isArray(profile.division_ids) || DIVISIONS.some(d => !profile.division_ids.includes(d))) profile.division_ids = [...DIVISIONS];
    if (!DIVISIONS.includes(profile.active_division)) profile.active_division = 'high';
  } else {
    profile.school_ids = ids.filter(id => active.some(s => s.id === id));
    profile.division_ids = DIVISIONS.filter(d => active.some(s => s.division === d && profile.school_ids.includes(s.id)));
    if (!profile.division_ids.includes(profile.active_division)) profile.active_division = profile.division_ids[0] || 'high';
  }
  const current = schoolRef(state, profile.active_school_id);
  const inDivision = active.filter(s => s.division === profile.active_division && profile.school_ids.includes(s.id));
  if (!current || !inDivision.some(s => s.id === current.id)) profile.active_school_id = inDivision[0]?.id || active.find(s => profile.school_ids.includes(s.id))?.id || null;
  else profile.active_school_id = current.id;
  if (profile.active_school_id == null) delete profile.active_school_id;
  changed = before !== JSON.stringify([profile.school_ids, profile.division_ids, profile.active_division, profile.active_school_id]);
  return changed;
}

// 시작할 때 한 번(state.mjs migrateState): 원래 관리자 표시 · 권한 칸 붙이기. 학생 · 기록은 건드리지 않는다.
// 원래 관리자 = owner가 이미 있으면 그 계정, 없으면 가장 먼저 만든 교사 계정(profiles 순서 = 만든 순서).
export function migrateTeacherAccounts(state) {
  let changed = false;
  const teachers = state.profiles.filter(p => p.role === 'teacher');
  if (teachers.length && !teachers.some(p => p.owner === true)) { teachers[0].owner = true; changed = true; }
  for (const p of teachers) {
    if (p.owner === true) {
      if (p.teacher_role !== 'admin') { p.teacher_role = 'admin'; changed = true; }
      if (p.active !== true) { p.active = true; changed = true; }
    } else if (p.teacher_role !== 'admin' && p.teacher_role !== 'teacher') { p.teacher_role = 'admin'; changed = true; }
    if (p.owner !== undefined && p.owner !== true) { delete p.owner; changed = true; }
    if (p.lead !== undefined && (p.lead !== true || p.teacher_role !== 'teacher')) { delete p.lead; changed = true; } // V13.275 책임 표시는 선생님 권한 계정에만
  }
  if (tidyTeacherLog(state)) changed = true;
  return changed;
}

// ---------- 선생님 계정 관리(관리자만) ----------
const USERNAME_RE = /^[a-z0-9_.-]{3,40}$/;
const accountRow = (state, p, now) => ({
  id: p.id, username: p.username, display_name: p.display_name || '', role: teacherRole(p), role_name: roleName(p), owner: p.owner === true,
  active: p.active !== false, must_change_password: !!p.must_change_password,
  school_ids: isAdmin(p) ? null : (p.school_ids || []),
  schools: isAdmin(p) ? '모든 학교' : state.schools.filter(s => (p.school_ids || []).includes(s.id)).map(s => s.name).join(' · ') || '맡은 학교 없음',
  last_login_at: p.last_login_at || null, created_at: p.created_at || null
});
const schoolOptions = state => state.schools.filter(s => s.active !== false).map(s => ({ id: s.id, name: s.name, division: s.division }));
export function teacherAccountsView(state, me, now = Date.now()) {
  const teachers = state.profiles.filter(p => p.role === 'teacher');
  return {
    accounts: teachers.map(p => accountRow(state, p, now)).sort((a, b) => Number(b.owner) - Number(a.owner) || Number(b.active) - Number(a.active) || ROLES.indexOf(a.role) - ROLES.indexOf(b.role)),
    schools: schoolOptions(state),
    log: (Array.isArray(state.teacherLog) ? state.teacherLog : []).slice(-TEACHER_LOG_VIEW).reverse(),
    me: me.id, server_time: now
  };
}
const cleanSchoolIds = (state, value) => {
  const list = Array.isArray(value) ? value : [];
  const ids = [...new Set(list.map(v => String(v || '').slice(0, 60)))].filter(id => state.schools.some(s => s.id === id && s.active !== false));
  return ids;
};
// 고른 권한 → 저장하는 칸. 책임은 teacher_role 'teacher' + lead(맨 위 설명).
const roleFields = role => role === 'admin' ? { teacher_role: 'admin' } : { teacher_role: 'teacher', ...(role === 'lead' ? { lead: true } : {}) };
const cleanName = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 30) : '';
const cleanPassword = value => {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) fail('비밀번호는 8~128자로 넣어 주세요.');
  return value;
};
const activeAdmins = state => state.profiles.filter(p => p.role === 'teacher' && p.active !== false && isAdmin(p));
const endSessions = (state, id) => { state.tokens = state.tokens.filter(t => t.user_id !== id && t.preview_owner_id !== id); };

export async function createTeacherAccount(state, me, body, now = Date.now()) {
  const username = String(body?.username || '').trim().toLowerCase();
  if (!USERNAME_RE.test(username)) fail('아이디는 영문 소문자 · 숫자(. _ - 가능) 3~40자로 넣어 주세요.');
  // 학생 · 선생님 아이디가 겹치면 로그인이 엉킨다: 모든 계정(끈 계정 포함)과 겹치지 않게.
  if (state.profiles.some(p => String(p.username || '').toLowerCase() === username)) fail('이미 쓰고 있는 아이디예요(학생 아이디와도 겹치면 안 돼요).', 409);
  const displayName = cleanName(body?.display_name);
  if (displayName.length < 2) fail('이름을 2자 이상 넣어 주세요.');
  const role = ROLES.includes(body?.role) ? body.role : fail('권한을 골라 주세요.');
  const schoolIds = cleanSchoolIds(state, body?.school_ids);
  if (role !== 'admin' && !schoolIds.length) fail('맡은 학교를 한 곳 이상 골라 주세요.');
  if (state.profiles.filter(p => p.role === 'teacher').length >= TEACHER_ACCOUNTS_MAX) fail(`선생님 계정은 ${TEACHER_ACCOUNTS_MAX}개까지 만들 수 있어요.`, 409);
  const password = cleanPassword(body?.password);
  const p = {
    id: randomUUID(), role: 'teacher', ...roleFields(role), username, display_name: displayName, class_name: '선생님', active: true,
    password_hash: await passwordHash(password), must_change_password: true, school_ids: schoolIds,
    created_at: now, created_by: me.id
  };
  normalizeTeacherScope(state, p);
  state.profiles.push(p);
  return { account: accountRow(state, p, now) };
}

export function updateTeacherAccount(state, me, id, body, now = Date.now()) {
  const p = state.profiles.find(x => x.id === id && x.role === 'teacher');
  if (!p) fail('선생님 계정을 찾을 수 없어요.', 404);
  const next = {};
  if (body?.display_name !== undefined) { next.display_name = cleanName(body.display_name); if (next.display_name.length < 2) fail('이름을 2자 이상 넣어 주세요.'); }
  if (body?.role !== undefined) { if (!ROLES.includes(body.role)) fail('권한을 골라 주세요.'); next.role = body.role; }
  if (body?.active !== undefined) { if (typeof body.active !== 'boolean') fail('켜기 또는 끄기를 골라 주세요.'); next.active = body.active; }
  if (body?.school_ids !== undefined) next.school_ids = cleanSchoolIds(state, body.school_ids);
  if (p.owner === true && ((next.role && next.role !== 'admin') || next.active === false)) fail('원래 관리자는 끄거나 권한을 내릴 수 없어요.', 409);
  if (p.id === me.id && (next.active === false || (next.role && next.role !== 'admin'))) fail('내 계정은 여기서 끄거나 권한을 내릴 수 없어요.', 409);
  const willBeAdmin = (next.role || teacherRole(p)) === 'admin', willBeActive = next.active ?? (p.active !== false);
  if (isAdmin(p) && p.active !== false && !(willBeAdmin && willBeActive) && activeAdmins(state).length <= 1) fail('켜진 관리자가 한 명은 있어야 해요.', 409);
  const role = next.role || teacherRole(p);
  const schools = next.school_ids ?? p.school_ids ?? [];
  if (role !== 'admin' && !cleanSchoolIds(state, schools).length) fail('맡은 학교를 한 곳 이상 골라 주세요.');
  if (next.display_name) p.display_name = next.display_name;
  if (next.role) { delete p.lead; Object.assign(p, roleFields(next.role)); }
  if (next.school_ids) p.school_ids = next.school_ids;
  const wasActive = p.active !== false;
  if (next.active !== undefined) p.active = next.active;
  // 권한을 내리거나 학교를 바꾸면 보던 학교도 맡은 범위 안으로(관리자로 올리면 모든 학교).
  normalizeTeacherScope(state, p);
  // 끄면 열려 있던 로그인(미리보기 포함)도 끊는다.
  if (wasActive && p.active === false) { endSessions(state, p.id); if (p.class_tv) delete p.class_tv; }
  p.updated_at = now;
  return { account: accountRow(state, p, now) };
}

export async function resetTeacherPassword(state, me, id, body, now = Date.now()) {
  const p = state.profiles.find(x => x.id === id && x.role === 'teacher');
  if (!p) fail('선생님 계정을 찾을 수 없어요.', 404);
  if (p.owner === true && p.id !== me.id) fail('원래 관리자의 비밀번호는 본인이 "내 계정"에서 바꿔요.', 409);
  if (p.id === me.id) fail('내 비밀번호는 "내 계정"에서 바꿔요.', 409);
  const password = cleanPassword(body?.password);
  if (await verifyPassword(password, p.password_hash)) fail('지금 비밀번호와 다른 비밀번호를 넣어 주세요.');
  p.password_hash = await passwordHash(password);
  p.must_change_password = true;
  endSessions(state, p.id);
  p.updated_at = now;
  return { account: accountRow(state, p, now) };
}
