// V13.280 검사: 기쁜 순간 연출(public/modules/reward-show.js · reward-light.js, v13280.css) — 레벨업 · 부화 · 진화 · 시험 만점, 겹치던 글자 4곳.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUND_KEYS } from '../public/modules/sound.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

export async function runRewardShowChecks(assert) {
  const show = source('../public/modules/reward-show.js'), light = source('../public/modules/reward-light.js'), css = source('../public/v13280.css');
  const pets = source('../public/modules/pet-moments.js'), card = source('../public/modules/card-levelup.js'), sessions = source('../public/modules/sessions.js'), battle = source('../public/modules/battle.js');
  const part = name => { const at = show.indexOf(`export function ${name}(`) + 1 || show.indexOf(`export async function ${name}(`) + 1, next = show.indexOf('/* ----------', at); return show.slice(at - 1, next < 0 ? undefined : next); };

  // 연결: 그 순간에만 파일을 받고(첫 화면이 무거워지지 않게), 못 받아도 이름 짓기 · 결과 화면은 이어진다.
  for (const [name, text] of [['pet-moments', pets], ['card-levelup', card], ['sessions', sessions]])
    assert(text.includes("import('./reward-show.js')") && !/^import .*reward-(show|light)/m.test(text) && /catch(\(\(\) =>| \{)/.test(text.slice(text.indexOf("import('./reward-show.js')"))), `V13.280 ${name}: 연출 파일은 그때 받고, 못 받아도 멈추지 않는다`);
  assert(pets.includes("playMoment(body, 'hatchShow'") && pets.includes("playMoment(body, 'evolveShow'") && pets.includes('args.at(-1)();') && !pets.includes('function hatchScene') && !pets.includes('function evolveScene'), 'V13.280 부화 · 진화는 새 연출 하나로만 나온다');
  assert(card.includes('if (root?.children.length) { waitForClear(root, () => bump(A, from, level, pet)); return; }') && card.includes('if (to.index > from.index) upgradeScene('), 'V13.280 레벨업은 다른 창이 닫힌 뒤에, 카드 등급이 바뀔 때는 카드 등급 업 연출만');
  assert(sessions.includes('if (perfect) celebratePerfect(') && sessions.includes('showExamResult(result, true);') && sessions.includes('if (fresh && reveal && Number(a.score) === 100) celebratePerfect(') && (sessions.match(/showExamResult\([a-z]+, true\)/g) || []).length === 1, 'V13.280 만점 연출은 실전시험과 방금 낸 선생님 시험에만(지난 결과를 다시 열 때는 안 함)');

  // 렉 방지: 서버 요청 없음 · 조각 상한 · 저사양 자동 줄이기 · 끝나면 정리 · 배치를 억지로 다시 하지 않음 · 큰 빛은 낮은 해상도.
  assert(!/\bfetch\(|\bapi\(|from '\.\/ui\.js';.*api/.test(show + light), 'V13.280 연출은 서버에 아무것도 묻지 않는다');
  assert(Number(/cap = (\d+)/.exec(light)?.[1]) <= 260 && light.includes("cap = 260, most = Math.min(cap, o.cap || cap)") && light.includes("parts.length >= most") && light.includes('now - last > 26') && light.includes('q *= .7') && light.includes('const weak =') && light.includes('[[back, .34]') && light.includes('[soft, .4]'), 'V13.280 빛 조각 상한 260, 긴 프레임이 이어지면 줄이고, 넓은 빛은 낮은 해상도로 그린다');
  assert(!/offsetWidth|setInterval/.test(show + light) && light.includes('stop() { dead = true; cancelAnimationFrame(raf)') && show.includes('timers.forEach(clearTimeout)') && show.includes('anims.forEach(a => a.cancel())'), 'V13.280 끝나거나 건너뛰면 타이머 · 움직임 · 그리기를 모두 멈춘다');
  for (const frames of show.matchAll(/\[\{[^\]]*\b(?:left|top|width|height|margin):[^\]]*\], \{ duration/g)) assert(false, `V13.280 움직임은 transform · opacity로만: ${frames[0].slice(0, 80)}`);
  for (const name of ['levelUpShow', 'hatchShow', 'evolveShow', 'perfectShow']) {
    const text = part(name);
    assert(text.length > 500 && text.includes('reduced()'), `V13.280 ${name}: 움직임 줄이기 설정이면 짧게 보여 준다`);
    assert(/addEventListener\('(pointerdown|click)'/.test(text) && text.includes('L?.stop()'), `V13.280 ${name}: 누르면 건너뛰고 빛을 정리한다`);
  }
  assert((show.match(/if \(!box\.isConnected\) \{ watch\.disconnect\(\); done = true; d\.stop\(\); L\?\.stop\(\); \}/g) || []).length === 2, 'V13.280 부화 · 진화는 창을 닫아도 정리한다');

  // 있는 소리 · 그림만 쓴다.
  const keys = [...show.matchAll(/playSound\((?:last \? )?'([\w-]+)'(?: : '([\w-]+)')?/g)].flatMap(m => [m[1], m[2]]).filter(Boolean);
  assert(keys.length > 20 && keys.every(k => SOUND_KEYS.includes(k)), `V13.280 이미 있는 효과음만 쓴다: ${keys.filter(k => !SOUND_KEYS.includes(k))}`);
  const files = [...(show + css).matchAll(/\/assets\/[\w/-]+\.webp/g)].map(m => m[0]).concat([...light.matchAll(/(\w+): \d+/g)].map(m => m[1]).filter(k => ['ring', 'star', 'streak', 'burst', 'ember'].includes(k)).map(k => `/assets/arena/mat-${k}.webp`));
  assert(files.length > 8 && files.every(f => existsSync(fileURLToPath(new URL(`../public${f}`, import.meta.url)))), 'V13.280 연출 그림이 모두 있다');
  assert(source('./build-assets.mjs').includes('"v13280.css"') && !/text-stroke|font-weight:\s*9/.test(css), 'V13.280 CSS 묶음에 들어 있고, 글자에 테두리나 900 굵기를 쓰지 않는다');

  // 겹치던 글자 4곳.
  assert(css.includes('.etp.in-lgx .etp-dots{left:-2%;top:50%') && css.includes('.mx-name-kicker{position:absolute') && css.includes('.mx-name b{translate:0 5px'), 'V13.280 알 두드리기 점과 신화 이름 글자가 겹치지 않는다');
  assert(css.includes('.yb-arena .fx2-cut{z-index:30}') && battle.includes('if (!cut) skillBanner(side') && battle.includes("arena.querySelectorAll('.yb-pop')") && battle.includes("e.fast ? (reduced() ? ' 크리티컬!' : '')"), 'V13.280 야차전: 스킬 이름을 피해 숫자가 가리지 않고, 스킬 알림 · 치명타 글자는 한 번만');
}
