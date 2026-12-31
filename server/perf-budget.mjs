// V13.212 렉 방지 예산(docs/performance-rules.md). 메인 상태 객체는 하나뿐이고 요청을 한 줄로 처리한다. 상태가 커지거나 요청마다
// 하는 일이 늘면 모든 학생이 함께 느려진다. 그래서 상태의 묶음(맨 위 키)마다 크기 예산을 두고, /api/health가 넘은 묶음을 알려 준다
// (state_budget). 새 묶음을 만들면 여기에 예산과 정리 방법을 적어야 검사(server/perf-rules-check.mjs)를 통과한다.
//
// 기준(2026-11-03 운영, 학생 약 45명): 전체 13.5MB · sessions 9.9MB · mastery 2.35MB · profiles 0.59MB.
// 예산은 학생이 약 두 배(90명)가 돼도 넘지 않을 만큼. 넘으면 정리 규칙을 손보거나 업그레이드를 검토한다.
export const STATE_TOTAL_BUDGET_KB = 25000;
export const STATE_BUDGET_KB = {
  // V13.216 지난 연습 기록: 일주일 지나면 답 상세를 보관 표로 옮긴다(server/session-archive.mjs, 지우지 않음). 남는 것은 요약
  // (기록 하나 약 0.7KB)과 최근 일주일 답 상세. 운영 9.9MB → 약 4MB 예상. 예산은 옮기기를 다 하기 전(배포 직후 몇 시간)에도 넘지
  // 않게 10MB. 요약은 계속 쌓이므로(하루 약 70KB) 넘으면 요약 보관도 검토한다. 얼려 같이 쓴다(복사 안 함).
  sessions: 10000,
  mastery: 6000,            // 학생별 숙련도: 학생 묶음째 얼려 같이 쓴다(요청한 학생 것만 복사).
  profiles: 1500,           // 학생 프로필(펫 · 칭호 · 놀이터 기록): V13.260 여러 명 처리 공지(notice { id, text 200자, at, from_name }): 학생마다 최근 1개만(약 0.4KB, 90명 약 36KB), 3일 지나면 안 보임. 활동 기록 · 본 칭호 등은 개수 상한을 둔다. V13.229 아레나 스킬 ② 고르기(games.arena.s2): 내 펫만 · 40개 상한(약 0.6KB). V13.231 스킬트리 가지(games.arena.tr { 펫 키: '011' }): 내 펫만 · 40개 상한(약 0.6KB), 판 기록 · 친구 팀 한 마리에 3글자 더. V13.234 랭크 시즌(games.arena.rank { 시즌 · RP · 최고 · 판 수 · 연승, 지난 시즌 기록 최근 4개 }): 학생마다 약 0.2KB(90명이면 약 18KB). 랭킹은 상태에 저장하지 않고 GET에서 1분 캐시(학년 묶음 200개 상한). V13.236 경기장 꾸미기(games.arena.dc { bg, rg, en, ps } 열린 것 · 기본값은 안 적음, 60바이트 이하) · 코인 판 승리 누적(games.arena.cw 숫자 하나): 학생마다 약 0.07KB(90명 약 6KB). 연습장은 저장 없음. V13.276 선생님 첫 로그인 안내(start_guide { done: 단계 이름 최대 5개, fold, end }): 새 선생님 프로필에만 0.1KB 아래(계정 60개 상한이라 다 해도 6KB 아래).
                            // V13.263 요청 영수증(once.done): 계정마다 최근 5개 · 7일, 결과 칸만(학생 약 1KB 안, 선생님 여러 명 처리는 받은 학생 id까지 약 12KB 안).
                            // V13.272 화면 고르기 screens { 화면: { v, at, n, f, mood } }: 화면마다 한 칸(약 0.07KB, 두 화면 90명 약 13KB), 쌓이는 목록 없음. 2주 뒤 안을 하나로 정하면 지운다.
  meaningDisputes: 800,     // 이의 신청: 처리 끝난 것은 정리 대상.
  practices: 600,           // 진행 중 연습(끝난 것은 10분 뒤 지움).
  battles: 500,             // 야차전 방 기록(정리: 취소 1주).
  examAttempts: 500,
  examAttemptArchive: 300,
  grammarProgress: 400,
  meaningAliasMeta: 200,
  meaningAliases: 150,
  tokens: 150,              // 로그인 세션(만료 자동 정리).
  tournaments: 150,
  push: 150,
  dungeon_boards: 80,
  dungeons: 80,
  parties: 80,
  exams: 80,
  rewardEvents: 50,
  assignments: 50,
  extraBooks: 1500,         // 선생님이 올린 단어장.
  market: 30,
  clawNews: 30,             // 인형뽑기 반 소식: 개수 상한.
  timingDaily: 30,          // 10초 맞추기 오늘의 챌린지.
  sudokuDaily: 100,         // V13.268 오늘의 스도쿠 순위 { 날짜: { 학년: { n: 끝낸 수, r: [[학생 id, ms, 힌트]] } } }: 학년마다 빠른 순 30명 · 3일치만(한 줄 약 0.05KB, 학년 14개가 다 차도 약 70KB).
                            //   끝낼 때 자기 학년 목록 30줄만 고치고 3일 지난 날짜를 지운다. 학생별 판 · 기록은 프로필 games.sudoku 안(하고 있는 판 많아야 2개 · 최고 시간 3개 · V13.268 푼 판 수 6개 · 이번 달 달력은 숫자 하나(비트 31개) · 이어진 날 3개, 약 1KB 아래, 쌓이는 목록 없음).
  listenSets: 60,           // V13.269 듣기 자료 목록(정답 · 제목 · 쪽 · 빈칸 답): 자료 20개 × 문항 40개 상한(자료 하나 약 1.5KB). 음원 · 대본은 따로 된 보관함 객체(cloudflare/listen-store.mjs).
                            //   학생 기록은 프로필 listen 안: 문항마다 한 칸(약 0.05KB, 두 시험을 다 해도 약 2KB). 같은 문항을 다시 해도 늘지 않는다.
  arenaTeams: 120,          // V13.225 펫 아레나 친구 팀: 반마다 최근 20팀 · 전체 600팀 · 30일 지나면 뺀다(한 팀 약 0.12KB). V13.236 팀 주인의 입장 효과 e(기본이면 안 적음, 약 14바이트 더).
  runnerRaid: 16,           // V13.243 펫 대행진 주간 반 보스: 반 묶음(같은 학교 · 학년대)마다 { w: 주, hp, d: 피해 합계, n: 참여 수, k: 격파 때, b: 보스, p: 지난주 한 줄 }(한 줄 약 0.22KB).
                            //   판 끝은 d에 숫자 하나 더하기(O(1)). 주가 바뀌면 지난주 한 줄(p)만 남기고, 2주 넘게 안 쓴 묶음은 지우고, 묶음은 60개까지(runner-modes.js RAID.GROUPS_MAX).
                            //   학생별 진행(별 · 오늘 코인 · 열린 판 · 오늘의 도전 최고 · 이번/지난주 내 피해 · 받은 보상 주)은 프로필 games.runner 안(약 0.35KB, 쌓이는 목록 없음).
  arenaInvites: 20,         // V13.230 펫 아레나 친구 대전 방(방 코드 · 초대): 대기 5분 · 사람이 찬 방 30분 지나면 지움 · 최대 120개(한 줄 약 0.15KB).
  signupCodes: 20,
  teacherLog: 40,           // V13.258 누가 했는지 기록(server/teacher-roles.mjs): 최근 200줄만 { at, by, name, act, target?, school? }(한 줄 약 0.15KB).
                            //   쓸 때마다 200줄 넘으면 앞에서 자르고, 시작할 때도 자른다. 비밀번호 같은 비밀 값은 넣지 않는다.
  moveRequests: 50,         // V13.275 예비중1 → 중1 옮기기 요청(server/move-requests.mjs): 학생마다 한 줄 · 모두 120줄까지(한 줄 약 0.3KB, 다 차도 약 40KB).
                            //   승인하면 지움 · 돌려보낸 줄은 14일 뒤(자리가 모자라면 오래된 것부터) 지움 · 옮겨지거나 지워진 학생 줄도 지움. 쓸 때마다 · 시작할 때 정리.
  studentNotes: 500,        // V13.277 학생 메모(선생님끼리만, server/student-notes.mjs) { 학생 id: [{ id, at, by, name, text, eat?, ename? }] }: 한 학생에 최근 10개 · 하나에 200자
                            //   (하나 많아야 약 0.35KB, 90명이 다 차도 약 320KB). 쓸 때 10개 넘으면 오래된 것부터 빠지고, 학생 계정을 지우면 같이 지운다. 글은 자동으로 지우지 않는다.
  storageAutoTrim: 10,
  sessionArchive: 2,        // V13.216 옮기기 기록(마지막 차례 · 합계만).
  autoclean: 5,             // V13.244 자동 정리 내역(server/autoclean.mjs): 최근 20줄 { at, d: [{ k, n, kb, t }] } + 합계(한 줄 약 0.1~0.2KB, 20줄 고정).
  storageTrims: 30,
  battleSettings: 5,
  teacherSettings: 2,       // V13.259 선생님 화면 설정 { idle_days: 3 | 5 | 7 }(관리자가 관리 → 설정에서 바꿈). 칸 하나라 크기가 정해져 있다.
  schools: 30,
  schema_version: 1,
  test_seed: 50,            // 테스트 앱(env.test)에서만.
  test_gifts: 50
};

