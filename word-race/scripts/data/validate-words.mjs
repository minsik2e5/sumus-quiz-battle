// node scripts/data/validate-words.mjs — public/data/words.js 검사 + 요약 출력
import { BOOKS } from '../../public/data/words.js';
import { checkPic } from './emoji-check.mjs';

const errors = [];
const err = (m) => errors.push(m);
const POS = new Set(['동', '명', '형', '부', '']);
const EXPECT = {
  'm3-basic-200': { count: 200, level: '중3', pos: true },
  'h1-core-200': { count: 200, level: '고1', pos: true },
  'common-english2-ybm-park-2022': { count: 144, level: '고1', unit: true },
  'common-english2-ybm-kim-2022': { count: 180, level: '고1', unit: true },
  'incheon-g1-sep-2025-selected': { count: 214, level: '고1', unit: true },
};

if (!Array.isArray(BOOKS)) err('BOOKS is not an array');
const order = BOOKS.map((b) => b.id);
if (order.join() !== Object.keys(EXPECT).join()) err(`book order: ${order.join(', ')}`);

const ids = new Set();
for (const b of BOOKS) {
  const ex = EXPECT[b.id];
  if (!ex) { err(`unexpected book ${b.id}`); continue; }
  if (!b.name || typeof b.name !== 'string') err(`${b.id}: name`);
  if (b.level !== ex.level) err(`${b.id}: level ${b.level}`);
  if (b.words.length !== ex.count) err(`${b.id}: ${b.words.length} words (expected ${ex.count})`);
  b.words.forEach((w, i) => {
    const id = `${b.id}:${w.n}`;
    if (w.n !== i + 1) err(`${id}: n not consecutive (index ${i})`);
    if (ids.has(id)) err(`${id}: duplicate id`);
    ids.add(id);
    if (typeof w.word !== 'string' || !w.word.trim()) err(`${id}: empty word`);
    if (typeof w.meaning !== 'string' || !w.meaning.trim()) err(`${id}: empty meaning`);
    if (!POS.has(w.pos)) err(`${id}: bad pos ${w.pos}`);
    if (ex.pos && !w.pos) err(`${id}: missing pos`);
    if (ex.unit && (typeof w.unit !== 'string' || !w.unit)) err(`${id}: missing unit`);
    if (w.type !== undefined && w.type !== '숙어') err(`${id}: bad type ${w.type}`);
    const r = checkPic(w.pic);
    if (r.problems.length) err(`${id} ${w.word}: pic ${r.problems.join('; ')}`);
    else if (r.pic !== w.pic) err(`${id} ${w.word}: pic not normalized`);
  });
}

// 요약
console.log('BOOKS');
let total = 0;
for (const b of BOOKS) {
  total += b.words.length;
  const pos = {};
  const units = {};
  let idioms = 0, twoEmoji = 0;
  for (const w of b.words) {
    pos[w.pos || '-'] = (pos[w.pos || '-'] || 0) + 1;
    if (w.unit) units[w.unit] = (units[w.unit] || 0) + 1;
    if (w.type === '숙어') idioms++;
    if (checkPic(w.pic).count === 2) twoEmoji++;
  }
  const uniq = new Set(b.words.map((w) => w.pic)).size;
  console.log(`  ${b.id} (${b.name}, ${b.level}): ${b.words.length} words`);
  console.log(`    pos ${JSON.stringify(pos)}${Object.keys(units).length ? `  units ${JSON.stringify(units)}` : ''}${idioms ? `  숙어 ${idioms}` : ''}`);
  console.log(`    pic: ${uniq} distinct, ${twoEmoji} with 2 emoji`);
}
console.log(`  TOTAL ${total} words`);

if (errors.length) {
  console.error(`\nFAIL (${errors.length})\n  ` + errors.slice(0, 60).join('\n  '));
  process.exit(1);
}
console.log('\nOK words.js');
