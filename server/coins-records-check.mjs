// V13.263 코인 · 기록 지키기 검사.
// - 요청 번호(rid): 알 사기 · 강화 · 행운 뽑기 · 코인 바꾸기 · 선생님 선물은 같은 번호로 다시 와도 한 번만 처리하고 같은 결과를 준다.
// - 미니게임 끝내기: 같은 판을 다시 보내도 한 번만 정산한다(짝 맞추기 · 벽 통과 · 펫 대행진 · 펫 아레나). 화면은 공용 함수(sendFinish)로 다시 보낸다.
// - 객관식: 모든 단어장에서 정답이 둘인 문제 0개. 500문제가 넘는 연습 결과. 학생에게 보내면 안 되는 답. 앱 업데이트를 미루는 화면.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { emptyState, migrateState } from './state.mjs';
import { passwordHash, publicProfile } from './auth.mjs';
import { service, allBooks } from './service.mjs';
import { SHARED_BOOKS } from './shared-books.mjs';
import { prehigh1Book } from './prehigh1-vocab.mjs';
import { huntBerryQuiz } from './hunt.mjs';
import { buildQuestion, grade, displayEnglish } from '../public/modules/core.js';
import { dealWalls } from '../public/modules/wall-rules.js';
import { BERRIES } from '../public/modules/hunt-rules.js';
import { RUNNER, UPGRADES } from '../public/modules/runner-rules.js';
import { cardMeaning } from '../public/modules/match-rules.js';
import * as ui from '../public/modules/ui.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

