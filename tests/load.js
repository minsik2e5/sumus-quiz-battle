// 부하 점검 (npm test 와 별도): 한 수업 방에 가짜 학생 N명(기본 50)을 넣고 10게임을 차례로 돌려
// 서버 CPU · 학생 1명이 받는 전송량 · 응답 지연(왕복)을 잰다.
//   npm run load            → 50명
//   npm run load -- 60 ld   → 60명, 땅따먹기만
// 기준(넘으면 실패): 지연 p95 250ms 이하 · 학생 1명 수신 60KB/s 이하 · 끊김 0
const { spawn } = require('node:child_process');
const net = require('node:net');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { io } = require('socket.io-client');

const ROOT = path.join(__dirname, '..');
const N = Math.max(2, Math.min(60, +(process.argv[2] || 50)));
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const RUN_MS = 12000;
const LIMIT = { p95: 250, kbps: 60 };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
const get = (url) => new Promise((res, rej) => { const q = http.get(url, (r) => { r.resume(); r.on('end', () => res(r.statusCode)); }); q.on('error', rej); q.setTimeout(1000, () => q.destroy(new Error('timeout'))); });

// 서버 프로세스 CPU 시간(ms) — 리눅스는 /proc, 그 밖에는 잴 수 없음(null)
function cpuMs(pid) {
  try { const f = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (+f[11] + +f[12]) * 10; } catch (_) { return null; }
}
const conn = (url) => new Promise((res, rej) => {
  const s = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, timeout: 8000 });
  s.bytes = 0; s.drops = 0;
  s.byEv = {};
  s.once('connect', () => { s.io.engine.on('data', (d) => { const n = typeof d === 'string' ? d.length : (d.byteLength || 0); s.bytes += n; if (process.env.BYEV && typeof d === 'string') { const m = /^\d+\["([^"]+)"/.exec(d); const k = m ? m[1] : '?'; s.byEv[k] = (s.byEv[k] || 0) + n; } }); res(s); });
  s.on('disconnect', () => { s.drops++; });
  s.once('connect_error', rej);
});
const ask = (s, ev, d, ms = 5000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('ack timeout ' + ev)), ms); s.emit(ev, d, (r) => { clearTimeout(t); res(r); }); });

// 게임별: 입장 이벤트, 시작, 학생 동작(초당 몇 번), 설정
const Q = { text: 'Q', options: [{ text: 'a' }, { text: 'b' }], answer: 0, time: 20 };
const GAMES = {
  quiz: { join: 'player:join', resume: 'host:resume', cfg: { questions: [Q, Q, Q], auto: false }, start: (h) => h.emit('host:next'),
    act: (s, t) => { const a = t / 900 + s.k; s.emit('p', [+(Math.cos(a) * 0.5).toFixed(4), +(Math.sin(a) * 0.5).toFixed(4), 1, 1, s.ep | 0]); }, hz: 20 },
  mg: { join: 'mg:join', resume: 'mg:resume', start: (h) => h.emit('mg:start'), act: (s, t) => s.emit('mg:run', Math.floor(t / 700 + s.k) % 2 === 0), hz: 2 },
  jr: { join: 'jr:join', resume: 'jr:resume', start: (h) => h.emit('jr:start'), act: (s) => s.emit('jr:jump', { ts: Date.now() }), hz: 1 },
  bk: { join: 'bk:join', resume: 'bk:resume', start: (h) => h.emit('bk:start'), act: (s, t) => s.emit('bk:in', { dir: [-1, 0, 1][Math.floor(t / 400 + s.k) % 3], ts: Date.now() }), hz: 5 },
  tw: { act: (s) => s.emit('tw:a', { k: 'tap', ts: Date.now() }), hz: 6 },
  nc: { act: (s) => { if (Math.random() < 0.08) s.emit('nc:a', { k: 'press', ts: Date.now() }); }, hz: 2 },
  ch: { act: (s) => s.emit('ch:a', { k: 'sit', i: Math.floor(Math.random() * 60), ts: Date.now() }), hz: 2 },
  rx: { act: (s) => s.emit('rx:a', { k: 'tap', n: s.sigN || 0, ms: 200 + Math.random() * 200 }), hz: 1, on: (s) => s.on('rx:sig', (d) => { s.sigN = d.n; }) },
  zb: { act: (s, t) => { const a = t / 900 + s.k; s.emit('zb:a', { k: 'p', v: [+(Math.cos(a) * 0.5).toFixed(4), +(Math.sin(a) * 0.5).toFixed(4), 1, s.ep | 0] }); }, hz: 20, on: (s) => s.on('zb:me', (d) => { s.ep = d.ep; }) },
  zt: { act: (s, t) => { const a = t / 900 + s.k; if (s.at) s.emit('zt:a', { k: 'p', v: [+(s.at.x + Math.cos(a)).toFixed(2), +(s.at.y + Math.sin(a)).toFixed(2), s.at.ep] }); }, hz: 20, on: (s) => s.on('zt:me', (d) => { s.at = d; }) },
  cr: { act: (s, t) => { const a = t / 900 + s.k; if (s.at) s.emit('cr:a', { k: 'p', v: [+(s.at.x + Math.cos(a)).toFixed(2), +(s.at.y + Math.sin(a)).toFixed(2), s.at.ep] }); }, hz: 20, on: (s) => s.on('cr:me', (d) => { s.at = d; }) },
  ld: { cfg: { teams: 4, time: 60 }, act: (s) => s.emit('ld:a', { k: 'tap', i: Math.floor(Math.random() * 140) }), hz: 1.7 },
  dr: { cfg: { time: 100 }, act: (s, t) => { // 그리는 사람은 획을 20Hz로, 나머지는 가끔 답
    if (s.drawing) s.emit('dr:a', { k: 's', id: 1 + Math.floor(t / 1500), c: 0, w: 1, pts: [Math.round(500 + Math.cos(t / 200) * 300), Math.round(375 + Math.sin(t / 200) * 250)] });
    else if (Math.random() < 0.05) s.emit('dr:a', { k: 'g', text: '정답' + Math.floor(Math.random() * 99) });
  }, hz: 20, on: (s) => { s.on('dr:pick', () => { s.emit('dr:a', { k: 'pick', i: 0 }); s.drawing = true; }); s.on('dr:phase', (p) => { if (p.sub === 'reveal') s.drawing = false; }); } },
};
for (const k of Object.keys(GAMES)) GAMES[k] = Object.assign({ join: k + ':join', resume: k + ':resume', start: null, cfg: {} }, GAMES[k]);

