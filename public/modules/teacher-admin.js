// V13.258 선생님 화면 2.0 ⑤ 관리 — 첫 탭 "선생님 계정"(관리자만). 더보기 → 관리로 연다.
// 목록 · 최근 기록은 화면을 열 때 GET /api/teacher/accounts 한 번(자동 새로고침 없음). 바꾸면 그 응답으로 다시 그린다.
// 권한 검사는 서버(server/teacher-roles.mjs)가 한다. 이 화면은 관리자에게만 메뉴가 보일 뿐이다.
// 처음 비밀번호는 보내기만 하고 화면 · 응답 · 기록 어디에도 남기지 않는다(보내면 칸을 비운다).
import { api, esc, icon, num, toast, modal, buttonBusy, $ } from './ui.js';
import { DIVISIONS, divisionShort, leadLabel } from './school-classes.js';
import { openInvite } from './teacher-invite.js'; // V13.276 초대 카드(비밀번호 없음)

const ROLE = { admin: '관리자', lead: '책임', teacher: '선생님' };
const DIV = DIVISIONS.map(d => [d, divisionShort(d)]); // V13.262 초등 · 중등 · 고등
const blankForm = () => ({ username: '', display_name: '', role: 'teacher', school_ids: [], password: '' });
const adm = { data: null, loading: false, error: '', drawer: null, form: blankForm(), busy: false };
let rerender = () => {};
export function onTeacherAdminChange(callback) { rerender = callback; }
export function clearTeacherAdmin() { adm.data = null; adm.loading = false; adm.error = ''; adm.drawer = null; adm.form = blankForm(); }

function load() {
  if (adm.loading) return;
  adm.loading = true;
  api('/teacher/accounts')
    .then(data => { adm.data = data; adm.error = ''; })
    .catch(error => { adm.error = error?.message || '선생님 계정을 불러오지 못했어요.'; })
    .finally(() => { adm.loading = false; rerender(); });
}
const ago = at => {
  if (!at) return '아직 안 들어옴';
  const m = Math.floor((Date.now() - at) / 60000);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
};
const when = at => new Date(at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });

