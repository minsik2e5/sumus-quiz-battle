// 말랑 워드 레이스 — 학생 폰 컨트롤러 (스티커북 디자인)
import { fillAvatar, cachedAvatar, renderAvatar, loadClay, colorHex, blobHtml, warmMoods, setRenderGate, itemThumb, cachedThumb, norm, SLOT_IC, flatPreview } from './avatar.js';
import { createPad } from './isle.js';
import { initEditor, openEditor, updateUnlocks, getSpec, isDirty, setEditorName, stopDance } from './editor.js';
import { plateHtml, titleHtml, titleId } from '/shared/plate.js';
import * as P from '/shared/protocol.js';
import { FREE_ITEMS, DEFAULT_RULES, ruleLabel, itemName, isItem, SLOT_NAMES } from '/shared/catalog.js';
import { icon, hydrateIcons } from '/shared/icons.js';
import { connect } from './link.js';
import { miniMap, kartSvg, lapOf, ghostStart, ghostNote, ghostAt, ghostFinish, KART_MINI, FLAG_SVG } from './race.js';
import { bossSvg, hpBarHtml, startHp, STAR_SVG } from './boss.js';
import { createTile } from './tile.js';
import { createHexrun } from './hexrun.js';
import { haptic, buzz, setVibe } from './haptic.js';

const ITEMS = P.ITEMS;
const TEAM_COLORS = P.TEAM_COLORS;
const TEAM_NAMES = P.TEAM_NAMES;
const ITEM_ORDER = ['first', 'pic', 'double'];
// 문제 종류 → 화면 표시 (영역 색 + 아이콘). 이름·아이콘은 빔 화면(host/setup.js KINDS)과 같게
const KIND_LABEL = { mc_en_ko: '영어 → 뜻', mc_ko_en: '뜻 → 영어', type_ko: '뜻 쓰기', type_en: '영어 쓰기', trivia: '상식', grammar: '문법', grammar_type: '문법 쓰기' };
const KIND_IC = { mc_en_ko: 'abc', mc_ko_en: 'language', type_ko: 'pencil', type_en: 'keyboard' };
function kindLook(q) {
  if (!q) return { cls: 't-word', ic: 'abc', label: '문제' };
  if (q.isTrivia || q.kind === 'trivia') return { cls: 't-quiz', ic: 'bulb', label: '상식' };
  if (q.kind === 'grammar' || q.kind === 'grammar_type') {
    if (q.cat === '지문') return { cls: 't-pass', ic: 'file-text', label: '지문' };
    return { cls: 't-gram', ic: 'text-grammar', label: KIND_LABEL[q.kind] };
  }
  return { cls: 't-word', ic: KIND_IC[q.kind] || 'abc', label: KIND_LABEL[q.kind] || '단어' };
}
// 아이템 모양 (문법 문제에서는 이름이 바뀐다)
const ITEM_LOOK = { first: { ic: 'letter-a', name: '첫 글자' }, pic: { ic: 'photo', name: '그림' }, double: { ic: 'multiplier-2x', name: '더블' } };
const GRAMMAR_ITEM = { first: { ic: 'bulb', name: '개념' }, pic: { ic: 'scissors', name: '반반' } };
const itemLook = (k) => (S.q && (S.q.kind === 'grammar' || S.q.kind === 'grammar_type') && GRAMMAR_ITEM[k]) || ITEM_LOOK[k];
// 보기 모양 (● ▲ ■ ★): 글자색(currentColor)으로 칠한다 — 노랑 보기는 진한 글자색, 나머지는 흰색 (v2: 테두리 없음)
const SHAPES = [
  '<svg class="shape" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="currentColor"/></svg>',
  '<svg class="shape" viewBox="0 0 100 100"><path d="M50 8 L94 86 Q96 92 89 92 L11 92 Q4 92 6 86 Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/></svg>',
  '<svg class="shape" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="14" fill="currentColor"/></svg>',
  '<svg class="shape" viewBox="0 0 100 100"><path d="M50 6 L62.5 36 L95 39 L70.5 60.5 L78 92 L50 75.5 L22 92 L29.5 60.5 L5 39 L37.5 36 Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/></svg>',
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

// ------------------------------------------------------------------ 소리 (공용 /shared/sfx.js — 첫 터치 뒤에만 소리가 난다. 배경음은 폰에서 기본 꺼짐)
let sfx = null;
import('/shared/sfx.js').then((m) => {
  sfx = m.sfx;
  sfx.configure({ volume: .6, bgm: false });   // 저장된 값이 없을 때만 쓰는 폰 기본값
  sfx.onChange(paintSnd);
  paintSnd(); bgmFor(S.screen);
}).catch(() => { /* 소리 없이도 게임은 된다 */ });
const snd = (name, opts) => { if (sfx) { try { sfx.play(name, opts); } catch { /* */ } } };
const hap = (name, n) => { try { haptic(name, n); } catch { /* */ } };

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
  style: 'classic', bell: null, // 골든벨: { max, lives, out, alive, start, reviveNext, revMe }
  race: null, // 카트 레이스: { lapLen, laps, dist, leader, toBoost, qi }
  boss: null, bossEnd: null, // 협동 보스전: { hp, max, combo, ko, dmg(내가 준 피해), qi } · 최종 boss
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
function vibrate(p) { buzz(p); }   // haptic.js: 안드로이드만 진동, 아이폰은 조용히 무시

// 사라지는 땅 (S.style === 'tile' 일 때만 부른다) — 화면은 ./tile.js
const TL = createTile({ S, $, send: (m) => send(m), snd, hap, now: () => serverNow(), esc, icon, toast: (...a) => toast(...a), confetti: (n) => confetti(n), reduced, num });

// 땅 없애기 (S.style === 'hexrun' 일 때만 부른다) — 화면은 ./hexrun.js
const HX = createHexrun({ S, $, send: (m) => send(m), snd, hap, now: () => serverNow(), esc, icon, toast: (...a) => toast(...a), confetti: (n) => confetti(n), reduced });

function show(id) {
  if (S.screen === id) return;
  if (S.screen === 's-join') stopDance();
  document.querySelectorAll('.scr.on').forEach((e) => e.classList.remove('on'));
  $(id).classList.add('on');
  S.screen = id;
  paintDock();
  bgmFor(id);
  if (id !== 's-q') { $('glowDouble').classList.remove('on'); stopTimer(); }
  if (id !== 's-result') TL.stop();
  if (id !== 's-hex') HX.stop();
  if (id !== 's-lobby') S.padOff?.();   // 섬 조종기는 대기실에서만
  if (id !== 's-result' && id !== 's-final') document.querySelectorAll('.confetti i').forEach((e) => e.remove());
}

function toast(text, cls = '', ms = 2200, ic = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.innerHTML = (ic ? icon(ic) : '') + `<span>${esc(text)}</span>`;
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
  const cols = ['#FF7AA8', '#5AA9FF', '#FFC93C', '#2EC4A0', '#A98BFF', '#FF9A6B'];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.cssText = `--x:${Math.random() * 100}%;--c:${cols[i % cols.length]};--d:${1.6 + Math.random() * 1.4}s;--dl:${Math.random() * .5}s;--dx:${(Math.random() - .5) * 160}px;--r:${(Math.random() - .5) * 1080}deg`;
    frag.appendChild(p);
  }
  box.appendChild(frag);
  setTimeout(() => { [...box.children].slice(0, n).forEach((e) => e.remove()); }, 3600);
}

// 글자 풀이 없는 가벼운 색종이 (CSS 로만 움직임: 미리 만들어 둔 조각 24개의 클래스만 켠다)
function partyLite() {
  if (reduced) return;
  const el = $('cfl');
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  setTimeout(() => el.classList.remove('go'), 3200);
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

// 팀전: 팀 색으로 배경을 살짝 물들인다
function setTheme(team) {
  const r = document.documentElement.style;
  if (S.mode === 'team' && team != null && TEAM_COLORS[team]) {
    const c = TEAM_COLORS[team];
    r.setProperty('--accent', c);
    r.setProperty('--accent-t', mix('#ffffff', c, .22));
    r.setProperty('--bg', mix('#FFF5EA', c, .12));
    document.querySelector('meta[name=theme-color]').content = mix('#FFF5EA', c, .12);
  } else {
    ['--accent', '--accent-t', '--bg'].forEach((k) => r.removeProperty(k));
    document.querySelector('meta[name=theme-color]').content = '#FFF5EA';
  }
}

// 화면 꺼짐 방지
let wakeLock = null;
async function keepAwake() {
  if (!S.joined || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  if (wakeLock && !wakeLock.released) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener?.('release', () => { wakeLock = null; });
  } catch { /* 지원 안 함/거부 */ }
}
function releaseAwake() {
  if (wakeLock) { try { wakeLock.release(); } catch { /* */ } wakeLock = null; }
}
// 일부 브라우저는 손으로 누른 뒤에만 허락한다 → 첫 터치에 한 번 더 시도
document.addEventListener('pointerdown', () => { if (S.joined && !wakeLock) keepAwake(); }, { passive: true });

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
  if (!e.target.closest || !e.target.closest('.scroll, .mates, #sndSheet')) e.preventDefault();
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
  if (S.avatar) S.avatar = norm(S.avatar);
}

async function boot() {
  hydrateIcons();
  initEditor({ toast, vibrate: (p) => { vibrate(p); if (typeof p === 'number') snd('pop', { vol: .6 }); }, onChange: (sp) => sp });
  loadSaved();
  const u = new URL(location.href);
  if (u.searchParams.has('edit')) { openSoloEditor(u.searchParams.get('from'), u.searchParams.get('focus')); return; }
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
    const stu = await ensureStu(loadStu());
    if (!stu || stu.classId !== S.room.classId) { showLogin(); return; }
    S.stu = stu;
    S.name = stu.student.name;
    if (stu.student.avatar) S.avatar = norm(stu.student.avatar);
    if (S.pid && S.avatar) { startLink(); return; }
    showJoin();
    return;
  }
  S.stu = null;
  if (S.pid && S.name && S.avatar) { startLink(); return; }  // 다시 접속: 바로 대기실로
  showJoin();
}

// ------------------------------------------------------------------ 학생 계정 (토큰은 /me 와 같은 wr.stu)
function loadStu() { try { return JSON.parse(LS.get('wr.stu') || 'null'); } catch { return null; } }
const authHeaders = () => (S.stu ? { authorization: 'Bearer ' + S.stu.token } : {});
// /me 에서 로그인하면 wr.stu 에 이름이 없다 → 받아 온다 (fresh 면 포인트도 새로)
async function ensureStu(stu, fresh = false) {
  if (!stu || !stu.token) return null;
  if (!fresh && stu.student && stu.student.name) return stu;
  try {
    const r = await fetch('/api/student/me', { headers: { authorization: 'Bearer ' + stu.token }, cache: 'no-store' });
    if (r.status === 401) { LS.del('wr.stu'); return null; }
    const j = await r.json();
    if (!j.student) return stu.student ? stu : null;
    const out = { token: stu.token, classId: stu.classId || j.student.classId, student: j.student };
    LS.set('wr.stu', JSON.stringify(out));
    return out;
  } catch { return stu.student && stu.student.name ? stu : null; }
}
// 캐릭터 잠금 상태: { avatar, stats, unlocked, rules, newly }
async function loadAvatarState() {
  if (!S.stu) return null;
  try {
    const r = await fetch('/api/student/avatar-state', { headers: authHeaders(), cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || !Array.isArray(j.unlocked)) return null;
    S.avState = j;
    return j;
  } catch { return null; }
}

// ------------------------------------------------------------------ 반 명단 로그인 (번호 + 비밀번호 4자리)
const L = { num: '', who: null };
function showLogin(err = '') {
  show('s-login');
  $('loginClass').textContent = S.room?.className || '우리 반';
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
      $('loginWho').innerHTML = `<span class="lw-num num">${esc(num)}</span><span><b>${esc(j.name)}</b><small>맞으면 비밀번호를 넣어요</small></span>`;
      $('pinLbl').textContent = j.hasPin ? '비밀번호 4자리' : '처음이에요! 비밀번호 4자리를 정해요';
      $('pin2Wrap').hidden = j.hasPin;
      $('pinInput').value = ''; $('pin2Input').value = '';
      loginStep('pin');
      loginMsg(j.hasPin ? '' : '잊지 않게 꼭 기억해요');
      setTimeout(() => $('pinInput').focus(), 60);
      return;
    }
    const pin = $('pinInput').value;
    if (!/^\d{4}$/.test(pin)) { loginMsg('숫자 4자리를 넣어요', true); return; }
    if (!L.who.hasPin && $('pin2Input').value !== pin) { loginMsg('두 비밀번호가 달라요', true); return; }
    loginMsg('들어가는 중…');
    const j = await postJson('/api/student/login', { classId: S.room.classId, num: L.num, pin });
    if (!j.token) { loginMsg(j.error || '들어갈 수 없어요', true); $('pinInput').value = ''; return; }
    S.stu = { token: j.token, classId: S.room.classId, student: { ...j.student, className: S.room.className || '' } };
    LS.set('wr.stu', JSON.stringify(S.stu));
    S.name = j.student.name;
    if (j.student.avatar) S.avatar = norm(j.student.avatar);
    if (j.first) toast('비밀번호를 정했어요!', 'ok', 2200, 'key');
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

// ------------------------------------------------------------------ 캐릭터 꾸미기 (입장 / 혼자 / 게임 뒤)
// mode: 'join' 입장 전 · 'lobby' 대기실에서 · 'solo' /play?edit (내 기록에서) · 'after' 게임 끝난 뒤
const ED = { mode: 'join', from: null, busy: false };

function editorFrame(mode) {
  ED.mode = mode;
  const stu = S.stu && S.stu.student;
  $('edTitle').textContent = mode === 'join' ? '내 캐릭터 고르기' : '캐릭터 꾸미기';
  $('joinGo').innerHTML = mode === 'join' ? `입장하기${icon('arrow-right')}` : `${icon('device-floppy')}저장`;
  $('joinErr').textContent = '';
  $('edNameRow').hidden = !(!stu && mode === 'join');
  $('nameInput').value = S.name || '';
  setEditorName(stu ? stu.name : (S.name || (mode === 'join' ? '' : '손님')));
  const sub = stu ? [S.room?.className || stu.className, stu.num ? `${stu.num}번` : ''].filter(Boolean).join(' · ') : (mode === 'join' ? '' : '손님은 무료 아이템만 써요');
  $('edSub').textContent = sub;
  $('edSub').hidden = !sub;
  const pts = stu && stu.points != null;
  $('edPts').hidden = !pts;
  if (pts) $('edPtsN').textContent = num(stu.points);
  $('edRoom').hidden = pts || mode !== 'join' || !S.code;
  $('joinCode').textContent = S.code || '';
}

function openEd(focus) {
  const st = S.avState;
  const base = (S.stu && S.stu.student.avatar) || S.avatar;
  show('s-join');
  $('edBody').scrollTop = 0;
  openEditor({ spec: base, unlocked: [...(st ? st.unlocked : FREE_ITEMS), ...(S.extraUnlocked || [])], rules: st?.rules || DEFAULT_RULES, stats: st?.stats || null, focus });
  if (S.stu) {
    loadAvatarState().then((j) => {
      if (!j || S.screen !== 's-join') return;
      updateUnlocks({ unlocked: [...j.unlocked, ...(S.extraUnlocked || [])], rules: j.rules, stats: j.stats, spec: isDirty() || !j.avatar ? null : j.avatar });
    });
  }
}

function showJoin() {
  editorFrame('join');
  openEd();
}

function openAfterEditor(focus) {
  editorFrame('after');
  openEd(focus);
}

async function openSoloEditor(from, focus) {
  ED.from = from;
  $('bootText').textContent = '불러오는 중…';
  show('s-boot');
  S.stu = await ensureStu(loadStu(), true);
  if (S.stu) {
    S.name = S.stu.student.name;
    if (S.stu.student.avatar) S.avatar = norm(S.stu.student.avatar);
    await loadAvatarState();
  }
  editorFrame('solo');
  openEd(focus);
}

$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); });
$('nameInput').addEventListener('input', (e) => { if (!S.stu) setEditorName(e.target.value.trim()); });
$('joinGo').addEventListener('click', () => {
  if (document.activeElement === $('nameInput')) $('nameInput').blur();
  setTimeout(submitEditor, 30); // 한글 조합이 끝난 뒤 값 읽기
});
$('edBack').addEventListener('click', () => {
  if (ED.mode === 'after') { show('s-final'); return; }
  if (ED.mode === 'lobby') { ED.mode = 'join'; showLobby(); return; }
  if (ED.mode === 'solo') { location.href = ED.from === 'me' ? '/me' : '/play'; return; }
  showCode(S.code || '');
});

