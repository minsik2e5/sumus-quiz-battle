#!/usr/bin/env node
// 땅 없애기 불변식 점검: 빔(호스트) 연결로 틱을 받아 칸 상태를 따라가며 '바닥을 뚫는' 일이 없는지 검사한다.
//   node scripts/hexrun-audit.mjs --base http://localhost:8800 --n 16 --sec 40 [--level normal] [--map isle] [--fx]
//  검사: (1) 땅 위를 달리는 몸(상태 0)이 사라진 칸 위에 2틱 넘게 서 있으면 위반 'standing-on-gone'
//        (2) 추락 시작 이벤트가 오는데 그 자리 칸이 멀쩡(FRESH)하거나 아직 밟힘(STEPPED)이면 위반 'unjustified-fall'(경계 0.06 안은 'boundary' 로 따로 셈)
//        (3) 공중(상태 1) 아닌데 한 틱에 1.2단위 넘게 이동하면 위반 'teleport'(착지 스냅 제외)
import { spawn } from 'node:child_process';
import { stackBoard } from '../public/shared/hex.js';
import { cellAt, cellCenters } from '../src/hexrun.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); if (i < 0) return d; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const BASE = String(opt('base', 'http://localhost:8800')).replace(/\/$/, '');
const N = Number(opt('n', 16)), SEC = Number(opt('sec', 40)), LEVEL = String(opt('level', 'normal')), MAP = String(opt('map', 'full')), FXON = !!opt('fx', false);
const WS = BASE.replace(/^http/, 'ws');
const r = await (await fetch(`${BASE}/api/room`, { method: 'POST' })).json();
const code = r.code;
const bots = spawn('node', [new URL('./hexrun-bots.mjs', import.meta.url).pathname, '--base', BASE, '--code', code, '--n', String(N), '--lazy', '0.2', '--quiet'], { stdio: 'ignore' });
const V = { 'standing-on-gone': 0, 'unjustified-fall': 0, boundary: 0, teleport: 0 };
const samples = [];
let sb = null, st = null, prev = new Map(), goneRun = new Map(), ticks = 0, falls = 0, started = false;
const ws = new WebSocket(`${WS}/ws/${code}?role=host&key=${r.hostKey}`);
const send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const near = (cx, cy, x, y) => Math.hypot(cx - x, cy - y);
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.t === 'hello' && m.phase === 'lobby' && !started) {
    started = true;
    send({ t: 'setup', config: { style: 'hexrun', hexSec: SEC, mode: 'solo', level: LEVEL, hexMap: MAP, hexFx: FXON, hexPractice: false } });
    setTimeout(() => send({ t: 'start' }), 4000 + N * 70);
  } else if (m.t === 'countdown' && m.hex) { sb = stackBoard(m.hex.radii); st = m.hex.tl.split('').map(Number); }
  else if (m.t === 'hexTick' && sb) {
    ticks++;
    const fallsNow = new Set(m.ev.filter((e) => e[0] === 1).map((e) => e[1]));
    const ok = (layer, x, y) => { const c = cellAt(sb, layer, x, y); return c < 0 || st[c] === 2; };   // 이 자리에서 떨어지는 게 정당한가 (판 밖 또는 사라진 칸)
    for (const p of m.p) {
      const [i, x100, y100, layer, mode] = p, x = x100 / 100, y = y100 / 100;
      const before = prev.get(i);
      if (before && mode === 0 && before.mode === 0 && before.layer === layer && Math.hypot(x - before.x, y - before.y) > 1.2) { V.teleport++; samples.push({ v: 'teleport', i, from: [before.x, before.y], to: [x, y], layer, k: m.k }); }
      if (mode === 0 && !ok(layer, x, y) === false && cellAt(sb, layer, x, y) >= 0) {
        const c = (goneRun.get(i) || 0) + 1; goneRun.set(i, c);
        if (c === 3) { V['standing-on-gone']++; samples.push({ v: 'standing-on-gone', i, x, y, layer, k: m.k }); }
      } else goneRun.set(i, 0);
      if (fallsNow.has(i)) {   // 이번 틱 칸 변화(s/g)를 적용하기 전 상태로 판정: 서버는 발 아래를 사라짐 처리 전에 검사한다
        falls++;
        if (!ok(layer, x, y)) {
          const nearOk = [[.03, 0], [-.03, 0], [0, .03], [0, -.03]].some(([dx, dy]) => ok(layer, x + dx, y + dy));   // 칸 경계에 걸친 위치(소수 둘째 자리 반올림 오차)
          if (nearOk) V.boundary++; else { V['unjustified-fall']++; samples.push({ v: 'unjustified-fall', i, x, y, layer, k: m.k }); }
        }
      }
      prev.set(i, { x, y, mode, layer });
    }
    for (const id of m.s) st[id] = 1;
    for (const id of m.g) st[id] = 2;
  } else if (m.t === 'final') {
    console.log(JSON.stringify({ ticks, falls, violations: V, samples: samples.slice(0, 8) }, null, 1));
    bots.kill(); process.exit(V['standing-on-gone'] + V['unjustified-fall'] + V.teleport ? 1 : 0);
  }
};
setTimeout(() => { console.log('timeout'); bots.kill(); process.exit(2); }, (SEC + 60) * 1000);
