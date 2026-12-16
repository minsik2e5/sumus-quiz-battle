// V13.253 능률VOCA 어원편(고등, 2025 개정) 단어표 → server/ne-etym-vocab.mjs
// 만드는 법: node docs/word-sources/gen-ne-etym.mjs docs/word-sources/ne-voca-etym-high-2025.tsv server/ne-etym-vocab.mjs
// 표 열: 번호 · 단원 · 유형(표/파) · 영단어 · 영단어(원본 표기) · 뜻(의미축소) · 뜻(원본)
// - 화면 뜻 = 의미축소 열. 원본 뜻은 서버 채점(정답 인정)에만 쓴다.
// - 정답 인정(accepted_meanings): 원본 뜻을 ; · , 로 나눈 조각(괄호 안의 쉼표는 나누지 않음), 괄호 설명을 뺀 형태
//   ("(얼굴의) 윤곽" → "윤곽"), [ ] 대안(진보[혁신]적인 → 혁신적인, 수정[교정/개정]하다 → 교정하다 · 개정하다).
//   [ ] 펼치기는 예비고1 1800단어(gen-prehigh1.py, V13.249)와 같은 규칙. 채점이 이미 받는 말(의미축소 뜻의 조각)은 넣지 않는다.
// - 원본 표기의 괄호(dialogue(dialog))는 영어 쓰기 정답으로 받는다(alt).
import { readFileSync, writeFileSync } from 'node:fs';
import { meaningAccepted, normalizeMeaning } from '../../public/modules/core.js';

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node gen-ne-etym.mjs <tsv> <out.mjs>'); process.exit(1); }
const lines = readFileSync(src, 'utf8').replace(/\r/g, '').split('\n').filter(Boolean);
const header = lines.shift();
if (!header.startsWith('번호\t단원\t유형')) throw new Error('header?');
const rows = lines.map(line => line.split('\t'));

