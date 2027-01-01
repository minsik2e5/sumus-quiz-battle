// V13.238 펫 아레나 캔버스 무대(전투 장면 그리기 전용). 구성안 docs/arena-battle-reboot-plan.md 2장 · 5장 · 7장 ①단계 · 부록 B.
//   전투 계산(arena-rules.js) · 서버 판정 · 친구 대전 되감기(arena-live.js)는 그대로이고, 펫 · 효과 · 숫자 · 글자만 이 캔버스 한 장에 그린다.
//   버튼 · 위 막대(HUD) · 조준 표시 · 필살기 컷인 · 물들이기 · 배너는 DOM 그대로(arena.js).
// 구조(시험 페이지 arena-fx.js의 엔진을 옮겨 씀, 앱과 연결하지 않은 측정용):
//   - 카메라: 흔들림 · 줌 펀치(지금 #ar-field 흔들림 · 줌 애니메이션과 같은 모양) — 캔버스 안에서만, DOM 스타일 계산 없음.
//   - 오브젝트 풀: 조각(bits) · 불꽃 줄(sparks) · 빛 알갱이(glows) · 연기(smoke) · 파편(debris)은 정해진 크기의 Float32Array,
//     큰 효과 · 고리 · 숫자 · 글자는 상한이 있는 목록. 판이 길어져도 메모리가 늘지 않는다.
//   - 바닥 굽기: 금 · 그을음 자국은 바닥 캔버스 한 장에 구워 넣고(매 프레임 비용 = 그림 1장), 상한(SCAR_CAP)이 넘으면 아문다.
//     경기장 바닥 그림 자체는 지금 그림(#ar-bg · 꾸미기 장면) 그대로이고, 캔버스는 투명하게 그 위에 겹친다.
//   - 펫 보간 그리기: 앞 틱 ↔ 지금 틱을 frac으로 섞는다(지금 place(frac)와 같은 규칙). 512px 그림은 보일 크기로 한 번 줄여 두고,
//     흰 번쩍 · 팀 색 테두리 · 상태 색도 처음 한 번 만들어 찍기만 한다(filter 없음).
//   - 숫자 아틀라스: 0~9를 모양(보통 · 스킬 · 급소 · 필살 · 독)마다 한 장에 그려 두고 잘라 찍는다. 글자도 처음 한 번 그림으로 만든다.
//   - 품질 자동 4단계(최저 · 낮음 · 중간 · 높음): 2초마다 20ms 넘은 프레임이 15% 넘으면 한 단계, 50% 넘으면 두 단계 내린다(올리지 않음).
//     내려간 단계는 이 폰에 7일 기억해 다음 판은 그 단계로 시작한다.
//   - 연출 시간: 히트스톱은 연출 시간만 멈추고(틱 · 규칙은 그대로), 마지막 한 방 느린 동작은 연출만 0.35배.
import { ELEMENTS } from './battle-fx.js';
import { artBitmap, takeBitmap } from './arena-ui-art.js';
import { createFxArt } from './arena-fx-art.js';
import { ARENA_ART } from './arena-art.js';
import { createVfx } from './arena-vfx.js';

/* ---------- 품질 단계 · 상한 ---------- */
export const TIERS = [
  // 최저: CSS 픽셀보다 낮게 그려 늘린다(조금 흐림, 칠하는 넓이 절반) — 캔버스를 CPU로 그리는 느린 폰용
  { name: '최저', scale: .75, bits: 48, sparks: 70, glows: 60, smoke: 20, debris: 70, per: 4, mult: .35, glow: false, bob: false, fx: 16 },
  { name: '낮음', scale: 1, bits: 64, sparks: 90, glows: 90, smoke: 28, debris: 90, per: 4, mult: .4, glow: false, bob: false, fx: 24 },
  { name: '중간', scale: 1.5, bits: 120, sparks: 180, glows: 180, smoke: 56, debris: 200, per: 8, mult: .7, glow: true, bob: true, fx: 36 },
  { name: '높음', scale: 2, bits: 160, sparks: 320, glows: 300, smoke: 96, debris: 400, per: 8, mult: 1, glow: true, bob: true, fx: 40 }
];
export const POOL_MAX = { bits: 160, sparks: 320, glows: 300, smoke: 96, debris: 400 };
// 큰 효과 24(저사양 20) · 고리 18 · 숫자 24 · 글자 12 · 잔상 8 — 구성안 7-1 렉 예산 안(넘으면 가장 오래된 것부터 버림).
export const LIST_MAX = { fx: 40, rings: 18, nums: 24, texts: 12, ghosts: 8 };
export const SCAR_CAP = 36;
const TIER_KEY = 'sumus-arena-tier2', TIER_DAYS = 7, TIER_CHECK_MS = 1000, SLOW_MS = 20;
const SPEED_N = 1e5, SLOW_SPEED = 4; // 이 컴퓨터 1.5ms · 2배 느리게 3.0 · 3배 4.7 · 4배 6.3
// V13.240 ②단계: 경기장(#ar-field)이 화면 전체라 캔버스도 경기장과 같은 크기(여백 없음). 위 HUD · 아래 버튼은 그 위에 겹친다.
const PAD = { l: 0, t: 0, r: 0, b: 0 };
// V13.240 위에서 비스듬히 내려다보는 시점 · 카메라(구성안 3-1 · 3-2).
//   규칙 좌표(가로 · 세로 같은 단위)는 그대로이고, 화면은 1 규칙 단위 = U px(가로) · U × tilt px(세로, 바닥이 기울어 보임).
//   줌 1이면 화면 폭에 규칙 60단위(경기장 84단위의 약 70%) → 펫 약 65px(10단위). 카메라는 내 펫을 따라가고(상대 쪽으로 30% 앞서 봄),
//   상대와 멀면 0.9까지 빼고 가까우면 1.18까지 당긴다. 2:2 · 난투는 0.8배. 지수 감쇠 0.3초로 부드럽게.
export const VIEW = { units: 60, tilt: .85, zMin: .9, zMax: 1.18, zMulti: .8, follow: .3, lead: .3, leadMax: 12, petUnits: 10 };
// 바닥 캔버스는 경기장(규칙 0~100)보다 이만큼(규칙 단위) 넓게: 테두리 돌 · 앞면 · 뒤 벽이 들어간다.
export const FLOOR_PAD = { l: 14, r: 14, t: 22, b: 68 };
// V13.287 펫을 조금 크게(보기만). 맞는 크기는 규칙의 BODY_U 그대로이고, 발밑 원이 그 크기와 편(나 하늘 · 팀 파랑 · 상대 빨강)을 보여 준다. 발 자리가 그대로이게 커진 만큼 올려 그린다.
export const PET_LOOK = 1.25;
const PET_LIFT = .2 * (1 - 1 / PET_LOOK), TEAM_RGB = { me: '56,189,248', ally: '59,130,246', foe: '244,63,94' };
const BODY_U = 4.5; // 규칙의 펫 몸 반지름(ARENA.BODY) — 조준 화살표가 몸 밖에서 시작
const depthK = y => .92 + .14 * clamp((y - 14) / 72, 0, 1); // 먼 쪽(위) 펫은 조금 작게, 가까운 쪽은 조금 크게(원근)

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = t => t * t * t;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const EL_KEYS = ['flame', 'ice', 'water', 'leaf', 'earth', 'wind', 'toxic', 'star'];
const elIdx = el => Math.max(0, EL_KEYS.indexOf(el in ELEMENTS ? el : 'star'));
const pal = el => ELEMENTS[el] || ELEMENTS.star;
const hexRgb = hex => { const n = parseInt(String(hex).slice(1), 16); return `${n >> 16},${n >> 8 & 255},${n & 255}`; };
const RGB = Object.fromEntries(EL_KEYS.map(k => [k, hexRgb(ELEMENTS[k].c1)]));
const lite = () => T.glow === false;
let T = TIERS[3];

// 이 폰에서 기억한 단계(7일). 예전 가벼운 연출(sumus-arena-lite)이 켜진 폰은 낮음부터.
function startTier(liteOn) {
  let t = 3;
  try { const v = JSON.parse(localStorage.getItem(TIER_KEY) || 'null'); if (v && Date.now() - v.at < TIER_DAYS * 864e5) t = clamp(v.t | 0, 0, 3); } catch {}
  return liteOn ? Math.min(t, 1) : t;
}

