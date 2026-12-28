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

// ───────── 골든벨 ─────────
function bellGame(r, n = 3, extra = {}) {
  const { g } = r;
  // 호출 결과(출력)도 r.sent 에 모으기
  for (const k of ['host', 'player', 'join']) { const f = g[k].bind(g); g[k] = (...x) => { const o = f(...x); if (Array.isArray(o)) r.sent.push(...o); return o; }; }
  const W = Array.from({ length: 8 }, (_, i) => ({ id: `b${i}`, word: `word${i}`, meaning: `뜻${i}`, pos: '명', pic: '' }));
  g.host({ t: 'setup', config: { style: 'bell', lives: 2, kinds: ['mc_en_ko', 'type_en'], words: W, count: 8, order: 'sequential', ...extra } });
  const names = ['홍길동', '김하나', '이두리', '박세찬'];
  const pids = names.slice(0, n).map((name) => g.join({ name }).pid);
  g.host({ t: 'start' });
  r.advance(3000);
  return pids;
}
const answerQ = (g, pid, ok) => {
  const q = g.q;
  if (q.choices) g.player(pid, { t: 'answer', qi: q.qi, choice: ok ? q.answer : (q.answer + 1) % 4 });
  else g.player(pid, { t: 'answer', qi: q.qi, text: ok ? q.word : 'zzz' });
};

test('골든벨: 설정 (개인전 고정, 판/상식 없음, 쉬운 문제 먼저)', () => {
  const c = sanitizeConfig({ style: 'bell', mode: 'team', boardEvery: 3, triviaEvery: 2, lives: 9 });
  assert.equal(c.mode, 'solo');
  assert.equal(c.boardEvery, 0);
  assert.equal(c.triviaEvery, 0);
  assert.equal(c.lives, 3);
  assert.equal(sanitizeConfig({}).style, 'classic');
  const r = rig();
  bellGame(r);
  const kinds = r.g.questions.map((q) => q.kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => (a === 'type_en') - (b === 'type_en')));
});

test('골든벨: 틀리면 목숨 -1, 0이면 탈락, 모두 틀리면 봐줌', () => {
  const r = rig();
  const { g } = r;
  const [a, b, c] = bellGame(r);
  // Q1: a 정답, b·c 오답 → b,c 목숨 1
  answerQ(g, a, true); answerQ(g, b, false); answerQ(g, c, false);
  assert.equal(g.phase, 'reveal');
  assert.deepEqual([a, b, c].map((p) => g.players.get(p).lives), [2, 1, 1]);
  assert.equal(g.lastReveal.bell.lost.length, 2);
  g.host({ t: 'next' });
  // Q2: 모두 틀림 → 아무도 안 잃음
  answerQ(g, a, false); answerQ(g, b, false); answerQ(g, c, false);
  assert.equal(g.lastReveal.bell.safe, true);
  assert.deepEqual([a, b, c].map((p) => g.players.get(p).lives), [2, 1, 1]);
  g.host({ t: 'next' });
  // Q3: a,b 정답, c 안 냄(온라인) → c 탈락
  answerQ(g, a, true); answerQ(g, b, true);
  r.advance(60_000);
  assert.equal(g.phase, 'reveal');
  assert.equal(g.players.get(c).out, true);
  assert.deepEqual(g.lastReveal.bell.out, [c]);
  assert.equal(g.lastReveal.bell.alive, 2);
  // 순위: 탈락자가 꼴찌
  assert.equal(g.lastReveal.ranking.at(-1).pid, c);
  assert.equal(g.lastReveal.ranking.at(-1).out, true);
  g.host({ t: 'next' });
  // Q4: 탈락자는 연습 — 안 내도 기다리지 않음, 점수 없음
  const before = g.players.get(c).score;
  answerQ(g, a, true); answerQ(g, b, true);
  assert.equal(g.phase, 'reveal');
  g.host({ t: 'next' });
  answerQ(g, c, true); answerQ(g, a, true); answerQ(g, b, true);
  assert.equal(g.players.get(c).score, before);
  const res = r.sent.filter((o) => o.to === c && o.msg.t === 'result').at(-1).msg;
  assert.equal(res.bell.practice, true);
  assert.equal(res.ok, true);
});

