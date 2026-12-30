// zt-play.js — 좀비 동네 학생 폰: 내 캐릭터 뒤를 따라가는 3D. 내 움직임은 폰이 바로 계산해 자리만 보고하고(서버는 빠르기만 제한), 나머지는 서버 자리를 이어서 그림
// 3D 가 안 되거나 너무 느린 폰은 위에서 본 지도(flat)로 자동으로 바뀜. 주소에 ?lv=0~2 로 화면 단계를, ?flat=1 로 지도 화면을 고정할 수 있음
import { openTown, snaps, mapPic, drawMap, LV, TAU, turn } from '/zt-3d.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = ZT.V, NM = (id) => (PK.roster.get(id) || {}).name || '친구', now = () => performance.now();
const P = () => PK.phase, my = () => (PK.me || {}).id, S = snaps(), PK1 = 1;   // PK1 = 지도 그림 한 점 px
const me = { x: ZT.START.x, z: ZT.START.z, yaw: Math.PI, vx: 0, vz: 0, ep: -1, st: 'h', ready: false, dashEnd: 0, cd: 0, cdAll: 1, dx: 0, dz: -1, stun: 0, sent: 0, rest: false, v: 0 };
let hidden = false, pw = [], endAt = 0, revealAt = 0, bus = null, myPt = 0, darkAt = 0, E = null, X = null, M = null, W = null, pic = null, flat = false, loadP = 0, lv = 1, cy = Math.PI, orbit = 0, watch = null, watchAt = 0, round = -1;
const turnT = new Map();   // 좀비로 바뀌기 시작한 때

PK.init({
  kind: 'zt', no: 12, title: '좀비 동네 (맛보기)', emoji: '🚌', bg: 'mg', warm: ['idle', 'happy', 'wow', 'sad'], goText: '흩어져라!',
  onJoined: () => { size(); render(); },
  onPhase: (p, prev) => {
    const t = now(); endAt = t + (p.left || 0); revealAt = t + (p.revealIn || 0); if (p.pw) pw = p.pw;
    bus = p.bus ? { d: p.bus.d, x: p.bus.x, z: p.bus.z, in: t + p.bus.in, out: t + p.bus.out, at: M ? ZT.busAt(M, p.bus.d) : null } : null;
    if (p.phase === 'lobby' || p.phase === 'ready') { me.ready = false; me.st = 'h'; S.clear(); turnT.clear(); round = -1; darkAt = 0; lobbyCam(); }
    if (p.phase === 'play' && p.round !== round) { round = p.round; darkAt = prev === 'none' ? 1 : t; turnT.clear(); watch = null; if (p.sub === 'hide') setTimeout(() => { PK.tone(110, .5, 'sawtooth', .08, 0, 38); }, 250); }
    if (p.phase === 'break' && prev !== 'break') { $('#pkFx').className = 'pk-layer'; const e = ((p.sum || {}).pts || []).find(x => x[0] === my()); myPt = e ? e[1] : 0; PK.sfx('stop'); }
    place(); render();
  },
  onRoster: () => { people(); render(); },
  on: {
    s: (a, t, w) => { S.apply(a, t); if (w) pw = w; },
    me: (d) => {
      Object.assign(me, { x: d.x, z: d.y, vx: 0, vz: 0, ep: d.ep, ready: true, dashEnd: 0 }); hidden = !!d.z; me.yaw = cy = Math.atan2(ZT.wx(1330) - me.x, ZT.wz(966) - me.z); E && E.camReset();
      if (P().sub === 'hunt') return;   // 다시 들어옴
      me.cd = 0; setTimeout(() => { if (me.st === 'h') PK.fx(hidden ? '쉿! 숨은 좀비' : '너는 사람!', 'gold', hidden ? '아무도 몰라요. 사람 옆에 붙어 있어요' : '누가 좀비인지 몰라요. 조심!'); }, 900);
      PK.buzz([60, 60, 60]);   // 옆 사람이 진동으로 알아채지 못하게 모두 똑같이
      render();
    },
    d: ([id, z]) => { const w = E && E.who.get(id); if (w && id !== my()) w.fx = { k: z ? 'lunge' : 'roll', t: now(), ms: V.dashMs + 120 }; },
    e: (d) => {
      const I = my(), t = now(), human = me.st === 'h';
      if (d.k === 'reveal') { hidden = false; d.ids.forEach(i => change(i, t));
        if (d.ids.includes(I)) { me.stun = t + 1500; me.cd = 0; PK.fx('정체 공개!', 'green', '이제 사람을 잡아요'); PK.buzz([200, 60, 200]); } else { PK.fx('좀비다!', 'red', d.ids.map(NM).join(', ')); PK.buzz([60, 40, 200]); me.cd = 0; }
        PK.tone(520, .5, 'sawtooth', .08, 0, 130); PK.tone(90, .7, 'square', .07, .05, 50); }
      if (d.k === 'bite') { change(d.id, t); X && X.puff(d.x, .7, d.y, '#9dff5a', 16, 2, 800, .8);
        if (d.id === I) { PK.fx('잡혔다!', 'green', `${NM(d.by)} 좀비에게… 나도 좀비가 돼요`); PK.buzz([120, 50, 260]); PK.sfx('out'); PK.flash('rgba(120,230,50,.75)'); me.cd = t + 2300; }
        else if (d.by === I) { PK.fx('잡았다!', 'gold', '+25점'); PK.buzz([40, 30, 90]); PK.sfx('great'); }
        else if ((d.help || []).includes(I)) { PK.fx('도움!', 'blue', '+10점'); PK.sfx('good'); } else PK.tone(300, .18, 'sawtooth', .04, 0, 120); }
      if (d.k === 'sw') { const q = (P().pos || [])[d.i]; if (q && X) X.puff(q[0], 1.3, q[1], '#ffe27a', 26, 2.6, 1100, .9); if ((d.by || []).includes(I) && human) { PK.fx('불 켜졌다!', 'gold', '+15점'); PK.sfx('great'); PK.buzz(60); } else { PK.sfx('good'); if (d.next < 0) toast(`💡 <b>${spot(d.i)}</b> 불이 켜졌어요`, 1800); } if (d.next >= 0) setTimeout(() => toast(`다음 스위치가 열렸어요: <b>${ZT.SPOTS[d.next].n}</b>`, 2200), (d.by || []).includes(I) ? 900 : 0); }
      if (d.k === 'bus') { PK.fx('막차가 온다!', human ? 'gold' : 'red', human ? `${ZT.STOPS[d.d].n} 정류장으로 뛰어요!` : `${ZT.STOPS[d.d].n} 정류장을 막아요!`); PK.buzz([80, 40, 80]); PK.tone(330, .28, 'square', .06); PK.tone(330, .5, 'square', .06, .36); }
      if (d.k === 'esc') { if (d.id === I) { PK.fx('탈출 성공!', 'gold', '+60점'); PK.sfx('win'); PK.buzz([60, 40, 60, 40, 200]); } else PK.sfx('good'); }
    },
  },
  endBig: (e) => `${e.score}점`, endLine: (e) => [e.escs && `탈출 ${e.escs}번`, e.bites && `잡기 ${e.bites}명`, e.lamps && `스위치 ${e.lamps}개`], endFirst: '동네의 주인공!',
});
const spot = (i) => (ZT.SPOTS[(P().sw || [])[i]] || {}).n || '스위치', change = (id, t) => { turnT.set(id, t); const w = E && E.who.get(id); if (w) w.fx = { k: 'turn', t, ms: 1500 }; };

