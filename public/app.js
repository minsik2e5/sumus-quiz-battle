import { $, $$, api, apiOnce, esc, icon, toast, modal, buttonBusy, date, num, rangeLabel, recordRangeLabel } from './modules/ui.js';
import { CHARACTERS, EXAM_TYPES, PRACTICE_TYPES, CLASS_OPTIONS, petForm, GIFT_PET_KEYS, GIFT_PET_GROUPS, giftPetGroup, giftPetTier } from './modules/core.js';
import { schoolClasses, gradeTargets, middleTextbookSchool, gradeBooks, divisionLabel, divisionShort, gradeOfClass as gradeOfClassRule, nextClassOf } from './modules/school-classes.js';
import { avatar, showPose } from './modules/character.js';
import { studentPage, onStudyHome, getRanges, periodFolders, periodGroups, activePeriod, inPeriod, updateRangeSummary, starredWords, pushSupport, memorizeDeck, highExamSelection, HIGH_PICK_STORES, HIGH_EXAM_MAX, toggleHighChunk } from './modules/student.js';
import { openAssignment } from './modules/assigned.js'; // V13.264 선생님이 낸 시험 · 과제
import { openFlashcards } from './modules/flashcards.js';
import { setKind, isSharedCode, sharedWords, loadedSharedWords, withKind } from './modules/common-book.js';
import { teacherPage, vocabTable, moreVocab, onTeacherGrammarLoaded, tournamentPanel, careIds, isAdminTeacher, searchMatches, teacherAllView, scopeClass } from './modules/teacher.js';
import { onTeacherTodoLoaded, clearTeacherTodo, patchTodo, staleTodo, markTodoDone, scopedTodo } from './modules/teacher-today.js';
import { bindMoveRequests, clearMoveRequests } from './modules/move-requests.js';
import { stepInfo, startOn, markTarget, tellSeen, sendStart, codeText } from './modules/teacher-start.js';
import { copyText } from './modules/teacher-invite.js';
import { importClasses } from './modules/school-classes.js';
import { bindTeacherAdmin, onTeacherAdminChange, clearTeacherAdmin } from './modules/teacher-admin.js';
import { onTeacherRecordsLoaded, markTeacherRecordsStale, clearTeacherRecords, forgetStudentDetail } from './modules/teacher-records.js';
import { onTeacherOverviewLoaded, clearTeacherOverview, staleTeacherOverview } from './modules/teacher-overview.js';
import { onStudentCardLoaded, forgetStudentCard, cardNotes, setCardNotes, memoListHtml, NOTE_MAX, COIN_AMOUNTS as ST_COINS } from './modules/teacher-students.js';
import { openPetBookSheet } from './modules/petbook.js'; // V13.281 펫 도감 자세히 보기
import { openHandover, HANDOVER_MAX } from './modules/handover.js'; // V13.277 인계 카드
import { onResultsLoaded, forgetResults, CHEER_COINS } from './modules/teacher-results.js';
import { onListenLoaded, leaveListen, listenClick, uploadPack } from './modules/teacher-listen.js';
import { parseListenGo } from './modules/listen-rules.js';
import { wizardState, wizardPayload, wizardRanges, wizardGrade, targetOptions } from './modules/teacher-class.js';
import { configureSessions, openExam, openResult, openPracticeRecord, sessionWithDetails, startPractice, resumeActivePractice, leaveSession } from './modules/sessions.js';
import { maybePetMoment, maybeLegendEggMoment, openPetNameModal, openEggShop, buyEgg, petJosa } from './modules/pet-moments.js';
import { maybeCardLevelUp } from './modules/card-levelup.js';
import { mountYacha, resendUnclaimed } from './modules/battle.js';
import { maybeTitleMoment, openTitleDetail } from './modules/titles-ui.js';
import { mountLeagueBoard } from './modules/league-ui.js';
import { coin, uiArt } from './modules/emblems.js';
import { openBracket } from './modules/tournament-ui.js';
import { openBracketTv } from './modules/bracket-tv.js';
import { openClassTv } from './modules/class-tv.js';
import { mountArcade, attendanceMoment } from './modules/arcade.js';
import { LUCKY_BETS, ATTENDANCE_REWARDS, BOT_WIN_REWARDS, BOT_TRY_REWARD, BOT_DAILY, EXAM_COINS, STUDY_COINS, GIFT_AMOUNTS, GIFT_MAX, giftAmountOk, GIFT_NOTE_MAX, GIFT_EGG_ODDS, GIFT_EGG_FULL_COINS } from './modules/rewards.js';
import { TITLE_COINS } from './modules/titles.js';
import { rewardEventModal } from './modules/reward-events-ui.js';
import { timingDailyModal } from './modules/timing-daily-ui.js';
import { EGG_PRICE } from './modules/core.js';
import { startScreenChoice, screenSettings, askScreen } from './modules/screen-choice.js';
import { onScreensLoaded, forgetScreens } from './modules/teacher-screens.js';
import { openGuardSheet, maybeGuardMoment } from './modules/streak-guard-ui.js';
import { startBackButton } from './modules/back-button.js';
import { partyCreateModal, openPartyTv } from './modules/party-tv.js';
import { openReel } from './modules/reel.js';
import { openHunt } from './modules/hunt.js';
import { openClaw } from './modules/claw.js';
import { openTiming } from './modules/timing.js';
import { openRunner } from './modules/runner.js';
import { arcadeWords, wordsLabel, openWordsSheet, partyCode } from './modules/arcade-games.js';
import { openMatchGame } from './modules/match-game.js';
import { openWallGame } from './modules/wall.js';
import { openSudoku } from './modules/sudoku.js';
import { openArena } from './modules/arena.js';
import { openPartyJoin } from './modules/party.js';
// V13.149 테스트 앱(sumus-voca-test)에서는 화면 위에 '테스트 앱' 표시를 띄워 운영과 헷갈리지 않게 한다.
// V13.243 테스트 앱 띠에 빌드 표시(브랜치 끝부분 · 커밋 7자리): deploy-test가 배포 때만 만드는 /test-build.json(저장소에는 없음, 운영은 부르지 않음)
if (/^sumus-voca-test\./.test(location.hostname)) {
  document.documentElement.classList.add('is-test-app');
  fetch('/test-build.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(b => { if (b?.b) document.documentElement.style.setProperty('--test-build', JSON.stringify(` · ${String(b.b).slice(0, 40)}`)); }).catch(() => {});
}
const A = { data: null, tab: 'home', screen: null, school: '단원고', ranges: {}, mode: 'write_meaning', practiceRunMode: 'practice', target: 30, sound: false, role: 'student', division: 'high', studyView: 'hub', examKind: null, memorizeFilter: 'all', memorizeShowAll: false, memorizeRange: '', memStars: [], memRevealed: [], middleWordsOpen: false, middleGrammarLesson: 6 };
const ALL_CLASSES = '__ALL__';
const examTargetLabel = value => value === ALL_CLASSES ? '학교 전체' : value;
const examTargetMatches = (exam, profile) => exam?.class_name === ALL_CLASSES || exam?.class_name === profile?.class_name;
const examRangeGrade = value => value === ALL_CLASSES ? null : value;
// V13.247 반 목록은 선생님이 고른 학교마다(단원고2는 고2 한 반, modules/school-classes.js).
const activeSchoolRef = () => ({ id: A.data.profile.active_school_id, division: A.data.profile.active_division });
const examTargetOptions = () => A.data.profile.active_division !== 'high' ? schoolClasses(activeSchoolRef()) : [ALL_CLASSES, ...schoolClasses(activeSchoolRef())];
let poll, rendering = false, contextGeneration = 0;
function preferences() {
  try {
    const v = JSON.parse(localStorage.getItem('sumus:v13:prefs:' + A.data.profile.id) || localStorage.getItem('sumus:v12:prefs:' + A.data.profile.id) || '{}');
    A.ranges = v.ranges || {};
    A.school = A.data.profile.role === 'teacher' ? A.data.profile.active_school : A.data.profile.school || v.school || A.data.schools[0]?.name || '단원고';
    A.division = A.data.profile.active_division || A.data.profile.division || A.division || 'high';
    A.mode = v.mode || 'write_meaning';
    A.practiceRunMode = ['practice','test'].includes(v.practiceRunMode) ? v.practiceRunMode : 'practice';
    A.target = v.target || 30;
    A.highRangeType = ['mock','textbook'].includes(v.highRangeType) ? v.highRangeType : (A.highRangeType || 'mock');
    A.memorizeRangeType = ['mock','textbook'].includes(v.memorizeRangeType) ? v.memorizeRangeType : (A.memorizeRangeType || 'mock');
    A.middleRange = v.middleRange || A.middleRange || '';
    A.middleChunkSize = [20,25,30].includes(Number(v.middleChunkSize)) ? Number(v.middleChunkSize) : (A.middleChunkSize || 20);
    A.middleStartIndex = Math.max(0, Number(v.middleStartIndex || 0));
    A.middleWordIds = Array.isArray(v.middleWordIds) ? v.middleWordIds : (A.middleWordIds || []);
    // V13.124 고등 단어 고르기: 과마다 고른 단어(단어 학습 / 시험)를 폰에 저장한다.
    const pickMap = value => value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).filter(([, ids]) => Array.isArray(ids)).map(([code, ids]) => [code, ids.map(String)])) : {};
    A.highWordIds = pickMap(v.highWordIds);
    A.highExamWordIds = pickMap(v.highExamWordIds);
    A.highExamOpen = String(v.highExamOpen || '');
    A.rankMode = v.rankMode || A.rankMode || 'xp';
    A.rankScope = v.rankScope || A.rankScope || 'all';
    A.rankPeriod = v.rankPeriod || A.rankPeriod || 'week';
    A.rankView = v.rankView === 'league' ? 'league' : 'study';
    A.leaguePeriod = v.leaguePeriod === 'all' ? 'all' : 'week';
    A.memorizeFilter = v.memorizeFilter === 'starred' ? 'starred' : 'all';
    A.memorizeRange = v.memorizeRange || A.memorizeRange || '';
    A.memStars = Array.isArray(v.memStars) ? v.memStars : [];
    A.sound = localStorage.getItem('sumus:sound') === 'true';
  } catch {}
  syncStars();
}
// V13.76 ⭐ 어려운 단어 are kept on the account (they used to stay on one phone). The stars this
// phone had before are sent up once; after that the account's list is the one shown.
function syncStars() {
  const profile = A.data?.profile;
  if (profile?.role !== 'student') return;
  const server = Array.isArray(profile.stars) ? profile.stars : [];
  const key = 'sumus:stars-synced:' + profile.id;
  let synced = false;
  try { synced = localStorage.getItem(key) === '1'; } catch {}
  const local = A.memStars || [];
  if (!synced && local.some(id => !server.includes(id))) {
    // Kept apart until the upload succeeds, so a refresh can never drop them.
    try { localStorage.setItem('sumus:stars-pending:' + profile.id, JSON.stringify(local)); } catch {}
    A.memStars = [...new Set([...server, ...local])];
    api('/stars', { word_ids: local }).then(r => { profile.stars = r.stars; A.memStars = r.stars; try { localStorage.setItem(key, '1'); localStorage.removeItem('sumus:stars-pending:' + profile.id); } catch {} savePreferences(); }).catch(() => {});
    return;
  }
  try { localStorage.setItem(key, '1'); } catch {}
  A.memStars = [...server];
}
// ★ several words at once (the cover cards' 헷갈리는 단어 담기).
function starMany(ids) {
  const add = ids.filter(id => !(A.memStars || []).includes(id));
  if (!add.length) return;
  A.memStars = [...new Set([...(A.memStars || []), ...add])];
  if (A.data?.profile) A.data.profile.stars = [...A.memStars];
  savePreferences();
  starsSaving++;
  api('/stars', { word_ids: add }).then(r => { if (A.data?.profile) A.data.profile.stars = r.stars; if (starsSaving === 1) A.memStars = [...r.stars]; })
    .catch(err => toast(err?.status ? err.message : '별표를 저장하지 못했어요. 인터넷 연결을 확인해 주세요.'))
    .finally(() => { starsSaving--; });
}
function speakWord(word) {
  if (!word) return toast('단어를 찾을 수 없어요.');
  if (!('speechSynthesis' in window)) return toast('이 기기에서는 발음 재생을 지원하지 않아요.');
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(word.word || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim());
  utterance.lang = 'en-US'; utterance.rate = .82;
  utterance.onerror = () => toast('발음을 재생하지 못했어요. 다시 눌러주세요.');
  speechSynthesis.speak(utterance);
}
// V13.90 카드로 가리고 외우기: the words the list shows, one card at a time.
function openCards() {
  const deck = memorizeDeck(A);
  if (!deck.words.length) return toast('외울 단어가 없어요. 범위를 먼저 골라 주세요.');
  openFlashcards({
    ...deck, profileId: A.data.profile.id,
    isStarred: id => (A.memStars || []).includes(id), toggleStar, starMany, speak: speakWord,
    onQuiz: (ids, mode) => startPractice({ wordIds: ids, mode, runMode: 'practice' }).catch(err => toast(err.message)),
    onClose: () => { if (A.tab === 'practice') renderKeepScroll(); }
  });
}
let starsSaving = 0;
export function toggleStar(wordId) {
  const set = new Set(A.memStars || []), on = !set.has(wordId);
  on ? set.add(wordId) : set.delete(wordId);
  A.memStars = [...set];
  if (A.data?.profile) A.data.profile.stars = [...set];
  savePreferences();
  starsSaving++;
  api('/stars', { word_id: wordId, on }).then(r => { if (A.data?.profile) A.data.profile.stars = r.stars; if (starsSaving === 1) A.memStars = [...r.stars]; })
    .catch(err => toast(err?.status ? err.message : '별표를 저장하지 못했어요. 인터넷 연결을 확인해 주세요.'))
    .finally(() => { starsSaving--; });
  return on;
}
function savePreferences() {
  try {
    localStorage.setItem('sumus:v13:prefs:' + A.data.profile.id, JSON.stringify({
      ranges: A.ranges, school: A.school, mode: A.mode, practiceRunMode: A.practiceRunMode, target: A.target,
      highRangeType: A.highRangeType || 'mock', memorizeRangeType: A.memorizeRangeType || 'mock',
      rankMode: A.rankMode, rankScope: A.rankScope, rankPeriod: A.rankPeriod, rankView: A.rankView, leaguePeriod: A.leaguePeriod,
      middleRange: A.middleRange, middleChunkSize: A.middleChunkSize || 20, middleStartIndex: A.middleStartIndex || 0,
      middleWordIds: A.middleWordIds || [], memorizeFilter: A.memorizeFilter || 'all',
      highWordIds: A.highWordIds || {}, highExamWordIds: A.highExamWordIds || {}, highExamOpen: A.highExamOpen || '',
      memorizeRange: A.memorizeRange || '', memStars: A.memStars || []
    }));
  } catch {}
}
// V13.212.1: 홈 데이터에 계정(profile)이 없으면 한 번 더 받아 보고, 그래도 없으면 영어 오류 대신 한국어로 알린다(로그인 화면 그대로).
const BOOTSTRAP_TIMEOUT_MS = 30000;
async function loadBootstrap() {
  let data = await api('/bootstrap', undefined, 'GET', { timeoutMs: BOOTSTRAP_TIMEOUT_MS });
  if (!data?.profile) data = await api('/bootstrap', undefined, 'GET', { timeoutMs: BOOTSTRAP_TIMEOUT_MS });
  if (!data?.profile) throw Object.assign(new Error('계정 정보를 받지 못했어요. 다시 로그인해 주세요. 계속 그러면 앱을 껐다 켜 주세요.'), { status: 0 });
  return data;
}
async function refresh() { applyBootstrap(await loadBootstrap()); }
function applyBootstrap(data) { A.data = data; A.loadedAt = Date.now(); globalThis.__SUMUS_BOOTSTRAP__ = A.data; if (A.data.profile.role === 'teacher') { A.school = A.data.profile.active_school; markTeacherRecordsStale(); forgetStudentDetail(); forgetResults(); } else { if (Array.isArray(A.data.profile.stars) && !starsSaving) { let pending = []; try { pending = JSON.parse(localStorage.getItem('sumus:stars-pending:' + A.data.profile.id) || '[]'); } catch {} A.memStars = [...new Set([...A.data.profile.stars, ...pending])]; } checkPushHere(); } }
// V13.265 화면은 가진 데이터로 바로 그리고, 최신 데이터는 뒤에서 받아 다시 그린다(느린 인터넷에서 나가기가 멈추지 않게).
// 그 사이 다른 게임 · 시험을 열었거나 계정이 바뀌었거나 더 새 요청이 있으면 넣지 않는다.
let behindTurn = 0;
const screenInUse = () => !!document.querySelector('#modal-root > *') || !!document.activeElement?.closest?.('#app input, #app textarea, #app select');
async function refreshBehind({ quiet = false } = {}) {
  const turn = ++behindTurn, who = A.data?.profile?.id;
  const stale = () => turn !== behindTurn || !A.data || A.data.profile?.id !== who || !!A.screen;
  let data;
  try { data = await loadBootstrap(); }
  catch (err) { if (!stale() && !quiet) toast(err.status === 401 ? err.message : '최신 기록을 아직 못 받았어요. 인터넷이 돌아오면 다시 받을게요.'); return; }
  if (stale()) return;
  applyBootstrap(data);
  // 창이 떠 있거나 글자를 넣는 중이면 끝난 뒤에 다시 그린다(최대 1분, 그 뒤는 다음 새로고침이 맡는다).
  const paint = tries => { if (stale()) return; if (!screenInUse()) return renderKeepScroll(); if (tries < 60) setTimeout(paint, 1000, tries + 1); };
  paint(0);
}
function leaveTo(tab = null) { A.screen = null; if (tab) A.tab = tab; render(); window.scrollTo(0, 0); return refreshBehind(); }
globalThis.__SUMUS_APPLY_BOOTSTRAP__ = data => { A.data = data; A.loadedAt = Date.now(); globalThis.__SUMUS_BOOTSTRAP__ = data; if (data?.profile?.role === 'teacher') A.school = data.profile.active_school; if (!A.screen) render(); };
let roleModules = { teacher: null, student: null };
function ensureRoleEnhancements() {
  const role = A.data?.profile?.role;
  if (role === 'teacher' && !roleModules.teacher) {
    // V13.261 옛 학생 기록 창(teacher-enhancements.js)은 지웠다: 학생 이름은 어디서나 ③의 상세 창(modules/teacher-students.js)을 연다.
    roleModules.teacher = Promise.all([
      import('./exam-ops.js')
    ]).catch(() => null);
  }
  if (role === 'student' && !roleModules.student) {
    roleModules.student = Promise.all([
      import('./student-enhancements.js'),
      import('./practice-enhancements.js')
    ]).catch(() => null);
  }
}
async function ensureGrammarData() {
  if (!A.data?.profile) return;
  const division = A.data.profile.division;
  const school = A.data.profile.school || A.school || '';
  const key = division + ':' + school;
  if (A.grammarDataKey === key && A.grammarData) return;
  let data = { passages: [] };
  if (division === 'middle' && middleTextbookSchool(A.data.profile)) {
    // V13.250 원일중 교과서 자료라 단원중에는 불러오지 않는다(화면은 "어법 자료 준비 중", student.js middleTextbookOff).
    // V13.175 중등 어법 선택형은 교과서가 둘이다: 중2 YBM(박준언) 5 · 6 · 7과(기말고사 범위)와 중3 동아(윤정미) 6 · 7과.
    const [donga, ybm] = await Promise.all([import('./middle-donga-yoon-grammar-data.js'), import('./middle-ybm-park-grammar-data.js')]);
    const dongaPassages = donga.MIDDLE_DONGA_YOON_PASSAGES || [], ybmPassages = ybm.MIDDLE_YBM_PARK_PASSAGES || [];
    data = {
      passages: [...ybmPassages, ...dongaPassages],
      byLesson: donga.MIDDLE_DONGA_YOON_BY_LESSON || {},
      sets: [
        { key: 'ybm-park', grade: '중2', name: 'YBM(박준언)', eyebrow: '중2 · YBM(박준언) · 기말고사 범위', lessons: [5, 6, 7], byLesson: ybm.MIDDLE_YBM_PARK_BY_LESSON || {} },
        { key: 'donga-yoon', grade: '중3', name: '동아(윤정미)', eyebrow: '중3 · 동아(윤정미)', lessons: [6, 7], byLesson: donga.MIDDLE_DONGA_YOON_BY_LESSON || {} }
      ]
    };
  } else if (school === '단원고') {
    const [mock, textbook] = await Promise.all([import('./danwongo-grammar-data.js'), import('./danwongo-textbook-grammar-data.js')]);
    const textbookPassages = textbook.DANWONGO_TEXTBOOK_PASSAGES || [];
    const mockPassages = mock.DANWONGO_PASSAGES || [];
    data = { passages: [...textbookPassages, ...mockPassages], textbook: textbookPassages, byLesson: textbook.DANWONGO_TEXTBOOK_BY_LESSON || {}, mock: mockPassages };
  } else if (school === '선부고') {
    const mod = await import('./seonbu-grammar-data.js');
    const current = mod.SEONBU_2026_PASSAGES || [], old = mod.SEONBU_2025_PASSAGES || [];
    data = { passages: [...current, ...old], current, old };
  } else if (school === '강서고') {
    // 강서고 uses the same textbook as 단원고: textbook lessons first, then its own mock exam.
    const [mod, textbook] = await Promise.all([import('./gangseo-grammar-data.js'), import('./danwongo-textbook-grammar-data.js')]);
    const textbookPassages = textbook.DANWONGO_TEXTBOOK_PASSAGES || [];
    const mockPassages = mod.GANGSEO_PASSAGES || [];
    data = { passages: [...textbookPassages, ...mockPassages], textbook: textbookPassages, byLesson: textbook.DANWONGO_TEXTBOOK_BY_LESSON || {}, mock: mockPassages };
  }
  A.grammarDataKey = key;
  A.grammarData = data;
}
// V13.177 빈칸영작(중등): 자료 파일은 이 화면을 열 때 한 번 불러온다.
// V13.196 교과서 두 벌: 중2 YBM(박준언) · 중3 동아(윤정미) 5 · 6 · 7과(BLANK_BOOKS, public/modules/blank-rules.js).
async function ensureBlankData() {
  if (A.blankData) return;
  const rules = await import('./modules/blank-rules.js');
  A.blankData = { sets: rules.BLANK_BOOKS };
}
function renderKeepScroll() {
  const y = window.scrollY;
  render();
  requestAnimationFrame(() => window.scrollTo(0, y));
}
// V13.124: 고등 단어 체크 목록은 안에서 스크롤되니, 다시 그려도 목록 안 위치를 지킨다.
function renderKeepPick() {
  const lists = Object.fromEntries($$('[data-high-list]').map(el => [el.dataset.highList, el.scrollTop]));
  renderKeepScroll();
  A.highPickLast = null;
  Object.entries(lists).forEach(([scope, top]) => { const el = $(`[data-high-list="${scope}"]`); if (el) el.scrollTop = top; });
}
function highPickWords(code) {
  if (isSharedCode(A, code)) return sharedWords(A, code); // V13.253 공용 단원('DAY 01' · 'DAY 01@h')은 받아 둔 단어
  return A.data.books.flatMap(book => book.words || []).filter(word => String(word.range_code) === String(code));
}
// V13.253 공용 단원 단어를 받은 뒤 다시 그린다(연습 · 대결 · 창이 열려 있으면 그리지 않는다).
A.redraw = () => { if (A.data && !A.screen && !document.querySelector('#modal-root .modal') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) renderKeepScroll(); };
function setHighPick(scope, code, ids, chunk = null) {
  const store = HIGH_PICK_STORES[scope];
  if (!store || !code) return;
  // V13.127: 방금 누른 칸과 개수 변화를 기억해 두면 다시 그릴 때 그 칸만 톡 튀고 숫자가 바뀌는 연출을 한다.
  A.highPickLast = { scope, code: String(code), chunk, count: (A[store]?.[code] || []).length };
  A[store] = { ...(A[store] || {}), [code]: ids };
  if (scope === 'memo') { A.memorizeFilter = 'all'; A.memRevealed = []; }
  savePreferences();
}
// Teacher grammar summaries fill in once the school's dataset arrives.
// V13.214 결과 분석 기록(GET /teacher/records)이 오면 다시 그린다. 검색 칸에 쓰는 중이면 커서 자리를 지킨다.
onTeacherRecordsLoaded(() => {
  if (A.data?.profile?.role !== 'teacher' || !['results', 'results-flow', 'grammar'].includes(A.tab) || A.screen || document.querySelector('#modal-root .modal')) return;
  const box = $('#results-search'), typing = box && document.activeElement === box, at = box?.selectionStart ?? 0;
  if (!typing && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  renderKeepScroll();
  if (typing) { const next = $('#results-search'); if (next) { next.focus(); next.setSelectionRange(at, at); } }
});
// V13.252 선생님 전체 보기 요약(GET /teacher/overview)이 오면 다시 그린다. 학생 검색 칸에 쓰는 중이면 커서 자리를 지킨다.
// V13.259 "오늘" 아래 숫자 · 맨 위 학생 검색도 이 요약을 쓴다(학교 보기에서도). 검색 칸에 쓰는 중이면 목록만 바꾼다.
onTeacherOverviewLoaded(() => {
  if (A.data?.profile?.role !== 'teacher' || A.screen || document.querySelector('#modal-root .modal')) return;
  const top = $('#t2-search');
  if (top && document.activeElement === top) return teacherSearchList(top.value);
  if (!A.teacherAll && !['dashboard', 'students'].includes(A.tab)) return;
  if (document.activeElement?.id !== 'student-search' && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  rerenderKeepFocus();
});
// V13.260 학생 상세 창 기록(GET /teacher/student-card/:id)이 오면 다시 그린다. 창 안 칸에 쓰는 중이면 기다린다.
onStudentCardLoaded(id => {
  if (A.data?.profile?.role !== 'teacher' || A.screen || A.stOpen !== id || document.querySelector('#modal-root .modal')) return;
  // V13.277 메모를 쓰는 중에 기록이 오면 글칸은 두고 메모 목록만 바꾼다.
  if (document.activeElement?.id === 'st2-memo') { const box = $('#st2-memo-list'); if (box) box.innerHTML = memoListHtml(id, cardNotes(id)); return; }
  if (document.activeElement?.id !== 'student-search' && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  rerenderKeepFocus();
});
// V13.261 결과 화면(GET /teacher/results · /teacher/results/:id)이 오면 다시 그린다. 창이 떠 있거나 쓰는 중이면 기다린다.
onResultsLoaded(() => {
  if (A.data?.profile?.role !== 'teacher' || A.screen || A.tab !== 'results' || document.querySelector('#modal-root .modal')) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  renderKeepScroll();
});
// V13.272 화면 고르기: 고른 안이 바뀌면 다시 그린다 · 관리 → 설정의 반응 숫자가 오면 다시 그린다.
startScreenChoice(A, () => A.redraw());
onScreensLoaded(() => { if (A.data?.profile?.role === 'teacher' && !A.screen && A.tab === 'admin-settings' && !document.querySelector('#modal-root .modal')) renderKeepScroll(); });
// V13.269 듣기 결과표(GET /teacher/listen)가 오면 다시 그린다.
const redrawListen = () => { if (A.data?.profile?.role === 'teacher' && !A.screen && A.tab === 'results-listen' && !document.querySelector('#modal-root .modal')) renderKeepScroll(); };
onListenLoaded(redrawListen);
// V13.264 시험 운영 창(exam-ops.js)에서 연장 · 재응시 · 재채점하면 시험 정보(A.data)를 새로 받는다(예전에는 옛 마감일로 수정됐다).
// 창이 떠 있는 동안은 뒤 화면을 두고, 창을 닫으면 다시 그린다.
const redrawAfterExam = () => { if (A.data?.profile?.role === 'teacher' && !A.screen && !document.querySelector('#modal-root .modal')) renderKeepScroll(); };
window.addEventListener('sumus:exam-changed', () => { if (A.data?.profile?.role === 'teacher') refresh().then(redrawAfterExam).catch(() => {}); });
window.addEventListener('sumus:exam-closed', redrawAfterExam);
// 다시 그려도 쓰던 칸(이름 검색 · 이유 · 공지)의 글자와 커서를 지킨다.
function rerenderKeepFocus() {
  const el = document.activeElement, id = el?.id, at = el && 'selectionStart' in el ? el.selectionStart : null;
  renderKeepScroll();
  const next = id && document.getElementById(id);
  if (next && ['INPUT', 'TEXTAREA'].includes(next.tagName)) { next.focus(); try { if (at !== null) next.setSelectionRange(at, at); } catch {} }
}
// V13.259 오늘 할 일(GET /teacher/todo)이 오면 다시 그린다(왼쪽 "오늘" 옆 숫자 · 오늘 화면 카드). 무언가 쓰는 중이면 기다린다.
onTeacherTodoLoaded(() => {
  if (A.data?.profile?.role !== 'teacher' || A.screen || document.querySelector('#modal-root .modal')) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  renderKeepScroll();
});
// V13.259 맨 위 학생 이름 검색: 치면 아래 목록(맡은 모든 학교), Enter는 학생 메뉴에서 그 검색어로, Esc는 지움. PC는 / 키로 검색 칸.
function teacherSearchList(q) {
  const list = $('#t2-search-list');
  if (!list) return;
  const html = searchMatches(A, q);
  list.innerHTML = html;
  list.hidden = !html;
}
$('#app').addEventListener('input', event => { if (event.target.id === 't2-search') teacherSearchList(event.target.value); });
$('#app').addEventListener('keydown', event => {
  if (event.target.id !== 't2-search') return;
  if (event.key === 'Escape') { event.target.value = ''; teacherSearchList(''); event.target.blur(); return; }
  if (event.key === 'Enter') { event.preventDefault(); const q = event.target.value.trim(); A.tab = 'students'; A.studentQuick = ''; A.search = q; render(); window.scrollTo(0, 0); }
});
$('#app').addEventListener('focusout', event => { if (event.target.id === 't2-search') setTimeout(() => { if (document.activeElement?.id !== 't2-search' && !document.activeElement?.closest?.('#t2-search-list')) { const l = $('#t2-search-list'); if (l) l.hidden = true; } }, 150); });
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || A.data?.profile?.role !== 'teacher' || A.screen) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable || document.querySelector('#modal-root .modal')) return;
  const box = $('#t2-search');
  if (box) { event.preventDefault(); box.focus(); }
});
// V13.252 선생님 위쪽 더보기 · 만들기 메뉴: 메뉴 밖을 누르거나 메뉴 안 버튼을 누르면 닫는다.
document.addEventListener('click', event => {
  if (event.target.closest?.('[data-t2-more]')) return; // V13.259 왼쪽 아래 더보기 버튼은 위쪽 더보기 메뉴를 연다
  for (const pop of document.querySelectorAll('.tt-pop[open]')) if (!pop.contains(event.target) || event.target.closest?.('.tt-menu button')) pop.open = false;
});
onTeacherGrammarLoaded(() => { if (A.data?.profile?.role === 'teacher' && !A.screen && !document.querySelector('#modal-root .modal') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) renderKeepScroll(); });
// V13.243.2 놀이터 교실 게임 방 번호 칸: Enter는 '들어가기'와 같다. 전에는 인라인 onsubmit이 보안 정책(CSP)에 막혀 콘솔 오류가 나고 Enter에 화면이 새로고침됐다.
document.addEventListener('submit', event => { const form = event.target.closest?.('.ag-join'); if (!form) return; event.preventDefault(); form.querySelector('[data-action="arcade-party"]')?.click(); });
// V13.258 관리자가 만든 · 초기화한 처음 비밀번호로 들어오면 새 비밀번호부터 바꾼다(서버도 그 전에는 다른 선생님 요청을 막는다).
function mustChangePassword() {
  const p = A.data.profile;
  $('#app').innerHTML = `<div class="auth auth-v1327"><form class="auth-form auth-card-v1327 must-change-v13258" id="must-change-form" autocomplete="off">
    <div class="auth-hero-v1330"><img src="/sumus-logo-green.svg" alt="SUMUS VOCA"><h1>SUMUS <em>VOCA</em></h1><p>${esc(p.display_name)} 선생님, 반가워요</p></div>
    <div class="auth-title-v1327"><h1>새 비밀번호 정하기</h1><p>처음 받은 비밀번호는 한 번만 써요. 나만 아는 새 비밀번호로 바꿔 주세요.</p></div>
    <label class="field"><span>처음 받은 비밀번호</span><input name="current_password" type="password" autocomplete="current-password" required maxlength="128"></label>
    <label class="field"><span>새 비밀번호</span><input name="new_password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="8자 이상"></label>
    <label class="field"><span>새 비밀번호 확인</span><input name="confirm_password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>
    <p class="form-error" id="must-change-error" role="alert"></p>
    <button class="btn primary full" type="submit">바꾸고 시작하기</button>
    <button class="text-button full" type="button" id="must-change-logout">로그아웃</button>
  </form></div>`;
  $('#must-change-logout').onclick = logout;
  $('#must-change-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget, values = Object.fromEntries(new FormData(form)), error = $('#must-change-error'), button = $('[type="submit"]', form);
    error.textContent = '';
    if (values.new_password !== values.confirm_password) { error.textContent = '새 비밀번호 확인이 같지 않아요.'; return; }
    buttonBusy(button);
    try { await api('/profile/password', { current_password: values.current_password, new_password: values.new_password }, 'PATCH'); form.reset(); await refresh(); A.tab = 'dashboard'; render(); toast('새 비밀번호로 바꿨어요.'); }
    catch (err) { error.textContent = err.message; buttonBusy(button, false); }
  };
}
bindTeacherAdmin();
// V13.275 예비중1 → 중1 옮기기 요청(책임: 관리 → 학년 올리기) · 승인(관리자: 오늘 할 일).
bindMoveRequests({
  rerender: () => { if (A.data?.profile?.role === 'teacher' && A.tab === 'admin-move' && !A.screen) renderKeepScroll(); },
  rows: () => todoScope()?.moves || [],
  decided: async (r, ids) => {
    patchTodo(t => { t.moves = (t.moves || []).filter(x => !ids.includes(x.id)); });
    if (!todoScope()?.moves.length) markTodoDone(A, 'moves');
    await stChanged(r.student_ids, { boot: r.action === 'approve' });
  },
  reload: () => { clearTeacherTodo(); renderKeepScroll(); }
});
onTeacherAdminChange(() => { if (A.data?.profile?.role === 'teacher' && A.tab === 'admin' && !A.screen) renderKeepScroll(); });
function render() {
  if (!A.data || A.screen) return;
  if (A.data.profile.role === 'teacher' && A.data.profile.must_change_password) return mustChangePassword();
  // Every student picks a first pet (once) before using the app.
  if (A.data.profile.role === 'student' && A.data.stats?.needs_pet_pick) A.tab = 'studio';
  $('#app').innerHTML = A.data.profile.role === 'teacher' ? teacherPage(A) : studentPage(A);
  bindPageForms();
  queueMicrotask(ensureRoleEnhancements);
  if (startOn(A)) { markTarget(A); tellSeen(A, startRedraw); } // V13.276 첫 로그인 안내
  if (A.data.profile.role === 'student') {
    $$('[data-league-board]').forEach(el => mountLeagueBoard(el, period => { A.leaguePeriod = period; savePreferences(); }));
    $$('[data-arcade]').forEach(el => mountArcade(el, A));
    $$('#yacha-host').forEach(el => { const opts = A.yachaOpts; A.yachaOpts = null; mountYacha(el, A, leaveBattle, opts); });
    queueMicrotask(() => maybePetMoment(A, petChanged));
    // V13.182 전설 알: 받을 차례면 받고, 받은 것을 한 번 알린다(펫 연출 · 다른 창이 없을 때).
    queueMicrotask(() => setTimeout(() => maybeLegendEggMoment(A, petChanged), 1200));
    queueMicrotask(maybeMissedYou);
    queueMicrotask(() => setTimeout(() => maybeGuardMoment(A), 700));
    queueMicrotask(() => maybeCardLevelUp(A));
    if (onStudyHome(A)) askScreen(A, 'study', () => onStudyHome(A)); // V13.279 학습 첫 화면에 처음 들어오면 한 번만 묻는다.
    queueMicrotask(() => maybeTitleMoment(A, moved => { if (moved) { render(); window.scrollTo(0, 0); } else renderKeepScroll(); }));
  }
}
// V13.276 첫 로그인 안내(modules/teacher-start.js): 체크가 바뀌면 다시 그린다(창이 떠 있거나 쓰는 중이면 다음에 그릴 때).
function startRedraw() {
  if (A.data?.profile?.role !== 'teacher' || A.screen || document.querySelector('#modal-root .modal') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  renderKeepScroll();
}
// 단계를 누르면: 학교 하나 보기로 바꾸고(전체 보기에서는 코드 · 단어장 · 시험을 못 연다) 그 화면으로, 누를 곳이 보이게.
function startGo(id) {
  const { tab } = stepInfo(A, id);
  if (teacherAllView(A)) setTeacherAll(false);
  A.startStep = id; A.tab = tab; A.stOpen = ''; A.search = ''; A.scopeClass = '';
  if (tab === 'students') { A.studentQuick = ''; A.stClass = ''; }
  if (id === 'book') { A.vocabRange = ''; A.vocabSearch = ''; }
  if (id === 'exam') { A.wz = null; wizardState(A, 'exam'); }
  render(); window.scrollTo(0, 0);
  const el = $('.t1st-target');
  if (el && el.getBoundingClientRect().bottom > innerHeight - 90) el.scrollIntoView({ block: 'center' });
}
async function startAction(d, b) {
  if (d.startGo) return startGo(d.startGo);
  const body = d.startFold !== undefined ? { fold: d.startFold === '1' } : d.startEnd !== undefined ? { end: true } : { seen: 'code' };
  buttonBusy(b);
  try { await sendStart(A, body); renderKeepScroll(); if (body.end) toast('안내를 끝냈어요. 더보기 → 내 계정에서 다시 볼 수 있어요.'); }
  catch (err) { toast(err.message); buttonBusy(b, false); }
}
// 반별 가입 코드 복사: 학생에게 보낼 글(학교 · 반 · 코드 · 주소). 안내 중이면 "가입 코드" 단계가 체크된다.
async function copySignupCode(key) {
  const row = (A.data.signup_codes || []).find(r => `${r.school_id}|${r.class_name}` === key);
  if (!row?.code) return;
  if (!await copyText(codeText(row, location.origin))) return toast(`복사하지 못했어요. 가입 코드: ${row.code}`);
  toast(`${row.class_name} 가입 코드를 복사했어요. 학생에게 붙여 보내 주세요.`);
  if (startOn(A) && !startOn(A).done.includes('code')) { await sendStart(A, { seen: 'code' }).catch(() => {}); renderKeepScroll(); }
}
// V13.107 놀이터 알 상점: the first tap asks, a second tap within 3 s buys.
async function eggBuy(b, kind) {
  if (b.disabled) return;
  if (!b.classList.contains('confirm')) {
    b.dataset.label = b.innerHTML; b.classList.add('confirm'); b.innerHTML = '<span>한 번 더 누르면</span><small>사요!</small>';
    clearTimeout(b.confirmTimer);
    b.confirmTimer = setTimeout(() => { if (b.isConnected && !b.disabled) { b.classList.remove('confirm'); b.innerHTML = b.dataset.label; } }, 3000);
    return;
  }
  clearTimeout(b.confirmTimer);
  b.disabled = true; b.innerHTML = '<span>알을 고르는 중…</span>';
  try { if (!await buyEgg(A, petChanged, kind)) throw Error('잠시 후 다시 눌러 주세요.'); }
  catch (err) { toast(err.message); if (b.isConnected) { b.disabled = false; b.classList.remove('confirm'); b.innerHTML = b.dataset.label; } }
}
async function petChanged() { try { await refresh(); A.style = null; renderKeepScroll(); } catch (err) { toast(err.message); } }
function confirmFirstPet(key) {
  const c = CHARACTERS[key]; if (!c) return;
  const close = modal(`<div class="pet-confirm">${avatar(key, { form: Math.max(1, petForm(A.data.stats.level)) })}<h2>${esc(petJosa(c.ko, '과', '와'))} 함께할까요?</h2><p>첫 펫은 <b>다시 바꿀 수 없어요.</b><br>지금까지 쌓은 경험치로 바로 자라요.</p><button class="btn primary full" id="confirm-first-pet">${esc(petJosa(c.ko, '으로', '로'))} 정할게요</button><button class="btn full" id="cancel-first-pet">다시 고를래요</button></div>`, '첫 펫 확인');
  $('#cancel-first-pet').onclick = close;
  $('#confirm-first-pet').onclick = async event => {
    const b = event.currentTarget; buttonBusy(b);
    try { await api('/pets/choose', { key }); close(); await refresh(); A.style = null; A.tab = 'home'; render(); window.scrollTo(0, 0); toast(`이제 ${petJosa(c.ko, '과', '와')} 함께 공부해요!`);
      // V13.269 가입하면서 찍은 듣기 QR: 첫 펫을 고르면 그 문항을 연다.
      const later = A.listenLater; A.listenLater = null;
      if (later) openListening(later).catch(() => toast('듣기 화면을 불러오지 못했어요. QR을 다시 찍어 주세요.')); }
    catch (err) { toast(err.message); buttonBusy(b, false); }
  };
}
configureSessions(A, render, refresh, refreshBehind);
function navigate(tab) {
  A.tab = tab;
  if (tab === 'practice') { A.studyView = 'hub'; A.practiceRunMode = 'practice'; }
  if (tab === 'exam') { A.examKind = null; A.practiceRunMode = 'practice'; if (!['write_meaning','spell','eng2mean','mean2eng'].includes(A.mode)) A.mode = 'eng2mean'; }
  A.search = ''; A.classFilter = ''; A.style = null; A.vocabLimit = 0; render(); window.scrollTo(0, 0);
}
function signupView(division = A.division) {
  A.role = 'student'; A.division = division;
  // V13.141: 학교·반은 선생님이 준 반별 가입 코드로 정해진다(고정 학교 목록 없음).
  $('#app').innerHTML = `<div class="auth auth-v1327"><form class="auth-form auth-card-v1327 signup-card-v1332" id="signup-form">
    <div class="auth-hero-v1330"><img src="/sumus-logo-green.svg" alt="SUMUS VOCA"><h1>SUMUS <em>VOCA</em></h1><p>나만의 학습 계정을 만들어요</p></div>
    <button type="button" class="auth-back-student" data-back-login>← 로그인으로</button>
    <div class="auth-title-v1327"><h1>학생 회원가입</h1><p>선생님께 받은 가입 코드를 넣어 주세요.</p></div>
    <div class="signup-code-v13141">
      <label class="field"><span>가입 코드</span><div class="signup-code-row"><input name="code" required maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: K7M2QX"><button type="button" class="btn" id="signup-code-check">확인</button></div></label>
      <div class="signup-code-result" id="signup-code-result" aria-live="polite"></div>
    </div>
    <div class="auth-fields-v1327">
      <label class="field"><span>이름</span><input name="display_name" placeholder="학생 이름" required maxlength="40"></label>
      <label class="field"><span>아이디</span><input name="username" autocomplete="username" placeholder="영문 소문자·숫자 3자 이상" required maxlength="40" autocapitalize="off"></label>
      <label class="field"><span>비밀번호</span><div class="password-wrap"><input name="password" type="password" autocomplete="new-password" placeholder="8자 이상" required maxlength="128"><button type="button" id="toggle-signup-password">보기</button></div></label>
    </div>
    <div class="form-error" id="signup-error" role="alert"></div>
    <button class="btn primary full auth-submit-v1327" type="submit">회원가입하고 시작하기 ${icon('arrow')}</button>
  </form></div>`;
  // V13.137: 제출 처리를 맨 먼저 단다. 아래 줄에서 오류가 나도 폼이 주소창으로 비밀번호를 보내지 않게.
  $('#signup-form').onsubmit = async e => {
    e.preventDefault(); const b = $('[type="submit"]', e.currentTarget); buttonBusy(b); $('#signup-error').textContent = '';
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const joined = await api('/signup', values);
      const joinedDivision = joined.division || division;
      const login = await api('/login', { username: values.username, password: values.password, role:'student', division: joinedDivision });
      A.role = login.profile?.role || 'student'; A.division = joinedDivision; await refresh(); preferences(); A.tab = A.data.profile.avatar_key ? 'home' : 'studio'; render(); startPolling(); afterLoginGo();
    } catch (err) { $('#signup-error').textContent = err.message; buttonBusy(b, false); }
  };
  const codeInput = $('[name="code"]'), codeResult = $('#signup-code-result');
  const showCode = (text, ok) => { codeResult.textContent = text; codeResult.className = 'signup-code-result' + (ok ? ' ok' : text ? ' bad' : ''); };
  codeInput.addEventListener('input', () => { const v = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== codeInput.value) codeInput.value = v; showCode('', false); });
  $('#signup-code-check').onclick = async e => {
    const button = e.currentTarget; // await 뒤에는 e.currentTarget이 비므로 먼저 잡아 둔다.
    if (!codeInput.value.trim()) { showCode('가입 코드를 확인해 주세요.', false); codeInput.focus(); return; }
    buttonBusy(button);
    try { const found = await api('/signup/check', { code: codeInput.value }); showCode(`${found.school} · ${found.class_name}`, true); }
    catch (err) { showCode(err.message, false); }
    finally { buttonBusy(button, false); }
  };
  $('[data-back-login]').onclick = () => loginView('student', division);
  $('#toggle-signup-password').onclick = e => { const input = $('[name="password"]'); input.type = input.type === 'password' ? 'text' : 'password'; e.currentTarget.textContent = input.type === 'password' ? '보기' : '숨기기'; };
}
function loginView(role = A.role, division = A.division) {
  A.role = role; A.division = division;
  const teacher = role === 'teacher';
  const divisionName = divisionLabel(division); // V13.262 초등부 · 중등부 · 고등부
  // V13.64: on wide screens the login sits next to a brand panel (what the app does + the pet
  // growing up). Phones keep the single card; the panel's images are lazy so phones skip them.
  const showcase = teacher
    ? { kicker: 'SUMUS VOCA · 선생님', title: '학생들의 오늘을<br>한눈에 관리해요', items: [['home', '오늘 현황', '누가 학습했고 누가 아직인지 바로 확인'], ['user', '학생 관리', '반별 정답률·취약 단어·최근 활동'], ['ranking', '결과 분석', '연습·실전 기록과 뜻 이의제기 처리']] }
    : { kicker: 'SUMUS VOCA', title: '매일 20개,<br>펫과 함께 쌓는 영어 실력', items: [['check', '오늘의 추천 학습', '틀린 단어·복습·새 단어를 알맞게 섞어 20개'], ['sparkle', '펫 키우기', '공부할수록 자라고, 진화하고, 컬렉션이 늘어요'], ['flame', '야차전', '친구와 1:1 실시간 단어 대결']] };
  const showcaseHtml = `<aside class="auth-show-v1364" aria-hidden="true"><div class="auth-show-in"><span class="auth-show-kicker">${showcase.kicker}</span><h2>${showcase.title}</h2><ul>${showcase.items.map(([i, t, d]) => `<li><span>${icon(i)}</span><div><b>${t}</b><small>${d}</small></div></li>`).join('')}</ul><div class="auth-show-pets">${[1, 2, 3].map(f => `<img src="/assets/pets/dog-${f}.webp" alt="" loading="lazy" decoding="async" width="512" height="512">`).join('')}</div><p class="auth-show-foot">Better Words, A Brighter You</p></div></aside>`;
  $('#app').innerHTML = `<div class="auth auth-v1327 auth-v1364${teacher ? ' is-teacher' : ''}">${showcaseHtml}<form class="auth-form auth-card-v1327" id="login-form">
    <div class="auth-hero-v1330"><span class="auth-motto">Better Words<br>A Brighter You</span><img src="/sumus-logo-green.svg" alt="SUMUS VOCA"><h1>SUMUS <em>VOCA</em></h1><p>매일 쌓이는 나의 영어 성장</p><div class="auth-pet-mini">${avatar("dog")}</div></div>
    ${teacher ? `<button type="button" class="auth-back-student" data-login-student>← 학생 로그인</button><div class="auth-title-v1327"><h1>선생님 로그인</h1><p>학생 학습과 시험을 관리하는 전용 화면입니다.</p></div>` : `<div class="division-segment auth-division-v1327 has-3"><button type="button" data-division="elementary" class="${division === 'elementary' ? 'selected' : ''}">초등부</button><button type="button" data-division="middle" class="${division === 'middle' ? 'selected' : ''}">중등부</button><button type="button" data-division="high" class="${division === 'high' ? 'selected' : ''}">고등부</button></div><div class="auth-title-v1327"><h1>로그인</h1><p>${divisionName} 계정으로 시작하세요.</p></div>`}
    <div class="auth-fields-v1327"><label class="field"><span>아이디</span><input name="username" autocomplete="username" placeholder="아이디" required maxlength="80" autocapitalize="off"></label><label class="field"><span>비밀번호</span><div class="password-wrap"><input name="password" type="password" autocomplete="current-password" placeholder="비밀번호" required maxlength="128"><button type="button" id="toggle-password" aria-label="비밀번호 보기">보기</button></div></label></div>
    <div class="form-error" id="login-error" role="alert"></div>
    <button class="btn primary full auth-submit-v1327" type="submit">${teacher ? '선생님 로그인' : divisionName + ' 로그인'} ${icon('arrow')}</button>
    ${teacher ? '' : '<button type="button" class="signup-link-v1332" data-signup>처음이신가요? <b>회원가입</b></button><button type="button" class="teacher-login-link" data-login-teacher>선생님 로그인 →</button>'}
  </form></div>`;
  $$('[data-division]').forEach(b => b.onclick = () => loginView('student', b.dataset.division));
  $('[data-login-teacher]')?.addEventListener('click', () => loginView('teacher', A.division));
  $('[data-signup]')?.addEventListener('click', () => signupView(A.division));
  $('[data-login-student]')?.addEventListener('click', () => loginView('student', A.division));
  $('#toggle-password').onclick = e => { const input = $('[name="password"]'); input.type = input.type === 'password' ? 'text' : 'password'; e.currentTarget.textContent = input.type === 'password' ? '보기' : '숨기기'; };
  $('#login-form').onsubmit = async e => {
    e.preventDefault(); const b = $('[type="submit"]', e.currentTarget); buttonBusy(b); $('#login-error').textContent = '';
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget)); const login = await api('/login', { ...values, role: A.role, division: A.division }); A.role = login.profile?.role || A.role; await refresh(); preferences(); A.tab = A.data.profile.role === 'teacher' ? 'dashboard' : A.data.profile.avatar_key ? 'home' : 'studio'; render(); startPolling(); if (!afterLoginGo() && A.data.profile.role === 'student' && A.data.active_practice) await resumeActivePractice();
    } catch (err) { $('#login-error').textContent = err.message; buttonBusy(b, false); }
  };
}
// V13.265 시작 화면: 로그인 화면은 서버가 401(로그인 안 됨)이라고 답했을 때만. 그 밖의 실패는 스스로 몇 번 더 해 보고
// (3 · 6 · 12 · 24초, 그 뒤 멈춤) '다시 시도'를 보여 준다. 인터넷이 돌아오거나 앱으로 돌아오면 바로 이어서 연다.
const START_RETRY_MS = [3000, 6000, 12000, 24000];
let starting = false, startTurn = 0, startTries = 0, startTimer, startSlow, startLoading = false;
function startNote(text, retry) {
  const note = $('#start-note'), box = $('#start-actions');
  if (note) note.textContent = text;
  if (box) box.hidden = !retry;
}
function startView() {
  clearTimeout(window.__SUMUS_BOOT_TIMER__);
  $('#app').innerHTML = `<div class="auth auth-v1327"><div class="auth-form auth-card-v1327"><div class="auth-hero-v1330"><img src="/sumus-logo-green.svg" alt="SUMUS VOCA"><h1>SUMUS <em>VOCA</em></h1><p id="start-note" role="status">불러오고 있어요…</p></div><div id="start-actions" hidden><button type="button" class="btn primary full" id="start-retry">다시 시도</button><button type="button" class="text-button full" id="start-login">로그인 화면으로</button></div></div></div>`;
  $('#start-retry').onclick = () => { startTries = 0; openApp(); };
  $('#start-login').onclick = () => { stopStart(); loginView(); };
}
function stopStart() { starting = false; startLoading = false; startTurn++; clearTimeout(startTimer); clearTimeout(startSlow); }
async function openApp() {
  const turn = ++startTurn;
  clearTimeout(startTimer); clearTimeout(startSlow);
  if (!starting || !$('#start-note')) startView();
  starting = true; startLoading = true;
  startNote('불러오고 있어요…', false);
  startSlow = setTimeout(() => startNote('인터넷이 느려요. 조금만 더 기다려 주세요.', true), 8000);
  let data;
  // Ask for the data directly: a 401 means "not logged in", so a separate
  // /session round trip (~0.7 s from Korea) is not needed first.
  try { data = await loadBootstrap(); }
  catch (e) {
    if (turn !== startTurn) return;
    clearTimeout(startSlow); startLoading = false;
    if (new URLSearchParams(location.search).has('teacher')) A.role = 'teacher'; // V13.276 초대 카드 주소(/?teacher)는 바로 선생님 로그인
    if (e.status === 401) { stopStart(); return loginView(); }
    startNote(e.transient || !e.status ? '인터넷 연결을 확인하고 있어요. 연결되면 바로 열려요.' : (e.message || '화면을 불러오지 못했어요.'), true);
    if (startTries < START_RETRY_MS.length) startTimer = setTimeout(openApp, START_RETRY_MS[startTries++]);
    return;
  }
  if (turn !== startTurn) return;
  stopStart();
  applyBootstrap(data);
  preferences();
  A.tab = A.data.profile.role === 'teacher' ? 'dashboard' : A.data.profile.avatar_key ? 'home' : 'studio';
  render();
  startPolling();
  // V13.77: /?go=yacha from a notification or an app shortcut.
  const go = new URLSearchParams(location.search).get('go');
  const listenGo = parseListenGo(go); // V13.269 연습지 QR: 풀던 단어 연습이 있어도 찍은 문항을 먼저 연다(연습은 홈에서 이어서)
  if (go || location.search) history.replaceState(null, '', '/');
  if (listenGo) openGo(go);
  else if (A.data.profile.role === 'student' && A.data.active_practice) {
    try { await resumeActivePractice(); }
    catch { toast('풀던 문제를 불러오지 못했어요. 잠시 후 이어서 풀기를 눌러 주세요.'); }
  } else if (go) openGo(go);
}
document.addEventListener('visibilitychange', () => { if (starting && !startLoading && document.visibilityState === 'visible') openApp(); });
window.addEventListener('offline', () => toast('인터넷 연결이 끊겼어요. 현재 화면은 유지할게요.'));
window.addEventListener('online', () => {
  toast('연결이 복구됐어요.');
  if (starting) return openApp();
  if (!A.data || A.screen) return;
  refreshBehind({ quiet: true });
});
// V13.134: 한 브라우저의 로그인은 모든 탭이 같이 쓴다. 다른 탭에서 학생 미리보기 · 다른 계정 로그인을 하면 이 탭의
// 화면은 그대로인데 요청은 그 계정으로 가서 '권한이 없어요'가 난다. 탭이 다시 보이거나 권한 오류가 나면 지금 로그인된
// 계정을 확인하고, 다르면 새로고침을 안내한다.
let sessionCheckAt = 0, sessionNotice = false;
async function checkSessionOwner(force = false) {
  if (!A.data?.profile || sessionNotice || (!force && Date.now() - sessionCheckAt < 5000)) return;
  sessionCheckAt = Date.now();
  let who;
  try { who = await api('/session/who'); } catch { return; }
  if (!who || who.profile_id === A.data.profile.id || sessionNotice) return;
  sessionNotice = true;
  const what = who.preview ? '학생 미리보기' : who.profile_id ? (who.role === 'teacher' ? '다른 선생님 계정' : '학생 계정') : '로그아웃';
  const close = modal(`<p>다른 탭에서 <b>${what}</b>을(를) 해서 이 브라우저의 로그인이 바뀌었어요. 이 화면에서 누른 것은 지금 로그인된 계정으로 처리돼요.</p><p class="tiny muted">새로고침하면 지금 로그인된 계정으로 열려요. 선생님 화면이 필요하면 미리보기를 끝내거나 선생님 계정으로 다시 로그인해 주세요.</p><div class="modal-actions"><button type="button" class="btn primary full" id="session-reload">새로고침</button></div>`, '로그인이 바뀌었어요', { onClose: () => { sessionNotice = false; } });
  $('#session-reload').onclick = () => { close(); location.reload(); };
}
window.addEventListener('sumus:forbidden', () => checkSessionOwner(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkSessionOwner(); });
window.addEventListener('pageshow', event => {
  if (!event.persisted || !A.data || A.screen) return;
  refreshBehind({ quiet: true });
});
// V13.63: pets with a run cycle run three laps when tapped; the rest hop. The sheet is loaded
// on the first tap (the pet hops meanwhile) and runs from the next tap on.
const RUN_MS = 1800;
function runPet(art) {
  const box = art.querySelector('.avatar-art[data-run]');
  if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const url = box.dataset.run;
  const pre = art.querySelector('.pet-run-preload');
  if (pre?.complete && pre.naturalWidth > 0) (runPet.ready ||= new Set()).add(url);
  if (!runPet.ready?.has(url)) {
    runPet.ready ||= new Set();
    const img = new Image(); img.src = url;
    img.decode().then(() => runPet.ready.add(url)).catch(() => {});
    return false;
  }
  let sprite = box.querySelector('.pet-run');
  if (!sprite) { sprite = document.createElement('i'); sprite.className = 'pet-run'; sprite.setAttribute('aria-hidden', 'true'); sprite.style.setProperty('--run', `url("${url}")`); sprite.appendChild(document.createElement('b')); box.appendChild(sprite); }
  // Same square the still sprite occupies (object-fit: contain), so the switch does not jump.
  sprite.style.setProperty('--side', `${Math.min(box.clientWidth, box.clientHeight)}px`);
  art.classList.remove('running'); void art.offsetWidth; art.classList.add('running');
  clearTimeout(art._run); art._run = setTimeout(() => art.classList.remove('running'), RUN_MS);
  return true;
}
function pokePet(art) {
  if (!art.classList.contains('running') && !runPet(art)) {
    art.classList.remove('poke'); void art.offsetWidth; art.classList.add('poke');
    clearTimeout(art._poke); art._poke = setTimeout(() => art.classList.remove('poke'), 720);
  }
  navigator.vibrate?.(12);
  for (let i = 0; i < 3; i++) {
    const heart = document.createElement('i');
    heart.className = 'pet-heart'; heart.textContent = '♥'; heart.setAttribute('aria-hidden', 'true');
    heart.style.setProperty('--x', `${38 + i * 12}%`); heart.style.setProperty('--dx', `${(i - 1) * 18}px`); heart.style.animationDelay = `${i * 90}ms`;
    art.appendChild(heart);
    setTimeout(() => heart.remove(), 1200);
  }
}
// V13.76 펫 교감: a speech bubble over the home pet.
function petSay(text, ms = 3200) {
  const art = document.querySelector('.partner-card-v1358:not(.flipped) .partner-art');
  if (!art) return null;
  art.querySelector('.pet-say')?.remove();
  const bubble = document.createElement('span');
  bubble.className = 'pet-say'; bubble.setAttribute('role', 'status'); bubble.textContent = text;
  art.appendChild(bubble);
  setTimeout(() => bubble.remove(), ms);
  return art;
}
const CARE_LINES = { pet: ['헤헤, 간지러워!', '기분 좋아! 💕', '또 쓰다듬어 줘!'], feed: ['냠냠! 맛있어!', '배불러~ 고마워!', '힘이 난다! 💪'] };
async function petCare(b, kind) {
  if (b.getAttribute('aria-disabled') === 'true') return toast(kind === 'feed' ? '오늘은 이 펫에게 이미 밥을 줬어요. 다른 펫도 챙겨 주세요!' : '오늘은 이 펫을 이미 쓰다듬어 줬어요. 다른 펫도 챙겨 주세요!');
  buttonBusy(b);
  try {
    const r = await api('/pet/care', { kind });
    A.data.care = r.care; if (r.stats) A.data.stats = r.stats;
    renderKeepScroll();
    requestAnimationFrame(() => {
      const lines = CARE_LINES[kind] || CARE_LINES.pet;
      const art = petSay(lines[Math.floor(Math.random() * lines.length)]);
      if (art) {
        // V13.83: the pet eats or smiles for a moment (when that pose is drawn).
        showPose(art, kind === 'feed' ? 'eat' : 'happy');
        pokePet(art);
        const xp = document.createElement('i');
        xp.className = 'pet-xp-float'; xp.textContent = `경험치 +${r.xp}`; xp.setAttribute('aria-hidden', 'true');
        art.appendChild(xp); setTimeout(() => xp.remove(), 1400);
      }
    });
  } catch (err) { toast(err.message); buttonBusy(b, false); }
}
// V13.76: practise the ★ words together, in the question type the student picks.
function openStarPractice() {
  const words = starredWords(A).slice(0, 200);
  if (!words.length) return toast('☆를 눌러 헷갈리는 단어를 먼저 모아 주세요.');
  const modes = ['eng2mean', 'mean2eng', 'write_meaning', 'spell'];
  const close = modal(`<div class="star-mode-v1376"><p class="muted">★ 표시한 단어 <b>${words.length}개</b>를 한 번씩 모두 풀어요.</p><div class="star-mode-grid">${modes.map(m => `<button type="button" class="btn ${m === 'eng2mean' ? 'primary' : ''}" data-star-mode="${m}">${esc(PRACTICE_TYPES[m])}</button>`).join('')}</div></div>`, '어려운 단어 연습');
  $$('[data-star-mode]').forEach(btn => btn.onclick = async () => {
    buttonBusy(btn);
    try { close(); await startPractice({ wordIds: words.map(w => w.id), mode: btn.dataset.starMode, runMode: 'practice' }); }
    catch (err) { toast(err.message); }
  });
}
// V13.77 알림 (web push). The server holds the key; the phone asks the student once.
const fromB64u = text => { const s = text.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)); };
const toB64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deviceLabel = () => /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone' : /Android/i.test(navigator.userAgent) ? 'Android' : 'PC';
async function currentPushSubscription() {
  if (!pushSupport().api) return null;
  const reg = await navigator.serviceWorker.getRegistration('/');
  return reg ? reg.pushManager.getSubscription() : null;
}
// Whether this phone receives the 알림 (the account may have it on another phone). A phone the
// server forgot (removed after an error) is registered again without asking.
let pushChecked = ''; // 확인한 학생 번호(같은 폰에서 다른 학생이 로그인하면 다시 확인해 그 학생 것으로 옮긴다)
async function checkPushHere() {
  if (A.data?.profile?.role !== 'student') return;
  try {
    const sub = await currentPushSubscription();
    const before = A.pushHere;
    A.pushHere = !!sub && Notification.permission === 'granted';
    // Once per app start: make sure the server still has this phone, with the current key
    // (the phone may have been moved to another login or dropped after an error).
    if (A.pushHere && pushChecked !== A.data.profile.id) {
      pushChecked = A.data.profile.id;
      const { key } = await api('/push/key', {});
      let current = sub;
      if (sub.options?.applicationServerKey && toB64u(sub.options.applicationServerKey) !== key) {
        await sub.unsubscribe().catch(() => {});
        const reg = await navigator.serviceWorker.ready;
        current = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key) });
      }
      const r = await api('/push/subscribe', { subscription: current.toJSON(), device: deviceLabel(), quiet: true });
      A.data.push = r.push;
    }
    if (before !== A.pushHere && !A.screen) renderKeepScroll();
  } catch { A.pushHere = false; }
}
async function enablePush(b) {
  const s = pushSupport();
  if (s.needsInstall) { location.href = '/install'; return; }
  if (!s.api) return toast('이 브라우저에서는 알림을 켤 수 없어요. 크롬이나 사파리로 설치해 주세요.');
  buttonBusy(b);
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      buttonBusy(b, false);
      return toast(permission === 'denied' ? '알림이 차단돼 있어요. 휴대폰 설정 → 알림에서 허용해 주세요.' : '알림을 허용해야 받을 수 있어요.');
    }
    const { key } = await api('/push/key', {});
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub?.options?.applicationServerKey && toB64u(sub.options.applicationServerKey) !== key) { await sub.unsubscribe().catch(() => {}); sub = null; }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key) });
    const r = await api('/push/subscribe', { subscription: sub.toJSON(), device: deviceLabel() });
    A.data.push = r.push; A.pushHere = true;
    renderKeepScroll();
    toast('알림을 켰어요! 확인 알림이 곧 도착해요.');
  } catch (err) {
    buttonBusy(b, false);
    // Browser errors are English ("Registration failed - permission denied"); server ones are Korean.
    toast(err?.status ? err.message : err?.name === 'NotAllowedError' ? '알림 권한이 막혀 있어요. 휴대폰 설정 → 알림에서 허용해 주세요.' : '이 브라우저에서는 알림을 켜지 못했어요. 홈 화면에 설치한 앱에서 다시 눌러 주세요.');
  }
}
async function disablePush(b) {
  buttonBusy(b);
  try {
    const sub = await currentPushSubscription();
    const r = await api('/push/unsubscribe', { endpoint: sub?.endpoint || '' });
    await sub?.unsubscribe().catch(() => {});
    A.data.push = r.push; A.pushHere = false;
    renderKeepScroll();
    toast('이 휴대폰의 알림을 껐어요.');
  } catch (err) { buttonBusy(b, false); toast(err.message); }
}
// 선생님 공지: saved for the students' home screen and sent to the phones with 알림 on.
function noticeModal() {
  const classes = [...new Set(A.data.profiles.filter(s => s.active !== false && !s.preview_owner_id).map(s => s.class_name).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'ko'));
  const sent = A.data.notices_sent || [];
  const close = modal(`<div class="notice-modal-v1377">
    <h2>📢 공지 보내기</h2>
    <p>학생 홈 화면 맨 위에 3일 동안 보이고, <b>알림을 켠 학생 ${num(A.data.push_reach || 0)}명</b>에게는 휴대폰 알림으로도 가요.</p>
    <label class="field"><span>받는 학생</span><select id="notice-class"><option value="">${esc(A.school || '')} 전체</option>${classes.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
    <label class="field"><span>내용 (80자)</span><textarea id="notice-text" maxlength="80" rows="3" placeholder="예: 내일 단어 시험 24번까지! 오늘 20개만 연습해요 💪"></textarea></label>
    <button type="button" class="btn primary full" id="notice-send">공지 보내기</button>
    ${sent.length ? `<details class="gift-sent"><summary>최근 공지 ${sent.length}건</summary><ul>${sent.map(n => `<li><span><b>${esc(n.class_name || '전체')}</b><small>${esc(n.text)}</small></span><span><small>${date(n.at)}</small></span></li>`).join('')}</ul></details>` : ''}
  </div>`, '공지 보내기');
  $('#notice-send').onclick = async event => {
    const button = event.currentTarget, text = $('#notice-text').value.trim();
    if (!text) return toast('공지 내용을 적어 주세요.');
    buttonBusy(button);
    try {
      const r = await api('/teacher/notice', { text, class_name: $('#notice-class').value });
      close();
      toast(`공지를 보냈어요. ${r.total}명 중 알림 ${r.reach}명`);
      try { await refresh(); renderKeepScroll(); } catch {}
    } catch (err) { buttonBusy(button, false); toast(err.message); }
  };
}
// Notification links (/?go=yacha) and the app's shortcuts open that tab.
const GO_TABS = new Set(['home', 'practice', 'exam', 'yacha', 'arcade', 'me', 'ranking', 'records', 'titles', 'challenge', 'dungeon']);
// V13.269 듣기 화면(public/listen.js). go: { set, n }이면 그 문항부터.
async function openListening(go = null) {
  if (!A.data || A.screen) return;
  A.screen = 'listen'; // 파일을 받는 동안 알 깨기 같은 홈 화면 창이 끼어들지 않게 먼저 잡아 둔다
  let listen;
  try { listen = await import('./listen.js'); } catch (err) { if (A.screen === 'listen') A.screen = null; throw err; }
  if (!A.data || A.screen !== 'listen') return;
  return listen.openListen(A, go, () => leaveTo('practice'));
}
// 로그인하지 않은 채 QR을 찍었으면 로그인 · 가입 뒤에 그 문항을 연다.
function afterLoginGo() {
  const go = new URLSearchParams(location.search).get('go');
  if (!parseListenGo(go)) return false;
  history.replaceState(null, '', '/');
  return openGo(go) !== false;
}
function openGo(go) {
  const listen = parseListenGo(go);
  if (listen) {
    if (!A.data || A.screen) return false;
    if (A.data.profile.role !== 'student') { toast('듣기 QR은 학생 계정으로 열 수 있어요.'); return false; }
    if (A.data.stats?.needs_pet_pick) { A.listenLater = listen; toast('첫 펫을 고르면 찍은 문항이 열려요.'); return false; }
    openListening(listen).catch(() => toast('듣기 화면을 불러오지 못했어요. QR을 다시 찍어 주세요.'));
    return true;
  }
  if (!GO_TABS.has(go) || !A.data || A.data.profile.role !== 'student' || A.screen || A.data.stats?.needs_pet_pick) return false;
  // V13.81: a 도전장 notification opens the challenge itself (or home, if it is gone).
  if (go === 'challenge') {
    refresh().catch(() => {}).then(() => {
      if (A.screen) return;
      const invite = A.data.battle_invite;
      if (invite) { A.data.battle_invite = null; A.yachaOpts = { accept: invite }; return navigate('yacha'); }
      navigate('home');
    });
    return true;
  }
  // V13.128 던전 초대 알림(/?go=dungeon): 야차전의 던전 탭을 연다.
  if (go === 'dungeon') { A.yachaTab = 'dungeon'; navigate('yacha'); return true; }
  navigate(go);
  if (go === 'home' || go === 'yacha') refresh().then(() => { if (!A.screen) renderKeepScroll(); }).catch(() => {});
  return true;
}
document.addEventListener('change', async event => {
  const daily = event.target.closest?.('[data-push-daily]');
  if (!daily) return;
  try { const r = await api('/push/settings', { daily: daily.checked }); A.data.push = r.push; toast(daily.checked ? '저녁 7시 공부 알림을 켰어요.' : '저녁 공부 알림을 껐어요.'); }
  catch (err) { daily.checked = !daily.checked; toast(err.message); }
});
// V13.269 듣기 자료 파일(.listen) 고르기(관리자).
document.addEventListener('change', event => {
  if (event.target?.id !== 'tl-file') return;
  const file = event.target.files?.[0];
  if (file) uploadPack(file, redrawListen);
});
// V13.249 반 전체 학년 올리기: 반을 바꾸면 지난 미리보기는 지운다(새로 미리보기를 눌러야 옮기기 버튼이 나온다).
document.addEventListener('change', event => {
  if (!['class-move-from', 'class-move-to'].includes(event.target?.id)) return;
  const from = $('#class-move-from').value;
  // V13.262 옮길 반을 바꾸면 새 반을 학년 순서의 다음 반으로 맞춘다(다른 반도 고를 수 있다).
  A.classMove = { from, to: event.target.id === 'class-move-from' ? (nextClassOf(activeSchoolRef(), from) || $('#class-move-to').value) : $('#class-move-to').value };
  A.classMovePreview = null; renderKeepScroll();
});
navigator.serviceWorker?.addEventListener('message', event => {
  if (event.data?.type !== 'sumus-open') return;
  try { openGo(new URL(event.data.url).searchParams.get('go') || 'home'); } catch {}
});
// After a few days away the pet says it missed the student (once that day, on the home screen).
function maybeMissedYou() {
  const care = A.data?.care;
  if (!care?.missed || A.tab !== 'home' || document.querySelector('#modal-root .modal')) return;
  const key = 'sumus:missed:' + A.data.profile.id, today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  try { if (localStorage.getItem(key) === today) return; localStorage.setItem(key, today); } catch { return; }
  setTimeout(() => {
    const art = petSay(`보고 싶었어! ${care.away_days}일 만이야 💕`, 4200);
    if (art) { art.closest('.partner-card-v1358')?.classList.add('missed-v1376'); showPose(art, 'sad', 2200); setTimeout(() => showPose(art, 'happy', 2400), 2300); pokePet(art); }
  }, 500);
}
function leaveBattle() { A.style = null; return leaveTo(); }
// V13.61: a student on the home screen checks for a friend's challenge every 20 seconds
// (a small request; the full refresh stays every 2 minutes).
// V13.244 요청 수 자동 조절: 서버가 내려 주는 배수(poll_scale 1 · 2 · 4)만큼 자동 새로고침을 건너뛴다. 간격을 줄이는 길은 없다(1 미만은 1로 본다).
const pollTicks = {};
const pollSlow = key => { const scale = Math.max(1, Math.min(4, Math.floor(Number(A.data?.poll_scale) || 1))); pollTicks[key] = (pollTicks[key] || 0) + 1; return scale > 1 && pollTicks[key] % scale !== 0; };
let invitePoll;
function startInvitePolling() {
  clearInterval(invitePoll);
  if (A.data?.profile?.role !== 'student') return;
  invitePoll = setInterval(async () => {
    if (!A.data || A.screen || A.tab !== 'home' || document.visibilityState !== 'visible' || $('#modal-root').children.length) return;
    if (pollSlow('invite')) return;
    try {
      const { invite, arena_invite: arena, poll_scale: scale } = await api('/battle/invite');
      A.data.poll_scale = scale || 1;
      // V13.230 펫 아레나 친구 대전 초대도 같은 확인에 실려 온다(새 자동 새로고침 없음).
      const arenaBefore = A.data.arena_invite;
      if ((arena?.id || null) !== (arenaBefore?.id || null)) {
        A.data.arena_invite = arena;
        if (arena && !invite) { toast(`${arena.host}이(가) 펫 아레나 친구 대전에 초대했어요!`); navigator.vibrate?.(80); }
        if (!invite && !A.data.battle_invite) { renderKeepScroll(); return; }
      }
      const before = A.data.battle_invite;
      if ((invite?.id || null) === (before?.id || null) && !invite) return;
      A.data.battle_invite = invite;
      if (invite && invite.id !== before?.id) { toast(`${invite.host_school ? invite.host_school + ' ' : ''}${invite.host}의 도전장이 왔어요!`); navigator.vibrate?.(80); }
      renderKeepScroll();
    } catch {}
  }, 20000);
}
// V13.66: while a teacher watches a tournament, the bracket refreshes every 8 seconds.
let tournamentPoll;
function startTournamentPolling() {
  clearInterval(tournamentPoll);
  if (A.data?.profile?.role !== 'teacher') return;
  tournamentPoll = setInterval(async () => {
    if (!A.data || A.screen || A.tab !== 'tournaments' || document.visibilityState !== 'visible' || $('#modal-root').children.length) return;
    if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    const active = (A.data.tournaments || []).filter(t => t.status === 'active');
    if (!active.length || pollSlow('tournament')) return;
    // V13.71: fetch only the live tournaments and redraw only a bracket that changed (the whole
    // teacher bootstrap and page were reloaded every 8 seconds before).
    try {
      let moved = false;
      for (const t of active) {
        const { tournament } = await api(`/teacher/tournaments/${encodeURIComponent(t.id)}`);
        if (!tournament || JSON.stringify(tournament) === JSON.stringify(t)) continue;
        const list = A.data.tournaments, i = list.findIndex(item => item.id === t.id);
        if (i >= 0) list[i] = tournament;
        if (tournament.status !== 'active') { moved = true; continue; }
        const panel = document.getElementById(`tn-${t.id}`);
        if (panel) panel.outerHTML = tournamentPanel(tournament); else moved = true;
      }
      if (moved) renderKeepScroll();
    } catch {}
  }, 8000);
}
// V13.71: remember whether 지난 대회 is open, so a redraw does not snap it shut.
document.addEventListener('toggle', event => {
  if (event.target?.classList?.contains('tn-past')) A.tnPastOpen = event.target.open;
  if (event.target?.classList?.contains('grammar-fold-v1375')) A.grammarOpen = event.target.open;
}, true);
// V13.101: a robot match or monster fight whose reward answer never came back (the connection
// dropped, the app was closed) is sent again when the app opens; the server answers it once.
async function resendBattleRewards() {
  if (A.data?.profile?.role !== 'student') return;
  const done = await resendUnclaimed(A.data.profile.id).catch(() => null);
  if (!done?.coins || !A.data) return;
  toast(`지난 대결 보상 ${done.coins.toLocaleString('ko-KR')}코인을 받았어요.`);
  if (!A.screen) { try { await refresh(); renderKeepScroll(); } catch {} }
}
function startPolling() {
  resendBattleRewards();
  startInvitePolling();
  startTournamentPolling();
  clearInterval(poll);
  const interval = A.data?.profile?.role === 'teacher' ? 60000 : 120000;
  poll = setInterval(async () => {
    if (!A.data || A.screen || document.visibilityState !== 'visible' || $('#modal-root').children.length) return;
    if (document.activeElement && ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) return;
    const liveTabs = A.data.profile.role === 'teacher'
      ? ['dashboard', 'results', 'results-flow', 'grammar', 'tournaments']
      : ['home', 'ranking'];
    if (!liveTabs.includes(A.tab) || pollSlow('refresh')) return;
    try { await refresh(); renderKeepScroll(); }
    catch (err) { if (err.status === 401) { clearInterval(poll); A.data = null; loginView(); } }
  }, interval);
}
// Partner card on the home screen: the foil follows the finger, and the card tilts a little
// unless the phone asks for reduced motion.
$('#app').addEventListener('pointermove', event => {
  const card = event.target.closest?.('.partner-card-btn');
  if (!card) return;
  const r = card.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (event.clientY - r.top) / r.height));
  card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
  card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  if (card.getAttribute('aria-pressed') !== 'true' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    card.style.setProperty('--ry', `${((x - .5) * 12).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((.5 - y) * 12).toFixed(2)}deg`);
  }
});
$('#app').addEventListener('pointerout', event => {
  const card = event.target.closest?.('.partner-card-btn');
  if (!card || card.contains(event.relatedTarget)) return;
  card.style.setProperty('--rx', '0deg');
  card.style.setProperty('--ry', '0deg');
});
// V13.251 단어 학습 '범위' 줄: 펼침 상태를 기억해서 다시 그려도(별표 · 뜻 보기) 그대로 둔다.
$('#app').addEventListener('toggle', event => {
  if (event.target.matches?.('[data-vocab-range-pick]')) A.vocabPickOpen = event.target.open;
}, true);
$('#app').addEventListener('click', async event => {
  const b = event.target.closest('button'); if (!b || b.disabled || !A.data || A.screen) return;
  // V13.68: the yacha lobby inside its tab answers its own buttons (battle.js).
  if (b.closest('#yacha-host')) return;
  const d = b.dataset; if (!Object.keys(d).length) return; event.preventDefault();
  try {
    // V13.252 선생님 보는 범위(전체 · 학교 칩), 반 칩, 학교가 필요한 기능은 학교부터(전체 보기).
    if (A.data.profile.role === 'teacher') {
      if (d.scope !== undefined) return chooseTeacherScope(d.scope);
      if (d.scopeClass !== undefined) { A.scopeClass = d.scopeClass; A.resultsLimit = 30; A.vocabLimit = 0; A.vocabRange = ''; renderKeepScroll(); return; }
      if (d.scopeStudent) { const [school, id] = d.scopeStudent.split('|'); return chooseTeacherScope(school, () => stOpen(id)); }
      if (Object.keys(d).some(k => k.startsWith('st'))) { const done = await studentsAction(b, d); if (done !== false) return; }
      if (Object.keys(d).some(k => k.startsWith('wz') || k.startsWith('rs'))) { const done = await classResultsAction(b, d); if (done !== false) return; }
      if (d.startGo || d.startFold !== undefined || d.startEnd !== undefined || d.startTold !== undefined) return startAction(d, b); // V13.276
      if (d.codeCopy) return copySignupCode(d.codeCopy);
      if (d.pickSchool) return pickSchoolModal(d.pickSchool);
      // V13.259 맨 위 검색 목록에서 학생을 고르면 검색 칸을 비운다(기록 창은 아래 data-student · data-scope-student가 연다).
      if (b.closest('#t2-search-list')) { const box = $('#t2-search'); if (box) box.value = ''; $('#t2-search-list').hidden = true; }
      if (d.t2More !== undefined) { const pop = $('.tt-tools .tt-more'); if (pop) pop.open = !pop.open; return; }
      if (d.todoDispute) return todoDispute(d.todoDispute, d.id, b);
      if (d.todoDone) return todoDone(d.todoDone, b);
      if (d.todoNames) { A.studentQuick = d.todoNames; A.tab = 'students'; A.search = ''; render(); window.scrollTo(0, 0); return; }
      if (d.todoCheer !== undefined) { const t = scopedTodo(A, teacherAllView(A), teacherAllView(A) ? '' : scopeClass(A)); return cheerModal((t?.idle || []).map(r => r.id), true); }
      if (d.action === 'cheer-quick') return teacherAllView(A) ? cheerModal(A.quickIds || []) : giftModal(A.quickIds || []);
      if (d.idleDays) {
        buttonBusy(b);
        try { await api('/teacher/settings', { idle_days: Number(d.idleDays) }); clearTeacherTodo(); renderKeepScroll(); toast(`안 들어온 학생 기준을 ${d.idleDays}일로 바꿨어요.`); }
        catch (err) { toast(err.message); buttonBusy(b, false); }
        return;
      }
    }
    if (d.go) {
      if (d.go === 'ranking') A.rankFrom = d.from || 'home';
      // V13.71: the 나 tile shows the grade's weekly rank, so open the ranking on that view.
      if (d.go === 'ranking' && d.rankGrade) { A.rankScope = d.rankGrade; A.rankPeriod = 'week'; A.rankMode = 'xp'; savePreferences(); }
      // V13.123: the dashboard 실전시험 panel opens the results page on that tab.
      if (d.go === 'results' && d.resultsView) { A.resultsView = d.resultsView; A.resultsLimit = 30; }
      if (d.go === 'students' && d.studentQuick !== undefined) A.studentQuick = d.studentQuick;
      return navigate(d.go);
    }
    if (d.action === 'student-preview' && A.data.profile.role === 'teacher') {
      const grade = $('#preview-grade')?.value || ({ elementary: '예비중1', middle: '중3' }[A.data.profile.active_division] || '고1A');
      await api('/teacher/student-preview', { school_id: A.data.profile.active_school_id, grade });
      await refresh(); A.role = 'student'; A.tab = A.data.profile.avatar_key ? 'home' : 'studio'; render(); window.scrollTo(0, 0); return;
    }
    if (d.action === 'exit-student-preview' && A.data.profile.preview_owner_id) {
      await api('/student-preview/exit', {});
      await refresh(); A.role = 'teacher'; A.tab = 'dashboard'; render(); window.scrollTo(0, 0); return;
    }
    if (d.teacherDivision && A.data.profile.role === 'teacher') { await performTeacherContextSwitch('division', d.teacherDivision); return; }
    if (d.blankBack) {
      if (A.blankGroup) A.blankGroup = null; else { A.studyView = 'hub'; }
      render(); window.scrollTo(0, 0); return;
    }
    if (d.blankSet) { A.blankSet = d.blankSet; A.blankLesson = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.blankLesson) { A.blankLesson = d.blankLesson; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.blankGroup) { A.blankGroup = d.blankGroup; render(); window.scrollTo(0, 0); return; }
    if (d.blankStep) {
      buttonBusy(b);
      const { openBlankWriting } = await import('./blank-writing.js');
      window.scrollTo(0, 0);
      return openBlankWriting(A, { group: A.blankGroup, step: Number(d.blankStep) }, () => leaveTo());
    }
    // V13.269 듣기: 학생 카드 · 선생님 결과표.
    if (d.study === 'listen') { buttonBusy(b); try { await openListening(); } finally { buttonBusy(b, false); } return; }
    if (A.data?.profile?.role === 'teacher' && await listenClick(d, redrawListen)) return;
    if (d.study) {
      if (d.study === 'blank') {
        if (A.data.profile.division !== 'middle') return;
        buttonBusy(b); await ensureBlankData(); A.blankGroup = null;
      }
      if (d.study === 'grammar') { buttonBusy(b); await ensureGrammarData(); }
      A.studyView = d.study; A.tab = 'practice'; A.practiceRunMode = 'practice'; render(); window.scrollTo(0, 0); return;
    }
    // V13.251 단어 학습: 시험 구분 + 종류 한 줄 칩(예: "기말 모의고사"). 기말/중간 탭 → 모의고사/교과서 탭을 차례로 누른 것과 같은 결과.
    if (d.memorizeCombo) {
      const [period, type] = d.memorizeCombo.split(':');
      const info = getRanges(A);
      if (period !== 'all' && period !== A.rangePeriod) {
        A.rangePeriod = period;
        const inP = info.codes.filter(code => inPeriod(A, period, code)), mock = inP.filter(code => !/^L\d+$/i.test(String(code)));
        A.highRangeType = mock.length ? 'mock' : 'textbook';
        A.ranges[info.key] = info.selected.filter(code => inP.includes(code));
        if (!A.ranges[info.key].length) A.ranges[info.key] = inP.slice(0, 2);
        A.target = 20;
      }
      A.memorizeRangeType = type === 'textbook' ? 'textbook' : 'mock';
      const codes = info.codes.filter(code => inPeriod(A, activePeriod(A, info.codes), code) && (A.memorizeRangeType === 'textbook' ? /^L\d+$/i.test(String(code)) : !/^L\d+$/i.test(String(code))));
      A.memorizeRange = String(codes[0] || '');
      A.vocabPickOpen = true; A.memRevealed = []; A.memorizeFilter = 'all'; savePreferences(); renderKeepScroll(); return;
    }
    if (d.memorizeRangeType) {
      A.memorizeRangeType = d.memorizeRangeType;
      const info = getRanges(A);
      const period = activePeriod(A, info.codes);
      const codes = info.codes.filter(code => inPeriod(A, period, code) && (d.memorizeRangeType === 'textbook' ? /^L\d+$/i.test(String(code)) : !/^L\d+$/i.test(String(code))));
      A.memorizeRange = String(codes[0] || '');
      A.memRevealed = []; A.memorizeFilter = 'all'; savePreferences(); renderKeepScroll(); return;
    }
    // V13.112: 기말고사 / 중간고사 tab of 단어 학습 and 시험 설정: show that kind's ranges (the 모의고사 / 교과서 tab
    // goes to the first kind that has some) and keep only the picked ranges of that kind.
    if (d.memorizePeriod || d.highPeriod) {
      A.rangePeriod = d.memorizePeriod || d.highPeriod;
      const info = getRanges(A), codes = info.codes.filter(code => inPeriod(A, A.rangePeriod, code));
      const mock = codes.filter(code => !/^L\d+$/i.test(String(code))), book = codes.filter(code => /^L\d+$/i.test(String(code)));
      A.memorizeRangeType = A.highRangeType = mock.length ? 'mock' : 'textbook';
      A.memorizeRange = String((mock.length ? mock : book)[0] || '');
      A.ranges[info.key] = info.selected.filter(code => codes.includes(code));
      if (!A.ranges[info.key].length) A.ranges[info.key] = codes.slice(0, 2);
      A.memRevealed = []; A.memorizeFilter = 'all'; A.target = 20; savePreferences(); renderKeepScroll(); return;
    }
    if (d.memorizeRange) { A.memorizeRange = d.memorizeRange; A.vocabPickOpen = false; if (gradeBooks(A.data.profile.division)) A.middleRange = d.memorizeRange; A.memRevealed = []; A.memorizeFilter = 'all'; savePreferences(); renderKeepScroll(); return; }
    if (d.memorizeFilter) { A.memorizeFilter = d.memorizeFilter === 'starred' ? 'starred' : 'all'; savePreferences(); render(); return; }
    if (d.memorizeRevealAll) { A.memorizeShowAll = d.memorizeRevealAll === 'show'; render(); return; }
    if (d.memorizeWord) {
      const wordId = d.memorizeWord;
      const row = b.closest('.memorize-row');
      row?.classList.add('memorize-flip-out');
      await new Promise(resolve => setTimeout(resolve, 115));
      const set = new Set(A.memRevealed || []);
      set.has(wordId) ? set.delete(wordId) : set.add(wordId);
      A.memRevealed = [...set];
      render();
      requestAnimationFrame(() => {
        const nextButton = $$('[data-memorize-word]').find(item => item.dataset.memorizeWord === wordId);
        const nextRow = nextButton?.closest('.memorize-row');
        if (!nextRow) return;
        nextRow.classList.add('memorize-flip-in');
        setTimeout(() => nextRow.classList.remove('memorize-flip-in'), 320);
      });
      return;
    }
    if (d.memorizeStar) { toggleStar(d.memorizeStar); render(); return; }
    if (d.memorizeSpeak) return speakWord([...A.data.books.flatMap(book => book.words || []), ...loadedSharedWords(A)].find(item => item.id === d.memorizeSpeak));
    // V13.253 [전체] [표제어만] [파생어만]: 학생 단어 학습 · 연습 문제 · 범위 고르기, 선생님 시험 · 과제 만들기가 같이 쓴다.
    if (d.wordKind) { setKind(A, d.wordKind); A.memRevealed = []; renderKeepScroll(); return; }
    if (d.flashcards) return openCards();
    if (d.examKind) {
      A.examKind = d.examKind === 'test' ? 'test' : 'practice';
      A.practiceRunMode = A.examKind === 'test' ? 'test' : 'practice';
      if (!['write_meaning','spell','eng2mean','mean2eng'].includes(A.mode)) A.mode = 'write_meaning';
      savePreferences(); render(); window.scrollTo(0,0); return;
    }
    if (d.quickPractice) {
      if (!A.data.active_practice && !(A.data.daily_quest?.target > 0)) {
        A.studyView = 'vocab'; A.tab = 'practice'; render(); window.scrollTo(0, 0); return;
      }
      if (!A.data.active_practice) {
        A.mode = 'write_meaning';
        A.target = 20;
        A.assignmentId = null;
        savePreferences();
      }
      buttonBusy(b);
      await startPractice({ dailyQuest: !A.data.active_practice, runMode: 'practice' });
      return;
    }
    if (d.school && A.data.profile.role === 'teacher') { A.school = d.school; A.vocabRange = ''; A.assignmentId = null; savePreferences(); render(); return; }
    if (d.rangeAll) { const { codes } = getRanges(A); A.ranges[A.school] = d.rangeAll === 'true' ? codes.filter(code => !isSharedCode(A, code)) : []; /* V13.253 전체 선택은 학교 책 범위만 */ $$('[data-range]').forEach(i => i.checked = d.rangeAll === 'true' && !isSharedCode(A, i.dataset.range)); updateRangeSummary(A); savePreferences(); return; }
    if (d.mode) { A.mode = d.mode; savePreferences(); renderKeepScroll(); return; }
    if (d.practiceTarget) { A.target = d.practiceTarget === 'all' ? 'all' : Number(d.practiceTarget); $$('[data-practice-target]').forEach(e => { const selected = e === b; e.classList.toggle('selected', selected); e.setAttribute('aria-pressed', String(selected)); }); savePreferences(); render(); return; }
    if (d.highRangeType) { A.highRangeType = d.highRangeType; A.target = 20; savePreferences(); renderKeepScroll(); return; }
    if (d.highRangeAll) {
      const info = getRanges(A);
      const period = activePeriod(A, info.codes);
      const visibleCodes = info.codes.filter(code => inPeriod(A, period, code) && (d.highRangeType === 'textbook' ? /^L\d+$/i.test(String(code)) : !/^L\d+$/i.test(String(code))));
      const current = new Set(info.selected);
      visibleCodes.forEach(code => d.highRangeAll === 'true' ? current.add(code) : current.delete(code));
      A.ranges[info.key] = [...current]; savePreferences(); render(); return;
    }
    if (d.highChunk !== undefined && d.highScope) {
      // V13.127: 칸을 누르면 그 20개를 더하고, 다 들어 있으면 뺀다.
      const lessonWords = highPickWords(d.highCode), from = Math.max(0, Number(d.highChunk) || 0);
      setHighPick(d.highScope, d.highCode, toggleHighChunk(lessonWords, A[HIGH_PICK_STORES[d.highScope]]?.[d.highCode], from), from);
      renderKeepPick(); return;
    }
    if (d.highAll && d.highScope) { setHighPick(d.highScope, d.highCode, d.highAll === 'true' ? highPickWords(d.highCode).map(word => word.id) : []); renderKeepPick(); return; }
    if (d.highPickToggle) {
      if (d.highPickToggle === 'exam') A.highExamPickOpen = A.highExamPickOpen === false; else A.highPickOpen = A.highPickOpen !== true;
      renderKeepScroll(); return;
    }
    if (d.highExamLesson) { A.highExamOpen = d.highExamLesson; if (gradeBooks(A.data.profile.division)) A.middleRange = d.highExamLesson; A.highExamPickOpen = true; savePreferences(); renderKeepScroll(); return; }
    if (d.middleGrammarSet) { A.middleGrammarSet = d.middleGrammarSet; A.middleGrammarLesson = 0; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.middleGrammarLesson) { A.middleGrammarLesson = Number(d.middleGrammarLesson); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.rankMode) { A.rankMode = d.rankMode; savePreferences(); render(); return; }
    if (d.rankView) { A.rankView = d.rankView === 'league' ? 'league' : 'study'; savePreferences(); render(); return; }
    // V13.191 묶음 버튼 줄이 옆으로 밀리므로(낚시 묶음이 생겨 9개), 다시 그려도 버튼 줄의 가로 위치를 지킨다.
    if (d.titleFilter) { const x = $('.tt-filter')?.scrollLeft || 0; A.titleFilter = d.titleFilter; renderKeepScroll(); const seg = $('.tt-filter'); if (seg) seg.scrollLeft = x; return; }
    if (d.titleOpen) { openTitleDetail(A, d.titleOpen, renderKeepScroll); return; }
    if (d.leaguePeriod) return;
    if (d.rankScope) { A.rankScope = d.rankScope; savePreferences(); render(); return; }
    if (d.rankPeriod) { A.rankPeriod = d.rankPeriod; savePreferences(); render(); return; }
    if (d.recordTab) { A.recordTab = d.recordTab; render(); return; }
    if (d.studioTab) { A.studioTab = d.studioTab; render(); return; }
    if (d.style) { A.style[d.style] = d.value; render(); return; }
    if (d.exam) { A.examKind = null; return await openExam(d.exam); }
    if (d.result) return await openResult(d.result);
    if (d.practiceRecord) return openPracticeRecord(d.practiceRecord);
    if (d.resultsMore !== undefined) { A.resultsLimit = (Number(A.resultsLimit) || 30) + 30; renderKeepScroll(); return; }
    // V13.75 teacher screens: 챙겨야 할 학생 tabs, student filters and sorting, result views, ranges.
    if (d.careTab) {
      A.careTab = d.careTab; A.careAll = false; renderKeepScroll();
      if (b.classList.contains('kpi') || b.classList.contains('tt-num')) setTimeout(() => $('#care-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      return;
    }
    if (d.careAll !== undefined) { A.careAll = !A.careAll; renderKeepScroll(); return; }
    if (d.giftTo) return giftModal([d.giftTo]);
    if (d.action === 'gift-care') return giftModal(careIds(A, d.care));
    // V13.249 반 전체 학년 올리기: 미리보기(GET) → 옮기기(한 번 더 확인) → POST.
    if (d.classMovePreviewBtn !== undefined) {
      A.classMove = { from: $('#class-move-from').value, to: $('#class-move-to').value };
      buttonBusy(b);
      try { A.classMovePreview = await api(`/teacher/class-move?from=${encodeURIComponent(A.classMove.from)}&to=${encodeURIComponent(A.classMove.to)}&school_id=${encodeURIComponent(A.data.profile.active_school_id)}`); renderKeepScroll(); } catch (err) { toast(err.message); buttonBusy(b, false); }
      return;
    }
    if (d.classMoveGo !== undefined) {
      const v = A.classMovePreview;
      if (!v || !confirm(`${v.school} ${v.from} 학생 ${v.count}명을 모두 ${v.to}(으)로 옮길까요?${v.exams.length || v.assignments.length ? `\n${v.from} 대상 진행 중 시험 ${v.exams.length}개 · 과제 ${v.assignments.length}개는 닫혀요.` : ''}\n펫 · 코인 · 경험치 · 기록은 그대로예요.`)) return;
      buttonBusy(b);
      try { const r = await api('/teacher/class-move', { school_id: v.school_id, from: v.from, to: v.to, count: v.count }); A.classMovePreview = null; await refresh(); renderKeepScroll(); toast(`${r.from} ${r.moved}명을 ${r.to}(으)로 옮겼어요.`); } catch (err) { toast(err.message); buttonBusy(b, false); }
      return;
    }
    // V13.141 반별 가입 코드(새 코드 만들기·켜기/끄기)와 새로 가입한 학생 이름·반 고치기.
    if (d.signupCodeNew || d.signupCodeToggle) {
      const [school_id, class_name] = (d.signupCodeNew || d.signupCodeToggle).split('|');
      const row = (A.data.signup_codes || []).find(r => r.school_id === school_id && r.class_name === class_name);
      if (d.signupCodeNew && row?.code && !confirm(`${row.school} ${class_name}의 새 가입 코드를 만들까요?
지금 코드(${row.code})로는 더 이상 가입할 수 없어요.`)) return;
      const payload = d.signupCodeNew ? { school_id, class_name, regenerate: true } : { school_id, class_name, active: !row?.active };
      buttonBusy(b);
      try { await api('/teacher/signup-codes', payload); await refresh(); renderKeepScroll(); toast(d.signupCodeNew ? '새 가입 코드를 만들었어요.' : payload.active ? '이 반 가입을 켰어요.' : '이 반 가입을 껐어요.'); } catch (err) { toast(err.message); buttonBusy(b, false); }
      return;
    }
    if (d.newStudentSave) {
      const tr = b.closest('[data-new-row]'); buttonBusy(b);
      try { await api('/students/' + d.newStudentSave, { display_name: $('.new-name', tr).value, class_name: $('.new-class', tr).value }, 'PATCH'); await refresh(); renderKeepScroll(); toast('학생 정보를 저장했어요.'); } catch (err) { toast(err.message); buttonBusy(b, false); }
      return;
    }
    if (d.studentQuick !== undefined) { A.studentQuick = d.studentQuick; A.stLimit = 0; $$('.st2-qmore[open]').forEach(x => x.open = false); renderKeepScroll(); return; }
    if (d.studentSort) {
      A.studentSortDir = A.studentSort === d.studentSort ? (A.studentSortDir === 'asc' ? 'desc' : 'asc') : (['name', 'school'].includes(d.studentSort) ? 'asc' : 'desc');
      A.studentSort = d.studentSort; renderKeepScroll(); return;
    }
    if (d.resultsView) { A.resultsView = d.resultsView; A.resultsLimit = 30; renderKeepScroll(); return; }
    if (d.vocabRange !== undefined) { A.vocabRange = d.vocabRange; A.vocabLimit = 0; $('#vocab-table').innerHTML = vocabTable(A); return; }
    if (d.reviewPractice) {
      if (!A.data.sessions.some(item => item.id === d.reviewPractice)) return toast('복습할 기록을 찾을 수 없어요.');
      const session = await sessionWithDetails(d.reviewPractice);
      if (!session) return;
      const records = Array.isArray(session.answer_records) ? session.answer_records : [];
      const answered = new Set(records.map(item => item.word_id).filter(Boolean));
      const wrongIds = records.length
        ? records.filter(item => item.correct === false && !item.regraded).map(item => item.word_id).filter(Boolean)
        : (session.wrong_details || []).filter(item => !item.regraded).map(item => item.word_id).filter(Boolean);
      const timedOutCount = records.filter(item => item.timed_out && !item.regraded).length;
      const missingCount = Math.max(0, Number(session.unanswered_count || 0) - timedOutCount);
      const missingIds = (session.word_ids || []).filter(id => !answered.has(id)).slice(0, missingCount);
      const wordIds = [...new Set([...wrongIds, ...missingIds])];
      if (!wordIds.length) return openPracticeRecord(session.id);
      A.mode = session.mode || 'write_meaning'; A.practiceRunMode = 'practice'; savePreferences();
      return await startPractice({ wordIds, mode: A.mode, runMode: 'practice' });
    }
    if (d.repeatPractice) {
      if (!A.data.sessions.some(item => item.id === d.repeatPractice)) return toast('이전 학습 기록을 찾을 수 없어요.');
      const session = await sessionWithDetails(d.repeatPractice);
      if (!session) return;
      A.school = session.school || A.school;
      A.mode = session.mode || 'write_meaning';
      A.practiceRunMode = session.run_mode === 'test' && ['write_meaning','spell'].includes(A.mode) ? 'test' : 'practice';
      A.assignmentId = null;
      if (gradeBooks(A.data.profile.division)) {
        // V13.150 중학생도 단어 학습의 '오늘 외울 단어'로 그 기록의 단어를 고른다.
        const code = String(session.range_codes?.[0] || A.middleRange || '');
        const recordedIds = new Set((session.answer_records || []).map(item => item.word_id).filter(Boolean));
        A.middleRange = code; A.memorizeRange = code;
        A.highWordIds = { ...(A.highWordIds || {}), [code]: highPickWords(code).filter(word => recordedIds.has(word.id)).map(word => word.id) };
        A.memorizeFilter = 'all'; A.memRevealed = [];
      } else {
        A.ranges[A.school] = [...(session.range_codes || [])];
        A.memorizeRange = String(session.range_codes?.[0] || A.memorizeRange || '');
        A.target = [10,20,30].includes(Number(session.total)) ? Number(session.total) : 'all';
      }
      A.studyView = 'vocab'; A.tab = 'practice'; savePreferences(); render(); window.scrollTo(0,0); return;
    }
    if (d.student) return stOpen(d.student); // V13.261 옛 학생 기록 창 대신 ③의 상세 창
    if (d.assignedPast) { A.assignedPast = A.assignedPast && A.assignedPast !== d.assignedPast ? 'all' : d.assignedPast; renderKeepScroll(); return; }
    if (d.assignment) return openAssignment(A, d.assignment, { start: startAssignment, memorize: memorizeAssignment });
    if (d.release) { const e = A.data.exams.find(e => e.id === d.release); await api('/exams/' + e.id, { release_result: !e.release_result }, 'PATCH'); await refresh(); render(); toast(e.release_result ? '결과를 비공개로 바꿨어요.' : '학생에게 결과가 공개됐어요.'); return; }
    if (d.examActive) { const e = A.data.exams.find(e => e.id === d.examActive); await api('/exams/' + e.id, { active: !e.active }, 'PATCH'); await refresh(); render(); return; }
    if (d.examEdit) { examEditModal(d.examEdit); return; }
    if (d.examMenu) { examMenuModal(d.examMenu); return; }
    if (d.meaningAlias) { meaningAliasModal(d.meaningAlias); return; }
    if (d.disputeGlobal) { await resolveDispute(d.disputeGlobal, 'approve_global', b); return; }
    if (d.disputeOnce) { await resolveDispute(d.disputeOnce, 'approve_once', b); return; }
    if (d.disputeReject) { await resolveDispute(d.disputeReject, 'reject', b); return; }
    if (d.action === 'refresh') { buttonBusy(b); clearTeacherOverview(); await refresh(); render(); toast('최신 기록으로 업데이트했어요.'); }
    if (d.action === 'start-exam-run') {
      const runMode = A.examKind === 'test' ? 'test' : 'practice';
      A.practiceRunMode = runMode; savePreferences(); buttonBusy(b);
      // V13.124: 고른 단어만 출제한다(개수 = 고른 단어 수, 서버 한도 200개). V13.150 중학생도 같다.
      const { wordIds, kind } = highExamSelection(A);
      if (!wordIds.length) { buttonBusy(b, false); return toast('시험 볼 단어를 먼저 선택해주세요.'); }
      if (wordIds.length > HIGH_EXAM_MAX) { buttonBusy(b, false); return toast(`한 번에 최대 ${HIGH_EXAM_MAX}개까지 시험 볼 수 있어요.`); }
      await startPractice({ wordIds, wordKind: kind, target: 'all', mode: A.mode, runMode, examStyle: true, confirmed: true });
      return;
    }
    if (d.action === 'grammar-choice-sample' || d.action === 'grammar-choice') {
      buttonBusy(b);
      await ensureGrammarData();
      const { openGrammarChoiceSample } = await import('./grammar-choice-sample.js');
      openGrammarChoiceSample(A, render, d.grammarId);
      return;
    }
    if (d.petCare) return petCare(b, d.petCare);
    if (d.action === 'push-on') return enablePush(b);
    if (d.action === 'push-off') return disablePush(b);
    if (d.action === 'push-later') { try { localStorage.setItem('sumus:push-later', String(Date.now() + 7 * 86400000)); } catch {} return renderKeepScroll(); }
    if (d.action === 'notice-close') { try { localStorage.setItem('sumus:notice-closed', d.id); } catch {} return renderKeepScroll(); }
    if (d.action === 'legend-close') { try { localStorage.setItem('sumus:legend-closed', d.id); } catch {} return renderKeepScroll(); }
    if (d.action === 'notice') return noticeModal();
    if (d.action === 'reward-events') return rewardEventModal(A);
    if (d.action === 'timing-daily') return timingDailyModal(A);
    if (d.action === 'install-qr') { window.open('/install?qr=1', '_blank', 'noopener'); return; }
    if (d.starPractice) return openStarPractice();
    if (d.action === 'partner-flip') {
      // V13.62: tapping the pet on the front makes it jump with hearts; the rest of the card flips it.
      const art = event.target.closest('.partner-art');
      if (art && b.getAttribute('aria-pressed') !== 'true') { pokePet(art); return; }
      // V13.66: an unnamed pet shows a small "✎ 이름" on the card that opens the name form.
      if (event.target.closest('.partner-name-pen') && b.getAttribute('aria-pressed') !== 'true') return openPetNameModal(A, petChanged);
      const flipped = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(flipped));
      b.closest('.partner-card-v1358')?.classList.toggle('flipped', flipped);
      b.style.setProperty('--rx', '0deg'); b.style.setProperty('--ry', '0deg');
      return;
    }
    if (d.action === 'pet-name') return openPetNameModal(A, petChanged);
    if (d.action === 'petbook-open') return void openPetBookSheet(A, d.key);
    if (d.action === 'choose-pet') return confirmFirstPet(d.key);
    if (d.action === 'egg-shop') return openEggShop(A, petChanged, d.egg === 'epic' ? 'epic' : 'basic');
    if (d.action === 'egg-buy') return eggBuy(b, ['epic', 'season', 'series', 'legend'].includes(d.egg) ? d.egg : 'basic');
    if (d.action === 'vocab-more') { moreVocab(A); $('#vocab-table').innerHTML = vocabTable(A); return; }
    if (d.action === 'battle') return navigate('yacha');
    if (d.action === 'coins') return walletModal();
    if (d.action === 'attend') return attend(b);
    if (d.action === 'streak-guard') return openGuardSheet(A, () => renderKeepScroll());
    // V13.150 놀이터 낚시터(손맛 낚시).
    // V13.151 놀이터 '게임': 짝 맞추기 · 교실 게임 참가(야차전에서 옮겨 옴). 끝나면 놀이터로 돌아온다.
    if (d.action === 'arcade-words') return openWordsSheet(A, () => renderKeepScroll());
    if (d.action === 'arcade-match' || d.action === 'arcade-party') {
      const back = () => leaveTo('arcade');
      if (d.action === 'arcade-party') { const code = partyCode(); if (!code) return; window.scrollTo(0, 0); return openPartyJoin(A, back, { code }); }
      const w = arcadeWords(A);
      if (!w.ok) return toast('단어를 8개 이상 골라 주세요.');
      window.scrollTo(0, 0);
      return openMatchGame(A, back, { words: w.list, codes: w.picked, label: wordsLabel(A, w.picked) });
    }
    // V13.222 놀이터 벽 통과: 짝 맞추기와 같은 게임 단어로.
    if (d.action === 'wall-open') {
      const w = arcadeWords(A);
      if (!w.ok) return toast('단어를 8개 이상 골라 주세요.');
      window.scrollTo(0, 0);
      return openWallGame(A, () => leaveTo('arcade'), { words: w.list, codes: w.picked, label: wordsLabel(A, w.picked) });
    }
    // V13.268 놀이터 스도쿠: 힌트 단어는 다른 단어 게임과 같은 게임 단어(없어도 게임은 한다).
    if (d.action === 'sudoku-open') { const w = arcadeWords(A); window.scrollTo(0, 0); return openSudoku(A, async () => { A.screen = null; A.tab = 'arcade'; try { await refresh(); } catch {} render(); window.scrollTo(0, 0); }, { codes: w.ok ? w.picked : [], label: wordsLabel(A, w.picked), coming: !w.codes.length }); }
    // V13.225 놀이터 펫 아레나 2: 직접 조종하는 펫 대전(단어 없음, 코인 판 입장권은 단어 연습으로).
    if (d.action === 'arena-open') { window.scrollTo(0, 0); return openArena(A, () => leaveTo('arcade')); }
    // V13.230 첫 화면의 펫 아레나 친구 대전 초대.
    if (d.action === 'arena-accept' && A.data.arena_invite) { const inv = A.data.arena_invite; A.data.arena_invite = null; window.scrollTo(0, 0); return openArena(A, () => leaveTo('home'), { join: inv.id }); }
    if (d.action === 'arena-decline') { buttonBusy(b); await api('/games/arena/live/decline', { id: d.id }).catch(() => {}); A.data.arena_invite = null; renderKeepScroll(); toast('초대를 거절했어요.'); return; }
    // V13.162 놀이터 몬스터 사냥.
    if (d.action === 'claw-open') { window.scrollTo(0, 0); return openClaw(A, () => leaveTo('arcade')); }
    if (d.action === 'hunt-open') { window.scrollTo(0, 0); return openHunt(A, () => leaveTo('arcade')); }
    if (d.action === 'runner-open') { window.scrollTo(0, 0); return openRunner(A, () => leaveTo('arcade')); }
    if (d.action === 'timing-open') { window.scrollTo(0, 0); return openTiming(A, () => leaveTo('arcade')); }
    if (d.action === 'reel-open') { window.scrollTo(0, 0); return openReel(A, () => leaveTo('arcade')); }
    // V13.91 나 메뉴판: 어려운 단어 opens 단어 학습 on the ★ words; 알림 scrolls to its settings.
    if (d.action === 'me-stars') { A.tab = 'practice'; A.studyView = 'vocab'; A.memorizeFilter = 'starred'; savePreferences(); render(); window.scrollTo(0, 0); return; }
    if (d.action === 'me-notify') { const box = document.getElementById('me-notify'); box?.scrollIntoView({ behavior: 'smooth', block: 'center' }); box?.classList.add('flash-v1391'); setTimeout(() => box?.classList.remove('flash-v1391'), 1200); return; }
    if (d.action === 'tournament-play') { A.yachaOpts = { tournament: { tid: d.tournament, mid: d.match } }; return navigate('yacha'); }
    if (d.action === 'tournament-bracket') return bracketModal(d.tournament);
    if (d.action === 'tournament-new') return tournamentCreateModal();
    if (d.action === 'tournament-tv') return openTournamentTv(d.id);
    if (d.action === 'tournament-tv-link') return tournamentTvLink(d.id);
    if (d.action === 'gift') return giftModal(d.student ? [d.student] : []);
    if (d.action === 'class-tv') { A.screen = 'class-tv'; window.scrollTo(0, 0); return openClassTv(A, () => leaveTo()); }
    if (d.action === 'class-tv-link') return classTvLink();
    // V13.149 교실 게임(보물 사냥 · 반 전체 낚시): 만들면 바로 TV 화면.
    if (d.action === 'party-new') return partyNew();
    if (d.action === 'tournament-cancel') return cancelTournament(d.id, b);
    if (d.action === 'battle-cross-school') return toggleCrossSchool(b);
    if (d.action === 'trim-check') return trimCheck(b);
    if (d.action === 'trim-archive') return trimArchiveDownload(b);
    if (d.action === 'trim-run') return trimRun(b);
    if (d.tnDecide) return decideTournamentMatch(d.tnDecide, d.match, d.winner, d.name, b);
    if (d.action === 'battle-accept' && A.data.battle_invite) { const invite = A.data.battle_invite; A.data.battle_invite = null; A.yachaOpts = { accept: invite }; return navigate('yacha'); }
    if (d.action === 'battle-decline') { buttonBusy(b); await api('/battle/invite/decline', { id: d.id }); A.data.battle_invite = null; renderKeepScroll(); toast('도전장을 거절했어요.'); return; }
    if (d.action === 'save-style') { buttonBusy(b); await api('/profile/style', A.style); await refresh(); A.style = null; A.tab = 'home'; render(); toast('내 캐릭터를 저장했어요.'); }
    if (d.action === 'account') accountModal();
    if (d.action === 'logout') await logout();
    if (d.action === 'add-student') addStudent();
    if (d.action === 'vocab-import') vocabImportModal();
    if (d.action === 'export-results') exportResults();
  } catch (err) { toast(err.message); buttonBusy(b, false); }
});
$('#app').addEventListener('change', event => {
  const input = event.target;
  if (!A.data || A.screen) return;
  if (input.dataset.highWord !== undefined && input.dataset.highScope) {
    const store = HIGH_PICK_STORES[input.dataset.highScope], code = input.dataset.highCode;
    const set = new Set(A[store]?.[code] || []);
    input.checked ? set.add(input.dataset.highWord) : set.delete(input.dataset.highWord);
    setHighPick(input.dataset.highScope, code, highPickWords(code).filter(word => set.has(word.id)).map(word => word.id));
    renderKeepPick();
    return;
  }
    if (input.dataset.rankScopeSelect !== undefined) { A.rankScope = input.value; savePreferences(); render(); return; }
  if (input.dataset.rankPeriodSelect !== undefined) { A.rankPeriod = input.value; savePreferences(); render(); return; }
  if (input.dataset.rankModeSelect !== undefined) { A.rankMode = input.value; savePreferences(); render(); }
});

async function performTeacherContextSwitch(kind, value, after = null) {
  const generation = ++contextGeneration;
  const endpoint = kind === 'division' ? '/teacher/division' : '/teacher/school';
  const payload = kind === 'division' ? { division: value } : { school_id: value };
  const selectors = $$('#teacher-division,#teacher-school');
  selectors.forEach(select => select.disabled = true);
  $$('[data-scope]').forEach(chip => chip.disabled = true); // V13.252 보는 범위 칩
  try {
    await api(endpoint, payload, 'PATCH');
    if (generation !== contextGeneration) return;
    A.examForm = null; A.examFormDirty = false; A.ranges = {}; A.search = ''; A.classFilter = '';
    if (A.wz) Object.assign(A.wz, { step: 1, class_name: '', period: '' }); // V13.261 마법사는 학교가 바뀌면 대상부터 다시
    // V13.168 학교 · 부서를 바꾸면 결과 분석의 반 거르기와 단어 데이터의 범위 거르기도 처음으로(예전 반 · 범위가 남아 빈 표가 보였다).
    A.resultsClass = ''; A.resultsLimit = 30; A.vocabRange = ''; A.vocabLimit = 0;
    clearTeacherRecords();
    await refresh();
    if (generation !== contextGeneration) return;
    preferences();
    render();
    toast(kind === 'division'
      ? `${divisionLabel(A.data.profile.active_division)} 관리 화면으로 변경했어요.`
      : `${A.data.profile.active_school} 관리 화면으로 변경했어요.`);
    after?.();
  } catch (error) {
    if (generation !== contextGeneration) return;
    render();
    toast(error.message);
  }
}
// V13.252 선생님 보는 범위: 'all'이면 전체 보기(맡은 모든 학교 요약), 학교 id면 그 학교(다른 부 학교면 부도 함께 바뀐다).
// after: 학교로 바꾼 뒤 할 일(학생 기록 열기 · 학교가 필요한 기능 열기). 고른 범위는 이 폰에 기억한다.
function setTeacherAll(on) { A.teacherAll = !!on; try { localStorage.setItem('sumus:teacher-all:' + A.data.profile.id, on ? '1' : '0'); } catch {} }
function chooseTeacherScope(value, after = null) {
  $$('.tt-pop[open]').forEach(pop => pop.open = false);
  A.stClass = ''; A.stLimit = 0; if (A.stSel instanceof Set) A.stSel.clear(); A.stPop = ''; // V13.260 학생 표의 반 · 고른 학생은 학교를 바꾸면 처음부터
  if (value === 'all') { setTeacherAll(true); A.scopeClass = ''; A.search = ''; render(); window.scrollTo(0, 0); return; }
  setTeacherAll(false);
  if (value === A.data.profile.active_school_id) { render(); after?.(); return; }
  A.scopeClass = ''; A.search = '';
  return performTeacherContextSwitch('school', value, after);
}
// V13.260 선생님 화면 2.0 ③ 학생 메뉴(modules/teacher-students.js)의 버튼: 상세 창 열고 닫기 · 고르기 · 여러 명 처리 띠 · 창 안 계정 일.
// 여러 명 처리와 창의 코인 주기는 POST /teacher/students/bulk 한 번(학생마다 요청하지 않음). 고친 뒤에는 요약 · 창 기록을 한 번 새로 받는다.
const stSel = () => (A.stSel instanceof Set ? A.stSel : (A.stSel = new Set()));
// V13.261 학생 이름 누르기 통일: 결과 · 순위 · 어법 분석 등 어느 메뉴에서 눌러도 그 자리에 ③의 상세 창(PC 오른쪽 · 폰 아래 시트)이 열린다.
// 맨 위 검색에서 고르면(go) 예전처럼 학생 메뉴로 가서 연다.
// V13.277 쓰던 메모가 있으면 다른 학생으로 넘어가거나 창을 닫기 전에 묻는다. id가 지금 학생이면 그대로 둔다. 버리면 true.
function keepMemoDraft(id = '') {
  if (id && id === A.stOpen) return true;
  const draft = A.stNoteEdit ? A.stNoteEditText !== undefined && A.stNoteEditText !== cardNotes(A.stOpen)?.find(n => n.id === A.stNoteEdit)?.text : !!A.stNote?.trim();
  if (A.stOpen && draft && !confirm('저장하지 않은 메모가 있어요. 버리고 넘어갈까요?')) return false;
  A.stNote = ''; A.stNoteEdit = ''; A.stNoteEditText = undefined;
  return true;
}
function stShut() { if (!keepMemoDraft()) return; A.stOpen = ''; renderKeepScroll(); }
function stOpen(id, { go = false } = {}) {
  if (!keepMemoDraft(id)) return;
  A.stOpen = id; A.stMvSchool = ''; A.stMvClass = ''; A.stRename = ''; A.stFold = false;
  if (go && A.tab !== 'students') { A.tab = 'students'; render(); window.scrollTo(0, 0); } else renderKeepScroll();
}
async function stChanged(ids, { boot = false } = {}) {
  for (const id of ids) forgetStudentCard(id);
  staleTeacherOverview(); staleTodo();
  if (boot) { try { await refresh(); } catch {} }
  renderKeepScroll();
}
async function studentsAction(b, d) {
  if (d.stOpen) { if (d.stGo) { const box = $('#t2-search'); if (box) box.value = ''; const l = $('#t2-search-list'); if (l) l.hidden = true; } stOpen(d.stOpen, { go: !!d.stGo }); return; }
  if (d.stClose !== undefined) return stShut();
  // V13.277 인계 카드 · 선생님 메모
  if (d.stHandover) {
    const ids = d.stHandover === '__sel' ? [...stSel()] : [d.stHandover];
    if (ids.length > HANDOVER_MAX) return toast(`인계 카드는 한 번에 ${HANDOVER_MAX}명까지 뽑을 수 있어요.`);
    openHandover(ids, { by: A.data.profile.display_name || '', title: A.stClass || '' });
    return;
  }
  if (d.stNoteEdit !== undefined) { A.stNoteEdit = d.stNoteEdit; A.stNoteEditText = undefined; renderKeepScroll(); if (d.stNoteEdit) { const box = $('#st2-memo'); box?.focus(); box?.setSelectionRange(box.value.length, box.value.length); } return; }
  if (d.stNoteSave || d.stNoteDel) {
    const id = d.stNoteSave || d.id, noteId = d.stNoteDel || A.stNoteEdit, path = '/teacher/student-notes/' + encodeURIComponent(id) + (noteId ? '/' + encodeURIComponent(noteId) : '');
    const text = d.stNoteDel ? '' : ($('#st2-memo')?.value || '').trim();
    if (d.stNoteSave && !text) return toast('메모 내용을 적어 주세요.');
    if (d.stNoteDel && !confirm('이 메모를 지울까요?')) return;
    buttonBusy(b);
    try {
      const had = !!cardNotes(id)?.length;
      const out = d.stNoteDel ? await api(path, {}, 'DELETE') : await api(path, { text }, noteId ? 'PATCH' : 'POST');
      setCardNotes(id, out.notes);
      if (d.stNoteSave) { if (noteId) { A.stNoteEdit = ''; A.stNoteEditText = undefined; } else A.stNote = ''; } else if (A.stNoteEdit === noteId) { A.stNoteEdit = ''; A.stNoteEditText = undefined; }
      if (had !== out.notes.length > 0) staleTeacherOverview(); // 학생 표의 "메모" 표시가 바뀔 때만 다시 받는다
      toast(d.stNoteDel ? '메모를 지웠어요.' : noteId ? '메모를 고쳤어요.' : '메모를 남겼어요.');
      renderKeepScroll();
    } catch (err) { toast(err.message); buttonBusy(b, false); if (err.status === 404) { forgetStudentCard(id); renderKeepScroll(); } }
    return;
  }
  if (d.stClass !== undefined) { A.stClass = d.stClass; A.stLimit = 0; renderKeepScroll(); return; }
  if (d.stMore !== undefined) { A.stLimit = (Number(A.stLimit) || 50) + 50; renderKeepScroll(); return; }
  if (d.stCheck) {
    const sel = stSel();
    if (d.stCheck === '__page') {
      const ids = $$('[data-st-row]').map(tr => tr.dataset.stRow);
      if (ids.length && ids.every(id => sel.has(id))) ids.forEach(id => sel.delete(id)); else ids.slice(0, 60).forEach(id => sel.add(id));
    } else if (sel.has(d.stCheck)) sel.delete(d.stCheck); else sel.add(d.stCheck);
    if (!sel.size) A.stPop = '';
    renderKeepScroll(); return;
  }
  if (d.stPick === 'quick') { const sel = stSel(); for (const id of A.stQuickIds || []) sel.add(id); A.stPop = 'coin'; renderKeepScroll(); return; }
  if (d.stClear !== undefined) { stSel().clear(); A.stPop = ''; renderKeepScroll(); return; }
  if (d.stPop) { A.stPop = A.stPop === d.stPop ? '' : d.stPop; renderKeepScroll(); return; }
  if (d.stBulkCoin) { A.stBulkCoin = Number(d.stBulkCoin); renderKeepScroll(); return; }
  if (d.stCoin) { A.stCoin = Number(d.stCoin); renderKeepScroll(); return; }
  if (d.stBulk || d.stGive) {
    const ids = d.stGive ? [d.stGive] : [...stSel()];
    const action = d.stGive ? 'coin' : d.stBulk;
    const body = { action, student_ids: ids };
    if (action === 'coin') { body.amount = d.stGive ? (ST_COINS.includes(A.stCoin) ? A.stCoin : 50) : (ST_COINS.includes(A.stBulkCoin) ? A.stBulkCoin : 50); body.note = (d.stGive ? A.stCoinNote : A.stBulkNote) || ''; }
    if (action === 'move') { body.class_name = $('#st2-bulk-class')?.value || ''; const sc = $('#st2-bulk-school')?.value; if (sc) body.school_id = sc; }
    if (action === 'notice') { body.text = $('#st2-bulk-text')?.value || A.stBulkText || ''; if (!body.text.trim()) return toast('공지 내용을 적어 주세요.'); }
    if (action === 'move' && !confirm(`${ids.length}명을 ${body.class_name}(으)로 옮길까요?`)) return;
    buttonBusy(b);
    try {
      const res = await apiOnce('/teacher/students/bulk', body);
      if (d.stGive) { A.stCoinNote = ''; toast(`${res.display_name}에게 ${res.amount}코인을 보냈어요. 학생 홈 화면 선물 상자에 들어가요.`); }
      else {
        stSel().clear(); A.stPop = ''; A.stBulkNote = ''; A.stBulkText = '';
        toast(action === 'coin' ? `${res.count}명에게 ${res.amount}코인을 보냈어요.` : action === 'move' ? `${res.count}명을 ${res.class_name}(으)로 옮겼어요.` : `${res.count}명에게 공지를 보냈어요.`);
      }
      await stChanged(res.ids || ids, { boot: action === 'move' && !teacherAllView(A) });
    } catch (err) { toast(err.message); buttonBusy(b, false); }
    return;
  }
  const patch = async (id, body, msg) => {
    buttonBusy(b);
    try { await api('/students/' + encodeURIComponent(id), body, 'PATCH'); forgetStudentDetail(id); toast(msg); A.stRename = ''; await stChanged([id], { boot: !teacherAllView(A) }); }
    catch (err) { toast(err.message); buttonBusy(b, false); }
  };
  if (d.stMove) { const school_id = $('#st2-mv-school')?.value, class_name = $('#st2-mv-class')?.value; A.stMvSchool = ''; A.stMvClass = ''; return patch(d.stMove, { school_id, class_name }, '반 · 학교를 옮겼어요.'); }
  if (d.stReset) { if (!confirm('이 학생의 비밀번호를 처음 비밀번호(12345678)로 초기화할까요?\n열려 있던 로그인은 끊겨요.')) return; return patch(d.stReset, { password: '12345678' }, '비밀번호를 12345678로 초기화했어요.'); }
  if (d.stPw) { const pw = $('#st2-pw')?.value || ''; if (pw.length < 8) return toast('비밀번호는 8자 이상으로 적어 주세요.'); return patch(d.stPw, { password: pw }, '비밀번호를 바꿨어요.'); }
  if (d.stRenameOpen) { A.stRename = A.stRename === d.stRenameOpen ? '' : d.stRenameOpen; renderKeepScroll(); if (A.stRename) $('#st2-rename')?.focus(); return; }
  if (d.stRename) { const name = ($('#st2-rename')?.value || '').trim(); if (name.length < 2) return toast('이름을 2자 이상 적어 주세요.'); return patch(d.stRename, { display_name: name }, '이름을 바꿨어요.'); }
  if (d.stActive) { const on = d.stActive === 'on'; if (!on && !confirm('이 학생을 숨길까요?\n학생은 로그인할 수 없고, 기록은 그대로예요. 언제든 다시 보이게 할 수 있어요.')) return; return patch(d.id, { active: on }, on ? '다시 보이게 했어요.' : '학생을 숨겼어요.'); }
  if (d.stDelete) {
    if (!confirm('이 학생 계정을 삭제할까요?\n연습 기록과 시험 기록도 함께 삭제됩니다.')) return;
    buttonBusy(b);
    try { await api('/students/' + encodeURIComponent(d.stDelete), {}, 'DELETE'); stSel().delete(d.stDelete); A.stOpen = ''; toast('학생 계정을 삭제했어요.'); await stChanged([d.stDelete], { boot: !teacherAllView(A) }); }
    catch (err) { toast(err.message); buttonBusy(b, false); }
    return;
  }
  return false;
}
// V13.261 선생님 화면 2.0 ④ 수업 마법사(modules/teacher-class.js) · 결과(modules/teacher-results.js)의 버튼.
// 마법사는 예전 시험 만들기 · 과제 만들기와 같은 요청(POST /exams · /assignments)을 한 번 보낸다. 결과는 보기 GET만(1분 캐시),
// 미응시 학생 응원 코인은 ③의 여러 명 처리(POST /teacher/students/bulk 한 번, 60명까지)를 쓴다.
const CHEER_NOTE = '같이 시험 봐요! 선생님 응원 코인이에요';
async function classResultsAction(b, d) {
  if (d.wzOpen) { wizardState(A, d.wzOpen); if (A.tab !== 'class') { A.tab = 'class'; render(); window.scrollTo(0, 0); } else renderKeepScroll(); return; }
  if (Object.keys(d).some(k => k.startsWith('wz')) && !A.wz) return false;
  const w = A.wz;
  const ranges = () => getRanges(A, A.school, wizardGrade(w));
  if (d.wzStep) {
    const n = Number(d.wzStep);
    if (n >= 2 && !targetOptions(A, w).includes(w.class_name)) return toast('대상을 먼저 골라 주세요.');
    if (n === 3 && !wizardRanges(A, w).selected.length) return toast('범위를 하나 이상 골라 주세요.');
    w.step = n; renderKeepScroll(); $('#wz')?.scrollIntoView({ block: 'nearest' }); return;
  }
  if (d.wzSchool) { Object.assign(w, { step: 1, class_name: '', period: '' }); return chooseTeacherScope(d.wzSchool); }
  if (d.wzClass !== undefined) { w.class_name = d.wzClass; w.period = ''; A.examFormDirty = true; renderKeepScroll(); return; }
  if (d.wzPeriod !== undefined) { w.period = d.wzPeriod; renderKeepScroll(); return; }
  if (d.wzRange || d.wzRanges) {
    const info = ranges(), picked = new Set(info.selected);
    if (d.wzRange) { if (picked.has(d.wzRange)) picked.delete(d.wzRange); else picked.add(d.wzRange); }
    else {
      const groups = periodGroups(A, info.codes), group = groups.find(g => g.period === (w.period || null)) || groups[0];
      for (const code of group?.codes || []) { if (d.wzRanges === 'all') picked.add(code); else picked.delete(code); }
    }
    A.ranges[info.key] = info.codes.filter(code => picked.has(code));
    A.examFormDirty = true; savePreferences(); renderKeepScroll(); return;
  }
  if (d.wzKind) { setKind(A, d.wzKind); renderKeepScroll(); return; }
  if (d.wzCount) { w.question_count = d.wzCount; A.examFormDirty = true; renderKeepScroll(); return; }
  if (d.wzTarget) { w.target_questions = Number(d.wzTarget); A.examFormDirty = true; renderKeepScroll(); return; }
  if (d.wzType) { w.exam_type = d.wzType; A.examFormDirty = true; renderKeepScroll(); return; }
  if (d.wzSubmit !== undefined) {
    const { path, body } = wizardPayload(A, w);
    const error = msg => { const box = $('#wz-error'); if (box) box.textContent = msg; else toast(msg); };
    if (!body.range_codes.length) return error('범위를 하나 이상 골라 주세요.');
    if (path === '/exams' && !(body.available_at < body.due_at)) return error('시작 시간은 마감 시간보다 빨라야 해요.');
    buttonBusy(b);
    try {
      const made = await api(path, body);
      A.wz = null; A.examFormDirty = false; forgetResults();
      await refresh(); render();
      toast(path === '/exams' ? `"${made.title}" 시험을 학생에게 배정했어요.` : `"${made.title}" 과제를 배정했어요.`);
    } catch (err) { error(err.message); buttonBusy(b, false); }
    return;
  }
  if (d.rsSel) { A.rsSel = d.rsSel; A.rsCheer = ''; renderKeepScroll(); if (matchMedia('(max-width:860px)').matches) $('.rs-main')?.scrollIntoView({ block: 'start' }); return; }
  if (d.rsOlder !== undefined) { A.rsOlder = (Number(A.rsOlder) || 0) + 1; renderKeepScroll(); return; }
  if (d.rsGo) { A.rsSel = d.rsGo; A.rsCheer = ''; A.tab = 'results'; render(); window.scrollTo(0, 0); return; }
  if (d.rsCheer !== undefined) { A.rsCheer = d.rsCheer && A.rsCheer !== d.rsCheer ? d.rsCheer : ''; renderKeepScroll(); return; }
  if (d.rsAmt) { A.rsCheerAmt = Number(d.rsAmt); renderKeepScroll(); return; }
  if (d.rsSend) {
    const ids = d.rsSend === '__absent' ? [...(A.rsAbsent || [])] : [d.rsSend];
    if (!ids.length) return;
    const amount = CHEER_COINS.includes(A.rsCheerAmt) ? A.rsCheerAmt : 30;
    buttonBusy(b);
    try {
      const res = await apiOnce('/teacher/students/bulk', { action: 'coin', student_ids: ids, amount, note: CHEER_NOTE });
      A.rsCheer = '';
      toast(`${res.display_name}에게 응원 코인 ${res.amount}개를 보냈어요. 학생 홈 화면 선물 상자에 들어가요.`);
      for (const id of res.ids || ids) forgetStudentCard(id);
      staleTeacherOverview(); renderKeepScroll();
    } catch (err) { toast(err.message); buttonBusy(b, false); }
    return;
  }
  return false;
}
// 마법사 칸(이름 · 시간 · 기간 · 통과 점수 · 횟수 · 결과 공개 · 직접 적는 문제 수): 쓰는 동안은 기억만, 다 쓰면(change) 아래 합계를 다시 그린다.
function bindWizardFields() {
  for (const input of $$('[data-wz-field]')) {
    const store = () => { if (!A.wz) return; A.wz[input.dataset.wzField] = input.type === 'checkbox' ? input.checked : input.value; A.examFormDirty = true; };
    input.addEventListener('input', store);
    input.addEventListener('change', () => { store(); if (input.dataset.wzField === 'target_questions') renderKeepScroll(); });
  }
}
// 표의 줄(버튼 밖)을 눌러도 상세 창이 열리고, 폰 시트 뒤 어두운 곳을 누르면 닫힌다. "기록 더 보기" 펼침은 기억한다.
$('#app').addEventListener('click', event => {
  if (A.data?.profile?.role !== 'teacher' || event.target.closest('button, a, input, select, textarea, summary, label')) return;
  const dim = event.target.closest('.st2-dim[data-st-close]');
  if (dim) return stShut();
  const row = event.target.closest('tr[data-st-row]');
  if (row) stOpen(row.dataset.stRow);
});
$('#app').addEventListener('toggle', event => { if (event.target.matches?.('[data-st-fold]')) A.stFold = event.target.open; }, true);
document.addEventListener('keydown', event => { if (event.key === 'Escape' && A.stOpen && A.data?.profile?.role === 'teacher' && !document.querySelector('#modal-root .modal')) stShut(); });
const partyNew = () => partyCreateModal(A, party => { window.scrollTo(0, 0); openPartyTv(A, party, () => leaveTo()); });
const SCHOOL_ACTIONS = { 'add-student': ['학생 등록', () => addStudent()], notice: ['공지 보내기', () => noticeModal()], gift: ['코인 선물', () => giftModal([])], 'party-new': ['교실 게임', () => partyNew()] };
// 전체 보기에서 학교가 필요한 기능(학생 등록 · 공지 · 코인 선물 · 교실 게임): 학교를 고르면 그 학교 화면으로 가서 바로 연다.
function pickSchoolModal(action) {
  const [label, run] = SCHOOL_ACTIONS[action] || [];
  if (!run) return;
  const schools = A.data.all_schools?.length ? A.data.all_schools : A.data.schools;
  const close = modal(`<h2>어느 학교에서 할까요?</h2><p>${esc(label)}: 학교마다 따로 해요. 학교를 고르면 그 학교 화면으로 가서 바로 열려요.</p><div class="tt-pick-list">${schools.map(s => `<button type="button" data-pick-go="${esc(s.id)}"><b>${esc(s.name)}</b><small>${divisionShort(s.division)}</small>${icon('chevron')}</button>`).join('')}</div>`, label);
  $$('[data-pick-go]').forEach(btn => btn.onclick = () => { close(); chooseTeacherScope(btn.dataset.pickGo, run); });
}
function requestTeacherContextSwitch(kind, value, input) {
  const currentValue = kind === 'division' ? A.data.profile.active_division : A.data.profile.active_school_id;
  if (value === currentValue) return;
  if (A.tab === 'exam-create' && A.examFormDirty) {
    input.value = currentValue;
    const close = modal(`<h2>작성 중인 시험 설정이 있어요.</h2><p>부서나 학교를 바꾸면 지금 작성한 시험 설정은 취소됩니다.</p><button class="btn primary full" id="discard-and-switch">작성 취소 후 전환</button><button class="btn full" id="keep-editing">계속 작성</button>`, '관리 화면 전환');
    $('#keep-editing').onclick = close;
    $('#discard-and-switch').onclick = () => { close(); performTeacherContextSwitch(kind, value); };
    return;
  }
  performTeacherContextSwitch(kind, value);
}
$('#app').addEventListener('change', event => {
  const input = event.target;
  if (input.id === 'teacher-division') {
    requestTeacherContextSwitch('division', input.value, input);
    return;
  }
  if (input.id === 'teacher-school') {
    requestTeacherContextSwitch('school', input.value, input);
    return;
  }
  if (input.dataset.range) {
    const grade = input.dataset.rangeGrade || null;
    const info = getRanges(A, A.school, grade);
    const values = new Set(info.selected);
    if (input.checked) values.add(input.dataset.range); else values.delete(input.dataset.range);
    A.ranges[info.key] = [...values];
    A.assignmentId = null;
    // V13.253 공용 단원을 넣거나 빼면 [전체] [표제어만] [파생어만] 줄이 생기거나 없어질 수 있어 다시 그린다.
    if (isSharedCode(A, input.dataset.range)) { savePreferences(); renderKeepScroll(); return; }
    if (grade && $('#scope-count')) $('#scope-count').textContent = `${values.size}개 범위 · ${selectedCount(A, grade)}개 단어`;
    else updateRangeSummary(A);
    savePreferences();
  }
  if (input.id === 'vocab-grade') { A.vocabGrade = input.value; A.vocabLimit = 0; $('#vocab-table').innerHTML = vocabTable(A); return; }
  // V13.260 학생 상세 창 · 띠의 고르기 칸: 고른 값을 기억하고 다시 그린다(학교를 바꾸면 반 목록도 그 학교 것으로).
  if (input.id === 'st2-mv-school') { A.stMvSchool = input.value; A.stMvClass = ''; renderKeepScroll(); return; }
  if (input.id === 'st2-mv-class') { A.stMvClass = input.value; renderKeepScroll(); return; }
  if (input.id === 'st2-bulk-school') { A.stMoveSchool = input.value; A.stMoveClass = ''; renderKeepScroll(); return; }
  if (input.id === 'st2-bulk-class') { A.stMoveClass = input.value; renderKeepScroll(); return; }
  if (input.id === 'results-class') { A.resultsClass = input.value; A.resultsLimit = 30; renderKeepScroll(); }
});
function bindPageForms() {
  $('#student-search')?.addEventListener('input', e => { A.search = e.target.value; A.stLimit = 0; rerenderKeepFocus(); });
  // V13.260 학생 상세 창 · 띠: 쓰는 글자는 기억만 한다(다시 그려도 남게).
  $('#st2-memo')?.addEventListener('input', e => { A[A.stNoteEdit ? 'stNoteEditText' : 'stNote'] = e.target.value; const n = $('#st2-memo-count'); if (n) n.textContent = `${e.target.value.length} / ${NOTE_MAX}`; }); // V13.277 선생님 메모
  for (const [sel, key] of [['#st2-coin-note', 'stCoinNote'], ['#st2-bulk-note', 'stBulkNote'], ['#st2-bulk-text', 'stBulkText']]) $(sel)?.addEventListener('input', e => { A[key] = e.target.value; });
  $('#vocab-search')?.addEventListener('input', e => { A.vocabSearch = e.target.value; A.vocabLimit = 0; $('#vocab-table').innerHTML = vocabTable(A); });
  $('#results-search')?.addEventListener('input', e => {
    A.resultsQuery = e.target.value; A.resultsLimit = 30;
    clearTimeout(bindPageForms.resultsTimer);
    bindPageForms.resultsTimer = setTimeout(() => {
      renderKeepScroll();
      const box = $('#results-search'); if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
    }, 180);
  });
  bindWizardFields(); // V13.261 시험 · 과제 마법사 칸(예전 #exam-form)
}
async function logout() {
  // V13.265 이 폰의 알림 주소를 같이 보내 서버가 지운다(다음에 로그인한 학생에게 앞 학생 알림이 가지 않게). 1.5초 안에 못 읽으면 그냥 나간다.
  const sub = await Promise.race([currentPushSubscription().catch(() => null), new Promise(resolve => setTimeout(resolve, 1500, null))]);
  await api('/logout', sub?.endpoint ? { push_endpoint: sub.endpoint } : {}); pushChecked = ''; A.pushHere = false; clearInterval(poll); clearTeacherAdmin(); clearMoveRequests(); forgetScreens(); leaveListen(); A.listenLater = null; leaveSession(); A.data = null; A.ranges = {}; A.style = null; A.examForm = null; A.examFormDirty = false; A.teacherAll = undefined; A.scopeClass = ''; A.startStep = ''; clearTeacherOverview(); clearTeacherTodo(); A.todoDone = null; $('#modal-root').innerHTML = ''; loginView(); }
// ---------- V13.259 오늘 할 일 카드에서 바로 처리 ----------
const todoScope = () => scopedTodo(A, teacherAllView(A), teacherAllView(A) ? '' : scopeClass(A));
const todoSchools = list => [...new Set(list.map(r => r.school_id))];
// 뜻 이의신청: 인정(같은 답 모두 정답 + 허용 뜻 저장) · 거절(같은 답 모두 오답 유지) · 이 학생만(이번 답안만 정답). 한 묶음씩 넘어간다.
async function todoDispute(action, id, button) {
  if (!['approve_global', 'approve_once', 'reject'].includes(action)) return;
  buttonBusy(button);
  try {
    const result = await api('/meaning-disputes/' + encodeURIComponent(id) + '/resolve', { action }, 'PATCH');
    const done = new Set([id]);
    if (action !== 'approve_once') for (const item of A.data.meaning_disputes || []) if (item.status === 'pending' && item.word_id === result.dispute?.word_id && item.answer_normalized === result.dispute?.answer_normalized) done.add(item.id);
    for (const item of A.data.meaning_disputes || []) if (done.has(item.id)) item.status = action === 'approve_global' ? 'approved_global' : action === 'approve_once' ? 'approved_once' : 'rejected';
    patchTodo(t => { t.disputes = t.disputes.filter(g => g.id !== id); });
    staleTodo();
    if (!todoScope()?.disputes.length) markTodoDone(A, 'disputes');
    renderKeepScroll();
    toast(action === 'approve_global' ? `정답으로 인정했어요${result.regraded ? ` · ${result.regraded}건 다시 채점` : ''}.` : action === 'approve_once' ? '이 학생 답만 정답으로 인정했어요.' : '오답으로 유지했어요.');
  } catch (err) { toast(err.message); buttonBusy(button, false); }
}
// 새 가입 반 확인 · 끝난 시험 결과 보기 · 쉰 학생 이름 보기: 지금 보이는 학교만 "처리함"으로 표시(내 프로필의 학교별 작은 칸).
async function todoDone(kind, button) {
  const key = { signups: 'signups', tests: 'tests', idle: 'idle' }[kind];
  const t = todoScope();
  if (!key || !t) return;
  const schools = todoSchools(t[key]);
  if (!schools.length) return;
  buttonBusy(button);
  try { await api('/teacher/todo/done', { kind: key, school_ids: schools }); }
  catch (err) { toast(err.message); buttonBusy(button, false); return; }
  patchTodo(x => { x[key] = x[key].filter(r => !schools.includes(r.school_id)); });
  staleTodo();
  markTodoDone(A, key);
  if (key === 'signups') { renderKeepScroll(); toast('반을 확인했어요. 반을 바꿀 학생은 이름을 눌러 바꿔 주세요.'); return; }
  const go = () => {
    if (key === 'tests') { A.tab = 'results'; A.resultsView = 'sent'; A.resultsLimit = 30; }
    else { A.tab = 'students'; A.studentQuick = 'idle'; A.search = ''; }
    render(); window.scrollTo(0, 0);
  };
  // 결과는 학교마다라, 전체 보기에서 한 학교의 시험이면 그 학교로 간다.
  if (key === 'tests' && teacherAllView(A) && schools.length === 1) return chooseTeacherScope(schools[0], go);
  go();
}
// 응원 코인: 고른 학생(맡은 학교 학생만, 300명까지)에게 10 · 30 · 50 · 100코인. 학교가 여러 곳이어도 한 번에 보낸다.
function cheerModal(ids, fromCard = false) {
  ids = [...new Set(ids)].slice(0, 300);
  if (!ids.length) return toast('응원 코인을 받을 학생이 없어요.');
  const close = modal(`<h2>응원 코인</h2><p>${num(ids.length)}명에게 코인을 보내요. 학생 홈 화면 선물 상자에 들어가요.</p>
    <div class="tt-seg t2-cheer-amt" role="radiogroup" aria-label="코인 수">${[10, 30, 50, 100].map(n => `<button type="button" role="radio" data-cheer-amt="${n}" aria-checked="${n === 30}" class="${n === 30 ? 'on' : ''}">${n}</button>`).join('')}</div>
    <label class="field"><span>한마디(학생에게 보여요)</span><input id="cheer-note" maxlength="60" value="보고 싶어요! 다시 같이 공부해요"></label>
    <button type="button" class="btn primary full" id="cheer-send">${icon('gift')} 보내기</button>`);
  let amount = 30;
  $$('[data-cheer-amt]').forEach(btn => btn.onclick = () => { amount = Number(btn.dataset.cheerAmt); $$('[data-cheer-amt]').forEach(x => { const on = x === btn; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); });
  $('#cheer-send').onclick = async () => {
    const btn = $('#cheer-send');
    buttonBusy(btn);
    try {
      const r = await apiOnce('/teacher/todo/cheer', { student_ids: ids, amount, note: $('#cheer-note').value });
      close();
      if (fromCard) { patchTodo(x => { x.idle = x.idle.filter(row => !r.school_ids.includes(row.school_id)); }); markTodoDone(A, 'idle'); }
      staleTodo();
      renderKeepScroll();
      toast(`${num(r.sent)}명에게 응원 코인 ${num(r.amount)}개를 보냈어요.`);
    } catch (err) { toast(err.message); buttonBusy(btn, false); }
  };
}
async function resolveDispute(id, action, button) {
  const messages = {
    approve_global: '이 표현을 모든 학생의 정답으로 인정할까요? 허용 뜻 DB에 저장되고 같은 이의제기가 자동 재채점됩니다.',
    approve_once: '이 학생의 답안만 이번에 정답으로 인정할까요?',
    reject: '같은 표현의 대기 중 이의제기를 오답으로 유지할까요?'
  };
  if (!confirm(messages[action])) return;
  buttonBusy(button);
  try {
    const result = await api('/meaning-disputes/' + id + '/resolve', { action }, 'PATCH');
    await refresh(); render();
    toast(action === 'approve_global' ? `허용 뜻에 저장하고 ${result.regraded || 0}건 재채점했어요.` : action === 'approve_once' ? '이번 답안을 정답으로 재채점했어요.' : '오답으로 유지했어요.');
  } catch (err) { toast(err.message); buttonBusy(button, false); }
}
function accountModal() {
  const p = A.data.profile;
  const close = modal(`<h2>${esc(p.display_name)}</h2><p>${esc(p.class_name)} · ${esc(p.role === 'teacher' ? (p.active_school || 'SUMUS') : (p.school || 'SUMUS'))}<br>${esc(p.username)}</p>
    ${p.role === 'student'
      ? `<div class="sumus-detail-section"><h3>학교 소속</h3><div class="locked-school">${icon('shield')}<div><b>${esc(p.school || '학교 미설정')}</b><small>학교 변경은 선생님이 관리합니다.</small></div></div><p class="sumus-account-note">다른 학교 시험이나 학습 범위가 섞이지 않도록 학교 소속은 학생이 직접 변경할 수 없어요.</p></div>`
      : `<div class="sumus-detail-section"><h3>비밀번호 변경</h3><form id="teacher-password-form"><label class="field"><span>현재 비밀번호</span><input name="current_password" type="password" autocomplete="current-password" required></label><label class="field"><span>새 비밀번호</span><input name="new_password" type="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="8자 이상" required></label><label class="field"><span>새 비밀번호 확인</span><input name="confirm_password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><div id="teacher-password-error" class="form-error" role="alert"></div><button class="btn primary full" type="submit">비밀번호 변경</button></form><p class="sumus-account-note">변경 후 현재 기기를 제외한 기존 로그인 세션은 종료됩니다.</p></div>${startOn(A) ? '' : `<button type="button" class="btn secondary full" id="start-again">${icon('check')} 처음 안내 다시 보기</button>`}`}
    ${screenSettings(A)}
    <button class="btn full" id="account-logout" style="margin-top:10px">로그아웃</button>`, '내 계정');
  $('#account-logout').onclick = logout;
  // V13.276 첫 로그인 안내 다시 보기(이미 쓰던 선생님도 여기서 켤 수 있다).
  $('#start-again')?.addEventListener('click', async event => {
    const button = event.currentTarget; buttonBusy(button);
    try { await sendStart(A, { again: true }); close(); A.startStep = ''; A.tab = 'dashboard'; render(); window.scrollTo(0, 0); }
    catch (err) { toast(err.message); buttonBusy(button, false); }
  });
  $('#teacher-password-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const error = $('#teacher-password-error');
    error.textContent = '';
    if (values.new_password !== values.confirm_password) return error.textContent = '새 비밀번호 확인이 일치하지 않습니다.';
    const button = $('[type="submit"]', form);
    buttonBusy(button);
    try {
      await api('/profile/password', { current_password: values.current_password, new_password: values.new_password }, 'PATCH');
      form.reset();
      toast('선생님 비밀번호를 변경했어요.');
    } catch (err) {
      error.textContent = err.message;
    } finally {
      buttonBusy(button, false);
    }
  });
}
function localDateTime(value) {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
// V13.264 선생님 과제: 예전 [과제] 버튼이 하던 일(그 범위의 단어 학습 화면 열기)은 "먼저 단어 외우기"로 남겼다.
function memorizeAssignment(task) { A.school = task.school; /* V13.253 공용 단원 'DAY 06@d'는 범위 'DAY 06' + 파생어만으로 */ const kinds = (task.range_codes || []).map(code => /@([hd])$/.exec(String(code))?.[1]).filter(Boolean); if (kinds.length) A.wordKind = kinds[0]; A.ranges[task.school] = [...new Set((task.range_codes || []).map(code => String(code).replace(/@[hd]$/, '')))]; A.memorizeRange = String(A.ranges[task.school][0] || A.memorizeRange || ''); if (gradeBooks(A.data.profile.division)) A.middleRange = A.memorizeRange; A.assignmentId = task.id; A.studyView = 'vocab'; A.tab = 'practice'; render(); window.scrollTo(0, 0); }
// 과제 연습은 과제 범위 그대로 시작해야 서버가 과제로 센다(assignment_id). 하던 연습이 있으면 서버가 그 연습을 돌려준다.
async function startAssignment(task, mode, target, button, close) {
  buttonBusy(button);
  try {
    const run = await api('/practice/start', { range_codes: task.range_codes, mode, run_mode: 'practice', exam_style: true, target, assignment_id: task.id });
    close(); A.data.active_practice = run.id;
    if (run.resumed_existing) toast('하던 연습이 있어서 그 연습을 먼저 이어서 해요.');
    await resumeActivePractice();
  } catch (err) { toast(err.message); buttonBusy(button, false); }
}
function examMenuModal(id) {
  const exam = A.data.exams.find(item => item.id === id);
  if (!exam) return toast('시험을 찾을 수 없어요.');
  const hasAttempts = A.data.attempts.some(a => a.exam_id === id);
  const close = modal(`<h2>시험 운영</h2><p><b>${esc(exam.title)}</b><br>${esc(exam.school)} · ${esc(examTargetLabel(exam.class_name))}</p>
    <div class="exam-menu-actions">
      <button class="btn full" id="exam-menu-toggle">${exam.active ? '배정 중지' : '다시 배정'}</button>
      <button class="btn full" id="exam-menu-clone">수정본으로 복제</button>
      <button class="btn full sumus-danger" id="exam-menu-delete" ${hasAttempts ? 'disabled' : ''}>시험 삭제</button>
    </div>
    ${hasAttempts ? '<p class="sumus-account-note">응시 기록이 있는 시험은 삭제할 수 없어요. 문제 구성을 바꾸려면 수정본으로 복제하세요.</p>' : ''}`, '시험 운영');
  $('#exam-menu-toggle').onclick = async event => {
    const pressed = event.currentTarget; buttonBusy(pressed);
    try { await api('/exams/' + id, { active: !exam.active }, 'PATCH'); close(); await refresh(); render(); toast(exam.active ? '시험 배정을 중지했어요.' : '시험을 다시 배정했어요.'); }
    catch (err) { toast(err.message); buttonBusy(pressed, false); }
  };
  $('#exam-menu-clone').onclick = async event => {
    const pressed = event.currentTarget; buttonBusy(pressed);
    try {
      const copy = await api('/exams/' + id + '/clone', {}, 'POST');
      close(); await refresh(); render(); toast('수정본을 만들었어요. 내용을 확인해 저장해주세요.'); examEditModal(copy.id);
    } catch (err) { toast(err.message); buttonBusy(pressed, false); }
  };
  $('#exam-menu-delete').onclick = async event => {
    if (!confirm('이 시험을 삭제할까요?')) return;
    const pressed = event.currentTarget; buttonBusy(pressed);
    try { await api('/exams/' + id, {}, 'DELETE'); close(); await refresh(); render(); toast('시험을 삭제했어요.'); }
    catch (err) { toast(err.message); buttonBusy(pressed, false); }
  };
}
function examEditModal(id) {
  const exam = A.data.exams.find(item => item.id === id);
  if (!exam) return toast('시험을 찾을 수 없어요.');
  const locked = A.data.attempts.some(a => a.exam_id === id);
  const { codes, words, count } = getRanges(A, A.school, examRangeGrade(exam.class_name));
  // V13.253 공용 단원은 저장된 이름('DAY 01@h' 표제어만)을 그대로 남긴다.
  const stored = code => exam.range_codes.find(c => c === code || String(c).startsWith(code + '@'));
  const rangeChecks = periodFolders(A, codes, { wrap: 'teacher-range', bare: true, selected: exam.range_codes.map(c => String(c).replace(/@[hd]$/, '')), count, option: code => `<label class="range-option"><input type="checkbox" name="range_code" value="${esc(stored(code) || code)}" ${stored(code) ? 'checked' : ''} ${locked ? 'disabled' : ''}><span>${esc(isSharedCode(A, code) ? rangeLabel(A.school, stored(code) || code) : code)}<small>${count(stored(code) || code)}개 단어</small></span></label>` });
  const typeOptions = Object.entries(EXAM_TYPES).map(([key, type]) => `<option value="${key}" ${exam.exam_type === key ? 'selected' : ''}>${esc(type.label)}</option>`).join('');
  const classOptions = [...new Set([...examTargetOptions(), exam.class_name])].map(name => `<option value="${esc(name)}" ${name === exam.class_name ? 'selected' : ''}>${esc(examTargetLabel(name))}</option>`).join('');
  const close = modal(`<h2>시험 수정</h2><p>${esc(exam.school)} · ${locked ? '응시 기록 있음' : '아직 응시 기록 없음'}</p>
    ${locked ? '<div class="edit-lock-note">학생 응시 기록이 있어 <b>시험명 · 마감시간 · 결과공개 · 배정상태</b>만 수정할 수 있어요. 범위나 문제 구성을 바꾸려면 수정본으로 복제하세요.</div>' : ''}
    <form id="exam-edit-form">
      <label class="field"><span>시험 이름</span><input name="title" value="${esc(exam.title)}" required maxlength="120"></label>
      <div class="form-columns">
        <label class="field"><span>대상</span><select name="class_name" ${locked ? 'disabled' : ''}>${classOptions}</select></label>
        <label class="field"><span>시험 유형</span><select name="exam_type" ${locked ? 'disabled' : ''}>${typeOptions}</select></label>
        <label class="field"><span>문제 수</span><input name="question_count" type="number" min="1" max="${Math.max(words.length, codes.reduce((n, c) => n + count(c), 0))}" value="${exam.question_count}" ${locked ? 'disabled' : ''}></label>
        <label class="field"><span>제한시간 (분)</span><input name="minutes" type="number" min="1" max="180" value="${Math.round(exam.duration_sec / 60)}" ${locked ? 'disabled' : ''}></label>
        <label class="field"><span>시작 시간</span><input name="available" type="datetime-local" value="${localDateTime(exam.available_at)}" ${locked ? 'disabled' : ''}></label>
        <label class="field"><span>마감 시간</span><input name="due" type="datetime-local" value="${localDateTime(exam.due_at)}" required></label>
        <label class="field"><span>통과 점수</span><input name="passing_score" type="number" min="0" max="100" value="${exam.passing_score}" ${locked ? 'disabled' : ''}></label>
        <label class="field"><span>응시 가능 횟수</span><input name="max_attempts" type="number" min="1" max="10" value="${exam.max_attempts}" ${locked ? 'disabled' : ''}></label>
      </div>
      <div class="step-label">시험 범위</div><div class="teacher-range">${rangeChecks}</div>
      <label class="checkbox-line"><input type="checkbox" name="release_result" ${exam.release_result ? 'checked' : ''}><span>제출 후 결과 공개</span></label>
      <label class="checkbox-line"><input type="checkbox" name="active" ${exam.active ? 'checked' : ''}><span>학생에게 배정</span></label>
      <div id="exam-edit-error" class="form-error" role="alert"></div>
      <button class="btn primary full" type="submit">수정 저장</button>
    </form>`, '시험 수정');
  $('#exam-edit-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget, button = $('[type="submit"]', form);
    const values = Object.fromEntries(new FormData(form));
    const payload = {
      title: values.title,
      ...(values.due === localDateTime(exam.due_at) ? {} : { due_at: new Date(values.due).getTime() }), // V13.264 안 바꾼 마감은 보내지 않는다(끝난 시험도 이름 · 결과 공개를 고칠 수 있게)
      release_result: values.release_result === 'on',
      active: values.active === 'on'
    };
    if (!locked) Object.assign(payload, {
      class_name: values.class_name,
      exam_type: values.exam_type,
      question_count: Number(values.question_count),
      duration_sec: Number(values.minutes) * 60,
      available_at: new Date(values.available).getTime(),
      passing_score: Number(values.passing_score),
      max_attempts: Number(values.max_attempts),
      range_codes: $$('input[name="range_code"]:checked', form).map(input => input.value)
    });
    buttonBusy(button); $('#exam-edit-error').textContent = '';
    try { await api('/exams/' + id, payload, 'PATCH'); close(); await refresh(); render(); toast('시험을 수정했어요.'); }
    catch (err) { $('#exam-edit-error').textContent = err.message; buttonBusy(button, false); }
  };
}
function meaningAliasModal(wordId) {
  // V13.253 공용 단어장 단어는 첫 화면에 없어서 받아 둔 단원이나 이의 신청 줄(단어 · 뜻)에서 찾는다.
  const disputed = (A.data.meaning_disputes || []).find(item => item.word_id === wordId);
  const word = [...A.data.books.flatMap(book => book.words || []), ...loadedSharedWords(A)].find(item => item.id === wordId) || (disputed ? { id: wordId, word: disputed.word, meaning: disputed.meaning } : null);
  if (!word) return toast('단어를 찾을 수 없어요.');
  const aliases = A.data.meaning_aliases?.[wordId] || [];
  const meta = A.data.meaning_alias_meta?.[wordId] || [];
  const sourceLabel = source => source === 'appeal' ? '학생 이의제기로 추가' : source === 'teacher' ? '선생님 추가' : '기존 허용답';
  // V13.258 허용 뜻(모든 학생 채점에 쓰는 단어 데이터)은 관리자만 바꾼다. 선생님은 보기 + 이의제기 처리.
  const canEditAliases = isAdminTeacher(A);
  const aliasRows = aliases.map(alias => {
    const info = meta.find(item => String(item.value) === String(alias));
    return `<div class="meaning-alias-row"><div><strong>${esc(alias)}</strong><small>${esc(sourceLabel(info?.source || 'legacy'))}${info?.created_at ? ' · ' + date(info.created_at) : ''}</small></div>${canEditAliases ? `<button class="text-button danger-text" data-alias-remove="${encodeURIComponent(alias)}">삭제</button>` : ''}</div>`;
  }).join('');
  const close = modal(`<h2>${esc(word.word)}</h2><p>원본 뜻: <b>${esc(word.meaning)}</b></p>
    <div class="sumus-detail-section"><h3>기본 유효답</h3><p class="sumus-account-note">같은 품사의 안전한 형태·동의 표현은 자동 판정합니다. 원본 뜻은 변경하지 않아요.</p></div>
    <div class="sumus-detail-section"><h3>추가 허용 뜻</h3><div class="meaning-alias-list detailed">${aliasRows || '<p class="tiny muted">추가로 승인된 허용 뜻이 없어요.</p>'}</div></div>
    ${canEditAliases ? '' : '<p class="sumus-account-note">허용 뜻은 관리자 선생님이 바꿔요. 학생 이의제기는 단어 → 뜻 이의제기에서 처리할 수 있어요.</p>'}
    ${canEditAliases ? `<form id="meaning-alias-form"><label class="field"><span>새로 인정할 뜻</span><input name="alias" maxlength="80" placeholder="예: 인식하다" required></label><div id="meaning-alias-error" class="form-error"></div><button class="btn primary full" type="submit">선생님 허용 뜻으로 추가</button></form>` : ''}
    ${aliases.length && canEditAliases ? '<button class="text-button full" id="meaning-alias-clear" style="width:100%;margin-top:10px">추가 허용 뜻 전체 초기화</button>' : ''}`, '허용 뜻 관리');
  if ($('#meaning-alias-form')) $('#meaning-alias-form').onsubmit = async event => {
    event.preventDefault(); const button = $('[type="submit"]', event.currentTarget); buttonBusy(button);
    try { await api('/meaning-aliases/' + encodeURIComponent(wordId), { alias: new FormData(event.currentTarget).get('alias') }, 'POST'); close(); await refresh(); render(); toast('선생님 허용 뜻으로 추가했어요.'); }
    catch (err) { $('#meaning-alias-error').textContent = err.message; buttonBusy(button, false); }
  };
  $$('[data-alias-remove]').forEach(button => button.addEventListener('click', async event => {
    const alias = decodeURIComponent(event.currentTarget.dataset.aliasRemove || '');
    if (!confirm(`"${alias}" 허용 뜻만 삭제할까요?`)) return;
    const pressed = event.currentTarget; buttonBusy(pressed);
    try {
      await api('/meaning-aliases/' + encodeURIComponent(wordId) + '/' + encodeURIComponent(alias), {}, 'DELETE');
      close(); await refresh(); render(); toast('선택한 허용 뜻을 삭제했어요.');
    } catch (err) { toast(err.message); buttonBusy(pressed, false); }
  }));
  $('#meaning-alias-clear')?.addEventListener('click', async event => {
    if (!confirm('추가로 등록한 허용 뜻을 모두 지울까요? 기본 유효답은 유지됩니다.')) return;
    const pressed = event.currentTarget; buttonBusy(pressed);
    try { await api('/meaning-aliases/' + encodeURIComponent(wordId), {}, 'DELETE'); close(); await refresh(); render(); toast('추가 허용 뜻을 초기화했어요.'); }
    catch (err) { toast(err.message); buttonBusy(pressed, false); }
  });
}
function parseDelimitedRows(text) {
  const matrix = []; let row = [], cell = '', quoted = false;
  const source = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === ',' && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(cell.trim()); cell = '';
      if (row.some(Boolean)) matrix.push(row); row = [];
    } else cell += ch;
  }
  row.push(cell.trim()); if (row.some(Boolean)) matrix.push(row);
  if (!matrix.length) return [];
  const first = matrix[0].map(value => value.toLowerCase().replace(/\s+/g, ''));
  const isHeader = first.some(value => ['range','range_code','범위','번호','day'].includes(value))
    && first.some(value => ['word','english','영어','단어'].includes(value))
    && first.some(value => ['meaning','korean','뜻','의미'].includes(value));
  if (!isHeader) return matrix.map(values => ({ range_code: values[0], word: values[1], meaning: values.slice(2).join(', ') }));
  const find = names => first.findIndex(value => names.includes(value));
  const rangeIndex = find(['range','range_code','범위','번호','day']);
  const wordIndex = find(['word','english','영어','단어']);
  const meaningIndex = find(['meaning','korean','뜻','의미']);
  return matrix.slice(1).map(values => ({ range_code: values[rangeIndex], word: values[wordIndex], meaning: values[meaningIndex] }));
}
function parseVocabFile(name, text) {
  if (/\.json$/i.test(name)) {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.words)) return parsed.words;
    throw new Error('JSON은 단어 배열 또는 { words: [...] } 형식이어야 합니다.');
  }
  return parseDelimitedRows(text);
}
function vocabImportModal() {
  const classes = importClasses(activeSchoolRef()), school_id = A.data.profile.active_school_id; // V13.275 초등(초5 · 초6)도
  if (!classes.length) return toast('초등부 · 중등부에서 사용할 수 있어요.');
  let rows = [], preview = null;
  const close = modal(`<h2>${divisionShort(A.data.profile.active_division)} 단어 파일 등록</h2><p>${esc(A.school)} ${esc(classes.join('·'))} 단어를 CSV 또는 JSON으로 등록합니다.${A.data.profile.active_division === 'elementary' ? ' 예비중1은 중등과 함께 보는 1800 단어장을 써요.' : ''}</p>
    <div class="sumus-detail-section"><div class="form-columns"><label class="field"><span>학년</span><select id="vocab-import-grade">${classes.map(c => `<option value="${esc(c)}" ${A.vocabGrade === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label class="field"><span>파일</span><input id="vocab-import-file" type="file" accept=".csv,.json,text/csv,application/json"></label></div><p class="sumus-account-note">CSV 열: <b>범위, 영어, 뜻</b> 또는 <b>range, word, meaning</b>. 등록하면 같은 학교·같은 학년의 이전 업로드 단어를 교체합니다.</p></div>
    <div id="vocab-import-preview" class="vocab-import-preview"><p class="tiny muted">파일을 선택하면 등록 전 미리보기가 나옵니다.</p></div>
    <div id="vocab-import-error" class="form-error"></div>
    <button class="btn primary full" id="vocab-import-save" disabled>검수 후 등록하기</button>`, '단어 DB 등록');
  const renderPreview = data => {
    const ranges = data.ranges.map(item => `<span class="pill">${esc(item.range_code)} · ${item.count}개</span>`).join('');
    const sample = data.sample.map(item => `<tr><td>${esc(item.range_code)}</td><td><b>${esc(item.word)}</b></td><td>${esc(item.meaning)}</td></tr>`).join('');
    $('#vocab-import-preview').innerHTML = `<div class="import-summary"><strong>${data.valid}개 등록 가능</strong><span>${data.skipped ? data.skipped + '개 제외' : '오류 없음'}</span></div><div class="import-ranges">${ranges}</div><div class="table-scroll"><table><thead><tr><th>범위</th><th>영어</th><th>뜻</th></tr></thead><tbody>${sample}</tbody></table></div>${data.issues?.length ? `<p class="tiny muted">확인: ${esc(data.issues.slice(0, 3).map(item => item.row + '행 ' + item.message).join(' / '))}</p>` : ''}`;
    $('#vocab-import-save').disabled = !data.valid;
  };
  const previewRows = async () => {
    if (!rows.length) return;
    const error = $('#vocab-import-error'); error.textContent = '';
    $('#vocab-import-save').disabled = true;
    try {
      preview = await api('/vocab-import/preview', { school_id, grade: $('#vocab-import-grade').value, rows }, 'POST');
      renderPreview(preview);
    } catch (err) { error.textContent = err.message; }
  };
  $('#vocab-import-file').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    const error = $('#vocab-import-error'); error.textContent = '';
    try { rows = parseVocabFile(file.name, await file.text()); await previewRows(); }
    catch (err) { rows = []; preview = null; $('#vocab-import-save').disabled = true; error.textContent = err.message; }
  });
  $('#vocab-import-grade').addEventListener('change', previewRows);
  $('#vocab-import-save').addEventListener('click', async event => {
    if (!preview || !rows.length) return;
    if (!confirm(`${A.school} ${preview.grade} 단어 ${preview.valid}개를 등록할까요? 기존 업로드 데이터는 교체됩니다.`)) return;
    const pressed = event.currentTarget; buttonBusy(pressed);
    try {
      const result = await api('/vocab-import/commit', { school_id, grade: preview.grade, rows }, 'POST');
      A.vocabGrade = preview.grade; close(); await refresh(); render();
      toast(`${result.grade} 단어 ${result.count}개를 등록했어요.`);
    } catch (err) { $('#vocab-import-error').textContent = err.message; buttonBusy(pressed, false); }
  });
}
function activeClassOptions() { return schoolClasses(activeSchoolRef()); }
function addStudent() {
  const classOptions = activeClassOptions().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  const close = modal(`<h2>학생 등록</h2><p>${esc(A.school)} 학생 계정을 만듭니다. 아이디와 비밀번호를 학생에게 알려주세요.</p><form id="student-form"><input type="hidden" name="school_id" value="${esc(A.data.profile.active_school_id)}"><div class="form-columns"><label class="field"><span>학생 이름</span><input name="display_name" required maxlength="40"></label><label class="field"><span>반</span><select name="class_name" required>${classOptions}</select></label></div><div class="locked-school">${icon('shield')}<div><b>${esc(A.school)}</b><small>현재 관리 중인 학교</small></div></div><label class="field"><span>아이디</span><input name="username" required pattern="[a-z0-9_.-]{3,40}" placeholder="영문·숫자 3자 이상" autocomplete="off"></label><label class="field"><span>비밀번호</span><input name="password" required minlength="8" maxlength="128" type="password" placeholder="8자 이상" autocomplete="new-password"></label><div id="student-error" class="form-error" role="alert"></div><button class="btn primary full" type="submit">학생 등록하기</button></form>`, '학생 등록');
  $('#student-form').onsubmit = async e => { e.preventDefault(); const b = $('[type="submit"]', e.currentTarget); buttonBusy(b); try { await api('/students', Object.fromEntries(new FormData(e.currentTarget))); close(); await refresh(); render(); toast('학생 계정을 등록했어요.'); } catch (err) { $('#student-error').textContent = err.message; buttonBusy(b, false); } };
}
// V13.214 시험범위 정복(단어 숙련도)은 첫 화면에 없어서 창을 열 때 GET /teacher/student-detail/:id로 받는다.
function exportResults() {
  const safe = value => '"' + String(value ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"';
  const rows = [['학생', '반', '시험', '유형', '점수', '정답 수', '전체', '제출 시간']];
  A.data.attempts.filter(a => a.status === 'submitted').forEach(a => { const p = A.data.profiles.find(p => p.id === a.student_id), e = A.data.exams.find(e => e.id === a.exam_id); rows.push([p?.display_name, p?.class_name, e?.title, EXAM_TYPES[e?.exam_type]?.label, a.score, a.correct, a.total, date(a.submitted_at)]); });
  const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'SUMUS_시험결과.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
// V13.66 coin wallet: balance, today's study coins (80 a day) and where coins come from and go.
// V13.67 today's attendance stamp.
async function attend(button) {
  if (button) button.disabled = true;
  try {
    const res = await api('/attendance/check', {});
    A.data.rewards ||= {};
    A.data.rewards.attendance = res.attendance;
    if (A.data.rewards.gacha) A.data.rewards.gacha.tickets = res.tickets;
    A.data.stats.points_balance = res.points_balance;
    if (res.streak_guard) A.data.stats.streak_guard = res.streak_guard;
    // V13.162 출석하면 몬스터 사냥 공 1개, 도장판 4장마다 황금 공.
    if (res.hunt) A.data.rewards.hunt = res.hunt;
    if (res.claw) A.data.rewards.claw = res.claw;
    renderKeepScroll();
    attendanceMoment(res, () => navigate('arcade'));
    if (res.gold_ball) toast('🌟 출석 도장판 4장을 채워서 황금 공을 받았어요! 놀이터 몬스터 사냥에서 써요.');
  } catch (err) { toast(err.message); if (button) button.disabled = false; }
}
function walletModal() {
  const g = A.data.stats, today = Number(g.today_study_points ?? g.today_reward_points ?? 0), C = STUDY_COINS;
  // V13.142: 학습 보상 이벤트 중에는 하루 학습 코인 한도도 배율만큼(server/reward-events.mjs).
  const ev = A.data.reward_event, cap = ev ? Math.floor(C.cap * Number(ev.multiplier || 1)) : C.cap;
  const close = modal(`<div class="wallet-v1366">
    <div class="wallet-top">${coin()}<div><small>내 코인</small><strong>${num(g.points_balance || 0)}<span>코인</span></strong></div></div>
    <p class="wallet-note"><b>경험치와 코인은 달라요.</b> 경험치는 맞힐수록 쌓여서 레벨·펫 성장·랭킹에 쓰이고, 코인은 모아서 쓰는 돈이에요.</p>
    <div class="wallet-today"><div class="row"><span>오늘 공부로 모은 코인</span><b>${num(today)} / ${cap}</b></div><div class="wallet-bar"><i style="width:${Math.min(100, Math.round(today / cap * 100))}%"></i></div><small class="wallet-rule-v1373">끝까지 풀고, 정답률 ${Math.round(C.min_accuracy * 100)}% 이상일 때 받아요${ev ? ` · 🎉 이벤트 중이라 하루 ${cap}개까지` : ""}</small></div>
    <h3>모으는 법</h3>
    <ul class="wallet-list">
      <li><span>학습 완료 (10·20·30문제)</span><b>+${C.t10}·${C.t20}·${C.t30}</b></li>
      <li><span>100점 (10문제 이상)</span><b>+${C.perfect}</b></li>
      <li><span>추천 학습 · 오늘 첫 학습 (하루 한 번)</span><b>+${C.daily}·${C.first}</b></li>
      <li><span>3일 · 7일 연속 학습</span><b>+${C.streak3}·${C.streak7}</b></li>
      <li><span>칭호 얻기 (등급별)</span><b>+${TITLE_COINS.common}~${TITLE_COINS.legendary}</b></li>
      <li><span>선생님 선물</span><b>선물 상자</b></li>
      <li><span>매일 출석 체크 (7번째는 코인 뽑기권도)</span><b>+${ATTENDANCE_REWARDS[0]}~${ATTENDANCE_REWARDS.at(-1)}</b></li>
      <li><span>선생님 실전시험 (절반 이상 풀기 · 처음 한 번)</span><b>+${EXAM_COINS}</b></li>
      <li><span>로보 연습 대결 (하루 ${BOT_DAILY}판까지)</span><b>+${BOT_TRY_REWARD.coins}~${BOT_WIN_REWARDS.hard.coins}</b></li>
      <li><span>야차전 승리 · 학원 대회 상금</span><b>판돈 · 상금</b></li>
    </ul>
    <h3>쓰는 곳</h3>
    <div class="wallet-actions"><button type="button" class="btn" id="wallet-egg">랜덤 알 <small>${coin()}${num(EGG_PRICE)}</small></button><button type="button" class="btn" id="wallet-yacha">야차전 판돈 <small>${coin()}10·30·50</small></button><button type="button" class="btn" id="wallet-gacha">코인 뽑기 <small>${coin()}${LUCKY_BETS.join('·')}</small></button></div>
  </div>`, '코인 지갑');
  $('#wallet-gacha').onclick = () => { close(); navigate('arcade'); };
  $('#wallet-egg').onclick = () => { close(); openEggShop(A, petChanged); };
  $('#wallet-yacha').onclick = () => { close(); navigate('yacha'); };
}
function bracketModal(id) {
  const t = (A.data.tournaments || []).find(item => item.id === id) || null;
  return openBracket(id, A.data.profile.id, t);
}
// V13.71 teacher: a link for the classroom TV that shows only this bracket, without logging the
// TV in as the teacher (leaving it never lands on the teacher dashboard).
async function tournamentTvLink(id) {
  try {
    const { token } = await api(`/teacher/tournaments/${encodeURIComponent(id)}/tv`, {});
    const url = `${location.origin}/?tv=${encodeURIComponent(token)}`;
    modal(`<h2>교실 TV 링크</h2><p>TV나 교실 컴퓨터의 브라우저에서 이 주소를 열면 <b>로그인 없이 이 대회 대진표만</b> 보여요.</p><ul class="tv-link-notes"><li>대회가 끝나고 하루 뒤 자동으로 만료돼요.</li><li>새 링크를 만들면 이전 링크는 바로 막혀요.</li></ul><div class="tv-link-box"><input id="tv-link" readonly value="${esc(url)}" aria-label="TV 링크"><button type="button" class="btn primary" id="tv-link-copy">복사</button></div>`, 'TV 링크');
    $('#tv-link').onfocus = e => e.target.select();
    $('#tv-link-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. TV 브라우저 주소창에 붙여 넣으세요.'); }
      catch { $('#tv-link').select(); toast('주소를 길게 눌러 복사해 주세요.'); }
    };
  } catch (err) { toast(err.message); }
}
// V13.73 teacher: coins as a gift to one student, a class or everyone, with a short note. The
// student opens a gift box on the next visit to the home screen.
function giftModal(preset = []) {
  const students = A.data.profiles.filter(s => s.active !== false && !s.preview_owner_id).sort((a, b) => String(a.class_name).localeCompare(String(b.class_name), 'ko') || a.display_name.localeCompare(b.display_name, 'ko'));
  const classes = [...new Set(students.map(s => s.class_name).filter(Boolean))];
  // V13.218 `pet`: 선생님이 고른 펫. owners는 그 펫을 이미 가진 학생 id(보기 전용 GET으로 받는다).
  const st = { kind: 'coins', target: preset.length ? 'pick' : 'class', cls: classes[0] || '', picked: new Set(preset), amount: GIFT_AMOUNTS[1], q: '', pet: '', pq: '', owners: null };
  const count = () => st.target === 'all' ? students.length : st.target === 'class' ? students.filter(s => s.class_name === st.cls).length : st.picked.size;
  const sent = A.data.gifts_sent || [];
  const close = modal(`<div class="gift-modal-v1373">
    <h2>${icon('gift')} 선생님 선물</h2>
    <div class="segment gift-kind" role="group" aria-label="선물 종류"><button type="button" data-gk="coins">${coin()} 코인</button><button type="button" data-gk="egg">🥚 선생님 알</button><button type="button" data-gk="pet">🐾 펫 고르기</button></div>
    <p class="gift-kind-copy" id="gift-kind-copy"></p>
    <div class="gift-label">누구에게</div>
    <div class="segment gift-target" role="group" aria-label="선물 받을 학생">${[['pick', '학생 고르기'], ['class', '반 전체'], ['all', `${esc(A.school)} 전체`]].map(([k, l]) => `<button type="button" data-gt="${k}">${l}</button>`).join('')}</div>
    <div id="gift-target-box"></div>
    <div class="gift-egg-odds" id="gift-egg-odds" hidden>
      <div class="gift-egg-art" aria-hidden="true">${uiArt('epic-egg')}</div>
      <ul><li><b>기본 펫</b><span>${GIFT_EGG_ODDS.basic}%</span></li><li class="epic"><b>영웅 펫</b><span>${GIFT_EGG_ODDS.epic}%</span></li><li class="legend"><b>전설 펫</b><span>${GIFT_EGG_ODDS.legendary}%</span></li></ul>
      <small>학생이 아직 없는 펫만 나와요(겹치지 않아요). 받은 알은 <b>내 펫</b>에 들어가요. 펫을 모두 모은 학생은 ${num(GIFT_EGG_FULL_COINS)}코인을 받아요. 전설 펫은 한 학생에 한 마리까지예요.</small>
    </div>
    <div class="gift-pet-box" id="gift-pet-box" hidden>
      <div class="gift-label">어떤 펫</div>
      <div class="gift-pet-picked" id="gift-pet-picked"></div>
      <div class="search gift-search">${icon('search')}<input id="gift-pq" placeholder="펫 이름 검색" autocomplete="off" aria-label="펫 이름 검색"></div>
      <div class="gift-pets" id="gift-pets"></div>
    </div>
    <div class="gift-label gift-coins-only">얼마나</div>
    <div class="gift-amounts gift-coins-only">${GIFT_AMOUNTS.map(n => `<button type="button" class="gift-amount" data-ga="${n}">${coin()}${n}</button>`).join('')}</div>
    <label class="gift-custom gift-coins-only"><span>직접 입력</span><input id="gift-amount" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${String(GIFT_MAX).length}" autocomplete="off" value="${st.amount}" aria-label="선물할 코인 수 (1~${GIFT_MAX})"><b>코인</b><small>1~${num(GIFT_MAX)}</small></label>
    <label class="field gift-note"><span>한마디 (선택)</span><input id="gift-note" maxlength="${GIFT_NOTE_MAX}" placeholder="예: 이번 주 정말 열심히 했어요!" autocomplete="off"></label>
    <button type="button" class="btn primary full" id="gift-send"></button>
    ${sent.length ? `<details class="gift-sent"><summary>최근 보낸 선물 ${sent.length}건</summary><ul>${sent.map(g => `<li><span><b>${esc(g.label)}</b>${g.note ? `<small>“${esc(g.note)}”</small>` : ''}</span><span>${g.kind === 'egg' ? '🥚 선생님 알' : g.kind === 'pet' ? `🐾 ${esc(g.pet_name || CHARACTERS[g.pet_key]?.ko || '')} 펫` : `${coin()}${num(g.amount)}`} × ${num(g.count)}명<small>${date(g.at)}</small></span></li>`).join('')}</ul></details>` : ''}
  </div>`, '선생님 선물');
  const drawTarget = () => {
    $$('[data-gt]').forEach(b => b.classList.toggle('selected', b.dataset.gt === st.target));
    const box = $('#gift-target-box');
    if (st.target === 'class') box.innerHTML = `<div class="gift-classes">${classes.map(c => `<button type="button" class="yb-chip ${c === st.cls ? 'on' : ''}" data-gc="${esc(c)}">${esc(c)} <small>${students.filter(s => s.class_name === c).length}명</small></button>`).join('')}</div>`;
    else if (st.target === 'all') box.innerHTML = `<p class="gift-all-note">${esc(A.school)} 활성 학생 <b>${students.length}명</b> 모두에게 보내요.</p>`;
    else {
      const q = st.q.trim().toLowerCase();
      const list = students.filter(s => !q || `${s.display_name} ${s.username || ''} ${s.class_name || ''}`.toLowerCase().includes(q));
      box.innerHTML = `<div class="search gift-search">${icon('search')}<input id="gift-q" placeholder="이름 검색" value="${esc(st.q)}" autocomplete="off"></div>
        <div class="gift-students">${list.map(s => `<label class="gift-student ${st.picked.has(s.id) ? 'on' : ''}"><input type="checkbox" data-gs="${esc(s.id)}" ${st.picked.has(s.id) ? 'checked' : ''}><b>${esc(s.display_name)}</b><small>${esc(s.class_name || '')}</small></label>`).join('') || '<p class="gift-all-note">검색된 학생이 없어요.</p>'}</div>`;
      const input = $('#gift-q');
      input.oninput = () => { st.q = input.value; const pos = input.selectionStart; drawTarget(); const again = $('#gift-q'); again.focus(); again.setSelectionRange(pos, pos); };
    }
    drawSend();
  };
  // V13.218 받는 사람 중 고른 펫을 이미 가진 학생(그 학생은 펫 대신 코인을 받는다: 알 선물과 같은 규칙).
  const targetIds = () => st.target === 'all' ? students.map(s => s.id) : st.target === 'class' ? students.filter(s => s.class_name === st.cls).map(s => s.id) : [...st.picked];
  const hadCount = () => { if (!st.owners) return null; const owners = new Set(st.owners); return targetIds().filter(id => owners.has(id)).length; };
  const TIER_CHIP = { basic: '기본', epic: '영웅', legendary: '전설', mythic: '신화', limited: '한정' };
  const petChip = key => { const g = giftPetGroup(key), t = giftPetTier(key); return `<i class="gift-pet-chip ${g === 'series' ? `series ${t}` : g}">${g === 'series' ? `시리즈 ${TIER_CHIP[t] || ''}` : g === 'special' ? '특별' : TIER_CHIP[g] || ''}</i>`; };
  const drawPets = () => {
    const q = st.pq.trim().toLowerCase();
    const match = key => { const c = CHARACTERS[key]; return !q || `${c.ko} ${c.type || ''} ${c.name || ''}`.toLowerCase().includes(q); };
    const groups = GIFT_PET_GROUPS.map(([g, label]) => [label, GIFT_PET_KEYS.filter(key => giftPetGroup(key) === g && match(key))]).filter(([, keys]) => keys.length);
    $('#gift-pets').innerHTML = groups.length ? groups.map(([label, keys]) => `<section class="gift-pet-group"><h4>${esc(label)} <small>${keys.length}</small></h4><div class="gift-pet-grid">${keys.map(key => `<button type="button" class="gift-pet ${key === st.pet ? 'on' : ''}" data-gp="${esc(key)}" aria-pressed="${key === st.pet}">${avatar(key, { size: 'mini' })}<b>${esc(CHARACTERS[key].ko)}</b>${petChip(key)}</button>`).join('')}</div></section>`).join('') : '<p class="gift-all-note">검색된 펫이 없어요.</p>';
  };
  const drawPicked = () => {
    const box = $('#gift-pet-picked');
    if (!st.pet) { box.innerHTML = '<p class="gift-all-note">아래에서 보낼 펫 한 마리를 골라 주세요.</p>'; return; }
    const c = CHARACTERS[st.pet], had = hadCount(), n = count();
    box.innerHTML = `<div class="gift-pet-sel">${avatar(st.pet, { size: 'mini' })}<span><b>${esc(c.ko)}</b> ${petChip(st.pet)}<small>${esc(c.type || '')}</small></span><em class="${had ? 'had' : ''}">${had === null ? '확인 중…' : had ? `이미 가진 학생 ${num(had)}명 <small>(펫 대신 ${num(GIFT_EGG_FULL_COINS)}코인)</small>` : n ? '받는 학생 모두 처음 만나요' : ''}</em></div>`;
  };
  const choosePet = async key => {
    st.pet = key; st.owners = null;
    $$('[data-gp]').forEach(b => { b.classList.toggle('on', b.dataset.gp === key); b.setAttribute('aria-pressed', String(b.dataset.gp === key)); });
    drawSend();
    try {
      const res = await api(`/teacher/gifts/pet-owners?pet_key=${encodeURIComponent(key)}`);
      if (st.pet === key) { st.owners = res.owners || []; drawSend(); }
    } catch (err) { if (st.pet === key) { st.owners = []; drawSend(); toast(err.message); } }
  };
  const drawSend = () => {
    const egg = st.kind === 'egg', pet = st.kind === 'pet';
    $$('[data-gk]').forEach(b => b.classList.toggle('selected', b.dataset.gk === st.kind));
    $$('.gift-coins-only').forEach(el => { el.hidden = egg || pet; });
    $('#gift-egg-odds').hidden = !egg;
    $('#gift-pet-box').hidden = !pet;
    if (pet) { if (!$('#gift-pets').innerHTML) drawPets(); drawPicked(); }
    $('#gift-kind-copy').innerHTML = pet ? '학생이 다음에 앱을 열면 <b>선물 상자</b>가 나타나요. 상자를 열면 선생님이 고른 <b>펫</b>이 알에서 깨어나요! 이미 가진 학생은 선생님 알처럼 <b>코인</b>을 받아요.' : egg ? '학생이 다음에 앱을 열면 <b>선물 상자</b>가 나타나요. 상자 안의 <b>선생님 알</b>에서 펫이 나와요!' : '학생이 다음에 앱을 열면 <b>선물 상자</b>가 나타나요. 상자를 열면 코인이 쏟아져요!';
    $$('[data-ga]').forEach(b => b.classList.toggle('on', Number(b.dataset.ga) === st.amount));
    const n = count(), button = $('#gift-send'), ok = pet ? !!st.pet : egg || giftAmountOk(st.amount);
    button.disabled = !n || !ok;
    button.innerHTML = !n ? '받을 학생을 골라주세요' : !ok ? (pet ? '보낼 펫을 골라 주세요' : `코인은 1~${num(GIFT_MAX)}개 사이로 넣어 주세요`) : pet ? `${num(n)}명에게 ${esc(CHARACTERS[st.pet].ko)} 펫 보내기` : egg ? `${num(n)}명에게 선생님 알 1개씩 보내기` : `${num(n)}명에게 ${num(st.amount)}코인씩 보내기 <small>(모두 ${num(n * st.amount)}코인)</small>`;
  };
  const root = $('.gift-modal-v1373');
  root.onclick = event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.dataset.gk) { st.kind = b.dataset.gk; drawSend(); }
    else if (b.dataset.gp) choosePet(b.dataset.gp);
    else if (b.dataset.gt) { st.target = b.dataset.gt; drawTarget(); }
    else if (b.dataset.gc) { st.cls = b.dataset.gc; drawTarget(); }
    else if (b.dataset.ga) { st.amount = Number(b.dataset.ga); $('#gift-amount').value = st.amount; drawSend(); }
  };
  // V13.159 코인 수 직접 입력: 숫자만 남기고, 빠른 버튼과 같은 값이면 그 버튼도 켜진다.
  $('#gift-amount').oninput = event => {
    const input = event.target, digits = input.value.replace(/\D/g, '').slice(0, String(GIFT_MAX).length);
    if (input.value !== digits) input.value = digits;
    st.amount = digits ? Number(digits) : 0;
    drawSend();
  };
  $('#gift-pq').oninput = event => { st.pq = event.target.value; drawPets(); };
  root.onchange = event => {
    const id = event.target.dataset?.gs;
    if (!id) return;
    if (event.target.checked) st.picked.add(id); else st.picked.delete(id);
    event.target.closest('.gift-student')?.classList.toggle('on', event.target.checked);
    drawSend();
  };
  $('#gift-send').onclick = async event => {
    const button = event.currentTarget, n = count();
    const egg = st.kind === 'egg', pet = st.kind === 'pet' && st.pet;
    if (st.kind === 'pet' && !pet) return;
    const had = pet ? hadCount() : 0;
    if (!n || !confirm(pet ? `${num(n)}명에게 ${CHARACTERS[pet].ko} 펫을 선물할까요?${had ? `\n(이미 가진 ${num(had)}명은 펫 대신 ${num(GIFT_EGG_FULL_COINS)}코인을 받아요)` : ''}` : egg ? `${num(n)}명에게 선생님 알을 1개씩 선물할까요?` : `${num(n)}명에게 ${num(st.amount)}코인씩, 모두 ${num(n * st.amount)}코인을 선물할까요?`)) return;
    buttonBusy(button);
    const body = pet ? { kind: 'pet', pet_key: pet, note: $('#gift-note').value.trim() } : egg ? { kind: 'egg', note: $('#gift-note').value.trim() } : { amount: st.amount, note: $('#gift-note').value.trim() };
    if (st.target === 'all') body.all = true;
    else if (st.target === 'class') body.class_name = st.cls;
    else body.student_ids = [...st.picked];
    try {
      const res = await apiOnce('/teacher/gifts', body);
      A.data.gifts_sent = res.gifts_sent;
      close();
      toast(res.kind === 'pet' ? `${num(res.sent)}명에게 ${res.pet_name || ''} 펫을 선물했어요! 학생이 앱을 열면 선물 상자가 나타나요.` : res.kind === 'egg' ? `${num(res.sent)}명에게 선생님 알을 선물했어요! 학생이 앱을 열면 선물 상자가 나타나요.` : `${num(res.sent)}명에게 ${num(res.amount)}코인을 선물했어요! 학생이 앱을 열면 선물 상자가 나타나요.`);
    } catch (err) { toast(err.message); buttonBusy(button, false); drawSend(); }
  };
  drawTarget();
}
// V13.74 teacher: a link that shows 반 대항전 on the classroom TV without logging in.
async function classTvLink() {
  try {
    const { token } = await api('/teacher/class-league/tv', {});
    const url = `${location.origin}/?tvc=${encodeURIComponent(token)}`;
    modal(`<h2>반 대항전 TV 링크</h2><p>TV나 교실 컴퓨터의 브라우저에서 이 주소를 열면 <b>로그인 없이 반 대항전 순위만</b> 보여요. 30초마다 저절로 새로고침돼요.</p><ul class="tv-link-notes"><li>60일 동안 쓸 수 있어요.</li><li>새 링크를 만들면 이전 링크는 바로 막혀요.</li></ul><div class="tv-link-box"><input id="tv-link" readonly value="${esc(url)}" aria-label="TV 링크"><button type="button" class="btn primary" id="tv-link-copy">복사</button></div>`, 'TV 링크');
    $('#tv-link').onfocus = e => e.target.select();
    $('#tv-link-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요.'); }
      catch { $('#tv-link').select(); toast('주소를 길게 눌러 복사해 주세요.'); }
    };
  } catch (err) { toast(err.message); }
}
// V13.69 teacher: the bracket on the classroom TV, full screen and refreshing by itself.
function openTournamentTv(id) {
  A.screen = 'bracket-tv';
  window.scrollTo(0, 0);
  openBracketTv(A, id, () => leaveTo());
}
// V13.66 teacher: open an academy tournament for one grade (or class).
// V13.247 대상: 중2 · 중3(V13.249 원일중은 예비고1도), 고1 전체 · 고1A · 고1B, 단원고2는 고2(school-classes.js gradeTargets).
const tournamentTargets = school => gradeTargets(school);
const gradeOfClass = gradeOfClassRule; // V13.262 학년 규칙 한 곳(school-classes.js: 초1~6 · 예비중1 · 중1~3 · 예비고1 · 고1~3)
function tournamentCreateModal() {
  const middle = A.data.profile.active_division !== 'high'; // V13.262 초등도 학년마다
  const targets = tournamentTargets(activeSchoolRef());
  const students = target => A.data.profiles.filter(p => p.active && !p.preview_owner_id && (target === gradeOfClass(target) ? gradeOfClass(p.class_name) === target : p.class_name === target)).sort((a, b) => a.display_name.localeCompare(b.display_name, 'ko'));
  const roundName = n => { let size = 2; while (size < n) size *= 2; return size === 2 ? '결승' : `${size}강`; };
  const MAX_PLAYERS = 32;
  // Students already in a running tournament cannot join a second one.
  const busy = new Set((A.data.tournaments || []).filter(t => t.status === 'active').flatMap(t => t.rounds[0].matches.flatMap(m => [m.a?.id, m.b?.id])).filter(Boolean));
  const close = modal(`<h2>야차 대회 만들기</h2><p>${esc(A.school)} · 판돈 없는 1:1 토너먼트예요. 학생들은 홈 화면에서 자기 경기를 시작해요.</p>
    <form id="tn-form" class="tn-form">
      <label class="field"><span>대회 이름</span><input name="name" maxlength="40" placeholder="${esc(A.school)} 야차 대회"></label>
      <div class="form-columns">
        <label class="field"><span>대상</span><select name="class_name" id="tn-target">${targets.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
        <label class="field"><span>대결 방식</span><select name="mode"><option value="speed">스피드전 (4지선다)</option><option value="skill">실력전 (철자 쓰기 섞임)</option></select></label>
        <label class="field"><span>대진 방식</span><select name="seeding"><option value="random">랜덤 대진</option><option value="league">이번 주 리그 승점순</option></select></label>
        <label class="field"><span>우승 상금 (준우승 절반)</span><select name="prize"><option value="0">없음</option><option value="50">50코인</option><option value="100" selected>100코인</option><option value="200">200코인</option></select></label>
      </div>
      <div class="tn-schools-box" id="tn-schools-box" hidden><div class="step-label">함께할 학교 <small>경기마다 각자 자기 학교 단어로 겨뤄요</small></div><div class="tn-schools" id="tn-schools"></div></div>
      <div class="step-label">참가 학생 <small id="tn-count"></small></div>
      <div class="tn-pick-tools"><button type="button" class="text-button" data-tn-all="1">전체 선택</button><button type="button" class="text-button" data-tn-all="0">전체 해제</button></div>
      <div class="tn-pick" id="tn-players"></div>
      <div class="step-label">대결 단어 범위 <small id="tn-range-school"></small></div>
      <div class="teacher-range" id="tn-ranges"></div>
      <div id="tn-other-ranges"></div>
      <div id="tn-error" class="form-error" role="alert"></div>
      <button class="btn primary full" type="submit">대회 시작하기</button>
    </form>`, '야차 대회 만들기');
  const form = $('#tn-form');
  // V13.198 학교별 단어 대회: 맡은 다른 학교(같은 부)의 같은 학년 학생 · 범위(/teacher/tournament-pool, 학년마다 한 번).
  const pools = new Map(), others = new Set();
  const poolOf = grade => { if (!pools.has(grade)) pools.set(grade, api('/teacher/tournament-pool?grade=' + encodeURIComponent(grade)).then(r => r.schools || []).catch(() => [])); return pools.get(grade); };
  const otherSchools = list => list.filter(x => x.name !== A.school);
  const otherItem = (x, p) => { const ok = p.pet && !p.busy; return `<label class="tn-pick-item ${ok ? '' : 'off'}"><input type="checkbox" name="student" value="${esc(p.id)}" ${ok ? 'checked' : 'disabled'}><span><b>${esc(p.name)}</b><small>${esc(x.name)} ${esc(p.class_name)} · ${p.busy ? '다른 대회 참가 중' : !p.pet ? '아직 펫을 고르지 않았어요' : '다른 학교'}</small></span></label>`; };
  const otherRanges = x => { const finals = x.ranges.filter(r => r.period === 'final'), pick = new Set((finals.length ? finals : x.ranges).slice(0, 2).map(r => r.code));
    return `<div class="tn-other-range"><div class="step-label">${esc(x.name)} 단어 범위</div><div class="teacher-range">${[...x.ranges].sort((a, b) => (b.period === 'final') - (a.period === 'final')).map(r => `<label class="range-option"><input type="checkbox" name="range-${esc(x.id)}" value="${esc(r.code)}" ${pick.has(r.code) ? 'checked' : ''}><span>${esc(recordRangeLabel({ division: A.data.profile.active_division, school: x.name }, r.code))}<small>${r.period === 'final' ? '기말 · ' : ''}${num(r.count)}개 단어</small></span></label>`).join('')}</div></div>`; };
  const fillOthers = async target => {
    const grade = gradeOfClass(target), whole = target === grade;
    if (!whole) others.clear();
    const list = whole ? otherSchools(await poolOf(grade)).map(x => ({ ...x, grade })) : [];
    if ($('#tn-target').value !== target) return;
    $('#tn-schools-box').hidden = !list.length;
    $('#tn-range-school').textContent = list.length ? A.school : '';
    $('#tn-schools').innerHTML = `<label class="tn-school-pick on"><input type="checkbox" checked disabled><span>${esc(A.school)}</span></label>${list.map(x => `<label class="tn-school-pick${others.has(x.id) ? ' on' : ''}"><input type="checkbox" name="tn-school" value="${esc(x.id)}" ${others.has(x.id) ? 'checked' : ''}><span>${esc(x.name)}<small>${num(x.students.length)}명</small></span></label>`).join('')}`;
    const chosen = list.filter(x => others.has(x.id));
    $$('.tn-pick-item.other', form).forEach(el => el.remove());
    $('#tn-players').insertAdjacentHTML('beforeend', chosen.flatMap(x => x.students.map(p => otherItem(x, p).replace('class="tn-pick-item', 'class="tn-pick-item other'))).join(''));
    $('#tn-other-ranges').innerHTML = chosen.map(otherRanges).join('');
    count();
  };
  const count = () => {
    const n = $$('input[name="student"]:checked', form).length;
    $('#tn-count').textContent = n > MAX_PLAYERS ? `${n}명 · 한 대회는 ${MAX_PLAYERS}명까지예요` : n >= 2 ? `${n}명 · ${roundName(n)}부터` : `${n}명 · 2명 이상 골라주세요`;
    $('#tn-count').classList.toggle('warn', n > MAX_PLAYERS || n < 2);
  };
  const fill = () => {
    const target = $('#tn-target').value;
    const list = students(target);
    const open = p => Array.isArray(p.pets) && p.pets.length > 0 && !busy.has(p.id);
    const tick = list.filter(open).length <= MAX_PLAYERS;
    $('#tn-players').innerHTML = list.length ? list.map(p => { const ok = open(p); const why = busy.has(p.id) ? '다른 대회 참가 중' : !ok ? '아직 펫을 고르지 않았어요' : `Lv.${p.stats?.level || 1}`; return `<label class="tn-pick-item ${ok ? '' : 'off'}"><input type="checkbox" name="student" value="${esc(p.id)}" ${ok ? (tick ? 'checked' : '') : 'disabled'}><span><b>${esc(p.display_name)}</b><small>${esc(p.class_name)} · ${why}</small></span></label>`; }).join('') : '<p class="tiny muted">이 대상의 활성 학생이 없어요.</p>';
    const info = getRanges(A, A.school, middle ? target : null, { shared: false }); // V13.253 대회는 학교 책 범위만
    $('#tn-ranges').innerHTML = periodFolders(A, info.codes, { wrap: 'teacher-range', bare: true, selected: info.codes.slice(0, 2), count: code => info.words.filter(word => word.range_code === code).length, option: code => `<label class="range-option"><input type="checkbox" name="range" value="${esc(code)}" ${info.codes.indexOf(code) < 2 ? 'checked' : ''}><span>${esc(recordRangeLabel({ division: A.data.profile.active_division, school: A.school }, code))}<small>${info.words.filter(word => word.range_code === code).length}개 단어</small></span></label>` }) || '<p class="tiny muted">단어 범위가 없어요.</p>';
    count();
  };
  $('#tn-target').onchange = () => { fill(); fillOthers($('#tn-target').value); };
  form.addEventListener('change', event => {
    if (event.target.name === 'student') count();
    if (event.target.name === 'tn-school') { event.target.checked ? others.add(event.target.value) : others.delete(event.target.value); fillOthers($('#tn-target').value); }
  });
  $$('[data-tn-all]', form).forEach(button => button.onclick = () => { $$('input[name="student"]:not(:disabled)', form).forEach(input => { input.checked = button.dataset.tnAll === '1'; }); count(); });
  fill();
  fillOthers($('#tn-target').value);
  form.onsubmit = async event => {
    event.preventDefault();
    const button = $('[type="submit"]', form), values = Object.fromEntries(new FormData(form));
    const ids = $$('input[name="student"]:checked', form).map(input => input.value);
    const ranges = $$('input[name="range"]:checked', form).map(input => input.value);
    if (ids.length < 2) return $('#tn-error').textContent = '참가 학생을 2명 이상 골라주세요.';
    if (ids.length > MAX_PLAYERS) return $('#tn-error').textContent = `한 대회에는 ${MAX_PLAYERS}명까지 참가할 수 있어요.`;
    if (!ranges.length) return $('#tn-error').textContent = '단어 범위를 하나 이상 골라주세요.';
    const schools = [...others].map(id => ({ school_id: id, range_codes: $$(`input[name="range-${CSS.escape(id)}"]:checked`, form).map(input => input.value) }));
    if (schools.some(x => !x.range_codes.length)) return $('#tn-error').textContent = '함께할 학교마다 단어 범위를 하나 이상 골라주세요.';
    buttonBusy(button); $('#tn-error').textContent = '';
    try {
      await api('/teacher/tournaments', { name: values.name, class_name: values.class_name, seeding: values.seeding, mode: values.mode, prize: Number(values.prize), student_ids: ids, range_codes: ranges, ...(schools.length ? { schools } : {}) });
      close(); await refresh(); A.tab = 'tournaments'; render(); toast('대회를 열었어요! 학생 홈 화면에 첫 경기가 떠요.');
    } catch (err) { $('#tn-error').textContent = err.message; buttonBusy(button, false); }
  };
}
async function decideTournamentMatch(tid, matchId, winnerId, name, button) {
  if (!confirm(`${name} 학생을 이 경기의 승자로 정할까요?\n결석·기권처럼 경기를 할 수 없을 때 써요. 되돌릴 수 없어요.`)) return;
  buttonBusy(button);
  try { await api(`/teacher/tournaments/${encodeURIComponent(tid)}/winner`, { match_id: matchId, winner_id: winnerId }); await refresh(); renderKeepScroll(); toast(`${name} 학생이 다음 라운드로 올라갔어요.`); }
  catch (err) { toast(err.message); buttonBusy(button, false); }
}
// V13.125: 다른 학교와 야차전 허용 켜기/끄기 (선생님 야차 대회 탭).
async function toggleCrossSchool(button) {
  const next = A.data.battle_settings?.cross_school === false;
  buttonBusy(button);
  try { const r = await api('/teacher/battle-settings', { cross_school: next }); A.data.battle_settings = r.battle_settings; renderKeepScroll(); toast(next ? '다른 학교 같은 학년 학생과도 야차전을 할 수 있어요.' : '이제 같은 학교끼리만 야차전을 해요.'); }
  catch (err) { toast(err.message); buttonBusy(button, false); }
}
// V13.131 오래된 기록 정리(선생님 결과 탭): 대상 보기 → 보관 파일 내려받기 → 정리하기.
async function trimCheck(button) {
  buttonBusy(button);
  try { A.storageTrim = (await api('/teacher/storage-trim')).trim; A.storageArchived = null; renderKeepScroll(); }
  catch (err) { toast(err.message); buttonBusy(button, false); }
}
async function trimArchiveDownload(button) {
  buttonBusy(button);
  try {
    // 큰 파일(수 MB)이라 기본 12초보다 오래 기다린다.
    const r = await fetch('/api/teacher/storage-archive', { credentials: 'same-origin', signal: AbortSignal.timeout(90000) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.archive) throw Error(data.error || '보관 파일을 만들지 못했어요.');
    const archive = data.archive, text = JSON.stringify(archive);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `SUMUS_기록보관_${new Date(archive.created_at).toISOString().slice(0, 10)}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    A.storageArchived = { fingerprint: archive.fingerprint, archived_at: archive.created_at, sessions: archive.counts.sessions, attempts: archive.counts.attempts };
    renderKeepScroll(); toast('보관 파일을 내려받았어요. 저장된 것을 확인한 뒤 정리하기를 눌러 주세요.');
  } catch (err) { toast(err.message || '보관 파일을 만들지 못했어요.'); buttonBusy(button, false); }
}
async function trimRun(button) {
  const saved = A.storageArchived;
  if (!saved || !confirm(`보관 파일에 담긴 연습 기록 ${saved.sessions}개 · 시험 응시 ${saved.attempts}개의 답안 목록을 서버에서 지울까요?
점수 · 경험치 · 코인은 그대로예요. 되돌릴 수 없어요.`)) return;
  buttonBusy(button);
  try {
    const r = await api('/teacher/storage-trim', { fingerprint: saved.fingerprint, archived_at: saved.archived_at });
    A.storageTrim = r.trim; A.storageArchived = null;
    await refresh(); renderKeepScroll();
    toast(`정리했어요: 연습 ${r.trimmed.sessions}개 · 시험 ${r.trimmed.attempts}개 · 약 ${r.trimmed.kb}KB`);
  } catch (err) { toast(err.message); buttonBusy(button, false); }
}
async function cancelTournament(id, button) {
  if (!confirm('이 대회를 취소할까요? 진행 중인 기록은 남지만 더 이상 경기를 할 수 없어요.')) return;
  buttonBusy(button);
  try { await api(`/teacher/tournaments/${encodeURIComponent(id)}/cancel`, {}); await refresh(); renderKeepScroll(); toast('대회를 취소했어요.'); }
  catch (err) { toast(err.message); buttonBusy(button, false); }
}
// V13.71: a classroom TV opened with a TV link shows only that bracket, with no login.
// V13.286 펫 아레나 렉 확인 표시: /?arenafps 로 들어오면 이 탭에서만 켠다(?arenafps=0은 끔). 기본은 꺼짐, 서버로 보내지 않는다.
try { const v = new URLSearchParams(location.search).get('arenafps'); if (v !== null) sessionStorage.setItem('sumus-arenafps', v === '0' ? '0' : '1'); } catch {}
const tvToken = new URLSearchParams(location.search).get('tv'), classTvToken = new URLSearchParams(location.search).get('tvc');
if (tvToken) {
  A.screen = 'bracket-tv';
  openBracketTv(A, null, () => location.replace('/'), { token: tvToken });
} else if (classTvToken) {
  A.screen = 'class-tv';
  openClassTv(A, () => location.replace('/'), { token: classTvToken });
} else {
// V13.137: 고장 난 회원가입 화면(V13.32~13.136)이 비밀번호를 주소창(?password=…)에 남겼다. 열자마자 지운다.
if (/[?&](password|username)=/.test(location.search)) history.replaceState(null, '', '/');
startBackButton(A, navigate); // V13.265 폰 뒤로가기 = 열린 화면의 나가기
openApp();
}
