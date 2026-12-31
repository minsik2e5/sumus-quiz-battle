import { randomUUID, randomBytes } from 'node:crypto';
import { fillPreviewPets } from './test-seed.mjs';
import builtinBooksData from '../data/vocabulary.json' with { type: 'json' };
import { EXAM_TYPES, PRACTICE_TYPES, PRACTICE_SECONDS_PER_QUESTION, TEST_SECONDS_PER_QUESTION, testDurationSec, TEST_LEAVE_LIMIT, PET_CARE, PET_MISS_DAYS, STARS_MAX, CHARACTERS, giftPetOk, STANDARD_PET_KEYS, EPIC_PET_KEYS, ACCESSORIES, FRAMES, EGG_PRICE, EPIC_EGG_PRICE, SERIES_EGG, SERIES_RANKS, seasonOnSale, unlocked, growthFor, petProgress, cleanPetName, buildQuestion, choosePracticeWord, shuffle, grade, clamp, dayKey, displayEnglish, practiceDurationSec } from '../public/modules/core.js';
import { TITLES, TITLE_KEYS, TITLES_3, TITLES_4, titleUnlocked, weeklyTitle, visibleTitleKeys } from '../public/modules/titles.js';
import { battleQuestions, pairedBattleQuestions } from '../public/modules/battle-questions.js';
import { battleMode } from '../public/modules/battle-engine.js';
import { monsterParts } from '../public/modules/monsters.js';
import { STUDY_COINS, GIFT_MAX, giftAmountOk, RPS_MAX_WINS } from '../public/modules/rewards.js';
import { marketView, trade as stockTrade, rebaseMarket, newMarket } from './market.mjs';
import { MARKET_OPEN } from '../public/modules/market.js';
// V13.82 문법 증권거래소 is on hold: closed unless switched on.
const marketOpen = state => MARKET_OPEN || state.market?.open === true;
import { rpsView, rpsPlay, rpsCash, openEgg } from './rewards.mjs';
import { yabawiView, yabawiDeal, yabawiPick, yabawiCash, yabawiLine } from './yabawi.mjs';
import { logActivity, activityOf, activityOverview, lastActiveAt } from './activity.mjs';
import { findReceipt, keepReceipt, tidyProfileLogs, rewardIncome, attendanceCoins, attendanceView, checkIn, gachaView, luckyView, pullLucky, addBonus, bonusRecords, careView, petCare, botStart, botFinish, botView, monsterStart, monsterFinish, monsterView, monsterScope, examReward, unpaidTitles, payTitles, giveGift, giftsWaiting, openGifts, legendEggView, grantLegendEgg, legendEggOpen, legendEggBuy, seriesEggView, seriesEggBuy } from './rewards.mjs';
import { DAY_MS, rankingWeek, gradeOf, sameGradeBand, rankGrade, battleStreaks, createCompetition, leagueStandings, isRankedStudent, isPrivate, setUnitCounter, setRangeCounter } from './competition.mjs';
import { schoolLeague, myTeamKey } from './school-league.mjs';
import { createTournament, tournamentRanges, tournamentHasSchool, decideMatch, findMatch, playerMatch, eliminatedIn, roundLabel, tournamentPrizes, TOURNAMENT_MIN_PLAYERS, TOURNAMENT_MAX_PLAYERS, TOURNAMENT_PRIZES } from './tournament.mjs';
import { passwordHash, verifyPassword, hashToken, publicProfile, supabaseLogin } from './auth.mjs';
import { homeSessions, recordsPage, sessionDigest, teacherStudentRow } from './teacher-home.mjs';
import { teacherOverview, clearOverviewCache } from './teacher-overview.mjs';
import { studentCard, pickTargets, namesLabel, setStudentNotice, pickNotice, BULK_ACTIONS, BULK_COIN_AMOUNTS, BULK_NOTE_MAX, STUDENT_NOTICE_MAX, OTHER_SCHOOL_MESSAGE } from './teacher-students.mjs';
import { notesView, hasNotes, addNote, editNote, removeNote, dropNotes } from './student-notes.mjs'; // V13.277 학생 메모(선생님끼리만)
import { handoverCard, bookProgress, sumRanges } from './student-handover.mjs'; // V13.277 인계 카드
import { signupCodeRows, updateSignupCode } from './signup.mjs';
import { createVapidKeys } from './push.mjs';
import { pushState, pushView, addSubscription, removeSubscription, postNotice, noticeFor, postLegend, legendFor, eveningReminders, NOTICE_SHOW_DAYS } from './notify.mjs';
import { seonbu44Correction } from './seonbu44-correction.mjs';
import { seonbuExternalFinalBook } from './seonbu-external-final.mjs';
import { middleGrade3Books } from './middle-vocab.mjs';
import { middleGrade2Books, middleGrade2FinalBooks } from './middle-vocab-grade2.mjs';
import { ybmKimHighBooks, ybmKimRetiredWords } from './high-vocab-ybm-kim.mjs';
import { ybmKimFinalBooks } from './high-vocab-ybm-kim-final.mjs';
import { ybmParkSeonbuBooks } from './high-vocab-ybm-park-seonbu.mjs';
import { gangseoSepMockBook } from './gangseo-sep-mock.mjs';
import { danwonSepMockBook } from './danwon-sep-mock.mjs';
import { danwon2SepMockBook } from './danwon2-sep-mock.mjs';
import { prehigh1Book } from './prehigh1-vocab.mjs'; // V13.249 원일중 예비고1 1800단어
import { sharedRangeWords, sharedWordById, visibleSharedWord, visibleSharedBooks, allSharedWords, sharedBooksForClient, sharedUnitPayload, sharedBookById, isSharedCode, kindOf, keepKind, schoolHasPrehigh, SHARED_BOOKS } from './shared-books.mjs'; // V13.253 공용 단어장(능률VOCA 어원편)
import { danwonMiddleBooks } from './danwon-middle-vocab.mjs'; // V13.250 단원중 중2 기말 동아(윤정미) 7 · 8과
import { schoolClassAllowed, schoolGrades, schoolClasses, DIVISIONS, divisionLabel, crossDivisionMove } from '../public/modules/school-classes.js';
import { importClasses, nextClassOf, gradeBooks } from '../public/modules/school-classes.js';
import { moveRequestsView, moveRequestRows, addMoveRequests, pickMoveRequests, closeMoveRequests, tidyMoveRequests, MOVE_TO_CLASS } from './move-requests.mjs'; // V13.275
import { bookForSchool } from './book-reach.mjs'; // V13.262 1800 단어장을 예비중1도 함께 본다(책 복사 없이)
import { compactSession } from './state.mjs';
import { trimSummary, trimArchive, trimRecords, attemptTotal, autoTrimSessions } from './storage-trim.mjs';
import { isArchived, restoreSession, restoreInState } from './session-archive.mjs';
import { DUNGEON, CUTS, CUT_KEYS, openCuts, DUNGEON_COINS } from './dungeon-engine.mjs';
import { activeEventFor, studentEventView, teacherEventView, teacherOwns, keptEvents, createRewardEvent, endRewardEvent, deleteRewardEvent, eventCoins, eventXp } from './reward-events.mjs';
import { dungeonQuestions } from './dungeon-words.mjs';
import { settleDungeonRecords, dungeonBoardsView, dungeonLastView } from './dungeon-records.mjs';
import packageInfo from '../package.json' with { type: 'json' };
import { grantBait, reelView, reelCast, reelLand, reelSell, reelCoins, reelSpend, reelSeaPet, reelRodUp } from './reel.mjs';
import { blankStart, blankFinish, blankView } from './blank.mjs';
import { saveScreenChoice, teacherScreens } from './screen-choice.mjs'; // V13.272
import { listenHome, listenList, listenItem, listenAnswer, listenOpen, listenDone, listenSave, listenSwitch, listenTable } from './listen.mjs';
import { rememberGramBest } from './titles-3.mjs';
import { rangeCounts, rememberRangeBest, keepTimingLastWeek } from './titles-4.mjs';
import { grantTimingPlay, timingView, timingPing, timingStart, timingFinish, timingBoard, timingLine, dailyConfig, dailyTeacherView, setDaily, timingDailyBoard } from './timing.mjs';
import { grantBall, huntCard, huntView, huntMap, huntMeet, huntThrow, huntSell, huntCoins, huntSpend, huntBerryQuiz, huntBerryAnswer } from './hunt.mjs';
import { grantClaw, clawView, clawStart, clawDrop, clawGuideSeen, clawPreviewFill, clawActivityText } from './claw.mjs';
import { runnerView, runnerStart, runnerFinish, runnerBoard, runnerLine, runnerUpgrade, runnerDaily, runnerRaid, runnerRaidClaim, runnerRaidTeacher } from './runner.mjs';
import { HUNT, HUNT_MONSTERS } from '../public/modules/hunt-rules.js';
import { CLAW } from '../public/modules/claw-rules.js';
import { postClawNews, clawNewsFor } from './claw-news.mjs';
import { FISH } from '../public/modules/fishing-rules.js';
import { REEL } from '../public/modules/reel-rules.js';
import { TIMING } from '../public/modules/timing-rules.js';
import { matchStart, matchFinish, matchView, matchBoard, matchGhost } from './games.mjs';
import { wallStart, wallFinish, wallView, wallLine } from './wall.mjs';
import { sudokuStart, sudokuLive, sudokuAsk, sudokuAnswer, sudokuFinish, sudokuBoard, sudokuView, sudokuLine } from './sudoku.mjs';
import { ARENA } from '../public/modules/arena-rules.js';
import { arenaStart, arenaFinish, arenaView, arenaLine, arenaPoolFor, arenaPoolPut, grantArenaTicket } from './arena.mjs';
import { setDeco } from './arena-deco.mjs';
import { rankBoardView, claimRank } from './arena-rank.mjs';
import { arenaPeers, arenaInviteFor, myLiveRoom, liveOpen, liveInvite, liveJoin, liveDecline, liveResult, pairLeft, tidyArenaInvites, settleArenaLive, arenaReportPending, undoLiveJoin } from './arena-live.mjs';
import { elementOf } from '../public/modules/battle-fx.js';
import { openParties, newPartyCode, partyTicket, tidyParties, partyPlayer, partyPlaysLeft, settleParty, partyReportPending, undoParty } from './party.mjs';
import { PARTY } from './party-engine.mjs';
import { teacherTodo, markTodo, setTeacherSettings, clearTodoCache, idleDays, CHEER_AMOUNTS, CHEER_MAX } from './teacher-todo.mjs';
import { resultsList, resultItem, clearResultsCache } from './teacher-results.mjs';
import { teacherGate, checkSentSchool, recordTeacherAction, isAdmin, teacherAccountsView, createTeacherAccount, updateTeacherAccount, resetTeacherPassword } from './teacher-roles.mjs';
import { beginStart, noteStart, startAction } from './teacher-start.mjs'; // V13.276 첫 로그인 안내
import { STREAK_GUARD, guardDayKeys, guardView, guardPlan, studyDayNums } from '../public/modules/streak-guard.js';
export const APP_VERSION = packageInfo.version;
export const builtinBooks = builtinBooksData;
const withoutLegacySeonbu44 = book => {
  const isSeonbu = book.school_id === 'seonbu-high' || book.school === '선부고';
  if (!isSeonbu || !Array.isArray(book.words) || !book.words.some(word => String(word.range_code) === '44')) return book;
  return { ...book, words: book.words.filter(word => String(word.range_code) !== '44') };
};
// 기린을 / 해치를: the object particle that fits the name.
const eulReul = name => { const c = String(name).charCodeAt(String(name).length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 ? `${name}을` : `${name}를`; };
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
// V13.134: 한 브라우저의 로그인(쿠키)은 모든 탭이 같이 쓴다. 다른 탭에서 학생 미리보기나 학생 로그인을 하면
// 선생님 탭의 요청도 그 학생으로 온다. 그때는 무엇 때문인지와 어떻게 돌아가는지를 알려 준다.
export const PREVIEW_TEACHER_MESSAGE = '지금 이 브라우저는 학생 미리보기 중이에요. 새로고침한 뒤 미리보기를 끝내고 선생님 화면으로 돌아가 주세요.';
export const NOT_TEACHER_MESSAGE = '선생님 계정으로 로그인되어 있지 않아요. 새로고침한 뒤 선생님 계정으로 로그인해 주세요.';
const requireRole = (p, role) => {
  if (p.role === role) return;
  if (role === 'teacher') fail(p.preview_owner_id ? PREVIEW_TEACHER_MESSAGE : NOT_TEACHER_MESSAGE, 403);
  fail('이 기능을 사용할 권한이 없습니다.', 403);
};
const integer = (n, min, max, label) => { if (!Number.isInteger(Number(n)) || Number(n) < min || Number(n) > max) fail(`${label}을 확인해주세요.`); return Number(n); };
const str = (s, max = 120) => typeof s === 'string' ? s.trim().slice(0, max) : '';
// A table lookup by a key from the request: own keys only (never 'constructor' or '__proto__').
const own = (table, key) => typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : undefined;
// Grammar keys are "sentence:part". Real passages have at most 14 sentences, 37 choices and
// answers of a few words, so anything far past that is not a real save.
const grammarKey = (key, sentences) => {
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(String(key));
  return m && Number(m[1]) < sentences && Number(m[2]) < 200 ? `${Number(m[1])}:${Number(m[2])}` : null;
};
const safeGrammarAnswers = (value, sentences = 120, choices = 150) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const safe = {};
  let count = 0;
  for (const [raw, answer] of Object.entries(value).slice(0, 400)) {
    const key = grammarKey(raw, sentences);
    if (!key || typeof answer !== 'string' || answer.length > 40 || Object.hasOwn(safe, key)) continue;
    safe[key] = answer;
    if (++count >= choices) break;
  }
  return safe;
};
const GRAMMAR_PASSAGES_PER_STUDENT = 80;
const MAX_TOKENS_PER_USER = 10;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// Questions sent to a student must not carry the word id: bootstrap ships the
// student's word books, so an id maps straight to the correct answer.
const publicQuestion = question => {
  if (!question || typeof question !== 'object') return question;
  const { word_id, ...rest } = question;
  return rest;
};
const safeGrammarIndexes = (value, max = 120) => Array.isArray(value)
  ? [...new Set(value.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < max))].slice(0, max)
  : [];
const safeGrammarKeys = (value, sentences = 120, choices = 150) => Array.isArray(value)
  ? [...new Set(value.slice(0, 400).map(key => grammarKey(key, sentences)).filter(Boolean))].slice(0, choices)
  : [];
const hashText = value => {
  let hash = 2166136261;
  for (const char of String(value)) { hash ^= char.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return (hash >>> 0).toString(36);
};
const importedWordId = (schoolId, grade, rangeCode, word) => `import:${schoolId}:${grade}:${rangeCode}:${hashText(String(word).normalize('NFKC').toLowerCase())}`;
function normalizeImportRows(rawRows) {
  if (!Array.isArray(rawRows)) fail('단어 파일 형식을 확인해주세요.');
  if (rawRows.length > 3000) fail('한 번에 최대 3,000단어까지 등록할 수 있어요.');
  const rows = [], issues = [], seen = new Set();
  rawRows.forEach((raw, index) => {
    const row = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rangeCode = str(row.range_code ?? row.range ?? row['범위'] ?? row['번호'] ?? row.day ?? row.DAY, 40);
    const word = str(row.word ?? row.english ?? row['영어'] ?? row['단어'], 120);
    const meaning = str(row.meaning ?? row.korean ?? row['뜻'] ?? row['의미'], 200);
    if (!rangeCode || !word || !meaning) {
      issues.push({ row: index + 1, message: '범위·영어·뜻 중 빠진 항목이 있어 제외했어요.' });
      return;
    }
    const key = `${rangeCode}|${word.normalize('NFKC').toLowerCase()}`;
    if (seen.has(key)) {
      issues.push({ row: index + 1, message: '같은 범위의 중복 단어라 제외했어요.' });
      return;
    }
    seen.add(key);
    rows.push({ range_code: rangeCode, word, meaning });
  });
  return { rows, issues };
}
const id = () => randomUUID();
// V13.262 부 목록 · 이름은 public/modules/school-classes.js 한 곳(초등부 · 중등부 · 고등부).
const ALL_CLASSES = '__ALL__';
// V13.247 반 목록은 학교마다(단원고2는 고2 한 반, public/modules/school-classes.js).
const divisionClassAllowed = (school, className) => schoolClassAllowed(school, className);
const examClassAllowed = (school, className) => school?.division === 'high' && className === ALL_CLASSES ? true : divisionClassAllowed(school, className);
const examWordGrade = className => className === ALL_CLASSES ? null : className;
const examTargetMatches = (exam, profile) => !!exam && !!profile && (exam.class_name === ALL_CLASSES || exam.class_name === profile.class_name);
const normalizedSchoolRef = value => str(value, 80).replace(/\s+/g, '');
const schoolByRef = (state, value) => {
  const raw = str(value, 80);
  const normalized = normalizedSchoolRef(raw);
  return state.schools.find(s => s.active !== false && (
    s.id === raw ||
    normalizedSchoolRef(s.name) === normalized ||
    normalizedSchoolRef(s.full_name) === normalized
  ));
};
const schoolForProfile = (state, profile) => state.schools.find(s => s.id === profile.school_id) || schoolByRef(state, profile.school);
// V13.243 펫 대행진 "반" = 같은 학교 · 같은 학년대 묶음(반 순위 · 오늘의 도전 · 주간 반 보스가 같이 쓴다).
const runnerGroupOf = state => x => `${schoolForProfile(state, x)?.id || ''}|${x.division || ''}|${gradeOf(x.class_name)}`;
const runnerCtx = (state, p) => ({ group: runnerGroupOf(state)(p), bucket: state.runnerRaid || {} });
const activeTeacherDivision = profile => DIVISIONS.includes(profile.active_division) ? profile.active_division : 'high';
const teacherSchools = (state, profile, division = activeTeacherDivision(profile)) => state.schools.filter(s => s.active !== false && s.division === division && profile.school_ids?.includes(s.id));
// V13.252 선생님이 맡은 모든 학교(중등부 먼저, 학교 순서대로). 담당 부서(division_ids)에 있는 학교만.
const teacherAllSchools = (state, profile) => DIVISIONS.filter(d => (profile.division_ids || DIVISIONS).includes(d)).flatMap(d => teacherSchools(state, profile, d));
const activeTeacherSchool = (state, profile) => teacherSchools(state, profile).find(s => s.id === profile.active_school_id) || teacherSchools(state, profile)[0];
// V13.260 선생님이 맡은 학교인가(지금 고른 부와 상관없이, 맡은 모든 학교 중). 학생 상세 창 · 여러 명 처리 · 학생 고치기가 쓴다.
const teacherOwnsSchool = (state, profile, school) => !!school && teacherAllSchools(state, profile).some(s => s.id === school.id);
// V13.275 책임이 쓰는 요청(단어장 등록 · 학년 올리기)의 학교: 보낸 학교(school_id), 없으면 지금 고른 학교. 맡은 학교가 아니면 누구든 403
// (보낸 학교를 못 본 척하고 지금 학교에 쓰지 않는다).
const leadSchool = (state, profile, body) => {
  const ref = body?.school_id || body?.school;
  const school = ref ? schoolByRef(state, ref) : activeTeacherSchool(state, profile);
  if (ref && !teacherOwnsSchool(state, profile, school)) fail('맡은 학교에서만 할 수 있어요.', 403);
  return school;
};
const sameSchool = (record, school) => !!record && !!school && (
  record.school_id === school.id ||
  normalizedSchoolRef(record.school) === normalizedSchoolRef(school.name) ||
  normalizedSchoolRef(record.school) === normalizedSchoolRef(school.full_name)
);
const wordForGrade = (state, word) => ({ ...word, accepted_meanings: [...new Set([...(word.accepted_meanings || []), ...(state.meaningAliases?.[word.id] || [])])] });
const normalizeDisputeAnswer = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[~～·•・.,;:!?()[\]{}"'‘’“”]/g, '').replace(/\s+/g, '').trim();
// Retired words are no longer offered, but in-progress practices, disputes and
// records may still point at them.
const findWord = (state, wordId) => allBooks(state).flatMap(book => book.words || []).find(word => word.id === wordId)
  || ybmKimRetiredWords.find(word => word.id === wordId) || sharedWordById(wordId); // V13.253 공용 단어장
// V13.263 객관식 보기(core.js buildQuestion): 허용한 뜻까지 보고 겹치는 단어를 빼고, 범위에 보기가 모자랄 때만 같은 책에서 채운다.
const choiceOptions = (state, word) => ({
  aliasesOf: id => state.meaningAliases?.[id] || [],
  fill: () => [...allBooks(state), ...SHARED_BOOKS].find(book => (book.words || []).some(w => w.id === word.id))?.words || []
});
const addMeaningAlias = (state, wordId, alias, { source = 'teacher', created_by = null } = {}) => {
  const value = str(alias, 80);
  if (!value) fail('허용할 뜻을 입력해주세요.');
  state.meaningAliases ??= {};
  state.meaningAliasMeta ??= {};
  state.meaningAliases[wordId] ??= [];
  state.meaningAliasMeta[wordId] ??= [];
  const normalized = normalizeDisputeAnswer(value);
  const existingValue = state.meaningAliases[wordId].find(item => normalizeDisputeAnswer(item) === normalized);
  if (!existingValue) state.meaningAliases[wordId].push(value);
  const storedValue = existingValue || value;
  const meta = state.meaningAliasMeta[wordId].find(item => normalizeDisputeAnswer(item?.value) === normalized);
  if (!meta) state.meaningAliasMeta[wordId].push({ value: storedValue, source, created_at: Date.now(), created_by });
  else if (meta.source === 'legacy' && source !== 'legacy') Object.assign(meta, { source, created_at: Date.now(), created_by });
  return state.meaningAliases[wordId];
};
const removeMeaningAlias = (state, wordId, alias) => {
  const normalized = normalizeDisputeAnswer(alias);
  state.meaningAliases ??= {};
  state.meaningAliasMeta ??= {};
  state.meaningAliases[wordId] = (state.meaningAliases[wordId] || []).filter(item => normalizeDisputeAnswer(item) !== normalized);
  state.meaningAliasMeta[wordId] = (state.meaningAliasMeta[wordId] || []).filter(item => normalizeDisputeAnswer(item?.value) !== normalized);
  if (!state.meaningAliases[wordId].length) delete state.meaningAliases[wordId];
  if (!state.meaningAliasMeta[wordId].length) delete state.meaningAliasMeta[wordId];
  return state.meaningAliases[wordId] || [];
};
function regradeMeaningDispute(state, dispute) {
  if (!dispute || dispute.regraded_at) return;
  if (dispute.source_type === 'exam') {
    const attempt = state.examAttempts.find(item => item.id === dispute.source_id && item.student_id === dispute.student_id);
    const index = Number(dispute.question_index);
    const detail = attempt?.details?.[index];
    if (attempt?.status === 'submitted' && detail && detail.type === 'write_meaning' && !detail.correct) {
      detail.correct = true;
      detail.corrected_by_dispute = true;
      attempt.correct = attempt.details.filter(item => item.correct).length;
      attempt.score = Math.round(attempt.correct / Math.max(1, attempt.details.length) * 100);
      attempt.regraded_at = Date.now();
    }
  } else if (dispute.source_type === 'practice') {
    const mastery = state.mastery?.[dispute.student_id]?.[dispute.word_id];
    if (mastery) {
      mastery.wrong = Math.max(0, Number(mastery.wrong || 0) - 1);
      mastery.correct = Number(mastery.correct || 0) + 1;
      mastery.mastery = clamp(Number(mastery.mastery || 0) + 18, 0, 100);
      mastery.recent_results = Array.isArray(mastery.recent_results) ? mastery.recent_results : [];
      const recentWrongIndex = [...mastery.recent_results].map((item, index) => ({ item, index })).reverse().find(entry => entry.item?.ok === false)?.index;
      if (recentWrongIndex !== undefined) mastery.recent_results[recentWrongIndex] = { ...mastery.recent_results[recentWrongIndex], ok: true, regraded: true };
      mastery.last_seen = Date.now();
    }
    const practice = state.practices.find(item => item.id === dispute.source_id && item.student_id === dispute.student_id);
    if (practice && !practice.finished) {
      practice.correct = Math.min(practice.total, Number(practice.correct || 0) + 1);
      practice.score_correct = Math.min(practice.target, Number(practice.score_correct || 0) + 1);
      practice.xp = Number(practice.xp || 0) + 20;
      const answerRecord = (practice.answer_records || []).find(item => item.question_id === dispute.question_id || (item.word_id === dispute.word_id && !item.regraded && item.correct === false));
      if (answerRecord && !answerRecord.correct) {
        answerRecord.correct = true;
        answerRecord.regraded = true;
        answerRecord.dispute_status = 'approved';
        answerRecord.corrected_at = Date.now();
      }
      const retryIndex = practice.retry?.findIndex(item => item.id === dispute.word_id) ?? -1;
      if (retryIndex >= 0) practice.retry.splice(retryIndex, 1);
    }
    // V13.168 지난 기록은 얼려 두고 같이 쓴다: 고칠 기록은 사본으로 바꾼 뒤 고친다.
    const sessionIndex = state.sessions.findIndex(item => item.id === dispute.source_id && item.student_id === dispute.student_id);
    const session = sessionIndex >= 0 ? (state.sessions[sessionIndex] = structuredClone(state.sessions[sessionIndex])) : null;
    if (session) {
      const answerRecord = (session.answer_records || []).find(item => item.question_id === dispute.question_id || (item.word_id === dispute.word_id && !item.regraded && item.correct === false));
      const currentWrongCount = Number.isFinite(Number(session.wrong_count))
        ? Number(session.wrong_count)
        : (session.wrong_details || []).filter(item => !item.regraded).length;
      if (answerRecord && !answerRecord.correct) {
        answerRecord.correct = true;
        answerRecord.regraded = true;
        answerRecord.dispute_status = 'approved';
        answerRecord.corrected_at = Date.now();
      }
      session.correct = Math.min(session.total, Number(session.correct || 0) + 1);
      session.score = session.total ? Math.round(session.correct / session.total * 100) : 0;
      session.wrong_count = Math.max(0, currentWrongCount - 1);
      session.unanswered_count = Math.max(0, Number(session.unanswered_count || 0));
      session.perfect = session.score === 100 && session.wrong_count === 0 && session.unanswered_count === 0;
      session.xp = Number(session.xp || 0) + 20;
      session.regraded_at = Date.now();
      const detail = (session.wrong_details || []).find(item => item.question_id === dispute.question_id || (item.word_id === dispute.word_id && !item.regraded));
      if (detail) {
        detail.regraded = true;
        detail.dispute_status = 'approved';
        detail.corrected_at = Date.now();
      }
    }
  }
  dispute.regraded_at = Date.now();
}
function autoResolveMeaningDisputes(state) {
  let resolved = 0;
  const now = Date.now();
  for (const dispute of state.meaningDisputes || []) {
    if (dispute.status !== 'pending') continue;
    const word = findWord(state, dispute.word_id);
    if (!word || !grade('write_meaning', dispute.answer, wordForGrade(state, word))) continue;
    regradeMeaningDispute(state, dispute);
    dispute.status = 'approved_auto';
    dispute.resolved_at = now;
    dispute.resolved_by = 'system';
    dispute.resolution_note = '기본 유효답 자동 인정';
    resolved++;
  }
  return resolved;
}
// V13.253 선생님이 고른 학교에 보이는 공용 단어(허용 뜻 더하기 · 빼기): 고등학교, 또는 예비고1 반이 있는 학교.
const teacherSharedWord = (school, wordId) => visibleSharedWord(wordId, school, school?.division === 'high' ? null : schoolHasPrehigh(school) ? '예비고1' : '-');
// V13.262 학교 책 + 다른 학교 책을 함께 보는 반(also_for, 지금은 1800 단어장의 SUMUS 초등 예비중1). server/book-reach.mjs.
function booksForSchoolGrade(state, school, grade = null) {
  if (!school) return [];
  return allBooks(state).map(book => bookForSchool(book, school)).filter(book => book && (!book.grade || !grade || book.grade === grade));
}
function wordsForSchoolGrade(state, school, grade = null) {
  const map = new Map();
  for (const book of booksForSchoolGrade(state, school, grade)) {
    for (const word of book.words || []) map.set(word.id, word);
  }
  return [...map.values()];
}
// V13.94 몬스터 잡기 parts of a student's school and grade; V13.100 `scope` keys the clears per range.
function monsterContext(state, p) {
  const school = schoolForProfile(state, p);
  if (!school) return { school: null, scope: '', parts: [] };
  const counts = new Map();
  for (const w of wordsForSchoolGrade(state, school, p.class_name)) counts.set(String(w.range_code), (counts.get(String(w.range_code)) || 0) + 1);
  return { school, scope: monsterScope(school.id, p.class_name), parts: monsterParts(counts) };
}
function recentRangeResults(list, mastery, limit = 30) {
  return list.flatMap(word => (mastery[word.id]?.recent_results || []).map(item => ({ ...item, word_id: word.id })))
    .filter(item => Number.isFinite(Number(item.at)))
    .sort((a, b) => Number(b.at) - Number(a.at))
    .slice(0, limit);
}
// V13.148 칭호 '한 과 정복' · '교과서 정복자': 학습 화면의 과 정복(정답률 95% 이상으로 모든 단어를 푼 범위) 수.
// V13.249 반을 옮기면(중3 → 예비고1) 그 학년 책이 안 보여 과 정복 수가 0이 된다. 옮기기 전 수를 unit_best로 남겨 칭호가 사라지지 않게 한다.
setUnitCounter((state, p) => { const school = p?.role === 'student' ? schoolForProfile(state, p) : null; return Math.max(school ? wordRangeMastery(state, p.id, school, p.class_name).mastered : 0, Number(p?.unit_best || 0)); });
// V13.191 칭호 4탄 시험 범위: 그 학생 학교 · 학년 책의 범위 상태로 한 바퀴 · 모의고사 책 · 시험 전체를 센다(server/titles-4.mjs rangeCounts).
function studentRangeCounts(state, p) {
  const school = p?.role === 'student' ? schoolForProfile(state, p) : null;
  return school ? rangeCounts(booksForSchoolGrade(state, school, p.class_name), wordRangeMastery(state, p.id, school, p.class_name).ranges) : null;
}
setRangeCounter(studentRangeCounts);
// V13.249 반 · 학교를 옮기기 직전: 지금 학년 책으로 센 과 정복 · 시험 범위 칭호 수를 학생 프로필에 남긴다(연습이 끝날 때 남기는 것과 같은 칸).
// V13.260 학생 한 명 반 · 학교 옮기기(학생 고치기 PATCH와 여러 명 처리 'move'가 같이 쓴다). 학교가 바뀌면 하던 연습을 끝내고 로그인을 끊는다.
function moveStudentTo(state, student, nextSchool, nextClass) {
  if (student.class_name !== nextClass || student.school_id !== nextSchool.id) keepRangeTitles(state, student); // V13.249
  student.class_name = nextClass;
  if (student.school_id !== nextSchool.id) {
    for (const practice of state.practices.filter(item => item.student_id === student.id && !item.finished)) finishPractice(practice, state);
    student.division = nextSchool.division;
    student.school_id = nextSchool.id;
    student.school = nextSchool.name;
    state.tokens = state.tokens.filter(tokenItem => tokenItem.user_id !== student.id);
  }
}
// V13.275 단어 파일을 올릴 학교 · 학년(미리보기 · 등록이 같이 쓴다): 맡은 초등 · 중등 학교의 반. 초등은 초5 · 초6만.
// 올린 책은 늘 'import:학교:학년' 한 권이라 앱에 들어 있는 책(1800 · 교과서)이나 다른 학교 책을 바꾸지 못한다.
function importTarget(state, teacher, body) {
  const school = leadSchool(state, teacher, body);
  if (!school || !gradeBooks(school.division)) fail('초등부 · 중등부 학교에서 사용할 수 있어요.', 403);
  const grade = str(body.grade, 10), classes = importClasses(school);
  if (school.division === 'elementary' && grade === '예비중1') fail('예비중1은 중등과 함께 보는 1800 단어장을 써서 따로 올리지 않아요.');
  if (!classes.includes(grade)) fail(`${classes.join(' · ')} 중에서 학년을 선택해주세요.`);
  return { school, grade };
}
// V13.262 부를 넘는 옮기기: 초등 예비중1 → 중등 중1만, 관리자만. 중등 ↔ 고등 · 다른 초등 반은 전처럼 막는다.
export const CROSS_MOVE_MESSAGE = '부를 넘어서는 옮길 수 없어요. 초등 예비중1 → 중학교 중1만 옮길 수 있어요.';
export const CROSS_MOVE_ADMIN_MESSAGE = '예비중1 → 중1 옮기기는 관리자만 할 수 있어요.';
function checkCrossMove(teacher, fromSchool, fromClass, toSchool, toClass, extra = '') {
  if (!crossDivisionMove(fromSchool.division, fromClass, toSchool.division, toClass)) fail(CROSS_MOVE_MESSAGE + (extra ? ' ' + extra : ''), 400);
  if (!isAdmin(teacher)) fail(CROSS_MOVE_ADMIN_MESSAGE, 403);
}
// 여러 명 반 · 학교 옮기기(여러 명 처리 'move' · V13.275 예비중1 → 중1 승인이 같이 쓴다). plan: [[학생, 옮길 학교]].
// 먼저 모두 확인하고(한 명이라도 안 되면 아무도 옮기지 않음) 그다음 옮긴다.
function moveStudentsTo(state, teacher, plan, nextClass) {
  for (const [x, to] of plan) {
    if (to.division !== x.division) checkCrossMove(teacher, { division: x.division }, x.class_name, to, nextClass, '같은 부 학생만 골라 주세요.');
    if (!divisionClassAllowed(to, nextClass)) fail(`${to.name}에는 ${nextClass} 반이 없어요.`);
  }
  for (const [x, to] of plan) moveStudentTo(state, x, to, nextClass);
  clearOverviewCache();
}
function keepRangeTitles(state, student) {
  const school = schoolForProfile(state, student);
  if (!school) return;
  const units = wordRangeMastery(state, student.id, school, student.class_name).mastered;
  if (units > Number(student.unit_best || 0)) student.unit_best = units;
  rememberRangeBest(student, studentRangeCounts(state, student));
}
// V13.249 선생님 "반 전체 학년 올리기"(학생 관리): 지금 고른 학교의 한 반 학생을 모두 다른 반으로 옮긴다.
// 미리보기(GET)와 옮기기(POST)가 같은 계산을 쓴다. 이 학교 학생만 거르고, 저장은 한 번(요청 하나).
function classMovePlan(state, teacher, body) {
  const school = leadSchool(state, teacher, body);
  if (!school) fail('관리 학교를 확인해주세요.', 409);
  const from = str(body.from, 30), to = str(body.to, 30), classes = schoolClasses(school);
  if (!classes.includes(from) || !classes.includes(to)) fail(`${school.name}의 반(${classes.join(' · ')})에서 골라주세요.`);
  if (from === to) fail('옮길 반과 새 반이 같아요.');
  // V13.275 책임은 학년 순서의 바로 다음 반으로만(초5 → 초6, 초6 → 예비중1). 거꾸로 · 건너뛰기는 관리자만.
  if (!isAdmin(teacher) && nextClassOf(school, from) !== to) fail(`${from}은(는) ${nextClassOf(school, from) ? `${nextClassOf(school, from)}(으)로만` : '여기서'} 올릴 수 ${nextClassOf(school, from) ? '있어요' : '없어요'}. 다른 반으로 옮기는 것은 관리자가 해요.`, 403);
  const inSchool = state.profiles.filter(x => x.role === 'student' && !x.preview_owner_id && schoolForProfile(state, x)?.id === school.id);
  const students = inSchool.filter(x => x.class_name === from), already = inSchool.filter(x => x.class_name === to);
  const ids = new Set(students.map(x => x.id));
  const exams = state.exams.filter(e => e.active && e.class_name === from && sameSchool(e, school));
  const assignments = state.assignments.filter(a => a.active && a.class_name === from && sameSchool(a, school));
  const testing = state.examAttempts.filter(a => a.status === 'active' && ids.has(a.student_id) && !examAttemptExpired(a));
  return { school, from, to, students, already, exams, assignments, testing };
}
const classMoveView = plan => ({
  school_id: plan.school.id, school: plan.school.name, from: plan.from, to: plan.to, count: plan.students.length,
  names: plan.students.map(x => x.display_name).sort((a, b) => a.localeCompare(b, 'ko')).slice(0, 40),
  already: plan.already.length,
  exams: plan.exams.map(e => ({ id: e.id, title: e.title })), assignments: plan.assignments.map(a => ({ id: a.id, title: a.title })),
  testing: plan.testing.length
});
// V13.253 범위 하나의 정복 상태(학습 화면 범위 칩). 공용 단어장 단원은 단원을 열 때(GET /shared-words) 이것으로 센다.
function rangeMasteryState(code, list, mastery) {
  let attempted = 0, correct = 0, totalAnswers = 0;
  for (const word of list) {
    const record = mastery[word.id];
    const tries = Number(record?.correct || 0) + Number(record?.wrong || 0);
    if (tries > 0) attempted++;
    correct += Number(record?.correct || 0);
    totalAnswers += tries;
  }
  const accuracy = totalAnswers ? Math.round(correct / totalAnswers * 100) : 0;
  const coverage = list.length ? Math.round(attempted / list.length * 100) : 0;
  const recent = recentRangeResults(list, mastery, 30);
  const recentAccuracy = recent.length ? Math.round(recent.filter(item => item.ok).length / recent.length * 100) : accuracy;
  const recentMinimum = Math.min(20, list.length);
  const recentReady = recent.length >= recentMinimum;
  const achievementAccuracy = recentReady ? recentAccuracy : accuracy;
  let status = 'quest';
  if (attempted > 0 && achievementAccuracy <= 70) status = 'needs_work';
  else if (attempted < list.length) status = attempted ? 'in_progress' : 'quest';
  else if (achievementAccuracy === 100) status = 'perfect';
  else if (achievementAccuracy >= 95) status = 'master';
  else status = 'conquering';
  const conquest = Math.round(achievementAccuracy * (coverage / 100));
  return {
    range_code: code, total: list.length, attempted, accuracy, coverage, conquest, status,
    recent_accuracy: recentAccuracy, recent_samples: recent.length, recent_required: recentMinimum,
    achievement_accuracy: achievementAccuracy, achievement_source: recentReady ? 'recent30' : 'cumulative'
  };
}
function wordRangeMastery(state, studentId, school, grade = null) {
  if (!school) return { ranges: {}, mastered: 0, perfect: 0, total_ranges: 0, conquest: 0 };
  const words = wordsForSchoolGrade(state, school, grade);
  const grouped = new Map();
  for (const word of words) {
    const code = String(word.range_code || '');
    if (!code) continue;
    if (!grouped.has(code)) grouped.set(code, new Map());
    grouped.get(code).set(word.id, word);
  }
  const mastery = state.mastery?.[studentId] || {};
  const ranges = {};
  let mastered = 0, perfect = 0, conquestTotal = 0;
  for (const [code, map] of grouped) {
    const state = rangeMasteryState(code, [...map.values()], mastery);
    if (state.status === 'master' || state.status === 'perfect') mastered++;
    if (state.status === 'perfect') perfect++;
    conquestTotal += state.conquest;
    ranges[code] = state;
  }
  return { ranges, mastered, perfect, total_ranges: grouped.size, conquest: grouped.size ? Math.round(conquestTotal / grouped.size) : 0 };
}
// V13.277 선생님이 맡은 학교 학생 한 명(상세 창 · 메모 · 인계 카드). 지금 고른 학교 · 부가 아니어도 맡은 학교면 된다. 아니면 404.
function ownStudent(state, teacher, ref) {
  const studentId = decodeURIComponent(ref), student = state.profiles.find(x => x.id === studentId && x.role === 'student' && !x.preview_owner_id);
  const school = student && schoolForProfile(state, student);
  if (!student || !school || !teacherOwnsSchool(state, teacher, school) || school.division !== student.division) fail('학생을 찾을 수 없어요.', 404);
  return { student, school };
}
const cardOf = (state, student, school) => studentCard(state, student, {
  school, sameSchool, dayKey, weekStart: rankingWeek, lastActiveAt, coins: x => coinBalance(state, x), activity: activityOf, sessionRow: sessionSummary,
  wordMastery: x => wordRangeMastery(state, x.id, school, x.class_name)
});
// 단어장마다 진도 줄: 학교 책 + 해 본 공용 단어장(능률VOCA). 정복 상태는 학습 화면 범위 칩과 같은 rangeMasteryState.
function progressRows(state, student, school, grade) {
  const rows = bookProgress(booksForSchoolGrade(state, school, grade), wordRangeMastery(state, student.id, school, grade).ranges);
  const mastery = state.mastery?.[student.id] || {};
  for (const book of visibleSharedBooks(school, grade)) {
    const units = new Map();
    for (const w of book.words) { if (!units.has(w.range_code)) units.set(w.range_code, []); units.get(w.range_code).push(w); }
    const row = sumRanges([...units].map(([code, words]) => rangeMasteryState(code, words, mastery)));
    if (row.started) rows.push({ title: book.title, ...row });
  }
  return rows;
}
function handoverOf(state, student, school) {
  const all = mySessions(state, student.id), own = s => s.division === school.division && sameSchool(s, school);
  const counted = all.filter(s => s.school_id || own(s)); // 첫 화면 statSessions와 같은 기록(옮기기 전 학교 포함)
  // 옮기기 전 학교 · 학년: 가장 최근 기록 중 지금과 다른 곳. 그때 책이 지금 책과 같으면(반만 옮김) 다시 보이지 않는다.
  const schoolOf = record => state.schools.find(s => s.id === record.school_id) || state.schools.find(s => sameSchool(record, s)) || null;
  const books = progressRows(state, student, school, student.class_name);
  let before = null, prev = null;
  for (const s of all) if ((!own(s) || (s.grade && s.grade !== student.class_name)) && Number(s.created_at || 0) > Number(prev?.created_at || 0)) prev = s;
  const prevSchool = prev && schoolOf(prev);
  if (prevSchool) {
    const now = new Set(books.map(b => b.title)), rows = progressRows(state, student, prevSchool, prev.grade || null).filter(b => b.started && !now.has(b.title));
    if (rows.length) before = { school: prevSchool.name, class_name: prev.grade || '', books: rows.slice(0, 4) };
  }
  return handoverCard(state, student, {
    card: cardOf(state, student, school), books, before, schoolOf, weekStart: rankingWeek, notes: notesView(state, student.id),
    streak: growthFor([...counted, ...bonusRecords(student)], guardDayKeys(counted, student.streak_guard)).streak,
    wordsOf: ids => {
      const found = new Map(), take = list => { for (const w of list) if (ids.has(w.id) && !found.has(w.id)) found.set(w.id, w); };
      for (const book of [...allBooks(state), ...SHARED_BOOKS]) take(book.words || []);
      take(ybmKimRetiredWords);
      return found;
    }
  });
}
function composeDailyQuest(state, studentId, school, grade, target = 20) {
  const words = wordsForSchoolGrade(state, school, grade);
  const mastery = state.mastery?.[studentId] || {};
  const limit = Math.min(Math.max(1, Number(target) || 20), 20, words.length);
  const byLastSeen = (a, b) => Number(mastery[a.id]?.last_seen || 0) - Number(mastery[b.id]?.last_seen || 0);
  const wrongPool = words.filter(word => {
    const m = mastery[word.id];
    if (!m) return false;
    const recent = m.recent_results || [];
    return Number(m.wrong || 0) > 0 && (recent.at(-1)?.ok === false || Number(m.mastery || 0) < 80);
  }).sort((a, b) =>
    Number(mastery[b.id]?.last_wrong_at || 0) - Number(mastery[a.id]?.last_wrong_at || 0) ||
    Number(mastery[a.id]?.mastery || 0) - Number(mastery[b.id]?.mastery || 0)
  );
  const newPool = words.filter(word => {
    const m = mastery[word.id];
    return !m || Number(m.correct || 0) + Number(m.wrong || 0) === 0;
  });
  const selected = new Map();
  const mix = { wrong: 0, review: 0, new: 0 };
  const take = (pool, count, key) => {
    for (const word of pool) {
      if (selected.size >= limit || mix[key] >= count) break;
      if (selected.has(word.id)) continue;
      selected.set(word.id, word); mix[key]++;
    }
  };
  take(wrongPool, 8, 'wrong');
  const stalePool = words.filter(word => !selected.has(word.id) && !newPool.some(item => item.id === word.id) && mastery[word.id]?.last_seen).sort(byLastSeen);
  take(stalePool, 6, 'review');
  take(shuffle(newPool), 6, 'new');
  const fillPools = [
    ['wrong', wrongPool],
    ['review', stalePool],
    ['new', shuffle(newPool)],
    ['review', words.filter(word => !selected.has(word.id)).sort(byLastSeen)]
  ];
  for (const [key, pool] of fillPools) {
    for (const word of pool) {
      if (selected.size >= limit) break;
      if (selected.has(word.id)) continue;
      selected.set(word.id, word); mix[key]++;
    }
  }
  const chosen = [...selected.values()];
  return { words: chosen, mix, target: chosen.length, range_codes: [...new Set(chosen.map(word => String(word.range_code)))].filter(Boolean) };
}
// How far today's recommended study has gone: answers in daily-quest records finished today
// plus the one in progress. The goal is the running quest's size, or today's composed size.
export function dailyQuestProgress(sessions, activePractice, target, now = Date.now()) {
  const today = dayKey(now);
  const running = activePractice && activePractice.daily_quest && !activePractice.finished ? activePractice : null;
  const goal = Math.max(1, Number(running ? running.target : target) || 20);
  const finishedAnswers = (sessions || [])
    .filter(s => s.daily_quest && dayKey(s.created_at) === today)
    .reduce((n, s) => n + Number(s.answered_count ?? s.total ?? 0), 0);
  const done = Math.min(goal, finishedAnswers + (running ? Number(running.score_total || 0) : 0));
  return { done_today: done, goal_today: goal, completed_today: done >= goal };
}
// V13.112 시험 구분: every book is of 'midterm' (중간고사) or 'final' (기말고사). The books that were there before
// the final exam words came are all 중간고사; the final ones carry exam_period: 'final' themselves.
const withExamPeriod = book => book.exam_period === 'final' || book.exam_period === 'midterm' ? book : { ...book, exam_period: 'midterm' };
// V13.249 큰 단어장(client_slim, 예비고1 1800단어)은 첫 화면에 정답 인정 목록(accepted_meanings)을 싣지 않는다.
// 채점은 서버가 책 원본으로 하고 화면은 그 칸을 쓰지 않는다. 책마다 한 번만 만들어 둔다.
const slimBooks = new WeakMap();
function clientBook(book) {
  if (!book.client_slim) return book;
  if (!slimBooks.has(book)) slimBooks.set(book, { ...book, words: book.words.map(({ accepted_meanings, ...w }) => w) });
  return slimBooks.get(book);
}
export function allBooks(state) { return [...builtinBooks.map(withoutLegacySeonbu44), seonbu44Correction, seonbuExternalFinalBook, ...middleGrade2Books, ...middleGrade2FinalBooks, ...middleGrade3Books, ...ybmKimHighBooks, ...ybmKimFinalBooks, ...ybmParkSeonbuBooks, gangseoSepMockBook, danwonSepMockBook, danwon2SepMockBook, prehigh1Book, ...danwonMiddleBooks, ...state.extraBooks].map(withExamPeriod); }
// V13.253 공용 단어장(능률VOCA 어원편) 범위('DAY 01', 'DAY 01@h' 표제어만, 'DAY 01@d' 파생어만)도 여기서 푼다.
// 학교 책 범위는 전과 같고, 공용 범위는 그 학교 · 학년에게 보일 때만(server/shared-books.mjs). 유형을 붙였는데 0개면 못 찾은 것으로 본다.
export function scopedWords(state, schoolRef, ranges, grade = null) {
  const school = schoolByRef(state, schoolRef);
  if (!school || !Array.isArray(ranges) || !ranges.length) fail('학교와 범위를 선택해주세요.');
  const codes = ranges.map(String);
  const shared = codes.map(code => sharedRangeWords(code, school, grade));
  if (shared.some(list => list && !list.length)) fail('선택한 범위를 찾을 수 없습니다.');
  const own = codes.filter((code, i) => !shared[i]);
  const extra = shared.filter(Boolean).flat();
  if (!own.length) return [...new Map(extra.map(w => [w.id, w])).values()];
  const words = wordsForSchoolGrade(state, school, grade);
  if (!own.every(r => words.some(w => w.range_code === r))) fail('선택한 범위를 찾을 수 없습니다.');
  const picked = words.filter(w => own.includes(w.range_code));
  if (!extra.length) return picked;
  const seen = new Set(picked.map(w => w.id));
  return [...picked, ...extra.filter(w => !seen.has(w.id) && seen.add(w.id))];
}
function mySessions(state, student) { return state.sessions.filter(s => s.student_id === student); }
// V13.70 practices plus the bonus rows (robot matches, teacher exams): what 경험치, levels, pets
// and coins are counted from. Screens that list practices use mySessions.
function xpSessions(state, student, profile = state.profiles.find(x => x.id === student)) {
  return [...mySessions(state, student), ...bonusRecords(profile)];
}
// V13.77 저녁 공부 알림 (run by the daily Cloudflare cron): who gets one, and the messages.
export function runEveningReminders(state, now = Date.now()) {
  const today = dayKey(now);
  const studied = new Set();
  for (const s of state.sessions) if (Number(s.created_at || 0) > now - 2 * DAY_MS && dayKey(Number(s.created_at)) === today) studied.add(s.student_id);
  for (const x of state.practices) if (Number(x.started_at || 0) > now - 2 * DAY_MS && dayKey(Number(x.started_at)) === today && Number(x.total || 0) > 0) studied.add(x.student_id);
  return eveningReminders(state, {
    now,
    studiedToday: p => studied.has(p.id),
    extra: p => {
      const g = stats(state, p);
      const pet = g.pet?.name || CHARACTERS[g.pet?.key || p.avatar_key]?.ko || '';
      return { streak: Number(g.streak || 0), pet };
    }
  });
}
// V13.76 the student's last activity before today (for the pet's 보고 싶었어).
function lastActiveBefore(state, p, now = Date.now()) {
  const today = dayKey(now), times = [Number(p.care?.last_at || 0)];
  for (const s of state.sessions) if (s.student_id === p.id) times.push(Number(s.created_at || 0));
  for (const b of state.battles || []) if (b.host_id === p.id || b.guest_id === p.id) times.push(Number(b.finished_at || b.created_at || 0));
  for (const x of p.attendance?.log || []) times.push(Number(x.at || 0));
  // Robot matches and teacher exams count too (they pay through the bonus ledger).
  for (const r of bonusRecords(p)) times.push(Number(r.created_at || 0));
  for (const a of state.examAttempts || []) if (a.student_id === p.id) times.push(Number(a.submitted_at || a.started_at || 0));
  return Math.max(0, ...times.filter(t => t && dayKey(t) !== today));
}
const coinBalance = (state, p) => pointsAndPets(state, p, xpSessions(state, p.id, p)).points_balance;
// V13.260 선생님 학생 표 "코인" 열(server/teacher-overview.mjs): 연습 보상 합은 요약이 한 번 훑으며 모으고, 나머지는 여기서 학생 한 명 칸만 본다.
// coinBalance와 같은 값(server/teacher-students-check.mjs가 비교). 대결 표는 요약을 계산할 때 한 번만 나눈다.
function overviewCoinExtra(state) {
  let index = null, prizes = null;
  return p => {
    index ||= battleIndex(state);
    if (!prizes) { // tournamentPrizes와 같은 규칙(우승 상금 · 준우승 절반)을 대회 목록 한 번만 훑어서
      prizes = new Map();
      for (const t of state.tournaments || []) {
        if (t.status !== 'finished' || !t.prize) continue;
        if (t.champion) prizes.set(t.champion, (prizes.get(t.champion) || 0) + t.prize);
        if (t.runner_up && t.runner_up !== t.champion) prizes.set(t.runner_up, (prizes.get(t.runner_up) || 0) + Math.floor(t.prize / 2));
      }
    }
    const battle = battleRecord(state, p.id, index);
    const bonusRows = bonusRecords(p).reduce((n, s) => n + Number(s.reward_points || 0), 0);
    return bonusRows + (prizes.get(p.id) || 0) + rewardIncome(p) - Number(p.points_spent || 0) + battle.net - battle.held;
  };
}
const overviewDeps = (state, p, schools = teacherAllSchools(state, p)) => ({ schools, sameSchool, dayKey, weekStart: rankingWeek, lastActiveAt, coinExtra: overviewCoinExtra(state) });
// Coins (코인, stored as reward points) are earned per finished practice and as tournament
// prizes, spent in the shop, and won or lost in yacha battles; pets grow separately with 경험치.
function pointsAndPets(state, p, sessions, battles = null) {
  const earned = sessions.reduce((n, s) => n + Number(s.reward_points || 0), 0);
  const spent = Number(p.points_spent || 0);
  const battle = battleRecord(state, p.id, battles);
  const prizes = tournamentPrizes(state, p.id);
  const pets = petProgress(p.pets, sessions, p.avatar_key);
  // Stakes of matches that have not been settled yet are held back, so a late result can
  // never be absorbed by a balance that was spent in the meantime.
  // V13.67: attendance, capsule refunds, coin capsule and double-chance pay-outs (rewards.mjs).
  // V13.70: robot-match and exam coins come in `sessions` as bonus rows (xpSessions).
  const bonus = rewardIncome(p);
  return { reward_points: earned, points_spent: spent, prize_points: prizes, bonus_points: bonus, points_balance: Math.max(0, earned + prizes + bonus - spent + battle.net - battle.held), battle, pets, pet: pets.find(x => x.active) || null, needs_pet_pick: p.role === 'student' && !pets.length };
}

// V13.131: 펫만 필요할 때(친구 목록, 대결 방 참가자). 친구마다 전체 sessions · battles를 훑는 pointsAndPets 대신
// createCompetition이 한 번 나눠 둔 학생별 기록(ctx.sessionsOf = 연습 + 보너스 줄, xpSessions와 같다)으로 센다.
const activePetOf = (ctx, p) => petProgress(p.pets, ctx.sessionsOf(p.id), p.avatar_key).find(x => x.active) || null;

// Yacha battles: 1:1 word duels between students of the same school and grade. The
// match itself runs in a battle room (cloudflare/battle-room.mjs); this state only
// keeps rooms, tickets and results. The winner takes the stake from the loser.
export const BATTLE_STAKES = [10, 30, 50];
export const BATTLE_DAILY_LOSS_CAP = 150;
const BATTLE_WAIT_MS = 10 * 60000;   // a room nobody joins closes
const BATTLE_STALE_MS = 20 * 60000;  // after this a match that has not reported stops blocking new ones
const BATTLE_ABANDON_MS = 2 * 3600000; // a match that never reported by then is called off
const BATTLE_KEEP_CANCELLED_MS = 7 * 86400000;
const BATTLE_QUESTIONS = 40;
const BATTLE_REMATCH_WINDOW_MS = 2 * 60000; // a rematch can be asked for this long after a match
// V13.68: no daily limit on rematches or challenges; the daily coin-loss cap still applies, and
// the league and titles still count only three matches a day with the same friend.
const battleIsOpen = (b, now) => (b.status === 'waiting' && now - b.created_at < BATTLE_WAIT_MS) || (b.status === 'active' && now - (b.joined_at || b.created_at) < BATTLE_STALE_MS);
const openBattleFor = (state, pid, now) => (state.battles || []).find(b => (b.host_id === pid || b.guest_id === pid) && battleIsOpen(b, now));
// V13.131: 선생님 화면처럼 여러 학생의 battleRecord를 한 번에 셀 때, 대결 목록을 학생마다 다시 훑지 않고 한 번만 나눠 둔다.
function battleIndex(state) {
  const index = new Map();
  for (const b of state.battles || []) {
    if (b.status !== 'finished' && b.status !== 'active') continue;
    for (const pid of new Set([b.host_id, b.guest_id])) {
      if (!pid) continue;
      if (!index.has(pid)) index.set(pid, { finished: [], active: [] });
      index.get(pid)[b.status].push(b);
    }
  }
  return index;
}
function battleRecord(state, pid, index = null) {
  const mine = index ? index.get(pid) || { finished: [], active: [] } : null;
  const rows = mine ? mine.finished : (state.battles || []).filter(b => b.status === 'finished' && (b.host_id === pid || b.guest_id === pid));
  const wins = rows.filter(b => b.winner === pid), losses = rows.filter(b => b.loser === pid);
  const held = (mine ? mine.active : (state.battles || []).filter(b => b.status === 'active' && (b.host_id === pid || b.guest_id === pid))).reduce((n, b) => n + b.stake, 0);
  return { wins: wins.length, losses: losses.length, draws: rows.length - wins.length - losses.length, win_rate: rows.length ? Math.round(wins.length / rows.length * 100) : null, net: wins.reduce((n, b) => n + b.stake, 0) - losses.reduce((n, b) => n + b.stake, 0), held, ...battleStreaks(rows, pid) };
}
// Closes rooms nobody joined, calls off matches that never reported, drops tickets and
// ranges once a battle is over, and forgets old cancelled rooms (the state is uploaded
// whole on every backup, so it should not keep growing).
export function tidyBattles(state, now = Date.now()) {
  if (!Array.isArray(state.battles)) return false;
  let changed = false;
  for (const b of state.battles) {
    const expired = (b.status === 'waiting' && now - b.created_at >= BATTLE_WAIT_MS) || (b.status === 'active' && now - (b.joined_at || b.created_at) >= BATTLE_ABANDON_MS);
    if (expired) { Object.assign(b, { status: 'cancelled', reason: 'expired', finished_at: now }); changed = true; }
    // A finished match keeps its ranges while a rematch can still be asked for.
    const rematchOpen = b.status === 'finished' && now - (b.finished_at || 0) < BATTLE_REMATCH_WINDOW_MS;
    if (!['waiting', 'active'].includes(b.status) && (b.tickets || ((b.range_codes || b.guest_range_codes) && !rematchOpen))) { delete b.tickets; if (!rematchOpen) { delete b.range_codes; delete b.guest_range_codes; } changed = true; }
  }
  const kept = state.battles.filter(b => !(b.status === 'cancelled' && now - (b.finished_at || b.created_at) >= BATTLE_KEEP_CANCELLED_MS));
  if (kept.length !== state.battles.length) { state.battles = kept; changed = true; }
  // V13.66: a tournament called off is forgotten after a week (finished ones stay: they
  // carry champions and prizes).
  if (Array.isArray(state.tournaments)) {
    const tournaments = state.tournaments.filter(t => !(t.status === 'cancelled' && now - (t.finished_at || t.created_at) >= BATTLE_KEEP_CANCELLED_MS));
    if (tournaments.length !== state.tournaments.length) { state.tournaments = tournaments; changed = true; }
  }
  return changed;
}
// A legendary pet (coin capsule or, V13.98, a 영웅 알) is news for the whole school.
function announceLegend(state, p, key, where, rank = '전설') {
  const school = schoolForProfile(state, p);
  if (!school) return {};
  const students = state.profiles.filter(x => x.id !== p.id && isRankedStudent(x) && schoolForProfile(state, x)?.id === school.id);
  const name = CHARACTERS[key]?.ko || `${rank} 펫`;
  const posted = postLegend(state, school, students, { text: `${p.display_name} 학생이 ${where}에서 ${rank} 펫 ${eulReul(name)} 만났어요!`, id: randomUUID(), ...(rank === '신화' ? { title: '✨ 신화 소식' } : {}) });
  return { legend_news: posted.news, _push: students.length ? [posted.message] : [] };
}
// V13.125 다른 학교와 야차전: while the teacher's switch is on (the default), a student battles
// anyone of the same 부 and 학년 (sameGradeBand); off, only the same school and grade as before.
const battleCrossSchool = state => state.battleSettings?.cross_school !== false;
const battleWhoText = state => battleCrossSchool(state) ? '같은 학년 친구(다른 학교도 가능)' : '같은 학교·학년 친구';
function battleMatchable(state, a, b) {
  const sa = schoolForProfile(state, a), sb = schoolForProfile(state, b);
  if (!sa || !sb || gradeOf(a.class_name) !== gradeOf(b.class_name)) return false;
  if (sa.id === sb.id) return true;
  return battleCrossSchool(state) && sameGradeBand({ division: sa.division, class_name: a.class_name }, { division: sb.division, class_name: b.class_name });
}
// Whether p may enter this waiting room. Asked again on every join, so turning the switch off
// closes rooms of other schools that are still waiting. Tournament rooms stay in their school.
function battleRoomOpenTo(state, battle, p) {
  const school = schoolForProfile(state, p);
  if (!school || gradeOf(p.class_name) !== battle.grade) return false;
  if (school.id === battle.school_id) return true;
  // V13.198 학교별 단어 대회: 그 대회 선수면 다른 학교 방(대회 경기)에도 들어간다.
  if (battle.tournament_id) { const t = (state.tournaments || []).find(x => x.id === battle.tournament_id); return !!t?.players.includes(p.id) && tournamentHasSchool(t, school.id); }
  if (!battleCrossSchool(state)) return false;
  const hostSchool = state.schools.find(s => s.id === battle.school_id);
  return !!hostSchool && sameGradeBand({ division: hostSchool.division, class_name: battle.grade }, { division: school.division, class_name: p.class_name });
}
function findJoinableBattle(state, p, code, now) {
  const battle = (state.battles || []).find(b => b.code === code && b.status === 'waiting' && battleIsOpen(b, now));
  // Rooms of other grades (or, with the switch off, other schools), and rematch rooms for
  // someone else, answer exactly like missing ones, so codes cannot be probed.
  if (!battle || !battleRoomOpenTo(state, battle, p) || (battle.invite_id && battle.invite_id !== p.id)) fail(`대결 방을 찾지 못했어요. 코드를 다시 확인해주세요. ${battleWhoText(state)}의 방만 들어갈 수 있어요.`, 404);
  return battle;
}
const battleLossToday = (state, pid, now) => (state.battles || []).filter(b => b.status === 'finished' && b.loser === pid && dayKey(b.finished_at) === dayKey(now)).reduce((n, b) => n + b.stake, 0);
// What the room shows about a player: pet, win streak, and (V13.66) title and league tier.
function battlePlayer(state, p, ranges = null, ctx = createCompetition(state)) {
  const pet = activePetOf(ctx, p);
  return { id: p.id, name: p.display_name, school: schoolForProfile(state, p)?.name || '', pet: pet ? { key: pet.key, form: pet.form, name: pet.name || '' } : null, streak: battleRecord(state, p.id).streak, title: ctx.displayTitle(p), tier: ctx.league(p.id).tier.key, ...(ranges ? { ranges } : {}) };
}
// V13.94 단어 범위: 'each' (each player gets the words of their own range; the default) or
// 'same' (both get the host's words: a tournament, an old room, or a host who asked for it).
const rangeModeOf = value => value === 'same' ? 'same' : 'each';
const cleanRanges = value => Array.isArray(value) ? [...new Set(value.map(String))].slice(0, 60) : [];
const sameRanges = (a, b) => a.length === b.length && a.every(code => b.includes(code));
// What a joining student is told about a room's school. Range codes mean different 과 at each
// school (21 and 24), so a room of another school is always 각자 내 범위.
function battleRoomSchools(state, battle, p) {
  const hostSchool = state.schools.find(s => s.id === battle.school_id), cross = !!hostSchool && hostSchool.id !== schoolForProfile(state, p)?.id;
  return { range_mode: cross ? 'each' : rangeModeOf(battle.range_mode), host_school: hostSchool?.name || '', cross_school: cross };
}
function checkBattleEntry(state, p, stake, now) {
  if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
  if (openBattleFor(state, p.id, now)) fail('이미 진행 중인 대결이 있어요.', 409);
  const balance = pointsAndPets(state, p, xpSessions(state, p.id, p)).points_balance;
  if (balance < stake) fail(`판돈 ${stake}코인이 필요해요. 지금 ${balance}코인이 있어요.`);
  if (battleLossToday(state, p.id, now) + stake > BATTLE_DAILY_LOSS_CAP) fail(`대결로 하루에 잃을 수 있는 코인은 ${BATTLE_DAILY_LOSS_CAP}코인까지예요. 내일 다시 도전해요.`);
}
const battleTicket = () => randomBytes(18).toString('hex');
// Builds the questions and opens a waiting room (a new one, or a rematch with `extra`).
// Opening and cancelling rooms over and over would fill the battle list (and, for a
// challenge, the friend's phone): a student opens at most this many rooms in 10 minutes.
const BATTLE_ROOMS_PER_10_MIN = 12;
const CHALLENGE_PUSH_GAP_MS = 3 * 60000;
function openBattleRoom(state, p, school, stake, rangeCodes, now, extra = {}) {
  if (!rangeCodes.length) fail('대결할 단어 범위를 골라주세요.');
  if (!extra.tournament_id && (state.battles || []).filter(b => b.host_id === p.id && !b.tournament_id && now - (b.created_at || 0) < 600000).length >= BATTLE_ROOMS_PER_10_MIN) fail('방을 너무 자주 만들었어요. 잠시 뒤에 다시 해 주세요.', 429);
  const words = scopedWords(state, school.id, rangeCodes, p.class_name);
  if (words.length < 8) fail('단어가 8개 이상인 범위를 골라주세요.', 409);
  // V13.67: 스피드전 (four choices) or 실력전 (spelling words mixed in).
  const mode = battleMode(extra.mode);
  extra = { ...extra, mode, range_mode: extra.tournament_id ? 'same' : rangeModeOf(extra.range_mode) };
  const questions = battleQuestions(words, mode, BATTLE_QUESTIONS);
  if (questions.length < 8) fail('뜻이 서로 다른 단어가 부족해요. 범위를 더 골라주세요.', 409);
  state.battles ||= [];
  const openCodes = new Set(state.battles.filter(b => battleIsOpen(b, now)).map(b => b.code));
  let code;
  do code = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000)); while (openCodes.has(code));
  const battle = { id: randomUUID(), code, status: 'waiting', school_id: school.id, division: school.division, grade: gradeOf(p.class_name), host_id: p.id, guest_id: null, stake, range_codes: rangeCodes, tickets: { [p.id]: battleTicket() }, created_at: now, ...extra };
  state.battles.push(battle);
  return { id: battle.id, code, stake, status: 'waiting', ticket: battle.tickets[p.id], expires_at: now + BATTLE_WAIT_MS,
    mode, range_mode: battle.range_mode, _battle: { action: 'init', id: battle.id, stake, label: extra.label || null, mode, host: battlePlayer(state, p, rangeCodes), questions, tickets: battle.tickets, expires_at: now + BATTLE_WAIT_MS } };
}

// V13.61 challenges: a room for one named friend. The friend sees it on the home screen
// (bootstrap + a light poll) and accepts or declines it there. V13.125: friends of the same 부 and
// 학년 at other schools too (battleMatchable), in one list with the school name: my school first
// (my class on top), then the other schools.
function battleFriends(state, p, now) {
  const school = schoolForProfile(state, p);
  const ctx = createCompetition(state, now);
  return state.profiles
    .filter(x => x.id !== p.id && x.role === 'student' && x.active !== false && !x.preview_owner_id && x.pets?.length && battleMatchable(state, p, x))
    .map(x => {
      const pet = activePetOf(ctx, x), xs = schoolForProfile(state, x), mine = xs?.id === school?.id;
      return { id: x.id, name: x.display_name, school: xs?.name || '', class_name: x.class_name || '', same_class: mine && x.class_name === p.class_name, pet: pet ? { key: pet.key, form: pet.form } : null, title: ctx.displayTitle(x), tier: ctx.league(x.id).tier.key, busy: !!openBattleFor(state, x.id, now), invited: !!battleInviteFor(state, x, now), _order: [mine ? 0 : 1, xs?.sort_order || 999] };
    })
    .sort((a, b) => Number(b.same_class) - Number(a.same_class) || a._order[0] - b._order[0] || a._order[1] - b._order[1] || a.name.localeCompare(b.name, 'ko'))
    .map(({ _order, ...x }) => x);
}
function battleInviteFor(state, p, now) {
  const b = (state.battles || []).filter(x => x.challenge && x.invite_id === p.id && x.status === 'waiting' && battleIsOpen(x, now)).sort((x, y) => y.created_at - x.created_at)[0];
  if (!b) return null;
  // V13.125: a challenge from another school disappears once the switch is turned off.
  if (!battleRoomOpenTo(state, b, p)) return null;
  const host = state.profiles.find(x => x.id === b.host_id);
  const t = b.tournament_id ? (state.tournaments || []).find(x => x.id === b.tournament_id) : null;
  return { id: b.id, code: b.code, stake: b.stake, mode: battleMode(b.mode), ...battleRoomSchools(state, b, p), host_ranges: b.range_codes || [], host: host?.display_name || '', expires_at: b.created_at + BATTLE_WAIT_MS, ...(t ? { tournament: { id: t.id, name: t.name, round: b.label || '' } } : {}) };
}

// V13.129: 아직 정산하지 않은 대결인지(상태를 복사하지 않고 지금 상태만 본다). 이미 끝난 대결의 재시도 보고는 바로 끝낸다.
export const battleReportPending = (state, result) => (state.battles || []).some(x => x.id === result?.id && ['waiting', 'active'].includes(x.status));
// Called by the battle room (never by a browser) when a match ends. Idempotent.
export function settleBattle(state, result) {
  const b = (state.battles || []).find(x => x.id === result?.id);
  if (!b || !['waiting', 'active'].includes(b.status)) return false;
  const players = [b.host_id, b.guest_id];
  if (result.reason === 'cancelled' || !b.guest_id) { b.status = 'cancelled'; b.finished_at = Date.now(); return true; }
  const winner = players.includes(result.winner) ? result.winner : null;
  const skills = Object.fromEntries(players.map(id => [id, Math.max(0, Math.min(99, Math.floor(Number(result.skills?.[id]) || 0)))]).filter(([, n]) => n > 0));
  // V13.94: HP went from 100 to 250; a match keeps the full HP it was played with.
  const maxHp = Math.max(1, Math.min(1000, Math.floor(Number(result.max_hp) || 100)));
  Object.assign(b, { status: 'finished', winner, loser: winner ? players.find(id => id !== winner) : null, reason: String(result.reason || 'end').slice(0, 20), hp: result.hp || {}, max_hp: maxHp, ...(Object.keys(skills).length ? { skills } : {}), finished_at: Date.now() });
  if (b.tournament_id) settleTournamentMatch(state, b);
  for (const id of players) {
    const me = state.profiles.find(x => x.id === id), other = state.profiles.find(x => x.id === (id === b.host_id ? b.guest_id : b.host_id));
    logActivity(me, 'yacha', `${b.tournament_id ? '야차 대회' : '야차전'} ${!winner ? '무' : winner === id ? '승' : '패'}${other ? ` · ${String(other.display_name || '').slice(0, 10)}` : ''}`, b.finished_at);
  }
  return true;
}
// V13.66: a finished tournament room decides its match; a draw is played again.
function settleTournamentMatch(state, b) {
  const t = (state.tournaments || []).find(x => x.id === b.tournament_id);
  const found = t?.status === 'active' ? findMatch(t, b.match_id) : null;
  if (!found || found.match.winner) return;
  if (b.winner && [found.match.a, found.match.b].includes(b.winner)) decideMatch(t, found.match.id, b.winner, 'match', b.finished_at);
  else { found.match.draws = Number(found.match.draws || 0) + 1; delete found.match.battle_id; }
}
/* ---------- V13.128 던전 방 (docs/dungeon-design.md 2 · 9번) ---------- */
// 파티 하나 = 던전 방 하나(cloudflare/dungeon-room.mjs). 이 상태에는 방 목록(초대 코드, 파티원, 입장표)만 두고,
// 판은 방이 server/dungeon-engine.mjs로 돌린다. 방은 끝날 때(또는 아무도 시작하지 않고 닫힐 때) 결과를
// 여기에 한 번 보고한다(settleDungeon, report_id로 두 번 처리하지 않는다). V13.143: 코인 · 기록 보드 · 칭호는 server/dungeon-records.mjs.
export const DUNGEON_LOBBY_MS = 15 * 60000;     // 방(로비)에서 15분 안에 시작하지 않으면 닫힌다(방이 보고한다)
const DUNGEON_ABANDON_MS = 2 * 3600000;        // 그때까지 보고가 없는 방은 정리한다
const DUNGEON_KEEP_MS = 7 * 86400000;          // 끝난 방 기록은 일주일만 둔다(상태가 계속 커지지 않게)
const DUNGEON_ROOMS_PER_10_MIN = 8;
const DUNGEON_INVITE_PUSH_GAP_MS = 3 * 60000;  // 같은 친구에게 초대 알림은 3분에 한 번
export const DUNGEON_BOT_LIMIT = 2;            // 빈자리 봇 동료(방장 + 봇 2 = 3명)
const dungeonIsOpen = (d, now) => d.status === 'open' && now - d.created_at < DUNGEON_ABANDON_MS;
const dungeonMembers = d => (d.members || []).filter(id => !(d.left || []).includes(id));
const openDungeonFor = (state, pid, now) => (state.dungeons || []).find(d => dungeonIsOpen(d, now) && dungeonMembers(d).includes(pid));
// 같은 학년이면 학교가 달라도 된다(설계 2번). 부(중·고)와 학년이 같아야 한다.
function dungeonMatchable(state, a, b) {
  const sa = schoolForProfile(state, a), sb = schoolForProfile(state, b);
  if (!sa || !sb || gradeOf(a.class_name) !== gradeOf(b.class_name)) return false;
  return sa.id === sb.id || sameGradeBand({ division: sa.division, class_name: a.class_name }, { division: sb.division, class_name: b.class_name });
}
const dungeonCleared = p => CUT_KEYS.filter(cut => (p.dungeon_cleared || []).includes(cut));
// 학생 한 명의 던전 문제 풀: 고른 범위(+ 앞쪽 범위 · 나머지 단어 · 틀린 단어로 보충, server/dungeon-words.mjs).
function dungeonQuestionsFor(state, p, rangeCodes) {
  const school = schoolForProfile(state, p);
  if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
  const ranges = cleanRanges(rangeCodes);
  const own = scopedWords(state, school.id, ranges, p.class_name);
  const words = wordsForSchoolGrade(state, school, p.class_name);
  const byCode = (a, b) => String(a).localeCompare(String(b), 'ko', { numeric: true });
  const first = [...ranges].sort(byCode)[0];
  const picked = new Set(ranges);
  // 앞쪽 범위: 고른 범위보다 앞에 있는 과, 가까운 과부터.
  const earlierCodes = [...new Set(words.map(w => String(w.range_code)))].filter(code => !picked.has(code) && byCode(code, first) < 0).sort(byCode).reverse();
  const earlier = earlierCodes.flatMap(code => words.filter(w => String(w.range_code) === code));
  const extra = words.filter(w => !picked.has(String(w.range_code)) && !earlierCodes.includes(String(w.range_code)));
  const mastery = state.mastery[p.id] || {};
  const wrong = words.filter(w => Number(mastery[w.id]?.wrong || 0) > 0);
  const all = allBooks(state).filter(book => !book.school_id || schoolByRef(state, book.school_id)?.division === school.division || bookForSchool(book, school)).flatMap(book => book.words || []);
  const built = dungeonQuestions({ own, earlier, extra, wrong, all });
  if (!built.ok) fail(`던전 문제 풀이 ${built.min}단어 이상이어야 해요. 지금 ${built.questions.length}단어예요. 범위를 더 골라 주세요.`, 409);
  return { ranges, ...built };
}
function dungeonPlayer(state, p, rangeCodes) {
  const pet = pointsAndPets(state, p, xpSessions(state, p.id, p)).pet;
  const built = dungeonQuestionsFor(state, p, rangeCodes);
  return { player: { id: p.id, name: p.display_name, grade: gradeOf(p.class_name), school: schoolForProfile(state, p)?.name || '', pet: pet ? { key: pet.key, form: pet.form, name: pet.name || '' } : null, questions: built.questions, cleared: dungeonCleared(p), bot: false }, ranges: built.ranges, own: built.own };
}
function checkDungeonEntry(state, p, now) {
  if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
  if (openDungeonFor(state, p.id, now)) fail('이미 들어가 있는 던전 방이 있어요.', 409);
}
// 방 목록 정리: 오래 보고가 없는 방을 닫고, 끝난 방의 입장표를 지우고, 일주일 지난 방을 잊는다.
export function tidyDungeons(state, now = Date.now()) {
  if (!Array.isArray(state.dungeons)) return false;
  let changed = false;
  for (const d of state.dungeons) {
    if (d.status === 'open' && now - d.created_at >= DUNGEON_ABANDON_MS) { Object.assign(d, { status: 'cancelled', reason: 'expired', finished_at: now }); changed = true; }
    if (d.status !== 'open' && (d.tickets || d.invites?.length)) { delete d.tickets; d.invites = []; changed = true; }
  }
  const kept = state.dungeons.filter(d => d.status === 'open' || now - (d.finished_at || d.created_at) < DUNGEON_KEEP_MS);
  if (kept.length !== state.dungeons.length) { state.dungeons = kept; changed = true; }
  return changed;
}
// 초대 코드로 찾기. 다른 학년 방은 없는 방과 똑같이 답한다(코드를 떠보지 못하게).
function findJoinableDungeon(state, p, code, now) {
  const d = (state.dungeons || []).find(x => x.code === code && dungeonIsOpen(x, now) && now - x.created_at < DUNGEON_LOBBY_MS);
  const host = d && state.profiles.find(x => x.id === d.host_id);
  if (!d || !host || !dungeonMatchable(state, host, p)) fail('던전 방을 찾지 못했어요. 코드를 다시 확인해주세요. 같은 학년 친구의 방만 들어갈 수 있어요.', 404);
  return d;
}
function dungeonRoomView(state, d, p) {
  const host = state.profiles.find(x => x.id === d.host_id);
  return { id: d.id, code: d.code, cut: d.cut, cut_name: CUTS[d.cut]?.name || '', grade: d.grade, host: host?.display_name || '', host_school: (host && schoolForProfile(state, host)?.name) || '', is_host: d.host_id === p.id,
    members: dungeonMembers(d).length + Number(d.bots || 0), max: DUNGEON.MAX_PLAYERS, ticket: d.tickets?.[p.id] || null, expires_at: d.created_at + DUNGEON_LOBBY_MS };
}
// 같은 학년 친구 목록(내 반 → 우리 학교 → 다른 학교). 펫이 있는 학생만.
function dungeonFriends(state, p, now) {
  const school = schoolForProfile(state, p);
  const ctx = createCompetition(state, now);
  return state.profiles
    .filter(x => x.id !== p.id && x.role === 'student' && x.active !== false && !x.preview_owner_id && x.pets?.length && dungeonMatchable(state, p, x))
    .map(x => {
      const pet = activePetOf(ctx, x), xs = schoolForProfile(state, x), mine = xs?.id === school?.id;
      return { id: x.id, name: x.display_name, school: xs?.name || '', same_class: mine && x.class_name === p.class_name, pet: pet ? { key: pet.key, form: pet.form } : null, cleared: dungeonCleared(x), busy: !!openDungeonFor(state, x.id, now), _order: [mine ? 0 : 1, xs?.sort_order || 999] };
    })
    .sort((a, b) => Number(b.same_class) - Number(a.same_class) || a._order[0] - b._order[0] || a._order[1] - b._order[1] || a.name.localeCompare(b.name, 'ko'))
    .map(({ _order, ...x }) => x);
}
// 나를 부른 방(아직 들어갈 수 있는 것만, 최근 것부터).
function dungeonInvitesFor(state, p, now) {
  return (state.dungeons || [])
    .filter(d => dungeonIsOpen(d, now) && now - d.created_at < DUNGEON_LOBBY_MS && (d.invites || []).includes(p.id) && !dungeonMembers(d).includes(p.id))
    .filter(d => { const host = state.profiles.find(x => x.id === d.host_id); return host && dungeonMatchable(state, host, p); })
    .sort((a, b) => b.created_at - a.created_at).slice(0, 3)
    .map(d => dungeonRoomView(state, d, p));
}
// 아직 처리하지 않은 보고인지(상태를 복사하지 않고 지금 상태만 본다. server/dungeon-reports.mjs).
export const dungeonReportPending = (state, report) => (state.dungeons || []).some(x => x.id === report?.id && x.status === 'open');
// 방이 보고하는 결과(브라우저는 부르지 못한다). 같은 report_id는 한 번만 처리한다.
// 결과: { id, report_id, cancelled } 또는 { id, report_id, result: 엔진 result }.
export function settleDungeon(state, report, now = Date.now()) {
  const d = (state.dungeons || []).find(x => x.id === report?.id);
  if (!d || d.status !== 'open') return false;
  if (report.cancelled || !report.result) { Object.assign(d, { status: 'cancelled', reason: String(report.reason || 'closed').slice(0, 20), finished_at: now }); return true; }
  const r = report.result, members = new Set(d.members || []);
  if (!report.report_id || r.report_id !== report.report_id) return false;
  const cut = CUTS[r.cut] ? r.cut : d.cut;
  const players = (Array.isArray(r.players) ? r.players : []).slice(0, DUNGEON.MAX_PLAYERS).map(x => ({
    id: String(x.id || '').slice(0, 64), name: String(x.name || '').slice(0, 20), bot: !!x.bot, out: !!x.out,
    right: Math.max(0, Math.floor(Number(x.right) || 0)), answered: Math.max(0, Math.floor(Number(x.answered) || 0)),
    accuracy: Math.max(0, Math.min(1, Number(x.accuracy) || 0)), share: Math.max(0, Math.min(1, Number(x.share) || 0)), downs: Math.max(0, Math.floor(Number(x.downs) || 0)),
    // 보상 대상: 이 방에 들어온 학생, 봇 · 포기 아님(엔진 reward). 봇이 낀 판도 보상은 받는다(기록만 빠진다).
    reward: !!x.reward && !x.bot && !x.out && members.has(String(x.id)),
    pet: x.pet && typeof x.pet === 'object' ? { key: String(x.pet.key || '').slice(0, 24), form: Math.max(0, Math.min(3, Math.floor(Number(x.pet.form) || 0))) } : null
  }));
  Object.assign(d, { status: 'finished', report_id: report.report_id, finished_at: now, result: { cleared: !!r.cleared, cut, size: players.length, reached: Math.max(0, Math.floor(Number(r.reached) || 0)), floor: Math.max(0, Math.floor(Number(r.floor) || 0)), time_ms: Math.max(0, Math.floor(Number(r.time_ms) || 0)), record: !!r.record, no_down: !!r.no_down, players } });
  // V13.143 깬 등급컷 열기 · 코인(서버가 정답 수 · 층 · 등급컷으로 계산) · 기록 보드 · 칭호 숫자(server/dungeon-records.mjs).
  const { board, rewards } = settleDungeonRecords(state, d, now);
  Object.assign(d.result, { board, rewards });
  for (const x of players) if (!x.bot && members.has(x.id)) logActivity(state.profiles.find(y => y.id === x.id), 'dungeon', `던전 ${d.result.cleared ? '클리어' : '도전'} · ${d.result.reached}층${x.out ? ' · 포기' : ''}`, now);
  return true;
}
// 방이 방 준비(_dungeon)를 받지 못했을 때 되돌린다(Cloudflare 래퍼가 부른다).
export function undoDungeon(state, message) {
  const d = (state.dungeons || []).find(x => x.id === message?.id);
  if (!d || d.status !== 'open') return false;
  if (message.action === 'init') { Object.assign(d, { status: 'cancelled', reason: 'room', finished_at: Date.now() }); return true; }
  if (message.action === 'join') {
    const pid = message.player?.id;
    if (d.tickets) delete d.tickets[pid];
    // 나갔다가 다시 들어오려던 학생은 나간 채로 둔다(결과에는 남는다).
    if (message.rejoin) d.left = [...new Set([...(d.left || []), pid])];
    else d.members = (d.members || []).filter(id => id !== pid);
    return true;
  }
  if (message.action === 'bot') { d.bots = Math.max(0, Number(d.bots || 0) - 1); return true; }
  return false;
}
const dungeonTicket = () => randomBytes(18).toString('hex');
const gameWeekKey = now => String(rankingWeek(now).start);
// 알 깨기(상점 알 · V13.150 진주 교환 알): 신화 · 한정 · 전설이면 소식과 새 상태까지.
function hatchEgg(state, p, { epic, season, missing, price }) {
  const { key, legendary, limited, mythic } = openEgg(p, { epic, season: season?.id || null, missing, price });
  // V13.182: 영웅 LEGEND_EGG_EPIC_NEED번째를 얻는 순간 전설 알(또는 대신 코인). 안내는 다음 화면(legend_egg)이 한다.
  if (epic) grantLegendEgg(p);
  if (mythic) return { key, epic: false, mythic: { key, egg: true, epic }, ...announceLegend(state, p, key, epic ? '영웅 알' : '랜덤 알', '신화'), profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
  if (limited) return { key, epic: false, limited: true, season: season?.id || CHARACTERS[key]?.limited, profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
  if (legendary) return { key, epic: false, legendary: { key, egg: true }, ...announceLegend(state, p, key, '영웅 알'), profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
  return { key, epic, profile: publicProfile(p) };
}
// 선생님 TV가 쓰는 것(입장표 포함: 선생님만 받는다).
const partyHostView = x => ({ id: x.id, code: x.code, kind: x.kind, minutes: x.minutes, steal: x.steal, teams: !!x.teams, class_name: x.class_name, label: x.label || x.class_name, tv_ticket: x.tv_ticket, created_at: x.created_at });
// 방이 보낸 결과(cloudflare/worker.mjs /api/internal/party-result).
export function settlePartyReport(state, body) { return settleParty(state, body, { petKey: pid => activePetKey(state, pid) }); }
export { partyReportPending, undoParty };
// V13.230 펫 아레나 친구 대전 방이 보낸 결과(cloudflare/worker.mjs /api/internal/arena-result). 그 판 사람들 프로필만 고친다.
export function settleArenaReport(state, body) {
  return settleArenaLive(state, body, { profileOf: pid => state.profiles.find(x => x.id === pid), schoolOf: x => schoolForProfile(state, x), activePet: pid => activePetKey(state, pid), log: (x, line, at) => logActivity(x, 'arena', line, at) });
}
export { arenaReportPending, undoLiveJoin };
// V13.236 친구 방 열기 · 들어가기에 실어 온 꾸미기: 안 열린 것은 거부(혼자 판 시작과 같은 규칙).
const liveDeco = (p, body) => { if (body?.deco && typeof body.deco === 'object' && !Array.isArray(body.deco)) setDeco((p.games ||= {}).arena ||= {}, body.deco); };
function activePetKey(state, studentId) {
  const p = state.profiles.find(x => x.id === studentId);
  return p?.pets?.some(x => x.key === p.avatar_key) ? p.avatar_key : undefined;
}
// Words answered correctly this ranking week (Monday 00:00 KST onward); grows through the week.
export function weekCorrect(sessions, now = Date.now()) {
  const { start, end } = rankingWeek(now);
  return (sessions || []).filter(s => s.created_at >= start && s.created_at < end).reduce((n, s) => n + Number(s.correct || 0), 0);
}
function stats(state, p, sessions = mySessions(state, p.id), battles = null) {
  // V13.70: 경험치 and coins also come from robot matches and exams (bonus rows); counts of
  // practices, words and accuracy stay with the practices.
  const all = [...sessions, ...bonusRecords(p)];
  const isToday = s => dayKey(s.created_at) === dayKey(Date.now());
  const today = sessions.filter(isToday), todayAll = all.filter(isToday);
  const recent = [...sessions].sort((a, b) => b.created_at - a.created_at).slice(0, 20);
  const total = recent.reduce((n, s) => n + s.total, 0), correct = recent.reduce((n, s) => n + s.correct, 0);
  return {
    ...growthFor(all, guardDayKeys(sessions, p.streak_guard)),
    // V13.149 연속 학습 보호권(public/modules/streak-guard.js).
    streak_guard: p.role === 'student' ? guardView(sessions, p.streak_guard) : null,
    week_correct: weekCorrect(sessions),
    today_total: today.reduce((n, s) => n + s.total, 0),
    today_xp: todayAll.reduce((n, s) => n + (s.xp || 0), 0),
    ...pointsAndPets(state, p, all, battles),
    today_reward_points: todayAll.reduce((n, s) => n + Number(s.reward_points || 0), 0),
    // V13.73: the wallet's daily bar counts study coins only, like the daily cap does.
    today_study_points: today.reduce((n, s) => n + Number(s.reward_points || 0), 0),
    practice_count: sessions.length,
    accuracy: total ? Math.round(correct / total * 100) : 0,
    gacha: p.gacha?.items || {},
    weak: Object.values(state.mastery[p.id] || {}).filter(m => m.wrong > 0 && m.mastery < 80).length
  };
}

// V13.66 coins collected in a period (study rewards + stakes won + tournament prizes). Spending
// and lost stakes are not taken off, so buying an egg never drops a student in the ranking.
function coinsCollected(state, ctx, pid, window = null) {
  const inside = at => !window || (at >= window.start && at < window.end);
  const study = ctx.sessionsOf(pid).filter(s => inside(s.created_at)).reduce((n, s) => n + Number(s.reward_points || 0), 0);
  const won = ctx.battlesOf(pid).filter(b => b.winner === pid && inside(b.finished_at)).reduce((n, b) => n + Number(b.stake || 0), 0);
  return study + won + tournamentPrizes(state, pid, window) + attendanceCoins(ctx.profiles.get(pid), window);
}
function rankingRows(state, ctx, p) {
  const period = ctx.week;
  // V13.71: the same students the weekly titles are given to (teacher preview accounts are left
  // out, so the 1st place shown is the one who gets 주간 챔피언); a preview still sees itself.
  return state.profiles.filter(x => isRankedStudent(x) || x.id === p.id).map(s => {
    const records = ctx.sessionsOf(s.id);
    const weekly = records.filter(r => r.created_at >= period.start && r.created_at < period.end);
    const g = growthFor(records, guardDayKeys(records, s.streak_guard)), isMe = s.id === p.id;
    const hidden = !isMe && isPrivate(s);
    const grade = rankGrade(s);
    const pet = hidden ? null : petProgress(s.pets, records, s.avatar_key).find(x => x.active);
    return {
      id: hidden ? null : s.id, is_me: isMe, private: hidden, grade,
      division: s.division || (/^(초|예비중)/.test(grade) ? 'elementary' : grade.startsWith('중') ? 'middle' : 'high'),
      display_name: hidden ? '비공개 학생' : s.display_name,
      avatar_key: hidden ? 'lumi' : (s.avatar_key || 'lumi'),
      pet_name: pet?.name || '', pet_form: pet ? pet.form : 1,
      title: hidden ? null : ctx.displayTitle(s),
      level: hidden ? 1 : g.level, streak: g.streak,
      xp: weekly.reduce((n, r) => n + Number(r.xp || 0), 0),
      total: weekly.reduce((n, r) => n + Number(r.total || 0), 0),
      coins: coinsCollected(state, ctx, s.id, period),
      all_xp: records.reduce((n, r) => n + Number(r.xp || 0), 0),
      all_total: records.reduce((n, r) => n + Number(r.total || 0), 0),
      all_coins: coinsCollected(state, ctx, s.id),
      all_streak: g.streak
    };
  });
}
// V13.74 반 대항전: this week's 경험치 of each class of a school (study, robot matches, exams),
// for the teacher dashboard and the classroom TV. Ranked by the class total, as 원장님 asked.
// V13.202 학교 대항전(홈 화면 · 학생과 선생님 모두): 계산은 school-league.mjs. 학생에게는 내 팀 표시.
function leagueFor(state, ctx, p, now) {
  const league = schoolLeague(state, ctx, schoolForProfile, now);
  if (!league.teams.length) return null;
  const mine = p?.role === 'student' ? myTeamKey(state, p, schoolForProfile) : null;
  return { ...league, teams: league.teams.map(t => ({ ...t, mine: t.key === mine })) };
}
function classLeague(state, ctx, school, now = Date.now()) {
  const week = rankingWeek(now);
  const classes = new Map();
  for (const x of state.profiles) {
    if (!isRankedStudent(x) || !x.class_name || schoolForProfile(state, x)?.id !== school.id) continue;
    const xp = ctx.sessionsOf(x.id).filter(s => s.created_at >= week.start && s.created_at < week.end).reduce((n, s) => n + Number(s.xp || 0), 0);
    const c = classes.get(x.class_name) || { name: x.class_name, xp: 0, students: 0, active: 0, top: [] };
    c.xp += xp; c.students++;
    // V13.163 순위를 비공개로 한 학생은 TV(로그인 없음) top 3에서도 이름을 숨긴다(주간 순위와 같게).
    if (xp > 0) { c.active++; c.top.push({ name: isPrivate(x) ? '비공개 학생' : x.display_name, xp }); }
    classes.set(x.class_name, c);
  }
  const rows = [...classes.values()]
    .map(c => ({ ...c, avg: c.students ? Math.round(c.xp / c.students) : 0, top: c.top.sort((a, b) => b.xp - a.xp).slice(0, 3) }))
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name, 'ko'));
  return { school: school.name, week: { start: week.start, end: week.end }, classes: rows, updated_at: now };
}
// V13.74 선생님 알림판: students with no study, robot match, exam, attendance or yacha match
// this week (and for 3 days or more). Derived from records: nothing is written on a visit.
function idleStudents(state, ctx, school, now = Date.now()) {
  const week = rankingWeek(now), rows = [];
  for (const x of state.profiles) {
    if (!isRankedStudent(x) || schoolForProfile(state, x)?.id !== school.id) continue;
    const times = ctx.sessionsOf(x.id).map(s => Number(s.created_at || 0));
    for (const b of ctx.battlesOf(x.id)) times.push(Number(b.finished_at || 0));
    const day = x.attendance?.last;
    if (day) times.push(Date.parse(`${day}T00:00:00+09:00`) || 0);
    times.push(Number(lastActiveAt(x) || 0)); // V13.218.1 놀이터 · 출석 · 펫 돌보기도
    const last = Math.max(0, ...times);
    rows.push({ id: x.id, name: x.display_name, class_name: x.class_name || '', last: last || null, week: last < week.start, days: last ? Math.floor((now - last) / DAY_MS) : null });
  }
  return rows.filter(r => r.week || r.days === null || r.days >= 3).sort((a, b) => (a.last || 0) - (b.last || 0) || a.name.localeCompare(b.name, 'ko'));
}

// The title collection of the signed-in student. `fresh`: titles unlocked since the student
// last looked (a limited title is new again each week it is won); `intro`: the student has not
// seen the V13.66 collection yet, so the app shows one summary instead of a pop-up per title.
// V13.184: 칭호가 150개를 넘어 학생이 본 칭호 기록을 240개까지 남긴다(160이면 거의 다 모은 학생은 본 칭호가 다시 새 칭호로 뜬다).
export const TITLES_SEEN_MAX = 240;
const titleSeenKey = (ctx, key) => weeklyTitle(key) ? `${key}@${ctx.lastWeek.key}` : key;
// V13.191 칭호 도감에 보이는 칭호(화면 titles-ui.js visibleFor와 같은 기준): 빈칸영작은 중등만, 모의고사 칭호는 모의고사 책이 있는 학교만.
const titleScope = (p, stats) => ({ middle: p?.division === 'middle', mock: Number(stats?.mock_books || 0) > 0 });
const TITLE_WAVES = [[3, TITLES_3], [4, TITLES_4]];
function titleBatch(seen, unlocked, visible) {
  if (!seen) return { batch: [] };
  for (const [wave, keys] of TITLE_WAVES) {
    if (keys.some(key => seen.includes(key))) continue;
    const list = keys.filter(key => unlocked.includes(key) && visible.includes(key) && !weeklyTitle(key));
    if (list.length >= 2) return { batch: list, batch_wave: wave };
  }
  return { batch: [] };
}
// V13.73 `unpaid`: held titles whose coins are not paid yet (new ones, and titles won before
// V13.73); they are paid when the app shows them (/titles/seen).
function titleView(ctx, p) {
  const stats = ctx.titleStats(p);
  const unlocked = TITLE_KEYS.filter(key => titleUnlocked(key, stats));
  const seen = Array.isArray(p.titles_seen) ? p.titles_seen : null;
  return {
    equipped: ctx.displayTitle(p), unlocked, stats,
    fresh: seen ? unlocked.filter(key => key !== 'rookie' && !seen.includes(titleSeenKey(ctx, key))) : [],
    // V13.184 소급 지급: 3탄 칭호를 하나도 본 적 없는 학생이 이미 2개 이상 얻었으면(배포 전부터 조건을 채움) 한 장 묶음 카드로
    // 한 번만 보여 준다. 본 뒤에는 3탄 key가 titles_seen에 들어가 다시 묶이지 않고, 그 뒤로 얻는 것은 원래대로 팝업이다.
    // V13.191 4탄도 같은 방식: 아직 하나도 안 본 탄을 3탄부터 차례로 본다(3탄을 본 뒤 다음 열기에서 4탄 묶음). 도감에 숨긴 칭호는 묶지 않는다.
    ...titleBatch(seen, unlocked, visibleTitleKeys(unlocked, titleScope(p, stats))),
    intro: !seen,
    unpaid: unpaidTitles(p, unlocked, key => titleSeenKey(ctx, key)),
    week_end: ctx.week.end
  };
}
function leagueView(ctx, p) {
  const table = leagueStandings(ctx, p, 'week');
  const mine = table.find(row => row.is_me);
  const lg = ctx.league(p.id);
  return { points: lg.points, wins: lg.wins, losses: lg.losses, draws: lg.draws, played: lg.played, win_rate: lg.win_rate, tier: lg.tier, rank: mine?.rank ?? null, size: table.length, week_end: ctx.week.end, week_label: ctx.week.label };
}
function petSummary(ctx, profile) {
  if (!profile) return null;
  const pet = petProgress(profile.pets || [], ctx.sessionsOf(profile.id), profile.avatar_key).find(x => x.active);
  return pet ? { key: pet.key, form: pet.form } : null;
}
// V13.66 tournament as the app draws it: the bracket with names, which matches are being
// played, and for a student their own next match.
// V13.264 취소 · 승자 지정: 관리자, 대회를 만든 선생님, 참가 학교를 모두 맡은 선생님만(보기 · TV는 한 학교만 맡아도 된다).
const canManageTournament = (p, t) => isAdmin(p) || t.teacher_id === p.id || (t.school_ids || [t.school_id]).every(id => p.school_ids?.includes(id));
function tournamentView(state, ctx, t, viewer, now = Date.now()) {
  // V13.198 학교별 단어 대회는 이름 옆에 학교를 보인다.
  const multi = !!t.school_ranges, schoolName = x => multi ? schoolForProfile(state, x)?.name || '' : undefined;
  const person = id => { const x = id ? ctx.profiles.get(id) : null; return x ? { id: x.id, name: x.display_name, class_name: x.class_name || '', school: schoolName(x), pet: petSummary(ctx, x) } : (id ? { id, name: '(탈퇴한 학생)', class_name: '' } : null); };
  const open = new Map((state.battles || []).filter(b => b.tournament_id === t.id && battleIsOpen(b, now)).map(b => [b.match_id, b]));
  const mine = viewer.role === 'student' ? playerMatch(t, viewer.id) : null;
  let match = null;
  if (mine) {
    const oppId = mine.match.a === viewer.id ? mine.match.b : mine.match.a;
    const opp = oppId ? ctx.profiles.get(oppId) : null;
    const room = open.get(mine.match.id);
    match = { id: mine.match.id, round: mine.label, ready: mine.ready, draws: Number(mine.match.draws || 0),
      opponent: opp ? { id: opp.id, name: opp.display_name, school: schoolName(opp), title: ctx.displayTitle(opp), pet: petSummary(ctx, opp) } : null,
      room: room ? { host: room.host_id === viewer.id, status: room.status } : null };
  }
  return {
    id: t.id, name: t.name, status: t.status, grade: t.grade, class_name: t.class_name || null, prize: Number(t.prize || 0), mode: battleMode(t.mode),
    created_at: t.created_at, finished_at: t.finished_at || null, players: t.players.length,
    schools: multi ? Object.keys(t.school_ranges).map(id => state.schools.find(s => s.id === id)?.name || '') : null,
    champion: person(t.champion), runner_up: person(t.runner_up),
    rounds: t.rounds.map(round => ({ label: roundLabel(round.length), matches: round.map(m => ({ id: m.id, a: person(m.a), b: person(m.b), winner: m.winner || null, by: m.by || null, draws: Number(m.draws || 0), live: open.get(m.id)?.status || null })) })),
    ...(viewer.role === 'teacher' ? { can_manage: canManageTournament(viewer, t) } : {}),
    me: viewer.role === 'student' ? { match, out: eliminatedIn(t, viewer.id), champion: t.champion === viewer.id } : null
  };
}
function attemptView(a, state, profile) {
  const exam = state.exams.find(e => e.id === a.exam_id);
  const submitted = a.status === 'submitted';
  const resultVisible = submitted && (profile.role === 'teacher' || exam?.release_result);
  const hasPendingDispute = submitted && (state.meaningDisputes || []).some(item => item.source_type === 'exam' && item.source_id === a.id && item.status === 'pending');
  const gradingStatus = submitted ? (hasPendingDispute ? 'provisional' : 'final') : 'pending';
  return {
    id: a.id, exam_id: a.exam_id, student_id: a.student_id, status: a.status,
    started_at: a.started_at, deadline: a.deadline, submitted_at: a.submitted_at,
    auto_submitted: a.auto_submitted, total: attemptTotal(a),
    result_visibility: resultVisible ? 'visible' : 'withheld',
    grading_status: gradingStatus,
    ...(a.status === 'active' ? { questions: a.questions.map(publicQuestion), answers: a.answers, revision: a.revision, lease: a.lease } : {}),
    // V13.70 the reward follows answered questions only, so it shows even before results are out.
    ...(submitted && a.reward ? { reward: a.reward } : {}),
    ...(resultVisible ? { score: a.score, correct: a.correct, details: a.details } : {})
  };
}
function attemptSummary(a, state, profile) {
  const view = attemptView(a, state, profile);
  if (a.status === 'active' && profile.role === 'student') return view;
  const { questions, answers, details, lease, revision, ...summary } = view;
  return summary;
}
function finishExam(a, state, auto = false) {
  if (a.status === 'submitted') return;
  let correct = 0;
  a.details = a.questions.map((q, i) => { const w = a.keys[i], answer = a.answers[i] || '', ok = grade(q.type, answer, wordForGrade(state, w)); if (ok) correct++; return { number: i + 1, word_id: w.id, type: q.type, word: displayEnglish(w.word), meaning: w.meaning, answer, correct: ok }; });
  a.correct = correct; a.score = Math.round(correct / a.questions.length * 100); a.status = 'submitted';
  a.submitted_at = Date.now(); a.auto_submitted = auto; a.lease = null;
  // V13.70 the first submitted attempt of an exam gives 경험치 per answered question and coins.
  const student = state.profiles.find(x => x.id === a.student_id);
  // V13.163 재응시는 앞 제출을 examAttemptArchive로 옮긴다. 거기도 봐야 재응시마다 보상을 다시 주지 않는다.
  const same = x => x !== a && x.exam_id === a.exam_id && x.student_id === a.student_id && x.status === 'submitted';
  const first = !state.examAttempts.some(same) && !(state.examAttemptArchive || []).some(same);
  if (student && first) {
    const answered = a.questions.filter((q, i) => String(a.answers[i] ?? '').trim()).length;
    const reward = examReward(answered, a.questions.length);
    addBonus(student, { xp: reward.xp, coins: reward.coins, pet: activePetKey(state, student.id), now: a.submitted_at });
    a.reward = reward;
  }
  logActivity(student, 'exam', `시험 ${correct}/${a.questions.length} · ${a.score}점${auto ? ' · 자동 제출' : ''}`, a.submitted_at);
}
// Practices nobody touched for this long are closed: they were kept whole (question
// cache, answer responses, word list) and were a large share of the backed-up state.
export const STALE_PRACTICE_MS = 3 * DAY_MS;
function closeStalePractices(state, now) {
  let changed = false;
  for (const x of state.practices) {
    if (x.finished) continue;
    // V13.80: a 실전시험 left open past its time limit is handed in at that time.
    if (x.run_mode === 'test' && x.timer_mode !== 'question' && Number(x.deadline || 0) && now >= Number(x.deadline) + TEST_ANSWER_GRACE_MS) {
      if (Number(x.total || 0) > 0) finishPractice(x, state, true); else x.discarded = true;
      changed = true;
      continue;
    }
    const lastActivity = Math.max(Number(x.started_at || 0), ...(x.answer_records || []).map(item => Number(item?.at || 0)));
    if (lastActivity > now - STALE_PRACTICE_MS) continue;
    // Answers given: close it the way a finish does (the existing path used when a
    // student changes school), so the answers become a record. No answers: nothing to keep.
    // V13.168 방치로 닫힌 연습은 마지막으로 푼 때의 기록으로 남기고 코인 · 미끼 · 공은 없다(v13.73 "3일 방치 코인 0").
    // 예전: 정해진 문제를 다 풀고 오답 다시 풀기에서 멈췄으면 닫는 날 코인 · 오늘 첫 학습 · 미끼 · 공을 받고 그날 공부한 날이 됐다.
    if (Number(x.total || 0) > 0) finishPractice(x, state, false, { staleAt: lastActivity });
    else x.discarded = true;
    changed = true;
  }
  if (state.practices.some(x => x.discarded)) state.practices = state.practices.filter(x => !x.discarded);
  return changed;
}

// Answer records of sessions older than two days drop what can be rebuilt exactly: the
// English word and meaning when they equal the built-in word list, and false flags.
// /bootstrap rebuilds them (hydrateSession), so screens get the same records. Words from
// teacher-imported books are kept as stored because an imported book can be removed.
export const COMPACT_SESSION_AFTER_MS = 2 * DAY_MS;
let builtinWordIndex = null;
function builtinWords() {
  if (!builtinWordIndex) {
    builtinWordIndex = new Map();
    for (const word of ybmKimRetiredWords) builtinWordIndex.set(word.id, word);
    for (const book of allBooks({ extraBooks: [] })) for (const word of book.words || []) builtinWordIndex.set(word.id, word);
    for (const word of allSharedWords()) builtinWordIndex.set(word.id, word); // V13.253 공용 단어장
  }
  return builtinWordIndex;
}
function compactRecord(record, words) {
  if (!record || typeof record !== 'object') return false;
  let changed = false;
  if (record.timed_out === false) { delete record.timed_out; changed = true; }
  if (record.regraded === false) { delete record.regraded; changed = true; }
  const word = words.get(record.word_id);
  if (word && 'word' in record && 'meaning' in record && record.word === displayEnglish(word.word) && record.meaning === word.meaning) {
    delete record.word; delete record.meaning; changed = true;
  }
  return changed;
}
// V13.168 지난 기록은 얼려 두고 다음 상태와 같이 쓴다(server/mutation-coordinator.mjs): 고칠 기록만 사본으로 바꾼다.
function compactOldSessions(state, now) {
  let changed = false, words = null;
  state.sessions.forEach((session, index) => {
    if (!session || Number(session.created_at || 0) > now - COMPACT_SESSION_AFTER_MS) return;
    const lists = [session.answer_records, session.wrong_details].filter(Array.isArray);
    if (!lists.some(list => list.some(record => record && ('word' in record || record.timed_out === false || record.regraded === false)))) return;
    words ??= builtinWords();
    const copy = structuredClone(session);
    let touched = false;
    for (const list of [copy.answer_records, copy.wrong_details]) {
      if (Array.isArray(list)) for (const record of list) if (compactRecord(record, words)) touched = true;
    }
    if (touched) { state.sessions[index] = copy; changed = true; }
  });
  return changed;
}
function hydrateRecord(record, words) {
  if ('word' in record && 'meaning' in record && 'timed_out' in record && 'regraded' in record) return record;
  const word = words.get(record.word_id);
  return { ...record, word: record.word ?? (word ? displayEnglish(word.word) : ''), meaning: record.meaning ?? word?.meaning ?? '', timed_out: !!record.timed_out, regraded: !!record.regraded };
}
// V13.64: the teacher list only needs each record's scores and counts. The per-answer lists were
// ~85% of the teacher bootstrap, so they are left out here and loaded one record at a time
// (GET /sessions/:id) when the teacher opens "답안 보기".
// V13.216 보관한 기록(server/session-archive.mjs)도 요약은 그대로다: 보관 표시(details_archived_at)는 화면에 보내지 않아서
// 선생님 목록 · 학생 목록의 기록 한 줄이 옮기기 전과 한 글자도 같다.
export function sessionSummary(session) {
  const { answer_records, wrong_details, word_ids, details_archived_at, ...rest } = session;
  return { ...rest, details_omitted: true };
}
export function hydrateSession(session) {
  // 답 상세를 보관으로 옮긴 기록은 목록에 요약만 보낸다: 화면이 기록을 열 때 GET /sessions/:id로 한 개만 받는다.
  if (isArchived(session)) return sessionSummary(session);
  const lists = ['answer_records', 'wrong_details'].filter(key => Array.isArray(session[key]) && session[key].some(record => record && !('word' in record && 'meaning' in record && 'timed_out' in record && 'regraded' in record)));
  if (!lists.length) return session;
  const words = builtinWords();
  return { ...session, ...Object.fromEntries(lists.map(key => [key, session[key].map(record => record ? hydrateRecord(record, words) : record)])) };
}

// V13.82 가위바위보 명예의 전당: students of the same school who won a ×8 pot this week.
function rpsHall(state, p, now = Date.now()) {
  const school = schoolForProfile(state, p)?.id, week = rankingWeek(now);
  return state.profiles
    .filter(x => (isRankedStudent(x) || x.id === p.id) && schoolForProfile(state, x)?.id === school)
    .map(x => ({ x, n: (x.rps?.log || []).filter(e => e.wins >= RPS_MAX_WINS && e.at >= week.start && e.at < week.end).length, at: Math.max(0, ...(x.rps?.log || []).map(e => e.at)) }))
    .filter(row => row.n > 0)
    .sort((a, b) => b.n - a.n || b.at - a.at)
    .slice(0, 5)
    // V13.163 비공개 학생은 명예의 전당에서도 이름을 숨긴다(자기 줄은 그대로).
    .map(row => ({ name: row.x.id !== p.id && isPrivate(row.x) ? '비공개 학생' : row.x.display_name, count: row.n, me: row.x.id === p.id }));
}
const rpsFor = (state, p, now = Date.now()) => ({ ...rpsView(p, now), hall: rpsHall(state, p, now) });
// V13.163 선생님 시험 마감 유예: 화면은 마감 시각이 지나야 자동 제출을 보내서 늘 조금 늦게 온다. 그 전에 정리가
// 먼저 닫으면 마지막 답(쓰기 220ms 모으기 · 왕복 시간)이 버려졌다. 유예 안에 온 답은 받고, 유예가 지나면 정리가 닫는다.
export const EXAM_SUBMIT_GRACE_MS = 5000;
export const examAttemptExpired = (a, now = Date.now()) => a?.status === 'active' && Number(a.deadline || 0) + EXAM_SUBMIT_GRACE_MS <= now;
// V13.168 autoTrim: 한 달 지난 연습 기록 자동 정리(server/storage-trim.mjs). 워커는 쓰기 한도가 넉넉한 날만 켠다.
export function sweep(state, now = Date.now(), { autoTrim = true } = {}) {
  let changed = false;
  for (const a of state.examAttempts) if (examAttemptExpired(a)) {
    // V13.129: 기록이 망가진 응시 하나 때문에 정리가 매번 실패하면 모든 요청이 막힌다. 그 응시만 제출로 닫는다.
    try { finishExam(a, state, true); }
    catch (error) { console.error('[sweep] exam attempt', a.id, error?.message); Object.assign(a, { status: 'submitted', submitted_at: Date.now(), auto_submitted: true, auto_error: true, lease: null }); }
    changed = true;
  }
  if (closeStalePractices(state, now)) changed = true;
  if (compactOldSessions(state, now)) changed = true;
  if (autoTrim && autoTrimSessions(state, now)) changed = true;
  if (autoResolveMeaningDisputes(state) > 0) changed = true;
  if (tidyBattles(state)) changed = true;
  if (tidyDungeons(state, now)) changed = true;
  if (tidyParties(state, now)) changed = true;
  if (tidyProfileLogs(state, now)) changed = true;
  // V13.82 문법 증권거래소: a seed for the prices on first start, and a shorter path now and then.
  if (marketOpen(state) && rebaseMarket(state, now)) changed = true;
  const tokens = state.tokens.filter(t => t.expires_at > Date.now());
  if (tokens.length !== state.tokens.length) { state.tokens = tokens; changed = true; }
  return changed;
}
// Checks a local password against a read-only state snapshot so the costly
// scrypt work can run before the request enters the serialized mutation queue.
// Returns the verified profile id, or null when the caller must fall back to
// the in-queue path (Supabase auth, unknown user).
export async function preauthenticateLogin(state, body) {
  const username = str(body?.username).toLowerCase();
  const password = String(body?.password || '');
  const localProfile = state.profiles.find(profile => profile.username === username && profile.active);
  if (!localProfile?.password_hash) return null;
  if (!(await verifyPassword(password, localProfile.password_hash))) fail('아이디 또는 비밀번호를 확인해주세요.', 401);
  return localProfile.id;
}
// Routes that change state. GET requests run against the live snapshot outside
// the durable queue, so they must never reach these handlers.
const MUTATING_WITHOUT_METHOD_CHECK = /^\/(?:logout|practice\/[^/]+\/(?:answer|next|finish|leave|pass))$/;
// V13.258 선생님 요청의 문(server/teacher-roles.mjs): 권한(관리자 · 선생님) · 처음 비밀번호 바꾸기를 모든 선생님 요청에서 확인하고,
// 성공한 쓰기는 누가 했는지 기록(teacherLog, 최근 200줄)에 남긴다. 학생 요청은 그대로 지나간다.
export async function service(state, method, path, body, token, options = {}) {
  const gate = teacherGate(state, method, path, token);
  checkSentSchool(state, gate, body); // V13.275
  const out = await serviceRoutes(state, method, path, body, token, options);
  if (gate && !out?.again) recordTeacherAction(state, gate, { method, path, body, out });
  if (gate) noteStart(gate.p, method, path); // V13.276 첫 로그인 안내: 실제로 한 일은 같은 저장으로 체크
  if (gate && method !== 'GET') clearResultsCache(); // V13.261 결과 화면(1분 캐시)이 선생님이 고친 것(재채점 · 이의제기 · 시험 만들기)을 바로 보이게
  return out;
}
// V13.263 코인 · 선물을 쓰는 요청은 화면이 만든 요청 번호(rid)마다 한 번만 처리한다. 응답이 끊겨 같은 번호로 다시 오면 코인을 다시 빼지
// 않고 그때의 결과를 돌려준다(keepReceipt). 영수증은 그 계정에 최근 ONCE_KEEP개, 결과 칸만(프로필 · 잔액 같은 화면 값은 지금 것으로 다시 만든다).
// 여러 명 반 옮기기(move)는 두 번 해도 같은 결과라 영수증을 남기지 않는다.
const ONCE_PATHS = new Set(['/shop/egg', '/shop/streak-guard', '/legend-egg/open', '/legend-egg/buy', '/lucky/pull', '/runner/upgrade', '/hunt/exchange', '/reel/exchange', '/market/trade', '/teacher/gifts', '/teacher/students/bulk', '/teacher/todo/cheer']);
const ONCE_KEEP = 5;
const ONCE_LIVE = {
  profile: (state, p) => publicProfile(p), stats: (state, p) => stats(state, p), points_balance: (state, p) => coinBalance(state, p),
  hunt: (state, p) => huntView(p), reel: (state, p) => reelView(p), runner: (state, p) => runnerView(p, Date.now()), lucky: (state, p) => luckyView(p),
  series_egg: (state, p) => seriesEggView(p), legend_egg: (state, p) => legendEggView(p), streak_guard: (state, p) => guardView(mySessions(state, p.id), p.streak_guard),
  market: (state, p) => marketView(state, p, coinBalance(state, p)), gifts_sent: (state, p) => (p.gifts_sent || []).slice(-10).reverse()
};
async function once(state, p, path, rid, run) {
  const seen = findReceipt(p.once, path, rid);
  if (seen) return { ...seen.r, ...Object.fromEntries(seen.live.map(key => [key, ONCE_LIVE[key](state, p)])), again: true };
  const out = await run(), box = p.once ||= {}, entries = Object.entries(out);
  keepReceipt(box, path, rid, Object.fromEntries(entries.filter(([key]) => !ONCE_LIVE[key] && key !== 'legend_news' && !key.startsWith('_'))), Date.now());
  box.done.at(-1).live = entries.map(([key]) => key).filter(key => ONCE_LIVE[key]);
  box.done = box.done.slice(-ONCE_KEEP);
  return out;
}
async function serviceRoutes(state, method, path, body, token, options = {}) {
  if (method === 'GET' && MUTATING_WITHOUT_METHOD_CHECK.test(path)) fail('요청 방식을 확인해주세요.', 405);
  if (path === '/health') return { ok: true, version: APP_VERSION, schema_version: state.schema_version, ready: state.profiles.some(p => p.role === 'teacher') || process.env.AUTH_PROVIDER === 'supabase' };
  // V13.134: 이 브라우저에 지금 로그인된 계정(화면이 다른 탭 때문에 바뀌었는지 확인용). 자기 세션만 알려 준다.
  if (path === '/session/who' && method === 'GET') {
    const auth = state.tokens.find(t => t.hash === hashToken(token || '') && t.expires_at > Date.now());
    const who = auth && state.profiles.find(x => x.id === auth.user_id && x.active);
    return who ? { profile_id: who.id, role: who.role, preview: !!who.preview_owner_id } : { profile_id: null };
  }
  if (path === '/session' && method === 'GET') { const auth = state.tokens.find(t => t.hash === hashToken(token || '') && t.expires_at > Date.now()); return { authenticated: state.profiles.some(p => p.id === auth?.user_id && p.active) }; }
  // V13.71 교실 TV link: a bracket-only view for the classroom screen, opened with a random link
  // the teacher makes (no teacher login on the shared TV). It lasts until a day after the
  // tournament ends; making a new link ends the old one.
  if (path === '/tv/bracket' && method === 'GET') {
    const raw = str(body.token, 80);
    const t = raw.length >= 24 ? (state.tournaments || []).find(x => x.tv_hash && x.tv_hash === hashToken(raw)) : null;
    const now = Date.now();
    if (!t || t.status === 'cancelled' || (t.status !== 'active' && now - Number(t.finished_at || 0) > DAY_MS)) fail('TV 링크가 만료됐어요. 선생님께 새 링크를 받아 주세요.', 404);
    return { tournament: tournamentView(state, createCompetition(state), t, { role: 'tv', id: null }, now) };
  }
  // V13.74 반 대항전 on the classroom TV, opened with a link (no login), like the bracket.
  if (path === '/tv/classes' && method === 'GET') {
    const raw = str(body.token, 80);
    const t = raw.length >= 24 ? state.profiles.find(x => x.role === 'teacher' && x.active !== false && x.class_tv?.hash === hashToken(raw)) : null;
    const school = t ? schoolByRef(state, t.class_tv.school_id) : null;
    if (!school || !t.school_ids?.includes(school.id) || Date.now() - Number(t.class_tv.at || 0) > 60 * DAY_MS) fail('TV 링크가 만료됐어요. 선생님께 새 링크를 받아 주세요.', 404);
    return { league: classLeague(state, createCompetition(state), school) };
  }
  if (path === '/login' && method === 'POST') {
    let p, supabaseAccessToken;
    const username = str(body.username).toLowerCase();
    const password = String(body.password || '');
    // Self-signup students are stored in the durable VOCA state with a local
    // password_hash. Authenticate those accounts locally even when Supabase
    // auth is enabled, so signup and subsequent login use the same credential.
    const localProfile = state.profiles.find(profile => profile.username === username && profile.active);
    if (localProfile?.password_hash) {
      p = localProfile;
      const preauthenticated = options.preauthenticatedUserId && options.preauthenticatedUserId === p.id;
      if (!preauthenticated && !(await verifyPassword(password, p.password_hash))) fail('아이디 또는 비밀번호를 확인해주세요.', 401);
    } else if (process.env.AUTH_PROVIDER === 'supabase') {
      const result = await supabaseLogin(username, password); p = result.profile; supabaseAccessToken = result.accessToken;
      const old = state.profiles.find(x => x.id === p.id);
      if (old) { const style = Object.fromEntries(['avatar_key', 'avatar_accessory', 'avatar_frame', 'avatar_title', 'titles_seen', 'pets', 'points_spent', 'purchases', 'attendance', 'gacha', 'lucky', 'chance', 'chance_live', 'bonus', 'streak_guard', 'listen', 'screens', 'games', 'claw', 'reel', 'hunt', 'blank', 'timing', 'yabawi'].filter(k => old[k]).map(k => [k, old[k]])); Object.assign(old, p, style); p = old; }
      else state.profiles.push(p);
    } else {
      p = localProfile;
      if (!(await verifyPassword(password, p?.password_hash))) fail('아이디 또는 비밀번호를 확인해주세요.', 401);
    }
    if (p.role === 'teacher') {
      // V13.258 관리자는 지금처럼 모든 학교. 선생님 권한은 맡은 학교만(관리자가 정한 school_ids)이고, 로그인 화면에서 고른 부가
      // 맡은 부가 아니면 맡은 부로 들어간다(중등만 맡은 선생님이 고등부 로그인을 눌러도).
      if (isAdmin(p) && (!Array.isArray(p.school_ids) || !p.school_ids.length)) p.school_ids = state.schools.filter(s => s.active !== false).map(s => s.id);
      if (!isAdmin(p) && !(p.school_ids || []).length) fail('맡은 학교가 없는 계정이에요. 관리자 선생님께 학교를 정해 달라고 해 주세요.', 403);
      p.division_ids = Array.isArray(p.division_ids) && p.division_ids.length ? p.division_ids : [...DIVISIONS];
      const wantedDivision = DIVISIONS.includes(body.division) ? body.division : activeTeacherDivision(p);
      const requestedDivision = p.division_ids.includes(wantedDivision) || isAdmin(p) ? wantedDivision : p.division_ids[0];
      if (!p.division_ids.includes(requestedDivision)) fail('담당 부서를 확인해주세요.', 403);
      p.active_division = requestedDivision;
      const selectedTeacherSchool = activeTeacherSchool(state, p);
      if (!selectedTeacherSchool) fail('이 부서에 등록된 학교가 없습니다.', 409);
      p.active_school_id = selectedTeacherSchool.id;
      beginStart(p); // V13.276 관리자가 만든 계정의 첫 로그인이면 5단계 안내를 켠다
      p.last_login_at = Date.now();
    }
    if (p.role === 'student') {
      const school = schoolForProfile(state, p);
      const division = p.division || school?.division || (/^(초|예비중)/.test(p.class_name || '') ? 'elementary' : /^중/.test(p.class_name || '') ? 'middle' : 'high');
      p.division = division;
      if (school) { p.school_id = school.id; p.school = school.name; }
      if (DIVISIONS.includes(body.division) && body.division !== division) fail(`${divisionLabel(division)} 계정입니다. ${divisionLabel(division)}로 로그인해주세요.`, 403);
    }
    const raw = randomBytes(32).toString('base64url');
    const userTokens = state.tokens.filter(t => t.user_id === p.id).sort((a, b) => a.expires_at - b.expires_at);
    if (userTokens.length >= MAX_TOKENS_PER_USER) {
      const drop = new Set(userTokens.slice(0, userTokens.length - MAX_TOKENS_PER_USER + 1));
      state.tokens = state.tokens.filter(t => !drop.has(t));
    }
    state.tokens.push({ hash: hashToken(raw), user_id: p.id, expires_at: Date.now() + (supabaseAccessToken ? 3500000 : 7 * 86400000), ...(supabaseAccessToken ? { supabase_access_token: supabaseAccessToken } : {}) });
    return { profile: publicProfile(p), _cookie: raw };
  }
  const auth = state.tokens.find(t => t.hash === hashToken(token || '') && t.expires_at > Date.now());
  const p = state.profiles.find(p => p.id === auth?.user_id && p.active);
  if (!p) fail('다시 로그인해주세요.', 401);
  // V13.265 로그아웃한 폰의 알림 주소도 지운다(같은 폰에 다음에 로그인한 학생에게 앞 학생 알림이 가지 않게).
  if (path === '/logout') { if (body?.push_endpoint && state.push?.subs?.[p.id]) removeSubscription(state, p, str(body.push_endpoint, 1000)); state.tokens = state.tokens.filter(t => t !== auth); return { ok: true, _clearCookie: true }; }
  if (method === 'POST' && ONCE_PATHS.has(path) && body?.action !== 'move' && /^[a-z0-9-]{8,40}$/i.test(String(body?.rid || ''))) {
    const { rid, ...rest } = body;
    return once(state, p, path, String(rid), () => serviceRoutes(state, method, path, rest, token, options));
  }
  const teacher = p.role === 'teacher';
  if (path === '/bootstrap') {
    const studentSchool = schoolForProfile(state, p);
    const selectedDivision = teacher ? activeTeacherDivision(p) : (p.division || studentSchool?.division || 'high');
    const selectedSchool = teacher ? activeTeacherSchool(state, p) : studentSchool;
    if (!selectedSchool) fail('학교 설정을 확인해주세요.', 409);
    if (selectedSchool.division !== selectedDivision) fail('중등부/고등부 학교 설정을 확인해주세요.', 409);
    const now = Date.now();
    const competition = createCompetition(state, now);
    const visibleExams = state.exams.filter(e => e.division === selectedDivision && (teacher ? sameSchool(e, selectedSchool) : (examTargetMatches(e, p) && sameSchool(e, studentSchool) && e.active)));
    const visibleExamIds = new Set(visibleExams.map(e => e.id));
    // V13.168 선생님 화면(학생 관리 · 결과 분석 · 시험 현황 · 내보내기)에는 미리보기 계정과 그 기록을 넣지 않는다.
    const studentProfiles = state.profiles.filter(x => x.role === 'student' && x.division === selectedDivision && (!teacher || (sameSchool(x, selectedSchool) && !x.preview_owner_id)));
    const studentIds = new Set(studentProfiles.map(s => s.id));
    const sessions = state.sessions.filter(s => s.division === selectedDivision && sameSchool(s, selectedSchool) && (teacher ? studentIds.has(s.student_id) : s.student_id === p.id)).sort((a, b) => b.created_at - a.created_at);
    // V13.247 학교를 옮긴 학생(예: 단원고 → 단원고2): 코인 · 경험치 · 레벨 · 연속 학습은 사람마다라 전 학교 연습도 센다
    // (서버가 코인을 쓸 때 세는 것과 같게). 연습 기록 목록 · 결과 분석은 범위 이름이 학교마다라 지금 학교 것만(위 sessions).
    // 학교를 옮긴 적 없는 학생은 다른 학교 기록이 없어 전과 같다.
    // V13.263 부를 넘어 옮긴 학생(예비중1 → 중1)의 옛 부 기록도 센다(옛 기록의 division은 그대로 elementary라 빠져서 0으로 보였다).
    const carried = new Map();
    for (const s of state.sessions) {
      if (!s.school_id || (s.division === selectedDivision && sameSchool(s, selectedSchool)) || !(teacher ? studentIds.has(s.student_id) : s.student_id === p.id)) continue;
      if (!carried.has(s.student_id)) carried.set(s.student_id, []);
      carried.get(s.student_id).push(s);
    }
    const statSessions = (id, own) => carried.has(id) ? [...own, ...carried.get(id)].sort((a, b) => b.created_at - a.created_at) : own;
    const sessionsByStudent = new Map();
    if (teacher) for (const session of sessions) {
      if (!sessionsByStudent.has(session.student_id)) sessionsByStudent.set(session.student_id, []);
      sessionsByStudent.get(session.student_id).push(session);
    }
    const previewIds = teacher ? new Set(state.profiles.filter(x => x.preview_owner_id).map(x => x.id)) : null;
    const attempts = state.examAttempts.filter(a => teacher ? visibleExamIds.has(a.exam_id) && !previewIds.has(a.student_id) : a.student_id === p.id);
    // V13.131: 학생마다 대결 목록 전체를 다시 훑지 않게 한 번 나눠 둔다.
    const battlesByStudent = teacher ? battleIndex(state) : null;
    const books = allBooks(state).map(b => bookForSchool(b, selectedSchool, sameSchool)).filter(b => b && (teacher || !b.grade || b.grade === p.class_name)).map(clientBook);
    // V13.253 공용 단어장(능률VOCA 어원편): 단어 없이 단원 목록 · 단원별 표제어/파생어 개수만(약 3KB). 단어는 GET /shared-words.
    const sharedBooks = sharedBooksForClient(selectedSchool, { teacher, grade: p.class_name });
    const schools = (teacher ? teacherSchools(state, p, selectedDivision) : [selectedSchool]).filter(Boolean).map(s => ({ id: s.id, name: s.name, full_name: s.full_name, division: s.division }));
    // V13.252 보는 범위 칩(전체 · 원일중 · 단원중 · 단원고 …): 선생님이 맡은 모든 학교(중등 먼저). 한 줄 6개 정도라 작다.
    const allSchools = teacher ? teacherAllSchools(state, p).map(s => ({ id: s.id, name: s.name, division: s.division })) : null;
    const profile = { ...publicProfile(p), division: selectedDivision, ...(teacher && selectedSchool ? { active_division: selectedDivision, active_school_id: selectedSchool.id, active_school: selectedSchool.name } : {}) };
    const meaningDisputes = state.meaningDisputes.filter(item => teacher ? (item.school_id === selectedSchool.id && item.division === selectedDivision) : item.student_id === p.id).sort((a, b) => b.created_at - a.created_at);
    const grammarProgress = teacher
      ? Object.fromEntries([...studentIds].map(studentId => [studentId, state.grammarProgress?.[studentId] || {}]))
      : (state.grammarProgress?.[p.id] || {});
    // V13.215 선생님 첫 화면에는 학생별 단어 숙련도를 싣지 않는다(학생 기록 창을 열 때 GET /teacher/student-detail/:id).
    const wordMastery = teacher ? null : wordRangeMastery(state, p.id, selectedSchool, p.class_name);
    const dailyQuest = teacher || selectedDivision !== 'high' ? null : composeDailyQuest(state, p.id, selectedSchool, p.class_name, 20);
    const activePractice = teacher ? null : state.practices.find(x => x.student_id === p.id && !x.finished);
    const activePracticeSummary = activePractice ? {
      id: activePractice.id,
      division: activePractice.division,
      school: activePractice.school,
      range_codes: activePractice.range_codes || [],
      mode: activePractice.mode,
      run_mode: activePractice.run_mode || 'practice',
      target: activePractice.target,
      score_total: Number(activePractice.score_total || 0),
      started_at: activePractice.started_at,
      deadline: activePractice.deadline,
      question_deadline: activePractice.question_deadline || null,
      question_duration_sec: activePractice.question_duration_sec || null,
      timer_mode: activePractice.timer_mode || 'session',
      assignment_id: activePractice.assignment_id || null,
      daily_quest: !!activePractice.daily_quest
    } : null;
    return { profile, divisions: teacher ? DIVISIONS.filter(d => isAdmin(p) || (p.division_ids || []).includes(d)) : [selectedDivision], schools, all_schools: allSchools, books, shared_books: sharedBooks, stats: stats(state, p, statSessions(p.id, sessions)), mastery: state.mastery[p.id] || {}, word_mastery: wordMastery, daily_quest: dailyQuest ? { target: dailyQuest.target, mix: dailyQuest.mix, range_codes: dailyQuest.range_codes, ...dailyQuestProgress(sessions, activePractice, dailyQuest.target) } : null, battle_invite: p.role === 'student' ? battleInviteFor(state, p, Date.now()) : null, arena_invite: p.role === 'student' ? arenaInviteFor(state, p, schoolForProfile(state, p), Date.now()) : null, grammar_progress: grammarProgress, meaning_aliases: teacher ? state.meaningAliases : {}, meaning_alias_meta: teacher ? state.meaningAliasMeta : {}, meaning_disputes: meaningDisputes,
      // V13.215 선생님: 학생 목록은 화면이 쓰는 칸만, 연습 기록은 오늘 것 + 최근 실전시험 6개만(server/teacher-home.mjs).
      // 학생별 이번 주 · 지난주 · 마지막 학습은 session_digest, 전체 기록은 결과 분석 탭의 GET /teacher/records.
      profiles: teacher ? studentProfiles.map(s => ({ ...teacherStudentRow(s, stats(state, s, statSessions(s.id, sessionsByStudent.get(s.id) || []), battlesByStudent)), active_at: lastActiveAt(s) })) : [],
      sessions: teacher ? homeSessions(sessions, dayKey, now).map(sessionSummary) : sessions.map(hydrateSession), exams: visibleExams,
      session_digest: teacher ? sessionDigest(carried.size ? [...sessions, ...[...carried.values()].flat()] : sessions, now) : null,
      sessions_scope: teacher ? 'home' : 'all',
      assignments: state.assignments.filter(a => teacher ? sameSchool(a, selectedSchool) : (a.class_name === p.class_name && sameSchool(a, studentSchool) && a.active)),
      attempts: attempts.map(a => attemptSummary(a, state, p)), server_time: Date.now(),
      active_practice: activePractice?.id || null,
      active_practice_summary: activePracticeSummary,
      ranking_period: rankingWeek(Date.now()),
      ranking: teacher ? [] : rankingRows(state, competition, p),
      titles: teacher ? null : titleView(competition, p),
      gifts: teacher ? null : giftsWaiting(p),
      // V13.182 전설 알: 받을 차례면(due) 화면이 /legend-egg/claim을 한 번 부른다(이 GET은 아무것도 쓰지 않는다).
      legend_egg: teacher ? null : legendEggView(p),
      // V13.195 곤충 · 공룡 시리즈 알(알 상점 탭). 그림이 하나도 없으면 ready: false(탭을 숨긴다).
      series_egg: teacher ? null : seriesEggView(p),
      gifts_sent: teacher ? (p.gifts_sent || []).slice(-10).reverse() : null,
      class_league: teacher && selectedSchool ? classLeague(state, competition, selectedSchool, now) : null,
      school_league: leagueFor(state, competition, p, now),
      idle_students: teacher && selectedSchool ? idleStudents(state, competition, selectedSchool, now) : null,
      league: teacher ? null : leagueView(competition, p),
      rewards: teacher ? null : { attendance: attendanceView(p, now), gacha: gachaView(p), lucky: luckyView(p, now), rps: rpsFor(state, p, now), yabawi: yabawiView(p, now), market_open: marketOpen(state), bot: botView(p, now), monster: monsterView(p, now, monsterContext(state, p)), match: matchView(p, now, gameWeekKey(now)), wall: wallView(p, now), sudoku: sudokuView(p, now), arena: arenaView(p, now), reel: reelView(p, now), hunt: huntView(p, now), claw: clawView(p, now), runner: runnerView(p, now, runnerCtx(state, p)), timing: timingView(p, now, dailyConfig(state, now)), blank: p.role === 'student' ? blankView(p, now) : null },
      listen: teacher ? null : listenHome(state, p), // V13.269 듣기 카드(열린 자료가 있는 고등부만)
      care: teacher ? null : careView(p, lastActiveBefore(state, p, now), now, activePetKey(state, p.id)),
      push: teacher ? null : pushView(state, p),
      notice: teacher ? null : pickNotice(noticeFor(state, p, studentSchool, now), p, now, NOTICE_SHOW_DAYS), // V13.260 여러 명 처리 공지(학생 프로필 칸)도
      // V13.142 학습 보상 이벤트: 학생에게는 지금 자기에게 걸린 진행 중 이벤트 하나만.
      reward_event: teacher ? null : studentEventView(activeEventFor(state, p, now)),
      legend_news: teacher ? null : legendFor(state, studentSchool, now),
      push_reach: teacher && selectedSchool ? studentProfiles.filter(s => (state.push?.subs?.[s.id] || []).length).length : null,
      notices_sent: teacher && selectedSchool ? (state.push?.notices || []).filter(n => n.school_id === selectedSchool.id).slice(-5).reverse() : null,
      // V13.125: the 다른 학교와 야차전 switch (teacher), and the wording of the yacha screens (student).
      // V13.141 반별 가입 코드: 선생님에게만, 지금 부서의 맡은 학교 반마다 한 줄.
      signup_codes: teacher ? signupCodeRows(state, schools) : null,
      battle_settings: teacher ? { cross_school: battleCrossSchool(state) } : null,
      battle_cross_school: teacher ? null : battleCrossSchool(state),
      tournaments: (state.tournaments || []).filter(t => teacher ? tournamentHasSchool(t, selectedSchool?.id) && (t.status !== 'cancelled' || now - (t.finished_at || t.created_at) < DAY_MS) : t.players.includes(p.id) && (t.status === 'active' || (t.status === 'finished' && now - (t.finished_at || 0) < 3 * DAY_MS)))
        .sort((a, b) => b.created_at - a.created_at).slice(0, 12).map(t => tournamentView(state, competition, t, p, now))
    };
  }
  // V13.131 오래된 기록 줄이기(server/storage-trim.mjs). 선생님이 맡은 학교의 기록만 본다.
  // 대상 요약 → 보관 파일(지울 내용 전체 JSON) → 그 파일의 지문이 같을 때만 정리.
  // V13.173 학생 활동 기록 · 인기 집계(선생님 전용 읽기. 저장하지 않는다).
  if (path === '/teacher/activity' || path.startsWith('/teacher/activity/')) {
    requireRole(p, 'teacher');
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    const school = activeTeacherSchool(state, p);
    if (!school) fail('학교 설정을 확인해주세요.', 409);
    const mine = state.profiles.filter(x => x.role === 'student' && x.division === school.division && sameSchool(x, school) && !x.preview_owner_id);
    // V13.243 펫 대행진 반 보스 한 줄(묶음 표만 본다).
    if (path === '/teacher/activity') return { overview: { ...activityOverview(mine, Date.now()), runner_raids: runnerRaidTeacher(state.runnerRaid || {}, school.id, Date.now()) } };
    const student = mine.find(x => x.id === decodeURIComponent(path.slice('/teacher/activity/'.length)));
    if (!student) fail('학생을 찾을 수 없어요.', 404);
    return { student_id: student.id, activity: activityOf(student), server_time: Date.now() };
  }
  // V13.253 공용 단어장 단원 하나의 단어(GET, 보기 전용). 학생은 자기 학교 · 반에게 보이는 책만, 선생님은 지금 고른 학교에 보이는 책만.
  // 단어 칸은 화면이 쓰는 것만(정답 인정 목록 없음, 단원마다 한 번 만들어 둔 것). 학생에게는 그 단원 정복 상태(범위 칩)도 같이.
  if (path === '/shared-words') {
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    const book = sharedBookById(str(body.book, 40));
    const unit = str(body.unit, 40);
    const teacher = p.role === 'teacher';
    const school = teacher ? activeTeacherSchool(state, p) : schoolForProfile(state, p);
    const visible = !!book && !!school && (teacher ? sharedBooksForClient(school, { teacher: true }).some(b => b.id === book.id) : visibleSharedBooks(school, p.class_name).includes(book));
    if (!visible) fail('이 단어장을 볼 수 없어요.', 403);
    const payload = sharedUnitPayload(book, unit);
    if (!payload) fail('단원을 찾을 수 없어요.', 404);
    return teacher ? payload : { ...payload, mastery: rangeMasteryState(unit, payload.words, state.mastery?.[p.id] || {}) };
  }
  // V13.258 선생님 계정 관리(관리자만, teacherGate가 먼저 막는다): 목록 · 최근 기록(GET) · 만들기 · 바꾸기(켜기/끄기 · 권한 · 학교) ·
  // 비밀번호 초기화. 계정은 지우지 않고 끈다. 비밀번호는 응답 · 기록 어디에도 싣지 않는다.
  if (path === '/teacher/accounts' || path.startsWith('/teacher/accounts/')) {
    requireRole(p, 'teacher');
    if (!isAdmin(p)) fail('관리자만 할 수 있는 일이에요.', 403);
    if (path === '/teacher/accounts' && method === 'GET') return teacherAccountsView(state, p);
    if (path === '/teacher/accounts' && method === 'POST') return await createTeacherAccount(state, p, body);
    const m = /^\/teacher\/accounts\/([^/]{1,80})(\/password)?$/.exec(path);
    if (m && !m[2] && method === 'PATCH') return updateTeacherAccount(state, p, decodeURIComponent(m[1]), body);
    if (m && m[2] && method === 'POST') return await resetTeacherPassword(state, p, decodeURIComponent(m[1]), body);
    fail('요청 방식을 확인해주세요.', 405);
  }
  // V13.252 선생님 전체 보기: 맡은 모든 학교의 학교별 숫자 + 학생 목록 최소 칸(server/teacher-overview.mjs). 보기 전용 GET, 1분 캐시.
  if (path === '/teacher/overview') {
    requireRole(p, 'teacher');
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    return { ...teacherOverview(state, p, overviewDeps(state, p)), server_time: Date.now() };
  }
  // V13.260 선생님 화면 2.0 ③ 학생 상세 창(server/teacher-students.mjs). 보기 전용 GET: 그 학생 한 명의 기록만 훑는다.
  // 맡은 학교 학생이면 지금 고른 학교 · 부가 아니어도 연다(전체 보기 · 맨 위 검색). 아니면 404.
  if (path.startsWith('/teacher/student-card/')) {
    requireRole(p, 'teacher');
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    const { student, school } = ownStudent(state, p, path.slice('/teacher/student-card/'.length));
    return { ...cardOf(state, student, school), notes: notesView(state, student.id), server_time: Date.now() };
  }
  // V13.277 학생 메모(server/student-notes.mjs): 맡은 학교(학생의 지금 학교) 선생님만 쓰고 고치고 지운다. 보기는 위 상세 창 · 아래 인계 카드 GET.
  if (path.startsWith('/teacher/student-notes/')) {
    requireRole(p, 'teacher');
    const [studentRef, noteRef, extra] = path.slice('/teacher/student-notes/'.length).split('/');
    if (extra !== undefined || method !== (noteRef === undefined ? 'POST' : method === 'DELETE' ? 'DELETE' : 'PATCH')) fail('요청 방식을 확인해주세요.', 405);
    const { student } = ownStudent(state, p, studentRef), had = hasNotes(state, student.id);
    const out = method === 'POST' ? addNote(state, p, student, body) : method === 'PATCH' ? editNote(state, p, student, noteRef, body) : removeNote(state, student, noteRef);
    if (had !== hasNotes(state, student.id)) clearOverviewCache(); // 학생 표의 "메모" 표시가 바뀔 때만
    return out;
  }
  // V13.277 인계 카드(server/student-handover.mjs). 보기 전용 GET: 그 학생 한 명의 기록만 훑는다.
  if (path.startsWith('/teacher/handover/')) {
    requireRole(p, 'teacher');
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    const { student, school } = ownStudent(state, p, path.slice('/teacher/handover/'.length));
    return { ...handoverOf(state, student, school), server_time: Date.now() };
  }
  // V13.260 여러 명 처리(띠의 코인 주기 · 반 옮기기 · 공지, 상세 창 코인 주기): 고른 학생(BULK_MAX명까지)만 찾아서 한 번에.
  // 맡지 않은 학교 학생이 하나라도 섞이면 아무것도 바꾸지 않고 403. 전체 학생 · 기록을 훑어 표 숫자를 다시 만들지 않는다.
  if (path === '/teacher/students/bulk') {
    requireRole(p, 'teacher');
    if (method !== 'POST') fail('요청 방식을 확인해주세요.', 405);
    const action = str(body.action, 20);
    if (!BULK_ACTIONS.includes(action)) fail('처리할 일을 골라 주세요(코인 주기 · 반 옮기기 · 공지).');
    const targets = pickTargets(state, body.student_ids, { schools: teacherAllSchools(state, p), schoolOf: x => schoolForProfile(state, x) });
    const now = Date.now(), label = namesLabel(targets), from = p.display_name || '선생님';
    if (action === 'coin') {
      const amount = Number(body.amount);
      if (!BULK_COIN_AMOUNTS.includes(amount)) fail(`코인은 ${BULK_COIN_AMOUNTS.join(' · ')}개 중에서 골라 주세요.`);
      const note = str(body.note, BULK_NOTE_MAX) || '선생님이 주는 코인이에요';
      for (const x of targets) giveGift(x, { id: randomUUID(), kind: 'coins', amount, note, from: p.id, fromName: from, now });
      p.gifts_sent = [...(p.gifts_sent || []), { at: now, amount, count: targets.length, label, note: note.slice(0, 40), school_id: schoolForProfile(state, targets[0])?.id }].slice(-30);
      return { action, count: targets.length, amount, total: targets.length * amount, display_name: label, ids: targets.map(x => x.id),
        _push: [{ to: targets.map(x => x.id), title: `🎁 ${from}의 선물이 도착했어요`, body: `코인 ${amount}개 · ${note}`, url: '/?go=home', tag: 'gift' }] };
    }
    if (action === 'move') {
      const nextClass = str(body.class_name, 30);
      if (!nextClass) fail('옮길 반을 골라 주세요.');
      const nextSchool = body.school_id ? schoolByRef(state, str(body.school_id, 80)) : null;
      if (body.school_id && !nextSchool) fail('옮길 학교를 확인해주세요.');
      if (nextSchool && !teacherOwnsSchool(state, p, nextSchool)) fail(isAdmin(p) ? '현재 부서의 담당 학교를 확인해주세요.' : OTHER_SCHOOL_MESSAGE, 403);
      moveStudentsTo(state, p, targets.map(x => [x, nextSchool || schoolForProfile(state, x)]), nextClass);
      return { action, count: targets.length, class_name: nextClass, school_id: nextSchool?.id || null, display_name: label, ids: targets.map(x => x.id),
        students: targets.map(x => ({ id: x.id, school_id: x.school_id, class_name: x.class_name })) };
    }
    const text = str(body.text, STUDENT_NOTICE_MAX);
    if (!text) fail('공지 내용을 적어 주세요.');
    const id = randomUUID();
    for (const x of targets) setStudentNotice(x, { text, from, now, id });
    return { action, count: targets.length, display_name: label, ids: targets.map(x => x.id),
      _push: [{ to: targets.map(x => x.id), title: `📢 ${from}`, body: text, url: '/?go=home', tag: 'notice' }] };
  }
  // V13.276 첫 로그인 안내(server/teacher-start.mjs): 본 단계 체크 · 접기 · 끝내기 · 다시 보기. 내 프로필의 짧은 칸만 바꾼다.
  if (path === '/teacher/first-steps' && method === 'POST') { requireRole(p, 'teacher'); return startAction(state, p, body); }
  // V13.275 예비중1 → 중1 옮기기 요청(책임) · 승인(관리자). server/move-requests.mjs.
  if (path === '/teacher/move-requests' || path === '/teacher/move-requests/decide') {
    requireRole(p, 'teacher');
    const schools = teacherAllSchools(state, p);
    if (path === '/teacher/move-requests' && method === 'GET') return { ...moveRequestsView(state, schools), server_time: Date.now() };
    if (path === '/teacher/move-requests' && method === 'POST') {
      const targets = pickTargets(state, body.student_ids, { schools, schoolOf: x => schoolForProfile(state, x) });
      const to = addMoveRequests(state, p, targets, body.to_school_id);
      clearTodoCache();
      return { count: targets.length, to_school: to.name, display_name: `${namesLabel(targets)} → ${to.name}`, ...moveRequestsView(state, schools) };
    }
    if (path === '/teacher/move-requests/decide' && method === 'POST') {
      if (!isAdmin(p)) fail('관리자만 할 수 있는 일이에요.', 403);
      const action = str(body.action, 20);
      if (!['approve', 'return'].includes(action)) fail('승인 또는 돌려보내기를 골라 주세요.');
      const picked = pickMoveRequests(state, body.ids);
      if (action === 'approve') moveStudentsTo(state, p, picked.map(({ request, student }) => [student, state.schools.find(s => s.id === request.to_school_id) || fail('옮길 학교를 확인해주세요.')]), MOVE_TO_CLASS);
      closeMoveRequests(state, picked, { action, teacher: p, note: body.note });
      clearTodoCache();
      return { action, count: picked.length, ids: picked.map(x => x.request.id), student_ids: picked.map(x => x.student.id), display_name: namesLabel(picked.map(x => x.student)) };
    }
    fail('요청 방식을 확인해주세요.', 405);
  }
  // V13.259 선생님 화면 2.0 ② 오늘 할 일(server/teacher-todo.mjs). 보기는 GET(1분 캐시, 전체 보기 요약의 마지막 활동을 그대로 씀).
  // 처리 POST는 이 선생님 프로필의 학교별 표시(todo_marks)만 바꾸거나, 고른 학생(300명까지)에게만 응원 코인을 준다. 전체 학생을 훑지 않는다.
  if (path === '/teacher/todo' || path.startsWith('/teacher/todo/') || path === '/teacher/settings') {
    requireRole(p, 'teacher');
    const schools = teacherAllSchools(state, p);
    if (path === '/teacher/todo') {
      if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
      const overview = () => teacherOverview(state, p, overviewDeps(state, p, schools));
      return { ...teacherTodo(state, p, { schools, sameSchool, dayKey, overview, moves: isAdmin(p) ? now => moveRequestRows(state, schools, now).filter(r => r.status === 'waiting') : null }), server_time: Date.now() };
    }
    if (path === '/teacher/todo/done' && method === 'POST') return markTodo(p, schools, body, dayKey);
    if (path === '/teacher/todo/cheer' && method === 'POST') {
      const amount = Number(body.amount);
      if (!CHEER_AMOUNTS.includes(amount)) fail(`응원 코인은 ${CHEER_AMOUNTS.join(' · ')}개 중에서 골라 주세요.`);
      const ids = new Set((Array.isArray(body.student_ids) ? body.student_ids : []).map(value => str(value, 80)).filter(Boolean));
      if (!ids.size) fail('응원 코인을 받을 학생을 골라 주세요.');
      if (ids.size > CHEER_MAX) fail(`한 번에 ${CHEER_MAX}명까지 줄 수 있어요.`);
      const mine = new Map(schools.map(s => [s.id, s]));
      const targets = state.profiles.filter(x => ids.has(x.id) && isRankedStudent(x) && mine.get(schoolForProfile(state, x)?.id)?.division === x.division);
      if (!targets.length) fail('맡은 학교 학생만 받을 수 있어요.', 403);
      const now = Date.now(), note = str(body.note, 60) || '보고 싶어요! 다시 같이 공부해요';
      for (const x of targets) giveGift(x, { id: randomUUID(), kind: 'coins', amount, note, from: p.id, fromName: p.display_name || '선생님', now });
      const schoolIds = [...new Set(targets.map(x => schoolForProfile(state, x).id))];
      const label = targets.length === 1 ? targets[0].display_name : `${targets[0].display_name} 외 ${targets.length - 1}명`;
      p.gifts_sent = [...(p.gifts_sent || []), { at: now, amount, count: targets.length, label, note: note.slice(0, 40), school_id: schoolIds[0] }].slice(-30);
      markTodo(p, schools, { kind: 'idle', school_ids: schoolIds }, dayKey, now);
      return { sent: targets.length, amount, total: targets.length * amount, school_ids: schoolIds, display_name: label,
        _push: [{ to: targets.map(x => x.id), title: `🎁 ${p.display_name || '선생님'}의 선물이 도착했어요`, body: `응원 코인 ${amount}개 · ${note}`, url: '/?go=home', tag: 'gift' }] };
    }
    if (path === '/teacher/settings' && method === 'GET') return { teacher_settings: { idle_days: idleDays(state) } };
    if (path === '/teacher/settings' && method === 'POST') {
      if (!isAdmin(p)) fail('관리자만 할 수 있는 일이에요.', 403);
      return setTeacherSettings(state, body);
    }
    fail('요청 방식을 확인해주세요.', 405);
  }
  // V13.261 선생님 화면 2.0 ④ 결과(server/teacher-results.mjs): 시험 · 과제별 목록과 고른 시험 한 개. 보기 전용 GET, 선생님마다 1분 캐시.
  // 맡은 학교 것만(?school=all이면 맡은 모든 학교, 학교 id면 그 학교만 — 맡지 않은 학교면 403). 고른 시험이 맡지 않은 학교 것이면 404.
  if (path === '/teacher/results' || path.startsWith('/teacher/results/')) {
    requireRole(p, 'teacher');
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    const schools = teacherAllSchools(state, p);
    const scope = str(body?.school, 80);
    if (scope && scope !== 'all' && !schools.some(s => s.id === scope)) fail('맡은 학교의 결과만 볼 수 있어요.', 403);
    let pending = null;
    const deps = {
      schools, sameSchool, weekStart: rankingWeek,
      profilesOf: school => state.profiles.filter(x => x.role === 'student' && !x.preview_owner_id && x.division === school.division && sameSchool(x, school)),
      disputesOf: id => {
        if (!pending) { pending = new Map(); for (const d of state.meaningDisputes || []) if (d.status === 'pending' && d.source_type === 'practice') pending.set(d.source_id, (pending.get(d.source_id) || 0) + 1); }
        return pending.get(id) || 0;
      }
    };
    if (path === '/teacher/results') return { ...resultsList(state, p, deps, { school: scope || 'all', older: body?.older === '1', page: body?.page }), server_time: Date.now() };
    const item = resultItem(state, p, deps, decodeURIComponent(path.slice('/teacher/results/'.length)));
    if (!item) fail('시험 결과를 찾을 수 없어요.', 404);
    return { ...item, server_time: Date.now() };
  }
  // V13.215 선생님 결과 분석 탭(연습 기록 · 실전시험 결과 30개씩)과 학생 기록 창. 보기 전용 GET, 맡은 학교 · 부서의 진짜 학생만
  // (미리보기 계정 제외, 첫 화면과 같은 거르기).
  if (path === '/teacher/records' || path.startsWith('/teacher/student-detail/')) {
    requireRole(p, 'teacher');
    if (method !== 'GET') fail('요청 방식을 확인해주세요.', 405);
    const division = activeTeacherDivision(p), school = activeTeacherSchool(state, p);
    if (!school || school.division !== division) fail('학교 설정을 확인해주세요.', 409);
    const mine = state.profiles.filter(x => x.role === 'student' && x.division === division && sameSchool(x, school) && !x.preview_owner_id);
    const ids = new Set(mine.map(x => x.id));
    const sessionsOf = keep => state.sessions.filter(s => s.division === division && sameSchool(s, school) && keep(s.student_id));
    if (path === '/teacher/records') return { ...recordsPage(sessionsOf(id => ids.has(id)), mine, body || {}, sessionSummary), server_time: Date.now() };
    const student = mine.find(x => x.id === decodeURIComponent(path.slice('/teacher/student-detail/'.length)));
    if (!student) fail('학생을 찾을 수 없어요.', 404);
    const own = sessionsOf(id => id === student.id).sort((a, b) => b.created_at - a.created_at);
    return { student_id: student.id, recent: own.slice(0, 5).map(sessionSummary), last_session_at: own[0]?.created_at || 0, word_mastery: wordRangeMastery(state, student.id, school, student.class_name), server_time: Date.now() };
  }
  if (path === '/teacher/storage-trim' || path === '/teacher/storage-archive') {
    requireRole(p, 'teacher');
    const schoolIds = new Set(p.school_ids || []), now = Date.now();
    if (path === '/teacher/storage-archive' && method === 'GET') return { archive: trimArchive(state, now, schoolIds, { hydrate: hydrateSession }) };
    if (method === 'GET') return { trim: trimSummary(state, now, schoolIds) };
    if (path === '/teacher/storage-trim' && method === 'POST') {
      const trimmed = trimRecords(state, { fingerprint: str(body.fingerprint, 80), archived_at: Number(body.archived_at) }, now, schoolIds, p.id);
      return { trimmed, trim: trimSummary(state, now, schoolIds) };
    }
    fail('요청 방식을 확인해주세요.', 405);
  }
  if (path === '/teacher/student-preview' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = schoolByRef(state, body.school_id || body.school || p.active_school_id);
    if (!school || !p.school_ids?.includes(school.id)) fail('미리보기 학교를 확인해주세요.', 403);
    const grade = str(body.grade, 20);
    if (!divisionClassAllowed(school, grade)) fail('미리보기 학년/반을 확인해주세요.', 400);
    const previewId = `teacher-preview:${p.id}:${school.id}:${grade}`;
    let preview = state.profiles.find(item => item.id === previewId);
    if (!preview) {
      preview = {
        id: previewId, role: 'student', username: previewId, display_name: `미리보기 · ${school.name}`,
        class_name: grade, division: school.division, school_id: school.id, school: school.name,
        active: true, preview_owner_id: p.id, avatar_key: 'dog', pets: [{ key: 'dog', first: true, acquired_at: Date.now() }], avatar_accessory: 'none',
        avatar_frame: 'basic', avatar_title: 'rookie', ranking_public: false, share_profile: false,
        created_at: Date.now()
      };
      state.profiles.push(preview);
    } else {
      Object.assign(preview, { class_name: grade, division: school.division, school_id: school.id, school: school.name, active: true, preview_owner_id: p.id });
    }
    // V13.156 미리보기 계정은 순위 · 대결 · 던전에서 빠지므로, 선생님이 낚시 · 낚싯대 강화 · 교환소를 끝까지 둘러볼 수 있게 들어올 때마다 미끼 · 진주를 채운다.
    preview.reel ||= {};
    preview.reel.bait = Math.max(Number(preview.reel.bait || 0), REEL.PREVIEW.BAIT);
    preview.reel.pearls = Math.max(Number(preview.reel.pearls || 0), REEL.PREVIEW.PEARLS);
    // V13.208 테스트 앱(test_seed가 있는 상태)에서는 미리보기 계정에 모든 펫을 넣는다. 운영에는 test_seed가 없다.
    if (state.test_seed) fillPreviewPets(preview);
    // V13.162 펫 사냥도 둘러볼 수 있게 공을 채운다.
    preview.hunt ||= {};
    preview.hunt.basic = Math.max(Number(preview.hunt.basic || 0), HUNT.PREVIEW.BALLS);
    preview.hunt.good = Math.max(Number(preview.hunt.good || 0), HUNT.PREVIEW.GOOD);
    preview.hunt.gold = Math.max(Number(preview.hunt.gold || 0), HUNT.PREVIEW.GOLD);
    // V13.180 인형뽑기도 둘러볼 수 있게 집게권을 채운다.
    clawPreviewFill(preview);
    const raw = randomBytes(32).toString('base64url');
    state.tokens.push({ hash: hashToken(raw), user_id: preview.id, expires_at: Date.now() + 2 * 3600000, preview_owner_id: p.id });
    return { ok: true, profile: publicProfile(preview), _cookie: raw };
  }
  if (path === '/student-preview/exit' && method === 'POST') {
    requireRole(p, 'student');
    // Only the preview token the teacher was handed can go back to the teacher.
    if (!p.preview_owner_id || auth?.preview_owner_id !== p.preview_owner_id) fail('미리보기 계정이 아닙니다.', 403);
    const owner = state.profiles.find(item => item.id === p.preview_owner_id && item.role === 'teacher' && item.active);
    if (!owner) fail('교사 계정을 찾을 수 없습니다.', 404);
    const raw = randomBytes(32).toString('base64url');
    state.tokens.push({ hash: hashToken(raw), user_id: owner.id, expires_at: Date.now() + 7 * 86400000 });
    state.tokens = state.tokens.filter(item => item !== auth);
    return { ok: true, profile: publicProfile(owner), _cookie: raw };
  }
  if (path === '/teacher/division' && method === 'PATCH') {
    requireRole(p, 'teacher');
    const division = str(body.division, 12);
    if (!DIVISIONS.includes(division) || !p.division_ids?.includes(division)) fail('담당 부서를 확인해주세요.', 403);
    const schools = teacherSchools(state, p, division);
    if (!schools.length) fail('이 부서에 등록된 학교가 없습니다.', 409);
    p.active_division = division;
    p.active_school_id = schools[0].id;
    return { active_division: division, active_school_id: schools[0].id, active_school: schools[0].name };
  }
  if (path === '/teacher/school' && method === 'PATCH') {
    requireRole(p, 'teacher');
    const school = schoolByRef(state, body.school_id || body.school);
    // V13.252 보는 범위 칩에서 다른 부의 학교(예: 단원고 → 원일중)를 바로 고르면 부도 함께 바꾼다(담당 부서일 때만).
    if (!school || !p.school_ids?.includes(school.id) || !(school.division === activeTeacherDivision(p) || p.division_ids?.includes(school.division))) fail('현재 부서의 담당 학교를 확인해주세요.', 403);
    p.active_division = school.division;
    p.active_school_id = school.id;
    return { active_division: activeTeacherDivision(p), active_school_id: school.id, active_school: school.name };
  }
  if (path === '/profile/password' && method === 'PATCH') {
    if (process.env.AUTH_PROVIDER === 'supabase') fail('현재 로그인 방식에서는 계정 관리 화면에서 비밀번호를 변경해주세요.', 409);
    const currentPassword = String(body.current_password || '');
    const nextPassword = String(body.new_password || '');
    if (!(await verifyPassword(currentPassword, p.password_hash))) fail('현재 비밀번호가 맞지 않습니다.', 401);
    if (nextPassword.length < 8 || nextPassword.length > 128) fail('새 비밀번호는 8~128자로 입력해주세요.');
    if (await verifyPassword(nextPassword, p.password_hash)) fail('현재 비밀번호와 다른 새 비밀번호를 입력해주세요.');
    p.password_hash = await passwordHash(nextPassword);
    // V13.258 처음 비밀번호(관리자가 만든 · 초기화한 비밀번호)를 바꾸면 다른 화면도 쓸 수 있다.
    if (p.must_change_password) delete p.must_change_password;
    state.tokens = state.tokens.filter(item => item.user_id !== p.id || item === auth);
    return { ok: true };
  }
  if (/^\/grammar-progress\/[^/]+$/.test(path) && method === 'PATCH') {
    requireRole(p, 'student');
    state.grammarProgress ??= {};
    state.grammarProgress[p.id] ??= {};
    const passageId = decodeURIComponent(path.split('/')[2] || '');
    if (!/^[a-z0-9~._-]{3,80}$/i.test(passageId) || RESERVED_KEYS.has(passageId)) fail('지문 정보를 확인해주세요.');
    if (body.reset === true) {
      rememberGramBest(p, state.grammarProgress[p.id]);
      delete state.grammarProgress[p.id][passageId];
      return { ok: true, passage_id: passageId, reset: true };
    }
    if (!Object.hasOwn(state.grammarProgress[p.id], passageId) && Object.keys(state.grammarProgress[p.id]).length >= GRAMMAR_PASSAGES_PER_STUDENT) fail('저장할 수 있는 지문 수를 넘었어요. 선생님께 문의해주세요.', 409);
    const school = schoolForProfile(state, p);
    const sentenceCount = integer(body.sentence_count, 1, 120, '문장 수');
    const choiceCount = integer(body.choice_count, 1, 150, '선택지 수');
    const completedSentences = integer(body.completed_sentences ?? 0, 0, sentenceCount, '완료 문장 수');
    const activeSentenceIndex = integer(body.active_sentence_index ?? 0, 0, Math.max(0, sentenceCount - 1), '현재 문장');
    const firstRate = body.first_rate == null ? null : integer(body.first_rate, 0, 100, '1차 정답률');
    const progress = {
      passage_id: passageId,
      division: p.division || school?.division || 'high',
      school_id: school?.id || p.school_id || null,
      school: school?.name || p.school || null,
      sentence_count: sentenceCount,
      choice_count: choiceCount,
      completed_sentences: completedSentences,
      active_sentence_index: activeSentenceIndex,
      graded_sentences: safeGrammarIndexes(body.graded_sentences, sentenceCount),
      answers: safeGrammarAnswers(body.answers, sentenceCount, choiceCount),
      wrong_keys: safeGrammarKeys(body.wrong_keys, sentenceCount, choiceCount),
      first_rate: firstRate,
      first_wrong: integer(body.first_wrong ?? 0, 0, choiceCount, '1차 오답 수'),
      recall_attempts: integer(body.recall_attempts ?? 0, 0, 5000, '오답 리콜 횟수'),
      mastered: body.mastered === true,
      updated_at: Date.now()
    };
    state.grammarProgress[p.id][passageId] = progress;
    rememberGramBest(p, state.grammarProgress[p.id]); // V13.184 어법 칭호: 완성 지문 수의 최고값(지문 기록을 지워도 칭호 유지)
    return progress;
  }
  if (path === '/profile/school' && method === 'PATCH') {
    requireRole(p, 'student');
    fail('학교 변경은 선생님에게 요청해주세요.', 403);
  }
  if (path === '/profile/style' && method === 'POST') {
    const growth = stats(state, p);
    // V13.71: an accessory that no longer exists (the removed capsule badges) falls back to '기본'
    // instead of blocking every later change of look.
    if (!own(ACCESSORIES, body.avatar_accessory)) body.avatar_accessory = 'none';
    const titleOk = own(TITLES, body.avatar_title) && titleUnlocked(body.avatar_title, createCompetition(state).titleStats(p));
    if (!own(CHARACTERS, body.avatar_key) || !unlocked(own(ACCESSORIES, body.avatar_accessory), growth) || !unlocked(own(FRAMES, body.avatar_frame), growth) || !titleOk) fail('아직 열리지 않은 보상입니다.');
    if (p.pets?.length && !p.pets.some(x => x.key === body.avatar_key)) fail('아직 만나지 못한 펫이에요.', 403);
    Object.assign(p, { avatar_key: body.avatar_key, avatar_accessory: body.avatar_accessory, avatar_frame: body.avatar_frame, avatar_title: body.avatar_title });
    return publicProfile(p);
  }
  // V13.66 titles: equip one from the collection, and remember which new ones were shown.
  if (path === '/profile/title' && method === 'POST') {
    requireRole(p, 'student');
    const key = str(body.key, 40);
    if (!own(TITLES, key)) fail('칭호를 확인해주세요.');
    if (!titleUnlocked(key, createCompetition(state).titleStats(p))) fail('아직 얻지 못한 칭호예요.', 403);
    p.avatar_title = key;
    return { equipped: key };
  }
  if (path === '/titles/seen' && method === 'POST') {
    requireRole(p, 'student');
    const ctx = createCompetition(state);
    const stats = ctx.titleStats(p);
    const keys = (Array.isArray(body.keys) ? body.keys : []).map(key => str(key, 40)).filter(key => own(TITLES, key) && titleUnlocked(key, stats));
    // Every title held now counts as seen once the collection has been introduced. Limited
    // titles are remembered per week; older weeks are dropped.
    const all = body.all === true ? TITLE_KEYS.filter(key => titleUnlocked(key, stats)) : keys;
    const kept = (Array.isArray(p.titles_seen) ? p.titles_seen : []).filter(entry => typeof entry === 'string' && (!entry.includes('@') || entry.endsWith('@' + ctx.lastWeek.key)));
    // V13.73: the titles just shown pay their coins, and so do held titles already seen before
    // (titles won before coins were paid for them).
    const seenBefore = TITLE_KEYS.filter(key => titleUnlocked(key, stats) && kept.includes(titleSeenKey(ctx, key)));
    p.titles_seen = [...new Set([...kept, ...all.map(key => titleSeenKey(ctx, key))])].slice(0, TITLES_SEEN_MAX);
    const paid = payTitles(p, [...new Set([...all, ...seenBefore])], key => titleSeenKey(ctx, key), ctx.lastWeek.key);
    return { ok: true, seen: p.titles_seen.length, paid, paid_coins: paid.reduce((n, x) => n + x.coins, 0), points_balance: coinBalance(state, p) };
  }
  // Pets: the first one is chosen once for free; others come from random eggs in the shop.
  if (path === '/pets/choose' && method === 'POST') {
    requireRole(p, 'student');
    if (p.pets?.length) fail('첫 펫은 이미 골랐어요. 새 친구는 상점의 알에서 만날 수 있어요.', 409);
    if (!STANDARD_PET_KEYS.includes(body.key)) fail('첫 펫은 일반 펫 중에서 골라주세요.');
    p.pets = [{ key: body.key, first: true, acquired_at: Date.now() }];
    p.avatar_key = body.key;
    return publicProfile(p);
  }
  if (path === '/pets/active' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.some(x => x.key === body.key)) fail('아직 만나지 못한 펫이에요.', 403);
    p.avatar_key = body.key;
    return publicProfile(p);
  }
  // V13.67 coin rewards and games: attendance and the coin capsule (the double chance left in V13.70).
  if (path === '/rewards' && method === 'GET') {
    requireRole(p, 'student');
    const now = Date.now();
    return { attendance: attendanceView(p, now), gacha: gachaView(p), lucky: luckyView(p, now), rps: rpsFor(state, p, now), yabawi: yabawiView(p, now), market_open: marketOpen(state), bot: botView(p, now), timing: timingView(p, now, dailyConfig(state, now)), points_balance: coinBalance(state, p) };
  }
  // V13.73 coin gifts from a teacher: the student opens the waiting gift boxes.
  if (path === '/gifts/open' && method === 'POST') {
    requireRole(p, 'student');
    const gifts = openGifts(p, Date.now());
    // V13.218 펫 선물(kind 'pet')로 영웅이 들어와도 영웅 n마리 전설 알 보상을 똑같이 센다(grantLegendEgg는 받을 것이 없으면 그대로).
    if (gifts.some(g => g.egg?.tier === 'epic')) grantLegendEgg(p);
    // V13.111: an egg gift that opened as a legendary pet is told to the school, like the shop's.
    // V13.218: 선생님이 고른 전설 · 신화 펫은 '선생님 선물'로 알린다.
    const legend = gifts.find(g => g.egg?.tier === 'legendary'), mythic = gifts.find(g => g.egg?.tier === 'mythic');
    const where = g => g.kind === 'pet' ? '선생님 선물' : '선생님 알 선물';
    const eggs = gifts.some(g => g.egg || g.kind === 'pet');
    return { gifts, coins: gifts.reduce((n, g) => n + Number(g.amount || 0), 0), points_balance: coinBalance(state, p),
      ...(eggs ? { profile: publicProfile(p), stats: stats(state, p) } : {}), ...(mythic ? announceLegend(state, p, mythic.egg.key, where(mythic), '신화') : legend ? announceLegend(state, p, legend.egg.key, where(legend)) : {}) };
  }
  // V13.182 전설 알(docs/legend-egg-design.md). claim: 영웅 LEGEND_EGG_EPIC_NEED마리 보상을 아직 못 받은 학생(배포 전에 이미
  // 모은 학생 포함)이 접속했을 때 화면이 한 번 부른다. 받을 것이 없으면 아무것도 바꾸지 않는다.
  if (path === '/legend-egg/claim' && method === 'POST') {
    requireRole(p, 'student');
    const given = grantLegendEgg(p);
    return { given, legend_egg: legendEggView(p), ...(given?.kind === 'coins' ? { points_balance: coinBalance(state, p) } : {}) };
  }
  if ((path === '/legend-egg/open' || path === '/legend-egg/buy') && method === 'POST') {
    requireRole(p, 'student');
    const buy = path === '/legend-egg/buy';
    if (buy && openBattleFor(state, p.id, Date.now())) fail('대결이 끝난 뒤에 알을 살 수 있어요.', 409);
    const res = buy ? legendEggBuy(p, coinBalance(state, p)) : legendEggOpen(p);
    const news = res.legendary ? announceLegend(state, p, res.legendary.key, '전설 알') : {};
    return { ...res, ...news, legend_egg: legendEggView(p), profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
  }
  // V13.125: 다른 학교와 야차전 허용 (on by default). One switch for the whole academy.
  if (path === '/teacher/battle-settings' && method === 'POST') {
    requireRole(p, 'teacher');
    if (typeof body.cross_school !== 'boolean') fail('켜기 또는 끄기를 골라 주세요.');
    state.battleSettings = { ...(state.battleSettings || {}), cross_school: body.cross_school, updated_at: Date.now(), updated_by: p.id };
    return { battle_settings: { cross_school: battleCrossSchool(state) } };
  }
  if (path === '/teacher/class-league' && method === 'GET') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    return { league: classLeague(state, createCompetition(state), school) };
  }
  // A new link ends the old one; it lasts 60 days.
  if (path === '/teacher/class-league/tv' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    const token = randomBytes(24).toString('base64url');
    p.class_tv = { hash: hashToken(token), school_id: school.id, at: Date.now() };
    return { token };
  }
  if (path === '/teacher/gifts' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    // V13.111: `kind: 'egg'` sends a 선생님 알 (기본 84% · 영웅 15% · 전설 1%) instead of coins.
    // V13.218: `kind: 'pet'` + `pet_key`는 선생님이 고른 펫(모든 펫, 판매가 끝난 한정도). 없는 펫은 거부.
    const egg = body.kind === 'egg', pet = body.kind === 'pet' ? str(body.pet_key, 40) : null;
    if (body.kind === 'pet' && !giftPetOk(pet)) fail('보낼 수 있는 펫이 아니에요. 펫을 다시 골라 주세요.');
    const amount = egg || pet ? 0 : Number(body.amount);
    if (!egg && !pet && !giftAmountOk(amount)) fail(`선물할 코인은 1~${GIFT_MAX}개 사이로 넣어 주세요.`);
    const pool = state.profiles.filter(x => isRankedStudent(x) && schoolForProfile(state, x)?.id === school.id);
    const className = str(body.class_name, 20);
    const ids = new Set((Array.isArray(body.student_ids) ? body.student_ids : []).map(value => str(value, 80)).filter(Boolean));
    const targets = body.all === true ? pool : className ? pool.filter(x => x.class_name === className) : pool.filter(x => ids.has(x.id));
    if (!targets.length) fail('선물 받을 학생을 골라주세요.');
    if (targets.length > 300) fail('한 번에 300명까지 선물할 수 있어요.');
    const now = Date.now(), note = str(body.note, 60);
    for (const x of targets) giveGift(x, { id: randomUUID(), kind: egg ? 'egg' : pet ? 'pet' : 'coins', amount, note, from: p.id, fromName: p.display_name || '선생님', now, pet });
    const label = body.all === true ? `${school.name} 전체` : className ? className : targets.length === 1 ? targets[0].display_name : `${targets[0].display_name} 외 ${targets.length - 1}명`;
    const kind = egg ? { kind: 'egg' } : pet ? { kind: 'pet', pet_key: pet, pet_name: CHARACTERS[pet].ko } : {};
    p.gifts_sent = [...(p.gifts_sent || []), { at: now, ...kind, amount, count: targets.length, label, note: note.slice(0, 40), school_id: school.id }].slice(-30);
    // 푸시에는 펫 이름을 쓰지 않는다(상자를 열 때 알게).
    return { sent: targets.length, ...kind, amount, total: targets.length * amount, gifts_sent: p.gifts_sent.slice(-10).reverse(),
      _push: [{ to: targets.map(x => x.id), title: `🎁 ${p.display_name || '선생님'}의 선물이 도착했어요`, body: `${egg ? '선생님 알 1개' : pet ? '선생님이 고른 펫 친구' : `응원 코인 ${amount}개`}${note ? ` · ${note}` : ''}`, url: '/?go=home', tag: 'gift' }] };
  }
  // V13.218 펫 선물 미리 보기(보기 전용 GET): 고른 펫을 이미 가진 이 학교 학생 id. 화면이 받는 사람 고르기에 맞춰 센다.
  if (path === '/teacher/gifts/pet-owners' && method === 'GET') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    const key = str(body.pet_key, 40);
    if (!giftPetOk(key)) fail('보낼 수 있는 펫이 아니에요.');
    return { pet_key: key, owners: state.profiles.filter(x => isRankedStudent(x) && x.pets?.some(pet => pet.key === key) && schoolForProfile(state, x)?.id === school.id).map(x => x.id) };
  }
  // V13.76 펫 교감 (once a day each, V13.90: for each pet) and starred words (어려운 단어 ⭐, kept on the account).
  if (path === '/pet/care' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const result = petCare(p, str(body.kind, 10), { pet: activePetKey(state, p.id), now });
    return { ...result, care: careView(p, lastActiveBefore(state, p, now), now, activePetKey(state, p.id)), stats: stats(state, p) };
  }
  if (path === '/stars' && method === 'POST') {
    requireRole(p, 'student');
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    const schoolKnown = new Set(wordsForSchoolGrade(state, school, p.class_name).map(w => w.id));
    const known = { has: id => schoolKnown.has(id) || !!visibleSharedWord(id, school, p.class_name) }; // V13.253 공용 단어장 ★
    let stars = Array.isArray(p.stars) ? p.stars : [];
    if (Array.isArray(body.word_ids)) stars = [...new Set([...stars, ...body.word_ids.map(v => str(v, 120)).filter(v => known.has(v))])];
    else {
      const wordId = str(body.word_id, 120);
      // A star can always be taken off, even when the word left the student's list.
      if (body.on !== false && !known.has(wordId)) fail('단어를 찾을 수 없어요.', 404);
      stars = body.on === false ? stars.filter(v => v !== wordId) : [...new Set([...stars, wordId])];
    }
    p.stars = stars.slice(-STARS_MAX);
    return { stars: p.stars };
  }
  // V13.77 알림 (web push). The key pair is made on first use and kept in the state.
  if (path === '/push/key' && method === 'POST') {
    const push = pushState(state);
    if (!push.vapid) push.vapid = await createVapidKeys();
    return { key: push.vapid.public_key };
  }
  if (path === '/push/subscribe' && method === 'POST') {
    requireRole(p, 'student');
    const push = pushState(state);
    if (!push.vapid) fail('알림 준비가 아직 안 됐어요. 다시 눌러 주세요.', 409);
    // The contact address the push services see: this app's own address, never one sent by a phone.
    const origin = str(options.origin, 200);
    if (/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) push.subject = origin;
    addSubscription(state, p, body.subscription, { ua: str(body.device, 40) });
    if (typeof body.daily === 'boolean') push.prefs[p.id] = { ...(push.prefs[p.id] || {}), daily: body.daily };
    // quiet: the phone registered itself again (after an error), without the student asking.
    if (body.quiet === true) return { push: pushView(state, p) };
    return { push: pushView(state, p), _push: [{ to: [p.id], title: '🔔 알림이 켜졌어요', body: '선생님 공지, 도전장, 선물, 저녁 공부 알림을 여기로 보내 줄게요.', url: '/?go=me', tag: 'hello' }] };
  }
  if (path === '/push/unsubscribe' && method === 'POST') {
    requireRole(p, 'student');
    removeSubscription(state, p, str(body.endpoint, 1000));
    return { push: pushView(state, p) };
  }
  if (path === '/push/settings' && method === 'POST') {
    requireRole(p, 'student');
    const push = pushState(state);
    push.prefs[p.id] = { ...(push.prefs[p.id] || {}), daily: body.daily !== false };
    return { push: pushView(state, p) };
  }
  // V13.142 학습 보상 이벤트(server/reward-events.mjs): 선생님만 만들고 끝내고 지운다.
  if (path === '/teacher/reward-events' || path.startsWith('/teacher/reward-events/')) {
    requireRole(p, 'teacher');
    const now = Date.now();
    const list = () => keptEvents(state, now).filter(e => teacherOwns(p, e)).sort((a, b) => b.start_at - a.start_at).map(e => teacherEventView(state, e, now));
    if (path === '/teacher/reward-events' && method === 'GET') return { events: list(), server_time: now };
    if (path === '/teacher/reward-events' && method === 'POST') {
      const event = createRewardEvent(state, p, body, { now, id: randomUUID() });
      return { event: teacherEventView(state, event, now), events: list(), server_time: now };
    }
    const m = /^\/teacher\/reward-events\/([\w-]{1,64})\/(end|delete)$/.exec(path);
    if (m && method === 'POST') {
      if (m[2] === 'end') endRewardEvent(state, p, m[1], now); else deleteRewardEvent(state, p, m[1]);
      return { events: list(), server_time: now };
    }
    fail('요청 방식을 확인해주세요.', 405);
  }
  if (path === '/teacher/notice' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    const className = str(body.class_name, 20);
    const students = state.profiles.filter(x => isRankedStudent(x) && schoolForProfile(state, x)?.id === school.id && (!className || x.class_name === className));
    if (!students.length) fail('공지를 받을 학생이 없어요.');
    const posted = postNotice(state, p, school, students, { text: body.text, className, id: randomUUID() });
    return { notice: posted.notice, reach: posted.reach, total: posted.total, _push: [posted.message] };
  }
  if (path === '/attendance/check' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), done = checkIn(p, now);
    // V13.149: 7번째 도장에는 연속 학습 보호권 1장(이미 2장이면 없음).
    const guard = done.tickets > 0 ? giveStreakGuard(state, p, 'attend', now) : null;
    // V13.150: 출석하면 낚시 미끼 1개.
    const bait = grantBait(p, now);
    // V13.162: 출석하면 펫 사냥 공 1개, 도장판(7칸)을 HUNT.GOLD_CARDS장 채우면 황금 공 1개.
    const ball = grantBall(p, 'attend', { now });
    const goldBall = done.tickets > 0 && huntCard(p);
    // V13.181: 출석하면 인형뽑기 집게권 1장(하루 1장, 보관 6장).
    const clawTicket = grantClaw(p, 'attend', { now });
    // V13.180: 출석하면 10초 맞추기 한 판 더(하루 1번).
    const timingPlay = grantTimingPlay(p, 'attend', now);
    // V13.225: 출석하면 펫 아레나 코인 판 입장권 1장.
    const arenaTicket = grantArenaTicket(p, 'attend', now);
    logActivity(p, 'attend', `출석 · 연속 ${p.attendance?.streak || 1}일`, now);
    return { ...done, streak_guard: guard, bait, ball, gold_ball: goldBall, claw_ticket: clawTicket, timing_play: timingPlay, arena_ticket: arenaTicket, reel: reelView(p, now), hunt: huntView(p, now), claw: clawView(p, now), timing: timingView(p, now, dailyConfig(state, now)), points_balance: coinBalance(state, p), tickets: gachaView(p).tickets };
  }
  // V13.149 연속 학습 보호권 사기(최대 STREAK_GUARD.MAX장).
  if (path === '/shop/streak-guard' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), sessions = mySessions(state, p.id);
    if (guardPlan(studyDayNums(sessions), p.streak_guard, now).held >= STREAK_GUARD.MAX) fail(`보호권은 ${STREAK_GUARD.MAX}장까지 가질 수 있어요.`, 409);
    if (openBattleFor(state, p.id, now)) fail('대결이 끝난 뒤에 살 수 있어요.', 409);
    const balance = coinBalance(state, p);
    if (balance < STREAK_GUARD.PRICE) fail(`코인이 ${STREAK_GUARD.PRICE - balance}개 부족해요.`);
    p.points_spent = Number(p.points_spent || 0) + STREAK_GUARD.PRICE;
    p.purchases = [...(p.purchases || []), { item: 'streak_guard', price: STREAK_GUARD.PRICE, at: now }];
    giveStreakGuard(state, p, 'buy', now);
    return { streak_guard: guardView(sessions, p.streak_guard, now), points_balance: coinBalance(state, p) };
  }
  // V13.68 coin capsule: bet 10·20·30 coins (or a free ticket); ×0·×1·×2·×3 comes back.
  if (path === '/lucky/pull' && method === 'POST') {
    requireRole(p, 'student');
    // Like eggs: a stake waiting in a yacha room is not spent elsewhere (a free ticket is fine).
    if (body.ticket !== true && openBattleFor(state, p.id, Date.now())?.stake > 0) fail('대결이 끝난 뒤에 코인 뽑기를 할 수 있어요.', 409);
    const result = pullLucky(p, Number(body.bet), coinBalance(state, p), { ticket: body.ticket === true });
    logActivity(p, 'lucky', body.ticket === true ? '행운 뽑기 · 무료권' : `행운 뽑기 · ${Number(body.bet) || 0}코인`);
    if (result.epic) grantLegendEgg(p);
    if (result.epic) return { ...result, profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
    if (result.mythic) return { ...result, ...announceLegend(state, p, result.mythic.key, '행운 뽑기', '신화'), profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
    if (!result.legendary) return { ...result, points_balance: coinBalance(state, p) };
    return { ...result, ...announceLegend(state, p, result.legendary.key, '행운 뽑기'), profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
  }
  // V13.82 가위바위보 against 로보: a throw (a new game with `bet`, or the pot again after a win
  // with `double`), and taking the pot after a win.
  if (path === '/rps/play' && method === 'POST') {
    requireRole(p, 'student');
    const live = p.rps?.live;
    if (!live && openBattleFor(state, p.id, Date.now())?.stake > 0) fail('대결이 끝난 뒤에 가위바위보를 할 수 있어요.', 409);
    const result = rpsPlay(p, { bet: Number(body.bet), pick: str(body.pick, 12), double: body.double === true }, coinBalance(state, p));
    // 판이 끝났을 때만(이기면 받을지 더블할지 고르는 중에는 남기지 않는다). 오래 열려 있던 판을 정리한 답(settled)은 새 판이 아니다.
    if (result.done && !result.settled) logActivity(p, 'rps', result.result === 'lose' ? `가위바위보 패 · ${result.bet}코인` : `가위바위보 ${result.wins}연승 · ${result.paid}코인`);
    return { ...result, rps: rpsFor(state, p), points_balance: coinBalance(state, p) };
  }
  if (path === '/rps/cash' && method === 'POST') {
    requireRole(p, 'student');
    const result = rpsCash(p);
    logActivity(p, 'rps', `가위바위보 ${result.wins}연승 · ${result.paid}코인`);
    return { ...result, rps: rpsFor(state, p), points_balance: coinBalance(state, p) };
  }
  // V13.205 야바위(server/yabawi.mjs): 판 받기(새 판 bet · 더블 double · 하던 판 이어 보기) → 컵 고르기 또는 '동작 그만'(stop) → 받기.
  if (path === '/yabawi/deal' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.yabawi?.live && openBattleFor(state, p.id, Date.now())?.stake > 0) fail('대결이 끝난 뒤에 야바위를 할 수 있어요.', 409);
    const result = yabawiDeal(p, { bet: Number(body.bet), double: body.double === true }, coinBalance(state, p));
    return { ...result, points_balance: coinBalance(state, p) };
  }
  if (path === '/yabawi/pick' && method === 'POST') {
    requireRole(p, 'student');
    const stop = body.stop == null ? null : Number(body.stop);
    const result = yabawiPick(p, { slot: body.slot == null ? null : Number(body.slot), stop: Number.isInteger(stop) ? stop : null, rid: str(body.rid, 40) || null });
    if (result.done && !result.again) logActivity(p, 'yabawi', yabawiLine(result));
    return { ...result, points_balance: coinBalance(state, p) };
  }
  if (path === '/yabawi/cash' && method === 'POST') {
    requireRole(p, 'student');
    const result = yabawiCash(p);
    logActivity(p, 'yabawi', yabawiLine({ ...result, result: 'win' }));
    return { ...result, points_balance: coinBalance(state, p) };
  }
  // V13.82 문법 증권거래소: prices of this hour, and an order at that price.
  if (path === '/market' && method === 'GET') {
    requireRole(p, 'student');
    if (!marketOpen(state)) fail('문법 증권거래소는 준비 중이에요.', 404);
    return { market: marketView(state, p, coinBalance(state, p)) };
  }
  if (path === '/market/trade' && method === 'POST') {
    requireRole(p, 'student');
    if (!marketOpen(state)) fail('문법 증권거래소는 준비 중이에요.', 404);
    if (!state.market?.seed) state.market = { ...newMarket(), ...(state.market || {}) };
    if (body.side === 'buy' && openBattleFor(state, p.id, Date.now())?.stake > 0) fail('대결이 끝난 뒤에 주식을 살 수 있어요.', 409);
    const done = stockTrade(state, p, { key: str(body.key, 12), side: str(body.side, 8), qty: body.qty, price: body.price }, coinBalance(state, p));
    logActivity(p, 'market', `증권거래소 ${str(body.side, 8) === 'buy' ? '매수' : '매도'}`);
    const balance = coinBalance(state, p);
    return { trade: done, points_balance: balance, market: marketView(state, p, balance) };
  }
  // V13.70 robot practice match: announced at the start, paid (a few coins and 경험치) at the end.
  if (path === '/battle/practice/start' && method === 'POST') {
    requireRole(p, 'student');
    return botStart(p, { level: str(body.level, 10), mode: battleMode(body.mode), id: id(), now: Date.now() });
  }
  if (path === '/battle/practice/finish' && method === 'POST') {
    requireRole(p, 'student');
    const result = botFinish(p, { id: str(body.id, 80), result: str(body.result, 10), right: Number(body.right), pet: activePetKey(state, p.id), now: Date.now() });
    if (!result.again) logActivity(p, 'robot', `로보 연습전 ${{ win: '승', draw: '무' }[str(body.result, 10)] || '패'}`);
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.94 몬스터 잡기: the parts come from the student's own word ranges (same school and grade).
  if (path === '/monster/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const ctx = monsterContext(state, p);
    if (!ctx.school) fail('학생 학교 설정을 확인해주세요.', 409);
    // V13.104: a level number and the ranges the student fights with (their own school and grade,
    // 8 words or more, like the robot practice). An old screen sends a part: its ranges are used.
    const asked = Array.isArray(body.range_codes) ? [...new Set(body.range_codes.map(String))].slice(0, 60) : (ctx.parts.find(x => x.key === str(body.part, 400))?.codes || []);
    if (!asked.length) fail('싸울 단어 범위를 골라주세요.');
    if (scopedWords(state, ctx.school.id, asked, p.class_name).length < 8) fail('단어가 8개 이상 되게 범위를 골라주세요.', 409);
    return monsterStart(p, { stage: body.stage, level: str(body.level, 10), codes: asked, parts: ctx.parts, scope: ctx.scope, id: id(), now: Date.now() });
  }
  if (path === '/monster/finish' && method === 'POST') {
    requireRole(p, 'student');
    const ctx = monsterContext(state, p);
    const result = monsterFinish(p, { id: str(body.id, 80), result: str(body.result, 10), right: Number(body.right), pet: activePetKey(state, p.id), scope: ctx.scope, parts: ctx.parts, now: Date.now() });
    if (!result.again) logActivity(p, 'monster', `몬스터전 레벨 ${result.fought ?? '?'} ${{ easy: '이지', normal: '노말', hard: '하드' }[result.level] || ''} ${result.result === 'win' ? '승' : '패'}`.replace(/  +/g, ' '));
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.177 빈칸영작(중등): 시작 신호 → 끝 보고(문항별 최종 답을 서버가 다시 채점) → 보상(본문 × 단계 첫 완료만, server/blank.mjs).
  if (path === '/blank/start' && method === 'POST') {
    requireRole(p, 'student');
    return blankStart(p, { group: str(body.group, 12), step: Number(body.step), id: id(), now: Date.now() });
  }
  if (path === '/blank/finish' && method === 'POST') {
    requireRole(p, 'student');
    const answers = {};
    if (body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers)) {
      for (const [n, value] of Object.entries(body.answers).slice(0, 20)) answers[n] = Array.isArray(value) ? value.slice(0, 40).map(x => str(x, 80)) : str(value, 600);
    }
    const result = blankFinish(p, { id: str(body.id, 80), group: str(body.group, 12), step: Number(body.step), answers, rate: body.first_rate, pet: activePetKey(state, p.id), now: Date.now() });
    if (result.paid) logActivity(p, 'blank', `빈칸영작 ${result.group} Step ${result.step}`);
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.272 화면 고르기: 학생은 자기 프로필 한 칸만, 반응 숫자는 관리자가 볼 때만 센다(GET, 아무것도 쓰지 않는다).
  if (path === '/teacher/screens' && method === 'GET') { requireRole(p, 'teacher'); if (!isAdmin(p)) fail('관리자만 할 수 있는 일이에요.', 403); return teacherScreens(state); }
  if (path === '/screen-choice' && method === 'POST') { requireRole(p, 'student'); return saveScreenChoice(p, body); }
  // V13.269 듣기(고등, server/listen.mjs): 목록 · 문항은 GET, 답 내기 · 정답 보기 · 끝내기는 그 학생 기록 한 칸만 고친다.
  if (path === '/listen' && method === 'GET') { requireRole(p, 'student'); return listenList(state, p); }
  if (path === '/listen/item' && method === 'GET') { requireRole(p, 'student'); return listenItem(state, p, body); }
  if (path === '/listen/answer' && method === 'POST') { requireRole(p, 'student'); return listenAnswer(state, p, body); }
  if (path === '/listen/open' && method === 'POST') { requireRole(p, 'student'); return listenOpen(state, p, body); }
  if (path === '/listen/done' && method === 'POST') {
    requireRole(p, 'student');
    const { first, ...result } = listenDone(state, p, body);
    if (first) logActivity(p, 'listen', `듣기 ${result.set.title} ${result.item.label}`);
    return result;
  }
  // 선생님: 결과표(맡은 학교의 고등부 학생만) · 자료 등록과 열기/닫기(관리자만, server/teacher-roles.mjs).
  if (path === '/teacher/listen' && method === 'GET') {
    requireRole(p, 'teacher');
    const schools = teacherAllSchools(state, p), scope = str(body?.school, 80);
    if (scope && scope !== 'all' && !schools.some(s => s.id === scope)) fail('맡은 학교의 결과만 볼 수 있어요.', 403);
    const mine = schools.filter(s => s.division === 'high' && (!scope || scope === 'all' || s.id === scope));
    return listenTable(state, state.profiles.filter(x => x.role === 'student' && x.active && !x.preview_owner_id && x.division === 'high' && mine.some(s => sameSchool(x, s))), { set: str(body?.set, 12) });
  }
  if (path === '/teacher/listen/save' && method === 'POST') { requireRole(p, 'teacher'); return listenSave(state, body); }
  if (path === '/teacher/listen/switch' && method === 'POST') { requireRole(p, 'teacher'); return listenSwitch(state, body, options.listenStored); }
  // V13.149 짝 맞추기(server/games.mjs). 단어는 몬스터전처럼 내 학교 · 학년의 범위에서. (V13.150: 혼자 단어 낚시는 놀이터 손맛 낚시로 바뀌었다)
  if (path === '/games/match/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const ctx = monsterContext(state, p);
    if (!ctx.school) fail('학생 학교 설정을 확인해주세요.', 409);
    const asked = Array.isArray(body.range_codes) ? [...new Set(body.range_codes.map(String))].slice(0, 60) : [];
    if (!asked.length) fail('단어 범위를 골라주세요.');
    if (scopedWords(state, ctx.school.id, asked, p.class_name).length < 8) fail('단어가 8개 이상 되게 범위를 골라주세요.', 409);
    const now = Date.now();
    const weekKey = gameWeekKey(now);
    return { ...matchStart(p, { id: id(), codes: asked, now, weekKey }), ghost: matchGhost(state.profiles, p, weekKey, { hidden: isPrivate }) };
  }
  if (path === '/games/match/finish' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const result = matchFinish(p, { id: str(body.id, 80), ms: Number(body.ms), misses: Number(body.misses), splits: Array.isArray(body.splits) ? body.splits.slice(0, 24) : null, pet: activePetKey(state, p.id), now, weekKey: gameWeekKey(now) });
    if (!result.again) logActivity(p, 'match', result.ms ? `짝 맞추기 ${(result.ms / 1000).toFixed(1)}초${result.record ? ' · 신기록' : ''}` : '짝 맞추기', now);
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.222 벽 통과(server/wall.mjs). 짝 맞추기처럼 단어는 내 학교 · 학년의 고른 범위. 판은 서버가 만들고 끝날 때 서버가 채점한다.
  if (path === '/games/wall/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const ctx = monsterContext(state, p);
    if (!ctx.school) fail('학생 학교 설정을 확인해주세요.', 409);
    const asked = Array.isArray(body.range_codes) ? [...new Set(body.range_codes.map(String))].slice(0, 60) : [];
    if (!asked.length) fail('단어 범위를 골라주세요.');
    const words = scopedWords(state, ctx.school.id, asked, p.class_name);
    if (words.length < 8) fail('단어가 8개 이상 되게 범위를 골라주세요.', 409);
    const missed = Array.isArray(body.missed) ? body.missed.slice(0, 12).map(x => str(x, 80)) : [];
    return wallStart(p, { id: id(), words, missed, now: Date.now() });
  }
  if (path === '/games/wall/finish' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const result = wallFinish(p, { id: str(body.id, 80), picks: Array.isArray(body.picks) ? body.picks.slice(0, 15) : [], pet: activePetKey(state, p.id), now });
    if (!result.again && result.reason !== 'quit') logActivity(p, 'wall', wallLine(result), now);
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.268 스도쿠(server/sudoku.mjs). 서버 요청은 시작 · 힌트 · 끝에만(한 칸마다 보내지 않는다). 이어서 하기 · 순위는 GET.
  if (path === '/games/sudoku/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    return sudokuStart(p, { id: id(), mode: body.mode === 'daily' ? 'daily' : 'free', level: str(body.level, 10), now: Date.now() });
  }
  if (path === '/games/sudoku/live' && method === 'GET') {
    requireRole(p, 'student');
    return sudokuLive(p, str(body.id, 80), Date.now());
  }
  if (path === '/games/sudoku/hint' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), gameId = str(body.id, 80);
    if (body.n !== undefined) return sudokuAnswer(p, { id: gameId, n: Number(body.n), pick: Number(body.pick), board: str(body.board, 81), now });
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    const asked = Array.isArray(body.range_codes) ? [...new Set(body.range_codes.map(String))].slice(0, 60) : [];
    const words = asked.length ? scopedWords(state, school.id, asked, p.class_name) : [];
    if (words.length < 8) fail('단어가 준비되면 힌트를 쓸 수 있어요.', 409);
    return sudokuAsk(p, { id: gameId, cell: Number(body.cell), words, now });
  }
  if (path === '/games/sudoku/finish' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const result = sudokuFinish(state, p, { id: str(body.id, 80), board: str(body.board, 81), playMs: body.play_ms, pet: activePetKey(state, p.id), ranked: isRankedStudent(p), now });
    if (!result.again && !['stale', 'fast'].includes(result.reason)) logActivity(p, 'sudoku', sudokuLine(result), now);
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  if (path === '/games/sudoku/board' && method === 'GET') {
    requireRole(p, 'student');
    return sudokuBoard(state, p, { back: body.day === 'yesterday' ? 1 : 0, hidden: isPrivate, now: Date.now() });
  }
  // V13.225 펫 아레나 2(server/arena.mjs): 직접 조종하는 3:3 펫 대전. 상대는 같은 반 친구 팀(없으면 연습 상대)을 컴퓨터가 조종.
  // 렉 방지: 친구 팀은 작은 목록 state.arenaTeams(반마다 최근 20팀)에서만 본다. 쓰기 요청 안에서 다른 학생 기록을 훑지 않는다.
  if (path === '/games/arena/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    const now = Date.now(), team = Array.isArray(body.team) ? body.team.slice(0, 3).map(x => str(x, 40)) : [];
    const friends = p.preview_owner_id ? [] : arenaPoolFor(state, p, school.id, now);
    // V13.229 스킬 ② 고르기({ 펫 키: 0 | 1 }): 규칙 파일 cleanPicks가 알려진 펫 · 0/1만 남긴다.
    const picks = body.picks && typeof body.picks === 'object' && !Array.isArray(body.picks) ? body.picks : null;
    // V13.231 스킬트리 가지({ 펫 키: '011' }): 규칙 파일 cleanTrees가 알려진 펫 · 0/1 세 글자만 남긴다.
    const tree = body.tree && typeof body.tree === 'object' && !Array.isArray(body.tree) ? body.tree : null;
    // V13.236 경기장 꾸미기({ bg, rg, en, ps }): 안 열린 것은 거부(server/arena-deco.mjs).
    const deco = body.deco && typeof body.deco === 'object' && !Array.isArray(body.deco) ? body.deco : null;
    const r = arenaStart(p, { id: id(), team, picks, tree, friends, deco, pets: petProgress(p.pets, xpSessions(state, p.id, p), p.avatar_key), now });
    if (!p.preview_owner_id) arenaPoolPut(state, p, school.id, r.team, now);
    delete r.team;
    return r;
  }
  if (path === '/games/arena/finish' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const result = arenaFinish(p, { id: str(body.id, 80), inputs: Array.isArray(body.inputs) ? body.inputs.slice(0, 4000) : [], pet: activePetKey(state, p.id), now });
    if (!result.again && result.reason !== 'short') logActivity(p, 'arena', arenaLine(result), now);
    return { ...result, points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.234 랭크 시즌(server/arena-rank.mjs): 랭킹 탭은 GET + 1분 캐시(같은 학교 · 같은 학년 상위 20명 + 내 순위).
  //   학생 목록을 훑는 일은 이 GET에서 1분에 한 번(학년 묶음마다)만. 쓰기 요청(판 끝)은 그 학생 랭크만 고친다.
  if (path === '/games/arena/rank' && method === 'GET') {
    requireRole(p, 'student');
    return rankBoardView(p.preview_owner_id ? [] : state.profiles, p, x => schoolForProfile(state, x), Date.now());
  }
  // 시즌 보상 받기: 보상 안 받은 지난 시즌마다 한 번(코인 조금 + 칭호). 그 학생 것만.
  if (path === '/games/arena/rank/claim' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), r = claimRank(p, { pet: activePetKey(state, p.id), now });
    if (r.coins) logActivity(p, 'arena', `펫 아레나 시즌 보상 · ${r.got.map(x => `시즌 ${x.s} ${x.label}`).join(', ')} · ${r.coins}코인`, now);
    return { ...r, ...arenaView(p, now), points_balance: coinBalance(state, p), stats: stats(state, p) };
  }
  // V13.230 펫 아레나 실시간 친구 대전(server/arena-live.mjs · 방 cloudflare/arena-room.mjs). 같은 학년끼리만(선생님 결정).
  //   보기(친구 목록 · 내 방 · 결과)는 GET. 판은 방 객체가 돌리고, 메인은 방 열기 · 들어가기 · 결과 한 번만.
  if (path === '/games/arena/live' && method === 'GET') {
    requireRole(p, 'student');
    const now = Date.now(), school = schoolForProfile(state, p);
    // 같은 학년 친구(같은 학교): 학생 목록을 한 번 훑는 GET(야차전 친구 목록과 같은 크기). 60명까지.
    const friends = p.preview_owner_id || !school ? [] : state.profiles
      .filter(x => x.id !== p.id && x.role === 'student' && x.active !== false && !x.preview_owner_id && x.pets?.length && arenaPeers(p, school, x, schoolForProfile(state, x)))
      .map(x => ({ id: x.id, name: x.display_name, class_name: x.class_name || '', same_class: x.class_name === p.class_name, pet: x.avatar_key || null, pair_left: pairLeft(p, x.id, now) }))
      .sort((a, b) => Number(b.same_class) - Number(a.same_class) || a.name.localeCompare(b.name, 'ko')).slice(0, 60);
    const room = myLiveRoom(state, p, now);
    return { friends, room: room ? { id: room.id, code: room.code, mode: room.mode, host: room.hn, ticket: room.t[p.id], is_host: room.h === p.id } : null, invite: arenaInviteFor(state, p, school, now), ...arenaView(p, now) };
  }
  if (path === '/games/arena/live/result' && method === 'GET') {
    requireRole(p, 'student');
    const r = liveResult(p, str(body.id, 80));
    return { result: r, ...arenaView(p, Date.now()), points_balance: coinBalance(state, p) };
  }
  if (path === '/games/arena/live/open' && method === 'POST') {
    requireRole(p, 'student');
    if (p.preview_owner_id) fail('미리 보기에서는 친구 대전을 할 수 없어요.', 409);
    const now = Date.now();
    liveDeco(p, body); // V13.236 방장 꾸미기(경기장 · 링 · 입장 효과)
    return liveOpen(state, p, schoolForProfile(state, p), petProgress(p.pets, xpSessions(state, p.id, p), p.avatar_key), { id: id(), now, mode: ['1v1', 'ffa', '2v2'].includes(body.mode) ? body.mode : '1v1' }); // V13.232 1:1:1 · 2:2
  }
  if (path === '/games/arena/live/invite' && method === 'POST') {
    requireRole(p, 'student');
    const friend = state.profiles.find(x => x.id === str(body.friend_id, 64));
    return liveInvite(state, p, schoolForProfile(state, p), friend, friend ? schoolForProfile(state, friend) : null, Date.now());
  }
  if (path === '/games/arena/live/join' && method === 'POST') {
    requireRole(p, 'student');
    if (p.preview_owner_id) fail('미리 보기에서는 친구 대전을 할 수 없어요.', 409);
    const now = Date.now();
    tidyArenaInvites(state, now);
    liveDeco(p, body); // V13.236 내 입장 효과
    return liveJoin(state, p, schoolForProfile(state, p), petProgress(p.pets, xpSessions(state, p.id, p), p.avatar_key), { code: str(body.code, 8), id: str(body.id, 64), now });
  }
  if (path === '/games/arena/live/decline' && method === 'POST') {
    requireRole(p, 'student');
    return liveDecline(state, p, str(body.id, 64)) ? { ok: true } : { ok: true, again: true };
  }
  if (path === '/games/match/board' && method === 'GET') {
    requireRole(p, 'student');
    // V13.152 범위(all · school · class)와 기간(week · all). 처음은 전체 학생 · 이번 주.
    return matchBoard(state.profiles, p, gameWeekKey(Date.now()), { hidden: isPrivate, scope: str(body.scope, 10), period: str(body.period, 10) });
  }
  // V13.149 교실 게임: 선생님이 TV에 방을 열고(보물 사냥 · 반 전체 낚시), 학생은 4자리 번호로 들어온다.
  if (path === '/teacher/party' && method === 'GET') {
    requireRole(p, 'teacher');
    const mine = openParties(state).filter(x => x.teacher_id === p.id).at(-1);
    return { party: mine ? partyHostView(mine) : null };
  }
  if (path === '/teacher/party' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    const now = Date.now(), kind = body.kind === 'fish' ? 'fish' : 'treasure';
    const className = str(body.class_name, 20), grade = gradeOf(className);
    const grades = schoolGrades(school);
    if (!grades.includes(grade) || (className !== grade && !divisionClassAllowed(school, className))) fail('학년·반을 확인해주세요.');
    const rangeCodes = [...new Set((Array.isArray(body.range_codes) ? body.range_codes : []).map(String))].slice(0, 60);
    if (!rangeCodes.length) fail('단어 범위를 골라주세요.');
    const questions = battleQuestions(scopedWords(state, school.id, rangeCodes, className), 'speed', 100);
    if (questions.length < 8) fail('뜻이 서로 다른 단어가 8개 이상인 범위를 골라주세요.', 409);
    // V13.199 학교별 단어: `schools: [{ school_id, range_codes }]`로 맡은 다른 학교(같은 부, 4곳까지)도 함께. 학생은 자기 학교 범위 문제를 받는다.
    const extra = (Array.isArray(body.schools) ? body.schools : []).slice(0, 4).map(x => ({ school: teacherSchools(state, p).find(s => s.id === str(x?.school_id, 80)), ranges: [...new Set((Array.isArray(x?.range_codes) ? x.range_codes : []).map(String))].slice(0, 60) }));
    if (extra.some(x => !x.school)) fail('함께할 학교를 확인해주세요.', 403);
    const others = extra.filter(x => x.school.id !== school.id);
    if (others.length && className !== grade) fail('여러 학교 게임은 학년 전체로 열어요.');
    const qsets = {};
    for (const x of others) {
      if (!x.ranges.length) fail(`${x.school.name} 단어 범위를 골라주세요.`);
      qsets[x.school.id] = battleQuestions(scopedWords(state, x.school.id, x.ranges, grade), 'speed', 100);
      if (qsets[x.school.id].length < 8) fail(`${x.school.name} 범위에 뜻이 서로 다른 단어가 8개 이상 있어야 해요.`, 409);
    }
    // 선생님 한 명에 열린 방 하나: 예전 방은 닫는다.
    const closing = openParties(state, now).filter(x => x.teacher_id === p.id);
    for (const x of closing) x.status = 'closed';
    const minutes = PARTY.MINUTES.includes(Number(body.minutes)) ? Number(body.minutes) : 8;
    state.parties ||= [];
    const party = { id: id(), code: newPartyCode(state, now), kind, school_id: school.id, teacher_id: p.id, class_name: className, grade, minutes, steal: kind === 'treasure' && body.steal !== false, teams: kind === 'treasure' && body.teams === true, status: 'open', created_at: now, tickets: {}, tv_ticket: partyTicket(), range_codes: rangeCodes, ...(others.length ? { school_ids: [school.id, ...others.map(x => x.school.id)], school_ranges: Object.fromEntries([[school.id, rangeCodes], ...others.map(x => [x.school.id, x.ranges])]) } : {}) };
    state.parties.push(party);
    const label = others.length ? `${[school, ...others.map(x => x.school)].map(x => x.name).join(' · ')} ${className} · 학교별 단어` : `${className} · ${rangeCodes.length}개 범위 · ${questions.length}단어`;
    party.label = label;
    return {
      party: partyHostView(party),
      _parties: [...closing.map(x => ({ action: 'close', id: x.id })), { action: 'init', id: party.id, tv_ticket: party.tv_ticket, party: { code: party.code, kind, minutes, steal: party.steal, teams: party.teams, questions, ...(others.length ? { qsets } : {}), host: { id: p.id, name: p.display_name }, seed: randomBytes(4).readUInt32BE(0), school_id: school.id, class_name: className, label } }]
    };
  }
  if (path === '/teacher/party/close' && method === 'POST') {
    requireRole(p, 'teacher');
    const party = openParties(state).find(x => x.id === str(body.id, 80) && x.teacher_id === p.id);
    if (!party) fail('열린 교실 게임이 없어요.', 404);
    party.status = 'closed';
    return { ok: true, _parties: [{ action: 'close', id: party.id }] };
  }
  if (path === '/party/join' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const code = str(body.code, 4), school = schoolForProfile(state, p);
    // V13.199 학교별 단어 게임은 함께한 학교 학생도 들어온다(자기 학교 문제).
    const party = openParties(state).find(x => x.code === code && (x.school_id === school?.id || (!!school && x.school_ids?.includes(school.id))));
    if (!party) fail('그 번호의 교실 게임을 찾지 못했어요. TV의 번호를 다시 확인해 주세요.', 404);
    if (gradeOf(p.class_name) !== party.grade || (party.class_name !== party.grade && p.class_name !== party.class_name)) fail(`${party.class_name} 학생만 들어갈 수 있어요.`, 409);
    // V13.163 교사 미리보기 계정은 반 게임에 들어가지 않는다(순위 · 코인을 진짜 학생에게서 가져갔다). 대결 · 던전과 같다.
    if (p.preview_owner_id) fail('미리보기 계정은 교실 게임에 들어갈 수 없어요.', 409);
    // V13.163 이미 참가한 학생이 다시 들어올 때는 방이 거절해도 참가표를 지우지 않는다(끝난 판 보상을 잃었다).
    const fresh = !party.tickets[p.id];
    const ticket = party.tickets[p.id] ||= partyTicket();
    const pet = petProgress(p.pets, xpSessions(state, p.id, p), p.avatar_key).find(x => x.active) || null;
    return { room: { id: party.id, ticket, kind: party.kind, code: party.code, label: party.label, plays_left: partyPlaysLeft(p) }, _parties: [{ action: 'join', id: party.id, ticket, fresh, player: { ...partyPlayer(p, pet), ...(party.school_ids && school.id !== party.school_id ? { qs: school.id } : {}) } }] };
  }
  if (path === '/shop/egg' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    // V13.92: `kind: 'epic'` is the 영웅 알 (a 영웅 pet not met yet); otherwise the basic egg.
    // V13.109: `kind: 'season'` is the season egg, sold only while its season is on (seasonOnSale).
    // V13.195 `kind: 'series'`는 곤충 · 공룡 시리즈 알(아직 없는 시리즈 펫 하나, 서버가 열 때 정한다).
    if (body.kind === 'series') {
      if (openBattleFor(state, p.id, Date.now())) fail('대결이 끝난 뒤에 알을 살 수 있어요.', 409);
      const res = seriesEggBuy(p, pointsAndPets(state, p, xpSessions(state, p.id, p)).points_balance);
      logActivity(p, 'egg', `${SERIES_EGG.name} · ${CHARACTERS[res.key].ko}${res.rank === 'basic' ? '' : `(${SERIES_RANKS[res.rank]})`}${res.done ? ' · 시리즈 완성!' : ''}`);
      return { ...res, series_egg: seriesEggView(p), profile: publicProfile(p), stats: stats(state, p), points_balance: coinBalance(state, p) };
    }
    const season = body.kind === 'season' ? seasonOnSale(Date.now()) : null;
    if (body.kind === 'season' && !season) fail('한정 알 판매 기간이 끝났어요. 이제 영웅 알에서 가끔 나와요!', 409);
    const epic = body.kind === 'epic', price = season ? season.price : epic ? EPIC_EGG_PRICE : EGG_PRICE;
    const missing = (season ? season.keys : epic ? EPIC_PET_KEYS : STANDARD_PET_KEYS).filter(key => !p.pets.some(x => x.key === key));
    if (!missing.length) fail(season ? `${season.egg}의 한정 펫을 모두 모았어요!` : epic ? '영웅 펫을 모두 모았어요!' : '모든 펫을 모았어요!', 409);
    if (openBattleFor(state, p.id, Date.now())) fail('대결이 끝난 뒤에 알을 살 수 있어요.', 409);
    const balance = pointsAndPets(state, p, xpSessions(state, p.id, p)).points_balance;
    if (balance < price) fail(`코인이 ${price - balance}개 부족해요.`);
    return hatchEgg(state, p, { epic, season, missing, price });
  }
  // V13.150 손맛 낚시(놀이터): 던지기 · 끌어올리기 · 어망 팔기 · 진주 교환소(server/reel.mjs).
  if (path === '/reel/cast' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const now = Date.now();
    // 화면이 만든 던지기 번호(다시 보내도 한 번만). 없거나 모양이 이상하면 서버가 만든다.
    const castId = /^[a-z0-9-]{8,40}$/i.test(String(body.id || '')) ? String(body.id) : id();
    const res = reelCast(p, { id: castId, cast: str(body.cast, 10), water: elementOf(activePetKey(state, p.id)) === 'water', spot: body.spot === 'deep' ? 'deep' : 'shore', now });
    return { ...res, reel: reelView(p, now) };
  }
  if (path === '/reel/land' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), res = reelLand(p, { id: str(body.id, 80), result: str(body.result, 10), finish: body.finish ? str(body.finish, 10) : null, now, giftId: id() });
    if (!res.again) logActivity(p, 'fish', res.caught ? `낚시 ${FISH[res.key]?.name || '물고기'} ${res.kg}kg` : '낚시 놓침', now);
    return { ...res, reel: reelView(p, now), ...(res.egg ? { gifts: giftsWaiting(p) } : {}) };
  }
  if (path === '/reel/sell' && method === 'POST') {
    requireRole(p, 'student');
    const res = reelSell(p, { key: body.key ? str(body.key, 20) : null, n: body.n ?? null });
    return { ...res, reel: reelView(p) };
  }
  if (path === '/reel/guide' && method === 'POST') {
    requireRole(p, 'student');
    // 안내를 봤다(guide) · 첫 손맛 연습을 마쳤다(tutorial). 한 번 true가 되면 그대로.
    const r = p.reel ||= {};
    if (body.tutorial) r.tut = true; else r.guide = true;
    return { reel: reelView(p) };
  }
  // V13.154 낚싯대 강화(진주로 1~5단계).
  if (path === '/reel/rod' && method === 'POST') {
    requireRole(p, 'student');
    const res = reelRodUp(p, body.from ?? null);
    return { ...res, reel: reelView(p) };
  }
  if (path === '/reel/exchange' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), item = str(body.item, 20);
    if (item === 'coins') { const res = reelCoins(p, body.amount, now); return { ...res, reel: reelView(p, now), points_balance: coinBalance(state, p) }; }
    if (item === 'sea_pet') {
      if (openBattleFor(state, p.id, now)) fail('대결이 끝난 뒤에 바꿀 수 있어요.', 409);
      const res = reelSeaPet(p, str(body.key, 20), now);
      return { ...res, profile: publicProfile(p), stats: stats(state, p), reel: reelView(p, now) };
    }
    // V13.163 첫 펫이 없는 학생이 알을 바꾸면 500이 났다(사냥 교환소와 같이 먼저 막는다).
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const epic = item === 'epic_egg';
    const missing = (epic ? EPIC_PET_KEYS : STANDARD_PET_KEYS).filter(key => !p.pets.some(x => x.key === key));
    if (!missing.length) fail(epic ? '영웅 펫을 모두 모았어요!' : '모든 펫을 모았어요!', 409);
    if (openBattleFor(state, p.id, now)) fail('대결이 끝난 뒤에 알을 바꿀 수 있어요.', 409);
    const spend = reelSpend(p, item, now);
    spend();
    return { ...hatchEgg(state, p, { epic, season: null, missing, price: 0 }), reel: reelView(p, now) };
  }
  // V13.180 10초 맞추기(놀이터, server/timing.mjs): ping(쓰기 없음) → 시작(판을 쓰고 서버 시각) → 끝(서버가 시간을 확인하고 보상) · 순위.
  if (path === '/timing/ping' && method === 'POST') {
    requireRole(p, 'student');
    return timingPing(Date.now());
  }
  if (path === '/timing/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const now = Date.now();
    // 화면이 만든 판 번호(다시 보내도 판을 한 번만 쓴다).
    const playId = /^[a-z0-9-]{8,40}$/i.test(String(body.id || '')) ? String(body.id) : null;
    if (!playId) fail('판 번호를 확인해 주세요.');
    // V13.192 오늘의 챌린지: 목표 · 숫자 보임은 서버 설정(화면이 보낸 target은 쓰지 않는다).
    const daily = body.mode === 'daily';
    const res = timingStart(p, { id: playId, target: Number(body.target ?? TIMING.TARGET), mode: daily ? 'daily' : 'normal', daily: daily ? dailyConfig(state, now) : null, echo: body.echo ?? null, now });
    return { ...res, timing: timingView(p, now, dailyConfig(state, now)) };
  }
  if (path === '/timing/finish' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    keepTimingLastWeek(p, rankingWeek(Number(p.timing?.live?.at) || now).start); // V13.265 시작한 날의 주로. V13.191 주간 초시계왕: 지난주 기록(wk)을 새 주 판 전에 pw로 옮긴다
    const res = timingFinish(p, { id: str(body.id, 40), result: str(body.result, 10) || 'press', ms: body.ms, pet: activePetKey(state, p.id), now });
    if (!res.again) logActivity(p, 'timing', timingLine(res), now);
    return { ...res, timing: timingView(p, now, dailyConfig(state, now)), ...(res.coins || res.xp ? { points_balance: coinBalance(state, p), stats: stats(state, p) } : {}) };
  }
  if (path === '/timing/board' && method === 'GET') {
    requireRole(p, 'student');
    return timingBoard(state.profiles, p, { kind: str(body.kind, 10), now: Date.now(), ranked: isRankedStudent, hidden: isPrivate });
  }
  if (path === '/timing/daily-board' && method === 'GET') {
    requireRole(p, 'student');
    const now = Date.now();
    return timingDailyBoard(state.profiles, p, { now, ranked: isRankedStudent, hidden: isPrivate, target: dailyConfig(state, now).target, yesterdayTarget: dailyConfig(state, now - 86400000).target });
  }
  // V13.192 오늘의 챌린지 선생님 설정(오늘부터 13일 뒤까지, 안 정한 날은 자동).
  if (path === '/teacher/timing-daily' && method === 'GET') {
    requireRole(p, 'teacher');
    return dailyTeacherView(state, Date.now());
  }
  if (path === '/teacher/timing-daily' && method === 'POST') {
    requireRole(p, 'teacher');
    return setDaily(state, { day: str(body.day, 10), target_ms: body.target_ms, show_ms: body.show_ms, msg: str(body.msg ?? '', 60), clear: body.clear === true }, { now: Date.now(), by: p.id });
  }
  // V13.162 펫 사냥(놀이터): 지도 · 만나기 · 던지기(server/hunt.mjs). 지도는 열 때 서버가 만든다(몇 시간마다 바뀜).
  if (path === '/hunt/home' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const now = Date.now();
    huntMap(p, now);
    return { hunt: huntView(p, now) };
  }
  if (path === '/hunt/meet' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const now = Date.now(), res = huntMeet(p, str(body.spot, 40), now);
    return { ...res, hunt: huntView(p, now) };
  }
  if (path === '/hunt/throw' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    // 화면이 만든 던지기 번호(다시 보내도 한 번만).
    const throwId = /^[a-z0-9-]{8,40}$/i.test(String(body.id || '')) ? String(body.id) : null;
    if (!throwId) fail('던지기 번호를 확인해 주세요.');
    // V13.167 열매는 서버가 준 열매 표(berry_ticket)로만(화면이 보낸 berry 이름은 믿지 않는다).
    const res = huntThrow(p, { id: throwId, spot: str(body.spot, 40), ball: str(body.ball, 10), quality: body.quality ? str(body.quality, 12) : null, ticket: body.berry_ticket ? str(body.berry_ticket, 40) : null, pet: activePetKey(state, p.id), now });
    if (res.new_pet) grantLegendEgg(p);
    if (!res.again && (res.caught || res.fled)) logActivity(p, 'hunt', `몬스터 사냥 ${(res.kind === 'pet' ? CHARACTERS[res.key]?.ko : HUNT_MONSTERS[res.key]?.ko) || '몬스터'} ${res.caught ? '잡음' : '도망'}`, now);
    return { ...res, hunt: huntView(p, now), ...(res.new_pet ? { profile: publicProfile(p), stats: stats(state, p) } : {}) };
  }
  // V13.241 펫 대행진(server/runner.mjs): 판 시작 · 끝 두 번만 쓴다. 지도 · 반 순위는 GET(반 순위는 1분 캐시).
  if (path === '/runner/home' && method === 'GET') {
    requireRole(p, 'student');
    return { runner: runnerView(p, Date.now(), runnerCtx(state, p)) };
  }
  if (path === '/runner/start' && method === 'POST') {
    requireRole(p, 'student');
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const now = Date.now(), res = runnerStart(p, { id: str(body.id, 40), stage: body.stage, rules: body.rules, mode: body.mode === 'daily' ? 'daily' : 'stage', group: runnerGroupOf(state)(p), now });
    return { ...res, runner: runnerView(p, now, runnerCtx(state, p)) };
  }
  // v13.242 정령 강화(기존 코인): 그 학생 프로필만 고친다
  if (path === '/runner/upgrade' && method === 'POST') {
    requireRole(p, 'student');
    const res = runnerUpgrade(p, str(body.key, 4), coinBalance(state, p));
    return { ...res, runner: runnerView(p, Date.now()), points_balance: coinBalance(state, p) };
  }
  if (path === '/runner/finish' && method === 'POST') {
    requireRole(p, 'student');
    // 반 보스 피해: 묶음 숫자 하나에 더하기만(O(1)). 같은 판을 다시 보내면 영수증 그대로(두 번 더하지 않음).
    const now = Date.now(), res = runnerFinish(p, { id: str(body.id, 40), input: body.input, now, raid: { bucket: (state.runnerRaid ||= {}), group: runnerGroupOf(state)(p) } });
    if (!res.again && res.valid) logActivity(p, 'runner', runnerLine(res), now);
    return { ...res, runner: runnerView(p, now, runnerCtx(state, p)), ...(res.coins || res.box ? { points_balance: coinBalance(state, p) } : {}) };
  }
  // V13.243 오늘의 도전 순위 · 반 보스 화면은 GET(묶음 학생을 훑는 계산은 1분 캐시). 보상 받기만 POST(그 학생 것만, 한 번).
  if (path === '/runner/daily' && method === 'GET') {
    requireRole(p, 'student');
    return runnerDaily(state.profiles, p, { group: runnerGroupOf(state), ranked: x => isRankedStudent(x) || x.id === p.id, hidden: isPrivate, now: Date.now() });
  }
  if (path === '/runner/raid' && method === 'GET') {
    requireRole(p, 'student');
    return runnerRaid(state.profiles, p, { group: runnerGroupOf(state), ranked: x => isRankedStudent(x) || x.id === p.id, hidden: isPrivate, bucket: state.runnerRaid || {}, now: Date.now() });
  }
  if (path === '/runner/raid/claim' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), res = runnerRaidClaim(p, { bucket: state.runnerRaid || {}, group: runnerGroupOf(state)(p), now });
    logActivity(p, 'runner', `펫 대행진 반 보스 보상 ${res.coins}코인`, now);
    return { ...res, runner: runnerView(p, now, runnerCtx(state, p)), points_balance: coinBalance(state, p) };
  }
  if (path === '/runner/board' && method === 'GET') {
    requireRole(p, 'student');
    return runnerBoard(state.profiles, p, { group: runnerGroupOf(state), ranked: x => isRankedStudent(x) || x.id === p.id, hidden: isPrivate, now: Date.now() });
  }
  // V13.180 인형뽑기(놀이터): 집게권 넣기 · 집게(server/claw.mjs). 판 배치 · 잡힘은 서버가 정한다.
  if (path === '/claw/home' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    if (body.guide) clawGuideSeen(p);
    return { claw: clawView(p, now), news: clawNewsFor(state, p, schoolForProfile(state, p), now) };
  }
  if (path === '/claw/start' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), res = clawStart(p, { id: str(body.id, 40), now });
    if (res.stale?.drops) logActivity(p, 'claw', clawActivityText(res.stale), now);
    return { ...res, claw: clawView(p, now) };
  }
  if (path === '/claw/drop' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const res = clawDrop(p, { id: str(body.id, 40), round: str(body.round, 40), n: Number(body.n), x: Number(body.x), y: Number(body.y), now });
    if (!res.again && res.summary) logActivity(p, 'claw', clawActivityText(res.summary), now);
    const view = clawView(p, now), school = schoolForProfile(state, p);
    // V13.191 반 소식(server/claw-news.mjs): 황금 · 대박 · 도감 완성 · 도감 N번째. 같은 집게를 다시 보내면(again) 남기지 않는다.
    const posted = res.again ? null : postClawNews(state, p, school, res, { kinds: view.kinds, now, id: randomUUID() });
    return { ...res, claw: view, ...(res.coins ? { points_balance: coinBalance(state, p) } : {}), ...(posted ? { news: clawNewsFor(state, p, school, now), news_mine: true } : {}) };
  }
  // V13.167 열매 문제: 서버가 내 학교 · 학년 범위(놀이터에서 고른 게임 단어)에서 내고, 서버가 채점해 열매 표를 준다.
  if (path === '/hunt/berry' && method === 'POST') {
    requireRole(p, 'student');
    const ctx = monsterContext(state, p);
    if (!ctx.school) fail('학생 학교 설정을 확인해주세요.', 409);
    const asked = Array.isArray(body.range_codes) ? [...new Set(body.range_codes.map(String))].slice(0, 60) : [];
    if (!asked.length) fail('놀이터에서 게임 단어를 골라 주세요.');
    return huntBerryQuiz(p, { spot: str(body.spot, 40), berry: str(body.berry, 10), words: scopedWords(state, ctx.school.id, asked, p.class_name), now: Date.now() });
  }
  if (path === '/hunt/berry/answer' && method === 'POST') {
    requireRole(p, 'student');
    return huntBerryAnswer(p, { id: str(body.id, 40), choice: str(body.choice, 200) });
  }
  // 가방 몬스터 팔기(별조각) · 교환소(코인 · 랜덤 알 · 영웅 알). 알은 알 상점과 같은 hatchEgg로 깬다.
  if (path === '/hunt/sell' && method === 'POST') {
    requireRole(p, 'student');
    const res = huntSell(p, { key: body.key ? str(body.key, 20) : null, n: body.n ?? null });
    return { ...res, hunt: huntView(p) };
  }
  if (path === '/hunt/exchange' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now(), item = str(body.item, 20);
    if (item === 'coins') { const res = huntCoins(p, body.amount, now); return { ...res, hunt: huntView(p, now), points_balance: coinBalance(state, p) }; }
    // V13.163 첫 펫이 없는 학생이 알을 바꾸면 500이 났다(펫 집 · 만나기처럼 먼저 막는다).
    if (!p.pets?.length) fail('먼저 첫 펫을 골라주세요.', 409);
    const epic = item === 'epic_egg';
    const missing = (epic ? EPIC_PET_KEYS : STANDARD_PET_KEYS).filter(key => !p.pets.some(x => x.key === key));
    if (!missing.length) fail(epic ? '영웅 펫을 모두 모았어요!' : '모든 펫을 모았어요!', 409);
    if (openBattleFor(state, p.id, now)) fail('대결이 끝난 뒤에 알을 바꿀 수 있어요.', 409);
    const spend = huntSpend(p, item, now);
    spend();
    return { ...hatchEgg(state, p, { epic, season: null, missing, price: 0 }), hunt: huntView(p, now) };
  }
  if (path === '/hunt/guide' && method === 'POST') {
    requireRole(p, 'student');
    (p.hunt ||= {}).guide = true;
    return { hunt: huntView(p) };
  }
  if (path === '/profile/pet-name' && method === 'POST') {
    requireRole(p, 'student');
    const pet = p.pets?.find(x => x.key === p.avatar_key);
    if (!pet) fail('먼저 펫을 골라주세요.', 409);
    const { name, error } = cleanPetName(body.pet_name);
    if (error) fail(error);
    if (name) pet.name = name; else delete pet.name;
    return publicProfile(p);
  }
  // V13.128 던전 방. `_dungeon`은 Cloudflare 래퍼가 던전 방(cloudflare/dungeon-room.mjs)에 넘기고 응답에서 지운다.
  if (path === '/dungeon/home' && method === 'GET') {
    requireRole(p, 'student');
    const now = Date.now(), cleared = dungeonCleared(p), open = openCuts(cleared);
    const d = openDungeonFor(state, p.id, now);
    // V13.168 로비에서 나가 판에 없던 방은 최근 던전에 넣지 않는다(결과의 파티원에 내가 있는 판만).
    const recent = (state.dungeons || []).filter(x => x.status === 'finished' && (x.members || []).includes(p.id) && (x.result?.players || []).some(y => y.id === p.id)).sort((a, b) => b.finished_at - a.finished_at).slice(0, 5)
      .map(x => ({ id: x.id, cut: x.result.cut, cut_name: CUTS[x.result.cut]?.name || '', cleared: x.result.cleared, reached: x.result.reached, time_ms: x.result.time_ms, size: x.result.size, finished_at: x.finished_at }));
    // V13.143 오늘 남은 보상 판(반복 · 위로 · 만점 한 판이 같이 쓴다)과 처음 클리어 코인.
    const plays = p.dungeon?.day === dayKey(now) ? Number(p.dungeon.plays || 0) : 0;
    const reward = { daily: DUNGEON_COINS.daily, plays_left: Math.max(0, DUNGEON_COINS.daily - plays), first: DUNGEON_COINS.first, again_max: DUNGEON_COINS.again_max, max_floor: Number(p.dungeon?.max_floor || 0), clears: Number(p.dungeon?.clears || 0), coins: Number(p.dungeon?.coins || 0) };
    return { cuts: CUT_KEYS.map(key => ({ key, name: CUTS[key].name, open: open.includes(key), cleared: cleared.includes(key) })), room: d ? dungeonRoomView(state, d, p) : null, invites: dungeonInvitesFor(state, p, now), recent, pool_min: DUNGEON.POOL_MIN, reward };
  }
  // V13.143 기록 보드(내 학년 · 등급컷 4 × 인원 2, 주간 · 역대 상위 10팀, 내 파티 최고 기록)와 방금 끝난 판의 보상.
  if (path === '/dungeon/boards' && method === 'GET') {
    requireRole(p, 'student');
    return dungeonBoardsView(state, p, gradeOf(p.class_name), Date.now());
  }
  if (path === '/dungeon/last' && method === 'GET') {
    requireRole(p, 'student');
    return dungeonLastView(state, p, str(body.id, 64));
  }
  if (path === '/dungeon/rooms' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyDungeons(state, now);
    checkDungeonEntry(state, p, now);
    if ((state.dungeons || []).filter(d => d.host_id === p.id && now - (d.created_at || 0) < 600000).length >= DUNGEON_ROOMS_PER_10_MIN) fail('방을 너무 자주 만들었어요. 잠시 뒤에 다시 해 주세요.', 429);
    const cut = str(body.cut, 8) || 'c3';
    if (!CUTS[cut]) fail('등급컷을 골라주세요.');
    if (!openCuts(dungeonCleared(p)).includes(cut)) fail('아직 열리지 않은 등급컷이에요. 앞 단계를 먼저 깨요.', 409);
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    const { player, ranges } = dungeonPlayer(state, p, body.range_codes);
    state.dungeons ||= [];
    const openCodes = new Set(state.dungeons.filter(d => dungeonIsOpen(d, now)).map(d => d.code));
    let code;
    do code = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000)); while (openCodes.has(code));
    const d = { id: randomUUID(), code, status: 'open', school_id: school.id, division: school.division, grade: gradeOf(p.class_name), cut, host_id: p.id, members: [p.id], left: [], invites: [], pushed: {}, bots: 0, tickets: { [p.id]: dungeonTicket() }, range_codes: ranges, created_at: now };
    state.dungeons.push(d);
    return { room: dungeonRoomView(state, d, p), _dungeon: { action: 'init', id: d.id, cut, grade: d.grade, host: player, ticket: d.tickets[p.id], seed: randomBytes(4).readUInt32BE(0), lobby_until: now + DUNGEON_LOBBY_MS } };
  }
  if (path === '/dungeon/preview' && method === 'GET') {
    requireRole(p, 'student');
    const d = findJoinableDungeon(state, p, str(body.code, 12).replace(/\D/g, ''), Date.now());
    return { room: dungeonRoomView(state, d, p), cut_open: openCuts(dungeonCleared(p)).includes(d.cut) };
  }
  if (path === '/dungeon/join' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyDungeons(state, now);
    const d = findJoinableDungeon(state, p, str(body.code, 12).replace(/\D/g, ''), now);
    if (dungeonMembers(d).includes(p.id)) return { room: dungeonRoomView(state, d, p) };
    checkDungeonEntry(state, p, now);
    if (dungeonMembers(d).length + Number(d.bots || 0) >= DUNGEON.MAX_PLAYERS) fail('파티가 가득 찼어요. 다른 방에 들어가 주세요.', 409);
    if (!openCuts(dungeonCleared(p)).includes(d.cut)) fail(`${CUTS[d.cut].name}이 아직 열리지 않았어요. 앞 단계를 먼저 깨요.`, 409);
    const { player } = dungeonPlayer(state, p, body.range_codes);
    const rejoin = (d.left || []).includes(p.id);
    d.left = (d.left || []).filter(id => id !== p.id);
    if (!d.members.includes(p.id)) d.members.push(p.id);
    d.invites = (d.invites || []).filter(id => id !== p.id);
    d.tickets ||= {};
    d.tickets[p.id] = dungeonTicket();
    return { room: dungeonRoomView(state, d, p), _dungeon: { action: 'join', id: d.id, player, ticket: d.tickets[p.id], ...(rejoin ? { rejoin: true } : {}) } };
  }
  if (path === '/dungeon/friends' && method === 'GET') {
    requireRole(p, 'student');
    return { friends: dungeonFriends(state, p, Date.now()) };
  }
  if (path === '/dungeon/invite' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const d = openDungeonFor(state, p.id, now);
    if (!d || d.host_id !== p.id) fail('방장만 친구를 부를 수 있어요.', 409);
    if (now - d.created_at >= DUNGEON_LOBBY_MS) fail('방이 닫혔어요. 새 방을 만들어 주세요.', 409);
    if (dungeonMembers(d).length + Number(d.bots || 0) >= DUNGEON.MAX_PLAYERS) fail('파티가 가득 찼어요.', 409);
    const friend = dungeonFriends(state, p, now).find(x => x.id === str(body.friend_id, 64));
    if (!friend) fail('같은 학년 친구만 부를 수 있어요.', 404);
    if (friend.busy) fail(`${friend.name}이(가) 지금 다른 던전에 있어요.`, 409);
    d.invites = [...new Set([...(d.invites || []), friend.id])];
    d.pushed ||= {};
    const pushedLately = now - Number(d.pushed[friend.id] || 0) < DUNGEON_INVITE_PUSH_GAP_MS;
    if (!pushedLately) d.pushed[friend.id] = now;
    const school = schoolForProfile(state, p);
    return { ok: true, friend: friend.name, _push: pushedLately ? [] : [{ to: [friend.id], title: `🗝️ ${school?.name || ''} ${p.display_name}의 던전 초대!`.replace('  ', ' '), body: `기말고사 지옥 · ${CUTS[d.cut].name}에 같이 가요. 초대 코드 ${d.code}`, url: '/?go=dungeon', tag: 'dungeon-invite', urgent: true }] };
  }
  if (path === '/dungeon/invite/decline' && method === 'POST') {
    requireRole(p, 'student');
    const d = (state.dungeons || []).find(x => x.id === str(body.id, 64) && (x.invites || []).includes(p.id));
    if (!d) return { ok: true };
    d.invites = d.invites.filter(id => id !== p.id);
    return { ok: true };
  }
  if (path === '/dungeon/bot' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    const d = openDungeonFor(state, p.id, now);
    if (!d || d.host_id !== p.id) fail('방장만 봇 동료를 부를 수 있어요.', 409);
    if (dungeonMembers(d).length + Number(d.bots || 0) >= DUNGEON.MAX_PLAYERS) fail('파티가 가득 찼어요.', 409);
    if (Number(d.bots || 0) >= DUNGEON_BOT_LIMIT) fail(`봇 동료는 ${DUNGEON_BOT_LIMIT}명까지예요.`, 409);
    // 봇 동료는 방장의 범위 단어를 푼다. 봇이 낀 파티는 기록에서 빠진다(엔진 result.record).
    const built = dungeonQuestionsFor(state, p, d.range_codes || []);
    d.bots = Number(d.bots || 0) + 1;
    return { room: dungeonRoomView(state, d, p), _dungeon: { action: 'bot', id: d.id, player: { id: `bot-${d.bots}`, name: `봇 동료 ${d.bots}`, grade: d.grade, pet: { key: 'robot', form: 2, name: 'AI 로보' }, questions: built.questions, bot: true } } };
  }
  if (path === '/dungeon/leave' && method === 'POST') {
    requireRole(p, 'student');
    const d = openDungeonFor(state, p.id, Date.now());
    if (!d) return { ok: true };
    // 로비에서 나가면 자리가 빈다. 판이 시작된 뒤에는 방이 끊김으로 처리한다(90초 뒤 포기, 보상 제외).
    // 방장이 로비에서 나가면 방이 닫히고, 방이 그 사실을 한 번 보고한다.
    d.left = [...new Set([...(d.left || []), p.id])];
    return { ok: true, _dungeon: { action: 'leave', id: d.id, pid: p.id } };
  }
  // Yacha battle rooms. `_battle` in a response is consumed by the Cloudflare wrapper,
  // which forwards it to the battle room and strips it before replying.
  if (path === '/battle/rooms' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyBattles(state, now);
    const stake = Number(body.stake);
    if (!BATTLE_STAKES.includes(stake)) fail('판돈을 선택해주세요.');
    checkBattleEntry(state, p, stake, now);
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    return openBattleRoom(state, p, school, stake, cleanRanges(body.range_codes), now, { mode: body.mode, range_mode: body.range_mode });
  }
  // Rematch: either player may ask within two minutes of the end; the room is only for the
  // other player, who accepts it on the result screen (stake shown again before joining).
  if (path === '/battle/rematch' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyBattles(state, now);
    const previous = (state.battles || []).find(b => b.id === str(body.battle_id, 64) && b.status === 'finished' && (b.host_id === p.id || b.guest_id === p.id));
    if (!previous) fail('설욕전을 신청할 대결을 찾지 못했어요.', 404);
    // V13.168: 대회 경기는 판돈이 없어 설욕전을 하면 판돈 0인 일반 대결이 생겼다(화면에도 버튼이 없다).
    if (previous.tournament_id) fail('대회 경기는 설욕전을 할 수 없어요. 대진표에서 다음 경기를 확인해 주세요.', 409);
    if (now - previous.finished_at > BATTLE_REMATCH_WINDOW_MS || !previous.range_codes?.length) fail('설욕전은 대결이 끝나고 2분 안에만 신청할 수 있어요.', 409);
    const opponentId = previous.host_id === p.id ? previous.guest_id : previous.host_id;
    const existing = (state.battles || []).find(b => b.rematch_of === previous.id && battleIsOpen(b, now));
    if (existing?.host_id === p.id) return { id: existing.id, code: existing.code, stake: existing.stake, status: existing.status, ticket: existing.tickets[p.id], expires_at: existing.created_at + BATTLE_WAIT_MS, rematch: true };
    if (existing) fail('상대가 먼저 설욕전을 신청했어요. 아래에서 수락해 주세요.', 409);
    checkBattleEntry(state, p, previous.stake, now);
    const school = schoolForProfile(state, p), opponent = state.profiles.find(x => x.id === opponentId);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    // V13.125: the same rule as a new challenge (another school while the switch is on).
    if (!opponent || !battleMatchable(state, p, opponent)) fail(`설욕전은 ${battleWhoText(state)}와만 할 수 있어요.`, 409);
    const cross = schoolForProfile(state, opponent)?.id !== school.id;
    // Each player keeps the range they played with (a match before V13.94 had one range).
    const hostRanges = previous.range_codes, guestRanges = previous.guest_range_codes || previous.range_codes;
    const [mine, theirs] = previous.host_id === p.id ? [hostRanges, guestRanges] : [guestRanges, hostRanges];
    return { ...openBattleRoom(state, p, school, previous.stake, mine, now, { invite_id: opponentId, rematch_of: previous.id, mode: previous.mode, range_mode: cross ? 'each' : previous.range_mode || 'same', guest_range_codes: theirs }), rematch: true };
  }
  if (path === '/battle/rematch-offer' && method === 'GET') {
    requireRole(p, 'student');
    const now = Date.now();
    const offer = (state.battles || []).find(b => b.rematch_of === str(body.battle_id, 64) && b.invite_id === p.id && b.status === 'waiting' && battleIsOpen(b, now));
    return { offer: offer ? { code: offer.code, stake: offer.stake, host: state.profiles.find(x => x.id === offer.host_id)?.display_name || '' } : null };
  }
  if (path === '/battle/rematch/decline' && method === 'POST') {
    requireRole(p, 'student');
    const offer = (state.battles || []).find(b => b.rematch_of === str(body.battle_id, 64) && b.invite_id === p.id && b.status === 'waiting');
    if (!offer) return { ok: true };
    Object.assign(offer, { status: 'cancelled', reason: 'declined', finished_at: Date.now() });
    return { ok: true, _battle: { action: 'cancel', id: offer.id, reason: 'declined' } };
  }
  if (path === '/battle/friends' && method === 'GET') {
    requireRole(p, 'student');
    return { friends: battleFriends(state, p, Date.now()) };
  }
  if (path === '/battle/challenge' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyBattles(state, now);
    const stake = Number(body.stake);
    if (!BATTLE_STAKES.includes(stake)) fail('판돈을 선택해주세요.');
    checkBattleEntry(state, p, stake, now);
    const friend = battleFriends(state, p, now).find(x => x.id === str(body.friend_id, 64));
    if (!friend) fail(`${battleWhoText(state)}에게만 도전장을 보낼 수 있어요.`, 404);
    if (friend.busy) fail(`${friend.name}이(가) 지금 다른 대결 중이에요. 조금 뒤에 다시 보내요.`, 409);
    // The friend sees one challenge at a time, so a second one would wait unseen.
    if (friend.invited) fail(`${friend.name}이(가) 다른 도전장을 먼저 받았어요. 조금 뒤에 다시 보내요.`, 409);
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    const rangeCodes = cleanRanges(body.range_codes);
    // One phone alert per friend every few minutes, however often a challenge is re-sent.
    const pushedLately = (state.battles || []).some(b => b.challenge && !b.tournament_id && b.host_id === p.id && b.invite_id === friend.id && now - (b.created_at || 0) < CHALLENGE_PUSH_GAP_MS);
    // V13.125: a friend of another school always plays the words of their own school's range.
    const cross = schoolForProfile(state, state.profiles.find(x => x.id === friend.id))?.id !== school.id;
    return { ...openBattleRoom(state, p, school, stake, rangeCodes, now, { invite_id: friend.id, challenge: true, mode: body.mode, range_mode: cross ? 'each' : body.range_mode }), challenge: true, friend: friend.name, friend_school: friend.school,
      _push: pushedLately ? [] : [{ to: [friend.id], title: `⚔️ ${school.name} ${p.display_name}의 도전장!`, body: `야차전 도전장이 왔어요${stake ? ` · 판돈 ${stake}코인` : ''}. 몇 분 안에 받아 주세요!`, url: '/?go=challenge', tag: 'challenge', urgent: true }] };
  }
  if (path === '/battle/invite' && method === 'GET') {
    requireRole(p, 'student');
    // V13.230 펫 아레나 친구 대전 초대도 같은 20초 확인에 싣는다(새 자동 새로고침 없음).
    return { invite: battleInviteFor(state, p, Date.now()), arena_invite: arenaInviteFor(state, p, schoolForProfile(state, p), Date.now()) };
  }
  if (path === '/battle/invite/decline' && method === 'POST') {
    requireRole(p, 'student');
    const invite = (state.battles || []).find(b => b.id === str(body.id, 64) && b.challenge && b.invite_id === p.id && b.status === 'waiting');
    if (!invite) return { ok: true };
    Object.assign(invite, { status: 'cancelled', reason: 'declined', finished_at: Date.now() });
    return { ok: true, _battle: { action: 'cancel', id: invite.id, reason: 'declined' } };
  }
  // Shows the stake and the host before a student commits to joining.
  if (path === '/battle/preview' && method === 'GET') {
    requireRole(p, 'student');
    const battle = findJoinableBattle(state, p, str(body.code, 12).replace(/\D/g, ''), Date.now());
    if (battle.host_id === p.id) fail('내가 만든 방이에요. 친구에게 코드를 알려주세요.', 409);
    return { code: battle.code, stake: battle.stake, mode: battleMode(battle.mode), ...battleRoomSchools(state, battle, p), host_ranges: battle.range_codes || [], host: state.profiles.find(x => x.id === battle.host_id)?.display_name || '', expires_at: battle.created_at + BATTLE_WAIT_MS };
  }
  if (path === '/battle/join' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyBattles(state, now);
    const battle = findJoinableBattle(state, p, str(body.code, 12).replace(/\D/g, ''), now);
    if (battle.host_id === p.id) fail('내가 만든 방이에요. 친구에게 코드를 알려주세요.', 409);
    if (body.stake !== undefined && Number(body.stake) !== battle.stake) fail('방의 판돈이 바뀌었어요. 다시 확인해주세요.', 409);
    checkBattleEntry(state, p, battle.stake, now);
    const host = state.profiles.find(x => x.id === battle.host_id);
    if (!host) fail('대결 방을 찾지 못했어요.', 404);
    // The host's coins are only held once the match starts: coins spent while waiting
    // (코인 뽑기) must not leave a stake the host can no longer pay.
    if (battle.stake > 0 && coinBalance(state, host) < battle.stake) fail('방을 만든 친구의 코인이 판돈보다 적어졌어요. 다른 방에 들어가 주세요.', 409);
    // V13.94 각자 내 범위: the guest brings the range they study (or, for a rematch, the one they
    // played with). A different range gives each player words of their own on every turn; the
    // same range (or none, from an old screen) plays the host's words as before.
    // V13.125: each player's words come from their own school (the host's from the host's school).
    // Range codes mean different 과 at each school, so a match of two schools is always 각자 내
    // 범위, even when the host asked for 'same' or the two codes happen to match.
    const guestSchool = schoolForProfile(state, p), hostSchool = schoolForProfile(state, host);
    if (!guestSchool || !hostSchool) fail('학생 학교 설정을 확인해주세요.', 409);
    const crossSchool = guestSchool.id !== hostSchool.id;
    const hostRanges = battle.range_codes || [];
    let guestRanges = hostRanges, own = null;
    let asked = Array.isArray(body.range_codes) ? cleanRanges(body.range_codes) : battle.guest_range_codes || [];
    // V13.253 방 범위가 모두 공용 단어장(능률VOCA 어원편) 범위면 학교가 달라도 같은 범위다: 내 범위를 안 골랐으면 방 범위로 겨룬다.
    if (crossSchool && !asked.length && hostRanges.length && hostRanges.every(code => isSharedCode(code) && sharedRangeWords(code, guestSchool, p.class_name)?.length)) asked = [...hostRanges];
    if (crossSchool && !asked.length) fail('다른 학교 친구와는 각자 내 범위로 겨뤄요. 야차전에서 내 단어 범위를 골라 주세요.', 409);
    const rangeMode = crossSchool ? 'each' : rangeModeOf(battle.range_mode);
    if (rangeMode === 'each' && asked.length && (crossSchool || !sameRanges(asked, hostRanges))) {
      const guestWords = scopedWords(state, guestSchool.id, asked, p.class_name);
      if (guestWords.length < 8) fail('내 단어 범위에 단어가 8개 이상 있어야 해요. 야차전에서 범위를 더 골라 주세요.', 409);
      const [forHost, forGuest] = pairedBattleQuestions(scopedWords(state, hostSchool.id, hostRanges, host.class_name), guestWords, battleMode(battle.mode), BATTLE_QUESTIONS);
      if (forGuest.length < 8) fail('뜻이 서로 다른 단어가 부족해요. 야차전에서 범위를 더 골라 주세요.', 409);
      own = { [host.id]: forHost, [p.id]: forGuest };
      guestRanges = asked;
    }
    Object.assign(battle, { guest_id: p.id, status: 'active', joined_at: now, guest_range_codes: guestRanges, ...(crossSchool ? { range_mode: 'each', guest_school_id: guestSchool.id } : {}) });
    battle.tickets[p.id] = battleTicket();
    return { id: battle.id, stake: battle.stake, status: 'active', ticket: battle.tickets[p.id], opponent: host.display_name, opponent_school: hostSchool.name, range_mode: rangeMode, own_words: !!own,
      _battle: { action: 'join', id: battle.id, guest: battlePlayer(state, p, guestRanges), tickets: battle.tickets, ...(own ? { own } : {}) } };
  }
  if (path.startsWith('/battle/rooms/') && path.endsWith('/cancel') && method === 'POST') {
    requireRole(p, 'student');
    const battle = (state.battles || []).find(b => b.id === path.split('/')[3] && b.host_id === p.id && b.status === 'waiting');
    if (!battle) fail('취소할 대결 방이 없어요.', 404);
    battle.status = 'cancelled'; battle.finished_at = Date.now();
    return { ok: true, _battle: { action: 'cancel', id: battle.id } };
  }
  if (path === '/battle/current' && method === 'GET') {
    requireRole(p, 'student');
    const battle = openBattleFor(state, p.id, Date.now());
    if (!battle) return { battle: null };
    const opponentId = battle.host_id === p.id ? battle.guest_id : battle.host_id;
    return { battle: { id: battle.id, code: battle.code, status: battle.status, stake: battle.stake, mode: battleMode(battle.mode), host: battle.host_id === p.id, rematch: !!battle.rematch_of, challenge: !!battle.challenge, tournament: battle.tournament_id ? battle.label || '대회' : undefined, friend: battle.challenge ? state.profiles.find(x => x.id === battle.invite_id)?.display_name || '' : undefined, ticket: battle.tickets[p.id], opponent: state.profiles.find(x => x.id === opponentId)?.display_name || null, expires_at: battle.status === 'waiting' ? battle.created_at + BATTLE_WAIT_MS : null } };
  }
  if (path === '/battle/history' && method === 'GET') {
    requireRole(p, 'student');
    const rows = (state.battles || []).filter(b => b.status === 'finished' && (b.host_id === p.id || b.guest_id === p.id)).sort((a, b) => b.finished_at - a.finished_at).slice(0, 20);
    const ctx = createCompetition(state);
    return { record: battleRecord(state, p.id), league: leagueView(ctx, p), points_balance: pointsAndPets(state, p, xpSessions(state, p.id, p)).points_balance, stakes: BATTLE_STAKES, daily_loss_cap: BATTLE_DAILY_LOSS_CAP, lost_today: battleLossToday(state, p.id, Date.now()), battles: rows.map(b => {
      const opponentId = b.host_id === p.id ? b.guest_id : b.host_id;
      return { id: b.id, finished_at: b.finished_at, stake: b.stake, mode: battleMode(b.mode), outcome: b.winner === p.id ? 'win' : b.loser === p.id ? 'lose' : 'draw', reason: b.reason, tournament: b.tournament_id ? b.label || '대회' : undefined, hp: Number.isFinite(Number(b.hp?.[p.id])) ? Number(b.hp[p.id]) : undefined, opponent: state.profiles.find(x => x.id === opponentId)?.display_name || '' };
    }) };
  }
  // V13.66 weekly yacha league (this week) or the all-time record of the student's school + grade.
  if (path === '/battle/league' && method === 'GET') {
    requireRole(p, 'student');
    const period = body.period === 'all' ? 'all' : 'week';
    const ctx = createCompetition(state);
    return { period, week: { label: ctx.week.label, range: ctx.week.range, end: ctx.week.end }, rows: leagueStandings(ctx, p, period), me: leagueView(ctx, p) };
  }
  // V13.66 academy tournaments (학원 대회): the teacher opens a bracket for one grade.
  // V13.198 학교별 단어 대회 만들기 창: 맡은 학교(지금 부)마다 그 학년 학생과 단어 범위(범위 · 단어 수 · 기말/중간).
  if (path === '/teacher/tournament-pool' && method === 'GET') {
    requireRole(p, 'teacher');
    const grade = gradeOf(str(body.grade, 10));
    const busy = new Set((state.tournaments || []).filter(t => t.status === 'active').flatMap(t => t.players));
    return { grade, schools: teacherSchools(state, p).map(school => {
      const counts = new Map(), periods = new Map();
      for (const book of booksForSchoolGrade(state, school, grade)) {
        const period = book.exam_period === 'final' ? 'final' : 'midterm';
        for (const w of book.words || []) { const code = String(w.range_code); counts.set(code, (counts.get(code) || 0) + 1); if (!periods.has(code) || period === 'final') periods.set(code, period); }
      }
      const students = state.profiles.filter(x => isRankedStudent(x) && schoolForProfile(state, x)?.id === school.id && gradeOf(x.class_name) === grade)
        .map(x => ({ id: x.id, name: x.display_name, class_name: x.class_name, pet: !!x.pets?.length, busy: busy.has(x.id) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
      return { id: school.id, name: school.name, students, ranges: [...counts].map(([code, count]) => ({ code, count, period: periods.get(code) })) };
    }).filter(x => x.students.length) };
  }
  if (path === '/teacher/tournaments' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = activeTeacherSchool(state, p);
    if (!school) fail('관리 학교를 확인해주세요.', 409);
    const now = Date.now();
    const className = str(body.class_name, 20);
    const grade = gradeOf(className);
    const grades = schoolGrades(school);
    if (!grades.includes(grade) || (className !== grade && !divisionClassAllowed(school, className))) fail('대회 학년·반을 확인해주세요.');
    const ids = [...new Set((Array.isArray(body.student_ids) ? body.student_ids : []).map(value => str(value, 80)).filter(Boolean))];
    if (ids.length < TOURNAMENT_MIN_PLAYERS || ids.length > TOURNAMENT_MAX_PLAYERS) fail(`참가 학생은 ${TOURNAMENT_MIN_PLAYERS}~${TOURNAMENT_MAX_PLAYERS}명으로 골라주세요.`);
    // V13.198 학교별 단어 대회: `schools: [{ school_id, range_codes }]`로 맡은 다른 학교(같은 부)도 함께. 학교마다 자기 범위.
    const extra = (Array.isArray(body.schools) ? body.schools : []).slice(0, 8).map(x => ({ school: teacherSchools(state, p).find(s => s.id === str(x?.school_id, 80)), ranges: [...new Set((Array.isArray(x?.range_codes) ? x.range_codes : []).map(String))].slice(0, 60) }));
    if (extra.some(x => !x.school)) fail('함께할 학교를 확인해주세요.', 403);
    const others = extra.filter(x => x.school.id !== school.id);
    if (others.length && className !== grade) fail('여러 학교 대회는 학년 전체로 열어요.');
    for (const x of others) {
      if (!x.ranges.length) fail(`${x.school.name} 단어 범위를 골라주세요.`);
      if (scopedWords(state, x.school.id, x.ranges, grade).length < 8) fail(`${x.school.name} 범위에 단어가 8개 이상 있어야 해요.`, 409);
    }
    const allowed = new Set([school.id, ...others.map(x => x.school.id)]);
    const players = ids.map(pid => state.profiles.find(x => x.id === pid));
    if (players.some(x => !x || !isRankedStudent(x) || !allowed.has(schoolForProfile(state, x)?.id) || gradeOf(x.class_name) !== grade || (className !== grade && x.class_name !== className))) fail(others.length ? '고른 학교들의 같은 학년 활성 학생만 참가할 수 있어요.' : '같은 학교·학년(반)의 활성 학생만 참가할 수 있어요.');
    const petless = players.filter(x => !x.pets?.length);
    if (petless.length) fail(`${petless.map(x => x.display_name).join(', ')} 학생이 아직 첫 펫을 고르지 않았어요.`, 409);
    const busy = (state.tournaments || []).find(t => t.status === 'active' && t.players.some(pid => ids.includes(pid)));
    if (busy) fail(`'${busy.name}' 대회에 이미 참가 중인 학생이 있어요.`, 409);
    const rangeCodes = [...new Set((Array.isArray(body.range_codes) ? body.range_codes : []).map(String))].slice(0, 60);
    if (!rangeCodes.length) fail('대결할 단어 범위를 골라주세요.');
    if (scopedWords(state, school.id, rangeCodes, grade).length < 8) fail('단어가 8개 이상인 범위를 골라주세요.', 409);
    const schoolRanges = others.length ? Object.fromEntries([[school.id, rangeCodes], ...others.map(x => [x.school.id, x.ranges])]) : null;
    const prize = Number(body.prize || 0);
    if (!TOURNAMENT_PRIZES.includes(prize)) fail('상금을 확인해주세요.');
    const ctx = createCompetition(state, now);
    const seeded = body.seeding === 'league'
      ? shuffle(players).sort((a, b) => ctx.league(b.id).points - ctx.league(a.id).points)
      : shuffle(players);
    state.tournaments ||= [];
    const t = createTournament({ id: id(), name: str(body.name, 40) || `${others.length ? `${[school, ...others.map(x => x.school)].map(s => s.name).join(' · ')}` : school.name} ${className} 야차 대회`, teacher: p, school, grade, className: className === grade ? null : className, players: seeded.map(x => x.id), rangeCodes, prize, mode: battleMode(body.mode), schoolRanges, now });
    state.tournaments.push(t);
    return { tournament: tournamentView(state, createCompetition(state, now), t, p, now) };
  }
  // V13.69 the classroom TV bracket polls one tournament.
  const tournamentOne = path.match(/^\/teacher\/tournaments\/([^/]+)$/);
  if (tournamentOne && method === 'GET') {
    requireRole(p, 'teacher');
    const t = (state.tournaments || []).find(x => x.id === tournamentOne[1] && p.school_ids?.some(id => tournamentHasSchool(x, id)));
    if (!t) fail('대회를 찾지 못했어요.', 404);
    return { tournament: tournamentView(state, createCompetition(state), t, p, Date.now()), server_time: Date.now() };
  }
  const tournamentTv = path.match(/^\/teacher\/tournaments\/([^/]+)\/tv$/);
  if (tournamentTv && method === 'POST') {
    requireRole(p, 'teacher');
    const t = (state.tournaments || []).find(x => x.id === tournamentTv[1] && p.school_ids?.some(id => tournamentHasSchool(x, id)));
    if (!t || t.status === 'cancelled') fail('대회를 찾지 못했어요.', 404);
    const token = randomBytes(24).toString('base64url');
    t.tv_hash = hashToken(token);
    t.tv_at = Date.now();
    return { token };
  }
  const tournamentRoute = path.match(/^\/teacher\/tournaments\/([^/]+)\/(winner|cancel)$/);
  if (tournamentRoute && method === 'POST') {
    requireRole(p, 'teacher');
    const t = (state.tournaments || []).find(x => x.id === tournamentRoute[1] && p.school_ids?.some(id => tournamentHasSchool(x, id)));
    if (!t) fail('대회를 찾지 못했어요.', 404);
    if (!canManageTournament(p, t)) fail('다른 학교가 함께하는 대회예요. 대회를 만든 선생님이나 관리자만 바꿀 수 있어요.', 403);
    if (t.status !== 'active') fail('이미 끝난 대회예요.', 409);
    const now = Date.now();
    const waiting = (state.battles || []).filter(b => b.tournament_id === t.id && b.status === 'waiting');
    const closeRooms = rooms => {
      for (const b of rooms) Object.assign(b, { status: 'cancelled', reason: 'tournament', finished_at: now });
      return rooms.map(b => ({ action: 'cancel', id: b.id, reason: 'tournament' }));
    };
    if (tournamentRoute[2] === 'cancel') {
      Object.assign(t, { status: 'cancelled', finished_at: now });
      return { ok: true, _battles: closeRooms(waiting) };
    }
    const found = findMatch(t, str(body.match_id, 20));
    if (!found || found.match.winner) fail('이미 끝났거나 없는 경기예요.', 409);
    const winner = str(body.winner_id, 80);
    if (!found.match.a || !found.match.b || ![found.match.a, found.match.b].includes(winner)) fail('승자를 확인해주세요.');
    decideMatch(t, found.match.id, winner, 'teacher', now);
    const rooms = closeRooms(waiting.filter(b => b.match_id === found.match.id));
    return { tournament: tournamentView(state, createCompetition(state, now), t, p, now), _battles: rooms };
  }
  // A player's fresh bracket (the result screen and cards open it without reloading everything).
  if (path === '/tournament/view' && method === 'GET') {
    requireRole(p, 'student');
    const t = (state.tournaments || []).find(x => x.id === str(body.id, 80) && x.players.includes(p.id));
    if (!t) fail('대회를 찾지 못했어요.', 404);
    return { tournament: tournamentView(state, createCompetition(state), t, p, Date.now()) };
  }
  // A student starts their tournament match: opens the room for the opponent, or joins the
  // room the opponent already opened. There is no stake.
  if (path === '/tournament/play' && method === 'POST') {
    requireRole(p, 'student');
    const now = Date.now();
    tidyBattles(state, now);
    const t = (state.tournaments || []).find(x => x.id === str(body.tournament_id, 80) && x.status === 'active' && x.players.includes(p.id));
    if (!t) fail('대회를 찾지 못했어요.', 404);
    const mine = playerMatch(t, p.id);
    if (!mine || mine.match.id !== str(body.match_id, 20)) fail('지금 할 대회 경기가 없어요.', 409);
    if (!mine.ready) fail('상대가 정해지면 경기를 할 수 있어요.', 409);
    const opponentId = mine.match.a === p.id ? mine.match.b : mine.match.a;
    const opponent = state.profiles.find(x => x.id === opponentId);
    const room = (state.battles || []).find(b => b.tournament_id === t.id && b.match_id === mine.match.id && battleIsOpen(b, now));
    if (room && (room.host_id === p.id || room.guest_id === p.id)) {
      return { id: room.id, code: room.code, stake: 0, status: room.status, ticket: room.tickets[p.id], host: room.host_id === p.id, challenge: true, tournament: room.label, friend: opponent?.display_name || '', expires_at: room.status === 'waiting' ? room.created_at + BATTLE_WAIT_MS : null };
    }
    checkBattleEntry(state, p, 0, now);
    const school = schoolForProfile(state, p), myRanges = tournamentRanges(t, school?.id);
    if (!school || !myRanges) fail('학생 학교 설정을 확인해주세요.', 409);
    if (room && room.status === 'waiting' && room.invite_id === p.id) {
      // V13.198 학교별 단어 대회: 다른 학교 친구와는 각자 자기 학교 범위의 단어(보통 야차전의 '각자 내 범위'와 같다).
      let own = null;
      const host = state.profiles.find(x => x.id === room.host_id), hostSchool = host && schoolForProfile(state, host);
      if (hostSchool && hostSchool.id !== school.id) {
        const [forHost, forGuest] = pairedBattleQuestions(scopedWords(state, hostSchool.id, room.range_codes || [], host.class_name), scopedWords(state, school.id, myRanges, p.class_name), battleMode(room.mode), BATTLE_QUESTIONS);
        if (forHost.length < 8 || forGuest.length < 8) fail('뜻이 서로 다른 단어가 부족해요. 선생님께 범위를 더 골라 달라고 해 주세요.', 409);
        own = { [host.id]: forHost, [p.id]: forGuest };
      }
      Object.assign(room, { guest_id: p.id, status: 'active', joined_at: now, ...(own ? { range_mode: 'each', guest_school_id: school.id, guest_range_codes: myRanges } : {}) });
      room.tickets[p.id] = battleTicket();
      return { id: room.id, stake: 0, status: 'active', ticket: room.tickets[p.id], host: false, tournament: room.label, opponent: opponent?.display_name || '', own_words: !!own,
        _battle: { action: 'join', id: room.id, guest: battlePlayer(state, p), tickets: room.tickets, ...(own ? { own } : {}) } };
    }
    const label = `대회 ${mine.label}`;
    const opened = openBattleRoom(state, p, school, 0, myRanges, now, { invite_id: opponentId, challenge: true, tournament_id: t.id, match_id: mine.match.id, label, mode: t.mode });
    return { ...opened, host: true, challenge: true, tournament: label, friend: opponent?.display_name || '' };
  }
  // V13.141 반별 가입 코드: 새 코드 만들기(옛 코드는 바로 막힘) 또는 켜기/끄기.
  if (path === '/teacher/signup-codes' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = schoolByRef(state, body.school_id);
    if (!school || !p.school_ids?.includes(school.id) || school.division !== activeTeacherDivision(p)) fail('현재 부서의 담당 학교를 확인해주세요.', 403);
    return { code: updateSignupCode(state, school, str(body.class_name, 30), { regenerate: body.regenerate === true, active: typeof body.active === 'boolean' ? body.active : undefined }) };
  }
  if (path === '/students' && method === 'POST') {
    requireRole(p, 'teacher');
    const school = schoolByRef(state, body.school_id || body.school);
    if (!school || !p.school_ids?.includes(school.id) || school.division !== activeTeacherDivision(p)) fail('현재 부서의 담당 학교를 확인해주세요.', 403);
    if (process.env.AUTH_PROVIDER === 'supabase') {
      const response = await fetch(process.env.SUPABASE_URL + '/functions/v1/create-student', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: process.env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + auth.supabase_access_token }, body: JSON.stringify({ username: body.username, password: body.password, display_name: body.display_name, class_name: body.class_name, school: school.name, school_id: school.id, division: school.division }), signal: AbortSignal.timeout(12000) });
      const result = await response.json(); if (!response.ok || result.error) fail(result.error || '기존 계정 생성 함수 연결을 확인해주세요.');
      const profiles = await fetch(process.env.SUPABASE_URL + '/rest/v1/profiles?username=eq.' + encodeURIComponent(str(body.username).toLowerCase()) + '&select=*', { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + auth.supabase_access_token }, signal: AbortSignal.timeout(10000) });
      if (!profiles.ok) fail('계정은 생성됐지만 학생 목록을 불러오지 못했어요. 연결을 확인해주세요.');
      const [created] = await profiles.json(); if (created && !state.profiles.some(s => s.id === created.id)) state.profiles.push({ ...publicProfile(created), division: school.division });
      return { ok: true };
    }
    const username = str(body.username, 40).toLowerCase();
    if (!/^[a-z0-9_.-]{3,40}$/.test(username)) fail('아이디는 영문·숫자 3~40자로 입력해주세요.');
    if (state.profiles.some(p => p.username === username)) fail('이미 사용 중인 아이디입니다.');
    if (String(body.password || '').length < 8 || String(body.password).length > 128) fail('비밀번호는 8~128자로 입력해주세요.');
    if (!str(body.display_name) || !str(body.class_name)) fail('이름, 반, 학교를 확인해주세요.');
    if (!divisionClassAllowed(school, str(body.class_name, 30))) fail(`${divisionLabel(school.division)} 반을 선택해주세요.`);
    const student = { id: id(), role: 'student', username, password_hash: await passwordHash(body.password), display_name: str(body.display_name, 40), class_name: str(body.class_name, 30), division: school.division, school_id: school.id, school: school.name, active: true, created_at: Date.now() };
    state.profiles.push(student); clearOverviewCache(); return publicProfile(student);
  }
  if (path === '/teacher/class-move' && method === 'GET') {
    requireRole(p, 'teacher');
    return classMoveView(classMovePlan(state, p, body));
  }
  if (path === '/teacher/class-move' && method === 'POST') {
    requireRole(p, 'teacher');
    const plan = classMovePlan(state, p, body);
    if (!plan.students.length) fail(`${plan.from} 반에 옮길 학생이 없어요.`, 409);
    // 순서: 새 반에 이미 학생이 있으면 섞이므로 막는다(예: 중3 → 예비고1을 하기 전에 중2 → 중3을 누른 경우).
    if (plan.already.length) fail(`${plan.to} 반에 이미 학생 ${plan.already.length}명이 있어요. 두 반이 섞이지 않게 ${plan.to} 반을 먼저 옮겨 주세요.`, 409);
    if (plan.testing.length) fail(`${plan.from} 학생 ${plan.testing.length}명이 지금 시험을 보고 있어요. 시험이 끝난 뒤 옮겨 주세요.`, 409);
    // 미리보기를 본 뒤 학생 수가 바뀌었으면 다시 확인받는다.
    if (Number(body.count) !== plan.students.length) fail(`${plan.from} 학생 수가 바뀌었어요(지금 ${plan.students.length}명). 미리보기를 다시 확인해 주세요.`, 409);
    const now = Date.now();
    for (const student of plan.students) { keepRangeTitles(state, student); student.class_name = plan.to; student.class_moved_at = now; }
    // 옛 반 대상 진행 중 시험 · 과제는 닫는다(옛 학년 단어라 새 반에는 안 맞고, 나중에 새로 그 반이 된 학생에게 다시 보이지 않게). 기록은 그대로.
    for (const e of plan.exams) { e.active = false; e.closed_by_class_move = now; }
    for (const a of plan.assignments) { a.active = false; a.closed_by_class_move = now; }
    return { ok: true, ...classMoveView({ ...plan, already: [] }), moved: plan.students.length };
  }
  if (/^\/students\/[^/]+$/.test(path) && method === 'PATCH') {
    requireRole(p, 'teacher'); const student = state.profiles.find(s => s.id === path.split('/')[2] && s.role === 'student' && !s.preview_owner_id);
    if (!student) fail('학생을 찾을 수 없습니다.', 404);
    // V13.260 학생 상세 창은 전체 보기에서도 열리므로, 지금 고른 부가 아니어도 맡은 학교 학생이면 고친다(맡지 않은 학교 학생은 403).
    const currentSchool = schoolForProfile(state, student);
    if (!currentSchool || !teacherOwnsSchool(state, p, currentSchool) || currentSchool.division !== student.division) fail('맡은 학교 학생만 변경할 수 있습니다.', 403);
    const nextSchool = body.school_id || body.school ? schoolByRef(state, body.school_id || body.school) : currentSchool;
    if (!nextSchool) fail('옮길 학교를 확인해주세요.', 400);
    if (!teacherOwnsSchool(state, p, nextSchool)) fail(isAdmin(p) ? '현재 부서의 담당 학교를 확인해주세요.' : OTHER_SCHOOL_MESSAGE, 403);
    const nextClass = str(body.class_name, 30) || student.class_name;
    // V13.262 부를 넘는 옮기기는 막는다. 초등 예비중1 → 중등 중1만 예외(관리자만).
    if (nextSchool.division !== currentSchool.division) checkCrossMove(p, currentSchool, student.class_name, nextSchool, nextClass);
    if (!divisionClassAllowed(nextSchool, nextClass)) fail(`${divisionLabel(nextSchool.division)} 반을 선택해주세요.`);
    // V13.141: 새로 가입한 학생의 이름도 선생님이 바로 고친다.
    if (body.display_name !== undefined) {
      const displayName = str(body.display_name, 40);
      if (displayName.length < 2) fail('이름을 2자 이상 입력해주세요.');
      student.display_name = displayName;
    }
    if (typeof body.active === 'boolean') student.active = body.active;
    moveStudentTo(state, student, nextSchool, nextClass);
    clearOverviewCache(); // V13.260 학생 표(1분 캐시)가 바뀐 이름 · 반 · 학교를 바로 보이게(계산은 다음 GET에서)
    if (body.password) { if (process.env.AUTH_PROVIDER === 'supabase') fail('기존 Supabase 계정 관리에서 변경해주세요.'); if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) fail('비밀번호는 8~128자로 입력해주세요.'); student.password_hash = await passwordHash(body.password); state.tokens = state.tokens.filter(t => t.user_id !== student.id); }
    return publicProfile(student);
  }
  if (/^\/students\/[^/]+$/.test(path) && method === 'DELETE') {
    requireRole(p, 'teacher');
    const studentId = path.split('/')[2];
    const student = state.profiles.find(s => s.id === studentId && s.role === 'student' && !s.preview_owner_id);
    if (!student) fail('학생을 찾을 수 없습니다.', 404);
    const currentSchool = schoolForProfile(state, student);
    if (!currentSchool || !teacherOwnsSchool(state, p, currentSchool)) fail('맡은 학교 학생만 삭제할 수 있습니다.', 403); // V13.260 전체 보기 상세 창에서도(관리자만, 표가 먼저 막는다)
    state.profiles = state.profiles.filter(item => item.id !== studentId);
    state.tokens = state.tokens.filter(item => item.user_id !== studentId);
    state.sessions = state.sessions.filter(item => item.student_id !== studentId);
    state.practices = state.practices.filter(item => item.student_id !== studentId);
    state.examAttempts = state.examAttempts.filter(item => item.student_id !== studentId);
    delete state.mastery[studentId];
    if (state.grammarProgress) delete state.grammarProgress[studentId];
    dropNotes(state, studentId); // V13.277 선생님 메모도 함께
    state.meaningDisputes = state.meaningDisputes.filter(item => item.student_id !== studentId);
    tidyMoveRequests(state); // V13.275 지운 학생의 옮기기 요청도
    if (state.push) { delete state.push.subs?.[studentId]; delete state.push.prefs?.[studentId]; delete state.push.reminded?.[studentId]; }
    clearOverviewCache();
    return { ok: true, id: studentId };
  }
  if (path === '/vocab-import/preview' && method === 'POST') {
    requireRole(p, 'teacher');
    const { school, grade } = importTarget(state, p, body);
    const normalized = normalizeImportRows(body.rows);
    if (!normalized.rows.length) fail('등록할 수 있는 단어가 없습니다.');
    const rangeCodes = [...new Set(normalized.rows.map(row => row.range_code))];
    return {
      grade,
      school_id: school.id,
      school: school.name,
      valid: normalized.rows.length,
      skipped: normalized.issues.length,
      ranges: rangeCodes.map(range_code => ({
        range_code,
        count: normalized.rows.filter(row => row.range_code === range_code).length
      })),
      sample: normalized.rows.slice(0, 12),
      issues: normalized.issues.slice(0, 30)
    };
  }

  if (path === '/vocab-import/commit' && method === 'POST') {
    requireRole(p, 'teacher');
    const { school, grade } = importTarget(state, p, body);
    const normalized = normalizeImportRows(body.rows);
    if (!normalized.rows.length) fail('등록할 수 있는 단어가 없습니다.');
    const bookId = `import:${school.id}:${grade}`;
    const words = normalized.rows.map(row => ({
      id: importedWordId(school.id, grade, row.range_code, row.word),
      book_id: bookId,
      school_id: school.id,
      school: school.name,
      division: school.division,
      grade,
      range_code: row.range_code,
      word: row.word,
      meaning: row.meaning
    }));
    const book = {
      id: bookId,
      school_id: school.id,
      school: school.name,
      division: school.division,
      grade,
      title: `${school.name} ${grade} 단어`,
      source: 'teacher_import',
      imported_at: Date.now(),
      words
    };
    state.extraBooks = state.extraBooks.filter(item => item.id !== bookId);
    state.extraBooks.push(book);
    return {
      ok: true,
      book_id: bookId,
      grade,
      school: school.name,
      count: words.length,
      ranges: [...new Set(words.map(word => word.range_code))],
      skipped: normalized.issues.length
    };
  }

  if (/^\/meaning-aliases\/[^/]+$/.test(path) && method === 'POST') {
    requireRole(p, 'teacher');
    const wordId = decodeURIComponent(path.split('/')[2] || '');
    const school = activeTeacherSchool(state, p);
    const word = booksForSchoolGrade(state, school).flatMap(book => book.words || []).find(item => item.id === wordId) || teacherSharedWord(school, wordId);
    if (!word) fail('현재 학교의 단어를 찾을 수 없습니다.', 404);
    const alias = str(body.alias, 80);
    const aliases = addMeaningAlias(state, wordId, alias, { source: 'teacher', created_by: p.id });
    const normalized = normalizeDisputeAnswer(alias);
    const now = Date.now();
    let regraded = 0;
    for (const dispute of state.meaningDisputes.filter(item => item.status === 'pending' && item.school_id === school.id && item.word_id === wordId && item.answer_normalized === normalized)) {
      regradeMeaningDispute(state, dispute);
      dispute.status = 'approved_global';
      dispute.resolved_at = now;
      dispute.resolved_by = p.id;
      regraded++;
    }
    return { word_id: wordId, aliases, meta: state.meaningAliasMeta?.[wordId] || [], regraded };
  }
  if (/^\/meaning-aliases\/[^/]+\/[^/]+$/.test(path) && method === 'DELETE') {
    requireRole(p, 'teacher');
    const [, , rawWordId, rawAlias] = path.split('/');
    const wordId = decodeURIComponent(rawWordId || '');
    const alias = decodeURIComponent(rawAlias || '');
    const school = activeTeacherSchool(state, p);
    const word = booksForSchoolGrade(state, school).flatMap(book => book.words || []).find(item => item.id === wordId) || teacherSharedWord(school, wordId);
    if (!word) fail('현재 학교의 단어를 찾을 수 없습니다.', 404);
    const aliases = removeMeaningAlias(state, wordId, alias);
    return { word_id: wordId, aliases, meta: state.meaningAliasMeta?.[wordId] || [] };
  }
  if (/^\/meaning-aliases\/[^/]+$/.test(path) && method === 'DELETE') {
    requireRole(p, 'teacher');
    const wordId = decodeURIComponent(path.split('/')[2] || '');
    if (state.meaningAliases) delete state.meaningAliases[wordId];
    if (state.meaningAliasMeta) delete state.meaningAliasMeta[wordId];
    return { word_id: wordId, aliases: [], meta: [] };
  }
  if (path === '/meaning-disputes' && method === 'POST') {
    requireRole(p, 'student');
    const school = schoolForProfile(state, p);
    if (!school) fail('학교 설정을 확인해주세요.', 409);
    const sourceType = str(body.source_type, 12);
    const sourceId = str(body.source_id, 80);
    let word, submittedAnswer, sourceKey, questionIndex = null, questionId = null;
    if (sourceType === 'exam') {
      const attempt = state.examAttempts.find(item => item.id === sourceId && item.student_id === p.id && item.status === 'submitted');
      if (!attempt) fail('시험 답안을 찾을 수 없습니다.', 404);
      const exam = state.exams.find(item => item.id === attempt.exam_id);
      if (!exam || !sameSchool(exam, school) || exam.exam_type !== 'write_meaning') fail('뜻쓰기 시험에서만 이의제기할 수 있어요.', 403);
      // A dispute reveals whether the answer was right and the correct meaning.
      if (!exam.release_result) fail('결과가 공개된 뒤에 이의제기할 수 있어요.', 403);
      questionIndex = integer(body.question_index, 0, Math.max(0, attemptTotal(attempt) - 1), '문항 번호');
      const detail = attempt.details?.[questionIndex];
      word = attempt.keys?.[questionIndex] || findWord(state, detail?.word_id);
      submittedAnswer = detail?.answer || attempt.answers?.[questionIndex] || '';
      if (!word || detail?.correct || !submittedAnswer) fail('오답으로 채점된 뜻쓰기 답안만 이의제기할 수 있어요.', 409);
      sourceKey = String(questionIndex);
    } else if (sourceType === 'practice') {
      const practice = state.practices.find(item => item.id === sourceId && item.student_id === p.id);
      // V13.216 답 상세를 보관한 기록에 이의 신청: 먼저 메인 상태로 되돌린다(이 변경이 실패하면 되돌린 것도 같이 취소된다).
      if (state.sessions.some(item => item.id === sourceId && item.student_id === p.id && isArchived(item))) restoreInState(state, sourceId, options.archive);
      const session = state.sessions.find(item => item.id === sourceId && item.student_id === p.id);
      const source = session || practice;
      if (!source || source.school_id !== school.id) fail('연습 답안을 찾을 수 없습니다.', 404);
      // V13.168 실전시험은 끝나기 전에 정답 여부를 보여 주지 않는다. 풀던 중 이의제기로 맞고 틀림을 알 수 있었다.
      if (!session && practice.run_mode === 'test' && !practice.finished) fail('실전시험이 끝난 뒤에 이의제기할 수 있어요.', 409);
      questionId = str(body.question_id, 100);
      const durable = (source.answer_records || []).find(item => item.question_id === questionId);
      if (durable) {
        if (durable.correct || durable.type !== 'write_meaning' || !durable.word_id || !durable.answer) fail('오답으로 채점된 뜻쓰기 답안만 이의제기할 수 있어요.', 409);
        word = findWord(state, durable.word_id);
        submittedAnswer = durable.answer;
      } else {
        const response = practice?.responses?.[questionId];
        const feedback = response?.feedback;
        // V13.168 점수에 들어가지 않는 오답 다시 풀기(can_dispute false)는 이의제기할 수 없다. 예전: 받아 주면 맞힌 수가 문제 수를 넘고 경험치가 또 올랐다.
        if (!feedback || feedback.ok || feedback.can_dispute === false || feedback.type !== 'write_meaning' || !feedback.word_id || !feedback.answer) fail('오답으로 채점된 뜻쓰기 답안만 이의제기할 수 있어요.', 409);
        word = findWord(state, feedback.word_id);
        submittedAnswer = feedback.answer;
      }
      sourceKey = questionId;
    } else fail('뜻쓰기 답안 정보를 확인해주세요.');
    if (!word || !submittedAnswer) fail('이의제기할 답안을 확인해주세요.');
    const duplicate = state.meaningDisputes.find(item => item.student_id === p.id && item.source_type === sourceType && item.source_id === sourceId && item.source_key === sourceKey);
    if (duplicate) return duplicate;
    const dispute = {
      id: id(), student_id: p.id, division: p.division || school.division, school_id: school.id, school: school.name,
      class_name: p.class_name, source_type: sourceType, source_id: sourceId, source_key: sourceKey,
      ...(questionIndex !== null ? { question_index: questionIndex } : {}), ...(questionId ? { question_id: questionId } : {}),
      word_id: word.id, word: displayEnglish(word.word), meaning: word.meaning, answer: str(submittedAnswer, 160),
      answer_normalized: normalizeDisputeAnswer(submittedAnswer), status: 'pending', created_at: Date.now()
    };
    state.meaningDisputes.push(dispute);
    if (grade('write_meaning', dispute.answer, wordForGrade(state, word))) {
      regradeMeaningDispute(state, dispute);
      dispute.status = 'approved_auto';
      dispute.resolved_at = Date.now();
      dispute.resolved_by = 'system';
      dispute.resolution_note = '기본 유효답 자동 인정';
    }
    return dispute;
  }
  if (/^\/meaning-disputes\/[^/]+\/resolve$/.test(path) && method === 'PATCH') {
    requireRole(p, 'teacher');
    const disputeId = path.split('/')[2];
    const dispute = state.meaningDisputes.find(item => item.id === disputeId);
    // V13.259 오늘 할 일 카드는 전체 보기(맡은 모든 학교)에서도 처리한다: 지금 고른 학교가 아니어도 맡은 학교 · 부의 이의제기면 된다.
    const school = teacherAllSchools(state, p).find(s => s.id === dispute?.school_id && s.division === dispute?.division);
    if (!dispute || !school) fail('맡은 학교의 이의제기를 찾을 수 없습니다.', 404);
    clearTodoCache();
    if (dispute.status !== 'pending') return { dispute, resolved: 0 };
    const action = str(body.action, 24);
    const now = Date.now();
    let targets = [dispute];
    if (action === 'approve_global' || action === 'reject') {
      targets = state.meaningDisputes.filter(item => item.status === 'pending' && item.school_id === dispute.school_id && item.word_id === dispute.word_id && item.answer_normalized === dispute.answer_normalized);
    }
    if (action === 'approve_global') addMeaningAlias(state, dispute.word_id, dispute.answer, { source: 'appeal', created_by: p.id });
    if (!['approve_global','approve_once','reject'].includes(action)) fail('처리 방식을 선택해주세요.');
    let regraded = 0;
    for (const item of targets) {
      if (action !== 'reject') { regradeMeaningDispute(state, item); regraded++; }
      item.status = action === 'approve_global' ? 'approved_global' : action === 'approve_once' ? 'approved_once' : 'rejected';
      item.resolved_at = now;
      item.resolved_by = p.id;
    }
    return { dispute, resolved: targets.length, regraded, aliases: state.meaningAliases?.[dispute.word_id] || [] };
  }
  if ((path === '/exams' || path === '/assignments') && method === 'POST') {
    requireRole(p, 'teacher');
    const school = schoolByRef(state, body.school_id || body.school);
    if (!school || !p.school_ids?.includes(school.id) || school.division !== activeTeacherDivision(p)) fail('현재 부서의 담당 학교를 확인해주세요.', 403);
    const targetClass = str(body.class_name, 30);
    if (!str(body.title) || !targetClass) fail('제목과 대상을 입력해주세요.');
    if (path === '/assignments' && !divisionClassAllowed(school, targetClass)) fail(`${divisionLabel(school.division)} 반을 선택해주세요.`);
    if (path === '/exams' && !examClassAllowed(school, targetClass)) fail(school.division === 'high' ? '학교 전체 또는 고등부 반을 선택해주세요.' : `${divisionLabel(school.division)} 반을 선택해주세요.`);
    const words = scopedWords(state, school.id, body.range_codes, path === '/exams' ? examWordGrade(targetClass) : targetClass);
    const due = Number(body.due_at); if (!Number.isFinite(due) || due <= Date.now()) fail('마감 시간을 확인해주세요.');
    const common = { id: id(), teacher_id: p.id, title: str(body.title), class_name: targetClass, division: school.division, school_id: school.id, school: school.name, range_codes: [...new Set(body.range_codes.map(String))], book_id: words[0].book_id, active: true, created_at: Date.now(), due_at: due };
    if (path === '/assignments') { const a = { ...common, target_questions: integer(body.target_questions, 5, 500, '목표 학습량') }; state.assignments.unshift(a); return a; }
    if (!own(EXAM_TYPES, body.exam_type)) fail('시험 유형을 선택해주세요.');
    const available = Number(body.available_at); if (!Number.isFinite(available) || available >= due) fail('시작 시간은 마감 시간보다 빨라야 합니다.');
    // The UI offers 10/20/30 or all words. Resolve "all" against the
    // selected school/ranges so the stored exam remains a concrete question
    // count for students and grading, while keeping numeric API callers
    // backwards-compatible.
    const questionCount = body.question_count === 'all'
      ? words.length
      : integer(body.question_count, 1, Math.min(500, words.length), '문제 수');
    const e = { ...common, exam_type: body.exam_type, question_count: questionCount, duration_sec: integer(body.duration_sec, 5, 10800, '제한시간'), available_at: available, passing_score: integer(body.passing_score, 0, 100, '통과 점수'), max_attempts: integer(body.max_attempts, 1, 10, '응시 횟수'), release_result: body.release_result === true };
    state.exams.unshift(e); return e;
  }
  if (/^\/exams\/[^/]+$/.test(path) && method === 'PATCH') {
    requireRole(p, 'teacher');
    const e = state.exams.find(e => e.id === path.split('/')[2]);
    if (!e) fail('시험을 찾을 수 없습니다.', 404);
    const school = activeTeacherSchool(state, p);
    if (!sameSchool(e, school)) fail('현재 관리 중인 학교의 시험이 아닙니다.', 403);
    const attempts = state.examAttempts.filter(attempt => attempt.exam_id === e.id);
    const locked = attempts.length > 0;
    if (typeof body.active === 'boolean') e.active = body.active;
    if (typeof body.release_result === 'boolean') e.release_result = body.release_result;
    if (str(body.title)) e.title = str(body.title);
    if (body.due_at !== undefined) {
      const due = Number(body.due_at);
      if (!Number.isFinite(due) || due <= Date.now()) fail('마감 시간을 확인해주세요.');
      e.due_at = due;
    }
    const structuralKeys = ['class_name','range_codes','exam_type','question_count','duration_sec','available_at','passing_score','max_attempts'];
    if (locked && structuralKeys.some(key => body[key] !== undefined)) fail('이미 응시 기록이 있어 문제 구성은 바꿀 수 없습니다. 수정본으로 복제해주세요.', 409);
    if (!locked) {
      const ranges = body.range_codes !== undefined ? [...new Set((body.range_codes || []).map(String))] : e.range_codes;
      const targetClass = body.class_name !== undefined ? str(body.class_name, 30) : e.class_name;
      if (!examClassAllowed(school, targetClass)) fail(school.division === 'high' ? '학교 전체 또는 고등부 반을 선택해주세요.' : `${divisionLabel(school.division)} 반을 선택해주세요.`);
      const words = scopedWords(state, school.id, ranges, examWordGrade(targetClass));
      if (body.class_name !== undefined) e.class_name = targetClass;
      if (body.range_codes !== undefined) { e.range_codes = ranges; e.book_id = words[0].book_id; }
      if (body.exam_type !== undefined) { if (!own(EXAM_TYPES, body.exam_type)) fail('시험 유형을 선택해주세요.'); e.exam_type = body.exam_type; }
      if (body.question_count !== undefined) e.question_count = body.question_count === 'all' ? words.length : integer(body.question_count, 1, Math.min(500, words.length), '문제 수');
      if (body.duration_sec !== undefined) e.duration_sec = integer(body.duration_sec, 5, 10800, '제한시간');
      if (body.available_at !== undefined) {
        const available = Number(body.available_at);
        if (!Number.isFinite(available) || available >= e.due_at) fail('시작 시간은 마감 시간보다 빨라야 합니다.');
        e.available_at = available;
      }
      if (body.passing_score !== undefined) e.passing_score = integer(body.passing_score, 0, 100, '통과 점수');
      if (body.max_attempts !== undefined) e.max_attempts = integer(body.max_attempts, 1, 10, '응시 횟수');
    }
    // V13.168 마감만 바꿔도(응시 기록이 있으면 마감만 바꿀 수 있다) 시작 시간보다 앞이면 아무도 응시할 수 없었다.
    if ((body.due_at !== undefined || body.available_at !== undefined) && Number(e.available_at || 0) >= Number(e.due_at)) fail('시작 시간은 마감 시간보다 빨라야 합니다.');
    e.updated_at = Date.now();
    return { ...e, edit_locked: locked };
  }
  if (/^\/exams\/[^/]+\/clone$/.test(path) && method === 'POST') {
    requireRole(p, 'teacher');
    const source = state.exams.find(e => e.id === path.split('/')[2]);
    if (!source) fail('시험을 찾을 수 없습니다.', 404);
    const school = activeTeacherSchool(state, p);
    if (!sameSchool(source, school)) fail('현재 관리 중인 학교의 시험이 아닙니다.', 403);
    const now = Date.now();
    const copy = { ...source, id: id(), title: str(body.title || source.title + ' · 수정본'), active: false, release_result: false, created_at: now, updated_at: now, available_at: now, due_at: now + 3 * 86400000 };
    state.exams.unshift(copy);
    return copy;
  }
  if (/^\/exams\/[^/]+$/.test(path) && method === 'DELETE') {
    requireRole(p, 'teacher');
    const examId = path.split('/')[2];
    const e = state.exams.find(item => item.id === examId);
    if (!e) fail('시험을 찾을 수 없습니다.', 404);
    if (!sameSchool(e, activeTeacherSchool(state, p))) fail('현재 관리 중인 학교의 시험이 아닙니다.', 403);
    if (state.examAttempts.some(attempt => attempt.exam_id === examId)) fail('응시 기록이 있는 시험은 삭제할 수 없습니다. 배정을 중지해주세요.', 409);
    state.exams = state.exams.filter(item => item.id !== examId);
    return { ok: true, id: examId };
  }
  if (path === '/exams/start' && method === 'POST') {
    requireRole(p, 'student');
    const studentSchool = schoolForProfile(state, p);
    const e = state.exams.find(e => e.id === body.exam_id && e.division === p.division && examTargetMatches(e, p) && sameSchool(e, studentSchool) && e.active);
    if (!e) fail('배정된 시험이 아닙니다.', 403);
    const existing = state.examAttempts.find(a => a.exam_id === e.id && a.student_id === p.id && a.status === 'active');
    if (existing) { existing.lease = id(); return { attempt: attemptView(existing, state, p), exam: e, server_time: Date.now() }; }
    if (Date.now() < e.available_at || Date.now() >= e.due_at) fail('응시 가능한 시간이 아닙니다.');
    if (state.examAttempts.filter(a => a.exam_id === e.id && a.student_id === p.id).length >= e.max_attempts) fail('응시 횟수를 모두 사용했습니다.');
    const words = scopedWords(state, e.school_id, e.range_codes, examWordGrade(e.class_name)), chosen = shuffle(words).slice(0, e.question_count);
    const a = { id: id(), exam_id: e.id, student_id: p.id, status: 'active', started_at: Date.now(), deadline: Math.min(Date.now() + e.duration_sec * 1000, e.due_at), questions: chosen.map(w => buildQuestion(w, e.exam_type, words, choiceOptions(state, w))), keys: chosen, answers: {}, revision: 0, lease: id() };
    state.examAttempts.push(a); return { attempt: attemptView(a, state, p), exam: e, server_time: Date.now() };
  }
  if (/^\/sessions\/[^/]+$/.test(path) && method === 'GET') {
    const session = state.sessions.find(s => s.id === path.split('/')[2]);
    const allowed = session && (session.student_id === p.id || (teacher && teacherSchools(state, p, session.division).some(school => sameSchool(session, school))));
    if (!allowed) fail('학습 기록을 찾을 수 없습니다.', 404);
    // V13.216 답 상세를 보관한 기록은 보관 표에서 이 한 줄만 읽어 처음 모습으로 되돌려 보낸다(메인 상태는 그대로).
    if (isArchived(session)) {
      const text = options.archive?.get?.(session.id);
      const restored = text ? restoreSession(session, text) : null;
      return restored ? hydrateSession(restored) : { ...sessionSummary(session), details_omitted: false, details_missing: true };
    }
    return hydrateSession(session);
  }
  if (/^\/attempts\/[^/]+(?:\/(?:draft|submit))?$/.test(path)) {
    const a = state.examAttempts.find(a => a.id === path.split('/')[2] && (teacher || a.student_id === p.id)); if (!a) fail('응시 기록을 찾을 수 없습니다.', 404);
    if (teacher && !sameSchool(state.exams.find(e => e.id === a.exam_id), activeTeacherSchool(state, p))) fail('현재 관리 중인 학교의 응시 기록이 아닙니다.', 403);
    // V13.163 유예까지 지난 답은 받지 않고 저장된 답으로 닫는다(예전: 정리가 아직 안 돌았으면 마감 10분 뒤 답도 받았다).
    if (examAttemptExpired(a) && method !== 'GET' && !teacher) finishExam(a, state, true);
    if (a.status === 'active' && method !== 'GET') {
      requireRole(p, 'student');
      if (body.lease !== a.lease) fail('다른 탭이나 기기에서 시험을 열었습니다. 시험 목록에서 다시 이어주세요.', 409);
      if (body.revision !== a.revision) fail('최신 답안을 다시 확인해주세요.', 409);
      if (body.answers && typeof body.answers === 'object') {
        for (const [key, value] of Object.entries(body.answers)) {
          const i = Number(key); if (String(i) !== key || !Number.isInteger(i) || i < 0 || i >= a.questions.length || typeof value !== 'string' || value.length > 500) fail('답안을 확인해주세요.');
          const q = a.questions[i]; if (q.options.length && value && !q.options.includes(value)) fail('유효하지 않은 선택지입니다.');
          // Only canonical keys ("1", not "01"/"001") so one question has one entry.
          a.answers[key] = value;
        }
        a.revision++;
      }
      if (path.endsWith('/submit')) finishExam(a, state, false);
    }
    return { attempt: attemptView(a, state, p), exam: state.exams.find(e => e.id === a.exam_id), server_time: Date.now() };
  }
  if (path === '/practice/start' && method === 'POST') {
    requireRole(p, 'student');
    const active = state.practices.find(x => x.student_id === p.id && !x.finished);
    if (active) { removePracticeTimer(active); const view = practiceView(active, state); view.resumed_existing = true; return view; }
    const school = schoolForProfile(state, p);
    if (!school) fail('학생 학교 설정을 확인해주세요.', 409);
    if (body.school_id && body.school_id !== school.id) fail('현재 학교의 범위만 학습할 수 있어요.', 403);
    if (!own(PRACTICE_TYPES, body.mode)) fail('연습 방식을 선택해주세요.');
    const requestedRunMode = body.run_mode === 'test' ? 'test' : 'practice';
    const selfTestModes = ['write_meaning','spell','eng2mean','mean2eng'];
    const runMode = requestedRunMode === 'test' && selfTestModes.includes(body.mode) ? 'test' : 'practice';
    const examStyle = body.exam_style === true && selfTestModes.includes(body.mode);
    const isDailyQuest = body.daily_quest === true && school.division === 'high'; // V13.262 초등도 중등처럼 오늘의 추천 학습 없음
    const selectedWordIds = Array.isArray(body.word_ids)
      ? [...new Set(body.word_ids.map(value => String(value)).filter(Boolean))].slice(0, 200)
      : [];
    const gradeWords = wordsForSchoolGrade(state, school, p.class_name);
    const selectedWordSet = new Set(selectedWordIds);
    // V13.253 공용 단어장 단어도 고를 수 있다(보이는 책만). 표제어만 · 파생어만(word_kind)을 서버가 다시 확인한다.
    const wordKind = kindOf(body.word_kind);
    const manualWords = selectedWordIds.length ? [...gradeWords.filter(word => selectedWordSet.has(word.id)), ...selectedWordIds.map(id => visibleSharedWord(id, school, p.class_name)).filter(Boolean)] : [];
    if (selectedWordIds.length && manualWords.length !== selectedWordIds.length) fail('선택한 단어를 다시 확인해주세요.', 409);
    if (wordKind && keepKind(manualWords, wordKind).length !== manualWords.length) fail(`${wordKind === 'h' ? '표제어' : '파생어'}만 고를 수 있어요. 단어를 다시 골라 주세요.`, 409);
    const daily = isDailyQuest ? composeDailyQuest(state, p.id, school, p.class_name, 20) : null;
    // Ranges are kept on the practice record: no duplicates, and no more than a grade could have.
    const askedRanges = Array.isArray(body.range_codes) ? [...new Set(body.range_codes.map(value => String(value).slice(0, 40)))].slice(0, 60) : [];
    const words = manualWords.length ? manualWords : isDailyQuest ? daily.words : scopedWords(state, school.id, askedRanges, p.class_name);
    if (!words.length) fail('학습할 단어가 없습니다. 선생님에게 단어 범위를 확인해주세요.', 409);
    const manualSelection = manualWords.length > 0;
    const coverAll = manualSelection ? body.cover_all === true || body.target === undefined : isDailyQuest || body.cover_all === true;
    const rangeCodes = manualSelection ? [...new Set(words.map(word => String(word.range_code)))] : isDailyQuest ? daily.range_codes : askedRanges;
    const requestedTarget = manualSelection
      ? (body.target === undefined ? words.length : integer(body.target, 5, Math.min(500, words.length), '학습량'))
      : isDailyQuest ? daily.target : coverAll ? words.length : integer(body.target || 10, 5, 500, '학습량');
    const target = runMode === 'test' || examStyle ? Math.min(requestedTarget, words.length) : requestedTarget;
    const practiceWords = runMode === 'test' || examStyle ? shuffle(words).slice(0, target) : words;
    const startedAt = Date.now();
    const durationSec = practiceDurationSec(body.mode, target);
    const testSec = testDurationSec(body.mode, target);
    const x = { id: id(), student_id: p.id, division: p.division || school.division, school_id: school.id, school: school.name, grade: p.class_name, range_codes: rangeCodes, mode: body.mode, run_mode: runMode, exam_style: examStyle, assignment_id: null, target, cover_all: runMode === 'test' || examStyle ? true : coverAll, daily_quest: isDailyQuest, manual_selection: manualSelection, preserve_order: manualSelection && runMode !== 'test', quest_mix: daily?.mix || null, seen: [], total: 0, correct: 0, score_total: 0, score_correct: 0, xp: 0, combo: 0, best: 0, retry: [], last: null, started_at: startedAt, duration_sec: runMode === 'test' ? testSec : durationSec, timer_mode: runMode === 'test' ? 'session' : 'none', question_duration_sec: 0, question_started_at: null, question_deadline: null, deadline: runMode === 'test' ? startedAt + testSec * 1000 : null, auto_submitted: false, wrong_details: [], answer_records: [], finished: false, responses: {}, words: practiceWords.map(w => w.id) };
    if (body.assignment_id) { const a = state.assignments.find(a => a.id === body.assignment_id && a.class_name === p.class_name && a.active); if (a && sameSchool(a, school) && JSON.stringify([...a.range_codes].sort()) === JSON.stringify([...x.range_codes].sort())) x.assignment_id = a.id; }
    state.practices.push(x); nextPractice(x, state); return practiceView(x, state);
  }
  if (/^\/practice\/[^/]+(?:\/(?:answer|next|finish|share|leave|pass))?$/.test(path)) {
    requireRole(p, 'student'); const x = state.practices.find(x => x.id === path.split('/')[2] && x.student_id === p.id); if (!x) fail('연습을 찾을 수 없습니다.', 404); removePracticeTimer(x);
    // V13.76 실전시험: the phone reports leaving the app ('out') and coming back ('back' with
    // how long). The third time out hands the test in with the answers given so far.
    if (path.endsWith('/leave')) {
      // A test that already ended (e.g. the last answer arrived first) answers with its full result.
      if (x.finished) return { ...practiceView(x, state), leaves: Number(x.leaves || 0), limit: TEST_LEAVE_LIMIT };
      if (x.run_mode !== 'test') return { leaves: 0, limit: TEST_LEAVE_LIMIT, finished: false };
      if (body.phase === 'back') {
        x.leave_ms = Math.min(3600000, Number(x.leave_ms || 0) + Math.max(0, Math.min(3600000, Number(body.ms) || 0)));
        return { leaves: Number(x.leaves || 0), limit: TEST_LEAVE_LIMIT, finished: false };
      }
      // Time already up: hand it in as a time-out, not as leaving.
      if (x.timer_mode !== 'question' && Number(x.deadline || 0) && Date.now() >= Number(x.deadline) + TEST_ANSWER_GRACE_MS) { finishPractice(x, state, true); return { ...practiceView(x, state), leaves: Number(x.leaves || 0), limit: TEST_LEAVE_LIMIT }; }
      x.leaves = Number(x.leaves || 0) + 1;
      if (x.leaves >= TEST_LEAVE_LIMIT) {
        x.left_out = true;
        finishPractice(x, state, true);
        return { ...practiceView(x, state), leaves: x.leaves, limit: TEST_LEAVE_LIMIT };
      }
      return { leaves: x.leaves, limit: TEST_LEAVE_LIMIT, finished: false };
    }
    // V13.80 PASS: a word the student can't recall goes to the end of the test, once.
    if (path.endsWith('/pass')) {
      if (method !== 'POST') fail('요청 방식을 확인해주세요.', 405);
      if (x.run_mode !== 'test' || x.timer_mode === 'question') fail('이 시험에서는 넘길 수 없어요.', 409);
      if (x.finished) return practiceView(x, state);
      if (Number(x.deadline || 0) && Date.now() >= x.deadline + TEST_ANSWER_GRACE_MS) { finishPractice(x, state, true); return practiceView(x, state); }
      // A repeated tap (or a retry after the pass was saved) just gets the current question.
      if (body.question_id !== x.question_id) return practiceView(x, state);
      const wordId = x.question?.word_id;
      x.passed ??= []; x.passed_once ??= [];
      if (x.passed_once.includes(wordId)) fail('이 문제는 이미 한 번 넘겼어요. 이번엔 답을 골라 주세요.', 409);
      if (Number(x.target || 0) - Number(x.score_total || 0) <= 1) fail('마지막 문제는 넘길 수 없어요.', 409);
      x.passed.push(wordId); x.passed_once.push(wordId); x.pass_count = Number(x.pass_count || 0) + 1;
      nextPractice(x, state);
      return practiceView(x, state);
    }
    if (path.endsWith('/share')) {
      if (method !== 'POST') fail('요청 방식을 확인해주세요.', 405);
      if (!x.finished || x.run_mode !== 'test') fail('완료한 실전모드 결과만 선생님께 보낼 수 있어요.', 409);
      const sharedAt = x.shared_to_teacher_at || Date.now();
      x.shared_to_teacher_at = sharedAt;
      // V13.168 지난 기록은 얼려 두고 같이 쓴다: 사본으로 바꾼다.
      const sessionIndex = state.sessions.findIndex(item => item.id === x.id && item.student_id === p.id);
      if (sessionIndex >= 0) state.sessions[sessionIndex] = { ...structuredClone(state.sessions[sessionIndex]), shared_to_teacher_at: sharedAt };
      // V13.65: the phone only needs the time; the whole result view made this slow.
      return { id: x.id, shared_to_teacher_at: sharedAt };
    }
    if (path.endsWith('/answer')) {
      if (x.responses[body.question_id]) return x.responses[body.question_id];
      if (!x.finished && x.timer_mode !== 'question' && Number(x.deadline || 0) && Date.now() >= x.deadline + (x.run_mode === 'test' ? TEST_ANSWER_GRACE_MS : 0)) {
        finishPractice(x, state, true);
        return practiceView(x, state);
      }
      if (x.finished || x.feedback || body.question_id !== x.question_id) fail('현재 문제를 다시 확인해주세요.', 409);
      const timedOut = x.timer_mode === 'question' && Number(x.question_deadline || 0) > 0 && (Date.now() >= Number(x.question_deadline) + (x.run_mode === 'test' ? TEST_ANSWER_GRACE_MS : 0) || (body.timed_out === true && Date.now() + 150 >= Number(x.question_deadline)));
      const submittedAnswer = timedOut ? '' : body.answer;
      const word = findWord(state, x.question.word_id);
      // V13.157 풀던 단어가 단어장에서 빠졌으면(선생님이 철자를 고침 · 단어장 다시 가져오기) 채점하지 않고 그 문제를 건너뛴다.
      // 예전: 답마다 500이라 "연결을 확인하고 있어요"가 이어지고 연습 · 시험이 막혔다.
      if (!word) {
        if (x.next_preview && !findWord(state, x.next_preview.question?.word_id)) x.next_preview = null;
        x.feedback = null;
        nextPractice(x, state);
        return { ...practiceView(x, state), skipped_missing_word: true };
      }
      const ok = timedOut ? false : grade(x.question.type, submittedAnswer, wordForGrade(state, word));
      x.total++; x.last = word.id;
      const scoredAttempt = !x.question_is_retry && Number(x.score_total || 0) < Number(x.target || 0);
      if (scoredAttempt) {
        x.score_total = Number(x.score_total || 0) + 1;
        if (ok) x.score_correct = Number(x.score_correct || 0) + 1;
        x.answer_records ??= [];
        x.answer_records.push({
          question_id: body.question_id,
          word_id: word.id,
          word: displayEnglish(word.word),
          meaning: word.meaning,
          answer: str(submittedAnswer, 160),
          timed_out: !!timedOut,
          type: x.question.type,
          correct: !!ok,
          at: Date.now(),
          regraded: false
        });
        if (x.answer_records.length > 500) x.answer_records.splice(0, x.answer_records.length - 500);
      }
      state.mastery[p.id] ??= {}; const m = state.mastery[p.id][word.id] ??= { mastery: 0, correct: 0, wrong: 0, streak: 0, recent_results: [] };
      m.recent_results = Array.isArray(m.recent_results) ? m.recent_results : [];
      let gain = 0;
      if (ok) { x.correct++; x.combo++; x.best = Math.max(x.best, x.combo); gain = 20 + Math.min(x.combo, 10) * 3; x.xp += gain; m.correct++; m.streak++; m.mastery = clamp(m.mastery + (m.streak >= 3 ? 14 : 10), 0, 100); }
      else { x.combo = 0; m.wrong++; m.streak = 0; m.mastery = clamp(m.mastery - 8, 0, 100); m.last_wrong_at = Date.now(); if (x.run_mode !== 'test' && !x.exam_style && !x.retry.some(r => r.id === word.id)) x.retry.push({ id: word.id, at: x.total + 2 }); }
      m.recent_results.push({ ok, at: Date.now() });
      if (m.recent_results.length > 5) m.recent_results.splice(0, m.recent_results.length - 5);
      m.last_seen = Date.now(); m.next_review_at = Date.now() + (ok ? 3600000 + m.mastery * 864000 : 120000);
      x.feedback = { ok, gain, mastery: m.mastery, word_id: word.id, type: x.question.type, question_id: body.question_id, answer: str(submittedAnswer, 160),
          timed_out: !!timedOut, word: displayEnglish(word.word), meaning: word.meaning, combo: x.combo, retry: !ok, can_dispute: !ok && !timedOut && scoredAttempt && x.question.type === 'write_meaning', scored: scoredAttempt, milestone: ok && [5, 10].includes(x.combo) };
      if (!ok && scoredAttempt) {
        x.wrong_details ??= [];
        x.wrong_details.push({
          question_id: body.question_id,
          word_id: word.id,
          word: displayEnglish(word.word),
          meaning: word.meaning,
          answer: str(submittedAnswer, 160),
          timed_out: !!timedOut,
          type: x.question.type,
          at: Date.now(),
          regraded: false
        });
        if (x.wrong_details.length > 200) x.wrong_details.splice(0, x.wrong_details.length - 200);
      }
      if (x.run_mode === 'test') {
        x.feedback = null;
        advancePractice(x, state);
        const result = practiceView(x, state);
        x.responses[body.question_id] = structuredClone(result);
        const responseKeys = Object.keys(x.responses);
        while (responseKeys.length > 3) delete x.responses[responseKeys.shift()];
        return result;
      }
      const result = practiceView(x, state);
      // Prepare the following question in the same persisted mutation. The
      // client can still show this answer's feedback, then switch instantly
      // without a second database round trip.
      if (body.prefetch_next === true && x.timer_mode !== 'question') {
        advancePractice(x, state);
        result.prefetched_next = practiceView(x, state);
      }
      x.responses[body.question_id] = structuredClone(result);
      const responseKeys = Object.keys(x.responses);
      while (responseKeys.length > 3) delete x.responses[responseKeys.shift()];
      return result;
    }
    if (path.endsWith('/next') && !x.finished && x.feedback) {
      if (x.timer_mode !== 'question' && Number(x.deadline || 0) && Date.now() >= x.deadline) finishPractice(x, state, true);
      else advancePractice(x, state);
    }
    if (path.endsWith('/finish') && !x.finished) {
      const expired = x.timer_mode !== 'question' && Number(x.deadline || 0) && Date.now() >= x.deadline;
      if (x.run_mode === 'test' && !expired && Number(x.score_total || 0) < Number(x.target || 0)) fail('실전 시험은 모든 문제를 완료해야 끝낼 수 있어요.', 409);
      finishPractice(x, state, expired);
    }
    return practiceView(x, state);
  }
  fail('요청한 기능을 찾을 수 없습니다.', 404);
}
function advancePractice(x, state) {
  const covered = !x.cover_all || (x.seen?.length || 0) >= x.words.length;
  const scoredDone = Number(x.score_total || 0) >= Number(x.target || 0);
  if (covered && scoredDone && (x.exam_style || !x.retry.length || x.total >= x.target + 12)) finishPractice(x, state, false, { natural: true });
  else nextPractice(x, state);
}
function nextPractice(x, state, preparePreview = true) {
  if (x.next_preview) {
    const preview = x.next_preview;
    x.question = preview.question;
    x.question_id = preview.question_id;
    x.question_is_retry = !!preview.is_retry;
    if (preview.is_retry) {
      const index = x.retry.findIndex(item => item.id === preview.question.word_id);
      if (index >= 0) x.retry.splice(index, 1);
    }
    x.feedback = null;
    x.seen ??= [];
    if (!x.seen.includes(preview.question.word_id)) x.seen.push(preview.question.word_id);
    x.next_preview = null;
    const passedAt = (x.passed || []).indexOf(preview.question.word_id);
    if (passedAt >= 0) x.passed.splice(passedAt, 1);
    startQuestionTimer(x, preview.question.type);
    if (preparePreview) prepareNextPreview(x, state);
    return;
  }
  const words = allBooks(state).flatMap(b => b.words).filter(w => x.words.includes(w.id));
  // V13.253 공용 단어장 단어는 id로 바로 찾는다(3,001개를 훑지 않음).
  for (const id of x.words) { const shared = sharedWordById(id); if (shared) words.push(shared); }
  // Every word of this practice was retired from its book: nothing left to ask.
  if (!words.length) { x.next_preview = null; finishPractice(x, state, false, { natural: true }); return; }
  x.seen ??= [];
  const unseen = x.cover_all ? words.filter(w => !x.seen.includes(w.id)) : [];
  const due = x.retry.findIndex(r => r.at <= x.total);
  let word, isRetry = false;
  if (unseen.length) {
    word = x.preserve_order
      ? unseen.sort((a, b) => x.words.indexOf(a.id) - x.words.indexOf(b.id))[0]
      : choosePracticeWord(unseen, state.mastery[x.student_id] || {}, { ...x, retry: [] });
  } else if (x.run_mode === 'test' && x.passed?.length && words.some(w => x.passed.includes(w.id))) {
    // V13.80: the words passed earlier come back, in the order they were passed.
    while (!word && x.passed.length) { const wid = x.passed.shift(); word = words.find(w => w.id === wid); }
  } else if (due >= 0) {
    const retry = x.retry.splice(due, 1)[0];
    word = words.find(w => w.id === retry.id);
    isRetry = true;
  } else word = choosePracticeWord(words, state.mastery[x.student_id] || {}, x);
  // V13.157 다시 낼 단어 · 넘긴 단어가 단어장에서 빠졌으면 다른 단어로.
  if (!word) { x.retry = x.retry.filter(r => words.some(w => w.id === r.id)); word = choosePracticeWord(words, state.mastery[x.student_id] || {}, { ...x, retry: [] }); isRetry = false; }
  if (!x.seen.includes(word.id)) x.seen.push(word.id);
  const mode = x.mode === 'mixed' ? shuffle(Object.keys(PRACTICE_TYPES).filter(k => k !== 'mixed'))[0] : x.mode;
  x.question = buildQuestion(word, mode, words, choiceOptions(state, word)); x.question_id = id(); x.question_is_retry = isRetry; x.feedback = null;
  startQuestionTimer(x, mode);
  if (preparePreview) prepareNextPreview(x, state);
}
function startQuestionTimer(x, mode) {
  if (x.timer_mode !== 'question') return;
  x.question_duration_sec = x.run_mode === 'test'
    ? Number(TEST_SECONDS_PER_QUESTION[mode] || TEST_SECONDS_PER_QUESTION[x.mode] || 15)
    : Number(PRACTICE_SECONDS_PER_QUESTION[mode] || PRACTICE_SECONDS_PER_QUESTION[x.mode] || 8);
  x.question_started_at = Date.now();
  x.question_deadline = x.question_started_at + x.question_duration_sec * 1000;
}
// Picks the following question before the current one is answered, so the
// client can show it without waiting for the save. The choice does not depend
// on the answer: a wrong answer is retried at total + 2, never immediately,
// and the answered word is excluded as `last`.
// Test mode: only while the next advance cannot end the test.
// Practice mode: always; the next advance may still finish the session
// (e.g. last retry answered correctly), in which case the preview is unused
// and the client, which predicts that case, waits for the server instead.
function prepareNextPreview(x, state) {
  x.next_preview = null;
  const test = x.run_mode === 'test';
  // 실전시험 still shows the next word while the answer saves; its countdown starts when the
  // server moves on (the client waits for that deadline).
  if ((x.timer_mode === 'question' && !test) || (test && Number(x.score_total || 0) + 1 >= Number(x.target || 0))) return;
  const preview = {
    ...x,
    seen: [...(x.seen || [])],
    passed: [...(x.passed || [])],
    retry: test ? [] : x.retry.map(item => ({ ...item })),
    next_preview: null,
    total: x.total + 1,
    last: test ? x.last : x.question?.word_id
  };
  nextPractice(preview, state, false);
  x.next_preview = { question: preview.question, question_id: preview.question_id, is_retry: !!preview.question_is_retry };
}
// Grading data for on-device feedback in practice (not test) mode. The same
// word + accepted meanings the server grades with; practice already reveals the
// answer in its feedback, so this only moves that moment earlier.
function localCheck(state, wordId) {
  const word = findWord(state, wordId);
  if (!word) return null;
  const graded = wordForGrade(state, word);
  return { word: graded.word, meaning: graded.meaning, accepted_meanings: graded.accepted_meanings || [] };
}
// 실전시험: an answer sent just before the countdown ended still counts while it travels.
const TEST_ANSWER_GRACE_MS = 1500;
function removePracticeTimer(x) {
  // V13.76: 실전시험 keeps its countdown for every word (practice has none since V13.26).
  if (!x || x.finished || x.run_mode === 'test') return x;
  x.timer_mode = 'none';
  x.deadline = null;
  x.question_deadline = null;
  x.question_duration_sec = 0;
  x.question_started_at = null;
  return x;
}

// V13.73: coins are paid only for a practice finished to its target (or ended by its own
// timer) with at least 60% of the answers right (STUDY_COINS in public/modules/rewards.js):
// quitting midway or tapping at random pays no coins. XP for right answers is kept either way.
const hadBonus = (sessions, label) => sessions.some(session => (session.reward_breakdown || []).some(item => item.label === label));
function practiceReward(x, state, endedAt, answeredCount, perfect, { complete = true, correct = answeredCount, event = null } = {}) {
  // Rewards follow answers actually given, not the requested target: finishing
  // an empty practice must not earn points or keep a streak alive.
  if (answeredCount <= 0) return { points: 0, breakdown: [] };
  if (!complete) return { points: 0, breakdown: [], note: '끝까지 풀지 않아 코인은 없어요. 경험치는 그대로 받아요.' };
  if (correct / answeredCount < STUDY_COINS.min_accuracy) return { points: 0, breakdown: [], note: `정답률 ${Math.round(STUDY_COINS.min_accuracy * 100)}% 이상이면 코인을 받아요. 경험치는 그대로 받아요.` };
  const scoreTotal = answeredCount;
  const previous = mySessions(state, x.student_id).filter(session => session.answered_count !== 0);
  const todayKey = dayKey(endedAt);
  const todaySessions = previous.filter(session => dayKey(session.created_at) === todayKey);
  // "First" means the first practice today that paid its bonus: a practice left midway
  // (no coins) does not use up the day's first-study or recommended-study bonus.
  const firstToday = !hadBonus(todaySessions, '오늘 첫 학습');
  const breakdown = [];
  const add = (label, points) => { if (points > 0) breakdown.push({ label, points }); };

  const C = STUDY_COINS;
  const completion = scoreTotal >= 30 ? C.t30 : scoreTotal >= 20 ? C.t20 : scoreTotal >= 10 ? C.t10 : Math.max(1, Math.ceil(scoreTotal / 3));
  add('학습 완료', completion);
  if (perfect && scoreTotal >= 10) add('100점', C.perfect);
  // Once a day: doing the recommended study again is welcome but pays no second bonus.
  if (x.daily_quest && !hadBonus(todaySessions, '오늘 추천 학습')) add('오늘 추천 학습', C.daily);
  if (firstToday) add('오늘 첫 학습', C.first);

  if (firstToday) {
    const student = state.profiles.find(item => item.id === x.student_id);
    const projected = growthFor([...previous, { created_at: endedAt, total: scoreTotal, xp: 0, best_combo: 0 }], guardDayKeys(previous, student?.streak_guard, endedAt)).streak;
    if (projected === 3) add('3일 연속 학습', C.streak3);
    if (projected === 7) add('7일 연속 학습', C.streak7);
  }

  // V13.142 학습 보상 이벤트(server/reward-events.mjs): 끝난 시각(서버 시간)에 걸린 이벤트만, 기본 코인에 배율을 곱한다.
  const base = breakdown.reduce((sum, item) => sum + item.points, 0);
  const boost = eventCoins(event, base, C.cap);
  if (boost.line) breakdown.push(boost.line);
  const raw = base + boost.bonus;
  const earnedToday = todaySessions.reduce((sum, session) => sum + Number(session.reward_points || 0), 0);
  const available = Math.max(0, boost.cap - earnedToday);
  const points = Math.min(raw, available);
  if (points < raw) breakdown.push({ label: '일일 보상 한도 적용', points: points - raw });
  return { points, breakdown };
}

// V13.263 답 상세(answer_records)는 최근 500개만 남긴다. 500문제가 넘는 연습에서 앞에 푼 답을 미응답으로 세지 않게, 빠진 답은 점수 칸
// (score_total · score_correct)으로 센다.
function answerCounts(x, scoreTotal, scoreCorrect) {
  const records = x.answer_records || [];
  const answeredCount = Math.min(scoreTotal, Math.max(records.length, Number(x.score_total || 0)));
  const dropped = Math.max(0, answeredCount - records.length);
  const droppedCorrect = Math.min(dropped, Math.max(0, scoreCorrect - records.filter(item => item.correct).length));
  const wrongCount = records.filter(item => item.correct === false && !item.regraded && !item.timed_out).length + dropped - droppedCorrect;
  const timedOutCount = records.filter(item => item.timed_out && !item.regraded).length;
  return { answeredCount, wrongCount, unansweredCount: Math.max(0, scoreTotal - answeredCount) + timedOutCount };
}

// `natural`: the practice ended by itself (every word done). A practice closed by the
// student midway, by the 3-day clean-up or by a school change pays no coins.
// `staleAt`: closed by the 3-day clean-up; the record is dated at the last answer.
function finishPractice(x, state, autoSubmitted = false, { natural = false, staleAt = 0 } = {}) {
  const finalizedAt = Date.now();
  const endedAt = staleAt ? Math.min(finalizedAt, Math.max(Number(x.started_at || 0), Number(staleAt))) : autoSubmitted && Number(x.deadline || 0) ? Math.min(finalizedAt, Number(x.deadline)) : finalizedAt;
  x.finished = true;
  x.ended_at = endedAt;
  x.finalized_at = finalizedAt;
  x.finished_at = endedAt;
  x.auto_submitted = !!autoSubmitted;
  const scoreTotal = Math.max(1, Number(x.target || 0));
  const scoreCorrect = Math.min(scoreTotal, Number(x.score_correct || 0));
  const score = Math.round(scoreCorrect / scoreTotal * 100);
  const answerRecords = (x.answer_records || []).map(item => ({ ...item }));
  const { answeredCount, wrongCount, unansweredCount } = answerCounts(x, scoreTotal, scoreCorrect);
  const perfect = score === 100 && wrongCount === 0 && unansweredCount === 0;
  // A timer that ran out counts as finished only with at least half of the words answered.
  const complete = !staleAt && (natural || answeredCount >= scoreTotal || (autoSubmitted && answeredCount * 2 >= scoreTotal));
  // V13.142: the event in effect when the practice ended (server time). Coins: see practiceReward.
  // 경험치 goes up only for a practice finished to its end (a practice left midway keeps its own 경험치).
  const student = state.profiles.find(item => item.id === x.student_id);
  const event = answerRecords.length ? activeEventFor(state, student, endedAt) : null;
  const reward = practiceReward(x, state, endedAt, answeredCount, perfect, { complete, correct: scoreCorrect, event });
  // V13.173 끝난 연습만 한 줄(답마다 쓰는 빠른 길에는 쓰지 않는다). 정리로 닫는 연습(staleAt)은 남기지 않는다.
  if (student && !staleAt && answerRecords.length) logActivity(student, x.run_mode === 'test' ? 'test' : 'practice', `${x.run_mode === 'test' ? '실전시험' : '연습'} ${answeredCount}문제 · ${score}점`, endedAt);
  const xpBonus = complete ? eventXp(event, Number(x.xp || 0)) : 0;
  const eventCoin = (reward.breakdown || []).find(item => item.event)?.points || 0;
  x.xp = Number(x.xp || 0) + xpBonus;
  x.reward_points = reward.points;
  x.reward_breakdown = reward.breakdown;
  x.reward_note = reward.note || null;
  x.reward_event = event && (eventCoin || xpBonus) ? { id: event.id, name: event.name, multiplier: event.multiplier, coins: eventCoin, xp: xpBonus } : null;
  const rec = {
    id: x.id,
    student_id: x.student_id,
    assignment_id: x.assignment_id,
    division: x.division,
    school_id: x.school_id,
    school: x.school,
    grade: x.grade || null,
    daily_quest: !!x.daily_quest,
    range_codes: x.range_codes,
    mode: x.mode,
    run_mode: x.run_mode || 'practice',
    exam_style: !!x.exam_style,
    correct: scoreCorrect,
    total: scoreTotal,
    attempts_total: x.total,
    answered_count: answeredCount,
    score,
    wrong_count: wrongCount,
    unanswered_count: unansweredCount,
    perfect,
    xp: x.xp,
    pet_key: activePetKey(state, x.student_id),
    reward_points: reward.points,
    reward_breakdown: reward.breakdown,
    ...(reward.note ? { reward_note: reward.note } : {}),
    ...(x.reward_event ? { reward_event: x.reward_event } : {}),
    best_combo: x.best,
    duration_sec: Math.max(0, Math.round((endedAt - x.started_at) / 1000)),
    limit_sec: Number(x.duration_sec || 0),
    timer_mode: x.timer_mode || 'session',
    question_duration_sec: Number(x.question_duration_sec || 0),
    auto_submitted: !!x.auto_submitted,
    // V13.76 실전시험: how often and how long the student left the app, and whether that ended it.
    ...(x.run_mode === 'test' ? { leave_count: Number(x.leaves || 0), leave_ms: Number(x.leave_ms || 0), left_out: !!x.left_out, pass_count: Number(x.pass_count || 0) } : {}),
    ended_at: endedAt,
    finalized_at: finalizedAt,
    shared_to_teacher_at: x.shared_to_teacher_at || null,
    answer_records: answerRecords,
    word_ids: [...(x.words || [])],
    wrong_details: (x.wrong_details || []).map(item => ({ ...item })),
    created_at: endedAt
  };
  compactSession(rec);
  if (!state.sessions.some(s => s.id === rec.id)) state.sessions.push(rec);
  if (complete && student) repairStreak(state, student, endedAt);
  // V13.191 칭호 4탄 시험 범위: 끝난 연습마다 한 바퀴 · 모의고사 책 · 시험 전체 정복의 최고값을 남긴다(정복이 풀려도 칭호는 그대로).
  if (student?.role === 'student' && answerRecords.length) rememberRangeBest(student, studentRangeCounts(state, student));
  // V13.150: 끝까지 푼 연습(10문제 이상)은 낚시 미끼 1개.
  // V13.168 미끼 · 공의 하루 한도는 받는 지금(한국 날짜)으로 센다. 자정 전 마감 시험을 자정 뒤에 닫으면 어제로 되돌아가 하루 한도가 한 번 더 풀렸다.
  if (complete && student && answerRecords.length >= REEL.BAIT_MIN_PRACTICE && grantBait(student, finalizedAt)) x.bait = true;
  // V13.162: 같은 조건으로 펫 사냥 공 1개(하루 1번). 만점이면 가끔 좋은 공.
  if (complete && student && answerRecords.length >= HUNT.MIN_PRACTICE) { const ball = grantBall(student, 'practice', { lucky: perfect, now: finalizedAt }); if (ball) x.ball = ball; }
  // V13.181: 같은 조건으로 인형뽑기 집게권 1장(하루 1장).
  if (complete && student && answerRecords.length >= CLAW.MIN_PRACTICE && grantClaw(student, 'practice', { now: finalizedAt })) x.claw_ticket = true;
  // V13.180: 같은 조건으로 10초 맞추기 한 판 더(하루 1번).
  if (complete && student && answerRecords.length >= TIMING.MIN_PRACTICE) grantTimingPlay(student, 'practice', finalizedAt);
  // V13.225: 같은 조건으로 펫 아레나 코인 판 입장권 1장(하루 3장, 보관 5장).
  if (complete && student && answerRecords.length >= ARENA.TICKET_PRACTICE && grantArenaTicket(student, 'practice', finalizedAt)) x.arena_ticket = true;
}
// V13.149 되살리기: 연속이 어제 끊겼으면(보호권이 없어서) 오늘 끝까지 푼 연습이 모두 REPAIR_NEED문제를 넘을 때 어제를 잇는다.
function repairStreak(state, p, now) {
  const sessions = mySessions(state, p.id);
  const offer = guardPlan(studyDayNums(sessions), p.streak_guard, now).repair;
  if (!offer) return false;
  const today = dayKey(now);
  const answered = sessions.filter(s => dayKey(s.created_at) === today && !s.reward_note).reduce((n, s) => n + Number(s.answered_count ?? s.total ?? 0), 0);
  if (answered < STREAK_GUARD.REPAIR_NEED) return false;
  const g = p.streak_guard ||= {};
  g.repairs = [...(g.repairs || []), { at: now, day: offer.day }].slice(-20);
  return true;
}
// V13.149 연속 학습 보호권 하나 받기. 이미 STREAK_GUARD.MAX장이면 받지 않는다(null).
function giveStreakGuard(state, p, src, now) {
  const sessions = mySessions(state, p.id);
  if (guardPlan(studyDayNums(sessions), p.streak_guard, now).held >= STREAK_GUARD.MAX) return null;
  const g = p.streak_guard ||= {};
  g.log = [...(g.log || []), { at: now, src }].slice(-STREAK_GUARD.LOG_KEEP);
  return guardView(sessions, g, now);
}
function practiceView(x, state) {
  const scoreTotal = Math.max(1, Number(x.target || 0));
  const scoreCorrect = Math.min(scoreTotal, Number(x.score_correct || 0));
  const score = Math.round(scoreCorrect / scoreTotal * 100);
  const hideTestScore = x.run_mode === 'test' && !x.finished;
  const practiceKeys = x.run_mode !== 'test' && x.timer_mode !== 'question';
  const answerRecords = x.answer_records || [];
  const { wrongCount, unansweredCount } = answerCounts(x, scoreTotal, scoreCorrect);
  const perfect = x.finished && score === 100 && wrongCount === 0 && unansweredCount === 0;
  return {
    id: x.id, school: x.school, mode: x.mode, run_mode: x.run_mode || 'practice', target: x.target,
    range_codes: x.range_codes || [], cover_all: !!x.cover_all, daily_quest: !!x.daily_quest, assignment_id: x.assignment_id || null,
    manual_selection: !!x.manual_selection, exam_style: !!x.exam_style, quest_mix: x.quest_mix || null, word_ids: [...(x.words || [])],
    covered: x.seen?.length || 0, total: x.total, correct: hideTestScore ? null : x.correct, score_total: x.finished ? scoreTotal : (x.score_total || 0), score_correct: hideTestScore ? null : scoreCorrect, score: hideTestScore ? null : score,
    xp: hideTestScore ? null : x.xp, reward_points: x.finished ? Number(x.reward_points || 0) : undefined, reward_breakdown: x.finished ? (x.reward_breakdown || []) : undefined, reward_note: x.finished ? (x.reward_note || null) : undefined, reward_event: x.finished ? (x.reward_event || null) : undefined, bait: x.finished ? !!x.bait : undefined, ball: x.finished ? (x.ball || null) : undefined, claw_ticket: x.finished ? !!x.claw_ticket : undefined, combo: hideTestScore ? null : x.combo, best: hideTestScore ? null : x.best,
    started_at: x.started_at, finished_at: x.finished_at || null, ended_at: x.ended_at || null, finalized_at: x.finalized_at || null, duration_sec: x.duration_sec, deadline: x.deadline,
    timer_mode: x.timer_mode || 'session', question_duration_sec: Number(x.question_duration_sec || 0), question_started_at: x.question_started_at || null, question_deadline: x.question_deadline || null,
    auto_submitted: !!x.auto_submitted,
    leaves: Number(x.leaves || 0), leave_ms: Number(x.leave_ms || 0), left_out: !!x.left_out,
    pass_count: Number(x.pass_count || 0), passed_left: (x.passed || []).length,
    revisit: !!(x.run_mode === 'test' && x.question && (x.passed_once || []).includes(x.question.word_id)),
    can_pass: !!(x.run_mode === 'test' && x.timer_mode !== 'question' && !x.finished && x.question && !(x.passed_once || []).includes(x.question.word_id) && Number(x.target || 0) - Number(x.score_total || 0) > 1),
    shared_to_teacher_at: x.shared_to_teacher_at || null,
    wrong_count: x.finished ? wrongCount : undefined,
    unanswered_count: x.finished ? unansweredCount : undefined,
    perfect: x.finished ? perfect : undefined,
    answer_records: x.finished ? answerRecords : undefined,
    wrong_details: x.finished ? (x.wrong_details || []) : undefined,
    question: publicQuestion(x.question), question_id: x.question_id, question_is_retry: !!x.question_is_retry,
    local_check: practiceKeys && !x.finished && !x.feedback && x.question ? localCheck(state, x.question.word_id) : undefined,
    next_preview: (hideTestScore || practiceKeys) && !x.finished
      ? (x.next_preview ? { question: publicQuestion(x.next_preview.question), question_id: x.next_preview.question_id, is_retry: !!x.next_preview.is_retry, ...(practiceKeys ? { local_check: localCheck(state, x.next_preview.question.word_id) } : {}) } : null)
      : undefined,
    feedback: hideTestScore ? null : x.feedback,
    finished: x.finished, retry_count: x.retry.length,
    // V13.163 성장 값은 끝났을 때만 계산한다. 답마다(답 결과 + 미리 받은 다음 문제로 두 번) 지난 기록 전체를 훑었는데
    // (8만 개에서 답 하나 약 15ms) 연습 중 화면은 이 값을 쓰지 않는다(홈 데이터의 stats를 쓴다).
    stats: x.finished ? growthFor(xpSessions(state, x.student_id)) : undefined, server_time: Date.now()
  };
}

// V13.131 검사용(server/storage-trim-check.mjs): 친구 목록 · 선생님 통계를 가볍게 바꾼 뒤 예전 계산과 같은지 비교한다.
export const lightCountsForCheck = { pointsAndPets, xpSessions, activePetOf, battleIndex, stats, battleFriends, dungeonFriends };
