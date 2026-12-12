// 중간 종료: 교사가 "끝내기"를 눌렀을 때 푼 문제가 절반 미만이면 포인트 없음 (4가지 방식 + Academy 기록)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { hasSqlite, newAcademy } from './helpers/academy-rig.js';

function rig() {
  let t = 1_000_000, seq = 0, seed = 777;
  const timers = new Map(), sent = [];
  const g = new Game({
    now: () => t,
    setTimer: (fn, ms) => { const h = ++seq; timers.set(h, { fn, at: t + ms }); return h; },
    clearTimer: (h) => timers.delete(h),
    random: () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296),
    onOutput: (out) => sent.push(...out),
  });
  const advance = (ms) => {
    const end = t + ms;
    for (;;) {
      let best = null;
      for (const [h, x] of timers) if (x.at <= end && (!best || x.at < best[1].at)) best = [h, x];
      if (!best) break;
      timers.delete(best[0]); t = best[1].at; best[1].fn();
    }
    t = end;
  };
  return { g, advance, sent };
}
const W = Array.from({ length: 10 }, (_, i) => ({ id: `e${i}`, word: `word${i}`, meaning: `뜻${i}`, pos: '명', pic: '' }));
const NAMES = ['홍길동', '김하나', '이두리'];

function start(style, count = 6) {
  const r = rig(); const { g } = r;
  for (const k of ['host', 'player']) { const f = g[k].bind(g); g[k] = (...x) => { const o = f(...x); if (Array.isArray(o)) r.sent.push(...o); return o; }; }
  g.host({ t: 'setup', config: { style, kinds: ['mc_en_ko'], words: W, count, boardEvery: 0, triviaEvery: 0, order: 'sequential', lives: 3 } });
  const pids = NAMES.map((name) => g.join({ name }).pid);
  g.host({ t: 'start' });
  r.advance(3000);
  return { r, g, pids };
}
// 한 문제를 끝까지 (모두 오답으로 → 골든벨·보스는 상황이 달라지니 호출자가 정함)
const answer = (g, pids, ok) => { for (const pid of pids) g.player(pid, { t: 'answer', qi: g.qi, choice: ok ? g.q.answer : (g.q.answer + 1) % 4 }); };
const finals = (r) => r.sent.filter((o) => o.msg.t === 'final');

for (const style of ['classic', 'bell', 'race', 'boss']) {
  test(`${style}: 절반 미만(6문제 중 2문제)에서 끝내면 중간 종료`, () => {
    const { r, g, pids } = start(style);
    answer(g, pids, true); g.host({ t: 'next' });      // 1번 끝
    answer(g, pids, true); g.host({ t: 'next' });      // 2번 끝 → 3번 진행 중
    assert.equal(g.phase, 'question');
    assert.equal(g.solvedCount(), 2);
    r.sent.length = 0;
    g.host({ t: 'end' });
    assert.equal(g.phase, 'final');
    assert.equal(g.earlyEnd, true);
    assert.equal(g.solved, 2);
    const hf = finals(r).find((o) => o.to === 'host').msg;
    assert.deepEqual(hf.early, { solved: 2, total: 6 });
    const pf = finals(r).find((o) => o.to === pids[0]).msg;
    assert.deepEqual(pf.early, { solved: 2, total: 6 });
    // 새로고침(hello)해도 안내가 남는다 + 스냅샷 복구
    assert.equal(g.snapshot().earlyEnd, true);
    const g2 = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), { now: () => 0, setTimer: () => 0, clearTimer() {}, random: Math.random, onOutput() {} });
    assert.equal(g2.earlyEnd, true); assert.equal(g2.solved, 2);
  });

  test(`${style}: 절반 이상(6문제 중 3문제)에서 끝내면 정상 종료`, () => {
    const { r, g, pids } = start(style);
    for (let i = 0; i < 3; i++) { answer(g, pids, true); if (g.phase === 'reveal') g.host({ t: 'next' }); if (g.phase === 'final') break; }
    if (g.phase === 'final') { assert.equal(g.earlyEnd, false); return; }   // 보스를 일찍 쓰러뜨림 등 → 이미 정상 종료
    // 3번째 정답 공개 후 상태: 끝낸 문제 수 3 (= 절반)
    g.host({ t: 'end' });
    assert.equal(g.phase, 'final');
    assert.equal(g.earlyEnd, false);
    assert.equal(finals(r).some((o) => o.msg.early), false);
  });
}

