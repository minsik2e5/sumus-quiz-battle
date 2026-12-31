// V13.272 화면 고르기 공통 기능: 학생이 화면마다 "원래 · A · B" 중에 고른다(저장은 서버의 내 프로필이라 폰을 바꿔도 따라온다).
//
// 쓰는 법(놀이터는 arcade.js 맨 위를 보면 된다)
//   1) 등록(파일 맨 위에서 한 번). 등록한 화면만 나 → 계정 · 설정 "화면 모양"에 나온다.
//      registerScreen('study', { title: '학습', names: { o: '원래', a: '…', b: '…' },
//        shots: { o: '/assets/screens/study-o.webp', a: …, b: … },          // 300×420쯤 작은 그림
//        views: { a: '/screens/study-a.js', b: '/screens/study-b.js' },     // 고른 안만 불러온다
//        css: { a: '/screens/study-a.css', b: '/screens/study-b.css' } });
//   2) 그릴 때: const v = screenView(A, 'study', 다시그리기);
//        v === null → 원래 화면, v === 'loading' → screenLoading(), 그 밖은 불러온 모듈(그 안의 그리는 함수를 부른다).
//   3) 첫 화면 위에 screenMoodCard(A, 'study')를 붙이면 고른 지 3일 뒤 한 번 묻는다.
//   4) 그 화면에 들어왔을 때 askScreen(A, 'study', () => 지금도 그 첫 화면인지)를 부르면 처음 한 번만 묻는다.
// 2주 뒤 하나만 남길 때 지울 곳은 CHANGES_v13.272.0.md에 있다.
import { api, esc, toast } from './ui.js';
import { openSheet } from './sheet.js';
import { SCREEN_VIEWS, SCREEN_MOODS, screenOf, pickedView, askedBefore, moodDue } from './screen-choice-rules.js';

const screens = new Map(), loaded = new Map();
export function registerScreen(key, def) { screens.set(key, def); }
export const registeredScreens = () => [...screens.keys()];
export const screenNow = (A, key) => pickedView(screenOf(A.data?.profile, key)) || 'o';
const serverNow = A => Number(A.data?.server_time) || Date.now();

