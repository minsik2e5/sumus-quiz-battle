import test from 'node:test';
import assert from 'node:assert/strict';
import { TITLES, evalTitles, progressOf, statsFromGames } from '../public/me/titles.js';

const S = (o = {}) => ({ games: 0, wins: 0, top3: 0, streak: 0, days: 0, correct: 0, points: 0, ...o });

test('칭호: 기록이 하나도 없으면 칭호 없음, 다음 칭호는 첫 걸음', () => {
  const ev = evalTitles(S());
  assert.equal(ev.main, null);
  assert.equal(ev.second, null);
  assert.equal(ev.tier, 0);
  assert.equal(ev.next.id, 'first');
  assert.equal(ev.next.leftText, '게임 1판 더');
});

test('칭호: 기준 숫자 (바로 그 숫자에 얻고, 하나 모자라면 못 얻는다)', () => {
  const need = { first: ['games', 1], steady: ['days', 5], rich: ['correct', 100], pts: ['points', 300], podium: ['top3', 5], streak10: ['streak', 10], wins3: ['wins', 3], doctor: ['correct', 300], captain: ['days', 15], flame: ['streak', 20], champ: ['wins', 10] };
  assert.equal(TITLES.length, Object.keys(need).length);
  for (const [id, [stat, n]] of Object.entries(need)) {
    assert.equal(evalTitles(S({ [stat]: n })).earned.some((t) => t.id === id), true, `${id} ${stat}=${n}`);
    assert.equal(evalTitles(S({ [stat]: n - 1 })).earned.some((t) => t.id === id), false, `${id} ${stat}=${n - 1}`);
  }
});

test('칭호: 대표는 얻은 것 중 가장 높은 것, 보조는 다른 종류 우선', () => {
  const ev = evalTitles(S({ games: 14, wins: 5, top3: 11, streak: 17, days: 11, correct: 222, points: 599 }));
  assert.equal(ev.main.id, 'wins3');                    // 1등 단골 (연속 정답왕·포인트 부자보다 위)
  assert.equal(ev.second.id, 'streak10');               // 같은 종류(wins)가 아닌 것 중 가장 높은 것
  assert.equal(ev.tier, 3);
  assert.equal(ev.next.id, 'flame');                    // 연속 17/20 → 가장 가까움
  assert.equal(ev.next.leftText, '연속 정답 3개 더');
});

test('칭호: 다 모으면 다음 칭호 없음, 틀은 4단계', () => {
  const ev = evalTitles(S({ games: 99, wins: 20, top3: 30, streak: 30, days: 40, correct: 900, points: 5000 }));
  assert.equal(ev.earned.length, TITLES.length);
  assert.equal(ev.next, null);
  assert.equal(ev.tier, 4);
});

test('칭호: 이상한 값(문자·음수·없음)은 0 으로', () => {
  const p = progressOf(TITLES[0], { games: 'x' });
  assert.equal(p.now, 0);
  assert.equal(progressOf(TITLES[0], { games: -3 }).done, false);
  assert.equal(progressOf(TITLES[0], null).done, false);
  assert.equal(evalTitles({}).main, null);
});

test('칭호: 서버 기록이 없을 때 최근 게임으로 센다', () => {
  const day = 864e5, t0 = Date.UTC(2026, 11, 10, 3);
  const st = statsFromGames([
    { at: t0, rank: 1, points: 30, correct: 15 }, { at: t0 - 1000, rank: 2, points: 20, correct: 10 },
    { at: t0 - day, rank: 3, points: 10, correct: 8 }, { at: t0 - 2 * day, rank: 1, points: 0, correct: 1 },
  ]);
  assert.equal(st.games, 4);
  assert.equal(st.wins, 1);          // 0점 1등은 세지 않는다 (서버와 같은 규칙)
  assert.equal(st.top3, 3);
  assert.equal(st.correct, 34);
  assert.equal(st.days, 3);
  assert.equal(statsFromGames(null).games, 0);
});
