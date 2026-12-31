// V13.282 검사: 화면 배경 그림(시험 첫 화면 · 랭킹 시상대 · 던전 입구 · 알 상점 창 · 출석 도장 창). 그림은 public/assets/scenes, CSS는 public/v13282.css.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast } from './contrast-check.mjs';

const path = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const read = p => readFileSync(path(p), 'utf8');
const SCENES = ['exam-practice', 'exam-test', 'podium', 'dungeon-gate', 'egg-shop', 'attendance'];

export async function runScreenScenesChecks(assert) {
  const css = read('public/v13282.css'), student = read('public/modules/student.js'), battle = read('public/modules/battle.js'), pets = read('public/modules/pet-moments.js'), arcade = read('public/modules/arcade.js');
  // 그림: 한 장 60KB 이하, 쓰는 것만, 원본 큰 그림은 이 화면들에서 받지 않는다.
  const files = readdirSync(path('public/assets/scenes')).sort();
  assert(files.join() === SCENES.map(n => `${n}.webp`).sort().join(), `V13.282 배경 그림은 쓰는 여섯 장만 있다: ${files}`);
  for (const name of SCENES) {
    assert(statSync(path(`public/assets/scenes/${name}.webp`)).size <= 60 * 1024, `V13.282 ${name} 그림은 60KB 이하`);
    assert(css.includes(`url(/assets/scenes/${name}.webp)`), `V13.282 ${name} 그림을 CSS에서 쓴다`);
  }
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]);
  assert(urls.every(u => u.startsWith('/assets/scenes/') && existsSync(path(`public${u}`))), 'V13.282 새 CSS는 잘라 만든 작은 그림만 쓴다');
  // 그 화면을 열 때만 받는다: 미리 받기 · 다른 파일의 언급이 없다.
  assert(![student, battle, pets, arcade, read('public/index.html'), read('public/app.js'), read('public/sw.js')].some(t => t.includes('assets/scenes')), 'V13.282 배경 그림은 그 요소가 그려질 때만 받는다(미리 받지 않는다)');
  assert(read('server/build-assets.mjs').includes('"v13282.css"') && !/font-family|font-weight:\s*9|setInterval|animation:/.test(css), 'V13.282 CSS 묶음에 들어 있고 새 움직임이나 글꼴이 없다');
  // 시험: 낸 시험 · 과제가 있으면 두 칸으로 줄인다. 버튼 두 개는 그대로.
  assert(/<\/button>\s*<\/div>\$\{assignedList\(A\)\}`;/.test(student) && css.includes('.exam-kind-grid:has(+.as-list){grid-template-columns:1fr 1fr!important') && ['practice', 'test'].every(k => student.includes(`class="exam-kind-card ${k}" data-exam-kind="${k}"`)), 'V13.282 선생님이 낸 시험이 있으면 시험 카드 두 개가 나란히 작아진다');
  // 시상대: 흰 글씨가 어두운 바닥 위에 놓인다(그림 아래쪽을 고정 · 너비 상한). 3명이 안 되면 지금처럼 목록.
  assert(/\.rank-podium-v1366\{max-width:400px;[^}]*50% 100%\/cover/.test(css) && css.includes(':is(.pod-name,.pod-grade,.pod-score,.pod-score small){color:#fff}') && css.includes('.pod.me .pod-name{color:#8df5cf}') && ['#ffffff', '#8df5cf'].every(c => contrast(c, '#5a4a6a') >= 4.5), 'V13.282 시상대 이름 · 점수는 어두운 바닥 위의 밝은 글씨');
  assert(student.includes('const showPodium = items.length >= 3 &&'), 'V13.282 순위에 든 학생이 3명보다 적으면 시상대 대신 목록이 나온다');
  // 알 상점: 세 가지 그리기(기본 · 시리즈 · 전설)가 모두 진열대를 쓰고, 정보 · 버튼은 그대로.
  assert((pets.match(/<div class="egg-stage-v13282" aria-hidden="true">/g) || []).length === 3 && ['pet-shop-price', 'data-pet-later', 'data-pet-buy', 'data-legend-go', 'legendFootHtml(le)'].every(t => pets.includes(t)) && css.includes('.egg-stage-v13282{order:-1'), 'V13.282 알 상점 다섯 탭이 모두 진열대를 쓰고 가격 · 버튼은 그대로다');
  // 출석: 달력 안의 도장 · 일곱 칸은 장식(읽어 주는 글은 아래 그대로).
  assert(arcade.includes('<div class="att-board-v13282" aria-hidden="true">') && arcade.includes('ATTENDANCE_REWARDS.map((_, i) => `<li${i < res.stamp') && ['att-moment-coins', 'att-moment-ticket', 'data-att="arcade"', 'data-att="close"'].every(t => arcade.includes(t)), 'V13.282 출석 창: 달력에 도장과 일곱 칸, 코인 · 선물 · 버튼은 그대로');
  assert(contrast('#ffffff', '#d13238') >= 4.5 && contrast('#6b5a3c', '#e6dcc8') >= 4.5, 'V13.282 달력 칸 숫자는 4.5:1 이상');
  assert(battle.includes('<section class="yb-card dg-tab-card">') && css.includes('.dg-tab-card::before{') && battle.includes('data-yb="dungeon">던전 입장'), 'V13.282 던전 입구는 성문 그림 위에 골렘, 버튼은 그대로');
  // 키가 작은 폰(360x640): 던전 입장 · 알 사기 버튼이 내리지 않아도 보이게 그림을 낮추고, 알 상점 버튼은 창 아래에 붙인다.
  const low = css.slice(css.indexOf('@media (max-height:700px)'));
  assert(low.length > 200 && Number(/\.dg-tab-card::before\{height:(\d+)px/.exec(low)?.[1]) <= 92 && Number(/\.egg-stage-v13282\{height:(\d+)px/.exec(low)?.[1]) <= 146 && css.includes('.modal.pet-moment:has(.egg-shop-v1392){overflow:hidden auto') && /\.egg-shop-v1392 \.pet-moment-actions\{position:sticky/.test(low), 'V13.282 작은 폰에서 던전 입장 · 알 사기 버튼이 바로 보이고, 알 상점 창은 내려 볼 수 있다');
}
