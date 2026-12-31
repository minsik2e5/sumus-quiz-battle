// town-tut.js — 선부동 게임 둘(좀비 동네 zt · 경찰과 도둑 cr)의 첫 판 튜토리얼. 공용 틀(town-host.js · town-play.js)이 스스로 불러와 K.use 로 붙임. 약속은 docs/town-games.md
// 시간은 서버(town-game.js 의 tut)가 재고, 무엇을 보여 주고 어떻게 판정하는지는 여기서 정함
//   빔  tutHost(K, G): 보기 장면 셋(진짜 동네에서 학생들 캐릭터가 직접 연기) → 따라 하기 판(그림·「걷기 12/18」 막대·연습하는 모두)
//   폰  tutPlay(K, G): 보기 때는 같은 설명 카드, 따라 하기 때는 한 단계씩 큰 안내와 손가락 그림. 판정은 폰이 하고 act('t', {i}) 로 알림
//       K.card({ role: 'human' }) 내 역할 카드(그림 + 할 일 세 줄. 표에 없으면 { title, lines, side }) · K.hint('bright') 처음 한 번만 뜨는 도움말(표에 없는 이름은 K.hint(이름, 글))
// 설명 글·단계·역할·도움말은 모두 아래 BOOK 표에 있음. 게임은 이름만 넘기면 됨. 폰 설명 그림은 tools/shoot-tut.js 가 찍은 것
import { T, TAU, turn, cnv } from '/zt-3d.js';
const TOWN = window.TOWN, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u)), now = () => performance.now(), pop = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), $$ = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };

