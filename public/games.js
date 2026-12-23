// SUMUS ISLAND 게임 목록 (선생님 화면·홈 화면 공용) — 새 게임은 여기에 한 줄 추가
// id: 서버 KINDS 이름, host: 선생님 화면 주소, phone: 학생 화면 주소, key: sessionStorage 호스트 열쇠, cfg: localStorage 설정 키
window.SUMUS_GAMES = (() => {
  const L = [
    { id: 'quiz', no: 1, label: '퀴즈쇼', emoji: '❓', host: '/host', phone: '/play', key: 'sumus-island-quiz:v1:host', ev: 'phase', busy: ['question', 'reveal'] },
    { id: 'mg', no: 2, label: '무궁화', emoji: '🌸', host: '/mg', phone: '/m', key: 'sumus-mg:host', ev: 'mg:phase', busy: ['ready', 'play'] },
    { id: 'jr', no: 3, label: '줄넘기', emoji: '🪢', host: '/jr', phone: '/j', key: 'sumus-jr:host', ev: 'jr:phase', busy: ['ready', 'play'] },
    { id: 'bk', no: 4, label: '바나나킥', emoji: '⚽', host: '/bk', phone: '/b', key: 'sumus-bk:host', ev: 'bk:phase', busy: ['ready', 'play'] },
    { id: 'tw', no: 5, label: '줄다리기', emoji: '💪', host: '/tw', phone: '/tp', key: 'sumus-tw:host', ev: 'tw:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-tw:cfg', title: '줄다리기', defaults: { mode: 'beat', time: 50 },
      set: [{ k: 'mode', label: '방식', opts: [['beat', '영차 모드'], ['quiz', '영어 모드']] }, { k: 'time', label: '한 판', opts: [[40, '40초'], [50, '50초'], [60, '60초']] }],
      hint: (c) => c.mode === 'quiz' ? '폰에 퀴즈쇼 문제가 떠요. 맞히면 우리 팀이 당겨요. 빨강 vs 파랑, 3판 2선승.' : '화면의 “영~차!” 박자에 맞춰 탭! 막 누르면 손해. 빨강 vs 파랑, 3판 2선승.' },
    { id: 'nc', no: 6, label: '눈치게임', emoji: '👀', host: '/nc', phone: '/np', key: 'sumus-nc:host', ev: 'nc:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-nc:cfg', title: '눈치게임', defaults: { mode: 'out', win: 450, time: 15 },
      set: [{ k: 'mode', label: '방식', opts: [['out', '탈락전'], ['life', '하트 3개']] }, { k: 'win', label: '동시 판정', opts: [[300, '0.3초'], [450, '0.45초'], [600, '0.6초']] }, { k: 'time', label: '한 판', opts: [[10, '10초'], [15, '15초'], [20, '20초']] }],
      hint: (c) => (c.mode === 'life' ? '하트 3개, 최대 8판. ' : '한 번 걸리면 탈락, 1명 남을 때까지. ') + '1부터 차례로 눈치껏! 동시에 누르거나 마지막까지 안 누르면 아웃.' },
  ];
  L.byId = (id) => L.find(g => g.id === id);
  L.cur = () => { const p = location.pathname.replace(/\/+$/, '') || '/'; return L.find(g => g.host === p) || L[0]; };
  return L;
})();
