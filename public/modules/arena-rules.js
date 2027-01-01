import { CHARACTERS } from './core.js';
import { elementOf } from './battle-fx.js';
import { PET_SKILLS } from './battle-engine.js';

// V13.225 펫 아레나 2(놀이터): 내가 직접 조종하는 3:3 펫 대전. V13.226: 펫마다 역할(특징) · 스킬 2개, 근접 펫 보강. 한 번에 한 마리씩 나와 1:1로 싸우고, 쓰러지면 다음 펫.
//   조이스틱으로 움직이고 · 공격 · 스킬 1 · 스킬 2(펫마다 다르다) · 필살기(게이지) · 회피(잠깐 무적) · 교체(쿨타임) 버튼을 누른다.
//   상대는 친구가 남긴 팀(없으면 연습 상대)을 컴퓨터가 조종한다. 단어 문제는 없다(코인 판 입장권은 단어 연습으로 받는다).
// 전투는 씨앗(seed)과 '몇 번째 틱에 무엇을 눌렀나'만으로 정해진다: 화면(arena.js)이 그 자리에서 돌리고, 끝나면
// 서버(server/arena.mjs)가 같은 함수로 다시 돌려 승패 · 보상을 정한다. 그래서 이 파일에는 화면도 무작위 함수도 없고,
// 브라우저마다 결과가 다를 수 있는 삼각함수(sin · cos · atan2)도 쓰지 않는다(+ − × ÷ · sqrt · floor · round만).
export const ARENA = {
  TEAM: 3,
  TICK_MS: 50,               // 전투 한 틱
  MAX_TICKS: 2400,           // 2분이 지나면 남은 체력 비율로 승패
  COUNTDOWN_MS: 3000,
  BODY: 4.5,                 // 펫 몸 반지름(경기장 %)
  SPEED: 1.15,               // 걷는 빠르기(틱마다 %, × 펫 빠르기)
  ATK_TICKS: 10,             // 기본 공격 간격 0.5초(× 1 / 펫 빠르기)
  SKILL_TICKS: 120,          // 스킬 1: 6초
  SKILL2_TICKS: 170,         // 스킬 2: 8.5초
  MELEE_LUNGE: 5,           // 근접 공격: 닿지 않으면 이만큼 달려들며 친다
  DODGE_TICKS: 7,            // 회피 구르기 0.35초(그동안 무적)
  DODGE_CD: 40,              // 회피 2초
  DODGE_SPEED: 3.2,
  SWAP_CD: 200,              // 교체 10초
  ENTER_TICKS: 24,           // 쓰러지거나 교체하고 다음 펫이 나오기까지(그동안 맞지 않는다)
  GAUGE_MAX: 100,
  GAUGE_DEAL: 7,             // 때린 피해(공격력 1번만큼)마다 +7
  GAUGE_TAKE: 4,             // 맞은 피해(상대 공격력 1번만큼)마다 +4
  ULT_FREEZE_TICKS: 24,      // 필살기 컷인 동안 경기장이 멈춘다(1.2초)
  ULT_POWER: 5,
  STUN_TICKS: 12,
  SLOW_TICKS: 50,
  FIELD: { minX: 8, maxX: 92, minY: 14, maxY: 86 }, // 경기장 바닥(%)
  INPUT_MAX: 4000,           // 한 판 조작 기록 상한
  // V13.228 조준: 움직이는 방향 = 바라보는 방향. 톡 누르면 바라보는 쪽 ±25°(쉬운 조준 ±40°) 안의 상대에게 맞춘다(cos 값, 삼각함수 없이).
  AIM_ASSIST: 0.9063,        // cos 25°
  AIM_EASY: 0.766,           // cos 40°
  AIM_DRAG: 0.978,           // 끌어서 조준: 16방향 한 칸의 반(≈12°) 안이면 상대에게 맞춘다(방향 칸 오차만 메운다)
  MELEE_ARC: 0.342,          // 근접 공격은 앞쪽 ±70° 안만 맞는다
  ULT_ARC: 0.8192,           // 필살기 부채꼴 ±35°
  QUAKE_RANGE: 40,           // 지진 · 소나기를 바라보는 쪽으로 놓을 때 가장 먼 거리
  // V13.228 넉백(맞으면 뒤로 밀림, 3틱에 나눠서): 종류마다 거리(경기장 %).
  KNOCK: { atk: 1.2, skill: 4, skill2: 3, ult: 7 },
  KNOCK_TICKS: 3,
  // V13.228 크리티컬: 상대 뒤에서(상대가 바라보는 쪽의 반대 ±45°) 또는 기절한 상대를 때리면 1.5배. 무작위가 아니라 규칙으로 정한다.
  CRIT: 1.5,
  SMART_FACE: 8,             // V13.288 기본 조준: 상대가 여럿이면 보던 쪽 상대를 이만큼(경기장 %) 가깝게 친다
  BACK: -0.7071,             // cos 135°
  FACE_LOCK: 6,              // 공격 · 스킬을 쓰고 0.3초 동안은 쏜 쪽을 바라본다(그동안 움직여도 몸을 돌리지 않는다)
  DAILY: 5,                  // 하루에 코인을 받는 판
  TICKETS_MAX: 5,            // 코인 판 입장권 보관 상한
  TICKET_PRACTICE: 10,       // 이만큼 이상 푼 연습을 끝까지 하면 입장권 1장
  COINS: { win: 12, lose: 4 },
  STREAK_COINS: 3,           // 3연승마다 +3
  XP: 6,
  STALE_MS: 10 * 60000,
  SLACK_MS: 3000
};

// V13.232 여러 명 판(1:1:1 난투 · 2:2 팀전) 숫자. 판 규칙(자리 · 시간 · 펫 수)은 arena-live-rules.js LIVE.MODES.
export const ARENA_N = {
  MATE_RANGE: 26,            // 팀원 회복 · 보호막이 같이 걸리는 거리(경기장 %)
  CHAIN_RANGE: 24,           // 번개 연쇄가 옆 상대에게 튀는 거리
  CHAIN_POWER: 0.6,          // 튄 번개 세기(처음 맞은 것의 60%)
  GRUDGE: 8                  // 방금 나를 때린 펫을 이만큼(경기장 %) 더 가깝게 보고 노린다
};
// 조작 기록 [틱, 코드]: 0 멈춤 · 1~8 방향(위부터 시계 방향) · 10 공격 · 11 스킬 1 · 12 필살기 · 13 회피 · 14 교체 · 15 스킬 2.
// V13.228 [틱, 코드, 조준]: 공격 · 스킬 · 필살기에 조준 방향(0~15, 위부터 시계 방향 16방향)을 붙일 수 있다(버튼을 끌어서 조준).
//   조준이 없으면 바라보는 방향(+ 보정). 16 쉬운 조준(보정 ±40°) · 17 자동 조준(늘 상대 쪽, 예전 방식) · 18 직접 조준(±25°, 처음 값).
export const INPUT = { STOP: 0, ATK: 10, SKILL: 11, ULT: 12, DODGE: 13, SWAP: 14, SKILL2: 15, AIM_EASY: 16, AIM_AUTO: 17, AIM_FREE: 18, AI_ON: 19, AI_OFF: 20, AIM_SMART: 21, DIR16: 30 };
// V13.288 21 기본 조준(톡 = 가까운 상대 쪽, 끌면 그 방향) · 30~45 이동 16방향(위부터 시계 방향). 예전 코드(1~8 · 16~18)의 뜻은 그대로라
//   예전 폰이 보낸 기록 · 저장된 다시 보기는 한 틱도 달라지지 않는다.
// V13.230 실시간 친구 대전: 19 컴퓨터가 대신 조종(끊김 3초) · 20 다시 사람이 조종. 방(cloudflare/arena-room.mjs)만 넣는다(폰이 보낸 것은 cleanInputs가 18까지만 받는다).
export const PLAYER_CODE_MAX = 18;
export const AIMABLE = [10, 11, 12, 15];
// 16방향 단위 벡터(0 = 위, 시계 방향 22.5°마다). sin 값을 미리 적은 표라 브라우저마다 같다.
const S16 = [0, 0.3827, 0.7071, 0.9239, 1, 0.9239, 0.7071, 0.3827, 0, -0.3827, -0.7071, -0.9239, -1, -0.9239, -0.7071, -0.3827];
export const DIR16 = S16.map((x, i) => [x, -S16[(i + 4) % 16]]);
// (dx, dy) → 가장 가까운 16방향(내적이 가장 큰 칸). 길이가 0이면 -1.
export function aimCode(dx, dy) {
  if (!dx && !dy) return -1;
  let best = 0, bv = -Infinity;
  for (let i = 0; i < 16; i++) { const v = DIR16[i][0] * dx + DIR16[i][1] * dy; if (v > bv) { bv = v; best = i; } }
  return best;
}
const D = 0.7071;
// V13.288 이동 방향 코드 → 단위 벡터(0 멈춤 · 1~8 예전 8방향 · 30~45 새 16방향).
export const dirVec = c => c >= INPUT.DIR16 ? DIR16[c - INPUT.DIR16] || DIRS[0] : DIRS[c] || DIRS[0];
// V13.288 조이스틱 (dx, dy) → 이동 16방향 코드. prev: 지금 코드. 경계에서 떨리지 않게 한 칸의 반(11.25°)보다 4° 더 넘어가야 바꾸고(cos 15.25°),
//   죽은 구역은 들어갈 때(dead)보다 나올 때(70%)가 더 작다.
export function moveCode(dx, dy, prev = 0, dead = 0.16) {
  const l = Math.sqrt(dx * dx + dy * dy), on = prev >= INPUT.DIR16;
  if (!(l >= (on ? dead * 0.7 : dead))) return 0;
  if (on) { const [x, y] = DIR16[prev - INPUT.DIR16]; if (x * dx + y * dy >= 0.9648 * l) return prev; }
  return INPUT.DIR16 + aimCode(dx, dy);
}
export const DIRS = [[0, 0], [0, -1], [D, -D], [1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D]];
// 조이스틱 (dx, dy) → 방향 코드(삼각함수 없이: tan 22.5° ≈ 0.4142).
export function dirCode(dx, dy, dead = 0.25) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.sqrt(dx * dx + dy * dy) < dead) return 0;
  if (ax <= ay * 0.4142) return dy < 0 ? 1 : 5;
  if (ay <= ax * 0.4142) return dx > 0 ? 3 : 7;
  return dx > 0 ? (dy < 0 ? 2 : 4) : (dy < 0 ? 8 : 6);
}

// 속성 상성: 이기는 속성에 1.3배, 지는 속성에 0.8배. 별빛은 모두와 보통.
export const BEATS = {
  flame: ['leaf', 'ice'], water: ['flame', 'earth'], leaf: ['water', 'earth'], earth: ['flame', 'toxic'],
  wind: ['toxic', 'leaf'], ice: ['wind', 'water'], toxic: ['wind', 'ice'], star: []
};
export const matchup = (a, b) => BEATS[a]?.includes(b) ? 1.3 : BEATS[b]?.includes(a) ? 0.8 : 1;
// 속성마다 공격 모양. 빔: 빠르고 굵은 광선 · 구슬: 느린 구슬 세 갈래 · 지진: 상대 발밑에 표시 뒤 터진다 · 돌진: 몸통 박치기.
export const SHAPE = { flame: 'beam', ice: 'beam', star: 'beam', water: 'orb', toxic: 'orb', earth: 'quake', leaf: 'dash', wind: 'dash' };
// 기본 공격: 원거리(구슬 하나) · 근접(돌진 · 지진 펫은 앞을 할퀸다).
export const SHOT = { beam: { v: 3.6, r: 2.6, life: 14 }, orb: { v: 2.4, r: 3, life: 20 }, quake: { melee: 13 }, dash: { melee: 13 } };
// 속성마다 필살기 이름(펫 스킬과 별개).
export const ULT_NAME = { flame: '화염 폭풍', water: '대해일', leaf: '숲의 분노', earth: '대지 붕괴', wind: '태풍 돌격', ice: '절대 영도', toxic: '맹독 안개', star: '별똥별 낙하' };
// 속성마다 스킬에 붙는 덤: 얼음 느려짐 · 바위 기절 · 바람 밀쳐내기 · 독 중독.
const EXTRA = { ice: 'slow', earth: 'stun', wind: 'knock', toxic: 'poison' };
const EXTRA_KO = { slow: '느려짐', stun: '기절', knock: '밀쳐내기', poison: '중독' };

// 펫별 스킬: 이름은 펫 스킬표(PET_SKILLS)와 같고, 아레나에서 하는 일은 그 스킬 종류에서 정한다.
//   burst(바로 피해) → 속성 모양 큰 공격 · boost(다음 공격 +) → 6초 강화(공격 빠르고 세게) · poison → 중독 구슬
//   guard(받는 피해 −) · heal → 보호막 · 회복. 스킬표에 없는 펫은 속성 모양 공격 스킬.
export function petSkill(key) {
  const s = PET_SKILLS[key] || {}, el = elementOf(key), shape = SHAPE[el] || 'beam';
  const sum = list => (list || []).reduce((n, x) => n + Number(x || 0), 0);
  const out = { name: s.name || `${ULT_NAME[el] ? ULT_NAME[el].slice(0, 2) : '별빛'} 일격`, desc: '', kind: 'burst', power: 2.3, extra: EXTRA[el] || null, heal: 0, shield: 0, boost: 0, dot: 0 };
  if (s.heal || s.guard) {
    out.kind = 'guard';
    out.heal = s.heal ? Math.min(0.24, Number(s.heal) * 0.016) : 0;          // 13 → 체력 21%
    out.shield = s.guard ? Math.min(2.4, sum(s.guard) * 0.1) : 0;           // 16 → 공격력 × 1.6 × 2.5 막기
    out.desc = [out.heal ? `체력 ${Math.round(out.heal * 100)}% 회복` : '', out.shield ? '보호막' : ''].filter(Boolean).join(' · ');
  } else if (s.boost) {
    out.kind = 'boost';
    out.boost = Math.min(0.8, sum(s.boost) * 0.03);                        // 16 → 공격 +48%
    out.desc = `6초 동안 공격 +${Math.round(out.boost * 100)}% · 빠르게`;
  } else if (s.poison) {
    out.kind = 'poison';
    out.dot = Number(s.poison) * Number(s.turns || 3) * 0.1;                // 5 × 3 → 공격력 × 1.5를 4초에 나눠
    out.power = 1.3;
    out.desc = `${{ beam: '빔', orb: '구슬 세 갈래', quake: '발밑 폭발', dash: '돌진' }[shape]} · 맞으면 4초 동안 중독`;
  } else {
    out.power = 1.7 + Math.min(1.2, Number(s.burst || 10) * 0.05);         // 13 → 공격력 × 2.35
    out.desc = `${{ beam: '굵은 빔', orb: '구슬 세 갈래', quake: '발밑 폭발', dash: '돌진' }[shape]} · 공격력 ×${out.power.toFixed(1)}`;
    if (out.extra) out.desc += ` · ${EXTRA_KO[out.extra]}`;
  }
  return out;
}

