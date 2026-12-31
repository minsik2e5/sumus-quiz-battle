// town-show.js — 선부동 새 맵 게임의 빔 연출. 판이 뒤집히는 큰 순간에만 카메라를 이어받아 영화처럼 보여 주고(2~4초) 돌려줌
// 규칙: 순간마다 카메라 하나 + 큰 글자 한 덩이(교실 뒤에서 읽힘). 그동안 지도·소식·안내는 비켜서고, 게임이 띄우는 가운데 큰 글자는 겹치지 않게 숨김.
// 서버가 모두에게 보낸 소식만 씀(숨은 좀비는 공개 소식이 온 뒤에만). 끄기: ?show=0
import { townFx } from '/town-fx.js';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out3 = (u) => 1 - (1 - clamp(u, 0, 1)) ** 3, io = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u, now = () => performance.now();
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** 받침에 맞는 토씨: josa('민지', '이', '가') → '가' */
const josa = (n, a, b) => { const c = String(n).replace(/[^0-9A-Za-z가-힣]+$/, '').slice(-1), k = c.charCodeAt(0); return k >= 0xAC00 && k <= 0xD7A3 ? ((k - 0xAC00) % 28 ? a : b) : /[0136-8LMNRlmnr]/.test(c) ? a : b; };
/** 큰 손글씨 색: p 글자 · q 테두리 · r 아래 두께 · u, v 카드 속 이름 */
const INK = { green: { p: '#b4f53a', q: '#2c5a0a', r: '#1b3a05', u: '#3f8f0c', v: '#e0457f' }, blue: { p: '#8fd0ff', q: '#1c3c9c', r: '#0f2468', u: '#2f6bea', v: '#8a4bd0' }, gold: { p: '#ffe14a', q: '#8a4a00', r: '#5a2e00', u: '#1e9e5e', v: '#d0761a' } };
const CSS = `#shw{position:fixed;inset:0;z-index:12;pointer-events:none;overflow:hidden;font-family:inherit}
#shw .vg{position:absolute;inset:0;opacity:0;transition:opacity .3s;background:radial-gradient(ellipse at 50% 46%,transparent 46%,var(--tone,#2a1c5e) 128%)}
#shw.on .vg{opacity:var(--vg,.8)} #shw.siren.on .vg{animation:shSi .52s linear infinite} @keyframes shSi{0%,49%{--tone:#ff3b6b;background:linear-gradient(90deg,#ff3b6bcc,transparent 26%)}50%,to{background:linear-gradient(270deg,#3b7dffcc,transparent 26%)}}
#shw .bt{position:absolute;left:0;right:0;bottom:0;height:46%;opacity:0;transition:opacity .25s;background:linear-gradient(transparent,rgba(24,14,60,.72))} #shw.on .bt{opacity:1}
#shw .tt{position:absolute;left:50%;bottom:clamp(26px,6.4vh,86px);width:max-content;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;text-align:center;font-size:clamp(54px,8.4vw,176px);line-height:1.08;font-weight:900;color:#fff;white-space:nowrap}
#shw .tt.up{bottom:auto;top:clamp(96px,17vh,190px);font-size:clamp(46px,7vw,140px)}
#shw .k{font-size:.36em;line-height:1.2;padding:.16em .7em .2em;border-radius:99px;background:var(--c,#ffe15a);color:#2c1f5c;box-shadow:0 .12em 0 rgba(20,10,50,.5);animation:shK .4s cubic-bezier(.2,1.5,.4,1) both}
#shw .m{position:relative;margin:.06em 0 .04em;letter-spacing:-.02em;animation:shM .55s .07s cubic-bezier(.2,1.7,.4,1) both} #shw .m i{position:absolute;inset:0;z-index:-1;font-style:normal;color:#2c1f5c;-webkit-text-stroke:.17em #2c1f5c;stroke-linejoin:round;text-shadow:0 .07em 0 #2c1f5c} #shw .m b{font-weight:inherit;color:var(--f,#fff)}
#shw .s{font-size:.33em;line-height:1.25;padding:.2em .8em .24em;border-radius:99px;background:rgba(28,18,72,.9);animation:shK .4s .24s cubic-bezier(.2,1.4,.4,1) both} #shw .s b{color:var(--c,#ffe15a)} #shw .k:empty,#shw .s:empty{display:none}
#shw .pp{position:absolute;inset:0}
#shw .pp .P{position:absolute;left:4.2vw;top:21vh;font-size:clamp(84px,12.6vw,250px);line-height:1;font-family:C,Ssurround,sans-serif;letter-spacing:-.03em;transform:rotate(-8deg);color:var(--p,#b4f53a);white-space:nowrap} #shw .pp .P>span{display:block;position:relative;animation:shPop .5s cubic-bezier(.2,1.9,.35,1) both} #shw .pp i{position:absolute;inset:0;font-style:normal;color:var(--q,#2c5a0a);-webkit-text-stroke:.2em var(--q,#2c5a0a);paint-order:stroke;stroke-linejoin:round;text-shadow:0 .07em 0 var(--r,#1b3a05)} #shw .pp .P b{position:relative;font-weight:400}
#shw .pp .cd{position:absolute;left:50%;bottom:clamp(22px,5vh,64px);translate:-50% 0;width:max-content;max-width:92vw;padding:.42em 1em .5em;border-radius:.8em;background:#fff;color:#2b2140;font-family:C,Ssurround,sans-serif;font-weight:400;font-size:clamp(28px,3.5vw,68px);line-height:1.2;box-shadow:0 .13em 0 #d9cfc0,0 .4em 1em rgba(20,10,50,.35);animation:shK .4s .3s cubic-bezier(.2,1.4,.4,1) both} #shw .pp .cd b{font-weight:400;color:var(--u,#3f8f0c)} #shw .pp .cd u{text-decoration:none;color:var(--v,#e0457f)}
#shw .pp.bye{opacity:0;transform:scale(1.04);transition:.2s} @keyframes shPop{from{opacity:0;transform:scale(.2) rotate(14deg)}55%{opacity:1}} #shw.pop .bt{opacity:.25}
#shw .tt.bye{opacity:0;transform:translateX(-50%) translateY(14%);transition:.22s} @keyframes shK{from{opacity:0;transform:translateY(60%) scale(.7)}} @keyframes shM{from{opacity:0;transform:scale(1.9)}40%{opacity:1}} @keyframes shIn{from{opacity:0}}
body.beam #map,body.beam #feed,body.beam #tip,body.beam #cap,body.beam #sum{transition:opacity .25s} body.beam.show-on #map,body.beam.show-on #feed,body.beam.show-on #tip,body.beam.show-on #cap,body.beam.show-on #sum,body.beam.show-on #hkBig,body.beam.show-on #ctrl,body.beam.show-say #hkBig,body.beam.show-say #tip{opacity:0!important;animation:none!important}
body.beam:not(.show-on) #sum{animation:shSum .5s cubic-bezier(.2,1.5,.4,1)} @keyframes shSum{from{opacity:0;transform:translate(-50%,-42%) scale(.86)}}
body.beam.show-line #sum{top:auto;bottom:3.4vh;transform:translateX(-50%);padding:2.2vh 3vw} @media (max-width:1100px){body.beam.show-line #sum{left:57%}} body.beam.show-line #map,body.beam.show-line #feed,body.beam.show-line #tip{opacity:0} @keyframes shLine{from{opacity:0;transform:translate(-50%,16%) scale(.9)}} body.beam.show-line:not(.show-on) #sum{animation-name:shLine}`;

