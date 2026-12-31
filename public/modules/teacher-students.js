// V13.260 선생님 화면 2.0 ③ 학생: 표(폰은 줄 목록) + 오른쪽 상세 창(폰은 아래 시트) + 여러 명 처리 띠.
//
// - 표는 새 요청 없이 전체 보기 요약(GET /api/teacher/overview, 1분 캐시)의 학생 칸을 쓴다. 학교는 맨 위 학교 칩, 반은 이 화면의 반 칩.
//   학생이 많아도 가볍게: 한 번에 PAGE(50)줄만 그리고 [더 보기]로 늘린다.
// - 상세 창은 열 때 GET /api/teacher/student-card/:id(1분 캐시). 받기 전에는 요약 칸(이번 주 단어 · 정답률 · 코인 · 요일 막대)을 먼저 보여 준다.
// - 코인 주기(창 · 띠) · 반 옮기기 · 공지(띠)는 POST /api/teacher/students/bulk 하나로 묶어 보낸다(학생마다 요청하지 않는다, BULK_MAX명까지).
//   비밀번호 초기화 · 이름 바꾸기 · 숨기기 · 한 명 반/학교 옮기기는 지금까지처럼 PATCH /api/students/:id, 삭제(관리자만)는 DELETE.
// - 자동 새로고침 없음(열 때 받고, 고친 뒤 한 번 다시 받는다).
import { esc, num, date, icon, api } from './ui.js';
import { avatar } from './character.js';
import { schoolClasses, crossDivisionMove, gradeOfClass } from './school-classes.js';
// V13.262 옮길 수 있는 학교: 같은 부 학교 + (관리자이고 모두 예비중1이면) 중학교 중1. 중등 ↔ 고등은 그대로 막는다(서버도 막는다).
const moveSchools = (A, division, classNames) => allSchools(A).filter(x => x.division === division || (A.isAdmin && classNames.length && classNames.every(c => crossDivisionMove(division, c, x.division, '중1'))));
// V13.262 반 칩 순서: 학년 순서(초1~6 → 예비중1 → 중1~3 → 예비고1 → 고1~3), 같은 학년 안은 이름 순.
const GRADE_ORDER = ['초1', '초2', '초3', '초4', '초5', '초6', '예비중1', '중1', '중2', '중3', '예비고1', '고1', '고2', '고3'];
const classRank = c => { const i = GRADE_ORDER.indexOf(gradeOfClass(c)); return i < 0 ? 99 : i; };
const moveClasses = (school, division) => school.division && school.division !== division ? ['중1'] : schoolClasses(school);
import { teacherOverview } from './teacher-overview.js';
import { teacherTodoData } from './teacher-today.js';
import { timelineHtml } from './teacher-activity.js';
import { noteWho } from './handover.js';

export const BULK_MAX = 60;                      // server/teacher-students.mjs와 같은 값
export const COIN_AMOUNTS = [10, 30, 50, 100];
export const NOTE_KEEP = 10, NOTE_MAX = 200;      // V13.277 server/student-notes.mjs와 같은 값
export const PAGE = 50;
const DAY = 86400000, CARD_FRESH_MS = 60000, CARD_KEEP = 30;
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];

/* ---------- 상세 창 데이터(GET /teacher/student-card/:id, 1분 캐시 · 30명 상한) ---------- */
const cards = new Map();
let cardLoaded = null;
export function onStudentCardLoaded(callback) { cardLoaded = callback; }
export function forgetStudentCard(id) { if (id) cards.delete(id); else cards.clear(); }
export function studentCard(id) {
  if (!id) return { data: null };
  let e = cards.get(id);
  if (!e || (!e.promise && !e.error && Date.now() - e.at > CARD_FRESH_MS) || (e.error && Date.now() - e.failedAt > 5000)) {
    e = { data: e?.data || null, at: 0, error: null, failedAt: 0, promise: null };
    e.promise = api('/teacher/student-card/' + encodeURIComponent(id))
      .then(data => { e.data = data; e.at = Date.now(); e.error = null; })
      .catch(err => { e.error = err?.message || '학생 기록을 불러오지 못했어요.'; e.failedAt = Date.now(); })
      .finally(() => { e.promise = null; cardLoaded?.(id); });
    cards.set(id, e);
    if (cards.size > CARD_KEEP) cards.delete(cards.keys().next().value);
  }
  return { data: e.data, loading: !!e.promise, error: e.error };
}

