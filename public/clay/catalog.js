// 캐릭터 꾸미기 아이템 목록 + 잠금 해제 규칙 (순수 데이터 — 브라우저와 서버(src/*) 둘 다 import 한다)
// 아이템 키는 'slot:id' (예: 'hat:wizard'). 'none' 은 늘 쓸 수 있다.

export const ITEM_SLOTS = {
  hat: [
    { id: 'none', name: '없음' }, { id: 'beanie', name: '털모자' }, { id: 'cap', name: '야구모자' },
    { id: 'beret', name: '베레모' }, { id: 'party', name: '파티 고깔' }, { id: 'wizard', name: '마법사 모자' }, { id: 'chef', name: '요리사 모자' },
    { id: 'bucket', name: '벙거지' }, { id: 'grad', name: '학사모' }, { id: 'santa', name: '산타 모자' }, { id: 'pirate', name: '해적 모자' },
    { id: 'helmet', name: '우주 헬멧' }, { id: 'flowercrown', name: '꽃 화관' }, { id: 'bunnyband', name: '토끼 머리띠' }, { id: 'tiara', name: '티아라' },
  ],
  face: [
    { id: 'none', name: '없음' }, { id: 'sunglasses', name: '선글라스' }, { id: 'starglasses', name: '별 안경' }, { id: 'heartglasses', name: '하트 안경' },
    { id: 'monocle', name: '외알 안경' }, { id: 'stickers', name: '볼 스티커' }, { id: 'bandage', name: '반창고' }, { id: 'mustache', name: '콧수염' },
    { id: 'glasses', name: '동글 안경' },
  ],
  outfit: [
    { id: 'none', name: '없음' }, { id: 'scarf', name: '목도리' }, { id: 'bowtie', name: '나비넥타이' }, { id: 'necktie', name: '넥타이' },
    { id: 'cape', name: '망토' }, { id: 'apron', name: '앞치마' }, { id: 'overalls', name: '멜빵바지' }, { id: 'collar', name: '교복 칼라' },
    { id: 'vest', name: '등번호 조끼' }, { id: 'hanbok', name: '한복 저고리' },
  ],
  hand: [
    { id: 'none', name: '없음' }, { id: 'pencil', name: '연필' }, { id: 'book', name: '책' }, { id: 'balloon', name: '풍선' },
    { id: 'flag', name: '깃발' }, { id: 'mic', name: '마이크' }, { id: 'magnifier', name: '돋보기' }, { id: 'icecream', name: '아이스크림' },
    { id: 'trophy', name: '트로피' },
  ],
  fx: [
    { id: 'none', name: '없음' }, { id: 'sparkle', name: '반짝반짝' }, { id: 'hearts', name: '하트 뿅뿅' }, { id: 'flame', name: '불꽃 오라' },
    { id: 'rainbow', name: '무지개' },
  ],
  // ── 2차 확장 (눈·입은 'none' = 동물 기본 얼굴) ──
  eyes: [
    { id: 'none', name: '기본' }, { id: 'half', name: '반달눈' }, { id: 'wink', name: '윙크' }, { id: 'heart', name: '하트눈' },
    { id: 'star', name: '별눈' }, { id: 'sleepy', name: '졸린눈' }, { id: 'sparkle', name: '초롱눈' }, { id: 'dizzy', name: '빙글눈' },
    { id: 'dot', name: '점눈' },
  ],
  mouth: [
    { id: 'none', name: '기본' }, { id: 'cat', name: '고양이입' }, { id: 'tongue', name: '메롱' }, { id: 'grin', name: '씩 웃기' },
    { id: 'flat', name: '무표정' }, { id: 'open', name: '와아' }, { id: 'fang', name: '송곳니' }, { id: 'whistle', name: '휘파람' },
    { id: 'smirk', name: '피식' },
  ],
  pattern: [
    { id: 'none', name: '없음' }, { id: 'twotone', name: '투톤' }, { id: 'belly', name: '배 색' }, { id: 'stripes', name: '줄무늬' },
    { id: 'spots', name: '점박이' }, { id: 'gradient', name: '그라데이션' }, { id: 'shiny', name: '반짝이' },
  ],
  back: [
    { id: 'none', name: '없음' }, { id: 'backpack', name: '책가방' }, { id: 'crossbag', name: '크로스백' }, { id: 'angel', name: '천사 날개' },
    { id: 'bat', name: '박쥐 날개' }, { id: 'rocket', name: '로켓팩' }, { id: 'guitar', name: '기타' }, { id: 'shell', name: '거북 등껍질' },
  ],
  shoes: [
    { id: 'none', name: '없음' }, { id: 'sneakers', name: '운동화' }, { id: 'slippers', name: '슬리퍼' }, { id: 'boots', name: '장화' },
    { id: 'skates', name: '롤러스케이트' }, { id: 'flippers', name: '오리발' }, { id: 'glow', name: '빛나는 운동화' },
  ],
  pet: [
    { id: 'none', name: '없음' }, { id: 'chick', name: '미니 병아리' }, { id: 'slime', name: '슬라임' }, { id: 'ghost', name: '꼬마 유령' },
    { id: 'cloud', name: '구름이' }, { id: 'fish', name: '어항 금붕어' }, { id: 'drone', name: '드론' },
  ],
  plate: [
    { id: 'none', name: '기본' }, { id: 'wood', name: '나무판' }, { id: 'chalk', name: '칠판' }, { id: 'neon', name: '네온' },
    { id: 'sakura', name: '벚꽃' }, { id: 'pixel', name: '픽셀' }, { id: 'space', name: '우주' }, { id: 'graffiti', name: '그래피티' },
    { id: 'gold', name: '금테' },
  ],
  title: [
    { id: 'none', name: '없음' }, { id: 'rookie', name: '새내기' }, { id: 'wordhunter', name: 'Word Hunter' }, { id: 'comeback', name: '역전의 명수' },
    { id: 'attend', name: '개근왕' }, { id: 'streak', name: '연속 정답 폭주' }, { id: 'speller', name: '철자 장인' }, { id: 'champion', name: 'Champion' },
    { id: 'mvp', name: 'Class MVP' },
  ],
  dance: [
    { id: 'none', name: '없음' }, { id: 'v', name: '브이' }, { id: 'bow', name: '꾸벅 인사' }, { id: 'jump', name: '점프 점프' },
    { id: 'spin', name: '빙글 회전' }, { id: 'hearts', name: '하트 날리기' }, { id: 'groove', name: '막춤' }, { id: 'flip', name: '덤블링' },
  ],
};
export const SLOTS = Object.keys(ITEM_SLOTS);
export const SLOT_NAMES = {
  hat: '모자', face: '얼굴 소품', outfit: '옷', hand: '손', fx: '효과',
  eyes: '눈', mouth: '입', pattern: '무늬', back: '등', shoes: '신발', pet: '펫', plate: '이름표', title: '칭호', dance: '세리머니',
};
// 3D 캐릭터에 붙는 칸 / 화면(2D)에만 쓰는 칸 / 움직임
export const SLOTS_3D = ['hat', 'face', 'outfit', 'hand', 'fx', 'eyes', 'mouth', 'pattern', 'back', 'shoes', 'pet'];
export const SLOTS_2D = ['plate', 'title'];
// 꾸미기 화면 묶음 (폰 편집기 탭)
export const SLOT_GROUPS = [
  { id: 'head', name: '얼굴', slots: ['eyes', 'mouth', 'hat', 'face'] },
  { id: 'body', name: '몸', slots: ['pattern', 'outfit', 'shoes', 'back'] },
  { id: 'item', name: '소품', slots: ['hand', 'pet', 'fx'] },
  { id: 'name', name: '이름', slots: ['plate', 'title'] },
  { id: 'move', name: '세리머니', slots: ['dance'] },
];
export const VEST_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7', '#9775fa', '#f783ac', '#495057'];
export const ANIMAL_IDS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];

