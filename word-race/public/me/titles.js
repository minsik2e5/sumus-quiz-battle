// 내 카드 칭호 — 서버가 이미 주는 기록(/api/student/avatar-state 의 stats + /api/student/me 의 points)만으로 폰에서 계산한다.
// 서버 표·저장 없음. 순수 함수라서 node 테스트에서도 그대로 불러 쓴다.
//   stats = { games, wins, top3, streak, days, correct } (+ points)
//   evalTitles(stats) → { earned, main, second, next, all, tier }
//     earned: 얻은 칭호(높은 것부터) · main: 대표 칭호 · second: 보조 칭호(대표와 다른 종류 우선) · next: 다음 칭호 힌트 · tier: 틀 등급 0~4

// 색 (sticker.css 토큰과 같은 값: c 진한 면 / d 입체 아랫면 · 글자 / t 옅은 바탕)
export const TONES = {
  mint: { c: '#22C39C', d: '#12A07E', t: '#DDF7EF' },
  blue: { c: '#4FA3FF', d: '#2F7FDB', t: '#E3F0FF' },
  yellow: { c: '#FFC23C', d: '#E5A00F', t: '#FFF3D1' },
  pink: { c: '#FF6FA0', d: '#E0507F', t: '#FFE6EF' },
  orange: { c: '#FF7A45', d: '#E0562A', t: '#FFE9DE' },
  purple: { c: '#A98BFF', d: '#8667E6', t: '#F0EBFF' },
  gold: { c: '#F2A516', d: '#B57A00', t: '#FFF2D6' },
  red: { c: '#FF6286', d: '#E0416A', t: '#FFE3EA' },
};

// 낮은 것 → 높은 것 순서. 대표 칭호 = 얻은 것 중 가장 높은 것. tier = 틀(프레임) 등급
//   1 새싹 틀 · 2 반짝 틀 · 3 황금 틀 · 4 무지개 홀로 틀
export const TITLES = [
  { id: 'first', name: '첫 걸음', stat: 'games', n: 1, tone: 'mint', tier: 1, desc: '첫 게임에 참가했어요' },
  { id: 'steady', name: '꾸준한 친구', stat: 'days', n: 5, tone: 'blue', tier: 1, desc: '5일 출석했어요' },
  { id: 'rich', name: '정답 부자', stat: 'correct', n: 100, tone: 'yellow', tier: 2, desc: '정답을 100개 맞혔어요' },
  { id: 'pts', name: '포인트 부자', stat: 'points', n: 300, tone: 'gold', tier: 2, desc: '포인트를 300P 모았어요' },
  { id: 'podium', name: '시상대 단골', stat: 'top3', n: 5, tone: 'pink', tier: 2, desc: '3등 안에 5번 들었어요' },
  { id: 'streak10', name: '연속 정답왕', stat: 'streak', n: 10, tone: 'orange', tier: 2, desc: '연속으로 10개 맞혔어요' },
  { id: 'wins3', name: '1등 단골', stat: 'wins', n: 3, tone: 'gold', tier: 3, desc: '1등을 3번 했어요' },
  { id: 'doctor', name: '단어 박사', stat: 'correct', n: 300, tone: 'purple', tier: 3, desc: '정답을 300개 맞혔어요' },
  { id: 'captain', name: '출석 대장', stat: 'days', n: 15, tone: 'mint', tier: 3, desc: '15일 출석했어요' },
  { id: 'flame', name: '불꽃 정답러', stat: 'streak', n: 20, tone: 'red', tier: 4, desc: '연속으로 20개 맞혔어요' },
  { id: 'champ', name: '말랑 챔피언', stat: 'wins', n: 10, tone: 'pink', tier: 4, desc: '1등을 10번 했어요' },
];

// "N 더" 말투 (모자란 만큼)
const LEFT = {
  games: (n) => `게임 ${n}판 더`,
  wins: (n) => `1등 ${n}번 더`,
  top3: (n) => `3등 안 ${n}번 더`,
  streak: (n) => `연속 정답 ${n}개 더`,
  days: (n) => `${n}일 더 출석`,
  correct: (n) => `정답 ${n}개 더`,
  points: (n) => `${n.toLocaleString('ko-KR')}P 더`,
};
const NUM = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/** 칭호 하나의 진행 상태 */
export function progressOf(t, stats) {
  const now = NUM(stats && stats[t.stat]);
  const left = Math.max(0, t.n - now);
  return { ...t, now: Math.min(now, t.n), left, p: Math.min(1, now / t.n), done: now >= t.n, leftText: LEFT[t.stat](left) };
}

export function evalTitles(stats) {
  const all = TITLES.map((t) => progressOf(t, stats));
  const earned = all.filter((t) => t.done).reverse();                       // 높은 것부터
  const main = earned[0] || null;
  // 보조 칭호: 대표와 기록 종류가 다른 것 중 가장 높은 것 (없으면 그다음 높은 것)
  const second = earned.slice(1).find((t) => t.stat !== main.stat) || earned[1] || null;
  // 다음 칭호: 못 얻은 것 중 가장 가까운 것 (진행률 높은 순, 같으면 남은 수가 적은 순, 그래도 같으면 낮은 칭호부터)
  const todo = all.filter((t) => !t.done);
  let next = null;
  for (const t of todo) if (!next || t.p > next.p + 1e-9 || (Math.abs(t.p - next.p) < 1e-9 && t.left / t.n < next.left / next.n)) next = t;
  return { all, earned, main, second: main ? second : null, next, tier: main ? main.tier : 0 };
}

/** 서버 기록이 아직 없을 때 쓰는 대체값: 최근 게임 목록에서 센다 (연속 정답은 알 수 없어 빠짐) */
export function statsFromGames(games) {
  const g = Array.isArray(games) ? games : [];
  const days = new Set(g.map((x) => { const d = new Date(x.at); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }));
  return {
    games: g.length,
    wins: g.filter((x) => x.rank === 1 && x.points > 0).length,
    top3: g.filter((x) => x.rank <= 3 && x.points > 0).length,
    streak: 0,
    days: days.size,
    correct: g.reduce((a, x) => a + (Number(x.correct) || 0), 0),
  };
}
