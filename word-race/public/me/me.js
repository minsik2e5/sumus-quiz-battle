// 말랑 워드 레이스 — 학생 "내 기록" (/me) · 스티커북 디자인 (시안 6)
// 로그인 정보는 localStorage['wr.stu'] = {token, classId} (폰 게임 화면 /play 와 같은 열쇠)
import { icon, hydrateIcons } from '/shared/icons.js';
import { ITEM_SLOTS, SLOTS, SLOT_NAMES, FREE_ITEMS, DEFAULT_RULES, STATS, itemName, ruleLabel, normAvatar } from '/shared/catalog.js';
import { fillAvatar, blobHtml, cachedThumb, itemThumb, flatPreview, cachedAvatar, renderAvatar, colorHex, SLOT_IC } from '/play/avatar.js';
import { plateHtml } from '/shared/plate.js';
import { renderCard, drawCardPng } from '/me/card.js';
hydrateIcons();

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
  } catch { throw new ApiError('인터넷 연결을 확인해 주세요', 0); }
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

const TEAM = [{ n: '빨강팀', c: '#ff5c6c' }, { n: '파랑팀', c: '#3d8bff' }, { n: '초록팀', c: '#2fbf71' }, { n: '노랑팀', c: '#ffb800' }];
// 캐릭터 그림 (캐시 있으면 바로, 없으면 이 화면에서 그린다 — 게임 화면이 아니라 three.js 를 불러도 된다)
function paintAvatar(el, avatar, size = 256) {
  if (!el) return;
  if (!avatar || !avatar.animal) { el.innerHTML = blobHtml({ color: 0 }); return; }
  fillAvatar(el, normAvatar(avatar), size, { render: true });
}

/* ================= 로그인 ================= */
const L = { classes: [], classId: '', className: '', num: '', name: '', hasPin: true, pin: '', pin1: '', busy: false, step: 'class' };
const CLS_TONES = ['t-pink', 't-word', 't-quiz', 't-pass', 't-gram', 't-point'];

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
    $('#classes').innerHTML = `<div class="none"><b>반 목록을 못 불러왔어요</b>${esc(e.message)}<br><br><button class="btn soft" id="retry">${icon('refresh')}다시 해 보기</button></div>`;
    $('#retry').onclick = () => showLogin(prefClassId);
    return;
  }
  if (!L.classes.length) {
    $('#classes').innerHTML = '<div class="none"><b>아직 반이 없어요</b>선생님께 반을 만들어 달라고 해 주세요</div>';
    return;
  }
  $('#classes').innerHTML = L.classes.map((c, i) => `<button class="cls ${CLS_TONES[i % CLS_TONES.length]}" data-id="${esc(c.id)}"><span class="cls-ic">${icon('school')}</span><span class="cls-n">${esc(c.name)}</span><span class="cls-go">${icon('chevron-right')}</span></button>`).join('');
  const pref = L.classes.find((c) => c.id === prefClassId);
  if (pref) pickClass(pref);
}

function pickClass(c) {
  L.classId = c.id; L.className = c.name; L.num = '';
  $('#numErr').textContent = '';
  $('#numClass').innerHTML = icon('school') + esc(c.name);
  renderNum();
  showStep('num');
}