const IDS = Object.fromEntries(SLOTS.map((k) => [k, new Set(ITEM_SLOTS[k].map((i) => i.id))]));
export const ALL_ITEMS = SLOTS.flatMap((k) => ITEM_SLOTS[k].filter((i) => i.id !== 'none').map((i) => `${k}:${i.id}`));
export const itemName = (key) => { const [s, id] = String(key).split(':'); return (ITEM_SLOTS[s] || []).find((i) => i.id === id)?.name || id; };
export const isItem = (key) => { const [s, id] = String(key).split(':'); return !!IDS[s]?.has(id) && id !== 'none'; };

// 처음부터 쓸 수 있는 아이템 (선생님이 바꿀 수 있음)
export const FREE_ITEMS = [
  'hat:beanie', 'hat:cap', 'hat:beret', 'hat:bucket',
  'face:glasses', 'face:stickers', 'face:bandage',
  'outfit:scarf', 'outfit:bowtie', 'outfit:apron', 'outfit:vest',
  'hand:pencil', 'hand:book', 'hand:balloon', 'hand:flag',
  'eyes:half', 'eyes:sleepy', 'mouth:cat', 'mouth:grin', 'mouth:flat',
  'pattern:twotone', 'back:backpack', 'shoes:sneakers', 'shoes:slippers', 'pet:chick',
  'plate:wood', 'plate:chalk', 'title:rookie', 'dance:v', 'dance:bow', 'dance:jump',
];

