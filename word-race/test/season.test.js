import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, sanitizeConfig, cleanExamDate } from '../src/game.js';

const WORDS = [['apple', '사과'], ['school', '학교'], ['friend', '친구']].map(([word, meaning], i) => ({ id: `w${i}`, word, meaning, pos: '명', pic: '' }));
test('시즌 설정: 비어 있으면 기본값 (auto, 시험 날짜 없음)', () => {
  const c = sanitizeConfig({});
  assert.equal(c.season, 'auto');
  assert.equal(c.examDate, '');
  assert.equal(sanitizeConfig(null).season, 'auto');
});

test('시즌 설정: 이상한 값은 기본값으로', () => {
  for (const bad of ['summer', 'WINTER', 1, null, undefined, {}, [], true]) assert.equal(sanitizeConfig({ season: bad }).season, 'auto', String(bad));
  for (const bad of ['2026-13-01', '2026-02-30', '2026-2-3', '26-12-31', '2026/12/31', '2026-12-31T00:00', 20261231, null, {}, [], '', '  ', '1999-12-31', '2100-01-01', '0000-00-00', 'abc'])
    assert.equal(sanitizeConfig({ examDate: bad }).examDate, '', String(bad));
});

test('시즌 설정: 맞는 값은 그대로 (시험 날짜는 앞뒤 공백만 정리)', () => {
  for (const s of ['off', 'winter', 'auto']) assert.equal(sanitizeConfig({ season: s }).season, s);
  assert.equal(sanitizeConfig({ examDate: '2026-12-17' }).examDate, '2026-12-17');
  assert.equal(sanitizeConfig({ examDate: ' 2027-02-28 ' }).examDate, '2027-02-28');
  assert.equal(sanitizeConfig({ examDate: '2028-02-29' }).examDate, '2028-02-29');   // 윤년
  assert.equal(cleanExamDate('2027-02-29'), '');                                    // 윤년 아님
  assert.equal(cleanExamDate('2024-01-01'), '2024-01-01');
  assert.equal(cleanExamDate('2099-12-31'), '2099-12-31');
});

test('시즌 설정: 예전에 저장한 설정(시즌 칸이 없음)도 그대로 쓸 수 있다', () => {
  const old = { style: 'classic', kinds: ['mc_en_ko'], words: WORDS, count: 3 };
  const c = sanitizeConfig(old);
  assert.equal(c.season, 'auto');
  assert.equal(c.examDate, '');
  assert.equal(c.count, 3);
  // 예전 스냅샷 복구도 기본값으로 채운다
  const g = Game.restore({ v: 1, code: '1234', phase: 'lobby', config: old, players: [] }, { now: () => 1, setTimer: () => 1, clearTimer: () => {}, random: Math.random, onOutput: () => {} });
  assert.equal(g.config.season, 'auto');
  assert.equal(g.config.examDate, '');
});

test('시즌 설정: 빔 hello · 폰 welcome · 로비 방송에 실려 간다', () => {
  const g = new Game({ now: () => 1_000_000, setTimer: () => 1, clearTimer: () => {}, random: () => 0.5, onOutput: () => {} });
  g.host({ t: 'setup', config: { kinds: ['mc_en_ko'], words: WORDS, count: 3, season: 'winter', examDate: '2026-12-17' } });
  const j = g.join({ name: '홍길동' });
  const welcome = j.out.find((o) => o.to === j.pid && o.msg.t === 'welcome').msg;
  assert.equal(welcome.season, 'winter');
  assert.equal(welcome.examDate, '2026-12-17');
  const hello = g.hello().find((o) => o.to === 'host' && o.msg.t === 'hello').msg;
  assert.equal(hello.config.season, 'winter');
  assert.equal(hello.config.examDate, '2026-12-17');
  // 로비 방송 (설정을 바꾸면 폰이 바로 받는다)
  g.host({ t: 'setup', config: { kinds: ['mc_en_ko'], words: WORDS, count: 3, season: 'off', examDate: '' } });
  const lobby = g._capture(() => g._flushLobby()).find((o) => o.to === j.pid && o.msg.t === 'lobby').msg;
  assert.equal(lobby.season, 'off');
  assert.equal(lobby.examDate, '');
});
