// V13.268 스도쿠(놀이터). 문제는 미리 만든 은행(sudoku-bank.mjs)에서 꺼내 숫자 · 줄을 바꿔 낸다(요청 안에서 새로 만들지 않는다).
//   p.games.sudoku { day, plays, n, best{ 난이도: ms }, free, daily, dd, c, z, cal, st }
//     free · daily: 하고 있는 판 { id, at, l: 난이도, k: 은행 번호, s: 씨앗, d?: 오늘의 스도쿠 날짜, h: 쓴 힌트[{ c: 칸, a?: 맞았나, w: 단어 문제, b?: 틀린 칸(많아야 9개) }] }
//     dd: 마지막으로 끝낸 오늘의 스도쿠 { d: 날짜, ms, h: 힌트 수, x?: 순위에 안 들어감 }
//     c { 난이도: 푼 판 수 } · z { 난이도: 힌트 없이 푼 판 수 } (V13.268 내 기록)
//     cal { m: '2026-12', b: 날짜 비트 } 이번 달에 끝낸 오늘의 스도쿠(한 달치만, 숫자 하나) · st { d: 마지막 날, n: 이어진 날, m: 가장 길게 }
//   한 학생에 판은 많아야 둘(자유 · 오늘)이고 쌓이는 목록이 없다(약 1KB 아래). 끝내기 영수증은 rewards.mjs keepReceipt(최근 10개 · 7일).
//   이 묶음은 publicProfile이 뺀다(auth.mjs): 화면은 sudokuView와 요청의 답만 받는다. 답(풀이)은 보내지 않는다.
//   state.sudokuDaily { 날짜: { 학년: { n: 끝낸 학생 수, r: [[학생 id, ms, 힌트 수], …빠른 순 30명] } } } 3일치만.
// 시간은 서버가 잰다(시작 ~ 끝 요청). 자유 판만 화면이 알려 준 '푼 시간'(멈춘 시간을 뺀 것)을 받되 서버가 잰 시간을 넘지 못한다.
import { dayKey } from '../public/modules/core.js';
import { SUDOKU, LEVELS, LEVEL_KEYS, boxShape, dailyLevel, sudokuTime } from '../public/modules/sudoku-rules.js';
import { dealWalls } from '../public/modules/wall-rules.js';
import { SUDOKU_BANK } from './sudoku-bank.mjs';
import { gradeOf } from './competition.mjs';
import { addBonus, findReceipt, keepReceipt, secureRandom } from './rewards.mjs';

const DAY_MS = 86400000;
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const games = p => p.games ||= {};
const box = p => games(p).sudoku ||= {};

