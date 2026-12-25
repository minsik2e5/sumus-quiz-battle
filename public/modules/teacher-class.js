// V13.261 선생님 화면 2.0 ④ 수업 → 시험 만들기 · 과제 내기 3단계 마법사(시안 PR #325 "③ 수업"): 대상 → 범위 → 확인.
//
// 예전 시험 만들기 화면(시험 이름 · 범위 · 시험 유형 · 대상 · 문제 수 · 제한시간 · 통과 점수 · 시작/마감 시간 · 응시 가능 횟수 · 결과 공개)과
// 연습 과제 만들기 창(과제명 · 반 · 목표 문제 수 · 범위 · 마감일)의 칸을 하나도 빼지 않고 세 단계에 나눠 넣었다.
//   1. 대상: 학교(맡은 학교 칩 — 다른 학교를 고르면 그 학교 화면으로 바뀐다) · 반(고등 시험은 "학교 전체"도)
//   2. 범위: 단어장(기말 · 중간 · 공용 단어장) · 범위 칩 · (공용 단원이면 표제어/파생어) · 문제 수 · 문제 방식 · 시간 · 기간
//      아래에 "고른 범위 단어 n개 · n문제". 오른쪽에 문제 예시 미리보기(이미 받은 단어로 화면에서 만든다 — 서버에 묻지 않는다).
//   3. 확인: 이름 · 통과 점수 · 응시 가능 횟수 · 결과 공개(시험) / 과제명 + 고른 것 요약 → [시험 배정하기] · [과제 배정하기]
// 보내는 요청은 예전과 같다: POST /api/exams · POST /api/assignments(서버가 맡은 학교 · 반 · 범위를 다시 확인한다).
import { esc, num, icon, rangeLabel } from './ui.js';
import { EXAM_TYPES } from './core.js';
import { schoolClasses, DIVISIONS } from './school-classes.js';
import { getRanges, periodGroups } from './student.js';
import { kindChips, kindTotal, withKind } from './common-book.js';