test('마지막 문제까지 가서 끝나면 정상 종료', () => {
  const { g, pids } = start('classic', 2);
  answer(g, pids, true); g.host({ t: 'next' });
  answer(g, pids, true); g.host({ t: 'next' });
  assert.equal(g.phase, 'final'); assert.equal(g.earlyEnd, false);
});

test('보스를 일찍 쓰러뜨리고 끝내면 정상 종료', () => {
  const { g, pids } = start('boss', 10);
  g.bossKo = true; g.bossHp = 0;                 // 1번 문제 중 퇴치된 상태로 만든다
  answer(g, pids, true);
  assert.equal(g.phase === 'reveal' || g.phase === 'final', true);
  if (g.phase === 'reveal') g.host({ t: 'end' });
  assert.equal(g.phase, 'final'); assert.equal(g.earlyEnd, false);
});

test('로비에서 "끝내기"는 아무 일도 없다 · 다시 시작하면 중간 종료 표시가 사라진다', () => {
  const { g, pids } = start('classic');
  g.host({ t: 'end' });
  assert.equal(g.earlyEnd, true);
  g.host({ t: 'restart' });
  assert.equal(g.earlyEnd, false); assert.equal(g.phase, 'lobby');
});

const skip = !hasSqlite && 'node:sqlite 가 없는 node 버전';
test('Academy: 중간 종료 기록은 포인트·순위·통계에서 빠지고 early 로 남는다', { skip }, async () => {
  const { call } = await newAcademy();
  const { token } = await call('/api/teacher/login', { password: 'test-pass-1' });
  const { id: classId } = await call('/api/teacher/class', { name: '테스트반' }, token);
  await call('/api/teacher/students', { classId, lines: '1 홍길동\n2 김하나' }, token);
  const st = await call('/api/teacher/state', undefined, token);
  const sid = st.students.find((s) => s.name === '홍길동').id;
  const base = { teacherToken: token, classId, code: 'ABCD', mode: 'solo', title: '테스트 게임', players: 2, questions: 10, prizes: { first: 40 } };
  const r = await call('/internal/record', { ...base, gameId: 'early1', early: true, solved: 3, results: [{ studentId: sid, rank: 1, of: 2, score: 300, correct: 3, total: 10, points: 99 }] }, token);
  assert.equal(r.ok, true); assert.deepEqual(r.awards, []);
  const after = await call('/api/teacher/state', undefined, token);
  const me = after.students.find((s) => s.name === '홍길동');
  assert.equal(me.points, 0); assert.equal(me.games, 0);
  const list = await call('/api/teacher/games?classId=' + classId, undefined, token);
  assert.equal(list.games[0].early, true); assert.equal(list.games[0].solved, 3);
  const detail = await call('/api/teacher/game?id=early1', undefined, token);
  assert.equal(detail.game.early, true); assert.deepEqual(detail.results, []);
  const hist = await call('/api/teacher/history?id=' + sid, undefined, token);
  assert.equal(hist.games.length, 0);
  // 정상 게임은 그대로 지급
  const ok = await call('/internal/record', { ...base, gameId: 'ok1', results: [{ studentId: sid, rank: 1, of: 2, score: 300, correct: 3, total: 10, points: 40 }] }, token);
  assert.equal(ok.awards[0].points, 40);
  const l2 = await call('/api/teacher/games?classId=' + classId, undefined, token);
  assert.equal(l2.games.find((g) => g.id === 'ok1').early, false);
});
