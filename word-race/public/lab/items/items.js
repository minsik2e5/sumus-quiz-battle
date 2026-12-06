// lab 전용 얇은 연결: 아이템 3D 는 /shared/items.js 로 옮겼다 (clay.js 의 buildAvatar 가 v2 아이템을 직접 붙인다).
// 예전 시트(index.html)가 쓰던 이름만 남겨 둔다.
import { buildAvatar } from '/shared/clay.js';
import { ITEM_SLOTS, VEST_COLORS } from '/shared/catalog.js';

export { ITEM_SLOTS, VEST_COLORS };
export function buildItemAvatar(T, spec = {}, opts = {}) {
  return buildAvatar(T, Object.assign({ animal: spec.animal, color: spec.color, acc: spec.acc }, spec.items || {}), opts);
}
export function itemName(slot, id) { const it = (ITEM_SLOTS[slot] || []).find(i => i.id === id); return it ? it.name : id; }
