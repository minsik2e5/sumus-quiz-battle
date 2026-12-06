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
};
export const SLOTS = Object.keys(ITEM_SLOTS);
export const SLOT_NAMES = { hat: '모자', face: '얼굴', outfit: '옷', hand: '손', fx: '효과' };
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
