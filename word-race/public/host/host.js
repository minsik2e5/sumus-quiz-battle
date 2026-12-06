// 말랑 워드 레이스 — 빔(호스트) 화면 메인
import { $, $$, esc, sleep, debounce, josa, ssGet, ssSet, avatarHtml } from './util.js';
import { createConfetti } from './fx.js';
import { toast, modal, closeModal, modalOpen, banner } from './ui.js';
import { createSetup } from './setup.js';
import { createLobby } from './lobby.js';
import { createGame } from './game.js';
import { createBoard } from './board.js';
import * as P from '/shared/protocol.js';
import { icon } from './ic.js';
import { itemName } from '/shared/catalog.js';

/* =========================================================
   1. 1920×1080 화면 맞추기
   ========================================================= */
const frame = $('#frame');
const stageLayer = $('#stageLayer');
function fit() {
  const W = window.innerWidth, H = window.innerHeight;
  const s = Math.min(W / 1920, H / 1080);
  window.__frameScale = s;
  document.documentElement.style.setProperty('--fscale', s);
  frame.style.transform = `translate(-50%,-50%) scale(${s})`;
  const w = 1920 * s, h = 1080 * s;
  Object.assign(stageLayer.style, { left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
}
fit();
window.addEventListener('resize', fit);

/* =========================================================
   2. 상태 + 모듈 (없으면 대체)
   ========================================================= */
const state = {
  code: '', hostKey: '', joinUrl: '', phase: 'lobby', screen: 'setup',
  config: null, players: [], ranking: [], teams: [], leader: null,
  status: 'connecting', offset: 0, paused: false,
};
let offset = 0;
const now = () => Date.now() + offset;

let sfx = { unlock() {}, play() {}, bgm() {}, setMuted() {}, muted: false };
let stage = null;
let unlocked = false;
let wantBgm = null, curBgm = undefined;
const playSfx = name => { try { if (unlocked) sfx.play(name); } catch {} };
function bgm(name) {
  wantBgm = name;
  if (!unlocked || curBgm === name) return;
  curBgm = name;
  try { sfx.bgm(name); } catch {}
}
function st(name, ...a) {
  if (!stage) return;
  try { stage[name]?.(...a); } catch (e) { console.warn('[stage]', name, e); }
}
const confettiFx = createConfetti($('#fxCanvas'));
function confetti() {
  if (stage && typeof stage.confetti === 'function') st('confetti');
  else confettiFx.burst(160);
}

const byPid = new Map();
const player = pid => byPid.get(pid) || state.ranking.find(p => p.pid === pid) || null;
const onlineCount = () => state.players.filter(p => p.online !== false).length;

/* =========================================================
   3. 연결
   ========================================================= */
let net = null;
// 임시 대체 WS 클라이언트 (shared/net.js 가 없을 때만)
function fallbackConnect({ url, onMessage, onStatus }) {
  let ws = null, closed = false, delay = 500, timer = 0;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const open = () => {
    onStatus?.('connecting');
    ws = new WebSocket(proto + '//' + location.host + url);
    ws.onopen = () => { delay = 500; onStatus?.('open'); };
    ws.onmessage = e => { try { onMessage(JSON.parse(e.data)); } catch (err) { console.warn(err); } };
    ws.onclose = e => {
      if (closed) return;
      if (e.code >= 4000) { onStatus?.(e.code === 4000 ? 'sleep' : 'closed', { code: e.code }); return; }
      onStatus?.('reconnecting');
      timer = setTimeout(open, delay); delay = Math.min(5000, delay * 2);
    };
  };
  open();
  return {
    send: m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    close: () => { closed = true; clearTimeout(timer); ws?.close(); },
    wake: () => { closed = false; open(); },
  };
}
let netConnect = fallbackConnect;
function send(m) { try { net?.send(m); } catch (e) { console.warn('send', e); } }

async function createRoom() {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch('/api/room', { method: 'POST' });
      if (r.ok) {
        const j = await r.json();
        if (j.code && j.hostKey) return j;
      }
    } catch {}
    await sleep(600 + i * 600);
  }
  throw new Error('방을 만들 수 없어요');
}