// V13.216 보관 표(voca_archive, 메인 상태 밖 · 부팅 때 읽지 않음)의 예산. 기록 하나 약 2.5KB: 학생 90명이 1년 써도 약 90MB.
// 무료 플랜 저장 한도(5GB)보다 훨씬 작다. 넘으면 오래된 보관을 Supabase로 내보내는 방법을 검토한다(지우지는 않는다).
export const ARCHIVE_BUDGET_KB = 200000;

// state_breakdown.keys_kb(server/state.mjs stateSizeReport)를 예산과 비교한다. unknown: 예산표에 없는 묶음(새로 생긴 것).
// archive: 보관 표 크기({ sessions, kb }, cloudflare/session-archive-store.mjs stats).
export function stateBudgetReport(keysKb = {}, totalKb = null, archive = null) {
  const over = [], unknown = [];
  for (const [key, kb] of Object.entries(keysKb || {})) {
    const budget = STATE_BUDGET_KB[key];
    if (budget === undefined) unknown.push(key);
    else if (Number(kb) > budget) over.push({ key, kb: Number(kb), budget });
  }
  const total = Number(totalKb ?? Object.values(keysKb || {}).reduce((n, kb) => n + Number(kb || 0), 0));
  const cold = archive ? { sessions: Number(archive.sessions || 0), kb: Math.round(Number(archive.kb || 0)), budget_kb: ARCHIVE_BUDGET_KB } : null;
  if (cold && cold.kb > ARCHIVE_BUDGET_KB) over.push({ key: 'archive(보관)', kb: cold.kb, budget: ARCHIVE_BUDGET_KB });
  return { ok: !over.length && !unknown.length && total <= STATE_TOTAL_BUDGET_KB, total_kb: Math.round(total), total_budget_kb: STATE_TOTAL_BUDGET_KB, over, unknown, archive: cold };
}

