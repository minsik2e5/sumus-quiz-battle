// 말랑 워드 레이스 — 학생 폰 컨트롤러
import { fillAvatar, cachedAvatar, renderAvatar, loadClay, emojiFor, colorHex } from './avatar.js';
import * as P from '/shared/protocol.js';
import { connect } from './link.js';

const ITEMS = P.ITEMS;
const TEAM_COLORS = P.TEAM_COLORS;
const TEAM_NAMES = P.TEAM_NAMES;
const CHOICE_COLORS = P.CHOICE_COLORS;
const CHOICE_DARK = ['#d93a5d', '#1f78d6', '#d98b00', '#139c5e'];
const ITEM_ORDER = ['first', 'pic', 'double'];
const KIND_LABEL = { mc_en_ko: '뜻 고르기', mc_ko_en: '단어 고르기', type_ko: '뜻 쓰기', type_en: '철자 쓰기', trivia: '⭐ 상식 퀴즈!', grammar: '✏️ 문법', grammar_type: '✏️ 문법 쓰기' };
// 문법 문제에서는 아이템 이름이 바뀐다
const GRAMMAR_ITEM = { first: { icon: '💡', name: '개념' }, pic: { icon: '✂️', name: '반반' } };
const itemLook = (k) => (S.q && (S.q.kind === 'grammar' || S.q.kind === 'grammar_type') && GRAMMAR_ITEM[k]) || ITEMS[k];
const SHAPES = [
  '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#fff"/></svg>',
  '<svg viewBox="0 0 100 100"><path d="M50 9 Q55 9 58 15 L94 80 Q97 88 88 89 L12 89 Q3 88 6 80 L42 15 Q45 9 50 9Z" fill="#fff"/></svg>',
  '<svg viewBox="0 0 100 100"><rect x="11" y="11" width="78" height="78" rx="14" fill="#fff"/></svg>',
  '<svg viewBox="0 0 100 100"><path d="M50 6 L62 36 L95 38 L69 59 L78 92 L50 74 L22 92 L31 59 L5 38 L38 36Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>',
];

const $ = (id) => document.getElementById(id);
const app = $('app');
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 저장 불가 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};
const SS = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('ko-KR');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ 상태
const S = {
  code: null, pid: null, name: '', avatar: null,
  link: null, joined: false, status: 'idle',
  mode: 'solo', teamPick: 'auto', teamCount: 2, teams: [], count: 0, you: null,
  phase: null, screen: null,
  items: { first: 0, pic: 0, double: 0 },
  q: null, ans: null /* {qi, choice?, text?} */, accQi: -1, sentAt: 0,
  itemQi: -1, hint: null, doubleQi: -1, mate: null /* team 메시지 */,
  paused: false, pausedAt: 0,
  offsets: [], timeUp: false,
  rankHist: [], lastBoardRank: null,
  wantTeamPick: false,
  vib: LS.get('wr.vib') !== '0',
};

const serverNow = () => (S.link && typeof S.link.now === 'function') ? S.link.now() : Date.now() + offset();
function offset() { return S.offsets.length ? Math.max(...S.offsets) : 0; }
function noteTime(now) {
  if (typeof now !== 'number') return;
  S.offsets.push(now - Date.now());
  if (S.offsets.length > 8) S.offsets.shift();
}

// ------------------------------------------------------------------ 작은 도구
function vibrate(p) { if (S.vib && navigator.vibrate) { try { navigator.vibrate(p); } catch { /* */ } } }

function show(id) {
  if (S.screen === id) return;
  document.querySelectorAll('.scr.on').forEach((e) => e.classList.remove('on'));
  $(id).classList.add('on');
  S.screen = id;
  $('vibToggle').classList.toggle('show', id === 's-lobby' || id === 's-team');
  if (id !== 's-q') { $('glowDouble').classList.remove('on'); stopTimer(); }
  if (id !== 's-result') document.querySelectorAll('.confetti i').forEach((e) => e.remove());
}

function toast(text, cls = '', ms = 2200) {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = text;
  const box = $('toasts');
  while (box.children.length > 2) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms);
}

function confetti(n = 36) {
  if (reduced) return;
  const box = $('confetti');
  const h = app.clientHeight;
  box.style.setProperty('--app-h-px', h + 'px');
  const cols = ['#ff5d7d', '#3d9bff', '#ffb21e', '#22c27a', '#ffcf3f', '#b18cff', '#fff'];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.cssText = `--x:${Math.random() * 100}%;--c:${cols[i % cols.length]};--d:${1.6 + Math.random() * 1.4}s;--dl:${Math.random() * .5}s;--dx:${(Math.random() - .5) * 160}px;--r:${(Math.random() - .5) * 1080}deg`;
    frag.appendChild(p);
  }
  box.appendChild(frag);
  setTimeout(() => { [...box.children].slice(0, n).forEach((e) => e.remove()); }, 3600);
}

function josa(name, a, b) { // 받침 있으면 a(이/은), 없으면 b(가/는)
  const c = String(name || '').trim().slice(-1).charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return name + ((c - 0xac00) % 28 ? a : b);
  return name + b;
}

function mix(hexA, hexB, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hexA), b = p(hexB);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

function setTheme(team) {
  const r = document.documentElement.style;
  if (S.mode === 'team' && team != null && TEAM_COLORS[team]) {
    const c = TEAM_COLORS[team];
    r.setProperty('--accent', c);
    r.setProperty('--accent-dark', mix(c, '#000000', .2));
    r.setProperty('--bg1', mix('#fbeef1', c, .2));
    r.setProperty('--bg2', mix('#e6edf9', c, .16));
    r.setProperty('--bg3', mix('#ffffff', c, .28));
    document.querySelector('meta[name=theme-color]').content = mix('#fbeef1', c, .2);
  } else {
    ['--accent', '--accent-dark', '--bg1', '--bg2', '--bg3'].forEach((k) => r.removeProperty(k));
    document.querySelector('meta[name=theme-color]').content = '#fbeef1';
  }
}

// 화면 꺼짐 방지
let wakeLock = null;
async function keepAwake() {
  if (!S.joined || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  if (wakeLock && !wakeLock.released) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* 지원 안 함/거부 */ }
}

// 키보드 위로 입력칸 유지 (visualViewport)
let baseH = 0;
function onViewport() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : window.innerHeight;
  const top = vv ? vv.offsetTop : 0;
  baseH = Math.max(baseH, window.innerHeight, h);
  document.documentElement.style.setProperty('--app-h', h + 'px');
  document.documentElement.style.setProperty('--vv-top', top + 'px');
  const focused = document.activeElement && document.activeElement.tagName === 'INPUT';
  document.body.classList.toggle('kb', focused && h < baseH - 120);
}
if (window.visualViewport) {
  visualViewport.addEventListener('resize', onViewport);
  visualViewport.addEventListener('scroll', onViewport);
}
window.addEventListener('resize', onViewport);
window.addEventListener('orientationchange', () => { baseH = 0; setTimeout(onViewport, 300); });
document.addEventListener('focusin', () => setTimeout(onViewport, 50));
document.addEventListener('focusout', () => setTimeout(() => { onViewport(); window.scrollTo(0, 0); }, 80));
onViewport();

// 페이지 자체가 옆/아래로 밀리지 않게 (입력칸 포커스·scrollIntoView 등)
window.addEventListener('scroll', () => { if (window.scrollX || (window.scrollY && !document.body.classList.contains('kb'))) window.scrollTo(0, 0); }, { passive: true });
app.addEventListener('scroll', () => { if (app.scrollLeft || app.scrollTop) { app.scrollLeft = 0; app.scrollTop = 0; } }, { passive: true });
document.querySelectorAll('.scr:not(.scroll)').forEach((sc) => sc.addEventListener('scroll', () => { sc.scrollLeft = 0; sc.scrollTop = 0; }, { passive: true }));

