// V13.252 선생님 "전체 보기"(GET /api/teacher/overview). 선생님이 맡은 모든 학교(중등 + 고등)를 한 번에 본다.
// 선생님 첫 화면(/bootstrap)은 지금 고른 학교 하나만 보내므로, 전체 보기는 가벼운 요약만 따로 보낸다.
//   - schools: 학교마다 한 줄(학생 수 · 오늘 공부 · 이번 주 맞힌 단어 · 평균 정답률 · 처리할 일).
//   - students: 학생마다 표에 쓰는 칸만(이름 · 학교 · 반 · 최근 활동 · 오늘 · 이번 주 · 정답률).
//   - totals: 학교 줄의 합(전체 숫자 = 학교별 합).
// 숫자는 학교 하나를 고른 화면(public/modules/teacher.js todayNumbers)과 같은 기준으로 센다:
//   오늘 공부 = 오늘 연습 · 오늘 시험 응시 · 오늘 어법 학습 · 오늘 활동(active_at) 중 하나라도 있는 활성 학생,
//   이번 주 맞힌 단어 = 활성 학생 stats.week_correct 합(같은 부의 전 학교 연습 포함),
//   평균 정답률 = 연습한 활성 학생 stats.accuracy(최근 20판) 평균,
//   처리할 일 = 검토 대기 이의제기 + 최근 7일 새 가입 + 오늘 끝난 실전시험.
// 보기 전용 GET이고 아무것도 쓰지 않는다. 전체 기록을 훑으므로 선생님마다 1분 캐시를 둔다(docs/performance-rules.md 1 · 4번).
import { hasNotes } from './student-notes.mjs';
const DAY = 86400000;
export const OVERVIEW_CACHE_MS = 60000, OVERVIEW_CACHE_MAX = 50;
const cache = new Map();
export const clearOverviewCache = () => cache.clear();

const recentAccuracy = list => {
  const recent = list.sort((a, b) => b.created_at - a.created_at).slice(0, 20);
  const total = recent.reduce((n, s) => n + Number(s.total || 0), 0), correct = recent.reduce((n, s) => n + Number(s.correct || 0), 0);
  return total ? Math.round(correct / total * 100) : 0;
};

