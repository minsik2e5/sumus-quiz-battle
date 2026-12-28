// 말랑 워드 레이스 — 빔(호스트) 화면 메인
import { $, $$, esc, sleep, debounce, josa, ssGet, ssSet, lsGet, lsSet, avatarHtml } from './util.js';
import { createConfetti } from './fx.js';
import { createIntro, calm, pulse } from './juice.js';
import { toast, modal, closeModal, modalOpen, banner } from './ui.js';
import { createSetup } from './setup.js';
import { createLobby } from './lobby.js';
import { createGame } from './game.js';
import { createBoard } from './board.js';
import { createBoss } from './boss.js';
import * as P from '/shared/protocol.js';
import { icon } from './ic.js';
import { itemName } from '/shared/catalog.js';
import { say as speakWord, hush } from './speak.js';

/* =========================================================
   1. 화면 맞추기: 16:9 → 1920×1080 설계, 4:3 쪽(가로/세로 < 1.6) → 1440×1080 설계
   (교실 프로젝터 1024×768·1440×1080 에서 빈 띠 없이 글자를 크게. 카드들은 body.r43 CSS 로 다시 배치)
   카트 레이스·보스전 게임 화면은 1920 배치를 그대로 쓴다 (트랙·보스 자리가 1920 기준)
   ========================================================= */
