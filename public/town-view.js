// town-view.js — 선부동 게임 학생 폰의 화면 방향(자동·가로·세로)과 ⚙ 설정 카드. 공용 틀(town-play.js)이 씀
// 회전 잠금이 켜진 폰·아이폰에서도 되게 화면을 CSS 로 90도 눕힌다(body 를 통째로). 눕히면 clientX/Y 와 getBoundingClientRect 가 어긋나므로
// 좌표는 모두 여기 pt()·rect() 로만 바꾸고, vw·vh·safe-area·@media(orientation) 는 flip() 이 모양 파일에서 한꺼번에 뒤집는다(모양 파일을 두 벌 안 만들어도 됨)

/* ── 셈(순수 함수, tests/25-town-view 가 확인) ── */
/** 얼마나 눕힐지: 0 · 90(오른쪽으로) · -90. mode 'auto' 폰 그대로 · 'land' 가로 · 'port' 세로. angle = 폰이 돌아간 각(screen.orientation.angle) */
export const turnFor = (mode, w, h, angle = 0) => (mode === 'land' && h > w ? 90 : mode === 'port' && w > h ? (angle === 270 || angle === -90 ? 90 : -90) : 0);
/** 유리판의 점(clientX, clientY) → 눕힌 화면 안의 점. w·h = 유리판 크기 */
export const toView = (x, y, turn, w, h) => (turn === 90 ? { x: y, y: w - x } : turn === -90 ? { x: h - y, y: x } : { x, y });
/** 거꾸로: 눕힌 화면 안의 점 → 유리판 */
export const toGlass = (x, y, turn, w, h) => (turn === 90 ? { x: w - y, y: x } : turn === -90 ? { x: y, y: h - x } : { x, y });
/** 유리판의 네모(getBoundingClientRect) → 눕힌 화면 안의 네모 */
export function boxView(r, turn, w, h) { const a = toView(r.left, r.top, turn, w, h), b = toView(r.right, r.bottom, turn, w, h), left = Math.min(a.x, b.x), top = Math.min(a.y, b.y), width = Math.abs(a.x - b.x), height = Math.abs(a.y - b.y); return { left, top, width, height, right: left + width, bottom: top + height }; }
const SAFE = { 90: { left: 'top', top: 'right', right: 'bottom', bottom: 'left' }, '-90': { left: 'bottom', top: 'left', right: 'top', bottom: 'right' } };
/** 모양 글 뒤집기: vw ↔ vh, 노치 자리(env)는 눕힌 쪽에 맞게 */
export const flip = (css, turn) => (turn ? css.replace(/(\d)([dsl]?)v([wh])\b/g, (m, n, k, a) => n + k + 'v' + (a === 'w' ? 'h' : 'w')).replace(/safe-area-inset-(left|top|right|bottom)/g, (m, a) => 'safe-area-inset-' + SAFE[turn][a]) : css);
/** @media 조건 뒤집기: 가로 ↔ 세로, 너비 ↔ 높이 */
export const flipMedia = (q, turn) => (turn ? q.replace(/\b(landscape|portrait|width|height)\b/g, (a) => ({ landscape: 'portrait', portrait: 'landscape', width: 'height', height: 'width' }[a])) : q);
/** 시안 값(가로 808×378 · 세로 274×594)을 이 화면에 맞추는 배수 */
export const scale = (w, h) => (w > h ? Math.max(.9, Math.min(1.5, w / 808, h / 378)) : Math.max(1.05, Math.min(1.4, w / 274, h / 594)));