function padHtml(last) {
  const k = (v, cls = '', label = v) => `<button class="key ${cls}" data-k="${v}">${label}</button>`;
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => k(n)).join('') + last;
}
$('#numPad').innerHTML = padHtml(`<button class="key fn" data-k="del" aria-label="지우기">${icon('backspace')}</button><button class="key" data-k="0">0</button><button class="key go" data-k="ok" id="numOk">다음</button>`);
$('#pinPad').innerHTML = padHtml(`<button class="key small" data-k="who">다른 사람</button><button class="key" data-k="0">0</button><button class="key fn" data-k="del" aria-label="지우기">${icon('backspace')}</button>`);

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
      $('#numErr').textContent = `${L.num}번이 없어요. 번호를 확인해 주세요`;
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
  $('#pinWho').innerHTML = `${icon('user')}${esc(L.num)}번 ${esc(L.name)}`;
  const lead = $('#pinLead');
  $('#pinErr').textContent = '';
  if (L.hasPin) {
    $('#pinTitle').textContent = `${L.name} 맞죠?`;
    lead.textContent = '비밀번호 4자리를 눌러 주세요';
    lead.classList.remove('first');
  } else if (!L.pin1) {
    $('#pinTitle').textContent = '처음이에요!';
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
    toast(r.first ? '비밀번호를 정했어요! 꼭 기억해요' : `반가워요, ${r.student?.name || L.name}!`, 'ok');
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
      toast('다시 로그인해 주세요', 'err');
      return;
    }
    hideBoot();
    if (!$('#me').hidden || quiet) { if (!quiet) toast(e.message, 'err'); return; }
    // 처음 열 때 실패: 로그인은 그대로 두고 다시 해 보기
    $('#me').hidden = true; $('#login').hidden = false;
    showStep('class');
    $('#home').hidden = false;
    $('#classes').innerHTML = `<div class="none"><b>내 기록을 못 불러왔어요</b>${esc(e.message)}<br><br><button class="btn soft" id="retry">${icon('refresh')}다시 해 보기</button></div>`;
    $('#retry').onclick = () => { $('#classes').innerHTML = '<div class="none">불러오는 중…</div>'; loadMe(); };
    return;
  }
  renderMe(r);
  loadRewards();
  loadChar();
}

const MEDAL_TONE = ['', 'm1', 'm2', 'm3'];
function renderMe(r) {
  const s = r.student, games = r.games || [], log = r.log || [];
  ME.student = s;
  ME.games = games;
  $('#login').hidden = true;
  $('#me').hidden = false;
  hideBoot();
  paintAvatar($('#ava'), s.avatar, 128);
  paintName(s.avatar);
  $('#myClass').textContent = `${s.className || ''} · ${s.num}번`;
  countUp($('#myPts'), shownPts, s.points);
  shownPts = s.points;
  const rk = s.points > 0 && s.pointRank;
  $('#myRank').hidden = !rk;
  $('#myRank').innerHTML = rk ? `${icon(s.pointRank === 1 ? 'crown' : 'medal')}반에서 ${s.pointRank}등` : '';
  // 이번 주에 받은 포인트
  const weekAgo = Date.now() - 7 * 864e5;
  const week = log.filter((l) => l.at >= weekAgo && l.delta > 0).reduce((a, l) => a + l.delta, 0);
  $('#myWeek').hidden = !week;
  $('#myWeek').textContent = week ? `이번 주 +${fmt(week)}P` : '';

  const wins = games.filter((g) => g.rank === 1).length;
  const cor = games.reduce((a, g) => a + (g.correct || 0), 0), tot = games.reduce((a, g) => a + (g.total || 0), 0);
  $('#stats').innerHTML = `
    <div class="st"><span class="si t-word">${icon('player-play')}</span><b class="num">${games.length}</b><span>참가한 게임</span></div>
    <div class="st"><span class="si t-quiz">${icon('trophy')}</span><b class="num">${wins}</b><span>1등</span></div>
    <div class="st"><span class="si t-pass">${icon('circle-check')}</span><b class="num">${tot ? Math.round((cor / tot) * 100) + '<small>%</small>' : '—'}</b><span>정답률</span></div>`;
  paintStreak();

  const SHOW = 10;
  const gameRow = (g) => {
    const medal = g.rank <= 3;
    const team = g.mode === 'team' && g.team != null && TEAM[g.team];
    return `<div class="gm">
      <div class="rank ${medal ? 'medal ' + MEDAL_TONE[g.rank] : ''}">${medal ? `${icon('medal')}<small>${g.rank}등</small>` : `<b class="num">${g.rank}<small>등</small></b>`}</div>
      <div class="gm-mid">
        <div class="gm-t">${esc(g.title || '워드 레이스')}</div>
        <div class="gm-s"><span>${fmtDay(g.at)}</span><span>${g.of}명 중</span><span>정답 ${g.correct}/${g.total}</span>${team ? `<span class="team"><i style="background:${team.c}"></i>${team.n}${g.team_rank ? ' ' + g.team_rank + '등' : ''}</span>` : ''}</div>
      </div>
      <div class="gm-p${g.points ? '' : ' zero'} num">${g.points ? '+' + fmt(g.points) : '0'}<small>P</small></div>
    </div>`;
  };
  $('#games').innerHTML = games.length
    ? games.slice(0, SHOW).map(gameRow).join('') + (games.length > SHOW ? `<button class="more-row" id="moreGames">더 보기 (${games.length - SHOW}개)${icon('chevron-down')}</button>` : '')
    : '<div class="empty"><b>아직 게임 기록이 없어요</b>수업 시간에 워드 레이스를 하면 여기에 쌓여요</div>';
  const more = $('#moreGames');
  if (more) more.onclick = () => { more.remove(); $('#games').insertAdjacentHTML('beforeend', games.slice(SHOW).map(gameRow).join('')); };

  $('#log').innerHTML = log.length
    ? log.slice(0, 30).map((l) => `<div class="lg"><div class="lg-t"><b>${esc(l.reason || (l.delta > 0 ? '선생님 지급' : '선생님 차감'))}</b><small>${fmtDay(l.at)} ${fmtTime(l.at)}</small></div><div class="lg-d num${l.delta < 0 ? ' neg' : ''}">${l.delta > 0 ? '+' : '−'}${fmt(Math.abs(l.delta))}</div></div>`).join('')
    : '<div class="empty">아직 포인트 내역이 없어요</div>';
  paintCard();
}

