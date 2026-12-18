// 선생님 화면 2.0 시안 사진 · 영상 찍기. 검사(npm run check)에는 넣지 않는다(playwright가 이 저장소 의존성이 아니다).
// 사용: node docs/teacher-2-mock/shot.mjs [--only 이름조각] [--video] [--compare 폴더]
//   --compare 폴더: 그 폴더에 old-today.png · old-students.png(#320 전) · now-today.png · now-students.png(지금 운영)이 있으면 비교 그림을 만든다.
//   지금 화면 사진은 node docs/app-audit.mjs --only t-dashboard,t-students-all --shots --multi 로 로컬에서 찍는다(운영 연결 없음).
import { createRequire } from 'node:module';
import { mkdir, readFile, rm, readdir, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../screenshots/teacher-2');
const require = createRequire(import.meta.url);
const arg = n => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) : null; };
const pw = (() => { for (const n of [process.env.PLAYWRIGHT, 'playwright', '/opt/node-tools/node_modules/playwright'].filter(Boolean)) { try { return require(n); } catch {} } throw Error('playwright 없음'); })();
const url = q => `${pathToFileURL(resolve(here, 'index.html')).href}?${q}`;

const PC = { width: 1280, height: 800 }, PHONE = { width: 390, height: 844 };
const SHOTS = [
  ['pc-1-today', PC, 's=today'],
  ['pc-1-today-done', PC, 's=today-done'],
  ['pc-2-students-open', PC, 's=students-open'],
  ['pc-2-students-multi', PC, 's=students-multi&pop=coin'],
  ['pc-3-class-wizard', PC, 's=class'],
  ['pc-4-results', PC, 's=results'],
  ['pc-5-admin-teachers', PC, 's=admin-add'],
  ['phone-1-today', PHONE, 's=today'],
  ['phone-2-student-sheet', PHONE, 's=students-open'],
];

const browser = await pw.chromium.launch();
await mkdir(OUT, { recursive: true });
const only = arg('only');
async function page(vp, scale = 2, extra = {}) { const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: scale, ...extra }); return [ctx, await ctx.newPage()]; }
async function ready(p) { await p.evaluate(() => document.fonts.ready); await p.evaluate(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))); await p.waitForTimeout(250); }