async function ensureRoom(forceNew = false) {
  let saved = forceNew ? null : ssGet('wr.host', null);
  if (!saved?.code || !saved?.hostKey) {
    saved = await createRoom();
    ssSet('wr.host', { code: saved.code, hostKey: saved.hostKey });
  }
  state.code = saved.code; state.hostKey = saved.hostKey;
  state.joinUrl = `${location.origin}/p/${saved.code}`;
}

function openNet() {
  try { net?.close?.(); } catch {}
  net = netConnect({
    url: `/ws/${state.code}?role=host&key=${encodeURIComponent(state.hostKey)}`,
    onMessage: onMsg,
    onStatus: onStatus,
  });
}

function onStatus(s, info) {
  state.status = s;
  const dot = $('#connDot');
  if (dot) { dot.className = 'dot ' + s; dot.title = { open: '연결됨', connecting: '연결 중…', reconnecting: '다시 연결 중…', closed: '연결 끊김', sleep: '잠자는 중' }[s] || s; }
  if (s === 'sleep') showSleep();
  if (s === 'closed' && info && (info.code === P.CLOSE.NO_ROOM || info.code === P.CLOSE.BAD_KEY)) {
    // 방이 사라졌으면 새 방
    toast(`${icon('refresh')}방이 정리되어 새 방을 만들어요`);
    ensureRoom(true).then(() => { refreshJoin(); openNet(); });
  }
  if (s === 'closed' && info?.code === P.CLOSE.REPLACED) {
    showSleep('다른 창에서 빔 화면이 열렸어요', '이 창을 쓰려면 클릭하세요', 'device-mobile');
  }
  renderCtrl();
}

function showSleep(title = '잠자는 중이에요', sub = '화면을 클릭하면 다시 깨어나요', ic = 'zzz') {
  const ov = $('#overlay');
  ov.hidden = false; ov.className = 'overlay sleep';
  ov.innerHTML = `<div class="sleep-box"><div class="zz">${icon(ic)}</div><h1>${title}</h1><p>${sub}</p></div>`;
  ov.onclick = () => {
    ov.onclick = null; ov.hidden = true; ov.innerHTML = ''; ov.className = 'overlay';
    if (typeof net?.wake === 'function') net.wake(); else openNet();
  };
}

/* =========================================================
   4. 화면 전환
   ========================================================= */
const screens = { setup: $('#scrSetup'), lobby: $('#scrLobby'), game: $('#scrGame'), board: $('#scrBoard'), final: $('#scrFinal') };
function show(name) {
  state.screen = name;
  if (name === 'setup' || name === 'lobby') ssSet('wr.host.screen', name);
  for (const [k, n] of Object.entries(screens)) {
    const on = k === name;
    if (n.hidden === !on) continue;
    n.hidden = !on;
    if (on) n.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
  }
  document.body.dataset.screen = name;
  if (name === 'setup' || name === 'lobby') { st('setMode', 'lobby'); bgm('lobby'); }
  if (name !== 'game') { $('#itemFeed').innerHTML = ''; }
  renderCtrl();
}

/* =========================================================
   5. 컨트롤 바
   ========================================================= */
const ctrl = $('#ctrl');
function renderCtrl() {
  const ph = state.phase, scr = state.screen;
  const inGame = ['countdown', 'question', 'reveal', 'board'].includes(ph) && (scr === 'game' || scr === 'board');
  const canNext = ph === 'reveal' || ph === 'board';
  const muted = !!sfx.muted;
  ctrl.innerHTML = `
    <span id="connDot" class="dot ${state.status}" title="연결 상태"></span>
    ${inGame ? `
      <button data-c="pause" ${ph !== 'question' ? 'disabled' : ''}>${icon(state.paused ? 'player-play' : 'player-pause')}<small>${state.paused ? '계속' : '일시정지'} <kbd>P</kbd></small></button>
      <button data-c="skip" ${ph !== 'question' ? 'disabled' : ''}>${icon('alarm')}<small>바로 마감 <kbd>S</kbd></small></button>
      <button data-c="next" class="hi" ${canNext ? '' : 'disabled'}>${icon('player-skip-forward')}<small>다음 <kbd>Space</kbd></small></button>` : ''}
    <button data-c="mute">${icon(muted ? 'volume-3' : 'volume')}<small>${muted ? '소리 켬' : '소리 끔'} <kbd>M</kbd></small></button>
    <button data-c="fs">${icon('maximize')}<small>전체화면 <kbd>F</kbd></small></button>
    ${inGame ? `<button data-c="end" class="warn">${icon('player-stop')}<small>끝내기</small></button>` : ''}`;
}
ctrl.addEventListener('click', e => {
  const b = e.target.closest('[data-c]');
  if (!b || b.disabled) return;
  command(b.dataset.c);
});
let ctrlTimer = 0;
function pokeCtrl() {
  ctrl.classList.add('show');
  clearTimeout(ctrlTimer);
  ctrlTimer = setTimeout(() => { if (!ctrl.matches(':hover')) ctrl.classList.remove('show'); }, 3000);
}
window.addEventListener('mousemove', pokeCtrl, { passive: true });
ctrl.addEventListener('mouseleave', pokeCtrl);