// 길게 눌러 메뉴/확대 방지 (입력칸 제외)
document.addEventListener('contextmenu', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
// iOS: 스크롤 영역이 아닌 곳에서 당겨서 새로고침/바운스 막기
document.addEventListener('touchmove', (e) => {
  if (!e.target.closest || !e.target.closest('.scroll, .mates')) e.preventDefault();
}, { passive: false });

// ------------------------------------------------------------------ 시작
function codeFromUrl() {
  const u = new URL(location.href);
  const c = u.searchParams.get('code') || (location.pathname.match(/\/p\/(\d{4})/) || [])[1];
  return c && /^\d{4}$/.test(c) ? c : null;
}

async function checkRoom(code) {
  try {
    const r = await fetch(`/api/room/${code}`, { cache: 'no-store' });
    if (!r.ok) return r.status === 404 ? false : null;
    const j = await r.json();
    S.room = j.exists ? { classId: j.classId || null, className: j.className || '' } : null;
    return !!j.exists;
  } catch { return null; } // 네트워크 문제: 일단 진행
}

function loadSaved() {
  S.name = LS.get('wr.name') || '';
  try { S.avatar = JSON.parse(LS.get('wr.avatar') || 'null'); } catch { S.avatar = null; }
}

async function boot() {
  loadSaved();
  const code = codeFromUrl();
  if (!code) { showCode(); return; }
  await enterCode(code, true);
}

async function enterCode(code, fromUrl) {
  $('bootText').textContent = '방을 찾는 중…';
  if (fromUrl) show('s-boot');
  const ok = await checkRoom(code);
  if (ok === false) { showCode(code, '방을 찾을 수 없어요. 번호를 다시 확인해요!'); return; }
  S.code = code;
  if (codeFromUrl() !== code) history.replaceState(null, '', `/play?code=${code}`);
  S.pid = LS.get('wr.pid.' + code);
  if (S.room && S.room.classId) {
    // 명단 반 방: 번호 + 비밀번호로 들어온다
    const stu = loadStu();
    if (!stu || stu.classId !== S.room.classId) { showLogin(); return; }
    S.stu = stu;
    S.name = stu.student.name;
    if (stu.student.avatar && !S.avatar) S.avatar = stu.student.avatar;
    if (S.pid && S.avatar) { startLink(); return; }
    showJoin();
    return;
  }
  S.stu = null;
  if (S.pid && S.name && S.avatar) { startLink(); return; }  // 다시 접속: 바로 대기실로
  showJoin();
}

// ------------------------------------------------------------------ 반 명단 로그인 (번호 + 비밀번호 4자리)
function loadStu() { try { return JSON.parse(LS.get('wr.stu') || 'null'); } catch { return null; } }
const L = { num: '', who: null };
function showLogin(err = '') {
  show('s-login');
  $('loginClass').textContent = `🏫 ${S.room?.className || '우리 반'}`;
  loginStep('num');
  $('numInput').value = L.num || '';
  loginMsg(err || '선생님이 알려준 내 번호를 넣어요', !!err);
}
function loginMsg(t, err) { $('loginMsg').textContent = t; $('loginMsg').classList.toggle('err', !!err); if (err) vibrate(100); }
function loginStep(step) {
  L.step = step;
  $('loginStepNum').hidden = step !== 'num';
  $('loginStepPin').hidden = step !== 'pin';
  $('loginBack').hidden = step !== 'pin';
  $('loginGo').textContent = step === 'num' ? '다음' : (L.who && !L.who.hasPin ? '비밀번호 정하기' : '들어가기');
}
const postJson = async (url, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ error: '서버 응답이 이상해요' }));
};
let loginBusy = false;
async function loginNext() {
  if (loginBusy) return;
  loginBusy = true;
  try {
    if (L.step === 'num') {
      const num = $('numInput').value.replace(/\s/g, '');
      if (!num) { loginMsg('번호를 써 주세요', true); return; }
      loginMsg('확인하는 중…');
      const j = await postJson('/api/student/check', { classId: S.room.classId, num });
      if (!j.exists) { loginMsg('명단에 없는 번호예요. 선생님께 물어봐요!', true); return; }
      L.num = num; L.who = j;
      $('loginWho').innerHTML = `${esc(j.name)}<small>${esc(num)}번 · 맞으면 비밀번호를 넣어요</small>`;
      $('pinLbl').textContent = j.hasPin ? '비밀번호 4자리' : '처음이에요! 비밀번호 4자리를 정해요';
      $('pin2Wrap').hidden = j.hasPin;
      $('pinInput').value = ''; $('pin2Input').value = '';
      loginStep('pin');
      loginMsg(j.hasPin ? '' : '잊지 않게 꼭 기억해요 🔑');
      setTimeout(() => $('pinInput').focus(), 60);
      return;
    }
    const pin = $('pinInput').value;
    if (!/^\d{4}$/.test(pin)) { loginMsg('숫자 4자리를 넣어요', true); return; }
    if (!L.who.hasPin && $('pin2Input').value !== pin) { loginMsg('두 비밀번호가 달라요', true); return; }
    loginMsg('들어가는 중…');
    const j = await postJson('/api/student/login', { classId: S.room.classId, num: L.num, pin });
    if (!j.token) { loginMsg(j.error || '들어갈 수 없어요', true); $('pinInput').value = ''; return; }
    S.stu = { token: j.token, classId: S.room.classId, student: j.student };
    LS.set('wr.stu', JSON.stringify(S.stu));
    S.name = j.student.name;
    if (j.student.avatar) S.avatar = j.student.avatar;
    if (j.first) toast('비밀번호를 정했어요! 🔑', 'ok');
    showJoin();
  } finally { loginBusy = false; }
}
$('loginGo').addEventListener('click', loginNext);
$('numInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') loginNext(); });
$('pinInput').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); if (e.target.value.length === 4 && L.who?.hasPin) loginNext(); });
$('pin2Input').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); if (e.target.value.length === 4) loginNext(); });
$('loginBack').addEventListener('click', () => { loginStep('num'); loginMsg('선생님이 알려준 내 번호를 넣어요'); });

// ------------------------------------------------------------------ 방 코드 화면
function showCode(code = '', err = '') {
  show('s-code');
  const inp = $('codeInput');
  inp.value = code;
  const msg = $('codeMsg');
  msg.textContent = err || '빔 화면에 보이는 번호를 넣어요';
  msg.classList.toggle('err', !!err);
  if (err) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); vibrate(120); }
}
$('codeInput').addEventListener('input', (e) => {
  const v = e.target.value.replace(/\D/g, '').slice(0, 4);
  if (v !== e.target.value) e.target.value = v;
  if (v.length === 4) submitCode();
});
$('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitCode(); });
$('codeGo').addEventListener('click', submitCode);
let codeBusy = false;
async function submitCode() {
  const v = $('codeInput').value.trim();
  if (!/^\d{4}$/.test(v)) { showCode(v, '숫자 4자리를 넣어요'); return; }
  if (codeBusy) return;
  codeBusy = true;
  $('codeMsg').textContent = '확인하는 중…';
  $('codeMsg').classList.remove('err');
  $('codeInput').blur();
  try { await enterCode(v, false); } finally { codeBusy = false; }
}

// ------------------------------------------------------------------ 이름 + 캐릭터
const FALLBACK = {
  ANIMALS: ['bear', 'cat', 'dog', 'rabbit', 'fox', 'panda', 'pig', 'frog', 'chick', 'penguin', 'tiger', 'koala'].map((id) => ({ id, name: id })),
  COLORS: ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'],
  ACCS: [{ id: 'none', name: '없음' }],
};
let CL = FALLBACK;

// 색은 서버와 같게 COLORS 인덱스(0~9)로 주고받는다
const colorIdx = (c) => {
  if (typeof c === 'number') return c >= 0 && c < CL.COLORS.length ? c : 0;
  const i = CL.COLORS.findIndex((x) => x.toLowerCase() === String(c).toLowerCase());
  return i < 0 ? 0 : i;
};
function randomSpec() {
  let r = null;
  if (CL.randomAvatar) { try { r = CL.randomAvatar(); } catch { /* */ } }
  if (!r) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    r = { animal: pick(CL.ANIMALS).id, color: Math.floor(Math.random() * CL.COLORS.length), acc: pick(CL.ACCS).id };
  }
  return { animal: r.animal, color: colorIdx(r.color), acc: r.acc || 'none' };
}