// 기록으로 푸는 아이템. SUMUS 포인트로 사지 않는다.
export const STATS = { games: '게임 참여', wins: '1등', top3: '3등 안', streak: '최고 연속 정답', days: '출석한 날', correct: '맞힌 문제' };
const R = (item, stat, n) => ({ item, stat, n });
export const DEFAULT_RULES = [
  R('hat:party', 'games', 3), R('hat:bunnyband', 'games', 5), R('hat:chef', 'games', 10), R('hat:flowercrown', 'days', 5),
  R('hat:santa', 'days', 10), R('hat:pirate', 'top3', 5), R('hat:wizard', 'wins', 3), R('hat:tiara', 'wins', 5),
  R('hat:helmet', 'streak', 10), R('hat:grad', 'correct', 100),
  R('face:sunglasses', 'top3', 3), R('face:mustache', 'games', 8), R('face:heartglasses', 'games', 15),
  R('face:starglasses', 'streak', 7), R('face:monocle', 'correct', 200),
  R('outfit:necktie', 'days', 3), R('outfit:overalls', 'games', 6), R('outfit:collar', 'correct', 50),
  R('outfit:cape', 'wins', 2), R('outfit:hanbok', 'days', 15),
  R('hand:mic', 'top3', 1), R('hand:magnifier', 'correct', 30), R('hand:icecream', 'streak', 5), R('hand:trophy', 'wins', 1),
  R('fx:sparkle', 'top3', 2), R('fx:hearts', 'games', 20), R('fx:flame', 'streak', 12), R('fx:rainbow', 'wins', 10),
  R('eyes:wink', 'games', 2), R('eyes:dot', 'correct', 20), R('eyes:sparkle', 'days', 4), R('eyes:heart', 'top3', 2),
  R('eyes:star', 'wins', 2), R('eyes:dizzy', 'games', 12),
  R('mouth:tongue', 'games', 4), R('mouth:open', 'correct', 40), R('mouth:smirk', 'top3', 4), R('mouth:whistle', 'days', 6),
  R('mouth:fang', 'streak', 6),
  R('pattern:belly', 'games', 3), R('pattern:stripes', 'correct', 80), R('pattern:spots', 'days', 8), R('pattern:gradient', 'top3', 6),
  R('pattern:shiny', 'wins', 12),
  R('back:crossbag', 'games', 7), R('back:guitar', 'days', 7), R('back:angel', 'wins', 4), R('back:bat', 'streak', 9),
  R('back:rocket', 'top3', 10), R('back:shell', 'correct', 250),
  R('shoes:boots', 'games', 5), R('shoes:skates', 'streak', 8), R('shoes:flippers', 'days', 12), R('shoes:glow', 'wins', 6),
  R('pet:slime', 'games', 6), R('pet:ghost', 'days', 9), R('pet:cloud', 'correct', 120), R('pet:fish', 'top3', 7),
  R('pet:drone', 'wins', 8),
  R('plate:neon', 'games', 9), R('plate:sakura', 'days', 10), R('plate:pixel', 'correct', 150), R('plate:space', 'top3', 9),
  R('plate:graffiti', 'streak', 11), R('plate:gold', 'wins', 9),
  R('title:wordhunter', 'correct', 150), R('title:comeback', 'top3', 8), R('title:attend', 'days', 20), R('title:streak', 'streak', 15),
  R('title:speller', 'correct', 300), R('title:champion', 'wins', 7), R('title:mvp', 'wins', 15),
  R('dance:spin', 'games', 4), R('dance:hearts', 'top3', 3), R('dance:groove', 'days', 5), R('dance:flip', 'wins', 3),
];
export const ruleLabel = (r) => `${STATS[r.stat] || r.stat} ${r.n}${r.stat === 'days' ? '일' : r.stat === 'correct' ? '개' : '번'}`;

