// 땅 없애기 (폰): 조이스틱 · 점프 · 내 주변 미니맵 · 즉시 반응(예측) · 관전/최종 문구
// 규칙·메시지: docs/TILE-ACTION-SPEC.md, docs/HEXRUN-PROTOCOL.md. play.js 는 S.style === 'hexrun' 일 때만 여기를 부른다.
// 이동 물리는 서버와 같은 /shared/hexmove.js — 폰이 매 프레임 같은 계산으로 내 캐릭터를 먼저 움직이고, 서버 위치(100ms마다)가 오면 부드럽게 맞춘다.
// 그림은 캔버스 한 장(타일 수십 개 + 점 몇 개)이라 오래된 폰에서도 가볍다.
import { stackBoard, hexXY } from '/shared/hex.js';
import { MV, newBody, stepBody, xyToHex, clampInput } from '/shared/hexmove.js';
import { cachedAvatar, colorHex } from './avatar.js';

// ------------------------------------------------------------------ 층 색 (위 분홍 → 파랑 → 주황 → 보라, 파스텔 캔디)
const LAYER = [
  { n: '분홍', face: '#FFA6C6', side: '#E4689A', hi: '#FFD9E7', ink: '#C23C70' },
  { n: '파랑', face: '#86A9F8', side: '#5679D8', hi: '#CFDEFF', ink: '#2F55B8' },
  { n: '주황', face: '#FFC27D', side: '#E8923A', hi: '#FFE5C2', ink: '#A55B0E' },
  { n: '보라', face: '#C6B2FF', side: '#8F72E4', hi: '#E9E1FF', ink: '#6446C2' },
];
const look = (i) => LAYER[Math.max(0, Math.min(LAYER.length - 1, i | 0))];
const NAVY = '#23305E';
const SKY = '#8FE3FF', SKY_SIDE = '#55B9E6';   // 밟힌 칸(하늘색)
const FRIEND_C = ['#FF9CBB', '#8EDB75', '#72B8FF', '#FFB35C', '#A99BFF', '#5FD3BE', '#FFD85A'];

const VIEW_W = 19;        // 지도 가로로 보이는 평면 단위 (육각 칸 약 5.5칸 폭 반지름)
const VIEW_H_MIN = 13;    // 세로는 적어도 이만큼
const GAIN = 0.3;         // 서버 위치와 어긋났을 때 한 번(100ms)에 끌어당기는 비율
const SNAP = 1.2;         // 이 이상 어긋나면 순간 이동
const SEND_GAP = 70;      // 입력 전송 최소 간격(ms) → 최대 약 14회/초

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s));
// 뾰족한 육각형(pointy-top) 꼭짓점 단위값
const HX = Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 180) * (60 * k - 90); return [Math.cos(a), Math.sin(a)]; });

/**
 * ctx: { S, $, send, snd, hap, now(서버 시각 ms), esc, icon, toast, confetti, reduced }
 */