/** 두 게임의 큰 순간. 돌려주는 것: { pri 세기, ms, shots [{ at, on() 볼 자리들, D [처음, 끝], el [처음, 끝], turn 도는 각, a 보고 싶은 쪽, keep, hole }], say [{ at, k, m, s, c, f }], dark, spot 빛 반지름, hop(id), tone, cls, cue [[때, 할 일]], end() } */
const BOOK = {
  zt(K, H) {
    const Z = window.ZT, { who, at, mid, names, one } = H; let first = 0; const stop = () => { const b = H.bus; return b ? { x: b.x, z: b.z } : mid(); };
    /** 정류장 지붕(유리 벽 자리로 앎)이 막차 앞을 가리는 정도 */
    const roof = (b) => { const G = (K.M.glass || []).map(([g]) => [(g[0] + g[3] + g[6] + g[9]) / 4, (g[2] + g[5] + g[8] + g[11]) / 4]).filter(g => Math.hypot(g[0] - b.x, g[1] - b.z) < 11); return ([x, z], a) => { const sx = Math.sin(a), cz = Math.cos(a); let v = 0; for (const [gx, gz] of G) for (const [px, pz] of [[x, z], [b.x, b.z], [b.at.x + b.at.dx * 3, b.at.z + b.at.dz * 3]]) { const t = (gx - px) * sx + (gz - pz) * cz; if (t > .4 && t < 11) v = Math.max(v, 1 - Math.abs((gx - px) * cz - (gz - pz) * sx) / 2.6); } return v * 1.7; }; };
    const busShot = (t0, D, el) => { const b = H.bus, q = b.at || (b.at = Z.busAt(K.M, Z.STOPS[b.d])), nx = b.x - q.x, nz = b.z - q.z, l = Math.hypot(nx, nz) || 1, a = Math.atan2(nx / l * .8 + q.dx * .75, nz / l * .8 + q.dz * .75); return { at: t0, on: () => [[q.x * .7 + b.x * .3, q.z * .7 + b.z * .3], [b.x, b.z]], D, el, a, keep: .9, turn: -.22, hole: 4.4, avoid: roof(b) }; };
    return {
      round(p) { const z = mid(p), s = window.TOWN.START; return { pri: 2, ms: 3300, shots: [{ at: 0, on: () => [[z.x, z.z]], to: [s.x, s.z], D: [52, 15], el: [1.15, .6], turn: .5, sky: 1, slow: 1 }], say: [{ at: 350, k: `${p.round}판 · 정전이에요!`, m: '좀비는 누구?', s: '10초 뒤에 드러나요', c: '#c8ff8a' }], vg: .5 }; },
      reveal(d) { first = 0; const L = d.ids.slice(0, 3), n = L.length, seg = n > 1 ? 1250 : 2700; return { pri: 5, ms: n * seg + 300, tone: '#2f8a0c', vg: .9, shots: L.map((id, i) => ({ at: i * seg, face: id, on: () => who(id), D: [6.6, 4], el: [.36, .2], hole: 1.7 })), say: L.map((id, i) => ({ at: i * seg + 60, k: i ? (i < n - 1 ? '그리고' : '마지막은') : '좀비는 바로', m: one(id) + '!', s: i === n - 1 ? '닿으면 나도 좀비. 도망쳐요!' : '', c: '#c8ff8a', f: '#d6ff9c' })), dark: .93, spot: 4.2, end: () => K.cut({ k: 'look', id: L[n - 1], ms: 1800 }) }; },
      bite(d) {
        if (d.left < 2 || !H.often()) return null; const v = one(d.id), z = one(d.by);
        return { did: H.popped, live: 1, morph: d.id, pri: 2, ms: 2450, vg: .55, cls: 'pop', tone: '#234a10', dark: .9, spot: 4.6, shots: [{ at: 0, face: d.id, off: .13, on: () => who(d.id), D: [5.4, 3.15], el: [.3, .15], hole: 1.5, ms: 1500 }], end: () => K.cut({ k: 'look', id: d.id, ms: 1200 }),
          say: [{ at: 120, pop: '변신!', ink: 'green', card: `<b>${z}</b>${josa(K.nm(d.by), '이', '가')} <u>${v}</u>${josa(K.nm(d.id), '을', '를')} 잡았어요!` }], cue: [[180, () => K.snd('turn')], [1350, () => K.snd('pop')]] };
      },
      last(d) { return H.lastOne(d.id, '마지막 한 명', '혼자 남아서 조금 빨라졌어요!'); },
      cure(d) { return { pri: 3, ms: 2600, vg: .5, tone: '#8f2a68', shots: [{ at: 0, face: d.id, on: () => who(d.id), D: [6.8, 4.6], el: [.38, .22], hole: 1.7, up: .15 }], cue: [[250, () => H.burst(d.id, { kind: 'star', n: 16, cols: ['#ff9cc8', '#ffe15a', '#ffffff'], size: .085, up: 3.6, pow: 1.7, ms: 1300 })]], say: [{ at: 60, k: `🧪 ${one(d.by)} 덕분에`, m: `${one(d.id)} 돌아왔다!`, s: '좀비가 다시 사람이 됐어요', c: '#ffb8da', f: '#ffd3e8' }], hop: (id) => id === d.id || id === d.by }; },
      sw(d, p) {
        const q = (p.pos || [])[d.i]; if (!q) return null; if (d.left > 0) { if (K.near(2.2)) return null; return { pri: 2, ms: 2700, vg: .3, shots: [{ at: 0, on: () => [q], D: [9, 33], el: [.6, 1.08], turn: .4, hole: 3, sky: 1, slow: 1 }], say: [{ at: 150, k: `${names(d.by, 2)} 해냈다!`, m: `💡 불 ${d.n}개 / ${p.swN}개`, s: d.next >= 0 ? `다음 스위치는 <b>${H.esc(Z.SPOTS[d.next].n)}</b>` : `<b>${d.left}개</b>만 더 켜면 막차!`, c: '#ffe15a' }], cue: [[250, () => K.snd('power', { at: 0 })]] }; }
        H.power = { q, t: now() }; return null;
      },   // 마지막 스위치는 막차 소식과 이어서 한 장면으로
      bus(d, p) { const z = mid(p), q = H.power ? H.power.q : [z.x, z.z], wait = Math.max(2600, (p.bus ? p.bus.in : 5000)); H.bus = { d: d.d, x: 0, z: 0, at: null }; const b = p.bus && p.bus.d === d.d ? p.bus : Object.assign({}, Z.STOPS[d.d]); H.bus.x = b.x; H.bus.z = b.z;
        const t1 = wait - 2500; return { pri: 4, ms: wait + 1700, vg: .25, dark: (ms) => mix(.62, .3, io((ms - 200) / 1200)), shots: [{ at: 0, on: () => [q], to: [z.x, z.z], D: [12, 54], el: [.6, 1.2], turn: .7, hole: 3, sky: 1, slow: 1, ms: t1 }, busShot(t1, [17, 10.5], [.4, .26])],
          say: [{ at: 100, k: '스위치를 모두 켰어요!', m: '불이 켜졌다!', c: '#ffe15a', f: '#fff3b0' }, { at: t1 + 150, k: H.esc(Z.STOPS[d.d].n) + ' 정류장', m: '🚌 막차가 와요!', c: '#ffe15a' }, { at: wait + 150, k: '문이 열렸다', m: '타면 탈출!', s: '좀비는 문 앞을 막아요', c: '#ffe15a', f: '#ffe15a' }], cue: [[120, () => K.snd('power', { at: 0 })], [wait, () => K.snd('door')]] }; },
      esc(d) { if (first) return null; return { did: () => { first = 1; }, pri: 3, ms: 1900, vg: .3, shots: [busShot(0, [11, 8.5], [.34, .26])], say: [{ at: 0, k: '첫 탈출!', m: `${one(d.id)} 탔다!`, c: '#ffe15a' }], cue: [[80, () => { const s = stop(); K.puff(s.x, 1.4, s.z, '#ffe15a', 26, 3, 1100, .9); K.snd('cheer'); }]] }; },
      over(p) {
        const s = p.sum, E = s.esc.length, gone = { k: '막차 출발!', m: `🚌 ${E}명 탈출!`, s: names(s.esc, 5), c: '#ffe15a', f: '#ffe15a' };
        if (E) { const o = H.win(s.esc, Object.assign({}, gone, { k: '사람 승리!' }), 0, null, H.bus ? 1700 : 0); if (H.bus) { const early = !!(p.bus && p.bus.out > 0); o.shots.unshift(busShot(0, [10, 14], [.24, .36])); o.say.unshift({ at: 80, k: '막차', m: early ? '🚌 모두 탔다!' : '🚌 출발!', c: '#ffe15a' }); o.cue.unshift([120, () => K.snd('horn')]); } return o; }
        return s.stay.length ? H.win(s.stay, { k: '시간 끝! 끝까지 버텼다', m: '사람 승리!', s: names(s.stay, 5), c: '#ffe15a', f: '#ffe9a0' }, 0) : H.win(at(8, 1), { k: '아무도 못 피했어요', m: '좀비 승리!', s: `첫 좀비 ${names(s.first, 3)}`, c: '#c8ff8a', f: '#d6ff9c' }, 1, '#2f8a0c'); },
      reset() { H.bus = null; H.power = null; H.line = null; first = 0; },
      back(p) { if (p.bus) { H.bus = { d: p.bus.d, x: p.bus.x, z: p.bus.z, at: null }; } },
      rush() { H.flash({ k: '서둘러요!', m: '마지막 30초!', s: '좀비도 스위치도 빨라져요', c: '#ffe15a', f: '#ffe15a' }, 2600); return null; },
    };
  },
  cr(K, H) {
    const C = window.CR, J = C.JAIL, { who, at, mid, names, one } = H; let freed = -9e9, told = 0;
    // 감옥 울타리 기둥이 서 있는 각도들(cr-3d.js 와 같은 식): 갇힌 얼굴이 기둥 뒤에 안 숨게
    const POST = (() => { const L = C.GATES.map(g => g.a).sort((a, b) => a - b), o = []; L.forEach((a, i) => { const a0 = a + .235, a1 = (i + 1 < L.length ? L[i + 1] : L[0] + TAU) - .235, n = Math.max(2, Math.round((a1 - a0) / .4)); for (let k = 0; k <= n; k++) o.push(a0 + (a1 - a0) * k / n); }); return o; })();
    const FT = C.PLACES.fountain, post = ([x, z], a) => { const px = x - J.x, pz = z - J.z, sx = Math.sin(a), cz = Math.cos(a), b = px * sx + pz * cz, l = -b + Math.sqrt(Math.max(0, b * b - (px * px + pz * pz) + J.r * J.r)), q = Math.atan2(px + sx * l, pz + cz * l); const off = (p) => Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q))), wet = Math.hypot(x + sx * 5.6 - FT.x, z + cz * 5.6 - FT.z);
      return 1.6 * Math.max(0, 1 - Math.min(...POST.map(off)) / .15) + (C.GATES.some(g => off(g.a) < .27) ? 2.4 : 0) + 2 * clamp((3.8 - wet) / 1.4, 0, 1); };   // 기둥 · 자물쇠 달린 문 · 바닥분수 물줄기 속을 피함
    const cops = () => at(8, 1), yard = (t0, D, el, a) => ({ at: t0, on: () => [[J.x, J.z]], D, el, a, keep: a == null ? .1 : .5, turn: .3, hole: 4.6 }), den = (p, i) => { const L = p.dens || [], q = L[i] || L[0]; return q ? { x: q[0], z: q[1] } : mid(p); };
    return {
      round(p) { const c = p.cops || cops(), z = mid(p), s = window.TOWN.START; return { pri: 2, ms: 4300, vg: .35, shots: [{ at: 0, on: () => [[z.x, z.z]], to: [s.x, s.z], D: [54, 17], el: [1.15, .62], turn: .45, sky: 1, slow: 1, ms: 2300 }, { at: 2300, on: () => H.group(cops()), D: [9.5, 6.6], el: [.5, .32], turn: .4, hole: 2.4 }], say: [{ at: 300, k: `${p.round}판`, m: `💎 보석 ${p.goal}개!`, s: '도둑은 보석을 <b>⛺ 아지트</b>로 날라요', c: '#ffd0e4' }, { at: 2350, k: '이번 판 경찰은', m: names(c.length ? c : cops(), 3), s: '10초 뒤에 출동해요', c: '#a9ccff', f: '#cfe2ff' }] }; },
      go() { return { pri: 4, ms: 2300, cls: 'siren', vg: .9, shots: [{ at: 0, on: () => H.group(cops()), a: () => H.ahead(cops()), keep: .8, D: [6.8, 8.6], el: [.3, .36], turn: -.3, hole: 2.4, up: .3 }], facing: (id) => cops().includes(id), say: [{ at: 0, k: '10초가 지났어요', m: '🚓 경찰 출동!', c: '#a9ccff', f: '#cfe2ff' }], cue: [[200, () => K.snd('siren')]] }; },
      free(d) { const by = (d.by || []).length > 0, t = now(); if (!by || (t - freed < 9000 && d.ids.length < 3)) return null; const q = C.out(d.a, C.V.jailR + 1.1); return { did: () => { freed = t; H.popped(); }, pri: 3, ms: 2700, vg: .4, shots: [{ at: 0, on: () => { const g = H.group(d.ids), l = g && Math.hypot(g[0][0] - q.x, g[0][1] - q.z); return g && l < 7 ? [[mix(q.x, g[0][0], .72), mix(q.z, g[0][1], .72)]] : [[q.x, q.z]]; }, D: [8, 5.7], el: [.36, .22], a: d.a, keep: .9, turn: .3, hole: 3.4, off: .11 }], cls: 'pop', say: [{ at: 60, pop: '탈옥!', ink: 'gold', card: `<b>${names(d.by, 2)}</b> 덕분에 <u>${d.ids.length}명</u>이 풀려났어요!` }], hop: (id) => d.ids.includes(id), cue: [[150, () => { K.puff(q.x, 1, q.z, '#ffe15a', 28, 3.2, 1000, .9); H.fx.burst(q.x, .6, q.z, { kind: 'star', n: 26, cols: ['#ffe15a', '#ffffff', '#ffb02e', '#a8ffbf'], size: .13, pow: 3.4, up: 4.6, ms: 1500, r: .7 }); }], [700, () => H.fx.burst(q.x, .5, q.z, { kind: 'star', n: 18, cols: ['#ffe15a', '#fff3b0'], size: .1, pow: 2.6, up: 5, ms: 1400, r: 1 })]] }; },
      catch(d) {
        if (d.left > 1) {
          if (!H.often(9000)) return null; const u = one(d.id), c = one(d.by), stars = { kind: 'star', cols: ['#7fb6ff', '#ffe15a', '#ffffff', '#4f8dff'], size: .1, pow: 2.3, up: 3.8, ms: 1300 };
          return { did: H.popped, live: 1, pri: 2, ms: 2900, vg: .55, cls: 'pop siren', tone: '#1c3c9c', dark: .85, spot: 4.6, shots: [{ at: 0, face: d.id, off: .13, on: () => who(d.id), D: [5.2, 3.9], el: [.26, .18], hole: 1.6, ms: 1050 }, { at: 1480, face: d.id, off: .1, a: () => { const q = who(d.id)[0]; return Math.atan2(q[0] - J.x, q[1] - J.z); }, keep: 1.2, avoid: post, on: () => { const q = who(d.id); return q && Math.hypot(q[0][0] - J.x, q[0][1] - J.z) < 5.2 ? q : [[J.x, J.z]]; }, D: [7.4, 5.2], el: [.34, .24], hole: 1.8 }],
            say: [{ at: 120, pop: '체포!', ink: 'blue', card: `<b>${c}</b>${josa(K.nm(d.by), '이', '가')} <u>${u}</u>${josa(K.nm(d.id), '을', '를')} 잡았어요!${d.jw ? ' 💎도 지켰어요' : ''}` }], cue: [[330, () => H.burst(d.id, Object.assign({ n: 22 }, stars), .5)], [560, () => H.burst(d.id, Object.assign({ n: 14 }, stars), 1.1)], [1880, () => H.burst(d.id, Object.assign({}, stars, { n: 18, size: .08, up: 2.8 }), .4)]] };
        }
        if (d.left !== 1) return null; const l = at(8 | 16 | 512, 0).filter(i => i !== d.id)[0]; return l && H.lastOne(l, '마지막 도둑', '친구를 구하면 뒤집을 수 있어요!'); },
      home(d, p) { const left = d.goal - d.n; if (left !== 1 || told) return null; const q = den(p, d.d); return { did: () => { told = 1; }, pri: 3, ms: 2200, vg: .4, shots: [{ at: 0, on: () => [[q.x, q.z]], D: [11, 7.4], el: [.6, .42], turn: .4, hole: 2.8 }], say: [{ at: 0, k: '도둑 승리까지', m: '💎 보석 1개!', s: '경찰은 아지트를 막아요', c: '#ffd0e4' }] }; },
      over(p) {
        const s = p.sum, r = s.win === 'r', why = s.why === 'goal' ? `보석 ${s.got}개 모두 날랐다!` : s.why === 'all' ? '도둑을 모두 잡았다!' : s.why === 'left' ? '도둑이 모두 나갔어요' : `시간 끝! 보석 ${s.got} / ${s.goal}`;
        const o = H.win(r ? s.free.concat(s.jail || []) : s.cops, { k: r ? '모두 해냈어요' : '정의는 이긴다', m: r ? '도둑 승리!' : '경찰 승리!', s: names(r ? s.free : s.cops, 5), c: r ? '#ffd0e4' : '#a9ccff', f: r ? '#ffc0dc' : '#cfe2ff' }, r ? 3 : 2, null, 1500), q = den(p, 0);
        if (r) { o.shots.unshift({ at: 0, on: () => [[q.x, q.z]], D: [7.5, 10.5], el: [.36, .5], turn: .4, hole: 2.8 }); o.say.unshift({ at: 60, k: '⛺ 아지트', m: why, c: '#ffd0e4' }); } else { o.shots.unshift(yard(0, [14, 11], [.6, .5])); o.say.unshift({ at: 60, k: '🔒 시계탑 감옥', m: why, c: '#a9ccff' }); } return o;
      },
      reset() { freed = -9e9; told = 0; H.line = null; }, hurry: 30000,
    };
  },
};

