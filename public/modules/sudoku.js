import { api, sendFinish, esc, num, icon, toast, modal, buttonBusy, dialogOpen } from './ui.js';
import { coin } from './emblems.js';
import { playSound, unlockSound, preloadSound } from './sound.js';
import { coinShower } from './celebrate.js';
import { petDisplayName, petJosa } from './pet-moments.js';
import { gradeOfClass } from './school-classes.js';
import { SUDOKU, LEVELS, boxShape, peersOf, conflicts, remaining, isDone, dailyLevel, sudokuTime, slipped, grazed } from './sudoku-rules.js';
import { nextCell, walk, explain, unitsOf, unitName, josa } from './sudoku-logic.js';
import { LESSON } from './sudoku-lesson.js';
import { SUDOKU_SFX, sound, pop, wipe, shake, hop, reveal, fly, rise, stampIn, petSrc, reduced } from './sudoku-show.js';
import { draw, homeView, startLabel, recordsView, boardView, resultView } from './sudoku-views.js';

// V13.268 스도쿠(놀이터): 손맛 · 설명 힌트 · 연습판 · 완성 그림. 첫 화면 → 푸는 화면 → 완성 그림 → 결과.
// 문제 · 채점 · 시간 · 코인은 서버(server/sudoku.mjs). 서버 요청은 시작 · 힌트 · 끝(과 이어서 하기 · 순위 보기 GET)뿐이고
// 한 칸마다 보내지 않는다. 푸는 중인 판은 이 폰에 저장한다(학생 · 판마다 따로, 하루 지난 것은 지운다).
// 이 화면은 답을 받지 않는다: 겹친 숫자는 규칙으로만 표시하고, "상자 완성"은 숫자가 겹치지 않게 다 찼다는 뜻이다(맞았다는 뜻이 아니다).
// 화면 조각은 sudoku-views.js, 움직임 · 소리는 sudoku-show.js, 까닭 찾기는 sudoku-logic.js. 클래스는 sd-.

const PREFIX = 'sumus-sudoku:';
const SET_KEY = 'sumus-sudoku-set';
const UNDO_MAX = 200;
const HOLD_MS = 600;                // 길게 누르면 메모(V13.270: 380이면 천천히 누른 숫자가 메모가 됐다)
const IDLE_MS = 45000;              // 이만큼 가만히 있으면 펫이 힌트를 권한다(한 판에 두 번까지)
let W = null;                       // 화면: { A, exit, view, level, codes, … }
let G = null;                       // 하고 있는 판
let press = null;                   // 누르고 있는 칸 · 숫자(길게 누르기 · 여러 칸 고르기)
const root = () => document.getElementById('app');
const $ = id => document.getElementById(id);
const main = html => { const el = $('sd-main'); if (el) el.innerHTML = html; window.scrollTo(0, 0); };
const wait = ms => new Promise(done => { const cur = W; cur.timers.add(setTimeout(() => { if (W === cur) done(); }, ms)); });
const myPet = () => W.A.data.stats?.pet || { key: W.A.data.profile.avatar_key, form: 1 };
// 설정(이 폰에만): first 'cell' 칸 먼저 | 'digit' 숫자 먼저, tidy 메모 자동 정리, clock 시계 보기.
const SET = { first: 'cell', tidy: true, clock: true };
const readSet = () => { try { return { ...SET, ...JSON.parse(localStorage.getItem(SET_KEY) || '{}') }; } catch { return { ...SET }; } };
const writeSet = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(W.set)); } catch {} };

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
  if (!G || G.mode === 'lesson') return;
  const { id, mode, level, size, puzzle, values, notes, filled, hints, active, start, pending, met } = G;
  try { localStorage.setItem(keyOf(id), JSON.stringify({ id, mode, level, size, puzzle, values, notes, filled: [...filled], hints, active, start, pending, met })); } catch {}
}

