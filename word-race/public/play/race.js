// 카트 레이스 (폰): 작은 타원 트랙 · 카트 그림 · "지난번의 나" 고스트 기록
// 그림은 전부 SVG + CSS 애니메이션 (캔버스 루프 없음 — 오래된 아이폰도 가볍게)

// ------------------------------------------------------------------ 타원 트랙 (viewBox 300×150, 가운데 선 기준)
const R = 61, X0 = 75, X1 = 225, CY = 75, TOP = 14, BOT = 136;
const STRAIGHT = X1 - X0;
const ARC = Math.PI * R;
const PER = 2 * STRAIGHT + 2 * ARC;
const START = 199; // 출발·결승선 (아래 직선). 오른쪽으로 출발해서 시계 반대 방향으로 돈다

/** 한 바퀴 중 몇 % 왔는지(0~1) → 트랙 위 점 [x, y] */
export function trackPoint(frac) {
  let s = ((((Number(frac) || 0) % 1) + 1) % 1) * PER;
  const a = X1 - START;
  if (s < a) return [START + s, BOT];
  s -= a;
  if (s < ARC) { const th = Math.PI / 2 - s / R; return [X1 + R * Math.cos(th), CY + R * Math.sin(th)]; }
  s -= ARC;
  if (s < STRAIGHT) return [X1 - s, TOP];
  s -= STRAIGHT;
  if (s < ARC) { const th = -Math.PI / 2 - s / R; return [X0 + R * Math.cos(th), CY + R * Math.sin(th)]; }
  s -= ARC;
  return [X0 + s, BOT];
}
export const lapOf = (dist, lapLen) => Math.floor(Math.max(0, dist || 0) / Math.max(1, lapLen || 20)) + 1;

const dotSvg = (cls, dist, lapLen, r) => {
  const [x, y] = trackPoint((dist || 0) / Math.max(1, lapLen || 20));
  const ring = cls.startsWith('me') ? `<circle class="ring" r="${r + 11}"/>` : '';
  return `<g class="rd ${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${ring}<circle class="dt" r="${r}"/></g>`;
};

/** 미니맵 SVG. me/leader/ghost = 거리(m), null 이면 안 그림 */
export function miniMap({ lapLen, me, leader, ghost }) {
  let dots = '';
  if (ghost != null) dots += dotSvg('gh', ghost, lapLen, 14);
  if (leader != null && leader > (me || 0)) dots += dotSvg('ld', leader, lapLen, 15);
  dots += dotSvg('me' + (leader != null && (me || 0) >= leader && me > 0 ? ' top' : ''), me, lapLen, 19);
  return `<svg class="rmap" viewBox="0 0 300 150" aria-hidden="true">
<rect x="14" y="14" width="272" height="122" rx="61" fill="#F3FAEC" stroke="#D8CCE6" stroke-width="26"/>
<rect x="14" y="14" width="272" height="122" rx="61" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="10 10"/>
<g class="fin"><rect x="195" y="121" width="8" height="30" fill="#3A3046"/><rect x="195" y="121" width="4" height="7.5" fill="#fff"/><rect x="199" y="128.5" width="4" height="7.5" fill="#fff"/><rect x="195" y="136" width="4" height="7.5" fill="#fff"/><rect x="199" y="143.5" width="4" height="7.5" fill="#fff"/></g>
${dots}</svg>`;
}

