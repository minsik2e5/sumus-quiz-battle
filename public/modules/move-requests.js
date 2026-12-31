// V13.275 예비중1 → 중1 옮기기 요청(초등 책임) · 승인(관리자). 서버는 server/move-requests.mjs.
// - 책임: 관리 → 학년 올리기 아래 "예비중1 → 중1 옮기기 요청". 학생과 중학교를 고르고 요청한다(여기서는 아무도 옮겨지지 않는다).
//   기다리는 요청 · 돌려받은 요청은 화면을 열 때 GET /api/teacher/move-requests(1분 캐시, 자동 새로고침 없음).
// - 관리자: 오늘 할 일 카드(teacher-today.js)에서 승인하거나, [골라 보기] 창에서 골라 승인 · 돌려보내기.
import { api, esc, num, icon, toast, modal, buttonBusy, $, $$ } from './ui.js';
import { PREM1_CLASS } from './school-classes.js';

const FRESH_MS = 60000;
const blank = () => ({ data: null, at: 0, error: '', failedAt: 0, loading: false });
let entry = blank(), hooks = {};
const pick = new Set();
let toSchool = '';
export function clearMoveRequests() { entry = blank(); pick.clear(); toSchool = ''; }
export const staleMoveRequests = () => { entry.at = 0; };
function load() {
  const fresh = entry.at && Date.now() - entry.at < FRESH_MS, failed = entry.error && Date.now() - entry.failedAt < 5000;
  if (fresh || failed || entry.loading) return;
  entry.loading = true;
  api('/teacher/move-requests')
    .then(data => { entry = { ...blank(), data, at: Date.now() }; })
    .catch(error => { entry = { ...entry, loading: false, error: error?.message || '요청 목록을 불러오지 못했어요.', failedAt: Date.now() }; })
    .finally(() => hooks.rerender?.());
}
// 이름이 '…선생님' · '…쌤'이면 '선생님'을 한 번 더 붙이지 않는다.
const teacherName = name => `${name || ''}`.trim().match(/(선생님|쌤)$/) ? name : `${name} 선생님`;
const day = at => new Date(at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Seoul' });
const check = (attr, on, label, sub = '') => `<button type="button" class="mr-check ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" ${attr}><i aria-hidden="true">${icon('check')}</i><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;

/* ---------- 책임: 요청 칸 ---------- */
export function moveRequestPanel(A) {
  if (A.data.profile.active_division !== 'elementary') return '';
  load();
  const d = entry.data, students = A.data.profiles.filter(p => p.class_name === PREM1_CLASS && p.active && !p.preview_owner_id).sort((a, b) => a.display_name.localeCompare(b.display_name, 'ko'));
  const head = `<div class="panel-head"><div><h2>예비중1 → 중1 옮기기 요청</h2><span>중학교가 정해진 학생을 골라 요청하면 관리자가 승인할 때 옮겨져요</span></div></div>`;
  if (!d) return `<section class="panel mr-panel">${head}<p class="tt-empty" ${entry.error ? 'role="alert"' : 'role="status"'}>${entry.error ? esc(entry.error) : '요청 목록을 불러오는 중…'}</p></section>`;
  const waiting = new Set(d.waiting.map(r => r.student_id)), free = students.filter(p => !waiting.has(p.id));
  for (const id of [...pick]) if (!free.some(p => p.id === id)) pick.delete(id);
  if (!d.schools.some(s => s.id === toSchool)) toSchool = '';
  const target = d.schools.find(s => s.id === toSchool);
  const form = !free.length ? `<p class="tt-empty">${students.length ? '예비중1 학생을 모두 요청했어요.' : '예비중1 학생이 없어요.'}</p>` : `
    <div class="mr-step"><h3>1. 학생</h3><div class="mr-checks">${free.map(p => check(`data-mr-pick="${esc(p.id)}"`, pick.has(p.id), esc(p.display_name))).join('')}</div></div>
    <div class="mr-step"><h3>2. 중학교</h3><div class="tt-seg" role="radiogroup" aria-label="옮길 중학교">${d.schools.map(s => `<button type="button" role="radio" data-mr-school="${esc(s.id)}" aria-checked="${s.id === toSchool}" class="${s.id === toSchool ? 'on' : ''}">${esc(s.name)}</button>`).join('')}</div></div>
    <button type="button" class="btn primary" data-mr-send ${pick.size && target ? '' : 'disabled'}>${pick.size && target ? `${num(pick.size)}명 ${esc(target.name)} 중1로 요청하기` : '학생과 중학교를 골라 주세요'}</button>`;
  const line = r => `<li><b>${esc(r.name)}</b><span>${esc(r.to_school)} ${esc(r.to_class)}</span><small>${r.status === 'returned' ? `${esc(day(r.done_at))} ${esc(teacherName(r.done_by))}이 돌려보냄${r.note ? ` · ${esc(r.note)}` : ''}` : `${esc(day(r.at))} 요청`}</small></li>`;
  return `<section class="panel mr-panel">${head}<div class="mr-body">${form}
    ${d.waiting.length ? `<div class="mr-step"><h3>승인을 기다려요 <em>${num(d.waiting.length)}명</em></h3><ul class="mr-list">${d.waiting.map(line).join('')}</ul></div>` : ''}
    ${d.returned.length ? `<div class="mr-step"><h3>돌아온 요청 <em>${num(d.returned.length)}명</em></h3><ul class="mr-list back">${d.returned.map(line).join('')}</ul><p class="tt-note">고쳐서 다시 요청할 수 있어요. 2주 뒤 목록에서 사라져요.</p></div>` : ''}</div></section>`;
}
async function send(button) {
  buttonBusy(button);
  try {
    const r = await api('/teacher/move-requests', { student_ids: [...pick], to_school_id: toSchool });
    entry = { ...blank(), data: { schools: r.schools, waiting: r.waiting, returned: r.returned }, at: Date.now() };
    pick.clear();
    hooks.rerender?.();
    toast(`${num(r.count)}명을 ${r.to_school} 중1로 옮겨 달라고 요청했어요.`);
  } catch (err) { toast(err.message); buttonBusy(button, false); }
}

/* ---------- 관리자: 오늘 할 일 카드 · 골라 보기 ---------- */
// 같은 선생님이 같은 중학교로 보낸 요청은 한 묶음(카드의 [승인]은 맨 앞 묶음을 처리한다).
const firstGroup = rows => rows.filter(r => r.by === rows[0].by && r.to_school_id === rows[0].to_school_id);
export function movesCard(rows) {
  const g = firstGroup(rows), names = g.slice(0, 4).map(r => `<b>${esc(r.name)}</b>`).join(' · ') + (g.length > 4 ? ` 외 ${num(g.length - 4)}명` : '');
  return `<article class="t2-todo" data-todo-card="moves">
      <span class="t2-ic" aria-hidden="true">${icon('swap')}</span>
      <div class="t2-todo-body"><h3>예비중1 → 중1 옮기기 요청 <em>${num(rows.length)}명</em></h3>
        <p>${names} → <b>${esc(g[0].to_school)} ${esc(g[0].to_class)}</b> · ${esc(teacherName(g[0].by_name))}이 요청했어요${rows.length > g.length ? ` · 다른 요청 ${num(rows.length - g.length)}명` : ''}</p></div>
      <div class="t2-acts"><button type="button" class="btn t2-soft" data-mr-approve>${icon('check')}${rows.length > g.length ? `${num(g.length)}명 ` : ''}승인</button><button type="button" class="btn" data-mr-open>골라 보기</button></div>
    </article>`;
}
async function decide(ids, action, note, button, close) {
  buttonBusy(button);
  try {
    const r = await api('/teacher/move-requests/decide', { ids, action, ...(note ? { note } : {}) });
    close?.();
    await hooks.decided?.(r, ids);
    toast(action === 'approve' ? `${num(r.count)}명을 중1로 옮겼어요.` : `${num(r.count)}명 요청을 돌려보냈어요.`);
  } catch (err) { toast(err.message); buttonBusy(button, false); if (err.status === 409) hooks.reload?.(); }
}
function openModal(rows) {
  if (!rows.length) return toast('처리할 요청이 없어요.');
  const on = new Set(rows.map(r => r.id));
  const close = modal(`<h2>예비중1 → 중1 옮기기 요청</h2><p>승인하면 바로 중학교 중1로 옮겨져요. 펫 · 코인 · 경험치 · 기록은 그대로이고, 학생은 다시 로그인해요(중등부).</p>
    <div class="mr-checks col">${rows.map(r => check(`data-mr-row="${esc(r.id)}"`, true, esc(r.name), `${esc(r.to_school)} ${esc(r.to_class)} · ${esc(day(r.at))} ${esc(teacherName(r.by_name))}`)).join('')}</div>
    <label class="field"><span>돌려보내는 까닭(선택, 요청한 선생님에게 보여요)</span><input id="mr-note" maxlength="60" autocomplete="off" placeholder="예: 중학교를 다시 확인해 주세요"></label>
    <div class="mr-acts"><button type="button" class="btn secondary" id="mr-return">돌려보내기</button><button type="button" class="btn primary" id="mr-approve"></button></div>`, '예비중1 → 중1 옮기기 요청');
  const label = () => { $('#mr-approve').textContent = `${num(on.size)}명 승인`; $('#mr-approve').disabled = $('#mr-return').disabled = !on.size; };
  $$('[data-mr-row]').forEach(b => { b.onclick = () => { const id = b.dataset.mrRow, now = !on.has(id); if (now) on.add(id); else on.delete(id); b.classList.toggle('on', now); b.setAttribute('aria-checked', String(now)); label(); }; });
  $('#mr-approve').onclick = event => decide([...on], 'approve', '', event.currentTarget, close);
  $('#mr-return').onclick = event => decide([...on], 'return', $('#mr-note').value.trim(), event.currentTarget, close);
  label();
}

// hooks: rerender() · rows() 지금 할 일 카드의 요청 줄 · decided(결과, ids) 처리 뒤 화면 새로 받기 · reload() 다른 관리자가 먼저 처리했을 때
let bound = false;
export function bindMoveRequests(next) {
  hooks = next;
  if (bound) return;
  bound = true;
  document.addEventListener('click', event => {
    const b = event.target.closest?.('[data-mr-pick],[data-mr-school],[data-mr-send],[data-mr-approve],[data-mr-open]');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.mrPick) { if (!pick.delete(d.mrPick)) pick.add(d.mrPick); return hooks.rerender?.(); }
    if (d.mrSchool) { toSchool = d.mrSchool; return hooks.rerender?.(); }
    if (d.mrSend !== undefined) return send(b);
    const rows = hooks.rows?.() || [];
    if (d.mrOpen !== undefined) return openModal(rows);
    if (!rows.length) return;
    const g = firstGroup(rows);
    if (!confirm(`${g.map(r => r.name).join(' · ')}\n${g.length}명을 ${g[0].to_school} 중1로 옮길까요?\n펫 · 코인 · 경험치 · 기록은 그대로예요.`)) return;
    decide(g.map(r => r.id), 'approve', '', b);
  });
}
