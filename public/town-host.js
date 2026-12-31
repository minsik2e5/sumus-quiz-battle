// town-host.js — 선부동 새 맵 게임(좀비 동네 zt · 경찰과 도둑 cr)의 선생님 화면 공용 틀. 약속은 docs/town-games.md
// 가장 아슬아슬한 추격을 스스로 골라 비추고, 오른쪽 아래에 전체 지도를 늘 보여 줌. 서버가 모두에게 보내는 것만 보고 고르므로 숨은 것이 화면으로 새지 않음
import { openTown, snaps, mapPic, drawMap, TAU, turn } from '/zt-3d.js';

export function townHost(G) {
  const TW = window.TOWN, V = (G.map || TW).V, START = TW.START, $ = (s) => document.querySelector(s), esc = HK.esc, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now(), Q = new URLSearchParams(location.search);
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`, nm = (id) => (HK.roster.get(id) || {}).name || '친구', S = snaps(), mods = [], tut = { on: false, try: false, at: 0, left: 0, p: null };
  let E = null, X = null, M = null, W = null, pic = null, lv = 2, ended = 0, shake = 0, round = -1, tipT = 0, tick10 = 0, roundT = 0;
  const cam = { k: '', till: 0, id: null, by: null, x: START.x, z: START.z, want: 2, el: .62, chk: 0, bad: 0 }, view = { x: START.x, z: START.z, D: 14, el: .7, a: 2, off: null };
  const ask = (k, ...a) => { for (const m of mods) if (m[k]) { let r; try { r = m[k](...a); } catch (e) { console.error(k, e); } if (r != null) return r; } return null; };

  /** 그래픽(이 PC 브라우저에만 기억, 서버 설정에는 안 넣음): 자동 = 예쁘게로 시작해 느리면 스스로 내림 · 고르면 그대로 둠. 최고 = 단계 2 + 더 또렷하게(dpr) + 더 멀리까지(far) */
  const GFX = 'sumus-town-beam-gfx', GQ = { auto: { n: '자동', lv: 2, dpr: 1.5, far: 1.75 }, mid: { n: '보통', lv: 1, dpr: 1.25, far: 1.5 }, high: { n: '예쁘게', lv: 2, dpr: 1.5, far: 1.75 }, max: { n: '최고', lv: 2, dpr: 2.5, far: 2.4 } }; let gfx = 'auto'; try { gfx = localStorage.getItem(GFX) || 'auto'; } catch (e) { } if (!GQ[gfx]) gfx = 'auto';
  document.body.classList.add('beam'); document.body.insertAdjacentHTML('afterbegin', `<canvas id="gl"></canvas><div id="ld">선부동을 불러오고 있어요</div>
<div id="top" class="hidden"><span class="rd" id="rdV"></span><span class="tm" id="tmV"></span><span class="n" id="hV"></span><span class="n z" id="zV"></span><span class="lp" id="lpV"></span></div>
<div id="feed"></div><div id="tip" class="hidden"></div><div id="cap" class="hidden"></div><canvas id="map" class="hidden"></canvas><div id="osm">지도 자료 © OpenStreetMap 기여자</div><div id="sum" class="th-card hidden"></div><div id="over"></div><button id="skip" class="hidden" type="button">연습 건너뛰기</button>`);
  $('#skip').onclick = () => HK.hostAct('skip');

  const K = {
    /** 화면을 가릴 만한, 판마다 자리가 바뀌는 물건들 [[x, z, 반지름, 높이]]. 게임이 채우면 카메라가 피함 */
    block: [],
    kind: G.kind, S, V, cam, view, tut, nm, esc, mmss, turn, clamp, $, feed, tip, cut, near,
    get E() { return E; }, get X() { return X; }, get M() { return M; }, get W() { return W; }, get lv() { return lv; }, get gfx() { return gfx; }, setGfx, get ready() { return !!(E && W); }, get round() { return round; }, high, hid, side, aim, seat, get front() { return LOB; }, get stage() { return STAGE; },
    P: () => HK.phase, shake() { shake = now(); }, fx(id, k, ms) { const w = E && E.who.get(id); if (w) w.fx = { k, t: now(), ms }; }, puff: (...a) => X && X.puff(...a),
    blink(at, t) { if (!at) return 0; const u = (t - at) / 1000; return u < 1 ? (Math.sin(u * 40) > .2 - u ? 1 : 0) : 1; },
    names: (a, n = 6) => a.slice(0, n).map(i => esc(nm(i))).join(', ') + (a.length > n ? ` 외 ${a.length - n}명` : ''),
    snd() { },   // 소리 모듈(town-snd.js)이 제 것으로 바꿔 끼움. 소리를 냈으면 참
    use(m) { mods.push(m); if (m.phase) try { m.phase(HK.phase, 'none', now()); } catch (e) { console.error(e); } return m; },
  };

  HK.init({
    kind: G.kind, no: G.no, title: G.title, emoji: G.emoji, cfgKey: G.cfgKey, defaults: Object.assign({ tut: 'first' }, G.defaults), goText: G.goText, startLabel: G.startLabel, how: G.how,
    settings: [...G.settings, { k: 'tut', label: '첫 판 연습', opts: [['first', '처음만'], ['on', '늘'], ['off', '안 함']] }], summary: G.summary, onPhase, onRoster: people,
    on: {
      s: (a, t, w) => { S.apply(a, t); if (w != null && G.extra) G.extra(w); },
      d: ([id, z]) => { K.fx(id, z ? 'lunge' : 'roll', V.dashMs + 120); if (!K.snd(z ? 'lunge' : 'roll')) HK.noise(.16, 'bandpass', 900, 2200, .05); },
      e: (d) => { const t = now(); if (d.k !== 'tut') G.e && G.e(d, t); for (const m of mods) if (m.e) try { m.e(d, t); } catch (e) { console.error(e); } },
    },
  });
  /* 그래픽 줄: 대기실 설정 맨 아래와, 게임 중 왼쪽 아래 「그래픽」 단추. HK 의 설정(cfg)과 섞이지 않게 누른 것을 여기서 끝냄 */
  const gseg = () => `<div class="seg gfx">${Object.entries(GQ).map(([k, q]) => `<button type="button" data-g="${k}">${q.n}</button>`).join('')}</div>`, gpaint = () => document.querySelectorAll('.gfx button').forEach(b => b.classList.toggle('on', b.dataset.g === gfx));
  $('#sets').insertAdjacentHTML('beforeend', `<div class="f"><span>그래픽</span>${gseg()}</div>`); $('#ctrl').insertAdjacentHTML('beforeend', `<button class="th-btn btn ghost" id="gfxBtn" type="button">그래픽</button><div id="gfxP" class="th-card hidden">${gseg()}</div>`);
  document.querySelectorAll('.gfx').forEach(e => e.addEventListener('click', (v) => { const b = v.target.closest('button'); if (!b) return; v.stopPropagation(); setGfx(b.dataset.g); $('#gfxP').classList.add('hidden'); b.blur(); })); $('#gfxBtn').onclick = (e) => { $('#gfxP').classList.toggle('hidden'); e.currentTarget.blur(); }; gpaint();
  function setGfx(k) { if (!GQ[k]) return; gfx = k; try { localStorage.setItem(GFX, k); } catch (e) { } slow = 0; fps = []; grade(); gpaint(); }
  function grade() { const q = GQ[gfx]; lv = Q.has('lv') ? clamp(+Q.get('lv'), 0, 2) | 0 : q.lv; if (E) { E.farK = q.far; E.dprMax = q.dpr; E.level(lv); crisp(); } }
  /** 최고: 보통 모니터(배율 1)에서도 1.5배로 크게 그려 줄여서 더 또렷하게 */
  function crisp() { if (gfx === 'max') E.R.setPixelRatio(clamp(devicePixelRatio || 1, 1.5, GQ.max.dpr)); }
  function feed(h) { const el = document.createElement('div'); el.innerHTML = h; const f = $('#feed'); f.prepend(el); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => el.remove(), 5200); }
  /** 위쪽 안내 한 줄. ms 를 안 주면 계속 */
  function tip(h, ms) { clearTimeout(tipT); $('#tip').innerHTML = h; $('#tip').classList.toggle('hidden', !h); if (ms) tipT = setTimeout(() => $('#tip').classList.add('hidden'), ms); }

  function onPhase(p, prev) {
    const ph = p.phase, t = now(), q = p.sub === 'tut' ? p.tut : null; tut.on = !!q; tut.try = !!q && q.tryIn <= 0; tut.at = q ? t + q.tryIn : 0; tut.left = q ? t + q.left : 0; tut.p = q; K.endAt = t + (p.left || 0); K.goAt = t + (p.revealIn || 0);
    $('#top').classList.toggle('hidden', ph !== 'play' || tut.on); $('#map').classList.toggle('hidden', (ph !== 'play' && ph !== 'break') || tut.on); $('#osm').classList.toggle('hidden', ph === 'end'); $('#skip').classList.toggle('hidden', !q || q.over); $('#rdV').textContent = `${p.round || 1} / ${p.rounds || 1}판`; ended = ph === 'end' ? ended || t : 0;
    if (ph !== 'play') { $('#feed').innerHTML = ''; tip(''); $('#cap').classList.add('hidden'); }
    if (ph === 'lobby' || ph === 'ready') { S.clear(); round = -1; cam.k = ''; }
    if (ph === 'play' && !q && p.round !== round) { round = p.round; roundT = t; cam.k = ''; cam.till = 0; tip(''); G.onRound && G.onRound(p, t, prev === 'none'); ask('round', p, t, prev === 'none'); }
    if (q && !ask('tut')) tip(q.over ? '모두 준비됐어요! 곧 시작해요' : `폰으로 따라 해 봐요 · <b>${q.done} / ${q.n}명</b> 준비됨`);
    G.onPhase && G.onPhase(p, prev, t); for (const m of mods) if (m.phase) try { m.phase(p, prev, t); } catch (e) { console.error(e); }
    const s = ph === 'break' ? p.sum : null; $('#sum').classList.toggle('hidden', !s); place(); if (s && prev !== 'break') { HK.hideBanner(); if (!K.snd('end')) HK.sfx('whistleEnd'); $('#sum').innerHTML = G.sum(p); }
    if (ph === 'end' && prev !== 'end') HK.ceremony(G.end(p.result || {}), prev !== 'none');
  }
  function people() { if (!E) return; for (const [id, q] of HK.roster) E.person(id, { name: q.name, spec: AV.of(q) }); for (const id of [...E.who.keys()]) if (!HK.roster.has(id) && String(id)[0] !== '~') E.drop(id); }
  function place() { if (!M) return; const p = HK.phase, on = (p.phase === 'play' || p.phase === 'break') && !tut.on, k = on && p.zone ? JSON.stringify(p.zone) : ''; if (k !== place.k) { place.k = k; X.zone(on ? p.zone : null); } if (G.place) G.place(p, X); }

  /* ── 불러오기 ── */
  (async () => { try { E = await openTown($('#gl'), { dir: Q.get('town') === 'old' ? TW.OLD : TW.DIR, at: [START.x, START.z], all: true, tag: 2, max: 72, holes: true, step: (v) => { const l = $('#ld'); if (l) l.textContent = `선부동을 불러오고 있어요 ${Math.min(99, Math.round(v * 100))}%`; } }); } catch (e) { console.warn(e); $('#ld').innerHTML = '이 PC 에서는 3D 화면이 안 열려요.<br>크롬을 새로 고치거나 다른 PC 로 열어 주세요.'; return; }
    M = E.M; X = E.game(); W = TW.world(M); pic = mapPic(M, 2); E.fov = () => 40; X.sees(90); grade(); size(); hills(); people(); place(); $('#ld').remove(); G.loaded && G.loaded(K); ask('loaded'); })();
  $('#gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  function size() { if (E) { E.size(innerWidth, innerHeight); crisp(); } const c = $('#map'), w = Math.round((Math.min(innerWidth * .24, innerHeight * .4)) * Math.min(2, devicePixelRatio || 1)); c.width = c.height = w; view.off = null; } addEventListener('resize', size);

  /* ── 카메라: 건물에 안 가리는 쪽을 골라 비스듬히 내려다봄 ── */
  let HH = null;   // 칸마다 건물 높이
  function hills() { const g = M.grid; HH = new Float32Array(g.w * g.h); M.map.b.forEach((poly, bi) => { const P = poly.map(q => [E.wx(q[0]), E.wz(q[1])]), xs = P.map(q => q[0]), zs = P.map(q => q[1]), h = (M.map.h || [])[bi] || 6; for (let j = Math.max(0, Math.floor((Math.min(...zs) - g.z) / g.s)); j < Math.min(g.h, (Math.max(...zs) - g.z) / g.s + 1); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - g.x) / g.s)); i < Math.min(g.w, (Math.max(...xs) - g.x) / g.s + 1); i++) { const x = g.x + (i + .5) * g.s, z = g.z + (j + .5) * g.s; let c = 0; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) c ^= 1; if (c) HH[j * g.w + i] = Math.max(HH[j * g.w + i], h); } }); }
  function high(x, z) { const g = M.grid, i = Math.floor((x - g.x) / g.s), j = Math.floor((z - g.z) / g.s); return i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : HH[j * g.w + i]; }
  /** (x, z) 를 볼 때 건물에 가리는 정도 0~1: 가운데와 양옆 세 줄로 봄. 카메라 바로 앞 건물은 화면을 크게 가리므로 더 셈 */
  function hid(x, z, a, el, D) { const s = Math.sin(a), k = Math.cos(a), cx = s * Math.cos(el) * D, cz = k * Math.cos(el) * D, cy = Math.sin(el) * D; let c = 0; for (const o of [0, -1, 1]) for (let i = 1; i <= 12; i++) { const u = i / 12, w = o * (1.7 + u * .5), h = high(x + cx * u + k * w, z + cz * u - s * w); if (h > .5 + cy * u + .2) c += (o ? .55 : 1) * (i > 9 ? 2.2 : 1); }
    for (const [bx, bz, r, h] of K.block) { const l = Math.hypot(cx, cz) || 1, f = ((bx - x) * cx + (bz - z) * cz) / l; if (f > .8 && f < l + r && Math.abs((bx - x) * cz - (bz - z) * cx) / l < r && h > .3 + cy * f / l) c += 4; }   // 판마다 놓이는 큰 물건(전기함·천막)
    return c / 12; }
  /** 카메라와 (x, z) 사이 양옆이 얼마나 막혔는지 0~1: 화면 가장자리에 크게 걸리는 건물. 길 쪽(트인 쪽)을 먼저 고르게 하는 값 */
  function side(x, z, a, el, D) { const s = Math.sin(a), k = Math.cos(a), cx = s * Math.cos(el) * D, cz = k * Math.cos(el) * D, cy = Math.sin(el) * D; let c = 0; for (const o of [-1, 1]) for (const [u, w] of [[.3, 5.2], [.5, 4.2], [.7, 3.2], [.85, 2.6], [1, 2.4]]) if (high(x + cx * u + k * w * o, z + cz * u - s * w * o) > .5 + cy * u) c += u; return c / 6.7; }
  let hole = [];   // 지금 꼭 보여야 하는 자리(한둘) → 가린 건물을 둥글게 뚫음
  /** 화면이 지금 보는 사람이 dist 안에서 쫓기고 있는지 */
  function near(dist) { const e = cam.k === 'chase' && S.map.get(cam.id), z = e && S.map.get(cam.by); return !!z && Math.hypot(e.x - z.x, e.z - z.z) < dist; }
  /** 장면을 바로 바꿈. o = { k: 'look' 한 사람 가까이 · 'spot' 자리 · 'sky' 높이서 · 'chase' 추격, id, by, x, z, ms, D 거리, el 내려다보는 각, hole 뚫는 크기, cap 아래 글자 } */
  function cut(o) { const t = now(); Object.assign(cam, { id: null, by: null, D: 0, elv: 0, hole: 0, cap: '' }, o, { elv: o.el || 0, el: cam.el, till: t + (o.ms || 4000), chk: 0, cutAt: t }); }
  /** 가장 안 가리는 방향과 높이(내려다보는 각). was 에서 덜 도는 쪽, 덜 높은 쪽을 좋아함 */
  function aim(pts, el, D, was, keep) { let b = null; for (const e of [el, el + .22, el + .46]) for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; let v = 0; for (const [x, z] of pts) v += hid(x, z, a, e, D) * 5 + side(x, z, a, e, D) * 1.5; v = v / pts.length + Math.abs(Math.atan2(Math.sin(a - was), Math.cos(a - was))) * keep + (e - el) * 1.1; if (!b || v < b.v) b = { a, e, v }; } return b; }
  /** 카메라를 새 각도로. 많이 돌아야 하면 TV 처럼 바로 바꿈 */
  function swing(pts, el, D, keep, hard) { const b = aim(pts, el, D, cam.want, keep), d = Math.abs(Math.atan2(Math.sin(b.a - view.a), Math.cos(b.a - view.a))); cam.want = b.a; cam.el = b.e; if (hard || d > 1.1) { view.a = b.a; view.el = b.e; } }
  /** 장면이 바뀐 순간에는 바로 새 자리로, 그 뒤로는 0.15초마다 가리는지 보고 가리면 비켜섬 */
  function keepClear(pts, el, D, t, x, z) { hole = pts; if (!cam.chk) { cam.want = view.a; swing(pts, el, D, .1, true); view.x = x; view.z = z; view.D = D * 1.1; cam.chk = t; cam.bad = 0; } else if (t - cam.chk > 150) { let v = 0; for (const [a, b] of pts) v = Math.max(v, hid(a, b, cam.want, cam.el, D)); cam.bad = v > .08 ? cam.bad + 1 : 0; if (cam.bad > 1) { swing(pts, el, D, .45); cam.bad = 0; } cam.chk = t; } }
  /** 무리 지어 있는 곳: 흩어지는 모습·연습하는 모습을 자리만 보고 고름 */
  function crowd(L, tag, el, D, t) { if (cam.k !== tag) { const old = { x: cam.x, z: cam.z }; let b = null; for (const q of L) { const v = L.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 5).length - (Math.hypot(q.x - old.x, q.z - old.z) < 9 ? 3 : 0); if (!b || v > b.v) b = { v, id: q.id }; } cut({ k: tag, id: b && b.id, ms: 99999 }); } const q = cam.id && S.map.get(cam.id); if (q) { cam.x = q.x; cam.z = q.z; } keepClear([[cam.x, cam.z]], el, D, t, cam.x, cam.z); return { x: cam.x, z: cam.z, D, el: cam.el, cap: '' }; }
  /** 모두의 가운데(출발·연습): 천천히 따라가며 조금씩 멀어짐 */
  function group(L, tag, el, D, t) { if (cam.k !== tag) cut({ k: tag, x: START.x, z: START.z, ms: 99999 }); if (L.length) { const n = L.length, k = .06 * Math.min(1, (t - cam.cutAt) / 1500); cam.x += (L.reduce((s, o) => s + o.x, 0) / n - cam.x) * k; cam.z += (L.reduce((s, o) => s + o.z, 0) / n - cam.z) * k; } keepClear([[cam.x, cam.z]], el, D, t, cam.x, cam.z); return { x: cam.x, z: cam.z, D, el: cam.el, cap: '' }; }

  function direct(p, t) { // 무엇을 비출지 고름
    const A = [], B = []; for (const [id, e] of S.map) { if (e.f & 64) continue; (e.f & 24 ? B : A).push({ id, x: e.x, z: e.z, yaw: e.yaw, f: e.f }); }
    if (tut.on) return group(A, 'tut', .6, 12 + Math.min(4, A.length * .14), t);
    if (p.sub === 'hide') { // 숨는 10초: 출발하는 곳에서 흩어지는 모습 → 사람이 가장 많이 모인 무리 둘
      const o = G.hideShot && G.hideShot(p, t, A, B), u = t - roundT; if (o) { if (cam.k !== o.k) cut(o); keepClear([[cam.x, cam.z]], o.el || .62, o.D || 13, t, cam.x, cam.z); return { x: cam.x, z: cam.z, D: o.D || 13, el: cam.el, cap: o.cap || '' }; }
      return u > 6800 ? crowd(A, 'hide2', .6, 12, t) : u > 3600 ? crowd(A, 'hide1', .6, 12, t) : group(A, 'hide0', .6, 12 + u / 700, t); }
    if (cam.k.startsWith('hide') || cam.k === 'tut') cam.till = 0;
    let b = null; for (const h of A) for (const z of B) { const d = Math.hypot(h.x - z.x, h.z - z.z) * (h.id === cam.last ? 1.5 : 1); if (!b || d < b.d) b = { d, h, z }; }
    const want = t > cam.till || (cam.k === 'chase' && !A.some(q => q.id === cam.id)), o = (ask('shots', p, t, A, B, want, b) || (G.shots && G.shots(p, t, A, B, want, b)));
    if (o && (want || o.now)) { if (o.k !== cam.k || o.id !== cam.id || want) cut(o); if (o.k === 'chase') cam.last = o.id; }
    else if (want) { const act = A.filter(h => h.f & 128)[0];   // 새 장면: 가장 가까이 쫓기는 사람 → 일하는 사람 → 아무나
      if (b && b.d < 9) { cut({ k: 'chase', id: b.h.id, by: b.z.id, ms: 4600 }); cam.last = b.h.id; } else if (act) cut({ k: 'work', id: act.id, ms: 3600 }); else if (A.length) { const h = A[Math.floor(Math.random() * A.length)]; cut({ k: 'chase', id: h.id, by: b ? b.z.id : null, ms: 4200 }); } else if (B.length) cut({ k: 'look', id: B[0].id, ms: 3000 }); }
    else if (cam.k === 'chase') { const h = S.map.get(cam.id); let q = null; for (const z of B) { const d = Math.hypot(h.x - z.x, h.z - z.z) * (z.id === cam.by ? .7 : 1); if (!q || d < q.d) q = { d, id: z.id }; } if (q) cam.by = q.id; if (q && q.d < 3 && cam.till - t < 1200) cam.till = t + 1200; }   // 쫓는 사람이 바뀌면 따라 바꿈
    let cap = cam.cap || '', e = cam.id != null && S.map.get(cam.id), x = cam.x, z = cam.z, D = cam.D || 11, el = cam.elv || .66, pts = null;
    if (cam.k === 'spot') { D = cam.D || 13; el = cam.elv || .62; pts = [[x, z]]; }
    if (cam.k === 'sky') { D = cam.D || 38; el = cam.elv || 1.05; pts = [[x, z]]; }
    if (!pts && e) { x = e.x; z = e.z; const L = cam.k === 'look'; D = cam.D || (L ? 7.6 : 9.5); el = cam.elv || (L ? .5 : .62); pts = [[x, z]]; const q = cam.k === 'chase' && cam.by != null && S.map.get(cam.by); if (q) { const d = Math.hypot(q.x - x, q.z - z); if (d < 9) { x = x * .6 + q.x * .4; z = z * .6 + q.z * .4; D = 9 + Math.min(5, d * .7); pts.push([q.x, q.z]); cap = cap || `<u>${esc(nm(cam.by))}</u> → <b>${esc(nm(cam.id))}</b>`; } else cap = cap || `<b>${esc(nm(cam.id))}</b>`; } if (!cap) cap = cam.k === 'work' && G.work ? G.work(cam.id, e) : `<b>${esc(nm(cam.id))}</b>`; }
    if (!pts) { x = view.x; z = view.z; pts = [[x, z]]; }
    keepClear(pts, el, D, t, x, z); return { x, z, D, el: cam.el, cap };
  }

  /* ── 그리기 ── */
  const LOB = Math.atan2(START.x - TW.LOOK.x, START.z - TW.LOOK.z);
  /** 다 같이 서는 자리(대기실·이긴 편): 학원 앞 횡단보도. 여기서 보면 정류장·가로수·붕어빵 가게가 아무도 안 가림 */
  const STAGE = { x: START.x - Math.sin(LOB) * 4 + Math.cos(LOB) * .9, z: START.z - Math.cos(LOB) * 4 - Math.sin(LOB) * .9 };
  /** 앞줄부터 어긋나게 줄지어 섬 */
  function seat(i, n) { const per = n <= 5 ? 5 : 6, row = Math.floor(i / per), c = Math.min(per, n - row * per), k = i % per; return { s: ((k - (c - 1) / 2) + (row % 2 ? .5 : 0)) * 1.08, b: row * 1.25 }; }
  const look = (id, f, t) => (tut.on ? 0 : G.look ? G.look(id, f, t) : f & 8 ? 1 : 0);
  let last = now(), fps = [], slow = 0, mapT = 0;
  function frame(n) {
    requestAnimationFrame(frame); const raw = (n - last) / 1000, dt = Math.min(.05, Math.max(.001, raw)), t = now(), T = t / 1000; last = n; const p = HK.phase, ph = p.phase, on = ph === 'play' || ph === 'break'; S.step(dt); if (tut.on && !tut.try && t >= tut.at) tut.try = true; hud(p, t); if (!E || !W || document.hidden || (ended && t - ended > 1500)) return;
    E.work(on ? 5 : 14); const own = ask('frame', p, t, dt, T) || null;   // 튜토리얼 설명 장면: 모듈이 배우('~'로 시작하는 id)와 카메라를 직접 움직임
    const sn = Math.sin(LOB), cs = Math.cos(LOB); let li = 0; const N = HK.roster.size;
    for (const [id, w] of E.who) { if (String(id)[0] === '~') continue; if (own && own.solo) { w.on = false; continue; } if (on) { const e = S.map.get(id); if (!e || e.f & 64) { w.on = false; continue; } w.on = true; w.look = look(id, e.f, t); w.zom = w.look === 1 ? 1 : 0; w.x = e.x; w.z = e.z; w.yaw = e.yaw; E.gait(w, ph === 'play' ? e.v : 0, dt); } else { const q = seat(li++, N); w.on = ph !== 'end'; w.look = w.zom = 0; w.x = STAGE.x - sn * q.b + cs * q.s; w.z = STAGE.z - cs * q.b - sn * q.s; w.yaw = LOB + Math.sin(T * .8 + li * 1.7) * .22; E.gait(w, 0, dt); w.m.position.y += Math.max(0, Math.sin(T * 3.2 + li * 2.1)) * .05; } }
    const dk = own && own.dark != null ? own.dark : on && !tut.on && G.dark ? G.dark(p, t) : 0; if (Math.abs(dk - (frame.dk ?? -1)) > .015) { frame.dk = dk; E.dark(dk); E.lampsUpdate(); }
    if (G.draw) G.draw(X, p, t, T, dt, view); ask('draw', X, p, t, T, dt); X.way({ x: 0, z: 0 }, null); X.tick(T, dt);
    const c = E.cam, nr = (own && own.near) || 1.6; if (c.near !== nr) { c.near = nr; c.updateProjectionMatrix(); }
    if (own && own.camera) { if (!own.holes) E.holes.forEach(h => { h.w = 0; }); offset(own.off || 0, own.up || 0); $('#cap').classList.add('hidden'); if (!own.light) E.lights[0].w = own.dark ? .5 : 0; E.people(own.tags || { near: 46, k: .058, min: .7, max: 2.4, gap: 1 }); }
    else if (on) { const o = ph === 'play' ? direct(p, t) : { x: view.x, z: view.z, D: 15, el: .7, cap: '' }, ct = Math.min(.25, raw), k = Math.min(1, ct * 3.6), sh = clamp(1 - (t - shake) / 600, 0, 1) * .16; view.x += (o.x - view.x) * k; view.z += (o.z - view.z) * k; view.D += (o.D - view.D) * Math.min(1, ct * 1.6); view.el += (o.el - view.el) * Math.min(1, ct * 2.4); view.a = turn(view.a, cam.want, Math.min(1, ct * 2.4)); E.holes.forEach((h, i) => { const q = hole[i]; if (q && cam.k !== 'sky') h.set(q[0], .45, q[1], h.w + ((cam.hole || 2.3) - h.w) * Math.min(1, ct * 7)); else h.w = 0; }); E.lights[0].set(view.x, view.z, 11, dk > 0 ? .5 : 0); offset(0);
      const D = view.D, ce = Math.cos(view.el); c.position.set(view.x + Math.sin(view.a) * ce * D + Math.sin(T * 47) * sh, .6 + Math.sin(view.el) * D + Math.cos(T * 53) * sh, view.z + Math.cos(view.a) * ce * D); c.lookAt(view.x, .6, view.z); const cp = $('#cap'); if (cp.dataset.h !== o.cap) { cp.dataset.h = o.cap; cp.innerHTML = o.cap; } cp.classList.toggle('hidden', !o.cap); E.people({ near: 46, k: .058, min: .7, max: 2.4, gap: 2 }); }
    else { E.holes.forEach(h => { h.w = 0; }); const a = LOB - .12 - Math.min(.1, N * .004) + Math.sin(T * .16) * .04, D = 7.2 + Math.min(3, N * .08),   // 왼쪽으로 살짝: 길가 나무가 안 걸리는 각
        s = Math.sin(a), k = Math.cos(a); E.lights[0].w = 0; offset(ph === 'lobby' ? .15 : 0); c.position.set(STAGE.x + s * D, 2.9, STAGE.z + k * D); c.lookAt(STAGE.x - s * 3, 1.75, STAGE.z - k * 3); E.people({ near: 46, k: .058, min: .55, max: .8 }); }
    E.render(); if (on && !tut.on && t > mapT) { mapT = t + 100; bigMap(p, t, T); }
    if (on && gfx === 'auto' && !Q.has('lv')) { fps.push(raw); if (fps.length >= 90) { const f = fps.length / fps.reduce((a, b) => a + b, 0); fps = []; slow = f < 24 ? slow + 1 : 0; if (slow >= 2 && lv > 0) { E.level(--lv); slow = 0; } } }
  }
  /** 왼쪽 칸(대기실·연습 판)이나 아래 큰 글자에 안 가리게 장면을 오른쪽 k · 위로 v 만큼 밂 */
  function offset(k, v = 0) { const s = k + '|' + v; if (view.off === s) return; view.off = s; const c = E.cam; if (k || v) c.setViewOffset(innerWidth, innerHeight, -innerWidth * k, innerHeight * v, innerWidth, innerHeight); else c.clearViewOffset(); }
  function bigMap(p, t, T) { const c = $('#map'), g = M.grid, z = p.zone || { x: g.x + g.w * g.s / 2, z: g.z + g.h * g.s / 2, r: Math.max(g.w, g.h) * g.s / 2 }, L = [], w = c.width; for (const [id, e] of S.map) if (!(e.f & 64)) L.push(Object.assign({ x: e.x, z: e.z, k: e.f & 24 ? 'z' : 'h', id }, G.dot && G.dot(e, id))); L.sort((a, b) => (a.k === 'z') - (b.k === 'z')); const x = c.getContext('2d'), s = w / 2 / (z.r + 1.5); drawMap(x, M, pic, 2, Object.assign({ w, h: w, x: z.x, z: z.z, s, zone: p.zone, dot: w / 58, t: T, who: L }, G.marks && G.marks(p, t)));
    x.strokeStyle = '#ffe15a'; x.lineWidth = w / 110; x.beginPath(); x.arc(w / 2 + (view.x - z.x) * s, w / 2 + (view.z - z.z) * s, w / 17 + Math.sin(T * 4) * w / 240, 0, TAU); x.stroke(); }   // 노란 동그라미 = 지금 비추는 곳
  function hud(p, t) {
    if (p.phase !== 'play' || tut.on) return; const h = G.top(p, t), left = Math.max(0, Math.ceil((h.left || 0) / 1000)), set = (s, v) => { const e = $(s); if (e.textContent !== v) e.textContent = v; }; set('#tmV', h.count ? String(left) : mmss(left)); $('#top').classList.toggle('warn', !!(h.warn ?? (h.count || left <= 10))); set('#hV', h.a || ''); set('#zV', h.b || '');
    const L = $('#lpV'), ic = h.icons || []; if (L.children.length !== ic.length) L.innerHTML = '<i></i>'.repeat(ic.length); [...L.children].forEach((e, i) => e.classList.toggle('on', !!ic[i]));
    if (h.count) { if (left !== tick10) { tick10 = left; if (!K.snd('tick', left)) { HK.tone(70, .14, 'sine', .34); HK.tone(58, .16, 'sine', .3, .17); } } } else if (!K.snd('left', left)) BGM.left(left, (p.cfg || {}).time);
  }
  window.TH = K; requestAnimationFrame(frame);
  for (const [u, f] of [['/town-snd.js', 'sndHost'], ['/town-tut.js', 'tutHost'], ['/town-show.js', 'showHost']]) import(u).then(m => m[f] && m[f](K, G)).catch(e => console.warn(u, e.message));
  return K;
}