$('#stage').insertAdjacentHTML('afterbegin', `<div id="zt"><canvas id="gl"></canvas><canvas id="fl" class="hidden"></canvas><div id="edge"></div>
  <div id="hudL"><div class="rw"><div id="role"></div><div id="sws"></div></div><div id="say"><span></span></div></div><div id="hudR"><canvas id="mm"></canvas><div id="tm"></div></div>
  <div id="jh"><span><b>왼쪽</b>을 누르고 끌면 걸어요</span><span><b>오른쪽</b>을 끌면 둘러봐요</span></div><div id="joy" class="hidden"><div id="knob"></div></div><button id="act" type="button"><i></i><span>구르기</span></button><div id="toast" class="hidden" role="status"></div><div id="msg"></div></div>`);
let toT = 0; function toast(h, ms) { const e = $('#toast'); e.innerHTML = h; e.classList.remove('hidden'); clearTimeout(toT); toT = setTimeout(() => e.classList.add('hidden'), ms); }

/* ── 조작: 왼쪽 끌기 = 걷기, 오른쪽 끌기 = 둘러보기, 버튼 = 구르기·덮치기 ── */
const box = $('#zt'), joy = $('#joy'), knob = $('#knob'), actB = $('#act'), JR = 56; let tid = null, ox = 0, oy = 0, ix = 0, iy = 0, lid = null, lx = 0, moved = false;
box.addEventListener('pointerdown', (e) => { if (e.target.closest('#act')) return; const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (P().phase !== 'play') return; try { box.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault();
  if (me.st === 'e') { watch = null; watchAt = now() - 6000; lid = e.pointerId; lx = e.clientX; return; }
  if (tid === null && x < r.width * .55) { tid = e.pointerId; ox = x; oy = y; joy.style.left = x + 'px'; joy.style.top = y + 'px'; knob.style.transform = ''; joy.classList.remove('hidden'); } else if (lid === null) { lid = e.pointerId; lx = e.clientX; } });
box.addEventListener('pointermove', (e) => { if (e.pointerId === lid) { cy -= (e.clientX - lx) * .0085; lx = e.clientX; orbit = 1.6; return; } if (e.pointerId !== tid) return; const r = box.getBoundingClientRect(); let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy; const d = Math.hypot(dx, dy);
  if (d > JR) { const k = JR / d; if (d > JR * 1.5) { ox += dx * (1 - JR * 1.5 / d); oy += dy * (1 - JR * 1.5 / d); joy.style.left = ox + 'px'; joy.style.top = oy + 'px'; } dx *= k; dy *= k; }   // 손가락이 멀리 가면 동그라미가 따라옴
  knob.style.transform = `translate(${dx}px,${dy}px)`; if (d / JR < .14) ix = iy = 0; else { ix = dx / JR; iy = dy / JR; if (!moved) { moved = true; $('#jh').classList.add('hidden'); } } e.preventDefault(); });
const up = (e) => { if (e.pointerId === lid) lid = null; if (e.pointerId !== tid) return; tid = null; ix = iy = 0; joy.classList.add('hidden'); }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
document.addEventListener('touchmove', (e) => { if (!$('#game').classList.contains('hidden')) e.preventDefault(); }, { passive: false }); addEventListener('contextmenu', (e) => e.preventDefault());
/** 지금 끄는 쪽(세계 방향, 세기 0~1) */
const want = () => { const l = Math.min(1, Math.hypot(ix, iy)); if (l < .1) return null; const a = (flat ? Math.PI : cy) + Math.atan2(-ix, -iy); return { x: Math.sin(a), z: Math.cos(a), l: Math.max(.45, l), a }; };
function dash() { const t = now(); if (P().phase !== 'play' || !me.ready || !(me.st === 'h' || me.st === 'z') || t < me.cd || t < me.stun) return; const q = want(), z = me.st === 'z'; me.dx = q ? q.x : Math.sin(me.yaw); me.dz = q ? q.z : Math.cos(me.yaw); me.dashEnd = t + V.dashMs; me.cdAll = z ? V.lungeCd : V.rollCd; me.cd = t + me.cdAll; const w = E && E.who.get(my()); if (w) w.fx = { k: z ? 'lunge' : 'roll', t, ms: V.dashMs + 120 }; PK.act('d', { x: +me.dx.toFixed(3), y: +me.dz.toFixed(3) }); PK.buzz(25); PK.tone(z ? 160 : 420, .22, z ? 'sawtooth' : 'sine', .09, 0, z ? 420 : 900); }
actB.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); actB.classList.add('dn'); dash(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) actB.addEventListener(n, () => actB.classList.remove('dn'));
const keys = new Set(); addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (e.code === 'Space') { if (!e.repeat) dash(); e.preventDefault(); return; } keys.add(e.key.toLowerCase()); kb(); }); addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); kb(); });
function kb() { if (tid !== null) return; const h = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), x = h('arrowright', 'd') - h('arrowleft', 'a'), y = h('arrowdown', 's') - h('arrowup', 'w'), m = Math.hypot(x, y) || 1; ix = x / m; iy = y / m; }

