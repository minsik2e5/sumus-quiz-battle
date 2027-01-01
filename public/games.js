// SUMUS ISLAND 게임 목록 (선생님 화면·홈 화면 공용) — 새 게임은 여기에 한 줄 추가
// id: 서버 KINDS 이름, host: 선생님 화면 주소, phone: 학생 화면 주소, key: sessionStorage 호스트 열쇠, cfg: localStorage 설정 키
window.SUMUS_GAMES = (() => {
  const L = [
    { id: 'quiz', no: 1, label: '퀴즈쇼', emoji: '❓', host: '/host', phone: '/play', key: 'sumus-island-quiz:v1:host', ev: 'phase', busy: ['question', 'reveal'], title: '퀴즈쇼 서바이벌', intro: '문제를 보고 정답 구역으로 달려가요! 틀리면 바다로 풍덩.' },
    { id: 'mg', no: 2, label: '무궁화', emoji: '🌸', host: '/mg', phone: '/m', key: 'sumus-mg:host', ev: 'mg:phase', busy: ['ready', 'play'], title: '무궁화 꽃이 피었습니다', intro: '문어 술래가 돌아보면 멈춰! 움직이다 걸리면 탈락, 결승선까지 달려요.' },
    { id: 'jr', no: 3, label: '줄넘기', emoji: '🪢', host: '/jr', phone: '/j', key: 'sumus-jr:host', ev: 'jr:phase', busy: ['ready', 'play'], title: '단체 줄넘기', intro: '줄이 발밑에 올 때 탭해서 점프! 다 같이 몇 개까지 넘을 수 있을까요?' },
    { id: 'bk', no: 4, label: '바나나킥', emoji: '⚽', host: '/bk', phone: '/b', key: 'sumus-bk:host', ev: 'bk:phase', busy: ['ready', 'play'], title: '바나나킥', intro: '날아오는 공을 골키퍼가 되어 막아요! 휘어지는 바나나킥을 조심.' },
    { id: 'tw', no: 5, label: '줄다리기', emoji: '💪', host: '/tw', phone: '/tp', key: 'sumus-tw:host', ev: 'tw:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-tw:cfg', title: '줄다리기', defaults: { mode: 'beat', time: 50 },
      set: [{ k: 'mode', label: '방식', opts: [['beat', '영차 모드'], ['quiz', '영어 모드']] }, { k: 'time', label: '한 판', opts: [[40, '40초'], [50, '50초'], [60, '60초']] }],
      hint: (c) => c.mode === 'quiz' ? '폰에 퀴즈쇼 문제가 떠요. 맞히면 우리 팀이 당겨요. 빨강 vs 파랑, 3판 2선승.' : '화면의 “영~차!” 박자에 맞춰 탭! 막 누르면 손해. 빨강 vs 파랑, 3판 2선승.' },
    { id: 'nc', no: 6, label: '눈치게임', emoji: '👀', host: '/nc', phone: '/np', key: 'sumus-nc:host', ev: 'nc:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-nc:cfg', title: '눈치게임', defaults: { mode: 'out', win: 450, time: 15 },
      set: [{ k: 'mode', label: '방식', opts: [['out', '탈락전'], ['life', '하트 3개']] }, { k: 'win', label: '동시 판정', opts: [[300, '0.3초'], [450, '0.45초'], [600, '0.6초']] }, { k: 'time', label: '한 판', opts: [[10, '10초'], [15, '15초'], [20, '20초']] }],
      hint: (c) => (c.mode === 'life' ? '하트 3개, 최대 8판. ' : '한 번 걸리면 탈락, 1명 남을 때까지. ') + '1부터 차례로 눈치껏! 동시에 누르거나 마지막까지 안 누르면 아웃.' },
    { id: 'ch', no: 7, label: '의자 뺏기', emoji: '🐚', host: '/ch', phone: '/cp', key: 'sumus-ch:host', ev: 'ch:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-ch:cfg', title: '의자 뺏기', defaults: { cut: 'auto', early: 'slow', fake: 'on' },
      set: [{ k: 'cut', label: '못 앉는 사람', opts: [['auto', '여럿 (25%)'], ['one', '한 명씩']] }, { k: 'early', label: '먼저 누르면', opts: [['slow', '1초 늦게'], ['out', '바로 탈락']] }, { k: 'fake', label: '가짜 멈춤', opts: [['on', '있음'], ['off', '없음']] }],
      hint: (c) => `음악이 멈추면 폰의 조개 의자를 탭! 의자는 사람보다 ${c.cut === 'one' ? '하나' : '25%'} 적어요. 음악 중에 누르면 ${c.early === 'out' ? '탈락' : '1초 늦게 앉아요'}.` },
    { id: 'rx', no: 8, label: '반응속도', emoji: '⚡', host: '/rx', phone: '/rp', key: 'sumus-rx:host', ev: 'rx:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-rx:cfg', title: '반응속도 결투', defaults: { fake: 'on' },
      set: [{ k: 'fake', label: '가짜 신호', opts: [['on', '있음 (2판부터)'], ['off', '없음']] }],
      hint: (c) => `⚡ 신호가 뜨면 가장 빨리 탭! 신호 전에 누르면 탈락${c.fake === 'off' ? '' : ', 🐟 가짜 신호도 조심'}. 판마다 느린 30%가 빠지고 2명이 남으면 1:1 결승.` },
    { id: 'ld', no: 9, label: '땅따먹기', emoji: '🏝', host: '/ld', phone: '/lp', key: 'sumus-ld:host', ev: 'ld:phase', busy: ['ready', 'play'],
      cfg: 'sumus-ld:cfg', title: '섬 땅따먹기', defaults: { teams: 2, time: 90 },
      set: [{ k: 'teams', label: '팀 수', opts: [[2, '2팀'], [3, '3팀'], [4, '4팀']] }, { k: 'time', label: '시간', opts: [[30, '30초'], [60, '1분'], [90, '1분 30초'], [120, '2분']] }],
      hint: (c) => `${c.teams}팀으로 나뉘어 섬을 칠해요. 우리 땅 옆 칸만 칠할 수 있고, 상대 칸은 여러 번 눌러야 뺏어요. 시간이 끝났을 때 땅이 넓은 팀 승리.` },
    { id: 'dr', no: 10, label: '그림 맞히기', emoji: '🎨', host: '/dr', phone: '/dp', key: 'sumus-dr:host', ev: 'dr:phase', busy: ['ready', 'play'],
      cfg: 'sumus-dr:cfg', title: '그림 맞히기', defaults: { lang: 'mix', src: 'base', turns: 5, time: 80 },
      set: [{ k: 'lang', label: '단어', opts: [['ko', '한국어'], ['en', '영어'], ['mix', '섞어서']] }, { k: 'turns', label: '그리는 차례', opts: [[3, '3번'], [5, '5번'], [8, '8번'], [12, '12번']] }, { k: 'time', label: '그리는 시간', opts: [[45, '45초'], [60, '60초'], [80, '80초'], [100, '100초']] }],
      hint: (c) => `한 명이 폰으로 그리면 큰 화면에 실시간으로 나와요. 나머지는 폰으로 정답 입력! 빨리 맞힐수록 점수가 높고, 그린 사람도 점수를 받아요. (${c.turns}번 그리기)` },
    // fresh: 홈 타일에 「새 게임」 딱지
    { id: 'zt', no: 11, fresh: true, label: '좀비 동네', emoji: '🚌', host: '/zt', phone: '/ztp', key: 'sumus-zt:host', ev: 'zt:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-zt:cfg', title: '좀비 동네', defaults: { rounds: 2, time: 180 },
      set: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[150, '2분 30초'], [180, '3분'], [210, '3분 30초']] }],
      hint: () => '폰으로 3D 선부동을 걸어 다녀요. 정전된 동네의 스위치를 모두 켜면 막차가 오고, 타면 탈출! 좀비에게 닿으면 나도 좀비.' },
    { id: 'cr', no: 12, fresh: true, label: '경찰과 도둑', emoji: '🚓', host: '/cr', phone: '/crp', key: 'sumus-cr:host', ev: 'cr:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-cr:cfg', title: '경찰과 도둑', defaults: { rounds: 3, time: 180 },
      set: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[150, '2분 30초'], [180, '3분'], [210, '3분 30초']] }],
      hint: () => '폰으로 3D 선부동을 걸어 다녀요. 도둑은 보석을 아지트로 나르고, 경찰은 잡아서 시계탑 감옥에! 남은 도둑이 문을 열면 친구가 풀려나요.' },
    // beta: 시험판. 홈의 그림 타일 대신 머리 줄의 작은 「맛보기」 버튼으로 고름
    { id: 'zb', no: 13, beta: true, label: '좀비 섬', emoji: '🧟', host: '/zb', phone: '/zp', key: 'sumus-zb:host', ev: 'zb:phase', busy: ['ready', 'play', 'break'],
      cfg: 'sumus-zb:cfg', title: '좀비 섬 (맛보기)', defaults: { rounds: 3, time: 75 },
      set: [{ k: 'rounds', label: '판 수', opts: [[1, '1판'], [2, '2판'], [3, '3판']] }, { k: 'time', label: '한 판', opts: [[60, '1분'], [75, '1분 15초'], [90, '1분 30초']] }],
      hint: () => '처음 10초는 누가 좀비인지 그 사람 폰에만 보여요. 사람은 등불 5개를 켜고 배를 타면 탈출, 좀비에게 닿으면 나도 좀비!' },
  ];
  L.byId = (id) => L.find(g => g.id === id);
  L.cur = () => { const p = location.pathname.replace(/\/+$/, '') || '/'; return L.find(g => g.host === p) || L[0]; };
  return L;
})();
