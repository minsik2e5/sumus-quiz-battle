// V13.261 선생님 화면 2.0 ④ 결과: 시험 · 과제별 목록과 고른 시험 한 개의 내용(보기 전용 GET).
//
//   GET /api/teacher/results?school=<학교 id | all>      왼쪽 목록(이번 주 · 지난주)
//   GET /api/teacher/results?school=…&older=1&page=0     이전 시험 · 과제(지난주보다 먼저 끝난 것, RESULTS_OLDER_PAGE개씩, V13.264)
//   GET /api/teacher/results/<id>                          오른쪽 내용(응시 · 평균 · 반 평균 흐름 최근 6번 · 많이 틀린 단어 · 결과표)
//
// 목록에 오는 것 세 가지(모두 맡은 학교 것만):
//   exam  선생님이 만든 실전시험(state.exams) — 결과는 응시 기록(state.examAttempts)
//   asg   선생님이 낸 연습 과제(state.assignments) — 결과는 그 과제로 한 연습 기록(state.sessions assignment_id)
//   self  학생이 스스로 본 실전시험(연습 기록 run_mode 'test'): 같은 학교 · 같은 반 · 같은 범위 · 같은 주를 한 줄로 묶는다
//         ("24번 실전시험 · 단원고 고1A"). 결과 화면에서 가장 많이 쓰는 것이 이것이다.
//
// 렉 방지(docs/performance-rules.md):
//   - 보기 전용 GET만 있다. 상태에 아무것도 쓰지 않는다(새 데이터 묶음 없음).
//   - 반 평균 흐름 · 많이 틀린 단어는 쓰기 요청에서 만들지 않고, 이 GET에서 계산해 선생님마다 1분 캐시(50개 상한)에 둔다.
//   - 많이 틀린 단어는 메인 상태에 남아 있는 답 상세(wrong_details, 일주일 안 기록)만 센다. 보관으로 옮긴 기록(server/session-archive.mjs)은
//     읽지 않는다(그 기록 수를 details_missing으로 알려 준다).
//   - 목록 상한 RESULTS_LIST_MAX, 결과표 상한 RESULTS_ROWS_MAX(server/perf-budget.mjs RESPONSE_BUDGET_KB.teacher_results · teacher_result_item).
import { attemptTotal } from './storage-trim.mjs';
import { meaningReviewCandidate } from './meaning-review.mjs';

const DAY = 86400000;
export const RESULTS_CACHE_MS = 60000, RESULTS_CACHE_MAX = 50;
export const RESULTS_LIST_MAX = 60;      // 목록 줄 상한(이번 주 + 지난주)
export const RESULTS_OLDER_PAGE = 30;    // 이전 시험 · 과제 한 쪽
export const RESULTS_ROWS_MAX = 120;     // 결과표 줄 상한(응시 + 미응시)
export const RESULTS_TREND = 6;          // 반 평균 흐름: 최근 6번
export const RESULTS_WRONG_TOP = 8;      // 많이 틀린 단어: 위에서 8개
const ALL_CLASSES = '__ALL__';
const cache = new Map();
export const clearResultsCache = () => cache.clear();

function cached(key, now, make) {
  const hit = cache.get(key);
  if (hit && now - hit.at < RESULTS_CACHE_MS) return hit.value;
  const value = make();
  cache.set(key, { at: now, value });
  if (cache.size > RESULTS_CACHE_MAX) cache.delete(cache.keys().next().value);
  return value;
}