const frame = $('#frame');
const stageLayer = $('#stageLayer');
let wideLock = false;   // true: 4:3 화면이어도 1920 배치 (레이스·보스전 진행 중)
let fluidFit = false;   // true: 설정 화면 — 설계 높이는 1080 그대로, 설계 폭만 창 비율에 맞춰 늘려 빈 띠 없이 꽉 채운다
function fit() {
  const W = window.innerWidth, H = window.innerHeight;
  const FH = 1080;
  let FW, narrow;
  if (fluidFit && !wideLock) { FW = Math.round(Math.min(2200, Math.max(1440, FH * W / H))); narrow = FW < 1860; }
  else { narrow = W / H < 1.6 && !wideLock; FW = narrow ? 1440 : 1920; }
  const s = Math.min(W / FW, H / FH);
  window.__frameScale = s; window.__frameW = FW;
  document.documentElement.style.setProperty('--fscale', s);
  document.documentElement.style.setProperty('--fw', FW + 'px');
  if (document.body.classList.contains('r43') !== narrow) document.body.classList.toggle('r43', narrow);
  frame.style.width = FW + 'px';
  frame.style.transform = `translate(-50%,-50%) scale(${s})`;
  const w = FW * s, h = FH * s;
  Object.assign(stageLayer.style, { left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
  // 설계 폭이 바뀌면 칸 수를 계산해 그리는 대기실을 다시 그린다 (설정 화면에서 창 크기를 끄는 동안은 건너뜀)
  if (fit.fw !== FW) { const first = fit.fw == null; fit.fw = FW; if (!first && !fluidFit) queueMicrotask(() => { try { lobby?.refresh(); } catch {} }); }
}
fit();
window.addEventListener('resize', fit);
function setWideLock(on) { on = !!on; if (on === wideLock) return; wideLock = on; fit(); }

/* =========================================================
   2. 상태 + 모듈 (없으면 대체)
   ========================================================= */
const state = {
  code: '', hostKey: '', joinUrl: '', phase: 'lobby', screen: 'setup',
  config: null, players: [], ranking: [], teams: [], leader: null,
  status: 'connecting', offset: 0, paused: false, qi: -1, total: 0,
  bell: null,   // 골든벨 게임 중: { max, alive, start, reviveNext, over, levels:Set } (기본 게임은 null)
  race: null,   // 카트 레이스 게임 중: { lapLen, laps } (기본·골든벨은 null)
  boss: null,   // 협동 보스전 게임 중: { hp, max, combo, ko, eaten } (다른 방식은 null)
  hex: null,    // 땅 없애기 게임 중: 서버 hexState ({ radii, tl, pl, roster, startAt, durMs, start, alive, running … }) (다른 방식은 null)
  tile: null,   // 사라지는 땅 게임 중: 서버 tileState ({ layers, tl, pos, alive, start, fresh, round, rounds … }) (다른 방식은 null)
};
const isBell = () => !!state.bell;
const isRace = () => !!state.race;
const isBoss = () => !!state.boss;
const isTile = () => !!state.tile;
const isHex = () => !!state.hex;
let offset = 0;
const now = () => Date.now() + offset;

let sfx = { unlock() {}, play() {}, bgm() {}, setMuted() {}, muted: false };
let stage = null;
let unlocked = false;
let wantBgm = null, curBgm = undefined;
// 소리 이름은 소리 담당 파일(shared/sfx.js)에 있는 것만 쓴다. 없는 이름이거나 오류면 조용히 건너뛴다 (절대 던지지 않음)
const playSfx = (name, opts) => { try { if (unlocked && !document.hidden) sfx.play(name, opts); } catch {} };
// 배경음: 'lobby' | 'game' | 'climax' | null  (옛 이름 question → game, podium → 끔)
function bgm(name) {
  if (name === 'question') name = 'game'; else if (name === 'podium') name = null;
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
// 색종이: 기본은 3D 무대 한 방(없으면 2D). 'cannon' 은 시상식용으로 리본·별을 양쪽에서 겹겹이 쏜다 (개수 상한은 fx.js)
function confetti(kind) {
  if (kind === 'rain') { confettiFx.rain(calm() ? 20 : 50, { kinds: 'fancy' }); return; }   // 살랑살랑: 3D 한 방 없이 2D 만
  if (stage && typeof stage.confetti === 'function' && !race?.active && !tile?.active && !hex?.active) st('confetti');
  else confettiFx.burst(kind === 'cannon' ? 80 : 160, { kinds: 'mix' });
  if (kind === 'cannon') confettiFx.cannon(calm() ? 30 : 90, { kinds: 'fancy' });
  else if (kind === 'gold') confettiFx.cannon(70, { kinds: 'gold', colors: confettiFx.GOLD });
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
// 레이스·보스전 게임 동안은 1920 배치 (시상식·대기실은 다시 화면 비율대로)
const syncWide = () => setWideLock(!!state.boss || ((!!state.race || !!state.tile || !!state.hex) && state.phase !== 'final' && state.phase !== 'lobby'));
// 화면이 바뀔 때: 들어오는 화면은 방향 있게 미끄러져 들어오고(300ms 안쪽), 나가는 화면은 먼저 140ms 살짝 올라가며 사라진다.
// (게임 → 순위판 → 시상식 …: 갑자기 툭 나타나지 않게. 대기실·설정 화면은 예전처럼)
const ENTER = {
  setup: [[{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], 320],
  lobby: [[{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], 320],
  game: [[{ opacity: 0, transform: 'translateX(34px) scale(.99)' }, { opacity: 1, transform: 'none' }], 280],
  board: [[{ opacity: 0, transform: 'translateY(40px) scale(.97)' }, { opacity: 1, transform: 'none' }], 320],
  final: [[{ opacity: 0, transform: 'scale(.93)' }, { opacity: 1, transform: 'none' }], 350],
};
function leaveScreen(n, k) {
  n.classList.add('leaving');
  const a = n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px) scale(.992)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
  let done = false;
  const end = () => { if (done) return; done = true; try { a.cancel(); } catch {} n.classList.remove('leaving'); if (state.screen !== k) n.hidden = true; };
  a.onfinish = end; setTimeout(end, 260);
}
function show(name) {
  state.screen = name;
  if (name !== 'final') document.getElementById('earlyNote')?.remove();
  if ((name === 'setup') !== fluidFit) { fluidFit = name === 'setup'; fit(); }
  syncWide();
  if (name === 'setup' || name === 'lobby') ssSet('wr.host.screen', name);
  const soft = calm() || document.hidden;
  for (const [k, n] of Object.entries(screens)) {
    const on = k === name;
    if (on) {
      if (n.classList.contains('leaving')) { n.getAnimations().forEach(a => a.cancel()); n.classList.remove('leaving'); n.hidden = true; }   // 나가는 중이던 화면이 다시 오면 처음부터 들어오기
      if (!n.hidden) continue;
      n.hidden = false;
      const [kf, ms] = ENTER[k];
      n.animate(kf, { duration: soft ? 120 : ms, easing: 'cubic-bezier(.2,.85,.3,1)' });
    } else if (!n.hidden) {
      if (soft || k === 'setup' || k === 'lobby') n.hidden = true; else leaveScreen(n, k);
    }
  }
  document.body.dataset.screen = name;
  lobby?.setVisible(name === 'lobby');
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
  const inGame = ['countdown', 'question', 'reveal', 'board', 'hex'].includes(ph) && (scr === 'game' || scr === 'board');
  const hx = ph === 'hex';   // 땅 없애기: 일시정지·끝내기만 의미 있다 (바로 마감·다음·자동 진행은 숨김)
  const canNext = ph === 'reveal' || ph === 'board';
  const muted = !!sfx.muted;
  ctrl.innerHTML = `
    <span id="connDot" class="dot ${state.status}" title="연결 상태"></span>
    ${inGame ? `
      <button data-c="pause" ${ph !== 'question' && !hx ? 'disabled' : ''}>${icon(state.paused ? 'player-play' : 'player-pause')}<small>${state.paused ? '계속' : '일시정지'} <kbd>P</kbd></small></button>
      ${hx ? '' : `<button data-c="skip" ${ph !== 'question' ? 'disabled' : ''}>${icon('alarm')}<small>바로 마감 <kbd>S</kbd></small></button>
      <button data-c="next" class="hi" ${canNext ? '' : 'disabled'}>${icon('player-skip-forward')}<small>다음 <kbd>Space</kbd></small></button>
      <button data-c="auto" class="${auto.on ? 'on' : ''}">${icon('rotate')}<small>자동 ${auto.on ? auto.sec + '초' : '끔'} <kbd>A</kbd></small></button>`}` : ''}
    <button data-c="speak" class="${speakOn() ? 'on' : ''}">${icon('language')}<small>발음 ${speakOn() ? '켬' : '끔'}</small></button>
    <button data-c="mute">${icon(muted ? 'volume-3' : 'volume')}<small>${muted ? '소리 켬' : '소리 끔'} <kbd>M</kbd></small></button>
    <button data-c="fs">${icon('maximize')}<small>전체화면 <kbd>F</kbd></small></button>
    ${inGame ? `<button data-c="end" class="warn">${icon('player-stop')}<small>끝내기</small></button>` : ''}`;
  ctrl.querySelector('[data-c="mute"]')?.before(volumeEl());
}
// 소리 크기 (진행 중 컨트롤 바). 값은 shared/sfx.js 가 localStorage(wr.sfx.*)에 저장하고, 여기서도 한 번 더 기억해 둔다
let volEl = null;
function syncVol() {
  if (!volEl) return;
  const v = typeof sfx.volume === 'number' ? sfx.volume : lsGet('wr.host.vol', .85);
  const inp = volEl.querySelector('input'), sm = volEl.querySelector('small');
  inp.value = String(Math.round(v * 100)); sm.textContent = sfx.muted ? '끔' : String(Math.round(v * 100));
  inp.style.opacity = sfx.muted ? '.45' : '';
}
function volumeEl() {
  if (!volEl) {
    volEl = document.createElement('label'); volEl.className = 'vol'; volEl.title = '소리 크기';
    volEl.innerHTML = `${icon('volume')}<input type="range" min="0" max="100" step="5" aria-label="소리 크기"><small></small>`;
    volEl.querySelector('input').addEventListener('input', e => {
      const v = (+e.target.value || 0) / 100;
      try { if (sfx.muted && v > 0) sfx.setMuted(false); sfx.setVolume?.(v); } catch {}
      lsSet('wr.host.vol', v); syncVol(); renderCtrlMute();
    });
  }
  syncVol();
  return volEl;
}
function renderCtrlMute() {
  const b = ctrl.querySelector('[data-c="mute"]'); if (!b) return;
  const muted = !!sfx.muted;
  b.innerHTML = `${icon(muted ? 'volume-3' : 'volume')}<small>${muted ? '소리 켬' : '소리 끔'} <kbd>M</kbd></small>`;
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
  else if (c === 'pause') { if (state.phase === 'question' || state.phase === 'hex') send({ t: state.paused ? 'resume' : 'pause' }); }
  else if (c === 'skip') { if (state.phase === 'question') send({ t: 'skip' }); }
  else if (c === 'mute') { try { sfx.setMuted(!sfx.muted); } catch {} lsSet('wr.host.muted', !!sfx.muted); toast(sfx.muted ? `${icon('volume-3')}소리 꺼짐` : `${icon('volume')}소리 켜짐`, { ms: 1200 }); renderCtrl(); }
  else if (c === 'fs') toggleFs();
  else if (c === 'auto') setAuto(!auto.on);
  else if (c === 'speak') { const on = !speakOn(); setup?.setOpt('speak', on); if (!on) hush(); toast(`${icon('language')}단어 발음 ${on ? '켬' : '끔'}`, { ms: 1200 }); renderCtrl(); }
  else if (c === 'end') {
    const hexOn = state.phase === 'hex' && !!state.hex;
    // 땅 없애기는 문제 수 대신 버틴 시간(초) 기준: 예정 시간의 절반 미만이면 포인트 없음
    const total = hexOn ? Math.round((state.hex.durMs || 90000) / 1000) : state.total | 0;
    const solved = hexOn ? Math.max(0, Math.min(total, Math.round((now() - (state.hex.startAt || now())) / 1000))) : state.phase === 'question' ? Math.max(0, state.qi | 0) : Math.max(0, (state.qi | 0) + 1);
    const bossWon = !!(state.boss && state.boss.ko), bellDone = !!(state.bell?.over && state.phase !== 'question');
    const early = total > 0 && solved * 2 < total && !bossWon && !bellDone && state.phase !== 'final';
    const ok = await modal({ title: '게임을 끝낼까요?', body: early
      ? `지금까지 <b>${solved}${hexOn ? '초' : '문제'}</b>${hexOn ? ' 지났어요' : '를 풀었어요'} (전체 ${total}${hexOn ? '초' : '문제'}의 절반 미만).<br><b>지금 끝내면 포인트가 지급되지 않아요.</b> 기록은 '중간 종료'로만 남아요.`
      : '지금까지 점수로 바로 시상식을 해요.', buttons: [{ label: early ? `${icon('trophy')}그래도 끝내기` : `${icon('trophy')}끝내기`, value: true, cls: 'danger' }, { label: early ? '취소' : '계속하기', value: false, cls: 'ghost' }] });
    if (ok) send({ t: 'end' });
  }
}
function toggleFs() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {}
}

let nextLock = 0, introBusy = false;
// 다음 문제가 마지막 문제인가? (서버 _next 와 같은 규칙: 정답 공개 뒤 중간 순위가 끼면 그 다음)
function willNextBeFinal() {
  const total = state.total | 0, qi = state.qi | 0;
  // 골든벨이 끝났으면(남은 친구 1명 이하) 다음은 마지막 문제가 아니라 바로 결과
  if (state.bell?.over && !state.bell.reviveNext) return false;
  // 보스를 쓰러뜨렸으면 다음은 바로 결과
  if (state.boss?.ko) return false;
  if (total < 2 || qi !== total - 2) return false;
  if (state.phase === 'board') return true;
  if (state.phase === 'reveal') { const be = state.config?.boardEvery | 0; return !(be > 0 && (qi + 1) % be === 0); }
  return false;
}
const finalX2 = () => state.config?.finalBoost !== false;
function next() {
  if (state.phase !== 'reveal' && state.phase !== 'board') return;
  if (introBusy) return;
  const t = performance.now();
  if (t - nextLock < 600) return;
  nextLock = t;
  // 마지막 문제: FINAL QUESTION 소개(2.4초)를 먼저 보여 주고 next 를 보낸다.
  // 서버 타이머는 question 메시지부터 도니까, 이렇게 하면 소개가 답할 시간을 잡아먹지 않는다.
  if (willNextBeFinal() && !game.introFor(state.total - 1) && !game.introOpen) {
    introBusy = true;
    const ph = state.phase, qi = state.qi;
    game.finalIntro({ x2: finalX2(), forQi: state.total - 1 }).then(() => {
      introBusy = false;
      if (state.phase === ph && state.qi === qi) send({ t: 'next' });
    });
    return;
  }
  send({ t: 'next' });
}

/* ---------- 자동 진행 (설정 auto + autoSec, 게임 중 {t:'setAuto'} ↔ {t:'auto'}) ---------- */
const auto = { on: false, sec: 6, endsAt: 0, wait: 0 };
let autoRaf = 0, introTimer = 0;
function autoBoxHtml() {
  return `<div class="auto-box ${auto.on ? 'on' : ''}">
    <button class="auto-tog" data-auto="toggle" title="자동 진행 켜기/끄기 (A)"><span class="tog ${auto.on ? 'on' : ''}"></span>자동</button>
    <span class="auto-sec">${[3, 6, 10].map(n => `<button data-auto-sec="${n}" class="${auto.on && auto.sec === n ? 'on' : ''}">${n}초</button>`).join('')}</span>
  </div>`;
}
function updateAutoUi() {
  for (const b of $$('.auto-box')) b.outerHTML = autoBoxHtml();
  renderCtrl();
}
function setAutoEnds(t) {
  auto.endsAt = t > 0 ? t : 0;
  clearTimeout(introTimer);
  // 자동 진행 중 다음이 마지막 문제면: 서버가 넘기기 2.4초 전에 소개를 시작해서, 문제가 올 때 딱 끝나게
  if (auto.endsAt && willNextBeFinal() && !game?.introFor(state.total - 1)) {
    const t0 = auto.endsAt, d = Math.max(1200, t0 - now() - 2400);
    introTimer = setTimeout(() => { if (auto.endsAt === t0 && willNextBeFinal() && !game.introOpen) game.finalIntro({ x2: finalX2(), forQi: state.total - 1 }); }, d);
  }
  if (!autoRaf) autoRaf = requestAnimationFrame(autoTick);
}
function autoTick() {
  autoRaf = 0;
  const left = auto.endsAt ? auto.endsAt - now() : 0;
  const total = Math.max(1, auto.sec * 1000);
  const on = left > 0 && (state.phase === 'reveal' || state.phase === 'board');
  for (const r of $$('.nring')) {
    r.parentElement.classList.toggle('counting', on);
    if (on) r.style.setProperty('--p', String(Math.max(0, Math.min(1, 1 - left / total))));
  }
  if (on) autoRaf = requestAnimationFrame(autoTick);
}
function setAuto(on, sec) {
  if (sec) auto.sec = sec;
  auto.on = !!on;
  send({ t: 'setAuto', on: auto.on, sec: auto.sec });
  if (state.config) { state.config.auto = auto.on; state.config.autoSec = auto.sec; }
  setup?.setOpt('auto', auto.on); setup?.setOpt('autoSec', auto.sec);
  const live = (state.phase === 'reveal' && !game?.revealedLast) || state.phase === 'board';
  setAutoEnds(auto.on && live && !state.paused ? now() + auto.sec * 1000 : 0);   // 서버 답({t:'auto', endsAt})이 오면 맞춘다
  clearTimeout(auto.wait);
  auto.wait = setTimeout(() => toast(`${icon('alert-triangle')}서버가 자동 진행 바꾸기에 답하지 않았어요`, { cls: 'err', ms: 2600 }), 2500);
  toast(`${icon('rotate')}자동 진행 ${auto.on ? `켬 · ${auto.sec}초` : '끔'}`, { ms: 1200 });
  updateAutoUi();
}
function onAuto(m) {
  clearTimeout(auto.wait);
  auto.on = !!m.on; if (m.sec) auto.sec = +m.sec;
  if (state.config) { state.config.auto = auto.on; state.config.autoSec = auto.sec; }
  setAutoEnds(auto.on ? (m.endsAt || 0) : 0);
  updateAutoUi();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-auto],[data-auto-sec]');
  if (!t) return;
  if (t.dataset.autoSec) setAuto(true, +t.dataset.autoSec);
  else setAuto(!auto.on);
});

/* ---------- 응원 (폰 → {t:'cheer', pid, kind}) : 그 친구 캐릭터/이름에서 아이콘이 떠오름 ---------- */
const CHEER_IC = { heart: 'heart', clap: 'hand-stop', fire: 'flame', laugh: 'mood-xd' };
const cheerAt = new Map();
let cheerN = 0, cheerSfxAt = 0, cheerLayer = null;
function cheerPos(pid) {
  const s = window.__frameScale || 1, fr = frame.getBoundingClientRect();
  const q = `[data-pid="${CSS.escape(pid)}"]`;
  const domEl = state.screen === 'lobby' ? screens.lobby.querySelector(q) : state.screen === 'board' ? screens.board.querySelector(`.brow${q} .ava`) : null;
  if (domEl && domEl.getClientRects().length) {
    const r = domEl.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - fr.left) / s, y: (r.top + r.height * .25 - fr.top) / s };
  }
  if (state.screen === 'setup') return null;
  const p = race?.active ? race.screenPos(pid) : tile?.active ? tile.screenPos(pid) : hex?.active ? hex.screenPos(pid) : stage?.screenPos?.(pid);
  if (p && isFinite(p.x) && isFinite(p.y)) return { x: p.x / s, y: p.y / s };
  return null;
}
function onCheer(m) {
  const ic = CHEER_IC[m.kind];
  if (!ic || !m.pid || document.hidden) return;
  // 땅 없애기: 탈락한 친구(pid)가 살아 있는 친구(to · 번호 i)를 응원 → 그 친구 머리 위 3D 이모티콘
  if (state.hex && m.to != null && m.i != null) {
    if (hex?.active) { hex.popEmote(m.i, m.kind); const t = performance.now(); if (t - cheerSfxAt > 500) { cheerSfxAt = t; playSfx('pop'); } }
    return;
  }
  const t = performance.now();
  if (t - (cheerAt.get(m.pid) || 0) < 300 || cheerN >= 36) return;
  cheerAt.set(m.pid, t);
  if (cheerAt.size > 200) cheerAt.clear();
  const pos = cheerPos(m.pid);
  if (!pos) return;
  if (!cheerLayer) { cheerLayer = document.createElement('div'); cheerLayer.className = 'cheer-layer'; frame.append(cheerLayer); }
  const d = document.createElement('div');
  d.className = 'cheer c-' + m.kind;
  d.innerHTML = m.kind === 'clap' ? `<span>${icon(ic)}</span><span>${icon(ic)}</span>` : icon(ic);
  d.style.left = pos.x + 'px'; d.style.top = pos.y + 'px';
  d.style.setProperty('--dx', (Math.random() * 90 - 45).toFixed(0) + 'px');
  d.style.setProperty('--r', (Math.random() * 30 - 15).toFixed(0) + 'deg');
  cheerLayer.append(d); cheerN++;
  let gone = false;
  const rm = () => { if (gone) return; gone = true; d.remove(); cheerN--; };
  d.addEventListener('animationend', rm, { once: true }); setTimeout(rm, 2600);
  if (t - cheerSfxAt > 700) { cheerSfxAt = t; playSfx('pop'); }
}

