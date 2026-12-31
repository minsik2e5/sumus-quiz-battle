// V13.281 검사: 펫이 사는 곳(public/modules/habitats.js, v13281.css) — 빠진 펫, 그림 크기, 보이는 펫 한 장만 받기, 도감에서 미리 알려 주지 않기.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHARACTERS, ACTIVE_PET_KEYS, LEGENDARY_PET_KEYS, MYTHIC_PET_KEYS } from '../public/modules/core.js';
import { HABITATS, PET_HABITAT, petHabitat, habitatName, habitatStyle } from '../public/modules/habitats.js';
import { petBookPage, teacherPetDex, openPetBookSheet } from '../public/modules/petbook.js';

const path = p => fileURLToPath(new URL(p, import.meta.url)), source = p => readFileSync(path(p), 'utf8');

export function runHabitatChecks(assert) {
  // 모든 펫에 사는 곳이 하나씩 있고, 문서 표와 같다.
  const missing = ACTIVE_PET_KEYS.filter(k => !HABITATS[PET_HABITAT[k]]);
  assert(!missing.length, `V13.281 사는 곳이 없는 펫: ${missing}. public/modules/habitats.js와 docs/pet-habitats.md에 넣는다`);
  assert(Object.keys(PET_HABITAT).every(k => CHARACTERS[k]), 'V13.281 사는 곳 표에는 있는 펫만 적는다');
  const src = source('../public/modules/habitats.js'), listed = [...src.matchAll(/^ {2}\w+: '([a-z ]+)',?$/gm)].flatMap(m => m[1].split(' '));
  assert(listed.length === new Set(listed).size && listed.length === Object.keys(PET_HABITAT).length, 'V13.281 한 펫은 한 곳에만 산다');
  assert(petHabitat('brand-new-pet') === 'field' && habitatName('brand-new-pet') === '들판', 'V13.281 표에 없는 새 펫은 들판');
  assert([...LEGENDARY_PET_KEYS, ...MYTHIC_PET_KEYS].every(k => ['sky', 'night', 'volcano', 'ice', 'nightsea'].includes(petHabitat(k))), 'V13.281 전설 · 신화 펫은 특별한 곳에 산다');
  const doc = source('../docs/pet-habitats.md').split('\n');
  for (const [place, name] of Object.entries(HABITATS)) {
    const row = doc.find(l => l.startsWith(`| ${name} | \`${place}\` |`))?.split('|')[4].trim().split(' · ') || [];
    const want = ACTIVE_PET_KEYS.filter(k => petHabitat(k) === place).map(k => CHARACTERS[k].ko);
    assert(want.length === row.length && want.every(n => row.includes(n)), `V13.281 docs/pet-habitats.md의 ${name} 줄이 코드와 다르다`);
  }

  // 그림: 곳마다 한 장, 45KB 이하.
  const dir = path('../public/assets/habitat'), files = readdirSync(dir);
  assert(files.length === Object.keys(HABITATS).length && Object.keys(HABITATS).every(k => files.includes(`${k}.webp`)), 'V13.281 사는 곳마다 그림이 한 장씩 있다');
  for (const f of files) assert(statSync(`${dir}/${f}`).size <= 45 * 1024, `V13.281 ${f}는 45KB 이하`);

  // 홈 카드 · 내 펫: 지금 보이는 펫의 한 장만(CSS 변수). 등급 테두리 · 빛은 그대로.
  const student = source('../public/modules/student.js'), css = source('../public/v13281.css');
  assert(student.includes('partner-card-v1358 has-home tier-') && student.includes('${habitatStyle(key)}') && student.includes('<div class="pet-home" style="--pet-light:${c.light};${habitatStyle(chosen.key)}">') && habitatStyle('fox') === '--home:url(/assets/habitat/forest.webp)', 'V13.281 홈 카드와 내 펫은 그 펫의 배경 한 장만 받는다');
  assert(!css.includes('/assets/') && !/habitat/.test(source('../public/screens/study-a.js')), 'V13.281 CSS에 배경을 늘어놓지 않는다(안 보이는 곳은 받지 않게)');
  assert(!/@keyframes|animation|transition|filter:/.test(css), 'V13.281 배경에 새 움직임 · 흐림을 넣지 않는다');
  assert(css.includes('.has-home .partner-art::after,.pet-home::after') && !/partner-front|text-stroke|font-weight:\s*[89]00/.test(css), 'V13.281 발밑 그림자, 카드 등급 테두리는 건드리지 않는다');
  assert(source('./build-assets.mjs').includes('"v13281.css"'), 'V13.281 CSS 묶음에 들어 있다');

  // 도감: 목록에는 배경이 없고, 만난 펫만 열린다. 못 만난 펫은 사는 곳을 알려 주지 않는다.
  const A = { data: { stats: { pets: [{ key: 'fox', form: 2, level: 12, name: '' }] }, profiles: [] } }, list = petBookPage(A);
  assert(!list.includes('/assets/habitat/') && !list.includes('사는 곳') && (list.match(/data-action="petbook-open"/g) || []).length === 1 && list.includes('data-key="fox"'), 'V13.281 도감 목록은 가볍게, 만난 펫만 자세히 볼 수 있다');
  assert(openPetBookSheet(A, 'gumiho') === null && !teacherPetDex(A).includes('petbook-open'), 'V13.281 못 만난 펫은 사는 곳을 미리 알려 주지 않는다');
  const app = source('../public/app.js'), book = source('../public/modules/petbook.js');
  assert(app.includes("if (d.action === 'petbook-open') return void openPetBookSheet(A, d.key);") && book.includes("line('사는 곳', habitatName(key))"), 'V13.281 자세히 보기에 사는 곳 배경과 이름이 나온다');
  assert(!/\bfetch\(|\bapi\(/.test(src + book), 'V13.281 사는 곳은 서버에 묻지 않는다');

  // 그림 주문서 80: Drive 그림체 맞추기 · 정해진 폴더와 파일 이름.
  const order = source('../docs/asset-requests/runner/80-pet-homes.txt').split(/^### /m).filter(Boolean);
  assert(order.length === 2 && order.every((s, i) => s.includes('open the existing pictures already in Google Drive and match their art style') && s.includes(`into the folder "SUMUS 펫이 사는 곳 80 (Runner용)", named exactly "80-${i + 1}.png"`)), 'V13.281 주문서 80: 기존 그림체 · 저장할 폴더와 파일 이름');
}