/* ---------- 열기 · 닫기 ---------- */
// opts: { codes: 힌트 단어 범위, label: '24~25번', coming: 단어장이 아직 없음 }
export function openSudoku(A, exit, opts = {}) {
  closeAll();
  W = { A, exit, timers: new Set(), view: A.data.rewards?.sudoku || {}, level: dailyLevel(A.data.profile), codes: opts.codes || [], label: opts.label || '', coming: !!opts.coming, set: readSet() };
  A.screen = 'sudoku';
  root().innerHTML = `<div class="session-app sd-app" id="sd-app"><header class="sd-top"><button type="button" class="yb-back" data-sd="back" aria-label="나가기">${icon('back')}</button><strong id="sd-title">스도쿠</strong><span class="sd-top-side" id="sd-side"></span></header><main class="sd-main" id="sd-main"></main></div>`;
  root().onclick = onClick;
  root().onpointerdown = onDown; root().onpointermove = onMove; root().onpointerup = root().onpointercancel = onUp;
  root().oncontextmenu = e => { if (e.target.closest('.sd-play')) e.preventDefault(); };
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', saveGame);
  window.addEventListener('online', onOnline);
  W.clock = setInterval(tick, 1000);
  preloadSound(SUDOKU_SFX);
  home();
}
function closeAll() {
  if (!W) return;
  saveGame();
  clearInterval(W.clock);
  W.timers.forEach(clearTimeout);
  onUp();
  W.closeModal?.();
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('pagehide', saveGame);
  window.removeEventListener('online', onOnline);
  root().onclick = root().onpointerdown = root().onpointermove = root().onpointerup = root().onpointercancel = root().oncontextmenu = null;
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

/* ---------- 첫 화면 · 내 기록 ---------- */
function home() {
  saveGame(); G = null; W.sent = null; W.inBoard = false;
  $('sd-app').classList.remove('playing');
  top('스도쿠', wallet());
  const v = W.view, all = savedGames(), p = W.A.data.profile;
  main(homeView({ v, level: W.level, pet: myPet(), saved: v.free && all.find(s => s.id === v.free.id), pending: all.find(s => s.pending), codes: W.codes.length, label: W.label, coming: W.coming, grade: gradeOfClass(p.class_name) || '같은 학년', first: !v.games && !v.free && !v.daily?.live }));
}
function records() {
  W.inBoard = true;
  top('내 기록', wallet());
  main(recordsView({ v: W.view, pet: myPet() }));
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
    hints: r.hints || 0, question: r.question || null, active: ok ? Number(saved.active || 0) : 0, start: Date.now() - r.elapsed, met: ok ? saved.met || [] : [],
    sel: -1, multi: new Set(), held: 0, memo: false, undo: [], paused: false, over: false, tour: null, tickAt: Date.now(), touched: Date.now(), nudges: 0
  };
  for (const [c, v] of G.filled) { G.values[c] = v; G.notes[c] = 0; }
  G.sel = G.values.findIndex(v => !v);
  if (saved?.pending) G.pending = true;
  if (G.mode === 'free') W.level = G.level;
  const { h, w } = boxShape(G.size), L = LEVELS[G.level], keys = Array.from({ length: G.size }, (_, i) => i + 1), lesson = G.mode === 'lesson';
  $('sd-app').classList.add('playing');
  top(lesson ? '연습판' : G.mode === 'daily' ? '오늘의 스도쿠' : L.label, lesson ? '' : `<b class="sd-clock" id="sd-clock" role="timer" aria-label="걸린 시간"></b><button type="button" class="sd-pause" data-sd="settings" aria-label="설정">${draw('gear')}</button><button type="button" class="sd-pause" data-sd="pause" aria-label="잠깐 멈춤">${draw('pause')}</button>`);
  main(`<div class="sd-play n${G.size}" style="--n:${G.size}">
    <div class="sd-mate"><span class="sd-mate-pet" id="sd-pet"><img src="${petSrc(myPet())}" alt="${esc(petDisplayName(myPet()))}" draggable="false"></span><p id="sd-say" role="status"></p><span class="sd-lamps" id="sd-lamps" role="img" style="--w:${G.size / w}">${'<i></i>'.repeat(G.size)}</span></div>
    <div class="sd-boardbox" id="sd-box"><div class="sd-board n${G.size}" id="sd-board" role="grid" aria-label="스도쿠 판 ${G.size}줄 ${G.size}칸">${Array.from({ length: G.size }, (_, row) => `<div role="row" class="sd-line">${Array.from({ length: G.size }, (_, col) => `<button type="button" role="gridcell" data-sd="cell" data-c="${row * G.size + col}" tabindex="-1" class="${(col + 1) % w || col + 1 === G.size ? '' : 'br '}${(row + 1) % h || row + 1 === G.size ? '' : 'bb'}"></button>`).join('')}</div>`).join('')}</div><div class="sd-cover" id="sd-cover" hidden></div></div>
    <div class="sd-panel" id="sd-panel">
      <div class="sd-tools"><button type="button" data-sd="undo" id="sd-undo">${draw('undo')}<span>되돌리기</span></button><button type="button" data-sd="memo" id="sd-memo" aria-pressed="false">${icon('pen')}<span>메모</span></button>${lesson ? '' : `<button type="button" data-sd="first" id="sd-first"></button><button type="button" data-sd="hint" id="sd-hint"></button>`}</div>
      <div class="sd-keys n${G.size}" role="group" aria-label="숫자">${keys.map(d => `<button type="button" data-sd="key" data-d="${d}"><b>${d}</b><small></small></button>`).join('')}<button type="button" class="sd-erase" data-sd="erase" aria-label="지우기">${draw('erase')}<small>지우기</small></button></div>
      <p class="sd-pc">방향키로 옮기고 숫자를 눌러요 · 메모 Shift+숫자 · 지우기 Backspace<br>메모 켜기 M · 힌트 H · 멈춤 P · 되돌리기 Ctrl+Z</p>
    </div>
    <div class="sd-tour" id="sd-tour" hidden></div>
  </div>`);
  G.cells = [...document.querySelectorAll('#sd-board [data-c]')]; G.seen = [];
  G.keys = [...document.querySelectorAll('.sd-keys [data-d]')]; G.lamps = [...$('sd-lamps').children];
  G.full = fullUnits();
  paint(); clock(); saveGame();
  if (lesson) return teach(0);
  const left = G.values.filter(v => !v).length;
  say(ok && left < G.given.filter(v => !v).length ? `다시 만났네요! 빈칸 ${left}개 남았어요.` : `빈칸 ${left}개예요. 다 채우면 그림이 나타나요!`);
  if (G.pending) finish(true);
}

/* ---------- 옆에서 보는 펫 ---------- */
let poseTimer = 0;
function say(text, pose = '') {
  const el = $('sd-say'), pet = $('sd-pet'); if (!el || !G) return;
  el.textContent = text;
  const img = pet.firstElementChild;
  clearTimeout(poseTimer);
  img.src = petSrc(myPet(), pose);
  if (pose) { const cur = W; poseTimer = setTimeout(() => { if (W === cur && img.isConnected) img.src = petSrc(myPet()); }, 2600); W.timers.add(poseTimer); }
  if (pose === 'happy' || pose === 'cheer') { wipe(el); if (img.animate && !reduced()) img.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-18%) scale(1.05)', offset: .4 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.8,.4,1)' }); }
}