/* ── 내 움직임 ── */
function step(dt, t) {
  const sv = S.map.get(my()), f = sv ? sv.f : 1; me.st = f & 64 ? 'e' : f & 16 ? 't' : f & 8 ? 'z' : 'h';
  if (P().phase !== 'play' || !me.ready || !W || me.st === 'e' || me.st === 't' || t < me.stun) { me.vx = me.vz = me.v = 0; if (P().phase === 'play' && me.ready) spin(dt, null); return; }
  const da = t < me.dashEnd, z = me.st === 'z', p = P(), rush = p.sub === 'hunt' && endAt - t < (p.rush || 0), q = want(), sp = ZT.speed(z, rush, z && ZT.bright(p.pos || [], p.lit || [], me.x, me.z)) * (da ? V.dash : q ? q.l : 0), k = 1 - Math.exp(-dt * (da ? 30 : 14)), jx = da ? me.dx : q ? q.x : 0, jz = da ? me.dz : q ? q.z : 0, x0 = me.x, z0 = me.z;
  me.vx += (jx * sp - me.vx) * k; me.vz += (jz * sp - me.vz) * k; W.slide(me, me.vx * dt, me.vz * dt); me.v = Math.hypot(me.x - x0, me.z - z0) / Math.max(dt, .001); const mv = me.v > .3; if (q || da) me.yaw = turn(me.yaw, Math.atan2(jx, jz), Math.min(1, dt * (da ? 20 : 11))); spin(dt, q);
  if (!mv && !q && sv && t - me.sent > 900 && Math.hypot(sv.tx - me.x, sv.tz - me.z) > .3) { me.x += (sv.tx - me.x) * Math.min(1, dt * 4); me.z += (sv.tz - me.z) * Math.min(1, dt * 4); }
  if ((mv && t - me.sent > 48) || (!mv && !me.rest)) { PK.socket.volatile.emit('zt:a', { k: 'p', v: [+me.x.toFixed(2), +me.z.toFixed(2), me.ep] }); me.sent = t; me.rest = !mv; } if (mv) me.rest = false;
}
function spin(dt, q) { if (orbit > 0) { if (lid === null) orbit -= dt; return; } if (q) { let d = q.a - cy; d = Math.atan2(Math.sin(d), Math.cos(d)); cy += Math.sin(d) * dt * 1.7; } }   // 걷는 쪽으로 화면이 천천히 따라 돔