/* =========================================================
   6. 키보드 + 소리 잠금 해제
   ========================================================= */
window.addEventListener('keydown', e => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (intro?.active) { if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape' || e.key === 'ArrowRight') { e.preventDefault(); intro.skip(); } return; }   // 오프닝 건너뛰기
  if (e.key === 'Escape') {
    if (modalOpen()) closeModal(null);
    else if (setup?.isModalOpen()) setup.closeModal();
    else if (game?.introOpen) game.closeIntro();
    else document.getElementById('ptsCard')?.classList.remove('show');
    return;
  }
  if (modalOpen()) return;
  const k = e.key.toLowerCase();
  if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); if (state.phase !== 'hex') next(); }
  else if (k === 'p' || k === 'ㅔ') command('pause');
  else if ((k === 's' || k === 'ㄴ') && state.phase !== 'hex') command('skip');
  else if (k === 'm' || k === 'ㅡ') command('mute');
  else if ((k === 'a' || k === 'ㅁ') && ['countdown', 'question', 'reveal', 'board'].includes(state.phase) && !state.hex) command('auto');
  else if (k === 'r' || k === 'ㄱ') game?.replaySay();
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
let isleSent = false;   // 서버에 알린 '섬 대기실 켜짐'
let setup = null, lobby = null, game = null, board = null, bossFx = null, intro = null;
const ctx = {
  state, send, now, st, sfx: playSfx, bgm, confetti, player, onlineCount,
  get stage() { return stage; }, hasStage: () => !!stage,
  teamColors: P.TEAM_COLORS, teamNames: P.TEAM_NAMES, shapes: P.CHOICE_SHAPES, items: P.ITEMS,
  next, start, goSetup: () => show('setup'), restart, again,
  roster: id => setup?.rosterOf(id) || [],
  // 섬 대기실이 화면에 떠 있는지: 폰에 조이스틱을 켜고, 뒤에 가려진 3D 무대는 쉬게 한다
  isleView(on) {
    if (on !== isleSent) { isleSent = on; send({ t: 'isle', on }); }
    if (on) st('pause', true); else if (!race?.active && !tile?.active && !hex?.active) st('pause', false);
  },
  autoBoxHtml, willNextBeFinal,
  isMuted: () => !!sfx.muted,
  isBell, bellSeats, syncBell,
  isRace, get race() { return state.race && race ? race : null; },
  isBoss, get boss() { return state.boss ? bossFx : null; },
  isTile, get tile() { return state.tile && tile ? tile : null; },
  isHex, get hex() { return state.hex && hex ? hex : null; },
  // 패자부활전 열기/취소 → 서버 답 {t:'revive', on, out} 이 오면 버튼이 바뀐다
  revive: on => send(on === false ? { t: 'revive', on: false } : { t: 'revive' }),
  // 발음: 설정이 켜져 있고 소리가 켜져 있을 때만 (다시 듣기 버튼은 force)
  pulse,
  say: (word, { force = false } = {}) => { if (!force && (!speakOn() || sfx.muted || !unlocked)) return; speakWord(word); },
};
function speakOn() { return setup?.settings?.speak !== false; }

