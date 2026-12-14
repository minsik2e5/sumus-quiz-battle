const { chromium } = require('playwright');
const [,, code, tag, vw, vh, secs, land] = process.argv;
const S = '/tmp/claude-0/s/852272455087/scratchpad/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +vw, height: +vh }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('[pageerror]', e.message));
  p.on('console', m => { if (m.type()==='error') console.log('[c-err]', m.text().slice(0,200)); });
  const sent = [];
  p.on('websocket', ws => ws.on('framesent', f => { try { const j = JSON.parse(f.payload); if (j.t === 'in') sent.push({ t: Date.now(), x: j.x, y: j.y, j: j.j }); } catch {} }));
  await p.goto(`http://localhost:8812/play?code=${code}&dbg=1`);
  await p.waitForTimeout(1200);
  await p.fill('#nameInput', '김하나').catch(()=>{});
  await p.click('#joinGo');
  await p.waitForFunction(() => document.querySelector('#s-hex.on'), null, { timeout: 90000 });
  const dbg = () => p.evaluate(() => { const H = window.__hexDbg; return H && { x:H.b.x, y:H.b.y, vx:H.b.vx, vy:H.b.vy, jt:H.b.jt, jcd:H.b.jcd, layer:H.layer, fall:!!H.fall, out:H.out, L:H.L, st:H.stat }; });
  const cdp = await ctx.newCDPSession(p);
  const z = await p.evaluate(() => { const r = document.getElementById('hxStick').getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
  const jz = await p.evaluate(() => { const r = document.getElementById('hxJumpZ').getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
  const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await tp('touchStart', [{ x: z.x, y: z.y, id: 1 }]);
  const T0 = Date.now(); let ang = 0, shot = 0;
  const first = [];
  await tp('touchMove', [{ x: z.x + 55, y: z.y, id: 1 }]);
  const tm = Date.now();
  let lastP = null, maxStep = 0, jumpsPressed = 0, outAt = null;
  while (Date.now() - T0 < +secs * 1000) {
    ang += 0.12;
    await tp('touchMove', [{ x: z.x + Math.cos(ang) * 55, y: z.y + Math.sin(ang) * 55, id: 1 }]);
    await p.waitForTimeout(50);
    const d = await dbg();
    if (first.length < 4) first.push(`+${Date.now()-tm}ms v=${Math.hypot(d.vx,d.vy).toFixed(2)}`);
    if (lastP) maxStep = Math.max(maxStep, Math.hypot(d.x-lastP.x, d.y-lastP.y));
    lastP = d;
    if (d.out) { outAt = Date.now() - T0; break; }
    if (!d.fall && d.jcd <= 0 && Math.random() < 0.08) { await tp('touchStart', [{ x: z.x + Math.cos(ang) * 55, y: z.y + Math.sin(ang) * 55, id: 1 }, { x: jz.x, y: jz.y, id: 2 }]); jumpsPressed++; await p.waitForTimeout(60); await tp('touchEnd', [{ x: z.x + Math.cos(ang) * 55, y: z.y + Math.sin(ang) * 55, id: 1 }]); }
    if (!shot && Date.now() - T0 > 3500) { shot = 1; await p.screenshot({ path: S + tag + '-run.png' }); }
  }
  console.log('first frames', first.join(' | '));
  const d = await dbg();
  console.log('stat', JSON.stringify(d.st), 'meanE', (d.st.sum / Math.max(1, d.st.n)).toFixed(3), 'L', d.L.toFixed(3), 'maxStepPer50ms', maxStep.toFixed(2), 'jumps', jumpsPressed, 'outAt', outAt);
  await tp('touchEnd', []);
  await p.waitForTimeout(400);
  const gaps = sent.slice(1).map((s, i) => s.t - sent[i].t);
  console.log('sent', sent.length, 'min gap', Math.min(...gaps), 'avg gap', (gaps.reduce((a,b)=>a+b,0)/gaps.length).toFixed(0), 'last', JSON.stringify(sent[sent.length-1]));
  if (land) { await p.waitForTimeout(3000); await p.screenshot({ path: S + tag + '-after.png' }); }
  await b.close();
})();
