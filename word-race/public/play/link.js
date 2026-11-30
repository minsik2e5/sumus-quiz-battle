// 폰 ↔ 서버 연결 어댑터 (/shared/net.js 감싸기)
// connect({code, onOpen, onMessage, onStatus}) → { send, close, reconnect, wake, now }
// status: 'connecting' | 'open' | 'reconnecting' | 'closed' | 'sleep' | 'replaced' | 'kicked' | 'noroom'
import { connect as netConnect, serverNow } from '/shared/net.js';
import { CLOSE } from '/shared/protocol.js';

export function connect({ code, onOpen, onMessage, onStatus }) {
  const q = []; // 끊긴 동안의 아이템 등 (답/참가는 welcome 때 다시 보냄)
  let everOpen = false;
  const net = netConnect({
    url: `/ws/${code}?role=player`,
    onMessage,
    onStatus(st, info = {}) {
      let s = st;
      if (st === 'connecting' && everOpen) s = 'reconnecting';
      if (st === 'closed') {
        if (info.code === CLOSE.KICKED) s = 'kicked';
        else if (info.code === CLOSE.REPLACED) s = 'replaced';
        else if (info.code === CLOSE.NO_ROOM) s = 'noroom';
      }
      onStatus && onStatus(s, info);
      if (st === 'open') {
        everOpen = true;
        onOpen && onOpen();
        while (q.length) net.send(q.shift());
      }
    },
  });
  return {
    send(m) {
      if (net.send(m)) return;
      if (m.t !== 'ping' && m.t !== 'answer' && m.t !== 'join') { q.push(m); if (q.length > 20) q.shift(); }
    },
    close: () => net.close(),
    reconnect: () => net.wake(),
    wake: () => net.wake(),
    now: () => (net.serverNow ? net.serverNow() : serverNow()),
  };
}