async function command(c) {
  if (c === 'next') next();
  else if (c === 'pause') { if (state.phase === 'question') send({ t: state.paused ? 'resume' : 'pause' }); }
  else if (c === 'skip') { if (state.phase === 'question') send({ t: 'skip' }); }
  else if (c === 'mute') { try { sfx.setMuted(!sfx.muted); } catch {} toast(sfx.muted ? `${icon('volume-3')}소리 꺼짐` : `${icon('volume')}소리 켜짐`, { ms: 1200 }); renderCtrl(); }
  else if (c === 'fs') toggleFs();
  else if (c === 'end') {
    const ok = await modal({ title: '게임을 끝낼까요?', body: '지금까지 점수로 바로 시상식을 해요.', buttons: [{ label: `${icon('trophy')}끝내기`, value: true, cls: 'danger' }, { label: '계속하기', value: false, cls: 'ghost' }] });
    if (ok) send({ t: 'end' });
  }
}
function toggleFs() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {}
}

let nextLock = 0;
function next() {
  if (state.phase !== 'reveal' && state.phase !== 'board') return;
  const t = performance.now();
  if (t - nextLock < 600) return;
  nextLock = t;
  send({ t: 'next' });
}

/* =========================================================
   6. 키보드 + 소리 잠금 해제
   ========================================================= */
window.addEventListener('keydown', e => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (modalOpen()) closeModal(null); else if (setup?.isModalOpen()) setup.closeModal(); return; }
  if (modalOpen()) return;
  const k = e.key.toLowerCase();
  if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
  else if (k === 'p' || k === 'ㅔ') command('pause');
  else if (k === 's' || k === 'ㄴ') command('skip');
  else if (k === 'm' || k === 'ㅡ') command('mute');
  else if (k === 'f' || k === 'ㄹ') toggleFs();
  else if (e.key === 'Enter' && state.screen === 'lobby' && state.phase === 'lobby') start();
});

function unlock() {
  if (unlocked) return;
  unlocked = true;
  try { sfx.unlock(); } catch {}
  const h = $('#soundHint');
  h.classList.add('out'); setTimeout(() => h.remove(), 500);
  const w = wantBgm; curBgm = undefined; bgm(w);
}
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

/* =========================================================
   7. 게임 흐름
   ========================================================= */
let setup = null, lobby = null, game = null, board = null;
const ctx = {
  state, send, now, st, sfx: playSfx, bgm, confetti, player, onlineCount,
  get stage() { return stage; }, hasStage: () => !!stage,
  teamColors: P.TEAM_COLORS, teamNames: P.TEAM_NAMES, shapes: P.CHOICE_SHAPES, items: P.ITEMS,
  next, start, goSetup: () => show('setup'), restart,
  roster: id => setup?.rosterOf(id) || [],
};

function start() {
  if (state.phase !== 'lobby') return;
  if (!onlineCount()) { toast(`${icon('users')}아직 입장한 친구가 없어요`); return; }
  const cfg = setup.buildConfig();
  const hasWords = cfg.words.length && cfg.count > 0, hasExtra = cfg.grammar && cfg.grammar.length && (cfg.grammarCount > 0 || cfg.passageCount > 0);
  if (!hasWords && !hasExtra) { toast(`${icon('alert-triangle')}단어·문법·지문 중 하나 이상 골라 주세요`); show('setup'); return; }
  send({ t: 'setup', config: cfg });
  send({ t: 'start' });
  board.resetTeams();
}

