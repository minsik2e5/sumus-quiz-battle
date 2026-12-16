// V13.254 글꼴 하나로(1단계 기반) 검사: SUIT 하나, font-family는 var(--font)만, 주아 없음, 파일 · 라이선스 · 캐시.
// 크기 · 굵기를 화면마다 맞추는 일은 다음 PR이라 여기서는 변수(--fs-1~6 · --fw-1~3)가 있는지만 본다.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = path => readFileSync(resolve(root, path), 'utf8');

export const SUIT_FILE = 'public/assets/fonts/SUIT-Variable-2.0.5.woff2';
// @sun-typeface/suit 2.0.5의 fonts/variable/woff2/SUIT-Variable.woff2 그대로(자르거나 고치지 않음: 예약 이름 "SUIT").
export const SUIT_SHA256 = 'aa894a204d5a6fbae259dac6868d350cbd373a390caee0313f92946af741df23';
const SUIT_URL = '/assets/fonts/SUIT-Variable-2.0.5.woff2';

// 화면 글자를 정하는 파일: public의 css · js · html(남이 만든 vendor, 만들어지는 app.bundle.css · styles.css 빼고) + 기본 스타일 조각.
function textFiles() {
  const out = [];
  const walk = dir => {
    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) { if (rel !== 'public/vendor' && rel !== 'public/assets') walk(rel); continue; }
      if (!/\.(?:css|js|mjs|html)$/.test(entry.name) || rel === 'public/app.bundle.css' || rel === 'public/styles.css') continue;
      out.push(rel);
    }
  };
  walk('public');
  return [...out, 'build_parts/styles.00', 'build_parts/styles.01'];
}