const CSS = (() => { if (document.querySelector('link[href*="town-tut.css"]')) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/town-tut.css'; document.head.append(l); })();

/* ════════ 글 ════════  <b> 노랑 · <i> 초록(좀비) · <u> 파랑(경찰) · <em> 분홍 */
// 따라 하기 단계: n 이름 · t 할 일 · h 10초 뒤 더 쉬운 말 · ok 해냈을 때
const STEP = {
  walk: { n: '걷기', t: '화면 <b>왼쪽</b>을 누르고 끌어요', s: '빛나는 동그라미까지 걸어가요', h: '왼쪽 아래를 꾹 누른 채 <b>위로</b> 밀어요', ok: '잘 걸어요!' },
  look: { n: '둘러보기', t: '화면 <b>오른쪽</b>을 끌어요', s: '숨어 있는 별을 찾아요', h: '오른쪽을 누른 채 <b>옆으로</b> 쭉 밀어요', ok: '별을 찾았어요!' },
  dash: { n: '구르기', t: '<b>구르기</b> 단추를 눌러요', s: '구르는 동안은 안 잡혀요', h: '오른쪽 아래 <b>동그란 단추</b>를 톡 눌러요', ok: '휙! 멋져요!' },
  switch: { n: '스위치', t: '스위치 앞에 <b>가만히</b> 서요', s: '손을 떼고 기다리면 불이 켜져요', h: '노란 화살표를 따라가서 <b>손을 떼요</b>', ok: '불이 켜졌어요!' },
  jewel: { n: '보석', t: '보석 앞에 <b>가만히</b> 서요', s: '보석을 집어서 아지트로 가져가요', t2: '보석을 <b>아지트</b>로 가져가요', s2: '화살표를 따라가면 돼요', h: '화살표를 따라가서 <b>손을 떼요</b>', ok: '보석 1개!' },
  rescue: { n: '구출', t: '<b>감옥 문</b> 앞에서 버텨요', s: '갇힌 친구가 풀려나요', h: '화살표를 따라가서 <b>손을 떼요</b>', ok: '친구를 구했어요!' },
};
const BOOK = {
  zt: {
    steps: ['walk', 'look', 'dash', 'switch'],
    show: [['zt1', '좀비에게 <i>닿으면</i> 나도 좀비!', '구르는 동안은 안 잡혀요'], ['zt2', '스위치 앞에 <b>가만히</b> 서면 불이 켜져요', '여럿이 같이 서면 더 빨라요'], ['zt3', '불을 다 켜면 <em>막차</em>! 타면 <b>탈출</b>!', '좀비는 막차를 막아요']],
    role: {
      human: { n: '너는 사람!', c: 'h', l: ['스위치 앞에 <b>가만히</b> 서서 불을 켜요', '좀비가 오면 도망! <b>구르면</b> 안 잡혀요', '불을 다 켜면 <b>막차</b>를 타고 탈출!'] },
      hidden: { n: '쉿! 숨은 좀비', c: 'h', l: ['아직 <b>아무도 몰라요</b>. 말하지 마요', '사람 <b>옆에 붙어</b> 있어요', '정체가 드러나면 바로 <b>잡아요</b>'] },   // 색을 사람과 같게: 옆 사람이 힐끗 봐도 모르게
      zombie: { n: '너는 좀비!', c: 'z', l: ['사람에게 <b>닿으면</b> 잡아요', '<b>덮치기</b>로 확 달려들어요', '환한 곳에서는 느려져요. <b>어두운 길로!</b>'] },
    },
    hint: {
      switch: '<b>가만히 서야</b> 불이 켜져요', next: '다음 스위치가 열렸어요. <b>노란 화살표</b>를 따라가요', bright: '환한 곳에서는 <b>좀비가 느려져요</b>', dark: '환한 곳에서는 느려져요. <b>어두운 길로</b> 가요', near: '좀비가 가까우면 <b>두근두근</b>! 반대로 뛰어요', close: '아슬아슬하게 피하면 <b>3점</b>',
      prey: '<b>분홍 화살표</b>가 가까운 사람을 가리켜요', miss: '덮치기가 빗나가면 <b>잠깐 느려져요</b>', antidote: '해독제! 가까운 좀비 친구를 <b>사람으로</b> 되돌려요', drink: '음료! 5초 동안 <b>빨라져요</b>', bus: '<b>막차</b>가 와요. 초록 화살표를 따라 뛰어요', block: '사람들이 막차를 타러 와요. <b>정류장</b>을 막아요', last: '마지막 한 명! 빨라졌지만 <b>모두의 지도에</b> 보여요', king: '<b>왕좀비</b>가 됐어요! 힘은 다른 좀비와 같아요',
    },
  },
  cr: {
    steps: ['walk', 'look', 'dash', 'jewel', 'rescue'],
    show: [['cr1', '도둑은 <em>보석</em>을 <b>아지트</b>로!', '보석 앞에 가만히 서면 집어요'], ['cr2', '<u>경찰</u>에게 닿으면 <b>시계탑 감옥</b>!', '보석은 그 자리에 떨어져요'], ['cr3', '<b>감옥 문</b>이 열릴 때까지 버티면 구출!', '여럿이 같이 서면 더 빨라요']],
    role: {
      cop: { n: '너는 경찰!', c: 'p', l: ['도둑에게 <b>닿으면</b> 감옥으로!', '<b>호루라기</b>를 불면 가까운 도둑이 지도에 떠요', '감옥만 지키면 느려져요. <b>돌아다녀요!</b>'] },
      thief: { n: '너는 도둑!', c: 't', l: ['보석 앞에 <b>가만히</b> 서면 집어요', '<b>아지트</b>까지 가져가면 1개!', '친구가 잡히면 <b>감옥 문</b>을 열어요!'] },
    },
    hint: {
      jewel: '보석은 <b>가만히 서야</b> 집어요', carry: '보석을 들면 조금 느려요. <b>아지트로</b> 뛰어요', drop: '보석이 떨어졌어요. <b>누구나</b> 주울 수 있어요', smoke: '<b>연막</b>은 한 판에 한 번! 위험할 때 써요', jail: '친구가 <b>감옥 문</b>에 오면 풀려나요', tap: '화면을 <b>마구 두드리면</b> 문이 더 빨리 열려요', free: '풀려나고 <b>3초</b> 동안은 안 잡혀요', rescue: '<b>감옥 문</b> 앞에서 버티면 친구가 나와요', close: '아슬아슬하게 피하면 <b>3점</b>', near: '경찰이 가까우면 <b>두근두근</b>! 반대로 뛰어요',
      whistle: '<b>호루라기</b>를 불면 가까운 도둑이 지도에 떠요', camp: '감옥 옆에만 있으면 <b>느려져요</b>. 멀리 가 봐요', blink: '지도에서 <b>반짝이는 곳</b>에 도둑이 있어요', guard: '도둑이 많이 잡혔어요. <b>감옥</b>을 가끔 살펴요', prey: '<b>파란 화살표</b>가 가까운 도둑을 가리켜요', miss: '덮치기가 빗나가면 <b>잠깐 느려져요</b>',
    },
  },
};
/** 도움말마다 어느 편 것인지: run 쫓기는 편 · chase 쫓는 편. 안 적힌 것은 모두에게 */
const SIDE = { zt: { run: ['switch', 'next', 'bright', 'near', 'close', 'antidote', 'bus', 'last'], chase: ['dark', 'prey', 'miss', 'block', 'king'] }, cr: { run: ['jewel', 'carry', 'smoke', 'close', 'near', 'rescue'], chase: ['whistle', 'camp', 'blink', 'guard', 'prey', 'miss'] } };
const YAY = ['잘했어요!', '좋아요!', '최고예요!', '완벽해요!', '멋져요!'];

/* ════════ 그림(SVG): 손가락과 따라 하기 그림 ════════ */
const HAND = '<svg class="tt-hand" viewBox="0 0 74 78" aria-hidden="true"><path d="M21 11a7.5 7.5 0 0 1 15 0v19c1-3 4-4.8 7-4 3 .7 5 3 5 6 1.300-2.300 4-3.300 6.600-2.500 2.600.8 4.200 3 4.200 5.700 1.300-1.500 3.400-2 5.200-1.200 2 .8 3.200 2.700 3.200 4.900V53c0 12-8 20-19.500 20H42c-7.500 0-13-3.400-17-9L10.400 46.600c-2.200-3-1.700-6.800 1-8.700 2.600-1.800 6-1.300 8.200 1l1.400 1.600z" fill="#fff" stroke="#3a3046" stroke-width="3.600" stroke-linejoin="round"/><path d="M36 30v12M48 33v10M59 37v8" stroke="#d9cfe6" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
/** 폰 한 대 안에서 그 동작을 되풀이해 보여 주는 그림. 움직임은 town-tut.css 의 .d-걷기 … */
function demo(k) {
  const me = (c = '#ffb35c') => `<g class="me"><ellipse cx="0" cy="25" rx="19" ry="6" fill="#1b1440" opacity=".45"/><g class="bd"><path d="M-15-19l-1-13 12 6M15-19l1-13-12 6" fill="${c}" stroke="#3a3046" stroke-width="3" stroke-linejoin="round"/><rect x="-14" y="4" width="28" height="20" rx="11" fill="${c}" stroke="#3a3046" stroke-width="3"/><circle cy="-8" r="19" fill="${c}" stroke="#3a3046" stroke-width="3"/><path d="M-3-26v9M4-26v9" stroke="#3a3046" stroke-width="2.500" opacity=".35" stroke-linecap="round"/></g></g>`;
  const hand = (x, y) => `<g transform="translate(${x} ${y})"><g class="hd"><circle class="tp" r="20" fill="#ffe15a"/><g transform="translate(-13 -4) scale(.86)">${HAND.replace('<svg', '<svg width="74" height="78"')}</g></g></g>`, ring = '<ellipse class="rg0" rx="34" ry="13"/><ellipse class="rg" rx="34" ry="13" pathLength="100"/>';
  const gem = '<path d="M-11-6l5-7h12l5 7-11 13z" fill="#ff7ec0" stroke="#3a3046" stroke-width="2.600" stroke-linejoin="round"/><path d="M-11-6h22M-4-6l4 13 4-13" fill="none" stroke="#fff" stroke-width="1.600" opacity=".8"/>';
  const box = '<rect x="-13" y="-34" width="26" height="28" rx="5" class="sw" stroke="#3a3046" stroke-width="3"/><path d="M3-32l-10 13h6l-3 11 11-14h-7z" fill="#3a3046"/><path d="M-6-6V6M6-6V6" stroke="#3a3046" stroke-width="4"/>';
  const cage = (b) => `<g class="cage">${b}<path class="bars" d="M-24-26V14M-12-30V18M0-31V19M12-30V18M24-26V14M-24-26q24-9 48 0M-24 14q24 9 48 0" fill="none" stroke="#dfe8ff" stroke-width="4.500" stroke-linecap="round"/></g>`;
  const tent = '<path d="M-26 14L0-30l26 44z" fill="#fff3da" stroke="#3a3046" stroke-width="3" stroke-linejoin="round"/><path d="M-13 14L0-30-26 14M13 14L0-30l26 44" fill="#ff7ea9"/><path d="M-8 14L0-6 8 14z" fill="#3a3046"/>';
  const btn = '<circle class="bt" cx="152" cy="282" r="26" fill="#ff5f93" stroke="#fff" stroke-width="3"/><text x="152" y="287" text-anchor="middle" font-size="13" fill="#fff" font-weight="900">구르기</text>', joy = '<g transform="translate(56 262)"><circle r="33" fill="#fff" opacity=".18" stroke="#fff" stroke-width="3"/><circle class="kn" r="15" fill="#fff"/></g>', star = '<path d="M0-17l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd84d" stroke="#3a3046" stroke-width="3" stroke-linejoin="round"/>';
  const road = '<path d="M0 118h200v212H0z" fill="#6a5cb8"/><path d="M78 118h44l62 212H16z" fill="#8478cf"/><path d="M100 126v20M100 160v26M100 204v34M100 262v50" stroke="#fff" stroke-width="5" opacity=".5" stroke-linecap="round"/><path d="M0 118V74h34v44M40 118V50h30v68M132 118V58h30v60M168 118V80h32v38" fill="#4a3f94"/><path d="M8 84h8v8H8zM20 84h8v8h-8zM48 60h8v8h-8zM48 76h8v8h-8zM140 70h8v8h-8zM152 86h6v8h-6zM176 92h8v8h-8z" fill="#ffd98a"/>';
  const S = {
    walk: `<g class="wd">${road}</g><g transform="translate(100 150)"><g class="tg">${ring}</g></g><g transform="translate(100 206)">${me()}</g>${joy}${hand(56, 262)}`,
    look: `<g class="wd2">${road}<g transform="translate(262 150)"><g class="st">${star}</g></g><path d="M200 118h160v212H200z" fill="#6a5cb8"/><path d="M206 118V62h34v56M300 118V54h34v64" fill="#4a3f94"/><g transform="translate(262 150)"><g class="st">${star}</g></g></g><g transform="translate(100 206)">${me()}</g>${hand(132, 262)}`,
    dash: `<g class="wd">${road}</g><g transform="translate(100 206)">${me()}</g>${btn}${hand(152, 282)}`,
    switch: `${road}<g transform="translate(100 168)">${ring}${box}</g><rect class="lit" width="200" height="330" fill="#ffe9a6"/><g transform="translate(100 196)">${me()}</g>`,
    jewel: `${road}<g transform="translate(58 214)">${ring}</g><g transform="translate(150 158)">${tent}</g><g class="go">${me()}<g class="gm">${gem}</g></g>`,
    rescue: `${road}<g transform="translate(100 158)">${cage(`<g transform="translate(0 -2) scale(.72)"><g class="fr">${me('#8fd3ff')}</g></g>`)}</g><g transform="translate(100 222)">${ring}${me()}</g>`,
  };
  return `<svg class="tt-demo d-${k}" viewBox="0 0 220 350" aria-hidden="true"><rect x="5" y="5" width="210" height="340" rx="28" fill="#3a3046"/><svg x="10" y="10" width="200" height="330" viewBox="0 0 200 330"><defs><clipPath id="ttc"><rect width="200" height="330" rx="23"/></clipPath></defs><g clip-path="url(#ttc)"><rect width="200" height="330" fill="#39307f"/>${S[k] || S.walk}</g></svg></svg>`;
}

/* ════════ 튜토리얼 물건 (한 번 만들어 두고 쓸 때만 보임) ════════ */
function toys(E) {
  const { scene } = E, B = [], list = [];
  const cell = (c, i, f) => { c.save(); c.translate(i % 4 * 128 + 64, (i >> 2) * 128 + 64); f(c); c.restore(); };
  // 말풍선 여덟: ! ? ♥ · 자물쇠와 차오르는 고리 셋(문이 열리는 중) · 별 ♪
  const face = cnv(512, 256, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    ['!', '?', '♥', '', '', '', '★', '♪'].forEach((s, i) => cell(c, i, (x) => {
      if (i === 6) { x.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 24 : 53; x.lineTo(Math.cos(a) * r, Math.sin(a) * r + 4); } x.closePath(); x.lineWidth = 15; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#ffcb2e'; x.fill(); x.fillStyle = '#ffe88a'; x.beginPath(); x.ellipse(-9, -10, 13, 8, -.6, 0, 7); x.fill(); return; }
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, -7, 53, 46, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(-15, 30); x.lineTo(2, 60); x.lineTo(17, 28); x.fill();
      if (i > 2 && i < 6) {   // 게임에서 문 위에 뜨는 고리와 같은 뜻: 버티는 만큼 차오름
        const u = [.3, .62, .94][i - 3], arc = (v, c) => { x.beginPath(); x.arc(0, -7, 34, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2); x.lineWidth = 11; x.lineCap = 'round'; x.strokeStyle = c; x.stroke(); }; arc(1, '#eadff5'); arc(u, '#ff8a1e');
        x.beginPath(); x.arc(0, -13, 8.5, Math.PI, 0); x.lineWidth = 5.5; x.lineCap = 'butt'; x.strokeStyle = '#6a5cd0'; x.stroke(); x.fillStyle = '#6a5cd0'; x.beginPath(); x.roundRect ? x.roundRect(-14, -13, 28, 21, 5) : x.rect(-14, -13, 28, 21); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -3, 3.6, 0, 7); x.fill(); return;
      }
      x.fillStyle = ['#ff3f6e', '#6a5cd0', '#ff5f93', '', '', '', '', '#22a884'][i]; x.font = '900 68px C, Ssurround, sans-serif'; x.fillText(s, 0, -3);
    }));
  }, 1);
  const soft = cnv(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const beam = cnv(32, 128, (c) => { const g = c.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(.12, 'rgba(255,255,255,.8)'); g.addColorStop(.6, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 128); c.globalCompositeOperation = 'destination-in'; const h = c.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(0, 0, 32, 128); });
  const mk = (n, map, q) => { const b = E.boards(n, map, q); b.i = 0; b.mesh.visible = false; B.push(b); return b; };
  const bub = mk(8, face, { order: 8, fade: 0, top: 1 }), glo = mk(8, soft, { add: 1, order: 5, fade: 0 }), bea = mk(3, beam, { mode: 2, add: 1, order: 4, fade: 0 });
  // 바닥 동그라미: 색 = vC.rgb, 찬 만큼 = vC.a
  const rin = mk(4, null, { mode: 1, order: 2, fade: 0, frag: 'float r = length(vQ), a = fract(atan(vQ.x, vQ.y) / 6.28318 + 1.), p = step(a, vC.a) * step(.001, vC.a), e = smoothstep(.80, .83, r) * (1. - smoothstep(.96, 1., r)), h = 1. - smoothstep(.80, .84, r); vec4 c = vec4(mix(mix(vC.rgb, vec3(1.), .35), vC.rgb, p), e * mix(.62, 1., p) + h * (.10 + .20 * r * r + .22 * p));' });
  const set = (b, x, y, z, w, h, c, a) => { const i = b.i++; if (i >= b.n) return; b.P.setXYZ(i, x, y, z); b.S.setXY(i, w, h); if (c) { const k = col(c); b.C.setXYZW(i, k.r, k.g, k.b, a); } return i; }, C = new Map(), col = (c) => { if (!C.has(c)) C.set(c, new T.Color(c)); return C.get(c); };
  const flat = (g, f) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const N = g.attributes.normal, n = N.count, c = new Float32Array(n * 3), k = new T.Color(); for (let i = 0; i < n; i++) { f(k, i / 3 | 0, N.getX(i), N.getY(i), N.getZ(i)); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }, vm = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const keep = (o) => { o.visible = false; scene.add(o); list.push(o); return o; };
  const Q = {
    /** 매 장면 처음에: 모두 치움 */
    clear() { for (const b of B) b.i = 0; for (const o of list) o.visible = false; },
    /** 매 장면 끝에: 쓴 것만 보임 */
    flush() { for (const b of B) { b.mesh.visible = b.i > 0; if (!b.i && !b.was) continue; b.was = b.i; for (let i = b.i; i < b.n; i++) b.S.setXY(i, 0, 0); b.flush(); b.B.needsUpdate = true; } },
    say(k, x, y, z, s = 1) { const i = set(bub, x, y, z, s, s, '#fff', 1); if (i != null) bub.B.setXYZW(i, k % 4 / 4, k > 3 ? 0 : .5, .25, .5); },   // k 번 말풍선
    glow(x, y, z, s, c, a = 1) { set(glo, x, y, z, s, s, c, a); }, beam(x, z, w, h, c, a) { set(bea, x, .1, z, w, h, c, a); }, ring(x, z, r, c, p = 0) { set(rin, x, .06, z, r * 2, r * 2, c, p); },
    /** 폰 연습용 작은 감옥(진짜 감옥은 시계탑에만 있어서). r 반지름 · 문은 gy 쪽(각), open 0~1 만큼 올라감 */
    jail(x, z, r, gy, open, up = 1) {
      const key = '_jail' + r; const g = Q[key] || (Q[key] = keep((() => {
        const o = new T.Group(), n = Math.round(r * 6.4), h = r > 2 ? 1.65 : 1.45, w = r > 2 ? .055 : .042, G = Math.max(.34, 1.05 / r), gate = new T.Group(), bar = (p, i) => { const q = new T.CylinderGeometry(w, w, h, 7).toNonIndexed(); q.translate(Math.sin(p) * r, h / 2, Math.cos(p) * r); return q; }, at = [[], [], []];
        for (let i = 0; i < n; i++) { const p = (i + .5) / n * TAU; at[Math.abs(Math.atan2(Math.sin(p), Math.cos(p))) < G ? 1 : 0].push(bar(p, i)); }
        const rail = (y, a, l) => { const q = new T.TorusGeometry(r, w * 1.25, 6, Math.max(8, Math.round(l * 9)), l).toNonIndexed(); q.rotateX(Math.PI / 2); q.rotateY(a); q.translate(0, y, 0); return q; };   // 눕힌 고리: 각 0 = +x 쪽
        for (const y of [.16, h - .1]) { at[2].push(rail(y, Math.PI / 2 - G, TAU - G * 2)); at[1].push(rail(y, Math.PI / 2 + G, G * 2)); }
        const join = (l) => { const m = l.reduce((a, q) => a + q.attributes.position.count, 0), P = new Float32Array(m * 3); let i = 0; for (const q of l) { P.set(q.attributes.position.array, i); i += q.attributes.position.count * 3; } const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(P, 3)); return q; };
        const tone = (c) => (k, i, a, b, d) => k.set(c).multiplyScalar(.58 + .42 * clamp(.5 + b * .4 + d * .3 - a * .3, 0, 1)); o.add(new T.Mesh(flat(join(at[0]), tone('#fbf6ff')), vm), new T.Mesh(flat(join(at[2]), tone('#4a80ff')), vm)); gate.add(new T.Mesh(flat(join(at[1]), tone('#ffd76a')), vm)); o.add(gate); o.userData.gate = gate; o.userData.h = h; return o;
      })()));
      g.visible = true; g.position.set(x, -(1 - up) * 2, z); g.rotation.y = gy; g.userData.gate.position.y = open * g.userData.h * 1.08; return g;
    },
  };
  return Q;
}

