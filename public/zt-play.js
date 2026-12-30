// zt-play.js — 좀비 동네 학생 폰. 조작·움직임·카메라·지도·불러오기는 공용 틀(town-play.js), 여기는 좀비 규칙에 맞춘 글·소식·물건만
import { townPlay } from '/town-play.js';
const V = ZT.V, P = () => PK.phase, now = () => performance.now(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let hidden = false, pw = [], bus = null, darkAt = 0; const turnT = new Map();   // turnT = 좀비로 바뀌기 시작한 때

const K = townPlay({
  kind: 'zt', no: 12, title: '좀비 동네 (맛보기)', emoji: '🚌', goText: '흩어져라!', map: ZT, dust: '#9dff5a',
  endBig: (e) => `${e.score}점`, endLine: (e) => [e.escs && `탈출 ${e.escs}번`, e.bites && `잡기 ${e.bites}명`, e.lamps && `스위치 ${e.lamps}개`], endFirst: '동네의 주인공!',
  lobby: () => '<h3>🚌 막차를 타라!</h3><ol><li>처음 10초는 <b class="hy">누가 좀비인지</b> 그 사람 폰에만 보여요</li><li>사람: <b class="hy">스위치 앞에 가만히</b> 서서 불을 모두 켜면 막차가 와요</li><li>좀비에게 닿으면 <b class="hr">나도 좀비</b>! 환한 곳에서는 좀비가 느려요</li></ol>',
  rest: (p, pt, all) => { const s = p.sum || {}; return `<h3>${p.round}판 끝!</h3><div class="big">+${pt}점</div><p>${(s.esc || []).length ? `막차를 탄 사람 ${s.esc.length}명` : (s.stay || []).length ? `끝까지 버틴 사람 ${s.stay.length}명` : '모두 좀비가 됐어요'} · 지금까지 ${all}점</p><p>${p.round < p.rounds ? '좀비를 새로 뽑아요. 곧 다음 판!' : '이제 결과를 볼게요!'}</p>`; },

  onPhase(p, prev, t) { if (p.pw) pw = p.pw; bus = p.bus ? { d: p.bus.d, x: p.bus.x, z: p.bus.z, in: t + p.bus.in, out: t + p.bus.out, at: null } : null; if (p.phase === 'lobby' || p.phase === 'ready') { turnT.clear(); darkAt = 0; hidden = false; } },
  onRound(p, t, again) { darkAt = again ? 1 : t; turnT.clear(); if (p.sub === 'hide') setTimeout(() => { if (!K.snd('blackout')) PK.tone(110, .5, 'sawtooth', .08, 0, 38); }, 250); },
  onMe(d) { hidden = !!d.z; if (P().sub !== 'hide') return;   // 판 중간에 다시 들어옴
    K.cool(0); setTimeout(() => { if (K.me.st === 'h') PK.fx(hidden ? '쉿! 숨은 좀비' : '너는 사람!', 'gold', hidden ? '아무도 몰라요. 사람 옆에 붙어 있어요' : '누가 좀비인지 몰라요. 조심!'); }, 900); PK.buzz([60, 60, 60]); },   // 옆 사람이 진동으로 알아채지 못하게 모두 똑같이
  extra: (w) => { pw = w; },
  e(d, t) {
    const I = K.my(), human = K.me.st === 'h';
    if (d.k === 'reveal') { hidden = false; d.ids.forEach(i => change(i, t)); K.cool(0);
      if (d.ids.includes(I)) { K.me.stun = t + 1500; PK.fx('정체 공개!', 'green', '이제 사람을 잡아요'); PK.buzz([200, 60, 200]); } else { PK.fx('좀비다!', 'red', d.ids.map(K.nm).join(', ')); PK.buzz([60, 40, 200]); }
      if (!K.snd('reveal')) { PK.tone(520, .5, 'sawtooth', .08, 0, 130); PK.tone(90, .7, 'square', .07, .05, 50); } }
    if (d.k === 'bite') { change(d.id, t); K.puff(d.x, .7, d.y, '#9dff5a', 16, 2, 800, .8);
      if (d.id === I) { PK.fx('잡혔다!', 'green', `${K.nm(d.by)} 좀비에게… 나도 좀비가 돼요`); PK.buzz([120, 50, 260]); K.snd('bit') || PK.sfx('out'); PK.flash('rgba(120,230,50,.75)'); K.cool(2300); }
      else if (d.by === I) { PK.fx('잡았다!', 'gold', '+25점'); PK.buzz([40, 30, 90]); K.snd('catch') || PK.sfx('great'); }
      else if ((d.help || []).includes(I)) { PK.fx('도움!', 'blue', '+10점'); PK.sfx('good'); } else if (!K.snd('bite')) PK.tone(300, .18, 'sawtooth', .04, 0, 120); }
    if (d.k === 'sw') { const q = (P().pos || [])[d.i], mine = (d.by || []).includes(I); if (q) K.puff(q[0], 1.3, q[1], '#ffe27a', 26, 2.6, 1100, .9); if (mine && human) { PK.fx('불 켜졌다!', 'gold', '+15점'); K.snd('switch') || PK.sfx('great'); PK.buzz(60); } else { K.snd('switch') || PK.sfx('good'); if (d.next < 0) K.toast(`💡 <b>${spot(d.i)}</b> 불이 켜졌어요`, 1800); } if (d.next >= 0) setTimeout(() => K.toast(`다음 스위치가 열렸어요: <b>${ZT.SPOTS[d.next].n}</b>`), mine ? 900 : 0); }
    if (d.k === 'bus') { const n = ZT.STOPS[d.d].n; PK.fx('막차가 온다!', human ? 'gold' : 'red', human ? `${n} 정류장으로 뛰어요!` : `${n} 정류장을 막아요!`); PK.buzz([80, 40, 80]); if (!K.snd('bus')) { PK.tone(330, .28, 'square', .06); PK.tone(330, .5, 'square', .06, .36); } }
    if (d.k === 'esc') { if (d.id === I) { PK.fx('탈출 성공!', 'gold', '+60점'); K.snd('escape') || PK.sfx('win'); PK.buzz([60, 40, 60, 40, 200]); } else PK.sfx('good'); }
  },

  state: (f) => (f & 64 ? 'e' : f & 16 ? 't' : f & 8 ? 'z' : 'h'),
  speed: (p, t) => { const z = K.me.st === 'z'; return ZT.speed(z, p.sub === 'hunt' && K.endAt - t < (p.rush || 0), z && ZT.bright(p.pos || [], p.lit || [], K.me.x, K.me.z)); },
  dash: () => (K.me.st === 'z' ? { n: '덮치기', cd: V.lungeCd, side: 1 } : { n: '구르기', cd: V.rollCd }),
  look: (id, f, t) => (f & 24 && (t - (turnT.get(id) ?? -9e9)) / 1500 > .55 ? 1 : 0),

  // 길 안내: 사람은 가까운 스위치·막차, 좀비는 가까운 사람
  guide(p, t) {
    if (hidden) return null; const lit = p.lit || [], pos = p.pos || [];
    if (K.me.st === 'z') return [...K.S.map].filter(([id, e]) => !(e.f & 88) && id !== K.my()).map(([id, e]) => ({ key: id, x: e.x, z: e.z, n: K.nm(id), c: '#ff5f8c', move: 1 }));
    if (K.me.st !== 'h') return null; if (bus) return [{ key: 'bus' + bus.d, x: bus.x, z: bus.z, n: ZT.STOPS[bus.d].n, c: '#4dff9a', near: V.busR }];
    const mine = [...PK.roster.keys()].indexOf(K.my()) % (pos.length || 1);   // 숨는 10초에는 사람마다 다른 스위치로 안내해 흩어지게
    return pos.map((q, i) => ({ key: 's' + i, i, x: q[0], z: q[1], n: spot(i), c: '#ffd23f', near: V.swR, bias: p.sub === 'hide' && i === mine ? -999 : 0 })).filter(q => !lit[q.i]);
  },
  hud(p, t) {
    const me = K.me, z = me.st === 'z' || me.st === 't', hide = p.sub === 'hide', lit = p.lit || [], n = lit.filter(Boolean).length, g = K.guide; let near = 99, s; for (const [id, e] of K.S.map) if (id !== K.my() && e.f & 8) near = Math.min(near, Math.hypot(e.x - me.x, e.z - me.z));
    const on = !hide && !bus && me.st === 'h' ? (p.pos || []).findIndex((q, i) => !lit[i] && Math.hypot(q[0] - me.x, q[1] - me.z) < V.swR) : -1, ago = g && Number.isFinite(g.d) ? ' ' + K.ago(g.d) : '';
    if (hide) s = hidden ? '너는 <b>숨은 좀비</b>! 사람 옆에 붙어요' : '이 중에 <b>숨은 좀비</b>가 있어요. 흩어져요!';
    else if (me.st === 'e') s = `막차를 탔어요! ${K.watch ? `<b>${PK.esc(K.nm(K.watch))}</b> 응원 중` : ''}`; else if (me.st === 't') s = '몸이 이상해요…';
    else if (bus) s = z ? `<b>${ZT.STOPS[bus.d].n}</b> 정류장을 막아요!` : t < bus.in ? `막차가 와요! <b>${ZT.STOPS[bus.d].n}</b>${ago}` : `어서 타요! <b>${Math.max(0, Math.ceil((bus.out - t) / 1000))}초</b> 뒤 떠나요`;
    else if (me.st === 'z' && ZT.bright(p.pos || [], lit, me.x, me.z)) s = '<b>환한 곳</b>에서는 느려져요. 어두운 길로!'; else if (z) s = g ? `가까운 사람 <b>${PK.esc(g.n)}</b>${ago}` : '사람을 찾아요';
    else if (on >= 0) s = me.v > .3 ? '<b>가만히 서면</b> 스위치가 켜져요' : `스위치 켜는 중 <b>${pw[on] || 0}%</b>`; else s = g ? `스위치 찾기: <b>${g.n}</b>${ago}` : '<b>스위치</b>를 모두 켜면 막차가 와요';
    return { role: me.st === 'e' ? '🚌 탈출!' : me.st === 't' ? '변하는 중' : z ? '🧟 좀비' : hidden ? '🤫 숨은 좀비' : '🏃 사람', side: z, icons: Array.from({ length: p.swN || 0 }, (_, i) => +(i < n)), say: s, left: (hide ? K.goAt : K.endAt) - t, count: hide, danger: !hide && me.st === 'h' ? (9.5 - near) / 7.5 : 0 };
  },
  marks: (p) => ({ bus, sw: (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })) }),
  dark: (p, t) => K.blink(darkAt, t) * (.92 - .42 * (p.swN ? (p.lit || []).filter(Boolean).length / p.swN : 0)),   // 정전: 스위치를 켤수록 밝아짐
  place(p, X) { if (!X) return; const s = JSON.stringify((p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut' ? p.pos || [] : []); if (s !== this.sw) { this.sw = s; X.switches(JSON.parse(s)); } },
  draw(X, p, t, T, dt) { const on = p.phase === 'play' && p.sub !== 'tut'; if (bus && !bus.at && K.M) bus.at = ZT.busAt(K.M, ZT.STOPS[bus.d]); X.power(p.lit || [], pw, T, dt, on && (p.sub === 'hunt' || !hidden), V.swR, V.lightR); X.bus(bus && bus.at ? bus : null, bus ? clamp(1 - (bus.in - t) / 4600, 0, 1) : 0, bus ? clamp((t - bus.out) / 1800, 0, 1) : 0, T, V.busR); },
});
const spot = (i) => (ZT.SPOTS[(P().sw || [])[i]] || {}).n || '스위치', change = (id, t) => { turnT.set(id, t); K.fx(id, 'turn', 1500); };
