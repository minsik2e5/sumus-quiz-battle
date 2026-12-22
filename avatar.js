// 학생 캐릭터(말랑 동물) 스펙 정리 — 화면에서 보낸 값을 그대로 믿지 않고 모양만 확인해서 저장한다.
// 스펙 v2: { animal, color: 0..9 | '#hex', hat, face, outfit, hand, fx, eyes, mouth, pattern, back, shoes, pet, vestColor, vestNum }
// (아이템 id 가 실제로 있는지는 그리는 쪽 /clay/catalog.js normAvatar 가 확인한다)
const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
const SLOTS = ['hat', 'face', 'outfit', 'hand', 'fx', 'eyes', 'mouth', 'pattern', 'back', 'shoes', 'pet'];
const HEX = /^#[0-9a-f]{6}$/i, ID = /^[a-z0-9_-]{1,24}$/i;

function cleanAv(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !ANIMALS.includes(a.animal)) return null;
  const o = { animal: a.animal };
  if (Number.isInteger(a.color) && a.color >= 0 && a.color <= 9) o.color = a.color;
  else if (typeof a.color === 'string' && HEX.test(a.color)) o.color = a.color.toLowerCase();
  else o.color = 0;
  for (const k of SLOTS) if (typeof a[k] === 'string' && ID.test(a[k]) && a[k] !== 'none') o[k] = a[k];
  if (o.outfit === 'vest') {
    if (typeof a.vestColor === 'string' && HEX.test(a.vestColor)) o.vestColor = a.vestColor.toLowerCase();
    const n = Number.parseInt(a.vestNum, 10); if (Number.isFinite(n) && n >= 0 && n <= 99) o.vestNum = n;
  }
  return o;
}
function randomAv() { return { animal: ANIMALS[Math.floor(Math.random() * ANIMALS.length)], color: Math.floor(Math.random() * 10) }; }

module.exports = { cleanAv, randomAv, ANIMALS };
