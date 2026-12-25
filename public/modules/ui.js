export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = n => Number(n || 0).toLocaleString('ko-KR');
export const date = n => new Date(n).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });
export const time = n => `${Math.floor(Math.max(0, n) / 60)}:${String(Math.floor(Math.max(0, n) % 60)).padStart(2, '0')}`;
// V13.249 예비고1 단어장 범위('1일' … '60일')는 이름 그대로 보인다.
export const isDayRange = code => /^\d+일$/.test(String(code));
// V13.253 공용 단어장(능률VOCA 어원편) 범위 'DAY 01' · '혼동 1'도 이름 그대로. 유형을 붙인 이름('DAY 01@h')은 'DAY 01 표제어'.
export const isBookRange = code => /^(DAY \d+|혼동 \d+)(@[hd])?$/.test(String(code));
const bookRangeLabel = code => String(code).replace(/@h$/, ' 표제어').replace(/@d$/, ' 파생어');
export const rangeLabel = (school, code) => isBookRange(code) ? bookRangeLabel(code) : isDayRange(code) ? String(code) : /^L\d+$/.test(String(code)) ? `${String(code).slice(1)}과` : school === '선부고' ? `외부 ${code}` : `${code}번`;
export const recordRangeLabel = (context, code) => isBookRange(code) ? bookRangeLabel(code) : isDayRange(code) ? String(code) : context?.division === 'middle' || context?.division === 'elementary' ? `${code}과` : rangeLabel(context?.school, code);
export const scope = e => (e.range_codes || []).map(c => recordRangeLabel(e, c)).join(' · ');
const paths = {
  home: '<path d="m3 10 9-7 9 7v10H4V10"/><path d="M9 20v-7h6v7"/>',
  arcade: '<path d="M6 11a6 6 0 0 1 12 0v1H6z"/><rect x="5" y="12" width="14" height="9" rx="2"/><circle cx="12" cy="16.5" r="1.8"/><path d="M9 8.5h.01M13 7h.01M15 9.5h.01"/>',
  practice: '<path d="M4 4h6q2 0 2 2v15q-1-3-4-3H4zM20 4h-6q-2 0-2 2v15q1-3 4-3h4z"/>',
  exam: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>',
  ranking: '<path d="M4 20v-8h5v8M9 20V5h6v15M15 20v-11h5v11"/>',
  battle: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>',
  records: '<path d="M5 4h14v17H5zM9 9h6M9 13h6M9 17h3"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>', chevron: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m14 5-7 7 7 7"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM17 8q5 4 0 8M17 3q11 9 0 18"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M17 15l5-6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  flame: '<path d="M13 3c1 7 7 7 6 12a7 7 0 0 1-14 0c0-4 3-6 4-8 0 3 2 3 2 3z"/>',
  star: '<path d="m12 3 3 6 6 1-4.5 4.5L18 21l-6-3-6 3 1.5-6.5L3 10l6-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',
  logout: '<path d="M10 4H4v16h6M10 12h11m-4-4 4 4-4 4"/>',
  refresh: '<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  leaf: '<path d="M20 4C9 1 1 8 6 16s17 0 14-12ZM6 18 17 7"/>',
  shield: '<path d="m12 3 8 3v6q0 6-8 9-8-3-8-9V6z"/><path d="m8 12 3 3 5-6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  sparkle: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8c-1.5-3.5-5.5-4-5.5-1.5S10 8 12 8zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8z"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  // V13.259 선생님 화면 2.0 틀(왼쪽 메뉴 · 할 일 카드)
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.4c1.6.6 2.7 2.2 3 4.6"/>',
  book: '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  // V13.260 학생 상세 창 · 여러 명 처리
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-3 3 3 3m-6 0 2 2"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3 3.4M6.4 7.6C4.2 9.2 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 3.6-.8"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.star}</svg>`;
export const empty = (name, title, sub = '') => `<div class="empty-state">${icon(name)}<h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>`;
export function toast(message) { const t = $('#toast'); t.textContent = message; t.classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('visible'), 3200); }
// opts.timeoutMs: 본문을 다 받을 때까지의 시간 제한(기본 12초). 큰 답(선생님 홈 약 1.3MB)은 느린 와이파이에서 넉넉히.
export async function api(path, body, method, opts = {}) {
  const requestMethod = method || (body === undefined ? 'GET' : 'POST');
  const attempts = requestMethod === 'GET' ? 2 : 1;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Number(opts.timeoutMs) || 12000);
    try {
      const r = await fetch('/api' + path, { method: requestMethod, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
      let data = {}, readable = true;
      try { data = await r.json(); } catch { readable = false; }
      // V13.212.1: 200인데 JSON이 아닌 답(Cloudflare 안내 화면 · 캐시된 HTML 등)을 빈 답({})으로 넘기면 화면이 영어 오류
      // ("Cannot read properties of undefined")로 멈췄다. 형식을 알려 주는 한국어 오류로 바꾸고, GET은 한 번 더 받아 본다.
      if (r.ok && (!readable || !data || typeof data !== 'object')) {
        // 본문을 받는 중에 시간 제한이 지났거나(느린 와이파이 · 큰 답) 연결이 끊겨 잘렸으면 그렇게 알린다.
        const type = (r.headers.get('content-type') || '').split(';')[0] || '형식 없음';
        const why = controller.signal.aborted ? '받는 데 시간이 너무 걸렸어요' : type.includes('json') ? '답이 중간에 끊겼어요' : `형식이 달라요: ${type}`;
        throw Object.assign(new Error(`서버 답을 다 받지 못했어요(${why}). 잠시 후 다시 해 주세요.`), { status: 502, transient: true, unreadable: true });
      }
      if (!r.ok) {
        const error = Object.assign(new Error(data.error || '연결을 확인해주세요.'), { status: r.status, transient: r.status >= 500 });
        // V13.134: 권한이 없다는 답이면 화면이 다른 탭의 로그인 때문에 바뀌었는지 앱이 확인한다(app.js).
        if (r.status === 403 && !path.startsWith('/session')) window.dispatchEvent(new CustomEvent('sumus:forbidden'));
        if (requestMethod === 'GET' && error.transient && attempt + 1 < attempts) { lastError = error; await new Promise(resolve => setTimeout(resolve, 220)); continue; }
        throw error;
      }
      return data;
    } catch (error) {
      const transient = error?.name === 'AbortError' || error instanceof TypeError || error?.status >= 500;
      // V13.150.1 끊김 · 시간 초과는 브라우저의 영어 문구(Fetch is aborted 등) 대신 한국어로.
      const offline = error?.name === 'AbortError' || error instanceof TypeError;
      lastError = Object.assign(offline ? new Error(error?.name === 'AbortError' ? '연결이 느려요. 잠시 후 다시 해 주세요.' : '연결이 끊겼어요. 인터넷을 확인해 주세요.') : error instanceof Error ? error : new Error('연결을 확인해주세요.'), { status: Number(error?.status || 0), transient });
      if (requestMethod === 'GET' && transient && attempt + 1 < attempts) { await new Promise(resolve => setTimeout(resolve, 220)); continue; }
      throw lastError;
    } finally { clearTimeout(timer); }
  }
  throw lastError || Object.assign(new Error('연결을 확인해주세요.'), { status: 0, transient: true });
}
// V13.263 코인 · 선물을 쓰는 요청: 요청 번호(rid)를 붙인다. 응답을 못 받고 같은 것을 다시 누르면 같은 번호로 보내 서버가 한 번만 처리한다.
// 번호는 성공하면 버리고, 10분이 지나면 새로 만든다.
const newRid = () => `r${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(10, '0')}`;
const onceIds = new Map();
export async function apiOnce(path, body = {}) {
  const key = path + JSON.stringify(body), now = Date.now();
  for (const [k, x] of onceIds) if (now - x.at > 600000) onceIds.delete(k);
  if (!onceIds.has(key)) onceIds.set(key, { id: newRid(), at: now });
  const res = await api(path, { ...body, rid: onceIds.get(key).id });
  onceIds.delete(key);
  return res;
}
// V13.263 미니게임 끝내기: 끊기면 같은 판 번호로 두 번 더 보낸다(서버는 판마다 한 번만 정산). 그래도 안 되면 resend: true로 돌려주고,
// 결과 화면이 "다시 보내기" 버튼(resendHtml · bindResend)을 보여 준다. 세 번 다 기다려도 30초를 넘지 않는다(짝 맞추기 시간 확인).
export async function sendFinish(path, body, { waits = [700, 1500], timeoutMs = 8000 } = {}) {
  for (let n = 0; ; n++) {
    try { return await api(path, body, undefined, { timeoutMs }); }
    catch (err) {
      if (!err.transient) return { paid: false, reason: 'error', error: err.message, status: err.status };
      if (n >= waits.length) return { paid: false, reason: 'error', error: '연결이 끊겨 아직 저장하지 못했어요. 인터넷을 확인하고 다시 보내 주세요.', resend: true };
      await new Promise(resolve => setTimeout(resolve, waits[n]));
    }
  }
}
export const resendHtml = (res, cls = 'btn primary full') => res?.resend ? `<button type="button" class="${cls}" style="grid-column:1/-1" data-resend>다시 보내기</button>` : '';
export function bindResend(root, send, done) {
  const b = root?.querySelector('[data-resend]');
  if (!b) return;
  b.onclick = async event => {
    event.stopPropagation();
    buttonBusy(b);
    const res = await send();
    if (!b.isConnected) return;
    if (res?.resend) { buttonBusy(b, false); toast(res.error); return; }
    done(res);
  };
}
export function buttonBusy(button, busy = true) { if (!button) return; button.disabled = busy; button.classList.toggle('busy', busy); if (busy) button.setAttribute('aria-busy', 'true'); else button.removeAttribute('aria-busy'); }
// The app's one dialog: named (aria-label), modal, Tab stays inside, Escape and the backdrop
// close it, and focus goes back where it was. V13.101 opts: `onClose` runs once however it
// closes; `className` styles the card (the 야차전 confirm boxes).
const FOCUSABLE = 'button:not(:disabled),[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]';
export function modal(content, title = '안내', { onClose, className = '' } = {}) {
  const prior = document.activeElement;
  $('#modal-root').innerHTML = `<div class="modal-backdrop"><section class="modal${className ? ' ' + esc(className) : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><button class="icon-button modal-close" data-close aria-label="닫기">${icon('close')}</button>${content}</section></div>`;
  const box = $('#modal-root .modal');
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    // A newer dialog took its place: leave that one alone.
    if (box.isConnected) { $('#modal-root').innerHTML = ''; prior?.focus?.(); }
    onClose?.();
  };
  $('[data-close]', box).onclick = close;
  $('.modal-backdrop').onclick = e => { if (e.target.classList.contains('modal-backdrop')) close(); };
  box.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const nodes = $$(FOCUSABLE, box); if (!nodes.length) { e.preventDefault(); return; }
      const first = nodes[0], last = nodes.at(-1), at = document.activeElement;
      if (e.shiftKey && (at === first || at === box || !box.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !box.contains(at))) { e.preventDefault(); first.focus(); }
    }
  };
  $('[data-close]', box).focus(); return close;
}
// Whether a dialog is open (the app's modal or a 야차전 box): keyboard shortcuts wait meanwhile.
export const dialogOpen = () => !!document.querySelector('#modal-root .modal, .yb-confirm');
export const field = (label, name, input) => `<label class="field"><span>${label}</span>${input || `<input name="${name}" required>`}</label>`;