// V13.277 메모를 쓰고 고친 결과를 받아 둔 기록에 바로 넣는다(다시 받지 않음). 그사이 받던 중이면 옛 메모가 덮지 않게 그 응답은 버리고 다음에 새로 받는다.
export const cardNotes = id => cards.get(id)?.data?.notes || null;
export function setCardNotes(id, notes) {
  const e = cards.get(id);
  if (e?.data) cards.set(id, { ...e, data: { ...e.data, notes }, at: e.promise ? 0 : e.at, promise: null });
}

/* ---------- 거르기 ---------- */
const idleDays = () => Number(teacherTodoData().data?.idle_days || 0) || 5;
// 빠른 필터 4개(시안) + 더보기 3개(예전 학생 화면에 있던 거르기: 이번 주 미접속 · 정답률 60% 미만 · 숨긴 학생).
export const quickMain = () => [['', '모두'], ['today', '오늘 안 함'], ['idle', `${idleDays()}일 넘게 쉼`], ['new', '새 가입']];
export const QUICK_MORE = [['week', '이번 주 미접속'], ['low', '정답률 60% 미만'], ['off', '숨긴 학생']];
function tests(weekStart, now = Date.now()) {
  const idleMs = idleDays() * DAY;
  return {
    today: r => r.active && !r.today, idle: r => r.active && !r.new && now - (r.last || 0) >= idleMs, new: r => !!r.new,
    week: r => r.active && (r.last || 0) < weekStart, low: r => r.active && r.practice_count > 0 && r.accuracy < 60, off: r => !r.active
  };
}
const allSchools = A => (A.data.all_schools?.length ? A.data.all_schools : A.data.schools) || [];
const schoolName = (A, id) => allSchools(A).find(s => s.id === id)?.name || '';
const isAll = A => !!A.teacherAll;
const SORTS = { name: '이름', school: '학교', last: '마지막 공부', week: '맞힌 단어', accuracy: '정답률', coins: '코인' };

// 지금 화면의 학교(맨 위 칩) 학생 → 반 칩 목록 · 거른 목록.
export function studentRows(A) {
  const ov = teacherOverview(), data = ov.data;
  if (!data) return { ov, data: null, base: [], rows: [], classes: [] };
  const base = isAll(A) ? data.students : data.students.filter(r => r.school_id === A.data.profile.active_school_id);
  const order = new Map(allSchools(A).map((s, i) => [s.id, i]));
  const classes = [...new Set(base.map(r => r.class_name).filter(Boolean))].sort((a, b) => classRank(a) - classRank(b) || a.localeCompare(b, 'ko', { numeric: true })); // V13.262 학년 순서(초5 · 초6 · 예비중1 · 중1 …)
  if (A.stClass && !classes.includes(A.stClass)) A.stClass = '';
  const t = tests(data.week_start || 0);
  const quick = [...quickMain(), ...QUICK_MORE].some(([k]) => k === A.studentQuick) ? A.studentQuick : '';
  const q = String(A.search || '').trim().toLowerCase();
  const inClass = r => !A.stClass || r.class_name === A.stClass;
  const rows = base.filter(r => inClass(r) && (!quick || t[quick](r)) && (!q || `${r.name} ${r.username}`.toLowerCase().includes(q)));
  const sort = SORTS[A.studentSort] ? A.studentSort : 'school', dir = A.studentSortDir === 'desc' ? -1 : 1;
  const val = r => ({ name: r.name, school: (order.get(r.school_id) ?? 99), last: r.last || 0, week: r.week_correct || 0, accuracy: r.accuracy || 0, coins: r.coins || 0 }[sort]);
  rows.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y, 'ko') : x - y) * dir
    || (order.get(a.school_id) ?? 99) - (order.get(b.school_id) ?? 99) || a.class_name.localeCompare(b.class_name, 'ko', { numeric: true }) || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'ko'); });
  const counts = Object.fromEntries([...quickMain(), ...QUICK_MORE].map(([k]) => [k, base.filter(r => inClass(r) && (!k || t[k](r))).length]));
  return { ov, data, base, rows, classes, quick, counts };
}

/* ---------- 작은 조각 ---------- */
export function lastLabel(at, now = Date.now()) {
  if (!at) return '기록 없음';
  const k = d => new Date(d + 9 * 3600000).toISOString().slice(0, 10);
  const days = Math.round((Date.parse(k(now)) - Date.parse(k(at))) / DAY);
  return days <= 0 ? '오늘' : days === 1 ? '어제' : days < 30 ? `${days}일 전` : date(at);
}
const late = r => r.active && (!r.last || Date.now() - r.last >= idleDays() * DAY);
const weekBars = (wd = [], start = 0) => {
  const today = start ? Math.min(6, Math.floor((Date.now() - start) / DAY)) : 6;
  return `<span class="st2-week" aria-label="이번 주 ${wd.filter(n => n > 0).length}일 공부">${DAYS.map((d, i) => `<i class="${(wd[i] || 0) > 0 ? 'on' : i > today ? 'later' : ''}" title="${d} ${num(wd[i] || 0)}개"></i>`).join('')}</span>`;
};
const tag = r => `${r.new ? '<em class="st2-tag new">새 가입</em>' : ''}${r.active ? '' : '<em class="st2-tag off">숨김</em>'}${r.memo ? '<em class="st2-tag memo">메모</em>' : ''}`;
const pct = r => r.practice_count ? `${num(r.accuracy)}%` : '-';
const coinsOf = r => r.coins === undefined || r.coins === null ? '-' : num(r.coins);

