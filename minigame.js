// PART 5~10 공용 서버 틀 — 방 만들기·입장·재접속·봇·내보내기·대기실/준비/진행/결과 단계를 한곳에서 처리
// 게임마다 다른 부분(규칙·판정·봇·순위)만 spec 으로 넘긴다. (jr.js / bk.js 와 같은 규약: 'xx:join', 'xx:phase' …)
//
//   const g = makeGame(ctx, {
//     kind: 'tw', name: 'PART 5 줄다리기',
//     cfg(input, old) → 정리된 설정 객체 (r.cfg)
//     label(result) → 리그 표에 보일 짧은 설명
//     initPlayer(r, p, late)       판 시작 전/입장 때 개인 기록 초기화 (late=true: 진행 중에 들어옴)
//     pub(p, r) → 명단에 실을 게임별 값
//     phaseExtra(r) → 단계 메시지에 더할 값
//     canStart(r) → true | '이유'
//     start(r, now)                'ready'(카운트다운) 들어갈 때
//     play(r, now)                 카운트다운이 끝나 'play' 시작
//     tick(r, now, tickN)          40Hz
//     act: { 이름: (r, p, data, now) }   학생 폰 → 'xx:a' {k:이름, ...}
//     host: { 이름: (r, data, ack) }     선생님 화면 → 'xx:h' {k:이름, ...}
//     rank(r, why) → { ranking:[{id,name,color,av,bot,...}], ...결과에 더할 값 }
//     rec(result) → SUMUS RECORD 후보 {key,label,v,text,low} (봇 제외는 여기서)
//     onJoin(r, p), onLeave(r, p), onReset(r)
//     readyMs: 카운트다운 길이(ms)
//     rosterMs: 명단을 모아 보내는 간격(ms, 기본 200) — 누를 때마다 명단이 바뀌는 게임은 길게
//   });
const { cleanAv, randomAv, botName } = require('./avatar');
const coalesce = require('./coalesce');

