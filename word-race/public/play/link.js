// 폰 ↔ 서버 연결 어댑터. /shared/net.js 가 생기면 그걸 감싸고, 그 전까지는 임시 내장 클라이언트.
// API: connect({code, onOpen, onMessage, onStatus}) → { send, close, reconnect, wake, now }
// status: 'connecting' | 'open' | 'reconnecting' | 'closed' | 'sleep' | 'replaced' | 'kicked' | 'noroom'
import { CLOSE, PING_MS } from '/shared/protocol.js';

export function connect({ code, onOpen, onMessage, onStatus }) {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}?role=player`;
  let ws = null, closedByMe = false, delay = 500, retryT = 0, pingT = 0, stopped = '';
  const q = [];
  const status = (s) => { try { onStatus && onStatus(s); } catch (e) { console.error(e); } };

  function open() {
    clearTimeout(retryT);
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    stopped = '';
    status(delay > 500 ? 'reconnecting' : 'connecting');
    try { ws = new WebSocket(url); } catch { schedule(); return; }
    const me = ws;
    ws.onopen = () => {
      if (me !== ws) return;
      delay = 500;
      status('open');
      onOpen && onOpen();
      while (q.length && ws.readyState === 1) ws.send(q.shift());
      clearInterval(pingT);
      pingT = setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"t":"ping"}'); }, PING_MS || 20000);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'pong') return;
      if (m.t === 'sleep') stopped = 'sleep';
      onMessage && onMessage(m);
    };
    ws.onclose = (e) => {
      if (me !== ws) return;
      clearInterval(pingT);
      if (closedByMe) return;
      const map = { [CLOSE.SLEEP]: 'sleep', [CLOSE.REPLACED]: 'replaced', [CLOSE.KICKED]: 'kicked', [CLOSE.NO_ROOM]: 'noroom' };
      if (map[e.code] || stopped) { stopped = map[e.code] || stopped; status(stopped); return; }
      schedule();
    };
    ws.onerror = () => { /* onclose 가 처리 */ };
  }
  function schedule() {
    status('reconnecting');
    clearTimeout(retryT);
    retryT = setTimeout(open, delay);
    delay = Math.min(5000, delay * 2);
  }
  function kick() { // 화면 다시 켜짐/온라인 복귀: 기다리지 말고 바로
    if (closedByMe || stopped) return;
    if (!ws || ws.readyState > 1) { delay = 500; open(); }
  }
  window.addEventListener('online', kick);
  open();
  return {
    send(m) {
      const s = JSON.stringify(m);
      if (ws && ws.readyState === 1) ws.send(s);
      else if (m.t !== 'ping' && m.t !== 'answer' && m.t !== 'join') { q.push(s); if (q.length > 20) q.shift(); } // 답은 welcome 때 다시 보냄
    },
    close() { closedByMe = true; clearTimeout(retryT); clearInterval(pingT); window.removeEventListener('online', kick); try { ws && ws.close(); } catch { /* */ } },
    reconnect: kick,
    wake() { stopped = ''; delay = 500; open(); },
    now: null,
  };
}