/* ---------- 골든벨 ---------- */
// 무대에 넘길 자리 정보: { max, seats: { pid: { lives, out } } } (over: 이번 공개 결과 등으로 덮어쓰기)
function bellSeats(over = null) {
  const seats = {};
  for (const p of state.players) seats[p.pid] = { lives: p.lives ?? 0, out: !!p.out };
  if (over) for (const [pid, v] of Object.entries(over)) seats[pid] = { ...(seats[pid] || {}), ...v };
  return { max: state.bell?.max || 2, seats };
}
function syncBell(anim) { if (state.bell) st('setBell', bellSeats(), anim); else st('setBell', null); }
function setBellState(info, extra = {}) {
  if (!info) { state.bell = null; return; }
  const b = state.bell || { levels: new Set() };
  state.bell = { ...b, ...info, ...extra, levels: b.levels || new Set() };
}
// 공개 결과로 학생들 목숨/탈락 갱신 (players 메시지가 따로 오지 않으므로)
function applyBellResults(results = []) {
  for (const x of results) {
    const p = byPid.get(x.pid);
    if (p) { p.lives = x.lives ?? p.lives; p.out = !!x.out; }
    const r = state.ranking.find(q => q.pid === x.pid);
    if (r) { r.lives = x.lives ?? r.lives; r.out = !!x.out; }
  }
}
function onRevive(m) {
  if (!state.bell) return;
  state.bell.reviveNext = !!m.on;
  if (m.out != null) state.bell.out = m.out;
  toast(m.on ? `<span class="t-heart">♥</span>패자부활전을 열었어요 · 다음 문제는 탈락한 친구만 도전!` : '패자부활전을 취소했어요', { cls: m.on ? 'revive-toast' : '', ms: 2600 });
  game.onRevive(m); board.onRevive?.(m);
  playSfx(m.on ? 'boost' : 'pop');
}

/* ---------- 협동 보스전 ----------
   까먹구름은 DOM/SVG (boss.js). 상태는 서버 값(hp, max, combo, ko, eaten)을 그대로 들고 있는다 */
function setBossState(info) {
  if (!info) { if (state.boss) { state.boss = null; bossFx?.hide(); } return; }
  const prev = state.boss || {};
  state.boss = { hp: info.hp ?? prev.hp ?? 0, max: info.max ?? prev.max ?? 1, combo: info.combo ?? 0, ko: !!info.ko, eaten: info.eaten || prev.eaten || [] };
}
// 끝난 판에서 보스가 먹은 단어 → 다음 시간 메뉴판에서 먼저 복습 (반 이름별로, 없으면 공통)
function saveEaten(list) { try { setup?.saveEaten(Array.isArray(list) ? list : []); } catch (e) { console.warn('eaten', e); } }

/* ---------- 카트 레이스 ----------
   문제·공개 동안 무대 대신 3D 트랙(race.js). 대기실에서 카트 레이스로 설정돼 있으면 친구들 카트를 미리 만들어 둔다
   (셰이더를 미리 컴파일 → 출발 순간 멈칫하지 않게). 시상식·대기실로 가면 트랙을 정리하고 무대를 다시 그린다. */
let race = null, raceP = null, raceGen = 0;
const raceQs = new URLSearchParams(location.search);
const raceQuality = raceQs.get('q') === 'high' ? 'high' : 'auto', raceDbg = raceQs.has('dbg');   // ?q=high: 화질 자동 낮춤 끄기 (점검용)
if (raceDbg) window.__dbgSend = m => send(m);   // 점검용: 주소에 ?dbg 가 있을 때만 (브라우저 시험에서 설정·시작을 직접 보냄)
if (raceDbg) window.__dbgIsle = () => lobby?.isleDebug();
function ensureRace() {
  if (race) return Promise.resolve(race);
  if (raceP) return raceP;
  const gen = raceGen;
  raceP = import('/host/race.js')
    .then(m => m.createRace(stageLayer, { sfx: playSfx, quality: raceQuality }))
    .then(r => {
      if (gen !== raceGen) { r.dispose(); return null; }
      race = r; raceP = null;
      if (raceDbg) window.__dbgRace = r;
      r.setPlayers(state.players);
      return r;
    })
    .catch(e => { console.warn('카트 트랙 없이 진행해요', e); raceP = null; return null; });
  return raceP;
}
function dropRace() {
  raceGen++; raceP = null; clearTimeout(prepRace.h);
  if (race) { try { race.dispose(); } catch (e) { console.warn(e); } race = null; }
  document.body.classList.remove('race-on');
  st('pause', false);
}
// 게임 화면에서 트랙 보이기 (무대는 멈춤). 트랙이 늦게 준비되면 지금 단계에 맞춰 game 이 이어 준다
function showRace() {
  const gen = raceGen;
  ensureRace().then(r => {
    if (!r || gen !== raceGen || !state.race || !['countdown', 'question', 'reveal', 'board'].includes(state.phase)) return;
    r.setInfo(state.race);
    if (!r.active) {
      r.setPlayers(state.players);
      if (state.ranking.length) r.restore(state.ranking);
      game.syncRace();
      r.show();
    }
    st('pause', true);
    document.body.classList.add('race-on');
  });
}
// 대기실: 카트 레이스로 정해져 있으면 1.5초 조용할 때 미리 만들기
function prepRace() {
  clearTimeout(prepRace.h);
  const want = state.phase === 'lobby' && state.config?.style === 'race';
  if (!want) { if (race || raceP) { if (state.phase === 'lobby') dropRace(); } return; }
  if (!state.players.length) return;
  prepRace.h = setTimeout(() => {
    if (state.phase !== 'lobby' || state.config?.style !== 'race') return;
    const gen = raceGen;
    ensureRace().then(r => { if (r && gen === raceGen) { r.setPlayers(state.players); r.prepare(); } });
  }, 1500);
}