module.exports = function makeGame(ctx, spec) {
  const { io, uid, COLORS, linked, inactive, carryFrom, activeRedirect, removeFromPeers } = ctx;
  const K = spec.kind, rooms = new Map();
  const sock = (r) => K + r.pin;
  const ev = (name) => K + ':' + name;

  function newRoom(pin, cfg) {
    return { pin, kind: K, hostKey: uid(), players: new Map(), cfg: spec.cfg(cfg || {}, null), phase: 'lobby', readyAt: 0, result: null, touched: Date.now(), g: {} };
  }
  function pub(p, r) {
    return Object.assign({ id: p.id, name: p.name, color: p.color, av: p.av, connected: !!(p.connected || p.bot), bot: !!p.bot }, spec.pub ? spec.pub(p, r) : {});
  }
  const rosterOf = (r) => [...r.players.values()].map(p => pub(p, r));
  const emitRoster = coalesce((r) => io.to(sock(r)).emit(ev('roster'), rosterOf(r)), spec.rosterMs || 200); // 짧은 시간 안의 여러 번은 한 번으로
  function phaseMsg(r) {
    return Object.assign({ phase: r.phase, cfg: r.cfg, serverT: Date.now(), readyRemain: r.readyAt ? Math.max(0, r.readyAt - Date.now()) : 0,
      result: r.phase === 'end' ? r.result : null, recKey: spec.recKey ? spec.recKey(r) : K }, spec.phaseExtra ? spec.phaseExtra(r) : {});
  }
  const emitPhase = (r) => io.to(sock(r)).emit(ev('phase'), phaseMsg(r));
  const emit = (r, name, data) => io.to(sock(r)).emit(ev(name), data);
  const toPlayer = (p, name, data) => { if (p && p.socketId && !p.bot) io.to(p.socketId).emit(ev(name), data); };

  function reset(r) {
    r.phase = 'lobby'; r.readyAt = 0; r.result = null; r.g = {};
    for (const p of r.players.values()) spec.initPlayer(r, p, false);
    spec.onReset && spec.onReset(r);
    emitPhase(r); emitRoster(r);
  }
  function finish(r, why) {
    if (r.phase === 'end' || r.phase === 'lobby') return;
    const out = spec.rank(r, why);
    r.result = Object.assign({ why, kind: K, cfg: r.cfg, at: Date.now() }, out);
    if (spec.rec) { try { const c = spec.rec(r.result, r); if (c) r.result.rec = c; } catch (e) { console.error('[' + K + '-rec]', e); } }
    ctx.awards && ctx.awards(r, K);
    r.phase = 'end'; r.readyAt = 0;
    emitPhase(r); emitRoster(r);
    ctx.onFinish && ctx.onFinish(r, K);
  }
  function startPlay(r, now) { r.phase = 'play'; r.readyAt = 0; r.playAt = now; spec.play && spec.play(r, now); emitPhase(r); }

  function tick(now, tickN) {
    for (const r of rooms.values()) {
      try {
        if (r.phase === 'ready' && r.readyAt && now >= r.readyAt) startPlay(r, now);
        if (spec.tick) spec.tick(r, now, tickN);
      } catch (e) { console.error('[' + K + '-tick]', r.pin, e); }
    }
  }

  function addPlayer(r, p, late) { spec.initPlayer(r, p, late); r.players.set(p.id, p); spec.onJoin && spec.onJoin(r, p); }

  function setup(socket, on) {
    const hostRoom = () => { const d = socket.data || {}; if (d.role !== K + 'host') return null; const r = rooms.get(d.pin); if (!r || inactive(r, K)) return null; r.touched = Date.now(); return r; };
    const sendAll = (r) => { socket.emit(ev('phase'), phaseMsg(r)); socket.emit(ev('roster'), rosterOf(r)); spec.sendState && spec.sendState(r, socket); };
    const joinHost = (r) => { socket.join(sock(r)); socket.data = { role: K + 'host', pin: r.pin }; sendAll(r); };
    const ackf = (a) => (typeof a === 'function' ? a : () => {});

    on(ev('create'), (cfg, ack) => { // 서버가 다시 켜진 뒤 같은 번호로 방을 되찾을 때 (수업 방 키 필요)
      cfg = cfg || {}; ack = ackf(ack);
      const pin = ctx.claimPin(K, cfg.pin, cfg.sk, socket);
      if (!pin) return ack(ctx.FULL);
      const r = newRoom(pin, cfg); if (cfg.sk && pin === String(cfg.pin)) { r.sk = cfg.sk; ctx.linkSession(pin, cfg.sk, K); }
      ctx.adoptOrphans(K, pin, linked(r)); rooms.set(pin, r); joinHost(r); ack({ ok: true, pin, hostKey: r.hostKey });
    });
    on(ev('resume'), (d, ack) => { ack = ackf(ack); const { pin, hostKey } = d || {}; const r = rooms.get(String(pin)); if (!r || !hostKey || r.hostKey !== hostKey) return ack({ ok: false }); joinHost(r); ack({ ok: true, pin: r.pin }); });
    on(ev('config'), (cfg) => {
      const r = hostRoom(); if (!r || r.phase !== 'lobby' || !cfg || typeof cfg !== 'object') return;
      r.cfg = spec.cfg(Object.assign({}, r.cfg, cfg), r.cfg);
      for (const p of r.players.values()) spec.initPlayer(r, p, false);
      spec.onConfig && spec.onConfig(r);
      emitPhase(r); emitRoster(r);
    });
    on(ev('start'), (_, ack) => {
      ack = ackf(ack);
      const r = hostRoom(); if (!r || r.phase !== 'lobby') return ack({ ok: false });
      if (!r.players.size) return ack({ ok: false, error: '학생이 아직 없어요.' });
      const why = spec.canStart ? spec.canStart(r) : true;
      if (why !== true) return ack({ ok: false, error: why });
      r.g = {}; for (const p of r.players.values()) spec.initPlayer(r, p, false);
      const now = Date.now(); r.phase = 'ready'; r.readyAt = now + (spec.readyMs || 3600);
      spec.start && spec.start(r, now);
      emitPhase(r); emitRoster(r); ack({ ok: true });
    });
    on(ev('stop'), () => { const r = hostRoom(); if (r && r.phase !== 'lobby' && r.phase !== 'end') finish(r, 'stop'); });
    on(ev('reset'), () => { const r = hostRoom(); if (r) reset(r); });
    on(ev('kick'), (id) => { const r = hostRoom(); if (!r || !r.players.has(id)) return; const p = r.players.get(id); removeFromPeers(r, id, K); spec.onLeave && spec.onLeave(r, p); emitRoster(r); });
    on(ev('bots'), (n) => {
      const r = hostRoom(); if (!r) return;
      for (let i = 0; i < Math.min(30, n | 0); i++) {
        if (r.players.size >= 60) break;
        const id = 'bot_' + uid();
        const p = { id, bot: true, skill: 0.55 + Math.random() * 0.4, seed: Math.random() * 6.28, name: botName(r.players), color: COLORS[r.players.size % COLORS.length], av: randomAv() };
        addPlayer(r, p, r.phase !== 'lobby');
      }
      emitRoster(r);
    });
    on(ev('clearbots'), () => { const r = hostRoom(); if (!r) return; for (const [id, p] of r.players) if (p.bot) { r.players.delete(id); spec.onLeave && spec.onLeave(r, p); } emitRoster(r); });
    on(ev('h'), (d, ack) => { // 게임별 선생님 동작
      ack = ackf(ack); const r = hostRoom(); if (!r || !d || !spec.host || !Object.prototype.hasOwnProperty.call(spec.host, d.k)) return ack({ ok: false });
      spec.host[d.k](r, d, ack);
    });

    on(ev('join'), (d, ack) => {
      ack = ackf(ack);
      let { pin, name, pid, color } = d || {}; let av = cleanAv(d && d.av); pin = String(pin || '').trim();
      const r = rooms.get(pin);
      const go = activeRedirect(K, pin);
      if (go) return ack({ ok: false, redirect: go });
      if (!r) return ack({ ok: false, error: '방 번호를 확인해 주세요.' });
      name = String(name || '').trim().slice(0, 8);
      let p = pid && r.players.get(pid);
      const carry = !p && pid && carryFrom(r, pid);
      if (carry) { name = name || carry.name; if (!COLORS.includes(color)) color = carry.color; if (!av) av = carry.av; }
      if (!p) {
        if (!name) return ack({ ok: false, error: '이름을 입력해 주세요.' });
        if (r.players.size >= 60) return ack({ ok: false, error: '방이 가득 찼습니다.' });
        p = { id: carry ? pid : uid(), name, color: COLORS.includes(color) ? color : COLORS[r.players.size % COLORS.length], av: av || randomAv() };
        addPlayer(r, p, r.phase !== 'lobby');
      } else { if (name) p.name = name; if (COLORS.includes(color)) p.color = color; if (av) p.av = av; }
      p.socketId = socket.id; p.connected = true; r.touched = Date.now();
      socket.join(sock(r)); socket.data = { role: K + 'player', pin: r.pin, pid: p.id };
      console.log('[' + K + '-join]', r.pin, p.name, 'players=' + r.players.size);
      ack({ ok: true, pid: p.id, me: pub(p, r) });
      sendAll(r); emitRoster(r);
      spec.sendPlayer && spec.sendPlayer(r, p);
    });
    on(ev('a'), (d) => { // 학생 동작
      const s = socket.data || {}; if (s.role !== K + 'player' || !d || !spec.act || !Object.prototype.hasOwnProperty.call(spec.act, d.k)) return;
      const r = rooms.get(s.pin), p = r && r.players.get(s.pid);
      if (!r || !p) return;
      spec.act[d.k](r, p, d, Date.now());
    });
    on('disconnect', () => {
      const s = socket.data || {}; if (s.role !== K + 'player') return;
      const r = rooms.get(s.pin), p = r && r.players.get(s.pid);
      if (p && p.socketId === socket.id) { p.connected = false; spec.onDisconnect && spec.onDisconnect(r, p); emitRoster(r); }
    });
  }

  // 서버 시계가 주는 ts(폰이 누른 순간의 서버 시각 추정)를 최근 범위 안으로만 인정
  const clampTs = (v, now, back = 450) => { let ts = Number(v); if (!isFinite(ts)) ts = now; return Math.round(Math.max(now - back, Math.min(now, ts))); };

  const api = { kind: K, name: spec.name, rooms, newRoom, reset, finish, setup, tick, emitRoster, emitPhase, emit, toPlayer, phaseMsg, clampTs, label: spec.label || (() => '') };
  // server.js 의 KINDS 에 넣을 정보
  api.entry = (path, host) => ({ rooms, path, host, kicked: K + ':kicked', role: K + 'host', emitRoster, sockRoom: (pin) => K + pin,
    make: (pin, cfg, key) => Object.assign(newRoom(pin, cfg), { sk: key }), reset: (r) => { if (r.phase !== 'lobby') reset(r); } });
  return api;
};