export function createHexrun(ctx) {
  const { S, $, send, snd, hap, now, icon, reduced } = ctx;

  // ---------------------------------------------------------------- 상태
  const H = {
    ready: false, key: '', sb: null, cx: null, cy: null, st: null, stepAt: null, mine: null,
    roster: [], me: -1, out: false, lastedMs: 0, joinedLate: false,
    alive: 0, start: 0, durMs: 90000, tickMs: 50, stepMs: 800, fallMs: 520, startAt: 0, running: false, over: null,
    ms: 0, msAt: 0,
    layer: 0, b: newBody(), fall: null, hist: [], age: 0.04, L: 0.14,
    stat: { n: 0, sum: 0, max: 0, snaps: 0 }, others: new Map(), squash: 0, air: false, cam: { x: 0, y: 0 }, camSnap: true, ringP: 0,
  };
  S.hex = H;
  try { if (/[?&]dbg\b/.test(location.search)) window.__hexDbg = H; H.r3 = null; } catch { /* 점검용 */ }
  let clk = 0;                                       // 판 안의 내 시계(ms). 멈춤 중에는 가지 않는다
  let raf = 0, lastTs = 0, mounted = false, wasPaused = false, unconfAt = 0, msgTimer = 0, hintAt = 0;
  const E = {};                                      // 자주 쓰는 요소
  const unconf = new Set();                          // 내가 먼저 밟았다고 표시했지만 서버가 아직 확인하지 않은 칸
  const IN = { x: 0, y: 0, rx: 0, ry: 0, j: 0, sx: null, sy: null, sj: null, lastSend: 0, timer: 0, kx: 0, ky: 0 };   // 입력 (x,y: -100~100 정수)
  const ST = { pid: null, ox: 0, oy: 0, R: 56 };     // 조이스틱 손가락
  const cache = { note: '', floor: '', alive: '', time: '', cd: -1, ready: null, urgent: null, spec: '' };
  let avImg = null, avSig = '';
  const R3 = { ready: false, loading: false, failed: false, off: false, on: false, camA: -Math.PI / 2, camY: undefined, q: 3, qT0: 0, qSum: 0, qN: 0, qGood: 0, rad: 11, dustN: 14, friendN: 8, dpr: 1.5, fps: 0 };

  const myId = () => (H.sb ? cellOf(H.layer, H.b.x, H.b.y) : -1);
  function cellOf(layer, x, y) { const h = xyToHex(x, y); return H.sb.at(layer, h.q, h.r); }
  const spectator = () => H.me < 0 || H.out;
  const canPlay = () => H.ready && H.running && !S.paused && !spectator() && S.screen === 's-hex';
  const elapsedMs = () => clamp(H.ms + (H.running && !S.paused ? performance.now() - H.msAt : 0), 0, H.durMs);

  // ---------------------------------------------------------------- 판 정보 받기
  function buildBoard(radii) {
    H.sb = stackBoard(radii);
    H.key = radii.join(',');
    const n = H.sb.n;
    H.cx = new Float32Array(n); H.cy = new Float32Array(n);
    for (const c of H.sb.cells) { const p = hexXY(c.q, c.r, 1); H.cx[c.id] = p.x; H.cy[c.id] = p.y; }
    H.st = new Uint8Array(n); H.stepAt = new Float64Array(n).fill(-1); H.mine = new Uint8Array(n);
    unconf.clear();
  }

  function applyTl(str) {
    if (!H.st || typeof str !== 'string') return;
    for (let id = 0; id < H.st.length; id++) {
      const c = str.charCodeAt(id) - 48;
      const v = c === 1 || c === 2 ? c : 0;
      if (v === 1 && H.st[id] !== 1) H.stepAt[id] = clk - 300;   // 언제 밟혔는지 모름 → 곧 사라지는 중으로 보여 준다
      H.st[id] = v;
      if (v !== 1) H.mine[id] = 0;
    }
    unconf.clear();
  }

  /** welcome / countdown / hello 의 hex 블록 (모양이 조금 달라서 있는 것만 읽는다) */
  function take(b) {
    if (!b || !Array.isArray(b.radii)) return;
    if (b.radii.join(',') !== H.key) buildBoard(b.radii);
    if (b.tickMs) H.tickMs = b.tickMs;
    if (b.stepMs) H.stepMs = b.stepMs;
    if (b.fallMs) H.fallMs = b.fallMs;
    if (b.durMs) H.durMs = b.durMs;
    if (typeof b.startAt === 'number') H.startAt = b.startAt;
    if (typeof b.alive === 'number') H.alive = b.alive;
    if (typeof b.start === 'number') H.start = b.start;
    H.over = b.over || null;
    H.running = !!b.running;
    if (typeof b.ms === 'number') { H.ms = b.ms; H.msAt = performance.now(); }
    if (Array.isArray(b.roster)) H.roster = b.roster.slice();
    if (b.you && typeof b.you === 'object') { H.me = b.you.i ?? -1; H.out = !!b.you.out; }
    else if (S.pid != null && H.roster.length) { H.me = H.roster.indexOf(S.pid); H.out = false; }
    H.joinedLate = H.me < 0;
    if (H.me < 0) H.out = true;
    if (typeof b.tl === 'string') applyTl(b.tl);
    H.ready = true;
    if (Array.isArray(b.pl)) takePlayers(b.pl, true);
    if (H.out && H.me >= 0 && !H.lastedMs) H.lastedMs = H.ms;
    cache.spec = '';
  }

  /** 새 판 (카운트다운): 지난 판 기록을 지운다 */
  function reset() {
    stop();
    Object.assign(H, { ready: false, key: '', sb: null, roster: [], me: -1, out: false, lastedMs: 0, joinedLate: false, running: false, over: null, fall: null, hist: [], others: new Map(), squash: 0, air: false, camSnap: true, ms: 0 });
    H.b = newBody();
    unconf.clear();
    IN.j = 0; IN.sx = IN.sy = IN.sj = null;
    cache.spec = '';
  }

  // ---------------------------------------------------------------- 서버 위치 받기
  function takePlayers(pl, hard) {
    const seen = new Set();
    for (const q of pl) {
      const i = q[0];
      seen.add(i);
      if (i === H.me) { serverMe(q, hard); continue; }
      if (q[4] === 3) { H.others.delete(i); continue; }
      const o = H.others.get(i);
      const v = { x: q[1] / 100, y: q[2] / 100, layer: q[3], mode: q[4], prog: q[5] / 100, vx: q[6] / 100, vy: q[7] / 100, at: clk };
      if (o) { Object.assign(o, v); if (o.layer !== o.dl) { o.dx = v.x; o.dy = v.y; o.dl = v.layer; } }
      else H.others.set(i, { ...v, dx: v.x, dy: v.y, dl: v.layer });
    }
  }

  function histAt(t) {
    const h = H.hist;
    for (let k = h.length - 1; k >= 0; k--) {
      if (h[k].t <= t) {
        const a = h[k], c = h[k + 1];
        if (!c) return a;
        const f = clamp((t - a.t) / Math.max(1, c.t - a.t), 0, 1);
        return { x: a.x + (c.x - a.x) * f, y: a.y + (c.y - a.y) * f };
      }
    }
    return null;
  }

  function snap(layer, x, y, vx, vy) {
    if (layer !== H.layer) { H.layer = layer; H.camSnap = true; }
    const b = H.b;
    b.x = x; b.y = y; b.vx = vx || 0; b.vy = vy || 0;
    H.hist.length = 0;
  }

  function startFall(layer, x, y, prog, prov) {
    const had = H.fall && H.fall.fx;
    H.fall = { from: layer, t0: clk, prov: !!prov, srv: prog || 0, at: clk, fx: true };
    const b = H.b;
    if (!prov) { b.x = x; b.y = y; if (layer !== H.layer) { H.layer = layer; H.camSnap = true; } }
    b.vx = b.vy = 0; b.jt = 0; H.hist.length = 0;
    if (!had) {
      snd('fall'); hap('lost');
      say('으아~!', 900, 'fall');
    }
  }

  function land(layer, x, y) {
    H.fall = null;
    const b = H.b;
    const moved = layer !== H.layer;
    H.layer = layer;
    b.x = x; b.y = y; b.vx = b.vy = 0; b.jt = 0; b.jbuf = 0;
    H.hist.length = 0;
    H.squash = 1; H.camSnap = true;
    snd('land'); hap('tap');
    if (moved) say(`${look(layer).n}층!`, 900, 'land');
  }

  function goOut(quiet) {
    if (H.out) return;
    H.out = true; H.fall = null; H.lastedMs = H.ms;
    releaseAll(false);
    if (!quiet) { snd('out'); hap('out'); }
    cache.spec = '';
    paintSpec();
  }

  function serverMe(q, hard) {
    const [, x100, y100, layer, mode, prog, vx100, vy100] = q;
    const sx = x100 / 100, sy = y100 / 100, svx = vx100 / 100, svy = vy100 / 100;
    if (mode === 3) { goOut(hard); return; }
    if (mode === 2) {   // 서버가 '추락 중' → 서버 값이 우선
      if (!H.fall || H.fall.prov) startFall(layer, sx, sy, prog / 100, false);
      else { H.fall.srv = prog / 100; H.fall.at = clk; }
      return;
    }
    if (H.fall) {       // 달림/공중으로 돌아옴 = 착지 (또는 임시 추락이 서버와 달랐음)
      if (H.fall.prov && clk - H.fall.t0 < 350) return;   // 서버가 아직 모르는 중
      land(layer, sx, sy);
      return;
    }
    if (hard || layer !== H.layer) { snap(layer, sx, sy, svx, svy); return; }
    // 서버 위치는 왕복 시간만큼 늦다: 그만큼 전의 내 위치와 비교한다
    const hp = histAt(performance.now() - H.L * 1000) || { x: H.b.x, y: H.b.y };
    const ex = sx - hp.x, ey = sy - hp.y, e = Math.hypot(ex, ey);
    const sd = H.stat; sd.n++; sd.sum += e; sd.max = Math.max(sd.max, e);   // 점검용 통계
    if (e > SNAP) { sd.snaps++; snap(layer, sx + svx * H.L, sy + svy * H.L, svx, svy); return; }   // 순간 이동
    H.b.x += ex * GAIN; H.b.y += ey * GAIN;
  }

  /** 서버 틱(100ms마다): 칸 상태 · 위치 · 사건 */
  function tick(m) {
    if (!H.ready || !H.sb) return;
    const tp = performance.now();
    if (typeof m.ms === 'number') { H.ms = m.ms; H.msAt = tp; }
    if (typeof m.alive === 'number') H.alive = m.alive;
    // 서버에서 보낸 지 얼마나 지났나 → 왕복 시간 추정 (내 입력도 그만큼 늦게 서버에 닿는다)
    if (H.startAt && typeof m.k === 'number') {
      const a = (now() - (H.startAt + m.k * H.tickMs)) / 1000;
      if (a > -0.3 && a < 1.5) { H.age = H.age * 0.8 + clamp(a, 0, 0.5) * 0.2; H.L = clamp(2 * (H.age + 0.03), 0.06, 0.5); }
    }
    const ageMs = H.age * 1000 + 30;
    const st = H.st;
    for (const id of m.s || []) { if (st[id] === 0) { st[id] = 1; H.stepAt[id] = clk - ageMs; } H.mine[id] = 0; unconf.delete(id); }
    let near = false;
    for (const id of m.g || []) {
      if (st[id] === 2) continue;
      st[id] = 2; H.mine[id] = 0; unconf.delete(id);
      if (H.sb.cells[id].layer === H.layer && Math.hypot(H.cx[id] - H.b.x, H.cy[id] - H.b.y) < 4.5) near = true;
    }
    if (near && !spectator()) snd('crack', { vol: 0.5 });
    if (Array.isArray(m.p)) takePlayers(m.p, false);
    cache.alive = '';
  }

  // ---------------------------------------------------------------- 입력 보내기 (변화가 있을 때만, 70ms 이상 간격, 마지막 값은 반드시)
  function doSend() {
    IN.timer = 0;
    const x = clamp(Math.round(IN.x), -100, 100), y = clamp(Math.round(IN.y), -100, 100), j = IN.j;
    if (x === IN.sx && y === IN.sy && j === IN.sj) return;
    IN.sx = x; IN.sy = y; IN.sj = j; IN.lastSend = performance.now();
    send({ t: 'in', x, y, j });
  }
  function flush(gap = SEND_GAP) {
    if (!H.ready || !H.running) return;
    const x = Math.round(IN.x), y = Math.round(IN.y);
    if (x === IN.sx && y === IN.sy && IN.j === IN.sj) return;
    const wait = gap - (performance.now() - IN.lastSend);
    if (wait <= 0) doSend();
    else if (!IN.timer || gap < SEND_GAP) { clearTimeout(IN.timer); IN.timer = setTimeout(doSend, wait); }
  }
  /** 손을 떼거나 화면이 숨으면: 조이스틱 0 (서버에도 한 번 알림) */
  function releaseAll(sendZero, direct) {
    if (ST.pid != null) { try { E.stickZone.releasePointerCapture(ST.pid); } catch { /* */ } }
    ST.pid = null;
    IN.kx = IN.ky = 0; IN.rx = IN.ry = 0;
    IN.x = IN.y = 0;
    if (E.stickZone) { E.stickZone.classList.remove('on'); placeBase(null); moveKnob(0, 0); }
    if (E.jumpZone) E.jumpZone.classList.remove('down');
    clearTimeout(IN.timer); IN.timer = 0;
    if (!sendZero || !H.ready) return;
    if (direct) { if (IN.sx !== 0 || IN.sy !== 0) { IN.sx = 0; IN.sy = 0; IN.sj = IN.j; IN.lastSend = performance.now(); send({ t: 'in', x: 0, y: 0, j: IN.j }); } }
    else if (H.running && (IN.sx !== 0 || IN.sy !== 0)) flush(40);   // 손가락을 뗌: 0 을 반드시 한 번 (직전 전송과 40ms 이상 떼어서)
  }
  /** 조이스틱(화면 기준: 위 = 카메라가 보는 쪽) → 월드 좌표로 바꿔 입력에 반영 (3D 뷰가 아니면 화면 위 = 월드 -y) */
  function setStick(rx, ry) { IN.rx = rx; IN.ry = ry; applyInput(); }
  function applyInput() {
    const f = camFwd(), rx = IN.rx || 0, ry = IN.ry || 0;
    IN.x = -f.y * rx - f.x * ry; IN.y = f.x * rx - f.y * ry;
    flush();
  }
  function pressJump() {
    if (!canPlay()) return;
    IN.j++;
    H.b.jbuf = MV.JBUF;          // 서버와 똑같이: 누르면 0.25초 동안 기억
    if (E.jumpBtn) { E.jumpBtn.classList.remove('hit'); void E.jumpBtn.offsetWidth; E.jumpBtn.classList.add('hit'); }
    if (H.b.jcd > MV.JBUF) hap('tick');   // 아직 쿨타임 (이번 누름은 안 먹힘)
    flush(40);                          // 점프는 거의 바로 (직전 전송과 40ms 이상만 띄운다)
  }

  // ---------------------------------------------------------------- 화면 틀 (처음 한 번)
  function mount() {
    if (mounted) return;
    mounted = true;
    const box = $('s-hex');
    box.innerHTML = `
<header class="hx-top">
  <span class="hx-floor" id="hxFloor"></span>
  <span class="hx-chip hx-alive">${icon('users')}<b class="num" id="hxAlive"></b></span>
  <span class="hx-chip hx-time"><b class="num display" id="hxTime"></b></span>
</header>
<div class="hx-mapwrap" id="hxMapWrap">
  <div class="hx-note" id="hxNote" hidden></div>
  <div class="hx-card" id="hxCard"><canvas id="hxMap" aria-label="내 주변 지도"></canvas><div class="hx-msg" id="hxMsg"></div></div>
  <div class="hx-spec card" id="hxSpec" hidden></div>
</div>
<div class="hx-pad" id="hxPad">
  <div class="hx-stick" id="hxStick"><div class="hx-base" id="hxBase"><i class="hx-knob" id="hxKnob"></i></div><span class="hx-hint">여기를 눌러 움직여요</span></div>
  <div class="hx-jumpz" id="hxJumpZ"><button class="hx-jump" id="hxJump" type="button" aria-label="점프"><span class="hx-cd"></span><span class="hx-jl">${icon('arrow-big-up', '', 2.6)}<b class="display">점프</b></span></button></div>
</div>`;
    for (const id of ['hxFloor', 'hxNote', 'hxAlive', 'hxTime', 'hxMapWrap', 'hxCard', 'hxMap', 'hxMsg', 'hxSpec', 'hxPad', 'hxStick', 'hxBase', 'hxKnob', 'hxJumpZ', 'hxJump']) E[id] = $(id);
    E.stickZone = E.hxStick; E.jumpZone = E.hxJumpZ; E.jumpBtn = E.hxJump; E.g = E.hxMap.getContext('2d'); E.U = 18; E.w = 300; E.h = 300; E.dpr = 1;
    bindControls();
    if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(E.hxCard);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && H.ready) releaseAll(true, true); });
    window.addEventListener('pagehide', () => { if (H.ready) releaseAll(true, true); });
    window.addEventListener('blur', () => { if (H.ready && S.screen === 's-hex') releaseAll(true, true); });
  }

  function resize() {
    if (!mounted || !E.hxCard) return;
    const r = E.hxCard.getBoundingClientRect();
    const w = Math.max(80, Math.round(r.width)), h = Math.max(80, Math.round(r.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === E.w && h === E.h && dpr === E.dpr) return;
    E.w = w; E.h = h; E.dpr = dpr;
    E.hxMap.width = Math.round(w * dpr); E.hxMap.height = Math.round(h * dpr);
    E.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    E.U = Math.min(w / VIEW_W, h / VIEW_H_MIN);
    // 조이스틱 반지름: 영역에 맞게
    const z = E.stickZone.getBoundingClientRect();
    ST.R = clamp(Math.min(z.width, z.height) * 0.3, 38, 66);
    E.stickZone.style.setProperty('--hxr', ST.R + 'px');
    resize3d();
  }

  // ---------------------------------------------------------------- 조이스틱 · 점프 · 키보드
  function placeBase(pt) {
    const z = E.stickZone, r = z.getBoundingClientRect();
    // 손가락이 없을 때는 영역 아래쪽 가운데에 흐리게
    const x = pt ? pt.x - r.left : r.width * 0.5, y = pt ? pt.y - r.top : (R3.on ? r.height - ST.R - 56 : r.height * 0.56);
    E.hxBase.style.left = x + 'px'; E.hxBase.style.top = y + 'px';
  }
  function moveKnob(dx, dy) { E.hxKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`; }

  function bindControls() {
    const z = E.stickZone;
    const guard = (e) => e.preventDefault();
    for (const el of [E.hxPad, E.hxCard]) { el.addEventListener('contextmenu', guard); el.addEventListener('touchstart', guard, { passive: false }); el.addEventListener('touchmove', guard, { passive: false }); }
    z.addEventListener('pointerdown', (e) => {
      if (!canPlay() || ST.pid != null) return;
      e.preventDefault();
      ST.pid = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch { /* */ }
      const r = z.getBoundingClientRect(), m = ST.R + 6;
      ST.ox = r.width > m * 2 ? clamp(e.clientX, r.left + m, r.right - m) : r.left + r.width / 2;
      ST.oy = r.height > m * 2 ? clamp(e.clientY, r.top + m, r.bottom - m) : r.top + r.height / 2;
      z.classList.add('on');
      placeBase({ x: ST.ox, y: ST.oy });
      dragStick(e);
    });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === ST.pid) { e.preventDefault(); dragStick(e); } });
    const up = (e) => { if (e.pointerId === ST.pid) { releaseAll(true); } };
    z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); z.addEventListener('lostpointercapture', up);

    const jz = E.jumpZone;
    jz.addEventListener('pointerdown', (e) => { e.preventDefault(); jz.classList.add('down'); pressJump(); });
    const jup = () => jz.classList.remove('down');
    jz.addEventListener('pointerup', jup); jz.addEventListener('pointercancel', jup); jz.addEventListener('pointerleave', jup);

    // 키보드 (컴퓨터에서 시험할 때): 화살표/WASD + 스페이스
    const KEYS = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
    const held = new Set();
    const kb = () => {
      let kx = 0, ky = 0;
      for (const k of held) { kx += KEYS[k][0]; ky += KEYS[k][1]; }
      const l = Math.hypot(kx, ky) || 1;
      IN.kx = kx / l; IN.ky = ky / l;
      if (ST.pid == null) setStick(Math.round(IN.kx * 100), Math.round(IN.ky * 100));
    };
    document.addEventListener('keydown', (e) => {
      if (S.screen !== 's-hex' || e.metaKey || e.ctrlKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (KEYS[k]) { e.preventDefault(); if (!held.has(k)) { held.add(k); kb(); } }
      else if ((k === ' ' || k === 'Enter') && !e.repeat) { e.preventDefault(); pressJump(); }
    });
    document.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (held.delete(k)) kb();
    });
  }

  function dragStick(e) {
    const dx = e.clientX - ST.ox, dy = e.clientY - ST.oy, len = Math.hypot(dx, dy);
    // 손가락이 너무 멀리 가면 조이스틱 중심이 따라온다 (엄지가 미끄러져도 방향이 유지됨)
    if (len > ST.R * 1.6) {
      const k = (len - ST.R * 1.6) / len;
      ST.ox += dx * k; ST.oy += dy * k;
      placeBase({ x: ST.ox, y: ST.oy });
    }
    const dx2 = e.clientX - ST.ox, dy2 = e.clientY - ST.oy, l2 = Math.hypot(dx2, dy2) || 1;
    const mag = Math.min(1, l2 / ST.R);
    moveKnob((dx2 / l2) * Math.min(l2, ST.R), (dy2 / l2) * Math.min(l2, ST.R));
    const DEAD = 0.14;
    const m = mag < DEAD ? 0 : (mag - DEAD) / (1 - DEAD);
    setStick(Math.round((dx2 / l2) * m * 100), Math.round((dy2 / l2) * m * 100));
  }

  // ---------------------------------------------------------------- 한 줄 말풍선
  function say(text, ms = 900, cls = '') {
    if (!E.hxMsg) return;
    clearTimeout(msgTimer);
    E.hxMsg.className = 'hx-msg on ' + cls;
    E.hxMsg.textContent = text;
    msgTimer = setTimeout(() => { E.hxMsg.className = 'hx-msg'; }, ms);
  }

  // ---------------------------------------------------------------- 매 프레임
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dtms = clamp(ts - (lastTs || ts), 0, 100);
    lastTs = ts;
    if (!S.paused) clk += dtms;
    if (S.paused !== wasPaused) { wasPaused = S.paused; if (S.paused) releaseAll(false); }
    if (!S.paused) sim(dtms / 1000);
    paintHud();
    if (IN.rx || IN.ry) { if (R3.on) applyInput(); }   // 카메라가 돌면 같은 손가락 방향도 월드 방향이 바뀐다
    if (R3.on) draw3d(dtms); else draw(dtms);
    adaptQuality(dtms);
  }

  function sim(dt) {
    if (!H.ready || !H.sb) return;
    // 친구들: 속도로 조금 앞당겨 부드럽게 따라가기
    const f = 1 - Math.exp(-14 * dt);
    for (const o of H.others.values()) {
      const ahead = Math.min(0.12, (clk - o.at) / 1000 + 0.04);
      const tx = o.x + o.vx * ahead, ty = o.y + o.vy * ahead;
      o.dx += (tx - o.dx) * f; o.dy += (ty - o.dy) * f;
    }
    if (H.squash > 0) H.squash = Math.max(0, H.squash - dt * 5);
    // 서버가 확인하지 않은 내 표시는 거둔다 (서버는 공중이었다고 본 칸)
    if (unconf.size && clk - unconfAt > 200) {
      unconfAt = clk;
      for (const id of [...unconf]) if (clk - H.stepAt[id] > H.L * 1000 + 500) { unconf.delete(id); if (H.mine[id] && H.st[id] === 1) { H.st[id] = 0; } H.mine[id] = 0; }
    }
    if (spectator()) return;
    const b = H.b;
    if (H.fall) {
      const f2 = H.fall;
      f2.prog = f2.prov ? Math.min(0.95, (clk - f2.t0) / H.fallMs) : Math.min(0.98, Math.max(f2.srv, 0) + (clk - f2.at) / H.fallMs);
      return;
    }
    if (!H.running) return;
    const inp = clampInput(IN.x / 100, IN.y / 100);
    let rem = dt;
    while (rem > 1e-6 && !H.fall) {
      const d = Math.min(0.05, rem); rem -= d;
      const wasAir = b.jt > 0;
      if (stepBody(b, inp, d)) { snd('jump', { vol: 0.6 }); hap('select'); H.air = true; }
      if (wasAir && b.jt <= 0) { H.air = false; H.squash = 1; snd('land', { vol: 0.5 }); hap('tap'); }
      stepOn();
    }
    H.hist.push({ t: performance.now(), x: b.x, y: b.y });
    while (H.hist.length > 2 && performance.now() - H.hist[0].t > 900) H.hist.shift();
    // 서 있는데 발 아래 칸이 사라지려 한다 → 움직이라고 알려 준다
    const id = myId();
    if (id >= 0 && H.st[id] === 1 && b.jt <= 0 && Math.hypot(b.vx, b.vy) < 0.5 && clk - hintAt > 700) { hintAt = clk; say('움직여요!', 600, 'warn'); hap('tick'); }
  }

  /** 발 아래: 멀쩡하면 밟힘으로 먼저 표시, 사라졌거나 판 밖이면 먼저 떨어지기 시작 (서버가 곧 확정) */
  function stepOn() {
    const b = H.b;
    if (b.jt > 0 || H.fall) return;
    const id = myId();
    if (id < 0 || H.st[id] === 2) { startFall(H.layer, b.x, b.y, 0, true); return; }
    if (H.st[id] === 0) {
      H.st[id] = 1; H.stepAt[id] = clk; H.mine[id] = 1; unconf.add(id);
      snd('step', { vol: 0.5 });   // 발소리(작게)
    }
  }

  // ---------------------------------------------------------------- 위쪽 띠 · 점프 쿨타임
  function paintHud() {
    if (!mounted) return;
    const out = spectator();
    const fl = out ? '구경' : `${look(H.layer).n}층`;
    if (fl !== cache.floor) {
      cache.floor = fl;
      const lk = look(H.layer);
      E.hxFloor.style.cssText = out ? '' : `--fc:${lk.face};--fd:${lk.side};--fi:${lk.ink}`;
      E.hxFloor.className = 'hx-floor' + (out ? ' out' : '');
      E.hxFloor.innerHTML = out ? `${icon('eye')}<b class="display">구경</b>` : `<b class="display">${fl}</b><small class="num">${H.layer + 1}/${H.sb ? H.sb.L : 0}</small>`;
    }
    const al = `${H.alive}/${H.start}`;
    if (al !== cache.alive) { cache.alive = al; E.hxAlive.textContent = al; }
    const left = Math.max(0, Math.ceil((H.durMs - elapsedMs()) / 1000));
    const tt = H.running || H.over ? fmtT(left) : fmtT(Math.round(H.durMs / 1000));
    if (tt !== cache.time) { cache.time = tt; E.hxTime.textContent = tt; }
    const urgent = H.running && left <= 10;
    if (urgent !== cache.urgent) { cache.urgent = urgent; E.hxTime.parentNode.classList.toggle('urgent', urgent); }
    const jcd = H.b.jcd > 0 ? 1 - H.b.jcd / MV.JUMP_CD : 1;
    const cdv = Math.round(jcd * 50) / 50;
    if (cdv !== cache.cd) { cache.cd = cdv; E.jumpBtn.style.setProperty('--cd', String(cdv)); }
    const rd = H.b.jcd <= 0 && H.b.jt <= 0;
    if (rd !== cache.ready) { cache.ready = rd; E.jumpBtn.classList.toggle('ready', rd); }
    if (out) paintSpec(true);
    // 입력이 안 되는 이유 / 연결 상태 한 줄
    let note = '', bad = false;
    if (S.joined && S.status && S.status !== 'open' && S.status !== 'idle') { note = '연결이 끊겼어요, 다시 연결 중…'; bad = true; }
    else if (S.paused) note = '선생님이 잠깐 멈췄어요';
    else if (!H.running && !H.over) note = '곧 시작해요! 준비하세요';
    else if (H.fall && !out) note = '떨어지는 중이라 움직일 수 없어요';
    const nk = note + (bad ? '!' : '');
    if (nk !== cache.note) { cache.note = nk; E.hxNote.hidden = !note; E.hxNote.textContent = note; E.hxNote.classList.toggle('bad', bad); }
  }

  /** 구경 화면: 남은 인원 · 남은 시간 · 버틴 시간 */
  function paintSpec(live) {
    if (!mounted) return;
    const out = spectator();
    E.hxSpec.hidden = !out;
    E.hxCard.hidden = out;
    $('s-hex').classList.toggle('spec', out);
    if (!out) { cache.spec = ''; return; }
    const lasted = Math.round((H.lastedMs || 0) / 100) / 10;
    const left = Math.max(0, Math.ceil((H.durMs - elapsedMs()) / 1000));
    const key = `${H.me}|${H.joinedLate ? 1 : 0}|${lasted}`;
    if (cache.spec !== key) {
      cache.spec = key;
      const title = H.joinedLate ? '구경 중이에요' : '으아~ 떨어졌어요!';
      const sub = H.joinedLate ? '늦게 들어와서 이번 판은 구경만 해요' : (lasted > 0 ? `<b>${Math.round(lasted)}초</b> 버텼어요` : '그래도 끝까지 함께해요');
      E.hxSpec.innerHTML = `<span class="hs-ic">${icon(H.joinedLate ? 'eye' : 'arrow-down', '', 2.6)}</span><b class="display hs-t">${title}</b><span class="hs-s">${sub}</span>
        <div class="hs-row"><div><b class="num display" id="hsAlive"></b><span>남은 친구</span></div><div><b class="num display" id="hsTime"></b><span>남은 시간</span></div></div>
        <span class="hs-n">${H.joinedLate ? '다음 판에 같이 해요!' : '빔 화면에서 친구들을 응원해요!'}</span>`;
    }
    const a = $('hsAlive'), t = $('hsTime');
    const at = `${H.alive}명`, tt = H.running || H.over ? fmtT(left) + (left < 60 ? '초' : '') : '-';
    if (a && a.textContent !== at) a.textContent = at;
    if (t && t.textContent !== tt) t.textContent = tt;
  }

  // ---------------------------------------------------------------- 그리기
  const hexPath = (g, x, y, r) => { g.beginPath(); for (let k = 0; k < 6; k++) { const px = x + HX[k][0] * r, py = y + HX[k][1] * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); };

  function avatarImg() {
    const sp = S.avatar;
    if (!sp || !sp.animal) return null;
    const url = cachedAvatar(sp, 128) || cachedAvatar(sp, 256);
    if (!url) return null;
    if (url !== avSig) { avSig = url; avImg = new Image(); avImg.src = url; }
    return avImg && avImg.complete && avImg.naturalWidth ? avImg : null;
  }

  /** 카메라가 따라가는 점 (내 위치를 부드럽게) */
  function updCam(dtms) {
    const f = H.camSnap ? 1 : 1 - Math.exp(-10 * dtms / 1000);
    H.camSnap = false;
    H.cam.x += (H.b.x - H.cam.x) * f; H.cam.y += (H.b.y - H.cam.y) * f;
  }

  function draw(dtms) {
    const g = E.g, w = E.w, h = E.h, U = E.U;
    g.clearRect(0, 0, w, h);
    if (!H.ready || !H.sb || spectator()) return;
    const sb = H.sb, lay = H.layer, lk = look(lay), b = H.b;
    // 카메라: 내 위치를 부드럽게 따라간다 (공중에서는 땅 위치만)
    updCam(dtms);
    const ox = w / 2 - H.cam.x * U, oy = h / 2 - H.cam.y * U;
    const R = U * 0.94, T = Math.max(3, U * 0.28);
    const lo = sb.off[lay], hi = lo + sb.layers[lay].n;
    const vis = [];
    for (let c = lo; c < hi; c++) {
      const px = ox + H.cx[c] * U, py = oy + H.cy[c] * U;
      if (px < -R * 1.2 || px > w + R * 1.2 || py < -R * 1.2 - T || py > h + R * 1.2) continue;
      vis.push(c, px, py);
    }
    // 1) 구멍 (아래층이 살짝 비쳐 보임)
    for (let k = 0; k < vis.length; k += 3) {
      const c = vis[k];
      if (H.st[c] !== 2) continue;
      const px = vis[k + 1], py = vis[k + 2], cell = sb.cells[c];
      hexPath(g, px, py + T * 0.4, R * 0.98); g.fillStyle = 'rgba(70,60,120,.17)'; g.fill();
      const below = lay + 1 < sb.L ? sb.at(lay + 1, cell.q, cell.r) : -1;
      if (below >= 0 && H.st[below] !== 2) { hexPath(g, px, py + T * 1.1, R * 0.74); g.fillStyle = look(lay + 1).face; g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1; }
      else { hexPath(g, px, py + T * 0.9, R * 0.78); g.fillStyle = 'rgba(35,48,94,.3)'; g.fill(); }
    }
    // 2) 두께(옆면)
    for (let k = 0; k < vis.length; k += 3) {
      const c = vis[k], s = H.st[c];
      if (s === 2) continue;
      const px = vis[k + 1], py = vis[k + 2];
      const p = s === 1 ? stepProg(c) : 0, sc = 1 - 0.14 * p;
      hexPath(g, px, py + T, R * sc); g.fillStyle = s === 1 ? SKY_SIDE : lk.side; g.fill();
    }
    // 3) 윗면
    for (let k = 0; k < vis.length; k += 3) {
      const c = vis[k], s = H.st[c];
      if (s === 2) continue;
      const px = vis[k + 1], py = vis[k + 2];
      if (s === 0) {
        hexPath(g, px, py, R); g.fillStyle = lk.face; g.fill();
        g.beginPath(); g.moveTo(px - R * 0.62, py - R * 0.28); g.quadraticCurveTo(px - R * 0.5, py - R * 0.7, px - R * 0.08, py - R * 0.82);
        g.strokeStyle = lk.hi; g.lineWidth = Math.max(1.5, U * 0.1); g.lineCap = 'round'; g.globalAlpha = 0.85; g.stroke(); g.globalAlpha = 1;
      } else {
        const p = stepProg(c), sc = 1 - 0.14 * p;
        const rate = 90 - 55 * p;                       // 깜빡임이 점점 빨라진다
        const flash = ((clk / rate) | 0) % 2 === 0;
        let jx = 0, jy = 0;
        if (p > 0.65) { jx = (((clk / 35) | 0) % 2 ? 1 : -1) * U * 0.05; jy = (((clk / 50) | 0) % 2 ? 1 : -1) * U * 0.03; }
        hexPath(g, px + jx, py + jy, R * sc); g.fillStyle = flash ? '#FFFFFF' : SKY; g.fill();
        hexPath(g, px + jx, py + jy, R * sc * 0.86); g.fillStyle = flash ? '#DDF6FF' : '#B7EEFF'; g.fill();
        if (p > 0.3) {   // 금
          g.strokeStyle = 'rgba(35,48,94,.55)'; g.lineWidth = Math.max(1.2, U * 0.07); g.lineCap = 'round';
          g.beginPath(); g.moveTo(px - R * 0.35, py - R * 0.5); g.lineTo(px - R * 0.05, py - R * 0.05); g.lineTo(px - R * 0.3, py + R * 0.3);
          if (p > 0.6) { g.moveTo(px - R * 0.05, py - R * 0.05); g.lineTo(px + R * 0.4, py + R * 0.12); g.lineTo(px + R * 0.28, py + R * 0.55); }
          g.stroke();
        }
        if (p > 0.55) { hexPath(g, px + jx, py + jy, R * sc); g.strokeStyle = '#FF6B8E'; g.lineWidth = Math.max(2, U * 0.12); g.stroke(); }
      }
    }
    // 4) 캐릭터 (아래에 있는 것이 위에 겹치게)
    const ents = [];
    for (const [i, o] of H.others) if (o.layer === lay && o.mode !== 3) ents.push({ y: o.dy, o, i });
    ents.push({ y: b.y, me: true });
    ents.sort((a, c) => a.y - c.y);
    for (const e of ents) {
      if (e.me) drawMe(g, ox, oy, U, T);
      else drawFriend(g, ox, oy, U, e.o, e.i);
    }
    // 가장자리를 살짝 흐리게는 CSS 가 한다
  }

  function stepProg(c) {
    const own = H.mine[c] ? H.L * 1000 : 0;
    return clamp((clk - H.stepAt[c]) / (H.stepMs + own), 0, 0.93);
  }

  function drawShadow(g, x, y, rx, ry, a) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = `rgba(35,48,94,${a})`; g.fill(); }

  function drawFriend(g, ox, oy, U, o, i) {
    const x = ox + o.dx * U, y = oy + o.dy * U;
    const r = U * 0.6;
    let hgt = 0, a = 1, sc = 1;
    if (o.mode === 1) hgt = Math.sin(Math.PI * clamp(o.prog + (clk - o.at) / 1000 / MV.JUMP_T, 0, 1)) * 1.5 * U;
    if (o.mode === 2) { const p = clamp(o.prog + (clk - o.at) / H.fallMs, 0, 1); sc = 1 - 0.7 * p; a = 1 - 0.7 * p; hgt = -p * p * 2.4 * U; }
    g.globalAlpha = a;
    drawShadow(g, x, y + r * 0.55, r * 0.85 * sc, r * 0.32 * sc, o.mode === 1 ? 0.12 : 0.22);
    const cy = y - hgt - r * 0.2, col = FRIEND_C[i % FRIEND_C.length];
    g.beginPath(); g.arc(x, cy, r * sc, 0, Math.PI * 2); g.fillStyle = col; g.fill();
    g.lineWidth = Math.max(2, U * 0.14); g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = NAVY;
    g.beginPath(); g.arc(x - r * 0.33 * sc, cy - r * 0.08 * sc, r * 0.12 * sc, 0, 6.3); g.arc(x + r * 0.33 * sc, cy - r * 0.08 * sc, r * 0.12 * sc, 0, 6.3); g.fill();
    g.globalAlpha = 1;
  }

  function drawMe(g, ox, oy, U, T) {
    const b = H.b, fall = H.fall;
    const x = ox + b.x * U, y = oy + b.y * U, r = U * 0.74;
    let hgt = 0, sx = 1, sy = 1, a = 1, sc = 1;
    if (b.jt > 0) hgt = Math.sin(Math.PI * (1 - b.jt / MV.JUMP_T)) * 1.7 * U;   // 점프: 위로 호
    if (H.squash > 0) { sx = 1 + 0.38 * H.squash; sy = 1 - 0.3 * H.squash; }    // 착지 스쿼시
    if (fall) { const p = fall.prog || 0; sc = 1 - 0.75 * p; a = 1 - 0.55 * p; hgt = -p * p * 3.0 * U; }
    const run = Math.hypot(b.vx, b.vy);
    if (!fall && run > 0.2 && b.jt <= 0) { sx *= 1 + 0.05 * Math.sin(clk / 55); sy *= 1 - 0.05 * Math.sin(clk / 55); }   // 달릴 때 통통
    // 그림자: 땅에 남는다 (점프하면 작아짐)
    const lift = clamp(hgt / (1.7 * U), 0, 1);
    drawShadow(g, x, y + r * 0.5, r * 0.95 * (1 - 0.35 * lift) * sc, r * 0.34 * (1 - 0.35 * lift) * sc, 0.28 * (1 - 0.4 * lift) * a);
    // 발 아래 칸이 사라지기까지 남은 시간 (고리)
    const id = myId();
    if (!fall && b.jt <= 0 && id >= 0 && H.st[id] === 1) {
      const p = stepProg(id), rem = 1 - p;
      g.beginPath(); g.arc(x, y + r * 0.1, r * 1.35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rem);
      g.strokeStyle = rem < 0.45 ? '#FF4F7B' : '#FFFFFF'; g.lineWidth = Math.max(3, U * 0.2); g.lineCap = 'round'; g.stroke();
    }
    g.save();
    g.translate(x, y - hgt - r * 0.15);
    g.scale(sx * sc, sy * sc);
    g.globalAlpha = a;
    // 움직이는 방향 표시 (앞쪽 작은 삼각형)
    if (!fall) {
      const fx = b.fx, fy = b.fy, an = Math.atan2(fy, fx);
      g.save(); g.rotate(an); g.translate(r * 1.28, 0);
      g.beginPath(); g.moveTo(r * 0.28, 0); g.lineTo(-r * 0.12, -r * 0.3); g.lineTo(-r * 0.12, r * 0.3); g.closePath();
      g.fillStyle = '#fff'; g.globalAlpha = 0.95 * a; g.fill(); g.restore();
    }
    const img = avatarImg();
    if (img) {
      const s = r * 2.7;
      g.drawImage(img, -s / 2, -s * 0.56, s, s);
    } else {
      const col = colorHex(S.avatar && S.avatar.color);
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = col; g.fill();
      g.lineWidth = Math.max(2.4, U * 0.16); g.strokeStyle = '#fff'; g.stroke();
      const ex = clamp(b.fx, -1, 1) * r * 0.18, ey = clamp(b.fy, -1, 1) * r * 0.1;
      g.fillStyle = NAVY; g.beginPath(); g.arc(-r * 0.34 + ex, -r * 0.08 + ey, r * 0.13, 0, 6.3); g.arc(r * 0.34 + ex, -r * 0.08 + ey, r * 0.13, 0, 6.3); g.fill();
      g.strokeStyle = NAVY; g.lineWidth = Math.max(1.6, U * 0.1); g.lineCap = 'round';
      g.beginPath(); g.moveTo(-r * 0.16 + ex, r * 0.24 + ey); g.quadraticCurveTo(ex, r * (fall ? 0.2 : 0.42) + ey, r * 0.16 + ex, r * 0.24 + ey); g.stroke();
    }
    g.restore();
    g.globalAlpha = 1;
    // 내 위치 표시: 머리 위 작은 화살 (친구들 사이에서 나를 쉽게 찾게)
    if (!fall) {
      const tx = x, ty = y - hgt - r * 0.15 - r * 1.75;
      g.beginPath(); g.moveTo(tx, ty + r * 0.4); g.lineTo(tx - r * 0.42, ty - r * 0.2); g.lineTo(tx + r * 0.42, ty - r * 0.2); g.closePath();
      g.fillStyle = '#FF6FA0'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
    }
  }

  // ---------------------------------------------------------------- 3인칭 3D 추격 뷰 (three.js, hexrun 일 때만 지연 로드)
  // 예측·보정·입력은 위 코드 그대로고 그림만 다르다. 새 셰이더·그림자맵·후처리 없음 (기본 재질 + 인스턴스 타일).
  // 안 되면(저사양·WebGL 실패·처음 3초 평균 fps < 24) 위 2D 미니맵으로 자동 돌아간다. '간단 화면' 버튼으로 직접 바꿀 수도 있다.
  const DY = 3.2, TH3 = 0.7, RT3 = 0.95, CAM_DIST = 10, CAM_PITCH = 57 * Math.PI / 180;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  /** 지금 카메라가 보는 방향 (평면 좌표). 2D 에서는 늘 화면 위(-y) */
  function camFwd() { return R3.on ? { x: Math.cos(R3.camA), y: Math.sin(R3.camA) } : { x: 0, y: -1 }; }

  function glOk() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
  }

  /** 3D 준비 (한 번만). 끝나면 R3.ready, 실패하면 R3.failed */
  async function init3d() {
    if (R3.loading || R3.ready || R3.failed) return;
    if (!glOk()) { R3.failed = true; return; }   // WebGL 자체가 안 될 때만 2D 미니맵
    R3.loading = true;
    try {
      const T = await import('three');
      const [clay, host, env] = await Promise.all([import('/shared/clay.js'), import('/host/tile.js'), import('/vendor/RoomEnvironment.js')]);
      build3d(T, clay, host.bakeAvatar, env.RoomEnvironment);
      R3.ready = true;
    } catch (e) {
      console.warn('[hexrun] 3D 준비 실패 → 간단 화면', e);
      R3.failed = true;
    }
    R3.loading = false;
    sync3d();
  }

  function build3d(T, clay, bakeAvatar, RoomEnvironment) {
    const r = R3;
    r.T = T;
    const renderer = new T.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0, 0);
    const el = renderer.domElement;
    el.className = 'hx-gl'; el.setAttribute('aria-hidden', 'true');
    $('s-hex').insertBefore(el, $('s-hex').firstChild);
    const scene = new T.Scene();
    clay.clayLook(T, renderer, scene, RoomEnvironment);
    scene.fog = new T.Fog(0xE9E3FA, 12, 21);
    const cam = new T.PerspectiveCamera(52, 1, 0.3, 80);
    const k = clay.clayKit(T);
    const own = [];
    const grad = new T.DataTexture(new Uint8Array([170, 170, 170, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
    grad.magFilter = grad.minFilter = T.NearestFilter; grad.needsUpdate = true;
    // 타일: 육각 기둥 (꼭짓점이 +z 쪽 = 평면 y 방향으로 뾰족), 윗면 1 · 옆면 0.78 로 정점 색
    const cg = new T.CylinderGeometry(RT3, RT3, TH3, 6, 1);
    const nor = cg.attributes.normal, col = new Float32Array(nor.count * 3);
    for (let i = 0; i < nor.count; i++) { const v = nor.getY(i) > 0.5 ? 1 : 0.76; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v; }
    cg.setAttribute('color', new T.BufferAttribute(col, 3));
    const tileMat = new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad });
    const mkIM = (cap) => { const m = new T.InstancedMesh(cg, tileMat, cap); m.frustumCulled = false; m.count = 0; m.setColorAt(0, new T.Color(1, 1, 1)); scene.add(m); return m; };
    r.im = [mkIM(260), mkIM(8)];   // 0: 내 층
    r.floorMat = new T.MeshBasicMaterial({ color: 0xffffff });
    r.floor = new T.Mesh(new T.CircleGeometry(40, 20).rotateX(-Math.PI / 2), r.floorMat); scene.add(r.floor);
    // 달릴 때 먼지
    r.dust = [];
    const dg = new T.SphereGeometry(0.2, 6, 5), dm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    for (let i = 0; i < 14; i++) { const m = new T.Mesh(dg, dm); m.visible = false; scene.add(m); r.dust.push({ m, t: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0 }); }
    r.dustAt = 0; r.dustI = 0;
    // 캐릭터 굽기에 쓰는 공용 재질 (빔 화면과 같은 방식)
    const kartMat = new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: k.grad });
    const vcBasic = new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    const bakeShared = { toon: kartMat, basic: vcBasic, outline: k.outline, cached: k.cached };
    // 그림자 · 발 아래 고리
    const shMat = new T.MeshBasicMaterial({ color: 0x23305E, transparent: true, opacity: 0.3, depthWrite: false });
    r.shadow = new T.Mesh(new T.CircleGeometry(0.8, 18).rotateX(-Math.PI / 2), shMat); scene.add(r.shadow);
    r.ringMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide });
    r.ring = new T.Mesh(new T.RingGeometry(0.78, 0.98, 28).rotateX(-Math.PI / 2), r.ringMat); r.ring.visible = false; scene.add(r.ring);
    // 친구 (단순 모양: 동그란 몸 + 눈), 같은 층에서 가까운 8명까지
    const bodyG = new T.SphereGeometry(0.62, 12, 9), eyeG = new T.SphereGeometry(0.09, 6, 5), eyeM = new T.MeshBasicMaterial({ color: 0x23305E });
    r.friends = [];
    for (let i = 0; i < 8; i++) {
      const g = new T.Group(), body = new T.Mesh(bodyG, new T.MeshToonMaterial({ color: FRIEND_C[i % FRIEND_C.length], gradientMap: grad }));
      body.position.y = 0.62; g.add(body);
      for (const sx of [-1, 1]) { const e = new T.Mesh(eyeG, eyeM); e.position.set(sx * 0.22, 0.74, 0.55); g.add(e); }
      g.visible = false; scene.add(g);
      r.friends.push({ g, body, sh: new T.Mesh(shadowGeo(T), shMat) });
      scene.add(r.friends[i].sh); r.friends[i].sh.scale.setScalar(0.7);
    }
    // 내 캐릭터: 아직 안 만들어졌으면 단순 모양, 만들어지면 동물 친구로 바꾼다 (clay.js buildAvatar)
    r.me = new T.Group(); r.mePivot = new T.Group(); r.me.add(r.mePivot); scene.add(r.me);
    const stand = new T.Mesh(bodyG, new T.MeshToonMaterial({ color: new T.Color(colorHex(S.avatar && S.avatar.color)), gradientMap: grad }));
    stand.position.y = 0.62; stand.scale.setScalar(0.9); r.mePivot.add(stand); r.stand = stand;
    r.scene = scene; r.cam = cam; r.renderer = renderer; r.clay = clay; r.bakeAvatar = bakeAvatar; r.bakeShared = bakeShared; r.own = own;
    setTimeout(() => buildMe(), 0);
    r.tmp = { c: new T.Color(), m: new T.Matrix4(), base: LAYER.map((l) => new T.Color(l.face)), sky: new T.Color(SKY), white: new T.Color(0xffffff), dim: new T.Color(0xE4DDF8), look: new T.Vector3() };
    setQuality(r.q);
  }
  const shadowGeo = (T) => (R3.sgeo || (R3.sgeo = new T.CircleGeometry(0.8, 14).rotateX(-Math.PI / 2)));

  function buildMe() {
    const r = R3;
    try {
      const av = r.clay.buildAvatar(r.T, S.avatar || {});
      av.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      av.group.scale.setScalar(0.95);
      try { r.bakeAvatar(av, r.bakeShared); } catch (e) { console.warn('[hexrun] bake', e); }
      r.mePivot.add(av.group);
      if (r.stand) { r.mePivot.remove(r.stand); r.stand = null; }
      r.av = av;
      setQuality(r.q);
    } catch (e) { console.warn('[hexrun] 캐릭터 3D 실패 (단순 모양 유지)', e); }
  }

  function resize3d() {
    const r = R3;
    if (!r.renderer) return;
    const b = $('s-hex').getBoundingClientRect();
    const w = Math.max(80, Math.round(b.width)), h = Math.max(80, Math.round(b.height));
    r.renderer.setPixelRatio(Math.min(r.dpr || 1.5, window.devicePixelRatio || 1));
    r.renderer.setSize(w, h, false);
    r.cam.aspect = w / h; r.baseFov = w > h ? 40 : 52; r.cam.fov = r.baseFov; r.cam.updateProjectionMatrix();
  }

  /** 3D 를 쓸 수 있고 켜져 있으면 3D 로 */
  function sync3d() {
    if (H.r3 === null) H.r3 = R3;
    const on = R3.ready && !R3.failed;
    if (on !== R3.on) {
      R3.on = on; R3.t0 = 0; R3.frames = 0;
      if (on) R3.camA = -Math.PI / 2;
      H.camSnap = true;
      if (!on && E.g) E.g.clearRect(0, 0, E.w, E.h);
    }
    if (R3.renderer) R3.renderer.domElement.style.display = on ? 'block' : 'none';
    $('s-hex').classList.toggle('hx-3d', on);
    if (IN.rx || IN.ry) applyInput();
  }
  /** 느린 폰은 2D 로 바꾸지 않고 3D 안에서 품질 단계(0~3)를 낮춘다: 3초마다 평균 프레임 시간을 보고 내리고, 올리는 건 두 번 연속 여유로울 때만 */
  const QUAL = [
    { dpr: 1.0, rad: 7.5, dust: 0, friends: 4, lod: true },
    { dpr: 1.0, rad: 9, dust: 5, friends: 6, lod: false },
    { dpr: 1.25, rad: 10, dust: 10, friends: 8, lod: false },
    { dpr: 1.5, rad: 11, dust: 14, friends: 8, lod: false },
  ];
  function setQuality(q) {
    const r = R3, c = QUAL[clamp(q, 0, 3)];
    r.q = clamp(q, 0, 3); r.dpr = c.dpr; r.rad = c.rad; r.dustN = c.dust; r.friendN = c.friends;
    if (r.stand) r.stand.visible = true;
    if (r.av) r.av.group.visible = !c.lod;   // 가장 낮은 단계: 캐릭터를 단순 모양으로
    if (r.stand && r.av) r.stand.visible = c.lod;
    if (r.scene && r.scene.fog) { r.scene.fog.near = c.rad + 1; r.scene.fog.far = c.rad + 10; }
    resize3d();
  }
  function adaptQuality(dtms) {
    if (!R3.on || document.hidden || !H.running || S.paused) { R3.qT0 = 0; return; }
    if (!R3.qT0) { R3.qT0 = performance.now(); R3.qSum = 0; R3.qN = 0; return; }
    R3.qSum += dtms; R3.qN++;
    if (performance.now() - R3.qT0 < 3000) return;
    const avg = R3.qSum / Math.max(1, R3.qN);   // 평균 프레임 시간(ms)
    R3.fps = 1000 / avg; R3.qT0 = 0;
    if (avg > 40 && R3.q > 0) { R3.qGood = 0; setQuality(R3.q - 1); }
    else if (avg < 22 && R3.q < 3) { if (++R3.qGood >= 2) { R3.qGood = 0; setQuality(R3.q + 1); } }
    else R3.qGood = 0;
  }

    function draw3d(dtms) {
    const r = R3;
    if (!r.ready || !r.renderer || !H.ready || !H.sb || spectator()) { if (r.renderer && spectator()) r.renderer.domElement.style.visibility = 'hidden'; return; }
    r.renderer.domElement.style.visibility = 'visible';
    const dt = dtms / 1000, b = H.b, sb = H.sb, lay = H.layer, tm = r.tmp;
    updCam(dtms);
    // 카메라 방향: 달리는 쪽으로 천천히 돈다 (바로 뒤로 달리면 돌리지 않는다)
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 1 && !H.fall) {
      const d = angDiff(Math.atan2(b.vy, b.vx), r.camA);
      // 손가락이 거의 앞쪽(카메라 방향)일 때만 빨리 따라 돈다. 옆으로 밀 때까지 같이 돌면 제자리를 빙빙 돌게 되므로 아주 천천히만
      const mag = Math.hypot(IN.rx, IN.ry), fwd = mag > 5 ? -IN.ry / mag : 0;
      if (Math.abs(d) < 2.5) r.camA += d * (1 - Math.exp(-(fwd > 0.8 ? 1.6 : 0.25) * dt)) * Math.min(1, sp / MV.VMAX);
    }
    const gy = -lay * DY;
    if (r.camY === undefined) r.camY = gy; else r.camY += (gy - r.camY) * (1 - Math.exp(-5 * dt));   // 층이 바뀌면 카메라가 부드럽게 내려옴
    // ---- 타일 (내 층 · 한 층 아래) ----
    fillLayer(r.im[0], lay, false);
    r.im[1].count = 0;
    // 구멍 아래는 다음 층 색의 불투명한 바닥 (비쳐 보이지 않고, 층이 바뀌는 것이 한눈에 보인다). 맨 아래층이면 어두운 낭떠러지 색
    r.floor.position.set(H.cam.x, -(lay + 1) * DY - TH3, H.cam.y);
    r.floorMat.color.set(lay + 1 < sb.L ? look(lay + 1).side : '#4B4F8A');
    // ---- 내 캐릭터 ----
    const fall = H.fall;
    let hgt = 0, fy = 0, sx = 1, sy = 1;
    if (b.jt > 0) hgt = Math.sin(Math.PI * (1 - b.jt / MV.JUMP_T)) * JH();
    if (fall) { const p = fall.prog || 0; fy = -DY * p * p * 1.05; }
    if (H.squash > 0) { sx = 1 + 0.35 * H.squash; sy = 1 - 0.3 * H.squash; }
    if (!fall && sp > 0.2 && b.jt <= 0) { sx *= 1 + 0.04 * Math.sin(clk / 55); sy *= 1 - 0.04 * Math.sin(clk / 55); }
    r.me.position.set(b.x, gy + hgt + fy, b.y);
    const want = Math.atan2(b.fx, b.fy);
    r.yaw = r.yaw === undefined ? want : r.yaw + angDiff(want, r.yaw) * (1 - Math.exp(-14 * dt));
    r.me.rotation.y = r.yaw;
    const spf = clamp(sp / MV.VMAX, 0, 1.2), stride = Math.sin(clk / 85);
    r.mePivot.rotation.x = Math.min(0.42, spf * 0.38) * (b.jt > 0 ? 0.5 : 1);   // 달리는 쪽으로 몸을 기울임
    r.mePivot.rotation.z = (b.jt > 0 || fall ? 0 : stride * 0.1 * spf);          // 발 구르는 좌우 흔들림
    r.mePivot.position.y = (b.jt > 0 || fall ? 0 : Math.abs(stride) * 0.2 * spf);  // 통통
    // 먼지: 달릴 때 발 뒤에서 퐁퐁
    if (!fall && b.jt <= 0 && sp > 1.2 && r.dustN > 0 && clk - r.dustAt > 85) {
      r.dustAt = clk; const d = r.dust[r.dustI++ % Math.max(1, r.dustN)];
      d.t = 0; d.x = b.x - b.fx * 0.4; d.y = gy + 0.15; d.z = b.y - b.fy * 0.4; d.vx = -b.fx * 0.6 + (Math.random() - 0.5) * 0.8; d.vz = -b.fy * 0.6 + (Math.random() - 0.5) * 0.8; d.m.visible = true;
    }
    for (let di = 0; di < r.dust.length; di++) {
      const d = r.dust[di];
      if (di >= r.dustN) { d.m.visible = false; continue; }
      if (d.t >= 1) { d.m.visible = false; continue; }
      d.t += dt / 0.45; d.m.position.set(d.x + d.vx * d.t, d.y + d.t * 0.7, d.z + d.vz * d.t); d.m.scale.setScalar(Math.max(0.01, 1.3 - d.t * 1.1));
    }
    r.mePivot.scale.set(sx, sy, sx);
    if (r.av) { try { r.av.tick(dt, clk / 1000); const mood = fall ? 'wow' : 'idle'; if (r.mood !== mood) { r.mood = mood; r.av.setMood(mood); } } catch { /* */ } }
    // 그림자 (땅에 남음) · 발 아래 칸 남은 시간 고리
    const lift = clamp(hgt / JH(), 0, 1);
    r.shadow.position.set(b.x, gy + 0.04, b.y);
    r.shadow.scale.setScalar((1 - 0.4 * lift) * (fall ? Math.max(0.2, 1 - (fall.prog || 0)) : 1));
    r.shadow.visible = !fall || (fall.prog || 0) < 0.6;
    const id = myId();
    if (!fall && b.jt <= 0 && id >= 0 && H.st[id] === 1) {
      const rem = 1 - stepProg(id);
      r.ring.visible = true; r.ring.position.set(b.x, gy + 0.06, b.y);
      r.ring.scale.setScalar(0.6 + 0.6 * rem);
      r.ringMat.color.set(rem < 0.45 ? 0xFF4F7B : 0xFFFFFF);
    } else r.ring.visible = false;
    // ---- 친구 (같은 층, 가까운 8명) ----
    const near = [];
    for (const [i, o] of H.others) if (o.layer === lay && o.mode !== 3) { const d = (o.dx - b.x) ** 2 + (o.dy - b.y) ** 2; if (d < 150) near.push([d, i, o]); }
    near.sort((a, c) => a[0] - c[0]);
    for (let k = 0; k < 8; k++) {
      const f = r.friends[k], e = k < r.friendN ? near[k] : null;
      if (!e) { f.g.visible = false; f.sh.visible = false; continue; }
      const [, i, o] = e;
      let h2 = 0, fy2 = 0;
      if (o.mode === 1) h2 = Math.sin(Math.PI * clamp(o.prog + (clk - o.at) / 1000 / MV.JUMP_T, 0, 1)) * JH();
      if (o.mode === 2) { const p = clamp(o.prog + (clk - o.at) / H.fallMs, 0, 1); fy2 = -DY * p * p * 1.05; }
      f.g.visible = true; f.sh.visible = o.mode !== 2;
      f.g.position.set(o.dx, gy + h2 + fy2, o.dy);
      f.g.rotation.y = Math.atan2(o.vx, o.vy || 0.001);
      f.body.material.color.set(FRIEND_C[i % FRIEND_C.length]);
      f.sh.position.set(o.dx, gy + 0.04, o.dy);
    }
    // ---- 카메라 ----
    const fx = Math.cos(r.camA), fz = Math.sin(r.camA);
    const back = CAM_DIST * Math.cos(CAM_PITCH), up = CAM_DIST * Math.sin(CAM_PITCH);
    const tx = H.cam.x, tz = H.cam.y, ty = r.camY + 0.6 + hgt * 0.45;   // 점프하면 카메라도 살짝 올라감
    const shk = spf * 0.025 + H.squash * 0.12, shx = Math.sin(clk / 23) * shk, shy = Math.cos(clk / 29) * shk;
    const fov = (r.baseFov || 52) + spf * 6 + (b.jt > 0 ? 3 : 0);
    if (Math.abs(r.cam.fov - fov) > 0.05) { r.cam.fov += (fov - r.cam.fov) * (1 - Math.exp(-8 * dt)); r.cam.updateProjectionMatrix(); }
    // 점프 중에는 카메라가 땅 높이를 유지 (호가 잘 보이게)
    r.cam.position.set(tx - fx * back + shx, ty + up + shy, tz - fz * back);
    tm.look.set(tx - fx * 0.2, ty, tz - fz * 0.2);
    r.cam.lookAt(tm.look);
    r.renderer.render(r.scene, r.cam);
  }
  const JH = () => Math.max(1.6, Math.min(2.8, MV.JUMP_V * MV.JUMP_T * 0.7));   // 점프 호의 보이는 높이 (물리 값에서 계산)

  /** 한 층의 가까운 칸을 인스턴스로 채운다. 밟힌 칸은 하늘색 번쩍·떨림·수축, 사라진 칸은 비워 둠 (아래층이 비침) */
  function fillLayer(im, layer, dim) {
    const r = R3, sb = H.sb, tm = r.tmp, el = tm.m.elements, c = tm.c;
    const lo = sb.off[layer], hi = lo + sb.layers[layer].n, cx0 = H.cam.x, cz0 = H.cam.y, RR = R3.rad * R3.rad;
    const y0 = -layer * DY - TH3 / 2, base = tm.base[Math.min(tm.base.length - 1, layer)];
    let n = 0;
    for (let id = lo; id < hi && n < 258; id++) {
      const dx = H.cx[id] - cx0, dz = H.cy[id] - cz0;
      if (dx * dx + dz * dz > RR) continue;
      const s = H.st[id];
      if (s === 2) continue;
      let sc = 1, jx = 0, jz = 0, jy = 0;
      if (s === 1 && !dim) {
        const p = stepProg(id);
        sc = 1 - 0.16 * p;
        const flash = ((clk / (95 - 60 * p)) | 0) % 2 === 0;
        c.copy(flash ? tm.white : tm.sky);
        if (p > 0.6) { jx = (((clk / 35) | 0) % 2 ? 1 : -1) * 0.07; jz = (((clk / 45) | 0) % 2 ? 1 : -1) * 0.05; jy = -0.08 * p; }
      } else { c.copy(base); if (dim) c.lerp(tm.dim, 0.35); }
      el[0] = sc; el[5] = 1; el[10] = sc; el[15] = 1; el[1] = el[2] = el[3] = el[4] = el[6] = el[7] = el[8] = el[9] = el[11] = 0;
      el[12] = H.cx[id] + jx; el[13] = y0 + jy; el[14] = H.cy[id] + jz;
      im.setMatrixAt(n, tm.m); im.setColorAt(n, c);
      n++;
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- 들어오고 나가기
  function enter() {
    mount();
    wasPaused = !!S.paused;
    $('s-hex').classList.toggle('reduced', !!reduced);
    resize();
    init3d(); sync3d();
    if (!H.fall && H.ready) { /* 위치는 take 가 이미 맞춰 두었다 */ }
    paintSpec();
    cache.floor = cache.alive = cache.time = ''; cache.cd = -1;
    cancelAnimationFrame(raf);
    lastTs = 0;
    raf = requestAnimationFrame(frame);
    // 다시 접속했을 때: 서버가 기억하는 입력이 오래됐을 수 있으니 지금 입력을 한 번 더
    IN.sx = IN.sy = IN.sj = null;
    if (H.running && !spectator()) { IN.sx = 0; IN.sy = 0; IN.sj = IN.j; flush(); }
    requestAnimationFrame(() => requestAnimationFrame(resize));
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (mounted && H.ready) releaseAll(false);
  }

  /** hexGo: 판 시작 */
  function go(m) {
    if (typeof m.startAt === 'number') H.startAt = m.startAt;
    if (m.tickMs) H.tickMs = m.tickMs;
    if (m.durMs) H.durMs = m.durMs;
    H.running = true; H.ms = 0; H.msAt = performance.now();
    IN.j = 0; IN.sx = IN.sy = IN.sj = null;
    H.b.jbuf = 0; H.b.jcd = 0; H.b.jt = 0;
    cache.spec = '';
  }
  function paused() { releaseAll(false); }
  function resumed(m) {
    if (m && m.hex && typeof m.hex.startAt === 'number') H.startAt = m.hex.startAt;
    H.msAt = performance.now();
    // 멈춘 동안 서버가 마지막 입력을 기억하고 있으니 0 으로 맞춰 준다 (손가락이 아직 있으면 곧 다시 보낸다)
    if (H.ready && H.running && !spectator()) { IN.sx = 99; IN.sy = 99; IN.sj = IN.j; IN.x = IN.y = 0; doSend(); }
  }

  // ---------------------------------------------------------------- 카운트다운 · 최종 화면
  function countHtml() {
    return `<div class="bellbar"><span class="btag hex">${icon('stack-2')}땅 없애기</span></div><p>밟은 땅은 곧 사라져요!<br><b>멈추지 말고 달리고, 점프로 건너요</b></p>`;
  }

  function final(f, h) {
    const w = document.querySelector('.final-wrap');
    const box = $('finalHex');
    if (!h && S.style === 'hexrun' && H.ready) h = { win: !spectator(), winners: 1, start: H.start, lastedMs: H.lastedMs, durMs: H.durMs };   // 다시 접속해서 받은 최종 화면
    w.classList.toggle('hex', !!h);
    w.classList.remove('hex-win', 'hex-out');
    if (!h) { box.hidden = true; box.innerHTML = ''; return false; }
    const early = !!f.early;
    const win = !!h.win;
    const lasted = Math.max(0, Math.round((h.lastedMs || 0) / 100) / 10);
    w.classList.add(win ? 'hex-win' : 'hex-out');
    $('finalLbl').textContent = '땅 없애기 결과';
    $('finalRankB').hidden = true;
    $('finalLast').hidden = false;
    const dur = Math.round((h.durMs || H.durMs) / 1000);
    if (win) {
      const others = Math.max(0, (h.winners || 1) - 1);
      $('finalLast').textContent = early ? '끝까지 서 있었어요!' : '살아남았어요!';
      $('finalOf').textContent = '';
      box.innerHTML = `<div class="tf-tile hx-t" style="--fc:${look(0).face};--fd:${look(0).side}"><span class="tf-hex">${icon('trophy', '', 2.2)}</span></div><div class="tf-t"><b class="display">${early ? '중간까지 버텼어요!' : '우승!'}</b><span>${early ? '선생님이 중간에 끝냈어요' : `${Math.round(lasted)}초 동안 땅 위에 남았어요`}${others ? ` · 친구 ${others}명과 함께` : ''}</span></div>`;
    } else {
      $('finalLast').textContent = lasted > 0 ? `${Math.round(lasted)}초 버텼어요!` : '구경하며 함께했어요!';
      const rk = f.rank >= 1 && f.rank <= 3 ? `${f.of ?? S.count}명 중 ${f.rank}등 · ` : '';
      $('finalOf').textContent = `${rk}다음엔 더 오래 버텨 봐요!`;
      box.innerHTML = `<div class="tf-tile out"><span class="tf-hex">${icon('arrow-down', '', 2.6)}</span></div><div class="tf-t"><b class="display">땅이 사라졌어요</b><span>${lasted > 0 ? `${dur}초 중 ${Math.round(lasted)}초를 버텼어요` : '그래도 끝까지 함께했어요'}</span></div>`;
    }
    box.hidden = false;
    return win;
  }

  try { if (window.__hexDbg) window.__hexFinal = final; } catch { /* 점검용 */ }
  return { reset, take, tick, go, paused, resumed, enter, stop, countHtml, final, H };
}