/* ---------- 그리기: 바뀐 칸만 ---------- */
const lit = () => G.tour?.scenes[G.tour.i] || G.look || null;    // 설명 장면 · 연습판에서 비추는 곳
function paint() {
  const { values, notes, size, sel, multi } = G, bad = conflicts(values, size), many = multi.size > 1, holding = W.set.first === 'digit' && G.held > 0;
  const near = sel >= 0 && !many && !holding ? new Set(peersOf(size)[sel]) : new Set(), same = holding ? G.held : sel >= 0 && !many ? values[sel] : 0;
  const L = lit(), area = L && new Set(L.area), marks = L && new Set(L.marks), beams = L && new Set(L.beams || []), hide = G.tour && !L?.target ? G.tour.cell : -1;
  G.cells.forEach((el, c) => {
    const v = c === hide ? 0 : values[c], fixed = !!G.given[c], hinted = G.filled.has(c), m = v || c === hide ? 0 : notes[c], picked = many ? multi.has(c) : c === sel && !holding;
    const cls = `${fixed ? 'given' : hinted ? 'hinted' : 'mine'}${L ? `${beams.has(c) && !marks.has(c) ? ' beam' : area.has(c) || marks.has(c) ? '' : ' dim'}${marks.has(c) ? ' mark' : ''}${c === (L.target ?? G.tour?.cell ?? L.cell) ? ' goal' : ''}` : `${picked ? ' sel' : near.has(c) ? ' near' : ''}${same && v === same && !picked ? ' same' : ''}`}${bad.has(c) && !G.tour ? ' bad' : ''}`;
    const on = same || 0, sign = `${cls}|${v}|${m}|${m ? on : 0}`;
    if (G.seen[c] === sign) return;
    G.seen[c] = sign;
    el.className = `${el.className.match(/\b(br|bb)\b/g)?.join(' ') || ''} ${cls}`.trim();
    const memo = m ? Array.from({ length: size }, (_, i) => i + 1).filter(d => m & (1 << d)) : [];
    el.innerHTML = v ? `<span>${v}</span>` : memo.length ? `<span class="sd-memo">${Array.from({ length: size }, (_, i) => `<i${on === i + 1 ? ' class="on"' : ''}>${memo.includes(i + 1) ? i + 1 : ''}</i>`).join('')}</span>` : '';
    el.setAttribute('aria-label', `${Math.floor(c / size) + 1}줄 ${c % size + 1}칸, ${v ? `${v}${fixed ? ' 문제 숫자' : hinted ? ' 힌트 숫자' : ''}` : memo.length ? `메모 ${memo.join(' ')}` : '빈칸'}${bad.has(c) ? ', 겹친 숫자' : ''}`);
    el.setAttribute('aria-selected', String(picked));
    el.tabIndex = c === sel ? 0 : -1;
  });
  const left = remaining(values, size);
  G.keys.forEach((el, i) => {
    const n = Math.max(0, left[i + 1]);
    el.classList.toggle('none', !n); el.classList.toggle('same', !holding && same === i + 1); el.classList.toggle('held', holding && G.held === i + 1);
    el.lastElementChild.textContent = n ? `${n}개` : '다 씀';
    el.setAttribute('aria-label', `${i + 1}, ${n ? `${n}개 남음` : '다 썼어요'}${holding && G.held === i + 1 ? ', 고른 숫자' : ''}`);
  });
  document.querySelector('.sd-erase').classList.toggle('held', W.set.first === 'digit' && G.held < 0);
  const done = unitsOf(size).filter(u => u.kind === 'box').map(u => G.full.has(`box${u.no}`));
  G.lamps.forEach((el, i) => el.classList.toggle('on', done[i]));
  $('sd-lamps').setAttribute('aria-label', `상자 ${size}개 가운데 ${done.filter(Boolean).length}개 채움`);
  $('sd-undo').disabled = !G.undo.length;
  const memo = $('sd-memo'); memo.setAttribute('aria-pressed', String(G.memo)); memo.lastElementChild.textContent = G.memo ? '메모 켜짐' : '메모';
  $('sd-panel').classList.toggle('memo', G.memo);
  if (G.mode === 'lesson') return;
  const first = $('sd-first'), byDigit = W.set.first === 'digit';
  first.innerHTML = `${draw(byDigit ? 'digit' : 'cell')}<span>${byDigit ? '숫자 먼저' : '칸 먼저'}</span>`; first.setAttribute('aria-label', `누르는 순서: ${byDigit ? '숫자 먼저' : '칸 먼저'}. 바꾸기`);
  const hint = $('sd-hint'), rest = SUDOKU.HINTS - G.hints;
  hint.classList.toggle('coming', W.coming);
  hint.innerHTML = `${icon('sparkle')}<span>${W.coming ? '준비 중' : G.question ? '단어 풀기' : `힌트 ${rest}`}</span>`;
  hint.setAttribute('aria-label', W.coming ? '힌트, 단어 준비 중' : `단어 힌트, ${rest}번 남음`);
  hint.disabled = !W.coming && !G.question && rest <= 0;
}
const playMs = () => G.mode === 'daily' ? Date.now() - G.start : G.active;
function clock() { const el = $('sd-clock'); if (el && G) { el.textContent = sudokuTime(playMs()); el.hidden = !W.set.clock; } }
function tick() {
  if (!G || G.over || G.mode === 'lesson') return;
  const now = Date.now();
  if (!G.paused) { G.active += Math.max(0, Math.min(5000, now - G.tickAt)); if (Math.floor(now / 1000) % 10 === 0) saveGame(); }
  G.tickAt = now;
  clock();
  if (active() && now - G.touched > IDLE_MS && G.nudges < 2) { G.nudges++; G.touched = now; say(W.coming || G.hints >= SUDOKU.HINTS ? '많이 채워진 줄이나 상자부터 볼까요?' : '막혔나요? 힌트를 누르면 쉬운 칸을 찾아 줄게요.', 'cheer'); }
}

