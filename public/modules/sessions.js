import { findTeacherRecord } from './teacher-records.js';
import { api, $, $$, icon, esc, time, date, recordRangeLabel, scope, toast, modal, buttonBusy } from './ui.js';
import { EXAM_TYPES, PRACTICE_TYPES, CHARACTERS, practiceDurationSec, levelInfo, grade, displayEnglish, TEST_SECONDS_PER_QUESTION, TEST_LEAVE_LIMIT, testDurationSec } from './core.js';
import { avatar } from './character.js';
import { playSound } from './sound.js';
import { getRanges, activePeriod, inPeriod } from './student.js';
import { withKind, isSharedCode, sharedWords } from './common-book.js';
import { gradeBooks } from './school-classes.js';
import { uiArt, artOr } from './emblems.js';
import { EXAM_XP_PER_ANSWER, EXAM_COINS, STUDY_COINS } from './rewards.js';
import { rewardEventResult } from './reward-events-ui.js';
import { setBackBlock } from './back-button.js';

// V13.73: a 발음 듣기 button next to an English word shown as the question (never next to a
// Korean meaning: there the English sound would give the answer away).
function speakablePrompt(prompt, english, cls = '') {
  const h2 = `<h2 class="question-prompt ${cls}">${esc(prompt)}</h2>`;
  return english ? `<div class="speak-row-v1373">${h2}<button type="button" class="speak-btn-v1373" id="speak-prompt" aria-label="${esc(prompt)} 발음 듣기">${icon('sound')}</button></div>` : h2;
}
function speakEnglish(text) {
  if (!('speechSynthesis' in window)) return toast('이 기기에서는 발음 듣기를 지원하지 않아요.');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim());
  u.lang = 'en-US'; u.rate = .82;
  u.onerror = () => toast('발음을 재생하지 못했어요. 다시 눌러주세요.');
  speechSynthesis.speak(u);
}
let A, redraw, refresh, behind = () => {}, examState = null, practiceState = null, prefetchedPractice = null, practiceAdvanceTimer = null, practiceOffset = 0, practiceAutoFinishing = false, practiceQuestionTimingOut = false, practiceGuardId = null, pendingPracticeSave = false, timer, saving = Promise.resolve(), inputVersion = 0, dirty = false, syncError = '', debounce, audio;
export function configureSessions(state, render, reload, reloadBehind) { A = state; redraw = render; refresh = reload; behind = reloadBehind || (() => reload().then(render, () => {})); }
// V13.265 결과 화면에서 나가기: 화면부터 바꾸고 최신 기록은 뒤에서 받는다(인터넷이 끊겨도 버튼이 듣게).
function leaveResult(tab, doneId = null) {
  leaveSession(); A.tab = tab;
  if (doneId && A.data.active_practice === doneId) { A.data.active_practice = null; A.data.active_practice_summary = null; }
  redraw(); window.scrollTo(0, 0); behind();
}
const mount = html => { $('#app').innerHTML = html; window.scrollTo(0, 0); };
const draftKey = () => `sumus:v12:exam:${A.data.profile.id}:${examState.attempt.id}`;
function localSave() {
  if (!examState || examState.attempt.status !== 'active') return;
  try { localStorage.setItem(draftKey(), JSON.stringify({ answers: examState.attempt.answers, index: examState.index, revision: examState.attempt.revision, dirty })); }
  catch { syncError = '이 기기에 임시 저장하지 못했어요. 서버 저장 상태를 확인해주세요.'; }
}
// 실전 모드의 뒤로가기 막기(방문 기록은 back-button.js 한 곳에서만 다룬다).
function testBackGuard() {
  if (!practiceGuardId || !practiceState || practiceState.finished || practiceState.run_mode !== 'test') return false;
  toast('실전 모드에서는 뒤로 갈 수 없어요. 시험을 끝까지 완료해주세요.');
  return true;
}
function armTestGuard(id) { practiceGuardId = id; setBackBlock(testBackGuard); }
function disarmTestGuard() { practiceGuardId = null; setBackBlock(null); }
export function leaveSession() { clearInterval(timer); clearTimeout(debounce); clearTimeout(practiceAdvanceTimer); timer = null; practiceAdvanceTimer = null; prefetchedPractice = null; practiceOffset = 0; practiceAutoFinishing = false; practiceQuestionTimingOut = false; pendingPracticeSave = false; serverNext.clear(); lastServerAnswer = null; brokenSession = null; disarmTestGuard(); A.screen = null; }
export async function openExam(eid) {
  const e = A.data.exams.find(e => e.id === eid); if (!e) return;
  const close = modal(`<span class="pill">실전시험</span><h2>${esc(e.title)}</h2><p>${e.school} · ${esc(scope(e))}</p><div class="detail-grid"><div><b>${EXAM_TYPES[e.exam_type].label}</b><small>한 가지 유형으로 출제</small></div><div><b>${e.question_count}문제</b><small>제한시간 ${Math.round(e.duration_sec / 60)}분</small></div><div><b>${e.max_attempts}회</b><small>응시 가능 횟수</small></div><div><b>${e.passing_score}점</b><small>통과 기준</small></div></div><div class="exam-info">${icon('clock')}<p>시작하면 시간이 흐릅니다.<br>시간이 끝나면 저장된 답안이 자동 제출돼요.</p></div><button class="btn ink full" id="begin-exam">${A.data.attempts.some(a => a.exam_id === eid && a.status === 'active') ? '이어서 응시하기' : '시험 시작하기'}</button>`, '실전시험 시작');
  $('#begin-exam').onclick = async e => {
    buttonBusy(e.currentTarget);
    try { const data = await api('/exams/start', { exam_id: eid }); close(); await beginExam(data); }
    catch (err) { toast(err.message); buttonBusy($('#begin-exam'), false); }
  };
}
async function beginExam(data) {
  leaveSession(); A.screen = 'exam'; examState = { ...data, index: 0, review: false, offset: data.server_time - Date.now() };
  inputVersion = 0; dirty = false; syncError = ''; saving = Promise.resolve();
  try {
    const local = JSON.parse(localStorage.getItem(draftKey()) || 'null');
    if (local) { examState.index = Math.min(Math.max(0, local.index || 0), data.attempt.total - 1); if (local.dirty && local.revision === data.attempt.revision) { Object.assign(examState.attempt.answers, local.answers); dirty = true; } }
  } catch {}
  localSave(); renderExam();
  timer = setInterval(examTick, 500);
  if (dirty) flushDraft();
  examTick();
}
function examTick() {
  if (!examState || A.screen !== 'exam') return;
  const left = Math.ceil((examState.attempt.deadline - Date.now() - examState.offset) / 1000), el = $('#timer-value');
  if (el) el.textContent = time(left);
  $('#exam-timer')?.classList.toggle('urgent', left <= 60);
  // After a failed auto-submit, back off instead of retrying on every 500ms tick.
  if (left <= 0 && Date.now() >= (examState.autoRetryAt || 0)) submitExam(true);
}
window.addEventListener('online', () => { if (examState?.autoRetryAt) { examState.autoRetryAt = 0; examTick(); } });
function saveLabel() {
  const node = $('#save-state'); if (!node) return;
  node.classList.toggle('error', !!syncError);
  node.innerHTML = syncError ? `${esc(syncError)} <button class="text-button" id="retry-sync">다시 저장</button>` : `${icon(dirty ? 'clock' : 'check')}${dirty ? '답안 저장 중…' : '답안 저장됨'}`;
  $('#retry-sync')?.addEventListener('click', () => flushDraft());
}
function captureAnswer(value) {
  const x = examState; if (!x || x.submitting || x.attempt.status !== 'active') return;
  x.attempt.answers[x.index] = value; dirty = true; inputVersion++; localSave(); saveLabel();
  const count = Object.values(x.attempt.answers).filter(v => v?.trim()).length;
  if ($('#answered-count')) $('#answered-count').textContent = `${count} / ${x.attempt.total} 답변`;
  clearTimeout(debounce); debounce = setTimeout(flushDraft, 220);
}
async function flushDraft() {
  clearTimeout(debounce);
  const x = examState;
  saving = saving.then(async () => {
    if (!x || x !== examState || !dirty || x.attempt.status !== 'active' || x.submitting) return;
    const version = inputVersion, answers = { ...x.attempt.answers };
    try {
      const data = await api(`/attempts/${x.attempt.id}/draft`, { lease: x.attempt.lease, revision: x.attempt.revision, answers });
      x.attempt.revision = data.attempt.revision; syncError = '';
      if (data.attempt.status === 'submitted') { showExamResult(data); return; }
      if (inputVersion === version) dirty = false;
      localSave(); saveLabel();
    } catch (err) {
      syncError = err.status === 409 ? err.message : '연결이 끊겼어요. 답안은 이 기기에 보관 중이에요.';
      if (err.status === 409) {
        try {
          const remote = await api(`/attempts/${x.attempt.id}`);
          if (remote.attempt.status === 'submitted') { showExamResult(remote); return; }
          if (remote.attempt.lease === x.attempt.lease && Object.entries(answers).every(([k, v]) => remote.attempt.answers[k] === v)) {
            x.attempt.revision = remote.attempt.revision; dirty = inputVersion !== version; syncError = '';
          }
        } catch {}
      }
      localSave(); saveLabel();
    }
  });
  await saving;
}
function renderExam() {
  const x = examState, a = x.attempt, answered = Object.values(a.answers).filter(v => v?.trim()).length;
  const header = `<header class="session-header"><div class="row between"><h1>${x.review ? '최종 답안 확인' : '실전시험'}</h1><span class="exam-timer" id="exam-timer">${uiArt('stopwatch', 'timer-art')}<span id="timer-value">${time(Math.ceil((a.deadline - Date.now() - x.offset) / 1000))}</span></span></div><div class="question-count row between"><span>${esc(x.exam.title)}</span><span id="answered-count">${answered} / ${a.total} 답변</span></div><div class="progress"><i style="width:${answered / a.total * 100}%"></i></div></header>`;
  if (x.review) {
    mount(`<div class="session-app">${header}<main class="question-area"><div class="review-head"><span class="pill">제출 전 확인</span><h2>${answered === a.total ? '모든 문제에 답했어요.' : `${a.total - answered}문제가 남아 있어요.`}</h2><p>번호를 누르면 해당 답안을 수정할 수 있어요.</p></div><div class="answer-grid">${a.questions.map((q, i) => `<button data-question="${i}" class="${a.answers[i]?.trim() ? 'answered' : ''}" aria-label="${i + 1}번 ${a.answers[i]?.trim() ? '답변 완료' : '미응답'}">${i + 1}</button>`).join('')}</div><div>${a.questions.map((q, i) => `<button class="review-item" data-question="${i}"><span>${String(i + 1).padStart(2, '0')}</span><div class="grow"><p>${esc(q.prompt)}</p><small>${esc(a.answers[i] || '미응답')}</small></div>${icon('chevron')}</button>`).join('')}</div><div id="save-state" class="save-state"></div><button class="btn ink full" id="final-submit">최종 제출하기</button><button class="text-button" id="review-back" style="width:100%">문제로 돌아가기</button><div id="submit-error" role="alert"></div></main></div>`);
    $$('[data-question]').forEach(b => b.onclick = () => { x.index = Number(b.dataset.question); x.review = false; renderExam(); });
    $('#review-back').onclick = () => { x.review = false; renderExam(); };
    $('#final-submit').onclick = () => {
      const missing = a.total - Object.values(a.answers).filter(v => v?.trim()).length;
      const close = modal(`<h2>답안을 제출할까요?</h2><p>${missing ? `미응답 ${missing}문제가 있어요. ` : ''}제출 후에는 답안을 수정할 수 없어요.</p><button class="btn ink full" id="confirm-submit">제출하기</button>`, '최종 제출 확인');
      $('#confirm-submit').onclick = () => { close(); submitExam(); };
    };
  } else {
    const q = a.questions[x.index], value = a.answers[x.index] || '', writing = EXAM_TYPES[q.type].input;
    mount(`<div class="session-app">${header}<main class="question-area"><div class="row between"><span class="question-type">${EXAM_TYPES[q.type].label}</span><span class="pill">${x.index + 1} / ${a.total}</span></div>${speakablePrompt(q.prompt, !['write_en', 'mean2eng_mc'].includes(q.type), ['write_en', 'mean2eng_mc'].includes(q.type) ? 'korean' : '')}${writing ? `<label><span class="hidden">${q.type === 'write_en' ? '영어 답안' : '뜻 답안'}</span><textarea rows="2" class="answer-input" id="exam-answer" aria-label="${q.type === 'write_en' ? '영어 답안' : '뜻 답안'}" placeholder="${q.type === 'write_en' ? '영어 단어를 입력하세요' : '한국어 뜻을 입력하세요'}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="500" lang="${q.type === 'write_en' ? 'en' : 'ko'}">${esc(value)}</textarea></label><p class="input-caption">${q.type === 'write_meaning' ? '뜻이 여러 개라면, 그중 하나를 정확히 적어주세요.' : '대소문자는 구분하지 않아요.'}</p>` : `<div class="options">${q.options.map((o, i) => `<button class="option ${value === o ? 'selected' : ''}" data-choice="${i}" aria-pressed="${value === o}"><span class="letter">${i + 1}</span><span>${esc(o)}</span></button>`).join('')}</div>`}<div class="answer-controls"><button class="btn" id="exam-prev" ${x.index === 0 ? 'disabled' : ''}>${icon('back')} 이전</button><button class="btn ink" id="exam-next">${x.index === a.total - 1 ? '답안 검토' : '다음'} ${icon('arrow')}</button></div><div id="save-state" class="save-state"></div><button class="text-button" id="all-answers" style="width:100%">전체 답안 보기</button><div id="submit-error" role="alert"></div></main></div>`);
    $('#speak-prompt')?.addEventListener('click', () => speakEnglish(q.prompt));
    $('#exam-answer')?.addEventListener('input', e => captureAnswer(e.target.value));
    $$('[data-choice]').forEach(b => b.onclick = () => { captureAnswer(q.options[Number(b.dataset.choice)]); $$('[data-choice]').forEach(v => { const selected = v === b; v.classList.toggle('selected', selected); v.setAttribute('aria-pressed', String(selected)); }); flushDraft(); });
    $('#exam-prev').onclick = () => { flushDraft(); x.index--; localSave(); renderExam(); };
    $('#exam-next').onclick = () => { flushDraft(); if (x.index === a.total - 1) x.review = true; else x.index++; localSave(); renderExam(); };
    $('#all-answers').onclick = () => { flushDraft(); x.review = true; renderExam(); };
  }
  saveLabel();
}
async function submitExam(auto = false) {
  const x = examState; if (!x || x.submitting || A.screen !== 'exam') return;
  if (!auto) { await flushDraft(); if (dirty && syncError) { toast('답안 저장 후 제출할 수 있어요. 연결을 확인해주세요.'); return; } }
  x.submitting = true; clearTimeout(debounce);
  $$('button,textarea', $('#app')).forEach(b => b.disabled = true);
  try {
    const result = await api(`/attempts/${x.attempt.id}/submit`, { answers: x.attempt.answers, revision: x.attempt.revision, lease: x.attempt.lease });
    showExamResult(result, true);
  } catch (err) {
    x.submitting = false;
    if (auto) {
      x.autoFailures = (x.autoFailures || 0) + 1;
      x.autoRetryAt = Date.now() + Math.min(30000, 2000 * 2 ** (x.autoFailures - 1));
    }
    const offline = navigator.onLine === false;
    // V13.264 안내보다 먼저 다시 그린다(버튼을 다시 누를 수 있게). 예전에는 안내 뒤에 그려서 안내가 바로 지워졌다. 안내 칸은 최종 확인 화면에만 있다.
    if (!auto || !$('#submit-error')) { x.review = true; renderExam(); }
    const node = $('#submit-error'); if (node) node.innerHTML = `<div class="error-box">${auto ? (offline ? '시간이 종료됐어요. 인터넷이 연결되면 자동으로 제출 결과를 확인해요.' : '시간이 종료됐어요. 서버 제출 결과를 확인 중이에요.') : `제출하지 못했어요. ${esc(err.message)}`}<button id="retry-submit">${auto ? '다시 확인' : '다시 제출'}</button></div>`;
    $('#retry-submit')?.addEventListener('click', () => submitExam(auto));
  }
}
export async function openResult(id) { const data = await api(`/attempts/${id}`); if (A.data.profile.role === 'teacher') {
  modal(`<span class="pill">학생 답안</span><h2>${esc(data.exam.title)}</h2><p>${data.attempt.correct} / ${data.attempt.total} 정답 · ${data.attempt.score}점</p>${data.attempt.details.map(d => `<div class="wrong-word"><span class="pill ${d.correct ? 'green' : 'red'}">${d.number}번 ${d.correct ? '정답' : '오답'}</span><p><b>${esc(d.word)}</b></p><p>${esc(d.meaning)}</p><small>학생 답안: ${esc(d.answer || '미응답')}</small></div>`).join('')}`, '시험 답안');
  } else showExamResult(data);
}
function showExamResult(data, fresh = false) {
  leaveSession(); if (examState) { try { localStorage.removeItem(draftKey()); } catch {} }
  A.screen = 'result'; const a = data.attempt, e = data.exam, reveal = a.score !== undefined;
  mount(`<div class="session-app"><main class="result-page"><span class="pill">${a.auto_submitted ? '시간 종료 · 자동 제출' : '제출 완료'}</span><h1>${reveal ? '실전시험을 마쳤어요.' : '답안을 제출했어요.'}</h1><p>${esc(e.title)}</p>${reveal ? `<div class="result-number">${a.score}<small>점</small></div><span class="pill ${a.score >= e.passing_score ? 'green' : ''}">${a.score >= e.passing_score ? '통과했어요' : '조금 더 연습해봐요'}</span><div class="record-stats"><div><strong>${a.correct}</strong><span>정답</span></div><div><strong>${a.total - a.correct}</strong><span>오답 · 미응답</span></div><div><strong>${a.total}</strong><span>전체 문제</span></div></div>` : `${icon('lock', 'result-lock')}<p>선생님이 결과를 공개하면<br>시험 기록에서 확인할 수 있어요.</p>`}${a.reward ? `<div class="result-reward-card exam-reward-v1370"><div><span>코인</span><strong><i class="coin-ico" aria-hidden="true"></i>+${Number(a.reward.coins || 0)}</strong></div><div><span>경험치</span><strong>+${Number(a.reward.xp || 0)}</strong></div></div>` : ''}<button class="btn ink full" data-back id="result-home">시험 목록으로</button>${reveal ? '<button class="btn full" id="result-answers">답안 확인하기</button>' : ''}<p class="quiet-note">실전시험은 푼 문제마다 경험치 ${EXAM_XP_PER_ANSWER}, 절반 이상 풀면 코인 ${EXAM_COINS}개를 받아요(시험마다 처음 한 번). 점수는 따로 기록돼요.</p><section id="result-details"></section></main></div>`);
  $('#result-home').onclick = () => leaveResult('exam');
  // V13.279 방금 낸 시험이 만점일 때만(지난 결과를 다시 열 때는 하지 않는다).
  if (fresh && reveal && Number(a.score) === 100) celebratePerfect({ words: (a.details || []).map(d => ({ word: d.word, answer: d.answer || d.meaning })), total: a.total, title: '실전시험', range: e.title });
  $('#result-answers')?.addEventListener('click', () => {
    $('#result-details').innerHTML = a.details.map((d, index) => `<div class="wrong-word"><span class="pill ${d.correct ? 'green' : 'red'}">${d.number}번 ${d.correct ? '정답' : '오답'}</span><p><b>${esc(d.word)}</b></p><p>${esc(d.meaning)}</p><small>내 답안: ${esc(d.answer || '미응답')}</small>${!d.correct && d.type === 'write_meaning' && d.answer ? `<button class="meaning-dispute-button" data-exam-dispute="${index}">🙋 이 답도 맞는 것 같아요</button>` : ''}</div>`).join('');
    $$('[data-exam-dispute]').forEach(button => button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await api('/meaning-disputes', { source_type: 'exam', source_id: a.id, question_index: Number(button.dataset.examDispute) }, 'POST');
        button.textContent = '✓ 이의제기 접수 완료';
        toast('뜻 이의제기를 보냈어요.');
      } catch (err) { button.disabled = false; toast(err.message); }
    }));
  });
}
// V13.64: the teacher list arrives without per-answer lists; load this one record's details.
// V13.216 학생 목록도 일주일 지난 기록은 요약만 온다(답 상세는 서버 보관): 기록을 열거나 오답 다시 풀기 · 같은 범위 다시를
// 누를 때 그 기록 한 개만 받는다. 받은 기록은 목록에 넣어 두어 다시 묻지 않는다. 못 받으면 null(안내는 여기서 띄운다).
// V13.214 선생님 첫 화면에는 오늘 기록만 있어서, 결과 분석 탭 · 학생 기록 창에서 받은 기록(modules/teacher-records.js)도 찾는다.
export async function sessionWithDetails(sessionId) {
  const teacher = A?.data?.profile?.role === 'teacher';
  let session = A?.data?.sessions?.find(item => item.id === sessionId) || (teacher ? findTeacherRecord(sessionId) : null);
  if (!session && !teacher) return null;
  if (session && !session.details_omitted) return session;
  try {
    const full = await api(`/sessions/${encodeURIComponent(sessionId)}`);
    const list = A.data.sessions; const index = list.findIndex(item => item.id === sessionId);
    session = { ...full, details_omitted: false };
    if (index >= 0) list[index] = session;
    return session;
  } catch (err) { toast(err.message || '답안을 불러오지 못했어요.'); return null; }
}
export async function openPracticeRecord(sessionId) {
  const teacher = A?.data?.profile?.role === 'teacher';
  const listed = A?.data?.sessions?.find(item => item.id === sessionId) || (teacher ? findTeacherRecord(sessionId) : null);
  if (!listed && !teacher) return toast('연습 기록을 찾을 수 없어요.');
  const session = await sessionWithDetails(sessionId);
  if (!session) return;
  const disputes = (A.data.meaning_disputes || []).filter(item => item.source_type === 'practice' && item.source_id === session.id);
  const runLabel = session.run_mode === 'test' ? '실전시험' : '연습시험';
  const pending = disputes.filter(item => item.status === 'pending').length;
  const regraded = disputes.some(item => String(item.status || '').startsWith('approved')) || !!session.regraded_at;
  const score = session.score ?? (session.total ? Math.round(session.correct / session.total * 100) : 0);
  const durable = Array.isArray(session.answer_records) ? session.answer_records : [];
  const wrong = durable.length ? durable.filter(item => item.correct === false && !item.regraded && !item.timed_out) : (session.wrong_details || []).filter(item => !item.regraded && !item.timed_out);
  const timedOut = durable.filter(item => item.timed_out && !item.regraded);
  const wrongCount = Number.isFinite(Number(session.wrong_count)) ? Number(session.wrong_count) : wrong.length;
  const unanswered = Number.isFinite(Number(session.unanswered_count)) ? Number(session.unanswered_count) : timedOut.length + Math.max(0, Number(session.total || 0) - durable.length);
  const perfect = session.perfect === true || (score === 100 && wrongCount === 0 && unanswered === 0);
  const rangeText = (session.range_codes || []).map(code => esc(recordRangeLabel(session, code))).join(' · ') || '선택 범위';
  const statusText = pending ? `${score}점 (임시 · 이의제기 ${pending}건 심사중)` : regraded ? `${score}점 · 재채점 완료` : `${score}점`;
  const missed = [...wrong, ...timedOut];
  const wrongHtml = missed.length
    ? missed.map(item => {
        const isTimeout = !!item.timed_out;
        const dispute = isTimeout ? null : disputes.find(d => d.question_id === item.question_id || (d.word_id === item.word_id && d.answer === item.answer));
        const dStatus = dispute?.status === 'pending' ? ' · 이의제기 심사중' : String(dispute?.status || '').startsWith('approved') ? ' · 정답 인정' : dispute?.status === 'rejected' ? ' · 오답 유지' : '';
        const canDispute = !isTimeout && A.data.profile.role === 'student' && item.type === 'write_meaning' && item.answer && !dispute;
        return `<div class="wrong-word"><span class="pill ${isTimeout ? 'red' : 'red'}">${isTimeout ? 'TIME OUT' : '오답'}</span><p><b>${esc(item.word)}</b></p><p>${esc(item.meaning)}</p><small>${isTimeout ? '시간 초과 · 미응답' : '내 답: ' + esc(item.answer || '미응답')}${dStatus}</small>${canDispute ? `<button class="meaning-dispute-button" data-practice-dispute="${esc(item.question_id)}">이의제기</button>` : ''}</div>`;
      }).join('')
    : perfect
      ? '<div class="result-note">PERFECT · 모든 문항을 맞혔어요.</div>'
      : session.details_trimmed_at
        ? '<div class="result-note">한 달이 지나 답안 목록을 정리한 기록이에요. 점수와 정답 수는 그대로예요.</div>'
      : unanswered
        ? `<div class="result-note">미응답 ${unanswered}개가 있어요.</div>`
        : '<div class="result-note">오답 상세가 저장되지 않은 이전 기록이에요.</div>';
  const close = modal(`<span class="pill">${esc(PRACTICE_TYPES[session.mode] || '연습')} · ${runLabel}</span><h2>${esc(session.school || '')} · ${rangeText}</h2><div class="result-number">${statusText}</div><div class="detail-grid"><div><b>${session.correct} / ${session.total}</b><small>정답</small></div><div><b>${wrongCount}</b><small>오답</small></div><div><b>${unanswered}</b><small>미응답</small></div><div><b>${time(session.duration_sec || 0)}</b><small>소요시간</small></div></div><section style="margin-top:18px"><div class="section-title"><h3>답안 확인</h3></div>${wrongHtml}</section>${session.run_mode === 'test' && A.data.profile.role === 'student' ? '<p class="self-test-auto-note-v13123">✓ 선생님이 이 결과를 바로 확인해요</p>' : ''}${missed.length && A.data.profile.role === 'student' ? '<button class="btn primary full" id="retry-wrong-practice">틀린·미응답 단어 다시 연습</button>' : ''}`, '내 연습 기록');
  $$('[data-practice-dispute]').forEach(button => button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api('/meaning-disputes', { source_type: 'practice', source_id: session.id, question_id: button.dataset.practiceDispute }, 'POST');
      button.textContent = '✓ 이의제기 접수 완료';
      toast('뜻 이의제기를 보냈어요.');
    } catch (error) { button.disabled = false; toast(error.message); }
  }));
  $('#retry-wrong-practice')?.addEventListener('click', async event => {
    buttonBusy(event.currentTarget);
    try {
      close();
      A.mode = session.mode || 'write_meaning';
      await startPractice({ wordIds: [...new Set(missed.map(item => item.word_id).filter(Boolean))], mode: session.mode, runMode: 'practice', examStyle: true, confirmed: true });
    } catch (error) { toast(error.message); }
  });
}
const sortedStrings = list => [...(list || [])].map(String).sort();
function samePracticeRequest(data, payload) {
  if (!data || !payload) return false;
  if ((payload.mode || data.mode) !== data.mode) return false;
  if ((payload.run_mode || 'practice') !== (data.run_mode || 'practice')) return false;
  if (Boolean(payload.exam_style) !== Boolean(data.exam_style)) return false;
  if (!data.exam_style && Boolean(payload.cover_all) !== Boolean(data.cover_all)) return false;
  if (Boolean(payload.daily_quest) !== Boolean(data.daily_quest)) return false;
  if ((payload.assignment_id || null) !== (data.assignment_id || null)) return false;
  if (Array.isArray(payload.word_ids) && payload.word_ids.length) {
    if ((data.run_mode === 'test' || data.exam_style) && payload.target) {
      const pool = new Set(payload.word_ids.map(String));
      if (!(data.word_ids || []).every(id => pool.has(String(id)))) return false;
    } else if (JSON.stringify(sortedStrings(payload.word_ids)) !== JSON.stringify(sortedStrings(data.word_ids))) return false;
  } else if (Array.isArray(payload.range_codes)) {
    if (JSON.stringify(sortedStrings(payload.range_codes)) !== JSON.stringify(sortedStrings(data.range_codes))) return false;
  }
  if (payload.target && Number(payload.target) !== Number(data.target)) return false;
  return true;
}
function enterPracticeSession(data) {
  leaveSession();
  practiceState = data;
  practiceOffset = Number(data.server_time || Date.now()) - Date.now();
  prefetchedPractice = null;
  A.screen = 'practice';
  if (data.run_mode === 'test') armTestGuard(data.id);
  renderPractice();
}
async function resolveExistingPractice(data, payload) {
  const activeDeadline = data.timer_mode === 'question' ? data.question_deadline : data.deadline;
  const left = activeDeadline ? Math.max(0, Math.ceil((activeDeadline - Date.now() - (Number(data.server_time || Date.now()) - Date.now())) / 1000)) : 0;
  const rangeText = (data.range_codes || []).map(code => esc(recordRangeLabel({ division: A.data.profile.division, school: data.school }, code))).join(' · ') || '선택 범위';
  const close = modal(`<span class="pill">${data.run_mode === 'test' ? '실전 모드 진행 중' : '연습 진행 중'}</span><h2>이미 진행 중인 학습이 있어요.</h2><p>${esc(rangeText)} · ${esc(PRACTICE_TYPES[data.mode] || data.mode)} · ${data.target}문제</p><div class="detail-grid"><div><b>${Math.min(Number(data.score_total || 0), Number(data.target || 0))} / ${data.target}</b><small>진행</small></div><div><b>${data.timer_mode === 'question' ? left + '초' : time(left)}</b><small>${data.timer_mode === 'question' ? '현재 문제' : '남은 시간'}</small></div></div><p class="quiet-note">새로 고른 범위로 시작한 것처럼 바꾸지 않고, 먼저 기존 학습을 어떻게 할지 확인해요.</p><button class="btn primary full" id="resume-existing-practice">기존 학습 이어가기</button>${data.run_mode !== 'test' ? '<button class="btn full" id="finish-existing-practice">기존 연습 저장 후 새 설정 시작</button>' : ''}`, '진행 중인 학습');
  $('#resume-existing-practice').onclick = () => { close(); enterPracticeSession(data); };
  $('#finish-existing-practice')?.addEventListener('click', async event => {
    const pressed = event.currentTarget; buttonBusy(pressed);
    try {
      await api(`/practice/${data.id}/finish`, {});
      await refresh();
      const next = await api('/practice/start', payload);
      close();
      enterPracticeSession(next);
    } catch (error) {
      buttonBusy(pressed, false);
      toast(error.message);
    }
  });
}
export async function resumeActivePractice() {
  const activeId = A?.data?.profile?.role === 'student' ? A.data.active_practice : null;
  if (!activeId) return false;
  try {
    const active = await api(`/practice/${activeId}`);
    if (active?.finished) {
      A.data.active_practice = null;
      A.data.active_practice_summary = null;
      return false;
    }
    enterPracticeSession(active);
    return true;
  } catch (error) {
    if (error?.status === 404) {
      A.data.active_practice = null;
      A.data.active_practice_summary = null;
      return false;
    }
    throw error;
  }
}

