// 말랑 워드 레이스 — 서버/빔/폰 공통 상수 (CONTRACT §5). 빌드 없는 ES module.

export const SCORE = { base: 500, speed: 500, streakBonus: 100, streakFrom: 3 };
// 정답 = base + speed*(남은시간/제한시간), 3연속부터 +streakBonus. 오답 0점(감점 없음).

export const ITEMS = {
  first:  { icon: '💡', name: '첫 글자', start: 2 },   // 정답 첫 글자: "받 ○ ○ ○ ○" / "a _ _ _ _ _"
  pic:    { icon: '🖼️', name: '그림 힌트', start: 2 },  // 그 단어의 pic 이모지 크게
  double: { icon: '✨', name: '더블', start: 1 },        // 이번 문제 점수 ×2 (틀리면 0점)
};
export const ITEM_KEYS = ['first', 'pic', 'double'];
export const ITEM_MAX = 3;             // 충전 시 종류별 최대 개수
export const ITEM_PER_QUESTION = 1;    // 한 문제에 아이템 1개 (팀전: 팀당 1개)
export const RECHARGE_STREAK = 3;      // 3연속 정답마다 랜덤 아이템 +1 (종류별 최대 3)

export const DEFAULT_TIME = { mc: 15, type: 25, trivia: 15 };
export const TEAM_COLORS = ['#ff5c6c', '#3d8bff', '#2fbf71', '#ffb800'];
export const TEAM_NAMES = ['빨강팀', '파랑팀', '초록팀', '노랑팀'];
export const CHOICE_COLORS = ['#ff5d7d', '#3d9bff', '#ffb21e', '#22c27a'];
export const CHOICE_SHAPES = ['●', '▲', '■', '★'];

// ── 추가 상수 (계약서 확장, 서버가 실제로 쓰는 값) ──
export const PHASES = ['lobby', 'countdown', 'question', 'reveal', 'board', 'final'];
export const KINDS = ['mc_en_ko', 'mc_ko_en', 'type_ko', 'type_en'];
export const MC_KINDS = ['mc_en_ko', 'mc_ko_en', 'trivia'];
export const TYPE_KINDS = ['type_ko', 'type_en'];
export const COUNTDOWN_MS = 3000;      // start → 첫 문제
export const AUTO_NEXT_MS = 6000;      // auto 모드: 정답공개/중간순위 후 자동 다음
export const AUTO_SEC = { min: 3, max: 15, def: 6 };   // config.autoSec (자동 다음까지 초)
export const FINAL_BOOST = 2;          // config.finalBoost: 마지막 문제 점수 ×2
export const CHEER_KINDS = ['heart', 'clap', 'fire', 'laugh'];   // 폰 → 빔 응원
export const CHEER_PHASES = ['lobby', 'reveal', 'board', 'final'];
export const CHEER_GAP_MS = 1000;      // 한 사람 응원 간격 (넘치면 조용히 버림)
export const ANSWER_GRACE_MS = 500;    // 마감 직후 도착한 답(네트워크 지연) 허용
export const NAME_MAX = 8;
export const TEXT_MAX = 40;            // 입력 답 최대 글자
export const PING_MS = 10000;

// WebSocket close 코드 — 이 코드들로 닫히면 net.js 는 자동 재연결하지 않는다
export const CLOSE = {
  SLEEP: 4000,      // 오래 활동 없음 → 방 잠자기 (누르면 다시 연결)
  BAD_KEY: 4001,    // 빔 열쇠 틀림
  REPLACED: 4002,   // 같은 빔/학생이 다른 탭에서 다시 접속
  KICKED: 4003,     // 선생님이 내보냄
  NO_ROOM: 4004,    // 방 없음/정리됨
};
