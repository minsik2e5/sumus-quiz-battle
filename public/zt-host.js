// zt-host.js — 좀비 동네 선생님 화면. 중계 카메라·전체 지도·불러오기는 공용 틀(town-host.js), 여기는 좀비 규칙에 맞춘 글·소식·장면만
// 서버가 공개 전에는 좀비 표시를 안 보내므로, 자리와 표시만 보고 고르는 중계 카메라로도 숨은 좀비가 새지 않음
import { townHost } from '/town-host.js';
const V = ZT.V, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let pw = [], bus = null, darkAt = 0; const turnT = new Map();

const K = townHost({
  kind: 'zt', no: 12, title: '좀비 동네 (맛보기)', emoji: '🚌', cfgKey: 'sumus-zt:cfg', defaults: { time: 120, rounds: 2 }, map: ZT,
  settings: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[90, '1분 30초'], [120, '2분'], [150, '2분 30초']] }],
  summary: (c) => `${c.rounds}판 · ${mmss(c.time)}`,
  how: '① 처음 10초는 <b>누가 좀비인지</b> 그 사람 폰에만 보여요<br>② 사람은 정전된 동네의 <b>스위치를 모두</b> 켜면 막차가 와요. 타면 탈출!<br>③ 좀비에게 닿으면 <b>나도 좀비</b>. 환한 곳에서는 좀비가 느려요',
  startLabel: '좀비 동네 시작!', goText: '흩어져라!',

  onPhase(p, prev, t) {
    if (p.pw) pw = p.pw; bus = p.bus ? { d: p.bus.d, x: p.bus.x, z: p.bus.z, in: t + p.bus.in, out: t + p.bus.out, at: null } : null; if (p.phase === 'lobby' || p.phase === 'ready') { turnT.clear(); darkAt = 0; }
    if (p.phase === 'play' && p.sub === 'hunt' && !bus && !(p.lit || []).some(Boolean)) K.tip('사람은 <b>스위치 앞에 가만히</b> 서서 불을 켜요. 좀비는 닿으면 잡아요!', 9000);
  },
  onRound(p, t, again) { darkAt = again ? 1 : t; turnT.clear(); if (p.sub !== 'hide') return; K.tip('정전이에요! 이 중에 <b>숨은 좀비</b>가 있어요. 10초 뒤에 드러나요'); if (!K.snd('blackout')) HK.tone(110, .7, 'sawtooth', .13, .2, 36); setTimeout(() => HK.banner(`<small>${p.round}판</small>좀비는 누구?`, { cls: 'mid', ms: 1700 }), 700); },
  extra: (w) => { pw = w; },
  e(d, t) {
    if (d.k === 'reveal') { d.ids.forEach(i => change(i, t)); K.shake(); K.cut({ k: 'look', id: d.ids[0], ms: 2600, cap: `<u>${K.esc(K.nm(d.ids[0]))}</u>` }); HK.banner(`<small>좀비는 바로</small>${K.names(d.ids)}!`, { cls: 'mid', ms: 2300, color: '#c8ff8a' }); if (!K.snd('reveal')) { HK.tone(520, .6, 'sawtooth', .14, 0, 110); HK.tone(82, .9, 'square', .12, .05, 44); HK.noise(.7, 'lowpass', 1600, 200, .2); } }
    if (d.k === 'bite') { change(d.id, t); K.puff(d.x, .7, d.y, '#9dff5a', 20, 2.4, 900, 1); K.feed(`🧟 <b>${K.esc(K.nm(d.by))}</b> → ${K.esc(K.nm(d.id))}`); if (!K.snd('bite')) { HK.tone(300, .22, 'sawtooth', .1, 0, 90); HK.noise(.18, 'lowpass', 1400, 300, .16); } if (K.cam.id === d.id || K.cam.by === d.by || !K.near(3)) K.cut({ k: 'look', id: d.id, ms: 1900, cap: `<u>${K.esc(K.nm(d.id))}</u>` });
      if (d.left === 1) { const l = [...K.S.map].find(([i, e]) => i !== d.id && !(e.f & 88)); HK.banner(`<small>마지막 한 명</small>${l ? K.esc(K.nm(l[0])) : ''}`, { cls: 'mid', ms: 1800 }); K.snd('last') || HK.sfx('drum'); } }
    if (d.k === 'sw') { const q = (HK.phase.pos || [])[d.i]; if (q) { K.puff(q[0], 1.4, q[1], '#ffe27a', 34, 3, 1200, 1.1); if (!K.near(2.6)) K.cut({ k: 'spot', x: q[0], z: q[1], ms: 2600 }); } K.feed(`💡 ${d.n}번째 불 · ${K.names(d.by, 2)}`); K.snd('switch') || HK.sfx('ding'); if (d.next >= 0) K.tip(`다음 스위치: <b>${ZT.SPOTS[d.next].n}</b>`, 4200); }
    if (d.k === 'bus') { HK.banner('<small>불이 모두 켜졌어요!</small>🚌 막차가 와요', { cls: 'mid', ms: 2400, color: '#ffe15a' }); if (!K.snd('bus')) { HK.tone(330, .3, 'square', .1); HK.tone(330, .6, 'square', .1, .38); } K.tip(`🚌 <b>${ZT.STOPS[d.d].n}</b> 정류장으로! 좀비는 막아요`); }
    if (d.k === 'esc') { K.feed(`🚌 <u>${K.esc(K.nm(d.id))}</u> 탈출!`); K.snd('escape') || HK.sfx('level'); }
  },

  /** 먼저 비출 장면: 막차가 오면 정류장(바로 앞 추격이 없을 때), 아무도 없으면 안 켜진 스위치. b = 가장 가까운 추격 */
  shots(p, t, A, B, want, b) {
    if (!want) return null; if (bus && t > bus.in - 3800 && !(b && b.d < 2.2)) return { k: 'spot', x: bus.x, z: bus.z, D: 15, el: .66, hole: 4, ms: 5200, cap: `🚌 <b>${ZT.STOPS[bus.d].n}</b> 정류장` };
    if (A.length) return null; const i = (p.pos || []).findIndex((q, k) => !(p.lit || [])[k]); return i < 0 ? null : { k: 'spot', x: p.pos[i][0], z: p.pos[i][1], ms: 3000 };
  },
  work: (id) => `💡 <b>${K.esc(K.nm(id))}</b> 스위치 켜는 중`,
  top(p, t) { let h = 0, z = 0; for (const e of K.S.map.values()) if (!(e.f & 64)) e.f & 24 ? z++ : h++; const hide = p.sub === 'hide', k = (p.lit || []).filter(Boolean).length; return { left: (hide ? K.goAt : K.endAt) - t, count: hide, a: `사람 ${h}`, b: hide ? '좀비 ?' : `좀비 ${z}`, icons: Array.from({ length: p.swN || 0 }, (_, i) => i < k) }; },
  look: (id, f, t) => (f & 24 && (t - (turnT.get(id) ?? -9e9)) / 1500 > .55 ? 1 : 0),
  marks: (p) => ({ bus, sw: (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })) }),
  dark: (p, t) => K.blink(darkAt, t) * (.84 - .42 * (p.swN ? (p.lit || []).filter(Boolean).length / p.swN : 0)),
  place(p, X) { const s = JSON.stringify((p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut' ? p.pos || [] : []); if (s !== this.sw) { this.sw = s; X.switches(JSON.parse(s)); } },
  draw(X, p, t, T, dt) { if (bus && !bus.at) bus.at = ZT.busAt(K.M, ZT.STOPS[bus.d]); X.power(p.lit || [], pw, T, dt, p.phase === 'play' && p.sub !== 'tut', V.swR, V.lightR); X.bus(bus, bus ? clamp(1 - (bus.in - t) / 4600, 0, 1) : 0, bus ? clamp((t - bus.out) / 1800, 0, 1) : 0, T, V.busR); },

  sum(p) { const s = p.sum; return `<h2>${s.esc.length ? `🚌 ${s.esc.length}명 막차 탈출!` : s.stay.length ? `🏃 ${s.stay.length}명이 버텼어요!` : '🧟 모두 좀비가 됐어요!'}</h2><p>${s.esc.length ? K.names(s.esc) : s.stay.length ? K.names(s.stay) : `첫 좀비 ${K.names(s.first)}`}</p><div class="t">${s.top.map((x, i) => `<div>${K.esc(K.nm(x.id))}<small>${i ? '' : '이번 판 최고 '}+${x.pt}점</small></div>`).join('')}</div>`; },
  end(r) { const rk = r.ranking || []; return { badge: '맛보기 · 좀비 동네', title: rk[0] ? `🧟 ${rk[0].name} 우승!` : '좀비 동네 끝!', ask: '🧟 좀비 동네의 주인공은', subtitle: `${r.rounds}판 점수를 더한 순서`, ranking: rk.map(x => ({ id: x.id, name: x.name, color: x.color, av: x.av, main: `${x.score}점`, stats: [`탈출 ${x.escs}번`, `잡기 ${x.bites}명`, `스위치 ${x.lamps}개`] })) }; },
});
const change = (id, t) => { turnT.set(id, t); K.fx(id, 'turn', 1500); };