// 최고 연속 정답 (avatar-state 의 stats.streak 이 있을 때만 네 번째 칸으로)
function paintStreak() {
  const box = $('#stats');
  const n = Number(ME.avState?.stats?.streak);
  let el = box.querySelector('.st.streak');
  if (!(n > 0) || !box.children.length) { if (el) el.remove(); box.classList.remove('n4'); return; }
  if (!el) { el = document.createElement('div'); el.className = 'st streak'; box.appendChild(el); }
  el.innerHTML = `<span class="si t-pink">${icon('flame')}</span><b class="num">${fmt(n)}</b><span>최고 연속</span>`;
  box.classList.add('n4');
}

/* ================= 내 캐릭터 (잠금 해제 진행) ================= */
const ME = { student: null, avState: null, avTried: false, games: [], showAll: false };
const UNIT = (stat) => (stat === 'days' ? '일' : stat === 'correct' ? '개' : '번');
async function loadChar() {
  const stu = readStu();
  if (!stu?.token) return;
  let st = null;
  try { st = await api('/api/student/avatar-state', null, stu.token); } catch { st = null; }
  ME.avState = st && Array.isArray(st.unlocked) ? st : null;
  ME.avTried = true;
  renderChar();
}
function renderChar() {
  const st = ME.avState;
  const sec = $('#char');
  sec.hidden = false;
  const avatar = (st && st.avatar) || ME.student?.avatar;
  paintAvatar($('#charAv'), avatar, 256);
  if (avatar && avatar.animal) { paintAvatar($('#ava'), avatar, 128); paintName(avatar); }
  paintCard();
  const all = SLOTS.flatMap((k) => ITEM_SLOTS[k].filter((i) => i.id !== 'none').map((i) => `${k}:${i.id}`));
  const unlocked = new Set(st ? st.unlocked : FREE_ITEMS);
  const have = all.filter((k) => unlocked.has(k)).length;
  $('#charCount').innerHTML = `<b class="num">${have}</b> / ${all.length}개 가짐`;
  const rules = (st && st.rules) || DEFAULT_RULES;
  const stats = (st && st.stats) || null;
  paintStreak();
  // 새로 열린 것
  const newly = (st && Array.isArray(st.newly) ? st.newly : []).filter((k) => all.includes(k));
  $('#charNew').hidden = !newly.length;
  $('#charNew').innerHTML = newly.length ? `${icon('sparkles')}<span>새 아이템: <b>${newly.map((k) => esc(itemName(k))).join(', ')}</b></span>` : '';
  if (!stats) {
    $('#charSub').textContent = '게임 기록으로 새 아이템이 열려요';
    $('#charProg').innerHTML = '';
    $('#charMore').hidden = true;
    return;
  }
  const locked = rules.filter((r) => !unlocked.has(r.item)).map((r) => {
    const now = Math.min(r.n, Number(stats[r.stat]) || 0);
    return { ...r, now, p: now / r.n };
  }).sort((a, b) => b.p - a.p || a.n - b.n);
  $('#charSub').textContent = locked.length ? `${locked.length}개 남았어요` : '모든 아이템을 모았어요!';
  const SHOW = 5;
  const list = ME.showAll ? locked : locked.slice(0, SHOW);
  $('#charProg').innerHTML = list.map((r) => {
    const [slot, id] = r.item.split(':');
    // 미리보기: 이름표·칭호·세리머니는 HTML, 3D 아이템은 꾸미기 화면에서 만든 썸네일(없으면 칸 아이콘 → 나중에 그림)
    const flat = flatPreview(slot, id, { name: ME.student?.name || '이름', size: 'sm', iconFn: (n) => icon(n) });
    const th = flat ? '' : cachedThumb(slot, id, 96);
    return `<div class="pg">
      <span class="pg-th${flat ? ' flat f-' + slot : ''}"${flat || th ? '' : ` data-th="${esc(r.item)}"`}>${flat || (th ? `<img alt="" src="${th}">` : icon(SLOT_IC[slot] || 'star'))}</span>
      <div class="pg-body"><div class="pg-t"><span class="pg-slot">${esc(SLOT_NAMES[slot] || '')}</span><b>${esc(itemName(r.item))}</b><span class="pg-n num">${esc(STATS[r.stat] || r.stat)} ${r.now}/${r.n}${UNIT(r.stat)}</span></div>
      <div class="bar"><i style="width:${Math.max(3, r.p * 100).toFixed(1)}%"></i></div>
    </div></div>`;
  }).join('');
  fillProgThumbs();
  $('#charMore').hidden = locked.length <= SHOW;
  $('#charMore').innerHTML = ME.showAll ? `접기${icon('chevron-down', 'flip')}` : `모두 보기 (${locked.length}개)${icon('chevron-down')}`;
}
// 진행 목록 썸네일 (3D 아이템만, 하나씩 천천히 — 화면이 버벅이지 않게)
async function fillProgThumbs() {
  for (const el of document.querySelectorAll('#charProg [data-th]')) {
    const [slot, id] = el.dataset.th.split(':');
    const u = await itemThumb(slot, id, 96);
    if (!el.isConnected) return;
    el.removeAttribute('data-th');
    if (u) el.innerHTML = `<img alt="" src="${u}">`;
  }
}
function paintName(avatar) {
  const s = ME.student;
  if (!s) return;
  $('#myName').innerHTML = plateHtml(s.name, avatar || s.avatar, { size: 'md' });
}
$('#charMore').addEventListener('click', () => { ME.showAll = !ME.showAll; renderChar(); });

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


