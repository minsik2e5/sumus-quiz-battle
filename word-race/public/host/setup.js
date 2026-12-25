// 선생님 메뉴판 (설정 화면)
//  · 시작 화면(home): "오늘은 뭐 할까요?" — 저장한 수업 카드, 한 번 누르면 바로 대기실
//  · 새 수업(new): ① 방식 ② 무엇을 낼까요 + 오른쪽 요약·대기실 열기 + 접어 둔 세부 설정
import { $, $$, esc, debounce, clamp, lsGet, lsSet, shuffle } from './util.js';
import { bookHasRel, cleanRel, relOk, visibleWords, effectiveSel, REL_LABEL } from './relfilter.js';
import { icon } from './ic.js';
import { modal } from './ui.js';
import { bossSvg } from '/play/boss.js';
import { openSheet } from './sheet.js';

const KINDS = [
  { id: 'mc_en_ko', icon: 'abc', title: '영어 → 뜻', sub: '4지선다', ex: 'apple → ① 사과' },
  { id: 'mc_ko_en', icon: 'language', title: '뜻 → 영어', sub: '4지선다', ex: '사과 → ① apple' },
  { id: 'type_ko', icon: 'pencil', title: '뜻 쓰기', sub: '폰에 한글로', ex: 'apple → 사과' },
  { id: 'type_en', icon: 'keyboard', title: '영어 쓰기', sub: '폰에 영어로', ex: '사과 → a _ _ _ _' },
];

const DEFAULTS = {
  rel: 'all',
  bookId: '', kinds: ['mc_en_ko', 'mc_ko_en'], order: 'random', count: 20,
  time: { mc: 15, type: 25, trivia: 15 }, triviaOn: true, triviaEvery: 5,
  boardEvery: 5, auto: false, autoSec: 6, finalBoost: true, speak: true, typo: false, mode: 'solo', teamCount: 2, teamPick: 'auto', randomOn: false, randomN: 20,
  classId: '', prizes: { first: 30, second: 20, third: 10, join: 5 },
  gMode: 'off', gParts: [], gTypes: ['choose', 'concept', 'error', 'blank', 'classify', 'ox'], gEvery: 3, gCount: 15,
  // 이번 게임 구성: 단어 / 문법 / 지문 켜기 + 문제 수 + 섞는 순서
  useWords: true, gOn: false, pOn: false, pCount: 10, pParts: [], pTypes: ['choose', 'ox', 'blank', 'concept'], mixOrder: 'mix', leftTab: 'words', gtab: '',
  // 게임 방식: classic(기본) | bell(골든벨: 목숨 lives 개, 개인전만, 중간 순위·상식 없음) | race(카트 레이스: 개인전만, 중간 순위·마지막 2배 없음)
  //          | boss(협동 보스전: 반 전체가 까먹구름 공격, 개인전으로 진행, 중간 순위·마지막 2배 없음)
  style: 'classic', lives: 2, revive: true,   // tile(사라지는 땅): 탈락 뒤 부활 가능 여부
  hexSec: 90,   // hexrun(땅 없애기): 한 판 길이(초) 60 | 90 | 120
  level: 'normal', hexPractice: true, hexRounds: 1, hexMap: 'mix', hexFx: true,   // hexrun: 난이도 easy|normal|hard · 시작 전 연습 10초 · 몇 판 합산(1|3|5)
  // 시즌 스킨 (모든 수업 공통): season = auto | off | winter, examDate = 시험 날짜 'YYYY-MM-DD' 또는 ''
  season: 'auto', examDate: '',
};
// 골든벨 추천 문제 유형: 객관식 → 뜻 쓰기 → 철자 (서버가 쉬운 것부터 차례로 낸다)
const BELL_KINDS = ['mc_en_ko', 'type_ko', 'type_en'];
const HEART_SVG = '<svg class="hp-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4s-7.6-4.6-9.2-9.4C1.6 7.4 3.7 4.2 7.1 4.2c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.4 0 5.5 3.2 4.3 6.8-1.6 4.8-9.2 9.4-9.2 9.4z" fill="currentColor"/></svg>';
const PTYPES = [{ id: 'choose', name: '어법 선택' }, { id: 'ox', name: '내용 O/X' }, { id: 'blank', name: '어휘 빈칸' }, { id: 'concept', name: '동의어' }];
const GTYPES = [
  { id: 'choose', name: 'A 어법 선택' }, { id: 'concept', name: 'B 개념 퀴즈' }, { id: 'error', name: 'C 틀린 곳 찾기' },
  { id: 'blank', name: 'D 빈칸 4지선다' }, { id: 'classify', name: 'F 분류하기' }, { id: 'ox', name: 'O/X' }, { id: 'type', name: 'G 쓰기' },
];
const AREA_IC = { word: 'abc', gram: 'text-grammar', pass: 'file-text', quiz: 'bulb' };
const STYLES = ['classic', 'bell', 'race', 'boss', 'tile', 'hexrun'];
const HEX_SECS = [60, 90, 120];
const HEX_ROUNDS = [1, 3, 5];
const HEX_MAPS = [['mix', '섞기'], ['full', '기본'], ['donut', '도넛'], ['isle', '징검다리']];   // 땅 없애기 맵 (섞기 = 판마다 바뀜)
const HEX_LEVELS = [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']];
const styleOf = v => (STYLES.includes(v) ? v : 'classic');
// 게임 방식 4개 (아이콘 · 색 · 한 줄 설명)
const MODES = [
  { id: 'classic', title: '기본', ic: 'flag', tone: 'pink', sub: '다 같이 점수 경쟁' },
  { id: 'bell', title: '골든벨', ic: 'bell', tone: 'gold', sub: '틀리면 탈락, 끝까지 생존' },
  { id: 'race', title: '카트 레이스', ic: 'kart', tone: 'sky', sub: '맞힐수록 앞으로 달려요' },
  { id: 'boss', title: '보스전', ic: 'boss', tone: 'pur', sub: '반 전체가 보스 퇴치' },
  { id: 'tile', title: '사라지는 땅', tag: '(영어 퀴즈)', ic: 'tile', tone: 'mint', sub: '문제를 맞혀야 걸어요, 끝까지 생존' },
  { id: 'hexrun', title: '땅 없애기', tag: '(실시간 액션)', ic: 'tile', tone: 'pur', sub: '영어 없이 달리고 뛰어요, 밟은 땅은 사라져요' },
];
const modeOf = id => MODES.find(m => m.id === id) || MODES[0];
// 보스가 먹은 단어 (다음 시간 복습용): 반 이름별, 반이 없으면 공통 칸
const EATEN_KEY = cls => 'wr.eaten.' + (cls ? 'c:' + cls : 'all');
const VIEW_KEY = 'wr.su.view';
const ssGet = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* */ } };

// 선생님 로그인 토큰 (명단 관리 페이지 /teacher 와 같은 저장소)
export function teacherToken() {
  try { const raw = localStorage.getItem('wr.teacher'); if (!raw) return ''; try { const v = JSON.parse(raw); return typeof v === 'string' ? v : (v && v.token) || ''; } catch { return raw; } } catch { return ''; }
}
function setTeacherToken(t) { try { t ? localStorage.setItem('wr.teacher', t) : localStorage.removeItem('wr.teacher'); } catch { /* */ } }

const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k] ??= {}, o)[last] = v; };

