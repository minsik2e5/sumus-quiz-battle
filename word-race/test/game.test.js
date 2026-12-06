import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, sanitizeConfig } from '../src/game.js';

// 가짜 시계·타이머
function rig() {
  let t = 1_000_000;
  const timers = new Map();
  let seq = 0;
  const sent = [];
  let seed = 12345;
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
      timers.delete(best[0]);
      t = best[1].at;
      best[1].fn();
    }
    t = end;
  };
  const hostMsgs = (out, type) => out.filter((o) => o.to === 'host' && o.msg.t === type).map((o) => o.msg);
  return { g, advance, sent, hostMsgs, timers, get t() { return t; } };
}

const WORDS = [
  ['apple', '사과'], ['school', '학교'], ['friend', '친구'], ['water', '물'], ['river', '강'],
].map(([word, meaning], i) => ({ id: `w${i}`, word, meaning, pos: '명', pic: '' }));

function startGame(r, extra = {}) {
  const { g } = r;
  g.host({ t: 'setup', config: { kinds: ['mc_en_ko'], words: WORDS, count: 3, boardEvery: 0, triviaEvery: 0, order: 'sequential', ...extra } });
  const a = g.join({ name: '홍길동' }).pid;
  const b = g.join({ name: '김하나' }).pid;
  g.host({ t: 'start' });
  r.advance(3000);
  return { a, b };
}

test('설정: autoSec 3..15 기본 6, finalBoost 기본 true', () => {
  assert.equal(sanitizeConfig({}).autoSec, 6);
  assert.equal(sanitizeConfig({ autoSec: 1 }).autoSec, 3);
  assert.equal(sanitizeConfig({ autoSec: 99 }).autoSec, 15);
  assert.equal(sanitizeConfig({}).finalBoost, true);
  assert.equal(sanitizeConfig({ finalBoost: false }).finalBoost, false);
});

test('마지막 문제: final/x2 표시 + 점수 2배 (재접속 스냅샷에도)', () => {
  const r = rig();
  const { a, b } = startGame(r);
  const { g } = r;
  const answerRight = (pid) => g.player(pid, { t: 'answer', qi: g.qi, choice: g.q.answer });
  const qMsgs = (out) => out.filter((o) => o.msg.t === 'question');
  assert.equal(qMsgs(r.sent)[0].msg.final, undefined);
  // 1, 2번: 바로 정답 → 같은 rem 이면 같은 점수
  answerRight(a); answerRight(b);
  const g1 = g.players.get(a).lastGain;
  assert.equal(qMsgs(g.host({ t: 'next' }))[0].msg.final, undefined);
  answerRight(a); answerRight(b);
  // 3번(마지막)
  const lastQ = qMsgs(g.host({ t: 'next' }));
  assert.equal(lastQ.length, 2);
  for (const o of lastQ) { assert.equal(o.msg.final, true); assert.equal(o.msg.x2, true); }
  const hello = g.hello()[0].msg;
  assert.equal(hello.question.final, true);
  assert.equal(hello.question.x2, true);
  const wel = g.join({ pid: a }).out.find((o) => o.msg.t === 'welcome').msg;
  assert.equal(wel.question.x2, true);
  g.player(a, { t: 'answer', qi: g.qi, choice: g.q.answer });
  const out = g.player(b, { t: 'answer', qi: g.qi, choice: (g.q.answer + 1) % 4 });
  const p = g.players.get(a);
  // 3연속부터 +100 → (base+speed+100)*2
  assert.equal(p.lastGain, (g1 + 100) * 2);
  const rev = out.find((o) => o.to === 'host' && o.msg.t === 'reveal').msg;
  assert.equal(rev.x2, true);
  assert.equal(rev.last, true);
});

test('finalBoost 끄면 x2 없음', () => {
  const r = rig();
  startGame(r, { finalBoost: false, count: 1 });
  const q = r.sent.find((o) => o.to === 'host' && o.msg.t === 'question').msg;
  assert.equal(q.final, true);
  assert.equal(q.x2, undefined);
});

test('reveal.ranking 에 prevRank', () => {
  const r = rig();
  const { a, b } = startGame(r);
  const out = [];
  out.push(...r.g.player(a, { t: 'answer', qi: 0, choice: r.g.q.answer }));
  out.push(...r.g.player(b, { t: 'answer', qi: 0, choice: (r.g.q.answer + 1) % 4 }));
  const rev = out.find((o) => o.to === 'host' && o.msg.t === 'reveal').msg;
  for (const x of rev.ranking) assert.ok('prevRank' in x && x.prevRank === 1);
  for (const x of rev.results) assert.ok('streak' in x);
});

