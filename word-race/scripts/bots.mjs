#!/usr/bin/env node
// 테스트용 봇 학생들 (Node 22+, 전역 WebSocket 사용)
//   node scripts/bots.mjs                          → 새 방 만들고 빔 주소 출력, 봇 25명 입장
//   node scripts/bots.mjs --code 1234              → 진짜 빔이 만든 방에 봇만 입장
//   node scripts/bots.mjs --n 30 --base http://localhost:8787
//   node scripts/bots.mjs --drive                  → 봇이 빔 역할도 함 (setup→start→next 자동, 폰 화면 테스트용)
//   node scripts/bots.mjs --drive --mode team --n 0  (봇 없이 빔만 자동 진행, 내 폰으로 참가)
//   --style classic|bell|race|boss  (방식 지정, --drive 와 함께)
//   옵션: --kinds mc_en_ko,type_ko  --count 8  --time 10  --correct 0.7  --quiet
//         --auto 4 (자동 진행 4초, 빔이 next 안 보냄)  --toggle (게임 중 setAuto 켜고 끄기 시험)  --cheer (봇이 응원)

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const BASE = String(opt('base', 'http://localhost:8787')).replace(/\/$/, '');
const N = Number(opt('n', 25));
const DRIVE = !!opt('drive', false);
const QUIET = !!opt('quiet', false);
const CORRECT = Number(opt('correct', 0.7));
const MODE = opt('mode', 'solo');
const STYLE = opt('style', 'classic');   // classic | bell | race | boss | tile
const KINDS = String(opt('kinds', 'mc_en_ko,mc_ko_en,type_ko,type_en')).split(',');
const COUNT = Number(opt('count', 10));
const TIME = Number(opt('time', 12));
const AUTO = opt('auto', false);
const AUTO_SEC = AUTO === true ? 6 : Number(AUTO) || 6;
const TOGGLE = !!opt('toggle', false);
const CHEER = !!opt('cheer', false);
let code = opt('code', null);
const WS_BASE = BASE.replace(/^http/, 'ws');

