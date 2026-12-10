// haptic.js — 폰 진동. 안드로이드는 navigator.vibrate 를 쓰고, 아이폰 사파리는 지원이 없어서 조용히 아무것도 하지 않는다 (오류 없음).
//   haptic('correct')  haptic('streak', 연속수)  haptic('tick')  …  이름은 아래 PATTERNS.
//   setVibe(true/false) 로 켜고 끔 (localStorage wr.vib, 기본 켜짐). 사용 가능 여부는 canVibe().
const KEY = 'wr.vib';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장 불가 */ } };

let on = lsGet(KEY) !== '0';
let busyUntil = 0;   // 긴 진동이 울리는 중이면 아주 짧은 톡/똑이 끊지 않게

export const canVibe = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export const vibeOn = () => on;
export function setVibe(b) { on = !!b; lsSet(KEY, on ? '1' : '0'); if (!on) raw(0); }

// 올라가는 진동: n 번 (최대 5) 점점 길게
const rising = (n) => { const out = []; for (let i = 0; i < Math.min(5, Math.max(2, n)); i++) { if (i) out.push(28); out.push(8 + i * 5); } return out; };

const PATTERNS = {
  tap: 7,                                   // 버튼을 톡
  select: 12,                               // 보기를 골랐다
  tick: 6,                                  // 카운트다운 · 남은 시간 똑
  go: [18, 40, 60],                         // 출발!
  join: [15, 40, 15],                       // 입장
  correct: [14, 45, 14],                    // 짧은 두 번
  wrong: 60,                                // 부드럽고 긴 한 번
  streak: null,                             // rising(n)
  boost: [10, 25, 14, 25, 18, 25, 30, 25, 50],
  rankup: [10, 30, 22],
  item: [10, 30, 10],
  finalLap: [30, 45, 30, 45, 70],
  bossHit: [40, 30, 70],
  bossKo: [40, 50, 40, 50, 40, 50, 140],
  bell: [20, 40, 20, 40, 20, 40, 90],       // 골든벨 땡땡
  out: [90, 70, 50],                        // 탈락 (살살)
  lost: [60, 60, 40],                       // 목숨 하나 잃음
  win: [20, 40, 20, 40, 20, 40, 20, 40, 160],
  lose: [50, 90, 30],
};
const LOW = new Set(['tap', 'select', 'tick']);

function raw(p) { if (!canVibe()) return false; try { navigator.vibrate(p); return true; } catch { return false; } }

// 숫자나 배열을 그대로 (예전 vibrate(p) 호출용). 켜져 있을 때만.
export function buzz(p) {
  if (!on || !p) return;
  const total = Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p;
  busyUntil = Date.now() + total;
  raw(p);
}
export function haptic(name, n) {
  if (!on || !canVibe()) return;
  const p = name === 'streak' ? rising(n || 2) : PATTERNS[name];
  if (!p) return;
  if (LOW.has(name) && Date.now() < busyUntil) return;
  buzz(p);
}