/* ---------- 문제 ---------- */
const hash = text => { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const seeded = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const mix = (list, random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 같은 문제를 다르게 보이게: 숫자 바꾸기 + 마주 보는 줄 묶음끼리 짝을 맞춘 줄 바꾸기 + (9×9) 가로세로 뒤집기.
// 답이 하나뿐인 것, 푸는 방법, 숫자 자리의 점대칭(보기 좋은 모양)이 모두 그대로다.
export function vary([puzzle, solution], seed) {
  const size = Math.sqrt(puzzle.length), { h, w } = boxShape(size), random = seeded(seed), seq = n => Array.from({ length: n }, (_, i) => i);
  const digits = mix(seq(size), random).map(i => i + 1);
  const lines = span => {
    const bands = size / span, out = Array(size);
    for (let b = 0; b < Math.ceil(bands / 2); b++) {
      const twin = bands - 1 - b, inner = mix(seq(span), random), to = random() < .5 ? b : twin;
      // 가운데 묶음은 자기 안에서 마주 보므로 통째로 뒤집거나 그대로 둔다.
      const order = b === twin ? (random() < .5 ? seq(span) : seq(span).reverse()) : inner;
      order.forEach((from, i) => { out[b * span + i] = to * span + from; out[size - 1 - (b * span + i)] = size - 1 - (to * span + from); });
    }
    return out;
  };
  const rows = lines(h), cols = lines(w), flip = h === w && random() < .5;
  const turn = text => rows.flatMap((r, y) => cols.map((c, x) => flip ? text[rows[x] * size + cols[y]] : text[r * size + c])).map(ch => ch === '.' ? '.' : digits[Number(ch) - 1]).join('');
  return [turn(puzzle), turn(solution)];
}
const boardOf = live => vary(SUDOKU_BANK[live.l][live.k], live.s);
// 오늘의 문제: 날짜와 난이도로 정해진다(모두 같다).
export function dailyPuzzle(day, level) {
  const s = hash(`sudoku|${day}|${level}`);
  return { l: level, k: s % SUDOKU_BANK[level].length, s };
}

/* ---------- 달력 · 이어진 날 ---------- */
// 오늘의 스도쿠를 끝낸 날. 한 달을 숫자 하나(비트 31개)에 담고 달이 바뀌면 새로 시작한다: 쌓이지 않는다.
const dayBefore = day => dayKey(Date.parse(`${day}T12:00:00+09:00`) - DAY_MS);
function markDay(g, day) {
  const month = day.slice(0, 7), last = g.st?.d;
  if (g.cal?.m !== month) { if (g.cal && g.cal.m > month) return; g.cal = { m: month, b: 0 }; }
  g.cal.b = (g.cal.b | (1 << (Number(day.slice(8)) - 1))) >>> 0;
  if (last >= day) return;
  const n = last === dayBefore(day) ? Number(g.st.n || 0) + 1 : 1;
  g.st = { d: day, n, m: Math.max(n, Number(g.st?.m || 0)) };
}
// 이어진 날: 오늘 아직 안 풀었으면 어제까지 이어진 수를 보여 준다(오늘 풀면 하나 늘어난다).
function calendarView(g, day) {
  const on = g.st && (g.st.d === day || g.st.d === dayBefore(day)), b = g.cal?.m === day.slice(0, 7) ? g.cal.b >>> 0 : 0;
  return { month: day.slice(0, 7), days: Array.from({ length: 31 }, (_, i) => i + 1).filter(d => b & (1 << (d - 1))), streak: on ? g.st.n : 0, longest: Number(g.st?.m || 0) };
}

/* ---------- 보기 ---------- */
const running = (live, now) => live && now - live.at < SUDOKU.STALE_MS ? live : null;
const gradeKey = p => gradeOf(p.class_name) || p.division || '기타';
export function sudokuView(p, now = Date.now()) {
  const g = p.games?.sudoku || {}, day = dayKey(now), level = dailyLevel(p); // 읽기만
  const free = running(g.free, now), today = running(g.daily, now), done = g.dd?.d === day ? g.dd : null;
  return {
    left: Math.max(0, SUDOKU.DAILY - (g.day === day ? Number(g.plays || 0) : 0)), daily_max: SUDOKU.DAILY, best: { ...(g.best || {}) }, games: Number(g.n || 0),
    counts: { ...(g.c || {}) }, clean: { ...(g.z || {}) }, calendar: calendarView(g, day),
    free: free ? { id: free.id, level: free.l } : null,
    daily: { day, level, live: today?.d === day ? today.id : null, done: done ? { ms: done.ms, hints: done.h, ranked: !done.x } : null }
  };
}
// 판 하나를 화면에 보낼 때: 문제 · 쓴 힌트로 채운 칸 · 지난 시간. 답은 없다.
function liveView(live, now) {
  const [puzzle, solution] = boardOf(live), used = live.h || [], last = used.at(-1);
  return {
    id: live.id, mode: live.d ? 'daily' : 'free', level: live.l, size: LEVELS[live.l].size, puzzle, elapsed: Math.max(0, now - live.at),
    hints: used.length, filled: used.filter(x => x.a).map(x => [x.c, Number(solution[x.c])]),
    question: last && last.a === undefined ? askView(used.length, last) : null
  };
}
const liveById = (g, id) => id ? [g.free, g.daily].find(x => x?.id === id) || null : null;
export function sudokuLive(p, id, now = Date.now()) {
  const live = running(liveById(p.games?.sudoku || {}, id), now);
  if (!live) fail('이어서 할 판을 찾지 못했어요. 새로 시작해 주세요.', 404);
  return liveView(live, now);
}

/* ---------- 시작 ---------- */
export function sudokuStart(p, { id, mode, level, now = Date.now(), random = secureRandom }) {
  const g = box(p);
  if (mode === 'daily') {
    const day = dayKey(now);
    if (g.dd?.d === day) fail('오늘의 스도쿠는 이미 다 풀었어요. 내일 새 문제가 나와요.', 409);
    // 이미 시작한 오늘 판은 그대로(시작 시각을 다시 재지 않는다).
    if (g.daily?.d !== day || !running(g.daily, now)) g.daily = { id, at: now, d: day, ...dailyPuzzle(day, dailyLevel(p)), h: [] };
    return { ...liveView(g.daily, now), sudoku: sudokuView(p, now) };
  }
  if (!LEVEL_KEYS.includes(level)) fail('난이도를 골라 주세요.');
  const bank = SUDOKU_BANK[level], before = g.free?.l === level ? g.free.k : -1;
  let k = Math.min(bank.length - 1, Math.floor(random() * bank.length));
  if (k === before) k = (k + 1) % bank.length;
  g.free = { id, at: now, l: level, k, s: Math.floor(random() * 2 ** 32) >>> 0, h: [] };
  return { ...liveView(g.free, now), sudoku: sudokuView(p, now) };
}

/* ---------- 단어 힌트 ---------- */
// 단어 문제 하나(뜻 → 영어 또는 영어 → 뜻, 보기 4개): 벽 통과의 문제 만들기를 단어 몇 개로만 쓴다.
function askWord(words, random) {
  const few = mix(words, random).slice(0, 48);
  const q = dealWalls(few, { random })[0] || dealWalls(words, { random })[0];
  return q ? { t: q.kind === 'mean2en' ? 1 : 0, p: q.prompt, o: q.options, i: q.answer } : null;
}
const askView = (n, x) => ({ n, cell: x.c, kind: x.w.t ? 'mean2en' : 'en2mean', prompt: x.w.p, options: x.w.o });
// 문제 받기: 받는 순간 힌트 하나를 쓴다(새로 열어 쉬운 문제를 고르지 못하게). 아직 답하지 않은 문제가 있으면 그 문제를 다시 준다.
export function sudokuAsk(p, { id, cell, words, now = Date.now(), random = secureRandom }) {
  const live = running(liveById(box(p), id), now);
  if (!live) fail('판이 끝났거나 시간이 지났어요.', 404);
  const used = live.h ||= [], open = used.at(-1);
  if (open && open.a === undefined) return { question: askView(used.length, open), hints: used.length };
  if (used.length >= SUDOKU.HINTS) fail(`힌트는 한 판에 ${SUDOKU.HINTS}번까지예요.`, 409);
  if (!Number.isInteger(cell) || boardOf(live)[0][cell] !== '.') fail('힌트로 채울 빈칸을 골라 주세요.');
  if (used.some(x => x.a && x.c === cell)) fail('이미 힌트로 채운 칸이에요.', 409);
  const w = askWord(words, random);
  if (!w) fail('뜻이 서로 다른 단어가 부족해요. 범위를 더 골라 주세요.', 409);
  used.push({ c: cell, w });
  return { question: askView(used.length, used.at(-1)), hints: used.length };
}
// 답하기: 같은 번호(n)를 다시 보내면 처음 정한 결과를 그대로 준다.
// board: 지금 판. 맞혔을 때만 잘못 둔 칸을 알려 준다(까닭 설명이 틀린 숫자에 기대지 않게). 처음 한 번 정한 것만 돌려주므로
// 판을 바꿔 가며 여러 번 물어 답을 캐낼 수 없다.
export function sudokuAnswer(p, { id, n, pick, board = '', now = Date.now() }) {
  const live = running(liveById(box(p), id), now), x = live?.h?.[n - 1];
  if (!x) fail('힌트 문제를 찾지 못했어요.', 404);
  if (x.a === undefined) { x.a = pick === x.w.i ? 1 : 0; x.r = x.w.i; delete x.w; if (x.a) { const [puzzle, solution] = boardOf(live), text = String(board); if (text.length === puzzle.length) { const bad = [...text].map((ch, c) => puzzle[c] === '.' && ch !== '0' && ch !== '.' && ch !== solution[c] && c !== x.c ? c : -1).filter(c => c >= 0).slice(0, 9); if (bad.length) x.b = bad; } } }
  return { ok: !!x.a, answer: x.r, cell: x.c, value: x.a ? Number(boardOf(live)[1][x.c]) : null, wrong: x.a && x.b ? x.b : [], hints: live.h.length };
}

/* ---------- 끝내기 ---------- */
export function sudokuFinish(state, p, { id, board, playMs, pet = null, ranked = true, now = Date.now() }) {
  const g = box(p), all = games(p), seen = findReceipt(all, 'sudoku', id);
  if (seen) return { ...seen.r, again: true, sudoku: sudokuView(p, now) };
  const live = liveById(g, id);
  if (!live) fail('스도쿠 판을 찾지 못했어요.', 404);
  const elapsed = Math.max(0, now - live.at);
  // 답이 다르면 판을 그대로 둔다(고쳐서 다시 낼 수 있게).
  if (elapsed <= SUDOKU.STALE_MS && String(board || '') !== boardOf(live)[1]) fail('아직 맞지 않은 칸이 있어요. 다시 살펴봐 주세요.', 409);
  delete g[live.d ? 'daily' : 'free'];
  const result = settle(state, p, g, live, { elapsed, playMs, pet, ranked, now });
  return { ...keepReceipt(all, 'sudoku', id, result, now), sudoku: sudokuView(p, now) };
}
function settle(state, p, g, live, { elapsed, playMs, pet, ranked, now }) {
  const hints = (live.h || []).length, mode = live.d ? 'daily' : 'free';
  const asked = Math.round(Number(playMs)), ms = mode === 'free' && Number.isFinite(asked) && asked > 0 ? Math.min(asked, elapsed) : elapsed;
  const base = { mode, level: live.l, ms, hints, record: false, coins: 0, paid: false };
  if (elapsed > SUDOKU.STALE_MS) return { ...base, reason: 'stale' };
  const fast = ms < SUDOKU.MIN_MS[live.l];
  if (mode === 'daily') {
    g.dd = { d: live.d, ms, h: hints, ...(fast || !ranked ? { x: 1 } : {}) };
    if (!fast && ranked) putBoard(state, live.d, gradeKey(p), [p.id, ms, hints], now);
  }
  if (fast) return { ...base, reason: 'fast' };
  g.n = Number(g.n || 0) + 1;
  (g.c ||= {})[live.l] = Number(g.c[live.l] || 0) + 1;
  if (!hints) (g.z ||= {})[live.l] = Number(g.z[live.l] || 0) + 1;
  if (mode === 'daily') markDay(g, live.d);
  // 신기록은 힌트를 쓰지 않은 판끼리 견준다.
  const best = Number(g.best?.[live.l] || 0), record = !hints && (!best || ms < best);
  if (record) (g.best ||= {})[live.l] = ms;
  const out = { ...base, record, first: record && !best, ...(best ? { before: best } : {}) }, today = dayKey(now);
  if (g.day !== today) { g.day = today; g.plays = 0; }
  if (g.plays >= SUDOKU.DAILY) return { ...out, reason: 'daily' };
  g.plays++;
  const coins = SUDOKU.COINS[live.l];
  addBonus(p, { xp: 0, coins, pet, now });
  return { ...out, paid: true, coins };
}
export const sudokuLine = r => `스도쿠 ${r.mode === 'daily' ? '오늘의 문제' : LEVELS[r.level].label} ${sudokuTime(r.ms)}${r.record ? ' · 신기록' : ''}${r.paid ? ` · ${r.coins}코인` : ''}`;

/* ---------- 오늘의 순위 ---------- */
// 한 줄 넣기: 그 날 · 그 학년의 작은 목록(30줄)만 고친다. 학생당 하루 한 번만 불린다(dd). 오래된 날짜는 넣을 때 지운다.
function putBoard(state, day, grade, row, now) {
  const oldest = dayKey(now - (SUDOKU.BOARD_DAYS - 1) * DAY_MS);
  const days = state.sudokuDaily = Object.fromEntries(Object.entries(state.sudokuDaily || {}).filter(([d]) => d >= oldest));
  if (day < oldest) return;
  const b = (days[day] ||= {})[grade] ||= { n: 0, r: [] };
  b.n++;
  b.r = [...b.r.filter(x => x[0] !== row[0]), row].sort((a, z) => a[1] - z[1]).slice(0, SUDOKU.BOARD_ROWS);
}
// 순위 보기(GET, 읽기만): 같은 학년 · 빠른 순 20명 + 내 줄. 비공개 학생은 이름을 가린다. back: 1이면 어제.
export function sudokuBoard(state, p, { back = 0, hidden = () => false, now = Date.now() } = {}) {
  const day = dayKey(now - (back ? DAY_MS : 0)), grade = gradeKey(p), b = state.sudokuDaily?.[day]?.[grade] || { n: 0, r: [] };
  const names = new Map(b.r.map(x => [x[0], null]));
  for (const x of state.profiles || []) if (names.has(x.id)) names.set(x.id, x);
  const rows = b.r.map(([pid, ms, hints]) => ({ x: names.get(pid), pid, ms, hints })).filter(r => r.x && r.x.active !== false).map((r, i) => {
    const me = r.pid === p.id, veil = !me && hidden(r.x);
    return { rank: i + 1, me, name: veil ? '비공개 학생' : r.x.display_name, school: veil ? '' : r.x.school || '', pet: veil ? null : r.x.avatar_key || null, ms: r.ms, hints: r.hints };
  });
  const dd = p.games?.sudoku?.dd, mine = rows.find(r => r.me);
  return {
    day, grade, level: dailyLevel(p), total: b.n, rows: rows.filter(r => r.rank <= SUDOKU.BOARD_TOP || r.me),
    me: mine ? { rank: mine.rank, ms: mine.ms, hints: mine.hints } : dd?.d === day ? { rank: null, ms: dd.ms, hints: dd.h, unranked: !!dd.x } : null
  };
}