test('auto: autoSec 뒤 자동 다음, setAuto 로 켜고 끄기', () => {
  const r = rig();
  const { a, b } = startGame(r, { auto: true, autoSec: 4 });
  const { g } = r;
  let out = [...g.player(a, { t: 'answer', qi: 0, choice: 0 }), ...g.player(b, { t: 'answer', qi: 0, choice: 1 })];
  const rev = out.find((o) => o.msg.t === 'reveal').msg;
  assert.equal(rev.autoEndsAt, r.t + 4000);
  r.advance(3900);
  assert.equal(g.phase, 'reveal');
  r.advance(200);
  assert.equal(g.phase, 'question');
  assert.equal(g.qi, 1);
  // 끄기 → 정답공개에서 멈춤
  out = g.host({ t: 'setAuto', on: false });
  assert.deepEqual(r.hostMsgs(out, 'auto')[0], { t: 'auto', on: false, sec: 4, now: r.t });
  g.host({ t: 'skip' });
  assert.equal(g.phase, 'reveal');
  r.advance(20000);
  assert.equal(g.phase, 'reveal');
  // 정답공개 중 켜기 → sec 초 뒤 다음
  out = g.host({ t: 'setAuto', on: true, sec: 3 });
  const am = r.hostMsgs(out, 'auto')[0];
  assert.equal(am.on, true); assert.equal(am.sec, 3); assert.equal(am.endsAt, r.t + 3000);
  r.advance(3001);
  assert.equal(g.phase, 'question');
  assert.equal(g.qi, 2);
  // 문제 중에 끄기는 문제 타이머를 건드리지 않음
  g.host({ t: 'setAuto', on: false });
  r.advance(60000);
  assert.equal(g.phase, 'reveal');
  // 정답공개 중 켰다 바로 끄기 → 타이머 취소
  g.host({ t: 'setAuto', on: true, sec: 99 });
  assert.equal(g.config.autoSec, 15);
  g.host({ t: 'setAuto', on: false });
  r.advance(60000);
  assert.equal(g.phase, 'reveal');
  // 일시정지 중에는 켜도 예약 안 함, 다시 시작하면 예약
  g.host({ t: 'setAuto', on: true, sec: 5 });
  g.host({ t: 'pause' });
  assert.equal(g.paused, true);
  r.advance(60000);
  assert.equal(g.phase, 'reveal');
  out = g.host({ t: 'resume' });
  assert.ok(r.hostMsgs(out, 'resumed')[0].autoEndsAt);
  r.advance(5001);
  assert.equal(g.phase, 'final');
});

test('응원: 정해진 단계·종류만, 1초에 1번', () => {
  const r = rig();
  const { g } = r;
  g.host({ t: 'setup', config: { kinds: ['mc_en_ko'], words: WORDS, count: 2, order: 'sequential' } });
  const a = g.join({ name: '이두리' }).pid;
  let out = g.player(a, { t: 'cheer', kind: 'heart' });
  assert.deepEqual(out.map((o) => [o.to, o.msg.t, o.msg.pid, o.msg.kind]), [['host', 'cheer', a, 'heart']]);
  assert.equal(g.player(a, { t: 'cheer', kind: 'clap' }).length, 0);   // 1초 안 → 버림
  r.advance(1000);
  assert.equal(g.player(a, { t: 'cheer', kind: 'clap' }).length, 1);
  r.advance(1000);
  assert.equal(g.player(a, { t: 'cheer', kind: 'poop' }).length, 0);    // 모르는 종류
  const v = g.version;
  g.host({ t: 'start' });
  r.advance(3000);
  r.advance(1000);
  assert.equal(g.phase, 'question');
  assert.equal(g.player(a, { t: 'cheer', kind: 'fire' }).length, 0);    // 문제 중엔 안 됨
  g.host({ t: 'skip' });
  r.advance(1000);
  assert.equal(g.player(a, { t: 'cheer', kind: 'laugh' })[0].msg.kind, 'laugh');
  assert.ok(g.version > v);
});

test('문제별 정답 수 기록 (q.stat)', () => {
  const r = rig();
  const { a, b } = startGame(r, { count: 2 });
  const { g } = r;
  g.player(a, { t: 'answer', qi: 0, choice: g.q.answer });
  g.player(b, { t: 'answer', qi: 0, choice: (g.q.answer + 1) % 4 });
  assert.deepEqual(g.questions[0].stat, { ok: 1, of: 2 });
  g.host({ t: 'next' });
  g.host({ t: 'skip' });
  assert.deepEqual(g.questions[1].stat, { ok: 0, of: 2 });
});
