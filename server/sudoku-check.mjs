// V13.266 검사: 스도쿠(public/modules/sudoku-rules.js · sudoku.js, server/sudoku.mjs · sudoku-bank.mjs).
//   문제는 모두 답이 하나 · 난이도는 필요한 풀이 방법으로 · 답은 화면에 안 감 · 코인은 하루 3판, 같은 끝내기는 한 번만 · 순위는 작게.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUDOKU, LEVELS, LEVEL_KEYS, conflicts, remaining, isDone, isElementary, dailyLevel, sudokuTime, peersOf } from '../public/modules/sudoku-rules.js';
import { SUDOKU_BANK } from './sudoku-bank.mjs';
import { solutions, humanSolve, gradePuzzle, CLUES } from './sudoku-solve.mjs';
import { vary, dailyPuzzle, sudokuView, sudokuStart, sudokuLive, sudokuAsk, sudokuAnswer, sudokuFinish, sudokuBoard, sudokuLine } from './sudoku.mjs';
import { publicProfile } from './auth.mjs';
import { ACTIVITY_MODES } from './activity.mjs';
import { STATE_BUDGET_KB } from './perf-budget.mjs';
import { PRUNE_RULES } from './autoclean.mjs';
import { dayKey } from '../public/modules/core.js';
import { todayLeft, bestRows } from '../public/modules/playground-menu.js';
import { service } from './service.mjs';
import { testSeedState } from './test-seed.mjs';
import { hashToken } from './auth.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const seeded = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const fails = (fn, word, status) => { try { fn(); return false; } catch (err) { return String(err.message).includes(word) && (!status || err.status === status); } };
const WORDS = [['affect', '영향을 주다'], ['advance', '발전'], ['argue', '주장하다'], ['cause', '원인'], ['former', '전자'], ['medical', '의학의'], ['brave', '용감한'], ['calm', '차분한'], ['define', '규정하다'], ['legal', '법률의']].map(([word, meaning], i) => ({ id: `w${i}`, word, meaning, range_code: '1' }));
const MIN = 60000, T0 = Date.UTC(2026, 11, 24, 3), DAY = 86400000;
const answerOf = puzzle => solutions(puzzle, 1)[0];

