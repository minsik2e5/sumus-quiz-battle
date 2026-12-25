// 글꼴 통일 시안 도구(docs/font-unify.md). 앱 코드 · 검사에는 들어가지 않는다(playwright가 이 저장소 의존성이 아니다).
// 무엇을 하나: docs/app-audit.mjs처럼 테스트 데이터로 로컬 서버를 띄우고(운영 · 테스트 서버에 연결하지 않음),
//   브라우저 안에서만 app.bundle.css를 고쳐 "후보 글꼴 하나 + 공통 글자 규칙"을 덮어씌운 화면을 찍는다.
//   public/ 파일은 하나도 바꾸지 않는다. 찍은 뒤 화면마다 "지금 vs 후보 4개" 한 줄 그림, 후보별 견본 카드, 모음 그림을 만든다.
// 준비: python3 docs/font-unify-fonts.py <npm 폴더>/node_modules <글꼴 폴더>   (후보 글꼴 자르기)
//       npm i --prefix <npm 폴더> @fontsource-variable/noto-sans-kr               ("지금" 칸의 기기 기본 글꼴 대신)
// 사용: node docs/font-unify-mock.mjs --fonts <글꼴 폴더> --noto <npm 폴더>/node_modules/@fontsource-variable/noto-sans-kr [--only home,quiz] [--skip-shots]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { startServer, closePopups, step } from './app-audit.mjs';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? (process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1]) : fallback; };
const FONTS = resolve(String(arg('fonts', '')));
const NOTO = resolve(String(arg('noto', '')));
const OUT = resolve(here, 'docs/screenshots/font-unify');
const RAW = resolve(String(arg('raw', resolve(tmpdir(), 'font-unify-raw')))); // 한 칸씩 찍은 원본(저장소에 넣지 않음)
const ONLY = String(arg('only', '') === true ? '' : arg('only', '')).split(',').filter(Boolean);
const PORT = Number(arg('port', 4391)), BASE = `http://127.0.0.1:${PORT}`;
const W = 390, H = 844;

/* ---------- 공통 글자 규칙(모든 후보 같음) ---------- */
// 크기 6단계: 12 캡션 · 14 작은 본문 · 16 본문 · 20 소제목 · 26 제목 · 34 큰 표시. 40px이 넘는 게임 연출 글자는 크기를 그대로 둔다.
export const SCALE = [12, 14, 16, 20, 26, 34];
export const snap = px => px > 40 ? px : px < 13 ? 12 : px < 15 ? 14 : px < 18 ? 16 : px < 23 ? 20 : px < 30 ? 26 : 34;
// 굵기 3단계: 400 보통 · 600 강조 · 800 제목/숫자/게임
export const mapWeight = w => w <= 500 ? 400 : w <= 700 ? 600 : 800;

export const VARIANTS = [
  { key: 'now', label: '지금', sub: '기기 기본 고딕 + 주아' },
  { key: 'pretendard', label: 'Pretendard', sub: '가변 45~930', feat: '"ss06"', files: [['pretendard-mock.woff2', '400 800']] },
  { key: 'suit', label: 'SUIT', sub: '가변 100~900', feat: '"ss17"', files: [['suit-mock.woff2', '400 800']] },
  { key: 'wanted', label: 'Wanted Sans', sub: '가변 400~1000', feat: '"ss06"', files: [['wanted-mock.woff2', '400 800']] },
  { key: 'plex', label: 'IBM Plex Sans KR', sub: '고정 400·600·700', feat: 'normal', files: [['plex-0-mock.woff2', '400 500'], ['plex-1-mock.woff2', '600 650'], ['plex-2-mock.woff2', '700 900']] },
];

const SCREENS = [
  { key: 'home', title: '학생 홈', user: 'ts2', steps: '' },
  { key: 'vocab', title: '단어 학습(범위 + 단어 목록)', user: 'ts2', steps: 'go:practice;sel:[data-study=vocab];scroll:430' },
  { key: 'quiz', title: '연습 문제', user: 'ts4', steps: 'go:practice;sel:[data-quick-practice]' },
  { key: 'yacha', title: '야차전(로봇 대전 중)', user: 'ts5', steps: 'go:yacha;sel:[data-yb=bot];wait:6000' },
  { key: 'runner', title: '놀이터 · 펫 대행진(큰 글자 연출)', user: 'ts2', steps: 'go:arcade;sel:[data-pg=arcade];act:runner-open;wait:1500;sel:[data-rn=go];wait:2600' },
  { key: 'teacher', title: '선생님 첫 화면', user: 'tteacher', steps: '' },
].filter(s => !ONLY.length || ONLY.includes(s.key));