const JOSA = ['으로', '에서', '에게', '로', '에', '을', '를', '의', '이', '가', '은', '는', '와', '과'];
function expand(s, depth = 0) {
  const m = /\[([^\]]+)\]/.exec(s);
  if (!m || depth > 3) return [s];
  const i = m.index, j = i + m[0].length;
  let k = i;
  while (k > 0 && !' ]()~'.includes(s[k - 1])) k--;
  const token = s.slice(k, i), before = s.slice(0, k), after = s.slice(j);
  const outs = [before + token + after];
  for (let alt of m[1].split('/')) {
    alt = alt.trim();
    if (!alt) continue;
    let rep = alt;
    if (JOSA.includes(alt)) {
      const jo = JOSA.find(x => token.endsWith(x) && token.length > x.length);
      rep = jo ? token.slice(0, -jo.length) + alt : token + alt;
    }
    outs.push(before + rep + after);
  }
  const res = [];
  for (const o of outs) for (const e of expand(o, depth + 1)) if (!res.includes(e)) res.push(e);
  return res;
}
// 괄호 · 대괄호 안은 나누지 않는다: "(정신적, 육체적) 노동, 근로" → ["(정신적, 육체적) 노동", "근로"].
function splitTop(s) {
  const parts = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (!depth && (ch === ';' || ch === ',')) { parts.push(cur); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  return parts.map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
const stripParens = s => s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
function accepted(shown, full) {
  const auto = new Set(meaningAccepted(shown));
  const res = [];
  for (const piece of splitTop(full)) {
    for (const v of expand(piece)) {
      // 괄호가 붙은 채로는 "시사(회)"처럼 낱말에 붙은 괄호만 둔다("시사회"로 받음). 앞에 띄운 설명 괄호는 뺀 형태만.
      for (const cand of [/[^\s(]\(/.test(v) ? v : '', stripParens(v)]) {
        const c = cand.replace(/\s+/g, ' ').trim();
        if (!c || /^[~(]*$/.test(c) || auto.has(normalizeMeaning(c)) || res.includes(c)) continue;
        res.push(c);
      }
    }
  }
  return res;
}

const UNIT_SHORT = { '접사에 따라 뜻이 달라지는 혼동 어휘 1': '혼동 1', '접사에 따라 뜻이 달라지는 혼동 어휘 2': '혼동 2', '접사에 따라 뜻이 달라지는 혼동 어휘 3': '혼동 3',
  '-ly, -s가 붙어 뜻이 달라지는 혼동 어휘': '혼동 4', '철자가 비슷한 혼동 어휘 1': '혼동 5', '철자가 비슷한 혼동 어휘 2': '혼동 6', '철자가 비슷한 혼동 어휘 3': '혼동 7' };
const units = [];
const data = rows.map(([n, unit, kind, word, source, shown, full], i) => {
  if (Number(n) !== i + 1) throw new Error(`번호 ${n} ≠ ${i + 1}`);
  if (kind !== '표' && kind !== '파') throw new Error(`유형 ${kind}`);
  const code = /^DAY \d\d$/.test(unit) ? unit : UNIT_SHORT[unit];
  if (!code) throw new Error(`단원 ${unit}`);
  if (units.at(-1)?.[0] !== code) {
    if (units.some(u => u[0] === code)) throw new Error(`단원이 떨어져 있음 ${unit}`);
    units.push([code, code === unit ? '' : unit]);
  }
  const alt = source === word ? 0 : source;
  if (alt && !(source.startsWith(word + '(') && source.endsWith(')'))) throw new Error(`원본 표기 ${source}`);
  const acc = accepted(shown, full);
  const row = [units.length - 1, kind === '표' ? 'h' : 'd', word, alt, shown, full === shown ? 0 : full];
  if (acc.length) row.push(acc.slice(0, 16));
  return row;
});

const head = `// V13.253 공용 단어장: 능률VOCA 어원편(고등, 2025 개정) 3,001단어 — 학원 수업 교재(선생님 확인).
// 만든 파일이다. 고치지 말고 단어표를 고친 뒤 다시 만든다:
//   node docs/word-sources/gen-ne-etym.mjs docs/word-sources/ne-voca-etym-high-2025.tsv server/ne-etym-vocab.mjs
// - 학교마다 복사하지 않는 책 한 권(shared: 'high'): 고등부 모든 학교 + 예비고1에게 보인다(거르기는 server/shared-books.mjs 한 곳).
// - 범위: DAY 01 ~ DAY 60, 혼동 1 ~ 혼동 7(원래 단원 이름은 desc). id는 ne-etym:<번호 4자리>이고 다시 매기지 않는다.
// - kind: 'h' 표제어 · 'd' 파생어(head = 바로 위 표제어). 같은 단어가 두 단원에 나오면(163개) 단원마다 그대로 둔다.
// - meaning = 의미축소 뜻(화면), meaning_full = 원본 뜻(같으면 없음), accepted_meanings = 서버 채점에만(첫 화면 · 단원 단어 응답에 없음).
// - alt_spellings: 원본 표기의 괄호(dialogue(dialog) → dialog)도 영어 쓰기 정답.
// 줄: [단원 순서, 유형, 단어, 원본 표기 또는 0, 의미축소 뜻, 원본 뜻 또는 0, 추가 정답?]
`;
const body = `export const NE_ETYM_BOOK_ID = 'ne-etym';
const UNITS = ${JSON.stringify(units)};
const ROWS = [
${data.map(r => JSON.stringify(r)).join(',\n')}
];
let headWord = null, headUnit = -1;
export const neEtymBook = {
  id: NE_ETYM_BOOK_ID,
  shared: 'high',
  division: 'high',
  exam_period: 'etym',
  source: '능률VOCA 어원편(고등, 2025 개정)',
  title: '능률VOCA 어원편',
  units: UNITS.map(([code, desc]) => ({ code, desc })),
  words: ROWS.map(([unit, kind, word, source, meaning, full, accepted], i) => {
    if (kind === 'h' || unit !== headUnit) { headWord = kind === 'h' ? word : null; headUnit = unit; }
    const alt = source ? source.slice(word.length + 1, -1) : '';
    return {
      id: \`\${NE_ETYM_BOOK_ID}:\${String(i + 1).padStart(4, '0')}\`, range_code: UNITS[unit][0], kind, ...(kind === 'd' && headWord ? { head: headWord } : {}),
      word, ...(source ? { word_source: source, alt_spellings: [alt] } : {}), meaning, ...(full ? { meaning_full: full } : {}), ...(accepted ? { accepted_meanings: accepted } : {})
    };
  })
};
`;
writeFileSync(out, head + body);
const withAcc = data.filter(r => r.length > 6).length;
console.log(`${data.length} words · ${units.length} units · 표 ${data.filter(r => r[1] === 'h').length} · 파 ${data.filter(r => r[1] === 'd').length} · 정답 인정 ${withAcc}`);
for (const r of data.filter(r => r.length > 6).slice(0, 8)) console.log(r[2], '|', r[5] || r[4], '→', r[6].join(' / '));