async function submitEditor() {
  if (ED.busy) return;
  const spec = getSpec();
  if (ED.mode === 'join' && !S.stu) {
    const name = $('nameInput').value.trim().replace(/\s+/g, ' ');
    const len = [...name].length;
    if (len < 1) { $('joinErr').textContent = '이름을 써 주세요!'; $('nameInput').focus(); vibrate(80); return; }
    if (len > 8) { $('joinErr').textContent = '이름은 8자까지예요'; vibrate(80); return; }
    S.name = name;
    LS.set('wr.name', name);
  }
  ED.busy = true;
  $('joinGo').disabled = true;
  $('joinErr').textContent = '';
  try {
    const saved = await saveAvatar(spec);
    S.avatar = saved.avatar || spec;
    if (!saved.ok) {
      if (saved.login && ED.mode !== 'join') { toast('다시 로그인해 주세요', 'bad', 2600); setTimeout(() => { location.href = '/me'; }, 900); return; }
      if (ED.mode !== 'join') { $('joinErr').textContent = saved.msg; vibrate(80); return; }
      toast(saved.msg, 'bad', 2600);
    }
    renderAvatar(S.avatar, 256); // 다음 화면용 그림을 미리
    if (ED.mode === 'join') { startLink(); return; }
    toast('저장했어요!', 'ok', 2000, 'check');
    vibrate([20, 40, 20]);
    if (ED.mode === 'lobby') { ED.mode = 'join'; sendJoin(); showLobby(); }   // 같은 자리로 다시 입장 = 빔의 캐릭터도 바뀐다
    else if (ED.mode === 'after') { paintMe(true); setTimeout(() => show('s-final'), 300); }
    else if (ED.from === 'me') setTimeout(() => { location.href = '/me'; }, 700);
  } finally { ED.busy = false; $('joinGo').disabled = false; }
}

async function saveAvatar(spec) {
  LS.set('wr.avatar', JSON.stringify(spec));
  if (!S.stu) return { ok: true, avatar: spec };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch('/api/student/avatar', { method: 'POST', headers: { 'content-type': 'application/json', ...authHeaders() }, body: JSON.stringify({ avatar: spec }), signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) return { ok: false, login: true, msg: '다시 로그인해 주세요' };
    if (!r.ok) return { ok: false, msg: j.error || '저장하지 못했어요' };
    const av = j.avatar ? norm(j.avatar) : spec;
    S.stu.student.avatar = av;
    LS.set('wr.stu', JSON.stringify(S.stu));
    if (j.avatar && SLOT_KEYS.some((k) => av[k] !== spec[k])) toast('잠긴 아이템은 빼고 저장했어요');
    return { ok: true, avatar: av };
  } catch {
    return { ok: false, msg: '인터넷이 느려서 저장하지 못했어요' };
  } finally { clearTimeout(timer); }
}
const SLOT_KEYS = ['hat', 'face', 'outfit', 'hand', 'fx'];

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
    showMsg('device-mobile', '다른 곳에서 접속했어요', '같은 이름으로 다른 탭이나 폰에서 들어왔어요.\n이 폰에서 계속하려면 아래 버튼을 눌러요', '여기서 계속하기', () => { S.screen = null; $('bootText').textContent = '다시 들어가는 중…'; show('s-boot'); S.link.wake(); });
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
  // 새 단계가 오면 "잠깐 멈춤"은 끝난 것 (일시정지 중에 바로 마감·재시작해도 폰이 멈춰 있지 않게)
  if (S.paused && UNPAUSE.has(m.t)) { S.paused = false; S.pausedAt = 0; $('ovPause').classList.remove('on'); }
  const h = H[m.t];
  if (h) { try { h(m); } catch (e) { console.error('[play] 처리 실패', m.t, e); } }
}
const UNPAUSE = new Set(['question', 'result', 'board', 'final', 'countdown', 'lobby']);

