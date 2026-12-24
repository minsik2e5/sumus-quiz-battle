import { api, esc, num, icon, toast, modal, buttonBusy, dialogOpen } from './ui.js';
import { avatar } from './character.js';
import { coin } from './emblems.js';
import { playSound, unlockSound, preloadSound } from './sound.js';
import { coinShower } from './celebrate.js';
import { SUDOKU, LEVELS, LEVEL_KEYS, boxShape, peersOf, conflicts, remaining, isDone, dailyLevel, sudokuTime } from './sudoku-rules.js';

// V13.266 스도쿠(놀이터): 첫 화면(오늘의 스도쿠 · 자유 판) → 푸는 화면 → 결과, 그리고 오늘의 순위.
// 문제 · 채점 · 시간 · 코인은 서버(server/sudoku.mjs). 서버 요청은 시작 · 힌트 · 끝(과 이어서 하기 · 순위 보기 GET)뿐이고
// 한 칸마다 보내지 않는다. 푸는 중인 판은 이 폰에 저장한다(학생 · 판마다 따로, 하루 지난 것은 지운다).
// 이 화면은 답을 모른다: 겹친 숫자는 규칙으로만 표시한다. 클래스는 sd-.

const PREFIX = 'sumus-sudoku:';
const RETRY_MS = [0, 1500, 4000];   // 끝내기를 같은 번호로 다시 보내는 간격
const UNDO_MAX = 200;
let W = null;                       // 화면: { A, exit, view, level, codes, … }
let G = null;                       // 하고 있는 판
const root = () => document.getElementById('app');
const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const main = html => { const el = $('sd-main'); if (el) el.innerHTML = html; window.scrollTo(0, 0); };
const wait = ms => new Promise(done => { const cur = W; cur.timers.add(setTimeout(() => { if (W === cur) done(); }, ms)); });
const SVG = {
  undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a5 5 0 0 1 0 10h-2" transform="translate(0 -3)"/>',
  erase: '<path d="M9 5h11v14H9l-6-7z"/><path d="m12 9 5 6m0-6-5 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>'
};
const draw = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[name]}</svg>`;

/* ---------- 폰에 저장 ---------- */
const keyOf = id => `${PREFIX}${W.A.data.profile.id}:${id}`;
function savedGames() {
  const out = [];
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      let s = null; try { s = JSON.parse(localStorage.getItem(key)); } catch {}
      if (!s?.id || !(Date.now() - s.start < SUDOKU.STALE_MS)) { localStorage.removeItem(key); continue; } // 하루 지난 판(다른 학생 것도)
      if (key === keyOf(s.id)) out.push(s);
    }
  } catch {}
  return out;
}
const loadGame = id => savedGames().find(s => s.id === id) || null;
const dropGame = id => { try { localStorage.removeItem(keyOf(id)); } catch {} };
function saveGame() {
  if (!G) return;
  const { id, mode, level, size, puzzle, values, notes, filled, hints, active, start, pending } = G;
  try { localStorage.setItem(keyOf(id), JSON.stringify({ id, mode, level, size, puzzle, values, notes, filled: [...filled], hints, active, start, pending })); } catch {}
}

/* ---------- 열기 · 닫기 ---------- */
// opts: { codes: 힌트 단어 범위, label: '24~25번', coming: 단어장이 아직 없음 }
export function openSudoku(A, exit, opts = {}) {
  closeAll();
  W = { A, exit, timers: new Set(), view: A.data.rewards?.sudoku || {}, level: dailyLevel(A.data.profile), codes: opts.codes || [], label: opts.label || '', coming: !!opts.coming };
  A.screen = 'sudoku';
  root().innerHTML = `<div class="session-app sd-app" id="sd-app"><header class="sd-top"><button type="button" class="yb-back" data-sd="back" aria-label="나가기">${icon('back')}</button><strong id="sd-title">스도쿠</strong><span class="sd-top-side" id="sd-side"></span></header><main class="sd-main" id="sd-main"></main></div>`;
  root().onclick = onClick;
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', saveGame);
  window.addEventListener('online', onOnline);
  W.clock = setInterval(tick, 1000);
  preloadSound(['type-key', 'type-ok', 'type-wrong', 'clear', 'fanfare-basic', 'tm-record', 'coins']);
  home();
}
function closeAll() {
  if (!W) return;
  saveGame();
  clearInterval(W.clock);
  W.timers.forEach(clearTimeout);
  W.closeModal?.();
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('pagehide', saveGame);
  window.removeEventListener('online', onOnline);
  root().onclick = null;
  W = null; G = null;
}
async function leave() {
  const exit = W?.exit;
  closeAll();
  await exit?.();
}
function setView(view) {
  if (!view || !W) return;
  W.view = view;
  (W.A.data.rewards ||= {}).sudoku = view;
}
function top(title, side = '') { $('sd-title').textContent = title; $('sd-side').innerHTML = side; }
const wallet = () => `<span class="sd-wallet" aria-label="내 코인">${coin()}<b>${num(W.A.data.stats?.points_balance || 0)}</b></span>`;
function dialog(html, title, onClose) {
  W.closeModal = modal(html, title, { className: 'sd-modal', onClose: () => { if (W) W.closeModal = null; onClose?.(); } });
  return document.querySelector('#modal-root .sd-modal');
}

/* ---------- 첫 화면 ---------- */
const dayLabel = day => new Date(`${day}T12:00:00+09:00`).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Seoul' });
const gridIcon = size => { const { h, w } = boxShape(size), u = 40 / size; return `<svg viewBox="0 0 40 40" aria-hidden="true">${Array.from({ length: size - 1 }, (_, i) => `<path d="M${(i + 1) * u} 0V40" class="${(i + 1) % w ? '' : 'b'}"/><path d="M0 ${(i + 1) * u}H40" class="${(i + 1) % h ? '' : 'b'}"/>`).join('')}</svg>`; };
const blanksLeft = s => s ? s.values.filter(v => !v).length : null;
function home() {
  saveGame(); G = null; W.sent = null; W.inBoard = false;
  $('sd-app').classList.remove('playing');
  top('스도쿠', wallet());
  const v = W.view, d = v.daily || {}, saved = savedGames(), pending = saved.find(s => s.pending);
  const free = v.free, freeSaved = free && saved.find(s => s.id === free.id), dl = LEVELS[d.level || dailyLevel(W.A.data.profile)], left = v.left ?? SUDOKU.DAILY;
  main(`<div class="sd-home">
    ${pending ? `<section class="sd-card sd-pending" role="status"><b>아직 보내지 못한 결과가 있어요</b><button type="button" class="btn primary" data-sd="resend" data-id="${esc(pending.id)}">다시 보내기</button></section>` : ''}
    <section class="sd-card sd-daily" aria-label="오늘의 스도쿠">
      <small>${d.day ? dayLabel(d.day) : '오늘'}</small><h2>오늘의 스도쿠</h2>
      <p>${dl.size}×${dl.size} 한 문제 · 모두 같은 문제를 풀고 같은 학년끼리 시간을 겨뤄요</p>
      ${d.done ? `<div class="sd-done">${icon('check')}<b>${sudokuTime(d.done.ms)}</b><span>완료${d.done.hints ? ` · 힌트 ${d.done.hints}번` : ''}</span></div>` : ''}
      <div class="sd-row">${d.done ? '' : `<button type="button" class="btn primary" data-sd="daily">${d.live ? '이어서 하기' : '시작하기'}</button>`}<button type="button" class="btn" data-sd="board">순위 보기</button></div>
    </section>
    <section class="sd-card" aria-label="자유 판"><h2>자유 판</h2>
      ${free ? `<div class="sd-resume"><span><b>하던 판 · ${LEVELS[free.level].label}</b><small>${freeSaved ? `빈칸 ${blanksLeft(freeSaved)}개 남음` : '처음부터 이어서'}</small></span><button type="button" class="btn primary" data-sd="resume">이어서 하기</button></div>` : ''}
      <div class="sd-levels" role="group" aria-label="난이도">${LEVEL_KEYS.map(k => { const L = LEVELS[k], best = v.best?.[k]; return `<button type="button" class="sd-level" data-sd="level" data-k="${k}" aria-pressed="${k === W.level}">
        <span class="sd-mini">${gridIcon(L.size)}</span><span class="sd-level-copy"><b>${L.label}</b><small>${L.note}</small><small>${best ? `내 최고 ${sudokuTime(best)}` : '아직 기록이 없어요'}</small></span><span class="sd-level-coin">${coin()}${SUDOKU.COINS[k]}</span></button>`; }).join('')}</div>
      <button type="button" class="btn ${free ? '' : 'primary'} sd-wide" data-sd="start">${free ? '새 판 시작하기' : '시작하기'}</button>
    </section>
    <ul class="sd-notes">
      <li>${left ? `오늘 코인 받는 판이 <b>${left}판</b> 남았어요(하루 ${SUDOKU.DAILY}판).` : '오늘 코인 판을 다 썼어요. 기록은 계속 남아요.'}</li>
      <li>힌트 단어 · <b>${W.coming ? '단어 준비 중' : W.codes.length ? esc(W.label) : '아직 안 골랐어요'}</b>${W.coming ? ' (게임은 그대로 할 수 있어요)' : ''}</li>
      <li>내 최고 시간은 힌트를 쓰지 않은 판으로 정해요.</li>
    </ul>
  </div>`);
}

/* ---------- 판 열기 ---------- */
async function startFree(button, sure = false) {
  if (W.view.free && !sure) {
    const box = dialog(`<div class="sd-ask"><h2>새 판을 시작할까요?</h2><p>하던 판은 사라져요.</p><div class="sd-row"><button type="button" class="btn" data-no>하던 판 두기</button><button type="button" class="btn primary" data-yes>새 판 시작</button></div></div>`, '새 판 시작');
    box.querySelector('[data-no]').onclick = () => W?.closeModal?.();
    box.querySelector('[data-yes]').onclick = () => { W?.closeModal?.(); startFree(button, true); };
    return;
  }
  const old = W.view.free?.id;
  await begin(button, () => api('/games/sudoku/start', { mode: 'free', level: W.level }), old);
}
const startDaily = button => W.view.daily?.live ? resume(button, W.view.daily.live) : begin(button, () => api('/games/sudoku/start', { mode: 'daily' }));
async function begin(button, ask, old = null) {
  const cur = W; buttonBusy(button);
  try {
    const r = await ask();
    if (W !== cur) return;
    if (old) dropGame(old);
    setView(r.sudoku);
    play(r, loadGame(r.id));
  } catch (err) { if (W === cur) { buttonBusy(button, false); toast(err.message); } }
}
// 이어서 하기: 서버 판(문제 · 힌트 · 지난 시간)에 이 폰의 진행을 얹는다. 인터넷이 없으면 폰에 저장한 판으로 바로 이어서 한다.
async function resume(button, id) {
  const cur = W, saved = loadGame(id); buttonBusy(button);
  let r = null;
  try { r = await api(`/games/sudoku/live?id=${encodeURIComponent(id)}`); }
  catch (err) {
    if (W !== cur) return;
    if (err.transient && saved) r = { ...saved, elapsed: Date.now() - saved.start };
    else {
      if (err.status === 404) { dropGame(id); setView({ ...W.view, free: W.view.free?.id === id ? null : W.view.free, daily: { ...W.view.daily, live: W.view.daily?.live === id ? null : W.view.daily?.live } }); home(); }
      buttonBusy(button, false);
      return toast(err.message);
    }
  }
  if (W === cur) play(r, saved);
}
function play(r, saved) {
  const n = r.size * r.size, given = [...r.puzzle].map(ch => ch === '.' ? 0 : Number(ch)), ok = saved?.puzzle === r.puzzle && saved.values?.length === n;
  G = {
    id: r.id, mode: r.mode, level: r.level, size: r.size, puzzle: r.puzzle, given,
    values: ok ? [...saved.values] : [...given], notes: ok ? [...saved.notes] : Array(n).fill(0), filled: new Map(r.filled || []),
    hints: r.hints || 0, question: r.question || null, active: ok ? Number(saved.active || 0) : 0, start: Date.now() - r.elapsed,
    sel: -1, memo: false, undo: [], paused: false, over: false, tickAt: Date.now()
  };
  for (const [c, v] of G.filled) { G.values[c] = v; G.notes[c] = 0; }
  G.sel = G.values.findIndex(v => !v);
  if (saved?.pending) G.pending = true;
  if (G.mode === 'free') W.level = G.level;
  const { h, w } = boxShape(G.size), L = LEVELS[G.level], keys = Array.from({ length: G.size }, (_, i) => i + 1);
  $('sd-app').classList.add('playing');
  top(G.mode === 'daily' ? '오늘의 스도쿠' : L.label, `<b class="sd-clock" id="sd-clock" role="timer" aria-label="걸린 시간"></b><button type="button" class="sd-pause" data-sd="pause" aria-label="잠깐 멈춤">${draw('pause')}</button>`);
  main(`<div class="sd-play" style="--n:${G.size}">
    <div class="sd-boardbox"><div class="sd-board n${G.size}" id="sd-board" role="grid" aria-label="스도쿠 판 ${G.size}줄 ${G.size}칸">${Array.from({ length: G.size }, (_, row) => `<div role="row" class="sd-line">${Array.from({ length: G.size }, (_, col) => `<button type="button" role="gridcell" data-sd="cell" data-c="${row * G.size + col}" tabindex="-1" class="${(col + 1) % w || col + 1 === G.size ? '' : 'br '}${(row + 1) % h || row + 1 === G.size ? '' : 'bb'}"></button>`).join('')}</div>`).join('')}</div><div class="sd-cover" id="sd-cover" hidden></div></div>
    <div class="sd-panel">
      <div class="sd-tools"><button type="button" data-sd="undo" id="sd-undo">${draw('undo')}<span>되돌리기</span></button><button type="button" data-sd="memo" id="sd-memo" aria-pressed="false">${icon('pen')}<span>메모 꺼짐</span></button><button type="button" data-sd="hint" id="sd-hint"></button></div>
      <div class="sd-keys n${G.size}" role="group" aria-label="숫자">${keys.map(d => `<button type="button" data-sd="key" data-d="${d}"><b>${d}</b><small></small></button>`).join('')}<button type="button" class="sd-erase" data-sd="erase" aria-label="지우기">${draw('erase')}<small>지우기</small></button></div>
      <p class="sd-pc">방향키로 옮기고 숫자를 눌러요 · 지우기 Backspace · 메모 M · 힌트 H · 멈춤 P · 되돌리기 Ctrl+Z</p>
    </div>
  </div>`);
  G.cells = [...document.querySelectorAll('#sd-board [data-c]')]; G.seen = [];
  G.keys = [...document.querySelectorAll('.sd-keys [data-d]')];
  paint(); clock(); saveGame();
  if (G.pending) finish(true);
}

/* ---------- 그리기: 바뀐 칸만 ---------- */
function paint() {
  const { values, notes, size, sel } = G, bad = conflicts(values, size), near = sel >= 0 ? new Set(peersOf(size)[sel]) : new Set(), same = sel >= 0 ? values[sel] : 0;
  G.cells.forEach((el, c) => {
    const v = values[c], fixed = !!G.given[c], hinted = G.filled.has(c), m = v ? 0 : notes[c];
    const cls = `${fixed ? 'given' : hinted ? 'hinted' : 'mine'}${c === sel ? ' sel' : near.has(c) ? ' near' : ''}${same && v === same && c !== sel ? ' same' : ''}${bad.has(c) ? ' bad' : ''}`;
    const sign = `${cls}|${v}|${m}|${m ? same : 0}`;
    if (G.seen[c] === sign) return;
    G.seen[c] = sign;
    el.className = `${el.className.match(/\b(br|bb)\b/g)?.join(' ') || ''} ${cls}`.trim();
    const memo = m ? Array.from({ length: size }, (_, i) => i + 1).filter(d => m & (1 << d)) : [];
    el.innerHTML = v ? `${v}` : memo.length ? `<span class="sd-memo">${Array.from({ length: size }, (_, i) => `<i${same === i + 1 ? ' class="on"' : ''}>${memo.includes(i + 1) ? i + 1 : ''}</i>`).join('')}</span>` : '';
    el.setAttribute('aria-label', `${Math.floor(c / size) + 1}줄 ${c % size + 1}칸, ${v ? `${v}${fixed ? ' 문제 숫자' : hinted ? ' 힌트 숫자' : ''}` : memo.length ? `메모 ${memo.join(' ')}` : '빈칸'}${bad.has(c) ? ', 겹친 숫자' : ''}`);
    el.setAttribute('aria-selected', String(c === sel));
    el.tabIndex = c === sel ? 0 : -1;
  });
  const left = remaining(values, size);
  G.keys.forEach((el, i) => {
    const n = Math.max(0, left[i + 1]);
    el.classList.toggle('none', !n); el.classList.toggle('same', same === i + 1);
    el.lastElementChild.textContent = n ? `${n}개` : '다 씀';
    el.setAttribute('aria-label', `${i + 1}, ${n ? `${n}개 남음` : '다 썼어요'}`);
  });
  $('sd-undo').disabled = !G.undo.length;
  const memo = $('sd-memo'); memo.setAttribute('aria-pressed', String(G.memo)); memo.lastElementChild.textContent = G.memo ? '메모 켜짐' : '메모 꺼짐';
  const hint = $('sd-hint'), rest = SUDOKU.HINTS - G.hints;
  hint.classList.toggle('coming', W.coming);
  hint.innerHTML = `${icon('sparkle')}<span>${W.coming ? '단어 준비 중' : G.question ? '힌트 문제 풀기' : `힌트 ${rest}번`}</span>`;
  hint.disabled = !W.coming && !G.question && rest <= 0;
}
const playMs = () => G.mode === 'daily' ? Date.now() - G.start : G.active;
function clock() { const el = $('sd-clock'); if (el && G) el.textContent = sudokuTime(playMs()); }
function tick() {
  if (!G || G.over) return;
  const now = Date.now();
  if (!G.paused) { G.active += Math.max(0, Math.min(5000, now - G.tickAt)); if (Math.floor(now / 1000) % 10 === 0) saveGame(); }
  G.tickAt = now;
  clock();
}

/* ---------- 두기 ---------- */
const locked = c => c < 0 || !!G.given[c] || G.filled.has(c);
const active = () => G && !G.over && !G.paused;
function select(c, focus = false) { if (!active()) return; G.sel = c; paint(); if (focus) G.cells[c].focus({ preventScroll: true }); }
function change(cells, fn) {
  const before = cells.map(c => [c, G.values[c], G.notes[c]]);
  fn();
  G.undo.push(before); if (G.undo.length > UNDO_MAX) G.undo.shift();
  paint(); saveGame();
}
// 숫자를 두면 같은 줄 · 상자의 메모에서 그 숫자를 뺀다(되돌리면 메모도 돌아온다).
const clearNotes = (c, v) => { for (const p of peersOf(G.size)[c]) G.notes[p] &= ~(1 << v); };
function put(d) {
  if (!active()) return;
  const c = G.sel;
  if (c < 0) return toast('칸을 먼저 골라 주세요.');
  if (locked(c)) return;
  if (G.memo) { if (G.values[c]) return toast('숫자가 있는 칸이에요. 지우고 메모해 주세요.'); playSound('type-key'); return change([c], () => { G.notes[c] ^= 1 << d; }); }
  if (G.values[c] === d) return erase();
  playSound('type-key');
  change([c, ...peersOf(G.size)[c].filter(p => G.notes[p] & (1 << d))], () => { G.values[c] = d; G.notes[c] = 0; clearNotes(c, d); });
  checkEnd();
}
function erase() {
  if (!active() || locked(G.sel) || (!G.values[G.sel] && !G.notes[G.sel])) return;
  const c = G.sel;
  change([c], () => { if (G.values[c]) G.values[c] = 0; else G.notes[c] = 0; });
}
function undo() {
  if (!active()) return;
  const last = G.undo.pop();
  if (!last) return;
  for (const [c, v, m] of last) if (!locked(c)) { G.values[c] = v; G.notes[c] = m; }
  if (!locked(last[0][0])) G.sel = last[0][0];
  paint(); saveGame();
}
function checkEnd() {
  if (G.values.some(v => !v)) return;
  if (!isDone(G.values, G.size)) return toast('겹친 숫자가 있어요. 느낌표 칸을 살펴봐 주세요.');
  finish();
}
function pause(on = !G?.paused) {
  if (!G || G.over || G.paused === on) return;
  tick();
  G.paused = on; G.tickAt = Date.now();
  const cover = $('sd-cover');
  $('sd-board').classList.toggle('hide', on);
  cover.hidden = !on;
  document.querySelector('.sd-panel').inert = on;
  if (on) { cover.innerHTML = `<b>잠깐 멈췄어요</b><p>${G.mode === 'daily' ? '오늘의 스도쿠는 멈춰도 시간이 계속 가요.' : '멈춘 동안은 시간이 가지 않아요.'}</p><button type="button" class="btn primary" data-sd="pause">계속하기</button>`; cover.querySelector('button').focus(); }
  else if (G.sel >= 0) G.cells[G.sel].focus({ preventScroll: true });
  saveGame();
}

/* ---------- 단어 힌트 ---------- */
async function hint(button) {
  if (!active()) return;
  if (W.coming) return toast('아직 단어장이 없어서 힌트는 준비 중이에요. 게임은 그대로 할 수 있어요.');
  if (!G.question) {
    if (!W.codes.length) return toast('놀이터의 스도쿠 카드에서 힌트 단어를 먼저 골라 주세요.');
    if (locked(G.sel)) return toast('힌트로 채울 빈칸을 먼저 골라 주세요.');
  }
  const cur = W, game = G; buttonBusy(button);
  try {
    const r = await api('/games/sudoku/hint', { id: G.id, cell: G.sel, range_codes: W.codes });
    if (W !== cur || G !== game) return;
    buttonBusy(button, false);
    G.hints = r.hints; G.question = r.question; saveGame(); paint();
    if (!G.over) askHint();
  } catch (err) { if (W === cur && G === game) { buttonBusy(button, false); paint(); toast(err.message); } }
}
function askHint() {
  let filled = false;
  const q = G.question, game = G, cur = W, at = `${Math.floor(q.cell / G.size) + 1}줄 ${q.cell % G.size + 1}칸`;
  G.sel = q.cell; paint();
  const box = dialog(`<div class="sd-ask"><small>맞히면 ${at}을 채워 줘요</small><h2>${esc(q.prompt)}</h2><p>${q.kind === 'mean2en' ? '이 뜻의 영어는?' : '이 단어의 뜻은?'}</p>
    <div class="sd-options">${q.options.map((o, i) => `<button type="button" data-i="${i}"><span>${esc(o)}</span></button>`).join('')}</div><div class="sd-ask-foot" role="status"></div></div>`, '단어 힌트', () => { if (filled && G === game && W === cur) checkEnd(); });
  const foot = box.querySelector('.sd-ask-foot'), buttons = [...box.querySelectorAll('[data-i]')];
  const answer = async pick => {
    buttons.forEach(b => { b.disabled = true; });
    foot.textContent = '확인하는 중…';
    let r;
    try { r = await api('/games/sudoku/hint', { id: game.id, n: q.n, pick }); }
    catch (err) {
      if (W !== cur || G !== game) return;
      foot.innerHTML = `<p>${esc(err.message)}</p><button type="button" class="btn primary">다시 보내기</button>`;
      foot.querySelector('button').onclick = () => answer(pick);
      return;
    }
    if (W !== cur || G !== game) return;
    G.question = null; G.hints = r.hints;
    buttons[r.answer].classList.add('right'); buttons[r.answer].insertAdjacentHTML('beforeend', '<em>정답</em>');
    if (!r.ok) { buttons[pick]?.classList.add('wrong'); buttons[pick]?.insertAdjacentHTML('beforeend', '<em>고른 답</em>'); }
    playSound(r.ok ? 'type-ok' : 'type-wrong');
    if (r.ok) { G.filled.set(r.cell, r.value); G.values[r.cell] = r.value; G.notes[r.cell] = 0; clearNotes(r.cell, r.value); }
    paint(); saveGame();
    foot.innerHTML = `<p>${r.ok ? `맞았어요! ${at}에 ${r.value}이(가) 들어갔어요.` : '아쉬워요. 이번 힌트는 쓸 수 없어요.'}</p><button type="button" class="btn primary">계속하기</button>`;
    const go = foot.querySelector('button'); go.onclick = () => W?.closeModal?.(); if (box.isConnected) go.focus();
    // 마지막 칸이었으면 창을 닫은 뒤에 끝낸다(결과 화면이 창 뒤에 숨지 않게).
    if (r.ok) { if (box.isConnected) filled = true; else checkEnd(); }
  };
  buttons.forEach(b => { b.onclick = () => answer(Number(b.dataset.i)); });
}

/* ---------- 끝 ---------- */
async function finish(again = false) {
  const game = G, cur = W, last = G.sel;
  if (G.paused) pause(false);
  tick(); G.over = true; G.pending = true; saveGame();
  const body = { id: G.id, board: G.values.join(''), play_ms: Math.round(G.active) };
  document.querySelector('.sd-panel').inert = true;
  if (!again && !reduced()) wave(last);
  if (!again) playSound('clear');
  const [res] = await Promise.all([send(body), again || reduced() ? null : wait(1250)]);
  if (W !== cur || G !== game) return;
  settle(res, body);
}
// 마지막에 둔 칸에서 물결이 퍼진다(transform · opacity만).
function wave(from) {
  const n = G.size, r0 = Math.floor(from / n), c0 = from % n;
  G.cells.forEach((el, c) => el.style.setProperty('--d', `${Math.round(Math.hypot(Math.floor(c / n) - r0, c % n - c0) * 65)}ms`));
  $('sd-board').classList.add('wave');
}
// 같은 번호로 다시 보낸다: 서버가 영수증으로 같은 답을 주므로 코인은 한 번만 들어온다.
async function send(body) {
  const cur = W;
  let error = null;
  for (const ms of RETRY_MS) {
    if (ms) await wait(ms);
    if (W !== cur) return null;
    try { return await api('/games/sudoku/finish', body); }
    catch (err) { error = err; if (!err.transient) break; }
  }
  return { error: error.message, transient: !!error.transient, status: error.status };
}
function settle(res, body) {
  if (!res) return;
  if (res.error && res.status === 409) { G.over = false; G.pending = false; document.querySelector('.sd-panel').inert = false; $('sd-board').classList.remove('wave'); G.tickAt = Date.now(); saveGame(); return toast(res.error); }
  if (res.error && res.transient) { W.sent = body; return failed(res.error); }
  W.sent = null;
  dropGame(body.id);
  const mode = G.mode; G = null;
  if (res.error) { toast(res.error); setView({ ...W.view, ...(mode === 'free' ? { free: null } : { daily: { ...W.view.daily, live: null } }) }); return home(); }
  if (res.stats) Object.assign(W.A.data.stats ||= {}, res.stats);
  if (typeof res.points_balance === 'number') W.A.data.stats.points_balance = res.points_balance;
  setView(res.sudoku);
  result(res);
}
function failed(message) {
  top('스도쿠');
  $('sd-app').classList.remove('playing');
  main(`<section class="sd-card sd-result" role="status"><h2>결과를 보내지 못했어요</h2><p>${esc(message)}</p><p>다 푼 판은 이 기기에 저장돼 있어요.${G?.mode === 'daily' ? ' 오늘의 스도쿠 시간은 결과가 도착한 때까지로 재요.' : ''}</p>
    <button type="button" class="btn primary sd-wide" data-sd="retry">다시 보내기</button><button type="button" class="btn sd-wide" data-sd="home">나중에 하기</button></section>`);
}
async function retry(button) {
  const cur = W, game = G, body = W.sent;
  if (!body || W.sending) return;
  W.sending = true; buttonBusy(button);
  const res = await send(body);
  if (W !== cur) return;
  W.sending = false;
  if (G === game && G) settle(res, body);
}
const onOnline = () => { if (W?.sent && G) retry(document.querySelector('[data-sd="retry"]')); };
function result(res) {
  const L = LEVELS[res.level], daily = res.mode === 'daily', best = W.view.best?.[res.level];
  const why = { daily: `오늘 코인 판(${SUDOKU.DAILY}판)을 다 써서 코인은 없어요. 기록은 남아요.`, fast: '너무 빨리 끝나서 기록과 코인이 없어요.', stale: '시작한 지 하루가 지나서 기록과 코인이 없어요.' }[res.reason] || '';
  $('sd-app').classList.remove('playing');
  top('스도쿠', wallet());
  main(`<section class="sd-card sd-result">
    ${res.record ? `<span class="sd-ribbon">${icon('star')}${res.first ? '첫 기록' : '신기록'}</span>` : ''}
    <h2>${daily ? '오늘의 스도쿠 완료!' : `${L.label} 완료!`}</h2>
    <div class="sd-time"><small>걸린 시간</small><b>${sudokuTime(res.ms)}</b></div>
    <dl><div><dt>힌트</dt><dd>${res.hints}번</dd></div><div><dt>코인</dt><dd>${res.coins ? `${coin()}+${num(res.coins)}` : '0'}</dd></div><div><dt>내 최고</dt><dd>${best ? sudokuTime(best) : '—'}</dd></div></dl>
    ${why ? `<p>${why}</p>` : ''}${daily ? '<p id="sd-rank" role="status">순위를 보는 중…</p>' : ''}
    <button type="button" class="btn primary sd-wide" data-sd="${daily ? 'board' : 'again'}">${daily ? '순위 보기' : '한 판 더'}</button><button type="button" class="btn sd-wide" data-sd="home">스도쿠 첫 화면</button>
  </section>`);
  playSound(res.record && !res.first ? 'tm-record' : 'fanfare-basic');
  if (res.coins) { playSound('coins', { at: .4 }); if (!reduced()) coinShower($('sd-app'), 18); }
  if (daily) showRank();
}
async function showRank() {
  const cur = W;
  let text = '';
  try { const b = await api('/games/sudoku/board'); text = b.me?.rank ? `${b.grade} ${b.total}명 중 ${b.me.rank}위예요.` : ''; } catch {}
  const el = W === cur && $('sd-rank'); if (el) { el.textContent = text; el.hidden = !text; }
}

/* ---------- 오늘의 순위 ---------- */
async function board(back = 0) {
  const cur = W, turn = W.turn = (W.turn || 0) + 1;
  saveGame(); G = null; W.inBoard = true;
  $('sd-app').classList.remove('playing');
  top('오늘의 스도쿠 순위');
  const tabs = `<div class="ya-seg" role="group" aria-label="날짜">${['오늘', '어제'].map((t, i) => `<button type="button" data-sd="board" data-back="${i}" class="${i === back ? 'on' : ''}" aria-pressed="${i === back}">${t}</button>`).join('')}</div>`;
  main(`<section class="sd-card sd-rank">${tabs}<p class="sd-empty">순위를 불러오는 중…</p></section>`);
  let html;
  try {
    const b = await api(`/games/sudoku/board${back ? '?day=yesterday' : ''}`);
    const row = r => `<li class="${r.me ? 'me' : ''}"><i>${r.rank}</i><span class="sd-face" aria-hidden="true">${r.pet ? avatar(r.pet, { size: 'mini' }) : icon('user')}</span><span class="sd-who"><b>${esc(r.name)}${r.me ? ' (나)' : ''}</b><small>${[esc(r.school), r.hints ? `힌트 ${r.hints}번` : '힌트 없이'].filter(Boolean).join(' · ')}</small></span><strong>${sudokuTime(r.ms)}</strong></li>`;
    html = `<p>${dayLabel(b.day)} · ${esc(b.grade)} · ${num(b.total)}명 완료</p>${b.rows.length ? `<ol>${b.rows.map(row).join('')}</ol>` : `<p class="sd-empty">${back ? '어제는 끝낸 친구가 없어요.' : '아직 끝낸 친구가 없어요. 첫 번째로 풀어 보세요!'}</p>`}
      ${b.me && !b.me.rank ? `<p>내 시간 ${sudokuTime(b.me.ms)}${b.me.unranked ? ' · 순위에는 들어가지 않았어요.' : ` · ${SUDOKU.BOARD_ROWS}위 밖이에요.`}</p>` : ''}<p class="sd-small">학생마다 하루 첫 완료 기록만 올라가요. 순위에는 코인이 없어요.</p>`;
  } catch (err) { html = `<p class="sd-empty">${esc(err.message)}</p><button type="button" class="btn sd-wide" data-sd="board" data-back="${back}">다시 불러오기</button>`; }
  if (W !== cur || W.turn !== turn || !W.inBoard) return;
  document.querySelector('.sd-rank').innerHTML = tabs + html;
}

/* ---------- 입력 ---------- */
function onClick(event) {
  const b = event.target.closest('[data-sd]');
  if (!b || b.disabled || !W) return;
  unlockSound();
  const d = b.dataset;
  if (d.sd === 'cell') return select(Number(d.c));
  if (d.sd === 'key') return put(Number(d.d));
  if (d.sd === 'erase') return erase();
  if (d.sd === 'undo') return undo();
  if (d.sd === 'memo') { if (active()) { G.memo = !G.memo; paint(); } return; }
  if (d.sd === 'hint') return hint(b);
  if (d.sd === 'pause') return pause();
  if (d.sd === 'back') { if (G || W.inBoard) return home(); return leave(); }
  if (d.sd === 'home' || d.sd === 'again') return d.sd === 'again' ? startFree(b) : home();
  if (d.sd === 'board') return board(Number(d.back || 0));
  if (d.sd === 'level') { W.level = d.k; document.querySelectorAll('.sd-level').forEach(x => x.setAttribute('aria-pressed', String(x === b))); return; }
  if (d.sd === 'start') return startFree(b);
  if (d.sd === 'daily') return startDaily(b);
  if (d.sd === 'resume') return resume(b, W.view.free.id);
  if (d.sd === 'retry') return retry(b);
  if (d.sd === 'resend') { const s = loadGame(d.id); if (!s) return home(); return play({ ...s, elapsed: Date.now() - s.start }, s); }
}
const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
function onKey(event) {
  if (!G || G.over || dialogOpen() || event.altKey) return;
  const key = event.key, code = event.code, stop = () => event.preventDefault();
  if ((event.ctrlKey || event.metaKey)) { if (code === 'KeyZ') { stop(); undo(); } return; }
  if (code === 'KeyP') { stop(); return pause(); }
  if (G.paused) return;
  if (MOVES[key]) {
    stop();
    const n = G.size, c = Math.max(0, G.sel), [y, x] = MOVES[key];
    return select(((Math.floor(c / n) + y + n) % n) * n + (c % n + x + n) % n, true);
  }
  const digit = Number(/^(?:Digit|Numpad)([0-9])$/.exec(code)?.[1] ?? (/^[0-9]$/.test(key) ? key : NaN));
  if (digit >= 1 && digit <= G.size) { stop(); return put(digit); }
  if (key === 'Backspace' || key === 'Delete' || digit === 0) { stop(); return erase(); }
  if (code === 'KeyM') { stop(); G.memo = !G.memo; return paint(); }
  if (code === 'KeyH') { stop(); return $('sd-hint').disabled ? null : hint($('sd-hint')); }
}
// 다른 앱으로 나가면 판을 가리고 멈춘다.
function onVisibility() { if (document.hidden && G && !G.over) { pause(true); saveGame(); } }
