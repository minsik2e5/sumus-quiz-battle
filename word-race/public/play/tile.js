// 사라지는 땅 (폰): 이동 시간 육각 지도 · 추락·탈락·부활 연출 · 상태 띠 · 최종 문구
// 규칙·메시지: docs/TILE-MODE-SPEC.md, docs/TILE-PROTOCOL.md. play.js 는 style === 'tile' 일 때만 여기를 부른다.
// 그림은 전부 SVG + CSS 애니메이션 (캔버스 없음 — 오래된 폰도 가볍게)
import { stackBoard, hexXY, hexDist } from '/shared/hex.js';
import { fillAvatar, blobHtml } from './avatar.js';

// ------------------------------------------------------------------ 층 색 (위 분홍 → 민트 → 노랑 → 보라)
const LAYER = [
  { n: '분홍', face: '#FFA6C6', side: '#E4689A', hi: '#FFD9E7', ink: '#C23C70' },
  { n: '민트', face: '#86E3CA', side: '#35B796', hi: '#CDF7EC', ink: '#1B8A6E' },
  { n: '노랑', face: '#FFE27A', side: '#E3B31E', hi: '#FFF4C2', ink: '#946500' },
  { n: '보라', face: '#C6B2FF', side: '#8F72E4', hi: '#E9E1FF', ink: '#6446C2' },
];
const look = (i) => LAYER[Math.max(0, Math.min(LAYER.length - 1, i | 0))];
const NAVY = '#23305E';

// ------------------------------------------------------------------ 육각형 그리기
const SZ = 30;                       // 한 칸 바깥 반지름 (SVG 단위)
const VB = { x: -136, y: -128, w: 272, h: 262 };   // 반지름 2 지도가 들어가는 틀 (칸이 있는 줄만큼 위아래를 줄여서 쓴다)
const f1 = (n) => (Math.round(n * 10) / 10).toString();
const hexPts = (r) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 90); return `${f1(r * Math.cos(a))},${f1(r * Math.sin(a))}`; }).join(' ');
const P_FACE = hexPts(SZ * .82), P_SIDE = hexPts(SZ * .82), P_RING = hexPts(SZ * .93), P_HIT = hexPts(SZ);
const pctX = (x) => ((x - VB.x) / VB.w) * 100;
const pctY = (y) => ((y - VB.y) / VB.h) * 100;
const FRIEND_C = ['#FF9CBB', '#8EDB75', '#72B8FF', '#FFB35C', '#A99BFF'];

const WHY = {
  taken: '그 칸은 이미 찼어요! 다른 칸을 골라요',
  occupied: '친구가 서 있는 칸이에요',
  gone: '그 칸은 이미 사라졌어요',
  far: '그 칸은 너무 멀어요',
  bad: '그 칸은 갈 수 없어요',
  late: '이동 시간이 끝났어요',
  early: '조금만 기다려요! 곧 시작해요',
  no: '이번엔 움직일 수 없어요',
};

/**
 * ctx: { S, $, send, snd, hap, now(서버 시각 ms), esc, icon, toast, confetti, reduced, num }
 */