async function restart(toSetup) {
  send({ t: 'restart' });
  board.stop(); game.stop();
  state.leader = null;
  $('#scrFinal').innerHTML = '';
  show(toSetup ? 'setup' : 'lobby');
  const cfg = setup.buildConfig();
  if (cfg.words.length || (cfg.grammar && cfg.grammar.length)) send({ t: 'setup', config: cfg });
}

function setPlayers(list, ev) {
  state.players = list || [];
  byPid.clear();
  for (const p of state.players) byPid.set(p.pid, p);
  st('setPlayers', state.players);
  lobby.render(state.players, state.config);
  setup.setRoom({ count: onlineCount() });
  if (ev?.type === 'join' && state.phase === 'lobby') {
    const p = byPid.get(ev.pid);
    if (p) {
      const t = p.team != null && state.config?.mode === 'team' ? ` <i class="tdot" style="--tc:${P.TEAM_COLORS[p.team]}"></i>` : '';
      // 대기실에서는 출석판 카드가 반짝이니 토스트는 메뉴판에서만
      if (state.screen !== 'lobby') toast(`${avatarHtml(p, 48)}<b>${esc(p.name)}</b> 입장!${t}`, { cls: 'jt' });
      playSfx('join');
    }
  } else if (ev?.type === 'join' && state.phase !== 'lobby') {
    const p = byPid.get(ev.pid);
    if (p) { toast(`${avatarHtml(p, 44)}<b>${esc(p.name)}</b> 들어왔어요!`, { cls: 'join small', ms: 1800 }); playSfx('join'); }
  }
}

function setConfig(cfg) {
  if (!cfg) return;
  state.config = cfg;
  st('setTeams', cfg.mode === 'team' ? (cfg.teamCount || 2) : null);
  lobby?.render(state.players, cfg);
  updateLobbySummary();
}

function updateLobbySummary() {
  if (!setup || !lobby) return;
  const c = setup.info();
  const tag = (a, ic, t) => `<span class="tag t-${a}">${icon(ic)}${t}</span>`;
  const sep = '<span class="sep"></span>';
  const bits = [];
  if (c.w) bits.push(tag('word', 'abc', `단어 ${c.w}`));
  if (c.g) bits.push(tag('gram', 'text-grammar', `문법 ${c.g}`));
  if (c.p) bits.push(tag('pass', 'file-text', `지문 ${c.p}`));
  if (c.t) bits.push(tag('quiz', 'bulb', `상식 ${c.t}`));
  const words = [];
  if ((c.w ? 1 : 0) + (c.g ? 1 : 0) + (c.p ? 1 : 0) > 1) words.push(c.mix === 'block' ? '차례로' : '섞기');
  words.push(c.mode === 'team' ? `팀전 ${c.teamCount}팀` : '개인전');
  words.push(`약 ${c.mins}분`);
  lobby.setSummary(bits.join('') + words.map(w => sep + esc(w)).join(''));
}

function qrSvg(text) {
  try {
    const q = window.qrcode(0, 'M');
    q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  } catch (e) { console.warn('qr', e); return ''; }
}
function refreshJoin() {
  const svg = qrSvg(state.joinUrl);
  lobby.setRoom({ code: state.code, joinUrl: state.joinUrl, qrSvg: svg });
  setup.setRoom({ code: state.code, joinUrl: state.joinUrl, count: onlineCount() });
  setup.setQr(svg);
}

const sendSetup = debounce(cfg => { if (state.phase === 'lobby' && (cfg.words.length || (cfg.grammar && cfg.grammar.length))) send({ t: 'setup', config: cfg }); }, 200);

