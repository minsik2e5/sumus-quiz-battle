// 말랑 워드 레이스 — 학생 "내 기록" (/me)
// 로그인 정보는 localStorage['wr.stu'] = {token, classId} (폰 게임 화면 /play 와 같은 열쇠)

const KEY = 'wr.stu';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');

function readStu() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } }
function saveStu(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 사생활 모드 */ } }
function clearStu() { try { localStorage.removeItem(KEY); } catch { /* */ } }

class ApiError extends Error { constructor(m, status) { super(m); this.status = status; } }
async function api(path, body, token) {
  let res;
  try {
    res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined, cache: 'no-store',
    });
  } catch { throw new ApiError('인터넷 연결을 확인해 주세요 📶', 0); }
  let data = {};
  try { data = await res.json(); } catch { /* */ }
  if (!res.ok) throw new ApiError(data.error || (res.status >= 500 ? '서버가 잠깐 아파요. 조금 뒤에 다시 해 주세요' : '잘 안 됐어요. 다시 해 주세요'), res.status);
  return data;
}

function toast(msg, kind = '') {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, kind === 'err' ? 3400 : 2300);
}
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
function buzz(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* */ } }

const WD = ['일', '월', '화', '수', '목', '금', '토'];
function fmtDay(at) {
  const d = new Date(at), now = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (same(d, now)) return '오늘';
  if (same(d, y)) return '어제';
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
}

