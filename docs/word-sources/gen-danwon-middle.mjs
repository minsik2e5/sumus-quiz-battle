// 단원중 중2 기말(동아 윤정미 7 · 8과) 단어 파일 만들기.
// 사용: node docs/word-sources/gen-danwon-middle.mjs docs/word-sources/danwon-middle-g2-donga-yoon-l7-l8.tsv server/danwon-middle-vocab.mjs
// 단어 · 뜻은 표 그대로 쓰고, 채점이 이미 받는 말(쉼표로 나눈 뜻, 괄호를 뺀 뜻) 말고 더 받을 말만 accepted_meanings에 넣는다.
//   1) [ ] 대안 펼치기: ~을 입고[쓰고, 신고] 있다 → 입고 있다 · 쓰고 있다 · 신고 있다
//   2) 앞의 ~ + 조사 떼기: ~을 주문하다 → 주문하다, (규칙 등)을 따르다 → 따르다, ~라고 부르다 → 부르다
import { readFileSync, writeFileSync } from 'node:fs';
import { automaticMeaningAccepted, normalizeMeaning } from '../../public/modules/core.js';

const [src, out] = process.argv.slice(2);
const rows = readFileSync(src, 'utf8').trim().split('\n').slice(1).map(line => line.split('\t'));

// 괄호 · 대괄호 밖의 쉼표로만 나눈다.
const splitTop = text => {
  const parts = []; let depth = 0, cur = '';
  for (const ch of text) {
    if ('([' .includes(ch)) depth++;
    if (')]'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  return [...parts, cur].map(s => s.trim()).filter(Boolean);
};
// 입고[쓰고, 신고] → 입고 · 쓰고 · 신고 (대괄호 바로 앞 낱말을 바꾼다)
const expandBrackets = part => {
  const m = part.match(/(\S+)\[([^\]]+)\]/);
  if (!m) return [part];
  const alts = [m[1], ...m[2].split(/[,/]/).map(s => s.trim()).filter(Boolean)];
  return alts.flatMap(alt => expandBrackets(part.replace(m[0], alt)));
};
const PARTICLE = /^~?\s*(을|를|에게|에서|에|으로|로|라고|의|만큼|만|와|과)\s+/;
export function acceptedFor(meaning) {
  const auto = new Set(automaticMeaningAccepted(meaning));
  const extra = [];
  for (const part of splitTop(meaning)) for (const variant of expandBrackets(part)) {
    const plain = variant.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    // 앞에 ~ + 조사가 있으면 뗀 말만("을 쓰고 있다"처럼 조사로 시작하는 말은 넣지 않는다).
    for (const value of [PARTICLE.test(plain) ? plain.replace(PARTICLE, '') : plain]) {
      const v = value.replace(/^~\s*/, '').trim();
      if (v && !auto.has(normalizeMeaning(v)) && !extra.some(e => normalizeMeaning(e) === normalizeMeaning(v))) extra.push(v);
    }
  }
  return extra;
}

if (src && out) {
  const lessons = { 7: [], 8: [] };
  for (const [lesson, section, word, meaning] of rows) lessons[lesson].push([section, word, meaning, acceptedFor(meaning)]);
  const lit = list => list.map(r => '  ' + JSON.stringify(r[3].length ? r : r.slice(0, 3))).join(',\n');
  const body = `// V13.250 단원중 중2 기말고사: 동아(윤정미) 중2 7과 · 8과 단어(예문 없음).
// 출처: 선생님 자료에서 옮긴 단어표 docs/word-sources/danwon-middle-g2-donga-yoon-l7-l8.tsv(과 · 구분 · 단어 · 뜻, 품사 · 활용형 괄호는 뺐다).
// 7과는 대화문 ${lessons[7].filter(r => r[0] === '대화문').length} + 본문 ${lessons[7].filter(r => r[0] === '본문').length} = ${lessons[7].length}개, 8과는 본문 ${lessons[8].length}개(8과 자료에는 대화문이 없음). 같은 단어가 두 번 나오면 그대로 둔다(선생님 확인).
// 단원중(danwon-middle) · 중2 학생에게만 보인다. 원일중 중2 책(YBM 박준언)과 school_id로 갈린다.
// accepted_meanings: 채점이 이미 받는 말(쉼표로 나눈 뜻, 괄호를 뺀 뜻) 말고 더 받을 말([ ] 대안, 앞의 ~ + 조사를 뗀 말).
// 다시 만들기: node docs/word-sources/gen-danwon-middle.mjs docs/word-sources/danwon-middle-g2-donga-yoon-l7-l8.tsv server/danwon-middle-vocab.mjs
export const DANWON_MIDDLE_SCHOOL_ID = 'danwon-middle';
export const DANWON_MIDDLE_COUNTS = { 7: ${lessons[7].length}, 8: ${lessons[8].length} };

// [구분, 단어, 뜻, 더 받을 뜻?]
const lesson7 = [
${lit(lessons[7])}
];
const lesson8 = [
${lit(lessons[8])}
];

const makeBook = (lesson, entries) => {
  const bookId = \`middle:donga-yoon:danwon:grade2:final:lesson\${lesson}\`;
  const common = { school_id: 'danwon-middle', school: '단원중', division: 'middle', grade: '중2', exam_period: 'final' };
  return {
    id: bookId,
    ...common,
    title: \`중2 동아(윤정미) \${lesson}과\`,
    source: 'teacher_source_word_list',
    words: entries.map(([section, word, meaning, accepted_meanings = []], index) => ({
      id: \`\${bookId}:\${String(index + 1).padStart(3, '0')}\`,
      book_id: bookId,
      ...common,
      range_code: String(lesson),
      order: index + 1,
      section,
      word,
      meaning,
      ...(accepted_meanings.length ? { accepted_meanings } : {})
    }))
  };
};

export const danwonMiddleBooks = [makeBook(7, lesson7), makeBook(8, lesson8)];
`;
  writeFileSync(out, body);
  console.log('wrote', out, lessons[7].length, lessons[8].length);
}