/* ---------- 두기 ---------- */
const locked = c => c < 0 || !!G.given[c] || G.filled.has(c);
const active = () => G && !G.over && !G.paused && !G.tour;
const boxName = u => u.kind === 'box' ? '같은 상자' : unitName(u);
function fullUnits() { return new Set(unitsOf(G.size).filter(u => new Set(u.cells.map(c => G.values[c])).size === G.size && u.cells.every(c => G.values[c])).map(u => u.kind + u.no)); }
function select(c, focus = false) { if (!active() || lessonLocks(c)) return; G.sel = c; G.multi = new Set([c]); G.touched = Date.now(); paint(); if (focus) G.cells[c].focus({ preventScroll: true }); }
function change(cells, fn) {
  const before = [...new Set(cells)].map(c => [c, G.values[c], G.notes[c]]);
  fn();
  G.undo.push(before); if (G.undo.length > UNDO_MAX) G.undo.shift();
  G.touched = Date.now(); G.full = fullUnits();
  paint(); saveGame();
}
// 숫자를 두면 같은 줄 · 상자의 메모에서 그 숫자를 뺀다(되돌리면 메모도 돌아온다). 설정에서 끌 수 있다.
const clearNotes = (c, v) => { if (W.set.tidy) for (const p of peersOf(G.size)[c]) G.notes[p] &= ~(1 << v); };
// 메모 적기 · 빼기. 여러 칸이면 모두 있을 때만 빼고, 아니면 모두에 적는다.
function note(d, cells = G.multi.size > 1 ? [...G.multi] : [G.sel]) {
  if (!active()) return;
  const open = cells.filter(c => !locked(c) && !G.values[c]);
  if (!open.length) return toast('메모는 빈칸에 적을 수 있어요.');
  if (G.mode === 'lesson' && !lessonNote(d, open)) return;
  const all = open.every(c => G.notes[c] & (1 << d));
  sound.memo();
  change(open, () => { for (const c of open) G.notes[c] = all ? G.notes[c] & ~(1 << d) : G.notes[c] | (1 << d); });
  open.forEach(c => wipe(G.cells[c]));
  if (G.mode === 'lesson') lessonStep();
}
function put(d, c = G?.sel) {
  if (!active()) return;
  if (c < 0) return toast('칸을 먼저 골라 주세요.');
  if (G.memo || G.multi.size > 1) { if (!G.memo) say('여러 칸이라 메모로 적었어요. 숫자를 넣으려면 한 칸만 눌러 주세요.'); return note(d); }
  if (locked(c)) return shake(G.cells[c]);
  if (G.mode === 'lesson' && !lessonPut(d, c)) return;
  if (G.values[c] === d) return erase(c);
  const was = G.full, had = remaining(G.values, G.size)[d];
  change([c, ...peersOf(G.size)[c].filter(p => G.notes[p] & (1 << d))], () => { G.values[c] = d; G.notes[c] = 0; clearNotes(c, d); });
  pop(G.cells[c]);
  answer(c, d, was, had);
  if (G.mode === 'lesson') return lessonStep();
  checkEnd();
}
// 둔 다음의 반응: 겹침 → 어디와 겹쳤는지, 줄 · 상자가 다 참 → 차례로 톡톡, 한 숫자를 다 씀.
function answer(c, d, was, had) {
  const clash = peersOf(G.size)[c].filter(p => G.values[p] === d);
  if (clash.length) {
    sound.clash(); shake(G.cells[c]); shake(G.cells[clash[0]]);
    const u = unitsOf(G.size).find(x => x.cells.includes(c) && x.cells.includes(clash[0]));
    return say(`${boxName(u)}에 ${josa(d, '이/가')} 또 있어요.`, 'sad');
  }
  sound.put(d);
  const fresh = unitsOf(G.size).filter(u => u.cells.includes(c) && G.full.has(u.kind + u.no) && !was.has(u.kind + u.no)), left = G.values.filter(v => !v).length;
  if (!left) return;
  fresh.forEach(u => hop(u.cells, G.cells, c, G.size));
  if (fresh.some(u => u.kind === 'box')) { sound.box(); const n = [...G.full].filter(k => k.startsWith('box')).length; wipe(G.lamps[fresh.find(u => u.kind === 'box').no - 1]); return say(`상자 완성! ${n}개째예요.`, 'happy'); }
  if (fresh.length) { sound.line(); return say(`${unitName(fresh[0])}이 다 찼어요!`, 'happy'); }
  if (had === 1) { sound.digit(d); return say(`${josa(d, '을/를')} 모두 찾았어요!`, 'cheer'); }
  if (left <= 5) return say(left === 1 ? '마지막 한 칸이에요!' : `이제 ${left}칸 남았어요!`, 'cheer');
}
function erase(at) {
  if (!active()) return;
  const cells = (at !== undefined ? [at] : G.multi.size > 1 ? [...G.multi] : [G.sel]).filter(c => !locked(c) && (G.values[c] || G.notes[c]));
  if (!cells.length) return;
  sound.undo();
  change(cells, () => { for (const c of cells) if (G.values[c]) G.values[c] = 0; else G.notes[c] = 0; });
  cells.forEach(c => wipe(G.cells[c]));
}
function undo() {
  if (!active()) return;
  const last = G.undo.pop();
  if (!last) return;
  sound.undo();
  for (const [c, v, m] of last) if (!locked(c)) { G.values[c] = v; G.notes[c] = m; }
  if (!locked(last[0][0])) { G.sel = last[0][0]; G.multi = new Set([G.sel]); }
  G.full = fullUnits();
  paint(); saveGame();
  last.slice(0, 3).forEach(([c]) => wipe(G.cells[c]));
  if (G.mode === 'lesson') lessonStep();
}
function checkEnd() {
  if (G.values.some(v => !v)) return;
  if (!isDone(G.values, G.size)) return say('겹친 숫자가 있어요. 느낌표 칸을 살펴봐 주세요.', 'sad');
  finish();
}
function pause(on = !G?.paused) {
  if (!G || G.over || G.mode === 'lesson' || G.paused === on) return;
  if (on && G.tour) endTour();
  tick();
  G.paused = on; G.tickAt = G.touched = Date.now();
  const cover = $('sd-cover');
  $('sd-board').classList.toggle('hide', on);
  cover.hidden = !on;
  $('sd-panel').inert = on;
  if (on) { cover.innerHTML = `<img src="${petSrc(myPet())}" alt=""><b>잠깐 멈췄어요</b><p>${G.mode === 'daily' ? '오늘의 스도쿠는 멈춰도 시간이 계속 가요.' : '멈춘 동안은 시간이 가지 않아요.'}</p><button type="button" class="btn primary" data-sd="pause">계속하기</button>`; cover.querySelector('button').focus(); }
  else if (G.sel >= 0) G.cells[G.sel].focus({ preventScroll: true });
  saveGame();
}
function toggleFirst() { W.set.first = W.set.first === 'digit' ? 'cell' : 'digit'; writeSet(); G.held = 0; G.multi = new Set(); paint(); say(W.set.first === 'digit' ? '숫자를 고르고, 넣을 칸을 차례로 눌러요.' : '칸을 고르고, 넣을 숫자를 눌러요.'); }

