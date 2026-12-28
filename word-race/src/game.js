// 말랑 워드 레이스 — 순수 게임 엔진 (WebSocket/Cloudflare API 없음 → Node 에서 단위 테스트)
// room.js 는 엔진이 돌려주는 [{to:'host'|'players'|pid, msg, close?}] 를 그대로 보내기만 한다.
// 시계(now)·타이머(setTimer/clearTimer)·난수(random)는 주입 가능.

import {
  SCORE, ITEMS, ITEM_KEYS, ITEM_MAX, ITEM_PER_QUESTION, RECHARGE_STREAK, DEFAULT_TIME,
  TEAM_COLORS, TEAM_NAMES, KINDS, COUNTDOWN_MS, AUTO_NEXT_MS, ANSWER_GRACE_MS, NAME_MAX, TEXT_MAX, CLOSE,
  AUTO_SEC, FINAL_BOOST, CHEER_KINDS, CHEER_PHASES, CHEER_GAP_MS,
} from '../public/shared/protocol.js';
import { gradeKo, gradeEn, norm, meaningsOverlap, firstMask } from './grade.js';
import { normAvatar, FREE_ITEMS } from '../public/shared/catalog.js';
import { TILE, FRESH, STEPPED, planStack, makeRng, roundRng, placeStart, moveTimes, moveOptions, checkMove, resolveRound, reviveCell, isOver, freshTl, countState } from './tile.js';
import { stackBoard } from '../public/shared/hex.js';
import { HEX, LEVEL_IDS, MAP_IDS, fxState, PRACTICE_MS, teamAlive, addPlayer, planHex, createWorld, stepWorld, setInput, stopInput, packPlayers, tlString, aliveCount as hexAlive, elapsedMs as hexMs } from './hexrun.js';

export const MAX_PLAYERS = 60;
export const LOBBY_LEAVE_MS = 45000;   // 로비에서 끊긴 뒤 이 시간 지나면 명단에서 뺌
const LOBBY_FLUSH_MS = 200;            // 로비 방송 묶음 간격 (입장 러시 때 메시지 폭주 방지)

const str = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, max) : '');
const int = (v, lo, hi, def) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

// ───────────────────────── 설정 검증 ─────────────────────────

const DEFAULT_CONFIG = {
  mode: 'solo', teamCount: 2, teamPick: 'auto', kinds: ['mc_en_ko'], order: 'random', count: 20,
  time: { ...DEFAULT_TIME, grammar: 20 }, words: [], pool: [], trivia: [], triviaEvery: 5, boardEvery: 5, auto: false, autoSec: AUTO_SEC.def, finalBoost: true, typo: false,
  grammar: [], grammarMode: 'off', grammarEvery: 3, grammarCount: 10, passageCount: 0, mixOrder: 'mix', style: 'classic', lives: 2, revive: true,
  hexSec: HEX.SEC_DEF, level: 'normal', hexPractice: true, hexRounds: 1, hexMap: 'full', hexFx: false,
  season: 'auto', examDate: '',
};

// 문법 문제 (public/data/grammar.js 의 item + 파트 정보)
const GTYPES = ['choose', 'concept', 'error', 'blank', 'classify', 'ox', 'type'];
function cleanGrammar(list) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (let i = 0; i < list.length && out.length < 1000; i++) {
    const g = list[i];
    if (!g || typeof g !== 'object' || !GTYPES.includes(g.type)) continue;
    const id = str(g.id, 64) || `g${i}`;
    if (seen.has(id)) continue;
    const prompt = str(g.prompt, 400);
    if (!prompt) continue;
    const it = { id, type: g.type, prompt, ask: str(g.ask, 80), explain: str(g.explain, 160), ko: str(g.ko, 400), part: str(g.part, 40), hint: str(g.hint, 120), fix: str(g.fix, 60), cat: g.cat === '지문' ? '지문' : '문법' };
    if (g.type === 'type') {
      it.answerText = str(String(g.answer ?? ''), 60);
      it.accept = Array.isArray(g.accept) ? g.accept.map((x) => str(String(x), 60)).filter(Boolean).slice(0, 5) : [];
      if (!it.answerText) continue;
    } else if (g.type === 'error') {
      if ((prompt.match(/\[\[[^\]]+\]\]/g) || []).length !== 4) continue;
      it.answer = int(g.answer, 0, 3, -1);
      if (it.answer < 0) continue;
    } else {
      if (!Array.isArray(g.choices) || g.choices.length < 2 || g.choices.length > 4) continue;
      it.choices = g.choices.map((c) => str(String(c ?? ''), 80));
      it.answer = Number(g.answer);
      if (it.choices.some((c) => !c) || new Set(it.choices).size !== it.choices.length || !Number.isInteger(it.answer) || it.answer < 0 || it.answer >= it.choices.length) continue;
    }
    seen.add(id);
    out.push(it);
  }
  return out;
}

function cleanWord(w, i) {
  if (!w || typeof w !== 'object') return null;
  const word = str(w.word, 60);
  const meaning = str(w.meaning, 160);
  if (!word || !meaning) return null;
  const grp = str(w.grp, 24);   // 같은 DAY·같은 종류(표제어/파생어) 표시 — 오답 보기 우선순위에만 쓴다
  return { id: str(w.id, 64) || `w${i}`, word, meaning, pos: str(w.pos, 4), pic: str(w.pic, 24), ...(grp ? { grp } : {}) };
}

function cleanList(list, max) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (let i = 0; i < list.length && out.length < max; i++) {
    const w = cleanWord(list[i], i);
    if (w && !seen.has(w.id)) { seen.add(w.id); out.push(w); }
  }
  return out;
}