const H = {
  points(m) {
    S.points = m;
    if (S.stu && m.total != null) { S.stu.student.points = m.total; LS.set('wr.stu', JSON.stringify(S.stu)); }
    showPoints(m);
  },
  welcome(m) {
    const first = !S.joined;
    S.joined = true;
    if (first) { snd('join'); hap('join'); }
    if (m.pid) { S.pid = m.pid; LS.set('wr.pid.' + S.code, m.pid); }
    takeRoom(m);
    if (m.items) S.items = { ...m.items };
    S.phase = m.phase;
    S.paused = !!m.paused;
    $('ovPause').classList.toggle('on', S.paused);
    $('ovNet').classList.remove('on');
    keepAwake();
    paintDock();
    if (m.teamState && typeof m.teamState === 'object') S.mate = m.teamState;
    takeStyle(m.style, m.bell, m.you);
    takeRace(m.race);
    takeBoss(m.boss);
    if (S.style === 'tile') { TL.takeYou(m.you); if (m.tile) TL.take(m.tile); }
    if (S.style === 'hexrun' && m.hex) HX.take(m.hex);
    switch (m.phase) {
      case 'lobby': showLobby(); break;
      case 'countdown':
        if (S.style === 'hexrun' && HX.pre()) { show('s-hex'); HX.enter(); break; }   // 연습 중(재접속 포함): 바로 움직일 수 있는 화면
        if (S.style === 'race' && S.screen !== 's-count') { takeRace(m.race, true); ghostStart(S.code, raceWho()); }
        if (m.countdown && m.countdown.endsAt) showCountdown(m.countdown.endsAt);
        else showWait('곧 시작해요!', '준비하세요!');
        break;
      case 'hex':   // 땅 없애기 진행 중 (새로고침·재접속): 위치·칸 상태가 welcome.hex 로 복원됨
        if (S.style === 'hexrun' && m.hex) { show('s-hex'); HX.enter(); } else showWait('게임 진행 중!', '빔 화면을 봐요');
        break;
      case 'question':
        if (m.question) {
          restoreQuestion(m);
          if (S.paused && m.remaining != null && S.q) { S.pausedAt = serverNow(); S.q.endsAt = S.pausedAt + m.remaining; }
        } else showWait('문제 진행 중!', '다음 문제부터 참여해요');
        break;
      case 'reveal':
        if (m.result) {
          if (S.style === 'tile' && m.tile) m.result = { ...m.result, tile: m.tile };   // 결과 속 판 정보는 옛것 → 지금 것으로
          if (S.screen !== 's-result') showResult(m.result); else if (S.style === 'tile' && m.tile) TL.resume(m.tile);
        }
        else showWait('정답 공개 중!', '빔 화면을 봐요');
        break;
      case 'board':
        if (m.board) { if (S.screen !== 's-board') showBoard(m.board); }
        else showWait('중간 순위 발표!', '빔 화면을 봐요');
        break;
      case 'final':
        if (S.screen !== 's-final') showFinal(m.final || { rank: S.you?.rank, of: S.count, score: S.you?.score });
        break;
      default: showLobby();
    }
    if (S.bell && S.phase === 'reveal') paintRevBanner(false);
  },
  lobby(m) {
    takeRoom(m);
    if (m.items) S.items = { ...m.items };
    if (m.teamState && typeof m.teamState === 'object') S.mate = m.teamState;
    if (S.phase === 'lobby' || !S.phase) { S.phase = 'lobby'; showLobby(); }
  },
  countdown(m) {
    S.phase = 'countdown';
    takeStyle(m.style, { max: m.lives, alive: m.alive, start: m.alive }, { lives: m.lives, out: false });
    if (S.style === 'race' && S.screen !== 's-count') { takeRace(m.race, true); ghostStart(S.code, raceWho()); }
    if (S.style === 'boss') takeBoss(m.boss, true);
    if (S.style === 'tile') { TL.reset(); TL.take(m.tile); }
    if (S.style === 'hexrun') { HX.reset(); HX.take(m.hex); if (HX.pre()) { show('s-hex'); HX.enter(); return; } }
    showCountdown(m.endsAt);
  },
  question(m) { S.phase = 'question'; startQuestion(m); },
  accepted(m) {
    if (!S.q || m.qi !== S.q.qi) return;
    S.accQi = m.qi;
    $('sentText').innerHTML = `<span class="ok">${icon('check', '', 3)}접수됐어요!</span> 다른 친구들을 기다리는 중…`;
  },
  hint(m) {
    if (m.items) S.items = { ...m.items };
    if (!S.q || m.qi !== S.q.qi) { renderItems(); return; }
    if (m.none) { // 이 문제엔 그림이 없음 → 아이템 안 씀
      S.itemQi = -1; S.itemPending = -1; S.hint = null;
      toast(m.msg ? `${m.msg} (아이템은 그대로!)` : '이 문제는 그림 힌트가 없어요 (아이템은 그대로!)');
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
  // 사라지는 땅: 이동 확정/거절 · 찬 칸 · 점프 · 붕괴 · 부활
  tileMoveOk(m) { TL.ok(m); },
  tileMoveFail(m) { TL.fail(m); },
  tileTaken(m) { TL.takenMsg(m); },
  tileMoved(m) { TL.moved(m); },
  tileCollapse(m) { TL.collapse(m); },
  tileRevive(m) { TL.reviveMsg(m); },
  // 땅 없애기: 시작 · 서버 위치(100ms마다)
  hexGo(m) { if (S.style !== 'hexrun') return; S.phase = 'hex'; HX.go(m); show('s-hex'); HX.enter(); },
  hexTick(m) { if (S.style === 'hexrun') HX.tick(m); },
  hexRoster(m) { if (S.style === 'hexrun') HX.roster(m); },
  cheer(m) { if (S.style === 'hexrun') HX.cheer(m); },
  hexRound(m) { if (S.style === 'hexrun') HX.round(m); },   // 땅 없애기 여러 판: 판 사이 중간 결과   // 땅 없애기: 탈락한 친구의 응원 (머리 위 이모티콘)
  // 골든벨: 선생님이 패자부활전을 열거나 닫음 (you = 내가 탈락한 친구)
  revive(m) {
    if (!S.bell) return;
    S.bell.reviveNext = !!m.on;
    S.bell.revMe = !!(m.on && m.you);
    paintRevBanner(true);
    if (m.on) { vibrate(m.you ? [30, 50, 30, 50, 90] : 20); if (m.you) snd('rankup'); else snd('pop'); }
  },
  board(m) { S.phase = 'board'; showBoard(m); },
  final(m) { S.phase = 'final'; showFinal(m); },
  paused(m) {
    S.paused = true; S.pausedAt = serverNow();
    if (S.q && m.remaining != null) S.q.endsAt = S.pausedAt + m.remaining;
    $('ovPause').classList.add('on');
    if (S.style === 'hexrun') HX.paused(m);
  },
  resumed(m) {
    if (S.q) {
      if (m.endsAt) S.q.endsAt = m.endsAt;
      else if (S.pausedAt) S.q.endsAt += serverNow() - S.pausedAt;
    }
    S.paused = false;
    $('ovPause').classList.remove('on');
    if (S.style === 'hexrun') HX.resumed(m);
  },
  kicked() {
    LS.del('wr.pid.' + S.code);
    S.pid = null; S.joined = false;
    releaseAwake();
    if (S.link) { S.link.close(); S.link = null; }
    $('ovNet').classList.remove('on'); $('ovPause').classList.remove('on');
    setTheme(null);
    showMsg('door-exit', '선생님이 내보냈어요', '다시 들어가려면 아래 버튼을 눌러요', '다시 들어가기', () => { location.href = `/play?code=${S.code}`; });
  },
  sleep() { onStatus('sleep'); },
  // 게임 끝: 새로 풀린 캐릭터 아이템
  unlock(m) {
    const items = (Array.isArray(m.items) ? m.items : []).filter(isItem);
    if (!items.length) return;
    S.newItems = [...new Set([...(S.newItems || []), ...items])];
    if (S.avState) S.avState.unlocked = [...new Set([...S.avState.unlocked, ...items])];
    queueUnlock();
  },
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
  window.Season?.apply(m);   // 시즌 스킨: welcome/lobby 의 season·examDate (없는 메시지면 아무 일 없음)
  if (m.mode) S.mode = m.mode;
  if (m.teamPick) S.teamPick = m.teamPick;
  if (m.teamCount) S.teamCount = m.teamCount;
  if (Array.isArray(m.teams)) S.teams = m.teams;
  if (typeof m.count === 'number') S.count = m.count;
  if (typeof m.isle === 'boolean') S.isle = m.isle;
  if (m.you) {
    S.you = { ...(S.you || {}), ...m.you };
    if (m.you.name) S.name = m.you.name;
    if (m.you.avatar) S.avatar = norm(m.you.avatar);
  }
  setTheme(S.you ? S.you.team : null);
  paintMe();
}

function paintMe() {
  document.querySelectorAll('[data-rec]').forEach((a) => { a.hidden = !S.stu; });
  document.querySelectorAll('[data-me-name]').forEach((e) => {
    // data-tpos="below": 칭호를 이름표 아래 따로 (v2 대기실·순위·최종)
    const below = e.dataset.tpos === 'below';
    const t = below ? titleId(S.avatar) : '';
    const h = plateHtml(S.name, S.avatar, { size: e.dataset.np || 'md', titlePos: below ? 'none' : null }) + (t ? titleHtml(t, { size: 'md' }) : '');
    if (e.dataset.npk !== h) { e.dataset.npk = h; e.innerHTML = h; }
  });
  if (!S.avatar) return;
  document.querySelectorAll('[data-me-avatar]').forEach((e) => {
    fillAvatar(e, S.avatar, e.classList.contains('sm') ? 128 : 256);
  });
}
// 한가한 화면(대기실·최종)에서만 표정 그림을 미리 만든다 (문제 화면에서는 three.js 를 부르지 않음)
const idleScreen = () => S.screen !== 's-q' && S.screen !== 's-count' && S.screen !== 's-result';
setRenderGate(() => S.screen !== 's-q' && S.screen !== 's-count');
let warmTimer = 0;
function warmLater() {
  clearTimeout(warmTimer);
  warmTimer = setTimeout(() => {
    if (!S.avatar || !idleScreen()) return;
    warmMoods(S.avatar, 256, ['idle', 'happy', 'sad', 'sleep']);
    // 그림이 생기면 지금 화면에 바로 반영
    renderAvatar(S.avatar, 256).then(() => { if (idleScreen()) paintMe(); });
  }, 700);
}

// ------------------------------------------------------------------ 대기실 / 팀
const teamCount = (t) => {
  const v = S.teams[t];
  if (v == null) return 0;
  return typeof v === 'number' ? v : (v.members ?? v.count ?? 0);
};

// 섬 대기실: 빔에 섬이 떠 있을 때만 조종기가 보인다
const pad = createPad($('lobbyPad'), { send: (m) => send(m), buzz: () => vibrate(12) });
function syncPad(on) {
  pad.show(on);
  $('s-lobby').classList.toggle('isle', on);
}
S.padOff = () => syncPad(false);
$('lobbyEdit').addEventListener('click', () => { editorFrame('lobby'); openEd(); });

function showLobby() {
  if (S.screen === 's-join' && ED.mode === 'lobby') return;   // 꾸미는 중에는 화면을 바꾸지 않는다
  const team = S.mode === 'team';
  const myTeam = S.you ? S.you.team : null;
  if (team && S.teamPick === 'choose' && (myTeam == null || S.wantTeamPick)) { showTeamPick(); return; }
  S.wantTeamPick = false;
  resetTally();
  $('lobbyCode').textContent = S.code || '';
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
  $('lobbyEdit').hidden = false;
  if (S.isle) $('lobbyTitle').textContent = '빔 화면의 섬에서 놀아요!';
  show('s-lobby');
  syncPad(!!S.isle);
  paintMe();
  warmLater();
}

function showWait(title, sub) {
  $('teamBanner').classList.toggle('on', S.mode === 'team' && S.you && S.you.team != null);
  if (S.mode === 'team' && S.you && S.you.team != null) $('teamBanner').textContent = TEAM_NAMES[S.you.team];
  $('lobbyCode').textContent = S.code || '';
  $('lobbyTitle').textContent = title;
  $('lobbySub').innerHTML = esc(sub) + (S.you && S.you.score != null ? ` · 내 점수 <b>${num(S.you.score)}</b>` : '');
  $('changeTeam').hidden = true;
  $('lobbyEdit').hidden = true;
  syncPad(false);
  show('s-lobby');
  paintMe();
}

function showTeamPick() {
  const n = Math.max(2, Math.min(4, S.teamCount || 2));
  const g = $('teamGrid');
  g.className = 'team-grid' + (n === 4 ? ' n4' : '');
  g.innerHTML = Array.from({ length: n }, (_, t) =>
    `<button type="button" class="team-btn${S.you && S.you.team === t ? ' mine' : ''}" data-t="${t}" style="--tc:${TEAM_COLORS[t]}">
      <span class="tdot"></span><span class="tn">${TEAM_NAMES[t]}</span><span class="tc">${icon('users')}${teamCount(t)}명</span>${icon('check', 'tchk', 3)}</button>`).join('');
  show('s-team');
}
$('teamGrid').addEventListener('click', (e) => {
  const b = e.target.closest('.team-btn');
  if (!b) return;
  const t = +b.dataset.t;
  vibrate(20); snd('pop');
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
$('sndVib').hidden = !('vibrate' in navigator);   // 아이폰 사파리는 진동 없음 → 항목을 숨김
$('sndVib').addEventListener('click', () => {
  S.vib = !S.vib;
  setVibe(S.vib);
  LS.set('wr.vib', S.vib ? '1' : '0');
  paintSnd();
  vibrate(30);
});

// ------------------------------------------------------------------ 소리 설정 (독의 스피커 버튼 → 작은 카드: 소리 · 음량 · 배경음악)
const sndSheet = $('sndSheet');
function paintSnd() {
  $('sndVib').setAttribute('aria-checked', String(S.vib));
  if (!sfx) return;
  const m = sfx.muted;
  $('sndToggle').classList.toggle('off', m);
  $('sndOn').setAttribute('aria-checked', String(!m));
  $('sndVib').setAttribute('aria-checked', String(S.vib));
  $('sndBgm').setAttribute('aria-checked', String(sfx.bgmOn));
  $('sndVol').value = Math.round(sfx.volume * 100);
  $('sndVol').disabled = m;
  sndSheet.classList.toggle('muted', m);
}
function closeSnd() { sndSheet.hidden = true; $('sndToggle').setAttribute('aria-expanded', 'false'); }
$('sndToggle').addEventListener('click', () => {
  sndSheet.hidden = !sndSheet.hidden;
  $('sndToggle').setAttribute('aria-expanded', String(!sndSheet.hidden));
  paintSnd(); snd('pop'); hap('tap');
});
$('sndOn').addEventListener('click', () => { if (!sfx) return; sfx.setMuted(!sfx.muted); if (!sfx.muted) snd('pop'); hap('tap'); });
$('sndBgm').addEventListener('click', () => { if (!sfx) return; sfx.setBgmOn(!sfx.bgmOn); bgmFor(S.screen); hap('tap'); });
$('sndVol').addEventListener('input', (e) => { if (sfx) sfx.setVolume(+e.target.value / 100); });
$('sndVol').addEventListener('change', () => snd('pop'));
document.addEventListener('pointerdown', (e) => { if (!sndSheet.hidden && !e.target.closest('#sndSheet, #sndToggle')) closeSnd(); }, { passive: true });

// 화면에 맞는 배경음 (폰에서는 설정에서 켠 친구만 들린다). 문제 중에는 낮춰서 읽는 데 방해되지 않게.
const climaxNow = () => !!(S.q && (S.q.final || S.q.x2))
  || !!(S.style === 'boss' && S.boss && S.boss.max && !S.boss.ko && S.boss.hp / S.boss.max <= .25)
  || !!(S.style === 'race' && S.race && lapOf(S.race.dist || 0, S.race.lapLen) >= S.race.laps)
  || !!(S.style === 'tile' && S.tile && S.tile.layers && S.tile.start > 3 && S.tile.alive > 0 && S.tile.alive <= 3);   // 사라지는 땅: 마지막 몇 명
function bgmFor(id) {
  if (!sfx) return;
  let m = null, duck = false;
  if (id === 's-lobby' || id === 's-team') m = 'lobby';
  else if (id === 's-count' || id === 's-result' || id === 's-board') m = climaxNow() && id !== 's-count' ? 'climax' : 'game';
  else if (id === 's-hex') m = 'climax';
  else if (id === 's-q') { m = climaxNow() ? 'climax' : 'game'; duck = true; }
  else if (id === 's-final') m = 'podium';
  sfx.bgm(m); sfx.bgmDuck(duck);
}

// ------------------------------------------------------------------ 응원 (lobby/reveal/board/final 에서만, 1초에 1번)
const CHEER_SCREENS = new Set(['s-lobby', 's-result', 's-board', 's-final']);
const CHEER_GAP = 1000;
let cheerAt = 0, coolTimer = 0;
function paintDock() {
  const id = S.screen;
  const cheer = !!S.joined && CHEER_SCREENS.has(id);
  const dock = cheer || id === 's-team' || id === 's-lobby';
  $('cheerDock').classList.toggle('on', dock);
  $('cheerDock').classList.toggle('cheering', cheer);
  app.classList.toggle('dock-on', dock);
  if (!dock && !sndSheet.hidden) closeSnd();
}
function sendCheer(btn) {
  const kind = btn.dataset.cheer;
  if (!kind || !S.joined || !CHEER_SCREENS.has(S.screen)) return;
  const now = Date.now();
  btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
  if (now - cheerAt < CHEER_GAP) return; // 너무 빨리 누름: 통통 튀기만 하고 보내지 않음
  cheerAt = now;
  send({ t: 'cheer', kind });
  vibrate(12); snd('pop', { pitch: .9 + Math.random() * .45 });
  if (!reduced) {
    const fly = document.createElement('span');
    fly.className = 'cheer-fly';
    fly.style.setProperty('--fx', `${Math.round((Math.random() - .5) * 26)}px`);
    fly.innerHTML = btn.querySelector('svg')?.outerHTML || '';
    btn.appendChild(fly);
    setTimeout(() => fly.remove(), 950);
  }
  const box = $('cheers');
  box.classList.add('cool');
  clearTimeout(coolTimer);
  coolTimer = setTimeout(() => box.classList.remove('cool'), CHEER_GAP);
}
$('cheers').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.cheer');
  if (!b) return;
  e.preventDefault();
  b.dataset.pd = '1';
  sendCheer(b);
});
$('cheers').addEventListener('click', (e) => { // 키보드 · pointerdown 없는 환경
  const b = e.target.closest('.cheer');
  if (!b) return;
  if (b.dataset.pd) { delete b.dataset.pd; return; }
  sendCheer(b);
});

// ------------------------------------------------------------------ 카운트다운
let countRaf = 0;
function showCountdown(endsAt) {
  if (S.screen !== 's-count') { resetTally(); S.lapAlert = null; } // 새 판 시작
  const cb = $('countBell');
  cb.hidden = !S.bell && S.style !== 'race' && S.style !== 'boss' && S.style !== 'tile' && S.style !== 'hexrun';
  if (S.style === 'tile') cb.innerHTML = TL.countHtml();
  else if (S.style === 'hexrun') cb.innerHTML = HX.countHtml();
  else if (S.style === 'boss') cb.innerHTML = `<div class="bellbar"><span class="btag boss">${bossSvg('mad', { letters: false })}협동 보스전</span></div><p>다 같이 맞혀서 까먹구름을 쓰러뜨려요!<br><b>반 정답률 70% 넘으면 콤보 🔥</b></p>`;
  else if (S.style === 'race') cb.innerHTML = `<div class="bellbar"><span class="btag race">${KART_MINI}카트 레이스</span></div><p>빨리 맞힐수록 멀리 가요<br><b>3연속 정답이면 부스트 🔥</b></p>`;
  else if (S.bell) cb.innerHTML = `<div class="bellbar">${bellTag('gold')}${heartsHtml(S.bell.max, S.bell.max)}</div><p>틀리면 목숨이 하나씩 줄어요<br><b>끝까지 살아남아요!</b></p>`;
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
      el.classList.toggle('go', v.length > 1);
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
      if (v === '시작!') { snd('go'); hap('go'); } else { snd('tick', { n: +v }); hap('tick'); }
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
  S.style = q.style === 'bell' ? 'bell' : q.style === 'race' ? 'race' : q.style === 'boss' ? 'boss' : q.style === 'tile' ? 'tile' : q.style === 'hexrun' ? 'hexrun' : 'classic';
  if (S.style === 'bell') {
    if (!S.bell) takeStyle('bell', null, S.you);
    S.bell.reviveNext = false; S.bell.revMe = false;
  } else S.bell = null;
  if (S.style === 'race') { if (!S.race) takeRace(null); } else S.race = null;
  if (S.style === 'boss') { if (!S.boss) takeBoss(null); } else S.boss = null;
  S.q = { ...q };
  if (q.timeLimit && q.timeLimit < 1000) S.q.timeMs = q.timeLimit * 1000; else S.q.timeMs = q.timeLimit || 15000;
  if (same) return; // 중복 수신
  S.ans = null; S.accQi = -1; S.timeUp = false;
  S.hint = null; S.itemQi = -1; S.itemPending = -1;
  if (S.mate && S.mate.qi !== q.qi) S.mate = { ...S.mate, qi: q.qi, used: null, answered: 0, members: (S.mate.members || []).map((x) => ({ ...x, answered: false })) };
  renderQuestion();
  show('s-q');
  startTimer();
  const lastLap = S.style === 'race' && S.race && lapOf(S.race.dist || 0, S.race.lapLen) >= S.race.laps && S.lapAlert !== S.code;
  if (q.final || q.x2 || lastLap) {
    snd('finalLap'); hap('finalLap');
    if (lastLap) { S.lapAlert = S.code; toast('마지막 바퀴!', 'gift', 1800, 'flag'); }
  } else { snd('whoosh', { vol: .7 }); hap('tap'); }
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
    $('sentText').innerHTML = `<span class="ok">${icon('check', '', 3)}접수됐어요!</span> 다른 친구들을 기다리는 중…`;
  } else if (localAns) {
    // 보냈는데 서버가 못 받았으면 다시 보낸다 (답 상태를 잃지 않음)
    markAnswered(localAns, false);
    send({ t: 'answer', qi: q.qi, ...(localAns.text != null ? { text: localAns.text } : { choice: localAns.choice }) });
  }
  renderItems();
  renderStrip();
}

// 문제 번호 + 종류 칩 (문제/결과 화면 공통)
function paintHead(nEl, kEl, q) {
  nEl.innerHTML = q ? `${q.n || q.qi + 1}<small>/${q.total || '?'}</small>` : '';
  const k = kindLook(q);
  kEl.className = 'qk ' + k.cls;
  kEl.innerHTML = icon(k.ic) + esc(k.label);
}

function renderQuestion() {
  const q = S.q;
  paintHead($('qN'), $('qKind'), q);
  $('qSecs').textContent = Math.ceil((q.timeMs || 15000) / 1000);
  $('qScore').innerHTML = S.you && S.you.score ? `<small>내 점수</small>${num(S.you.score)}` : '';
  const fin = !!(q.final || q.x2);
  $('qFinal').hidden = !fin;
  $('qFinalT').textContent = q.x2 ? 'FINAL · 점수 2배' : 'FINAL · 마지막 문제';
  $('s-q').classList.toggle('is-final', fin);
  $('qAsk').textContent = isType(q.kind) ? '문제를 보고 답을 써요' : q.gtype === 'ox' ? '맞으면 O, 틀리면 X' : '빔 화면의 문제를 보고 골라요';
  const body = document.querySelector('#s-q .q-body');
  body.classList.toggle('typing', isType(q.kind));
  body.classList.remove('hurry-on');
  $('sent').classList.remove('on', 'late');
  $('mcGrid').classList.remove('done');
  $('sentText').textContent = '다른 친구들을 기다리는 중…';
  $('hintSlot').classList.remove('on');
  $('hintSlot').innerHTML = '';
  $('glowDouble').classList.remove('on');
  $('tbar').classList.remove('hurry', 'urgent'); $('qSecs').classList.remove('hurry', 'urgent'); document.querySelector('#s-q .timer').classList.remove('urgent');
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
    $('mcGrid').className = 'mc-grid' + (nC === 2 ? ' two' : nC === 3 ? ' three' : '') + (ox ? ' ox' : '');
    // OX: O 는 파랑, X 는 빨강 (보기 색 세트 그대로)
    $('mcGrid').innerHTML = Array.from({ length: nC }, (_, i) => i).map((i) => {
      const a = ox ? (i === 0 ? 2 : 1) : i + 1;
      const lbl = ox ? String(q.choices[i] || (i === 0 ? 'O' : 'X')) : `${i + 1}번`;
      return `<button type="button" class="mc a${a}" data-i="${i}" aria-label="${esc(lbl)}">
        ${ox ? `<span class="oxl display">${i === 0 ? 'O' : 'X'}</span>` : `<span class="shp">${SHAPES[i]}</span><span class="n display">${i + 1}</span>`}</button>`;
    }).join('');
  }
  paintBellQ();
  paintRaceQ();
  paintBossQ();
  TL.paintQ();
  renderItems();
  renderStrip();
}