export async function runSudokuChecks(assert) {
  // 1) 문제 은행.
  {
    const all = LEVEL_KEYS.flatMap(k => SUDOKU_BANK[k].map(x => [k, ...x]));
    assert(SUDOKU_BANK.easy.length >= 60 && SUDOKU_BANK.normal.length >= 80 && SUDOKU_BANK.hard.length >= 60 && new Set(all.map(x => x[1])).size === all.length, 'V13.266 스도쿠 문제 은행: 쉬움 60 · 보통 80 · 어려움 60개 이상, 겹치는 문제 없음');
    assert(all.every(([k, puzzle, solution]) => puzzle.length === LEVELS[k].size ** 2 && [...puzzle].every((ch, i) => ch === '.' || ch === solution[i]) && isDone([...solution].map(Number), LEVELS[k].size)), 'V13.266 은행의 답은 규칙에 맞고 문제의 숫자와 같다');
    const many = all.filter(([, puzzle, solution]) => { const s = solutions(puzzle, 2); return s.length !== 1 || s[0] !== solution; });
    assert(!many.length, `V13.266 모든 문제는 답이 하나뿐이다 (${all.length}개)`);
    assert(all.every(([k, puzzle]) => gradePuzzle(puzzle) === k), 'V13.266 난이도는 빈칸 수와 필요한 풀이 방법으로: 쉬움 6×6 · 보통은 줄과 상자를 같이 봐야 · 어려움은 짝 · 겹치는 줄 같은 방법이 꼭 필요(찍기 없음)');
    assert(SUDOKU_BANK.hard.every(([p]) => !humanSolve(p, { max: 1 }).solved) && SUDOKU_BANK.normal.every(([p]) => humanSolve(p, { max: 1 }).solved) && CLUES.hard[1] < CLUES.normal[0], 'V13.266 보통은 1단계 방법만으로 풀리고, 어려움은 1단계만으로는 안 풀린다');
    // 검사 도구 자체 시험: 답이 둘인 문제 · 답이 없는 문제를 잡아낸다.
    assert(solutions('.'.repeat(36), 2).length === 2 && solutions('11' + '.'.repeat(34), 2).length === 0 && gradePuzzle('.'.repeat(81)) === null, 'V13.266 답 세기 자체 시험(답이 여럿 · 없음)');
    // 숫자 · 줄 바꾸기로 늘려도 답은 하나, 난이도도 그대로.
    let ok = true; const looks = new Set();
    LEVEL_KEYS.forEach((k, n) => { for (let s = 0; s < 40; s++) { const base = SUDOKU_BANK[k][s], [p, a] = vary(base, s * 7919 + n), found = solutions(p, 2); ok &&= found.length === 1 && found[0] === a && gradePuzzle(p) === k && p !== base[0]; } });
    for (let s = 0; s < 200; s++) looks.add(vary(SUDOKU_BANK.easy[0], s)[0]);
    assert(ok && looks.size > 195, 'V13.266 숫자 · 줄을 바꿔 늘린 문제도 답이 하나 · 같은 난이도 · 모양은 판마다 다름');
  }
  // 2) 규칙.
  {
    const v = Array(36).fill(0); v[0] = 3; v[5] = 3; v[8] = 4; v[1] = 4; v[30] = 1;
    assert([...conflicts(v, 6)].sort((a, b) => a - b).join() === '0,1,5,8' && remaining(v, 6)[3] === 4 && peersOf(9)[0].length === 20 && peersOf(6)[0].length === 12, 'V13.266 겹친 숫자(같은 줄 · 같은 상자)와 남은 숫자 개수는 규칙으로만 계산한다');
    assert(sudokuTime(65000) === '1:05' && sudokuTime(3725000) === '1:02:05' && sudokuTime(0) === '0:00', 'V13.266 시간 표시');
    assert(['초5', '초6', '예비중1'].every(c => dailyLevel({ division: 'elementary', class_name: c }) === 'easy') && ['중1', '중3', '고1A', '예비고1'].every(c => dailyLevel({ class_name: c }) === 'normal') && isElementary({ class_name: '예비중1' }), 'V13.266 오늘의 스도쿠: 초등부 6×6, 중 · 고등 9×9 보통');
    assert(SUDOKU.DAILY === 3 && SUDOKU.COINS.easy === 5 && SUDOKU.COINS.normal === 10 && SUDOKU.COINS.hard === 15 && SUDOKU.HINTS === 3 && SUDOKU.STALE_MS === DAY, 'V13.266 보상 상수 한 곳: 하루 3판 · 5 · 10 · 15코인 · 힌트 3번 · 하루 유효');
  }
  // 3) 자유 판: 시작 · 이어서 · 끝 · 코인.
  {
    const p = { id: 's1', role: 'student', class_name: '초5', division: 'elementary' }, state = { profiles: [p] };
    const a = sudokuStart(p, { id: 'g1', mode: 'free', level: 'easy', now: T0, random: seeded(1) }), good = answerOf(a.puzzle);
    assert(a.size === 6 && a.puzzle.includes('.') && !JSON.stringify(a).includes(good) && !('solution' in a), 'V13.266 시작: 문제만 보내고 답은 보내지 않는다');
    assert(sudokuLive(p, 'g1', T0 + 5 * MIN).puzzle === a.puzzle && sudokuLive(p, 'g1', T0 + 5 * MIN).elapsed === 5 * MIN && sudokuView(p, T0).free.id === 'g1' && sudokuView(p, T0 + DAY + 1).free === null, 'V13.266 이어서 하기: 같은 문제와 지난 시간, 하루가 지나면 사라진다');
    const pub = publicProfile({ ...p, games: { ...p.games, match: { best: 1 } } });
    assert(!pub.games.sudoku && pub.games.match.best === 1 && p.games.sudoku.free, 'V13.266 하고 있는 판(은행 번호 · 힌트 답)은 학생 화면 프로필에 싣지 않는다');
    const wrong = good.replace(/^./, good[0] === '1' ? '2' : '1');
    assert(fails(() => sudokuFinish(state, p, { id: 'g1', board: wrong, playMs: MIN, now: T0 + MIN }), '맞지 않은 칸', 409) && fails(() => sudokuFinish(state, p, { id: 'g1', board: a.puzzle, now: T0 + MIN }), '맞지 않은 칸', 409) && p.games.sudoku.free, 'V13.266 끝날 때 서버가 다시 채점한다: 틀리면 판은 그대로');
    const r = sudokuFinish(state, p, { id: 'g1', board: good, playMs: 70000, now: T0 + 5 * MIN });
    assert(r.paid && r.coins === 5 && r.record && r.first && r.ms === 70000 && r.sudoku.left === 2 && r.sudoku.free === null && p.bonus.log.at(-1).c === 5, 'V13.266 쉬움 5코인, 자유 판 시간은 멈춘 시간을 뺀 푼 시간');
    const again = sudokuFinish(state, p, { id: 'g1', board: good, playMs: 70000, now: T0 + 6 * MIN });
    assert(again.again && again.coins === 5 && p.bonus.log.at(-1).c === 5 && p.games.sudoku.plays === 1, 'V13.266 같은 번호로 다시 보내면 같은 답, 코인은 한 번만');
    const play = (id, level, now, ms, playMs) => { const s = sudokuStart(p, { id, mode: 'free', level, now, random: seeded(now % 9973) }); return sudokuFinish(state, p, { id, board: answerOf(s.puzzle), playMs, now: now + ms }); };
    const fast = play('g2', 'normal', T0 + 10 * MIN, 30000, 25000), faked = play('g2b', 'normal', T0 + 11 * MIN, 30000, 9 * MIN);
    assert(!fast.paid && fast.reason === 'fast' && faked.reason === 'fast' && faked.ms === 30000 && !p.games.sudoku.best.normal, 'V13.266 사람이 할 수 없는 빠른 기록은 코인 · 기록 없음, 푼 시간은 서버가 잰 시간을 넘지 못한다');
    const n = play('g3', 'normal', T0 + 20 * MIN, 6 * MIN, 6 * MIN), h = play('g4', 'hard', T0 + 40 * MIN, 9 * MIN, 9 * MIN), over = play('g5', 'hard', T0 + 60 * MIN, 8 * MIN, 8 * MIN);
    assert(n.coins === 10 && h.coins === 15 && !over.paid && over.reason === 'daily' && over.coins === 0 && over.record, 'V13.266 보통 10 · 어려움 15코인, 하루 3판 뒤에는 코인 없이 기록만');
    assert(sudokuView(p, T0 + DAY).left === 3 && sudokuView(p, T0 + 70 * MIN).left === 0, 'V13.266 다음 날 다시 3판');
    const st = play('g6', 'easy', T0 + 2 * DAY, DAY + 1, MIN);
    assert(!st.paid && st.reason === 'stale', 'V13.266 하루 넘은 판은 무효');
    assert(fails(() => sudokuFinish(state, p, { id: 'nope', board: good }), '찾지 못했어요', 404) && fails(() => sudokuStart(p, { id: 'x', mode: 'free', level: 'expert', now: T0 }), '난이도'), 'V13.266 없는 판 · 없는 난이도는 거절');
    assert(sudokuLine(r) === '스도쿠 쉬움 1:10 · 신기록 · 5코인' && ACTIVITY_MODES.sudoku?.label === '스도쿠', 'V13.266 활동 기록 한 줄');
    const live = p.games.sudoku; sudokuStart(p, { id: 'y1', mode: 'free', level: 'hard', now: T0 }); sudokuStart(p, { id: 'y2', mode: 'daily', now: T0 });
    for (const id of ['y1', 'y2']) for (let i = 0; i < 3; i++) { const l = live.free.id === id ? live.free : live.daily, c = [...vary(SUDOKU_BANK[l.l][l.k], l.s)[0]].map((ch, x) => ch === '.' ? x : -1).filter(x => x >= 0)[i]; sudokuAsk(p, { id, cell: c, words: WORDS, now: T0, random: seeded(i + 1) }); if (i < 2) sudokuAnswer(p, { id, n: i + 1, pick: 0, now: T0 }); }
    assert(JSON.stringify(live).length < 1100, `V13.266 학생 기록은 작다(판 둘 · 힌트 여섯: ${JSON.stringify(live).length}바이트)`);
  }
  // 4) 단어 힌트.
  {
    const p = { id: 's2', role: 'student', class_name: '고1A', division: 'high' }, state = { profiles: [p] };
    const s = sudokuStart(p, { id: 'h1', mode: 'free', level: 'normal', now: T0, random: seeded(3) }), good = answerOf(s.puzzle), blanks = [...s.puzzle].map((ch, i) => ch === '.' ? i : -1).filter(i => i >= 0), given = [...s.puzzle].findIndex(ch => ch !== '.');
    const ask = (cell, now = T0 + 1000) => sudokuAsk(p, { id: 'h1', cell, words: WORDS, now, random: seeded(5) });
    assert(fails(() => ask(given), '빈칸') && fails(() => ask(NaN), '빈칸') && fails(() => ask(99), '빈칸') && fails(() => sudokuAsk(p, { id: 'h1', cell: blanks[0], words: WORDS.slice(0, 2), now: T0 }), '부족') && !p.games.sudoku.free.h.length, 'V13.266 힌트는 문제의 빈칸에만, 못 받은 힌트는 쓴 것으로 치지 않는다');
    const q = ask(blanks[0]), same = ask(blanks[1]), right = p.games.sudoku.free.h[0].w.i;
    assert(q.hints === 1 && q.question.options.length === 4 && new Set(q.question.options).size === 4 && !('answer' in q.question) && !('i' in q.question) && JSON.stringify(same.question) === JSON.stringify(q.question), 'V13.266 힌트 문제: 보기 4개, 정답은 보내지 않음, 답하기 전에는 같은 문제(새로 열어 고르지 못함)');
    assert(sudokuLive(p, 'h1', T0 + 2000).question.prompt === q.question.prompt, 'V13.266 이어서 하면 풀던 힌트 문제도 이어진다');
    const ok = sudokuAnswer(p, { id: 'h1', n: 1, pick: right, now: T0 + 3000 }), dup = sudokuAnswer(p, { id: 'h1', n: 1, pick: (right + 1) % 4, now: T0 + 3000 });
    assert(ok.ok && ok.value === Number(good[blanks[0]]) && ok.cell === blanks[0] && dup.ok && dup.value === ok.value, 'V13.266 맞히면 고른 칸을 채워 주고, 같은 번호를 다시 보내면 처음 결과 그대로');
    ask(blanks[1]); const r2 = p.games.sudoku.free.h[1].w.i, no = sudokuAnswer(p, { id: 'h1', n: 2, pick: (r2 + 1) % 4, now: T0 + 4000 });
    assert(!no.ok && no.value === null && no.answer === r2 && no.hints === 2, 'V13.266 틀리면 칸은 안 채우고 단어 정답을 보여 준다(그 힌트는 끝)');
    assert(fails(() => ask(blanks[0]), '이미'), 'V13.266 힌트로 채운 칸에는 다시 쓰지 않는다');
    ask(blanks[2]); sudokuAnswer(p, { id: 'h1', n: 3, pick: 0, now: T0 + 5000 });
    assert(fails(() => ask(blanks[3]), '3번까지', 409) && sudokuLive(p, 'h1', T0 + 6000).hints === 3 && sudokuLive(p, 'h1', T0 + 6000).filled.some(([c, v]) => c === blanks[0] && v === ok.value), 'V13.266 힌트는 한 판에 3번까지, 이어서 할 때 채운 칸도 돌아온다');
    const r = sudokuFinish(state, p, { id: 'h1', board: good, playMs: 5 * MIN, now: T0 + 6 * MIN });
    assert(r.hints === 3 && r.paid && !r.record && !p.games.sudoku.best, 'V13.266 힌트를 쓴 판도 코인은 받고, 신기록은 힌트 없는 판끼리');
  }
  // 5) 오늘의 스도쿠 · 순위.
  {
    const day = dayKey(T0), mk = (id, cls, extra = {}) => ({ id, role: 'student', display_name: `이름${id}`, class_name: cls, school: '학교', avatar_key: 'dog', division: /^초|^예비중/.test(cls) ? 'elementary' : 'high', ...extra });
    const a = mk('a', '고1A'), b = mk('b', '고1B', { ranking_public: false }), c = mk('c', '초5'), e = mk('e', '고1A'), state = { profiles: [a, b, c, e] };
    const s = [a, b, c].map((p, i) => sudokuStart(p, { id: `d${i}`, mode: 'daily', now: T0 + i * 1000 }));
    assert(s[0].puzzle === s[1].puzzle && s[0].level === 'normal' && s[2].size === 6 && dailyPuzzle(day, 'normal').s !== dailyPuzzle(dayKey(T0 + DAY), 'normal').s, 'V13.266 오늘의 스도쿠는 날짜로 정해지고 모두 같은 문제(초등부 6×6), 다음 날은 다른 문제');
    assert(sudokuStart(a, { id: 'other', mode: 'daily', now: T0 + 2 * MIN }).id === 'd0' && a.games.sudoku.daily.at === T0, 'V13.266 다시 시작을 눌러도 첫 시작 시각 그대로');
    const end = (p, i, at, playMs) => sudokuFinish(state, p, { id: `d${i}`, board: answerOf(s[i].puzzle), playMs, now: at });
    const ra = end(a, 0, T0 + 6 * MIN, 61000), rb = end(b, 1, T0 + 5 * MIN), rc = end(c, 2, T0 + 3 * MIN);
    assert(ra.ms === 6 * MIN && ra.mode === 'daily' && ra.coins === 10 && rc.coins === 5, 'V13.266 오늘의 스도쿠 시간은 서버가 잰 시작 ~ 끝(화면이 보낸 시간은 안 봄), 코인은 난이도대로');
    assert(fails(() => sudokuStart(a, { id: 'z', mode: 'daily', now: T0 + 9 * MIN }), '이미 다 풀었어요', 409) && sudokuView(a, T0 + 9 * MIN).daily.done.ms === 6 * MIN, 'V13.266 하루 한 번: 첫 완료 기록만');
    const frozen = JSON.stringify(state), board = sudokuBoard(state, a, { now: T0 + 10 * MIN, hidden: x => x.ranking_public === false });
    assert(board.rows.length === 2 && board.rows[0].name === '비공개 학생' && !board.rows[0].school && board.rows[1].me && board.me.rank === 2 && board.total === 2 && board.grade === '고1' && JSON.stringify(state) === frozen, 'V13.266 순위는 같은 학년끼리 빠른 순, 비공개 학생은 이름을 가림, 보기만 한다');
    assert(!JSON.stringify(board).includes('"b"') && sudokuBoard(state, c, { now: T0 + 10 * MIN }).rows.length === 1 && sudokuBoard(state, a, { now: T0 + DAY, back: 1 }).rows.length === 2 && sudokuBoard(state, a, { now: T0 + DAY }).rows.length === 0, 'V13.266 다른 학년은 따로, 어제 순위도 볼 수 있다, 학생 id는 보내지 않는다');
    const pv = sudokuStart(e, { id: 'pv', mode: 'daily', now: T0 }); sudokuFinish(state, e, { id: 'pv', board: answerOf(pv.puzzle), ranked: false, now: T0 + 4 * MIN });
    assert(state.sudokuDaily[day]['고1'].n === 2 && sudokuBoard(state, e, { now: T0 + 5 * MIN }).me.unranked, 'V13.266 미리보기 계정은 순위에 안 들어간다');
    // 인원 상한 · 날짜 정리.
    const big = { profiles: [] };
    for (let d = 0; d < 6; d++) for (const cls of ['초1', '초2', '초3', '초4', '초5', '초6', '예비중1', '중1', '중2', '중3', '예비고1', '고1A', '고2', '고3']) for (let i = 0; i < 45; i++) {
      const p = mk(`00000000-0000-4000-8000-${String(d * 1000 + i).padStart(12, '0')}`, cls), at = T0 + d * DAY, x = sudokuStart(p, { id: 'q', mode: 'daily', now: at });
      p.games.sudoku.daily.h = []; big.last ||= {}; const good = big.last[`${d}${x.level}`] ||= answerOf(x.puzzle);
      sudokuFinish(big, p, { id: 'q', board: good, now: at + 2 * MIN + i * 1000 });
    }
    const kb = JSON.stringify(big.sudokuDaily).length / 1024, days = Object.keys(big.sudokuDaily);
    assert(days.length === SUDOKU.BOARD_DAYS && Object.values(big.sudokuDaily).every(g => Object.values(g).every(x => x.r.length === 30 && x.n === 45)) && kb < STATE_BUDGET_KB.sudokuDaily && PRUNE_RULES.sudokuDaily.kind === 'fixed', `V13.266 순위 묶음: 학년마다 30명 · 3일치만(14개 학년이 다 차도 ${Math.round(kb)}KB, 예산 ${STATE_BUDGET_KB.sudokuDaily}KB)`);
    const t = performance.now(); for (let i = 0; i < 200; i++) { const p = mk(`t${i}`, '고1A'), x = sudokuStart(p, { id: 'q', mode: 'free', level: 'hard', now: T0 }); sudokuAsk(p, { id: 'q', cell: x.puzzle.indexOf('.'), words: WORDS, now: T0 }); }
    const each = (performance.now() - t) / 200;
    assert(each < 5, `V13.266 시작 + 힌트 계산은 가볍다(한 번 ${each.toFixed(2)}ms): 요청 안에서 문제를 새로 만들지 않는다`);
  }
  // 6) 서버 길(실제 service): 시작 → 힌트 → 끝 → 순위, 권한.
  {
    const state = await testSeedState(), p = state.profiles.find(x => x.username === 'ts2');
    state.tokens.push({ hash: hashToken('sd-token'), user_id: p.id, expires_at: Date.now() + DAY }, { hash: hashToken('sd-teacher'), user_id: 'test-teacher', expires_at: Date.now() + DAY });
    const call = (method, path, body = {}, token = 'sd-token') => service(state, method, path, body, token);
    const s = await call('POST', '/games/sudoku/start', { mode: 'daily' }), cell = s.puzzle.indexOf('.');
    const none = await call('POST', '/games/sudoku/hint', { id: s.id, cell, range_codes: [] }).then(() => '', e => e.message);
    const q = await call('POST', '/games/sudoku/hint', { id: s.id, cell, range_codes: ['24'] }), a = await call('POST', '/games/sudoku/hint', { id: s.id, n: 1, pick: 0 });
    assert(none.includes('단어가 준비되면') && q.question.options.length === 4 && typeof a.ok === 'boolean' && (await call('GET', '/games/sudoku/live', { id: s.id })).hints === 1, 'V13.266 서버 길: 단어가 없으면 힌트만 안 되고, 있으면 내 범위 단어로 문제');
    p.games.sudoku.daily.at -= 5 * MIN;
    const before = (await call('GET', '/bootstrap')).stats.points_balance, r = await call('POST', '/games/sudoku/finish', { id: s.id, board: answerOf(s.puzzle) }), twice = await call('POST', '/games/sudoku/finish', { id: s.id, board: answerOf(s.puzzle) }), boot = await call('GET', '/bootstrap');
    assert(r.paid && r.points_balance === before + 10 && twice.again && twice.points_balance === before + 10 && boot.stats.points_balance === before + 10 && boot.rewards.sudoku.left === 2 && !boot.profile.games?.sudoku, 'V13.266 서버 길: 코인이 한 번만 들어오고, 첫 화면에는 남은 판만(하고 있는 판의 비밀은 없음)');
    assert((await call('GET', '/games/sudoku/board')).me.rank === 1 && p.activity.at(-1).k === 'sudoku' && await call('POST', '/games/sudoku/start', {}, 'sd-teacher').then(() => false, e => e.status === 403), 'V13.266 순위는 GET, 활동 기록에 남고, 선생님 계정은 못 한다');
  }
  // 7) 연결 · 화면.
  {
    const app = source('../public/app.js'), games = source('../public/modules/arcade-games.js'), arcade = source('../public/modules/arcade.js'), ui = source('../public/modules/sudoku.js'), css = source('../public/v13266.css'), build = source('./build-assets.mjs'), svc = source('./service.mjs');
    assert(app.includes("d.action === 'sudoku-open'") && games.includes('data-action="sudoku-open"') && games.includes('${sudokuCard(A)}') && arcade.includes('${sudokuCard(A)}') && source('../public/modules/teacher-activity.js').includes("sudoku: ['🔢', '스도쿠']") && build.includes('"v13266.css"') && source('../docs/app-audit.mjs').includes("'s-game-sudoku-play'"), 'V13.266 놀이터 카드(SVG 그림) · 선생님 활동 목록 · CSS · 화면 점검 장면');
    assert(todayLeft({ sudoku: { left: 2 } }, false, 'arcade').some(x => x[0] === '스도쿠' && x[1] === 2) && bestRows({ sudoku: { best: { easy: 61000, normal: 300000 } } }, false).some(x => x[1] === '스도쿠' && x[2] === '최고 시간 · 보통' && x[3] === '5:00'), 'V13.266 놀이터 오늘 남은 판 · 기록 탭');
    assert(svc.includes("path === '/games/sudoku/board' && method === 'GET'") && svc.includes("path === '/games/sudoku/live' && method === 'GET'") && [...ui.matchAll(/api\([`']([^`'?$]+)/g)].map(m => m[1]).every(x => ['/games/sudoku/start', '/games/sudoku/live', '/games/sudoku/hint', '/games/sudoku/finish', '/games/sudoku/board'].includes(x)), 'V13.266 서버 요청은 시작 · 힌트 · 끝과 보기 GET뿐(한 칸마다 보내지 않음)');
    const pub = [ui, source('../public/modules/sudoku-rules.js')].join('');
    assert(!pub.includes('sudoku-bank') && !pub.includes('SUDOKU_BANK') && !source('../public/sw.js').includes('sudoku-bank'), 'V13.266 문제 은행(답)은 화면 파일에 없다');
    assert(ui.includes('class="session-app sd-app"') && ['clearInterval(W.clock)', "document.removeEventListener('keydown', onKey)", "document.removeEventListener('visibilitychange', onVisibility)", "window.removeEventListener('pagehide', saveGame)", "window.removeEventListener('online', onOnline)", 'W.timers.forEach(clearTimeout)'].every(x => ui.includes(x)), 'V13.266 맨 바깥 .session-app(푸는 도중 새로고침 안 함), 나갈 때 타이머 · 이벤트 정리');
    assert(ui.includes('data-sd="retry"') && ui.includes('RETRY_MS') && ui.includes('localStorage.removeItem(key)') && ui.includes('단어 준비 중') && ui.includes("'겹친 숫자") && css.includes('content:"!"') && css.includes('prefers-reduced-motion:reduce'), 'V13.266 끊기면 같은 번호로 다시 보내기 · 오래된 저장 지움 · 단어 준비 중 안내 · 겹친 숫자는 색과 느낌표 · 움직임 줄이기');
  }
}