const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
const ACCS = ['none', 'beanie', 'bow', 'cap', 'crown', 'glasses', 'headphones', 'sprout', 'flower', 'star'];
const NAMES = ['민준', '서연', '도윤', '하은', '지호', '수아', '예준', '지유', '시우', '하린', '주원', '서윤', '건우', '채원', '우진', '지아', '현우', '다은', '선우', '예린', '유준', '소율', '은우', '아린', '정우', '수빈', '태윤', '나은', '시윤', '유나'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => { if (!QUIET) console.log(...a); };

// 정답 찾기용 단어/상식 데이터 (있으면 사용; 없으면 그냥 찍기)
let WORDS = [], TRIVIA = [];
try { const m = await import('../public/data/words.js'); WORDS = (m.BOOKS || []).flatMap((b) => b.words.map((w) => ({ ...w, id: `${b.id}:${w.n}` }))); } catch { /* 없음 */ }
try { const m = await import('../public/data/trivia.js'); TRIVIA = m.TRIVIA || []; } catch { /* 없음 */ }
const SAMPLE = [
  ['accept', '받아들이다', '동', '🤝'], ['break', '깨다, 부수다', '동', '💥'], ['shape', '~을 형성하다, 결정짓다', '동', '🔷'], ['hurt', '다치게 하다', '동', '🤕'],
  ['communicate', '의사소통하다', '동', '💬'], ['apple', '사과', '명', '🍎'], ['library', '도서관', '명', '📚'], ['brave', '용감한', '형', '🦁'],
  ['quickly', '빨리', '부', '⚡'], ['remember', '기억하다', '동', '🧠'], ['island', '섬', '명', '🏝️'], ['friendly', '친절한', '형', '😊'],
  ['look after', '~을 돌보다', '동', '👶'], ['receive', '받다', '동', '📦'], ['ocean', '바다', '명', '🌊'], ['decide', '결정하다', '동', '🤔'],
].map(([word, meaning, pos, pic], i) => ({ id: `sample:${i + 1}`, word, meaning, pos, pic }));
const DATA = WORDS.length ? WORDS : SAMPLE;
const firstMap = (key) => { const m = new Map(); for (const w of DATA) if (!m.has(w[key])) m.set(w[key], w); return m; };
const byWord = firstMap('word');
const byMeaning = firstMap('meaning');
const byQ = new Map(TRIVIA.map((t) => [t.q, t]));

function smartAnswer(q) {
  const know = Math.random() < CORRECT;
  if (q.kind === 'mc_en_ko') { const i = Math.max(-1, ...DATA.filter((x) => x.word === q.prompt).map((x) => q.choices.indexOf(x.meaning))); return { choice: know && i >= 0 ? i : Math.floor(Math.random() * 4) }; }
  if (q.kind === 'mc_ko_en') { const i = Math.max(-1, ...DATA.filter((x) => x.meaning === q.prompt).map((x) => q.choices.indexOf(x.word))); return { choice: know && i >= 0 ? i : Math.floor(Math.random() * 4) }; }
  if (q.kind === 'trivia') { const t = byQ.get(q.prompt); const i = t ? q.choices.indexOf(t.choices[t.answer]) : -1; return { choice: know && i >= 0 ? i : Math.floor(Math.random() * 4) }; }
  if (q.kind === 'type_ko') { const w = byWord.get(q.prompt); return { text: know && w ? w.meaning.split(',')[0] : pick(['몰라', '사과', '음...', '달리다']) }; }
  if (q.kind === 'type_en') { const w = byMeaning.get(q.prompt); return { text: know && w ? w.word : pick(['idk', 'apple', 'run', 'hmm']) }; }
  return { choice: 0 };
}

async function createRoom() {
  const res = await fetch(`${BASE}/api/room`, { method: 'POST' });
  if (!res.ok) throw new Error(`방 만들기 실패 ${res.status}`);
  return res.json();
}

const stats = { joined: 0, answers: 0, accepted: 0, results: 0, errors: 0, hints: 0 };

function bot(i) {
  const name = NAMES[i % NAMES.length] + (i >= NAMES.length ? i : '');
  const avatar = { animal: pick(ANIMALS), color: Math.floor(Math.random() * 10), acc: pick(ACCS) };
  let pid = null, ws = null, items = {}, myTeam = null;
  const connect = () => {
    ws = new WebSocket(`${WS_BASE}/ws/${code}?role=player`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', pid, name, avatar }));
    ws.onmessage = async (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') { if (!pid) stats.joined++; pid = m.pid; items = m.items; myTeam = m.team; }
      else if (m.t === 'question') {
        const q = m;
        const wait = 1000 + Math.random() * 7000;
        if (Math.random() < 0.15) {
          const have = Object.keys(items).filter((k) => items[k] > 0);
          if (have.length) setTimeout(() => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'item', qi: q.qi, item: pick(have) })), wait / 2);
        }
        await sleep(wait);
        if (ws.readyState !== 1) return;
        stats.answers++;
        ws.send(JSON.stringify({ t: 'answer', qi: q.qi, ...smartAnswer(q) }));
      } else if (m.t === 'accepted') stats.accepted++;
      else if (m.t === 'hint') { stats.hints++; items = m.items; }
      else if (m.t === 'team') items = m.items;
      else if (m.t === 'result') {
        stats.results++; items = m.items;
        if (CHEER && Math.random() < 0.5) for (let k = 0; k < 2; k++) ws.send(JSON.stringify({ t: 'cheer', kind: pick(['heart', 'clap', 'fire', 'laugh']) }));   // 2번째는 서버가 버림
      }
      else if (m.t === 'error') { stats.errors++; log(`[${name}] error: ${m.msg}`); }
      else if (m.t === 'kicked') log(`[${name}] kicked`);
      else if (m.t === 'final' && i === 0) log(`[${name}] final rank ${m.rank}/${m.of} score ${m.score}`, m.team ? `team ${JSON.stringify(m.team)}` : '');
    };
    ws.onclose = (ev) => {
      if ([4000, 4001, 4002, 4003, 4004].includes(ev.code)) return log(`[${name}] closed ${ev.code}`);
      setTimeout(connect, 1000 + Math.random() * 2000);
    };
    ws.onerror = () => {};
  };
  connect();
  return { get pid() { return pid; } };
}