async function syncPracticeState() {
  const current = practiceState;
  // While answers are still being saved the server is behind the screen; the
  // save queue reconciles on its own.
  if (A?.screen !== 'practice' || !current?.id || current.finished || answering || pendingAnswers > 0) return;
  try {
    const latest = await api(`/practice/${current.id}`);
    if (!latest || practiceState?.id !== current.id) return;
    practiceOffset = Number(latest.server_time || Date.now()) - Date.now();
    prefetchedPractice = null;
    if (latest.finished) { practiceState = latest; return finishPracticeView(); }
    refreshPracticeView(latest);
  } catch (error) {
    if (!error?.transient) toast(error.message);
  }
}

// V13.265 서버에서 다시 받은 상태를 화면에 넣는다. 같은 문제면 쓰던 답을 지우지 않는다: 보이는 것이 같으면 그리지 않고,
// 다르면(이탈 수 등) 다시 그린 뒤 글자 · 커서를 되돌린다.
const drawnKey = x => JSON.stringify([x.question_id, !!x.feedback, x.score_total, x.target, x.question_is_retry, x.leaves, x.leave_limit, x.passed_left, x.can_pass, x.revisit, x.deadline, x.question_deadline, x.timer_mode]);
function refreshPracticeView(latest) {
  const before = practiceState, input = $('#practice-answer');
  const same = before.question_id === latest.question_id && !before.feedback && !latest.feedback && !!input && !input.disabled && !input.readOnly;
  if (same && drawnKey(before) === drawnKey(latest)) { Object.assign(before, latest); return; }
  const draft = same ? draftOf(input) : null;
  practiceState = latest;
  renderPractice();
  if (draft) keepDraft(draft);
}
const draftOf = input => ({ text: input.value, focused: document.activeElement === input, at: input.selectionStart, to: input.selectionEnd });
function keepDraft(draft) {
  const next = $('#practice-answer');
  if (!draft || !next || next.disabled || !draft.text && !draft.focused) return;
  next.value = draft.text;
  if (draft.focused) { next.focus({ preventScroll: true }); try { next.setSelectionRange(draft.at, draft.to); } catch {} }
}