export const endedAt = s => Number(s.ended_at || s.created_at || 0);
export const scoreOf = s => Number.isFinite(Number(s.score)) ? Number(s.score) : (Number(s.total) ? Math.round(Number(s.correct || 0) / Number(s.total) * 100) : 0);
const avgOf = list => list.length ? Math.round(list.reduce((n, x) => n + x, 0) / list.length) : null;
const codesKey = codes => [...new Set((codes || []).map(String))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join(',');
// V13.264 아직 시작 시간이 안 된 시험(예정). 예전에는 "오늘 끝남"으로 보였다.
const isUpcoming = (e, now) => Number(e.available_at || 0) > now;
// V13.264 선생님이 볼 뜻쓰기 유사 답안 수: exam-admin.mjs pendingReviewCount와 같은 규칙(그 파일이 이 파일을 불러 쓰므로 여기서 센다).
const reviewCount = (a, exam) => exam.exam_type === 'write_meaning' && Array.isArray(a.details)
  ? a.details.filter(d => !d.correct && !d.reviewed_at && meaningReviewCandidate(d.answer, d.meaning)).length : 0;
export const isSelfTest = s => s.run_mode === 'test' && !s.assignment_id;
// 기록의 반: 기록에 적힌 반(grade), 없으면(옛 기록) 학생의 지금 반.
const classOfRecord = state => { let map = null; return s => s.grade || (map ??= new Map((state.profiles || []).map(p => [p.id, p.class_name || '']))).get(s.student_id) || ''; };

// ---------- 묶음 이름(id) ----------
// exam~<시험 id> · asg~<과제 id> · self~<학교 id>~<반>~<범위>~<주 시작 ms>
export function selfKey(schoolId, grade, codes, week) { return ['self', schoolId, grade || '', codesKey(codes), String(week)].join('~'); }
function parseKey(id) {
  const parts = String(id || '').split('~');
  if (parts[0] === 'exam' && parts[1]) return { kind: 'exam', id: parts[1] };
  if (parts[0] === 'asg' && parts[1]) return { kind: 'asg', id: parts[1] };
  if (parts[0] === 'self' && parts.length === 5 && parts[1] && Number.isFinite(Number(parts[4]))) return { kind: 'self', school_id: parts[1], grade: parts[2], codes: parts[3], week: Number(parts[4]) };
  return null;
}

// deps: { schools(맡은 학교 목록) · weekStart(now) → { start } · sameSchool(record, school) }
function schoolOfRecord(schools, record, sameSchool) { return schools.find(s => record.school_id === s.id) || schools.find(s => sameSchool(record, s)) || null; }

// ---------- 목록 ----------
export function resultsList(state, teacher, deps, query = {}, now = Date.now()) {
  const scope = String(query.school || '').slice(0, 80);
  const schools = scope === 'all' || !scope ? deps.schools : deps.schools.filter(s => s.id === scope);
  const key = `list|${teacher.id}|${schools.map(s => s.id).join(',')}|${deps.weekStart(now).start}`;
  if (query.older) {
    const page = Math.max(0, Math.min(1000, Math.floor(Number(query.page) || 0)));
    return cached(`${key}|older|${page}`, now, () => computeOlder(state, schools, deps, page, now));
  }
  return cached(key, now, () => computeList(state, schools, deps, now));
}

// 목록 한 줄: 선생님 시험 · 과제(이번 주 · 지난주 목록과 이전 목록이 같이 쓴다).
function examRow(e, school, attempts, now, week) {
  const latest = latestBy(attempts, a => a.student_id, a => Number(a.submitted_at || 0));
  const at = Math.min(Number(e.due_at || now), now), upcoming = isUpcoming(e, now);
  return { id: `exam~${e.id}`, kind: 'exam', title: e.title, school_id: school.id, class_name: e.class_name, range_codes: e.range_codes || [],
    at, week, live: e.active !== false && !upcoming && Number(e.due_at || 0) > now, ...(upcoming ? { upcoming: true, start_at: Number(e.available_at) } : {}), taken: latest.size, avg: avgOf([...latest.values()].map(a => Number(a.score || 0))) };
}
function asgRow(a, school, sessions, now, week) {
  const by = new Map(); for (const s of sessions) if (Number(s.total)) by.set(s.student_id, (by.get(s.student_id) || 0) + Number(s.total || 0));
  return { id: `asg~${a.id}`, kind: 'asg', title: a.title, school_id: school.id, class_name: a.class_name, range_codes: a.range_codes || [], at: Math.min(Number(a.due_at || now), now), week,
    live: a.active !== false && Number(a.due_at || 0) > now, taken: by.size, avg: null, target: Number(a.target_questions || 0), done: [...by.values()].filter(n => n >= Number(a.target_questions || 0)).length };
}
// V13.264 이전 시험 · 과제: 지난주보다 먼저 끝난 것. 그 쪽에 나오는 것만 응시 기록을 센다.
const isOlder = (x, last) => Number(x.due_at || 0) < last;
function computeOlder(state, schools, { weekStart, sameSchool }, page, now) {
  const last = weekStart(now).start - 7 * DAY;
  const pick = (list, kind) => (list || []).filter(x => isOlder(x, last)).map(x => ({ kind, x, school: schoolOfRecord(schools, x, sameSchool) })).filter(r => r.school);
  const all = [...pick(state.exams, 'exam'), ...pick(state.assignments, 'asg')].sort((a, b) => Number(b.x.due_at || 0) - Number(a.x.due_at || 0));
  const shown = all.slice(page * RESULTS_OLDER_PAGE, (page + 1) * RESULTS_OLDER_PAGE);
  const byOwner = new Map(shown.map(r => [r.x.id, []]));
  for (const a of state.examAttempts || []) if (a.status === 'submitted') byOwner.get(a.exam_id)?.push(a);
  if (shown.some(r => r.kind === 'asg')) for (const s of state.sessions || []) if (s.assignment_id) byOwner.get(s.assignment_id)?.push(s);
  return { page, page_size: RESULTS_OLDER_PAGE, total: all.length, items: shown.map(r => (r.kind === 'exam' ? examRow : asgRow)(r.x, r.school, byOwner.get(r.x.id), now, 0)) };
}

function computeList(state, schools, { weekStart, sameSchool }, now) {
  const week = weekStart(now).start, last = week - 7 * DAY;
  const weekOf = at => at >= week ? week : last;
  const items = [];
  let older = 0;
  const mine = record => schoolOfRecord(schools, record, sameSchool);
  // 선생님 시험: 마감이 지난주 이후이거나 아직 진행 중.
  for (const e of state.exams || []) {
    const school = mine(e);
    if (!school) continue;
    if (isOlder(e, last)) { older++; continue; }
    const attempts = (state.examAttempts || []).filter(a => a.exam_id === e.id && a.status === 'submitted');
    items.push(examRow(e, school, attempts, now, weekOf(Math.min(Number(e.due_at || now), now))));
  }
  // 연습 과제: 마감이 지난주 이후.
  const asgs = (state.assignments || []).filter(a => mine(a) && (!isOlder(a, last) || (older++, false)));
  const asgIds = new Set(asgs.map(a => a.id));
  const asgSessions = new Map();
  // 학생 실전시험: 지난주 월요일부터 끝난 것만 한 번 훑는다.
  const groups = new Map(), gradeOf = classOfRecord(state);
  for (const s of state.sessions || []) {
    if (s.assignment_id && asgIds.has(s.assignment_id)) { const list = asgSessions.get(s.assignment_id) || []; list.push(s); asgSessions.set(s.assignment_id, list); continue; }
    if (!isSelfTest(s) || endedAt(s) < last || !Number(s.total)) continue;
    const school = mine(s);
    if (!school || (s.division && s.division !== school.division)) continue;
    const id = selfKey(school.id, gradeOf(s), s.range_codes, weekOf(endedAt(s)));
    const g = groups.get(id) || { id, kind: 'self', title: '', school_id: school.id, class_name: gradeOf(s), range_codes: [...new Set((s.range_codes || []).map(String))], at: 0, week: weekOf(endedAt(s)), live: false, rows: [] };
    g.at = Math.max(g.at, endedAt(s)); g.rows.push(s); groups.set(id, g);
  }
  for (const a of asgs) {
    items.push(asgRow(a, mine(a), asgSessions.get(a.id) || [], now, weekOf(Math.min(Number(a.due_at || now), now))));
  }
  for (const g of groups.values()) {
    const latest = latestBy(g.rows, s => s.student_id, endedAt);
    const { rows, ...rest } = g;
    items.push({ ...rest, taken: latest.size, avg: avgOf([...latest.values()].map(scoreOf)) });
  }
  items.sort((a, b) => b.at - a.at);
  return { week_start: week, last_week_start: last, total: items.length, older_total: older, items: items.slice(0, RESULTS_LIST_MAX) };
}

function latestBy(list, keyOf, timeOf) {
  const map = new Map();
  for (const x of list) { const k = keyOf(x), cur = map.get(k); if (!cur || timeOf(x) > timeOf(cur)) map.set(k, x); }
  return map;
}

// ---------- 고른 시험 한 개 ----------
// deps: 목록 deps + { profilesOf(school) → 그 학교 진짜 학생(미리보기 제외), disputesOf(sessionId) → 처리 전 이의제기 수 }
export function resultItem(state, teacher, deps, rawId, now = Date.now()) {
  const ref = parseKey(rawId);
  if (!ref) return null;
  const key = `item|${teacher.id}|${rawId}|${deps.weekStart(now).start}`;
  return cached(key, now, () => computeItem(state, deps, ref, rawId, now));
}

function computeItem(state, deps, ref, rawId, now) {
  const { schools, sameSchool, weekStart } = deps;
  const mine = record => schoolOfRecord(schools, record, sameSchool);
  let school, head, takers = [], targetsOf, trend, wrongFrom = [];
  if (ref.kind === 'exam') {
    const e = (state.exams || []).find(x => x.id === ref.id);
    school = e && mine(e);
    if (!school) return null;
    const upcoming = isUpcoming(e, now), live = e.active !== false && !upcoming && Number(e.due_at || 0) > now;
    head = { kind: 'exam', title: e.title, class_name: e.class_name, range_codes: e.range_codes || [], at: Math.min(Number(e.due_at || now), now), due_at: e.due_at, live, ...(upcoming ? { upcoming: true, start_at: Number(e.available_at) } : {}), exam_id: e.id,
      exam_type: e.exam_type, question_count: e.question_count, release_result: !!e.release_result };
    const attempts = (state.examAttempts || []).filter(a => a.exam_id === e.id && a.status === 'submitted');
    const latest = latestBy(attempts, a => a.student_id, a => Number(a.submitted_at || 0));
    const tries = countBy(attempts, a => a.student_id);
    takers = [...latest.values()].map(a => ({ student_id: a.student_id, score: Number(a.score || 0), correct: Number(a.correct || 0), total: attemptTotal(a),
      duration_sec: a.started_at && a.submitted_at ? Math.max(0, Math.round((a.submitted_at - a.started_at) / 1000)) : null, at: Number(a.submitted_at || 0),
      wrong: (a.details || []).filter(d => !d.correct).length, tries: tries.get(a.student_id) || 1, attempt_id: a.id, review: reviewCount(a, e), auto: !!a.auto_submitted }));
    wrongFrom = [...latest.values()].map(a => (a.details || []).filter(d => !d.correct).map(d => ({ word: d.word, meaning: d.meaning })));
    targetsOf = p => e.class_name === ALL_CLASSES || p.class_name === e.class_name;
    // 반 평균 흐름: 같은 학교 · 같은 대상의 선생님 시험(마감 순) 최근 6번.
    const same = (state.exams || []).filter(x => x.class_name === e.class_name && mine(x)?.id === school.id && Number(x.due_at || 0) <= Math.max(now, Number(e.due_at || 0)));
    trend = same.map(x => {
      const l = latestBy((state.examAttempts || []).filter(a => a.exam_id === x.id && a.status === 'submitted'), a => a.student_id, a => Number(a.submitted_at || 0));
      return { id: `exam~${x.id}`, label: x.title, at: Number(x.due_at || 0), avg: avgOf([...l.values()].map(a => Number(a.score || 0))) };
    }).filter(t => t.avg !== null || t.id === rawId);
  } else if (ref.kind === 'asg') {
    const a = (state.assignments || []).find(x => x.id === ref.id);
    school = a && mine(a);
    if (!school) return null;
    head = { kind: 'asg', title: a.title, class_name: a.class_name, range_codes: a.range_codes || [], at: Math.min(Number(a.due_at || now), now), due_at: a.due_at, live: a.active !== false && Number(a.due_at || 0) > now, target: Number(a.target_questions || 0) };
    const list = (state.sessions || []).filter(s => s.assignment_id === a.id && Number(s.total));
    const by = new Map();
    for (const s of list) {
      const cur = by.get(s.student_id) || { student_id: s.student_id, correct: 0, total: 0, duration_sec: 0, at: 0, wrong: 0, tries: 0, session_id: null };
      cur.correct += Number(s.correct || 0); cur.total += Number(s.total || 0); cur.duration_sec += Number(s.duration_sec || 0); cur.tries++;
      cur.wrong += Array.isArray(s.wrong_details) ? s.wrong_details.length : Math.max(0, Number(s.total || 0) - Number(s.correct || 0));
      if (endedAt(s) > cur.at) { cur.at = endedAt(s); cur.session_id = s.id; }
      by.set(s.student_id, cur);
    }
    takers = [...by.values()].map(x => ({ ...x, score: x.total ? Math.round(x.correct / x.total * 100) : 0 }));
    wrongFrom = list.map(s => Array.isArray(s.wrong_details) ? s.wrong_details : null);
    targetsOf = p => p.class_name === a.class_name;
    const same = (state.assignments || []).filter(x => x.class_name === a.class_name && mine(x)?.id === school.id && Number(x.due_at || 0) <= Math.max(now, Number(a.due_at || 0)));
    trend = same.map(x => {
      const ss = (state.sessions || []).filter(s => s.assignment_id === x.id && Number(s.total));
      const t = ss.reduce((n, s) => n + Number(s.total || 0), 0), c = ss.reduce((n, s) => n + Number(s.correct || 0), 0);
      return { id: `asg~${x.id}`, label: x.title, at: Number(x.due_at || 0), avg: t ? Math.round(c / t * 100) : null };
    }).filter(t => t.avg !== null || t.id === rawId);
  } else {
    school = schools.find(s => s.id === ref.school_id);
    if (!school) return null;
    const gradeOf = classOfRecord(state);
    const inGroup = s => isSelfTest(s) && Number(s.total) && (s.school_id === school.id || sameSchool(s, school)) && (!s.division || s.division === school.division) && gradeOf(s) === ref.grade;
    // 이 반의 학생 실전시험만 한 번 훑어서 이 묶음과 흐름(범위 · 주마다 한 점)을 같이 만든다.
    const groups = new Map();
    for (const s of state.sessions || []) {
      if (!inGroup(s)) continue;
      const k = selfKey(school.id, ref.grade, s.range_codes, weekStart(endedAt(s)).start);
      const g = groups.get(k) || { id: k, rows: [], at: 0, codes: [...new Set((s.range_codes || []).map(String))] };
      g.rows.push(s); g.at = Math.max(g.at, endedAt(s)); groups.set(k, g);
    }
    const g = groups.get(rawId);
    const list = g?.rows || [];
    const codes = g?.codes || ref.codes.split(',').filter(Boolean);
    head = { kind: 'self', title: '', class_name: ref.grade, range_codes: codes, at: g?.at || ref.week, live: false };
    const latest = latestBy(list, s => s.student_id, endedAt);
    const tries = countBy(list, s => s.student_id);
    takers = [...latest.values()].map(s => ({ student_id: s.student_id, score: scoreOf(s), correct: Number(s.correct || 0), total: Number(s.total || 0), duration_sec: Number.isFinite(Number(s.duration_sec)) ? Number(s.duration_sec) : null,
      at: endedAt(s), wrong: Number.isFinite(Number(s.wrong_count)) ? Number(s.wrong_count) : Math.max(0, Number(s.total || 0) - Number(s.correct || 0)), tries: tries.get(s.student_id) || 1, session_id: s.id,
      auto: !!s.auto_submitted && !s.left_out, regraded: !!s.regraded_at }));
    wrongFrom = [...latest.values()].map(s => Array.isArray(s.wrong_details) ? s.wrong_details : null);
    targetsOf = p => p.class_name === ref.grade;
    trend = [...groups.values()].filter(x => x.at <= (g?.at || now)).map(x => {
      const l = latestBy(x.rows, s => s.student_id, endedAt);
      return { id: x.id, codes: x.codes, at: x.at, avg: avgOf([...l.values()].map(scoreOf)) };
    });
  }
  trend = trend.sort((a, b) => a.at - b.at).slice(-RESULTS_TREND);
  const here = trend.findIndex(t => t.id === rawId);
  const prev = here > 0 ? trend[here - 1].avg : null;

  // 많이 틀린 단어: 학생마다 한 번만(같은 단어를 두 번 틀려도 1명).
  const wrongCount = new Map();
  let missing = 0;
  for (const details of wrongFrom) {
    if (!details) { missing++; continue; }
    const seen = new Set();
    for (const d of details) {
      const word = String(d?.word || '').trim();
      if (!word || seen.has(word)) continue;
      seen.add(word);
      const cur = wrongCount.get(word) || { word, meaning: String(d.meaning || '').slice(0, 40), n: 0 };
      cur.n++; wrongCount.set(word, cur);
    }
  }
  const wrong = [...wrongCount.values()].sort((a, b) => b.n - a.n || a.word.localeCompare(b.word)).slice(0, RESULTS_WRONG_TOP);

  // 결과표: 대상 학생(활성) + 응시한 학생. 미응시 줄에는 [응원 코인].
  const students = deps.profilesOf(school);
  const byId = new Map(students.map(p => [p.id, p]));
  const taken = new Map(takers.filter(t => byId.has(t.student_id)).map(t => [t.student_id, t]));
  const targets = students.filter(p => p.active !== false && targetsOf(p));
  const rows = [];
  for (const t of taken.values()) {
    const p = byId.get(t.student_id);
    rows.push({ ...t, id: p.id, name: p.display_name, avatar_key: p.avatar_key || '', class_name: p.class_name || '', pending: t.session_id ? deps.disputesOf(t.session_id) : 0 });
  }
  rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ko'));
  const absent = targets.filter(p => !taken.has(p.id)).sort((a, b) => String(a.display_name).localeCompare(String(b.display_name), 'ko'))
    .map(p => ({ id: p.id, name: p.display_name, avatar_key: p.avatar_key || '', class_name: p.class_name || '', missing: true }));
  const all = [...rows, ...absent];
  const avg = avgOf(rows.map(r => r.score));
  return {
    id: rawId, ...head, school_id: school.id, school: school.name, division: school.division,
    taken: rows.length, targets: targets.length || rows.length, absent: absent.length, avg, prev_avg: prev, diff: avg !== null && prev !== null ? avg - prev : null,
    trend: trend.map(t => ({ id: t.id, label: t.label || '', codes: t.codes || null, at: t.at, avg: t.avg })),
    wrong, details_missing: missing, rows: all.slice(0, RESULTS_ROWS_MAX), more: Math.max(0, all.length - RESULTS_ROWS_MAX)
  };
}

function countBy(list, keyOf) { const m = new Map(); for (const x of list) m.set(keyOf(x), (m.get(keyOf(x)) || 0) + 1); return m; }