test('골든벨: 패자부활전 — 탈락자만, 맞히면 목숨 1개로 돌아옴', () => {
  const r = rig();
  const { g } = r;
  const [a, b, c] = bellGame(r, 3, { lives: 1 });
  answerQ(g, a, true); answerQ(g, b, false); answerQ(g, c, true);
  assert.equal(g.players.get(b).out, true);
  g.host({ t: 'revive' });
  assert.equal(g.reviveNext, true);
  g.host({ t: 'next' });
  assert.equal(g.q.revive, true);
  const pq = r.sent.filter((o) => o.to === 'players' && o.msg.t === 'question').at(-1).msg;
  assert.equal(pq.revive, true);
  // 살아있는 친구는 안 기다림: 탈락자 b 만 내면 바로 공개
  const sa = g.players.get(a).score;
  answerQ(g, b, true);
  assert.equal(g.phase, 'reveal');
  assert.equal(g.players.get(b).out, false);
  assert.equal(g.players.get(b).lives, 1);
  assert.deepEqual(g.lastReveal.bell.revived, [b]);
  assert.equal(g.players.get(a).lives, 1);   // 살아있는 친구는 안 잃음
  assert.equal(g.players.get(a).score, sa);
  // 다음은 보통 문제
  g.host({ t: 'next' });
  assert.ok(!g.q.revive);
});

test('골든벨: 1명 남으면 끝 + 우승자, 늦게 온 친구는 관객석, 스냅샷 복구', () => {
  const r = rig();
  const { g } = r;
  const [a, b] = bellGame(r, 2, { lives: 1 });
  const late = g.join({ name: '강바다' }).pid;
  assert.equal(g.players.get(late).out, true);
  answerQ(g, a, true); answerQ(g, b, false);
  assert.equal(g.lastReveal.bell.over, true);
  const snap = JSON.parse(JSON.stringify(g.snapshot()));
  const g2 = Game.restore(snap, {});
  assert.equal(g2.players.get(b).out, true);
  assert.equal(g2.bellStart, 3 - 1);
  g.host({ t: 'next' });
  assert.equal(g.phase, 'final');
  const f = r.hostMsgs(r.sent, 'final').at(-1);
  assert.deepEqual(f.bell.winners, [a]);
  assert.equal(f.podium[0], a);
  const pf = r.sent.filter((o) => o.to === a && o.msg.t === 'final').at(-1).msg;
  assert.equal(pf.bell.win, true);
  const bf = r.sent.filter((o) => o.to === b && o.msg.t === 'final').at(-1).msg;
  assert.equal(bf.bell.win, false);
  assert.equal(bf.bell.lasted, 0);
});

// ───────── 카트 레이스 ─────────
test('카트: 정답 거리·3연속 부스트·따라잡기·빙글·앞 친구 거리', () => {
  const r = rig();
  const { g } = r;
  for (const k of ['host', 'player']) { const f = g[k].bind(g); g[k] = (...x) => { const o = f(...x); if (Array.isArray(o)) r.sent.push(...o); return o; }; }
  const c = sanitizeConfig({ style: 'race', mode: 'team', boardEvery: 5, finalBoost: true });
  assert.equal(c.mode, 'solo'); assert.equal(c.boardEvery, 0); assert.equal(c.finalBoost, false);
  const W = Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, word: `word${i}`, meaning: `뜻${i}`, pos: '명', pic: '' }));
  g.host({ t: 'setup', config: { style: 'race', kinds: ['mc_en_ko'], words: W, count: 6, order: 'sequential' } });
  const [a, b, d] = ['홍길동', '김하나', '이두리'].map((name) => g.join({ name }).pid);
  g.host({ t: 'start' });
  r.advance(3000);
  const ans = (pid, ok) => g.player(pid, { t: 'answer', qi: g.qi, choice: ok ? g.q.answer : (g.q.answer + 1) % 4 });
  // Q1: a 바로 정답(빠름) → 10 + 4 ≈ 14m, b 오답(빙글), d 안 냄 → 시간 끝
  ans(a, true); ans(b, false); r.advance(60_000);
  assert.equal(g.phase, 'reveal');
  const ra = g.lastReveal.results.find((x) => x.pid === a).race;
  assert.equal(ra.d, 14); assert.equal(ra.boost, false);
  assert.equal(g.lastReveal.results.find((x) => x.pid === b).race.spin, true);
  assert.equal(g.lastReveal.results.find((x) => x.pid === d).race.idle, true);
  assert.equal(g.players.get(b).score, 0);
  const resB = r.sent.filter((o) => o.to === b && o.msg.t === 'result').at(-1).msg;
  assert.equal(resB.race.ahead.gap, 14);
  assert.equal(resB.race.lapLen, Math.round(6 * 14 / 3));
  // Q2, Q3: a 계속 정답 → Q3 에서 3연속 부스트 ×1.5 = 21m. d 는 하위권 → 따라잡기 ×1.2
  g.host({ t: 'next' }); ans(a, true); ans(b, true); ans(d, false);
  g.host({ t: 'next' }); ans(a, true); ans(b, false); ans(d, true);
  const r3 = g.lastReveal.results;
  assert.equal(r3.find((x) => x.pid === a).race.boost, true);
  assert.equal(r3.find((x) => x.pid === a).race.d, 21);
  assert.equal(r3.find((x) => x.pid === d).race.pad, true);
  assert.equal(r3.find((x) => x.pid === d).race.d, Math.round(14 * 1.2));
  assert.ok(g.lastReveal.race.lapLen > 0);
});