// 보기(아무것도 바꾸지 않거나 그 학생 표시만 바꾸는) 요청처럼 보이는 POST 이름. 이런 POST는 READ_POSTS나 VIEW_POSTS
// (server/mutation-coordinator.mjs)에 넣거나, 아래 예외에 이유를 적는다.
export const VIEW_LIKE_POST = /\/(home|view|views|ping|board|status|list|guide|preview|peek|info|summary)$/;
export const VIEW_LIKE_POST_EXCEPTIONS = {
  '/teacher/student-preview': '선생님 미리보기 계정을 만든다(쓰기)',
  '/student-preview/exit': '미리보기를 끝내고 세션을 바꾼다(쓰기)',
  '/vocab-import/preview': '선생님 단어장 미리보기(큰 본문, 선생님만, 드묾)'
};

// V13.215 응답 크기 예산(KB, 운영 크기 상태 = server/tournament-load.mjs prodLikeState, 학생 44명 기준).
// 선생님 첫 화면은 느린 학교 와이파이(400kbps)에서도 10초 안에 받도록 400KB 아래로(예전 약 1,340KB). 탭을 열 때 받는 GET은 각각 작게.
// server/teacher-home-check.mjs(npm run check)가 잰다. 넘으면 첫 화면에 새 큰 목록을 싣지 말고 그 탭의 GET으로 옮긴다.
export const RESPONSE_BUDGET_KB = {
  teacher_bootstrap: 400,       // GET /api/bootstrap(선생님): 학생 목록(필요한 칸만) · 오늘 기록 · 학생별 숫자 · 단어장
  teacher_records: 40,          // GET /api/teacher/records: 결과 분석 한 쪽(30개, 최대 100개)
  teacher_student_detail: 20,   // GET /api/teacher/student-detail/:id: 학생 기록 창(최근 연습 5개 · 시험범위 정복)
  // V13.253 공용 단어장(능률VOCA 어원편 3,001단어): 첫 화면에는 단원 목록 · 개수만(약 3KB), 단어는 단원을 고를 때 이 GET으로 하나씩.
  // 상태(state)에 새 묶음을 만들지 않는다(책은 코드에 있음). 단원 답은 단원마다 한 번 만들어 둔다(server/shared-books.mjs).
  shared_unit: 20,              // GET /api/shared-words?book=&unit=: 단원 하나(가장 큰 DAY 약 61단어)
  // V13.252 GET /api/teacher/overview: 전체 보기(학교별 숫자 + 학생마다 표 칸 약 0.25KB). 상태에 저장하지 않는 1분 캐시(선생님마다, 50개 상한).
  teacher_overview: 120,
  // V13.259 GET /api/teacher/todo: 오늘 할 일 네 가지(이의신청 30묶음 · 새 가입 60명 · 끝난 시험 40개 · 쉰 학생 300명 상한, 한 줄 약 0.1~0.2KB).
  // 상태에 저장하지 않는 1분 캐시(선생님마다, 50개 상한). 처리 표시는 선생님 프로필의 학교별 작은 칸(profile.todo_marks, 학교 수만큼).
  teacher_todo: 60,
  // V13.260 GET /api/teacher/student-card/:id: 학생 상세 창 한 명(숫자 · 요일 막대 · 최근 3건 · 활동 30줄 · 최근 연습/시험 5개 · 시험범위 정복).
  // 학생 표는 새 요청 없이 위 teacher_overview의 학생 칸(코인 칸 하나 더, 학생마다 약 0.01KB)을 쓴다. 상태에 저장하지 않는다.
  // V13.277 여기에 그 학생의 메모(최근 10개 × 200자, 약 3KB)가 더 실린다.
  teacher_student_card: 20,
  // V13.277 GET /api/teacher/handover/:id: 인계 카드 한 명(진도 8줄 · 틀리는 단어 12개 · 시험 6줄 · 메모 10개). 상태에 저장하지 않는다. 반 전체는 화면이 한 명씩 차례로 받는다.
  teacher_handover: 12,
  // V13.261 결과 메뉴(server/teacher-results.mjs). 상태에 저장하지 않는 1분 캐시(선생님마다, 50개 상한) · 새 데이터 묶음 없음.
  //   GET /api/teacher/results: 왼쪽 목록(이번 주 · 지난주, 60줄 상한, 한 줄 약 0.25KB)
  //   GET /api/teacher/results/:id: 고른 시험 한 개(응시 · 평균 · 반 평균 흐름 6점 · 많이 틀린 단어 8개 · 결과표 120줄 상한, 한 줄 약 0.2KB)
  teacher_results: 30,
  teacher_result_item: 40,
  teacher_screens: 4,           // V13.272 GET /api/teacher/screens: 화면 고르기 반응 숫자만(부 3개 × 화면 2개, 학생 수와 상관없이 크기 고정). 화면이 1분 동안 다시 묻지 않는다.
  teacher_listen: 60            // V13.269 GET /api/teacher/listen: 자료 하나의 결과표(학생 200줄 상한). 기록은 그 자료를 한 학생만, 화면이 1분 동안 다시 묻지 않는다.
};

