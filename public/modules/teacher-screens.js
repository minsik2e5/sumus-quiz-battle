// V13.272 관리 → 설정의 "화면 고르기 반응"(관리자). GET /api/teacher/screens를 열 때 한 번, 1분 안에는 다시 묻지 않는다.
import { api, esc, num } from './ui.js';
import { SCREEN_VIEWS, SCREEN_MOODS } from './screen-choice-rules.js';

const FRESH_MS = 60000, NAMES = { play: '놀이터', study: '학습' }, DIV = { elementary: '초등', middle: '중등', high: '고등' }, VIEW = { o: '원래', a: 'A', b: 'B' };
let entry = { data: null, at: 0, error: '', promise: null }, redraw = null;
export const onScreensLoaded = fn => { redraw = fn; };
export const forgetScreens = () => { entry = { data: null, at: 0, error: '', promise: null }; };
function load() {
  if (entry.promise || Date.now() - entry.at < (entry.error ? 5000 : FRESH_MS)) return entry;
  const e = entry;
  e.promise = api('/teacher/screens').then(d => { e.data = d; e.error = ''; }).catch(err => { e.error = err.message; }).finally(() => { e.at = Date.now(); e.promise = null; redraw?.(); });
  return e;
}
export function screenTable(key, rows) {
  const line = (label, v) => `<tr><td>${label}</td><td>${num(v.now)}명</td><td>${num(v.left)}명</td>${Object.keys(SCREEN_MOODS).map(m => `<td>${num(v[m])}</td>`).join('')}</tr>`;
  const all = { total: 0, none: 0, later: 0, changed: 0, views: {} };
  for (const s of Object.values(rows)) { for (const k of ['total', 'none', 'later', 'changed']) all[k] += s[k]; for (const v of SCREEN_VIEWS) for (const [k, n] of Object.entries(s.views[v])) (all.views[v] ||= {})[k] = (all.views[v][k] || 0) + n; }
  const part = (name, s) => `<tr class="sum"><td colspan="6">${name} · 고른 학생 ${num(s.total - s.none)}명 · 아직 안 고름 ${num(s.none)}명${s.later ? `(그중 "나중에" ${num(s.later)}명)` : ''} · 바꾼 학생 ${num(s.changed)}명</td></tr>${SCREEN_VIEWS.map(v => line(VIEW[v], s.views[v])).join('')}`;
  return `<h3 class="sc-table-name">${esc(NAMES[key])}</h3><div class="table-scroll"><table class="sc-stats"><thead><tr><th>화면</th><th>지금 씀</th><th>쓰다 바꿈</th>${Object.values(SCREEN_MOODS).map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${part('전체', all)}${Object.entries(DIV).filter(([d]) => rows[d]?.total).map(([d, n]) => part(n, rows[d])).join('')}</tbody></table></div>`;
}
export function screensPanel(keys = ['play']) {
  const e = load();
  return `<section class="panel t2-setting"><div class="panel-head"><div><h2>화면 고르기 반응</h2><span>학생이 고른 화면 · 고른 지 3일 뒤 한 번 물은 느낌(모든 학교, 끈 계정 제외)</span></div></div>
    ${e.data ? keys.map(k => screenTable(k, e.data.screens[k])).join('') : `<p class="tt-note" role="status">${e.error ? esc(e.error) : '불러오는 중…'}</p>`}
    <p class="tt-note">"쓰다 바꿈"은 바로 전에 쓰던 화면으로 셉니다.</p></section>`;
}
