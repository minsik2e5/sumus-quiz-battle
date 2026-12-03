// 문법 퀴즈 데이터 검사: node scripts/grammar/validate.mjs
// public/data/grammar.js 가 약속한 형식(종류별 규칙)을 지키는지 확인하고, 과별·종류별 문항 수를 출력한다.
import { GRAMMAR_BOOKS } from '../../public/data/grammar.js';

const errors = [], warns = [];
const err = (id, msg) => errors.push(`${id}: ${msg}`);
const warn = (id, msg) => warns.push(`${id}: ${msg}`);

const PART_IDS = ['g5-1', 'g5-2', 'g6-1', 'g6-2', 'g7-1', 'g7-2'];
const TYPES = ['choose', 'concept', 'error', 'blank', 'classify', 'ox', 'type'];
const isIdx = (a, n) => Number.isInteger(a) && a >= 0 && a < n;
const strs = (arr) => Array.isArray(arr) && arr.every((s) => typeof s === 'string' && s.trim() !== '');
const blanks = (s) => (s.match(/___/g) || []).length;

if (!Array.isArray(GRAMMAR_BOOKS) || GRAMMAR_BOOKS.length !== 1) err('GRAMMAR_BOOKS', '교재는 1개여야 함');
const ids = new Set();
for (const book of GRAMMAR_BOOKS) {
  for (const k of ['id', 'name', 'level']) if (!book[k]) err(book.id || 'book', `${k} 없음`);
  const pids = (book.parts || []).map((p) => p.id);
  if (JSON.stringify(pids) !== JSON.stringify(PART_IDS)) err(book.id, `과 순서가 다름: ${pids.join(',')}`);
  for (const part of book.parts || []) {
    const pid = part.id;
    for (const k of ['lesson', 'no', 'title', 'short', 'hint']) if (part[k] === undefined || part[k] === '') err(pid, `${k} 없음`);
    if (`g${part.lesson}-${part.no}` !== pid) err(pid, 'lesson/no 가 id와 다름');
    if (typeof part.hint !== 'string' || part.hint.length > 60 || part.hint.includes('\n')) err(pid, `hint는 한 줄 60자 이내 (${part.hint?.length})`);
    if (!strs(part.points) || part.points.length < 2 || part.points.length > 5) err(pid, 'points 2~5개');
    if (!Array.isArray(part.items) || !part.items.length) { err(pid, 'items 없음'); continue; }
    const seenPrompt = new Set();
    for (const it of part.items) {
      const id = it.id || `${pid}:?`;
      if (!it.id || !it.id.startsWith(pid + '-')) err(id, `id는 '${pid}-'로 시작해야 함`);
      if (ids.has(it.id)) err(id, 'id 중복'); ids.add(it.id);
      if (!TYPES.includes(it.type)) { err(id, `알 수 없는 type ${it.type}`); continue; }
      if (typeof it.prompt !== 'string' || !it.prompt.trim()) err(id, 'prompt 없음');
      else {
        if (it.prompt.length > 120) err(id, `prompt 120자 초과 (${it.prompt.length})`);
        else if (it.type !== 'concept' && it.type !== 'type' && it.prompt.replace(/\[\[|\]\]/g, '').length > 90) warn(id, `문장 90자 초과 (${it.prompt.length})`);
      }
      if (typeof it.explain !== 'string' || !it.explain.trim()) err(id, 'explain 없음');
      else if (it.explain.length > 45) err(id, `explain 45자 초과 (${it.explain.length})`);
      if (it.ko !== undefined && (typeof it.ko !== 'string' || !it.ko.trim())) err(id, 'ko가 빈 문자열');
      // 모양 통일: 둥근 따옴표 금지
      const all = JSON.stringify(it);
      if (/[‘’“”]/.test(all)) err(id, '둥근 따옴표(‘’“”) 사용 — 곧은 따옴표로');
      const key = it.type + '|' + it.prompt + '|' + (it.ask || '');
      if (seenPrompt.has(key)) err(id, '같은 문항 중복'); seenPrompt.add(key);

      const p = it.prompt || '';
      switch (it.type) {
        case 'choose':
          if (blanks(p) !== 1) err(id, 'choose prompt에 ___ 정확히 1개');
          if (!strs(it.choices) || it.choices.length !== 2) err(id, 'choose choices 2개');
          if (!isIdx(it.answer, 2)) err(id, 'answer 범위');
          if (it.choices && new Set(it.choices).size !== it.choices.length) err(id, '보기 중복');
          break;
        case 'concept':
          if (p.length > 50) err(id, `concept prompt 50자 초과 (${p.length})`);
          if (!strs(it.choices) || it.choices.length !== 4) err(id, 'concept choices 4개');
          else if (new Set(it.choices).size !== 4) err(id, '보기 중복');
          if (!isIdx(it.answer, 4)) err(id, 'answer 범위');
          break;
        case 'error': {
          const segs = [...p.matchAll(/\[\[(.+?)\]\]/g)];
          if (segs.length !== 4) err(id, `error [[..]] 정확히 4개 (${segs.length})`);
          if ((p.match(/\[\[/g) || []).length !== 4 || (p.match(/\]\]/g) || []).length !== 4) err(id, '[[ ]] 짝이 안 맞음');
          if (!isIdx(it.answer, 4)) err(id, 'answer 0..3');
          if (typeof it.fix !== 'string' || !it.fix.includes('→')) err(id, "fix는 'A → B' 형식");
          else if (segs.length === 4 && isIdx(it.answer, 4)) {
            const wrong = segs[it.answer][1];
            if (!it.fix.startsWith(wrong + ' →')) err(id, `fix가 틀린 부분(${wrong})으로 시작하지 않음`);
          }
          if (it.choices) err(id, 'error에는 choices 없음');
          break;
        }
        case 'blank':
          if (blanks(p) !== 1) err(id, 'blank prompt에 ___ 정확히 1개');
          if (!strs(it.choices) || it.choices.length !== 4) err(id, 'blank choices 4개');
          else if (new Set(it.choices).size !== 4) err(id, '보기 중복');
          if (!isIdx(it.answer, 4)) err(id, 'answer 범위');
          break;
        case 'classify':
          if (typeof it.ask !== 'string' || !it.ask.trim()) err(id, 'classify ask 없음');
          if (!strs(it.choices) || it.choices.length < 2 || it.choices.length > 4) err(id, 'classify choices 2~4개');
          else if (new Set(it.choices).size !== it.choices.length) err(id, '보기 중복');
          if (!isIdx(it.answer, it.choices?.length || 0)) err(id, 'answer 범위');
          break;
        case 'ox':
          if (typeof it.ask !== 'string' || !it.ask.trim()) err(id, 'ox ask 없음');
          if (JSON.stringify(it.choices) !== '["O","X"]') err(id, "ox choices는 ['O','X']");
          if (!isIdx(it.answer, 2)) err(id, 'answer 범위');
          break;
        case 'type':
          if (pid !== 'g6-1') err(id, 'type(쓰기)은 6과① 과거분사만');
          if (typeof it.answer !== 'string' || !/^[a-z]+$/.test(it.answer)) err(id, 'type answer는 소문자 영단어');
          if (it.accept !== undefined && !strs(it.accept)) err(id, 'accept는 문자열 배열');
          if (it.choices) err(id, 'type에는 choices 없음');
          break;
      }
    }
  }
}

// 과별·종류별 문항 수
const rows = [];
for (const book of GRAMMAR_BOOKS) for (const part of book.parts || []) {
  const c = Object.fromEntries(TYPES.map((t) => [t, 0]));
  for (const it of part.items || []) if (c[it.type] !== undefined) c[it.type]++;
  rows.push({ part: part.id, short: part.short, ...c, total: (part.items || []).length });
}
console.table(rows);
console.log('총 문항:', rows.reduce((s, r) => s + r.total, 0));
// 정답 위치 쏠림 (4지선다)
const pos = [0, 0, 0, 0];
for (const b of GRAMMAR_BOOKS) for (const p of b.parts) for (const it of p.items) if (['concept', 'blank'].includes(it.type)) pos[it.answer]++;
console.log('4지선다 정답 위치 분포(concept+blank):', pos.join(' / '));
if (warns.length) console.log('\n주의:\n  ' + warns.join('\n  '));
if (errors.length) { console.error('\n오류 ' + errors.length + '개:\n  ' + errors.join('\n  ')); process.exit(1); }
console.log('\nOK — 오류 없음');
