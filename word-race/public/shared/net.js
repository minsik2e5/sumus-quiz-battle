// 브라우저용 WebSocket 클라이언트: 자동 재연결(0.5s→5s), 20초 ping, 서버 시계 보정, 잠자기(sleep) 처리.
// 사용:
//   import { connect, serverNow } from '/shared/net.js';
//   const net = connect({ url: `/ws/${code}?role=player`, onMessage(msg){}, onStatus(status, info){} });
//   net.send({t:'join', ...}); net.wake(); net.close(); net.offset();
// status: 'connecting' | 'open' | 'closed' | 'sleep'
//   'sleep'  : 서버가 방을 재움(오래 활동 없음, close 4000) → 자동 재연결 안 함. "잠자는 중 · 누르면 다시 연결" → net.wake()
//   'closed' : info.code 가 4001(열쇠 틀림)/4002(다른 곳에서 접속)/4003(내보냄)/4004(방 없음)이면 재연결 안 함.
//              info.reason === 'hidden' 이면 탭이 10분 넘게 숨겨져서 끊은 것 → 다시 보이면 자동 재연결.
import { CLOSE, PING_MS } from './protocol.js';

let globalOffset = 0;
/** 서버 기준 현재 시각(ms). 마감 계산: endsAt - serverNow() */
export function serverNow() { return Date.now() + globalOffset; }

const STOP_CODES = new Set([CLOSE.BAD_KEY, CLOSE.REPLACED, CLOSE.KICKED, CLOSE.NO_ROOM]);
const HIDDEN_CLOSE_MS = 10 * 60 * 1000;
const DEAD_MS = 25000;      // 이 시간 동안 아무것도 못 받으면 죽은 연결로 보고 다시 연결