export function createTile(ctx) {
  const { S, $, send, snd, hap, now, esc, icon, toast, confetti, reduced, num } = ctx;

  // ---------------------------------------------------------------- 상태
  const T = {
    layers: null, sb: null, tl: '', alive: 0, start: 0, fresh: null, revive: false, round: 0, rounds: 0, need: 2,
    cell: null, out: false, run: 0, ticket: false,   // 나
    rd: null,                                        // 이번 라운드 (아래 newRound)
    justRevived: 0,                                  // 부활해서 돌아온 직후 (문제 화면에서 잠깐 표시)
  };
  S.tile = T;
  let raf = 0, settleTimer = 0, landTimer = 0, mounted = false;
  let mapKey = '', mapCells = [];                    // 지금 그려 둔 지도 (층·중심·모드) 와 칸 목록
  const E = {};                                      // 자주 쓰는 요소

  const L = () => (T.layers ? T.layers.length : 0);
  const bottomLayer = () => L() - 1;
  const myLayer = () => (T.sb && T.cell != null && T.sb.cells[T.cell] ? T.sb.cells[T.cell].layer : null);
  const floorTxt = (l) => (l == null ? '' : `${look(l).n}층`);

  // ---------------------------------------------------------------- 판 정보 받기
  /** welcome / countdown / result 의 tile 블록 (모양이 조금 달라서 있는 것만 읽는다) */
  function take(b) {
    if (!b || !Array.isArray(b.layers)) return;
    if (!T.layers || T.layers.join() !== b.layers.join()) { T.layers = b.layers.slice(); T.sb = stackBoard(T.layers); }
    if (typeof b.alive === 'number') T.alive = b.alive;
    if (typeof b.start === 'number') T.start = b.start;
    if (typeof b.fresh === 'number') T.fresh = b.fresh;
    if (b.revive != null) T.revive = !!b.revive;
    if (b.round != null) T.round = b.round;
    if (b.rounds != null) T.rounds = b.rounds;
    if (b.need) T.need = b.need;
    if (typeof b.tl === 'string') T.tl = b.tl;
    if (b.pos && typeof b.pos === 'object' && S.pid != null) {   // 판 전체 모습 (카운트다운)
      if (b.pos[S.pid] != null) { T.cell = b.pos[S.pid]; T.out = false; }
    }
    if (Array.isArray(b.tickets) && S.pid != null) T.ticket = b.tickets.includes(S.pid);
    const y = b.you;
    if (y && typeof y === 'object') {
      T.cell = y.cell ?? null;
      T.out = !!y.out;
      T.run = y.run || 0;
      T.ticket = !!y.ticket;
    }
  }
  /** welcome 의 m.you (publicPlayer) 로 내 칸·탈락 여부 */
  function takeYou(y) {
    if (!y || typeof y !== 'object') return;
    if (y.out != null) T.out = !!y.out;
    if (y.cell !== undefined) T.cell = y.cell;
  }

  /** 새 라운드 (result/welcome 의 폰용 블록) */
  function newRound(b) {
    const y = b.you || {};
    const prev = T.rd && T.rd.qi === b.qi ? T.rd : null;
    const rd = {
      qi: b.qi, phase: b.phase || 'idle',
      moveStartsAt: b.moveStartsAt || 0, endsAt: b.endsAt || 0, jumpMs: b.jumpMs || 1400,
      mover: !!y.mover, stuck: !!y.stuck, from: y.from ?? y.cell ?? T.cell, ms: y.ms || 0, moveEndsAt: y.moveEndsAt || 0,
      walk: Array.isArray(y.walk) ? y.walk : [], jump: Array.isArray(y.jump) ? y.jump : [],
      sel: y.sel ?? null, want: undefined,
      taken: Array.isArray(b.taken) ? b.taken : [], occ: Array.isArray(b.occ) ? b.occ : [],
      tl0: typeof b.tl === 'string' ? b.tl : T.tl,
      moves: Array.isArray(b.moves) ? b.moves : null, collapse: b.collapse || null,
      mode: 'walk', anim: '', settled: false, outcome: null, sent: undefined, lowAt: 0, startedFx: false,
      wasOut: !!y.out, tabs: !!y.mover && !!((y.walk && y.walk.length) || (y.jump && y.jump.length)),
    };
    if (prev && prev.want !== undefined) { rd.want = prev.want; }
    rd.mode = rd.walk.length || !rd.jump.length ? 'walk' : 'jump';
    // 연출이 이미 끝난 단계로 들어온 경우(새로고침): 결과를 바로 계산
    if (rd.phase === 'jump' || rd.phase === 'done') {
      const mine = rd.moves && rd.moves.find((m) => m.pid === S.pid);
      if (mine) rd.mode = mine.kind === 'jump' ? 'jump' : 'walk';
    }
    T.rd = rd;
    if (rd.phase === 'done') {   // 연출이 이미 끝난 뒤에 들어옴: 새 칸이 중심, 이동 선택은 끝
      rd.outcome = outcomeOf(rd); rd.settled = true; rd.tabs = false;
      if (T.cell != null) { rd.from = T.cell; rd.walk = []; rd.jump = []; rd.mover = false; }
    }
    return rd;
  }

  function outcomeOf(rd) {
    const c = rd.collapse;
    const mine = rd.moves && rd.moves.find((m) => m.pid === S.pid);
    if (c) {
      const o = (c.out || []).find((x) => x.pid === S.pid);
      if (o) return { kind: 'out' };
      const f = (c.falls || []).find((x) => x.pid === S.pid);
      if (f && f.to != null) return { kind: 'fell', to: f.to };
    }
    if (mine) return { kind: 'moved', to: mine.to, how: mine.kind };
    return { kind: rd.wasOut ? 'spec' : 'stay' };
  }

  // ---------------------------------------------------------------- 화면 틀 (처음 한 번)
  function mount() {
    if (mounted) return;
    mounted = true;
    const box = $('tileBox');
    box.innerHTML = `
<div class="t-head"><span class="t-ic" id="tIc"></span><div class="t-ht"><b class="display" id="tTitle"></b><span id="tSub"></span></div><span class="t-secs num display" id="tSecs"></span></div>
<span class="t-bar" id="tBar"><i></i></span>
<div class="t-modes seg" id="tModes" role="tablist"><button type="button" role="tab" data-mode="walk"><span class="mi">${icon('arrow-right', '', 2.6)}</span>걷기<i class="mk" aria-hidden="true"></i></button><button type="button" role="tab" data-mode="jump"><span class="mi">${icon('arrow-down', '', 2.6)}</span>뛰어내리기<i class="mk" aria-hidden="true"></i></button></div>
<div class="t-mapwrap" id="tMapWrap"><svg class="t-map" id="tMap" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" role="group" aria-label="내 주변 지도"></svg><div class="t-over" id="tOver"></div></div>
<div class="t-note" id="tNote"></div>
<div class="card t-info" id="tInfo"></div>`;
    for (const id of ['tIc', 'tTitle', 'tSub', 'tSecs', 'tBar', 'tModes', 'tMapWrap', 'tMap', 'tOver', 'tNote', 'tInfo']) E[id] = $(id);
    E.tModes.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-mode]');
      if (!b || b.disabled || !T.rd) return;
      setMode(b.dataset.mode, true);
    });
    E.tMap.addEventListener('click', (e) => {
      const g = e.target.closest('.tcell');
      if (!g) return;
      tapCell(Number(g.dataset.id));
    });
  }

  // ---------------------------------------------------------------- 작은 그림들
  /** 층 쌓기 그림: 위가 좁은 막대 L 개, 지금 층에 내 표시 */
  function stackSvg(cur, { w = 92, h = 12, gap = 5, dot = true } = {}) {
    const n = L();
    if (!n) return '';
    const Rm = Math.max(...T.layers, 1);
    const H = n * h + (n - 1) * gap + 6;
    let s = '';
    for (let i = 0; i < n; i++) {
      const bw = Math.round(w * (.46 + .54 * (T.layers[i] / Rm)));
      const x = (w - bw) / 2 + 3, y = 3 + i * (h + gap);
      const c = look(i);
      s += `<rect x="${x}" y="${y + 3}" width="${bw}" height="${h}" rx="${h / 2}" fill="${c.side}"/><rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="${h / 2}" fill="${c.face}"${i === cur ? ` stroke="${NAVY}" stroke-width="2.4"` : ' opacity=".9"'}/>`;
      if (i === cur && dot) s += `<circle cx="${x + h / 2 + 2}" cy="${y + h / 2}" r="${h * .26}" fill="${NAVY}"/>`;
    }
    return `<svg class="t-stack" viewBox="0 0 ${w + 6} ${H + 3}" width="${w + 6}" height="${H + 3}" aria-hidden="true">${s}</svg>`;
  }

  const friendSvg = (id) => `<g class="tfriend" transform="translate(0 -3)"><ellipse cx="0" cy="12" rx="9" ry="3" fill="rgba(35,48,94,.18)"/><circle r="11" fill="${FRIEND_C[id % FRIEND_C.length]}" stroke="#fff" stroke-width="2.4"/><circle cx="-4" cy="-1.5" r="1.7" fill="${NAVY}"/><circle cx="4" cy="-1.5" r="1.7" fill="${NAVY}"/><path d="M-3 3.2q3 2.6 6 0" stroke="${NAVY}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;

  // ---------------------------------------------------------------- 지도
  /** 모드별 지도 중심: 걷기 = 내 칸이 있는 층, 뛰어내리기 = 한 층 아래의 같은 자리 */
  function viewOf(mode) {
    const rd = T.rd, sb = T.sb;
    const from = rd && rd.from != null ? rd.from : T.cell;
    const c = from != null ? sb.cells[from] : null;
    if (!c) return null;
    if (mode === 'jump') return c.layer + 1 < sb.L ? { layer: c.layer + 1, q: c.q, r: c.r, from } : { layer: c.layer, q: c.q, r: c.r, from };
    return { layer: c.layer, q: c.q, r: c.r, from };
  }

  /** 지금 화면에 쓸 칸 상태 문자열: 라운드 시작 때 상태(점프까지) / 끝난 뒤엔 새 상태 */
  const tlNow = () => {
    const rd = T.rd;
    if (!rd) return T.tl;
    if (rd.phase === 'done' && rd.settled) return T.tl;
    return rd.tl0 || T.tl;
  };

  function buildMap(mode) {
    const sb = T.sb, rd = T.rd;
    const v = viewOf(mode);
    if (!v) { E.tMap.innerHTML = ''; E.tOver.innerHTML = ''; mapKey = ''; return; }
    const key = `${v.layer}|${v.q}|${v.r}|${mode}|${rd ? rd.qi : -1}|${rd && rd.settled ? 1 : 0}`;
    if (key === mapKey) return;
    mapKey = key;
    const lk = look(v.layer), lw = look(v.layer + 1);
    mapCells = [];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dq = -2; dq <= 2; dq++) {
        if (hexDist(0, 0, dq, dr) > 2) continue;
        const id = sb.at(v.layer, v.q + dq, v.r + dr);
        if (id < 0) continue;
        const p = hexXY(dq, dr, SZ);
        mapCells.push({ id, dq, dr, d: hexDist(0, 0, dq, dr), x: p.x, y: p.y, below: v.layer + 1 < sb.L ? sb.at(v.layer + 1, v.q + dq, v.r + dr) : -1 });
      }
    }
    let s = `<defs><marker id="tAh" viewBox="0 0 10 10" refX="6.5" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse"><path d="M1 1 L9 5 L1 9 Z" fill="${NAVY}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></marker></defs>`;
    s += `<g class="tcells" style="--face:${lk.face};--side:${lk.side};--hi:${lk.hi};--lface:${lw.face}">`;
    for (const c of mapCells) {
      s += `<g class="tcell" data-id="${c.id}" data-d="${c.d}" transform="translate(${f1(c.x)} ${f1(c.y)})">`
        + `<polygon class="hole-v" points="${P_FACE}"/>`
        + `<polygon class="hole-l" points="${P_FACE}" transform="translate(0 3) scale(.86)"/>`
        + `<polygon class="side" points="${P_SIDE}" transform="translate(0 7.5)"/>`
        + `<polygon class="face" points="${P_FACE}"/>`
        + `<path class="shine" d="M-15 -9 Q-12 -17 -3 -19" />`
        + `<polygon class="ring" points="${P_RING}"/>`
        + `<g class="tx"></g><polygon class="hit" points="${P_HIT}"/></g>`;
    }
    s += `</g><g id="tArrow" class="tarrow"></g>`;
    // 있는 칸만큼 위아래를 줄인다 (가로 크기는 그대로라 칸 크기는 늘 같다)
    const ys = mapCells.map((c) => c.y);
    const y0 = Math.min(...ys, 0) - 46, y1 = Math.max(...ys, 0) + 46;
    VB.y = y0; VB.h = Math.max(150, y1 - y0);
    E.tMap.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
    E.tMapWrap.style.setProperty('--tr', (VB.w / VB.h).toFixed(4));
    E.tMap.innerHTML = s;
    E.tOver.innerHTML = '';
    E.tOver.dataset.mode = mode;
    // 내 캐릭터 (걷기: 내 칸 위 / 뛰어내리기: 위층에서 내려다보는 흐릿한 모습)
    const tk = document.createElement('div');
    tk.className = 'tk-av' + (mode === 'jump' ? ' ghost' : '');
    tk.id = 'tAv';
    tk.style.left = pctX(0) + '%';
    tk.style.top = pctY(0) + '%';
    E.tOver.appendChild(tk);
    fillAvatar(tk, S.avatar, 128, { mood: '' });
    if (!tk.firstChild) tk.innerHTML = blobHtml(S.avatar || { color: 0 });
    const lab = document.createElement('div');
    lab.className = 'tk-lab'; lab.id = 'tLab'; lab.hidden = true;
    E.tOver.appendChild(lab);
    const oth = document.createElement('div');
    oth.className = 'tk-lab other'; oth.id = 'tOth'; oth.hidden = true;
    E.tOver.appendChild(oth);
  }

  /** 칸 하나의 지금 상태 */
  function cellInfo(c, mode, sd) {
    const rd = T.rd, tl = tlNow();
    const ch = tl[c.id] || '0';
    const opts = mode === 'jump' ? rd.jump : rd.walk;
    const isOpt = opts.includes(c.id);
    const inTaken = sd.taken.has(c.id);
    const base = mode === 'jump' ? false : c.id === rd.from;
    return { ch, isOpt, inTaken, me: base, sel: sd.cur === c.id && isOpt };
  }

  /** 지도 칸 모양을 지금 상태에 맞게 (그림은 다시 만들지 않고 class 만 바꾼다) */
  function paintMap(mode) {
    const rd = T.rd;
    const gs = E.tMap.querySelectorAll('.tcell');
    const interactive = canTap();
    const sd = sideData();
    gs.forEach((g) => {
      const id = Number(g.dataset.id);
      const c = mapCells.find((x) => x.id === id);
      if (!c) return;
      const o = cellInfo(c, mode, sd);
      const cls = ['tcell'];
      const d = c.d;
      if (o.ch === '2') cls.push('gone');
      else if (o.ch === '1') cls.push('step');
      else cls.push('fresh');
      if (o.ch === '2' && c.below >= 0 && tlNow()[c.below] !== '2' && mode === 'walk') cls.push('peek');
      if (o.me) cls.push('me');
      if (o.isOpt && !o.inTaken && o.ch === '0') { cls.push('go'); if (interactive) cls.push('live'); }
      else if (o.isOpt && o.inTaken) cls.push('taken');
      else if (o.ch === '0') cls.push('dim');
      if (o.sel) cls.push('sel');
      if (rd.anim === 'vanish' && rd.collapse && rd.collapse.gone && rd.collapse.gone.includes(id)) cls.push('vanish');
      if (rd.phase === 'jump' && o.ch === '1' && !rd.settled) cls.push('crumble');
      if (d > 1 && mode === 'jump') cls.push('far');
      const next = cls.join(' ');
      if (g.getAttribute('class') !== next) g.setAttribute('class', next);
      g.setAttribute('aria-disabled', o.isOpt && !o.inTaken && o.ch === '0' && interactive ? 'false' : 'true');
      // 칸 위 표식: 친구(밟힌 칸에 서 있는 친구) · 찼음
      const tx = g.querySelector('.tx');
      const want = o.ch === '1' && !o.me ? 'f' : o.isOpt && o.inTaken ? 't' : '';
      if (tx.dataset.k !== want) {
        tx.dataset.k = want;
        tx.innerHTML = want === 'f' ? friendSvg(id) : want === 't' ? `<circle r="11" fill="${NAVY}" opacity=".62"/><path d="M-4.5 -1.5v-2.6a4.5 4.5 0 0 1 9 0v2.6M-6 -1.5h12v8h-12z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '';
      }
    });
    paintArrow(mode);
  }

  /** 점선 화살표 + "여기로 갈래요" 이름표 */
  function paintArrow(mode) {
    const rd = T.rd, g = $('tArrow'), lab = $('tLab'), oth = $('tOth');
    if (!g || !lab || !oth) return;
    const cur = rd.phase === 'move' ? curSel() : null;   // 점프가 시작되면 화살표·이름표는 치운다
    const c = cur != null ? mapCells.find((x) => x.id === cur) : null;
    const otherMode = cur != null && !c;
    oth.hidden = !otherMode;
    if (otherMode) {
      const toJump = T.sb.cells[cur].layer !== T.sb.cells[rd.from].layer;
      oth.textContent = toJump ? '아래층으로 뛰어내릴래요' : '옆 칸으로 걸어갈래요';
      oth.style.left = pctX(0) + '%'; oth.style.top = pctY(34) + '%';
    }
    if (!c) { g.innerHTML = ''; lab.hidden = true; return; }
    const pending = rd.want !== undefined && rd.want !== rd.sel;
    const cx = 0, cy = 0, tx = c.x, ty = c.y;
    const len = Math.hypot(tx - cx, ty - cy);
    if (len < 4) {   // 바로 아래로 뛰어내림
      g.innerHTML = `<path class="drop" d="M0 -20 V4" /><path class="drop h" d="M-10 -4 L0 8 L10 -4" />`;
    } else {
      const ux = (tx - cx) / len, uy = (ty - cy) / len;
      const a = { x: cx + ux * 20, y: cy + uy * 20 - 4 }, b = { x: tx - ux * 17, y: ty - uy * 17 - 4 };
      const dd = `M${f1(a.x)} ${f1(a.y)} L${f1(b.x)} ${f1(b.y)}`;
      g.innerHTML = `<path class="halo" d="${dd}"/><path class="dash${pending ? ' pend' : ''}" d="${dd}" marker-end="url(#tAh)"/>`;
    }
    lab.hidden = false;
    lab.className = 'tk-lab' + (pending ? ' pend' : ' ok');
    lab.textContent = pending ? '보내는 중…' : '여기로 갈래요!';
    lab.style.left = `clamp(22%, ${pctX(c.x)}%, 78%)`;
    const upper = c.y < -4;
    lab.style.top = pctY(c.y + (upper ? 33 : -36)) + '%';
    lab.dataset.pos = upper ? 'below' : 'above';
  }

  // ---------------------------------------------------------------- 선택
  const curSel = () => { const rd = T.rd; return rd ? (rd.want !== undefined ? rd.want : rd.sel) : null; };
  function sideData() {
    const rd = T.rd;
    const cur = curSel();
    const taken = new Set((rd.taken || []).filter((c) => c !== cur && c !== rd.sel));
    return { cur, taken };
  }
  /** 지금 누를 수 있나 (정답자 · 이동 시간 중) */
  function timeState() {
    const rd = T.rd;
    if (!rd || T.out || !rd.mover) return 'none';
    if (!(rd.walk.length || rd.jump.length)) return 'none';
    if (rd.phase !== 'move') return 'locked';
    const t = now();
    if (t < rd.moveStartsAt) return 'pre';
    if (t < rd.moveEndsAt) return 'move';
    return 'locked';
  }
  const canTap = () => { const s = timeState(); return s === 'move' || s === 'pre'; };

  function tapCell(id) {
    const rd = T.rd;
    const ts = timeState();
    if (ts === 'none' || ts === 'locked') return;
    const opts = rd.mode === 'jump' ? rd.jump : rd.walk;
    const c = mapCells.find((x) => x.id === id);
    if (!c) return;
    if (!opts.includes(id)) {   // 갈 수 없는 칸
      const ch = tlNow()[id];
      if (ch === '2') toast('그 칸은 사라졌어요', 'gift', 1400);
      else if (ch === '1') toast('친구가 서 있는 칸이에요', 'gift', 1400);
      else if (rd.mode === 'jump' && hexDist(0, 0, c.dq, c.dr) > 1) toast('뛰어내릴 수 있는 칸은 바로 아래 주변이에요', 'gift', 1800);
      else if (rd.mode === 'walk') toast('걸어서는 옆 칸만 갈 수 있어요', 'gift', 1600);
      hap('tap');
      return;
    }
    if (rd.taken.includes(id) && curSel() !== id) { toast(WHY.taken, 'gift', 1600); hap('wrong'); return; }
    const cur = curSel();
    if (cur === id) {   // 같은 칸을 다시 → 취소
      rd.want = null;
      if (ts === 'move') send({ t: 'move', qi: rd.qi, to: null });
      hap('tap'); snd('pop', { vol: .6, pitch: .85 });
    } else {
      rd.want = id;
      if (ts === 'move') send({ t: 'move', qi: rd.qi, to: id });
      hap('select'); snd('pop', { pitch: 1.1 });
    }
    render();
  }

  function setMode(mode, user) {
    const rd = T.rd;
    if (!rd) return;
    if (mode === 'jump' && (bottomLayer() === myLayer() || myLayerOf(rd) === bottomLayer())) return;
    rd.mode = mode;
    render();
    if (user) { hap('tap'); snd('pop', { vol: .5 }); }
  }
  const myLayerOf = (rd) => (rd.from != null && T.sb.cells[rd.from] ? T.sb.cells[rd.from].layer : myLayer());

  // ---------------------------------------------------------------- 서버 메시지 (이동)
  function ok(m) {
    const rd = T.rd;
    if (!rd || m.qi !== rd.qi) return;
    rd.sel = m.to ?? null;
    if (rd.want !== undefined && rd.want === (m.to ?? null)) rd.want = undefined;
    if (S.screen === 's-result') render();
  }
  function fail(m) {
    const rd = T.rd;
    if (!rd || m.qi !== rd.qi) return;
    if (Array.isArray(m.taken)) rd.taken = m.taken;
    rd.want = undefined;
    const msg = WHY[m.why] || '그 칸으로는 갈 수 없어요';
    toast(msg, 'gift', 1900);
    hap(m.why === 'late' ? 'lost' : 'wrong'); snd('wrong', { vol: .45 });
    if (S.screen === 's-result') render();
  }
  function takenMsg(m) {
    const rd = T.rd;
    if (!rd || m.qi !== rd.qi) return;
    rd.taken = Array.isArray(m.taken) ? m.taken : [];
    if (S.screen === 's-result') { paintMap(rd.mode); }
  }

  // ---------------------------------------------------------------- 점프 → 붕괴
  function moved(m) {
    const rd = T.rd;
    if (!rd || m.qi !== rd.qi) return;
    clearTimeout(settleTimer); clearTimeout(landTimer);
    rd.phase = 'jump'; rd.moves = m.moves || []; rd.jumpMs = m.jumpMs || rd.jumpMs;
    rd.want = undefined;
    const mine = rd.moves.find((x) => x.pid === S.pid);
    if (mine) {
      rd.outcome = { kind: 'moved', to: mine.to, how: mine.kind };
      rd.mode = mine.kind === 'jump' ? 'jump' : 'walk';
      rd.sel = mine.to;
    } else if (!rd.wasOut && !T.out) {
      rd.outcome = { kind: 'stay' };
      snd('crack'); hap('tick');
    }
    if (S.screen === 's-result') {
      render();
      if (mine) hop(mine);
    }
  }

  /** 점프 연출: 내 캐릭터가 목표 칸으로 폴짝 */
  function hop(mine) {
    const av = $('tAv');
    const c = mapCells.find((x) => x.id === mine.to);
    if (!av || !c) return;
    snd('whoosh', { vol: .55 }); hap('tap');
    if (reduced) { av.style.left = pctX(c.x) + '%'; av.style.top = pctY(c.y) + '%'; return; }
    const ms = Math.min(720, Math.max(380, (T.rd.jumpMs || 1400) * .55));
    av.style.setProperty('--hop', ms + 'ms');
    av.classList.remove('ghost'); void av.offsetWidth;
    av.classList.add('hop');
    av.style.left = pctX(c.x) + '%';
    av.style.top = pctY(c.y) + '%';
    setTimeout(() => { av.classList.remove('hop'); av.classList.add('landed'); snd('land', { vol: .6 }); hap('tick'); }, ms - 60);
  }

  function collapse(m) {
    const rd = T.rd;
    // 판 전체 갱신 (내가 이번 라운드에 못 봤어도)
    if (typeof m.alive === 'number') T.alive = m.alive;
    if (typeof m.fresh === 'number') T.fresh = m.fresh;
    const wasOut = T.out;
    const outMe = (m.out || []).find((x) => x.pid === S.pid);
    if (!wasOut && m.pos && S.pid != null && m.pos[S.pid] != null) T.cell = m.pos[S.pid];
    if (outMe) { T.out = true; T.cell = null; T.run = 0; T.ticket = false; }
    if (Array.isArray(m.tickets) && S.pid != null) T.ticket = m.tickets.includes(S.pid);
    if (!rd || m.qi !== rd.qi) { if (typeof m.tl === 'string') T.tl = m.tl; return; }
    clearTimeout(settleTimer); clearTimeout(landTimer);
    rd.phase = 'done'; rd.collapse = { gone: m.gone || [], falls: m.falls || [], out: m.out || [] };
    rd.want = undefined;
    if (typeof m.tl === 'string') T.tl = m.tl;
    // 내 결과: 탈락 > 추락 > 이동 > (관전)
    const oc = outcomeOf(rd);
    if (oc.kind === 'out' || oc.kind === 'fell') rd.outcome = oc;
    else if (!(rd.outcome && rd.outcome.kind === 'moved')) rd.outcome = wasOut || rd.wasOut ? { kind: 'spec' } : (m.pos && m.pos[S.pid] != null ? { kind: 'moved', to: m.pos[S.pid] } : oc);
    const k = rd.outcome.kind;
    if (S.screen !== 's-result') { rd.settled = true; rd.anim = ''; return; }
    if (k === 'spec') { rd.settled = true; rd.anim = ''; render(); return; }
    rd.anim = 'vanish';
    render();
    const av = $('tAv');
    snd('crack', { vol: .8 });
    if (k === 'fell' || k === 'out') {
      setTimeout(() => {
        snd('fall'); hap(k === 'out' ? 'out' : 'lost');
        if (av && !reduced) av.classList.add('drop');
      }, reduced ? 0 : 380);
    } else if (k === 'moved') hap('tick');
    const settleAt = reduced ? 0 : (k === 'fell' || k === 'out' ? 1250 : 900);
    settleTimer = setTimeout(settle, settleAt);
  }

  function settle() {
    const rd = T.rd;
    if (!rd) return;
    rd.settled = true; rd.anim = '';
    if (S.screen !== 's-result') return;
    const k = rd.outcome && rd.outcome.kind;
    if (k === 'fell') {
      rd.from = T.cell;                    // 새 칸이 중심
      rd.mode = 'walk'; rd.walk = []; rd.jump = []; rd.mover = false;
    } else if (k === 'moved') {
      rd.from = T.cell; rd.mode = 'walk'; rd.walk = []; rd.jump = []; rd.mover = false;
    }
    mapKey = '';
    render();
    const av = $('tAv');
    if (k === 'fell') {
      snd('land'); hap('tap');
      if (av && !reduced) { av.classList.add('land'); }
      if (bottomLayer() === myLayer()) setTimeout(() => { if (S.screen === 's-result') hap('finalLap'); }, 350);
    } else if (k === 'out') {
      snd('out'); hap('out');
    }
  }

  function reviveMsg(m) {
    if (typeof m.alive === 'number') T.alive = m.alive;
    if (typeof m.tl === 'string') T.tl = m.tl;
    const me = (m.revived || []).find((x) => x.pid === S.pid);
    if (!me) return;
    T.out = false; T.cell = me.cell; T.run = 0; T.ticket = false;
    T.justRevived = Date.now() + 6000;
    snd('rankup'); hap('win');
    confetti(46);
    toast('돌아왔어요! 맨 아래층에서 다시 시작', 'gift', 3200, 'heart');
    if (S.screen === 's-result' && T.rd) { T.rd.wasOut = false; render(); }
    if (S.screen === 's-q') paintQ();
  }

  // ---------------------------------------------------------------- 결과 화면 그리기
  /** 이번 라운드 화면 종류 */
  function kindNow() {
    const rd = T.rd;
    if (rd.phase === 'done' && rd.settled) {
      const k = rd.outcome && rd.outcome.kind;
      if (T.out) return 'spec';
      return k === 'fell' ? 'fell' : k === 'moved' ? 'moved' : 'stay';
    }
    if (rd.phase === 'done') return rd.outcome && rd.outcome.kind === 'out' ? 'dropOut' : rd.outcome && rd.outcome.kind === 'fell' ? 'drop' : 'crumbleDone';
    if (rd.wasOut || (T.out && !rd.outcome)) return 'spec';
    if (rd.phase === 'jump') return rd.outcome && rd.outcome.kind === 'moved' ? 'hop' : 'shake';
    const ts = timeState();
    if (ts === 'none') return 'stuck';
    return ts;   // pre / move / locked
  }

  function render() {
    if (!T.rd || !T.sb) return;
    mount();
    const rd = T.rd;
    const k = kindNow();
    const box = $('tileBox');
    const mover = k === 'pre' || k === 'move' || k === 'locked';
    const spec = k === 'spec';
    box.dataset.k = k;
    document.getElementById('app').classList.toggle('tile-focus', !(k === 'spec' || k === 'moved' || k === 'fell' || k === 'stay'));
    box.classList.toggle('is-mover', mover);
    box.classList.toggle('is-spec', spec);
    box.classList.toggle('is-danger', (k === 'stuck' || k === 'shake') && myLayerOf(rd) === bottomLayer());
    $('s-result').dataset.tk = k;
    // 안내문
    const H = headText(k);
    E.tIc.innerHTML = H.ic; E.tTitle.textContent = H.t; E.tSub.innerHTML = H.s;
    box.dataset.tone = H.tone;
    // 탭 (걷기 / 뛰어내리기)
    const showTabs = rd.tabs && !rd.settled && !T.out;   // 이동 시간이 끝나도 자리는 그대로 (지도가 위아래로 흔들리지 않게)
    E.tModes.hidden = !showTabs;
    E.tModes.classList.toggle('lockd', !mover);
    const bottom = myLayerOf(rd) === bottomLayer();
    const cur = curSel();
    const curIsJump = cur != null && T.sb.cells[cur].layer !== T.sb.cells[rd.from].layer;
    E.tModes.querySelectorAll('button').forEach((b) => {
      const jm = b.dataset.mode === 'jump';
      b.classList.toggle('on', b.dataset.mode === rd.mode);
      b.setAttribute('aria-selected', String(b.dataset.mode === rd.mode));
      b.disabled = jm && bottom;
      b.dataset.n = jm ? String(rd.jump.length) : String(rd.walk.length);
      b.classList.toggle('chosen', cur != null && (jm ? curIsJump : !curIsJump));
      b.classList.toggle('none', !(jm ? rd.jump.length : rd.walk.length));
      b.title = jm && bottom ? '맨 아래층이라 더 내려갈 곳이 없어요' : '';
    });
    // 지도
    const showMap = k !== 'spec';
    E.tMapWrap.hidden = !showMap;
    if (showMap) {
      buildMap(rd.mode);
      paintMap(rd.mode);
      paintAvatar(k);
    }
    // 아래 안내줄과 카드
    E.tNote.innerHTML = noteHtml(k);
    E.tNote.hidden = !E.tNote.innerHTML;
    E.tInfo.innerHTML = infoHtml(k);
    // 시간 막대
    updateBar();
    ensureLoop();
  }

  /** 지도 위 내 캐릭터 표정·위치 (단계별) */
  function paintAvatar(k) {
    const av = $('tAv');
    if (!av) return;
    const mood = k === 'shake' || k === 'stuck' || k === 'drop' || k === 'dropOut' ? 'sad' : k === 'moved' || k === 'hop' || k === 'move' ? 'happy' : '';
    fillAvatar(av, S.avatar, 128, { mood });
    if (!av.firstChild) av.innerHTML = blobHtml(S.avatar || { color: 0 });
    if (k !== 'hop') { av.classList.remove('hop', 'landed'); }
    av.classList.toggle('worry', k === 'shake' || k === 'stuck');
    if (k === 'move' || k === 'pre') av.classList.remove('drop', 'land');
    if (k === 'dropOut' || k === 'drop') av.classList.toggle('drop', !reduced);
  }

  function headText(k) {
    const rd = T.rd;
    const bottom = myLayerOf(rd) === bottomLayer();
    const fl = floorTxt(myLayerOf(rd));
    switch (k) {
      case 'pre': return { ic: icon('hourglass'), t: '곧 이동 시간!', s: '가 볼 칸을 미리 봐 둬요', tone: 'wait' };
      case 'move': return { ic: icon('hand-click'), t: '이동 시간! 칸을 눌러요', s: curSel() != null ? '다른 칸을 누르면 바뀌어요 · 같은 칸은 취소' : '밝은 테두리 칸으로 갈 수 있어요', tone: 'go' };
      case 'locked': return curSel() != null && rd.phase === 'move' ? { ic: icon('check', '', 3), t: '시간 끝! 곧 이동해요', s: '다른 친구들을 기다려요', tone: 'ok' }
        : { ic: icon('alert-triangle'), t: '시간 끝! 제자리예요', s: bottom ? '맨 아래층이라 떨어지면 탈락이에요…' : '내 칸이 사라져서 한 층 내려가요', tone: 'bad' };
      case 'stuck': {
        const none = rd.mover;   // 정답인데 갈 곳이 없음
        return { ic: icon('alert-triangle'), t: '이번엔 제자리!', s: (none ? '갈 곳이 없어요 · ' : '') + (bottom ? '맨 아래층이라 떨어지면 <b>탈락</b>이에요…' : '내 칸이 사라져서 <b>한 층 내려가요</b>'), tone: 'bad' };
      }
      case 'hop': return { ic: icon('arrow-big-up'), t: '폴짝!', s: '새 칸으로 이동 중…', tone: 'ok' };
      case 'shake': return { ic: icon('alert-triangle'), t: '앗, 내 칸이 흔들려요!', s: bottom ? '곧 사라져요… 탈락!' : '곧 사라져서 아래로 떨어져요', tone: 'bad' };
      case 'drop': return { ic: icon('arrow-down', '', 3), t: '으아아~!', s: '아래층으로 떨어지는 중', tone: 'bad' };
      case 'dropOut': return { ic: icon('arrow-down', '', 3), t: '으아아아~…', s: '맨 아래에서 떨어졌어요', tone: 'bad' };
      case 'crumbleDone': return { ic: icon('check', '', 3), t: '안전해요!', s: '밟은 칸들이 사라져요', tone: 'ok' };
      case 'moved': return { ic: icon('check', '', 3), t: '이동 성공!', s: `<b>${fl}</b>에서 계속 버텨요 · 다음 문제도 맞혀서 이동!`, tone: 'ok' };
      case 'fell': return { ic: icon('arrow-down', '', 3), t: `${fl}에 착지!`, s: bottom ? '<b>맨 아래층</b>이에요! 한 번 더 떨어지면 탈락!' : '괜찮아요! 맞히면 다시 안전해요', tone: bottom ? 'bad' : 'wait' };
      case 'spec': return specHead();
      default: return { ic: icon('stack-2'), t: '다음 문제 준비 중', s: '', tone: 'wait' };
    }
  }

  function specHead() {
    if (T.out && T.rd && T.rd.outcome && T.rd.outcome.kind === 'out' && T.rd.settled) {
      return { ic: icon('mood-sad'), t: '탈락…', s: T.revive ? '관전하면서 연습해요 · 연속 정답이면 돌아와요!' : '관전하면서 끝까지 함께해요', tone: 'bad' };
    }
    if (T.ticket) return { ic: icon('heart'), t: '부활권 획득!', s: '다음 라운드에 맨 아래층으로 돌아와요', tone: 'ok' };
    return { ic: icon('eye'), t: '관전 중', s: T.revive ? `연속 ${T.need}문제 맞히면 돌아와요` : '연습으로 풀어요 · 끝까지 응원해요', tone: 'spec' };
  }

  function noteHtml(k) {
    const rd = T.rd;
    if (k === 'pre' || k === 'move') {
      const cur = curSel();
      if (cur == null) return rd.mode === 'jump' ? '<span class="n-dim">아래층 칸을 눌러 뛰어내려요</span>' : '<span class="n-dim">옆 칸을 눌러 걸어가요</span>';
      return `<span class="n-pick">${icon('check', '', 3)}여기로 갈래요! <small>같은 칸을 다시 누르면 취소</small></span>`;
    }
    if (k === 'locked') return curSel() != null && rd.phase === 'move' ? `<span class="n-pick">${icon('lock')}이동이 정해졌어요</span>` : '<span class="n-bad">안 눌러서 제자리가 됐어요</span>';
    if (k === 'stuck' || k === 'shake') return '<span class="n-bad">흰색으로 깜빡이는 칸이 곧 사라져요</span>';
    return '';
  }

  /** 아래 카드: 층 쌓기 그림 + 생존자 + (관전이면 부활 진행) */
  function infoHtml(k) {
    const lay = k === 'spec' ? null : (k === 'fell' || k === 'moved' || k === 'stay' ? myLayer() : myLayerOf(T.rd));
    const n = L();
    const a = T.alive, st = T.start;
    if (k === 'spec') return specCard();
    const fl = lay != null ? `<b class="display" style="color:${look(lay).ink}">${floorTxt(lay)}</b> <small>${lay + 1}/${n}</small>` : '';
    return `<div class="ti-row">${stackSvg(lay)}<div class="ti-txt"><div class="ti-l">내 층 ${fl}</div><div class="ti-s">생존 <b class="num">${a}</b>명${st ? `<small> / ${st}명</small>` : ''}</div>${T.fresh != null ? `<div class="ti-f">남은 멀쩡한 칸 <b class="num">${T.fresh}</b></div>` : ''}</div></div>`;
  }

  function specCard() {
    const n = L();
    const need = T.need || 2;
    const run = Math.min(need, T.run || 0);
    let prog = '';
    if (T.revive) {
      const dots = Array.from({ length: need }, (_, i) => `<i class="${i < run || T.ticket ? 'on' : ''}"></i>`).join('');
      prog = `<div class="sp-prog"><span class="sp-dots">${dots}</span><div><b>${T.ticket ? '부활권을 얻었어요!' : `연속 정답 ${run}/${need}`}</b><small>${T.ticket ? '다음 라운드에 맨 아래층으로 돌아와요!' : run > 0 ? '한 번만 더 맞히면 부활권!' : `연속 ${need}문제를 맞히면 돌아와요`}</small></div></div>`;
    } else prog = `<div class="sp-prog off"><div><b>이번 판은 관전이에요</b><small>연습으로 풀면서 친구들을 응원해요</small></div></div>`;
    return `<div class="ti-row">${stackSvg(null)}<div class="ti-txt"><div class="ti-l">남은 친구 <b class="display num">${T.alive}</b>명</div><div class="ti-s">${n}개 층 · 아직 떨어지지 않았어요</div></div></div>${prog}`;
  }

  // ---------------------------------------------------------------- 시간 막대
  function updateBar() {
    const rd = T.rd;
    if (!rd) return;
    const ts = timeState();
    const bar = E.tBar, i = bar.firstElementChild, secs = E.tSecs;
    const show = ts === 'pre' || ts === 'move' || (ts === 'locked' && rd.phase === 'move');
    const vis = ts === 'pre' || ts === 'move';
    bar.style.visibility = vis ? '' : (rd.tabs && !rd.settled ? 'hidden' : '');
    bar.hidden = !vis && !(rd.tabs && !rd.settled);
    secs.hidden = !vis;
    if (!show) return;
    const t = now();
    if (ts === 'pre') {
      const left = Math.max(0, rd.moveStartsAt - t);
      secs.textContent = Math.ceil(left / 1000);
      secs.classList.add('wait');
      i.style.transform = 'scaleX(1)';
      bar.classList.remove('urgent');
    } else {
      const total = Math.max(1, rd.moveEndsAt - rd.moveStartsAt), left = Math.max(0, rd.moveEndsAt - t);
      secs.textContent = (Math.ceil(left / 100) / 10).toFixed(left < 5000 ? 1 : 0);
      secs.classList.remove('wait');
      i.style.transform = `scaleX(${(left / total).toFixed(3)})`;
      const urgent = left < 1800;
      bar.classList.toggle('urgent', urgent);
      if (urgent && curSel() == null && !rd.lowAt) { rd.lowAt = 1; snd('low'); hap('tick'); toast('칸을 골라요! 안 고르면 제자리!', 'gift', 1500); }
    }
  }

  let lastKind = '';
  function loop() {
    raf = 0;
    if (S.screen !== 's-result' || !T.rd) return;
    const k = kindNow();
    if (k !== lastKind) {   // 시간 때문에 단계가 바뀜 (대기 → 이동 → 끝)
      const was = lastKind;
      lastKind = k;
      if (was === 'pre' && k === 'move') startMove();
      render();
      return;
    }
    updateBar();
    if (k === 'pre' || k === 'move') raf = requestAnimationFrame(loop);
  }
  function ensureLoop() {
    lastKind = kindNow();
    if (raf) return;
    if (lastKind === 'pre' || lastKind === 'move') raf = requestAnimationFrame(loop);
  }
  /** 이동 시간이 시작됨: 미리 눌러 둔 칸이 있으면 이제 보낸다 */
  function startMove() {
    const rd = T.rd;
    snd('go', { vol: .5 }); hap('go');
    if (rd.want !== undefined && rd.want !== rd.sel) send({ t: 'move', qi: rd.qi, to: rd.want });
  }

  // ---------------------------------------------------------------- 밖에서 부르는 것
  /** 결과 메시지가 왔을 때: 화면을 그리고 어떤 상황인지 돌려준다 */
  function result(r) {
    const b = r.tile;
    take(b);
    newRound(b);
    showBox();
    const rd = T.rd;
    clearTimeout(settleTimer); clearTimeout(landTimer);
    mapKey = '';
    mount();
    render();
    // 다른 정답 제목 덮어쓰기: 관전 중이면 "연습"
    if (T.out || rd.wasOut) $('resTitle').textContent = r.ok ? '연습: 정답!' : (S.ans && S.ans.qi === r.qi ? '연습: 오답' : '연습: 시간 끝');
    return { kind: kindNow(), ok: !!r.ok };
  }
  /** 같은 결과를 다시 받음(새로고침/재접속): 이전 상태를 이어서 */
  function resume(b) {
    if (!b || !Array.isArray(b.layers)) return;
    take(b);
    newRound(b);
    mapKey = '';
    if (S.screen === 's-result') render();
  }
  function feedback(x, r) {
    const rd = T.rd;
    const bottom = rd && myLayerOf(rd) === bottomLayer();
    if (x.kind === 'spec') {
      if (r.ok) { hap('tap'); snd('correct', { vol: .6 }); if (T.ticket) { setTimeout(() => { snd('rankup'); hap('rankup'); confetti(30); }, 450); } }
      else { hap('tap'); snd('pop', { vol: .5 }); }
      return;
    }
    if (x.kind === 'stuck') {
      hap(bottom ? 'lost' : 'wrong'); snd('wrong');
      return;
    }
    // 정답
    if (r.streak >= 2) { hap('streak', r.streak); snd('correct2', { streak: r.streak }); } else { hap('correct'); snd('correct'); }
    confetti(18);
  }
  /** 새 판 시작 (카운트다운): 지난 판 기록을 지운다 */
  function reset() { stop(); Object.assign(T, { tl: '', cell: null, out: false, run: 0, ticket: false, rd: null, justRevived: 0, fresh: null }); mapKey = ''; }
  function stop() { cancelAnimationFrame(raf); raf = 0; clearTimeout(settleTimer); clearTimeout(landTimer); document.getElementById('app').classList.remove('tile-focus'); }
  function clear() {
    stop();
    const box = $('tileBox');
    if (box) { box.hidden = true; delete box.dataset.k; }
    const sc = $('s-result');
    sc.classList.remove('tile'); delete sc.dataset.tk;
    S.you && delete S.you.tileOut;
  }
  function showBox() { $('tileBox').hidden = false; $('s-result').classList.add('tile'); }

  // ---------------------------------------------------------------- 카운트다운 · 문제 화면 띠
  function countHtml() {
    return `<div class="bellbar"><span class="btag tile">${icon('stack-2')}사라지는 땅</span></div><p>맞히면 옆 칸으로 이동!<br>틀리면 <b>한 층 아래로 떨어져요</b></p>`;
  }

  /** 문제 화면 위 상태 띠: 내 층 · 생존자 · 한 줄 안내 */
  function paintQ() {
    const el = $('qTile');
    const on = S.style === 'tile' && !!S.q && !!T.layers;
    $('s-q').classList.toggle('tile', on);
    if (!on) { el.hidden = true; el.innerHTML = ''; return; }
    const lay = T.out ? null : myLayer();
    const n = L();
    const bottom = lay != null && lay === bottomLayer();
    let msg, cls = '';
    if (T.out) { msg = T.revive ? `관전 연습 · 부활까지 연속 정답 <b>${Math.min(T.need, T.run || 0)}/${T.need}</b>` : '관전 연습 중 · 점수는 없어요'; cls = 'spec'; if (T.ticket) msg = '부활권을 얻었어요! 곧 돌아와요'; }
    else if (T.justRevived > Date.now()) { msg = '부활! 맨 아래층에서 다시 시작'; cls = 'rev'; }
    else if (bottom) { msg = '여기서 틀리면 <b>탈락!</b>'; cls = 'danger'; }
    else msg = '맞히면 이동 · 틀리면 <b>한 층 아래로</b>';
    const chip = lay != null
      ? `<span class="tq-floor" style="--fc:${look(lay).face};--fd:${look(lay).side};--fi:${look(lay).ink}">${stackSvg(lay, { w: 26, h: 5, gap: 2, dot: false })}<b>${floorTxt(lay)}</b><small class="num">${lay + 1}/${n}</small></span>`
      : `<span class="tq-floor out">${icon('eye')}<b>관전</b></span>`;
    el.className = 'tilebar ' + cls;
    el.innerHTML = `${chip}<span class="tq-alive">${icon('users')}<b class="num">${T.alive}</b>명</span><span class="tq-msg">${msg}</span>`;
    el.hidden = false;
    $('qScore').innerHTML = '';
    if (cls === 'danger' && !reduced) { el.classList.remove('shk'); void el.offsetWidth; el.classList.add('shk'); }
  }

  // ---------------------------------------------------------------- 최종 화면
  function final(f, t) {
    const w = document.querySelector('.final-wrap');
    const box = $('finalTile');
    w.classList.toggle('tile', !!t);
    w.classList.remove('tile-win', 'tile-out');
    if (!t) { box.hidden = true; box.innerHTML = ''; return false; }
    const early = !!f.early;
    const win = !!t.win;
    w.classList.add(win ? 'tile-win' : 'tile-out');
    const lay = T.out ? null : (T.cell != null ? myLayer() : null);
    const n = L();
    $('finalLbl').textContent = '사라지는 땅 결과';
    $('finalBestL').textContent = '최고 연속';
    if (win) {
      const others = Math.max(0, (t.winners || 1) - 1);
      $('finalRankB').hidden = true;
      $('finalLast').hidden = false;
      $('finalLast').textContent = early ? '끝까지 서 있었어요!' : '살아남았어요!';
      $('finalOf').textContent = '';
      box.innerHTML = `<div class="tf-tile" style="--fc:${look(lay != null ? lay : 0).face};--fd:${look(lay != null ? lay : 0).side}"><span class="tf-hex">${icon('trophy', '', 2.2)}</span></div><div class="tf-t"><b class="display">${early ? '중간까지 버텼어요!' : '우승!'}</b><span>${early ? '선생님이 중간에 끝냈어요' : '끝까지 땅 위에 남았어요'}${others ? ` · 친구 ${others}명과 함께` : ''}</span></div>`;
    } else {
      $('finalRankB').hidden = true;
      $('finalLast').hidden = false;
      const ls = t.lasted || 0;
      $('finalLast').textContent = ls > 0 ? `${ls}라운드 버텼어요!` : '관객석에서 함께했어요!';
      const rk = f.rank >= 1 && f.rank <= 3 ? `${f.of ?? S.count}명 중 ${f.rank}등 · ` : '';
      $('finalOf').textContent = `${rk}다음엔 더 오래 버텨 봐요!`;
      box.innerHTML = `<div class="tf-tile out"><span class="tf-hex">${icon('arrow-down', '', 2.6)}</span></div><div class="tf-t"><b class="display">땅이 사라졌어요</b><span>${t.total ? `${t.total}라운드 중 ${ls}라운드를 버텼어요` : '그래도 끝까지 함께했어요'}</span></div>`;
    }
    box.hidden = false;
    return win;
  }

  return { reset, take, takeYou, result, resume, feedback, showBox, clear, stop, ok, fail, takenMsg, moved, collapse, reviveMsg, countHtml, paintQ, final, T, render };
}
