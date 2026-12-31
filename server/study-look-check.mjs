// V13.273 학습 첫 화면 고르기(원래 · A 펫 카드 · B 오늘의 길) 검사
// 1. 고르지 않은 학생은 원래 화면 그대로, 고른 안의 파일만 그때 불러온다(처음 여는 파일 · CSS 묶음에 없다).
// 2. A · B 모두 큰 버튼이 하나이고 학년 · 상태마다 맞는 곳으로 간다. 새 서버 요청은 없다. 움직임은 transform · opacity만.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service, allBooks } from './service.mjs';
import { studentPage, studyHubProgress, blankVisible, listenVisible, noWordsYet, vocabRangeChoices } from '../public/modules/student.js';
import { studyLookKey } from '../public/modules/study-look.js';
import * as lookA from '../public/modules/looks/study-a.js';
import * as lookB from '../public/modules/looks/study-b.js';

const path = p => fileURLToPath(new URL('../public/' + p, import.meta.url)), source = p => readFileSync(path(p), 'utf8');
export async function runStudyLookChecks(assert) {
  const js = ['modules/study-look.js', 'modules/looks/study-common.js', 'modules/looks/study-a.js', 'modules/looks/study-b.js'].map(source), css = ['study-look.css', 'study-look-a.css', 'study-look-b.css'].map(source);
  /* ---------- 고른 안만 불러온다 ---------- */
  const sw = source('sw.js'), bundle = source('app.bundle.css'), student = source('modules/student.js');
  assert(!/looks\/study-|study-look(-[ab])?\.css/.test(sw) && sw.includes('/modules/study-look.js') && !bundle.includes('.stl-cta') && !/from '\.\/looks\//.test(student + js[0]) && js[0].includes('import(`./looks/study-${key}.js`)'), 'V13.273 학습 A · B 화면은 고른 학생만 받는다(처음 받는 파일 · CSS 묶음에 없음)');
  assert(!js.some(s => /\bapi\(|fetch\(|setInterval\(/.test(s)), 'V13.273 학습 A · B 화면은 새 서버 요청 · 자동 새로고침이 없다');
  assert(css.every(s => !/transition:[^;}]*(width|height|left|top|bottom|margin)/.test(s) && !/@keyframes/.test(s)) && css.every(s => /prefers-reduced-motion/.test(s) || !/animation:|transition:/.test(s)), 'V13.273 학습 A · B 화면의 움직임은 transform · opacity만, "움직임 줄이기"를 따른다');
  assert(css[0].includes('body:has(.stl) .pwa-install-hint{display:none}'), 'V13.273 앱 설치 안내가 학습의 큰 버튼을 가리지 않는다');
  assert(Number(css[0].match(/\.stl-cta\{[^}]*min-height:(\d+)px/)?.[1]) >= 54, 'V13.273 큰 버튼은 엄지로 누르기 좋은 높이');
  assert(!css.join().match(/\.sl-/), 'V13.273 학교 대항전(sl-) 이름과 겹치지 않는다');
  for (const f of ['modules/looks/study-a.js', 'modules/looks/study-b.js', 'study-look-a.css', 'study-look-b.css']) assert(existsSync(path(f)), `V13.273 안마다 파일이 따로 있다: ${f}`);

  /* ---------- 학년 · 상태마다 ---------- */
  const store = new Map(), hadLs = 'localStorage' in globalThis, oldLs = hadLs ? globalThis.localStorage : null;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } });
  try {
    const state = emptyState(), hash = await passwordHash('QaLook1!');
    for (const [id, school, schoolId, division, cls] of [['look-h', '단원고', 'danwon-high', 'high', '고1A'], ['look-m', '원일중', 'wonil-middle', 'middle', '중2'], ['look-e', 'SUMUS 초등', 'sumus-elementary', 'elementary', '예비중1'], ['look-s', 'SUMUS 초등', 'sumus-elementary', 'elementary', '초5']])
      state.profiles.push({ id, username: id, display_name: '학습', role: 'student', active: true, class_name: cls, school_id: schoolId, school, division, password_hash: hash, avatar_key: 'dog', pets: [{ key: 'dog', first: true, acquired_at: 1 }], created_at: 1 });
    const h = { studyHubProgress, blankVisible, listenVisible, noWordsYet, vocabRangeChoices, starPracticeButton: () => '', knownWords: id => new Set(JSON.parse(store.get('sumus:fc-known:' + id) || '[]')), lessonLabel: (A, code) => `${code}과` };
    const open = async (id, division) => {
      const token = (await service(state, 'POST', '/login', { username: id, password: 'QaLook1!', division }, null))._cookie, boot = await service(state, 'GET', '/bootstrap', {}, token);
      return { data: boot, tab: 'practice', school: boot.profile.school, ranges: {}, mode: 'write_meaning', target: 30, role: 'student', division, studyView: 'hub', memorizeFilter: 'all', memStars: [], memRevealed: [], middleWordIds: [] };
    };
    const both = (A, who, want, text) => { for (const [key, look] of [['A', lookA], ['B', lookB]]) {
      const html = look.render(A, h), big = html.match(/<button[^>]*class="stl-cta[^>]*>/g) || [];
      assert(big.length === 1 && big[0].includes(want) && html.includes(text), `V13.273 ${key} ${who}: 큰 버튼 하나가 ${want}(으)로 간다 — ${big.join('')}`);
      assert(!/undefined|NaN|\[object/.test(html), `V13.273 ${key} ${who}: 깨진 글자가 없다`);
      assert((html.match(/data-study="grammar"/g) || []).length === 1 && html.includes('/assets/pets/dog-'), `V13.273 ${key} ${who}: 내 펫과 어법 길이 있다`);
    } };
    const high = await open('look-h', 'high'), original = studentPage(high);
    assert(original.includes('study-hub-tidy-v13251') && original.includes('study-daily-v1371') && !original.includes('data-study-look-wait') && studyLookKey(high) === null, 'V13.273 고르지 않은 학생은 원래 학습 화면 그대로');
    both(high, '고등 시작 전', 'data-quick-practice', '오늘 학습 시작');
    const m = high.data.daily_quest.mix; for (const look of [lookA, lookB]) assert(['오답', '복습', '새 단어'].every((n, i) => look.render(high, h).includes(`<b>${[m.wrong, m.review, m.new][i]}</b><small>${n}</small>`)), 'V13.273 오늘 할 양(오답 · 복습 · 새 단어)은 서버가 준 숫자 그대로');
    const q = high.data.daily_quest; high.data.daily_quest = { ...q, done_today: q.goal_today, completed_today: true };
    both(high, '고등 오늘 몫 끝', 'data-quick-practice', '오늘 목표 달성!');
    high.data.daily_quest = q; high.data.active_practice_summary = { id: 'x', daily_quest: true, target: 20, score_total: 8, range_codes: ['24'], mode: 'write_meaning', run_mode: 'practice' };
    both(high, '고등 풀다 만 것', 'data-quick-practice', '이어서 풀기');
    const mid = await open('look-m', 'middle'); both(mid, '중등', 'data-study="vocab"', '단어 외우기');
    store.set('sumus:fc-known:look-m', JSON.stringify(allBooks(state).flatMap(b => b.words || []).map(w => w.id)));
    both(mid, '중등 다 외움', 'data-go="exam"', '시험으로 확인하기'); store.clear();
    both(await open('look-e', 'elementary'), '초등', 'data-study="vocab"', '단어 외우기');
    both(await open('look-s', 'elementary'), '초5 준비 중', 'data-go="home"', '새 단어를 준비하고 있어요');
  } finally { if (hadLs) Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: oldLs }); else delete globalThis.localStorage; }
}