export function connect({ url, onMessage = () => {}, onStatus = () => {} }) {
  const full = (() => {
    const u = new URL(url, location.href);
    u.protocol = u.protocol === 'https:' ? 'wss:' : u.protocol === 'http:' ? 'ws:' : u.protocol;
    return u.toString();
  })();

  let ws = null;
  let delay = 500;
  let retryTimer = null, pingTimer = null, hiddenTimer = null;
  let stopped = false;       // close() 또는 멈춤 코드
  let sleeping = false;      // 서버가 재움
  let hiddenClosed = false;  // 탭 숨김으로 우리가 끊음
  let lastRx = 0;
  let status = '';
  // 시계 보정: lower = max(now - 받은시각), pong 은 RTT 가장 작은 표본의 중간값
  let lower = -Infinity, lowerAt = 0;
  let best = null; // {rtt, off, at}
  let offset = 0;

  const setStatus = (s, info) => {
    if (s === status && !info) return;
    status = s;
    try { onStatus(s, info || {}); } catch (e) { console.error(e); }
  };

  const updateOffset = () => {
    let off = best ? best.off : lower;
    if (best && lower > -Infinity) off = Math.max(off, lower); // 하한보다 작을 수 없음
    if (Number.isFinite(off)) { offset = off; globalOffset = off; }
  };

  const onRaw = (ev) => {
    const rx = Date.now();
    lastRx = rx;
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (typeof msg.now === 'number') {
      const raw = msg.now - rx;
      // 오래된 하한은 2분마다 새로 (시계 드리프트 대비)
      if (raw > lower || rx - lowerAt > 120000) { lower = raw; lowerAt = rx; }
      if (msg.t === 'pong' && msg.c) {
        const rtt = rx - msg.c;
        if (rtt >= 0 && rtt < 10000) {
          const off = msg.now + rtt / 2 - rx;
          if (!best || rtt <= best.rtt * 1.2 || rx - best.at > 120000) best = { rtt, off, at: rx };
        }
      }
      updateOffset();
    }
    if (msg.t === 'pong') return;
    if (msg.t === 'sleep') { sleeping = true; }
    try { onMessage(msg); } catch (e) { console.error(e); }
  };

  const ping = () => {
    if (ws && ws.readyState === 1) {
      try { ws.send(JSON.stringify({ t: 'ping', c: Date.now() })); } catch { /* */ }
    }
    if (lastRx && Date.now() - lastRx > DEAD_MS && ws) dropDead();
  };
  // 반쯤 죽은 소켓(아이폰 화면 꺼졌다 켜짐 등)은 close 가 한참 뒤에야 끝나서 기다리지 않는다:
  // 옛 소켓은 버리고(onclose 무시됨) 바로 새로 연결 → 서버가 같은 친구로 다시 받아 지금 화면을 보내 준다
  const dropDead = () => {
    const dead = ws; ws = null; clearTimers();
    try { dead && dead.close(); } catch { /* */ }
    if (stopped || sleeping || hiddenClosed) return;
    delay = 500; open();
  };
  // 살아있는지 확인: ping 보내고 2.5초 안에 아무것도 안 오면 새로 연결
  const probe = () => {
    if (!ws || ws.readyState > 1) { delay = 500; open(); return; }
    if (ws.readyState === 0) return;
    const sock = ws, t0 = Date.now(); ping();
    setTimeout(() => { if (ws === sock && lastRx < t0) dropDead(); }, 2500);
  };

  const clearTimers = () => {
    clearTimeout(retryTimer); retryTimer = null;
    clearInterval(pingTimer); pingTimer = null;
  };

  const open = () => {
    clearTimers();
    if (stopped || sleeping) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    setStatus('connecting');
    let sock;
    try { sock = new WebSocket(full); } catch { return scheduleRetry(); }
    ws = sock;
    sock.onopen = () => {
      if (ws !== sock) return;
      delay = 500;
      lastRx = Date.now();
      setStatus('open');
      ping();
      setTimeout(ping, 1200); // 두 번째 표본으로 시계 보정 정확도 ↑
      pingTimer = setInterval(ping, PING_MS);
    };
    sock.onmessage = (ev) => { if (ws === sock) onRaw(ev); };
    sock.onclose = (ev) => {
      if (ws !== sock) return;
      ws = null;
      clearInterval(pingTimer); pingTimer = null;
      if (ev.code === CLOSE.SLEEP || sleeping) {
        sleeping = true;
        return setStatus('sleep', { code: ev.code });
      }
      if (STOP_CODES.has(ev.code)) {
        stopped = true;
        return setStatus('closed', { code: ev.code, reason: ev.reason });
      }
      if (stopped) return setStatus('closed', { code: ev.code, reason: 'closed' });
      if (hiddenClosed) return setStatus('closed', { code: ev.code, reason: 'hidden' });
      scheduleRetry();
    };
    sock.onerror = () => { /* onclose 가 처리 */ };
  };

  const scheduleRetry = () => {
    if (stopped || sleeping || hiddenClosed) return;
    setStatus('connecting');
    clearTimeout(retryTimer);
    const wait = delay * (0.8 + Math.random() * 0.4);
    delay = Math.min(5000, delay * 2);
    retryTimer = setTimeout(open, wait);
  };

  // 지금 바로 다시 연결 (잠자기 해제 포함)
  const wake = () => {
    sleeping = false;
    hiddenClosed = false;
    stopped = false;
    delay = 500;
    if (ws && ws.readyState === 1) return;
    if (ws) { try { ws.close(); } catch { /* */ } ws = null; }
    open();
  };

  const onVisible = () => {
    if (document.visibilityState === 'hidden') {
      clearTimeout(hiddenTimer);
      hiddenTimer = setTimeout(() => {
        // 오래 숨겨짐: ping 멈추고 소켓 닫기 (방이 쓸데없이 깨어있지 않게)
        hiddenClosed = true;
        clearTimers();
        if (ws) { try { ws.close(1000, 'hidden'); } catch { /* */ } }
      }, HIDDEN_CLOSE_MS);
      return;
    }
    clearTimeout(hiddenTimer);
    if (sleeping || stopped) return;
    if (hiddenClosed) { hiddenClosed = false; delay = 500; open(); return; }
    probe(); // 살아있는지 확인 (폰 화면 꺼졌다 켜짐)
  };
  const onOnline = () => {
    if (sleeping || stopped || hiddenClosed) return;
    probe();
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  window.addEventListener('pageshow', onOnline);

  open();

  return {
    send(obj) {
      if (!ws || ws.readyState !== 1) return false;
      try { ws.send(JSON.stringify(obj)); return true; } catch { return false; }
    },
    close() {
      stopped = true;
      clearTimers();
      clearTimeout(hiddenTimer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pageshow', onOnline);
      if (ws) { try { ws.close(1000, 'bye'); } catch { /* */ } }
    },
    wake,
    reconnect: wake,
    offset: () => offset,
    serverNow: () => Date.now() + offset,
    get status() { return status; },
  };
}