/** 게임이 쓰는 진짜 물건을 빌려 씀: 좀비 동네는 zt-things.js(전기함·막차), 경찰과 도둑은 게임이 만들어 둔 K.props(보석·천막·감옥·새장). 배운 모양이 게임에서도 그대로 보이게 */
function things(K, kind, big) {
  let W = null, asked = 0, set = '', used = 0; const none = new Map(), zt = kind === 'zt', me = {
    get on() { if (zt && !asked && K.E) { asked = 1; import('/zt-things.js').then(m => { W = m.ztThings(K.E, window.ZT.V, { big }); }).catch(e => console.warn('튜토리얼 물건', e.message)); } return zt ? W : (W = K.props || null); },
    /** 좀비 동네. o = { sw: [x, z, 켜짐, 찬 정도 0~1], bus: [막차, 온 정도, 떠난 정도], eye, to: 전기함이 볼 쪽(각) } */
    zt(o, T_, dt) { if (!me.on) return; used = 1; const w = o.sw, a = o.to; W.draw({ pos: w ? [[w[0], w[1]]] : [], lit: w ? [w[2]] : [], pw: w ? [w[3] * 100] : [], items: [], W: w && a != null ? { wall: (x, z) => (x - w[0]) * Math.sin(a) + (z - w[1]) * Math.cos(a) < .9 * Math.hypot(x - w[0], z - w[1]) } : K.W, eye: o.eye || { x: 0, z: 0 }, map: none, last: '', king: '', name: () => '', my: '', T: T_, dt, sw: !!w, live: true, bus: o.bus || null }); },
    /** 경찰과 도둑. p = 게임 단계 소식처럼 { jw, dens }, q = 그리는 값(cr-3d.js 의 draw) */
    cr(p, q, T_, dt) { if (!me.on) return; used = 1; W.hold = true; const k = JSON.stringify(p); if (k !== set) { set = k; W.set(p, now(), true); } W.draw(now(), T_, dt, Object.assign({ labels: false, side: '', lamp: 1 }, q)); },
    hold() { if (!zt && me.on) W.hold = true; },
    off() { if (!used || !W) return; used = 0; set = ''; if (zt) W.draw({ pos: [], lit: [], pw: [], items: [], W: null, eye: { x: 0, z: 0 }, map: none, last: '', king: '', name: () => '', my: '', T: 0, dt: 0, sw: false, live: false, bus: null }); else { W.set({}, now(), false); W.hold = false; } },
  }; return me;
}

/* ════════ 빔: 보기 장면 ════════ */
/** [[ms, r, d], …] 을 부드럽게 이은 길. 같은 자리를 두 번 적으면 그동안 멈춤 */
function way(P) {
  const n = P.length, same = (a, b) => a[1] === b[1] && a[2] === b[2], tan = (i, k) => { const a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(n - 1, i + 1)]; return (i && same(a, b)) || (i < n - 1 && same(b, c)) ? 0 : (c[k] - a[k]) / (c[0] - a[0] || 1); };
  return (t) => { if (n < 2 || t <= P[0][0]) return [P[0][1], P[0][2]]; if (t >= P[n - 1][0]) return [P[n - 1][1], P[n - 1][2]]; let i = 1; while (P[i][0] < t) i++; const a = P[i - 1], b = P[i], h = b[0] - a[0], u = (t - a[0]) / h, v = 1 - u; return [1, 2].map(k => a[k] * v * v * (1 + 2 * u) + tan(i - 1, k) * h * u * v * v + b[k] * u * u * (3 - 2 * u) - tan(i, k) * h * u * u * v); };
}
const inn = (l, t) => (l || []).some(([a, b]) => t >= a && t < b);

