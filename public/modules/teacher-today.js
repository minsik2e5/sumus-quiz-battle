// V13.259 선생님 화면 2.0 ② "오늘"(첫 화면): 진행 막대 · 할 일 카드(카드에서 바로 처리) · 아래 숫자 3개(폰 2개).
// 할 일은 GET /api/teacher/todo(맡은 모든 학교, 서버 1분 캐시)를 화면을 열 때 받고 1분 안에는 다시 묻지 않는다.
// 숫자는 GET /api/teacher/overview(전체 보기 요약, 1분 캐시)의 학생 칸을 맨 위 학교 칩 · 반 칩으로 더한다.
// 카드를 처리하면 그 줄만 화면에서 빼고(서버도 그 선생님 캐시만 지움), 다음에 열 때 새로 받는다.
import { api, esc, num, icon, recordRangeLabel } from './ui.js';
import { avatar } from './character.js';
import { dayKey } from './core.js';
import { teacherOverview } from './teacher-overview.js';
import { movesCard } from './move-requests.js';

const FRESH_MS = 60000;
let entry = { data: null, at: 0, error: null, failedAt: 0, promise: null }, loaded = null;
export function onTeacherTodoLoaded(callback) { loaded = callback; }
export function clearTeacherTodo() { entry = { data: null, at: 0, error: null, failedAt: 0, promise: null }; }
export function teacherTodoData() {
  const fresh = entry.at && Date.now() - entry.at < FRESH_MS;
  const failedRecently = entry.error && Date.now() - entry.failedAt < 5000;
  if (!fresh && !entry.promise && !failedRecently) {
    entry.promise = api('/teacher/todo')
      .then(data => { entry = { data, at: Date.now(), error: null, failedAt: 0, promise: null }; })
      .catch(error => { entry = { ...entry, error: error?.message || '오늘 할 일을 불러오지 못했어요.', failedAt: Date.now(), promise: null }; })
      .finally(() => loaded?.());
  }
  return { data: entry.data, loading: !!entry.promise, error: entry.error };
}
// 처리한 줄을 화면에서 바로 뺀다(다음 GET은 1분 뒤 또는 staleTodo 뒤).
export function patchTodo(fn) { if (entry.data) fn(entry.data); }
export function staleTodo() { entry.at = 0; }

// 맨 위 학교 칩(전체 · 학교 하나) + 반 칩으로 거른 할 일.
const inScope = (A, all, cls) => r => (all || r.school_id === A.data.profile.active_school_id) && (!cls || !r.class_name || r.class_name === cls);
export function scopedTodo(A, all, cls) {
  const d = teacherTodoData().data;
  if (!d) return null;
  const keep = inScope(A, all, cls);
  // V13.275 옮기기 요청은 승인해 달라고 기다리는 일이라 학교 · 반 칩과 상관없이 늘 보인다(관리자에게만 온다).
  return { idle_days: d.idle_days, moves: d.moves || [], disputes: d.disputes.filter(keep), signups: d.signups.filter(keep), tests: d.tests.filter(keep), idle: d.idle.filter(keep) };
}
const CARD_KEYS = ['moves', 'disputes', 'signups', 'tests', 'idle'];
export function todoLeft(A, all, cls) {
  const t = scopedTodo(A, all, cls);
  return t ? CARD_KEYS.filter(k => t[k].length).length : 0;
}

// 오늘 처리한 카드(진행 막대 "4개 중 n개"): 그 폰에 오늘 날짜로만 기억한다.
const doneKey = A => `sumus:todo-done:${A.data.profile.id}:${dayKey(Date.now())}`;
export function todoDoneToday(A) {
  if (!A.todoDone || A.todoDone.day !== dayKey(Date.now())) {
    let keys = [];
    try { keys = JSON.parse(localStorage.getItem(doneKey(A)) || '[]'); } catch {}
    A.todoDone = { day: dayKey(Date.now()), keys: new Set(Array.isArray(keys) ? keys : []) };
  }
  return A.todoDone.keys;
}
export function markTodoDone(A, key) {
  const keys = todoDoneToday(A);
  keys.add(key);
  try { localStorage.setItem(doneKey(A), JSON.stringify([...keys])); } catch {}
}