// 게임 끝: 썸어스 포인트 지급 결과 카드 (최종 화면 오른쪽 위)
function showPointsAwarded(m) {
  let card = document.getElementById('ptsCard');
  if (!card) { card = document.createElement('div'); card.id = 'ptsCard'; card.className = 'pts-card'; document.body.appendChild(card); }
  if (!m.ok) {
    card.innerHTML = `<b>${icon('alert-triangle')}썸어스 포인트를 못 줬어요</b><small>${esc(m.msg || '')}</small>`;
  } else {
    const list = (m.awards || []).filter(a => a.points > 0).sort((a, b) => b.points - a.points);
    const total = list.reduce((n, a) => n + a.points, 0);
    const items = (m.awards || []).filter(a => Array.isArray(a.items) && a.items.length);
    card.innerHTML = `<b>${icon('coins')}썸어스 포인트 지급 완료${m.duplicate ? ' (이미 지급됨)' : ''}</b>
      <small>${list.length}명 · 모두 ${total.toLocaleString('ko-KR')}P</small>
      <div class="pts-list">${list.slice(0, 12).map(a => `<span>${esc(a.name || '')} <em>+${a.points}</em></span>`).join('')}${list.length > 12 ? `<span>외 ${list.length - 12}명</span>` : ''}</div>
      ${items.length ? `<b class="pts-new">${icon('gift')}새 아이템</b><div class="pts-list">${items.slice(0, 10).map(a => `<span>${esc(a.name || '')} <em>${a.items.map(k => esc(itemName(k))).join(', ')}</em></span>`).join('')}${items.length > 10 ? `<span>외 ${items.length - 10}명</span>` : ''}</div>` : ''}`;
  }
  card.classList.remove('show'); void card.offsetWidth; card.classList.add('show');
}

function onMsg(m) {
  if (typeof m.now === 'number') offset = m.now - Date.now();
  switch (m.t) {
    case 'hello': return onHello(m);
    case 'players': return setPlayers(m.players, m.event);
    case 'countdown':
      document.getElementById('ptsCard')?.classList.remove('show');
      state.phase = 'countdown'; state.paused = false;
      show('game');
      st('setMode', 'game');
      game.countdown(m.endsAt);
      return renderCtrl();
    case 'question':
      state.phase = 'question'; state.paused = false;
      show('game');
      game.showQuestion(m);
      return renderCtrl();
    case 'answered': return game.onAnswered(m);
    case 'itemUsed': return game.onItemUsed(m);
    case 'paused': state.paused = true; game.onPaused(m); renderCtrl(); return;
    case 'resumed': state.paused = false; game.onResumed(m); renderCtrl(); return;
    case 'reveal':
      state.phase = 'reveal'; state.paused = false;
      if (m.ranking) state.ranking = m.ranking;
      if (m.teams) state.teams = m.teams;
      state.leader = m.leader || state.leader;
      show('game');
      game.showReveal(m);
      return renderCtrl();
    case 'board':
      state.phase = 'board';
      state.ranking = m.ranking || state.ranking; state.teams = m.teams || state.teams;
      game.stop();
      show('board');
      board.showBoard(m);
      return renderCtrl();
    case 'final':
      state.phase = 'final';
      state.ranking = m.ranking || state.ranking; state.teams = m.teams || state.teams;
      game.stop();
      show('final');
      board.showFinal(m);
      return renderCtrl();
    case 'academy':
      if (!m.ok) { toast(icon('key') + esc(m.msg || '선생님 로그인이 필요해요'), { cls: 'err', ms: 5000 }); if (/로그인/.test(m.msg || '')) setup?.teacherLost?.(); }
      return;
    case 'pointsAwarded': return showPointsAwarded(m);
    case 'sleep': return showSleep();
    case 'error': toast(icon('alert-triangle') + esc(m.msg || '문제가 생겼어요'), { cls: 'err' }); return;
  }
}

function onHello(m) {
  $('#overlay').hidden = true;
  if (m.joinUrl) state.joinUrl = m.joinUrl;
  if (m.code) state.code = m.code;
  refreshJoin();
  const prevPhase = state.phase;
  state.phase = m.phase || 'lobby';
  state.ranking = m.ranking || [];
  state.teams = m.teams || [];
  setPlayers(m.players || []);
  // 설정: lobby 면 내 설정을 서버로, 아니면 서버 것 사용
  if (state.phase === 'lobby') {
    const cfg = setup.buildConfig();
    setConfig({ ...cfg });
    if (cfg.words.length || (cfg.grammar && cfg.grammar.length)) send({ t: 'setup', config: cfg });
    if (prevPhase === 'lobby' && (state.screen === 'setup' || state.screen === 'lobby')) { renderCtrl(); return; }
    show(ssGet('wr.host.screen', 'setup') === 'lobby' ? 'lobby' : 'setup');
    return;
  }
  setConfig(m.config || setup.buildConfig());
  const leader = state.ranking.find(p => p.rank === 1);
  if (leader && state.ranking.some(p => p.score > 0)) st('setLeader', leader.pid);
  if (state.phase === 'question' || state.phase === 'countdown') {
    show('game');
    if (m.question) { game.showQuestion(m.question, { restore: true }); if (m.paused) { state.paused = true; game.onPaused(); } }
  } else if (state.phase === 'reveal' || state.phase === 'board') {
    show('board');
    board.showBoard({ ranking: state.ranking, teams: state.teams }, { title: '지금 순위', sub: '다음을 누르면 계속해요' });
  } else if (state.phase === 'final') {
    show('final');
    board.showFinal({ ranking: state.ranking, teams: state.teams, podium: m.podium }, { restore: true });
  }
  renderCtrl();
}

