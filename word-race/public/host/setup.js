// 선생님 메뉴판 (설정 화면): 1 범위 고르기 → 2 게임 구성 → 3 반·포인트 + 저장한 세트
import { $, $$, esc, debounce, clamp, lsGet, lsSet, shuffle } from './util.js';
import { icon } from './ic.js';
import { modal } from './ui.js';
import { bossSvg } from '/play/boss.js';

const KINDS = [
  { id: 'mc_en_ko', icon: 'abc', title: '영어 → 뜻', sub: '4지선다', ex: 'apple → ① 사과' },
  { id: 'mc_ko_en', icon: 'language', title: '뜻 → 영어', sub: '4지선다', ex: '사과 → ① apple' },
  { id: 'type_ko', icon: 'pencil', title: '뜻 쓰기', sub: '폰에 한글로', ex: 'apple → 사과' },
  { id: 'type_en', icon: 'keyboard', title: '영어 쓰기', sub: '폰에 영어로', ex: '사과 → a _ _ _ _' },
];

const DEFAULTS = {
  bookId: '', kinds: ['mc_en_ko', 'mc_ko_en'], order: 'random', count: 20,
  time: { mc: 15, type: 25, trivia: 15 }, triviaOn: true, triviaEvery: 5,
  boardEvery: 5, auto: false, autoSec: 6, finalBoost: true, speak: true, typo: false, mode: 'solo', teamCount: 2, teamPick: 'auto', randomOn: false, randomN: 20,
  classId: '', prizes: { first: 30, second: 20, third: 10, join: 5 },
  gMode: 'off', gParts: [], gTypes: ['choose', 'concept', 'error', 'blank', 'classify', 'ox'], gEvery: 3, gCount: 15,
  // 이번 게임 구성: 단어 / 문법 / 지문 켜기 + 문제 수 + 섞는 순서
  useWords: true, gOn: false, pOn: false, pCount: 10, pParts: [], pTypes: ['choose', 'ox', 'blank', 'concept'], mixOrder: 'mix', leftTab: 'words',
  // 게임 방식: classic(기본) | bell(골든벨: 목숨 lives 개, 개인전만, 중간 순위·상식 없음) | race(카트 레이스: 개인전만, 중간 순위·마지막 2배 없음)
  //          | boss(협동 보스전: 반 전체가 까먹구름 공격, 개인전으로 진행, 중간 순위·마지막 2배 없음)
  style: 'classic', lives: 2,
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
const STYLES = ['classic', 'bell', 'race', 'boss'];
const styleOf = v => (STYLES.includes(v) ? v : 'classic');
// 보스가 먹은 단어 (다음 시간 복습용): 반 이름별, 반이 없으면 공통 칸
const EATEN_KEY = cls => 'wr.eaten.' + (cls ? 'c:' + cls : 'all');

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
        books.push(b);
      }
      S.pParts = (S.pParts || []).filter(k => pParts().some(pt => pt.key === k));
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
  let curStep = 1, moreOpen = false;

  const emit = debounce(() => onChange?.(buildConfig()), 450);
  const persist = () => {
    lsSet('wr.settings', S);
    if (book) lsSet('wr.sel.' + book.id, [...sel]);
    lsSet('wr.sample.mix', sample);
    lsSet('wr.trivia', [...triviaSel]);
  };
  const changed = () => { persist(); renderSummary(); emit(); };

  /* ---------------- 뼈대 ---------------- */
  root.innerHTML = `
  <div class="su">
    <header class="su-top">
      <div class="brand"><span class="mark">${icon('flag')}</span><div><h1 class="display">말랑 워드 레이스</h1><small>선생님 메뉴판</small></div></div>
      <nav class="steps" id="sSteps"></nav>
      <div class="su-who">
        <div class="room-chip" id="sJoin" title="폰으로 미리 들어와도 돼요">
          <span class="rq" id="sQr"></span>
          <div class="rt"><small>방 번호</small><b class="display num" id="sCode">····</b><span id="sUrl"></span></div>
          <div class="rn"><b class="display num" id="sCount">0</b><small>명</small></div>
        </div>
        <a class="btn iconbtn" href="/teacher" target="_blank" rel="noopener" title="명단 관리 (새 창)">${icon('settings')}</a>
      </div>
    </header>
    <section class="sets" id="sSets"></section>
    <main class="su-main">
      <section class="card pick" data-stage="1" id="sPick">
        <div class="ph"><span class="no display">1</span><h2>무엇을 낼까요</h2><p>여러 종류를 함께 넣어도 돼요</p><div class="tabs" id="sTabs"></div></div>
        <div class="pane" data-pane="words">
          <div class="eaten-card" id="sEaten" hidden></div>
          <div class="sec">
            <div class="sl">교재<span class="r">${icon('plus')} 를 누르면 여러 권을 합칠 수 있어요</span></div>
            <div class="books" id="sBooks"></div>
          </div>
          <div class="sec">
            <div class="sl">범위</div>
            <div class="range">
              <div class="rchips" id="sChips"></div>
              <span class="vsep"></span>
              <span class="numin">번호 <input type="number" id="sFrom" min="1" value="1"> ~ <input type="number" id="sTo" min="1" value="50">
                <button class="btn xs" data-act="addRange" title="이 번호들을 더 고르기">${icon('plus')}추가</button><button class="btn xs" data-act="onlyRange" title="이 번호들만 고르기">이것만</button></span>
              <div class="count" id="sSelCount"></div>
            </div>
          </div>
          <div class="wgrid" id="sGrid"></div>
          <div class="kinds-row"><span class="kl">문제 유형</span><div class="kinds" id="sKinds"></div><small class="kh" id="sKindsHint">2개 이상 고르면 섞여요</small></div>
          <div class="gfoot">
            <button class="btn xs" data-act="all">${icon('square-check')}전체 선택</button>
            <button class="btn xs ghost" data-act="none">전체 해제</button>
            <span class="hint">Shift + 클릭으로 사이를 한 번에</span>
            <span class="r"><span class="tog ${S.randomOn ? 'on' : ''}" data-act="randomOn" role="switch"></span>
              고른 단어 중 <input type="number" id="sRandN" min="1" value="${S.randomN}"> 개만 랜덤으로
              <button class="btn xs" data-act="reroll" id="sReroll">${icon('refresh')}다시 뽑기</button></span>
          </div>
        </div>
        <div class="pane" data-pane="grammar" id="sGram"></div>
        <div class="pane" data-pane="passage" id="sPass"></div>
      </section>
      <aside class="side">
        <div class="side-scroll" id="sSide">
          <section class="card sum" data-stage="2" id="sSum"></section>
          <section class="card cls" data-stage="3" id="sCls"></section>
        </div>
        <button class="more" data-act="more" id="sMoreBtn"></button>
        <div class="card more-panel" id="sMore" hidden></div>
        <button class="btn pink go-btn" data-act="lobby">대기실 열기${icon('arrow-right')}</button>
      </aside>
    </main>
    <div class="tv-modal" id="sTrivia" hidden></div>
    <div class="tv-modal" id="sSave" hidden></div>
  </div>`;

  const grid = $('#sGrid', root);

  /* ---------------- 교재 ---------------- */
  function renderBooks() {
    $('#sBooks', root).innerHTML = books.map(b => {
      const inc = S.books.includes(b.id);
      return `
      <button class="book ${b.id === S.bookId ? 'on' : ''} ${inc ? 'inc' : ''}" data-book="${esc(b.id)}">
        <span class="lv">${esc(b.level || '단어')}</span>
        <span class="incb" data-inc="${esc(b.id)}" title="${inc ? '이 교재 빼기' : '이 교재도 합치기'}">${icon(inc ? 'check' : 'plus', '', 3)}</span>
        <span class="bt">${esc(b.name.split(' · ')[0])}</span>
        <span class="bm">${b.words.length}단어${b.units ? ` · ${b.units.length}개 단원` : ''}${inc ? ` · <b class="bsel">${selOf(b).size}개</b> 고름` : ''}</span>
      </button>`;
    }).join('');
    const on = $('.book.on', root);
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  books.forEach(b => {
    const us = [];
    for (const w of b.words) if (w.unit && !us.includes(w.unit)) us.push(w.unit);
    b.units = us.length > 1 ? us : null;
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
    if (book) lsSet('wr.sel.' + book.id, [...sel]);
    S.bookId = id;
    if (!S.books.includes(id)) S.books.push(id);
    book = books.find(b => b.id === id) || books[0];
    if (!book) return;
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
    renderBooks(); renderGrid(); renderChips(); syncSel(); renderOpts(); changed();
  }

  /* ---------------- 단어 격자 ---------------- */
  const CB = `<span class="cb">${icon('check', 'ck-on', 3)}${icon('minus', 'ck-part', 3)}</span>`;
  function renderGrid() {
    let html = '', curUnit = null;
    for (const w of book.words) {
      if (book.units && w.unit !== curUnit) {
        curUnit = w.unit;
        const cnt = book.words.filter(x => x.unit === curUnit).length;
        html += `<div class="wunit" data-unit="${esc(curUnit)}">${CB}<b>${esc(curUnit)}</b><small>${cnt}개 · 눌러서 모두 고르기</small></div>`;
      }
      html += `<div class="w" data-n="${w.n}" title="${esc(w.word)} · ${esc(w.meaning)}">${CB}<span class="i">${w.n}</span><span class="en">${esc(w.word)}</span><span class="ko">${esc(w.meaning)}</span></div>`;
    }
    grid.innerHTML = html;
    grid.scrollTop = 0;
  }

  function chipGroups() {
    if (book.units) return book.units.map(u => ({ label: u, ns: book.words.filter(w => w.unit === u).map(w => w.n) }));
    const ns = book.words.map(w => w.n);
    const max = Math.max(...ns);
    const size = max > 400 ? 100 : 50;
    const out = [];
    for (let a = 1; a <= max; a += size) {
      const g = ns.filter(n => n >= a && n < a + size);
      if (g.length) out.push({ label: `${a}–${Math.min(a + size - 1, max)}`, ns: g });
    }
    return out;
  }

  function renderChips() {
    const gs = chipGroups();
    $('#sChips', root).innerHTML = gs.map((g, i) => `<button class="chip rc" data-chip="${i}">${esc(g.label)}<small>${g.ns.length}</small></button>`).join('');
  }

  function syncSel() {
    for (const r of grid.children) {
      if (r.dataset.n) r.classList.toggle('on', sel.has(+r.dataset.n));
      else if (r.dataset.unit) {
        const ns = book.words.filter(w => w.unit === r.dataset.unit).map(w => w.n);
        const k = ns.filter(n => sel.has(n)).length;
        r.classList.toggle('on', k === ns.length);
        r.classList.toggle('part', k > 0 && k < ns.length);
      }
    }
    const gs = chipGroups();
    $$('.rc', root).forEach((c, i) => {
      const k = gs[i].ns.filter(n => sel.has(n)).length;
      c.classList.toggle('on', k === gs[i].ns.length);
      c.classList.toggle('part', k > 0 && k < gs[i].ns.length);
    });
    const badge = $('.book.on .bsel', root);
    if (badge) badge.textContent = sel.size + '개';
    $('#sSelCount', root).innerHTML = `<b class="display num">${sel.size}</b><span>개 고름 / ${book.words.length}</span>`;
    $('#sReroll', root).hidden = !S.randomOn;
    renderOpts();
    changed();
  }

  function setRange(ns, on) { ns.forEach(n => on ? sel.add(n) : sel.delete(n)); sample = null; }

  grid.addEventListener('click', e => {
    const row = e.target.closest('.w, .wunit');
    if (!row) return;
    if (row.dataset.unit) {
      const ns = book.words.filter(w => w.unit === row.dataset.unit).map(w => w.n);
      setRange(ns, !ns.every(n => sel.has(n)));
    } else {
      const n = +row.dataset.n;
      const on = !sel.has(n);
      if (e.shiftKey && lastClickN != null) {
        const a = Math.min(lastClickN, n), b = Math.max(lastClickN, n);
        setRange(book.words.filter(w => w.n >= a && w.n <= b).map(w => w.n), on);
      } else setRange([n], on);
      lastClickN = n;
    }
    syncSel();
  });
  grid.addEventListener('mousedown', e => { if (e.shiftKey) e.preventDefault(); });

  /* ---------------- 작은 부품 ---------------- */
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l, ic]) => `<button class="${getPath(S, k) === v ? 'on' : ''}" data-set="${k}" data-v='${JSON.stringify(v)}'>${ic ? icon(ic) : ''}${l}</button>`).join('')}</div>`;
  const step = (k, { min, max, st = 1, suf = '', zero = '' }) => {
    const v = getPath(S, k);
    return `<span class="stepper" data-k="${k}" data-min="${min}" data-max="${max}" data-st="${st}">
      <button data-step="-1" ${v <= min ? 'disabled' : ''} aria-label="줄이기">${icon('minus', '', 2.6)}</button><span class="v num">${v === 0 && zero ? `<small>${zero}</small>` : `${v}<small>${suf}</small>`}</span><button data-step="1" ${v >= max ? 'disabled' : ''} aria-label="늘리기">${icon('plus', '', 2.6)}</button></span>`;
  };
  const tog = k => `<span class="tog ${getPath(S, k) ? 'on' : ''}" data-tog="${k}" role="switch"></span>`;

  // 합친 교재 전체에서 고른 단어 (w._b = 교재 id)
  function allSelected() {
    const out = [];
    for (const b of books) {
      if (!S.books.includes(b.id)) continue;
      const s = selOf(b);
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
  function info() {
    const c = composition();
    const total = c.w + c.g + c.p;
    const bell = S.style === 'bell', race = S.style === 'race', boss = S.style === 'boss';
    const t = !bell && S.triviaOn && triviaSel.size ? Math.min(triviaSel.size, Math.floor(total / Math.max(1, S.triviaEvery))) : 0;
    const avgT = S.kinds.reduce((a, k) => a + (k.startsWith('type') ? S.time.type : S.time.mc), 0) / S.kinds.length;
    const mins = Math.max(1, Math.round((c.w * (avgT * 0.7 + 9) + (c.g + c.p) * (S.time.grammar * 0.7 + 11) + t * (S.time.trivia * 0.7 + 9)) / 60));
    return { ...c, t, total, mins, mix: S.mixOrder, mode: bell || race || boss ? 'solo' : S.mode, teamCount: S.teamCount, className: className(), style: styleOf(S.style), lives: S.lives };
  }

  /* ---------------- 오른쪽: 2 이번 게임 ---------------- */
  function renderSum() {
    const nwAll = usableWords().length, gN = grammarItems().length, pN = passageItems().length;
    const bell = S.style === 'bell', race = S.style === 'race', boss = S.style === 'boss', solo1 = bell || race || boss;
    const row = (key, area, name, on, cnt, stepKey, of, canOn) => `
      <div class="row t-${area} ${on ? 'on' : 'off'}">
        <button class="sq" data-mix="${key}" title="${on ? '빼기' : '넣기'}" ${!on && !canOn ? 'disabled' : ''}>${icon(on ? AREA_IC[area] : 'plus', '', on ? 2 : 2.6)}</button>
        <span class="nm" data-ltab="${area === 'word' ? 'words' : area === 'gram' ? 'grammar' : 'passage'}">${name}</span><span class="of">${of}</span>
        ${on ? step(stepKey, { min: 1, max: 200, st: 5, suf: '문제' }) : `<span class="off-t">${canOn ? '안 넣음' : ''}</span>`}
      </div>`;
    const gOf = !gParts.length ? '문법 자료가 없어요' : gN ? `고른 ${gN}개에서` : S.gOn ? '<em>왼쪽 문법 탭에서 골라요</em>' : '';
    const pOf = !tToken ? '선생님 로그인하면 보여요' : !packs.length ? (packsLoaded ? '지문 자료가 없어요' : '불러오는 중…') : pN ? `고른 ${pN}개에서` : S.pOn ? '<em>왼쪽 지문 탭에서 골라요</em>' : '';
    $('#sSum', root).innerHTML = `
      <div class="sh"><span class="no display">2</span><h3>이번 게임</h3><span class="r" id="sSumHead"></span></div>
      <div class="bar" id="sBar"></div>
      ${row('useWords', 'word', '단어', S.useWords, S.count, 'count', nwAll ? `고른 ${nwAll}개에서` : '<em>왼쪽에서 단어를 골라요</em>', true)}
      ${row('gOn', 'gram', '문법', S.gOn, S.gCount, 'gCount', gOf, gParts.length > 0)}
      ${row('pOn', 'pass', '지문', S.pOn, S.pCount, 'pCount', pOf, packs.length > 0)}
      <div class="style-opts four ${bell ? 'bell' : race ? 'race' : boss ? 'boss' : ''}">
        <span class="sl2">게임 방식</span>
        ${seg('style', [['classic', '기본', 'flag'], ['bell', '골든벨', 'bell'], ['race', '카트 레이스', 'kart'], ['boss', '보스전', 'boss']])}
        ${boss ? `<div class="boss-help"><span class="bh-t"><span class="bh-boss">${bossSvg('mad', { letters: false })}</span>반 전체가 힘을 모아 까먹구름을 쓰러뜨려요! 못 잡으면 다음에 다시 도전</span>
          <small class="bh-s">협동 · 반 정답률 70% 넘으면 콤보 · 틀린 단어는 보스가 먹어요(다음 시간 복습) · 중간 순위·마지막 문제 2배 없음</small></div>` : ''}
        ${race ? `<div class="race-help"><span class="bh-t">${icon('kart')}맞힐수록 멀리! 3연속 부스트, 틀리면 빙글 (뒤로는 안 가요)</span>
          <small class="bh-s">개인전만 · 다 맞히면 3바퀴쯤 · 중간 순위·마지막 문제 2배 없음 (트랙이 곧 순위판)</small></div>` : ''}
        ${bell ? `<div class="bell-help"><span class="bh-t">${icon('bell')}틀리면 목숨이 줄어요. 끝까지 살아남으면 골든벨!</span>
          <span class="lives-pick"><small>목숨</small>${[1, 2, 3].map(n => `<button class="${S.lives === n ? 'on' : ''}" data-set="lives" data-v="${n}" title="목숨 ${n}개">${HEART_SVG.repeat(n)}<b>${n}</b></button>`).join('')}</span>
          <small class="bh-s">개인전만 · 쉬운 문제부터 · 중간 순위·상식 퀴즈 없음 · 탈락해도 관객석에서 계속 풀어요</small></div>` : ''}
      </div>
      <div class="opts">
        ${seg('mixOrder', [['mix', '섞기', 'arrows-shuffle'], ['block', '차례로', 'list-numbers']])}
        ${boss ? `<div class="seg solo-only" title="보스전은 반 전체가 한 팀이에요 (개인전으로 진행)"><button class="on" disabled>${icon('users')}반 전체 협동</button></div>`
          : solo1 ? `<div class="seg solo-only" title="${bell ? '골든벨' : '카트 레이스'}는 개인전만 해요"><button class="on" disabled>${icon('user')}개인전만</button></div>` : seg('mode', [['solo', '개인전', 'user'], ['team', '팀전', 'users']])}
      </div>
      ${S.mode === 'team' && !solo1 ? `<div class="opts team-opts">
        ${seg('teamCount', [[2, '2팀'], [3, '3팀'], [4, '4팀']])}
        ${seg('teamPick', [['auto', '자동 배정'], ['choose', '학생이 고르기']])}
      </div>` : ''}
      <div class="opts auto-opts ${S.auto ? 'on' : 'off'}">
        <button class="auto-lbl" data-tog="auto" title="정답 공개·순위 뒤 저절로 다음 문제로">${icon('player-skip-forward')}<span>자동 진행<small>${S.auto ? `정답 공개 ${S.autoSec}초 뒤 다음` : '선생님이 다음을 눌러요'}</small></span><span class="tog ${S.auto ? 'on' : ''}" role="switch"></span></button>
        ${seg('autoSec', [[3, '3초'], [6, '6초'], [10, '10초']])}
      </div>`;
  }

  /* ---------------- 오른쪽: 3 누구와 ---------------- */
  function renderCls() {
    const box = $('#sCls', root);
    const pwOld = $('#sTpw', root), pwVal = pwOld?.value || '', pwFocus = document.activeElement === pwOld;
    const pz = (k, label) => `<div class="pz stepper" data-k="prizes.${k}" data-min="0" data-max="500" data-st="${k === 'join' ? 1 : 5}">
        <span class="k">${label}</span><span class="v">${icon('point')}<b class="num">${S.prizes[k]}</b>P</span>
        <span class="pzb"><button data-step="-1" aria-label="줄이기">${icon('minus', '', 2.6)}</button><button data-step="1" aria-label="늘리기">${icon('plus', '', 2.6)}</button></span></div>`;
    if (!tToken) {
      box.innerHTML = `
        <div class="sh"><span class="no display">3</span><h3>누구와</h3><span class="r">반 · 썸어스 포인트</span></div>
        <p class="note">선생님 로그인을 하면 <b>반 명단(번호 + 비밀번호)</b>으로 들어오고, 등수와 <b>썸어스 포인트</b>가 자동으로 쌓여요.</p>
        <div class="login"><input type="password" id="sTpw" placeholder="선생님 비밀번호" autocomplete="current-password"><button class="btn sm dark" data-act="tLogin">${icon('key')}로그인</button></div>`;
      const pw = $('#sTpw', root);
      if (pwVal) pw.value = pwVal;
      if (pwFocus) pw.focus();
      return;
    }
    const cnt = id => students.filter(s => s.classId === id).length;
    box.innerHTML = `
      <div class="sh"><span class="no display">3</span><h3>누구와</h3><span class="r">명단 반은 번호로 들어와요</span></div>
      <div class="chips">
        ${classes.map(c => `<button class="chip cc ${S.classId === c.id ? 'on' : ''}" data-cls="${esc(c.id)}">${esc(c.name)}${students.length ? ` <small>${cnt(c.id)}명</small>` : ''}</button>`).join('')}
        <button class="chip cc ghost ${S.classId ? '' : 'on'}" data-cls="">명단 없이</button>
      </div>
      ${S.classId ? `<div class="prize">${pz('first', '1등')}${pz('second', '2등')}${pz('third', '3등')}${pz('join', '참가')}</div>
        <p class="note small">${S.mode === 'team' && S.style === 'classic' ? '팀전은 <b>팀 등수</b>대로 팀원 모두에게 줘요. ' : ''}참가 포인트는 1문제 이상 답한 학생만 받아요.</p>`
      : '<p class="note small">명단 없이 하면 아무나 이름을 써서 들어오고, 기록·포인트는 남지 않아요.</p>'}`;
  }

  /* ---------------- 더보기 (자주 안 쓰는 설정) ---------------- */
  function renderMore() {
    const nTriv = triviaSel.size;
    const tPerCat = triviaCats.map(c => ({ ...c, on: trivia.filter(t => t.cat === c.id && triviaSel.has(t.id)).length }));
    const bell = S.style === 'bell', race = S.style === 'race', boss = S.style === 'boss', noBoard = bell || race || boss;
    const parts = [`문제당 ${S.time.mc}초`, bell ? '골든벨: 상식·중간 순위 없음' : S.triviaOn && nTriv ? `상식 ${S.triviaEvery}문제마다` : '상식 끔', ...(noBoard ? (race ? ['카트: 중간 순위 없음'] : boss ? ['보스전: 중간 순위 없음'] : []) : [S.boardEvery ? `순위 ${S.boardEvery}문제마다` : '중간 순위 안 봄']), `발음 ${S.speak !== false ? '켬' : '끔'}`];
    $('#sMoreBtn', root).innerHTML = `${icon('adjustments-horizontal')}더보기<span class="dim">${parts.join(' · ')}</span>${icon('chevron-down', 'ch')}`;
    $('#sMoreBtn', root).classList.toggle('open', moreOpen);
    const panel = $('#sMore', root);
    panel.hidden = !moreOpen;
    if (!moreOpen) return;
    panel.innerHTML = `
      <div class="mh"><h3>${icon('adjustments-horizontal')}더보기</h3><button class="btn xs ghost" data-act="more">${icon('x')}닫기</button></div>
      <div class="mgrid">
        <div class="opt"><label>단어 문제 순서</label>${seg('order', [['random', '랜덤', 'arrows-shuffle'], ['sequential', '번호순', 'list-numbers']])}</div>
        <div class="opt ${noBoard ? 'bell-off' : ''}"><label>${icon('chart-bar')}중간 순위${bell ? ' <small>골든벨은 안 봐요</small>' : race ? ' <small>카트는 트랙이 순위판이에요</small>' : boss ? ' <small>보스전은 반 전체가 한 팀이에요</small>' : ''}</label>${step('boardEvery', { min: 0, max: 20, suf: '문제마다', zero: '안 보기' })}</div>
      </div>
      <div class="msec">
        <div class="ml">${icon('clock')}제한 시간</div>
        <div class="mgrid four">
          <div class="opt"><label>4지선다</label>${step('time.mc', { min: 5, max: 60, st: 5, suf: '초' })}</div>
          <div class="opt"><label>쓰기</label>${step('time.type', { min: 10, max: 90, st: 5, suf: '초' })}</div>
          <div class="opt"><label>상식</label>${step('time.trivia', { min: 5, max: 60, st: 5, suf: '초' })}</div>
          <div class="opt"><label>문법·지문</label>${step('time.grammar', { min: 10, max: 60, st: 5, suf: '초' })}</div>
        </div>
      </div>
      <div class="msec t-quiz ${S.triviaOn && !bell ? '' : 'off'} ${bell ? 'bell-off' : ''}">
        <div class="ml">${icon('bulb')}상식 퀴즈 ${bell ? '<small>골든벨에서는 안 나와요</small>' : ''}<span class="r">${tog('triviaOn')}</span></div>
        <div class="mgrid">
          <div class="opt dim-off"><label>몇 문제마다 1문제?</label>${step('triviaEvery', { min: 2, max: 20, suf: '문제마다' })}</div>
          <div class="opt dim-off"><label>고른 상식 문제</label><button class="btn sm wide" data-act="triviaPick">${icon('list-check')}${nTriv}문제 고르기</button></div>
        </div>
        <div class="tcat-mini dim-off">${tPerCat.filter(c => c.on).map(c => `<span>${esc(c.name)} ${c.on}</span>`).join('') || '<span class="muted">고른 상식 문제가 없어요</span>'}</div>
      </div>
      <div class="msec">
        <div class="ml">${icon('language')}단어 발음 <small>정답 공개 뒤 영어 단어를 읽어 줘요</small><span class="r">${tog('speak')}</span></div>
        <div class="ml ${noBoard ? 'bell-off' : ''}">${icon('flag')}마지막 문제 2배 <small>${bell ? '골든벨은 점수 대신 목숨으로 겨뤄요' : race ? '카트는 거리로 겨뤄요 (2배 없음)' : boss ? '보스전은 다 같이 공격해요 (2배 없음)' : 'FINAL 소개 + 점수 2배'}</small><span class="r">${tog('finalBoost')}</span></div>
        <div class="ml">${icon('pencil')}영어 쓰기 오타 봐주기 <small>5글자 이상 단어에서 1글자 틀려도 정답 (advise↔advice 도 통과돼요)</small><span class="r">${tog('typo')}</span></div>
      </div>
      <div class="msec keys">
        <div class="ml">${icon('keyboard')}단축키 <small>게임 화면에서</small></div>
        <div class="keys-grid"><span><kbd>Space</kbd><kbd>→</kbd>다음</span><span><kbd>P</kbd>일시정지 / 계속</span><span><kbd>S</kbd>바로 마감</span><span><kbd>A</kbd>자동 진행 켜기·끄기</span><span><kbd>R</kbd>발음 다시 듣기</span><span><kbd>M</kbd>소리</span><span><kbd>F</kbd>전체화면</span><span><kbd>Esc</kbd>창 닫기</span></div>
      </div>`;
  }

  /* ---------------- 게임 방식: 기본 ↔ 골든벨 ---------------- */
  // 골든벨로 바꾸면 추천 유형(객관식 + 뜻 쓰기 + 철자)을 켜 두고, 기본으로 돌아오면 전에 고른 유형을 되살린다 (선생님이 언제든 바꿀 수 있음)
  function setStyle(v) {
    const to = styleOf(v);
    if (S.style === to) return;
    if (to === 'race' || to === 'boss') {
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

  /* ---------------- 단어 문제 유형 ---------------- */
  function renderKinds() {
    $('#sKinds', root).innerHTML = KINDS.map(k => `
      <button class="kind ${S.kinds.includes(k.id) ? 'on' : ''}" data-kind="${k.id}" title="${esc(k.ex)}">
        ${icon(k.icon)}<b>${k.title.replace(/\s*→\s*/g, ` ${icon('arrow-right', 'arr', 2.6)} `)}</b><small>${k.sub}</small></button>`).join('');
    const kh = $('#sKindsHint', root);
    if (kh) kh.innerHTML = S.style === 'bell' ? `${icon('bell')}골든벨: 객관식 → 뜻 쓰기 → 철자 순서` : '2개 이상 고르면 섞여요';
    kh?.classList.toggle('bell', S.style === 'bell');
  }

  /* ---------------- 위: 단계 표시 ---------------- */
  function renderSteps() {
    const c = info();
    const cn = className();
    const st = [
      { n: 1, t: '범위 고르기', sub: '무엇을', done: c.nw + c.gN + c.pN > 0 },
      { n: 2, t: '게임 구성', sub: c.total ? `${c.total}문제` : '어떻게', done: c.total > 0 },
      { n: 3, t: '반·포인트', sub: cn || '명단 없이', done: !!cn },
    ];
    $('#sSteps', root).innerHTML = st.map((s, i) => `${i ? '<span class="joint"></span>' : ''}
      <button class="step ${curStep === s.n ? 'on' : ''} ${s.done ? 'done' : ''}" data-goto="${s.n}"><b class="display">${s.done && curStep !== s.n ? icon('check', '', 3) : s.n}</b><span class="tx">${s.t}<span class="sub">${esc(s.sub)}</span></span></button>`).join('');
  }
  function setStep(n, jump) {
    if (curStep !== n) { curStep = n; renderSteps(); }
    if (!jump) return;
    const card = $(`[data-stage="${n}"]`, root);
    if (!card) return;
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    card.classList.remove('pulse'); void card.offsetWidth; card.classList.add('pulse');
  }

  /* ---------------- 다시 그리기 ---------------- */
  function renderOpts() {
    if (!book) return;
    renderSum(); renderCls(); renderMore(); renderKinds(); renderTabs(); renderEaten();
    renderSummary();
  }
  function renderSummary() {
    if (!book) return;
    const c = info();
    const head = $('#sSumHead', root);
    if (head) head.innerHTML = `<b class="display num">${c.total + c.t}</b>문제 · 약 <b class="display num">${c.mins}</b>분`;
    const bar = $('#sBar', root);
    if (bar) {
      const segs = [['word', c.w], ['gram', c.g], ['pass', c.p], ['quiz', c.t]].filter(x => x[1] > 0);
      const sum = segs.reduce((a, x) => a + x[1], 0);
      bar.innerHTML = segs.length ? segs.map(([a, n]) => `<i class="t-${a}" style="flex:${n}" title="${n}"></i>`).join('') : '<span class="empty">아직 고른 문제가 없어요</span>';
      bar.classList.toggle('none', !sum);
    }
    const ready = c.total > 0;
    const go = $('[data-act="lobby"]', root);
    go.disabled = !ready;
    go.innerHTML = ready ? `대기실 열기${icon('arrow-right')}` : `${icon('alert-triangle')}<span class="go-warn">단어·문법·지문 중 하나 이상 골라 주세요</span>`;
    renderSteps();
  }

  /* ---------------- 왼쪽 탭: 단어 / 문법 / 지문 ---------------- */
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
    const on = isG ? S.gOn : S.pOn;
    const empty = isG ? '문법 자료가 없어요' : (tToken ? '지문 자료가 없어요' : `오른쪽 <b>3 누구와</b>에서 선생님 로그인을 하면 지문이 보여요`);
    return `
      <div class="sec">
        <div class="sl">${isG ? '문법 파트' : '지문'}<span class="r"><b class="num">${n}</b>문제 고름${on || !n ? '' : ' · <em>이번 게임에서 꺼져 있어요</em>'}</span></div>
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

  /* ---------------- 지난번 까먹구름이 먹은 단어 (보스전 → 다음 시간 복습) ---------------- */
  const eatenList = () => { const v = lsGet(EATEN_KEY(className()), null); return Array.isArray(v) ? v.filter(e => e && e.word) : []; };
  function saveEaten(list) {
    const clean = (Array.isArray(list) ? list : []).filter(e => e && e.word).slice(0, 60).map(e => ({ id: e.id || null, word: String(e.word), meaning: String(e.meaning || '') }));
    try { if (clean.length) localStorage.setItem(EATEN_KEY(className()), JSON.stringify(clean)); else localStorage.removeItem(EATEN_KEY(className())); } catch { /* 저장 못 해도 게임은 그대로 */ }
    renderEaten();
  }
  function renderEaten() {
    const box = $('#sEaten', root);
    if (!box) return;
    const list = eatenList();
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ''; return; }
    const shown = list.slice(0, 5);
    box.innerHTML = `<span class="ec-ic">${bossSvg('munch', { letters: false })}</span>
      <div class="ec-t"><b>지난번 까먹구름이 먹은 단어 <em>${list.length}</em>개 — 먼저 복습할까요?</b>
        <span class="ec-w">${shown.map(e => `<i title="${esc(e.meaning)}">${esc(e.word)}</i>`).join('')}${list.length > shown.length ? `<small>외 ${list.length - shown.length}개</small>` : ''}</span></div>
      <button class="btn xs" data-act="eatenAdd" title="지금 고른 단어에 더하기">${icon('plus')}더하기</button>
      <button class="btn xs pink" data-act="eatenOnly" title="이 단어들만 고르기">이것만</button>
      <button class="ec-x" data-act="eatenX" title="닫기 (목록 지우기)" aria-label="닫기">${icon('x', '', 2.6)}</button>`;
  }
  // 먹은 단어를 범위에 넣기: 단어 id(교재:번호)로 찾고, 없으면 철자로 찾는다. only = 이 단어들만
  function pickEaten(only) {
    const list = eatenList();
    if (!list.length || !book) return;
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
    if (!hits.size) { onToast?.('교재에서 그 단어들을 찾지 못했어요'); return; }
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
    if (only) { S.randomOn = false; $('.gfoot .tog', root)?.classList.remove('on'); }
    renderBooks(); syncSel(); renderLeft();
    onToast?.(only ? `복습 단어 ${list.length - miss}개만 골랐어요` : `복습 단어 ${n}개를 더했어요`);
    if (miss) setTimeout(() => onToast?.(`${miss}개는 교재에서 찾지 못했어요`), 400);
  }

  /* ---------------- 저장한 세트 ---------------- */
  let sets = [];
  const localSets = () => (lsGet('wr.sets', []) || []).filter(s => s && s.id && s.config).map(s => ({ ...s, _local: true }));
  async function loadSets() {
    let server = [];
    if (tToken) {
      try {
        const r = await fetch('/api/teacher/sets', { headers: authH(), cache: 'no-store' });
        if (r.ok) { const j = await r.json(); if (Array.isArray(j.sets)) server = j.sets.filter(s => s && s.id); }
      } catch { /* 없으면 이 컴퓨터 저장만 */ }
    }
    sets = [...server, ...localSets()].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    renderSets();
  }
  async function storeSet(name, config) {
    if (tToken) {
      try {
        // 같은 이름이 서버에 있으면 그 세트를 덮어쓴다 (id 를 보내면 덮어씀)
        const same = sets.find(s => !s._local && s.name === name);
        const r = await fetch('/api/teacher/sets', { method: 'POST', headers: { ...authH(), 'content-type': 'application/json' }, body: JSON.stringify(same ? { id: same.id, name, config } : { name, config }) });
        if (r.ok) { await loadSets(); return 'server'; }
        if (r.status === 400) { const j = await r.json().catch(() => ({})); onToast?.(j.error || '세트가 너무 많아요. 안 쓰는 세트를 지워 주세요'); return null; }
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
      } catch { onToast?.('세트를 지우지 못했어요'); return; }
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
    else if (sm.mode === 'team') a.push(`${sm.team || 2}팀`);
    return a.join(' · ') || '빈 구성';
  };
  function renderSets() {
    const box = $('#sSets', root);
    box.innerHTML = `
      <div class="lbl">${icon('bookmarks')}저장한 세트</div>
      <div class="set-list">${sets.length ? sets.map(s => {
        const sm = s.config?.summary || {};
        const pips = [['word', sm.w], ['gram', sm.g], ['pass', sm.p], ['quiz', sm.t]].filter(x => x[1]).map(([a]) => `<i class="pip t-${a}"></i>`).join('');
        return `<div class="card set" data-sload="${esc(s.id)}" title="불러오기${s._local ? ' (이 컴퓨터에 저장됨)' : ''}">
          <div class="st"><div class="tt">${esc(s.name)}</div><div class="mm">${esc(setMeta(sm))}${sm.cls ? ` · ${esc(sm.cls)}` : ''}</div></div>
          <div class="pips">${pips}</div>${icon('chevron-right', 'go')}
          <button class="del" data-sdel="${esc(s.id)}" title="세트 지우기" aria-label="세트 지우기">${icon('x', '', 2.6)}</button></div>`;
      }).join('') : '<div class="sets-empty">자주 쓰는 구성을 저장해 두면 한 번에 불러올 수 있어요</div>'}</div>
      <button class="addset" data-act="saveSet">${icon('plus')}지금 구성 저장</button>`;
  }
  function snapshot() {
    const { fold, leftTab, ...rest } = S;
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
    if (book) lsSet('wr.sel.' + book.id, [...sel]);
    book = null;
    const keep = { fold: S.fold, leftTab: S.leftTab };
    const time = { ...S.time, ...(snap.time || {}) };
    for (const k of Object.keys(S)) delete S[k];
    Object.assign(S, structuredClone(DEFAULTS), snap, { time, prizes: { ...DEFAULTS.prizes, ...(snap.prizes || {}) } }, keep);
    S.books = (Array.isArray(S.books) ? S.books : []).filter(id => books.some(b => b.id === id));
    if (!books.some(b => b.id === S.bookId)) S.bookId = S.books[0] || books[0]?.id || '';
    if (!S.books.length && S.bookId) S.books = [S.bookId];
    S.kinds = (S.kinds || []).filter(k => KINDS.some(x => x.id === k)); if (!S.kinds.length) S.kinds = ['mc_en_ko'];
    S.gParts = (S.gParts || []).filter(id => gParts.some(pt => pt.id === id));
    if (packsLoaded) S.pParts = (S.pParts || []).filter(k => pParts().some(pt => pt.key === k));
    if (S.classId && tToken && classes.length && !classes.some(x => x.id === S.classId)) S.classId = '';
    for (const [bid, ns] of Object.entries(c.sel || {})) if (Array.isArray(ns)) lsSet('wr.sel.' + bid, ns);
    if (Array.isArray(c.trivia)) triviaSel = new Set(c.trivia.filter(id => triviaById.has(id)));
    else if (c.trivia === null) triviaSel = new Set(trivia.map(t => t.id));
    lsSet('wr.sample.mix', Array.isArray(c.sample) ? c.sample : null);
    $('#sRandN', root).value = S.randomN;
    $('.gfoot .tog', root).classList.toggle('on', !!S.randomOn);
    selectBook(S.bookId);
    renderLeft(); renderOpts(); changed();
    onToast?.(`‘${s.name}’ 세트를 불러왔어요`);
  }
  const sv = $('#sSave', root);
  function openSave() {
    const c = info();
    const guess = [c.className, setMeta({ w: c.w, g: c.g, p: c.p, style: c.style, lives: S.lives })].filter(Boolean).join(' ').slice(0, 30);
    sv.hidden = false;
    sv.innerHTML = `
      <div class="card save-box">
        <h2>${icon('device-floppy')}지금 구성 저장</h2>
        <p>${esc(setMeta({ w: c.w, g: c.g, p: c.p, t: c.t, mix: S.mixOrder, mode: c.mode, team: S.teamCount, style: c.style, lives: S.lives }))}${c.className ? ` · ${esc(c.className)}` : ''}</p>
        <input id="svName" maxlength="30" placeholder="세트 이름 (예: 기말 대비 단어)" value="${esc(guess)}">
        ${tToken ? '' : '<small class="muted">선생님 로그인 전에는 이 컴퓨터에만 저장돼요</small>'}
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
    onToast?.(where === 'server' ? `‘${name}’ 세트를 저장했어요` : `‘${name}’ 세트를 이 컴퓨터에 저장했어요`);
  });

  /* ---------------- 클릭 처리 ---------------- */
  root.addEventListener('pointerdown', e => { const c = e.target.closest("[data-stage]"); if (c && root.contains(c)) setStep(+c.dataset.stage); });
  root.addEventListener('click', async e => {
    const t = e.target.closest('[data-book],[data-chip],[data-act],[data-set],[data-step],[data-tog],[data-kind],[data-cls],[data-gpart],[data-gtype],[data-ppart],[data-ptype],[data-ltab],[data-mix],[data-goto],[data-sload],[data-sdel]');
    if (!t || !root.contains(t) || t.disabled) return;
    if (t.closest('#sTrivia') || t.closest('#sSave')) return;
    if (t.dataset.goto) { setStep(+t.dataset.goto, true); return; }
    if (t.dataset.sdel) {
      e.stopPropagation();
      const s = sets.find(x => x.id === t.dataset.sdel);
      if (!s) return;
      const ok = await modal({ title: `${icon('trash')} 세트 지우기`, body: `‘${esc(s.name)}’ 세트를 지울까요?`, buttons: [{ label: '지우기', value: true, cls: 'danger' }, { label: '취소', value: false, cls: 'ghost' }] });
      if (ok) removeSet(s);
      return;
    }
    if (t.dataset.sload) { const s = sets.find(x => x.id === t.dataset.sload); if (s) applySet(s); return; }
    if (t.dataset.cls != null) { S.classId = t.dataset.cls; renderOpts(); changed(); return; }
    const toggleIn = (arr, id) => (arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
    const after = () => { renderLeft(); renderOpts(); changed(); };
    if (t.dataset.ltab) { S.leftTab = t.dataset.ltab; renderLeft(); persist(); setStep(1); return; }
    if (t.dataset.mix) { const k = t.dataset.mix; S[k] = !S[k]; if (k === 'gOn' && S.gOn && !S.gParts.length) S.leftTab = 'grammar'; if (k === 'pOn' && S.pOn && !S.pParts.length) S.leftTab = 'passage'; if (k === 'useWords' && S.useWords) S.leftTab = 'words'; after(); return; }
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
        sample = null; renderBooks(); syncSel(); renderOpts(); changed(); return;
      }
      selectBook(t.dataset.book); return;
    }
    if (t.dataset.chip != null) {
      const g = chipGroups()[+t.dataset.chip];
      setRange(g.ns, !g.ns.every(n => sel.has(n)));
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
      let v = getPath(S, k) + st * +t.dataset.step;
      if (k === 'count' || k === 'gCount' || k === 'pCount') { const cur = getPath(S, k); v = +t.dataset.step > 0 ? (cur < 5 ? cur + 1 : Math.floor(cur / 5) * 5 + 5) : (cur <= 5 ? cur - 1 : Math.ceil(cur / 5) * 5 - 5); }
      if (k === 'boardEvery' && v > 0 && v < 2) v = +t.dataset.step > 0 ? 2 : 0;
      setPath(S, k, clamp(v, min, max)); renderOpts(); changed(); return;
    }
    const act = t.dataset.act;
    const fromTo = () => {
      let a = +$('#sFrom', root).value || 1, b = +$('#sTo', root).value || a;
      if (a > b) [a, b] = [b, a];
      return book.words.filter(w => w.n >= a && w.n <= b).map(w => w.n);
    };
    if (act === 'addRange') { setRange(fromTo(), true); syncSel(); }
    else if (act === 'onlyRange') { sel.clear(); setRange(fromTo(), true); syncSel(); }
    else if (act === 'all') { setRange(book.words.map(w => w.n), true); syncSel(); }
    else if (act === 'none') { sel.clear(); sample = null; syncSel(); }
    else if (act === 'randomOn') { S.randomOn = !S.randomOn; t.classList.toggle('on', S.randomOn); sample = null; syncSel(); }
    else if (act === 'reroll') { sample = null; usableWords(); renderOpts(); changed(); t.animate([{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], 300); }
    else if (act === 'triviaPick') openTrivia();
    else if (act === 'eatenAdd') pickEaten(false);
    else if (act === 'eatenOnly') pickEaten(true);
    else if (act === 'eatenX') { try { localStorage.removeItem(EATEN_KEY(className())); } catch { /* */ } renderEaten(); }
    else if (act === 'more') { moreOpen = !moreOpen; renderMore(); }
    else if (act === 'saveSet') openSave();
    else if (act === 'lobby') { emit.flush(); onGoLobby?.(); }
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
  $('#sRandN', root).addEventListener('input', e => { S.randomN = clamp(+e.target.value || 1, 1, 999); sample = null; if (S.randomOn) syncSel(); else changed(); });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'sTpw') $('[data-act="tLogin"]', root)?.click(); });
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
    const words = usableWords();
    const toW = w => ({ id: `${w._b}:${w.n}`, word: w.word, meaning: w.meaning, pos: w.pos || '', pic: w.pic || '' });
    const bell = S.style === 'bell', race = S.style === 'race', boss = S.style === 'boss', solo1 = bell || race || boss;
    const triv = S.triviaOn && !bell ? trivia.filter(t => triviaSel.has(t.id)).map(t => ({ id: t.id, q: t.q, choices: t.choices, answer: t.answer, pic: t.pic || '' })) : [];
    return {
      style: styleOf(S.style), lives: [1, 2, 3].includes(+S.lives) ? +S.lives : 2,
      mode: solo1 ? 'solo' : S.mode, teamCount: S.teamCount, teamPick: S.teamPick,
      kinds: [...S.kinds], order: S.order,
      count: S.useWords ? Math.max(1, Math.min(S.count, words.length || 1)) : 0,
      time: { ...S.time },
      words: S.useWords ? words.map(toW) : [],
      pool: incBooks().flatMap(b => b.words.map(w => ({ id: `${b.id}:${w.n}`, word: w.word, meaning: w.meaning, pos: w.pos || '' }))),
      trivia: triv,
      triviaEvery: S.triviaOn && triv.length ? S.triviaEvery : 0,
      boardEvery: solo1 ? 0 : S.boardEvery, auto: !!S.auto, autoSec: [3, 6, 10].includes(+S.autoSec) ? +S.autoSec : 6, finalBoost: !solo1 && S.finalBoost !== false, typo: !!S.typo,
      grammar: [...(S.gOn ? grammarItems() : []), ...(S.pOn ? passageItems() : [])],
      grammarMode: 'counts', grammarCount: S.gOn ? S.gCount : 0, passageCount: S.pOn ? S.pCount : 0, mixOrder: S.mixOrder,
      academy: tToken && S.classId
        ? { classId: S.classId, className: classes.find(c => c.id === S.classId)?.name || '', title: incBooks().map(b => b.name.split(' · ')[0]).join(' + '), prizes: { ...S.prizes }, teacherToken: tToken }
        : { classId: '' },
    };
  }

  selectBook(S.bookId);
  renderLeft();
  renderSets();
  loadClasses();
  loadPacks();
  loadSets();

  return {
    buildConfig,
    flush: () => emit.flush(),
    get settings() { return S; },
    // 게임 중 바꾼 설정(자동 진행·발음)을 메뉴판에도 반영해 둔다 (다음 게임에 그대로)
    setOpt(k, v) { setPath(S, k, v); persist(); renderOpts(); },
    get bookName() { return incBooks().map(b => b.name.split(' · ')[0]).join(' + '); },
    get wordCount() { return usableWords().length; },
    get kindLabels() { return S.kinds.map(k => KINDS.find(x => x.id === k)?.title); },
    info,
    rosterOf,
    reloadRoster: () => loadClasses(),
    get className() { return className(); },
    saveEaten,
    teacherLost() { tToken = ''; setTeacherToken(''); renderOpts(); changed(); },
    get classMode() { return !!(tToken && S.classId); },
    isModalOpen: () => !tv.hidden || !sv.hidden || moreOpen,
    closeModal: () => { if (!sv.hidden) closeSave(); else if (!tv.hidden) closeTrivia(); else if (moreOpen) { moreOpen = false; renderMore(); } },
    setRoom(r) {
      room = { ...room, ...r };
      $('#sCode', root).textContent = room.code || '····';
      $('#sCount', root).textContent = room.count ?? 0;
      $('#sUrl', root).textContent = (room.joinUrl || '').replace(/^https?:\/\//, '');
    },
    setQr(svg) { $('#sQr', root).innerHTML = svg; },
  };
}