/* ---------- 설정 ---------- */
function settings() {
  if (!G || G.over || G.tour) return;
  const S = W.set, row = (k, on, title, sub) => `<button type="button" role="switch" aria-checked="${on}" data-set="${k}"><span><b>${title}</b><small>${sub}</small></span><i></i></button>`;
  const box = dialog(`<div class="sd-ask sd-set"><h2>스도쿠 설정</h2>
    <div class="sd-seg" role="group" aria-label="누르는 순서">${[['cell', '칸 먼저', '칸을 고르고 숫자'], ['digit', '숫자 먼저', '숫자를 고르고 여러 칸']].map(([k, t, s]) => `<button type="button" data-first="${k}" aria-pressed="${S.first === k}">${draw(k)}<b>${t}</b><small>${s}</small></button>`).join('')}</div>
    <div class="sd-switches">${row('tidy', S.tidy, '메모 자동 정리', '숫자를 넣으면 겹치는 메모를 지워요')}${row('clock', S.clock, '시계 보기', '끄면 시간을 숨기고 풀어요')}</div>
    <button type="button" class="btn sd-wide" data-fill>빈칸에 들어갈 수 있는 숫자 모두 메모하기</button>
    <ul class="sd-tips"><li>숫자를 <b>길게 누르면</b> 메모가 돼요.</li><li>칸 먼저일 때 판 위에서 <b>밀면</b> 여러 칸을 골라 한꺼번에 메모해요.</li></ul></div>`, '스도쿠 설정');
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b || !G) return;
    if (b.dataset.first) { S.first = b.dataset.first; writeSet(); G.held = 0; paint(); box.querySelectorAll('[data-first]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
    if (b.dataset.set) { S[b.dataset.set] = !S[b.dataset.set]; writeSet(); b.setAttribute('aria-checked', String(S[b.dataset.set])); clock(); }
    if (b.dataset.fill !== undefined) { W.closeModal?.(); fillNotes(); }
  };
}
function fillNotes() {
  if (!active()) return;
  const open = G.values.map((v, c) => v ? -1 : c).filter(c => c >= 0);
  sound.memo();
  change(open, () => { for (const c of open) { let m = 0; for (let d = 1; d <= G.size; d++) if (!peersOf(G.size)[c].some(p => G.values[p] === d)) m |= 1 << d; G.notes[c] = m; } });
  say('메모를 채웠어요. 하나만 남은 칸을 찾아보세요.');
}

/* ---------- 단어 힌트 ---------- */
function hint(button) {
  if (!active()) return;
  if (W.coming) return toast('아직 단어장이 없어서 힌트는 준비 중이에요. 게임은 그대로 할 수 있어요.');
  if (G.question) return askHint();
  if (!W.codes.length) return toast('놀이터의 스도쿠 카드에서 힌트 단어를 먼저 골라 주세요.');
  const picked = !locked(G.sel) && !(W.set.first === 'digit' && G.held) ? G.sel : -1;
  // 쉬운 칸은 "맞게 둔 숫자"만 보고 고른다(잘못 둔 숫자에 기대면 까닭이 어긋난다). 힌트를 부를 때만 한 번 계산한다.
  const base = G.given.map((v, c) => v || G.filled.get(c) || 0), logic = walk(base, G.size).values, sure = G.values.map((v, c) => v === logic[c] ? v : 0), easy = nextCell(sure, G.size)?.cell ?? G.values.findIndex(v => !v);
  if (easy < 0 && picked < 0) return toast('힌트로 채울 빈칸이 없어요. 겹친 숫자를 먼저 살펴봐 주세요.');
  const box = dialog(`<div class="sd-ask"><h2>어떤 힌트를 볼까요?</h2><p>단어를 맞히면 숫자와 까닭을 알려 줘요. ${SUDOKU.HINTS - G.hints}번 남았어요.</p><div class="sd-kinds">
    ${easy >= 0 ? `<button type="button" data-cell="${easy}">${icon('sparkle')}<span><b>쉬운 칸 찾기</b><small>지금 풀 수 있는 칸을 까닭과 함께</small></span></button>` : ''}
    ${picked >= 0 ? `<button type="button" data-cell="${picked}">${draw('cell')}<span><b>고른 칸 채우기</b><small>${Math.floor(picked / G.size) + 1}줄 ${picked % G.size + 1}칸에 들어갈 숫자</small></span></button>` : ''}</div></div>`, '힌트 고르기');
  box.querySelectorAll('[data-cell]').forEach(b => { b.onclick = () => getWord(b, Number(b.dataset.cell)); });
}
async function getWord(button, cell) {
  const cur = W, game = G; buttonBusy(button);
  try {
    const r = await api('/games/sudoku/hint', { id: G.id, cell, range_codes: W.codes });
    if (W !== cur || G !== game) return;
    G.hints = r.hints; G.question = r.question; saveGame(); paint();
    if (!G.over) askHint();
  } catch (err) { if (W === cur && G === game) { buttonBusy(button, false); paint(); toast(err.message); } }
}
function askHint() {
  let then = null;
  const q = G.question, game = G, cur = W;
  const box = dialog(`<div class="sd-ask"><small>${q.n}번째 힌트 · 맞히면 숫자를 알려 줘요</small><h2 lang="${q.kind === 'mean2en' ? 'ko' : 'en'}">${esc(q.prompt)}</h2><p>${q.kind === 'mean2en' ? '이 뜻의 영어는?' : '이 단어의 뜻은?'}</p>
    <div class="sd-options">${q.options.map((o, i) => `<button type="button" data-i="${i}"><span>${esc(o)}</span></button>`).join('')}</div><div class="sd-ask-foot" role="status"></div></div>`, '단어 힌트', () => { if (then && G === game && W === cur) then(); });
  const foot = box.querySelector('.sd-ask-foot'), buttons = [...box.querySelectorAll('[data-i]')];
  const reply = async pick => {
    buttons.forEach(b => { b.disabled = true; });
    foot.textContent = '확인하는 중…';
    let r;
    try { r = await api('/games/sudoku/hint', { id: game.id, n: q.n, pick, board: game.values.join('') }); }
    catch (err) {
      if (W !== cur || G !== game) return;
      foot.innerHTML = `<p>${esc(err.message)}</p><button type="button" class="btn primary">다시 보내기</button>`;
      foot.querySelector('button').onclick = () => reply(pick);
      return;
    }
    if (W !== cur || G !== game) return;
    const right = q.options[r.answer];
    G.met = [...G.met, { en: q.kind === 'mean2en' ? right : q.prompt, ko: q.kind === 'mean2en' ? q.prompt : right, ok: r.ok }].slice(-SUDOKU.HINTS);
    G.question = null; G.hints = r.hints; G.touched = Date.now();
    buttons[r.answer].classList.add('right'); buttons[r.answer].insertAdjacentHTML('beforeend', '<em>정답</em>');
    if (!r.ok) { buttons[pick]?.classList.add('wrong'); buttons[pick]?.insertAdjacentHTML('beforeend', '<em>고른 답</em>'); }
    playSound(r.ok ? 'type-ok' : 'type-wrong');
    if (r.ok) then = tourFor(r);
    paint(); saveGame();
    foot.innerHTML = `<p>${r.ok ? '맞았어요! 이제 까닭을 같이 볼까요?' : '아쉬워요. 단어를 기억해 두세요. 이번 힌트는 쓸 수 없어요.'}</p><button type="button" class="btn primary">${r.ok ? '숫자 보러 가기' : '계속하기'}</button>`;
    const go = foot.querySelector('button'); go.onclick = () => W?.closeModal?.(); if (box.isConnected) go.focus();
    // 창을 먼저 닫았으면 바로 이어서 보여 준다.
    if (r.ok && !box.isConnected) then();
  };
  buttons.forEach(b => { b.onclick = () => reply(Number(b.dataset.i)); });
}
// 맞힌 힌트: 숫자는 바로 판에 넣어 저장하고(나가도 남는다), 까닭을 한 장면씩 보여 준 다음 마지막에 나타나게 한다.
function tourFor(r) {
  const wrong = (r.wrong || []).filter(c => !locked(c) && G.values[c]), scenes = [];
  if (wrong.length) {
    scenes.push({ text: `표시한 숫자${wrong.length > 1 ? ` ${wrong.length}개` : ''}는 자리가 잘못됐어요. 지우고 다시 생각해 봐요.`, area: wrong, marks: wrong, keep: wrong.map(c => [c, G.values[c]]) });
    for (const c of wrong) G.values[c] = 0;
  }
  const why = explain(G.values, G.size, r.cell, r.value);
  if (why) scenes.push(...why.scenes);
  else scenes.push({ text: `이 칸은 다른 칸을 더 채워야 까닭이 보여요. 이번에는 답만 알려 줄게요. ${r.value}!`, area: [r.cell, ...peersOf(G.size)[r.cell]], marks: [], target: r.cell });
  G.filled.set(r.cell, r.value); G.values[r.cell] = r.value; G.notes[r.cell] = 0; clearNotes(r.cell, r.value);
  G.undo = G.undo.map(step => step.filter(([c]) => c !== r.cell)).filter(step => step.length);
  G.full = fullUnits(); G.sel = r.cell; G.multi = new Set([r.cell]);
  G.tour = { cell: r.cell, value: r.value, scenes, i: 0 };
  return () => showScene(0);
}
function showScene(i) {
  if (!G?.tour) return;
  const T = G.tour, S = T.scenes[i], last = i === T.scenes.length - 1, el = $('sd-tour');
  T.i = i;
  $('sd-board').classList.add('spot');
  $('sd-panel').inert = true; $('sd-panel').classList.add('away');
  paint();
  for (const [c, v] of S.keep || []) { G.cells[c].innerHTML = `<span>${v}</span>`; G.seen[c] = ''; shake(G.cells[c]); }
  S.marks.forEach(c => pop(G.cells[c]));
  if (S.target !== undefined) { sound.box(); pop(G.cells[T.cell]); } else playSound('card-flip', { gain: .8 });
  el.hidden = false;
  el.innerHTML = `<div class="sd-tour-dots" aria-hidden="true">${T.scenes.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><p role="status">${esc(S.text)}</p><div class="sd-row">${i ? '<button type="button" class="btn" data-sd="scene" data-i="' + (i - 1) + '">이전</button>' : ''}<button type="button" class="btn primary" data-sd="scene" data-i="${i + 1}">${last ? '알겠어요' : '다음'}</button></div>`;
  say(last ? '이제 비슷한 칸을 찾아보세요!' : '판을 함께 볼까요?', last ? 'happy' : '');
  el.querySelector('.primary').focus({ preventScroll: true });
}
function endTour() {
  G.tour = null; G.touched = Date.now();
  $('sd-board').classList.remove('spot');
  $('sd-tour').hidden = true;
  $('sd-panel').inert = false; $('sd-panel').classList.remove('away');
  paint(); saveGame(); checkEnd();
}