function validSpec(s) {
  return s && CL.ANIMALS.some((a) => a.id === s.animal) && Number.isInteger(s.color) && s.color >= 0 && s.color < CL.COLORS.length && CL.ACCS.some((a) => a.id === (s.acc || 'none'));
}

async function showJoin() {
  show('s-join');
  $('joinCode').textContent = S.code;
  $('nameInput').value = S.name;
  $('nameInput').hidden = !!S.stu;
  $('nameFixed').hidden = !S.stu;
  if (S.stu) $('nameFixed').textContent = S.stu.student.name;
  $('joinErr').textContent = '';
  if (!validSpec(S.avatar)) S.avatar = S.avatar && S.avatar.animal ? { animal: S.avatar.animal, color: colorIdx(S.avatar.color), acc: S.avatar.acc || 'none' } : randomSpec();
  if (!validSpec(S.avatar)) S.avatar = randomSpec();
  drawMaker();
  const clay = await loadClay();
  if (clay && clay.ANIMALS) {
    CL = { ANIMALS: clay.ANIMALS, COLORS: clay.COLORS || FALLBACK.COLORS, ACCS: clay.ACCS || FALLBACK.ACCS, randomAvatar: clay.randomAvatar };
    if (!validSpec(S.avatar)) S.avatar = randomSpec();
    drawMaker();
    // 그리드 그림을 하나씩 (이미 캐시돼 있으면 즉시)
    for (const [i, a] of CL.ANIMALS.entries()) {
      if (S.screen !== 's-join') break;
      const cell = $('animalGrid').children[i];
      if (cell && !cell.querySelector('img')) {
        const u = await renderAvatar(gridSpec(a, i), 128);
        if (u && cell.isConnected) cell.querySelector('.ph').innerHTML = `<img alt="" src="${u}">`;
      }
    }
  }
}

const gridSpec = (a, i) => ({ animal: a.id, color: a.color ? colorIdx(a.color) : (i * 3) % CL.COLORS.length, acc: 'none' });

function drawMaker() {
  const av = S.avatar;
  $('animalGrid').innerHTML = CL.ANIMALS.map((a, i) => {
    const u = cachedAvatar(gridSpec(a, i), 128);
    return `<button type="button" class="animal${a.id === av.animal ? ' sel' : ''}" data-a="${esc(a.id)}" aria-label="${esc(a.name)}">
      <span class="ph">${u ? `<img alt="" src="${u}">` : `<span class="av-ph">${a.emoji || emojiFor(a.id)}</span>`}</span>
      <span class="nm">${esc(a.name)}</span></button>`;
  }).join('');
  $('swatches').innerHTML = CL.COLORS.map((c, i) => `<button type="button" class="sw${i === av.color ? ' sel' : ''}" data-c="${i}" style="background:${esc(c)}" aria-label="색 ${i + 1}"></button>`).join('');
  $('accChips').innerHTML = CL.ACCS.map((a) => `<button type="button" class="acc${a.id === (av.acc || 'none') ? ' sel' : ''}" data-acc="${esc(a.id)}">${a.emoji && a.id !== 'none' ? a.emoji + ' ' : ''}${esc(a.name)}</button>`).join('');
  fillAvatar($('preview'), av, 256, { render: true });
}

function setSpec(patch) {
  S.avatar = { ...S.avatar, ...patch };
  document.querySelectorAll('#animalGrid .animal').forEach((b) => b.classList.toggle('sel', b.dataset.a === S.avatar.animal));
  document.querySelectorAll('#swatches .sw').forEach((b) => b.classList.toggle('sel', +b.dataset.c === S.avatar.color));
  document.querySelectorAll('#accChips .acc').forEach((b) => b.classList.toggle('sel', b.dataset.acc === (S.avatar.acc || 'none')));
  fillAvatar($('preview'), S.avatar, 256, { render: true, pop: true });
  vibrate(8);
}
$('animalGrid').addEventListener('click', (e) => { const b = e.target.closest('.animal'); if (b) setSpec({ animal: b.dataset.a }); });
$('swatches').addEventListener('click', (e) => { const b = e.target.closest('.sw'); if (b) setSpec({ color: +b.dataset.c }); });
$('accChips').addEventListener('click', (e) => { const b = e.target.closest('.acc'); if (b) setSpec({ acc: b.dataset.acc }); });
$('diceBtn').addEventListener('click', () => { setSpec(randomSpec()); });
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); });
$('joinGo').addEventListener('click', () => {
  if (document.activeElement === $('nameInput')) $('nameInput').blur();
  setTimeout(submitJoin, 30); // 한글 조합이 끝난 뒤 값 읽기
});

function submitJoin() {
  if (S.stu) {
    LS.set('wr.avatar', JSON.stringify(S.avatar));
    S.stu.student.avatar = S.avatar;
    LS.set('wr.stu', JSON.stringify(S.stu));
    fetch('/api/student/avatar', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + S.stu.token }, body: JSON.stringify({ avatar: S.avatar }) }).catch(() => {});
    renderAvatar(S.avatar, 256);
    startLink();
    return;
  }
  const name = $('nameInput').value.trim().replace(/\s+/g, ' ');
  const len = [...name].length;
  if (len < 1) { $('joinErr').textContent = '이름을 써 주세요!'; $('nameInput').focus(); vibrate(80); return; }
  if (len > 8) { $('joinErr').textContent = '이름은 8자까지예요'; vibrate(80); return; }
  S.name = name;
  LS.set('wr.name', name);
  LS.set('wr.avatar', JSON.stringify(S.avatar));
  // 미리 보기에 쓰는 이미지가 아직이면 만들어 둔다 (이후 화면은 캐시만 사용)
  renderAvatar(S.avatar, 256);
  startLink();
}

// ------------------------------------------------------------------ 연결
function startLink() {
  $('bootText').textContent = '들어가는 중…';
  show('s-boot');
  if (S.link) { S.link.close(); S.link = null; }
  S.link = connect({
    code: S.code,
    onOpen: sendJoin,
    onMessage: onMsg,
    onStatus: onStatus,
  });
}

function sendJoin() {
  const m = { t: 'join', name: S.name, avatar: S.avatar };
  if (S.stu) m.token = S.stu.token;
  if (S.pid) m.pid = S.pid;
  if (S.you && S.you.team != null) m.team = S.you.team;
  S.link.send(m);
}

let netTimer = 0;
function onStatus(st) {
  S.status = st;
  clearTimeout(netTimer);
  if (st === 'open') { $('ovNet').classList.remove('on'); $('ovSleep').classList.remove('on'); return; }
  if (st === 'sleep') { $('ovNet').classList.remove('on'); $('ovSleep').classList.add('on'); return; }
  if (st === 'kicked') { H.kicked(); return; }
  if (st === 'noroom') { H.error({ msg: '방이 없어요' }); return; }
  if (st === 'replaced') {
    $('ovNet').classList.remove('on');
    showMsg('📱', '다른 곳에서 접속했어요', '같은 이름으로 다른 탭이나 폰에서 들어왔어요.\n이 폰에서 계속하려면 아래 버튼을 눌러요', '여기서 계속하기', () => { S.screen = null; $('bootText').textContent = '다시 들어가는 중…'; show('s-boot'); S.link.wake(); });
    return;
  }
  if (!S.joined && S.screen === 's-boot' && st === 'reconnecting') $('bootText').textContent = '연결하는 중… 잠깐만요';
  if (st === 'closed' || st === 'connecting' || st === 'reconnecting') {
    netTimer = setTimeout(() => { if (S.status !== 'open' && S.status !== 'sleep' && S.joined) $('ovNet').classList.add('on'); }, 900);
  }
}
$('sleepBtn').addEventListener('click', () => {
  $('ovSleep').classList.remove('on');
  if (S.link) S.link.wake();
  else startLink();
});