function row(a, me) {
  const lock = a.owner || a.id === me;
  const sw = `<button type="button" class="adm-switch ${a.active ? 'on' : ''}" role="switch" aria-checked="${a.active}" aria-label="${esc(a.display_name)} 계정 ${a.active ? '켜짐' : '꺼짐'}" ${lock ? 'disabled' : `data-adm="toggle" data-id="${esc(a.id)}"`}><i aria-hidden="true"></i></button>`;
  const lockNote = a.owner ? `<small class="adm-lock">${icon('lock')}끌 수 없음</small>` : a.id === me ? '<small class="adm-lock">내 계정</small>' : '';
  const reset = a.owner || a.id === me ? '' : `<button type="button" class="btn secondary adm-reset" data-adm="reset" data-id="${esc(a.id)}">${icon('lock')}<span>비밀번호 초기화</span></button>`;
  const invite = a.owner || a.id === me || !a.active ? '' : `<button type="button" class="btn secondary adm-reset" data-adm="invite" data-id="${esc(a.id)}">${icon('gift')}<span>초대 카드</span></button>`;
  return `<div class="adm-row ${a.active ? '' : 'off'}" role="row">
    <button type="button" class="adm-name" role="cell" data-adm="edit" data-id="${esc(a.id)}" aria-label="${esc(a.display_name)} 계정 바꾸기"><b>${esc(a.display_name)}</b><small>${esc(a.username)}${a.must_change_password ? ' · 첫 로그인 전' : ''}</small></button>
    <span role="cell"><em class="adm-role ${a.role}">${a.owner ? '원래 관리자' : esc(a.role_name || ROLE[a.role])}</em></span>
    <span role="cell" class="adm-schools">${esc(a.schools)}<small>${esc(ago(a.last_login_at))}</small></span>
    <span role="cell" class="adm-on">${sw}${lockNote}</span>
    <span role="cell" class="adm-act">${invite}${reset}</span>
  </div>`;
}
function logList(log) {
  if (!log.length) return '<p class="tt-empty">아직 기록이 없어요. 시험 만들기 · 학생 옮기기 · 코인 선물 · 계정 바꾸기를 하면 여기에 남아요.</p>';
  return `<ol class="adm-log">${log.map(e => `<li><time>${esc(when(e.at))}</time><b>${esc(e.name)}</b><span>${esc(e.act)}${e.target ? ` · ${esc(e.target)}` : ''}</span>${e.school ? `<small>${esc(e.school)}</small>` : ''}</li>`).join('')}</ol>`;
}
const pickedDivisions = (schools, ids) => DIVISIONS.filter(d => schools.some(s => s.division === d && ids.includes(s.id)));
function schoolChecks(schools, picked, disabled) {
  return DIV.map(([division, label]) => {
    const list = schools.filter(s => s.division === division);
    if (!list.length) return '';
    return `<div class="adm-div"><span>${label}</span><div>${list.map(s => `<label class="adm-check ${picked.includes(s.id) ? 'on' : ''}"><input type="checkbox" name="school_ids" value="${esc(s.id)}" ${picked.includes(s.id) ? 'checked' : ''} ${disabled ? 'disabled' : ''}><i aria-hidden="true">${icon('check')}</i>${esc(s.name)}</label>`).join('')}</div></div>`;
  }).join('');
}
function drawer(data) {
  if (!adm.drawer) return '';
  const edit = adm.drawer.mode === 'edit' ? data.accounts.find(a => a.id === adm.drawer.id) : null;
  if (adm.drawer.mode === 'edit' && !edit) return '';
  const f = adm.form, admin = f.role === 'admin', name = f.display_name.trim();
  const roleLocked = edit && (edit.owner || edit.id === data.me);
  const roleSeg = `<div class="adm-seg" role="radiogroup" aria-label="권한">${['admin', 'lead', 'teacher'].map(r => `<label class="${f.role === r ? 'on' : ''}"><input type="radio" name="role" value="${r}" ${f.role === r ? 'checked' : ''} ${roleLocked ? 'disabled' : ''}>${ROLE[r]}</label>`).join('')}</div>`;
  const roleHelp = admin ? '관리자: 모든 학교 · 단어장 · 데이터 정리 · 학년 올리기 · 선생님 계정까지.'
    : f.role === 'lead' ? `${leadLabel(pickedDivisions(data.schools, f.school_ids))}: 선생님이 하는 일 + 맡은 학교의 단어장 등록 · 학년 올리기 · 가입 코드. 예비중1 → 중1은 요청하면 관리자가 승인해요. 학생 계정 삭제 · 데이터 정리 · 선생님 계정은 못 해요.`
    : '선생님: 맡은 학교의 학생 · 시험 · 결과 · 교실 게임 · 공지 · 코인 선물만. 관리 메뉴는 안 보여요.';
  return `<div class="adm-backdrop" data-adm="close"></div>
  <aside class="adm-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-drawer-title">
    <header><div><h2 id="adm-drawer-title">${edit ? `${esc(edit.display_name)} 선생님` : '선생님 추가'}</h2><p>${edit ? `${esc(edit.username)} · 이름 · 권한 · 맡은 학교를 바꿔요` : '추가하면 처음 비밀번호로 로그인하고, 바로 새 비밀번호로 바꾸게 해요'}</p></div><button type="button" class="icon-button" data-adm="close" aria-label="닫기">${icon('close')}</button></header>
    <form id="adm-form" autocomplete="off">
      ${edit ? '' : `<label class="field"><span>아이디 (영문 · 숫자)</span><input name="username" value="${esc(f.username)}" required minlength="3" maxlength="40" autocapitalize="off" spellcheck="false" placeholder="예: jiwoo.k"></label>`}
      <label class="field"><span>이름 (학생에게 보여요)</span><input name="display_name" value="${esc(f.display_name)}" required minlength="2" maxlength="30" placeholder="예: 강지우"></label>
      <div class="field"><span>권한</span>${roleSeg}<p class="adm-help">${roleLocked ? (edit.owner ? '원래 관리자는 권한을 내릴 수 없어요.' : '내 계정의 권한은 다른 관리자가 바꿔요.') : roleHelp}</p></div>
      <div class="adm-section"><h3>맡은 부와 학교</h3>${admin ? '<p class="adm-help">관리자는 모든 학교를 봐요.</p>' : schoolChecks(data.schools, f.school_ids, false)}</div>
      ${edit ? '' : `<div class="adm-section"><h3>처음 비밀번호</h3><div class="password-wrap"><input name="password" type="password" value="" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="8자 이상"><button type="button" data-adm="peek">보기</button></div><p class="adm-help">새 선생님께 따로 알려 주세요. 첫 로그인 때 새 비밀번호로 바꾸게 해요. 저장한 뒤에는 다시 볼 수 없어요.</p></div>`}
      <p class="form-error" id="adm-error" role="alert"></p>
      <button type="submit" class="btn primary full" ${adm.busy ? 'disabled' : ''}>${edit ? '저장' : `${icon('plus')} ${name ? `${esc(name)} 선생님 추가` : '선생님 추가'}`}</button>
    </form>
  </aside>`;
}
// V13.259 관리 메뉴(왼쪽 메뉴 5번째)의 첫 탭. head = 제목 + 관리 작은 탭(가입 코드 · 학년 올리기 · 단어장 · 데이터 정리 · 설정)은 teacher.js가 만든다.
export function teacherAdminPage(A, head) {
  if (!adm.data && !adm.error) load();
  const data = adm.data;
  if (!data) return `${head}<section class="panel"><p class="tt-empty">${adm.error ? `${esc(adm.error)} <button type="button" class="btn secondary" data-adm="reload">다시 불러오기</button>` : '선생님 계정을 불러오는 중이에요…'}</p></section>`;
  const on = data.accounts.filter(a => a.active).length;
  return `${head}
    <section class="panel adm-panel">
      <div class="adm-table" role="table" aria-label="선생님 계정 ${num(data.accounts.length)}개">
        <div class="adm-row head" role="row"><span role="columnheader">이름 · 아이디</span><span role="columnheader">권한</span><span role="columnheader">맡은 학교 · 마지막 접속</span><span role="columnheader">켜짐</span><span role="columnheader"></span></div>
        ${data.accounts.map(a => row(a, data.me)).join('')}
      </div>
    </section>
    <p class="tt-note">켜진 계정 ${num(on)}개. 원래 관리자는 끌 수 없어요. 끈 계정은 바로 로그아웃되고 로그인할 수 없으며, 만든 시험 · 기록은 그대로 남아요. 선생님은 맡은 학교만 보여요.</p>
    <section class="panel"><div class="panel-head"><div><h2>최근 기록</h2><span>누가 무엇을 했는지 최근 ${num(data.log.length)}개(서버는 최근 200개만 보관)</span></div></div>${logList(data.log)}</section>
    ${drawer(data)}`;
}