const nameList = (list, max, schoolName, all) => list.slice(0, max).map(r => `<b>${esc(r.name)}</b> ${esc([all ? schoolName(r.school_id) : '', r.class_name].filter(Boolean).join(' · '))}`).join(' &nbsp;·&nbsp; ') + (list.length > max ? ` 외 ${num(list.length - max)}명` : '');
const testLine = (t, schoolName) => t.kind === 'exam'
  ? `<b>${esc([schoolName(t.school_id), t.class_name].filter(Boolean).join(' '))} · ${esc(t.title)}</b> · ${num(t.submitted)}명 응시${t.submitted ? ` · 평균 ${num(t.avg)}점` : ''}`
  : `<b>${esc(t.name)}</b> ${esc([schoolName(t.school_id), t.class_name].filter(Boolean).join(' '))} · ${esc((t.range_codes || []).map(c => recordRangeLabel(t, c)).join(' · ') || '선택 범위')} · ${num(t.score)}점`;

function cards(A, t, all, schoolName) {
  const out = [];
  if (t.moves.length) out.push(movesCard(t.moves));
  if (t.disputes.length) {
    const g = t.disputes[0], where = [all ? schoolName(g.school_id) : '', g.class_name].filter(Boolean).join(' ');
    out.push(`<article class="t2-todo" data-todo-card="disputes">
      <span class="t2-ic warn" aria-hidden="true">${icon('flag')}</span>
      <div class="t2-todo-body"><h3>뜻 이의신청 <em>${num(t.disputes.length)}건</em></h3>
        <p><b>${esc(g.name)}</b>${where ? ` (${esc(where)})` : ''}${g.count > 1 ? ` 외 ${num(g.count - 1)}명` : ''} · <b>${esc(g.word)}</b> 뜻으로 "${esc(g.answer)}"도 맞다고 했어요 · 앱 뜻: ${esc(g.meaning || '')}</p></div>
      <div class="t2-acts"><button type="button" class="btn t2-soft" data-todo-dispute="approve_global" data-id="${esc(g.id)}" title="같은 답을 모든 학생 정답으로 인정하고 허용 뜻에 저장해요">${icon('check')}인정</button><button type="button" class="btn t2-no" data-todo-dispute="reject" data-id="${esc(g.id)}">거절</button><button type="button" class="btn t2-ghost" data-todo-dispute="approve_once" data-id="${esc(g.id)}" title="이 학생 답만 이번에 정답으로">이 학생만</button></div>
    </article>`);
  }
  if (t.signups.length) {
    out.push(`<article class="t2-todo" data-todo-card="signups">
      <span class="t2-ic" aria-hidden="true">${icon('user')}</span>
      <div class="t2-todo-body"><h3>새로 가입한 학생 <em>${num(t.signups.length)}명</em></h3>
        <p>${nameList(t.signups, 4, schoolName, all)} &nbsp;— 가입 코드로 들어왔어요</p></div>
      <div class="t2-acts"><button type="button" class="btn t2-soft" data-todo-done="signups">${icon('check')}반 확인</button><button type="button" class="btn" data-todo-names="new">명단</button></div>
    </article>`);
  }
  if (t.tests.length) {
    out.push(`<article class="t2-todo" data-todo-card="tests">
      <span class="t2-ic blue" aria-hidden="true">${icon('exam')}</span>
      <div class="t2-todo-body"><h3>끝난 시험 <em>${num(t.tests.length)}개</em></h3>
        <p>${t.tests.slice(0, 2).map(x => testLine(x, schoolName)).join(' &nbsp;·&nbsp; ')}${t.tests.length > 2 ? ` 외 ${num(t.tests.length - 2)}개` : ''}</p></div>
      <div class="t2-acts"><button type="button" class="btn" data-todo-done="tests">결과 보기</button></div>
    </article>`);
  }
  if (t.idle.length) {
    out.push(`<article class="t2-todo" data-todo-card="idle">
      <span class="t2-ic pink" aria-hidden="true">${icon('moon')}</span>
      <div class="t2-todo-body"><h3>${num(t.idle_days)}일 넘게 안 들어온 학생 <em>${num(t.idle.length)}명</em></h3>
        <div class="t2-faces">${t.idle.slice(0, 6).map(r => avatar(r.avatar_key, { size: 'mini' })).join('')}<span>${t.idle.slice(0, 6).map(r => esc(r.name)).join(' · ')}${t.idle.length > 6 ? ` 외 ${num(t.idle.length - 6)}명` : ''}</span></div></div>
      <div class="t2-acts"><button type="button" class="btn t2-pink" data-todo-cheer>${icon('gift')}응원 코인</button><button type="button" class="btn" data-todo-done="idle">이름 보기</button></div>
    </article>`);
  }
  return out;
}

