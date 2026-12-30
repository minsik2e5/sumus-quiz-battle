// 아파트 겉모습. apt(동 이름, 지도 자료) → 겉모습 표 한 줄
import { apt as old } from '../../../sian/zombie/town/real.js';
export const look = [];
export const apt = (name, b) => { const q = old(name); return q && b.f && q.n !== b.f && b.f <= 20 ? { ...q, n: b.f } : q; };