/** 규칙 목록 정리 (선생님이 보낸 값 검증용) */
export function cleanRules(rules) {
  const out = [], seen = new Set();
  for (const r of Array.isArray(rules) ? rules : []) {
    if (!r || !isItem(r.item) || !STATS[r.stat] || seen.has(r.item)) continue;
    const n = Math.max(1, Math.min(9999, Math.floor(Number(r.n) || 1)));
    seen.add(r.item); out.push({ item: r.item, stat: r.stat, n });
  }
  return out;
}
export const cleanFree = (free) => [...new Set((Array.isArray(free) ? free : []).filter(isItem))];

/** 무료 + 규칙 충족 → Set('slot:id') */
export function unlockedFrom(stats = {}, rules = DEFAULT_RULES, free = FREE_ITEMS) {
  const set = new Set(free);
  for (const r of rules) if ((Number(stats[r.stat]) || 0) >= r.n) set.add(r.item);
  return set;
}

const LEGACY = { beanie: ['hat', 'beanie'], cap: ['hat', 'cap'], glasses: ['face', 'glasses'] };
/** 캐릭터 스펙을 v2 로 정리. color 는 숫자(0..9) 또는 '#hex' 를 그대로 둔다. unlocked(Set) 를 주면 잠긴 아이템은 'none'. */
export function normAvatar(a, unlocked = null) {
  a = a && typeof a === 'object' ? a : {};
  const o = { animal: ANIMAL_IDS.includes(a.animal) ? a.animal : 'bear' };
  if (typeof a.color === 'number' && a.color >= 0 && a.color <= 9) o.color = Math.floor(a.color);
  else if (typeof a.color === 'string' && /^#[0-9a-f]{6}$/i.test(a.color)) o.color = a.color.toLowerCase();
  else o.color = 0;
  for (const k of SLOTS) o[k] = IDS[k].has(a[k]) ? a[k] : 'none';
  if (a.acc && LEGACY[a.acc]) { const [s, id] = LEGACY[a.acc]; if (o[s] === 'none') o[s] = id; }
  if (unlocked) for (const k of SLOTS) if (o[k] !== 'none' && !unlocked.has(`${k}:${o[k]}`)) o[k] = 'none';
  o.vestColor = typeof a.vestColor === 'string' && /^#[0-9a-f]{6}$/i.test(a.vestColor) ? a.vestColor.toLowerCase() : VEST_COLORS[0];
  const n = Number.parseInt(a.vestNum, 10);
  o.vestNum = Number.isFinite(n) && n >= 0 && n <= 99 ? n : 7;
  return o;
}
