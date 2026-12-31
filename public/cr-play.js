// cr-play.js — 경찰과 도둑 학생 폰. 조작·움직임·카메라·지도·불러오기는 공용 틀(town-play.js), 물건과 차림은 cr-3d.js, 여기는 경찰·도둑 규칙에 맞춘 글·소식만
import { townPlay } from '/town-play.js';
import { WL } from '/zt-3d.js';
import { WEAR, props } from '/cr-3d.js';
TOWN.world = CR.world;   // 공용 틀이 감옥 울타리와 아지트 천막이 있는 지도를 쓰게
const V = CR.V, J = CR.JAIL, P = () => PK.phase, now = () => performance.now(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), secs = (ms) => Math.max(0, Math.ceil(ms / 1000)), spot = (i) => (CR.SPOTS[i] || {}).n || '저쪽';
// my = 내 형편(서버가 준 것 + 끝나는 때) · seen = 호루라기에 들킨 도둑 id → 그때까지 · pings = 방금 없어진 보석 자리 · stand = 보석 곁에 가만히 서기 시작한 때
let Q = null, my = { st: 'h', jw: -1 }, pw = 0, kn = 0, pick = null, stand = 0, shook = 0, blew = 0; const seen = new Map(), pings = [];
const cop = () => my.st === 'c', carry = () => my.jw >= 0, live = () => P().phase === 'play' && P().sub !== 'tut', pos = (id) => (id === K.my() ? K.me : K.S.map.get(id)), friends = () => (P().n || {}).j || 0, ringD = () => CR.fromJail(K.me.x, K.me.z), saving = () => my.st === 'h' && friends() > 0 && ringD() < V.jailR + V.resR;
const later = (n, ms = 1500) => setTimeout(() => K.hint(n), ms), sfx = (n, f, ...a) => { if (!K.snd(n, ...a)) f(); };

