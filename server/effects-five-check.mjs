// V13.285 검사: 남은 이펙트 5개(public/modules/reward-scenes.js · battle-light.js, v13285.css) — 칭호 · 카드 등급 업 · 야차전 보통 공격 · 곤충 공룡 다 모음 · 선생님 선물.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUND_KEYS } from '../public/modules/sound.js';
import { TITLE_TIERS } from '../public/modules/titles.js';
import { CARD_TIERS, CHARACTERS } from '../public/modules/core.js';
import { TITLE_SHOW, TIER_LIGHT, GATHER, gatherHtml } from '../public/modules/reward-scenes.js';
import { HIT_ART, HIT_POWER } from '../public/modules/battle-light.js';
import { ELEMENTS } from '../public/modules/battle-fx.js';

const url = path => fileURLToPath(new URL(path, import.meta.url)), source = path => readFileSync(url(path), 'utf8');

export async function runEffectsFiveChecks(assert) {
  const scenes = source('../public/modules/reward-scenes.js'), hit = source('../public/modules/battle-light.js'), light = source('../public/modules/reward-light.js'), css = source('../public/v13285.css');
  const titles = source('../public/modules/titles-ui.js'), card = source('../public/modules/card-levelup.js'), pets = source('../public/modules/pet-moments.js'), gift = source('../public/modules/celebrate.js'), battle = source('../public/modules/battle.js'), fx = source('../public/modules/battle-fx.js');

  // 연출 파일은 그 순간에만 받고, 못 받아도 화면이 막히지 않는다.
  for (const [name, text, file] of [['칭호', titles, 'reward-scenes'], ['카드', card, 'reward-scenes'], ['다 모음', pets, 'reward-scenes'], ['선물', gift, 'reward-scenes'], ['야차전', battle, 'battle-light']]) {
    const at = text.indexOf(`import('./${file}.js')`);
    assert(at > 0 && !new RegExp(`^import .*${file}`, 'm').test(text) && text.slice(at, at + 700).includes('.catch('), `V13.285 ${name}: 연출 파일은 그때 받고, 못 받아도 이어진다`);
  }
  // 새 엔진을 만들지 않고 v13.280 빛 엔진을 쓴다. 서버에 묻지 않고, 배치를 억지로 다시 하지 않는다.
  assert(scenes.includes("from './reward-light.js'") && hit.includes("from './reward-light.js'") && !/getContext\('2d'\)[^;]*;[^\n]*requestAnimationFrame/.test(scenes + hit) && !/requestAnimationFrame|setInterval|offsetWidth|\bfetch\(|\bapi\(/.test(scenes + hit), 'V13.285 연출은 한 엔진(reward-light)으로 그리고 서버 요청 · 배치 강제가 없다');
  for (const m of scenes.matchAll(/\{ (?:left|top|width|height|margin|filter):/g)) assert(false, `V13.285 움직임은 transform · opacity로만: ${m[0]}`);
  // 끝나거나 건너뛰거나 창이 닫히면 치운다. 움직임 줄이기면 마지막 모습만.
  assert(scenes.includes("box.addEventListener('pointerdown', tap)") && scenes.includes("d.stop(); L?.stop(); box.querySelectorAll('canvas').forEach(c => c.remove());") && scenes.includes('if (!box.isConnected) { watch.disconnect(); ended = true; d.stop(); L?.stop(); }'), 'V13.285 누르면 건너뛰고, 끝나거나 닫히면 타이머와 빛을 치운다');
  for (const name of ['titleShow', 'cardUpShow', 'gatherShow']) assert(new RegExp(`export async function ${name}\\([\\s\\S]{0,900}?if \\(reduced\\(\\)\\) \\{ s\\.finish\\(\\); return; \\}`).test(scenes), `V13.285 ${name}: 움직임 줄이기면 마지막 모습만`);
  assert(scenes.includes('still = reduced()') && battle.includes('if (!g?.arena || !g.w || reduced()) return;'), 'V13.285 선물 · 야차전도 움직임 줄이기를 지킨다');

  // 칭호: 등급마다 빛과 소리가 다르고, 자주 나오니 짧다. 코인은 글자와 메달보다 뒤에 있다.
  const tiers = Object.keys(TITLE_TIERS);
  assert(tiers.every(k => TITLE_SHOW[k]) && new Set(tiers.map(k => TITLE_SHOW[k].colors[0])).size === tiers.length && new Set(tiers.map(k => TITLE_SHOW[k].sounds.map(s => s[0]).join())).size === tiers.length, 'V13.285 칭호 다섯 등급의 빛과 소리가 모두 다르다');
  assert(tiers.every(k => TITLE_SHOW[k].boom <= 1200) && TITLE_SHOW.common.boom < TITLE_SHOW.epic.boom && TITLE_SHOW.epic.boom < TITLE_SHOW.legendary.boom, 'V13.285 칭호 연출은 짧고, 등급이 높을수록 조금 길다');
  const z = (sel, text = css) => Number(new RegExp(`${sel.replace(/[.*]/g, '\\$&')}\\{[^}]*z-index:(\\d+)`).exec(text)?.[1]);
  assert(z('.rwt-coins') < z('.rwt-stage') && z('.rwt-stage') < z('.rwt-text') && z('.rwt-coins') < z('.rwt .pet-moment-actions') && titles.includes("coinShower(scene.querySelector('.rwt-coins')") && css.includes('.tt-moment:not(.rws-full)>.cel-coins{z-index:0}'), 'V13.285 칭호: 코인은 메달 · 이름 · 단추 뒤로만 떨어진다');
  // 카드 등급 업: 등급마다 빛 색, 사는 곳 배경, 도장은 카드 위 모서리 밖.
  assert(CARD_TIERS.every(t => TIER_LIGHT[t.key]?.every(c => /^#[0-9a-f]{6}$/.test(c))) && card.includes('habitatStyle(pet.key)') && css.includes('.card-up-v1378 .up-home{') && css.includes('var(--home)') && !css.includes('repeating-conic') && !card.includes('up-rays'), 'V13.285 카드 등급 업: 등급 색 빛 · 펫이 사는 곳 배경 · 뻣뻣한 빛줄기 없음');
  assert(/\.up-stampbox\{left:auto;top:-\d+px;right:-\d+px/.test(css), 'V13.285 등급 도장은 펫과 레벨을 가리지 않는다');
  // 다 모음: 시리즈 12마리가 한 번씩 모두.
  const series = Object.keys(CHARACTERS).filter(k => ['bug', 'dino', 'bugdino'].includes(CHARACTERS[k].series)), keys = GATHER.map(g => g.key);
  assert(new Set(keys).size === 12 && keys.every(k => CHARACTERS[k]) && (!series.length || (series.length === 12 && series.every(k => keys.includes(k)))) && (gatherHtml().match(/class="rwg-pet/g) || []).length === 12 && GATHER.filter(g => g.star).length === 1, 'V13.285 다 모음: 모은 12마리가 모두 나온다');
  // 선물: 받는 요청은 하나 그대로, 상자가 먼저 흔들리고 답이 온 뒤 열린다. 알에서 나올 펫은 미리 보여 주지 않는다.
  assert((gift.match(/api\('\/gifts\/open'/g) || []).length === 1 && gift.indexOf('show?.charge()') < gift.indexOf("api('/gifts/open'") && gift.indexOf("api('/gifts/open'") < gift.indexOf('show.open({') && gift.includes('show?.calm()') && gift.includes('EGG_ART[g.egg.tier || petTier(g.egg.key)]'), 'V13.285 선물: 흔들림 → 서버 답 → 열림, 실패하면 상자를 되돌린다');

  assert(scenes.includes("if (opened || still) box.classList.add('is-open')"), 'V13.285 선물: 열리기 직전에 눌러도 닫힌 채 멈추지 않고 받은 것이 보인다');

  // 야차전: 여덟 속성 그림, 세기 넷. 세기가 셀수록 크고 많고 오래. 조각 상한이 작고, 준비되면 예전 조각을 대신한다(겹쳐 그리지 않는다).
  const P = [1, 2, 3, 4].map(k => HIT_POWER[k]);
  assert(Object.keys(ELEMENTS).every(k => HIT_ART[k]?.length) && P.every((p, i) => !i || ['R', 'sparks', 'bits', 'stay'].every(k => p[k] > P[i - 1][k])) && P[3].stay < 1, 'V13.285 야차전 타격: 속성마다 그림이 있고 세게 맞을수록 크다');
  assert(Number(/cap: (\d+)/.exec(hit)?.[1]) <= 90 && hit.includes('fxIsLite() ? .5 : 1') && light.includes('o.cap || cap') && battle.includes('const glow = lampOn(arena, el), power = skill || crit ? 4 : big ? 3 : dmgTier(dmg);') && battle.includes('if (glow) glow.hit(to, from, el, power); else fxAdd(') && battle.includes('if (!glow) fxAdd(arena, \'fx-impact\'') && fx.includes('if (!lit) for (let i = 0; i < n; i++)'), 'V13.285 야차전 타격 빛은 상한이 있고, 예전 조각과 하얀 번쩍임을 대신한다');
  assert(battle.includes("import('./battle-light.js')") && battle.includes('.filter(p => p && !p.monster)') && z('.yb-light') === 7, 'V13.285 타격 빛은 두 펫의 속성만 준비하고 피해 숫자 아래에 있다');

  // 있는 소리 · 그림만.
  const used = [...Object.values(TITLE_SHOW).flatMap(t => t.sounds.map(s => s[0])), ...[...scenes.matchAll(/playSound\('([\w-]+)'/g)].map(m => m[1])];
  assert(used.length > 20 && used.every(k => SOUND_KEYS.includes(k)), `V13.285 이미 있는 효과음만 쓴다: ${used.filter(k => !SOUND_KEYS.includes(k))}`);
  const files = [...(scenes + css + gift).matchAll(/\/assets\/[\w/-]+\.webp/g)].map(m => m[0]).concat(Object.values(HIT_ART).flat().map(a => `/assets/arena/mat-${a[0]}.webp`));
  assert(files.length > 20 && files.every(f => existsSync(url(`../public${f}`))), `V13.285 연출 그림이 모두 있다: ${files.filter(f => !existsSync(url(`../public${f}`)))}`);
  assert(source('./build-assets.mjs').includes('"v13285.css"') && !/text-stroke|font-weight:\s*9/.test(css), 'V13.285 CSS 묶음에 들어 있고 글자에 테두리나 900 굵기를 쓰지 않는다');
}
