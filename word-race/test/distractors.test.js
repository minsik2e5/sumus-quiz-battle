import test from 'node:test';
import assert from 'node:assert/strict';
import { pickDistractors, editDistance, spellingLike } from '../src/game.js';
import { meaningsOverlap, norm } from '../src/grade.js';
import { BOOKS } from '../public/data/words.js';

const W = (id, word, meaning, pos = '') => ({ id, word, meaning, pos });
const POOL = [
  W('a', 'accept', '받아들이다', '동'), W('b', 'except', '~을 제외하고', '전'), W('c', 'access', '접근', '명'), W('d', 'accent', '말씨, 억양', '명'),
  W('e', 'expect', '기대하다', '동'), W('f', 'banana', '바나나', '명'), W('g', 'elephant', '코끼리', '명'), W('h', 'yesterday', '어제', '부'),
  W('i', 'receive', '받다', '동'), W('j', 'admit', '인정하다, 받아들이다', '동'), W('k', 'purple', '보라색', '형'), W('l', 'mountain', '산', '명'),
  W('m', 'adapt', '적응하다', '동'), W('n', 'adopt', '채택하다', '동'), W('o', 'quickly', '빨리', '부'), W('p', 'happily', '행복하게', '부'),
  W('q', 'run', '달리다', '동'), W('r', 'decide', '결정하다', '동'), W('s', 'decision', '결정', '명'), W('t', 'window', '창문', '명'),
];

// 같은 시드 → 같은 결과 (테스트용 간단 난수)
function seeded(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }

test('편집 거리 / 철자 닮음', () => {
  assert.equal(editDistance('accept', 'except'), 2);
  assert.equal(editDistance('adapt', 'adopt'), 1);
  assert.equal(editDistance('a', 'abcdefgh', 4), 5);
  assert.ok(spellingLike('accept', 'except') > spellingLike('accept', 'banana'));
  assert.ok(spellingLike('adapt', 'adopt') > spellingLike('adapt', 'window'));
});

test('기본 규칙: 3개, 중복 없음, 정답·같은 뜻 제외', () => {
  for (let seed = 1; seed < 200; seed++) {
    for (const w of POOL) {
      for (const field of ['word', 'meaning']) {
        const out = pickDistractors(w, POOL, field, seeded(seed));
        assert.equal(out.length, 3);
        const keys = out.map(norm);
        assert.equal(new Set(keys).size, 3, `중복 ${out}`);
        assert.ok(!keys.includes(norm(w[field])), '정답이 보기에');
        if (field === 'meaning') for (const m of out) assert.ok(!meaningsOverlap(m, w.meaning), `${w.word}: ${m} 겹침`);
        else for (const x of out) { const c = POOL.find((p) => p.word === x); if (c) assert.ok(!meaningsOverlap(c.meaning, w.meaning), `${w.word}: ${x} 뜻 겹침`); }
      }
    }
  }
  // accept 의 오답에 admit(받아들이다)은 절대 안 나온다
  for (let seed = 1; seed < 100; seed++) assert.ok(!pickDistractors(POOL[0], POOL, 'word', seeded(seed)).includes('admit'));
});

test('영어 보기: 철자가 닮은 단어가 자주 나온다, 그래도 매번 같지는 않다', () => {
  const cnt = new Map();
  const sets = new Set();
  const N = 300;
  for (let seed = 1; seed <= N; seed++) {
    const out = pickDistractors(POOL[0], POOL, 'word', seeded(seed * 7919));
    sets.add(out.slice().sort().join(','));
    for (const x of out) cnt.set(x, (cnt.get(x) || 0) + 1);
  }
  const like = ['except', 'expect', 'access', 'accent'].reduce((s, k) => s + (cnt.get(k) || 0), 0);
  assert.ok(like / (N * 3) > 0.7, `닮은 단어 비율 ${like / (N * 3)}`);
  assert.ok((cnt.get('banana') || 0) + (cnt.get('elephant') || 0) < N * 0.1);
  assert.ok(sets.size >= 3, `조합이 너무 고정됨: ${sets.size}`);
  // adapt → adopt 거의 항상
  let adopt = 0;
  for (let seed = 1; seed <= 100; seed++) if (pickDistractors(POOL.find((w) => w.word === 'adapt'), POOL, 'word', seeded(seed * 31)).includes('adopt')) adopt++;
  assert.ok(adopt > 80, `adopt ${adopt}`);
});

test('한글 보기: 같은 품사 우선', () => {
  let same = 0, total = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const w = POOL.find((x) => x.word === 'quickly');
    for (const m of pickDistractors(w, POOL, 'meaning', seeded(seed * 13))) { total++; if (POOL.find((p) => p.meaning === m)?.pos === '부') same++; }
  }
  // 부사는 yesterday, happily 둘뿐 → 대부분 이 둘이 들어감
  assert.ok(same / total > 0.55, `같은 품사 비율 ${same / total}`);
});

test('풀이 작으면 비상용 단어로 채움', () => {
  const tiny = [W('x', 'cat', '고양이', '명'), W('y', 'dog', '개', '명')];
  const out = pickDistractors(tiny[0], tiny, 'meaning', seeded(5));
  assert.equal(out.length, 3);
  assert.ok(out.includes('개'));
});

test('1000단어 풀에서도 빠르다', () => {
  const pool = [];
  for (const b of BOOKS) for (const w of b.words) pool.push({ id: `${b.id}:${w.n}`, word: w.word, meaning: w.meaning, pos: w.pos });
  while (pool.length < 1000) pool.push(...pool.slice(0, 1000 - pool.length).map((w, i) => ({ ...w, id: `dup${pool.length + i}`, word: w.word + 's' })));
  const t = Date.now();
  for (let i = 0; i < 400; i++) pickDistractors(pool[i * 2], pool, i % 2 ? 'word' : 'meaning');
  const ms = Date.now() - t;
  assert.ok(ms < 2000, `${ms}ms`);
});