/* ── 길 안내: 사람은 가까운 스위치·막차, 좀비는 가까운 사람 ── */
let guide = null, guideAt = 0, F = new Map(), Fk = '', preyAt = 0;
function lead(t) { if (t < guideAt || !W) return; guideAt = t + 220; guide = null; const p = P(); if (p.phase !== 'play' || !me.ready || hidden) return; const lit = p.lit || [], pos = p.pos || [], key = JSON.stringify([p.zone, pos]); if (key !== Fk) { Fk = key; F.clear(); }
  if (me.st === 'h') { let b = null; if (bus) { let f = F.get('b' + bus.d); if (!f) F.set('b' + bus.d, f = W.field([bus])); const d = W.at(f, me.x, me.z); b = { f, d, n: ZT.STOPS[bus.d].n, c: '#4dff9a', near: V.busR }; } else { let mk = false; const mine = [...PK.roster.keys()].indexOf(my()) % (pos.length || 1);   // 숨는 10초에는 사람마다 다른 스위치로 안내해 흩어지게
      pos.forEach((q, i) => { if (lit[i]) return; let f = F.get(i); if (!f) { if (mk) return; mk = true; F.set(i, f = W.field([{ x: q[0], z: q[1] }])); } const d = W.at(f, me.x, me.z), v = p.sub === 'hide' && i === mine ? -1 : d; if (!b || v < b.v) b = { f, d, v, i, n: spot(i), c: '#ffd23f', near: V.swR }; }); }
    if (b && b.d < 1e4) guide = Object.assign(b, b.d > b.near ? { dir: W.down(b.f, me.x, me.z) } : {}); }
  if (me.st === 'z') { let b = null; for (const [id, e] of S.map) if (!(e.f & 88) && id !== my()) { const d = Math.hypot(e.x - me.x, e.z - me.z); if (!b || d < b.d) b = { id, x: e.x, z: e.z, d }; } if (b) { if (t > preyAt) { preyAt = t + 480; F.set('p', W.field([b], 260)); } guide = { d: b.d, n: NM(b.id), c: '#ff5f8c', prey: 1, dir: b.d > 1.6 ? W.down(F.get('p') || W.field([b], 260), me.x, me.z) || { x: (b.x - me.x) / b.d, z: (b.z - me.z) / b.d } : null }; } } }

/* ── 불러오기 ── */
const say3 = () => { const b = $('#ldp i'); if (b) b.style.width = Math.round(loadP * 100) + '%'; };
function place() { if (!M) return; const p = P(); if (p.zone && p.phase !== 'lobby') { const k = JSON.stringify(p.zone); if (k !== place.k) { place.k = k; W.setZone(p.zone); X && X.zone(p.zone); } } else if (place.k) { place.k = ''; W.setZone(null); X && X.zone(null); }
  const s = JSON.stringify(p.phase === 'play' || p.phase === 'break' ? p.pos || [] : []); if (s !== place.s) { place.s = s; X && X.switches(JSON.parse(s)); } if (bus && !bus.at) bus.at = ZT.busAt(M, bus.d); }