/** 선생님 화면. 공용 틀(town-host.js)이 K 를 넘겨 불러 줌 */
export function showHost(K, G) {
  if (!BOOK[G.kind] || new URLSearchParams(location.search).get('show') === '0') return null;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); const el = document.createElement('div'); el.id = 'shw'; el.innerHTML = '<div class="vg"></div><div class="bt"></div><div class="pp"></div><div class="tt"></div>'; document.body.append(el); const tt = el.lastChild, pp = tt.previousSibling, X = { draw(t, dt) { if (fx) fx.draw(t, dt); }, stop() { if (fx) fx.stop(); }, get get() { return fx || (fx = townFx(K.E)); } }, V = K.view, S = K.S;
  let cur = null, own = null, sh = null, base = null, said = -1, done = 0, byeT = 0, wide = now() + 16000, live = false, rushed = false, chase = null, sum = null, wait = null, face = null, fx = null, popAt = -9e9, late = null;   // late = 앞 장면이 끝나면 바로 이어서 보여 줄 순간 하나

  const H = {
    /** 말랑한 물건들(젤리·방울·별) */
    get fx() { return X.get; },
    /** 사람 몸 앞에서 별·방울 튀기기 */
    burst(id, o, y = .7) { const w = K.E.who.get(id); if (w) X.get.burst(w.x, y - (w.lo || 0), w.z, Object.assign({ lo: -(w.lo || 0) }, o)); },
    /** 자주 일어나는 일(잡힘): 6초에 한 번쯤만, 바쁜 장면·마지막 30초·막차 동안은 안 끼어듦 */
    often(gap = 6000) { const t = now(); return !cur && !H.bus && t - popAt > gap && (HK.phase.phase !== 'play' || K.endAt - t > 32000 || !live); }, popped() { popAt = now(); },
    esc: K.esc, bus: null, power: null, line: null, names: (a, n) => K.names(a, n), one: (id) => K.esc(K.nm(id)),
    who: (id) => { const e = S.map.get(id), w = K.E.who.get(id); return e ? [[e.x, e.z]] : w ? [[w.x, w.z]] : null; },
    /** 표시(mask)가 있는(on) · 없는 사람 id. 나간 사람은 뺌 */
    at: (mask, on) => [...S.map].filter(([, e]) => !(e.f & 64) && !!(e.f & mask) === !!on).map(([id]) => id),
    /** 지금 쓰는 동네의 가운데 */
    mid: (p) => { const z = (p || HK.phase).zone; return z ? { x: z.x, z: z.z } : { x: window.TOWN.START.x, z: window.TOWN.START.z }; },
    /** 가장 촘촘히 모인 무리의 한가운데 한 자리 */
    group(ids) { const L = ids.map(i => S.map.get(i)).filter(e => e && !(e.f & 64)); if (!L.length) return null; let b = null; for (const q of L) { const N = L.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 4.2); if (!b || N.length > b.length) b = N; } return [[b.reduce((s, o) => s + o.x, 0) / b.length, b.reduce((s, o) => s + o.z, 0) / b.length]]; },
    /** 이 사람들이 보고 있는 쪽 → 카메라가 앞모습을 잡게 */
    ahead(ids) { let x = 0, z = 0; for (const i of ids) { const w = K.E.who.get(i); if (w) { x += Math.sin(w.yaw); z += Math.cos(w.yaw); } } return Math.hypot(x, z) > .3 ? Math.atan2(x, z) : null; },
    lastOne(id, k, s) { chase = id; return { pri: 6, ms: 2900, vg: 1, tone: '#1a0f45', dark: .95, spot: 3.6, shots: [{ at: 0, on: () => H.who(id), D: [10, 5.4], el: [.62, .34], turn: .9, hole: 1.8 }], say: [{ at: 60, k, m: H.one(id) + '!', s, c: '#ffe15a', f: '#ffe9a0' }], end: () => K.cut({ k: 'chase', id, ms: 5200 }) }; },
    /** 이긴 편 발표: 어디에 있었든 학원 앞에 모두 모여 줄 서서 깡충깡충(그리기만). t0 = 앞에 다른 장면이 있으면 그 길이 */
    win(ids, say, look, tone, t0 = 0) {
      const L = ids.filter(i => HK.roster.has(i)), n = L.length, st = window.TOWN.START, a = K.front, rows = Math.ceil(n / (n <= 5 ? 5 : 6)), sa = Math.sin(a), ca = Math.cos(a), b = Math.max(0, rows - 1) * .5, ink = ['#ffe15a', '#ff9cc8', '#8fe0ff', '#b9ff8a'], pop = (q, i) => [t0 + q, () => { for (const o of [-2.6, 0, 2.6]) K.puff(st.x + ca * o + sa * .6, 2.4, st.z - sa * o + ca * .6, ink[(i + (o > 0)) % 4], 11, 3, 1300, .7); }];
      return { pri: 9, ms: t0 + 3300, vg: .35, tone, line: n ? { L, look, t0 } : null, shots: [{ at: t0, on: () => [[st.x - sa * b, st.z - ca * b]], D: [5 + rows * .7, 6.6 + rows * .95], el: [.16, .27], a, keep: 3, turn: .34, hole: 3.6, line: 1 }], say: [Object.assign({ at: t0 + 120 }, say)], cue: [[t0 + 150, () => { K.snd('fanfare'); K.snd('cheer', { at: .5 }); }], ...[250, 850, 1450, 2050].map(pop)] };
    },
  };
  const B = BOOK[G.kind](K, H);

  function say(q, up) { clearTimeout(byeT); pp.className = 'pp'; pp.innerHTML = '';
    if (q.pop) { tt.innerHTML = ''; for (const [k, v] of Object.entries(INK[q.ink])) pp.style.setProperty('--' + k, v); pp.innerHTML = `<div class="P"><span><i aria-hidden="true">${q.pop}</i><b>${q.pop}</b></span></div><div class="cd">${q.card}</div>`; return; } tt.className = 'tt' + (up ? ' up' : ''); tt.style.fontSize = ''; el.style.setProperty('--c', q.c || '#ffe15a'); el.style.setProperty('--f', q.f || '#fff'); tt.innerHTML = `<div class="k">${q.k || ''}</div><div class="m"><i aria-hidden="true">${q.m}</i><b>${q.m}</b></div><div class="s">${q.s || ''}</div>`; const w = Math.max(...[...tt.children].map(e => e.offsetWidth)), M = innerWidth * .93; if (w > M) tt.style.fontSize = parseFloat(getComputedStyle(tt).fontSize) * M / w + 'px'; }
  const bye = () => { tt.classList.add('bye'); pp.classList.add('bye'); clearTimeout(byeT); byeT = setTimeout(() => { tt.innerHTML = pp.innerHTML = ''; }, 260); };
  function play(o) { if (!o || !K.E || document.hidden) return false; const t = now(); if (cur && (o.pri < cur.pri || (o.pri === cur.pri && o.pri < 9)) && t - cur.t0 < cur.ms * .8) { if (!o.live) late = { o, t }; return false; } late = null; if (cur && cur.end && o.pri < 9) cur.end = null; cur = o; o.t0 = t; sh = null; said = -1; done = 0; face = null; X.stop(); document.body.classList.add('show-on'); el.className = 'on ' + (o.cls || ''); el.style.setProperty('--tone', o.tone || '#2a1c5e'); el.style.setProperty('--vg', o.vg ?? .6); tt.innerHTML = pp.innerHTML = ''; if (o.morph) X.get.morph(o.morph, () => o.t0, 1350); return true; }
  function stop(quiet) { if (!cur) return; const c = cur; cur = own = sh = face = null; X.stop(); document.body.classList.remove('show-on'); el.className = ''; bye(); for (const h of K.E.holes) h.w = 0; for (const w of K.E.who.values()) w.fy = null; if (!quiet && HK.phase.phase === 'play') { K.cam.till = 0; if (c.end) c.end(); } }
  /** 게임 화면은 그대로 두고 위쪽에 큰 글자만 */
  function flash(q, ms) { if (cur) { wait = [q, ms]; return; } wait = null; say(q, true); document.body.classList.add('show-say'); clearTimeout(byeT); byeT = setTimeout(() => { bye(); document.body.classList.remove('show-say'); }, ms); }

  /** 바로 옆에 스위치·천막이 있으면 그 반대쪽에서 비춤(사람이 물건 뒤에 안 숨게) */
  function beside([x, z]) { let b = null; for (const q of [...(HK.phase.pos || []), ...(HK.phase.dens || [])]) { const d = Math.hypot(x - q[0], z - q[1]); if (d < 3.4 && d > .3 && (!b || d < b.d)) b = { d, a: Math.atan2(x - q[0], z - q[1]) }; } return b ? b.a : null; }

  /** 어느 쪽에서 볼지: 처음·끝 자리에서 모두 건물에 덜 가리는 쪽. want 에서 덜 도는 쪽을 좋아함(keep) */
  function clear(P, s, want, keep) {
    let b = null; const q = s.sky || s.face ? 0 : s.turn || 0, last = [s.D[1], s.el[1], .3], L = s.sky || s.D[0] > 26 ? [last] : [[s.D[0], s.el[0], -.7], last];
    for (const e of [0, .14, .3, .48]) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; let v = 0; for (const [x, z] of P) for (const [D, el, k] of L) v += (K.hid(x, z, a + q * k, el + e, D) * 7 + K.side(x, z, a + q * k, el + e, D) * 1.8) / P.length / L.length; v += Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want))) * keep + e * 1.3 + (s.face ? block(P[0], a, s) : 0) + (s.avoid ? s.avoid(P[0], a) : 0); if (!b || v < b.v) b = { a, e, v }; }
    b.open = P.every(([x, z]) => L.every(([D, el, k]) => K.hid(x, z, b.a + q * k, el + b.e, D) < .06)); return b;   // open = 앞에 건물이 없음 → 정류장·나무까지 비치게 하지 않음
  }

  /** 얼굴 장면: 그 쪽에서 보면 다른 사람이 앞을 막는 정도. 코앞에 선 사람일수록 넓게 막음 */
  function block([x, z], a, s) { let v = 0; for (const [id, e] of S.map) { if (id === s.face || e.f & 64) continue; const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz); if (d > s.D[0] + .6 || d < .05) continue; const q = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a))), w = Math.atan2(1.05, d) + (d > s.D[1] - 1.2 ? .25 : 0); if (q < w + .3) v += 2.6 * clamp((w + .3 - q) / .3, 0, 1); } return v; }

  function run(t, dt) {
    const o = cur, ms = t - o.t0, gone = Math.min(.5, (t - (o.last || t)) / 1000); o.last = t; if (ms >= o.ms) { const q = late; stop(); if (q && live && t - q.t < 2600 && play(q.o)) { if (q.o.did) q.o.did(); return run(t, dt); } return null; }
    let i = o.shots.length - 1; while (i > 0 && o.shots[i].at > ms) i--; const s = o.shots[i];
    if (s !== sh) { if (s.line) H.line = o.line; const P = s.on(); if (!P) { stop(); return null; } sh = s; const e = s.el[1], g = P.length < 2 && !s.sky ? beside(P[0]) : null, w = s.face && K.E.who.get(s.face), b = clear(s.sky && s.to ? [s.to] : P, s, (typeof s.a === 'function' ? s.a() : s.a) ?? (w ? w.yaw : g) ?? V.a, s.keep ?? (w ? .55 : g == null ? .1 : 2.2)); base = { a: b.a, up: s.sky ? 0 : b.e, open: b.open, x: P[0][0], z: P[0][1] }; face = w ? { id: s.face, yaw: w.yaw } : null; }
    if (face) { const m = S.map.get(face.id), w = K.E.who.get(face.id); if (m && w) { if (m.v > .7) { base.a = turn(base.a, w.yaw, 1 - Math.exp(-gone * 3)); face.yaw = turn(face.yaw, w.yaw, 1 - Math.exp(-gone * 9)); } else face.yaw = turn(face.yaw, V.a - .2, 1 - Math.exp(-gone * 8)); } }
    for (; done < (o.cue || []).length && o.cue[done][0] <= ms; done++) o.cue[done][1]();   // 때가 된 소리·반짝임
    for (let k = o.say.length - 1; k >= 0; k--) if (o.say[k].at <= ms) { if (k !== said) { said = k; say(o.say[k]); } break; }
    if (o.ms - ms < 230 && !tt.classList.contains('bye')) bye();
    const P = s.on() || [[base.x, base.z]], len = (s.ms || (o.shots[i + 1] ? o.shots[i + 1].at : o.ms) - s.at), u = (ms - s.at) / len, e = s.slow ? io(u * 1.04) : out3(u * 1.15), k = 1 - Math.exp(-gone * (s.face ? 14 : 8)); let x = P[0][0], z = P[0][1]; if (P[1]) { x = (x + P[1][0]) / 2; z = (z + P[1][1]) / 2; } if (s.to) { x = mix(x, s.to[0], e); z = mix(z, s.to[1], e); base.x = x; base.z = z; } else if (u < .02) { base.x = x; base.z = z; } else { base.x += (x - base.x) * k; base.z += (z - base.z) * k; }
    const D = mix(s.D[0], s.D[1], e), el_ = mix(s.el[0], s.el[1], e) + base.up, a = base.a + (s.turn || 0) * (u - .7), ce = Math.cos(el_) * D, y = .8, c = K.E.cam; c.position.set(base.x + Math.sin(a) * ce, y + Math.sin(el_) * D, base.z + Math.cos(a) * ce); c.lookAt(base.x, y, base.z);
    V.x = base.x; V.z = base.z; V.D = D; V.el = el_; V.a = K.cam.want = a; const HL = s.to ? [[base.x, base.z]] : P; K.E.holes.forEach((h, j) => { const q = HL[j]; if (q && D < 40) h.set(q[0], .5, q[1], base.open && !s.to ? Math.min(1.5, s.hole || 1.5) : s.hole || (s.to ? 5 : 2.2)); else h.w = 0; });
    const l = K.E.lights[0]; if (o.spot) l.set(P[0][0], P[0][1], o.spot, io(ms / 400)); else l.set(base.x, base.z, 11, .5);
    own = { camera: 1, light: 1, holes: 1, off: innerWidth > innerHeight ? s.off || 0 : 0, near: D < 9 ? .7 : 1.6, up: s.up ?? (s.sky ? .1 : D < 9 ? .2 : .16), tags: { near: s.face && o.say[0].pop ? 0 : 60, k: .058, min: .7, max: D < 9 ? 1.9 : 2.4, gap: 2 } }; if (o.dark != null) own.dark = typeof o.dark === 'function' ? o.dark(ms) : o.dark * io(ms / 350); return own;
  }

  /** 판 결과 카드가 떠 있는 동안: 이긴 편이 카드 위쪽에서 계속 깡충깡충 */
  function hold(t) {
    const q = H.line, n = q.L.length, rows = Math.ceil(n / (n <= 5 ? 5 : 6)), st = window.TOWN.START, f = K.front, b = Math.max(0, rows - 1) * .5, x = st.x - Math.sin(f) * b, z = st.z - Math.cos(f) * b, a = f + .17 * Math.sin(t / 2600), D = 8.6 + rows * 1.1, e = .24, ce = Math.cos(e) * D, c = K.E.cam; c.position.set(x + Math.sin(a) * ce, .8 + Math.sin(e) * D, z + Math.cos(a) * ce); c.lookAt(x, .8, z);
    V.x = x; V.z = z; V.D = D; V.el = e; V.a = K.cam.want = a; K.E.holes.forEach((h, j) => { if (j) h.w = 0; else h.set(x, .5, z, 3.6); }); K.E.lights[0].set(x, z, 11, .5); return { camera: 1, light: 1, holes: 1, near: 1.6, up: .27, tags: { near: 60, k: .058, min: .7, max: 2, gap: 2 } };
  }

  const M = K.use({
    round(p, t, again) { B.reset(); chase = null; rushed = false; wide = t + 20000; if (again || p.sub !== 'hide') { if (B.back) B.back(p); return null; } play(B.round(p)); return null; },
    phase(p, prev) {
      live = p.phase === 'play' && p.sub !== 'tut'; if (p.phase === 'break' && prev === 'play' && p.sum && sum !== p.sum) { sum = p.sum; if (cur) stop(true); play(B.over(p)); }
      else if (!live && p.phase !== 'break' && cur) stop(true); if (p.phase === 'lobby' || p.phase === 'ready') { B.reset(); sum = null; }
    },
    e(d, t) { if (!live) return; const f = B[d.k]; if (typeof f === 'function' && ['round', 'over', 'reset', 'back'].indexOf(d.k) < 0) { const o = f(d, HK.phase, t); if (o && play(o) && o.did) o.did(); } },
    frame(p, t, dt) { if (!live && K.E && K.E.who.size) X.get.warm(); if (live && !rushed && K.endAt - t < B.hurry && K.endAt - t > 6000 && p.sub === 'hunt' && !p.bus) { rushed = true; flash({ k: '서둘러요!', m: '마지막 30초!', c: '#ffe15a', f: '#ffe15a' }, 2300); } if (wait && !cur) { if (live && K.endAt - t > 20000) flash(...wait); wait = null; } const L = !cur && !!H.line && p.phase === 'break'; document.body.classList.toggle('show-line', L); return cur ? run(t, dt) : L ? hold(t) : null; },
    draw(X_, p, t, T, dt) {
      if (face) { const w = K.E.who.get(face.id); if (w) w.m.rotation.y = face.yaw; }
      if (H.line && p.phase === 'break') { const q = H.line, n = q.L.length, st = window.TOWN.START, a = K.front, sa = Math.sin(a), ca = Math.cos(a), set = new Map(q.L.map((id, i) => [id, i])); for (const [id, w] of K.E.who) { const i = set.get(id); w.on = i != null; if (!w.on) continue; const c = K.seat(i, n); w.look = q.look; w.zom = q.look === 1 ? 1 : 0; w.jailed = false; w.x = st.x - sa * c.b + ca * c.s; w.z = st.z - ca * c.b - sa * c.s; w.yaw = a + Math.sin(T * 2.2 + i * 1.7) * .3; K.E.gait(w, 0, dt); w.m.position.y += Math.abs(Math.sin(T * 5 + i * 1.3)) * .42; } }
      if (cur && (cur.hop || cur.facing)) for (const [id, w] of K.E.who) { const m = S.map.get(id); if (!w.on || !m || (cur.facing || cur.hop)(id) === false || (face && face.id === id)) continue; const e = turn(w.fy ?? w.yaw, m.v > .7 ? w.yaw : V.a + clamp(Math.atan2(Math.sin(w.yaw - V.a), Math.cos(w.yaw - V.a)), -.5, .5), Math.min(1, dt * 6)); w.fy = e; w.m.rotation.y = e; }   // 서 있는 주인공들은 카메라를 봄
      if (cur && cur.hop) { const u = t - cur.t0; for (const [id, w] of K.E.who) if (w.on && cur.hop(id)) { const h = Math.abs(Math.sin(u / 1000 * 5.4 + String(id).charCodeAt(0) * 1.3)); w.m.position.y += h * .46; } } X.draw(t, dt); return null; },
    /** 평소 중계에 보태는 장면: 마지막 한 명은 계속 따라가고, 조용할 때 가끔 하늘에서 동네를 내려다봄 */
    shots(p, t, A, B_, want, b) {
      if (!want || H.bus) return null; if (chase != null && A.length <= 2 && A.some(q => q.id === chase)) return { k: 'chase', id: chase, by: b ? b.z.id : null, ms: 4200 };
      if (t > wide && A.length > 3 && !(b && b.d < 5)) { wide = t + 26000; const g = H.group(A.map(q => q.id)) || [[V.x, V.z]], z = H.mid(p); return { k: 'sky', id: null, x: mix(g[0][0], z.x, .5), z: mix(g[0][1], z.z, .5), D: 36, el: 1.02, ms: 3200 }; } return null;
    },
  });
  H.flash = flash; Object.assign(M, { play, stop, flash, B, H }); Object.defineProperty(M, 'cur', { get: () => cur }); return (window.SHOW = M);
}
export { BOOK };