// font-family · font 선언에서 글꼴 이름이 var(--font)가 아닌 곳. @font-face 안의 이름 선언은 뺀다.
export function fontFamilyViolations(text) {
  const body = text.replace(/@font-face\s*\{[^{}]*\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [];
  const clean = value => value.replace(/!important\s*$/, '').replace(/['"`]+\s*\+?\s*$/, '').trim();
  for (const m of body.matchAll(/(?<![-\w.])font-family\s*:\s*([^;}\n]+)/g)) {
    const v = clean(m[1]);
    if (v !== 'var(--font)' && v !== 'inherit') bad.push(m[0].trim());
  }
  for (const m of body.matchAll(/(?<![-\w.$])font\s*:\s*([^;}\n]+)/g)) {
    const v = clean(m[1]);
    if (/^(?:inherit|initial|unset)$/.test(v)) continue;
    if (/(?:^|\s)var\(--font\)$/.test(v) || /\sinherit$/.test(v)) continue; // "800 14px/1.15 inherit"(v13154)은 원래 무시되는 선언이라 그대로 둔다
    bad.push(m[0].trim());
  }
  return bad;
}

export function runFontChecks(assert) {
  const files = textFiles();
  // 1) font-family는 var(--font)만(또는 inherit)
  const bad = files.flatMap(file => fontFamilyViolations(read(file)).map(d => `${file}: ${d.slice(0, 80)}`));
  assert(bad.length === 0, `V13.254 font-family · font 글꼴은 var(--font)만(또는 inherit). 기기 고딕 · 고정폭 · 명조 · system-ui · Jua를 쓰지 않는다(지금 ${bad.length}곳: ${bad.slice(0, 3).join(' | ')})`);

  // 2) public/에 Jua 참조 없음(글꼴 파일 · @font-face · 캔버스 글자 · fonts.load 모두)
  const jua = files.filter(file => /\bJua\b|jua-(?:latin|korean)/i.test(read(file)));
  const juaFiles = readdirSync(resolve(root, 'public/assets/fonts')).filter(f => /jua/i.test(f));
  assert(jua.length === 0 && juaFiles.length === 0, `V13.254 public/에 주아(Jua) 참조 · 파일이 없다(게임 큰 글자도 SUIT 800, 지금 ${[...jua, ...juaFiles].join(', ')})`);

  // 3) SUIT 파일 · 라이선스: 제작자 파일 그대로(해시), OFL 전문과 예약 이름
  const fontPath = resolve(root, SUIT_FILE);
  const hash = existsSync(fontPath) ? createHash('sha256').update(readFileSync(fontPath)).digest('hex') : '';
  const ofl = existsSync(resolve(root, 'public/assets/fonts/SUIT-OFL.txt')) ? read('public/assets/fonts/SUIT-OFL.txt') : '';
  assert(hash === SUIT_SHA256 && ofl.includes('Reserved Font Name SUIT') && ofl.includes('SIL OPEN FONT LICENSE Version 1.1') && ofl.includes('PERMISSION & CONDITIONS'),
    'V13.254 SUIT 가변 파일(2.0.5, 손대지 않은 원본 해시)과 라이선스 전문(SIL OFL 1.1, 예약 이름 SUIT)이 public/assets/fonts에 있다');

  // 4) @font-face(굵기 400~800, swap) · 변수 · body 설정
  const css = read('public/v13254.css');
  const face = css.match(/@font-face\s*\{([^{}]*)\}/)?.[1] || '';
  const rootVars = css.match(/:root\{([^{}]*)\}/)?.[1] || '';
  assert(face.includes('font-family:"SUIT"') && face.includes('font-weight:400 800') && face.includes('font-display:swap') && face.includes(`url("${SUIT_URL}") format("woff2")`)
    && (css.match(/@font-face/g) || []).length === 1,
    'V13.254 @font-face 하나: "SUIT", 굵기 400~800, font-display swap, 버전이 들어간 파일 이름');
  const fs = [12, 14, 16, 20, 26, 34], fw = [400, 600, 800];
  assert(/--font:"SUIT",/.test(rootVars) && fs.every((n, i) => rootVars.includes(`--fs-${i + 1}:${n}px;`)) && fw.every((n, i) => rootVars.includes(`--fw-${i + 1}:${n};`))
    && css.includes('html{font-family:var(--font)}') && /body\{font-feature-settings:"ss17";font-variant-numeric:tabular-nums\}/.test(css),
    'V13.254 :root에 --font(SUIT 먼저) · 크기 6단계(12 · 14 · 16 · 20 · 26 · 34) · 굵기 3단계(400 · 600 · 800), body에 ss17(i · l · I · 1 구분)과 같은 폭 숫자');
  const build = read('server/build-assets.mjs');
  const a = read('public/v13239.css'), y = read('public/v13132.css');
  assert(build.includes('"v13254.css"') && [1, 2, 3, 4, 5].every(i => a.includes(`--a-fs-${i}:var(--fs-${i});`)) && !a.includes('--a-num')
    && y.includes('--yl-t1:var(--fs-4);--yl-t2:var(--fs-2);--yl-t3:var(--fs-1)'),
    'V13.254 기존 크기 변수(놀이터 --a-fs-1~5, 야차전 --yl-t1~3)는 새 크기 변수에 연결, 놀이터 숫자 글꼴 --a-num은 없앤다');

  // 5) 캐시: 글꼴은 1년 immutable(이름에 버전), 서비스 워커는 미리 받지 않는다(첫 설치 610KB를 늘리지 않음, 처음 쓸 때 한 번 받아 둔다)
  const headers = read('public/_headers'), sw = read('public/sw.js');
  assert(/\/assets\/fonts\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/.test(headers) && !/\.woff2/.test(sw.match(/const PRECACHE = (\[[^\n]*\]);/)?.[1] || '[]'),
    'V13.254 글꼴 캐시: /assets/fonts/*는 public, max-age=31536000, immutable. 서비스 워커 precache에는 넣지 않는다');

  // 6) 캔버스 글자도 SUIT 800(펫 대행진 · 아레나), 설치 안내 페이지도 같은 글꼴
  const runner = read('public/modules/runner.js'), arena = read('public/modules/arena-stage.js'), install = read('public/install.html');
  assert((runner.match(/`800 \$\{fs\}px SUIT, sans-serif`/g) || []).length === 2 && !/\b900 \$\{fs\}px/.test(arena) && arena.includes("'SUIT, sans-serif'")
    && install.includes(`url("${SUIT_URL}")`) && install.includes('font-family:var(--font)'),
    'V13.254 캔버스 큰 글자(펫 대행진 숫자 · 배너, 아레나 데미지 숫자)는 SUIT 800, 설치 안내 페이지도 SUIT');
}