function people() { if (!E) return; const ids = new Set(PK.roster.keys()); ids.add(my()); for (const [id, q] of PK.roster) { const w = E.person(id, { name: q.name, spec: id === my() ? PK.av : AV.of(q), me: id === my() }); if (w) w.noTag = false; } if (PK.me && !E.who.has(my())) E.person(my(), { name: PK.me.name, spec: PK.av, me: true }); for (const id of [...E.who.keys()]) if (!ids.has(id)) E.drop(id); }
async function boot() {
  let best = 1; try { best = clamp(+(localStorage.getItem('sumus-3d') ?? 1), 0, 2) | 0; } catch (e) { } lv = Q.has('lv') ? clamp(+Q.get('lv'), 0, 2) | 0 : best;
  try { if (Q.get('flat')) throw new Error('flat'); E = await openTown($('#gl'), { max: 64, step: (p) => { if (loadP < 1) { loadP = Math.min(.97, p); say3(); } } }); M = E.M; X = E.game(); E.level(lv); E.R.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toFlat('폰이 힘들어해서 지도 화면으로 바꿨어요'); }); size(); }
  catch (e) { console.warn('3D', e.message); PK.report && PK.report('3d: ' + e.message); try { M = M || await (await fetch('/img/town/town.json')).json(); } catch (_) { loadP = -1; render(); return; } E = X = null; flat = true; }
  W = ZT.world(M); pic = mapPic(M, PK1); if (flat) toFlat(); loadP = 1; people(); lobbyCam(); place(); render();
}
function toFlat(msg) { flat = true; const jh = $('#jh'); if (jh && jh.children[1]) jh.children[1].remove(); E = X = null; $('#gl').classList.add('hidden'); $('#fl').classList.remove('hidden'); size(); if (msg) toast(msg, 3200); }
let cw = 0, ch = 0; function size() { const r = box.getBoundingClientRect(); if (!r.width) return; cw = r.width; ch = r.height; if (E) E.size(cw, ch); const c = $('#fl'), d = Math.min(2, devicePixelRatio || 1); c.width = cw * d; c.height = ch * d; const m = $('#mm'), mw = (m.clientWidth || 100) * 2; if (m.width !== mw) m.width = m.height = mw; } addEventListener('resize', size);

