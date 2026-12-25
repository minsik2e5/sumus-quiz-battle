#!/usr/bin/env node
// 땅 없애기(hexrun) 테스트용 봇: 손님 방 만들기 + 가짜 학생 N명(조이스틱 입력 흉내) + (선택) 진행자 역할
//   node scripts/hexrun-bots.mjs --base http://localhost:8801 --n 12 --drive          → 방 만들고 봇이 진행까지 (폰·빔 화면 테스트용)
//   node scripts/hexrun-bots.mjs --base ... --n 30 --code 1234                         → 빔 화면이 만든 방에 봇만 입장 (빔 화면 테스트용)
//   옵션: --sec 60 (판 길이) --level easy|normal|hard --map full|donut|isle|mix --fx (아이템·별똥별) --rounds 1|3|5 --practice 0|1 --team 2 (팀전) --lazy 0.15 (가만히 서 있는 봇 비율) --wait 4 (입장 뒤 시작까지 초) --quiet
// 봇은 앞쪽 칸 상태를 보고 멀쩡한 칸 쪽으로 달리고, 앞이 구멍이면 점프한다. 입력은 변화가 있을 때만, 최대 14회/초.
import { stackBoard } from '../public/shared/hex.js';
import { cellAt } from '../src/hexrun.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); if (i < 0) return d; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const BASE = String(opt('base', 'http://localhost:8801')).replace(/\/$/, '');
const N = Number(opt('n', 12)), DRIVE = !!opt('drive', false), QUIET = !!opt('quiet', false);
const TEAMS = Number(opt('team', 0)), LEVEL = String(opt('level', 'normal')), MAP = String(opt('map', 'full')), FXON = !!opt('fx', false), ROUNDS = Number(opt('rounds', 1)), PRACTICE = String(opt('practice', '1')) !== '0';
const SEC = Number(opt('sec', 60)), LAZY = Number(opt('lazy', 0.15)), WAIT = Number(opt('wait', 4));
let code = opt('code', null);
const WS = BASE.replace(/^http/, 'ws');
const FAKE = ['홍길동', '김하나', '이두리', '박세찬', '강바다', '윤나래', '정다솜', '한별이', '오누리', '임초롱', '조은비', '문가람'];
const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => { if (!QUIET) console.log(...a); };
const stats = { sent: 0, ticks: 0, outs: 0, bytes: 0 };

