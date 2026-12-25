// hexrun.js — 땅 없애기 빔 화면: 공용 3D 장면(shared/hexscene.js) 위에 HUD·서버 메시지 연결·시계만 얹은 얇은 껍데기 [3D]
// 장면(타일·캐릭터·파편·이름표·카메라 자동맞춤)은 hexscene.js 가 맡는다. 폰(chase)도 같은 모듈을 쓴다.
// 규칙·메시지: docs/TILE-ACTION-SPEC.md · HEXRUN-PROTOCOL.md. 글씨 모양은 hexrun.css (1920×1080 설계 틀).
import { icon } from './ic.js';
import { createHexScene } from '../shared/hexscene.js';
import { TEAM_COLORS, TEAM_NAMES } from '../shared/protocol.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const nowMs = () => performance.now();

export async function createHexrun(container, opts = {}) {
  const bgmFn = opts.bgm || (() => { });
  const srvNow = opts.now || (() => Date.now());
  try { await Promise.race([document.fonts.load('80px Ssurround'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { }

  // 서버가 알려 준 판 정보 중 HUD 가 쓰는 것 (장면에 필요한 것은 장면이 따로 받는다)
  const H = { startAt: 0, durMs: 90000, start: 0, alive: 0, over: null, running: false, paused: false, pausedAt: 0, practiceUntil: 0, level: 'normal', round: 1, rounds: 1, team: null };
  const MAP_NAME = { full: '기본', donut: '도넛', isle: '징검다리' };
  const LEVEL_NAME = { easy: '쉬움', normal: '보통', hard: '어려움' };
  let practiceLeft = -1;
  let hudKey = '', sideKey = '', hudT = 0, tmText = '';
  const sc = createHexScene(container, {
    mode: 'host', quality: 3, frame: { w: 1920, h: 1080 }, tags: 'all', autoQuality: opts.quality !== 'high', sfx: opts.sfx,
    onEvent(type, d) {
      if (type === 'out') { sideKey = hudKey = ''; bgmCheck(); }
      else if (type === 'layerSunk' && !d.instant) banner(`${icon('stack-2')}${d.layer === 0 && sc.info().L > 1 ? '맨 위' : (d.layer + 1) + '층'}이 모두 사라졌어요!`);
      else if (type === 'season') hudKey = '';
      else if (type === 'star' && H.running) banner(`${icon('alert-triangle')}별똥별이 떨어져요! 빨간 원을 피해요`, 2600);
    },
    onFrame() { hud(); },
  });
  const ov = sc.overlay;
  sc.setTeamColors(TEAM_COLORS);   // 팀전: 이름표 테두리를 팀 색으로 (players[].team)
  const vig = document.createElement('div'); vig.className = 'hx-vig'; sc.root.appendChild(vig);   // 마지막 몇 명: 화면 가장자리 맥박
  let tense = false;

  /* ================= 화면 위 글씨 (HUD) ================= */
  const hudEl = document.createElement('div'); hudEl.className = 'hx-hud'; ov.appendChild(hudEl);
  hudEl.innerHTML = `
    <div class="hx-chips">
      <div class="hx-chip al">${icon('users')}<small>살아 있어요</small><b id="hxAl">0</b><i id="hxSt">/ 0명</i></div>
      <div class="hx-chip tm" id="hxTmChip">${icon('clock')}<small>남은 시간</small><b id="hxTm">0:00</b></div>
      <div class="hx-chip lv" id="hxLv"></div>
    </div>
    <div class="hx-teams" id="hxTeams"></div>`;
  const practiceEl = document.createElement('div'); practiceEl.className = 'hx-practice'; practiceEl.hidden = true;
  practiceEl.innerHTML = `<b>연습 중</b><span>조이스틱으로 달리고 점프로 뛰어요</span><em id="hxPr">10</em>`; ov.appendChild(practiceEl);
  const elPr = practiceEl.querySelector('#hxPr');
  const layersEl = document.createElement('div'); layersEl.className = 'hx-layers'; ov.appendChild(layersEl);
  const sideEl = document.createElement('div'); sideEl.className = 'hx-side off'; ov.appendChild(sideEl);
  const toastEl = document.createElement('div'); toastEl.className = 'hx-toasts'; ov.appendChild(toastEl);
  const bannerEl = document.createElement('div'); bannerEl.className = 'hx-banner'; ov.appendChild(bannerEl);
  const pauseEl = document.createElement('div'); pauseEl.className = 'hx-paused'; pauseEl.hidden = true;
  pauseEl.innerHTML = `<div>${icon('player-pause')}잠깐 멈췄어요</div><small>선생님이 다시 시작하면 계속해요</small>`; ov.appendChild(pauseEl);
  const $h = id => hudEl.querySelector('#' + id);
  const elTeams = $h('hxTeams'), elLv = $h('hxLv'), elAl = $h('hxAl'), elSt = $h('hxSt'), elTm = $h('hxTm'), elTmChip = $h('hxTmChip');
  function remainMs() {
    if (!H.startAt) return H.durMs;
    const now = H.paused && H.pausedAt ? H.pausedAt : srvNow();
    return clamp(H.startAt + H.durMs - now, 0, H.durMs);
  }
  const fmt = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
  const layerName = (l, L) => l === 0 && L > 1 ? '맨 위' : (l + 1) + '층';
  // 연습 안내 띠: 출발 전 연습 시간(practiceUntil)까지 남은 초를 크게. 끝나면 소리를 다시 켠다
  function practiceTick() {
    if (!H.practiceUntil || H.running) { if (practiceLeft !== -1) { practiceLeft = -1; practiceEl.hidden = true; sc.setQuiet(false); } return; }
    const left = Math.ceil((H.practiceUntil - srvNow()) / 1000);
    if (left === practiceLeft) return; practiceLeft = left;
    if (left > 0) { practiceEl.hidden = false; elPr.textContent = left; sc.setQuiet(true); }
    else { practiceEl.hidden = true; sc.setQuiet(false); }
  }
  // 마지막 5명 이하: 가장자리 붉은 맥박 + 카메라 접근 (우승이 가까워질수록 긴장)
  function tensionTick() {
    const a = H.alive, on = H.running && !H.paused && !H.over && H.start >= 3 && a >= 1 && a <= 5 && a < H.start;
    if (on === tense) return; tense = on; vig.classList.toggle('on', on); sc.setTension(on);
  }
  function hud(force) {
    practiceTick();
    tensionTick();
    const rem = remainMs(), tt = fmt(rem);
    if (tt !== tmText) { tmText = tt; elTm.textContent = tt; elTmChip.classList.toggle('last', H.running && rem <= 10000 && rem > 0); }
    if (!force && nowMs() - hudT < 200) return; hudT = nowMs();
    const I = sc.info(); if (!I.L) return;
    const tm = H.team && H.team.count > 1 ? H.team : null, tkey = tm ? Array.from({ length: tm.count }, (_, t) => tm.alive?.[t] ?? 0).join(',') : '';
    const key = [tkey, H.round, H.rounds, I.alive, H.start, I.perLayer.map(p => p.left + ':' + p.ppl).join('|'), I.winter, I.top, I.outs.join(',')].join('/');
    if (key === hudKey) return; hudKey = key;
    elLv.innerHTML = `<small>${H.rounds > 1 ? `${H.round}/${H.rounds}판 · ` : ''}${LEVEL_NAME[H.level] || '보통'}${H.map && H.map !== 'full' ? ` · ${MAP_NAME[H.map] || ''}` : ''} · ${Math.round(H.durMs / 1000)}초</small>`;
    elTeams.innerHTML = tm ? Array.from({ length: tm.count }, (_, t) => { const n = tm.alive?.[t] ?? 0; return `<span class="hx-tm ${n ? '' : 'dead'}" style="--tc:${TEAM_COLORS[t]}"><i></i>${(TEAM_NAMES[t] || '').replace('팀', '')}<b>${n}</b></span>`; }).join('') : '';
    elAl.textContent = I.alive; elSt.textContent = '/ ' + (H.start || I.alive) + '명';
    layersEl.innerHTML = `<div class="hx-lh">${icon('stack-2')}가장 높은 층 <b>${I.top < 0 ? '-' : layerName(I.top, I.L)}</b></div>` +
      I.perLayer.map((p, l) => `<div class="hx-ly ${p.left ? '' : 'gone'} ${p.ppl ? 'on' : ''} ${l === I.top ? 'hi' : ''}"><i style="--c:${I.pal[Math.min(l, 3)]}"></i><b>${layerName(l, I.L)}</b><span>${p.ppl ? `<em>${p.ppl}</em>명` : ''}</span><small>${p.left ? p.left + '칸' : '사라짐'}</small></div>`).join('');
    // 오른쪽 아래: 탈락해서 구경 중인 친구들 (회색)
    const skey = I.outs.join(',');
    if (skey !== sideKey) {
      sideKey = skey;
      if (!I.outs.length) sideEl.classList.add('off');
      else {
        const max = I.outs.length > 18 ? 14 : 18;
        sideEl.classList.remove('off');
        sideEl.innerHTML = `<div class="hs-h">${icon('mood-sad')}구경 중<b>${I.outs.length}</b>명</div><div class="hs-l">${I.outs.slice(0, max).map(pid => `<span>${esc(sc.nameOf(pid))}</span>`).join('')}${I.outs.length > max ? `<span class="more">외 ${I.outs.length - max}명</span>` : ''}</div>`;
      }
    }
  }
  function banner(html, ms = 2200) {
    const d = document.createElement('div'); d.className = 'hx-bn'; d.innerHTML = html; bannerEl.innerHTML = ''; bannerEl.appendChild(d); setTimeout(() => d.remove(), ms);
  }
  function bgmCheck() { const a = sc.info().alive; if ((a <= 5 && a < H.start) || (H.start >= 6 && a <= H.start * .25)) bgmFn('climax'); }   // 마지막 5명 이하: 빠른 BGM

  /* ================= 서버 소식 → 장면 ================= */
  // 서버 hexState(countdown · hello) 를 받아 판·친구 자리를 맞춘다
  function applyHex(hx) {
    if (!hx) return;
    for (const kk of ['startAt', 'durMs', 'start', 'alive', 'over', 'level', 'round', 'rounds', 'map']) if (hx[kk] !== undefined) H[kk] = hx[kk];
    if (hx.team) H.team = { ...hx.team }; else if (hx.team === undefined && hx.radii) H.team = null;
    H.practiceUntil = hx.practiceUntil > 0 ? hx.practiceUntil : 0; practiceLeft = -2;
    sc.setTiming(hx); sc.setPhysics(hx.mv);
    if (hx.roster) sc.setRoster(hx.roster);
    if (!H.start && hx.roster) H.start = hx.roster.length;
    if (hx.radii) sc.setBoard(hx.radii, hx.tl);
    sc.placeRows(hx.pl, hx.tick || 0);
    if (hx.radii) sc.setFx(hx.fx, hx.tick || 0);
  }
  function countdown(hx) {
    applyHex(hx); H.running = false; H.paused = false; pauseEl.hidden = true;
    sc.setRunning(false); sc.setPaused(false); sc.setLive(H.practiceUntil > 0); sc.popIn(); sc.introCamera(); hudKey = sideKey = ''; hud(true);
  }
  function go(m) {
    if (m) { for (const kk of ['startAt', 'durMs']) if (m[kk] !== undefined) H[kk] = m[kk]; sc.setTiming(m); }
    H.running = true; H.paused = false; H.practiceUntil = 0; pauseEl.hidden = true; sc.rebase(); sc.setRunning(true); hud(true);
    if (H.map && H.map !== 'full') banner(`${icon('stack-2')}${MAP_NAME[H.map]} 맵`, 1800);
  }
  // 새로고침 복원: 서버 hexState 로 칸·친구 자리를 다시 맞춘다
  function restore(hx, { paused = false } = {}) {
    applyHex(hx);
    H.running = !!hx?.running; H.paused = !!(paused || hx?.paused); H.pausedAt = H.paused ? srvNow() : 0; pauseEl.hidden = !H.paused;
    sc.setRunning(H.running); if (!H.running) sc.setLive(H.practiceUntil > 0); sc.setPaused(H.paused); sc.settleSink(); sc.snapCamera(); hudKey = sideKey = ''; hud(true);
  }

  /* ================= 밖으로 ================= */
  const api = {
    get active() { return sc.active; },
    get running() { return H.running; },
    setPlayers(list = []) { sc.setPlayers(list); sideKey = hudKey = ''; },
    prepare() { return sc.prepare(); },
    show() { sc.start(); hud(true); },
    hide() { sc.stop(); },
    countdown, go, restore,
    roster(m) { if (m.roster) sc.setRoster(m.roster); if (m.start) H.start = m.start; if (m.alive != null) H.alive = m.alive; if (m.team && H.team) H.team.of = m.team.of; sideKey = hudKey = ''; },
    tick(m) { sc.applyTick(m); if (m && m.alive != null) H.alive = m.alive; if (m && m.ta && H.team) H.team.alive = m.ta; },
    pause(on, hx) {
      if (on) { if (!H.paused) { H.paused = true; H.pausedAt = srvNow(); } pauseEl.hidden = false; sc.setPaused(true); }
      else { H.paused = false; H.pausedAt = 0; if (hx?.startAt) H.startAt = hx.startAt; pauseEl.hidden = true; sc.setPaused(false); }
      hud(true);
    },
    popEmote: (i, kind) => sc.popEmote(i, kind),
    // 우승 확정: 마지막 상태를 슬로모션으로 잠깐 보여 준다 (host.js 가 그만큼 뒤에 시상 화면을 띄움)
    celebrate(ms = 1800) { vig.classList.remove('on'); sc.setTension(false); sc.slowFor(ms, .3); sc.shake(.15); },
    screenPos: pid => sc.screenPos(pid),
    stats: () => sc.stats(),
    resetStats: () => sc.resetStats(),
    _dbg: sc._dbg,
    dispose() { sc.dispose(); },
    scene: sc, renderer: sc.renderer, cam: sc.cam,
  };
  return api;
}
