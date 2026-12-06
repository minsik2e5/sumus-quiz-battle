// 말랑 워드 레이스 — 화면 오류를 서버(/api/log)로 보낸다. 선생님 화면의 "오류 기록"에서 본다.
// 쓰는 법: <script type="module" src="/shared/errlog.js"></script> 한 줄. (직접 보내기: import { logError } from '/shared/errlog.js')
// 같은 오류는 페이지를 열 때마다 1번만, 한 페이지에서 최대 20종류.

const seen = new Set();
const MAX_KINDS = 20;
const IGNORE = [/ResizeObserver loop/i];

// 주소에서 열쇠·토큰 같은 값은 빼고 보낸다
function safeUrl() {
  try {
    const u = new URL(location.href);
    for (const k of [...u.searchParams.keys()]) if (/key|token|pin|pass/i.test(k)) u.searchParams.set(k, '_');
    u.hash = '';
    return u.pathname + u.search;
  } catch { return location.pathname; }
}

export function logError(msg, stack = '') {
  try {
    msg = String(msg || '').slice(0, 300);
    if (!msg || IGNORE.some((re) => re.test(msg))) return;
    if (seen.has(msg) || seen.size >= MAX_KINDS) return;
    seen.add(msg);
    const body = JSON.stringify({ page: location.pathname, msg, stack: String(stack || '').slice(0, 2000), url: safeUrl() });
    let sent = false;
    try { sent = !!(navigator.sendBeacon && navigator.sendBeacon('/api/log', new Blob([body], { type: 'text/plain' }))); } catch { sent = false; }
    if (!sent) fetch('/api/log', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
  } catch { /* 오류 기록이 오류를 내면 안 됨 */ }
}

if (typeof window !== 'undefined' && !window.__wrErrlog) {
  window.__wrErrlog = true;
  window.addEventListener('error', (e) => {
    const where = e.filename ? `\n at ${e.filename}:${e.lineno || 0}:${e.colno || 0}` : '';
    logError(e.message || (e.error && e.error.message) || 'error', ((e.error && e.error.stack) || '') + where);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    let msg;
    try { msg = r && typeof r === 'object' ? r.message || r.name || JSON.stringify(r).slice(0, 200) : String(r); } catch { msg = 'unknown'; }
    logError(`(promise) ${msg}`, r && r.stack ? r.stack : '');
  });
}