// 아래 숫자: 전체 보기 요약의 학생 칸을 학교 · 반으로 더한다(학교 화면 숫자와 같은 기준, server/teacher-overview.mjs).
export function todayFigures(A, all, cls, ov = teacherOverview().data) {
  if (!ov) return null;
  const rows = (ov.students || []).filter(r => r.active && (all || r.school_id === A.data.profile.active_school_id) && (!cls || r.class_name === cls));
  const sum = key => rows.reduce((n, r) => n + Number(r[key] || 0), 0);
  const days = [0, 0, 0, 0, 0, 0, 0];
  for (const r of rows) (r.wd || []).forEach((n, i) => { days[i] += Number(n || 0); });
  const tests = sum('wt');
  return { students: rows.length, today: rows.filter(r => r.today).length, questions: sum('today_total'), week_correct: sum('week_correct'), days, today_index: Math.min(6, Math.max(0, Math.floor((Date.now() - Number(ov.week_start || 0)) / 86400000))), tests, test_avg: tests ? Math.round(sum('ws') / tests) : 0 };
}
function figures(A, all, cls, label) {
  const ov = teacherOverview(), f = todayFigures(A, all, cls, ov.data);
  const v = x => f ? num(x) : '–';
  const pct = f?.students ? Math.round(f.today / f.students * 100) : 0;
  const max = Math.max(1, ...(f?.days || [1]));
  return `<div class="t2-sec"><h2>오늘 숫자</h2><small>${label}</small></div>
    <section class="t2-nums" aria-label="오늘 숫자">
      <button type="button" class="t2-num" data-go="students" data-student-quick="today"><small>오늘 공부한 학생</small><strong>${v(f?.today)}<em>/ ${v(f?.students)}명</em></strong><i>${f ? `${pct}% · 오늘 푼 문제 ${num(f.questions)}` : ov.error ? esc(ov.error) : '불러오는 중'}</i></button>
      <div class="t2-num"><small>이번 주 맞힌 단어</small><strong>${v(f?.week_correct)}<em>개</em></strong><span class="t2-spark" aria-label="요일별 맞힌 단어">${(f?.days || [0, 0, 0, 0, 0, 0, 0]).map((n, i) => `<i class="${f && i === f.today_index ? 'on' : ''} ${f && i > f.today_index ? 'later' : ''}" style="height:${Math.max(8, Math.round(n / max * 100))}%" title="${'월화수목금토일'[i]} ${num(n)}개"></i>`).join('')}</span></div>
      <button type="button" class="t2-num t2-num-3" data-go="results" data-results-view="sent"><small>이번 주 시험</small><strong>${v(f?.tests)}<em>개</em></strong><i>${f ? (f.tests ? `학생이 끝낸 실전시험 · 평균 ${num(f.test_avg)}점` : '이번 주 끝낸 실전시험이 없어요') : '불러오는 중'}</i></button>
    </section>`;
}

// "오늘" 화면 본문. head: 제목 줄(만들기 메뉴 포함), extra: 경고 · 학교별 표 같은 덧붙임.
export function todayPage(A, { all, cls, where, schoolName, head = '', warnings = '', after = '' }) {
  const t = scopedTodo(A, all, cls), state = teacherTodoData();
  const list = t ? cards(A, t, all, schoolName) : [];
  const done = todoDoneToday(A).size;
  const total = list.length + done;
  const pct = total ? Math.round(done / total * 100) : 100;
  const body = !t
    ? `<p class="tt-empty" ${state.error ? 'role="alert"' : 'role="status"'}>${state.error ? `${esc(state.error)} 잠시 뒤 다시 열어 주세요.` : '오늘 할 일을 모으는 중…'}</p>`
    : list.length
      ? `<div class="t2-progress"><b>${num(total)}개 중 ${num(done)}개 처리</b><span class="t2-bar"><i style="width:${pct}%"></i></span><small>처리하면 목록에서 사라져요</small></div><div class="t2-todos">${list.join('')}</div>`
      : `<article class="t2-done"><span class="t2-ok" aria-hidden="true">${icon('check')}</span><div><h3>오늘 할 일 끝</h3><p>${done ? `${num(done)}개를 처리했어요. ` : ''}새로 생기면 여기에 다시 모아 드려요.</p></div></article>`;
  return `${warnings}${head}${body}${figures(A, all, cls, where)}${after}`;
}
