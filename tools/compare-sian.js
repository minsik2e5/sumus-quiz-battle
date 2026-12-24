// 시안 ↔ 실제 게임 화면 비교 그림 만들기 (Playwright)
//   서버를 켜고:  node tools/compare-sian.js <포트> <저장폴더> <게임들: nc,ch,tw…> [봇 수=12] [가로=1366]
//   칸: 시안 | 빠른 PC(실시간 3D, sumus-live3d=force) | 느린 PC(그림 캐릭터, sumus-live3d=0)
//   여기(그래픽카드 없음)에서는 3D 가 느려서 저절로 그림 캐릭터로 바뀌므로, 두 모습을 이렇게 따로 찍어야 한다
const fs = require('fs'), path = require('path'); let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const [, , port, out, ids, N = 12, VW = 1366] = process.argv, sl = (ms) => new Promise(r => setTimeout(r, ms));
if (!ids) { console.log('사용법: node tools/compare-sian.js <포트> <저장폴더> <게임들> [봇 수] [가로]'); process.exit(1); }
const ROOT = path.join(__dirname, '..'), VH = Math.round(VW * 9 / 16); fs.mkdirSync(out, { recursive: true });
async function shoot(b, id, live) {
  const c = await b.newContext({ viewport: { width: +VW, height: VH } }); await c.addInitScript((v) => localStorage.setItem('sumus-live3d', v), live);
  const h = await c.newPage(), er = []; h.on('pageerror', e => er.push(e.message)); const base = 'http://localhost:' + port; await h.goto(base + '/');
  const host = await h.evaluate((first) => new Promise(ok => socket.emit('sess:create', { first }, r => { sessionStorage.setItem('sumus-sess', JSON.stringify({ pin: r.pin, key: r.key })); for (const x of SUMUS_GAMES) sessionStorage.setItem(x.key, JSON.stringify(r[x.id])); ok(SUMUS_GAMES.find(g => g.id === first).host); })), id);
  const q = id === 'quiz'; await h.goto(base + host); await sl(1200); await h.evaluate(([e, n]) => socket.emit(e, n), [q ? 'host:bots' : id + ':bots', +N]);
  await sl(16000);   // 캐릭터가 다 만들어질 때까지
  await h.evaluate((e) => socket.emit(e), q ? 'host:next' : id + ':start'); await sl(id === 'mg' ? 8000 : 6500);
  await h.screenshot({ path: `${out}/${id}_${live}.jpg`, type: 'jpeg', quality: 88, timeout: 60000 }); console.log(id, live === '0' ? '느린 PC' : '빠른 PC', '오류', er.length, er[0] || ''); await c.close();
}
(async () => {
  const b = await pw.chromium.launch(), G = ids.split(',');
  await Promise.all([(async () => { for (const id of G) await shoot(b, id, 'force'); })(), (async () => { for (const id of G) await shoot(b, id, '0'); })()]);
  const d = (p, t) => fs.existsSync(p) ? `data:${t};base64,${fs.readFileSync(p).toString('base64')}` : '';
  const html = `<meta charset=utf-8><style>@font-face{font-family:P;src:url(${d(ROOT + '/public/clay/fonts/Pretendard-ExtraBold.woff2', 'font/woff2')})}body{margin:0;background:#fff;font-family:P;width:1960px}main{padding:16px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}h2{margin:0;font-size:24px;color:#2b2129}img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;display:block}</style><main><h2>시안</h2><h2>빠른 PC (실시간 3D)</h2><h2>느린 PC (그림 캐릭터)</h2>${G.map(i => `<img src="${d(`${ROOT}/tools/blender/ref/stage/${i}.jpg`, 'image/jpeg')}"><img src="${d(`${out}/${i}_force.jpg`, 'image/jpeg')}"><img src="${d(`${out}/${i}_0.jpg`, 'image/jpeg')}">`).join('')}</main>`;
  const p = await b.newPage({ viewport: { width: 1960, height: 900 } }); await p.setContent(html); await sl(500); await p.screenshot({ path: out + '/sheet.jpg', type: 'jpeg', quality: 88, fullPage: true }); await b.close(); console.log('저장', out + '/sheet.jpg');
})().catch(e => { console.log('실패', e.message.slice(0, 300)); process.exit(1); });