// V13.226 펫마다 역할(특징): 같은 속성이어도 몸집 · 빠르기 · 공격이 다르다. 펫 이름에서 고정으로 정한다(같은 펫은 늘 같다).
export const ROLE = {
  tank: { name: '튼튼', desc: '체력 +24% · 조금 느림', hp: 1.24, atk: 0.92, spd: 0.9 },
  swift: { name: '날쌘', desc: '빠르기 +20% · 회피 자주', hp: 0.95, atk: 1, spd: 1.2, dodge: 0.7 },
  power: { name: '한방', desc: '공격 +17% · 공격 간격 조금 김', hp: 1, atk: 1.17, spd: 1, atkTicks: 1.15 },
  rapid: { name: '연타', desc: '공격 간격 −22%', hp: 0.95, atk: 0.9, spd: 1.05, atkTicks: 0.78 },
  smart: { name: '꾀돌이', desc: '스킬 쿨타임 −20%', hp: 0.95, atk: 1, spd: 1, skill: 0.8 }
};
const ROLE_KEYS = Object.keys(ROLE);
export const petRole = key => ROLE_KEYS[(keyHash(key) >> 2) % ROLE_KEYS.length];

// V13.229 (2탄 ②단계) 스킬 ②: 속성마다 새 스킬 2개 중 하나를 대기실에서 고른다(무료로 바꾼다, 스킬트리 ⑤가 오기 전).
//   모양 6가지(SHAPES6): cone 부채꼴 지속 · stream 굵은 줄기(표시 뒤 뻗음) · burst 원 폭발(표시 먼저) · field 장판(바닥에 남음) ·
//   dash 돌진 · summon 소환/분신. 덤으로 guard(내 둘레 방울) · volley(직선 여러 발).
//   모두 16방향 표 · 끌어서 조준 그대로, 삼각함수 · 무작위 없이 + − × ÷ · sqrt만 쓴다(서버가 같은 결과로 다시 돌린다).
export const SHAPES6 = ['cone', 'stream', 'burst', 'field', 'dash', 'summon'];
export const EL_SKILLS = {
  flame: [
    { id: 'breath', name: '불 뿜기', shape: 'cone', icon: '🔥', desc: '앞쪽 부채꼴에 1.2초 동안 불길 · 화상' },
    { id: 'meteor', name: '운석 낙하', shape: 'burst', icon: '☄️', desc: '표시한 곳에 0.8초 뒤 큰 폭발' }
  ],
  water: [
    { id: 'jet', name: '물대포', shape: 'stream', icon: '🌊', desc: '굵은 물줄기 · 맞으면 크게 밀려남' },
    { id: 'bubble', name: '방울 보호막', shape: 'guard', icon: '🫧', desc: '잠깐 피해 2번 막고 깨질 때 밀쳐냄' }
  ],
  leaf: [
    { id: 'vine', name: '덩굴 묶기', shape: 'stream', icon: '🌱', desc: '땅에서 덩굴이 솟아 1.5초 묶음' },
    { id: 'petal', name: '꽃잎 회복장', shape: 'field', icon: '🌸', desc: '4초 동안 안에 있으면 회복' }
  ],
  earth: [
    { id: 'boulder', name: '바위 굴리기', shape: 'dash', icon: '🪨', desc: '큰 바위가 굴러가며 부딪히면 기절' },
    { id: 'crack', name: '지진 장판', shape: 'field', icon: '💢', desc: '3초 동안 들어오면 느려짐 · 피해' }
  ],
  wind: [
    { id: 'tornado', name: '회오리', shape: 'field', icon: '🌪️', desc: '앞으로 천천히 가며 빨아들임' },
    { id: 'gale', name: '질풍 연속 베기', shape: 'dash', icon: '💨', desc: '짧게 세 번 달려들며 베기' }
  ],
  ice: [
    { id: 'icefield', name: '얼음 장판', shape: 'field', icon: '🧊', desc: '밟으면 미끄러지고 느려짐' },
    { id: 'spear', name: '얼음 창', shape: 'volley', icon: '❄️', desc: '얼음 창 세 갈래 · 맞으면 얼어붙음' }
  ],
  toxic: [
    { id: 'cloud', name: '독구름', shape: 'field', icon: '☁️', desc: '4초 동안 큰 구름 · 들어오면 중독' },
    { id: 'darts', name: '독침 연사', shape: 'volley', icon: '🎯', desc: '독침 다섯 발 · 맞을수록 중독 길게' }
  ],
  star: [
    { id: 'chain', name: '번개 연쇄', shape: 'stream', icon: '⚡', desc: '지그재그 번개 · 감전(팀전에선 옆 상대로 튐)' },
    { id: 'clone', name: '분신 소환', shape: 'summon', icon: '👥', desc: '3초 동안 분신이 같이 공격' }
  ]
};
// 스킬마다 세기 · 길이(밸런스는 server/arena-sim.mjs picks로 맞춘다: 같은 펫이 두 스킬 중 무엇을 골라도 승률 차이 ±3% 안).
export const SK2 = {
  breath: { ticks: 24, every: 4, range: 27, cos: 0.866, power: 0.85, burn: 40, burnPow: 0.1 },
  meteor: { r: 14, warn: 16, power: 4.7 },
  jet: { len: 54, w: 6, warn: 5, power: 2.4, knock: 13 },
  bubble: { hits: 2, ticks: 36, pop: 0.32, push: 10, popR: 17 },
  vine: { len: 50, w: 6.5, warn: 5, power: 4.7, root: 30 },
  petal: { r: 14, ticks: 80, every: 10, heal: 0.026 },
  boulder: { v: 2.3, r: 4.5, life: 30, power: 1.75, stun: 5 },
  crack: { r: 13, ticks: 60, every: 10, power: 0.64, slow: 14 },
  tornado: { r: 12, ticks: 60, every: 8, power: 1.8, v: 0.8, pull: 1.4 },
  gale: { n: 3, ticks: 5, gap: 3, v: 3.6, power: 1.22 },
  icefield: { r: 12, ticks: 70, every: 10, power: 0.35, slow: 14, slide: 0.4 },
  spear: { n: 3, spread: 0.2, v: 3.8, r: 2.6, life: 14, power: 0.46, freeze: 4 },
  cloud: { r: 17, ticks: 80, every: 10, poison: 30, dot: 0.29 },
  darts: { n: 5, every: 2, v: 4.4, r: 2, life: 14, power: 0.72, venom: 22, venomMax: 110 },
  chain: { len: 56, w: 3.5, warn: 4, power: 1.1, zap: 7 },
  clone: { ticks: 60, every: 9, power: 0.58, v: 3.4, r: 2.4, life: 16, hitR: 4 }
};
export const ZONES_MAX = 4;   // 장판은 한 판에 4개까지(넘으면 오래된 것부터 사라진다 · 화면도 칸 4개를 다시 쓴다)
export const MINIONS_MAX = 2; // 분신은 쪽마다 1마리(두 쪽 합쳐 2)
export const petSkill2 = (key, pick = 0) => {
  const el = elementOf(key), list = EL_SKILLS[el] || EL_SKILLS.star, k = list[pick === 1 ? 1 : 0];
  return { ...k, kind: k.id, pick: pick === 1 ? 1 : 0 };
};
export const skill2Picks = key => (EL_SKILLS[elementOf(key)] || EL_SKILLS.star).map((k, i) => petSkill2(key, i));
// 스킬 ② 고르기 정리: { 펫 키: 0 | 1 } → 알려진 펫 · 0/1만, 많아야 max개.
export function cleanPicks(raw, max = 80) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, max)) if (CHARACTERS[k] && (v === 0 || v === 1)) out[k] = v;
  return out;
}

// V13.231 (2탄 ⑤단계) 펫별 스킬트리: 펫 레벨 Lv.10 · 20 · 30에 층이 하나씩 열리고, 층마다 가지 A · B 중 하나를 고른다
//   (무료 · 언제든 대기실에서, 새 재화 없음). 기억: games.arena.tr { 펫 키: '011' } 층마다 0(A) · 1(B), 없으면 TREE.DEF.
//   레벨이 모자란 층은 효과가 없다. 판 기록 · 친구 팀에는 [key, form, level, s2, tr]로 실어 서버가 같은 결과로 다시 돌린다.
//   1층 Lv.10: A 스킬 ① 강화(펫마다 위력 +15% 또는 쿨타임 −15%) · B 스킬 ① 속성 덤(속성 효과를 붙이거나 길게).
//   2층 Lv.20: A 스킬 ②를 속성 새 스킬로 바꾸기(+ 쿨타임 −12%) · B 그대로 두고 강화(위력 +15%).
//     '그대로'인 스킬 ②(기본)는 2탄 ②에서 고른 기록(games.arena.s2)이 있으면 그것, 없으면 이름에서 고정.
//   3층 Lv.30: A 필살기 바꾸기(속성 필살기 두 번째) · B 역할 강화(튼튼 체력 · 날쌘 회피 · 한방 공격 · 연타 간격 · 꾀돌이 쿨).
export const TREE = { LEVELS: [10, 20, 30], DEF: '011', MAX: 40 };
export const TREE_UP = { pow: 1.15, cd: 0.85, s2cd: 0.88, s2pow: 1.15, boostLong: 1.4 };
// 1층 B 속성 덤: 스킬 ①이 맞으면 붙는 효과(이미 있으면 길게) · 지키기 스킬은 쓸 때 둘레로 터진다 · 강화 스킬은 길게.
export const L1B_EXTRA = { flame: 'burn', water: 'knock', leaf: 'root1', earth: 'stun', wind: 'knock', ice: 'slow', toxic: 'poison', star: 'zap' };
export const GUARD_NOVA = { r: 16, power: 0.9, melee: 0.55 }; // 근접 펫은 늘 붙어 있어 더 자주 맞힌다(가지 A · B 승률을 맞춘 값)
// 지키기 둘레 폭발의 덤: 근접 펫(바위 · 풀)은 늘 붙어 있어 기절 · 묶임이 너무 세서 짧게(stun1 · root1).
export const NOVA_EXTRA = { ...L1B_EXTRA, earth: 'stun1' };
const EXTRA_KO2 = { ...EXTRA_KO, burn: '화상', root1: '묶임', zap: '감전', freeze: '얼어붙음', stun1: '짧은 기절' };
// 3층 A 속성 필살기 두 번째: ring 내 둘레 큰 원(가까이 붙어서) · line 긴 일직선(멀리서 조준). pow: 속성마다 위력 보정(가지 A · B 승률을 맞춘 값).
export const ULT2 = {
  flame: { name: '불사조 강림', shape: 'ring', icon: '🐦', extra: 'burn' },
  water: { name: '해일 창', shape: 'line', icon: '🔱', extra: 'knock' },
  leaf: { name: '천년 가시덩굴', shape: 'line', icon: '🌿', extra: 'root1', pow: 0.92 },
  earth: { name: '운석 충돌', shape: 'ring', icon: '🌋', extra: 'stun', pow: 0.85 },
  wind: { name: '진공 칼날', shape: 'line', icon: '🌬️', extra: 'knock' },
  ice: { name: '빙하 감옥', shape: 'ring', icon: '🧊', extra: 'freeze', pow: 1.1 },
  toxic: { name: '독룡의 숨결', shape: 'line', icon: '🐉', extra: 'poison', pow: 1.02 },
  star: { name: '은하 폭발', shape: 'ring', icon: '🌌', extra: 'zap', pow: 0.82 }
};
export const ULT_SHAPE = { ring: { r: 26, power: 5.6 }, line: { len: 80, w: 9, power: 5.8 } };
export const ROLE_UP = {
  tank: { name: '더 튼튼', desc: '체력 +8%', hp: 1.08 },
  swift: { name: '더 날쌘', desc: '회피 쿨타임 −25%', dodge: 0.75 },
  power: { name: '더 한방', desc: '공격 +6%', atk: 1.06 },
  rapid: { name: '더 연타', desc: '공격 간격 −14%', atkTicks: 0.86 },
  smart: { name: '더 꾀돌이', desc: '스킬 쿨타임 −10%', skill: 0.9 }
};
// 펫마다 이름에서 고정한 두 갈래(1층 A가 위력/쿨타임 중 무엇인가 · 기본 스킬 ②): 속성 · 역할 · 스킬 ① 종류가 같은 펫끼리
//   스킬트리가 겹치지 않게, 이름 순서대로 정하며 겹치면 다음 조합으로 비킨다(97마리 모두 다른 조합, 검사가 본다).
let TREE_SEEDS = null;
export function treeSeed(key) {
  if (!TREE_SEEDS) {
    TREE_SEEDS = {};
    const used = new Set();
    for (const k of Object.keys(CHARACTERS)) {
      const h = keyHash(k), g = `${elementOf(k)}|${petRole(k)}|${petSkill(k).kind}`;
      const start = ((h >> 4) & 1) | (((h >> 6) & 1) << 1);
      let pick = start;
      for (let i = 0; i < 4; i++) { const c = (start + i) % 4; if (!used.has(`${g}|${c}`)) { pick = c; break; } }
      used.add(`${g}|${pick}`);
      TREE_SEEDS[k] = { l1: pick & 1 ? 'cd' : 'pow', base: pick >> 1 };
    }
  }
  return TREE_SEEDS[key] || { l1: 'pow', base: 0 };
}
// 기본 스킬 ②: 고른 기록(0 · 1)이 있으면 그것, 없으면 이름에서 고정.
export const baseS2 = (key, rec) => rec === 0 || rec === 1 ? rec : treeSeed(key).base;
// 스킬 ①이 맞으면 붙는 덤(1층 B면 속성 덤 · 이미 있으면 길게).
export function skillExtra(k) {
  const base = k.kind === 'poison' ? 'poison' : k.extra;
  if (!k.plus || k.plus === 'nova' || k.plus === 'long') return base;
  return base ? `${base}2` : k.plus;
}
// 필살기가 닿는 거리인가(컴퓨터 · 검사용 학생이 누를 때 본다): 두 번째 필살기 원은 가까이, 일직선은 길이 안.
export const ultReach = (f, d) => f?.ult2 === 'ring' ? d <= ULT_SHAPE.ring.r + ARENA.BODY - 2 : f?.ult2 === 'line' ? d <= ULT_SHAPE.line.len : true;
export const cleanTree = v => typeof v === 'string' && /^[01]{3}$/.test(v) ? v : TREE.DEF;
// 스킬트리 기억 정리: { 펫 키: '011' } → 알려진 펫 · 0/1 세 글자만, 많아야 max개.
export function cleanTrees(raw, max = TREE.MAX) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, max)) if (CHARACTERS[k] && typeof v === 'string' && /^[01]{3}$/.test(v)) out[k] = v;
  return out;
}
// 층마다 열렸나 · 고른 가지(잠긴 층은 -1).
export const treeOpen = (level, tr) => { const t = cleanTree(tr); return TREE.LEVELS.map((lv, i) => Number(level) >= lv ? Number(t[i]) : -1); };
// 화면용: 펫 하나의 스킬트리 3층(가지 A · B 이름 · 설명 · 열렸나 · 고른 것).
export function petTree(key, level = 1, tr = TREE.DEF, s2rec = null) {
  const el = elementOf(key), seed = treeSeed(key), sk = petSkill(key), base = baseS2(key, s2rec), list = EL_SKILLS[el] || EL_SKILLS.star;
  const role = petRole(key), up = ROLE_UP[role], u2 = ULT2[el] || ULT2.star, open = treeOpen(level, tr), keep = list[base], swap = list[1 - base];
  const l1b = sk.kind === 'guard' ? `쓸 때 둘레로 ${EXTRA_KO2[NOVA_EXTRA[el]]} 폭발` : sk.kind === 'boost' ? `강화 시간 +${Math.round((TREE_UP.boostLong - 1) * 100)}%` : sk.kind === 'poison' ? '맞으면 중독 길게' : sk.extra ? `맞으면 ${EXTRA_KO2[sk.extra]} 길게` : `맞으면 ${EXTRA_KO2[L1B_EXTRA[el]]}`;
  const layers = [
    { lv: TREE.LEVELS[0], a: { icon: '⚡', name: `${sk.name} 강화`, desc: seed.l1 === 'cd' ? `쿨타임 −${Math.round((1 - TREE_UP.cd) * 100)}%` : `${sk.kind === 'guard' ? '회복 · 보호막' : sk.kind === 'boost' ? '강화 효과' : '위력'} +${Math.round((TREE_UP.pow - 1) * 100)}%` },
      b: { icon: '🌈', name: `${sk.name} 속성 덤`, desc: l1b } },
    { lv: TREE.LEVELS[1], a: { icon: swap.icon, name: `${swap.name}로 바꾸기`, desc: `${swap.desc} · 쿨타임 −${Math.round((1 - TREE_UP.s2cd) * 100)}%` },
      b: { icon: keep.icon, name: `${keep.name} 강화`, desc: `${keep.desc} · 위력 +${Math.round((TREE_UP.s2pow - 1) * 100)}%` } },
    { lv: TREE.LEVELS[2], a: { icon: u2.icon, name: `필살기 ${u2.name}`, desc: `${u2.shape === 'ring' ? '내 둘레 큰 원' : '멀리 긴 일직선'} · 맞으면 ${EXTRA_KO2[u2.extra]}` },
      b: { icon: '💪', name: `역할 강화 · ${up.name}`, desc: up.desc } }
  ];
  return layers.map((x, i) => ({ ...x, pick: open[i], open: open[i] >= 0, want: Number(cleanTree(tr)[i]) }));
}