/* ── 화면 ── */
const KEY = 'sumus-town-view', load = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
export const store = { load, save };
export function townView(changed) {
  const root = document.documentElement, body = document.body; let on = false, gw = 0, gh = 0; const V = { mode: load(KEY, 'auto'), turn: 0, w: innerWidth, h: innerHeight, get land() { return V.w > V.h; } }; if (!['auto', 'land', 'port'].includes(V.mode)) V.mode = 'auto';
  const angle = () => (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : +window.orientation || 0);

  // 모양 파일의 규칙을 한 번 훑어 원래 글을 기억해 두고, 눕힐 때마다 뒤집어 넣음
  const seen = new WeakSet(), kept = [];
  const scan = (L) => { for (const r of L) { if (r.media && /orientation|width|height/.test(r.media.mediaText)) kept.push({ o: r.media, k: 'mediaText', was: r.media.mediaText, f: flipMedia }); if (r.style && /\dd?v[wh]\b|safe-area/.test(r.style.cssText)) kept.push({ o: r.style, k: 'cssText', was: r.style.cssText, f: flip }); let I = null; try { I = r.styleSheet ? r.styleSheet.cssRules : r.cssRules; } catch (e) { } if (I && I.length) scan(I); } };
  function sheets(all) { const from = kept.length; for (const s of document.styleSheets) if (!seen.has(s)) { let L; try { L = s.cssRules; } catch (e) { seen.add(s); continue; } if (!L) continue; seen.add(s); scan(L); } for (const q of all ? kept : kept.slice(from)) q.o[q.k] = q.f(q.was, V.turn); }
  const late = () => { if (V.turn) sheets(false); }; document.addEventListener('load', (e) => { if (e.target.tagName === 'LINK') late(); }, true); new MutationObserver(late).observe(document.head, { childList: true });

  function fit() {
    gw = innerWidth; gh = innerHeight; const t = on ? turnFor(V.mode, gw, gh, angle()) : 0, w = t ? gh : gw, h = t ? gw : gh, same = t === V.turn && w === V.w && h === V.h, was = V.turn; if (same && fit.did) return; fit.did = 1; V.turn = t; V.w = w; V.h = h;
    if (t !== was) sheets(true);
    Object.assign(body.style, t ? { position: 'fixed', left: 0, top: 0, right: 'auto', bottom: 'auto', width: w + 'px', height: h + 'px', transformOrigin: '0 0', transform: t === 90 ? `translateX(${gw}px) rotate(90deg)` : `translateY(${gh}px) rotate(-90deg)` } : { position: '', left: '', top: '', right: '', bottom: '', width: '', height: '', transformOrigin: '', transform: '' });
    root.classList.toggle('tv-land', w > h); root.style.setProperty('--k', scale(w, h).toFixed(3)); changed && changed(V);
  }
  addEventListener('resize', fit); addEventListener('orientationchange', () => { fit(); setTimeout(fit, 120); setTimeout(fit, 400); });
  return Object.assign(V, {
    fit, set(m) { V.mode = m; save(KEY, m); fit(); },
    /** 입장 화면(글자판을 쓰는 곳)은 안 눕히고, 들어온 뒤에만 */
    live(v) { on = v; fit(); },
    pt: (e) => toView(e.clientX, e.clientY, V.turn, gw, gh), rect: (el) => boxView(el.getBoundingClientRect(), V.turn, gw, gh),
  });
}

/* ── ⚙ 설정 ── */
export const VIEWS = [['auto', '자동'], ['land', '가로'], ['port', '세로']];
/** 고르는 줄 하나 */
export const seg = (k, label, opts, v) => `<div class="tv-row"><span>${label}</span><div class="tv-seg" data-k="${k}">${opts.map(([a, t]) => `<button type="button" data-v="${a}" class="${String(a) === String(v) ? 'on' : ''}" aria-pressed="${String(a) === String(v)}">${t}</button>`).join('')}</div></div>`;
/** 누르면 set(k, 값). 다시 그려도 되게 바깥 칸 하나에만 걸어 둠 */
export const onSeg = (el, set) => el.addEventListener('click', (e) => { const b = e.target.closest('.tv-seg button'); if (b) set(b.parentNode.dataset.k, b.dataset.v); });
const COG = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><g fill="#fff">${[0, 45, 90, 135].map(a => `<rect x="-2.3" y="-10.6" width="4.6" height="21.2" rx="1.5" transform="rotate(${a})"/>`).join('')}</g><circle r="5.9" fill="none" stroke="#fff" stroke-width="4.4"/><circle r="3.6" fill="#1a2036"/></svg>`;   // 폰마다 ⚙ 글자 모양이 달라서 그림으로
/** box 안에 ⚙ 와 카드를 만듦. head() = 이름·판 수, rows() = 줄들, set(k, v), opened() = 카드가 열릴 때 */
export function gear(box, { head, rows, set, opened }) {
  box.insertAdjacentHTML('beforeend', `<button id="gear" type="button" aria-label="설정">${COG}</button><div id="cfg" class="hidden" role="dialog" aria-label="설정"></div>`); const g = box.querySelector('#gear'), c = box.querySelector('#cfg');
  const G = { get open() { return !c.classList.contains('hidden'); }, close() { c.classList.add('hidden'); }, paint() { if (G.open) c.innerHTML = `<div class="tv-hd">${head()}<button type="button" class="x" aria-label="닫기">✕</button></div>${rows()}`; } };
  g.addEventListener('click', () => { if (G.open) return G.close(); c.classList.remove('hidden'); G.paint(); if (opened) opened(); }); c.addEventListener('click', (e) => { if (e.target.closest('.x')) G.close(); }); onSeg(c, (k, v) => { set(k, v); G.paint(); }); return G;
}