function renderSlots() {
  const q = S.q;
  const box = $('slots');
  if (!q || q.kind !== 'type_en' || !q.len) { box.innerHTML = ''; return; }
  const typed = [...$('typeInput').value.replace(/\s/g, '')];
  const hintFirst = S.hint && S.hint.first ? String(S.hint.first).trim()[0] : '';
  box.className = 'slots' + (q.len > 9 ? ' many' : '') + (q.len > 14 ? ' lots' : '');
  let html = '';
  for (let i = 0; i < q.len; i++) {
    const ch = typed[i];
    if (ch) html += `<span class="slot f${i >= q.len ? ' x' : ''}">${esc(ch)}</span>`;
    else if (i === 0 && hintFirst) html += `<span class="slot given">${esc(hintFirst)}</span>`;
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
  const secs = $('qSecs'), track = document.querySelector('#s-q .timer');
  let hurry = false, urgent = false, lastSec = -1;
  const loop = () => {
    if (S.screen !== 's-q' || !S.q) return;
    const left = S.paused ? (S.q.endsAt - S.pausedAt) : (S.q.endsAt - serverNow());
    const frac = Math.max(0, Math.min(1, left / S.q.timeMs));
    bar.style.transform = `scaleX(${frac})`;
    const sec = Math.max(0, Math.ceil(left / 1000));
    if (sec !== lastSec) {
      lastSec = sec; secs.textContent = sec;
      if (sec >= 1 && sec <= 3 && left > 0 && !S.ans && !S.paused && !S.timeUp) { snd('low'); hap('tick'); }   // 마지막 3초: 두근
    }
    const u = left <= 3000 && left > 0;
    if (u !== urgent) { urgent = u; bar.classList.toggle('urgent', u); secs.classList.toggle('urgent', u); track.classList.toggle('urgent', u && !S.ans); }
    const h = left <= 5000 && left > 0;
    if (h !== hurry) {
      hurry = h;
      bar.classList.toggle('hurry', h);
      secs.classList.toggle('hurry', h);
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
  sent.querySelector('.sent-ico').innerHTML = icon('alarm');
  sent.classList.add('late');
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
  sent.querySelector('.sent-ico').innerHTML = icon('circle-check');
  sent.classList.remove('late');
  sent.querySelector('.sent-title').textContent = '제출 완료!';
  if (fresh) { $('sentText').textContent = '다른 친구들을 기다리는 중…'; hap('select'); snd('pop'); document.querySelector('#s-q .timer').classList.remove('urgent'); }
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
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.dataset.item = k;
      b.innerHTML = '<span class="ii"></span><span class="il"></span><span class="cnt num"></span>';
      bar.appendChild(b);
    }
    const look = itemLook(k);
    if (b.dataset.look !== look.ic) { b.dataset.look = look.ic; b.querySelector('.ii').innerHTML = icon(look.ic); b.querySelector('.il').textContent = look.name; }
    const cnt = b.querySelector('.cnt');
    if (cnt.textContent !== String(n)) { cnt.textContent = n; if (n < Number(cnt.dataset.n || n)) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } cnt.dataset.n = n; }
    b.classList.toggle('off', n <= 0 && usedItem !== k);
    b.classList.toggle('used', usedItem === k);
    const dis = (!!block && usedItem !== k) || n <= 0;
    b.setAttribute('aria-disabled', dis ? 'true' : 'false');
    b.toggleAttribute('disabled', dis);
  }
  bar.dataset.block = block;
}

$('items').addEventListener('click', (e) => {
  const b = e.target.closest('.item');
  if (!b) return;
  const k = b.dataset.item;
  const block = itemBlock();
  if (block) { toast(block); vibrate(40); return; }
  if (!(S.items[k] > 0)) { toast('이 아이템은 다 썼어요'); return; }
  useItem(k);
});
// disabled 버튼은 click 이 안 오므로 바 자체에서 이유 알려주기
$('items').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.item');
  if (!b || !b.disabled || b.classList.contains('used')) return;
  const why = $('items').dataset.block || (!(S.items[b.dataset.item] > 0) ? '이 아이템은 다 썼어요 (3연속 정답이면 충전!)' : '');
  if (why) { toast(why); vibrate(40); }
});

function useItem(k) {
  S.itemsBefore = { ...S.items };
  S.items[k] = Math.max(0, (S.items[k] || 0) - 1);
  S.itemQi = S.q.qi;
  S.itemPending = S.q.qi;
  hap('item'); snd('pop');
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
    by = `<div class="hint-by">${icon(itemLook(k).ic)}${esc(josa(h.by.name, '이', '가'))} ${esc(itemLook(k).name)} 아이템을 썼어요!</div>`;
  }
  let card = '';
  if (h.concept) {
    card = `<div class="hint concept"><span class="hi">${icon('bulb')}</span><span class="ctext">${esc(h.concept)}</span></div>`;
  } else if (Array.isArray(h.remove)) {
    for (const i of h.remove) { const b = document.querySelector(`#mcGrid .mc[data-i="${i}"]`); if (b) { b.classList.add('cut'); b.disabled = true; } }
    card = `<div class="hint concept"><span class="hi">${icon('scissors')}</span><span class="ctext">오답 2개를 지웠어요!</span></div>`;
  } else if (k === 'first' && h.first) {
    const parts = String(h.first).trim().split(/\s+/);
    const letters = parts.map((p, i) => `<span class="lt ${i === 0 ? 'on' : 'dim'}">${esc(p)}</span>`).join('');
    card = `<div class="hint"><span class="hi">${icon('letter-a')}</span><span class="letters">${letters}</span></div>`;
  } else if (k === 'pic' && h.pic) {
    card = `<div class="hint pic"><span class="hi">${icon('photo')}</span><span class="emo">${esc(h.pic)}</span></div>`;
  } else if (k === 'double') {
    card = `<div class="hint dbl"><span class="hi">${icon('multiplier-2x')}</span><span class="ctext">2배 찬스!${S.mode === 'team' ? ' (우리 팀 모두)' : ''}</span></div>`;
    $('glowDouble').classList.add('on');
  } else if (h.first || h.pic) {
    card = `<div class="hint pic"><span class="emo">${esc(h.pic || h.first)}</span></div>`;
  }
  if (!card) return;
  slot.innerHTML = by + card;
  slot.classList.add('on');
  if (fresh) { vibrate(30); snd('item', { vol: .8 }); }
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
    const face = url ? `<img alt="" src="${url}">` : blobHtml(x.avatar || { color: 0 });
    return `<span class="mate${me ? ' me' : ''}${x.answered ? ' ok' : ''}${x.online === false ? ' off' : ''}" title="${esc(x.name)}">${face}</span>`;
  }).join('');
  st.innerHTML = `<span class="tlabel"><i class="tdot"></i>우리 팀 <b class="num">${answered}/${of}</b></span><span class="mates">${mates}</span>`;
  st.classList.add('on');
}

// ------------------------------------------------------------------ 골든벨 (목숨 · 탈락 → 관객석 연습 · 패자부활전)
// 클래식 판에서는 아무것도 바꾸지 않는다 (S.style === 'bell' 일 때만)
const HEART_D = 'M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.1 1.8-1.9 3.3-3.1 5.4-3.1 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z';
const heartSvg = (cls = '') => `<svg class="hrt ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_D}"/></svg>`;
const BELL_SVG = '<svg class="bell-ic" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="8" r="4" fill="#E5A00F"/><path d="M32 10c-11 0-17 8.5-17 20v9l-5 7h44l-5-7v-9c0-11.5-6-20-17-20z" fill="#FFC23C" stroke="#3A3046" stroke-width="2.6" stroke-linejoin="round"/><path d="M22 26c1-5 4-8 8-9" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85"/><circle cx="32" cy="51" r="5.5" fill="#E5A00F" stroke="#3A3046" stroke-width="2.6"/></svg>';
const BELL_RES_CLS = ['b-rev', 'b-sit', 'b-aud', 'b-prac', 'b-elim', 'b-lost', 'b-safe', 'b-ok', 'bh'];

function takeStyle(style, bell, you) {
  S.style = style === 'bell' ? 'bell' : style === 'race' ? 'race' : style === 'boss' ? 'boss' : style === 'tile' ? 'tile' : style === 'hexrun' ? 'hexrun' : 'classic';
  if (S.style !== 'race') S.race = null;
  if (S.style !== 'boss') S.boss = null;
  if (S.style !== 'bell') { S.bell = null; return; }
  const prev = S.bell || {};
  const max = Number(bell && bell.max) || prev.max || 2;
  const lives = you && typeof you.lives === 'number' ? you.lives : (you && you.out ? 0 : max);
  const rn = !!(bell && bell.reviveNext);
  S.bell = {
    max, lives, out: !!(you && you.out),
    alive: bell && typeof bell.alive === 'number' ? bell.alive : (prev.alive ?? 0),
    start: (bell && bell.start) || prev.start || 0,
    reviveNext: rn, revMe: rn && !!(you && you.out),
  };
}
function takeBellResult(b) {
  S.style = 'bell';
  if (!S.bell) takeStyle('bell', { max: b.max }, { lives: b.lives, out: b.out });
  Object.assign(S.bell, { lives: b.lives ?? S.bell.lives, out: !!b.out, alive: b.alive ?? S.bell.alive });
  if (b.max) S.bell.max = b.max;
}

// ♥♥ (꽉 찬 = 남은 목숨, 빈 = 잃은 목숨). fx: 'lost' 방금 잃은 하트 / 'rev' 방금 살아난 하트
function heartsHtml(lives, max, fx = '') {
  let h = '';
  for (let i = 0; i < max; i++) {
    let c = i < lives ? 'on' : 'off';
    if (fx === 'lost' && i === lives) c = 'off lost';
    if (fx === 'rev' && i === 0 && lives > 0) c = 'on rev';
    h += heartSvg(c);
  }
  return `<span class="hearts" aria-label="목숨 ${lives}개">${h}</span>`;
}
function bellTag(kind) {
  if (kind === 'aud') return `<span class="btag aud">${icon('eye')}관객석 · 연습 중</span>`;
  if (kind === 'rev') return `<span class="btag rev">${heartSvg('on')}부활 찬스!</span>`;
  if (kind === 'sit') return `<span class="btag sit">${icon('zzz')}쉬는 문제 · 점수 없음</span>`;
  return `<span class="btag gold">${icon('bell')}골든벨</span>`;
}
// 이번 문제에서 내 처지: alive(살아있음) · aud(관객석 연습) · rev(탈락자 부활 찬스) · sit(패자부활전이라 쉼)
function bellMode() {
  if (!S.bell) return '';
  const revQ = !!(S.q && S.q.revive);
  if (S.bell.out) return revQ ? 'rev' : 'aud';
  return revQ ? 'sit' : 'alive';
}
function paintBellBar(el, mode, fx = '') {
  const B = S.bell;
  const tag = bellTag(mode === 'alive' ? 'gold' : mode);
  const left = `<span class="bleft">남은 친구 <b class="num">${B.alive}</b></span>`;
  el.innerHTML = tag + heartsHtml(B.lives, B.max, fx) + left;
  el.classList.toggle('last', B.lives === 1 && !B.out);   // 마지막 목숨은 두근두근
  el.hidden = false;
}

function paintBellQ() {
  const sc = $('s-q');
  const m = S.style === 'bell' && S.q && S.q.style === 'bell' ? bellMode() : '';
  sc.classList.toggle('bell-aud', m === 'aud');
  sc.classList.toggle('bell-rev', m === 'rev');
  sc.classList.toggle('bell-sit', m === 'sit');
  $('items').hidden = m === 'aud' || m === 'sit'; // 점수·목숨에 영향 없는 문제에서는 아이템을 아낀다
  $('qFinal').classList.toggle('rev', m === 'rev');
  if (!m) { $('qBell').hidden = true; return; }
  paintBellBar($('qBell'), m);
  if (m === 'aud') {
    $('qAsk').textContent = '연습이에요 · 같이 풀어 봐요';
    $('qScore').innerHTML = '<span class="prac">연습</span>';
  } else if (m === 'sit') {
    $('qAsk').textContent = '패자부활전 중 · 이번 문제는 쉬어요';
    $('qScore').innerHTML = '<span class="prac">점수 없음</span>';
  } else if (m === 'rev') {
    $('qAsk').textContent = '맞히면 목숨 1개로 부활!';
    $('qScore').innerHTML = '';
  }
  // 패자부활전: 탈락한 친구에게는 '부활 찬스!' 띠, 쉬는 친구·관객석에는 FINAL 띠를 숨김
  const band = $('qFinal');
  if (m === 'rev') { band.hidden = false; $('qFinalT').textContent = '부활 찬스! 맞히면 다시 무대로'; sc.classList.remove('is-final'); }
  else if (m === 'aud' || m === 'sit') { band.hidden = true; sc.classList.remove('is-final'); }
}

