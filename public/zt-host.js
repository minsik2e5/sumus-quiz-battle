// zt-host.js — 좀비 동네 선생님 화면. 중계 카메라·전체 지도·불러오기는 공용 틀(town-host.js), 3D 물건은 zt-things.js, 여기는 좀비 규칙에 맞춘 글·소식·장면만
// 서버가 공개 전에는 좀비 표시를 안 보내므로, 자리와 표시만 보고 고르는 중계 카메라로도 숨은 좀비가 새지 않음
import { townHost } from '/town-host.js';
import { ztThings } from '/zt-things.js';
const V = ZT.V, F = ZT.F, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let pw = [], bus = null, busSeen = 0, sent = null, darkAt = 0, dk = -1, things = null, crowned = '', nearAt = 0; const turnT = new Map();
const isH = (f) => !(f & 88), litN = (p) => (p.lit || []).filter(Boolean).length, king = () => { for (const [id, q] of HK.roster) if (q.king) return id; return ''; }, wave = (...a) => things && things.wave(...a);
const AW = [['bite', '🧟 잡기왕', '명'], ['lamp', '💡 스위치왕', '개'], ['near', '💨 아슬아슬왕', '번'], ['cure', '🧪 구조왕', '명']];

// 예전(1분 30초·2분)으로 적혀 있던 설정은 새 기본(3분)으로
try { const k = 'sumus-zt:cfg', c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && ![150, 180, 210].includes(+c.time)) { c.time = 180; localStorage.setItem(k, JSON.stringify(c)); } } catch (e) { }