/* ---------- 사라지는 땅 ----------
   문제·공개 동안 무대 대신 여러 층 육각 타일 3D (tile.js). 카트 레이스와 같은 방식으로 붙인다:
   대기실에서 '사라지는 땅'으로 설정돼 있으면 친구들을 미리 세워 두고 셰이더를 미리 컴파일 → 시작 순간 멈칫하지 않게.
   서버 메시지(tilePick · tileMoved · tileCollapse · tileRevive)는 tile.js 가 순서대로 연출한다. */
let tile = null, tileP = null, tileGen = 0, tileRound = null;
function ensureTile() {
  if (tile) return Promise.resolve(tile);
  if (tileP) return tileP;
  const gen = tileGen;
  tileP = import('/host/tile.js')
    .then(m => m.createTile(stageLayer, { sfx: playSfx, bgm, quality: raceQuality, now }))
    .then(t => {
      if (gen !== tileGen) { t.dispose(); return null; }
      tile = t; tileP = null;
      if (raceDbg) window.__dbgTile = t;
      t.setPlayers(state.players);
      return t;
    })
    .catch(e => { console.warn('사라지는 땅 3D 없이 진행해요', e); tileP = null; return null; });
  return tileP;
}
function dropTile() {
  tileGen++; tileP = null; tileRound = null; clearTimeout(prepTile.h); prepTile.h = 0;
  if (tile) { try { tile.dispose(); } catch (e) { console.warn(e); } tile = null; }
  document.body.classList.remove('tile-on');
  st('pause', false);
}
function showTile() {
  const gen = tileGen;
  ensureTile().then(t => {
    if (!t || gen !== tileGen || !state.tile || !['countdown', 'question', 'reveal', 'board'].includes(state.phase)) return;
    if (!t.active) {
      t.setPlayers(state.players);
      t.restore(state.tile, { phase: state.phase, round: tileRound, ranking: state.ranking });
      t.show();
      game.syncRace();
    }
    st('pause', true);
    document.body.classList.add('tile-on');
  });
}
function prepTile() {
  const want = state.phase === 'lobby' && state.config?.style === 'tile';
  if (!want) { clearTimeout(prepTile.h); prepTile.h = 0; if (tile || tileP) { if (state.phase === 'lobby') dropTile(); } return; }
  if (!state.players.length || prepTile.h) return;   // 이미 예약돼 있으면 그대로 (친구가 계속 들락거려도 미루기만 하다 못 만드는 일이 없게)
  prepTile.h = setTimeout(() => {
    prepTile.h = 0;
    if (state.phase !== 'lobby' || state.config?.style !== 'tile') return;
    const gen = tileGen;
    ensureTile().then(t => { if (t && gen === tileGen) { t.setPlayers(state.players); t.prepare(state.config); } });
  }, 1500);
}
// 서버 tileState / tileRound 를 화면 상태에 합치기 (HUD · 긴장 BGM 이 읽는다)
function setTileState(info) {
  if (!info) { if (state.tile) state.tile = null; return; }
  state.tile = { ...(state.tile || {}), ...info };
}
function onTileMsg(m) {
  if (!state.tile) return;
  if (m.t === 'tileCollapse') {
    setTileState({ tl: m.tl, pos: m.pos, alive: m.alive, fresh: m.fresh, over: !!m.over });
    if (tileRound) tileRound.phase = 'done';
  } else if (m.t === 'tileRevive') setTileState({ tl: m.tl, pos: m.pos, alive: m.alive });
  else if (m.t === 'tileMoved' && tileRound) tileRound.phase = 'jump';
  ensureTile().then(t => { if (t) t[{ tilePick: 'onPick', tileMoved: 'onMoved', tileCollapse: 'onCollapse', tileRevive: 'onRevive' }[m.t]](m); });
}

/* ---------- 땅 없애기 ----------
   영어 문제 없는 실시간 액션. 서버가 20Hz 로 보내는 위치(hexTick)를 hexrun.js 가 보간해서 그린다.
   대기실에서 '땅 없애기'로 정해져 있으면 친구들을 미리 만들고 셰이더를 미리 컴파일한다 (tile 과 같은 방식). */
let hex = null, hexP = null, hexGen = 0;
function ensureHex() {
  if (hex) return Promise.resolve(hex);
  if (hexP) return hexP;
  const gen = hexGen;
  hexP = import('/host/hexrun.js')
    .then(m => m.createHexrun(stageLayer, { sfx: playSfx, bgm, quality: raceQuality, now }))
    .then(h => {
      if (gen !== hexGen) { h.dispose(); return null; }
      hex = h; hexP = null;
      if (raceDbg) window.__dbgHex = h;
      h.setPlayers(state.players);
      return h;
    })
    .catch(e => { console.warn('땅 없애기 3D 없이 진행해요', e); hexP = null; return null; });
  return hexP;
}
function dropHex() {
  hexGen++; hexP = null; clearTimeout(prepHex.h); prepHex.h = 0; clearTimeout(hexCdTimer);
  if (hex) { try { hex.dispose(); } catch (e) { console.warn(e); } hex = null; }
  document.body.classList.remove('hex-on');
  game?.setHex?.(false);
  st('pause', false);
}
// 3D 가 준비되면 지금 단계(카운트다운 · 진행 · 새로고침 복원)에 맞춰 보여 준다
function showHex(how = 'restore') {
  const gen = hexGen;
  ensureHex().then(h => {
    if (!h || gen !== hexGen || !state.hex || !['countdown', 'hex'].includes(state.phase)) return;
    h.setPlayers(state.players);
    if (!h.active) {
      if (how === 'countdown') h.countdown(state.hex); else h.restore(state.hex, { paused: state.paused });
      h.show();
    }
    st('pause', true);
    document.body.classList.add('hex-on');
  });
}
function prepHex() {
  const want = state.phase === 'lobby' && state.config?.style === 'hexrun';
  if (!want) { clearTimeout(prepHex.h); prepHex.h = 0; if (hex || hexP) { if (state.phase === 'lobby') dropHex(); } return; }
  if (!state.players.length || prepHex.h) return;
  prepHex.h = setTimeout(() => {
    prepHex.h = 0;
    if (state.phase !== 'lobby' || state.config?.style !== 'hexrun') return;
    const gen = hexGen;
    ensureHex().then(h => { if (h && gen === hexGen) { h.setPlayers(state.players); h.prepare(); } });
  }, 1500);
}
// 연습 10초 동안은 3-2-1 숫자를 미룬다 (practiceUntil 이 되면 마지막 3초만 보이게)
let hexCdTimer = 0;
function hexCountdown(endsAt, practiceUntil) {
  clearTimeout(hexCdTimer);
  const run = () => { if (state.hex && state.phase === 'countdown') game.countdown(endsAt, { hex: true }); };
  const delay = practiceUntil > 0 ? practiceUntil - now() : 0;
  if (delay > 40) hexCdTimer = setTimeout(run, delay); else run();
}
// 여러 판: 한 판이 끝나면 board(합계 순위) + hexRound(이번 판 결과) 가 온다 → 중간 결과 화면, 9초 뒤 서버가 다음 판 countdown
function onHexBoard(m) {
  state.phase = 'board'; state.paused = false;
  state.ranking = m.ranking || state.ranking;
  game.stop(); hex?.hide(); document.body.classList.remove('hex-on'); st('pause', false);
  show('board');
  state.hexBoardMsg = m; setAutoEnds(m.autoEndsAt || 0);
  clearTimeout(hexBoardTimer); hexBoardTimer = setTimeout(() => tryHexBoard(true), 700);   // hexRound 가 안 오면 합계만
  tryHexBoard();
  renderCtrl();
}
let hexBoardTimer = 0;
function tryHexBoard(force) {
  const bm = state.hexBoardMsg, rm = state.hexRoundMsg;
  if (state.phase !== 'board' || !bm || !(rm || force)) return;
  clearTimeout(hexBoardTimer); state.hexBoardMsg = null; state.hexRoundMsg = null;
  board.showHexRound(bm, rm, { nextAt: rm?.nextAt || bm.autoEndsAt || 0 });
}
// 영어 문제 없는 방식인가 (단어·문법을 안 골라도 시작·설정 전송을 막지 않는다)
const noWords = cfg => cfg?.style === 'hexrun';
// 땅 없애기 진행 중: 게임 화면의 문제 요소를 숨기고(3D 만) 일시정지 버튼을 살린다
function hexLive() { game?.setHex?.(true); }