// ───────── 반 전체 협동 보스전 ─────────
function bossGame(r, n = 3, count = 4) {
  const { g } = r;
  for (const k of ['host', 'player']) { const f = g[k].bind(g); g[k] = (...x) => { const o = f(...x); if (Array.isArray(o)) r.sent.push(...o); return o; }; }
  const W = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, word: `word${i}`, meaning: `뜻${i}`, pos: '명', pic: '' }));
  g.host({ t: 'setup', config: { style: 'boss', kinds: ['mc_en_ko'], words: W, count, order: 'sequential', mode: 'team' } });
  const pids = ['홍길동', '김하나', '이두리', '박세찬'].slice(0, n).map((name) => g.join({ name }).pid);
  g.host({ t: 'start' });
  r.advance(3000);
  return pids;
}
const ansB = (g, pid, ok) => g.player(pid, { t: 'answer', qi: g.qi, choice: ok ? g.q.answer : (g.q.answer + 1) % 4 });

test('보스전: 체력·공격·콤보·먹은 단어·실패', () => {
  const r = rig();
  const { g } = r;
  const [a, b, c] = bossGame(r);
  assert.equal(g.config.mode, 'solo');
  assert.equal(g.bossMax, Math.max(1000, Math.ceil(4 * 3 * 150 * 0.6 / 100) * 100));
  // Q1: 3명 다 정답(빠름) → 정답률 100% 콤보 1 → 200×1.1 = 220씩
  ansB(g, a, true); ansB(g, b, true); ansB(g, c, true);
  assert.equal(g.lastReveal.boss.combo, 1);
  assert.equal(g.lastReveal.boss.dmg, 660);
  assert.equal(g.bossHp, g.bossMax - 660);
  const res = r.sent.filter((o) => o.to === a && o.msg.t === 'result').at(-1).msg;
  assert.equal(res.boss.dmg, 220);
  assert.equal(res.total, 4);
  g.host({ t: 'next' });
  // Q2: 1명만 정답 → 정답률 33% → 콤보 끊김 + 보스가 단어를 먹음
  ansB(g, a, true); ansB(g, b, false); ansB(g, c, false);
  assert.equal(g.lastReveal.boss.combo, 0);
  assert.equal(g.lastReveal.boss.ate.word, g.questions[1].word);
  // 나머지도 다 틀려서 실패
  g.host({ t: 'next' }); for (const p of [a, b, c]) ansB(g, p, false);
  g.host({ t: 'next' }); for (const p of [a, b, c]) ansB(g, p, false);
  assert.equal(g.lastReveal.boss.over, true);
  g.host({ t: 'next' });
  const f = r.hostMsgs(r.sent, 'final').at(-1);
  assert.equal(f.boss.win, false);
  assert.equal(f.boss.eaten.length, 3);
});

test('보스전: 체력 0 → 퇴치하면 바로 끝 + 스냅샷', () => {
  const r = rig();
  const { g } = r;
  const [a, b] = bossGame(r, 2, 8);
  let n = 0;
  while (!g.bossKo && n++ < 8) { ansB(g, a, true); ansB(g, b, true); if (!g.bossKo) g.host({ t: 'next' }); }
  assert.equal(g.bossKo, true);
  assert.equal(g.lastReveal.boss.newKo, true);
  assert.ok(g.qi < 7);   // 마지막 문제 전에 쓰러뜨림
  const g2 = Game.restore(JSON.parse(JSON.stringify(g.snapshot())), {});
  assert.equal(g2.bossKo, true);
  assert.equal(g2.bossHp, 0);
  g.host({ t: 'next' });
  assert.equal(g.phase, 'final');
  assert.equal(r.hostMsgs(r.sent, 'final').at(-1).boss.win, true);
});

test('섬 대기실: 조이스틱은 빔에 섬이 떠 있는 대기실에서만 빔으로 건네준다', () => {
  const { g, sent, advance } = rig();
  const a = g.join({ name: '홍길동' }).pid;
  assert.equal(g.player(a, { t: 'lv', x: 100, y: 0, j: 0 }).length, 0);   // 섬이 꺼져 있음
  g.host({ t: 'isle', on: true });
  advance(2000);
  assert.ok(sent.some((o) => o.to === a && o.msg.t === 'lobby' && o.msg.isle === true));
  const out = g.player(a, { t: 'lv', x: 500, y: 'x', j: 3 });
  assert.deepEqual(out.map((o) => [o.to, o.msg.t, o.msg.pid, o.msg.x, o.msg.y, o.msg.j]), [['host', 'lv', a, 100, 0, 3]]);
  g.host({ t: 'isle', on: false });
  assert.equal(g.player(a, { t: 'lv', x: 0, y: 0, j: 3 }).filter((o) => o.msg.t === 'lv').length, 0);
});