const K = townHost({
  kind: 'zt', no: 12, title: '좀비 동네 (맛보기)', emoji: '🚌', cfgKey: 'sumus-zt:cfg', defaults: { time: 180, rounds: 2 }, map: ZT,
  settings: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[150, '2분 30초'], [180, '3분'], [210, '3분 30초']] }],
  summary: (c) => `${c.rounds}판 · ${mmss(c.time)}`,
  how: '① 처음 10초는 <b>누가 좀비인지</b> 그 사람 폰에만 보여요<br>② 사람은 <b>스위치 앞에 가만히</b> 서서 불을 켜요. 다 켜면 막차! 타면 탈출!<br>③ 좀비에게 닿으면 <b>나도 좀비</b>. 환한 곳에서는 좀비가 느려요<br>④ <b>해독제</b>를 주우면 좀비 친구를 되돌리고, <b>음료</b>는 잠깐 빨라져요',
  startLabel: '좀비 동네 시작!', goText: '흩어져라!',

  loaded() { things = ztThings(K.E, V, { big: 1.3, tag: [.058, .7, 2.4] }); if (K.X) K.X.bus = (b, u, go) => { sent = [b, u, go]; }; },   // 큰 장면(town-show.js)이 떠나보내는 막차도 여기 버스로
  onPhase(p, prev, t) {
    if (p.pw) pw = p.pw; bus = p.bus ? { d: p.bus.d, x: p.bus.x, z: p.bus.z, in: t + p.bus.in, out: t + p.bus.out, at: null } : null; if (!bus) busSeen = 0; if (p.phase === 'lobby' || p.phase === 'ready') { turnT.clear(); darkAt = 0; dk = -1; crowned = ''; }
    if (p.phase === 'play' && p.sub === 'hunt' && !bus && !(p.lit || []).some(Boolean) && prev !== 'break') K.tip(`사람은 <b>스위치 앞에 가만히</b> 서서 불 <b>${p.swN}개</b>를 켜요. 좀비는 닿으면 잡아요!`, 9000);
  },
  onRound(p, t, again) { darkAt = again ? 1 : t; dk = -1; crowned = ''; turnT.clear(); if (p.sub !== 'hide') return; K.tip('정전이에요! 이 중에 <b>숨은 좀비</b>가 있어요. 10초 뒤에 드러나요'); if (!K.snd('blackout')) HK.tone(110, .7, 'sawtooth', .13, .2, 36); setTimeout(() => HK.banner(`<small>${p.round}판</small>좀비는 누구?`, { cls: 'mid', ms: 1700 }), 700); },
  extra: (w) => { pw = w; },
  e(d, t) {
    const nm = (id) => K.esc(K.nm(id));
    if (d.k === 'reveal') { d.ids.forEach(i => change(i, t)); K.shake(); K.cut({ k: 'look', id: d.ids[0], ms: 2600, cap: `<u>${nm(d.ids[0])}</u>` }); HK.banner(`<small>좀비는 바로</small>${K.names(d.ids)}!`, { cls: 'mid', ms: 2300, color: '#c8ff8a' }); if (!K.snd('reveal')) { HK.tone(520, .6, 'sawtooth', .14, 0, 110); HK.tone(82, .9, 'square', .12, .05, 44); HK.noise(.7, 'lowpass', 1600, 200, .2); } }
    if (d.k === 'bite') { change(d.id, t); K.puff(d.x, .7, d.y, '#9dff5a', 20, 2.4, 900, 1); wave(d.x, d.y, '#9dff5a', 4, 650); K.feed(`🧟 <b>${nm(d.by)}</b> → ${nm(d.id)}`); if (!K.snd('bite')) { HK.tone(300, .22, 'sawtooth', .1, 0, 90); HK.noise(.18, 'lowpass', 1400, 300, .16); } if (K.cam.id === d.id || K.cam.by === d.by || !K.near(3)) K.cut({ k: 'look', id: d.id, ms: 1900, cap: `<u>${nm(d.id)}</u>` }); }
    if (d.k === 'last') { HK.banner(`<small>마지막 한 명</small>${nm(d.id)}`, { cls: 'mid', ms: 2000, color: '#ffe15a' }); K.snd('last') || HK.sfx('drum'); K.tip(`⭐ <b>${nm(d.id)}</b> 혼자 남았어요! 조금 빨라지고 모두의 지도에 보여요`, 6000); K.cut({ k: 'look', id: d.id, ms: 2600, D: 9, cap: `⭐ <b>${nm(d.id)}</b>` }); }
    if (d.k === 'sw') { const q = (HK.phase.pos || [])[d.i]; if (q) { K.puff(q[0], 1.4, q[1], '#ffe27a', 34, 3, 1200, 1.1); wave(q[0], q[1], '#ffe27a', V.lightR, 1500); if (!K.near(2.6)) K.cut({ k: 'spot', x: q[0], z: q[1], ms: 2600, D: 17 }); } K.feed(`💡 ${d.n}번째 불 · ${K.names(d.by, 2)}`); K.snd('switch') || HK.sfx('ding'); if (d.left > 0) K.tip(`💡 이제 <b>${d.left}개</b>만 더 켜면 막차!${d.next >= 0 ? ` 다음 스위치: <b>${ZT.SPOTS[d.next].n}</b>` : ''}`, 4600); }
    if (d.k === 'need' && d.left > 0) K.feed(`💡 사람이 줄어 이제 <u>${d.left}개</u>만 더`);
    if (d.k === 'hungry') { K.feed('😋 <b>배고픈 좀비!</b> 조금 빨라졌어요'); K.snd('groan') || HK.tone(120, .5, 'sawtooth', .1, 0, 60); }
    if (d.k === 'rush') { HK.banner('<small>마지막</small>30초!', { cls: 'mid', ms: 1700, color: '#ff9db0' }); K.shake(); K.snd('ready') || HK.sfx('drum'); K.tip('좀비도 빨라지고 <b>스위치도 빨리</b> 켜져요!', 6000); }
    if (d.k === 'bus') { HK.banner('<small>불이 모두 켜졌어요!</small>🚌 막차가 와요', { cls: 'mid', ms: 2400, color: '#ffe15a' }); if (!K.snd('bus')) { HK.tone(330, .3, 'square', .1); HK.tone(330, .6, 'square', .1, .38); } K.tip(`🚌 <b>${ZT.STOPS[d.d].n}</b> 정류장으로! 좀비는 막아요`); }
    if (d.k === 'esc') { K.feed(`🚌 <u>${nm(d.id)}</u> ${d.close ? '아슬아슬하게 ' : ''}탈출!`); K.snd('escape') || HK.sfx('level'); }
    if (d.k === 'item' && d.it === 'cure') { const s = ZT.PLACES[d.at], q = (HK.phase.items || []).find(o => o[0] === d.i) || (s && [0, 0, s.x, s.z]); K.tip(`🧪 <b>해독제</b>가 나타났어요${s ? `: <b>${s.n}</b>` : ''}! 좀비 친구 한 명을 되돌릴 수 있어요`, 5200); if (q && !K.near(4)) K.cut({ k: 'spot', x: q[2], z: q[3], ms: 2400, D: 9, cap: '🧪 해독제' }); K.snd('hint') || HK.sfx('ding'); }
    if (d.k === 'got' && d.it === 'cure') { K.feed(`🧪 <u>${nm(d.id)}</u> 해독제를 들었어요`); K.snd('star') || HK.sfx('ding'); }
    if (d.k === 'cola') { const e = K.S.map.get(d.id); if (e) K.puff(e.x, .6, e.z, '#7fd8ff', 14, 2, 700, .8); K.feed(`🥤 <u>${nm(d.id)}</u> 슝!`); }
    if (d.k === 'drop') K.feed('🧪 해독제가 떨어졌어요!');
    if (d.k === 'cure') { turnT.delete(d.id); K.fx(d.id, 'turn', 900); K.puff(d.x, .8, d.y, '#ff9ccb', 40, 3, 1100, 1.2); wave(d.x, d.y, '#ff8cc4', 6, 1000); K.cut({ k: 'look', id: d.id, ms: 2600, cap: `🧪 <b>${nm(d.by)}</b> → <b>${nm(d.id)}</b> 다시 사람!` }); HK.banner(`<small>${nm(d.by)} 덕분에</small>${nm(d.id)} 다시 사람!`, { cls: 'mid', ms: 1900, color: '#ffb8da' }); K.snd('great') || HK.sfx('level'); }
    if (d.k === 'near') { const on = K.cam.id === d.id; if (on || t > nearAt) { nearAt = t + 2500; K.feed(`💨 <u>${nm(d.id)}</u> 아슬아슬! +3`); } if (on) K.snd('swish') || HK.noise(.22, 'bandpass', 700, 2600, .12); }
  },

  /** 먼저 비출 장면: 막차가 오면 정류장(바로 앞 추격이 없을 때) → 마지막 한 명 → 해독제를 든 사람이 좀비에게 다가갈 때 → 아무도 없으면 안 켜진 스위치. b = 가장 가까운 추격 */
  shots(p, t, A, B, want, b) {
    if (bus && t > bus.in - 3800) {   // 도착할 때와 떠나기 직전에는 하던 추격을 끊고라도 정류장을 한 번씩 꼭 비춤
      const part = t > bus.out - 4500 ? 2 : 1, now = busSeen < part; if (now) busSeen = part;
      if (now || (want && !(b && b.d < 2.2))) return { k: 'spot', id: 'bus' + part, now, x: bus.x, z: bus.z, D: 15, el: .66, hole: 4, ms: 5200, cap: `🚌 <b>${ZT.STOPS[bus.d].n}</b> 정류장` };
    }
    if (!want) return null; const last = (id, x, z) => { let q = null; for (const o of B) { const d = Math.hypot(o.x - x, o.z - z); if (!q || d < q.d) q = { d, id: o.id }; } return q; };
    for (const h of A) if (h.id === p.last || h.f & F.CURE) { const q = last(h.id, h.x, h.z); if (h.id === p.last || (q && q.d < 11 && !(b && b.d < 2.5))) return { k: 'chase', id: h.id, by: q && q.id, ms: 4200, cap: q && q.d < 9 ? '' : h.id === p.last ? `⭐ 마지막 한 명 <b>${K.esc(K.nm(h.id))}</b>` : `🧪 해독제를 든 <b>${K.esc(K.nm(h.id))}</b>` }; }
    if (A.length) return null; const i = (p.pos || []).findIndex((q, k) => !(p.lit || [])[k]); return i < 0 ? null : { k: 'spot', x: p.pos[i][0], z: p.pos[i][1], ms: 3000 };
  },
  work: (id) => `💡 <b>${K.esc(K.nm(id))}</b> 스위치 켜는 중`,
  top(p, t) { let h = 0, z = 0; for (const e of K.S.map.values()) if (!(e.f & 64)) e.f & 24 ? z++ : h++; const hide = p.sub === 'hide', k = litN(p), here = bus && t > bus.in, left = (hide ? K.goAt : K.endAt) - t; return { left, count: hide || here, warn: hide || !!bus || left < (p.rush || 0), a: `사람 ${h}`, b: hide ? '좀비 ?' : `좀비 ${z}`, icons: Array.from({ length: p.swN || 0 }, (_, i) => i < k) }; },
  look: (id, f, t) => (f & 24 && (t - (turnT.get(id) ?? -9e9)) / 1500 > .55 ? 1 : 0),
  dot: (e, id) => (id === HK.phase.last ? { c: '#ffd23f', e: '#7a4a00' } : e.f & F.CURE ? { c: '#ff9ccb', e: '#b3125f' } : e.f & 8 && id === king() ? { c: '#ffd23f', e: '#1c4a08' } : null),
  marks(p) {
    const L = (p.items || []).map(([, k, x, z]) => (k === 'cure' ? { x, z, t: '+', c: '#ff5fa5', e: '#ffffff', r: 1.15, blink: 1 } : { x, z, t: '»', c: '#2f9df5', e: '#ffffff', r: .85 })), l = p.last && K.S.map.get(p.last); if (l) L.push({ x: l.x, z: l.z, t: '!', c: '#ffd23f', e: '#7a4a00', r: 1.1, blink: 1 });
    return { bus, sw: (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })), items: L };
  },
  // 불을 켤수록 동네가 밝아지고, 막차가 오면 온 동네에 불이 돌아옴
  dark(p, t) { const q = bus ? .16 : .84 - .48 * (p.swN ? litN(p) / p.swN : 0); dk = dk < 0 ? q : dk + (q - dk) * .02; return clamp(K.blink(darkAt, t) * dk + (p.sub === 'hunt' && !bus && K.endAt - t < (p.rush || 0) ? .035 * Math.sin(t / 260) : 0), 0, .95); },
  draw(X, p, t, T, dt, view) {
    const on = (p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut', k = king(); if (bus && !bus.at) bus.at = ZT.busAt(K.M, ZT.STOPS[bus.d]);
    if (k && k !== crowned && p.phase === 'play' && p.sub === 'hunt') { if (!crowned) K.feed(`👑 <b>왕좀비 ${K.esc(K.nm(k))}</b> 등장!`); crowned = k; if (!K.near(3)) K.cut({ k: 'look', id: k, ms: 2400, cap: `👑 왕좀비 <u>${K.esc(K.nm(k))}</u>` }); }
    K.block = on ? (p.pos || []).map(q => [q[0], q[1], 1.25, 2.9]) : [];
    if (things) things.draw({ pos: p.pos || [], lit: p.lit || [], pw, items: p.items, W: K.W, eye: view, map: K.S.map, last: p.last, king: k, name: K.nm, my: '', T, dt, sw: on, live: p.phase === 'play' && on, bus: sent || (bus && [bus, clamp(1 - (bus.in - t) / 4600, 0, 1), clamp((t - bus.out) / 1800, 0, 1)]) }); sent = null;
    for (const e of K.S.map.values()) if (e.f & F.FAST && Math.random() < dt * 22) K.puff(e.x, .15, e.z, '#7fd8ff', 1, .6, 420, .7);
  },

  sum(p) {
    const s = p.sum, b = s.best || {}, L = AW.filter(([k]) => b[k]);
    return `<h2>${s.esc.length ? `🚌 ${s.esc.length}명 막차 탈출!` : s.stay.length ? `🏃 ${s.stay.length}명이 버텼어요!` : '🧟 모두 좀비가 됐어요!'}</h2><p>${s.esc.length ? K.names(s.esc) + (s.stay.length ? ` · 버틴 사람 ${s.stay.length}명` : '') : s.stay.length ? K.names(s.stay) : `첫 좀비 ${K.names(s.first)}`}</p>
    ${L.length ? `<div class="t aw">${L.map(([k, n, u]) => `<div><i>${n}</i>${K.esc(K.nm(b[k][0]))}<small>${b[k][1]}${u}</small></div>`).join('')}</div>` : ''}
    <div class="t">${s.top.map((x, i) => `<div>${K.esc(K.nm(x.id))}<small>${i ? '' : '이번 판 최고 '}+${x.pt}점</small></div>`).join('')}</div>${s.king && p.round < p.rounds ? `<p class="kg">👑 다음 판에 좀비가 되면 <b>왕좀비</b>: ${K.esc(K.nm(s.king))}</p>` : ''}`;
  },
  end(r) { const rk = r.ranking || []; return { badge: '맛보기 · 좀비 동네', title: rk[0] ? `🧟 ${rk[0].name} 우승!` : '좀비 동네 끝!', ask: '🧟 좀비 동네의 주인공은', subtitle: `${r.rounds}판 점수를 더한 순서`, ranking: rk.map(x => ({ id: x.id, name: x.name, color: x.color, av: x.av, main: `${x.score}점`, stats: [`탈출 ${x.escs}번`, `잡기 ${x.bites}명`, `스위치 ${x.lamps}개`, ...(x.cures ? [`구조 ${x.cures}명`] : [])] })) }; },
});
const change = (id, t) => { turnT.set(id, t); K.fx(id, 'turn', 1500); };