/* ---------- 화면 ---------- */
export function studentsPage(A, { signupPanel = '' } = {}) {
  const all = isAll(A), admin = !!A.isAdmin;
  const { ov, data, base, rows, classes, quick, counts } = studentRows(A);
  const open = A.stOpen || '';
  const sel = A.stSel instanceof Set ? A.stSel : (A.stSel = new Set());
  // 고른 학생 중 지금 요약에 없는(지워진) 학생은 뺀다.
  if (data) for (const id of [...sel]) if (!data.students.some(r => r.id === id)) sel.delete(id);
  const add = all ? '<button type="button" class="btn primary st2-add" data-pick-school="add-student">' : '<button type="button" class="btn primary st2-add" data-action="add-student">';
  const scopeLine = all ? `전체 ${num(allSchools(A).length)}개 학교` : esc(A.data.profile.active_school || '');
  const head = `<div class="st2-head"><div><h2>학생</h2><small>${scopeLine}${data ? ` · ${num(rows.length)}명 보기 (모두 ${num(base.length)}명)` : ''}</small></div>${add}${icon('plus')} 학생 등록</button></div>`;
  const classSeg = classes.length > 1 ? `<div class="st2-seg" role="group" aria-label="반 고르기"><button type="button" data-st-class="" class="${A.stClass ? '' : 'on'}" aria-pressed="${!A.stClass}">전체 반</button>${classes.map(c => `<button type="button" data-st-class="${esc(c)}" class="${A.stClass === c ? 'on' : ''}" aria-pressed="${A.stClass === c}">${esc(c)}</button>`).join('')}</div>` : '';
  const search = `<label class="st2-search">${icon('search')}<input id="student-search" type="search" autocomplete="off" aria-label="이름 · 아이디로 거르기" placeholder="이름 · 아이디" value="${esc(A.search || '')}"></label>`;
  const moreOn = QUICK_MORE.some(([k]) => k === quick);
  const quickSeg = `<div class="st2-seg st2-quick" role="group" aria-label="빠른 필터">${quickMain().map(([k, label]) => `<button type="button" data-student-quick="${k}" class="${quick === k ? 'on' : ''}" aria-pressed="${quick === k}">${label}${data && k ? `<b>${num(counts[k])}</b>` : ''}</button>`).join('')}<details class="st2-qmore ${moreOn ? 'on' : ''}"><summary>${moreOn ? esc(QUICK_MORE.find(([k]) => k === quick)[1]) : '더보기'}</summary><div class="st2-qmenu">${QUICK_MORE.map(([k, label]) => `<button type="button" data-student-quick="${k}" class="${quick === k ? 'on' : ''}">${label}<b>${data ? num(counts[k]) : ''}</b></button>`).join('')}</div></details></div>`;
  // 빠른 필터가 "오늘 안 함 · 쉼 · 이번 주 미접속"이면 그 학생들을 한 번에 고르는 버튼(예전 "n명에게 응원 코인" 자리 → 띠의 코인 주기).
  const pickable = ['today', 'idle', 'week'].includes(quick) ? rows.filter(r => r.active).slice(0, BULK_MAX) : [];
  const pickAll = pickable.length ? `<button type="button" class="st2-pickall" data-st-pick="quick">${icon('gift')} ${num(pickable.length)}명 고르기${rows.filter(r => r.active).length > BULK_MAX ? `(앞 ${BULK_MAX}명)` : ''}</button>` : '';
  A.stQuickIds = pickable.map(r => r.id);
  const tools = `<div class="st2-tools">${classSeg}${search}${quickSeg}${pickAll}</div>`;
  let body;
  if (!data) body = ov.error ? `<p class="tt-empty" role="alert">${esc(ov.error)}</p>` : '<p class="tt-empty" role="status">학생 목록을 불러오는 중…</p>';
  else if (!base.length) body = '<p class="tt-empty">등록된 학생이 없어요. <small>학생 등록으로 첫 계정을 만들어 주세요.</small></p>';
  else if (!rows.length) body = `<p class="tt-empty">${quick === 'new' ? '최근 7일에 새로 가입한 학생이 없어요.' : '조건에 맞는 학생이 없어요.'} <small>다른 필터를 골라 보세요.</small></p>`;
  else body = tableHtml(A, rows, data, sel, open);
  const bar = sel.size ? bulkBar(A, data, sel) : '';
  const panel = open ? panelHtml(A, open, data) : '';
  return `<div class="st2 ${open ? 'st2-open' : ''} ${sel.size ? 'st2-has-sel' : ''}" data-st2>${head}${tools}<section class="st2-card" id="student-table">${body}</section>${signupPanel}${bar}${panel}</div>`;
}