// 등급: 일반 0 · 영웅 1 · 전설 · 한정 · 시리즈 2 · 신화 3.
export function petRank(key) {
  const c = CHARACTERS[key] || {};
  return c.mythic ? 3 : c.legendary || c.limited || c.series || c.rank === 'legendary' ? 2 : c.epic || c.rank === 'epic' ? 1 : 0;
}
// V13.228 등급 배수(펫 등급 세기 규칙: 기본 ≈ 영웅 < 전설(+약 6%) < 신화(+약 6%), 한정 ≈ 기본). 승률은 server/arena-sim.mjs tiers로 본다.
export function petTier(key) {
  const c = CHARACTERS[key] || {};
  return c.mythic ? 'mythic' : c.limited ? 'limited' : c.legendary || c.series || c.rank === 'legendary' ? 'legend' : c.epic || c.rank === 'epic' ? 'epic' : 'normal';
}
// 시작 값(일반 1 · 영웅 1 · 전설 · 시리즈 1.06 · 한정 1 · 신화 1.12)에서 승률을 보고 고친 값: 펫 무리마다 속성 · 근접/원거리 섞임이 달라서
//   같은 배수여도 승률이 다르다(예: 한정 펫은 원거리가 많아 1.00이면 약 45%). 4000판씩: 영웅 49.7 · 전설 54.3 · 신화 대 전설 54.8 · 한정 49.4%. 목표: 일반 대 영웅 50 ± 3 · 전설 대 일반 ≈ 55 · 신화 대 전설 ≈ 55 · 한정 대 일반 50 ± 3.
// V13.229 새 스킬 16개를 넣고 다시 맞춤(1500판씩): 영웅 49.5 · 전설 53.8 · 신화 대 전설 55.8 · 한정 49.7%.
export const TIER_MUL = { normal: 1, epic: 1.01, legend: 1.05, limited: 1.04, mythic: 1.1 };
const FORM_HP = [0, 300, 420, 560], FORM_ATK = [0, 12, 16, 20];
// 펫 이름에서 고정으로 정한 작은 차이(같은 펫은 늘 같다): 빠르기 0.9~1.1.
const keyHash = key => [...String(key)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
// 근접 · 원거리 보정(서로 이길 수 있게 맞춘 값, 검사가 본다).
export const REACH_MUL = { melee: { hp: 1.07, atk: 1.08, spd: 1.05 }, ranged: { hp: 1, atk: 0.96, spd: 1 } };
// 싸우는 펫 하나: { key, form(1~3), level, s2(스킬 ② 고르기 0 · 1) } → 능력치. 알(form 0)은 싸우지 않는다.
// V13.231 속성 보정(속성 균형): 속성마다 공격 모양 · 스킬이 달라 같은 등급이어도 승률이 달랐다(별빛 ≈ 57 · 물 · 바위 ≈ 36).
//   체력 · 공격 배수로 맞춘다(server/arena-sim.mjs elements, 목표 속성마다 50 ± 5).
export const EL_MUL = { flame: { hp: 1.02, atk: 1.02 }, water: { hp: 1.025, atk: 1.015 }, leaf: { hp: 1.0, atk: 1.0 }, earth: { hp: 1.025, atk: 1.02 }, wind: { hp: 1.035, atk: 1.03 }, ice: { hp: 1, atk: 0.995 }, toxic: { hp: 1.01, atk: 1.005 }, star: { hp: 0.96, atk: 0.96 } };
// 싸우는 펫 하나: { key, form(1~3), level, s2(기본 스킬 ② 0 · 1, 없으면 이름에서), tr(스킬트리 '011'), noTree(미리보기 비교용: 스킬트리 없이) } → 능력치. 알(form 0)은 싸우지 않는다.
export function fighter(pet) {
  const key = String(pet?.key || 'dog'), form = Math.max(1, Math.min(3, Math.round(Number(pet?.form) || 1)));
  const level = Math.max(1, Math.min(60, Math.round(Number(pet?.level) || 1))), rank = petRank(key), el = elementOf(key);
  const s2 = baseS2(key, pet?.s2 === 0 || pet?.s2 === 1 ? pet.s2 : pet?.s2 == null ? null : 0), tr = cleanTree(pet?.tr), [t1, t2, t3] = pet?.noTree ? [-1, -1, -1] : treeOpen(level, tr);
  const tier = petTier(key), mul = TIER_MUL[tier] * (1 + Math.min(30, level) * 0.01), E = EL_MUL[el] || EL_MUL.star;
  const role = petRole(key), R = ROLE[role], shape = SHAPE[el] || 'beam', melee = !!SHOT[shape].melee;
  const U = t3 === 1 ? ROLE_UP[role] : {}, seed = treeSeed(key);
  const spd = (0.9 + (keyHash(key) % 21) / 100) * R.spd;
  // 근접 펫은 다가가야 하니 더 튼튼하고 세고 조금 빠르다(원거리와 승률을 맞춘 값, 검사가 본다).
  const M = melee ? REACH_MUL.melee : REACH_MUL.ranged;
  // 스킬트리 1층: A 위력/쿨타임 · B 속성 덤. 2층: A 다른 속성 스킬(+쿨) · B 기본 스킬 강화. 3층: A 두 번째 필살기 · B 역할 강화.
  const skill = { ...petSkill(key) };
  let skillCdMul = R.skill || 1;
  if (t1 === 0 && seed.l1 === 'cd') skillCdMul *= TREE_UP.cd;
  if (t1 === 0 && seed.l1 === 'pow') { skill.power *= TREE_UP.pow; skill.heal *= TREE_UP.pow; skill.shield *= TREE_UP.pow; skill.boost *= TREE_UP.pow; skill.dot *= TREE_UP.pow; }
  if (t1 === 1) skill.plus = skill.kind === 'guard' ? 'nova' : skill.kind === 'boost' ? 'long' : L1B_EXTRA[el];
  const pick2 = t2 === 0 ? 1 - s2 : s2, u2 = t3 === 0 ? ULT2[el] || ULT2.star : null;
  return {
    key, form, level, s2, tr, tree: [t1, t2, t3], rank, tier, el, shape, role, melee,
    hp: Math.round(FORM_HP[form] * mul * R.hp * M.hp * E.hp * (U.hp || 1)), atk: Math.round(FORM_ATK[form] * mul * R.atk * M.atk * E.atk * (U.atk || 1)),
    spd, atkTicks: Math.round(ARENA.ATK_TICKS / spd * (R.atkTicks || 1) * (U.atkTicks || 1)), move: ARENA.SPEED * spd * M.spd,
    dodgeCd: Math.round(ARENA.DODGE_CD * (R.dodge || 1) * (U.dodge || 1)), skillCd: Math.round(ARENA.SKILL_TICKS * skillCdMul * (U.skill || 1)),
    skill2Cd: Math.round(ARENA.SKILL2_TICKS * (R.skill || 1) * (U.skill || 1) * (t2 === 0 ? TREE_UP.s2cd : 1)), s2pow: t2 === 1 ? TREE_UP.s2pow : 1,
    skill, skill2: petSkill2(key, pick2), ult: u2 ? u2.name : ULT_NAME[el] || '필살기', ult2: u2 ? u2.shape : null, ultExtra: u2 ? u2.extra : null, ultPow: u2?.pow || 1
  };
}
export const teamPower = team => (team || []).reduce((n, f) => n + f.hp / 10 + f.atk * 3, 0);

// 같은 씨앗이면 어디서나 같은 수(mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 조작 기록 정리: [[틱, 코드], …] → 틱이 0 이상 · 한도 안 · 앞뒤 순서대로 · 알려진 코드만. 어긋나면 거기서 멈춘다.
export function cleanInputs(raw, maxTick = ARENA.MAX_TICKS + 400, maxCode = PLAYER_CODE_MAX) {
  const out = [];
  let last = 0;
  for (const x of Array.isArray(raw) ? raw.slice(0, ARENA.INPUT_MAX) : []) {
    const t = Math.round(Number(x?.[0])), c = Math.round(Number(x?.[1]));
    if (!Number.isFinite(t) || t < last || t > maxTick) break;
    if (!((c >= 0 && c <= 8) || (c >= 10 && c <= Math.min(maxCode, INPUT.AI_OFF)) || c === INPUT.AIM_SMART || (c >= INPUT.DIR16 && c < INPUT.DIR16 + 16))) break;
    if (x.length > 2 && x[2] != null) {
      const a = Math.round(Number(x[2]));
      if (!AIMABLE.includes(c) || !(a >= 0 && a <= 15)) break;
      out.push([t, c, a]);
    } else out.push([t, c]);
    last = t;
  }
  return out;
}

// V13.229 새 스킬을 넣고 쉬움 · 어려움의 공격 간격(slow)을 다시 맞췄다(보통 학생: 쉬움 ≈ 90 · 보통 ≈ 50 · 어려움 ≈ 35).
// 컴퓨터 상대의 솜씨(쉬움 · 보통 · 어려움): 날아오는 공격을 피할 확률 · 공격 간격 배수 · 스킬 쓰는 정도 · 공격 누르는 정도 ·
//   V13.228 조준 정확도(acc: 정확히 상대 쪽으로 끌 확률, 아니면 16방향 한두 칸 빗나감). 컴퓨터도 사람과 같은 조준 규칙을 따른다.
export const AI = [
  { dodge: 0.1, slow: 1.66, skill: 0.05, aim: 0.6, acc: 0.4 },
  { dodge: 0.25, slow: 1.3, skill: 0.08, aim: 0.85, acc: 0.5 },
  { dodge: 0.36, slow: 1.23, skill: 0.1, aim: 0.9, acc: 0.57 }
];
// V13.288 상대가 기본 조준(21)을 쓰면 컴퓨터도 이 솜씨로: 사람이 움직이면서도 잘 맞히게 된 만큼 맞췄다(보통 학생 승률은 예전과 같다).
//   직접 조준 · 예전 기록은 위의 표 그대로(저장된 다시 보기 · 배포 중에 끝낸 판의 결과가 바뀌지 않는다).
export const AI_SMART = [
  { dodge: 0.15, slow: 1.34, skill: 0.062, aim: 0.72, acc: 0.5 },
  { dodge: 0.33, slow: 1.08, skill: 0.092, aim: 0.9, acc: 0.63 },
  { dodge: 0.445, slow: 1.035, skill: 0.112, aim: 0.935, acc: 0.695 }
];
// V13.288 기본 공격이 닿는 거리(몸 가운데끼리, 경기장 %): 근접은 달려드는 거리까지, 구슬은 날아가는 거리까지.
export function atkReach(f) {
  const sh = SHOT[f?.shape] || SHOT.beam;
  return sh.melee ? sh.melee + ARENA.BODY + ARENA.MELEE_LUNGE : 4 + sh.v * sh.life + sh.r + ARENA.BODY;
}
// V13.288 기본 조준이 고르는 상대: 사거리 안을 먼저, 가까운 쪽. 거리가 비슷하면 보던 쪽(fx · fy)을 먼저. 화면의 발밑 표시도 이 함수를 쓴다.
//   { o 상대, near 사거리 안인가 } 또는 null.
export function smartPick(s, list, reach) {
  let best = null, bv = Infinity;
  for (const o of list) {
    const dx = o.x - s.x, dy = o.y - s.y, d = Math.sqrt(dx * dx + dy * dy), near = d <= reach;
    const v = d - (d > 0.01 ? ARENA.SMART_FACE * (dx * s.fx + dy * s.fy) / d : 0) + (near ? 0 : 1000);
    if (v < bv) { bv = v; best = { o, near }; }
  }
  return best;
}
const wantNone = () => ({ atk: false, skill: false, skill2: false, ult: false, dodge: false, swap: false, atkA: -1, skillA: -1, skill2A: -1, ultA: -1 });

// 전투. me · foe: fighter() 3개씩. 내 조작은 push([틱, 코드])로(틱 순서대로) 넣고 한 틱씩 step()으로 돌린다.
// 화면은 step()이 돌려주는 사건(ev)으로 그리고, 서버는 끝까지 돌려 결과만 본다.
//   meAi: 검사 · 미리 보기용으로 내 쪽도 컴퓨터가 조종(0~2). 실제 판에서는 쓰지 않는다.
//   foeIdle: 검사용으로 상대가 가만히 서 있다(조준 · 넉백 · 크리티컬 규칙 확인).
//   V13.230 foeHuman: 실시간 친구 대전. 상대 쪽도 사람이 조종한다(pushFoe로 조작, 컴퓨터는 19 · 20 조작으로 켜고 끈다).
//   rollback용 snapshot() · restore() · setQueues(), 상태 요약 hash().
//   V13.232 players: 여러 명 판(1:1:1 난투 · 2:2 팀전, 구성안 1-1장). [{ who, tm 팀 번호, team: fighter 2마리, x, y 시작 자리, ai: null | 0~2 }].
//     한 사람당 한 마리씩 경기장에 나오고, 공격은 가장 가까운(또는 조준한) 다른 팀 펫에게. 팀원은 때리지 않고 회복 · 보호막은 팀원에게도.
//     maxTicks: 판 길이(난투 2분 · 팀전 2분 30초). 조작은 pushAs(who, x). players가 없으면 예전 1:1 그대로(결과가 한 틱도 다르지 않다 — 검사가 본다).
export function createArena({ seed, me, foe, foeLevel = 1, meAi = null, foeIdle = false, foeHuman = false, players = null, maxTicks = ARENA.MAX_TICKS, ffa = false }) {
  const multi = Array.isArray(players) && players.length > 2;
  const lvl = n => Math.max(0, Math.min(2, Math.round(Number(n) || 0)));
  // 씨앗 수(mulberry32, rng()와 같은 수열). 되감기 때 저장 · 되돌리기를 하려고 상태(rs)를 여기 둔다.
  let rs = seed >>> 0;
  const random = () => {
    rs = (rs + 0x6D2B79F5) >>> 0;
    let t = rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const brain = new Proxy({}, { get: (_, who) => S.ai[who] == null ? null : (foeOf(S[who]).aimMode === 3 ? AI_SMART : AI)[S.ai[who]] });
  // 시작 자리 · 바라보는 쪽(여러 명 판은 가운데 쪽). hx · hy는 다음 펫이 나오는 자리.
  const home = (who, p) => {
    if (!p) return { x: 50, y: who === 'me' ? 72 : 28, fx: 0, fy: who === 'me' ? -1 : 1, hx: 50, hy: who === 'me' ? 78 : 22 };
    const dx = 50 - p.x, dy = 50 - p.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: p.x, y: p.y, fx: dx / l, fy: dy / l, hx: p.x, hy: p.y };
  };
  const side = (team, who, tm, p = null) => ({
    who, tm, team: team.map(f => ({ ...f, cur: f.hp })), idx: 0, gauge: 0,
    ...home(who, p), dir: 0, lastBy: null, out: -1,
    cd: 14, skill: 50, skill2: 80, power2: 0, dodgeCd: 0, swapCd: 60, enter: 0, stun: 0, slow: 0, boost: 0, shield: 0, poison: 0, poisonDmg: 0,
    dash: 0, dvx: 0, dvy: 0, dashHit: false, dashPow: 0, dashKind: '', dashExtra: null, inv: 0, kb: 0, kbx: 0, kby: 0, lock: 0, aimMode: 0, combo: 0, comboAt: -99,
    chan: 0, cnx: 0, cny: 0, volley: 0, vnx: 0, vny: 0, gale: 0, galeGap: 0, bubble: 0, bubbleT: 0, burn: 0, burnDmg: 0, root: 0, slide: 0, sx: 0, sy: 0,
    want: wantNone(), strafe: random() < 0.5 ? 1 : -1, think: 0
  });
  const S = { t: 0, freeze: 0, over: false, winner: null, shots: [], quakes: [], mines: [], zones: [], lines: [], minions: [], zoneN: 0, inputs: [], ip: 0, pendingUlt: null, ultAim: null,
    inputs2: [], ip2: 0, maxT: maxTicks, multi, ffa: multi && !!ffa };
  // 여러 명 판의 조작 줄(쪽마다). 되감기 저장(snapshot)에는 넣지 않는다: 확정된 판이 들고 있다. 읽은 자리(qi)만 상태에 있다.
  const Q = {};
  if (multi) {
    S.list = players.map(p => side(p.team, p.who, p.tm, p));
    for (const s of S.list) { S[s.who] = s; Q[s.who] = []; }
    S.qi = Object.fromEntries(S.list.map(s => [s.who, 0]));
    S.ai = Object.fromEntries(players.map(p => [p.who, p.ai == null ? null : lvl(p.ai)]));
  } else {
    S.me = side(me, 'me', 0); S.foe = side(foe, 'foe', 1); S.list = [S.me, S.foe];
    S.ai = { me: meAi == null ? null : lvl(meAi), foe: foeIdle || foeHuman ? null : lvl(foeLevel) };
  }
  S.ults = Object.fromEntries(S.list.map(s => [s.who, 0])); S.dealt = { ...S.ults }; S.ko = { ...S.ults };
  const active = s => s.team[s.idx];
  const other = s => s === S.me ? S.foe : S.me;
  const tmOf = who => S[who]?.tm;
  // 다른 팀(살아 있는 사람). 1:1은 늘 상대 하나(예전과 같다).
  const foes = s => multi ? S.list.filter(o => o.tm !== s.tm && alive(o)) : [other(s)];
  const mates = s => multi ? S.list.filter(o => o !== s && o.tm === s.tm && alive(o)) : [];
  // 가장 가까운 다른 팀 펫(나오는 중이면 뒤로, 방금 나를 때린 펫은 조금 더 가깝게 친다 — 거리가 같을 때 늘 앞자리만 노리지 않게).
  //   아무도 없으면 아무 다른 팀.
  const foeOf = s => {
    if (!multi) return other(s);
    let best = null, bv = Infinity;
    for (const o of foes(s)) { const v = gap(s, o) + (o.enter > 0 ? 1000 : 0) - (o.who === s.lastBy ? ARENA_N.GRUDGE : 0); if (v < bv) { bv = v; best = o; } }
    return best || S.list.find(o => o.tm !== s.tm) || s;
  };
  // 공격 버튼을 받는 조건(예전: 상대가 나오는 중이 아닐 때). 여러 명이면 누구든 나와 있으면.
  const ready = s => multi ? foes(s).some(o => o.enter <= 0) : other(s).enter <= 0;
  const alive = s => s.team.some(f => f.cur > 0);
  const clampX = x => Math.max(ARENA.FIELD.minX, Math.min(ARENA.FIELD.maxX, x));
  const clampY = y => Math.max(ARENA.FIELD.minY, Math.min(ARENA.FIELD.maxY, y));
  const gap = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y; return Math.sqrt(dx * dx + dy * dy); };
  const hittable = s => s.enter <= 0 && s.inv <= 0 && active(s)?.cur > 0;
  // 상대 쪽 단위 벡터(겹쳐 있으면 바라보는 쪽).
  const aimAt = (s, o) => { const dx = o.x - s.x, dy = o.y - s.y, d = Math.sqrt(dx * dx + dy * dy); return d > 0.01 ? [dx / d, dy / d, d] : [s.fx, s.fy, 0]; };
  const face = (s, nx, ny) => { s.fx = nx; s.fy = ny; s.lock = ARENA.FACE_LOCK; };
  // V13.228 조준: 이번 공격 방향 [x, y, 상대에게 맞췄나]. 자동 조준이면 늘 상대 쪽. 끌어서 조준(code 0~15)이면 그 방향(한 칸 반 안이면 상대 쪽).
  //   톡 누르면 바라보는 방향, 그 ±25°(쉬운 조준 ±40°) 안에 상대가 있으면 상대 쪽으로 맞춘다.
  //   V13.232 여러 명: 보정 안에 든 다른 팀 펫 중 조준 방향에 가장 가까운 펫에게(넷째 값 = 맞춘 펫).
  //   V13.288 기본 조준(aimMode 3): 톡이면 smartPick이 고른 상대 쪽(쏜 순간의 자리, 따라가지 않는다), 끌면(code) 끈 방향. 사거리 밖이어도 상대 쪽으로 나간다(헛침).
  function aimVec(s, code = -1) {
    if (s.aimMode === 3 && code < 0) {
      const t = smartPick(s, foes(s).filter(o => active(o)?.cur > 0 && o.enter <= 0), atkReach(active(s)))?.o;
      if (!t) return [s.fx, s.fy, false, null];
      const [tx, ty] = aimAt(s, t); return [tx, ty, true, t];
    }
    if (multi) {
      const seenOf = o => active(o)?.cur > 0 && o.enter <= 0 && gap(s, o) > 0.01;
      if (s.aimMode === 2) { const o = foeOf(s), [tx, ty] = aimAt(s, o); return [tx, ty, seenOf(o), o]; }
      const [ax, ay] = code >= 0 ? DIR16[code] : [s.fx, s.fy];
      const cone = code >= 0 ? ARENA.AIM_DRAG : s.aimMode === 1 ? ARENA.AIM_EASY : ARENA.AIM_ASSIST;
      let best = null, bv = -Infinity;
      for (const o of foes(s)) { if (!seenOf(o)) continue; const [tx, ty] = aimAt(s, o), v = ax * tx + ay * ty; if (v >= cone && v > bv) { bv = v; best = [tx, ty, true, o]; } }
      if (best) return best;
      const l = Math.sqrt(ax * ax + ay * ay) || 1;
      return [ax / l, ay / l, false, null];
    }
    const o = other(s), [tx, ty, d] = aimAt(s, o), seen = active(o)?.cur > 0 && o.enter <= 0 && d > 0.01;
    if (s.aimMode === 2) return [tx, ty, seen, o];
    const [ax, ay] = code >= 0 ? DIR16[code] : [s.fx, s.fy];
    const cone = code >= 0 ? ARENA.AIM_DRAG : s.aimMode === 1 ? ARENA.AIM_EASY : ARENA.AIM_ASSIST;
    if (seen && ax * tx + ay * ty >= cone) return [tx, ty, true, o];
    const l = Math.sqrt(ax * ax + ay * ay) || 1;
    return [ax / l, ay / l, false, null];
  }

  // 피해 주기: 상성 · 작은 흔들림 · 보호막 · 게이지 · 덤 효과.
  //   knock: 넉백 거리를 바꿀 때(불 뿜기처럼 여러 번 맞는 스킬은 작게, 물대포는 크게). tick: 여러 번 맞는 스킬의 한 번(화면은 멈춤을 작게).
  function damage(from, to, power, kind, ev, extra = null, knock = null, tick = false) {
    const a = active(from), d = active(to);
    if (!a || !d || !hittable(to) || from.tm === to.tm) return false; // 팀원은 때리지 않는다
    // V13.229 방울 보호막: 필살기가 아니면 한 번 막는다(중독 · 화상은 몸에 남은 것이라 막지 못한다). 마지막 방울이 깨질 때 둘레를 밀쳐낸다.
    if (to.bubble > 0 && kind !== 'ult') {
      to.bubble--;
      ev.push({ e: 'bubble', who: to.who, left: to.bubble, x: to.x, y: to.y });
      if (!to.bubble) bubblePop(to, ev);
      return false;
    }
    const m = matchup(a.el, d.el), spread = 0.9 + random() * 0.2;
    const twice = kind === 'atk' && from.power2 > 0 ? (from.power2 = 0, 2) : 1;
    // 크리티컬: 상대 등 뒤에서(상대가 바라보는 쪽과 내 쪽이 135° 넘게 벌어짐) 또는 기절한 상대.
    const [bx, by] = aimAt(to, from), crit = to.stun > 0 || to.fx * bx + to.fy * by <= ARENA.BACK;
    let dmg = Math.max(1, Math.round(a.atk * power * m * spread * twice * (crit ? ARENA.CRIT : 1) * (kind === 'atk' && from.boost > 0 ? 1 + a.skill.boost : 1) * (kind === 'skill2' ? a.s2pow || 1 : 1)));
    let blocked = 0;
    if (to.shield > 0) { blocked = Math.min(to.shield, dmg); to.shield -= blocked; dmg -= blocked; }
    d.cur = Math.max(0, d.cur - dmg);
    S.dealt[from.who] += dmg; to.lastBy = from.who;
    if (kind !== 'ult') from.gauge = Math.min(ARENA.GAUGE_MAX, from.gauge + (dmg + blocked) / a.atk * ARENA.GAUGE_DEAL);
    to.gauge = Math.min(ARENA.GAUGE_MAX, to.gauge + dmg / Math.max(1, a.atk) * ARENA.GAUGE_TAKE);
    // 콤보: 2초(40틱) 안에 이어서 맞히면 +1.
    from.combo = S.t - from.comboAt <= 40 ? from.combo + 1 : 1; from.comboAt = S.t;
    ev.push({ e: 'dmg', who: to.who, by: from.who, dmg, blocked, kind, m, crit, combo: from.combo, hp: d.cur, max: d.hp, x: to.x, y: to.y, el: a.el, tick, last: d.cur <= 0 && !to.team.some(f => f.cur > 0) });
    if (d.cur <= 0) return faint(to, ev, from.who), true;
    // 넉백: 때린 쪽에서 맞은 쪽으로 밀린다(3틱에 나눠서).
    const kb = knock ?? (ARENA.KNOCK[kind] || 0);
    if (kb > 0) { const [kx, ky] = aimAt(from, to); to.kb = ARENA.KNOCK_TICKS; to.kbx = kx * kb / ARENA.KNOCK_TICKS; to.kby = ky * kb / ARENA.KNOCK_TICKS; }
    if (extra === 'slow') { to.slow = ARENA.SLOW_TICKS; ev.push({ e: 'slow', who: to.who }); }
    if (extra === 'stun') { to.stun = Math.max(to.stun, ARENA.STUN_TICKS); ev.push({ e: 'stun', who: to.who }); }
    if (extra === 'knock') { const [nx, ny] = aimAt(from, to); to.x = clampX(to.x + nx * 9); to.y = clampY(to.y + ny * 9); ev.push({ e: 'knock', who: to.who }); }
    // V13.231 스킬트리 1층 B 속성 덤: 길게(…2) · 짧은 묶임(root1).
    if (extra === 'slow2') { to.slow = Math.round(ARENA.SLOW_TICKS * 1.6); ev.push({ e: 'slow', who: to.who }); }
    if (extra === 'stun2') { to.stun = Math.max(to.stun, Math.round(ARENA.STUN_TICKS * 1.5)); ev.push({ e: 'stun', who: to.who }); }
    if (extra === 'knock2') { const [nx, ny] = aimAt(from, to); to.x = clampX(to.x + nx * 14); to.y = clampY(to.y + ny * 14); ev.push({ e: 'knock', who: to.who }); }
    if (extra === 'poison2') { to.poison = 120; to.poisonDmg = a.atk * (a.skill.dot || 1.2) / 8; ev.push({ e: 'poison', who: to.who }); }
    if (extra === 'root1') { to.root = Math.max(to.root, 10); ev.push({ e: 'root', who: to.who }); }
    if (extra === 'stun1') { to.stun = Math.max(to.stun, 6); ev.push({ e: 'stun', who: to.who }); }
    if (extra === 'pull') { const [nx, ny] = aimAt(to, from); to.x = clampX(to.x + nx * 14); to.y = clampY(to.y + ny * 14); to.slow = ARENA.SLOW_TICKS; ev.push({ e: 'pull', who: to.who }); }
    if (extra === 'poison') { to.poison = 80; to.poisonDmg = a.atk * (a.skill.dot || 1.2) / 8; ev.push({ e: 'poison', who: to.who }); }
    // V13.229 새 스킬 덤: 화상(불) · 묶임(덩굴) · 얼어붙음(얼음 창) · 독침(맞을수록 중독 길게) · 감전(번개) · 기절(바위).
    if (extra === 'burn') { if (!to.burn) ev.push({ e: 'burn', who: to.who }); to.burn = SK2.breath.burn; to.burnDmg = a.atk * SK2.breath.burnPow; }
    if (extra === 'root') { to.root = Math.max(to.root, SK2.vine.root); ev.push({ e: 'root', who: to.who }); }
    if (extra === 'freeze') { to.stun = Math.max(to.stun, SK2.spear.freeze); ev.push({ e: 'freeze', who: to.who }); }
    if (extra === 'zap') { to.stun = Math.max(to.stun, SK2.chain.zap); ev.push({ e: 'zap', who: to.who }); }
    if (extra === 'rock') { to.stun = Math.max(to.stun, SK2.boulder.stun); ev.push({ e: 'stun', who: to.who }); }
    if (extra === 'venom') { if (!to.poison) to.poisonDmg = a.atk * 0.12; to.poison = Math.min(SK2.darts.venomMax, to.poison + SK2.darts.venom); ev.push({ e: 'poison', who: to.who }); }
    return true;
  }
  function bubblePop(s, ev) {
    const k = SK2.bubble;
    s.bubbleT = 0;
    ev.push({ e: 'bubblepop', who: s.who, x: s.x, y: s.y, r: k.popR });
    for (const o of foes(s)) if (gap(s, o) <= k.popR) damage(s, o, k.pop, 'skill2', ev, null, k.push);
  }
  // 쓰러짐: 점수는 마지막에 때린 사람에게만(막타 점수 — 중독 · 화상으로 쓰러지면 그것을 건 사람).
  function faint(s, ev, by = null) {
    const d = active(s), who = by || s.lastBy || foeOf(s).who;
    S.ko[who] = (S.ko[who] || 0) + 1;
    ev.push({ e: 'faint', who: s.who, idx: s.idx, key: d.key, x: s.x, y: s.y, by: who });
    const next = s.team.findIndex(f => f.cur > 0);
    if (next >= 0) bringIn(s, next, ev);
    else if (multi) { s.out = S.t; S.minions = S.minions.filter(m => m.from !== s.who); ev.push({ e: 'out', who: s.who, by: who }); }
  }
  function bringIn(s, next, ev) {
    s.idx = next; s.enter = ARENA.ENTER_TICKS; s.stun = 0; s.slow = 0; s.boost = 0; s.shield = 0; s.poison = 0; s.dash = 0; s.inv = 0; s.kb = 0; s.want = wantNone();
    s.chan = 0; s.volley = 0; s.gale = 0; s.bubble = 0; s.bubbleT = 0; s.burn = 0; s.root = 0; s.slide = 0;
    S.minions = S.minions.filter(m => m.from !== s.who);
    s.x = s.hx; s.y = s.hy; s.cd = 10; s.skill = Math.max(s.skill, 40); s.skill2 = Math.max(s.skill2, 60); s.power2 = 0;
    ev.push({ e: 'swap', who: s.who, idx: next, key: active(s).key });
  }

  // 공격 · 스킬 · 필살기.
  function shoot(s, power, kind, ev, { r, v, life, extra = null, spread = 0 }, code = -1) {
    const [nx, ny] = aimVec(s, code);
    face(s, nx, ny);
    // 세 갈래: 옆으로 비킨 방향(수직 벡터)을 더한다.
    const dirs = spread ? [[nx, ny], [nx - ny * spread, ny + nx * spread], [nx + ny * spread, ny - nx * spread]] : [[nx, ny]];
    for (const [dx, dy] of dirs) {
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      S.shots.push({ from: s.who, x: s.x + dx / l * 4, y: s.y + dy / l * 4, vx: dx / l * v, vy: dy / l * v, r, life, power, kind, extra, el: active(s).el });
    }
    ev.push({ e: kind, who: s.who, shape: dirs.length > 1 ? 'orb3' : 'shot', el: active(s).el, x: s.x, y: s.y, nx, ny });
  }
  function melee(s, power, kind, ev, code = -1) {
    const [nx, ny, locked, o] = aimVec(s, code), reach = SHOT[active(s).shape].melee + ARENA.BODY, d = o ? gap(s, o) : 0;
    face(s, nx, ny);
    // 조금 멀면 달려들며 친다(근접 펫이 원거리 펫을 따라잡게). 상대 쪽을 보고 있을 때만.
    if (locked && d > reach && d <= reach + ARENA.MELEE_LUNGE) { const step = d - reach + 2; s.x = clampX(s.x + nx * step); s.y = clampY(s.y + ny * step); ev.push({ e: 'lunge', who: s.who }); }
    ev.push({ e: kind, who: s.who, shape: 'claw', el: active(s).el, x: s.x, y: s.y, nx, ny });
    hitMinion(s, s.x + nx * reach * 0.6, s.y + ny * reach * 0.6, reach * 0.6);
    // 앞쪽 ±70° 안(몸이 닿아 있으면 어디든)만 맞는다. 여러 명이면 그 안의 다른 팀 모두.
    for (const e of foes(s)) {
      const [ux, uy, dd] = aimAt(s, e);
      if (dd <= reach && (dd <= ARENA.BODY * 1.5 || ux * nx + uy * ny >= ARENA.MELEE_ARC)) damage(s, e, power, kind, ev);
    }
  }
  function dashAt(s, power, kind, ev, extra = null, code = -1) {
    const [nx, ny] = aimVec(s, code);
    face(s, nx, ny);
    const long = kind === 'skill2';
    s.dash = long ? 13 : 9; s.dvx = nx * 3.4; s.dvy = ny * 3.4; s.dashHit = false; s.dashPow = power; s.dashKind = kind; s.dashExtra = extra; s.inv = s.dash;
    ev.push({ e: kind, who: s.who, shape: 'dash', el: active(s).el, x: s.x, y: s.y, nx, ny });
  }
  // 지진 · 소나기 자리: 상대에게 맞췄으면 상대 발밑, 아니면 조준 방향으로 상대 거리만큼(12~40).
  function spot(s, code) {
    const [nx, ny, locked, t] = aimVec(s, code);
    face(s, nx, ny);
    if (locked) return [t.x, t.y];
    const d = Math.max(12, Math.min(ARENA.QUAKE_RANGE, gap(s, foeOf(s))));
    return [clampX(s.x + nx * d), clampY(s.y + ny * d)];
  }
  function quakeAt(s, power, kind, ev, extra = null, at = null, r = 12) {
    const [x, y] = at || spot(s, -1);
    S.quakes.push({ from: s.who, x, y, r, at: S.t + 14, power, kind, extra });
    ev.push({ e: kind, who: s.who, shape: 'quake', el: active(s).el, x: s.x, y: s.y, tx: x, ty: y, warn: 14 });
  }
  function basic(s, ev, code = -1) {
    const a = active(s), sh = SHOT[a.shape], b = brain[s.who];
    s.cd = Math.round(a.atkTicks * (s.boost > 0 ? 0.7 : 1) * (s.slow > 0 ? 1.3 : 1) * (b ? b.slow : 1) * (a.melee ? 1.1 : 1));
    if (sh.melee) melee(s, 1, 'atk', ev, code); else shoot(s, 1, 'atk', ev, sh, code);
    // V13.288 기본 조준: 이어서 공격하는 동안은 계속 상대를 본다(0.3초마다 몸이 앞뒤로 홱홱 돌지 않게). 걷는 방향은 그대로.
    if (s.aimMode === 3) s.lock = Math.max(s.lock, s.cd + 2);
  }
  function skill(s, ev, code = -1) {
    const a = active(s), k = a.skill;
    s.skill = a.skillCd || ARENA.SKILL_TICKS;
    if (k.kind === 'guard') {
      if (k.heal) a.cur = Math.min(a.hp, a.cur + Math.round(a.hp * k.heal));
      if (k.shield) s.shield = Math.round(a.atk * k.shield * 2.5);
      // V13.232 2:2 팀전: 가까운(MATE_RANGE) 팀원도 같이 회복 · 보호막.
      for (const m of mates(s)) {
        const f = active(m);
        if (!f || f.cur <= 0 || m.enter > 0 || gap(s, m) > ARENA_N.MATE_RANGE) continue;
        if (k.heal) f.cur = Math.min(f.hp, f.cur + Math.round(f.hp * k.heal));
        if (k.shield) m.shield = Math.max(m.shield, Math.round(a.atk * k.shield * 2.5));
        ev.push({ e: 'buff', who: m.who, kind: 'guard', name: k.name, el: a.el, heal: !!k.heal, shield: m.shield, hp: f.cur, max: f.hp, mate: s.who });
      }
      // V13.231 스킬트리 1층 B: 지키면서 둘레로 속성 폭발(V13.232 여러 명이면 둘레의 다른 팀 모두).
      if (k.plus === 'nova') { ev.push({ e: 'nova', who: s.who, el: a.el, x: s.x, y: s.y, r: GUARD_NOVA.r }); for (const e of foes(s)) if (gap(s, e) <= GUARD_NOVA.r + ARENA.BODY) damage(s, e, a.melee ? GUARD_NOVA.melee : GUARD_NOVA.power, 'skill', ev, NOVA_EXTRA[a.el]); }
      return ev.push({ e: 'buff', who: s.who, kind: 'guard', name: k.name, el: a.el, heal: !!k.heal, shield: s.shield, hp: a.cur, max: a.hp });
    }
    if (k.kind === 'boost') { s.boost = k.plus === 'long' ? Math.round(120 * TREE_UP.boostLong) : 120; s.cd = 0; return ev.push({ e: 'buff', who: s.who, kind: 'boost', name: k.name, el: a.el }); }
    ev.push({ e: 'skillname', who: s.who, name: k.name, el: a.el });
    const extra = skillExtra(k);
    if (a.shape === 'beam') return shoot(s, k.power, 'skill', ev, { v: 5.2, r: 5, life: 14, extra }, code);
    if (a.shape === 'orb') return shoot(s, k.power / 1.6, 'skill', ev, { v: 2.8, r: 3.6, life: 22, extra, spread: 0.32 }, code);
    if (a.shape === 'quake') return quakeAt(s, k.power, 'skill', ev, extra, spot(s, code));
    return dashAt(s, k.power, 'skill', ev, extra, code);
  }
  // V13.229 스킬 ②: 속성 스킬 2개 중 고른 것(EL_SKILLS · SK2). 모양 6가지 + 방울 · 연발.
  function skill2(s, ev, code = -1) {
    const a = active(s), k = a.skill2, K = SK2[k.id];
    s.skill2 = a.skill2Cd || ARENA.SKILL2_TICKS;
    ev.push({ e: 'skillname', who: s.who, name: k.name, el: a.el, two: true, id: k.id });
    const base = { e: 'skill2', who: s.who, id: k.id, shape: k.shape, el: a.el, x: s.x, y: s.y };
    if (k.id === 'bubble') { s.bubble = K.hits; s.bubbleT = Math.round(K.ticks * (a.s2pow || 1)); return ev.push({ ...base, hits: K.hits }); }
    if (k.id === 'petal') { addZone(s, k.id, s.x, s.y, K); return ev.push({ ...base, r: K.r, ticks: K.ticks }); }
    const [nx, ny, locked, o] = aimVec(s, code);
    face(s, nx, ny);
    if (k.shape === 'cone') { s.chan = K.ticks; s.cnx = nx; s.cny = ny; return ev.push({ ...base, nx, ny, range: K.range, ticks: K.ticks }); }
    if (k.shape === 'stream') {
      // 줄기는 표시한 자리(쏜 순간 펫이 있던 곳)에서 뻗는다: 표시와 맞는 자리가 같아야 보고 피할 수 있다.
      S.lines.push({ from: s.who, id: k.id, x: s.x, y: s.y, nx, ny, len: K.len, w: K.w, at: S.t + K.warn, el: a.el });
      return ev.push({ ...base, nx, ny, len: K.len, w: K.w, warn: K.warn });
    }
    if (k.shape === 'burst') { const [x, y] = locked ? [o.x, o.y] : spot(s, code); S.quakes.push({ from: s.who, x, y, r: K.r, at: S.t + K.warn, warn: K.warn, power: K.power, kind: 'skill2', extra: null, id: k.id }); return ev.push({ ...base, tx: x, ty: y, r: K.r, warn: K.warn }); }
    if (k.id === 'crack' || k.id === 'icefield' || k.id === 'cloud') { const [x, y] = locked ? [o.x, o.y] : spot(s, code); addZone(s, k.id, x, y, K); return ev.push({ ...base, tx: x, ty: y, r: K.r, ticks: K.ticks }); }
    if (k.id === 'tornado') { addZone(s, k.id, clampX(s.x + nx * 8), clampY(s.y + ny * 8), K, nx * K.v, ny * K.v); return ev.push({ ...base, nx, ny, r: K.r, ticks: K.ticks }); }
    if (k.id === 'boulder') { S.shots.push({ from: s.who, x: s.x + nx * 5, y: s.y + ny * 5, vx: nx * K.v, vy: ny * K.v, r: K.r, life: K.life, power: K.power, kind: 'skill2', extra: 'rock', el: a.el, id: 'boulder', pierce: false }); return ev.push({ ...base, nx, ny }); }
    if (k.id === 'gale') { s.gale = K.n; s.galeGap = 0; galeDash(s, nx, ny, ev); return ev.push({ ...base, nx, ny, n: K.n }); }
    if (k.id === 'spear') {
      for (const sp of [0, -K.spread, K.spread]) { const dx = nx - ny * sp, dy = ny + nx * sp, l = Math.sqrt(dx * dx + dy * dy) || 1; S.shots.push({ from: s.who, x: s.x + dx / l * 4, y: s.y + dy / l * 4, vx: dx / l * K.v, vy: dy / l * K.v, r: K.r, life: K.life, power: K.power, kind: 'skill2', extra: 'freeze', el: a.el, id: 'spear' }); }
      return ev.push({ ...base, nx, ny });
    }
    if (k.id === 'darts') { s.volley = K.n; s.vnx = nx; s.vny = ny; volleyShot(s); return ev.push({ ...base, nx, ny, n: K.n }); }
    // clone: 분신 하나(쪽마다 1마리, 다시 쓰면 새로).
    S.minions = [...S.minions.filter(m => m.from !== s.who), { from: s.who, x: clampX(s.x - ny * 9), y: clampY(s.y + nx * 9), until: S.t + K.ticks, cd: 4, key: a.key, el: a.el }];
    return ev.push({ ...base, nx, ny, ticks: K.ticks });
  }
  // 장판: 한 판에 ZONES_MAX개까지(넘으면 가장 오래된 것부터). n은 화면이 칸을 다시 쓰는 번호.
  function addZone(s, id, x, y, K, vx = 0, vy = 0) {
    S.zones.push({ from: s.who, id, x, y, r: K.r, until: S.t + K.ticks, every: K.every, vx, vy, el: active(s).el, n: S.zoneN++ });
    if (S.zones.length > ZONES_MAX) S.zones.shift();
  }
  function galeDash(s, nx, ny, ev) {
    const K = SK2.gale, o = foeOf(s), [tx, ty] = aimAt(s, o);
    // 두 번째부터는 상대가 앞쪽 ±40° 안이면 상대 쪽으로 다시 달려든다.
    if (s.gale < K.n && tx * nx + ty * ny >= ARENA.AIM_EASY) { nx = tx; ny = ty; }
    s.gale--; s.cnx = nx; s.cny = ny;
    s.dash = K.ticks; s.dvx = nx * K.v; s.dvy = ny * K.v; s.dashHit = false; s.dashPow = K.power; s.dashKind = 'skill2'; s.dashExtra = null; s.inv = K.ticks;
    face(s, nx, ny);
    if (s.gale < K.n - 1) ev.push({ e: 'gale', who: s.who, x: s.x, y: s.y, nx, ny, el: active(s).el, n: K.n - s.gale });
  }
  function volleyShot(s) {
    const K = SK2.darts, nx = s.vnx, ny = s.vny;
    s.volley--;
    S.shots.push({ from: s.who, x: s.x + nx * 4, y: s.y + ny * 4, vx: nx * K.v, vy: ny * K.v, r: K.r, life: K.life, power: K.power, kind: 'skill2', extra: 'venom', el: active(s).el, id: 'darts' });
  }
  function ult(s, ev, code = -1) {
    const a = active(s), o = foeOf(s), [nx, ny] = aimVec(s, code);
    s.gauge = 0; S.ults[s.who]++;
    face(s, nx, ny);
    S.freeze = ARENA.ULT_FREEZE_TICKS;
    S.pendingUlt = s.who; S.ultAim = [nx, ny];
    ev.push({ e: 'cutin', who: s.who, key: a.key, form: a.form, el: a.el, name: a.ult, rank: a.rank, tx: o.x, ty: o.y, nx, ny, u2: a.ult2 || '' });
  }
  // 컷인이 끝나면 터진다: 조준한 쪽 부채꼴(±35°) 안에 있고, 그 순간 회피 중(무적)이 아니면 맞는다.
  function ultLand(ev) {
    const s = S[S.pendingUlt], [nx, ny] = S.ultAim || [0, 0]; S.pendingUlt = null; S.ultAim = null;
    if (!s) return;
    if (active(s)?.ult2) return ult2Land(s, nx, ny, ev);
    // 여러 명이면 부채꼴 안의 다른 팀 모두(맨 앞 펫 쪽으로 연출).
    const inside = o => { const [tx, ty, d] = aimAt(s, o); return d <= ARENA.BODY * 2 || tx * nx + ty * ny >= ARENA.ULT_ARC; };
    const all = foes(s), hits = all.filter(inside), o = hits[0] || foeOf(s), far = Math.max(30, Math.min(60, gap(s, o)));
    ev.push({ e: 'ult', who: s.who, el: active(s).el, x: s.x, y: s.y, tx: hits.length ? o.x : clampX(s.x + nx * far), ty: hits.length ? o.y : clampY(s.y + ny * far), hit: hits.length > 0, nx, ny, n: hits.length });
    for (const h of hits) damage(s, h, ARENA.ULT_POWER, 'ult', ev, active(s).skill.extra === 'knock' ? 'knock' : null);
  }
  // V13.231 스킬트리 3층 A 두 번째 필살기: ring 내 둘레 큰 원 · line 조준 쪽 긴 일직선.
  function ult2Land(s, nx, ny, ev) {
    const a = active(s), K = ULT_SHAPE[a.ult2];
    // V13.232 여러 명이면 고리 · 줄 안의 다른 팀 모두.
    const on = o => { if (a.ult2 === 'ring') return gap(s, o) <= K.r + ARENA.BODY; const rx = o.x - s.x, ry = o.y - s.y, along = rx * nx + ry * ny; return along >= -ARENA.BODY && along <= K.len + ARENA.BODY && Math.abs(rx * ny - ry * nx) <= K.w + ARENA.BODY; };
    const hits = foes(s).filter(on), o = hits[0] || foeOf(s), hit = hits.length > 0;
    ev.push({ e: 'ult', who: s.who, el: a.el, u2: a.ult2, x: s.x, y: s.y, nx, ny, r: K.r || 0, len: K.len || 0, w: K.w || 0, tx: hit ? o.x : a.ult2 === 'ring' ? s.x : clampX(s.x + nx * 50), ty: hit ? o.y : a.ult2 === 'ring' ? s.y : clampY(s.y + ny * 50), hit, n: hits.length });
    for (const h of hits) damage(s, h, K.power * (a.ultPow || 1), 'ult', ev, a.ultExtra);
  }
  function dodge(s, ev) {
    let [dx, dy] = dirVec(s.dir);
    if (!dx && !dy) { const [nx, ny] = aimAt(s, foeOf(s)); dx = -ny; dy = nx; } // 방향이 없으면 옆으로
    s.dash = ARENA.DODGE_TICKS; s.dvx = dx * ARENA.DODGE_SPEED; s.dvy = dy * ARENA.DODGE_SPEED; s.dashHit = true; s.dashKind = 'dodge';
    s.inv = ARENA.DODGE_TICKS + 1; s.dodgeCd = active(s).dodgeCd || ARENA.DODGE_CD;
    ev.push({ e: 'dodge', who: s.who, x: s.x, y: s.y, dx, dy });
  }
  function swap(s, ev) {
    const next = [1, 2].map(n => (s.idx + n) % s.team.length).find(i => s.team[i]?.cur > 0);
    if (next == null || next === s.idx) return false;
    s.swapCd = ARENA.SWAP_CD;
    bringIn(s, next, ev);
    return true;
  }

  const walks = s => s.aimMode === 3 && s.dash <= 0 && s.chan <= 0;
  // 한 쪽의 한 틱: 상태 시간 줄이기 → 버튼 → 움직이기.
  function tickSide(s, ev) {
    const a = active(s), o = foeOf(s);
    if (!a || a.cur <= 0) return;
    if (s.dodgeCd > 0) s.dodgeCd--;
    if (s.swapCd > 0) s.swapCd--;
    if (s.inv > 0) s.inv--;
    if (s.slow > 0) s.slow--;
    if (s.boost > 0) s.boost--;
    if (s.poison > 0 && s.enter <= 0) {
      s.poison--;
      if (s.poison % 10 === 0) {
        const dmg = Math.max(1, Math.round(s.poisonDmg));
        a.cur = Math.max(0, a.cur - dmg);
        ev.push({ e: 'dmg', who: s.who, dmg, blocked: 0, kind: 'poison', m: 1, hp: a.cur, max: a.hp, x: s.x, y: s.y, el: 'toxic' });
        if (a.cur <= 0) return faint(s, ev, s.lastBy);
      }
    }
    if (s.burn > 0 && s.enter <= 0) {
      s.burn--;
      if (s.burn % 10 === 0) {
        const dmg = Math.max(1, Math.round(s.burnDmg));
        a.cur = Math.max(0, a.cur - dmg);
        ev.push({ e: 'dmg', who: s.who, dmg, blocked: 0, kind: 'burn', m: 1, hp: a.cur, max: a.hp, x: s.x, y: s.y, el: 'flame', tick: true });
        if (a.cur <= 0) return faint(s, ev, s.lastBy);
      }
    }
    if (s.bubbleT > 0 && !--s.bubbleT && s.bubble > 0) { s.bubble = 0; ev.push({ e: 'bubble', who: s.who, left: 0, x: s.x, y: s.y, gone: true }); }
    if (s.slide > 0) s.slide--;
    if (s.lock > 0) s.lock--;
    if (s.kb > 0) { s.kb--; s.x = clampX(s.x + s.kbx); s.y = clampY(s.y + s.kby); }
    if (s.enter > 0) { s.enter--; if (!s.enter) ev.push({ e: 'enter', who: s.who, idx: s.idx, key: a.key }); return; }
    if (s.cd > 0) s.cd--;
    if (s.skill > 0) s.skill--;
    if (s.skill2 > 0) s.skill2--;
    if (s.root > 0) s.root--;
    if (s.stun > 0) { s.stun--; s.chan = 0; s.gale = 0; s.volley = 0; return; }
    if (s.dash > 0) {
      s.dash--;
      s.x = clampX(s.x + s.dvx); s.y = clampY(s.y + s.dvy);
      hitMinion(s, s.x, s.y, ARENA.BODY);
      if (!s.dashHit) { const t = multi ? foes(s).find(e => gap(s, e) <= ARENA.BODY * 2 + 2) : gap(s, o) <= ARENA.BODY * 2 + 2 ? o : null; if (t) { s.dashHit = true; damage(s, t, s.dashPow, s.dashKind, ev, s.dashExtra); } }
      if (!s.dash && s.gale > 0) s.galeGap = SK2.gale.gap;
      return;
    }
    // V13.229 질풍 연속 베기: 짧은 돌진 사이 잠깐 쉬고 다음 돌진.
    if (s.gale > 0) { if (--s.galeGap <= 0) galeDash(s, s.cnx, s.cny, ev); return; }
    const w = s.want;
    if (s.volley > 0 && S.t % SK2.darts.every === 0) volleyShot(s);
    // V13.229 불 뿜기(부채꼴 지속): 1.2초 동안 쏜 쪽을 보고 천천히만 움직인다. 회피를 누르면 멈추고 구른다.
    if (s.chan > 0) {
      const K = SK2.breath;
      s.chan--;
      if ((K.ticks - s.chan) % K.every === 1) {
        for (const e of foes(s)) {
          const [ux, uy, d] = aimAt(s, e);
          if (d <= K.range + ARENA.BODY && (d <= ARENA.BODY * 1.5 || ux * s.cnx + uy * s.cny >= K.cos)) damage(s, e, K.power, 'skill2', ev, 'burn', 0.7, true);
        }
      }
      if (w.dodge && s.dodgeCd <= 0) { w.dodge = false; s.chan = 0; return dodge(s, ev); }
      const [dx, dy] = s.root > 0 ? [0, 0] : dirVec(s.dir), v = a.move * 0.45;
      if (dx || dy) { s.x = clampX(s.x + dx * v); s.y = clampY(s.y + dy * v); }
      s.fx = s.cnx; s.fy = s.cny; s.lock = 1;
      return;
    }
    if (w.swap) { w.swap = false; if (s.swapCd <= 0 && swap(s, ev)) return; }
    const go = ready(s);
    let acted = false; // V13.288 기본 조준: 스킬을 쓴 틱에도 걷기가 끊기지 않는다(돌진 · 불 뿜기는 그대로)
    if (w.ult) { w.ult = false; const c = w.ultA; w.ultA = -1; if (s.gauge >= ARENA.GAUGE_MAX && go) return ult(s, ev, c); }
    if (w.dodge) { w.dodge = false; if (s.dodgeCd <= 0) return dodge(s, ev); }
    if (w.skill && s.skill <= 0 && go) { w.skill = false; const c = w.skillA; w.skillA = -1; skill(s, ev, c); if (!walks(s)) return; acted = true; }
    if (!acted && w.skill2 && s.skill2 <= 0 && go) { w.skill2 = false; const c = w.skill2A; w.skill2A = -1; skill2(s, ev, c); if (!walks(s)) return; acted = true; }
    if (!acted && w.atk && s.cd <= 0 && go) { w.atk = false; const c = w.atkA; w.atkA = -1; basic(s, ev, c); }
    const [dx, dy] = dirVec(s.dir), v = a.move * (s.slow > 0 ? 0.6 : 1);
    // V13.229 묶임(덩굴): 제자리(돌아보기 · 공격은 된다). 얼음 장판: 미끄러진다(앞 걸음이 조금씩 남는다).
    let mx = s.root > 0 ? 0 : dx * v, my = s.root > 0 ? 0 : dy * v;
    if (s.slide > 0) { const k = SK2.icefield.slide; mx = s.sx * k + mx * (1 - k); my = s.sy * k + my * (1 - k); }
    s.sx = mx; s.sy = my;
    if (mx || my) { s.x = clampX(s.x + mx); s.y = clampY(s.y + my); }
    // V13.228 움직이는 방향 = 바라보는 방향(서 있으면 마지막 방향을 그대로). 방금 공격했으면 잠깐 쏜 쪽을 본다.
    if ((dx || dy) && s.lock <= 0) { s.fx = dx; s.fy = dy; }
    // 두 펫이 겹치지 않게 살짝 밀어낸다(여러 명이면 팀원과도).
    for (const e of multi ? S.list.filter(x => x !== s && alive(x)) : [o]) {
      const d = gap(s, e);
      if (d < ARENA.BODY * 2 && e.enter <= 0) { const [nx, ny] = aimAt(s, e); const push = (ARENA.BODY * 2 - d) / 2; s.x = clampX(s.x - nx * push); s.y = clampY(s.y - ny * push); }
    }
  }

  // 컴퓨터 조종: 사거리에 맞춰 다가가거나 물러나고, 옆으로 돌며 공격 · 스킬. 날아오는 공격은 가끔 피한다.
  function think(s) {
    const b = brain[s.who];
    if (!b) return;
    const a = active(s), o = foeOf(s), w = s.want;
    if (!a || s.enter > 0 || a.cur <= 0) return;
    const [nx, ny, d] = aimAt(s, o);
    const melee = !!SHOT[a.shape].melee, want = melee ? 9 : 30;
    if (s.dodgeCd <= 0 && s.dash <= 0) {
      const danger = S.shots.some(x => tmOf(x.from) !== s.tm && Math.abs(x.x - s.x) < 14 && Math.abs(x.y - s.y) < 14 && (x.vx * (s.x - x.x) + x.vy * (s.y - x.y)) > 0)
        || S.quakes.some(q => tmOf(q.from) !== s.tm && q.at - S.t <= 8 && Math.abs(q.x - s.x) < q.r + 3 && Math.abs(q.y - s.y) < q.r + 3)
        || S.lines.some(L => { if (tmOf(L.from) === s.tm || L.at - S.t > 3) return false; const rx = s.x - L.x, ry = s.y - L.y, al = rx * L.nx + ry * L.ny; return al > -ARENA.BODY && al < L.len + ARENA.BODY && Math.abs(rx * L.ny - ry * L.nx) < L.w + ARENA.BODY + 2; })
        || S.zones.some(z => tmOf(z.from) !== s.tm && z.id !== 'petal' && z.until - S.t > 4 && Math.abs(z.x - s.x) < z.r && Math.abs(z.y - s.y) < z.r);
      if (danger && random() < b.dodge) w.dodge = true;
    }
    if (s.think-- <= 0) { s.think = 8 + Math.floor(random() * 10); if (random() < 0.25) s.strafe = -s.strafe; }
    const toward = d > want + 4 ? 1 : d < want - 5 ? -1 : 0;
    const mx = nx * toward - ny * s.strafe * 0.8, my = ny * toward + nx * s.strafe * 0.8;
    // 가장자리에 몰리면 가운데 쪽으로.
    const cx = s.x < 18 ? 0.7 : s.x > 82 ? -0.7 : 0, cy = s.y < 20 ? 0.7 : s.y > 80 ? -0.7 : 0;
    s.dir = dirCode(mx + cx, my + cy, 0.2);
    // 컴퓨터도 버튼을 끌어서 조준한다: 솜씨(acc)만큼 정확히, 아니면 16방향 한두 칸 빗나간다.
    const aim = () => { const c = aimCode(nx, ny), r = random(); return r < b.acc ? c : (c + 16 + (r < (1 + b.acc) / 2 ? 1 : -1) * (random() < 0.7 ? 1 : 2)) % 16; };
    if (s.gauge >= ARENA.GAUGE_MAX && o.enter <= 0 && o.inv <= 0 && !w.ult && ultReach(a, d)) { w.ult = true; w.ultA = aim(); }
    if (s.skill <= 0 && d < want + 14 && !w.skill && random() < b.skill) { w.skill = true; w.skillA = aim(); }
    if (s.skill2 <= 0 && d < want + 18 && !w.skill2 && random() < b.skill * 0.8) { w.skill2 = true; w.skill2A = aim(); }
    if (s.cd <= 0 && d < (melee ? 15 : 44) && random() < b.aim) { w.atk = true; w.atkA = aim(); }
    // 내 펫이 거의 쓰러질 것 같고 교체할 수 있으면 가끔 바꾼다.
    if (s.swapCd <= 0 && a.cur < a.hp * 0.2 && random() < 0.02) w.swap = true;
  }

  function input() {
    if (multi) {
      for (const s of S.list) { const q = Q[s.who]; while (S.qi[s.who] < q.length && q[S.qi[s.who]][0] <= S.t) apply(s, q[S.qi[s.who]++]); }
      return;
    }
    while (S.ip < S.inputs.length && S.inputs[S.ip][0] <= S.t) apply(S.me, S.inputs[S.ip++]);
    while (S.ip2 < S.inputs2.length && S.inputs2[S.ip2][0] <= S.t) apply(S.foe, S.inputs2[S.ip2++]);
  }
  function apply(side, x) {
    {
      const [, c, a] = x, w = side.want, code = a == null ? -1 : a;
      if (c === INPUT.AI_ON) { S.ai[side.who] = 1; return; }
      if (c === INPUT.AI_OFF) { S.ai[side.who] = null; side.want = wantNone(); side.dir = 0; return; }
      if (c <= 8 || c >= INPUT.DIR16) side.dir = c;
      else if (c === INPUT.ATK) { w.atk = true; w.atkA = code; }
      else if (c === INPUT.SKILL) { w.skill = true; w.skillA = code; }
      else if (c === INPUT.ULT) { w.ult = true; w.ultA = code; }
      else if (c === INPUT.DODGE) w.dodge = true;
      else if (c === INPUT.SWAP) w.swap = true;
      else if (c === INPUT.SKILL2) { w.skill2 = true; w.skill2A = code; }
      else if (c === INPUT.AIM_EASY) side.aimMode = 1;
      else if (c === INPUT.AIM_AUTO) side.aimMode = 2;
      else if (c === INPUT.AIM_FREE) side.aimMode = 0;
      else if (c === INPUT.AIM_SMART) side.aimMode = 3;
    }
  }
  // 날아가는 공격 · 지진.
  function fly(ev) {
    for (const x of S.shots) {
      x.x += x.vx; x.y += x.vy; x.life--;
      const s = S[x.from];
      if (x.life <= 0 || x.x < 2 || x.x > 98 || x.y < 6 || x.y > 94) { x.dead = true; continue; }
      if (hitMinion(s, x.x, x.y, x.r)) { x.dead = true; ev.push({ e: 'pop', x: x.x, y: x.y, el: x.el, kind: x.kind }); continue; }
      const o = foes(s).find(e => hittable(e) && gap(x, e) <= x.r + ARENA.BODY);
      if (o) { x.dead = true; ev.push({ e: 'pop', x: x.x, y: x.y, el: x.el, kind: x.kind }); damage(s, o, x.power, x.kind, ev, x.extra); }
    }
    S.shots = S.shots.filter(x => !x.dead);
    for (const q of S.quakes) {
      if (q.at > S.t) continue;
      q.dead = true;
      const s = S[q.from];
      const at = q.self ? { x: s.x, y: s.y } : q;
      ev.push({ e: 'boom', x: at.x, y: at.y, r: q.r, el: active(s)?.el || 'earth', kind: q.kind, id: q.id || '' });
      for (const o of foes(s)) if (gap(at, o) <= q.r + ARENA.BODY * 0.5) damage(s, o, q.power, q.kind, ev, q.extra);
    }
    S.quakes = S.quakes.filter(q => !q.dead);
    for (const m of S.mines) {
      const s = S[m.from], o = foes(s).find(e => hittable(e) && gap(m, e) <= 8);
      if (S.t > m.until) { m.dead = true; continue; }
      if (o) { m.dead = true; ev.push({ e: 'boom', x: m.x, y: m.y, r: 9, el: m.el, kind: 'skill2' }); damage(s, o, 2.2, 'skill2', ev, 'stun'); }
    }
    S.mines = S.mines.filter(m => !m.dead);
    // V13.229 굵은 줄기(물대포 · 덩굴 · 번개): 표시가 끝나면 그 순간 쏜 펫에서 조준 방향으로 뻗는다(줄기 밖이면 안 맞는다).
    for (const L of S.lines) {
      if (L.at > S.t) continue;
      L.dead = true;
      const s = S[L.from], K = SK2[L.id];
      if (s.enter > 0 || !(active(s)?.cur > 0)) continue;
      const on = o => { const rx = o.x - L.x, ry = o.y - L.y, along = rx * L.nx + ry * L.ny, side = Math.abs(rx * L.ny - ry * L.nx); return hittable(o) && along >= -ARENA.BODY && along <= L.len + ARENA.BODY && side <= L.w + ARENA.BODY; };
      const all = foes(s), hits = all.filter(on), o = hits[0] || foeOf(s);
      ev.push({ e: 'stream', who: s.who, id: L.id, x: L.x, y: L.y, nx: L.nx, ny: L.ny, len: L.len, w: L.w, el: L.el, hit: hits.length > 0, tx: o.x, ty: o.y });
      for (const h of hits) damage(s, h, K.power, 'skill2', ev, L.id === 'vine' ? 'root' : L.id === 'chain' ? 'zap' : null, L.id === 'jet' ? K.knock : null);
      // V13.232 번개 연쇄: 맞은 펫 옆(CHAIN_RANGE 안)의 다른 상대에게 한 번 튄다(1:1에는 옆 상대가 없다).
      if (L.id === 'chain' && hits.length && multi) {
        const from = hits[0], next = all.filter(e => !hits.includes(e) && hittable(e) && gap(from, e) <= ARENA_N.CHAIN_RANGE).sort((a, b) => gap(from, a) - gap(from, b))[0];
        if (next) { ev.push({ e: 'chainjump', who: s.who, x: from.x, y: from.y, tx: next.x, ty: next.y, to: next.who, el: L.el }); damage(s, next, K.power * ARENA_N.CHAIN_POWER, 'skill2', ev, 'zap', 0, true); }
      }
    }
    S.lines = S.lines.filter(L => !L.dead);
    // V13.229 장판: 바닥에 남아 들어온 상대(꽃잎은 내 펫)에게 효과. 회오리는 앞으로 가며 빨아들인다.
    for (const z of S.zones) {
      if (S.t >= z.until) { z.dead = true; continue; }
      if (z.vx || z.vy) { z.x = clampX(z.x + z.vx); z.y = clampY(z.y + z.vy); }
      const s = S[z.from], K = SK2[z.id], pulse = (z.until - S.t) % K.every === 0;
      if (z.id === 'petal') {
        // 꽃잎 회복장: 내 펫(2:2면 팀원도).
        for (const m of [s, ...mates(s)]) {
          const f = active(m);
          if (pulse && f?.cur > 0 && m.enter <= 0 && gap(z, m) <= z.r + ARENA.BODY * 0.5 && f.cur < f.hp) { f.cur = Math.min(f.hp, f.cur + Math.round(f.hp * K.heal * (active(s)?.s2pow || 1))); ev.push({ e: 'heal', who: m.who, hp: f.cur, max: f.hp, x: m.x, y: m.y }); }
        }
        continue;
      }
      for (const o of foes(s)) {
        if (!hittable(o) || gap(z, o) > z.r + ARENA.BODY * 0.5) continue;
        if (z.id === 'cloud') { if (pulse) { o.poison = Math.max(o.poison, K.poison + 1); o.poisonDmg = Math.max(o.poisonDmg || 0, active(s).atk * K.dot * (active(s).s2pow || 1)); o.lastBy = s.who; } continue; }
        if (z.id === 'tornado') { const dx = z.x - o.x, dy = z.y - o.y, d = Math.sqrt(dx * dx + dy * dy); if (d > 0.5) { const k = Math.min(K.pull, d) / d; o.x = clampX(o.x + dx * k); o.y = clampY(o.y + dy * k); } }
        else { o.slow = Math.max(o.slow, K.slow); if (z.id === 'icefield') o.slide = 6; }
        if (pulse) damage(s, o, K.power, 'skill2', ev, null, 0, true);
      }
    }
    S.zones = S.zones.filter(z => !z.dead);
    // V13.229 분신: 주인 옆을 따라다니며 상대에게 작은 별을 쏜다. 상대 공격에 맞으면 사라진다.
    for (const m of S.minions) {
      const s = S[m.from], K = SK2.clone;
      if (S.t >= m.until || s.enter > 0 || !(active(s)?.cur > 0)) { m.dead = true; ev.push({ e: 'cloneend', who: s.who, x: m.x, y: m.y }); continue; }
      const tx = clampX(s.x - s.fy * 9), ty = clampY(s.y + s.fx * 9), dx = tx - m.x, dy = ty - m.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > 0.3) { const k = Math.min(1.8, d) / d; m.x += dx * k; m.y += dy * k; }
      const o = multi ? foes(s).filter(hittable).sort((a, b) => gap(m, a) - gap(m, b))[0] : hittable(other(s)) ? other(s) : null;
      if (--m.cd <= 0 && o) {
        m.cd = K.every;
        const ax = o.x - m.x, ay = o.y - m.y, l = Math.sqrt(ax * ax + ay * ay) || 1;
        S.shots.push({ from: s.who, x: m.x + ax / l * 3, y: m.y + ay / l * 3, vx: ax / l * K.v, vy: ay / l * K.v, r: K.r, life: K.life, power: K.power, kind: 'skill2', extra: null, el: m.el, id: 'clone' });
        ev.push({ e: 'cloneshot', who: s.who, x: m.x, y: m.y, nx: ax / l, ny: ay / l, el: m.el });
      }
    }
    S.minions = S.minions.filter(m => !m.dead);
  }
  // 상대(other(s)) 분신이 (x, y) 둘레 r 안이면 사라진다.
  function hitMinion(s, x, y, r) {
    const m = S.minions.find(q => tmOf(q.from) !== s.tm && !q.dead && gap(q, { x, y }) <= r + SK2.clone.hitR);
    if (!m) return false;
    m.dead = true; m.until = S.t;
    return true;
  }
  // V13.232 여러 명 판 끝: 난투는 마지막 한 명 · 시간이 다 되면 쓰러뜨린 수 → 남은 체력. 팀전은 한 팀이 다 쓰러지면 · 시간이 다 되면 남은 체력 → 쓰러뜨린 수.
  function finishMulti(ev) {
    const left = s => s.team.reduce((n, f) => n + f.cur / f.hp, 0);
    const teams = [...new Set(S.list.map(s => s.tm))], up = teams.filter(tm => S.list.some(s => s.tm === tm && alive(s)));
    let winner = null;
    if (up.length <= 1) winner = up.length ? (S.ffa ? S.list.find(s => s.tm === up[0]).who : `t${up[0]}`) : 'draw';
    else if (S.t >= S.maxT) {
      const score = tm => { const ss = S.list.filter(s => s.tm === tm); const ko = ss.reduce((n, s) => n + S.ko[s.who], 0), hp = ss.reduce((n, s) => n + left(s), 0); return S.ffa ? [ko, hp] : [hp, ko]; };
      const ranked = up.map(tm => [tm, score(tm)]).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]);
      const [a, b] = ranked;
      winner = Math.abs(a[1][0] - b[1][0]) < 1e-9 && Math.abs(a[1][1] - b[1][1]) < 1e-9 ? 'draw' : S.ffa ? S.list.find(s => s.tm === a[0]).who : `t${a[0]}`;
    }
    if (!winner) return;
    // 등수(난투): 살아남은 사람이 먼저(쓰러뜨린 수 → 남은 체력), 그다음 늦게 쓰러진 사람.
    S.rank = [...S.list].sort((a, b) => (alive(b) - alive(a)) || (alive(a) ? (S.ko[b.who] - S.ko[a.who]) || (left(b) - left(a)) : b.out - a.out) || 0).map(s => s.who);
    S.over = true; S.winner = winner; S.shots = []; S.quakes = []; S.mines = []; S.zones = []; S.lines = []; S.minions = []; ev.push({ e: 'over', winner, rank: S.rank });
  }
  function finish(ev) {
    if (S.over) return;
    if (multi) return finishMulti(ev);
    const meAlive = alive(S.me), foeAlive = alive(S.foe);
    let winner = null;
    if (!foeAlive && meAlive) winner = 'me';
    else if (!meAlive && foeAlive) winner = 'foe';
    else if (!meAlive && !foeAlive) winner = 'draw';
    else if (S.t >= ARENA.MAX_TICKS) {
      const left = s => s.team.reduce((n, f) => n + f.cur / f.hp, 0);
      const a = left(S.me), b = left(S.foe);
      winner = Math.abs(a - b) < 1e-9 ? 'draw' : a > b ? 'me' : 'foe';
    }
    if (winner) { S.over = true; S.winner = winner; S.shots = []; S.quakes = []; S.mines = []; S.zones = []; S.lines = []; S.minions = []; ev.push({ e: 'over', winner }); }
  }
  function step() {
    const ev = [];
    if (S.over) return ev;
    input();
    if (S.freeze > 0) { S.freeze--; if (!S.freeze) ultLand(ev); S.t++; finish(ev); return ev; }
    if (multi) {
      // 먼저 움직이는 사람이 늘 같지 않게 틱마다 순서를 돌린다.
      const n = S.list.length, k = S.t % n, order = [...S.list.slice(k), ...S.list.slice(0, k)];
      for (const s of order) think(s);
      for (const s of order) if (!S.freeze) tickSide(s, ev);
      if (!S.freeze) fly(ev);
      S.t++;
      finish(ev);
      return ev;
    }
    think(S.me);
    think(S.foe);
    tickSide(S.me, ev);
    if (!S.freeze) tickSide(S.foe, ev);
    if (!S.freeze) fly(ev);
    S.t++;
    finish(ev);
    return ev;
  }
  const sideView = s => ({ who: s.who, tm: s.tm, out: s.out, chan: s.chan, cnx: s.cnx, cny: s.cny, bubble: s.bubble, burn: s.burn, root: s.root, slide: s.slide, gale: s.gale, x: s.x, y: s.y, fx: s.fx, fy: s.fy, aimMode: s.aimMode, combo: s.combo, idx: s.idx, gauge: s.gauge, enter: s.enter, stun: s.stun, slow: s.slow, boost: s.boost, shield: s.shield, poison: s.poison, inv: s.inv, dash: s.dash,
    cd: s.cd, skill: s.skill, skill2: s.skill2, power2: s.power2, dodgeCd: s.dodgeCd, swapCd: s.swapCd, team: s.team.map(f => ({ key: f.key, cur: f.cur, hp: f.hp })) });
  return {
    S, step,
    push: x => { S.inputs.push(x); },
    // V13.230 실시간: 상대 쪽 조작 · 되감기(조작 목록은 저장하지 않는다: 확정된 판이 들고 있다) · 상태 요약.
    pushFoe: x => { S.inputs2.push(x); },
    snapshot: () => { const { inputs, inputs2, ...rest } = S; return { s: structuredClone(rest), rs }; },
    restore: snap => { const keep = { inputs: S.inputs, inputs2: S.inputs2 }; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, structuredClone(snap.s), keep); rs = snap.rs; },
    setQueues: (mine = [], theirs = []) => { S.inputs = mine; S.ip = 0; S.inputs2 = theirs; S.ip2 = 0; },
    hash: () => arenaHash(S),
    // V13.232 여러 명: 쪽마다 조작 줄 · 되감기 때 줄 바꾸기 · 아직 안 읽은 조작.
    pushAs: (who, x) => { (multi ? Q[who] : who === 'me' ? S.inputs : S.inputs2)?.push(x); },
    setQueuesAll: map => { for (const s of S.list) { Q[s.who] = map?.[s.who] || []; S.qi[s.who] = 0; } },
    queueAt: who => Q[who],
    view: () => ({ t: S.t, freeze: S.freeze, ...(multi ? Object.fromEntries(S.list.map(s => [s.who, sideView(s)])) : { me: sideView(S.me), foe: sideView(S.foe) }), order: S.list.map(s => s.who), ko: { ...S.ko }, rank: S.rank || null, maxT: S.maxT, shots: S.shots.map(x => ({ x: x.x, y: x.y, r: x.r, el: x.el, kind: x.kind, from: x.from, id: x.id || '', vx: x.vx, vy: x.vy })), quakes: S.quakes.map(q => ({ x: q.self ? S[q.from].x : q.x, y: q.self ? S[q.from].y : q.y, r: q.r, left: q.at - S.t, warn: q.warn || 14, id: q.id || '', from: q.from })),
      zones: S.zones.map(z => ({ n: z.n, id: z.id, x: z.x, y: z.y, r: z.r, left: z.until - S.t, el: z.el, from: z.from })), lines: S.lines.map(L => ({ id: L.id, x: L.x, y: L.y, nx: L.nx, ny: L.ny, len: L.len, w: L.w, left: L.at - S.t, el: L.el, from: L.from })),
      minions: S.minions.map(m => ({ x: m.x, y: m.y, key: m.key, el: m.el, from: m.from, left: m.until - S.t })), mines: S.mines.map(m => ({ x: m.x, y: m.y, from: m.from, el: m.el })), over: S.over, winner: S.winner })
  };
}

