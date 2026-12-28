// 방 하나 = Durable Object 하나. 표준 ws.accept() (하이버네이션 없음, 상태는 메모리 + 스냅샷 저장).
import { DurableObject } from 'cloudflare:workers';
import { Game } from './game.js';
import { CLOSE } from '../public/shared/protocol.js';

const ROOM_TTL_MS = 3 * 60 * 60 * 1000;      // 3시간 활동 없으면 방 정리
const IDLE_SLEEP_MS = 30 * 60 * 1000;         // 로비/정답공개/순위/최종에서 30분 조용하면 잠자기
const PAUSED_SLEEP_MS = 20 * 60 * 1000;       // 일시정지 20분이면 잠자기
const DEAD_PLAYER_MS = 35 * 1000;            // 학생 소켓에서 35초 동안 아무것도 안 오면 끊긴 것으로 본다
const IDLE_CHECK_MS = 60 * 1000;
const HOST_MSG_MAX = 1_000_000;
const PLAYER_MSG_MAX = 2000;
const SAVE_DEBOUNCE_MS = 3000;

function randomKey(n = 32) {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of bytes) s += abc[b % abc.length];
  return s;
}

// 결과 카드용 문제별 정답 수: 단어 문제는 단어+뜻, 나머지는 짧은 문제 이름 + 정답
function questionStats(questions) {
  const out = [];
  for (const q of questions || []) {
    if (!q || !q.stat || !q.stat.of) continue;
    let word, meaning;
    if (q.kind === 'trivia') { word = `상식: ${q.prompt}`; meaning = q.answerText; }
    else if (q.kind === 'grammar') {
      const p = String(q.prompt || '').replace(/\[\[([^\]]*)\]\]/g, '$1').replace(/\s+/g, ' ').trim();
      word = `${q.cat === '지문' ? '지문' : '문법'}: ${q.part ? q.part + ' · ' : ''}${p}`;
      meaning = q.answerText;
    } else { word = q.word; meaning = q.meaning; }
    out.push({ word: String(word || '').slice(0, 60), meaning: String(meaning || '').slice(0, 80), wrong: q.stat.of - q.stat.ok, of: q.stat.of, kind: q.kind });
  }
  return out;
}

