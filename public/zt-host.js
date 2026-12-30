// zt-host.js — 좀비 동네 선생님 화면: 3D 선부동 중계. 가장 아슬아슬한 추격을 스스로 골라 비추고, 오른쪽 아래에 전체 지도를 늘 보여 줌
// 중계 카메라는 서버가 모두에게 보내는 것만 보고 고름 → 숨은 좀비가 화면으로 새지 않음 (서버가 공개 전에는 표시를 안 보냄)
import { openTown, snaps, mapPic, drawMap, LV, TAU, turn } from '/zt-3d.js';
const $ = (s) => document.querySelector(s), esc = HK.esc, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = ZT.V, now = () => performance.now(), Q = new URLSearchParams(location.search);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`, nm = (id) => (HK.roster.get(id) || {}).name || '친구';
const S = snaps(), turnT = new Map(); let pw = [], endAt = 0, revealAt = 0, bus = null, tipT = 0, tick10 = 0, E = null, X = null, M = null, W = null, pic = null, lv = 2, darkAt = 0, ended = 0, shake = 0, round = -1;

HK.init({
  kind: 'zt', no: 12, title: '좀비 동네 (맛보기)', emoji: '🚌', cfgKey: 'sumus-zt:cfg', defaults: { time: 120, rounds: 2 },
  settings: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[90, '1분 30초'], [120, '2분'], [150, '2분 30초']] }],
  summary: (c) => `${c.rounds}판 · ${mmss(c.time)}`,
  how: '① 처음 10초는 <b>누가 좀비인지</b> 그 사람 폰에만 보여요<br>② 사람은 정전된 동네의 <b>스위치를 모두</b> 켜면 막차가 와요. 타면 탈출!<br>③ 좀비에게 닿으면 <b>나도 좀비</b>. 환한 곳에서는 좀비가 느려요',
  startLabel: '좀비 동네 시작!', goText: '흩어져라!', onPhase, onRoster: people,
  on: {
    s: (a, t, w) => { S.apply(a, t); if (w) pw = w; },
    d: ([id, z]) => { const w = E && E.who.get(id); if (w) w.fx = { k: z ? 'lunge' : 'roll', t: now(), ms: V.dashMs + 120 }; HK.noise(.16, 'bandpass', 900, 2200, .05); },
    e: (d) => {
      const t = now();
      if (d.k === 'reveal') { d.ids.forEach(i => change(i, t)); shake = t; cut({ k: 'look', id: d.ids[0], ms: 2600 }); HK.banner(`<small>좀비는 바로</small>${d.ids.map(i => esc(nm(i))).join(', ')}!`, { cls: 'mid', ms: 2300, color: '#c8ff8a' }); HK.tone(520, .6, 'sawtooth', .14, 0, 110); HK.tone(82, .9, 'square', .12, .05, 44); HK.noise(.7, 'lowpass', 1600, 200, .2); }
      if (d.k === 'bite') { change(d.id, t); X && X.puff(d.x, .7, d.y, '#9dff5a', 20, 2.4, 900, 1); feed(`🧟 <b>${esc(nm(d.by))}</b> → ${esc(nm(d.id))}`); HK.tone(300, .22, 'sawtooth', .1, 0, 90); HK.noise(.18, 'lowpass', 1400, 300, .16); if (cam.id === d.id || cam.by === d.by || !near(cam, 3)) cut({ k: 'look', id: d.id, ms: 1900 });
        if (d.left === 1) { const l = [...S.map].find(([i, e]) => i !== d.id && !(e.f & 88)); HK.banner(`<small>마지막 한 명</small>${l ? esc(nm(l[0])) : ''}`, { cls: 'mid', ms: 1800 }); HK.sfx('drum'); } }
      if (d.k === 'sw') { const q = (HK.phase.pos || [])[d.i]; if (q) { X && X.puff(q[0], 1.4, q[1], '#ffe27a', 34, 3, 1200, 1.1); if (!near(cam, 2.6)) cut({ k: 'spot', x: q[0], z: q[1], ms: 2600 }); } feed(`💡 ${d.n}번째 불 · ${d.by.slice(0, 2).map(i => esc(nm(i))).join(', ')}${d.by.length > 2 ? ` 외 ${d.by.length - 2}명` : ''}`); HK.sfx('ding'); if (d.next >= 0) tip(`다음 스위치: <b>${ZT.SPOTS[d.next].n}</b>`, 4200); }
      if (d.k === 'bus') { HK.banner(`<small>불이 모두 켜졌어요!</small>🚌 막차가 와요`, { cls: 'mid', ms: 2400, color: '#ffe15a' }); HK.tone(330, .3, 'square', .1); HK.tone(330, .6, 'square', .1, .38); tip(`🚌 <b>${ZT.STOPS[d.d].n}</b> 정류장으로! 좀비는 막아요`, 0); }
      if (d.k === 'esc') { feed(`🚌 <u>${esc(nm(d.id))}</u> 탈출!`); HK.sfx('level'); }
    },
  },
});
const change = (id, t) => { turnT.set(id, t); const w = E && E.who.get(id); if (w) w.fx = { k: 'turn', t, ms: 1500 }; };
function feed(h) { const el = document.createElement('div'); el.innerHTML = h; const f = $('#feed'); f.prepend(el); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => el.remove(), 5200); }
function tip(h, ms) { clearTimeout(tipT); $('#tip').innerHTML = h; $('#tip').classList.toggle('hidden', !h); if (ms) tipT = setTimeout(() => $('#tip').classList.add('hidden'), ms); }

function onPhase(p, prev) {
  const ph = p.phase, t = now(); endAt = t + (p.left || 0); revealAt = t + (p.revealIn || 0); if (p.pw) pw = p.pw; bus = p.bus ? { d: p.bus.d, x: p.bus.x, z: p.bus.z, in: t + p.bus.in, out: t + p.bus.out, at: M ? ZT.busAt(M, p.bus.d) : null } : null;
  $('#top').classList.toggle('hidden', ph !== 'play'); $('#map').classList.toggle('hidden', ph !== 'play' && ph !== 'break'); $('#osm').classList.toggle('hidden', ph === 'end'); $('#rdV').textContent = `${p.round || 1} / ${p.rounds || 2}판`; ended = ph === 'end' ? ended || t : 0;
  if (ph !== 'play') { $('#feed').innerHTML = ''; tip(''); $('#cap').classList.add('hidden'); }
  if (ph === 'lobby' || ph === 'ready') { S.clear(); turnT.clear(); round = -1; darkAt = 0; }
  if (ph === 'play' && p.round !== round) { round = p.round; darkAt = prev === 'none' ? 1 : t; turnT.clear(); cam.k = ''; cam.till = 0; if (p.sub === 'hide') { tip('정전이에요! 이 중에 <b>숨은 좀비</b>가 있어요. 10초 뒤에 드러나요', 0); HK.tone(110, .7, 'sawtooth', .13, .2, 36); setTimeout(() => HK.banner(`<small>${p.round}판</small>좀비는 누구?`, { cls: 'mid', ms: 1700 }), 700); } }
  if (ph === 'play' && p.sub === 'hunt' && !bus && !(p.lit || []).some(Boolean)) tip('사람은 <b>스위치 앞에 가만히</b> 서서 불을 켜요. 좀비는 닿으면 잡아요!', 9000);
  const s = ph === 'break' ? p.sum : null; $('#sum').classList.toggle('hidden', !s); place();
  if (s) { HK.hideBanner(); HK.sfx('whistleEnd'); const names = (a) => a.slice(0, 6).map(i => esc(nm(i))).join(', ') + (a.length > 6 ? ` 외 ${a.length - 6}명` : '');
    $('#sum').innerHTML = `<h2>${s.esc.length ? `🚌 ${s.esc.length}명 막차 탈출!` : s.stay.length ? `🏃 ${s.stay.length}명이 버텼어요!` : '🧟 모두 좀비가 됐어요!'}</h2><p>${s.esc.length ? names(s.esc) : s.stay.length ? names(s.stay) : `첫 좀비 ${names(s.first)}`}</p><div class="t">${s.top.map((x, i) => `<div>${esc(nm(x.id))}<small>${i ? '' : '이번 판 최고 '}+${x.pt}점</small></div>`).join('')}</div>`; }
  if (ph === 'end' && prev !== 'end') { const r = p.result || {}, rk = r.ranking || []; HK.ceremony({ badge: '맛보기 · 좀비 동네', title: rk[0] ? `🧟 ${rk[0].name} 우승!` : '좀비 동네 끝!', ask: '🧟 좀비 동네의 주인공은', subtitle: `${r.rounds}판 점수를 더한 순서`, ranking: rk.map(x => ({ id: x.id, name: x.name, color: x.color, av: x.av, main: `${x.score}점`, stats: [`탈출 ${x.escs}번`, `잡기 ${x.bites}명`, `스위치 ${x.lamps}개`] })) }, prev !== 'none'); }
}
function people() { if (!E) return; for (const [id, q] of HK.roster) E.person(id, { name: q.name, spec: AV.of(q) }); for (const id of [...E.who.keys()]) if (!HK.roster.has(id)) E.drop(id); }
function place() { if (!M) return; const p = HK.phase, on = p.phase === 'play' || p.phase === 'break', k = on && p.zone ? JSON.stringify(p.zone) : '', s = JSON.stringify(on ? p.pos || [] : []); if (k !== place.k) { place.k = k; X.zone(on ? p.zone : null); } if (s !== place.s) { place.s = s; X.switches(JSON.parse(s)); } if (bus && !bus.at) bus.at = ZT.busAt(M, bus.d); }

/* ── 불러오기 ── */
(async () => { try { E = await openTown($('#gl'), { all: true, tag: 2, max: 64, holes: true }); } catch (e) { console.warn(e); $('#ld').innerHTML = '이 PC 에서는 3D 화면이 안 열려요.<br>크롬을 새로 고치거나 다른 PC 로 열어 주세요.'; return; }
  M = E.M; X = E.game(); W = ZT.world(M); pic = mapPic(M, 2); E.farK = 1.75; E.dprMax = 1.5; E.fov = () => 40; X.sees(90); if (Q.has('lv')) lv = clamp(+Q.get('lv'), 0, 2) | 0; E.level(lv); size(); hills(); people(); place(); $('#ld').remove(); window.ZTH.ready = true; })();
$('#gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
function size() { if (E) E.size(innerWidth, innerHeight); const c = $('#map'), w = Math.round((Math.min(innerWidth * .24, innerHeight * .4)) * Math.min(2, devicePixelRatio || 1)); c.width = c.height = w; view.off = null; } addEventListener('resize', size);

/* ── 카메라: 건물에 안 가리는 쪽을 골라 비스듬히 내려다봄 ── */
let HH = null; const G = () => M.grid;   // 칸마다 건물 높이
function hills() { const g = G(); HH = new Float32Array(g.w * g.h); M.map.b.forEach((poly, bi) => { const P = poly.map(q => [E.wx(q[0]), E.wz(q[1])]), xs = P.map(q => q[0]), zs = P.map(q => q[1]), h = (M.map.h || [])[bi] || 6; for (let j = Math.max(0, Math.floor((Math.min(...zs) - g.z) / g.s)); j < Math.min(g.h, (Math.max(...zs) - g.z) / g.s + 1); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - g.x) / g.s)); i < Math.min(g.w, (Math.max(...xs) - g.x) / g.s + 1); i++) { const x = g.x + (i + .5) * g.s, z = g.z + (j + .5) * g.s; let c = 0; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) c ^= 1; if (c) HH[j * g.w + i] = Math.max(HH[j * g.w + i], h); } }); }
const high = (x, z) => { const g = G(), i = Math.floor((x - g.x) / g.s), j = Math.floor((z - g.z) / g.s); return i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : HH[j * g.w + i]; };
/** (x, z) 를 볼 때 건물에 가리는 정도 0~1: 가운데와 양옆 세 줄로 봄. 카메라 바로 앞 건물은 화면을 크게 가리므로 더 셈 */
function hid(x, z, a, el, D) { const s = Math.sin(a), k = Math.cos(a), cx = s * Math.cos(el) * D, cz = k * Math.cos(el) * D, cy = Math.sin(el) * D; let c = 0; for (const o of [0, -1, 1]) for (let i = 1; i <= 12; i++) { const u = i / 12, w = o * (1.7 + u * .5), h = high(x + cx * u + k * w, z + cz * u - s * w); if (h > .5 + cy * u + .2) c += (o ? .55 : 1) * (i > 9 ? 2.2 : 1); } return c / 12; }
let hole = [];   // 지금 꼭 보여야 하는 자리(한둘) → 가린 건물을 둥글게 뚫음
const cam = { k: '', till: 0, id: null, by: null, x: 38, z: 6, want: 2, el: .62, chk: 0, bad: 0 }, view = { x: 0, z: 0, D: 14, el: .7, a: 2, off: null };
/** 화면이 지금 보는 사람이 dist 안에서 쫓기고 있는지 */
function near(c, dist) { const e = c.k === 'chase' && S.map.get(c.id), z = e && S.map.get(c.by); return !!z && Math.hypot(e.x - z.x, e.z - z.z) < dist; }
function cut(o) { const t = now(); Object.assign(cam, { id: null, by: null }, o, { till: t + (o.ms || 4000), chk: 0, cutAt: t }); }
/** 가장 안 가리는 방향과 높이(내려다보는 각). was 에서 덜 도는 쪽, 덜 높은 쪽을 좋아함 */
function aim(pts, el, D, was, keep) { let b = null; for (const e of [el, el + .22, el + .46]) for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; let v = 0; for (const [x, z] of pts) v += hid(x, z, a, e, D); v = v / pts.length * 5 + Math.abs(Math.atan2(Math.sin(a - was), Math.cos(a - was))) * keep + (e - el) * 1.1; if (!b || v < b.v) b = { a, e, v }; } return b; }
/** 카메라를 새 각도로. 많이 돌아야 하면 TV 처럼 바로 바꿈 */
function swing(pts, el, D, keep, hard) { const b = aim(pts, el, D, cam.want, keep), d = Math.abs(Math.atan2(Math.sin(b.a - view.a), Math.cos(b.a - view.a))); cam.want = b.a; cam.el = b.e; if (hard || d > 1.1) { view.a = b.a; view.el = b.e; } }
function direct(p, t) { // 무엇을 비출지 고름
  const hs = [], zs = []; for (const [id, e] of S.map) { if (e.f & 64) continue; (e.f & 24 ? zs : hs).push({ id, x: e.x, z: e.z, yaw: e.yaw, f: e.f }); }
  let pts, D = 11, el = .68;
  if (p.sub === 'hide') { // 숨는 10초: 학원 앞에서 흩어지는 모습 → 사람이 가장 많이 모인 무리 둘 (자리만 보고 고름)
    const step = darkAt === 1 || t - darkAt > 6800 ? 2 : t - darkAt > 3600 ? 1 : 0; if (cam.k !== 'hide' + step) { const old = { x: cam.x, z: cam.z }; let b = null; if (step) for (const q of hs) { const v = hs.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 5).length - (Math.hypot(q.x - old.x, q.z - old.z) < 9 ? 3 : 0); if (!b || v > b.v) b = { v, id: q.id }; } cut({ k: 'hide' + step, id: b && b.id, x: ZT.START.x, z: ZT.START.z, ms: 99999 }); }
    const q = cam.id && S.map.get(cam.id); if (q) { cam.x = q.x; cam.z = q.z; } else if (!step && hs.length) { const n = hs.length, k = Math.min(1, (t - darkAt) / 1500); cam.x += (hs.reduce((s, o) => s + o.x, 0) / n - cam.x) * .06 * k; cam.z += (hs.reduce((s, o) => s + o.z, 0) / n - cam.z) * .06 * k; } D = step ? 12 : 12 + (t - darkAt) / 700; el = .6; pts = [[cam.x, cam.z]]; keepClear(pts, el, D, t, cam.x, cam.z); return { x: cam.x, z: cam.z, D, el: cam.el, cap: '' }; }
  if (cam.k.startsWith('hide')) cam.till = 0;
  const busy = bus && bus.at && t > bus.in - 3800;
  if (t > cam.till || (cam.k === 'chase' && !hs.some(q => q.id === cam.id))) { // 새 장면: 막차가 오면 정류장, 아니면 가장 가까이 쫓기는 사람
    let b = null; for (const h of hs) for (const z of zs) { const d = Math.hypot(h.x - z.x, h.z - z.z) * (h.id === cam.last ? 1.5 : 1); if (!b || d < b.d) b = { d, h, z }; }
    const lit = p.lit || [], pos = p.pos || [], act = hs.filter(h => h.f & 128)[0];
    if (busy && !(b && b.d < 2.2)) cut({ k: 'bus', x: bus.x, z: bus.z, ms: 5200 }); else if (b && b.d < 9) { cut({ k: 'chase', id: b.h.id, by: b.z.id, ms: 4600 }); cam.last = b.h.id; } else if (act) cut({ k: 'work', id: act.id, ms: 3600 }); else if (hs.length) { const h = hs[Math.floor(Math.random() * hs.length)]; cut({ k: 'chase', id: h.id, by: b ? b.z.id : null, ms: 4200 }); } else { const i = pos.findIndex((q, k) => !lit[k]); cut({ k: 'spot', x: i < 0 ? 38 : pos[i][0], z: i < 0 ? 6 : pos[i][1], ms: 3000 }); }
  } else if (cam.k === 'chase') { // 쫓는 좀비가 바뀌면 따라 바꿈
    const h = S.map.get(cam.id); let b = null; for (const z of zs) { const d = Math.hypot(h.x - z.x, h.z - z.z) * (z.id === cam.by ? .7 : 1); if (!b || d < b.d) b = { d, id: z.id }; } if (b) cam.by = b.id; if (b && b.d < 3 && cam.till - t < 1200) cam.till = t + 1200; }
  let cap = '', e = cam.id && S.map.get(cam.id), x = cam.x, z = cam.z;
  if (cam.k === 'spot') { D = 13; el = .62; pts = [[x, z]]; }
  if (cam.k === 'bus') { D = 15; el = .66; pts = [[x, z]]; cap = `🚌 <b>${ZT.STOPS[bus ? bus.d : 0].n}</b> 정류장`; }
  if ((cam.k === 'chase' || cam.k === 'look' || cam.k === 'work') && e) { x = e.x; z = e.z; D = cam.k === 'look' ? 7.6 : 9.5; el = cam.k === 'look' ? .5 : .62; const q = cam.k === 'chase' && cam.by && S.map.get(cam.by); pts = [[x, z]]; if (q) { const d = Math.hypot(q.x - x, q.z - z); if (d < 9) { x = x * .6 + q.x * .4; z = z * .6 + q.z * .4; D = 9 + Math.min(5, d * .7); pts.push([q.x, q.z]); cap = `<u>${esc(nm(cam.by))}</u> → <b>${esc(nm(cam.id))}</b>`; } else cap = `<b>${esc(nm(cam.id))}</b>`; } if (cam.k === 'work') cap = `💡 <b>${esc(nm(cam.id))}</b> 스위치 켜는 중`; if (cam.k === 'look') cap = `<u>${esc(nm(cam.id))}</u>`; }
  if (!pts) { x = view.x; z = view.z; pts = [[x, z]]; }
  keepClear(pts, el, D, t, x, z); return { x, z, D, el: cam.el, cap };
}
/** 장면이 바뀐 순간에는 바로 새 자리로, 그 뒤로는 0.15초마다 가리는지 보고 가리면 비켜섬 */
function keepClear(pts, el, D, t, x, z) { hole = pts; if (!cam.chk) { cam.want = view.a; swing(pts, el, D, .1, true); view.x = x; view.z = z; view.D = D * 1.1; cam.chk = t; cam.bad = 0; } else if (t - cam.chk > 150) { let v = 0; for (const [a, b] of pts) v = Math.max(v, hid(a, b, cam.want, cam.el, D)); cam.bad = v > .08 ? cam.bad + 1 : 0; if (cam.bad > 1) { swing(pts, el, D, .45); cam.bad = 0; } cam.chk = t; } }

/* ── 그리기 ── */
const LOB = Math.atan2(ZT.START.x - ZT.wx(1366), ZT.START.z - ZT.wz(1012)), zom = (id, f, t) => (f & 24 ? ((t - (turnT.get(id) ?? -9e9)) / 1500 > .55 ? 1 : 0) : 0);
/** 대기실: 학원 앞 길에 앞줄부터 어긋나게 줄지어 섬 */
function seat(i, n) { const per = n <= 5 ? 5 : 6, row = Math.floor(i / per), c = Math.min(per, n - row * per), k = i % per; return { s: ((k - (c - 1) / 2) + (row % 2 ? .5 : 0)) * 1.08 - .5, b: row * 1.25 }; }
let last = now(), fps = [], slow = 0, mapT = 0;
function frame(n) {
  requestAnimationFrame(frame); const raw = (n - last) / 1000, dt = Math.min(.05, Math.max(.001, raw)), t = now(), T = t / 1000; last = n; const p = HK.phase, ph = p.phase, on = ph === 'play' || ph === 'break'; S.step(dt); hud(p, t); if (!E || !W || document.hidden || (ended && t - ended > 1500)) return;
  E.work(on ? 5 : 14); const sn = Math.sin(LOB), cs = Math.cos(LOB); let li = 0; const N = HK.roster.size;
  for (const [id, w] of E.who) { if (on) { const e = S.map.get(id); if (!e || e.f & 64) { w.on = false; continue; } w.on = true; w.zom = zom(id, e.f, t); w.x = e.x; w.z = e.z; w.yaw = e.yaw; E.gait(w, ph === 'play' ? e.v : 0, dt); } else { const q = seat(li++, N); w.on = ph !== 'end'; w.zom = 0; w.x = ZT.START.x - sn * q.b + cs * q.s; w.z = ZT.START.z - cs * q.b - sn * q.s; w.yaw = LOB + Math.sin(T * .8 + li * 1.7) * .22; E.gait(w, 0, dt); w.m.position.y += Math.max(0, Math.sin(T * 3.2 + li * 2.1)) * .05; } }
  const lit = p.lit || [], frac = p.swN ? lit.filter(Boolean).length / p.swN : 0, u = darkAt ? (t - darkAt) / 1000 : 0, fl = !darkAt ? 0 : u < 1 ? (Math.sin(u * 40) > .2 - u ? 1 : 0) : 1, dk = on ? fl * (.84 - .42 * frac) : 0; if (Math.abs(dk - (frame.dk ?? -1)) > .015) { frame.dk = dk; E.dark(dk); E.lampsUpdate(); }
  X.power(lit, pw, T, dt, on, V.swR, V.lightR); X.bus(bus, bus ? clamp(1 - (bus.in - t) / 4600, 0, 1) : 0, bus ? clamp((t - bus.out) / 1800, 0, 1) : 0, T, V.busR); X.way({ x: 0, z: 0 }, null); X.tick(T, dt);
  const c = E.cam; if (c.near !== 1.6) { c.near = 1.6; c.updateProjectionMatrix(); }
  if (on) { const o = ph === 'play' ? direct(p, t) : { x: view.x, z: view.z, D: 15, el: .7, cap: '' }, ct = Math.min(.25, raw), k = Math.min(1, ct * 3.6), sh = clamp(1 - (t - shake) / 600, 0, 1) * .16; view.x += (o.x - view.x) * k; view.z += (o.z - view.z) * k; view.D += (o.D - view.D) * Math.min(1, ct * 1.6); view.el += (o.el - view.el) * Math.min(1, ct * 2.4); view.a = turn(view.a, cam.want, Math.min(1, ct * 2.4)); E.holes.forEach((h, i) => { const q = hole[i]; if (q) h.set(q[0], .45, q[1], h.w + ((cam.k === 'bus' ? 4 : 2.3) - h.w) * Math.min(1, ct * 7)); else h.w = 0; }); E.lights[0].set(view.x, view.z, 11, .5); offset(0);
    const D = view.D, ce = Math.cos(view.el); c.position.set(view.x + Math.sin(view.a) * ce * D + Math.sin(T * 47) * sh, .6 + Math.sin(view.el) * D + Math.cos(T * 53) * sh, view.z + Math.cos(view.a) * ce * D); c.lookAt(view.x, .6, view.z); const cp = $('#cap'); if (cp.dataset.h !== o.cap) { cp.dataset.h = o.cap; cp.innerHTML = o.cap; cp.classList.toggle('hidden', !o.cap); } E.people({ near: 46, k: .058, min: .7, max: 2.4, gap: 2 }); }
  else { E.holes[0].w = E.holes[1].w = 0; const a = LOB + Math.sin(T * .16) * .1, D = 9.6 + Math.min(3, N * .08), s = Math.sin(a), k = Math.cos(a); E.lights[0].w = 0; offset(ph === 'lobby' ? .15 : 0); c.position.set(ZT.START.x + s * D, 3.3, ZT.START.z + k * D); c.lookAt(ZT.START.x - s * 3, 1.75, ZT.START.z - k * 3); E.people({ near: 46, k: .058, min: .55, max: .8 }); }
  E.render(); if (on && t > mapT) { mapT = t + 100; bigMap(p, T); }
  if (on && !Q.has('lv')) { fps.push(raw); if (fps.length >= 90) { const f = fps.length / fps.reduce((a, b) => a + b, 0); fps = []; slow = f < 24 ? slow + 1 : 0; if (slow >= 2 && lv > 0) { E.level(--lv); slow = 0; } } }
}
/** 대기실에서는 왼쪽 칸에 안 가리게 장면을 오른쪽으로 */
function offset(k) { if (view.off === k) return; view.off = k; const c = E.cam; if (k) c.setViewOffset(innerWidth, innerHeight, -innerWidth * k, 0, innerWidth, innerHeight); else c.clearViewOffset(); }
function bigMap(p, T) { const c = $('#map'), z = p.zone || { x: 11, z: -4, r: 47 }, L = [], w = c.width; for (const [id, e] of S.map) if (!(e.f & 64)) L.push({ x: e.x, z: e.z, k: e.f & 24 ? 'z' : 'h', id }); L.sort((a, b) => (a.k === 'z') - (b.k === 'z')); const x = c.getContext('2d'), s = w / 2 / (z.r + 1.5); drawMap(x, M, pic, 2, { w, h: w, x: z.x, z: z.z, s, zone: z, dot: w / 58, t: T, bus, sw: (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })), who: L });
  x.strokeStyle = '#ffe15a'; x.lineWidth = w / 110; x.beginPath(); x.arc(w / 2 + (view.x - z.x) * s, w / 2 + (view.z - z.z) * s, w / 17 + Math.sin(T * 4) * w / 240, 0, TAU); x.stroke(); }   // 노란 동그라미 = 지금 비추는 곳
function hud(p, t) {
  if (p.phase !== 'play') return; let hn = 0, zn = 0; for (const e of S.map.values()) if (!(e.f & 64)) e.f & 24 ? zn++ : hn++; const hide = p.sub === 'hide', left = Math.max(0, Math.ceil(((hide ? revealAt : endAt) - t) / 1000)); $('#tmV').textContent = hide ? left : mmss(left); $('#top').classList.toggle('warn', hide || left <= 10);
  $('#hV').textContent = `사람 ${hn}`; $('#zV').textContent = hide ? '좀비 ?' : `좀비 ${zn}`; const L = $('#lpV'), k = (p.lit || []).filter(Boolean).length; if (L.children.length !== (p.swN || 0)) L.innerHTML = '<i></i>'.repeat(p.swN || 0); [...L.children].forEach((e, i) => e.classList.toggle('on', i < k));
  if (hide) { if (left !== tick10) { tick10 = left; HK.tone(70, .14, 'sine', .34); HK.tone(58, .16, 'sine', .3, .17); } } else BGM.left(left, (p.cfg || {}).time);
}
window.ZTH = { ready: false, S, cam, view, get E() { return E; }, get W() { return W; }, high, hid, get lv() { return lv; } };
requestAnimationFrame(frame);