// 장면마다: o 자리 · a 카메라 쪽(각) · n 나오는 사람 수 · 화면 오른쪽 r, 카메라 쪽 d 로 자리를 적음 · run 은 매 프레임(시각 c.t = 0~6500ms)
const SCENE = {
  zt1: { o: [-22, -42], a: -1.7, n: 3, run(c) {
    const B = 2650; c.dark(.74); c.act(0, { p: V.a, z: B + 830, face: [[B, B + 1500, 0], [4350, 5250, 0]], hop: [[4350, 5150]], up: [[4350, 5150]] }); c.act(1, { p: V.b, zom: 1, face: [[4350, 5250, 0]], hop: [[4450, 5150]] }); c.act(2, { p: V.c, face: [[2900, 3900, -.5]] });
    c.cue(150, () => c.snd('groan')); c.cue(B - 420, () => { c.fx(1, 'lunge', 480); c.snd('lunge'); }); c.cue(B, () => { c.fx(0, 'turn', 1500); c.puff(0, '#9dff5a', 26, 2.6); c.snd('bite'); }); c.cue(B + 830, () => { c.puff(0, '#c8ff8a', 22, 2); c.snd('turn'); }); c.cue(3000, () => c.snd('pop')); c.cue(5250, () => c.snd('groan'));
    if (c.in(1200, B)) c.say(0, 0, 1200); if (c.in(2950, 4100)) c.say(2, 0, 2950); c.light(0, 9.5, .66); c.see([0]);
    c.cam([[0, 1.6, -.8, 10.5, .30, .10], [1500, .4, 0, 8.4, .27, .04], [B, -.7, 1.2, 5.6, .22, -.05], [4300, -.4, 1.1, 5.9, .22, -.10], [6500, 1.4, .2, 9.4, .30, .06]]);
  } },
  zt2: { o: [-3, -11], a: -2.6, n: 3, run(c) {
    const L = 4150, u = clamp((c.t - 1750) / (L - 1750), 0, 1), on = c.t >= L, [sx, sz] = c.at(1.7, -1.7); c.dark(.93 - .85 * ease((c.t - L) / 1000)); c.switch(sx, sz, on ? 1 : 0, u);
    c.act(0, { p: V.d, face: [[1500, L + 250, 2.35], [L + 250, 6500, .3]], hop: [[L + 300, 6300]], up: [[L + 300, 6300]] }); c.act(1, { p: V.e, face: [[1700, L + 250, -2.3], [L + 250, 6500, -.3]], hop: [[L + 420, 6300]], up: [[L + 420, 6300]] }); c.act(2, { p: V.f, face: [[2300, L + 250, 2.6], [L + 250, 6500, 0]], hop: [[L + 200, 6300]], up: [[L + 200, 6300]] });
    if (on) c.Q.glow(sx, 1.1, sz, 3.4 + 5 * ease((c.t - L) / 500) * (1 - ease((c.t - L - 500) / 900)), '#ffe08a', .8);
    c.cue(1750, () => c.snd('charge', { ms: L - 1750 })); c.cue(L, () => { c.puff([sx, 1.3, sz], '#ffe27a', 40, 3.2, 1200); c.snd('switch'); c.snd('power', { at: .12 }); }); c.cue(L + 700, () => c.snd('cheer'));
    const G = 5 + 26 * ease((c.t - L) / 1100); c.lit(sx, sz, on ? G : 3.2 + u * 1.4, on ? 1 : .25 + u * .5); c.light(0, 5, .42); c.see([0, 1]);
    c.cam([[0, .6, -1, 9.4, .26, .06], [1900, 1.6, -1.5, 6.7, .20, .02], [L, 1.7, -1.6, 5.7, .18, -.02], [5300, 1.6, -2.2, 9.6, .20, .02], [6500, 1.6, -2.4, 10.4, .22, .05]]);
  } },
  zt3: { o: [-7.5, -13.1], a: -2.45, n: 4, run(c) {
    c.dark(.10); const s = c.at(0, 0), b = { x: s[0], z: s[1], at: { x: s[0], z: s[1], yaw: 2.41, dx: Math.sin(2.41), dz: Math.cos(2.41) } }, G = 4500, u = clamp(.42 + c.t / 2300 * .58, 0, 1), go = clamp((c.t - G) / 2300, 0, 1); c.bus(b, u, go);
    c.act(0, { p: V.g, off: [[3050, 9e3]] }); c.act(1, { p: V.h, off: [[3450, 9e3]] }); c.act(2, { p: V.i, off: [[4050, 9e3]] }); c.act(3, { p: V.j, zom: 1, face: [[4900, 6500, 2.3]], hop: [[5150, 6500]] });
    c.cue(60, () => c.snd('bus')); c.cue(2300, () => c.snd('door')); for (const [i, t] of [[0, 3050], [1, 3450], [2, 4050]]) c.cue(t, () => { c.puff(i, '#ffe27a', 16, 1.8); c.snd('board'); }); c.cue(3900, () => { c.fx(3, 'lunge', 520); c.snd('lunge'); }); c.cue(G, () => c.snd('horn')); c.cue(5000, () => c.snd('groan'));
    if (c.in(5050, 6500)) c.say(3, 1, 5050); if (c.in(G + 100, 6500)) { const q = 40 * go * go, x = s[0] + b.at.dx * q, z = s[1] + b.at.dz * q; c.Q.say(2, x, 3.1, z, 1.7 * pop((c.t - G - 100) / 300)); } c.see([0, 2]);
    c.cam([[0, -.4, .7, 10.6, .25, -.36], [2300, -.6, .9, 8.3, .21, -.48], [G, -.5, .9, 7.8, .20, -.52], [6500, -.9, .9, 8.7, .22, -.53]]);   // 막차 앞얼굴이 보이고 가로등·나무가 문을 안 가리는 쪽
  } },
  cr1: { o: [-13.7, -74.3], a: 4.85, n: 2, run(c) {
    c.dark(.12); const [jx, jz] = c.at(1.6, -.9), [tx, tz] = c.at(-2.5, -.5), P = 2350, D = 4550, [x, , z] = c.pos(0);
    c.act(0, { p: V.k, look: 3, face: [[1000, P + 150, -.6], [D, 6500, 0]], tag: [[0, P], [D, 9e3]], hop: [[D + 100, 6300]], up: [[P, P + 500], [D + 100, 6300]] }); c.act(1, { p: V.l, look: 2, face: [[5000, 6500, -.9]] });
    c.props({ jw: c.t < D ? [[jx, jz, 0, c.t < P ? 0 : 1, c.t < P ? '' : c.id(0), 0]] : [], dens: [[tx, tz]] }, { pick: { k: 0, p: clamp((c.t - 1000) / (P - 1000), 0, 1) }, carry: c.in(P, D) });
    c.cue(1000, () => c.snd('charge', { ms: P - 1000 })); c.cue(P, () => { c.puff([jx, .8, jz], '#ff9fdc', 24, 2.2); c.snd('jewel'); }); c.cue(3150, () => { c.fx(0, 'roll', 470); c.snd('roll'); }); c.cue(D, () => c.real('home', 0, 0, 0, { x, y: 1.7, z }, now())); c.cue(D + 400, () => { c.puff([tx, 1.2, tz], '#ffd23f', 40, 3, 1200); c.snd('score'); }); c.cue(5250, () => c.snd('pop'));
    if (c.in(5200, 6500)) c.say(1, 1, 5200); if (c.in(D + 700, 6500)) c.say(0, 2, D + 700); c.see([0]);
    c.cam([[0, 1.6, -.4, 7.8, .24, -.12], [P, 1.2, -.4, 5.8, .19, -.05], [D - 300, -1.2, .2, 6.6, .20, .02], [6500, -.8, 0, 8, .24, .06]]);
  } },
  // 감옥 장면 둘은 진짜 시계탑 감옥의 같은 문 앞(문 = 카메라 쪽 4.5). 잡히면 새장, 갇히면 위에서 톡, 문이 열리면 꽃가루까지 게임 그대로
  cr2: { o: [-28.45, -40.65], a: 2.3, n: 2, run(c) {
    c.dark(.12); const B = 2450, J = 3650; c.act(0, { p: c.t < J ? V.m : V.n, look: 3, face: [[B, J, -.4], [J, 5000, -.2], [5000, 6500, .4]], tag: [[B + 250, 9e3]], jail: J }); c.act(1, { p: V.o, look: 2, face: [[B + 300, 6500, .5]], hop: [[J + 300, 4700]] });
    const [x, , z] = c.pos(0), [gx, gz] = c.at(-6.1, 4.5); c.props({ jw: [[gx, gz, 0, c.t < B ? 1 : 2, c.t < B ? c.id(0) : '', 0]], dens: [] }, { n: c.t > J ? 1 : 0, kn: c.t > J + 1300 ? 45 : 0 });
    c.cue(300, () => c.snd('whistle')); c.cue(500, () => c.snd('siren')); c.cue(B - 380, () => { c.fx(1, 'lunge', 470); c.snd('lunge'); }); c.cue(B, () => { c.puff(0, '#8fd0ff', 26, 2.4); c.snd('catch'); c.real('catch', c.id(0), x, z, now()); }); c.cue(J, () => { c.real('jailed', c.id(0), now()); c.snd('gate'); });
    if (c.in(900, B)) c.say(0, 0, 900); if (c.in(J + 1500, 6500)) c.say(0, 1, J + 1500); c.see([0]);
    c.cam([[0, -6, 1.6, 9.6, .28, -.10], [B, -5.4, 3.2, 6.6, .22, -.04], [J - 200, -4.6, 3.2, 7, .24, -.02], [J + 800, -1.5, 3.7, 7.5, .27, .06], [6500, -1.2, 3.5, 8.6, .30, .12]]);
  } },
  cr3: { o: [-28.45, -40.65], a: 2.3, n: 4, run(c) {
    c.dark(.12); const S = 1450, F = 4300, u = clamp((c.t - S) / (F - S), 0, 1);
    c.act(0, { p: V.p, look: 3, face: [[S, F, Math.PI]] }); c.act(1, { p: V.q, look: 3, face: [[0, F, 0]], up: [[1500, F]], jail: [0, F] }); c.act(2, { p: V.r, look: 3, face: [[0, F, 0]], up: [[1700, F]], jail: [0, F] }); c.act(3, { p: V.s, look: 2 });
    c.props({ jw: [], dens: [] }, { n: c.t < F ? 2 : 0, pw: c.t < F ? u * 100 : 0, kn: c.in(S, F) ? 80 : 0 }); for (let i = 0; i < 3; i++) { const t0 = S + 60 + i * 950; if (c.in(t0, t0 + 880)) c.say(0, 3 + i, t0); c.cue(t0, () => { c.snd('tick', { n: i }); c.snd('shake', .5); }); }
    c.cue(F, () => { c.real('open', c.a, [c.id(1), c.id(2)], now(), true); c.snd('break'); }); c.cue(F + 350, () => c.snd('cheer')); c.cue(5100, () => c.snd('whistle')); if (c.in(5000, 6500)) c.say(3, 0, 5000); c.see([0, 1]);
    c.cam([[0, .6, 3.8, 10, .30, .12], [S + 300, .1, 4.9, 7.8, .25, .05], [F, 0, 4.9, 7.1, .24, 0], [6500, -1.6, 5, 9.2, .27, -.08]]);
  } },
};
// 걷는 길 [ms, 오른쪽, 카메라 쪽]
const V = Object.fromEntries(Object.entries({
  a: [[0, 5.6, -2.2], [900, 2.8, -1.4], [1800, .6, .2], [2650, -1.1, 1.5], [2700, -1.1, 1.5], [5250, -1.1, 1.5], [6500, 2.6, -.2]], b: [[0, 9, -2.6], [900, 5.2, -2.2], [1800, 2.1, -.7], [2650, -.35, 1.15], [2750, -.35, 1.15], [5250, -.35, 1.15], [6500, 3.4, -.8]], c: [[0, 3.6, -2.6], [2500, 3.4, -2.6], [2600, 3.4, -2.6], [3900, 3.4, -2.6], [5000, 6, -1.8], [6500, 10, -1.4]],
  d: [[0, -6, -.2], [1500, .1, -1.5], [1600, .1, -1.5], [6500, .1, -1.5]], e: [[0, 7.5, -.6], [1700, 2.95, -1.1], [1800, 2.95, -1.1], [6500, 2.95, -1.1]], f: [[0, -7.4, 1.2], [2300, .95, -.35], [2400, .95, -.35], [6500, .95, -.35]],
  g: [[0, -5.4, 2.6], [1900, -.2, 1.9], [2300, 0, 1.8], [2500, 0, 1.8], [3050, -.1, 1]], h: [[0, -7.4, 3], [2200, -1.3, 2.5], [2750, -1.2, 2.4], [2850, -1.2, 2.4], [3450, -.1, 1]], i: [[0, -9.6, 1.6], [2300, -4.2, 1.9], [4050, -.1, 1]], j: [[0, -13.5, 1.8], [2400, -7.2, 1.9], [3900, -2.3, 2.1], [4500, -.2, 1.9], [4600, -.2, 1.9], [6500, -.2, 1.9]],
  k: [[0, 6.4, .9], [1000, 2.1, -.2], [1100, 2.1, -.2], [2350, 2.1, -.2], [3500, 0, .8], [4550, -1.35, 1.1], [4650, -1.35, 1.1], [6500, -1.35, 1.1]], l: [[0, 13, 1.6], [2600, 9, 1.4], [5000, 1.5, .3], [5100, 1.5, .3], [6500, 1.5, .3]],
  m: [[0, -9.4, -1.4], [1200, -7.7, 2.3], [2450, -5, 3.9], [2500, -5, 3.9], [3650, -5, 3.9]], n: [[3650, -.6, 3.45], [5100, -.6, 3.45], [5800, .65, 3.4], [5900, .65, 3.4], [6500, .3, 3.45]], o: [[0, -11.4, -3.2], [1200, -9.4, 0.9], [2450, -5.85, 3.5], [2600, -5.85, 3.5], [3300, -5.85, 3.5], [4100, -3.5, 5.7], [4200, -3.5, 5.7], [6500, -3.5, 5.7]],
  p: [[0, -4, 8.4], [1450, 0, 5.7], [1500, 0, 5.7], [4500, 0, 5.7], [5300, -2, 6.7], [6500, -5.8, 6.6]], q: [[0, -.62, 3.55], [4400, -.62, 3.55], [5000, -.3, 5.1], [6500, -3.8, 6.1]], r: [[0, .7, 3.55], [4550, .7, 3.55], [5200, .35, 5], [6500, -1.9, 6.4]], s: [[0, 13, -1], [4300, 12.5, -.6], [4900, 10.4, 1], [6500, 5.2, 5]],
}).map(([k, v]) => [k, way(v)]));