export const ALL_CLASSES = '__ALL__';
export const EXAM_COUNTS = [['10', '10'], ['20', '20'], ['30', '30'], ['all', '단어 전체']];   // 예전 문제 수 고르기와 같은 값
export const ASG_COUNTS = [20, 40, 60, 100];                                               // 목표 문제 수(5~500은 직접 적기)
const STEPS = [[1, '대상'], [2, '범위'], [3, '확인']];
const localDate = n => { const d = new Date(n); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const classLabel = c => c === ALL_CLASSES ? '학교 전체' : c;

// 마법사 상태(A.wz). 예전 기본값 그대로: 시험은 뜻쓰기 · 20문제 · 10분 · 통과 80점 · 1번 · 지금부터 3일 · 결과 공개, 과제는 40문제 · 일주일 뒤 마감.
export function wizardState(A, kind = A.wz?.kind || 'exam') {
  if (A.wz && A.wz.kind === kind) return A.wz;
  const now = Date.now();
  A.wz = { kind, step: 1, class_name: '', period: '', title: '', exam_type: 'write_meaning', question_count: '20', minutes: 10, passing_score: 80, max_attempts: 1,
    available: localDate(now), due: localDate(now + 3 * 86400000), release_result: true, target_questions: 40, due_date: localDate(now + 7 * 86400000).slice(0, 10) };
  return A.wz;
}
export const wizardGrade = w => w.kind === 'exam' ? (w.class_name === ALL_CLASSES ? null : w.class_name || null) : w.class_name || null;
const schoolRef = A => ({ id: A.data.profile.active_school_id, division: A.data.profile.active_division });
export const targetOptions = (A, w) => [...(w.kind === 'exam' && A.data.profile.active_division === 'high' ? [ALL_CLASSES] : []), ...schoolClasses(schoolRef(A))];
export const targetCount = (A, value) => (A.data.profiles || []).filter(p => p.active && (value === ALL_CLASSES || p.class_name === value)).length;

// 고른 범위(예전과 같은 A.ranges 칸을 쓴다) · 단어 수 · 문제 수.
export function wizardRanges(A, w = A.wz) {
  const info = getRanges(A, A.school, wizardGrade(w));
  const total = kindTotal(A, info.selected, info.count);   // 고른 범위 단어 수(info.words는 단어 목록 그대로 둔다)
  const questions = w.kind === 'asg' ? Number(w.target_questions) || 0 : w.question_count === 'all' ? total : Math.min(Number(w.question_count) || 0, total || Number(w.question_count) || 0);
  return { ...info, total, questions };
}

// 예전 시험 이름 자리: 비워 두면 범위로 이름을 지어 준다("24번 · 25번 뜻쓰기").
export function autoTitle(A, w = A.wz) {
  const { selected } = wizardRanges(A, w);
  const labels = selected.map(code => rangeLabel(A.school, code));
  const head = labels.length > 2 ? `${labels.slice(0, 2).join(' · ')} 외 ${labels.length - 2}개` : labels.join(' · ');
  return `${head || '단어'} ${w.kind === 'asg' ? '연습 과제' : EXAM_TYPES[w.exam_type]?.label || '시험'}`.trim();
}

// all: 전체 보기(학교를 아직 안 고름) · schools: 맡은 학교 목록
export function wizardHtml(A, { all, schools }) {
  const w = wizardState(A);
  const step = all ? 1 : w.step;
  const cls = targetOptions(A, w).includes(w.class_name) ? w.class_name : '';
  if (!cls && step > 1) w.step = 1;
  const head = `<ol class="wz-steps" aria-label="만들기 단계">${STEPS.map(([n, label]) => {
    const done = n < step, on = n === step;
    const sub = n === 1 && done ? `${esc(A.school)} ${esc(classLabel(cls))} (${num(targetCount(A, cls))}명)` : n === 2 && done ? `${num(wizardRanges(A, w).selected.length)}개 범위` : '';
    return `<li class="${done ? 'done' : ''} ${on ? 'on' : ''}"><button type="button" ${done ? `data-wz-step="${n}"` : 'disabled'} aria-current="${on ? 'step' : 'false'}"><i>${done ? icon('check') : n}</i><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button></li>`;
  }).join('<li class="wz-line" aria-hidden="true"></li>')}</ol>`;
  const body = step === 1 ? stepTarget(A, w, all, schools, cls) : step === 2 ? stepRange(A, w) : stepConfirm(A, w);
  return `<section class="wz-card" id="wz" data-wz-kind="${w.kind}">${head}${body}</section>`;
}

function row(label, inner, extra = '') { return `<div class="wz-row ${extra}"><div class="wz-label">${label}</div><div class="wz-field">${inner}</div></div>`; }
const seg = (attr, items, cur, label) => `<div class="wz-seg" role="radiogroup" aria-label="${esc(label)}">${items.map(([v, text]) => `<button type="button" role="radio" ${attr}="${esc(v)}" aria-checked="${String(cur) === String(v)}" class="${String(cur) === String(v) ? 'on' : ''}">${text}</button>`).join('')}</div>`;

function stepTarget(A, w, all, schools, cls) {
  const active = all ? '' : A.data.profile.active_school_id;
  const group = division => schools.filter(s => s.division === division);
  const chips = DIVISIONS.map(d => group(d)).filter(list => list.length).map(list => `<div class="wz-chips">${list.map(s => `<button type="button" class="wz-chip ${s.id === active ? 'on' : ''}" data-wz-school="${esc(s.id)}" aria-pressed="${s.id === active}">${esc(s.name)}</button>`).join('')}</div>`).join('');
  const classes = all ? '<p class="wz-note">학교를 먼저 골라 주세요. 단어장과 범위 이름(24번 · 1과 …)이 학교마다 달라요.</p>'
    : `<div class="wz-chips">${targetOptions(A, w).map(c => `<button type="button" class="wz-chip ${c === cls ? 'on' : ''}" data-wz-class="${esc(c)}" aria-pressed="${c === cls}">${esc(classLabel(c))}<small>${num(targetCount(A, c))}명</small></button>`).join('')}</div>`;
  const note = w.kind === 'exam' ? (A.data.profile.active_division === 'high' ? '고등부는 학교 전체 또는 반별로 배정할 수 있어요. 배정하면 바로 그 학생들에게 보여요.' : '반을 고르면 그 반 학생에게 바로 보여요.') : '과제는 반을 하나 골라 내요.';
  return `<div class="wz-body">${row('학교', chips)}${row(w.kind === 'exam' ? '대상' : '반', classes)}<p class="wz-note">${note}</p></div>
    <div class="wz-foot"><span></span><span class="wz-sum">${cls ? `${esc(classLabel(cls))} · ${num(targetCount(A, cls))}명` : '대상을 골라 주세요'}</span><button type="button" class="btn primary" data-wz-step="2" ${cls && !all ? '' : 'disabled'}>다음: 범위</button></div>`;
}

function stepRange(A, w) {
  const r = wizardRanges(A, w);
  const groups = periodGroups(A, r.codes);
  const period = groups.some(g => g.period === w.period) ? w.period : (groups.find(g => g.codes.some(c => r.selected.includes(c))) || groups[0])?.period || '';
  w.period = period;
  const shown = (groups.find(g => g.period === period) || groups[0])?.codes || [];
  const book = groups.length > 1 || groups[0]?.period ? seg('data-wz-period', groups.map(g => [g.period, `${esc(g.label)}<small>${num(g.codes.length)}</small>`]), period, '단어장')
    : `<span class="wz-book">${esc(A.school)} 단어장<small>${num(r.codes.length)}개 범위</small></span>`;
  const chips = shown.length ? `<div class="wz-chips wz-ranges">${shown.map(code => { const on = r.selected.includes(code); return `<button type="button" class="wz-chip ${on ? 'on' : ''}" data-wz-range="${esc(code)}" aria-pressed="${on}">${esc(rangeLabel(A.school, code))}<small>${num(r.count(code))}</small></button>`; }).join('')}</div>
    <div class="wz-mini"><button type="button" class="text-button" data-wz-ranges="all">이 단어장 모두</button><button type="button" class="text-button" data-wz-ranges="none">모두 빼기</button></div>${kindChips(A, r.selected, { attr: 'data-wz-kind' })}`
    : '<p class="wz-note">이 반의 단어장이 아직 없어요.</p>';
  const count = w.kind === 'exam' ? seg('data-wz-count', EXAM_COUNTS, w.question_count, '문제 수')
    : `${seg('data-wz-target', ASG_COUNTS.map(n => [n, n]), ASG_COUNTS.includes(Number(w.target_questions)) ? w.target_questions : '', '목표 문제 수')}<label class="wz-inline"><span>직접</span><input type="number" min="5" max="500" data-wz-field="target_questions" value="${esc(w.target_questions)}" aria-label="목표 문제 수(5~500)"><span>문제</span></label>`;
  const type = w.kind === 'exam' ? row('문제 방식', `${seg('data-wz-type', Object.entries(EXAM_TYPES).map(([k, t]) => [k, t.label]), w.exam_type, '문제 방식')}<p class="wz-note">${esc(EXAM_TYPES[w.exam_type]?.help || '')} · 고른 한 가지 방식으로만 나와요.</p>`) : '';
  const time = w.kind === 'exam'
    ? row('시간 · 기간', `<div class="wz-times"><label class="wz-inline"><input type="number" min="1" max="180" data-wz-field="minutes" value="${esc(w.minutes)}" aria-label="제한시간(분)"><span>분</span></label><label class="wz-dt"><span>시작</span><input type="datetime-local" data-wz-field="available" value="${esc(w.available)}"></label><label class="wz-dt"><span>마감</span><input type="datetime-local" data-wz-field="due" value="${esc(w.due)}"></label></div>`)
    : row('기간', `<label class="wz-dt"><span>마감일</span><input type="date" data-wz-field="due_date" value="${esc(w.due_date)}"></label>`);
  const sum = r.selected.length ? `고른 범위 단어 ${num(r.total)}개 · ${num(r.questions)}문제` : '범위를 하나 이상 골라 주세요';
  return `<div class="wz-body">${row('단어장', book)}${row('범위', chips, 'top')}${row(w.kind === 'exam' ? '문제 수' : '목표 문제 수', count)}${type}${time}</div>
    <div class="wz-foot"><button type="button" class="btn secondary" data-wz-step="1">이전</button><span class="wz-sum" id="wz-sum">${sum}</span><button type="button" class="btn primary" data-wz-step="3" ${r.selected.length ? '' : 'disabled'}>다음: 확인</button></div>`;
}

function stepConfirm(A, w) {
  const r = wizardRanges(A, w);
  const name = w.kind === 'exam' ? '시험 이름' : '과제명';
  const lines = w.kind === 'exam'
    ? [['대상', `${A.school} · ${classLabel(w.class_name)} · ${num(targetCount(A, w.class_name))}명`], ['범위', `${r.selected.map(c => rangeLabel(A.school, c)).join(' · ')} · ${num(r.total)}단어`], ['문제', `${w.question_count === 'all' ? `단어 전체 (${num(r.total)}문제)` : `${num(r.questions)}문제`} · ${EXAM_TYPES[w.exam_type]?.label}`], ['시간 · 기간', `${num(w.minutes)}분 · ${w.available.replace('T', ' ')} ~ ${w.due.replace('T', ' ')}`]]
    : [['반', `${A.school} · ${w.class_name} · ${num(targetCount(A, w.class_name))}명`], ['범위', `${r.selected.map(c => rangeLabel(A.school, c)).join(' · ')} · ${num(r.total)}단어`], ['목표', `${num(w.target_questions)}문제`], ['마감', `${w.due_date} 23:59까지`]];
  const extra = w.kind === 'exam' ? `<div class="wz-3col"><label class="wz-f"><span>통과 점수</span><input type="number" min="0" max="100" data-wz-field="passing_score" value="${esc(w.passing_score)}"></label><label class="wz-f"><span>응시 가능 횟수</span><input type="number" min="1" max="10" data-wz-field="max_attempts" value="${esc(w.max_attempts)}"></label>
      <label class="wz-check"><input type="checkbox" data-wz-field="release_result" ${w.release_result ? 'checked' : ''}><span>제출 후 결과 공개<small>점수와 정답을 학생이 볼 수 있어요</small></span></label></div>` : '';
  return `<div class="wz-body"><label class="wz-f wz-title"><span>${name}</span><input data-wz-field="title" maxlength="120" value="${esc(w.title)}" placeholder="${esc(autoTitle(A, w))}" aria-label="${name}(비워 두면 '${esc(autoTitle(A, w))}')"></label>
    <dl class="wz-summary">${lines.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${extra}<div id="wz-error" class="form-error" role="alert"></div></div>
    <div class="wz-foot"><button type="button" class="btn secondary" data-wz-step="2">이전</button><span class="wz-sum">고른 범위 단어 ${num(r.total)}개 · ${num(r.questions)}문제</span><button type="button" class="btn primary" data-wz-submit>${w.kind === 'exam' ? '시험 배정하기' : '과제 배정하기'} ${icon('arrow')}</button></div>`;
}

// 서버에 보낼 값(예전 시험 만들기 · 과제 만들기와 같은 칸).
export function wizardPayload(A, w = A.wz) {
  const r = wizardRanges(A, w);
  const range_codes = withKind(A, r.selected);
  const title = String(w.title || '').trim() || autoTitle(A, w);
  if (w.kind === 'asg') return { path: '/assignments', body: { school_id: A.data.profile.active_school_id, title, class_name: w.class_name, target_questions: Number(w.target_questions), range_codes, due_at: new Date(w.due_date + 'T23:59:59').getTime() } };
  return { path: '/exams', body: { title, school: A.school, range_codes, class_name: w.class_name, exam_type: w.exam_type, question_count: w.question_count === 'all' || (r.total && Number(w.question_count) >= r.total) ? 'all' : Number(w.question_count), // V13.264 단어가 문제 수보다 적으면 있는 단어 전부
   
    duration_sec: Number(w.minutes) * 60, passing_score: Number(w.passing_score), max_attempts: Number(w.max_attempts), available_at: new Date(w.available).getTime(), due_at: new Date(w.due).getTime(), release_result: !!w.release_result } };
}

// 오른쪽 문제 예시: 고른 범위의 단어(이 화면에 이미 있는 것)로 앞 3문제를 만든다. 보기는 같은 범위의 다른 단어에서.
export function previewHtml(A) {
  const w = A.wz;
  if (!w || w.step < 2 || !w.class_name) return '<p class="wz-note">대상과 범위를 고르면 그 범위에서 나올 문제 예시가 보여요.</p>';
  const r = wizardRanges(A, w);
  const picked = new Set(r.selected.map(String));
  const pool = r.words.filter(x => picked.has(String(x.range_code)) && x.word && x.meaning);
  if (!pool.length) return `<p class="wz-note">${r.selected.length ? '고른 범위의 단어를 불러오면 예시가 보여요.' : '범위를 고르면 예시가 보여요.'}</p>`;
  const type = w.kind === 'exam' ? w.exam_type : 'eng2mean_mc';
  const step = Math.max(1, Math.floor(pool.length / 3));
  const samples = [0, 1, 2].map(i => pool[(i * step) % pool.length]).filter((x, i, list) => list.indexOf(x) === i);
  const meaning = x => String(x.meaning).split(/[;,]/)[0].trim();
  const others = (x, i, key) => { const out = []; for (let k = 1; out.length < 3 && k < pool.length; k++) { const o = pool[(pool.indexOf(x) + k * 7 + i) % pool.length]; if (o !== x && !out.includes(o)) out.push(o); } return out.map(key); };
  const choices = (x, i, key) => { const list = others(x, i, key); list.splice(i % 4, 0, key(x)); return list.slice(0, 4); };
  const N = ['①', '②', '③', '④'];
  const card = (x, i) => {
    if (type === 'write_meaning') return `<div class="wz-q"><b>${esc(x.word)}</b><span>뜻을 직접 써요 · ______</span></div>`;
    if (type === 'write_en') return `<div class="wz-q"><b>${esc(meaning(x))}</b><span>영어로 직접 써요 · ______</span></div>`;
    if (type === 'mean2eng_mc') return `<div class="wz-q"><b>${esc(meaning(x))}</b><span>${choices(x, i, o => o.word).map((c, k) => `${N[k]} ${esc(c)}`).join(' ')}</span></div>`;
    return `<div class="wz-q"><b>${esc(x.word)}</b><span>${choices(x, i, meaning).map((c, k) => `${N[k]} ${esc(c)}`).join(' ')}</span></div>`;
  };
  return `<div class="wz-prev-head"><b>문제 예시</b><small>${num(samples.length)} / ${num(r.questions || samples.length)}</small></div>${samples.map(card).join('')}`;
}