// 패자부활전 안내 (정답 공개 화면 위쪽)
function paintRevBanner(fresh) {
  const el = $('revBanner');
  const B = S.bell;
  if (!B || !B.reviveNext) { el.hidden = true; return; }
  el.className = 'card rev-banner' + (B.revMe ? '' : ' sit');
  el.innerHTML = B.revMe
    ? `<span class="rb-ic">${heartSvg('on')}</span><div><b>패자부활전이 열렸어요!</b><small>다음 문제 맞히면 부활!</small></div>`
    : `<span class="rb-ic">${icon('zzz')}</span><div><b>패자부활전이 열렸어요</b><small>다음 문제는 쉬어요 (목숨 그대로)</small></div>`;
  el.hidden = false;
  if (fresh) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; if (S.screen === 's-result') $('s-result').scrollTop = 0; }
}

function clearBellResult() {
  $('rBell').hidden = true;
  $('revBanner').hidden = true;
  $('resSub').hidden = true;
  $('resHeart').className = 'bheart';
  $('resHeart').innerHTML = '';
  $('resGain').hidden = false;
  return null;
}

// 골든벨 결과: 큰 제목·한 줄·하트 그림·남은 친구 카드를 바꾼다 (나머지는 클래식 결과 그대로)
function paintBellResult(r, b, mine) {
  const sc = $('s-result');
  let kind;
  if (b.revived) kind = 'rev';
  else if (b.sitOut) kind = 'sit';
  else if (b.revive && b.out) kind = 'revfail';
  else if (b.practice) kind = 'prac';
  else if (b.lost && b.out) kind = 'elim';
  else if (b.lost) kind = 'lost';
  else if (r.ok) kind = 'ok';
  else if (b.safe) kind = 'safe';
  else kind = 'spared'; // 끊겨 있어서 목숨을 안 잃음
  const lv = b.lives ?? 0;
  const L = {
    rev: { t: '부활!', sub: `${heartSvg('on')}다시 도전! 목숨 1개로 돌아왔어요`, cls: 'b-rev bh', heart: 'rev', mood: 'happy', anim: 'jump' },
    sit: { t: '쉬었어요', sub: '패자부활전이라 쉬었어요 · 목숨 그대로', cls: 'b-sit', mood: 'sleep', anim: 'doze' },
    revfail: { t: '아깝다!', sub: '부활은 다음 기회에! 계속 연습해요', cls: 'b-aud', mood: mine ? 'sad' : 'sleep', anim: 'droop' },
    prac: { t: r.ok ? '연습: 정답!' : mine ? '연습: 오답' : '연습: 시간 끝', sub: '관객석 · 점수 없이 연습 중', cls: 'b-aud b-prac', mood: r.ok ? 'happy' : '', anim: r.ok ? 'jump' : '' },
    elim: { t: '탈락…', sub: '하지만 계속 연습할 수 있어요!<br>패자부활전을 기다려요', cls: 'b-aud b-elim bh', heart: 'brk out', mood: 'sad', anim: 'droop' },
    lost: { t: mine ? '아깝다!' : '앗, 시간 끝!', sub: `목숨 <b>${lv}개</b> 남았어요`, cls: 'b-lost bh', heart: 'brk', mood: mine ? 'sad' : 'sleep', anim: mine ? 'droop' : 'doze' },
    safe: { t: '모두 틀렸어요!', sub: '이번엔 봐줄게요 😮‍💨', cls: 'b-safe bh', heart: 'safe', mood: '', anim: 'jump' },
    ok: { t: '정답!', sub: '', cls: 'b-ok' },
    spared: { t: mine ? '아깝다!' : '앗, 시간 끝!', sub: '이번엔 목숨 그대로예요', cls: '' },
  }[kind];
  BELL_RES_CLS.forEach((c) => sc.classList.remove(c));
  if (L.cls) sc.classList.add(...L.cls.split(' '));
  $('resTitle').textContent = L.t;
  $('resSub').innerHTML = L.sub;
  $('resSub').hidden = !L.sub;
  const hEl = $('resHeart');
  hEl.className = 'bheart' + (L.heart ? ' ' + L.heart : '');
  hEl.innerHTML = !L.heart ? ''
    : L.heart.startsWith('brk') ? `<span class="hh l">${heartSvg('on')}</span><span class="hh r">${heartSvg('on')}</span>`
      : heartSvg('on') + (L.heart === 'rev' ? '<i class="ring"></i>' : '');
  if (L.mood !== undefined) {
    const av = $('resAv');
    fillAvatar(av, S.avatar, 256, { mood: L.mood });
    av.classList.remove('jump', 'droop', 'doze'); void av.offsetWidth;
    if (L.anim) av.classList.add(L.anim);
  }
  paintBellBar($('rBell'), S.bell.out ? 'aud' : 'alive', kind === 'lost' || kind === 'elim' ? 'lost' : kind === 'rev' ? 'rev' : '');
  paintRevBanner(false);
  // 점수: 점수가 생긴 정답일 때만 (나머지는 하트가 주인공)
  const scored = kind === 'ok' && r.gain > 0;
  $('resGain').hidden = !scored;
  if (!scored) { $('resWhy').hidden = true; $('resStreak').hidden = true; }
  if (kind === 'safe') $('resBadges').innerHTML = `<span class="bdg safe">${heartSvg('on')}목숨 그대로!</span>`;
  else if (kind === 'lost' && lv === 1) $('resBadges').innerHTML = `<span class="bdg cheer2">${icon('heart')}마지막 목숨! 집중!</span>`;
  else if (kind !== 'ok' && kind !== 'lost' && kind !== 'spared') $('resBadges').innerHTML = '';
  // 남은 친구 카드
  const msg = {
    ok: b.over ? (b.alive <= 1 ? '마지막까지 남았어요!' : '끝까지 살아남았어요!') : '이대로 끝까지!',
    lost: '다음 문제부터 조심!', safe: '다 같이 다음 문제로!', rev: '다시 무대로!', spared: '다음 문제도 힘내요!',
    sit: '부활하는 친구를 기다려요',
  }[kind] || '관객석에서 응원해요';
  const right = S.bell.out ? '<span class="sc prac">연습</span>' : `<span class="sc num"><span class="scn">${num(r.score)}</span><small>점</small></span>`;
  $('resRank').innerHTML = `<div class="rk bl"><span class="big display num">${b.alive ?? '-'}<small>명</small></span><span class="of">남았어요<b>${esc(msg)}</b></span>${right}</div>`;
  return { kind, r };
}

function bellFeedback({ kind, r }) {
  if (kind === 'rev') { hap('win'); snd('rankup'); confetti(70); setTimeout(() => confetti(40), 700); return; }
  if (kind === 'elim') { hap('out'); snd('out'); return; }
  if (kind === 'lost') { hap('lost'); snd('wrong'); return; }
  if (kind === 'safe') { hap('correct'); snd('pop'); return; }
  if (kind === 'prac' && r.ok) { hap('tap'); snd('correct', { vol: .6 }); confetti(16); return; }
  hap('tap'); snd('pop', { vol: .6 });
}

function paintBellFinal(f, fb) {
  const w = document.querySelector('.final-wrap');
  const win = !!(fb && fb.win);
  w.classList.toggle('bell', !!fb);
  w.classList.toggle('bell-win', win);
  $('s-final').classList.remove('bw');
  const box = $('finalBell');
  box.hidden = !win;
  // 탈락한 친구: 등수 대신 "N문제 버텼어요!" 가 주인공 (등수는 3등 안일 때만 작게)
  const out = !!(fb && !win && fb.lasted != null);
  w.classList.toggle('bell-out', out);
  $('finalLast').hidden = !out;
  $('finalRankB').hidden = out;
  $('finalLbl').textContent = out ? '골든벨 결과' : '오늘 결과';
  if (out) {
    $('finalLast').textContent = fb.lasted > 0 ? `${fb.lasted}문제 버텼어요!` : '관객석에서 끝까지 함께했어요!';
    const rk = f.rank >= 1 && f.rank <= 3 ? `${f.of ?? S.count}명 중 ${f.rank}등 · ` : '';
    $('finalOf').textContent = `${rk}다음엔 골든벨을 울려 봐요!`;
  }
  if (!fb) { $('finalBestL').textContent = '최고 연속'; return; }
  if (win) {
    $('finalMedal').hidden = true;
    const others = Math.max(0, (fb.winners || 1) - 1);
    box.innerHTML = `<span class="bw-bell">${BELL_SVG}</span><b class="display">골든벨!</b><span>끝까지 살아남았어요${others ? ` · 친구 ${others}명과 함께` : ''}</span>`;
    const max = (S.bell && S.bell.max) || Math.max(1, fb.lives || 1);
    $('finalBestL').textContent = '남은 목숨';
    $('finalBest').innerHTML = heartsHtml(fb.lives || 0, Math.max(max, fb.lives || 0));
  } else $('finalBestL').textContent = '최고 연속'; // 탈락: 버틴 문제는 위 제목에 크게 나온다
}

// ------------------------------------------------------------------ 카트 레이스 (S.style === 'race' 일 때만 — 클래식·골든벨은 그대로)
// 점수 = 달린 거리(m). 문제 중: 작은 타원 미니맵 + 바퀴. 결과: 카트 탄 캐릭터 · 부스트 게이지 · 앞 친구까지 · 고스트(지난번의 나)
const RACE_RES_CLS = ['race', 'r-ok', 'r-spin', 'r-idle', 'r-boost', 'r-pad'];
// 고스트 기록 주인: 반 명단 로그인이면 학생 번호, 아니면 이름 (같은 폰을 다른 친구가 써도 섞이지 않게)
function raceWho() {
  const st = S.stu && S.stu.student;
  return st && st.id != null ? `id:${st.id}` : `nm:${S.name || ''}`;
}
// info = welcome/countdown 의 race {lapLen, laps, dist}. fresh = 새 레이스 시작
function takeRace(info, fresh = false) {
  if (S.style !== 'race') { S.race = null; return; }
  const prev = fresh ? {} : (S.race || SS.get('wr.race.' + S.code) || {});
  const i = info && typeof info === 'object' ? info : {};
  S.race = {
    lapLen: i.lapLen || prev.lapLen || 20,
    laps: i.laps || prev.laps || 3,
    dist: typeof i.dist === 'number' ? i.dist : (prev.dist || 0),
    leader: fresh ? 0 : (typeof prev.leader === 'number' ? prev.leader : null), // 새로고침하면 welcome 에 1등 거리가 없어서 마지막 결과 값을 쓴다
    toBoost: fresh ? 3 : (prev.toBoost || 3),
    qi: fresh ? -1 : (prev.qi ?? -1),
    rank: fresh ? null : (prev.rank ?? null),
    prevRank: fresh ? null : (prev.prevRank ?? null),
  };
  if (S.race.leader != null && S.race.leader < S.race.dist) S.race.leader = S.race.dist;
  if (fresh) SS.set('wr.race.' + S.code, null);
}
function takeRaceResult(r, rr) {
  if (S.style !== 'race' || !S.race) { S.style = 'race'; S.bell = null; takeRace(rr); }
  const R = S.race;
  if (R.qi !== r.qi) R.prevRank = R.rank; // 같은 결과를 다시 받으면(새로고침) 순위 변화 그대로
  Object.assign(R, {
    lapLen: rr.lapLen || R.lapLen, laps: rr.laps || R.laps,
    dist: typeof rr.dist === 'number' ? rr.dist : (r.score ?? R.dist),
    leader: typeof rr.leader === 'number' ? rr.leader : R.leader,
    toBoost: rr.toBoost || 3, qi: r.qi, rank: r.rank ?? R.rank,
  });
  SS.set('wr.race.' + S.code, R);
  ghostNote(S.code, raceWho(), r.qi, R.dist, R.lapLen);
}

function paintRaceQ() {
  const el = $('qRace');
  const on = S.style === 'race' && !!S.race && !!S.q;
  $('s-q').classList.toggle('race', on);
  if (!on) { el.hidden = true; el.innerHTML = ''; return; }
  const R = S.race;
  const me = R.dist || 0;
  const lead = R.leader;
  const gh = ghostAt(raceWho(), S.q.qi - 1); // 지난 레이스에서 같은 문제 전까지 간 거리
  const behind = lead != null && lead > me;
  const sub = behind ? `1등까지 ${num(lead - me)}m` : me > 0 ? '내가 1등! 🏁' : '출발!';
  const leg = ['<span><i class="me"></i>나</span>'];
  if (behind) leg.push('<span><i class="ld"></i>1등</span>');
  if (gh != null) leg.push('<span><i class="gh"></i>지난번의 나</span>');
  el.innerHTML = miniMap({ lapLen: R.lapLen, me, leader: lead, ghost: gh })
    + `<div class="rinfo"><div class="rl1"><b class="rlap display">${lapOf(me, R.lapLen)}바퀴째</b><span class="rdist num">${num(me)}m</span></div>`
    + `<div class="rsub">${sub}</div><div class="rleg">${leg.join('')}</div></div>`;
  el.hidden = false;
  $('qScore').innerHTML = '';
}

function clearRaceResult() {
  const sc = $('s-result');
  RACE_RES_CLS.forEach((c) => sc.classList.remove(c));
  $('rBoost').hidden = true;
  $('rGap').hidden = true;
  $('resRide').hidden = true;
  return null;
}