const K = townPlay({
  kind: 'cr', no: 13, title: '경찰과 도둑 (맛보기)', emoji: '🚓', goText: '흩어져라!', map: CR, dust: '#8fc4ff',
  endBig: (e) => `${e.score}점`, endLine: (e) => [e.jewels && `보석 ${e.jewels}개`, e.saves && `구출 ${e.saves}명`, e.catches && `잡기 ${e.catches}명`], endFirst: '선부동의 주인공!',
  lobby: () => '<h3>🚓 경찰과 도둑</h3><ol><li>도둑: 보석 곁에 <b class="hy">가만히</b> 서서 집고 <b class="hr">아지트</b>로!</li><li>경찰: 도둑에게 <b class="hb">닿으면</b> 시계탑 감옥으로!</li><li>감옥 문 앞에서 버티면 <b class="hy">친구를 구해요</b></li></ol>',
  ghost: '#b48cff', won(p) { const s = p.sum || {}; return (s.win === 'c') === (s.cops || []).includes(K.my()); },
  rest(p, pt, all) { const s = p.sum || {}, c = (s.cops || []).includes(K.my()), won = (s.win === 'c') === c; return `<h3>${s.win === 'r' ? '🦹 도둑 승리!' : '🚓 경찰 승리!'}</h3><div class="big">+${pt}점</div><p>${s.why === 'goal' ? `보석 ${s.got}개를 모두 날랐어요` : s.why === 'all' ? '도둑이 모두 갇혔어요' : `보석 ${s.got} / ${s.goal}개`} · ${won ? '우리 편이 이겼어요!' : '다음 판에 만회해요!'}</p><p>지금까지 ${all}점 · ${p.round < p.rounds ? '경찰을 새로 뽑아요. 곧 다음 판!' : '이제 결과를 볼게요!'}</p>`; },

  onPhase(p, prev, t) { if (p.phase === 'lobby' || p.phase === 'ready') { my = { st: 'h', jw: -1 }; pw = kn = 0; seen.clear(); pings.length = 0; } if (p.jw) p.jw.forEach((j, k) => { j.k = k; }); },
  onRound(p, t, again) {
    seen.clear(); pings.length = 0; pick = null; pw = kn = 0; if (p.sub !== 'hide' || again) return; K.cool(0);
    setTimeout(() => { if (!live()) return; PK.buzz([60, 60, 60]); K.card(cop() ? { role: 'cop', side: 1, title: '너는 경찰!', cls: 'blue', lines: ['10초 뒤에 출발해요', '도둑에게 닿으면 감옥으로!', '호루라기를 불면 숨은 도둑이 보여요'], sub: '10초 뒤 출발! 도둑에게 닿으면 잡아요' } : { role: 'thief', side: 0, title: '너는 도둑!', cls: 'gold', lines: ['빛나는 보석 곁에 가만히 서면 집어요', '⛺ 아지트로 나르면 1개!', '잡힌 친구는 감옥 문에서 구해요'], sub: '보석을 집어 ⛺ 아지트로 날라요' }); }, 500);
  },
  onMe: mine, extra(w) { pw = w[0] || 0; kn = w[1] || 0; },

  e(d, t) {
    const I = K.my(), nm = K.nm, c = cop(), at = pos(d.id) || { x: d.x, z: d.y };
    if (d.k === 'my') return mine(d, t);
    if (d.k === 'go') { K.me.stun = 0; c ? PK.fx('출동!', 'blue', '도둑을 잡으러 가요!') : PK.fx('경찰 출동!', 'red', '이제 잡히면 감옥이에요'); PK.buzz([80, 40, 160]); if (c) setTimeout(() => cop() && !blew && K.hint('whistle'), 9000); sfx('go', () => { PK.tone(1900, .16, 'square', .05); PK.tone(1900, .34, 'square', .05, .22, 2100); }); }
    if (d.k === 'pick') {
      if (d.id === I) { my.jw = d.c; PK.fx(d.again ? '주웠다!' : '보석이다!', 'gold', '⛺ 아지트로 날라요'); PK.buzz([30, 30, 60]); sfx('jewel', () => { PK.tone(880, .12, 'sine', .12); PK.tone(1320, .2, 'sine', .12, .09); }); later('carry'); }
      else if (c && !d.again) { const j = (P().jw || [])[d.i]; pings.push({ x: d.x, z: d.y, end: t + V.pingMs, n: spot(j && j[5]) }); if (Q) Q.ping(d.x, d.y, d.c, t + V.pingMs); K.toast(`💎 <b>${spot(j && j[5])}</b> 도난!`, 2000); K.hint('blink'); sfx('alarm', () => PK.tone(700, .16, 'triangle', .07, 0, 460)); }
      K.puff(d.x, .9, d.y, CR.TINT[d.c], 12, 2, 700, .6);
    }
    if (d.k === 'drop') { K.puff(d.x, .7, d.y, CR.TINT[d.c], 12, 2.2, 700, .6); if (d.id !== I && !c && Math.hypot(d.x - K.me.x, d.y - K.me.z) < 20) { K.toast('💎 가까이에 보석이 떨어졌어요!', 2000); K.hint('drop'); } if (d.id !== I) K.snd('drop', .5); }
    if (d.k === 'home') { const w = K.E && K.E.who.get(d.id); if (Q && w) Q.home(d.i, d.d, d.c, { x: w.m.position.x, y: 1.6, z: w.m.position.z }, t); if (d.id === I) { my.jw = -1; PK.fx('+20점!', 'gold', d.n >= d.goal ? '목표를 채웠어요!' : `보석 ${d.n} / ${d.goal}`); PK.buzz([40, 30, 40, 30, 90]); K.snd('home') || PK.sfx('great'); } else if (!K.snd('home', .4)) PK.tone(c ? 392 : 784, .14, 'sine', .06, 0, c ? 330 : 990); if (d.goal - d.n === 1) K.toast(c ? '큰일! 도둑이 <b>1개</b>만 더 나르면 져요' : '이제 <b>1개</b>만 더!', 2400); }
    if (d.k === 'catch') { if (Q) Q.catch(d.id, d.x, d.y, t);
      if (d.id === I) { my.st = 't'; my.jw = -1; PK.fx('잡혔다!', 'red', `${nm(d.by)} 경찰에게 잡혔어요`); PK.buzz([120, 50, 260]); K.snd('bit') || PK.sfx('out'); PK.flash('rgba(70,130,255,.7)'); }
      else if (d.by === I) { PK.fx('잡았다!', 'gold', `+${d.pt || 15}점`); PK.buzz([40, 30, 90]); K.snd('catch') || PK.sfx('great'); } else if (!K.snd('catch', .3)) PK.tone(420, .16, 'triangle', .04, 0, 260); }
    if (d.k === 'jail') { if (Q) Q.jailed(d.id, t); if (d.id === I) { sfx('jail', () => { PK.tone(180, .18, 'square', .09, 0, 90); PK.tone(1200, .08, 'square', .05, .02, 600); }); later('jail', 800); } else if (c) { if (d.n >= 3) K.hint('guard'); } else if (my.st === 'h') later('rescue', 600); }
    if (d.k === 'shake') { if (my.st === 'j') { PK.fx('친구가 왔다!', 'green', '빨리 두드려요!'); K.hint('tap', '<b>두드리기</b>를 빨리 누르면 문이 더 빨리 열려요'); PK.buzz([60, 40, 60, 40, 60]); } else if (c) { K.toast('🔔 <b>감옥 문</b>이 흔들려요! 막아요', 2600); PK.buzz([60, 40, 60]); } sfx('shake', () => { for (let i = 0; i < 4; i++) PK.tone(i % 2 ? 300 : 340, .07, 'square', .05, i * .1); }); }
    if (d.k === 'free') { const mine_ = d.ids.includes(I), by = d.by.includes(I); if (Q) Q.open(d.a, d.ids, t, d.by.length > 0);
      if (mine_) later('free'); if (mine_) PK.fx('탈옥!', 'gold', d.by.length ? `${d.by.slice(0, 2).map(nm).join(', ')} 덕분! 3초는 안 잡혀요` : '문이 저절로 열렸어요'); else if (by) PK.fx('구출 성공!', 'gold', `+${d.pt}점`); else if (d.by.length) K.toast(`🔓 탈옥! <b>${d.ids.length}명</b>이 풀려났어요`, 2200);
      if (mine_ || by) { PK.buzz([60, 40, 60, 40, 200]); K.snd('break') || PK.sfx('win'); } else if (d.by.length && !K.snd('break', .4)) PK.sfx('good'); }
    if (d.k === 'whistle') { if (Q) Q.wave(d.x, d.y, t); for (const i of d.ids) seen.set(i, t + V.whistleMs); if (c && Q) Q.pin(d.ids, t + V.whistleMs); const n = Math.hypot(d.x - K.me.x, d.y - K.me.z); if (n < 30 || d.id === I) sfx('whistle', () => { const g = d.id === I ? .07 : .07 * (1 - n / 34); PK.tone(2050, .14, 'square', g); PK.tone(2050, .42, 'square', g, .2, 2250); });
      if (d.ids.includes(I)) { PK.fx('들켰다!', 'red', '3초 동안 경찰에게 보여요'); PK.buzz([90, 40, 90]); PK.flash('rgba(255,60,90,.35)'); } else if (d.id === I) K.toast(d.ids.length ? `도둑 <b>${d.ids.length}명</b>을 찾았어요!` : '둘레에 도둑이 없어요', 1800); }
    if (d.k === 'smoke') { if (Q) Q.smoke(d.x, d.y, d.ms, t); if (d.id === I) { my.smoke = 0; PK.fx('연막!', 'blue', '연막 속에서는 안 잡혀요'); } if (Math.hypot(d.x - K.me.x, d.y - K.me.z) < 24) sfx('smoke', () => PK.tone(240, .5, 'sawtooth', .05, 0, 60)); }
    if (d.k === 'near' && d.id === I) { K.toast('아슬아슬! <b>+3점</b>', 1300); later('close'); K.snd('near') || PK.sfx('good'); }
    if (d.k === 'newcop') { if (d.id === I) { PK.fx('이제 경찰!', 'blue', '경찰이 모두 나가서 대신 맡았어요'); PK.buzz([80, 40, 80]); } else K.toast(`🚓 <b>${PK.esc(nm(d.id))}</b> 새 경찰이 됐어요`); }
  },

  state: (f) => (f & 64 ? 'e' : f & 8 ? 'z' : f & 16 ? 't' : 'h'),
  speed: (p, t) => (my.st === 'j' ? V.walk * .6 : CR.speed({ cop: cop(), jw: carry(), slow: my.slow, mist: cop() && K.me.f & 1024, rush: p.sub === 'hunt' && K.endAt - t < (p.rush || 0) })),
  dash: () => (my.st === 'j' ? { n: pw > 0 ? '쿵쿵!' : '두드리기', tap: knock } : my.st === 't' ? null : cop() ? { n: '덮치기', cd: V.lungeCd, side: 1, off: P().sub === 'hide' } : { n: '구르기', cd: V.rollCd }),
  skill: (t) => (cop() ? { n: '호루라기', left: (my.whAt || 0) - t, cd: V.whistleCd, side: 1, off: P().sub === 'hide' } : my.st === 'h' ? { n: '연막', off: !my.smoke } : null),
  onSkill(t) { if (cop()) blew = 1, my.whAt = t + V.whistleCd; K.act('s'); },
  look: (id, f) => (f & 8 ? 2 : 3),

  // 길 안내: 도둑은 보석(들었으면 아지트)과 친구가 갇힌 감옥 문, 경찰은 가까이 보이는 도둑
  guide(p, t) {
    const me = K.me, d = (q) => Math.hypot(q.x - me.x, q.z - me.z); if (my.st === 't') return null;
    if (my.st === 'j') { let b = null; for (const [id, e] of K.S.map) if (id !== K.my() && !(e.f & (8 | 16 | 64 | 512))) { const v = CR.fromJail(e.x, e.z); if (!b || v < b.v) b = { v, key: id, id, x: e.x, z: e.z, n: K.nm(id), c: '#6cff9a', move: 1, pal: 1, near: 1 }; } return b ? [b] : null; }   // 갇혔을 때: 감옥에 가장 가까운(구하러 올) 친구
    if (cop()) { const L = [...K.S.map].filter(([id, e]) => prey(id, e, t) && ((seen.get(id) || 0) > t || d(e) < 24)).map(([id, e]) => ({ key: id, id, x: e.x, z: e.z, n: K.nm(id), c: '#5aa8ff', move: 1, bias: e.f & 256 ? -6 : 0 })); if (L.length) { K.hint('prey'); return L; } const g = pings.filter(q => q.end > t - 3000).pop(); return g ? [{ key: 'ping' + g.x, ping: 1, x: g.x, z: g.z, n: g.n, c: '#ffb52e', near: 4 }] : patrol(p, t); }
    if (carry()) return (p.dens || []).map(([x, z], i) => ({ key: 'd' + i, x, z, n: spot((p.den || [])[i]), c: '#ff7fb0', near: V.denR, den: 1 }));
    const J2 = (p.jw || []).filter(j => j[3] === 0 || j[3] === 2), i0 = [...PK.roster.keys()].indexOf(K.my()), here = J2.some(j => Math.hypot(j[0] - me.x, j[1] - me.z) < 9), L = J2.map(j => ({ key: 'j' + j.k, x: j[0], z: j[1], n: j[3] === 2 ? '떨어진 보석' : spot(j[5]), c: CR.TINT[j[2]], near: V.pickR * .8, jewel: 1, bias: p.sub === 'hide' && !here && j.k === i0 % (p.jw.length || 1) ? -999 : 0 })).sort((a, b) => d(a) + a.bias - d(b) - b.bias).slice(0, 5);   // 처음 10초에는 사람마다 다른 보석으로 보내 흩어지게
    if (friends()) { const g = CR.GATES.map((q, i) => Object.assign({ i }, CR.out(q.a, V.jailR + V.resR * .55))).sort((a, b) => d(a) - d(b))[0]; L.push({ key: 'g' + g.i, x: g.x, z: g.z, n: '감옥 문', c: '#6cff9a', near: 1.1, gate: 1, bias: 5 - Math.min(4, friends()) * 4 }); }
    return L.length ? L : (p.dens || []).map(([x, z], i) => ({ key: 'd' + i, x, z, n: spot((p.den || [])[i]), c: '#ff7fb0', near: V.denR, wait: 1 }));   // 남은 보석을 모두 친구가 들고 있으면 아지트 쪽
  },
  hud(p, t) {
    const me = K.me, c = cop(), hide = p.sub === 'hide', g = K.guide, ago = g && Number.isFinite(g.d) ? ` ${K.ago(g.d)}` : '', j = friends(); let near = 99, s; if (!c) for (const [, e] of K.S.map) if (e.f & 8) near = Math.min(near, Math.hypot(e.x - me.x, e.z - me.z)); if (!hide && my.st === 'h' && near < 8 && near > 3) { K.hint('near'); if (near < 5 && my.smoke) K.hint('smoke'); } if (my.slow) K.hint('camp');
    const got = `💎 ${p.got || 0}/${p.goal || 0}`, safe = (my.safeAt || 0) > t;
    if (my.st === 'j') s = pw > 0 ? `친구가 문을 열어요 <b>${pw}%</b> 두드려요!` : g && g.pal ? `친구 <b>${PK.esc(g.n)}</b>${ago}${(my.autoAt || 0) > t ? ` · 늦어도 <b>${secs(my.autoAt - t)}초</b>` : ' 불러요!'}` : (my.autoAt || 0) > t ? `늦어도 <b>${secs(my.autoAt - t)}초</b> 뒤에 풀려나요` : '친구가 구하러 올 거예요!';
    else if (my.st === 't') s = '앗! 감옥으로 가요…';
    else if (c) s = hide ? `<b>${secs(K.goAt - t)}초</b> 뒤 출발! 도둑이 흩어지고 있어요` : pw > 0 ? `<b>감옥 문</b>이 열리려고 해요! ${pw}%` : my.slow ? '<b>한곳을 지키면</b> 느려져요. 멀리 나가요!' : g && g.id ? `가까운 도둑 <b>${PK.esc(g.n)}</b>${ago}${(K.S.map.get(g.id) || {}).f & 256 ? ' 💎' : ''}` : g && g.patrol ? `도둑을 찾아요! <b>${g.n}</b> 쪽${ago}` : g ? `<b>${g.n}</b> 도난!${ago}` : '도둑을 찾아요. <b>호루라기</b>를 불어 봐요';
    else if (saving()) s = `문 여는 중 <b>${pw}%</b> 조금만 버텨요!`;
    else if (carry()) s = g ? `⛺ 아지트로! <b>${g.n}</b>${ago}` : '⛺ <b>아지트</b>로 날라요!';
    else if (pick) s = me.v > .3 ? '<b>가만히 서면</b> 보석을 집어요' : `보석 집는 중 <b>${Math.round(pick.p * 100)}%</b>`;
    else if (safe && !hide) s = `<b>${secs(my.safeAt - t)}초</b> 동안 안 잡혀요. 도망쳐요!`;
    else s = g && g.gate ? `감옥 문에서 <b>친구 ${Math.min(j, V.freeN)}명</b> 구하기${ago}` : g && g.wait ? `새 보석이 곧 나와요. <b>아지트</b> 쪽으로${ago}` : g ? `보석 찾기: <b>${g.n}</b>${ago}` : '<b>보석</b>을 찾아 아지트로 날라요';
    return { role: my.st === 'j' ? `🔒 감옥 · ${got}` : `${c ? '🚓 경찰' : '🦹 도둑'} · ${got}`, side: c, say: s, left: (hide ? K.goAt : K.endAt) - t, count: hide, danger: !hide && my.st === 'h' && !safe ? (9.5 - near) / 7.5 : 0 };
  },
  dots: (p, eye) => { const t = now(); return K.dots(p, eye, { see: 18, prey: 24, mate: 60, all: (id) => (seen.get(id) || 0) > t }).filter(q => !q.off); },
  dot: (e, id) => (e.f & 8 ? { k: 'z', c: '#3f7dff', e: '#ffffff' } : { k: 'h', off: e.f & 528 || (cop() && e.f & 1024), c: e.f & 256 ? '#ff5ca8' : '#ffd23f', e: '#4a2380' }),
  marks(p, t) {
    if (!live()) return {}; const L = [...(K.flat ? [{ x: J.x, z: J.z, area: J.r, c: '#6ea2ff', e: '#dfeaff' }] : []), { x: J.x, z: J.z, t: friends() ? String(friends()) : '🔒', c: pw > 0 ? '#2fbf6b' : '#2f6bea', e: '#fff', r: 1.3, edge: 1, p: pw / 100, blink: pw > 0 }];
    if (cop()) for (const q of pings) { if (q.end > t) L.push({ x: q.x, z: q.z, t: '!', c: '#f0355f', e: '#fff', r: 1.25, edge: 1, blink: 1 }); }
    else { for (const j of p.jw || []) if (j[3] === 0 || j[3] === 2) L.push({ x: j[0], z: j[1], c: CR.TINT[j[2]], e: '#fff', r: carry() ? .55 : .85 }); (p.dens || []).forEach(([x, z]) => L.push({ x, z, t: '⛺', c: '#ff4f7f', e: '#fff', r: 1.3, edge: 1, blink: carry() })); } return { items: L };
  },
  loaded(k) { if (!k.E) return; for (const i of [0, 1]) if (!WL[i].cr) { WL[i].cr = 1; WL[i].bud -= 8e3; WL[i].dr -= 12; } ready(); },   // 감옥·보석을 그릴 몫만큼 동네를 조금 덜 그림
  place(p) { const on = (p.phase === 'play' || p.phase === 'break') && p.sub !== 'tut'; if (K.W) K.W.dens = on ? (p.dens || []).map(([x, z]) => ({ x, z })) : []; if (!ready() || Q.hold) return; Q.set(p, now(), on); },
  draw(X, p, t, T, dt) {
    if (!ready() || Q.hold) return; const me = K.me; for (const [id, w] of K.E.who) { const e = K.S.map.get(id); w.jailed = !!e && !!(e.f & 512); }
    pick = null; if (live() && my.st === 'h' && !carry()) { const j = (p.jw || []).find(q => q[3] === 0 && Math.hypot(q[0] - me.x, q[1] - me.z) < V.pickR); if (j) { if (me.v > .3) { stand = t; K.hint('jewel'); } pick = { k: j.k, p: clamp((t - stand) / V.pickMs, 0, .99) }; } else stand = t; }
    Q.draw(t, T, dt, { pw: live() ? pw : 0, kn, n: friends(), side: cop() ? 'c' : 'h', pick, carry: carry() });
  },
});
/** 내 형편이 바뀜. d.x 가 있으면 자리도 옮겨진 것(자리는 공용 틀이 옮김) */
function mine(d, t) { my = Object.assign({}, d, { safeAt: t + (d.safe || 0), whAt: t + (d.wh || 0), autoAt: d.auto ? t + d.auto : 0 }); K.me.jail = d.st === 'j'; K.me.stun = d.hold ? t + d.hold : 0; if (d.st !== 'h') pick = null; }
/** 경찰이 아무도 안 보일 때: 가장 가까운 도둑이 있는 「동네 자리」만(누구인지·정확한 자리는 안 알림). 5초마다 새로 */
let beat = null, beatAt = 0;
function patrol(p, t) {
  if (p.sub === 'hide') return null; if (beat && t < beatAt) return [beat]; const me = K.me; let b = null; beat = null; for (const [id, e] of K.S.map) if (prey(id, e, t)) { const d = Math.hypot(e.x - me.x, e.z - me.z); if (!b || d < b.d) b = { d, e }; } if (!b) return null;
  let s = null; CR.SPOTS.forEach((q, i) => { const d = Math.hypot(q.x - b.e.x, q.z - b.e.z); if ((!K.W || !K.W.out(q.x, q.z, 2)) && (!s || d < s.d)) s = { d, i, q }; }); if (!s) return null; beatAt = t + 5000; return [beat = { key: 'pt' + s.i, x: s.q.x, z: s.q.z, n: s.q.n, c: '#9fc4ff', near: 4, patrol: 1 }];
}
const prey = (id, e, t) => !(e.f & 8) && !(e.f & 592) && (!(e.f & 1024) || (seen.get(id) || 0) > t) && id !== K.my();   // 경찰이 쫓을 수 있는 도둑(갇힘·잡힘·없음·연막 속은 빼고)
function knock() { K.act('k'); const t = now(); if (Q) Q.hop(K.my(), t, .3, 220); if (t > shook) { shook = t + 90; sfx('rattle', () => PK.tone(150 + Math.random() * 40, .09, 'square', .09, 0, 70)); } }
function ready() { if (Q || !K.E || !K.X) return !!Q && !!K.E; K.E.dress(WEAR); Q = K.props = props(K.E, CR, { puff: (...a) => K.X && K.X.puff(...a), wall: (x, z) => K.W && K.W.wall(x, z) }); return true; }