/* ================= 내 카드 (프로필 · 칭호 · PNG 저장) ================= */
const PC = { last: null, file: null, sig: '', busy: false, prep: 0, url: '' };
function paintCard() {
  const s = ME.student;
  if (!s) return;
  const avatar = (ME.avState && ME.avState.avatar) || s.avatar;
  PC.last = renderCard($('#pcWrap'), { student: s, avatar, avState: ME.avState, games: ME.games, tried: ME.avTried });
  paintAvatar($('#pcAv'), avatar, 256);
  // 저장 버튼을 누르는 순간 바로 공유창을 열 수 있게 (iOS 는 누른 직후에만 허용) 미리 그려 둔다
  clearTimeout(PC.prep);
  if (!PC.last.loading) PC.prep = setTimeout(() => { cardFile().catch(() => {}); }, 700);
}
// 카드 PNG (같은 내용이면 한 번만 그린다)
async function cardFile() {
  const r = PC.last, s = ME.student;
  if (!r || r.loading || !s) return null;
  const avatar = normAvatar((ME.avState && ME.avState.avatar) || s.avatar || {});
  const has = !!(avatar && avatar.animal);
  let url = has ? cachedAvatar(avatar, 256) : null;
  if (has && !url) url = await renderAvatar(avatar, 256);
  const sig = JSON.stringify([s.id, s.name, s.className, r.ev.main?.id, r.ev.second?.id, r.stats.games, r.stats.wins, r.stats.streak, r.stats.correct, r.stats.days, !!url, has ? avatar.animal : '']);
  if (PC.file && PC.sig === sig) return PC.file;
  const blob = await drawCardPng({ name: s.name, className: s.className || '', avatarUrl: url, avatarColor: has ? colorHex(avatar.color) : '', ev: r.ev, stats: r.stats });
  if (!blob) return null;
  PC.file = new File([blob], '말랑카드.png', { type: 'image/png' });
  PC.sig = sig;
  return PC.file;
}
function openCardSheet(file) {
  if (PC.url) URL.revokeObjectURL(PC.url);
  PC.url = URL.createObjectURL(file);
  $('#cardImg').src = PC.url;
  $('#cardDl').href = PC.url;
  $('#cardSheet').hidden = false;
}
function closeCardSheet() { $('#cardSheet').hidden = true; }
async function saveCard() {
  if (PC.busy) return;
  PC.busy = true;
  try {
    const file = await cardFile();
    if (!file) { toast('카드를 아직 못 만들었어요. 잠깐 뒤에 다시 눌러 주세요', 'err'); return; }
    // 폰: 공유창(사진 앱·카톡 등) / 컴퓨터: 내려받기 창
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: '내 말랑 카드' }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; /* 그 밖의 오류는 아래 저장 창으로 */ }
    }
    openCardSheet(file);
  } catch (e) { console.warn('[me] 카드 저장 실패', e); toast('카드를 저장하지 못했어요', 'err'); }
  finally { PC.busy = false; }
}
$('#pcSave').addEventListener('click', saveCard);
$('#pcAll').addEventListener('click', () => {
  const box = $('#pcAllList'), open = box.hidden;
  box.hidden = !open;
  $('#pcAll').setAttribute('aria-expanded', String(open));
  if (open) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$('#cardNo').addEventListener('click', closeCardSheet);
$('#cardSheet').addEventListener('click', (e) => { if (e.target.id === 'cardSheet') closeCardSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#cardSheet').hidden) closeCardSheet(); });

/* ================= 썸어스 포인트 보상 ================= */
const RW = { data: null, tier: null, busy: false, timer: 0, cancelArm: 0 };
const won = (n) => fmt(n) + '원';

function resetRewards() {
  RW.data = null; RW.tier = null;
  clearTimeout(RW.timer);
  $('#rw').hidden = true;
  $('#rwSheet').hidden = true;
}

async function loadRewards({ quiet = true } = {}) {
  const stu = readStu();
  if (!stu?.token) return;
  let r;
  try { r = await api('/api/student/rewards', null, stu.token); }
  catch (e) { if (!quiet && e.status !== 401) toast(e.message, 'err'); return; }
  const before = RW.data;
  RW.data = r;
  renderRewards();
  // 기다리던 신청이 처리됐으면 알려 주고 포인트를 새로 받아 온다
  const was = before?.requests?.find((x) => x.status === 'pending');
  if (was) {
    const now = r.requests.find((x) => x.id === was.id);
    if (now && now.status === 'approved') { toast(`보상이 승인됐어요! −${fmt(now.deducted)}P`, 'ok'); buzz(40); loadMeQuiet(); }
    else if (now && now.status === 'rejected') toast('선생님이 이번 신청은 반려했어요', 'err');
  }
  schedulePoll();
}
async function loadMeQuiet() {
  const stu = readStu();
  if (!stu?.token) return;
  try { renderMe(await api('/api/student/me', null, stu.token)); } catch { /* 다음에 다시 */ }
}
// 확인을 기다리는 동안에만 20초마다 살펴본다 (화면이 보일 때만)
function schedulePoll() {
  clearTimeout(RW.timer);
  if (!RW.data?.requests?.some((x) => x.status === 'pending')) return;
  RW.timer = setTimeout(() => { if (!document.hidden && !$('#me').hidden) loadRewards(); else schedulePoll(); }, 20000);
}

const TIER_IC = ['key', 'tools-kitchen-2', 'bowl-chopsticks', 'shopping-bag', 'gift', 'star'];
function renderRewards() {
  const d = RW.data;
  if (!d) return;
  $('#rw').hidden = false;
  const tiers = d.tiers || [], reqs = d.requests || [];
  const avail = Math.max(0, d.available);
  const pending = reqs.find((x) => x.status === 'pending');
  $('#rwAvail').textContent = fmt(avail);
  $('#rwRes').hidden = !d.reserved;
  $('#rwRes').innerHTML = d.reserved ? `전체 ${fmt(d.points)}P 중 <b>사용 예정 ${fmt(d.reserved)}P</b>` : '';

  // 기다리는 신청
  $('#rwStatus').innerHTML = pending ? `
    <section class="card req">
      <span class="hg">${icon('hourglass')}</span>
      <div class="req-t"><span class="st">신청 중</span><b>${esc(pending.text)} · ${fmt(pending.tierPoints)}P</b><small>선생님 확인 대기${pending.won ? ` · ${won(pending.won)}` : ''}</small></div>
      <button class="btn x rw-cancel" id="rwCancel" data-id="${esc(pending.id)}" type="button">취소</button>
    </section>` : '';

  // 다음 보상까지 (포인트 카드 안)
  const next = tiers.find((t) => t.points > avail);
  const prev = [...tiers].reverse().find((t) => t.points <= avail);
  if (!tiers.length) $('#rwNext').innerHTML = '';
  else if (!next) $('#rwNext').innerHTML = `<div class="prog"><i style="width:100%"></i></div><div class="pl"><span></span><span><b>모든 보상을 고를 수 있어요!</b></span><span></span></div>`;
  else {
    const lo = prev ? prev.points : 0;
    const pct = Math.max(3, Math.min(100, ((avail - lo) / (next.points - lo)) * 100));
    $('#rwNext').innerHTML = `<div class="prog"><i style="width:${pct.toFixed(1)}%"></i></div>
      <div class="pl"><span class="num">${fmt(lo)}P</span><span>다음 보상까지 <b class="num">${fmt(next.points - avail)}P</b></span><span class="num">${fmt(next.points)}P</span></div>`;
  }

  // 보상표
  $('#rwTiers').innerHTML = tiers.length ? tiers.map((t, i) => {
    const lack = t.points - avail;
    const ok = lack <= 0;
    const mine = pending && pending.tierId === t.id;
    const meta = [t.maxWon > 0 ? `${won(t.maxWon)}까지` : '', t.note || ''].filter(Boolean).map(esc).join(' · ');
    const act = mine ? '<span class="chip on">신청 중</span>'
      : ok ? `<span class="btn go">신청</span>`
      : `<span class="lk">${icon('lock')}${fmt(lack)}P 더</span>`;
    return `<button class="tier${ok ? '' : ' off'}${pending ? ' wait' : ''}" data-tier="${esc(t.id)}" type="button" ${ok ? '' : 'aria-disabled="true"'}>
      <span class="ti">${icon(TIER_IC[Math.min(i, TIER_IC.length - 1)])}</span>
      <span class="tx"><span class="pp display num">${fmt(t.points)}P</span><span class="nm">${esc(t.name)}${meta ? `<small>${meta}</small>` : ''}</span></span>
      <span class="act">${act}</span>
    </button>`;
  }).join('') : '<div class="card empty"><b>아직 보상표가 없어요</b>선생님이 곧 만들어 주실 거예요</div>';

  // 기록
  const done = reqs.filter((x) => x.status !== 'pending');
  $('#rwHistWrap').hidden = !done.length;
  const ST = { approved: ['ok', '승인'], rejected: ['no', '반려'], cancelled: ['off', '취소'] };
  const histRow = (x) => {
    const [cls, label] = ST[x.status] || ['off', x.status];
    const sub = x.status === 'rejected' && x.reason ? `사유: ${esc(x.reason)}` : `${esc(x.tierName)}${x.won ? ` · ${won(x.won)}` : ''}`;
    const right = x.status === 'approved' ? `<div class="lg-d neg num">−${fmt(x.deducted)}</div>` : '';
    return `<div class="lg rw-h-row">
      <span class="rw-st ${cls}">${label}</span>
      <div class="lg-t"><b>${esc(x.text)}${x.status === 'approved' ? (x.delivered ? ' <em class="rw-got">받음</em>' : ' <em class="rw-prep">준비 중</em>') : ''}</b><small>${sub} · ${fmtDay(x.decided || x.created)}</small></div>
      ${right}
    </div>`;
  };
  const HSHOW = 5;
  $('#rwHist').innerHTML = done.slice(0, HSHOW).map(histRow).join('')
    + (done.length > HSHOW ? `<button class="more-row" id="rwMore">더 보기 (${done.length - HSHOW}개)${icon('chevron-down')}</button>` : '');
  const more = $('#rwMore');
  if (more) more.onclick = () => { more.remove(); $('#rwHist').insertAdjacentHTML('beforeend', done.slice(HSHOW).map(histRow).join('')); };
}

function openRwSheet(t) {
  RW.tier = t;
  $('#rwShP').textContent = fmt(t.points) + 'P';
  $('#rwShName').textContent = t.name;
  $('#rwCap').textContent = t.maxWon > 0 ? `· ${won(t.maxWon)}까지` : '';
  $('#rwText').value = '';
  $('#rwWon').value = '';
  $('#rwErr').textContent = '';
  $('#rwSend').disabled = false;
  $('#rwSheet').hidden = false;
  setTimeout(() => $('#rwText').focus(), 280);
}
function closeRwSheet() { $('#rwSheet').hidden = true; RW.tier = null; }

$('#rwTiers').addEventListener('click', (e) => {
  const b = e.target.closest('.tier');
  if (!b || !RW.data) return;
  const t = RW.data.tiers.find((x) => x.id === b.dataset.tier);
  if (!t) return;
  buzz();
  if (RW.data.requests.some((x) => x.status === 'pending')) { toast('먼저 신청한 보상을 선생님이 확인하면 또 고를 수 있어요'); return; }
  const lack = t.points - Math.max(0, RW.data.available);
  if (lack > 0) { shake(b); toast(`${fmt(lack)}P 더 모으면 고를 수 있어요`); return; }
  openRwSheet(t);
});

$('#rwWon').addEventListener('input', (e) => {
  const digits = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 8);
  e.target.value = digits ? fmt(Number(digits)) : '';
  $('#rwErr').textContent = '';
});
$('#rwText').addEventListener('input', () => { $('#rwErr').textContent = ''; });
$('#rwText').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#rwWon').focus(); } });
$('#rwNo').addEventListener('click', closeRwSheet);
$('#rwSheet').addEventListener('click', (e) => { if (e.target.id === 'rwSheet') closeRwSheet(); });

$('#rwForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = RW.tier;
  if (!t || RW.busy) return;
  const text = $('#rwText').value.trim();
  const amount = Number($('#rwWon').value.replace(/\D/g, '')) || 0;
  const err = (m, el) => { $('#rwErr').textContent = m; shake(el); buzz(60); el.focus(); };
  if (!text) return err('원하는 것을 써 주세요', $('#rwText'));
  if (t.maxWon > 0 && amount > t.maxWon) return err(`이 보상은 ${won(t.maxWon)}까지예요`, $('#rwWon'));
  const stu = readStu();
  if (!stu?.token) { closeRwSheet(); loadMe(); return; }
  RW.busy = true; $('#rwSend').disabled = true;
  try {
    await api('/api/student/reward', { tierId: t.id, text, won: amount }, stu.token);
    closeRwSheet();
    toast('신청했어요! 선생님이 확인해 주실 거예요', 'ok');
    await loadRewards({ quiet: false });
    $('#rw').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (ex) {
    $('#rwSend').disabled = false;
    if (ex.status === 401) { closeRwSheet(); loadMe(); return; }
    toast(ex.message, 'err');
    if (ex.status === 404 || /이미|모자라/.test(ex.message)) { closeRwSheet(); loadRewards(); }
  } finally { RW.busy = false; }
});

// 취소는 한 번 더 눌러야 (실수 방지)
$('#rwStatus').addEventListener('click', async (e) => {
  const b = e.target.closest('#rwCancel');
  if (!b || RW.busy) return;
  if (!b.classList.contains('arm')) {
    b.classList.add('arm'); b.textContent = '정말 취소?'; buzz();
    clearTimeout(RW.cancelArm);
    RW.cancelArm = setTimeout(() => { b.classList.remove('arm'); b.textContent = '취소'; }, 3000);
    return;
  }
  const stu = readStu();
  if (!stu?.token) return;
  RW.busy = true; b.disabled = true;
  try {
    await api('/api/student/reward/cancel', { id: b.dataset.id }, stu.token);
    toast('신청을 취소했어요');
  } catch (ex) { toast(ex.message, 'err'); }
  finally { RW.busy = false; loadRewards(); }
});

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#rwSheet').hidden) closeRwSheet(); });

/* 로그아웃 */
$('#logout').addEventListener('click', () => { $('#sheet').hidden = false; });
$('#sheetNo').addEventListener('click', () => { $('#sheet').hidden = true; });
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });
$('#sheetYes').addEventListener('click', () => {
  clearStu();
  $('#sheet').hidden = true;
  shownPts = 0;
  ME.avState = null; ME.avTried = false; ME.games = [];
  PC.file = null; PC.sig = '';
  $('#pcWrap').hidden = true;
  resetRewards();
  showLogin().then(() => toast('로그아웃했어요'));
});

// 다시 이 화면으로 돌아오면 새로 고침 (게임 끝나고 포인트가 바뀌었을 수 있음)
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#me').hidden) loadMe({ quiet: true }); });
// 다른 탭(/play?edit)에서 캐릭터를 바꾸면 그림도 다시
window.addEventListener('pageshow', (e) => { if (e.persisted && !$('#me').hidden) loadMe({ quiet: true }); });
window.addEventListener('storage', (e) => { if (e.key === KEY) { const s = readStu(); if (s?.token) loadMe(); else showLogin(); } });

loadMe();
