// V13.261 선생님 화면 2.0 ④ 결과 → 시험 · 과제별(시안 PR #325 "④ 결과").
//
// - 왼쪽: 시험 목록(이번 주 · 지난주). GET /api/teacher/results?school=…(서버 1분 캐시 · 이 화면도 1분 동안 다시 묻지 않음).
// - 오른쪽: 고른 시험 한 개. GET /api/teacher/results/:id — 응시 · 평균 · 반 평균 흐름(최근 6번) · 많이 틀린 단어 · 결과표.
//   결과표: 점수 막대 · 맞힌 수 · 걸린 시간 · 틀린 단어 수 · [답안 보기](재채점 · 이의제기는 그 창에서) · 미응시 줄에 [응원 코인].
//   선생님 시험이면 [응시 현황 · 재채점](exam-ops.js) · [수정] · [결과 공개] · [⋯ 운영]도 그대로 둔다.
// - 학생 이름을 누르면 ③의 학생 상세 창(PC 오른쪽 · 폰 아래 시트)이 이 화면 위에 열린다(data-student).
// - 자동 새로고침 없음. 계산은 서버 GET 안에서 하고(쓰기 요청 안에서 전체 학생을 훑지 않음) 상태에는 아무것도 저장하지 않는다.
import { api, esc, num, icon, recordRangeLabel } from './ui.js';
import { avatar } from './character.js';
import { EXAM_TYPES } from './core.js';

const FRESH_MS = 60000, KEEP = 30;
export const CHEER_COINS = [10, 30, 50, 100];   // 여러 명 처리(POST /teacher/students/bulk)와 같은 금액
export const CHEER_MAX = 60;                    // 여러 명 처리 상한(server/teacher-students.mjs BULK_MAX)
const lists = new Map(), items = new Map();
let loaded = null;
export function onResultsLoaded(callback) { loaded = callback; }
export function forgetResults() { lists.clear(); items.clear(); }
// 답안 창(exam-ops.js)에서 재채점하면 결과표를 새로 받아 오게 한다.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('sumus:exam-changed', () => { forgetResults(); loaded?.(); });

function fetchInto(map, key, url) {
  let e = map.get(key);
  if (!e || (!e.promise && !e.error && Date.now() - e.at > FRESH_MS) || (e.error && Date.now() - e.failedAt > 5000)) {
    e = { data: e?.data || null, at: 0, error: null, failedAt: 0, promise: null };
    e.promise = api(url)
      .then(data => { e.data = data; e.at = Date.now(); e.error = null; })
      .catch(err => { e.error = err?.message || '결과를 불러오지 못했어요.'; e.failedAt = Date.now(); })
      .finally(() => { e.promise = null; loaded?.(); });
    map.set(key, e);
    if (map.size > KEEP) map.delete(map.keys().next().value);
  }
  return { data: e.data, loading: !!e.promise, error: e.error };
}
export const resultsList = scope => fetchInto(lists, scope || 'all', '/teacher/results?school=' + encodeURIComponent(scope || 'all'));
// V13.264 이전 시험 · 과제(지난주보다 먼저 끝난 것): 누를 때만 30개씩 받는다.
export const olderList = (scope, page) => fetchInto(lists, `${scope || 'all'}|older|${page}`, `/teacher/results?school=${encodeURIComponent(scope || 'all')}&older=1&page=${page}`);
export const resultItem = id => id ? fetchInto(items, id, '/teacher/results/' + encodeURIComponent(id)) : { data: null };