function fmtTime(at) {
  const d = new Date(at), h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const EMOJI = { bear: '🐻', cat: '🐱', dog: '🐶', puppy: '🐶', rabbit: '🐰', bunny: '🐰', fox: '🦊', panda: '🐼', pig: '🐷', frog: '🐸', chick: '🐥', duck: '🦆', penguin: '🐧', tiger: '🐯', lion: '🦁', koala: '🐨', monkey: '🐵', mouse: '🐭', hamster: '🐹', cow: '🐮', owl: '🦉', unicorn: '🦄', sheep: '🐑', raccoon: '🦝', seal: '🦭', dino: '🦖', whale: '🐳', otter: '🦦', hedgehog: '🦔', deer: '🦌', elephant: '🐘', giraffe: '🦒', bird: '🐦', octopus: '🐙', turtle: '🐢', horse: '🐴', wolf: '🐺', squirrel: '🐿️', sloth: '🦥', alpaca: '🦙', shiba: '🐕', ghost: '👻', bee: '🐝', dragon: '🐲', capybara: '🦫', hippo: '🦛' };
const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
const SOFT = ['#ff9cbb', '#ffb35c', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#f59bd6', '#7fc8f8'];
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
function avatarHtml(st) {
  const a = st.avatar;
  if (a && a.animal) return `<span class="ava" style="--ava:${PALETTE[a.color] || PALETTE[0]}">${EMOJI[a.animal] || '🐾'}</span>`;
  const nm = String(st.name || '?');
  return `<span class="ava init" style="--ava:${SOFT[hash(st.id || nm) % SOFT.length]}">${esc(nm.length >= 3 ? nm.slice(-2) : nm)}</span>`;
}
const TEAM = [{ n: '빨강팀', c: '#ff5c6c' }, { n: '파랑팀', c: '#3d8bff' }, { n: '초록팀', c: '#2fbf71' }, { n: '노랑팀', c: '#ffb800' }];
const MEDAL = ['', '🥇', '🥈', '🥉'];

/* ================= 로그인 ================= */
const L = { classes: [], classId: '', className: '', num: '', name: '', hasPin: true, pin: '', pin1: '', busy: false, step: 'class' };
const CLS_COLORS = ['#ffe3ec', '#e3efff', '#fff1cc', '#dff6e9', '#efe6ff', '#ffe9d9'];
const CLS_ICONS = ['🌸', '🐳', '⭐', '🍀', '🫧', '🍊'];

function showStep(step) {
  if (L.step !== step) $('#toasts').textContent = '';
  L.step = step;
  $('#stepClass').hidden = step !== 'class';
  $('#stepNum').hidden = step !== 'num';
  $('#stepPin').hidden = step !== 'pin';
  $('#back').hidden = step === 'class';
  $('#home').hidden = step !== 'class';
  const idx = { class: 0, num: 1, pin: 2 }[step];
  $$('#steps i').forEach((d, i) => { d.className = i === idx ? 'on' : i < idx ? 'done' : ''; });
}

async function showLogin(prefClassId = '') {
  $('#me').hidden = true;
  $('#login').hidden = false;
  hideBoot();
  showStep('class');
  $('#classes').innerHTML = '<div class="none">반 목록을 불러오는 중…</div>';
  try {
    const r = await api('/api/academy/classes');
    L.classes = r.classes || [];
  } catch (e) {
    $('#classes').innerHTML = `<div class="none"><b>반 목록을 못 불러왔어요</b>${esc(e.message)}<br><br><button class="pill" id="retry">🔄 다시 해 보기</button></div>`;
    $('#retry').onclick = () => showLogin(prefClassId);
    return;
  }
  if (!L.classes.length) {
    $('#classes').innerHTML = '<div class="none"><b>아직 반이 없어요</b>선생님께 반을 만들어 달라고 해 주세요 🙏</div>';
    return;
  }
  $('#classes').innerHTML = L.classes.map((c, i) => `<button class="cls" data-id="${esc(c.id)}" style="--c:${CLS_COLORS[i % CLS_COLORS.length]}"><span class="cls-ic">${CLS_ICONS[i % CLS_ICONS.length]}</span>${esc(c.name)}<span class="cls-go">›</span></button>`).join('');
  const pref = L.classes.find((c) => c.id === prefClassId);
  if (pref) pickClass(pref);
}

function pickClass(c) {
  L.classId = c.id; L.className = c.name; L.num = '';
  $('#numErr').textContent = '';
  $('#numClass').textContent = '🏫 ' + c.name;
  renderNum();
  showStep('num');
}

function padHtml(last) {
  const k = (v, cls = '', label = v) => `<button class="key ${cls}" data-k="${v}">${label}</button>`;
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => k(n)).join('') + last;
}
$('#numPad').innerHTML = padHtml(`<button class="key fn" data-k="del" aria-label="지우기">⌫</button><button class="key" data-k="0">0</button><button class="key go" data-k="ok" id="numOk">다음</button>`);
$('#pinPad').innerHTML = padHtml(`<button class="key small" data-k="who">다른 사람</button><button class="key" data-k="0">0</button><button class="key fn" data-k="del" aria-label="지우기">⌫</button>`);

function renderNum() {
  $('#numVal').textContent = L.num;
  if (L.num) $('#numErr').textContent = '';
  $('#numOk').disabled = !L.num;
}

async function submitNum() {
  if (!L.num || L.busy) return;
  L.busy = true;
  try {
    const r = await api('/api/student/check', { classId: L.classId, num: L.num });
    if (!r.exists) {
      shake($('#numShow')); buzz(60);
      $('#numErr').textContent = `${L.num}번이 없어요. 번호를 확인해 주세요 🙏`;
      L.num = ''; renderNum();
      return;
    }
    L.name = r.name; L.hasPin = r.hasPin; L.pin = ''; L.pin1 = '';
    renderPinHead();
    showStep('pin');
  } catch (e) { toast(e.message, 'err'); }
  finally { L.busy = false; }
}

function renderPinHead() {
  $('#pinWho').textContent = `${L.num}번 ${L.name}`;
  const lead = $('#pinLead');
  $('#pinErr').textContent = '';
  if (L.hasPin) {
    $('#pinTitle').textContent = `${L.name} 맞죠? 👋`;
    lead.textContent = '비밀번호 4자리를 눌러 주세요';
    lead.classList.remove('first');
  } else if (!L.pin1) {
    $('#pinTitle').textContent = '처음이에요! 🎉';
    lead.textContent = '비밀번호 4자리를 정해요';
    lead.classList.add('first');
  } else {
    $('#pinTitle').textContent = '한 번 더!';
    lead.textContent = '방금 정한 4자리를 한 번 더 눌러요';
    lead.classList.add('first');
  }
  renderDots();
}
function renderDots() { $$('#dots i').forEach((d, i) => d.classList.toggle('on', i < L.pin.length)); }

async function pinFull() {
  if (!L.hasPin && !L.pin1) {
    L.pin1 = L.pin; L.pin = '';
    setTimeout(() => { renderPinHead(); }, 160);
    return;
  }
  if (!L.hasPin && L.pin !== L.pin1) {
    L.pin = ''; L.pin1 = '';
    renderPinHead();
    shake($('#dots')); buzz(80);
    $('#pinErr').textContent = '두 번 누른 번호가 달라요. 처음부터 다시 정해요';
    return;
  }
  L.busy = true;
  try {
    const r = await api('/api/student/login', { classId: L.classId, num: L.num, pin: L.pin });
    $('#dots').classList.add('ok');
    saveStu({ token: r.token, classId: L.classId });
    toast(r.first ? '비밀번호를 정했어요! 꼭 기억해요 🔐' : `반가워요, ${r.student?.name || L.name}! 👋`, 'ok');
    setTimeout(() => { $('#dots').classList.remove('ok'); loadMe(); }, 350);
  } catch (e) {
    L.pin = ''; renderDots();
    shake($('#dots')); buzz(80);
    $('#pinErr').textContent = e.message;
    if (e.status === 404) { setTimeout(() => { showStep('num'); L.num = ''; renderNum(); }, 900); }
    else if (e.status !== 401 && e.status !== 429) toast(e.message, 'err');
  } finally { L.busy = false; }
}

function press(el) { el.classList.add('press'); setTimeout(() => el.classList.remove('press'), 90); }

$('#classes').addEventListener('click', (e) => {
  const b = e.target.closest('.cls');
  if (!b) return;
  const c = L.classes.find((x) => x.id === b.dataset.id);
  if (c) pickClass(c);
});
$('#numPad').addEventListener('click', (e) => {
  const b = e.target.closest('.key');
  if (!b) return;
  const k = b.dataset.k;
  buzz();
  if (k === 'del') L.num = L.num.slice(0, -1);
  else if (k === 'ok') { submitNum(); return; }
  else if (L.num.length < 4) L.num = (L.num + k).replace(/^0+/, '');
  renderNum();
});
$('#pinPad').addEventListener('click', (e) => {
  const b = e.target.closest('.key');
  if (!b || L.busy) return;
  const k = b.dataset.k;
  buzz();
  if (k === 'who') { L.num = ''; renderNum(); showStep('num'); return; }
  if (k === 'del') { L.pin = L.pin.slice(0, -1); renderDots(); return; }
  if (L.pin.length >= 4) return;
  L.pin += k;
  $('#pinErr').textContent = '';
  renderDots();
  if (L.pin.length === 4) setTimeout(pinFull, 120);
});
$('#back').addEventListener('click', () => {
  if (L.step === 'pin') { L.pin = ''; L.pin1 = ''; showStep('num'); }
  else if (L.step === 'num') showStep('class');
});
// 컴퓨터 자판으로도
document.addEventListener('keydown', (e) => {
  if ($('#login').hidden) return;
  const pad = L.step === 'num' ? $('#numPad') : L.step === 'pin' ? $('#pinPad') : null;
  if (!pad) return;
  let k = null;
  if (/^\d$/.test(e.key)) k = e.key;
  else if (e.key === 'Backspace') k = 'del';
  else if (e.key === 'Enter' && L.step === 'num') k = 'ok';
  if (k == null) return;
  const btn = pad.querySelector(`[data-k="${k}"]`);
  if (btn) { press(btn); btn.click(); e.preventDefault(); }
});

/* ================= 내 기록 ================= */
let shownPts = 0;
async function loadMe({ quiet = false } = {}) {
  const stu = readStu();
  if (!stu || !stu.token) { showLogin(stu?.classId || ''); return; }
  let r;
  try { r = await api('/api/student/me', null, stu.token); }
  catch (e) {
    if (e.status === 401) {
      clearStu();
      await showLogin(stu.classId || '');
      toast('다시 로그인해 주세요 🙂', 'err');
      return;
    }
    hideBoot();
    if (!$('#me').hidden || quiet) { if (!quiet) toast(e.message, 'err'); return; }
    // 처음 열 때 실패: 로그인은 그대로 두고 다시 해 보기
    $('#me').hidden = true; $('#login').hidden = false;
    showStep('class');
    $('#home').hidden = false;
    $('#classes').innerHTML = `<div class="none"><b>내 기록을 못 불러왔어요</b>${esc(e.message)}<br><br><button class="pill" id="retry">🔄 다시 해 보기</button></div>`;
    $('#retry').onclick = () => { $('#classes').innerHTML = '<div class="none">불러오는 중…</div>'; loadMe(); };
    return;
  }
  renderMe(r);
}

function renderMe(r) {
  const s = r.student, games = r.games || [], log = r.log || [];
  $('#login').hidden = true;
  $('#me').hidden = false;
  hideBoot();
  $('#ava').outerHTML = `<span id="ava">${avatarHtml(s)}</span>`;
  $('#myName').textContent = s.name;
  $('#myClass').textContent = `${s.className || ''} · ${s.num}번`;
  countUp($('#myPts'), shownPts, s.points);
  shownPts = s.points;
  $('#myRank').innerHTML = s.points > 0 && s.pointRank ? `${s.pointRank === 1 ? '👑' : '🏅'} 반에서 <b>${s.pointRank}등</b>` : '';

  const wins = games.filter((g) => g.rank === 1).length;
  const cor = games.reduce((a, g) => a + (g.correct || 0), 0), tot = games.reduce((a, g) => a + (g.total || 0), 0);
  $('#stats').innerHTML = `
    <div class="st"><b>${games.length}</b><span>참가한 게임</span></div>
    <div class="st"><b>${wins}</b><span>🥇 1등</span></div>
    <div class="st"><b>${tot ? Math.round((cor / tot) * 100) + '<small style="font-size:18px">%</small>' : '—'}</b><span>정답률</span></div>`;

  const SHOW = 10;
  const gameRow = (g) => {
    const medal = g.rank <= 3;
    const team = g.mode === 'team' && g.team != null && TEAM[g.team];
    return `<div class="gm">
      <div class="rank ${medal ? 'medal r' + g.rank : ''}">${medal ? MEDAL[g.rank] : `<div><b>${g.rank}등</b><small>/ ${g.of}명</small></div>`}</div>
      <div class="gm-mid">
        <div class="gm-t">${esc(g.title || '워드 레이스')}</div>
        <div class="gm-s"><span>${fmtDay(g.at)}</span>${medal ? `<span>${g.of}명 중 ${g.rank}등</span>` : ''}<span>정답 ${g.correct}/${g.total}</span>${team ? `<span class="team"><i style="background:${team.c}"></i>${team.n}${g.team_rank ? ' ' + g.team_rank + '등' : ''}</span>` : ''}</div>
      </div>
      <div class="gm-p${g.points ? '' : ' zero'}">${g.points ? '+' + fmt(g.points) : '0'}<span class="coin sm">S</span></div>
    </div>`;
  };
  $('#games').innerHTML = games.length
    ? games.slice(0, SHOW).map(gameRow).join('') + (games.length > SHOW ? `<button class="more" id="moreGames">더 보기 (${games.length - SHOW}개) ⌄</button>` : '')
    : '<div class="empty"><b>아직 게임 기록이 없어요</b>수업 시간에 워드 레이스를 하면 여기에 쌓여요 🏁</div>';
  const more = $('#moreGames');
  if (more) more.onclick = () => { more.remove(); $('#games').insertAdjacentHTML('beforeend', games.slice(SHOW).map(gameRow).join('')); };

  $('#log').innerHTML = log.length
    ? log.slice(0, 30).map((l) => `<div class="lg"><div class="lg-t"><b>${esc(l.reason || (l.delta > 0 ? '선생님 지급' : '선생님 차감'))}</b><small>${fmtDay(l.at)} ${fmtTime(l.at)}</small></div><div class="lg-d${l.delta < 0 ? ' neg' : ''}">${l.delta > 0 ? '+' : '−'}${fmt(Math.abs(l.delta))}</div></div>`).join('')
    : '<div class="lg"><div class="lg-t" style="text-align:center;color:var(--sub);padding:8px 0">아직 포인트 내역이 없어요</div></div>';
}

function countUp(el, from, to) {
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = Math.min(1200, 400 + Math.abs(to - from) * 8);
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(from + (to - from) * e));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function hideBoot() { const b = $('#boot'); if (b && !b.classList.contains('out')) { b.classList.add('out'); setTimeout(() => b.remove(), 400); } }

/* 로그아웃 */
$('#logout').addEventListener('click', () => { $('#sheet').hidden = false; });
$('#sheetNo').addEventListener('click', () => { $('#sheet').hidden = true; });
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });
$('#sheetYes').addEventListener('click', () => {
  clearStu();
  $('#sheet').hidden = true;
  shownPts = 0;
  showLogin().then(() => toast('로그아웃했어요 👋'));
});

// 다시 이 화면으로 돌아오면 새로 고침 (게임 끝나고 포인트가 바뀌었을 수 있음)
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#me').hidden) loadMe({ quiet: true }); });
window.addEventListener('storage', (e) => { if (e.key === KEY) { const s = readStu(); if (s?.token) loadMe(); else showLogin(); } });

loadMe();