function send(m) { if (S.link) S.link.send(m); }

// ------------------------------------------------------------------ 메시지
function onMsg(m) {
  noteTime(m.now);
  const h = H[m.t];
  if (h) { try { h(m); } catch (e) { console.error('[play] 처리 실패', m.t, e); } }
}

const H = {
  points(m) { S.points = m; showPoints(m); },
  welcome(m) {
    S.joined = true;
    if (m.pid) { S.pid = m.pid; LS.set('wr.pid.' + S.code, m.pid); }
    takeRoom(m);
    if (m.items) S.items = { ...m.items };
    S.phase = m.phase;
    S.paused = !!m.paused;
    $('ovPause').classList.toggle('on', S.paused);
    $('ovNet').classList.remove('on');
    keepAwake();
    if (m.teamState && typeof m.teamState === 'object') S.mate = m.teamState;
    switch (m.phase) {
      case 'lobby': showLobby(); break;
      case 'countdown':
        if (m.countdown && m.countdown.endsAt) showCountdown(m.countdown.endsAt);
        else showWait('곧 시작해요!', '준비하세요 💪');
        break;
      case 'question':
        if (m.question) {
          restoreQuestion(m);
          if (S.paused && m.remaining != null && S.q) { S.pausedAt = serverNow(); S.q.endsAt = S.pausedAt + m.remaining; }
        } else showWait('문제 진행 중!', '다음 문제부터 참여해요');
        break;
      case 'reveal':
        if (m.result) { if (S.screen !== 's-result') showResult(m.result); }
        else showWait('정답 공개 중!', '빔 화면을 봐요 👀');
        break;
      case 'board':
        if (m.board) { if (S.screen !== 's-board') showBoard(m.board); }
        else showWait('중간 순위 발표!', '빔 화면을 봐요 👀');
        break;
      case 'final':
        if (S.screen !== 's-final') showFinal(m.final || { rank: S.you?.rank, of: S.count, score: S.you?.score });
        break;
      default: showLobby();
    }
  },
  lobby(m) {
    takeRoom(m);
    if (m.items) S.items = { ...m.items };
    if (m.teamState && typeof m.teamState === 'object') S.mate = m.teamState;
    if (S.phase === 'lobby' || !S.phase) { S.phase = 'lobby'; showLobby(); }
  },
  countdown(m) { S.phase = 'countdown'; showCountdown(m.endsAt); },
  question(m) { S.phase = 'question'; startQuestion(m); },
  accepted(m) {
    if (!S.q || m.qi !== S.q.qi) return;
    S.accQi = m.qi;
    $('sentText').innerHTML = '<span class="ok">✓ 접수됐어요!</span> 다른 친구들을 기다리는 중…';
  },
  hint(m) {
    if (m.items) S.items = { ...m.items };
    if (!S.q || m.qi !== S.q.qi) { renderItems(); return; }
    if (m.none) { // 이 문제엔 그림이 없음 → 아이템 안 씀
      S.itemQi = -1; S.itemPending = -1; S.hint = null;
      toast(m.msg ? `${m.msg} (아이템은 그대로!)` : '이 문제는 그림 힌트가 없어요 🤔 (아이템은 그대로!)');
      renderItems();
      return;
    }
    S.itemPending = -1;
    S.itemQi = m.qi;
    S.hint = m;
    SS.set('wr.hint.' + S.code, m);
    if (m.item === 'double' || m.double) S.doubleQi = m.qi;
    renderHint(true);
    renderItems();
  },
  team(m) {
    S.mate = m;
    if (m.items) S.items = { ...m.items };
    if (S.q && m.qi === S.q.qi && m.used) S.itemQi = m.qi;
    renderStrip();
    renderItems();
  },
  result(m) { S.phase = 'reveal'; showResult(m); },
  board(m) { S.phase = 'board'; showBoard(m); },
  final(m) { S.phase = 'final'; showFinal(m); },
  paused(m) {
    S.paused = true; S.pausedAt = serverNow();
    if (S.q && m.remaining != null) S.q.endsAt = S.pausedAt + m.remaining;
    $('ovPause').classList.add('on');
  },
  resumed(m) {
    if (S.q) {
      if (m.endsAt) S.q.endsAt = m.endsAt;
      else if (S.pausedAt) S.q.endsAt += serverNow() - S.pausedAt;
    }
    S.paused = false;
    $('ovPause').classList.remove('on');
  },
  kicked() {
    LS.del('wr.pid.' + S.code);
    S.pid = null; S.joined = false;
    if (S.link) { S.link.close(); S.link = null; }
    $('ovNet').classList.remove('on'); $('ovPause').classList.remove('on');
    setTheme(null);
    showMsg('👋', '선생님이 내보냈어요', '다시 들어가려면 아래 버튼을 눌러요', '다시 들어가기', () => { location.href = `/play?code=${S.code}`; });
  },
  sleep() { onStatus('sleep'); },
  error(m) {
    const msg = String(m.msg || '');
    if (m.code === 'login') {
      LS.del('wr.stu'); S.stu = null; S.joined = false;
      if (S.link) { S.link.close(); S.link = null; }
      $('ovNet').classList.remove('on');
      if (S.room && S.room.classId) { showLogin(msg || '다시 로그인해 주세요'); return; }
    }
    if (/방이 없|없는 방|not.?found/i.test(msg)) {
      if (S.link) { S.link.close(); S.link = null; }
      S.joined = false;
      $('ovNet').classList.remove('on');
      showCode(S.code || '', '방을 찾을 수 없어요. 번호를 다시 확인해요!');
      return;
    }
    if (!S.joined) { showJoin(); $('joinErr').textContent = msg || '들어갈 수 없어요'; return; }
    if (msg) toast(msg);
    // 아이템 요청이 거절되면 다시 쓸 수 있게
    if (S.q && S.itemPending === S.q.qi && !S.hint) { S.itemQi = -1; S.items = { ...S.itemsBefore }; S.itemPending = -1; renderItems(); }
  },
};

function takeRoom(m) {
  if (m.mode) S.mode = m.mode;
  if (m.teamPick) S.teamPick = m.teamPick;
  if (m.teamCount) S.teamCount = m.teamCount;
  if (Array.isArray(m.teams)) S.teams = m.teams;
  if (typeof m.count === 'number') S.count = m.count;
  if (m.you) {
    S.you = { ...(S.you || {}), ...m.you };
    if (m.you.name) S.name = m.you.name;
    if (m.you.avatar) S.avatar = m.you.avatar;
  }
  setTheme(S.you ? S.you.team : null);
  paintMe();
}

function paintMe() {
  document.querySelectorAll('[data-rec]').forEach((a) => { a.hidden = !S.stu; });
  document.querySelectorAll('[data-me-name]').forEach((e) => { e.textContent = S.name; });
  document.querySelectorAll('[data-me-avatar]').forEach((e) => {
    const size = e.classList.contains('sm') ? 128 : 256;
    if (e.dataset.sig && e.dataset.sig.includes(`.${S.avatar?.animal}.`) && e.dataset.sig.includes(String(S.avatar?.color).replace('#', ''))) return;
    fillAvatar(e, S.avatar, size);
  });
}

// ------------------------------------------------------------------ 대기실 / 팀
const teamCount = (t) => {
  const v = S.teams[t];
  if (v == null) return 0;
  return typeof v === 'number' ? v : (v.members ?? v.count ?? 0);
};