export function createSetup(root, { books, trivia, triviaCats, defaultTime, onChange, onGoLobby, onToast, grammar = [] }) {
  const saved = lsGet('wr.settings', {});
  const S = structuredClone(DEFAULTS);
  Object.assign(S, saved, { time: { grammar: 20, ...DEFAULTS.time, ...(defaultTime || {}), ...(saved.time || {}) }, prizes: { ...DEFAULTS.prizes, ...(saved.prizes || {}) } });
  if (!S.time.grammar) S.time.grammar = 20;
  S.rel = cleanRel(S.rel);
  if (saved.gMode && saved.gOn == null) { S.gOn = saved.gMode !== 'off'; S.useWords = saved.gMode !== 'only'; }
  let packs = [];   // 비공개 지문 묶음 (선생님 로그인 시 서버에서)
  let packsLoaded = false;
  // 문법: 모든 교재의 파트를 한 줄로
  const gParts = grammar.flatMap(gb => (gb.parts || []).map(pt => ({ ...pt, book: gb.name })));
  S.gParts = (S.gParts || []).filter(id => gParts.some(pt => pt.id === id));
  const grammarItems = () => {
    const types = new Set(S.gTypes);
    return gParts.filter(pt => S.gParts.includes(pt.id)).flatMap(pt => (pt.items || []).filter(it => types.has(it.type)).map(it => ({ ...it, part: pt.short || pt.title, hint: pt.hint || '', cat: '문법' })));
  };
  const pParts = () => packs.flatMap(pk => (pk.parts || []).map(pt => ({ ...pt, key: pk.id + '/' + pt.id, pack: pk.name })));
  const passageItems = () => {
    const types = new Set(S.pTypes);
    return pParts().filter(pt => S.pParts.includes(pt.key)).flatMap(pt => (pt.items || []).filter(it => types.has(it.type)).map(it => ({ ...it, id: pt.key + '/' + it.id, part: pt.short || pt.title, hint: pt.hint || '', cat: '지문' })));
  };
  const authH = () => ({ authorization: 'Bearer ' + tToken });
  // 선생님 로그인 후 비공개 지문 묶음 받기 (지문 + 어휘 교재)
  async function loadPacks() {
    if (!tToken) { packs = []; return; }
    try {
      const r = await fetch('/api/teacher/packs', { headers: authH(), cache: 'no-store' });
      if (!r.ok) return;
      packs = (await r.json()).packs || [];
      packsLoaded = true;
      for (const pk of packs) for (const b of pk.books || []) {
        if (books.some(x => x.id === b.id)) continue;
        const us = []; for (const w of b.words) if (w.unit && !us.includes(w.unit)) us.push(w.unit);
        b.units = us.length > 1 ? us : null;
        b.hasRel = bookHasRel(b);
        books.push(b);
      }
      S.pParts = (S.pParts || []).filter(k => pParts().some(pt => pt.key === k));
      // 지난번에 고른 교재가 비공개 묶음이었으면 이제 받았으니 다시 고른다
      if (!touched && wantBook && wantBook !== S.bookId && books.some(b => b.id === wantBook)) {
        S.books = wantBooks.filter(id => books.some(b => b.id === id));
        selectBook(wantBook);
      }
      wantBook = '';
      renderBooks(); renderLeft(); renderOpts(); changed();
    } catch (e) { console.warn('packs', e); }
  }
  let classes = [];
  let students = [];   // 선생님 로그인 시 /api/teacher/state 의 학생 명단 (출석판용)
  let tToken = teacherToken();
  async function loadClasses() {
    let ok = false;
    if (tToken) {
      try {
        const r = await fetch('/api/teacher/state', { headers: authH(), cache: 'no-store' });
        if (r.status === 401) { tToken = ''; setTeacherToken(''); }
        else if (r.ok) { const j = await r.json(); classes = j.classes || []; students = j.students || []; ok = true; }
      } catch { /* 아래에서 공개 목록 */ }
    }
    if (!ok) {
      try { classes = (await (await fetch('/api/academy/classes', { cache: 'no-store' })).json()).classes || []; } catch { classes = []; }
      students = [];
    }
    if (S.classId && !classes.some(c => c.id === S.classId)) S.classId = '';
    renderOpts(); changed();
  }
  const rosterOf = id => students.filter(s => s.classId === id).sort((a, b) => (parseInt(a.num, 10) || 0) - (parseInt(b.num, 10) || 0) || String(a.num).localeCompare(String(b.num)));
  const className = () => (tToken && S.classId ? classes.find(c => c.id === S.classId)?.name || '' : '');

  // 지난번에 고른 교재가 로그인 후에 오는 비공개 교재면, 받은 뒤 되돌려 놓으려고 기억해 둔다
  let wantBook = S.bookId, wantBooks = Array.isArray(S.books) ? [...S.books] : [];
  if (!books.some(b => b.id === S.bookId)) S.bookId = books[0]?.id || '';
  if (!Array.isArray(S.kinds) || !S.kinds.length) S.kinds = ['mc_en_ko'];
  // 합쳐서 낼 교재들 (범위는 교재마다 따로 저장)
  if (!Array.isArray(S.books)) S.books = [S.bookId];
  S.books = S.books.filter(id => books.some(b => b.id === id));
  if (!S.books.includes(S.bookId)) S.books.push(S.bookId);

  const triviaById = new Map(trivia.map(t => [t.id, t]));
  let triviaSel = new Set((lsGet('wr.trivia', null) || trivia.map(t => t.id)).filter(id => triviaById.has(id)));

  let book = null, sel = new Set(), sample = null, lastClickN = null;
  let room = { code: '', joinUrl: '', count: 0 };
  let view = 'new', viewAuto = true;       // home(시작 화면) | new(새 수업)
  let advOpen = false, pickerOpen = false, gridDirty = true;
  let touched = false;                     // 선생님이 만지기 전에는 기억 칸에 아무것도 쓰지 않는다 (처음 방문 = 바로 새 수업)

  const emit = debounce(() => onChange?.(buildConfig()), 450);
  const persist = () => {
    if (!touched) return;
    lsSet('wr.settings', S);
    if (book) lsSet('wr.sel.' + book.id, [...sel]);
    lsSet('wr.sample.mix', sample);
    lsSet('wr.trivia', [...triviaSel]);
  };
  const changed = () => { persist(); renderSummary(); emit(); };
  const hasSettings = () => Object.keys(lsGet('wr.settings', {}) || {}).length > 0;

  /* ---------------- 뼈대 ---------------- */
  root.innerHTML = `
  <div class="su" data-view="new">
    <header class="su-top">
      <div class="brand"><span class="mark">${icon('flag')}</span><h1 class="display">말랑 워드 레이스</h1></div>
      <h2 class="su-hello display" id="sHello" hidden>오늘은 뭐 할까요?</h2>
      <button class="btn sm su-back" id="sBack" data-act="home" hidden>${icon('chevron-left')}수업 목록</button>
      <div class="su-who">
        <div class="room-chip" id="sJoin" title="폰으로 미리 들어와도 돼요">
          <span class="rq" id="sQr"></span>
          <div class="rt"><small>방 번호</small><b class="display num" id="sCode">····</b><span id="sUrl"></span></div>
          <div class="rn"><b class="display num" id="sCount">0</b><small>명</small></div>
        </div>
        <a class="btn iconbtn" href="/teacher" target="_blank" rel="noopener" title="명단 관리 (새 창)">${icon('settings')}</a>
      </div>
    </header>
    <main class="su-home" id="sHome"></main>
    <main class="su-new" id="sNew">
      <div class="nw-l">
        <div class="sx-lab display"><span class="no">1</span>방식</div>
        <div class="modes" id="sModes"></div>
        <div class="sx-lab display" id="sLab2"><span class="no">2</span>무엇을 낼까요</div>
        <section class="card hexc" id="sHexc" hidden></section>
        <section class="card pickc" id="sPickc">
          <div class="eaten-card" id="sEaten" hidden></div>
          <div class="gtrow"><div class="gtabs" id="sGrades" role="tablist" aria-label="학년"></div><div class="sx-also" id="sAlso" hidden></div></div>
          <div class="sx-books" id="sBooks"></div>
          <div class="sx-rng">
            <div class="rchips" id="sChips"></div>
            <div class="relchips" id="sRel" hidden></div>
            <button class="pk-link" data-act="picker" data-tab="words">단어 직접 고르기<small id="sSelBrief"></small></button>
          </div>
          <button class="sx-extra" id="sExtra" data-act="picker" data-tab="grammar"></button>
        </section>
      </div>
      <aside class="nw-r" id="sSide">
        <section class="card sumc" id="sSum"></section>
        <section class="card advc" id="sAdv"></section>
      </aside>
    </main>
    <div class="tv-modal" id="sPicker" hidden>
      <div class="card pk-box" id="sPick" data-tab="words">
        <div class="pk-head">
          <div class="tabs" id="sTabs"></div>
          <button class="btn pink" data-act="pickClose">${icon('check')}완료</button>
        </div>
        <div class="pane" data-pane="words">
          <div class="pk-tools">
            <div class="relchips" id="sRelP" hidden></div>
            <button class="btn xs" data-act="all">${icon('square-check')}전체 선택</button>
            <button class="btn xs ghost" data-act="none">전체 해제</button>
            <span class="numin"><input type="number" id="sFrom" min="1" value="1"> ~ <input type="number" id="sTo" min="1" value="50">
              <button class="btn xs" data-act="addRange" title="이 번호들을 더 고르기">${icon('plus')}추가</button><button class="btn xs" data-act="onlyRange" title="이 번호들만 고르기">이것만</button></span>
            <span class="r"><span class="tog ${S.randomOn ? 'on' : ''}" data-act="randomOn" role="switch"></span>
              랜덤 <input type="number" id="sRandN" min="1" value="${S.randomN}">개
              <button class="btn xs" data-act="reroll" id="sReroll">${icon('refresh')}다시 뽑기</button></span>
            <span class="count" id="sSelCount"></span>
          </div>
          <div class="wgrid" id="sGrid"></div>
        </div>
        <div class="pane" data-pane="grammar" id="sGram"></div>
        <div class="pane" data-pane="passage" id="sPass"></div>
      </div>
    </div>
    <div class="tv-modal" id="sTrivia" hidden></div>
    <div class="tv-modal" id="sSave" hidden></div>
    <div class="tv-modal" id="sSheet" hidden></div>
  </div>`;

  const grid = $('#sGrid', root);
  const pk = $('#sPicker', root);

  /* ---------------- 교재 ---------------- */
  // 학년 탭: 중2 · 중3 · 고1 · 고2 · 교재(시중 단어장처럼 학년에 묶이지 않는 것)
  const GTABS = ['중2', '중3', '고1', '고2', '교재'];
  const tabOf = b => (GTABS.includes(b.tab) ? b.tab : GTABS.includes(b.level) ? b.level : '교재');
  const curTab = () => (GTABS.includes(S.gtab) ? S.gtab : book ? tabOf(book) : '고1');
  const bookMeta = b => {
    const rest = b.name.split(' · ').slice(1).join(' · ');
    const u = b.units ? (b.units.every(x => /^DAY\b/i.test(x)) ? `DAY ${b.units.length}` : `${b.units.length}단원`) : '';
    return [rest, `${b.words.length.toLocaleString('ko-KR')}개`, u].filter(Boolean).join(' · ');
  };
  function renderBooks() {
    const tab = curTab();
    $('#sGrades', root).innerHTML = GTABS.map(g => {
      const k = books.filter(b => tabOf(b) === g && S.books.includes(b.id)).length;
      return `<button class="gt ${g === tab ? 'on' : ''}" role="tab" aria-selected="${g === tab}" data-gtab="${g}">${g}${k ? `<i class="num" title="고른 교재 ${k}권">${k}</i>` : ''}</button>`;
    }).join('');
    const vis = books.filter(b => tabOf(b) === tab);
    $('#sBooks', root).classList.toggle('many', vis.length > 6);
    $('#sBooks', root).innerHTML = vis.map(b => {
      const inc = S.books.includes(b.id);
      return `
      <button class="bk ${b.id === S.bookId ? 'on' : ''} ${inc ? 'inc' : ''}" data-book="${esc(b.id)}">
        ${b.level && b.level !== tab ? `<small>${esc(b.level)}</small>` : ''}
        <b>${esc(b.name.split(' · ')[0])}</b>
        <em>${esc(bookMeta(b))}</em>
        <span class="incb" data-inc="${esc(b.id)}" title="${inc ? '이 교재 빼기' : '이 교재도 합치기'}">${icon(inc ? 'check' : 'plus', '', 3)}</span>
      </button>`;
    }).join('') || `<div class="bk-empty">${!tToken && (tab === '교재' || tab === '고2') ? '선생님으로 로그인하면 올려 둔 교재가 보여요' : tToken && !packsLoaded ? '교재를 불러오는 중이에요' : tab === '교재' ? '아직 올려 둔 교재가 없어요' : `아직 ${esc(tab)} 교재가 없어요`}</div>`;
    // 다른 탭에서 함께 고른 교재: 안 보이는 채로 섞여 나가지 않게 여기에 표시 (누르면 뺀다)
    const also = books.filter(b => S.books.includes(b.id) && tabOf(b) !== tab);
    const box = $('#sAlso', root);
    box.hidden = !also.length;
    box.innerHTML = also.length ? `<span>함께 내는 교재</span>` + also.map(b => `<button class="also" data-book="${esc(b.id)}" title="누르면 이 교재를 빼요"><span data-inc="${esc(b.id)}"><b>${esc(tabOf(b))}</b>${esc(b.name.split(' · ')[0])}${icon('x', '', 3)}</span></button>`).join('') : '';
  }

  books.forEach(b => {
    const us = [];
    for (const w of b.words) if (w.unit && !us.includes(w.unit)) us.push(w.unit);
    b.units = us.length > 1 ? us : null;
    b.hasRel = bookHasRel(b);
  });

  // 교재별 고른 단어 번호 (지금 보고 있는 교재는 화면의 sel)
  function defaultSel(b) {
    if (b.units) return new Set(b.words.filter(w => w.unit === b.units[0]).map(w => w.n));
    return new Set(b.words.filter(w => w.n <= 50).map(w => w.n));
  }
  function selOf(b) {
    if (book && b.id === book.id) return sel;
    const saved = lsGet('wr.sel.' + b.id, null);
    if (!Array.isArray(saved)) return defaultSel(b);
    const nset = new Set(b.words.map(w => w.n));
    return new Set(saved.filter(n => nset.has(n)));
  }

  function selectBook(id) {
    if (book && touched) lsSet('wr.sel.' + book.id, [...sel]);
    S.bookId = id;
    if (!S.books.includes(id)) S.books.push(id);
    book = books.find(b => b.id === id) || books[0];
    if (!book) return;
    if (book.id === id) S.gtab = tabOf(book);   // 아직 안 받은(로그인 후 오는) 교재면 탭은 그대로 둔다
    const savedSel = lsGet('wr.sel.' + book.id, null);
    const nset = new Set(book.words.map(w => w.n));
    if (Array.isArray(savedSel)) sel = new Set(savedSel.filter(n => nset.has(n)));
    else sel = defaultSel(book);
    const sm = lsGet('wr.sample.mix', null);
    sample = Array.isArray(sm) ? sm : null;
    lastClickN = null;
    const ns = book.words.map(w => w.n);
    $('#sFrom', root).value = Math.min(...ns);
    $('#sTo', root).value = Math.min(Math.max(...ns), Math.min(...ns) + 49);
    openUnits = new Set();
    if (book.units) { const first = book.units.filter(u => book.words.some(w => w.unit === u && sel.has(w.n))).slice(0, 3); (first.length ? first : book.units.slice(0, 1)).forEach(u => openUnits.add(u)); }
    renderBooks(); renderRel(); renderChips(); gridDirty = true; if (pickerOpen) renderGrid(); syncSel();
  }

  /* ---------------- 단어 격자 (단어 직접 고르기) ---------------- */
  const CB = `<span class="cb">${icon('check', 'ck-on', 3)}${icon('minus', 'ck-part', 3)}</span>`;
  // 단어가 많은 교재(DAY 수십 개)는 DAY를 접어서 그린다 — 3천 줄을 한 번에 그리지 않기 위해
  const FOLD_OVER = 600;
  let openUnits = new Set();
  // 보이는 단어·DAY별 번호는 (교재, 종류)가 바뀔 때만 다시 계산 — 3천 단어에서도 클릭이 가볍게
  let visKey = '', visList = [], visByUnit = new Map();
  const vis = () => {
    if (!book) return [];
    const key = book.id + '|' + S.rel;
    if (key !== visKey) {
      visKey = key; visList = visibleWords(book, S.rel); visByUnit = new Map();
      for (const w of visList) { if (!visByUnit.has(w.unit)) visByUnit.set(w.unit, []); visByUnit.get(w.unit).push(w.n); }
    }
    return visList;
  };
  const foldable = () => !!(book && book.units && book.words.length > FOLD_OVER);
  function renderRel() {
    const on = !!(book && book.hasRel);
    const html = on ? [['all', '전체'], ['head', '표제어'], ['deriv', '파생어']].map(([v, l]) => `<button class="rel ${S.rel === v ? 'on' : ''}" data-rel="${v}">${l}</button>`).join('') : '';
    for (const id of ['#sRel', '#sRelP']) { const el = $(id, root); el.hidden = !on; el.innerHTML = html; }
  }
  function renderGrid() {
    if (!book) return;
    const fold = foldable();
    const words = vis();
    let html = '', curUnit = null, skip = false;
    const cnt = {};
    if (book.units) for (const w of words) cnt[w.unit] = (cnt[w.unit] || 0) + 1;
    for (const w of words) {
      if (book.units && w.unit !== curUnit) {
        curUnit = w.unit;
        skip = fold && !openUnits.has(curUnit);
        html += `<div class="wunit" data-unit="${esc(curUnit)}">${CB}<b>${esc(curUnit)}</b><small>${cnt[curUnit]}개</small>${fold ? `<button class="wfold${skip ? '' : ' open'}" data-fold="${esc(curUnit)}" aria-label="${skip ? '펼치기' : '접기'}">${icon('chevron-down')}</button>` : ''}</div>`;
      }
      if (skip) continue;
      const rb = w.rel ? `<em class="rb ${w.rel}">${REL_LABEL[w.rel] || ''}</em>` : '';
      html += `<div class="w${w.rel === 'deriv' ? ' d' : ''}" data-n="${w.n}" title="${esc(w.word)} · ${esc(w.meaning)}">${CB}<span class="i">${w.n}</span>${rb}<span class="en">${esc(w.word)}</span><span class="ko">${esc(w.meaning)}</span></div>`;
    }
    grid.innerHTML = html;
    grid.scrollTop = 0;
    gridDirty = false;
    paintSel();
  }

  function chipGroups() {
    const words = vis();
    if (book.units) return book.units.map(u => ({ label: u, ns: unitNs(u) })).filter(g => g.ns.length);
    const ns = words.map(w => w.n);
    if (!ns.length) return [];
    const max = Math.max(...book.words.map(w => w.n));
    const size = max > 400 ? 100 : 50;
    const out = [];
    for (let a = 1; a <= max; a += size) {
      const g = ns.filter(n => n >= a && n < a + size);
      if (g.length) out.push({ label: `${a}-${Math.min(a + size - 1, max)}`, ns: g });
    }
    return out;
  }

  function renderChips() {
    const gs = chipGroups();
    const box = $('#sChips', root);
    if (bigUnits(gs)) {   // DAY 가 수십 개인 단어장: 칩 수십 개 대신 "DAY 20 ~ DAY 22" 범위 고르기
      const picked = gs.map((g, i) => (g.ns.some(n => sel.has(n)) ? i : -1)).filter(i => i >= 0);
      const a = picked.length ? picked[0] : 0, z = picked.length ? picked[picked.length - 1] : 0;
      const opts = (cur) => gs.map((g, i) => `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(g.label)}</option>`).join('');
      box.innerHTML = `<span class="drange"><select id="sUFrom" aria-label="시작 단원">${opts(a)}</select><span>~</span><select id="sUTo" aria-label="끝 단원">${opts(z)}</select>
        <button class="btn xs" data-act="uOnly" title="이 범위만 고르기">이것만</button><button class="btn xs ghost" data-act="uAdd" title="이 범위를 더 고르기">${icon('plus')}추가</button></span><span class="dsum" id="sUSum"></span>`;
      return;
    }
    box.innerHTML = gs.map((g, i) => `<button class="rc" data-chip="${i}">${esc(g.label)}</button>`).join('');
  }
  const BIG_UNITS = 12;
  const bigUnits = (gs) => !!(book && book.units && gs.length > BIG_UNITS);
  // 고른 단원 요약: "DAY 20~22, DAY 30" (연속 구간으로 묶기)
  function unitSummary(gs) {
    const on = gs.map(g => g.ns.some(n => sel.has(n)));
    const segs = [];
    for (let i = 0; i < gs.length; i++) {
      if (!on[i]) continue;
      let j = i; while (j + 1 < gs.length && on[j + 1]) j++;
      const tail = gs[j].label.replace(/^\D+/, '') || gs[j].label;
      segs.push(i === j ? gs[i].label : `${gs[i].label}~${tail}`);
      i = j;
    }
    if (!segs.length) return '고른 단원 없음';
    return segs.slice(0, 3).join(', ') + (segs.length > 3 ? ` 외 ${segs.length - 3}곳` : '');
  }

  // 고른 단어 표시만 다시 칠하기 (저장·전송 없음)
  function paintSel() {
    if (!book) return;
    for (const r of grid.children) {
      if (r.dataset.n) r.classList.toggle('on', sel.has(+r.dataset.n));
      else if (r.dataset.unit) {
        const ns = unitNs(r.dataset.unit);
        const k = ns.filter(n => sel.has(n)).length;
        r.classList.toggle('on', ns.length > 0 && k === ns.length);
        r.classList.toggle('part', k > 0 && k < ns.length);
      }
    }
    const gs = chipGroups();
    const us = $('#sUSum', root); if (us) us.textContent = unitSummary(gs);
    $$('.rc', root).forEach((c, i) => {
      if (!gs[i]) return;
      const k = gs[i].ns.filter(n => sel.has(n)).length;
      c.classList.toggle('on', k === gs[i].ns.length);
      c.classList.toggle('part', k > 0 && k < gs[i].ns.length);
    });
    const vw = vis(), vk = vw.filter(w => sel.has(w.n)).length;
    $('#sSelCount', root).innerHTML = `<b class="display num">${vk}</b><span>개 고름 / ${vw.length}</span>`;
    const tot = allSelected().length;
    $('#sSelBrief', root).textContent = tot ? `${tot}개` : '';
    $('#sReroll', root).hidden = !S.randomOn;
  }
  const unitNs = u => { vis(); return visByUnit.get(u) || []; };
  function syncSel() { paintSel(); renderOpts(); changed(); }

  function setRange(ns, on) { ns.forEach(n => on ? sel.add(n) : sel.delete(n)); sample = null; }

  grid.addEventListener('click', e => {
    const fb = e.target.closest('[data-fold]');
    if (fb) { const u = fb.dataset.fold; openUnits.has(u) ? openUnits.delete(u) : openUnits.add(u); const top = grid.scrollTop; renderGrid(); grid.scrollTop = top; return; }
    const row = e.target.closest('.w, .wunit');
    if (!row) return;
    if (row.dataset.unit) {
      const ns = unitNs(row.dataset.unit);
      setRange(ns, !ns.every(n => sel.has(n)));
    } else {
      const n = +row.dataset.n;
      const on = !sel.has(n);
      if (e.shiftKey && lastClickN != null) {
        const a = Math.min(lastClickN, n), b = Math.max(lastClickN, n);
        setRange(vis().filter(w => w.n >= a && w.n <= b).map(w => w.n), on);
      } else setRange([n], on);
      lastClickN = n;
    }
    syncSel();
  });
  grid.addEventListener('mousedown', e => { if (e.shiftKey) e.preventDefault(); });

  /* ---------------- 작은 부품 ---------------- */
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l, ic]) => `<button class="${getPath(S, k) === v ? 'on' : ''}" data-set="${k}" data-v='${JSON.stringify(v)}'>${ic ? icon(ic) : ''}${l}</button>`).join('')}</div>`;
  // cap: 고를 수 있는 개수 (단어·문법·지문 문제 수는 고른 개수를 넘지 않게)
  const step = (k, { min, max, st = 1, suf = '', zero = '', cap } = {}) => {
    let v = getPath(S, k);
    const hi = cap != null ? Math.min(max, cap) : max;
    if (cap != null) v = Math.min(v, cap);
    return `<span class="stepper" data-k="${k}" data-min="${min}" data-max="${max}" data-st="${st}">
      <button data-step="-1" ${v <= min || hi < min ? 'disabled' : ''} aria-label="줄이기">${icon('minus', '', 2.6)}</button><span class="v num">${v === 0 && zero ? `<small>${zero}</small>` : `${v}<small>${suf}</small>`}</span><button data-step="1" ${v >= hi ? 'disabled' : ''} aria-label="늘리기">${icon('plus', '', 2.6)}</button></span>`;
  };
  const tog = k => `<span class="tog ${getPath(S, k) ? 'on' : ''}" data-tog="${k}" role="switch"></span>`;
  const capFor = k => (k === 'count' ? usableWords().length : k === 'gCount' ? grammarItems().length : k === 'pCount' ? passageItems().length : null);

  // 합친 교재 전체에서 고른 단어 (w._b = 교재 id)
  function allSelected() {
    const out = [];
    for (const b of books) {
      if (!S.books.includes(b.id)) continue;
      const s = effectiveSel(b, selOf(b), S.rel);
      for (const w of b.words) if (s.has(w.n)) out.push({ ...w, _b: b.id });
    }
    return out;
  }
  function usableWords() {
    if (!book) return [];
    const all = allSelected();
    if (!S.randomOn) return all;
    const keys = all.map(w => w._b + ':' + w.n), kset = new Set(keys);
    const n = clamp(S.randomN | 0, 1, Math.max(1, keys.length));
    if (!sample || sample.length !== Math.min(n, keys.length) || sample.some(x => !kset.has(x))) sample = shuffle(keys).slice(0, n);
    const pick = new Set(sample);
    return all.filter(w => pick.has(w._b + ':' + w.n));
  }
  const incBooks = () => books.filter(b => S.books.includes(b.id));

  /* ---------------- 요약 계산 ---------------- */
  function composition() {
    const nw = S.useWords ? usableWords().length : 0;
    const gN = S.gOn ? grammarItems().length : 0;
    const pN = S.pOn ? passageItems().length : 0;
    return { nw, gN, pN, w: Math.min(S.count, nw), g: Math.min(S.gCount, gN), p: Math.min(S.pCount, pN) };
  }
  // 걸리는 시간 (분): 단어 w문제 + 문법·지문 gp문제 + 상식 t문제
  function minsOf(Sx, w, gp, t) {
    const kinds = Array.isArray(Sx.kinds) && Sx.kinds.length ? Sx.kinds : ['mc_en_ko'];
    const tm = { grammar: 20, ...DEFAULTS.time, ...(defaultTime || {}), ...(Sx.time || {}) };
    const avgT = kinds.reduce((a, k) => a + (k.startsWith('type') ? tm.type : tm.mc), 0) / kinds.length;
    return Math.max(1, Math.round((w * (avgT * 0.7 + 9) + gp * (tm.grammar * 0.7 + 11) + t * (tm.trivia * 0.7 + 9)) / 60));
  }
  function info() {
    const c = composition();
    const total = c.w + c.g + c.p;
    const bell = S.style === 'bell', race = S.style === 'race', boss = S.style === 'boss', tile = S.style === 'tile', hex = S.style === 'hexrun';
    if (hex) return { w: 0, g: 0, p: 0, t: 0, total: 0, mode: S.mode === 'team' ? 'team' : 'solo', teamCount: S.teamCount, mins: Math.max(1, Math.round((hexSecOf() * hexRoundsOf() + (S.hexPractice !== false ? 25 : 15) + (hexRoundsOf() - 1) * 20) / 60)), rounds: hexRoundsOf(), level: hexLevelOf(), levelName: hexLevelName(), mix: 'mix', className: className(), style: 'hexrun', lives: S.lives, revive: true, sec: hexSecOf() };
    const t = !bell && S.triviaOn && triviaSel.size ? Math.min(triviaSel.size, Math.floor(total / Math.max(1, S.triviaEvery))) : 0;
    const mins = minsOf(S, c.w, c.g + c.p, t);
    return { ...c, t, total, mins, mix: S.mixOrder, mode: bell || race || boss || tile ? 'solo' : S.mode, teamCount: S.teamCount, className: className(), style: styleOf(S.style), lives: S.lives, revive: S.revive !== false };
  }
  const hexLevelOf = () => (HEX_LEVELS.some(l => l[0] === S.level) ? S.level : 'normal');
  const hexMapOf = () => (HEX_MAPS.some(l => l[0] === S.hexMap) ? S.hexMap : 'mix');
  const hexLevelName = () => HEX_LEVELS.find(l => l[0] === hexLevelOf())[1];
  const hexRoundsOf = () => (HEX_ROUNDS.includes(+S.hexRounds) ? +S.hexRounds : 1);
  const hexSecOf = () => (HEX_SECS.includes(+S.hexSec) ? +S.hexSec : 90);
  const bookName = () => incBooks().map(b => b.name.split(' · ')[0]).join(' + ');

  /* ---------------- ① 방식 ---------------- */
  function renderModes() {
    const hx = S.style === 'hexrun';
    root.dataset.style = S.style;
    const l2 = $('#sLab2', root), hc = $('#sHexc', root), pc = $('#sPickc', root);
    if (l2 && hc && pc) {
      l2.hidden = hx; pc.hidden = hx; hc.hidden = !hx;
      if (hx) hc.innerHTML = `<div class="hx-ic">${icon('tile')}</div><div class="hx-t"><b class="display">영어 문제 없이 바로 시작해요</b><span>폰의 조이스틱으로 달리고 점프로 건너뛰어요. 발이 닿은 땅은 곧 사라지고, 땅이 없으면 아래층으로 떨어져요. 오래 살아남은 순서가 순위예요.</span></div>`;
    }
    $('#sModes', root).innerHTML = MODES.map(m => `
      <button class="mc ${m.tone} ${S.style === m.id ? 'on' : ''}" data-set="style" data-v='"${m.id}"'>
        <i>${icon(m.ic)}</i><b class="display">${m.title}${m.tag ? `<small>${m.tag}</small>` : ''}</b><span>${m.sub}</span>
        ${S.style === m.id ? `<em>${icon('check', '', 3.4)}</em>` : ''}
      </button>`).join('');
  }
  // 게임 방식을 바꾸면 추천 문제 유형을 켜 두고, 기본으로 돌아오면 전에 고른 유형을 되살린다 (선생님이 언제든 바꿀 수 있음)
  function setStyle(v) {
    const to = styleOf(v);
    if (S.style === to) return;
    if (to === 'race' || to === 'boss' || to === 'tile' || to === 'hexrun') {
      // 카트·보스전: 유형은 그대로. 골든벨에서 왔으면 전에 고른 유형을 되살린다
      if (S.style === 'bell' && Array.isArray(S.kindsClassic) && S.kindsClassic.length) {
        S.kinds = S.kindsClassic.filter(k => KINDS.some(x => x.id === k));
        if (!S.kinds.length) S.kinds = ['mc_en_ko'];
      }
    } else if (to === 'bell') {
      S.kindsClassic = [...S.kinds];
      S.kinds = [...BELL_KINDS];
      onToast?.('골든벨 추천 유형: 객관식 → 뜻 쓰기 → 철자');
    } else if (S.style === 'bell' && Array.isArray(S.kindsClassic) && S.kindsClassic.length) {
      S.kinds = S.kindsClassic.filter(k => KINDS.some(x => x.id === k));
      if (!S.kinds.length) S.kinds = ['mc_en_ko'];
    }
    S.style = to;
    if (![1, 2, 3].includes(+S.lives)) S.lives = 2;
    renderOpts(); changed();
  }

  /* ---------------- ② 오른쪽: 요약 카드 + 대기실 열기 ---------------- */
  function renderSum() {
    const box = $('#sSum', root);
    if (!box || !book) return;
    const c = info();
    const cn = className();
    if (S.style === 'hexrun') {   // 땅 없애기: 영어 문제 없음 → 판 길이만 고른다
      box.innerHTML = `
        <div class="sx-top">
        <div class="sx-big"><span class="nn"><b class="n display">${hexSecOf()}</b><small>초</small></span></div>
        <div class="sx-t">${hexLevelName()}${S.mode === 'team' ? ` · 팀전 ${S.teamCount}팀` : ''} · ${hexSecOf()}초${hexRoundsOf() > 1 ? ` × ${hexRoundsOf()}판` : ''} · 약 ${c.mins}분${cn ? ' · ' + esc(cn) : ''}</div>
        <div class="sx-kinds">${HEX_SECS.map(v => `<button class="kc ${hexSecOf() === v ? 'on' : ''}" data-set="hexSec" data-v="${v}">${v}초</button>`).join('')}</div>
        <div class="sx-kinds">${HEX_LEVELS.map(([id, nm]) => `<button class="kc ${hexLevelOf() === id ? 'on' : ''}" data-set="level" data-v='"${id}"'>${nm}</button>`).join('')}</div>
        <div class="sx-kinds sx-lbk"><span>맵</span>${HEX_MAPS.map(([id, nm]) => `<button class="kc ${hexMapOf() === id ? 'on' : ''}" data-set="hexMap" data-v='"${id}"'>${nm}</button>`).join('')}</div>
        </div>
        <div class="sx-bot">
        <button class="btn pink go-btn" data-act="lobby">대기실 열기${icon('play')}</button>
        <button class="sx-save" data-act="saveSet">${icon('bookmark')}이 수업 저장</button>
        </div>`;
      return;
    }
    const gN = grammarItems().length, pN = passageItems().length;
    const extras = S.gOn || S.pOn || !S.useWords;
    const n = c.total + c.t;
    const nwCap = usableWords().length;
    const mixRow = (key, area, name, on, stepKey, cap) => `
      <div class="mx t-${area} ${on ? 'on' : 'off'}">
        <button class="sq" data-mix="${key}" title="${on ? '빼기' : '넣기'}">${icon(on ? AREA_IC[area] : 'plus', '', on ? 2 : 2.6)}</button>
        <span class="nm">${name}</span>${on ? step(stepKey, { min: 1, max: 200, st: 5, suf: '문제', cap }) : ''}
      </div>`;
    const ready = c.total > 0;
    const cur = Math.min(S.count, nwCap);
    const bigNum = extras ? `<span class="nn"><b class="n display">${n}</b><small>문제</small></span>`
      : `<span class="stepper" data-k="count" data-min="1" data-max="200" data-st="5"><button data-step="-1" ${cur <= 1 ? 'disabled' : ''} aria-label="줄이기">${icon('minus', '', 2.8)}</button><span class="nn"><b class="n display">${n}</b><small>문제</small></span><button data-step="1" ${cur >= nwCap ? 'disabled' : ''} aria-label="늘리기">${icon('plus', '', 2.8)}</button></span>`;
    box.innerHTML = `
      <div class="sx-top">
      <div class="sx-big">${bigNum}</div>
      <div class="sx-t">약 ${c.mins}분 · ${esc(bookName())}${cn ? ' · ' + esc(cn) : ''}</div>
      <div class="sx-kinds">${KINDS.map(k => `<button class="kc ${S.kinds.includes(k.id) ? 'on' : ''}" data-kind="${k.id}" title="${esc(k.ex)}">${k.title.replace(/\s*→\s*/g, '→')}</button>`).join('')}</div>
      ${extras ? `<div class="sx-mix">
        ${mixRow('useWords', 'word', '단어', S.useWords, 'count', nwCap)}
        ${S.gOn ? mixRow('gOn', 'gram', '문법', true, 'gCount', gN) : ''}
        ${S.pOn ? mixRow('pOn', 'pass', '지문', true, 'pCount', pN) : ''}
      </div>` : ''}
      </div>
      <div class="sx-bot">
      <button class="btn pink go-btn" data-act="lobby" ${ready ? '' : 'disabled'}>${ready ? `대기실 열기${icon('play')}` : `${icon('alert-triangle')}<span class="go-warn">문제를 골라 주세요</span>`}</button>
      <div class="sx-links"><button class="sx-save" data-act="saveSet">${icon('bookmark')}이 수업 저장</button>${allSelected().length ? `<button class="sx-save" data-act="sheet">${icon('file-text')}단어 시험지 인쇄</button>` : ''}</div>
      </div>`;
  }

  /* ---------------- 세부 설정 (접어 둠) ---------------- */
  function advLine() {
    if (S.style === 'hexrun') { const cn0 = className(); return [hexLevelName(), `${hexSecOf()}초${hexRoundsOf() > 1 ? ' × ' + hexRoundsOf() + '판' : ''}`, cn0].filter(Boolean).join(' · '); }
    const bell = S.style === 'bell', classic = S.style === 'classic';
    const hasMC = S.kinds.some(k => k.startsWith('mc'));
    const parts = [];
    if (bell) parts.push(`목숨 ${S.lives}`);
    if (S.style === 'tile') parts.push(S.revive !== false ? '부활 있음' : '부활 없음');
    if (classic && S.mode === 'team') parts.push(`${S.teamCount}팀`);
    parts.push(S.order === 'random' ? '섞기' : '번호순');
    parts.push(`${hasMC ? S.time.mc : S.time.type}초`);
    parts.push(S.auto ? '자동진행' : '직접 진행');
    const cn = className();
    if (cn) parts.push(cn);
    return parts.join(' · ');
  }
  function renderAdv() {
    const box = $('#sAdv', root);
    if (!box) return;
    const old = $('.advb', box);
    const scroll = old ? old.scrollTop : 0;
    const pwOld = $('#sTpw', root), pwVal = pwOld?.value || '', pwFocus = document.activeElement === pwOld;
    $('#sSide', root).classList.toggle('adv-open', advOpen);
    box.classList.toggle('open', advOpen);
    const head = `<button class="ah" id="sAdvBtn" data-act="adv" aria-expanded="${advOpen}">${icon('settings')}<b>세부 설정</b><span class="as">${esc(advLine())}</span>${icon('chevron-down', 'ch')}</button>`;
    if (!advOpen) { box.innerHTML = head; return; }
    const bell = S.style === 'bell', classic = S.style === 'classic', hexrun = S.style === 'hexrun';
    const hasMC = S.kinds.some(k => k.startsWith('mc')), hasType = S.kinds.some(k => k.startsWith('type'));
    const extras = S.gOn || S.pOn;
    const nTriv = triviaSel.size;
    const row = (label, ctrl, cls = '') => `<div class="ar ${cls}"><span class="al">${label}</span>${ctrl}</div>`;
    const timeOf = [];
    if (hasMC) timeOf.push(['객관식', 'time.mc', 5, 60]);
    if (hasType) timeOf.push(['쓰기', 'time.type', 10, 90]);
    if (extras) timeOf.push(['문법·지문', 'time.grammar', 10, 60]);
    if (!bell && S.triviaOn && nTriv) timeOf.push(['상식', 'time.trivia', 5, 60]);
    const pz = (k, label) => `<div class="pz stepper" data-k="prizes.${k}" data-min="0" data-max="500" data-st="${k === 'join' ? 1 : 5}">
        <span class="k">${label}</span><span class="v">${icon('point')}<b class="num">${S.prizes[k]}</b>P</span>
        <span class="pzb"><button data-step="-1" aria-label="줄이기">${icon('minus', '', 2.6)}</button><button data-step="1" aria-label="늘리기">${icon('plus', '', 2.6)}</button></span></div>`;
    const cnt = id => students.filter(s => s.classId === id).length;
    const who = !tToken
      ? `<div class="ar col sp2"><span class="al">선생님 로그인</span><div class="login"><input type="password" id="sTpw" placeholder="선생님 비밀번호" autocomplete="current-password"><button class="btn sm dark" data-act="tLogin">${icon('key')}로그인</button></div></div>`
      : `<div class="ar col sp2"><span class="al">누구와</span><div class="cchips">
          ${classes.map(c => `<button class="cc ${S.classId === c.id ? 'on' : ''}" data-cls="${esc(c.id)}">${esc(c.name)}${students.length ? ` <small>${cnt(c.id)}명</small>` : ''}</button>`).join('')}
          <button class="cc ghost ${S.classId ? '' : 'on'}" data-cls="">명단 없이</button></div></div>
        ${S.classId ? `<div class="ar col sp2"><span class="al">${icon('point')}포인트</span><div class="prize">${pz('first', '1등')}${pz('second', '2등')}${pz('third', '3등')}${pz('join', '참가')}</div></div>` : ''}`;
    box.innerHTML = head + `<div class="advb">
      ${bell ? row('목숨', `<span class="lives-pick">${[1, 2, 3].map(n => `<button class="${S.lives === n ? 'on' : ''}" data-set="lives" data-v="${n}" title="목숨 ${n}개">${HEART_SVG.repeat(n)}</button>`).join('')}</span>`, 'sp2') : ''}
      ${S.style === 'tile' ? row('탈락하면', seg('revive', [[true, '부활 있음', 'heart'], [false, '끝', 'x']])) : ''}
      ${classic ? row('참가', seg('mode', [['solo', '개인전', 'user'], ['team', '팀전', 'users']])) : ''}
      ${classic && S.mode === 'team' ? row('팀 수', seg('teamCount', [[2, '2팀'], [3, '3팀'], [4, '4팀']])) + row('배정', seg('teamPick', [['auto', '자동'], ['choose', '학생이 고르기']])) : ''}
      ${hexrun ? row('한 판 길이', seg('hexSec', HEX_SECS.map(v => [v, v + '초']))) : ''}
      ${hexrun ? row('난이도', seg('level', HEX_LEVELS)) : ''}
      ${hexrun ? row('참가', seg('mode', [['solo', '개인전', 'user'], ['team', '팀전', 'users']])) : ''}
      ${hexrun && S.mode === 'team' ? row('팀 수', seg('teamCount', [[2, '2팀'], [3, '3팀'], [4, '4팀']])) + row('배정', seg('teamPick', [['auto', '자동'], ['choose', '학생이 고르기']])) : ''}
      ${hexrun ? row('맵', seg('hexMap', HEX_MAPS)) : ''}
      ${hexrun ? row('아이템 · 별똥별', tog('hexFx')) : ''}
      ${hexrun ? row('몇 판 합산', seg('hexRounds', HEX_ROUNDS.map(v => [v, v === 1 ? '한 판' : v + '판']))) : ''}
      ${hexrun ? row('시작 전 연습 10초', tog('hexPractice')) : ''}
      ${hexrun ? '' : row('문제 순서', seg('order', [['random', '섞기', 'arrows-shuffle'], ['sequential', '번호순', 'list-numbers']]))}
      ${hexrun ? '' : extras ? row('종류 순서', seg('mixOrder', [['mix', '섞기'], ['block', '차례로']])) : ''}
      ${hexrun ? '' : `<div class="ar col sp2"><span class="al">${icon('clock')}한 문제 시간</span><div class="ag">${timeOf.map(([l, k, a, b]) => `<div class="ao"><span>${l}</span>${step(k, { min: a, max: b, st: 5, suf: '초' })}</div>`).join('')}</div></div>
      ${row('자동 진행', `${seg('autoSec', [[3, '3초'], [6, '6초'], [10, '10초']])}${tog('auto')}`, `sp2 auto ${S.auto ? 'on' : 'off'}`)}
      ${classic ? row('중간 순위', step('boardEvery', { min: 0, max: 20, suf: '문제마다', zero: '안 보기' })) : ''}
      ${classic ? row('마지막 2배', tog('finalBoost')) : ''}
      ${!bell ? row(`${icon('bulb')}상식 퀴즈`, `${S.triviaOn ? `<button class="btn xs" data-act="triviaPick">${icon('list-check')}${nTriv}문제 고르기</button>` : ''}${tog('triviaOn')}`, 'sp2') : ''}
      ${!bell && S.triviaOn ? row('몇 문제마다', step('triviaEvery', { min: 2, max: 20, suf: '문제마다' })) : ''}
      ${row('단어 발음', tog('speak'))}
      ${S.kinds.includes('type_en') ? row('오타 봐주기', tog('typo')) : ''}`}
      ${row('시즌', `<span class="sx-sea">${seg('season', [['auto', '자동'], ['off', '끄기'], ['winter', '겨울']])}<span class="sx-exl">시험 날짜</span><span class="sx-exam"><input type="date" id="sExam" value="${esc(S.examDate)}" min="2024-01-01" max="2099-12-31" aria-label="시험 날짜"><button class="sx-exx" data-act="examX" aria-label="시험 날짜 지우기" ${S.examDate ? '' : 'disabled'}>×</button></span></span>`, 'sp2 sea')}
      ${who}
    </div>`;
    const nb = $('.advb', box);
    if (nb) nb.scrollTop = scroll;
    const pw = $('#sTpw', root);
    if (pw) { if (pwVal) pw.value = pwVal; if (pwFocus) pw.focus(); }
  }

  /* ---------------- 다시 그리기 ---------------- */
  function renderOpts() {
    if (!book) return;
    if (view === 'home') renderHome();
    renderModes(); renderSum(); renderAdv(); renderExtra(); renderTabs(); renderEaten();
  }
  function renderSummary() {
    if (!book) return;
    renderSum();
    const as = $('#sAdvBtn .as', root);
    if (as) as.textContent = advLine();
    renderExtra();
  }
  // 문법 · 지문 추가 줄
  function renderExtra() {
    const b = $('#sExtra', root);
    if (!b) return;
    const gN = grammarItems().length, pN = passageItems().length;
    const on = [S.gOn && gN ? `문법 ${gN}` : '', S.pOn && pN ? `지문 ${pN}` : ''].filter(Boolean).join(' · ');
    b.innerHTML = `${icon('plus', '', 2.6)}문법 · 지문 추가${on ? `<small>${on}</small>` : ''}`;
  }

  /* ---------------- 단어 직접 고르기 패널: 단어 / 문법 / 지문 ---------------- */
  function renderTabs() {
    const tabs = [['words', 'word', '단어', usableWords().length], ['grammar', 'gram', '문법', grammarItems().length], ['passage', 'pass', '지문', passageItems().length]];
    $('#sTabs', root).innerHTML = tabs.map(([id, a, name, cnt]) => `<button class="tab t-${a} ${S.leftTab === id ? 'on' : ''}" data-ltab="${id}">${icon(AREA_IC[a])}${name}<span class="n num">${cnt}</span></button>`).join('');
  }
  function srcCard(kind) {
    const isG = kind === 'grammar';
    const parts = isG ? gParts.map(pt => ({ key: pt.id, label: `${pt.lesson}과 ${'①②③④'[pt.no - 1] || ''} ${pt.short || pt.title}`, sub: `${pt.title} · ${(pt.items || []).length}문제` }))
      : pParts().map(pt => ({ key: pt.key, label: `${pt.label}번 ${pt.title}`, sub: `${pt.pack} · ${(pt.items || []).length}문제` }));
    const sel = isG ? S.gParts : S.pParts;
    const types = isG ? GTYPES : PTYPES;
    const tsel = isG ? S.gTypes : S.pTypes;
    const n = isG ? grammarItems().length : passageItems().length;
    const empty = isG ? '문법 자료가 없어요' : (tToken ? '지문 자료가 없어요' : '세부 설정에서 선생님 로그인을 하면 지문이 보여요');
    return `
      <div class="sec">
        <div class="sl">${isG ? '문법 파트' : '지문'}<span class="r"><b class="num">${n}</b>문제 고름</span></div>
        ${parts.length ? `
        <div class="src-tools"><button class="btn xs" data-act="${kind}All">${icon('square-check')}전체 선택</button><button class="btn xs ghost" data-act="${kind}None">전체 해제</button></div>
        <div class="gparts">${parts.map(pt => `<button class="gpart ${sel.includes(pt.key) ? 'on' : ''}" data-${isG ? 'gpart' : 'ppart'}="${esc(pt.key)}">${CB}<span><b>${esc(pt.label)}</b><small>${esc(pt.sub)}</small></span></button>`).join('')}</div>` : `<p class="empty-src">${icon(isG ? 'text-grammar' : 'lock')}<span>${empty}</span></p>`}
      </div>
      ${parts.length ? `<div class="sec"><div class="sl">문제 유형</div>
        <div class="gtypes">${types.map(t => `<button class="chip gtype ${tsel.includes(t.id) ? 'on' : ''}" data-${isG ? 'gtype' : 'ptype'}="${t.id}">${t.name}</button>`).join('')}</div></div>` : ''}`;
  }
  function renderLeft() {
    renderTabs();
    $('#sPick', root).dataset.tab = S.leftTab;
    if (S.leftTab === 'grammar') $('#sGram', root).innerHTML = srcCard('grammar');
    if (S.leftTab === 'passage') $('#sPass', root).innerHTML = srcCard('passage');
  }
  function openPicker(tab) {
    if (['words', 'grammar', 'passage'].includes(tab)) S.leftTab = tab;
    pickerOpen = true; pk.hidden = false;
    if (gridDirty) renderGrid(); else paintSel();
    renderLeft();
  }
  function closePicker() {
    if (!pickerOpen) return;
    pickerOpen = false; pk.hidden = true;
    renderOpts(); changed();
  }

  /* ---------------- 지난번 까먹구름이 먹은 단어 (보스전 → 다음 시간 복습) ---------------- */
  const eatenList = () => { const v = lsGet(EATEN_KEY(className()), null); return Array.isArray(v) ? v.filter(e => e && e.word) : []; };
  function saveEaten(list) {
    const clean = (Array.isArray(list) ? list : []).filter(e => e && e.word).slice(0, 60).map(e => ({ id: e.id || null, word: String(e.word), meaning: String(e.meaning || '') }));
    try { if (clean.length) localStorage.setItem(EATEN_KEY(className()), JSON.stringify(clean)); else localStorage.removeItem(EATEN_KEY(className())); } catch { /* 저장 못 해도 게임은 그대로 */ }
    renderEaten();
    if (view === 'home') renderHome();
  }
  function renderEaten() {
    const box = $('#sEaten', root);
    if (!box) return;
    const list = eatenList();
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; return; }
    const shown = list.slice(0, 5);
    box.innerHTML = `<span class="ec-ic">${bossSvg('munch', { letters: false })}</span>
      <div class="ec-t"><b>까먹구름이 먹은 단어 <em>${list.length}</em>개</b>
        <span class="ec-w">${shown.map(e => `<i title="${esc(e.meaning)}">${esc(e.word)}</i>`).join('')}${list.length > shown.length ? `<small>외 ${list.length - shown.length}개</small>` : ''}</span></div>
      <button class="btn xs" data-act="eatenAdd" title="지금 고른 단어에 더하기">${icon('plus')}더하기</button>
      <button class="btn xs pink" data-act="eatenOnly" title="이 단어들만 고르기">이것만</button>
      <button class="ec-x" data-act="eatenX" title="닫기 (목록 지우기)" aria-label="닫기">${icon('x', '', 2.6)}</button>`;
  }
  // 먹은 단어를 범위에 넣기: 단어 id(교재:번호)로 찾고, 없으면 철자로 찾는다. only = 이 단어들만
  function pickEaten(only) {
    const list = eatenList();
    if (!list.length || !book) return false;
    lsSet('wr.sel.' + book.id, [...sel]);
    const hits = new Map(); let miss = 0;
    const findText = word => { const k = String(word).trim().toLowerCase(); for (const b of [...incBooks(), ...books]) { const w = b.words.find(x => String(x.word).trim().toLowerCase() === k); if (w) return [b, w.n]; } return null; };
    for (const e of list) {
      let hit = null;
      const m = /^(.+):(\d+)$/.exec(String(e.id || ''));
      if (m) { const b = books.find(x => x.id === m[1]); if (b && b.words.some(w => w.n === +m[2])) hit = [b, +m[2]]; }
      if (!hit) hit = findText(e.word);
      if (!hit) { miss++; continue; }
      if (!hits.has(hit[0].id)) hits.set(hit[0].id, new Set());
      hits.get(hit[0].id).add(hit[1]);
    }
    if (!hits.size) { onToast?.('교재에서 그 단어들을 찾지 못했어요'); return false; }
    if (only) for (const b of incBooks()) { if (b.id === book.id) sel.clear(); else lsSet('wr.sel.' + b.id, []); }
    let n = 0;
    for (const [bid, ns] of hits) {
      const b = books.find(x => x.id === bid);
      const was = S.books.includes(bid);
      if (!was) S.books.push(bid);
      const base = b.id === book.id ? sel : (was && !only ? selOf(b) : new Set());
      for (const x of ns) { if (!base.has(x)) n++; base.add(x); }
      if (b.id !== book.id) lsSet('wr.sel.' + b.id, [...base]);
    }
    S.useWords = true; sample = null;
    if (only) { S.randomOn = false; $('[data-act="randomOn"]', root)?.classList.remove('on'); }
    renderBooks(); syncSel(); renderLeft();
    onToast?.(only ? `복습 단어 ${list.length - miss}개만 골랐어요` : `복습 단어 ${n}개를 더했어요`);
    if (miss) setTimeout(() => onToast?.(`${miss}개는 교재에서 찾지 못했어요`), 400);
    return true;
  }

  /* ---------------- 저장한 수업 ---------------- */
  let sets = [];
  const localSets = () => (lsGet('wr.sets', []) || []).filter(s => s && s.id && s.config).map(s => ({ ...s, _local: true }));
  const sortSets = a => a.sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0));
  async function loadSets() {
    let server = [];
    if (tToken) {
      try {
        const r = await fetch('/api/teacher/sets', { headers: authH(), cache: 'no-store' });
        if (r.ok) { const j = await r.json(); if (Array.isArray(j.sets)) server = j.sets.filter(s => s && s.id); }
      } catch { /* 없으면 이 컴퓨터 저장만 */ }
    }
    sets = sortSets([...server, ...localSets()]);
    // 아직 아무것도 안 눌렀고 저장한 수업이 있으면 시작 화면으로
    if (viewAuto && view === 'new' && sets.length) setView('home', true);
    else if (view === 'home') renderHome();
    syncBack();
  }
  async function storeSet(name, config) {
    if (tToken) {
      try {
        // 같은 이름이 서버에 있으면 그 수업을 덮어쓴다 (id 를 보내면 덮어씀)
        const same = sets.find(s => !s._local && s.name === name);
        const r = await fetch('/api/teacher/sets', { method: 'POST', headers: { ...authH(), 'content-type': 'application/json' }, body: JSON.stringify(same ? { id: same.id, name, config } : { name, config }) });
        if (r.ok) { await loadSets(); return 'server'; }
        if (r.status === 400) { const j = await r.json().catch(() => ({})); onToast?.(j.error || '수업이 너무 많아요. 안 쓰는 수업을 지워 주세요'); return null; }
      } catch { /* 이 컴퓨터에 저장 */ }
    }
    const list = (lsGet('wr.sets', []) || []).filter(s => s && s.name !== name);
    list.unshift({ id: 'l' + Date.now().toString(36), name, config, savedAt: Date.now() });
    lsSet('wr.sets', list.slice(0, 40));
    await loadSets();
    return 'local';
  }
  async function removeSet(s) {
    if (s._local) lsSet('wr.sets', (lsGet('wr.sets', []) || []).filter(x => x.id !== s.id));
    else {
      try {
        const r = await fetch('/api/teacher/sets/delete', { method: 'POST', headers: { ...authH(), 'content-type': 'application/json' }, body: JSON.stringify({ id: s.id }) });
        if (!r.ok) throw new Error(r.status);
      } catch { onToast?.('수업을 지우지 못했어요'); return; }
    }
    await loadSets();
  }
  const setMeta = sm => {
    const a = [];
    if (sm.w) a.push(`단어 ${sm.w}`); if (sm.g) a.push(`문법 ${sm.g}`); if (sm.p) a.push(`지문 ${sm.p}`); if (sm.t) a.push(`상식 ${sm.t}`);
    if (sm.mix === 'block' && a.length > 1) a.push('차례로');
    if (sm.style === 'bell') a.unshift(`골든벨 목숨 ${sm.lives || 2}`);
    else if (sm.style === 'race') a.unshift('카트 레이스');
    else if (sm.style === 'boss') a.unshift('협동 보스전');
    else if (sm.style === 'tile') a.unshift('사라지는 땅 (영어 퀴즈)');
    else if (sm.style === 'hexrun') a.unshift(`땅 없애기 ${({ easy: '쉬움', hard: '어려움' })[sm.level] || '보통'} · ${[60, 90, 120].includes(+sm.hexSec) ? +sm.hexSec : 90}초`);
    else if (sm.mode === 'team') a.push(`${sm.team || 2}팀`);
    return a.join(' · ') || '빈 구성';
  };
  // 카드 한 줄 설명: 교재 · N문제 · 약 N분
  function setLine(s) {
    const snap = s.config?.S || {}, sm = s.config?.summary || {};
    const ids = Array.isArray(snap.books) && snap.books.length ? snap.books : [snap.bookId];
    const names = ids.map(id => books.find(b => b.id === id)).filter(Boolean).map(b => b.name.split(' · ')[0]);
    const total = (sm.w || 0) + (sm.g || 0) + (sm.p || 0);
    const mins = minsOf(snap, sm.w || 0, (sm.g || 0) + (sm.p || 0), sm.t || 0);
    return [names.length ? names[0] + (names.length > 1 ? ` 외 ${names.length - 1}권` : '') : '', total ? `${total}문제` : '', `약 ${mins}분`].filter(Boolean).join(' · ');
  }
  function snapshot() {
    const { fold, leftTab, gtab, season, examDate, ...rest } = S;   // 시즌 설정은 수업마다가 아니라 공통
    const selMap = {};
    for (const b of incBooks()) selMap[b.id] = [...selOf(b)];
    const c = info();
    return {
      v: 1, S: structuredClone(rest), sel: selMap, sample: S.randomOn ? sample : null,
      trivia: triviaSel.size === trivia.length ? null : [...triviaSel],
      summary: { w: c.w, g: c.g, p: c.p, t: c.t, mix: S.mixOrder, mode: c.mode, team: S.teamCount, cls: c.className, style: c.style, lives: S.lives },
    };
  }
  function applySet(s) {
    const c = s.config || {}, snap = c.S || {};
    touched = true;
    if (book) lsSet('wr.sel.' + book.id, [...sel]);
    book = null;
    const keep = { fold: S.fold, leftTab: S.leftTab, gtab: S.gtab, season: S.season, examDate: S.examDate };
    const time = { ...S.time, ...(snap.time || {}) };
    for (const k of Object.keys(S)) delete S[k];
    Object.assign(S, structuredClone(DEFAULTS), snap, { time, prizes: { ...DEFAULTS.prizes, ...(snap.prizes || {}) } }, keep);
    S.books = (Array.isArray(S.books) ? S.books : []).filter(id => books.some(b => b.id === id));
    if (!books.some(b => b.id === S.bookId)) S.bookId = S.books[0] || books[0]?.id || '';
    if (!S.books.length && S.bookId) S.books = [S.bookId];
    S.rel = cleanRel(S.rel);
    S.kinds = (S.kinds || []).filter(k => KINDS.some(x => x.id === k)); if (!S.kinds.length) S.kinds = ['mc_en_ko'];
    S.gParts = (S.gParts || []).filter(id => gParts.some(pt => pt.id === id));
    if (packsLoaded) S.pParts = (S.pParts || []).filter(k => pParts().some(pt => pt.key === k));
    if (S.classId && tToken && classes.length && !classes.some(x => x.id === S.classId)) S.classId = '';
    for (const [bid, ns] of Object.entries(c.sel || {})) if (Array.isArray(ns)) lsSet('wr.sel.' + bid, ns);
    if (Array.isArray(c.trivia)) triviaSel = new Set(c.trivia.filter(id => triviaById.has(id)));
    else if (c.trivia === null) triviaSel = new Set(trivia.map(t => t.id));
    lsSet('wr.sample.mix', Array.isArray(c.sample) ? c.sample : null);
    $('#sRandN', root).value = S.randomN;
    $('[data-act="randomOn"]', root).classList.toggle('on', !!S.randomOn);
    selectBook(S.bookId);
    renderLeft(); renderOpts(); changed();
  }
  // 한 번 눌러 시작: 수업을 불러오고 바로 대기실로 (= 새 수업 화면의 "대기실 열기"와 같은 길)
  function startSet(s) {
    applySet(s);
    goLobby();
  }
  function goLobby() {
    touched = true;
    if (S.style !== 'hexrun' && info().total <= 0) { onToast?.('문제를 먼저 골라 주세요'); setView('new'); return; }
    setView('new');   // 대기실에서 돌아오면 이 수업을 바로 고칠 수 있게
    persist(); emit.flush(); onGoLobby?.();
  }

  const sv = $('#sSave', root);
  function openSave() {
    const c = info();
    const guess = [c.className, setMeta({ w: c.w, g: c.g, p: c.p, style: c.style, lives: S.lives, hexSec: S.hexSec, level: S.level })].filter(Boolean).join(' ').slice(0, 30);
    sv.hidden = false;
    sv.innerHTML = `
      <div class="card save-box">
        <h2>${icon('device-floppy')}수업 저장</h2>
        <p>${esc(setMeta({ w: c.w, g: c.g, p: c.p, t: c.t, mix: S.mixOrder, mode: c.mode, team: S.teamCount, style: c.style, lives: S.lives }))}${c.className ? ` · ${esc(c.className)}` : ''}</p>
        <input id="svName" maxlength="30" placeholder="수업 이름 (예: 월요일 중3)" value="${esc(guess)}">
        ${tToken ? '' : '<small class="muted">로그인 전에는 이 컴퓨터에만 저장돼요</small>'}
        <div class="modal-btns"><button class="btn pink" data-sv="ok">${icon('device-floppy')}저장</button><button class="btn ghost" data-sv="cancel">취소</button></div>
      </div>`;
    const inp = $('#svName', sv);
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-sv="ok"]', sv).click(); } if (e.key === 'Escape') closeSave(); });
  }
  function closeSave() { sv.hidden = true; sv.innerHTML = ''; }
  sv.addEventListener('click', async e => {
    const b = e.target.closest('[data-sv]');
    if (!b) { if (e.target === sv) closeSave(); return; }
    if (b.dataset.sv === 'cancel') return closeSave();
    const name = $('#svName', sv).value.trim();
    if (!name) { $('#svName', sv).focus(); return; }
    b.disabled = true;
    const where = await storeSet(name, snapshot());
    if (!where) { b.disabled = false; return; }
    closeSave();
    onToast?.(where === 'server' ? `‘${name}’ 수업을 저장했어요` : `‘${name}’ 수업을 이 컴퓨터에 저장했어요`);
  });

  /* ---------------- 단어 시험지 인쇄 (sheet.js) ---------------- */
  // 범위 글: 책마다 고른 단원을 "DAY 20~22, DAY 30" 처럼 묶는다
  function sheetRange(words) {
    const out = [];
    for (const b of incBooks()) {
      const has = new Set(words.filter(w => w._b === b.id).map(w => w.unit));
      if (!has.size) continue;
      const all = b.words.length, mine = words.filter(w => w._b === b.id).length;
      const segs = [];
      if (b.units && mine < all) for (let i = 0; i < b.units.length; i++) {
        if (!has.has(b.units[i])) continue;
        let j = i; while (j + 1 < b.units.length && has.has(b.units[j + 1])) j++;
        segs.push(i === j ? b.units[i] : `${b.units[i]}~${b.units[j].replace(/^\D+/, '') || b.units[j]}`); i = j;
      }
      out.push([b.name, segs.slice(0, 3).join(', ') + (segs.length > 3 ? ` 외 ${segs.length - 3}곳` : '')].filter(Boolean).join(' '));
    }
    return out.join(' · ').slice(0, 120);
  }
  function openWordSheet() {
    const words = allSelected();
    if (!words.length) { onToast?.('단어를 먼저 골라 주세요'); return; }
    openSheet($('#sSheet', root), { words, title: '단어 시험', range: sheetRange(words), className: className() || '', onToast });
  }

  /* ---------------- 시작 화면 (C) ---------------- */
  function renderHome() {
    const box = $('#sHome', root);
    if (!box) return;
    const eaten = eatenList();
    const quick = !sets.length && hasSettings() && book;
    const setCard = s => {
      const m = modeOf((s.config?.summary || {}).style || (s.config?.S || {}).style);
      return `<div class="cs card ${m.tone}" data-sload="${esc(s.id)}" role="button" tabindex="0" title="${s._local ? '이 컴퓨터에 저장됨' : ''}">
        <i>${icon(m.ic)}</i><div class="ct"><b class="display">${esc(s.name)}</b><span>${esc(setLine(s))}</span></div>
        <u class="go">${icon('play')}</u>
        <button class="del" data-sdel="${esc(s.id)}" title="수업 지우기" aria-label="수업 지우기">${icon('x', '', 2.6)}</button></div>`;
    };
    const quickCard = () => {
      const c = info(), m = modeOf(c.style);
      return `<div class="cs card ${m.tone}" data-act="quick" role="button" tabindex="0">
        <i>${icon(m.ic)}</i><div class="ct"><b class="display">지난 설정으로 바로 시작</b><span>${esc([bookName(), c.total ? `${c.total}문제` : '', `약 ${c.mins}분`].filter(Boolean).join(' · '))}</span></div>
        <u class="go">${icon('play')}</u></div>`;
    };
    box.innerHTML = `
      ${sets.length ? '<div class="sx-lab2 display">자주 쓰는 수업</div>' : ''}
      <div class="sx-sets">
        ${sets.map(setCard).join('')}${quick ? quickCard() : ''}
        <button class="nw card" data-act="newLesson"><i>${icon('plus', '', 3)}</i><div class="nt"><b class="display">새로 만들기</b></div></button>
        ${eaten.length ? `<button class="nw card miss" data-act="review"><i>${icon('boss')}</i><div class="nt"><b class="display">지난번 까먹구름이 먹은 단어로 복습</b><span>${eaten.length}개 · ${esc(eaten.slice(0, 3).map(e => e.word).join(', '))}</span></div></button>` : ''}
      </div>`;
  }
  const hasHome = () => sets.length > 0 || hasSettings() || eatenList().length > 0;
  function syncBack() { $('#sBack', root).hidden = view !== 'new' || !hasHome(); }
  function setView(v, auto) {
    view = v;
    if (!auto) { viewAuto = false; ssSet(VIEW_KEY, v); }
    $('.su', root).dataset.view = v;
    $('#sHello', root).hidden = v !== 'home';
    if (v === 'home') renderHome(); else renderOpts();
    syncBack();
  }

  /* ---------------- 클릭 처리 ---------------- */
  root.addEventListener('click', async e => {
    if (e.target === pk) { closePicker(); return; }
    const t = e.target.closest('[data-book],[data-chip],[data-rel],[data-act],[data-set],[data-step],[data-tog],[data-kind],[data-cls],[data-gpart],[data-gtype],[data-ppart],[data-ptype],[data-ltab],[data-gtab],[data-mix],[data-sload],[data-sdel]');
    if (!t || !root.contains(t) || t.disabled) return;
    if (t.closest('#sTrivia') || t.closest('#sSave') || t.closest('#sSheet')) return;
    viewAuto = false;
    touched = true;
    if (t.dataset.sdel) {
      e.stopPropagation();
      const s = sets.find(x => x.id === t.dataset.sdel);
      if (!s) return;
      const ok = await modal({ title: `${icon('trash')} 수업 지우기`, body: `‘${esc(s.name)}’ 수업을 지울까요?`, buttons: [{ label: '지우기', value: true, cls: 'danger' }, { label: '취소', value: false, cls: 'ghost' }] });
      if (ok) removeSet(s);
      return;
    }
    if (t.dataset.sload) { const s = sets.find(x => x.id === t.dataset.sload); if (s) startSet(s); return; }
    if (t.dataset.cls != null) { S.classId = t.dataset.cls; renderOpts(); changed(); return; }
    const toggleIn = (arr, id) => (arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
    const after = () => { renderLeft(); renderOpts(); changed(); };
    if (t.dataset.gtab) { S.gtab = t.dataset.gtab; renderBooks(); persist(); return; }
    if (t.dataset.ltab) { S.leftTab = t.dataset.ltab; renderLeft(); persist(); return; }
    if (t.dataset.mix) { const k = t.dataset.mix; S[k] = !S[k]; if (k === 'gOn' && S.gOn && !S.gParts.length) { S.leftTab = 'grammar'; openPicker('grammar'); } if (k === 'pOn' && S.pOn && !S.pParts.length) { S.leftTab = 'passage'; openPicker('passage'); } after(); return; }
    if (t.dataset.gpart) { S.gParts = toggleIn(S.gParts, t.dataset.gpart); if (S.gParts.length) S.gOn = true; after(); return; }
    if (t.dataset.ppart) { S.pParts = toggleIn(S.pParts, t.dataset.ppart); if (S.pParts.length) S.pOn = true; after(); return; }
    if (t.dataset.gtype) { const nx = toggleIn(S.gTypes, t.dataset.gtype); if (nx.length) S.gTypes = nx; after(); return; }
    if (t.dataset.ptype) { const nx = toggleIn(S.pTypes, t.dataset.ptype); if (nx.length) S.pTypes = nx; after(); return; }
    if (t.dataset.book) {
      const inc = e.target.closest('[data-inc]');
      if (inc) {
        const id = inc.dataset.inc;
        if (S.books.includes(id)) { if (S.books.length > 1) S.books = S.books.filter(x => x !== id); else { onToast?.('교재가 하나는 있어야 해요'); return; } }
        else S.books.push(id);
        if (!S.books.includes(S.bookId)) { selectBook(S.books[0]); return; }
        sample = null; renderBooks(); syncSel(); return;
      }
      selectBook(t.dataset.book); return;
    }
    if (t.dataset.rel) {
      S.rel = cleanRel(t.dataset.rel); sample = null;
      renderRel(); renderChips(); gridDirty = true; if (pickerOpen) renderGrid(); syncSel(); return;
    }
    if (t.dataset.chip != null) {
      const g = chipGroups()[+t.dataset.chip];
      setRange(g.ns, !g.ns.every(n => sel.has(n)));
      if (foldable() && book.units && g.ns.length && g.ns.every(n => sel.has(n))) { openUnits.add(book.units.find(u => book.words.some(w => w.n === g.ns[0] && w.unit === u))); gridDirty = true; if (pickerOpen) renderGrid(); }
      syncSel(); return;
    }
    if (t.dataset.kind) {
      const k = t.dataset.kind;
      if (S.kinds.includes(k)) { if (S.kinds.length > 1) S.kinds = S.kinds.filter(x => x !== k); else { t.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 240); return; } }
      else S.kinds = KINDS.map(x => x.id).filter(x => x === k || S.kinds.includes(x));
      renderOpts(); changed(); return;
    }
    if (t.dataset.set === 'style') { setStyle(JSON.parse(t.dataset.v)); return; }
    if (t.dataset.set) { setPath(S, t.dataset.set, JSON.parse(t.dataset.v)); if (t.dataset.set === 'autoSec') S.auto = true; renderOpts(); changed(); return; }
    if (t.dataset.tog) { setPath(S, t.dataset.tog, !getPath(S, t.dataset.tog)); renderOpts(); changed(); return; }
    if (t.dataset.step) {
      const box = t.closest('.stepper');
      const k = box.dataset.k, min = +box.dataset.min, max = +box.dataset.max, st = +box.dataset.st;
      const cap = capFor(k);
      let v = getPath(S, k) + st * +t.dataset.step;
      if (cap != null) {
        // 문제 수: 5개 단위로 (고른 개수가 5의 배수가 아니면 마지막 칸은 고른 개수)
        const cur = Math.min(getPath(S, k), cap);
        v = +t.dataset.step > 0 ? Math.min(cap, cur < 5 ? cur + 1 : Math.floor(cur / 5) * 5 + 5) : (cur <= 5 ? cur - 1 : Math.ceil(cur / 5) * 5 - 5);
      }
      if (k === 'boardEvery' && v > 0 && v < 2) v = +t.dataset.step > 0 ? 2 : 0;
      setPath(S, k, clamp(v, min, max)); renderOpts(); changed(); return;
    }
    const act = t.dataset.act;
    const fromTo = () => {
      let a = +$('#sFrom', root).value || 1, b = +$('#sTo', root).value || a;
      if (a > b) [a, b] = [b, a];
      return vis().filter(w => w.n >= a && w.n <= b).map(w => w.n);
    };
    const unitRange = () => {
      const gs = chipGroups(); let a = +$('#sUFrom', root).value || 0, b = +$('#sUTo', root).value || 0;
      if (a > b) { [a, b] = [b, a]; $('#sUFrom', root).value = a; $('#sUTo', root).value = b; }
      openUnits = new Set(gs.slice(a, Math.min(b, a + 2) + 1).map(g => g.label)); gridDirty = true;
      return gs.slice(a, b + 1).flatMap(g => g.ns);
    };
    if (act === 'uOnly') { const ns = unitRange(); if (S.rel === 'all' || !book.hasRel) sel.clear(); else setRange(vis().map(w => w.n), false); setRange(ns, true); if (pickerOpen) renderGrid(); syncSel(); }
    else if (act === 'uAdd') { setRange(unitRange(), true); if (pickerOpen) renderGrid(); syncSel(); }
    else if (act === 'addRange') { setRange(fromTo(), true); syncSel(); }
    else if (act === 'onlyRange') { sel.clear(); setRange(fromTo(), true); syncSel(); }
    else if (act === 'all') { setRange(vis().map(w => w.n), true); syncSel(); }
    else if (act === 'none') { if (S.rel === 'all' || !book.hasRel) sel.clear(); else setRange(vis().map(w => w.n), false); sample = null; syncSel(); }
    else if (act === 'randomOn') { S.randomOn = !S.randomOn; t.classList.toggle('on', S.randomOn); sample = null; syncSel(); }
    else if (act === 'reroll') { sample = null; usableWords(); renderOpts(); changed(); t.animate([{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], 300); }
    else if (act === 'triviaPick') openTrivia();
    else if (act === 'eatenAdd') pickEaten(false);
    else if (act === 'eatenOnly') pickEaten(true);
    else if (act === 'eatenX') { try { localStorage.removeItem(EATEN_KEY(className())); } catch { /* */ } renderEaten(); }
    else if (act === 'examX') { S.examDate = ''; renderAdv(); changed(); }
    else if (act === 'adv') { advOpen = !advOpen; renderAdv(); }
    else if (act === 'picker') openPicker(t.dataset.tab);
    else if (act === 'pickClose') closePicker();
    else if (act === 'saveSet') openSave();
    else if (act === 'sheet') openWordSheet();
    else if (act === 'home') setView('home');
    else if (act === 'newLesson') setView('new');
    else if (act === 'quick') goLobby();
    else if (act === 'review') { if (pickEaten(true)) { setView('new'); } }
    else if (act === 'lobby') goLobby();
    else if (act === 'grammarAll') { S.gParts = gParts.map(pt => pt.id); S.gOn = true; after(); }
    else if (act === 'grammarNone') { S.gParts = []; after(); }
    else if (act === 'passageAll') { S.pParts = pParts().map(pt => pt.key); S.pOn = true; after(); }
    else if (act === 'passageNone') { S.pParts = []; after(); }
    else if (act === 'tLogin') {
      const pw = $('#sTpw', root).value;
      if (!pw) { $('#sTpw', root).focus(); return; }
      fetch('/api/teacher/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) })
        .then(r => r.json()).then(j => {
          if (!j.token) { onToast?.(j.error || '로그인 실패'); return; }
          tToken = j.token; setTeacherToken(j.token);
          $('#sTpw', root).value = '';
          onToast?.(j.created ? '선생님 비밀번호를 정했어요' : '선생님 로그인 완료');
          loadClasses(); loadPacks(); loadSets();
        }).catch(() => onToast?.('로그인 서버에 연결하지 못했어요'));
    }
  });
  root.addEventListener('change', e => { if (e.target.id === 'sExam') { touched = true; S.examDate = /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) ? e.target.value : ''; renderAdv(); changed(); } });
  $('#sRandN', root).addEventListener('input', e => { touched = true; S.randomN = clamp(+e.target.value || 1, 1, 999); sample = null; if (S.randomOn) syncSel(); else changed(); });
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'sTpw') $('[data-act="tLogin"]', root)?.click();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('cs')) { e.preventDefault(); e.target.click(); }
  });
  for (const id of ['#sFrom', '#sTo']) $(id, root).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-act="onlyRange"]', root).click(); } });

  /* ---------------- 상식 문제 고르기 (모달) ---------------- */
  const tv = $('#sTrivia', root);
  let tvCat = 'all', tvQuery = '';
  function openTrivia() {
    tv.hidden = false;
    tv.innerHTML = `
      <div class="card tv-box">
        <div class="tv-head"><h2>${icon('bulb')}상식 문제 고르기</h2>
          <label class="tv-search">${icon('search')}<input id="tvSearch" placeholder="문제 찾기 (예: 수도, 세종)"></label>
          <button class="btn sm ghost" data-tv="all">전체 선택</button><button class="btn sm ghost" data-tv="none">전체 해제</button>
          <button class="btn sm pink" data-tv="close">${icon('check')}완료</button></div>
        <div class="tv-body"><div class="tv-cats" id="tvCats"></div><div class="tv-list" id="tvList"></div></div>
      </div>`;
    renderTv();
    $('#tvSearch', tv).addEventListener('input', e => { tvQuery = e.target.value.trim(); renderTvList(); });
  }
  function renderTv() { renderTvCats(); renderTvList(); }
  function renderTvCats() {
    const cats = [{ id: 'all', name: '전체' }, ...triviaCats];
    $('#tvCats', tv).innerHTML = cats.map(c => {
      const ids = c.id === 'all' ? trivia.map(t => t.id) : trivia.filter(t => t.cat === c.id).map(t => t.id);
      const k = ids.filter(id => triviaSel.has(id)).length;
      return `<div class="tv-cat ${tvCat === c.id ? 'cur' : ''} ${k === ids.length && k ? 'on' : k ? 'part' : ''}" data-cat="${esc(c.id)}">
        <span class="cbw" data-catck="${esc(c.id)}">${CB}</span>
        <b>${esc(c.name)}</b><small>${k}/${ids.length}</small></div>`;
    }).join('');
  }
  function renderTvList() {
    const q = tvQuery.toLowerCase();
    const items = trivia.filter(t => (tvCat === 'all' || t.cat === tvCat) && (!q || (t.q + ' ' + t.choices.join(' ')).toLowerCase().includes(q)));
    const groups = (tvCat === 'all' ? triviaCats : triviaCats.filter(c => c.id === tvCat)).map(c => ({ c, items: items.filter(t => t.cat === c.id) })).filter(g => g.items.length);
    $('#tvList', tv).innerHTML = groups.map(g => `
      <div class="tv-gh">${esc(g.c.name)} <small>${g.items.length}</small></div>
      ${g.items.map(t => `<div class="tv-q ${triviaSel.has(t.id) ? 'on' : ''}" data-tq="${esc(t.id)}">
        ${CB}<span class="tv-pic">${esc(t.pic || '?')}</span>
        <div><b>${esc(t.q)}</b><small>${t.choices.map((c, i) => `<span class="${i === t.answer ? 'ans' : ''}">${'①②③④'[i]} ${esc(c)}</span>`).join('')}</small></div></div>`).join('')}`).join('')
      || '<div class="tv-empty">찾는 문제가 없어요</div>';
  }
  tv.addEventListener('click', e => {
    const t = e.target.closest('[data-tv],[data-catck],[data-cat],[data-tq]');
    if (!t) { if (e.target === tv) closeTrivia(); return; }
    touched = true;
    if (t.dataset.tv === 'close') return closeTrivia();
    if (t.dataset.tv === 'all' || t.dataset.tv === 'none') {
      const ids = trivia.filter(x => tvCat === 'all' || x.cat === tvCat).map(x => x.id);
      ids.forEach(id => t.dataset.tv === 'all' ? triviaSel.add(id) : triviaSel.delete(id));
      renderTv(); return;
    }
    if (t.dataset.catck) {
      const c = t.dataset.catck;
      const ids = trivia.filter(x => c === 'all' || x.cat === c).map(x => x.id);
      const on = !ids.every(id => triviaSel.has(id));
      ids.forEach(id => on ? triviaSel.add(id) : triviaSel.delete(id));
      renderTv(); return;
    }
    if (t.dataset.cat) { tvCat = t.dataset.cat; renderTv(); return; }
    if (t.dataset.tq) {
      const id = t.dataset.tq;
      triviaSel.has(id) ? triviaSel.delete(id) : triviaSel.add(id);
      t.classList.toggle('on', triviaSel.has(id));
      renderTvCats();
    }
  });
  function closeTrivia() { tv.hidden = true; tv.innerHTML = ''; renderOpts(); changed(); }

  /* ---------------- 설정 → 서버 config ---------------- */
  function buildConfig() {
    if (S.style === 'hexrun') {   // 땅 없애기: 영어 문제 없음 (단어·문법·상식 모두 비움)
      return {
        style: 'hexrun', hexSec: hexSecOf(), level: hexLevelOf(), hexPractice: S.hexPractice !== false, hexMap: hexMapOf(), hexFx: S.hexFx !== false, hexRounds: hexRoundsOf(), mode: S.mode === 'team' ? 'team' : 'solo', teamCount: S.teamCount, teamPick: S.teamPick, lives: 2, revive: false, kinds: ['mc_en_ko'], order: 'sequential', count: 0,
        words: [], pool: [], trivia: [], triviaEvery: 0, boardEvery: 0, auto: false, grammar: [], grammarMode: 'off', grammarCount: 0, passageCount: 0,
        season: ['off', 'winter'].includes(S.season) ? S.season : 'auto', examDate: /^\d{4}-\d{2}-\d{2}$/.test(S.examDate || '') ? S.examDate : '',
        academy: tToken && S.classId
          ? { classId: S.classId, className: classes.find(c => c.id === S.classId)?.name || '', title: '땅 없애기', prizes: { ...S.prizes }, teacherToken: tToken }
          : { classId: '' },
      };
    }
    const words = usableWords();
    const toW = w => ({ id: `${w._b}:${w.n}`, word: w.word, meaning: w.meaning, pos: w.pos || '', pic: w.pic || '', grp: w.rel ? `${w.unit || ''}|${w.rel}`.slice(0, 24) : '' });
    const bell = S.style === 'bell', race = S.style === 'race', boss = S.style === 'boss', tile = S.style === 'tile', solo1 = bell || race || boss || tile;
    const triv = S.triviaOn && !bell ? trivia.filter(t => triviaSel.has(t.id)).map(t => ({ id: t.id, q: t.q, choices: t.choices, answer: t.answer, pic: t.pic || '' })) : [];
    return {
      style: styleOf(S.style), lives: [1, 2, 3].includes(+S.lives) ? +S.lives : 2, revive: S.revive !== false,
      mode: solo1 ? 'solo' : S.mode, teamCount: S.teamCount, teamPick: S.teamPick,
      kinds: [...S.kinds], order: S.order,
      count: S.useWords ? Math.max(1, Math.min(S.count, words.length || 1)) : 0,
      time: { ...S.time },
      words: S.useWords ? words.map(toW) : [],
      pool: incBooks().flatMap(b => b.words.map(w => ({ id: `${b.id}:${w.n}`, word: w.word, meaning: w.meaning, pos: w.pos || '', grp: w.rel ? `${w.unit || ''}|${w.rel}`.slice(0, 24) : '' }))),
      trivia: triv,
      triviaEvery: S.triviaOn && triv.length ? S.triviaEvery : 0,
      boardEvery: solo1 ? 0 : S.boardEvery, auto: !!S.auto, autoSec: [3, 6, 10].includes(+S.autoSec) ? +S.autoSec : 6, finalBoost: !solo1 && S.finalBoost !== false, typo: !!S.typo,
      season: ['off', 'winter'].includes(S.season) ? S.season : 'auto', examDate: /^\d{4}-\d{2}-\d{2}$/.test(S.examDate || '') ? S.examDate : '',
      grammar: [...(S.gOn ? grammarItems() : []), ...(S.pOn ? passageItems() : [])],
      grammarMode: 'counts', grammarCount: S.gOn ? S.gCount : 0, passageCount: S.pOn ? S.pCount : 0, mixOrder: S.mixOrder,
      academy: tToken && S.classId
        ? { classId: S.classId, className: classes.find(c => c.id === S.classId)?.name || '', title: incBooks().map(b => b.name.split(' · ')[0]).join(' + '), prizes: { ...S.prizes }, teacherToken: tToken }
        : { classId: '' },
    };
  }

  // 처음 화면: 저장한 수업·지난 설정·먹은 단어가 있으면 시작 화면, 아니면 바로 새 수업
  sets = sortSets(localSets());
  selectBook(S.bookId);
  renderLeft();
  {
    const v = ssGet(VIEW_KEY);
    if (v === 'home' || v === 'new') { viewAuto = false; setView(v, true); }
    else setView(hasHome() ? 'home' : 'new', true);
  }
  loadClasses();
  loadPacks();
  loadSets();

  return {
    buildConfig,
    flush: () => emit.flush(),
    get settings() { return S; },
    // 게임 중 바꾼 설정(자동 진행·발음)을 메뉴판에도 반영해 둔다 (다음 게임에 그대로)
    setOpt(k, v) { touched = true; setPath(S, k, v); persist(); renderOpts(); },
    get bookName() { return bookName(); },
    get wordCount() { return usableWords().length; },
    get kindLabels() { return S.kinds.map(k => KINDS.find(x => x.id === k)?.title); },
    info,
    rosterOf,
    reloadRoster: () => loadClasses(),
    get className() { return className(); },
    saveEaten,
    teacherLost() { tToken = ''; setTeacherToken(''); renderOpts(); changed(); },
    get classMode() { return !!(tToken && S.classId); },
    isModalOpen: () => !tv.hidden || !sv.hidden || pickerOpen || advOpen,
    closeModal: () => { if (!sv.hidden) closeSave(); else if (!tv.hidden) closeTrivia(); else if (pickerOpen) closePicker(); else if (advOpen) { advOpen = false; renderAdv(); } },
    setRoom(r) {
      room = { ...room, ...r };
      $('#sCode', root).textContent = room.code || '····';
      $('#sCount', root).textContent = room.count ?? 0;
      $('#sUrl', root).textContent = (room.joinUrl || '').replace(/^https?:\/\//, '');
    },
    setQr(svg) { $('#sQr', root).innerHTML = svg; },
  };
}
