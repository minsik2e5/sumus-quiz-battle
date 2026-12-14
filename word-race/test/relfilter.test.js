// 표제어/파생어 종류 필터 (가짜 단어로만 검사)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookHasRel, cleanRel, relOk, visibleWords, effectiveSel } from '../public/host/relfilter.js';

const mk = () => {
  const words = [];
  for (let d = 1; d <= 3; d++) for (let i = 0; i < 4; i++) {
    const n = words.length + 1;
    words.push({ n, word: `w${n}`, meaning: `m${n}`, unit: `DAY 0${d}`, rel: i % 2 === 0 ? 'head' : 'deriv' });
  }
  const b = { id: 'fake', words };
  b.hasRel = bookHasRel(b);
  return b;
};

test('rel 있는 교재만 칩이 보인다', () => {
  assert.equal(mk().hasRel, true);
  assert.equal(bookHasRel({ words: [{ n: 1, word: 'a', meaning: 'b' }] }), false);
  assert.equal(bookHasRel(null), false);
});

test('cleanRel: 알 수 없는 값은 전체', () => {
  assert.equal(cleanRel('head'), 'head'); assert.equal(cleanRel('deriv'), 'deriv');
  assert.equal(cleanRel(undefined), 'all'); assert.equal(cleanRel('x'), 'all');
});

test('visibleWords / relOk', () => {
  const b = mk();
  assert.equal(visibleWords(b, 'all').length, 12);
  assert.equal(visibleWords(b, 'head').length, 6);
  assert.ok(visibleWords(b, 'deriv').every(w => w.rel === 'deriv'));
  assert.ok(relOk(b, b.words[0], 'head')); assert.ok(!relOk(b, b.words[1], 'head'));
  const plain = { id: 'p', words: [{ n: 1 }], hasRel: false };
  assert.ok(relOk(plain, plain.words[0], 'deriv'));
  assert.equal(visibleWords(plain, 'deriv').length, 1);
});

test('effectiveSel: 종류 안 맞는 건 빠지고, 전체로 돌리면 원래 선택이 그대로', () => {
  const b = mk();
  const sel = new Set([1, 2, 3, 4, 5]);
  assert.deepEqual([...effectiveSel(b, sel, 'head')].sort((x, y) => x - y), [1, 3, 5]);
  assert.deepEqual([...effectiveSel(b, sel, 'deriv')].sort((x, y) => x - y), [2, 4]);
  assert.equal(sel.size, 5);                       // 원본은 건드리지 않음
  assert.equal(effectiveSel(b, sel, 'all'), sel);  // 전체 = 원래 선택
});

test('DAY 체크: 칩에 맞는 단어만', () => {
  const b = mk();
  const dayNs = rel => visibleWords(b, rel).filter(w => w.unit === 'DAY 02').map(w => w.n);
  assert.deepEqual(dayNs('head'), [5, 7]);
  assert.deepEqual(dayNs('deriv'), [6, 8]);
});

test('3천 단어도 필터가 빠르다', () => {
  const words = Array.from({ length: 3001 }, (_, i) => ({ n: i + 1, unit: `DAY ${Math.floor(i / 45) + 1}`, rel: i % 7 < 4 ? 'head' : 'deriv' }));
  const b = { words }; b.hasRel = bookHasRel(b);
  const t = Date.now();
  for (let k = 0; k < 200; k++) effectiveSel(b, new Set(words.map(w => w.n)), 'head');
  assert.ok(Date.now() - t < 3000);
});

// ── 오답 보기: 같은 DAY·같은 종류 우선 ──
import { pickDistractors, sanitizeConfig } from '../src/game.js';

test('grp 가 같은 후보가 보기에 더 자주 뽑힌다', () => {
  const pool = [];
  for (let i = 0; i < 40; i++) pool.push({ id: `a${i}`, word: `alpha${i}x`, meaning: `뜻가${i}`, pos: '', grp: 'DAY 01|deriv' });
  for (let i = 0; i < 40; i++) pool.push({ id: `b${i}`, word: `beta${i}y`, meaning: `뜻나${i}`, pos: '', grp: 'DAY 02|head' });
  const me = { id: 'me', word: 'gammaz', meaning: '뜻다', pos: '', grp: 'DAY 01|deriv' };
  pool.push(me);
  let same = 0, tot = 0;
  for (let k = 0; k < 200; k++) for (const m of pickDistractors(me, pool, 'meaning')) { tot++; if (m.startsWith('뜻가')) same++; }
  assert.ok(same / tot > 0.7, `같은 묶음 비율 ${same}/${tot}`);
});

test('grp 가 없으면 예전 그대로, 설정 정리는 grp 를 보존한다', () => {
  const w = { id: 'x:1', word: 'abc', meaning: '가', grp: 'DAY 01|head' };
  const c = sanitizeConfig({ words: [w], pool: [{ ...w }, { id: 'x:2', word: 'abd', meaning: '나' }] });
  assert.equal(c.words[0].grp, 'DAY 01|head');
  assert.equal('grp' in c.pool[1], false);
});
