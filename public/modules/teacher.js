import { EXAM_TYPES, PRACTICE_TYPES, CLASS_OPTIONS, dayKey } from './core.js';
import { schoolClasses } from './school-classes.js';
import { rewardEventEntry } from './reward-events-ui.js';
import { timingDailyEntry } from './timing-daily-ui.js';
import { icon, esc, num, date, recordRangeLabel, scope, empty, $, $$ } from './ui.js';
import { avatar } from './character.js';
import { rangePicker, selectedCount, getRanges, periodGroups } from './student.js';
import { bracketHtml } from './tournament-ui.js';
import { coin } from './emblems.js';
import { teacherPetDex } from './petbook.js';
import { activityFold } from './teacher-activity.js';
import { teacherRecords, RECORDS_PAGE } from './teacher-records.js';
import { teacherAdminPage } from './teacher-admin.js';
import { teacherOverview } from './teacher-overview.js';
import { todayPage, todoLeft, teacherTodoData } from './teacher-today.js';
// V13.76 실전시험: how often the student left the test screen (the third time hands it in).
function leaveNote(s) {
  const n = Number(s.leave_count || 0);
  if (!n) return '';
  const sec = Math.round(Number(s.leave_ms || 0) / 1000);
  return `화면 이탈 ${n}번${sec ? ` · ${sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`}` : ''}${s.left_out ? ' · 자동 제출' : ''}`;
}
// V13.123 실전시험 결과는 학생이 보내지 않아도 선생님께 보여요. 끝난 시간 기준 최신순.
const testEndedAt = s => Number(s.ended_at || s.created_at || 0);
export function finishedSelfTests(sessions) {
  return (sessions || []).filter(item => item.run_mode === 'test').sort((a, b) => testEndedAt(b) - testEndedAt(a));
}
const passNote = s => Number(s.pass_count || 0) ? `패스 ${Number(s.pass_count)}번` : '';
// Grammar datasets are ~170KB; load only the active school's file, on demand,
// so students (who also import this module) never download them up front.
const GRAMMAR_LOADERS = {
  '단원고': () => Promise.all([import('../danwongo-textbook-grammar-data.js'), import('../danwongo-grammar-data.js')])
    .then(([textbook, mock]) => [...(textbook.DANWONGO_TEXTBOOK_PASSAGES || []), ...(mock.DANWONGO_PASSAGES || [])]),
  '선부고': () => import('../seonbu-grammar-data.js').then(mod => [...(mod.SEONBU_2026_PASSAGES || []), ...(mod.SEONBU_2025_PASSAGES || [])]),
  // 강서고 shares 단원고's textbook (YBM Kim), so its textbook passages come first.
  '강서고': () => Promise.all([import('../danwongo-textbook-grammar-data.js'), import('../gangseo-grammar-data.js')])
    .then(([textbook, mod]) => [...(textbook.DANWONGO_TEXTBOOK_PASSAGES || []), ...(mod.GANGSEO_PASSAGES || [])])
};
// Mock-exam passages are numbered ("24" -> "24번"); textbook ones already read "1과 · 본문 1".
const passageNumberLabel = passage => /과/.test(String(passage.number)) ? String(passage.number) : `${passage.number}번`;
const grammarCache = new Map();
let grammarLoaded = null;
export function onTeacherGrammarLoaded(callback) { grammarLoaded = callback; }
// V13.252 선생님 화면 정리: 탭 7개 → 4개(오늘 · 학생 · 결과 · 단어). 야차 대회는 결과 안, 뜻 이의제기는 단어 안(위쪽 작은 탭),
// 펫 도감은 더보기. 예전 탭 이름(tournaments · disputes · petdex)은 그대로 열려서 다른 화면의 data-go가 계속 동작한다.
// V13.259 선생님 화면 2.0 ②: 메뉴 5개(오늘 · 학생 · 수업 · 결과 · 관리). 관리는 관리자에게만 보인다.
//   수업 = 진행 중(반 대항전 · 진행 중 실전시험) · 교실 게임 · 야차 대회 · 그 밖에(공지 · 코인 선물 · 보상 이벤트 · 10초 챌린지).
//   결과 = 결과 분석 · 어법 · 어휘(오늘에 있던 접힌 분석). 관리 = 선생님 계정 · 가입 코드 · 학년 올리기 · 단어장 · 데이터 정리 · 설정.
//   단어장(단어 데이터 · 뜻 이의제기) · 가입 코드는 선생님 권한도 쓰므로, 관리 메뉴가 없는 선생님 권한은 단어장을 수업 안에, 가입 코드를 학생 안에 둔다.
// 예전 탭 이름(books · disputes · tournaments · petdex)은 그대로 열려서 다른 화면의 data-go가 계속 동작한다.
const NAV = [['dashboard', '오늘', 'check'], ['students', '학생', 'users'], ['class', '수업', 'book'], ['results', '결과', 'ranking'], ['admin', '관리', 'cog']];
const navFor = A => NAV.filter(([id]) => id !== 'admin' || isAdminTeacher(A));
export const TEACHER_TABS = NAV.map(t => t[0]);
const ADMIN_TABS = [['admin', '선생님 계정'], ['admin-codes', '가입 코드'], ['admin-move', '학년 올리기'], ['books', '단어장'], ['admin-trim', '데이터 정리'], ['admin-settings', '설정']];
const TAB_GROUP = { dashboard: 'dashboard', students: 'students', class: 'class', tournaments: 'class', results: 'results', grammar: 'results', petdex: 'petdex', admin: 'admin', 'admin-codes': 'admin', 'admin-move': 'admin', 'admin-trim': 'admin', 'admin-settings': 'admin' };
const tabGroup = A => ['books', 'disputes'].includes(A.tab) ? (isAdminTeacher(A) ? 'admin' : 'class') : TAB_GROUP[A.tab] || 'dashboard';
// V13.258 권한: 관리자(원래 관리자 포함 · 옛 교사 계정) / 선생님(맡은 학교만). 서버가 모든 요청에서 다시 확인한다(server/teacher-roles.mjs).
export const isAdminTeacher = A => { const p = A.data?.profile; return p?.role === 'teacher' && (p.owner === true || p.teacher_role !== 'teacher'); };
const ALL_CLASSES = '__ALL__';
const targetLabel = value => value === ALL_CLASSES ? '학교 전체' : value;
const targetMatches = (target, profile) => target === ALL_CLASSES || profile.class_name === target;
const examRangeGrade = value => value === ALL_CLASSES ? null : value;
// V13.247 반 목록은 선생님이 고른 학교마다(단원고2는 고2 한 반, school-classes.js).
const activeSchoolRef = A => ({ id: A.data.profile.active_school_id, division: A.data.profile.active_division });
const targetCount = (A, value) => A.data.profiles.filter(p => p.active && targetMatches(value, p)).length;
// V13.252 보는 범위: 전체(맡은 모든 학교) 또는 학교 하나. 학교를 고르면 반 칩(전체 반 · 고1A …)이 한 줄 더 나온다.
export function teacherAllView(A) {
  if (A.teacherAll === undefined) { try { A.teacherAll = localStorage.getItem('sumus:teacher-all:' + A.data.profile.id) === '1'; } catch { A.teacherAll = false; } }
  return !!A.teacherAll;
}
const allSchools = A => (A.data.all_schools?.length ? A.data.all_schools : A.data.schools) || [];
const schoolName = (A, id) => allSchools(A).find(s => s.id === id)?.name || '';
// 반 칩에서 고른 반(그 학교 반 목록에 없으면 전체 반).
export function scopeClass(A) {
  const c = A.scopeClass || '';
  return c && divisionClasses(A).includes(c) ? c : '';
}
const inScope = (A, p) => !scopeClass(A) || p.class_name === scopeClass(A);
function scopeBar(A, all) {
  const list = allSchools(A), active = A.data.profile.active_school_id;
  const group = (division, label) => {
    const items = list.filter(s => s.division === division);
    return items.length ? `<span class="tt-scope-group" role="group" aria-label="${label}"><small aria-hidden="true">${label}</small>${items.map(s => `<button type="button" data-scope="${esc(s.id)}" class="${!all && s.id === active ? 'on' : ''}" aria-pressed="${!all && s.id === active}">${esc(s.name)}</button>`).join('')}</span>` : '';
  };
  return `<div class="tt-scope" role="group" aria-label="보는 범위"><button type="button" data-scope="all" class="${all ? 'on' : ''}" aria-pressed="${all}">전체</button>${group('middle', '중등')}${group('high', '고등')}</div>`;
}
function classBar(A) {
  const classes = divisionClasses(A), cur = scopeClass(A);
  if (classes.length < 2) return '';
  return `<div class="tt-classes" role="group" aria-label="반 고르기"><button type="button" data-scope-class="" class="${cur ? '' : 'on'}" aria-pressed="${!cur}">전체 반</button>${classes.map(c => `<button type="button" data-scope-class="${esc(c)}" class="${cur === c ? 'on' : ''}" aria-pressed="${cur === c}">${esc(c)}</button>`).join('')}</div>`;
}
// 더보기: 학생 화면 미리보기 · 펫 도감 · 앱 설치 QR · 내 계정 · 로그아웃.
// V13.259 PC는 왼쪽 아래 이름 옆 [더보기]가 이 메뉴를 연다(메뉴는 왼쪽 아래에 뜬다). 폰은 맨 위 검색 칸 오른쪽 [더보기] 아이콘.
function moreMenu(A, all) {
  const preview = all ? '<p class="tt-menu-note">학생 화면 미리보기는 학교를 고르면 쓸 수 있어요.</p>'
    : `<div class="tt-menu-preview"><label><span>학생 화면</span><select id="preview-grade" aria-label="학생 미리보기 학년/반">${schoolClasses(activeSchoolRef(A)).map(c => `<option value="${esc(c)}" ${c === scopeClass(A) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label><button type="button" class="btn small secondary" data-action="student-preview">미리보기</button></div>`;
  return `<details class="tt-pop tt-more"><summary class="tt-more-btn" aria-label="더보기"><span class="t2-more-ic">${icon('more')}</span><span class="t2-more-tx">더보기</span></summary><div class="tt-menu" role="menu">
    ${preview}
    <button type="button" role="menuitem" data-go="petdex">${icon('sparkle')}<span>펫 도감</span></button>
    <button type="button" role="menuitem" data-action="install-qr">${icon('download')}<span>앱 설치 QR</span></button>
    <button type="button" role="menuitem" data-action="account">${icon('user')}<span>내 계정</span></button>
    <button type="button" role="menuitem" data-action="logout">${icon('logout')}<span>로그아웃</span></button>
  </div></details>`;
}
// V13.259 맨 위 학생 이름 검색(PC는 / 키). 치면 맡은 모든 학교 학생 중 이름 · 아이디가 맞는 학생이 아래에 뜨고, 누르면 그 학생 기록 창이 열린다.
// 목록은 전체 보기 요약(GET /teacher/overview, 1분 캐시)의 학생 칸으로 찾는다. Enter는 학생 메뉴에서 그 검색어로 거른다.
function searchBox() {
  return `<div class="t2-search" role="search"><label>${icon('search')}<input id="t2-search" type="search" autocomplete="off" placeholder="학생 이름 검색" aria-label="학생 이름 검색" aria-controls="t2-search-list"><kbd aria-hidden="true">/</kbd></label><div class="t2-search-list" id="t2-search-list" role="listbox" hidden></div></div>`;
}
export function searchMatches(A, q) {
  q = String(q || '').trim().toLowerCase();
  if (!q) return '';
  const ov = teacherOverview().data;
  if (!ov) return '<p class="t2-search-note">학생 목록을 불러오는 중…</p>';
  const list = ov.students.filter(r => `${r.name} ${r.username}`.toLowerCase().includes(q)).sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'ko')).slice(0, 8);
  if (!list.length) return '<p class="t2-search-note">맞는 학생이 없어요.</p>';
  const here = id => !teacherAllView(A) && id === A.data.profile.active_school_id;
  return list.map(r => `<button type="button" role="option" ${here(r.school_id) ? `data-student="${esc(r.id)}"` : `data-scope-student="${esc(r.school_id)}|${esc(r.id)}"`}>${avatar(r.avatar_key, { size: 'mini' })}<span><b>${esc(r.name)}</b><small>${esc([schoolName(A, r.school_id), r.class_name, r.active ? '' : '일시 중지'].filter(Boolean).join(' · '))}</small></span></button>`).join('');
}
// 왼쪽 아래 이름 밑 한 줄: 관리자 · 6개 학교 / 선생님 · 원일중 · 단원중.
function teacherRoleLine(A) {
  const list = allSchools(A);
  return isAdminTeacher(A) ? `${A.data.profile.owner ? '원래 관리자' : '관리자'} · ${num(list.length)}개 학교` : `선생님 · ${list.map(s => esc(s.name)).join(' · ')}`;
}
const pendingCount = A => teacherAllView(A) ? Number(teacherOverview().data?.totals?.disputes || 0) : (A.data.meaning_disputes || []).filter(item => item.status === 'pending').length;
export function teacherPage(A) {
  const all = teacherAllView(A), admin = isAdminTeacher(A);
  const group = tabGroup(A);
  // V13.259 "오늘" 옆 빨간 숫자 = 남은 할 일 카드 수(GET /teacher/todo, 1분 캐시). 지금 고른 학교 · 반 기준.
  const left = todoLeft(A, all, all ? '' : scopeClass(A));
  const pages = { dashboard, students, class: classPage, books, disputes, results, grammar: grammarPage, tournaments, petdex: teacherPetDex,
    ...(admin ? { admin: adminAccounts, 'admin-codes': adminCodes, 'admin-move': adminMove, 'admin-trim': adminTrim, 'admin-settings': adminSettings } : {}) };
  const content = (pages[A.tab] || dashboard)(A);
  const navButtons = cls => navFor(A).map(([id, label, i]) => `<button data-go="${id}" class="${cls} ${group === id ? 'active' : ''}" ${group === id ? 'aria-current="page"' : ''}>${icon(i)}<span>${label}</span>${id === 'dashboard' && left ? `<em class="nav-count" aria-label="남은 할 일 ${left}개">${left}</em>` : ''}${id === 'admin' && cls === '' ? '<small class="t2-tag">관리자</small>' : ''}</button>`).join('');
  // V13.259 틀: 왼쪽 메뉴 5개(폰은 아래 탭) · 맨 위 학생 검색 + 학교 칩 한 줄 · 왼쪽 아래 이름 + 더보기. 새로고침 버튼은 없앰(화면을 열 때 · 1분 캐시 뒤 자동).
  return `<div class="teacher-app tv2 tt t2"><aside class="sidebar"><div class="brand"><img src="/sumus-logo-green.svg" alt=""><div>SUMUS <span>VOCA</span></div></div><nav aria-label="교사 메뉴">${navButtons('')}</nav><footer><div class="t2-me"><b>${esc(A.data.profile.display_name)}</b><small class="tt-role">${teacherRoleLine(A)}</small></div><button type="button" class="t2-more-open" data-t2-more aria-label="더보기 열기">더보기</button></footer></aside>
    <main class="teacher-main">
      <header class="tv2-top tt-top t2-top">
        ${searchBox()}
        ${scopeBar(A, all)}
        <div class="tt-tools">${moreMenu(A, all)}</div>
      </header>
      ${all || group === 'admin' ? '' : classBar(A)}
      ${content}
    </main>
    <nav class="tv2-bottom-nav" aria-label="교사 메뉴">${navButtons('tv2-tab')}</nav>
  </div>`;
}
// 한 탭 안의 작은 탭(결과 분석 · 야차 대회 / 단어 데이터 · 뜻 이의제기).
function subTabs(A, items) {
  return `<div class="tt-seg" role="tablist">${items.map(([id, label, count]) => `<button type="button" role="tab" data-go="${id}" aria-selected="${A.tab === id}" class="${A.tab === id ? 'on' : ''}">${label}${count ? `<b>${num(count)}</b>` : ''}</button>`).join('')}</div>`;
}
// 비어 있을 때 한 줄(화면을 크게 차지하지 않게).
const emptyLine = (title, sub = '') => `<p class="tt-empty">${title}${sub ? ` <small>${sub}</small>` : ''}</p>`;
// 전체 보기에서 학교마다 범위 이름이 다른 탭(결과 · 단어): 학교를 먼저 고르게 한다.
function pickSchoolPage(A, { what, why, count }) {
  const ov = teacherOverview(), rows = ov.data?.schools || allSchools(A).map(s => ({ id: s.id, name: s.name, division: s.division }));
  return `<section class="panel tt-pick"><div class="panel-head"><div><h2>학교를 골라 주세요</h2><span>${why}</span></div></div>
    <div class="tt-pick-list">${rows.map(r => `<button type="button" data-scope="${esc(r.id)}"><b>${esc(r.name)}</b><small>${r.division === 'middle' ? '중등' : '고등'}</small>${count ? `<span>${count(r)}</span>` : ''}${icon('chevron')}</button>`).join('')}</div>
    ${ov.error ? `<p class="tt-empty" role="alert">${esc(ov.error)}</p>` : ''}
    <p class="tt-note">${what}</p></section>`;
}
function metrics(items) { return `<div class="teacher-metrics">${items.map(([name, value, unit]) => `<div><span>${name}</span><strong>${num(value)}<small>${unit || ''}</small></strong></div>`).join('')}</div>`; }
function grammarPassagesForSchool(school) {
  if (grammarCache.has(school)) return grammarCache.get(school);
  const load = GRAMMAR_LOADERS[school];
  if (!load) return [];
  grammarCache.set(school, []);
  load()
    .then(passages => { grammarCache.set(school, passages); grammarLoaded?.(); })
    .catch(() => grammarCache.delete(school));
  return [];
}
function grammarPassageMap(school) {
  return new Map(grammarPassagesForSchool(school).map(passage => [passage.id, passage]));
}
function todayStudentIds(d) {
  const key = dayKey(Date.now());
  const ids = new Set(d.sessions.filter(s => dayKey(s.created_at) === key).map(s => s.student_id));
  d.attempts.filter(a => dayKey(a.submitted_at || a.started_at || 0) === key).forEach(a => ids.add(a.student_id));
  Object.entries(d.grammar_progress || {}).forEach(([studentId, progress]) => {
    if (Object.values(progress || {}).some(item => dayKey(item.updated_at || 0) === key)) ids.add(studentId);
  });
  // V13.218.1 야차전 · 놀이터 · 출석 · 펫 돌보기도 '오늘 한 것'(서버 active_at).
  (d.profiles || []).forEach(p => { if (p.active_at && dayKey(p.active_at) === key) ids.add(p.id); });
  return ids;
}
function grammarSummary(d, school) {
  const passages = grammarPassagesForSchool(school);
  const allowed = new Set(passages.map(p => p.id));
  const activeStudents = d.profiles.filter(p => p.active);
  let mastered = 0, touched = 0;
  const studentRows = activeStudents.map(student => {
    const items = Object.values(d.grammar_progress?.[student.id] || {}).filter(item => allowed.has(item.passage_id));
    const masters = items.filter(item => item.mastered).length;
    mastered += masters;
    touched += items.length;
    return { student, masters, touched: items.length, total: passages.length, recent: Math.max(0, ...items.map(item => Number(item.updated_at || 0))) };
  });
  const denominator = activeStudents.length * Math.max(1, passages.length);
  return { passages, studentRows, mastered, touched, percent: denominator ? Math.round(mastered / denominator * 100) : 0 };
}
function grammarWeakness(d, school) {
  const map = grammarPassageMap(school);
  const passageCounts = new Map();
  const choiceCounts = new Map();
  Object.values(d.grammar_progress || {}).forEach(progress => {
    Object.values(progress || {}).forEach(item => {
      const passage = map.get(item.passage_id);
      if (!passage) return;
      for (const key of item.wrong_keys || []) {
        const [sentenceIndex, partIndex] = key.split(':').map(Number);
        const part = passage.sentences?.[sentenceIndex]?.parts?.[partIndex];
        if (!part || part[0] !== 'c') continue;
        passageCounts.set(passage.id, (passageCounts.get(passage.id) || 0) + 1);
        const choiceKey = passage.id + ':' + key;
        const prior = choiceCounts.get(choiceKey) || { passage, answer: part[2], type: part[3] || '선택 포인트', count: 0 };
        prior.count++;
        choiceCounts.set(choiceKey, prior);
      }
    });
  });
  return {
    passages: [...passageCounts.entries()].map(([id, count]) => ({ passage: map.get(id), count })).sort((a, b) => b.count - a.count),
    choices: [...choiceCounts.values()].sort((a, b) => b.count - a.count)
  };
}
function activeExamStatus(d) {
  const now = Date.now();
  return d.exams.filter(e => e.active && e.available_at <= now && e.due_at > now).map(exam => {
    const targets = d.profiles.filter(p => p.active && targetMatches(exam.class_name, p));
    const examAttempts = d.attempts.filter(a => a.exam_id === exam.id);
    const submittedIds = new Set(examAttempts.filter(a => a.status === 'submitted').map(a => a.student_id));
    const activeIds = new Set(examAttempts.filter(a => a.status === 'active').map(a => a.student_id));
    const submitted = targets.filter(student => submittedIds.has(student.id));
    const active = targets.filter(student => !submittedIds.has(student.id) && activeIds.has(student.id));
    const missing = targets.filter(student => !submittedIds.has(student.id) && !activeIds.has(student.id));
    return { exam, targets, submitted, active, missing };
  });
}
// V13.74 반 대항전 (this week's 경험치 of each class). The V13.74 선생님 알림판 is part of
// 챙겨야 할 학생 since V13.75.
function classLeaguePanel(league) {
  if (!league) return '';
  const max = Math.max(1, ...league.classes.map(c => c.xp));
  return `<section class="panel cl-panel-v1374">
    <div class="panel-head"><div><h2>반 대항전</h2><span>이번 주 반별 경험치 합계 · 일요일 밤 마감</span></div></div>
    <div class="cl-bars">${league.classes.length ? league.classes.map((c, i) => `<div class="cl-bar ${i === 0 && c.xp ? 'lead' : ''}"><b>${i + 1}</b><span class="cl-name">${esc(c.name)}</span><span class="cl-track"><i style="width:${Math.max(3, Math.round(c.xp / max * 100))}%"></i></span><strong>${num(c.xp)}</strong><small>${num(c.active)}/${num(c.students)}명</small></div>`).join('') : '<div class="v136-empty-line">반에 배정된 학생이 없어요.</div>'}</div>
    <div class="cl-actions"><button type="button" class="btn" data-action="class-tv">${icon('tv')} TV로 크게 보기</button><button type="button" class="btn" data-action="class-tv-link">TV 링크</button></div>
  </section>`;
}
// V13.75 teacher overview helpers: when each student last did anything, this week's work.
const DAY = 86400000;
function weekStart(now = Date.now()) {
  const kst = new Date(now + 9 * 3600000), back = (kst.getUTCDay() + 6) % 7;
  return Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - back) - 9 * 3600000;
}
function lastActivityMap(d) {
  const last = new Map();
  const put = (id, t) => { t = Number(t || 0); if (t > (last.get(id) || 0)) last.set(id, t); };
  for (const s of d.sessions) put(s.student_id, s.created_at);
  // V13.214 첫 화면에는 오늘 기록만 오므로 지난 학습 시각은 서버가 센 session_digest에서 읽는다.
  for (const [id, r] of Object.entries(d.session_digest?.students || {})) put(id, r.last);
  for (const a of d.attempts) put(a.student_id, a.submitted_at || a.started_at);
  for (const [id, progress] of Object.entries(d.grammar_progress || {})) for (const item of Object.values(progress || {})) put(id, item.updated_at);
  for (const r of d.idle_students || []) if (r.last) put(r.id, r.last);
  for (const p of d.profiles || []) put(p.id, p.active_at); // V13.218.1
  return last;
}
export function agoLabel(t, now = Date.now()) {
  if (!t) return '기록 없음';
  const diff = now - t;
  if (dayKey(t) === dayKey(now)) return diff < 3600000 ? `${Math.max(1, Math.floor(diff / 60000))}분 전` : `${Math.floor(diff / 3600000)}시간 전`;
  const days = Math.max(1, Math.round((new Date(dayKey(now)) - new Date(dayKey(t))) / DAY));
  return days < 14 ? `${days}일 전` : date(t);
}
function weekWork(d, now = Date.now()) {
  const start = weekStart(now), prev = start - 7 * DAY, rows = new Map();
  const row = id => rows.get(id) || rows.set(id, { count: 0, total: 0, scores: 0, prevTotal: 0 }).get(id);
  // V13.214 서버가 전체 기록으로 센 이번 주 · 지난주 숫자(session_digest). 첫 화면의 sessions는 오늘 것뿐이다.
  if (d.session_digest?.students) {
    for (const [id, r] of Object.entries(d.session_digest.students)) Object.assign(row(id), { count: r.week_count, total: r.week_total, scores: r.week_scores, prevTotal: r.prev_total });
    return rows;
  }
  for (const s of d.sessions) {
    const t = Number(s.created_at || 0);
    if (t >= start) { const r = row(s.student_id); r.count++; r.total += Number(s.total || 0); r.scores += Number(s.score ?? (s.total ? Math.round(s.correct / s.total * 100) : 0)); }
    else if (t >= prev) row(s.student_id).prevTotal += Number(s.total || 0);
  }
  return rows;
}
// Students to look after: not studied today, not seen this week, quiet for 3+ days.
function careGroups(d, cls = '') {
  const active = d.profiles.filter(p => p.active && !p.preview_owner_id && (!cls || p.class_name === cls));
  const today = todayStudentIds(d), last = lastActivityMap(d), start = weekStart();
  const byName = (a, b) => a.display_name.localeCompare(b.display_name, 'ko');
  const idle = new Map((d.idle_students || []).map(r => [r.id, r]));
  const todayMissing = active.filter(p => !today.has(p.id)).sort((a, b) => (last.get(b.id) || 0) - (last.get(a.id) || 0) || byName(a, b));
  const week = active.filter(p => idle.get(p.id)?.week ?? (last.get(p.id) || 0) < start).sort((a, b) => (last.get(a.id) || 0) - (last.get(b.id) || 0) || byName(a, b));
  const quiet = active.filter(p => { const t = last.get(p.id) || 0; return t >= start && Date.now() - t >= 3 * DAY; }).sort((a, b) => (last.get(a.id) || 0) - (last.get(b.id) || 0));
  return { active, today, last, groups: { today: todayMissing, week, quiet } };
}
// The student ids of one 챙겨야 할 학생 tab (for the 응원 코인 button).
export const careIds = (A, tab) => teacherAllView(A) ? (overviewCare(teacherOverview().data).groups[tab] || []).map(p => p.id) : (careGroups(A.data, scopeClass(A)).groups[tab] || []).map(p => p.id);
// V13.252 전체 보기의 챙겨 볼 학생: 서버 요약(GET /teacher/overview)의 학생 줄로 같은 세 묶음을 만든다(이름 옆에 학교 · 반).
function overviewCare(ov) {
  const rows = (ov?.students || []).filter(r => r.active).map(r => ({ id: r.id, display_name: r.name, class_name: r.class_name, school_id: r.school_id, avatar_key: r.avatar_key, today: r.today, last: r.last }));
  const start = ov?.week_start || weekStart(), last = new Map(rows.map(r => [r.id, r.last || 0]));
  const byName = (a, b) => a.display_name.localeCompare(b.display_name, 'ko');
  const groups = {
    today: rows.filter(r => !r.today).sort((a, b) => b.last - a.last || byName(a, b)),
    week: rows.filter(r => (r.last || 0) < start).sort((a, b) => a.last - b.last || byName(a, b)),
    quiet: rows.filter(r => r.last >= start && Date.now() - r.last >= 3 * DAY).sort((a, b) => a.last - b.last)
  };
  return { active: rows, last, groups };
}
// V13.252 "오늘" 맨 위 숫자 3개. 학교 보기는 첫 화면 자료로, 전체 보기는 서버 요약(학교별 합)으로 같은 기준으로 센다
// (server/teacher-overview.mjs). 반 칩을 고르면 그 반 학생만.
export function todayNumbers(d, cls = '', now = Date.now()) {
  const care = careGroups(d, cls), active = care.active;
  const practiced = active.filter(p => Number(p.stats?.practice_count || 0) > 0);
  const inCls = p => !cls || p.class_name === cls;
  const todayKey = dayKey(now);
  const ids = new Set(d.profiles.filter(inCls).map(p => p.id));
  return {
    students: active.length,
    today: active.length - care.groups.today.length,
    week_correct: active.reduce((n, p) => n + Number(p.stats?.week_correct || 0), 0),
    accuracy: practiced.length ? Math.round(practiced.reduce((n, p) => n + Number(p.stats?.accuracy || 0), 0) / practiced.length) : 0,
    disputes: cls ? 0 : (d.meaning_disputes || []).filter(item => item.status === 'pending').length,
    signups: newSignups(d, now).filter(inCls).length,
    tests: (d.sessions || []).filter(s => s.run_mode === 'test' && dayKey(s.created_at) === todayKey && ids.has(s.student_id)).length,
    questions: (d.sessions || []).filter(s => dayKey(s.created_at) === todayKey && ids.has(s.student_id)).reduce((n, s) => n + Number(s.total || 0), 0)
  };
}
function examPanel(d) {
  const rows = activeExamStatus(d);
  if (!rows.length) return '';
  return `<section class="panel exam-now-v1375"><div class="panel-head"><div><h2>진행 중인 실전시험</h2><span>마감 전 시험의 제출 현황</span></div></div>${rows.slice(0, 4).map(r => `<div class="exam-now-row"><b>${esc(r.exam.title)}</b><span class="exam-submit-state"><span class="done">완료 ${r.submitted.length}</span><span class="doing">응시 ${r.active.length}</span><span class="wait">미응시 ${r.missing.length}</span></span><small>${date(r.exam.due_at)} 마감</small></div>`).join('')}</section>`;
}
// V13.144: 오늘 서버 저장량(Cloudflare 무료 한도)이 70%를 넘으면 서버가 경고를 보낸다(90%면 급하지 않은 정리를 미룬다).
export function serverWriteWarning(d) {
  const w = d?.server_write_warning;
  if (!w?.text) return '';
  return `<div class="server-write-warning-v13144${w.defer ? ' defer' : ''}" role="status"><b>${esc(w.text)}</b><small>${w.defer ? '급하지 않은 정리는 내일로 미뤄요. 한국 시간 오전 9시에 다시 풀려요.' : '학생들의 저장은 그대로 돼요. 한국 시간 오전 9시에 다시 0부터 세요. 이 안내가 일주일에 한 번 넘게 뜨면 Cloudflare 유료 업그레이드(월 5달러~)를 하세요.'}</small></div>`;
}
// V13.214: Supabase 백업이 6시간 넘게 안 되면 서버가 경고를 보낸다(학생 데이터는 서버 안에 그대로 저장돼요).
export function serverBackupWarning(d) {
  const w = d?.server_backup_warning;
  if (!w?.text) return '';
  const guide = /^https:\/\/github\.com\//.test(String(w.guide_url || '')) ? ` <a href="${esc(w.guide_url)}" target="_blank" rel="noopener">안내서 보기</a>` : '';
  return `<div class="server-write-warning-v13144 defer backup-warning-v13214" role="status"><b>${esc(w.text)} —${guide}</b><small>학생 기록은 서버에 그대로 저장되고 있어요. 바깥 백업 사본(Supabase)만 멈췄어요${w.detail ? `: ${esc(w.detail)}` : ''}.</small></div>`;
}
// V13.244: 서버가 예산을 넘은 묶음에서 끝난 게임 방 같은 것을 자동으로 정리하면 이번 주 내역을 한 줄로 보여 준다.
export function serverAutoclean(d) {
  const w = d?.server_autoclean;
  if (!w?.text) return '';
  return `<div class="server-autoclean-v13244" role="status"><small>${esc(w.text)} · 학생 기록 · 성적 · 펫 · 코인은 지우지 않아요.</small></div>`;
}
// V13.259 "오늘" = 오늘 할 일(카드에서 바로 처리) + 아래 숫자 3개(modules/teacher-today.js).
// 예전 오늘 화면의 반 대항전 · 진행 중 실전시험은 수업 → 진행 중, 실전시험 결과는 결과 → 실전시험 결과, 어법 · 어휘 분석은 결과 → 어법 · 어휘,
// 학생 활동은 학생 메뉴 아래(③ 학생 상세 창 전까지 임시), 챙겨 볼 학생은 할 일 카드("n일 넘게 안 들어온 학생") + 학생 빠른 필터로 옮겼다.
// 만들기 메뉴(공지 · 코인 선물 · 교실 게임 · 보상 이벤트 · 10초 챌린지)는 수업 화면의 카드로 옮겼다.
function dashboard(A) {
  const all = teacherAllView(A), cls = all ? '' : scopeClass(A);
  const today = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'Asia/Seoul' });
  const where = all ? `전체 ${num(allSchools(A).length)}개 학교` : `${esc(A.data.profile.active_school)}${cls ? ` · ${esc(cls)}` : ''}`;
  const head = `<div class="tt-page-head t2-head"><div><h2>오늘 할 일</h2><small>${today} · ${where}</small></div></div>`;
  const d = A.data;
  const warnings = `${serverWriteWarning(d)}${serverBackupWarning(d)}${serverAutoclean(d)}`;
  return todayPage(A, { all, cls, where: all ? `${where} 합` : where, schoolName: id => schoolName(A, id), head, warnings, after: all ? schoolTable() : '' });
}
// 전체 보기의 학교별 한 줄 표(대응표 "빠짐 후보" — 이번에는 지우지 않고 오늘 숫자 아래에 접어 둔다).
function schoolTable() {
  const schools = teacherOverview().data?.schools || [];
  if (!schools.length) return '';
  return `<details class="t2-fold"><summary><b>학교별 숫자</b><small>${num(schools.length)}개 학교 · 줄을 누르면 그 학교로 가요</small>${icon('chevron')}</summary>
    <section class="panel tt-schools" aria-label="학교별 오늘">
      <div class="panel-head"><div><h2>학교별</h2><span>줄을 누르면 그 학교 화면으로 가요</span></div></div>
      <div class="tt-school-rows" role="table" aria-label="학교별 숫자">
        <div class="tt-school-row head" role="row"><span role="columnheader">학교</span><span role="columnheader">학생</span><span role="columnheader">오늘 공부</span><span role="columnheader">이번 주 단어</span><span role="columnheader">평균 정답률</span></div>
        ${schools.length ? schools.map(r => `<button type="button" class="tt-school-row" role="row" data-scope="${esc(r.id)}"><b role="cell">${esc(r.name)}<small>${r.division === 'middle' ? '중등' : '고등'}</small></b><span role="cell" data-label="학생">${num(r.students)}명</span><span role="cell" data-label="오늘 공부">${num(r.today)}명</span><span role="cell" data-label="이번 주 단어">${num(r.week_correct)}개</span><span role="cell" data-label="평균 정답률">${r.accuracy ? `${num(r.accuracy)}%` : '-'}</span></button>`).join('') : emptyLine(data ? '맡은 학교가 없어요.' : '불러오는 중…')}
      </div>
    </section></details>`;
}
// V13.259 결과 → 어법 · 어휘(예전 오늘 화면 아래 접힌 "어법·어휘 분석"을 그대로 옮김).
function grammarPage(A) {
  if (teacherAllView(A)) return pickForResults(A);
  const d = A.data, cls = scopeClass(A);
  const care = careGroups(d, cls);
  const grammar = grammarSummary(d, A.school);
  const weak = grammarWeakness(d, A.school);
  const activeStudents = care.active;
  const grammarAttention = [...grammar.studentRows].filter(row => inScope(A, row.student)).sort((a, b) => a.masters - b.masters || a.touched - b.touched).slice(0, 6);
  const grammarUsed = grammar.touched > 0 || weak.choices.length > 0;
  return `${resultsTabs(A)}
    <details class="panel grammar-fold-v1375" open>
      <summary><span><b>어법·어휘 분석</b><small>${grammarUsed ? `완성 ${grammar.percent}% · 오답 ${weak.choices.reduce((n, item) => n + item.count, 0)}건` : '학생들이 어법·어휘를 공부하면 여기에 쌓여요'}</small></span>${icon('chevron')}</summary>
      <div class="v136-dashboard-grid">
        <section class="v136-grammar">
          <div class="panel-head"><div><h2>어법·어휘 완성</h2><span>${esc(A.school)} 시험범위 · ${grammar.passages.length}지문 기준</span></div><span class="v136-count">${grammar.percent}%</span></div>
          <div class="v136-master-bar"><i style="width:${grammar.percent}%"></i></div>
          <div class="v136-master-summary"><b>${grammar.mastered}</b><span>/ ${activeStudents.length * grammar.passages.length} 학생·지문 완성</span></div>
          <div class="v136-mini-list">${grammarAttention.length ? grammarAttention.map(row => `
            <button data-student="${row.student.id}"><span><b>${esc(row.student.display_name)}</b><small>${esc(row.student.class_name)} · 학습 ${row.touched}/${row.total}</small></span><strong>${row.masters}/${row.total}</strong></button>
          `).join('') : emptyLine('등록된 활성 학생이 없어요.')}</div>
        </section>
        <section>
          <div class="panel-head"><div><h2>많이 틀린 어법 포인트</h2><span>현재 저장된 1차 오답 기준</span></div><span class="v136-count warn">${weak.choices.reduce((n, item) => n + item.count, 0)}건</span></div>
          <div class="v136-weak-list">${weak.choices.length ? weak.choices.slice(0, 5).map((item, index) => `
            <div><span class="v136-rank">${index + 1}</span><div class="grow"><b>${esc(passageNumberLabel(item.passage))} · 정답 ${esc(item.answer)}</b><small>${esc(item.type)} · ${esc(item.passage.subtitle || item.passage.title)}</small></div><strong>${item.count}명</strong></div>
          `).join('') : emptyLine('아직 누적된 어법·어휘 오답이 없어요.')}</div>
        </section>
      </div>
      <div class="panel-head"><div><h2>취약 지문 TOP</h2><span>학생들의 1차 오답이 많이 쌓인 지문</span></div></div>
      <div class="v136-passage-grid">${weak.passages.length ? weak.passages.slice(0, 6).map((item, index) => `
        <div><span>${index + 1}</span><strong>${esc(passageNumberLabel(item.passage))}</strong><small>${esc(item.passage.subtitle || item.passage.title)}</small><b>${item.count}건 오답</b></div>
      `).join('') : emptyLine('어법·어휘 학습 데이터가 쌓이면 지문별 취약도가 나와요.')}</div>
    </details>
  `;
}
// V13.75 학생 관리: quick filters, sortable columns, one compact row per student.
// V13.259 빠른 필터에 "n일 넘게 쉼"(오늘 할 일 카드와 같은 기준, 관리 → 설정의 3 · 5 · 7일). 예전 오늘 화면 "챙겨 볼 학생"의 묶음과 응원 코인이 여기로 왔다.
const idleDaysNow = () => Number(teacherTodoData().data?.idle_days || 0) || 5;
const QUICK_BASE = [['', '전체'], ['new', '새로 가입'], ['today', '오늘 안 함'], ['week', '이번 주 미접속'], ['idle', ''], ['low', '정답률 60% 미만'], ['off', '일시 중지']];
const quickList = () => QUICK_BASE.map(([k, label]) => [k, k === 'idle' ? `${idleDaysNow()}일 넘게 쉼` : label]);
const CHEER_QUICK = ['today', 'week', 'idle'];
// 빠른 필터가 "오늘 안 함 · 이번 주 미접속 · n일 넘게 쉼"이면 그 학생들에게 응원 코인(학교 보기는 코인 선물 창, 전체 보기는 응원 코인 창).
const cheerButton = (A, ids, quick) => {
  A.quickIds = CHEER_QUICK.includes(quick) ? ids : [];
  return A.quickIds.length ? `<button type="button" class="btn small t2-pink st-cheer" data-action="cheer-quick">${icon('gift')} ${num(ids.length)}명에게 응원 코인</button>` : '';
};
const SORTS = { name: '이름', recent: '최근 활동', today: '오늘', week: '이번 주', accuracy: '정답률', weak: '취약 단어' };
export function studentFiltered(A) {
  if (teacherAllView(A)) return studentFilteredAll(A);
  const d = A.data, q = (A.search || '').toLowerCase();
  const care = careGroups(d), work = weekWork(d);
  A.classFilter = scopeClass(A); // V13.252 반은 위쪽 반 칩으로 고른다(예전 반 고르기 칸 대신).
  const idleMs = idleDaysNow() * DAY, now = Date.now();
  const sets = { today: new Set(care.groups.today.map(p => p.id)), week: new Set(care.groups.week.map(p => p.id)), new: new Set(newSignups(d).map(p => p.id)),
    idle: new Set(care.active.filter(p => now - Math.max(care.last.get(p.id) || 0, Number(p.created_at || 0)) >= idleMs).map(p => p.id)) };
  const QUICK = quickList();
  const quick = QUICK.some(([k]) => k === A.studentQuick) ? A.studentQuick : '';
  const pass = p => (!A.classFilter || p.class_name === A.classFilter) && `${p.display_name} ${p.username}`.toLowerCase().includes(q) && (
    !quick ? true : quick === 'off' ? !p.active : quick === 'low' ? p.active && p.stats.practice_count > 0 && p.stats.accuracy < 60 : sets[quick].has(p.id));
  const count = key => d.profiles.filter(p => (!A.classFilter || p.class_name === A.classFilter) && (key === 'off' ? !p.active : key === 'low' ? p.active && p.stats.practice_count > 0 && p.stats.accuracy < 60 : key ? sets[key].has(p.id) : true)).length;
  const sort = SORTS[A.studentSort] ? A.studentSort : 'recent', dir = A.studentSortDir === 'asc' ? 1 : -1;
  const value = p => ({ name: p.display_name, recent: care.last.get(p.id) || 0, today: p.stats.today_total || 0, week: work.get(p.id)?.total || 0, accuracy: p.stats.accuracy || 0, weak: p.stats.weak || 0 }[sort]);
  const list = d.profiles.filter(pass).sort((a, b) => { const x = value(a), y = value(b); return (typeof x === 'string' ? x.localeCompare(y, 'ko') * -dir : (x - y) * dir) || a.display_name.localeCompare(b.display_name, 'ko'); });
  const th = (key, label) => `<th${key === 'accuracy' ? ' class="num"' : ''}><button type="button" data-student-sort="${key}" class="${sort === key ? 'on' : ''}" aria-label="${label}로 정렬">${label}${sort === key ? (dir > 0 ? ' ↓' : ' ↑') : ''}</button></th>`;
  const chips = `<div class="st-quick-v1375" role="group" aria-label="빠른 필터">${QUICK.map(([k, label]) => `<button type="button" data-student-quick="${k}" class="${quick === k ? 'on' : ''}">${label}<b>${count(k)}</b></button>`).join('')}${cheerButton(A, d.profiles.filter(pass).filter(p => p.active).map(p => p.id), quick)}</div>`;
  if (!d.profiles.length) return chips + emptyLine('등록된 학생이 없어요.', '학생 등록으로 첫 계정을 만들어 주세요.');
  if (!list.length) return chips + (quick === 'new' ? emptyLine('최근 7일에 새로 가입한 학생이 없어요.', '가입 코드로 가입한 학생이 여기에 나와요.') : emptyLine('조건에 맞는 학생이 없어요.', '다른 필터를 골라 보세요.'));
  // V13.141: 새로 가입한 학생은 이름·반을 이 자리에서 바로 고친다.
  if (quick === 'new') return `${chips}<div class="table-scroll"><table class="student-ops-table new-signup-table-v13141"><thead><tr><th>이름</th><th>반</th><th>아이디</th><th>가입</th><th></th></tr></thead><tbody>${list.map(p => `<tr data-new-row="${p.id}"><td><input class="new-name" aria-label="${esc(p.display_name)} 이름" value="${esc(p.display_name)}" maxlength="40"></td><td><select class="new-class" aria-label="${esc(p.display_name)} 반">${[...new Set([...divisionClasses(A), p.class_name])].map(c => `<option ${c === p.class_name ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></td><td><small>${esc(p.username)}</small></td><td><small>${agoLabel(p.created_at)}</small></td><td class="st-act"><button type="button" class="btn small" data-new-student-save="${p.id}">저장</button></td></tr>`).join('')}</tbody></table></div><p class="st-count-v1375">최근 7일 동안 가입 코드로 가입한 학생 ${num(list.length)}명</p>`;
  return `${chips}<div class="table-scroll"><table class="student-ops-table st-table-v1375"><thead><tr>${th('name', '학생')}<th>반</th>${th('recent', '최근 활동')}${th('today', '오늘')}${th('week', '이번 주')}${th('accuracy', '정답률')}${th('weak', '취약 단어')}<th></th></tr></thead><tbody>${list.map(p => {
    const w = work.get(p.id), t = care.last.get(p.id) || 0, late = p.active && Date.now() - t >= 3 * DAY;
    return `<tr class="${p.active ? '' : 'off'}"><td class="tv2-cell-name"><button class="table-name" data-student="${p.id}">${avatar(p.avatar_key, { size: 'mini' })}<div><strong>${esc(p.display_name)}</strong><small>Lv.${p.stats.level} · ${esc(p.username)}${p.active ? '' : ' · 일시 중지'}</small></div></button></td><td data-label="반">${esc(p.class_name)}</td><td data-label="최근 활동"><span class="st-when ${late ? 'late' : ''}">${agoLabel(t)}</span></td><td data-label="오늘"><strong>${num(p.stats.today_total)}</strong><small>문제</small></td><td data-label="이번 주"><strong>${num(w?.total || 0)}</strong><small>문제 · ${num(w?.count || 0)}회</small></td><td data-label="정답률" class="num"><div class="stat-bar"><div class="progress"><i style="width:${p.stats.accuracy}%"></i></div><span class="${p.stats.practice_count && p.stats.accuracy < 60 ? 'lo' : ''}">${p.stats.practice_count ? `${p.stats.accuracy}%` : '-'}</span></div></td><td data-label="취약 단어">${num(p.stats.weak)}개</td><td class="st-act"><button type="button" class="icon-button st-gift" data-gift-to="${p.id}" aria-label="${esc(p.display_name)}에게 코인 선물" title="코인 선물">${icon('gift')}</button></td></tr>`;
  }).join('')}</tbody></table></div><p class="st-count-v1375">${num(list.length)}명 표시 · 이름을 누르면 기록과 계정 관리가 열려요</p>`;
}
// V13.252 전체 보기의 학생 표: 맡은 모든 학교 학생을 한 표로(학교 · 반 열 · 검색 · 빠른 필터). 서버 요약(GET /teacher/overview)의 칸만 쓴다.

function studentFilteredAll(A) {
  const ov = teacherOverview(), data = ov.data;
  if (!data) return ov.error ? `<p class="tt-empty" role="alert">${esc(ov.error)} 새로고침을 눌러 주세요.</p>` : emptyLine('학생 목록을 불러오는 중…');
  const q = (A.search || '').toLowerCase(), start = data.week_start || weekStart();
  const idleMs = idleDaysNow() * DAY, now = Date.now(), QUICK_ALL = quickList();
  const tests = { new: r => r.new, today: r => r.active && !r.today, week: r => r.active && (r.last || 0) < start, idle: r => r.active && !r.new && now - (r.last || 0) >= idleMs, low: r => r.active && r.practice_count > 0 && r.accuracy < 60, off: r => !r.active };
  const quick = QUICK_ALL.some(([k]) => k === A.studentQuick) ? A.studentQuick : '';
  const pass = r => (!quick || tests[quick](r)) && `${r.name} ${r.username} ${schoolName(A, r.school_id)} ${r.class_name}`.toLowerCase().includes(q);
  const sort = ['name', 'school', 'recent', 'today', 'week', 'accuracy'].includes(A.studentSort) ? A.studentSort : 'recent', dir = A.studentSortDir === 'asc' ? 1 : -1;
  const order = new Map(allSchools(A).map((x, i) => [x.id, i]));
  const value = r => ({ name: r.name, school: (order.get(r.school_id) ?? 99) * 100, recent: r.last || 0, today: r.today_total, week: r.week_total, accuracy: r.accuracy }[sort]);
  const list = data.students.filter(pass).sort((a, b) => { const x = value(a), y = value(b); return (typeof x === 'string' ? x.localeCompare(y, 'ko') * -dir : (x - y) * dir) || (order.get(a.school_id) ?? 99) - (order.get(b.school_id) ?? 99) || a.class_name.localeCompare(b.class_name, 'ko') || a.name.localeCompare(b.name, 'ko'); });
  const th = (key, label, cls = '') => `<th${cls ? ` class="${cls}"` : ''}><button type="button" data-student-sort="${key}" class="${sort === key ? 'on' : ''}" aria-label="${label}로 정렬">${label}${sort === key ? (dir > 0 ? ' ↓' : ' ↑') : ''}</button></th>`;
  const chips = `<div class="st-quick-v1375" role="group" aria-label="빠른 필터">${QUICK_ALL.map(([k, label]) => `<button type="button" data-student-quick="${k}" class="${quick === k ? 'on' : ''}">${label}<b>${num(k ? data.students.filter(tests[k]).length : data.students.length)}</b></button>`).join('')}${cheerButton(A, data.students.filter(pass).filter(r => r.active).map(r => r.id), quick)}</div>`;
  if (!list.length) return chips + emptyLine('조건에 맞는 학생이 없어요.', '다른 필터를 골라 보세요.');
  return `${chips}<div class="table-scroll"><table class="student-ops-table st-table-v1375 tt-all-table"><thead><tr>${th('name', '학생')}${th('school', '학교')}<th>반</th>${th('recent', '최근 활동')}${th('today', '오늘')}${th('week', '이번 주')}${th('accuracy', '정답률', 'num')}</tr></thead><tbody>${list.map(r => {
    const late = r.active && Date.now() - (r.last || 0) >= 3 * DAY;
    return `<tr class="${r.active ? '' : 'off'}"><td class="tv2-cell-name"><button class="table-name" data-scope-student="${esc(r.school_id)}|${esc(r.id)}">${avatar(r.avatar_key, { size: 'mini' })}<div><strong>${esc(r.name)}</strong><small>${esc(r.username)}${r.active ? '' : ' · 일시 중지'}</small></div></button></td><td data-label="학교">${esc(schoolName(A, r.school_id))}</td><td data-label="반">${esc(r.class_name)}</td><td data-label="최근 활동"><span class="st-when ${late ? 'late' : ''}">${agoLabel(r.last)}</span></td><td data-label="오늘"><strong>${num(r.today_total)}</strong><small>문제</small></td><td data-label="이번 주"><strong>${num(r.week_total)}</strong><small>문제 · ${num(r.week_count)}회</small></td><td data-label="정답률" class="num"><div class="stat-bar"><div class="progress"><i style="width:${r.accuracy}%"></i></div><span class="${r.practice_count && r.accuracy < 60 ? 'lo' : ''}">${r.practice_count ? `${r.accuracy}%` : '-'}</span></div></td></tr>`;
  }).join('')}</tbody></table></div><p class="st-count-v1375">${num(list.length)}명 표시 · 이름을 누르면 그 학교로 가서 기록이 열려요</p>`;
}
function students(A) {
  const all = teacherAllView(A);
  // 학생 등록 · 코인 선물은 학교마다라 전체 보기에서는 학교를 먼저 고른다. 큰 버튼은 학생 등록 하나.
  const add = all ? `<button type="button" class="btn primary" data-pick-school="add-student">${icon('plus')} 학생 등록</button>` : `<button type="button" class="btn primary" data-action="add-student">${icon('plus')} 학생 등록</button>`;
  const gift = all ? '' : `<button type="button" class="btn secondary gift-btn-v1373" data-action="gift">${icon('gift')} 코인 선물</button>`;
  const toolbar = `<div class="toolbar st-toolbar-v1375"><div class="search">${icon('search')}<input id="student-search" aria-label="학생 검색" placeholder="${all ? '이름 · 아이디 · 학교 · 반 검색' : '이름 또는 아이디 검색'}" value="${esc(A.search || '')}"></div>${gift}${add}</div>`;
  // V13.259 반 전체 학년 올리기 · 반별 가입 코드는 관리 → 학년 올리기 · 가입 코드(관리자). 관리 메뉴가 없는 선생님 권한은 가입 코드를 여기 그대로 둔다.
  // 학생 활동(예전 오늘 화면)은 ③ 학생 상세 창이 생기기 전까지 이 화면 아래에 둔다.
  const head = `<div class="tt-page-head"><div><h2>학생</h2><small>${all ? '맡은 학교 전체' : esc(A.data.profile.active_school || '')}${!all && scopeClass(A) ? ` · ${esc(scopeClass(A))}` : ''}</small></div></div>`;
  const admin = isAdminTeacher(A);
  if (all) return `${head}${toolbar}<section class="panel st-panel-v1375" id="student-table">${studentFiltered(A)}</section>${admin ? '<p class="tt-note">반 전체 학년 올리기와 반별 가입 코드는 관리 메뉴에 있어요.</p>' : '<p class="tt-note">반별 가입 코드와 학생 활동은 학교를 고르면 나와요.</p>'}`;
  return `${head}${toolbar}<section class="panel st-panel-v1375" id="student-table">${studentFiltered(A)}</section>${admin ? '' : signupCodePanel(A)}${activityFold(A.data)}`;
}
// V13.249 반 전체 학년 올리기: 지금 고른 학교의 한 반 학생을 모두 다른 반으로(예: 원일중 중3 → 예비고1, 기말 뒤 중2 → 중3).
// 미리보기(GET /teacher/class-move)로 "중3 12명 → 예비고1"을 먼저 보고, 옮기기 버튼 → 한 번 더 확인 → POST.
function classMovePanel(A) {
  if (!isAdminTeacher(A)) return ''; // V13.258 반 전체 학년 올리기는 관리자만(서버도 막는다)
  const classes = divisionClasses(A);
  if (classes.length < 2) return '';
  const form = A.classMove ||= { from: classes[classes.length - 2], to: classes[classes.length - 1] };
  if (!classes.includes(form.from)) form.from = classes[classes.length - 2];
  if (!classes.includes(form.to)) form.to = classes[classes.length - 1];
  const counts = c => A.data.profiles.filter(p => p.class_name === c && !p.preview_owner_id).length;
  const opt = sel => classes.map(c => `<option value="${esc(c)}" ${c === sel ? 'selected' : ''}>${esc(c)} (${num(counts(c))}명)</option>`).join('');
  const v = A.classMovePreview && A.classMovePreview.from === form.from && A.classMovePreview.to === form.to && A.classMovePreview.school_id === A.data.profile.active_school_id ? A.classMovePreview : null;
  const blocked = v && (!v.count || v.already || v.testing);
  const box = !v ? '<p class="tiny muted">반을 고르고 <b>미리보기</b>를 누르면 옮길 학생 수와 이름이 먼저 나와요. 아직 아무것도 바뀌지 않아요.</p>'
    : `<div class="class-move-preview" data-class-move-preview>
      <div class="class-move-head"><b>${esc(v.school)} ${esc(v.from)} ${num(v.count)}명</b><span aria-hidden="true">→</span><b>${esc(v.to)}</b></div>
      ${v.count ? `<p class="class-move-names">${v.names.map(esc).join(' · ')}${v.count > v.names.length ? ` 외 ${num(v.count - v.names.length)}명` : ''}</p>` : `<p class="class-move-warn">${esc(v.from)} 반에 옮길 학생이 없어요.</p>`}
      <ul class="class-move-notes">
        <li>펫 · 코인 · 경험치 · 레벨 · 연습 기록 · 단어 기록은 그대로예요. 학생은 다시 로그인하지 않아도 돼요.</li>
        <li>단어 · 시험 범위는 ${esc(v.to)} 책으로 바뀌어요. ${esc(v.to)} 단어가 아직 없으면 학생 화면에 "새 단어 준비 중"이 나와요.</li>
        ${v.exams.length || v.assignments.length ? `<li class="class-move-warn">${esc(v.from)} 대상 진행 중 ${v.exams.length ? `시험 ${num(v.exams.length)}개(${v.exams.map(e => esc(e.title)).join(', ')})` : ''}${v.exams.length && v.assignments.length ? ' · ' : ''}${v.assignments.length ? `과제 ${num(v.assignments.length)}개(${v.assignments.map(a => esc(a.title)).join(', ')})` : ''}는 옮길 때 <b>닫혀요</b>(기록은 남아요). 나중에 새로 ${esc(v.from)}이 된 학생에게 다시 보이지 않게 하려는 거예요.</li>` : ''}
        ${v.already ? `<li class="class-move-warn">${esc(v.to)} 반에 이미 학생 ${num(v.already)}명이 있어 옮길 수 없어요. 두 반이 섞이지 않게 ${esc(v.to)} 반을 먼저 옮겨 주세요.</li>` : ''}
        ${v.testing ? `<li class="class-move-warn">${esc(v.from)} 학생 ${num(v.testing)}명이 지금 시험을 보고 있어요. 시험이 끝난 뒤 옮겨 주세요.</li>` : ''}
      </ul>
      <button type="button" class="btn primary" data-class-move-go ${blocked ? 'disabled' : ''}>${esc(v.from)} ${num(v.count)}명을 ${esc(v.to)}(으)로 옮기기</button>
    </div>`;
  return `<section class="panel class-move-v13249" id="class-move"><div class="panel-head"><div><h2>반 전체 학년 올리기</h2><span>${esc(A.school || '')} 한 반 학생을 한꺼번에 다른 반으로 옮겨요 · 같은 학교 안에서만</span></div></div>
    <div class="class-move-pick"><label class="field"><span>옮길 반</span><select id="class-move-from" aria-label="옮길 반">${opt(form.from)}</select></label><span class="class-move-arrow" aria-hidden="true">→</span><label class="field"><span>새 반</span><select id="class-move-to" aria-label="새 반">${opt(form.to)}</select></label><button type="button" class="btn secondary" data-class-move-preview-btn>미리보기</button></div>
    ${box}
  </section>`;
}
// V13.141 반별 가입 코드: 학생은 이 코드를 넣어야 가입할 수 있고, 코드가 학교·반을 정한다.
// 꺼진 반이나 코드가 없는 반에는 가입이 안 된다. 새 코드를 만들면 옛 코드는 바로 못 쓴다.
export function newSignups(d, now = Date.now()) { return (d.profiles || []).filter(p => p.self_signup && Number(p.created_at || 0) >= now - 7 * DAY); }
function signupCodePanel(A) {
  const rows = A.data.signup_codes || [];
  return `<section class="panel signup-codes-v13141" id="signup-codes"><div class="panel-head"><div><h2>반별 가입 코드</h2><span>학생은 이 코드로 가입해요 · 학교와 반이 자동으로 정해져요</span></div></div>
    ${rows.length ? `<div class="table-scroll"><table class="student-ops-table signup-code-table"><thead><tr><th>학교</th><th>반</th><th>가입 코드</th><th>가입</th><th></th></tr></thead><tbody>${rows.map(r => {
      const key = `${esc(r.school_id)}|${esc(r.class_name)}`;
      return `<tr class="${r.active ? '' : 'off'}"><td>${esc(r.school)}</td><td>${esc(r.class_name)}</td><td><code class="signup-code">${r.code ? esc(r.code) : '—'}</code></td><td>${r.code ? `<button type="button" class="signup-code-switch ${r.active ? 'on' : ''}" role="switch" aria-checked="${r.active}" data-signup-code-toggle="${key}" aria-label="${esc(r.school)} ${esc(r.class_name)} 가입 ${r.active ? '끄기' : '켜기'}"><i></i>${r.active ? '켜짐' : '꺼짐'}</button>` : '<small>코드 없음 · 가입 막힘</small>'}</td><td class="st-act"><button type="button" class="btn small secondary" data-signup-code-new="${key}">새 코드 만들기</button></td></tr>`;
    }).join('')}</tbody></table></div>` : '<div class="v136-empty-line">맡은 학교가 없어요.</div>'}
  </section>`;
}
const aliasSourceLabel = source => source === 'appeal' ? '학생 이의제기' : source === 'teacher' ? '선생님 추가' : '기존 허용답';
export function vocabTable(A) {
  const q = (A.vocabSearch || '').toLowerCase(), { words } = getRanges(A, A.school, null, { shared: false });
  const middle = A.data.profile.active_division === 'middle';
  const list = words.filter(w => {
    const searchMatch = `${w.word} ${w.meaning}`.toLowerCase().includes(q);
    const rangeMatch = !A.vocabRange || w.range_code === A.vocabRange;
    const gradeMatch = !middle || !A.vocabGrade || w.grade === A.vocabGrade;
    return searchMatch && rangeMatch && gradeMatch;
  });
  const gradeHead = middle ? '<th>학년</th>' : '';
  // V13.75 one chip per range (with its word count): pick a range instead of scrolling.
  const counts = new Map();
  for (const w of words) if (!middle || !A.vocabGrade || w.grade === A.vocabGrade) counts.set(w.range_code, (counts.get(w.range_code) || 0) + 1);
  // V13.112: a school with both 기말고사 and 중간고사 ranges gets a small label before each group of chips.
  const chip = ([code, n]) => `<button type="button" data-vocab-range="${esc(code)}" class="${A.vocabRange === code ? 'on' : ''}">${esc(recordRangeLabel({ division: middle ? 'middle' : 'high', school: A.school }, code))}<b>${num(n)}</b></button>`;
  const periods = periodGroups(A, [...counts.keys()]);
  const rangeChips = periods[0].period ? periods.map(group => `<span class="vocab-period-tag ${group.period}">${group.label}</span>${group.codes.map(code => chip([code, counts.get(code)])).join('')}`).join('') : [...counts].map(chip).join('');
  const chips = counts.size > 1 ? `<div class="vocab-ranges-v1375" role="group" aria-label="범위 고르기"><button type="button" data-vocab-range="" class="${A.vocabRange ? '' : 'on'}">전체<b>${num([...counts.values()].reduce((n, c) => n + c, 0))}</b></button>${rangeChips}</div>` : '';
  return `${chips}<div class="panel-head"><div><h2>${A.school} 단어장</h2><span>원본 뜻은 유지하고, 기본 유효답과 승인된 허용 뜻의 출처를 따로 관리합니다.</span></div><span>${list.length}개 단어</span></div><div class="table-scroll"><table class="vocab-table"><thead><tr>${gradeHead}<th>범위</th><th>영어</th><th>기본 뜻</th><th>허용 뜻</th><th>관리</th></tr></thead><tbody>${list.slice(0, vocabLimit(A)).map(w => {
    const aliases = A.data.meaning_aliases?.[w.id] || [];
    const meta = A.data.meaning_alias_meta?.[w.id] || [];
    const aliasHtml = aliases.map(alias => {
      const item = meta.find(entry => String(entry.value) === String(alias));
      const source = item?.source || 'legacy';
      return `<span class="meaning-alias source-${source}" title="${esc(aliasSourceLabel(source))}">${esc(alias)}<small>${esc(aliasSourceLabel(source))}</small></span>`;
    }).join('');
    return `<tr>${middle ? `<td><span class="pill">${esc(w.grade || '-')}</span></td>` : ''}<td>${esc(w.range_code)}</td><td><strong>${esc(w.word)}</strong></td><td>${esc(w.meaning)}</td><td><span class="meaning-alias auto">기본 유효답<small>자동</small></span>${aliasHtml}</td><td><button class="text-button" data-meaning-alias="${esc(w.id)}">허용 뜻 관리</button></td></tr>`;
  }).join('')}</tbody></table></div>${list.length > vocabLimit(A) ? `<button class="btn full vocab-more-v1365" data-action="vocab-more">더 보기 (${list.length - vocabLimit(A)}개 남음)</button>` : ''}`;
}
// V13.65: 80 rows first (was 400 at once, which made this tab slow to open on phones);
// "더 보기" adds 200, and search still looks through every word.
const VOCAB_FIRST = 80, VOCAB_STEP = 200;
const vocabLimit = A => A.vocabLimit || VOCAB_FIRST;
export function moreVocab(A) { A.vocabLimit = vocabLimit(A) + VOCAB_STEP; }
// V13.252 단어 탭 = 단어 데이터 + 뜻 이의제기(위쪽 작은 탭, 처리할 이의제기 수).
// 전체 보기에서는 학교를 먼저 고른다: 범위 이름(예: 24번 · 1과)과 단어장이 학교마다 달라 섞으면 헷갈리고,
// 모든 학교 단어장을 한꺼번에 받으면 첫 화면 예산(400KB)을 넘는다.
const booksTabs = A => wordsHome(A) + subTabs(A, [['books', '단어 데이터'], ['disputes', '뜻 이의제기', (A.data.meaning_disputes || []).filter(item => item.status === 'pending').length]]);
const pickForBooks = A => pickSchoolPage(A, { why: '단어장과 범위 이름(24번 · 1과 …)이 학교마다 달라서, 학교를 하나 골라서 봐요.', what: '숫자는 그 학교에서 처리할 뜻 이의제기예요.', count: r => r.disputes ? `이의제기 ${num(r.disputes)}건` : '' });
function books(A) {
  if (teacherAllView(A)) return wordsHome(A) + pickForBooks(A);
  const middle = A.data.profile.active_division === 'middle';
  // 중등 학년(중2 · 중3 …)은 위쪽 반 칩으로 고른다.
  A.vocabGrade = middle ? scopeClass(A) : '';
  const importButton = middle && isAdminTeacher(A) ? `<button class="btn primary" data-action="vocab-import">${icon('plus')} 단어 파일 등록</button>` : '';
  return `${booksTabs(A)}<div class="toolbar books-toolbar-v1375"><div class="search">${icon('search')}<input id="vocab-search" aria-label="단어 검색" placeholder="영어 또는 뜻 검색" value="${esc(A.vocabSearch || '')}"></div>${importButton}</div><section class="panel" id="vocab-table">${vocabTable(A)}</section>`;
}
function disputes(A) {
  if (teacherAllView(A)) return wordsHome(A) + pickForBooks(A);
  const all = A.data.meaning_disputes || [];
  const pending = all.filter(item => item.status === 'pending');
  const groups = new Map();
  for (const item of pending) {
    const key = item.word_id + '|' + item.answer_normalized;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const cards = [...groups.values()].sort((a, b) => b.length - a.length || b[0].created_at - a[0].created_at).map(items => {
    const first = items[0];
    const students = items.map(item => A.data.profiles.find(p => p.id === item.student_id)?.display_name || '학생');
    return `<article class="dispute-card"><div class="dispute-main"><div><span class="pill blue">${items.length}명 이의제기</span><h3>${esc(first.word)}</h3><p>기본 뜻 <b>${esc(first.meaning)}</b></p><div class="dispute-answer">학생 답 <strong>${esc(first.answer)}</strong></div><small>${esc([...new Set(students)].join(' · '))}</small></div><div class="dispute-actions"><button class="btn small secondary" data-dispute-global="${first.id}">전체 정답 인정</button><button class="btn small" data-dispute-reject="${first.id}">오답 유지</button></div></div><div class="dispute-students">${items.map(item => { const student = A.data.profiles.find(p => p.id === item.student_id); return `<div><span><b>${esc(student?.display_name || '학생')}</b><small>${item.source_type === 'exam' ? '실전시험' : '단어 연습'} · ${date(item.created_at)}</small></span><button class="text-button" data-dispute-once="${item.id}">이번 학생만 인정</button></div>`; }).join('')}</div></article>`;
  }).join('');
  const history = all.filter(item => item.status !== 'pending').slice(0, 20).map(item => {
    const label = item.status === 'approved_auto' ? '자동 인정' : item.status === 'approved_global' ? '전체 인정' : item.status === 'approved_once' ? '이번만 인정' : '오답 유지';
    return `<div class="teacher-feed"><span class="pill ${item.status.startsWith('approved') ? 'green' : ''}">${label}</span><div class="grow"><p><b>${esc(item.word)}</b> · ${esc(item.answer)}</p><small>${date(item.resolved_at || item.created_at)}</small></div></div>`;
  }).join('');
  return `${booksTabs(A)}<section class="panel"><div class="panel-head"><div><h2>뜻쓰기 이의제기</h2><span>${esc(A.school)} · 검토 대기 ${num(pending.length)}건 · ${groups.size}개 표현</span></div></div>${pending.length ? '<p class="tt-note"><b>전체 정답 인정</b>을 누르면 허용 뜻에 저장되고, 같은 답을 낸 학생이 다시 채점돼요.</p>' : ''}<div class="dispute-list">${cards || emptyLine('검토할 이의제기가 없어요.', '승인한 허용 뜻은 단어 데이터에 계속 저장돼요.')}</div></section>${history ? `<section class="panel"><div class="panel-head"><h2>최근 처리 기록</h2><span>최근 20건</span></div><div class="panel-body">${history}</div></section>` : ''}`;
}
function assignments(A) {
  return `<section class="panel"><div class="panel-head"><h2>배정된 연습 과제</h2><span>${A.data.assignments.length}개 과제</span></div><div class="panel-body">${A.data.assignments.length ? A.data.assignments.map(a => { const sessions = A.data.sessions.filter(s => s.assignment_id === a.id); return `<div class="assignment-row"><div class="row between"><h3>${esc(a.title)}</h3><span class="pill ${a.due_at > Date.now() ? 'blue' : ''}">${a.due_at > Date.now() ? '진행 중' : '마감'}</span></div><p>${esc(a.class_name)} · ${a.school} · ${esc(scope(a))} · ${date(a.due_at)}까지</p><div class="row"><span class="pill">목표 ${a.target_questions}문제</span><span class="tiny muted">${new Set(sessions.map(s => s.student_id)).size}명 참여 · ${sessions.reduce((n, s) => n + s.total, 0)}문제 학습</span></div></div>`; }).join('') : empty('records', '배정된 연습 과제가 없어요', '학생은 과제 없이도 직접 범위를 골라 연습할 수 있어요.')}</div></section>`;
}
function exams(A) {
  return `<section class="panel exam-ops-panel"><div class="panel-head"><div><h2>실전시험 목록</h2><span>학교·반 기준으로 정확하게 분리되어 표시됩니다.</span></div><span>총 ${A.data.exams.length}개</span></div>${A.data.exams.length ? `<div class="table-scroll"><table class="exam-ops-table"><thead><tr><th>시험명 / 범위</th><th>시험 유형</th><th>대상</th><th>문제 / 시간</th><th>제출 현황</th><th>결과</th><th>운영</th></tr></thead><tbody>${A.data.exams.map(e => {
    const attempts = A.data.attempts.filter(a => a.exam_id === e.id);
    const submitted = attempts.filter(a => a.status === 'submitted').length;
    const active = attempts.filter(a => a.status === 'active').length;
    const targetStudents = A.data.profiles.filter(p => p.active && targetMatches(e.class_name, p));
    const attemptedIds = new Set(attempts.map(a => a.student_id));
    const missing = targetStudents.filter(p => !attemptedIds.has(p.id)).length;
    return `<tr><td><strong>${esc(e.title)}</strong><small>${e.school} · ${esc(scope(e))}</small><small>${date(e.due_at)} 마감</small></td><td>${EXAM_TYPES[e.exam_type].label}</td><td><strong>${esc(targetLabel(e.class_name))}</strong><small>${targetStudents.length}명 대상</small></td><td><strong>${e.question_count}문제</strong><small>${Math.round(e.duration_sec / 60)}분</small></td><td><div class="exam-submit-state"><span class="done">완료 ${submitted}</span><span class="doing">응시 ${active}</span><span class="wait">미응시 ${missing}</span></div></td><td><button class="text-button" data-release="${e.id}">${e.release_result ? '공개 중' : '비공개'}</button></td><td><div class="exam-op-actions"><button class="btn small" data-exam-edit="${e.id}">수정</button><button class="btn small secondary" data-exam-status="${e.id}">현황</button><button class="icon-button exam-more" data-exam-menu="${e.id}" aria-label="시험 더보기">⋯</button></div></td></tr>`;
  }).join('')}</tbody></table></div>` : empty('exam', '첫 실전시험을 만들어보세요', '영어쓰기와 뜻쓰기도 바로 만들 수 있어요.')}</section>`;
}
// V13.252 결과 탭 = 결과 분석 + 야차 대회(위쪽 작은 탭). 전체 보기에서는 학교를 먼저 고른다(범위 이름이 학교마다 달라 섞으면 헷갈린다).
const resultsTabs = A => subTabs(A, [['results', '결과 분석'], ['grammar', '어법 · 어휘']]);
// V13.259 수업 메뉴 안 작은 탭: 진행 중 · 만들기 / 야차 대회 / (관리 메뉴가 없는 선생님 권한만) 단어장.
const pendingDisputes = A => (A.data.meaning_disputes || []).filter(item => item.status === 'pending').length;
const classTabs = A => subTabs(A, [['class', '진행 중 · 만들기'], ['tournaments', '야차 대회'], ...(isAdminTeacher(A) ? [] : [['books', '단어장', pendingDisputes(A)]])]);
// V13.259 관리(관리자만) 안 작은 탭.
const adminTabs = A => subTabs(A, ADMIN_TABS.map(([id, label]) => [id, label, id === 'books' ? pendingDisputes(A) : 0]));
const adminHead = (A, sub, button = '') => `<div class="tt-page-head"><div><h2>관리</h2><small>${sub}</small></div>${button}</div>${adminTabs(A)}`;
// 단어장(단어 데이터 · 뜻 이의제기)은 관리자면 관리 안, 선생님 권한이면 수업 안.
const wordsHome = A => isAdminTeacher(A) ? adminHead(A, '단어장 · 뜻 이의제기') : `${classHead(A)}${classTabs(A)}`;
const classHead = A => `<div class="tt-page-head"><div><h2>수업</h2><small>${teacherAllView(A) ? `맡은 학교 전체 · 학교가 필요한 것은 학교를 먼저 골라요` : esc(A.data.profile.active_school || '')}</small></div></div>`;
function classPage(A) {
  const all = teacherAllView(A), admin = isAdminTeacher(A);
  const card = (attr, ic, title, sub) => `<button type="button" class="t2-make" ${attr}><span class="t2-make-ic" aria-hidden="true">${icon(ic)}</span><b>${title}</b><small>${sub}</small></button>`;
  const now = all ? emptyLine('학교를 고르면 그 학교의 반 대항전과 진행 중인 실전시험이 보여요.') : `<div class="dash-side-v1375 t2-now">${classLeaguePanel(A.data.class_league)}${examPanel(A.data) || emptyLine('진행 중인 실전시험이 없어요.')}</div>`;
  return `${classHead(A)}${classTabs(A)}
    <div class="t2-makes">
      ${card(all ? 'data-pick-school="party-new"' : 'data-action="party-new"', 'tv', '교실 게임', 'TV로 다 같이 단어 게임')}
      ${card('data-go="tournaments"', 'battle', '야차 대회', '같은 학년 토너먼트')}
      ${card(all ? 'data-pick-school="notice"' : 'data-action="notice"', 'sound', '공지 보내기', '학생 홈 화면에 한 줄')}
      ${card(all ? 'data-pick-school="gift"' : 'data-action="gift"', 'gift', '코인 선물', '한 명 · 반 · 전체')}
    </div>
    <div class="t2-sec"><h2>진행 중</h2><small>반 대항전 · 실전시험</small></div>
    ${now}
    <div class="t2-sec"><h2>그 밖에</h2></div>
    <div class="t2-makes small">
      ${card('data-action="reward-events"', 'sparkle', '학습 보상 이벤트', '코인 · 경험치 1.5배 · 2배')}
      ${admin ? card('data-action="timing-daily"', 'clock', '10초 맞추기 챌린지', '날짜별 목표 시간') : ''}
    </div>`;
}
// ---- 관리(관리자만) ----
function adminAccounts(A) { return teacherAdminPage(A, adminHead(A, '관리자만 보여요 · 선생님 계정', `<button type="button" class="btn primary" data-adm="add">${icon('plus')} 선생님 추가</button>`)); }
function adminCodes(A) { return `${adminHead(A, '반별 가입 코드')}${signupCodePanel(A)}`; }
function adminMove(A) {
  if (teacherAllView(A)) return `${adminHead(A, '반 전체 학년 올리기')}${pickSchoolPage(A, { why: '반 목록이 학교마다 달라서, 학교를 하나 골라서 옮겨요.', what: '같은 학교 안에서만 옮겨요.' })}`;
  return `${adminHead(A, '반 전체 학년 올리기')}${classMovePanel(A) || emptyLine('이 학교는 반이 하나라 옮길 반이 없어요.')}`;
}
function adminTrim(A) { return `${adminHead(A, '오래된 기록 정리')}${trimPanel(A)}`; }
export const IDLE_DAY_CHOICES = [3, 5, 7];
function adminSettings(A) {
  const cur = Number(teacherTodoData().data?.idle_days || 0) || null;
  return `${adminHead(A, '모든 선생님 화면에 걸리는 설정')}
    <section class="panel t2-setting"><div class="panel-head"><div><h2>안 들어온 학생 기준</h2><span>오늘 할 일의 "n일 넘게 안 들어온 학생" 카드와 학생 빠른 필터에 쓰여요</span></div></div>
      <div class="tt-seg t2-idle-seg" role="radiogroup" aria-label="안 들어온 학생 기준">${IDLE_DAY_CHOICES.map(n => `<button type="button" role="radio" data-idle-days="${n}" aria-checked="${cur === n}" class="${cur === n ? 'on' : ''}">${n}일</button>`).join('')}</div>
      <p class="tt-note">${cur ? `지금 ${cur}일이에요.` : '불러오는 중…'} 마지막으로 공부 · 시험 · 놀이터 · 출석 중 하나라도 한 때부터 셉니다.</p>
    </section>
    <p class="tt-note">다른 학교와 야차전 허용은 수업 → 야차 대회에 그대로 있어요.</p>`;
}

const pickForResults = A => pickSchoolPage(A, { why: '시험 범위 이름(24번 · 1과 …)과 시험이 학교마다 달라서, 학교를 하나 골라서 봐요.', what: '숫자는 그 학교에서 오늘 끝난 실전시험이에요.', count: r => r.tests ? `끝난 시험 ${num(r.tests)}` : '' });
function results(A) {
  if (teacherAllView(A)) return pickForResults(A);
  A.resultsClass = scopeClass(A); // 반은 위쪽 반 칩으로 고른다.
  // V13.214 전체 기록은 이 탭을 열 때 GET /teacher/records로 30개씩 받는다(modules/teacher-records.js). 숫자 칸은 서버가 전체로 센 값.
  const views = [['week', '이번 주 요약'], ['practice', '연습 기록'], ['sent', '실전시험 결과']];
  const view = views.some(([k]) => k === A.resultsView) ? A.resultsView : 'week';
  const limit = Math.max(RECORDS_PAGE, Number(A.resultsLimit) || RECORDS_PAGE);
  const rec = teacherRecords({ view, cls: A.resultsClass, q: A.resultsQuery, need: limit });
  const m = rec.metrics;
  const legacyAttempts = A.data.attempts.filter(a => a.status === 'submitted').sort((a,b) => b.submitted_at - a.submitted_at);
  const sec = value => { const n = Math.max(0, Number(value || 0)), m = Math.floor(n/60), s = n%60; return `${m}:${String(s).padStart(2,'0')}`; };
  // V13.64: filter by class / name and show 30 rows at a time (was every record at once).
  const q = (A.resultsQuery || '').trim().toLowerCase();
  const loadingNote = rec.error ? `<div class="v136-empty-line" role="alert">${esc(rec.error)} 새로고침을 눌러 다시 받아 주세요.</div>` : '';
  const table = (sent = false) => { const rows = rec.rows; if (!rows.length && rec.loading && !rec.error) return '<div class="v136-empty-line" role="status">기록을 불러오는 중…</div>'; return rows.length ? `<div class="table-scroll"><table class="tv2-results-table"><thead><tr><th>학생</th><th>범위</th><th>방식</th><th>점수</th><th>정답</th><th>시간</th><th>${sent ? '끝난 시간' : '학습'}</th><th>상세</th></tr></thead><tbody>${rows.slice(0, limit).map(s => {
    const p = A.data.profiles.find(profile => profile.id === s.student_id);
    const score = s.score ?? (s.total ? Math.round(s.correct / s.total * 100) : 0);
    const disputes = (A.data.meaning_disputes || []).filter(d => d.source_type === 'practice' && d.source_id === s.id);
    const pendingCount = disputes.filter(d => d.status === 'pending').length;
    const regraded = disputes.some(d => String(d.status || '').startsWith('approved')) || s.regraded_at;
    return `<tr><td class="tv2-cell-name"><strong>${esc(p?.display_name || '학생')}</strong><small>${esc(p?.class_name || s.grade || '')}</small></td><td data-label="범위" class="tv2-cell-range">${(s.range_codes || []).map(code => esc(recordRangeLabel(s, code))).join(' · ') || '선택 범위'}</td><td data-label="방식">${esc(PRACTICE_TYPES[s.mode] || '연습')}<small>${sent ? '실전시험' : '연습 모드'}</small></td><td data-label="점수"><strong class="tv2-score ${score >= 90 ? 'hi' : score < 60 ? 'lo' : ''}">${score}점</strong>${pendingCount ? '<small>임시 · 이의제기 심사중</small>' : regraded ? '<small>재채점 완료</small>' : ''}</td><td data-label="정답">${s.correct} / ${s.total}</td><td data-label="시간">${sec(s.duration_sec)}</td><td data-label="${sent ? '끝난 시간' : '학습'}">${date(sent ? testEndedAt(s) : s.created_at)}${sent && passNote(s) ? `<small>${passNote(s)}</small>` : ''}${s.left_out ? '' : s.auto_submitted ? '<small>시간 종료 자동 제출</small>' : ''}${leaveNote(s) ? `<small class="leave-note-v1376">${leaveNote(s)}</small>` : ''}</td><td class="tv2-cell-action"><button class="text-button" data-practice-record="${s.id}">답안 보기</button></td></tr>`;
  }).join('')}</tbody></table></div>${rec.total > Math.min(limit, rows.length) ? `<button class="tv2-more" data-results-more ${rec.loading ? 'aria-busy="true"' : ''}>${rec.loading && rows.length < Math.min(limit, rec.total) ? '불러오는 중…' : `${num(rec.total - Math.min(limit, rows.length))}개 더 보기`}</button>` : ''}` : loadingNote || emptyLine(q || A.resultsClass ? '조건에 맞는 기록이 없어요.' : sent ? '실전시험 결과가 아직 없어요.' : '완료된 연습 기록이 아직 없어요.'); };
  const filterBar = `<div class="toolbar tv2-results-filter"><div class="search">${icon('search')}<input id="results-search" aria-label="학생 이름으로 기록 찾기" placeholder="학생 이름 또는 아이디" value="${esc(A.resultsQuery || '')}"></div><button class="btn secondary" data-action="export-results">${icon('download')} 결과 내보내기</button></div>`;
  const legacyTable = legacyAttempts.length ? `<details class="legacy-results"><summary>이전 선생님 배정시험 기록 ${legacyAttempts.length}회</summary><div class="table-scroll"><table><thead><tr><th>학생</th><th>시험</th><th>점수</th><th>일시</th></tr></thead><tbody>${legacyAttempts.slice(0,100).map(a => { const e=A.data.exams.find(exam=>exam.id===a.exam_id), p=A.data.profiles.find(profile=>profile.id===a.student_id); return `<tr><td>${esc(p?.display_name || '학생')}</td><td>${esc(e?.title || '이전 시험')}</td><td>${a.score}점</td><td>${date(a.submitted_at)}</td></tr>`; }).join('')}</tbody></table></div></details>` : '';
  // V13.75: a weekly summary per student comes first; the full logs sit behind tabs.
  const count = k => m ? ` ${num(k === 'practice' ? m.practices : m.tests)}` : '';
  const tabsBar = `<div class="res-tabs-v1375" role="tablist">${views.map(([k, label]) => `<button type="button" role="tab" aria-selected="${k === view}" class="${k === view ? 'on' : ''}" data-results-view="${k}">${label}${k === 'week' ? '' : count(k)}</button>`).join('')}</div>`;
  let body;
  if (view === 'week') {
    const work = weekWork(A.data), last = lastActivityMap(A.data);
    const rows = A.data.profiles.filter(p => p.active && (!A.resultsClass || p.class_name === A.resultsClass) && (!q || `${p.display_name} ${p.username}`.toLowerCase().includes(q)))
      .map(p => ({ p, w: work.get(p.id) || { count: 0, total: 0, scores: 0, prevTotal: 0 }, t: last.get(p.id) || 0 }))
      .sort((a, b) => b.w.total - a.w.total || b.t - a.t);
    const trend = w => { const diff = w.total - w.prevTotal; return diff > 0 ? `<span class="up">▲ ${num(diff)}</span>` : diff < 0 ? `<span class="down">▼ ${num(-diff)}</span>` : '<span>-</span>'; };
    body = `<section class="panel"><div class="panel-head"><div><h2>이번 주 학생별 요약</h2><span>월요일부터 오늘까지 · 푼 문제가 많은 순서</span></div><span>${num(rows.filter(r => r.w.count).length)}/${num(rows.length)}명 학습</span></div>${rows.length ? `<div class="table-scroll"><table class="tv2-results-table week-table-v1375"><thead><tr><th>학생</th><th>학습</th><th>푼 문제</th><th>평균 점수</th><th>지난주 대비</th><th>최근 활동</th></tr></thead><tbody>${rows.map(({ p, w, t }) => `<tr class="${w.count ? '' : 'none'}"><td class="tv2-cell-name"><button class="table-name" data-student="${p.id}"><div><strong>${esc(p.display_name)}</strong><small>${esc(p.class_name || '')}</small></div></button></td><td data-label="학습">${w.count ? `${num(w.count)}회` : '<b class="lo">없음</b>'}</td><td data-label="푼 문제"><strong>${num(w.total)}</strong></td><td data-label="평균 점수">${w.count ? `<strong class="tv2-score ${Math.round(w.scores / w.count) >= 90 ? 'hi' : Math.round(w.scores / w.count) < 60 ? 'lo' : ''}">${Math.round(w.scores / w.count)}점</strong>` : '-'}</td><td data-label="지난주 대비" class="trend-v1375">${trend(w)}</td><td data-label="최근 활동">${agoLabel(t)}</td></tr>`).join('')}</tbody></table></div>` : emptyLine('조건에 맞는 학생이 없어요.')}</section>`;
  } else if (view === 'sent') {
    body = `<section class="panel"><div class="panel-head"><div><h2>실전시험 결과</h2><span>학생이 끝낸 실전시험 전부 · 최근 끝난 순서</span></div><span>${num(rec.total)}회</span></div>${table(true)}</section>`;
  } else {
    body = `<section class="panel"><div class="panel-head"><div><h2>학생별 연습 기록</h2><span>암기 후 문제 연습 과정에서 저장된 기록</span></div><span>${num(rec.total)}회</span></div>${table(false)}</section>`;
  }
  return `${resultsTabs(A)}
    ${metrics([['실전시험', m?.tests ?? 0, '회'], ['실전 평균', m?.test_avg ?? 0, '점'], ['연습 평균', m?.practice_avg ?? 0, '점'], ['누적 문제', m?.questions ?? 0, '문제']])}
    ${tabsBar}
    ${filterBar}
    ${body}
    ${legacyTable}`;
}
// V13.131 오래된 기록 정리: 대상 보기 → 보관 파일(JSON) 내려받기 → 정리하기. 받은 파일과 같을 때만 서버가 지운다.
function trimPanel(A) {
  if (!isAdminTeacher(A)) return ''; // V13.258 데이터 정리는 관리자만(서버도 막는다)
  const t = A.storageTrim, saved = A.storageArchived;
  const count = t ? `<p>정리할 기록: 연습 기록 <b>${num(t.sessions)}</b>개 · 시험 응시 <b>${num(t.attempts)}</b>개 · 약 <b>${num(t.kb)}</b>KB</p>` : '';
  const done = saved ? `<p>보관 파일을 받았어요(연습 ${num(saved.sessions)}개 · 시험 ${num(saved.attempts)}개). 파일이 저장된 것을 확인한 뒤 정리하기를 눌러 주세요.</p>` : '';
  return `<section class="panel trim-v13131"><div class="panel-head"><div><h2>오래된 기록 정리</h2><span>연습 기록은 한 달이 지나면 서버가 저절로(하루 한 번), 90일 넘은 것은 이 버튼으로도, 시험 문제지는 시험이 끝나고 30일이 지나면 이 버튼으로 답안 목록을 지워 저장 공간을 줄여요. 날짜 · 점수 · 정답 수 · 경험치 · 코인은 그대로예요. 처리 안 된 이의제기와 재채점 중인 시험은 남겨 둬요.</span></div></div>
    ${count}${done}
    <div class="trim-actions-v13131" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button type="button" class="btn secondary" data-action="trim-check">정리할 기록 보기</button>
      <button type="button" class="btn secondary" data-action="trim-archive" ${t && (t.sessions || t.attempts) ? '' : 'disabled'}>${icon('download')} 보관 파일 내려받기</button>
      <button type="button" class="btn primary" data-action="trim-run" ${saved ? '' : 'disabled'}>정리하기</button>
    </div></section>`;
}
// V13.66 academy yacha tournaments: open a bracket for a grade, watch it live, decide a match
// when a student cannot play.
export function tournamentPanel(t) {
  const decided = t.rounds.flatMap(round => round.matches).filter(m => m.winner && m.by !== 'bye').length;
  const total = t.rounds.flatMap(round => round.matches).filter(m => m.by !== 'bye').length;
  const live = t.rounds.flatMap(round => round.matches).filter(m => m.live).length;
  const current = t.rounds.find(round => round.matches.some(m => !m.winner));
  const status = t.status === 'finished' ? `<span class="pill green">우승 ${esc(t.champion?.name || '')}</span>` : t.status === 'cancelled' ? '<span class="pill">취소됨</span>' : `<span class="pill blue">${esc(current?.label || '')} 진행 중${live ? ` · 경기 ${live}개` : ''}</span>`;
  return `<section class="panel tn-panel ${t.status}" id="tn-${esc(t.id)}">
    <div class="panel-head"><div><h2>${esc(t.name)}</h2><span>${esc(t.class_name || t.grade || '')}${t.schools ? ` · ${esc(t.schools.join(' · '))} · 학교별 단어` : ''} · ${t.mode === 'skill' ? '실력전' : '스피드전'} · ${num(t.players)}명 · 경기 ${decided}/${total} · ${t.prize ? `${coin()} 우승 ${num(t.prize)} · 준우승 ${num(Math.floor(t.prize / 2))}` : '상금 없음'} · ${date(t.created_at)}</span></div><div class="tn-panel-actions">${status}${t.status !== 'cancelled' ? `<button type="button" class="btn small secondary tn-tv-open" data-action="tournament-tv" data-id="${esc(t.id)}">${icon('tv')} TV로 크게 보기</button><button type="button" class="btn small secondary tn-tv-link" data-action="tournament-tv-link" data-id="${esc(t.id)}">${icon('tv')} TV 링크</button>` : ''}</div></div>
    ${bracketHtml(t, { teacher: true })}
    ${t.status === 'active' ? `<div class="tn-panel-foot"><p>학생이 오지 않았거나 경기를 할 수 없을 때는 경기 칸의 <b>승자 지정</b>으로 다음 라운드를 열 수 있어요. 무승부는 다시 겨뤄요.</p><button class="btn small" data-action="tournament-cancel" data-id="${esc(t.id)}">대회 취소</button></div>` : ''}
  </section>`;
}
function tournaments(A) {
  if (teacherAllView(A)) return `${classHead(A)}${classTabs(A)}${pickSchoolPage(A, { why: '대회는 학교마다 따로 열어요.', what: '학교를 고르면 그 학교의 대회와 지난 대회가 나와요.' })}`;
  const list = A.data.tournaments || [];
  const active = list.filter(t => t.status === 'active'), past = list.filter(t => t.status !== 'active');
  // V13.125: 다른 학교와 야차전 허용 (one switch for the academy, on by default).
  const cross = A.data.battle_settings?.cross_school !== false;
  return `${classHead(A)}${classTabs(A)}
    <div class="tt-page-head"><div><h2>학원 야차 대회</h2><small>같은 학년끼리 토너먼트 · 학생은 홈 화면의 대회 알림에서 경기를 시작해요</small></div><button class="btn primary" data-action="tournament-new">${icon('plus')} 대회 만들기</button></div>
    <section class="panel xs-switch-v13125">
      <div class="xs-copy"><h2>다른 학교와 야차전 허용</h2><p>켜 두면 학교가 달라도 <b>같은 부·같은 학년</b>(예: 강서고 고1과 단원고 고1)이면 친구 목록·도전장·방 코드로 겨뤄요. 단어는 각자 자기 학교 범위로 나와요. 끄면 같은 학교끼리만 해요. 대회·주간 리그·랭킹은 학교별 그대로예요.</p></div>
      <button type="button" class="xs-toggle-v13125 ${cross ? 'on' : ''}" role="switch" aria-checked="${cross}" aria-label="다른 학교와 야차전 허용" ${isAdminTeacher(A) ? 'data-action="battle-cross-school"' : 'disabled title="관리자만 바꿀 수 있어요"'}><i aria-hidden="true"></i><span>${cross ? '켜짐' : '꺼짐'}</span></button>
    </section>
    ${active.length ? active.map(tournamentPanel).join('') : emptyLine('진행 중인 대회가 없어요.', '판돈 없이 겨루고, 우승하면 챔피언 칭호와 상금을 받아요.')}
    ${past.length ? `<details class="tn-past" ${A.tnPastOpen ? 'open' : ''}><summary>지난 대회 ${past.length}개</summary>${past.map(tournamentPanel).join('')}</details>` : ''}`;
}
const localDate = n => { const d = new Date(n); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export function examDefaults(A) { return A.examForm ??= { title: '', class_name: A.data.profile.active_division === 'middle' ? (A.data.profiles[0]?.class_name || '중3') : ALL_CLASSES, exam_type: 'write_meaning', question_count: 20, minutes: 10, passing_score: 80, max_attempts: 1, available: localDate(Date.now()), due: localDate(Date.now() + 3 * 86400000), release_result: true }; }
const field = (label, name, value, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" type="${type}" required ${extra}></label>`;
const divisionClasses = A => schoolClasses(activeSchoolRef(A));
const classSelect = (A, label, name, value) => {
  const options = [...new Set([...divisionClasses(A), value].filter(v => v && v !== ALL_CLASSES))];
  const allOption = A.data.profile.active_division === 'high'
    ? `<option value="${ALL_CLASSES}" ${value === ALL_CLASSES ? 'selected' : ''}>학교 전체</option>`
    : '';
  return `<label class="field"><span>${label}</span><select name="${name}" required>${allOption}${options.map(c => `<option value="${esc(c)}" ${String(value) === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
};
const questionCountSelect = (value) => `<label class="field"><span>문제 수</span><select name="question_count" required><option value="10" ${String(value) === '10' ? 'selected' : ''}>10문제</option><option value="20" ${String(value) === '20' ? 'selected' : ''}>20문제</option><option value="30" ${String(value) === '30' ? 'selected' : ''}>30문제</option><option value="all" ${String(value) === 'all' ? 'selected' : ''}>단어 전체</option></select></label>`;
function examForm(A) {
  const f = examDefaults(A);
  return `<form id="exam-form" class="teacher-form"><div><section class="form-section"><h2>1. 시험과 범위</h2>${field('시험 이름', 'title', f.title, 'text', `placeholder="예: ${esc(A.school)} 중간고사 핵심 단어" maxlength="120"`)}<div class="step-label">학교</div><div class="locked-school">${icon('shield')}<div><b>${esc(A.school)}</b><small>상단 학교 변경에서 전환할 수 있어요.</small></div></div><div class="step-label" style="margin-top:22px">시험 범위</div>${rangePicker(A, true, examRangeGrade(f.class_name))}</section><section class="form-section"><h2>2. 시험 유형</h2><div class="exam-type-grid">${Object.entries(EXAM_TYPES).map(([k, t]) => `<label class="exam-type-option"><input type="radio" name="exam_type" value="${k}" ${f.exam_type === k ? 'checked' : ''}><div><b>${t.label}</b><small>${t.help}</small></div></label>`).join('')}</div><p class="form-footnote">선택한 한 가지 유형으로만 모든 문제가 출제됩니다.</p></section><section class="form-section"><h2>3. 응시 설정</h2><div class="form-columns">${classSelect(A, '대상', 'class_name', f.class_name)}${questionCountSelect(f.question_count)}${field('제한시간 (분)', 'minutes', f.minutes, 'number', 'min="1" max="180"')}${field('통과 점수', 'passing_score', f.passing_score, 'number', 'min="0" max="100"')}${field('시작 시간', 'available', f.available, 'datetime-local')}${field('마감 시간', 'due', f.due, 'datetime-local')}${field('응시 가능 횟수', 'max_attempts', f.max_attempts, 'number', 'min="1" max="10"')}</div></section></div><aside class="form-section publish-summary"><span class="pill blue">배정 미리보기</span><h2 class="summary-title" id="summary-title">${esc(f.title || '새 실전시험')}</h2><div id="exam-summary">${summary(A)}</div><label class="checkbox-line"><input type="checkbox" name="release_result" ${f.release_result ? 'checked' : ''}><span>제출 후 결과 공개<br><span class="muted">점수와 정답을 학생이 확인할 수 있어요.</span></span></label><div id="exam-create-error" class="form-error" role="alert"></div><button type="submit" class="btn primary full">시험 배정하기 ${icon('arrow')}</button><button type="button" class="text-button full" data-go="exams" style="width:100%">목록으로 돌아가기</button><p class="form-footnote">고등부는 학교 전체 또는 반별로 배정할 수 있어요. 배정 즉시 선택한 대상에게 표시됩니다.</p></aside></form>`;
}
function summary(A) {
  const f = examDefaults(A);
  const grade = examRangeGrade(f.class_name);
  const ranges = getRanges(A, A.school, grade);
  const selectedWords = selectedCount(A, grade);
  const count = String(f.question_count) === 'all' ? `단어 전체 (${selectedWords}문제)` : `${f.question_count}문제`;
  const target = `${targetLabel(f.class_name)} · ${targetCount(A, f.class_name)}명`;
  return [['학교', A.school], ['선택 범위', `${ranges.selected.length}개 범위 · ${selectedWords}단어`], ['시험 유형', EXAM_TYPES[f.exam_type].label], ['문제 / 시간', `${count} · ${f.minutes}분`], ['대상', target]].map(([label, value]) => `<div class="summary-line"><span>${label}</span><b>${esc(value)}</b></div>`).join('');
}
export function collectExamForm(A) {
  const form = $('#exam-form'); if (!form) return;
  const values = Object.fromEntries(new FormData(form)); A.examForm = { ...values, release_result: values.release_result === 'on' };
}
export function updateExamSummary(A) { collectExamForm(A); if ($('#summary-title')) $('#summary-title').textContent = A.examForm.title || '새 실전시험'; if ($('#exam-summary')) $('#exam-summary').innerHTML = summary(A); }
