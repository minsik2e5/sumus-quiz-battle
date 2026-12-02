// 말랑 워드 레이스 — 선생님 명단 · 썸어스 포인트 (/teacher)
// 토큰은 localStorage['wr.teacher'] (빔 화면 /host 와 같은 열쇠) — 여기서 로그인하면 빔에서도 로그인된 상태.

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
  el.textContent = msg;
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

/* ---------- 아바타 (캐릭터가 있으면 이모지, 없으면 이름 글자) ---------- */
const EMOJI = { bear: '🐻', cat: '🐱', dog: '🐶', puppy: '🐶', rabbit: '🐰', bunny: '🐰', fox: '🦊', panda: '🐼', pig: '🐷', frog: '🐸', chick: '🐥', duck: '🦆', penguin: '🐧', tiger: '🐯', lion: '🦁', koala: '🐨', monkey: '🐵', mouse: '🐭', hamster: '🐹', cow: '🐮', owl: '🦉', unicorn: '🦄', sheep: '🐑', raccoon: '🦝', seal: '🦭', dino: '🦖', whale: '🐳', otter: '🦦', hedgehog: '🦔', deer: '🦌', elephant: '🐘', giraffe: '🦒', bird: '🐦', octopus: '🐙', turtle: '🐢', horse: '🐴', wolf: '🐺', squirrel: '🐿️', sloth: '🦥', alpaca: '🦙', shiba: '🐕', ghost: '👻', bee: '🐝', dragon: '🐲', capybara: '🦫', hippo: '🦛' };
const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
const SOFT = ['#ff9cbb', '#ffb35c', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#f59bd6', '#7fc8f8'];
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
function avatar(st, lg = false) {
  const a = st.avatar;
  if (a && a.animal) {
    const col = typeof a.color === 'number' ? PALETTE[a.color] || PALETTE[0] : PALETTE[0];
    return `<span class="ava${lg ? ' lg' : ''}" style="--ava:${col}">${EMOJI[a.animal] || '🐾'}</span>`;
  }
  const nm = String(st.name || '?');
  const t = nm.length >= 3 ? nm.slice(-2) : nm.slice(0, 2);
  return `<span class="ava init${lg ? ' lg' : ''}" style="--ava:${SOFT[hash(st.id || nm) % SOFT.length]}">${esc(lg ? t : t.slice(0, 1))}</span>`;
}
function rankChip(rank, of) {
  return `<span class="rk${rank <= 3 ? ' r' + rank : ''}" title="${of}명 중 ${rank}등">${rank}<small>/${of}</small></span>`;
}
const MEDAL = ['', '🥇', '🥈', '🥉'];
const TEAM = [{ n: '빨강팀', c: '#ff5c6c' }, { n: '파랑팀', c: '#3d8bff' }, { n: '초록팀', c: '#2fbf71' }, { n: '노랑팀', c: '#ffb800' }];

/* ---------- 대화창 ---------- */
function ask({ title, text = '', fields = [], ok = '확인', danger = false, validate }) {
  return new Promise((resolve) => {
    const wrap = $('#modal'), form = $('#modalForm');
    $('#modalTitle').textContent = title;
    $('#modalText').textContent = text;
    $('#modalErr').textContent = '';
    $('#modalFields').innerHTML = fields.map((f, i) => f.type === 'textarea' ? `<label class="field"><span>${esc(f.label)}</span>
      <textarea data-i="${i}" rows="${f.rows || 12}" maxlength="${f.max || 20000}" placeholder="${esc(f.placeholder || '')}" style="width:100%;font-size:16px;padding:10px 12px;border-radius:14px;border:2px solid #eadff2;resize:vertical">${esc(f.value ?? '')}</textarea></label>` : `<label class="field"><span>${esc(f.label)}</span>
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
    title: '📋 명단 한 번에 가져오기',
    text: '[반 이름] 줄 아래에 "번호 이름 포인트"를 한 줄씩 써요. 없는 반은 새로 만들고, 같은 번호는 이름·포인트가 바뀌어요.',
    fields: [{ label: '명단', type: 'textarea', placeholder: '[중2]\n1 홍길동 120\n2 김하나 85\n[중3]\n1 이두리 300' }],
    ok: '가져오기',
    validate: ([t]) => (/^\s*\[.+\]/m.test(t) ? '' : '맨 위에 [반 이름] 줄이 필요해요'),
  });
  if (!v) return;
  try {
    const r = await api('/api/teacher/import', { text: v[0] });
    const msg = (r.classes || []).map((c) => `${c.cls} ${c.added + c.updated}명`).join(' · ');
    toast(`가져왔어요 ✅ ${msg}`, 'ok');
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
    toast(r.created ? '비밀번호를 정했어요! 환영해요 🎉' : '어서 오세요, 선생님! 👋', 'ok');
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
  const c = curClass();
  $('#tabs').hidden = !c;
  $('#noClass').hidden = !!c;
  $('#classView').hidden = !c;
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
  $('#tabs').innerHTML = S.classes.map((c) => `<button class="tab${c.id === S.cur ? ' on' : ''}" data-cls="${esc(c.id)}">${esc(c.name)} <small>${classStudents(c.id).length}명</small></button>`).join('')
    + `<button class="tab add" data-act="newClass">＋ 반 만들기</button>`;
}

function renderHead() {
  const c = curClass(), list = classStudents();
  $('#className').textContent = c.name;
  const total = list.reduce((a, s) => a + s.points, 0);
  const top = [...list].sort((a, b) => b.points - a.points)[0];
  const pinned = list.filter((s) => s.hasPin).length;
  $('#classStats').innerHTML = `
    <span class="stat">👩‍🎓 학생 <b>${list.length}</b>명</span>
    <span class="stat"><span class="coin sm">S</span> 반 전체 <b>${fmt(total)}</b></span>
    ${top && top.points > 0 ? `<span class="stat">👑 포인트 1등 <b>${esc(top.name)}</b></span>` : ''}
    ${list.length ? `<span class="stat">🔑 비밀번호 정한 학생 <b>${pinned}</b>/${list.length}</span>` : ''}`;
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
      <td class="c-num"><span class="num">${esc(s.num)}</span></td>
      <td class="c-name"><button class="who" data-act="open">${avatar(s)}<b>${esc(s.name)}</b></button></td>
      <td class="c-pts"><span class="pts">
        <button class="qb minus" data-act="quick" data-d="-1" title="${S.step} 빼기" aria-label="${S.step} 빼기">－</button>
        <span class="pts-n${s.points ? '' : ' zero'}">${fmt(s.points)}</span><span class="coin">S</span>
        <button class="qb plus" data-act="quick" data-d="1" title="${S.step} 주기" aria-label="${S.step} 주기">＋</button>
      </span></td>
      <td class="c-pin">${s.hasPin ? '<span class="chip ok">✓ 설정됨</span>' : '<span class="chip no">아직 안 정함</span>'}</td>
      <td class="c-games">${s.games ? `<span class="games-n">${s.games}</span><span class="dim">판</span>` : '<span class="dim">—</span>'}</td>
      <td class="c-recent">${(s.recent || []).length ? s.recent.map((r) => rankChip(r.rank, r.of)).join('') : '<span class="dim">—</span>'}</td>
      <td class="c-act"><span class="acts">
        <button class="ib" data-act="edit" title="이름·번호 고치기">✏️</button>
        <button class="ib" data-act="pin" title="비밀번호(PIN) 초기화">🔑</button>
        <button class="ib del" data-act="remove" title="명단에서 빼기">🗑️</button>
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
  $('#bulkWho').innerHTML = n ? `☑️ 선택한 학생 <b>${n}</b>명에게` : '학생을 체크하면 한꺼번에 줄 수 있어요';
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
  if (p.first != null) parts.push(`<span class="prz">🥇 ${fmt(p.first)}</span>`);
  if (p.second != null) parts.push(`<span class="prz">🥈 ${fmt(p.second)}</span>`);
  if (p.third != null) parts.push(`<span class="prz">🥉 ${fmt(p.third)}</span>`);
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
      <td class="r"><span class="go">결과 보기 ›</span></td>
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
  openDrawer(`
    <div class="d-head">${avatar(s, true)}<div><h3>${esc(s.name)}</h3><p>${esc(cls?.name || '')} · ${esc(s.num)}번 · ${s.hasPin ? '🔑 비밀번호 설정됨' : '🔑 비밀번호 아직 안 정함'}</p></div></div>
    <div class="d-pts">
      <div class="d-pts-n"><span class="coin xl" style="--s:58px">S</span><div><small>썸어스 포인트</small><b id="dPts">${fmt(s.points)}</b></div></div>
      <form class="d-give" id="dGive">
        <div class="row">
          <div class="amt"><button type="button" data-damt="-1">－</button><input id="dAmt" type="number" inputmode="numeric" value="${amt}" min="1" aria-label="포인트"><button type="button" data-damt="1">＋</button></div>
          <input id="dReason" class="reason" maxlength="40" placeholder="사유 (예: 발표 칭찬)" list="reasonList" autocomplete="off">
        </div>
        <div class="row"><button class="btn ghost xs" type="button" data-dgive="-1">－ 빼기</button><button class="btn primary xs" type="submit">＋ 포인트 주기</button></div>
      </form>
    </div>
    <div class="d-stats">
      <div class="d-stat"><b>${games.length}</b><span>참가한 게임</span></div>
      <div class="d-stat"><b>${wins ? '🥇 ' + wins : '0'}</b><span>1등</span></div>
      <div class="d-stat"><b>${avg}</b><span>평균 등수</span></div>
      <div class="d-stat"><b>${rate}</b><span>정답률</span></div>
    </div>
    <h4 class="d-sec">🏁 게임 기록 <small>${games.length ? `최근 ${games.length}판` : ''}</small></h4>
    <div class="d-table">${games.length ? `<table><thead><tr><th>날짜</th><th>교재 · 제목</th><th>등수</th><th class="r">정답</th><th class="r">받은 포인트</th></tr></thead><tbody>
      ${games.map((g) => `<tr><td>${fmtDay(g.at)}<br><span class="dim" style="font-size:12px">${fmtTime(g.at)}</span></td>
        <td><span class="t">${esc(g.title || '워드 레이스')}</span>${g.mode === 'team' && g.team != null ? `<br><span style="font-size:12px;color:var(--sub)"><i class="team-dot" style="background:${TEAM[g.team]?.c}"></i>${TEAM[g.team]?.n || ''}${g.team_rank ? ` ${g.team_rank}등` : ''}</span>` : ''}</td>
        <td>${rankChip(g.rank, g.of)}${g.rank <= 3 ? MEDAL[g.rank] : ''}</td>
        <td class="r">${g.correct}<span class="dim">/${g.total}</span></td>
        <td class="r"><span class="plus-n">${g.points ? '+' + fmt(g.points) : '<span class="dim">0</span>'}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">아직 참가한 게임이 없어요</div>'}</div>
    <h4 class="d-sec">🪙 포인트 내역</h4>
    <div class="d-table">${log.length ? `<table><tbody>
      ${log.map((l) => `<tr><td style="width:120px">${fmtDay(l.at)} <span class="dim" style="font-size:12px">${fmtTime(l.at)}</span></td><td>${esc(l.reason || '')}</td><td class="r"><span class="${l.delta >= 0 ? 'plus-n' : 'minus-n'}">${sign(l.delta)}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="d-empty">아직 포인트 내역이 없어요</div>'}</div>
    <div class="d-foot">
      <button class="btn ghost xs" data-sact="edit">✏️ 이름·번호 고치기</button>
      <button class="btn ghost xs" data-sact="pin">🔑 비밀번호 초기화</button>
      <button class="btn ghost xs danger-t" data-sact="remove">🗑️ 명단에서 빼기</button>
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
    <div class="d-head"><span class="ava lg" style="--ava:#ffd85a">🏁</span><div><h3>${esc(g.title || '워드 레이스')}</h3><p>${fmtDay(g.at)} ${fmtTime(g.at)} · ${team ? '팀전' : '개인전'} · 방 ${esc(g.code || '')}</p></div></div>
    <div class="g-prizes">${prizeHtml(g.prizes)}</div>
    <div class="d-stats">
      <div class="d-stat"><b>${g.players}</b><span>참가 인원</span></div>
      <div class="d-stat"><b>${g.questions}</b><span>문제 수</span></div>
      <div class="d-stat"><b>${tot ? Math.round((cor / tot) * 100) + '%' : '—'}</b><span>반 정답률</span></div>
      <div class="d-stat"><b>${fmt(given)}</b><span>준 포인트</span></div>
    </div>
    <h4 class="d-sec">🏆 결과</h4>
    <div class="d-table">${rows.length ? `<table><thead><tr><th>등수</th><th>번호</th><th>이름</th>${team ? '<th>팀</th>' : ''}<th class="r">점수</th><th class="r">정답</th><th class="r">포인트</th></tr></thead><tbody>
      ${rows.map((x) => `<tr><td>${x.rank <= 3 ? `<span style="font-size:20px">${MEDAL[x.rank]}</span>` : `<span class="t">${x.rank}등</span>`}</td>
        <td><span class="num" style="font-size:16px">${esc(x.num ?? '')}</span></td>
        <td><span class="t">${x.name ? esc(x.name) : '<span class="dim">(빠진 학생)</span>'}</span></td>
        ${team ? `<td style="white-space:nowrap">${x.team != null ? `<i class="team-dot" style="background:${TEAM[x.team]?.c}"></i>${TEAM[x.team]?.n || ''}${x.team_rank ? ` <span class="dim">${x.team_rank}등</span>` : ''}` : '—'}</td>` : ''}
        <td class="r">${fmt(x.score)}</td>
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
    toast(`"${name}" 반을 만들었어요 🎉`, 'ok');
    setTimeout(() => $('#addLines')?.focus(), 60);
  } catch (e) { fail(e); }
}

async function editStudent(id) {
  const s = byId(id);
  if (!s) return;
  const v = await ask({
    title: '✏️ 학생 고치기', ok: '저장',
    fields: [{ label: '번호', value: s.num, inputmode: 'numeric', max: 12 }, { label: '이름', value: s.name, max: 12 }],
    validate: ([n, nm]) => (!n ? '번호를 써 주세요' : !nm ? '이름을 써 주세요' : classStudents(s.classId).some((x) => x.id !== s.id && String(x.num) === n) ? '이미 있는 번호예요' : ''),
  });
  if (!v) return;
  try {
    await api('/api/teacher/student', { id, num: v[0], name: v[1] });
    toast('고쳤어요 ✏️', 'ok');
    await refresh();
    if (drawerFor?.id === id) openStudent(id);
  } catch (e) { fail(e); }
}
async function resetPin(id) {
  const s = byId(id);
  if (!s) return;
  const ok = await ask({ title: `🔑 ${s.name} 비밀번호 초기화`, text: '지금 쓰던 비밀번호가 지워져요.\n학생이 다음에 들어올 때 새 비밀번호 4자리를 정해요.', ok: '초기화', danger: true });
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
  const ok = await ask({ title: `🗑️ ${s.name} 명단에서 빼기`, text: '명단과 포인트 표에서 사라져요.\n같은 번호로 다시 추가하면 포인트·기록이 그대로 돌아와요.', ok: '빼기', danger: true });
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
    toast('CSV 파일을 내려받았어요 ⬇️', 'ok');
  } catch (e) { fail(e); }
}

async function changePassword() {
  const v = await ask({
    title: '🔒 비밀번호 바꾸기', text: '바꾸면 다른 컴퓨터(빔 화면 포함)는 다시 로그인해야 해요.', ok: '바꾸기',
    fields: [{ label: '새 비밀번호', type: 'password', placeholder: '4자 이상', max: 64 }, { label: '한 번 더', type: 'password', placeholder: '같은 비밀번호', max: 64 }],
    validate: ([a, b]) => (a.length < 4 ? '비밀번호는 4자 이상이에요' : a !== b ? '두 비밀번호가 달라요' : ''),
  });
  if (!v) return;
  try {
    const r = await api('/api/teacher/password', { password: v[0] });
    S.token = r.token; lsSet(KEY, r.token);
    toast('비밀번호를 바꿨어요 🔒', 'ok');
  } catch (e) { fail(e); }
}

async function logout() {
  const ok = await ask({ title: '🚪 로그아웃할까요?', text: '이 컴퓨터의 빔 화면도 함께 로그아웃돼요.', ok: '로그아웃' });
  if (!ok) return;
  lsDel(KEY); S.token = '';
  toast('로그아웃했어요');
  showLogin();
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
    render(); return;
  }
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
      toast(`${ids.length}명에게 ${sign(delta)} 포인트${delta > 0 ? ' 🎉' : ''}`, 'ok');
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
      const v = await ask({ title: '✏️ 반 이름 바꾸기', fields: [{ label: '반 이름', value: c.name, max: 30 }], ok: '바꾸기', validate: ([n]) => (n ? '' : '반 이름을 써 주세요') });
      if (!v || v[0] === c.name) break;
      try { await api('/api/teacher/class', { id: c.id, name: v[0] }); toast('반 이름을 바꿨어요', 'ok'); await refresh(); } catch (err) { fail(err); }
      break;
    }
    case 'deleteClass': {
      const c = curClass(); if (!c) break;
      const n = classStudents().length;
      const v = await ask({
        title: `🗑️ "${c.name}" 반 삭제`, danger: true, ok: '삭제',
        text: `반 목록에서 사라져요${n ? ` (학생 ${n}명 포함)` : ''}.\n학생 포인트와 게임 기록은 지워지지 않고 보관돼요.\n정말 지우려면 반 이름을 똑같이 써 주세요.`,
        fields: [{ label: '반 이름', placeholder: c.name, max: 30 }],
        validate: ([x]) => (x === c.name ? '' : '반 이름이 달라요'),
      });
      if (!v) break;
      try { await api('/api/teacher/class', { id: c.id, archive: true }); S.cur = ''; S.sel.clear(); toast(`"${c.name}" 반을 지웠어요`, 'ok'); await refresh(); } catch (err) { fail(err); }
      break;
    }
    case 'exportCsv': exportCsv(); break;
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
    toast(`${byId(sid)?.name || ''} ${sign(delta)} 포인트${delta > 0 ? ' 🎉' : ''}`, 'ok');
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
    toast(parts.length ? `${parts.join(' · ')} 넣었어요 ✅` : '바뀐 게 없어요', 'ok');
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