function paintRaceResult(r, rr, mine, dbl) {
  const sc = $('s-result');
  const R = S.race;
  clearRaceResult();
  const kind = r.ok ? 'ok' : rr.spin ? 'spin' : rr.idle ? 'idle' : 'off'; // off = 끊겨 있었음
  sc.classList.add('race', 'r-' + (kind === 'off' ? 'idle' : kind));
  if (kind === 'ok' && rr.boost) sc.classList.add('r-boost');
  if (kind === 'ok' && rr.pad) sc.classList.add('r-pad');
  const dist = R.dist || 0;
  const who = raceWho();

  // 큰 제목 + 한 줄
  if (kind === 'ok') $('resTitle').textContent = '정답!';
  else if (kind === 'spin') $('resTitle').textContent = '빙글~';
  else $('resTitle').innerHTML = '앗, 시간 끝! <small class="tz">Zz</small>';
  const right = r.answerText ? String(r.answerText) : '';
  const sub = kind === 'spin' ? (right ? `아깝다! 정답은 <b>${esc(right)}</b>` : '아깝다!')
    : kind === 'idle' ? '괜찮아요! 다음 문제는 같이 달려요 🙂'
      : kind === 'off' ? '다음 문제부터 다시 달려요!' : '';
  $('resSub').innerHTML = sub;
  $('resSub').hidden = !sub;

  // 카트 탄 캐릭터 (정답 = 웃음 · 빙글 = 울상 · 시간 끝 = 졸음)
  const ride = $('resRide');
  $('resKart').innerHTML = kartSvg(r.rank ?? '');
  fillAvatar($('resRideAv'), S.avatar, 256, { mood: kind === 'ok' ? 'happy' : kind === 'spin' ? 'sad' : 'sleep' });
  ride.className = 'ride';
  void ride.offsetWidth;
  ride.classList.add(kind === 'ok' ? (rr.boost ? 'boost' : rr.pad ? 'pad' : 'go') : kind === 'spin' ? 'spin' : 'doze');
  ride.hidden = false;

  // +14m
  const gainEl = $('resGain');
  gainEl.hidden = kind !== 'ok';
  if (kind === 'ok') gainEl.innerHTML = `<span id="gainN">+${num(rr.d ?? r.gain)}</span><small>m</small>`;
  const badges = [];
  if (kind === 'ok') {
    if (rr.boost) badges.push(`<span class="bdg fire">🔥 ${r.streak || 3}연속 부스트! ×1.5</span>`);
    if (rr.pad) badges.push(`<span class="bdg pad">${icon('trending-up', '', 2.6)}따라잡기 부스트! ×1.2</span>`);
    if (dbl) badges.push(`<span class="bdg up">${icon('multiplier-2x')}더블 ×2</span>`);
  }
  $('resBadges').innerHTML = badges.join('');
  $('resWhy').hidden = true;
  $('resStreak').hidden = true;

  // 부스트 게이지: 3칸 중 3 - toBoost 칸
  const tb = Math.min(3, Math.max(1, rr.toBoost || 3));
  const fired = kind === 'ok' && !!rr.boost;
  const filled = fired ? 3 : 3 - tb;
  const bl = fired ? '부스트 발동! 다시 모아요' : tb === 3 ? '3번 연속 맞히면 🔥' : `${tb}번 더 맞히면 🔥`;
  const bx = $('rBoost');
  bx.className = 'card rboost' + (fired ? ' fired' : '');
  bx.innerHTML = `<span class="bt display">부스트</span><span class="bds">${[0, 1, 2].map((i) => `<i class="bd${i < filled ? ' on' : ''}"></i>`).join('')}</span><span class="bs">${bl}</span>`;
  bx.hidden = false;

  // 앞 친구까지 + 작은 띠 (나 · 지난번의 나 · 앞 친구)
  const ah = rr.ahead && typeof rr.ahead === 'object' && rr.ahead.gap > 0 ? rr.ahead : null;
  const gh = ghostAt(who, r.qi);
  const gapTxt = ah ? `앞 친구까지 <b>${num(ah.gap)}m</b>` : '';
  let head;
  if (kind === 'spin') head = '뒤로는 안 가요 🙂 <b>다음 문제</b>로 만회!';
  else if (!ah) head = '1등으로 달리는 중! 🏁';
  else head = `${gapTxt} — ${ah.gap <= 14 ? '1문제면 추월!' : '조금만 더!'}`;
  const gd = gh != null ? dist - gh : null;
  const ghTxt = gd == null ? '' : gd === 0 ? '👻 지난번 나랑 똑같아요' : `👻 지난번 나보다 <b class="${gd > 0 ? 'up' : 'dn'}">${gd > 0 ? '+' : ''}${num(gd)}m</b>`;
  const lapTxt = `${lapOf(dist, R.lapLen)}바퀴째 · <b>${num(dist)}m</b>`;
  const foot = (kind === 'spin' ? [gapTxt || '<b>아직 1등!</b>', ghTxt || lapTxt] : [ghTxt, lapTxt]).filter(Boolean);
  const pts = [{ k: 'me', v: dist }];
  if (gh != null) pts.push({ k: 'gh', v: gh });
  if (ah) pts.push({ k: 'fr', v: dist + ah.gap });
  const vs = pts.map((p) => p.v);
  const span = Math.max(Math.max(...vs) - Math.min(...vs), 24);
  const lo = (Math.max(...vs) + Math.min(...vs)) / 2 - span / 2;
  const xp = (v) => (10 + ((v - lo) / span) * 74).toFixed(1);
  let strip = '<span class="sl"></span>';
  if (gh != null) strip += `<span class="sk gh" style="left:${xp(gh)}%"><span class="avatar-box" data-av="gh"></span></span>`;
  if (ah) strip += `<span class="sk fr" style="left:${xp(dist + ah.gap)}%"><b>${esc([...String(ah.name || '?')][0])}</b><em>${esc(ah.name)}</em></span>`;
  strip += `<span class="sk me" style="left:${xp(dist)}%"><span class="avatar-box" data-av="me"></span></span>`;
  if (!ah) strip += `<span class="sflag">${FLAG_SVG}</span>`;
  const gp = $('rGap');
  gp.innerHTML = `<div class="vt">${head}</div><div class="strip">${strip}</div><div class="rfoot">${foot.map((x) => `<span>${x}</span>`).join('')}</div>`;
  gp.hidden = false;
  fillAvatar(gp.querySelector('[data-av="me"]'), S.avatar, 256, { mood: kind === 'ok' ? 'happy' : kind === 'spin' ? 'sad' : '' });
  const ga = gp.querySelector('[data-av="gh"]');
  if (ga) fillAvatar(ga, S.avatar, 256);

  // 순위 (지난 결과보다 ▲/▼)
  const pr = R.prevRank;
  const d = pr != null && r.rank != null ? pr - r.rank : 0;
  const mv = d > 0 ? `<span class="move up">▲ ${d}칸 올라왔어요</span>` : d < 0 ? `<span class="move down">▼ ${-d}칸</span>` : `<span class="sc num">${num(dist)}<small>m</small></span>`;
  $('resRank').innerHTML = `<div class="rk"><span class="big display num">${r.rank ?? '-'}<small>등</small></span><span class="of">${r.of ?? S.count}명 중</span>${mv}</div>`;
  return { kind, boost: fired };
}

function raceFeedback({ kind }) {
  if (kind === 'spin') { hap('lost'); snd('wrong'); return; }
  hap('tap'); snd('out', { vol: .7 });   // 시간 끝: 한숨처럼 살짝
}

function paintRaceFinal(f) {
  const fr = f.race && typeof f.race === 'object' ? f.race : null;
  $('finalScoreL').textContent = fr ? '달린 거리' : '점수';
  const box = $('finalRace');
  if (!fr) { box.hidden = true; box.innerHTML = ''; return; }
  const dist = typeof fr.dist === 'number' ? fr.dist : (f.score || 0);
  const lapLen = fr.lapLen || (S.race && S.race.lapLen) || 20;
  const laps = fr.laps || 3;
  $('finalScore').innerHTML = `${num(dist)}<small>m</small>`;
  $('finalLbl').textContent = '레이스 결과';
  const nLap = Math.round((dist / lapLen) * 10) / 10;
  const prev = ghostFinish(S.code, raceWho(), dist, lapLen); // 지난 레이스 최종 거리 (없으면 null)
  const beat = prev != null && dist > prev;
  const line = beat ? `<span class="rf-gh">지난번보다 <b>+${num(dist - prev)}m</b> 더 달렸어요! 🎉</span>`
    : `<span class="rf-s">${dist >= lapLen * laps ? `${laps}바퀴 완주! 🏁` : '끝까지 잘 달렸어요!'}</span>`;
  box.innerHTML = `<span class="rf-ic">${KART_MINI}</span><div class="rf-t"><b class="display">총 ${num(dist)}m · ${nLap}바퀴</b>${line}</div>`;
  box.classList.toggle('beat', beat);
  box.hidden = false;
}

// ------------------------------------------------------------------ 협동 보스전 (S.style === 'boss' 일 때만 — 클래식·골든벨·레이스는 그대로)
// 반 전체가 한 팀: 정답 = 까먹구름 공격. 점수 = 내가 준 피해. 문제 중: 작은 까먹구름 + 체력 막대 + 콤보. 결과: 별 던지기 · 체력 카드 · 먹힌 단어
const BOSS_RES_CLS = ['boss', 'k-ok', 'k-miss', 'k-ko'];
const mulTxt = (m) => String(Math.round((Number(m) || 1) * 10) / 10);
// info = welcome/countdown 의 boss {hp, max, combo, ko, dmg}. fresh = 새 판 시작
function takeBoss(info, fresh = false) {
  if (S.style !== 'boss') { S.boss = null; return; }
  const prev = fresh ? {} : (S.boss || {});
  const i = info && typeof info === 'object' ? info : {};
  const max = i.max || prev.max || 0;
  S.boss = {
    max,
    hp: typeof i.hp === 'number' ? i.hp : (prev.hp ?? max),
    combo: typeof i.combo === 'number' ? i.combo : (prev.combo || 0),
    ko: i.ko != null ? !!i.ko : !!prev.ko,
    dmg: typeof i.dmg === 'number' ? i.dmg : (prev.dmg || 0),
    qi: prev.qi ?? -1,
  };
}
// 결과 받기 → 이번 공격 전 체력(막대가 줄어드는 시작점)을 돌려준다
function takeBossResult(r, bb) {
  if (S.style !== 'boss' || !S.boss) { S.style = 'boss'; S.bell = null; S.race = null; takeBoss(null); }
  const B = S.boss;
  const max = bb.max || B.max || 0;
  let before = Math.min(max, (bb.hp || 0) + (bb.classDmg || 0));
  if (bb.ko && B.qi !== r.qi && B.hp > (bb.hp || 0) && B.hp < before) before = B.hp; // 퇴치: 남은 체력보다 많이 때림
  Object.assign(B, { hp: bb.hp ?? B.hp, max, combo: bb.combo || 0, ko: !!bb.ko, dmg: bb.total ?? r.score ?? B.dmg, qi: r.qi });
  return before;
}

// 결과 화면 위 '다음 문제 준비 중' 글자 (아이콘 뒤 글자만 바꾼다)
function bossWait(over) {
  const t = document.querySelector('#s-result .wait');
  const n = t && t.lastChild;
  if (n && n.nodeType === 3) n.textContent = over ? '결과 발표 준비 중' : '다음 문제 준비 중';
}

function paintBossQ() {
  const el = $('qBoss');
  const on = S.style === 'boss' && !!S.boss && !!S.q;
  $('s-q').classList.toggle('boss', on);
  if (!on) { el.hidden = true; el.innerHTML = ''; return; }
  const B = S.boss;
  const combo = B.combo >= 2 ? `<span class="bcombo display">콤보 x${B.combo}!</span>` : '';
  el.innerHTML = `<span class="bmini">${bossSvg(B.ko ? 'ko' : 'mad', { letters: false })}</span>`
    + `<div class="binfo"><div class="bl1"><b class="bn display">까먹구름</b><span class="bv num"><b>${num(B.hp)}</b><span class="mx"> / ${num(B.max)}</span></span></div>${hpBarHtml(B.hp, B.max, { sm: true })}</div>${combo}`;
  el.classList.toggle('cb', !!combo);
  el.hidden = false;
  const my = B.dmg || (S.you && S.you.score) || 0;
  $('qScore').innerHTML = my ? `<small>내가 준 피해</small>${num(my)}` : '';
}

function clearBossResult() {
  const sc = $('s-result');
  BOSS_RES_CLS.forEach((c) => sc.classList.remove(c));
  ['resBoss', 'rMvp', 'rBossHp', 'rAte'].forEach((id) => { $(id).hidden = true; });
  $('resBoss').innerHTML = '';
  bossWait(false);
  return null;
}

