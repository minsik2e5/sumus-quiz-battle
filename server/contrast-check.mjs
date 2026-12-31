// V13.271 흐린 글씨 검사: 흐린 회색 글씨는 public/v13271.css의 공통 색 변수(밝은 바탕에서 4.5:1 이상)만 쓴다.
//   실제 화면 픽셀로 재는 도구는 docs/contrast-audit.mjs(playwright 필요, 이 검사에는 넣지 않는다). 여기서는 CSS 글만 본다.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = path => readFileSync(resolve(root, path), 'utf8');
const rgb = hex => { const h = hex.slice(1).toLowerCase(), f = h.length === 3 ? [...h].map(c => c + c).join('') : h; return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)); };
const lum = hex => { const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// 옅은 회색 글씨 색을 그대로 써도 되는 곳: 어두운 게임 화면(던전 · 주식 · 뽑기 · 10초 · 단어 카드 · TV) · 아이콘 · 꺼진 버튼 · 선생님 화면 · 장식.
const ALLOWED = /\.icon|svg|:disabled|\.dg-|\.dgs|\.stk-|\.lk-|\.lgx-|\.mh-|\.tm-|\.fs-slot|\.fc-|teacher|\.tv|sidebar|\.adm-|\.st2-|\.wz-|\.tl[ .-]|\.signup-code|new-signup|kpi|res-tabs|\.c-miss|student-ops|dispute|\.hero-|growth-caption|\.auth-visual|\.sl-|\.gift-|\.tt-pick-list|\.dc-arrow|\.ga-art|\.lg-pet-empty|-ico\b|\.milestone|\.reward-event|\.summary-line|\.ne-head|\.yb-result-badge|\.cel-|\.dim\b|tr\.off|\.lg-rank|\.ya-level|\.tn-foot|\.tn-champ/;
export function paleGrays(css, name = '') {
  const out = [];
  for (const [, sel, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (ALLOWED.test(sel)) continue;
    for (const [, hex] of body.matchAll(/(?<![\w-])color:\s*(#(?:[0-9a-f]{6}|[0-9a-f]{3}))\b/gi)) {
      const c = rgb(hex), r = contrast(hex, '#ffffff');
      if (r > 1.95 && r < 4.5 && Math.max(...c) - Math.min(...c) < 48) out.push(`${name} ${sel.trim().slice(-60)} ${hex} ${r.toFixed(1)}`);
    }
  }
  return out;
}

export async function runContrastChecks(assert) {
  const css = read('public/v13271.css'), build = read('server/build-assets.mjs');
  const token = name => css.match(new RegExp(`--${name}:(#[0-9a-f]{6})`))?.[1];
  /* ---------- 공통 색: 흰 바탕과 앱에서 가장 짙은 밝은 바탕(요일 칸 · 탭 줄)에서도 4.5:1 ---------- */
  assert(build.includes('"v13271.css"'), 'V13.271 흐린 글씨 색 변수 파일이 CSS 묶음에 들어간다');
  for (const name of ['text-mute', 'text-mute-cool', 'text-gold', 'text-green', 'text-pink', 'text-red']) {
    const hex = token(name);
    assert(hex && contrast(hex, '#ffffff') >= 5, `V13.271 --${name}은 흰 바탕에서 5:1 이상(${hex})`);
  }
  assert(['#e8eeeb', '#e3eae6'].every(bg => contrast(token('text-mute'), bg) >= 4.5) && ['#eaeef4', '#edf2ff'].every(bg => contrast(token('text-mute-cool'), bg) >= 4.5) && ['#fff8e3', '#fffbee'].every(bg => contrast(token('text-gold'), bg) >= 4.5), 'V13.271 흐린 글씨 색은 회색 · 노란 바탕 위에서도 4.5:1 이상');
  assert(contrast('#067a59', '#eaf8f2') >= 4.5 && ['public/v1325.css', 'public/v1326.css'].every(f => read(f).includes('--sumus-primary-deep:#067a59')), 'V13.271 고른 탭 · 초록 꼬리표 글씨는 연두 바탕에서 4.5:1 이상');
  const base = read('build_parts/styles.00') + read('build_parts/styles.01');
  assert(base.includes('--sub:var(--text-mute-cool)') && base.includes('--muted:var(--text-mute-cool)') && read('public/v13127.css').includes('--hp-sub:var(--text-mute)') && read('public/v13132.css').includes('--yl-gray:var(--text-mute);') && read('public/v13132.css').includes('--yl-gray2:var(--text-mute);'), 'V13.271 화면마다 있던 흐린 글씨 변수는 모두 공통 변수를 가리킨다');
  /* ---------- 새로 옅은 회색을 적지 못하게 ---------- */
  const files = [...build.slice(0, build.indexOf('];')).matchAll(/"([\w.-]+\.css)"/g)].map(m => m[1]).filter(f => !/^(?:styles|teacher-)/.test(f) && existsSync(resolve(root, 'public', f)));
  const pale = [...paleGrays(base, 'styles'), ...files.flatMap(f => paleGrays(read(`public/${f}`), f)), ...['grammar-choice-sample', 'blank-writing', 'practice-enhancements', 'listen', 'student-enhancements'].flatMap(f => paleGrays(read(`public/${f}.js`).replace(/\$\{/g, '('), f))];
  assert(paleGrays('.x small{color:#98a2b3}').length === 1 && paleGrays('.x small{color:var(--text-mute)}').length === 0, 'V13.271 옅은 회색 찾기가 동작한다');
  assert(pale.length === 0, `V13.271 밝은 화면의 흐린 글씨는 var(--text-mute) · var(--text-mute-cool)을 쓴다(옅은 회색을 바로 적지 않는다): ${pale.slice(0, 5).join(' / ')}`);
  /* ---------- 도감: 잠긴 칸은 그림만 흐리게 ---------- */
  const titles = read('public/v1366.css'), pets = read('public/v1391.css');
  assert(titles.includes('.tt-card:not(.is-on) b{color:var(--text-mute)}') && /\.tt-card small\{[^}]*color:var\(--text-mute\)/.test(titles) && /\.tt-prog-num\{[^}]*color:var\(--text-mute\)/.test(titles), 'V13.271 칭호 도감: 잠긴 칭호 이름 · 조건 · 진행 숫자가 읽힌다');
  assert(/\.pb-card footer\{[^}]*color:var\(--text-mute\)/.test(pets) && css.includes('.pb-skill.lock{color:'), 'V13.271 펫 도감: 만나는 법 · 특기 설명이 읽힌다');
  assert(!/\.pet-locked\{[^}]*opacity/.test(read('public/v1353.css')) && !/\.ms-stage\.locked\{[^}]*opacity/.test(read('public/v13105.css')) && !/\.achievement-badge\.locked\{[^}]*opacity/.test(read('public/v1317.css')) && css.includes('.pet-locked-art,.ms-stage.locked .ms-shadow{opacity:.8}'), 'V13.271 잠긴 칸은 글씨까지 흐리게 하지 않고 그림만 흐리게 한다');
  assert(!/font-(?:size|weight|family)/.test(css), 'V13.271 색만 바꾼다(크기 · 굵기 · 글꼴은 건드리지 않는다)');
}
