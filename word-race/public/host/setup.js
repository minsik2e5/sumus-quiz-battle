// 선생님 설정 화면: 교재 · 범위 체크 · 문제 유형 · 상식 · 모드
import { $, $$, esc, el, debounce, clamp, lsGet, lsSet, shuffle, POS_NAME } from './util.js';

const KINDS = [
  { id: 'mc_en_ko', icon: '🔤', title: '영어 → 뜻', sub: '4지선다', ex: 'apple → ① 사과' },
  { id: 'mc_ko_en', icon: '💬', title: '뜻 → 영어', sub: '4지선다', ex: '사과 → ① apple' },
  { id: 'type_ko', icon: '✏️', title: '뜻 쓰기', sub: '폰에 한글로', ex: 'apple → 사과' },
  { id: 'type_en', icon: '⌨️', title: '영어 쓰기', sub: '폰에 영어로', ex: '사과 → a _ _ _ _' },
];

const DEFAULTS = {
  bookId: '', kinds: ['mc_en_ko', 'mc_ko_en'], order: 'random', count: 20,
  time: { mc: 15, type: 25, trivia: 15 }, triviaOn: true, triviaEvery: 5,
  boardEvery: 5, auto: false, mode: 'solo', teamCount: 2, teamPick: 'auto', randomOn: false, randomN: 20,
  classId: '', prizes: { first: 30, second: 20, third: 10, join: 5 },
  gMode: 'off', gParts: [], gTypes: ['choose', 'concept', 'error', 'blank', 'classify', 'ox'], gEvery: 3, gCount: 15,
  // 이번 게임 구성: 단어 / 문법 / 지문 켜기 + 문제 수 + 섞는 순서
  useWords: true, gOn: false, pOn: false, pCount: 10, pParts: [], pTypes: ['choose', 'ox', 'blank', 'concept'], mixOrder: 'mix', leftTab: 'words',
};
const PTYPES = [{ id: 'choose', name: '어법 선택' }, { id: 'ox', name: '내용 O/X' }, { id: 'blank', name: '어휘 빈칸' }, { id: 'concept', name: '동의어' }];
const GTYPES = [
  { id: 'choose', name: 'A 어법 선택' }, { id: 'concept', name: 'B 개념 퀴즈' }, { id: 'error', name: 'C 틀린 곳 찾기' },
  { id: 'blank', name: 'D 빈칸 4지선다' }, { id: 'classify', name: 'F 분류하기' }, { id: 'ox', name: 'O/X' }, { id: 'type', name: 'G 쓰기' },
];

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
  // 선생님 로그인 후 비공개 지문 묶음 받기 (지문 + 어휘 교재)
  async function loadPacks() {
    if (!tToken) { packs = []; return; }
    try {
      const r = await fetch('/api/teacher/packs', { headers: { authorization: 'Bearer ' + tToken }, cache: 'no-store' });
      if (!r.ok) return;
      packs = (await r.json()).packs || [];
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
  let tToken = teacherToken();
  const loadClasses = async () => {
    try { classes = (await (await fetch('/api/academy/classes', { cache: 'no-store' })).json()).classes || []; } catch { classes = []; }
    if (S.classId && !classes.some(c => c.id === S.classId)) S.classId = '';
    renderOpts(); changed();
  };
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
  <header class="setup-top">
    <div class="logo"><span class="logo-blob">🏁</span><div><b>말랑 워드 레이스</b><small>선생님 설정</small></div></div>
    <div class="join-pill" id="sJoin">
      <div class="join-qr" id="sQr"></div>
      <div class="join-txt"><small>폰으로 미리 들어와도 돼요!</small><b>방 코드 <em id="sCode">····</em></b><span id="sUrl"></span></div>
      <div class="join-count"><b id="sCount">0</b><small>명 입장</small></div>
    </div>
  </header>
  <div class="setup-main ${S.fold ? 'folded' : ''}">
    <div class="setup-left" id="sLeft" data-tab="${S.leftTab}">
      <div class="src-tabs" id="sTabs"></div>
      <div class="card gsrc-card" id="sGram" data-tab="grammar"></div>
      <div class="card gsrc-card" id="sPass" data-tab="passage"></div>
      <div class="card books-card" data-tab="words">
        <div class="card-h"><h3>📚 교재 고르기</h3></div>
        <div class="books" id="sBooks"></div>
      </div>
      <div class="card range-card" data-tab="words">
        <div class="card-h">
          <h3>🎯 범위 고르기</h3>
          <div class="sel-count" id="sSelCount"></div>
        </div>
        <div class="chips" id="sChips"></div>
        <div class="range-tools">
          <div class="fromto">
            <input type="number" id="sFrom" min="1" value="1"><span>번부터</span>
            <input type="number" id="sTo" min="1" value="50"><span>번까지</span>
            <button class="btn sm mint" data-act="addRange">＋ 추가</button>
            <button class="btn sm" data-act="onlyRange">이것만</button>
          </div>
          <div class="tools-r">
            <button class="btn sm" data-act="all">전체 선택</button>
            <button class="btn sm ghost" data-act="none">전체 해제</button>
          </div>
        </div>
        <div class="random-row">
          <label class="tog-line"><span class="tog ${S.randomOn ? 'on' : ''}" data-act="randomOn"><i></i></span>
            🎲 고른 단어 중 랜덤으로 <input type="number" id="sRandN" min="1" value="${S.randomN}"> 개만 쓰기</label>
          <button class="btn xs ghost" data-act="reroll" id="sReroll">다시 뽑기 🔄</button>
          <span class="hint">💡 Shift + 클릭으로 사이를 한 번에 골라요</span>
        </div>
        <div class="wgrid" id="sGrid"></div>
      </div>
    </div>
    <div class="setup-right card">
      <button class="opt-fold" data-act="fold" title="설정 접기/펼치기"><span class="f-open">⚙️<br>설<br>정<br><br>펼<br>치<br>기</span><span class="f-close">접기 ▶</span></button>
      <div class="opt-inner" id="sOpts"></div>
    </div>
  </div>
  <footer class="setup-bottom">
    <div class="summary" id="sSummary"></div>
    <button class="btn big primary" data-act="lobby">대기실로 가기 ▶</button>
  </footer>
  <div class="tv-modal" id="sTrivia" hidden></div>`;

  const grid = $('#sGrid', root);

  /* ---------------- 교재 ---------------- */
  function renderBooks() {
    $('#sBooks', root).innerHTML = books.map(b => `
      <button class="book ${b.id === S.bookId ? 'on' : ''} ${S.books.includes(b.id) ? 'inc' : ''}" data-book="${esc(b.id)}">
        <span class="book-inc" data-inc="${esc(b.id)}" title="이 교재를 문제에 넣기/빼기">${S.books.includes(b.id) ? '✓ ' + selOf(b).size + '개' : '＋ 합치기'}</span>
        <span class="book-lv">${esc(b.level || '')}</span>
        <b>${esc(b.name)}</b>
        <small>${b.words.length}단어${b.units ? ` · ${b.units.length}개 단원` : ''}</small>
      </button>`).join('');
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
  function renderGrid() {
    let html = '', curUnit = null;
    for (const w of book.words) {
      if (book.units && w.unit !== curUnit) {
        curUnit = w.unit;
        const cnt = book.words.filter(x => x.unit === curUnit).length;
        html += `<div class="wunit" data-unit="${esc(curUnit)}"><span class="ck"></span><b>${esc(curUnit)}</b><small>${cnt}개</small></div>`;
      }
      html += `<div class="wrow" data-n="${w.n}" title="${esc(w.word)} · ${esc(w.meaning)}"><span class="ck"></span><i>${w.n}</i><b>${esc(w.word)}</b>${w.pos ? `<em>${esc(w.pos)}</em>` : ''}<span class="mn">${esc(w.meaning)}</span></div>`;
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
    $('#sChips', root).innerHTML = gs.map((g, i) => `<button class="chip" data-chip="${i}">${esc(g.label)}<small>${g.ns.length}</small></button>`).join('');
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
    $$('.chip', root).forEach((c, i) => {
      const k = gs[i].ns.filter(n => sel.has(n)).length;
      c.classList.toggle('on', k === gs[i].ns.length);
      c.classList.toggle('part', k > 0 && k < gs[i].ns.length);
    });
    const badge = $(`.book.on .book-inc`, root);
    if (badge && S.books.includes(book.id)) badge.textContent = '✓ ' + sel.size + '개';
    $('#sSelCount', root).innerHTML = `<b>${sel.size}</b>개 선택 <small>/ ${book.words.length}</small>`;
    if ($('#sTabs', root)) { const tw = $('[data-ltab="words"] small', root); if (tw) tw.textContent = usableWords().length + '개'; }
    $('#sReroll', root).hidden = !S.randomOn;
    renderOpts();
    changed();
  }

  function setRange(ns, on) { ns.forEach(n => on ? sel.add(n) : sel.delete(n)); sample = null; }

  grid.addEventListener('click', e => {
    const row = e.target.closest('.wrow, .wunit');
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

  /* ---------------- 옵션 패널 ---------------- */
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${getPath(S, k) === v ? 'on' : ''}" data-set="${k}" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
  const step = (k, { min, max, st = 1, suf = '', zero = '' }) => {
    const v = getPath(S, k);
    return `<div class="stepper" data-k="${k}" data-min="${min}" data-max="${max}" data-st="${st}">
      <button data-step="-1">−</button><b>${v === 0 && zero ? zero : v + suf}</b><button data-step="1">＋</button></div>`;
  };
  const tog = k => `<span class="tog ${getPath(S, k) ? 'on' : ''}" data-tog="${k}"><i></i></span>`;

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

  function renderOpts() {
    if (!book) return;
    const nWords = usableWords().length;
    const nTriv = triviaSel.size;
    const tPerCat = triviaCats.map(c => ({ ...c, all: trivia.filter(t => t.cat === c.id).length, on: trivia.filter(t => t.cat === c.id && triviaSel.has(t.id)).length }));
    const pz = S.prizes;
    const acad = !tToken ? `
        <p class="acad-note">선생님 로그인을 하면 <b>반 명단(번호 + 비밀번호)</b>으로 들어오고, 등수와 <b>썸어스 포인트</b>가 자동으로 쌓여요.</p>
        <div class="acad-login"><input type="password" id="sTpw" placeholder="선생님 비밀번호" autocomplete="current-password"><button class="btn sm primary" data-act="tLogin">🔑 로그인</button></div>`
      : `
        <div class="opt"><label>반 <small>(명단 반이면 학생은 번호로 로그인)</small></label>
          <div class="seg wrap">${[['', '🙋 명단 없이'], ...classes.map(c => [c.id, '🏫 ' + c.name])].map(([v, l]) => `<button class="${S.classId === v ? 'on' : ''}" data-cls="${esc(v)}">${esc(l)}</button>`).join('')}</div>
        </div>
        ${S.classId ? `<div class="opt-grid four">
          <div class="opt"><label>🥇 1등</label>${step('prizes.first', { min: 0, max: 500, st: 5, suf: 'P' })}</div>
          <div class="opt"><label>🥈 2등</label>${step('prizes.second', { min: 0, max: 500, st: 5, suf: 'P' })}</div>
          <div class="opt"><label>🥉 3등</label>${step('prizes.third', { min: 0, max: 500, st: 5, suf: 'P' })}</div>
          <div class="opt"><label>🙌 참가</label>${step('prizes.join', { min: 0, max: 500, st: 1, suf: 'P' })}</div>
        </div><p class="acad-note small">${S.mode === 'team' ? '팀전은 <b>팀 등수</b>대로 팀원 모두에게 줘요. ' : ''}참가 포인트는 1문제 이상 답한 학생만 받아요. 게임이 끝나면 자동으로 쌓여요.</p>` : '<p class="acad-note small">명단 없이 하면 아무나 이름을 써서 들어오고, 기록·포인트는 남지 않아요.</p>'}`;
    const gN = grammarItems().length;
    const pN = passageItems().length;
    const nwAll = usableWords().length;
    const row = (key, on, icon, name, have, cnt, stepKey, hint) => `
      <div class="mix-row ${on ? 'on' : ''}">
        <span class="tog ${on ? 'on' : ''}" data-mix="${key}"><i></i></span>
        <b>${icon} ${name}</b><small>${hint}</small>
        ${on ? step(stepKey, { min: 1, max: 200, st: 5, suf: '문제' }) : '<span class="muted">안 넣음</span>'}
      </div>`;
    const gram = `
      <div class="opt-sec mix-sec">
        <div class="opt-h"><h3>🎮 이번 게임 구성</h3>${seg('mixOrder', [['mix', '🔀 섞기'], ['block', '➡️ 차례로']])}</div>
        ${row('useWords', S.useWords, '📚', '단어', nwAll, S.count, 'count', `고른 단어 ${nwAll}개`)}
        ${row('gOn', S.gOn, '✏️', '문법', gN, S.gCount, 'gCount', gParts.length ? `고른 문제 ${gN}개` : '문법 자료 없음')}
        ${row('pOn', S.pOn, '📖', '지문', pN, S.pCount, 'pCount', packs.length ? `고른 문제 ${pN}개` : (tToken ? '지문 자료 없음' : '🔑 선생님 로그인하면 보여요'))}
      </div>`;
    $('#sOpts', root).innerHTML = `
      ${gram}
      <div class="opt-sec acad-sec">
        <div class="opt-h"><h3>🪙 반 · 썸어스 포인트</h3><a class="acad-link" href="/teacher" target="_blank" rel="noopener">명단 관리 ↗</a></div>
        ${acad}
      </div>
      <div class="opt-sec">
        <div class="opt-h"><h3>📝 문제 유형</h3><small>2개 이상 고르면 랜덤으로 섞여요</small></div>
        <div class="kinds">${KINDS.map(k => `
          <button class="kind ${S.kinds.includes(k.id) ? 'on' : ''}" data-kind="${k.id}">
            <span class="kind-ck"></span><span class="kind-ic">${k.icon}</span>
            <b>${k.title}</b><small>${k.sub}</small><em>${esc(k.ex)}</em>
          </button>`).join('')}</div>
      </div>
      <div class="opt-grid">
        <div class="opt"><label>문제 순서</label>${seg('order', [['random', '🔀 랜덤'], ['sequential', '🔢 번호순']])}</div>
        <div class="opt"><label>문법·지문 제한 시간</label>${step('time.grammar', { min: 10, max: 60, st: 5, suf: '초' })}</div>
      </div>
      <div class="opt-sec">
        <div class="opt-h"><h3>⏱️ 제한 시간</h3></div>
        <div class="opt-grid three">
          <div class="opt"><label>4지선다</label>${step('time.mc', { min: 5, max: 60, st: 5, suf: '초' })}</div>
          <div class="opt"><label>쓰기</label>${step('time.type', { min: 10, max: 90, st: 5, suf: '초' })}</div>
          <div class="opt"><label>상식</label>${step('time.trivia', { min: 5, max: 60, st: 5, suf: '초' })}</div>
        </div>
      </div>
      <div class="opt-sec trivia-sec ${S.triviaOn ? '' : 'off'}">
        <div class="opt-h"><h3>🌈 상식 퀴즈</h3>${tog('triviaOn')}</div>
        <div class="opt-grid">
          <div class="opt"><label>단어 몇 문제마다 1문제?</label>${step('triviaEvery', { min: 2, max: 20, suf: '문제마다' })}</div>
          <div class="opt"><label>고른 상식 문제</label><button class="btn sm sky wide" data-act="triviaPick">🗂️ ${nTriv}문제 고르기</button></div>
        </div>
        <div class="tcat-mini">${tPerCat.filter(c => c.on).map(c => `<span>${esc(c.name)} ${c.on}</span>`).join('') || '<span class="muted">고른 상식 문제가 없어요</span>'}</div>
      </div>
      <div class="opt-sec">
        <div class="opt-h"><h3>👥 모드</h3></div>
        <div class="opt-grid">
          <div class="opt"><label>대결 방식</label>${seg('mode', [['solo', '🙋 개인전'], ['team', '🤝 팀전']])}</div>
          ${S.mode === 'team' ? `<div class="opt"><label>팀 수</label>${seg('teamCount', [[2, '2팀'], [3, '3팀'], [4, '4팀']])}</div>` : '<div class="opt"></div>'}
        </div>
        ${S.mode === 'team' ? `<div class="opt-grid"><div class="opt"><label>팀 정하기</label>${seg('teamPick', [['auto', '⚖️ 자동'], ['choose', '👆 학생이 고르기']])}</div><div class="opt"></div></div>` : ''}
      </div>
      <div class="opt-sec">
        <div class="opt-grid">
          <div class="opt"><label>📊 중간 순위</label>${step('boardEvery', { min: 0, max: 20, suf: '문제마다', zero: '안 보기' })}</div>
          <div class="opt"><label>⏩ 자동 진행 <small>(정답 6초 후)</small></label><div class="tog-wrap">${tog('auto')}<span>${S.auto ? '켜짐' : '꺼짐'}</span></div></div>
        </div>
      </div>`;
  }

  /* ---------------- 요약 ---------------- */
  function composition() {
    const nw = S.useWords ? usableWords().length : 0;
    const gN = S.gOn ? grammarItems().length : 0;
    const pN = S.pOn ? passageItems().length : 0;
    return { nw, gN, pN, w: Math.min(S.count, nw), g: Math.min(S.gCount, gN), p: Math.min(S.pCount, pN) };
  }
  function renderSummary() {
    if (!book) return;
    const c = composition();
    const total = c.w + c.g + c.p;
    const nTriv = S.triviaOn && triviaSel.size ? Math.min(triviaSel.size, Math.floor(total / Math.max(1, S.triviaEvery))) : 0;
    const avgT = S.kinds.reduce((a, k) => a + (k.startsWith('type') ? S.time.type : S.time.mc), 0) / S.kinds.length;
    const mins = Math.max(1, Math.round((c.w * (avgT * 0.7 + 9) + (c.g + c.p) * (S.time.grammar * 0.7 + 11) + nTriv * (S.time.trivia * 0.7 + 9)) / 60));
    const ready = total > 0;
    const warn = !ready ? '<span class="warn">⚠️ 단어·문법·지문 중 하나 이상 골라 주세요</span>' : '';
    $('#sSummary', root).innerHTML = `
      ${c.w ? `<span class="sm-book">📚 ${incBooks().map(b => esc(b.name.split(' · ')[0]) + ' ' + selOf(b).size).join(' + ')}</span><span>단어 <b>${c.w}</b></span>` : ''}
      ${c.g ? `<span>✏️ 문법 <b>${c.g}</b></span>` : ''}
      ${c.p ? `<span>📖 지문 <b>${c.p}</b></span>` : ''}
      ${nTriv ? `<span>🌈 상식 <b>${nTriv}</b></span>` : ''}
      <span>${S.mode === 'team' ? `🤝 ${S.teamCount}팀` : '🙋 개인전'}</span>
      ${tToken && S.classId ? `<span class="sm-acad">🏫 ${esc(classes.find(c2 => c2.id === S.classId)?.name || '')} · 🥇${S.prizes.first}P</span>` : ''}
      <span class="muted">약 ${mins}분</span>${warn}`;
    $('[data-act="lobby"]', root).disabled = !ready;
  }

  /* ---------------- 왼쪽 탭: 단어 / 문법 / 지문 ---------------- */
  function srcCard(kind) {
    const isG = kind === 'grammar';
    const parts = isG ? gParts.map(pt => ({ key: pt.id, label: `${pt.lesson}과 ${'①②③④'[pt.no - 1] || ''} ${pt.short || pt.title}`, sub: `${pt.title} · ${(pt.items || []).length}문제` }))
      : pParts().map(pt => ({ key: pt.key, label: `${pt.label}번 ${pt.title}`, sub: `${pt.pack} · ${(pt.items || []).length}문제` }));
    const sel = isG ? S.gParts : S.pParts;
    const types = isG ? GTYPES : PTYPES;
    const tsel = isG ? S.gTypes : S.pTypes;
    const n = isG ? grammarItems().length : passageItems().length;
    const on = isG ? S.gOn : S.pOn;
    const empty = isG ? '문법 자료가 없어요' : (tToken ? '지문 자료가 없어요' : '🔑 오른쪽 "반 · 썸어스 포인트"에서 선생님 로그인을 하면 지문이 보여요');
    return `
      <div class="card-h"><h3>${isG ? '✏️ 문법 파트 고르기' : '📖 지문 고르기'}</h3><div class="sel-count"><b>${n}</b>문제 ${on ? '' : '<small class="muted">(게임 구성에서 꺼짐)</small>'}</div></div>
      ${parts.length ? `
      <div class="src-tools"><button class="btn sm" data-act="${kind}All">전체 선택</button><button class="btn sm ghost" data-act="${kind}None">전체 해제</button></div>
      <div class="gparts big">${parts.map(pt => `<button class="gpart ${sel.includes(pt.key) ? 'on' : ''}" data-${isG ? 'gpart' : 'ppart'}="${esc(pt.key)}">${esc(pt.label)}<small>${esc(pt.sub)}</small></button>`).join('')}</div>
      <div class="lbl-row">문제 유형</div>
      <div class="gtypes">${types.map(t => `<button class="gtype ${tsel.includes(t.id) ? 'on' : ''}" data-${isG ? 'gtype' : 'ptype'}="${t.id}">${t.name}</button>`).join('')}</div>` : `<p class="empty-src">${empty}</p>`}`;
  }
  function renderLeft() {
    const tabs = [['words', '📚 단어', usableWords().length + '개'], ['grammar', '✏️ 문법', grammarItems().length + '문제'], ['passage', '📖 지문', passageItems().length + '문제']];
    $('#sTabs', root).innerHTML = tabs.map(([id, name, cnt]) => `<button class="src-tab ${S.leftTab === id ? 'on' : ''}" data-ltab="${id}">${name}<small>${cnt}</small></button>`).join('');
    $('#sLeft', root).dataset.tab = S.leftTab;
    if (S.leftTab === 'grammar') $('#sGram', root).innerHTML = srcCard('grammar');
    if (S.leftTab === 'passage') $('#sPass', root).innerHTML = srcCard('passage');
  }

  /* ---------------- 클릭 처리 ---------------- */
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-book],[data-chip],[data-act],[data-set],[data-step],[data-tog],[data-kind],[data-cls],[data-gpart],[data-gtype],[data-ppart],[data-ptype],[data-ltab],[data-mix]');
    if (!t || !root.contains(t)) return;
    if (t.dataset.cls != null) { S.classId = t.dataset.cls; renderOpts(); changed(); return; }
    const toggleIn = (arr, id) => (arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
    const after = () => { renderLeft(); renderOpts(); changed(); };
    if (t.dataset.ltab) { S.leftTab = t.dataset.ltab; renderLeft(); persist(); return; }
    if (t.dataset.mix) { const k = t.dataset.mix; S[k] = !S[k]; if (k === 'gOn' && S.gOn && !S.gParts.length) S.leftTab = 'grammar'; if (k === 'pOn' && S.pOn && !S.pParts.length) S.leftTab = 'passage'; after(); return; }
    if (t.dataset.gpart) { S.gParts = toggleIn(S.gParts, t.dataset.gpart); if (S.gParts.length) S.gOn = true; after(); return; }
    if (t.dataset.ppart) { S.pParts = toggleIn(S.pParts, t.dataset.ppart); if (S.pParts.length) S.pOn = true; after(); return; }
    if (t.dataset.gtype) { const nx = toggleIn(S.gTypes, t.dataset.gtype); if (nx.length) S.gTypes = nx; after(); return; }
    if (t.dataset.ptype) { const nx = toggleIn(S.pTypes, t.dataset.ptype); if (nx.length) S.pTypes = nx; after(); return; }
    if (t.dataset.book) {
      const inc = e.target.closest('[data-inc]');
      if (inc) {
        const id = inc.dataset.inc;
        if (S.books.includes(id)) { if (S.books.length > 1) S.books = S.books.filter(x => x !== id); }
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
    if (t.dataset.set) { setPath(S, t.dataset.set, JSON.parse(t.dataset.v)); renderOpts(); changed(); return; }
    if (t.dataset.tog) { setPath(S, t.dataset.tog, !getPath(S, t.dataset.tog)); renderOpts(); changed(); return; }
    if (t.dataset.step) {
      const box = t.closest('.stepper');
      const k = box.dataset.k, min = +box.dataset.min, max = +box.dataset.max, st = +box.dataset.st;
      let v = getPath(S, k) + st * +t.dataset.step;
      if (k === 'count') { const cur = getPath(S, k); v = +t.dataset.step > 0 ? (cur < 5 ? cur + 1 : Math.floor(cur / 5) * 5 + 5) : (cur <= 5 ? cur - 1 : Math.ceil(cur / 5) * 5 - 5); }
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
    else if (act === 'reroll') { sample = null; usableWords(); renderOpts(); changed(); t.animate([{ transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'none' }], 300); }
    else if (act === 'triviaPick') openTrivia();
    else if (act === 'lobby') { emit.flush(); onGoLobby?.(); }
    else if (act === 'grammarAll') { S.gParts = gParts.map(pt => pt.id); S.gOn = true; renderLeft(); renderOpts(); changed(); }
    else if (act === 'grammarNone') { S.gParts = []; renderLeft(); renderOpts(); changed(); }
    else if (act === 'passageAll') { S.pParts = pParts().map(pt => pt.key); S.pOn = true; renderLeft(); renderOpts(); changed(); }
    else if (act === 'passageNone') { S.pParts = []; renderLeft(); renderOpts(); changed(); }
    else if (act === 'tLogin') {
      const pw = $('#sTpw', root).value;
      if (!pw) return;
      fetch('/api/teacher/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) })
        .then(r => r.json()).then(j => {
          if (!j.token) { onToast?.(j.error || '로그인 실패'); return; }
          tToken = j.token; setTeacherToken(j.token);
          onToast?.(j.created ? '선생님 비밀번호를 정했어요 🔑' : '선생님 로그인 완료 🔑');
          loadClasses(); loadPacks();
        }).catch(() => onToast?.('로그인 서버에 연결하지 못했어요'));
    }
    else if (act === 'fold') { S.fold = !S.fold; $('.setup-main', root).classList.toggle('folded', S.fold); persist(); }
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
      <div class="tv-box">
        <div class="tv-head"><h2>🌈 상식 문제 고르기</h2>
          <input class="tv-search" id="tvSearch" placeholder="🔍 문제 찾기 (예: 수도, 세종)">
          <button class="btn sm ghost" data-tv="all">전체 선택</button><button class="btn sm ghost" data-tv="none">전체 해제</button>
          <button class="btn sm primary" data-tv="close">완료 ✓</button></div>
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
      return `<div class="tv-cat ${tvCat === c.id ? 'cur' : ''}" data-cat="${esc(c.id)}">
        <span class="ck ${k === ids.length && k ? 'on' : k ? 'part' : ''}" data-catck="${esc(c.id)}"></span>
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
        <span class="ck"></span><span class="tv-pic">${esc(t.pic || '❓')}</span>
        <div><b>${esc(t.q)}</b><small>${t.choices.map((c, i) => `<span class="${i === t.answer ? 'ans' : ''}">${'①②③④'[i]} ${esc(c)}</span>`).join('')}</small></div></div>`).join('')}`).join('')
      || '<div class="tv-empty">찾는 문제가 없어요 🤔</div>';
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
    const triv = S.triviaOn ? trivia.filter(t => triviaSel.has(t.id)).map(t => ({ id: t.id, q: t.q, choices: t.choices, answer: t.answer, pic: t.pic || '' })) : [];
    return {
      mode: S.mode, teamCount: S.teamCount, teamPick: S.teamPick,
      kinds: [...S.kinds], order: S.order,
      count: S.useWords ? Math.max(1, Math.min(S.count, words.length || 1)) : 0,
      time: { ...S.time },
      words: S.useWords ? words.map(toW) : [],
      pool: incBooks().flatMap(b => b.words.map(w => ({ id: `${b.id}:${w.n}`, word: w.word, meaning: w.meaning, pos: w.pos || '' }))),
      trivia: triv,
      triviaEvery: S.triviaOn && triv.length ? S.triviaEvery : 0,
      boardEvery: S.boardEvery, auto: !!S.auto,
      grammar: [...(S.gOn ? grammarItems() : []), ...(S.pOn ? passageItems() : [])],
      grammarMode: 'counts', grammarCount: S.gOn ? S.gCount : 0, passageCount: S.pOn ? S.pCount : 0, mixOrder: S.mixOrder,
      academy: tToken && S.classId
        ? { classId: S.classId, className: classes.find(c => c.id === S.classId)?.name || '', title: incBooks().map(b => b.name.split(' · ')[0]).join(' + '), prizes: { ...S.prizes }, teacherToken: tToken }
        : { classId: '' },
    };
  }

  selectBook(S.bookId);
  renderLeft();
  loadClasses();
  loadPacks();

  return {
    buildConfig,
    flush: () => emit.flush(),
    get settings() { return S; },
    get bookName() { return incBooks().map(b => b.name.split(' · ')[0]).join(' + '); },
    get wordCount() { return usableWords().length; },
    get kindLabels() { return S.kinds.map(k => KINDS.find(x => x.id === k)?.title); },
    teacherLost() { tToken = ''; setTeacherToken(''); S.classId = S.classId; renderOpts(); changed(); },
    get classMode() { return !!(tToken && S.classId); },
    isModalOpen: () => !tv.hidden,
    closeModal: () => closeTrivia(),
    setRoom(r) {
      room = { ...room, ...r };
      $('#sCode', root).textContent = room.code || '····';
      $('#sCount', root).textContent = room.count ?? 0;
      $('#sUrl', root).textContent = (room.joinUrl || '').replace(/^https?:\/\//, '');
    },
    setQr(svg) { $('#sQr', root).innerHTML = svg; },
  };
}
