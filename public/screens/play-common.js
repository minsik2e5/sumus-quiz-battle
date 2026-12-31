// V13.272 놀이터 A · B 안이 같이 쓰는 것(표지 그림 · 게임마다 보일 숫자). A나 B를 고른 학생만 불러온다. 두 안을 모두 지울 때 함께 지운다.
import { num } from '../modules/ui.js';
import { matchTime } from '../modules/match-rules.js';
import { rodOf } from '../modules/reel-rules.js';
import { sudokuTime } from '../modules/sudoku-rules.js';
import { arcadeWords } from '../modules/arcade-games.js';
import { CLAW, clawOpen } from '../modules/claw-rules.js';

export const sum = rows => rows.reduce((n, [, x]) => n + x, 0);
export const img = key => `<img src="/assets/playground/${key}.webp" alt="" width="480" height="360" loading="lazy" decoding="async" draggable="false">`;
// 하루 코인 판을 다 써도 연습으로 계속할 수 있는 게임은 '끝'이 아니라 '코인 판 끝'(표지를 흐리게 하지 않는다).
export const coinPlays = left => left > 0 ? [`${num(left)}판`, ''] : ['코인 판 끝', ''];
export const plays = left => left > 0 ? [`${num(left)}판`, ''] : ['오늘 끝', 'done'];

// 게임마다: 이름, 표지 알약(오늘 남은 판 · 없으면 가진 것), 짧은 기록 줄, 오늘 할 것, 버튼
export function games(A) {
  const r = A.data.rewards || {}, m = r.match || {}, w = r.wall || {}, s = r.sudoku || {}, a = r.arena || {}, h = r.hunt || {}, c = r.claw || {}, t = r.timing || {}, k = r.runner || {}, f = r.reel || {};
  const ok = arcadeWords(A).ok, balls = Number(h.basic || 0) + Number(h.good || 0) + Number(h.gold || 0), d = s.daily || {};
  const pets = (A.data.stats?.pets || []).some(x => Number(x.form) >= 1), open = c.open ?? clawOpen();
  return [
    { key: 'reel', name: '낚시터', pill: [`미끼 ${num(f.bait || 0)}`, ''], stat: [['낚싯대', `${rodOf(f.rod).level}단계`], ['진주', num(f.pearls || 0)]], act: 'reel-open' },
    { key: 'match', name: '짝 맞추기', pill: coinPlays(m.left ?? 5), stat: [['내 최고', m.best ? matchTime(m.best) : '—']], act: 'arcade-match', off: !ok },
    { key: 'wall', name: '벽 통과', pill: coinPlays(w.left ?? 5), stat: [['최고 점수', w.best ? num(w.best) : '—']], act: 'wall-open', off: !ok },
    { key: 'sudoku', name: '스도쿠', pill: coinPlays(s.left ?? 3), stat: [['푼 판', num(s.games || 0)]], todo: d.done ? `오늘의 스도쿠 완료 ${sudokuTime(d.done.ms)}` : d.live ? '오늘의 스도쿠 푸는 중' : '오늘의 스도쿠 아직!', act: 'sudoku-open', go: d.live || s.free ? '이어서' : '' },
    { key: 'arena', name: '펫 아레나', pill: coinPlays(a.left ?? 5), stat: [['승리', num(a.wins || 0)], ['입장권', num(a.tickets || 0)]], todo: '연습 끝까지 · 출석하면 입장권', act: 'arena-open', off: !pets, go: pets ? '' : '펫 먼저' },
    { key: 'hunt', name: '몬스터 사냥', pill: [`공 ${num(balls)}`, ''], stat: [['별조각', num(h.stars || 0)], ['도감', `${num(h.kinds || 0)}/${num(h.all || 34)}`]], act: 'hunt-open' },
    { key: 'claw', name: '인형뽑기', pill: [`집게권 ${num(c.tickets || 0)}`, ''], stat: [['도감', `${num(c.kinds || 0)}/${num(c.all || 12)}`], ['오늘 코인', `${num(c.coin_today || 0)}/${num(c.coin_daily || CLAW.COIN_DAILY)}`]], act: 'claw-open', off: !open, go: open ? '' : '곧 열려요' },
    { key: 'timing', name: '10초 맞추기', pill: plays(t.left ?? 3), stat: [['내 최고', t.best == null ? '—' : `±${(t.best / 1000).toFixed(2)}`], ['연속 완벽', num(t.streak_best || 0)]], todo: t.daily ? `오늘의 챌린지 ${(t.daily.target / 1000).toFixed(2)}초${t.daily.left ? '' : ' 완료'}` : '', act: 'timing-open' },
    { key: 'runner', name: '펫 대행진', pill: [`코인 ${num(k.coin_today || 0)}/${num(k.coin_daily || 40)}`, ''], stat: [['별', num(k.total || 0)], ['스테이지', num(k.st || 0)]], todo: k.raid && k.daily ? [k.raid.claim ? `반 보스 보상 +${num(k.raid.claim)}` : '', k.daily.best ? '' : '오늘의 도전 아직!', `반 보스 ${k.raid.killed ? '격파!' : `HP ${100 - Math.min(100, k.raid.pct | 0)}%`}`].filter(Boolean).join(' · ') : '', act: 'runner-open' },
  ];
}
export function duels(A, o) {
  const r = A.data.rewards || {}, x = r.rps || {}, y = r.yabawi || {};
  return [
    { key: 'rps', pg: 'rps', name: '가위바위보', pill: plays(x.left ?? 5), stat: [['최고 연승', num(x.best || 0)], ['이긴 판', num(x.stats?.wins || 0)]], go: x.live ? '이어서' : '' },
    ...(o.yabawi ? [{ key: 'yabawi', pg: 'yabawi', name: '야바위', pill: plays(y.left ?? 5), stat: [['최고 연승', num(y.best || 0)], ['맞힌 판', num(y.stats?.wins || 0)]], go: y.live ? '이어서' : '' }] : []),
  ];
}
export const leftText = n => n ? `오늘 ${num(n)}판 남음` : '오늘 다 했어요';
