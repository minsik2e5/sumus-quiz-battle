#!/usr/bin/env node
// 땅 없애기 폰 화면 자동 점검: 실제 터치(CDP Input.dispatchTouchEvent) 로 조이스틱 드래그 + 두 번째 손가락 점프.
//   node scripts/hexrun-e2e.cjs --base http://localhost:8812 [--throttle 4] [--n 6] [--secs 35] [--shots 폴더]
// 손님 방을 scripts/hexrun-bots.mjs 로 만들고(가짜 학생 봇 N명 + 진행자), 가짜 이름 한 명으로 폰 화면에 들어가 아래를 잰다.
//   1) 출발 직후 1.5초 동안 가만히 있어도 안 떨어지는가   2) 걸어 다니며 생존 시간(목표 30초 이상)
//   3) 점프로 구멍 건너기 (시도/성공)   4) 입력(터치) → 화면 반응(속도 변화) 지연 ms
// 점검 전용 훅(URL ?dbg=1 에서만 window.__hexDbg)을 읽는다. 필요: playwright (전역 설치도 됨)
const { spawn } = require('node:child_process');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const BASE = String(opt('base', 'http://localhost:8812')).replace(/\/$/, '');
const VIEW = '3d', THROTTLE = Number(opt('throttle', 1)), N = Number(opt('n', 6)), SECS = Number(opt('secs', 35)), SHOTS = opt('shots', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FAKE = ['홍길동', '김하나', '이두리', '박세찬', '강바다', '윤나래', '정다솜', '한별이', '오누리', '임초롱', '조은비', '문가람'];

(async () => {
  const bots = spawn('node', [path.join(__dirname, 'hexrun-bots.mjs'), '--base', BASE, '--n', String(N), '--drive', '--sec', '90', '--wait', '12', '--quiet'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const code = await new Promise((res) => { bots.stdout.on('data', (d) => { const m = /방 코드:\s*(\d+)/.exec(String(d)); if (m) res(m[1]); }); });
  const R = { view: VIEW, code };
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const cheersIn = [];
  p.on('websocket', (ws) => ws.on('framereceived', (f) => { try { const m = JSON.parse(String(f.payload)); if (m.t === 'cheer') cheersIn.push(m); } catch { /* */ } }));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /hexrun/.test(m.text())) { if (!/vibrate/.test(m.text())) errs.push(m.text().slice(0, 160)); } });
  try {
    await p.goto(`${BASE}/play?code=${code}&dbg=1`);
    await p.waitForTimeout(1200);
    await p.fill('#nameInput', FAKE[6]).catch(() => { });
    await p.click('#joinGo');
    await p.waitForFunction(() => document.querySelector('#s-hex.on'), null, { timeout: 60000 });
    // 연습 시나리오: 연습(10초) 동안 이동·점프가 되고, 안 떨어지고, 출발 때 위치가 이어지는가
    {
      const cdp0 = await ctx.newCDPSession(p);
      const pre0 = await p.evaluate(() => ({ pre: !!window.__hexDbg.pre, mv: !!window.__hexDbg.mv, level: window.__hexDbg.level }));
      R.practice = { started: pre0.pre, mvFromServer: pre0.mv, level: pre0.level };
      if (pre0.pre) {
        const r0 = await p.evaluate(() => { const r = document.getElementById('hxStick').getBoundingClientRect(), j = document.getElementById('hxJumpZ').getBoundingClientRect(); return { x: r.left + 80, y: r.top + r.height / 2, jx: j.left + j.width / 2, jy: j.top + j.height / 2 }; });
        const tp0 = (type, pts) => cdp0.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
        await tp0('touchStart', [{ x: r0.x, y: r0.y, id: 1 }]);
        let ang0 = 0, moved = 0, jumped = false, fell = false, last = null, lastPre = null, n0 = 0, cdCount = false;
        const T1 = Date.now();
        while (Date.now() - T1 < 25000) {
          ang0 += 0.5;
          await tp0('touchMove', [{ x: r0.x + Math.cos(ang0) * 55, y: r0.y + Math.sin(ang0) * 55, id: 1 }]);
          if (++n0 % 6 === 0) { await tp0('touchStart', [{ x: r0.x + Math.cos(ang0) * 55, y: r0.y + Math.sin(ang0) * 55, id: 1 }, { x: r0.jx, y: r0.jy, id: 2 }]); await sleep(60); await tp0('touchEnd', [{ x: r0.x + Math.cos(ang0) * 55, y: r0.y + Math.sin(ang0) * 55, id: 2 }]); }
          await sleep(120);
          const q = await p.evaluate(() => { const H = window.__hexDbg; return { x: H.b.x, y: H.b.y, jt: H.b.jt, fall: !!H.fall, out: H.out, pre: !!H.pre, run: H.running, cnt: !document.getElementById('hxCount').hidden, rule: !document.getElementById('hxRule').hidden, layer: H.layer }; });
          if (q.pre) { if (last) moved += Math.hypot(q.x - last.x, q.y - last.y); last = q; lastPre = q; if (q.jt > 0) jumped = true; if (q.cnt) cdCount = true; if (q.fall || q.out || q.layer !== 0) fell = true; }
          if (q.run) { R.practice.moved = +moved.toFixed(1); R.practice.jumped = jumped; R.practice.noFall = !fell; R.practice.countdownShownWhileMoving = cdCount; R.practice.handoffDist = lastPre ? +Math.hypot(q.x - lastPre.x, q.y - lastPre.y).toFixed(2) : null; R.practice.sec = +((Date.now() - T1) / 1000).toFixed(1); break; }
        }
        await tp0('touchEnd', []);
      }
    }
    const t00 = Date.now();
    const st = () => p.evaluate(() => { const H = window.__hexDbg; const b = H.b; return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, jt: b.jt, jcd: b.jcd, fall: !!H.fall, out: H.out, layer: H.layer, over: H.over, scr: document.querySelector('.scr.on')?.id, on3d: !!(H.r3 && H.r3.on) }; });
    await sleep(500);
    R.on3d = (await st()).on3d;
    // 1) 출발 직후 1.5초 가만히
    let still = true;
    while (Date.now() - t00 < 1500) { const s = await st(); if (s.fall || s.out) still = false; await sleep(100); }
    R.stoodStill1_5s = still;
    // 입력 → 화면 반응 지연 (터치 이벤트 시각 → 속도가 0.5 를 넘는 첫 프레임)
    await p.evaluate(() => {
      window.__lat = [];
      const z = document.getElementById('hxStick'); let t0 = 0, busy = false;
      // 손가락을 처음 움직인 순간(데드존 밖) → 캐릭터 속도가 0.5 를 넘는 첫 프레임
      z.addEventListener('pointermove', (e) => { if (busy || window.__lat.length >= 4 || Math.hypot(window.__hexDbg.b.vx, window.__hexDbg.b.vy) > 0.2) return; busy = true; t0 = performance.now(); const H = window.__hexDbg; const f = () => { if (Math.hypot(H.b.vx, H.b.vy) > 0.5) { window.__lat.push(performance.now() - t0); busy = false; } else if (performance.now() - t0 < 1500) requestAnimationFrame(f); else busy = false; }; requestAnimationFrame(f); });
    });
    const cdp = await ctx.newCDPSession(p);
    if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    const rect = (id) => p.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, id);
    const jz = await rect('hxJumpZ');
    const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const sz = await rect('hxStick');
    const ox = sz.x, oy = Math.min(sz.y + sz.h * 0.25, 790);   // 왼쪽 영역 아무 데나
    let finger = { x: ox, y: oy };
    const jump = async () => { await tp('touchStart', [{ ...finger, id: 1 }, { x: jz.x, y: jz.y, id: 2 }]); await sleep(60); await tp('touchEnd', [{ ...finger, id: 1 }]); await sleep(1); await tp('touchStart', [{ ...finger, id: 1 }]); };
    await tp('touchStart', [{ ...finger, id: 1 }]);
    const lat = [];
    // 2·3) 걸어 다니기: 멀쩡한 칸이 많은 쪽으로, 앞이 구멍이면 점프
    const T0 = Date.now(); let jumps = 0, jumpOk = 0, pending = null, shot = 0, lastJump = 0;
    while ((Date.now() - T0) / 1000 < SECS) {
      const dec = await p.evaluate(async () => {
        const H = window.__hexDbg; if (!H || H.out || H.fall) return null;
        const { xyToHex } = await import('/shared/hexmove.js');
        const cellAt = (x, y) => { const h = xyToHex(x, y); const id = H.sb.at(H.layer, h.q, h.r); return id < 0 ? 2 : H.st[id]; };
        const sp = Math.hypot(H.b.vx, H.b.vy);
        const hd = sp > 0.5 ? Math.atan2(H.b.vy, H.b.vx) : null;
        // 방향마다: 멀쩡한 칸이 이어지는 거리(run). 그 앞이 구멍이고 너머 3~4.5 단위에 멀쩡한 칸이 있으면 점프 후보
        const jumpOk = H.b.jt <= 0 && H.b.jcd <= 0;
        let best = 0, bs = -1e9, gap = false;
        for (let i = 0; i < 32; i++) {
          const an = i / 32 * Math.PI * 2, cx = Math.cos(an), cy = Math.sin(an);
          let run = 0;
          while (run < 9 && cellAt(H.b.x + cx * (run + 1.2), H.b.y + cy * (run + 1.2)) === 0) run += 1.2;
          let score = run, canJump = false;
          if (run < 3 && jumpOk && sp > 1) {
            for (const d of [3.0, 3.6, 4.2]) if (cellAt(H.b.x + cx * d, H.b.y + cy * d) === 0 && cellAt(H.b.x + cx * (d + 1.2), H.b.y + cy * (d + 1.2)) === 0) { canJump = true; score = 3 + 3; break; }
          }
          let far = 0;   // 멀리(6~10 단위) 멀쩡한 칸이 많은 쪽을 살짝 선호 (막다른 길 피하기)
          for (const d of [6, 7.5, 9, 10.5]) for (const o of [-0.35, 0, 0.35]) if (cellAt(H.b.x + Math.cos(an + o) * d, H.b.y + Math.sin(an + o) * d) === 0) far += 1;
          score += far * 0.35;
          if (hd !== null && Math.abs(Math.atan2(Math.sin(an - hd), Math.cos(an - hd))) < 0.5) score += 0.8;
          if (score > bs) { bs = score; best = an; gap = canJump; }
        }
        return { a: best, gap, layer: H.layer };
      });
      if (dec) {
        finger = { x: ox + Math.cos(dec.a) * 55, y: oy + Math.sin(dec.a) * 55 };
        await tp('touchMove', [{ ...finger, id: 1 }]);
        if (dec.gap && Date.now() - lastJump > 1200) { lastJump = Date.now(); jumps++; pending = { t: Date.now(), layer: dec.layer }; await jump(); }
      }
      const s = await st();
      if (pending && Date.now() - pending.t > 1300) { if (!s.fall && !s.out && s.layer === pending.layer) jumpOk++; pending = null; }
      if (!shot && Date.now() - T0 > 2500 && SHOTS) { shot = 1; await p.screenshot({ path: path.join(SHOTS, `e2e-${VIEW}.png`) }); }
      if (s.out || s.scr === 's-final') { R.diedAtSec = +((Date.now() - T0) / 1000).toFixed(1); break; }
    }
    await tp('touchEnd', []);
    const s = await st();
    R.surviveSec = +(((R.diedAtSec ?? (Date.now() - T0) / 1000)).toFixed(1));
    R.survived30 = R.surviveSec >= 30 || (s.scr === 's-final' && !s.out);
    R.jumpTries = jumps; R.jumpOk = jumpOk;
    R.latencyMs = await p.evaluate(() => window.__lat.map((v) => Math.round(v)));
    R.quality = await p.evaluate(() => window.__hexDbg.r3 && window.__hexDbg.r3.q); R.fps = await p.evaluate(() => window.__hexDbg.r3 && Math.round(window.__hexDbg.r3.fps)); R.programs = await p.evaluate(() => { const st = window.__hexDbg.r3.sc && window.__hexDbg.r3.sc.stats(); return st && st.programs; });
    // 관전: 탈락했으면 3D 관전 화면 → 다음 친구 전환 → 응원 전송 (서버가 돌려준 cheer 와 머리 위 이모티콘 확인)
    if (s.out && s.scr === 's-hex') {
      const sp0 = await p.evaluate(() => ({ bar: !document.getElementById('hxWatch').hidden, watch: window.__hexDbg.watch, name: document.getElementById('hxWName').textContent, stick: getComputedStyle(document.getElementById('hxPad')).display, alive: window.__hexDbg.alive }));
      R.spectate = { watchBar: sp0.bar, name: sp0.name, controlsHidden: sp0.stick === 'none', startWatch: sp0.watch };
      const nx = await p.evaluate(() => { const r = document.getElementById('hxNext').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...nx, id: 5 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(400);
      R.spectate.afterNextWatch = await p.evaluate(() => window.__hexDbg.watch);
      R.spectate.nameAfterNext = await p.evaluate(() => document.getElementById('hxWName').textContent);
      const tapPt = { x: 195, y: 360 };   // 화면 탭 = 다음 친구
      const w1 = R.spectate.afterNextWatch;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...tapPt, id: 6 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(400);
      R.spectate.tapChanged = (await p.evaluate(() => window.__hexDbg.watch)) !== w1;
      const cb = await p.evaluate(() => { const r = document.querySelector('#hxCheers [data-k="fire"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...cb, id: 7 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(250);
      R.spectate.cheerEcho = cheersIn.length; R.spectate.cheerToWatched = cheersIn.some((m) => m.i === R.spectate.afterNextWatch || m.i !== undefined);
      R.spectate.emoteOnScreen = await p.evaluate(() => document.querySelectorAll('.hx-emo').length);
      // 1초 안에 다시 누르면 무시(쿨타임)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...cb, id: 8 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(200);
      R.spectate.cooldownBlocked = cheersIn.length === R.spectate.cheerEcho;
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'e2e-spectate.png') });
    }
    R.errors = errs;
  } catch (e) { R.error = String(e.message || e).slice(0, 200); }
  console.log(JSON.stringify(R, null, 1));
  await browser.close(); bots.kill(); process.exit(R.error ? 1 : 0);
})();
