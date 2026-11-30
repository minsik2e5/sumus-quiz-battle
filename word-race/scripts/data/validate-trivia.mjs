// node scripts/data/validate-trivia.mjs — public/data/trivia.js 검사 + 요약
import { TRIVIA_CATEGORIES, TRIVIA } from '../../public/data/trivia.js';

const errors = [];
const err = (m) => errors.push(m);
const cats = new Set();
for (const c of TRIVIA_CATEGORIES) {
  if (!c.id || !c.name) err(`category missing id/name: ${JSON.stringify(c)}`);
  if (cats.has(c.id)) err(`duplicate category ${c.id}`);
  cats.add(c.id);
}
const ids = new Set();
const dist = [0, 0, 0, 0];
const perCat = {};
for (const t of TRIVIA) {
  if (!t.id || ids.has(t.id)) err(`bad/duplicate id ${t.id}`);
  ids.add(t.id);
  if (!cats.has(t.cat)) err(`${t.id}: unknown cat ${t.cat}`);
  if (typeof t.q !== 'string' || !t.q.trim()) err(`${t.id}: empty q`);
  if (t.q.length > 30) err(`${t.id}: question too long (${t.q.length})`);
  if (!Array.isArray(t.choices) || t.choices.length !== 4) err(`${t.id}: need 4 choices`);
  else {
    if (new Set(t.choices.map((c) => String(c).trim())).size !== 4) err(`${t.id}: duplicate choices`);
    if (t.choices.some((c) => typeof c !== 'string' || !c.trim())) err(`${t.id}: empty choice`);
  }
  if (!Number.isInteger(t.answer) || t.answer < 0 || t.answer > 3) err(`${t.id}: answer ${t.answer}`);
  else dist[t.answer]++;
  if (typeof t.pic !== 'string' || !t.pic) err(`${t.id}: pic`);
  perCat[t.cat] = (perCat[t.cat] || 0) + 1;
}
for (const c of cats) if (!perCat[c]) err(`category ${c} has no questions`);
const n = TRIVIA.length;
if (n < 120) err(`only ${n} questions (need ≥120)`);
const expect = n / 4;
dist.forEach((d, i) => { if (Math.abs(d - expect) > Math.max(3, n * 0.05)) err(`answer index ${i} uneven: ${d} of ${n}`); });

console.log(`TRIVIA ${n} questions, ${cats.size} categories`);
for (const c of TRIVIA_CATEGORIES) console.log(`  ${c.id.padEnd(9)} ${c.name.padEnd(6)} ${perCat[c.id] || 0}`);
console.log(`  answer index distribution [0,1,2,3] = ${JSON.stringify(dist)}`);
if (errors.length) { console.error(`\nFAIL (${errors.length})\n  ` + errors.join('\n  ')); process.exit(1); }
console.log('\nOK trivia.js');