// 시작: "오늘의 게임" 소개 장면(3초 남짓, 누르면 건너뜀)을 먼저 보여 주고, 끝나는 순간 서버에 start 를 보낸다
// (서버가 start 를 받자마자 3·2·1 이 시작되기 때문). 소개를 보는 동안 폰은 대기실 그대로.
let starting = false;
const unIntro = () => document.body.classList.remove('intro-on');
async function start() {
  if (state.phase !== 'lobby' || starting) return;
  if (!onlineCount()) { toast(`${icon('users')}아직 입장한 친구가 없어요`); return; }
  const cfg = setup.buildConfig();
  const hasWords = cfg.words.length && cfg.count > 0, hasExtra = cfg.grammar && cfg.grammar.length && (cfg.grammarCount > 0 || cfg.passageCount > 0);
  if (!hasWords && !hasExtra && !noWords(cfg)) { toast(`${icon('alert-triangle')}단어·문법·지문 중 하나 이상 골라 주세요`); show('setup'); return; }
  starting = true;
  send({ t: 'setup', config: cfg });
  board.resetTeams();
  try { if (intro) await intro.play(cfg); } catch (e) { console.warn('intro', e); }
  starting = false;
  if (state.phase !== 'lobby') { unIntro(); return; }
  send({ t: 'start' });
  // 서버가 곧 countdown 을 보낸다 (그때 intro-on 을 풀고 게임 화면으로). 안 오면 대기실로 되돌림
  setTimeout(() => { if (state.phase === 'lobby') { unIntro(); st('setMode', 'lobby'); } }, 2600);
}

// 최종 화면 '한 번 더': 서버가 같은 친구들·같은 설정으로 새 판을 시작한다 ({t:'again'} → countdown)
let againAt = 0;
function again() {
  againAt = Date.now();
  board.stop(); game.stop(); state.leader = null; $('#scrFinal').innerHTML = '';
  document.getElementById('earlyNote')?.remove(); document.getElementById('ptsCard')?.classList.remove('show');
  send({ t: 'again' });
}
async function restart(toSetup) {
  send({ t: 'restart' });
  board.stop(); game.stop();
  state.leader = null;
  state.bell = null; st('setBell', null);
  state.race = null; dropRace();
  state.tile = null; dropTile();
  state.hex = null; dropHex();
  setBossState(null);
  $('#scrFinal').innerHTML = '';
  show(toSetup ? 'setup' : 'lobby');
  const cfg = setup.buildConfig();
  if (noWords(cfg) || cfg.words.length || (cfg.grammar && cfg.grammar.length)) send({ t: 'setup', config: cfg });
}

