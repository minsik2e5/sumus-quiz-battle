// public/data/words.js 생성기
//   node scripts/data/build-words.mjs <중3 PDF> <고1 PDF>
// - 선생님 PDF 2개: pdftotext -layout 로 추출해서 원문 그대로 파싱 (단어/뜻 수정 없음)
// - 기존 voca 앱 교재 3권: ../data/v09-authoritative-books.json
// - 그림 힌트(pic): scripts/data/pics.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PICS } from './pics.mjs';
import { checkPic } from './emoji-check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');            // word-race/
const [m3Pdf, h1Pdf] = process.argv.slice(2);
if (!m3Pdf || !h1Pdf) { console.error('usage: build-words.mjs <m3.pdf> <h1.pdf>'); process.exit(1); }

function fail(msg) { console.error('BUILD FAILED:', msg); process.exit(1); }

// ---------- 1. PDF ----------
const POS = new Set(['동', '명', '형', '부']);
function parsePdf(path, expectTitle) {
  const text = execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8' });
  if (!text.includes(expectTitle)) fail(`${path}: title "${expectTitle}" not found`);
  const entries = new Map();
  // 한 줄에 두 칸(왼쪽/오른쪽). "<번호> <영단어> <품사> <뜻>" 이 1~2번 나온다.
  const re = /(\d{1,3})\s+([A-Za-z][A-Za-z'’\- ]*?)\s+([동명형부])\s(.+?)(?=\s{2,}\d{1,3}\s+[A-Za-z]|\s*$)/g;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!/^\s*\d/.test(line)) continue;
    let m, found = 0;
    re.lastIndex = 0;
    while ((m = re.exec(line))) {
      found++;
      const n = Number(m[1]);
      const word = m[2].trim();
      const pos = m[3];
      const meaning = m[4].trim().replace(/\s{2,}/g, ' ');
      if (entries.has(n)) fail(`${path}: duplicate #${n}`);
      entries.set(n, { n, word, pos, meaning });
    }
    if (!found) fail(`${path}: unparsed numbered line: ${JSON.stringify(line)}`);
  }
  const list = [...entries.values()].sort((a, b) => a.n - b.n);
  if (list.length !== 200) fail(`${path}: expected 200 entries, got ${list.length}`);
  list.forEach((e, i) => {
    if (e.n !== i + 1) fail(`${path}: numbering gap at ${i + 1}`);
    if (!e.word || !e.meaning) fail(`${path}: empty field #${e.n}`);
    if (!POS.has(e.pos)) fail(`${path}: bad pos #${e.n}`);
    if (/[동명형부]\s/.test(e.meaning)) fail(`${path}: meaning swallowed next column #${e.n}: ${e.meaning}`);
  });
  return list;
}

const m3 = parsePdf(m3Pdf, '중3 기초 어휘 200');
const h1 = parsePdf(h1Pdf, '고1 필수 어휘 200');

// ---------- 2. voca 앱 교재 ----------
const src = JSON.parse(readFileSync(resolve(root, '../data/v09-authoritative-books.json'), 'utf8'));
const VOCA_IDS = ['common-english2-ybm-park-2022', 'common-english2-ybm-kim-2022', 'incheon-g1-sep-2025-selected'];
const vocaBooks = VOCA_IDS.map((id) => {
  const b = src.books.find((x) => x.id === id);
  if (!b) fail(`voca book ${id} missing`);
  // 원본 n 은 LESSON 마다 1부터 다시 시작하는 교재가 있어서, 단어 ID(`${bookId}:${n}`)가 겹치지 않도록
  // 원본 순서 그대로 교재 전체 1..N 으로 다시 번호를 매기고, 원래 단원 내 번호는 `ln` 에 보존한다.
  const words = b.words.map((w, i) => {
    const out = { n: i + 1, ln: w.n, word: w.word, pos: '', meaning: w.meaning, pic: '', unit: w.unit || w.lesson || '' };
    if (w.type && w.type !== '단어') out.type = '숙어';
    else if (/\s/.test(w.word.trim())) out.type = '숙어';   // 여러 단어로 된 표현
    return out;
  });
  return { id: b.id, name: b.name, level: '고1', words };
});

const books = [
  { id: 'm3-basic-200', name: '중3 기초 어휘 200', level: '중3', words: m3.map((e) => ({ ...e, pic: '' })) },
  { id: 'h1-core-200', name: '고1 필수 어휘 200', level: '고1', words: h1.map((e) => ({ ...e, pic: '' })) },
  ...vocaBooks,
];

// ---------- 3. pic ----------
const problems = [];
for (const b of books) {
  const map = PICS[b.id] || fail(`no PICS for ${b.id}`);
  const used = new Set();
  for (const w of b.words) {
    const key = map['#' + w.n] !== undefined ? '#' + w.n : w.word;
    const pic = map[key];
    if (!pic) { problems.push(`${b.id}:${w.n} ${w.word} — no pic`); continue; }
    used.add(key);
    const r = checkPic(pic);
    if (r.problems.length) problems.push(`${b.id}:${w.n} ${w.word} — ${r.problems.join('; ')}`);
    w.pic = r.pic;
  }
  for (const k of Object.keys(map)) if (!used.has(k)) problems.push(`${b.id}: unused pic key "${k}"`);
}
if (problems.length) fail('\n  ' + problems.join('\n  '));

// ---------- 4. 출력 ----------
const q = (s) => JSON.stringify(s);
const wordLine = (w) => {
  const parts = [`n: ${w.n}`];
  if (w.ln !== undefined) parts.push(`ln: ${w.ln}`);
  parts.push(`word: ${q(w.word)}`, `pos: ${q(w.pos)}`, `meaning: ${q(w.meaning)}`, `pic: ${q(w.pic)}`);
  if (w.unit !== undefined) parts.push(`unit: ${q(w.unit)}`);
  if (w.type) parts.push(`type: ${q(w.type)}`);
  return `      { ${parts.join(', ')} },`;
};
let out = `// 말랑 워드 레이스 — 단어 교재 데이터 [DATA]
// 자동 생성: node scripts/data/build-words.mjs <중3 PDF> <고1 PDF>   (직접 고치지 말고 생성기/pics.mjs 수정)
// 형식: CONTRACT.md §2. 단어 ID = \`\${bookId}:\${n}\`.
//   n       교재 안 번호 (1..N, 겹치지 않음)
//   pos     '동'|'명'|'형'|'부'|''
//   meaning 원문 그대로
//   pic     그림 힌트 이모지 1~2개
//   unit    (voca 교재만) 단원/문항 — 선생님이 범위 선택할 때 사용
//   ln      (voca 교재만) 원본 단원 내 번호
//   type    (voca 교재만) 여러 단어로 된 표현이면 '숙어'

export const BOOKS = [
`;
for (const b of books) {
  out += `  {\n    id: ${q(b.id)}, name: ${q(b.name)}, level: ${q(b.level)},\n    words: [\n`;
  out += b.words.map(wordLine).join('\n') + '\n    ],\n  },\n';
}
out += '];\n';
writeFileSync(resolve(root, 'public/data/words.js'), out);
console.log('wrote public/data/words.js');
for (const b of books) console.log(`  ${b.id.padEnd(32)} ${String(b.words.length).padStart(4)} words`);
