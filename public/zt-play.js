// zt-play.js — 좀비 동네 학생 폰. 조작·움직임·카메라·지도·불러오기는 공용 틀(town-play.js), 3D 물건은 zt-things.js, 여기는 좀비 규칙에 맞춘 글·소식만
import { townPlay } from '/town-play.js';
import { ztThings } from '/zt-things.js';
TOWN.world = ZT.world;   // 공용 틀이 스위치 전기함에 부딪히는 지도를 쓰게
const V = ZT.V, F = ZT.F, P = () => PK.phase, now = () => performance.now(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), esc = PK.esc;
let hidden = false, moveAt = 0, pw = [], bus = null, darkAt = 0, dk = -1, things = null, tally = { at: 0, z: 0, h: 0 }; const turnT = new Map();   // turnT = 좀비로 바뀌기 시작한 때 · tally = 지금 좀비와 사람 수(좀비 빠르기에 씀)
const isH = (f) => !(f & 88), litN = (p) => (p.lit || []).filter(Boolean).length, king = () => { for (const [id, q] of PK.roster) if (q.king) return id; return ''; };
const count = (t) => { if (t > tally.at) { let z = 0, h = 0; for (const e of K.S.map.values()) if (e.f & 8) z++; else if (isH(e.f)) h++; tally = { at: t + 250, z, h }; } return tally; };
/** 해독제가 닿는 가장 가까운 좀비 친구 */
const sick = () => { let b = null, d = V.cureR - .15; const m = K.me; for (const [id, e] of K.S.map) if (e.f & 24 && id !== K.my()) { const q = Math.hypot(e.x - m.x, e.z - m.z); if (q < d && K.W.line(m.x, m.z, e.x, e.z)) { d = q; b = id; } } return b; };
const spot = (i) => (ZT.SPOTS[(P().sw || [])[i]] || {}).n || '스위치', change = (id, t) => { turnT.set(id, t); K.fx(id, 'turn', 1500); }, rushing = (p, t) => p.sub === 'hunt' && K.endAt - t < (p.rush || 0);
/** 놀이를 가리지 않는 작은 한마디(점수·빗나감): 아래쪽에서 떠오름 */
function pop(html, cls = '') { const e = document.createElement('div'); e.className = 'ztp ' + cls; e.innerHTML = html; const o = K.$('#over'); o.querySelectorAll('.ztp').forEach(x => x.remove()); o.append(e); setTimeout(() => e.remove(), 1300); }
const AW = [['bite', '🧟 잡기왕', '명'], ['lamp', '💡 스위치왕', '개'], ['near', '💨 아슬아슬왕', '번'], ['cure', '🧪 구조왕', '명']];

/** 숨은 좀비인지 사람인지 (한 판에 한 번). 진동은 모두 똑같이: 옆 사람이 알아채지 못하게 */
let told = 0;
function card() { const t = now(); if (t - told < 6000) return; told = t; K.cool(0); PK.buzz([60, 60, 60]); setTimeout(() => { if (K.me.st === 'h' && P().sub === 'hide') K.card(hidden ? { role: 'hidden', title: '쉿! 숨은 좀비', sub: '아무도 몰라요. 사람 옆에 붙어 있어요' } : { role: 'human', title: '너는 사람!', sub: '누가 좀비인지 몰라요. 조심!' }); }, 700); }