// 끝까지 한 번에(서버 · 검사): 결과 { winner, ticks, ults, left, ko, dealt }.
// V13.230 foeInputs: 실시간 친구 대전(상대 쪽도 사람 조작). 방이 끝에 이것으로 다시 돌려 승패를 정한다.
export function runArena({ seed, me, foe, foeLevel, inputs, meAi = null, foeInputs = null }) {
  const A = createArena({ seed, me, foe, foeLevel, meAi, foeHuman: !!foeInputs });
  for (const x of inputs || []) A.push(x);
  for (const x of foeInputs || []) A.pushFoe(x);
  let guard = 0;
  while (!A.S.over && guard++ < ARENA.MAX_TICKS + 2000) A.step();
  const left = s => s.team.filter(f => f.cur > 0).length;
  return { winner: A.S.winner || 'draw', ticks: A.S.t, ults: { ...A.S.ults }, left: { me: left(A.S.me), foe: left(A.S.foe) }, ko: { ...A.S.ko }, dealt: { ...A.S.dealt } };
}

// V13.232 여러 명 판 끝까지 한 번에(방 판정 · 검사 · 밸런스): players(createArena와 같다) · inputs { who: [[틱, 코드, 조준?], …] }.
//   결과 { winner(난투: 사람 who · 팀전: 't0' | 't1' · 'draw'), ticks, rank, ko, dealt, ults, left{ who: 남은 펫 수 }, hp{ who: 남은 체력 비율 합 } }.
export function runArenaN({ seed, players, inputs = {}, maxTicks = ARENA.MAX_TICKS, ffa = false }) {
  const A = createArena({ seed, players, maxTicks, ffa });
  for (const p of players) for (const x of inputs[p.who] || []) A.pushAs(p.who, x);
  let guard = 0;
  while (!A.S.over && guard++ < maxTicks + 2000) A.step();
  const left = Object.fromEntries(A.S.list.map(s => [s.who, s.team.filter(f => f.cur > 0).length]));
  const hp = Object.fromEntries(A.S.list.map(s => [s.who, Math.round(s.team.reduce((n, f) => n + f.cur / f.hp, 0) * 1000) / 1000]));
  return { winner: A.S.winner || 'draw', ticks: A.S.t, rank: A.S.rank || A.S.list.map(s => s.who), ko: { ...A.S.ko }, dealt: { ...A.S.dealt }, ults: { ...A.S.ults }, left, hp, hash: A.hash() };
}

// V13.230 상태 요약(1초마다 방과 폰이 비교): 틱 · 두 쪽 자리(0.1 단위) · 체력 · 지금 펫 · 게이지 · 날아가는 공격 수. 같은 조작이면 어디서나 같다.
export function arenaHash(S) {
  let h = 2166136261 >>> 0;
  const add = n => { h = Math.imul(h ^ (Math.round(n) | 0), 16777619) >>> 0; };
  add(S.t);
  for (const s of S.list || [S.me, S.foe]) { add(s.x * 10); add(s.y * 10); add(s.idx); add(s.gauge * 10); for (const f of s.team) add(f.cur); }
  add(S.shots.length); add(S.zones.length);
  return h;
}