export async function runCoinsRecordsChecks(assert, expectStatus) {
  const state = emptyState(), hash = await passwordHash('QaCrPass1!');
  const student = (id, extra = {}) => ({ id, username: id, display_name: id, role: 'student', active: true, class_name: '예비고1', school_id: 'wonil-middle', school: '원일중', division: 'middle', password_hash: hash, created_at: Date.now() - 9 * 86400000, pets: [{ key: 'dog', first: true, acquired_at: 1 }], avatar_key: 'dog', ...extra });
  state.profiles.push(
    { id: 'qa-cr-t', username: 'qa_cr_t', display_name: '선생님', role: 'teacher', teacher_role: 'admin', owner: true, active: true, password_hash: hash, school_ids: state.schools.map(s => s.id), active_division: 'middle', active_school_id: 'wonil-middle' },
    student('qa-cr-a'), student('qa-cr-b'), student('qa-cr-c'), student('qa-cr-g'));
  state.sessions.push({ id: 'qa-cr-old', student_id: 'qa-cr-g', division: 'middle', school_id: 'wonil-middle', school: '원일중', total: 400, correct: 400, xp: 9000, answered_count: 400, ended_at: Date.now() - 5 * 86400000, created_at: Date.now() - 5 * 86400000 });
  migrateState(state);
  const t = {}, prof = id => state.profiles.find(p => p.id === id);
  for (const p of state.profiles.filter(x => x.id.startsWith('qa-cr-'))) t[p.id] = (await service(state, 'POST', '/login', { username: p.username, password: 'QaCrPass1!', division: 'middle', role: p.role === 'teacher' ? 'teacher' : undefined }, null))._cookie;
  const call = (who, path, body, method = 'POST') => service(state, method, path, body, t[who]);
  for (const id of ['qa-cr-a', 'qa-cr-b', 'qa-cr-c']) await call('qa-cr-t', '/teacher/gifts', { student_ids: [id], amount: 500 });
  for (let i = 0; i < 9; i++) await call('qa-cr-t', '/teacher/gifts', { student_ids: ['qa-cr-a'], amount: 500 });
  const coins = async id => (await call(id, '/rewards', {}, 'GET')).points_balance;

  /* ---------- 요청 번호: 두 번 와도 한 번만 ---------- */
  const twice = async (who, path, body, label, watch) => {
    const rid = `qa-${label}-0001`, first = await call(who, path, { ...body, rid }), mid = JSON.stringify(await watch()), keep = JSON.stringify(first.key ?? first.given ?? first.res ?? first.prize ?? first.sent ?? first.count ?? null);
    let second = null, error = '';
    try { second = await call(who, path, { ...body, rid }); } catch (err) { error = err.message; }
    assert(!error && JSON.stringify(await watch()) === mid, `V13.263 같은 요청 번호로 두 번 와도 한 번만: ${path}${error ? ` (${error})` : ''}`);
    assert(second?.again === true && JSON.stringify(second.key ?? second.given ?? second.res ?? second.prize ?? second.sent ?? second.count ?? null) === keep && Object.keys(first).filter(k => !k.startsWith('_') && k !== 'legend_news').every(k => k in second) && !second._push,
      `V13.263 다시 온 요청에는 처음과 같은 결과를 준다(푸시는 다시 보내지 않음): ${path}`);
    return first;
  };
  const A = 'qa-cr-a', wallet = async () => [await coins(A), prof(A).pets.length, prof(A).pet_shop || null];
  const c0 = await coins(A), pets0 = prof(A).pets.length;
  await twice(A, '/shop/egg', { kind: 'normal' }, 'egg', wallet);
  assert(prof(A).pets.length === pets0 + 1 && await coins(A) < c0, 'V13.263 알 사기: 코인은 한 번 빠지고 펫은 한 마리');
  await call(A, '/shop/egg', { kind: 'normal', rid: 'qa-egg-0002' });
  assert(prof(A).pets.length === pets0 + 2, 'V13.263 번호가 다르면 새 알을 산다(일부러 두 번 사기는 그대로)');
  await call(A, '/shop/egg', { kind: 'normal' });
  assert(prof(A).pets.length === pets0 + 3, 'V13.263 번호가 없는 요청(예전 화면)도 전처럼 된다');
  await twice(A, '/lucky/pull', { bet: 10 }, 'lucky', async () => [await coins(A), prof(A).pets.length, JSON.stringify(prof(A).bonus?.lucky || prof(A).lucky || null)]);
  prof(A).runner = { ...(prof(A).runner || {}), st: 5 };
  const upKey = Object.keys(UPGRADES)[0];
  await twice(A, '/runner/upgrade', { key: upKey }, 'runner', async () => [await coins(A), prof(A).runner?.up]);
  prof('qa-cr-b').hunt = { ...(prof('qa-cr-b').hunt || {}), stars: 5000 };
  const huntBefore = JSON.stringify(prof('qa-cr-b').hunt);
  await twice('qa-cr-b', '/hunt/exchange', { item: 'coins', amount: 10 }, 'hunt', async () => [await coins('qa-cr-b'), JSON.stringify(prof('qa-cr-b').hunt)]);
  assert(JSON.stringify(prof('qa-cr-b').hunt) !== huntBefore, 'V13.263 사냥 코인 바꾸기가 실제로 한 번 된다');
  prof('qa-cr-b').reel = { ...(prof('qa-cr-b').reel || {}), pearls: 5000 };
  await twice('qa-cr-b', '/reel/exchange', { item: 'coins', amount: 10 }, 'reel', async () => [await coins('qa-cr-b'), JSON.stringify(prof('qa-cr-b').reel)]);
  const boxes = () => ['qa-cr-b', 'qa-cr-c'].map(id => [(prof(id).gift_box?.log || []).length, prof(id).gift_box?.count]);
  for (const [label, body] of [['gift-coin', { amount: 10 }], ['gift-egg', { kind: 'egg' }], ['gift-pet', { kind: 'pet', pet_key: 'cat' }]]) {
    const n = prof('qa-cr-t').gifts_sent.length, log = (state.teacherLog || []).length;
    await twice('qa-cr-t', '/teacher/gifts', { student_ids: ['qa-cr-b', 'qa-cr-c'], ...body }, label, async () => boxes());
    assert(prof('qa-cr-t').gifts_sent.length === Math.min(30, n + 1) && (state.teacherLog || []).length <= Math.min(200, log + 1), `V13.263 선생님 선물(${label}): 보낸 선물 · 누가 했는지 기록도 한 줄만`);
  }
  await twice('qa-cr-t', '/teacher/students/bulk', { action: 'coin', student_ids: ['qa-cr-b', 'qa-cr-c'], amount: 10 }, 'bulk', async () => boxes());
  await twice('qa-cr-t', '/teacher/todo/cheer', { student_ids: ['qa-cr-b'], amount: 10 }, 'cheer', async () => boxes());
  for (let i = 0; i < 12; i++) await call('qa-cr-t', '/teacher/students/bulk', { action: 'coin', student_ids: ['qa-cr-c'], amount: 10, rid: `qa-many-${1000 + i}` });
  const box = prof('qa-cr-t').once?.done || [];
  assert(box.length === 5 && JSON.stringify(prof(A).once || '').length < 4000 && !publicProfile(prof(A)).once, 'V13.263 영수증은 계정마다 최근 5개(작게), 화면에는 보내지 않는다');
  await expectStatus(400, () => call('qa-cr-t', '/teacher/gifts', { student_ids: ['qa-cr-b'], amount: -1, rid: 'qa-bad-00001' }), 'V13.263 안 된 요청은 전처럼 오류');
  await call('qa-cr-t', '/teacher/gifts', { student_ids: ['qa-cr-b'], amount: 5, rid: 'qa-bad-00001' });
  assert(prof('qa-cr-t').gifts_sent.at(-1).amount === 5, 'V13.263 안 된 요청의 번호는 다시 쓸 수 있다(영수증을 남기지 않음)');

  /* ---------- 미니게임 끝내기: 게임마다 한 번만 정산 ---------- */
  const realNow = Date.now;
  const KST = 9 * 3600000;
  let clock = Math.floor((realNow() + KST) / 86400000) * 86400000 - KST + 12 * 3600000;
  const G = 'qa-cr-g', gameRange = [String(prehigh1Book.words[0].range || prehigh1Book.words[0].range_code || '1일')];
  const settledOnce = async (label, path, body) => {
    const before = await coins(G);
    const one = await call(G, path, body), mid = await coins(G), acts = JSON.stringify(prof(G).activity || state.activity || null);
    clock += 6000;
    const two = await call(G, path, body), after = await coins(G);
    assert(two.again === true && after === mid && one.coins === two.coins && JSON.stringify(prof(G).activity || state.activity || null) === acts, `V13.263 ${label}: 같은 판을 다시 보내도 코인 · 기록은 한 번만(결과는 같게)`);
    return { one, paid: mid - before };
  };
  Date.now = () => clock;
  try {
    const m = await call(G, '/games/match/start', { range_codes: gameRange }), ms = 60000;
    const w = Array.from({ length: 18 }, (_, i) => 1 + ((i * 37) % 11) / 10 + (i === 6 || i === 12 ? 1 : 0)), sum = w.reduce((a, b) => a + b, 0);
    let at = 0; const splits = w.map((x, i) => i === 17 ? ms : (at += Math.round(x / sum * ms)));
    clock += 4000 + ms + 26000; // 세 번 다시 보내느라 26초 늦게 도착해도
    const mr = await settledOnce('짝 맞추기', '/games/match/finish', { id: m.id, ms, misses: 0, splits });
    assert(mr.one.paid && mr.paid > 0 && !prof(G).games.match.r3?.sus, 'V13.263 짝 맞추기: 다시 보내느라 26초 늦어도 코인을 받는다');
    const wl = await call(G, '/games/wall/start', { range_codes: gameRange });
    clock += 60000;
    const wr = await settledOnce('벽 통과', '/games/wall/finish', { id: wl.id, picks: wl.walls.map(x => [x.answer, 2500]) });
    assert(wr.one.paid && wr.paid > 0, 'V13.263 벽 통과: 코인을 한 번 받는다');
    const ar = await call(G, '/games/arena/start', { team: ['dog'] });
    clock += 200000;
    await settledOnce('펫 아레나', '/games/arena/finish', { id: ar.id, inputs: [] });
    const rid = 'qa-cr-run-0001';
    await call(G, '/runner/start', { id: rid, stage: 1, rules: RUNNER.RULES });
    clock += 120000;
    await settledOnce('펫 대행진', '/runner/finish', { id: rid, input: null });
  } finally { Date.now = realNow; }

  /* ---------- 화면 공용 함수: 요청 번호 · 다시 보내기 ---------- */
  const realFetch = globalThis.fetch, sent = [];
  let script = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) });
    const step = script.shift();
    if (step === 'cut') throw new TypeError('Failed to fetch');
    return { ok: step.status < 400, status: step.status, headers: { get: () => 'application/json' }, json: async () => step.data };
  };
  try {
    script = ['cut', { status: 200, data: { key: 'cat' } }, { status: 200, data: { key: 'dog' } }];
    const lost = await ui.apiOnce?.('/shop/egg', { kind: 'normal' }).catch(err => err);
    const got = await ui.apiOnce?.('/shop/egg', { kind: 'normal' });
    await ui.apiOnce?.('/shop/egg', { kind: 'normal' });
    assert(lost instanceof Error && got.key === 'cat' && /^[a-z0-9-]{8,40}$/i.test(sent[0].body.rid) && sent[0].body.rid === sent[1].body.rid && sent[2].body.rid !== sent[0].body.rid, 'V13.263 화면: 끊긴 뒤 다시 누르면 같은 번호, 성공한 뒤에는 새 번호');
    sent.length = 0; script = ['cut', { status: 503, data: {} }, { status: 200, data: { paid: true } }];
    const ok = await ui.sendFinish('/games/wall/finish', { id: 'w1' }, { waits: [1, 1] });
    assert(ok.paid && sent.length === 3 && sent.every(x => x.body.id === 'w1'), 'V13.263 미니게임 끝내기: 같은 판 번호로 세 번까지 보낸다');
    sent.length = 0; script = ['cut', 'cut', 'cut'];
    const fail = await ui.sendFinish('/games/wall/finish', { id: 'w1' }, { waits: [1, 1] });
    assert(fail.resend && fail.reason === 'error' && sent.length === 3 && ui.resendHtml(fail).includes('data-resend') && ui.resendHtml(fail).includes('다시 보내기') && ui.resendHtml(ok) === '', 'V13.263 세 번 다 안 되면 "다시 보내기" 버튼');
    sent.length = 0; script = [{ status: 404, data: { error: '판을 찾지 못했어요.' } }];
    const gone = await ui.sendFinish('/games/wall/finish', { id: 'w1' }, { waits: [1, 1] });
    assert(!gone.resend && sent.length === 1 && gone.error === '판을 찾지 못했어요.', 'V13.263 서버가 안 된다고 답한 것은 다시 보내지 않는다');
  } finally { globalThis.fetch = realFetch; }
  for (const [file, path] of [['match-game', '/games/match/finish'], ['wall', '/games/wall/finish'], ['runner', '/runner/finish'], ['arena', '/games/arena/finish']]) {
    const js = source(`../public/modules/${file}.js`);
    assert(js.includes(`sendFinish('${path}'`) && !js.includes(`api('${path}'`) && js.includes('resendHtml(') && js.includes('bindResend('), `V13.263 ${file}: 끝내기는 공용 함수로 보내고 결과 화면에 "다시 보내기"`);
  }
  const screens = ['app.js', ...['pet-moments', 'arcade', 'hunt', 'reel', 'runner', 'stocks', 'streak-guard-ui'].map(x => `modules/${x}.js`)].map(x => source(`../public/${x}`)).join('\n');
  for (const path of ['/shop/egg', '/shop/streak-guard', '/lucky/pull', '/runner/upgrade', '/hunt/exchange', '/reel/exchange', '/market/trade', '/teacher/gifts', '/teacher/students/bulk', '/teacher/todo/cheer'])
    assert(screens.includes(`apiOnce('${path}'`) && !screens.includes(` api('${path}'`), `V13.263 화면이 요청 번호를 붙인다: ${path}`);

  /* ---------- 객관식: 정답이 둘인 문제 0개 ---------- */
  const books = [...allBooks(state), ...SHARED_BOOKS].filter(b => (b.words || []).length);
  const bad = []; let asked = 0;
  for (const book of books) {
    const ranges = new Map(), named = new Map(book.words.map(w => [displayEnglish(w.word), w]));
    for (const w of book.words) { const key = w.range || w.range_code || w.unit || ''; (ranges.get(key) || ranges.set(key, []).get(key)).push(w); }
    for (const pool of ranges.values()) for (const w of pool) for (const type of ['eng2mean_mc', 'mean2eng_mc', 'listen']) {
      const q = buildQuestion(w, type, pool, { fill: () => book.words }), right = q.options.filter(o => grade(type, o, w));
      // 다른 보기의 뜻을 써도 서버가 답으로 인정하면 정답이 둘이다(영어 → 뜻은 보기 그대로, 뜻 → 영어 · 듣기는 보기 단어의 뜻).
      const twin = q.options.filter(o => !right.includes(o) && grade('write_meaning', named.get(o)?.meaning || o, w));
      asked++;
      if (right.length !== 1 || twin.length || new Set(q.options).size !== q.options.length || (book.words.length > 60 && q.options.length !== 4)) bad.push(`${book.title} ${w.word} [${q.options.join(' | ')}]`);
    }
  }
  assert(asked > 10000 && !bad.length, `V13.263 모든 단어장 객관식(${asked}문제): 정답은 하나, 보기는 네 개 (${bad.length}개 틀림: ${bad.slice(0, 3).join(' / ')})`);
  const claim = { id: 'c1', word: 'claim', meaning: '주장하다' }, argue = { id: 'c2', word: 'argue', meaning: '주장하다, 논쟁하다' }, tree = { id: 'c3', word: 'tree', meaning: '나무' };
  for (let i = 0; i < 20; i++) {
    const q = buildQuestion(claim, 'mean2eng_mc', [claim, argue, tree]), q2 = buildQuestion(argue, 'eng2mean_mc', [claim, argue, tree]);
    assert(q.options.length === 2 && !q.options.includes('argue') && q2.options.length === 2 && !q2.options.includes('주장하다'), 'V13.263 claim · argue(주장하다)는 서로의 보기가 아니다. 보기가 모자라면 있는 만큼만(오류 없음)');
    const q3 = buildQuestion(claim, 'eng2mean_mc', [claim, tree, { id: 'c4', word: 'insist', meaning: '우기다' }], { aliasesOf: id => id === 'c1' ? ['우기다'] : [] });
    assert(!q3.options.includes('우기다'), 'V13.263 선생님이 허용한 뜻도 오답 보기에서 뺀다');
  }
  const wide = books.reduce((a, b) => b.words.length > a.words.length ? b : a), byEn = new Map(wide.words.map(w => [displayEnglish(w.word), w]));
  const twins = new Set(); let wallCount = 0, berry = 0;
  for (let i = 0; i < 60; i++) for (const wall of dealWalls(wide.words.slice(i * 20, i * 20 + 120))) {
    wallCount++;
    const face = wide.words.find(w => String(w.id) === String(wall.id));
    wall.options.forEach((o, n) => { if (n !== wall.answer && grade('write_meaning', wall.kind === 'mean2en' ? byEn.get(o).meaning : o, face)) twins.add(`${face.word}: ${o}`); });
  }
  for (let i = 0; i < 300; i++) {
    const p = { hunt: { live: { spot: 's1', throws: i } } }, q = huntBerryQuiz(p, { spot: 's1', berry: Object.keys(BERRIES)[0], words: wide.words.slice(i * 3, i * 3 + 60) });
    const w = byEn.get(q.en); berry++;
    if (q.choices.filter(c => grade('write_meaning', c, w)).length > 1 && q.choices.some(c => c !== cardMeaning(w.meaning) && grade('write_meaning', c, w))) twins.add(`${q.en}: ${q.choices.join('|')}`);
  }
  assert(wallCount > 500 && berry === 300 && !twins.size, `V13.263 벽 통과 · 사냥 열매 문제도 정답은 하나 (${twins.size}개: ${[...twins].slice(0, 3).join(' / ')})`);

  /* ---------- 500문제가 넘는 연습 ---------- */
  const ranges = [...new Set(prehigh1Book.words.map(w => w.range_code))].slice(0, 22), words = prehigh1Book.words.filter(w => ranges.includes(w.range_code)), byId = new Map(words.map(w => [w.id, w]));
  const s = await call('qa-cr-c', '/practice/start', { school: '원일중', mode: 'write_meaning', range_codes: ranges, cover_all: true, run_mode: 'practice' });
  const long = { x: state.practices.find(p => p.id === s.id) }, total = long.x.words.length;
  assert(total > 600, `V13.263 검사 준비: 500개가 넘는 연습(${total}개)`);
  for (let n = 0; n < total + 20 && !long.x.finished; n++) {
    await call('qa-cr-c', `/practice/${long.x.id}/answer`, { question_id: long.x.question_id, answer: byId.get(long.x.question.word_id).meaning });
    if (!long.x.finished) await call('qa-cr-c', `/practice/${long.x.id}/next`, {});
  }
  const rec = state.sessions.filter(x => x.student_id === 'qa-cr-c').at(-1) || {}, view = await call('qa-cr-c', `/practice/${long.x.id}`, {}, 'GET');
  assert(rec.answered_count === total && rec.unanswered_count === 0 && rec.wrong_count === 0 && rec.score === 100 && view.unanswered_count === 0 && view.wrong_count === 0 && JSON.stringify(rec).includes('100점'),
    `V13.263 ${total}문제를 다 맞히면 미응답 0 · 틀림 0 · 만점 보상 (미응답 ${rec.unanswered_count} · 틀림 ${rec.wrong_count} · 푼 문제 ${rec.answered_count})`);

  /* ---------- 숨겨야 할 답 ---------- */
  const hid = { id: 'x', role: 'student', hunt: { quiz: { id: 'q', en: 'cat', answer: '고양이', choices: ['고양이', '개'] } }, gift_box: { log: [{ id: 'g1', kind: 'pet', pet: 'dragon', opened: false }, { id: 'g2', kind: 'pet', pet: 'cat', opened: true }] }, once: { done: [] } };
  const out = publicProfile(hid);
  assert(!('answer' in out.hunt.quiz) && out.hunt.quiz.choices.length === 2 && !JSON.stringify(out).includes('dragon') && out.gift_box.log[1].pet === 'cat' && hid.hunt.quiz.answer === '고양이' && hid.gift_box.log[0].pet === 'dragon',
    'V13.263 학생에게 열매 문제의 답 · 안 연 선물 속 펫을 보내지 않는다(저장된 값은 그대로)');

  /* ---------- 앱 업데이트를 미루는 화면 ---------- */
  const pwa = source('../public/pwa.js'), from = pwa.indexOf('const SAFE_SCREENS'), code = pwa.slice(from < 0 ? pwa.indexOf('function updateIsSafe') : from, pwa.indexOf('function applyWaitingUpdate'));
  const node = (cls, o = {}) => ({ id: o.id || '', cls, childElementCount: o.kids || 0, matches: sel => sel.split(',').some(s => s === `.${cls}` || s === o.tag), getAttribute: k => o[k] || null, getBoundingClientRect: () => ({ width: o.w || 0, height: o.h || 0 }), pos: o.pos || 'static' });
  const safe = (screen, { over = [], modal = 0, focus = 'BODY', search = '' } = {}) => {
    const root = node('', { id: 'modal-root', kids: modal }), first = node(screen);
    const document = { activeElement: { tagName: focus }, body: { children: [node('', { id: 'app', w: 400, h: 800 }), node('', { id: 'toast', pos: 'fixed', w: 300, h: 40 }), root, ...over] },
      querySelector: sel => sel === '#app' ? { firstElementChild: first } : sel === '#modal-root' ? root : sel === '#modal-root .modal' ? (modal ? root : null) : sel === `.${screen}` ? first : null };
    return vm.runInNewContext(`${code};updateIsSafe()`, { document, location: { search }, innerWidth: 400, innerHeight: 800, getComputedStyle: n => ({ position: n.pos, visibility: 'visible' }) });
  };
  assert(['student-app', 'teacher-app', 'auth', 'boot'].every(x => safe(x)) && safe('btv', { search: '?tv=abc' }), 'V13.263 메뉴 · 로그인 화면(링크로 연 교실 TV)에서는 바로 업데이트');
  for (const x of ['session-app', 'gcv3', 'bw', 'rn-game', 'ptv']) assert(!safe(x), `V13.263 풀던 화면(${x})에서는 업데이트를 미룬다`);
  for (const [x, o] of [['fc-v1390', { role: 'dialog' }], ['rps-show', { pos: 'fixed' }], ['yw-show', { pos: 'fixed' }], ['lk-show', { pos: 'fixed' }]]) assert(!safe('student-app', { over: [node(x, { ...o, w: 400, h: 800 })] }), `V13.263 덮는 창(${x})이 열려 있으면 업데이트를 미룬다`);
  assert(!safe('student-app', { modal: 1 }) && !safe('student-app', { focus: 'TEXTAREA' }) && safe('student-app', { over: [node('emblems', { w: 0, h: 0 }), node('pwa-install-hint', { pos: 'fixed', w: 400, h: 90 })] }), 'V13.263 창 · 입력 중에는 미루고, 닫히면 업데이트한다');
  assert(/setTimeout\(\(\) => applyWaitingUpdate\(registration\), 5000\)/.test(pwa) && /setTimeout\(reloadWhenSafe, 3000\)/.test(pwa), 'V13.263 미룬 업데이트는 3~5초마다 다시 확인한다');
}
