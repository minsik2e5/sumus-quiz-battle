// V13.271 글씨 대비 점검 도구. 검사(npm run check)에는 넣지 않는다(playwright가 이 저장소 의존성이 아니다).
// 무엇을 하나: 테스트 데이터로 로컬 서버를 띄우고(운영 · 테스트 서버에 연결하지 않음) 학생 화면을 폰 크기로 돌면서,
// 글씨마다 "실제로 찍힌 글씨 색"과 "실제로 찍힌 뒤 배경"의 대비를 픽셀로 잰다. 그림 · 그라데이션 · 투명도 위의 글씨도 그대로 나온다.
//   1) 글씨만 투명하게 만든 화면(배경)  2) 글씨 자리를 그 글씨 색으로 칠한 화면(글씨 색)을 찍어 같은 자리의 픽셀을 비교한다.
//   배경이 고르지 않으면 잘 안 보이는 쪽(아래 20%) 값을 쓴다. 기준은 4.5:1, 큰 글씨(24px 이상 · 18.66px 이상 굵게)는 3:1.
//   흐린 글씨(바탕보다 어두운 글씨)와 밝은 글씨(색 버튼 · 그림 위 흰 글씨)를 나눠 센다. 꺼진 버튼(disabled)은 따로 센다. 글자 · 숫자가 없는 기호(★ › ×)와 그라데이션으로 칠한 글씨는 세지 않는다.
// 사용: node docs/contrast-audit.mjs [--only 이름조각,이름조각] [--out 폴더] [--shots]
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SCENES, startServer, login, closePopups, step, loadPlaywright } from './app-audit.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? true : fallback; };
const OUT = resolve(arg('out', 'docs/screenshots/contrast'));
const ONLY = String(arg('only', '')).split(',').filter(Boolean);
const SHOTS = process.argv.includes('--shots');
const BASE = `http://127.0.0.1:${Number(arg('port', 4391))}`;
const WIDTH = 390;
const S = (name, user, steps) => ({ name, user, steps: steps.split(';').filter(Boolean) });
const EXTRA = [
  S('x-login', '-', ''),
  S('x-title-locked', 'ts2', 'go:titles;sel:.tt-card:not(.is-on)'),
  S('x-title-on', 'ts2', 'go:titles;sel:.tt-card.is-on'),
  S('x-home-3', 'ts3', ''), S('x-home-5', 'ts5', ''),
  S('x-petbook-new', 'ts6', 'go:me;go:petbook'), S('x-petbook-3', 'ts3', 'go:me;go:petbook'),
  S('x-titles-new', 'ts6', 'go:titles'), S('x-titles-3', 'ts3', 'go:titles'),
  S('x-me-3', 'ts3', 'go:me'), S('x-me-new', 'ts6', 'go:me'),
  S('x-ranking-new', 'ts6', 'go:ranking'), S('x-records-new', 'ts6', 'go:practice;go:records')
];

