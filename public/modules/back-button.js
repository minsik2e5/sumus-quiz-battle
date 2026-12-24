import { toast } from './ui.js';

// V13.265 폰 뒤로가기: 게임 · 공부 화면 · 창이 열려 있으면 앱을 나가지 않고 그 화면의 '나가기'를 눌러 준다.
//   게임마다 따로 붙일 것이 없다. 새 화면은 아래 둘만 지키면 저절로 된다:
//   ① 전체 화면은 A.screen을 정하고, 나가는 버튼에 aria-label="나가기"(또는 data-무엇="exit")를 단다. 확인 창은 그 버튼이 띄운다.
//   ② 창은 #modal-root 안이나 body 바로 밑에 넣고, 닫는 버튼에 aria-label="닫기"(또는 data-무엇="close…")를 단다.
//
// 방문 기록은 '지킴이' 한 칸만 쓴다. 열린 것이 생기면 한 칸을 넣고, 다 닫히면 그 칸을 도로 뺀다(쌓이지 않는다).
// 뒤로를 누르면 지킴이 앞으로 가므로 그때 나가기를 눌러 주고, 아직 열린 것이 있으면 앞으로(forward) 가서 같은 칸을 다시 쓴다.
// 새 칸을 또 넣지 않는 까닭: 크롬은 손대지 않고 넣은 칸을 건너뛰어, 두 번 눌렀을 때 앱이 그냥 닫힌다.
const GUARD = 'sumusBack';
const SETTLE_MS = 120;   // 화면이 바뀌는 사이(닫고 바로 다른 것을 여는 때)에는 지킴이를 빼지 않는다
const FORWARD_MS = 400;  // 앞으로 가기가 안 되면(칸이 없음) 새로 넣는다

const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const shown = b => !b.disabled && b.getClientRects().length > 0 && !b.closest('[inert]') && getComputedStyle(b).visibility !== 'hidden';
// 화면 맨 위에 보이는 버튼인지(다른 층에 가려지지 않았는지).
function onTop(b) {
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  const el = document.elementFromPoint(x, y);
  return !!el && (b === el || b.contains(el));
}
const data = b => Object.entries(b.dataset);
// '그만할까요?'의 '계속하기'처럼 하던 것으로 돌아가는 버튼이 먼저다.
const isStay = b => data(b).some(([k, v]) => v === 'quit-no' || (k === 'confirm' && v === 'no')) || b.id === 'practice-keep-going' || b.id === 'dg-leave-no';
const isClose = b => b.getAttribute('aria-label') === '닫기' || data(b).some(([k, v]) => /close$/i.test(k) || /^close/.test(v));
const isExit = b => /(나가기|그만하기)$/.test(b.getAttribute('aria-label') || '') || data(b).some(([, v]) => v === 'exit') || 'back' in b.dataset;
// 닫기 버튼이 따로 없는 연출(뽑기 결과 · 출석 도장 · 선물 상자 · 야차전 미니게임)의 '확인' · '건너뛰기'.
const isDone = b => ['ok', 'skip'].includes(b.dataset.lk) || b.dataset.mg === 'skip' || (b.dataset.att && b.dataset.att !== 'arcade') || 'giftGo' in b.dataset;
function closerIn(box, extra = () => true) {
  const all = $$('button', box).filter(b => shown(b) && extra(b));
  return all.find(isStay) || all.find(isClose) || all.find(isDone) || null;
}
// body 바로 밑에 띄운 창(카드 보기 · 야바위 · 뽑기 결과 · 야차전 미니게임 …): 화면을 거의 덮고 닫을 수 있는 것만.
function bodyLayer() {
  return [...document.body.children].reverse().find(el => {
    if (['app', 'toast', 'modal-root'].includes(el.id) || el.tagName === 'SCRIPT' || el.classList.contains('bye')) return false;
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth * .9 && r.height >= innerHeight * .6 && !!closerIn(el);
  }) || null;
}

let A = null, go = null, block = null, popping = false, leaving = false, settle = 0, forwardTimer = 0;
// 실전시험처럼 뒤로 갈 수 없는 화면: 이유를 알려 주는 함수를 넣어 둔다(풀면 null).
export function setBackBlock(fn) { block = fn; }

const modalOpen = () => document.getElementById('modal-root')?.children.length > 0;
const isStudent = () => A.data?.profile?.role === 'student';
const offHome = () => isStudent() && A.tab !== 'home' && !A.data.stats?.needs_pet_pick;
const somethingOpen = () => !!A?.data && (!!A.screen || modalOpen() || !!A.stOpen || offHome() || !!bodyLayer());
const guarded = () => !!history.state?.[GUARD];

function arm() { history.pushState({ [GUARD]: true }, '', location.href); }
function sync() {
  clearTimeout(settle);
  if (popping || leaving) return;
  if (somethingOpen()) { if (!guarded()) { clearTimeout(forwardTimer); arm(); } return; }
  if (guarded()) settle = setTimeout(() => {
    if (popping || leaving || !guarded() || somethingOpen()) return;
    popping = true; history.back();
  }, SETTLE_MS);
}
// 뒤로 한 번에 한 층: 창 → 화면 안의 층 → 화면의 나가기 → 공부 화면 → 첫 화면.
function stepBack() {
  const layer = bodyLayer();
  const front = layer && (!modalOpen() || onTop(closerIn(layer))) ? layer : modalOpen() ? document.getElementById('modal-root').lastElementChild : null;
  if (front) return closerIn(front)?.click();
  const app = document.getElementById('app');
  const inner = closerIn(app, b => (isStay(b) || isClose(b)) && onTop(b));
  if (inner) return inner.click();
  if (A.screen) {
    if (block?.()) return;
    const exit = $$('button', app).find(b => isExit(b) && shown(b));
    if (exit) return exit.click();
    return toast('여기서는 뒤로 갈 수 없어요. 화면의 버튼을 눌러 주세요.');
  }
  if (!offHome()) return;
  const back = $$('.study-back,.page-back-v1368,#gcv3-back,#bw-back', app).find(shown);
  if (back) back.click(); else go('home');
}

window.addEventListener('popstate', () => {
  if (!A) return;
  clearTimeout(forwardTimer);
  if (popping) { popping = false; return sync(); }
  if (guarded()) return sync(); // 앞으로 가서 지킴이로 돌아왔다(열린 것이 없으면 sync가 도로 뺀다)
  if (!somethingOpen()) return;
  stepBack();
  // 확인 창이 떴거나 아직 열린 것이 있으면 같은 칸으로 되돌아간다.
  if (!somethingOpen()) return;
  forwardTimer = setTimeout(sync, FORWARD_MS);
  history.forward();
});
window.addEventListener('beforeunload', () => { leaving = true; });
window.addEventListener('pageshow', () => { leaving = false; });

export function startBackButton(state, navigate) {
  A = state; go = navigate;
  // 큰 틀이 바뀔 때만 본다(게임 안에서 매 프레임 바뀌는 것은 보지 않는다).
  const watch = new MutationObserver(sync);
  for (const el of [document.body, document.getElementById('app'), document.getElementById('modal-root')]) watch.observe(el, { childList: true });
  sync();
}
