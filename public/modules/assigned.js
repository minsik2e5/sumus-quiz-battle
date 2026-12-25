// V13.264 선생님이 낸 시험 · 과제(학생 화면).
//
// 첫 화면(/api/bootstrap)은 전부터 내 반의 시험(exams) · 과제(assignments) · 내 응시(attempts)를 보내 왔지만 그리는 곳이 없었다.
//   - 홈: 지금 할 일이 있을 때만 카드(제목 · 범위 · 마감 · 진행). 없으면 아무것도 그리지 않는다.
//   - 학습 → 시험: "선생님이 낸 시험"(진행 중 · 예정 · 제출함 · 마감) · "선생님이 낸 과제"(푼 문제 / 목표).
// 서버에 새로 묻는 것은 없다(이미 받은 것만 그린다). 응시 · 제출 · 결과 보기는 modules/sessions.js openExam · openResult 그대로.
import { esc, num, date, icon, modal, scope } from './ui.js';
import { EXAM_TYPES, PRACTICE_TYPES } from './core.js';

const HOME_MAX = 3, PAST_SHOWN = 5;
export const ASSIGNMENT_MODES = ['write_meaning', 'spell', 'eng2mean', 'mean2eng'];
export const ASSIGNMENT_RUN = 20;   // 과제 연습 한 번에 푸는 문제 수(남은 만큼, 서버 최소 5)

// 시험 한 개의 지금 상태. open: 볼 수 있음 · resume: 보던 중 · upcoming: 예정 · submitted: 제출함(again: 한 번 더 볼 수 있음) · closed: 마감(안 봄)
export function examStatus(exam, attempts, now = Date.now()) {
  const mine = (attempts || []).filter(a => a.exam_id === exam.id);
  const active = mine.find(a => a.status === 'active');
  const done = mine.filter(a => a.status === 'submitted').sort((a, b) => Number(b.submitted_at || 0) - Number(a.submitted_at || 0));
  const inTime = Number(exam.available_at || 0) <= now && now < Number(exam.due_at || 0);
  const left = Math.max(0, Number(exam.max_attempts || 1) - mine.length);
  if (active) return { state: 'resume', attempt: active, left };
  if (done.length) return { state: 'submitted', attempt: done[0], again: inTime && left > 0, left };
  if (Number(exam.available_at || 0) > now) return { state: 'upcoming', left };
  return { state: inTime ? 'open' : 'closed', left };
}
// 과제 진행도: 선생님 결과표와 같은 계산(그 과제로 한 연습의 푼 문제 합 / 목표).
export function assignmentStatus(task, sessions, now = Date.now()) {
  const target = Number(task.target_questions || 0);
  const solved = (sessions || []).filter(s => s.assignment_id === task.id).reduce((n, s) => n + Number(s.total || 0), 0);
  const state = solved >= target ? 'done' : Number(task.due_at || 0) > now ? 'open' : 'closed';
  return { state, solved, target, percent: target ? Math.min(100, Math.round(solved / target * 100)) : 0 };
}

const byDue = (a, b) => Number(a.x.due_at || 0) - Number(b.x.due_at || 0);
const exams = (A, now) => (A.data.exams || []).map(x => ({ x, s: examStatus(x, A.data.attempts, now) }));
const tasks = (A, now) => (A.data.assignments || []).map(x => ({ x, s: assignmentStatus(x, A.data.sessions, now) }));
const bar = percent => `<span class="as-bar" aria-hidden="true"><i style="width:${percent}%"></i></span>`;

export function assignedHome(A, now = Date.now()) {
  const list = [
    ...exams(A, now).filter(r => ['open', 'resume'].includes(r.s.state)).map(r => ({ ...r, exam: true })),
    ...tasks(A, now).filter(r => r.s.state === 'open')
  ].sort(byDue);
  if (!list.length) return '';
  const cards = list.slice(0, HOME_MAX).map(({ x, s, exam }) => {
    const act = exam ? (s.state === 'resume' ? '이어서 보기' : '시험 보기') : s.solved ? '이어서 하기' : '시작하기';
    const progress = exam ? (s.state === 'resume' ? '보던 중이에요' : `${num(x.question_count)}문제 · ${num(Math.round(x.duration_sec / 60))}분 · 아직 안 봤어요`) : `${num(s.solved)} / ${num(s.target)}문제`;
    return `<button type="button" class="as-card" ${exam ? `data-exam="${esc(x.id)}"` : `data-assignment="${esc(x.id)}"`}>
      <span class="as-copy"><small><em>${exam ? '시험' : '과제'}</em>${date(x.due_at)}까지</small><strong>${esc(x.title)}</strong><span>${esc(scope(x))}</span><span class="as-state">${progress}</span>${exam ? '' : bar(s.percent)}</span>
      <b>${act}${icon('arrow')}</b></button>`;
  }).join('');
  return `<section class="as-home" aria-label="선생님이 낸 시험 · 과제"><div class="as-head"><h2>선생님이 낸 시험 · 과제</h2>${list.length > HOME_MAX ? `<button type="button" class="text-button" data-go="exam">모두 보기 ${num(list.length)}</button>` : ''}</div>${cards}</section>`;
}