for (const [name, vp, q] of SHOTS) {
  if (only && !name.includes(only)) continue;
  const [ctx, p] = await page(vp);
  await p.goto(url(q)); await ready(p);
  await p.screenshot({ path: resolve(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
  await ctx.close(); console.log('찍음', name);
}

// 모음 그림 1장: PC 6장 + 폰 2장
if (!only || only === 'sheet') {
  const imgs = SHOTS.map(([n]) => n);
  const data = {}; for (const n of imgs) data[n] = 'data:image/jpeg;base64,' + (await readFile(resolve(OUT, `${n}.jpg`))).toString('base64');
  const cap = { 'pc-1-today': '① 오늘 — 할 일 카드에서 바로 처리', 'pc-1-today-done': '① 오늘 — 다 처리한 모습', 'pc-2-students-open': '② 학생 — 표 + 오른쪽 상세 창', 'pc-2-students-multi': '② 학생 — 여러 명 골라 코인 주기', 'pc-3-class-wizard': '③ 수업 — 시험 만들기 2단계(범위)', 'pc-4-results': '④ 결과 — 시험 하나의 결과표', 'pc-5-admin-teachers': '⑤ 관리 — 선생님 계정 + 추가 창', 'phone-1-today': '폰 · 오늘', 'phone-2-student-sheet': '폰 · 학생 상세(아래 시트)' };
  const pcs = imgs.filter(n => n.startsWith('pc')), phones = imgs.filter(n => n.startsWith('phone'));
  const html = `<html><head><style>@font-face{font-family:P;src:url("${pathToFileURL(resolve(here, 'fonts/Pretendard-subset.woff2')).href}")}body{margin:0;padding:36px;background:#e7ecea;font-family:P,sans-serif;color:#16242f;width:2208px}h1{margin:0 0 4px;font-size:34px}p.s{margin:0 0 24px;color:#6f7f7a;font-size:18px;font-weight:600}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}.ph{display:flex;gap:22px;margin-top:22px;align-items:flex-start}figure{margin:0;background:#fff;border-radius:16px;padding:10px;box-shadow:0 6px 18px rgba(0,0,0,.06)}figure img{display:block;width:100%;border-radius:8px;border:1px solid #e3e9e6}figcaption{padding:10px 4px 2px;font-size:19px;font-weight:700}.ph figure{width:300px}.ph .txt{flex:1;padding:16px 8px;font-size:20px;line-height:1.7;color:#3c4b47}</style></head><body>
  <h1>선생님 화면 2.0 시안 — 모음</h1><p class="s">메뉴 5개(오늘 · 학생 · 수업 · 결과 · 관리) · 지금 앱의 색 · 글꼴 · 카드 모양 그대로 · Pretendard · 이름과 숫자는 테스트 데이터</p>
  <div class="g">${pcs.map(n => `<figure><img src="${data[n]}"><figcaption>${cap[n]}</figcaption></figure>`).join('')}</div>
  <div class="ph">${phones.map(n => `<figure><img src="${data[n]}"><figcaption>${cap[n]}</figcaption></figure>`).join('')}
  <div class="txt"><b>PC 1280px</b>: 왼쪽 메뉴 + 가운데 목록 + 오른쪽 상세 창이 한 화면.<br><b>폰 390px</b>: 아래 탭 5개 · 상세는 아래에서 올라오는 시트.<br><b>어디서나</b>: 맨 위 학생 이름 검색(치면 학생 창이 바로 열림) + 학교 칩 한 줄(전체 · 초등 · 중등 · 고등).</div></div></body></html>`;
  const [ctx, p] = await page({ width: 2280, height: 1000 }, 1);
  await p.setContent(html); await ready(p);
  await p.screenshot({ path: resolve(OUT, 'sheet-all.jpg'), type: 'jpeg', quality: 80, fullPage: true });
  await ctx.close(); console.log('찍음 sheet-all');
}

// 비교 그림: #320 전 vs 지금 운영 vs 2.0 (폰 390px, 오늘 · 학생)
const cmp = arg('compare');
if (cmp) {
  for (const key of ['today', 'students']) {
    const src = n => 'data:image/png;base64,' + require('node:fs').readFileSync(resolve(cmp, n)).toString('base64');
    const mine = key === 'today' ? 'phone-1-today.jpg' : 'phone-3-students.jpg';
    if (key === 'students' && !existsSync(resolve(OUT, mine))) {
      const [c2, p2] = await page(PHONE); await p2.goto(url('s=students')); await ready(p2);
      await p2.screenshot({ path: resolve(OUT, mine), type: 'jpeg', quality: 82 }); await c2.close();
    }
    const m = 'data:image/jpeg;base64,' + (await readFile(resolve(OUT, mine))).toString('base64');
    const cols = [[`old-${key}.png`, '#320 전 (v13.255)', '탭 7개 · 학교 고르기 칸 · 색 배너'], [`now-${key}.png`, '지금 운영 (#320 정리판, v13.257)', '탭 4개 · 학교 칩 한 줄 · 숫자 3칸'], [null, '2.0 시안', key === 'today' ? '메뉴 5개 · 할 일 카드에서 바로 처리' : '모든 학교 한 표 · 줄 누르면 아래 시트']];
    const title = key === 'today' ? '오늘(첫 화면)' : '학생';
    const html = `<html><head><style>@font-face{font-family:P;src:url("${pathToFileURL(resolve(here, 'fonts/Pretendard-subset.woff2')).href}")}body{margin:0;padding:30px;background:#e7ecea;font-family:P,sans-serif;color:#16242f;width:1290px}h1{margin:0 0 18px;font-size:30px}.r{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}figure{margin:0}figure img{display:block;width:100%;border-radius:18px;border:1px solid #d5dedb;box-shadow:0 6px 18px rgba(0,0,0,.08)}figcaption{padding:0 4px 12px}figcaption b{display:block;font-size:21px}figcaption span{font-size:16px;color:#6f7f7a;font-weight:600}figure.new figcaption b{color:#07815f}</style></head><body>
      <h1>${title} — 폰 390px 나란히</h1><div class="r">${cols.map(([f, t, s]) => `<figure class="${f ? '' : 'new'}"><figcaption><b>${t}</b><span>${s}</span></figcaption><img src="${f ? src(f) : m}"></figure>`).join('')}</div></body></html>`;
    const [ctx, p] = await page({ width: 1350, height: 900 }, 1.5);
    await p.setContent(html); await ready(p);
    await p.screenshot({ path: resolve(OUT, `compare-${key}.jpg`), type: 'jpeg', quality: 82, fullPage: true });
    await ctx.close(); console.log('찍음 compare', key);
  }
}

// 짧은 영상: 할 일 카드 처리 → 학생 줄 누르기 → 상세 창 → 여러 명 코인 주기
if (arg('video')) {
  const dir = resolve(OUT, '.video-tmp'); await rm(dir, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: PC, deviceScaleFactor: 1, recordVideo: { dir, size: PC } });
  const p = await ctx.newPage();
  await p.goto(url('s=today')); await ready(p);
  // 커서 보이기
  await p.addStyleTag({ content: '#cur{position:fixed;z-index:999;width:22px;height:22px;margin:-4px 0 0 -4px;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath d=%27M4 2l16 10-7 1.5L9.5 21z%27 fill=%27%2316242f%27 stroke=%27white%27 stroke-width=%271.5%27/%3E%3C/svg%3E") no-repeat;transition:left .3s ease,top .3s ease}#cur.tap::after{content:"";position:absolute;left:-10px;top:-10px;width:24px;height:24px;border-radius:50%;background:rgba(18,184,134,.35);animation:t .4s}@keyframes t{from{transform:scale(.3)}to{transform:scale(1.6);opacity:0}}' });
  await p.evaluate(() => { const c = document.createElement('div'); c.id = 'cur'; c.style.left = '640px'; c.style.top = '420px'; document.body.append(c); });
  const click = async (sel, wait = 700) => {
    const b = await p.locator(sel).first().boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await p.evaluate(([x, y]) => { const c = document.getElementById('cur'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [x, y]);
    await p.waitForTimeout(340);
    await p.evaluate(() => { const c = document.getElementById('cur'); c.classList.remove('tap'); void c.offsetWidth; c.classList.add('tap'); });
    await p.mouse.click(x, y); await p.waitForTimeout(wait);
  };
  await p.waitForTimeout(700);
  await click('[data-act=dp-ok]', 450); await click('[data-act=dp-ok]', 450); await click('[data-act=dp-no]', 550);
  await click('[data-todo=signup] [data-act=done]', 500);
  await click('[data-todo=exam] [data-act=done]', 500);
  await click('[data-todo=away] [data-act=done]', 1100);
  await click('.nav[data-go=students]', 600);
  await click('tr[data-stu=s3] td:nth-child(2)', 1300);
  await click('[data-act=close]', 450);
  for (const id of ['s3', 's4', 's9']) await click(`tr[data-stu=${id}] [data-act=sel]`, 150);
  await click('[data-act=bulk-coin]', 800);
  await click('[data-act=bulk-give]', 1500);
  await ctx.close();
  const f = (await readdir(dir)).find(n => n.endsWith('.webm'));
  await rename(resolve(dir, f), resolve(OUT, 'flow.webm')); await rm(dir, { recursive: true, force: true });
  console.log('찍음 flow.webm');
}
await browser.close();