// deps: { schools: 선생님이 맡은 학교(중등 먼저, sort_order 순), sameSchool, dayKey, weekStart(now) → { start, end }, lastActiveAt }
export function teacherOverview(state, teacher, deps, now = Date.now()) {
  const today = deps.dayKey(now);
  const key = `${teacher.id}|${deps.schools.map(s => s.id).join(',')}|${today}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < OVERVIEW_CACHE_MS) return hit.value;
  const value = computeOverview(state, deps, now, today);
  cache.set(key, { at: now, value });
  if (cache.size > OVERVIEW_CACHE_MAX) cache.delete(cache.keys().next().value);
  return value;
}

function computeOverview(state, { schools, sameSchool, dayKey, weekStart, lastActiveAt, coinExtra = null }, now, today) {
  const week = weekStart(now), signupFrom = now - 7 * DAY;
  const rows = new Map(); // 학생 id → 계산 칸
  const bySchool = new Map(schools.map(s => [s.id, { school: s, students: [] }]));
  for (const x of state.profiles) {
    if (x.role !== 'student' || x.preview_owner_id) continue;
    const school = schools.find(s => s.division === x.division && sameSchool(x, s));
    if (!school) continue;
    const r = { p: x, school, today: false, today_total: 0, week_correct: 0, week_total: 0, week_count: 0, practice_count: 0, stat: [], last: 0, tests_today: 0, wd: [0, 0, 0, 0, 0, 0, 0], wt: 0, ws: 0, rp: 0 };
    rows.set(x.id, r);
    bySchool.get(school.id).students.push(r);
  }
  // 연습 기록 한 번 훑기. 학교 기록(그 학교에서 한 것)과 통계 기록(그 학생이 다닌 전 학교, 선생님 첫 화면 statSessions와 같음).
  for (const s of state.sessions) {
    const r = rows.get(s.student_id);
    if (!r) continue;
    r.rp += Number(s.reward_points || 0); // V13.260 코인(연습 보상)은 학교 · 부와 상관없이 그 학생의 모든 연습
    // V13.263 부를 넘어 옮긴 학생(예비중1 → 중1)의 옛 부 기록도 통계에 넣는다. 실전시험 수 · 점수만 지금 학교 것.
    const own = s.division === r.school.division && sameSchool(s, r.school);
    if (!own && !s.school_id) continue;
    const t = Number(s.created_at || 0), isToday = dayKey(t) === today;
    if (t > r.last) r.last = t;
    if (isToday) r.today = true;
    if (t >= week.start) { r.week_count++; r.week_total += Number(s.total || 0); }
    if (own) {
      if (isToday && s.run_mode === 'test') r.tests_today++;
      // V13.259 "오늘" 아래 숫자: 이번 주 실전시험(그 학교에서 한 것) 수 · 점수 합.
      if (t >= week.start && t < week.end && s.run_mode === 'test') { r.wt++; r.ws += Number(s.score ?? (s.total ? Math.round(s.correct / s.total * 100) : 0)); }
    }
    r.practice_count++;
    r.stat.push(s);
    if (isToday) r.today_total += Number(s.total || 0);
    if (t >= week.start && t < week.end) { r.week_correct += Number(s.correct || 0); r.wd[Math.min(6, Math.floor((t - week.start) / DAY))] += Number(s.correct || 0); }
  }
  // 시험 응시(그 학교 시험) · 어법 학습 · 활동 시각.
  const examSchool = new Map(state.exams.map(e => [e.id, e]));
  for (const a of state.examAttempts || []) {
    const r = rows.get(a.student_id), e = examSchool.get(a.exam_id);
    if (!r || !e || e.division !== r.school.division || !sameSchool(e, r.school)) continue;
    const t = Number(a.submitted_at || a.started_at || 0);
    if (t > r.last) r.last = t;
    if (dayKey(t) === today) r.today = true;
  }
  for (const r of rows.values()) {
    for (const item of Object.values(state.grammarProgress?.[r.p.id] || {})) {
      const t = Number(item?.updated_at || 0);
      if (t > r.last) r.last = t;
      if (t && dayKey(t) === today) r.today = true;
    }
    const active = Number(lastActiveAt(r.p) || 0);
    if (active > r.last) r.last = active;
    if (active && dayKey(active) === today) r.today = true;
    r.accuracy = recentAccuracy(r.stat);
    // V13.260 학생 표 "코인" 열: 지금 가진 코인(학생 화면 지갑과 같은 값). 연습 보상 합은 위에서 한 번 훑으며 모았고,
    // 나머지(보너스 · 대회 상금 · 대결 · 쓴 코인)는 서비스가 학생 한 명 칸만 보고 더한다(coinExtra, 대결은 한 번 나눈 표).
    r.coins = coinExtra ? Math.max(0, r.rp + Number(coinExtra(r.p) || 0)) : null;
    r.stat = null;
  }
  const pendingBySchool = new Map();
  for (const d of state.meaningDisputes || []) if (d.status === 'pending') pendingBySchool.set(`${d.school_id}|${d.division}`, (pendingBySchool.get(`${d.school_id}|${d.division}`) || 0) + 1);
  const schoolRows = [...bySchool.values()].map(({ school, students }) => {
    const active = students.filter(r => r.p.active);
    const practiced = active.filter(r => r.practice_count > 0);
    return {
      id: school.id, name: school.name, division: school.division,
      students: active.length,
      today: active.filter(r => r.today).length,
      week_correct: active.reduce((n, r) => n + r.week_correct, 0),
      accuracy: practiced.length ? Math.round(practiced.reduce((n, r) => n + r.accuracy, 0) / practiced.length) : 0,
      disputes: pendingBySchool.get(`${school.id}|${school.division}`) || 0,
      signups: students.filter(r => r.p.self_signup && Number(r.p.created_at || 0) >= signupFrom).length,
      tests: students.reduce((n, r) => n + r.tests_today, 0)
    };
  });
  const sum = key => schoolRows.reduce((n, s) => n + s[key], 0);
  const practicedAll = [...rows.values()].filter(r => r.p.active && r.practice_count > 0);
  const totals = {
    students: sum('students'), today: sum('today'), week_correct: sum('week_correct'),
    accuracy: practicedAll.length ? Math.round(practicedAll.reduce((n, r) => n + r.accuracy, 0) / practicedAll.length) : 0,
    disputes: sum('disputes'), signups: sum('signups'), tests: sum('tests')
  };
  const students = [...rows.values()].map(r => ({
    id: r.p.id, name: r.p.display_name, username: r.p.username, school_id: r.school.id, class_name: r.p.class_name || '',
    active: !!r.p.active, avatar_key: r.p.avatar_key || null, last: r.last || 0, today: r.today, today_total: r.today_total,
    week_total: r.week_total, week_count: r.week_count, accuracy: r.accuracy, practice_count: r.practice_count,
    // V13.259 오늘 화면 숫자: 이번 주 맞힌 단어(합 · 요일별) · 이번 주 실전시험 수 · 점수 합(학교 · 반 칩으로 화면이 더한다).
    week_correct: r.week_correct, ...(r.week_correct ? { wd: r.wd } : {}), ...(r.coins !== null ? { coins: r.coins } : {}), ...(r.wt ? { wt: r.wt, ws: r.ws } : {}),
    ...(r.p.self_signup && Number(r.p.created_at || 0) >= signupFrom ? { new: true } : {}),
    ...(hasNotes(state, r.p.id) ? { memo: true } : {}) // V13.277 메모 있음 표시만(글은 상세 창을 열 때)
  }));
  return { schools: schoolRows, totals, students, week_start: week.start, at: now };
}
