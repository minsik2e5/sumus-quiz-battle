import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeKo, gradeEn, firstMask } from '../src/grade.js';

test('한글 뜻: 관대한 채점', () => {
  const ok = [
    ['받아들이다', '받아들이다'], ['받아들이', '받아들이다'], [' 받아 들이다 ', '받아들이다'],
    ['깨다', '깨다, 부수다'], ['부수다', '깨다, 부수다'], ['깨다, 부수다', '깨다, 부수다'], ['부수다 깨다', '깨다, 부수다'],
    ['형성하다', '~을 형성하다, 결정짓다'], ['을 형성하다', '~을 형성하다, 결정짓다'], ['결정짓다', '~을 형성하다, 결정짓다'], ['형성', '~을 형성하다, 결정짓다'],
    ['다치게 하다', '다치게 하다'], ['다치게', '다치게 하다'], ['의사소통', '의사소통하다'], ['의사소통하다.', '의사소통하다'],
    ['돌보다', '~을 돌보다'], ['보내다', '(시간을) 보내다'], ['비교하다', '~와/과 비교하다'], ['얻다', '받다; 얻다'], ['얻다', '받다/얻다'],
  ];
  for (const [t, m] of ok) assert.equal(gradeKo(t, m), true, `${t} ⇐ ${m}`);
  const no = [
    ['받아', '받아들이다'], ['깨', '깨다, 부수다'], ['깨다, 때리다', '깨다, 부수다'], ['', '받아들이다'], ['사과', '받아들이다'], ['다치다', '다치게 하다'], ['의사', '의사소통하다'],
  ];
  for (const [t, m] of no) assert.equal(gradeKo(t, m), false, `${t} ⇏ ${m}`);
});

test('영어 철자: 대소문자 무시, 5글자 이상 1글자 오타', () => {
  for (const [t, w] of [['Accept', 'accept'], ['look after', 'look after'], ['lookafter', 'look after']]) assert.equal(gradeEn(t, w), true, t);
  // 기본은 철자 정확히: 오타·비슷한 다른 단어는 오답
  for (const [t, w] of [['acept', 'accept'], ['advise', 'advice'], ['tric', 'trick'], ['lose', 'loose'], ['quite', 'quiet']]) assert.equal(gradeEn(t, w), false, t);
  // 선생님이 오타 봐주기를 켜면 1글자 허용
  for (const [t, w] of [['acept', 'accept'], ['recieve', 'receive'], ['acccept', 'accept'], ['hapy', 'happy']]) assert.equal(gradeEn(t, w, { typo: true }), true, t);
  for (const [t, w] of [['cap', 'cat'], ['acpet', 'accept'], ['', 'accept'], ['excepts', 'accept'], ['rn', 'run']]) assert.equal(gradeEn(t, w), false, t);
});

test('첫 글자 힌트 모양', () => {
  assert.equal(firstMask('받아들이다'), '받 ○ ○ ○ ○');
  assert.equal(firstMask('~을 형성하다, 결정짓다'), '형 ○ ○ ○');
  assert.equal(firstMask('다치게 하다'), '다 ○ ○ ○ ○');
  assert.equal(firstMask('accept'), 'a _ _ _ _ _');
  assert.equal(firstMask('look after'), 'l _ _ _   _ _ _ _ _');
});