function sameKey(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.meta = null;          // {code, hostKey, created, last}
    this.game = null;
    this.host = null;          // 현재 빔 소켓 (하나만)
    this.conns = new Map();    // ws → {role, pid, tokens, at}
    this.byPid = new Map();    // pid → ws
    this.lastGame = Date.now();
    this.saveTimer = null;
    this.idleTimer = null;
    this.origin = '';
    ctx.blockConcurrencyWhile(async () => {
      this.meta = (await ctx.storage.get('meta')) || null;
      if (this.meta) {
        const snap = await ctx.storage.get('snap');
        this.game = this.makeGame(snap);
      }
    });
  }

  makeGame(snap) {
    const deps = {
      code: this.meta.code,
      onOutput: (out) => this.dispatch(out),
    };
    const g = snap ? Game.restore(snap, deps) : new Game(deps);
    g.code = this.meta.code;
    return g;
  }

  alive() { return !!this.meta && Date.now() - (this.meta.last || 0) < ROOM_TTL_MS; }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/claim') return this.claim(url.searchParams.get('code'));
    if (url.pathname === '/info') {
      const ac = this.alive() ? this.meta.academy : null;
      return Response.json({ exists: this.alive(), phase: this.alive() && this.game ? this.game.phase : null, classId: ac?.classId || null, className: ac?.className || null });
    }
    if (url.pathname === '/ws') return this.openSocket(request, url);
    return new Response('not found', { status: 404 });
  }

  async claim(code) {
    if (this.alive()) return Response.json({ ok: false });
    await this.wipe();
    const now = Date.now();
    this.meta = { code: String(code), hostKey: randomKey(32), created: now, last: now };
    this.game = this.makeGame(null);
    await this.ctx.storage.put('meta', this.meta);
    await this.ctx.storage.setAlarm(now + ROOM_TTL_MS);
    return Response.json({ ok: true, hostKey: this.meta.hostKey });
  }

  async openSocket(request, url) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const role = url.searchParams.get('role') === 'host' ? 'host' : 'player';
    this.origin = url.searchParams.get('origin') || this.origin;
    const fail = (code, msg) => {
      this.sendRaw(ws, JSON.stringify({ t: 'error', msg, code, now: Date.now() }));
      try { ws.close(code, msg.slice(0, 60)); } catch { /* 이미 닫힘 */ }
      return new Response(null, { status: 101, webSocket: client });
    };
    if (!this.alive() || !this.game) return fail(CLOSE.NO_ROOM, '방이 없어요');
    if (role === 'host' && !sameKey(url.searchParams.get('key') || '', this.meta.hostKey)) return fail(CLOSE.BAD_KEY, '방 열쇠가 맞지 않아요');

    const conn = { role, pid: null, tokens: 20, at: Date.now(), rx: Date.now() };
    this.conns.set(ws, conn);
    ws.addEventListener('message', (ev) => this.onMessage(ws, conn, ev.data));
    const gone = () => this.onClose(ws, conn);
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);

    if (role === 'host') {
      const old = this.host;
      this.host = ws;
      if (old && old !== ws) this.closeWs(old, CLOSE.REPLACED, '다른 창에서 빔을 열었어요');
      this.game.joinUrl = `${this.origin}/p/${this.meta.code}`;
      this.dispatch(this.game.hello());
    }
    this.touch(false);
    this.armIdle();
    this.armSweep();
    return new Response(null, { status: 101, webSocket: client });
  }

  // 반쯤 죽은 학생 소켓 정리: 폰은 10초마다 ping 을 보낸다. 35초 넘게 아무것도 안 오면(아이폰 화면 꺼짐 등)
  // 끊긴 것으로 보고 빔 화면에 '끊김'(회색·졸음)으로 표시한다. 폰이 돌아오면 새로 연결해서 다시 '접속'이 된다.
  armSweep() {
    if (this.sweepTimer) return;
    this.sweepTimer = setInterval(() => {
      if (!this.conns.size) { clearInterval(this.sweepTimer); this.sweepTimer = null; return; }
      const now = Date.now();
      for (const [ws, conn] of [...this.conns]) {
        if (conn.role !== 'player' || now - (conn.rx || 0) < DEAD_PLAYER_MS) continue;
        this.closeWs(ws, 1001, 'no ping');
        this.onClose(ws, conn);
      }
    }, 5000);
  }

  onMessage(ws, conn, data) {
    conn.rx = Date.now();
    if (typeof data !== 'string') return;
    const max = conn.role === 'host' ? HOST_MSG_MAX : PLAYER_MSG_MAX;
    if (data.length > max) return;
    // 학생 메시지 속도 제한 (토큰 버킷: 초당 4개, 최대 20개)
    if (conn.role === 'player') {
      const now = Date.now();
      const live = this.game && this.game.phase === 'hex';   // 땅 없애기 진행 중: 조이스틱 입력이 초당 십수 번 온다
      const isle = !live && this.game && this.game.phase === 'lobby' && this.game.isle;   // 섬 대기실: 움직일 때 초당 몇 번
      conn.tokens = Math.min(live ? 40 : isle ? 30 : 20, conn.tokens + ((now - conn.at) / 1000) * (live ? 25 : isle ? 12 : 4));
      conn.at = now;
      if (conn.tokens < 1) return;
      conn.tokens -= 1;
    }
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    if (msg.t === 'ping') {
      this.sendRaw(ws, JSON.stringify({ t: 'pong', c: Number(msg.c) || 0, now: Date.now() }));
      return;
    }
    if (!this.game) return;
    try {
      const phase0 = this.game.phase;
      if (conn.role === 'host') {
        if (ws !== this.host) return;
        if (msg.t === 'setup' && msg.config && typeof msg.config === 'object' && 'academy' in msg.config) {
          const ac = msg.config.academy;
          delete msg.config.academy;
          this.applyAcademy(ac);
        }
        if (msg.t === 'again' && this.game.phase === 'final') this.meta.gameId = `${this.meta.code}-${Date.now()}`;
        if (msg.t === 'start' && this.game.phase === 'lobby') this.meta.gameId = `${this.meta.code}-${Date.now()}`;
        if (msg.t === 'restart') this.meta.gameId = null;
        this.dispatch(this.game.host(msg));
      } else if (msg.t === 'join' && this.meta.academy?.classId) {
        // 명단 반 방: 학생 토큰 확인 후 입장 (비동기)
        this.studentJoin(ws, conn, msg);
        return;
      } else if (msg.t === 'join') {
        // 손님: 무료 아이템만 (unlocked/sid 는 서버만 정한다)
        const { unlocked, sid, ...m } = msg;
        this.doJoin(ws, conn, m);
      } else if (conn.pid) {
        this.dispatch(this.game.player(conn.pid, msg));
        if (msg.t === 'lv') return;   // 저장할 것이 없다
      }
      this.touch(phase0 !== this.game.phase);
    } catch (err) {
      console.error('room error', err && err.stack || err);
      this.logServer(`message ${String(msg.t).slice(0, 20)}`, err);
    }
  }

  // 서버 오류도 선생님 오류 기록(/api/teacher/errors)에 남긴다. 같은 오류는 방마다 한 번만
  logServer(where, err) {
    try {
      const msg = `${where}: ${(err && err.message) || err}`.slice(0, 300);
      this.loggedErrs = this.loggedErrs || new Set();
      if (this.loggedErrs.has(msg) || this.loggedErrs.size > 50) return;
      this.loggedErrs.add(msg);
      this.academy().fetch('https://academy/internal/log', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ page: 'server:room', msg, stack: String((err && err.stack) || '').slice(0, 2000), ip: 'server' }),
      }).catch(() => {});
    } catch { /* 기록 실패는 무시 */ }
  }

  academy() { return this.env.ACADEMY.get(this.env.ACADEMY.idFromName('academy')); }
  async academyCall(path, body) {
    const res = await this.academy().fetch(`https://academy${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return res.json();
  }

  // 빔이 고른 반 + 포인트 규칙. 선생님 토큰이 맞아야 저장한다
  async applyAcademy(ac) {
    try {
      if (!ac || !ac.classId) {
        this.meta.academy = null;
        this.sendHost({ t: 'academy', ok: true, classId: null });
      } else {
        const v = await this.academyCall('/internal/teacher', { token: String(ac.teacherToken || '') });
        if (!v.ok) { this.sendHost({ t: 'academy', ok: false, msg: '선생님 로그인이 필요해요' }); return; }
        const n = (x) => Math.max(0, Math.min(1000, Math.round(Number(x) || 0)));
        const pz = ac.prizes || {};
        this.meta.academy = {
          classId: String(ac.classId).slice(0, 40), className: String(ac.className || '').slice(0, 30), title: String(ac.title || '').slice(0, 80),
          teacherToken: String(ac.teacherToken), prizes: { first: n(pz.first), second: n(pz.second), third: n(pz.third), join: n(pz.join) },
        };
        this.sendHost({ t: 'academy', ok: true, classId: this.meta.academy.classId, className: this.meta.academy.className });
      }
      this.ctx.storage.put('meta', this.meta).catch(() => {});
    } catch (err) {
      console.error('academy setup', err);
      this.logServer('academy setup', err);
      this.sendHost({ t: 'academy', ok: false, msg: '명단 서버에 연결하지 못했어요' });
    }
  }
  sendHost(obj) { if (this.host) this.sendRaw(this.host, JSON.stringify({ ...obj, now: Date.now() })); }

  async studentJoin(ws, conn, msg) {
    try {
      const v = await this.academyCall('/internal/verify', { token: String(msg.token || ''), classId: this.meta.academy.classId });
      if (!this.conns.has(ws)) return;
      if (!v.ok) { this.sendRaw(ws, JSON.stringify({ t: 'error', msg: v.error || '다시 로그인해 주세요', code: 'login', now: Date.now() })); return; }
      const st = v.student;
      const phase0 = this.game.phase;
      // 서버에 저장된 캐릭터를 쓴다 (verify 가 잠긴 아이템을 이미 'none' 으로). 저장한 적 없으면 폰이 보낸 것을 풀린 아이템 안에서만
      const unlocked = Array.isArray(v.unlocked) ? v.unlocked : undefined;
      this.doJoin(ws, conn, { ...msg, pid: 'S' + st.id, sid: st.id, name: st.name, avatar: st.avatar || msg.avatar, unlocked });
      this.touch(phase0 !== this.game.phase);
    } catch (err) {
      console.error('student join', err);
      this.logServer('student join', err);
      this.sendRaw(ws, JSON.stringify({ t: 'error', msg: '입장 확인에 실패했어요. 다시 해 주세요', now: Date.now() }));
    }
  }

  doJoin(ws, conn, msg) {
    {
      {
        const res = this.game.join(msg);
        if (res.error) {
          this.sendRaw(ws, JSON.stringify({ t: 'error', msg: res.error, now: Date.now() }));
          if (res.close) this.closeWs(ws, res.close, 'bye');
        } else {
          const prev = this.byPid.get(res.pid);
          if (conn.pid && conn.pid !== res.pid && this.byPid.get(conn.pid) === ws) this.byPid.delete(conn.pid);
          conn.pid = res.pid;
          this.byPid.set(res.pid, ws);
          if (prev && prev !== ws) {
            const pc = this.conns.get(prev);
            if (pc) pc.pid = null; // 옛 소켓이 닫혀도 오프라인 처리 안 되게
            this.closeWs(prev, CLOSE.REPLACED, '다른 곳에서 접속했어요');
          }
          this.dispatch(res.out);
        }
      }
    }
  }

  // 게임이 끝나면: 명단 학생 기록 + 썸어스 포인트 지급 (게임마다 한 번)
  async recordFinal() {
    const ac = this.meta?.academy, g = this.game;
    if (!ac || !ac.classId || !g || !this.meta.gameId || this.meta.recorded === this.meta.gameId) return;
    const gameId = this.meta.gameId;
    this.meta.recorded = gameId;
    const pz = ac.prizes;
    const early = !!g.earlyEnd;   // 교사가 절반 미만에서 끝냄 → 기록만 남기고 포인트 없음
    const teams = g.teams();
    const of = g.players.size;
    const prizeFor = (rank) => (rank === 1 ? pz.first : rank === 2 ? pz.second : rank === 3 ? pz.third : 0);
    const results = [];
    for (const p of g.players.values()) {
      if (!p.sid) continue;
      const teamRank = g.isTeam && p.team != null && teams[p.team] ? teams[p.team].rank : null;
      const place = g.isTeam ? teamRank : p.rank;
      const joined = (p.answered || 0) > 0;
      // 보스전: 순위 없이 반 전체가 함께 — 퇴치하면 참가한 모두 2등 포인트
      const rankPts = early ? 0 : g.isBoss ? (g.bossKo && joined ? pz.second : 0) : place && (g.isTeam ? (teams[p.team]?.score || 0) > 0 : p.score > 0) ? prizeFor(place) : 0; // 0점이면 등수 포인트 없음
      const joinPts = joined && !early ? pz.join : 0;
      const reason = g.isBoss ? (rankPts ? '워드 레이스 보스 퇴치' : '워드 레이스 보스전 참가') : rankPts ? `워드 레이스 ${g.isTeam ? '팀 ' : ''}${place}등` : '워드 레이스 참가';
      results.push({ pid: p.pid, studentId: p.sid, rank: p.rank, of, score: p.score, correct: p.correct || 0, bestStreak: p.bestStreak || 0, total: g.isHex ? g.hexTotalSec() : g.questions.length, team: p.team, teamRank, points: rankPts + joinPts, rankPts, joinPts, reason });
    }
    if (!results.length && !early) return;
    let res;
    try {
      res = await this.academyCall('/internal/record', { gameId, teacherToken: ac.teacherToken, classId: ac.classId, code: this.meta.code, mode: g.config.style === 'tile' ? 'tile' : g.config.style === 'hexrun' ? 'hexrun' : g.config.mode, title: ac.title, players: of, questions: g.isHex ? g.hexTotalSec() : g.questions.length, early, solved: g.solvedCount(), prizes: pz, results: early ? [] : results, qstats: questionStats(g.questions) });
    } catch (err) {
      this.logServer('record', err);
      res = { ok: false, error: '명단 서버에 연결하지 못했어요' };
    }
    if (!res.ok) {
      this.meta.recorded = null;
      this.sendHost({ t: 'pointsAwarded', ok: false, msg: res.error || '포인트 지급 실패' });
      return;
    }
    if (early) { this.sendHost({ t: 'pointsAwarded', ok: true, early: true, awards: [] }); this.ctx.storage.put('meta', this.meta).catch(() => {}); return; }
    const byStudent = new Map((res.awards || []).map((a) => [a.studentId, a]));
    const list = [];
    for (const r of results) {
      const aw = byStudent.get(r.studentId);
      const pts = { gained: r.points, rankPts: r.rankPts, joinPts: r.joinPts, total: aw?.total ?? null };
      const items = Array.isArray(aw?.items) ? aw.items : [];   // 이번 게임으로 새로 풀린 캐릭터 아이템
      const p = g.players.get(r.pid);
      if (p && p.last && p.last.t === 'final') { p.last.points = pts; if (items.length) p.last.unlock = items; }
      if (p && items.length) p.unlocked = [...new Set([...(p.unlocked || []), ...items])];
      const w = this.byPid.get(r.pid);
      if (w) {
        this.sendRaw(w, JSON.stringify({ t: 'points', ...pts, now: Date.now() }));
        if (items.length) this.sendRaw(w, JSON.stringify({ t: 'unlock', items, now: Date.now() }));
      }
      list.push({ pid: r.pid, name: p?.name, points: r.points, items });
    }
    this.sendHost({ t: 'pointsAwarded', ok: true, duplicate: !!res.duplicate, awards: list });
    this.ctx.storage.put('meta', this.meta).catch(() => {});
  }

  onClose(ws, conn) {
    if (!this.conns.has(ws)) return;
    this.conns.delete(ws);
    if (ws === this.host) this.host = null;
    if (conn.pid && this.byPid.get(conn.pid) === ws) {
      this.byPid.delete(conn.pid);
      try { this.dispatch(this.game.offline(conn.pid)); } catch (err) { console.error('offline error', err); }
    }
    if (!this.conns.size) {
      this.saveNow();
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  // 엔진 출력 보내기 ('players' 는 한 번만 JSON 으로 만든다)
  dispatch(out) {
    if (!out || !out.length) return;
    const phase0 = this.lastPhase;
    for (const o of out) {
      const text = JSON.stringify(o.msg);
      if (o.to === 'host') {
        if (this.host) this.sendRaw(this.host, text);
      } else if (o.to === 'players') {
        for (const ws of this.byPid.values()) this.sendRaw(ws, text);
      } else {
        const ws = this.byPid.get(o.to);
        if (ws) {
          this.sendRaw(ws, text);
          if (o.close) {
            this.byPid.delete(o.to);
            const c = this.conns.get(ws);
            if (c) c.pid = null;
            this.closeWs(ws, o.close, 'bye');
          }
        }
      }
    }
    // 타이머로 바뀐 단계도 저장
    if (this.game && this.game.phase !== phase0) {
      this.lastPhase = this.game.phase;
      if (this.game.phase === 'final') this.recordFinal();
      this.touch(true);
    }
    else this.scheduleSave();
  }

  sendRaw(ws, text) {
    try { ws.send(text); } catch { /* 닫힌 소켓 */ }
  }
  closeWs(ws, code, reason) {
    try { ws.close(code, reason); } catch { /* 이미 닫힘 */ }
  }

  // 게임 활동 기록 (ping 은 제외) + 저장
  touch(phaseChanged) {
    const now = Date.now();
    this.lastGame = now;
    if (this.meta) this.meta.last = now;
    if (phaseChanged) this.saveNow();
    else this.scheduleSave();
  }

  scheduleSave() {
    if (!this.game || this.saveTimer) return;
    if (this.game.version === this.savedVersion) return;
    this.saveTimer = setTimeout(() => { this.saveTimer = null; this.saveNow(); }, SAVE_DEBOUNCE_MS);
  }

  saveNow() {
    if (!this.meta || !this.game) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.savedVersion = this.game.version;
    const snap = this.game.snapshot();
    this.ctx.storage.put({ meta: this.meta, snap }).catch((e) => console.error('save failed', e));
  }

  // 잊힌 빔 탭이 방을 밤새 살려두지 않도록: 조용하면 모두에게 sleep 보내고 소켓 닫기
  armIdle() {
    if (this.idleTimer) return;
    this.idleTimer = setTimeout(() => { this.idleTimer = null; this.checkIdle(); }, IDLE_CHECK_MS);
  }

  checkIdle() {
    if (!this.conns.size || !this.game) return;
    const g = this.game;
    const idle = Date.now() - this.lastGame;
    const limit = g.paused ? PAUSED_SLEEP_MS : ['lobby', 'reveal', 'board', 'final'].includes(g.phase) ? IDLE_SLEEP_MS : Infinity;
    if (idle >= limit) return this.sleep();
    this.armIdle();
  }

  sleep() {
    this.game.sleepAll();
    this.saveNow();
    const text = JSON.stringify({ t: 'sleep', now: Date.now() });
    for (const ws of [...this.conns.keys()]) {
      this.sendRaw(ws, text);
      this.closeWs(ws, CLOSE.SLEEP, 'sleep');
    }
    this.conns.clear();
    this.byPid.clear();
    this.host = null;
  }

  async alarm() {
    if (!this.meta) return;
    const left = (this.meta.last || 0) + ROOM_TTL_MS - Date.now();
    if (left > 0 && this.conns.size >= 0) {
      await this.ctx.storage.setAlarm(Date.now() + Math.max(60000, left));
      return;
    }
    // 3시간 조용 → 방 정리
    for (const ws of [...this.conns.keys()]) {
      this.sendRaw(ws, JSON.stringify({ t: 'error', msg: '방이 정리됐어요', now: Date.now() }));
      this.closeWs(ws, CLOSE.NO_ROOM, 'room closed');
    }
    await this.wipe();
  }

  async wipe() {
    if (this.game) this.game.dispose();
    this.game = null;
    this.meta = null;
    this.conns.clear();
    this.byPid.clear();
    this.host = null;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    await this.ctx.storage.deleteAll();
  }
}
