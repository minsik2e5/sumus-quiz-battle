// V13.277 학생 인계 카드(GET /api/teacher/handover/:id, 보기 전용): 다음 선생님께 넘기는 한 장.
//   이름 · 학교 · 반 / 단어장 진도 / 자주 틀리는 단어 / 최근 시험 / 최근 학습량(연속 학습 · 이번 주 · 지난주) / 선생님 메모.
//
// 숫자는 새로 만들지 않고 지금 화면과 같은 계산을 쓴다:
//   이번 주 단어 · 정답률 · 요일 막대 · 마지막 공부 = 학생 상세 창(teacher-students.mjs studentCard)
//   연속 학습 = 학생 첫 화면 · 선생님 학생 목록(growthFor + 보호권)      진도 = 시험범위 정복(wordRangeMastery)
//   시험 점수 = 결과 화면(teacher-results.mjs scoreOf · 같은 시험을 여러 번 봤으면 마지막 것)
//   자주 틀리는 단어 = 숙련도의 틀린 횟수(아직 못 외운 것: 틀린 적이 있고 숙련도 80 아래, 학생 목록의 약한 단어 수와 같은 기준)
//
// 렉 방지: 그 학생 한 명의 기록만 훑는다. 상태에 아무것도 쓰지 않고 새 묶음도 없다. 반 전체는 화면이 한 명씩 차례로 받는다(BULK_MAX명까지).
import { scoreOf, endedAt, selfKey, isSelfTest } from './teacher-results.mjs';

const DAY = 86400000;
export const HANDOVER_TESTS = 6, HANDOVER_WRONG = 12, HANDOVER_BOOKS = 8;
const cut = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);

// 최근 시험: 선생님 시험(응시 기록) + 학생이 스스로 본 실전시험. 결과 화면처럼 같은 시험은 마지막 점수 하나로, 몇 번 봤는지는 tries로.
export function recentTests(state, student, { weekStart, schoolOf }) {
  const exams = new Map(state.exams.map(e => [e.id, e])), groups = new Map();
  const put = (key, at, row) => { const cur = groups.get(key); groups.set(key, { ...(!cur || at > cur.at ? { ...row, at } : cur), tries: (cur?.tries || 0) + 1 }); };
  const place = record => { const s = schoolOf(record); return { school: s?.name || cut(record.school, 20), division: s?.division || record.division || student.division }; };
  for (const a of state.examAttempts || []) {
    const e = a.student_id === student.id && a.status === 'submitted' && exams.get(a.exam_id);
    if (e) put(`exam~${e.id}`, Number(a.submitted_at || 0), { kind: 'exam', title: cut(e.title, 60) || '선생님 시험', range_codes: [], score: Number(a.score || 0), ...place(e) });
  }
  for (const s of state.sessions) {
    if (s.student_id !== student.id || !isSelfTest(s) || !Number(s.total)) continue;
    put(selfKey(s.school_id || '', s.grade || student.class_name, s.range_codes, weekStart(endedAt(s)).start), endedAt(s),
      { kind: 'self', title: '', range_codes: [...new Set((s.range_codes || []).map(String))].slice(0, 30), score: scoreOf(s), ...place(s) });
  }
  return [...groups.values()].sort((a, b) => b.at - a.at).slice(0, HANDOVER_TESTS);
}

// 자주 틀리는 단어. wordsOf(ids) → Map(id → { word, meaning }). total은 학생 목록의 약한 단어 수와 같은 값.
export function frequentWrong(mastery, wordsOf) {
  const weak = Object.entries(mastery || {}).filter(([, m]) => m.wrong > 0 && m.mastery < 80)
    .sort(([, a], [, b]) => b.wrong - a.wrong || Number(b.last_wrong_at || 0) - Number(a.last_wrong_at || 0));
  const top = weak.slice(0, HANDOVER_WRONG * 3), words = wordsOf(new Set(top.map(([id]) => id))), seen = new Set(), list = [];
  for (const [id, m] of top) {
    const w = words.get(id), key = String(w?.word || '').toLowerCase();
    if (!key || seen.has(key)) continue;   // 지금은 없는 단어 · 두 책에 같이 있는 단어
    seen.add(key);
    list.push({ word: cut(w.word, 40), meaning: cut(w.meaning, 40), wrong: Number(m.wrong), correct: Number(m.correct || 0) });
    if (list.length >= HANDOVER_WRONG) break;
  }
  return { total: weak.length, list };
}

// 단어장마다 한 줄: 범위 상태(wordRangeMastery의 ranges)를 책의 범위별로 더한다.
export function bookProgress(books, ranges) {
  return books.map(book => {
    const list = [...new Set((book.words || []).map(w => String(w.range_code || '')))].map(code => ranges[code]).filter(Boolean);
    return { title: cut(book.title, 60) || '단어장', ...sumRanges(list) };
  }).filter(b => b.total);
}
export function sumRanges(list) {
  return {
    total: list.length, mastered: list.filter(r => r.status === 'master' || r.status === 'perfect').length, started: list.filter(r => r.attempted > 0).length,
    conquest: list.length ? Math.round(list.reduce((n, r) => n + r.conquest, 0) / list.length) : 0
  };
}

// deps: { card(studentCard 결과), streak, books(지금 책 줄들), before(옮기기 전 학교 · 반의 진도 또는 null), notes, wordsOf, weekStart, schoolOf }
export function handoverCard(state, student, deps, now = Date.now()) {
  // 단어장이 많으면 시작한 책부터(순서는 그대로).
  const { card } = deps, books = deps.books.length > HANDOVER_BOOKS ? [...deps.books].sort((a, b) => Number(!a.started) - Number(!b.started)) : deps.books, week = card.week_start, last = week - 7 * DAY;
  let lastWeek = 0; const lastDays = new Set();
  for (const s of state.sessions) {
    const t = Number(s.created_at || 0);
    if (s.student_id !== student.id || !s.school_id || t < last || t >= week || !Number(s.correct)) continue;
    lastWeek += Number(s.correct); lastDays.add(Math.floor((t - last) / DAY));
  }
  const { mastered, total_ranges, conquest } = card.word_mastery;
  return {
    student: card.student,
    study: { streak: deps.streak, week_start: week, wd: card.wd, week_correct: card.week_correct, week_days: card.wd.filter(n => n > 0).length, last_week_correct: lastWeek, last_week_days: lastDays.size,
      accuracy: card.accuracy, practice_count: card.practice_count, last: card.last },
    progress: { mastered, total: total_ranges, conquest, grammar: { mastered: card.grammar.mastered, items: card.grammar.items }, books: books.slice(0, HANDOVER_BOOKS), more: Math.max(0, books.length - HANDOVER_BOOKS), before: deps.before },
    wrong: frequentWrong(state.mastery?.[student.id], deps.wordsOf),
    tests: recentTests(state, student, deps),
    notes: deps.notes,
    at: now
  };
}