/* ---------- 재료(그림 71 칸 이름): 그림이 있으면 그림, 없으면 코드 그림 ---------- */
const radial = (g, x, y, r, stops) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const MATS = {
  glow: ['add', 128, g => radial(g, 64, 64, 64, [[0, '#fff'], [.25, 'rgba(255,255,255,.75)'], [.6, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']])],
  smoke: ['luma', 128, g => { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; radial(g, 64 + Math.cos(a) * 16 * rr(.3, 1), 64 + Math.sin(a) * 16 * rr(.3, 1), 38, [[0, 'rgba(255,255,255,.55)'], [.7, 'rgba(235,235,235,.25)'], [1, 'rgba(220,220,220,0)']]); } }],
  'rock-a': ['key', 64, g => { const n = 7, pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + rr(-.3, .3), d = 32 * rr(.55, .9); pts.push([32 + Math.cos(a) * d, 32 + Math.sin(a) * d]); } g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); const gr = g.createLinearGradient(0, 0, 64, 64); gr.addColorStop(0, '#b8a892'); gr.addColorStop(.55, '#8a7a66'); gr.addColorStop(1, '#5a4a36'); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = '#3a2a1c'; g.stroke(); }],
  'crack-star': ['mul', 128, g => { g.translate(64, 64); g.scale(2.3, 2.3); drawCracks(g, growCracks(0, 0, 26, 8)); }],
  scorch: ['mul', 128, g => { for (let i = 0; i < 6; i++) radial(g, 64 + rr(-15, 15), 64 + rr(-15, 15), rr(28, 50), [[0, 'rgba(30,20,14,.6)'], [1, 'rgba(30,20,14,0)']]); }],
  // V13.283 나머지 재료(그림 71)도 전투에 쓴다. 그림이 없으면 옅은 빛 · 돌 같은 간단한 모양.
  ...Object.fromEntries(['burst', 'star', 'stardust', 'frost', 'flame', 'streak', 'bolt'].map(k => [k, ['add', 64, g => radial(g, 32, 32, 30, [[0, '#fff'], [.3, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']])]])),
  ...Object.fromEntries(['shard', 'drop', 'leaf', 'petal', 'bubble', 'splash', 'swirl', 'dust'].map(k => [k, ['key', 64, g => radial(g, 32, 32, 22, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']])]])),
  crater: ['mul', 128, g => radial(g, 64, 64, 50, [[0, 'rgba(40,26,18,.7)'], [.7, 'rgba(40,26,18,.45)'], [1, 'rgba(40,26,18,0)']])],
  puddle: ['key', 128, g => { for (const [x, y, q, c] of [[64, 66, 44, '126,34,206'], [40, 56, 24, '147,51,234'], [90, 74, 26, '107,33,168'], [70, 58, 16, '163,230,53']]) radial(g, x, y, q, [[0, `rgba(${c},.75)`], [.7, `rgba(${c},.45)`], [1, `rgba(${c},0)`]]); }]
};
function growCracks(x, y, R, n) {
  const segs = [];
  const walk = (sx, sy, a, len, w, depth) => {
    let cx = sx, cy = sy;
    while (len > 0) { const st = rr(1.2, 2.6); a += rr(-.38, .38); const nx = cx + Math.cos(a) * st, ny = cy + Math.sin(a) * st; segs.push([cx, cy, nx, ny, w]); cx = nx; cy = ny; len -= st; w *= .93; if (depth < 1 && rnd() < .1) walk(cx, cy, a + rr(-.9, .9), len * .45, w * .7, depth + 1); }
  };
  for (let i = 0; i < n; i++) walk(x, y, i / n * TAU + rr(-.2, .2), R * rr(.55, 1), rr(.55, .85), 0);
  return segs;
}
function drawCracks(g, segs) { g.lineCap = 'round'; g.strokeStyle = 'rgba(58,38,22,.85)'; for (const s of segs) { g.lineWidth = s[4]; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); } }

// 속성 조각 모양(battle-fx.js SHAPES와 같은 SVG 경로, 24×24) — 맞는 순간 조각(fxImpact)을 캔버스로 옮긴 것.
const SHAPE_PATHS = {
  flame: ['M12 1c1.2 4.6 6.4 6.2 6.4 12.4a6.4 6.4 0 0 1-12.8 0c0-3.2 2.1-4.6 3.2-7.4 1.1 1 1.9 2.2 2 4 1.3-2.7 1.5-5.6 1.2-9z', 'M12 11c.7 2 3 2.9 3 5.6a3 3 0 0 1-6 0c0-1.6 1.3-2.4 3-5.6z'],
  ice: ['M12 1l5.2 11L12 23 6.8 12z', 'M12 4l2.2 8L12 20'],
  water: ['M12 1.5c4.2 6 7.2 9.3 7.2 13.3a7.2 7.2 0 0 1-14.4 0c0-4 3-7.3 7.2-13.3z', 'M7.5 12a1.8 3 18 1 0 3 5a1.8 3 18 1 0-3-5z'],
  leaf: ['M3 21C3 10 10 3 21.5 3 21.5 14 15 21 3 21z', 'M5.5 18.5C10 13 14 9 18.5 6'],
  earth: ['M3.5 16.5l3.2-9.4 8-3.4 6 7.6-3 9.2-9.8 1z', 'M6.7 7.1l5.3 4.2 8.7.4M12 11.3l-1 8.4'],
  wind: ['M2 21C8 7 16.5 3 22.5 4 15.5 8.5 11 14.5 2 21z', 'M5 17.5C10 10 15 6.5 20 5.2'],
  toxic: ['M21.5 12a9.5 9.5 0 1 1-19 0a9.5 9.5 0 1 1 19 0z', 'M6 8a2.6 1.6-35 1 0 5 0a2.6 1.6-35 1 0-5 0z'],
  star: ['M12 1l2.9 8.1L23 12l-8.1 2.9L12 23l-2.9-8.1L1 12l8.1-2.9z', '']
};
// V13.240 코드로 그린 바닥(그림 72 floor-<이름>.webp가 오기 전): 꾸미기 경기장 7곳마다 색 · 무늬.
//   out 둘레(먼 쪽 → 가까운 쪽) · top 판 바닥(먼 쪽 → 가까운 쪽) · line 무늬 선 · rim 테두리(바깥 · 안쪽 줄) · face 판 앞면 · speck 테두리 근처 작은 무늬 · kind 무늬 종류.
//   판 가운데는 차분하게(효과 · 금 · 펫이 잘 보이게) — 72 주문서와 같은 규칙.
export const FLOORS = {
  plaza: { out: ['#2f5a33', '#4a7a3f'], top: ['#e4d8c8', '#f6efe4'], line: 'rgba(150,118,88,.2)', rim: ['#f2cf73', '#8fd3b6'], face: '#b9a58c', speck: ['#f9a8d4', '#fbcfe8', '#ffffff'], kind: 'tile' },
  forest: { out: ['#123220', '#245236'], top: ['#5f7f4c', '#7a9a5f'], line: 'rgba(28,48,22,.22)', rim: ['#86efac', '#16a34a'], face: '#4b5d3a', speck: ['#a3e635', '#65a30d', '#fde68a'], kind: 'slab' },
  night: { out: ['#0b1230', '#18224a'], top: ['#1c2852', '#2a3a70'], line: 'rgba(147,197,253,.14)', rim: ['#67e8f9', '#fcd34d'], face: '#141c3c', speck: ['#e0f2fe', '#fde68a', '#a5b4fc'], kind: 'crystal' },
  sky: { out: ['#9ccaf0', '#d6ecff'], top: ['#78c95c', '#9be07a'], line: 'rgba(40,96,30,.14)', rim: ['#ffffff', '#e2e8f0'], face: '#d8dee6', speck: ['#fef08a', '#fbcfe8', '#ffffff'], kind: 'grass' },
  glacier: { out: ['#16304f', '#2a5378'], top: ['#c4e3f8', '#e8f6ff'], line: 'rgba(56,130,190,.22)', rim: ['#a5f3fc', '#38bdf8'], face: '#7fb3d6', speck: ['#ffffff', '#bae6fd', '#e0f2fe'], kind: 'ice' },
  volcano: { out: ['#120806', '#2b1510'], top: ['#3a2d2a', '#4d3c37'], line: 'rgba(251,146,60,.28)', rim: ['#fb923c', '#dc2626'], face: '#241917', speck: ['#f97316', '#fbbf24', '#ef4444'], kind: 'basalt' },
  galaxy: { out: ['#0a0620', '#1d1244'], top: ['#221a52', '#33267a'], line: 'rgba(196,181,253,.16)', rim: ['#c4b5fd', '#f0abfc'], face: '#1a1340', speck: ['#ffffff', '#c4b5fd', '#f0abfc'], kind: 'crystal' }
};
// 그림 72 자리(V13.283): 그림마다 경기장 테두리 선 가운데가 그림의 몇 %인지 잰 값(l · r · t · b) → 규칙 좌표 FLOOR_RIM에 맞춰 놓는다.
//   펫은 규칙 8~92 × 14~86(ARENA.FIELD)까지 간다. 펫 몸 반폭(약 4) · 발 그림자(아래로 약 2~3)를 더한 자리가 FLOOR_RIM이라, 벽에 막히는 곳에서 몸이 선에 닿는다.
//   edge: 그림 가장자리 색(바닥 캔버스 밖이 보일 때 경기장 칸 바탕색).
export const FLOOR_RIM = { x0: 4, x1: 96, y0: 12, y1: 90 };
export const FLOOR_ART = {
  plaza: { l: .0725, r: .9265, t: .259, b: .745, edge: '#a5758a' },
  forest: { l: .073, r: .926, t: .259, b: .745, edge: '#58663b' },
  night: { l: .072, r: .9275, t: .259, b: .745, edge: '#122278' },
  sky: { l: .0735, r: .926, t: .2605, b: .7425, edge: '#97b3cd' },
  glacier: { l: .071, r: .93, t: .259, b: .744, edge: '#669be1' },
  volcano: { l: .0665, r: .933, t: .2545, b: .7465, edge: '#7e3120' },
  galaxy: { l: .0735, r: .927, t: .259, b: .7435, edge: '#3b1b85' }
};
export function floorBox(key) {
  const a = FLOOR_ART[key]; if (!a) return null;
  const w = (FLOOR_RIM.x1 - FLOOR_RIM.x0) / (a.r - a.l), h = (FLOOR_RIM.y1 - FLOOR_RIM.y0) / (a.b - a.t);
  return { x: FLOOR_RIM.x0 - a.l * w, y: FLOOR_RIM.y0 - a.t * h, w, h };
}
// V13.287 바닥은 차분하고 어둡게(이펙트가 확 살게): 구울 때 한 번 곱하기로 덧칠한다. 밝은 경기장일수록 진하게, 원래 어두운 곳은 조금만.
export const FLOOR_LOOK = {
  plaza: { c: '#5f5650', e: '#8a5f80', seam: '#1d1518', size: 11 },
  forest: { c: '#736b5e', e: '#617c56', seam: '#141a10', size: 13 },
  night: { c: '#b6aca2', e: '#98a4ea', seam: '#070a16', size: 10 },
  sky: { c: '#625e54', e: '#5c80a4', seam: '#1a1f16', size: 14 },
  glacier: { c: '#4c4d50', e: '#4b74a4', seam: '#10202e', size: 15 },
  volcano: { c: '#ab9a8c', e: '#c07058', seam: '#0c0504', size: 12 },
  galaxy: { c: '#78707a', e: '#8068b8', seam: '#0a0618', size: 10 }
};
const mulHex = (a, b) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * parseInt(b.slice(i, i + 2), 16) / 255).toString(16).padStart(2, '0')).join('');
// V13.240 경기장 위 글자 5종(구성안 3-5). 배너는 DOM(arena.js banner), 숫자는 num(), 나머지 셋 + 카운트다운이 pop().
export const TEXT_KINDS = ['tag', 'shout', 'status', 'num', 'count'];
const STAR5 = [[50, 0], [61, 35], [98, 35], [68, 57], [79, 91], [50, 70], [21, 91], [32, 57], [2, 35], [39, 35]];

export function createStage(field, host) {
  const cvs = field.querySelector('canvas.ar-cv');
  if (!cvs) return null;
  const ctx = cvs.getContext('2d');
  let tier = startTier(host.lite?.()), auto = true;
  // 측정 도구(docs/arena-perf.mjs --tier N)만 쓰는 고정 단계
  if (typeof window.__arenaTierFix === 'number') { tier = clamp(window.__arenaTierFix | 0, 0, 3); auto = false; }
  T = TIERS[tier];
  let W = 360, H = 400, S = 1, raf = 0, dead = false, last = 0, drawnAt = 0, frac = 1;
  const family = (() => { try { return getComputedStyle(field).fontFamily || 'SUIT, sans-serif'; } catch { return 'SUIT, sans-serif'; } })();
  const stats = { tier, tierLog: [], frames: 0, fxMax: 0, bitsMax: 0, sparksMax: 0, glowsMax: 0, smokeMax: 0, debrisMax: 0, ringsMax: 0, numsMax: 0, textsMax: 0, scars: 0, heals: 0, events: 0, fightAt: 0 };
  // '움직임 줄이기'는 1초에 한 번만 묻는다(물을 때마다 화면 설정을 다시 확인해 느리다).
  let still = !!host.reduced?.(), stillAt = 0; const reduced = () => still;

  /* ---------- 그림 불러오기(같은 주소는 한 번) ---------- */
  const imgs = new Map();
  function image(src) {
    if (!src) return null;
    let e = imgs.get(src);
    if (!e) {
      e = { img: new Image(), ok: false, wait: [] }; imgs.set(src, e);
      e.img.decoding = 'async';
      e.img.onload = () => { const done = () => { e.ok = true; for (const f of e.wait.splice(0)) f(); }; (e.img.decode ? e.img.decode().catch(() => {}) : Promise.resolve()).then(done); };
      e.img.onerror = () => { e.bad = true; e.wait.length = 0; };
      e.img.src = src;
    }
    return e;
  }
  // V13.283 큰 바닥 그림은 다른 스레드에서 풀어 받는다(createImageBitmap) — 굽는 순간 화면이 멈추지 않게. 안 되는 브라우저는 image()로.
  function floorImage(src) {
    if (typeof createImageBitmap !== 'function') return image(src);
    let e = imgs.get(src);
    if (!e) {
      e = { img: null, ok: false, wait: [] }; imgs.set(src, e);
      (takeBitmap(src) || artBitmap(src))
        .then(b => { if (dead) { b.close(); return; } e.img = b; e.ok = true; for (const f of e.wait.splice(0)) f(); })
        .catch(() => { e.bad = true; e.wait.length = 0; });
    }
    return e;
  }
  // V13.286 그림을 다듬는 일(펫 그림 만들기)은 한 번에 하나씩: 한꺼번에 도착해도 한 프레임에 몰리지 않게. 지금 싸우는 펫(jobs)이 먼저, 다음 순서 펫(later)은 천천히.
  const jobs = [], later = []; let jobT = 0, busy = false; // busy: 바로 앞 화면에 준비 작업이 끼었다
  const JOB_GAP = 34, next = () => { clearTimeout(jobT); jobT = jobs.length ? setTimeout(pump, 18) : later.length ? setTimeout(pump, JOB_GAP) : 0; };
  const pump = () => { const f = jobs.shift() || later.shift(); if (f) { busy = true; f(); } next(); };
  const job = (fn, slow = false) => { (slow ? later : jobs).push(fn); if (!jobT || !slow) { clearTimeout(jobT); jobT = setTimeout(pump, slow ? JOB_GAP : 0); } };
  // V13.286 미리 올리기: 사파리는 그림을 캔버스에 처음 찍는 순간 그래픽 메모리로 올리느라 멈칫한다. 만들어 둔 그림을 카운트다운 동안 한 점 크기 · 안 보이게 한 번씩 찍어 둔다.
  const upQ = [], keep = c => { if (!stats.fightAt && c) upQ.push(c); return c; };
  function upload(n) { busy = true; ctx.globalAlpha = .004; ctx.imageSmoothingEnabled = false; while (n-- > 0 && upQ.length) { const c = upQ.shift(); if (c.width) ctx.drawImage(c, 0, 0, 1, 1); stats.uploads = (stats.uploads || 0) + 1; } ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 1; }
  const whenImg = (src, fn) => { const e = image(src); if (!e || e.bad) return; if (e.ok) fn(e.img); else e.wait.push(() => fn(e.img)); };
  // 그림 66 · 71 · 연습장 허수아비: ARENA_ART에 이름이 있을 때만 요청(없는 그림을 묻지 않는다).
  const artReady = name => { if (!ARENA_ART.has(name)) return null; const e = floorImage(`/assets/arena/${name}.webp`); if (!e?.ok) return null; if (!e.kept) { e.kept = true; keep(e.img); } return e.img; };

  /* ---------- 재료(코드 그림 + 그림 71) ---------- */
  const mat = {}, tintCache = new Map(); let fxArt = null;
  for (const [k, [, size, draw]] of Object.entries(MATS)) { const c = mk(size, size); draw(c.getContext('2d')); mat[k] = c; }
  // V13.283 재료 그림은 한 프레임에 하나씩만 바꾸고(matStep), 찍는 크기에 맞춰 줄여 둔다 — 512px 원본을 매번 줄여 찍지 않는다.
  const MAT_MAX = { glow: 96, smoke: 128, dust: 160 }, matQ = [];
  //   V13.286 그림 풀기는 다른 줄에서(ImageBitmap), 다듬고 나면 바로 버린다. 안 되는 브라우저는 예전처럼.
  const matImg = (src, fn) => typeof createImageBitmap === 'function' ? artBitmap(src).then(b => dead ? b.close() : fn(b)).catch(() => {}) : whenImg(src, fn);
  for (const k of Object.keys(MATS)) if (ARENA_ART.has('mat-' + k)) matImg(`/assets/arena/mat-${k}.webp`, im => matQ.push([k, im]));
  //   V13.286 폰 빠르기: 카운트다운의 쉬는 화면마다 똑같은 셈을 한 번씩(이 컴퓨터에서 약 1ms) 해 보고 가운데 값을 쓴다.
  //   그림이나 그래픽 메모리와 상관없는 순수 계산이라 사파리에서도 같은 뜻이고, 한 번뿐인 멈춤에 흔들리지 않는다.
  const speedMs = stats.speed = [];
  function speedStep() {
    if (speedMs.length >= 9) return;
    const began = performance.now(); let v = 1; for (let n = 0; n < SPEED_N; n++) v = (v * 1.0000001 + n % 7) % 1000003;
    speedMs.push(performance.now() - began + (v < 0 ? 1 : 0));
    // 싸움 전에는 화면이 늦은 것이 아니라 이 빠르기로 정한다(카운트다운이 시작되고 약 0.3초 뒤 한 번): 정말 느린 폰만 미리 '낮음'으로 내리고 그 크기로 준비한다.
    if (speedMs.length === 9 && auto && tier > 1 && [...speedMs].sort((a, b) => a - b)[4] > SLOW_SPEED) setTier(1);
  }
  function matStep() {
    if (!matQ.length) return false;
    const [k, im] = matQ.shift(), q = Math.min(1, (MAT_MAX[k] || 256) / Math.max(im.width, im.height)), w = Math.round(im.width * q), h = Math.round(im.height * q);
    // 바닥 자국(mul, 흰 배경) 그림은 투명 캔버스에 굽기 위해 한 번만 "어두운 정도 → 투명도"로 바꾼다(그 뒤로는 픽셀 계산 없음).
    //   빛(add, 검은 배경) 그림은 "밝기 → 투명도"로: 캔버스가 투명이라(DOM 경기장 그림 위) 더하기로 그려도 검은 네모가 생기지 않게.
    //   픽셀을 읽은 캔버스는 느린 메모리에 남을 수 있어, 새 캔버스에 옮겨 담아 쓴다.
    const kind = MATS[k][0], c = mk(w, h); let from = im, fw = im.width, fh = im.height;
    if (kind === 'mul' || kind === 'add') try {
      const t = mk(w, h), g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        if (kind === 'mul') { const l = (p[i] + p[i + 1] + p[i + 2]) / 3; p[i + 3] = 255 - l; p[i] *= .5; p[i + 1] *= .5; p[i + 2] *= .5; }
        else { const a = Math.max(p[i], p[i + 1], p[i + 2]); p[i + 3] = a; if (a) { const f = 255 / a; p[i] *= f; p[i + 1] *= f; p[i + 2] *= f; } }
      }
      g.putImageData(d, 0, 0); from = t; fw = w; fh = h;
    } catch {}
    c.getContext('2d').drawImage(from, 0, 0, fw, fh, 0, 0, w, h);
    // 그 재료로 만든 색 그림만 버린다(전에는 전부 버려 미리 만든 것이 헛일이었다).
    c.nb = inkBox(c); keep(mat[k] = c); im.close?.(); for (const key of [...tintCache.keys()]) if (key.startsWith(k + '|')) tintCache.delete(key); bitSpr.clear(); fxArt?.clear();
    return true;
  }
  // V13.286 그림이 있는 칸(투명한 여백 빼고, 그림 칸 단위): 여백까지 칠하지 않게 이 칸만 찍는다. 보이는 모습은 같다. 그림마다 한 번 64칸으로 줄여 잰다.
  function inkBox(c) {
    const n = 64, t = mk(n, n), g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, n, n);
    try {
      const p = g.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (p[(y * n + x) * 4 + 3] > 2) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(n, x1 + 2); y1 = Math.min(n, y1 + 2);
      if ((x1 - x0) * (y1 - y0) > n * n * .92) return null;
      const kx = c.width / n, ky = c.height / n; return { x: Math.floor(x0 * kx), y: Math.floor(y0 * ky), w: Math.floor((x1 - x0) * kx), h: Math.floor((y1 - y0) * ky) };
    } catch { return null; }
  }
  // 그림 c를 (x, y, w, h) 칸에 찍되 그림이 있는 칸만
  const inked = (c, x, y, w, h, g = ctx) => { const B = c.nb; if (!B) { g.drawImage(c, x, y, w, h); return; } const kx = w / c.width, ky = h / c.height; g.drawImage(c, B.x, B.y, B.w, B.h, x + B.x * kx, y + B.y * ky, B.w * kx, B.h * ky); };
  function tint(k, rgb) {
    const key = k + '|' + rgb; let c = tintCache.get(key); if (c) return c;
    const src = mat[k]; c = mk(src.width, src.height); const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    // V13.283 빛 그림은 모양(투명도)만 쓰고 색을 새로 입힌 뒤 가운데를 희게: 주황 그림에 파랑을 곱해 칙칙해지던 것을 고침.
    if (MATS[k][0] === 'add') {
      g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, c.width, c.height);
      const w = mk(src.width, src.height), h = w.getContext('2d'); h.drawImage(src, 0, 0); h.globalCompositeOperation = 'destination-in'; for (let i = 0; i < 6; i++) h.drawImage(src, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = '#fff'; h.fillRect(0, 0, w.width, w.height);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = k === 'glow' ? .25 : .9; g.drawImage(w, 0, 0);
    } else if (MATS[k][0] === 'luma') { g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, c.width, c.height); }
    else { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0); }
    if (tintCache.size > 60) tintCache.delete(tintCache.keys().next().value); // 가장 오래된 것 하나만
    c.nb = src.nb; tintCache.set(key, c); return keep(c);
  }

  /* ---------- 크기 · 바닥(V13.240: 바닥은 DOM 캔버스 한 장 · 자국도 거기에 굽는다) ---------- */
  // 바닥 층(.ar-world)은 캔버스 밖 DOM: 코드로 그린 바닥(그림 72가 오면 그림) + 자국을 한 장(.ar-ground)에 합쳐 두고,
  //   카메라가 움직이면 그 층의 transform만 바꾼다(다시 칠하지 않음 · 합성만). 펫 · 효과 캔버스는 예전처럼 투명하게 그 위에 겹친다.
  //   자국(금 · 그을음)은 자국 캔버스(floor)에 굽고, 바뀐 때만(0.1초에 한 번까지) 바닥 그림 + 자국을 다시 합친다.
  // 측정 도구만(docs/arena-perf.mjs --init 'window.__arenaFloorCanvas = 1'): 바닥을 캔버스에 매 프레임 그리는 방식과 비교(V13.240에서 재 보니 더 느려 DOM 층을 씀).
  const world = window.__arenaFloorCanvas ? null : field.querySelector('.ar-world'), ground = world?.querySelector('canvas.ar-ground'), gctx = ground?.getContext('2d');
  const dimEl = field.querySelector('.ar-dim');
  let floor = null, fctx = null, scars = 0, baseC = null, baked = null, fs = 1, U = 6, GW = 600, GH = 468, PX = 0, PY = 0, groundDirty = 0, floorKey = '';
  const inset = { top: 0, bot: 0 };
  // soft: 품질 단계만 바뀐 때(화면 크기 그대로) — 바닥은 배율이 같으면 그대로 쓰고, 다르면 FLOOR_LATER ms 뒤 따로 만든다(한 프레임에 몰아서 끊기지 않게).
  const FLOOR_LATER = 400; let floorT = 0;
  function resize(soft = false) {
    W = Math.max(1, field.clientWidth || 360); H = Math.max(1, field.clientHeight || 400);
    S = T.scale < 1 ? T.scale : Math.min(window.devicePixelRatio || 1, T.scale);
    cvs.width = Math.round((W + PAD.l + PAD.r) * S); cvs.height = Math.round((H + PAD.t + PAD.b) * S);
    // 1 규칙 단위 = U px. 화면 폭에 규칙 60단위(줌 1).
    U = W / VIEW.units; GW = 100 * U; GH = 100 * U * VIEW.tilt; PX = FLOOR_PAD.l * U; PY = FLOOR_PAD.t * U * VIEW.tilt;
    // 위 HUD 아래 · 아래 버튼 위가 "보이는 경기장"(크기가 바뀔 때만 잰다).
    try {
      const fb = field.getBoundingClientRect(), hud = field.parentElement?.querySelector('.ar-hud'), pad = field.parentElement?.querySelector('.ar-pad');
      inset.top = hud ? clamp(hud.getBoundingClientRect().bottom - fb.top, 0, H * .4) : 0;
      inset.bot = pad ? clamp(fb.bottom - pad.getBoundingClientRect().top, 0, H * .45) : 0;
    } catch {}
    clearTimeout(floorT);
    if (soft === true && floor) { if (clamp(S, .75, 1.25) !== fs) floorT = setTimeout(() => { if (!dead) layFloor(); }, FLOOR_LATER); }
    else { view.snap = true; layFloor(); }
    for (const p of pets.values()) { p.sz = petSize(); build(p); }
    digits.clear(); texts.clear(); bitSpr.clear(); orbSpr.clear(); fxArt.clear(); warmQ.length = 0; warmQ.push(...warmAll); // 배율이 바뀌면 미리 만든 것도 새 배율로 한 프레임에 몇 개씩
  }
  function layFloor() {
    const old = floor, fw = GW + (FLOOR_PAD.l + FLOOR_PAD.r) * U, fh = GH + (FLOOR_PAD.t + FLOOR_PAD.b) * U * VIEW.tilt;
    fs = clamp(S, .75, 1.25); // 바닥은 부드러운 무늬라 1.25배까지만(메모리)
    floor = mk(fw * fs, fh * fs); fctx = floor.getContext('2d'); fctx.setTransform(fs, 0, 0, fs, PX * fs, PY * fs);
    if (old) { fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.drawImage(old, 0, 0, floor.width, floor.height); fctx.restore(); }
    if (ground) { ground.width = floor.width; ground.height = floor.height; ground.style.width = `${fw}px`; ground.style.height = `${fh}px`; world.style.width = `${fw}px`; world.style.height = `${fh}px`; }
    // 꾸미기 링(.ar-ring)도 바닥 층 안에서 경기장(규칙 6~94 × 10~92)에 맞춘다.
    const ring = world?.querySelector('.ar-ring');
    if (ring) Object.assign(ring.style, { left: `${PX + 6 * U}px`, top: `${PY + 10 * U * VIEW.tilt}px`, width: `${88 * U}px`, height: `${82 * U * VIEW.tilt}px`, right: 'auto', bottom: 'auto' });
    paintBase(); composed = null;
  }
  const dirt = [];
  function scar(n) { scars += n; stats.scars = scars; groundDirty = 1; if (scars > SCAR_CAP) heal(); }
  // 아물기: 오래된 자국부터 옅어지게 25%씩 지운다(목록을 들고 있지 않으니 판이 길어져도 메모리 일정).
  function heal() { fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'destination-out'; fctx.fillStyle = 'rgba(0,0,0,.25)'; fctx.fillRect(0, 0, floor.width, floor.height); fctx.restore(); scars = Math.round(scars * .75); stats.heals++; composed = null; groundDirty = 1; }
  function stamp(k, x, y, w, h, rot = 0, alpha = 1, n = 1, cell = null) {
    if (!fctx) return;
    // 바닥은 기울어 보이므로 자국도 세로를 tilt만큼 눌러 굽는다.
    fctx.save(); fctx.translate(x, y); fctx.scale(1, VIEW.tilt); if (rot) fctx.rotate(rot); fctx.globalAlpha = alpha;
    if (cell) fctx.drawImage(...cell, -w / 2, -h / 2, w, h); else fctx.drawImage(mat[k], -w / 2, -h / 2, w, h); fctx.restore();
    // V13.286 이 자국이 덮는 칸만 적어 둔다 → 합칠 때 그 칸만 다시 칠한다.
    const r = Math.hypot(w, h) / 2 + 2, x0 = Math.max(0, Math.floor((PX + x - r) * fs)), y0 = Math.max(0, Math.floor((PY + y - r * VIEW.tilt) * fs)), x1 = Math.min(floor.width, Math.ceil((PX + x + r) * fs)), y1 = Math.min(floor.height, Math.ceil((PY + y + r * VIEW.tilt) * fs));
    if (x1 > x0 && y1 > y0) dirt.push([x0, y0, x1 - x0, y1 - y0]); scar(n);
  }
  // 바닥 그림(크기가 바뀔 때 · 경기장이 바뀔 때 · 그림 72가 온 때만 한 번 그린다). 그림 72가 있으면 그림, 없으면 코드 바닥.
  //   V13.287 가운데는 채도를 낮춘 어두운 돌바닥, 맵의 색은 가장자리에. 돌판 이음새 · 금 · 부스러기 · 닳은 경기장 선을 한 번만 그려 굽는다(싸우는 동안에는 다시 그리지 않는다).
  const lookOf = () => FLOOR_LOOK[floorKey] || FLOOR_LOOK.plaza;
  function shadeFloor(g) {
    const Q = lookOf(), F = FLOORS[floorKey] || FLOORS.plaza, u = U, ty = VIEW.tilt, cx = 50 * u, cy = 51 * u * ty;
    let seed = 7; for (const ch of floorKey) seed = seed * 31 + ch.charCodeAt(0) | 0; const R = () => ((seed = seed * 1103515245 + 12345 | 0) >>> 0) / 4294967296;
    const wash = (op, c0, c1, r0, r1) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = op; const x = (PX + cx) * fs, y = (PY + cy) * fs, gr = g.createRadialGradient(x, y, u * fs * r0, x, y, u * fs * r1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(0, 0, floor.width, floor.height); g.restore(); };
    wash('saturation', 'rgba(128,122,118,.86)', 'rgba(128,122,118,0)', 26, 62); wash('multiply', Q.c, Q.e, 22, 66); wash('multiply', '#ffffff', '#8c8ca6', 44, 92);
    // 돌판: 줄마다 폭이 다른 판. 판마다 밝기가 조금 다르고, 이음새는 어두운 선 + 아래쪽 밝은 선.
    const P = (x, y) => [x * u, y * u * ty], line = (pts, w, c) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineWidth = w * u; g.strokeStyle = c; g.stroke(); };
    g.save(); g.beginPath(); g.rect(...P(4.5, 12.5), 91 * u, 77 * u * ty); g.clip(); g.lineCap = g.lineJoin = 'round';
    const seams = []; let y0 = 12;
    while (y0 < 90) {
      const h = Q.size * (.75 + R() * .5), y1 = Math.min(91, y0 + h); let x0 = 4 - R() * 9;
      while (x0 < 96) {
        const w = Q.size * (.9 + R() * .9), x1 = x0 + w, j = () => (R() - .5) * .7, k = R(), q = [P(x0 + j(), y0 + j()), P(x1 + j(), y0 + j()), P(x1 + j(), y1 + j()), P(x0 + j(), y1 + j())];
        g.fillStyle = k < .5 ? `rgba(0,0,0,${(.04 + k * .26).toFixed(3)})` : `rgba(255,240,225,${((k - .5) * .13).toFixed(3)})`; g.beginPath(); q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill();
        seams.push([q[0], q[1]], [q[0], q[3]]); if (R() < .22) { const [a, b] = q[(R() * 4) | 0], z = (.7 + R() * 1.1) * u; g.fillStyle = Q.seam; g.globalAlpha = .55; g.beginPath(); g.moveTo(a - z, b); g.lineTo(a + z * .8, b - z * .3 * ty); g.lineTo(a + z * .1, b + z * ty); g.fill(); g.globalAlpha = 1; } // 깨진 모서리
        x0 = x1;
      }
      y0 = y1;
    }
    g.globalAlpha = .62; for (const s of seams) line(s, .34, Q.seam); g.globalAlpha = .13; g.translate(.1 * u, .34 * u); for (const s of seams) line(s, .16, '#fff4e4'); g.translate(-.1 * u, -.34 * u);
    // 금: 갈라져 뻗는 가는 줄
    for (let i = 0; i < 15; i++) { let [x, y] = P(8 + R() * 84, 16 + R() * 70), a = R() * TAU; const p = [[x, y]]; for (let k = 0; k < 5 + R() * 5; k++) { a += (R() - .5) * 1.3; const d = (1 + R() * 2.2) * u; x += Math.cos(a) * d; y += Math.sin(a) * d * ty; p.push([x, y]); } g.globalAlpha = .6; line(p, .24, Q.seam); const m = p[(p.length / 2) | 0], b = a + 1.2; line([m, [m[0] + Math.cos(b) * 2.6 * u, m[1] + Math.sin(b) * 2.6 * u * ty]], .16, Q.seam); g.globalAlpha = .1; g.translate(0, .22 * u); line(p, .12, '#ffffff'); g.translate(0, -.22 * u); if (floorKey === 'volcano') { g.globalAlpha = .5; line(p, .12, '#ff7a2a'); } }
    // 부스러기: 그림자 + 밝은 윗면
    for (let i = 0; i < 120; i++) { const [x, y] = P(6 + R() * 88, 14 + R() * 74), z = (.16 + R() * R() * .75) * u, a = R() * TAU, poly = (dx, dy, c, o) => { g.globalAlpha = o; g.fillStyle = c; g.beginPath(); for (let k = 0; k < 5; k++) { const t = a + k / 5 * TAU, d = z * (.75 + .25 * Math.sin(k * 3 + a)); g.lineTo(x + dx + Math.cos(t) * d, y + dy + Math.sin(t) * d * .7); } g.fill(); }; poly(z * .25, z * .4, '#000000', .42); poly(0, 0, '#a39a90', .30 + R() * .2); poly(-z * .12, -z * .16, '#d8cfc4', .12); }
    // 닳은 경기장 선: 가운데 원 · 가로줄 · 바깥 네모
    g.strokeStyle = F.rim[0]; g.setLineDash([9 * u, .9 * u, 4 * u, .5 * u, 2 * u, 1.3 * u]); g.lineWidth = .62 * u; g.globalAlpha = .34; g.beginPath(); g.ellipse(cx, cy, 17 * u, 17 * u * ty, 0, 0, TAU); g.stroke(); g.globalAlpha = .24; g.beginPath(); g.ellipse(cx, cy, 3 * u, 3 * u * ty, 0, 0, TAU); g.moveTo(6 * u, cy); g.lineTo(33 * u, cy); g.moveTo(67 * u, cy); g.lineTo(94 * u, cy); g.stroke(); g.beginPath(); g.rect(...P(9, 18), 82 * u, 66 * u * ty); g.stroke(); g.setLineDash([]);
    // 맵의 색: 가장자리로 갈수록 꽃잎 · 잎 · 별 가루가 많아진다
    for (let i = 0; i < 260; i++) { const [x, y] = P(5 + R() * 90, 13 + R() * 76), d = Math.hypot((x - cx) / (46 * u), (y - cy) / (38 * u * ty)); if (R() > (d - .62) * 1.6) continue; g.globalAlpha = .4 + R() * .4; g.fillStyle = F.speck[i % F.speck.length]; g.beginPath(); g.ellipse(x, y, (.3 + R() * .5) * u, (.18 + R() * .28) * u, R() * TAU, 0, TAU); g.fill(); }
    g.restore();
  }
  const edgeOf = hex => mulHex(mulHex(hex, lookOf().e), '#8c8ca6');
  function paintBase() {
    if (!floor) return;
    const was = baked; baked = null;
    floorKey = host.floor?.() || 'plaza';
    // 품질 단계만 내려간 때(같은 경기장 · 같은 크기)는 구워 둔 바닥을 줄여 쓴다(큰 그림을 다시 풀지 않음).
    if (was && was.key === floorKey && was.u === U && was.c.width >= floor.width) {
      baseC = mk(floor.width, floor.height); baseC.getContext('2d').drawImage(was.c, 0, 0, floor.width, floor.height); baked = { key: was.key, u: U, c: baseC }; groundDirty = 1; return;
    }
    baseC = mk(floor.width, floor.height); const g = baseC.getContext('2d'), u = U, ty = VIEW.tilt, F = FLOORS[floorKey] || FLOORS.plaza;
    g.setTransform(fs, 0, 0, fs, PX * fs, PY * fs);
    const art = ARENA_ART.has(`floor-${floorKey}`) ? floorImage(`/assets/arena/floor-${floorKey}.webp`) : null;
    const box = floorBox(floorKey);
    if (art?.ok && box) {
      // 그림 한 장이 바닥 캔버스(여백 포함)를 다 덮지 못하는 가장자리는 같은 그림을 뒤집어 이어 붙인다. 구울 때 한 번만 그리고, 전투 중에는 다시 그리지 않는다.
      const bw = box.w * u, bh = box.h * u * ty;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const x = box.x * u + i * bw, y = box.y * u * ty + j * bh;
        if (x > (100 + FLOOR_PAD.r) * u || x + bw < -FLOOR_PAD.l * u || y > (100 + FLOOR_PAD.b) * u * ty || y + bh < -FLOOR_PAD.t * u * ty) continue;
        g.save(); g.translate(x + bw / 2, y + bh / 2); g.scale(i ? -1 : 1, j ? -1 : 1); g.drawImage(art.img, -bw / 2 - .5, -bh / 2 - .5, bw + 1, bh + 1); g.restore();
      }
      shadeFloor(g); field.style.backgroundColor = edgeOf(FLOOR_ART[floorKey].edge); groundDirty = 1; baked = { key: floorKey, u: U, c: baseC }; return;
    }
    if (art && box && !art.ok && !art.bad && !art.late) {
      // 그림은 VS 화면에서 받아 두어 곧 온다: 코드 바닥을 그렸다 버리지 않게 바탕색만 칠하고 0.3초 기다린다. 그래도 안 오면 코드 바닥, 나중에 오면 그때 그림.
      if (!art.asked) {
        art.asked = true; const again = () => { if (!dead) { paintBase(); composeGround(performance.now()); } };
        art.wait.push(again); setTimeout(() => { art.late = true; if (!art.ok) again(); }, 300);
      }
      g.fillStyle = edgeOf(FLOOR_ART[floorKey].edge); g.fillRect(-FLOOR_PAD.l * u, -FLOOR_PAD.t * u * ty, (100 + FLOOR_PAD.l + FLOOR_PAD.r) * u, (100 + FLOOR_PAD.t + FLOOR_PAD.b) * u * ty); groundDirty = 1; return;
    }
    let seed = 0; for (const ch of floorKey) seed = seed * 31 + ch.charCodeAt(0) | 0;
    const R = () => ((seed = seed * 1103515245 + 12345 | 0) >>> 0) / 4294967296;
    const X0 = -FLOOR_PAD.l * u, Y0 = -FLOOR_PAD.t * u * ty, X1 = (100 + FLOOR_PAD.r) * u, Y1 = (100 + FLOOR_PAD.b) * u * ty;
    // 1) 둘레(먼 쪽 어둡게 → 가까운 쪽 밝게) + 낮은 무늬(덤불 · 바위 그림자) — 판보다 어둡고 단순하게
    let gr = g.createLinearGradient(0, Y0, 0, Y1); gr.addColorStop(0, F.out[0]); gr.addColorStop(1, F.out[1]); g.fillStyle = gr; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    for (let i = 0; i < 70; i++) {
      const x = X0 + R() * (X1 - X0), y = Y0 + R() * (Y1 - Y0); if (x > 0 && x < 100 * u && y > 6 * u * ty && y < 94 * u * ty) continue;
      const r = (3 + R() * 7) * u; g.save(); g.translate(x, y); g.scale(1, ty); radial(g, 0, 0, r, [[0, `rgba(255,255,255,${(.05 + R() * .07).toFixed(3)})`], [1, 'rgba(255,255,255,0)']]); g.restore();
      g.save(); g.translate(x + r * .3, y + r * .35 * ty); g.scale(1, ty); radial(g, 0, 0, r * .9, [[0, 'rgba(0,0,0,.16)'], [1, 'rgba(0,0,0,0)']]); g.restore();
    }
    // 2) 판: 그림자 → 앞면(두께) → 바닥 → 무늬 → 먼 쪽 그늘 → 테두리
    const px0 = 4 * u, px1 = 96 * u, py0 = 10 * u * ty, py1 = 90 * u * ty, rad = 7 * u, thick = 3.4 * u;
    const rr2 = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
    g.save(); g.fillStyle = 'rgba(0,0,0,.35)'; rr2(px0 - u, py0 + u * 2, px1 - px0 + u * 2, py1 - py0 + thick + u, rad); g.fill(); g.restore();
    g.fillStyle = F.face; rr2(px0, py0 + thick, px1 - px0, py1 - py0, rad); g.fill();
    gr = g.createLinearGradient(0, py1 - rad, 0, py1 + thick); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; rr2(px0, py0 + thick, px1 - px0, py1 - py0, rad); g.fill();
    g.save(); rr2(px0, py0, px1 - px0, py1 - py0, rad); g.clip();
    gr = g.createLinearGradient(0, py0, 0, py1); gr.addColorStop(0, F.top[0]); gr.addColorStop(1, F.top[1]); g.fillStyle = gr; g.fillRect(px0, py0, px1 - px0, py1 - py0);
    g.save(); g.translate(px0 + (px1 - px0) * .3, py0 + (py1 - py0) * .25); g.scale(1, ty); radial(g, 0, 0, 60 * u, [[0, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]); g.restore();
    g.strokeStyle = F.line; g.lineWidth = Math.max(1, u * .22);
    if (F.kind === 'tile' || F.kind === 'crystal') {
      // 바둑판 무늬(먼 쪽은 납작해 보여 바닥이 기울어 보인다)
      g.beginPath(); for (let x = 8; x < 96; x += 8) { g.moveTo(x * u, py0); g.lineTo(x * u, py1); } for (let y = 14; y < 90; y += 8) { g.moveTo(px0, y * u * ty); g.lineTo(px1, y * u * ty); } g.stroke();
      for (let x = 4; x < 96; x += 8) for (let y = 10; y < 90; y += 8) if (((x + y) / 8 | 0) % 2) { g.fillStyle = F.kind === 'tile' ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.03)'; g.fillRect(x * u, y * u * ty, 8 * u, 8 * u * ty); }
    } else if (F.kind === 'grass') {
      for (let y = 10; y < 90; y += 6) if ((y / 6 | 0) % 2) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(px0, y * u * ty, px1 - px0, 6 * u * ty); }
      g.beginPath(); for (let i = 0; i < 900; i++) { const x = px0 + R() * (px1 - px0), y = py0 + R() * (py1 - py0), l = (.5 + R() * .7) * u; g.moveTo(x, y); g.lineTo(x + (R() - .5) * u * .4, y - l * ty); } g.stroke();
    } else {
      // 넓은 돌판 · 얼음 금 · 현무암 금(가운데는 옅게)
      g.beginPath();
      for (let i = 0; i < 26; i++) { let x = px0 + R() * (px1 - px0), y = py0 + R() * (py1 - py0), a = R() * TAU; g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (R() - .5) * 1.2; x += Math.cos(a) * 4 * u; y += Math.sin(a) * 4 * u * ty; g.lineTo(x, y); } }
      g.stroke();
      if (F.kind === 'basalt') { g.globalCompositeOperation = 'lighter'; g.lineWidth = u * .5; g.strokeStyle = 'rgba(249,115,22,.18)'; g.stroke(); g.globalCompositeOperation = 'source-over'; }
    }
    // 테두리 근처 작은 무늬(꽃잎 · 잎 · 별) — 가운데는 비운다
    for (let i = 0; i < 140; i++) {
      const x = px0 + R() * (px1 - px0), y = py0 + R() * (py1 - py0), cx = (x / u - 50) / 46, cy = (y / (u * ty) - 50) / 40; if (cx * cx + cy * cy < .55) continue;
      g.fillStyle = F.speck[i % F.speck.length]; g.globalAlpha = .35 + R() * .45; g.beginPath(); g.ellipse(x, y, (.25 + R() * .45) * u, (.18 + R() * .3) * u * ty, R() * TAU, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    gr = g.createLinearGradient(0, py0, 0, py0 + (py1 - py0) * .45); gr.addColorStop(0, 'rgba(0,0,20,.2)'); gr.addColorStop(1, 'rgba(0,0,20,0)'); g.fillStyle = gr; g.fillRect(px0, py0, px1 - px0, py1 - py0);
    g.restore();
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = u * 2.6; rr2(px0, py0, px1 - px0, py1 - py0, rad); g.stroke();
    g.strokeStyle = F.rim[0]; g.lineWidth = u * 1.6; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = u * .3; rr2(px0 - u * .35, py0 - u * .35, px1 - px0 + u * .7, py1 - py0 + u * .7, rad + u * .35); g.stroke();
    g.strokeStyle = F.rim[1]; g.lineWidth = u * .35; rr2(px0 + u * 1.3, py0 + u * 1.3 * ty, px1 - px0 - u * 2.6, py1 - py0 - u * 2.6 * ty, rad - u); g.stroke();
    // 3) 바닥 캔버스 밖(카메라가 빼면 보이는 곳)은 경기장 칸 바탕색을 둘레 색으로(렉 방지: 전투 중에는 뒤 배경 그림 층을 숨겨 합성할 층이 ①과 같다)
    shadeFloor(g); field.style.backgroundColor = edgeOf(F.out[0]);
    groundDirty = 1;
  }
  // 바닥 그림 + 자국을 바닥 층 캔버스에 합친다(자국이 바뀐 때 · 그림이 온 때만).
  // V13.283 바닥 그림이 그대로면 자국이 생기는 경기장(규칙 -8 ~ 108)만 다시 칠한다. 둘레 여백은 처음 한 번만.
  let groundAt = 0, composed = null;
  //   V13.286 자국이 덮은 칸(dirt)만 옮긴다: 자국마다 100만 칸을 두 번씩 다시 칠하던 것이 스킬이 맞을 때마다 겹쳤다. 바닥이 바뀐 때 · 아물 때만 전부.
  function composeGround(now) {
    if (!gctx || !baseC) return;
    groundAt = now; groundDirty = 0;
    gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.globalAlpha = 1; gctx.globalCompositeOperation = 'source-over';
    const all = composed !== baseC; composed = baseC;
    for (const [x, y, w, h] of all ? [[0, 0, ground.width, ground.height]] : dirt) {
      gctx.clearRect(x, y, w, h); gctx.drawImage(baseC, x, y, w, h, x, y, w, h);
      if (scars) gctx.drawImage(floor, x, y, w, h, x, y, w, h);
      stats.groundPx = (stats.groundPx || 0) + w * h;
    }
    dirt.length = 0;
  }
  /* ---------- 펫 그림(보일 크기로 한 번 줄이기 + 흰 실루엣 · 팀 색 테두리) ---------- */
  const pets = new Map();
  // V13.240 펫은 경기장 크기(규칙 10단위 ≈ 65px, 2:2 · 난투는 카메라가 0.8배로 빼서 약 52px). 카메라가 당겨도 흐리지 않게 1.25배로 줄여 둔다.
  const petSize = () => Math.round(VIEW.petUnits * U * PET_LOOK);
  const SPR_K = 1.25;
  function shrink(im, px) {
    let src = im, w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    while (w / 2 > px * 1.2) { const c = mk(w / 2, h / 2); c.getContext('2d').drawImage(src, 0, 0, w / 2, h / 2); src = c; w /= 2; h /= 2; }
    const out = mk(px, px), k = Math.min(px / w, px / h), dw = w * k, dh = h * k;
    out.getContext('2d').drawImage(src, (px - dw) / 2, (px - dh) / 2, dw, dh); return out;
  }
  const silhouette = (src, color) => { const c = mk(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; };
  function outline(src, color) {
    const r = Math.max(2, Math.round(2.5 * S)), c = mk(src.width + r * 2, src.height + r * 2), g = c.getContext('2d'), sil = silhouette(src, color);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.globalAlpha = .55; g.drawImage(sil, r + Math.cos(a) * r, r + Math.sin(a) * r); }
    return { c, r };
  }
  // V13.283 full: 테두리 + 몸을 한 장으로(달릴 때 기울여 찍으면 두 장 값이 세 배라 한 장만 찍는다).
  // V13.286 그림 풀기는 다른 줄에서(ImageBitmap), 다듬기는 한 프레임에 한 걸음씩. 맞을 때 쓰는 흰 그림 · 중독 · 느려짐 색도 미리 만들어, 맞는 순간에는 찍기만 한다.
  function* spriteSteps(im, px, color, bits) {
    const body = shrink(bits.pic || im, px); yield;
    const glow = outline(body, color); yield;
    const full = mk(glow.c.width, glow.c.height), g = full.getContext('2d'); g.drawImage(glow.c, 0, 0); g.drawImage(body, glow.r, glow.r);
    const s = { body, white: silhouette(body, '#fff'), glow, full, tints: {} }; s.white.nb = body.nb = inkBox(body); glow.c.nb = full.nb = inkBox(full); for (const c of [full, body, s.white]) keep(c);
    return s;
  }
  const rimOf = team => team === 'enemy' || team === 'foe' ? 'rgba(251,113,133,1)' : 'rgba(96,165,250,1)';
  // 같은 판에서 같은 펫 · 자세는 한 번만 만든다(교체 때 다시 만들지 않는다). 크기가 바뀌면 예전 크기를 먼저 쓰고, 새 크기가 되면 바꿔 끼운다.
  const sprCache = new Map(), sprKey = (im, px, color) => `${im.src}|${px}|${color}`;
  const sprAny = (src, color) => { for (const [k, o] of sprCache) if (k.startsWith(src + '|') && k.endsWith('|' + color)) return o; return null; };
  const sprDrop = (src, color, px) => { for (const k of sprCache.keys()) if (k.startsWith(src + '|') && k.endsWith('|' + color) && k !== `${src}|${px}|${color}`) sprCache.delete(k); };
  const decodeOff = im => typeof createImageBitmap === 'function' ? artBitmap(im.src).catch(() => null) : Promise.resolve(null);
  function sprSoon(im, px, color, done, slow = false) {
    const key = sprKey(im, px, color), bits = { pic: null }, g = spriteSteps(im, px, color, bits);
    const step = () => {
      if (dead) return; let o = sprCache.get(key);
      if (!o) { const v = g.next(); if (!v.done) return void job(step, slow); sprCache.set(key, o = v.value); for (const k of ['poison', 'slow']) job(() => { if (!dead) tinted(o, k); }, true); }
      bits.pic?.close?.(); bits.pic = null; sprDrop(im.src, color, px); done?.(o);
    };
    job(() => { if (dead || sprCache.has(key)) return step(); decodeOff(im).then(b => { bits.pic = b; job(step, slow); }); }, slow);
  }
  function build(p) {
    const px = Math.round(p.sz * S * SPR_K), color = rimOf(p.team), img = p.img;
    if (p.dummy && !p.img) p.dummySpr = dummySprite(px);
    if (!img || p.dummy) return;
    const ready = sprCache.get(sprKey(img, px, color)); p.spr = ready || sprAny(img.src, color) || p.spr || null;
    if (!ready) sprSoon(img, px, color, o => { if (p.img === img) p.spr = o; });
    for (const k of Object.keys(p.poseImg)) poseSoon(p, k);
  }
  function poseSoon(p, k) {
    const im = p.poseImg[k], px = Math.round(p.sz * S * SPR_K), color = rimOf(p.team), ready = sprCache.get(sprKey(im, px, color)), o = ready || sprAny(im.src, color); if (o) p.poses[k] = o;
    if (!ready) sprSoon(im, px, color, v => { if (p.poseImg[k] === im) p.poses[k] = v; });
  }
  function tinted(s, kind) {
    if (s.tints[kind]) return s.tints[kind];
    const c = mk(s.body.width, s.body.height), g = c.getContext('2d'); g.drawImage(s.body, 0, 0);
    if (kind === 'gray') { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(s.body, 0, 0); }
    else { g.globalCompositeOperation = 'source-atop'; g.fillStyle = kind === 'slow' ? 'rgba(125,211,252,.5)' : 'rgba(168,85,247,.45)'; g.fillRect(0, 0, c.width, c.height); }
    c.nb = s.body.nb; return keep(s.tints[kind] = c);
  }
  // 연습장 허수아비(그림 'dummy'가 있으면 그림, 없으면 코드로: 기둥 · 가로대 · 과녁 머리)
  function dummySprite(px) {
    const c = mk(px, px), g = c.getContext('2d'), u = px / 100;
    g.fillStyle = '#92400e'; g.fillRect(46 * u + 12 * u * .76, 30 * u, 8 * u * .76, 70 * u);
    g.fillStyle = '#d97706'; g.beginPath(); g.roundRect?.(12 * u + 10 * u, 40 * u, 56 * u, 12 * u * .9, 6 * u); g.fill();
    const hx = 50 * u, hy = 22 * u, hr = 18 * u;
    for (const [r, col] of [[1, '#fde68a'], [.62, '#ef4444'], [.47, '#fff'], [.3, '#ef4444'], [.15, '#fff']]) { g.fillStyle = col; g.beginPath(); g.arc(hx, hy, hr * r, 0, TAU); g.fill(); }
    return c;
  }

  /* ---------- 숫자 아틀라스 · 글자 그림 ---------- */
  const ruler = mk(4, 4).getContext('2d'); // 글자 너비만 재는 칸(글자마다 새로 만들지 않는다)
  const NUM_SLOTS = [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, 1]];
  const digits = new Map(), texts = new Map(), statusAt = new Map();
  // 지금 DOM 숫자(.ar-num)와 같은 모양: 보통 22 · 스킬 28(속성 색) · 급소 32 · 필살 42(급소 48) · 독 16 · 내가 맞음 분홍.
  const NUM = { atk: [22, '#fff', 'rgba(0,0,0,.6)', 1.2], me: [22, '#fecaca', 'rgba(0,0,0,.6)', 1.2], skill: [28, null, 'rgba(0,0,0,.6)', 1.2], crit: [32, '#fde047', '#b45309', 1.6], ult: [42, '#fde047', '#b45309', 1.8], ultcrit: [48, '#fde047', '#b45309', 1.8], poison: [16, '#d8b4fe', 'rgba(0,0,0,.6)', 1.2] };
  const mixWhite = (hex, k) => { const [r, g, b] = hexRgb(hex).split(',').map(Number); return `rgb(${Math.round(r * k + 255 * (1 - k))},${Math.round(g * k + 255 * (1 - k))},${Math.round(b * k + 255 * (1 - k))})`; };
  function atlas(style, el) {
    const key = style + (style === 'skill' ? el : ''); let a = digits.get(key); if (a) return a;
    const [size, fill, stroke, lw] = NUM[style], fs = size * S * 1.4, cw = Math.ceil(fs * .68), ch = Math.ceil(fs * 1.3), c = mk(cw * 10, ch), g = c.getContext('2d');
    g.font = `800 ${fs}px ${family}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (let d = 0; d < 10; d++) {
      const x = d * cw + cw / 2, y = ch / 2;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillText(String(d), x, y + 2 * S * 1.4);
      g.lineWidth = lw * 2 * S * 1.4; g.strokeStyle = stroke; g.strokeText(String(d), x, y);
      g.fillStyle = fill || mixWhite(pal(el).c1, .55); g.fillText(String(d), x, y);
    }
    a = { c, cw, ch, adv: cw * .82, k: 1 / 1.4 }; digits.set(key, a); keep(c); return a;
  }
  // 글자 모양(지금 .ar-fx.pop 클래스와 같은 크기 · 색). bg가 있으면 알약 바탕.
  const POP = {
    base: [16, '#fff'], crit: [14, '#fde047', '#7c2d12', 1], eff: [13, '#fef08a'], weak: [13, '#cbd5e1'], enter: [15, '#fff'], heal: [14, '#86efac'], stun: [15, '#fca5a5'],
    skill: [16, '#fff', null, 0, 'rgba(0,0,0,.45)'], skillme: [16, '#fff', null, 0, 'rgba(30,64,175,.75)'], skillfoe: [16, '#fff', null, 0, 'rgba(127,29,29,.75)'],
    hint: [13, '#fff', null, 0, 'rgba(15,23,42,.8)'], count: [84, '#fff', '#1e3a8a', 2], go: [58, '#fde047', '#b91c1c', 2],
    emote: [17, '#17242f', null, 0, '#fff', true], emotefoe: [17, '#17242f', null, 0, '#ffe4e6', true], block: [22, '#fff', 'rgba(0,0,0,.6)', 1.2], tag: [10.5, '#fecdd3', null, 0, 'rgba(8,12,32,.62)'], tagme: [10.5, '#fde047', null, 0, 'rgba(8,12,32,.62)'], tagally: [10.5, '#bfdbfe', null, 0, 'rgba(8,12,32,.62)']
  };
  // V13.240 새 글자 모양: 기술 이름표(남색 알약 + 속성 색 테두리 15px) · 큰 외침(굵게 기울인 34px, 흰 → 금/주황, 진한 테두리) · 상태(노란 17px).
  const TAG_RIM = { me: '#60a5fa', foe: '#fb7185' };
  function textSprite2(text, style) {
    const [kind, arg] = style.split('|');
    if (kind === 'tag2') {
      const fs = 15 * S, font = `800 ${fs}px ${family}`, m = ruler; m.font = font;
      const bw = 2 * S, padX = 10 * S, w = Math.ceil(m.measureText(text).width + padX * 2 + bw * 2), h = Math.ceil(fs * 1.7), c = mk(w, h), g = c.getContext('2d');
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.beginPath(); if (g.roundRect) g.roundRect(bw / 2, bw / 2, w - bw, h - bw, (h - bw) / 2); else g.rect(bw / 2, bw / 2, w - bw, h - bw);
      g.fillStyle = 'rgba(15,23,42,.86)'; g.fill(); g.lineWidth = bw; g.strokeStyle = TAG_RIM[arg] || pal(arg).c1; g.stroke();
      g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + S * .5);
      return { c, w: w / S, h: h / S };
    }
    const shout = kind === 'shout', fs = (shout ? 34 : 17) * S, font = `${shout ? 'italic ' : ''}800 ${fs}px ${family}`, m = ruler; m.font = font;
    const lw = (shout ? 3.2 : 1.6) * S, w = Math.ceil(m.measureText(text).width + lw * 2 + fs * .3), h = Math.ceil(fs * 1.5), c = mk(w, h), g = c.getContext('2d');
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillText(text, w / 2, h / 2 + 2.5 * S);
    g.lineWidth = lw * 2; g.strokeStyle = shout ? '#5b1a06' : 'rgba(30,20,0,.85)'; g.strokeText(text, w / 2, h / 2);
    if (shout) { const gr = g.createLinearGradient(0, h * .2, 0, h * .8); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#fff7d6'); gr.addColorStop(1, arg === 'crit' ? '#facc15' : '#fb923c'); g.fillStyle = gr; }
    else g.fillStyle = '#fde047';
    g.fillText(text, w / 2, h / 2);
    return { c, w: w / S, h: h / S };
  }
  function textSprite(text, style) {
    const key = style + '|' + text; let s = texts.get(key); if (s) return s;
    if (style.startsWith('tag2|') || style.startsWith('shout|') || style === 'status') { s = textSprite2(text, style); if (texts.size > 160) texts.clear(); texts.set(key, s); keep(s.c); return s; }
    const [size, fill, stroke, lw, bg, flat] = POP[style] || POP.base, fs = size * S, font = `800 ${fs}px ${family}`;
    const m = ruler; m.font = font;
    const tw = m.measureText(text).width, px = bg ? (style.startsWith('tag') ? 6 : style.startsWith('emote') ? 11 : 9) * S : 4 * S, w = Math.ceil(tw + px * 2 + (lw || 0) * 2 * S), h = Math.ceil(fs * (bg ? 1.55 : 1.45));
    const c = mk(w, h), g = c.getContext('2d'); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (bg) { g.fillStyle = bg; g.beginPath(); const r = style.startsWith('emote') ? 14 * S : h / 2; if (g.roundRect) g.roundRect(0, 0, w, h, r); else g.rect(0, 0, w, h); g.fill(); }
    if (!flat) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(text, w / 2, h / 2 + 2 * S); }
    if (stroke) { g.lineWidth = lw * 2 * S; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2); }
    g.fillStyle = fill; g.fillText(text, w / 2, h / 2 + (bg ? S * .5 : 0));
    s = { c, w: w / S, h: h / S };
    if (texts.size > 160) texts.clear();
    texts.set(key, s); keep(c); return s;
  }
  // 카운트다운 동안 쓸 글자를 몇 개씩 미리 그림으로(첫 타격 프레임이 글꼴 그리기로 길어지지 않게).
  const warmQ = []; let warmAll = [];
  function warmStep() {
    if (matStep()) return; // 재료가 다 바뀐 뒤에 색 그림을 만든다
    for (let n = 0; n < 3 && warmQ.length; n++) { const [kind, a, b] = warmQ.shift(); if (kind === 'fx') { fxArt.warm(a, b); break; } if (kind === 'num') atlas(a, b); else if (kind === 'bit') bitSprite(a < 0 ? 11 + EL_KEYS.indexOf(b) : a, b); else if (kind === 'smoke') tint('smoke', SMOKE_RGB[a]); else if (kind === 'glow') tint('glow', RGB[b] || b); else textSprite(a, b); }
  }

  /* ---------- 조각 모양(작은 그림 한 번 만들기) ---------- */
  const bitSpr = new Map();
  // 0 기본 빛 · 1 물방울 · 2 불씨 · 3 돌 · 4 먼지 · 5 서리 · 6 독 연기 · 7 잎 · 8 꽃잎 · 9 별(속성 색) · 10 모으기 별 · 11~18 속성 조각(fxImpact)
  const BIT = { bit: 0, drop: 1, ember: 2, rock: 3, dust: 4, frost: 5, puff: 6, leafbit: 7, petalbit: 8, star: 9, spark: 9, charge: 10 };
  function bitSprite(kind, el) {
    // 색이 속성과 상관없는 조각(물방울 · 돌 · 먼지 · 잎 …)은 한 장만
    const key = kind * 8 + (kind > 0 && kind < 9 ? 0 : elIdx(el)); let c = bitSpr.get(key); if (c) return c;
    const P = pal(el), n = Math.ceil(24 * S * (kind >= 11 ? 1.5 : 1)); c = mk(n, n); const g = c.getContext('2d'); g.scale(n / 24, n / 24);
    // V13.283 조각도 그림 재료로(없는 것은 아래 코드 모양 그대로)
    const pic = kind >= 11 ? { flame: 'flame', ice: 'shard', water: 'drop', leaf: 'leaf', earth: 'rock-a', wind: 'swirl', toxic: 'bubble', star: 'star' }[EL_KEYS[kind - 11]] : { 1: 'drop', 3: 'rock-a', 4: 'dust', 5: 'frost', 7: 'leaf', 8: 'petal', 9: 'star' }[kind];
    if (pic && ARENA_ART.has('mat-' + pic)) { g.drawImage(pic === 'star' ? tint('star', hexRgb(P.c1)) : mat[pic], 0, 0, 24, 24); if (pic === 'star') g.drawImage(tint('star', hexRgb(P.c1)), 0, 0, 24, 24); c.nb = inkBox(c); bitSpr.set(key, c); return keep(c); }
    const rad = (stops, rx = 12, ry = 12) => { g.save(); g.translate(12, 12); g.scale(rx / 12, ry / 12); radial(g, 0, 0, 12, stops); g.restore(); };
    if (kind === 0) rad([[0, '#fff'], [.5, P.c1], [.72, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0)']]);
    else if (kind === 1) { const gr = g.createRadialGradient(10, 9, 1, 12, 12, 9); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, '#7dd3fc'); gr.addColorStop(1, '#0284c7'); g.fillStyle = gr; g.beginPath(); g.ellipse(12, 12, 4.5, 6, 0, 0, TAU); g.fill(); }
    else if (kind === 2) rad([[0, '#fff'], [.35, '#fde047'], [.65, '#f97316'], [.72, 'rgba(249,115,22,0)'], [1, 'rgba(0,0,0,0)']]);
    else if (kind === 3) { g.fillStyle = '#a8a29e'; g.beginPath(); g.moveTo(6, 10); g.lineTo(11, 7); g.lineTo(17, 9); g.lineTo(16, 15); g.lineTo(9, 16); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(6, 10); g.lineTo(11, 7); g.lineTo(12, 11); g.fill(); }
    else if (kind === 4) rad([[0, 'rgba(214,211,209,.8)'], [.7, 'rgba(214,211,209,0)'], [1, 'rgba(0,0,0,0)']], 12, 8);
    else if (kind === 5) { g.fillStyle = '#e0f2fe'; g.beginPath(); for (const [x, y] of [[12, 3], [13.5, 10.5], [21, 12], [13.5, 13.5], [12, 21], [10.5, 13.5], [3, 12], [10.5, 10.5]]) g.lineTo(x, y); g.closePath(); g.fill(); }
    else if (kind === 6) rad([[0, 'rgba(216,180,254,.85)'], [.6, 'rgba(134,239,172,.4)'], [.72, 'rgba(134,239,172,0)'], [1, 'rgba(0,0,0,0)']], 12, 9);
    else if (kind === 7 || kind === 8) { const gr = g.createLinearGradient(6, 8, 18, 16); gr.addColorStop(0, kind === 7 ? '#bbf7d0' : '#fff'); gr.addColorStop(1, kind === 7 ? '#22c55e' : '#f9a8d4'); g.fillStyle = gr; g.beginPath(); g.moveTo(6, 16); g.quadraticCurveTo(6, 8, 18, 8); g.quadraticCurveTo(18, 16, 6, 16); g.fill(); }
    else if (kind === 9 || kind === 10) { g.beginPath(); for (const [x, y] of STAR5) g.lineTo(x * .24, y * .24); g.closePath(); g.save(); g.clip(); rad([[0, '#fff'], [.3, '#fff'], [.6, P.c1], [.7, P.c1], [1, 'rgba(0,0,0,0)']]); g.restore(); }
    else {
      const sh = SHAPE_PATHS[EL_KEYS[kind - 11]] || SHAPE_PATHS.star;
      try { g.fillStyle = P.c1; g.fill(new Path2D(sh[0])); if (sh[1]) { g.strokeStyle = P.c2; g.lineWidth = 1.3; g.lineCap = 'round'; g.stroke(new Path2D(sh[1])); if (kind === 11) { g.fillStyle = P.c2; g.fill(new Path2D(sh[1])); } } }
      catch { g.fillStyle = P.c1; g.beginPath(); g.arc(12, 12, 9, 0, TAU); g.fill(); }
    }
    c.nb = inkBox(c); bitSpr.set(key, c); return keep(c);
  }
  const orbSpr = new Map();
  function orbSprite(el) {
    let c = orbSpr.get(el); if (c) return c;
    const P = pal(el), n = Math.ceil(48 * S); c = mk(n, n); const g = c.getContext('2d'); g.scale(n / 48, n / 48);
    radial(g, 24, 24, 24, [[0, `rgba(${hexRgb(P.c1)},.55)`], [.5, `rgba(${hexRgb(P.c2)},.25)`], [1, 'rgba(0,0,0,0)']]);
    const gr = g.createRadialGradient(21, 20, 0, 24, 24, 12); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, P.c1); gr.addColorStop(.75, P.c2); gr.addColorStop(.77, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(24, 24, 12, 0, TAU); g.fill();
    orbSpr.set(el, c); return c;
  }

  /* ---------- 오브젝트 풀(정해진 크기, 지우기는 맨 끝과 바꾸기) ---------- */
  const F = n => new Float32Array(n), U8 = n => new Uint8Array(n);
  const swapOut = (A, j, last, keys) => { for (const k of keys) A[k][j] = A[k][last]; };
  // 조각(지금 DOM .ar-fx.bit · fxImpact 조각과 같은 움직임): 시작 → 중간(mo 시점) → 끝 세 점, 크기 · 회전 · 투명도도 세 점.
  const NB = POOL_MAX.bits, B = { x0: F(NB), y0: F(NB), x1: F(NB), y1: F(NB), x2: F(NB), y2: F(NB), mo: F(NB), s0: F(NB), s1: F(NB), s2: F(NB), r0: F(NB), r1: F(NB), r2: F(NB), a1: F(NB), t: F(NB), dur: F(NB), size: F(NB), kind: U8(NB), el: U8(NB), n: 0 };
  const BKEYS = ['x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'mo', 's0', 's1', 's2', 'r0', 'r1', 'r2', 'a1', 't', 'dur', 'size', 'kind', 'el'];
  function addBit(kind, el, size, x0, y0, x1, y1, x2, y2, mo, s0, s1, s2, r0, r1, r2, dur, delay = 0, a1 = 1) {
    if (B.n >= T.bits) return; const j = B.n++;
    B.x0[j] = x0; B.y0[j] = y0; B.x1[j] = x1; B.y1[j] = y1; B.x2[j] = x2; B.y2[j] = y2; B.mo[j] = mo;
    B.s0[j] = s0; B.s1[j] = s1; B.s2[j] = s2; B.r0[j] = r0; B.r1[j] = r1; B.r2[j] = r2; B.a1[j] = a1;
    B.t[j] = -delay; B.dur[j] = dur; B.size[j] = size; B.kind[j] = kind; B.el[j] = elIdx(el);
  }
  // 불꽃 줄 · 빛 알갱이 · 연기 · 파편(시험 페이지 풀 그대로)
  const NK = POOL_MAX.sparks, K = { x: F(NK), y: F(NK), vx: F(NK), vy: F(NK), life: F(NK), max: F(NK), len: F(NK), col: U8(NK), n: 0 };
  const KKEYS = ['x', 'y', 'vx', 'vy', 'life', 'max', 'len', 'col'];
  const NG = POOL_MAX.glows, G = { x: F(NG), y: F(NG), vx: F(NG), vy: F(NG), life: F(NG), max: F(NG), size: F(NG), el: U8(NG), n: 0 };
  const GKEYS = ['x', 'y', 'vx', 'vy', 'life', 'max', 'size', 'el'];
  const NM = POOL_MAX.smoke, M = { x: F(NM), y: F(NM), r: F(NM), vr: F(NM), vx: F(NM), vy: F(NM), life: F(NM), max: F(NM), a: F(NM), col: U8(NM), n: 0 };
  const MKEYS = ['x', 'y', 'r', 'vr', 'vx', 'vy', 'life', 'max', 'a', 'col'];
  const ND = POOL_MAX.debris, D = { x: F(ND), y: F(ND), z: F(ND), vx: F(ND), vy: F(ND), vz: F(ND), rot: F(ND), vr: F(ND), life: F(ND), max: F(ND), size: F(ND), n: 0 };
  const DKEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'rot', 'vr', 'life', 'max', 'size'];
  const SPARK_COL = ['#ffffff', ...EL_KEYS.map(k => ELEMENTS[k].c1)];
  const SMOKE_RGB = ['90,88,96', '214,211,209', '235,242,255', '200,150,255'];
  function addSparks(x, y, n, el, speed = 220, len = 9) {
    n = Math.round(n * T.mult);
    for (let i = 0; i < n; i++) { if (K.n >= T.sparks) return; const j = K.n++, a = rnd() * TAU, sp = speed * rr(.35, 1); K.x[j] = x; K.y[j] = y; K.vx[j] = Math.cos(a) * sp; K.vy[j] = Math.sin(a) * sp; K.max[j] = K.life[j] = rr(.18, .4); K.len[j] = len * rr(.6, 1.3); K.col[j] = el ? elIdx(el) + 1 : 0; }
  }
  function addGlow(x, y, n, el, speed = 60, size = 10, life = .5) {
    n = Math.max(1, Math.round(n * T.mult));
    for (let i = 0; i < n; i++) { if (G.n >= T.glows) return; const j = G.n++, a = rnd() * TAU, sp = speed * rr(.4, 1); G.x[j] = x; G.y[j] = y; G.vx[j] = Math.cos(a) * sp; G.vy[j] = Math.sin(a) * sp; G.max[j] = G.life[j] = life * rr(.6, 1.2); G.size[j] = size * rr(.6, 1.3); G.el[j] = elIdx(el); }
  }
  function addSmoke(x, y, n, col = 0, r = 14, spread = 14) {
    n = Math.max(1, Math.round(n * T.mult));
    for (let i = 0; i < n; i++) { if (M.n >= T.smoke) return; const j = M.n++, a = rnd() * TAU, d = rr(0, spread); M.x[j] = x + Math.cos(a) * d; M.y[j] = y + Math.sin(a) * d; M.r[j] = r * rr(.6, 1.2); M.vr[j] = r * rr(.8, 1.6); M.vx[j] = Math.cos(a) * rr(6, 20); M.vy[j] = Math.sin(a) * rr(6, 16) - rr(4, 10); M.max[j] = M.life[j] = rr(.8, 1.5); M.a[j] = rr(.45, .75); M.col[j] = col; }
  }
  function addDebris(x, y, n, power = 1) {
    n = Math.round(n * T.mult);
    for (let i = 0; i < n; i++) { if (D.n >= T.debris) return; const j = D.n++, a = rnd() * TAU, sp = rr(.15, 1) * 110 * power; D.x[j] = x + rr(-3, 3); D.y[j] = y + rr(-3, 3); D.z[j] = rr(0, 4); D.vx[j] = Math.cos(a) * sp; D.vy[j] = Math.sin(a) * sp * .6; D.vz[j] = rr(60, 160) * power; D.rot[j] = rnd() * TAU; D.vr[j] = rr(-12, 12); D.max[j] = D.life[j] = rr(.9, 1.5); D.size[j] = rr(5, 11); }
  }

  /* ---------- 큰 효과 · 고리 · 숫자 · 글자 목록(상한) ---------- */
  const fx = [], rings = [], nums = [], pops = [], ghosts = [];
  // layer 0: 바닥(펫 아래) · 1: 펫 위
  function addFx(dur, draw, layer = 1, delay = 0) {
    if (fx.length >= Math.min(LIST_MAX.fx, T.fx)) return null;
    const f = { t: -delay, dur, draw, layer }; fx.push(f); return f;
  }
  function addRing(x, y, rx0, ry0, rx1, ry1, w, color, dur, delay = 0, glow = 0) { if (rings.length < LIST_MAX.rings) rings.push({ x, y, rx0, ry0, rx1, ry1, w, color, dur, t: -delay, glow }); }

  /* ---------- 카메라: 흔들림 · 줌(연출만) ---------- */
  // V13.240 흔들림은 충격량(trauma) 방식: 큰 사건이 충격량을 더하고 흔들림 = 충격량² × 최대폭, 두 사인파의 합(무작위 떨림 아님) · 초당 1.6씩 빠진다.
  const cam = { trauma: 0, zooms: [] };
  const SHAKE_MAX = 11;
  function shake(big) { if (reduced()) return; if (!big && lite()) return; cam.trauma = Math.min(1, cam.trauma + (big ? .62 : .34)); }
  // 카메라: 보는 곳(view.x · y, 경기장 px) · 줌. 화면의 "보이는 경기장"(위 HUD 아래 ~ 아래 버튼 위) 가운데에 놓는다.
  const view = { x: 0, y: 0, z: 1, k: 1, ox: 0, oy: 0, sx: 0, sy: 0, snap: true, t: 0, css: '' };
  function zoom(at, amount = .08, ms = 520, keys = [[0, 0], [.3, 1], [.7, .8], [1, 0]]) { if (reduced()) return; cam.zooms.push({ x: at.x, y: at.y, a: amount, t: 0, dur: ms / 1000, keys }); if (cam.zooms.length > 3) cam.zooms.shift(); }
  const keyAt = (keys, p) => { for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) { const [p0, v0] = keys[i - 1], [p1, v1] = keys[i]; return lerp(v0, v1, (p - p0) / (p1 - p0 || 1)); } return keys[keys.length - 1][1]; };

  /* ---------- 연출 시간 ---------- */
  let stopT = 0, slowT = 0, freezeT = 0;
  const stopFx = ms => { if (!reduced() && ms > 0) stopT = Math.max(stopT, ms / 1000); };

  /* ---------- 사건 연출(지금 DOM 효과 1:1) ---------- */
  let dimTo = 0;
  // 바닥만 어둡게(펫 · 이펙트는 그대로 밝다). 필살기 앞 장면부터 터짐까지 한 번에 이어진다.
  const dim = (ms = 950, peak = 1) => { const now = performance.now(); if (still || now < dimTo - 60) return; dimTo = now + ms; dimEl?.animate?.([{ opacity: 0 }, { opacity: peak, offset: Math.min(.3, 180 / ms) }, { opacity: peak, offset: .72 }, { opacity: 0 }], { duration: ms }); };
  fxArt = createFxArt({ bare: () => tier === 0, keep, inked, inkBox, ctx, mat, mk, tint, pal, rgb: hexRgb, scale: () => S, lite, addFx, addRing, addSparks, addGlow, addSmoke, addDebris, addBit, art: n => artReady(n), tilt: VIEW.tilt, dim, stamp: (k, at, w, h, a) => stamp(k, at.x, at.y, w, h, k === 'leaf' || k === 'petal' ? rnd() * TAU : rr(-.5, .5), a, k === 'crater' ? 2 : 1) });
  // V13.287 움직이는 그림(vfx-<속성>) 스킬 연출. 그림이 있는 속성은 이쪽, 없으면 fxArt.
  const petAt = who => { const p = pets.get(who), d = p?.drawn; return d ? Object.assign(p.spot ||= {}, { x: d.x / 100 * GW, y: d.y / 100 * GH, sz: p.sz, fx: p.lookX ?? null, fy: p.lookY ?? null }) : null; };
  const vfx = createVfx({ mk, ctx, art: n => artReady(n), tint, rgb: hexRgb, pal, lite, tilt: VIEW.tilt, addFx, addSmoke, petAt, top: () => -view.oy / view.k, clock: () => performance.now() / 1000, screen: () => ctx.canvas.width * ctx.canvas.height / (S * view.k) ** 2,
    near: at => { let best = null, bd = 110; for (const who of pets.keys()) { const s = petAt(who), d = s ? Math.hypot(s.x - at.x, s.y - at.y) : 1e9; if (d < bd) { bd = d; best = s; } } return best; },
    stampCell: (im, sx, sy, sw, sh, at, w, h, rot, a, n) => stamp('', at.x, at.y, w, h, rot, a, n, [im, sx, sy, sw, sh]) });
  const api = {
    stats, get tier() { return tier; },
    px: (x, y) => ({ x: x / 100 * GW, y: y / 100 * GH }),
    // V13.240 경기장 크기(px, 규칙 100단위) · 기울기: arena.js가 방향 · 길이를 바꿀 때 쓴다(화면 끌기 → 규칙 방향).
    world: () => ({ w: GW, h: GH, tilt: VIEW.tilt }),
    // 경기장 px → 화면(경기장 칸) px: 지금 카메라 기준
    screen: (x, y) => ({ x: x * view.k + view.ox + view.sx, y: y * view.k + view.oy + view.sy }),
    // 바닥 그림을 다시(꾸미기 경기장이 바뀐 때)
    floor() { paintBase(); groundDirty = 1; },
    // 펫 칸: 그림이 바뀔 때만(교체 · 판 시작). team: me · foe · ally · enemy
    setPet(who, { key, form, src, poses = {}, team, name, multi = false, dummy = null }) {
      let p = pets.get(who);
      if (!p) { p = { who, poses: {}, poseImg: {}, flashT: 0, rec: null, poseK: '', poseT: 0, buffT: 0, entryT: 0, winT: 0, bobT: rnd() * 2, hop: 0, run: 0, lean: 0, face: 1, act: null }; pets.set(who, p); }
      p.key = key; p.form = form; p.team = team; p.name = name; p.multi = multi; p.sz = petSize(); p.dummy = dummy;
      p.flashT = 0; p.rec = null; p.poseK = ''; p.poses = {}; p.poseImg = {};
      if (p.src !== src) { p.src = src; p.img = null; p.spr = null; }
      const want = src;
      // 허수아비: 주소를 바꿔 두어 먼저 시작한 펫 그림 받기가 늦게 끝나도 덮어쓰지 않게.
      if (dummy) { p.src = `dummy:${dummy}`; const art = artReady('dummy'); p.img = null; p.spr = null; p.dummySpr = art ? null : dummySprite(Math.round(p.sz * S * SPR_K)); if (ARENA_ART.has('dummy')) whenImg('/assets/arena/dummy.webp', im => { if (p.dummy && p.src === `dummy:${dummy}`) { p.img = im; build(p); } }); return; }
      p.dummySpr = null;
      whenImg(src, im => { if (p.src === want) { p.img = im; build(p); } });
      for (const [k, s] of Object.entries(poses)) if (s) whenImg(s, im => { if (p.src !== want) return; p.poseImg[k] = im; poseSoon(p, k); });
    },
    // 다음 순서 펫 그림을 뒤에서 미리(카운트다운)
    prep(team, src, poses = []) { const px = () => Math.round(petSize() * S * SPR_K); for (const s of [src, ...poses]) if (s) whenImg(s, im => sprSoon(im, px(), rimOf(team), null, true)); },
    resize, warm(list) { warmAll = list; warmQ.push(...list); },
    // 그림 66 · 쓰러짐 별 · 허수아비를 카운트다운 동안 미리 받아 디코드(ARENA_ART에 있는 이름만)
    preload(names) { for (const n of names) if (ARENA_ART.has(n)) { const e = floorImage(`/assets/arena/${n}.webp`); const go = () => { if (artReady(n) && n.startsWith('vfx-')) vfx.prep(n.slice(4)); }; if (e.ok) go(); else e.wait.push(go); } },
    // 공격 · 맞는 자세 그림을 ms 동안(미리 받아 둔 것만)
    pose(who, kind, ms) { const p = pets.get(who); if (p?.poses[kind]) { p.poseK = kind; p.poseT = ms / 1000; } },
    // V13.287 맞은 직후 하얀 실루엣(터짐은 펫 뒤에 그려 앞이 비어 있다)
    silhouette(who, sec) { const p = pets.get(who); if (p) p.flashT = Math.max(p.flashT, sec); },
    hasVfx: el => vfx.has(el),
    // V13.287 필살기 앞 장면: 바닥 어둡게 · 카메라 · 힘 모으기 · 웅크린 공격 자세
    cast(who, at, el, ms, mine, nx = 0, ny = 0) {
      const sec = ms / 1000, p = pets.get(who); dim(ms + (mine ? 420 : 150), mine ? 1 : .6);
      if (mine) zoom(at, .24, ms + 160, [[0, 0], [.22, 1], [.86, 1.12], [1, 0]]);
      api.pose(who, 'attack', ms + 140); if (p && !reduced()) p.crouch = { t: 0, dur: sec, nx, ny };
      if (vfx.has(el)) vfx.charge(who, at, el, sec - .04, mine ? 2 : 1, nx, ny);
      else { // 아직 전용 그림이 없는 속성: 속성 색 빛 알갱이가 나선으로 모인다(카운트다운 때 만든 빛 그림만 씀)
        const R = mine ? 110 : 60, n = lite() ? 6 : mine ? 22 : 9, im = tint('glow', RGB[el]), L = Array.from({ length: n }, (_, i) => ({ a: i * 2.4, r: R * (.55 + (i * 37 % 10) / 22), d: i / n * .74, s: (mine ? 20 : 13) * (.7 + (i * 7 % 5) / 8) }));
        addFx(sec, (t, q) => { const s = petAt(who) || at, y = s.y - 14; for (const m of L) { const u = clamp((q - m.d) / .28, 0, 1); if (u <= 0 || u >= 1) continue; const v = 1 - u * u, g = m.a + u * 1.8; ctx.globalAlpha = Math.min(1, u * 5); ctx.drawImage(im, s.x + Math.cos(g) * m.r * v - m.s / 2, y + Math.sin(g) * m.r * v * .8 - m.s / 2, m.s, m.s); } const b = (mine ? 74 : 40) * (.35 + .65 * q); ctx.globalAlpha = .7; ctx.drawImage(im, s.x - b / 2, y - b / 2, b, b); ctx.globalAlpha = 1; }, 1);
      }
    },
    flash(who) { const p = pets.get(who); if (p) p.flashT = .11; },
    // 맞고 움찔(fxRecoil과 같은 박자 0.42초)
    recoil(who, dir, dy = 0, k = 1) { const p = pets.get(who); if (p && !reduced()) p.rec = { t: 0, dir, dy, k }; },
    // V13.283 공격 동작(보기만): 근접은 뒤로 당겼다 앞으로 내지르고, 쏘기는 반동으로 뒤로 밀린다. 판정 자리는 그대로.
    lunge(who, nx, ny, kind = 'melee') { const p = pets.get(who); if (p && !reduced()) p.act = { t: 0, nx, ny: ny * VIEW.tilt, keys: kind === 'melee' ? LUNGE : KICK, k: kind === 'ult' ? 1.7 : 1, dur: kind === 'melee' ? .3 : kind === 'ult' ? .46 : .34 }; },
    aura(who, el) { const p = pets.get(who); if (p) { p.buffT = .6; p.buffEl = el; if (vfx.has(el)) vfx.buff(who, el); } },
    entry(who) { const p = pets.get(who); if (!p || reduced()) return; p.entryT = 1.2; const f = addFx(.3, () => {}, 0, .29); if (f) f.start = () => { const d = p.drawn; if (d) { const x = d.x / 100 * GW, y = d.y / 100 * GH; addRing(x, y, 8, 5, 62, 36, 4, '#ffffff', .4, 0, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; addBit(4, 'earth', 26, x, y, x + Math.cos(a) * 26, y + Math.sin(a) * 12, x + Math.cos(a) * 44, y + Math.sin(a) * 20 - 6, .5, .5, 1.1, 1.4, 0, 0, 0, .5); } } }; },
    // V13.287 승리 장면(1.4초): 카메라가 이긴 펫에게 다가가고, 바닥이 어두워지며 발밑에서 속성 기운이 솟고, 속성 조각이 꽃가루처럼 쏟아진다. 팀 친구(side)는 같이 뛰기만 한다.
    win(who, side = false, el = '') {
      const p = pets.get(who), d = p?.drawn; if (!p || reduced()) return; p.winT = 1.4; if (side || !d) return; for (const [w, q] of pets) if (w !== who && q.team !== 'ally') q.lost = true; // 진 쪽은 스르르 사라진다
      const x = d.x / 100 * GW, y = d.y / 100 * GH, at = { x, y }; liveTill = performance.now() + 1500; fx.length = 0; stopT = slowT = 0; // 남은 싸움 이펙트는 걷고 부드럽게(쉬는 동안의 1초 20장이 아니라 매 화면)
      dim(1500); zoom({ x, y: y - p.sz * .3 }, .42, 1700, [[0, 0], [.2, 1.08], [.3, 1], [.9, 1.05], [1, 1.05]]); addRing(x, y, 12, 7, 128, 74, 6, pal(el).c1, .6, 0, 1);
      if (vfx.has(el)) vfx.victory(who, at, el); else { addSparks(x, y - 20, 30, el, 260, 12); addGlow(x, y - 20, 12, el, 120, 16, .8); }
    },
    ultFreeze(ms) { freezeT = Math.max(freezeT, ms / 1000); },
    // 잔상: 지금 자리 · 방향의 펫 그림이 반투명 · 밝게 0.32초
    afterimage(who) { const p = pets.get(who), d = p?.drawn; if (!p?.spr || !d) return; if (ghosts.length >= LIST_MAX.ghosts) ghosts.shift(); ghosts.push({ spr: p.spr, x: d.x, y: d.y, sz: p.sz, flip: d.flip, t: 0, dur: .32, kind: 'after' }); },
    // 쓰러짐: 회색 펫이 떠올랐다 가라앉으며 사라짐(0.9초) + 쓰러짐 별(그림 fx-faint, 1.4초) + 연기 조금
    // pos: 경기장 좌표(%)
    faint(who, pos) {
      const p = pets.get(who), at = api.px(pos.x, pos.y);
      if (p?.spr) { if (ghosts.length >= LIST_MAX.ghosts) ghosts.shift(); ghosts.push({ spr: p.spr, gray: tinted(p.spr, 'gray'), x: pos.x, y: pos.y, sz: p.sz, flip: p.drawn?.flip, t: 0, dur: .9, kind: 'down' }); }
      const star = artReady('fx-faint');
      if (star) addFx(1.4, (t, q) => { const a = q < .2 ? q / .2 : 1 - (q - .2) / .8, s = q < .2 ? .4 + q / .2 * .6 : 1; ctx.globalAlpha = clamp(a, 0, 1); drawImg(star, at.x, at.y - 70, 84 * s, 84 * s, (1 - Math.min(1, q / .2)) * -.35); });
      addSmoke(at.x, at.y - 10, 5, 0, 12, 10);
    },
    hitStop: stopFx,
    slow(ms) { if (!reduced()) slowT = Math.max(slowT, ms / 1000); },
    shake, zoom,
    punch(amount = .045, at = null) { zoom(at || { x: view.x, y: view.y }, amount, 260, [[0, 0], [.22, 1], [1, 0]]); },
    // 바닥에 굽기(보기만의 것, 판정과 무관 · 되감아도 지우지 않는다)
    stamp(kind, at, w, h, alpha = .5) { stamp(kind, at.x, at.y, w, Math.max(h, w * .85), rnd() * TAU, alpha, kind === 'crack-star' ? 2 : 1); },

    spark(at, el) { if (vfx.has(el)) return; fxArt.hit(at, el, 1); },
    beam(from, to, el, big, who = '') {
      if (!vfx.has(el)) return fxArt.beam(from, to, el, big);
      if (!big && el === 'star') return vfx.arc(from, to);
      vfx.jet(who, from, Math.hypot(to.x - from.x, to.y - from.y), Math.atan2(to.y - from.y, to.x - from.x), el, big ? 176 : 80, big ? .8 : .45, big ? 2 : 1);
    },
    // V13.287 예비 동작: 입으로 빨려 드는 소용돌이(big 1 기술 · 2 필살기)
    charge(who, at, el, ms, big = 1, nx = 0, ny = 0) { if (vfx.has(el)) { vfx.charge(who, at, el, ms / 1000, big, nx, ny); const p = pets.get(who); if (p && !reduced()) p.crouch = { t: 0, dur: ms / 1000, nx, ny }; } },
    claw(at, nx, ny, el) { if (vfx.has(el) && (el === 'wind' || el === 'leaf')) vfx.slash(at, nx, ny, el); else fxArt.slash(at, nx, ny, el); },
    // 돌진 꼬리(풀 · 바람)
    rush(who, at, el) { if (vfx.has(el)) vfx.rush(who, el); else api.speedLines(at, el); },
    boom(at, el, big) { if (vfx.has(el)) vfx.boom(at, el, big); api.quake(at, el, big); },
    muzzle(at, nx, ny, el, who = '', big = 0) { if (vfx.has(el)) vfx.muzzle(at, nx, ny, el, who, big); else fxArt.muzzle(at, nx, ny, el); },
    // 맞은 자리 섬광(1 평타 · 2 스킬 · 3 필살)
    hit(at, el, n) { if (vfx.has(el)) vfx.hit(at, el, n); else fxArt.hit(at, el, n); },
    blast(at, el, R) { if (vfx.has(el)) { vfx.blast(at, el, R); stamp('crater', at.x, at.y, R * 1.05, R * .9, 0, .6, 2); } else fxArt.blast(at, el, R); },
    quake(at, el, big) { if (vfx.has(el)) { addDebris(at.x, at.y, big ? 14 : 7, 1.1); return; } fxArt.quake(at, el, big); },
    // 작은 조각 n개를 둘레로(지금 bits: 미리 정한 고른 각도, 보통 8개 · 저사양 4개까지)
    bits(cls, at, n, dist, ms, el, seed = 0) {
      const kind = BIT[cls] ?? 0, k = Math.min(n, T.per), charge = cls === 'charge';
      for (let i = 0; i < k; i++) {
        const a = (i + seed) % 8 * 2.39996, d = dist * (.6 + (i % 3) * .2), dx = Math.cos(a) * d, dy = Math.sin(a) * d * .7;
        const size = cls === 'dust' ? 18 : cls === 'puff' ? 22 : 12;
        if (charge) addBit(kind, el, size, at.x + dx, at.y + dy, at.x + dx / 2, at.y + dy / 2, at.x, at.y, .5, .4, .7, 1, 0, 0, 0, ms / 1000, i * .03, 1);
        else addBit(kind, el, size, at.x, at.y, at.x + dx * .6, at.y + dy * .6, at.x + dx, at.y + dy, .5, 1.1, 1, .7, 0, rr(-2, 2), rr(-4, 4), ms / 1000, i * .03, 1);
      }
    },
    ring(at, el, r = 14) {
      const P = pal(el), R = r / 100 * GW;
      addRing(at.x, at.y, R * .2, R * .11, R, R * .55, 5, P.c1, .6, 0, 1);
    },
    // 맞는 순간 조각(battle-fx fxImpact를 캔버스로): 속성 모양 조각 6 · 9 · 12개 + 속성 고리
    impact(at, el, tierN = 1) {
      if (vfx.has(el)) return vfx.erupt(at, el, tierN);
      fxArt.bloom(at, el, tierN);
      const P = pal(el), n = Math.ceil((tierN >= 3 ? 12 : tierN === 2 ? 9 : 6) * (lite() ? .5 : 1)), kind = 11 + elIdx(el), X = at.x, Y = at.y;
      for (let i = 0; i < n; i++) {
        const a = TAU * i / n + rr(-.25, .25), d = rr(46, 66) + tierN * 14, s = (rr(13, 20) + tierN * 3) / 12, x = Math.cos(a) * d, y = Math.sin(a) * d;
        if (el === 'flame') addBit(kind, el, 12, X, Y, X + x * .8, Y + y * .8 - 26, X + x, Y + y - 58, .5, .4 * s, 1.1 * s, .2 * s, 0, 0, 0, .52);
        else if (el === 'ice') addBit(kind, el, 12, X, Y, X + x * 1.15, Y + y * 1.15, X + x * 1.3, Y + y * 1.3 + 12, .6, .3 * s, s, .6 * s, 0, rr(-3.8, 3.8), rr(-5.2, 5.2), .48);
        else if (el === 'water') addBit(kind, el, 12, X, Y, X + x * .7, Y - Math.abs(y) - 36, X + x * 1.1, Y + 34 + Math.abs(y) * .2, .45, .4 * s, s, .7 * s, 0, 0, 0, .64);
        else if (el === 'leaf') addBit(kind, el, 12, X, Y, X + Math.cos(a + .9) * d * .8, Y + Math.sin(a + .9) * d * .8, X + Math.cos(a + 1.6) * d * 1.1, Y + Math.sin(a + 1.6) * d * 1.1 + 18, .55, .4 * s, s, .5 * s, 0, rr(3.5, 5.2), rr(7, 9.8), .7);
        else if (el === 'earth') addBit(kind, el, 12, X, Y, X + x * .7, Y - Math.abs(y) - 40, X + x, Y + 30 + Math.abs(y) * .3, .4, .4 * s, s, .8 * s, 0, rr(-3, 3), rr(-6, 6), .62);
        else if (el === 'wind') addBit(kind, el, 12, X, Y, X + x * 1.2, Y + y * 1.2, X + x * 1.5, Y + y * 1.5, .55, .3 * s, s, .5 * s, a, a + 2.1, a + 3.8, .46);
        else if (el === 'toxic') addBit(kind, el, 12, X, Y, X + x * .8, Y + y * .5 - 30, X + x, Y + y * .3 - 70, .5, .3 * s, s, 1.3 * s, 0, 0, 0, .7, 0, .95);
        else addBit(kind, el, 12, X, Y, X + x, Y + y, X + x * 1.25, Y + y * 1.25, .6, .3 * s, s, .3 * s, 0, rr(-3, 3), 0, .52);
      }
      const ring = (size, ms, c = P.c1, squash = 1, delay = 0) => addRing(X, Y, size * .1, size * squash * .1, size / 2, size * squash / 2, 3, c, ms / 1000, delay / 1000, 1);
      if (el === 'ice') { ring(120 + tierN * 40, 480, '#ffffff'); addBit(kind, el, 12, X, Y, X, Y, X, Y, .4, .1 * (54 + tierN * 14) / 12, (54 + tierN * 14) / 12, 1.15 * (54 + tierN * 14) / 12, 0, 1, 1.6, .52, 0, .95); }
      else if (el === 'water') { ring(130 + tierN * 36, 560, P.c2, .42); ring(90 + tierN * 28, 560, P.c1, .42, 90); }
      else if (el === 'earth') { ring(140 + tierN * 44, 520, P.c2, .5); ring(100 + tierN * 30, 520, P.c1, .5, 70); }
      else if (el === 'wind') for (const rot of [-32, 28]) { const L = 150 + tierN * 40, r = rot * Math.PI / 180; addFx(.46, (t, q) => { const sx = q < .35 ? .1 + .9 * easeOut(q / .35) : 1.05, a = q < .35 ? 1 : 1 - (q - .35) / .65; ctx.save(); ctx.translate(X, Y); ctx.rotate(r); ctx.scale(sx, 1); ctx.globalAlpha = a; const gr = ctx.createLinearGradient(-L / 2, 0, L / 2, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, P.c2); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(-L / 2, -2.5, L, 5); ctx.restore(); }); }
      else ring((el === 'toxic' || el === 'leaf' ? 110 + tierN * 36 : el === 'flame' ? 110 + tierN * 40 : 120 + tierN * 40), el === 'toxic' ? 560 : el === 'flame' ? 460 : 500, P.c2, el === 'toxic' ? .6 : 1);
      if (tierN >= 2) addSparks(X, Y, 6 + tierN * 3, el, 240, 10);
    },
    speedLines(at, el) {
      const P = pal(el);
      addFx(.48, (t, q) => {
        const s = .5 + .8 * q, a = q < .25 ? q / .25 * .95 : .95 * (1 - (q - .25) / .75);
        ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(q * .17); ctx.scale(s, s); ctx.globalAlpha = a; ctx.strokeStyle = P.c2; ctx.lineCap = 'round';
        for (let i = 0; i < 14; i++) { const g = i / 14 * TAU; ctx.lineWidth = i % 2 ? 2 : 3.5; ctx.beginPath(); ctx.moveTo(Math.cos(g) * 46, Math.sin(g) * 46); ctx.lineTo(Math.cos(g) * 92, Math.sin(g) * 92); ctx.stroke(); }
        ctx.restore();
      });
    },
    crit(at) {
      const art = artReady('fx-crit');
      addFx(.5, (t, q) => {
        const s = .2 + 1.1 * easeOut(q), a = 1 - easeIn(q);
        ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(q * 1.2); ctx.scale(s, s); ctx.globalAlpha = a;
        if (art) ctx.drawImage(art, -42, -42, 84, 84);
        else { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#fde047'; ctx.save(); ctx.rotate(i / 8 * TAU); ctx.beginPath(); ctx.moveTo(-3.5, -12); ctx.lineTo(0, -42); ctx.lineTo(3.5, -12); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); }
        ctx.restore();
      });
      addGlow(at.x, at.y, 4, 'star', 80, 14, .35);
    },
    scorch(at) { if (vfx.has('flame')) return; addFx(1.6, (t, q) => { ctx.globalAlpha = 1 - q; ctx.drawImage(darkEllipse(), at.x - 55, at.y - 22, 110, 44); }, 0); api.stamp('scorch', at, 90, 36, .35); },
    meteorfall(at, fallMs, mini = false) { if (vfx.has('flame')) vfx.meteor(at, fallMs / 1000, mini, artReady('fx-meteor')); else fxArt.meteor(at, fallMs / 1000, mini); },
    ultfx(at, el, kind, artName, from = at) { if (vfx.has(el)) { dim(); vfx.ult(at, el, from); } else fxArt.ult(at, el, artName ? artReady(artName) : null); },
    ult2ring(at, el, R) { if (vfx.has(el)) { dim(); vfx.round(at, el, R); } else fxArt.ring(at, el, R); },
    ult2line(from, len, w, ang, el, who = '') { if (vfx.has(el)) { dim(); vfx.line(from, len, w, ang, el, who); } else fxArt.line(from, len, w, ang, el); },
    // 굵은 줄기(물대포 · 덩굴 · 번개): 쏜 자리에서 조준 방향으로, 길이가 늘었다 줄며 사라짐
    stream(from, len, thick, ang, el, id, artName, who = '') { if (vfx.has(el)) return vfx.jet(who, { x: from.x, y: from.y + 12 }, len, ang, el, clamp(thick * 2, 72, 108), id === 'chain' ? .5 : .62, 1); fxArt.stream(from, len, thick, ang, el, id, artName ? artReady(artName) : null); },
    // 숫자: 미리 그린 아틀라스에서 잘라 찍는다. text가 있으면(막음!) 글자 그림.
    num(at, value, style, el, text = '') {
      if (nums.length >= LIST_MAX.nums) nums.shift();
      // 떠 있는 숫자와 겹치면 옆 · 위의 빈자리로 비켜 선다(18 · 19가 포개져 안 읽히던 것).
      const big = style === 'ult' || style === 'ultcrit', w = (text ? 3 : String(value).length) * (big ? 24 : 15) + 4, h = big ? 40 : 26, up = NUM_SLOTS.find(([ox, oy]) => !nums.some(o => o.t < o.dur * .75 && Math.abs(o.x - at.x - ox * w) < (o.w + w) / 2 && Math.abs(o.y - at.y - oy * h) < (o.h + h) / 2)) || NUM_SLOTS[0];
      nums.push({ x: at.x + up[0] * w, y: at.y + up[1] * h, w, h, v: String(value), style, el, text, t: vfx.has(el) ? .1 : 0, dur: style === 'ult' || style === 'ultcrit' ? 1.15 : .9, k: style === 'ult' || style === 'ultcrit' ? 1.7 : style === 'crit' ? 1.6 : style === 'skill' ? 1.45 : 1.3 });
    },
    // V13.240 경기장 위 글자는 5종만(구성안 3-5): 기술 이름표(펫 발밑, 펫마다 1개 · 새 것이 바꿈) · 큰 외침(급소! · 효과 굉장!, 화면에 1개 · 0.5초 안에 오면 버림)
    //   · 상태 글자(펫 발밑, 펫마다 0.6초에 1개) · 데미지 숫자(num) · 쓰러짐 배너(DOM). 안내 토스트(hint) · 등장/교체 · '효과 별로' 같은 그 밖의 글자는 그리지 않는다.
    //   카운트다운(3 · 2 · 1 · FIGHT!)은 싸우기 전 화면 가운데(큰 외침 자리), 친구 이모트는 말풍선(이름표 자리)으로 둔다.
    //   cls: 지금 .ar-fx.pop 클래스 그대로(skill me · stun foe · crit · eff · count go · emote o2 …), 'el-불꽃' 같은 속성 · 칸 이름이 들어 있으면 쓴다.
    pop(text, at, cls = '') {
      const c = ` ${cls} `, words = cls.split(/\s+/), who = words.find(w => pets.has(w)) || '', el = (words.find(w => w.startsWith('el-')) || '').slice(3);
      const kind = c.includes(' count ') ? 'count' : c.includes(' emote ') ? 'tag' : c.includes(' skill ') ? 'tag' : c.includes(' crit ') || (c.includes(' eff ') && !c.includes(' weak ')) ? 'shout' : c.includes(' stun ') || c.includes(' enter ') ? 'status' : c.includes(' heal ') ? 'num' : '';
      if (!TEXT_KINDS.includes(kind)) { stats.dropped = (stats.dropped || 0) + 1; return; }
      const style = kind === 'count' ? (c.includes(' go ') ? 'go' : 'count') : c.includes(' emote ') ? (who && who !== 'me' ? 'emotefoe' : 'emote') : kind === 'tag' ? `tag2|${el in ELEMENTS ? el : who === 'me' ? 'me' : 'foe'}` : kind === 'shout' ? (c.includes(' crit ') ? 'shout|crit' : 'shout|eff') : kind === 'status' ? 'status' : 'heal';
      const now = performance.now() / 1000;
      if (kind === 'shout') { const o = pops.find(q => q.kind === 'shout'); if (o && o.t < .5) return; if (o) pops.splice(pops.indexOf(o), 1); }
      if (kind === 'tag' && who) { const o = pops.find(q => q.kind === 'tag' && q.who === who); if (o) pops.splice(pops.indexOf(o), 1); }
      if (kind === 'status' && who) { if (now - (statusAt.get(who) || 0) < .6) return; statusAt.set(who, now); }
      if (pops.length >= LIST_MAX.texts) pops.shift();
      pops.push({ text: String(text), x: at.x, y: at.y, style, kind, who, t: 0, dur: kind === 'count' ? .95 : style.startsWith('emote') ? 1.8 : kind === 'tag' ? 1.1 : kind === 'shout' ? .9 : 1 });
      if (style === 'go') stats.fightAt = performance.now();
    },
    // 승리 · 쓰러짐 글자가 나올 때: 같은 자리의 외침(효과 굉장!)을 지운다. 끝났으면 숫자도.
    hush(all = false) { for (let i = pops.length - 1; i >= 0; i--) if (pops[i].kind === 'shout') pops.splice(i, 1); if (all) nums.length = 0; },
    count: () => ({ fx: fx.length, bits: B.n, sparks: K.n, glows: G.n, smoke: M.n, debris: D.n, rings: rings.length, nums: nums.length, texts: pops.length, ghosts: ghosts.length, scars }),
    clear() { fx.length = rings.length = nums.length = pops.length = ghosts.length = 0; B.n = K.n = G.n = M.n = D.n = 0; cam.trauma = 0; cam.zooms.length = 0; vfx.clear(); },
    render, destroy
  };

  let darkE = null;
  function darkEllipse() { if (darkE) return darkE; darkE = mk(90, 34); const g = darkE.getContext('2d'); g.save(); g.translate(45, 17); g.scale(1, 34 / 90); radial(g, 0, 0, 45, [[0, 'rgba(60,35,15,.55)'], [.65, 'rgba(60,35,15,0)'], [1, 'rgba(0,0,0,0)']]); g.restore(); return darkE; }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, h / 2, Math.abs(w) / 2)); else ctx.rect(x, y, w, h); }
  function drawImg(im, x, y, w, h, rot) { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); const k = Math.min(w / (im.naturalWidth || im.width), h / (im.naturalHeight || im.height)), dw = (im.naturalWidth || im.width) * k, dh = (im.naturalHeight || im.height) * k; ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh); ctx.restore(); }

  /* ---------- V13.240 카메라 따라가기 ---------- */
  // 내 펫을 따라가고 가장 가까운 상대 쪽으로 30%(최대 12단위) 앞서 본다. 내 펫이 없으면(탈락 · 다시 보기 끝) 살아 있는 펫들의 가운데.
  //   줌: 상대와 12단위 안이면 1.18, 40단위 넘으면 0.9(2:2 · 난투는 0.8배). 경기장 밖은 거의 안 보이게 가둔다.
  const alive = b => b && !(b.out >= 0) && !(b.enter > 0);
  function follow(sc, dt) {
    const v = sc?.cur; if (!v) return;
    const multi = sc.slots.length > 2;
    let tx = 50, ty = 50, d = 26;
    const me = alive(v.me) ? placeOf(sc, 'me') : null;
    let best = null, bd = 1e9, n = 0, cx = 0, cy = 0;
    for (const who of sc.slots) {
      const b = v[who]; if (!alive(b)) continue; const at = placeOf(sc, who); n++; cx += at.x; cy += at.y;
      if (who === 'me' || sc.ally?.(who)) continue;
      if (me) { const dd = Math.hypot(at.x - me.x, at.y - me.y); if (dd < bd) { bd = dd; best = at; } }
    }
    if (me) {
      tx = me.x; ty = me.y;
      if (best) { const lx = (best.x - me.x) * VIEW.lead, ly = (best.y - me.y) * VIEW.lead, l = Math.hypot(lx, ly), k = l > VIEW.leadMax ? VIEW.leadMax / l : 1; tx += lx * k; ty += ly * k; d = bd; }
    } else if (n) { tx = cx / n; ty = cy / n; }
    const zt = (multi ? VIEW.zMulti : 1) * clamp(lerp(VIEW.zMax, VIEW.zMin, (d - 12) / 28), VIEW.zMin, VIEW.zMax);
    // 몸 가운데(발보다 조금 위)를 본다
    const wx = tx / 100 * GW, wy = ty / 100 * GH - VIEW.petUnits * U * .3;
    if (view.snap) { view.x = wx; view.y = wy; view.z = zt; view.snap = false; view.gx = wx; view.gy = wy; }
    else {
      // 데드존(렉 방지): 보는 곳은 목표가 가운데 상자(가로 ±5 · 세로 ±3.5단위) 밖으로 나간 만큼만 따라간다 → 펫이 조금 움직일 때 카메라 · 바닥 층이 멈춰 있다.
      const bx = 5 * U, by = 3.5 * U * VIEW.tilt;
      if (wx > view.gx + bx) view.gx = wx - bx; else if (wx < view.gx - bx) view.gx = wx + bx;
      if (wy > view.gy + by) view.gy = wy - by; else if (wy < view.gy - by) view.gy = wy + by;
      const a = 1 - Math.exp(-dt / VIEW.follow), az = 1 - Math.exp(-dt / (VIEW.follow * 2.2));
      view.x += (view.gx - view.x) * a; view.y += (view.gy - view.y) * a;
      if (Math.abs(view.gx - view.x) < .3) view.x = view.gx; if (Math.abs(view.gy - view.y) < .3) view.y = view.gy;
      const zq = Math.round(zt * 25) / 25; view.z += (zq - view.z) * az; if (Math.abs(zq - view.z) < .003) view.z = zq;
    }
    // 가두기: 보이는 경기장이 판(규칙 -3~103 × -6~104)보다 크면 가운데, 아니면 판 밖이 거의 안 보이게
    const z = view.z, hw = W / 2 / z, up = ((inset.top + H - inset.bot) / 2 - inset.top) / z, down = up;
    const lo = -3 / 100 * GW, hi = 103 / 100 * GW, top = -6 / 100 * GH, bot = 104 / 100 * GH;
    view.x = hi - lo <= hw * 2 ? (lo + hi) / 2 : clamp(view.x, lo + hw, hi - hw);
    view.y = bot - top <= up + down ? (top + bot) / 2 : clamp(view.y, top + up, bot - down);
    view.gx = clamp(view.gx, Math.min(view.x, lo + hw), Math.max(view.x, hi - hw)); view.gy = clamp(view.gy, Math.min(view.y, top + up), Math.max(view.y, bot - down));
  }
  // V13.240 조준 표시(예전 DOM .ar-aim): 바닥에 눕혀 그린다 — 화살표 · 부채꼴 · 원(놓일 자리). 방향은 규칙 방향 그대로.
  // V13.288 겨누는 상대 발밑 얇은 고리 하나(사거리 안이면 또렷하게, 밖이면 흐린 점선). 누구인지는 arena.js가 규칙과 같은 함수로 정해 준다.
  function drawMark(sc) {
    const k = sc.mark; if (!k?.who || !alive(sc.cur[k.who])) return;
    const at = placeOf(sc, k.who); ctx.save(); ctx.translate(at.x / 100 * GW, at.y / 100 * GH + 7); ctx.scale(1, VIEW.tilt);
    ctx.globalAlpha = k.near ? .95 : .4; ctx.lineWidth = U * .32; ctx.strokeStyle = '#fde68a'; if (!k.near) ctx.setLineDash([U * 1.3, U * 1.1]);
    ctx.beginPath(); ctx.arc(0, 0, BODY_U * U * 1.34, 0, TAU); ctx.stroke(); ctx.restore();
  }
  function drawAim(sc) {
    drawMark(sc);
    const a = sc.aim, v = sc.cur; if (!a || !alive(v.me)) return;
    const at = placeOf(sc, 'me'), x = at.x / 100 * GW, y = at.y / 100 * GH, u = U, ang = Math.atan2(a.ay, a.ax);
    ctx.save();
    if (a.shape === 'circle' && a.spot) {
      const sx = a.spot.x / 100 * GW, sy = a.spot.y / 100 * GH, r = (a.r || 12) * u;
      ctx.translate(sx, sy); ctx.scale(1, VIEW.tilt);
      radial(ctx, 0, 0, r, [[0, 'rgba(96,165,250,.42)'], [.8, 'rgba(96,165,250,.16)'], [1, 'rgba(96,165,250,.08)']]);
      ctx.setLineDash([u * 1.2, u * .9]); ctx.lineWidth = u * .45; ctx.strokeStyle = 'rgba(191,219,254,.95)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore(); ctx.save(); ctx.translate(x, y); ctx.scale(1, VIEW.tilt); ctx.globalAlpha = .7; ctx.lineWidth = u * .35; ctx.strokeStyle = 'rgba(191,219,254,.9)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo((sx - x), (sy - y) / VIEW.tilt); ctx.stroke();
    } else {
      ctx.translate(x, y); ctx.scale(1, VIEW.tilt); ctx.rotate(ang);
      if (a.shape === 'fan') {
        const R = (a.len || 26) * u, h = .61;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -h, h); ctx.closePath();
        const gr = ctx.createRadialGradient(0, 0, R * .2, 0, 0, R); gr.addColorStop(0, 'rgba(147,197,253,.55)'); gr.addColorStop(1, 'rgba(147,197,253,.12)'); ctx.fillStyle = gr; ctx.fill();
        ctx.lineWidth = u * .3; ctx.strokeStyle = 'rgba(219,234,254,.85)'; ctx.stroke();
      } else {
        const L = (a.len || 32) * u, w = 1.6 * u, hw = 3 * u, hl = 4 * u;
        const gr = ctx.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(147,197,253,.1)'); gr.addColorStop(1, 'rgba(147,197,253,.75)'); ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(BODY_U * u, -w); ctx.lineTo(L - hl, -w); ctx.lineTo(L - hl, -hw); ctx.lineTo(L, 0); ctx.lineTo(L - hl, hw); ctx.lineTo(L - hl, w); ctx.lineTo(BODY_U * u, w); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  // V13.240 화면 밖 상대: 화면 가장자리에 방향 표시(팀 색 동그라미 + 그 펫 얼굴 + 삼각형). 보이는 경기장(HUD 아래 ~ 버튼 위) 안쪽으로 붙인다.
  function drawOffscreen(sc, now) {
    const v = sc.cur, m = 26, t0 = inset.top + m, b0 = H - inset.bot - m * .6;
    for (const who of sc.slots) {
      if (who === 'me' || sc.ally?.(who)) continue;
      const b = v[who], p = pets.get(who); if (!alive(b) || !p) continue;
      const at = placeOf(sc, who), sx = at.x / 100 * GW * view.k + view.ox, sy = (at.y / 100 * GH - p.sz * .3) * view.k + view.oy;
      if (sx > -8 && sx < W + 8 && sy > inset.top - 8 && sy < H - inset.bot + 8) continue;
      const ex = clamp(sx, m, W - m), ey = clamp(sy, t0, b0), ang = Math.atan2(sy - ey, sx - ex), col = who === 'o2' && sc.slots.length === 3 ? '#f59e0b' : '#f43f5e';
      const pulse = reduced() ? 1 : .85 + .15 * Math.sin(now / 1000 * TAU * 1.4);
      ctx.save(); ctx.translate(ex, ey);
      ctx.save(); ctx.rotate(ang); ctx.translate(21, 0); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-3, -7); ctx.lineTo(-3, 7); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.globalAlpha = .92; ctx.fillStyle = 'rgba(8,12,32,.78)'; ctx.beginPath(); ctx.arc(0, 0, 17 * pulse, 0, TAU); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
      if (p.spr) { ctx.globalAlpha = 1; ctx.drawImage(p.spr.body, -14, -15, 28, 28); }
      ctx.restore();
    }
  }

  /* ---------- 그리기 ---------- */
  let frameLog = [], lastTierCheck = 0, settle = false;
  function render(now, f) {
    if (dead) return;
    if (!cvs.isConnected) return destroy();
    if (f != null) frac = f;
    drawnAt = now;
    const dt = last ? clamp((now - last) / 1000, 0, .1) : 0; last = now;
    if (dt && !resting) frameLog.push(dt * 1000); // 카운트다운 · 끝(1초 20장)의 간격은 세지 않는다: 빠른 폰도 느리다고 잘못 보게 된다
    if (now - lastTierCheck > TIER_CHECK_MS) { lastTierCheck = now; autoTier(); }
    const fdt = stopT > 0 ? 0 : slowT > 0 ? dt * .35 : dt;
    stopT = Math.max(0, stopT - dt); slowT = Math.max(0, slowT - dt); freezeT = Math.max(0, freezeT - dt);
    stats.frames++;
    if (now - stillAt > 1000 || now < stillAt) { stillAt = now; still = !!host.reduced?.(); }
    if (!resting) warmStep();
    const scene = host.scene?.();
    // 카메라(따라가기 · 줌 펀치 · 흔들림): 경기장 px → 화면. 바닥 층(DOM)과 캔버스가 같은 값을 쓴다.
    follow(scene, dt);
    let pv = 0, qx = 0, qy = 0;
    for (let i = cam.zooms.length - 1; i >= 0; i--) { const q = cam.zooms[i]; q.t += slowT > 0 ? dt * .35 : dt; if (q.t >= q.dur) { cam.zooms.splice(i, 1); continue; } const v = q.a * keyAt(q.keys, q.t / q.dur); if (v > pv) { pv = v; qx = q.x; qy = q.y; } }
    // 줌 펀치는 맞은 곳을 중심으로: 화면 = 경기장 × z(1+v) + (기준점 − z(보는 곳 + 맞은 곳 × v))
    const ax = W / 2, ay = (inset.top + H - inset.bot) / 2, z = view.z;
    view.k = z * (1 + pv); view.ox = ax - z * (view.x + qx * pv); view.oy = ay - z * (view.y + qy * pv);
    cam.trauma = Math.max(0, cam.trauma - dt * 1.6); view.t += dt;
    const amp = cam.trauma * cam.trauma * SHAKE_MAX;
    view.sx = amp ? amp * (Math.sin(view.t * 47) + .55 * Math.sin(view.t * 83 + 1.3)) / 1.55 : 0;
    view.sy = amp ? amp * (Math.sin(view.t * 59 + .7) + .55 * Math.sin(view.t * 71 + 2.1)) / 1.55 : 0;
    const base = () => ctx.setTransform(S * view.k, 0, 0, S * view.k, S * (PAD.l + view.ox + view.sx), S * (PAD.t + view.oy + view.sy));
    // 바닥 층: transform만(값이 바뀐 때만 쓴다) · 자국이 바뀌었으면 0.1초에 한 번까지 다시 합친다.
    if (world) {
      // 렉 방지: 1px · 0.004배 단위로 반올림해 같은 값이면 쓰지 않는다(쓸 때마다 스타일 계산 · 합성). 캔버스와 어긋남은 0.5px 안.
      // 작은 흔들림(3px 미만)은 펫 · 효과 캔버스만 흔든다(바닥 층 쓰기를 줄임). 큰 흔들림은 바닥도 같이.
      const bsx = amp >= 3 ? view.sx : 0, bsy = amp >= 3 ? view.sy : 0;
      const css = `translate3d(${Math.round(view.ox + bsx - PX * view.k)}px,${Math.round(view.oy + bsy - PY * view.k)}px,0) scale(${(Math.round(view.k * 250) / 250).toFixed(3)})`;
      if (css !== view.css) { view.css = css; world.style.transform = css; stats.floorWrites = (stats.floorWrites || 0) + 1; }
    }
    if (groundDirty && now - groundAt > 100) composeGround(now);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    base();
    if (!world) { if (baseC) ctx.drawImage(baseC, -PX, -PY, baseC.width / fs, baseC.height / fs); if (scars) ctx.drawImage(floor, -PX, -PY, floor.width / fs, floor.height / fs); }
    vfx.frame(); if (scene) { drawGround(scene, now); drawAim(scene); }
    drawList(0, fdt);
    if (scene) drawPets(scene, now, dt, fdt);
    drawDebris(fdt);
    if (scene) drawShots(scene, now);
    drawSmoke(fdt);
    drawList(1, fdt);
    drawRings(fdt); drawBits(fdt); drawGlows(fdt); drawSparks(fdt);
    drawNums(fdt); drawPops(dt);
    // 화면에 붙는 것(카메라와 상관없이): 카운트다운 · 화면 밖 상대 방향 표시
    ctx.setTransform(S, 0, 0, S, S * PAD.l, S * PAD.t); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    drawScreenPops(dt);
    if (scene) drawOffscreen(scene, now);
    stats.js = performance.now() - now; // 이 화면을 그리는 데 쓴 계산 시간(렉 확인 표시용)
    if (resting && upQ.length) { ctx.setTransform(1, 0, 0, 1, 0, 0); upload(6); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    stats.fxMax = Math.max(stats.fxMax, fx.length); stats.bitsMax = Math.max(stats.bitsMax, B.n); stats.sparksMax = Math.max(stats.sparksMax, K.n); stats.glowsMax = Math.max(stats.glowsMax, G.n);
    stats.smokeMax = Math.max(stats.smokeMax, M.n); stats.debrisMax = Math.max(stats.debrisMax, D.n); stats.ringsMax = Math.max(stats.ringsMax, rings.length); stats.numsMax = Math.max(stats.numsMax, nums.length); stats.textsMax = Math.max(stats.textsMax, pops.length);
  }
  function drawList(layer, fdt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; if (f.layer !== layer) continue;
      f.t += fdt; if (f.t >= f.dur) { fx.splice(i, 1); continue; } if (f.t < 0) continue;
      if (f.start) { f.start(); f.start = null; }
      ctx.save(); f.draw(f.t, f.t / f.dur); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // 바닥 표시: 장판 · 경고 원 · 함정 · 줄기 표시(지금 .ar-zone · .ar-warn · .ar-mine · .ar-line과 같은 모양)
  const zoneBorn = new Map();
  function drawGround(sc, now) {
    const v = sc.cur, tt = now / 1000;
    for (const z of v.zones || []) {
      const P = pal(z.el), R = z.r / 100 * GW, x = z.x / 100 * GW, y = z.y / 100 * GH;
      if (!zoneBorn.has(z.n)) { zoneBorn.set(z.n, now); if (zoneBorn.size > 12) zoneBorn.delete(zoneBorn.keys().next().value); }
      const age = (now - zoneBorn.get(z.n)) / 320, pop = age >= 1 || lite() ? 1 : age < .6 ? .3 + .78 * age / .6 : 1.08 - .08 * (age - .6) / .4;
      ctx.globalAlpha = z.left < 10 ? .45 : 1;
      if (vfx.has(z.el)) { // V13.287 움직이는 그림 장판. 상대 것은 붉은 테두리로 알린다.
        vfx.zone(z.id, z.el, x, y, R * pop, tt, z.left < 10 ? .45 : 1); ctx.globalAlpha = 1;
        if (z.from !== 'me' && !sc.ally?.(z.from)) { ctx.strokeStyle = 'rgba(244,63,94,.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, R * pop, R * pop * .55, 0, 0, TAU); ctx.stroke(); } continue;
      }
      const art = artReady({ petal: 'fx-petal-field', crack: 'fx-crack-field', icefield: 'fx-ice-field', cloud: 'fx-poison-cloud', tornado: 'fx-tornado' }[z.id]);
      ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
      if (art) { if (z.id === 'tornado') drawImg(art, 0, -R * .55, R * 1.6, R * 2.8, 0); else drawImg(art, 0, 0, R * 2, R * 2, 0); ctx.restore(); continue; }
      ctx.scale(1, .55);
      const fill = z.id === 'petal' ? ['rgba(187,247,208,.55)', 'rgba(74,222,128,.28)', '#86efac'] : z.id === 'crack' ? ['rgba(120,53,15,.75)', 'rgba(146,64,14,.45)', '#f59e0b'] : z.id === 'icefield' ? ['rgba(240,249,255,.85)', 'rgba(125,211,252,.55)', '#e0f2fe'] : z.id === 'cloud' ? ['rgba(192,132,252,.7)', 'rgba(134,239,172,.4)', ''] : z.id === 'tornado' ? ['rgba(236,253,245,.6)', 'rgba(110,231,183,.3)', 'rgba(167,243,208,.9)'] : [`rgba(${hexRgb(P.c1)},.75)`, `rgba(${hexRgb(P.c2)},.5)`, P.c1];
      radial(ctx, 0, 0, R, [[0, fill[0]], [.55, fill[1]], [.72, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']]);
      if (fill[2]) { ctx.strokeStyle = fill[2]; ctx.lineWidth = 4 * R / 50; ctx.beginPath(); ctx.arc(0, 0, R - 2 * R / 50, 0, TAU); ctx.stroke(); }
      if (z.from === 'foe') { ctx.strokeStyle = 'rgba(244,63,94,.55)'; ctx.lineWidth = 2 * R / 50; ctx.beginPath(); ctx.arc(0, 0, R + 2, 0, TAU); ctx.stroke(); }
      if (!lite()) {
        if (z.id === 'petal') { ctx.rotate(tt * TAU / 3); for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#f9a8d4', '#fff', '#f472b6', '#fbcfe8'][i]; ctx.save(); ctx.rotate(i * TAU / 4); ctx.beginPath(); ctx.arc(R * .64, 0, R * .06, 0, TAU); ctx.fill(); ctx.restore(); } }
        else if (z.id === 'crack') { ctx.globalAlpha *= .55 + .45 * Math.abs(Math.sin(tt * Math.PI * 2)); ctx.strokeStyle = 'rgba(251,191,36,.95)'; ctx.lineWidth = R * .035; for (let i = 0; i < 12; i++) { const g = i / 12 * TAU + .17; ctx.beginPath(); ctx.moveTo(Math.cos(g) * R * .15, Math.sin(g) * R * .15); ctx.lineTo(Math.cos(g) * R * .65, Math.sin(g) * R * .65); ctx.stroke(); } }
        else if (z.id === 'icefield') { const k = (tt / 1.4) % 1; ctx.globalAlpha *= Math.sin(k * Math.PI); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect((k - .5) * R * 1.4 - R * .08, -R * .6, R * .16, R * 1.2); }
        else if (z.id === 'cloud') { const k = 1 + .08 * Math.sin(tt * Math.PI / .8); for (const [cx, cy, r, col] of [[-.4, -.2, .28, 'rgba(216,180,254,.85)'], [.3, -.3, .24, 'rgba(167,243,208,.8)'], [0, .3, .32, 'rgba(192,132,252,.85)']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx * R * k, cy * R * k, r * R, 0, TAU); ctx.fill(); } }
        else if (z.id === 'tornado') { ctx.scale(1, 1 / .55); ctx.translate(0, -R * .62); ctx.scale(.62, 1); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = R * .08; for (let i = 0; i < 5; i++) { const yy = -R * .8 + i * R * .36 + (tt * R * 2) % (R * .36); ctx.beginPath(); ctx.ellipse(0, yy, R * (.35 + i * .12), R * .08, 0, 0, TAU); ctx.stroke(); } }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const q of v.quakes || []) {
      const x = q.x / 100 * GW, y = q.y / 100 * GH, R = q.r / 100 * GW * (1.15 - Math.max(0, q.left) / (q.warn || 14) * .3), mine = q.from === 'me';
      const col = mine ? '96,165,250' : '244,63,94';
      ctx.save(); ctx.translate(x, y); ctx.scale(1, .55);
      if (q.id === 'meteor') radial(ctx, 0, 0, R, [[0, 'rgba(15,23,42,.55)'], [.55, 'rgba(239,68,68,.35)'], [.72, 'rgba(244,63,94,.12)'], [1, 'rgba(244,63,94,.05)']]);
      else radial(ctx, 0, 0, R, [[0, `rgba(${col},.38)`], [.7, `rgba(${col},.12)`], [1, `rgba(${col},.08)`]]);
      ctx.lineWidth = R * .08; ctx.strokeStyle = `rgba(${col},.9)`; ctx.beginPath(); ctx.arc(0, 0, R - R * .04, 0, TAU); ctx.stroke();
      if (!lite() && !reduced()) { ctx.globalAlpha = Math.abs(Math.sin(now / 1000 * Math.PI / .25)); ctx.strokeStyle = '#fff'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.arc(0, 0, R + R * .03, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
    for (const m of v.mines || []) {
      const x = m.x / 100 * GW, y = m.y / 100 * GH, P = pal(m.el);
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 16 / 26);
      radial(ctx, 0, 0, 13, [[0, P.c1], [.7, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]);
      if (m.from === 'foe') { ctx.strokeStyle = 'rgba(244,63,94,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke(); }
      ctx.rotate(lite() ? 0 : now / 2500 * TAU); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    for (const L of v.lines || []) {
      const x = L.x / 100 * GW, y = L.y / 100 * GH, len = L.len / 100 * GW, h = 10 * Math.max(.4, L.w * 2 / 100 * GW / 10), ang = Math.atan2(L.ny * GH, L.nx * GW), mine = L.from !== 'foe', P = pal(L.el);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = lite() ? 1 : .55 + .45 * Math.abs(Math.sin(now / 1000 * Math.PI / .12));
      const gr = ctx.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, mine ? `rgba(${hexRgb(P.c1)},.7)` : 'rgba(244,63,94,.55)'); gr.addColorStop(1, mine ? `rgba(${hexRgb(P.c1)},.25)` : 'rgba(244,63,94,.15)');
      ctx.fillStyle = gr; roundRect(0, -h / 2, len, h, 6); ctx.fill();
      ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.strokeStyle = mine ? 'rgba(255,255,255,.75)' : 'rgba(254,202,202,.95)'; ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // 펫 자리(앞 틱 ↔ 지금 틱 보간, 교체 · 밀쳐내기는 한 번에)
  const placeOf = (sc, who) => {
    const a = sc.prev[who] || sc.cur[who], b = sc.cur[who];
    const jump = a.idx !== b.idx || Math.abs(b.x - a.x) > 12, x = jump ? b.x : a.x + (b.x - a.x) * frac, y = jump ? b.y : a.y + (b.y - a.y) * frac;
    return { x, y };
  };
  const REC = [[0, 0, 0, 0, 1, 1], [.18, 16, -4, -9, .92, 1.08], [.42, 11, 0, 5, 1.05, .95], [.6, 13, 0, -4, .98, 1.02], [.78, 5, 0, 2, 1.01, .99], [1, 0, 0, 0, 1, 1]];
  const LUNGE = [[0, 0], [.16, -8], [.4, 22], [.6, 17], [1, 0]], KICK = [[0, -6], [.1, -9], [.28, 15], [.46, 12], [.7, -8], [1, 0]];
  const WIN = [[0, 0], [.25, -18], [.5, 0], [.75, -10], [1, 0]];
  // V13.283 움직임(보기만): 앞 프레임과의 거리로 빠르기를 재고, 발걸음 · 기울기를 만든다. 두 걸음마다 먼지 하나, 돌진 중에는 잔상 · 바람 줄.
  function move(p, b, at, dt) {
    const dx = p.lx == null ? 0 : at.x - p.lx, dy = p.ly == null ? 0 : at.y - p.ly; p.lx = at.x; p.ly = at.y;
    if (!dt) return;
    const jump = Math.abs(dx) + Math.abs(dy) > 9, k = 1 - Math.exp(-dt / .06);
    p.vx = lerp(p.vx || 0, jump ? 0 : dx / dt, k); p.vy = lerp(p.vy || 0, jump ? 0 : dy / dt, k);
    const sp = Math.hypot(p.vx, p.vy), to = reduced() || b.slide > 0 || b.stun > 0 || freezeT > 0 ? 0 : clamp((sp - 3) / 12, 0, 1);
    p.run = lerp(p.run || 0, to, 1 - Math.exp(-dt / .08));
    p.leanV = (p.leanV || 0) + ((clamp(p.vx / 34, -1, 1) * .16 - (p.lean || 0)) * 190 - (p.leanV || 0) * 17) * Math.min(dt, .033); p.lean = clamp((p.lean || 0) + p.leanV * Math.min(dt, .033), -.35, .35);
    const step = Math.floor((p.ph || 0) / Math.PI); p.ph = p.run > .02 ? (p.ph || 0) + dt * (9 + clamp(sp / 8, 0, 7)) : 0;
    p.hop = Math.abs(Math.sin(p.ph)) * p.run;
    const x = at.x / 100 * GW, y = at.y / 100 * GH;
    if (p.run > .6 && !lite() && Math.floor(p.ph / Math.PI) !== step && step % 2) { const s = Math.sign(p.vx) || 1; addBit(4, 'earth', 20, x - s * 8, y + 2, x - s * 16, y - 3, x - s * 26, y - 8, .4, .5, 1, 1.3, 0, 0, 0, .42, 0, .7); }
    if (b.dash > 0 && !reduced() && !lite()) { p.dashT = (p.dashT || 0) + dt; if (p.dashT > .1) { p.dashT = 0; api.afterimage(p.who); const a = Math.atan2(p.vy * GH, p.vx * GW); addSparks(x - Math.cos(a) * 20, y - 18, 2, '', 60, 12); } }
  }
  // 펫 그림자는 한 번만 만들어 둔다(전에는 펫마다 매 프레임 그러데이션을 새로 만들었다). 뛰어오르면 작아진다.
  const shade = Object.fromEntries([['dark', '0,0,0,.42', '0,0,0,0'], ['ice', '186,230,253,.8', '0,0,0,0']].map(([k, c0, c1]) => { const c = mk(64, 64); radial(c.getContext('2d'), 32, 32, 32, [[0, `rgba(${c0})`], [1, `rgba(${c1})`]]); return [k, c]; }));
  // 발밑 원: 편 색 고리 + 옅은 칠(편마다 한 번만 만든다)
  const feet = {}, foot = team => feet[team] || (feet[team] = (() => { const c = mk(128, 128), g = c.getContext('2d'), C = TEAM_RGB[team]; radial(g, 64, 64, 62, [[0, `rgba(${C},.10)`], [.72, `rgba(${C},.30)`], [.9, `rgba(${C},.42)`], [1, `rgba(${C},0)`]]); g.lineWidth = 9; g.strokeStyle = 'rgba(8,12,32,.55)'; g.beginPath(); g.arc(64, 64, 54, 0, TAU); g.stroke(); g.lineWidth = 5; g.strokeStyle = `rgb(${C})`; g.stroke(); return { c, k: 128 / 108 }; })());
  for (const k of Object.keys(TEAM_RGB)) foot(k);
  function drawPets(sc, now, dt, fdt) {
    const v = sc.cur, list = [];
    for (const who of sc.slots) { const b = v[who]; if (!b) continue; const at = placeOf(sc, who); list.push({ who, b, at, y: at.y }); }
    for (const m of v.minions || []) list.push({ clone: m, y: m.y });
    list.sort((a, b) => a.y - b.y || (a.who === 'me' ? 1 : b.who === 'me' ? -1 : 0));
    // 불 뿜기(부채꼴 지속)는 펫 아래로 → 맞는 펫이 불 앞에 보인다(V13.287)
    for (const who of sc.slots) if (v[who]?.chan > 0) drawCone(sc, who, v[who], now / 1000);
    // 잔상 · 쓰러짐 유령(펫 아래)
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i]; g.t += fdt; if (g.t >= g.dur) { ghosts.splice(i, 1); continue; }
      const q = g.t / g.dur, sz = g.sz, x = g.x / 100 * GW, y = g.y / 100 * GH;
      ctx.save(); ctx.translate(x, y);
      if (g.kind === 'down') { const up = q < .3 ? -.14 * sz * q / .3 : -.14 * sz + .5 * sz * (q - .3) / .7, rot = (q < .3 ? q / .3 : 1) * -.21; ctx.translate(0, up); ctx.rotate(rot); ctx.globalAlpha = q < .3 ? 1 : 1 - (q - .3) / .7; if (g.flip) ctx.scale(-1, 1); ctx.drawImage(g.gray, -sz / 2, -sz * .8, sz, sz); }
      else { ctx.globalAlpha = q < .7 ? .35 : .35 * (1 - (q - .7) / .3); if (g.flip) ctx.scale(-1, 1); inked(g.spr.body, -sz / 2, -sz * .8, sz, sz); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .35; inked(g.spr.white, -sz / 2, -sz * .8, sz, sz); }
      ctx.restore();
    }
    const tt = now / 1000;
    for (const it of list) {
      if (it.clone) { drawClone(sc, it.clone, tt); continue; }
      const { who, b, at } = it, p = pets.get(who); if (!p) continue;
      const sz = p.sz * depthK(at.y), x = at.x / 100 * GW, y0 = at.y / 100 * GH, y = y0 - sz * PET_LIFT;
      p.flashT = Math.max(0, p.flashT - fdt); p.poseT = Math.max(0, p.poseT - fdt); p.buffT = Math.max(0, p.buffT - fdt); p.entryT = Math.max(0, p.entryT - dt); p.winT = Math.max(0, p.winT - dt);
      if (p.rec) { p.rec.t += fdt / (.42 * (.7 + .3 * p.rec.k)); if (p.rec.t >= 1) p.rec = null; }
      move(p, b, at, dt);
      const other = sc.cur[who === 'me' ? 'foe' : 'me'];
      const flip = b.fx < -0.1 || (Math.abs(b.fx) <= 0.1 && other && other.x < at.x);
      p.drawn = { x: at.x, y: at.y, flip };
      { const lx = b.fx * GW, ly = b.fy * GH, l = Math.hypot(lx, ly); if (l > 0) { const k = p.lookX == null ? 1 : 1 - Math.exp(-dt / .07); p.lookX = lerp(p.lookX ?? 0, lx / l, k); p.lookY = lerp(p.lookY ?? 0, ly / l, k); } }
      { const to = flip ? -1 : 1, v = p.turn == null || reduced() ? to : clamp(p.turn + Math.sign(to - p.turn) * dt / .06, -1, 1); p.turn = v; p.face = (v < 0 ? -1 : 1) * Math.max(.22, Math.abs(v)); }
      const out = b.out >= 0 || p.lost, hidden = b.enter > 0;
      p.goneA = out ? Math.max(0, (p.goneA ?? 1) - dt / .8) : 1;
      if (hidden || p.goneA <= 0) continue;
      let alpha = p.goneA * (b.inv > 0 && b.dash > 0 ? .55 : 1);
      // 그림자 · 팀 고리(발밑)
      ctx.globalAlpha = alpha;
      { const F = foot(who === 'me' ? 'me' : sc.ally?.(who) ? 'ally' : 'foe'), w = BODY_U * U * 2 * F.k; ctx.globalAlpha = alpha * (who === 'me' ? 1 : .9); ctx.drawImage(F.c, x - w / 2, y0 + 7 - w * VIEW.tilt * .36, w, w * VIEW.tilt * .72); ctx.globalAlpha = alpha; }
      { const R = sz * .252 * (1 - .2 * p.hop), q = R * .16 / .72; ctx.drawImage(b.slide > 0 ? shade.ice : shade.dark, x - R, y + sz * .18 - q, R * 2, q * 2); }
      // 몸: 숨쉬기(1.1초) · 기절 흔들림 · 움찔 · 등장 · 승리 뛰기
      let ox = 0, oy = 0, rot = 0, kx = 1, ky = 1;
      const bobOn = T.bob && !reduced() && !p.dummy && !(b.chan > 0) && freezeT <= 0;
      if (b.stun > 0 && !reduced()) rot = Math.sin(tt * TAU / .5) * .14;
      else if (bobOn) { p.bobT += dt; const k = (1 - Math.cos(p.bobT / 1.1 * TAU)) / 2; oy = -.05 * sz * k; kx = 1 + .03 * k; ky = 1 - .03 * k; }
      // V13.283 달리기: 통통 뛰는 발걸음 · 가는 쪽으로 기울기 · 디딜 때 납작. 회피 · 돌진은 길게 늘어난다.
      if (p.run > .02 && !(b.stun > 0) && !p.dummy) { const land = (1 - p.hop / Math.max(.01, p.run)) ** 3 * p.run; oy -= p.hop * sz * .13; rot += p.lean + Math.sin(p.ph) * .05 * p.run; kx *= 1 + .07 * land; ky *= 1 - .08 * land + .04 * p.hop; }
      if (b.dash > 0 && !reduced()) { kx *= 1.2; ky *= .84; rot += clamp(p.vx / 60, -1, 1) * .12; }
      if (p.act) { p.act.t += fdt / p.act.dur; if (p.act.t >= 1) p.act = null; else { const v = keyAt(p.act.keys, p.act.t) * sz / 66 * (p.act.k || 1); ox += p.act.nx * v; oy += p.act.ny * v; rot += p.act.nx * v * .008; kx *= 1 + Math.abs(v) * .005; ky *= 1 - Math.abs(v) * .003; } }
      if (p.crouch) { const c = p.crouch; c.t += fdt; const k = Math.min(1, c.t / .16) * Math.min(1, Math.max(0, (c.dur - c.t) / .05)); if (c.t >= c.dur) p.crouch = null; else { ky *= 1 - .13 * k; kx *= 1 + .1 * k; oy += sz * .05 * k; ox += -c.nx * sz * .09 * k + Math.sin(tt * 70) * .9 * k * Math.min(1, c.t / c.dur * 1.4); } }
      if (p.rec) { const r = REC, q = p.rec.t; let i = 1; while (i < r.length - 1 && q > r[i][0]) i++; const [q0, ...a] = r[i - 1], [q1, ...c] = r[i], u = (q - q0) / (q1 - q0); ox += lerp(a[0], c[0], u) * p.rec.dir * p.rec.k; oy += lerp(a[1], c[1], u) + lerp(a[0], c[0], u) * (p.rec.dy || 0) * p.rec.k; rot += lerp(a[2], c[2], u) * p.rec.dir * Math.PI / 180; kx *= lerp(a[3], c[3], u); ky *= lerp(a[4], c[4], u); }
      // 등장: 위에서 뚝 떨어져 납작해졌다 펴진다(땅에 닿을 때 먼지 · 고리는 entry가 예약).
      if (p.entryT > 0) { const q = 1 - p.entryT / 1.2, f = Math.min(1, q / .24), g = clamp((q - .24) / .4, 0, 1), sq = q < .24 ? -.16 : Math.cos(g * TAU * 1.25) * (1 - g) * .3; oy -= (1 - f * f) * 150; kx *= 1 + sq; ky *= 1 - sq * .8; alpha *= Math.min(1, q / .08); }
      if (p.winT > 0) oy += keyAt(WIN, 1 - p.winT / 1.4);
      const cx = x + ox, cy = y - sz * .3 + oy; // 몸 가운데(DOM 칸은 발 기준 -80%, 몸 가운데는 -30%)
      ctx.save(); ctx.translate(cx, cy); if (Math.abs(rot) > .02) ctx.rotate(rot); ctx.scale(kx, ky); // 1도 이하 기울기는 안 보이므로 돌리지 않는다(돌려 찍기는 세 배)
      // 상태 바깥 고리(강화 · 보호막 · 충전 · 방울 · 버프)
      drawAura(p, b, sz, tt);
      ctx.scale(p.face, 1); // 돌아설 때 종이처럼 휙 넘어간다(0.12초)
      const s = p.poseT > 0 && p.poses[p.poseK] ? p.poses[p.poseK] : p.spr;
      ctx.globalAlpha = alpha;
      if (p.dummy) { const im = p.img; if (im) drawImg(im, 0, sz * .06, sz * .76, sz * .94, 0); else if (p.dummySpr) ctx.drawImage(p.dummySpr, -sz / 2, -sz / 2, sz, sz); }
      else if (s) {
        const tintK = b.poison > 0 ? 'poison' : b.slow > 0 ? 'slow' : '', edge = s.glow && T.glow, r = edge ? s.glow.r / S : 0;
        if (edge) inked(tintK ? s.glow.c : s.full, -sz / 2 - r, -sz / 2 - r, sz + r * 2, sz + r * 2);
        if (tintK || !edge) inked(tintK ? tinted(s, tintK) : s.body, -sz / 2, -sz / 2, sz, sz);
        if (p.flashT > 0) { ctx.globalAlpha = alpha * .95 * Math.min(1, p.flashT / .055); inked(s.white, -sz / 2, -sz / 2, sz, sz); }
      }
      ctx.restore();
      ctx.globalAlpha = alpha;
      drawStatus(p, b, x + ox, y + oy, sz, tt);
      drawHp(sc, who, b, x, y - sz * .8, sz, p);
      if (who === 'me' && sc.face) drawFace(x, y, v.me);
      if (p.multi) { const s2 = textSprite(p.name || '', who === 'me' ? 'tagme' : sc.ally?.(who) ? 'tagally' : 'tag'); ctx.drawImage(s2.c, x - s2.w / 2, y - sz * .8 - sz * .24 - s2.h / 2, s2.w, s2.h); }
      ctx.globalAlpha = 1;
    }
  }
  function drawAura(p, b, sz, tt) {
    const rx = sz * .46, ry = sz * .48;
    if (b.boost > 0) { ctx.save(); if (!lite()) ctx.rotate(tt * TAU); ctx.lineWidth = sz * .1; ctx.strokeStyle = 'rgba(251,146,60,.5)'; ctx.beginPath(); ctx.ellipse(0, sz * .02, rx * .85, ry * .85, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (b.shield > 0) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(186,230,253,.9)'; ctx.beginPath(); ctx.ellipse(0, sz * .02, rx, ry, 0, 0, TAU); ctx.stroke(); }
    if (b.power2 > 0) { ctx.save(); if (!lite()) ctx.rotate(tt * TAU / 1.2); ctx.setLineDash([6, 5]); ctx.lineWidth = 3; ctx.strokeStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(0, sz * .02, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
    if (b.bubble > 0) { const k = lite() ? 1 : 1 + .03 * Math.sin(tt * Math.PI / 1.2); ctx.save(); ctx.scale(k, k); radial(ctx, 0, 0, sz * .64, [[0, 'rgba(0,0,0,0)'], [.78, 'rgba(0,0,0,0)'], [.92, 'rgba(125,211,252,.55)'], [.98, 'rgba(240,249,255,.85)'], [1, 'rgba(240,249,255,0)']]); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(-sz * .2, -sz * .26, sz * .06, 0, TAU); ctx.fill(); ctx.restore(); }
    if (p.buffT > 0) { const q = 1 - p.buffT / .6, P = pal(p.buffEl); ctx.save(); ctx.globalAlpha = 1 - q; ctx.scale(.4 + .9 * q, .4 + .9 * q); ctx.lineWidth = 6; ctx.strokeStyle = P.c1; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  }
  function drawStatus(p, b, x, y, sz, tt) {
    if (b.root > 0 && vfx.has('leaf')) vfx.bind(x, y + sz * .12, sz, tt); else if (b.root > 0) { ctx.save(); ctx.translate(x, y); ctx.lineWidth = 4; ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const bx = (-.5 + i / 5) * sz * .9; ctx.strokeStyle = i % 2 ? '#22c55e' : '#166534'; ctx.beginPath(); ctx.moveTo(bx, 0); ctx.quadraticCurveTo(bx + (i % 2 ? 8 : -8), -sz * .22, bx, -sz * .4); ctx.stroke(); } ctx.restore(); }
    if (b.burn > 0) { const k = lite() ? 1 : .92 + .08 * Math.sin(tt * Math.PI / .2); ctx.save(); ctx.translate(x, y - sz * .3); ctx.scale(k, k); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .85; ctx.drawImage(tint('glow', '249,115,22'), -sz * .35, -sz * .45, sz * .7, sz * .55); ctx.restore(); }
    if (b.stun > 0) { ctx.save(); ctx.translate(x, y - sz * .94); for (let i = 0; i < 3; i++) { const a = tt * 4 + i * TAU / 3; ctx.drawImage(bitSprite(9, 'star'), Math.cos(a) * sz * .22 - 6, Math.sin(a) * sz * .07 - 6, 12, 12); } ctx.restore(); }
  }
  const HP_COL = { me: ['#22c55e', '#86efac'], foe: ['#f43f5e', '#fda4af'], ally: ['#3b82f6', '#93c5fd'], low: ['#f59e0b', '#fde047'] };
  function drawHp(sc, who, b, x, top, sz, p) {
    const f = b.team?.[b.idx]; if (!f) return;
    const w = sz * .7, h = 5, X = x - w / 2, Y = top - sz * .08, r = Math.max(0, f.cur / f.hp), sh = Math.min(1, b.shield / f.hp * 2);
    p.hpShow = p.hpShow == null || p.hpIdx !== b.idx ? r : p.hpShow + (r - p.hpShow) * Math.min(1, (1 / 60) / .08);
    p.hpIdx = b.idx;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; roundRect(X, Y, w, h, 4.5); ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.stroke();
    const col = r < .3 ? HP_COL.low : who === 'me' ? HP_COL.me : p.team === 'ally' ? HP_COL.ally : HP_COL.foe;
    // 방금 깎인 만큼은 희게 남았다가 뒤늦게 줄어든다(얼마나 맞았는지 보이게).
    if (p.hpLag == null || p.hpLag < p.hpShow || p.lagIdx !== b.idx) { p.hpLag = p.hpShow; p.lagIdx = b.idx; p.lagT = 0; } else if (p.hpLag - r > .004) { p.lagT += 1 / 60; if (p.lagT > .35) p.hpLag = Math.max(r, p.hpLag - .012); } else p.lagT = 0;
    if (p.hpLag > p.hpShow + .004) { ctx.fillStyle = '#fff7ed'; roundRect(X, Y, w * clamp(p.hpLag, 0, 1), h, 4.5); ctx.fill(); }
    if (p.hpShow > 0) { const gr = ctx.createLinearGradient(X, 0, X + w, 0); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]); ctx.fillStyle = gr; roundRect(X, Y, w * clamp(p.hpShow, 0, 1), h, 4.5); ctx.fill(); }
    if (sh > 0) { ctx.fillStyle = 'rgba(214,240,255,.85)'; roundRect(X, Y, w * sh, h, 4.5); ctx.fill(); }
  }
  // 내 펫이 바라보는 쪽 화살표(발밑에서 50px)
  function drawFace(x, y, m) {
    if (!m) return; const a = Math.atan2(m.fy * GH, m.fx * GW), c = Math.cos(a), s = Math.sin(a);
    ctx.save(); ctx.translate(x + c * 44, y + s * 44); ctx.rotate(a + Math.PI / 2); ctx.fillStyle = '#60a5fa';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(8, 6); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawCone(sc, who, s, tt) {
    const at = placeOf(sc, who); if (vfx.has('flame')) { const p = pets.get(who); return void (p && vfx.breath(p, at.x / 100 * GW, at.y / 100 * GH, Math.atan2(s.cny * GH, s.cnx * GW), (sc.coneRange || 30) / 100 * GW, tt)); }
    const x = at.x / 100 * GW, y = at.y / 100 * GH - 14, len = (sc.coneRange || 30) / 100 * GW, ang = Math.atan2(s.cny * GH, s.cnx * GW), k = len / 200, art = artReady('fx-flame-breath');
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(k, k);
    if (art) ctx.drawImage(art, 0, -58, 200, 116);
    else {
      const fl = lite() ? 1 : .92 + .08 * Math.abs(Math.sin(tt * Math.PI / .22));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(200, -58 * fl); ctx.lineTo(200, 58 * fl); ctx.closePath(); ctx.save(); ctx.clip();
      ctx.scale(1, .58); radial(ctx, 0, 0, 200 * fl, [[0, '#fff'], [.14, '#fde047'], [.38, '#f97316'], [.62, 'rgba(220,38,38,.75)'], [.8, 'rgba(220,38,38,0)'], [1, 'rgba(0,0,0,0)']]);
      ctx.restore();
      if (!lite()) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; ctx.drawImage(tint('glow', '249,115,22'), 10, -50, 190, 100); }
    }
    ctx.restore();
  }
  function drawClone(sc, m, tt) {
    const p = pets.get(m.from), x = m.x / 100 * GW, y = m.y / 100 * GH, sz = 62; if (!p?.spr) return;
    const opp = sc.cur[m.from === 'me' ? 'foe' : 'me'];
    ctx.save(); ctx.translate(x, y - sz * .3);
    ctx.save(); if (!lite()) ctx.rotate(tt * TAU / 1.6); ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.strokeStyle = ['#fde68a', '#c4b5fd', '#fff'][i]; ctx.beginPath(); ctx.arc(0, 0, sz * .62, i * TAU / 3, i * TAU / 3 + .3); ctx.stroke(); } ctx.restore();
    if (opp && m.x > opp.x) ctx.scale(-1, 1);
    ctx.globalAlpha = .62; ctx.drawImage(p.spr.body, -sz / 2, -sz / 2, sz, sz);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  const SHOT_ART = { boulder: 'fx-boulder', spear: 'fx-ice-spear', clone: 'fx-clone' };
  function drawShots(sc, now) {
    const tt = now / 1000, m = ctx.getTransform();
    // V13.287 1초 20번 자리만 찍던 것을 펫처럼 틱 사이를 이어 그린다(보기만, 판정 자리는 그대로).
    for (const s of sc.cur.shots || []) {
      const x = (s.x - s.vx * (1 - frac)) / 100 * GW, y = (s.y - s.vy * (1 - frac)) / 100 * GH, d = s.r * 2 / 100 * GW + 6, ang = Math.round(Math.atan2(s.vy * GH, s.vx * GW) * 180 / Math.PI / 5) * 5 * Math.PI / 180 || 0;
      const art = s.id ? artReady(SHOT_ART[s.id]) : null;
      if (vfx.has(s.el)) { vfx.shot(x, y, s.id === 'boulder' || s.id === 'spear' ? d * 1.25 : d, Math.atan2(s.vy * GH, s.vx * GW), s.el, s.kind === 'skill', tt, s.from === 'foe', s.from, `${s.from}|${Math.round(Math.atan2(s.vy, s.vx) * 40)}`); continue; }
      if (!s.id) { fxArt.shot(x, y, d, ang, s.el, s.kind === 'skill', tt, s.from === 'foe', m); continue; }
      ctx.save(); ctx.translate(x, y);
      if (art) { if (s.id !== 'boulder' && s.id !== 'clone') ctx.rotate(ang); drawImg(art, 0, 0, s.id === 'spear' ? d * 2.6 : d, d, 0); }
      else if (s.id === 'boulder') { ctx.rotate(tt * TAU / .4); ctx.drawImage(mat['rock-a'], -d / 2, -d / 2, d, d); }
      else if (s.id === 'spear') { ctx.rotate(ang); const L = d * 2.6, gr = ctx.createLinearGradient(-L / 2, 0, L / 2, 0); gr.addColorStop(0, 'rgba(186,230,253,0)'); gr.addColorStop(.3, '#bae6fd'); gr.addColorStop(.7, '#f0f9ff'); gr.addColorStop(1, '#fff'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-L / 2, -d * .15); ctx.lineTo(L * .25, -d * .3); ctx.lineTo(L / 2, 0); ctx.lineTo(L * .25, d * .3); ctx.lineTo(-L / 2, d * .15); ctx.closePath(); ctx.fill(); }
      else if (s.id === 'darts') fxArt.dart(d, ang, s.el || 'toxic');
      else if (s.id === 'clone') { ctx.drawImage(bitSprite(9, 'star'), -d / 2, -d / 2, d, d); }
      ctx.restore();
    }
    vfx.ends(tt); ctx.globalAlpha = 1;
  }
  function drawRings(fdt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.t += fdt; if (r.t >= r.dur) { rings.splice(i, 1); continue; } if (r.t < 0) continue;
      const q = easeOut(r.t / r.dur), a = 1 - r.t / r.dur;
      ctx.globalAlpha = a; ctx.strokeStyle = r.color; ctx.lineWidth = r.w;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, Math.max(.1, lerp(r.rx0, r.rx1, q)), Math.max(.1, lerp(r.ry0, r.ry1, q)), 0, 0, TAU); ctx.stroke();
      // V13.283 빛나는 고리: 넓고 옅은 번짐 + 본선 + 흰 심지, 선 세 줄(큰 고리를 그림으로 찍으면 한 번에 1ms가 넘어 선으로 그린다).
      if (r.glow && !lite()) { ctx.globalAlpha = a * .32; ctx.lineWidth = r.w * 3.4; ctx.stroke(); ctx.globalAlpha = a * .85; ctx.lineWidth = r.w * .34; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  function drawBits(fdt) {
    for (let j = B.n - 1; j >= 0; j--) { B.t[j] += fdt; if (B.t[j] >= B.dur[j]) swapOut(B, j, --B.n, BKEYS); }
    for (let j = 0; j < B.n; j++) {
      if (B.t[j] < 0) continue;
      const q = easeOut(B.t[j] / B.dur[j]), mo = B.mo[j], u = q < mo ? q / mo : (q - mo) / (1 - mo), first = q < mo;
      const x = first ? lerp(B.x0[j], B.x1[j], u) : lerp(B.x1[j], B.x2[j], u), y = first ? lerp(B.y0[j], B.y1[j], u) : lerp(B.y1[j], B.y2[j], u);
      const s = first ? lerp(B.s0[j], B.s1[j], u) : lerp(B.s1[j], B.s2[j], u), r = first ? lerp(B.r0[j], B.r1[j], u) : lerp(B.r1[j], B.r2[j], u);
      const a = first ? lerp(1, B.a1[j], u) : lerp(B.a1[j], 0, u), img = bitSprite(B.kind[j], EL_KEYS[B.el[j]]), w = B.size[j] * s * (B.kind[j] >= 11 ? 1.7 : 1);
      ctx.globalAlpha = clamp(a, 0, 1);
      if (r) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); inked(img, -w / 2, -w / 2, w, w); ctx.restore(); }
      else inked(img, x - w / 2, y - w / 2, w, w);
    }
    ctx.globalAlpha = 1;
  }
  function drawSparks(fdt) {
    for (let j = K.n - 1; j >= 0; j--) { K.life[j] -= fdt; if (K.life[j] <= 0) { swapOut(K, j, --K.n, KKEYS); continue; } K.x[j] += K.vx[j] * fdt; K.y[j] += K.vy[j] * fdt; const d = 1 - 3.5 * fdt; K.vx[j] *= d; K.vy[j] *= d; }
    if (!K.n) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineWidth = 2;
    for (let c = 0; c < SPARK_COL.length; c++) {
      let any = false; ctx.beginPath();
      for (let j = 0; j < K.n; j++) { if (K.col[j] !== c) continue; any = true; const sp = Math.hypot(K.vx[j], K.vy[j]) || 1, l = K.len[j] * (K.life[j] / K.max[j]); ctx.moveTo(K.x[j], K.y[j]); ctx.lineTo(K.x[j] - K.vx[j] / sp * l, K.y[j] - K.vy[j] / sp * l); }
      if (any) { ctx.strokeStyle = SPARK_COL[c]; ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawGlows(fdt) {
    for (let j = G.n - 1; j >= 0; j--) { G.life[j] -= fdt; if (G.life[j] <= 0) { swapOut(G, j, --G.n, GKEYS); continue; } G.x[j] += G.vx[j] * fdt; G.y[j] += G.vy[j] * fdt; G.vx[j] *= 1 - 2 * fdt; G.vy[j] *= 1 - 2 * fdt; }
    if (!G.n) return;
    ctx.globalCompositeOperation = 'source-over';
    const pics = []; // 속성마다 한 번만 찾는다
    for (let j = 0; j < G.n; j++) { const p = G.life[j] / G.max[j], s = G.size[j]; ctx.globalAlpha = Math.min(.8, p * 1.1); ctx.drawImage(pics[G.el[j]] ||= tint('glow', RGB[EL_KEYS[G.el[j]]]), G.x[j] - s / 2, G.y[j] - s / 2, s, s); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function drawSmoke(fdt) {
    for (let j = M.n - 1; j >= 0; j--) { M.life[j] -= fdt; if (M.life[j] <= 0) { swapOut(M, j, --M.n, MKEYS); continue; } M.x[j] += M.vx[j] * fdt; M.y[j] += M.vy[j] * fdt; M.vx[j] *= 1 - fdt * 1.5; M.vy[j] *= 1 - fdt * 1.5; M.r[j] += M.vr[j] * fdt; M.vr[j] *= 1 - fdt * .8; }
    for (let j = 0; j < M.n; j++) { const p = 1 - M.life[j] / M.max[j], r = M.r[j]; ctx.globalAlpha = M.a[j] * (p < .15 ? p / .15 : 1 - (p - .15) / .85); inked(tint('smoke', SMOKE_RGB[M.col[j]] || SMOKE_RGB[0]), M.x[j] - r, M.y[j] - r, r * 2, r * 2); }
    ctx.globalAlpha = 1;
  }
  function drawDebris(fdt) {
    for (let j = D.n - 1; j >= 0; j--) {
      D.life[j] -= fdt; if (D.life[j] <= 0) { swapOut(D, j, --D.n, DKEYS); continue; }
      D.vz[j] -= 420 * fdt; D.z[j] += D.vz[j] * fdt; D.x[j] += D.vx[j] * fdt; D.y[j] += D.vy[j] * fdt; D.rot[j] += D.vr[j] * fdt;
      if (D.z[j] < 0) { D.z[j] = 0; D.vz[j] *= -.32; D.vx[j] *= .55; D.vy[j] *= .55; D.vr[j] *= .5; if (Math.abs(D.vz[j]) < 10) D.vz[j] = 0; }
    }
    const img = mat['rock-a'];
    for (let j = 0; j < D.n; j++) { const s = D.size[j]; ctx.globalAlpha = Math.min(1, D.life[j] / .3); ctx.save(); ctx.translate(D.x[j], D.y[j] - D.z[j]); ctx.rotate(D.rot[j]); ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore(); }
    ctx.globalAlpha = 1;
  }
  function drawNums(fdt) {
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += fdt; if (n.t >= n.dur) { nums.splice(i, 1); continue; }
      const q = n.t / n.dur;
      // 지금 .ar-num 애니메이션 박자: 0 작게 · 투명 → 0.14 크게(k) → 0.32 제 크기 → 0.7 그대로 → 끝 위로 떠오르며 사라짐
      let s, up, a;
      if (q < .14) { const u = q / .14; s = lerp(.4, n.k, u); up = lerp(.3, .7, u); a = u; } else if (q < .32) { const u = (q - .14) / .18; s = lerp(n.k, 1, u); up = lerp(.7, .8, u); a = 1; } else if (q < .7) { s = 1; up = .8; a = 1; } else { const u = (q - .7) / .3; s = lerp(1, .9, u); up = lerp(.8, 1.7, u); a = 1 - u; }
      ctx.globalAlpha = a;
      if (n.text) { const sp = textSprite(n.text, 'block'); ctx.drawImage(sp.c, n.x - sp.w * s / 2, n.y - sp.h * up * s - sp.h * s / 2 + sp.h / 2, sp.w * s, sp.h * s); continue; }
      const A = atlas(n.style, EL_KEYS[elIdx(n.el)]), k = A.k / S * s, cw = A.cw * k, ch = A.ch * k, adv = A.adv * k, w = adv * n.v.length;
      const y = n.y - ch * .55 * up * 1.4;
      for (let d = 0; d < n.v.length; d++) { const v = n.v.charCodeAt(d) - 48; if (v < 0 || v > 9) continue; ctx.drawImage(A.c, v * A.cw, 0, A.cw, A.ch, n.x - w / 2 + d * adv - (cw - adv) / 2, y - ch / 2, cw, ch); }
    }
    ctx.globalAlpha = 1;
  }
  // 글자: 이름표는 그 펫 발밑을, 상태 글자는 그 발밑(이름표 아래)을 따라간다. 화면 밖으로 나가지 않게 가장자리에서 붙잡는다.
  function drawPops(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const o = pops[i]; if (o.kind === 'count') continue;
      o.t += dt; if (o.t >= o.dur) { pops.splice(i, 1); continue; }
      const sp = textSprite(o.text, o.style), q = o.t / o.dur, p = o.who ? pets.get(o.who) : null, d = p?.drawn;
      let x = o.x, y = o.y, s = 1, a = 1, up = 0;
      if (o.kind === 'tag' && !o.style.startsWith('emote')) {
        if (d) { x = d.x / 100 * GW; y = d.y / 100 * GH + 13; }
        s = q < .11 ? lerp(.5, 1.12, q / .11) : q < .2 ? lerp(1.12, 1, (q - .11) / .09) : 1; a = q > .8 ? 1 - (q - .8) / .2 : 1;
      } else if (o.style.startsWith('emote')) {
        if (d) { x = d.x / 100 * GW; y = d.y / 100 * GH - p.sz * 1.15; }
        s = q < .12 ? lerp(.6, 1.08, q / .12) : q < .2 ? lerp(1.08, 1, (q - .12) / .08) : 1; a = q < .1 ? q / .1 : q > .85 ? 1 - (q - .85) / .15 : 1; up = q * 10;
      } else if (o.kind === 'status') {
        if (d) { x = d.x / 100 * GW; y = d.y / 100 * GH + (pops.some(q => q.kind === 'tag' && q.who === o.who) ? 34 : 16); } // 발밑: 머리 위 숫자와 겹치지 않게(기술 이름표가 있으면 그 아래)
        s = q < .12 ? lerp(.6, 1.06, q / .12) : q < .22 ? lerp(1.06, 1, (q - .12) / .1) : 1; a = q < .1 ? q / .1 : q > .7 ? 1 - (q - .7) / .3 : 1;
      } else if (o.kind === 'shout') {
        // 2배에서 1배로 쿵(0.12초) → 머묾 → 위로 조금 떠오르며 사라짐
        s = q < .13 ? lerp(2, .94, easeIn(q / .13)) : q < .22 ? lerp(.94, 1, (q - .13) / .09) : 1; a = q < .06 ? q / .06 : q > .75 ? 1 - (q - .75) / .25 : 1; up = q > .75 ? (q - .75) / .25 * 14 : 0;
      } else { s = q < .12 ? lerp(.5, 1.1, q / .12) : q < .25 ? lerp(1.1, 1, (q - .12) / .13) : 1; a = q < .12 ? q / .12 : q > .7 ? 1 - (q - .7) / .3 : 1; up = easeOut(Math.max(0, (q - .12) / .88)) * 18; }
      const w = sp.w * s, h = sp.h * s, k = view.k || 1, sx = x * k + view.ox, cx = clamp(sx, w * k / 2 + 4, W - w * k / 2 - (o.kind === 'shout' ? 100 : 4)); // 외침은 오른쪽 위 콤보와 겹치지 않게
      x += (cx - sx) / k;
      if (o.kind === 'shout') y = Math.max(y, (inset.top + 4 - view.oy) / k + h / 2 + up); // 위 칸에 잘리지 않게
      ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(sp.c, x - w / 2, y - up - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }
  // 카운트다운은 화면(보이는 경기장) 가운데 — 카메라가 어디를 보든
  function drawScreenPops(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const o = pops[i]; if (o.kind !== 'count') continue;
      o.t += dt;
      if (o.t >= o.dur) { pops.splice(i, 1); continue; }
      const sp = textSprite(o.text, o.style), q = o.t / o.dur, s = q < .3 ? lerp(2.2, 1, easeOut(q / .3)) : 1, a = q < .15 ? q / .15 : q > .75 ? 1 - (q - .75) / .25 : 1;
      const w = sp.w * s, h = sp.h * s, y = (inset.top + H - inset.bot) / 2 - 20;
      ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(sp.c, W / 2 - w / 2, y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- 품질 자동 ---------- */
  let lastMild = false, lastHard = false;
  function autoTier() {
    const log = frameLog; frameLog = [];
    if (document.hidden) return;
    if (!log.length) return;
    if (settle) { settle = false; return; } // 단계를 바꾸면 그림을 다시 만드느라 1초쯤 늦다. 그것까지 세면 연달아 '최저'까지 떨어진다.
    const slow = log.filter(d => d > SLOW_MS).length / log.length;
    stats.lastSlow = Math.round(slow * 100); stats.lastAvg = Math.round(log.reduce((a, b) => a + b, 0) / log.length * 10) / 10;
    // 1초마다 본다. 한 번 크게 느리면(30%↑) 바로, 조금 느리면(15%↑) 두 번 이어질 때 내린다 — 좋은 폰의 순간 끊김으로는 내려가지 않는다.
    //   '최저'로는 크게 느린 것이 두 번 이어질 때만(한 번의 필살기 · 교체로 그림이 확 나빠지지 않게).
    const hard = slow > .3 && (tier > 1 || lastHard), mild = tier > 1 && slow > .15 && lastMild; lastMild = slow > .15; lastHard = slow > .3;
    if (freezeT > 0) return; // 필살기 장면 도중에는 바꾸지 않는다(그림을 다시 만드느라 더 끊긴다)
    if (auto && tier > 0 && stats.fightAt && (hard || mild) && stats.frames > 60 && log.length >= 15) { lastMild = lastHard = false; settle = true; setTier(Math.max(0, tier - (slow > .5 && tier > 2 ? 2 : 1))); }
  }
  function setTier(t) {
    tier = t; T = TIERS[t]; stats.tier = t; stats.tierLog.push(`${Math.round(performance.now() / 1000)}s→${t}`);
    B.n = Math.min(B.n, T.bits); K.n = Math.min(K.n, T.sparks); G.n = Math.min(G.n, T.glows); M.n = Math.min(M.n, T.smoke); D.n = Math.min(D.n, T.debris);
    try { localStorage.setItem(TIER_KEY, JSON.stringify({ t, at: Date.now() })); } catch {}
    resize(true); host.onTier?.(t);
  }
  api.setTier = t => { auto = false; setTier(clamp(t | 0, 0, 3)); };

  /* ---------- 고리: 아레나 loop가 그리지 않는 동안(카운트다운 · 멈춤 · 끝)만 스스로 그린다 ---------- */
  //   V13.286 폰 빠르기는 '그린 다음 화면이 제때 왔나'로 잰다(그리는 간격은 일부러 1초 20장). 쉬는 화면마다 준비를 하나씩 → 싸움이 시작되기 전에 다 끝난다.
  const EARLY_SKIP = 900, bornAt = performance.now(); let idleAt = 0, idleDrew = false, resting = false, liveTill = 0;
  function idle(now) {
    if (dead) return;
    raf = requestAnimationFrame(idle);
    // 판을 여는 순간(EARLY_SKIP)과 준비 작업(그림 다듬기 · 올리기)이 낀 화면은 빼고 센다: 한 번뿐인 멈춤으로 화질이 내려가지 않게.
    if (idleDrew && !busy && now - bornAt > EARLY_SKIP && now - idleAt < 400) frameLog.push(now - idleAt);
    busy = false;
    idleAt = now; idleDrew = now - drawnAt > (now < liveTill ? 8 : 40);
    if (idleDrew) { resting = true; render(now); resting = false; } else { speedStep(); warmStep(); const f = !stats.fightAt && (jobs.shift() || later.shift()); if (f) f(); }
  }
  function destroy() { if (dead) return; dead = true; host.backdrop?.(true); clearTimeout(jobT); clearTimeout(floorT); jobs.length = later.length = upQ.length = 0; cancelAnimationFrame(raf); removeEventListener('resize', onResize); pets.clear(); for (const e of imgs.values()) e.img?.close?.(); imgs.clear(); }
  const onResize = () => resize();
  host.backdrop?.(false); // 전투 중에는 뒤 배경 그림(#ar-bg · 꾸미기 장면 애니메이션)을 숨긴다 — 바닥 층이 화면을 덮으니 합성할 층을 하나 줄인다
  addEventListener('resize', onResize);
  resize();
  host.onTier?.(tier);
  window.__arenaStage = stats; stats.count = api.count;
  raf = requestAnimationFrame(idle);
  return api;
}
