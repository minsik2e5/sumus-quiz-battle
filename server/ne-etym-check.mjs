// V13.253 공용 단어장: 능률VOCA 어원편(고등, 2025 개정) 3,001단어 검사.
// - 단어표(docs/word-sources/ne-voca-etym-high-2025.tsv)와 한 글자도 다르지 않다: 3,001단어 · 67단원 · 표제어 1,626 · 파생어 1,375.
// - 보이는 곳: 고등부 모든 학교(앞으로 생길 고등학교 포함) + 예비고1(원일중 · 단원중). 중2 · 중3에는 안 보인다(거르기는 server/shared-books.mjs 한 곳).
// - 첫 화면(bootstrap)에는 단원 목록 · 단원별 표/파 개수만(단어 없음, KB 상한). 단어는 GET /shared-words로 단원 하나씩.
// - 표제어만(@h) · 파생어만(@d): 서버가 범위 이름으로 다시 거른다(연습 · 시험 · 과제 · 야차전). 고른 단어 id(word_kind)도 다시 확인한다.
// - 채점: 원본 뜻 조각 · 괄호 설명 뺀 형태 · [ ] 대안, 영국식 표기(dialog · behaviour).
// - 기존 학교 책 · 범위 · 단어 수 · 단어 id는 그대로(단원중을 넣은 V13.250.0과 같은지).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState, DEFAULT_SCHOOLS } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service, allBooks, scopedWords } from './service.mjs';
import { neEtymBook } from './ne-etym-vocab.mjs';
import { SHARED_BOOKS, sharedBookVisible, sharedUnits, sharedUnitPayload, splitSharedCode } from './shared-books.mjs';
import { RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { grade } from '../public/modules/core.js';
import { rangeLabel, recordRangeLabel } from '../public/modules/ui.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const kb = value => Buffer.byteLength(JSON.stringify(value)) / 1024;
// 이 책을 넣기 전(V13.250.0) 학생 화면의 학교 책: 학교, 반, 책 수, 범위 수, 단어 수. 바뀌면 안 된다.
const BEFORE = [
  ['wonil-middle', '중2', 4, 4, 246], ['wonil-middle', '중3', 3, 3, 212], ['wonil-middle', '예비고1', 1, 60, 1800],
  ['danwon-middle', '중2', 2, 2, 138], ['danwon-middle', '중3', 0, 0, 0], ['danwon-middle', '예비고1', 0, 0, 0],
  ['danwon-high', '고1A', 6, 27, 1273], ['danwon-high', '고1B', 6, 27, 1273], ['danwon-high-2', '고2', 1, 15, 572],
  ['seonbu-high', '고1A', 5, 28, 1059], ['gangseo-high', '고1B', 6, 26, 1131]
];
const SCHOOLS = { 'wonil-middle': '원일중', 'danwon-middle': '단원중', 'danwon-high': '단원고', 'danwon-high-2': '단원고2', 'seonbu-high': '선부고', 'gangseo-high': '강서고' };
// 학생 첫 화면 KB 상한(이 책 단원 목록은 약 3KB). 단어를 통째로 실으면 수백 KB라 바로 걸린다.
const SHARED_META_KB_MAX = 6;

export async function runNeEtymChecks(assert, expectStatus) {
  /* ---------- 단어표와 같다 ---------- */
  const book = neEtymBook, words = book.words;
  const tsv = source('../docs/word-sources/ne-voca-etym-high-2025.tsv').replace(/\r/g, '').trim().split('\n');
  assert(tsv[0] === '번호\t단원\t유형\t영단어\t영단어(원본 표기)\t뜻(의미축소)\t뜻(원본)', 'V13.253 단어표 머리줄');
  const rows = tsv.slice(1).map(line => line.split('\t'));
  const unitNames = [...new Set(rows.map(r => r[1]))];
  const SHORT = { '접사에 따라 뜻이 달라지는 혼동 어휘 1': '혼동 1', '접사에 따라 뜻이 달라지는 혼동 어휘 2': '혼동 2', '접사에 따라 뜻이 달라지는 혼동 어휘 3': '혼동 3', '-ly, -s가 붙어 뜻이 달라지는 혼동 어휘': '혼동 4', '철자가 비슷한 혼동 어휘 1': '혼동 5', '철자가 비슷한 혼동 어휘 2': '혼동 6', '철자가 비슷한 혼동 어휘 3': '혼동 7' };
  const codeOf = name => /^DAY \d\d$/.test(name) ? name : SHORT[name];
  assert(rows.length === 3001 && words.length === 3001 && book.units.length === 67 && unitNames.length === 67
    && words.filter(w => w.kind === 'h').length === 1626 && words.filter(w => w.kind === 'd').length === 1375,
  'V13.253 능률VOCA 어원편 3,001단어 · 67단원 · 표제어 1,626 · 파생어 1,375');
  assert(book.units.map(u => u.code).join() === [...Array.from({ length: 60 }, (_, i) => `DAY ${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 7 }, (_, i) => `혼동 ${i + 1}`)].join()
    && book.units.slice(60).map(u => u.desc).join('|') === unitNames.slice(60).join('|') && book.units.slice(0, 60).every(u => !u.desc),
  'V13.253 범위 이름: DAY 01 ~ DAY 60, 혼동 1 ~ 혼동 7(원래 단원 이름은 설명으로)');
  assert(rows.every(([n, unit, kind, word, original, shown, full], i) => {
    const w = words[i];
    return Number(n) === i + 1 && w.id === `ne-etym:${String(i + 1).padStart(4, '0')}` && w.range_code === codeOf(unit) && w.kind === (kind === '표' ? 'h' : 'd')
      && w.word === word && (w.word_source || w.word) === original && w.meaning === shown && (w.meaning_full || w.meaning) === full;
  }), 'V13.253 번호 · 단원 · 유형 · 영단어 · 원본 표기 · 의미축소 뜻 · 원본 뜻이 단어표와 한 글자도 다르지 않고, id는 ne-etym:0001 꼴(다시 매기지 않음)');
  // 파생어의 표제어 = 같은 단원에서 바로 위 표제어.
  let head = null, unit = null, headOk = true;
  for (const w of words) { if (w.range_code !== unit) { unit = w.range_code; head = null; } if (w.kind === 'h') { head = w.word; if (w.head) headOk = false; } else if (w.head !== head || !head) headOk = false; }
  assert(headOk && words.find(w => w.word === 'progressive').head === 'progress', 'V13.253 파생어마다 바로 위 표제어(progress → progressive)');
  const unitsOf = new Map(); for (const w of words) { if (!unitsOf.has(w.word)) unitsOf.set(w.word, new Set()); unitsOf.get(w.word).add(w.range_code); }
  assert([...unitsOf.values()].filter(set => set.size > 1).length === 163 && new Set(words.map(w => w.id)).size === 3001, 'V13.253 두 단원에 나오는 단어 163개는 단원마다 그대로 둔다(id는 모두 다름)');
  const alt = words.filter(w => w.alt_spellings);
  assert(alt.length === 23 && alt.every(w => w.word_source === `${w.word}(${w.alt_spellings[0]})`), 'V13.253 미국/영국 표기 23개: 단어는 앞쪽, 괄호 안 표기는 alt_spellings');
  const otherIds = new Set(allBooks({ extraBooks: [] }).flatMap(b => b.words || []).map(w => w.id));
  assert(words.every(w => !otherIds.has(w.id)) && !allBooks({ extraBooks: [] }).some(b => b.id === book.id), 'V13.253 공용 책은 학교 책 목록(allBooks)에 들어가지 않고 단어 id도 겹치지 않는다');
  const units = sharedUnits(book);
  assert(units.reduce((n, u) => n + u.h, 0) === 1626 && units.reduce((n, u) => n + u.d, 0) === 1375 && units.slice(60).every(u => u.d === 0)
    && units.slice(0, 60).every(u => u.h >= 18 && u.h <= 29 && u.d >= 0 && u.d <= 37), 'V13.253 단원별 표/파 개수(DAY는 표제어 18~29 · 파생어 0~37, 혼동 단원은 표제어만)');

  /* ---------- 채점 ---------- */
  const w = name => words.find(x => x.word === name);
  const okMeaning = (name, answer) => grade('write_meaning', answer, w(name));
  assert(okMeaning('progressive', '혁신적인') && okMeaning('progressive', '진보적인') && okMeaning('profile', '윤곽') && okMeaning('revise', '교정하다') && okMeaning('revise', '개정하다')
    && okMeaning('propose', '제시하다') && okMeaning('produce', '제조하다') && okMeaning('investigate', '연구하다') && okMeaning('judgment', '판단력') && okMeaning('judgment', '판단'),
  'V13.253 뜻쓰기: 원본 뜻 조각 · 괄호 설명을 뺀 형태 · [ ] 대안도 정답(혁신적인 · 윤곽 · 교정하다 · 제시하다 · 판단력)');
  assert(!okMeaning('progressive', '보수적인') && !okMeaning('revise', '읽다') && !okMeaning('profile', '얼굴') && words.every(x => grade('write_meaning', x.meaning, x)),
    'V13.253 틀린 뜻은 받지 않고, 화면 뜻(의미축소) 그대로는 모두 정답');
  assert(grade('spell', 'dialogue', w('dialogue')) && grade('spell', 'dialog', w('dialogue')) && grade('write_en', 'behaviour', w('behavior')) && grade('spell', 'colonise', w('colonize'))
    && grade('mean2eng', 'labor', w('labor')) && !grade('spell', 'dialogs', w('dialogue')) && alt.every(x => grade('spell', x.alt_spellings[0], x) && grade('spell', x.word, x)),
  'V13.253 영어 쓰기: 영국식 표기(dialog · behaviour · colonise)도 정답, 23개 모두');

  /* ---------- 보이는 곳 ---------- */
  const school = id => DEFAULT_SCHOOLS.find(s => s.id === id);
  assert(['danwon-high', 'danwon-high-2', 'seonbu-high', 'gangseo-high'].every(id => sharedBookVisible(book, school(id), null) && sharedBookVisible(book, school(id), '고1A'))
    && sharedBookVisible(book, { id: 'new-high', name: '새고', division: 'high' }, '고1A')
    && ['wonil-middle', 'danwon-middle'].every(id => sharedBookVisible(book, school(id), '예비고1') && !sharedBookVisible(book, school(id), '중2') && !sharedBookVisible(book, school(id), '중3') && !sharedBookVisible(book, school(id), null)),
  'V13.253 공용 책: 고등부 모든 학교(새로 생길 고등학교 포함) · 예비고1에게 보이고, 중2 · 중3(· 중학교 전체 대상)에는 안 보인다');
  assert(SHARED_BOOKS.length === 1 && book.shared === 'high' && !book.school_id && book.exam_period === 'etym', 'V13.253 책 한 권(학교마다 복사하지 않음), shared: high, 시험 묶음 etym(중간 · 기말과 따로)');

  /* ---------- 학생 · 선생님 ---------- */
  const state = emptyState();
  const hash = await passwordHash('QaNePass1!');
  const student = (id, schoolId, cls) => ({ id, username: id, display_name: id, role: 'student', active: true, class_name: cls, school_id: schoolId, school: SCHOOLS[schoolId], division: schoolId.endsWith('middle') ? 'middle' : 'high', password_hash: hash, created_at: Date.now() - 86400000, pets: [{ key: 'dog', first: true, acquired_at: 1 }], avatar_key: 'dog' });
  state.profiles.push(
    { id: 'qa-ne-teacher', username: 'qa_ne_teacher', display_name: '선생님', role: 'teacher', active: true, password_hash: hash, school_ids: [], division_ids: ['middle', 'high'], active_division: 'high', active_school_id: 'danwon-high' },
    student('qa-ne-w2', 'wonil-middle', '중2'), student('qa-ne-w3', 'wonil-middle', '중3'), student('qa-ne-wp', 'wonil-middle', '예비고1'),
    student('qa-ne-d2', 'danwon-middle', '중2'), student('qa-ne-d3', 'danwon-middle', '중3'), student('qa-ne-dp', 'danwon-middle', '예비고1'),
    student('qa-ne-1a', 'danwon-high', '고1A'), student('qa-ne-1b', 'danwon-high', '고1B'), student('qa-ne-h2', 'danwon-high-2', '고2'), student('qa-ne-sb', 'seonbu-high', '고1A'), student('qa-ne-gs', 'gangseo-high', '고1B')
  );
  for (const p of state.profiles.filter(x => x.role === 'student')) state.sessions.push({ id: 'qa-ne-coins-' + p.id, student_id: p.id, division: p.division, school_id: p.school_id, school: p.school, total: 10, correct: 9, answered_count: 10, xp: 120, reward_points: 1000, created_at: Date.now() - 3600000 });
  migrateState(state);
  const t = {};
  for (const p of state.profiles.filter(x => x.id.startsWith('qa-ne-'))) t[p.id] = (await service(state, 'POST', '/login', { username: p.username, password: 'QaNePass1!', division: p.division || 'high', role: p.role === 'teacher' ? 'teacher' : undefined }, null))._cookie;
  const boot = id => service(state, 'GET', '/bootstrap', {}, t[id]);
  const who = { 'wonil-middle|중2': 'qa-ne-w2', 'wonil-middle|중3': 'qa-ne-w3', 'wonil-middle|예비고1': 'qa-ne-wp', 'danwon-middle|중2': 'qa-ne-d2', 'danwon-middle|중3': 'qa-ne-d3', 'danwon-middle|예비고1': 'qa-ne-dp',
    'danwon-high|고1A': 'qa-ne-1a', 'danwon-high|고1B': 'qa-ne-1b', 'danwon-high-2|고2': 'qa-ne-h2', 'seonbu-high|고1A': 'qa-ne-sb', 'gangseo-high|고1B': 'qa-ne-gs' };
  const runtime = allBooks({ extraBooks: [] }), ids = list => list.flatMap(b => b.words || []).map(x => x.id).sort().join();
  const sizes = {};
  for (const [schoolId, cls, nBooks, nRanges, nWords] of BEFORE) {
    const b = await boot(who[`${schoolId}|${cls}`]);
    const ws = b.books.flatMap(x => x.words || []);
    const before = runtime.filter(x => x.school_id === schoolId && (!x.grade || x.grade === cls));
    assert(b.books.length === nBooks && new Set(ws.map(x => x.range_code)).size === nRanges && ws.length === nWords && ids(b.books) === ids(before) && !ws.some(x => x.id.startsWith('ne-etym:')),
      `V13.253 ${SCHOOLS[schoolId]} ${cls} 학교 책 ${nBooks}권 · 범위 ${nRanges}개 · 단어 ${nWords}개 · 단어 id가 전(V13.250.0)과 같다`);
    const sees = cls === '예비고1' || !schoolId.endsWith('middle');
    const sb = b.shared_books || [];
    assert(sees ? sb.length === 1 && sb[0].id === 'ne-etym' && sb[0].units.length === 67 && !sb[0].words && sb[0].period_label === '능률VOCA 어원편' && !sb[0].grade && kb(sb) <= SHARED_META_KB_MAX : sb.length === 0,
      `V13.253 ${SCHOOLS[schoolId]} ${cls}: ${sees ? `능률VOCA 어원편 단원 67개 · 개수만(단어 없음, ${kb(sb).toFixed(1)}KB ≤ ${SHARED_META_KB_MAX}KB)` : '공용 책이 안 보인다'}`);
    sizes[`${SCHOOLS[schoolId]} ${cls}`] = { after: Math.round(kb(b)), before: Math.round(kb({ ...b, shared_books: undefined })) };
  }
  const hb = await boot('qa-ne-1a');
  const unit1 = hb.shared_books[0].units[0], conf = hb.shared_books[0].units[60];
  assert(unit1.code === 'DAY 01' && unit1.h === units[0].h && unit1.d === units[0].d && conf.code === '혼동 1' && conf.d === 0 && conf.desc === '접사에 따라 뜻이 달라지는 혼동 어휘 1',
    'V13.253 첫 화면 단원 줄: 이름 · 표제어 수 · 파생어 수(혼동 단원은 파생어 0 · 원래 이름)');
  assert(!JSON.stringify(hb).includes('accepted_meanings') || !JSON.stringify(hb.shared_books).includes('accepted'), 'V13.253 첫 화면에 공용 책 정답 인정 목록이 없다');
  // 선생님 첫 화면: 고등학교는 그대로, 중학교는 예비고1 대상에서만(grade: '예비고1'). 예산 400KB 안.
  const teacherHigh = await boot('qa-ne-teacher');
  state.profiles.find(p => p.id === 'qa-ne-teacher').active_division = 'middle';
  state.profiles.find(p => p.id === 'qa-ne-teacher').active_school_id = 'wonil-middle';
  const teacherMiddle = await boot('qa-ne-teacher');
  assert(teacherHigh.shared_books?.[0]?.units.length === 67 && !teacherHigh.shared_books[0].grade && teacherMiddle.shared_books?.[0]?.grade === '예비고1'
    && kb(teacherHigh) < RESPONSE_BUDGET_KB.teacher_bootstrap && kb(teacherMiddle) < RESPONSE_BUDGET_KB.teacher_bootstrap,
  `V13.253 선생님 첫 화면: 고등학교는 공용 책, 원일중은 예비고1 대상 표시(고등 ${kb(teacherHigh).toFixed(0)}KB · 원일중 ${kb(teacherMiddle).toFixed(0)}KB < ${RESPONSE_BUDGET_KB.teacher_bootstrap}KB)`);
  sizes['선생님 단원고'] = Math.round(kb(teacherHigh)); sizes['선생님 원일중'] = Math.round(kb(teacherMiddle));

  /* ---------- 단원 단어 GET ---------- */
  const get = (id, unitCode, bookId = 'ne-etym') => service(state, 'GET', '/shared-words', { book: bookId, unit: unitCode }, t[id]);
  const day1 = await get('qa-ne-1a', 'DAY 01');
  assert(day1.words.length === unit1.h + unit1.d && day1.words.every(x => x.range_code === 'DAY 01' && x.word && x.meaning && !('accepted_meanings' in x) && !('meaning_full' in x))
    && day1.words.find(x => x.word === 'progressive').head === 'progress' && day1.mastery?.total === day1.words.length && kb(day1) <= RESPONSE_BUDGET_KB.shared_unit,
  `V13.253 GET /shared-words: 단원 하나의 단어만(정답 인정 목록 없음, 파생어의 표제어, 단원 정복 상태, ${kb(day1).toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.shared_unit}KB)`);
  let biggest = 0; for (const u of book.units) biggest = Math.max(biggest, kb(sharedUnitPayload(book, u.code)));
  assert(biggest <= RESPONSE_BUDGET_KB.shared_unit && sharedUnitPayload(book, 'DAY 01') === sharedUnitPayload(book, 'DAY 01'), `V13.253 가장 큰 단원도 ${biggest.toFixed(1)}KB ≤ ${RESPONSE_BUDGET_KB.shared_unit}KB, 단원 답은 한 번 만들어 둔다`);
  assert((await get('qa-ne-wp', '혼동 7')).words.every(x => x.kind === 'h') && (await get('qa-ne-dp', 'DAY 60')).words.length > 0 && (await get('qa-ne-teacher', 'DAY 02')).words.length > 0,
    'V13.253 예비고1(원일중 · 단원중)과 원일중 선생님(예비고1 대상)도 단원 단어를 받는다');
  await expectStatus(403, () => get('qa-ne-w2', 'DAY 01'), 'V13.253 중2는 공용 책 단어를 받을 수 없다');
  await expectStatus(403, () => get('qa-ne-d3', 'DAY 01'), 'V13.253 단원중 중3도 받을 수 없다');
  await expectStatus(404, () => get('qa-ne-1a', 'DAY 61'), 'V13.253 없는 단원은 404');
  await expectStatus(403, () => get('qa-ne-1a', 'DAY 01', 'nope'), 'V13.253 없는 책은 403');
  await expectStatus(405, () => service(state, 'POST', '/shared-words', { book: 'ne-etym', unit: 'DAY 01' }, t['qa-ne-1a']), 'V13.253 단원 단어는 GET으로만(보기 요청)');

  /* ---------- 표제어만 · 파생어만: 서버가 다시 거른다 ---------- */
  const all = scopedWords(state, 'danwon-high', ['DAY 01'], '고1A'), h = scopedWords(state, 'danwon-high', ['DAY 01@h'], '고1A'), d = scopedWords(state, 'gangseo-high', ['DAY 01@d'], '고1B');
  assert(all.length === unit1.h + unit1.d && h.length === unit1.h && h.every(x => x.kind === 'h') && d.length === unit1.d && d.every(x => x.kind === 'd') && splitSharedCode('DAY 01@d').kind === 'd',
    'V13.253 범위 DAY 01 = 전체, DAY 01@h = 표제어만, DAY 01@d = 파생어만(학교가 달라도 같은 단어)');
  const mixed = scopedWords(state, 'danwon-high', ['L1', 'DAY 02@h'], '고1A');
  assert(mixed.some(x => x.range_code === 'L1') && mixed.filter(x => x.id.startsWith('ne-etym:')).every(x => x.kind === 'h' && x.range_code === 'DAY 02'), 'V13.253 학교 범위와 공용 범위를 함께 고를 수 있다');
  await expectStatus(400, () => Promise.resolve().then(() => scopedWords(state, 'danwon-high', ['혼동 1@d'], '고1A')), 'V13.253 파생어가 없는 단원을 파생어만으로 고르면 못 찾는다');
  await expectStatus(400, () => Promise.resolve().then(() => scopedWords(state, 'wonil-middle', ['DAY 01'], '중2')), 'V13.253 중2 범위로는 공용 책을 쓸 수 없다');
  assert(scopedWords(state, 'wonil-middle', ['DAY 01'], '예비고1').length === all.length && scopedWords(state, 'wonil-middle', ['1일'], '예비고1').length === 30, 'V13.253 예비고1은 공용 책과 자기 책(1일)을 모두 쓴다');
  // 연습: 범위로 시작 · 고른 단어로 시작.
  const pr = await service(state, 'POST', '/practice/start', { school: '단원고', range_codes: ['DAY 03@d'], mode: 'write_meaning', target: 10, run_mode: 'practice' }, t['qa-ne-1a']);
  const practice = state.practices.find(x => x.id === pr.id);
  assert(practice.words.length > 0 && practice.words.every(id => words.find(x => x.id === id)?.kind === 'd' && words.find(x => x.id === id).range_code === 'DAY 03') && practice.range_codes.join() === 'DAY 03@d',
    'V13.253 연습 문제를 파생어만(DAY 03@d)으로 시작하면 서버가 그 단원 파생어만 낸다');
  assert(pr.question?.prompt && words.some(x => x.word === pr.question.prompt && x.kind === 'd' && x.range_code === 'DAY 03'), 'V13.253 첫 문제가 그 단원 파생어로 나온다');
  await service(state, 'POST', `/practice/${pr.id}/finish`, {}, t['qa-ne-1a']).catch(() => null);
  state.practices = state.practices.filter(x => x.student_id !== 'qa-ne-1a');
  const hIds = words.filter(x => x.range_code === 'DAY 04' && x.kind === 'h').slice(0, 6).map(x => x.id), dId = words.find(x => x.range_code === 'DAY 04' && x.kind === 'd').id;
  await expectStatus(409, () => service(state, 'POST', '/practice/start', { school: '단원고', word_ids: [...hIds, dId], word_kind: 'h', mode: 'write_meaning', run_mode: 'practice', exam_style: true }, t['qa-ne-1a']),
    'V13.253 표제어만으로 고른 단어에 파생어가 섞여 오면 서버가 막는다(화면 값만 믿지 않음)');
  const ok = await service(state, 'POST', '/practice/start', { school: '단원고', word_ids: hIds, word_kind: 'h', mode: 'write_meaning', run_mode: 'practice', exam_style: true }, t['qa-ne-1a']);
  assert(state.practices.find(x => x.id === ok.id)?.words.length === 6, 'V13.253 표제어만 고른 단어로 연습 문제를 시작한다');
  state.practices = state.practices.filter(x => x.student_id !== 'qa-ne-1a');
  await expectStatus(409, () => service(state, 'POST', '/practice/start', { school: '원일중', word_ids: hIds, mode: 'write_meaning', run_mode: 'practice' }, t['qa-ne-w2']), 'V13.253 중2는 공용 단어 id로도 연습할 수 없다');
  await expectStatus(400, () => service(state, 'POST', '/practice/start', { school: '원일중', range_codes: ['DAY 01'], mode: 'write_meaning', target: 10, run_mode: 'practice' }, t['qa-ne-w3']), 'V13.253 중3은 공용 범위로 연습할 수 없다');
  // 선생님 시험 · 과제: 범위 이름을 그대로 저장해 나중에 문제를 만들 때도 같은 유형만.
  state.profiles.find(p => p.id === 'qa-ne-teacher').active_division = 'high';
  state.profiles.find(p => p.id === 'qa-ne-teacher').active_school_id = 'danwon-high';
  const now = Date.now();
  const exam = await service(state, 'POST', '/exams', { title: 'QA 어원 시험', class_name: '고1A', school: '단원고', range_codes: ['DAY 05@h'], exam_type: 'eng2mean_mc', question_count: 5, duration_sec: 300, passing_score: 70, max_attempts: 1, available_at: now - 1000, due_at: now + 3600000, release_result: true }, t['qa-ne-teacher']);
  const attempt = await service(state, 'POST', '/exams/start', { exam_id: exam.id }, t['qa-ne-1a']);
  const stored = state.examAttempts.find(a => a.id === attempt.attempt?.id);
  const examWordIds = (stored?.keys || []).map(x => x.id);
  assert(exam.range_codes.join() === 'DAY 05@h' && examWordIds.length === 5 && examWordIds.every(id => words.find(x => x.id === id)?.kind === 'h' && words.find(x => x.id === id).range_code === 'DAY 05'),
    'V13.253 선생님 시험(DAY 05 표제어만): 학생 문제가 그 단원 표제어로만 나온다');
  const asg = await service(state, 'POST', '/assignments', { title: 'QA 어원 과제', class_name: '고1A', school_id: 'danwon-high', range_codes: ['DAY 06@d', 'DAY 07'], target_questions: 20, due_at: now + 86400000 }, t['qa-ne-teacher']);
  assert((asg.range_codes || state.assignments.at(-1)?.range_codes || []).join() === 'DAY 06@d,DAY 07', 'V13.253 선생님 과제도 파생어만 · 전체를 범위 이름으로 저장한다');
  state.profiles.find(p => p.id === 'qa-ne-teacher').active_division = 'middle';
  state.profiles.find(p => p.id === 'qa-ne-teacher').active_school_id = 'wonil-middle';
  await expectStatus(400, () => service(state, 'POST', '/exams', { title: 'QA 중2 어원', class_name: '중2', school: '원일중', range_codes: ['DAY 01'], exam_type: 'eng2mean_mc', question_count: 5, duration_sec: 300, passing_score: 70, max_attempts: 1, available_at: now - 1000, due_at: now + 3600000, release_result: true }, t['qa-ne-teacher']),
    'V13.253 선생님도 중2 대상 시험에는 공용 범위를 넣을 수 없다');
  const preExam = await service(state, 'POST', '/exams', { title: 'QA 예비고1 어원', class_name: '예비고1', school: '원일중', range_codes: ['DAY 01@d'], exam_type: 'eng2mean_mc', question_count: 5, duration_sec: 300, passing_score: 70, max_attempts: 1, available_at: now - 1000, due_at: now + 3600000, release_result: true }, t['qa-ne-teacher']);
  assert(preExam.range_codes.join() === 'DAY 01@d', 'V13.253 원일중 예비고1 대상 시험에는 공용 범위(파생어만)를 넣을 수 있다');

  /* ---------- 야차전: 다른 학교끼리 같은 범위 ---------- */
  const room = await service(state, 'POST', '/battle/rooms', { stake: 10, range_codes: ['DAY 08@h'], mode: 'speed', range_mode: 'same' }, t['qa-ne-1b']);
  const joined = await service(state, 'POST', '/battle/join', { code: room.code, stake: 10 }, t['qa-ne-gs']);
  const battle = state.battles.find(b => b.id === room.id);
  assert(joined.status === 'active' && battle.guest_school_id === 'gangseo-high' && battle.guest_range_codes.join() === 'DAY 08@h' && battle.range_mode === 'each',
    'V13.253 야차전: 방 범위가 공용 책(DAY 08 표제어만)이면 다른 학교(강서고) 친구가 범위를 안 골라도 같은 범위로 들어온다');
  await expectStatus(409, async () => {
    const r2 = await service(state, 'POST', '/battle/rooms', { stake: 10, range_codes: ['L2'], mode: 'speed' }, t['qa-ne-sb']);
    return service(state, 'POST', '/battle/join', { code: r2.code, stake: 10 }, t['qa-ne-1a']);
  }, 'V13.253 학교 범위(선부고 L2) 방은 전처럼 다른 학교 친구가 자기 범위를 골라야 한다');
  const guestWords = scopedWords(state, 'gangseo-high', ['DAY 08@h'], '고1B'), hostWords = scopedWords(state, 'danwon-high', ['DAY 08@h'], '고1B');
  assert(guestWords.map(x => x.id).join() === hostWords.map(x => x.id).join(), 'V13.253 같은 공용 범위는 학교가 달라도 같은 단어');

  /* ---------- 화면 ---------- */
  assert(rangeLabel('단원고', 'DAY 01') === 'DAY 01' && rangeLabel('선부고', 'DAY 01@h') === 'DAY 01 표제어' && recordRangeLabel({ division: 'middle' }, '혼동 3@d') === '혼동 3 파생어' && rangeLabel('단원고', '24') === '24번' && recordRangeLabel({ division: 'middle' }, '5') === '5과',
    'V13.253 범위 이름: DAY 01 · DAY 01 표제어 · 혼동 3 파생어(중학생도 "과"를 붙이지 않음), 학교 범위 이름은 그대로');
  const ui = source('../public/modules/common-book.js'), studentUi = source('../public/modules/student.js'), app = source('../public/app.js'), battleUi = source('../public/modules/battle.js');
  assert(ui.includes('/shared-words?book=') && ui.includes('표제어만') && ui.includes('파생어만') && ui.includes('disabled') && /kindChipsShown[^\n]*'d'\) > 0/.test(ui),
    'V13.253 화면: 단원은 GET /shared-words로 받고, [전체] [표제어만] [파생어만] 칩은 파생어가 없으면 숨기고 0개 유형은 누를 수 없다');
  assert(studentUi.includes("['final', 'midterm', SHARED_PERIOD]") && (studentUi.match(/unitKindRow\(A, active\)/g) || []).length === 2 /* V13.257 #321 범위 고르기 두 겹(접힌 줄 · 한 범위) 아래 */ && studentUi.includes('sel.kindChips') && studentUi.includes('kinds: true')
    && source('../public/modules/teacher-class.js').includes("kindChips(A, r.selected, { attr: 'data-wz-kind' })") /* V13.261 과제 만들기는 수업 마법사 */ && source('../public/modules/teacher-class.js').includes('withKind(A, r.selected)') && source('../public/modules/teacher-class.js').includes('const range_codes = withKind(A, r.selected);') && battleUi.includes("data-rs-kind") && battleUi.includes('data-yb="kind"'),
  'V13.253 칩 자리: 단어 학습(카드 외우기 포함) · 연습 문제 · 범위 고르기 · 선생님 시험 · 과제 만들기 · 야차전 범위');
  // V13.257 #321 단어 학습 범위 고르기(시험 · 종류 한 줄 칩)와 합침: 공용 단어장 묶음은 종류로 나누지 않고 책 이름 칩 한 칸,
  // 중학생도 공용 단어장이 같이 보이면 [학교 책] [능률VOCA 어원편] 칩, 범위 칩 숫자는 공용 단원 개수(lessonCounts).
  assert(studentUi.includes('if (middle && groups.length < 2) return') && studentUi.includes('if (middle || group.period === SHARED_PERIOD) return [{') && studentUi.includes('c.whole || c.type === A.memorizeRangeType')
    && /function vocabRangePicker[\s\S]*?lessonCounts\(A, code, state\.words\)/.test(studentUi),
  'V13.257 단어 학습 범위 고르기 칩에 공용 단어장 묶음이 한 칸으로 들어가고, 중학생도 묶음을 바꿀 수 있다');
  assert(source('./build-assets.mjs').includes('"v13253.css"') && source('../public/v13253.css').includes('.word-kind-chips-v13253') && source('../public/v13253.css').includes('.ne-head-v13253'),
    'V13.253 칩 · 표제어 줄 CSS(v13253.css)가 CSS 묶음에 들어 있다');
  for (const [file, text] of [['dungeon', source('../public/modules/dungeon.js')], ['arcade-games', source('../public/modules/arcade-games.js')], ['party-tv', source('../public/modules/party-tv.js')]]) {
    assert(text.includes('{ shared: false }'), `V13.253 ${file}: 공용 단원은 이 화면 범위에 넣지 않는다(문제를 화면이 만들기 때문)`);
  }
  return sizes;
}