const STATE = { open: ['진행 중', 'on'], resume: ['보던 중', 'on'], upcoming: ['예정', 'soon'], submitted: ['제출함', 'done'], closed: ['마감', 'off'], done: ['완료', 'done'] };
const pill = state => `<em class="as-pill ${STATE[state][1]}">${STATE[state][0]}</em>`;
function examRow({ x, s }) {
  const when = s.state === 'upcoming' ? `${date(x.available_at)} 시작 · ${date(x.due_at)} 마감` : s.state === 'submitted' && !s.again ? `${date(s.attempt.submitted_at)} 제출` : `${date(x.due_at)} ${s.state === 'closed' ? '마감됨' : '마감'}`;
  const score = s.state === 'submitted' ? (s.attempt.score !== undefined ? `${num(s.attempt.score)}점` : '결과 공개 전') : '';
  const buttons = s.state === 'open' || s.state === 'resume' ? `<button type="button" class="btn primary small" data-exam="${esc(x.id)}">${s.state === 'resume' ? '이어서 보기' : '시험 보기'}</button>`
    : s.state === 'submitted' ? `<button type="button" class="btn small" data-result="${esc(s.attempt.id)}">결과 보기</button>${s.again ? `<button type="button" class="btn small" data-exam="${esc(x.id)}">한 번 더 보기</button>` : ''}` : '';
  return `<li class="as-row"><div class="as-copy"><small>${pill(s.state)}${esc(when)}</small><strong>${esc(x.title)}</strong><span>${esc(scope(x))}</span><span class="as-state">${[EXAM_TYPES[x.exam_type]?.label, `${num(x.question_count)}문제`, `${num(Math.round(x.duration_sec / 60))}분`, score].filter(Boolean).map(esc).join(' · ')}</span></div>${buttons ? `<div class="as-act">${buttons}</div>` : ''}</li>`;
}
function taskRow({ x, s }) {
  return `<li class="as-row"><div class="as-copy"><small>${pill(s.state)}${esc(date(x.due_at))} ${s.state === 'closed' ? '마감됨' : '마감'}</small><strong>${esc(x.title)}</strong><span>${esc(scope(x))}</span><span class="as-state">${num(s.solved)} / ${num(s.target)}문제</span>${bar(s.percent)}</div>${s.state === 'open' ? `<div class="as-act"><button type="button" class="btn primary small" data-assignment="${esc(x.id)}">${s.solved ? '이어서 하기' : '시작하기'}</button></div>` : ''}</li>`;
}
export function assignedList(A, now = Date.now()) {
  const all = exams(A, now), work = tasks(A, now);
  if (!all.length && !work.length) return '';
  const live = r => ['open', 'resume'].includes(r.s.state) || r.s.again;
  const section = (title, list, row, isLive, wait, key) => {
    if (!list.length) return '';
    const now2 = [...list.filter(isLive).sort(byDue), ...list.filter(wait).sort(byDue)];
    const past = list.filter(r => !isLive(r) && !wait(r)).sort((a, b) => byDue(b, a));
    const open = A.assignedPast === key || A.assignedPast === 'all', shown = open ? past : past.slice(0, PAST_SHOWN);
    return `<section class="as-list" aria-label="${title}"><h2>${title}</h2><ul>${[...now2, ...shown].map(row).join('')}</ul>${past.length > shown.length ? `<button type="button" class="text-button as-more" data-assigned-past="${key}">지난 것 ${num(past.length - shown.length)}개 더 보기</button>` : ''}</section>`;
  };
  return section('선생님이 낸 시험', all, examRow, live, r => r.s.state === 'upcoming', 'exam')
    + section('선생님이 낸 과제', work, taskRow, r => r.s.state === 'open', () => false, 'task');
}

// 과제 창: 진행도를 보고 방식을 골라 시작한다. start(mode) → 연습 시작 · memorize() → 이 범위 외우기.
export function openAssignment(A, id, { start, memorize }) {
  const task = (A.data.assignments || []).find(a => a.id === id);
  if (!task) return;
  const s = assignmentStatus(task, A.data.sessions), run = assignmentRun(s);
  const close = modal(`<span class="pill">선생님 과제</span><h2>${esc(task.title)}</h2><p>${esc(scope(task))} · ${date(task.due_at)}까지</p>
    <div class="as-progress"><p><b>${num(s.solved)}</b> / ${num(s.target)}문제</p>${bar(s.percent)}</div>
    <p class="tiny muted">방식을 고르면 ${num(run)}문제를 바로 풀어요. 이 창에서 시작한 연습만 과제로 세요.</p>
    <div class="as-modes">${ASSIGNMENT_MODES.map(mode => `<button type="button" class="btn full" data-as-mode="${mode}">${esc(PRACTICE_TYPES[mode])}</button>`).join('')}</div>
    <button type="button" class="text-button" id="as-memorize">먼저 단어 외우기</button>`, '선생님 과제');
  document.querySelectorAll('[data-as-mode]').forEach(b => { b.onclick = () => start(task, b.dataset.asMode, run, b, close); });
  document.querySelector('#as-memorize').onclick = () => { close(); memorize(task); };
}
export const assignmentRun = s => Math.max(5, Math.min(ASSIGNMENT_RUN, s.target - s.solved));
