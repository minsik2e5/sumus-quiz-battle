// 단어 시험지 인쇄: 지금 고른 단어로 A4 시험지·답지를 만들어 바로 인쇄한다 (서버를 거치지 않고 이 화면에서만 만든다)
//  · openSheet(box, { words, title, range, className }) — box(.tv-modal) 안에 설정 + 미리보기를 연다
//  · 같은 시험 번호(seed)면 문제 순서가 늘 같아서, 시험지와 답지를 따로 뽑아도 짝이 맞는다
import { $, $$, esc, clamp, lsGet, lsSet } from './util.js';
import { icon } from './ic.js';

const DIRS = [['en', '영어 → 뜻'], ['ko', '뜻 → 영어'], ['mix', '섞어서']];
const COUNTS = [20, 30, 40, 50, 100, 0];   // 0 = 전부
const OPT_KEY = 'wr.sheet';
const PAGE_ROWS = 25;                      // 한 줄(세로 칸)에 들어가는 최대 문제 수 → 한 장 50문제
const newSeed = () => 1000 + Math.floor(Math.random() * 9000);
let seed = newSeed();

/** 시드로 늘 같은 순서를 만드는 난수 (mulberry32) */
function rngOf(s) {
  let a = s >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffled(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** 고른 단어 → 문제 목록 [{ q, a, dir }] */
export function makeItems(words, { dir = 'en', count = 40, order = 'mix', seed: s = 1 } = {}) {
  const seen = new Set(), uniq = [];
  for (const w of words) { const k = String(w.word).trim().toLowerCase() + '|' + String(w.meaning).trim(); if (!w.word || !w.meaning || seen.has(k)) continue; seen.add(k); uniq.push(w); }
  const rng = rngOf(s), n = count > 0 ? Math.min(count, uniq.length) : uniq.length;
  const idx = shuffled(uniq.map((_, i) => i), rng).slice(0, n);
  if (order !== 'mix') idx.sort((a, b) => a - b);
  // 섞어서: 절반은 영어→뜻, 절반은 뜻→영어
  const flip = dir === 'mix' ? shuffled(idx.map((_, i) => i % 2 === 1), rng) : null;
  return idx.map((i, k) => { const w = uniq[i], d = flip ? (flip[k] ? 'ko' : 'en') : dir; return d === 'ko' ? { q: w.meaning, a: w.word, dir: 'ko' } : { q: w.word, a: w.meaning, dir: 'en' }; });
}

/** 문제 목록 → A4 쪽 HTML 배열 */
function pagesHtml(items, { title, range, className, seed: s, answer }) {
  const per = PAGE_ROWS * 2, total = Math.max(1, Math.ceil(items.length / per)), out = [];
  for (let p = 0; p < total; p++) {
    const part = items.slice(p * per, (p + 1) * per);
    const left = items.length <= per ? Math.ceil(part.length / 2) : Math.min(PAGE_ROWS, part.length);
    const h = items.length <= per ? clamp(243 / Math.max(1, left), 9.2, 13.5) : 9.72;   // 문제가 적으면 칸을 넉넉하게
    const row = (it, k) => `<div class="sh-r ${it.dir}" style="height:${h.toFixed(2)}mm"><i>${p * per + k + 1}</i><span class="sh-q">${esc(it.q)}</span><span class="sh-a">${answer ? esc(it.a) : ''}</span></div>`;
    out.push(`<section class="sh-page${answer ? ' ans' : ''}">
      <header><div class="sh-t"><b>${esc(title || '단어 시험')}${answer ? '<em>답지</em>' : ''}</b><span>${esc(range || '')}</span></div>
      ${answer ? '' : `<div class="sh-n"><span>반 <u>${esc(className || '')}</u></span><span>이름 <u class="nm"></u></span><span>점수 <u></u> / ${items.length}</span></div>`}</header>
      <div class="sh-cols"><div>${part.slice(0, left).map(row).join('')}</div><div>${part.slice(left).map((it, k) => row(it, left + k)).join('')}</div></div>
      <footer><span>시험 번호 ${s}</span><span>${p + 1} / ${total}</span></footer></section>`);
  }
  return out;
}

/** 칸보다 긴 글은 들어갈 때까지 글자를 줄인다 (화면에 놓인 요소만) */
function fit(rootEl) {
  for (const el of $$('.sh-q, .sh-a', rootEl)) {
    if (!el.textContent) continue;
    const max = el.parentElement.clientHeight;
    let s = 11.5;
    while (s > 6.5 && (el.scrollHeight > max || el.scrollWidth > el.clientWidth + 1)) { s -= 0.5; el.style.fontSize = s + 'pt'; }
  }
}

export function openSheet(box, { words, title = '단어 시험', range = '', className = '', onToast } = {}) {
  const O = { dir: 'en', count: 40, order: 'mix', ...(lsGet(OPT_KEY, null) || {}) };
  if (!DIRS.some((d) => d[0] === O.dir)) O.dir = 'en';
  if (!COUNTS.includes(O.count)) O.count = 40;
  const T = { title, range };
  // 인쇄 전용 자리: body 바로 아래 (빔 화면은 확대·축소 틀 안에 있어서 그대로 인쇄하면 잘린다)
  let pr = document.getElementById('sheetPrint');
  if (!pr) { pr = document.createElement('div'); pr.id = 'sheetPrint'; pr.setAttribute('aria-hidden', 'true'); document.body.appendChild(pr); }
  const uniqN = makeItems(words, { count: 0 }).length;
  const chip = (k, v, l, dis) => `<button class="kc ${O[k] === v ? 'on' : ''}" data-sh="${k}" data-v="${v}" ${dis ? 'disabled' : ''}>${l}</button>`;

  box.hidden = false;
  box.innerHTML = `
    <div class="card sheet-box" role="dialog" aria-label="단어 시험지 인쇄">
      <div class="shb-l">
        <h2>${icon('file-text')}단어 시험지</h2>
        <label>제목<input id="shTitle" maxlength="40"></label>
        <label>범위<input id="shRange" maxlength="120"></label>
        <div class="shb-g"><span>문제</span><div id="shDir"></div></div>
        <div class="shb-g"><span>문제 수</span><div id="shCnt"></div></div>
        <div class="shb-g"><span>순서</span><div id="shOrd"></div></div>
        <button class="shb-re" data-sh="re">${icon('refresh')}문제 다시 섞기</button>
        <div class="shb-b">
          <button class="btn pink" data-sh="print">시험지 인쇄</button>
          <button class="btn sky" data-sh="answer">답지 인쇄</button>
          <button class="btn ghost" data-sh="close">닫기</button>
        </div>
      </div>
      <div class="shb-r"><div class="shb-pv" id="shPv"></div><p id="shInfo"></p></div>
    </div>`;
  $('#shTitle', box).value = T.title; $('#shRange', box).value = T.range;

  let items = [];
  const opt = () => ({ ...T, className, seed });
  function chips() {
    $('#shDir', box).innerHTML = DIRS.map(([v, l]) => chip('dir', v, l)).join('');
    $('#shCnt', box).innerHTML = COUNTS.filter((n) => !n || n < uniqN).map((n) => chip('count', n, n ? `${n}개` : `전부 (${uniqN}개)`)).join('');
    if (O.count >= uniqN) $('#shCnt [data-v="0"]', box)?.classList.add('on');
    $('#shOrd', box).innerHTML = chip('order', 'mix', '섞기') + chip('order', 'book', '책 순서');
  }
  function paint() {
    items = makeItems(words, { ...O, seed });
    const q = pagesHtml(items.slice(0, PAGE_ROWS * 2), { ...opt(), answer: false })[0];
    const pages = Math.max(1, Math.ceil(items.length / (PAGE_ROWS * 2)));
    // 첫 장만 미리 보여 준다
    const pv = $('#shPv', box);
    pv.innerHTML = q.replace(/(점수 <u><\/u> \/ )\d+/, `$1${items.length}`).replace('1 / 1</span></footer>', `1 / ${pages}</span></footer>`);
    const side = pv.parentElement;   // 남는 높이에 맞춰 크게 (296.5mm = 1120.6px)
    side.style.setProperty('--pz', clamp((side.clientHeight - 44) / 1120.6, .4, 1).toFixed(3));
    fit(pv);
    $('#shInfo', box).textContent = `${items.length}문제 · 시험지 ${pages}장 · 답지 ${pages}장`;
  }
  async function print(answer) {
    try { await document.fonts.ready; } catch { /* */ }
    pr.innerHTML = pagesHtml(items, { ...opt(), answer }).join('');
    fit(pr);
    const old = document.title;
    document.title = `${T.title || '단어 시험'}${answer ? ' 답지' : ''} ${seed}`;   // PDF 로 저장할 때 파일 이름
    document.documentElement.classList.add('sheet-print');
    try { window.print(); } catch { onToast?.('이 기기에서는 인쇄 창을 열 수 없어요'); }
    document.title = old;
  }
  function close() {
    box.hidden = true; box.innerHTML = ''; box.onclick = box.oninput = null; pr.innerHTML = '';
    document.documentElement.classList.remove('sheet-print');
    document.removeEventListener('keydown', onKey, true);
  }
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.target.closest?.('input')) e.stopPropagation(); };
  document.addEventListener('keydown', onKey, true);
  box.oninput = (e) => {
    if (e.target.id === 'shTitle') T.title = e.target.value.trim(); else if (e.target.id === 'shRange') T.range = e.target.value.trim(); else return;
    paint();
  };
  box.onclick = (e) => {
    if (e.target === box) return close();
    const b = e.target.closest('[data-sh]'); if (!b || b.disabled) return;
    const k = b.dataset.sh;
    if (k === 'close') return close();
    if (k === 'print' || k === 'answer') { print(k === 'answer'); return; }
    if (k === 're') seed = newSeed();
    else { O[k] = k === 'count' ? +b.dataset.v : b.dataset.v; lsSet(OPT_KEY, O); chips(); }
    paint();
  };
  chips(); paint();
  document.fonts?.ready?.then(() => { if (!box.hidden && $('#shPv', box)) paint(); });
}
