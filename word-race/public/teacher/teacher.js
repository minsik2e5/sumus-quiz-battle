// 말랑 워드 레이스 — 선생님 명단 · 썸어스 포인트 (/teacher)
// 토큰은 localStorage['wr.teacher'] (빔 화면 /host 와 같은 열쇠) — 여기서 로그인하면 빔에서도 로그인된 상태.

import { ICONS, icon, hydrateIcons } from '/shared/icons.js';
import { ITEM_SLOTS, SLOT_NAMES, STATS, ruleLabel, DEFAULT_RULES, FREE_ITEMS } from '/shared/catalog.js';

// 이 화면에서 쓰는데 공용 icons.js 에 아직 없는 Tabler 아이콘 (MIT, outline) — 공용 파일은 건드리지 않고 여기서 보탠다
const EXTRA_ICONS = {
  bell: '<path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6" /><path d="M9 17v1a3 3 0 0 0 6 0v-1" />',
  'bell-off': '<path d="M9.346 5.353c.21 -.129 .428 -.246 .654 -.353a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3m-1 3h-13a4 4 0 0 0 2 -3v-3a6.996 6.996 0 0 1 1.273 -3.707" /><path d="M9 17v1a3 3 0 0 0 6 0v-1" /><path d="M3 3l18 18" />',
  download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 11l5 5l5 -5" /><path d="M12 4l0 12" />',
  trash: '<path d="M4 7l16 0" /><path d="M10 11l0 6" /><path d="M14 11l0 6" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" /><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />',
  logout: '<path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" /><path d="M9 12h12l-3 -3" /><path d="M18 15l3 -3" />',
  'clipboard-list': '<path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2" /><path d="M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2" /><path d="M9 12l.01 0" /><path d="M13 12l2 0" /><path d="M9 16l.01 0" /><path d="M13 16l2 0" />',
  'device-tv': '<path d="M3 9a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -9" /><path d="M16 3l-4 4l-4 -4" />',
  package: '<path d="M12 3l8 4.5l0 9l-8 4.5l-8 -4.5l0 -9l8 -4.5" /><path d="M12 12l8 -4.5" /><path d="M12 12l0 9" /><path d="M12 12l-8 -4.5" /><path d="M16 5.25l-8 4.5" />',
  'alert-circle': '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" /><path d="M12 8v4" /><path d="M12 16h.01" />',
  'circle-x': '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M10 10l4 4m0 -4l-4 4" />',
  ban: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M5.7 5.7l12.6 12.6" />',
  sparkles: '<path d="M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z" />',
  'hand-stop': '<path d="M8 13v-7.5a1.5 1.5 0 0 1 3 0v6.5" /><path d="M11 5.5v-2a1.5 1.5 0 1 1 3 0v8.5" /><path d="M14 5.5a1.5 1.5 0 0 1 3 0v6.5" /><path d="M17 7.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47" />',
};
for (const [k, v] of Object.entries(EXTRA_ICONS)) if (!ICONS[k]) ICONS[k] = v;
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

function toast(msg, kind = '') {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = icon(kind === 'err' ? 'alert-circle' : kind === 'gift' ? 'gift' : kind === 'ok' ? 'circle-check' : 'point') + `<span>${esc(msg)}</span>`;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, kind === 'err' ? 3600 : 2400);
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
  const rw = S.page === 'rewards', it = S.page === 'items', other = rw || it;
  $('#tabs').hidden = !c && !other;
  $('#noClass').hidden = other || !!c;
  $('#classView').hidden = other || !c;
  $('#rewardView').hidden = !rw;
  $('#itemView').hidden = !it;
  if (rw) { renderRewardsView(); return; }
  if (it) { renderItemsView(); return; }
  if (!c) { setTimeout(() => $('#firstClassName')?.focus(), 30); return; }
  lsSet(CLS_KEY, c.id);
  renderHead();
  $$('.subtabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === S.view));
  $('#rosterView').hidden = S.view !== 'roster';
  $('#gamesView').hidden = S.view !== 'games';
  if (S.view === 'roster') { renderRoster(); renderPreview(); }
  else renderGames();
}