const K = townPlay({
  kind: 'zt', no: 12, title: '좀비 동네 (맛보기)', emoji: '🚌', goText: '흩어져라!', map: ZT, dust: '#9dff5a',
  endBig: (e) => `${e.score}점`, endLine: (e) => [e.escs && `탈출 ${e.escs}번`, e.bites && `잡기 ${e.bites}명`, e.lamps && `스위치 ${e.lamps}개`, e.cures && `구조 ${e.cures}명`, e.nears && `아슬아슬 ${e.nears}번`], endFirst: '동네의 주인공!',
  lobby: () => '<h3>🚌 막차를 타라!</h3><ol><li>처음 10초는 <b class="hy">누가 좀비인지</b> 그 사람 폰에만 보여요</li><li>사람: <b class="hy">스위치 앞에 가만히</b> 서서 불을 켜면 막차가 와요</li><li>좀비에게 닿으면 <b class="hr">나도 좀비</b>! 환한 곳에서는 좀비가 느려요</li><li><b class="hg">해독제</b>를 주우면 좀비 친구를 되돌려요</li></ol>',
  won(p) { const s = p.sum || {}, me = K.my(), out = [...(s.esc || []), ...(s.stay || [])]; return out.length ? out.includes(me) : K.me.st === 'z'; },   // 사람: 탈출하거나 버틴 사람 · 좀비: 아무도 못 빠져나가면 이김
  rest(p, pt, all) {
    const s = p.sum || {}, b = s.best || {}, me = K.my(), n = (s.esc || []).length, m = (s.stay || []).length, L = AW.filter(([k]) => b[k]).map(([k, n, u]) => `<span class="${b[k][0] === me ? 'mine' : ''}">${n} <b>${esc(K.nm(b[k][0]))}</b> ${b[k][1]}${u}</span>`);
    return `<h3>${p.round}판 끝!</h3><div class="big">+${pt}점</div><p>${n ? `막차를 탄 사람 ${n}명` : m ? `끝까지 버틴 사람 ${m}명` : '모두 좀비가 됐어요'} · 지금까지 ${all}점</p>${L.length ? `<div class="aw">${L.join('')}</div>` : ''}<p>${p.round < p.rounds ? s.king ? s.king === me ? '다음 판에 좀비가 되면 <b class="hr">왕좀비</b>!' : `다음 판에 좀비가 되면 왕좀비: <b>${esc(K.nm(s.king))}</b>` : '좀비를 새로 뽑아요. 곧 다음 판!' : '이제 결과를 볼게요!'}</p>`;
  },

  loaded() { if (K.E) things = ztThings(K.E, V); },
  onPhase(p, prev, t) { if (p.pw) pw = p.pw; bus = p.bus ? { d: p.bus.d, x: p.bus.x, z: p.bus.z, in: t + p.bus.in, out: t + p.bus.out, at: null } : null; if (p.phase === 'lobby' || p.phase === 'ready') { turnT.clear(); darkAt = 0; dk = -1; hidden = false; } },
  onRound(p, t, again) { darkAt = again ? 1 : t; dk = -1; turnT.clear(); if (p.sub === 'hide') card(); if (p.sub === 'hide') setTimeout(() => { if (!K.snd('blackout')) PK.tone(110, .5, 'sawtooth', .08, 0, 38); }, 250); },
  /** 내 역할은 판 소식보다 먼저 오므로 기억만 해 두고, 숨는 때가 시작되면 카드로 알림. 숨는 중에 다시 들어온 폰은 바로 */
  onMe(d) { hidden = !!d.z; if (P().sub === 'hide') card(); },
  extra: (w) => { pw = w; },
  e(d, t) {
    const I = K.my(), human = K.me.st === 'h', mine = d.id === I, nm = (id) => `<b>${esc(K.nm(id))}</b>`, wave = (...a) => things && things.wave(...a);
    if (d.k === 'reveal') { hidden = false; d.ids.forEach(i => change(i, t)); K.cool(0);
      if (d.ids.includes(I)) { K.me.stun = t + 1500; K.card({ role: 'zombie', side: 1, cls: 'green', title: '정체 공개!', sub: '이제 사람을 잡아요' }); PK.buzz([200, 60, 200]); setTimeout(() => { if (king() === I) K.hint('king'); }, 4200); } else { PK.fx('좀비다!', 'red', d.ids.map(K.nm).join(', ')); PK.buzz([60, 40, 200]); }
      if (!K.snd('reveal')) { PK.tone(520, .5, 'sawtooth', .08, 0, 130); PK.tone(90, .7, 'square', .07, .05, 50); } }
    if (d.k === 'bite') { change(d.id, t); K.puff(d.x, .7, d.y, '#9dff5a', 16, 2, 800, .8); wave(d.x, d.y, '#9dff5a', 3.2, 600);
      if (mine) { PK.fx('잡혔다!', 'green', `${K.nm(d.by)} 좀비에게… 나도 좀비가 돼요`); PK.buzz([120, 50, 260]); K.snd('bit') || PK.sfx('out'); PK.flash('rgba(120,230,50,.75)'); K.cool(2300); setTimeout(() => { if (king() === I) K.hint('king'); }, 3500); }
      else if (d.by === I) { PK.fx('잡았다!', 'gold', '+25점'); PK.buzz([40, 30, 90]); K.snd('catch') || PK.sfx('great'); }
      else if ((d.help || []).includes(I)) { PK.fx('도움!', 'blue', '+10점'); PK.sfx('good'); } else if (!K.snd('bite')) PK.tone(300, .18, 'sawtooth', .04, 0, 120); }
    if (d.k === 'sw') {
      const q = (P().pos || [])[d.i], by = (d.by || []).includes(I), next = d.next >= 0 ? ` · 다음 <b>${ZT.SPOTS[d.next].n}</b>` : ''; if (q) { K.puff(q[0], 1.3, q[1], '#ffe27a', 26, 2.6, 1100, .9); wave(q[0], q[1], '#ffe27a', V.lightR, 1400); }
      if (by && human) { PK.fx('불 켜졌다!', 'gold', '+15점'); K.snd('switch') || PK.sfx('great'); PK.buzz(60); } else K.snd('switch') || PK.sfx('good');
      if (d.left > 0) setTimeout(() => K.toast(human ? `💡 이제 <b>${d.left}개</b>만 더 켜요${next}` : `💡 <b>${spot(d.i)}</b> 둘레가 환해졌어요. 거기선 느려져요`), by ? 1000 : 0); if (human && d.next >= 0) setTimeout(() => { if (K.me.st === 'h' && !bus) K.hint('next'); }, by ? 3600 : 2600);
    }
    if (d.k === 'need' && human && d.left > 0) K.toast(`사람이 줄었어요. 이제 <b>${d.left}개</b>만 더 켜면 막차!`);
    if (d.k === 'last') { if (mine) { PK.fx('마지막 한 명!', 'gold', '조금 빨라졌어요. 모두의 지도에 보여요'); PK.buzz([90, 50, 90, 50, 200]); K.hint('last'); } else if (K.me.st !== 'h') K.toast(`👑 마지막 한 명 ${nm(d.id)}! 지도에 보여요`, 2600); K.snd('last') || PK.tone(220, .5, 'triangle', .1, 0, 440); }
    if (d.k === 'hungry' && K.me.st === 'z') { K.toast('😋 <b>배고픈 좀비!</b> 조금 빨라지고 멀리 있는 사람도 가리켜요', 2800); K.snd('groan') || PK.tone(120, .4, 'sawtooth', .07, 0, 70); }
    if (d.k === 'rush') { PK.fx('마지막 30초!', 'red', human ? '스위치도 좀비도 빨라져요' : '빨라졌어요! 끝까지 잡아요'); PK.buzz([60, 40, 60, 40, 60]); K.snd('ready') || PK.sfx('tick'); }
    if (d.k === 'bus') { const n = ZT.STOPS[d.d].n; PK.fx('막차가 온다!', human ? 'gold' : 'red', human ? `${n} 정류장으로 뛰어요!` : `${n} 정류장을 막아요!`); PK.buzz([80, 40, 80]); if (!K.snd('bus')) { PK.tone(330, .28, 'square', .06); PK.tone(330, .5, 'square', .06, .36); } K.hint(human ? 'bus' : 'block'); }
    if (d.k === 'esc') { if (mine) { PK.fx('탈출 성공!', 'gold', d.close ? '+60점 · 아슬아슬 +3' : '+60점'); K.snd('escape') || PK.sfx('win'); PK.buzz([60, 40, 60, 40, 200]); } else PK.sfx('good'); }
    // 물건
    if (d.k === 'item' && d.it === 'cure') { const s = (ZT.PLACES[d.at] || {}).n; K.toast(human ? `🧪 <b>해독제</b>가 나타났어요${s ? `: <b>${s}</b>` : ''}` : `🧪 <b>${s || '동네'}</b>에 해독제! 못 줍게 막아요`, 2800); K.snd('hint') || PK.sfx('good'); }
    if (d.k === 'got') { const cure = d.it === 'cure'; if (mine) { PK.buzz([40, 30, 60]); K.snd('star') || PK.sfx('great'); if (cure) { PK.fx('해독제!', 'gold', '좀비 친구 가까이 가서 단추를 눌러요'); K.hint('antidote'); } else { pop('🥤 음료! 위험할 때 눌러요', 'b'); K.hint('drink'); } } else if (cure) K.toast(`🧪 ${nm(d.id)} 해독제를 들었어요`, 1900); }
    if (d.k === 'cola') { if (mine) { pop('🥤 5초 동안 슝!', 'b'); PK.buzz(40); K.snd('pop') || PK.tone(420, .25, 'sine', .1, 0, 1100); } const e = K.S.map.get(d.id); if (e) K.puff(e.x, .6, e.z, '#7fd8ff', 12, 1.8, 600, .6); }
    if (d.k === 'drop') K.toast('🧪 해독제가 떨어졌어요. <b>누구나</b> 주울 수 있어요');
    if (d.k === 'cure') { turnT.delete(d.id); K.fx(d.id, 'turn', 900); K.puff(d.x, .8, d.y, '#ff9ccb', 30, 2.6, 1000, .95); wave(d.x, d.y, '#ff8cc4', 5, 900); K.snd('great') || PK.sfx('win');
      if (mine) { K.me.stun = 0; K.cool(0); PK.fx('다시 사람!', 'gold', `${K.nm(d.by)} 덕분에 돌아왔어요. 3초 동안 안 잡혀요`); PK.flash('rgba(255,150,205,.75)'); PK.buzz([60, 40, 60, 40, 200]); } else if (d.by === I) { PK.fx('구했다!', 'gold', `${K.nm(d.id)} 되돌리기 +20점`); PK.buzz([50, 40, 120]); } else K.toast(`🧪 ${nm(d.by)} → ${nm(d.id)} 다시 사람!`, 2400); }
    if (d.k === 'near' && mine) { pop('💨 아슬아슬! <b>+3</b>'); PK.buzz(30); K.snd('swish') || PK.tone(680, .16, 'sine', .1, 0, 1200); K.hint('close'); }
    if (d.k === 'miss' && mine) { pop('💫 빗나갔어요', 'g'); PK.tone(200, .25, 'triangle', .09, 0, 90); K.hint('miss'); }
  },

  state: (f) => (f & 64 ? 'e' : f & 16 ? 't' : f & 8 ? 'z' : 'h'),
  /** 서버(zt.js 의 move)와 같은 식 */
  speed(p, t) { const f = K.me.f; if (K.me.st !== 'z') return ZT.speed(false, { last: p.last === K.my(), cola: f & F.FAST }); const c = count(t); return ZT.speed(true, { k: ZT.zombieK(c.z, c.h), rush: rushing(p, t), hungry: p.hungry, light: ZT.bright(p.pos || [], p.lit || [], K.me.x, K.me.z), slow: f & F.SLOW }); },
  /** 전기함에는 못 들어감 (그리기만 폰에서 막음, 서버는 빠르기만 봄) */
  walls(me) { for (const [x, z] of P().pos || []) { const a = me.x - x, b = me.z - z, d = Math.hypot(a, b); if (d < .72 && d > .001) K.W.slide(me, a / d * (.72 - d), b / d * (.72 - d)); } },
  dash: () => (K.me.st === 'z' ? { n: '덮치기', cd: V.lungeCd, side: 1 } : { n: '구르기', cd: V.rollCd }),
  /** 물건 단추: 들고 있을 때만 보임. 해독제는 좀비 친구가 닿을 만큼 가까울 때 눌림 */
  skill() { const f = K.me.f, k = K.me.st !== 'h' || P().sub !== 'hunt' ? '' : f & F.CURE ? 'cure' : f & F.COLA ? 'cola' : '', ok = k === 'cola' || (k && sick()); document.body.dataset.item = k ? k + (ok ? ' on' : '') : ''; return k ? { n: k === 'cure' ? '🧪 해독제' : '🥤 음료', off: !ok } : null; },
  onSkill() { K.act('i'); },
  look: (id, f, t) => (f & 24 && (t - (turnT.get(id) ?? -9e9)) / 1500 > .55 ? 1 : 0),

  // 길 안내: 사람은 가까운 스위치·막차(해독제를 들면 좀비 친구), 좀비는 가까운 사람. 멀면 사람이 올 스위치로, 배고프거나 한 명 남으면 멀리 있는 사람도
  guide(p, t) {
    const lit = p.lit || [], pos = p.pos || [], me = K.me, z = me.st === 'z', stop = bus && { key: 'bus' + bus.d, x: bus.x, z: bus.z, n: ZT.STOPS[bus.d].n, c: '#4dff9a', near: V.busR, bus: 1 };
    const near = (ok, far, c) => [...K.S.map].filter(([id, e]) => id !== K.my() && ok(e.f) && Math.hypot(e.x - me.x, e.z - me.z) < far).map(([id, e]) => ({ key: id, id, x: e.x, z: e.z, n: K.nm(id), c, move: 1, far: far > 60 ? 600 : 260 }));
    if (hidden) { const L = near(isH, 999, '#ffd23f'); return L.length ? L : null; }   // 숨은 좀비: 가까운 사람 쪽으로. 색은 모두와 같은 노랑(옆 사람이 힐끗 봐도 모르게)
    const sw = (c, b) => pos.map((q, i) => ({ key: 's' + i, i, x: q[0], z: q[1], n: spot(i), c, near: V.swR, bias: i === b ? -999 : 0 })).filter(q => !lit[q.i]);
    if (z) { const L = near((f) => isH(f) && !(f & F.SAFE), bus ? 14 : p.hungry || p.last ? 999 : V.preyR, '#ff5f8c'); return L.length ? L : stop ? [stop] : sw('#ffb52e', -1); }
    if (me.st !== 'h') return null; if (stop) return [stop];
    if (me.f & F.CURE) { const L = near((f) => f & 24, 999, '#ff7ebd'); if (L.length) return L; }
    return sw('#ffd23f', p.sub === 'hide' ? [...PK.roster.keys()].indexOf(K.my()) % (pos.length || 1) : -1);   // 숨는 10초에는 사람마다 다른 스위치로 안내해 흩어지게
  },
  hud(p, t) {
    const me = K.me, st = me.st, z = st === 'z' || st === 't', hide = p.sub === 'hide', lit = p.lit || [], n = litN(p), left = (p.swN || 0) - n, g = K.guide, c = count(t), here = bus && t > bus.in, safe = me.f & F.SAFE; let near = 99, s; for (const [id, e] of K.S.map) if (id !== K.my() && e.f & 8) near = Math.min(near, Math.hypot(e.x - me.x, e.z - me.z));
    const on = !hide && !bus && st === 'h' ? (p.pos || []).findIndex((q, i) => !lit[i] && Math.hypot(q[0] - me.x, q[1] - me.z) < V.swR) : -1, ago = g && Number.isFinite(g.d) ? ' ' + K.ago(g.d) : '', who = g && g.id ? `<b>${esc(g.n)}</b>${ago}` : '';
    if (hide) s = hidden ? '너는 <b>숨은 좀비</b>! 사람 옆에 붙어요' : '이 중에 <b>숨은 좀비</b>가 있어요. 흩어져요!';
    else if (st === 'e') s = `막차를 탔어요! ${K.watch ? `<b>${esc(K.nm(K.watch))}</b> 응원 중` : ''}`; else if (st === 't') s = '몸이 이상해요…';
    else if (bus && !z) s = here ? `어서 타요! <b>${ZT.STOPS[bus.d].n}</b>${ago}` : `막차가 와요! <b>${ZT.STOPS[bus.d].n}</b>${ago}`;
    else if (z) { const lead = who || (g ? `<b>${g.n}</b>${ago}` : ''); if (me.f & F.SLOW) s = '휘청! 잠깐 느려졌어요'; else if (ZT.bright(p.pos || [], lit, me.x, me.z)) { s = '<b>환한 곳</b>은 느려요. 어두운 길로!'; K.hint('dark'); }
      else if (bus) s = who ? `막아요! ${who}` : `<b>${ZT.STOPS[bus.d].n}</b> 정류장을 막아요!${ago}`; else if (p.last) s = `마지막 한 명 ${who || `<b>${esc(K.nm(p.last))}</b>`}`; else if (p.hungry && who) s = `배고파! ${who}`; else s = who ? `${who} · 남은 사람 <b>${c.h}명</b>` : lead ? `사람 찾기 · ${lead}` : `남은 사람 <b>${c.h}명</b>`; if (who) K.hint('prey'); }
    else if (safe) s = '3초 동안 안 잡혀요. <b>어서 달아나요!</b>';
    else if (me.f & F.CURE) { const q = sick(); s = q ? `지금! 단추를 눌러 <b>${esc(K.nm(q))}</b> 구하기` : `해독제로 구할 친구 ${who}`; }
    else if (on >= 0) s = me.v > .3 ? '<b>가만히 서면</b> 스위치가 켜져요' : `스위치 켜는 중 <b>${pw[on] || 0}%</b>`;
    else if (p.last === K.my()) s = `마지막 한 명! 스위치 <b>${left}개</b>만 더, 아니면 끝까지 버텨요`; else s = g ? `스위치 <b>${g.n}</b>${ago}` : `<b>스위치 ${left}개</b>를 더 켜면 막차가 와요`;
    if (st === 'h' && !hide) { if (near < 7) K.hint('near'); if (on >= 0 && me.v > .3) { if (!moveAt) moveAt = t; else if (t - moveAt > 700) K.hint('switch'); } else moveAt = 0; if (on < 0 && ZT.bright(p.pos || [], lit, me.x, me.z)) K.hint('bright'); }   // 스위치 앞에서 계속 움직이면 「가만히 서야」
    const rush = rushing(p, t), dg = hide || safe ? 0 : st === 'h' ? Math.max((9.5 - near) / 7.5, rush && !bus ? .16 : 0) : 0;
    return { role: st === 'e' ? '🚌 탈출!' : st === 't' ? '변하는 중' : z ? (king() === K.my() ? '👑 왕좀비' : '🧟 좀비') : hidden ? '🤫 숨은 좀비' : p.last === K.my() ? '⭐ 마지막 한 명' : '🏃 사람', side: z, icons: Array.from({ length: p.swN || 0 }, (_, i) => +(i < n)), say: s, left: (hide ? K.goAt : K.endAt) - t, count: hide || here, warn: hide || rush || !!bus, danger: dg };
  },
  dots: (p, eye) => K.dots(p, eye, { prey: V.preyR, all: (id) => id === p.last }),
  dot: (e, id) => (id === P().last ? { c: '#ffd23f', e: '#7a4a00' } : e.f & F.CURE ? { c: '#ff9ccb', e: '#b3125f' } : e.f & 8 && id === king() ? { c: '#ffd23f', e: '#1c4a08' } : null),
  marks(p, t) {
    const L = (p.items || []).map(([, k, x, z]) => (k === 'cure' ? { x, z, t: '+', c: '#ff5fa5', e: '#ffffff', r: 1.1, edge: 1, blink: 1 } : { x, z, t: '»', c: '#2f9df5', e: '#ffffff', r: .85 })), l = p.last && p.last !== K.my() && K.S.map.get(p.last); if (l) L.push({ x: l.x, z: l.z, t: '!', c: '#ffd23f', e: '#7a4a00', edge: 1, blink: 1 });
    return { bus, sw: (p.pos || []).map((q, i) => ({ x: q[0], z: q[1], on: (p.lit || [])[i], p: (pw[i] || 0) / 100 })), items: L };
  },
  place(p) { if (K.W) K.W.boxes = (p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut' ? p.pos || [] : []; },
  // 정전: 불을 켤수록 동네가 밝아지고, 막차가 오면 온 동네에 불이 돌아옴. 마지막 30초에는 불빛이 숨 쉬듯 흔들림
  dark(p, t) { const q = town(p); dk = dk < 0 ? q : dk + (q - dk) * .02; return clamp(K.blink(darkAt, t) * dk + (rushing(p, t) && !bus ? .035 * Math.sin(t / 260) : 0), 0, .96); },
  draw(X, p, t, T, dt, eye) {
    const on = (p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut'; if (bus && !bus.at && K.M) bus.at = ZT.busAt(K.M, ZT.STOPS[bus.d]);
    if (things) things.draw({ pos: p.pos || [], lit: p.lit || [], pw, items: p.items, W: K.W, eye, map: K.S.map, last: p.last, king: king(), name: K.nm, my: K.my(), T, dt, sw: on, live: p.phase === 'play' && on, bus: bus && [bus, clamp(1 - (bus.in - t) / 4600, 0, 1), clamp((t - bus.out) / 1800, 0, 1)] });
    for (const [id, e] of K.S.map) if (e.f & F.FAST && Math.random() < dt * 22) { const m = id === K.my() ? K.me : e; K.puff(m.x, .15, m.z, '#7fd8ff', 1, .6, 420, .5); }
  },
});
/** 동네가 어두운 정도 */
const town = (p) => (bus ? .2 : .92 - .5 * (p.swN ? litN(p) / p.swN : 0));