export async function startPractice(options = {}) {
  // V13.112: only the ranges of the 기말고사 / 중간고사 tab on screen (a school with one kind: all of them).
  const shownPeriod = A.data?.books ? activePeriod(A, getRanges(A).codes) : null;
  const selectedHighRanges = (A.ranges[A.school] || []).filter(code => inPeriod(A, shownPeriod, code)).filter(code => {
    if (A.highRangeType === 'textbook') return /^L\d+$/i.test(String(code));
    if (A.highRangeType === 'mock') return !/^L\d+$/i.test(String(code));
    return true;
  });
  const payload = options.dailyQuest
    ? { school: A.school, mode: 'write_meaning', target: 20, daily_quest: true, run_mode: 'practice' }
    : Array.isArray(options.wordIds) && options.wordIds.length
      ? { school: A.school, mode: options.mode || A.mode || 'write_meaning', word_ids: options.wordIds, ...(options.wordKind ? { word_kind: options.wordKind } : {}), target: options.target === 'all' ? undefined : options.target, cover_all: options.target === undefined || options.target === 'all', run_mode: options.runMode || 'practice', exam_style: !!options.examStyle }
      : gradeBooks(A.data.profile.division)
        ? { school: A.school, mode: A.mode, word_ids: A.middleWordIds || [], cover_all: true, run_mode: options.runMode || A.practiceRunMode || 'practice' }
        : { school: A.school, range_codes: withKind(A, selectedHighRanges), mode: A.mode, target: A.target === 'all' ? undefined : A.target, cover_all: A.target === 'all', assignment_id: A.assignmentId, run_mode: options.runMode || A.practiceRunMode || 'practice', exam_style: !!options.examStyle };
  const old = A.data.active_practice;
  if (old) {
    const active = await api(`/practice/${old}`);
    if (!active.finished) {
      if (options.resumeExisting || samePracticeRequest(active, payload)) return enterPracticeSession(active);
      await resolveExistingPractice(active, payload);
      return;
    }
    A.data.active_practice = null;
    A.data.active_practice_summary = null;
  }
  if (payload.run_mode === 'test' && !options.confirmed) {
    const scopedCount = Array.isArray(payload.word_ids) && payload.word_ids.length
      ? payload.word_ids.length
      : (payload.range_codes || []).reduce((n, code) => n + getRanges(A).count(String(code)), 0); // V13.253 공용 단원은 첫 화면의 개수(유형 반영)
    const target = payload.cover_all ? scopedCount : Math.min(scopedCount, Number(payload.target || scopedCount));
    const ranges = Array.isArray(payload.word_ids) && payload.word_ids.length
      ? (gradeBooks(A.data.profile.division) ? String(A.middleRange || '') + (/^\d+일$/.test(String(A.middleRange || '')) ? '' : '과') : '직접 선택')
      : (payload.range_codes || []).map(code => recordRangeLabel({ division: A.data.profile.division, school: A.school }, code)).join(' · ');
    const close = modal(`<span class="pill green">실전 모드</span><h2>${esc(ranges || '선택 범위')}</h2><div class="detail-grid"><div><b>${esc(PRACTICE_TYPES[payload.mode] || '쓰기')}</b><small>시험 방식</small></div><div><b>${target}문제</b><small>문항 수</small></div><div><b>마지막 공개</b><small>채점 시점</small></div></div><div class="test-start-rules"><p>정답은 시험이 끝난 뒤 공개돼요.</p><p>이전 문항으로 돌아갈 수 없어요.</p><p>⏳ 시험 전체 <b>${minSec(testDurationSec(payload.mode, target))}</b>이에요. 문제마다 재지 않으니 천천히 풀어요.</p><p>⏭ 헷갈리는 단어는 <b>PASS</b>로 넘기면 마지막에 다시 나와요(한 단어에 한 번).</p><p class="test-leave-rule-v1376">📵 시험 중에 다른 앱·탭으로 나가면 기록돼요. <b>${TEST_LEAVE_LIMIT}번째로 나가면 자동 제출</b>돼요.</p></div><button class="btn primary full" id="confirm-practice-test">실전 시작하기</button><button class="btn full" id="cancel-practice-test">설정으로 돌아가기</button>`, '실전 시작 확인');
    $('#cancel-practice-test').onclick = () => { close(); redraw(); };
    $('#confirm-practice-test').onclick = async event => {
      buttonBusy(event.currentTarget);
      try { close(); await startPractice({ ...options, confirmed: true }); }
      catch (error) { toast(error.message); redraw(); }
    };
    return;
  }
  const data = await api('/practice/start', payload);
  if (data.resumed_existing && !samePracticeRequest(data, payload)) {
    await resolveExistingPractice(data, payload);
    return;
  }
  enterPracticeSession(data);
}
function questionLeftMs(x = practiceState) {
  if (!x) return 0;
  const deadline = x.timer_mode === 'question' ? Number(x.question_deadline || 0) : Number(x.deadline || 0);
  if (!deadline) return 0;
  return Math.max(0, deadline - Date.now() - practiceOffset);
}
function renderPractice() {
  const x = practiceState; if (x.finished) return finishPracticeView();
  clearInterval(timer); timer = null; practiceQuestionTimingOut = false;
  const q = x.question, feedback = x.feedback, input = !q.options.length;
  const answer = feedback ? ['mean2eng', 'spell', 'scramble', 'initial', 'vowelblank'].includes(q.type) ? feedback.word : feedback.meaning : '';
  const meaningInput = q.type === 'write_meaning';
  const testMode = x.run_mode === 'test';
  const modeLabel = testMode ? '실전시험' : '연습시험';
  const progressNo = Math.min(Number(x.score_total || 0) + (!feedback && !x.question_is_retry ? 1 : 0), Number(x.target || 0));
  // V13.76: 실전시험 counts down every word again (V13.26 took the timer out of practice).
  const questionTimer = x.timer_mode === 'question' && !feedback && Number(x.question_deadline || 0) > 0;
  // V13.80 실전시험: one calm clock for the whole test (minutes only) and PASS.
  const sessionClock = testMode && x.timer_mode === 'session' && Number(x.deadline || 0) > 0;
  mount(`<div class="session-app exam-run exam-run-${testMode ? 'test' : 'practice'}">
    <header class="session-header exam-run-header">
      <div class="row between"><button class="icon-button" id="practice-exit" aria-label="시험 화면 나가기">${icon('close')}</button><h1>${modeLabel}</h1><button class="icon-button" id="practice-sound" aria-label="효과음 ${A.sound ? '끄기' : '켜기'}">${icon(A.sound ? 'sound' : 'mute')}</button></div>
      <div class="question-count"><span>${x.question_is_retry ? '오답 다시 풀기' : `${progressNo} / ${x.target}`}</span>${testMode && Number(x.leaves || 0) ? `<span class="test-leaves-v1376" title="화면 이탈">📵 ${Number(x.leaves)}/${Number(x.leave_limit || TEST_LEAVE_LIMIT)}</span>` : ''}${testMode && Number(x.passed_left || 0) ? `<span class="pass-left-v1380">⏭ 넘긴 문제 ${Number(x.passed_left)}</span>` : ''}${sessionClock ? testClockHtml(x) : ''}${questionTimer ? `<span class="practice-timer-v1376" id="practice-timer" role="timer" aria-label="남은 시간"><i aria-hidden="true">⏱</i><b id="practice-timer-value">${(questionLeftMs(x) / 1000).toFixed(1)}</b><small>초</small></span>` : ''}</div>
      <div class="progress"><i style="width:${Math.min(100, Number(x.score_total || 0) / x.target * 100)}%"></i></div>
    </header>
    <main class="question-area exam-question-area">
      <div class="exam-question-meta"><span class="question-type">${PRACTICE_TYPES[q.type]}</span>${testMode && x.revisit ? '<span class="revisit-pill-v1380">다시 보는 문제</span>' : ''}</div>
      ${q.type === 'listen' ? `<button class="listen-button" id="listen-word" aria-label="발음 듣기">${icon('sound')}</button><p class="input-caption" style="text-align:center">발음을 듣고 뜻을 골라주세요.</p>` : speakablePrompt(q.prompt, ['eng2mean', 'write_meaning', 'eng2mean_mc'].includes(q.type), !['eng2mean', 'write_meaning'].includes(q.type) ? 'korean' : '')}
      ${q.hint ? `<p class="question-hint">${esc(q.hint)}</p>` : ''}
      ${input ? `<input id="practice-answer" class="answer-input ${feedback ? (feedback.ok ? 'answer-correct-v1340' : 'answer-wrong-v1340') : ''}" aria-label="${meaningInput ? '한국어 뜻 답안' : '영어 답안'}" placeholder="${meaningInput ? '뜻을 직접 입력하세요' : '영어 단어를 입력하세요'}" autocomplete="off" autocapitalize="off" spellcheck="false" ${feedback ? 'disabled' : ''}>` : `<div class="options">${q.options.map((o, i) => `<button class="option ${feedback && o === answer ? 'correct' : ''}" data-practice-choice="${i}" ${feedback ? 'disabled' : ''}><span class="letter">${i + 1}</span><span>${esc(o)}</span></button>`).join('')}</div>`}
      <div id="practice-feedback">${pendingPracticeSave ? '<div class="practice-saving-v1345" role="status">이전 답안을 저장하고 있어요.</div>' : feedback ? feedbackHtml(feedback) : ''}</div>
      <div class="practice-action-slot-v1340">${feedback ? `<button class="btn primary full" id="practice-next">${x.total >= x.target && !x.retry_count ? '결과 보기' : '다음 문제'} ${icon('arrow')}</button>` : input ? `<button class="btn primary full" id="practice-confirm" ${pendingPracticeSave ? 'disabled' : ''}>${pendingPracticeSave ? '이전 답안 저장 중…' : testMode ? (Number(x.score_total || 0) + 1 >= Number(x.target || 0) ? '제출하고 결과 보기' : '답안 제출 · 다음') : '정답 확인'}</button>` : ''}${testMode && !feedback && x.can_pass && !pendingPracticeSave ? '<button type="button" class="btn pass-btn-v1380" id="practice-pass">PASS · 마지막에 다시 보기</button>' : ''}</div>
      <div id="practice-error" role="alert"></div>
    </main>
  </div>`);
  if (pendingPracticeSave) $$('[data-practice-choice]').forEach(button => { button.disabled = true; });
  $('#practice-exit').onclick = () => {
    const progress = Math.min(Number(x.score_total || 0), Number(x.target || 0));
    const leavesNow = Number(x.leaves || 0), leaveLimit = Number(x.leave_limit || TEST_LEAVE_LIMIT);
    const leaveLine = testMode ? (leavesNow + 1 >= leaveLimit ? `<p class="test-leave-rule-v1376"><b>지금 나가면 ${leaveLimit}번째 이탈이라 바로 자동 제출돼요.</b></p>` : `<p class="test-leave-rule-v1376">📵 실전시험에서 나가면 화면 이탈 ${leavesNow + 1}/${leaveLimit}번으로 기록돼요.</p>`) : '';
    const close = modal(`<h2>시험을 나갈까요?</h2><p>현재 <b>${progress} / ${x.target}</b>까지 진행했어요. 나가도 진행 위치가 저장되어 나중에 이어서 풀 수 있어요.</p>${leaveLine}<button class="btn primary full" id="practice-keep-going">계속 풀기</button><button class="btn full" id="practice-save-leave">저장하고 나가기</button>${testMode ? '' : '<button class="text-button full" id="practice-finish-exit">시험 종료하기</button>'}`, testMode ? '실전시험' : '연습시험');
    $('#practice-keep-going').onclick = close;
    $('#practice-save-leave').onclick = async event => {
      buttonBusy(event.currentTarget);
      // V13.265 인터넷이 끊겨 있어도 3초 넘게 붙잡지 않는다(남은 답은 뒤에서 이어 저장된다).
      const soon = work => Promise.race([work, new Promise(resolve => setTimeout(resolve, 3000, null))]);
      await soon(drainPracticeAnswers());
      // V13.76: leaving a 실전시험 from its own button counts like switching apps.
      const out = testMode ? await soon(reportTestLeave(x.id, { phase: 'out' })) : null;
      if (out?.finished && out.id && practiceState?.id === x.id) { close(); practiceState = out; finishPracticeView(); return; }
      close(); leaveSession(); redraw(); behind();
    };
    if ($('#practice-finish-exit')) $('#practice-finish-exit').onclick = async event => {
      if (!confirm('지금 끝내면 코인은 받지 못해요(경험치는 남아요). 코인은 끝까지 풀어야 받아요.\n그래도 종료할까요? 종료하면 이어서 풀 수 없어요.')) return;
      const pressed = event.currentTarget; buttonBusy(pressed);
      try {
        await drainPracticeAnswers();
        practiceState = await api(`/practice/${x.id}/finish`, {});
        close();
        finishPracticeView();
      } catch (e) { buttonBusy(pressed, false); toast(e.message); }
    };
  };
  $('#practice-sound').onclick = () => { A.sound = !A.sound; try { localStorage.setItem('sumus:sound', String(A.sound)); } catch {} const input = $('#practice-answer'), draft = input && !input.disabled ? draftOf(input) : null; renderPractice(); keepDraft(draft); };
  $('#speak-prompt')?.addEventListener('click', () => speakEnglish(q.prompt));
  $('#listen-word')?.addEventListener('click', () => {
    if (!('speechSynthesis' in window)) return toast('이 기기에서는 듣기를 지원하지 않아요.');
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(q.audio); u.lang = 'en-US'; u.rate = .85; u.onerror = () => toast('소리를 재생하지 못했어요. 다시 눌러주세요.'); speechSynthesis.speak(u);
  });
  $$('[data-practice-choice]').forEach(button => button.onclick = () => answerPractice(q.options[Number(button.dataset.practiceChoice)], button));
  $('#practice-confirm')?.addEventListener('click', () => { const value = $('#practice-answer').value; if (!value.trim()) return toast('답을 입력해주세요.'); answerPractice(value); });
  $('#practice-answer')?.addEventListener('focus', event => {
    $('.exam-run')?.classList.add('keyboard-focus');
    const input = event.currentTarget;
    setTimeout(() => { if (input.isConnected) input.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 180);
  });
  $('#practice-answer')?.addEventListener('blur', () => $('.exam-run')?.classList.remove('keyboard-focus'));
  $('#practice-answer')?.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) $('#practice-confirm')?.click(); });
  $('#practice-next')?.addEventListener('click', e => advancePracticeScreen(e.currentTarget, x));
  $('#practice-pass')?.addEventListener('click', event => passPractice(x, event.currentTarget));
  if (questionTimer && !pendingPracticeSave) timer = setInterval(practiceTick, 100);
  else if (sessionClock) timer = setInterval(practiceTick, 1000);
  $('#practice-dispute')?.addEventListener('click', async event => {
    const button = event.currentTarget; button.disabled = true;
    try {
      await api('/meaning-disputes', { source_type: 'practice', source_id: x.id, question_id: feedback.question_id }, 'POST');
      button.textContent = '✓ 이의제기 접수 완료'; toast('뜻 이의제기를 보냈어요.');
    } catch (err) { button.disabled = false; toast(err.message); }
  });
}
function renderPracticeFinishPending(error = '') {
  if (!practiceState) return;
  const expired = practiceState.timer_mode !== 'question' && Number(practiceState.deadline || 0) > 0;
  mount(`<div class="session-app"><main class="result-page"><span class="pill">시간 종료</span><h1>제출 상태를 확인하고 있어요.</h1><p>${expired ? '제한시간은 이미 종료됐어요. 답안을 더 수정할 수 없습니다.' : '학습 종료 상태를 확인하고 있어요.'}</p>${error ? `<div class="error-box">${esc(error)}</div><button class="btn primary full" id="practice-finish-retry">제출 상태 다시 확인</button>` : '<div class="result-note">잠시만 기다려주세요.</div>'}</main></div>`);
  $('#practice-finish-retry')?.addEventListener('click', () => finishPracticeByTimer());
}
async function finishPracticeByTimer() {
  if (practiceAutoFinishing || !practiceState || practiceState.finished) return;
  practiceAutoFinishing = true;
  clearInterval(timer); timer = null;
  renderPracticeFinishPending();
  try {
    practiceState = await api(`/practice/${practiceState.id}/finish`, {});
    practiceOffset = Number(practiceState.server_time || Date.now()) - Date.now();
    finishPracticeView();
  } catch (error) {
    practiceAutoFinishing = false;
    renderPracticeFinishPending(error.message || '제출 상태를 확인하지 못했어요. 네트워크를 확인한 뒤 다시 시도해주세요.');
  }
}
async function timeoutPracticeQuestion() {
  if (practiceQuestionTimingOut || answering || !practiceState || practiceState.finished || practiceState.feedback) return;
  practiceQuestionTimingOut = true;
  clearInterval(timer); timer = null;
  const x = practiceState;
  try {
    const result = await api(`/practice/${x.id}/answer`, { question_id: x.question_id, answer: '', timed_out: true, prefetch_next: false });
    practiceOffset = Number(result.server_time || Date.now()) - Date.now();
    if (result.finished) { practiceState = result; finishPracticeView(); return; }
    practiceState = result;
    renderPractice();
    if (result.run_mode !== 'test' && result.feedback) {
      answerImpact(result.feedback);
      navigator.vibrate?.([18, 28, 18]);
      if (A.sound) sound(false, false);
      const answeredState = practiceState;
      practiceAdvanceTimer = setTimeout(() => {
        const nextButton = $('#practice-next');
        if (nextButton && practiceState === answeredState) advancePracticeScreen(nextButton, answeredState);
      }, 1200);
    }
  } catch (error) {
    // Wait before the next try (the countdown would otherwise resend at once, again and again).
    setTimeout(() => { practiceQuestionTimingOut = false; }, 4000);
    toast(error.message || '시간 종료 처리를 다시 확인해주세요.');
    try { practiceState = await api(`/practice/${x.id}`); practiceOffset = Number(practiceState.server_time || Date.now()) - Date.now(); renderPractice(); } catch {}
  }
}
let lastMinuteSaid = null;
const minSec = sec => sec % 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec / 60}분`;
const testClockText = left => left > 60 ? `약 ${Math.ceil(left / 60)}분 남음` : '1분 안쪽';
const testClockPercent = (x, left) => Math.max(0, Math.min(100, left / Math.max(1, Number(x.duration_sec || 0)) * 100));
function testClockHtml(x) {
  const left = Math.max(0, Math.ceil((Number(x.deadline) - Date.now() - practiceOffset) / 1000));
  return `<span class="test-clock-v1380${left <= 60 ? ' last' : ''}" id="test-clock" role="timer" aria-label="시험 남은 시간" style="--p:${testClockPercent(x, left)}%"><i aria-hidden="true">⏳</i><b>${testClockText(left)}</b></span>`;
}
// V13.80 PASS: the word goes to the end of the test and comes back once.
async function passPractice(x, button) {
  if (answering || pendingAnswers > 0 || practiceState !== x) return;
  answering = true; buttonBusy(button);
  try {
    const r = await api(`/practice/${x.id}/pass`, { question_id: x.question_id });
    if (A.screen !== 'practice' || practiceState?.id !== x.id) return;
    practiceOffset = Number(r.server_time || Date.now()) - Date.now();
    practiceState = r;
    if (r.finished) finishPracticeView();
    else { renderPractice(); toast('넘겼어요. 마지막에 다시 나와요.'); }
  } catch (error) {
    buttonBusy(button, false); toast(error.message);
    if (error.status === 409) syncPracticeState();
  } finally { answering = false; }
}
function practiceTick() {
  const x = practiceState;
  if (!x || x.finished || x.feedback) return;
  if (x.timer_mode === 'question') {
    const leftMs = questionLeftMs(x);
    const value = $('#practice-timer-value');
    if (value) value.textContent = (leftMs / 1000).toFixed(1);
    const box = $('#practice-timer');
    box?.classList.toggle('warning', leftMs > 2000 && leftMs <= 4000);
    box?.classList.toggle('danger', leftMs <= 2000);
    if (leftMs <= 0 && !answering) timeoutPracticeQuestion();
    return;
  }
  if (!x.deadline) return;
  const left = Math.max(0, Math.ceil((x.deadline - Date.now() - practiceOffset) / 1000));
  if (x.run_mode === 'test') {
    const clock = $('#test-clock');
    if (clock) { clock.style.setProperty('--p', `${testClockPercent(x, left)}%`); clock.querySelector('b').textContent = testClockText(left); clock.classList.toggle('last', left <= 60); }
    // Said once, gently, when one minute is left.
    if (left <= 60 && left > 0 && lastMinuteSaid !== x.id) { lastMinuteSaid = x.id; toast('1분 남았어요. 천천히 마무리해요.'); }
    if (left <= 0 && !answering) finishPracticeByTimer();
    return;
  }
  const value = $('#practice-timer-value');
  if (value) value.textContent = time(left);
  $('#practice-timer')?.classList.toggle('danger', left <= 60);
  if (left <= 0 && !answering) finishPracticeByTimer();
}
function feedbackHtml(f) {
  const title = f.timed_out ? 'TIME OUT' : f.ok ? '정답' : '오답';
  const answerLine = f.timed_out
    ? '시간이 끝났어요. 다음 문제로 이동합니다.'
    : f.ok
      ? `${esc(f.word)} · ${esc(f.meaning)}`
      : `정답 ${esc(f.word)} · ${esc(f.meaning)}<br>내 답 ${esc(f.answer || '미응답')}`;
  return `<div class="feedback ${f.ok ? '' : 'wrong'} ${f.timed_out ? 'timed-out' : ''}" role="status"><b>${title}</b><p>${answerLine}</p></div>${f.can_dispute ? '<button class="meaning-dispute-button" id="practice-dispute">이의제기</button>' : ''}`;
}
function answerImpact(feedback) {
  const host = $('.session-app');
  if (!host || !feedback) return;
  if (!feedback.ok) {
    const area = $('.question-area');
    area?.classList.remove('answer-impact-wrong');
    requestAnimationFrame(() => area?.classList.add('answer-impact-wrong'));
    setTimeout(() => area?.classList.remove('answer-impact-wrong'), 300);
    return;
  }
  const impact = document.createElement('div');
  impact.className = 'answer-impact answer-impact-compact';
  impact.innerHTML = `<div class="answer-impact-check">✓</div>`;
  host.append(impact);
  requestAnimationFrame(() => impact.classList.add('show'));
  setTimeout(() => impact.remove(), feedback.milestone ? 560 : 440);
}
// V13.91 a reward stamp over the score (asset list 08-9), shown once the pictures are in ART_READY.
const resultStamp = score => artOr(score >= 100 ? 'result-perfect' : score >= 80 ? 'result-great' : score >= 60 ? 'result-good' : 'result-retry', '', 'result-stamp');
// V13.279 만점 연출(시험지 · 100 · 메달 · 내 펫). 끝나거나 누르면 점수 자리로 돌아온다. 그 사이 화면이 바뀌었으면 하지 않는다.
function celebratePerfect(info) {
  const target = $('.result-number'); if (!target) return;
  import('./reward-show.js').then(m => { if (target.isConnected) return m.perfectShow({ student: A.data?.profile?.display_name || '', pet: A.data?.stats?.pet, target, ...info }); }).catch(() => {});
}
function animateTestResult(score) {
  const node = $('#practice-result-score');
  if (node) {
    const start = performance.now(), duration = 620;
    const tick = now => {
      const p = Math.min(1, (now - start) / duration);
      node.textContent = String(Math.round(score * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    node.textContent = '0';
    requestAnimationFrame(tick);
  }
}
let answering = false;

// Instant practice (not test mode): the server sends `local_check` (the word
// and accepted meanings it grades with) and the already-chosen next question
// (`next_preview`). The device grades, shows feedback and moves on at once;
// answers go to the server strictly in order in the background, and the
// server's grading wins if it ever differs.
let previewHide = null;
let answerChain = Promise.resolve(), pendingAnswers = 0, brokenSession = null, lastServerAnswer = null;
const serverNext = new Map();
const canAnswerInstantly = x => x && x.run_mode !== 'test' && x.timer_mode !== 'question' && !!x.local_check && !x.feedback;
function showSaveIssue(message) {
  const node = $('#practice-error');
  if (node) node.innerHTML = message ? `<div class="practice-saving-v1345" role="status">${esc(message)}</div>` : '';
}
function answerPracticeInstant(answer, button) {
  const x = practiceState;
  clearTimeout(practiceAdvanceTimer); practiceAdvanceTimer = null;
  const local = x.local_check;
  const ok = grade(x.question.type, answer, local);
  const combo = ok ? Number(x.combo || 0) + 1 : 0;
  const feedback = { ok, local: true, word: displayEnglish(local.word), meaning: local.meaning, answer, type: x.question.type, question_id: x.question_id, retry: !ok, can_dispute: false, combo, milestone: ok && [5, 10].includes(combo) };
  const scored = !x.question_is_retry && Number(x.score_total || 0) < Number(x.target || 0);
  const retryAdded = !ok && !x.exam_style ? 1 : 0;
  practiceState = { ...x, instant: true, feedback, local_check: null, total: Number(x.total || 0) + 1, score_total: Number(x.score_total || 0) + (scored ? 1 : 0), combo, retry_count: Number(x.retry_count || 0) + retryAdded };
  renderPractice();
  answerImpact(feedback);
  if (!ok && button) $(`[data-practice-choice="${button.dataset.practiceChoice}"]`)?.classList.add('wrong');
  navigator.vibrate?.(ok ? [24, 34, 42] : [12, 25, 12]);
  if (A.sound) sound(ok, feedback.milestone);
  queuePracticeAnswer(x.id, x.question_id, answer, ok);
  if (ok) {
    const answeredState = practiceState;
    practiceAdvanceTimer = setTimeout(() => {
      const nextButton = $('#practice-next');
      if (nextButton && practiceState === answeredState) advancePracticeScreen(nextButton, answeredState);
    }, feedback.milestone ? 420 : 300);
  }
}
function queuePracticeAnswer(sessionId, questionId, answer, localOk) {
  pendingAnswers += 1;
  answerChain = answerChain.then(async () => {
    if (brokenSession === sessionId) return;
    let result;
    for (let attempt = 0; ; attempt++) {
      try {
        result = await api(`/practice/${sessionId}/answer`, { question_id: questionId, answer, prefetch_next: true });
        break;
      } catch (error) {
        // The server answers a repeated question_id from its response cache, so retrying is safe.
        if (!error?.transient || attempt >= 8) throw error;
        if (practiceState?.id === sessionId) showSaveIssue('인터넷 연결을 확인하고 있어요. 답안은 순서대로 저장돼요.');
        await new Promise(resolve => setTimeout(resolve, Math.min(8000, 800 * 2 ** attempt)));
      }
    }
    if (practiceState?.id === sessionId) showSaveIssue('');
    applyServerAnswer(sessionId, questionId, localOk, result);
  }).catch(error => practiceChainFailed(sessionId, error))
    .finally(() => { pendingAnswers -= 1; });
}
function applyServerAnswer(sessionId, questionId, localOk, result) {
  const next = result.prefetched_next || null;
  delete result.prefetched_next;
  lastServerAnswer = { sessionId, questionId, next };
  if (next) serverNext.set(next.question_id, next);
  if (A.screen !== 'practice' || practiceState?.id !== sessionId) return;
  practiceOffset = Number(result.server_time || Date.now()) - Date.now();
  const current = practiceState;
  const serverFeedback = result.feedback;
  if (current.question_id === questionId && current.feedback) {
    // Still on this answer's feedback: show the server's grading (dispute
    // button, corrected result). Same object, so pending auto-advance stays valid.
    if (serverFeedback && (serverFeedback.ok !== current.feedback.ok || serverFeedback.can_dispute)) {
      current.feedback = serverFeedback;
      renderPractice();
    }
  } else if (serverFeedback && serverFeedback.ok !== localOk) {
    toast(serverFeedback.ok ? '서버 채점에서 정답으로 인정됐어요.' : '서버 채점에서 오답으로 처리됐어요.');
  }
  if (next?.finished && !current.feedback && current.question_id !== questionId) {
    // The server ended the session although a prepared question was shown.
    practiceState = next;
    finishPracticeView();
    return;
  }
  if (next && current.question_id === next.question_id) {
    if (!current.feedback) {
      // Same question already on screen: take the server's copy without
      // re-rendering, so typing and the keyboard are not interrupted.
      practiceState = next;
    } else {
      current.next_preview = next.next_preview || null;
    }
  }
}
function practiceChainFailed(sessionId, error) {
  brokenSession = sessionId;
  if (A.screen !== 'practice' || practiceState?.id !== sessionId) { toast(error?.message || '답안을 저장하지 못했어요.'); return; }
  toast(error?.status === 409 ? '다른 화면에서 진행된 최신 문제를 불러왔어요.' : (error?.message || '답안을 저장하지 못했어요.') + ' 최신 상태를 다시 불러와요.');
  api(`/practice/${sessionId}`).then(latest => {
    if (practiceState?.id !== sessionId) return;
    brokenSession = null;
    serverNext.clear();
    practiceState = latest;
    showSaveIssue('');
    if (latest.finished) finishPracticeView(); else renderPractice();
  }).catch(() => showSaveIssue('답안 저장에 실패했어요. 화면을 나갔다가 다시 이어서 풀어주세요.'));
}
async function drainPracticeAnswers() {
  if (pendingAnswers > 0) toast('답안을 저장하고 있어요.');
  await answerChain;
}
// Mirrors the server's finish rule (advancePractice) after this answer.
function practiceMayFinish(s) {
  const covered = !s.cover_all || Number(s.covered || 0) >= (s.word_ids || []).length;
  const scoredDone = Number(s.score_total || 0) >= Number(s.target || 0);
  return covered && scoredDone && (s.exam_style || Number(s.retry_count || 0) === 0 || Number(s.total || 0) >= Number(s.target || 0) + 12);
}
async function advanceInstant(button, answeredState) {
  const known = lastServerAnswer?.sessionId === answeredState.id && lastServerAnswer.questionId === answeredState.question_id ? lastServerAnswer.next : null;
  if (known?.finished) { practiceState = known; renderPractice(); return; }
  const preview = practiceMayFinish(answeredState) ? null : answeredState.next_preview;
  const next = preview && (serverNext.get(preview.question_id) || {
    ...answeredState,
    question: preview.question, question_id: preview.question_id, question_is_retry: !!preview.is_retry,
    local_check: preview.local_check || null, next_preview: null, feedback: null,
    retry_count: Math.max(0, Number(answeredState.retry_count || 0) - (preview.is_retry ? 1 : 0))
  });
  if (next) { practiceState = next; renderPractice(); return; }
  // No prepared question (last question, or the server has not answered yet):
  // wait for the saves, then continue from the server's state.
  buttonBusy(button);
  button.textContent = '저장하고 있어요';
  await answerChain;
  if (practiceState !== answeredState) return;
  if (lastServerAnswer?.sessionId === answeredState.id && lastServerAnswer.questionId === answeredState.question_id && lastServerAnswer.next) {
    practiceState = lastServerAnswer.next;
    renderPractice();
    return;
  }
  try { practiceState = await api(`/practice/${answeredState.id}`); renderPractice(); }
  catch (err) { toast(err.message); button.textContent = '다음 문제 다시 시도'; buttonBusy($('#practice-next'), false); }
}
async function advancePracticeScreen(button, answeredState) {
  if (practiceState !== answeredState) return;
  clearTimeout(practiceAdvanceTimer); practiceAdvanceTimer = null;
  if (answeredState.instant) return advanceInstant(button, answeredState);
  if (prefetchedPractice) {
    practiceState = prefetchedPractice; prefetchedPractice = null; renderPractice(); return;
  }
  buttonBusy(button);
  button.textContent = '다음 문제를 준비하고 있어요';
  try { practiceState = await api(`/practice/${answeredState.id}/next`, {}); renderPractice(); }
  catch (err) { toast(err.message); button.textContent = '다음 문제 다시 시도'; buttonBusy($('#practice-next'), false); }
}
async function answerPractice(answer, button) {
  if (answering || practiceState.feedback) return;
  if (canAnswerInstantly(practiceState)) return answerPracticeInstant(answer, button);
  answering = true; const x = practiceState;
  if (button) { button.classList.add('submitting'); button.setAttribute('aria-pressed', 'true'); }
  $$('[data-practice-choice],#practice-confirm').forEach(b => b.disabled = true);
  const confirmButton = $('#practice-confirm');
  const confirmLabel = confirmButton?.textContent;
  if (confirmButton) confirmButton.textContent = '답안 저장 중…';
  const feedbackArea = $('#practice-feedback');
  if (feedbackArea) feedbackArea.innerHTML = '<div class="practice-saving-v1345" role="status">답안을 안전하게 저장하고 있어요.</div>';
  const preview = x.run_mode === 'test' && x.next_preview;
  if (preview) {
    pendingPracticeSave = true;
    practiceState = { ...x, question: preview.question, question_id: preview.question_id, next_preview: null, total: x.total + 1, score_total: Number(x.score_total || 0) + 1, feedback: null, question_deadline: null, can_pass: false, revisit: false };
    renderPractice();
    // A slow save must not leave the next word on screen without its countdown.
    clearTimeout(previewHide);
    previewHide = setTimeout(() => { if (pendingPracticeSave && practiceState?.question_id === preview.question_id) $('.exam-question-area')?.classList.add('preview-wait-v1379'); }, 1500);
  }
  try {
    let result;
    const payload = { question_id: x.question_id, answer, prefetch_next: x.run_mode !== 'test' };
    try { result = await api(`/practice/${x.id}/answer`, payload); }
    catch (firstError) {
      if (!firstError?.transient) throw firstError;
      await new Promise(resolve => setTimeout(resolve, 260));
      result = await api(`/practice/${x.id}/answer`, payload);
    }
    if (A.screen !== 'practice' || practiceState?.id !== x.id) return;
    practiceOffset = Number(result.server_time || Date.now()) - Date.now();
    clearTimeout(previewHide);
    const typedAhead = null; // 실전시험: the next word's answer starts with its own countdown.
    pendingPracticeSave = false;
    if (result.finished) { prefetchedPractice = null; practiceState = result; finishPracticeView(); return; }
    if (result.run_mode === 'test') {
      prefetchedPractice = null;
      practiceState = result;
      renderPractice();
      if (typedAhead !== null && $('#practice-answer')) $('#practice-answer').value = typedAhead;
      return;
    }
    prefetchedPractice = result.prefetched_next || null; delete result.prefetched_next; practiceState = result; renderPractice();
    answerImpact(result.feedback);
    if (!result.feedback.ok && button) { const index = button.dataset.practiceChoice; $(`[data-practice-choice="${index}"]`)?.classList.add('wrong'); }
    if (result.feedback.ok) navigator.vibrate?.([24, 34, 42]); else navigator.vibrate?.([12, 25, 12]);
    if (A.sound) sound(result.feedback.ok, result.feedback.milestone);
    if (result.feedback.ok) {
      const answeredState = practiceState;
      practiceAdvanceTimer = setTimeout(() => {
        const nextButton = $('#practice-next');
        if (nextButton && practiceState === answeredState) advancePracticeScreen(nextButton, answeredState);
      }, result.feedback.milestone ? 420 : 300);
    }
  } catch (e) {
    if (A.screen !== 'practice' || practiceState?.id !== x.id) return;
    if (preview) {
      pendingPracticeSave = false;
      practiceState = x;
      renderPractice();
      if (!x.question.options.length) keepDraft({ text: answer, focused: false }); // V13.265 저장에 실패한 답을 다시 보낼 수 있게 남긴다
    }
    if (e?.status === 409 && e.message?.includes('현재 문제')) {
      try {
        const latest = await api(`/practice/${x.id}`);
        if (practiceState === x) {
          practiceOffset = Number(latest.server_time || Date.now()) - Date.now();
          prefetchedPractice = null; practiceState = latest;
          if (latest.finished) finishPracticeView(); else renderPractice();
          toast('다른 화면에서 진행된 최신 문제를 불러왔어요.');
          return;
        }
      } catch {}
    }
    if (preview) $('#practice-feedback').innerHTML = '';
    else if (feedbackArea?.isConnected) feedbackArea.innerHTML = '';
    if (confirmButton?.isConnected) confirmButton.textContent = confirmLabel;
    if (button?.isConnected) { button.classList.remove('submitting'); button.setAttribute('aria-pressed', 'false'); }
    $('#practice-error').innerHTML = `<div class="error-box">${esc(e.message)} 답안은 다시 눌러 전송할 수 있어요.</div>`;
    $$('[data-practice-choice],#practice-confirm').forEach(b => b.disabled = false);
    if (!practiceState?.feedback && !timer) timer = setInterval(practiceTick, practiceState?.timer_mode === 'question' ? 100 : 500);
  }
  finally { answering = false; }
}
function sound(ok, milestone) {
  // V13.116: the sound file first; this screen has its own sound switch (A.sound), so the yacha switch does not apply.
  if (playSound(ok ? (milestone ? 'combo' : 'correct') : 'wrong', { always: true, vary: ok ? .015 : 0 })) return;
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume().catch(() => {}); const t = audio.currentTime; const notes = ok ? milestone ? [523, 659, 784] : [660, 880] : [220]; notes.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t + i * .065); g.gain.exponentialRampToValueAtTime(.035, t + i * .065 + .01); g.gain.exponentialRampToValueAtTime(.0001, t + i * .065 + .15); o.connect(g); g.connect(audio.destination); o.start(t + i * .065); o.stop(t + i * .065 + .16); }); } catch {}
}
function finishPracticeView() {
  clearInterval(timer); timer = null; disarmTestGuard(); practiceAutoFinishing = false;
  const x = practiceState; A.screen = 'result';
  const score = Number(x.score || 0);
  const endedAt = Number(x.ended_at || x.finished_at || Date.now());
  const elapsed = Math.max(0, Math.round((endedAt - Number(x.started_at || endedAt)) / 1000));
  const durable = Array.isArray(x.answer_records) ? x.answer_records : [];
  const wrong = durable.length ? durable.filter(item => item.correct === false && !item.regraded && !item.timed_out) : (x.wrong_details || []).filter(item => !item.regraded && !item.timed_out);
  const timedOut = durable.filter(item => item.timed_out && !item.regraded);
  const wrongCount = Number.isFinite(Number(x.wrong_count)) ? Number(x.wrong_count) : wrong.length;
  const unanswered = Number.isFinite(Number(x.unanswered_count)) ? Number(x.unanswered_count) : timedOut.length + Math.max(0, Number(x.target || 0) - durable.length);
  const perfect = x.perfect === true || (score === 100 && wrongCount === 0 && unanswered === 0);
  const targetCount = Number(x.target || x.score_total || 0);
  const answeredCount = Math.min(targetCount, durable.length || Number(x.score_total || 0));
  const interrupted = unanswered > 0 && answeredCount < targetCount;
  const modeLabel = x.run_mode === 'test' ? '실전시험' : '연습시험';
  // V13.80: a 실전시험 whose time ran out (not left 3 times) is not a quit.
  const timeUp = x.run_mode === 'test' && x.auto_submitted && !x.left_out;
  const resultHeadline = timeUp && interrupted ? '시간이 끝났어요' : interrupted ? '시험을 중도 종료했어요' : modeLabel + ' 결과';
  const rangeText = (x.range_codes || []).map(code => esc(recordRangeLabel({ division: A.data.profile.division, school: x.school }, code))).join(' · ') || '선택 범위';
  const answeredWordIds = new Set(durable.map(item => item.word_id).filter(Boolean));
  const wrongWordIds = durable.filter(item => item.correct === false && !item.regraded).map(item => item.word_id).filter(Boolean);
  const timedOutStored = durable.filter(item => item.timed_out && !item.regraded).length;
  const unrecordedMissing = Math.max(0, unanswered - timedOutStored);
  const missingWordIds = (x.word_ids || []).filter(id => !answeredWordIds.has(id)).slice(0, unrecordedMissing);
  const missedWordIds = [...new Set([...wrongWordIds, ...missingWordIds])];
  const reviewCount = missedWordIds.length;
  const statusText = perfect ? '모든 문항을 맞혔어요.' : reviewCount ? `다시 볼 단어가 ${reviewCount}개 있어요.` : '시험 기록을 저장했어요.';
  const answerRows = durable.length ? durable : wrong;
  const detailHtml = `${answerRows.length ? answerRows.map(item => {
    const isTimeout = !!item.timed_out && !item.regraded;
    const isWrong = item.correct === false && !item.regraded && !isTimeout;
    const stateClass = isTimeout ? 'red' : isWrong ? 'red' : 'green';
    const stateLabel = isTimeout ? 'TIME OUT' : isWrong ? '오답' : '정답';
    return `<div class="wrong-word ${isWrong || isTimeout ? '' : 'answer-correct'}"><div class="row between"><span class="pill ${stateClass}">${stateLabel}</span><small>최초 제출 답안</small></div><p><b>${esc(item.word)}</b></p><p>${esc(item.meaning)}</p><small>${isTimeout ? '시간 초과 · 미응답' : '내 답: ' + esc(item.answer || '미응답')}</small>${isWrong && item.type === 'write_meaning' && item.answer ? `<button class="meaning-dispute-button" data-finish-practice-dispute="${esc(item.question_id)}">이의제기</button>` : ''}</div>`;
  }).join('') : ''}${unrecordedMissing ? `<div class="result-note">${timeUp ? '시간이 끝나 답하지 못한' : '중간 종료로 답하지 않은'} 문항 ${unrecordedMissing}개가 있어요.</div>` : ''}`;
  const primaryCta = perfect
    ? '<button class="btn primary full" id="practice-next-exam">다른 시험 선택</button>'
    : missedWordIds.length
      ? `<button class="btn primary full" id="practice-retry-wrong">틀린·미응답 ${missedWordIds.length}개 연습 ${icon('arrow')}</button>`
      : '<button class="btn primary full" id="practice-next-exam">다른 시험 선택</button>';
  mount(`<div class="session-app"><main class="result-page result-page-v1320">
    <div class="result-identity"><span class="pill green">${modeLabel}</span><p>${rangeText} · ${esc(PRACTICE_TYPES[x.mode] || '쓰기')}</p></div>
    <h1 class="${interrupted ? 'interrupted-title-v1340' : ''}">${resultHeadline}</h1>
    ${interrupted ? `<div class="interrupted-progress-v1340"><strong>${answeredCount}<small>/ ${targetCount}문제</small></strong><span>여기까지 풀었어요</span></div><div class="result-score-secondary-v1340">현재 점수 <b>${score}점</b></div>` : `${resultStamp(score)}<div class="result-number"><span id="practice-result-score">${score}</span><small>점</small></div>`}
    <p class="result-score-basis">최초 풀이 기준 · ${Number(x.score_correct || 0)} / ${targetCount} 정답</p>
    <div class="result-stat-grid"><div><strong>${Number(x.score_correct || 0)}</strong><span>정답</span></div><div><strong>${wrongCount}</strong><span>오답</span></div><div><strong>${unanswered}</strong><span>미응답</span></div></div>
    <div class="result-meta-line"><span>${icon('clock')} 전체 진행 ${time(elapsed)}</span>${x.run_mode === 'test' && Number(x.leaves || 0) ? `<span class="result-leaves-v1376">📵 화면 이탈 ${Number(x.leaves)}번</span>` : ''}${x.run_mode === 'test' && Number(x.pass_count || 0) ? `<span class="result-pass-v1380">⏭ PASS ${Number(x.pass_count)}번</span>` : ''}</div>
    ${x.left_out ? `<div class="result-note test-left-out-v1376">시험 중에 화면을 ${Number(x.leaves || TEST_LEAVE_LIMIT)}번 나가서 지금까지 푼 답으로 자동 제출됐어요.</div>` : ''}
    <div class="result-reward-card result-reward-top"><div><span>코인</span><strong><i class="coin-ico" aria-hidden="true"></i>+${Number(x.reward_points || 0)}</strong></div><div><span>경험치</span><strong>+${Number(x.xp || 0)}</strong></div></div>
    ${x.reward_note ? `<p class="result-reward-note-v1373">${esc(x.reward_note)}</p>` : ''}
    ${x.bait ? '<p class="result-bait-v13150">🪱 낚시 미끼 +1 · 놀이터 낚시터에서 써요!</p>' : ''}
    ${x.ball ? `<p class="result-bait-v13150">${x.ball === 'good' ? '🔵 좋은 공' : '🟢 사냥 공'} +1 · 놀이터 몬스터 사냥에서 써요!</p>` : ''}
    ${x.claw_ticket ? '<p class="result-bait-v13150">🧸 집게권 +1 · 놀이터 인형뽑기에서 써요!</p>' : ''}
    ${rewardEventResult(x)}
    <p class="result-next-copy">${esc(statusText)}</p>
    ${primaryCta}
    ${x.run_mode === 'test' ? '<p class="self-test-auto-note-v13123">✓ 선생님이 이 결과를 바로 확인해요</p>' : ''}
    ${answerRows.length || reviewCount ? '<button class="btn full" id="practice-answer-review">답안 보기</button>' : ''}
    <div id="practice-answer-details" class="answer-review-panel" hidden>${detailHtml}</div>
    <div class="result-secondary-actions"><button class="text-button" id="practice-records">내 기록</button><button class="text-button" id="practice-home" data-back>홈으로</button></div>
    <p class="quiet-note">코인은 끝까지 풀고 정답률 ${Math.round(STUDY_COINS.min_accuracy * 100)}% 이상일 때 학습 완료·만점·꾸준함으로 쌓이고(하루 ${STUDY_COINS.cap}개까지${x.reward_event ? `, 이벤트 중에는 ${Math.floor(STUDY_COINS.cap * Number(x.reward_event.multiplier || 1))}개까지` : ''}), 경험치는 맞힌 만큼 쌓여요. 점수는 오답 복습 재정답으로 올라가지 않고, 승인된 재채점만 반영돼요.</p>
  </main></div>`);
  if (x.run_mode === 'test' && !interrupted) {
    if (perfect) celebratePerfect({ words: durable.map(r => ({ word: r.word, answer: r.answer || r.meaning })), total: targetCount, title: modeLabel, range: rangeText });
    else animateTestResult(score);
  }
  $$('[data-finish-practice-dispute]').forEach(button => button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api('/meaning-disputes', { source_type: 'practice', source_id: x.id, question_id: button.dataset.finishPracticeDispute }, 'POST');
      button.textContent = '✓ 검토 요청됨';
      toast('뜻 이의제기를 보냈어요.');
    } catch (error) { button.disabled = false; toast(error.message); }
  }));
  $('#practice-answer-review')?.addEventListener('click', event => {
    const panel = $('#practice-answer-details');
    panel.hidden = !panel.hidden;
    event.currentTarget.textContent = panel.hidden ? '답안 보기' : '답안 접기';
  });
  $('#practice-retry-wrong')?.addEventListener('click', async event => {
    const pressed = event.currentTarget; buttonBusy(pressed);
    try { await startPractice({ wordIds: missedWordIds, mode: x.mode, runMode: 'practice' }); }
    catch (error) { buttonBusy(pressed, false); toast(error.message); }
  });
  $('#practice-repeat-range')?.addEventListener('click', async event => {
    const pressed = event.currentTarget; buttonBusy(pressed);
    try {
      leaveSession();
      A.studyView = 'vocab'; A.tab = 'practice'; A.mode = x.mode || 'write_meaning'; A.practiceRunMode = 'practice';
      if (gradeBooks(A.data.profile.division)) {
        // V13.150 중학생도 단어 학습의 '오늘 외울 단어'로 그 판의 단어를 고른다.
        const code = String(x.range_codes?.[0] || A.middleRange || ''), ids = new Set((x.word_ids || []).filter(Boolean));
        const lessonWords = isSharedCode(A, code) ? sharedWords(A, code) : A.data.books.flatMap(book => book.words || []).filter(word => String(word.range_code) === code);
        A.middleRange = code; A.memorizeRange = code;
        A.highWordIds = { ...(A.highWordIds || {}), [code]: lessonWords.filter(word => ids.has(word.id)).map(word => word.id) };
        A.memorizeFilter = 'all'; A.memRevealed = [];
      } else {
        A.school = x.school || A.school;
        // V13.253 공용 단원 'DAY 01@h'는 범위 'DAY 01' + 표제어만으로 되돌린다.
        const kinds = (x.range_codes || []).map(code => /@([hd])$/.exec(String(code))?.[1]).filter(Boolean);
        if (kinds.length) A.wordKind = kinds[0];
        A.ranges[A.school] = [...new Set((x.range_codes || []).map(code => String(code).replace(/@[hd]$/, '')))];
        A.target = [10,20,30].includes(Number(x.target)) ? Number(x.target) : 'all';
      }
      redraw(); behind();
    } catch (error) { buttonBusy(pressed, false); toast(error.message); }
  });
  $('#practice-next-exam')?.addEventListener('click', () => { A.examKind = null; leaveResult('exam', x.id); });
  const go = tab => leaveResult(tab, x.id);
  $('#practice-home').onclick = () => go('home'); $('#practice-records').onclick = () => go('records');
}
let practiceHiddenAt = 0;
window.addEventListener('online', () => {
  if (A?.screen === 'exam') flushDraft();
  if (A?.screen === 'practice' && practiceState && !practiceState.finished) syncPracticeState();
});
// V13.76 실전시험: leaving the app (to search a word, say) is reported to the server. The
// student is warned on coming back, and the third time out hands the test in.
let testLeave = null;
function reportTestLeave(id, body) {
  // keepalive lets the report go out while the phone is switching away.
  return fetch(`/api/practice/${id}/leave`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body), keepalive: true })
    .then(r => r.ok ? r.json() : null).catch(() => null);
}
function testLeaveOut() {
  const x = practiceState;
  if (A?.screen !== 'practice' || !x || x.finished || x.run_mode !== 'test' || testLeave) return;
  testLeave = { id: x.id, at: Date.now(), sent: reportTestLeave(x.id, { phase: 'out' }) };
}
async function testLeaveBack() {
  const leave = testLeave; testLeave = null;
  if (!leave) return false;
  const out = await leave.sent;
  reportTestLeave(leave.id, { phase: 'back', ms: Date.now() - leave.at });
  if (A?.screen !== 'practice' || practiceState?.id !== leave.id) return true;
  if (out?.finished && out.id) {
    practiceState = out;
    finishPracticeView();
    return true;
  }
  const leaves = Number(out?.leaves || Number(practiceState.leaves || 0) + 1), limit = Number(out?.limit || TEST_LEAVE_LIMIT);
  practiceState.leaves = leaves; practiceState.leave_limit = limit;
  await syncPracticeState();
  if (practiceState?.finished || A?.screen !== 'practice') return true;
  const last = leaves >= limit - 1;
  const close = modal(`<div class="test-leave-warn-v1376">${uiArt('leave-warn', 'test-leave-art')}<span class="test-leave-count">${leaves}<small>/${limit}</small></span><h2>시험 화면을 나갔어요</h2><p>나간 기록은 선생님이 보는 결과에 남아요.${last ? '<br><b>한 번 더 나가면 지금까지 푼 답으로 자동 제출돼요.</b>' : `<br>${limit}번째로 나가면 자동 제출돼요.`}</p><button class="btn primary full" id="test-leave-ok">시험 계속 풀기</button></div>`, '실전시험');
  $('#test-leave-ok').onclick = close;
  navigator.vibrate?.([30, 40, 30]);
  return true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    if (A?.screen === 'practice') { practiceHiddenAt = Date.now(); testLeaveOut(); }
    return;
  }
  if (A?.screen === 'exam') { examTick(); flushDraft(); }
  if (testLeave) { practiceHiddenAt = 0; testLeaveBack(); return; }
  if (A?.screen === 'practice' && practiceState && !practiceState.finished) {
    const hiddenFor = practiceHiddenAt ? Date.now() - practiceHiddenAt : 0;
    practiceHiddenAt = 0;
    if (hiddenFor >= 1500 && navigator.onLine !== false) syncPracticeState();
    else if (practiceState.timer_mode === 'question' && questionLeftMs(practiceState) <= 0) timeoutPracticeQuestion();
    // Only a practice that has a time limit can run out of time (ordinary practice has none:
    // without this check a quick app switch used to end it early).
    else if (practiceState.timer_mode !== 'question' && Number(practiceState.deadline || 0) > 0 && Number(practiceState.deadline) <= Date.now() + practiceOffset && !answering) finishPracticeByTimer();
  }
});
window.addEventListener('pagehide', () => { if (A?.screen === 'exam') localSave(); });