/* ---------- 연습판(sudoku-lesson.js): 서버에 보내지 않는다 ---------- */
function lesson() {
  saveGame(); W.inBoard = false;
  play({ id: 'lesson', mode: 'lesson', level: 'easy', size: 6, puzzle: LESSON.puzzle, elapsed: 0 });
}
const stepNow = () => G?.mode === 'lesson' ? LESSON.steps[G.step] : null;
const lessonLocks = c => { const s = stepNow(); return !!s && !s.free && c !== s.cell; };
function teach(i) {
  const s = LESSON.steps[i]; G.step = i; G.memo = false;
  if (s.free) { G.look = null; G.sel = G.values.findIndex(v => !v); }
  else {
    const u = unitsOf(6).find(x => x.kind === s.look && x.cells.includes(s.cell));
    G.look = { area: u ? u.cells : [s.cell, ...peersOf(6)[s.cell]], marks: s.marks || [], cell: s.cell }; G.sel = s.cell;
  }
  G.multi = new Set([G.sel]);
  $('sd-board').classList.toggle('spot', !s.free);
  paint();
  say(s.text, i ? 'cheer' : '');
}
function lessonPut(d, c) {
  const s = stepNow(), right = Number(LESSON.solution[c]);
  if (s.memo) { say('아직 정할 수 없는 칸이에요. 메모를 켜고 1과 3을 적어 볼까요?'); return false; }
  if (d === right) return true;
  const twin = peersOf(6)[c].find(p => G.values[p] === d), u = twin === undefined ? null : unitsOf(6).find(x => x.cells.includes(c) && x.cells.includes(twin));
  sound.clash(); shake(G.cells[c]); if (twin !== undefined) shake(G.cells[twin]);
  say(u ? `${boxName(u)}에 ${josa(d, '이/가')} 벌써 있어요. 다른 숫자를 찾아봐요.` : `${josa(d, '은/는')} 다른 칸에 들어가야 해요. 줄과 상자를 다시 살펴봐요.`, 'sad');
  return false;
}
function lessonNote(d, open) {
  const s = stepNow();
  if (s.free || (s.memo && s.memo.includes(d) && open.every(c => c === s.cell))) return true;
  sound.clash(); say(s.memo ? '이 칸에는 1과 3만 적어 볼까요?' : '지금은 숫자를 바로 넣어 볼까요? 메모를 끄고 눌러 주세요.', 'sad');
  return false;
}
function lessonStep() {
  const s = stepNow(), done = s.free ? false : s.memo ? s.memo.every(d => G.notes[s.cell] & (1 << d)) : G.values[s.cell] === Number(LESSON.solution[s.cell]);
  if (done) return teach(G.step + 1);
  if (s.free && G.values.every(Boolean)) lessonEnd();
}
async function lessonEnd() {
  const game = G, cur = W; G.over = true; $('sd-panel').inert = true;
  say('해냈어요!', 'happy');
  await reveal({ box: $('sd-box'), cells: G.cells, size: 6, from: G.sel, kind: 'easy', pet: myPet(), sleep: wait });
  if (W !== cur || G !== game) return;
  $('sd-panel').classList.add('away');
  const el = $('sd-tour'); el.hidden = false;
  el.innerHTML = `<p><b>연습 끝!</b> 가로줄, 세로줄, 상자만 기억하면 돼요. 이제 진짜 판을 풀어 볼까요?</p><div class="sd-row"><button type="button" class="btn" data-sd="home">첫 화면</button><button type="button" class="btn primary" data-sd="easy">쉬움 시작하기</button></div>`;
}