function showLobby() {
  const team = S.mode === 'team';
  const myTeam = S.you ? S.you.team : null;
  if (team && S.teamPick === 'choose' && (myTeam == null || S.wantTeamPick)) { showTeamPick(); return; }
  S.wantTeamPick = false;
  $('lobbyTitle').textContent = '선생님이 곧 시작해요!';
  let sub = `지금 <b>${S.count || 1}</b>명이 들어왔어요`;
  const banner = $('teamBanner');
  if (team && myTeam != null) {
    banner.textContent = `${TEAM_NAMES[myTeam]}이 되었어요!`;
    banner.classList.add('on');
    sub += ` · 우리 팀 <b>${teamCount(myTeam) || 1}</b>명`;
  } else banner.classList.remove('on');
  $('lobbySub').innerHTML = sub;
  $('changeTeam').hidden = !(team && S.teamPick === 'choose');
  show('s-lobby');
}

function showWait(title, sub) {
  $('teamBanner').classList.toggle('on', S.mode === 'team' && S.you && S.you.team != null);
  if (S.mode === 'team' && S.you && S.you.team != null) $('teamBanner').textContent = TEAM_NAMES[S.you.team];
  $('lobbyTitle').textContent = title;
  $('lobbySub').innerHTML = esc(sub) + (S.you && S.you.score != null ? ` · 내 점수 <b>${num(S.you.score)}</b>` : '');
  $('changeTeam').hidden = true;
  show('s-lobby');
}

function showTeamPick() {
  const n = Math.max(2, Math.min(4, S.teamCount || 2));
  const g = $('teamGrid');
  g.className = 'team-grid' + (n === 4 ? ' n4' : '');
  g.innerHTML = Array.from({ length: n }, (_, t) =>
    `<button type="button" class="team-btn${S.you && S.you.team === t ? ' mine' : ''}" data-t="${t}" style="--tc:${TEAM_COLORS[t]}">
      <span class="tn">${TEAM_NAMES[t]}</span><span class="tc">${teamCount(t)}명</span></button>`).join('');
  show('s-team');
}
$('teamGrid').addEventListener('click', (e) => {
  const b = e.target.closest('.team-btn');
  if (!b) return;
  const t = +b.dataset.t;
  vibrate(20);
  if (S.you && S.you.team === t) { S.wantTeamPick = false; showLobby(); return; }
  // 즉시 반영 (서버 lobby 로 확정)
  const prev = S.you ? S.you.team : null;
  if (Array.isArray(S.teams) && typeof S.teams[t] === 'number') {
    if (prev != null && S.teams[prev] > 0) S.teams[prev]--;
    S.teams[t]++;
  }
  S.you = { ...(S.you || {}), team: t };
  setTheme(t);
  document.querySelectorAll('.team-btn').forEach((x) => x.classList.toggle('mine', x === b));
  send({ t: 'pickTeam', team: t });
  S.wantTeamPick = false;
  setTimeout(() => { if (S.phase === 'lobby') showLobby(); }, 320);
});
$('changeTeam').addEventListener('click', () => { S.wantTeamPick = true; showTeamPick(); });
$('vibToggle').addEventListener('click', () => {
  S.vib = !S.vib;
  LS.set('wr.vib', S.vib ? '1' : '0');
  $('vibToggle').classList.toggle('off', !S.vib);
  toast(S.vib ? '진동 켜짐 📳' : '진동 꺼짐');
  vibrate(30);
});
$('vibToggle').classList.toggle('off', !S.vib);

// ------------------------------------------------------------------ 카운트다운
let countRaf = 0;
function showCountdown(endsAt) {
  show('s-count');
  cancelAnimationFrame(countRaf);
  let last = null;
  const el = $('countNum');
  const loop = () => {
    const left = endsAt - serverNow();
    const v = left > 0 ? String(Math.min(3, Math.ceil(left / 1000))) : '시작!';
    if (v !== last) {
      last = v;
      el.textContent = v;
      el.style.fontSize = v.length > 1 ? '110px' : '';
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
      vibrate(v === '시작!' ? 60 : 20);
    }
    if (left > -1500 && S.screen === 's-count') countRaf = requestAnimationFrame(loop);
  };
  loop();
}

// ------------------------------------------------------------------ 문제
const isType = (k) => k === 'type_ko' || k === 'type_en' || k === 'grammar_type';

function startQuestion(q) {
  if (q && q.kind === 'grammar' && q.gtype === 'type') q.kind = 'grammar_type'; // 문법 쓰기 = 입력칸
  const same = S.q && S.q.qi === q.qi && S.phase === 'question' && S.screen === 's-q';
  S.q = { ...q };
  if (q.timeLimit && q.timeLimit < 1000) S.q.timeMs = q.timeLimit * 1000; else S.q.timeMs = q.timeLimit || 15000;
  if (same) return; // 중복 수신
  S.ans = null; S.accQi = -1; S.timeUp = false;
  S.hint = null; S.itemQi = -1; S.itemPending = -1;
  if (S.mate && S.mate.qi !== q.qi) S.mate = { ...S.mate, qi: q.qi, used: null, answered: 0, members: (S.mate.members || []).map((x) => ({ ...x, answered: false })) };
  renderQuestion();
  show('s-q');
  startTimer();
  vibrate(25);
  if (isType(q.kind)) setTimeout(() => { if (S.screen === 's-q' && !S.ans) $('typeInput').focus({ preventScroll: true }); }, 380);
}

function restoreQuestion(m) {
  const q = m.question;
  if (q && q.kind === 'grammar' && q.gtype === 'type') q.kind = 'grammar_type';
  const saved = SS.get('wr.ans.' + S.code);
  const sameAsLocal = S.q && S.q.qi === q.qi;
  const localAns = (S.ans && S.ans.qi === q.qi) ? S.ans : (saved && saved.qi === q.qi ? saved : null);
  const localHint = (S.hint && S.hint.qi === q.qi) ? S.hint : (SS.get('wr.hint.' + S.code)?.qi === q.qi ? SS.get('wr.hint.' + S.code) : null);
  if (!sameAsLocal || S.screen !== 's-q') {
    S.q = null;
    startQuestion(q);
  } else {
    S.q = { ...S.q, ...q, timeMs: S.q.timeMs };
  }
  const h = m.hint || localHint;
  if (h && h.qi === q.qi) { S.hint = h; S.itemQi = q.qi; if (h.item === 'double' || h.double) S.doubleQi = q.qi; renderHint(false); }
  if (m.myAnswer) {
    markAnswered(localAns || { qi: q.qi }, false);
    S.accQi = q.qi;
    $('sentText').innerHTML = '<span class="ok">✓ 접수됐어요!</span> 다른 친구들을 기다리는 중…';
  } else if (localAns) {
    // 보냈는데 서버가 못 받았으면 다시 보낸다 (답 상태를 잃지 않음)
    markAnswered(localAns, false);
    send({ t: 'answer', qi: q.qi, ...(localAns.text != null ? { text: localAns.text } : { choice: localAns.choice }) });
  }
  renderItems();
  renderStrip();
}

