// 땅 없애기 조이스틱 터치 점검 (실제 CDP 터치): 화면 5종 × 접촉 반지름 10/20/30/40px × (가운데, 왼쪽 가장자리 40px 안쪽)은 전부 반응해야 하고,
// 폭 120px 이상이면서 왼쪽 끝 6px 에 닿은 터치(손바닥)와 가장자리에서 가만히 2초 서 있기는 반응하지 않아야 한다.
//   node scripts/hexrun-touch-matrix.cjs --base http://localhost:8812
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const BASE = String(opt('base', 'http://localhost:8812')).replace(/\/$/, '');
const VIEWS = [[390, 844], [360, 640], [375, 667], [667, 375], [320, 568]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = { rows: [], failed: [] };
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [W, H] of VIEWS) {
    const bots = spawn('node', [require('node:path').join(__dirname, 'hexrun-bots.mjs'), '--base', BASE, '--n', '2', '--drive', '--sec', '40', '--wait', '9'], { stdio: ['ignore', 'pipe', 'ignore'] });
    let buf = ''; bots.stdout.on('data', (d) => { buf += d; });
    for (let i = 0; i < 40 && !/방 코드: (\d+)/.test(buf); i++) await sleep(250);
    const code = (/방 코드: (\d+)/.exec(buf) || [])[1];
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/play?code=${code}&dbg=1`); await sleep(1000);
    await p.fill('#nameInput', '홍길동').catch(() => { }); await p.click('#joinGo');
    await p.waitForFunction(() => document.querySelector('#s-hex.on'), null, { timeout: 60000 });
    await sleep(600);
    const cdp = await ctx.newCDPSession(p);
    const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const rd = () => p.evaluate(() => { const i = window.__hexDbg.in; return Math.abs(i.x) + Math.abs(i.y); });
    const cx = Math.round(W * 0.22), cy = Math.round(H * 0.6);
    const react = async (x, y, r) => { await tp('touchStart', [{ x, y, id: 1, radiusX: r, radiusY: r }]); await tp('touchMove', [{ x: x + 55, y: y - 10, id: 1, radiusX: r, radiusY: r }]); await sleep(260); const v = await rd(); await tp('touchEnd', []); await sleep(160); return v; };
    for (const r of [10, 20, 30, 40]) for (const [label, x, y] of [['가운데', cx, cy], ['왼쪽 가장자리 40px 안쪽', 40, cy]]) {
      const v = await react(x, y, r); const row = { view: `${W}x${H}`, radius: r, where: label, reacted: v > 10, expect: true };
      out.rows.push(row); if (!row.reacted) out.failed.push(row);
    }
    // 손바닥: 폭 120 이상 + 왼쪽 끝 6px → 반응하면 안 됨
    { const v = await react(6, cy, 60); const row = { view: `${W}x${H}`, radius: 60, where: '왼쪽 끝 6px 손바닥', reacted: v > 10, expect: false }; out.rows.push(row); if (row.reacted) out.failed.push(row); }
    // 가장자리 손바닥으로 2초 서 있기: 입력이 0 이어야 함 (가만히 있는데 밀림 재발 방지)
    { await tp('touchStart', [{ x: 4, y: H - 4, id: 1, radiusX: 60, radiusY: 60 }]); await sleep(2000); const v = await rd(); await tp('touchEnd', []); const row = { view: `${W}x${H}`, radius: 60, where: '가장자리 손바닥 2초 서 있기', reacted: v > 0, expect: false }; out.rows.push(row); if (row.reacted) out.failed.push(row); }
    await ctx.close(); bots.kill();
  }
  await browser.close();
  console.log(JSON.stringify({ total: out.rows.length, failed: out.failed, pass: out.failed.length === 0, rows: out.rows }, null, 1));
  process.exit(out.failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