/* ---------- 누르기 · 쓰기 ---------- */
function readForm() {
  const form = $('#adm-form');
  if (!form) return;
  const fd = new FormData(form);
  if (fd.has('username')) adm.form.username = String(fd.get('username') || '');
  adm.form.display_name = String(fd.get('display_name') || '');
  if (fd.get('role')) adm.form.role = String(fd.get('role'));
  if (form.querySelector('[name="school_ids"]')) adm.form.school_ids = fd.getAll('school_ids').map(String);
}
function openDrawer(mode, id = null) {
  const a = id && adm.data?.accounts.find(x => x.id === id);
  adm.form = a ? { username: a.username, display_name: a.display_name, role: a.role, school_ids: a.school_ids || [], password: '' } : blankForm();
  adm.drawer = { mode, id };
  rerender();
  queueMicrotask(() => $('#adm-form input:not([disabled])')?.focus());
}
function closeDrawer() { adm.drawer = null; adm.form = blankForm(); rerender(); }
async function refreshFrom(promise, message) {
  await promise;
  adm.data = await api('/teacher/accounts');
  if (message) toast(message);
}
async function onSubmit(event) {
  if (event.target.id !== 'adm-form') return;
  event.preventDefault();
  readForm();
  const form = event.target, error = $('#adm-error'), button = form.querySelector('[type="submit"]');
  const password = form.elements.password?.value || '';
  const f = adm.form, edit = adm.drawer?.mode === 'edit';
  if (f.role !== 'admin' && !f.school_ids.length) { error.textContent = '맡은 학교를 한 곳 이상 골라 주세요.'; return; }
  buttonBusy(button); adm.busy = true;
  let made = '';
  try {
    if (edit) await refreshFrom(api('/teacher/accounts/' + encodeURIComponent(adm.drawer.id), { display_name: f.display_name, role: f.role, ...(f.role !== 'admin' ? { school_ids: f.school_ids } : {}) }, 'PATCH'), '선생님 계정을 저장했어요.');
    else await refreshFrom(api('/teacher/accounts', { username: f.username.trim().toLowerCase(), display_name: f.display_name, role: f.role, school_ids: f.role !== 'admin' ? f.school_ids : [], password }).then(r => { made = r.account.id; }));
    if (form.elements.password) form.elements.password.value = '';
    adm.busy = false;
    closeDrawer();
    if (made) inviteCard(made, true); // V13.276 만든 직후 초대 카드
  } catch (err) {
    adm.busy = false;
    if (form.elements.password) form.elements.password.value = '';
    error.textContent = err.message;
    buttonBusy(button, false);
  }
}
// V13.276 초대 카드: 계정 목록 줄(비밀번호 없음)로만 만든다.
function inviteCard(id, made = false) {
  const a = adm.data?.accounts.find(x => x.id === id);
  if (a) openInvite(a, adm.data.schools, { made });
}
async function toggle(button) {
  const a = adm.data?.accounts.find(x => x.id === button.dataset.id);
  if (!a) return;
  const next = !a.active;
  if (!next && !confirm(`${a.display_name} 선생님 계정을 끌까요?\n바로 로그아웃되고 로그인할 수 없어요. 만든 시험 · 기록은 그대로 남아요.`)) return;
  buttonBusy(button);
  try { await refreshFrom(api('/teacher/accounts/' + encodeURIComponent(a.id), { active: next }, 'PATCH'), next ? '계정을 켰어요.' : '계정을 껐어요.'); rerender(); }
  catch (err) { toast(err.message); buttonBusy(button, false); }
}
function resetModal(id) {
  const a = adm.data?.accounts.find(x => x.id === id);
  if (!a) return;
  const close = modal(`<h2>${esc(a.display_name)} 비밀번호 초기화</h2><p>새로 쓸 임시 비밀번호를 넣어 주세요. 선생님이 다음에 로그인하면 바로 새 비밀번호로 바꾸게 해요. 열려 있던 로그인은 끊어져요.</p>
    <form id="adm-reset-form" autocomplete="off"><label class="field"><span>임시 비밀번호</span><input name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="8자 이상"></label>
    <p class="form-error" id="adm-reset-error" role="alert"></p><button class="btn primary full" type="submit">비밀번호 초기화</button></form>`, '비밀번호 초기화');
  $('#adm-reset-form').onsubmit = async event => {
    event.preventDefault();
    const input = event.currentTarget.elements.password, button = event.currentTarget.querySelector('[type="submit"]');
    buttonBusy(button);
    try { await refreshFrom(api('/teacher/accounts/' + encodeURIComponent(id) + '/password', { password: input.value }), '비밀번호를 초기화했어요. 새 비밀번호를 따로 알려 주세요.'); input.value = ''; close(); rerender(); }
    catch (err) { input.value = ''; $('#adm-reset-error').textContent = err.message; buttonBusy(button, false); }
  };
}
let bound = false;
export function bindTeacherAdmin() {
  if (bound) return;
  bound = true;
  document.addEventListener('click', event => {
    const b = event.target.closest?.('[data-adm]');
    if (!b) return;
    const what = b.dataset.adm;
    if (what === 'add') return openDrawer('add');
    if (what === 'edit') return openDrawer('edit', b.dataset.id);
    if (what === 'close') return closeDrawer();
    if (what === 'reload') { adm.error = ''; return load(); }
    if (what === 'toggle') return toggle(b);
    if (what === 'reset') return resetModal(b.dataset.id);
    if (what === 'invite') return inviteCard(b.dataset.id);
    if (what === 'peek') { const input = b.previousElementSibling; input.type = input.type === 'password' ? 'text' : 'password'; b.textContent = input.type === 'password' ? '보기' : '숨기기'; }
  });
  document.addEventListener('submit', onSubmit);
  // 권한 · 학교를 고르면 그 칸만 다시 그린다(입력 중인 아이디 · 이름 · 비밀번호는 그대로).
  document.addEventListener('change', event => {
    const form = event.target.closest?.('#adm-form');
    if (!form || !['role', 'school_ids'].includes(event.target.name)) return;
    readForm();
    const password = form.elements.password?.value || '';
    rerender();
    const again = $('#adm-form');
    if (again?.elements.password) again.elements.password.value = password;
  });
  document.addEventListener('input', event => { if (event.target.closest?.('#adm-form') && ['username', 'display_name'].includes(event.target.name)) { readForm(); const btn = $('#adm-form [type="submit"]'); if (btn && adm.drawer?.mode === 'add') { const n = adm.form.display_name.trim(); btn.innerHTML = `${icon('plus')} ${n ? `${esc(n)} 선생님 추가` : '선생님 추가'}`; } } });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && adm.drawer && !document.querySelector('#modal-root .modal')) closeDrawer(); });
}