/* ---------- 고른 안만 불러오기 ---------- */
function loadCss(href) {
  if (!href || document.querySelector(`link[data-screen-css="${href}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: resolve });
    link.dataset.screenCss = href;
    link.onerror = () => { link.remove(); reject(Error('css')); };
    document.head.append(link);
  });
}
export function screenView(A, key, redraw) {
  const def = screens.get(key), view = screenNow(A, key);
  if (!def || view === 'o' || !def.views[view]) return null;
  const id = `${key}:${view}`, hit = loaded.get(id);
  if (hit?.failed) { if (Date.now() - hit.failed < 15000) return null; }   // 못 받았으면 원래 화면으로 하고 15초 뒤부터 다시 해 본다
  else if (hit) return hit.mod || 'loading';
  const entry = { mod: null, failed: 0 };
  loaded.set(id, entry);
  Promise.all([import(def.views[view]), loadCss(def.css?.[view])])
    .then(([mod]) => { entry.mod = mod; })
    .catch(() => { entry.failed = Date.now(); toast('고른 화면을 불러오지 못해 원래 화면으로 보여 드려요.'); })
    .finally(() => redraw?.());
  return 'loading';
}
export const screenLoading = () => '<div class="sc-loading" role="status" aria-label="화면을 불러오는 중"><i></i><i></i><i></i></div>';

/* ---------- 고르는 칸(그림 3장) ---------- */
function choices(A, key, def) {
  const cur = pickedView(screenOf(A.data.profile, key));
  return `<div class="sc-pick" role="group" aria-label="${esc(def.title)} 화면 고르기">${SCREEN_VIEWS.map(v => `<button type="button" data-screen-pick="${key}" data-view="${v}" aria-pressed="${cur === v}"><img src="${def.shots[v]}" alt="" width="300" height="420" loading="lazy" decoding="async" draggable="false"><b>${esc(def.names[v])}</b></button>`).join('')}</div>`;
}
export function screenSettings(A) {
  if (!screens.size || A.data?.profile?.role !== 'student') return '';
  return `<div class="sumus-detail-section sc-settings"><h3>화면 모양</h3>${[...screens].map(([key, def]) => `<p class="sc-name">${esc(def.title)}</p>${choices(A, key, def)}`).join('')}</div>`;
}

/* ---------- 처음 한 번 묻기 · 3일 뒤 한 번 묻기 ---------- */
let sheet = null, askTimer = 0;
const quiet = () => !document.querySelector('#modal-root > *, .att-moment, .sg-moment') && !document.activeElement?.closest?.('input, textarea, select') && document.visibilityState !== 'hidden';
export function askScreen(A, key, here, tries = 0) {
  clearTimeout(askTimer);
  const def = screens.get(key);
  if (!def || A.data?.profile?.role !== 'student' || askedBefore(screenOf(A.data.profile, key))) return;
  // 다른 안내 창(펫 · 칭호 · 출석)이 먼저 뜨게 잠깐 기다리고, 떠 있으면 닫힌 뒤에 묻는다.
  askTimer = setTimeout(() => {
    if (!A.data || !here() || askedBefore(screenOf(A.data.profile, key))) return;
    if (!quiet()) { if (tries < 30) askScreen(A, key, here, tries + 1); return; }
    let done = false;
    const s = openSheet(`<h2>어떤 ${esc(def.title)} 화면이 좋아요?</h2><p class="sc-lead">나 → 계정·설정에서 언제든 바꿀 수 있어요.</p>${choices(A, key, def)}<button type="button" class="btn full" data-screen-later>나중에</button>`, `${def.title} 화면 고르기`, {
      className: 'sc-sheet', onClose: () => { sheet = null; if (!done) later(A, key); }
    });
    sheet = { key, close: () => { done = true; s.close(); } };
  }, tries ? 2000 : 1400);
}
// "나중에"(창 닫기도 같다): 원래 화면을 쓰고 다시 묻지 않는다.
function later(A, key) {
  A.data.profile.screens = { ...(A.data.profile.screens || {}), [key]: { v: '', at: serverNow(A), n: 0 } };
  api('/screen-choice', { key, view: '' }).catch(() => {});
}
export function screenMoodCard(A, key) {
  const def = screens.get(key), entry = screenOf(A.data?.profile, key);
  if (!def || !moodDue(entry, serverNow(A))) return '';
  return `<section class="sc-mood" aria-label="화면 느낌"><b>지금 ${esc(def.title)} 화면 어때요?</b><span>${Object.entries(SCREEN_MOODS).map(([m, label]) => `<button type="button" data-screen-mood="${key}" data-mood="${m}">${label}</button>`).join('')}</span></section>`;
}

// 누르기(앱에서 한 번만 켠다). onChange(key): 고른 안이 바뀐 뒤 화면을 다시 그린다.
export function startScreenChoice(A, onChange) {
  document.addEventListener('click', async event => {
    const b = event.target.closest?.('[data-screen-pick], [data-screen-later], [data-screen-mood]');
    if (!b || b.disabled || !A.data) return;
    event.preventDefault(); event.stopPropagation();
    if (b.dataset.screenLater !== undefined) { const s = sheet; s?.close(); if (s) later(A, s.key); return; }
    const box = b.closest('.sc-pick, .sc-mood'), all = [...box.querySelectorAll('button')], owner = A.data;
    const mood = b.dataset.screenMood, key = mood || b.dataset.screenPick;
    all.forEach(x => { x.disabled = true; });
    try {
      const res = await api('/screen-choice', mood ? { key, mood: b.dataset.mood } : { key, view: b.dataset.view });
      if (!A.data || A.data.profile.id !== owner.profile.id) return;
      A.data.profile.screens = res.screens;
      if (mood) { box.remove(); toast('알려 줘서 고마워요!'); return; }
      all.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const name = screens.get(key).names[b.dataset.view];
      if (sheet) sheet.close();
      toast(`${screens.get(key).title} 화면: ${name}`);
      onChange?.(key);
    } catch (err) { toast(err.message); }
    finally { all.forEach(x => { x.disabled = false; }); }
  }, true);
}