function renderQuestion() {
  const q = S.q;
  $('qN').textContent = `${q.n || q.qi + 1}/${q.total || '?'}`;
  const kind = $('qKind');
  kind.textContent = q.isTrivia || q.kind === 'trivia' ? KIND_LABEL.trivia : (KIND_LABEL[q.kind] || '문제');
  kind.classList.toggle('trivia', !!(q.isTrivia || q.kind === 'trivia'));
  $('qScore').textContent = S.you && S.you.score ? `${num(S.you.score)}점` : '';
  const body = document.querySelector('#s-q .q-body');
  body.classList.toggle('typing', isType(q.kind));
  body.classList.remove('hurry-on');
  $('sent').classList.remove('on');
  $('sentText').textContent = '다른 친구들을 기다리는 중…';
  $('hintSlot').classList.remove('on');
  $('hintSlot').innerHTML = '';
  $('glowDouble').classList.remove('on');
  $('tbar').classList.remove('hurry');
  if (isType(q.kind)) {
    const word = String(q.prompt || '');
    $('typeWord').textContent = word;
    $('typeWord').classList.toggle('long', [...word].length > 9);
    $('typePos').textContent = q.pos ? `(${q.pos})` : '';
    $('typeAsk').textContent = q.kind === 'type_ko' ? '뜻을 한글로 써요' : q.kind === 'grammar_type' ? '영어로 써요' : '영어 단어를 써요';
    if (q.kind === 'grammar_type') $('typeWord').classList.add('long');
    const inp = $('typeInput');
    inp.value = '';
    inp.disabled = false;
    inp.lang = q.kind === 'type_ko' ? 'ko' : 'en';
    inp.setAttribute('autocapitalize', 'off');
    inp.placeholder = q.kind === 'type_ko' ? '뜻 입력 (한글)' : 'spelling';
    inp.maxLength = 40;
    $('typeGo').disabled = false;
    renderSlots();
  } else {
    const nC = Array.isArray(q.choices) && q.choices.length >= 2 ? Math.min(4, q.choices.length) : 4;
    const ox = q.gtype === 'ox';
    $('mcGrid').className = 'mc-grid' + (nC === 2 ? ' two' : '') + (ox ? ' ox' : '');
    $('mcGrid').innerHTML = Array.from({ length: nC }, (_, i) => i).map((i) =>
      `<button type="button" class="mc" data-i="${i}" style="--cc:${CHOICE_COLORS[i]};--cd:${CHOICE_DARK[i]}" aria-label="${ox ? q.choices[i] : (i + 1) + '번'}">
        ${ox ? `<span class="oxl">${i === 0 ? 'O' : 'X'}</span>` : SHAPES[i]}${ox ? '' : `<span class="num">${i + 1}</span>`}</button>`).join('');
  }
  renderItems();
  renderStrip();
}

function renderSlots() {
  const q = S.q;
  const box = $('slots');
  if (!q || q.kind !== 'type_en' || !q.len) { box.innerHTML = ''; return; }
  const typed = [...$('typeInput').value.replace(/\s/g, '')];
  const hintFirst = S.hint && S.hint.first ? String(S.hint.first).trim()[0] : '';
  box.className = 'slots' + (q.len > 9 ? ' many' : '');
  let html = '';
  for (let i = 0; i < q.len; i++) {
    const ch = typed[i];
    if (ch) html += `<span class="slot f${i >= q.len ? ' x' : ''}">${esc(ch)}</span>`;
    else if (i === 0 && hintFirst) html += `<span class="slot hint">${esc(hintFirst)}</span>`;
    else html += '<span class="slot"></span>';
  }
  if (typed.length > q.len) html += `<span class="slot f x">+${typed.length - q.len}</span>`;
  box.innerHTML = html;
}

// 시간 막대 (rAF, transform 만)
let tRaf = 0;
function startTimer() {
  cancelAnimationFrame(tRaf);
  const bar = $('tbar');
  const body = document.querySelector('#s-q .q-body');
  let hurry = false;
  const loop = () => {
    if (S.screen !== 's-q' || !S.q) return;
    const left = S.paused ? (S.q.endsAt - S.pausedAt) : (S.q.endsAt - serverNow());
    const frac = Math.max(0, Math.min(1, left / S.q.timeMs));
    bar.style.transform = `scaleX(${frac})`;
    const h = left <= 5000 && left > 0;
    if (h !== hurry) {
      hurry = h;
      bar.classList.toggle('hurry', h);
      body.classList.toggle('hurry-on', h && !S.ans);
    }
    if (left <= 0 && !S.timeUp && !S.paused) onTimeUp();
    tRaf = requestAnimationFrame(loop);
  };
  loop();
}
function stopTimer() { cancelAnimationFrame(tRaf); }

function onTimeUp() {
  S.timeUp = true;
  document.querySelector('#s-q .q-body').classList.remove('hurry-on');
  renderItems();
  if (S.ans) return;
  // 입력 중이던 글자는 시간이 끝나면 버리지 말고 마지막으로 보내 본다 (서버가 판단)
  $('mcGrid').classList.add('done');
  $('typeInput').disabled = true;
  $('typeGo').disabled = true;
  $('typeInput').blur();
  const sent = $('sent');
  sent.querySelector('.sent-ico').textContent = '⏰';
  sent.querySelector('.sent-title').textContent = '시간 끝!';
  $('sentText').textContent = '정답 공개를 기다려요…';
  sent.classList.add('on');
}

function canAnswer() { return S.screen === 's-q' && S.q && !S.ans && !S.timeUp && !S.paused; }

$('mcGrid').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.mc');
  if (!b || !canAnswer()) return;
  e.preventDefault();
  ripple(b, e);
  answer({ qi: S.q.qi, choice: +b.dataset.i });
});
// 누른 자리에서 퍼지는 물결 (눌렀다는 느낌)
function ripple(btn, e) {
  if (reduced) return;
  const r = btn.getBoundingClientRect();
  const d = document.createElement('i');
  d.className = 'ripple';
  d.style.left = (e.clientX - r.left) + 'px';
  d.style.top = (e.clientY - r.top) + 'px';
  btn.appendChild(d);
  setTimeout(() => d.remove(), 600);
}
// 키보드/접근성 대비 (pointerdown 이 없는 환경)
$('mcGrid').addEventListener('click', (e) => {
  const b = e.target.closest('.mc');
  if (!b || !canAnswer()) return;
  answer({ qi: S.q.qi, choice: +b.dataset.i });
});

function answer(a) {
  markAnswered(a, true);
  SS.set('wr.ans.' + S.code, a);
  send({ t: 'answer', qi: a.qi, ...(a.text != null ? { text: a.text } : { choice: a.choice }) });
}

function markAnswered(a, fresh) {
  S.ans = a;
  S.sentAt = Date.now();
  document.querySelector('#s-q .q-body').classList.remove('hurry-on');
  if (a.choice != null) {
    const g = $('mcGrid');
    g.classList.add('done');
    g.querySelectorAll('.mc').forEach((b) => { b.disabled = true; b.classList.toggle('picked', +b.dataset.i === a.choice); });
  } else if (isType(S.q.kind)) {
    const inp = $('typeInput');
    if (a.text != null) inp.value = a.text;
    inp.disabled = true;
    $('typeGo').disabled = true;
    inp.blur();
  }
  const sent = $('sent');
  sent.querySelector('.sent-ico').textContent = '🎉';
  sent.querySelector('.sent-title').textContent = '제출 완료!';
  if (fresh) { $('sentText').textContent = '다른 친구들을 기다리는 중…'; vibrate(15); }
  sent.classList.add('on');
  renderItems();
}

// 입력형: 한글 조합 중에는 제출하지 않음
let composing = false, submitAfterCompose = false;
const tIn = $('typeInput');
tIn.addEventListener('compositionstart', () => { composing = true; });
tIn.addEventListener('compositionend', () => {
  composing = false;
  renderSlots();
  if (submitAfterCompose) { submitAfterCompose = false; setTimeout(submitTyped, 0); }
});
tIn.addEventListener('input', () => { if (S.q && S.q.kind === 'type_en') renderSlots(); });
tIn.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (e.isComposing || composing || e.keyCode === 229) { submitAfterCompose = true; return; }
  submitTyped();
});
$('typeGo').addEventListener('pointerdown', (e) => { e.preventDefault(); $('typeGo').classList.add('press'); });
$('typeGo').addEventListener('pointerup', () => $('typeGo').classList.remove('press'));
$('typeGo').addEventListener('pointerleave', () => $('typeGo').classList.remove('press'));
$('typeGo').addEventListener('click', () => {
  if (composing) { submitAfterCompose = true; tIn.blur(); setTimeout(() => { if (submitAfterCompose) { submitAfterCompose = false; submitTyped(); } }, 250); return; }
  submitTyped();
});

function submitTyped() {
  if (!canAnswer() || !isType(S.q.kind)) return;
  const text = tIn.value.trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!text) {
    tIn.classList.remove('shake'); void tIn.offsetWidth; tIn.classList.add('shake');
    vibrate(60);
    tIn.focus({ preventScroll: true });
    return;
  }
  answer({ qi: S.q.qi, text });
}

