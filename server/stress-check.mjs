import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { emptyState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { allBooks, service } from './service.mjs';
import { createMutationCoordinator } from './mutation-coordinator.mjs';
import { runDungeonLoadCheck } from './dungeon-load.mjs';
import { runPracticeLoad } from './practice-load.mjs';
import { runSaveLoad } from './save-load.mjs';
import { runTournamentLoad } from './tournament-load.mjs';
import { runSuites } from './run-suites.mjs';

const STUDENTS = 20;
const QUESTIONS = 30;
const PASSWORD = 'LoadStudent123!';

const assert = (condition, message) => {
  if (!condition) throw new Error('[stress-check] FAIL · ' + message);
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function runStressCheck() {
  const state = emptyState();
  const sharedHash = await passwordHash(PASSWORD);
  const school = state.schools.find(item => item.id === 'danwon-high');
  assert(school, '단원고 school exists');

  for (let index = 0; index < STUDENTS; index++) {
    state.profiles.push({
      id: 'load-student-' + index,
      username: 'load_student_' + index,
      display_name: 'LOAD ' + (index + 1),
      class_name: '고1A',
      role: 'student',
      division: 'high',
      school_id: school.id,
      school: school.name,
      active: true,
      avatar_key: 'dog',
      ranking_public: false,
      share_profile: false,
      password_hash: sharedHash,
      created_at: Date.now()
    });
  }

  const words = allBooks({ extraBooks: [] })
    .filter(book => book.school_id === school.id && (!book.grade || book.grade === '고1A'))
    .flatMap(book => book.words || []);
  const byRange = new Map();
  for (const word of words) {
    const code = String(word.range_code || '');
    if (!code) continue;
    if (!byRange.has(code)) byRange.set(code, new Set());
    byRange.get(code).add(word.id);
  }
  const rangeCodes = [];
  let scopedCount = 0;
  for (const [code, ids] of [...byRange.entries()].sort((a, b) => b[1].size - a[1].size)) {
    rangeCodes.push(code);
    scopedCount += ids.size;
    if (scopedCount >= QUESTIONS) break;
  }
  assert(scopedCount >= QUESTIONS, '30문제 이상 단어 범위를 확보');

  let persisted = structuredClone(state);
  let revision = 0;
  let writes = 0;
  const repo = {
    async read() { return { state: structuredClone(persisted), revision }; },
    async commit(nextState, expectedRevision) {
      await sleep(20);
      if (expectedRevision !== revision) throw Object.assign(new Error('revision conflict'), { status: 409 });
      persisted = structuredClone(nextState);
      revision += 1;
      writes += 1;
    }
  };

  const coordinator = createMutationCoordinator(repo, { state: structuredClone(state), revision: 0 }, {
    flushDelay: 120,
    retryDelay: 250
  });

  const loginStarted = performance.now();
  const logins = await Promise.all(Array.from({ length: STUDENTS }, (_, index) =>
    coordinator.durable(nextState => service(nextState, 'POST', '/login', {
      username: 'load_student_' + index,
      password: PASSWORD,
      role: 'student',
      division: 'high'
    }, null))
  ));
  const loginMs = Math.round(performance.now() - loginStarted);
  const tokens = logins.map(item => item._cookie);
  assert(tokens.every(Boolean), '20명 동시 로그인 토큰 발급');

  const startStarted = performance.now();
  let views = await Promise.all(tokens.map(token =>
    coordinator.durable(nextState => service(nextState, 'POST', '/practice/start', {
      school: '단원고',
      range_codes: rangeCodes,
      mode: 'eng2mean',
      target: QUESTIONS,
      run_mode: 'practice',
      exam_style: true
    }, token))
  ));
  const startMs = Math.round(performance.now() - startStarted);
  assert(views.length === STUDENTS && views.every(view => view.target === QUESTIONS && !view.finished), '20명 30문제 시험 동시 시작');

  const answerStarted = performance.now();
  for (let round = 0; round < QUESTIONS; round++) {
    const responses = await Promise.all(views.map((view, index) => {
      assert(view && !view.finished && view.question_id, `${round + 1}번째 라운드 질문 상태 유효`);
      const answer = Array.isArray(view.question?.options) && view.question.options.length ? view.question.options[0] : '__load_answer__';
      return coordinator.durable(nextState => service(nextState, 'POST', `/practice/${view.id}/answer`, {
        question_id: view.question_id,
        answer,
        prefetch_next: true
      }, tokens[index]));
    }));
    views = responses.map(response => response.prefetched_next || response);
  }
  const answerMs = Math.round(performance.now() - answerStarted);

  assert(views.every(view => view.finished === true && Number(view.score_total) === QUESTIONS), '20명 모두 30문제에서 정확히 완료');
  await coordinator.flush();

  const finalState = coordinator.current().state;
  const sessions = finalState.sessions.filter(item => String(item.student_id || '').startsWith('load-student-'));
  assert(sessions.length === STUDENTS, '20명 결과 세션 모두 저장');
  assert(sessions.every(item => Number(item.total) === QUESTIONS && Number(item.score_total || item.total) === QUESTIONS), '모든 결과가 30문제로 저장');
  assert(sessions.every(item => Array.isArray(item.answer_records) && item.answer_records.length === QUESTIONS), '모든 학생의 30개 답안 기록 저장');
  assert(finalState.profiles.filter(item => String(item.id).startsWith('load-student-')).length === STUDENTS, '20명 계정 유지');
  assert(finalState.tokens.filter(item => String(item.user_id).startsWith('load-student-')).length === STUDENTS, '20명 로그인 세션 유지');
  assert(finalState.practices.filter(item => String(item.student_id).startsWith('load-student-') && !item.finished).length === 0, '완료 후 진행 중 시험이 남지 않음');

  const totalMs = loginMs + startMs + answerMs;
  const answers = STUDENTS * QUESTIONS;
  const answersPerSecond = Math.round(answers / Math.max(0.001, answerMs / 1000));
  console.log(`[stress-check] PASS · students=${STUDENTS} questions=${QUESTIONS} answers=${answers} login=${loginMs}ms start=${startMs}ms answers=${answerMs}ms total=${totalMs}ms throughput≈${answersPerSecond}/s writes=${writes}`);
  await coordinator.close();
  return { ok: true, students: STUDENTS, questions: QUESTIONS, answers, loginMs, startMs, answerMs, totalMs, answersPerSecond, writes };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // V13.128 던전: 한 반(10파티)과 여러 반(40파티)이 한꺼번에 방을 열고 결과를 보고할 때.
  // V13.155 반 전체 연습(40명 · 9MB · 저장 1.5초 모으기): 답 하나가 저장 모으기를 기다리지 않는다(예전 p50 약 2.6초).
  const practiceLoad = () => runPracticeLoad().then(r => {
    assert(r.stateKB > 8500 && r.answers === 240 && r.answer.p95 < 500 && r.writes < 120, `반 전체 연습 답 p95 ${r.answer.p95}ms (500ms 아래여야), 저장 ${r.writes}번`);
    console.log(`[practice-load] PASS · ${r.stateKB}KB · 학생 40명 답 ${r.answers}개 · 답 p50 ${r.answer.p50}ms · p95 ${r.answer.p95}ms · max ${r.answer.max}ms · 저장 ${r.writes}번`);
  });
  // V13.168 실제 로컬 저장소(9MB)에서 연습 20명 · 몬스터 사냥 10명 · 낚시 10명이 함께, 그리고 한 달 지난 연습 기록 자동 정리 전후.
  // 예전(v13.167, 같은 컴퓨터): 사냥 p95 약 4.6초 · 낚시 p95 약 4.7초 · 저장 한 번 p50 약 104ms.
  const saveLoad = () => runSaveLoad().then(r => {
    const line = x => `${x.kb}KB · 연습 답 p95 ${x.answer.p95}ms · 사냥 p95 ${x.hunt.p95}ms · 낚시 p95 ${x.reel.p95}ms · 저장 한 번 p50 ${x.commit.p50}ms · p95 ${x.commit.p95}ms (${x.commits}번)`;
    for (const x of [r.before, r.after]) {
      assert(x.errors === 0 && x.answer.p95 < 500 && x.hunt.p95 < 1500 && x.reel.p95 < 1500 && x.answer.n > 50 && x.hunt.n > 50 && x.reel.n > 50, `저장 부하: ${line(x)} (연습 답 0.5초 · 사냥 · 낚시 1.5초 아래, 500 없음)`);
    }
    // V13.216 자동 정리(지우기) 대신 보관 표로 옮기기: 한 차례(300개)가 0.5초 아래여야 한다(그동안 다른 학생이 기다린다).
    assert(r.after.kb < r.before.kb * 0.8 && r.trim.sessions > 0 && r.frozenRetries === 0 && r.trim.slowest_ms < 500, `보관으로 옮긴 뒤 상태가 줄어야 한다(${r.before.kb}KB → ${r.after.kb}KB), 한 차례 최대 ${r.trim.slowest_ms}ms, 얼린 기록 다시 하기 ${r.frozenRetries}번`);
    console.log(`[save-load] PASS · 옮기기 전 ${line(r.before)}`);
    console.log(`[save-load] PASS · 옮긴 뒤 ${line(r.after)} · 보관으로 옮기기 ${r.trim.runs}번 ${r.trim.ms}ms(한 차례 최대 ${r.trim.slowest_ms}ms) · 기록 ${r.trim.sessions}개 · 보관 ${r.trim.kb}KB`);
  });
  // V13.212 야차 대회 날(운영 13.5MB 구성): 대회 32명 16판 + 기다리는 동안 놀이터 + 연습 8명 + 대진표 · 초대 확인.
  // 예전(v13.210, 같은 컴퓨터): 놀이터 보기 p95 약 0.9~1.2초 · ping p95 약 1.1초 · 대회 판 열기 p95 약 1.2초 · 결과 보고 p95 약 1.0초.
  // V13.216 같은 부하를 지난 기록 답 상세를 보관으로 다 옮긴 상태에서도 잰다(상한은 같다).
  const tournamentLoad = (archived = false) => runTournamentLoad({ level: 'ok', archived }).then(r => {
    const p95 = key => r[key]?.p95 ?? Infinity;
    const line = `놀이터 보기 p95 ${Math.max(p95('POST /claw/home'), p95('POST /reel/guide'))}ms · 사냥 첫 화면 p95 ${p95('POST /hunt/home')}ms · ping p95 ${p95('POST /timing/ping')}ms · 대회 판 열기 p95 ${p95('대회 판 열기')}ms · 참가 p95 ${p95('대회 판 참가')}ms · 결과 보고 p95 ${p95('결과 보고')}ms · 펫 대행진 끝 p95 ${p95('POST /runner/finish')}ms · 도전 순위 GET p95 ${p95('GET /runner/daily')}ms · 반 보스 GET p95 ${p95('GET /runner/raid')}ms · 연습 답 p95 ${p95('연습 답(빠른 길)')}ms · 홈 p95 ${p95('홈 새로고침(GET)')}ms`;
    assert(r.errors === 0 && r.frozenRetries === 0 && p95('POST /claw/home') < 150 && p95('POST /reel/guide') < 150 && p95('POST /timing/ping') < 50 && p95('POST /hunt/home') < 700
      && p95('POST /runner/finish') < 400 && p95('GET /runner/daily') < 400 && p95('GET /runner/raid') < 400 && p95('대회 판 열기') < 900 && p95('대회 판 참가') < 900 && p95('결과 보고') < 900 && p95('연습 답(빠른 길)') < 300 && r['결과 보고'].n === 16,
      `대회 + 놀이터 부하: ${line} (오류 ${r.errors})`);
    console.log(`[tournament-load] PASS · ${archived ? '보관으로 옮긴 뒤 · ' : ''}${r.kb}KB · ${line} · 저장 ${r.commits}번`);
  });
  runSuites('check:load', [
    ['연습 20명', runStressCheck],
    ['반 전체 연습', practiceLoad],
    ['대회 + 놀이터', () => tournamentLoad(false)],
    ['대회 + 놀이터(보관 뒤)', () => tournamentLoad(true)],
    ['저장 부하', saveLoad],
    ['던전 10파티', () => runDungeonLoadCheck({ parties: 10 })],
    ['던전 40파티', () => runDungeonLoadCheck({ parties: 40 })]
  ]);
}