/* ---------- 끝 ---------- */
async function finish(again = false) {
  const game = G, cur = W, last = Math.max(0, G.sel);
  if (G.paused) pause(false);
  tick(); G.over = true; G.pending = true; G.multi = new Set(); saveGame();
  const body = { id: G.id, board: G.values.join(''), play_ms: Math.round(G.active) };
  $('sd-panel').inert = true;
  if (!again) { say('모두 채웠어요!', 'happy'); $('sd-app').classList.add('ending'); }
  // 결과를 먼저 보내고, 답이 오면 판을 뒤집는다: 맞지 않은 판에서 완성 연출이 나오지 않는다.
  const res = await send(body);
  if (W !== cur || G !== game) return;
  if (!again && !res.error && res.reason !== 'stale') {
    await reveal({ box: $('sd-box'), cells: G.cells, size: G.size, from: last, kind: G.mode === 'daily' ? 'daily' : G.level, pet: myPet(), sleep: wait });
    if (W !== cur || G !== game) return;
  }
  settle(res, body);
}

// 같은 번호로 다시 보낸다(공용 sendFinish: 끊기면 두 번 더): 서버가 영수증으로 같은 답을 주므로 코인은 한 번만 들어온다.
const send = body => sendFinish('/games/sudoku/finish', body);
function settle(res, body) {
  $('sd-app').classList.remove('ending');
  if (res.error && res.status === 409) { G.over = false; G.pending = false; $('sd-panel').inert = false; G.tickAt = Date.now(); saveGame(); return say(res.error, 'sad'); }
  if (res.resend) { W.sent = body; return failed(res.error); }
  W.sent = null;
  dropGame(body.id);
  const mode = G.mode, words = G.met, from = $('sd-box')?.getBoundingClientRect(); G = null;
  if (res.error) { toast(res.error); setView({ ...W.view, ...(mode === 'free' ? { free: null } : { daily: { ...W.view.daily, live: null } }) }); return home(); }
  if (res.stats) Object.assign(W.A.data.stats ||= {}, res.stats);
  if (typeof res.points_balance === 'number') W.A.data.stats.points_balance = res.points_balance;
  setView(res.sudoku);
  result(res, words, from);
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
function result(res, words, from) {
  const daily = res.mode === 'daily';
  $('sd-app').classList.remove('playing');
  top('스도쿠', wallet());
  main(resultView({ res, v: W.view, pet: myPet(), petWith: petJosa(petDisplayName(myPet()), '과', '와'), words }));
  fly($('sd-frame'), from);
  rise([...document.querySelectorAll('.sd-result>.sd-card,.sd-end')]);
  if (res.record && !res.first) playSound('tm-record');
  if (res.coins) { playSound('coins', { at: .5 }); if (!reduced()) coinShower($('sd-app'), 14); }
  if (daily) { stampIn(document.querySelector('.sd-result .today img')); showRank(); }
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
  try { html = boardView(await api(`/games/sudoku/board${back ? '?day=yesterday' : ''}`), back); }
  catch (err) { html = `<p class="sd-empty">${esc(err.message)}</p><button type="button" class="btn sd-wide" data-sd="board" data-back="${back}">다시 불러오기</button>`; }
  if (W !== cur || W.turn !== turn || !W.inBoard || !document.querySelector('.sd-rank')) return;
  document.querySelector('.sd-rank').innerHTML = tabs + html;
}

/* ---------- 입력 ---------- */
// 손가락: 칸은 누르는 순간 고른다(기다림 없음). 칸 먼저일 때 밀면 여러 칸, 숫자(또는 숫자 먼저일 때 칸)를 길게 누르면 메모.
function hold(kind, value) { const p = press; p.timer = setTimeout(() => { if (press !== p || !active()) return; p.long = true; const was = G.undo.at(-1); if (kind === 'key') { if (G.sel >= 0) note(value); } else note(G.held, [value]); if (G.mode !== 'lesson' && G.undo.at(-1) !== was) say('길게 눌러서 메모로 적었어요.'); }, HOLD_MS); }
function onDown(e) {
  if (W) W.last = null;
  if (!active() || e.button) return;
  const b = e.target.closest('[data-c],[data-d]'); if (!b) return;
  clearTimeout(press?.timer);
  const byDigit = W.set.first === 'digit' && G.mode !== 'lesson';
  if (b.dataset.d) { press = W.last = { key: Number(b.dataset.d), x: e.clientX, y: e.clientY }; if (!byDigit) hold('key', press.key); return; }
  const c = Number(b.dataset.c); press = W.last = { cell: c };
  if (byDigit && G.held) { Object.assign(press, { fill: true, x: e.clientX, y: e.clientY, w: b.getBoundingClientRect().width }); if (G.held > 0) hold('cell', c); return; }
  if (b.hasPointerCapture?.(e.pointerId)) b.releasePointerCapture(e.pointerId);
  select(c); Object.assign(press, { drag: G.mode !== 'lesson', x: e.clientX, y: e.clientY, at: Date.now(), w: G.cells[c].getBoundingClientRect().width });
}
function onMove(e) {
  if (!press?.drag || !active()) return;
  // 손가락은 누르는 동안 조금 미끄러진다. 칸 경계 가까이에서 옆 칸을 스친 것은 여러 칸 고르기가 아니다.
  if (!press.moved && slipped(e.clientX - press.x, e.clientY - press.y, press.w)) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#sd-board [data-c]'); if (!el) return;
  const c = Number(el.dataset.c);
  if (c === press.cell && !press.moved) return;
  if (G.multi.has(c)) return;
  press.moved = true; G.multi.add(c); G.sel = c; paint();
}
function onUp(e) {
  if (!press) return;
  clearTimeout(press.timer);
  // 숫자는 손을 떼는 순간 넣는다: 판을 빠르게 민 바로 다음에는 브라우저가 첫 click을 삼킨다. 뒤따라 오는 click은 onClick이 건너뛴다.
  if (e?.type === 'pointerup' && press.key && (press.long || Math.hypot(e.clientX - press.x, e.clientY - press.y) < 30)) { press.done = true; if (!press.long) { unlockSound(); keyTap(press.key); } }
  // 숫자 먼저: 손가락이 조금 미끄러지면 브라우저가 click을 안 보낸다. 칸도 손을 떼는 순간 채운다.
  if (e?.type === 'pointerup' && press.fill && !press.long && slipped(e.clientX - press.x, e.clientY - press.y, press.w)) { press.done = true; unlockSound(); fillHeld(press.cell); }
  if (press.moved && G && grazed(G.multi.size, Date.now() - press.at)) { press.moved = false; if (active()) select(press.cell); } if (press.moved && G) say(`${G.multi.size}칸을 골랐어요. 숫자를 누르면 함께 메모해요.`); const p = press; setTimeout(() => { if (press === p) press = null; }, 60);
}
function keyTap(d) {
  if (!active()) return;
  if (W.set.first === 'digit' && G.mode !== 'lesson') { G.held = G.held === d ? 0 : d; G.multi = new Set(); sound.put(d); return paint(); }
  put(d);
}
function fillHeld(c) { if (!active() || !G.held) return; G.sel = c; G.multi = new Set([c]); return G.held < 0 ? erase(c) : put(G.held, c); }
function onClick(event) {
  const b = event.target.closest('[data-sd]');
  if (!b || b.disabled || !W) return;
  unlockSound();
  const d = b.dataset, p = event.detail ? W.last : null;   // 이 클릭을 만든 누르기(키보드 · 화면 낭독기는 detail 0)
  if (d.sd === 'cell') {
    if (p?.long || p?.moved || p?.done) return;
    // 누르다 살짝 미끄러지면 click은 옆 칸에서 난다. 늘 처음 누른 칸을 쓴다.
    const c = p?.cell ?? Number(d.c);
    if (G?.held && W.set.first === 'digit' && active()) return fillHeld(c);
    return p ? undefined : select(c);
  }
  if (d.sd === 'key') {
    if (p?.long || p?.done) return;   // 손가락 · 마우스는 onUp에서 이미 넣었다
    return keyTap(Number(d.d));
  }
  if (d.sd === 'erase') { if (W.set.first === 'digit' && active() && G.mode !== 'lesson') { G.held = G.held < 0 ? 0 : -1; return paint(); } return erase(); }
  if (d.sd === 'undo') return undo();
  if (d.sd === 'memo') { if (active()) { G.memo = !G.memo; paint(); } return; }
  if (d.sd === 'first') return active() ? toggleFirst() : null;
  if (d.sd === 'settings') return settings();
  if (d.sd === 'scene') { if (!G?.tour) return; const i = Number(d.i); return i >= G.tour.scenes.length ? endTour() : showScene(i); }
  if (d.sd === 'hint') return hint(b);
  if (d.sd === 'pause') return pause();
  if (d.sd === 'back') { if (G || W.inBoard) return home(); return leave(); }
  if (d.sd === 'home' || d.sd === 'again') return d.sd === 'again' ? startFree(b) : home();
  if (d.sd === 'easy') { W.level = 'easy'; return startFree(b); }
  if (d.sd === 'lesson') return lesson();
  if (d.sd === 'records') return records();
  if (d.sd === 'board') return board(Number(d.back || 0));
  if (d.sd === 'level') { W.level = d.k; sound.put({ easy: 1, normal: 3, hard: 5 }[d.k]); document.querySelectorAll('.sd-level').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('sd-start-label').textContent = startLabel(W.level, !!W.view.free); return; }
  if (d.sd === 'start') return startFree(b);
  if (d.sd === 'daily') return startDaily(b);
  if (d.sd === 'resume') return resume(b, W.view.free.id);
  if (d.sd === 'retry') return retry(b);
  if (d.sd === 'resend') { const s = loadGame(d.id); if (!s) return home(); return play({ ...s, elapsed: Date.now() - s.start }, s); }
}
const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
// 키보드는 누르는 순서 설정과 상관없이 늘 고른 칸에 넣는다.
function onKey(event) {
  if (!G || G.over || dialogOpen() || event.altKey) return;
  const key = event.key, code = event.code, stop = () => event.preventDefault();
  if ((event.ctrlKey || event.metaKey)) { if (code === 'KeyZ') { stop(); undo(); } return; }
  if (code === 'KeyP') { stop(); return pause(); }
  if (G.paused) return;
  if (G.tour) { if (key === 'Escape') { stop(); endTour(); } return; }
  if (MOVES[key]) {
    stop();
    const n = G.size, c = Math.max(0, G.sel), [y, x] = MOVES[key], to = ((Math.floor(c / n) + y + n) % n) * n + (c % n + x + n) % n;
    G.held = 0;
    if (event.shiftKey && G.mode !== 'lesson') { G.multi.add(to); G.sel = to; return paint(); }
    return select(to, true);
  }
  const digit = Number(/^(?:Digit|Numpad)([0-9])$/.exec(code)?.[1] ?? (/^[0-9]$/.test(key) ? key : NaN));
  if (digit >= 1 && digit <= G.size) { stop(); return event.shiftKey ? note(digit) : put(digit); }
  if (key === 'Backspace' || key === 'Delete' || digit === 0) { stop(); return erase(); }
  if (code === 'KeyM') { stop(); G.memo = !G.memo; return paint(); }
  if (code === 'KeyH' && $('sd-hint')) { stop(); return $('sd-hint').disabled ? null : hint($('sd-hint')); }
}
// 다른 앱으로 나가면 판을 가리고 멈춘다.
function onVisibility() { if (document.hidden && G && !G.over) { pause(true); saveGame(); } }