// ------------------------------------------------------------------ 아이템
function itemBlock() {
  if (!S.q || S.screen !== 's-q') return '';
  if (S.ans) return '답한 뒤에는 아이템을 못 써요';
  if (S.timeUp) return '시간이 끝났어요';
  if (S.itemQi === S.q.qi || (S.mate && S.mate.qi === S.q.qi && S.mate.used)) {
    return S.mode === 'team' ? '이번 문제는 이미 팀에서 아이템을 썼어요' : '한 문제에 아이템은 1개만!';
  }
  return '';
}

function renderItems() {
  const bar = $('items');
  const block = itemBlock();
  const usedItem = S.hint && S.q && S.hint.qi === S.q.qi ? S.hint.item : null;
  for (const k of ITEM_ORDER) {
    const n = S.items[k] || 0;
    let b = bar.querySelector(`[data-item="${k}"]`);
    if (n > 0) {
      if (!b || b.classList.contains('gone')) {
        if (b) b.remove();
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'item';
        b.dataset.item = k;
        b.innerHTML = `<span class="ii">${itemLook(k).icon}</span><span class="il">${itemLook(k).name}</span><span class="cnt"></span>`;
        // 순서 유지
        const after = ITEM_ORDER.slice(ITEM_ORDER.indexOf(k) + 1).map((x) => bar.querySelector(`[data-item="${x}"]:not(.gone)`)).find(Boolean);
        bar.insertBefore(b, after || null);
      }
      b.querySelector('.cnt').textContent = n;
      b.querySelector('.ii').textContent = itemLook(k).icon;
      b.querySelector('.il').textContent = itemLook(k).name;
    } else if (b && !b.classList.contains('gone') && !(usedItem === k && false)) {
      // 다 쓰면 '뿅' 사라짐
      b.classList.add('gone');
      setTimeout(() => { if (b.classList.contains('gone')) b.remove(); }, 460);
      continue;
    }
    if (b) {
      b.classList.toggle('used', usedItem === k);
      b.setAttribute('aria-disabled', block ? 'true' : 'false');
      b.toggleAttribute('disabled', !!block && usedItem !== k);
    }
  }
  bar.dataset.block = block;
}

$('items').addEventListener('click', (e) => {
  const b = e.target.closest('.item');
  if (!b) return;
  const k = b.dataset.item;
  const block = itemBlock();
  if (block) { toast(block); vibrate(40); return; }
  if (!(S.items[k] > 0)) return;
  useItem(k);
});
// disabled 버튼은 click 이 안 오므로 바 자체에서 이유 알려주기
$('items').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.item');
  if (b && b.disabled && $('items').dataset.block) { toast($('items').dataset.block); vibrate(40); }
});

function useItem(k) {
  S.itemsBefore = { ...S.items };
  S.items[k] = Math.max(0, (S.items[k] || 0) - 1);
  S.itemQi = S.q.qi;
  S.itemPending = S.q.qi;
  vibrate([10, 30, 10]);
  // 힌트가 오기 전까지 반짝 미리보기 (더블은 바로 효과)
  if (k === 'double') { S.doubleQi = S.q.qi; S.hint = { qi: S.q.qi, item: 'double', double: true, by: { pid: S.pid } }; renderHint(true); }
  renderItems();
  const b = $('items').querySelector(`[data-item="${k}"]`);
  if (b) b.classList.add('used');
  send({ t: 'item', qi: S.q.qi, item: k });
}

function renderHint(fresh) {
  const h = S.hint;
  const slot = $('hintSlot');
  if (!h || !S.q || h.qi !== S.q.qi) { slot.classList.remove('on'); slot.innerHTML = ''; return; }
  const k = h.item || (h.first || h.concept ? 'first' : h.pic || h.remove ? 'pic' : 'double');
  let by = '';
  if (S.mode === 'team' && h.by && h.by.pid && h.by.pid !== S.pid && h.by.name) {
    by = `<div class="hint-by">${esc(josa(h.by.name, '이', '가'))} ${itemLook(k).icon} ${esc(itemLook(k).name)}${k === 'double' ? '를' : '를'} 썼어요!</div>`;
  }
  let card = '';
  if (h.concept) {
    card = `<div class="hint concept"><span class="hi">💡</span><span class="ctext">${esc(h.concept)}</span></div>`;
  } else if (Array.isArray(h.remove)) {
    for (const i of h.remove) { const b = document.querySelector(`#mcGrid .mc[data-i="${i}"]`); if (b) { b.classList.add('cut'); b.disabled = true; } }
    card = `<div class="hint concept"><span class="hi">✂️</span><span class="ctext">오답 2개를 지웠어요!</span></div>`;
  } else if (k === 'first' && h.first) {
    const parts = String(h.first).trim().split(/\s+/);
    const letters = parts.map((p, i) => `<span class="lt ${i === 0 ? 'on' : 'dim'}">${esc(p)}</span>`).join('');
    card = `<div class="hint"><span class="hi">💡</span><span class="letters">${letters}</span></div>`;
  } else if (k === 'pic' && h.pic) {
    card = `<div class="hint pic"><span class="emo">${esc(h.pic)}</span></div>`;
  } else if (k === 'double') {
    card = `<div class="hint dbl">✨ 2배 찬스!${S.mode === 'team' ? ' (우리 팀 모두)' : ''}</div>`;
    $('glowDouble').classList.add('on');
  } else if (h.first || h.pic) {
    card = `<div class="hint pic"><span class="emo">${esc(h.pic || h.first)}</span></div>`;
  }
  if (!card) return;
  slot.innerHTML = by + card;
  slot.classList.add('on');
  if (fresh) vibrate(30);
  if (S.q.kind === 'type_en') renderSlots();
}

// ------------------------------------------------------------------ 팀 줄
function renderStrip() {
  const st = $('tstrip');
  const m = S.mate;
  if (S.mode !== 'team' || !m || !Array.isArray(m.members) || !S.q || (m.qi != null && m.qi !== S.q.qi)) { st.classList.remove('on'); return; }
  const answered = m.answered ?? m.members.filter((x) => x.answered).length;
  const of = m.of ?? m.members.length;
  const mates = m.members.map((x) => {
    const me = x.pid === S.pid;
    const url = me ? (cachedAvatar(S.avatar, 128) || cachedAvatar(S.avatar, 256)) : (x.avatar && cachedAvatar(x.avatar, 128));
    const face = url ? `<img alt="" src="${url}">` : `<span>${emojiFor(x.avatar && x.avatar.animal)}</span>`;
    return `<span class="mate${me ? ' me' : ''}${x.answered ? ' ok' : ''}${x.online === false ? ' off' : ''}" title="${esc(x.name)}" style="${!url && x.avatar ? `background:${colorHex(x.avatar.color)}` : ''}">${face}</span>`;
  }).join('');
  st.innerHTML = `<span class="tlabel">우리 팀 <b>${answered}/${of}</b> 응답</span><span class="mates">${mates}</span>`;
  st.classList.add('on');
}

// ------------------------------------------------------------------ 결과
function teamLine(t) {
  if (!t || S.mode !== 'team') return '';
  const ti = S.you ? S.you.team : null;
  const nm = ti != null ? TEAM_NAMES[ti] : '우리 팀';
  const bits = [];
  if (t.correct != null && t.of != null) bits.push(`${t.correct}/${t.of}명 정답`);
  if (t.rank != null) bits.push(`팀 ${t.rank}등`);
  return `<div class="res-row"><span><i class="tdot"></i>${esc(nm)}</span><b>${bits.join(' · ')}</b></div>` +
    (t.score != null ? `<div class="res-row"><span>팀 평균 점수</span><b>${num(t.score)}${t.gain ? ` <small style="font-size:18px;color:var(--ok)">+${num(t.gain)}</small>` : ''}</b></div>` : '');
}

