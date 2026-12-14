#!/usr/bin/env node
// 사라지는 땅 테스트용 봇: 손님 방 만들기 + 가짜 학생 N명 + (선택) 진행자 역할
//   node scripts/tile-bots.mjs --base http://localhost:8801 --n 12 --drive            → 방 만들고 봇이 진행까지 (폰 화면 테스트용)
//   node scripts/tile-bots.mjs --base ... --n 12 --code 1234                           → 빔 화면이 만든 방에 봇만 입장 (빔 화면 테스트용)
//   옵션: --count 8 --correct 0.7 --jump 0.25 --revive 1|0 --time 8 --auto 3 --quiet
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); if (i < 0) return d; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const BASE = String(opt('base', 'http://localhost:8801')).replace(/\/$/, '');
const N = Number(opt('n', 12)), DRIVE = !!opt('drive', false), QUIET = !!opt('quiet', false);
const CORRECT = Number(opt('correct', 0.7)), JUMP = Number(opt('jump', 0.25)), COUNT = Number(opt('count', 8)), TIME = Number(opt('time', 8));
const REVIVE = String(opt('revive', '1')) !== '0', AUTO = Number(opt('auto', 3));
let code = opt('code', null);
const WS = BASE.replace(/^http/, 'ws');
const FAKE = ['홍길동', '김하나', '이두리', '박세찬', '강바다', '윤나래', '정다솜', '한별이', '오누리', '임초롱', '조은비', '문가람'];
const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => { if (!QUIET) console.log(...a); };
const WORDS = Array.from({ length: Math.max(COUNT, 8) + 4 }, (_, i) => ({ id: `s:${i}`, word: `word${i}`, meaning: `뜻${i}`, pos: '명', pic: '' }));
const stats = { moves: 0, fails: 0, falls: 0, outs: 0 };

function bot(i) {
  const name = FAKE[i % FAKE.length] + (i >= FAKE.length ? i : '');
  let pid = null, ws = null, off = 0, cur = null, sel = null, taken = [];
  const send = (m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));
  const tryMove = (blk) => {
    const y = blk.you; if (!y || !y.mover) return;
    const opts = [...(Math.random() < JUMP && y.jump.length ? y.jump : y.walk.length ? y.walk : y.jump)].filter((c) => !taken.includes(c));
    if (!opts.length) return;
    const to = pick(opts);
    const at = blk.moveStartsAt - off + 100 + Math.random() * Math.min(2500, y.ms - 800);
    setTimeout(() => send({ t: 'move', qi: blk.qi, to }), Math.max(0, at - Date.now()));
  };
  const connect = () => {
    ws = new WebSocket(`${WS}/ws/${code}?role=player`);
    ws.onopen = () => send({ t: 'join', pid, name, avatar: { animal: ANIMALS[i % ANIMALS.length], color: i % 10, acc: 'none' } });
    ws.onmessage = async (ev) => {
      const m = JSON.parse(ev.data);
      if (typeof m.now === 'number') off = m.now - Date.now();
      if (m.t === 'welcome') pid = m.pid;
      else if (m.t === 'question') {
        await sleep(600 + Math.random() * 5000);
        const ok = Math.random() < CORRECT;
        send({ t: 'answer', qi: m.qi, choice: ok ? (m.choices ? m.choices.findIndex((c) => c === window_ans(m)) : 0) : 0 });
      } else if (m.t === 'result' && m.tile) { cur = m.tile; taken = []; tryMove(m.tile); }
      else if (m.t === 'tileTaken') taken = m.taken;
      else if (m.t === 'tileMoveFail') { stats.fails++; if (m.why === 'taken' && cur) { taken = m.taken || []; tryMove(cur); } }
      else if (m.t === 'tileMoveOk') stats.moves++;
    };
    ws.onclose = (ev) => { if ([4000, 4001, 4002, 4003, 4004].includes(ev.code)) return; setTimeout(connect, 1500); };
  };
  connect();
}
// 서버는 정답을 안 알려 주므로 봇은 정답 위치를 모른다 → 방 전용 규칙: 보기 4개 중 '뜻N'이 정답 단어의 뜻
function window_ans(q) { const w = WORDS.find((x) => x.word === q.prompt || x.meaning === q.prompt); if (!w) return null; return q.kind === 'mc_en_ko' ? w.meaning : w.word; }

function driver(hostKey) {
  const config = { style: 'tile', revive: REVIVE, mode: 'solo', kinds: ['mc_en_ko'], order: 'sequential', count: COUNT, time: { mc: TIME, type: TIME + 5, trivia: TIME }, words: WORDS, pool: WORDS, trivia: [], triviaEvery: 0, auto: true, autoSec: Math.max(3, AUTO) };
  const ws = new WebSocket(`${WS}/ws/${code}?role=host&key=${hostKey}`);
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'hello' && m.phase === 'lobby') { ws.send(JSON.stringify({ t: 'setup', config })); setTimeout(() => ws.send(JSON.stringify({ t: 'start' })), 3000 + N * 80); log('[host] 곧 시작'); }
    else if (m.t === 'tileCollapse') log(`[host] 붕괴 · 생존 ${m.alive}명 · 남은 칸 ${m.fresh}${m.over ? ' · 끝' : ''}`);
    else if (m.t === 'final') { log('[host] 끝', m.ranking.slice(0, 3).map((r) => `${r.rank}.${r.name}`).join(' '), stats); }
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