function driver(hostKey) {
  const words = DATA.slice(0, Math.max(COUNT, 4)).map(({ id, word, meaning, pos, pic }) => ({ id, word, meaning, pos, pic }));
  const config = {
    style: STYLE, mode: MODE, teamCount: 2, teamPick: 'auto', kinds: KINDS, order: 'random', count: COUNT,
    time: { mc: TIME, type: TIME + 5, trivia: TIME }, words, pool: DATA.slice(0, 400), trivia: TRIVIA.slice(0, 5), triviaEvery: 4, boardEvery: 4, auto: !!AUTO, autoSec: AUTO_SEC,
  };
  const ws = new WebSocket(`${WS_BASE}/ws/${code}?role=host&key=${hostKey}`);
  let autoOn = !!AUTO;
  const hostAuto = () => autoOn;
  ws.onmessage = async (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'hello') {
      log(`[host] hello phase=${m.phase} players=${m.players.length} joinUrl=${m.joinUrl}`);
      if (m.phase === 'lobby') {
        ws.send(JSON.stringify({ t: 'setup', config }));
        const wait = N > 0 ? 3000 + N * 60 : 20000;
        log(`[host] ${wait / 1000}s 후 시작`);
        setTimeout(() => ws.send(JSON.stringify({ t: 'start' })), wait);
      }
    } else if (m.t === 'question') log(`[host] Q${m.n}/${m.total} ${m.kind} "${m.prompt}" of=${m.of}${m.final ? ' FINAL' : ''}${m.x2 ? ' x2' : ''}`);
    else if (m.t === 'reveal') {
      log(`[host] reveal "${m.answerText}" correct=${m.results.filter((r) => r.ok).length}/${m.results.length} leader=${m.leader}${m.autoEndsAt ? ' auto' : ''}${m.x2 ? ' x2' : ''}`);
      stats.reveals = (stats.reveals || 0) + 1;
      // --toggle: 2번째 정답공개에서 자동 진행을 켰다가(자동이면 껐다가) 4번째에서 되돌림
      if (TOGGLE && (stats.reveals === 2 || stats.reveals === 4)) { autoOn = stats.reveals === 2 ? !AUTO : !!AUTO; ws.send(JSON.stringify({ t: 'setAuto', on: autoOn, sec: 3 })); }
      if (!hostAuto(m)) setTimeout(() => ws.send(JSON.stringify({ t: 'next' })), 3000);
    } else if (m.t === 'board') { log(`[host] board top: ${m.ranking.slice(0, 3).map((r) => `${r.name}(${r.score})`).join(', ')}`); if (!hostAuto(m)) setTimeout(() => ws.send(JSON.stringify({ t: 'next' })), 3000); }
    else if (m.t === 'auto') { stats.autoMsgs = (stats.autoMsgs || 0) + 1; log(`[host] auto on=${m.on} sec=${m.sec} endsAt=${m.endsAt ? m.endsAt - m.now : '-'}`); }
    else if (m.t === 'cheer') stats.cheers = (stats.cheers || 0) + 1;
    else if (m.t === 'final') { log(`[host] FINAL podium: ${m.ranking.slice(0, 3).map((r) => `${r.rank}.${r.name}(${r.score})`).join(', ')}`, m.teams.length ? JSON.stringify(m.teams.map((t) => [t.name, t.score])) : ''); log('stats', stats); }
    else if (m.t === 'error') log('[host] error', m.msg);
  };
  ws.onclose = (ev) => log('[host] closed', ev.code);
}

if (!code) {
  const r = await createRoom();
  code = r.code;
  console.log(`\n방 코드: ${code}`);
  console.log(`빔 화면: ${BASE}/host?code=${code}&key=${r.hostKey}`);
  console.log(`  (또는 콘솔에서: sessionStorage['wr.host']=JSON.stringify({code:'${code}',hostKey:'${r.hostKey}'}) 후 ${BASE}/host 새로고침)`);
  console.log(`학생 참가: ${BASE}/p/${code}\n`);
  if (DRIVE) driver(r.hostKey);
} else if (DRIVE) {
  console.log('--drive 는 새 방을 만들 때만 (hostKey 필요). --code 와 같이 쓰려면 --key 도 주세요.');
  if (opt('key', null)) driver(opt('key'));
}
for (let i = 0; i < N; i++) { bot(i); await sleep(80); }
log(`봇 ${N}명 접속 중... (Ctrl+C 로 종료)`);
setInterval(() => log('stats', stats), 30000).unref?.();
