// 말랑 워드 레이스 — 선생님 명단 · 썸어스 포인트 (/teacher)
// 토큰은 localStorage['wr.teacher'] (빔 화면 /host 와 같은 열쇠) — 여기서 로그인하면 빔에서도 로그인된 상태.

import { icon, hydrateIcons } from '/shared/icons.js';
import { ITEM_SLOTS, SLOT_NAMES, SLOT_GROUPS, SLOTS_3D, STATS, ruleLabel, DEFAULT_RULES, FREE_ITEMS } from '/shared/catalog.js';
import { plateHtml, titleHtml } from '/shared/plate.js';
import { renderResultCard } from './card.js';

hydrateIcons();

const KEY = 'wr.teacher';
const CLS_KEY = 'wr.teacher.cls';
const STEP_KEY = 'wr.teacher.step';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* 사생활 모드 */ } }
function lsDel(k) { try { localStorage.removeItem(k); } catch { /* */ } }
function readToken() {
  const raw = lsGet(KEY);
  if (!raw) return '';
  if (raw[0] === '{') { try { return JSON.parse(raw).token || ''; } catch { return ''; } }
  return raw;
}

const S = {
  token: readToken(),
  classes: [], students: [],
  cur: lsGet(CLS_KEY) || '',
  view: 'roster', sort: 'num',
  step: Number(lsGet(STEP_KEY)) || 5,
  sel: new Set(),
  games: [], gamesFor: null,
  page: 'class',            // 'class' | 'rewards'
  pending: null,            // 기다리는 보상 신청 수 (null = 아직 모름)
  rw: null, rwFilter: 'all',
  tierEdit: null, tierDirty: false, tierDeleted: [],
  it: null, itSaved: '', itPrev: new Map(), itDirty: false, itMissing: false,
  bk: null, bkMissing: false, er: null, erMissing: false, erRecent: 0,
};

/* ================= 공통 ================= */
class ApiError extends Error { constructor(msg, status, handled = false) { super(msg); this.status = status; this.handled = handled; } }

async function api(path, body, { raw = false } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(S.token ? { authorization: 'Bearer ' + S.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('인터넷 연결을 확인해 주세요', 0);
  }
  if (res.status === 401 && path !== '/api/teacher/login') {
    lsDel(KEY); S.token = '';
    showLogin();
    toast('로그인이 풀렸어요. 다시 들어와 주세요', 'err');
    throw new ApiError('로그인 필요', 401, true);
  }
  if (raw && res.ok) return res;
  let data = {};
  try { data = await res.json(); } catch { /* 빈 응답 */ }
  if (!res.ok) throw new ApiError(data.error || (res.status >= 500 ? '서버가 잠깐 아파요. 잠시 후 다시 해 주세요' : '잘 안 됐어요. 다시 해 주세요'), res.status);
  return data;
}
function fail(err) {
  if (err && err.handled) return;
  toast((err && err.message) || '잘 안 됐어요. 다시 해 주세요', 'err');
}

// action = { label, run } 이면 토스트에 버튼이 붙는다 (예: "취소 되돌리기"). 버튼이 있으면 좀 더 오래 보인다
function toast(msg, kind = '', action = null) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind + (action ? ' has-act' : '');
  el.innerHTML = icon(kind === 'err' ? 'alert-circle' : kind === 'gift' ? 'gift' : kind === 'ok' ? 'circle-check' : 'point') + `<span>${esc(msg)}</span>`
    + (action ? `<button type="button" class="toast-act">${icon('arrow-back-up')}${esc(action.label)}</button>` : '');
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  const gone = () => { el.classList.add('out'); setTimeout(() => el.remove(), 320); };
  if (action) el.querySelector('.toast-act').onclick = () => { el.remove(); action.run(); };
  setTimeout(gone, action ? 12000 : kind === 'err' ? 3600 : 2400);
}

function flyUp(anchor, delta) {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  if (!r.width) return;
  const el = document.createElement('div');
  el.className = 'flyup' + (delta < 0 ? ' neg' : '');
  el.textContent = sign(delta);
  el.style.left = r.left + r.width / 2 + 'px';
  el.style.top = r.top - 6 + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}