function renderTabs() {
  $('#tabs').innerHTML = S.classes.map((c) => `<button class="tab${c.id === S.cur && S.page === 'class' ? ' on' : ''}" data-cls="${esc(c.id)}">${esc(c.name)} <small>${classStudents(c.id).length}명</small></button>`).join('')
    + `<button class="tab add" data-act="newClass">${icon('plus')}반 만들기</button>`
    + `<span class="tabs-r"><button class="tab rw-tab t-point${S.page === 'rewards' ? ' on' : ''}" data-act="rewards">${icon('gift')}보상${S.pending ? ` <small class="hot">${S.pending} 대기</small>` : ''}</button>`
    + `<button class="tab it-tab t-gram${S.page === 'items' ? ' on' : ''}" data-act="items">${icon('shirt')}캐릭터 아이템</button></span>`;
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
      <td class="c-name"><button class="who" data-act="open">${avatar(s)}<b>${esc(s.name)}</b></button></td>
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
const modeHtml = (m) => (m === 'team' ? '<span class="g-mode team">팀전</span>' : '<span class="g-mode">개인전</span>');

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
  $('#gamesEmpty').hidden = S.games.length > 0;
  $('#games thead').hidden = S.games.length === 0;
  body.innerHTML = S.games.map((g) => `
    <tr data-game="${esc(g.id)}">
      <td><div class="g-date">${fmtDay(g.at)}<small>${fmtTime(g.at)}</small></div></td>
      <td><span class="g-title">${esc(g.title || '워드 레이스')}</span></td>
      <td>${modeHtml(g.mode)}</td>
      <td class="r"><span class="games-n">${g.players}</span><span class="dim">명</span></td>
      <td class="r"><span class="games-n">${g.questions}</span><span class="dim">문제</span></td>
      <td>${prizeHtml(g.prizes)}</td>
      <td class="r"><span class="go">결과 보기${icon('chevron-right')}</span></td>
    </tr>`).join('');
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
  const cls = S.classes.find((c) => c.id === s.classId);
  const wins = games.filter((g) => g.rank === 1).length;
  const avg = games.length ? (games.reduce((a, g) => a + g.rank, 0) / games.length).toFixed(1) : '—';
  const cor = games.reduce((a, g) => a + (g.correct || 0), 0), tot = games.reduce((a, g) => a + (g.total || 0), 0);
  const rate = tot ? Math.round((cor / tot) * 100) + '%' : '—';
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
      <div class="d-stat"><b>${games.length}</b><span>참가한 게임</span></div>
      <div class="d-stat"><b>${wins}</b><span>1등</span></div>
      <div class="d-stat"><b>${avg}</b><span>평균 등수</span></div>
      <div class="d-stat"><b>${rate}</b><span>정답률</span></div>
    </div>
    ${recHtml}
    <h4 class="d-sec">${icon('flag')} 게임 기록 <small>${games.length ? `최근 ${games.length}판` : ''}</small></h4>
    <div class="d-table">${games.length ? `<table><thead><tr><th>날짜</th><th>교재 · 제목</th><th>등수</th><th class="r">정답</th><th class="r">받은 포인트</th></tr></thead><tbody>
      ${games.map((g) => `<tr><td>${fmtDay(g.at)}<br><span class="dim" style="font-size:12px">${fmtTime(g.at)}</span></td>
        <td><span class="t">${esc(g.title || '워드 레이스')}</span>${g.mode === 'team' && g.team != null ? `<br><span class="team-l"><i class="team-dot" style="background:${TEAM[g.team]?.c}"></i>${TEAM[g.team]?.n || ''}${g.team_rank ? ` ${g.team_rank}등` : ''}</span>` : ''}</td>
        <td>${rankChip(g.rank, g.of)}</td>
        <td class="r">${g.correct}<span class="dim">/${g.total}</span></td>
        <td class="r"><span class="plus-n">${g.points ? '+' + fmt(g.points) : '<span class="dim">0</span>'}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">아직 참가한 게임이 없어요</div>'}</div>
    <h4 class="d-sec">${icon('coins')} 포인트 내역</h4>
    <div class="d-table">${log.length ? `<table><tbody>
      ${log.map((l) => `<tr><td style="width:120px">${fmtDay(l.at)} <span class="dim" style="font-size:12px">${fmtTime(l.at)}</span></td><td>${esc(l.reason || '')}</td><td class="r"><span class="${l.delta >= 0 ? 'plus-n' : 'minus-n'}">${sign(l.delta)}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">아직 포인트 내역이 없어요</div>'}</div>
    <div class="d-foot">
      <button class="btn ghost xs" data-sact="edit">${icon('pencil')}이름·번호 고치기</button>
      <button class="btn ghost xs" data-sact="pin">${icon('key')}비밀번호 초기화</button>
      <button class="btn ghost xs danger-t" data-sact="remove">${icon('trash')}명단에서 빼기</button>
    </div>`);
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
  openDrawer(`
    <div class="d-head"><span class="ava lg sq t-quiz">${icon('flag')}</span><div><h3>${esc(g.title || '워드 레이스')}</h3><p>${fmtDay(g.at)} ${fmtTime(g.at)} · ${team ? '팀전' : '개인전'} · 방 ${esc(g.code || '')}</p></div></div>
    <div class="g-prizes">${prizeHtml(g.prizes)}</div>
    <div class="d-stats">
      <div class="d-stat"><b>${g.players}</b><span>참가 인원</span></div>
      <div class="d-stat"><b>${g.questions}</b><span>문제 수</span></div>
      <div class="d-stat"><b>${tot ? Math.round((cor / tot) * 100) + '%' : '—'}</b><span>반 정답률</span></div>
      <div class="d-stat"><b>${fmt(given)}</b><span>준 포인트</span></div>
    </div>
    <h4 class="d-sec">${icon('trophy')} 결과</h4>
    <div class="d-table">${rows.length ? `<table><thead><tr><th>등수</th><th class="c-hide-m">번호</th><th>이름</th>${team ? '<th>팀</th>' : ''}<th class="r c-hide-m">점수</th><th class="r">정답</th><th class="r">포인트</th></tr></thead><tbody>
      ${rows.map((x) => `<tr><td>${x.rank <= 3 ? medal(x.rank) : `<span class="t">${x.rank}등</span>`}</td>
        <td class="c-hide-m"><span class="nm-n">${esc(x.num ?? '')}</span></td>
        <td><span class="t">${x.name ? esc(x.name) : '<span class="dim">(빠진 학생)</span>'}</span></td>
        ${team ? `<td style="white-space:nowrap">${x.team != null ? `<i class="team-dot" style="background:${TEAM[x.team]?.c}"></i>${TEAM[x.team]?.n || ''}${x.team_rank ? ` <span class="dim">${x.team_rank}등</span>` : ''}` : '—'}</td>` : ''}
        <td class="r c-hide-m">${fmt(x.score)}</td>
        <td class="r">${x.correct}<span class="dim">/${x.total}</span></td>
        <td class="r"><span class="plus-n">${x.points ? '+' + fmt(x.points) : '<span class="dim">0</span>'}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">기록된 학생이 없어요</div>'}</div>`);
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
const SLOT_ICON = { hat: 'crown', face: 'mood-smile', outfit: 'shirt', hand: 'hand-stop', fx: 'sparkles' };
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
  const th = THUMB.get(key);
  const desc = m === 'free' ? '처음부터 누구나' : m === 'rule' ? `${ruleLabel(r)} 하면 풀려요` : '학생이 풀 수 없어요';
  return `<div class="it-row m-${m}" data-key="${esc(key)}">
    <span class="it-th"${th === undefined ? ` data-th="${esc(key)}"` : ''}>${th ? `<img src="${th}" alt="">` : `<span class="it-ph">${esc(i.name)}</span>`}</span>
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
  $('#itSlots').innerHTML = Object.keys(ITEM_SLOTS).map((slot) => {
    const items = slotItems(slot);
    return `<section class="card it-slot" data-slot="${slot}">
      <h3 class="it-h"><span class="h-ic t-gram">${icon(SLOT_ICON[slot] || 'star')}</span>${esc(SLOT_NAMES[slot] || slot)}<small>${items.length}개</small></h3>
      <div class="it-grid">${items.map((i) => itemRow(slot, i)).join('')}</div>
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
});

$('#meUrl').textContent = location.host + '/me';

/* ---------- 시작 ---------- */
if (S.token) boot(); else showLogin();
