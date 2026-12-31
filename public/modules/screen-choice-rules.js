// V13.272 화면 고르기 규칙(화면 · 서버가 같이 쓴다). 학생이 "원래 · A · B" 중에 고르고 2주 동안 반응을 본다.
// 저장은 학생 프로필 한 칸: screens = { play: { v, at, n, f, mood } } — 쌓이는 목록 없음(화면 하나에 약 0.06KB).
//   v: 'o'(원래) · 'a' · 'b' · ''(물었는데 "나중에"), at: 그 안을 고른 때, n: 바꾼 횟수, f: 바로 전에 쓰던 안, mood: 고른 지 3일 뒤 한 번 답한 것
export const SCREEN_KEYS = ['play', 'study'];
export const SCREEN_VIEWS = ['o', 'a', 'b'];
export const SCREEN_MOODS = { good: '좋아요', ok: '보통', bad: '별로' };
export const MOOD_AFTER_MS = 3 * 86400000;
export const CHANGES_MAX = 99;
const DIVISIONS = ['elementary', 'middle', 'high'];

export const screenOf = (profile, key) => profile?.screens?.[key] || null;
export const pickedView = entry => SCREEN_VIEWS.includes(entry?.v) ? entry.v : null;       // 아직 안 골랐으면 null
export const askedBefore = entry => !!entry;                                               // "나중에"도 다시 묻지 않는다
export const moodDue = (entry, now) => !!pickedView(entry) && !entry.mood && now - Number(entry.at || 0) >= MOOD_AFTER_MS;

// 고르기 · 나중에('') → 새 칸. 바뀐 것이 없으면 받은 칸 그대로.
export function nextChoice(entry, view, now) {
  const cur = pickedView(entry);
  if (!SCREEN_VIEWS.includes(view)) return entry || { v: '', at: now, n: 0 };   // 나중에: 이미 고른 것은 건드리지 않는다
  if (cur === view) return entry;
  if (!cur) return { v: view, at: now, n: 0 };
  return { v: view, at: now, n: Math.min(CHANGES_MAX, Number(entry.n || 0) + 1), f: cur };   // 바꾸면 느낌도 새 안으로 다시 한 번
}

// 선생님 화면 숫자: 부(초등 · 중등 · 고등)마다 지금 쓰는 수 · 떠난 수 · 느낌, 바꾼 학생 수, 아직 안 고른 수(원래를 고른 것과 섞지 않는다).
export function screenStats(profiles) {
  const empty = () => ({ total: 0, none: 0, later: 0, changed: 0, views: Object.fromEntries(SCREEN_VIEWS.map(v => [v, { now: 0, left: 0, good: 0, ok: 0, bad: 0 }])) });
  const out = Object.fromEntries(SCREEN_KEYS.map(k => [k, Object.fromEntries(DIVISIONS.map(d => [d, empty()]))]));
  for (const p of profiles) for (const key of SCREEN_KEYS) {
    const s = out[key][DIVISIONS.includes(p.division) ? p.division : 'high'], e = screenOf(p, key), v = pickedView(e);
    s.total++;
    if (!v) { s.none++; if (e) s.later++; continue; }
    s.views[v].now++;
    if (e.n > 0) s.changed++;
    if (SCREEN_VIEWS.includes(e.f) && e.f !== v) s.views[e.f].left++;
    if (SCREEN_MOODS[e.mood]) s.views[v][e.mood]++;
  }
  return out;
}
