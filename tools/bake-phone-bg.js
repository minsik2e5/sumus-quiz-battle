// 미리 구운 3D 점토 그림 만들기 (PC 에서 한 번만 돌림 → 결과 webp 를 저장소에 넣음. 화면은 그림만 받아 씀)
//   node tools/bake-phone-bg.js            → 전부 (학생 폰 10게임 + 장식 그림)
//   node tools/bake-phone-bg.js tw nc      → 일부만
//   node tools/bake-phone-bg.js deco       → 장식 그림만 (home avbg avbgw avstage league)
// 학생 폰 배경: public/clay/bd-phone.js (THEMES 에 게임별 색·소품) → public/img/phone/<게임>.webp (세로 540×1100, 약 20~60KB)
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
const Q = +(process.env.Q || .8);
const job = (id) => {
  const DECO = { home: [1600, 900, .8], avbg: [540, 1100, .72], avbgw: [1920, 1080, .72], avstage: [2700, 300, .8], league: [1600, 150, .85] };
  if (DECO[id]) { const [W, H, q] = DECO[id]; return { kind: 'deco', P: { theme: id }, W, H, Q: process.env.Q ? Q : q, out: path.join(ROOT, 'public', 'img', 'deco', id + '.webp') }; }
  return { kind: 'phone', P: { theme: id }, W: 540, H: 1100, Q, out: path.join(ROOT, 'public', 'img', 'phone', id + '.webp') };
};
const DECOS = ['home', 'avbg', 'avbgw', 'avstage', 'league'];

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
  const args = process.argv.slice(2);
  const kinds = !args.length ? [...PHONE, ...DECOS] : args.flatMap(a => a === 'deco' ? DECOS : a === 'phone' ? PHONE : [a]);
  const port = await freePort();
  const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    const base = 'http://localhost:' + port;
    for (let i = 0; i < 50; i++) { try { await fetch(base + '/games.js'); break; } catch (e) { await new Promise(r => setTimeout(r, 200)); } }
    const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await br.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
    await page.goto(base + '/games.js');
    for (const kind of kinds) {
      const t0 = Date.now();
      const J = job(kind);
      const url = await page.evaluate(async ({ kind, P, W, H, Q }) => {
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