// 화면이 서버에 자동으로 묻는 간격(setInterval 안에서 api 호출)의 하한(ms).
export const POLL_MIN_MS = 3000;

// V13.212 업그레이드 · 정리 알림(/api/health storage.upgrade). 선생님이나 AI가 health 하나만 보고 판단할 수 있게.
//   paid_upgrade: Cloudflare 유료(Workers Paid, 최소 월 5달러)를 검토할 때. 무료 쓰기 한도(하루 10만 줄)의 70%를 넘었다.
//   fix_data: 업그레이드로는 안 풀리고 데이터 정리 규칙을 손봐야 할 때(상태 예산 초과 · 예산표에 없는 묶음).
// Durable Objects 요청 수(하루 10만 건 무료 한도)는 이 객체 안에서 셀 수 없다: Cloudflare 대시보드에서 본다(docs/performance-rules.md).
export const UPGRADE_WRITE_PCT = 70;
export function upgradeAdvice({ writePct = 0, budget = null } = {}) {
  const reasons = [];
  const paid = Number(writePct) >= UPGRADE_WRITE_PCT;
  if (paid) reasons.push(`오늘 저장량이 무료 한도의 ${Math.round(Number(writePct))}%예요. 이런 날이 일주일에 한 번 넘게 생기면 Cloudflare 유료 업그레이드(최소 월 5달러)를 하세요.`);
  const fix = !!budget && !budget.ok;
  if (fix) reasons.push(`데이터 예산을 넘었어요(${[...(budget.over || []).map(x => `${x.key} ${Math.round(x.kb)}/${x.budget}KB`), ...(budget.unknown || []).map(k => `${k}(예산 없음)`), budget.total_kb > budget.total_budget_kb ? `전체 ${budget.total_kb}/${budget.total_budget_kb}KB` : ''].filter(Boolean).join(', ')}). 업그레이드로는 안 풀려요: 정리 규칙을 손봐야 해요.`);
  return { paid_upgrade: paid, fix_data: fix, reasons };
}