function tableHtml(A, rows, data, sel, open) {
  const limit = Math.max(PAGE, Number(A.stLimit) || PAGE), shown = rows.slice(0, limit);
  const sort = SORTS[A.studentSort] ? A.studentSort : 'school', dir = A.studentSortDir === 'desc' ? -1 : 1;
  const th = (key, label, cls = '') => `<th class="${cls}"><button type="button" data-student-sort="${key}" class="${sort === key ? 'on' : ''}" aria-label="${label}로 정렬">${label}${sort === key ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  const allOn = shown.length && shown.slice(0, BULK_MAX).every(r => sel.has(r.id));
  const some = !allOn && shown.some(r => sel.has(r.id));
  const check = (id, on, label) => `<button type="button" class="st2-check ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" data-st-check="${esc(id)}" aria-label="${esc(label)} 고르기">${on ? icon('check') : ''}</button>`;
  const head = `<thead><tr><th class="c-check"><button type="button" class="st2-check ${allOn ? 'on' : some ? 'some' : ''}" role="checkbox" aria-checked="${allOn ? 'true' : some ? 'mixed' : 'false'}" data-st-check="__page" aria-label="보이는 학생 모두 고르기">${allOn ? icon('check') : some ? '<i></i>' : ''}</button></th>${th('name', '이름', 'c-name')}${th('school', '학교', 'c-school')}<th class="c-class">반</th>${th('last', '마지막 공부', 'c-last')}<th class="c-week">이번 주</th>${th('week', '맞힌 단어', 'c-num c-words')}${th('accuracy', '정답률', 'c-num c-acc')}${th('coins', '코인', 'c-num c-coins')}</tr></thead>`;
  const body = shown.map(r => {
    const on = sel.has(r.id);
    return `<tr class="${r.active ? '' : 'off'} ${on ? 'sel' : ''} ${open === r.id ? 'open' : ''}" data-st-row="${esc(r.id)}">
      <td class="c-check">${check(r.id, on, r.name)}</td>
      <td class="c-name"><button type="button" class="st2-name" data-st-open="${esc(r.id)}">${avatar(r.avatar_key, { size: 'mini' })}<span><b>${esc(r.name)}${tag(r)}</b><small>${esc(r.username)}</small></span></button></td>
      <td class="c-school">${esc(schoolName(A, r.school_id))}</td><td class="c-class">${esc(r.class_name)}</td>
      <td class="c-last ${late(r) ? 'warn' : ''}">${lastLabel(r.last)}</td>
      <td class="c-week">${weekBars(r.wd, data.week_start)}</td>
      <td class="c-num c-words">${num(r.week_correct || 0)}</td><td class="c-num c-acc">${pct(r)}</td><td class="c-num c-coins">${coinsOf(r)}</td>
    </tr>`;
  }).join('');
  // 폰: 표 대신 줄 목록(이름 · 학교 · 반 · 이번 주 단어 · 마지막 공부).
  const list = shown.map(r => {
    const on = sel.has(r.id);
    return `<li class="${r.active ? '' : 'off'} ${on ? 'sel' : ''}">${check(r.id, on, r.name)}<button type="button" class="st2-li" data-st-open="${esc(r.id)}">${avatar(r.avatar_key, { size: 'mini' })}<span><b>${esc(r.name)}${tag(r)}</b><small>${esc([schoolName(A, r.school_id), r.class_name, `이번 주 ${num(r.week_correct || 0)}개`].filter(Boolean).join(' · '))}</small></span><em class="${late(r) ? 'warn' : ''}">${lastLabel(r.last)}</em></button></li>`;
  }).join('');
  const more = rows.length > shown.length ? `<button type="button" class="st2-more" data-st-more>${num(Math.min(PAGE, rows.length - shown.length))}명 더 보기 <small>(${num(shown.length)} / ${num(rows.length)})</small></button>` : '';
  return `<div class="st2-table-wrap"><table class="st2-table"><caption class="sr-only">학생 표</caption>${head}<tbody>${body}</tbody></table></div><ul class="st2-list" aria-label="학생 목록">${list}</ul>${more}`;
}

/* ---------- 여러 명 처리 띠 ---------- */
function bulkBar(A, data, sel) {
  const byId = new Map((data?.students || []).map(r => [r.id, r]));
  const picked = [...sel].map(id => byId.get(id)).filter(Boolean);
  const names = picked.slice(0, 4).map(r => esc(r.name)).join(' · ') + (picked.length > 4 ? ` 외 ${num(picked.length - 4)}명` : '');
  const pop = A.stPop || '';
  const over = picked.length > BULK_MAX;
  const btn = (k, ic, label, cls = '') => `<button type="button" class="st2-bar-btn ${cls} ${pop === k ? 'on' : ''}" data-st-pop="${k}" aria-expanded="${pop === k}">${icon(ic)}<span>${label}</span></button>`;
  return `<div class="st2-bar" role="region" aria-label="여러 명 처리"><div class="st2-bar-who"><b>${num(picked.length)}명</b><span>${names}</span></div>
    <div class="st2-bar-acts">${btn('coin', 'gift', '코인 주기', 'go')}${btn('move', 'swap', '반 옮기기')}${btn('notice', 'bell', '공지')}<button type="button" class="st2-bar-btn" data-st-handover="__sel">${icon('download')}<span>인계 카드</span></button><button type="button" class="st2-bar-btn clear" data-st-clear>해제</button></div>
    ${over ? `<p class="st2-bar-warn" role="alert">한 번에 ${BULK_MAX}명까지 처리할 수 있어요. ${num(picked.length - BULK_MAX)}명을 빼 주세요.</p>` : pop ? popHtml(A, picked, pop) : ''}</div>`;
}
const coinChips = (attr, cur) => `<div class="st2-coins" role="group" aria-label="코인 개수">${COIN_AMOUNTS.map(n => `<button type="button" ${attr}="${n}" class="${cur === n ? 'on' : ''}" aria-pressed="${cur === n}">${n}</button>`).join('')}</div>`;
function popHtml(A, picked, pop) {
  const n = picked.length;
  if (pop === 'coin') {
    const amount = COIN_AMOUNTS.includes(A.stBulkCoin) ? A.stBulkCoin : 50;
    return `<div class="st2-pop" role="dialog" aria-label="${n}명에게 코인 주기"><h3>${n}명에게 코인 주기</h3>${coinChips('data-st-bulk-coin', amount)}
      <label class="st2-field"><span>이유 (학생에게 보여요)</span><input id="st2-bulk-note" maxlength="60" autocomplete="off" placeholder="예: 다시 시작 응원 코인" value="${esc(A.stBulkNote || '')}"></label>
      <button type="button" class="btn primary full" data-st-bulk="coin">${n}명에게 ${amount}코인 주기</button></div>`;
  }
  if (pop === 'move') {
    const divs = [...new Set(picked.map(r => allSchools(A).find(s => s.id === r.school_id)?.division).filter(Boolean))];
    if (divs.length > 1) return '<div class="st2-pop" role="dialog" aria-label="반 옮기기"><h3>반 옮기기</h3><p class="st2-note">다른 부(초등 · 중등 · 고등) 학생이 섞여 있어요. 같은 부 학생만 골라 주세요.</p></div>';
    const schools = moveSchools(A, divs[0], picked.map(r => r.class_name));
    const same = [...new Set(picked.map(r => r.school_id))];
    const school = schools.some(s => s.id === A.stMoveSchool) ? A.stMoveSchool : same.length === 1 ? same[0] : '';
    const target = schools.find(s => s.id === school);
    const classes = target ? moveClasses(target, divs[0]) : [...new Set(schools.filter(s => s.division === divs[0]).flatMap(s => schoolClasses(s)))];
    const cls = classes.includes(A.stMoveClass) ? A.stMoveClass : classes[0];
    return `<div class="st2-pop" role="dialog" aria-label="${n}명 반 옮기기"><h3>${n}명 반 옮기기</h3>
      <div class="st2-2col"><label class="st2-field"><span>학교</span><select id="st2-bulk-school">${same.length > 1 ? `<option value="" ${school ? '' : 'selected'}>지금 학교 그대로</option>` : ''}${schools.map(s => `<option value="${esc(s.id)}" ${s.id === school ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label class="st2-field"><span>반</span><select id="st2-bulk-class">${classes.map(c => `<option value="${esc(c)}" ${c === cls ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>
      <p class="st2-note">학교를 바꾸면 단어장 · 시험 범위도 그 학교 것으로 바뀌어요.${A.isAdmin ? (target && target.division !== divs[0] ? ' 예비중1 → 중학교 중1로 옮겨요(펫 · 코인 · 기록은 그대로).' : '') : ' 맡은 학교 안에서만 옮길 수 있어요.'}</p>
      <button type="button" class="btn primary full" data-st-bulk="move">${n}명을 ${esc(cls || '')}(으)로 옮기기</button></div>`;
  }
  return `<div class="st2-pop" role="dialog" aria-label="${n}명에게 공지"><h3>${n}명에게 공지</h3>
    <label class="st2-field"><span>내용 (고른 학생 홈 화면에 3일 동안 보여요)</span><textarea id="st2-bulk-text" maxlength="200" rows="3" placeholder="예: 내일 단어 시험 있어요!">${esc(A.stBulkText || '')}</textarea></label>
    <button type="button" class="btn primary full" data-st-bulk="notice">${n}명에게 보내기</button></div>`;
}

/* ---------- V13.277 선생님 메모(상세 창 안, 선생님끼리만) ---------- */
// 쓰던 글은 A.stNote(새 메모) · A.stNoteEditText(고치는 메모)에 기억해서 다시 그려도 남는다. 학생을 바꾸면 app.js stOpen이 비운다.
export const memoListHtml = (id, notes) => !notes ? '<p class="st2-note">불러오는 중…</p>' : notes.length ? `<ul>${notes.map(n => `<li><p>${esc(n.text)}</p><div><small>${noteWho(n)}</small><span><button type="button" class="st2-link" data-st-note-edit="${esc(n.id)}">고치기</button><button type="button" class="st2-link" data-st-note-del="${esc(n.id)}" data-id="${esc(id)}">지우기</button></span></div></li>`).join('')}</ul>` : '';
function memoHtml(A, id, notes) {
  // 고치던 메모를 다른 선생님이 지웠으면 쓰던 글을 새 메모로 남긴다.
  if (A.stNoteEdit && notes && !notes.some(n => n.id === A.stNoteEdit)) { A.stNote = A.stNoteEditText || A.stNote || ''; A.stNoteEdit = ''; A.stNoteEditText = undefined; }
  const editing = notes?.find(n => n.id === A.stNoteEdit), text = editing ? A.stNoteEditText ?? editing.text : A.stNote || '';
  const full = !editing && notes?.length >= NOTE_KEEP ? `<p class="st2-note">메모가 ${NOTE_KEEP}개예요. 새로 남기면 가장 오래된 메모가 지워져요.</p>` : '';
  const list = memoListHtml(id, notes);
  return `<section class="st2-memo"><div class="st2-p-sec"><h4>선생님 메모</h4><small>학생에게는 안 보여요</small></div>
    <p class="st2-warn">건강 · 가정 사정 같은 민감한 내용은 적지 마세요.</p>
    <textarea id="st2-memo" rows="3" maxlength="${NOTE_MAX}" aria-label="${editing ? '메모 고치기' : '새 메모'}" placeholder="성향, 약한 부분, 학부모 요청">${esc(text)}</textarea>
    <div class="st2-memo-foot"><small id="st2-memo-count">${text.length} / ${NOTE_MAX}</small><div>${editing ? '<button type="button" class="st2-link" data-st-note-edit="">취소</button>' : ''}<button type="button" class="btn secondary" data-st-note-save="${esc(id)}">${editing ? '고친 메모 저장' : '메모 남기기'}</button></div></div>${full}<div id="st2-memo-list">${list}</div></section>`;
}

/* ---------- 상세 창(PC 오른쪽 384px · 폰 아래 시트) ---------- */
function panelHtml(A, id, data) {
  const row = data?.students.find(r => r.id === id) || null;
  const c = studentCard(id), card = c.data;
  const s = card?.student || (row && { id, name: row.name, username: row.username, school_id: row.school_id, school: schoolName(A, row.school_id), class_name: row.class_name, active: row.active, avatar_key: row.avatar_key, new: row.new });
  if (!s) return `<aside class="st2-panel" role="dialog" aria-label="학생"><div class="st2-p-head"><b>${c.error ? esc(c.error) : '불러오는 중…'}</b><button type="button" class="st2-x" data-st-close aria-label="닫기">${icon('x')}</button></div></aside><div class="st2-dim" data-st-close></div>`;
  const wd = card?.wd || row?.wd || [], start = card?.week_start || data?.week_start || 0;
  const max = Math.max(1, ...wd);
  const today = start ? Math.min(6, Math.floor((Date.now() - start) / DAY)) : 6;
  const last = card?.last ?? row?.last ?? 0;
  const figures = [['이번 주 단어', num(card?.week_correct ?? row?.week_correct ?? 0)], ['정답률', card ? (card.practice_count ? `${num(card.accuracy)}%` : '-') : row ? pct(row) : '-'], ['코인', card ? num(card.coins) : row ? coinsOf(row) : '-']];
  const recent = card ? (card.recent.length ? card.recent.map(x => `<li><span>${esc(x.t)}</span><small>${esc(shortDate(x.at))}${x.r ? ` · ${esc(x.r)}` : ''}</small></li>`).join('') : '<li class="none">아직 기록이 없어요.</li>') : `<li class="none">${c.error ? esc(c.error) : '불러오는 중…'}</li>`;
  const division = allSchools(A).find(x => x.id === s.school_id)?.division || card?.student?.division;
  const schools = moveSchools(A, division, [s.class_name]);
  const mvSchool = schools.some(x => x.id === A.stMvSchool) ? A.stMvSchool : s.school_id;
  const mvTarget = schools.find(x => x.id === mvSchool) || { id: mvSchool, division };
  const classes = [...new Set([...moveClasses(mvTarget, division), ...(mvSchool === s.school_id ? [s.class_name] : [])].filter(Boolean))];
  const mvClass = classes.includes(A.stMvClass) ? A.stMvClass : classes.includes(s.class_name) ? s.class_name : classes[0];   // 옮길 학교에 같은 반이 있으면 그대로
  const changed = mvSchool !== s.school_id || mvClass !== s.class_name;
  const amount = COIN_AMOUNTS.includes(A.stCoin) ? A.stCoin : 50;
  const more = card ? `<details class="st2-fold" ${A.stFold ? 'open' : ''} data-st-fold><summary>기록 더 보기 <small>시험범위 정복 · 오늘 뭘 했나 · 최근 연습 · 시험</small></summary>
      <div class="st2-mini"><div><b>${num(card.today_total)}문제</b><small>오늘 학습량</small></div><div><b>${num(card.practice_count)}회</b><small>누적 연습</small></div><div><b>${num(card.attempts)}회</b><small>실전시험 제출</small></div></div>
      <h4>시험범위 정복</h4><div class="st2-mini"><div><b>${num(card.word_mastery?.mastered || 0)}/${num(card.word_mastery?.total_ranges || 0)}</b><small>단어 다 외운 범위</small></div><div><b>${num(card.word_mastery?.conquest || 0)}%</b><small>단어 정복도</small></div><div><b>${num(card.grammar.mastered)}/${num(card.grammar.items)}</b><small>어법 다 한 지문</small></div></div>
      <h4>오늘 뭘 했나</h4><div class="act-box">${timelineHtml(card.activity, card.server_time || Date.now())}</div>
      <h4>최근 연습 기록</h4><ul class="st2-recent">${card.practices.length ? card.practices.map(x => `<li><span>${num(x.total)}문제 ${x.run_mode === 'test' ? '실전시험' : '연습'} · 정답률 ${x.total ? Math.round(x.correct / x.total * 100) : 0}%</span><small>${esc(shortDate(x.created_at))} · 경험치 +${num(x.xp || 0)}</small></li>`).join('') : '<li class="none">아직 연습 기록이 없어요.</li>'}</ul>
      <h4>최근 시험 결과</h4><ul class="st2-recent">${card.exams.length ? card.exams.map(x => `<li><span>${esc(x.title)}</span><small>${esc(shortDate(x.submitted_at))}${x.auto ? ' · 자동 제출' : ''} · ${x.score ?? '-'}점</small></li>`).join('') : '<li class="none">아직 제출한 시험이 없어요.</li>'}</ul>
    </details>` : '';
  return `<aside class="st2-panel" role="dialog" aria-label="${esc(s.name)} 학생" data-st-panel="${esc(id)}">
    <div class="st2-grip" aria-hidden="true"></div>
    <div class="st2-p-head"><span class="st2-ava">${avatar(s.avatar_key, { size: 'mini' })}</span><div><h3>${esc(s.name)}${s.new ? '<em class="st2-tag new">새 가입</em>' : ''}${s.active ? '' : '<em class="st2-tag off">숨김</em>'}</h3><small>${esc([s.school, s.class_name, `아이디 ${s.username}`].filter(Boolean).join(' · '))}</small></div><button type="button" class="st2-x" data-st-close aria-label="닫기">${icon('x')}</button></div>
    <div class="st2-p-body">
      <section><div class="st2-p-sec"><h4>최근 기록</h4><small>마지막 공부 ${lastLabel(last)}</small></div>
        <div class="st2-figs">${figures.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
        <div class="st2-days" role="img" aria-label="이번 주 요일별 맞힌 단어">${DAYS.map((d, i) => `<div class="${i > today ? 'later' : ''}"><i style="height:${wd[i] ? Math.max(14, Math.round(wd[i] / max * 100)) : 0}%" title="${d} ${num(wd[i] || 0)}개"></i><span>${d}</span></div>`).join('')}</div>
        <ul class="st2-recent">${recent}</ul>${more}</section>
      ${memoHtml(A, id, card?.notes)}
      <section><h4>인계 카드</h4><button type="button" class="st2-btn st2-ho" data-st-handover="${esc(id)}">${icon('download')} 인계 카드 보기 · 인쇄</button>
        <p class="st2-note">진도 · 자주 틀리는 단어 · 시험 · 메모를 A4 한 장으로 모아요. 한 반은 표에서 학생을 골라 한 번에 뽑을 수 있어요.</p></section>
      <section><h4>코인 주기</h4>${coinChips('data-st-coin', amount)}
        <div class="st2-give"><input id="st2-coin-note" maxlength="60" autocomplete="off" aria-label="코인 주는 이유(학생에게 보여요)" placeholder="이유 (학생에게 보여요)" value="${esc(A.stCoinNote || '')}"><button type="button" class="btn primary" data-st-give="${esc(id)}">${icon('gift')} ${amount}코인 주기</button></div></section>
      <section><h4>반 · 학교 옮기기</h4>
        <div class="st2-2col"><label class="st2-field"><span class="sr-only">학교</span><select id="st2-mv-school" aria-label="학교">${schools.map(x => `<option value="${esc(x.id)}" ${x.id === mvSchool ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label class="st2-field"><span class="sr-only">반</span><select id="st2-mv-class" aria-label="반">${classes.map(x => `<option value="${esc(x)}" ${x === mvClass ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>
        <p class="st2-note">학교를 바꾸면 단어장 · 시험 범위도 그 학교 것으로 바뀌어요.${A.isAdmin ? (mvTarget.division && mvTarget.division !== division ? ' 예비중1 → 중학교 중1로 옮겨요(펫 · 코인 · 기록은 그대로).' : '') : ' 맡은 학교 안에서만 옮길 수 있어요.'}</p>
        ${changed ? `<button type="button" class="btn primary full" data-st-move="${esc(id)}">${esc(schools.find(x => x.id === mvSchool)?.name || '')} ${esc(mvClass)}(으)로 옮기기</button>` : ''}</section>
      <section><h4>계정</h4>
        <div class="st2-acct"><button type="button" class="st2-btn" data-st-reset="${esc(id)}">${icon('key')} 비밀번호 초기화</button><button type="button" class="st2-btn" data-st-rename-open="${esc(id)}">${icon('pen')} 이름 바꾸기</button><button type="button" class="st2-link" data-st-active="${s.active ? 'off' : 'on'}" data-id="${esc(id)}">${s.active ? '숨기기' : '다시 보이기'}</button></div>
        ${A.stRename === id ? `<div class="st2-give st2-rename"><input id="st2-rename" maxlength="40" minlength="2" autocomplete="off" aria-label="새 이름" value="${esc(s.name)}"><button type="button" class="btn primary" data-st-rename="${esc(id)}">저장</button></div>` : ''}
        <p class="st2-note">초기화하면 처음 비밀번호(12345678)로 돌아가요. 숨기면 학생이 로그인할 수 없고 표에서 흐리게 보여요(기록은 그대로).</p>
        <details class="st2-pw"><summary>비밀번호 직접 정하기</summary><div class="st2-give"><input id="st2-pw" type="password" minlength="8" maxlength="128" autocomplete="new-password" aria-label="새 비밀번호(8자 이상)" placeholder="8자 이상"><button type="button" class="btn secondary" data-st-pw="${esc(id)}">바꾸기</button></div></details>
        ${A.isAdmin ? `<details class="st2-danger"><summary>${icon('more')} 더보기</summary><button type="button" class="st2-btn danger" data-st-delete="${esc(id)}">학생 계정 삭제</button><p class="st2-note">연습 · 시험 기록도 함께 지워져요. 보통은 숨기기를 써 주세요.</p></details>` : ''}
      </section>
    </div></aside><div class="st2-dim" data-st-close></div>`;
}
function shortDate(at) {
  if (!at) return '';
  const d = new Date(Number(at) + 9 * 3600000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

// V13.261 학생 이름 누르기 통일: 학생 메뉴 밖(오늘 · 결과 · 수업 · 반 대항전)에서도 이 상세 창 하나가 열린다.
export const studentPanel = (A, id) => panelHtml(A, id, teacherOverview().data);
