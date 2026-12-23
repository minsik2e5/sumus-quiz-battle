// 미리 구운 그림 만들기 (PC 에서 한 번만 돌림 → 결과 webp 를 저장소에 넣음. 화면은 그림만 받아 씀)
//   BG=<폴더> node tools/bake-phone-bg.js phone      → 학생 폰 배경 10장 (BG = tools/blender/phone_bg.py 가 구운 PNG 폴더)
//   BG=<폴더> node tools/bake-phone-bg.js tw nc      → 일부만
//   node tools/bake-phone-bg.js island               → 폰 퀴즈쇼 섬 (선생님 화면 섬 그림 + 물가 거품을 한 장으로)
//   node tools/bake-phone-bg.js deco                 → 장식 그림만 (home avbg avbgw avstage league)
// 학생 폰 배경: 블렌더 PNG 위에 마스코트(three.js, MASC 에 게임별 자리)를 얹어 public/img/phone/<게임>.webp (세로 780×1589, 약 60KB)
// 장식 그림:   public/clay/bd-deco.js → public/img/deco/<이름>.webp
//   home    홈(/) 위쪽 섬·마스코트 + 바다 (가로 1600×900)
//   avbg    캐릭터 꾸미기(/avatar) 바탕 (세로 540×1100)
//   avbgw   캐릭터 꾸미기 바탕의 넓은 화면(PC) 판 (가로 1920×1080)
//   avstage 캐릭터 꾸미기 미리보기 무대 섬 (가로 2700×300)
//   league  리그 창 머리띠 (선생님 league.js · 학생 league-phone.js, 가로 1600×150)
// 필요: playwright (전역 설치된 것도 찾음). 서버는 이 도구가 빈 포트로 잠깐 띄웠다가 끔.
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), net = require('net');
const ROOT = path.join(__dirname, '..');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const PHONE = ['quiz', 'mg', 'jr', 'bk', 'tw', 'nc', 'ch', 'rx', 'ld', 'dr'];
const Q = +(process.env.Q || .8), BG = process.env.BG;
// 배경 위 마스코트: [종류, 자세, 발 자리 x·y (화면 비율), 크기 px, 도는 각]
const MASC = {
  quiz: [['turtle', { mood: 'happy', restBoot: false }, .945, .455, 62, -.4]],
  mg: [['octo', { mood: 'happy', hat: 'band' }, .73, .962, 185, -.2]],
  jr: [['fan', { kind: 'fish', color: '#FF8a6b', mood: 'happy' }, .41, .968, 150, .2], ['fan', { kind: 'star', color: '#FFC23C', mood: 'happy' }, .60, .972, 150, -.2]],
  bk: [['crab', { mood: 'happy', band: true, claws: { L: 'up', R: 'up' } }, .50, .930, 125, 0]],
  tw: [['octo', { mood: 'happy', hat: 'band' }, .235, .978, 150, .3], ['crab', { mood: 'happy', band: true, claws: { L: 'up', R: 'down' } }, .785, .978, 150, -.3]],
  nc: [['fan', { kind: 'jelly', color: '#c3a6ff', mood: 'idle' }, .27, .935, 140, .25], ['fan', { kind: 'fish', color: '#7fc8ff', mood: 'gasp' }, .75, .935, 140, -.25], ['puffer', { mood: 'look', restBoot: false }, .51, .945, 165, 0]],
  ch: [['fan', { kind: 'seal', color: '#9fc0ea', mood: 'happy' }, .5, .982, 165, 0]],
  rx: [['turtle', { mood: 'happy', restBoot: false }, .27, .968, 160, .4], ['fan', { kind: 'star', color: '#FFC23C', mood: 'gasp' }, .74, .968, 165, -.35]],
  ld: [['crab', { mood: 'happy', claws: { L: 'up', R: 'up' } }, .22, .972, 140, .25], ['octo', { mood: 'happy', hat: 'captain' }, .79, .972, 145, -.25]],
  dr: [['fan', { kind: 'seal', color: '#a7c0e0', mood: 'happy' }, .70, .965, 180, -.3]],
};
const job = (id) => {
  const DECO = { home: [1600, 900, .8], avbg: [540, 1100, .72], avbgw: [1920, 1080, .72], avstage: [2700, 300, .8], league: [1600, 150, .85] };
  if (DECO[id]) { const [W, H, q] = DECO[id]; return { kind: 'deco', P: { theme: id }, W, H, Q: process.env.Q ? Q : q, out: path.join(ROOT, 'public', 'img', 'deco', id + '.webp') }; }
  if (id === 'island') return { kind: 'island', W: 1080, Q: .86, out: path.join(ROOT, 'public', 'img', 'phone', 'island.webp') };
  const png = BG && path.join(BG, id + '.png'); if (!png || !fs.existsSync(png)) throw new Error('BG=<폴더> 에 ' + id + '.png 가 없습니다 (tools/blender/phone_bg.py 로 먼저 굽기)');
  return { kind: 'phone', bg: 'data:image/png;base64,' + fs.readFileSync(png).toString('base64'), masc: MASC[id], Q, out: path.join(ROOT, 'public', 'img', 'phone', id + '.webp') };
};
const DECOS = ['home', 'avbg', 'avbgw', 'avstage', 'league'];

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
  const args = process.argv.slice(2);
  const kinds = !args.length ? [...DECOS, 'island', ...(BG ? PHONE : [])] : args.flatMap(a => a === 'deco' ? DECOS : a === 'phone' ? PHONE : [a]);
  const port = await freePort();
  const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    const base = 'http://localhost:' + port;
    for (let i = 0; i < 50; i++) { try { await fetch(base + '/games.js'); break; } catch (e) { await new Promise(r => setTimeout(r, 200)); } }
    const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await br.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
    await page.goto(base + '/games.js'); await page.addScriptTag({ url: '/common.js' });
    for (const kind of kinds) {
      const t0 = Date.now();
      const J = job(kind);
      const url = await page.evaluate(async ({ kind, P, W, H, Q, bg, masc }) => {
        const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
        const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
        if (kind === 'phone') {
          const { mascotImage } = await import('/clay/mascots3d.js'), im = await img(bg), c = cvs(im.width, im.height), g = c.getContext('2d'), k = c.width / 780; g.drawImage(im, 0, 0);
          for (const [m, o, fx, fy, s, ry] of masc) { const r = await mascotImage(m, { ...o, rotY: ry, set: 'mg' }, Math.round(s * k)), i = await img(r.url), f = s * k / r.ppu; g.drawImage(i, fx * c.width - r.ax * f, fy * c.height - r.ay * f, r.w * f, r.h * f); }
          return c.toDataURL('image/webp', Q);
        }
        if (kind === 'island') { // 폰은 움직이는 파도를 안 그리므로 물가 거품까지 한 장에
          const Z = IQ.QB, rx = W / (Z.X1 - Z.X0), c = cvs(W, Math.round(rx * (Z.Y1 - Z.Y0))), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; Z.island = await img('/img/quiz/island.webp');
          IQ.drawIsland(g, IQ.geom(-Z.X0 * rx, -Z.Y0 * rx, rx)); return c.toDataURL('image/webp', Q);
        }
        const B = await import('/clay/backdrop3d.js');
        const c = await B.render(kind, P, W, H, { ss: 1.5 });
        return c.toDataURL('image/webp', Q);
      }, J);
      if (!url.startsWith('data:image/webp')) throw new Error('webp not supported');
      const buf = Buffer.from(url.split(',')[1], 'base64');
      fs.mkdirSync(path.dirname(J.out), { recursive: true });
      fs.writeFileSync(J.out, buf);
      console.log(kind.padEnd(5), (buf.length / 1024).toFixed(1) + ' KB', ((Date.now() - t0) / 1000).toFixed(1) + 's');
    }
    await br.close();
  } finally { srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