function cleanTrivia(list) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(list)) return out;
  for (let i = 0; i < list.length && out.length < 500; i++) {
    const t = list[i];
    if (!t || typeof t !== 'object' || !Array.isArray(t.choices) || t.choices.length !== 4) continue;
    const choices = t.choices.map((c) => str(String(c ?? ''), 60));
    const q = str(t.q, 200);
    const answer = Number(t.answer);
    if (!q || choices.some((c) => !c) || new Set(choices).size !== 4 || !Number.isInteger(answer) || answer < 0 || answer > 3) continue;
    const id = str(t.id, 64) || `t${i}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, q, choices, answer, pic: str(t.pic, 24) });
  }
  return out;
}

// 시즌 스킨 (public/shared/season.js): season = off | winter | auto, examDate = 시험 날짜 'YYYY-MM-DD' (없으면 '')
const SEASONS = ['off', 'winter', 'auto'];
export const EXAM_YEAR = { min: 2024, max: 2099 };
/** 'YYYY-MM-DD' 이고 실제 있는 날짜(2월 30일 등 제외), 연도가 2024~2099 이면 그대로, 아니면 '' */
export function cleanExamDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof v === 'string' ? v.trim() : '');
  if (!m) return '';
  const y = +m[1], mo = +m[2], d = +m[3];
  if (y < EXAM_YEAR.min || y > EXAM_YEAR.max) return '';
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

/** 빔이 보낸 setup 을 믿지 않고 깨끗하게 */
export function sanitizeConfig(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const kinds = Array.isArray(c.kinds) ? [...new Set(c.kinds.filter((k) => KINDS.includes(k)))] : [];
  const t = c.time && typeof c.time === 'object' ? c.time : {};
  const style = ['bell', 'race', 'boss', 'tile', 'hexrun'].includes(c.style) ? c.style : 'classic';
  const bell = style === 'bell';
  const solo1 = style !== 'classic';   // 골든벨·카트·보스전은 개인전(보스전은 반 전체 협동)
  return {
    style,
    lives: int(c.lives, 1, 3, 2),
    revive: c.revive !== false,   // 사라지는 땅: 탈락 뒤 부활 (기본 켬)
    hexSec: int(c.hexSec, 30, 300, HEX.SEC_DEF),   // 땅 없애기: 한 판 길이(초)
    level: LEVEL_IDS.includes(c.level) ? c.level : 'normal',   // 땅 없애기: 난이도 easy|normal|hard
    hexMap: c.hexMap === 'mix' || MAP_IDS.includes(c.hexMap) ? c.hexMap : 'full',   // 땅 없애기: 맵 full|donut|isle|mix(판마다 바뀜)
    hexFx: c.hexFx === true,   // 땅 없애기: 아이템·별똥별
    hexPractice: c.hexPractice !== false,   // 땅 없애기: 시작 전 연습 10초
    hexRounds: [1, 3, 5].includes(Math.round(Number(c.hexRounds))) ? Math.round(Number(c.hexRounds)) : 1,   // 땅 없애기: 몇 판 합산
    mode: c.mode === 'team' && (!solo1 || style === 'hexrun') ? 'team' : 'solo',   // 땅 없애기는 팀전 가능
    teamCount: int(c.teamCount, 2, 4, 2),
    teamPick: c.teamPick === 'choose' ? 'choose' : 'auto',
    kinds: kinds.length ? kinds : ['mc_en_ko'],
    order: c.order === 'sequential' ? 'sequential' : 'random',
    count: int(c.count, 0, 500, 20),
    time: { mc: int(t.mc, 5, 120, DEFAULT_TIME.mc), type: int(t.type, 5, 180, DEFAULT_TIME.type), trivia: int(t.trivia, 5, 120, DEFAULT_TIME.trivia), grammar: int(t.grammar, 5, 180, 20) },
    words: cleanList(c.words, 2000),
    pool: cleanList(c.pool, 5000),
    trivia: cleanTrivia(c.trivia),
    triviaEvery: bell ? 0 : int(c.triviaEvery, 0, 100, 5),
    boardEvery: solo1 ? 0 : int(c.boardEvery, 0, 100, 5),   // 카트는 트랙이 곧 순위판
    auto: c.auto === true,
    autoSec: int(c.autoSec, AUTO_SEC.min, AUTO_SEC.max, AUTO_SEC.def),
    finalBoost: style === 'classic' && c.finalBoost !== false,
    typo: c.typo === true,
    grammar: cleanGrammar(c.grammar),
    grammarMode: ['only', 'mix', 'counts'].includes(c.grammarMode) ? c.grammarMode : 'off',
    grammarEvery: int(c.grammarEvery, 1, 20, 3),
    grammarCount: int(c.grammarCount, 0, 300, 10),
    passageCount: int(c.passageCount, 0, 300, 0),
    mixOrder: c.mixOrder === 'block' ? 'block' : 'mix',
    season: SEASONS.includes(c.season) ? c.season : 'auto',
    examDate: cleanExamDate(c.examDate),
  };
}

// ───────────────────────── 문제 만들기 ─────────────────────────

// 교재 범위가 너무 작을 때만 쓰는 비상용 오답 보기
const FALLBACK_WORDS = [
  ['apple', '사과', '명'], ['school', '학교', '명'], ['friend', '친구', '명'], ['water', '물', '명'],
  ['window', '창문', '명'], ['river', '강', '명'], ['run', '달리다', '동'], ['sleep', '자다', '동'],
  ['read', '읽다', '동'], ['sing', '노래하다', '동'], ['open', '열다', '동'], ['happy', '행복한', '형'],
  ['tall', '키가 큰', '형'], ['cold', '추운', '형'], ['quickly', '빨리', '부'], ['often', '자주', '부'],
].map(([word, meaning, pos], i) => ({ id: `fb:${i}`, word, meaning, pos, pic: '' }));

export function shuffle(arr, random = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── 오답 보기: 헷갈리는 것 우선 ──
// 영어 보기(mc_ko_en): 철자가 닮은 단어(앞·뒤 글자 같음, 편집 거리 작음, 길이 비슷) + 같은 품사.
// 한글 보기(mc_en_ko): 같은 품사 + 뜻 길이·끝 글자 비슷 + (조금) 철자가 닮은 단어의 뜻.
// 점수에 난수를 섞어서 매번 같은 보기만 나오지 않게 한다. 후보 정보는 pool 배열마다 한 번만 계산(WeakMap).

const letters = (s) => String(s ?? '').toLowerCase().replace(/[^a-z]/g, '');
const POOL_INDEX = new WeakMap();
function poolIndex(pool) {
  let idx = POOL_INDEX.get(pool);
  if (idx) return idx;
  idx = pool.map((c) => candInfo(c));
  POOL_INDEX.set(pool, idx);
  return idx;
}
function candInfo(c) {
  if (!c || typeof c !== 'object') return null;
  const disp = String(c.meaning ?? '').split(/[,;/]/)[0].replace(/\([^)]*\)|~/g, '').replace(/\s+/g, '');
  return { c, wn: norm(c.word), mn: norm(c.meaning), wl: letters(c.word), ml: disp.length, mlast: disp.slice(-1), pos: c.pos || '', grp: c.grp || '' };
}
const FALLBACK_INDEX = FALLBACK_WORDS.map(candInfo);

function commonPrefix(a, b, max = 6) {
  const n = Math.min(a.length, b.length, max);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return i;
}
function commonSuffix(a, b, max = 6) {
  const n = Math.min(a.length, b.length, max);
  let i = 0;
  while (i < n && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}
/** 편집 거리 (max 넘으면 max+1) */
export function editDistance(a, b, max = 4) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (a === b) return 0;
  let prev = new Array(b.length + 1), cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1));
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev, cur] = [cur, prev];
  }
  return Math.min(prev[b.length], max + 1);
}
/** 철자 닮음 점수 (0 ~ 약 12) */
export function spellingLike(a, b) {
  if (!a || !b) return 0;
  let s = 0;
  const pre = commonPrefix(a, b), suf = commonSuffix(a, b);
  if (pre >= 2) s += pre * 1.2;
  if (suf >= 2) s += suf;
  const short = Math.min(a.length, b.length);
  const ed = editDistance(a, b, 4);
  if (ed <= 4 && ed < short) s += (5 - ed) * 1.1;
  s -= Math.min(6, Math.abs(a.length - b.length)) * 0.5;
  return s;
}

/** 오답 보기 3개: 헷갈리는 것 우선(난수 섞음), 정답과 뜻이 겹치거나 철자 같은 것 제외, 중복 없음 */
export function pickDistractors(w, pool, field, random = Math.random, need = 3) {
  const me = candInfo(w);
  const taken = new Set([field === 'word' ? me.wn : me.mn]);
  const ok = (x) => {
    if (!x || x.c.id === w.id || !x.wn || x.wn === me.wn) return false;
    const key = field === 'word' ? x.wn : x.mn;
    if (!key || taken.has(key)) return false;
    if (meaningsOverlap(x.c.meaning, w.meaning)) return false;
    return true;
  };
  const score = (x) => {
    let s = random() * 3.5;                                  // 매번 조금씩 다르게
    if (me.grp && x.grp === me.grp) s += 3;                  // 파생어 등: 같은 DAY·같은 종류끼리 헷갈리게
    const samePos = me.pos && x.pos === me.pos;
    if (field === 'word') {
      s += spellingLike(me.wl, x.wl);
      if (samePos) s += 1.5;
    } else {
      if (samePos) s += 4;
      else if (me.mlast && x.mlast === me.mlast) s += 1.5;   // 품사 없을 때: 끝 글자(…다/…한)
      s -= Math.min(6, Math.abs(me.ml - x.ml)) * 0.5;        // 뜻 길이 비슷
      s += spellingLike(me.wl, x.wl) * 0.35;                 // 닮은 단어의 뜻도 조금
    }
    return s;
  };
  const idx = poolIndex(pool);
  // 싼 검사(중복·같은 단어)만 먼저 하고 점수순 정렬 → 비싼 meaningsOverlap 은 위에서부터 필요한 만큼만
  const cands = [];
  for (const x of idx) if (x && x.c.id !== w.id && x.wn && x.wn !== me.wn) cands.push({ x, s: score(x) });
  cands.sort((a, b) => b.s - a.s);
  const out = [];
  const take = (x) => {
    if (out.length >= need || !ok(x)) return;
    out.push(field === 'word' ? x.c.word : x.c.meaning);
    taken.add(field === 'word' ? x.wn : x.mn);
  };
  for (const { x } of cands) { if (out.length >= need) break; take(x); }
  if (out.length < need) for (const x of shuffle(FALLBACK_INDEX, random)) take(x);
  return out;
}

function timeFor(kind, time) {
  return kind === 'trivia' ? time.trivia : kind.startsWith('type') ? time.type : time.mc;
}

function wordQuestion(kind, w, pool, config, random) {
  const q = { kind, wordId: w.id, word: w.word, meaning: w.meaning, pos: w.pos || '', pic: w.pic || '', isTrivia: false, timeLimit: timeFor(kind, config.time) };
  if (kind === 'mc_en_ko' || kind === 'mc_ko_en') {
    const field = kind === 'mc_en_ko' ? 'meaning' : 'word';
    const right = w[field];
    const choices = shuffle([right, ...pickDistractors(w, pool, field, random)], random);
    q.prompt = kind === 'mc_en_ko' ? w.word : w.meaning;
    q.choices = choices;
    q.answer = choices.indexOf(right);
    q.answerText = right;
  } else if (kind === 'type_ko') {
    q.prompt = w.word;
    q.answer = null;
    q.answerText = w.meaning;
  } else {
    q.prompt = w.meaning;
    q.answer = null;
    q.answerText = w.word;
    const parts = w.word.split(/\s+/).filter(Boolean).map((p) => p.length);
    q.len = parts.reduce((a, b) => a + b, 0);
    if (parts.length > 1) q.parts = parts; // 여러 단어(구동사)면 칸 나누기용
  }
  return q;
}

function triviaQuestion(t, config, random) {
  const order = shuffle([0, 1, 2, 3], random);
  const choices = order.map((i) => t.choices[i]);
  const answer = order.indexOf(t.answer);
  return {
    kind: 'trivia', triviaId: t.id, prompt: t.q, pos: '', choices, answer, answerText: t.choices[t.answer],
    pic: t.pic || '', isTrivia: true, timeLimit: config.time.trivia,
  };
}

const CIRCLED = ['①', '②', '③', '④'];
function grammarQuestion(g, config, random) {
  const q = {
    kind: 'grammar', gtype: g.type, grammarId: g.id, prompt: g.prompt, ask: g.ask || '', part: g.part || '', cat: g.cat || '문법', explain: g.explain || '', ko: g.ko || '',
    hint: g.hint || '', pos: '', isTrivia: false, timeLimit: config.time.grammar || 20,
  };
  if (g.type === 'type') {
    q.answer = null; q.answerText = g.answerText; q.accept = g.accept || [];
  } else if (g.type === 'error') {
    q.choices = CIRCLED.slice(); q.answer = g.answer; q.answerText = `${CIRCLED[g.answer]}${g.fix ? ' ' + g.fix : ''}`;
  } else if (g.type === 'concept' || g.type === 'blank') {
    // 보기 순서 섞기 (어법 선택·분류·OX 는 순서가 의미 있어서 그대로)
    const order = shuffle(g.choices.map((_, i) => i), random);
    q.choices = order.map((i) => g.choices[i]); q.answer = order.indexOf(g.answer); q.answerText = g.choices[g.answer];
  } else {
    q.choices = g.choices.slice(); q.answer = g.answer; q.answerText = g.choices[g.answer];
  }
  return q;
}

/** 설정 → 문제 순서 (단어 + N문제마다 상식) */
// 카트 레이스: 정답 = 기본 10m + 빠르기 0~4m. 3연속마다 부스트 ×1.5, 하위 1/3 따라잡기 ×1.2, 더블 ×2. 오답은 빙글(0m), 뒤로는 안 감
export const RACE = { base: 10, speed: 4, boostEvery: 3, boostMul: 1.5, catchMul: 1.2, laps: 3, perQ: 14 };
export const raceLap = (n) => Math.max(20, Math.round((n * RACE.perQ) / RACE.laps));   // 다 맞히면 3바퀴쯤

// 반 전체 협동 보스전: 정답 = 공격 100 + 빠르기 0~100. 반 정답률 70% 이상이면 콤보 +1 (공격 ×(1+0.1×콤보), 최대 ×1.5)
// 보스 체력 = 문제수 × 인원 × 150 × 0.6 → 반이 60% 정도 맞히면 쓰러뜨림. 정답률 60% 미만 단어는 보스가 "먹음" (다음 시간 복습)
export const BOSS = { base: 100, speed: 100, comboAcc: .7, comboStep: .1, comboMaxMul: 1.5, hpRate: .6, eatAcc: .6 };
export const bossHpFor = (nQ, nP) => Math.max(1000, Math.ceil((nQ * Math.max(1, nP) * 150 * BOSS.hpRate) / 100) * 100);

// 골든벨: 쉬운 문제 → 어려운 문제 (객관식 → 뜻 쓰기 → 철자)
const BELL_LEVEL = { mc_en_ko: 0, mc_ko_en: 1, trivia: 1, grammar: 2, type_ko: 3, type_en: 4 };
function bellLevel(q) { return q.kind === 'grammar' ? (q.choices ? 2 : 4) : BELL_LEVEL[q.kind] ?? 2; }
export function buildQuestions(config, random = Math.random) {
  const out = buildQuestionsRaw(config, random);
  if (config.style !== 'bell') return out;
  const sorted = out.map((q, i) => [q, i]).sort((x, y) => bellLevel(x[0]) - bellLevel(y[0]) || x[1] - y[1]).map((x) => x[0]);
  sorted.forEach((q, i) => { q.qi = i; });
  return sorted;
}
function buildQuestionsRaw(config, random) {
  if (config.grammarMode === 'counts') return buildMixed(config, random);
  const gm = config.grammarMode || 'off';
  let gList = config.grammar && config.grammar.length && gm !== 'off' ? (config.order === 'random' ? shuffle(config.grammar, random) : config.grammar.slice()) : [];
  if (gm === 'only') {
    // 문법만: 문법 N문제 (+ 상식 끼우기)
    gList = gList.slice(0, config.grammarCount);
    const trivia = config.order === 'random' ? shuffle(config.trivia, random) : config.trivia.slice();
    const out = [];
    let ti = 0;
    gList.forEach((g, i) => {
      out.push(grammarQuestion(g, config, random));
      const k = i + 1;
      if (config.triviaEvery > 0 && k % config.triviaEvery === 0 && k < gList.length && ti < trivia.length) out.push(triviaQuestion(trivia[ti++], config, random));
    });
    out.forEach((q, i) => { q.qi = i; });
    return out;
  }
  let words = config.words.slice();
  if (config.order === 'random') words = shuffle(words, random);
  words = words.slice(0, Math.min(config.count, words.length));
  // 오답 보기 후보 = pool ∪ words
  const pool = config.pool.length ? config.pool.slice() : [];
  const ids = new Set(pool.map((p) => p.id));
  for (const w of config.words) if (!ids.has(w.id)) pool.push(w);
  // 유형 섞기: 고르게 나눈 뒤 셔플
  const kinds = [];
  for (let i = 0; i < words.length; i++) kinds.push(config.kinds[i % config.kinds.length]);
  const kindSeq = config.kinds.length > 1 ? shuffle(kinds, random) : kinds;
  const trivia = config.order === 'random' ? shuffle(config.trivia, random) : config.trivia.slice();
  const out = [];
  let ti = 0, gi = 0;
  words.forEach((w, i) => {
    out.push(wordQuestion(kindSeq[i], w, pool, config, random));
    const k = i + 1;
    // 섞기: 단어 N문제마다 문법 1문제
    if (gm === 'mix' && k % config.grammarEvery === 0 && k < words.length && gi < gList.length) out.push(grammarQuestion(gList[gi++], config, random));
    // 마지막 단어 문제 뒤에는 끼우지 않음 (마지막은 단어로 마무리)
    if (config.triviaEvery > 0 && k % config.triviaEvery === 0 && k < words.length && ti < trivia.length) {
      out.push(triviaQuestion(trivia[ti++], config, random));
    }
  });
  out.forEach((q, i) => { q.qi = i; });
  return out;
}

/** 단어 N + 문법 N + 지문 N 을 고르게 섞기(또는 차례로) + 상식 N문제마다 */
function buildMixed(config, random) {
  const pick = (list, n) => (config.order === 'random' ? shuffle(list, random) : list.slice()).slice(0, n);
  let words = pick(config.words, config.count);
  const pool = config.pool.length ? config.pool.slice() : [];
  const ids = new Set(pool.map((p) => p.id));
  for (const w of config.words) if (!ids.has(w.id)) pool.push(w);
  const kinds = words.map((_, i) => config.kinds[i % config.kinds.length]);
  const kindSeq = config.kinds.length > 1 ? shuffle(kinds, random) : kinds;
  const wq = words.map((w, i) => wordQuestion(kindSeq[i], w, pool, config, random));
  const gq = pick(config.grammar.filter((g) => g.cat !== '지문'), config.grammarCount).map((g) => grammarQuestion(g, config, random));
  const pq = pick(config.grammar.filter((g) => g.cat === '지문'), config.passageCount).map((g) => grammarQuestion(g, config, random));
  let main;
  if (config.mixOrder === 'block') main = [...wq, ...gq, ...pq];
  else {
    // 각 묶음을 0~1 사이에 고르게 놓고 위치 순서로 섞기
    const tagged = [];
    for (const list of [wq, gq, pq]) list.forEach((q, i) => tagged.push({ q, at: (i + 0.5) / list.length + random() * 1e-6 }));
    tagged.sort((a, b) => a.at - b.at);
    main = tagged.map((x) => x.q);
  }
  const trivia = config.order === 'random' ? shuffle(config.trivia, random) : config.trivia.slice();
  const out = [];
  let ti = 0;
  main.forEach((q, i) => {
    out.push(q);
    const k = i + 1;
    if (config.triviaEvery > 0 && k % config.triviaEvery === 0 && k < main.length && ti < trivia.length) out.push(triviaQuestion(trivia[ti++], config, random));
  });
  out.forEach((q, i) => { q.qi = i; });
  return out;
}

/** 공개용 문제 (정답 없음). 마지막 문제면 final:true (+ finalBoost 면 x2:true) */
function publicQuestion(q, total, config) {
  const pq = { qi: q.qi, n: q.qi + 1, total, kind: q.kind, prompt: q.prompt, pos: q.pos || '', endsAt: q.endsAt, timeLimit: q.timeLimit, isTrivia: !!q.isTrivia };
  if (q.qi === total - 1) { pq.final = true; if (config && config.finalBoost) pq.x2 = true; }
  if (q.choices) pq.choices = q.choices;
  if (q.len != null) pq.len = q.len;
  if (q.parts) pq.parts = q.parts;
  if (q.isTrivia && q.pic) pq.pic = q.pic;
  if (q.kind === 'grammar') { pq.gtype = q.gtype; pq.ask = q.ask; pq.part = q.part; pq.cat = q.cat; }
  if (config && (config.style === 'race' || config.style === 'boss' || config.style === 'tile')) pq.style = config.style;
  if (config && config.style === 'bell') { pq.style = 'bell'; pq.level = bellLevel(q); if (q.revive) pq.revive = true; }
  return pq;
}

// ───────────────────────── 이름 ─────────────────────────

const BAD_WORDS = ['시발', '씨발', '씨빨', '시빨', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '븅신', '개새', '개색', '좆', '존나', 'ㅈㄴ', '썅', '니미', '느금', '지랄', 'ㅈㄹ', '꺼져', '미친', '섹스', '야동', '자지', '보지', '닥쳐', '애미', '애비', 'fuck', 'shit', 'bitch', 'sex', 'porn', 'dick', 'pussy'];

export function cleanName(raw) {
  const s = str(raw, 40).replace(/\s+/g, ' ').replace(/[<>]/g, '');
  const name = Array.from(s).slice(0, NAME_MAX).join('').trim();
  if (!name) return { error: '이름을 써 주세요' };
  const flat = s.toLowerCase().replace(/[\s0-9._\-~!@#$%^&*()+=]/g, '');
  if (BAD_WORDS.some((b) => flat.includes(b))) return { error: '고운 이름을 써 주세요 🙂' };
  return { name };
}

// 캐릭터 v2 (catalog.normAvatar). unlocked = 그 학생이 쓸 수 있는 아이템 키 배열 (손님은 FREE_ITEMS)
function cleanAvatar(a, unlocked) {
  return normAvatar(a, new Set(Array.isArray(unlocked) ? unlocked : FREE_ITEMS));
}
const cleanUnlocked = (u) => (Array.isArray(u) ? u.filter((k) => typeof k === 'string').slice(0, 200) : null);

const PID_RE = /^[A-Za-z0-9_-]{8,48}$/;

// ───────────────────────── 엔진 ─────────────────────────

export class Game {
  constructor({ code = '0000', joinUrl = '', now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (h) => clearTimeout(h), random = Math.random, onOutput = () => {} } = {}) {
    Object.assign(this, { code, joinUrl, now, setTimer, clearTimer, random, onOutput });
    this.config = { ...DEFAULT_CONFIG };
    this.configSet = false;
    this.phase = 'lobby';
    this.players = new Map();      // pid → 상태
    this.kicked = new Set();
    this.questions = [];
    this.qi = -1;
    this.paused = false;
    this.pausedRemaining = 0;
    this.answers = new Map();      // pid → {choice|text, ok, at, rem}
    this.used = new Map();         // 개인전 pid / 팀전 'T0' → {item, pid}
    this.hints = new Map();        // 같은 키 → hint 페이로드 (재접속 복구용)
    this.teamItems = [];           // 팀전: 팀별 아이템 주머니
    this.teamStats = [];           // 팀전: 마지막 문제 {correct, of, gain}
    this.lastReveal = null;
    this.podium = [];
    this.leader = null;
    this.countdownEndsAt = 0;
    this.joinSeq = 0;
    this.version = 0;              // 저장할 만한 변화가 생길 때마다 +1
    this._timers = new Map();
    this._out = null;
    this._cheerAt = new Map();     // pid → 마지막 응원 시각 (저장 안 함)
    this.autoEndsAt = 0;           // 자동 다음 예정 시각 (0 = 없음)
    this.reviveNext = false;       // 골든벨: 다음 문제를 패자부활전으로
    this.bellStart = 0;            // 골든벨: 시작할 때 인원
    this.bossHp = 0; this.bossMax = 0; this.combo = 0; this.bossKo = false; this.eaten = [];   // 보스전
    this.earlyEnd = false;         // 교사가 절반 미만에서 끝냄 (포인트 없음)
    this.solved = 0;               // 끝낼 때까지 끝난 문제 수
    this.tile = null;              // 사라지는 땅: { R, seed, hp[], start, round|null }
    this.hex = null;               // 땅 없애기: { w: 세계(src/hexrun.js), idx: Map pid→번호, startAt, pausedAt }
  }

  // ── 출력/타이머 헬퍼 ──
  _capture(fn) {
    if (this._out) { fn(); return []; }
    const out = (this._out = []);
    try { fn(); } finally { this._out = null; }
    return out;
  }
  _emit(to, msg, extra) {
    const item = { to, msg: { ...msg, now: this.now() } };
    if (extra) Object.assign(item, extra);
    this._out.push(item);
  }
  _setTimer(name, ms, fn) {
    this._clearTimer(name);
    const h = this.setTimer(() => {
      if (this._timers.get(name) !== h) return;
      this._timers.delete(name);
      const out = this._capture(fn);
      if (out.length) this.onOutput(out);
    }, Math.max(0, ms));
    this._timers.set(name, h);
  }
  _clearTimer(name) {
    const h = this._timers.get(name);
    if (h !== undefined) { this.clearTimer(h); this._timers.delete(name); }
  }
  dispose() {
    for (const h of this._timers.values()) this.clearTimer(h);
    this._timers.clear();
  }
  hasPhaseTimer() { return this._timers.has('phase'); }

  // ── 자동 진행 (config.auto + autoSec) ──
  autoMs() { return (this.config.autoSec || AUTO_NEXT_MS / 1000) * 1000; }
  /** 정답공개/순위에서 자동 다음 예약 (auto 가 꺼져 있거나 멈춤이면 안 함) */
  _armAuto() {
    if (!this.config.auto || this.paused || !(this.phase === 'reveal' || this.phase === 'board')) { this.autoEndsAt = 0; return; }
    if (this.tileBusy()) { this.autoEndsAt = 0; return; }   // 사라지는 땅: 이동·붕괴가 끝난 뒤에 자동 진행
    const ms = this.autoMs();
    this.autoEndsAt = this.now() + ms;
    this._setTimer('phase', ms, () => { this.autoEndsAt = 0; this._next(); });
  }
  _cancelAuto() {
    if ((this.phase === 'reveal' || this.phase === 'board') && this._timers.has('phase')) this._clearTimer('phase');
    this.autoEndsAt = 0;
  }
  /** 빔: 게임 중 자동 진행 켜기/끄기 {on, sec?} → 빔에 {t:'auto', on, sec, endsAt?} */
  _setAuto(msg) {
    const on = msg.on === true || msg.on === 1;
    if (msg.sec != null) this.config.autoSec = int(msg.sec, AUTO_SEC.min, AUTO_SEC.max, this.config.autoSec || AUTO_SEC.def);
    this.config.auto = on;
    this.version++;
    if (on) this._armAuto(); // 정답공개/순위 중이면 지금부터 autoSec 초 뒤 다음 (다시 누르면 처음부터)
    else this._cancelAuto();
    const m = { t: 'auto', on, sec: this.config.autoSec };
    if (this.autoEndsAt) m.endsAt = this.autoEndsAt;
    this._emit('host', m);
  }

  get isTeam() { return this.config.mode === 'team'; }
  get isBell() { return this.config.style === 'bell'; }
  get isRace() { return this.config.style === 'race'; }
  get isBoss() { return this.config.style === 'boss'; }
  get isTile() { return this.config.style === 'tile'; }
  get isHex() { return this.config.style === 'hexrun'; }
  bossInfo() { return { hp: this.bossHp, max: this.bossMax, combo: this.combo, ko: this.bossKo }; }
  raceInfo() { return { lapLen: raceLap(this.questions.length), laps: RACE.laps }; }
  get q() { return this.questions[this.qi]; }

  // ── 공개 객체 ──
  publicPlayer(p) {
    const o = { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team, online: p.online, score: p.score, rank: p.rank };
    if (this.isBell && this.phase !== 'lobby') { o.lives = p.lives ?? 0; o.out = !!p.out; }
    if (this.isTile && this.phase !== 'lobby') { o.out = !!p.out; o.cell = p.cell ?? null; }
    if (this.isHex && this.phase !== 'lobby') { o.out = !!p.out; o.hi = this.hex?.idx.get(p.pid) ?? -1; }
    return o;
  }
  aliveCount() { let n = 0; for (const p of this.players.values()) if (!p.out) n++; return n; }
  outCount() { let n = 0; for (const p of this.players.values()) if (p.out) n++; return n; }
  /** 골든벨 판: 살아남은 사람 → 늦게 탈락한 사람 → 점수 */
  _cmp(a, b) {
    if (this.isBell && this.phase !== 'lobby') {
      const d = (a.out ? 1 : 0) - (b.out ? 1 : 0) || (b.out ? b.outAt ?? -1 : 0) - (a.out ? a.outAt ?? -1 : 0);
      if (d) return d;
    }
    if (this.isHex && this.phase !== 'lobby' && this.hex?.session?.byTotal) return b.score - a.score || (a.joinedAt - b.joinedAt);   // 여러 판: 버틴 시간 합계(score) 순
    if (this.isHex && this.phase !== 'lobby') {   // 땅 없애기: 살아남은 사람(공동) → 늦게 떨어진 사람 → 같은 시각이면 높은 층에서 떨어진 사람
      const d = (a.out ? 1 : 0) - (b.out ? 1 : 0) || (b.out ? b.outAt ?? -1 : 0) - (a.out ? a.outAt ?? -1 : 0) || (a.out ? (a.outLayer ?? 9) - (b.outLayer ?? 9) : 0);
      if (d) return d;
    }
    if (this.isTile && this.phase !== 'lobby') {   // 사라지는 땅: 살아남은 사람(높은 층) → 늦게 떨어진 사람 → 정답 수 → 점수(빠르기)
      const d = (a.out ? 1 : 0) - (b.out ? 1 : 0) || (b.out ? b.outAt ?? -1 : 0) - (a.out ? a.outAt ?? -1 : 0) || (a.out ? (a.outLayer ?? 9) - (b.outLayer ?? 9) : this._layerOf(a) - this._layerOf(b)) || (b.correct || 0) - (a.correct || 0);
      if (d) return d;
    }
    return b.score - a.score;
  }
  _layerOf(p) { return p.cell != null && this.tile ? stackBoard(this.tile.radii).cells[p.cell].layer : 9; }
  playersList() { return [...this.players.values()].map((p) => this.publicPlayer(p)); }
  onlineCount() { let n = 0; for (const p of this.players.values()) if (p.online) n++; return n; }

  freshItems() { return Object.fromEntries(ITEM_KEYS.map((k) => [k, ITEMS[k].start])); }
  itemsOf(p) {
    if (this.isTeam && p.team != null && this.teamItems[p.team]) return this.teamItems[p.team];
    return p.items;
  }
  useKey(p) { return this.isTeam && p.team != null ? `T${p.team}` : p.pid; }
  teamMembers(t) { return [...this.players.values()].filter((p) => p.team === t); }

  /** 점수 내림차순, 동점 같은 등수 */
  sorted() {
    return [...this.players.values()].sort((a, b) => this._cmp(a, b) || a.joinedAt - b.joinedAt);
  }
  rankAll() {
    let rank = 0, prev = null;
    this.sorted().forEach((p, i) => {
      if (!prev || this._cmp(prev, p) !== 0) rank = i + 1;
      prev = p;
      p.rank = rank;
    });
  }
  ranking(mode = 'question') {
    return this.sorted().map((p) => ({
      ...this.publicPlayer(p),
      delta: mode === 'board' ? p.score - (p.boardScore ?? 0) : p.lastGain || 0,
      prevRank: mode === 'board' ? p.boardRank ?? null : p.prevRank ?? null,
    }));
  }
  teams() {
    if (!this.isTeam) return [];
    const list = [];
    for (let t = 0; t < this.config.teamCount; t++) {
      const mem = this.teamMembers(t);
      const total = mem.reduce((s, p) => s + p.score, 0);
      const best = mem.reduce((m, p) => Math.max(m, p.score), 0);   // 땅 없애기: 팀 기록 = 팀에서 가장 오래 버틴 친구
      list.push({ team: t, name: TEAM_NAMES[t], color: TEAM_COLORS[t], score: this.isHex ? best : mem.length ? Math.round(total / mem.length) : 0, total, members: mem.length, rank: 0 });
    }
    const order = list.slice().sort((a, b) => b.score - a.score || a.team - b.team);
    let rank = 0, prev = null;
    order.forEach((x, i) => { if (x.score !== prev) { rank = i + 1; prev = x.score; } x.rank = rank; });
    return list;
  }
  teamBlock(p, teams = this.teams()) {
    if (!this.isTeam || p.team == null || !teams[p.team]) return undefined;
    const t = teams[p.team];
    const s = this.teamStats[p.team] || { correct: 0, of: t.members, gain: 0 };
    return { rank: t.rank, score: t.score, correct: s.correct, of: s.of, gain: s.gain };
  }
  teamCounts() {
    if (!this.isTeam) return null;
    const c = new Array(this.config.teamCount).fill(0);
    for (const p of this.players.values()) if (p.team != null && p.team < c.length) c[p.team]++;
    return c;
  }

  /** 팀 화면 스냅샷 (같은 팀 폰들이 같은 화면) */
  teamState(t) {
    const members = this.teamMembers(t);
    const inQ = this.phase === 'question';
    const used = inQ ? this.used.get(`T${t}`) : null;
    let answered = 0, of = 0;
    const list = members.map((p) => {
      const a = inQ && this.answers.has(p.pid);
      if (a) answered++;
      if (p.online || a) of++;
      return { pid: p.pid, name: p.name, avatar: p.avatar, answered: a, online: p.online };
    });
    return { qi: this.qi, team: t, members: list, answered, of, items: { ...(this.teamItems[t] || this.freshItems()) }, used: used ? used.item : null };
  }
  _sendTeam(t) {
    if (!this.isTeam || t == null) return;
    const msg = { t: 'team', ...this.teamState(t) };
    for (const p of this.teamMembers(t)) if (p.online) this._emit(p.pid, msg);
  }
  _sendAllTeams() {
    if (!this.isTeam) return;
    for (let t = 0; t < this.config.teamCount; t++) this._sendTeam(t);
  }

  // ── 팀 배정 ──
  smallestTeam(exceptPid) {
    const c = new Array(this.config.teamCount).fill(0);
    for (const p of this.players.values()) if (p.pid !== exceptPid && p.team != null && p.team < c.length) c[p.team]++;
    let best = 0;
    for (let t = 1; t < c.length; t++) if (c[t] < c[best]) best = t;
    return best;
  }
  /** 팀 규칙 맞추기: 개인전이면 팀 없음, 팀전이면 잘못된 팀 정리 (+auto 면 인원 균형) */
  ensureTeams({ assignAll = false } = {}) {
    if (!this.isTeam) { for (const p of this.players.values()) p.team = null; return; }
    const n = this.config.teamCount;
    for (const p of this.players.values()) if (p.team != null && (p.team < 0 || p.team >= n)) p.team = null;
    if (this.config.teamPick === 'auto' || assignAll) {
      for (const p of this.players.values()) if (p.team == null) p.team = this.smallestTeam(p.pid);
    }
    if (this.config.teamPick === 'auto') {
      // 인원 차이가 2 이상이면 큰 팀의 늦게 온 사람을 작은 팀으로
      for (let guard = 0; guard < 100; guard++) {
        const c = this.teamCounts();
        const max = c.indexOf(Math.max(...c)), min = c.indexOf(Math.min(...c));
        if (c[max] - c[min] < 2) break;
        const mover = this.teamMembers(max).sort((a, b) => b.joinedAt - a.joinedAt)[0];
        mover.team = min;
      }
    }
    while (this.teamItems.length < n) this.teamItems.push(this.freshItems());
  }
  shuffleTeams() {
    const list = shuffle([...this.players.values()], this.random);
    list.forEach((p, i) => { p.team = i % this.config.teamCount; });
  }

  // ───────── 입구: 빔 ─────────

  /** 빔 접속/새로고침 → 전체 스냅샷 */
  hello() { return this._capture(() => this._hello()); }
  _hello() {
    const { pool, ...cfg } = this.config;
    const msg = {
      t: 'hello', code: this.code, phase: this.phase, config: { ...cfg, poolCount: pool.length }, configSet: this.configSet,
      players: this.playersList(), joinUrl: this.joinUrl, total: this.questions.length, paused: this.paused,
    };
    if (this.paused && this.phase === 'question') msg.remaining = this.pausedRemaining;
    if (this.phase === 'countdown') msg.countdown = { endsAt: this.countdownEndsAt };
    if (this.phase === 'question' && this.q) {
      msg.question = { ...publicQuestion(this.q, this.questions.length, this.config), answered: this.isBell ? this.answeredCount() : this.answers.size, of: this.isBell ? this.needCount() : this.onlineCount() };
      msg.answeredPids = [...this.answers.keys()];
    }
    if (this.phase !== 'lobby') { msg.ranking = this.ranking(this.phase === 'board' ? 'board' : 'question'); msg.teams = this.teams(); }
    if (this.phase === 'reveal' && this.lastReveal) msg.reveal = this.lastReveal;
    if (this.phase === 'final') { msg.podium = this.podium; if (this.earlyEnd) msg.early = { solved: this.solved, total: this.questions.length }; }
    if (this.isRace && this.phase !== 'lobby') msg.race = this.raceInfo();
    if (this.isTile && this.phase !== 'lobby' && this.tile) msg.tile = this.tileHello();
    if (this.isHex && this.phase !== 'lobby' && this.hex) msg.hex = this.hexState();
    if (this.isBoss && this.phase !== 'lobby') msg.boss = { ...this.bossInfo(), eaten: this.eaten };
    if (this.isBoss && this.phase === 'final') Object.assign(msg.boss, { win: this.bossKo, played: this.qi + 1 });
    if (this.isBell && this.phase !== 'lobby') {
      msg.bell = { max: this.config.lives, alive: this.aliveCount(), start: this.bellStart, reviveNext: this.reviveNext };
      if (this.phase === 'final') msg.bell.winners = this.sorted().filter((p) => !p.out).map((p) => p.pid);
    }
    if (this.autoEndsAt && (this.phase === 'reveal' || this.phase === 'board')) msg.autoEndsAt = this.autoEndsAt;
    this._emit('host', msg);
  }

  host(msg) {
    return this._capture(() => {
      if (!msg || typeof msg !== 'object') return;
      switch (msg.t) {
        case 'setup': return this._setup(msg.config);
        case 'start': return this._start();
        case 'next': return this._next();
        case 'skip': if (this.phase === 'question') this._reveal(); return;
        case 'pause': return this._pause();
        case 'resume': return this._resume();
        case 'kick': return this._kick(msg.pid);
        case 'setTeam': return this._setTeam(msg.pid, msg.team);
        case 'shuffleTeams':
          if (!this.isTeam) return;
          this.shuffleTeams();
          return this._teamsChanged({ type: 'team', pid: null });
        case 'end': if (this.phase !== 'lobby') this._final(true); return;
        case 'restart': return this._restart();
        case 'again': if (this.isHex && this.phase === 'final') { this._restart(); this._start(); } return;   // 한 번 더: 같은 친구들·같은 설정으로 새 판(새 기록)
        case 'hello': return this._hello();
        case 'setAuto': return this._setAuto(msg);
        case 'revive': return this._revive(msg);
        case 'isle': return this._isle(!!msg.on);
        default: return;
      }
    });
  }

  _hostError(text) { this._emit('host', { t: 'error', msg: text }); }

  _setup(raw) {
    if (this.phase !== 'lobby') return this._hostError('게임 중에는 설정을 바꿀 수 없어요');
    const prevTeam = this.isTeam, prevCount = this.config.teamCount;
    this.config = sanitizeConfig(raw);
    this.configSet = true;
    if (this.isTeam && (!prevTeam || prevCount !== this.config.teamCount)) this.teamItems = [];
    this.ensureTeams();
    this.version++;
    const preview = this.config.words.length ? buildQuestions({ ...this.config, order: 'sequential' }, () => 0).length : 0;
    this._emit('host', { t: 'setupOk', total: preview, words: Math.min(this.config.count, this.config.words.length), trivia: this.config.trivia.length });
    this._emit('host', { t: 'players', players: this.playersList() });
    this._lobbyDirty();
  }

  _resetScores() {
    for (const p of this.players.values()) {
      Object.assign(p, { score: 0, streak: 0, bestStreak: 0, items: this.freshItems(), rank: 1, prevRank: null, boardRank: null, boardScore: 0, lastGain: 0, last: null, correct: 0, answered: 0 });
      Object.assign(p, { lives: this.config.lives, out: false, outAt: null, revived: 0, cell: null, run: 0, ticket: false });
    }
    this.tile = null;
    this._clearTimer('hex'); this.hex = null;
    this.reviveNext = false;
    this.bellStart = this.players.size;
    this.bossMax = this.bossHp = this.isBoss ? bossHpFor(this.questions.length, this.players.size) : 0;
    this.combo = 0; this.bossKo = false; this.eaten = [];
    this.earlyEnd = false; this.solved = 0;
    this.teamItems = this.isTeam ? Array.from({ length: this.config.teamCount }, () => this.freshItems()) : [];
    this.teamStats = [];
    this.leader = null;
    this.lastReveal = null;
    this.podium = [];
  }

  _start() {
    if (this.phase !== 'lobby') return this._hostError('이미 시작했어요');
    if (this.isHex) {
      if (!this.configSet) return this._hostError('설정을 먼저 해 주세요');
      if (!this.players.size) return this._hostError('친구가 들어와야 시작할 수 있어요');
      this.questions = [];
    } else {
      if (!this.configSet || !this.config.words.length) return this._hostError('단어를 1개 이상 골라 주세요');
      this.questions = buildQuestions(this.config, this.random);
      if (!this.questions.length) return this._hostError('문제를 만들 수 없어요');
    }
    this._clearTimer('lobby');
    this.ensureTeams({ assignAll: true });
    this._resetScores();
    if (this.isTile) this._tileInit();
    if (this.isHex) this._hexInit();
    this.rankAll();
    for (const p of this.players.values()) { p.boardRank = null; p.boardScore = 0; }   // 첫 중간 순위에는 화살표 없음
    this.qi = -1;
    this.phase = 'countdown';
    this.paused = false;
    this.version++;
    this.countdownEndsAt = this.now() + COUNTDOWN_MS + (this.isHex && this.config.hexPractice !== false ? PRACTICE_MS : 0);   // 땅 없애기: 연습 시간 + 3-2-1
    if (this.isTeam) this._emit('host', { t: 'players', players: this.playersList(), event: { type: 'team', pid: null } });
    const cd = { t: 'countdown', endsAt: this.countdownEndsAt, total: this.questions.length, style: this.config.style };
    if (this.isBell) { cd.lives = this.config.lives; cd.alive = this.aliveCount(); }
    if (this.isRace) cd.race = this.raceInfo();
    if (this.isBoss) cd.boss = this.bossInfo();
    if (this.isTile) cd.tile = this.tileState();
    if (this.isHex) cd.hex = this.hexState();
    this._emit('host', { ...cd, players: this.isBell ? this.playersList() : undefined });
    this._emit('players', cd);
    if (this.isTeam) for (const p of this.players.values()) if (p.online) this._emit(p.pid, { t: 'team', ...this.teamState(p.team) });
    this._setTimer('phase', this.countdownEndsAt - this.now(), () => (this.isHex ? this._hexGo() : this._beginQuestion(0)));
    if (this.isHex && this.hex.w.practice) { this.hex.startAt = this.now(); this._hexSchedule(); }   // 연습 시간에도 틱을 돌려 조이스틱이 움직이게
  }

  _beginQuestion(qi) {
    const q = this.questions[qi];
    if (!q) return this._final();
    if (this.isBell) { q.revive = this.reviveNext && this.outCount() > 0; this.reviveNext = false; }
    this.qi = qi;
    if (this.isTile) this._tileRevivals();
    this.phase = 'question';
    this.paused = false;
    this.autoEndsAt = 0;
    this.answers = new Map();
    this.used = new Map();
    this.hints = new Map();
    q.endsAt = this.now() + q.timeLimit * 1000;
    this.version++;
    const pq = publicQuestion(q, this.questions.length, this.config);
    this._emit('host', { t: 'question', ...pq, answered: 0, of: this.isBell ? this.needCount() : this.onlineCount() });
    this._emit('players', { t: 'question', ...pq });
    this._sendAllTeams();
    this._setTimer('phase', q.endsAt - this.now() + ANSWER_GRACE_MS, () => this._reveal());
  }

  _next() {
    if (this.phase === 'hex') return;
    if (this.isHex && this.phase === 'board') return this._hexNextRound();
    if (this.phase === 'question') return this._reveal();
    if (this.phase === 'reveal') {
      if (this.tileBusy()) return this._tileSkip();   // 사라지는 땅: 이동·붕괴 연출 중이면 한 단계 건너뛰기
      const last = this.qi >= this.questions.length - 1;
      if (last) return this._final();
      if (this.isTile && this.tileOver()) return this._final();
      if (this.isBell && this.bellOver() && !this.reviveNext) return this._final();
      if (this.isBoss && this.bossKo) return this._final();   // 보스 퇴치 → 바로 끝
      const be = this.config.boardEvery;
      if (be > 0 && (this.qi + 1) % be === 0) return this._board();
      return this._beginQuestion(this.qi + 1);
    }
    if (this.phase === 'board') {
      if (this.qi >= this.questions.length - 1) return this._final();
      return this._beginQuestion(this.qi + 1);
    }
  }

  /** 골든벨: 남은 사람이 1명 이하면 끝 (2명 이상으로 시작했을 때) */
  bellOver() {
    const alive = this.aliveCount();
    return alive === 0 || (this.bellStart >= 2 && alive <= 1);
  }

  /** 골든벨: 다음 문제를 패자부활전으로 (탈락한 친구만, 맞히면 목숨 1개로 돌아옴) */
  _revive(msg) {
    if (!this.isBell || !['reveal', 'board'].includes(this.phase)) return this._hostError('문제와 문제 사이에만 열 수 있어요');
    if (this.qi >= this.questions.length - 1) return this._hostError('남은 문제가 없어요');
    if (!this.outCount()) return this._hostError('탈락한 친구가 없어요');
    this.reviveNext = msg.on !== false;
    this.version++;
    this._emit('host', { t: 'revive', on: this.reviveNext, out: this.outCount() });
    for (const p of this.players.values()) if (p.online) this._emit(p.pid, { t: 'revive', on: this.reviveNext, you: !!p.out });
  }

  _pause() {
    if (this.paused) return;
    const m = { t: 'paused', qi: this.qi };
    if (this.phase === 'hex' && this.hex) {
      this._clearTimer('hex');
      this.hex.pausedAt = this.now();
      for (const hp of this.hex.w.players) hp.inp = { x: 0, y: 0 };   // 멈춘 동안 입력은 0 (다시 시작하면 폰이 새로 보냄)
    } else if (this.phase === 'question') {
      this.pausedRemaining = Math.max(0, this.q.endsAt - this.now());
      this._clearTimer('phase');
      m.remaining = this.pausedRemaining;
    } else if ((this.phase === 'reveal' || this.phase === 'board') && this._timers.has('phase')) {
      this._cancelAuto(); // auto 모드의 자동 다음을 멈춤
    } else return;
    this.paused = true;
    this.version++;
    this._emit('host', m);
    this._emit('players', m);
  }

  _resume() {
    if (!this.paused) return;
    this.paused = false;
    this.version++;
    if (this.phase === 'hex' && this.hex) {
      this.hex.startAt += Math.max(0, this.now() - (this.hex.pausedAt || this.now()));   // 멈춘 시간만큼 시작 시각을 뒤로
      const m = { t: 'resumed', qi: this.qi, hex: { startAt: this.hex.startAt } };
      this._emit('host', m);
      this._emit('players', m);
      this._hexSchedule();
      return;
    }
    if (this.phase === 'question') {
      const q = this.q;
      q.endsAt = this.now() + this.pausedRemaining;
      this._setTimer('phase', this.pausedRemaining + ANSWER_GRACE_MS, () => this._reveal());
      const m = { t: 'resumed', qi: this.qi, endsAt: q.endsAt };
      this._emit('host', m);
      this._emit('players', m);
      return;
    }
    this._armAuto();
    const m = { t: 'resumed', qi: this.qi };
    if (this.autoEndsAt) m.autoEndsAt = this.autoEndsAt;
    this._emit('host', m);
    this._emit('players', m);
  }

  _reveal() {
    if (this.phase !== 'question') return;
    this._clearTimer('phase');
    if (this.paused) this._emit('players', { t: 'resumed', qi: this.qi });   // 멈춘 채로 바로 마감해도 폰 '잠깐 멈춤' 풀기
    const q = this.q;
    const limitMs = q.timeLimit * 1000;
    this.phase = 'reveal';
    this.paused = false;
    // 이전 순위 기억
    for (const p of this.players.values()) p.prevRank = p.rank;
    const prevLeader = this.leader;
    const results = [];
    const recharged = new Map();   // 키(pid 또는 T팀) → 충전된 아이템
    let fastest = null, fastestAt = Infinity;
    const dist = q.choices ? [0, 0, 0, 0] : undefined;
    const typed = q.choices ? undefined : [];
    const last = this.qi >= this.questions.length - 1;
    const boost = last && this.config.finalBoost ? FINAL_BOOST : 1;   // 마지막 문제 점수 ×2
    let nOk = 0, nOf = 0;
    // 골든벨: 살아있는 친구가 모두 틀리면 아무도 목숨을 잃지 않음
    const bell = this.isBell;
    const tile = this.isTile;
    const revive = bell && !!q.revive;
    let safe = false;
    if (bell && !revive) {
      let anyOk = false;
      for (const p of this.players.values()) if (!p.out && this.answers.get(p.pid)?.ok) anyOk = true;
      safe = !anyOk;
    }
    const bLost = [], bOut = [], bRevived = [];
    // 보스전: 이번 문제 반 정답률 → 콤보
    const boss = this.isBoss;
    let bossMul = 1, bossAcc = 0;
    if (boss) {
      let of = 0, ok = 0;
      for (const p of this.players.values()) { const a = this.answers.get(p.pid); if (a || p.online) { of++; if (a && a.ok) ok++; } }
      bossAcc = of ? ok / of : 0;
      this.combo = bossAcc >= BOSS.comboAcc ? this.combo + 1 : 0;
      bossMul = Math.min(BOSS.comboMaxMul, 1 + BOSS.comboStep * this.combo);
    }
    // 카트: 문제 전 순위가 하위 1/3 이면 따라잡기 부스트
    const race = this.isRace;
    const nPl = this.players.size;
    const catchFrom = nPl >= 3 ? Math.ceil((nPl * 2) / 3) : Infinity;
    for (const p of this.players.values()) {
      const a = this.answers.get(p.pid);
      const key = this.useKey(p);
      const wasOut = !!p.out;
      let rBoost = false, rPad = false;
      const scoring = tile ? !wasOut : (!bell || (!wasOut && !revive));   // 골든벨·사라지는 땅 탈락자 연습 · 패자부활전은 점수 없음
      const dbl = this.used.get(key)?.item === 'double';
      let gain = 0;
      if (a && dist && a.choice >= 0 && a.choice < 4) dist[a.choice]++;
      if (a && typed) typed.push({ pid: p.pid, text: a.text, ok: a.ok });
      if (a) p.answered = (p.answered || 0) + 1;
      if (tile && wasOut) {   // 탈락자: 연속 정답 → 부활권
        p.run = a && a.ok ? (p.run || 0) + 1 : 0;
        if (this.config.revive && p.run >= TILE.REVIVE_RUN && !p.ticket) { p.ticket = true; p.ticketAt = this.now(); }
      }
      if (a && a.ok && scoring) {
        p.correct = (p.correct || 0) + 1;
        p.streak++;
        if (p.streak > (p.bestStreak || 0)) p.bestStreak = p.streak;
        if (boss) {
          let d = (BOSS.base + BOSS.speed * (Math.min(limitMs, Math.max(0, a.rem)) / limitMs)) * bossMul;
          if (dbl) d *= 2;
          gain = Math.round(d);
        } else if (race) {
          let d = RACE.base + RACE.speed * (Math.min(limitMs, Math.max(0, a.rem)) / limitMs);
          rBoost = p.streak % RACE.boostEvery === 0;
          rPad = p.rank > catchFrom;
          if (rBoost) d *= RACE.boostMul;
          if (rPad) d *= RACE.catchMul;
          if (dbl) d *= 2;
          gain = Math.round(d);
        } else {
          gain = SCORE.base + SCORE.speed * (Math.min(limitMs, Math.max(0, a.rem)) / limitMs);
          if (p.streak >= SCORE.streakFrom) gain += SCORE.streakBonus;
          if (dbl) gain *= 2;
          gain = Math.round(gain * boost);
        }
        if (a.at < fastestAt) { fastestAt = a.at; fastest = p.pid; }
        if (p.streak % RECHARGE_STREAK === 0) {
          const bag = this.itemsOf(p);
          const can = ITEM_KEYS.filter((k) => bag[k] < ITEM_MAX);
          if (can.length) {
            const pick = can[Math.floor(this.random() * can.length)];
            bag[pick]++;
            if (!recharged.has(key)) recharged.set(key, pick);
          }
        }
      } else if (scoring) {
        p.streak = 0;
      }
      p.score += gain;
      p.lastGain = gain;
      if (a || p.online) { nOf++; if (a && a.ok) nOk++; }
      const r = { pid: p.pid, ok: !!(a && a.ok), gain, streak: p.streak, double: dbl, answered: !!a };
      if (bell) {
        let lost = false, revived = false;
        if (revive) {
          if (wasOut && a && a.ok) { p.out = false; p.lives = 1; p.outAt = null; p.revived = (p.revived || 0) + 1; revived = true; bRevived.push(p.pid); }
        } else if (!wasOut && !safe && !(a && a.ok) && (a || p.online)) {
          // 틀리거나 안 낸 사람 목숨 -1 (끊긴 사람은 봐줌)
          p.lives = Math.max(0, (p.lives ?? 1) - 1);
          lost = true;
          bLost.push(p.pid);
          if (p.lives === 0) { p.out = true; p.outAt = q.qi; bOut.push(p.pid); }
        }
        Object.assign(r, { lives: p.lives, out: !!p.out, lost, revived, practice: wasOut && !revive, sitOut: revive && !wasOut });
      }
      if (race) r.race = { d: gain, boost: rBoost, pad: rPad, spin: !!(a && !a.ok), idle: !a && p.online };
      results.push(r);
    }
    if (tile) this._tileBegin(q);
    this.rankAll();
    const ranking = this.ranking('question');
    const teams = this.teams();
    if (this.isTeam) {
      this.teamStats = teams.map((t) => {
        const mem = this.teamMembers(t.team);
        const correct = mem.filter((p) => this.answers.get(p.pid)?.ok).length;
        const gainSum = mem.reduce((s, p) => s + p.lastGain, 0);
        return { correct, of: mem.length, gain: mem.length ? Math.round(gainSum / mem.length) : 0 };
      });
    }
    q.stat = { ok: nOk, of: nOf };   // 문제별 정답 수 (게임 기록 · 결과 카드용, 스냅샷에 같이 저장)
    const top = ranking[0];
    this.leader = top && top.score > 0 ? top.pid : null;
    const reveal = {
      qi: q.qi, kind: q.kind, prompt: q.prompt, answer: q.answer ?? null, answerText: q.answerText, results, ranking, teams,
      leader: this.leader, prevLeader, fastest, last,
    };
    if (dist) reveal.dist = dist;
    if (boost > 1) reveal.x2 = true;
    if (q.kind === 'grammar') { reveal.explain = q.explain; reveal.ko = q.ko; reveal.gtype = q.gtype; reveal.part = q.part; reveal.cat = q.cat; }
    if (typed) reveal.typed = typed;
    if (q.pic && !q.isTrivia) reveal.pic = q.pic;
    if (q.kind !== 'trivia') { reveal.word = q.word; reveal.meaning = q.meaning; }
    if (race) reveal.race = { ...this.raceInfo(), leader: ranking[0] ? ranking[0].score : 0 };
    if (tile) reveal.tile = this.tileRound();
    if (boss) {
      const dmg = results.reduce((t, r) => t + r.gain, 0);
      const wasKo = this.bossKo;
      this.bossHp = Math.max(0, this.bossHp - dmg);
      if (this.bossHp === 0) this.bossKo = true;
      let ate = null;
      if (bossAcc < BOSS.eatAcc && q.kind !== 'trivia' && q.word && !this.eaten.some((e) => e.word === q.word)) {
        ate = { id: q.wordId || null, word: q.word, meaning: q.meaning };
        this.eaten.push(ate);
      }
      const hits = results.filter((r) => r.gain > 0).map((r) => ({ pid: r.pid, dmg: r.gain }));
      reveal.boss = { ...this.bossInfo(), dmg, acc: Math.round(bossAcc * 100), mul: bossMul, hits, mvp: fastest, ate, newKo: this.bossKo && !wasKo, over: this.bossKo || last };
    }
    if (bell) {
      reveal.bell = {
        alive: this.aliveCount(), start: this.bellStart, lives: this.config.lives, lost: bLost, out: bOut, revived: bRevived,
        safe, revive, over: last || this.bellOver(),
      };
    }
    this.lastReveal = reveal;
    this.version++;
    if (!tile) this._armAuto();
    const hostReveal = { t: 'reveal', ...reveal };
    if (this.autoEndsAt) hostReveal.autoEndsAt = this.autoEndsAt;
    this._emit('host', hostReveal);
    const of = this.players.size;
    let ri = 0;
    for (const p of this.players.values()) {
      const r = results[ri++];
      const res = {
        t: 'result', qi: q.qi, total: this.questions.length, ok: r.ok, gain: r.gain, score: p.score, rank: p.rank, of, streak: p.streak, answerText: q.answerText,
        items: { ...this.itemsOf(p) }, answered: r.answered, double: r.double, last,
      };
      if (q.kind === 'grammar') res.explain = q.explain;
      if (boss) {
        const b = reveal.boss;
        res.boss = { dmg: r.gain, total: p.score, hp: b.hp, max: b.max, combo: b.combo, mul: b.mul, acc: b.acc, ko: b.ko, newKo: b.newKo, mvp: b.mvp === p.pid, ate: b.ate, over: b.over, classDmg: b.dmg };
      }
      if (race) {
        // 바로 앞 친구(나보다 멀리 간 가장 가까운 친구)와 거리
        let ahead = null;
        for (const o of ranking) if (o.score > p.score && (!ahead || o.score < ahead.score)) ahead = o;
        res.race = { ...r.race, dist: p.score, ...this.raceInfo(), leader: reveal.race.leader, toBoost: RACE.boostEvery - (p.streak % RACE.boostEvery), ahead: ahead ? { name: ahead.name, gap: ahead.score - p.score } : null };
      }
      if (tile) res.tile = this.tilePlayerBlock(p);
      if (bell) res.bell = { lives: r.lives, max: this.config.lives, out: r.out, lost: r.lost, revived: r.revived, practice: r.practice, sitOut: r.sitOut, safe, revive, alive: reveal.bell.alive, over: reveal.bell.over };
      const rc = recharged.get(this.useKey(p));
      if (rc) res.recharged = rc;
      const tb = this.teamBlock(p, teams);
      if (tb) res.team = tb;
      p.last = res;
      if (p.online) this._emit(p.pid, res);
    }
    if (tile) this._tileSchedule();
  }

  _board() {
    this.phase = 'board';
    this.paused = false;
    const ranking = this.ranking('board');
    const teams = this.teams();
    for (const p of this.players.values()) { p.boardRank = p.rank; p.boardScore = p.score; }
    this.version++;
    this._armAuto();
    const hb = { t: 'board', ranking, teams, qi: this.qi, total: this.questions.length };
    if (this.autoEndsAt) hb.autoEndsAt = this.autoEndsAt;
    this._emit('host', hb);
    const of = this.players.size;
    for (const p of this.players.values()) {
      const m = { t: 'board', rank: p.rank, of, score: p.score };
      const tb = this.teamBlock(p, teams);
      if (tb) m.team = tb;
      p.last = m;
      if (p.online) this._emit(p.pid, m);
    }
  }

  /** 끝난 문제 수 (지금 풀고 있는 문제는 빼고 센다) */
  solvedCount() {
    if (this.isHex) return this.phase === 'final' ? this.solved || 0 : Math.floor(this.hexElapsedMs() / 1000);   // 땅 없애기: 지나간 초
    if (this.phase === 'final') return this.solved || 0;
    if (this.phase === 'question') return Math.max(0, this.qi);
    return Math.max(0, this.qi + 1);
  }

  /** 교사가 직접 끝낼 때: 푼 문제가 전체의 절반 미만이면 중간 종료 (보스 퇴치·골든벨 종료 상태는 정상 종료) */
  isEarlyEnd() {
    if (this.isHex) { const h = this.hex; return !!h && !(h.w.over && !h.session?.between) && this.hexDoneMs() * 2 < this.hexTotalSec() * 1000; }   // 땅 없애기: 전체 예정 시간(판 수 × 판 길이)의 절반 미만에서 끝냄
    if (this.isBoss && this.bossKo) return false;
    if (this.isBell && this.phase !== 'question' && this.bellOver()) return false;
    if (this.isTile && this.phase !== 'question' && this.tileOver()) return false;
    const total = this.questions.length;
    return total > 0 && this.solvedCount() * 2 < total;
  }

  _final(byTeacher = false) {
    this.earlyEnd = byTeacher && this.phase !== 'final' && this.isEarlyEnd();
    this.solved = this.phase === 'final' ? this.solved : this.solvedCount();
    this._clearTimer('phase'); this._clearTimer('tile'); this._clearTimer('hex');
    if (this.isHex && this.hex) { if (this.hex.session?.rounds > 1) { this.hex.session.byTotal = true; this._hexAddTotals(); } this._hexSettle(); }
    this.autoEndsAt = 0;
    this.phase = 'final';
    this.paused = false;
    this.rankAll();
    const sorted = this.sorted();
    this.podium = sorted.slice(0, 3).map((p) => p.pid);
    const ranking = this.ranking('question');
    const teams = this.teams();
    this.version++;
    const hf = { t: 'final', ranking, teams, podium: this.podium };
    if (this.earlyEnd) hf.early = this._earlyInfo();
    const hexEnd = this.isHex && this.hex ? { winners: (this.isTeam ? sorted.filter((p) => teams[p.team]?.rank === 1) : this.hex.session?.rounds > 1 ? sorted.filter((p) => p.rank === 1) : sorted.filter((p) => !p.out)).map((p) => p.pid), round: this.hex.session?.round || 1, rounds: this.hex.session?.rounds || 1, totals: this.hex.session?.totals || {}, ms: hexMs(this.hex.w), durMs: this.hex.w.durMs, start: this.hex.w.start, radii: this.hex.w.radii, tl: tlString(this.hex.w), pl: packPlayers(this.hex.w), over: this.hex.w.over } : null;
    if (hexEnd) hf.hex = hexEnd;
    const winners = this.isBell ? sorted.filter((p) => !p.out).map((p) => p.pid) : null;
    if (winners) hf.bell = { winners, start: this.bellStart };
    if (this.isRace) hf.race = this.raceInfo();
    const bossEnd = this.isBoss ? { ...this.bossInfo(), win: this.bossKo, eaten: this.eaten, played: this.qi + 1 } : null;
    if (bossEnd) hf.boss = bossEnd;
    const tileEnd = this.isTile && this.tile ? { winners: sorted.filter((p) => !p.out).map((p) => p.pid), rounds: this.qi + 1, start: this.tile.start, tl: this.tile.tl, layers: this.tile.radii, pos: this.tilePos() } : null;
    if (tileEnd) hf.tile = tileEnd;
    this._emit('host', hf);
    const of = this.players.size;
    for (const p of this.players.values()) {
      const m = { t: 'final', rank: p.rank, of, score: p.score, podium: this.podium.includes(p.pid) };
      if (this.earlyEnd) m.early = this._earlyInfo();
      if (hexEnd) m.hex = { win: hexEnd.winners.includes(p.pid), round: hexEnd.round, rounds: hexEnd.rounds, totalMs: hexEnd.totals[p.pid] ?? null, winners: hexEnd.winners.length, start: hexEnd.start, lastedMs: p.out ? Math.max(0, p.outAt ?? 0) : hexEnd.ms, durMs: hexEnd.durMs };
      if (this.isRace) m.race = { ...this.raceInfo(), dist: p.score };
      if (tileEnd) m.tile = { win: !p.out, winners: tileEnd.winners.length, lasted: p.out ? Math.max(0, p.outAt ?? 0) : this.qi + 1, total: this.qi + 1, start: tileEnd.start };
      if (bossEnd) m.boss = { win: bossEnd.win, hp: bossEnd.hp, max: bossEnd.max, dmg: p.score, eaten: bossEnd.eaten };
      if (winners) m.bell = { win: !p.out, winners: winners.length, lives: p.lives ?? 0, lasted: p.out ? Math.max(0, p.outAt ?? 0) : this.qi + 1, total: this.qi + 1 };   // lasted: 버틴 문제 수
      const tb = this.teamBlock(p, teams);
      if (tb) m.team = tb;
      p.last = m;
      if (p.online) this._emit(p.pid, m);
    }
  }

  _restart() {
    this._clearTimer('phase'); this._clearTimer('tile'); this._clearTimer('hex');
    this.autoEndsAt = 0;
    // 끊긴 학생은 명단에서 정리 (다시 오면 같은 pid 로 새로 들어옴)
    for (const p of [...this.players.values()]) {
      if (!p.online) { this._clearTimer(`leave:${p.pid}`); this.players.delete(p.pid); }
    }
    this.phase = 'lobby';
    this.paused = false;
    this.questions = [];
    this.qi = -1;
    this.answers = new Map();
    this.used = new Map();
    this.hints = new Map();
    this.ensureTeams();
    this._resetScores();
    this.version++;
    this._hello();
    for (const p of this.players.values()) if (p.online) this._emit(p.pid, this._welcome(p));
  }

  _kick(pid) {
    const p = this.players.get(pid);
    if (!p) return;
    this.players.delete(pid);
    this.kicked.add(pid);
    this._clearTimer(`leave:${pid}`);
    this.answers.delete(pid);
    if (this.isHex && this.hex) { const i = this.hex.idx.get(pid); const hp = i != null ? this.hex.w.players[i] : null; if (hp && hp.mode !== 'out') { hp.mode = 'out'; hp.outAt = hexMs(this.hex.w); hp.outLayer = hp.layer; } }
    if (this.isTile && this.tile?.round) { delete this.tile.round.sel[pid]; delete this.tile.round.movers[pid]; }
    this.version++;
    this._emit(pid, { t: 'kicked' }, { close: CLOSE.KICKED });
    this._emit('host', { t: 'players', players: this.playersList(), event: { type: 'kick', pid } });
    this._lobbyDirty();
    if (this.phase === 'question') { this._sendTeam(p.team); this._checkAllAnswered(); }
  }

  _setTeam(pid, team) {
    const p = this.players.get(pid);
    const t = Number(team);
    if (!p || !this.isTeam || !Number.isInteger(t) || t < 0 || t >= this.config.teamCount) return;
    if (p.team === t) return;
    p.team = t;
    this._teamsChanged({ type: 'team', pid });
  }

  _teamsChanged(event) {
    this.version++;
    this._emit('host', { t: 'players', players: this.playersList(), event });
    this._lobbyDirty();
    if (this.phase === 'question') this._sendAllTeams();
  }

  // ───────── 입구: 학생 ─────────

  /** join → {pid, out} 또는 {error, close?, out:[]} */
  join(msg) {
    let result = null;
    const out = this._capture(() => { result = this._join(msg || {}); });
    return { ...result, out };
  }

  _join(msg) {
    let pid = typeof msg.pid === 'string' && PID_RE.test(msg.pid) ? msg.pid : null;
    if (pid && this.kicked.has(pid)) return { error: '선생님이 내보냈어요', close: CLOSE.KICKED };
    let p = pid ? this.players.get(pid) : null;
    if (p) {
      // 재접속: 점수/아이템 유지. 로비에서는 이름/캐릭터 바꾸기 허용
      if (this.phase === 'lobby') {
        if (msg.name != null) {
          const n = cleanName(msg.name);
          if (n.error) return { error: n.error };
          p.name = this.uniqueName(n.name, p.pid);
        }
        const un = cleanUnlocked(msg.unlocked);
        if (un) p.unlocked = un;
        if (msg.avatar) p.avatar = cleanAvatar(msg.avatar, p.unlocked);
        if (this.isTeam && this.config.teamPick === 'choose' && msg.team != null) this._pick(p, msg.team);
      }
      const wasOnline = p.online;
      p.online = true;
      this._clearTimer(`leave:${p.pid}`);
      this.version++;
      this._emit(p.pid, this._welcome(p));
      this._emit('host', { t: 'players', players: this.playersList(), event: { type: wasOnline ? 'join' : 'online', pid: p.pid } });
    } else {
      if (this.players.size >= MAX_PLAYERS) return { error: '방이 꽉 찼어요' };
      const n = cleanName(msg.name);
      if (n.error) return { error: n.error };
      if (!pid) pid = this.newPid();
      p = {
        pid, name: this.uniqueName(n.name, pid), avatar: null, unlocked: cleanUnlocked(msg.unlocked) || [...FREE_ITEMS], team: null, online: true,
        score: 0, streak: 0, bestStreak: 0, items: this.freshItems(), rank: 1, prevRank: null, boardRank: null, boardScore: 0, lastGain: 0,
        joinedAt: ++this.joinSeq, last: null, correct: 0, answered: 0, sid: typeof msg.sid === 'string' ? msg.sid : null,
      };
      p.avatar = cleanAvatar(msg.avatar, p.unlocked);
      this.players.set(pid, p);
      if (this.isTeam) {
        const want = Number(msg.team);
        const choose = this.phase === 'lobby' && this.config.teamPick === 'choose';
        if (choose && Number.isInteger(want) && want >= 0 && want < this.config.teamCount) p.team = want;
        else if (!choose) p.team = this.smallestTeam(pid);
        if (this.phase === 'lobby') this.ensureTeams();
      }
      if (this.phase !== 'lobby') {
        if (this.isBell) Object.assign(p, { lives: 0, out: true, outAt: -1, revived: 0 });   // 늦게 온 친구는 관객석부터
        if (this.isHex && !this._hexAddLate(p)) Object.assign(p, { out: true, outAt: -1 });   // 땅 없애기: 연습 중·출발 20초 안에 온 친구는 선수로, 그 뒤엔 구경만
        if (this.isTile) Object.assign(p, { out: true, outAt: -1, revived: 0, cell: null, run: 0, ticket: false });   // 사라지는 땅도 관객석부터 (부활 켜면 연속 정답으로 합류)
        this.rankAll();
        if (p.boardRank == null) p.boardRank = p.rank;
      }
      this.version++;
      this._emit(pid, this._welcome(p));
      this._emit('host', { t: 'players', players: this.playersList(), event: { type: 'join', pid } });
    }
    this._lobbyDirty();
    if (this.phase === 'question') this._sendTeam(p.team);
    return { pid: p.pid };
  }

  newPid() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    let s = '';
    for (let i = 0; i < 16; i++) s += abc[Math.floor(this.random() * abc.length)];
    return this.players.has(s) ? this.newPid() : s;
  }

  uniqueName(name, pid) {
    const taken = new Set([...this.players.values()].filter((p) => p.pid !== pid).map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; i < 1000; i++) {
      const cand = name + i;
      if (!taken.has(cand.toLowerCase())) return cand;
    }
    return name + Math.floor(this.random() * 1e6);
  }

  _welcome(p) {
    const m = {
      t: 'welcome', pid: p.pid, code: this.code, isle: !!this.isle, phase: this.phase, mode: this.config.mode, teamPick: this.config.teamPick, teamCount: this.config.teamCount,
      you: this.publicPlayer(p), items: { ...this.itemsOf(p) }, paused: this.paused, total: this.questions.length,
      style: this.config.style, season: this.config.season, examDate: this.config.examDate,
    };
    if (this.isRace && this.phase !== 'lobby') {
      let leader = 0; for (const o of this.players.values()) leader = Math.max(leader, o.score);
      m.race = { ...this.raceInfo(), dist: p.score, leader, rank: p.rank, toBoost: RACE.boostEvery - (p.streak % RACE.boostEvery) };
    }
    if (this.isBoss && this.phase !== 'lobby') m.boss = { ...this.bossInfo(), dmg: p.score };
    if (this.isTile && this.phase !== 'lobby' && this.tile) m.tile = this.tilePlayerBlock(p);
    if (this.isHex && this.phase !== 'lobby' && this.hex) m.hex = this.hexPlayerBlock(p);
    if (this.isBell) { m.bell = { max: this.config.lives, alive: this.aliveCount(), start: this.bellStart, reviveNext: this.reviveNext }; }
    if (this.paused && this.phase === 'question') m.remaining = this.pausedRemaining;
    if (this.isTeam) {
      m.team = p.team;
      m.teams = this.teamCounts();
      if (p.team != null) m.teamState = this.teamState(p.team);
    }
    if (this.phase === 'countdown') m.countdown = { endsAt: this.countdownEndsAt };
    if (this.phase === 'question' && this.q) {
      m.question = publicQuestion(this.q, this.questions.length, this.config);
      if (this.answers.has(p.pid)) m.myAnswer = true;
      const h = this.hints.get(this.useKey(p));
      if (h) m.hint = h;
    }
    if (this.phase === 'reveal' && p.last && p.last.t === 'result' && p.last.qi === this.qi) m.result = p.last;
    if (this.phase === 'board' && p.last && p.last.t === 'board') m.board = p.last;
    if (this.phase === 'final' && p.last && p.last.t === 'final') m.final = p.last;
    return m;
  }

  /** 소켓 끊김 */
  offline(pid) {
    return this._capture(() => {
      const p = this.players.get(pid);
      if (!p || !p.online) return;
      p.online = false;
      this.version++;
      if (this.isHex && this.hex) { const i = this.hex.idx.get(pid); if (i != null) stopInput(this.hex.w, i); }   // 끊긴 학생은 제자리
      this._emit('host', { t: 'players', players: this.playersList(), event: { type: 'offline', pid } });
      if (this.phase === 'lobby') {
        this._setTimer(`leave:${pid}`, LOBBY_LEAVE_MS, () => {
          const q = this.players.get(pid);
          if (!q || q.online || this.phase !== 'lobby') return;
          this.players.delete(pid);
          this.version++;
          this._emit('host', { t: 'players', players: this.playersList(), event: { type: 'leave', pid } });
          this._lobbyDirty();
        });
      }
      if (this.phase === 'question') { this._sendTeam(p.team); this._checkAllAnswered(); }
    });
  }

  /** 방 잠들기: 모두 오프라인 처리 (출력 없음, 로비 명단 유지) */
  sleepAll() {
    for (const p of this.players.values()) { p.online = false; this._clearTimer(`leave:${p.pid}`); }
    this._clearTimer('lobby');
    this.version++;
  }

  player(pid, msg) {
    return this._capture(() => {
      const p = this.players.get(pid);
      if (!p || !msg || typeof msg !== 'object') return;
      switch (msg.t) {
        case 'answer': return this._answer(p, msg);
        case 'item': return this._item(p, msg);
        case 'move': return this._tileMove(p, msg);
        case 'in': return this._hexIn(p, msg);
        case 'cheer': return this._cheer(p, msg);
        case 'lv': return this._lobbyMove(p, msg);
        case 'pickTeam':
          if (this.phase !== 'lobby' || !this.isTeam || this.config.teamPick !== 'choose') return this._err(p, '지금은 팀을 고를 수 없어요');
          if (this._pick(p, msg.team)) this._teamsChanged({ type: 'team', pid: p.pid });
          return;
        default: return;
      }
    });
  }

  _err(p, text) { this._emit(p.pid, { t: 'error', msg: text }); }

  /** 섬 대기실이 빔에 떠 있는지 (빔이 알려 줌). 켜져 있을 때만 폰에 조이스틱이 보인다 */
  _isle(on) {
    if (this.isle === on) return;
    this.isle = on;
    this._lobbyDirty();
  }

  /** 섬 대기실 조이스틱 (저장 안 함): 서버는 계산하지 않고 빔에 그대로 건네준다. x·y = -100~100, j = 점프 번호 */
  _lobbyMove(p, msg) {
    if (this.phase !== 'lobby' || !this.isle) return;
    const v = (n) => { n = Math.round(Number(n)); return Number.isFinite(n) ? Math.max(-100, Math.min(100, n)) : 0; };
    this._emit('host', { t: 'lv', pid: p.pid, x: v(msg.x), y: v(msg.y), j: (Number(msg.j) || 0) & 255 });
  }

  /** 응원 (저장 안 함): 정해진 단계에서만, 한 사람 1초에 1번. 넘치면 조용히 버림 */
  _cheer(p, msg) {
    const hexLive = this.isHex && this.phase === 'hex' && p.out;   // 땅 없애기: 탈락한 친구가 구경하며 응원
    if (!CHEER_KINDS.includes(msg.kind) || !(CHEER_PHASES.includes(this.phase) || hexLive)) return;
    const now = this.now();
    if (now - (this._cheerAt.get(p.pid) || 0) < CHEER_GAP_MS) return;
    this._cheerAt.set(p.pid, now);
    if (this._cheerAt.size > MAX_PLAYERS * 3) this._cheerAt.clear();
    const m = { t: 'cheer', pid: p.pid, kind: msg.kind };
    if (hexLive) {   // 응원할 친구(살아 있는 사람)를 같이 보냄: 그 머리 위에 이모티콘
      const i = this.hex?.idx.get(String(msg.to || ''));
      const hp = i != null ? this.hex.w.players[i] : null;
      if (!hp || hp.mode === 'out') return;
      m.to = hp.pid; m.i = hp.i;
      this._emit('players', m);
    }
    this._emit('host', m);
  }

  _pick(p, team) {
    const t = Number(team);
    if (!Number.isInteger(t) || t < 0 || t >= this.config.teamCount || p.team === t) return false;
    p.team = t;
    return true;
  }

  _answer(p, msg) {
    const qi = Number(msg.qi);
    if (this.phase !== 'question' || qi !== this.qi) {
      if (qi === this.qi && this.phase === 'reveal') return this._err(p, '시간이 지났어요');
      return; // 옛날 문제 답(재전송 등)은 조용히 무시
    }
    if (this.answers.has(p.pid)) return this._emit(p.pid, { t: 'accepted', qi }); // 중복: 다시 확인만
    const now = this.now();
    const q = this.q;
    if (!this.paused && now > q.endsAt + ANSWER_GRACE_MS) return this._err(p, '시간이 지났어요');
    let a;
    if (q.choices) {
      const c = msg.choice;
      if (!Number.isInteger(c) || c < 0 || c >= q.choices.length) return this._err(p, '보기를 골라 주세요');
      a = { choice: c, ok: c === q.answer };
    } else {
      if (typeof msg.text !== 'string') return this._err(p, '답을 써 주세요');
      const text = Array.from(str(msg.text, 200).replace(/\s+/g, ' ')).slice(0, TEXT_MAX).join('');
      if (!text) return this._err(p, '답을 써 주세요');
      const norm = (x) => String(x).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z']/g, '');
      const ok = q.kind === 'grammar' ? [q.answerText, ...(q.accept || [])].some((x) => norm(x) === norm(text)) : q.kind === 'type_ko' ? gradeKo(text, q.meaning) : gradeEn(text, q.word, { typo: this.config.typo });
      a = { text, ok };
    }
    a.at = now;
    a.rem = this.paused ? this.pausedRemaining : q.endsAt - now;
    this.answers.set(p.pid, a);
    this.version++;
    this._emit(p.pid, { t: 'accepted', qi });
    this._emit('host', { t: 'answered', qi, pid: p.pid, count: this.isBell ? this.answeredCount() : this.answers.size, of: this.isBell ? this.needCount() : this.onlineCount() });
    this._sendTeam(p.team);
    this._checkAllAnswered();
  }

  /** 이번 문제에 꼭 답해야 하는 사람 (골든벨: 살아있는 친구 / 패자부활전: 탈락한 친구) */
  needs(p) {
    if (!this.isBell) return true;
    return this.q && this.q.revive ? !!p.out : !p.out;
  }
  needCount() { let n = 0; for (const p of this.players.values()) if (p.online && this.needs(p)) n++; return n; }
  answeredCount() { let n = 0; for (const pid of this.answers.keys()) { const p = this.players.get(pid); if (p && this.needs(p)) n++; } return n; }

  _checkAllAnswered() {
    if (this.phase !== 'question') return;
    let online = 0;
    for (const p of this.players.values()) {
      if (!p.online || !this.needs(p)) continue;
      online++;
      if (!this.answers.has(p.pid)) return;
    }
    if (online > 0) this._reveal();
  }

  _item(p, msg) {
    const item = msg.item;
    if (!ITEM_KEYS.includes(item)) return;
    if (this.phase !== 'question' || Number(msg.qi) !== this.qi) return this._err(p, '지금은 아이템을 쓸 수 없어요');
    if (this.answers.has(p.pid)) return this._err(p, '답하기 전에만 쓸 수 있어요');
    if (!this.needs(p)) return this._err(p, '이번 문제는 아이템을 쓸 수 없어요');   // 골든벨 연습·쉬는 문제
    const key = this.useKey(p);
    const usedNow = this.used.get(key);
    if (usedNow && ITEM_PER_QUESTION <= 1) return this._err(p, this.isTeam ? '우리 팀은 이번 문제에 아이템을 이미 썼어요' : '한 문제에 아이템은 1개만!');
    const bag = this.itemsOf(p);
    if (!(bag[item] > 0)) return this._err(p, '아이템이 없어요');
    const q = this.q;
    if (q.kind === 'grammar' && ((item === 'pic' && !(q.choices && q.choices.length === 4 && q.gtype !== 'error')) || (item === 'first' && !q.hint))) {
      return this._emit(p.pid, { t: 'hint', qi: this.qi, item, none: true, items: { ...bag }, msg: item === 'pic' ? '이 문제는 반반을 쓸 수 없어요' : '이 문제는 힌트가 없어요' });
    }
    if (q.kind !== 'grammar' && item === 'pic' && (!q.pic || q.isTrivia)) {
      // 그림이 없으면 아이템을 쓰지 않은 것으로 (개수 그대로)
      return this._emit(p.pid, { t: 'hint', qi: this.qi, item, pic: '🤔', items: { ...bag }, none: true });
    }
    bag[item]--;
    this.used.set(key, { item, pid: p.pid });
    const hint = { qi: this.qi, item, items: { ...bag } };
    if (q.kind === 'grammar') {
      if (item === 'first') hint.concept = q.hint;
      if (item === 'pic') {
        const wrong = shuffle(q.choices.map((_, i) => i).filter((i) => i !== q.answer), this.random).slice(0, 2);
        hint.remove = wrong.sort();
      }
    } else {
      if (item === 'first') hint.first = firstMask(q.answerText);
      if (item === 'pic') hint.pic = q.pic;
    }
    if (item === 'double') hint.double = true;
    if (this.isTeam) hint.by = { pid: p.pid, name: p.name };
    this.hints.set(key, hint);
    this.version++;
    if (this.isTeam && p.team != null) {
      for (const m of this.teamMembers(p.team)) if (m.online) this._emit(m.pid, { t: 'hint', ...hint });
      this._sendTeam(p.team);
    } else {
      this._emit(p.pid, { t: 'hint', ...hint });
    }
    this._emit('host', { t: 'itemUsed', qi: this.qi, pid: p.pid, item });
  }

  // 로비 방송: 변화가 몰려도 200ms 에 한 번
  _lobbyDirty() {
    if (this.phase !== 'lobby' || this._timers.has('lobby')) return;
    this._setTimer('lobby', LOBBY_FLUSH_MS, () => this._flushLobby());
  }
  _flushLobby() {
    if (this.phase !== 'lobby') return;
    const base = { t: 'lobby', isle: !!this.isle, count: this.players.size, mode: this.config.mode, teamPick: this.config.teamPick, teamCount: this.config.teamCount, teams: this.teamCounts(), season: this.config.season, examDate: this.config.examDate };
    const states = new Map();
    for (const p of this.players.values()) {
      if (!p.online) continue;
      const m = { ...base, you: this.publicPlayer(p), items: { ...this.itemsOf(p) } };
      if (this.isTeam) {
        m.team = p.team;
        if (p.team != null) {
          if (!states.has(p.team)) states.set(p.team, this.teamState(p.team));
          m.teamState = states.get(p.team);
        }
      }
      this._emit(p.pid, m);
    }
  }

  // ───────── 사라지는 땅 (v2: 여러 층 · 밟으면 사라짐) ─────────
  // 라운드 = 문제 1개: 정답 공개(reveal) 때 이동 시간을 정하고 → 이동 시간 → tileMoved(점프) → tileCollapse(붕괴·추락).
  // phase 는 계속 'reveal' 이고, 세부 단계는 this.tile.round.phase ('move' → 'jump' → 'done').
  // 모든 살아 있는 학생은 '밟힘' 칸 위에 서 있다. 붕괴 때 밟힘 칸이 모두 사라지고, 제자리인 학생은 한 층 아래로 떨어진다.

  tileSb() { return stackBoard(this.tile.radii); }
  tilePos() {   // 살아서 서 있는 학생 {pid: 칸}
    const pos = {};
    for (const p of this.players.values()) if (!p.out && p.cell != null) pos[p.pid] = p.cell;
    return pos;
  }
  tileBusy() { const r = this.isTile && this.phase === 'reveal' && this.tile?.round; return !!r && r.qi === this.qi && r.phase !== 'done'; }
  tileOver() { const t = this.tile; return !!t && isOver({ alive: this.aliveCount(), start: t.start }); }
  tileTickets() { return [...this.players.values()].filter((p) => p.out && p.ticket).map((p) => p.pid); }

  _tileInit() {
    const n = this.players.size;
    const radii = planStack(n, this.questions.length), sb = stackBoard(radii);
    const seed = Math.floor(this.random() * 4294967296) >>> 0;
    const pos = placeStart(sb, [...this.players.keys()], makeRng(seed ^ 0x51ed));
    let tl = freshTl(sb);
    for (const p of this.players.values()) { p.cell = pos[p.pid] ?? null; if (p.cell != null) tl = tl.slice(0, p.cell) + STEPPED + tl.slice(p.cell + 1); }   // 시작 칸은 이미 밟힌 칸
    this.tile = { radii, seed, tl, start: n, round: null };
  }

  /** 판 전체 모습 (카운트다운·새로고침용) */
  tileState() {
    const t = this.tile;
    return { layers: t.radii, tl: t.tl, pos: this.tilePos(), alive: this.aliveCount(), start: t.start, fresh: countState(t.tl, FRESH), revive: !!this.config.revive, round: this.qi + 1, rounds: this.questions.length, tickets: this.tileTickets(), need: TILE.REVIVE_RUN };
  }
  tileHello() {
    const o = this.tileState();
    if (this.phase === 'reveal' && this.tile?.round && this.tile.round.qi === this.qi) o.round = this.tileRound();
    return o;
  }

  /** 이번 라운드(빔용): 이동자·시각. 시각은 서버 시계(now) 기준 절대값 */
  tileRound() {
    const t = this.tile, r = t.round;
    return {
      ...this.tileState(), phase: r.phase, qi: r.qi, stuck: r.stuck, tl0: r.tl0, pos0: r.pos0,
      movers: Object.entries(r.movers).map(([pid, m]) => ({ pid, from: m.from, ms: m.ms, endsAt: m.endsAt, walk: m.walk, jump: m.jump })),
      picked: Object.keys(r.sel), moveStartsAt: r.moveStartsAt, endsAt: r.endsAt, jumpMs: TILE.JUMP_MS,
      moves: r.phase === 'move' ? undefined : r.moves, collapse: r.phase === 'done' ? r.collapse : undefined,
    };
  }

  /** 폰용: 내 상태 + 판 (결과·재접속 때). 다른 사람 이름은 없고 찬 칸(occ)만 */
  tilePlayerBlock(p) {
    const t = this.tile, r = t.round && t.round.qi === this.qi && this.phase === 'reveal' ? t.round : null;
    const o = {
      layers: t.radii, tl: r ? r.tl0 : t.tl, alive: this.aliveCount(), start: t.start, revive: !!this.config.revive, round: this.qi + 1, rounds: this.questions.length, need: TILE.REVIVE_RUN,
      phase: r ? r.phase : 'idle', occ: Object.values(r ? r.pos0 : this.tilePos()),
      you: { cell: p.cell ?? null, out: !!p.out, run: p.run || 0, ticket: !!p.ticket },
    };
    if (r) {
      Object.assign(o, { qi: r.qi, moveStartsAt: r.moveStartsAt, endsAt: r.endsAt, jumpMs: TILE.JUMP_MS });
      const m = r.movers[p.pid];
      Object.assign(o.you, { stuck: r.stuck.includes(p.pid), mover: !!m, from: r.pos0[p.pid] ?? null });
      if (m) Object.assign(o.you, { ms: m.ms, moveEndsAt: m.endsAt, walk: m.walk, jump: m.jump, sel: r.sel[p.pid] ?? null });
      o.taken = Object.entries(r.sel).filter(([pid]) => pid !== p.pid).map(([, c]) => c);
      if (r.phase !== 'move') { o.moves = r.moves; o.tl = t.tl; }
      if (r.phase === 'done') { o.collapse = r.collapse; o.tl = t.tl; }
    }
    return o;
  }

  /** 정답 공개 순간: 누가 움직일 수 있고 누가 제자리인지 + 이동 시간 정하기 */
  _tileBegin(q) {
    const t = this.tile, sb = this.tileSb(), now = this.now();
    const pos = this.tilePos();
    const stuck = [], okAt = [];
    for (const p of this.players.values()) {
      if (p.out || pos[p.pid] == null) continue;
      const a = this.answers.get(p.pid);
      if (a && a.ok) okAt.push([p.pid, a.at]);
      else stuck.push(p.pid);   // 오답·미응답 → 제자리
    }
    okAt.sort((x, y) => x[1] - y[1]);
    const order = okAt.map((x) => x[0]);
    const ms = moveTimes(order);
    const occ = new Set(Object.values(pos));
    const moveStartsAt = now + TILE.MOVE_AT;
    const mv = {};
    let maxMs = 0, any = false;
    for (const pid of order) {
      const o = moveOptions(sb, t.tl, occ, pos[pid]);
      mv[pid] = { from: pos[pid], ms: ms[pid], endsAt: moveStartsAt + ms[pid], walk: o.walk, jump: o.jump };
      if (o.walk.length || o.jump.length) { any = true; maxMs = Math.max(maxMs, ms[pid]); }
    }
    t.round = { qi: q.qi, phase: 'move', stuck, movers: mv, sel: {}, pos0: pos, tl0: t.tl, occ: [...occ], moveStartsAt, endsAt: any ? moveStartsAt + maxMs : now + TILE.NOMOVE_END, moves: [], collapse: null };
  }
  _tileSchedule() {
    const r = this.tile?.round;
    if (!r) return;
    this.autoEndsAt = 0;
    this._setTimer('tile', r.endsAt + TILE.GRACE_MS - this.now(), () => this._tileResolve());
  }

  /** 폰: {t:'move', qi, to: 칸 번호 | null(취소)} */
  _tileMove(p, msg) {
    const t = this.tile, r = t?.round;
    const takenBy = (skip) => (r ? Object.entries(r.sel).filter(([pid]) => pid !== skip).map(([, c]) => c) : []);
    const fail = (why, extra) => this._emit(p.pid, { t: 'tileMoveFail', qi: Number(msg.qi), why, taken: takenBy(p.pid), ...extra });
    if (!this.isTile || this.phase !== 'reveal' || !r || r.phase !== 'move' || Number(msg.qi) !== r.qi) return fail('late');
    const m = r.movers[p.pid];
    if (!m || p.out) return fail('no');
    const now = this.now();
    if (now < r.moveStartsAt - 200) return fail('early');
    if (now > m.endsAt + TILE.GRACE_MS) return fail('late');
    if (msg.to == null || msg.to === m.from) {   // 취소 → 제자리
      const had = r.sel[p.pid] != null;
      delete r.sel[p.pid];
      this._emit(p.pid, { t: 'tileMoveOk', qi: r.qi, to: null });
      if (had) { this._emit('host', { t: 'tilePick', pid: p.pid, picked: false }); this._emit('players', { t: 'tileTaken', qi: r.qi, taken: takenBy(null) }); this.version++; }
      return;
    }
    const reserved = new Map(Object.entries(r.sel).map(([pid, c]) => [c, pid]));
    const res = checkMove({ sb: this.tileSb(), tl: t.tl, occ: new Set(r.occ), reserved, pid: p.pid, from: m.from, to: Number(msg.to) });
    if (!res.ok) return fail(res.why, { to: Number(msg.to) });
    r.sel[p.pid] = Number(msg.to);
    this.version++;
    this._emit(p.pid, { t: 'tileMoveOk', qi: r.qi, to: r.sel[p.pid], kind: res.kind });
    this._emit('host', { t: 'tilePick', pid: p.pid, picked: true });
    this._emit('players', { t: 'tileTaken', qi: r.qi, taken: takenBy(null) });
  }

  /** 이동 시간 끝: 선택대로 옮긴다 (칸 상태는 붕괴 때 한꺼번에 바뀜) → 점프 연출 후 붕괴 */
  _tileResolve() {
    const t = this.tile, r = t?.round;
    if (!r || r.phase !== 'move' || this.phase !== 'reveal') return;
    this._clearTimer('tile');
    const sb = this.tileSb();
    const sel = {};
    for (const [pid, to] of Object.entries(r.sel)) if (r.movers[pid] && this.players.get(pid) && !this.players.get(pid).out) sel[pid] = to;
    r.res = resolveRound({ sb, tl: t.tl, pos: r.pos0, sel, rng: roundRng(t.seed, r.qi) });
    r.moves = r.res.moves;
    r.phase = 'jump';
    this.version++;
    const jumpMs = r.moves.length ? TILE.JUMP_MS : TILE.JUMP_NONE_MS;
    const m = { t: 'tileMoved', qi: r.qi, moves: r.moves, jumpMs };
    this._emit('host', m);
    this._emit('players', m);
    this._setTimer('tile', jumpMs, () => this._tileCollapse());
  }

  /** 붕괴: 밟힌 칸이 모두 사라지고, 제자리 학생은 한 층 아래로 추락 (맨 아래층이면 탈락) */
  _tileCollapse() {
    const t = this.tile, r = t?.round;
    if (!r || r.phase !== 'jump' || this.phase !== 'reveal') return;
    this._clearTimer('tile');
    const res = r.res;
    t.tl = res.tl;
    const sb = this.tileSb();
    const out = [];
    for (const f of res.falls) {
      const p = this.players.get(f.pid);
      if (!p) continue;
      if (f.to == null) { out.push({ pid: f.pid, cell: f.from }); Object.assign(p, { out: true, outAt: r.qi, outLayer: sb.cells[f.from].layer, cell: null, run: 0, ticket: false }); }
    }
    for (const [pid, cell] of Object.entries(res.pos)) { const p = this.players.get(pid); if (p) p.cell = cell; }
    r.phase = 'done';
    r.collapse = { gone: res.gone, falls: res.falls, out };
    delete r.res;
    this.rankAll();
    const last = this.qi >= this.questions.length - 1;
    const over = last || this.tileOver();
    const ranks = {};
    for (const p of this.players.values()) ranks[p.pid] = p.rank;
    this.version++;
    this._armAuto();
    const m = { t: 'tileCollapse', qi: r.qi, gone: res.gone, falls: res.falls, out, tl: t.tl, pos: this.tilePos(), alive: this.aliveCount(), fresh: countState(t.tl, FRESH), over, last, ranks, tickets: this.tileTickets() };
    if (this.autoEndsAt) m.autoEndsAt = this.autoEndsAt;
    this._emit('host', m);
    this._emit('players', m);
  }

  /** 교사가 '다음'을 눌렀을 때 연출 중이면 한 단계 앞으로 */
  _tileSkip() {
    const r = this.tile?.round;
    if (!r) return;
    if (r.phase === 'move') this._tileResolve();
    else if (r.phase === 'jump') this._tileCollapse();
  }

  /** 새 라운드 시작 직전: 부활권을 가진 탈락자를 맨 아래층 빈 칸에 돌려놓기 */
  _tileRevivals() {
    const t = this.tile;
    if (!t || !this.config.revive) return;
    const sb = this.tileSb(), occ = new Set(Object.values(this.tilePos()));
    const rng = roundRng(t.seed ^ 0x7e57, this.qi);
    const list = [];
    const tickets = [...this.players.values()].filter((p) => p.out && p.ticket).sort((a, c) => (a.ticketAt || 0) - (c.ticketAt || 0));
    for (const p of tickets) {
      const cell = reviveCell(sb, t.tl, occ, rng);
      if (cell == null) break;
      Object.assign(p, { out: false, outAt: null, cell, run: 0, ticket: false, revived: (p.revived || 0) + 1 });
      occ.add(cell);
      t.tl = t.tl.slice(0, cell) + STEPPED + t.tl.slice(cell + 1);   // 돌아온 칸도 밟힌 칸
      list.push({ pid: p.pid, cell });
    }
    if (!list.length) return;
    this.rankAll();
    this.version++;
    const m = { t: 'tileRevive', revived: list, alive: this.aliveCount(), pos: this.tilePos(), tl: t.tl };
    this._emit('host', m);
    this._emit('players', m);
  }

  // ───────── 저장/복구 (DO 재시작 대비, best effort) ─────────

  // ───────── 땅 없애기 (hexrun): 문제 없이 실시간 액션 ─────────
  // 서버가 고정 틱(HEX.TICK_MS)으로 세계(src/hexrun.js)를 계산한다. 폰은 조이스틱·점프 '입력'만 보낸다 ({t:'in', x, y, j}).
  // 빔에는 매 틱, 폰에는 2틱마다 위치({t:'hexTick'})를 보낸다. phase: countdown → 'hex'(진행) → final.
  _earlyInfo() { return this.isHex ? { solved: this.solved, total: this.hexTotalSec(), unit: 'sec' } : { solved: this.solved, total: this.questions.length }; }
  hexTotalSec() { return (this.hex ? Math.round(this.hex.w.durMs / 1000) : this.config.hexSec) * (this.hex?.session?.rounds || this.config.hexRounds || 1); }
  /** 지금까지 지나간 시간(ms): 끝난 판들 + 지금 판 */
  hexDoneMs() { const h = this.hex; if (!h) return 0; const s = h.session; const done = Math.max(0, (s?.round || 1) - 1 - (s?.between ? -1 : 0)); return done * h.w.durMs + (s?.between ? 0 : hexMs(h.w)); }
  hexElapsedMs() { return this.hexDoneMs(); }

  _hexInit(next = false) {
    const prevSession = next ? this.hex?.session : null;
    const pids = [...this.players.keys()];
    const radii = planHex(pids.length);
    const seed = Math.floor(this.random() * 2147483647) + 1;
    const practice = !next && this.config.hexPractice !== false;
    const ids = MAP_IDS.filter((m) => m !== this.hex?.w.map || !next);   // 섞기: 같은 맵이 두 판 이어지지 않게
    const map = this.config.hexMap === 'mix' ? ids[Math.floor(this.random() * ids.length)] : this.config.hexMap;
    const teamOf = this.isTeam ? Object.fromEntries([...this.players.values()].map((p) => [p.pid, p.team])) : null;
    const w = createWorld({ radii, pids, seed, durMs: this.config.hexSec * 1000, level: this.config.level, practice, teamOf, map, fx: !!this.config.hexFx });
    const session = prevSession || { round: 1, rounds: this.config.hexRounds || 1, totals: {}, between: false, byTotal: false };
    this.hex = { w, practiceUntil: practice ? this.now() + PRACTICE_MS : 0, startAt: 0, pausedAt: 0, idx: new Map(w.players.map((hp) => [hp.pid, hp.i])), pAcc: null, session };
    for (const p of this.players.values()) Object.assign(p, { out: false, outAt: null, outLayer: null, answered: 1 }, next ? {} : { score: 0 });
  }

  /** 화면 전체 상태 (빔 hello · 카운트다운) */
  hexState() {
    const h = this.hex, w = h.w;
    return {
      radii: w.radii, tl: tlString(w), pl: packPlayers(w), roster: w.players.map((hp) => hp.pid),
      startAt: h.startAt, durMs: w.durMs, ms: hexMs(w), tick: w.tick, tickMs: HEX.TICK_MS, stepMs: w.stepMs, fallMs: HEX.FALL_MS,
      crew: w.players.map((hp) => { const q = this.players.get(hp.pid); return q ? { name: q.name, avatar: q.avatar } : { name: '', avatar: null }; }),   // 번호(i)별 이름·캐릭터 (폰도 친구를 같은 모습·이름표로 그리게)
      team: this.isTeam ? { of: w.players.map((hp) => hp.team), alive: teamAlive(w), count: this.config.teamCount } : null,
      map: w.map || 'full', fx: fxState(w),
      level: w.level, mv: w.mv, round: h.session?.round || 1, rounds: h.session?.rounds || 1, practiceUntil: w.practice ? h.practiceUntil : 0, goAt: this.countdownEndsAt || 0,
      alive: hexAlive(w), start: w.start, over: w.over || null, running: this.phase === 'hex', paused: this.paused,
    };
  }
  hexPlayerBlock(p) {
    const o = this.hexState();
    const i = this.hex.idx.get(p.pid);
    o.you = { i: i ?? -1, out: !!p.out };
    return o;
  }

  _hexGo() {
    const h = this.hex;
    if (!h || this.phase !== 'countdown') return;
    this._clearTimer('hex');
    this.phase = 'hex';
    this.paused = false;
    this.version++;
    h.startAt = this.now();
    h.pAcc = null;
    h.w.practice = false; h.w.tick = 0; h.practiceUntil = 0;   // 연습 끝: 시계를 0 으로 (자리·속도는 그대로)
    const m = { t: 'hexGo', startAt: h.startAt, tickMs: HEX.TICK_MS, durMs: h.w.durMs };
    this._emit('host', m);
    this._emit('players', m);
    this._hexSchedule();
  }

  _hexLive() { return this.phase === 'hex' || (this.phase === 'countdown' && !!this.hex && this.hex.w.practice); }

  /** 늦게 온 친구를 선수로 받는다: 연습 중(카운트다운 단계) 또는 출발 후 20초 안. 받았으면 true */
  _hexAddLate(p) {
    const h = this.hex;
    if (!h || h.session?.between || this.paused) return false;
    const w = h.w, live = (this.phase === 'countdown' && w.practice) || (this.phase === 'hex' && !w.over && hexMs(w) < 20000);
    if (!live || h.idx.has(p.pid)) return false;
    const rng = () => this.random();
    const i = addPlayer(w, p.pid, rng, this.isTeam ? p.team : null);
    if (i < 0) return false;
    h.idx.set(p.pid, i);
    Object.assign(p, { out: false, outAt: null, outLayer: null, score: p.score || 0, answered: 1 });
    const m = { t: 'hexRoster', roster: w.players.map((hp) => hp.pid), crew: w.players.map((hp) => { const q = this.players.get(hp.pid); return q ? { name: q.name, avatar: q.avatar } : { name: '', avatar: null }; }), team: this.isTeam ? { of: w.players.map((hp) => hp.team), alive: teamAlive(w), count: this.config.teamCount } : null, start: w.start, alive: hexAlive(w), i };
    this._emit('host', m); this._emit('players', m);
    return true;
  }

  _hexSchedule() {
    const h = this.hex;
    if (!h || !this._hexLive() || this.paused) return;
    const wait = h.startAt + (h.w.tick + 1) * HEX.TICK_MS - this.now();
    this._setTimer('hex', Math.max(4, wait), () => this._hexTick());
  }

  _hexTick() {
    const h = this.hex;
    if (!h || !this._hexLive() || this.paused) return;
    const w = h.w;
    const due = Math.floor((this.now() - h.startAt) / HEX.TICK_MS);
    let todo = due - w.tick;
    if (todo > 4) { h.startAt += (todo - 4) * HEX.TICK_MS; todo = 4; }   // 서버가 너무 밀렸으면 따라잡기를 포기하고 시계를 늦춘다
    const acc = { s: [], g: [], ev: [] };
    for (let k = 0; k < todo && !w.over; k++) {
      const e = stepWorld(w);
      for (const id of e.stepped) acc.s.push(id);
      for (const id of e.gone) acc.g.push(id);
      for (const i of e.jump) acc.ev.push([0, i]);
      for (const f of e.fall) acc.ev.push([1, f.i, f.layer]);
      for (const l of e.land) acc.ev.push([2, l.i, l.layer, Math.round(l.x * 100), Math.round(l.y * 100)]);
      if (e.fx.length) acc.ev.push(...e.fx);
      for (const o of e.out) {
        acc.ev.push([3, o.i, o.layer]);
        const pid = w.players[o.i].pid, p = this.players.get(pid);
        if (p) { p.out = true; p.outAt = w.players[o.i].outAt; p.outLayer = o.layer; p.score = Math.round(p.outAt / 100); }
      }
    }
    if (todo > 0) {
      const alive = hexAlive(w), ms = hexMs(w);
      const m = { t: 'hexTick', k: w.tick, ms, p: packPlayers(w), s: acc.s, g: acc.g, ev: acc.ev, alive };
      if (this.isTeam) m.ta = teamAlive(w);   // 팀별 살아 있는 수 {team: n}
      this._emit('host', m);
      // 폰: 2틱마다 (그 사이 일어난 일은 모아서 한꺼번에)
      const pa = h.pAcc || (h.pAcc = { s: [], g: [], ev: [] });
      pa.s.push(...acc.s); pa.g.push(...acc.g); pa.ev.push(...acc.ev);
      if (w.tick % 2 === 0 || w.over) {
        this._emit('players', { t: 'hexTick', k: w.tick, ms, p: m.p, s: pa.s, g: pa.g, ev: pa.ev, alive, ta: m.ta });
        h.pAcc = null;
      }
      if (acc.ev.some((e) => e[0] === 3)) this._emit('host', { t: 'players', players: this.playersList() });   // 탈락자가 생기면 명단 갱신
      if (w.tick % 20 === 0) this.version++;
    }
    if (w.over) return this._hexEnd();
    this._hexSchedule();
  }

  /** 한 판이 끝났을 때: 여러 판이고 마지막 판이 아니면 중간 결과(board) → 자동으로 다음 판, 아니면 최종 결과 */
  _hexEnd() {
    const h = this.hex, s = h?.session;
    if (!s || s.round >= s.rounds) { if (s && s.rounds > 1) s.byTotal = true; this._hexAddTotals(); return this._final(); }
    this._clearTimer('hex');
    this._hexAddTotals();
    s.between = true; s.byTotal = true;
    this.rankAll();
    const waitMs = 9000;
    const nextAt = this.now() + waitMs;
    this._board();
    this.autoEndsAt = nextAt;   // _board() 가 자동 진행이 꺼져 있으면 0 으로 지우므로 그 뒤에 다시 넣는다
    const results = [...this.players.values()].map((p) => ({ pid: p.pid, lastedMs: p.lastRoundMs || 0, totalMs: s.totals[p.pid] || 0, out: !!p.out }));
    const m = { t: 'hexRound', round: s.round, rounds: s.rounds, results, nextAt, winners: [...this.players.values()].filter((p) => !p.out).map((p) => p.pid) };
    this._emit('host', m); this._emit('players', m);
    this._setTimer('phase', waitMs, () => { this.autoEndsAt = 0; this._hexNextRound(); });
  }

  /** 이번 판에서 버틴 시간을 합계에 더한다 (살아남은 친구 = 끝난 시각까지) */
  _hexAddTotals() {
    const h = this.hex, s = h.session, endMs = hexMs(h.w);
    if (s.counted === s.round) return;   // 같은 판을 두 번 더하지 않음
    s.counted = s.round;
    for (const p of this.players.values()) {
      const i = h.idx.get(p.pid);
      const hp = i != null ? h.w.players[i] : null;
      const lasted = !hp ? 0 : hp.mode === 'out' ? Math.max(0, hp.outAt) : endMs;
      p.lastRoundMs = lasted;
      s.totals[p.pid] = (s.totals[p.pid] || 0) + lasted;
      if (s.rounds > 1) p.score = Math.round(s.totals[p.pid] / 100);
    }
  }

  _hexNextRound() {
    const h = this.hex, s = h?.session;
    if (!s || this.phase !== 'board' || !s.between) return;
    this._clearTimer('phase'); this.autoEndsAt = 0;
    s.round++; s.between = false;
    this._hexInit(true);
    this.rankAll();
    this.phase = 'countdown';
    this.paused = false;
    this.version++;
    this.countdownEndsAt = this.now() + COUNTDOWN_MS;
    const cd = { t: 'countdown', endsAt: this.countdownEndsAt, total: 0, style: 'hexrun', hex: this.hexState(), players: undefined };
    this._emit('host', { ...cd, players: this.playersList() });
    this._emit('players', cd);
    this._setTimer('phase', COUNTDOWN_MS, () => this._hexGo());
  }

  /** 끝날 때 살아남은 친구 점수 = 버틴 시간(0.1초 단위) */
  _hexSettle() {
    const h = this.hex;
    for (const p of this.players.values()) {
      if (!p.out && !(h.session?.rounds > 1)) { p.score = Math.round(hexMs(h.w) / 100); p.outAt = null; }
      p.answered = Math.max(p.answered || 0, h.idx.has(p.pid) ? 1 : 0);
    }
    this.solved = Math.floor(hexMs(h.w) / 1000);
  }

  _hexIn(p, msg) {
    const h = this.hex;
    if (!h || !this._hexLive() || this.paused || p.out) return;
    const i = h.idx.get(p.pid);
    if (i == null) return;
    setInput(h.w, i, { x: (Number(msg.x) || 0) / 100, y: (Number(msg.y) || 0) / 100, jn: Number.isInteger(msg.j) ? msg.j : undefined });
  }

  snapshot() {
    return {
      v: 1, code: this.code, phase: this.phase, qi: this.qi, config: this.config, configSet: this.configSet,
      questions: this.questions, paused: this.paused,
      pausedRemaining: this.phase === 'question' ? (this.paused ? this.pausedRemaining : Math.max(0, (this.q?.endsAt || 0) - this.now())) : 0,
      answers: this.phase === 'question' ? [...this.answers] : [],
      used: this.phase === 'question' ? [...this.used] : [],
      hints: this.phase === 'question' ? [...this.hints] : [],
      players: [...this.players.values()].map((p) => ({ ...p, online: false, last: p.last })),
      kicked: [...this.kicked], teamItems: this.teamItems, teamStats: this.teamStats, leader: this.leader, podium: this.podium,
      lastReveal: this.lastReveal, joinSeq: this.joinSeq, reviveNext: this.reviveNext, bellStart: this.bellStart,
      bossHp: this.bossHp, bossMax: this.bossMax, combo: this.combo, bossKo: this.bossKo, eaten: this.eaten, earlyEnd: this.earlyEnd, solved: this.solved, tile: this.tile,
      hex: this.hex ? { w: this.hex.w, startAt: this.hex.startAt } : null,
    };
  }

  /** 스냅샷에서 복구. 진행 중 문제는 "일시정지" 상태로, 카운트다운은 로비로 되돌린다 */
  static restore(snap, deps) {
    const g = new Game(deps);
    if (!snap || snap.v !== 1) return g;
    g.config = { ...DEFAULT_CONFIG, ...snap.config };
    g.configSet = !!snap.configSet;
    g.questions = snap.questions || [];
    g.qi = snap.qi ?? -1;
    g.kicked = new Set(snap.kicked || []);
    g.teamItems = snap.teamItems || [];
    g.teamStats = snap.teamStats || [];
    g.leader = snap.leader ?? null;
    g.podium = snap.podium || [];
    g.lastReveal = snap.lastReveal || null;
    g.joinSeq = snap.joinSeq || 0;
    g.reviveNext = !!snap.reviveNext;
    g.bellStart = snap.bellStart || 0;
    g.earlyEnd = !!snap.earlyEnd; g.solved = snap.solved || 0;
    g.tile = snap.tile || null;
    if (snap.hex && snap.hex.w) g.hex = { w: snap.hex.w, startAt: 0, pausedAt: 0, idx: new Map(snap.hex.w.players.map((hp) => [hp.pid, hp.i])), pAcc: null };
    Object.assign(g, { bossHp: snap.bossHp || 0, bossMax: snap.bossMax || 0, combo: snap.combo || 0, bossKo: !!snap.bossKo, eaten: snap.eaten || [] });
    for (const p of snap.players || []) g.players.set(p.pid, { ...p, online: false });
    g.phase = snap.phase;
    if (snap.phase === 'countdown') {
      g.phase = 'lobby';
      g.hex = null;
      g.questions = [];
      g.qi = -1;
    } else if (snap.phase === 'question' && g.q) {
      g.answers = new Map(snap.answers || []);
      g.used = new Map(snap.used || []);
      g.hints = new Map(snap.hints || []);
      g.paused = true;
      g.pausedRemaining = Math.max(5000, snap.pausedRemaining || 0);
      g.q.endsAt = g.now() + g.pausedRemaining;
    } else if (snap.phase === 'hex' && g.hex) {   // 땅 없애기: 멈춘 상태로 복구 (선생님이 '이어서'를 누르면 계속)
      g.paused = true;
      g.hex.pausedAt = g.now();
      g.hex.startAt = g.now() - g.hex.w.tick * HEX.TICK_MS;
      for (const hp of g.hex.w.players) hp.inp = { x: 0, y: 0 };
    } else if (!['lobby', 'reveal', 'board', 'final'].includes(snap.phase)) {
      g.phase = 'lobby';
    }

    // 사라지는 땅: 이동·붕괴 도중에 끊겼으면 (선택 그대로) 조용히 끝까지 적용
    if (g.isTile && g.phase === 'reveal' && g.tile?.round && g.tile.round.phase !== 'done') {
      g._capture(() => { g._tileResolve(); g._tileCollapse(); });
      g._clearTimer('tile'); g._clearTimer('phase'); g.autoEndsAt = 0;
    }
    g.rankAll();
    return g;
  }
}