function paintBossResult(r, bb, mine, dbl, before) {
  const sc = $('s-result');
  clearBossResult();
  const ok = !!r.ok;
  const ko = !!bb.newKo;
  const cd = bb.classDmg || 0;
  const hit = cd > 0;
  sc.classList.add('boss', ok ? 'k-ok' : 'k-miss');
  if (ko) sc.classList.add('k-ko');
  bossWait(!!bb.over); // 퇴치·마지막 문제면 다음은 최종 결과

  // 큰 제목 + 한 줄 (틀려도 다정하게: 친구들이 대신 공격)
  $('resTitle').textContent = ko ? '보스 퇴치!' : ok ? '정답!' : mine ? '아깝다!' : '앗, 시간 끝!';
  const right = r.answerText ? String(r.answerText) : '';
  const lines = [];
  if (ko) lines.push('우리 반이 까먹구름을 쓰러뜨렸어요 🎉');
  if (!ok) {
    if (right) lines.push(`정답은 <b>${esc(right)}</b>`);
    if (!ko) lines.push(hit ? `친구들이 대신 공격했어요 💪 <b class="cd">-${num(cd)}</b>` : '다음 문제는 다 같이 공격해요! 💪');
  }
  $('resSub').innerHTML = lines.join('<br>');
  $('resSub').hidden = !lines.length;

  // 캐릭터(왼쪽 아래) → 까먹구름(오른쪽 위)에 별 던지기. 틀리면 친구들 별이 날아온다
  const mood = ko || bb.ko ? 'ko' : hit ? 'hurt' : bb.ate ? 'munch' : 'mad';
  let h = `<div class="bwrap">${bossSvg(mood)}${ko ? '<span class="kos display">KO</span>' : ''}</div>`;
  if (ok && r.gain > 0) h += `<span class="bstar me">${STAR_SVG}</span>`;
  else if (hit) h += [1, 2, 3].map((i) => `<span class="bstar fr f${i}">${STAR_SVG}</span>`).join('');
  if (hit) h += `<span class="bpow"></span><span class="bdmgf display num">-${num(ok ? r.gain : cd)}</span>`;
  if (!ok && !hit && bb.ate && bb.ate.word) h += `<span class="bword">${esc(bb.ate.word)}</span>`;
  const scene = $('resBoss');
  scene.className = 'bscene' + (ok ? ' mine' : hit ? ' friends' : ' calm') + (ko ? ' ko' : '');
  scene.innerHTML = h;
  scene.hidden = false;
  if (ko && !ok) { // 친구들이 쓰러뜨렸어도 같이 기뻐요
    const av = $('resAv');
    fillAvatar(av, S.avatar, 256, { mood: 'happy' });
    av.classList.remove('jump', 'droop', 'doze'); void av.offsetWidth; av.classList.add('jump');
  }

  // 공격 +320
  const gainEl = $('resGain');
  gainEl.hidden = !ok;
  if (ok) gainEl.innerHTML = `<small class="gl">공격</small><span id="gainN">+${num(r.gain)}</span>`;
  const badges = [];
  if (bb.combo >= 2) badges.push(`<span class="bdg combo">${icon('flame')}콤보 x${bb.combo} · 공격 ×${mulTxt(bb.mul)}</span>`);
  if (ok && dbl) badges.push(`<span class="bdg up">${icon('multiplier-2x')}더블 ×2</span>`);
  $('resBadges').innerHTML = badges.join('');
  $('resWhy').hidden = true;
  $('resStreak').hidden = true;

  // 이번 문제 MVP (가장 빨리 맞힌 친구)
  const mvp = $('rMvp');
  if (ok && bb.mvp) {
    mvp.innerHTML = `<span class="ms">${STAR_SVG}</span><span><b>이번 문제 MVP!</b> 가장 빨리 맞혔어요</span>`;
    mvp.hidden = false;
  }

  // 까먹구름 체력 카드
  const hp = $('rBossHp');
  const left = (bb.hp || 0) > 0 ? `<b class="num">${num(bb.hp)}</b> 남음` : '<b class="ko">KO!</b>';
  hp.innerHTML = `<div class="bl"><span class="bn display">까먹구름</span><span class="bv">${left}<small> / ${num(bb.max)}</small></span></div>`
    + hpBarHtml(bb.hp || 0, bb.max || 1, { from: before })
    + `<div class="bfoot">우리 반 이번 공격 <b>${cd > 0 ? '-' : ''}${num(cd)}</b> · 정답률 <b>${num(bb.acc ?? 0)}%</b></div>`;
  hp.hidden = false;

  // 내가 준 피해 · 우리 반 몇 등
  $('resRank').innerHTML = `<div class="rk bk"><span class="lb">내가 준 피해</span><b class="big display num">${num(bb.total ?? r.score)}</b><span class="rkc">우리 반 ${r.rank ?? '-'}등</span></div>`;

  // 보스가 먹은 단어 (반 정답률 60% 미만)
  if (bb.ate && bb.ate.word) {
    const a = $('rAte');
    a.innerHTML = `<span class="bai">${bossSvg('munch', { letters: false })}</span><span class="bat">까먹구름이 '<b>${esc(bb.ate.word)}</b>'를 먹었어요 🍽️<small>다음 시간에 다시 나와요</small></span>`;
    a.hidden = false;
  }
  return { ok, ko };
}

function bossFeedback({ ok, ko }, r) {
  const bb = r.boss || {};
  if (ko) { hap('bossKo'); snd('bossKo'); confetti(80); setTimeout(() => confetti(50), 900); }
  else if (ok) {
    hap('bossHit'); snd('bossHit'); confetti(30);
    if (bb.combo >= 2) setTimeout(() => { snd('combo', { n: bb.combo }); hap('streak', bb.combo); }, 300);
  } else if ((bb.classDmg || 0) > 0) { hap('tap'); snd('bossHit', { vol: .55 }); }   // 친구들이 대신 공격
  else { hap('tap'); snd('wrong', { vol: .6 }); } // 틀려도 한 번만 살짝
  if (ok && r.gain > 0 && !reduced) countUp($('gainN'), r.gain, '+');
}

function paintBossFinal(f, fo) {
  const w = document.querySelector('.final-wrap');
  w.classList.toggle('boss', !!fo);
  w.classList.toggle('boss-win', !!(fo && fo.win));
  S.bossEnd = fo;
  $('s-final').classList.toggle('bko', !!(fo && fo.win));
  const box = $('finalBoss'), ea = $('finalEaten');
  if (!fo) { box.hidden = true; box.innerHTML = ''; ea.hidden = true; ea.innerHTML = ''; return; }
  $('finalScoreL').textContent = '내가 준 피해';
  $('finalScore').textContent = num(fo.dmg ?? f.score);
  if (fo.win) {
    box.innerHTML = `<b class="bt display">보스 퇴치!</b><span class="bs">우리 반이 까먹구름을 쓰러뜨렸어요</span>`
      + `<div class="bstage"><div class="avatar-box fav" id="finalBossAv"></div><div class="bwrap">${bossSvg('ko')}<span class="kos display">KO</span></div></div>`;
  } else {
    box.innerHTML = `<b class="bt display">아쉽다!</b><span class="bs">까먹구름이 도망갔어요…<br><b>다음에 다시 도전!</b></span>`
      + `<div class="bstage"><div class="avatar-box fav" id="finalBossAv"></div><div class="bwrap">${bossSvg('mad')}</div></div>`
      + `<div class="card bhp"><div class="bl"><span class="bn display">남은 체력</span><span class="bv"><b class="num">${num(fo.hp)}</b><small> / ${num(fo.max)}</small></span></div>${hpBarHtml(fo.hp || 0, fo.max || 1)}</div>`;
  }
  box.className = 'bfin ' + (fo.win ? 'win' : 'lose');
  box.hidden = false;
  fillAvatar($('finalBossAv'), S.avatar, 256, { mood: fo.win ? 'happy' : '' });
  // 까먹구름이 먹은 단어 → 다음 시간 복습
  const eaten = (Array.isArray(fo.eaten) ? fo.eaten : []).filter((e) => e && e.word);
  ea.innerHTML = eaten.length
    ? `<div class="et"><span class="bai">${bossSvg('munch', { letters: false })}</span><b>까먹구름이 먹은 단어</b></div><div class="ew">${eaten.map((e) => `<span>${esc(e.word)}</span>`).join('')}</div><small class="es">다음 시간 첫 판에 다시 나와요</small>`
    : '<div class="et"><span class="bai sh">🛡️</span><b>먹힌 단어 없음!</b></div><small class="es">우리 반이 모든 단어를 지켰어요</small>';
  ea.hidden = false;
}

// ------------------------------------------------------------------ 결과
function teamLineHtml(t) {
  if (!t || S.mode !== 'team') return '';
  const ti = S.you ? S.you.team : null;
  const nm = ti != null ? TEAM_NAMES[ti] : '우리 팀';
  const c = ti != null ? TEAM_COLORS[ti] : 'var(--accent)';
  const bits = [];
  if (t.correct != null && t.of != null && S.style !== 'hexrun') bits.push(`${t.correct}/${t.of}명 정답`);
  if (t.rank != null) bits.push(`팀 ${t.rank}등`);
  return `<span class="sw" style="background:${c}"></span><b>${esc(nm)}</b><span>${bits.join(' · ')}</span>` +
    (t.score != null ? `<span class="r num">${num(t.score)}점${t.gain ? ` <small>+${num(t.gain)}</small>` : ''}</span>` : '');
}
function setTeamLine(el, t) { const h = teamLineHtml(t); el.innerHTML = h; el.hidden = !h; }
const CIRCLED = ['①', '②', '③', '④'];

// 내 점수가 어디서 왔는지 (서버 점수식: 기본 + 빠르기 + 연속, 더블이면 ×2)
function gainParts(r, dbl, x2 = false) {
  if (!r.ok || !(r.gain > 0)) return [];
  const raw = r.gain / ((dbl ? 2 : 1) * (x2 ? 2 : 1));
  const sb = r.streak >= P.SCORE.streakFrom ? P.SCORE.streakBonus : 0;
  const sp = Math.round(raw - P.SCORE.base - sb);
  const out = [];
  if (sp >= 0 && sp <= P.SCORE.speed) {
    out.push(`기본 ${num(P.SCORE.base)}`);
    if (sp > 0) out.push(`빠르기 +${num(sp)}`);
    if (sb) out.push(`연속 +${num(sb)}`);
  }
  if (dbl) out.push('더블 ×2');
  if (x2) out.push('마지막 문제 ×2');
  return out;
}

// 이번 판 기록 (맞힌 문제 · 최고 연속) — 최종 화면 카드용. 새로고침해도 남게 sessionStorage
function tally() {
  const t = SS.get('wr.tally.' + S.code);
  return t && typeof t === 'object' && t.qis ? t : { qis: {}, best: 0 };
}
function noteTally(r) {
  const t = tally();
  t.qis[r.qi] = r.ok ? 1 : 0;
  t.best = Math.max(t.best || 0, r.ok ? (r.streak || 1) : 0);
  SS.set('wr.tally.' + S.code, t);
}
function resetTally() { SS.set('wr.tally.' + S.code, null); }

// 내가 낸 답 글자 (보기형이면 보기 글, 입력형이면 쓴 글)
function myAnswerText(q, qi) {
  const a = S.ans && S.ans.qi === qi ? S.ans : null;
  if (!a) return '';
  if (a.text != null) return a.text;
  if (a.choice != null && q && Array.isArray(q.choices)) {
    const c = q.choices[a.choice];
    if (c == null) return '';
    return q.gtype === 'ox' ? String(c) : (CIRCLED[a.choice] ? CIRCLED[a.choice] + ' ' : '') + c;
  }
  return '';
}

function showResult(r) {
  const mine = r.answered != null ? !!r.answered : !!(S.ans && S.ans.qi === r.qi);
  const sc = $('s-result');
  const state = r.ok ? 'ok' : (mine ? 'bad' : 'late');
  sc.classList.remove('ok', 'bad', 'late', ...BELL_RES_CLS);
  sc.classList.add(state);
  const b = r.bell && typeof r.bell === 'object' ? r.bell : null;
  const rr = r.race && typeof r.race === 'object' ? r.race : null;
  const bb = r.boss && typeof r.boss === 'object' ? r.boss : null;
  const tl = r.tile && typeof r.tile === 'object' ? r.tile : null;
  let hpBefore = null;
  if (b) takeBellResult(b);
  else if (rr) takeRaceResult(r, rr);
  else if (bb) hpBefore = takeBossResult(r, bb);
  else if (tl) { S.style = 'tile'; S.bell = null; S.race = null; S.boss = null; }
  else if (S.style === 'bell' || S.style === 'race' || S.style === 'boss' || S.style === 'tile') { S.style = 'classic'; S.race = null; S.boss = null; }
  const prevScore = S.you && typeof S.you.score === 'number' ? S.you.score : 0;
  if (S.you) { S.you.score = r.score; S.you.rank = r.rank; }
  if (r.rank != null) S.rankHist.push(r.rank);
  if (r.items) S.items = { ...r.items };
  if (!b || (!b.practice && !b.sitOut && !b.revive)) noteTally(r); // 골든벨 연습·패자부활전은 기록에 안 넣음
  const q = S.q && S.q.qi === r.qi ? S.q : null;
  paintHead($('rN'), $('rKind'), q ? (q.total ? q : { ...q, total: r.total }) : { qi: r.qi, kind: 'mc_en_ko', total: r.total });
  const dbl = r.double != null ? !!r.double : S.doubleQi === r.qi;

  // 큰 제목: 정답! / 아깝다! / 시간 끝!
  $('resTitle').textContent = r.ok ? '정답!' : mine ? '아깝다!' : '앗, 시간 끝!';

  // 내 답 vs 정답
  $('resPill').innerHTML = r.ok ? icon('check', '', 3) : mine ? icon('x', '', 3) : icon('alarm');
  const head = q && (q.kind === 'mc_en_ko' || q.kind === 'type_ko' || q.kind === 'mc_ko_en' || q.kind === 'type_en') && q.prompt ? q.prompt : '';
  const right = r.answerText ? (() => {
    const ci = q && Array.isArray(q.choices) && q.gtype !== 'ox' ? q.choices.indexOf(r.answerText) : -1;
    return (ci >= 0 && !String(r.answerText).startsWith(CIRCLED[ci]) ? CIRCLED[ci] + ' ' : '') + r.answerText;
  })() : '';
  const myText = myAnswerText(q, r.qi);
  let ans = head ? `<span class="ah">${esc(head)}</span>` : '';
  if (r.ok) ans += `<span class="row">내 답<b>${esc(myText || right)}</b></span>`;
  else if (mine) {
    ans += `<span class="row">내 답<b>${esc(myText || '?')}</b></span>`;
    if (right) ans += `<em>정답<b>${esc(right)}</b></em>`;
  } else if (right) ans += `<span class="row">정답<b>${esc(right)}</b></span>`;
  $('resAnswer').innerHTML = ans;
  $('resMine').hidden = !ans;

  // 캐릭터 표정: 정답 = 웃음, 오답 = 울음, 안 냄 = 졸음 (미리 만든 그림만 — 없으면 기본 그림 + 움직임)
  const mood = r.ok ? 'happy' : mine ? 'sad' : 'sleep';
  const av = $('resAv');
  fillAvatar(av, S.avatar, 256, { mood });
  av.classList.remove('jump', 'droop', 'doze'); void av.offsetWidth; av.classList.add(r.ok ? 'jump' : mine ? 'droop' : 'doze');

  const gainEl = $('resGain');
  gainEl.innerHTML = r.ok ? `<span id="gainN">+${num(r.gain)}</span><small>점</small>` : `0<small>점</small>`;
  const x2 = !!(r.x2 || (q && q.x2));
  const parts = gainParts(r, dbl, x2);
  if (S.q && S.q.qi === r.qi && (S.q.isTrivia || S.q.kind === 'trivia') && r.ok) parts.push('상식 퀴즈');
  $('resWhy').innerHTML = parts.map((x) => `<span>${esc(x)}</span>`).join('');
  $('resWhy').hidden = !parts.length;
  $('resExplain').hidden = !r.explain;
  $('resExplain').innerHTML = r.explain ? `${icon('bulb')}<span>${esc(r.explain)}</span>` : '';

  // 순위 변화
  const prevRank = S.rankHist.length >= 2 ? S.rankHist[S.rankHist.length - 2] : null;
  const d = prevRank != null && r.rank != null ? prevRank - r.rank : 0;

  // 배지: 정답이면 연속·순위 오름, 아니면 응원
  const badges = [];
  if (r.ok) {
    if (r.streak >= 2) badges.push(`<span class="bdg fire">${icon('flame')}${r.streak}연속 정답</span>`);
    if (d > 0) badges.push(`<span class="bdg up">${icon('arrow-up', '', 3)}${prevRank}위${icon('chevron-right', '', 3)}${r.rank}위</span>`);
  } else if (mine) badges.push(`<span class="bdg cheer2">${icon('heart')}다음엔 맞힐 수 있어!</span>`);
  else badges.push(`<span class="bdg zzz">${icon('alarm')}다음엔 꼭 눌러 보자!</span>`);
  $('resBadges').innerHTML = badges.join('');

  // 연속 정답 안내 (다음 보너스·충전까지)
  const st = $('resStreak');
  if (r.ok && r.streak >= 2) {
    const nextRecharge = r.streak % P.RECHARGE_STREAK === P.RECHARGE_STREAK - 1;
    const sub = nextRecharge ? '하나 더 맞히면 아이템 하나 충전!' : r.streak >= P.SCORE.streakFrom ? `연속 보너스 +${P.SCORE.streakBonus} 받는 중` : `하나 더 맞히면 +${P.SCORE.streakBonus} 보너스`;
    const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < Math.min(5, r.streak) ? 'on' : ''}" style="--i:${i}"></i>`).join('');
    st.style.setProperty('--fs', (1 + Math.min(r.streak, 6) * .06).toFixed(2));   // 연속이 길수록 불꽃이 커진다
    st.innerHTML = `<span class="fl">${icon('flame')}</span><div><b>${esc(sub)}</b><small>${r.streak}문제 연속으로 맞혔어요</small></div><span class="dots">${dots}</span>`;
    st.hidden = false;
  } else st.hidden = true;

  $('resRank').innerHTML = rankBlock(r.rank, r.of ?? S.count, r.score, r.ok ? 0 : d);
  setTeamLine($('resTeam'), r.team);
  const bx = b ? paintBellResult(r, b, mine) : clearBellResult();
  const rx = rr ? paintRaceResult(r, rr, mine, dbl) : clearRaceResult();
  const bo = bb ? paintBossResult(r, bb, mine, dbl, hpBefore) : clearBossResult();
  const tx = tl ? TL.result(r) : TL.clear();
  show('s-result');
  if (bo) startHp($('rBossHp'), reduced ? 0 : 650);
  $('s-result').scrollTop = 0;
  if (!reduced && r.score > prevScore) countUp(document.querySelector('#resRank .sc .scn'), r.score, '', prevScore);   // 점수가 이전 값에서 새 값까지 올라간다
  sc.classList.remove('hit');
  void sc.offsetWidth;
  sc.classList.add('hit');
  if (bx && bx.kind !== 'ok') bellFeedback(bx);
  else if (rx && rx.kind !== 'ok') raceFeedback(rx);
  else if (bo) bossFeedback(bo, r);
  else if (tx) TL.feedback(tx, r);
  else if (r.ok) {
    if (rx && rx.boost) { hap('boost'); snd('boost'); }
    else if (r.streak >= 2) { hap('streak', r.streak); snd('correct2', { streak: r.streak }); }
    else { hap('correct'); snd('correct'); }
    if (d > 0) setTimeout(() => { if (S.screen === 's-result') { snd('rankup'); hap('rankup'); } }, 650);
    confetti(r.streak >= 3 || dbl ? 60 : 36);
    if (r.gain > 0 && !reduced) countUp($('gainN'), r.gain, '+');
  } else { hap('wrong'); snd('wrong', mine ? undefined : { vol: .7 }); } // 오답: 부드럽게 한 번
  if (r.recharged) {
    const it = ITEM_LOOK[r.recharged];
    setTimeout(() => { toast(`3연속 정답! ${it ? it.name + ' ' : ''}아이템 충전`, 'gift', 2800, 'gift'); snd('item'); }, 700);
  }
  SS.set('wr.hint.' + S.code, null);
}

