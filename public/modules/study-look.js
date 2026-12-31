// V13.273 학습 첫 화면 고르기: 원래(null) · A 펫 카드 · B 오늘의 길. 고른 안의 코드 · 모양만 그때 불러온다.
const NAMES = new Set(['a', 'b']), ready = {}, loading = {}, failed = new Set();
const css = href => new Promise((ok, no) => {
  if (document.querySelector(`link[href="${href}"]`)) return ok();
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: () => { link.remove(); no(Error(href)); } });
  document.head.append(link);
});
export const studyLookKey = A => { const key = A.data?.looks?.study; return NAMES.has(key) ? key : null; };
export function loadStudyLook(key) {
  if (!NAMES.has(key) || ready[key] || typeof document === 'undefined') return Promise.resolve();
  return loading[key] ||= Promise.all([import(`./looks/study-${key}.js`), css('/study-look.css'), css(`/study-look-${key}.css`)])
    .then(([mod]) => { ready[key] = mod.render; failed.delete(key); }, () => { failed.add(key); }).finally(() => { delete loading[key]; });
}
const draw = (A, key, h) => `<div class="stl stl-v-${key}">${ready[key](A, h)}</div>`;
// 고른 안이 아직 안 왔으면 빈 자리를 두고, 오면 그 자리만 바꾼다. 못 받으면 원래 화면을 보인다.
export function studyLookHtml(A, h, original) {
  const key = studyLookKey(A);
  if (!key || failed.has(key)) { if (key) { failed.delete(key); } return original(); }
  if (ready[key]) return draw(A, key, h);
  loadStudyLook(key).then(() => { const spot = document.querySelector('[data-study-look-wait]'); if (spot) spot.outerHTML = ready[key] ? draw(A, key, h) : original(); });
  return '<div data-study-look-wait style="min-height:70svh" aria-busy="true"></div>';
}