function showResult(r) {
  const mine = r.answered != null ? !!r.answered : !!(S.ans && S.ans.qi === r.qi);
  const sc = $('s-result');
  const state = r.ok ? 'ok' : (mine ? 'bad' : 'late');
  sc.classList.remove('ok', 'bad', 'late');
  sc.classList.add(state);
  if (S.you) { S.you.score = r.score; S.you.rank = r.rank; }
  if (r.rank != null) S.rankHist.push(r.rank);
  if (r.items) S.items = { ...r.items };
  const dbl = r.double != null ? !!r.double : S.doubleQi === r.qi;
  const badges = [];
  if (r.ok && r.streak >= 2) badges.push(`<span class="badge fire">🔥 ${r.streak}연속!</span>`);
  if (dbl && r.ok) badges.push('<span class="badge gold">✨ 2배!</span>');
  if (S.q && S.q.qi === r.qi && (S.q.isTrivia || S.q.kind === 'trivia')) badges.push('<span class="badge">⭐ 상식</span>');
  $('resBadges').innerHTML = badges.join('');
  $('resEmoji').textContent = r.ok ? (r.streak >= 3 ? '🔥' : '🎉') : (mine ? '😢' : '⏰');
  $('resTitle').textContent = r.ok ? '정답!' : (mine ? '아쉬워요' : '시간 초과');
  const gainEl = $('resGain');
  gainEl.textContent = r.ok ? `+${num(r.gain)}` : '';
  gainEl.style.display = r.ok ? '' : 'none';
  let ans = '';
  if (!r.ok && r.answerText) {
    ans = `정답<b>${esc(r.answerText)}</b>`;
    if (mine && S.ans && S.ans.qi === r.qi && S.ans.text) ans += `<small style="display:block;margin-top:4px;font-size:15px">내 답: ${esc(S.ans.text)}</small>`;
  } else if (r.ok && r.answerText && isType(S.q?.kind)) {
    ans = `<b>${esc(r.answerText)}</b>`;
  }
  if (r.explain) ans += `<small class="res-explain">💡 ${esc(r.explain)}</small>`;
  $('resAnswer').innerHTML = ans;
  const prevRank = S.rankHist.length >= 2 ? S.rankHist[S.rankHist.length - 2] : null;
  const dRank = prevRank != null && r.rank != null ? prevRank - r.rank : 0;
  const mvTag = dRank ? ` <small class="rk-move ${dRank > 0 ? 'up' : 'down'}">${dRank > 0 ? '▲' : '▼'}${Math.abs(dRank)}</small>` : '';
  $('resCard').innerHTML =
    `<div class="res-row"><span>내 점수</span><b>${num(r.score)}점</b></div>` +
    `<div class="res-row"><span>현재 순위</span><b>${r.rank ?? '-'}등${mvTag} <small style="font-size:18px;color:var(--sub)">/ ${r.of ?? S.count}명</small></b></div>` +
    teamLine(r.team);
  show('s-result');
  // 전체 화면 번쩍임 + 정답 도장 / 오답 흔들림
  sc.classList.remove('hit');
  void sc.offsetWidth;
  sc.classList.add('hit');
  if (r.ok) {
    vibrate([30, 40, 30]);
    confetti(r.streak >= 3 || dbl ? 60 : 36);
    if (r.gain > 0 && !reduced) countUp(gainEl, r.gain, '+');
  } else vibrate(200);
  if (r.recharged) {
    const it = ITEMS[r.recharged];
    setTimeout(() => toast(`🎁 3연속 정답! ${it ? it.icon + ' ' + it.name : ''} 충전!`, 'gift', 2800), 700);
  }
  SS.set('wr.hint.' + S.code, null);
}

function countUp(el, to, prefix = '') {
  const t0 = performance.now(), dur = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = prefix + num(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ------------------------------------------------------------------ 순위 / 최종
function showBoard(b) {
  const prev = S.lastBoardRank ?? S.rankHist[0] ?? null;
  $('boardRank').textContent = b.rank ?? '-';
  $('boardOf').textContent = `/ ${b.of ?? S.count}명`;
  $('boardScore').textContent = `${num(b.score)}점`;
  const mv = $('rankMove');
  mv.className = 'rank-move';
  if (prev != null && b.rank != null && prev !== b.rank) {
    const d = prev - b.rank;
    mv.classList.add(d > 0 ? 'up' : 'down');
    mv.textContent = d > 0 ? `▲ ${d}` : `▼ ${-d}`;
  } else if (prev != null) { mv.classList.add('same'); mv.textContent = '–'; }
  else mv.textContent = '';
  S.lastBoardRank = b.rank;
  if (S.you) { S.you.rank = b.rank; S.you.score = b.score; }
  $('boardTeam').innerHTML = teamBox(b.team);
  show('s-board');
  paintMe();
  vibrate(20);
}

function teamBox(t) {
  if (!t || S.mode !== 'team') return '';
  const ti = S.you ? S.you.team : null;
  return `<span class="tname"><i class="tdot" style="--tc:${ti != null ? TEAM_COLORS[ti] : 'var(--accent)'}"></i>${esc(ti != null ? TEAM_NAMES[ti] : '우리 팀')}</span>` +
    `<span>${t.rank != null ? `팀 ${t.rank}등` : ''}${t.score != null ? ` · ${num(t.score)}점` : ''}</span>`;
}

let finalTimer = 0;
function showFinal(f) {
  const w = document.querySelector('.final-wrap');
  w.classList.remove('show', 'top');
  const rank = f.rank;
  const medal = { 1: '🥇', 2: '🥈', 3: '🥉' }[rank] || '';
  $('finalMedal').textContent = medal;
  $('finalRank').textContent = rank ?? '-';
  $('finalOf').textContent = `${f.of ?? S.count}명 중`;
  $('finalScore').textContent = `${num(f.score)}점`;
  $('finalTeam').innerHTML = teamBox(f.team);
  $('finalPoints').hidden = true;
  if (f.points) S.points = f.points;
  if (S.points) setTimeout(() => showPoints(S.points), reduced ? 0 : 1900);
  show('s-final');
  paintMe();
  clearTimeout(finalTimer);
  vibrate([20, 60, 20, 60, 20]);
  finalTimer = setTimeout(() => {
    w.classList.add('show');
    if (medal) w.classList.add('top');
    const teamWin = S.mode === 'team' && f.team && f.team.rank === 1;
    if (medal || teamWin) { confetti(70); setTimeout(() => confetti(50), 900); vibrate([40, 50, 40, 50, 120]); }
    else vibrate(40);
  }, reduced ? 0 : 1700);
  if (wakeLock) { try { wakeLock.release(); } catch { /* */ } wakeLock = null; }
}

// 썸어스 포인트 받은 카드 (최종 화면)
function showPoints(p) {
  const el = $('finalPoints');
  if (!el || p == null) return;
  const parts = [];
  if (p.rankPts) parts.push(`등수 ${p.rankPts}`);
  if (p.joinPts) parts.push(`참가 ${p.joinPts}`);
  el.innerHTML = p.gained
    ? `<b>+${num(p.gained)} 썸어스 포인트!</b><span>${parts.join(' + ')}${p.total != null ? ` · 내 포인트 ${num(p.total)}` : ''}</span>`
    : `<b>썸어스 포인트 0</b><span>다음 판에 도전! 💪</span>`;
  if (S.screen === 's-final') { el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; if (p.gained) vibrate([30, 40, 30]); }
}

// ------------------------------------------------------------------ 안내
function showMsg(emoji, title, text, btn, fn) {
  $('msgEmoji').textContent = emoji;
  $('msgTitle').textContent = title;
  $('msgText').textContent = text;
  $('msgBtn').textContent = btn;
  $('msgBtn').onclick = fn;
  show('s-msg');
}

// 화면이 다시 켜지면: 화면 유지 다시 요청 + 연결 확인
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    keepAwake();
    if (S.link && S.joined && (S.status === 'reconnecting' || S.status === 'closed')) S.link.reconnect();
  }
});

boot();