function bump(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

const WD = ['일', '월', '화', '수', '목', '금', '토'];
function fmtDay(at) {
  const d = new Date(at), now = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (same(d, now)) return '오늘';
  if (same(d, y)) return '어제';
  return `${d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '. ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
}
function fmtTime(at) {
  const d = new Date(at), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}
const fmtShort = (at) => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()}`; };

/* ---------- 아바타: 학생 캐릭터를 작은 그림으로 (clay.js 는 처음 필요할 때 불러옴) ---------- */
// 그림이 나오기 전·실패했을 때는 캐릭터 색 동그라미 + 이름 글자
const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
const SOFT = ['#ff9cbb', '#ffb35c', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#f59bd6', '#7fc8f8'];
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
const AV_SIZE = 128;
const AV = { url: new Map(), spec: new Map(), ids: new Map(), busy: new Set(), clay: null, timer: 0 };
const avColor = (a) => (typeof a.color === 'string' && /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : PALETTE[Number(a.color) || 0] || PALETTE[0]);
function avId(a) {
  const k = JSON.stringify(a);
  if (!AV.ids.has(k)) { const id = 'a' + AV.ids.size; AV.ids.set(k, id); AV.spec.set(id, a); }
  return AV.ids.get(k);
}
function avatar(st, lg = false) {
  const nm = String(st.name || '?');
  const t = nm.length >= 3 ? nm.slice(-2) : nm.slice(0, 2);
  const txt = `<span class="ava-t">${esc(lg ? t : t.slice(0, 1))}</span>`;
  const a = st.avatar && typeof st.avatar === 'object' && st.avatar.animal ? st.avatar : null;
  const cls = 'ava' + (lg ? ' lg' : '');
  if (!a) return `<span class="${cls} init" style="--ava:${SOFT[hash(st.id || nm) % SOFT.length]}">${txt}</span>`;
  const id = avId(a), url = AV.url.get(id);
  if (url) return `<span class="${cls} pic" style="--ava:${avColor(a)}"><img src="${url}" alt=""></span>`;
  if (url === '') return `<span class="${cls}" style="--ava:${avColor(a)}">${txt}</span>`; // 그리기 실패 → 색 동그라미
  schedAvatars();
  return `<span class="${cls}" style="--ava:${avColor(a)}" data-av="${id}">${txt}</span>`;
}
function schedAvatars() { if (!AV.timer) AV.timer = setTimeout(() => { AV.timer = 0; hydrateAvatars(); }, 30); }
async function hydrateAvatars() {
  const want = [...new Set($$('[data-av]').map((el) => el.dataset.av))].filter((id) => !AV.busy.has(id) && !AV.url.has(id));
  if (!want.length) return;
  if (!AV.clay) AV.clay = import('/shared/clay.js').catch((e) => { console.warn('clay.js 못 불러옴', e); return null; });
  const clay = await AV.clay;
  for (const id of want) {
    AV.busy.add(id);
    let url = '';
    try { if (clay?.avatarImage) url = (await clay.avatarImage(AV.spec.get(id), AV_SIZE)) || ''; } catch (e) { console.warn('avatarImage', e); }
    AV.busy.delete(id);
    AV.url.set(id, url);
    for (const el of $$(`[data-av="${id}"]`)) {
      el.removeAttribute('data-av');
      if (url) { el.classList.add('pic'); el.innerHTML = `<img src="${url}" alt="">`; }
    }
  }
}
function rankChip(rank, of) {
  return `<span class="rk${rank <= 3 ? ' r' + rank : ''}" title="${of}명 중 ${rank}등">${rank}<small>/${of}</small></span>`;
}
const medal = (rank) => `<span class="medal m${rank}">${rank}</span>`;
const TEAM = [{ n: '빨강팀', c: '#ff5c6c' }, { n: '파랑팀', c: '#3d8bff' }, { n: '초록팀', c: '#2fbf71' }, { n: '노랑팀', c: '#ffb800' }];

/* ---------- 대화창 ---------- */
function ask({ title, icon: ic = '', text = '', fields = [], ok = '확인', danger = false, validate }) {
  return new Promise((resolve) => {
    const wrap = $('#modal'), form = $('#modalForm');
    $('#modalTitle').innerHTML = (ic ? `<span class="h-ic${danger ? ' t-pink' : ' t-word'}">${icon(ic)}</span>` : '') + `<span>${esc(title)}</span>`;
    $('#modalText').textContent = text;
    $('#modalErr').textContent = '';
    $('#modalFields').innerHTML = fields.map((f, i) => f.type === 'textarea' ? `<label class="field"><span>${esc(f.label)}</span>
      <textarea data-i="${i}" rows="${f.rows || 12}" maxlength="${f.max || 20000}" placeholder="${esc(f.placeholder || '')}">${esc(f.value ?? '')}</textarea></label>` : `<label class="field"><span>${esc(f.label)}</span>
      <input data-i="${i}" type="${f.type || 'text'}" ${f.inputmode ? `inputmode="${f.inputmode}"` : ''} maxlength="${f.max || 40}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}" autocomplete="${f.type === 'password' ? 'new-password' : 'off'}"></label>`).join('');
    const yes = $('#modalYes');
    yes.textContent = ok;
    yes.className = 'btn sm ' + (danger ? 'danger' : 'primary');
    wrap.hidden = false;
    const inputs = $$('#modalFields input, #modalFields textarea');
    setTimeout(() => (inputs[0] || yes).focus(), 30);
    if (inputs[0]) inputs[0].select();
    const done = (v) => { wrap.hidden = true; form.onsubmit = null; $('#modalNo').onclick = null; wrap.onclick = null; document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') done(null); };
    document.addEventListener('keydown', onKey);
    form.onsubmit = (e) => {
      e.preventDefault();
      const vals = inputs.map((x) => x.value.trim());
      const msg = validate ? validate(vals) : '';
      if (msg) { $('#modalErr').textContent = msg; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); return; }
      done(fields.length ? vals : true);
    };
    $('#modalNo').onclick = () => done(null);
    wrap.onclick = (e) => { if (e.target === wrap) done(null); };
  });
}

/* ================= 명단 한 번에 가져오기 ([반] + 번호 이름 포인트) ================= */
async function importAll() {
  const v = await ask({
    title: '명단 한 번에 가져오기', icon: 'clipboard-list',
    text: '[반 이름] 줄 아래에 "번호 이름 포인트"를 한 줄씩 써요. 없는 반은 새로 만들고, 같은 번호는 이름·포인트가 바뀌어요.',
    fields: [{ label: '명단', type: 'textarea', placeholder: '[중2]\n1 홍길동 120\n2 김하나 85\n[중3]\n1 이두리 300' }],
    ok: '가져오기',
    validate: ([t]) => (/^\s*\[.+\]/m.test(t) ? '' : '맨 위에 [반 이름] 줄이 필요해요'),
  });
  if (!v) return;
  try {
    const r = await api('/api/teacher/import', { text: v[0] });
    const msg = (r.classes || []).map((c) => `${c.cls} ${c.added + c.updated}명`).join(' · ');
    toast(`가져왔어요 · ${msg}`, 'ok');
    const bad = (r.classes || []).flatMap((c) => c.errors || []);
    if (bad.length) toast(`못 읽은 줄 ${bad.length}개: ${bad.slice(0, 2).join(', ')}`, 'err');
    await refresh();
  } catch (err) { fail(err); }
}

/* ================= 로그인 ================= */
let firstTime = false;
async function showLogin() {
  closeDrawer();
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#loginErr').textContent = '';
  $('#pw1').value = ''; $('#pw2').value = '';
  try {
    const st = await api('/api/teacher/status');
    firstTime = !st.hasPassword;
  } catch (e) { firstTime = false; fail(e); }
  $('#pw2Wrap').hidden = !firstTime;
  $('#pw2').required = firstTime;
  $('#loginSub').textContent = firstTime ? '처음이에요! 사용할 비밀번호를 정해 주세요' : '선생님 비밀번호를 넣어 주세요';
  $('#loginSub').classList.toggle('first', firstTime);
  $('#pw1').placeholder = firstTime ? '새 비밀번호 (4자 이상)' : '비밀번호';
  $('#pw1').autocomplete = firstTime ? 'new-password' : 'current-password';
  $('#loginBtn').textContent = firstTime ? '이 비밀번호로 시작하기' : '들어가기';
  setTimeout(() => $('#pw1').focus(), 50);
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const p1 = $('#pw1').value, p2 = $('#pw2').value;
  const err = (m) => { $('#loginErr').textContent = m; const c = $('#loginForm'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };
  if (p1.length < 4) return err('비밀번호는 4자 이상이에요');
  if (firstTime && p1 !== p2) return err('두 비밀번호가 달라요. 다시 확인해 주세요');
  const btn = $('#loginBtn');
  btn.disabled = true;
  try {
    const r = await api('/api/teacher/login', { password: p1 });
    S.token = r.token; lsSet(KEY, r.token);
    $('#login').hidden = true;
    toast(r.created ? '비밀번호를 정했어요! 환영해요' : '어서 오세요, 선생님!', 'ok');
    await boot();
  } catch (ex) {
    if (ex.status === 401 || ex.status === 429 || ex.status === 400) err(ex.message);
    else fail(ex);
  } finally { btn.disabled = false; }
});

/* ================= 데이터 ================= */
async function load() {
  const st = await api('/api/teacher/state');
  S.classes = st.classes || [];
  S.students = st.students || [];
  notePending(st.pendingRewards || 0);
  if (!S.classes.find((c) => c.id === S.cur)) S.cur = S.classes[0]?.id || '';
  const alive = new Set(S.students.map((s) => s.id));
  for (const id of [...S.sel]) if (!alive.has(id)) S.sel.delete(id);
}

async function boot() {
  try {
    await load();
    $('#login').hidden = true;
    $('#app').hidden = false;
    render();
    loadErrors(true).catch(() => {}); // 탭의 오류 배지 (없는 기능이면 조용히)
  } catch (e) { fail(e); }
}

const curClass = () => S.classes.find((c) => c.id === S.cur) || null;
const classStudents = (id = S.cur) => S.students.filter((s) => s.classId === id);
const numKey = (n) => { const x = parseInt(n, 10); return Number.isFinite(x) ? x : 1e9; };
function sorted(list) {
  const a = [...list];
  if (S.sort === 'points') a.sort((x, y) => y.points - x.points || numKey(x.num) - numKey(y.num));
  else a.sort((x, y) => numKey(x.num) - numKey(y.num) || String(x.num).localeCompare(String(y.num)));
  return a;
}

/* ================= 그리기 ================= */
function render() {
  renderTabs();
  renderBadge();
  const c = curClass();
  const rw = S.page === 'rewards', it = S.page === 'items', ad = S.page === 'admin', other = rw || it || ad;
  $('#tabs').hidden = !c && !other;
  $('#noClass').hidden = other || !!c;
  $('#classView').hidden = other || !c;
  $('#rewardView').hidden = !rw;
  $('#itemView').hidden = !it;
  $('#adminView').hidden = !ad;
  if (ad) { renderAdminView(); return; }
  if (rw) { renderRewardsView(); return; }
  if (it) { renderItemsView(); return; }
  if (!c) { setTimeout(() => $('#firstClassName')?.focus(), 30); return; }
  lsSet(CLS_KEY, c.id);
  renderHead();
  $$('.subtabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === S.view));
  $('#rosterView').hidden = S.view !== 'roster';
  $('#gamesView').hidden = S.view !== 'games';
  if (S.view !== 'games') $('#lastCard').hidden = true;
  if (S.view === 'roster') { renderRoster(); renderPreview(); }
  else renderGames();
}

function renderTabs() {
  $('#tabs').innerHTML = S.classes.map((c) => `<button class="tab${c.id === S.cur && S.page === 'class' ? ' on' : ''}" data-cls="${esc(c.id)}">${esc(c.name)} <small>${classStudents(c.id).length}명</small></button>`).join('')
    + `<button class="tab add" data-act="newClass">${icon('plus')}반 만들기</button>`
    + `<span class="tabs-r"><button class="tab rw-tab t-point${S.page === 'rewards' ? ' on' : ''}" data-act="rewards">${icon('gift')}보상${S.pending ? ` <small class="hot">${S.pending} 대기</small>` : ''}</button>`
    + `<button class="tab it-tab t-gram${S.page === 'items' ? ' on' : ''}" data-act="items">${icon('shirt')}캐릭터 아이템</button>`
    + `<button class="tab ad-tab t-word${S.page === 'admin' ? ' on' : ''}" data-act="admin" title="${S.erRecent ? `최근 24시간 오류 ${S.erRecent}건` : '백업 · 오류 기록'}">${icon('database')}백업 · 오류${S.erRecent ? ` <small class="hot">${S.erRecent > 99 ? '99+' : S.erRecent}</small>` : ''}</button></span>`;
}

function renderHead() {
  const c = curClass(), list = classStudents();
  $('#className').textContent = c.name;
  const total = list.reduce((a, s) => a + s.points, 0);
  const top = [...list].sort((a, b) => b.points - a.points)[0];
  const pinned = list.filter((s) => s.hasPin).length;
  $('#classStats').innerHTML = `
    <span class="stat">${icon('users')} 학생 <b>${list.length}</b>명</span>
    <span class="stat"><span class="coin sm">${icon('point')}</span> 반 전체 <b>${fmt(total)}</b></span>
    ${top && top.points > 0 ? `<span class="stat">${icon('crown')} 포인트 1등 <b>${esc(top.name)}</b></span>` : ''}
    ${list.length ? `<span class="stat">${icon('key')} 비밀번호 정한 학생 <b>${pinned}</b>/${list.length}</span>` : ''}`;
}

function renderRoster() {
  const list = sorted(classStudents());
  $('#rosterEmpty').hidden = list.length > 0;
  $('#roster thead').hidden = list.length === 0;
  $('.toolbar').hidden = list.length === 0;
  $('#bulk').hidden = list.length === 0;
  $$('#sortSeg button').forEach((b) => b.classList.toggle('on', b.dataset.sort === S.sort));
  $$('#stepSeg button').forEach((b) => b.classList.toggle('on', Number(b.dataset.step) === S.step));
  $('#rosterBody').innerHTML = list.map((s) => `
    <tr data-id="${esc(s.id)}" class="${S.sel.has(s.id) ? 'sel' : ''}">
      <td class="c-ck"><button class="ck${S.sel.has(s.id) ? ' on' : ''}" data-act="ck" aria-label="${esc(s.name)} 선택"></button></td>
      <td class="c-num"><span class="nm-n">${esc(s.num)}</span></td>
      <td class="c-name"><button class="who" data-act="open">${avatar(s)}<b>${plateHtml(s.name, s.avatar, { size: 'sm' })}</b></button></td>
      <td class="c-pts"><span class="pts">
        <button class="qb minus" data-act="quick" data-d="-1" title="${S.step} 빼기" aria-label="${S.step} 빼기">${icon('minus', '', 2.6)}</button>
        <span class="pts-n${s.points ? '' : ' zero'}">${fmt(s.points)}</span><span class="coin">${icon('point')}</span>
        <button class="qb plus" data-act="quick" data-d="1" title="${S.step} 주기" aria-label="${S.step} 주기">${icon('plus', '', 2.6)}</button>
      </span></td>
      <td class="c-pin">${s.hasPin ? `<span class="pill ok">${icon('check')}설정됨</span>` : '<span class="pill no">아직 안 정함</span>'}</td>
      <td class="c-games">${s.games ? `<span class="games-n">${s.games}</span><span class="dim">판</span>` : '<span class="dim">—</span>'}</td>
      <td class="c-recent">${(s.recent || []).length ? s.recent.map((r) => rankChip(r.rank, r.of)).join('') : '<span class="dim">—</span>'}</td>
      <td class="c-act"><span class="acts">
        <button class="ib" data-act="edit" title="이름·번호 고치기" aria-label="이름·번호 고치기">${icon('pencil')}</button>
        <button class="ib" data-act="pin" title="비밀번호(PIN) 초기화" aria-label="비밀번호 초기화">${icon('key')}</button>
        <button class="ib del" data-act="remove" title="명단에서 빼기" aria-label="명단에서 빼기">${icon('trash')}</button>
      </span></td>
    </tr>`).join('');
  renderBulk();
}

function renderBulk() {
  const list = classStudents();
  const n = list.filter((s) => S.sel.has(s.id)).length;
  const all = $('#ckAll');
  all.className = 'ck' + (n && n === list.length ? ' on' : n ? ' part' : '');
  $('#bulk').classList.toggle('on', n > 0);
  $('#bulkWho').innerHTML = n ? `${icon('square-check')} 선택한 학생 <b>${n}</b>명에게` : '학생을 체크하면 한꺼번에 줄 수 있어요';
  const amt = bulkAmt();
  $('#bulkGive').disabled = !n || !amt;
  $('#bulkTake').disabled = !n || !amt;
  $('#bulkGive').textContent = `＋${amt || ''} 주기`;
  $('#bulkTake').textContent = `－${amt || ''} 빼기`;
}
function bulkAmt() { const v = Math.round(Number($('#bulkAmt').value)); return Number.isFinite(v) && v > 0 ? Math.min(v, 100000) : 0; }

/* ---------- 학생 추가 미리보기 ---------- */
function parseLines(text) {
  const out = [];
  for (let line of String(text).split(/\r?\n/)) {
    line = line.replace(/ /g, ' ').trim();
    if (!line) continue;
    let cols = line.includes('\t') ? line.split('\t') : line.split(/[\s,]+/);
    cols = cols.map((c) => c.trim()).filter(Boolean);
    const isNum = (c) => /^\d{1,4}(번)?$/.test(c);
    let num = '', name = '', pts = null;
    // 맨 끝 칸이 숫자(또는 1315P)이고 이름 뒤에 있으면 포인트
    const isPts = (c) => /^-?\d{1,7}P?$/i.test(c);
    if (cols.length >= 3 && isPts(cols[cols.length - 1]) && !isNum(cols[cols.length - 2])) pts = Number(cols.pop().replace(/P$/i, ''));
    const ni = cols.findIndex(isNum);
    if (ni >= 0) {
      num = cols[ni].replace('번', '');
      // 번호 다음 칸(없으면 앞 칸)에서 이름을 찾는다
      name = cols.slice(ni + 1).find((c) => !isNum(c)) || cols.slice(0, ni).reverse().find((c) => !isNum(c)) || '';
      if (line.includes('\t') === false && cols.length > ni + 2) name = cols.slice(ni + 1).join(' ');
    }
    if (!num || !name) {
      if (/^(번호|이름|no\.?|name)$/i.test(cols[0] || '')) continue; // 머리줄은 조용히 건너뜀
      out.push({ bad: true, raw: line });
      continue;
    }
    out.push({ num: String(Number(num)), name: name.slice(0, 12), pts });
  }
  // 같은 번호가 두 번 나오면 뒤엣것
  const seen = new Map();
  for (const r of out) if (!r.bad) seen.set(r.num, r);
  return out.filter((r) => r.bad || seen.get(r.num) === r);
}
function renderPreview() {
  const rows = parseLines($('#addLines').value);
  const have = new Map(classStudents().map((s) => [String(s.num), s]));
  const good = rows.filter((r) => !r.bad);
  const changes = good.filter((r) => have.get(r.num)?.name !== r.name || (r.pts != null && have.get(r.num)?.points !== r.pts));
  $('#addPreview').innerHTML = rows.slice(0, 80).map((r) => {
    if (r.bad) return `<li class="err"><span class="tag bad">못 읽음</span><span class="pname">${esc(r.raw)}</span></li>`;
    const ex = have.get(r.num);
    const ptsTag = r.pts == null ? '' : (ex && ex.points === r.pts ? '' : `<span class="tag new">포인트 ${r.pts.toLocaleString('ko-KR')}</span>`);
    const tag = (!ex ? '<span class="tag new">새 학생</span>' : ex.name === r.name ? (ptsTag ? '' : '<span class="tag same">이미 있음</span>') : `<span class="tag upd">${esc(ex.name)} → 이름 바꿈</span>`) + ptsTag;
    return `<li><span class="pn">${esc(r.num)}</span><span class="pname">${esc(r.name)}</span>${tag}</li>`;
  }).join('');
  const btn = $('#addBtn');
  btn.disabled = changes.length === 0;
  const nNew = changes.filter((r) => !have.has(r.num)).length, nUpd = changes.length - nNew;
  btn.textContent = changes.length ? `명단에 넣기 (${[nNew ? `새 학생 ${nNew}명` : '', nUpd ? `이름 바꿈 ${nUpd}명` : ''].filter(Boolean).join(' · ')})` : '명단에 넣기';
}

/* ---------- 게임 기록 ---------- */
function prizeHtml(p) {
  if (!p) return '<span class="dim">—</span>';
  const parts = [];
  if (p.first != null) parts.push(`<span class="prz m1"><i>1등</i>${fmt(p.first)}</span>`);
  if (p.second != null) parts.push(`<span class="prz m2"><i>2등</i>${fmt(p.second)}</span>`);
  if (p.third != null) parts.push(`<span class="prz m3"><i>3등</i>${fmt(p.third)}</span>`);
  if (p.join) parts.push(`<span class="prz join">참가 +${fmt(p.join)}</span>`);
  return parts.join('') || '<span class="dim">—</span>';
}
const earlyBadge = (g) => `<span class="void-badge early-badge" title="푼 문제가 절반 미만일 때 끝내서 포인트·순위·통계에서 빠졌어요">${icon('player-stop')}중간 종료</span>`;
const voidBadge = `<span class="void-badge" title="취소한 게임이에요. 열어서 복원할 수 있어요">${icon('ban')}취소됨</span>`;
const modeHtml = (m) => (m === 'team' ? '<span class="g-mode team">팀전</span>' : m === 'tile' ? '<span class="g-mode">사라지는 땅</span>' : m === 'hexrun' ? '<span class="g-mode">땅 없애기</span>' : '<span class="g-mode">개인전</span>');

async function renderGames(force = false) {
  const body = $('#gamesBody');
  if (force || S.gamesFor !== S.cur) {
    body.innerHTML = `<tr><td colspan="7"><div class="d-loading"><div class="spin"></div><div>불러오는 중…</div></div></td></tr>`;
    $('#gamesEmpty').hidden = true;
    const want = S.cur;
    try {
      const r = await api('/api/teacher/games?classId=' + encodeURIComponent(want));
      if (want !== S.cur) return;
      S.games = r.games || []; S.gamesFor = want;
    } catch (e) { body.innerHTML = ''; fail(e); return; }
  }
  if (S.view !== 'games' || S.page !== 'class') return;
  $('#gamesEmpty').hidden = S.games.length > 0;
  $('#games thead').hidden = S.games.length === 0;
  body.innerHTML = S.games.map((g) => `
    <tr data-game="${esc(g.id)}"${g.voided ? ' class="voided"' : ''}>
      <td><div class="g-date">${fmtDay(g.at)}<small>${fmtTime(g.at)}</small></div></td>
      <td><span class="g-title">${esc(g.title || '워드 레이스')}</span>${g.voided ? voidBadge : ''}${g.early ? earlyBadge(g) : ''}</td>
      <td>${modeHtml(g.mode)}</td>
      <td class="r"><span class="games-n">${g.players}</span><span class="dim">명</span></td>
      <td class="r"><span class="games-n">${g.questions}</span><span class="dim">문제</span></td>
      <td>${prizeHtml(g.prizes)}</td>
      <td class="r"><span class="g-acts">${g.voided || g.early ? '' : `<button class="btn xs rc-btn" data-act="card" data-gid="${esc(g.id)}" title="반 단톡방에 올릴 결과 그림">${icon('photo')}결과 카드</button>`}<span class="go">결과 보기${icon('chevron-right')}</span></span></td>
    </tr>`).join('');
  renderLastCard();
}

// 게임 기록 맨 위: 방금 끝난 게임의 결과 카드를 한 번에
function renderLastCard() {
  const el = $('#lastCard');
  const g = S.view === 'games' && S.games.find((x) => !x.voided && !x.early);
  el.hidden = !g;
  if (!g) return;
  const fresh = Date.now() - (g.at || 0) < 6 * 3600e3;
  const top = Array.isArray(g.top3) ? g.top3.slice(0, 3) : [];
  const who = top.length ? `<span class="lc-top">${top.map((t, i) => `<span class="lc-p"><i class="medal m${i + 1}">${i + 1}</i>${esc(t.name || '?')}</span>`).join('')}</span>` : '';
  el.innerHTML = `<span class="lc-ic">${icon('photo')}</span>
    <div class="lc-t"><b>${fresh ? '방금 게임 결과 카드' : '가장 최근 게임 결과 카드'}</b><small>${fmtDay(g.at)} ${fmtTime(g.at)} · ${esc(g.title || '워드 레이스')}</small>${who}</div>
    <button class="btn primary sm" data-act="card" data-gid="${esc(g.id)}">${icon('share')}카드 만들기</button>`;
}

/* ================= 서랍 ================= */
let drawerFor = null;
function openDrawer(html) {
  $('#drawerBody').innerHTML = html;
  $('#scrim').hidden = false;
  const d = $('#drawer');
  d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
  d.scrollTop = 0;
}
function closeDrawer() {
  drawerFor = null;
  $('#scrim').hidden = true;
  const d = $('#drawer');
  d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
}
const loadingHtml = `<div class="d-loading"><div class="spin"></div><div>불러오는 중…</div></div>`;

async function openStudent(id) {
  drawerFor = { kind: 'student', id };
  openDrawer(loadingHtml);
  let r;
  try { r = await api('/api/teacher/history?id=' + encodeURIComponent(id)); }
  catch (e) { closeDrawer(); fail(e); return; }
  if (!drawerFor || drawerFor.id !== id) return;
  const s = r.student, games = r.games || [], log = r.log || [];
  drawerFor.log = log;
  const cls = S.classes.find((c) => c.id === s.classId);
  const live = games.filter((g) => !g.voided);   // 취소한 게임은 기록·통계에서 뺀다
  const wins = live.filter((g) => g.rank === 1).length;
  const avg = live.length ? (live.reduce((a, g) => a + g.rank, 0) / live.length).toFixed(1) : '<span class="na">—</span>';
  const cor = live.reduce((a, g) => a + (g.correct || 0), 0), tot = live.reduce((a, g) => a + (g.total || 0), 0);
  const rate = tot ? Math.round((cor / tot) * 100) + '%' : '<span class="na">—</span>';
  const amt = bulkAmt() || 10;
  // 캐릭터 아이템을 푸는 기록 (서버 state 의 stats)
  const rec = s.stats || byId(id)?.stats || null;
  const recHtml = rec ? `<h4 class="d-sec">${icon('shirt')} 캐릭터 아이템 기록 <small>아이템은 이 기록으로 풀려요</small></h4>
    <div class="d-rec">${Object.entries(STATS).map(([k, v]) => `<span><b>${fmt(rec[k] || 0)}</b>${esc(v)}</span>`).join('')}</div>` : '';
  openDrawer(`
    <div class="d-head">${avatar(s, true)}<div><h3>${esc(s.name)}</h3><p>${esc(cls?.name || '')} · ${esc(s.num)}번 · ${icon('key')} ${s.hasPin ? '비밀번호 설정됨' : '비밀번호 아직 안 정함'}</p></div></div>
    <div class="d-pts">
      <div class="d-pts-n"><span class="coin xl">${icon('point', '', 2.2)}</span><div><small>썸어스 포인트</small><b id="dPts">${fmt(s.points)}</b></div></div>
      <form class="d-give" id="dGive">
        <div class="row">
          <div class="amt"><button type="button" data-damt="-1" aria-label="줄이기">${icon('minus')}</button><input id="dAmt" type="number" inputmode="numeric" value="${amt}" min="1" aria-label="포인트"><button type="button" data-damt="1" aria-label="늘리기">${icon('plus')}</button></div>
          <input id="dReason" class="reason" maxlength="40" placeholder="사유 (예: 발표 칭찬)" list="reasonList" autocomplete="off">
        </div>
        <div class="row"><button class="btn ghost xs" type="button" data-dgive="-1">${icon('minus')}빼기</button><button class="btn primary xs" type="submit">${icon('plus')}포인트 주기</button></div>
      </form>
    </div>
    <div class="d-stats">
      <div class="d-stat"><b>${live.length}</b><span>참가한 게임</span></div>
      <div class="d-stat"><b>${wins}</b><span>1등</span></div>
      <div class="d-stat"><b>${avg}</b><span>평균 등수</span></div>
      <div class="d-stat"><b>${rate}</b><span>정답률</span></div>
    </div>
    ${recHtml}
    <h4 class="d-sec">${icon('flag')} 게임 기록 <small>${games.length ? `최근 ${games.length}판` : ''}</small></h4>
    <div class="d-table">${games.length ? `<table><thead><tr><th>날짜</th><th>교재 · 제목</th><th>등수</th><th class="r">정답</th><th class="r">받은 포인트</th></tr></thead><tbody>
      ${games.map((g) => `<tr${g.voided ? ' class="voided"' : ''}><td>${fmtDay(g.at)}<br><span class="dim" style="font-size:12px">${fmtTime(g.at)}</span></td>
        <td><span class="t">${esc(g.title || '워드 레이스')}</span>${g.voided ? voidBadge : ''}${g.mode === 'team' && g.team != null ? `<br><span class="team-l"><i class="team-dot" style="background:${TEAM[g.team]?.c}"></i>${TEAM[g.team]?.n || ''}${g.team_rank ? ` ${g.team_rank}등` : ''}</span>` : ''}</td>
        <td>${rankChip(g.rank, g.of)}</td>
        <td class="r">${g.correct}<span class="dim">/${g.total}</span></td>
        <td class="r"><span class="plus-n">${g.points ? '+' + fmt(g.points) : '<span class="dim">0</span>'}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">아직 참가한 게임이 없어요</div>'}</div>
    <h4 class="d-sec">${icon('coins')} 포인트 내역</h4>
    <div class="d-table">${log.length ? `<table><tbody>
      ${log.map((l) => logRowHtml(l)).join('')}
      </tbody></table>` : '<div class="d-empty">아직 포인트 내역이 없어요</div>'}</div>
    <div class="d-foot">
      <button class="btn ghost xs" data-sact="edit">${icon('pencil')}이름·번호 고치기</button>
      <button class="btn ghost xs" data-sact="pin">${icon('key')}비밀번호 초기화</button>
      <button class="btn ghost xs danger-t" data-sact="remove">${icon('trash')}명단에서 빼기</button>
    </div>`);
}

// 포인트 내역 한 줄. 직접 준/뺀 줄만 "되돌리기" 버튼 (게임·보상 줄은 없음)
const LOG_TAG = { void: ['게임 취소', 'vt'], restore: ['게임 복원', 'rt'], undo: ['되돌림', 'ut'] };
function logRowHtml(l) {
  const tag = LOG_TAG[l.kind];
  const note = l.undone && !l.kind ? '<span class="lg-tag done">되돌림 완료</span>' : l.gameVoided && !l.kind ? '<span class="lg-tag done">취소된 게임</span>' : '';
  const act = l.canUndo ? `<button type="button" class="undo-btn" data-undo="${l.id}" aria-label="이 내역 되돌리기">${icon('arrow-back-up')}되돌리기</button>` : '';
  return `<tr class="lg${l.undone || (l.gameVoided && !l.kind) ? ' off' : ''}${tag ? ' ' + tag[1] : ''}"><td class="lg-d">${fmtDay(l.at)} <span class="dim">${fmtTime(l.at)}</span></td>
    <td>${tag ? `<span class="lg-tag ${tag[1]}">${tag[0]}</span>` : ''}${esc(l.reason || '')}${note}</td>
    <td class="r"><span class="${l.delta >= 0 ? 'plus-n' : 'minus-n'}">${sign(l.delta)}</span></td><td class="r lg-a">${act}</td></tr>`;
}

async function openGame(id) {
  drawerFor = { kind: 'game', id };
  openDrawer(loadingHtml);
  let r;
  try { r = await api('/api/teacher/game?id=' + encodeURIComponent(id)); }
  catch (e) { closeDrawer(); fail(e); return; }
  if (!drawerFor || drawerFor.id !== id) return;
  const g = r.game, rows = r.results || [];
  const team = g.mode === 'team';
  const cor = rows.reduce((a, x) => a + (x.correct || 0), 0), tot = rows.reduce((a, x) => a + (x.total || 0), 0);
  const given = rows.reduce((a, x) => a + (x.points || 0), 0);
  const voidBox = g.voided
    ? `<div class="void-box"><span class="vb-ic">${icon('ban')}</span><div><b>취소된 게임이에요</b>
        <small>${g.voidedAt ? `${fmtDay(g.voidedAt)} ${fmtTime(g.voidedAt)}에 취소 · ` : ''}준 포인트를 되돌렸고, 학생 기록에서도 빠져 있어요.${g.voidNote ? `<br>메모: ${esc(g.voidNote)}` : ''}</small></div>
        <button class="btn sm" data-vact="restore" data-gid="${esc(g.id)}">${icon('restore')}복원</button></div>`
    : '';
  const earlyBox = g.early
    ? `<div class="void-box"><span class="vb-ic">${icon('alert-triangle')}</span><div><b>중간 종료된 게임이에요</b>
        <small>${g.questions}문제 중 ${g.solved ?? 0}문제만 풀고 끝나서(절반 미만) 순위·포인트를 주지 않았고, 학생 기록·통계에도 넣지 않았어요.</small></div></div>`
    : '';
  openDrawer(`
    <div class="d-head"><span class="ava lg sq t-quiz">${icon('flag')}</span><div><h3>${esc(g.title || '워드 레이스')}${g.voided ? voidBadge : ''}${g.early ? earlyBadge(g) : ''}</h3><p>${fmtDay(g.at)} ${fmtTime(g.at)} · ${team ? '팀전' : g.mode === 'tile' ? '사라지는 땅' : '개인전'} · 방 ${esc(g.code || '')}</p></div></div>
    ${voidBox}${earlyBox}
    <div class="g-prizes${g.voided ? ' dim-all' : ''}">${prizeHtml(g.prizes)}</div>
    ${g.voided || g.early ? '' : `<button class="btn primary xs d-card" data-act="card" data-gid="${esc(g.id)}">${icon('photo')}결과 카드 만들기</button>`}
    <div class="d-stats">
      <div class="d-stat"><b>${g.players}</b><span>참가 인원</span></div>
      <div class="d-stat"><b>${g.questions}</b><span>문제 수</span></div>
      <div class="d-stat"><b>${tot ? Math.round((cor / tot) * 100) + '%' : '<span class="na">—</span>'}</b><span>반 정답률</span></div>
      <div class="d-stat"><b>${fmt(given)}</b><span>${g.voided ? '원래 준 포인트' : '준 포인트'}</span></div>
    </div>
    <h4 class="d-sec">${icon('trophy')} 결과</h4>
    <div class="d-table${g.voided ? ' voided' : ''}">${rows.length ? `<table><thead><tr><th>등수</th><th class="c-hide-m">번호</th><th>이름</th>${team ? '<th>팀</th>' : ''}<th class="r c-hide-m">점수</th><th class="r">정답</th><th class="r">포인트</th></tr></thead><tbody>
      ${rows.map((x) => `<tr><td>${x.rank <= 3 ? medal(x.rank) : `<span class="t">${x.rank}등</span>`}</td>
        <td class="c-hide-m"><span class="nm-n">${esc(x.num ?? '')}</span></td>
        <td><span class="t">${x.name ? esc(x.name) : '<span class="dim">(빠진 학생)</span>'}</span></td>
        ${team ? `<td style="white-space:nowrap">${x.team != null ? `<i class="team-dot" style="background:${TEAM[x.team]?.c}"></i>${TEAM[x.team]?.n || ''}${x.team_rank ? ` <span class="dim">${x.team_rank}등</span>` : ''}` : '—'}</td>` : ''}
        <td class="r c-hide-m">${fmt(x.score)}</td>
        <td class="r">${x.correct}<span class="dim">/${x.total}</span></td>
        <td class="r"><span class="plus-n">${x.points ? '+' + fmt(x.points) : '<span class="dim">0</span>'}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">기록된 학생이 없어요</div>'}</div>
    ${missedHtml(r.missed)}
    ${g.voided || g.early ? '' : `<div class="d-void"><button class="btn ghost xs" data-vact="void" data-gid="${esc(g.id)}">${icon('arrow-back-up')}이 게임 취소하고 포인트 되돌리기</button>
      <p>게임이 중간에 잘못 끝났을 때 써요. 준 포인트를 한 번에 되돌리고, 학생 기록에서도 빼요. 언제든 "복원"할 수 있어요.</p></div>`}`);
  drawerFor.rows = rows; drawerFor.game = g;
}
function missedHtml(list) {
  if (!Array.isArray(list) || !list.length) return '';
  const top = list.filter((m) => m && m.word).slice(0, 10);
  if (!top.length) return '';
  return `<h4 class="d-sec">${icon('alert-triangle')} 많이 틀린 단어 <small>틀린 학생 수</small></h4>
    <div class="d-table"><table><tbody>${top.map((m, i) => `<tr><td style="width:36px"><span class="t">${i + 1}</span></td>
      <td><b>${esc(m.word)}</b> <span class="dim">${esc(m.meaning || '')}</span></td>
      <td class="r" style="white-space:nowrap"><span class="minus-n">${fmt(m.wrong)}</span><span class="dim">${m.of ? '/' + fmt(m.of) : ''}명</span></td></tr>`).join('')}</tbody></table></div>`;
}

/* ================= 되돌리기: 게임 취소 · 포인트 조정 ================= */
const pSign = (n) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n)) + ' P';
// 서버가 바뀐 뒤 화면 다시 그리기
async function afterUndo(reopen) {
  S.gamesFor = null;
  try { await load(); render(); } catch (e) { fail(e); }
  if (reopen) { if (reopen.kind === 'game') openGame(reopen.id); else openStudent(reopen.id); }
}

async function voidGame(gid) {
  const cur = drawerFor && drawerFor.kind === 'game' && drawerFor.id === gid ? drawerFor : null;
  const rows = (cur && cur.rows) || [];
  const who = rows.filter((x) => x.name && x.points > 0);
  const total = who.reduce((a, x) => a + x.points, 0);
  const low = who.filter((x) => (x.now_points ?? Infinity) < x.points);
  const list = who.slice(0, 6).map((x) => `${x.name} −${fmt(x.points)}`).join(', ') + (who.length > 6 ? ` 외 ${who.length - 6}명` : '');
  const text = who.length
    ? `${who.length}명에게서 모두 ${pSign(total)} 되돌려요.\n(${list})\n\n학생 게임 기록·통계에서도 빠져요. 목록에 "취소됨"으로 남고, 언제든 복원할 수 있어요.`
      + (low.length ? `\n\n포인트를 이미 써서 모자란 ${low.length}명은 가진 만큼만 되돌려요.` : '')
      + `\n\n※ 이 게임 포인트를 직접 빼 두었다면, 먼저 그 학생 기록에서 "되돌리기"를 눌러 주세요.`
    : '받은 포인트는 없어요. 게임 기록과 통계에서만 빠져요. 언제든 복원할 수 있어요.';
  const ok = await ask({ title: '이 게임을 취소할까요?', icon: 'arrow-back-up', text, ok: '취소하고 되돌리기' });
  if (!ok) return;
  let r;
  try { r = await api('/api/teacher/game/void', { id: gid }); } catch (e) { fail(e); return; }
  const n = (r.reversed || []).filter((x) => x.applied > 0).length;
  const msg = r.applied ? `게임을 취소했어요 · ${n}명에게서 ${pSign(r.applied)} 되돌렸어요` : '게임을 취소했어요';
  toast(msg, 'ok', { label: '취소 되돌리기', run: () => restoreGame(gid, true) });
  if (r.short > 0) toast(`포인트를 이미 쓴 학생이 있어서 ${fmt(r.short)} P는 못 되돌렸어요`, 'err');
  await afterUndo({ kind: 'game', id: gid });
}

async function restoreGame(gid, quick = false) {
  if (!quick) {
    const rows = (drawerFor && drawerFor.id === gid && drawerFor.rows) || [];
    const total = rows.filter((x) => x.name).reduce((a, x) => a + (x.points || 0), 0);
    const ok = await ask({ title: '이 게임을 복원할까요?', icon: 'restore', text: `게임이 다시 학생 기록에 들어가고, 되돌렸던 포인트를 학생들에게 다시 줘요.${total ? `\n(처음 준 포인트는 모두 ${pSign(total)}예요)` : ''}`, ok: '복원하기' });
    if (!ok) return;
  }
  try {
    const r = await api('/api/teacher/game/restore', { id: gid });
    toast(r.applied ? `게임을 복원했어요 · ${pSign(r.applied)} 다시 줬어요` : '게임을 복원했어요', 'ok');
  } catch (e) { fail(e); return; }
  await afterUndo(drawerFor && drawerFor.kind === 'game' && drawerFor.id === gid ? { kind: 'game', id: gid } : null);
}

async function undoPoints(logId) {
  const sid = drawerFor && drawerFor.kind === 'student' ? drawerFor.id : null;
  const row = (drawerFor && drawerFor.log || []).find((l) => l.id === logId);
  if (!sid || !row) return;
  const name = byId(sid)?.name || '';
  const back = -row.delta;
  const ok = await ask({
    title: '이 내역을 되돌릴까요?', icon: 'arrow-back-up',
    text: `${fmtDay(row.at)} "${row.reason || (row.delta > 0 ? '선생님 지급' : '선생님 차감')}" ${pSign(row.delta)}\n\n없던 일로 해요. ${name ? name + ' 학생의 ' : ''}포인트가 ${pSign(back)} 바뀌어요.${back < 0 ? '\n(포인트가 모자라면 가진 만큼만 빼요. 0 아래로는 안 내려가요)' : ''}`,
    ok: '되돌리기',
  });
  if (!ok) return;
  try {
    const r = await api('/api/teacher/points/undo', { logId });
    toast(r.short > 0 ? `${pSign(r.applied)} 되돌렸어요 (포인트가 모자라서 ${fmt(r.short)} P는 못 했어요)` : `되돌렸어요 · ${pSign(r.applied)}`, r.short > 0 ? 'err' : 'ok');
  } catch (e) { fail(e); return; }
  await afterUndo({ kind: 'student', id: sid });
}

/* ================= 결과 카드 (반 단톡방 공유용 그림) ================= */
const RC = { busy: false, file: null, url: '', gid: '' };
async function openResultCard(gid) {
  if (!gid || RC.busy) return;
  RC.busy = true; RC.gid = gid;
  const wrap = $('#rcModal');
  wrap.hidden = false;
  $('#rcStage').innerHTML = `<div class="d-loading"><div class="spin"></div><div>카드를 그리는 중…</div></div>`;
  $('#rcSave').disabled = true; $('#rcShare').disabled = true; $('#rcShare').hidden = true;
  if (RC.url) { URL.revokeObjectURL(RC.url); RC.url = ''; }
  RC.file = null;
  try {
    const r = await api('/api/teacher/game?id=' + encodeURIComponent(gid));
    if (RC.gid !== gid || wrap.hidden) return;
    const g = r.game || {}, rows = r.results || [];
    const listed = S.games.find((x) => x.id === gid) || {};
    const cls = S.classes.find((c) => c.id === (g.class_id || g.classId || listed.class_id)) || curClass();
    const avOf = (x) => x.avatar || byId(x.student_id || x.studentId)?.avatar || null;
    let podium = [...rows].filter((x) => x.rank).sort((a, b) => a.rank - b.rank).slice(0, 3)
      .map((x) => ({ rank: x.rank, name: x.name || '(빠진 학생)', avatar: avOf(x), score: x.score, points: x.points || 0 }));
    const t3 = Array.isArray(g.top3) ? g.top3 : Array.isArray(listed.top3) ? listed.top3 : null;
    if (!podium.length && t3) podium = t3.slice(0, 3).map((x, i) => ({ rank: i + 1, name: x.name, avatar: x.avatar, score: x.score, points: x.points || 0 }));
    else if (t3) podium.forEach((p, i) => { if (!p.avatar && t3[i]?.name === p.name) p.avatar = t3[i].avatar; });
    const cor = rows.reduce((a, x) => a + (x.correct || 0), 0), tot = rows.reduce((a, x) => a + (x.total || 0), 0);
    const given = rows.reduce((a, x) => a + (x.points || 0), 0);
    const { canvas, blob } = await renderResultCard({
      className: cls?.name || '',
      game: { title: g.title || listed.title, at: g.at || listed.at, mode: g.mode || listed.mode, players: g.players ?? listed.players, questions: g.questions ?? listed.questions },
      podium,
      missed: Array.isArray(r.missed) ? r.missed : null,
      stats: { rate: tot ? Math.round((cor / tot) * 100) : null, given },
    });
    if (RC.gid !== gid || wrap.hidden) return;
    const d = new Date(g.at || Date.now());
    const p2 = (n) => String(n).padStart(2, '0');
    const name = `word-race-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.png`; // 한글 파일 이름은 일부 브라우저에서 깨짐
    RC.file = new File([blob], name, { type: 'image/png' });
    RC.url = URL.createObjectURL(blob);
    canvas.className = 'rc-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `${cls?.name || ''} 게임 결과 카드`);
    $('#rcStage').innerHTML = '';
    $('#rcStage').appendChild(canvas);
    $('#rcSave').disabled = false;
    let can = false;
    try { can = !!(navigator.canShare && navigator.canShare({ files: [RC.file] })); } catch { can = false; }
    $('#rcShare').hidden = !can;
    $('#rcShare').disabled = !can;
  } catch (e) {
    if (wrap.hidden) return;
    $('#rcStage').innerHTML = `<div class="d-empty">카드를 만들지 못했어요</div>`;
    fail(e);
  } finally { RC.busy = false; }
}
function closeResultCard() {
  $('#rcModal').hidden = true;
  RC.gid = '';
}
$('#rcX').addEventListener('click', closeResultCard);
$('#rcModal').addEventListener('click', (e) => { if (e.target.id === 'rcModal') closeResultCard(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#rcModal').hidden) closeResultCard(); });
$('#rcSave').addEventListener('click', () => {
  if (!RC.file) return;
  const a = document.createElement('a');
  a.href = RC.url; a.download = RC.file.name;
  document.body.appendChild(a); a.click(); a.remove();
  toast('이미지를 저장했어요', 'ok');
});
$('#rcShare').addEventListener('click', async () => {
  if (!RC.file) return;
  try { await navigator.share({ files: [RC.file], title: '워드 레이스 결과' }); }
  catch (e) { if (e && e.name !== 'AbortError') toast('공유하지 못했어요. 이미지 저장을 눌러 주세요', 'err'); }
});

/* ================= 백업 · 오류 ================= */
async function loadBackups() {
  try {
    const r = await api('/api/teacher/backups');
    S.bk = Array.isArray(r.backups) ? r.backups : []; S.bkMissing = false;
  } catch (e) {
    if (e.status === 404) { S.bk = []; S.bkMissing = true; } else throw e;
  }
}
async function loadErrors(quiet = false) {
  let r;
  try { r = await api('/api/teacher/errors'); }
  catch (e) {
    if (e.status === 404) { S.er = []; S.erMissing = true; return; }
    if (quiet) return;
    throw e;
  }
  S.er = (Array.isArray(r.errors) ? r.errors : []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  S.erMissing = false;
  const dayAgo = Date.now() - 864e5;
  const n = S.er.filter((x) => (x.at || 0) >= dayAgo).reduce((a, x) => a + (Number(x.n) || 1), 0);
  if (n !== S.erRecent) { S.erRecent = n; renderTabs(); }
}
async function renderAdminView(force = false) {
  if (force || !S.bk) $('#bkList').innerHTML = loadingHtml;
  if (force || !S.er) $('#erList').innerHTML = loadingHtml;
  const jobs = [];
  if (force || !S.bk) jobs.push(loadBackups().then(renderBackups).catch((e) => { $('#bkList').innerHTML = ''; fail(e); }));
  else renderBackups();
  if (force || !S.er) jobs.push(loadErrors().then(renderErrors).catch((e) => { $('#erList').innerHTML = ''; fail(e); }));
  else renderErrors();
  await Promise.all(jobs);
}
const notReady = (what) => `<div class="it-note ad-note"><span class="h-ic t-quiz">${icon('alert-circle')}</span><div><b>${what} 기능을 서버에 준비하고 있어요</b><small>조금 뒤 새로 고침을 눌러 주세요.</small></div></div>`;
function fmtSize(b) {
  const n = Number(b) || 0;
  if (n >= 1048576) return (n / 1048576).toFixed(1) + 'MB';
  if (n >= 1024) return Math.round(n / 1024) + 'KB';
  return n + 'B';
}
// 'YYYY-MM-DD' 또는 'before-restore-<시각>'
function bkLabel(date) {
  const s = String(date || '');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return { day: fmtDay(d.getTime()), sub: s, auto: false, t: d.getTime() + 3 * 3600e3 };
  }
  const t = /before-restore-(\d+)/.exec(s);
  if (t) return { day: '되돌리기 전 보관', sub: `${fmtDay(+t[1])} ${fmtTime(+t[1])}`, auto: true, t: +t[1] };
  return { day: s, sub: '', auto: false, t: Date.parse(s) || 0 };
}
function renderBackups() {
  const box = $('#bkList');
  $('#bkNow').disabled = S.bkMissing;
  if (S.bkMissing) { box.innerHTML = notReady('백업'); return; }
  const list = (S.bk || []).slice().sort((a, b) => bkLabel(b.date).t - bkLabel(a.date).t);
  const newest = list.find((b) => !bkLabel(b.date).auto);
  if (!list.length) { box.innerHTML = `<div class="empty-mini"><span class="empty-ic t-pass">${icon('archive')}</span><b>아직 백업이 없어요</b><span>오늘 새벽 3시에 처음 만들어져요. 지금 바로 만들 수도 있어요.</span></div>`; return; }
  box.innerHTML = list.map((b) => {
    const L = bkLabel(b.date);
    return `<div class="bk-row${L.auto ? ' auto' : ''}">
      <span class="bk-ic">${icon(L.auto ? 'restore' : 'calendar')}</span>
      <div class="bk-t"><b>${esc(L.day)}${b === newest ? ' <em class="bk-new">최신</em>' : ''}</b><small>${esc(L.sub)}${L.sub ? ' · ' : ''}${fmtSize(b.size)}</small></div>
      <div class="bk-n"><span>${icon('users')}<b>${fmt(b.students)}</b>명</span><span><i class="coin sm">${icon('point')}</i><b>${fmt(b.points)}</b></span></div>
      <button class="btn xs" data-act="bkRestore" data-date="${esc(b.date)}">${icon('restore')}이날로 되돌리기</button>
    </div>`;
  }).join('');
}
function renderErrors() {
  const box = $('#erList');
  const list = S.er || [];
  const total = list.reduce((a, x) => a + (Number(x.n) || 1), 0);
  $('#erCount').textContent = total ? (total > 999 ? '999+' : String(total)) : '';
  $('#erCopy').disabled = !list.length; $('#erClear').disabled = !list.length;
  if (S.erMissing) { box.innerHTML = notReady('오류 기록'); return; }
  if (!list.length) { box.innerHTML = `<div class="empty-mini"><span class="empty-ic t-pass">${icon('circle-check')}</span><b>오류가 없어요</b><span>모두 잘 돌아가고 있어요.</span></div>`; return; }
  const dayAgo = Date.now() - 864e5;
  box.innerHTML = list.map((x) => `<details class="er-row${(x.at || 0) >= dayAgo ? ' recent' : ''}">
    <summary>
      <span class="er-when">${fmtDay(x.at)}<small>${fmtTime(x.at)}</small></span>
      <span class="er-msg"><b>${esc(x.msg || '(내용 없음)')}</b><small>${x.page ? `<i class="er-page">${esc(x.page)}</i>` : ''}${esc(shortUrl(x.url))}</small></span>
      ${(Number(x.n) || 1) > 1 ? `<span class="er-n">×${fmt(x.n)}</span>` : ''}
      ${icon('chevron-down', 'er-chev')}
    </summary>
    <div class="er-more">${x.stack ? `<pre>${esc(x.stack)}</pre>` : ''}${x.ua ? `<p class="er-ua">${esc(x.ua)}</p>` : ''}${x.url ? `<p class="er-ua">${esc(x.url)}</p>` : ''}</div>
  </details>`).join('');
}
function shortUrl(u) {
  if (!u) return '';
  try { const x = new URL(u, location.origin); return x.pathname + (x.search || ''); } catch { return String(u).slice(0, 80); }
}
function errorsText() {
  const list = S.er || [];
  const lines = [`[말랑 워드 레이스 오류 ${list.length}종 · ${new Date().toLocaleString('ko-KR')} 복사]`];
  for (const x of list) {
    lines.push('', `■ ${new Date(x.at || 0).toLocaleString('ko-KR')}${(Number(x.n) || 1) > 1 ? ` (×${x.n})` : ''} · ${x.page || '?'}`);
    lines.push(`msg: ${x.msg || ''}`);
    if (x.url) lines.push(`url: ${x.url}`);
    if (x.ua) lines.push(`ua: ${x.ua}`);
    if (x.stack) lines.push(String(x.stack).split('\n').slice(0, 12).join('\n'));
  }
  return lines.join('\n');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}
async function backupNow(btn) {
  btn.disabled = true;
  try {
    await api('/api/teacher/backup/now', {});
    toast('지금 상태를 백업했어요', 'ok');
    await loadBackups(); renderBackups();
  } catch (e) { fail(e); } finally { btn.disabled = S.bkMissing; }
}
async function backupRestore(date) {
  const L = bkLabel(date);
  const word = '되돌리기';
  const v = await ask({
    title: `${L.day} 상태로 되돌리기`, icon: 'restore', danger: true, ok: '되돌리기',
    text: `지금의 반 · 학생 명단 · 썸어스 포인트 · 게임 기록 · 보상 신청이 모두 ${L.day}${L.sub && !L.auto ? ` (${L.sub})` : ''} 백업 내용으로 바뀌어요.\n그 뒤에 준 포인트나 새 기록은 사라져요.\n\n안전하게, 바꾸기 직전 지금 상태를 먼저 따로 보관해요 (목록의 "되돌리기 전 보관").\n\n정말 되돌리려면 아래에 "${word}"라고 써 주세요.`,
    fields: [{ label: '확인', placeholder: word, max: 10 }],
    validate: ([x]) => (x === word ? '' : `"${word}"라고 똑같이 써 주세요`),
  });
  if (!v) return;
  try {
    await api('/api/teacher/backup/restore', { date });
    toast(`${L.day} 상태로 되돌렸어요`, 'ok');
    S.gamesFor = null; S.rw = null; S.it = null;
    await load();
    await loadBackups();
    render();
  } catch (e) { fail(e); }
}

/* ================= 동작 ================= */
const byId = (id) => S.students.find((s) => s.id === id);

async function givePoints(ids, delta, reason, anchors = []) {
  if (!ids.length || !delta) return false;
  // 바로 보이게 먼저 바꾸고, 실패하면 되돌린다
  for (const id of ids) { const s = byId(id); if (s) s.points += delta; }
  if (S.view === 'roster') { renderRoster(); renderHead(); }
  for (const id of ids) {
    const n = $(`#rosterBody tr[data-id="${CSS.escape(id)}"] .pts-n`);
    bump(n);
  }
  anchors.forEach((a) => flyUp(a, delta));
  try {
    await api('/api/teacher/points', { ids, delta, reason: reason || undefined });
    return true;
  } catch (e) {
    for (const id of ids) { const s = byId(id); if (s) s.points -= delta; }
    if (S.view === 'roster' && !$('#app').hidden) { renderRoster(); renderHead(); }
    fail(e);
    return false;
  }
}

async function refresh() { try { await load(); render(); } catch (e) { fail(e); } }

async function newClass() {
  const v = await ask({ title: '＋ 새 반 만들기', fields: [{ label: '반 이름', placeholder: '예: 중2 A반', max: 30 }], ok: '만들기', validate: ([n]) => (n ? '' : '반 이름을 써 주세요') });
  if (!v) return;
  await createClass(v[0]);
}
async function createClass(name) {
  try {
    const r = await api('/api/teacher/class', { name });
    S.cur = r.id; S.view = 'roster'; S.sel.clear();
    await load(); render();
    toast(`"${name}" 반을 만들었어요`, 'ok');
    setTimeout(() => $('#addLines')?.focus(), 60);
  } catch (e) { fail(e); }
}

async function editStudent(id) {
  const s = byId(id);
  if (!s) return;
  const v = await ask({
    title: '학생 고치기', icon: 'pencil', ok: '저장',
    fields: [{ label: '번호', value: s.num, inputmode: 'numeric', max: 12 }, { label: '이름', value: s.name, max: 12 }],
    validate: ([n, nm]) => (!n ? '번호를 써 주세요' : !nm ? '이름을 써 주세요' : classStudents(s.classId).some((x) => x.id !== s.id && String(x.num) === n) ? '이미 있는 번호예요' : ''),
  });
  if (!v) return;
  try {
    await api('/api/teacher/student', { id, num: v[0], name: v[1] });
    toast('고쳤어요', 'ok');
    await refresh();
    if (drawerFor?.id === id) openStudent(id);
  } catch (e) { fail(e); }
}
async function resetPin(id) {
  const s = byId(id);
  if (!s) return;
  const ok = await ask({ title: `${s.name} 비밀번호 초기화`, icon: 'key', text: '지금 쓰던 비밀번호가 지워져요.\n학생이 다음에 들어올 때 새 비밀번호 4자리를 정해요.', ok: '초기화', danger: true });
  if (!ok) return;
  try {
    await api('/api/teacher/student', { id, resetPin: true });
    toast(`${s.name} 비밀번호를 초기화했어요`, 'ok');
    await refresh();
    if (drawerFor?.id === id) openStudent(id);
  } catch (e) { fail(e); }
}
async function removeStudent(id) {
  const s = byId(id);
  if (!s) return;
  const ok = await ask({ title: `${s.name} 명단에서 빼기`, icon: 'trash', text: '명단과 포인트 표에서 사라져요.\n같은 번호로 다시 추가하면 포인트·기록이 그대로 돌아와요.', ok: '빼기', danger: true });
  if (!ok) return;
  try {
    await api('/api/teacher/student', { id, remove: true });
    S.sel.delete(id);
    if (drawerFor?.id === id) closeDrawer();
    toast(`${s.name} 학생을 뺐어요`, 'ok');
    await refresh();
  } catch (e) { fail(e); }
}

async function exportCsv() {
  const c = curClass();
  if (!c) return;
  try {
    const res = await api('/api/teacher/export?classId=' + encodeURIComponent(c.id), null, { raw: true });
    const blob = await res.blob();
    const d = new Date();
    const name = `썸어스포인트_${c.name.replace(/[\\/:*?"<>|\s]+/g, '_')}_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.csv`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('CSV 파일을 내려받았어요', 'ok');
  } catch (e) { fail(e); }
}

async function changePassword() {
  const v = await ask({
    title: '비밀번호 바꾸기', icon: 'lock', text: '바꾸면 다른 컴퓨터(빔 화면 포함)는 다시 로그인해야 해요.', ok: '바꾸기',
    fields: [{ label: '새 비밀번호', type: 'password', placeholder: '4자 이상', max: 64 }, { label: '한 번 더', type: 'password', placeholder: '같은 비밀번호', max: 64 }],
    validate: ([a, b]) => (a.length < 4 ? '비밀번호는 4자 이상이에요' : a !== b ? '두 비밀번호가 달라요' : ''),
  });
  if (!v) return;
  try {
    const r = await api('/api/teacher/password', { password: v[0] });
    S.token = r.token; lsSet(KEY, r.token);
    toast('비밀번호를 바꿨어요', 'ok');
  } catch (e) { fail(e); }
}

async function logout() {
  const ok = await ask({ title: '로그아웃할까요?', icon: 'logout', text: '이 컴퓨터의 빔 화면도 함께 로그아웃돼요.', ok: '로그아웃' });
  if (!ok) return;
  lsDel(KEY); S.token = '';
  toast('로그아웃했어요');
  showLogin();
}


/* ================= 보상 신청 ================= */
const RSTATUS = { pending: ['wait', '대기'], approved: ['ok', '승인'], rejected: ['no', '반려'], cancelled: ['off', '취소'] };
const GONE_KEY = 'wr.teacher.tierGone';
const goneTiers = () => { try { return new Set(JSON.parse(lsGet(GONE_KEY) || '[]')); } catch { return new Set(); } };
const wonTxt = (n) => fmt(n) + '원';

function renderBadge() {
  const n = S.pending || 0;
  const b = $('#rwBadge');
  b.classList.toggle('hot', n > 0);
  $('#rwBadgeN').textContent = n;
  b.title = n ? `확인을 기다리는 보상 신청 ${n}개` : '학생 보상 신청 보기';
  document.title = (n ? `(${n}) ` : '') + '썸어스 명단 · 포인트 — 말랑 워드 레이스';
}

function openPage(page) {
  closeDrawer();
  S.page = page;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function openRewards() {
  closeDrawer();
  S.page = 'rewards';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function loadRewards() {
  const r = await api('/api/teacher/rewards');
  S.rw = r;
  S.pending = r.pending || 0;
  renderBadge();
  if (!S.tierDirty) S.tierEdit = null; // 편집 중이 아니면 서버 것으로
  return r;
}

async function renderRewardsView(force = false) {
  if (force || !S.rw) {
    if (!S.rw) $('#rwPend').innerHTML = `<div class="d-loading">${'<div class="spin"></div>'}<div>불러오는 중…</div></div>`;
    try { await loadRewards(); } catch (e) { fail(e); return; }
    renderTabs();
    if (force) toast('새로 불러왔어요', 'ok');
  }
  if (S.page !== 'rewards') return;
  renderPending();
  renderRwList();
  if (!S.tierEdit) renderTiers();
}

function stuOf(r) {
  const st = r.student || {};
  const full = S.students.find((x) => x.id === st.id);
  return { ...st, avatar: full?.avatar || null, name: st.name || '(빠진 학생)' };
}

function renderPending() {
  const list = (S.rw?.requests || []).filter((r) => r.status === 'pending').sort((a, b) => a.created - b.created);
  $('#rwPendN').textContent = list.length ? list.length : '';
  const n = (S.rw?.requests || []);
  const approved = n.filter((r) => r.status === 'approved');
  $('#rwStats').innerHTML = `
    <span class="stat">${icon('hourglass')} 대기 <b>${list.length}</b></span>
    <span class="stat">${icon('circle-check')} 승인 <b>${approved.length}</b></span>
    <span class="stat">${icon('package')} 아직 안 준 보상 <b>${approved.filter((r) => !r.delivered).length}</b></span>
    <span class="stat"><span class="coin sm">${icon('point')}</span> 지금까지 쓴 포인트 <b>${fmt(approved.reduce((a, r) => a + (r.deducted || 0), 0))}</b></span>`;
  if (!list.length) {
    $('#rwPend').innerHTML = `<div class="rq-none card"><span class="empty-ic t-pass">${icon('circle-check')}</span><div><b>기다리는 신청이 없어요</b><small>새 신청이 오면 "띵동" 소리와 함께 여기에 나타나요.</small></div></div>`;
    return;
  }
  $('#rwPend').innerHTML = list.map((r) => {
    const st = stuOf(r);
    const pts = st.points ?? 0;
    const after = pts - r.tierPoints;
    return `<div class="card rq" data-rq="${esc(r.id)}">
      <div class="rq-head">${avatar(st)}<div class="rq-who"><b>${esc(st.name)}</b><span>${esc(st.className || '')}${st.num ? ` · ${esc(st.num)}번` : ''}</span></div>
        <span class="rq-time" title="${new Date(r.created).toLocaleString('ko-KR')}">${fmtDay(r.created)} ${fmtTime(r.created)}</span></div>
      <div class="rq-tier"><span class="rq-tp">${fmt(r.tierPoints)}P</span><span>${esc(r.tierName)}</span></div>
      <div class="rq-text">${esc(r.text)}</div>
      <div class="rq-won">${r.won ? `예상 <b>${wonTxt(r.won)}</b>` : '<span class="dim">예상 금액 안 씀</span>'}${r.maxWon ? ` <span class="dim">/ ${wonTxt(r.maxWon)}까지</span>` : ''}</div>
      <div class="rq-foot">
        <div class="rq-pts">지금 <b>${fmt(pts)}</b>P <span class="dim">→</span> 승인 후 <b class="rq-after${after < 0 ? ' neg' : ''}">${fmt(after)}</b>P</div>
        <label class="rq-ded"><span>차감</span><input type="number" inputmode="numeric" min="0" step="10" value="${r.tierPoints}" data-ded="${pts}" aria-label="차감할 포인트"><i>P</i></label>
      </div>
      <div class="rq-act">
        <button class="btn xs danger-t" data-ract="reject">${icon('x')}반려</button>
        <button class="btn mint sm" data-ract="approve"${after < 0 ? ' disabled' : ''}>${icon('check')}승인 · 포인트 차감</button>
      </div>
    </div>`;
  }).join('');
}

function renderRwList() {
  const all = S.rw?.requests || [];
  const f = S.rwFilter;
  $$('#rwFilter button').forEach((b) => {
    b.classList.toggle('on', b.dataset.rfilter === f);
    const k = b.dataset.rfilter;
    const c = k === 'all' ? all.length : all.filter((r) => r.status === k).length;
    b.innerHTML = `${{ all: '전체', pending: '대기', approved: '승인', rejected: '반려' }[k]} <small>${c}</small>`;
  });
  const list = f === 'all' ? all : all.filter((r) => r.status === f);
  const sorted = [...list].sort((a, b) => (b.decided || b.created) - (a.decided || a.created));
  $('#rwEmpty').hidden = sorted.length > 0;
  $('#rwTable thead').hidden = sorted.length === 0;
  $('#rwEmpty').querySelector('b').textContent = all.length ? '이 조건의 신청이 없어요' : '아직 신청이 없어요';
  $('#rwBody').innerHTML = sorted.map((r) => {
    const st = stuOf(r);
    const [cls, label] = RSTATUS[r.status] || ['off', r.status];
    const at = r.decided || r.created;
    return `<tr data-rid="${esc(r.id)}">
      <td><div class="g-date">${fmtDay(at)}<small>${fmtTime(at)}</small></div></td>
      <td><div class="rw-who">${avatar(st)}<div><b>${esc(st.name)}</b><small>${esc(st.className || '')}${st.num ? ` · ${esc(st.num)}번` : ''}</small></div></div></td>
      <td><div class="rw-what"><b>${esc(r.text)}</b><small><span class="rq-tp sm">${fmt(r.tierPoints)}P</span>${esc(r.tierName)}${r.won ? ` · ${wonTxt(r.won)}` : ''}</small></div></td>
      <td><span class="rst ${cls}">${label}</span>${r.reason ? `<div class="rw-reason" title="${esc(r.reason)}">${esc(r.reason)}</div>` : ''}</td>
      <td class="r">${r.status === 'approved' ? `<span class="minus-n">−${fmt(r.deducted)}</span>` : '<span class="dim">—</span>'}</td>
      <td>${r.status === 'approved' ? `<button class="dlv${r.delivered ? ' on' : ''}" data-ract="deliver" aria-pressed="${r.delivered}">${r.delivered ? icon('check') + '받음' : '아직'}</button>` : '<span class="dim">—</span>'}</td>
    </tr>`;
  }).join('');
}

async function rewardAction(t) {
  const act = t.dataset.ract;
  if (act === 'tierToggle' || act === 'tierDel') { tierRowAction(t); return; }
  const id = t.closest('[data-rq]')?.dataset.rq || t.closest('[data-rid]')?.dataset.rid;
  const r = (S.rw?.requests || []).find((x) => x.id === id);
  if (!r) return;
  const st = stuOf(r);
  if (act === 'deliver') {
    const want = !r.delivered;
    r.delivered = want; renderRwList(); renderPending();
    try {
      await api('/api/teacher/reward/deliver', { id, delivered: want });
      toast(want ? `${st.name}에게 줬다고 표시했어요` : '"아직"으로 바꿨어요', 'ok');
    } catch (e) { r.delivered = !want; renderRwList(); fail(e); }
    return;
  }
  const card = t.closest('.rq');
  const body = { id, action: act };
  if (act === 'approve') {
    const v = Math.round(Number(card.querySelector('[data-ded]').value));
    if (!Number.isFinite(v) || v < 0) { toast('차감할 포인트를 0 이상으로 써 주세요', 'err'); return; }
    if (v > (st.points ?? 0)) { toast(`${st.name} 포인트가 모자라요 (지금 ${fmt(st.points)}P)`, 'err'); return; }
    body.points = v;
  } else {
    const v = await ask({
      title: `반려할까요?`, text: `${st.name} · ${r.tierName}\n"${r.text}"`, ok: '반려', danger: true,
      fields: [{ label: '사유 (학생 화면에 보여요, 안 써도 돼요)', placeholder: '예: 이번 달은 이미 받았어요', max: 80 }],
    });
    if (!v) return;
    body.reason = v[0];
  }
  card?.classList.add('busy');
  card?.querySelectorAll('button, input').forEach((b) => { b.disabled = true; });
  try {
    await api('/api/teacher/reward/decide', body);
    toast(act === 'approve' ? `${st.name} 보상 승인 · −${fmt(body.points)}P` : `${st.name} 신청을 반려했어요`, 'ok');
  } catch (e) { fail(e); }
  // 포인트가 바뀌었으니 명단도 새로
  try { await Promise.all([loadRewards(), load()]); } catch (e) { fail(e); }
  render();
}

/* ---------- 보상표 편집 ---------- */
function renderTiers() {
  if (!S.tierEdit) {
    const gone = goneTiers();
    S.tierEdit = (S.rw?.tiers || []).filter((t) => !gone.has(t.id)).map((t) => ({ id: t.id, points: t.points, name: t.name, maxWon: t.maxWon || 0, note: t.note || '', active: !!t.active }));
    S.tierDirty = false; S.tierDeleted = [];
  }
  $('#tierDirty').hidden = !S.tierDirty;
  $('#tierSave').disabled = !S.tierDirty;
  $('#tierRows').innerHTML = S.tierEdit.length ? S.tierEdit.map((t, i) => `
    <div class="trow${t.active ? '' : ' off'}" data-ti="${i}">
      <div class="trow-1">
        <label class="tin pts" title="필요 포인트"><input data-tf="points" type="number" inputmode="numeric" min="1" step="50" value="${t.points || ''}" placeholder="300"><i>P</i></label>
        <input class="tin name" data-tf="name" maxlength="40" value="${esc(t.name)}" placeholder="보상 이름 (예: 마라탕, 엽떡)">
        <button class="sw${t.active ? ' on' : ''}" data-ract="tierToggle" role="switch" aria-checked="${t.active}" title="${t.active ? '학생에게 보여요' : '숨겨져 있어요'}"><i></i></button>
        <button class="ib del" data-ract="tierDel" title="이 단계 지우기" aria-label="이 단계 지우기">${icon('trash')}</button>
      </div>
      <div class="trow-2">
        <label class="tin won" title="금액 상한 (0 = 제한 없음)"><span>상한</span><input data-tf="maxWon" type="number" inputmode="numeric" min="0" step="1000" value="${t.maxWon || 0}"><i>원</i></label>
        <input class="tin note" data-tf="note" maxlength="80" value="${esc(t.note)}" placeholder="메모 (예: 한 달에 한 번)">
      </div>
    </div>`).join('') : '<div class="d-empty">단계가 없어요. ＋ 단계 추가를 눌러 주세요</div>';
}
function tierMark() { S.tierDirty = true; $('#tierDirty').hidden = false; $('#tierSave').disabled = false; }
function tierAdd() {
  if (!S.tierEdit) renderTiers();
  const last = S.tierEdit[S.tierEdit.length - 1];
  S.tierEdit.push({ points: last ? last.points + 500 : 300, name: '', maxWon: 0, note: '', active: true });
  tierMark(); renderTiers();
  const rows = $$('#tierRows .trow');
  rows[rows.length - 1]?.querySelector('[data-tf="name"]').focus();
}
function tierRowAction(t) {
  const i = Number(t.closest('[data-ti]')?.dataset.ti);
  const row = S.tierEdit?.[i];
  if (!row) return;
  if (t.dataset.ract === 'tierToggle') row.active = !row.active;
  else { if (row.id) S.tierDeleted.push(row.id); S.tierEdit.splice(i, 1); }
  tierMark(); renderTiers();
}
$('#tierRows').addEventListener('input', (e) => {
  const f = e.target.dataset.tf;
  const i = Number(e.target.closest('[data-ti]')?.dataset.ti);
  if (!f || !S.tierEdit?.[i]) return;
  const v = e.target.value;
  S.tierEdit[i][f] = f === 'points' || f === 'maxWon' ? Math.max(0, Math.round(Number(v)) || 0) : v;
  e.target.classList.remove('bad');
  tierMark();
});
async function tierSave() {
  const list = S.tierEdit || [];
  const rows = $$('#tierRows .trow');
  let bad = -1;
  list.forEach((t, i) => {
    const nm = String(t.name).trim();
    if (!nm) { rows[i]?.querySelector('[data-tf="name"]').classList.add('bad'); if (bad < 0) bad = i; }
    if (!(t.points >= 1)) { rows[i]?.querySelector('[data-tf="points"]').classList.add('bad'); if (bad < 0) bad = i; }
  });
  if (bad >= 0) { toast('이름과 필요 포인트(1 이상)를 채워 주세요', 'err'); rows[bad]?.querySelector('.bad')?.focus(); return; }
  if (!list.some((t) => t.active)) { toast('학생에게 보일 단계가 하나는 있어야 해요', 'err'); return; }
  const btn = $('#tierSave'); btn.disabled = true;
  try {
    const r = await api('/api/teacher/tiers', { tiers: list.map((t) => ({ ...(t.id ? { id: t.id } : {}), points: t.points, name: String(t.name).trim(), maxWon: t.maxWon || 0, note: String(t.note).trim(), active: t.active })) });
    // 지운 단계는 서버에서 "숨김"으로 남는다 → 이 화면에서도 안 보이게 기억
    if (S.tierDeleted.length) { const g = goneTiers(); S.tierDeleted.forEach((id) => g.add(id)); lsSet(GONE_KEY, JSON.stringify([...g])); }
    if (S.rw) S.rw.tiers = r.tiers || S.rw.tiers;
    S.tierEdit = null; S.tierDirty = false;
    renderTiers();
    toast('보상표를 저장했어요', 'ok');
  } catch (e) { btn.disabled = false; fail(e); }
}

// 차감 포인트를 바꾸면 "승인 후" 숫자도 바로
$('#rwPend').addEventListener('input', (e) => {
  const inp = e.target.closest('[data-ded]');
  if (!inp) return;
  const card = inp.closest('.rq');
  const after = Number(inp.dataset.ded) - (Math.round(Number(inp.value)) || 0);
  const el = card.querySelector('.rq-after');
  el.textContent = fmt(after); el.classList.toggle('neg', after < 0);
  card.querySelector('[data-ract="approve"]').disabled = after < 0 || inp.value === '' || Number(inp.value) < 0;
});
$('#rwPend').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.closest('[data-ded]')) { e.preventDefault(); e.target.closest('.rq').querySelector('[data-ract="approve"]').click(); }
});

/* ---------- 새 신청 알림 (20초마다, 화면이 보일 때만) ---------- */
const POLL_MS = 20000;
function notePending(n) {
  const prev = S.pending;
  S.pending = n;
  if (!$('#rwBadge')) return;
  renderBadge();
  if (prev == null || n === prev) return;
  if (!$('#tabs').hidden) renderTabs();
  if (n > prev) onNewRequest();
  else if (S.page === 'rewards') loadRewards().then(() => renderRewardsView()).catch(fail);
}
async function onNewRequest() {
  chime();
  let r = null;
  try { r = await loadRewards(); } catch { /* 배지만 */ }
  if (S.page === 'rewards' && r) renderRewardsView();
  const newest = (r?.requests || []).filter((x) => x.status === 'pending').sort((a, b) => b.created - a.created)[0];
  const who = newest ? `${newest.student?.name || ''} · ${newest.tierName}` : '';
  toast(`보상 신청이 들어왔어요${who ? ' · ' + who : ''}`, 'gift');
  bump($('#rwBadge'));
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const nt = new Notification('보상 신청이 들어왔어요', { body: newest ? `${newest.student?.name || ''} · ${newest.tierName} — ${newest.text}` : '', tag: 'wr-reward', renotify: true });
      nt.onclick = () => { window.focus(); openRewards(); nt.close(); };
    } catch { /* 일부 브라우저는 페이지에서 직접 못 띄움 */ }
  }
}
async function poll() {
  if (document.hidden || !S.token || $('#app').hidden) return;
  try {
    const st = await api('/api/teacher/state');
    notePending(st.pendingRewards || 0);
  } catch { /* 다음 번에 */ }
}
setInterval(poll, POLL_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
window.wrRewardPoll = poll; // 테스트·디버그용

/* 띵동 (WebAudio) */
let actx = null;
function audioCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!actx) { try { actx = new AC(); } catch { return null; } }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
document.addEventListener('pointerdown', () => audioCtx(), { once: true });
function chime() {
  const ctx = audioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  const out = ctx.createGain(); out.gain.value = 0.22; out.connect(ctx.destination);
  [[1318.5, 0], [1046.5, 0.24]].forEach(([f, dt]) => {
    [[f, 1], [f * 2, 0.18], [f * 3, 0.06]].forEach(([hz, v]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t0 + dt);
      g.gain.exponentialRampToValueAtTime(v, t0 + dt + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 1.1);
      o.connect(g); g.connect(out);
      o.start(t0 + dt); o.stop(t0 + dt + 1.15);
    });
  });
}

/* 알림 켜기 */
function renderNotifyBtn() {
  const b = $('#notifyBtn');
  if (!('Notification' in window)) { b.hidden = true; return; }
  const p = Notification.permission;
  b.hidden = p === 'granted';
  b.innerHTML = p === 'denied' ? `${icon('bell-off')}<span>알림 막힘</span>` : `${icon('bell')}<span>알림 켜기</span>`;
  b.title = p === 'denied' ? '브라우저 주소창 왼쪽 자물쇠 → 알림 "허용"으로 바꿔 주세요' : '새 보상 신청이 오면 컴퓨터 알림으로 알려 줘요';
}
$('#notifyBtn').addEventListener('click', async () => {
  audioCtx();
  if (Notification.permission === 'denied') { toast('주소창 왼쪽 자물쇠에서 알림을 "허용"으로 바꿔 주세요', 'err'); return; }
  let p = 'default';
  try { p = await Notification.requestPermission(); } catch { /* */ }
  renderNotifyBtn();
  if (p === 'granted') { chime(); toast('알림을 켰어요. 새 신청이 오면 "띵동" 알려 드려요', 'ok'); }
  else toast('알림이 꺼져 있어요. 소리와 배지로만 알려 드려요');
});
renderNotifyBtn();

/* ================= 캐릭터 아이템 (잠금 해제 규칙) ================= */
// 아이템은 SUMUS 포인트로 사지 않는다. 무료 / 기록 조건(게임 참여·1등·연속 정답…) / 없음(못 풂)
const SLOT_ICON = {
  hat: 'crown', face: 'mood-smile', outfit: 'shirt', hand: 'hand-stop', fx: 'sparkles', eyes: 'eye', mouth: 'mood-happy', pattern: 'palette',
  back: 'backpack', shoes: 'paw', pet: 'paw', plate: 'id', title: 'bookmark', dance: 'confetti',
};
const GROUP_ICON = { head: 'mood-smile', body: 'shirt', item: 'backpack', name: 'id', move: 'confetti' };
const GROUP_NOTE = { name: '빔 화면·폰에서 이름 옆에 보여요', move: '빔 화면 시상대에서 1등이 춰요' };
const DANCE_ICON = { v: 'star', bow: 'mood-happy', jump: 'arrow-big-up', spin: 'rotate', hearts: 'heart', groove: 'music', flip: 'refresh' };
// 묶음(얼굴/몸/소품/이름/세리머니) + 묶음에 없는 칸은 '기타'로
const ITEM_GROUPS = (() => {
  const seen = new Set(SLOT_GROUPS.flatMap((g) => g.slots));
  const rest = Object.keys(ITEM_SLOTS).filter((k) => !seen.has(k));
  return [...SLOT_GROUPS, ...(rest.length ? [{ id: 'etc', name: '기타', slots: rest }] : [])].map((g) => ({ ...g, slots: g.slots.filter((k) => ITEM_SLOTS[k]) }));
})();
const statUnit = (st) => (st === 'days' ? '일' : st === 'correct' ? '개' : '번');
const THUMB = new Map(); // 'slot:id' → dataURL ('' = 그림 없음 → 이름으로)
const itemsFrom = (rules, free) => ({
  rules: new Map((Array.isArray(rules) ? rules : []).filter((r) => r && r.item && STATS[r.stat]).map((r) => [r.item, { stat: r.stat, n: Math.max(1, Math.round(Number(r.n)) || 1) }])),
  free: new Set(Array.isArray(free) ? free : []),
});
const itemsJson = (it) => JSON.stringify({ r: [...it.rules].filter(([k]) => !it.free.has(k)).sort(), f: [...it.free].sort() });

async function loadItems() {
  S.itMissing = false;
  try {
    const r = await api('/api/teacher/item-rules');
    S.it = itemsFrom(r.rules ?? DEFAULT_RULES, r.free ?? FREE_ITEMS);
  } catch (e) {
    if (e.status !== 404 && e.status !== 405 && e.status !== 501) throw e;
    // 서버 쪽이 아직 준비 중 → 기본값을 미리 보여 주고 저장은 막는다
    S.itMissing = true;
    S.it = itemsFrom(DEFAULT_RULES, FREE_ITEMS);
  }
  S.itSaved = itemsJson(S.it);
  S.itPrev = new Map();
  S.itDirty = false;
}

async function renderItemsView(force = false) {
  if (force || !S.it) {
    if (!S.it) $('#itSlots').innerHTML = `<div class="card">${loadingHtml}</div>`;
    try { await loadItems(); } catch (e) { $('#itSlots').innerHTML = ''; fail(e); return; }
    if (force && !S.itMissing) toast('새로 불러왔어요', 'ok');
  }
  if (S.page !== 'items') return;
  renderItems();
}

const itemMode = (key) => (S.it.free.has(key) ? 'free' : S.it.rules.has(key) ? 'rule' : 'none');
const slotItems = (slot) => ITEM_SLOTS[slot].filter((i) => i.id !== 'none');

function renderItemsHead() {
  let nf = 0, nr = 0, nn = 0;
  for (const slot of Object.keys(ITEM_SLOTS)) for (const i of slotItems(slot)) { const m = itemMode(`${slot}:${i.id}`); m === 'free' ? nf++ : m === 'rule' ? nr++ : nn++; }
  $('#itStats').innerHTML = `
    <span class="stat"><i class="lgd free"></i>무료 <b>${nf}</b></span>
    <span class="stat"><i class="lgd rule"></i>조건 <b>${nr}</b></span>
    <span class="stat"><i class="lgd none"></i>없음 <b>${nn}</b></span>`;
  S.itDirty = !!S.it && itemsJson(S.it) !== S.itSaved;
  $('#itDirty').hidden = !S.itDirty;
  $('#itSave').disabled = !S.itDirty || S.itMissing;
  const note = $('#itNote');
  note.hidden = !S.itMissing;
  if (S.itMissing) note.innerHTML = `<span class="h-ic t-quiz">${icon('alert-circle')}</span><div><b>아이템 규칙 저장 기능을 서버에 준비하고 있어요</b><small>지금은 기본 규칙을 미리 보여 드려요. 잠시 뒤 다시 불러오면 바꾸고 저장할 수 있어요.</small></div><button class="btn xs" data-act="itRetry">${icon('refresh')}다시 불러오기</button>`;
}

function itemRow(slot, i) {
  const key = `${slot}:${i.id}`, m = itemMode(key), r = S.it.rules.get(key);
  const flat = !SLOTS_3D.includes(slot);
  const th = flat ? null : THUMB.get(key);
  const thHtml = slot === 'plate' ? `<span class="it-th wide">${plateHtml('홍길동', { plate: i.id }, { size: 'sm', titlePos: 'none' })}</span>`
    : slot === 'title' ? `<span class="it-th wide">${titleHtml(i.id, { size: 'sm' })}</span>`
      : slot === 'dance' ? `<span class="it-th"><span class="it-dance">${icon(DANCE_ICON[i.id] || 'confetti')}</span></span>`
        : flat ? `<span class="it-th"><span class="it-ph">${esc(i.name)}</span></span>`
          : `<span class="it-th"${th === undefined ? ` data-th="${esc(key)}"` : ''}>${th ? `<img src="${th}" alt="">` : `<span class="it-ph">${esc(i.name)}</span>`}</span>`;
  const desc = m === 'free' ? '처음부터 누구나' : m === 'rule' ? `${ruleLabel(r)} 하면 풀려요` : '학생이 풀 수 없어요';
  return `<div class="it-row m-${m}" data-key="${esc(key)}">
    ${thHtml}
    <div class="it-main">
      <div class="it-nm"><b>${esc(i.name)}</b><small>${m === 'rule' ? icon('lock-open') : m === 'none' ? icon('ban') : icon('check')}${esc(desc)}</small></div>
      <div class="it-ctl">
        <div class="seg it-seg" role="radiogroup" aria-label="${esc(i.name)} 푸는 방법">
          ${[['free', '무료'], ['rule', '조건'], ['none', '없음']].map(([k, t]) => `<button type="button" role="radio" aria-checked="${m === k}" data-imode="${k}" class="${m === k ? 'on' : ''}">${t}</button>`).join('')}
        </div>
        ${m === 'rule' ? `<div class="it-rule">
          <select data-if="stat" aria-label="어떤 기록">${Object.entries(STATS).map(([k, v]) => `<option value="${k}"${k === r.stat ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
          <label class="it-n"><input data-if="n" type="number" inputmode="numeric" min="1" max="9999" value="${r.n}" aria-label="몇 번"><i>${statUnit(r.stat)}</i></label>
        </div>` : ''}
      </div>
    </div>
  </div>`;
}

function renderItems() {
  renderItemsHead();
  $('#itSlots').innerHTML = `<nav class="it-jump">${ITEM_GROUPS.map((g) => `<a href="#itg-${g.id}" class="chip">${icon(GROUP_ICON[g.id] || 'star')}${esc(g.name)}</a>`).join('')}</nav>`
    + ITEM_GROUPS.map((g) => {
      const n = g.slots.reduce((a, k) => a + slotItems(k).length, 0);
      return `<section class="it-group" id="itg-${g.id}">
      <h2 class="it-gh"><span class="h-ic t-pink">${icon(GROUP_ICON[g.id] || 'star')}</span>${esc(g.name)}<small>${g.slots.map((k) => esc(SLOT_NAMES[k] || k)).join(' · ')} · ${n}개</small>${GROUP_NOTE[g.id] ? `<em>${esc(GROUP_NOTE[g.id])}</em>` : ''}</h2>
      ${g.slots.map((slot) => {
        const items = slotItems(slot);
        return `<section class="card it-slot" data-slot="${slot}">
        <h3 class="it-h"><span class="h-ic t-gram">${icon(SLOT_ICON[slot] || 'star')}</span>${esc(SLOT_NAMES[slot] || slot)}<small>${items.length}개</small></h3>
        <div class="it-grid">${items.map((i) => itemRow(slot, i)).join('')}</div>
      </section>`;
      }).join('')}
    </section>`;
    }).join('');
  hydrateThumbs();
}
function rerenderRow(key) {
  const el = $(`#itSlots .it-row[data-key="${CSS.escape(key)}"]`);
  const [slot, id] = key.split(':');
  const i = ITEM_SLOTS[slot]?.find((x) => x.id === id);
  if (el && i) el.outerHTML = itemRow(slot, i);
  renderItemsHead();
}

// 아이템 썸네일: clay.itemThumb(slot, id, 64) 가 있으면 그림, 없으면 이름만
async function hydrateThumbs() {
  const els = $$('#itSlots [data-th]');
  if (!els.length) return;
  if (!AV.clay) AV.clay = import('/shared/clay.js').catch((e) => { console.warn('clay.js 못 불러옴', e); return null; });
  const clay = await AV.clay;
  for (const el of els) {
    const key = el.dataset.th;
    if (THUMB.has(key)) continue;
    let url = '';
    if (typeof clay?.itemThumb === 'function') {
      const [slot, id] = key.split(':');
      try { url = (await Promise.resolve(clay.itemThumb(slot, id, 64))) || ''; } catch (e) { console.warn('itemThumb', key, e); }
    }
    THUMB.set(key, url);
    for (const x of $$(`#itSlots [data-th="${CSS.escape(key)}"]`)) {
      x.removeAttribute('data-th');
      if (url) x.innerHTML = `<img src="${url}" alt="">`;
    }
  }
}

$('#itSlots').addEventListener('click', (e) => {
  const b = e.target.closest('[data-imode]');
  if (!b || !S.it) return;
  const key = b.closest('[data-key]').dataset.key, want = b.dataset.imode, cur = itemMode(key);
  if (want === cur) return;
  const it = S.it;
  if (it.rules.has(key)) S.itPrev.set(key, it.rules.get(key));
  it.free.delete(key); it.rules.delete(key);
  if (want === 'free') it.free.add(key);
  if (want === 'rule') {
    const def = DEFAULT_RULES.find((r) => r.item === key);
    it.rules.set(key, { ...(S.itPrev.get(key) || (def ? { stat: def.stat, n: def.n } : { stat: 'games', n: 5 })) });
  }
  rerenderRow(key);
  if (want === 'rule') $(`#itSlots .it-row[data-key="${CSS.escape(key)}"] [data-if="n"]`)?.focus();
});
$('#itSlots').addEventListener('change', (e) => {
  const f = e.target.dataset.if;
  if (f !== 'stat' || !S.it) return;
  const key = e.target.closest('[data-key]').dataset.key, r = S.it.rules.get(key);
  if (!r) return;
  r.stat = e.target.value;
  rerenderRow(key);
});
$('#itSlots').addEventListener('input', (e) => {
  if (e.target.dataset.if !== 'n' || !S.it) return;
  const row = e.target.closest('[data-key]'), r = S.it.rules.get(row.dataset.key);
  if (!r) return;
  const v = Math.round(Number(e.target.value));
  e.target.classList.toggle('bad', !(v >= 1 && v <= 9999));
  if (!(v >= 1)) return;
  r.n = Math.min(9999, v);
  const sm = row.querySelector('.it-nm small');
  if (sm) sm.innerHTML = `${icon('lock-open')}${esc(ruleLabel(r))} 하면 풀려요`;
  renderItemsHead();
});

async function itemsReset() {
  if (!S.it) return;
  const ok = await ask({ title: '기본값으로 되돌릴까요?', icon: 'arrow-back-up', text: '무료 아이템과 조건이 처음 정해 둔 값으로 바뀌어요.\n저장을 눌러야 학생들에게 적용돼요.', ok: '되돌리기' });
  if (!ok) return;
  S.it = itemsFrom(DEFAULT_RULES, FREE_ITEMS);
  S.itPrev = new Map();
  renderItems();
  toast(S.itDirty ? '기본값으로 바꿨어요. 저장을 눌러 주세요' : '이미 기본값이에요', 'ok');
}

async function itemsSave() {
  if (!S.it || S.itMissing) return;
  const bad = $('#itSlots input.bad');
  if (bad) { toast('조건 숫자는 1 이상으로 써 주세요', 'err'); bad.focus(); return; }
  const rules = [...S.it.rules].filter(([k]) => !S.it.free.has(k)).map(([item, r]) => ({ item, stat: r.stat, n: r.n }));
  const free = [...S.it.free];
  const btn = $('#itSave'); btn.disabled = true;
  try {
    const r = await api('/api/teacher/item-rules', { rules, free });
    S.it = itemsFrom(r.rules ?? rules, r.free ?? free);
    S.itSaved = itemsJson(S.it);
    renderItems();
    toast('아이템 규칙을 저장했어요', 'ok');
  } catch (e) {
    if (e.status === 404 || e.status === 405) { S.itMissing = true; renderItemsHead(); toast('서버에 아직 저장 기능이 없어요. 조금 뒤에 다시 해 주세요', 'err'); return; }
    btn.disabled = false; fail(e);
  }
}

/* ---------- 이벤트 ---------- */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('button, [data-game]');
  if (!t) {
    if (!e.target.closest('.menu-wrap')) $('#menu').hidden = true;
    return;
  }
  if (!t.closest('.menu-wrap')) { $('#menu').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }

  // 반 탭
  if (t.dataset.cls) {
    if (t.dataset.cls !== S.cur) { S.cur = t.dataset.cls; S.sel.clear(); }
    S.page = 'class';
    render(); return;
  }
  if (t.dataset.rfilter) { S.rwFilter = t.dataset.rfilter; renderRwList(); return; }
  if (t.dataset.ract) { rewardAction(t); return; }
  if (t.dataset.view) { S.view = t.dataset.view; render(); return; }
  if (t.dataset.sort) { S.sort = t.dataset.sort; renderRoster(); return; }
  if (t.dataset.step) { S.step = Number(t.dataset.step); lsSet(STEP_KEY, String(S.step)); renderRoster(); return; }
  if (t.dataset.amt) {
    const inp = $('#bulkAmt');
    const steps = [1, 2, 3, 5, 10, 15, 20, 30, 50, 100];
    const cur = bulkAmt();
    inp.value = Number(t.dataset.amt) > 0 ? (steps.find((x) => x > cur) || cur + 50) : ([...steps].reverse().find((x) => x < cur) || 1);
    renderBulk(); return;
  }
  if (t.dataset.damt) {
    const inp = $('#dAmt'); const v = Math.max(1, (Math.round(Number(inp.value)) || 0) + Number(t.dataset.damt) * (Number(inp.value) >= 10 ? 5 : 1));
    inp.value = v; return;
  }
  if (t.dataset.vact) { if (t.dataset.vact === 'void') voidGame(t.dataset.gid); else restoreGame(t.dataset.gid); return; }
  if (t.dataset.undo) { undoPoints(Number(t.dataset.undo)); return; }
  if (t.dataset.game) { openGame(t.dataset.game); return; }

  const act = t.dataset.act;
  const row = t.closest('tr[data-id]');
  const id = row?.dataset.id;
  if (t.id === 'menuBtn') { const m = $('#menu'); m.hidden = !m.hidden; t.setAttribute('aria-expanded', String(!m.hidden)); return; }
  if (t.id === 'ckAll') {
    const list = classStudents();
    const allOn = list.length && list.every((s) => S.sel.has(s.id));
    for (const s of list) allOn ? S.sel.delete(s.id) : S.sel.add(s.id);
    renderRoster(); return;
  }
  if (t.id === 'drawerX') { closeDrawer(); return; }
  if (t.id === 'bulkGive' || t.id === 'bulkTake') {
    const ids = classStudents().filter((s) => S.sel.has(s.id)).map((s) => s.id);
    const amt = bulkAmt();
    if (!ids.length || !amt) return;
    const delta = t.id === 'bulkGive' ? amt : -amt;
    const reason = $('#bulkReason').value.trim();
    t.disabled = true;
    const anchors = ids.map((i) => $(`#rosterBody tr[data-id="${CSS.escape(i)}"] .pts-n`)).filter(Boolean);
    const ok = await givePoints(ids, delta, reason, anchors);
    if (ok) {
      toast(`${ids.length}명에게 ${sign(delta)} 포인트`, 'ok');
      $('#bulkReason').value = '';
      S.sel.clear(); renderRoster();
    }
    renderBulk();
    return;
  }
  if (t.dataset.sact && drawerFor?.kind === 'student') {
    const sid = drawerFor.id;
    if (t.dataset.sact === 'edit') editStudent(sid);
    if (t.dataset.sact === 'pin') resetPin(sid);
    if (t.dataset.sact === 'remove') removeStudent(sid);
    return;
  }
  if (t.dataset.dgive && drawerFor?.kind === 'student') { drawerGive(-1); return; }

  switch (act) {
    case 'newClass': newClass(); break;
    case 'renameClass': {
      const c = curClass(); if (!c) break;
      const v = await ask({ title: '반 이름 바꾸기', icon: 'pencil', fields: [{ label: '반 이름', value: c.name, max: 30 }], ok: '바꾸기', validate: ([n]) => (n ? '' : '반 이름을 써 주세요') });
      if (!v || v[0] === c.name) break;
      try { await api('/api/teacher/class', { id: c.id, name: v[0] }); toast('반 이름을 바꿨어요', 'ok'); await refresh(); } catch (err) { fail(err); }
      break;
    }
    case 'deleteClass': {
      const c = curClass(); if (!c) break;
      const n = classStudents().length;
      const v = await ask({
        title: `"${c.name}" 반 삭제`, icon: 'trash', danger: true, ok: '삭제',
        text: `반 목록에서 사라져요${n ? ` (학생 ${n}명 포함)` : ''}.\n학생 포인트와 게임 기록은 지워지지 않고 보관돼요.\n정말 지우려면 반 이름을 똑같이 써 주세요.`,
        fields: [{ label: '반 이름', placeholder: c.name, max: 30 }],
        validate: ([x]) => (x === c.name ? '' : '반 이름이 달라요'),
      });
      if (!v) break;
      try { await api('/api/teacher/class', { id: c.id, archive: true }); S.cur = ''; S.sel.clear(); toast(`"${c.name}" 반을 지웠어요`, 'ok'); await refresh(); } catch (err) { fail(err); }
      break;
    }
    case 'exportCsv': exportCsv(); break;
    case 'rewards': openRewards(); break;
    case 'items': openPage('items'); break;
    case 'admin': S.bk = null; S.er = null; openPage('admin'); break;
    case 'adReload': renderAdminView(true); break;
    case 'bkNow': backupNow(t); break;
    case 'bkRestore': backupRestore(t.dataset.date); break;
    case 'erCopy': {
      if (!S.er?.length) break;
      const ok = await copyText(errorsText());
      toast(ok ? `오류 ${S.er.length}종을 복사했어요. 개발자에게 붙여 보내 주세요` : '복사하지 못했어요', ok ? 'ok' : 'err');
      break;
    }
    case 'erClear': {
      if (!S.er?.length) break;
      const v = await ask({ title: '오류 기록 모두 지우기', icon: 'trash', danger: true, ok: '지우기', text: '지운 오류는 다시 볼 수 없어요. 개발자에게 보낼 거라면 먼저 "복사"를 눌러 주세요.' });
      if (!v) break;
      try { await api('/api/teacher/errors/clear', {}); S.er = []; S.erRecent = 0; renderErrors(); renderTabs(); toast('오류 기록을 지웠어요', 'ok'); } catch (err) { fail(err); }
      break;
    }
    case 'card': openResultCard(t.dataset.gid); break;
    case 'itReset': itemsReset(); break;
    case 'itSave': itemsSave(); break;
    case 'itRetry': renderItemsView(true); break;
    case 'rwReload': renderRewardsView(true); break;
    case 'tierAdd': tierAdd(); break;
    case 'tierSave': tierSave(); break;
    case 'password': $('#menu').hidden = true; changePassword(); break;
    case 'import': $('#menu').hidden = true; importAll(); break;
    case 'logout': $('#menu').hidden = true; logout(); break;
    case 'ck':
      if (!id) break;
      S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id);
      row.classList.toggle('sel', S.sel.has(id));
      t.classList.toggle('on', S.sel.has(id));
      renderBulk();
      break;
    case 'open': openStudent(id); break;
    case 'quick': {
      const d = Number(t.dataset.d) * S.step;
      givePoints([id], d, '', [row.querySelector('.pts-n')]);
      break;
    }
    case 'edit': editStudent(id); break;
    case 'pin': resetPin(id); break;
    case 'remove': removeStudent(id); break;
  }
});

// 표 줄 아무 데나 눌러도 체크 (버튼 말고)
$('#rosterBody').addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  const row = e.target.closest('tr[data-id]');
  if (!row) return;
  row.querySelector('[data-act="ck"]').click();
});

