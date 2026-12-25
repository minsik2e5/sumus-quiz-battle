// 땅 없애기 (폰): 조이스틱 · 점프 · 내 주변 미니맵 · 즉시 반응(예측) · 관전/최종 문구
// 규칙·메시지: docs/TILE-ACTION-SPEC.md, docs/HEXRUN-PROTOCOL.md. play.js 는 S.style === 'hexrun' 일 때만 여기를 부른다.
// 이동 물리는 서버와 같은 /shared/hexmove.js — 폰이 매 프레임 같은 계산으로 내 캐릭터를 먼저 움직이고, 서버 위치(100ms마다)가 오면 부드럽게 맞춘다.
// 그림은 캔버스 한 장(타일 수십 개 + 점 몇 개)이라 오래된 폰에서도 가볍다.
import { stackBoard, hexXY } from '/shared/hex.js';
import { MV, newBody, fastMV, stepBody, xyToHex, clampInput } from '/shared/hexmove.js';
import { cachedAvatar, colorHex } from './avatar.js';
import { TEAM_COLORS, TEAM_NAMES } from '/shared/protocol.js';
import { logError } from '/shared/errlog.js';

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
const GAIN = 0.15;        // 서버 위치와 어긋났을 때 한 번(100ms)에 끌어당기는 비율 (작은 오차는 무시하고, 그 위쪽만 천천히)
const DEAD_MOVE = 0.3;    // 움직이는 중: 이 이하의 오차는 무시
const DEAD_STILL = 0.8;   // 가만히 서 있을 때: 이 이하의 오차는 서버 위치가 조금 달라도 점·카메라를 움직이지 않는다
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
    stat: { n: 0, sum: 0, max: 0, snaps: 0 }, others: new Map(), items: new Map(), stars: new Map(), fl: 0, buffT: [0, 0], buffMs: 4000, hasFx: false, map: 'full', squash: 0, air: false, cam: { x: 0, y: 0 }, camSnap: true, ringP: 0,
  };
  S.hex = H;
  try { if (/[?&]dbg\b/.test(location.search)) window.__hexDbg = H; } catch { /* 점검용 */ }
  let clk = 0;                                       // 판 안의 내 시계(ms). 멈춤 중에는 가지 않는다
  let raf = 0, lastTs = 0, mounted = false, wasPaused = false, unconfAt = 0, msgTimer = 0, hintAt = 0;
  const E = {};                                      // 자주 쓰는 요소
  const unconf = new Set();                          // 내가 먼저 밟았다고 표시했지만 서버가 아직 확인하지 않은 칸
  const IN = { x: 0, y: 0, rx: 0, ry: 0, j: 0, sx: null, sy: null, sj: null, lastSend: 0, timer: 0, kx: 0, ky: 0 };   // 입력 (x,y: -100~100 정수)
  const ST = { pid: null, ox: 0, oy: 0, R: 56, lastEv: 0, touches: -1 };     // 조이스틱 손가락
  const cache = { team: '', round: '', tense: false, wname: '', cheerCd: -1, rule: '', cnt: '', note: '', floor: '', alive: '', time: '', cd: -1, ready: null, urgent: null, spec: '' };
  let avImg = null, avSig = '';
  const R3 = { ready: false, loading: false, failed: false, off: false, on: false, camA: -Math.PI / 2, camY: undefined, q: 2, qT0: 0, qSum: 0, qN: 0, qGood: 0, fps: 0, sc: null, boardKey: '' };
  const DG = { samples: [], corrN: 0, corrSum: 0, corrMax: 0, snaps: 0, ignored: 0, srv: null, fps: 60, at: 0 };
  H.diag = DG; H.in = null;
  H.r3 = R3; H.team = null; H.emotes = []; H.crew = []; H.watch = -1;

  const FX_NAME = ['깃털 발', '번개 신발'], FX_SAY = ['깃털 발! 땅이 안 깨져요', '번개 신발! 빨라져요'];
  const PV = () => H.mv || MV;                       // 서버가 난이도별로 준 이동 물리 (없으면 기본값)
  const live = () => H.running || H.pre;            // 입력·예측을 하는 때 (진행 중 + 연습/카운트다운)
  const myId = () => (H.sb ? cellOf(H.layer, H.b.x, H.b.y) : -1);
  function cellOf(layer, x, y) { const h = xyToHex(x, y); return H.sb.at(layer, h.q, h.r); }
  const spectator = () => H.me < 0 || H.out;
  const canPlay = () => H.ready && live() && !S.paused && !spectator() && S.screen === 's-hex';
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
    if (b.mv && typeof b.mv === 'object') H.mv = b.mv;
    H.level = b.level || H.level;
    H.round = b.round || 1; H.rounds = b.rounds || 1;
    if (b.team && Array.isArray(b.team.of)) H.team = b.team;
    H.practiceUntil = b.practiceUntil || 0; H.goAt = b.goAt || 0;
    H.pre = !H.running && !H.over && H.practiceUntil > 0;
    if (typeof b.ms === 'number') { H.ms = b.ms; H.msAt = performance.now(); }
    if (Array.isArray(b.roster)) H.roster = b.roster.slice();
    if (b.you && typeof b.you === 'object') { H.me = b.you.i ?? -1; H.out = !!b.you.out; }
    else if (S.pid != null && H.roster.length) { H.me = H.roster.indexOf(S.pid); H.out = false; }
    H.joinedLate = H.me < 0;
    if (H.me < 0) H.out = true;
    if (typeof b.tl === 'string') applyTl(b.tl);
    H.ready = true;
    H.map = b.map || 'full'; H.hasFx = !!b.fx; H.buffMs = (b.fx && b.fx.buffMs) || 4000; H.fl = 0; H.buffT = [0, 0];
    H.items.clear(); H.stars.clear();
    for (const it of (b.fx && b.fx.items) || []) H.items.set(it[0], { c: it[1], k: it[2] });
    for (const s of (b.fx && b.fx.stars) || []) H.stars.set(s[0], { t0: clk - 500, t1: clk + s[1] * H.tickMs });
    if (Array.isArray(b.pl)) takePlayers(b.pl, true);
    if (H.out && H.me >= 0 && !H.lastedMs) H.lastedMs = H.ms;
    cache.spec = '';
    if (Array.isArray(b.crew)) H.crew = b.crew;
    H.block = b; if (R3.sc) syncScene(false);
  }

  /** 새 판 (카운트다운): 지난 판 기록을 지운다 */
  function reset() {
    stop();
    Object.assign(H, { team: null, crew: [], watch: -1, mv: null, pre: false, practiceUntil: 0, goAt: 0, lastPl: null, ready: false, key: '', sb: null, roster: [], me: -1, out: false, lastedMs: 0, joinedLate: false, running: false, over: null, fall: null, hist: [], others: new Map(), squash: 0, air: false, camSnap: true, ms: 0 });
    H.b = newBody();
    unconf.clear();
    IN.j = 0; IN.sx = IN.sy = IN.sj = null;
    cache.spec = '';
    R3.boardKey = ''; H.block = null; if (R3.sc) { try { R3.sc.stop(); } catch { /* */ } }
  }

  // ---------------------------------------------------------------- 서버 위치 받기
  function takePlayers(pl, hard) {
    const seen = new Set();
    for (const q of pl) {
      const i = q[0];
      seen.add(i);
      if (i === H.me) { myFx(q[4] === 3 ? 0 : q[8] | 0); serverMe(q, hard); continue; }
      if (q[4] === 3) { H.others.delete(i); continue; }
      const o = H.others.get(i);
      const v = { x: q[1] / 100, y: q[2] / 100, layer: q[3], mode: q[4], prog: q[5] / 100, vx: q[6] / 100, vy: q[7] / 100, at: clk };
      if (o) { Object.assign(o, v); if (o.layer !== o.dl) { o.dx = v.x; o.dy = v.y; o.dl = v.layer; } }
      else H.others.set(i, { ...v, dx: v.x, dy: v.y, dl: v.layer });
    }
  }

  /** 내 아이템 효과 (1 깃털 발 · 2 번개 신발): 서버가 위치 줄에 실어 보낸 값 그대로 */
  function myFx(fl) {
    for (const k of [0, 1]) if ((fl & (1 << k)) && !(H.fl & (1 << k))) H.buffT[k] = clk;
    H.fl = fl;
  }
  const near2 = (c, d) => H.sb && H.sb.cells[c] && H.sb.cells[c].layer === H.layer && Math.hypot(H.cx[c] - H.b.x, H.cy[c] - H.b.y) < d;
  function fxEvent(e) {
    if (e[0] === 4) H.items.set(e[1], { c: e[2], k: e[3] });
    else if (e[0] === 5) {
      const it = H.items.get(e[1]); H.items.delete(e[1]);
      if (it && e[2] === H.me && !spectator()) { H.buffT[it.k] = clk; say(FX_SAY[it.k], 1500, 'fx' + it.k); snd('item', { vol: 0.8 }); hap('item'); }
    } else if (e[0] === 6) {
      H.stars.set(e[1], { t0: clk, t1: clk + e[2] * H.tickMs });
      if (!spectator() && near2(e[1], 5.5)) { say(near2(e[1], 3.4) ? '별똥별! 피해요!' : '근처에 별똥별!', 1100, 'warn'); snd('whoosh', { vol: 0.5 }); hap('tick'); }
    } else if (e[0] === 7) { H.stars.delete(e[1]); if (near2(e[1], 7)) { snd('bossHit', { vol: 0.6 }); if (!spectator()) hap('tap'); } }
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
    if (layer !== H.layer) H.layer = layer;   // 카메라는 순간 이동하지 않고 따라가며 부드럽게
    const b = H.b;
    b.x = x; b.y = y; b.vx = vx || 0; b.vy = vy || 0;
    H.hist.length = 0;
  }

  function startFall(layer, x, y, prog, prov) {
    const had = H.fall && H.fall.fx;
    H.fall = { from: layer, t0: clk, prov: !!prov, srv: prog || 0, at: clk, fx: true };
    const b = H.b;
    if (!prov) { b.x = x; b.y = y; if (layer !== H.layer) H.layer = layer; }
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
    H.squash = 1;   // 착지: 카메라는 이징으로 따라간다 (순간 이동 금지)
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
    DG.srv = { x: sx, y: sy };
    // 진단: 서버가 '땅 위를 달리는 중'(mode 0)이라는데 그 아래 칸이 화면상 사라진 상태가 500ms 넘게 이어지면 기록 (바닥을 뚫고 가는 것처럼 보이는 원인 추적용)
    if (mode === 0 && H.sb && H.st) {
      const cid = cellOf(layer, sx, sy);
      if (cid >= 0 && H.st[cid] === 2) {
        if (!DG.holeT0) DG.holeT0 = clk;
        else if (clk - DG.holeT0 > 500 && !DG.holeCnt) { DG.holes = (DG.holes || 0) + 1; DG.holeLast = { x: +sx.toFixed(2), y: +sy.toFixed(2), layer, k: H.k ?? null, cell: cid }; DG.holeCnt = true; }
      } else { DG.holeT0 = 0; DG.holeCnt = false; }
    }
    if (hard) { H.camSnap = true; snap(layer, sx, sy, svx, svy); return; }
    if (layer !== H.layer) { snap(layer, sx, sy, svx, svy); return; }
    // 서버 위치는 왕복 시간만큼 늦다: 그만큼 전의 내 위치와 비교한다
    const hp = histAt(performance.now() - H.L * 1000) || { x: H.b.x, y: H.b.y };
    const ex = sx - hp.x, ey = sy - hp.y, e = Math.hypot(ex, ey);
    const sd = H.stat; sd.n++; sd.sum += e; sd.max = Math.max(sd.max, e);   // 점검용 통계
    const b = H.b, still = !IN.x && !IN.y && Math.hypot(b.vx, b.vy) < 0.3 && b.jt <= 0;   // 가만히 서 있음
    if (e > SNAP) { sd.snaps++; DG.snaps++; DG.corrN++; DG.corrSum += e; DG.corrMax = Math.max(DG.corrMax, e); snap(layer, sx + svx * H.L, sy + svy * H.L, svx, svy); return; }   // 크게 어긋남: 순간 이동
    DG.last = [+e.toFixed(2), +sx.toFixed(2), +sy.toFixed(2), +hp.x.toFixed(2), +hp.y.toFixed(2), still ? 1 : 0, H.hist.length];
    const dead = still ? DEAD_STILL : DEAD_MOVE;
    if (e <= dead) { DG.ignored++; return; }   // 작은 오차는 무시
    const k = GAIN * (e - dead) / e;           // 기준 위쪽만 아주 천천히
    b.x += ex * k; b.y += ey * k;
    DG.corrN++; DG.corrSum += e * k; DG.corrMax = Math.max(DG.corrMax, e);
  }

  /** 서버 틱(100ms마다): 칸 상태 · 위치 · 사건 */
  function tick(m) {
    if (!H.ready || !H.sb) return;
    const tp = performance.now();
    if (R3.sc) { try { R3.sc.applyTick(m); } catch (e) { console.warn('[hexrun] applyTick', e); } }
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
    for (const e of m.ev || []) if (e[0] >= 4) fxEvent(e);
    let near = false;
    for (const id of m.g || []) {
      if (st[id] === 2) continue;
      st[id] = 2; H.mine[id] = 0; unconf.delete(id);
      if (H.sb.cells[id].layer === H.layer && Math.hypot(H.cx[id] - H.b.x, H.cy[id] - H.b.y) < 4.5) near = true;
    }
    if (near && !spectator()) snd('crack', { vol: 0.5 });
    if (m.ta && H.team) H.team.alive = m.ta;
    if (Array.isArray(m.p)) { takePlayers(m.p, false); H.lastPl = m.p; }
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
    if (!H.ready || !live()) return;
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
    else if (live() && (IN.sx !== 0 || IN.sy !== 0)) flush(40);   // 손가락을 뗌: 0 을 반드시 한 번 (직전 전송과 40ms 이상 떼어서)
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
    H.b.jbuf = PV().JBUF;          // 서버와 똑같이: 누르면 0.25초 동안 기억
    if (E.jumpBtn) { E.jumpBtn.classList.remove('hit'); void E.jumpBtn.offsetWidth; E.jumpBtn.classList.add('hit'); }
    if (H.b.jcd > PV().JBUF) hap('tick');   // 아직 쿨타임 (이번 누름은 안 먹힘)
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
  <span class="hx-chip hx-team" id="hxTeam" hidden></span>
  <span class="hx-chip hx-round" id="hxRound" hidden></span>
  <span class="hx-chip hx-alive">${icon('users')}<b class="num" id="hxAlive"></b></span>
  <span class="hx-chip hx-time"><b class="num display" id="hxTime"></b></span>
</header>
<div class="hx-mapwrap" id="hxMapWrap">
  <div class="hx-note" id="hxNote" hidden></div>
  <div class="hx-buffs" id="hxBuffs"></div>
  <div class="hx-rule card" id="hxRule" hidden></div>
  <div class="hx-count display" id="hxCount" hidden></div>
  <div class="hx-card" id="hxCard"><canvas id="hxMap" aria-label="내 주변 지도"></canvas><div class="hx-msg" id="hxMsg"></div></div>
  <div class="hx-spec card" id="hxSpec" hidden></div>
</div>
<div class="hx-emos" id="hxEmo"></div>
<div class="hx-me" id="hxMe" hidden><span>나</span><i></i></div>
<div class="hx-log" id="hxLog" hidden><div class="hl-top"><b>진단 로그 (최근 30초)</b><button type="button" id="hxLogClose">닫기</button></div><pre id="hxLogPre"></pre><button class="btn pink" type="button" id="hxLogSend">서버 로그로 보내기</button></div>
<div class="hx-corners" id="hxCorner"></div>
<div class="hx-watch" id="hxWatch" hidden>
  <div class="hx-wrow"><button class="hx-wb" id="hxPrev" type="button" aria-label="이전 친구">${icon('chevron-left', '', 2.8)}</button><b class="display" id="hxWName"></b><button class="hx-wb" id="hxNext" type="button" aria-label="다음 친구">${icon('chevron-right', '', 2.8)}</button></div>
  <div class="hx-cheers" id="hxCheers">
    <button type="button" data-k="heart" class="k-heart" aria-label="하트 응원">${icon('heart', '', 2.4)}</button>
    <button type="button" data-k="clap" class="k-clap" aria-label="박수 응원">${icon('thumb-up', '', 2.4)}</button>
    <button type="button" data-k="fire" class="k-fire" aria-label="불꽃 응원">${icon('flame', '', 2.4)}</button>
    <button type="button" data-k="laugh" class="k-laugh" aria-label="웃음 응원">${icon('mood-xd', '', 2.4)}</button>
  </div>
</div>
<div class="hx-pad" id="hxPad">
  <div class="hx-stick" id="hxStick"><div class="hx-base" id="hxBase"><i class="hx-knob" id="hxKnob"></i></div><span class="hx-hint">여기를 눌러 움직여요</span></div>
  <div class="hx-jumpz" id="hxJumpZ"><button class="hx-jump" id="hxJump" type="button" aria-label="점프"><span class="hx-cd"></span><span class="hx-jl">${icon('arrow-big-up', '', 2.6)}<b class="display">점프</b></span></button></div>
</div>`;
    for (const id of ['hxMe', 'hxLog', 'hxLogClose', 'hxLogPre', 'hxLogSend', 'hxFloor', 'hxTeam', 'hxRound', 'hxNote', 'hxBuffs', 'hxRule', 'hxCount', 'hxEmo', 'hxCorner', 'hxWatch', 'hxPrev', 'hxNext', 'hxWName', 'hxCheers', 'hxAlive', 'hxTime', 'hxMapWrap', 'hxCard', 'hxMap', 'hxMsg', 'hxSpec', 'hxPad', 'hxStick', 'hxBase', 'hxKnob', 'hxJumpZ', 'hxJump']) E[id] = $(id);
    E.stickZone = E.hxStick; E.jumpZone = E.hxJumpZ; E.jumpBtn = E.hxJump; E.g = E.hxMap.getContext('2d'); E.U = 18; E.w = 300; E.h = 300; E.dpr = 1;
    bindControls();
    H.in = IN;
    bindDiag();
    E.hxPrev.addEventListener('click', () => stepWatch(-1));
    E.hxNext.addEventListener('click', () => stepWatch(1));
    E.hxCheers.addEventListener('pointerdown', (e) => { const b = e.target.closest('button[data-k]'); if (b) { e.preventDefault(); sendCheer(b.dataset.k); } });
    E.hxMapWrap.addEventListener('pointerup', (e) => { if (spectator() && R3.on && !e.target.closest('button')) stepWatch(1); });   // 화면을 톡 치면 다음 친구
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
    // 조이스틱 시작: 원점은 손가락이 닿은 바로 그 점 (안쪽으로 밀어 넣지 않는다 → 처음부터 한쪽으로 기우는 일이 없음). 링 그림만 화면 안으로 보정
    const startStick = (e) => {
      ST.pid = e.pointerId; ST.lastEv = performance.now(); ST.moving = false; ST.rej = null;
      try { z.setPointerCapture(e.pointerId); } catch { /* */ }
      ST.ox = e.clientX; ST.oy = e.clientY;
      const r = z.getBoundingClientRect(), m = ST.R + 6;
      ST.bx = r.width > m * 2 ? clamp(ST.ox, r.left + m, r.right - m) : r.left + r.width / 2;
      ST.by = r.height > m * 2 ? clamp(ST.oy, r.top + m, r.bottom - m) : r.top + r.height / 2;
      z.classList.add('on');
      placeBase({ x: ST.bx, y: ST.by });
      dragStick(e);
    };
    // 손바닥으로만 거른다: 화면 가장자리(약 16px 안)에 닿았고 + 접촉이 아주 클 때(≥110px) = 쥐는 손. 작은 접촉은 가장자리여도 '가장자리' 로만 보류했다가
    // 손가락이 안쪽(28px 밖)으로 들어오면 그때부터 조이스틱으로 인정한다. 접촉 크기만으로는 거르지 않는다(안드로이드는 평범한 엄지도 폭 40px 이상으로 잡힘)
    const EDGE = 16, INNER = 28, PALM = 110;
    const insideSafe = (x, y) => x >= INNER && x <= window.innerWidth - INNER && y <= window.innerHeight - INNER;
    const nearEdge = (x, y) => x < EDGE || x > window.innerWidth - EDGE || y > window.innerHeight - EDGE;
    const bigContact = (e) => (e.pointerType === 'touch' || e.pointerType === 'pen') && ((e.width || 0) >= PALM || (e.height || 0) >= PALM);
    z.addEventListener('pointerdown', (e) => {
      if (!canPlay()) return;
      if (ST.pid != null) {   // 이전 손가락이 풀리지 않고 남은 경우(400ms 넘게 소식 없음)는 정리하고 새 터치를 받는다
        if (performance.now() - ST.lastEv <= 400) return;
        DG.stale = (DG.stale || 0) + 1; releaseAll(true);
      }
      e.preventDefault();
      DG.ptr = { x: Math.round(e.clientX), y: Math.round(e.clientY), w: Math.round(e.width || 0), h: Math.round(e.height || 0), t: e.pointerType || '' };
      const edge = nearEdge(e.clientX, e.clientY), big = bigContact(e);
      if (edge && big) { DG.palm = (DG.palm || 0) + 1; DG.last = 'palm'; ST.rej = { id: e.pointerId, why: 'palm' }; return; }
      if (edge) { DG.edge = (DG.edge || 0) + 1; DG.last = 'edge'; ST.rej = { id: e.pointerId, why: 'edge' }; return; }
      if ((e.width || 0) >= 260 || (e.height || 0) >= 260) { DG.size = (DG.size || 0) + 1; DG.last = 'size'; ST.rej = { id: e.pointerId, why: 'size' }; return; }
      startStick(e);
    });
    // 보류한 터치(가장자리 시작)가 안쪽으로 들어오면 그 지점을 원점으로 시작
    z.addEventListener('pointermove', (e) => {
      if (ST.pid == null && ST.rej && e.pointerId === ST.rej.id && canPlay() && ST.rej.why !== 'palm' && ST.rej.why !== 'size' && insideSafe(e.clientX, e.clientY) && !bigContact(e)) { e.preventDefault(); DG.late = (DG.late || 0) + 1; startStick(e); }
    });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === ST.pid) { e.preventDefault(); ST.lastEv = performance.now(); dragStick(e); } });
    const up = (e) => { if (e.pointerId === ST.pid) { releaseAll(true); } };
    z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); z.addEventListener('lostpointercapture', up);

    // 유령 입력 방어: 화면 어디서든 손가락이 떨어지거나 취소되면 정리하고, 소식이 끊긴 채 손가락이 없는 것으로 보이면 0 으로
    for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) document.addEventListener(ev, (e) => { ST.touches = e.touches ? e.touches.length : ST.touches; }, { passive: true, capture: true });
    document.addEventListener('touchcancel', () => { if (ST.pid != null) releaseAll(true); }, true);
    document.addEventListener('pointercancel', (e) => { if (e.pointerId === ST.pid) releaseAll(true); }, true);
    document.addEventListener('pointerup', (e) => { if (e.pointerId === ST.pid) releaseAll(true); }, true);
    setInterval(() => {
      if (ST.pid == null || performance.now() - ST.lastEv < 350) return;
      let cap = true; try { cap = z.hasPointerCapture(ST.pid); } catch { /* */ }
      if (!cap || ST.touches === 0) { DG.ghost = (DG.ghost || 0) + 1; releaseAll(true); }   // 가만히 누르고 있는 손가락은 캡처가 살아 있어 유지된다
    }, 120);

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
      ST.bx += dx * k; ST.by += dy * k;
      placeBase({ x: ST.bx, y: ST.by });
    }
    const dx2 = e.clientX - ST.ox, dy2 = e.clientY - ST.oy, l2 = Math.hypot(dx2, dy2) || 1;
    const mag = Math.min(1, l2 / ST.R);   // 입력은 진짜 원점 기준, 반경에서 포화
    // 노브 그림은 보이는 링 중심 기준으로 반경 안에 가둔다 (링과 늘 이어져 보임)
    const kx = e.clientX - ST.bx, ky = e.clientY - ST.by, kl = Math.hypot(kx, ky) || 1;
    moveKnob((kx / kl) * Math.min(kl, ST.R), (ky / kl) * Math.min(kl, ST.R));
    // 데드존 + 히스테리시스: 처음엔 반경의 19% 넘게 움직여야 달리기 시작, 한 번 달린 뒤엔 12% 아래로 내려가야 멈춤
    const DEAD = ST.moving ? 0.12 : 0.19;
    ST.moving = mag >= DEAD;
    DG.ptr = { ...(DG.ptr || {}), ox: Math.round(ST.ox), oy: Math.round(ST.oy), mag: +mag.toFixed(2) };
    const m = mag < DEAD ? 0 : (mag - DEAD) / (1 - DEAD);
    setStick(Math.round((dx2 / l2) * m * 100), Math.round((dy2 / l2) * m * 100));
  }

  // ---------------------------------------------------------------- 진단 장치: 시간 칩을 3초 길게 누르면 최근 30초 로그 패널
  function pushSample() {
    const b = H.b, sv = DG.srv;
    DG.samples.push([+(clk / 1000).toFixed(1), Math.round(IN.x), Math.round(IN.y), IN.j, +b.x.toFixed(2), +b.y.toFixed(2), sv ? +sv.x.toFixed(2) : null, sv ? +sv.y.toFixed(2) : null, DG.corrN, +DG.corrSum.toFixed(2), Math.round(DG.fps), R3.q, S.status || '', +Math.hypot(b.vx, b.vy).toFixed(1)]);
    if (DG.samples.length > 60) DG.samples.shift();
  }
  function diagText() {
    const rows = DG.samples.slice(-14).map((r) => `${r[0]}s 입력(${r[1]},${r[2]},j${r[3]}) 내(${r[4]},${r[5]}) 서버(${r[6]},${r[7]}) 속도${r[13]} 보정${r[8]}회/${r[9]} fps${r[10]} q${r[11]} ${r[12]}`);
    const pt = DG.ptr ? `\n손가락 (${DG.ptr.x},${DG.ptr.y}) 원점 (${DG.ptr.ox ?? '-'},${DG.ptr.oy ?? '-'}) 접촉 ${DG.ptr.w}×${DG.ptr.h} ${DG.ptr.t} 기울기 ${DG.ptr.mag ?? '-'} · 거른 터치 palm ${DG.palm || 0} / edge ${DG.edge || 0} / size ${DG.size || 0} · 늦게 인정 ${DG.late || 0} · 묵은 손가락 정리 ${DG.stale || 0} · 화면 ${window.innerWidth}×${window.innerHeight}` : '';
    return `보정 ${DG.corrN}회 (합 ${DG.corrSum.toFixed(2)}, 최대 ${DG.corrMax.toFixed(2)}) · 순간이동 ${DG.snaps} · 무시 ${DG.ignored} · 유령입력 ${DG.ghost || 0}${pt}\n땅 없는 곳 서있음(서버 기준 500ms↑) ${DG.holes || 0}회${DG.holeLast ? ` 마지막 (${DG.holeLast.x},${DG.holeLast.y}) 층${DG.holeLast.layer} 틱${DG.holeLast.k}` : ''}\n품질 ${R3.q} · fps ${Math.round(DG.fps)} · ${S.status || '-'} · 난이도 ${H.level || '-'}\n` + rows.join('\n');
  }
  function bindDiag() {
    const chip = E.hxTime.parentNode;
    let t = 0;
    const open = () => { E.hxLog.hidden = false; E.hxLogPre.textContent = diagText(); clearInterval(DG.iv); DG.iv = setInterval(() => { if (E.hxLog.hidden) clearInterval(DG.iv); else E.hxLogPre.textContent = diagText(); }, 700); };
    chip.style.pointerEvents = 'auto';
    chip.addEventListener('pointerdown', () => { clearTimeout(t); t = setTimeout(open, 3000); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) chip.addEventListener(ev, () => clearTimeout(t));
    E.hxLogClose.addEventListener('click', () => { E.hxLog.hidden = true; });
    E.hxLogSend.addEventListener('click', () => {
      // 개인정보 없이: 이름·pid·방 코드는 넣지 않는다
      const body = JSON.stringify({ v: 1, lvl: H.level, q: R3.q, fps: Math.round(DG.fps), st: S.status, corr: [DG.corrN, +DG.corrSum.toFixed(2), +DG.corrMax.toFixed(2), DG.snaps, DG.ignored, DG.ghost || 0], cols: 't,ix,iy,j,mx,my,sx,sy,corrN,corrSum,fps,q,st,v', s: DG.samples.filter((_, i) => i % 2 === 0).slice(-30) });
      logError('hexrun 진단 ' + new Date().toISOString().slice(11, 19), body);
      E.hxLogSend.textContent = '보냈어요!'; setTimeout(() => { E.hxLogSend.textContent = '서버 로그로 보내기'; }, 1800);
    });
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
    // 손가락이 없을 때도 조이스틱(링+노브)을 왼쪽 아래에 늘 보이게 둔다 — 연습·3-2-1·본 게임 모두 (화면 크기가 바뀌어도 따라가도록 주기적으로 자리 갱신)
    if (ST.pid == null && E.stickZone && (ts - (ST.idleAt || 0) > 400)) { ST.idleAt = ts; placeBase(null); moveKnob(0, 0); }
    DG.fps = DG.fps * 0.95 + (1000 / Math.max(8, dtms)) * 0.05;
    if (H.ready && live() && clk - DG.at >= 500) { DG.at = clk; pushSample(); }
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
    if (!live()) return;
    const inp = clampInput(IN.x / 100, IN.y / 100);
    let rem = dt;
    while (rem > 1e-6 && !H.fall) {
      const d = Math.min(0.05, rem); rem -= d;
      const wasAir = b.jt > 0;
      if (stepBody(b, inp, d, H.fl & 2 ? fastMV(PV()) : PV())) { snd('jump', { vol: 0.6 }); hap('select'); H.air = true; }
      if (wasAir && b.jt <= 0) { H.air = false; H.squash = 1; snd('land', { vol: 0.5 }); hap('tap'); }
      stepOn();
    }
    H.hist.push({ t: performance.now(), x: b.x, y: b.y });
    while (H.hist.length > 2 && performance.now() - H.hist[0].t > 900) H.hist.shift();
    // 서 있는데 발 아래 칸이 사라지려 한다 → 움직이라고 알려 준다
    const id = myId();
    if (!H.pre && id >= 0 && H.st[id] === 1 && b.jt <= 0 && Math.hypot(b.vx, b.vy) < 0.5 && clk - hintAt > 700) { hintAt = clk; say('움직여요!', 600, 'warn'); hap('tick'); }
  }

  /** 발 아래: 멀쩡하면 밟힘으로 먼저 표시, 사라졌거나 판 밖이면 먼저 떨어지기 시작 (서버가 곧 확정) */
  function stepOn() {
    const b = H.b;
    if (b.jt > 0 || H.fall) return;
    const id = myId();
    if (H.pre) {   // 연습 중엔 땅이 안 깨진다. 빈 곳·판 밖이면 서버와 똑같이 제일 가까운 땅으로 돌아온다
      if (id < 0 || H.st[id] === 2) {
        let best = -1, bd = 1e9; const lo = H.sb.off[H.layer], hi = lo + H.sb.layers[H.layer].n;
        for (let c = lo; c < hi; c++) { if (H.st[c] === 2) continue; const d = (H.cx[c] - b.x) ** 2 + (H.cy[c] - b.y) ** 2; if (d < bd) { bd = d; best = c; } }
        if (best >= 0) { b.x = H.cx[best]; b.y = H.cy[best]; b.vx = b.vy = 0; }
      }
      return;
    }
    if (id < 0 || H.st[id] === 2) { startFall(H.layer, b.x, b.y, 0, true); return; }
    if (H.st[id] === 0 && !(H.fl & 1)) {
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
    // 팀전: 내 팀 색 칩 + 우리 팀 생존 수 (모두 탈락하면 회색)
    const myT = myTeam(), tn = myT != null && H.team ? (H.team.alive && H.team.alive[myT]) ?? 0 : null;
    const tkey = myT == null ? '' : `${myT}:${tn}`;
    if (tkey !== cache.team) {
      cache.team = tkey; E.hxTeam.hidden = !tkey;
      if (tkey) { E.hxTeam.textContent = `우리 팀 생존 ${tn}명`; E.hxTeam.style.background = tn > 0 ? TEAM_COLORS[myT] : '#C9C4CF'; E.hxTeam.style.color = '#fff'; }
    }
    const rtxt = H.rounds > 1 ? `${H.round}/${H.rounds}판` : '';
    if (rtxt !== cache.round) { cache.round = rtxt; E.hxRound.hidden = !rtxt; E.hxRound.textContent = rtxt; }
    // 긴장: 시작 인원이 6명 이상이고 생존자 5명 이하면 가장자리가 맥박처럼 붉어지고 1초마다 살짝 진동
    const tense = H.running && !S.paused && !out && H.start > 5 && H.alive > 0 && H.alive <= 5;
    if (tense !== cache.tense) { cache.tense = tense; $('s-hex').classList.toggle('tense', tense); }
    if (tense && performance.now() - (H.beatAt || 0) > 1000) { H.beatAt = performance.now(); hap('tick'); }
    const al = `${H.alive}/${H.start}`;
    if (al !== cache.alive) { cache.alive = al; E.hxAlive.textContent = al; }
    const left = Math.max(0, Math.ceil((H.durMs - elapsedMs()) / 1000));
    const tt = H.running || H.over ? fmtT(left) : fmtT(Math.round(H.durMs / 1000));
    paintPre();
    if (tt !== cache.time) { cache.time = tt; E.hxTime.textContent = tt; }
    const urgent = H.running && left <= 10;
    if (urgent !== cache.urgent) { cache.urgent = urgent; E.hxTime.parentNode.classList.toggle('urgent', urgent); }
    const jcd = H.b.jcd > 0 ? 1 - H.b.jcd / PV().JUMP_CD : 1;
    const cdv = Math.round(jcd * 50) / 50;
    if (cdv !== cache.cd) { cache.cd = cdv; E.jumpBtn.style.setProperty('--cd', String(cdv)); }
    const rd = H.b.jcd <= 0 && H.b.jt <= 0;
    if (rd !== cache.ready) { cache.ready = rd; E.jumpBtn.classList.toggle('ready', rd); }
    // 아이템 효과: 남은 시간 막대
    const bf = out ? 0 : H.fl;
    if (bf !== cache.bf) { cache.bf = bf; E.hxBuffs.innerHTML = [0, 1].filter((k) => bf & (1 << k)).map((k) => `<span class="b${k}">${FX_NAME[k]}<i data-k="${k}"></i></span>`).join(''); }
    if (bf) for (const el of E.hxBuffs.querySelectorAll('i')) el.style.transform = `scaleX(${clamp(1 - (clk - H.buffT[+el.dataset.k]) / H.buffMs, 0, 1).toFixed(3)})`;
    if (out) paintSpec(true);
    // 관전 바: 친구 이름 · 번호, 응원 쿨타임
    const wv = out && R3.on;
    if (E.hxWatch.hidden === wv) E.hxWatch.hidden = !wv;
    if (wv) {
      const l = watchList(), k = l.indexOf(H.watch), c = H.crew && H.crew[H.watch];
      const nm = l.length ? `${(c && c.name) || '친구'} · ${k + 1}/${l.length}` : '끝났어요';
      if (nm !== cache.wname) { cache.wname = nm; E.hxWName.textContent = nm; }
      const cd = clamp((performance.now() - (H.cheerAt || -1e9)) / 1000, 0, 1), cq = Math.round(cd * 20) / 20;
      if (cq !== cache.cheerCd) { cache.cheerCd = cq; E.hxCheers.style.setProperty('--cd', String(cq)); E.hxCheers.classList.toggle('cool', cq < 1); }
    }
    // 입력이 안 되는 이유 / 연결 상태 한 줄
    let note = '', bad = false, big = false;
    if (S.joined && S.status && S.status !== 'open' && S.status !== 'idle') { note = '연결이 끊겼어요, 다시 연결 중…'; bad = true; }
    else if (S.paused) note = '선생님이 잠깐 멈췄어요';
    else if (out && H.joinedLate) { note = '지금 판은 구경만 해요 · 다음 판부터 같이 해요'; big = true; }
    else if (out && R3.on) note = H.joinedLate ? '구경 중이에요 · 친구를 응원해요' : `${Math.round((H.lastedMs || 0) / 1000)}초 버텼어요 · 친구를 응원해요`;
    else if (H.pre && !out) note = now() < H.practiceUntil ? '연습 중이에요 — 마음껏 달려 보세요' : '곧 시작해요! 준비하세요';
    else if (!H.running && !H.over) note = '곧 시작해요! 준비하세요';
    else if (H.fall && !out) note = '떨어지는 중이라 움직일 수 없어요';
    const nk = note + (bad ? '!' : '') + (big ? '#' : '');
    if (nk !== cache.note) { cache.note = nk; E.hxNote.hidden = !note; E.hxNote.textContent = note; E.hxNote.classList.toggle('bad', bad); E.hxNote.classList.toggle('big', big); }
  }

  /** 연습(10초) 동안은 한 줄 규칙 카드 + 남은 초, 연습이 끝나면 3-2-1 큰 숫자 (조이스틱은 계속 움직임) */
  function paintPre() {
    const pre = H.pre && !H.running && !spectator();
    let rule = '', cnt = '';
    if (pre) {
      const t = now();
      if (t < H.practiceUntil) rule = `<b>연습 ${Math.ceil((H.practiceUntil - t) / 1000)}초</b><span>밟으면 사라져요 · 서 있지 마요 · 점프로 건너요${H.hasFx ? '<br>방울은 먹고, 빨간 원은 피해요' : ''}</span>`;
      else { const left = H.goAt - t; cnt = left > 0 ? String(Math.min(3, Math.ceil(left / 1000))) : '시작!'; }
    }
    if (rule !== cache.rule) { cache.rule = rule; E.hxRule.hidden = !rule; E.hxRule.innerHTML = rule; }
    if (cnt !== cache.cnt) {
      cache.cnt = cnt; E.hxCount.hidden = !cnt;
      if (cnt) { E.hxCount.textContent = cnt; E.hxCount.classList.remove('tick'); void E.hxCount.offsetWidth; E.hxCount.classList.add('tick'); if (cnt === '시작!') { snd('go'); hap('go'); } else { snd('tick', { n: +cnt }); hap('tick'); } }
    }
  }

  /** 구경 화면: 남은 인원 · 남은 시간 · 버틴 시간 */
  function paintSpec(live) {
    if (!mounted) return;
    const out = spectator();
    E.hxSpec.hidden = !out || R3.on;   // 3D 에서는 관전 화면(친구 따라가기)이 대신한다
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
    // 3-2) 아이템 · 별똥별
    for (const it of H.items.values()) if (sb.cells[it.c].layer === lay && H.st[it.c] !== 2) { const x = ox + H.cx[it.c] * U, y = oy + H.cy[it.c] * U; g.beginPath(); g.arc(x, y, R * 0.55, 0, 6.3); g.fillStyle = it.k ? '#FFC629' : '#3FD6AE'; g.fill(); g.lineWidth = Math.max(2, U * 0.12); g.strokeStyle = '#fff'; g.stroke(); }
    for (const [c, s] of H.stars) if (sb.cells[c].layer === lay) { const x = ox + H.cx[c] * U, y = oy + H.cy[c] * U, p = clamp((clk - s.t0) / Math.max(1, s.t1 - s.t0), 0, 1); g.beginPath(); g.arc(x, y, 2.7 * U, 0, 6.3); g.strokeStyle = '#FF3D63'; g.lineWidth = Math.max(3, U * 0.2); g.stroke(); g.beginPath(); g.arc(x, y, 2.7 * U * p, 0, 6.3); g.fillStyle = 'rgba(255,61,99,.35)'; g.fill(); }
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
    if (o.mode === 1) hgt = Math.sin(Math.PI * clamp(o.prog + (clk - o.at) / 1000 / PV().JUMP_T, 0, 1)) * 1.5 * U;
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
    if (b.jt > 0) hgt = Math.sin(Math.PI * (1 - b.jt / PV().JUMP_T)) * 1.7 * U;   // 점프: 위로 호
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

  // ---------------------------------------------------------------- 3인칭 3D 추격 뷰 (/shared/hexscene.js — 빔과 같은 타일·캐릭터·연출)
  // 예측·보정·입력은 위 코드 그대로고 그림만 공용 장면 모듈이 그린다. 내 캐릭터는 setSelf 로 내 예측 위치를 넘긴다.
  // 느린 폰은 2D 로 바꾸지 않고 품질 단계(0~3)만 낮춘다. 2D 미니맵은 WebGL 자체가 안 될 때만.
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  /** 지금 카메라가 보는 방향 (평면 좌표). 2D 에서는 늘 화면 위(-y) */
  function camFwd() { return R3.on ? { x: Math.cos(R3.camA), y: Math.sin(R3.camA) } : { x: 0, y: -1 }; }
  function glOk() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
  }
  // 서버가 hexState.crew 로 이름·캐릭터를 준다. 없을 때만 번호로 정한 동물·색
  const ANIMALS3 = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
  const otherAvatar = (i) => ({ animal: ANIMALS3[i % ANIMALS3.length], color: (i * 3 + 1) % 10 });

  async function init3d() {
    if (R3.loading || R3.ready || R3.failed) return;
    if (!glOk()) { R3.failed = true; return; }
    R3.loading = true;
    try {
      const mod = await import('/shared/hexscene.js');
      const box = document.createElement('div'); box.className = 'hx-gl'; box.setAttribute('aria-hidden', 'true');
      $('s-hex').insertBefore(box, $('s-hex').firstChild);
      R3.box = box;
      R3.sc = mod.createHexScene(box, { mode: 'chase', quality: R3.q, autoQuality: false, tags: 3, sfx: () => { } });
      R3.ready = true;
      syncScene(true);
    } catch (e) {
      console.warn('[hexrun] 3D 준비 실패 → 미니맵', e);
      R3.failed = true;
    }
    R3.loading = false;
    sync3d();
  }

  /** 서버 상태 블록(welcome·countdown) → 장면. 판이 바뀌었을 때만 판을 다시 만든다 */
  function syncScene(force) {
    const sc = R3.sc, b = H.block;
    if (!sc || !b || !H.sb) return;
    try {
      sc.setTiming({ tickMs: H.tickMs, stepMs: H.stepMs, fallMs: H.fallMs });
      sc.setRoster(H.roster);
      sc.setPlayers(H.roster.map((pid, i) => { const c = H.crew && H.crew[i]; return { pid, name: (c && c.name) || '', avatar: (c && c.avatar) || (i === H.me ? (S.avatar || otherAvatar(i)) : otherAvatar(i)), team: H.team ? H.team.of[i] : undefined }; }));
      if (sc.setTeamColors) sc.setTeamColors(H.team ? TEAM_COLORS : []);
      if (force || R3.boardKey !== H.key) { sc.setBoard(b.radii, typeof b.tl === 'string' ? b.tl : undefined); R3.boardKey = H.key; }
      else if (typeof b.tl === 'string') sc.setTiles(b.tl);
      if (Array.isArray(b.pl)) sc.placeRows(b.pl, b.tick || 0);
      sc.setFx(b.fx, b.tick || 0);
      if (H.running || H.pre) sc.setRunning(true);
      sc.setPaused(!!S.paused);
      setQuality(R3.q);
    } catch (e) { console.warn('[hexrun] 장면 동기화 실패', e); }
  }

  function sync3d() {
    const on = R3.ready && !R3.failed;
    if (on !== R3.on) {
      R3.on = on; R3.qT0 = 0;
      if (on) R3.camA = -Math.PI / 2;
      H.camSnap = true;
      if (!on && E.g) E.g.clearRect(0, 0, E.w, E.h);
    }
    $('s-hex').classList.toggle('hx-3d', on);
    if (on && R3.sc && raf) R3.sc.start();
    if (IN.rx || IN.ry) applyInput();
  }
  const resize3d = () => { try { R3.sc && R3.sc.resize(); } catch { /* */ } };

  /** 품질 단계 0~3 (같은 모델·타일·연출, 해상도와 개수만). 느리면 내리고, 올리는 건 두 번 연속 여유로울 때만 */
  function setQuality(q) {
    R3.q = clamp(q | 0, 0, 3);
    try { if (R3.sc && R3.sc.quality !== R3.q) R3.sc.setQuality(R3.q); } catch { /* */ }
  }
  function adaptQuality(dtms) {
    if (!R3.on || document.hidden || !live() || S.paused) { R3.qT0 = 0; return; }
    if (!R3.qT0) { R3.qT0 = performance.now(); R3.qSum = 0; R3.qN = 0; return; }
    R3.qSum += dtms; R3.qN++;
    if (performance.now() - R3.qT0 < 3000) return;
    const avg = R3.qSum / Math.max(1, R3.qN);   // 평균 프레임 시간(ms)
    R3.fps = 1000 / avg; R3.qT0 = 0;
    if (avg > 40 && R3.q > 0) { R3.qGood = 0; setQuality(R3.q - 1); }
    else if (avg < 22 && R3.q < 3) { if (++R3.qGood >= 2) { R3.qGood = 0; setQuality(R3.q + 1); } }
    else R3.qGood = 0;
  }

  /** 매 프레임: 카메라 방향 · 내 예측 위치 · 카메라 설정을 장면에 넘긴다 */
  function draw3d(dtms) {
    const sc = R3.sc;
    if (!sc || !H.ready || !H.sb) return;
    if (!sc.active) sc.start();
    if (spectator()) { drawWatch(dtms / 1000); return; }
    const dt = dtms / 1000, b = H.b, fall = H.fall;
    const sp = Math.hypot(b.vx, b.vy);
    // 카메라 방향: 손가락이 거의 앞쪽일 때만 빨리, 아니면 아주 천천히 달리는 쪽으로 돈다 (옆으로 밀 때 같이 돌면 제자리를 빙빙 돈다)
    if (sp > 1 && !fall) {
      const d = angDiff(Math.atan2(b.vy, b.vx), R3.camA);
      const mag = Math.hypot(IN.rx, IN.ry), fwd = mag > 5 ? -IN.ry / mag : 0;
      if (Math.abs(d) < 2.5) R3.camA += d * (1 - Math.exp(-(fwd > 0.8 ? 1.6 : 0.25) * dt)) * Math.min(1, sp / PV().VMAX);
    }
    const mode = fall ? 2 : b.jt > 0 ? 1 : 0;
    const prog = fall ? (fall.prog || 0) : b.jt > 0 ? clamp(1 - b.jt / PV().JUMP_T, 0, 1) : 0;
    sc.setSelf(H.me, { x: b.x, y: b.y, layer: H.layer, mode, prog, vx: b.vx, vy: b.vy, fl: H.fl });
    const spf = clamp(sp / PV().VMAX, 0, 1.2);
    // 카메라는 내 뒤: 카메라가 있는 방위 = 보는 방향의 반대
    sc.setCamera({ mode: 'chase', follow: H.me, yaw: Math.atan2(-Math.cos(R3.camA), -Math.sin(R3.camA)), fov: reduced ? 48 : 48 + spf * 6 + (b.jt > 0 ? 3 : 0), shake: reduced ? 0 : 0.5 + spf * 0.5 });
    updateEmotes(); updateMe();
  }

  // ---------------------------------------------------------------- 관전 (탈락·늦게 들어온 친구): 살아 있는 친구를 3D 로 따라가며 응원
  const CHEER_ICON = { heart: 'heart', clap: 'thumb-up', fire: 'flame', laugh: 'mood-xd' };
  const myTeam = () => (H.team && H.me >= 0 ? H.team.of[H.me] : null);
  function watchList() { const a = []; for (const [i, o] of H.others) if (o.mode !== 3) a.push(i); return a.sort((x, y) => x - y); }
  function ensureWatch() {   // 따라가던 친구가 탈락하면 다음 생존자로 (모두 끝났으면 마지막 화면 그대로)
    const l = watchList();
    if (!l.length || l.includes(H.watch)) return;
    const mt = myTeam(), same = mt == null ? [] : l.filter((i) => H.team.of[i] === mt);   // 같은 팀 친구를 먼저 따라간다
    H.watch = (same.length ? same.find((i) => i > H.watch) ?? same[0] : l.find((i) => i > H.watch) ?? l[0]); R3.snap = true; cache.wname = '';
  }
  function stepWatch(dir) {
    const l = watchList();
    if (!l.length) return;
    const k = l.indexOf(H.watch);
    H.watch = l[(((k < 0 ? (dir > 0 ? -1 : 0) : k) + dir) % l.length + l.length) % l.length];
    R3.snap = true; cache.wname = '';
    hap('tap');
  }
  function drawWatch(dt) {
    const sc = R3.sc;
    ensureWatch();
    const o = H.others.get(H.watch);
    if (o) {   // 보는 친구가 달리는 쪽으로 카메라가 천천히 돈다
      const sp = Math.hypot(o.vx, o.vy);
      if (sp > 1) { const d = angDiff(Math.atan2(o.vy, o.vx), R3.camA); if (Math.abs(d) < 2.5) R3.camA += d * (1 - Math.exp(-1.2 * dt)); }
    }
    if (R3.snap) { R3.snap = false; try { sc.snapCamera(); } catch { /* */ } }
    sc.setSelf(H.me, null);
    sc.setCamera({ mode: 'chase', follow: H.watch, yaw: Math.atan2(-Math.cos(R3.camA), -Math.sin(R3.camA)), fov: 48, shake: reduced ? 0 : 0.4 });
    updateEmotes();
  }
  function sendCheer(kind) {
    const t = performance.now(), pid = H.roster[H.watch];
    if (t - (H.cheerAt || -1e9) < 1000 || !pid || !spectator()) return;
    H.cheerAt = t;
    send({ t: 'cheer', kind, to: pid });
    hap('tap'); snd('pop', { vol: 0.4 });
  }
  /** 서버가 보낸 응원 {pid, kind, to, i}: 보고 있는 친구(또는 나) 머리 위에 이모티콘이 떠올랐다 사라진다 (같은 친구 위에 최대 5개) */
  function cheer(m) {
    const ic = CHEER_ICON[m && m.kind];
    if (!H.ready || !ic || typeof m.i !== 'number' || !mounted) return;
    const mineAlive = m.i === H.me && !spectator();
    if (mineAlive) cornerEmote(ic, m.kind);
    if (m.i === H.me || (spectator() && R3.on && m.i === H.watch)) addEmote(m.i, ic, m.kind);
  }
  function addEmote(i, ic, kind) {
    const mine = H.emotes.filter((e) => e.i === i);
    while (mine.length >= 5) { const e = mine.shift(); e.el.remove(); H.emotes.splice(H.emotes.indexOf(e), 1); }
    const el = document.createElement('div');
    el.className = 'hx-emo k-' + kind; el.innerHTML = `<span>${icon(ic, '', 2.4)}</span>`;
    E.hxEmo.appendChild(el);
    const e = { i, el, dx: (Math.random() - 0.5) * 70 };
    H.emotes.push(e);
    setTimeout(() => { el.remove(); const k = H.emotes.indexOf(e); if (k >= 0) H.emotes.splice(k, 1); }, 1900);
  }
  function cornerEmote(ic, kind) {
    const el = document.createElement('div');
    el.className = 'hx-corner k-' + kind; el.innerHTML = icon(ic, '', 2.4);
    E.hxCorner.appendChild(el);
    while (E.hxCorner.children.length > 3) E.hxCorner.firstChild.remove();
    setTimeout(() => el.remove(), 1700);
  }
  /** 내 캐릭터 표시: 머리 위 '나' 표지(내 색) — 연습·3-2-1·본 게임 내내. 다른 친구가 움직이는 것을 내 것으로 착각하지 않게 */
  function updateMe() {
    const el = E.hxMe;
    if (!el || !R3.sc) return;
    const pid = H.me >= 0 ? H.roster[H.me] : null, p = pid && !spectator() ? R3.sc.screenPos(pid) : null;
    if (!p) { if (!el.hidden) el.hidden = true; return; }
    if (el.hidden) { el.hidden = false; el.style.setProperty('--mc', colorHex(S.avatar && S.avatar.color)); }
    el.style.transform = `translate(${p.x.toFixed(0)}px, ${(p.y - 14).toFixed(0)}px)`;
  }
  function updateEmotes() {
    if (!H.emotes.length || !R3.sc) return;
    for (const e of H.emotes) {
      const p = R3.sc.screenPos(H.roster[e.i]);
      if (p) { e.el.style.transform = `translate(${(p.x + e.dx).toFixed(0)}px, ${(p.y - 6).toFixed(0)}px)`; e.el.style.visibility = ''; } else e.el.style.visibility = 'hidden';
    }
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
    if (live() && !spectator()) { IN.sx = 0; IN.sy = 0; IN.sj = IN.j; flush(); }
    requestAnimationFrame(() => requestAnimationFrame(resize));
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (R3.sc) { try { R3.sc.stop(); } catch { /* */ } }
    if (mounted && H.ready) releaseAll(false);
  }

  /** 판 사이 중간 결과: 기존 중간 순위 화면(s-board)에 땅 없애기 문구를 얹는다 (board 메시지 직후 hexRound 가 온다) */
  const B0 = {};
  let boardTimer = 0;
  function boardTexts(on) {
    const lbl = document.querySelector('#s-board .endt > span'), st = document.querySelectorAll('#s-board .stats3 > div > span'), foot = document.querySelector('#s-board .board-foot');
    if (!lbl || !foot) return null;
    if (!('lbl' in B0)) { B0.lbl = lbl.textContent; B0.st = [...st].map((e) => e.textContent); B0.foot = foot.innerHTML; }
    if (!on) { lbl.textContent = B0.lbl; st.forEach((e, i) => { e.textContent = B0.st[i]; }); foot.innerHTML = B0.foot; const h = document.getElementById('boardHex'); if (h) h.hidden = true; return null; }
    return { lbl, st, foot };
  }
  function boardRestore() { clearInterval(boardTimer); boardTexts(false); }
  function round(m) {
    H.running = false; H.pre = false;
    const t = boardTexts(true);
    if (!t || !m || !Array.isArray(m.results)) return;
    const r = m.results.find((x) => x.pid === S.pid) || { lastedMs: 0, totalMs: 0 };
    const sec = (ms) => Math.round((ms || 0) / 100) / 10;
    t.lbl.textContent = `${m.round}/${m.rounds}판 결과 · 합계 순위`;
    if (t.st[0]) t.st[0].textContent = '합계 버틴 시간';
    $('boardScore').textContent = `${Math.round(sec(r.totalMs))}초`;
    let card = document.getElementById('boardHex');
    if (!card) { card = document.createElement('div'); card.id = 'boardHex'; card.className = 'card'; card.style.cssText = 'padding:10px 14px;text-align:center;font-weight:800;color:var(--sub)'; $('s-board').querySelector('.stats3').before(card); }
    card.hidden = false;
    card.innerHTML = `이번 판 <b style="color:var(--pink-d);font-size:20px">${Math.round(sec(r.lastedMs))}초</b> 버텼어요`;
    clearInterval(boardTimer);
    const nextAt = m.nextAt || now() + 9000;   // 서버가 nextAt 을 못 주면 9초로 짐작
    const tick = () => { const left = Math.max(0, Math.ceil((nextAt - now()) / 1000)); t.foot.innerHTML = `${icon('hourglass')}다음 판까지 <b>${left}</b>초`; if (left <= 0) clearInterval(boardTimer); };
    tick(); boardTimer = setInterval(tick, 250);
    // 다음 판을 위해 3D 장면·예측 몸은 새 countdown 의 hex 로 다시 만든다 (reset → take)
    releaseAll(false);
  }

  /** hexGo: 판 시작 */
  function go(m) {
    if (typeof m.startAt === 'number') H.startAt = m.startAt;
    if (m.tickMs) H.tickMs = m.tickMs;
    if (m.durMs) H.durMs = m.durMs;
    H.running = true; H.pre = false; H.practiceUntil = 0; H.ms = 0; H.msAt = performance.now();
    // 연습에서 이어서: 예측 몸(자리·속도·점프 상태)과 점프 횟수는 그대로. 서버가 시계를 0 으로 돌렸으니 보간 기록만 지금 줄로 다시 시작
    if (R3.sc) { try { R3.sc.setRunning(true); if (H.lastPl) R3.sc.placeRows(H.lastPl, 0); } catch { /* */ } }
    IN.sx = IN.sy = IN.sj = null; flush();
    cache.spec = '';
  }
  function paused() { releaseAll(false); if (R3.sc) { try { R3.sc.setPaused(true); } catch { /* */ } } }
  function resumed(m) {
    if (m && m.hex && typeof m.hex.startAt === 'number') H.startAt = m.hex.startAt;
    H.msAt = performance.now();
    if (R3.sc) { try { R3.sc.setPaused(false); } catch { /* */ } }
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
    const multi = (h.rounds || 1) > 1;
    const tm = H.team && f.team && f.team.rank != null ? f.team : null;
    $('finalLbl').textContent = multi ? `땅 없애기 합계 결과 (${h.rounds}판)` : '땅 없애기 결과';
    $('finalRankB').hidden = true;
    $('finalLast').hidden = false;
    const dur = Math.round((h.durMs || H.durMs) / 1000);
    if (win) {
      const others = Math.max(0, (h.winners || 1) - 1);
      $('finalLast').textContent = tm ? '우리 팀 우승!' : multi ? '합계 1등!' : early ? '끝까지 서 있었어요!' : '살아남았어요!';
      $('finalOf').textContent = '';
      box.innerHTML = `<div class="tf-tile hx-t" style="--fc:${look(0).face};--fd:${look(0).side}"><span class="tf-hex">${icon('trophy', '', 2.2)}</span></div><div class="tf-t"><b class="display">${early ? '중간까지 버텼어요!' : '우승!'}</b><span>${early ? '선생님이 중간에 끝냈어요' : `${Math.round(lasted)}초 동안 땅 위에 남았어요`}${others ? ` · 친구 ${others}명과 함께` : ''}</span></div>`;
    } else {
      const totS = h.totalMs != null ? Math.round(h.totalMs / 100) / 10 : null;
      $('finalLast').textContent = multi && totS != null ? `합계 ${Math.round(totS)}초 버텼어요!` : lasted > 0 ? `${Math.round(lasted)}초 버텼어요!` : '구경하며 함께했어요!';
      const rk = f.rank >= 1 && f.rank <= 3 ? `${f.of ?? S.count}명 중 ${f.rank}등 · ` : '';
      if (tm) $('finalLast').textContent = `우리 팀 ${tm.rank}등!`;
      $('finalOf').textContent = tm ? `우리 팀 ${tm.rank}등 · 다음엔 같이 더 버텨 봐요!` : multi ? `합계 순위(버틴 시간의 합) · ${f.rank ?? '-'}등 / ${f.of ?? S.count}명` : `${rk}다음엔 더 오래 버텨 봐요!`;
      box.innerHTML = `<div class="tf-tile out"><span class="tf-hex">${icon('arrow-down', '', 2.6)}</span></div><div class="tf-t"><b class="display">땅이 사라졌어요</b><span>${multi && totS != null ? `${h.rounds}판 합계 ${Math.round(totS)}초를 버텼어요` : lasted > 0 ? `${dur}초 중 ${Math.round(lasted)}초를 버텼어요` : '그래도 끝까지 함께했어요'}</span></div>`;
    }
    box.hidden = false;
    return win;
  }

  try { if (window.__hexDbg) window.__hexFinal = final; } catch { /* 점검용 */ }
  /** 늦게 들어온 친구가 선수로 추가됨 → 명단·이름·캐릭터를 갱신하고 장면에 새 친구를 만든다 */
  function roster(m) {
    if (!m || !Array.isArray(m.roster)) return;
    H.roster = m.roster.slice();
    if (Array.isArray(m.crew)) H.crew = m.crew;
    if (m.team && H.team) H.team = { ...H.team, of: m.team.of };
    if (m.start) H.start = m.start;
    if (S.pid != null && H.me < 0) { const k = H.roster.indexOf(S.pid); if (k >= 0) H.me = k; }
    if (H.ready) syncScene(false);
  }
  return { roster, round, boardRestore, cheer, pre: () => !!H.pre, reset, take, tick, go, paused, resumed, enter, stop, countHtml, final, H };
}