/* ---------- 앱 CSS 바꿔 끼우기(브라우저 안에서만) ---------- */
export function transformCss(css) {
  css = css.replace(/@font-face\s*\{[^}]*Jua[^}]*\}/g, ''); // 주아 대신 후보의 가장 굵은 단계를 'Jua' 이름으로 넣는다(캔버스 글자도 같이 바뀜)
  css = css.replace(/font-family:\s*([^;}]+)/g, (m, v) => /Jua|var\(--a-num\)|inherit/.test(v) ? m : `font-family:var(--uf)${/!important/.test(v) ? ' !important' : ''}`);
  css = css.replace(/(font:\s*[^;}]*?)(system-ui[^;}]*)/g, (m, a, fam) => a + 'var(--uf)' + (/!important/.test(fam) ? ' !important' : ''));
  css = css.replace(/font-weight:\s*(\d{3})/g, (m, w) => `font-weight:${mapWeight(+w)}`).replace(/font-weight:\s*bold\b/g, 'font-weight:600');
  css = css.replace(/(font:\s*)(\d{3})(\s)/g, (m, a, w, b) => a + mapWeight(+w) + b);
  css = css.replace(/font-size:\s*([\d.]+)px/g, (m, s) => `font-size:${snap(+s)}px`);
  css = css.replace(/(font:\s*(?:\d{3}\s+)?)([\d.]+)px/g, (m, a, s) => `${a}${snap(+s)}px`);
  // 이미 있는 크기 변수(놀이터 --a-fs-1~5, 학습 --yl-t1~3)도 같은 단계로
  css = css.replace(/(--(?:a-fs-\d|yl-t\d):\s*)([\d.]+)px/g, (m, a, s) => `${a}${snap(+s)}px`);
  return css;
}
function fontFaces(v, base = '/__font-mock') {
  const faces = v.files.map(([f, w]) => `@font-face{font-family:'UF';font-style:normal;font-weight:${w};font-display:block;src:url(${base}/${f}) format('woff2')}`);
  faces.push(`@font-face{font-family:'Jua';font-style:normal;font-weight:100 900;font-display:block;src:url(${base}/${v.key}-heavy.woff2) format('woff2')}`);
  return faces.join('\n');
}
function ruleCss(v) {
  return `${fontFaces(v)}
:root{--uf:'UF',sans-serif}
html{font-family:var(--uf)}
body{font-feature-settings:${v.feat};font-variant-numeric:tabular-nums}
:where(b,strong,h1,h2,h3,h4,h5,h6,th){font-weight:600}
/* 영어 단어: 문제 34/800, 목록 · 카드 20/600 */
.question-prompt,.yb-q-word{font-size:34px!important;font-weight:800!important;letter-spacing:0!important}
.question-prompt.korean{font-size:26px!important}
.memorize-word strong,.memorize-word b{font-size:20px!important;font-weight:600!important;letter-spacing:0!important}
/* 숫자: 고정폭. 점수 · 코인 칩 16/800 */
.coin,[class*=coin-chip]{font-weight:800!important;font-variant-numeric:tabular-nums}`;
}
async function nowCss() {
  const css = await readFile(resolve(NOTO, 'index.css'), 'utf8');
  return css.replaceAll("'Noto Sans KR Variable'", "'Noto Sans KR'").replaceAll('./files/', '/__font-mock/noto/');
}

/* ---------- 화면 안에서 쓰인 글꼴 · 굵기 · 크기 세기 ---------- */
function countFonts() {
  const fam = {}, size = {}, weight = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement; if (!n.nodeValue.trim() || !el || seen.has(el) || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    const k = /^(ui-monospace|SFMono-Regular|monospace|Menlo)$/.test(f) ? '고정폭' : /Jua/.test(f) ? '주아' : /Serif/.test(f) ? '명조' : f === 'UF' ? '후보' : '기기 기본 고딕';
    fam[k] = (fam[k] || 0) + 1; size[Math.round(parseFloat(cs.fontSize) * 2) / 2] = (size[Math.round(parseFloat(cs.fontSize) * 2) / 2] || 0) + 1; weight[cs.fontWeight] = (weight[cs.fontWeight] || 0) + 1;
  }
  return { fam, size, weight };
}