/* ── 그리기 ── */
const LOB = Math.atan2(ZT.START.x - ZT.wx(1366), ZT.START.z - ZT.wz(1012));
function lobbyCam() { if (!E || me.ready) return; me.x = ZT.START.x; me.z = ZT.START.z; }
const zom = (id, f, t) => { const u = turnT.has(id) ? (t - turnT.get(id)) / 1500 : 9; return f & 8 ? (u > .55 ? 1 : 0) : f & 16 ? (u > .55 ? 1 : 0) : 0; };
let last = now(), fps = [], slow = 0, mmT = 0, near = 99, danger = 0, beat = 0;
function frame(n) {
  requestAnimationFrame(frame); const raw = (n - last) / 1000, dt = Math.min(.05, Math.max(.001, raw)), t = now(), T = t / 1000; last = n; if (!PK.joined || document.hidden) return; if (!cw) { size(); if (!cw) return; }
  const p = P(), play = p.phase === 'play', on = play || p.phase === 'break'; step(dt, t); S.step(dt); lead(t);
  near = 99; for (const [id, e] of S.map) if (id !== my() && e.f & 8) near = Math.min(near, Math.hypot(e.x - me.x, e.z - me.z));
  let eye = me; if (on && me.st === 'e') { if (t - watchAt > 6000 || !watch || !S.map.has(watch) || S.map.get(watch).f & 64) { watchAt = t; const l = [...S.map].filter(([i, e]) => !(e.f & 64) && i !== my()), h = l.filter(([, e]) => !(e.f & 24)), L = h.length ? h : l; watch = L.length ? L[Math.floor(Math.random() * L.length)][0] : null; } if (watch) { eye = S.map.get(watch); if (orbit <= 0) cy = turn(cy, eye.yaw, Math.min(1, dt * 1.6)); else if (lid === null) orbit -= dt; } }
  if (E) scene(p, play, on, eye, dt, t, T); else if (flat && M) flatView(p, on, eye, T); hud(p, play, t, T);
  if (t > mmT && M && play) { mmT = t + 90; mini($('#mm'), eye, 2, (($('#mm').width / 2) / 21), 9, p, T); }
  // 느려지면 스스로 한 단계씩 가볍게, 그래도 느리면 지도 화면
  if (E && play && !Q.has('lv')) { fps.push(raw); if (fps.length >= 60) { const f = fps.length / fps.reduce((a, b) => a + b, 0); fps = []; slow = f < 23 ? slow + 1 : 0; if (slow >= 2 && lv > 0) { E.level(--lv); slow = 0; size(); toast(`느려져서 화면을 ‘${LV[lv].n}’로 바꿨어요`, 2200); } else if (slow >= 4 && f < 13) toFlat('폰이 힘들어해서 지도 화면으로 바꿨어요'); } } else fps = [];
}
function scene(p, play, on, eye, dt, t, T) {
  const left = E.work(play ? 3 : 9); void left; const lit = p.lit || [], n = p.swN ? lit.filter(Boolean).length / p.swN : 0;
  for (const [id, w] of E.who) { const self = id === my(); if (on) { const e = S.map.get(id); if (!e || (e.f & 64) || (self && !me.ready)) { w.on = false; continue; } w.on = true; w.zom = zom(id, e.f, t); if (self) { w.x = me.x; w.z = me.z; w.yaw = me.yaw; E.gait(w, me.v, dt); } else { w.x = e.x; w.z = e.z; w.yaw = e.yaw; E.gait(w, e.v, dt); } } else { w.on = self; w.zom = 0; w.x = me.x; w.z = me.z; w.yaw = LOB + Math.sin(T * .9) * .35; E.gait(w, 0, dt); } }
  // 정전: 판이 시작되면 깜빡이다 꺼지고, 스위치를 켤수록 밝아짐
  const u = darkAt ? (t - darkAt) / 1000 : 0, fl = !darkAt ? 0 : u < 1 ? (Math.sin(u * 40) > .2 - u ? 1 : 0) : 1, dk = on ? fl * (.92 - .42 * n) : 0; if (Math.abs(dk - (scene.dk ?? -1)) > .015) { scene.dk = dk; E.dark(dk); E.lampsUpdate(); } E.lights[0].set(eye.x, eye.z, 8.5, on ? (me.st === 'z' ? .42 : .58) : 0);
  X.power(lit, pw, T, dt, on && (p.sub === 'hunt' || !hidden), V.swR, V.lightR); X.bus(bus, bus ? clamp(1 - (bus.in - t) / 4600, 0, 1) : 0, bus ? clamp((t - bus.out) / 1800, 0, 1) : 0, T, V.busR); X.way(eye, play && me.st !== 'e' && guide && guide.dir, guide ? guide.c : '#fff', T); X.sees(me.st === 'e' ? 60 : 22); X.tick(T, dt);
  if (on && me.v > 2.6 && Math.random() < dt * 9) X.puff(me.x, .08, me.z, me.st === 'z' ? '#6fbf3a' : '#8f84d8', 1, .5, 420, .42);
  if (on) { const w = E.who.get(my()); if (w && t < me.dashEnd && Math.random() < .5) X.puff(me.x, .3, me.z, me.st === 'z' ? '#9dff5a' : '#ffffff', 1, .7, 380, .5); E.follow(eye, cy, dt); } else { const a = LOB + Math.sin(T * .25) * .1, L = cw > ch, s = Math.sin(a), k = Math.cos(a); const c = p.phase !== 'ready', D = L ? 3.6 : c ? 5 : 4; E.cam.position.set(me.x + s * D, 1.1, me.z + k * D); E.cam.lookAt(me.x - s * 2 + (L ? k * 1.5 : 0), L ? 1.1 : c ? -.55 : .75, me.z - k * 2 - (L ? s * 1.5 : 0)); }   // 대기실: 썸어스 학원을 등지고 선 내 캐릭터
  E.people({ near: 22, k: .1, min: .6, max: 1.5, gap: on ? 2.3 : 0 }); E.render();
}
/** 지도에 찍을 것. 사람 폰: 가까운 좀비만(18 안), 좀비 폰: 가까운 사람(26 안) — 멀리까지 다 보이면 재미가 없음 */
function dots(p, eye) { const L = [], z = me.st === 'z', all = me.st === 'e'; for (const [id, e] of S.map) { if (e.f & 64) continue; if (id === my() && me.ready && me.st !== 'e') continue; const zz = e.f & 24, d = Math.hypot(e.x - eye.x, e.z - eye.z); if (!all && d > (zz !== 0 === z ? 40 : z ? 26 : 18)) continue; L.push({ x: e.x, z: e.z, k: zz ? 'z' : 'h' }); } if (me.ready && me.st !== 'e') L.push({ x: me.x, z: me.z, k: 'me', yaw: me.yaw }); return L; }
function mini(c, eye, dpr, s, dot, p, T) { drawMap(c.getContext('2d'), M, pic, PK1, { w: c.width, h: c.height, x: eye.x, z: eye.z, s, zone: p.zone, dot, t: T, bus, sw: (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })), who: dots(p, eye) }); }
function flatView(p, on, eye, T) {   // 3D 가 안 되는 폰: 위에서 본 지도 위에 캐릭터 그림
  const c = $('#fl'), x = c.getContext('2d'), d = c.width / cw, s = Math.min(cw, ch) / 17 * d, e0 = on ? eye : ZT.START, pt = { w: c.width, h: c.height, x: e0.x, z: e0.z, s, zone: on ? p.zone : null, dot: 11 * d, t: T, bus: on ? bus : null, sw: on ? (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })) : [], who: [] }; drawMap(x, M, pic, PK1, pt);
  const L = on ? [...S.map].filter(([, e]) => !(e.f & 64)).map(([id, e]) => ({ id, x: id === my() ? me.x : e.x, z: id === my() ? me.z : e.z, z_: zom(id, e.f, now()) })) : [{ id: my(), x: e0.x, z: e0.z }]; L.sort((a, b) => a.z - b.z); if (guide && guide.dir && on) { const X0 = c.width / 2, Y0 = c.height / 2, a = Math.atan2(guide.dir.z, guide.dir.x); x.save(); x.translate(X0 + Math.cos(a) * 44 * d, Y0 + Math.sin(a) * 44 * d); x.rotate(a); x.fillStyle = guide.c; x.beginPath(); x.moveTo(16 * d, 0); x.lineTo(-8 * d, -11 * d); x.lineTo(-8 * d, 11 * d); x.fill(); x.restore(); }
  for (const q of L) { const r = PK.roster.get(q.id) || PK.me; if (!r) continue; const X1 = c.width / 2 + (q.x - e0.x) * s, Y1 = c.height / 2 + (q.z - e0.z) * s, h = 46 * d; if (X1 < -60 || Y1 < -60 || X1 > c.width + 60 || Y1 > c.height + 90) continue; if (q.z_) { x.fillStyle = 'rgba(120,255,60,.55)'; x.beginPath(); x.ellipse(X1, Y1, h * .55, h * .32, 0, 0, TAU); x.fill(); } const sp = q.id === my() ? PK.av : AV.of(r); AV.draw(x, q.z_ ? Object.assign({}, sp, { color: '#93e04c', eyes: 'dizzy' }) : sp, X1, Y1, h, { pose: q.z_ ? 'wow' : 'idle' }); x.font = `800 ${12 * d}px sans-serif`; x.textAlign = 'center'; x.fillStyle = q.z_ ? '#c8ff8a' : '#fff'; x.strokeStyle = '#221856'; x.lineWidth = 4 * d; x.strokeText(r.name, X1, Y1 + 15 * d); x.fillText(r.name, X1, Y1 + 15 * d); }
}

