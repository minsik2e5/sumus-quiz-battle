// cr-host.js — 경찰과 도둑 선생님 화면. 중계 카메라·전체 지도·불러오기는 공용 틀(town-host.js), 물건과 차림은 cr-3d.js, 여기는 경찰·도둑 규칙에 맞춘 글·소식·장면만
// 연막 속에 숨은 도둑은 지도에서 빼고, 탈옥·추격·보석을 나르는 도둑 순서로 비춤
import { townHost } from '/town-host.js';
import { WEAR, props } from '/cr-3d.js';
TOWN.world = CR.world;   // 공용 틀이 감옥 울타리와 아지트 천막이 있는 지도를 쓰게
const V = CR.V, J = CR.JAIL, now = () => performance.now(), mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, spot = (i) => (CR.SPOTS[i] || {}).n || '저쪽';
// yard = 이번 판에 갇힌 사람이 있는 감옥을 비춘 시간(ms) · huntAt = 경찰이 출발한 때
let Q = null, pw = 0, kn = 0, lastSpot = '', half = 0, hideAt = 0, jailO = null, yard = 0, yardT = 0, huntAt = 0; const seen = new Map(), held = new Map();   // held = 보석을 집은 때(오래 들고 있는 도둑을 먼저 비춤)

const K = townHost({
  kind: 'cr', no: 13, title: '경찰과 도둑 (맛보기)', emoji: '🚓', cfgKey: 'sumus-cr:cfg', defaults: { time: 180, rounds: 3 }, map: CR,
  settings: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[150, '2분 30초'], [180, '3분'], [210, '3분 30초']] }, { k: 'size', label: '맵 크기', opts: [['auto', '자동'], ['wide', '넓게'], ['full', '전체']] }],
  summary: (c) => `${c.rounds}판 · ${mmss(c.time)}`,
  how: '① 도둑은 <b>보석</b> 곁에 가만히 서서 집고 <b>⛺ 아지트</b>로 날라요. 목표를 채우면 도둑 승리!<br>② 경찰은 도둑에게 <b>닿으면</b> 잡아요. 잡힌 도둑은 <b>시계탑 감옥</b>으로!<br>③ 감옥 문 앞에서 버티면 <b>친구 3명</b>이 풀려나요. 경찰은 판마다 새로 뽑아요',
  startLabel: '경찰과 도둑 시작!', goText: '흩어져라!',

  onPhase(p) { if (p.jw) p.jw.forEach((j, k) => { j.k = k; }); if (p.phase === 'lobby' || p.phase === 'ready') { pw = kn = half = 0; seen.clear(); held.clear(); } },
  onRound(p, t, again) {
    pw = kn = half = yard = yardT = huntAt = 0; seen.clear(); held.clear(); if (p.sub !== 'hide' || again) return; hideAt = t;
    K.tip(`도둑은 10초 동안 흩어져요! 보석 <b>${p.goal}개</b>를 아지트로 나르면 도둑 승리`); setTimeout(() => { if (HK.phase.sub === 'hide') HK.banner(`<small>${p.round}판 · 이번 경찰은</small>${K.names(cops(), 3)}`, { cls: 'mid', ms: 2600, color: '#a9ccff' }); }, 900);
  },
  extra(w) { pw = w[0] || 0; kn = w[1] || 0; },
  e(d, t) {
    const b = (id) => `<b>${K.esc(K.nm(id))}</b>`, u = (id) => `<u>${K.esc(K.nm(id))}</u>`;
    if (d.k === 'go') { HK.banner('<small>10초가 지났어요</small>🚓 경찰 출동!', { cls: 'mid', ms: 1700, color: '#a9ccff' }); K.shake(); if (!K.snd('go')) { HK.tone(1900, .16, 'square', .07); HK.tone(1900, .4, 'square', .07, .22, 2150); } K.tip('도둑은 <b>보석</b>을 ⛺ 아지트로! 경찰은 닿으면 잡아요', 8000); const c = cops()[0]; if (c != null) K.cut({ k: 'look', id: c, ms: 2400, D: 8.6, cap: `🚓 ${u(c)}` }); }
    if (d.k === 'pick') { held.set(d.id, t); K.puff(d.x, 1, d.y, CR.TINT[d.c], 16, 2.2, 800, .7); if (Q && !d.again) Q.ping(d.x, d.y, d.c, t + V.pingMs); if (!d.again) { const j = (HK.phase.jw || [])[d.i]; K.feed(`💎 ${b(d.id)} · ${spot(j && j[5])}`); } K.snd('jewel', .5) || HK.tone(1100, .14, 'sine', .06, 0, 1500); }
    if (d.k === 'drop') { held.delete(d.id); K.puff(d.x, .7, d.y, CR.TINT[d.c], 14, 2.2, 700, .6); K.snd('drop', .7); }
    if (d.k === 'home') { held.delete(d.id); const w = K.E && K.E.who.get(d.id); if (Q && w) Q.home(d.i, d.d, d.c, { x: w.m.position.x, y: 1.6, z: w.m.position.z }, t); K.feed(`⛺ ${b(d.id)} 보석 도착! <i>${d.n} / ${d.goal}</i>`); K.snd('home') || HK.sfx('ding'); const D = (HK.phase.dens || [])[d.d]; if (D && !K.near(2.4)) K.cut({ k: 'spot', x: D[0], z: D[1], ms: 2400, D: 9.5, cap: `⛺ ${b(d.id)} <b>+20점</b>` });
      const left = d.goal - d.n; if (left === 1) { HK.banner('<small>도둑 승리까지</small>보석 1개!', { cls: 'mid', ms: 1900, color: '#ffd9ea' }); K.snd('last') || HK.sfx('drum'); } else if (!half && d.n * 2 >= d.goal && left > 1) { half = 1; K.tip(`벌써 절반! 도둑이 <b>${left}개</b>만 더 나르면 이겨요`, 4200); } }
    if (d.k === 'catch') { held.delete(d.id); if (Q) Q.catch(d.id, d.x, d.y, t); K.feed(`🚓 ${u(d.by)} → ${b(d.id)}`); if (!K.snd('catch')) { HK.tone(620, .12, 'square', .08); HK.tone(930, .2, 'square', .08, .1); } if (K.cam.id === d.id || K.cam.by === d.by || !K.near(3)) K.cut({ k: 'look', id: d.id, ms: 1900, D: 7, cap: `잡혔다! ${b(d.id)}` });
      if (d.left === 1) { const l = [...K.S.map].find(([i, e]) => i !== d.id && !(e.f & (8 | 16 | 64 | 512))); HK.banner(`<small>마지막 도둑</small>${l ? K.esc(K.nm(l[0])) : ''}`, { cls: 'mid', ms: 1900, color: '#ffe27a' }); K.snd('last') || HK.sfx('drum'); K.tip('친구를 구하면 다시 뒤집을 수 있어요!', 4000); } }
    if (d.k === 'jail') { if (Q) Q.jailed(d.id, t); if (!K.snd('jail', .7)) HK.tone(200, .16, 'square', .06, 0, 90); }
    if (d.k === 'shake') { if (!K.near(2)) K.cut(jailShot(4200, `🔔 <b>${K.names([].concat(d.by), 2)}</b> · 감옥 문 여는 중`, door([].concat(d.by).map(i => K.S.map.get(i)).filter(Boolean)))); K.tip('감옥 문이 흔들려요! 갇힌 친구들은 폰을 <b>빨리 두드려요</b>', 3600); if (!K.snd('shake')) for (let i = 0; i < 4; i++) HK.tone(i % 2 ? 300 : 340, .07, 'square', .06, i * .1); }
    if (d.k === 'free') { const by = d.by.length > 0; if (Q) Q.open(d.a, d.ids, t, by); if (!by) { K.feed(`🔓 ${K.names(d.ids, 2)} 풀려남`); return; } K.cut(jailShot(3400, `🔓 탈옥! ${K.names(d.ids, 3)}`, d.a, 11.5)); K.shake(); HK.banner(`<small>${K.names(d.by, 2)} 덕분에</small>탈옥! ${d.ids.length}명`, { cls: 'mid', ms: 2000, color: '#a8ffbf' }); K.feed(`🔓 ${K.names(d.by, 2)} → ${d.ids.length}명 구출`); K.snd('break') || HK.sfx('level'); }
    if (d.k === 'whistle') { if (Q) Q.wave(d.x, d.y, t); for (const i of d.ids) seen.set(i, t + V.whistleMs); if (Q) Q.pin(d.ids, t + V.whistleMs); if (!K.snd('whistle', .6)) { HK.tone(2050, .12, 'square', .04); HK.tone(2050, .34, 'square', .04, .16, 2250); } }
    if (d.k === 'smoke') { if (Q) Q.smoke(d.x, d.y, d.ms, t); K.snd('smoke') || HK.noise(.5, 'lowpass', 900, 200, .12); if (K.near(5) || !K.near(3)) K.cut({ k: 'look', id: d.id, ms: 2200, D: 8.5, cap: `💨 ${b(d.id)} 연막!` }); }
    if (d.k === 'newcop') { HK.banner(`<small>새 경찰</small>${K.esc(K.nm(d.id))}`, { cls: 'mid', ms: 1600, color: '#a9ccff' }); K.snd('newcop'); }
  },

  /** 숨는 10초: 파출소 앞 경찰 → 시계탑 감옥 → (틀이) 흩어지는 도둑들 */
  hideShot(p, t) { const u = t - hideAt; if (u < 3600) return { k: 'hideCop', x: CR.COPS.x, z: CR.COPS.z, D: 9 + u / 1500, el: .5, hole: 3.4, ms: 99999, cap: '🚓 경찰은 <b>10초</b> 뒤에 출발' }; if (u < 6400) { if (K.cam.k !== 'hideJail') jailO = Object.assign(jailShot(99999, '🔒 잡히면 <b>시계탑 감옥</b>으로!', CR.GATES[0].a, 14), { k: 'hideJail' }); return jailO; } return null; },
  /** 비출 장면 고르기: 바로 뒤까지 쫓긴 도둑 → 감옥 문이 열리는 중 → (한 판에 한 번은 꼭) 감옥 → 가까운 추격 → 보석을 나르는 도둑 → 감옥 → 집는 중(짧게) → 걷는 도둑. 갇힌 사람은 추격에서 뺌 */
  shots(p, t, A, B, want) {
    const T = A.filter(h => !(h.f & (512 | 16))), C = B.filter(c => c.f & 8 && !(c.f & 16)), n = (p.n || {}).j || 0; let b = null;
    for (const h of T) for (const c of C) { const d = Math.hypot(h.x - c.x, h.z - c.z) + (h.f & 1024 ? 6 : 0) - (h.f & 256 ? 1.2 : 0) + (h.id === K.cam.last ? 1.5 : 0); if (!b || d < b.d) b = { d, h, c }; }
    const at = K.cam.k === 'spot' && CR.fromJail(K.cam.x, K.cam.z) < 5 && t < K.cam.till, chase = (ms) => { lastSpot = ''; return { k: 'chase', id: b.h.id, by: b.c.id, ms }; }, hot = b && b.d < 4;
    if (at && n) yard += Math.min(100, t - (yardT || t)); yardT = t; huntAt = huntAt || t; const u = t - huntAt, owe = n > 0 && yard < 2000 && !at && (u > 35000 || n >= 3);   // owe = 이번 판에 아직 감옥을 안 보여 줌
    if (pw > 25 && !at && !hot) return Object.assign(jailShot(3600, '🔓 감옥 문이 열려요!', door(T.filter(h => CR.fromJail(h.x, h.z) < 8))), { now: 1 });
    const cell = (ms) => { lastSpot = 'jail'; return jailShot(ms, `🔒 감옥 <b>${n}명</b>이 구해 주길 기다려요`, door(A.filter(h => h.f & 512))); };
    if (owe && ((want && !hot) || (u > 60000 && !hot) || u > 90000)) return Object.assign(cell(4000), { now: 1 });
    if (!want) return null; if (b && b.d < 8.5) return chase(4600);
    const L = T.filter(h => h.f & 256).sort((a, c) => (held.get(a.id) || 0) - (held.get(c.id) || 0)); if (L.length && lastSpot !== 'carry') { lastSpot = 'carry'; return { k: 'look', id: L[0].id, D: 9.5, el: .56, ms: 3800, cap: `💎 <b>${K.esc(K.nm(L[0].id))}</b> 보석을 나르는 중` }; }
    if (n && lastSpot !== 'jail') return cell(3400);
    if (b && b.d < 16) return chase(4200);
    const w = T.find(h => h.f & 128); if (w && lastSpot !== 'work') { lastSpot = 'work'; return { k: 'look', id: w.id, D: 8.4, ms: 1900, cap: `💎 <b>${K.esc(K.nm(w.id))}</b> 보석을 집는 중` }; }
    lastSpot = ''; const o = T.find(h => h.f & 2 && h.id !== K.cam.id) || L[0] || C.find(c => c.f & 2) || T[0] || C[0] || A[0]; return o ? { k: 'look', id: o.id, ms: 3000 } : null;
  },
  top(p, t) { const hide = p.sub === 'hide', n = p.n || {}; return { left: (hide ? K.goAt : K.endAt) - t, count: hide, a: `💎 ${p.got || 0} / ${p.goal || 0}`, b: `🔒 ${n.j || 0} / ${(n.j || 0) + (n.h || 0)}` }; },
  look: (id, f) => (f & 8 ? 2 : 3),
  dot: (e, id) => (e.f & 8 ? { k: 'z', c: '#3f7dff', e: '#ffffff' } : { k: 'h', c: e.f & 528 ? '#9d8fc4' : e.f & 256 ? '#ff5ca8' : '#ffd23f', e: (seen.get(id) || 0) > now() ? '#ff2d55' : '#4a2380' }),
  marks(p, t) { const n = (p.n || {}).j || 0, L = [{ x: J.x, z: J.z, t: n ? String(n) : '🔒', c: pw > 0 ? '#2fbf6b' : '#2f6bea', e: '#fff', r: 1.35, p: pw / 100, blink: pw > 0 }]; for (const j of p.jw || []) if (j[3] === 0 || j[3] === 2) L.push({ x: j[0], z: j[1], c: CR.TINT[j[2]], e: '#fff', r: .8 }); for (const [x, z] of p.dens || []) L.push({ x, z, t: '⛺', c: '#ff4f7f', e: '#fff', r: 1.35 }); return { items: L }; },
  loaded: ready,
  place(p) { const on = (p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut'; K.block = on ? (p.dens || []).map(([x, z]) => [x, z, 1.9, 2.8]) : []; if (K.W) K.W.dens = on ? (p.dens || []).map(([x, z]) => ({ x, z })) : []; if (ready() && !Q.hold) Q.set(p, now(), on); },
  draw(X, p, t, T, dt) { if (!ready() || Q.hold) return; for (const [id, w] of K.E.who) { const e = K.S.map.get(id); w.jailed = !!e && !!(e.f & 512); } const live = p.phase === 'play' && p.sub !== 'tut'; Q.draw(t, T, dt, { pw: live ? pw : 0, kn, n: (p.n || {}).j || 0, side: '', labels: false, lamp: 1 }); },

  sum(p) { const s = p.sum, r = s.win === 'r'; return `<h2>${r ? '🦹 도둑 승리!' : '🚓 경찰 승리!'}</h2><p>${s.why === 'goal' ? `보석 ${s.got}개를 모두 아지트로 날랐어요` : s.why === 'all' ? '도둑을 모두 잡았어요!' : s.why === 'left' ? '도둑이 모두 나갔어요' : `시간 끝! 보석 ${s.got} / ${s.goal}개`}</p><p>${r ? `끝까지 안 잡힌 도둑 ${s.free.length}명` : `경찰 ${K.names(s.cops, 4)}`}</p><div class="t">${s.top.map((x, i) => `<div>${K.esc(K.nm(x.id))}<small>${i ? '' : '이번 판 최고 '}+${x.pt}점</small></div>`).join('')}</div>`; },
  end(r) { const rk = r.ranking || []; return { badge: '맛보기 · 경찰과 도둑', title: rk[0] ? `🚓 ${rk[0].name} 우승!` : '경찰과 도둑 끝!', ask: '🚓 선부동의 주인공은', subtitle: `${r.rounds}판 점수를 더한 순서`, ranking: rk.map(x => ({ id: x.id, name: x.name, color: x.color, av: x.av, main: `${x.score}점`, stats: [`보석 ${x.jewels}개`, `구출 ${x.saves}명`, `잡기 ${x.catches}명`] })) }; },
});
const cops = () => [...K.S.map].filter(([, e]) => e.f & 8).map(([id]) => id);
/** 감옥 장면: 카메라를 문 바깥에 세워 시계탑이 문 뒤로 보이게(가운데를 보면 시계탑이 가려져 뚫림). L = 문 앞에 있는 사람들 → 가장 가까운 문 */
const door = (L) => { let b = null; for (const q of CR.GATES) for (const e of L) { const d = Math.hypot(e.x - q.x, e.z - q.z); if (!b || d < b.d) b = { d, a: q.a }; } return b && b.d < 7 ? b.a : CR.GATES[0].a; };
const jailShot = (ms, cap, a, D = 12.5) => { const q = CR.out(a, 4.2); K.view.a = a; K.cam.want = a; return { k: 'spot', x: q.x, z: q.z, D, el: .5, hole: 2.6, ms, cap }; };
function ready() { if (Q || !K || !K.E || !K.X) return !!Q; K.E.dress(WEAR); Q = K.props = props(K.E, CR, { beam: 1, puff: (...a) => K.X && K.X.puff(...a), wall: (x, z) => K.W && K.W.wall(x, z) }); return true; }