/* ---------- 찍기 ---------- */
function loadPlaywright() {
  for (const name of [process.env.PLAYWRIGHT, 'playwright', '/opt/node-tools/node_modules/playwright'].filter(Boolean)) { try { return require(name); } catch {} }
  throw Error('playwright를 찾지 못했어요.');
}
async function login(browser, user) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/'); await page.waitForSelector('input[name=username]');
  if (user === 'tteacher') await page.click('.teacher-login-link');
  await page.fill('input[name=username]', user); await page.fill('input[name=password]', 'test1234'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-go]', { timeout: 15000, state: 'attached' });
  await page.close();
  return ctx;
}
async function shoot(ctx, screen, v, noto) {
  const page = await ctx.newPage(); page.setDefaultTimeout(6000);
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('mock-cleared')) { localStorage.clear(); sessionStorage.setItem('mock-cleared', '1'); } } catch {} });
  await page.route('**/__font-mock/**', async route => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname.replace('/__font-mock/', ''));
    const file = name.startsWith('noto/') ? resolve(NOTO, 'files', name.slice(5)) : resolve(FONTS, name);
    route.fulfill({ body: await readFile(file), contentType: 'font/woff2' });
  });
  // 묶음 CSS + 화면마다 따로 받는 CSS(놀이터 게임 등) 모두
  await page.route(/\.css(\?|$)/, async route => {
    const res = await route.fetch(); let css = await res.text();
    const bundle = /app\.bundle\.css/.test(route.request().url());
    css = v.key === 'now' ? (bundle ? css + '\n' + noto : css) : transformCss(css) + (bundle ? '\n' + ruleCss(v) : '');
    route.fulfill({ response: res, body: css, contentType: 'text/css' });
  });
  let failed = '';
  try {
    await page.goto(BASE + '/'); await page.waitForSelector('[data-go], .session-app', { timeout: 15000, state: 'attached' });
    await page.waitForTimeout(900);
    // 앞 칸에서 연습 문제를 열면 다음 칸은 문제 풀이 화면으로 바로 이어진다. 그때는 단계를 건너뛴다(같은 화면).
    if (!(await page.$('.session-app'))) { await closePopups(page); for (const s of screen.steps.split(';').filter(Boolean)) await step(page, s); }
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
  } catch (e) { failed = e.message.split('\n')[0].slice(0, 160); }
  const stats = await page.evaluate(countFonts).catch(() => null);
  const broken = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'error').map(f => f.family)).catch(() => []);
  if (broken.length) failed += ' 글꼴을 못 읽음: ' + [...new Set(broken)].join(', ');
  const file = resolve(RAW, `${screen.key}-${v.key}.png`);
  await page.screenshot({ path: file });
  await page.close();
  return { file, stats, failed };
}