async function drawerGive(dir) {
  const sid = drawerFor?.id;
  const amt = Math.round(Number($('#dAmt')?.value));
  if (!sid || !(amt > 0)) { toast('포인트를 1 이상 써 주세요', 'err'); return; }
  const delta = dir * Math.min(amt, 100000);
  const reason = $('#dReason').value.trim();
  const ok = await givePoints([sid], delta, reason, [$('#dPts')]);
  if (ok) {
    toast(`${byId(sid)?.name || ''} ${sign(delta)} 포인트`, 'ok');
    openStudent(sid);
  }
}
$('#drawerBody').addEventListener('submit', (e) => { if (e.target.id === 'dGive') { e.preventDefault(); drawerGive(1); } });

$('#scrim').addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#modal').hidden) { closeDrawer(); $('#menu').hidden = true; } });

$('#bulkAmt').addEventListener('input', renderBulk);
$('#bulkReason').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!$('#bulkGive').disabled) $('#bulkGive').click(); } });

$('#addLines').addEventListener('input', renderPreview);
$('#addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const c = curClass();
  if (!c) return;
  const have = new Map(classStudents().map((s) => [String(s.num), s]));
  const rows = parseLines($('#addLines').value).filter((r) => !r.bad && (have.get(r.num)?.name !== r.name || (r.pts != null && have.get(r.num)?.points !== r.pts)));
  if (!rows.length) return;
  const btn = $('#addBtn');
  btn.disabled = true;
  try {
    const r = await api('/api/teacher/students', { classId: c.id, lines: rows.map((x) => `${x.num} ${x.name}${x.pts != null ? ' ' + x.pts : ''}`).join('\n') });
    const parts = [];
    if (r.added) parts.push(`새 학생 ${r.added}명`);
    if (r.updated) parts.push(`이름 바꿈 ${r.updated}명`);
    if (r.pointsSet) parts.push(`포인트 맞춤 ${r.pointsSet}명`);
    toast(parts.length ? `${parts.join(' · ')} 넣었어요` : '바뀐 게 없어요', 'ok');
    if (r.errors?.length) toast(`못 읽은 줄 ${r.errors.length}개: ${r.errors.slice(0, 2).join(', ')}`, 'err');
    $('#addLines').value = '';
    await refresh();
  } catch (err) { fail(err); renderPreview(); }
});

$('#firstClassForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = $('#firstClassName').value.trim();
  if (!n) { toast('반 이름을 써 주세요', 'err'); $('#firstClassName').focus(); return; }
  $('#firstClassName').value = '';
  createClass(n);
});

// 다른 탭(빔 화면)에서 로그인/로그아웃하면 따라간다
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  const tk = readToken();
  if (tk && tk !== S.token) { S.token = tk; boot(); }
  else if (!tk && S.token) { S.token = ''; showLogin(); }
});
// 다시 이 탭으로 돌아오면 새로 고침 (빔에서 게임이 끝나 포인트가 바뀌었을 수 있음)
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!S.token || $('#app').hidden || !$('#modal').hidden || Date.now() - hiddenAt < 10000) return;
  S.gamesFor = null;
  refresh();
  loadErrors(true).catch(() => {});
});

$('#meUrl').textContent = location.host + '/me';

/* ---------- 시작 ---------- */
if (S.token) boot(); else showLogin();