/* =========================================================
   8. 시작
   ========================================================= */
async function loadData() {
  let books = [], trivia = [], cats = [];
  try { ({ BOOKS: books } = await import('/data/words.js')); } catch (e) { console.warn('words.js', e); }
  try { const { EXTRA_BOOKS } = await import('/data/books-extra.js'); books = [...EXTRA_BOOKS, ...(books || [])]; } catch (e) { console.warn('books-extra.js', e); }
  try { ({ TRIVIA: trivia, TRIVIA_CATEGORIES: cats } = await import('/data/trivia.js')); } catch (e) { console.warn('trivia.js', e); }
  let grammar = [];
  try { ({ GRAMMAR_BOOKS: grammar } = await import('/data/grammar.js')); } catch (e) { console.warn('grammar.js', e); }
  return { books: books || [], trivia: trivia || [], cats: cats || [], grammar: grammar || [] };
}

async function loadStage() {
  try {
    const m = await import('/host/stage.js');
    const s = await Promise.race([m.createStage(stageLayer, { quality: 'auto' }), sleep(12000).then(() => null)]);
    if (s) document.body.classList.add('has-stage');
    return s;
  } catch (e) {
    console.warn('3D 무대 없이 진행해요', e);
    return null;
  }
}

async function boot() {
  renderCtrl();
  const [data, sfxMod, roomOk] = await Promise.all([
    loadData(),
    import('/shared/sfx.js').then(m => m.sfx).catch(e => { console.warn('sfx', e); return null; }),
    ensureRoom().then(() => true).catch(e => { console.warn(e); return false; }),
  ]);
  if (sfxMod) sfx = sfxMod;
  try { const nm = await import('/shared/net.js'); if (nm.connect) netConnect = nm.connect; } catch (e) { console.warn('net.js 없음 → 임시 연결', e); }

  setup = createSetup(screens.setup, {
    books: data.books, trivia: data.trivia, triviaCats: data.cats, defaultTime: P.DEFAULT_TIME, grammar: data.grammar,
    onChange: cfg => { setConfig(cfg); sendSetup(cfg); },
    onToast: text => toast(esc(text)),
    onGoLobby: () => {
      const cfg = setup.buildConfig();
      setConfig(cfg);
      if (cfg.words.length || (cfg.grammar && cfg.grammar.length)) send({ t: 'setup', config: cfg });
      show('lobby');
      // 명단이 바뀌었을 수 있으니 출석판용 명단을 다시 받는다
      if (setup.classMode) setup.reloadRoster().then(() => lobby.refresh());
    },
  });
  lobby = createLobby(screens.lobby, ctx);
  game = createGame(screens.game, ctx);
  board = createBoard(screens.board, screens.final, ctx);
  setConfig(setup.buildConfig());

  if (!roomOk) {
    showSleep('방을 만들 수 없어요', '인터넷 연결을 확인하고 화면을 클릭해 주세요', 'wifi');
    $('#overlay').onclick = () => location.reload();
  } else {
    refreshJoin();
    openNet();
  }
  show(ssGet('wr.host.screen', 'setup') === 'lobby' ? 'lobby' : 'setup');
  $('#boot').classList.add('out');
  setTimeout(() => $('#boot')?.remove(), 600);

  stage = await loadStage();
  if (stage) {
    st('setPlayers', state.players);
    st('setTeams', state.config?.mode === 'team' ? (state.config.teamCount || 2) : null);
    st('setMode', state.screen === 'final' ? 'podium' : (state.screen === 'setup' || state.screen === 'lobby') ? 'lobby' : 'game');
    if (state.leader) st('setLeader', state.leader);
  }
}

boot();