/* ---------- 그림 합치기(브라우저로 HTML을 그려서 찍는다) ---------- */
const dataUrl = async f => 'data:image/png;base64,' + (await readFile(f)).toString('base64');
const PAGE_CSS = `body{margin:0;background:#eef1f4;font-family:'UFX',sans-serif;color:#1d2433}`;
async function renderHtml(browser, html, out, { width, scale = 1, type = 'jpeg' }) {
  const page = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: scale });
  // 빈 페이지(about:blank)에서는 /__font-mock/ 주소를 못 찾으므로 가짜 주소에서 연다(네트워크에는 나가지 않음).
  await page.route('http://font-mock.local/**', async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (path.startsWith('/__font-mock/')) return route.fulfill({ body: await readFile(resolve(FONTS, path.replace('/__font-mock/', ''))), contentType: 'font/woff2' });
    route.fulfill({ body: '<!doctype html><meta charset="utf-8">' + html, contentType: 'text/html; charset=utf-8' });
  });
  await page.goto('http://font-mock.local/'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
  const broken = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'error').map(f => f.family));
  if (broken.length) throw Error('글꼴을 못 읽음: ' + broken.join(', '));
  await page.screenshot({ path: out, fullPage: true, type, ...(type === 'jpeg' ? { quality: 82 } : {}) });
  await page.close();
}
const labelFont = `@font-face{font-family:'UFX';font-weight:400 800;src:url(/__font-mock/pretendard-mock.woff2) format('woff2')}`;
async function rowImage(browser, screen) {
  const cells = await Promise.all(VARIANTS.map(async v => `<figure><figcaption><b>${v.label}</b><span>${v.sub}</span></figcaption><img src="${await dataUrl(resolve(RAW, `${screen.key}-${v.key}.png`))}"></figure>`));
  const html = `<style>${labelFont}${PAGE_CSS}h1{margin:0;padding:18px 22px 4px;font-size:26px;font-weight:800}p{margin:0 22px 10px;font-size:14px;color:#5b6577}.row{display:flex;gap:14px;padding:8px 22px 22px}figure{margin:0;width:${W}px}figcaption{display:flex;align-items:baseline;gap:8px;padding:6px 2px 8px}figcaption b{font-size:20px;font-weight:800}figcaption span{font-size:13px;color:#6b7383}img{width:${W}px;height:${H}px;display:block;border-radius:14px;box-shadow:0 2px 10px rgb(0 0 0/.12)}figure:first-child img{outline:3px solid #9aa3b2}</style>
<h1>${screen.title}</h1><p>왼쪽이 지금 화면. 나머지 4칸은 글꼴 하나 + 크기 6단계(12·14·16·20·26·34) + 굵기 3단계(400·600·800)를 덮어씌운 시안. 게임 연출(외곽선 · 그림자 · 움직임)은 그대로.</p><div class="row">${cells.join('')}</div>`;
  await renderHtml(browser, html, resolve(OUT, `row-${screen.key}.jpg`), { width: 22 * 2 + W * 5 + 14 * 4 });
}
async function collageImage(browser) {
  const cols = await Promise.all(VARIANTS.filter(v => v.key !== 'now').map(async v => `<figure><figcaption>${v.label}</figcaption><img src="${await dataUrl(resolve(RAW, `home-${v.key}.png`))}"><img src="${await dataUrl(resolve(RAW, `quiz-${v.key}.png`))}"></figure>`));
  const html = `<style>${labelFont}${PAGE_CSS}h1{margin:0;padding:18px 22px 10px;font-size:26px;font-weight:800}.row{display:flex;gap:14px;padding:0 22px 22px}figure{margin:0;width:${W}px;display:grid;gap:12px}figcaption{font-size:22px;font-weight:800;padding-top:4px}img{width:${W}px;display:block;border-radius:14px;box-shadow:0 2px 10px rgb(0 0 0/.12)}</style><h1>후보 4개 모음 — 학생 홈 · 연습 문제</h1><div class="row">${cols.join('')}</div>`;
  await renderHtml(browser, html, resolve(OUT, 'collage-home-quiz.jpg'), { width: 22 * 2 + W * 4 + 14 * 3 });
}
async function specimenImage(browser, v, sizes) {
  const sz = sizes[v.key] || {};
  const weights = v.key === 'plex' ? [400, 600, 700] : [400, 600, 800];
  const rows = [[34, '큰 표시', 'disappear 1,234'], [26, '제목', '단어 학습 Vocabulary'], [20, '소제목', '오늘의 단어 wonderfully'], [16, '본문', '범위를 고르고 외워 보세요. 20/29개'], [14, '작은 본문', '다음 칭호까지 경험치 150 남음'], [12, '캡션', '기말고사 · 9월 21번 · 0.47초']]
    .map(([px, name, text]) => `<tr><th>${px}<small>${name}</small></th>${weights.map(w => `<td style="font-size:${px}px;font-weight:${w}">${text}</td>`).join('')}</tr>`).join('');
  const html = `<style>${fontFaces(v)}${labelFont}${PAGE_CSS}
body{background:#fff;padding:26px 30px 30px;font-family:'UF',sans-serif;font-feature-settings:${v.feat};font-variant-numeric:tabular-nums}
.head{display:flex;align-items:baseline;gap:14px;font-family:'UFX'}.head h1{margin:0;font-size:30px;font-weight:800;font-family:'UF';white-space:nowrap}.head span{font-size:14px;color:#5b6577}
table{border-collapse:collapse;margin:16px 0 18px;width:100%}th{text-align:left;width:92px;font-family:'UFX';font-size:15px;font-weight:800;color:#1d2433;vertical-align:middle;padding:7px 6px}th small{display:block;font-size:11px;font-weight:600;color:#7b8494}
td{padding:7px 10px;border-top:1px solid #edf0f3;white-space:nowrap}thead th{font-size:12px;color:#7b8494;border:0;padding-bottom:0}
.box{display:grid;grid-template-columns:1fr 1fr;gap:14px}.card{border:1px solid #e5e9ee;border-radius:16px;padding:14px 18px}.card i{display:block;font-style:normal;font-family:'UFX';font-size:12px;font-weight:600;color:#7b8494;margin-bottom:6px}
.en{font-size:40px;font-weight:600;letter-spacing:0}.en2{font-size:20px;font-weight:400;margin-top:4px;color:#3b4456}.num{font-size:40px;font-weight:800}.num2{font-size:16px;font-weight:600;color:#3b4456;margin-top:6px}.ko{font-size:16px;line-height:1.6}.ko b{font-weight:800}
.fx{grid-column:1/-1;background:linear-gradient(#ffb04a,#ff6a3d);border:0;display:flex;gap:24px;align-items:center;justify-content:center;padding:18px}.fx span{font-family:'Jua';font-size:56px;color:#fff;-webkit-text-stroke:6px #7a2a0b;paint-order:stroke fill;text-shadow:0 5px 0 #7a2a0b}.fx i{color:#fff4e0}
.foot{font-family:'UFX';font-size:12px;color:#6b7383;margin-top:12px}</style>
<div class="head"><h1>${v.label}</h1><span>${v.sub} · SIL OFL 1.1 · 한글 ${sz.hangul_glyphs ?? '?'}자 · 400~800 woff2: 영어 ${sz.latin_kb ?? '?'}KB + 한글 2,350자 ${sz.ko2350_kb ?? '?'}KB (11,172자 ${sz.ko11172_kb ?? '?'}KB)</span></div>
<table><thead><tr><th></th>${weights.map(w => `<th>${w}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
<div class="box">
<div class="card"><i>영어 단어(문제 · 카드) — i · l · I · 1 구분${v.feat !== 'normal' ? ` · ${v.feat.replace(/"/g, '')} 켬` : ''}</i><div class="en">illegal · Illinois · 1Il</div><div class="en2">little · Ill · 11:11 · lIl1|</div></div>
<div class="card"><i>숫자(점수 · 코인) — 고정폭 숫자</i><div class="num">1,234 · 0.47초</div><div class="num2">111,111 / 888,888 · 코인 950 · 20/29개</div></div>
<div class="card" style="grid-column:1/-1"><i>한글 문장</i><div class="ko">오늘 외울 단어는 <b>29개</b>예요. 뜻을 가리고 한 장씩 넘기며 외운 다음, 연습 문제로 확인해 보세요. 친구에게 야차전 도전장을 보내면 이긴 사람이 경험치를 더 받아요.</div></div>
<div class="card fx"><span>+48</span><span>콤보 ×12</span><span>승리!</span></div>
</div><div class="foot">게임 큰 글자(콤보 · 결과)는 같은 글꼴의 가장 굵은 단계(${v.key === 'plex' ? '700 — Plex는 800이 없음' : '800'})로. 외곽선 · 그림자 효과는 지금 그대로.</div>`;
  await renderHtml(browser, html, resolve(OUT, `specimen-${v.key}.png`), { width: 1000, scale: 1, type: 'png' });
}

async function main() {
  if (!arg('fonts') || !arg('noto')) throw Error('--fonts <글꼴 폴더> --noto <noto-sans-kr 폴더> 를 알려 주세요.');
  await mkdir(RAW, { recursive: true });
  const sizes = JSON.parse(await readFile(resolve(FONTS, 'sizes.json'), 'utf8'));
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ args: ['--mute-audio'] });
  const stats = {};
  if (!arg('skip-shots', false)) {
    const { child } = await startServer(), noto = await nowCss(), contexts = new Map();
    try {
      for (const screen of SCREENS) {
        if (!contexts.has(screen.user)) contexts.set(screen.user, await login(browser, screen.user));
        for (const v of VARIANTS) {
          const r = await shoot(contexts.get(screen.user), screen, v, noto);
          stats[`${screen.key}-${v.key}`] = r.stats;
          console.log(`${screen.key} · ${v.key}${r.failed ? ' ⚠ ' + r.failed : ''}`);
        }
      }
    } finally { child.kill(); }
    const before = await readFile(resolve(RAW, 'stats.json'), 'utf8').then(JSON.parse).catch(() => ({}));
    await writeFile(resolve(RAW, 'stats.json'), JSON.stringify({ ...before, ...stats }, null, 1));
  }
  for (const screen of SCREENS) await rowImage(browser, screen);
  if (!ONLY.length) await collageImage(browser);
  for (const v of VARIANTS.filter(v => v.key !== 'now')) await specimenImage(browser, v, sizes);
  await browser.close();
  console.log('저장:', OUT);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