/* 페이지 안: 글씨 칸을 모으고 하이라이트로 칠한다(DOM은 바꾸지 않는다). */
function collect() {
  const scope = [...document.querySelectorAll('#modal-root > *, .modal, [role=dialog]')].filter(e => e.getBoundingClientRect().height > 40).pop() || document.body;
  const path = el => { const p = []; for (let e = el; e && e !== document.body && p.length < 4; e = e.parentElement) p.unshift(e.tagName.toLowerCase() + [...e.classList].slice(0, 3).map(c => '.' + c).join('')); return p.join(' > '); };
  const rules = [];
  const walkRules = list => { for (const r of list) { if (r.cssRules && !r.selectorText) { if (!r.media || matchMedia(r.media.mediaText).matches) walkRules(r.cssRules); } else if (r.selectorText && r.style?.color) rules.push(r); } };
  for (const s of document.styleSheets) try { walkRules(s.cssRules); } catch {}
  const spec = sel => { const s = sel.replace(/:where\([^)]*\)/g, ''); return (s.match(/#[\w-]+/g) || []).length * 10000 + (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:|is|not|has)[\w-]+/g) || []).length * 100 + (s.match(/(^|[\s>+~(,])[a-z][\w-]*/g) || []).length; };
  const ruleOf = el => { for (let e = el; e; e = e.parentElement) { if (e.style.color) return `(인라인) ${e.style.color}`; let best = null, score = -1; for (const r of rules) { let hit; try { hit = e.matches(r.selectorText); } catch {} if (!hit) continue; const parts = r.selectorText.split(/,(?![^(]*\))/).filter(p => { try { return e.matches(p); } catch {} }); const v = Math.max(...parts.map(spec)) + (r.style.getPropertyPriority('color') ? 1e7 : 0); if (v >= score) { score = v; best = r; } } if (best) return `${best.selectorText.slice(0, 220)}{color:${best.style.color}}`; } return ''; };
  const ranges = [], items = [];
  const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const text = n.nodeValue.trim(), el = n.parentElement;
    if (!/[\p{L}\p{N}]/u.test(text) || !el || ['SCRIPT', 'STYLE', 'OPTION', 'NOSCRIPT'].includes(el.tagName) || el.closest('#toast, svg')) continue; // svg 안 글자는 그림
    if (!el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter(r => r.width > 2 && r.height > 4 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1);
    if (!rects.length) continue;
    const cs = getComputedStyle(el); if ((cs.webkitBackgroundClip || cs.backgroundClip) === 'text') continue;
    // 다른 것에 가려진 글씨(아래 탭 막대 뒤 등)는 뺀다.
    const r0 = rects[0], top = document.elementFromPoint(r0.left + r0.width / 2, r0.top + r0.height / 2);
    if (top && !el.contains(top) && !top.contains(el) && getComputedStyle(el).pointerEvents !== 'none' && !top.closest('label,button,a')?.contains(el)) continue;
    let opacity = 1; const dim = []; for (let e = el; e; e = e.parentElement) { const o = Number(getComputedStyle(e).opacity); if (o < 1) { opacity *= o; dim.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')}=${o}`); } }
    const size = parseFloat(cs.fontSize);
    ranges.push(range);
    items.push({ text: text.replace(/\s+/g, ' ').slice(0, 30), css: cs.color, px: Math.round(size * 10) / 10, need: size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5, off: !!el.closest(':disabled,[aria-disabled=true]'), opacity: Math.round(opacity * 100) / 100, dim, at: path(el), rule: '', rects: rects.slice(0, 3).map(r => [r.left, r.top, r.width, r.height]) });
  }
  window.__ctRule = i => ruleOf(ranges[i].startContainer.parentElement);
  window.__ctText = i => ranges[i].startContainer.isConnected ? ranges[i].toString().trim().replace(/\s+/g, ' ').slice(0, 30) : '';
  CSS.highlights.set('ct', new Highlight(...ranges));
  const st = document.createElement('style'); st.id = 'ct-style'; document.head.append(st);
  return items;
}
const PASS = {
  bg: '::highlight(ct){color:transparent;-webkit-text-fill-color:transparent}',
  fg: '::highlight(ct){background-color:currentColor}'
};
const lum = (r, g, b) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const median = list => list.sort((a, b) => a - b)[list.length >> 1];

// 그림 풀기는 빈 탭의 캔버스로 한다(다른 꾸러미가 필요 없다).
async function pixels(tool, buf, items) {
  return tool.evaluate(async ({ b64, rects, vw }) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
    const k = bmp.width / vw; rects = rects.map(list => list.map(r => r.map(v => v * k)));
    return rects.map(list => { const out = []; for (const [x, y, w, h] of list) { const x0 = Math.ceil(x) + 1, y0 = Math.ceil(y + h * .2), W = Math.max(1, Math.floor(w) - 2), H = Math.max(1, Math.floor(h * .6)); const d = g.getImageData(x0, y0, W, H).data, skip = Math.max(1, Math.floor(W * H / 400)); for (let i = 0; i < W * H; i += skip) out.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); } return out; });
  }, { b64: buf.toString('base64'), rects: items.map(i => i.rects), vw: WIDTH });
}
async function measure(page, tool) {
  // 긴 화면 · 창은 끝까지 한 장에 나오게 화면을 늘린다.
  const tall = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map(e => e.scrollHeight + 220)));
  if (tall > 860) { await page.setViewportSize({ width: WIDTH, height: Math.min(tall, 7000) }); await page.waitForTimeout(500); }
  const items = await page.evaluate(collect);
  if (!items.length) return [];
  const shot = async pass => { await page.evaluate(css => { document.querySelector('#ct-style').textContent = css; }, PASS[pass]); return page.screenshot({ animations: 'disabled' }); };
  const bg = await pixels(tool, await shot('bg'), items), fg = await pixels(tool, await shot('fg'), items);
  // 재는 동안 바뀐 글씨(1초마다 가는 시계 등)는 뺀다.
  const same = await page.evaluate(list => list.map((t, i) => window.__ctText(i) === t), items.map(i => i.text));
  await page.evaluate(() => { document.querySelector('#ct-style').remove(); CSS.highlights.clear(); });
  const out = [];
  for (const [i, it] of items.entries()) {
    if (!same[i]) continue;
    const f = [0, 1, 2].map(k => median(fg[i].map(p => p[k]))), fl = lum(...f), rs = bg[i].map(p => ({ p, r: ratio(fl, lum(...p)) })).sort((a, b) => a.r - b.r);
    const pick = rs[Math.floor(rs.length * .2)], css = it.css.match(/[\d.]+/g).map(Number);
    // 겹쳐진 막 뒤에 있어 실제로 안 그려진 글씨
    if (pick.r < 1.03 && ratio(lum(...css), lum(...pick.p)) > 1.5 && it.opacity > .3) continue;
    it.light = fl > lum(...pick.p); it.ratio = Math.floor(pick.r * 100) / 100; it.fg = hex(f); it.bg = hex(pick.p); delete it.rects;
    if (it.ratio < it.need) it.rule = await page.evaluate(k => window.__ctRule(k), i);
    out.push(it);
  }
  return out;
}