function setPlayers(list, ev) {
  state.players = list || [];
  byPid.clear();
  for (const p of state.players) byPid.set(p.pid, p);
  st('setPlayers', state.players);
  if (state.bell && state.phase !== 'lobby' && state.phase !== 'reveal') syncBell();
  if (race && state.race && state.phase !== 'lobby') race.setPlayers(state.players);
  if (tile && state.tile && state.phase !== 'lobby') tile.setPlayers(state.players);
  if (hex && state.hex && state.phase !== 'lobby') hex.setPlayers(state.players);
  if (state.phase === 'lobby') { prepRace(); prepTile(); prepHex(); }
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
  window.Season?.apply(cfg);   // 시즌 스킨 (겨울 · 시험 D-day)
  if (state.phase === 'lobby' || state.phase === 'final' || !auto.endsAt) { auto.on = !!cfg.auto; auto.sec = +cfg.autoSec || auto.sec || 6; }
  st('setTeams', cfg.mode === 'team' ? (cfg.teamCount || 2) : null);
  lobby?.render(state.players, cfg);
  updateLobbySummary();
  if (state.phase === 'lobby') { prepRace(); prepTile(); prepHex(); }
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
  words.push(c.style === 'bell' ? `골든벨 · 목숨 ${c.lives}개` : c.style === 'race' ? '카트 레이스' : c.style === 'boss' ? '협동 보스전' : c.style === 'tile' ? '사라지는 땅' : c.style === 'hexrun' ? `땅 없애기${c.levelName ? ' · ' + c.levelName : ''} · ${c.sec}초` : c.mode === 'team' ? `팀전 ${c.teamCount}팀` : '개인전');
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

const sendSetup = debounce(cfg => { if (state.phase === 'lobby' && (noWords(cfg) || cfg.words.length || (cfg.grammar && cfg.grammar.length))) send({ t: 'setup', config: cfg }); }, 200);

// 게임 끝: 썸어스 포인트 지급 결과 카드 (최종 화면 오른쪽 위)
function showEarlyNote(e) {
  document.getElementById('earlyNote')?.remove();
  if (!e) return;
  const n = document.createElement('div');
  n.id = 'earlyNote'; n.className = 'early-note';
  n.innerHTML = `${icon('alert-triangle')}중간에 끝나서 포인트는 없어요 <small>(${e.solved}/${e.total}${e.unit === 'sec' ? '초' : '문제'})</small>`;
  document.body.appendChild(n);
}
function showPointsAwarded(m) {
  let card = document.getElementById('ptsCard');
  if (!card) { card = document.createElement('div'); card.id = 'ptsCard'; card.className = 'pts-card'; document.body.appendChild(card); }
  if (m.early) {
    card.innerHTML = `<b>${icon('alert-triangle')}중간에 끝나서 포인트는 없어요</b><small>${state.hex ? '버틴 시간이 예정의' : '푼 문제가'} 절반 미만이라 순위·참가 포인트를 주지 않았어요</small>`;
  } else if (!m.ok) {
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
  try { onMsg0(m); } finally { syncWide(); }
}
function onMsg0(m) {
  if (typeof m.now === 'number') offset = m.now - Date.now();
  switch (m.t) {
    case 'hello': return onHello(m);
    case 'players': return setPlayers(m.players, m.event);
    case 'countdown':
      unIntro();
      document.getElementById('ptsCard')?.classList.remove('show');
      state.phase = 'countdown'; state.paused = false; state.qi = -1;
      confettiFx.clear(); st('clearConfetti');
      if (m.total) state.total = m.total;
      setAutoEnds(0);
      if (m.style === 'bell') {
        state.bell = null;
        setBellState({ max: m.lives || 2, alive: m.alive ?? 0, start: m.alive ?? 0, reviveNext: false, over: false, out: 0 });
        if (m.players) setPlayers(m.players);
        syncBell();
      } else if (state.bell) { state.bell = null; st('setBell', null); }
      if (m.style === 'race') state.race = { lapLen: 40, laps: 3, ...(m.race || {}) };
      else if (state.race || race) { state.race = null; dropRace(); }
      if (m.style === 'tile') { state.tile = null; tileRound = null; setTileState(m.tile || {}); }
      else if (state.tile || tile) { state.tile = null; dropTile(); }
      if (m.style === 'hexrun') { state.hex = { ...(m.hex || {}) }; state.phase = 'countdown'; }
      else if (state.hex || hex) { state.hex = null; dropHex(); }
      if (m.style === 'boss') { state.boss = null; setBossState({ ...(m.boss || {}), eaten: [] }); bossFx.show(state.boss); bossFx.question({ restore: true }); }
      else setBossState(null);
      show('game');
      st('setMode', 'game');
      if (state.hex) hexCountdown(m.endsAt, state.hex.practiceUntil); else game.countdown(m.endsAt, { race: !!state.race, tile: !!state.tile });
      if (state.race) showRace();
      if (state.tile) showTile();
      if (state.hex) { hexLive(); showHex('countdown'); }
      return renderCtrl();
    case 'question':
      state.phase = 'question'; state.paused = false;
      state.qi = m.qi ?? state.qi; if (m.total) state.total = m.total;
      setAutoEnds(0); hush();
      confettiFx.clear(); st('clearConfetti');
      if (state.bell) { state.bell.reviveNext = false; if (m.level != null) state.bell.levels.add(m.level); }
      show('game');
      game.showQuestion(m);
      return renderCtrl();
    case 'answered': return game.onAnswered(m);
    case 'itemUsed': return game.onItemUsed(m);
    case 'paused': state.paused = true; game.onPaused(m); hex?.pause(true); setAutoEnds(0); renderCtrl(); return;
    case 'resumed':
      state.paused = false; game.onResumed(m);
      if (state.hex) { if (m.hex?.startAt) state.hex.startAt = m.hex.startAt; hex?.pause(false, m.hex); }
      if (state.phase === 'reveal' || state.phase === 'board') setAutoEnds(m.autoEndsAt ?? (auto.on ? now() + auto.sec * 1000 : 0));
      renderCtrl(); return;
    case 'auto': return onAuto(m);
    case 'cheer': lobby?.cheer(m.pid); return onCheer(m);
    case 'lv': return lobby?.move(m);
    case 'reveal':
      state.phase = 'reveal'; state.paused = false;
      if (m.ranking) state.ranking = m.ranking;
      if (m.teams) state.teams = m.teams;
      state.leader = m.leader || state.leader;
      state.qi = m.qi ?? state.qi;
      game.revealedLast = !!m.last;
      if (m.tile && state.tile) { tileRound = m.tile; setTileState(m.tile); }
      if (m.boss && state.boss) setBossState({ ...m.boss, eaten: m.boss.ate ? [...state.boss.eaten.filter(e => e.word !== m.boss.ate.word), m.boss.ate] : state.boss.eaten });
      if (m.bell && state.bell) {
        setBellState({ alive: m.bell.alive, start: m.bell.start || state.bell.start, over: !!m.bell.over, reviveNext: false, out: (m.results || []).filter(x => x.out).length });
        applyBellResults(m.results);
      }
      show('game');
      game.showReveal(m);
      setAutoEnds(m.last ? 0 : (m.autoEndsAt ?? (auto.on ? now() + auto.sec * 1000 : 0)));
      return renderCtrl();
    case 'board':
      if (state.hex) return onHexBoard(m);
      state.phase = 'board';
      state.ranking = m.ranking || state.ranking; state.teams = m.teams || state.teams;
      if (m.qi != null) state.qi = m.qi; if (m.total) state.total = m.total;
      game.stop();
      show('board');
      board.showBoard(m);
      setAutoEnds(m.autoEndsAt ?? (auto.on ? now() + auto.sec * 1000 : 0));
      return renderCtrl();
    case 'final':
      // 땅 없애기: 우승이 정해진 마지막 장면을 슬로모션으로 잠깐 보여 준 뒤 시상 화면
      if (state.hex && hex?.active && !m.__d && m.hex?.over !== 'all' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        hex.celebrate(1800); setTimeout(() => onMsg(Object.assign(m, { __d: 1 })), 1800); return;
      }
      state.phase = 'final'; setAutoEnds(0);
      state.ranking = m.ranking || state.ranking; state.teams = m.teams || state.teams;
      game.stop(); if (state.hex) game.setHex(true);   // 화면 전환이 끝날 때까지 문제 화면 요소가 비치지 않게
      if (race || raceP) dropRace();   // 시상식은 무대가 맡는다 (state.race 는 점수 단위 m 때문에 남겨 둠)
      if (tile || tileP) { if (m.tile) setTileState({ tl: m.tile.tl, pos: m.tile.pos }); dropTile(); }
      if (state.hex || hex || hexP) { if (m.hex) state.hex = { ...state.hex, ...m.hex, running: false }; dropHex(); }
      if (m.boss) { setBossState({ ...m.boss, ko: !!m.boss.win }); saveEaten(m.boss.eaten); }
      else setBossState(null);
      show('final');
      board.showFinal(m);
      showEarlyNote(m.early);
      return renderCtrl();
    case 'hexRound': state.hexRoundMsg = m; return tryHexBoard();
    case 'hexGo':
      if (!state.hex) return;
      clearTimeout(hexCdTimer);
      state.phase = 'hex'; state.paused = false; state.hex = { ...state.hex, running: true, startAt: m.startAt, tickMs: m.tickMs, durMs: m.durMs };
      hexLive(); show('game');
      if (hex) hex.go(m); else showHex('restore');
      playSfx('go'); bgm('game');
      return renderCtrl();
    case 'hexRoster':   // 늦게 들어온 친구가 선수로 들어옴
      if (state.hex && hex) { hex.roster(m); state.hex.start = m.start; if (m.alive != null) state.hex.alive = m.alive; }
      return;
    case 'hexTick':
      if (state.hex && hex) { hex.tick(m); if (m.alive != null) state.hex.alive = m.alive; }
      return;
    case 'tilePick': case 'tileMoved': case 'tileCollapse': case 'tileRevive': return onTileMsg(m);
    case 'academy':
      if (!m.ok) { toast(icon('key') + esc(m.msg || '선생님 로그인이 필요해요'), { cls: 'err', ms: 5000 }); if (/로그인/.test(m.msg || '')) setup?.teacherLost?.(); }
      return;
    case 'pointsAwarded': return showPointsAwarded(m);
    case 'revive': return onRevive(m);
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
  if (isleSent) send({ t: 'isle', on: true });   // 다시 연결된 방에도 알림
  state.ranking = m.ranking || [];
  state.teams = m.teams || [];
  setPlayers(m.players || []);
  // 설정: lobby 면 내 설정을 서버로, 아니면 서버 것 사용
  if (state.phase === 'lobby' && Date.now() - againAt < 3000) { renderCtrl(); return; }   // '한 번 더': 서버가 곧바로 새 판을 시작하니 대기실 설정을 보내지 않는다
  if (state.phase === 'lobby') {
    if (state.race || race) { state.race = null; dropRace(); }
    if (state.tile || tile) { state.tile = null; dropTile(); }
    if (state.hex || hex) { state.hex = null; dropHex(); }
    setBossState(null);
    const cfg = setup.buildConfig();
    setConfig({ ...cfg });
    if (noWords(cfg) || cfg.words.length || (cfg.grammar && cfg.grammar.length)) send({ t: 'setup', config: cfg });
    if (prevPhase === 'lobby' && (state.screen === 'setup' || state.screen === 'lobby')) { renderCtrl(); return; }
    show(ssGet('wr.host.screen', 'setup') === 'lobby' ? 'lobby' : 'setup');
    return;
  }
  setConfig(m.config || setup.buildConfig());
  if (m.bell && m.config?.style === 'bell') {
    state.bell = null;
    setBellState({ max: m.bell.max, alive: m.bell.alive, start: m.bell.start, reviveNext: !!m.bell.reviveNext, over: !!m.reveal?.bell?.over, out: (m.players || []).filter(p => p.out).length });
    syncBell();
  } else if (state.bell) { state.bell = null; st('setBell', null); }
  // 카트 레이스: 새로고침해도 점수(거리)로 트랙 자리를 다시 맞춘다
  if (m.config?.style === 'race') state.race = { lapLen: 40, laps: 3, ...(m.race || {}) };
  else if (state.race || race) { state.race = null; dropRace(); }
  // 사라지는 땅: 새로고침해도 칸·친구 자리를 서버 상태로 다시 맞춘다 (이동 시간 중이면 남은 시간 막대까지)
  if (m.config?.style === 'tile' && m.tile) {
    // 서버 hello 의 tile.round 는 정답 공개 중이면 '이번 라운드 객체', 아니면 숫자 (몇 번째 라운드)
    const rd = m.tile.round && typeof m.tile.round === 'object' ? m.tile.round : null;
    state.tile = null; tileRound = rd; setTileState({ ...m.tile, round: rd ? rd.round : m.tile.round });
  }
  else if (state.tile || tile) { state.tile = null; dropTile(); }
  // 땅 없애기: 새로고침해도 칸·친구 자리·남은 시간을 서버 hexState 로 다시 맞춘다
  if (m.config?.style === 'hexrun' && m.hex) { state.hex = { ...m.hex }; state.paused = !!(m.paused || m.hex.paused); }
  else if (state.hex || hex) { state.hex = null; dropHex(); }
  // 보스전: 새로고침해도 체력 막대·보스 상태(쓰러짐)를 다시 맞춘다
  if (m.boss && m.config?.style === 'boss') { state.boss = null; setBossState(m.boss); bossFx.show(state.boss); }
  else setBossState(null);
  if (m.config) { auto.on = !!m.config.auto; auto.sec = +m.config.autoSec || auto.sec; }
  if (m.question) { state.qi = m.question.qi ?? state.qi; state.total = m.question.total || state.total; }
  if (m.total) state.total = m.total;
  if (m.qi != null) state.qi = m.qi;
  if (m.reveal && m.reveal.qi != null) state.qi = m.reveal.qi;
  const leader = state.ranking.find(p => p.rank === 1);
  if (leader && state.ranking.some(p => p.score > 0) && !state.bell && !state.boss) st('setLeader', leader.pid);
  if (state.hex && (state.phase === 'countdown' || state.phase === 'hex')) {
    if (m.hex.running) state.phase = 'hex';
    show('game'); hexLive();
    const gEnd = m.countdown?.endsAt || m.hex.goAt;
    if (state.phase === 'countdown' && gEnd) hexCountdown(gEnd, m.hex.practiceUntil);
    showHex('restore');
  } else if (state.phase === 'question' || state.phase === 'countdown') {
    show('game');
    if (m.question) { game.showQuestion(m.question, { restore: true }); if (m.paused) { state.paused = true; game.onPaused(); } }
    else if (state.phase === 'countdown' && m.countdown?.endsAt) game.countdown(m.countdown.endsAt, { race: !!state.race, tile: !!state.tile });
    if (state.race) showRace();
    if (state.tile) showTile();
  } else if (state.hex && state.phase === 'board') {
    show('board'); board.showHexRound({ ranking: state.ranking }, null, { nextAt: m.autoEndsAt || 0 });
    setAutoEnds(m.autoEndsAt || 0);
  } else if ((state.phase === 'reveal' || state.phase === 'board') && state.boss && m.reveal) {
    show('game');
    game.showReveal(m.reveal, { restore: true });
    setAutoEnds(m.autoEndsAt || 0);
  } else if ((state.phase === 'reveal' || state.phase === 'board') && state.tile) {
    show('game');
    if (m.reveal) game.showReveal(m.reveal, { restore: true });
    setAutoEnds(m.autoEndsAt || 0);
    showTile();
  } else if ((state.phase === 'reveal' || state.phase === 'board') && state.race) {
    show('game');
    if (m.reveal) game.showReveal(m.reveal, { restore: true });
    setAutoEnds(m.autoEndsAt || 0);
    showRace();
  } else if (state.phase === 'reveal' || state.phase === 'board') {
    show('board');
    board.showBoard({ ranking: state.ranking, teams: state.teams }, { title: '지금 순위', sub: '다음을 누르면 계속해요' });
    setAutoEnds(m.autoEndsAt || 0);
  } else if (state.phase === 'final') {
    if (race || raceP) dropRace();
    if (tile || tileP) dropTile();
    const hw = state.hex ? (m.hex?.winners?.length ? m.hex.winners : (m.players || []).filter(p => !p.out).map(p => p.pid)) : null;
    if (state.hex && m.hex) state.hex = { ...state.hex, ...m.hex, running: false };
    if (hex || hexP) dropHex();
    show('final');
    // 서버가 결과 화면 새로고침용으로 win(퇴치) · played(푼 문제 수)를 준다 (예전 서버면 ko 로)
    const fb = state.boss ? { ...m.boss, win: !!(m.boss?.win ?? m.boss?.ko), played: m.boss?.played ?? ((state.qi | 0) + 1), eaten: m.boss?.eaten || [] } : undefined;
    if (fb && state.boss) state.boss.ko = fb.win;
    if (fb) saveEaten(fb.eaten);
    // 사라지는 땅: 새로고침 때는 서버가 우승자 목록을 따로 안 주니 '살아 있는' 친구들로 (final 메시지의 winners 와 같은 기준)
    const tw = state.tile ? (m.players || []).filter(p => !p.out).map(p => p.pid) : null;
    board.showFinal({ ranking: state.ranking, teams: state.teams, podium: m.podium, bell: m.bell?.winners ? { winners: m.bell.winners, start: m.bell.start } : undefined, boss: fb, tile: tw?.length ? { winners: tw, rounds: (state.qi | 0) + 1, start: state.tile?.start } : undefined, hex: hw?.length ? { winners: hw, start: state.hex?.start, ms: state.hex?.ms, durMs: state.hex?.durMs, over: state.hex?.over } : undefined }, { restore: true });
    showEarlyNote(m.early);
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
  if (sfxMod) {
    sfx = sfxMod;
    // 저장된 소리 설정 (shared/sfx.js 가 wr.sfx.* 로 직접 기억하니, 그게 없을 때만 빔 쪽 기억으로 채운다)
    try {
      const hasOwn = (() => { try { return localStorage.getItem('wr.sfx.vol') != null; } catch { return false; } })();
      if (!hasOwn) { const v = lsGet('wr.host.vol', null); if (typeof v === 'number') sfx.setVolume?.(v); if (lsGet('wr.host.muted', false)) sfx.setMuted?.(true); }
      sfx.onChange?.(() => { syncVol(); renderCtrlMute(); });
    } catch {}
    syncVol(); renderCtrlMute();
  }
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
  bossFx = createBoss(frame, ctx);
  intro = createIntro(frame, ctx);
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
    st('setMode', state.screen === 'final' ? (state.boss ? 'game' : 'podium') : (state.screen === 'setup' || state.screen === 'lobby') ? 'lobby' : 'game');
    if (state.leader && !state.bell && !state.boss) st('setLeader', state.leader);
    board.stageReady?.();
    if (state.bell && state.phase !== 'lobby') syncBell();
    if (race?.active || (isleSent && state.screen === 'lobby')) st('pause', true);
  }
}

boot();