/** 빔 화면 */
export function tutHost(K, G) {
  const C = BOOK[G.kind], S = K.S, snd = (n, o) => K.snd(n, o); if (!C) return null; let P = null, mode = '', base = 0, tryAt = 0, Q = null, scn = -1, last = 0, cast = [], acts = [], late = [], own = null, el = null, hop = new Map(), done = new Map(), tn = {}, by = [], shown = '', dingAt = 0;
  const W = things(K, G.kind, 1.3); let sw = null, bus = null;
  const box = () => { if (el) return el; el = $$(`<div id="tutH" class="hidden"><div class="iris"></div><div class="hd"><span class="ey">처음이니까 같이 배워요</span><span class="dt">${C.show.map(() => '<i></i>').join('')}</span><button class="sk" type="button">건너뛰기</button></div><div class="cap"><span class="no"></span><div class="tx"><h2></h2><p></p></div></div><aside class="try"><h2>폰으로 <em>따라 해</em> 봐요</h2><div class="dm"></div><div class="nw"><b></b><p></p></div><ol>${C.steps.map(k => `<li data-k="${k}"><span>${STEP[k].n}</span><u><s></s></u><b></b></li>`).join('')}</ol><div class="hp"></div></aside><div class="gg hidden"><span>준비 끝!</span>이제 진짜 시작!</div></div>`); document.body.append(el); el.querySelector('.sk').onmousedown = (e) => e.preventDefault(); el.querySelector('.sk').onclick = () => { snd('tap'); HK.hostAct('skip'); }; return el; }, q = (s) => box().querySelector(s);

  function phase(p) {
    P = p; const u = p.phase === 'play' && p.sub === 'tut' ? p.tut : null, t = now(); if (!u) { if (mode) stop(); return; }
    tryAt = t + u.tryIn; base = tryAt - u.show * u.showMs; if (!mode) { hop.clear(); done.clear(); tn = {}; shown = ''; scn = -1; last = 0; box().classList.remove('hidden'); document.body.classList.add('tut-on'); }
    const m = u.over ? 'over' : t < tryAt ? 'show' : 'try'; if (m !== mode) enter(m); by = u.by || []; board(u);
  }
  function enter(m) { const was = mode; mode = m; box().className = 'm-' + m; document.body.classList.toggle('tut-show', m === 'show'); q('.gg').classList.toggle('hidden', m !== 'over'); if (m === 'try') { leaveShow(); if (was === 'show') iris(); snd('ready'); } if (m === 'over') { leaveShow(); snd('fanfare'); for (const id of S.map.keys()) hop.set(id, now() + Math.random() * 500); } }
  function stop() { leaveShow(); mode = ''; box().classList.add('hidden'); document.body.classList.remove('tut-on', 'tut-show'); if (Q) { Q.clear(); Q.flush(); } }
  function leaveShow() { late = []; if (K.E) for (const a of acts.flat()) K.E.drop(a.id); acts = []; cast = []; W.off(); if (K.E) for (const l of K.E.lights) l.w = 0; scn = -1; }
  const iris = () => { const i = q('.iris'); i.classList.remove('on'); void i.offsetWidth; i.classList.add('on'); };
  /** 배우: 이 방 학생들의 캐릭터가 직접 나옴(장면마다 다른 사람). 모자라면 동네 친구를 부름. 모양을 미리 만들어 두게 한꺼번에 세워 둠 */
  function hire() {
    const R = [...HK.roster.values()].filter(r => r.connected !== false || r.bot).sort((a, b) => !!a.bot - !!b.bot), F = [['cat', '#ffb35c', '냥이'], ['bunny', '#ff9cbb', '토리'], ['bear', '#8fd3ff', '곰이'], ['chick', '#ffd84f', '삐약']]; let i = 0;
    acts = C.show.map(([key], k) => Array.from({ length: SCENE[key].n }, (_, j) => { const q = R.length > j ? R[i++ % R.length] : null, w = K.E.person(`~t${k}${j}`, q ? { name: q.name, spec: AV.of(q) } : { name: F[j][2], spec: { animal: F[j][0], color: F[j][1] } }); if (w) w.on = false; return w; }).filter(Boolean));
  }

  /** 보기 장면 한 프레임 */
  function show(dt, t, T_) {
    const E = K.E, X = K.X; if (!acts.length) hire(); const n = Math.min(C.show.length - 1, Math.floor(Math.max(0, t - base) / P.tut.showMs)), ms = t - base - n * P.tut.showMs, [key, h, s] = C.show[n], D = SCENE[key];
    if (n !== scn) { scn = n; last = ms - 1; cast = acts[n] || []; W.off(); for (const w of cast) w.yaw = null; q('.no').textContent = n + 1; q('.tx h2').innerHTML = h; q('.tx p').innerHTML = s; const c = q('.cap'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); el.querySelectorAll('.dt i').forEach((e, i) => { e.className = i < n ? 'ok' : i === n ? 'on' : ''; }); iris(); snd('swish'); }
    for (const l of acts) for (const w of l) w.on = false; for (const l of E.lights) l.w = 0; Q.clear(); late = []; sw = bus = null; W.hold();
    const a = D.a, sa = Math.sin(a), ca = Math.cos(a), at = (r, d) => [D.o[0] + r * ca + d * sa, D.o[1] - r * sa + d * ca], paths = [];
    const c = {
      t: ms, T: T_, a, Q, at, in: (x, y) => ms >= x && ms < y, dark: (v) => { own.dark = v; }, snd, cue: (x, f) => { if (last < x && ms >= x && ms - x < 350) f(); },
      act(i, o) { const w = cast[i]; paths[i] = o.p; if (!w) return; const [r, d] = o.p(ms), [r0, d0] = o.p(ms - 40), v = Math.hypot(r - r0, d - d0) / .04, [x, z] = at(r, d); w.x = x; w.z = z; w.on = !inn(o.off, ms); w.noTag = !!o.tag && !inn(o.tag, ms); w.jailed = o.jail == null ? false : Array.isArray(o.jail) ? ms >= o.jail[0] && ms < o.jail[1] : ms >= o.jail; w.zom = o.zom || (o.z && ms >= o.z) ? 1 : 0; w.look = o.look || w.zom; const f = (o.face || []).find(([p, e]) => ms >= p && ms < e), y = f ? a + f[2] : v > .5 ? Math.atan2((r - r0) * ca + (d - d0) * sa, (d - d0) * ca - (r - r0) * sa) : null; if (y != null) w.yaw = w.yaw == null ? y : turn(w.yaw, y, Math.min(1, dt * 11)); else if (w.yaw == null) w.yaw = a; E.gait(w, v, dt); if (inn(o.hop, ms)) w.m.position.y += Math.abs(Math.sin(T_ * 8.5 + i * 1.3)) * .34; if (inn(o.up, ms)) w.a.w = Math.max(w.a.w, .85); },
      pos(i, when) { const p = paths[i] || V[{ cr1: 'k', cr2: 'm' }[key]]; const [r, d] = p(when ?? ms), [x, z] = at(r, d); return [x, .5, z]; },
      fx: (i, k, l) => { if (cast[i]) cast[i].fx = { k, t: now(), ms: l }; }, puff: (w, col, k, v, l = 900) => { const [x, y, z] = Array.isArray(w) ? w : c.pos(w); X.puff(x, y, z, col, k, v, l, 1); },
      say(i, k, t0) { const w = cast[i]; if (w && w.on) Q.say(k, w.x, 2.05 + w.m.position.y, w.z, .92 * pop((ms - t0) / 260)); }, light(i, r, w) { const [x, , z] = c.pos(i); E.lights[0].set(x, z, r, w); }, lit(x, z, r, w) { this.L = E.lights[2].clone().set(x, z, r, w); },
      switch(x, z, on, u = 0) { sw = [x, z, on, u]; }, bus: (b, u, go) => { bus = [b, u, go]; }, props: (p, q) => late.push(() => W.cr(p, q, T_, dt)), real: (k, ...v) => { if (W.on) W.on[k](...v); }, id: (i) => (cast[i] ? cast[i].id : ''),
      see: (l) => E.holes.forEach((s, i) => { const w = cast[l[i]]; if (w && w.on) s.set(w.x, .5, w.z, 1.5); else s.w = 0; }),
      cam(k) { let i = 1; while (i < k.length - 1 && k[i][0] < ms) i++; const A = k[i - 1], B = k[i], u = ease((ms - A[0]) / (B[0] - A[0])), v = A.map((x, j) => x + (B[j] - x) * u), [x, z] = at(v[1], v[2]), y = a + v[5], el_ = v[4], D_ = v[3]; look(x, .72, z, y, el_, D_, .72); },
    };
    own = { solo: 1, camera: 1, light: 1, holes: 1, near: .8, up: .08, dark: 0, tags: { near: 46, k: .058, min: .8, max: 1.6, gap: 1.2 } }; D.run(c); last = ms; if (G.kind === 'zt') late.push(() => { W.zt({ sw, bus, to: a, eye: { x: D.o[0], z: D.o[1] } }, T_, dt); if (sw) { E.lights[1].w = 0; if (c.L) E.lights[2].copy(c.L); } });
  }
  function look(x, y, z, a, el_, D, ty) { const c = K.E.cam, k = Math.cos(el_) * D; c.position.set(x + Math.sin(a) * k, y + Math.sin(el_) * D, z + Math.cos(a) * k); c.lookAt(x, ty, z); }

  /** 따라 하기: 학원 앞에서 연습하는 모두를 비춤 */
  const LOB = Math.atan2(TOWN.START.x - TOWN.LOOK.x, TOWN.START.z - TOWN.LOOK.z), view = { x: TOWN.START.x, z: TOWN.START.z, D: 12 };
  function practice(dt, t, T_) {
    let sx = 0, sz = 0, far = 0; const L = [...S.map.values()].filter(e => !(e.f & 64)), n = L.length; Q.clear(); late = []; for (const l of K.E.lights) l.w = 0;
    if (n) { for (const e of L) { sx += e.x / n; sz += e.z / n; } for (const e of L) far = Math.max(far, Math.hypot(e.x - sx, e.z - sz)); const k = Math.min(1, dt * 1.4); view.x += (clamp(sx, TOWN.START.x - 6, TOWN.START.x + 6) - view.x) * k; view.z += (clamp(sz, TOWN.START.z - 6, TOWN.START.z + 6) - view.z) * k; view.D += (clamp(9.5 + far * .75, 10, 17) - view.D) * k; }
    look(view.x, .6, view.z, LOB + Math.sin(T_ * .13) * .16, .46, view.D, .9); K.E.holes[0].set(view.x, .5, view.z, 2.6); K.E.holes[1].w = 0; own = { camera: 1, holes: 1, dark: 0, off: .15, tags: { near: 46, k: .058, min: .75, max: 1.5 } };
  }
  /** 막 해낸 학생은 폴짝 뛰며 별을 띄움 (사람들이 제자리에 선 뒤에) */
  function cheer(t, T_) { for (const [id, w] of K.E.who) { if (!w.on || String(id)[0] === '~') continue; const h = hop.get(id), u = h ? (t - h) / 900 : 9; if (u >= 0 && u < 1) { w.m.position.y += Math.abs(Math.sin(u * Math.PI * 2)) * .5; w.a.w = .85; Q.say(6, w.x, 2.1 + w.m.position.y, w.z, .95 * pop(u * 4)); } else if (h && u >= 1 && mode !== 'over') hop.delete(id); if (mode === 'over') { w.m.position.y += Math.abs(Math.sin(T_ * 7 + w.slot)) * .3; w.a.w = .85; } } }
  /** 「걷기 12/18」 막대와 지금 할 동작 그림 */
  function board(u) {
    if (mode !== 'try') return; const n = Math.max(1, u.n), cur = Math.min(C.steps.length - 1, Math.max(0, by.findIndex(v => v < n * .8))), key = by.findIndex(v => v < n * .8) < 0 ? C.steps.length - 1 : cur;
    el.querySelectorAll('.try li').forEach((e, i) => { const v = by[i] || 0; e.className = v >= n ? 'ok' : i === key ? 'on' : ''; e.querySelector('s').style.width = v / n * 100 + '%'; e.querySelector('b').textContent = `${v}/${n}`; if ((tn[i] || 0) < v) { e.classList.add('up'); setTimeout(() => e.classList.remove('up'), 320); } tn[i] = v; });
    const k = C.steps[key]; if (shown !== k) { shown = k; q('.dm').innerHTML = demo(k); q('.nw b').textContent = STEP[k].n; q('.nw p').innerHTML = STEP[k].t; }
    const wait = [...HK.roster.values()].filter(r => (r.connected !== false || r.bot) && (done.get(r.id) || 0) < C.steps.length); q('.hp').innerHTML = u.done && wait.length && wait.length <= 3 ? `도와줄 친구 <b>${wait.map(r => esc(r.name)).join(', ')}</b>` : '';
  }
  return window.TUT = K.use({
    tut: () => true, phase, get mode() { return mode; }, get scene() { return scn; },
    e(d) { if (d.k !== 'tut') return; done.set(d.id, d.i); if (mode !== 'try') return; const all = d.i >= C.steps.length, e = S.map.get(d.id); hop.set(d.id, now()); if (e) K.puff(e.x, .8, e.z, all ? '#ffe15a' : '#9dffc4', all ? 22 : 10, 1.8, 800, .8); if (now() > dingAt) { dingAt = now() + 420; snd(all ? 'star' : 'good', all ? .5 : .38); }   // 서른 명이 한꺼번에 해내도 시끄럽지 않게
      if (P && P.tut) board(P.tut); },
    /** 화면을 다 놓고 어떻게 그릴지 돌려줌 (약속은 docs/town-games.md) */
    frame(p, t, dt, T_) { if (!mode || !K.E || !K.X) return null; if (!Q) Q = toys(K.E); if (mode === 'show' && t >= tryAt) { enter('try'); if (P && P.tut) board(P.tut); } if (mode === 'show') show(dt, t, T_); else practice(dt, t, T_); return own; },
    draw(X, p, t, T_) { if (!mode || !Q) return null; for (const f of late) f(); if (mode !== 'show') cheer(t, T_); Q.flush(); return null; },
  });
}