const { chromium } = loadPlaywright(), { child, dir } = await startServer(), browser = await chromium.launch({ args: ['--mute-audio'] });
const states = new Map(), scenes = [...SCENES.filter(s => s.name.startsWith('s-')), ...EXTRA].filter(s => !ONLY.length || ONLY.some(o => s.name.includes(o))), results = [];
async function runScene(scene, tool) {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', storageState: states.get(scene.user) });
  const page = await ctx.newPage(); page.setDefaultTimeout(6000);
  let failed = '', texts = [];
  try {
    await page.goto(BASE + '/'); await page.waitForSelector(scene.user === '-' ? 'input[name=username]' : '[data-go]', { timeout: 15000, state: 'attached' }); await page.waitForTimeout(900);
    if (scene.user !== '-') await closePopups(page);
    for (const s of scene.steps) await step(page, s);
    await page.waitForTimeout(400);
  } catch (e) { failed = e.message.split('\n')[0].slice(0, 160); }
  try { texts = await measure(page, tool); } catch (e) { failed += ' 재기 실패: ' + e.message.slice(0, 200); }
  if (SHOTS) { await mkdir(OUT, { recursive: true }); await page.screenshot({ path: resolve(OUT, `${scene.name}.png`) }).catch(() => {}); }
  await ctx.close();
  const low = texts.filter(t => t.ratio < t.need && !t.off), off = texts.filter(t => t.ratio < t.need && t.off);
  return { name: scene.name, total: texts.length, low, off, failed };
}
try {
  await Promise.all([...new Set(scenes.map(s => s.user))].map(async user => { const c = await login(browser, user); if (user !== '-') { const p = await c.newPage(); await p.goto(BASE + '/'); await p.waitForTimeout(1500); await closePopups(p); await p.waitForTimeout(500); } const st = await c.storageState(); states.set(user, { cookies: st.cookies, origins: [] }); await c.close(); }));
  // 장면을 몇 개씩 함께 돈다(장면마다 새 창이라 서로 영향이 없다).
  const queue = [...scenes.entries()];
  await Promise.all(Array.from({ length: Number(arg('jobs', 8)) }, async () => {
    const tool = await (await browser.newContext()).newPage();
    for (let next = queue.shift(); next; next = queue.shift()) results[next[0]] = await runScene(next[1], tool);
  }));
} finally { await browser.close(); child.kill(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
for (const r of results) console.log(`${r.name}\t글씨 ${r.total}\t흐린 글씨 미달 ${r.low.filter(t => !t.light).length}\t밝은 글씨 미달 ${r.low.filter(t => t.light).length}\t꺼진 버튼 ${r.off.length}${r.failed ? '\t⚠ ' + r.failed : ''}`);
await mkdir(OUT, { recursive: true });
await writeFile(resolve(OUT, 'contrast.json'), JSON.stringify(results, null, 1));
const dim = results.reduce((a, r) => a + r.low.filter(t => !t.light).length, 0);
const sum = k => results.reduce((a, r) => a + (k === 'total' ? r.total : r[k].length), 0);
console.log(`합계 글씨 ${sum('total')} · 흐린 글씨 미달 ${dim} · 밝은 글씨 미달 ${sum('low') - dim} · 꺼진 버튼 미달 ${sum('off')}\n자세한 결과: ${resolve(OUT, 'contrast.json')}`);