// ------------------------------------------------------------------ 카트 (정면, 직접 그린 그림)
export function kartSvg(plate = '') {
  const p = String(plate).slice(0, 2);
  return `<svg class="kart-svg" viewBox="0 0 220 112" aria-hidden="true">
<ellipse cx="110" cy="104" rx="100" ry="8" fill="rgba(90,60,50,.16)"/>
<rect x="14" y="36" width="30" height="46" rx="11" fill="#3A3046"/><rect x="176" y="36" width="30" height="46" rx="11" fill="#3A3046"/>
<path d="M34 54 Q34 30 64 29 H156 Q186 30 186 54 V78 Q186 96 166 96 H54 Q34 96 34 78 Z" fill="#FF6FA0"/>
<path d="M34 70 Q34 96 54 96 H166 Q186 96 186 70 V78 Q186 96 166 96 H54 Q34 96 34 78 Z" fill="#E0507F"/>
<path d="M50 40 Q56 35 70 35 H150" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>
<circle cx="62" cy="62" r="10" fill="#FFF4B8" stroke="#fff" stroke-width="4"/><circle cx="158" cy="62" r="10" fill="#FFF4B8" stroke="#fff" stroke-width="4"/>
<rect x="88" y="50" width="44" height="28" rx="8" fill="#fff"/>
${p ? `<text x="110" y="72" text-anchor="middle" font-size="22" font-weight="900" fill="#3A3046">${p}</text>` : ''}
<rect x="58" y="86" width="104" height="14" rx="7" fill="#3A3046"/>
<rect x="2" y="60" width="34" height="46" rx="12" fill="#3A3046"/><rect x="10" y="72" width="18" height="22" rx="6" fill="#8E84A0"/>
<rect x="184" y="60" width="34" height="46" rx="12" fill="#3A3046"/><rect x="192" y="72" width="18" height="22" rx="6" fill="#8E84A0"/>
</svg>`;
}
/** 작은 옆모습 카트 아이콘 (카운트다운·최종 카드용) */
export const KART_MINI = `<svg class="kart-mini" viewBox="0 0 64 40" aria-hidden="true"><path d="M8 24 L14 14 H34 L40 20 H54 Q60 20 60 26 V28 H6 Z" fill="#FF6FA0"/><rect x="30" y="6" width="4" height="10" fill="#3A3046"/><path d="M34 6 L44 9 L34 12 Z" fill="#FFC23C"/><circle cx="16" cy="30" r="7" fill="#3A3046"/><circle cx="16" cy="30" r="3" fill="#C9BEDA"/><circle cx="48" cy="30" r="7" fill="#3A3046"/><circle cx="48" cy="30" r="3" fill="#C9BEDA"/></svg>`;
export const FLAG_SVG = '<svg class="rflag" viewBox="0 0 24 28" aria-hidden="true"><rect x="2" y="2" width="2.6" height="25" rx="1.3" fill="#3A3046"/><path d="M4.6 3h17v12h-17z" fill="#fff" stroke="#3A3046" stroke-width="1.4"/><path d="M4.6 3h4.25v4h-4.25zM13.1 3h4.25v4h-4.25zM8.85 7h4.25v4h-4.25zM17.35 7h4.25v4h-4.25zM4.6 11h4.25v4h-4.25zM13.1 11h4.25v4h-4.25z" fill="#3A3046"/></svg>';

// ------------------------------------------------------------------ 고스트 "지난번의 나" (이 폰의 localStorage 만, 서버에 없음)
// cur  = 지금 레이스: { code, who, t, lapLen, d: { qi: 누적거리 } }
// last = 지난 레이스 하나만: { code, who, date, lapLen, d, dist(최종), prev(그 전 레이스 최종 — 새로고침용) }
const K_CUR = 'wr.race.cur', K_LAST = 'wr.race.last';
function get(k) {
  try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' && v.d && typeof v.d === 'object' ? v : null; } catch { return null; }
}
function put(k, v) {
  try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 (사생활 모드 등) */ }
}
/** 새 레이스 시작 (카운트다운) */
export function ghostStart(code, who) { put(K_CUR, { code, who, t: Date.now(), d: {} }); }
/** 문제 결과마다: 이번 문제까지 누적 거리 */
export function ghostNote(code, who, qi, dist, lapLen) {
  if (!code || !(qi >= 0)) return;
  let c = get(K_CUR);
  // 다른 방·다른 사람이거나, 같은 방에서 새 판이 시작됐으면(1번 문제인데 뒤 기록이 있음) 새로
  if (!c || c.code !== code || c.who !== who || (qi === 0 && Object.keys(c.d).some((k) => +k > 0))) c = { code, who, t: Date.now(), d: {} };
  c.d[qi] = dist;
  if (lapLen) c.lapLen = lapLen;
  put(K_CUR, c);
}
/** 지난 레이스의 같은 문제 번호 거리 (없으면 null). qi < 0 = 출발선(0m) */
export function ghostAt(who, qi) {
  const l = get(K_LAST);
  if (!l || l.who !== who) return null;
  if (qi < 0) return 0;
  const v = l.d[qi];
  return typeof v === 'number' ? v : null;
}
/** 레이스 끝: 지금 레이스를 '지난 레이스'로 옮기고, 그 전 레이스 최종 거리를 돌려준다 (새로고침해도 같은 값) */
export function ghostFinish(code, who, dist, lapLen) {
  const c = get(K_CUR), l = get(K_LAST);
  if (c && c.code === code && c.who === who && Object.keys(c.d).length) {
    const prev = l && l.who === who && typeof l.dist === 'number' ? l.dist : null;
    put(K_LAST, { code, who, date: new Date().toISOString().slice(0, 10), lapLen: lapLen || c.lapLen || 0, d: c.d, dist, prev });
    put(K_CUR, null);
    return prev;
  }
  if (l && l.code === code && l.who === who && l.dist === dist) return typeof l.prev === 'number' ? l.prev : null;
  return null;
}