/* ---------- 글자 ---------- */
const ALL_CLASSES = '__ALL__';
const classLabel = c => c === ALL_CLASSES ? '학교 전체' : c || '반 없음';
const md = at => { const d = new Date(Number(at) + 9 * 3600000); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
const mmss = sec => sec === null || sec === undefined ? '-' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const KIND = { exam: '선생님 시험', asg: '과제', self: '실전시험' };
// 범위 이름(24번 · 1과 · DAY 06)은 학교마다 다르다: 그 시험 학교의 이름 · 부로 만든다.
export function itemTitle(item, school) {
  if (item.title) return item.title;
  const labels = (item.range_codes || []).map(code => recordRangeLabel({ school: school?.name, division: school?.division }, code));
  const head = labels.length > 2 ? `${labels.slice(0, 2).join(' · ')} 외 ${labels.length - 2}개` : labels.join(' · ');
  return `${head || '선택 범위'} 실전시험`;
}
function itemSub(item, school, all) {
  const when = item.upcoming ? `${md(item.start_at)} 시작 예정` : item.live ? '진행 중' : `${md(item.at)} 끝남`;
  return [all ? school?.name : '', classLabel(item.class_name), when].filter(Boolean).join(' · ');
}

/* ---------- 화면 ---------- */
// deps: { schools: [{ id, name, division }], all: 전체 보기, scope: 학교 id, examOps(examId) → 이 화면에서 운영 버튼을 쓸 수 있나 }
export function resultsItemsPage(A, deps) {
  const list = resultsList(deps.scope);
  const data = list.data;
  const schoolOf = id => deps.schools.find(s => s.id === id) || null;
  if (!data) return `<p class="tt-empty" ${list.error ? 'role="alert"' : 'role="status"'}>${list.error ? esc(list.error) : '시험 목록을 불러오는 중…'}</p>`;
  const pages = Array.from({ length: Number(A.rsOlder) || 0 }, (_, page) => olderList(deps.scope, page));
  const older = pages.flatMap(p => p.data?.items || []), olderTotal = pages[0]?.data?.total ?? data.older_total ?? 0;
  const rows = [...data.items, ...older];
  const last = pages[pages.length - 1];
  const more = olderTotal > older.length ? last && !last.data ? `<p class="rs-note" ${last.error ? 'role="alert"' : 'role="status"'}>${last.error ? esc(last.error) : '이전 시험을 불러오는 중…'}</p>` : `<button type="button" class="rs-older" data-rs-older>${pages.length ? `이전 시험 ${num(olderTotal - older.length)}개 더 보기` : `이전 시험 · 과제 ${num(olderTotal)}개 보기`}</button>` : '';
  if (!rows.length && more) return `<div class="rs-grid"><aside class="rs-list" aria-label="시험 목록"><p class="tt-empty">이번 주 · 지난주에 끝난 시험 · 과제가 없어요.</p>${more}</aside></div>`;
  if (!rows.length) return `<div class="rs-grid"><aside class="rs-list"><p class="tt-empty">이번 주 · 지난주에 끝난 시험 · 과제가 없어요. <small>학생이 실전시험을 보거나 수업에서 시험 · 과제를 내면 여기에 모여요.</small></p></aside></div>`;
  // 이전 시험을 고친 뒤 목록을 다시 받는 동안에도 고른 시험을 지킨다(첫 시험으로 바뀌면 엉뚱한 시험의 버튼을 누르게 된다).
  const waiting = A.rsSel && pages.some(p => !p.data && !p.error);
  const sel = waiting || rows.some(r => r.id === A.rsSel) ? A.rsSel : rows[0].id;
  A.rsSel = sel;
  const group = (label, week) => {
    const part = week === null ? older : data.items.filter(r => r.week === week);
    return part.length ? `<div class="rs-group"><h3>${label}</h3>${part.map(r => {
      const school = schoolOf(r.school_id);
      return `<button type="button" class="rs-item ${r.id === sel ? 'on' : ''}" data-rs-sel="${esc(r.id)}" aria-pressed="${r.id === sel}"><b>${esc(itemTitle(r, school))}</b><small>${esc(itemSub(r, school, deps.all))}</small><span class="rs-meta"><em class="rs-kind ${r.kind}">${KIND[r.kind]}</em>${r.kind === 'asg' ? `${num(r.taken)}명 참여 · 목표 달성 ${num(r.done || 0)}명` : r.avg === null ? `${num(r.taken)}명` : `${num(r.taken)}명 · ${num(r.avg)}점`}</span></button>`;
    }).join('')}</div>` : '';
  };
  const aside = `<aside class="rs-list" aria-label="시험 목록">${group('이번 주', data.week_start)}${group('지난주', data.last_week_start)}${data.total > data.items.length ? `<p class="rs-note">최근 ${num(data.items.length)}개만 보여요.</p>` : ''}${group('이전 시험 · 과제', null)}${more}</aside>`;
  return `<div class="rs-grid">${aside}<div class="rs-main">${itemHtml(A, sel, schoolOf, deps)}</div></div>`;
}

function itemHtml(A, id, schoolOf, deps) {
  const r = resultItem(id), it = r.data;
  if (!it || it.id !== id) return `<p class="tt-empty" ${r.error ? 'role="alert"' : 'role="status"'}>${r.error ? esc(r.error) : '결과를 불러오는 중…'}</p>`;
  const school = schoolOf(it.school_id) || { name: it.school, division: it.division };
  const title = itemTitle(it, school);
  const diff = it.diff === null ? (it.trend.length > 1 ? '' : '이 반의 첫 기록이에요') : it.diff === 0 ? '지난번과 같아요' : `지난번보다 ${it.diff > 0 ? '+' : ''}${num(it.diff)}점`;
  const kpis = it.kind === 'asg'
    ? `<div class="rs-kpi"><small>참여</small><b>${num(it.taken)}<i>/ ${num(it.targets)}명</i></b><span>목표 ${num(it.target)}문제 · 다 한 학생 ${num(it.rows.filter(x => !x.missing && x.total >= it.target).length)}명</span></div>
       <div class="rs-kpi"><small>정답률</small><b>${it.avg === null ? '-' : num(it.avg)}<i>%</i></b><span>${esc(diff)}</span></div>`
    : `<div class="rs-kpi"><small>응시</small><b>${num(it.taken)}<i>/ ${num(it.targets)}명</i></b><span>안 본 학생 ${num(it.absent)}명</span></div>
       <div class="rs-kpi"><small>평균</small><b>${it.avg === null ? '-' : num(it.avg)}<i>점</i></b><span>${esc(diff)}</span></div>`;
  const trend = `<div class="rs-kpi rs-trend"><small>${esc(classLabel(it.class_name))} 반 평균 흐름 (최근 ${num(it.trend.length)}번)</small>${sparkline(it.trend, id)}<span>${esc(trendCaption(it, school))}</span></div>`;
  const wrong = `<div class="rs-wrong"><b>많이 틀린 단어</b>${it.wrong.length ? it.wrong.map(w => `<span class="rs-chip" title="${esc(w.meaning)}">${esc(w.word)}<em>${num(w.n)}명</em></span>`).join('') : '<span class="rs-none">아직 틀린 단어 기록이 없어요.</span>'}${it.details_missing ? `<small class="rs-note">일주일 지난 기록 ${num(it.details_missing)}개는 보관함에 있어 틀린 단어를 세지 않았어요.</small>` : ''}</div>`;
  const exam = it.kind === 'exam' ? examTools(it, deps) : '';
  const head = `<div class="rs-head"><div><h3>${esc(title)}</h3><small>${esc([school.name, classLabel(it.class_name), KIND[it.kind], it.upcoming ? `${md(it.start_at)} 시작 예정 · ${md(it.due_at)} 마감` : it.live ? `${md(it.due_at)} 마감 · 진행 중` : `${md(it.at)} 끝남`, it.kind === 'exam' && it.exam_type ? EXAM_TYPES[it.exam_type]?.label : ''].filter(Boolean).join(' · '))}</small></div>${exam}</div>`;
  return `${head}<div class="rs-kpis">${kpis}${trend}</div>${wrong}${tableHtml(A, it)}`;
}

function trendCaption(it, school) {
  if (it.trend.length < 2) return '시험이 더 쌓이면 흐름이 보여요 · 학생 이름을 누르면 그 학생 기록';
  const name = t => t.label || (t.codes || []).map(code => recordRangeLabel({ school: school?.name, division: school?.division }, code)).slice(0, 1).join('') || md(t.at);
  return `${name(it.trend[0])} → ${name(it.trend[it.trend.length - 1])} · 학생 이름을 누르면 그 학생 기록`;
}

function sparkline(trend, sel) {
  const pts = trend.filter(t => t.avg !== null);
  if (!pts.length) return '<div class="rs-spark none">-</div>';
  const W = 300, H = 74, pad = 12;
  const max = Math.max(...pts.map(t => t.avg)), min = Math.min(...pts.map(t => t.avg));
  const lo = Math.max(0, Math.min(min - 6, max - 20)), hi = Math.min(100, Math.max(max + 4, lo + 20));
  const x = i => pts.length === 1 ? W / 2 : pad + i * (W - pad * 2) / (pts.length - 1);
  const y = v => H - 10 - (v - lo) / (hi - lo) * (H - 26);
  const line = pts.map((t, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(t.avg).toFixed(1)}`).join(' ');
  const dots = pts.map((t, i) => { const on = t.id === sel; return `<circle cx="${x(i).toFixed(1)}" cy="${y(t.avg).toFixed(1)}" r="${on ? 5.5 : 3.6}" class="${on ? 'on' : ''}"><title>${md(t.at)} ${t.avg}점</title></circle>${on || t.avg === min || t.avg === max ? `<text x="${x(i).toFixed(1)}" y="${(y(t.avg) - 9).toFixed(1)}">${t.avg}</text>` : ''}`; }).join('');
  return `<svg class="rs-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="반 평균 ${pts.map(t => t.avg + '점').join(', ')}"><path d="${line}"/>${dots}</svg>`;
}

// 선생님 시험: 지금 고른 학교의 시험이면 운영 버튼(현황 · 재채점 · 재응시 · 연장 / 수정 / 결과 공개 / 더보기). 아니면 학교를 고르라는 한 줄.
function examTools(it, deps) {
  if (!deps.examOps(it.exam_id)) return `<p class="rs-note">${esc(it.school)}을(를) 맨 위에서 고르면 재채점 · 연장 · 수정 버튼이 나와요.</p>`;
  return `<div class="rs-tools"><button type="button" class="btn small secondary" data-exam-ops="${esc(it.exam_id)}">${icon('records')} 응시 현황 · 재채점</button><button type="button" class="btn small secondary" data-exam-edit="${esc(it.exam_id)}">수정</button><button type="button" class="btn small secondary" data-release="${esc(it.exam_id)}">${it.release_result ? '결과 공개 중' : '결과 비공개'}</button><button type="button" class="icon-button exam-more" data-exam-menu="${esc(it.exam_id)}" aria-label="시험 더보기">${icon('more')}</button></div>`;
}

function tableHtml(A, it) {
  const absent = it.rows.filter(r => r.missing);
  const cheerAll = absent.length ? `<button type="button" class="rs-cheer-all" data-rs-cheer="__absent">${icon('gift')} 안 본 학생 ${num(Math.min(absent.length, CHEER_MAX))}명 응원 코인</button>` : '';
  A.rsAbsent = absent.slice(0, CHEER_MAX).map(r => r.id);
  const amount = CHEER_COINS.includes(A.rsCheerAmt) ? A.rsCheerAmt : 30;
  const cheerPop = A.rsCheer ? `<div class="rs-pop" role="dialog" aria-label="응원 코인"><b>${A.rsCheer === '__absent' ? `안 본 학생 ${num(A.rsAbsent.length)}명` : esc(it.rows.find(r => r.id === A.rsCheer)?.name || '학생')}에게 응원 코인</b><div class="st2-coins" role="group" aria-label="코인 개수">${CHEER_COINS.map(n => `<button type="button" data-rs-amt="${n}" class="${amount === n ? 'on' : ''}" aria-pressed="${amount === n}">${n}</button>`).join('')}</div><div class="rs-pop-act"><button type="button" class="btn small secondary" data-rs-cheer="">닫기</button><button type="button" class="btn small primary" data-rs-send="${esc(A.rsCheer)}">${icon('gift')} ${amount}코인 보내기</button></div><small>학생 홈 화면 선물 상자에 "같이 시험 봐요!"와 함께 들어가요.</small></div>` : '';
  const max = it.kind === 'asg' ? Math.max(1, it.target) : 100;
  const body = it.rows.map(r => {
    const name = `<button type="button" class="rs-name" data-student="${esc(r.id)}">${avatar(r.avatar_key, { size: 'mini' })}<span>${esc(r.name)}</span></button>`;
    if (r.missing) return `<tr class="miss"><td class="c-name">${name}</td><td data-label="반">${esc(r.class_name)}</td><td colspan="4" class="c-miss"><span>미응시</span></td><td class="c-act"><button type="button" class="rs-cheer" data-rs-cheer="${esc(r.id)}">${icon('gift')} 응원 코인</button></td></tr>`;
    const val = it.kind === 'asg' ? r.total : r.score;
    const bar = `<span class="rs-bar ${r.score >= 90 ? 'hi' : r.score < 60 ? 'lo' : ''}"><i style="width:${Math.max(4, Math.min(100, Math.round(val / max * 100)))}%"></i></span>`;
    const notes = [r.tries > 1 ? `${num(r.tries)}번 봄` : '', r.pending ? `이의제기 ${num(r.pending)}건 심사 중` : '', r.review ? `검토 ${num(r.review)}개` : '', r.regraded ? '재채점 완료' : '', r.auto ? '시간 종료 자동 제출' : ''].filter(Boolean).join(' · ');
    const open = r.session_id ? `<button type="button" class="text-button" data-practice-record="${esc(r.session_id)}">답안 보기</button>` : r.attempt_id ? `<button type="button" class="text-button" data-exam-answer-open="${esc(r.attempt_id)}" data-exam-id="${esc(it.exam_id)}">답안 · 재채점</button>` : '';
    return `<tr><td class="c-name">${name}</td><td data-label="반">${esc(r.class_name)}</td><td data-label="${it.kind === 'asg' ? '정답률' : '점수'}" class="c-score"><b>${num(r.score)}</b>${bar}</td><td data-label="${it.kind === 'asg' ? '푼 문제' : '맞힌 수'}">${it.kind === 'asg' ? `${num(r.total)}/${num(it.target)}` : `${num(r.correct)}/${num(r.total)}`}</td><td data-label="걸린 시간">${mmss(r.duration_sec)}</td><td data-label="틀린 단어">${num(r.wrong)}개${notes ? `<small>${esc(notes)}</small>` : ''}</td><td class="c-act">${open}</td></tr>`;
  }).join('');
  return `<section class="rs-table-card"><div class="rs-table-head"><b>결과표</b><small>${num(it.taken)}명 응시${it.absent ? ` · ${num(it.absent)}명 미응시` : ''}${it.more ? ` · 앞 ${num(it.rows.length)}줄` : ''}</small>${cheerAll}</div>${cheerPop}
    <div class="rs-scroll"><table class="rs-table"><thead><tr><th>이름</th><th>반</th><th>${it.kind === 'asg' ? '정답률' : '점수'}</th><th>${it.kind === 'asg' ? '푼 문제' : '맞힌 수'}</th><th>걸린 시간</th><th>틀린 단어</th><th><span class="sr-only">상세</span></th></tr></thead><tbody>${body || '<tr><td colspan="7" class="tt-empty">대상 학생이 없어요.</td></tr>'}</tbody></table></div></section>`;
}