async function runGame(url, pid, kind) {
  const G = GAMES[kind];
  const home = await conn(url); const sess = await ask(home, 'sess:create', { first: kind, [kind]: G.cfg }); home.close();
  if (!sess.ok) throw new Error('sess:create ' + JSON.stringify(sess));
  const h = await conn(url); await ask(h, G.resume, { pin: sess.pin, hostKey: sess[kind].hostKey });
  const st = [];
  for (let i = 0; i < N; i++) { // 학생 입장 (실제처럼 조금씩)
    const s = await conn(url); s.k = i * 0.37; if (G.on) G.on(s);
    s.on('tp', (d) => { s.ep = d.ep; });
    const r = await ask(s, G.join, { pin: sess.pin, name: '학생' + (i + 1), av: { animal: 'cat', color: i % 8 } });
    if (!r.ok) throw new Error(kind + ' join ' + JSON.stringify(r));
    s.ep = (r.pos && r.pos.ep) | 0; st.push(s);
  }
  await sleep(500);
  if (G.start) G.start(h); else { const r = await ask(h, kind + ':start', null); if (!r.ok) throw new Error(kind + ' start ' + JSON.stringify(r)); }
  await sleep(4200); // 카운트다운
  for (const s of st) { s.bytes = 0; s.byEv = {}; } h.bytes = 0;
  const c0 = cpuMs(pid), t0 = Date.now();
  const timers = st.map((s) => setInterval(() => { try { G.act(s, Date.now() - t0); } catch (_) {} }, 1000 / G.hz));
  const rtt = []; // 학생 5명이 0.25초마다 시계 요청 → 서버가 바빠도 바로 답하는지
  const probe = st.filter((_, i) => i % Math.ceil(N / 5) === 0);
  const pt = setInterval(() => { for (const s of probe) { const a = Date.now(); s.emit('time', null, () => rtt.push(Date.now() - a)); } }, 250);
  await sleep(RUN_MS);
  timers.forEach(clearInterval); clearInterval(pt);
  const secs = (Date.now() - t0) / 1000, c1 = cpuMs(pid);
  rtt.sort((a, b) => a - b);
  const kb = st.map(s => s.bytes / 1024 / secs).sort((a, b) => a - b);
  const out = { kind, cpu: c0 == null ? null : Math.round((c1 - c0) / (secs * 10)), p50: rtt[Math.floor(rtt.length * 0.5)] || 0, p95: rtt[Math.floor(rtt.length * 0.95)] || 0,
    kbAvg: kb.reduce((a, b) => a + b, 0) / kb.length, kbMax: kb[kb.length - 1], hostKb: h.bytes / 1024 / secs, drops: st.reduce((a, s) => a + s.drops, 0) + h.drops };
  if (process.env.BYEV) { const e = st[0].byEv; console.log('   ', kind, Object.entries(e).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${(v / 1024 / secs).toFixed(1)}KB/s`).join(' · ')); }
  for (const s of st) s.close(); h.close();
  return out;
}

(async () => {
  const port = await freePort(), url = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: Object.assign({}, process.env, { PORT: String(port) }), stdio: ['ignore', 'ignore', 'inherit'] });
  const kill = () => { try { child.kill(); } catch (_) {} };
  process.on('exit', kill);
  for (let i = 0; i < 150; i++) { try { if ((await get(url + '/api/info')) === 200) break; } catch (_) {} await sleep(100); }
  console.log(`부하 점검: 한 방에 학생 ${N}명 · 게임마다 ${RUN_MS / 1000}초\n`);
  console.log('게임   CPU   지연p50  지연p95  학생수신(평균/최대)   선생님수신  끊김  판정');
  let bad = 0;
  for (const k of Object.keys(GAMES)) {
    if (ONLY && !ONLY.includes(k)) continue;
    try {
      const r = await runGame(url, child.pid, k);
      const ok = r.p95 <= LIMIT.p95 && r.kbMax <= LIMIT.kbps && r.drops === 0;
      if (!ok) bad++;
      console.log(`${k.padEnd(5)} ${r.cpu == null ? '  - ' : String(r.cpu).padStart(3) + '%'}  ${String(r.p50).padStart(5)}ms  ${String(r.p95).padStart(5)}ms   ${r.kbAvg.toFixed(1).padStart(5)} / ${r.kbMax.toFixed(1).padStart(5)} KB/s   ${r.hostKb.toFixed(1).padStart(6)} KB/s  ${String(r.drops).padStart(3)}   ${ok ? 'ok' : 'FAIL'}`);
    } catch (e) { bad++; console.log(`${k.padEnd(5)} 오류: ${e.message}`); }
    await sleep(300);
  }
  console.log(`\nCPU = 서버 프로세스가 코어 1개를 쓴 비율 (같은 PC에서 가짜 학생도 함께 돌아서 실제보다 지연이 조금 큼)`);
  kill(); process.exit(bad ? 1 : 0);
})();