// 지금 내 순위 한 줄 (정답이면 오른 순위는 배지로 이미 보여 줌)
function rankBlock(rank, of, score, d) {
  const mv = d > 0 ? `<span class="move up">${icon('arrow-up', '', 2.5)}${d}계단</span>`
    : d < 0 ? `<span class="move down">${icon('arrow-down', '', 2.5)}${-d}계단</span>` : '';
  return `<div class="rk"><span class="big display num">${rank ?? '-'}<small>등</small></span><span class="of">${of}명 중</span>${mv || `<span class="sc num"><span class="scn">${num(score)}</span><small>점</small></span>`}</div>`;
}

// from → to 로 숫자가 올라간다 (짧은 rAF, 최대 700ms). 새 숫자가 오면 이전 것은 멈춘다.
function countUp(el, to, prefix = '', from = 0) {
  if (!el) return;
  const id = el._cu = (el._cu || 0) + 1;
  const t0 = performance.now(), dur = Math.min(700, 380 + Math.abs(to - from) * 2);
  el.textContent = prefix + num(from);
  const step = (t) => {
    if (el._cu !== id) return;
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = prefix + num(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
    else { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  };
  requestAnimationFrame(step);
}

// ------------------------------------------------------------------ 순위 / 최종
function showBoard(b) {
  if (S.style !== 'hexrun') HX.boardRestore();   // 땅 없애기 문구를 다른 방식에 남기지 않는다
  const prev = S.lastBoardRank ?? S.rankHist[0] ?? null;
  $('boardRank').textContent = b.rank ?? '-';
  $('boardOf').textContent = `${b.of ?? S.count}명`;
  $('boardScore').textContent = `${num(b.score)}점`;
  const mv = $('rankMove');
  mv.className = 'rank-move';
  if (prev != null && b.rank != null && prev !== b.rank) {
    const d = prev - b.rank;
    mv.classList.add(d > 0 ? 'up' : 'down');
    mv.innerHTML = `${icon(d > 0 ? 'arrow-up' : 'arrow-down', '', 2.5)}${Math.abs(d)}계단`;
  } else if (prev != null) { mv.classList.add('same'); mv.textContent = '그대로'; }
  else mv.textContent = '';
  const up = prev != null && b.rank != null && b.rank < prev;
  S.lastBoardRank = b.rank;
  if (S.you) { S.you.rank = b.rank; S.you.score = b.score; }
  setTeamLine($('boardTeam'), b.team);
  show('s-board');
  paintMe();
  snd('whoosh', { vol: .8 }); hap('tap');
  if (up) setTimeout(() => { if (S.screen === 's-board') { snd('rankup'); hap('rankup'); } }, 420);
}

let finalTimer = 0;
function showFinal(f) {
  const w = document.querySelector('.final-wrap');
  w.classList.remove('show', 'top');
  const rank = f.rank;
  const fo = f.boss && typeof f.boss === 'object' ? f.boss : null;
  const medal = !fo && rank >= 1 && rank <= 3; // 보스전은 협동이라 메달 없음
  $('finalMedal').hidden = !medal;
  $('finalMedal').className = 'medal m' + rank;
  $('finalRank').textContent = rank ?? '-';
  $('finalOf').textContent = `${f.of ?? S.count}명 중`;
  $('finalScore').textContent = num(f.score);
  const t = tally();
  const nq = Object.keys(t.qis).length;
  $('finalOk').textContent = nq ? String(Object.values(t.qis).filter(Boolean).length) : '-';
  $('finalBest').textContent = nq ? String(t.best || 0) : '-';
  setTeamLine($('finalTeam'), f.team);
  const fb = f.bell && typeof f.bell === 'object' ? f.bell : null;
  const win = !!(fb && fb.win);
  paintBellFinal(f, fb);
  paintRaceFinal(f);
  paintBossFinal(f, fo);
  const ft = f.tile && typeof f.tile === 'object' ? f.tile : null;
  const tileWin = TL.final(f, ft);   // 사라지는 땅: 우승 / 버틴 라운드
  const fh = f.hex && typeof f.hex === 'object' ? f.hex : null;
  const hexWin = HX.final(f, fh);   // 땅 없애기: 우승 / 버틴 시간
  const party = win || !!(fo && fo.win) || tileWin || hexWin; // 골든벨 · 보스 퇴치 · 끝까지 살아남음
  $('finalPoints').hidden = true;
  if (f.early) {
    // 교사가 절반 미만에서 끝냄: 포인트 없음
    S.points = null;
    const el = $('finalPoints');
    el.classList.remove('all');
    el.innerHTML = `<span class="coin">${icon('point', '', 2.4)}</span><div><span class="pl">중간에 끝나서</span><b class="display num">포인트는 없어요</b><span class="ps">${f.early.unit === 'sec' ? `${num(f.early.solved)}/${num(f.early.total)}초만 하고 끝났어요` : `${num(f.early.solved)}/${num(f.early.total)}문제만 풀고 끝났어요`}</span></div>`;
    el.hidden = false;
  } else {
    if (f.points) S.points = f.points;
    if (S.points) setTimeout(() => showPoints(S.points), reduced ? 0 : 1900);
  }
  show('s-final');
  paintMe();
  const fav = $('finalAv');
  if (S.avatar) fillAvatar(fav, S.avatar, 256, { mood: medal || party ? 'happy' : '', render: true });
  clearTimeout(finalTimer);
  if (!reduced) { snd('drum', { vol: .8 }); hap('tick'); }   // 두구두구…
  S.finalAt = Date.now() + (reduced ? 0 : 1700);
  finalTimer = setTimeout(() => {
    w.classList.add('show');
    if (medal || win) w.classList.add('top');
    if (win) $('s-final').classList.add('bw');
    if (fo) startHp($('finalBoss'), 300);
    const teamWin = S.mode === 'team' && f.team && f.team.rank === 1;
    const lost = !!(fo && !fo.win) || !!(fb && !win && fb.lasted != null) || !!(ft && !ft.win) || !!(fh && !fh.win);
    if (win) { snd('bell'); setTimeout(() => snd('fanfare'), 700); hap('bell'); }
    else if (party || medal || teamWin) { snd('fanfare'); hap('win'); }
    else if (lost) { snd('lose'); hap('lose'); }
    else { snd('reveal'); hap('correct'); }
    if (medal || teamWin || party) { partyLite(); setTimeout(() => confetti(36), 900); }
  }, reduced ? 0 : 1700);
  // 다시 접속한 폰: final 안에 unlock 이 들어 있다
  const lu = f.unlock && (Array.isArray(f.unlock) ? f.unlock : f.unlock.items);
  if (Array.isArray(lu) && lu.length && !S.unlockSeen) H.unlock({ items: lu });
  if (S.newItems && S.newItems.length) queueUnlock();
}
$('finalEdit').addEventListener('click', () => openAfterEditor());

// 썸어스 포인트 받은 카드 (최종 화면)
function showPoints(p) {
  const el = $('finalPoints');
  if (!el || p == null) return;
  const parts = [];
  const bw = !!(S.bossEnd && S.bossEnd.win); // 보스 퇴치: 참가한 친구 모두 같은 포인트
  if (p.rankPts) parts.push(`${bw ? '보스 퇴치' : '등수'} ${p.rankPts}`);
  if (p.joinPts) parts.push(`참가 ${p.joinPts}`);
  el.classList.toggle('all', bw);
  el.innerHTML = `<span class="coin">${icon('point', '', 2.4)}</span>` + (p.gained
    ? `<div><span class="pl">${bw ? '우리 반 모두 받아요!' : '썸어스 포인트'}</span><b class="display num">+${num(p.gained)}<small>P</small></b><span class="ps">${parts.join(' + ')}${p.total != null ? ` · 내 포인트 ${num(p.total)}P` : ''}</span></div>`
    : `<div><span class="pl">썸어스 포인트</span><b class="display num">0<small>P</small></b><span class="ps">다음 판에 도전!</span></div>`);
  if (S.screen === 's-final') { el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; if (p.gained) { hap('rankup'); snd('item', { vol: .8 }); } }
}

// ------------------------------------------------------------------ 새 아이템 (게임 끝 unlock)
let unlockTimer = 0;
function queueUnlock() {
  clearTimeout(unlockTimer);
  if (!S.newItems || !S.newItems.length) return;
  if (S.screen === 's-q' || S.screen === 's-count') return;
  const wait = S.screen === 's-final' ? Math.max(0, (S.finalAt || 0) + 2600 - Date.now()) : 300;
  unlockTimer = setTimeout(showUnlock, wait);
}
function showUnlock() {
  const items = S.newItems || [];
  if (!items.length || S.screen === 's-q') return;
  const rules = (S.avState && S.avState.rules) || DEFAULT_RULES;
  $('ulItems').className = 'ul-items n' + Math.min(items.length, 3);
  $('ulItems').innerHTML = items.slice(0, 6).map((k) => {
    const [slot, id] = k.split(':');
    const r = rules.find((x) => x.item === k);
    const flat = flatPreview(slot, id, { name: S.name, size: 'md', iconFn: (n) => icon(n) });
    const th = flat ? null : cachedThumb(slot, id, 128);
    return `<div class="ul-it${flat ? ' flat' : ''}" data-k="${esc(k)}"><span class="th">${flat || (th ? `<img alt="" src="${th}">` : `<span class="ph">${icon(SLOT_IC[slot] || 'gift')}</span>`)}</span>
      <b>${esc(slot === 'title' ? '새 칭호' : itemName(k))}</b><small>${r ? esc(r.label || ruleLabel(r)) + ' 달성!' : esc(SLOT_NAMES[slot] || '')}</small></div>`;
  }).join('');
  $('ulText').textContent = items.length > 1 ? `아이템 ${items.length}개가 새로 열렸어요!` : '기록을 세워서 새 아이템이 열렸어요!';
  $('ovUnlock').classList.add('on');
  confetti(70);
  hap('win'); snd('rankup');
  for (const k of items) {
    const [slot, id] = k.split(':');
    if (flatPreview(slot, id, { iconFn: icon }) || cachedThumb(slot, id, 128)) continue;
    itemThumb(slot, id, 128).then((u) => {
      const el = document.querySelector(`#ulItems [data-k="${k}"] .th`);
      if (u && el) el.innerHTML = `<img alt="" src="${u}">`;
    });
  }
}
$('ulWear').addEventListener('click', () => {
  const first = (S.newItems || [])[0];
  S.extraUnlocked = [...new Set([...(S.extraUnlocked || []), ...(S.newItems || [])])];
  S.newItems = [];
  S.unlockSeen = true;
  $('ovUnlock').classList.remove('on');
  openAfterEditor(first);
});
$('ulLater').addEventListener('click', () => {
  S.extraUnlocked = [...new Set([...(S.extraUnlocked || []), ...(S.newItems || [])])];
  S.newItems = [];
  S.unlockSeen = true;
  $('ovUnlock').classList.remove('on');
});

// ------------------------------------------------------------------ 안내
function showMsg(ic, title, text, btn, fn) {
  $('msgIcon').innerHTML = icon(ic);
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