function bot(i) {
  const name = FAKE[i % FAKE.length] + (i >= FAKE.length ? i : '');
  const lazy = Math.random() < LAZY;
  let pid = null, ws = null, me = -1, sb = null, tl = null, pos = null, running = false, jn = 0;
  let outFlag = false, last = { x: 0, y: 0, j: 0 }, lastAt = 0, ang = Math.random() * Math.PI * 2, timer = null;
  const send = (m) => { if (ws && ws.readyState === 1) { const s = JSON.stringify(m); stats.bytes += s.length; ws.send(s); } };
  const take = (h) => {
    if (!h) return;
    sb = stackBoard(h.radii); tl = h.tl.split('').map(Number); pos = h.pl; me = h.you ? h.you.i : -1; running = !!h.running || h.practiceUntil > 0;   // 연습 시간에도 움직임
  };
  const tileAt = (layer, x, y) => { const id = cellAt(sb, layer, x, y); return id < 0 ? 3 : tl[id]; };   // 3 = 판 밖
  const think = () => {
    if (!running || !sb || me < 0 || !pos) return;
    const p = pos.find((q) => q[0] === me);
    if (!p || p[4] >= 2) { emit(0, 0, 0); return; }   // 추락·탈락 중
    if (lazy) { emit(0, 0, 0); return; }
    const x = p[1] / 100, y = p[2] / 100, layer = p[3];
    let best = null;
    for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, Math.PI]) {
      const a = ang + da;
      let s = 0;
      for (const [d, w] of [[1.2, 3], [2.4, 2], [3.6, 1]]) {
        const t = tileAt(layer, x + Math.cos(a) * d, y + Math.sin(a) * d);
        s += w * (t === 0 ? 2 : t === 1 ? -0.5 : -3);
      }
      s -= Math.abs(da) * 0.4 - Math.random() * 0.3;
      if (!best || s > best.s) best = { s, a };
    }
    ang = best.a;
    const ahead = tileAt(layer, x + Math.cos(ang) * 1.0, y + Math.sin(ang) * 1.0);
    const far = tileAt(layer, x + Math.cos(ang) * 3.0, y + Math.sin(ang) * 3.0);
    const hole = (ahead === 2 || ahead === 3) && far === 0;
    if (hole && Math.random() < 0.8) jn++;
    emit(Math.round(Math.cos(ang) * 100 / 5) * 5, Math.round(Math.sin(ang) * 100 / 5) * 5, jn);
  };
  const emit = (x, y, j) => {
    const now = Date.now();
    const same = x === last.x && y === last.y && j === last.j;
    if (same || now - lastAt < 72) return;   // 변화가 있을 때만, 최대 약 14회/초
    last = { x, y, j }; lastAt = now;
    stats.sent++;
    send({ t: 'in', x, y, j });
  };
  const connect = () => {
    ws = new WebSocket(`${WS}/ws/${code}?role=player`);
    ws.onopen = () => send({ t: 'join', pid, name, avatar: { animal: ANIMALS[i % ANIMALS.length], color: i % 10, acc: 'none' } });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') { pid = m.pid; take(m.hex); }
      else if (m.t === 'countdown') take({ ...m.hex, you: { i: m.hex.roster.indexOf(pid) } });
      else if (m.t === 'hexGo') running = true;
      else if (m.t === 'hexTick') {
        if (!tl) return;
        stats.ticks++;
        pos = m.p;
        for (const id of m.s) tl[id] = 1;
        for (const id of m.g) tl[id] = 2;
        const mine = m.p.find((q) => q[0] === me);
        if (mine && mine[4] === 3 && !outFlag) { outFlag = true; stats.outs++; }
      } else if (m.t === 'final') { running = false; emit(0, 0, jn); }
    };
    ws.onclose = (ev) => { if ([4000, 4001, 4002, 4003, 4004].includes(ev.code)) return; setTimeout(connect, 1500); };
  };
  connect();
  timer = setInterval(think, 80);
  return () => clearInterval(timer);
}

function driver(hostKey) {
  const config = { style: 'hexrun', hexSec: SEC, mode: TEAMS > 1 ? 'team' : 'solo', teamCount: Math.max(2, TEAMS), level: LEVEL, hexMap: MAP, hexFx: FXON, hexRounds: ROUNDS, hexPractice: PRACTICE };
  const ws = new WebSocket(`${WS}/ws/${code}?role=host&key=${hostKey}`);
  let ticks = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'hello' && m.phase === 'lobby') { ws.send(JSON.stringify({ t: 'setup', config })); setTimeout(() => ws.send(JSON.stringify({ t: 'start' })), WAIT * 1000 + N * 60); log('[host] 곧 시작'); }
    else if (m.t === 'hexTick') { if (++ticks % 100 === 0) log(`[host] ${Math.round(m.ms / 1000)}초 · 생존 ${m.alive}명`); }
    else if (m.t === 'final') { log('[host] 끝', m.ranking.slice(0, 3).map((r) => `${r.rank}.${r.name}`).join(' '), stats); setTimeout(() => process.exit(0), 500); }
  };
}

if (!code) {
  const r = await (await fetch(`${BASE}/api/room`, { method: 'POST' })).json();
  code = r.code;
  console.log(`방 코드: ${code}\n학생 참가: ${BASE}/p/${code}\n빔: ${BASE}/host?code=${code}&key=${r.hostKey}`);
  if (DRIVE) driver(r.hostKey);
}
for (let i = 0; i < N; i++) { bot(i); await sleep(70); }
log(`봇 ${N}명 접속`);