/* ── 글자·버튼·긴장감 ── */
let sayT = null; const m = (d) => `${Math.max(5, Math.round(d * 4.5 / 5) * 5)}m`;
function hud(p, play, t, T) {
  for (const id of ['#hudL', '#hudR', '#act']) $(id).classList.toggle('hidden', !play); $('#jh').classList.toggle('hidden', !play || moved || me.st === 'e'); if (!play) { $('#edge').style.opacity = 0; if (tid !== null) { tid = null; ix = iy = 0; joy.classList.add('hidden'); } return; }
  const z = me.st === 'z' || me.st === 't', hide = p.sub === 'hide', open = !hide, role = me.st === 'e' ? '🚌 탈출!' : me.st === 't' ? '변하는 중' : z ? '🧟 좀비' : hidden ? '🤫 숨은 좀비' : '🏃 사람', rl = $('#role'); if (rl.textContent !== role) { rl.textContent = role; rl.classList.toggle('z', z); }
  const left = Math.max(0, Math.ceil(((hide ? revealAt : endAt) - t) / 1000)), tm = $('#tm'), ts = hide ? `${left}` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (tm.textContent !== ts) { tm.textContent = ts; tm.classList.toggle('warn', hide || left <= 15); }
  const sws = $('#sws'), lit = p.lit || []; if (sws.children.length !== (p.swN || 0)) sws.innerHTML = '<i></i>'.repeat(p.swN || 0); [...sws.children].forEach((e, i) => e.classList.toggle('on', i < lit.filter(Boolean).length));
  const on = open && !bus && me.st === 'h' ? (p.pos || []).findIndex((q, i) => !lit[i] && Math.hypot(q[0] - me.x, q[1] - me.z) < V.swR) : -1, slowed = me.st === 'z' && ZT.bright(p.pos || [], lit, me.x, me.z); let s = '';
  if (loadP < 0) s = '동네를 못 불러왔어요. 새로고침해 주세요'; else if (!M) s = `동네를 불러오는 중 <b>${Math.round(loadP * 100)}%</b>`;
  else if (hide) s = hidden ? '너는 <b>숨은 좀비</b>! 사람 옆에 붙어요' : '이 중에 <b>숨은 좀비</b>가 있어요. 흩어져요!';
  else if (me.st === 'e') s = `막차를 탔어요! ${watch ? `<b>${PK.esc(NM(watch))}</b> 응원 중` : ''}`; else if (me.st === 't') s = '몸이 이상해요…';
  else if (bus) s = z ? `<b>${ZT.STOPS[bus.d].n}</b> 정류장을 막아요!` : t < bus.in ? `막차가 와요! <b>${ZT.STOPS[bus.d].n}</b>${guide ? ' ' + m(guide.d) : ''}` : `어서 타요! <b>${Math.max(0, Math.ceil((bus.out - t) / 1000))}초</b> 뒤 떠나요`;
  else if (slowed) s = '<b>환한 곳</b>에서는 느려져요. 어두운 길로!'; else if (z) s = guide ? `가까운 사람 <b>${PK.esc(guide.n)}</b> ${m(guide.d)}` : '사람을 찾아요';
  else if (on >= 0) s = me.v > .3 ? '<b>가만히 서면</b> 스위치가 켜져요' : `스위치 켜는 중 <b>${pw[on] || 0}%</b>`; else s = guide ? `스위치 찾기: <b>${guide.n}</b> ${m(guide.d)}` : '<b>스위치</b>를 모두 켜면 막차가 와요';
  if (s !== sayT) { sayT = s; $('#say span').innerHTML = s; }
  const nm = z ? '덮치기' : '구르기', cd = Math.max(0, me.cd - t), sp = actB.querySelector('span'); actB.classList.toggle('z', z); actB.classList.toggle('hidden', me.st === 'e'); const lab = cd > 0 ? String(Math.ceil(cd / 1000)) : nm; if (sp.textContent !== lab) sp.textContent = lab; actB.querySelector('i').style.height = (cd > 0 ? cd / me.cdAll * 100 : 0) + '%';
  danger = open && me.st === 'h' ? clamp((9.5 - near) / 7.5, 0, 1) : 0; const e = $('#edge'); e.classList.toggle('z', z); e.style.opacity = z ? .3 : danger * (.62 + .38 * Math.sin(T * (6 + danger * 9)));   // 좀비가 가까우면 가장자리가 붉어지고 두근두근
  if (danger > .05 && t > beat) { beat = t + 900 - danger * 560; PK.tone(62, .13, 'sine', .3); PK.tone(52, .15, 'sine', .26, .15); if (danger > .6) PK.buzz(18); }
}
function render() {
  const p = P(), ph = p.phase, el = $('#msg'); if (!PK.me) return; PK.chip(ph === 'play' || ph === 'break' ? `${p.round} / ${p.rounds}판` : '맛보기'); el.classList.toggle('hidden', ph === 'play' || ph === 'end' || ph === 'ready');
  if (ph === 'lobby' || ph === 'none') { el.innerHTML = `<div class="card"><h3>🚌 막차를 타라!</h3><ol><li>처음 10초는 <b class="hy">누가 좀비인지</b> 그 사람 폰에만 보여요</li><li>사람: <b class="hy">스위치 앞에 가만히</b> 서서 불을 모두 켜면 막차가 와요</li><li>좀비에게 닿으면 <b class="hr">나도 좀비</b>! 환한 곳에서는 좀비가 느려요</li></ol>${loadP < 0 ? '<p>동네를 못 불러왔어요. 새로고침해 주세요</p>' : loadP < 1 ? '<div id="ldp"><i></i></div><p>동네를 불러오고 있어요</p>' : '<p>선생님이 시작하면 출발해요 · 지도 자료 © OpenStreetMap 기여자</p>'}</div>`; say3(); }
  if (ph === 'break') { const s = p.sum || {}, q = PK.roster.get(my()) || PK.me; el.innerHTML = `<div class="card"><h3>${p.round}판 끝!</h3><div class="big">+${myPt}점</div><p>${(s.esc || []).length ? `막차를 탄 사람 ${s.esc.length}명` : (s.stay || []).length ? `끝까지 버틴 사람 ${s.stay.length}명` : '모두 좀비가 됐어요'} · 지금까지 ${q.score || 0}점</p><p>${p.round < p.rounds ? '좀비를 새로 뽑아요. 곧 다음 판!' : '이제 결과를 볼게요!'}</p></div>`; }
}
window.ZTP = { me, S, get E() { return E; }, get X() { return X; }, get W() { return W; }, get guide() { return guide; }, get flat() { return flat; }, get lv() { return lv; }, get loaded() { return loadP; }, get near() { return near; }, get hidden() { return hidden; }, look(a) { cy = a; orbit = 9; }, toFlat, stick(x, y) { ix = x; iy = y; }, dash };
const old = $('#old'); if (old) old.remove(); requestAnimationFrame(frame); boot();