/* ════════ 폰 ════════ */
/** 학생 폰 */
export function tutPlay(K, G) {
  const kind = G.kind, C = BOOK[kind]; if (!C) return null; const me = K.me, snd = (n, o) => K.snd(n, o), buzz = (v) => PK.buzz(v), LSK = 'sumus-tut:' + kind, tw = K.$('#tw'), over = $$('<div id="tutO"></div>'); tw.append(over);   // #over 는 다른 게임 꾸밈(candy-phone.css)과 이름이 겹쳐 따로 둠
  let P = null, mode = '', base = 0, tryAt = 0, el = null, i = 0, st = null, Q = null, scn = -1, next = 0, pal = null, dashed = 0, drag0 = 0, fin = '', msg = '', marks = {}, lead = null, late = null;
  let seen = new Set(); try { seen = new Set(/tut=reset/.test(location.search) ? [] : JSON.parse(localStorage.getItem(LSK) || '[]')); } catch (e) { }
  function box() { if (el) return el; el = $$(`<div id="tutP" class="hidden"><div class="card"><div class="pic">${C.show.map((s, k) => `<img alt="" src="/img/tut/${s[0]}.webp" data-i="${k}">`).join('')}<span class="no"></span></div><div class="tx"><h2></h2><p></p><small>선생님 화면을 같이 봐요</small></div></div><div class="bar"><div class="pp">${C.steps.map((k, j) => `<i><b>${j + 1}</b></i>`).join('')}</div><h2></h2><p></p></div><div class="zone"></div><div class="fg">${HAND}</div><div class="spot"></div><div class="yay"></div></div>`); over.append(el); return el; } const q = (s) => box().querySelector(s);

  function phase(p) {
    P = p; const u = p.phase === 'play' && p.sub === 'tut' ? p.tut : null, t = now(); if (!u) { if (mode) stop(); return; }
    tryAt = t + u.tryIn; base = tryAt - u.show * u.showMs; if (!mode) { i = 0; st = null; next = 0; scn = -1; tw.classList.add('tut-on'); } const m = u.over ? 'over' : t < tryAt ? 'show' : i >= C.steps.length ? 'wait' : 'try'; if (m !== mode) enter(m); if (mode === 'wait') say('준비 끝! 최고예요', `친구들을 기다려요 <b>${u.done}/${u.n}</b>`);
  }
  function enter(m) { mode = m; box().className = 'm-' + m; finger(''); if (m === 'over') { say('이제 진짜 시작!', ''); snd('fanfare'); buzz([40, 40, 120]); clean(); } if (m === 'wait') clean(); if (m === 'try') { snd('ready'); buzz(60); } }
  function stop() { mode = ''; box().className = 'hidden'; tw.classList.remove('tut-on'); tw.classList.toggle('tut-done', i >= 2); clean(); if (Q) { Q.clear(); Q.flush(); } }
  const W = things(K, kind, 1);
  function clean() { W.off(); st = null; marks = {}; lead = late = null; if (pal && K.E) K.E.drop('~pal'); pal = null; if (K.E) for (const k of [1, 2]) K.E.lights[k].w = 0; }
  const say = (h, s) => { const k = h + '|' + s; if (k === msg) return; msg = k; q('.bar h2').innerHTML = h; q('.bar p').innerHTML = s; q('.bar').classList.toggle('one', !s); };
  /** 손가락: 어디에 대고 어떻게 움직이는지. '' = 숨김 */
  function finger(k) { if (k === fin) return; fin = k; const f = q('.fg'), z = q('.zone'), s = q('.spot'); f.className = 'fg' + (k ? ' f-' + k.split(' ')[0] : ''); z.className = 'zone' + (/ big/.test(k) ? ' z-' + k.split(' ')[0] : ''); s.className = 'spot'; if (/^(dash|walk)/.test(k)) { const w = k[0] === 'w', b = K.$(w ? '#joy.rest' : '#act'); if (b) { const r = K.view.rect(b), o = K.view.rect(tw), x = r.left - o.left + r.width / 2, y = r.top - o.top + r.height / 2; if (!r.width) { fin = ''; f.className = 'fg'; return; } f.style.left = x + 'px'; f.style.top = y + 'px'; if (w) return; s.style.cssText = `left:${x}px;top:${y}px;width:${r.width}px;height:${r.height}px`; s.className = 'spot on' + (/ big/.test(k) ? ' big' : ''); } } else f.style.left = f.style.top = ''; }

  const yaw = () => (K.flat ? Math.PI : K.cy);   // 지금 보는 쪽
  /** 걸어서 바로 갈 수 있는 빈자리: 보는 쪽에서 off 만큼 돌린 쪽, 거리 d */
  function spot(d, off = 0) { const W = K.W, y = yaw() + off; for (const k of [1, .82, .65, .5, .38]) for (let j = 0; j < 13; j++) { const a = y + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .24, x = me.x + Math.sin(a) * d * k, z = me.z + Math.cos(a) * d * k; if (![[0, 0], [.45, 0], [-.45, 0], [0, .45], [0, -.45]].some(([p, r]) => W.hit(x + p, z + r)) && W.line(me.x, me.z, x, z)) return { x, z }; } return { x: me.x + Math.sin(y), z: me.z + Math.cos(y) }; }
  function begin(t) { const k = C.steps[i]; st = { k, t, hold: 0, sub: 0, lv: 0 }; dashed = 0; drag0 = K.turned || 0; msg = ''; if (k === 'walk') st.p = spot(5, .3); if (k === 'look') st.a = yaw() - 1.9; if (k === 'switch' || k === 'jewel' || k === 'rescue') st.p = spot(4.6, .25); q('.pp').querySelectorAll('i').forEach((e, j) => { e.className = j < i ? 'ok' : j === i ? 'on' : ''; }); }
  function win(t) { i++; K.act('t', { i }); const k = st.k; q('.yay').innerHTML = `${YAY[(i - 1) % YAY.length]}<small>${STEP[k].ok}</small>`; const y = q('.yay'); y.classList.remove('on'); void y.offsetWidth; y.classList.add('on'); snd(i >= C.steps.length ? 'star' : 'great'); buzz(i >= C.steps.length ? [40, 40, 40, 40, 120] : [30, 30, 60]); for (const c of ['#ffe15a', '#ff9fdc', '#9dffc4']) K.puff(K.me.x, .9, K.me.z, c, 9, 2.4, 900, .8); q('.pp').querySelectorAll('i').forEach((e, j) => { e.className = j < i ? 'ok' : ''; }); finger(''); say(i < C.steps.length ? `다음은 <b>${STEP[C.steps[i]].n}</b>` : '모두 해냈어요!', STEP[k].ok); if (k === 'switch') st.lit = 1; st.end = t; next = t + 1100; if (i >= C.steps.length) setTimeout(() => { if (mode === 'try') { enter('wait'); if (P && P.tut) say('준비 끝! 최고예요', `친구들을 기다려요 <b>${P.tut.done}/${P.tut.n}</b>`); } }, 1300); }

  function frame(p_, t, dt, T_) {
    if (selfie.want) selfie.shot(t); yieldHint(); if (!mode || !P || !P.tut) return null; const E = K.E, X = K.X; marks = {}; lead = late = null;
    if (mode === 'show') { if (t >= tryAt) enter(i >= C.steps.length ? 'wait' : 'try'); else { const n = clamp(Math.floor((t - base) / P.tut.showMs), 0, C.show.length - 1); if (n !== scn) { scn = n; const [, h, s] = C.show[n]; q('.card h2').innerHTML = h; q('.card p').innerHTML = s; q('.card .no').textContent = n + 1; el.querySelectorAll('.pic img').forEach((e, j) => e.classList.toggle('on', j === n)); const c = q('.card'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); } return null; } }
    if (!K.W || !me.ready) return null; if (E && !Q) Q = toys(E); if (!E) Q = null; if (Q) Q.clear();
    if (mode === 'try' && t >= next && (!st || st.end)) { if (st) clean(); if (i < C.steps.length) begin(t); }
    const s = st, held = me.v < .3;
    if (mode === 'try' && s) {
      const D = STEP[s.k], w = t - s.t, lv = Math.min(2, w / 10000 | 0), hard = lv > 0, p = s.p, d = p ? Math.hypot(p.x - me.x, p.z - me.z) : 0, live = !s.end; if (lv > s.lv) { s.lv = lv; if (live) { buzz(40); snd('hint'); if (lv === 2) { if (s.k === 'look') s.a = yaw() - .8; else if (p && d > 2.4 && !s.sub) { s.p = spot(2.2); } } } }   // 10초: 더 쉬운 말과 큰 손가락 · 20초: 목표가 가까이 옴
      if (live && !(s.k === 'jewel' && s.sub)) say(hard ? D.h : D.t, D.s);
      const drag = (K.turned || 0) - drag0, go = (near, c = '#ffd23f') => { lead = [{ key: `tut${i}${s.sub}${s.lv}`, x: p.x, z: p.z, n: D.n, c, near }]; }, stay = (r, ms) => { if (!live) return 0; if (d < r && held) s.hold = Math.min(ms, s.hold + dt * 1000); else s.hold = Math.max(0, s.hold - dt * 1500); if (d < r && !held && w > 600) say('좋아요! 이제 <b>손을 떼요</b>', '가만히 서 있어야 해요'); else if (s.hold > 100) say('<b>가만히!</b> 조금만 더', D.s); if (s.hold > 0 && !s.ch) { s.ch = 1; snd('charge', { ms }); } if (!s.hold) s.ch = 0; return s.hold / ms; };
      if (s.k === 'walk') { if (live) { go(1.1); if (Q) { const k = 1 + .06 * Math.sin(T_ * 5); Q.ring(p.x, p.z, 1.15 * k, '#ffd23f', 1); Q.beam(p.x, p.z, 1.7, 9, '#ffd23f', .5 + .15 * Math.sin(T_ * 5)); } marks = { items: [{ x: p.x, z: p.z, t: '★', c: '#ffd23f' }] }; finger(me.v > .5 ? '' : 'walk' + (hard ? ' big' : '')); if (d < 1.15) win(t); } }
      if (s.k === 'look') { if (!E) { if (live && w > 1500) win(t); say('이 폰은 지도 화면이에요', '위에서 보니까 둘러보지 않아도 돼요'); } else { const a = s.a, x = me.x + Math.sin(a) * 3.2, z = me.z + Math.cos(a) * 3.2, off = Math.abs(Math.atan2(Math.sin(a - yaw()), Math.cos(a - yaw()))), k = live ? 1.05 + .1 * Math.sin(T_ * 5) : 1.05 + (t - s.end) / 500; if (live || t - s.end < 450) { Q.glow(x, 1.6, z, 2.6 * k, '#ffd84d', .7); Q.say(6, x, 1.6 + Math.sin(T_ * 2.4) * .08, z, k); } if (live) { finger(drag > .25 && t - (s.dt || 0) < 700 ? '' : 'look' + (hard ? ' big' : '')); if (drag !== s.dr) { s.dr = drag; s.dt = t; } if (off < .42 && drag > .3) { X.puff(x, 1.2, z, '#ffe15a', 26, 2.4, 1000, .8); win(t); } } } }
      if (s.k === 'dash' && live) { finger('dash' + (hard ? ' big' : '')); if (dashed) win(t); }
      if (s.k === 'switch') { const u = stay(1.7, 2400); if (live) { go(1.5); if (u >= 1) { if (X) X.puff(p.x, 1.3, p.z, '#ffe27a', 34, 2.8, 1100, .9); snd('switch'); win(t); } finger(d > 1.7 && w > 1500 && me.v < .3 ? 'walk' : ''); } if (E) late = () => W.zt({ sw: [p.x, p.z, s.lit ? 1 : 0, u], eye: me }, T_, dt); marks = { sw: [{ x: p.x, z: p.z, p: u, on: !!s.lit }] }; }
      if (s.k === 'jewel') {
        if (!s.sub) { const u = stay(1.3, 1500); go(1.1, '#ff8fd0'); if (E) late = () => W.cr({ jw: [[p.x, p.z, 0, 0, '', 0]], dens: [] }, { side: 'h', pick: { k: 0, p: u } }, T_, dt); marks = { items: [{ x: p.x, z: p.z, t: '💎', c: '#ffe3f4', e: '#d0336a', p: u }] }; finger(d > 1.3 && w > 1500 && me.v < .3 ? 'walk' : ''); if (u >= 1) { s.sub = 1; s.t = t; s.lv = 0; s.p = spot(5, .5); snd('jewel'); buzz(50); if (X) X.puff(me.x, .9, me.z, '#ff9fdc', 20, 2, 800, .8); say(D.t2, D.s2); if (E) W.off(); } }
        else { if (live) { go(1.2); say(D.t2, D.s2); } if (E) late = () => W.cr({ jw: live ? [[me.x, me.z, 0, 1, K.my(), 0]] : [], dens: [[p.x, p.z]] }, { side: 'h', carry: live, labels: true }, T_, dt); marks = { items: [{ x: p.x, z: p.z, t: '★', c: '#ffd23f', e: '#d0336a' }] }; finger(live && t - s.t > 1500 && me.v < .3 ? 'walk' : ''); if (live && d < 1.8) { if (E && W.on) W.on.home(0, 0, 0, { x: me.x, y: 1.6, z: me.z }, t); snd('score'); win(t); } } }
      if (s.k === 'rescue') { const u = stay(2, 3000), op = live ? 0 : ease((t - s.end) / 350), n = Math.floor(u * 3); if (live) go(1.7, '#5dff9a'); if (live && s.hold > 0 && s.n !== n) { s.n = n; if (n < 3) snd('tick', { n }); } if (Q) { const gy = Math.atan2(me.x - p.x, me.z - p.z); if (s.gy == null || (live && !s.hold)) s.gy = gy; if (!pal) { pal = E.person('~pal', { name: '친구', spec: { animal: 'bunny', color: '#8fd3ff' } }); if (pal) { pal.yaw = s.gy; } } if (pal) { const o = live ? 0 : Math.min(1.5, (t - s.end) / 420), ga = s.gy + .75; pal.on = true; pal.zom = 0; pal.look = 0; pal.x = p.x + Math.sin(ga) * o; pal.z = p.z + Math.cos(ga) * o; pal.yaw = turn(pal.yaw, s.gy, Math.min(1, dt * 6)); E.gait(pal, live ? 0 : o < 1.5 ? 3 : 0, dt); pal.m.position.y += Math.abs(Math.sin(T_ * (live ? 5 : 9))) * (live ? .12 : .34); if (!live) pal.a.w = .85; } if (live || op < 1) Q.jail(p.x, p.z, .95, s.gy, op, 1 - ease((t - (s.end || 9e15) - 500) / 400)); if (live) { Q.ring(p.x, p.z, 2, '#5dff9a', u); if (d > 2.6) Q.beam(p.x, p.z, 1.8, 12, '#5dff9a', .45); if (s.hold > 60) Q.say(3 + Math.min(2, n), me.x, 1.85, me.z, .9); } } marks = { items: [{ x: p.x, z: p.z, t: '친', c: '#dfe8ff', e: '#2f6be8', p: u }] }; finger(live && d > 2 && w > 1500 && me.v < .3 ? 'walk' : ''); if (live && u >= 1) { if (X) X.puff(p.x, 1, p.z, '#9dffc4', 30, 2.8, 1000, .9); snd('break'); win(t); } }
    }
    if (pal && !(s && s.k === 'rescue')) pal.on = false; if (Q) Q.flush(); return null;
  }

  /* ── 내 역할 카드: 그림(내 캐릭터를 앞에서 찍은 사진) + 할 일 세 줄 ── */
  const selfie = { want: 0, el: null, shot(t) { if (!K.E || t < selfie.want) return; const c = selfie.el, E = K.E, w = E.who.get(K.my()); selfie.want = 0; if (!c || !w || !w.on) return; const cam = E.cam, p = cam.position.clone(), r = cam.quaternion.clone(), a = w.yaw, h = w.m.position.y, hid = []; for (const o of E.who.values()) { if (o !== w && o.m.visible) { o.m.visible = false; hid.push(o); } o.tg = o.noTag; o.noTag = true; } const asp = K.view.w / K.view.h, D = 2.05 * Math.max(1, 1 / asp * .8); cam.position.set(w.x + Math.sin(a + .42) * D, .95 + h, w.z + Math.cos(a + .42) * D); cam.lookAt(w.x, .56 + h, w.z); E.people({}); for (const o of E.who.values()) o.noTag = o.tg; E.render(); const g = E.R.domElement, s = Math.min(g.width, g.height) * (asp < 1 ? .92 : .82), x = c.getContext('2d'); x.drawImage(g, (g.width - s) / 2, (g.height - s) / 2, s, s, 0, 0, c.width, c.height); c.classList.add('ok'); for (const o of hid) o.m.visible = true; cam.position.copy(p); cam.quaternion.copy(r); cam.updateMatrixWorld(); } };
  let rcT = 0, carded = 0, hid = false;   // carded = 이번 판에 역할 카드를 띄웠는지
  /** o = { role: 표의 이름 } 또는 { title, lines, side 쫓는 쪽이면 1 }. 처음 보는 역할은 할 일 세 줄(3.9초), 본 적 있으면 한 줄만(2.1초). 걸리는 ms 를 돌려줌 */
  function role(o) {
    carded = 1;
    const name = typeof o === 'string' ? o : o.role || o.title, R = C.role[name] || { n: o.title, c: kind === 'zt' ? (o.side ? 'z' : 'h') : o.side ? 'p' : 't', l: o.lines || (o.sub ? [o.sub] : []) }; if (!R.n) return 0; let r = document.querySelector('#tutR'); if (r) r.remove(); const old = seen.has('role:' + name); once('role:' + name);
    r = $$(`<div id="tutR" class="c-${R.c}${old ? ' sm' : ''}"><div class="in"><div class="ph"><canvas width="320" height="320"></canvas></div><div class="tx"><h2>${R.n}</h2><ol>${(old ? R.l.slice(0, 1) : R.l).map(l => `<li>${l}</li>`).join('')}</ol></div></div></div>`); over.append(r); const c = r.querySelector('canvas'), x = c.getContext('2d'); if (PK.av) try { AV.draw(x, PK.av, 160, 296, 250, { pose: 'happy' }); } catch (e) { } if (K.E) { selfie.el = c; selfie.want = now() + 120; }
    clearTimeout(rcT); rcT = setTimeout(() => { r.classList.add('out'); setTimeout(() => r.remove(), 320); }, old ? 2100 : 3900); return old ? 2100 : 3900;
  }

  /* ── 처음 겪는 순간의 한 줄 도움말 (한 폰에 한 번씩) ── */
  const once = (n) => { if (seen.has(n)) return false; seen.add(n); try { localStorage.setItem(LSK, JSON.stringify([...seen])); } catch (e) { } return true; }, que = []; let hT = 0, hb = null, cur = null;
  /** 역할 카드나 「좀비다!」 같은 큰 글자, 가운데 알림, ⚙ 카드가 떠 있는 동안에는 도움말이 기다림 */
  const busy = () => !!document.querySelector('#tutR') || !!K.busy;
  function hint(name, text) { const h = text || C.hint[name]; if (!h || mode || seen.has('h:' + name)) return false; if (que.some(x => x[0] === name)) return false; que.push([name, h]); if (!hT) pump(); return true; }
  /** 기다리는 사이 편이 바뀌었으면(잡혀서 좀비가 됨 · 새 경찰) 이제 안 맞는 도움말은 버림 */
  const stale = (k) => { const w = SIDE[kind], c = me.st === 'z' || me.st === 'c' || me.st === 't'; return (c && w.run.includes(k)) || (me.st === 'h' && w.chase.includes(k)); };
  function pump() { let n = que.shift(); while (n && stale(n[0])) n = que.shift(); if (!n) { hT = 0; return; } if (busy()) { que.unshift(n); hT = setTimeout(pump, 500); return; } once('h:' + n[0]); if (!hb) hb = $$('<div id="tutT" role="status"></div>'); if (hb.parentNode !== over) over.append(hb); hb.innerHTML = `<span>${n[1]}</span>`; hb.className = 'on'; cur = n; snd('hint'); hT = setTimeout(() => { hb.className = ''; cur = null; hT = setTimeout(pump, 500); }, 3600); }
  function yieldHint() { if (!cur || !busy()) return; que.unshift(cur); cur = null; hb.className = 'cut'; clearTimeout(hT); hT = setTimeout(pump, 700); }

  /** 내가 변할 때: 화면 가장자리에서 연두 젤리가 밀려왔다가 물러남. 게임 글자·지도 아래에 깔림(글자와 진동은 게임이 냄) */
  function drips(L, cls) {   // 아래로 늘어지는 방울들. 바닥 쪽은 같은 그림을 뒤집어 씀
    const w = 400 / L.length; let p = 'M0-60L0 20'; L.forEach((h, k) => { const x = k * w; p += `C${x + w * .16} 22 ${x + w * .2} ${h * .5} ${x + w * .22} ${h * .72}C${x + w * .22} ${h + 9} ${x + w * .78} ${h + 9} ${x + w * .78} ${h * .72}C${x + w * .8} ${h * .5} ${x + w * .84} 22 ${x + w} 20`; }); p += 'L400-60Z';
    return `<svg class="${cls}" viewBox="0 0 400 130" preserveAspectRatio="none"><path d="${p}" fill="#3f9a10"/><path d="${p}" fill="url(#tjg)" transform="translate(0 -7)"/>${L.map((h, k) => `<ellipse cx="${k * w + w * .4}" cy="${h * .62}" rx="${w * .07}" ry="${Math.max(4, h * .13)}" fill="#fff" opacity=".75"/>`).join('')}</svg>`;
  }
  let goo = null;
  function jelly() {
    if (goo) goo.remove(); const j = goo = $$(`<div id="tutJ"><svg width="0" height="0"><defs><linearGradient id="tjg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fdc22"/><stop offset="1" stop-color="#b6f94e"/></linearGradient></defs></svg><i class="l"></i><i class="r"></i>${drips([62, 96, 44, 78, 52, 108, 58], 't')}${drips([74, 48, 100, 40, 66, 92, 54], 'b')}</div>`);
    K.$('#edge').after(j); setTimeout(() => j.remove(), 2100);
  }

  K.card = role; K.hint = hint;
  return window.TUT = K.use({
    e(d) { if (d.k === 'bite' && d.id === K.my()) jelly(); }, jelly,
    me(d) { hid = !!d.z; },
    /** 판이 시작됐는데 게임이 역할 카드를 안 띄웠으면(소식 순서가 어긋난 때) 대신 띄움 */
    round(p, t, again) { carded = 0; if (kind === 'zt' && !again && p.sub === 'hide') setTimeout(() => { if (!carded && P && P.phase === 'play' && P.sub === 'hide' && me.st === 'h') role({ role: hid ? 'hidden' : 'human' }); }, 1300); return null; },
    phase, frame, turned() { const k = fin; fin = ''; finger(k); return null; }, dash() { dashed = 1; return null; }, guide: () => lead, hud: () => ({ role: '연습', say: '', left: K.tut.left - now() }), marks: () => (mode ? marks : null), draw(X) { if (late) late(X); return null; }, get mode() { return mode; }, get step() { return st && !st.end ? st.k : ''; }, get i() { return i; }, get target() { return st && !st.end ? (st.k === 'look' ? { a: st.a } : st.p) : null; },
  });
}
export { BOOK, STEP, SIDE, demo };
