// town-play.js — 선부동 새 맵 게임(좀비 동네 zt · 경찰과 도둑 cr)의 학생 폰 공용 틀. 약속은 docs/town-games.md
// 내 움직임은 폰이 바로 계산해 자리만 보고하고(서버는 빠르기만 제한), 나머지 사람은 서버 자리를 이어서 그림.
// 3D 가 안 되거나 너무 느린 폰은 위에서 본 지도(flat)로 자동으로 바뀜. 주소에 ?lv=0~2 로 화면 단계를, ?flat=1 로 지도 화면을 고정할 수 있음
import { openTown, snaps, mapPic, drawMap, LV, TAU, turn } from '/zt-3d.js';
import { townView, VIEWS, seg, onSeg, gear, store } from '/town-view.js';
import { townHit } from '/town-hit.js';

export function townPlay(G) {
  const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now();
  const TW = window.TOWN, V = (G.map || TW).V, START = TW.START, P = () => PK.phase, my = () => (PK.me || {}).id, nm = (id) => (PK.roster.get(id) || {}).name || '친구', S = snaps();
  const me = { x: START.x, z: START.z, yaw: Math.PI, vx: 0, vz: 0, v: 0, ep: -1, f: 1, st: 'h', ready: false, dashEnd: 0, cd: 0, cdAll: 1, dx: 0, dz: -1, stun: 0, sent: 0, sx: 0, sz: 0, rest: false };
  let E = null, X = null, M = null, W = null, pic = null, flat = false, loadP = 0, lv = 1, cy = Math.PI, orbit = 0, watch = null, watchAt = 0, round = -1, guide = null;
  /** 그래픽: 'auto' 면 폰 시험 결과(sumus-3d)로 시작해 느리면 스스로 내림 · 0~2 는 학생이 고른 것(스스로 안 내리고, 많이 느리면 한 번만 물어봄) */
  const GFX = 'sumus-town-gfx'; let gfx = store.load(GFX, 'auto'), asked = false; if (!/^[012]$/.test(gfx)) gfx = 'auto';
  /** 느려서 스스로 내린 폰은 사흘 동안 기억해 처음부터 그 단계로 엶(판마다 다시 버벅이지 않게). old = 「가볍게」도 버거워서 다음부터 예전 그림(TW.OLD)으로 여는 폰. ⚙ 에서 「자동」을 다시 누르면 잊음 */
  const SLOW = 'sumus-town-slow', weak = (() => { try { const w = JSON.parse(store.load(SLOW, '') || '{}'); return Date.now() - w.t < 2592e5 ? w : {}; } catch (e) { return {}; } })(), tired = (o) => store.save(SLOW, JSON.stringify(Object.assign(weak, o, { t: Date.now() })));
  const DIR = Q.get('town') === 'old' || (Q.get('town') !== 'new' && gfx === 'auto' && weak.old) ? TW.OLD : TW.DIR;
  const GM = G.map || TW, bump = TW.bodies({ R: V.body }), near = [];
  /** 같은 편끼리 살짝 밀림(town-map.js bodies). 구르는 동안은 빠져나가고, 가만히 서서 일하는 중(스위치·보석)이면 안 밀림 */
  function shove(dt, q, f) {
    const s = GM.team(f & ~32); if (s < 0) return; W.ease(me, dt, V.arm); if (!q && f & 128) return; near.length = 0; for (const [id, e] of S.map) if (id !== my() && Math.abs(e.x - me.x) < 1.2 && Math.abs(e.z - me.z) < 1.2 && GM.team(e.f) === s) near.push({ id, x: e.x, z: e.z });
    const b = bump(me, near, dt, q, W.slide); if (E && b > .25) for (const w of [E.who.get(my()), ...near.filter(e => Math.hypot(e.x - me.x, e.z - me.z) < V.body).map(e => E.who.get(e.id))]) if (w && b > (w.sq || 0)) w.sq = b;
  }
  const mods = [], tut = { on: false, try: false, at: 0, left: 0 };
  /** 덧붙는 것(튜토리얼·소리)을 차례로 부름. 값을 돌려주는 첫 번째 것을 씀 */
  const ask = (k, ...a) => { for (const m of mods) if (m[k]) { let r; try { r = m[k](...a); } catch (e) { console.error(k, e); PK.report && PK.report(k + ': ' + (e.stack || e)); } if (r != null) return r; } return null; };

  const K = {
    kind: G.kind, me, S, V, tut, nm, turn, clamp, $, P, my,
    get view() { return view; }, get gfx() { return gfx; }, get hit() { return HIT; }, get E() { return E; }, get X() { return X; }, get M() { return M; }, get W() { return W; }, get guide() { return guide; }, get flat() { return flat; }, get lv() { return lv; }, get loaded() { return loadP; }, get watch() { return watch; }, get cy() { return cy; }, get want() { return want(); }, get busy() { return held() || !$('#toast').classList.contains('hidden'); },
    toast, act: (k, d) => PK.act(k, d), look(a) { cy = a; orbit = 9; }, stick(x, y) { ix = x; iy = y; }, dash: press, toFlat,
    /** 구르기를 ms 뒤에 다시 쓸 수 있게 */
    cool(ms) { me.cd = now() + ms; me.cdAll = Math.max(1, ms); },
    /** 몸짓: 'turn' 변하기 · 'roll' · 'lunge' */
    fx(id, k, ms) { const w = E && E.who.get(id); if (w) w.fx = { k, t: now(), ms }; },
    puff: (...a) => X && X.puff(...a),
    /** 정전: 그 때부터 1초 동안 깜빡이다 꺼짐 → 0 켜짐 · 1 꺼짐 */
    blink(at, t) { if (!at) return 0; const u = (t - at) / 1000; return u < 1 ? (Math.sin(u * 40) > .2 - u ? 1 : 0) : 1; },
    dots, ago: (d) => `${Math.max(5, Math.round(d * 4.5 / 5) * 5)}m`,
    // 아래 셋은 튜토리얼·소리 모듈(town-tut.js · town-snd.js)이 제 것으로 바꿔 끼움
    hint() { }, card: (o) => PK.fx(o.title, o.cls || 'gold', o.sub || (o.lines || [])[0]), snd() { },
    use(m) { mods.push(m); if (m.phase) try { m.phase(P(), 'none', now()); } catch (e) { console.error(e); } return m; },
  };

  /** 화면 방향이 바뀌면: 끌고 있던 손가락은 놓은 것으로 치고 크기를 다시 잼 */
  const view = townView(() => { if (!K.ui) return; letGo(); lid = null; size(); if (SET) SET.paint(); render(); ask('turned'); }), HIT = townHit(K); let SET = null;
  PK.init({
    kind: G.kind, no: G.no, title: G.title, emoji: G.emoji, bg: 'mg', warm: ['idle', 'happy', 'wow', 'sad'], goText: G.goText,
    onJoined: () => { view.live(true); size(); render(); },
    onPhase: (p, prev) => {
      const t = now(), q = p.sub === 'tut' ? p.tut : null; tut.on = !!q; tut.try = !!q && q.tryIn <= 0; tut.at = q ? t + q.tryIn : 0; tut.left = q ? t + q.left : 0; tut.p = q;
      K.endAt = t + (p.left || 0); K.goAt = t + (p.revealIn || 0);
      if (p.phase === 'lobby' || p.phase === 'ready') { me.ready = false; me.st = 'h'; me.f = 1; S.clear(); round = -1; lobbyCam(); }
      if (p.phase === 'play' && !q && p.round !== round) { round = p.round; watch = null; F.clear(); G.onRound && G.onRound(p, t, prev === 'none'); ask('round', p, t, prev === 'none'); }
      if (p.phase === 'break' && prev !== 'break') { $('#pkFx').className = 'pk-layer'; PK.sfx('stop'); if (prev === 'play' && E && me.ready) HIT.start(!!(G.won && G.won(p)), t); } if (p.phase !== 'break') HIT.end();
      G.onPhase && G.onPhase(p, prev, t); for (const m of mods) if (m.phase) try { m.phase(p, prev, t); } catch (e) { console.error(e); } place(); render();
    },
    onRoster: () => { people(); render(); },
    on: {
      s: (a, t, w) => { S.apply(a, t); if (w != null && G.extra) G.extra(w); },
      me: (d) => { const first = !me.ready; Object.assign(me, { x: d.x, z: d.y, vx: 0, vz: 0, ep: d.ep, ready: true, dashEnd: 0 }); me.yaw = cy = face(); if (E) E.camReset(); G.onMe && G.onMe(d, now(), first); ask('me', d, now()); render(); },
      d: ([id, z]) => { if (id !== my()) K.fx(id, z ? 'lunge' : 'roll', V.dashMs + 120); },
      e: (d) => { const t = now(); if ((d.k === 'bite' || d.k === 'catch') && (d.id === my() || d.by === my())) HIT.hit(t, d.id === my() ? 1 : .7); if (d.k !== 'tut') G.e && G.e(d, t); for (const m of mods) if (m.e) try { m.e(d, t); } catch (e) { console.error(e); } },
    },
    endBig: G.endBig, endLine: G.endLine, endFirst: G.endFirst,
  });

  $('#stage').insertAdjacentHTML('afterbegin', `<div id="tw"><canvas id="gl"></canvas><canvas id="fl" class="hidden"></canvas><div id="edge"></div>
  <div id="hudL"><div class="rw"><div id="role"></div><div id="ics"></div></div><div id="say"><span></span></div></div><div id="hudR"><canvas id="mm"></canvas><div id="tm"></div></div>
  <div id="jh"><span><b>왼쪽</b>을 누르고 끌면 걸어요</span><span><b>오른쪽</b>을 끌면 둘러봐요</span></div><div id="joy" class="hidden rest"><div id="knob"></div></div><button id="act" type="button"><i></i><span></span></button><button id="act2" type="button" class="hidden"><i></i><span></span></button><div id="toast" class="hidden" role="status"></div><div id="over"></div><div id="cutT" class="hidden"></div><div id="msg"></div><div id="slow" class="hidden" role="alertdialog"><p>느려요. <b>자동</b>으로 바꿀까요?</p><button type="button" data-v="1">바꿀게요</button><button type="button">괜찮아요</button></div></div>`);
  /** 화면 가운데에는 한 번에 하나만: 큰 글자(PK.fx) → 알림(toast) → 도움말(town-tut.js). 큰 글자가 뜨거나 ⚙ 카드가 열리면 알림은 비켰다가 다시 나와 남은 시간만큼(적어도 1.2초) 보임. 4초 넘게 못 나오면 지난 소식이라 버림 */
  const big = () => { const f = $('#pkFx'); if (!f || !f.classList.contains('pop')) return false; const a = f.getAnimations && f.getAnimations()[0]; return a ? a.playState === 'running' : +getComputedStyle(f).opacity > .05; }, held = () => big() || !!(SET && SET.open) || (!tut.on && /^(break|end)$/.test(P().phase));   // 큰 글씨·⚙ 카드·판 결과 카드가 떠 있는 동안 알림은 기다림
  let toT = 0, toOn = false; function toast(h, ms = 2200) {
    const e = $('#toast'); let put = false, late = 0; const go = (left) => { if (held()) { e.classList.add('hidden'); late += 80; if (late > 4000) toOn = false; else toT = setTimeout(go, 80, Math.max(left, 1200)); return; } if (left <= 0) { toOn = false; return e.classList.add('hidden'); } toOn = true; if (!put) { put = true; e.innerHTML = h; } e.classList.remove('hidden'); toT = setTimeout(go, 80, left - 80); };
    clearTimeout(toT); toT = setTimeout(go, 0, ms);   // 같은 때 큰 글자를 뒤이어 부르는 곳이 있어서 한 박자 늦게
  }

  /* ── 조작: 왼쪽 끌기 = 걷기, 오른쪽 끌기 = 둘러보기, 단추 = 구르기·덮치기와 기술 ── */
  const box = $('#tw'), at = (e) => { const p = view.pt(e), r = view.rect(box); return { x: p.x - r.left, y: p.y - r.top, w: r.width }; }, joy = $('#joy'), knob = $('#knob'), actB = $('#act'), act2 = $('#act2'), JR = 56; let tid = null, ox = 0, oy = 0, ix = 0, iy = 0, lid = null, lx = 0, moved = false;
  box.addEventListener('pointerdown', (e) => { if (e.target.closest('button, #cfg, #slow')) return; if (SET) SET.close(); const { x, y, w } = at(e); if (P().phase !== 'play') return; try { box.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault();
    if (me.st === 'e') { watch = null; watchAt = now() - 6000; lid = e.pointerId; lx = x; return; }
    if (tid === null && x < w * .55) { tid = e.pointerId; ox = x; oy = y; joy.style.left = x + 'px'; joy.style.top = y + 'px'; knob.style.transform = ''; joy.classList.remove('rest'); } else if (lid === null) { lid = e.pointerId; lx = x; } });
  box.addEventListener('pointermove', (e) => { if (e.pointerId === lid) { const x = at(e).x, d = (x - lx) * .0085; cy -= d; K.turned = (K.turned || 0) + Math.abs(d); lx = x; orbit = 1.6; return; } if (e.pointerId !== tid) return; const q = at(e); let dx = q.x - ox, dy = q.y - oy; const d = Math.hypot(dx, dy);
    if (d > JR) { const k = JR / d; if (d > JR * 1.5) { ox += dx * (1 - JR * 1.5 / d); oy += dy * (1 - JR * 1.5 / d); joy.style.left = ox + 'px'; joy.style.top = oy + 'px'; } dx *= k; dy *= k; }   // 손가락이 멀리 가면 동그라미가 따라옴
    knob.style.transform = `translate(${dx}px,${dy}px)`; if (d / JR < .14) ix = iy = 0; else { ix = dx / JR; iy = dy / JR; if (!moved && !tut.on) { moved = true; $('#jh').classList.add('hidden'); } } e.preventDefault(); });
  const letGo = () => { tid = null; ix = iy = 0; joy.classList.add('rest'); joy.style.left = joy.style.top = knob.style.transform = ''; }, up = (e) => { if (e.pointerId === lid) lid = null; if (e.pointerId === tid) letGo(); }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  document.addEventListener('touchmove', (e) => { if (!$('#game').classList.contains('hidden')) e.preventDefault(); }, { passive: false }); addEventListener('contextmenu', (e) => e.preventDefault());
  /** 지금 끄는 쪽(세계 방향, 세기 0~1) */
  function want() { const l = Math.min(1, Math.hypot(ix, iy)); if (l < .1) return null; const a = (flat ? Math.PI : cy) + Math.atan2(-ix, -iy); return { x: Math.sin(a), z: Math.cos(a), l: Math.max(.45, l), a }; }
  /** 큰 단추: 구르기·덮치기. 게임이 tap 을 주면(감옥에서 두드리기) 그것만 부름 */
  function press() {
    const t = now(), D = (tut.on ? { n: '구르기', cd: 1200 } : G.dash && G.dash(t)); if (P().phase !== 'play' || !me.ready || !D) return; if (D.tap) { D.tap(t); PK.buzz(12); return; }
    if ((tut.on && !tut.try) || me.st === 'e' || me.st === 't' || t < me.cd || t < me.stun) return;
    const q = want(); me.dx = q ? q.x : Math.sin(me.yaw); me.dz = q ? q.z : Math.cos(me.yaw); me.dashEnd = t + V.dashMs; me.cdAll = D.cd; me.cd = t + D.cd; K.fx(my(), D.side ? 'lunge' : 'roll', V.dashMs + 120); ask('dash', t);
    if (!tut.on) PK.act('d', { x: +me.dx.toFixed(3), y: +me.dz.toFixed(3) }); PK.buzz(25); if (!K.snd(D.side ? 'lunge' : 'roll')) PK.tone(D.side ? 160 : 420, .22, D.side ? 'sawtooth' : 'sine', .09, 0, D.side ? 420 : 900);
  }
  function press2() { const t = now(), D = !tut.on && G.skill && G.skill(t); if (P().phase !== 'play' || !me.ready || !D || D.left > 0 || D.off) return; PK.buzz(25); G.onSkill && G.onSkill(t); }
  for (const [b, f] of [[actB, press], [act2, press2]]) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('dn'); f(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('dn')); }
  const keys = new Set(); addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (e.code === 'Space') { if (!e.repeat) press(); e.preventDefault(); return; } if (e.key.toLowerCase() === 'e' && !e.repeat) press2(); keys.add(e.key.toLowerCase()); kb(); }); addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); kb(); });
  function kb() { if (tid !== null) return; const h = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), x = h('arrowright', 'd') - h('arrowleft', 'a'), y = h('arrowdown', 's') - h('arrowup', 'w'), m = Math.hypot(x, y) || 1; ix = x / m; iy = y / m; }

  /* ── 내 움직임 ── */
  /** 서 있는 자리에서 가장 멀리 트인 쪽(조금은 놀이 구역 가운데 쪽을 좋아함) */
  function face() { if (!W) return Math.PI; const z = P().zone, c = z ? Math.atan2(z.x - me.x, z.z - me.z) : 0; let b = Math.PI, bv = -1; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, s = Math.sin(a), k = Math.cos(a); let d = .5; while (d < 16 && !W.wall(me.x + s * d, me.z + k * d)) d += .5; const v = d + (z ? 3 * Math.cos(a - c) : 0); if (v > bv) { bv = v; b = a; } } return b; }
  /** 그래픽 고르기. 자동으로 돌아오면 폰 시험 결과부터 다시 */
  const best = () => Math.min(clamp(+store.load('sumus-3d', 1) || 0, 0, 2) | 0, weak.lv ?? 2);
  function setGfx(v, from) { if (v === 'auto' && from === undefined) { delete weak.lv; delete weak.old; tired(); } else if (v === 'auto') tired({ lv: from }); gfx = v; asked = false; slow = 0; fps = []; store.save(GFX, v); lv = v === 'auto' ? Math.min(best(), from ?? 2) : +v; if (E) { E.level(lv); size(); } $('#slow').classList.add('hidden'); }
  function askSlow() { asked = true; const e = $('#slow'); e.classList.remove('hidden'); setTimeout(() => e.classList.add('hidden'), 9000); }
  function step(dt, t) {
    const sv = S.map.get(my()), f = sv ? sv.f : 1; me.f = f; me.st = tut.on ? 'h' : G.state ? G.state(f) : f & 64 ? 'e' : f & 16 ? 't' : f & 8 ? 'z' : 'h'; if (tut.on && !tut.try && t >= tut.at) tut.try = true;
    if (P().phase !== 'play' || !me.ready || !W || me.st === 'e' || me.st === 't' || t < me.stun || (tut.on && !tut.try)) { me.vx = me.vz = me.v = 0; if (P().phase === 'play' && me.ready) spin(dt, null); return; }
    const da = t < me.dashEnd, q = want(), sp = (tut.on ? V.walk : G.speed ? G.speed(P(), t) : V.walk) * (da ? V.dash : q ? q.l : 0), k = 1 - Math.exp(-dt * (da ? 30 : 14)), jx = da ? me.dx : q ? q.x : 0, jz = da ? me.dz : q ? q.z : 0, x0 = me.x, z0 = me.z;
    me.vx += (jx * sp - me.vx) * k; me.vz += (jz * sp - me.vz) * k; W.slide(me, me.vx * dt, me.vz * dt); if (!da) shove(dt, q, f); if (G.walls && !tut.on) G.walls(me, x0, z0); me.v = Math.hypot(me.x - x0, me.z - z0) / Math.max(dt, .001); const mv = me.v > .3; if (q || da) me.yaw = turn(me.yaw, Math.atan2(jx, jz), Math.min(1, dt * (da ? 20 : 11))); spin(dt, q);
    if (!mv && !q && sv && t - me.sent > 900 && Math.hypot(sv.tx - me.x, sv.tz - me.z) > .3) { me.x += (sv.tx - me.x) * Math.min(1, dt * 4); me.z += (sv.tz - me.z) * Math.min(1, dt * 4); }
    if ((mv && t - me.sent > 48) || (!mv && (!me.rest || (t - me.sent > 150 && Math.hypot(me.x - me.sx, me.z - me.sz) > .05)))) {   // 가만히 서 있다 친구에게 조금 밀린 자리도 알림
      PK.socket.volatile.emit(G.kind + ':a', { k: 'p', v: [+me.x.toFixed(2), +me.z.toFixed(2), me.ep] }); me.sent = t; me.sx = me.x; me.sz = me.z; me.rest = !mv; } if (mv) me.rest = false;
  }
  function spin(dt, q) { if (orbit > 0) { if (lid === null) orbit -= dt; return; } if (q) { let d = q.a - cy; d = Math.atan2(Math.sin(d), Math.cos(d)); cy += Math.sin(d) * dt * 1.7; } }   // 걷는 쪽으로 화면이 천천히 따라 돔

  /* ── 길 안내 ── 게임이 준 자리들 가운데 걸어서 가장 가까운 곳으로. 거리표는 자리마다 한 번만 만들어 둠(움직이는 사람은 0.5초마다 새로, 가까이만) */
  let guideAt = 0, preyAt = 0, prey = ''; const F = new Map(); let Fk = '';
  function lead(t) {
    if (t < guideAt || !W) return; guideAt = t + 220; guide = null; const p = P(); if (p.phase !== 'play' || !me.ready || (tut.on && !tut.try)) return;
    const L = tut.on ? ask('guide', p, t) : G.guide && G.guide(p, t); if (!L || !L.length) return; const z = JSON.stringify(p.zone || 0); if (z !== Fk) { Fk = z; F.clear(); }
    let b = null, made = false;
    for (const q of L) {
      let d, f = null; if (q.move) d = Math.hypot(q.x - me.x, q.z - me.z); else { f = F.get(q.key); if (!f || f.x !== q.x || f.z !== q.z) { if (made) { guideAt = t + 40; continue; } made = true; if (F.size > 11) F.delete(F.keys().next().value); F.set(q.key, f = { x: q.x, z: q.z, d: W.field([q]) }); } d = W.at(f.d, me.x, me.z); }
      const v = d + (q.bias || 0); if (!b || v < b.v) b = Object.assign({}, q, { d, v, f });
    }
    if (!b || b.d > 1e4) return; let dir = null;
    if (b.move) { if (t > preyAt || prey !== b.key) { preyAt = t + 480; prey = b.key; F.set('~p', { x: b.x, z: b.z, d: W.field([b], b.far || 260) }); } if (b.d > (b.near || 1.6)) dir = W.down(F.get('~p').d, me.x, me.z) || { x: (b.x - me.x) / b.d, z: (b.z - me.z) / b.d }; } else if (b.d > (b.near || 1.6)) dir = W.down(b.f.d, me.x, me.z);
    guide = Object.assign(b, { dir });
  }

  /* ── 불러오기 ── */
  const bar = () => { const b = $('#ldp i'); if (b) b.style.width = Math.round(loadP * 100) + '%'; };
  function place() { if (!M) return; const p = P(), z = p.zone && p.phase !== 'lobby' && !tut.on ? p.zone : null, k = z ? JSON.stringify(z) : ''; if (k !== place.k) { place.k = k; W.setZone(z); if (X) X.zone(z); } if (G.place) G.place(p, X); }
  function people() { if (!E) return; const ids = new Set(PK.roster.keys()); ids.add(my()); for (const [id, q] of PK.roster) { const w = E.person(id, { name: q.name, spec: id === my() ? PK.av : AV.of(q), me: id === my() }); if (w) w.noTag = false; } if (PK.me && !E.who.has(my())) E.person(my(), { name: PK.me.name, spec: PK.av, me: true }); for (const id of [...E.who.keys()]) if (!ids.has(id) && String(id)[0] !== '~') E.drop(id); }
  async function boot() {
    lv = Q.has('lv') ? clamp(+Q.get('lv'), 0, 2) | 0 : gfx === 'auto' ? best() : +gfx;
    try { if (Q.get('flat')) throw new Error('flat'); E = await openTown($('#gl'), { dir: DIR, at: [START.x, START.z], max: 64, step: (p) => { if (loadP < 1) { loadP = Math.min(.97, p); bar(); } } }); M = E.M; X = E.game(); E.level(lv); if (E.sway) E.sway.on = (p, w, f) => { if (w.me && f > .45 && P().phase === 'play') { K.snd('tock'); PK.buzz(8); } }; E.R.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toFlat('폰이 힘들어해서 지도 화면으로 바꿨어요'); }); size(); }
    catch (e) { console.warn('3D', e.message); if (e.message !== 'flat' && PK.report) PK.report('3d: ' + e.message); try { M = M || await (await fetch(DIR + 'town.json')).json(); } catch (_) { loadP = -1; render(); return; } E = X = null; flat = true; }
    W = TW.world(M); pic = mapPic(M, 1); if (flat) toFlat(); loadP = 1; loadedAt = now(); if (me.ready) me.yaw = cy = face(); people(); lobbyCam(); place(); G.loaded && G.loaded(K); ask('loaded'); render();
  }
  function toFlat(msg) { flat = true; const jh = $('#jh'); if (jh && jh.children[1]) jh.children[1].remove(); E = X = null; HIT.end(); $('#slow').classList.add('hidden'); if (SET) SET.paint(); $('#gl').classList.add('hidden'); $('#fl').classList.remove('hidden'); size(); if (msg) toast(msg, 3200); }
  let cw = 0, ch = 0; function size() { const w = box.clientWidth, h = box.clientHeight; if (!w) return; cw = w; ch = h; if (E) E.size(cw, ch); const c = $('#fl'), d = Math.min(2, devicePixelRatio || 1); c.width = cw * d; c.height = ch * d; const m = $('#mm'), mw = (m.clientWidth || 100) * 2; if (m.width !== mw) m.width = m.height = mw; } if (window.ResizeObserver) new ResizeObserver(() => { if (box.clientWidth !== cw || box.clientHeight !== ch) size(); }).observe(box); else addEventListener('resize', size);

  /* ── 그리기 ── */
  const LOB = Math.atan2(START.x - TW.LOOK.x, START.z - TW.LOOK.z);
  function lobbyCam() { if (!E || me.ready) return; me.x = START.x; me.z = START.z; if (E.camReset) E.camReset(); }
  const look = (id, f, t) => (tut.on ? 0 : G.look ? G.look(id, f, t) : f & 8 ? 1 : 0);
  let last = now(), fps = [], slow = 0, mmT = 0, loadedAt = 1e15;
  function frame(n) {
    requestAnimationFrame(frame); const raw = (n - last) / 1000, dt = Math.min(.05, Math.max(.001, raw)), t = now(), T = t / 1000; last = n; if (!PK.joined || document.hidden) return; if (!cw) { size(); if (!cw) return; }
    const p = P(), play = p.phase === 'play', on = play || p.phase === 'break'; step(dt, t); S.step(dt); lead(t); if (toOn && held()) $('#toast').classList.add('hidden'); ask('frame', p, t, dt, T);
    let eye = me; if (on && me.st === 'e') { if (t - watchAt > 6000 || !watch || !S.map.has(watch) || S.map.get(watch).f & 64) { watchAt = t; const l = [...S.map].filter(([i, e]) => !(e.f & 64) && i !== my()), h = l.filter(([, e]) => !(e.f & 24)), L = h.length ? h : l; watch = L.length ? L[Math.floor(Math.random() * L.length)][0] : null; } if (watch) { eye = S.map.get(watch); if (orbit <= 0) cy = turn(cy, eye.yaw, Math.min(1, dt * 1.6)); else if (lid === null) orbit -= dt; } }
    if (HIT.over(t)) { HIT.end(); render(); }
    if (HIT.frozen(t)) ; else if (E) scene(p, play, on, eye, dt, t, T); else if (flat && M) flatView(p, on, eye, t, T); hud(p, play, t, T);
    if (t > mmT && M && play) { mmT = t + 90; const c = $('#mm'); mini(c, eye, c.width / 2 / 22, 9, p, t, T); }
    // 느려지면 스스로 한 단계씩 가볍게, 그래도 느리면 지도 화면
    if (E && !Q.has('lv') && raw < 1 && (play || (p.phase === 'lobby' && gfx === 'auto' && t - loadedAt > 6000))) { fps.push(raw);   // 대기실에서부터 재어, 판이 시작되기 전에 알맞은 단계를 찾음
      if (fps.length >= 60) { const f = fps.length / fps.reduce((a, b) => a + b, 0); fps = []; slow = f < 23 ? slow + 1 : 0; if (gfx !== 'auto') { if (slow >= 3 && !asked && !(SET && SET.open)) askSlow(); } else if (slow >= 2 && lv > 0) { E.level(--lv); tired({ lv }); slow = 0; size(); toast(`느려져서 화면을 ‘${LV[lv].n}’로 바꿨어요`); } else if (play && slow >= 4) { if (!weak.old) tired({ lv: 0, old: 1 }); if (f < 13) toFlat('폰이 힘들어해서 지도 화면으로 바꿨어요'); } } } else fps = [];
  }
  function scene(p, play, on, eye, dt, t, T) {
    E.work(play ? 3 : 9); const cut = on && HIT.cut;
    for (const [id, w] of E.who) { if (String(id)[0] === '~') continue; const self = id === my(); if (on) { const e = S.map.get(id); if (!e || ((e.f & 64) && !(self && cut)) || (self && !me.ready)) { w.on = false; continue; } w.on = true; w.look = look(id, e.f, t); w.zom = w.look === 1 ? 1 : 0; if (self) { w.x = me.x; w.z = me.z; w.yaw = me.yaw; E.gait(w, cut ? 0 : me.v, dt); if (cut) HIT.pose(w, t, X); HIT.ghosts(E, w, t, t < me.dashEnd && !cut, me.dashEnd, V.dashMs, me.st === 'z' && G.dust ? G.dust : G.ghost || '#ffc2dd', lv); } else { w.x = e.x; w.z = e.z; w.yaw = e.yaw; E.gait(w, e.v, dt); } } else { w.on = self; w.look = w.zom = 0; w.x = me.x; w.z = me.z; w.yaw = LOB + Math.sin(T * .9) * .35; E.gait(w, 0, dt); } }
    const dk = on && !tut.on && G.dark ? G.dark(p, t) : 0; if (Math.abs(dk - (scene.dk ?? -1)) > .015) { scene.dk = dk; E.dark(dk); E.lampsUpdate(); } if (cut) eye = me; E.lights[0].set(eye.x, eye.z, 8.5, on && dk > 0 ? (me.st === 'z' ? .42 : .58) : 0);
    if (G.draw) G.draw(X, p, t, T, dt, eye); ask('draw', X, p, t, T, dt, eye); const gd = play && me.st !== 'e' && guide && guide.dir, bk = gd ? Math.max(0, -(gd.x * Math.sin(cy) + gd.z * Math.cos(cy))) * .95 : 0; X.way(gd ? { x: eye.x - gd.x * bk, z: eye.z - gd.z * bk } : eye, gd, guide ? guide.c || '#ffd23f' : '#fff', T);   /* 목표가 등 뒤면 화면 안에 들어오게 발 가까이 */ X.sees(me.st === 'e' ? 60 : 22); X.tick(T, dt);
    if (on && me.v > 2.6 && Math.random() < dt * 9) X.puff(me.x, .08, me.z, me.st === 'z' && G.dust ? G.dust : '#8f84d8', 1, .5, 420, .42);
    if (on) { if (t < me.dashEnd && Math.random() < .5) X.puff(me.x, .3, me.z, me.st === 'z' && G.dust ? G.dust : '#ffffff', 1, .7, 380, .5); if (cut) HIT.camera(E, t); else { if (!ask('camera', p, t, dt, T)) E.follow(eye, cy, dt); HIT.shake(E.cam, t); } }
    else { const a = LOB + Math.sin(T * .25) * .1, L = cw > ch, s = Math.sin(a), k = Math.cos(a), c = p.phase !== 'ready', D = L ? 3.6 : c ? 5 : 4; E.cam.position.set(me.x + s * D, 1.1, me.z + k * D); E.cam.lookAt(me.x - s * 2 + (L ? k * 1.5 : 0), L ? 1.1 : c ? -.55 : .75, me.z - k * 2 - (L ? s * 1.5 : 0)); }   // 대기실: 썸어스 학원을 등지고 선 내 캐릭터
    E.people({ near: 22, k: .1, min: .6, max: 1.5, gap: on ? 2.3 : 0 }); E.render();
  }
  /** 작은 지도에 찍을 사람. see = 쫓는 쪽이 보이는 거리(쫓기는 폰) · prey = 쫓기는 쪽이 보이는 거리(쫓는 폰) · mate = 같은 편 · all(id, e) = 멀어도 보여 줄 사람. 멀리까지 다 보이면 재미가 없음 */
  function dots(p, eye, { see = 18, prey: far = 26, mate = 40, all } = {}) { const L = [], z = me.st === 'z', free = me.st === 'e' || tut.on; for (const [id, e] of S.map) { if (e.f & 64) continue; if (id === my() && me.ready && me.st !== 'e') continue; const zz = (e.f & 24) !== 0, d = Math.hypot(e.x - eye.x, e.z - eye.z); if (!free && d > (zz === z ? mate : z ? far : see) && !(all && all(id, e))) continue; L.push(Object.assign({ x: e.x, z: e.z, k: zz ? 'z' : 'h' }, G.dot && G.dot(e, id))); } if (me.ready && me.st !== 'e') L.push({ x: me.x, z: me.z, k: 'me', yaw: me.yaw }); return L; }
  const marks = (p, t) => { const a = !tut.on && G.marks ? G.marks(p, t) : {}, b = ask('marks', p, t); return b ? Object.assign({}, a, b, { items: [...(a.items || []), ...(b.items || [])] }) : a; };
  /** 작은 지도: 내가 보는 쪽이 늘 위 */
  function mini(c, eye, s, dot, p, t, T) { const x = c.getContext('2d'), h = c.width / 2, a = flat ? 0 : cy - Math.PI; x.save(); x.translate(h, h); x.rotate(a); x.translate(-h, -h); drawMap(x, M, pic, 1, Object.assign({ turn: a, w: c.width, h: c.height, x: eye.x, z: eye.z, s, zone: tut.on ? null : p.zone, dot, t: T, who: !tut.on && G.dots ? G.dots(p, eye) : dots(p, eye) }, marks(p, t))); x.restore(); }
  function flatView(p, on, eye, t, T) {   // 3D 가 안 되는 폰: 위에서 본 지도 위에 캐릭터 그림
    const c = $('#fl'), x = c.getContext('2d'), d = c.width / cw, s = Math.min(cw, ch) / 17 * d, e0 = on ? eye : START; drawMap(x, M, pic, 1, Object.assign({ w: c.width, h: c.height, x: e0.x, z: e0.z, s, zone: on && !tut.on ? p.zone : null, dot: 11 * d, t: T, who: [] }, on ? marks(p, t) : {}));
    const L = on ? [...S.map].filter(([, e]) => !(e.f & 64)).map(([id, e]) => ({ id, x: id === my() ? me.x : e.x, z: id === my() ? me.z : e.z, k: look(id, e.f, t), f: e.f })) : [{ id: my(), x: e0.x, z: e0.z, k: 0, f: 0 }]; L.sort((a, b) => a.z - b.z); if (guide && guide.dir && on) { const a = Math.atan2(guide.dir.z, guide.dir.x); x.save(); x.translate(c.width / 2 + Math.cos(a) * 44 * d, c.height / 2 + Math.sin(a) * 44 * d); x.rotate(a); x.fillStyle = guide.c || '#ffd23f'; x.beginPath(); x.moveTo(16 * d, 0); x.lineTo(-8 * d, -11 * d); x.lineTo(-8 * d, 11 * d); x.fill(); x.restore(); }
    const RING = { 1: 'rgba(120,255,60,.55)', 2: 'rgba(90,160,255,.6)', 3: 'rgba(255,190,70,.5)' };
    for (const q of L) { const r = PK.roster.get(q.id) || PK.me; if (!r) continue; const X1 = c.width / 2 + (q.x - e0.x) * s, Y1 = c.height / 2 + (q.z - e0.z) * s, h = 46 * d; if (X1 < -60 || Y1 < -60 || X1 > c.width + 60 || Y1 > c.height + 90) continue; if (RING[q.k]) { x.fillStyle = RING[q.k]; x.beginPath(); x.ellipse(X1, Y1, h * .55, h * .32, 0, 0, TAU); x.fill(); } const sp = q.id === my() ? PK.av : AV.of(r); AV.draw(x, q.k === 1 ? Object.assign({}, sp, { color: '#93e04c', eyes: 'dizzy' }) : sp, X1, Y1, h, { pose: q.k === 1 ? 'wow' : 'idle' }); x.font = `800 ${12 * d}px sans-serif`; x.textAlign = 'center'; x.fillStyle = q.k === 1 ? '#c8ff8a' : '#fff'; x.strokeStyle = '#221856'; x.lineWidth = 4 * d; x.strokeText(r.name, X1, Y1 + 15 * d); x.fillText(r.name, X1, Y1 + 15 * d); }
  }

  /* ── 글자·단추·긴장감 ── */
  let sayT = null, icT = null, beat = 0; const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function btn(b, D, left, all) { b.classList.toggle('hidden', !D); if (!D) return; const sp = b.querySelector('span'), lab = left > 0 ? String(Math.ceil(left / 1000)) : D.n; if (sp.textContent !== lab) sp.textContent = lab; b.classList.toggle('z', !!D.side); b.classList.toggle('off', !!D.off); b.classList.toggle('tap', !!D.tap); b.querySelector('i').style.height = (left > 0 ? clamp(left / all, 0, 1) * 100 : 0) + '%'; }
  function hud(p, play, t, T) {
    const showing = tut.on && !tut.try; for (const id of ['#hudL', '#hudR']) $(id).classList.toggle('hidden', !play || showing); $('#jh').classList.toggle('hidden', !play || moved || me.st === 'e' || tut.on); joy.classList.toggle('hidden', !play || showing || me.st === 'e');
    if (!play || showing) { actB.classList.add('hidden'); act2.classList.add('hidden'); $('#edge').style.opacity = 0; $('#slow').classList.add('hidden'); if (tid !== null) letGo(); return; }
    const h = (tut.on ? ask('hud', p, t) || { role: '연습', say: '', left: tut.left - t } : loadP < 0 ? { say: '동네를 못 불러왔어요. 새로고침해 주세요' } : !M ? { say: `동네를 불러오는 중 <b>${Math.round(loadP * 100)}%</b>` } : G.hud(p, t)) || {}, z = !!h.side;
    const rl = $('#role'); if (rl.textContent !== (h.role || '')) rl.textContent = h.role || ''; rl.className = z ? 'z' : ''; rl.style.display = h.role ? '' : 'none';
    const left = Math.max(0, Math.ceil((h.left ?? 0) / 1000)), tm = $('#tm'), ts = h.count ? `${left}` : mmss(left); if (tm.textContent !== ts) tm.textContent = ts; tm.classList.toggle('warn', !!(h.warn ?? (h.count || left <= 15)));
    const ic = JSON.stringify(h.icons || []); if (ic !== icT) { icT = ic; $('#ics').innerHTML = (h.icons || []).map(i => `<i class="${i ? 'on' : ''}"></i>`).join(''); $('#ics').style.display = (h.icons || []).length ? '' : 'none'; }
    const s = h.say || ''; if (s !== sayT) { sayT = s; $('#say span').innerHTML = s; }
    const D = tut.on ? { n: '구르기' } : G.dash && me.st !== 'e' ? G.dash(t) : null, D2 = !tut.on && G.skill && me.st !== 'e' ? G.skill(t) : null; btn(actB, D, D && !D.tap ? me.cd - t : 0, me.cdAll); btn(act2, D2, D2 ? D2.left || 0 : 0, D2 ? D2.cd || 1 : 1);
    const dg = clamp(h.danger || 0, 0, 1), e = $('#edge'); e.classList.toggle('z', z); e.style.opacity = z ? .3 : dg * (.62 + .38 * Math.sin(T * (6 + dg * 9))); K.danger = dg;   // 쫓는 쪽이 가까우면 가장자리가 붉어지고 두근두근
    if (dg > .05 && t > beat) { beat = t + 900 - dg * 560; if (!K.snd('heart', dg)) { PK.tone(62, .13, 'sine', .3); PK.tone(52, .15, 'sine', .26, .15); } if (dg > .6) PK.buzz(18); }
  }
  const chip = () => { const p = P(), ph = p.phase; return (ph === 'play' && !tut.on) || ph === 'break' ? `${p.round} / ${p.rounds}판` : tut.on ? '연습' : G.title; };
  const GN = [['auto', '자동'], ...LV.map((q, i) => [i, q.n])];
  function choose(k, v) { if (k === 'view') { view.set(v); render(); } if (k === 'gfx') setGfx(v); if (k === 'snd' && (v === '1') === PK.muted) $('#pkMute').click(); }
  SET = gear(box, { opened: () => $('#slow').classList.add('hidden'), head: () => `<b>${PK.esc((PK.me || {}).name || '')}</b><i>${chip()}</i>`, set: choose, rows: () => seg('view', '화면 방향', VIEWS, view.mode) + (flat ? '<div class="tv-row"><span>그래픽</span><em>이 폰은 지도 화면으로 해요</em></div>' : seg('gfx', '그래픽', GN, gfx)) + seg('snd', '소리', [[1, '켬'], [0, '끔']], PK.muted ? 0 : 1) });
  onSeg($('#msg'), choose); $('#slow').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('#slow').classList.add('hidden'); if (b.dataset.v) setGfx('auto', Math.max(0, lv - 1)); });
  // 내보내져서 입장 화면으로 돌아가면 눕힌 것을 풀어 줌(글자판을 써야 하니까)
  new MutationObserver(() => view.live(!$('#game').classList.contains('hidden'))).observe($('#game'), { attributes: true, attributeFilter: ['class'] });
  function render() {
    const p = P(), ph = p.phase, el = $('#msg'); if (!PK.me) return; PK.chip(chip()); document.documentElement.classList.toggle('tv-full', view.land || ph === 'play' || ph === 'break'); el.classList.toggle('hidden', ph === 'play' || ph === 'end' || ph === 'ready'); box.classList.toggle('carded', !el.classList.contains('hidden'));
    if (ph === 'lobby' || ph === 'none') { el.innerHTML = `<div class="card">${G.lobby()}${seg('view', '화면 방향', VIEWS, view.mode)}${loadP < 0 ? '<p>동네를 못 불러왔어요. 새로고침해 주세요</p>' : loadP < 1 ? '<div id="ldp"><i></i></div><p>동네를 불러오고 있어요</p>' : '<p>선생님이 시작하면 출발해요 · 지도 자료 © OpenStreetMap 기여자</p>'}</div>`; bar(); }
    if (ph === 'break') el.innerHTML = `<div class="card">${G.rest(p, (((p.sum || {}).pts || []).find(x => x[0] === my()) || [0, 0])[1], (PK.roster.get(my()) || PK.me).score || 0)}</div>`;
  }
  K.ui = 1; window.TP = K; view.live(!$('#game').classList.contains('hidden')); size(); const old = $('#old'); if (old) old.remove(); requestAnimationFrame(frame); boot();
  // 튜토리얼과 소리는 따로 만든 것을 끼움(없거나 못 받아도 게임은 됨)
  for (const [u, f] of [['/town-snd.js', 'sndPlay'], ['/town-tut.js', 'tutPlay']]) import(u).then(m => m[f] && m[f](K, G)).catch(e => console.warn(u, e.message));
  return K;
}
