// V13.276 첫 로그인 안내: "오늘" 화면 위 5단계 할 일(반 확인 → 가입 코드 → 단어장 → 첫 시험 → 결과 보기).
//
// - 새로 만든 선생님 계정이 처음 로그인하면 서버가 profile.start_guide를 만든다(server/teacher-start.mjs). 그 칸이 없는 선생님
//   (이미 쓰던 선생님 · 원장님)에게는 아무것도 안 뜬다. 끝내면 다시 안 나오고, 내 계정에서 다시 볼 수 있다.
// - 단계를 누르면 그 화면으로 가고, 위에 "무엇을 누르면 되는지" 한 줄(startCoach)과 누를 곳 테두리(markTarget)가 나온다.
// - 체크는 이미 받은 화면 데이터로만 정한다. 새 GET도, 자동 새로고침도 없다. 본 단계만 POST /teacher/first-steps로 한 번 알린다.
// - 단어장은 권한과 그 학교 책에 따라 두 가지: 올릴 수 있고 아직 빈 학교면 "단어장 올리기", 아니면 "단어장 확인".
import { api, esc, icon, num } from './ui.js';
import { schoolClasses, importClasses } from './school-classes.js';
import { teacherOverview } from './teacher-overview.js';
import { resultItem } from './teacher-results.js';

export const START_STEPS = ['class', 'code', 'book', 'exam', 'result'];
const guideOf = A => A.data?.profile?.role === 'teacher' ? A.data.profile.start_guide || null : null;
export const startOn = A => { const g = guideOf(A); return g && !g.end ? g : null; };
const isDone = (g, id) => (g?.done || []).includes(id);
const manages = p => p.owner === true || p.teacher_role !== 'teacher' || p.lead === true;
const schoolRef = A => ({ id: A.data.profile.active_school_id, division: A.data.profile.active_division });
// 지금 고른 학교에서 단어가 있는 반 · 없는 반(첫 화면에 온 단어장으로).
const hasWords = (A, cls) => (A.data.books || []).some(b => (b.words || []).some(w => (w.grade || b.grade || cls) === cls));
export const emptyClasses = A => schoolClasses(schoolRef(A)).filter(c => !hasWords(A, c));
export function bookMode(A) {
  if (!manages(A.data.profile)) return 'check';
  const can = importClasses(schoolRef(A));
  return can.length && can.every(c => !hasWords(A, c)) ? 'add' : 'check';
}
export const nextStep = A => { const g = startOn(A); return g ? START_STEPS.find(id => !isDone(g, id)) || null : null; };

// 단계마다: 이름 · 한 줄 설명(목록) · 가는 탭.
export function stepInfo(A, id) {
  const p = A.data.profile, manage = manages(p), can = importClasses(schoolRef(A));
  if (id === 'class') return { title: '반 확인', sub: '맡은 반과 학생을 봐요', tab: 'students' };
  if (id === 'code') return { title: '가입 코드 알려 주기', sub: '학생은 이 코드를 넣고 가입해요', tab: manage ? 'admin-codes' : 'students' };
  if (id === 'book') return bookMode(A) === 'add' ? { title: '단어장 올리기', sub: `${can.join(' · ')} 단어 파일을 올려요`, tab: 'books' }
    : { title: '단어장 확인', sub: manage ? '학생이 외울 단어를 봐요' : '학생이 외울 단어를 봐요 · 올리는 일은 책임 · 관리자 선생님이 해요', tab: 'books', look: !manage };
  if (id === 'exam') return { title: '첫 시험 만들기', sub: '반 → 범위 → 확인, 세 번이면 끝나요', tab: 'class' };
  return { title: '결과 보기', sub: isDone(guideOf(A), 'exam') ? '점수와 많이 틀린 단어가 나와요' : '시험을 만든 뒤에 볼 수 있어요', tab: 'results' };
}

/* ---------- 오늘 화면 위 카드 ---------- */
export function startCard(A) {
  A.startStep = ''; // 오늘로 돌아오면 그 화면 안내는 끝
  const g = startOn(A);
  if (!g) return '';
  const next = nextStep(A), count = START_STEPS.filter(id => isDone(g, id)).length, all = !next;
  const bar = `<span class="t1st-bar" aria-hidden="true"><i style="transform:scaleX(${count / START_STEPS.length})"></i></span>`;
  if (g.fold) return `<section class="t1st-card fold" aria-label="처음 할 일"><button type="button" class="t1st-open" data-start-fold="0" aria-expanded="false"><b>처음 할 일 <em>${count}/${START_STEPS.length}</em></b><small>${all ? '다 했어요' : `다음: ${stepInfo(A, next).title}`}</small>${icon('chevron')}</button></section>`;
  const rows = START_STEPS.map((id, i) => {
    const s = stepInfo(A, id), done = isDone(g, id), on = id === next;
    return `<li><button type="button" class="t1st-step ${done ? 'done' : ''} ${on ? 'on' : ''}" data-start-go="${id}" aria-label="${i + 1}단계 ${s.title}${done ? ', 했어요' : ''}"><i aria-hidden="true">${done ? icon('check') : i + 1}</i><span><b>${s.title}${s.look ? '<em>확인만</em>' : ''}</b><small>${esc(s.sub)}</small></span>${on ? `<strong>${count ? '이어서 하기' : '시작하기'}</strong>` : icon('chevron')}</button></li>`;
  }).join('');
  return `<section class="t1st-card" aria-label="처음 할 일">
    <header><div><h2>${all ? '처음 할 일을 다 했어요!' : `${esc(A.data.profile.display_name)} 선생님, 처음 할 일이에요`}</h2><p>${all ? '이제 매일 이 "오늘" 화면만 보시면 돼요.' : '하나씩 누르면 그 화면으로 가요. 하고 나면 저절로 체크돼요.'}</p></div>
      <div class="t1st-tools"><button type="button" class="btn small secondary" data-start-fold="1">접기</button><button type="button" class="btn small ${all ? 'primary' : 'secondary'}" data-start-end>끝내기</button></div></header>
    <div class="t1st-prog">${bar}<b>${count}/${START_STEPS.length}</b></div>
    <ol>${rows}</ol>
  </section>`;
}

/* ---------- 그 화면 위 한 줄 안내 ---------- */
function hint(A, id) {
  const empty = emptyClasses(A), noStudent = !(A.data.profiles || []).length;
  if (id === 'class') return noStudent ? `맡은 반은 ${schoolClasses(schoolRef(A)).join(' · ')}입니다. 아직 학생이 없어요. 가입 코드를 알려 주면 여기에 나와요.` : '반 이름을 누르면 그 반만 보여요. 학생 이름을 누르면 기록이 열려요.';
  if (id === 'code') return '반 옆의 [복사]를 눌러 학생에게 보내 주세요. 칠판에 적어 줬으면 [알려 줬어요]를 눌러요.';
  if (id === 'book') return bookMode(A) === 'add' ? '[단어 파일 등록]을 누르고 학년과 파일을 고르면 돼요.'
    : empty.length === schoolClasses(schoolRef(A)).length ? '아직 올라온 단어가 없어요. 단어가 올라오면 여기서 볼 수 있어요.'
      : `범위를 누르면 그 단어만 보여요.${empty.length ? ` 아직 단어가 없는 반: ${empty.join(' · ')}.` : ''}`;
  if (id === 'exam') {
    const w = A.wz || {};
    if (w.step === 3) return '이름을 확인하고 [시험 배정하기]를 누르면 끝이에요. 학생에게 바로 보여요.';
    if (w.step === 2) return '범위를 고르고 [다음: 확인]을 눌러요. 나머지는 그대로 둬도 돼요.';
    if (w.class_name && w.class_name !== '__ALL__' && !hasWords(A, w.class_name)) return '이 반은 아직 단어가 없어서 시험을 만들 수 없어요. 다른 반을 골라 주세요.';
    return `시험 볼 반을 고르고 [다음: 범위]를 눌러요.${empty.length ? ` 아직 단어가 없는 반(${empty.join(' · ')})은 나중에 만들 수 있어요.` : ''}`;
  }
  return isDone(guideOf(A), 'exam') ? '방금 만든 시험을 누르면 누가 봤는지, 몇 점인지 나와요.' : '아직 시험이 없으면 먼저 "첫 시험 만들기"를 해 주세요.';
}
// 보기만 하는 단계는 열자마자 체크되므로, 체크된 뒤에도 무엇을 누르면 되는지를 그대로 보여 준다.
const LOOK = ['class', 'book', 'result'];
// 단계를 눌러 온 화면에서만 보인다(다른 메뉴로 가면 사라짐).
export function startCoach(A) {
  const g = startOn(A), id = A.startStep;
  if (!g || !START_STEPS.includes(id)) return '';
  if (stepInfo(A, id).tab !== A.tab) return '';
  const i = START_STEPS.indexOf(id), done = isDone(g, id), next = nextStep(A), s = stepInfo(A, id);
  const after = done ? (next ? `<button type="button" class="btn small primary" data-start-go="${next}">다음: ${stepInfo(A, next).title}</button>` : '<button type="button" class="btn small primary" data-go="dashboard">오늘로 가기</button>') : '';
  const told = !done && id === 'code' ? '<button type="button" class="btn small primary" data-start-told>알려 줬어요</button>' : '';
  return `<div class="t1st-coach ${done ? 'done' : ''}" role="status"><i aria-hidden="true">${done ? icon('check') : i + 1}</i><p><b>${done ? `${s.title}, 했어요!` : s.title}</b><span>${LOOK.includes(id) || !done ? esc(hint(A, id)) : next ? '다음 할 일로 넘어가요.' : '다섯 가지를 다 했어요.'}</span></p><div>${told}${after}${done && !next ? '' : '<button type="button" class="btn small secondary" data-go="dashboard">오늘로</button>'}</div></div>`;
}
// 누를 곳에 테두리. 화면을 그린 뒤 부른다.
const TARGETS = {
  class: () => ['.st2-seg[aria-label="반 고르기"]'],
  code: () => ['.signup-code-table [data-code-copy]:not([disabled])'],
  book: A => bookMode(A) === 'add' ? ['[data-action="vocab-import"]'] : ['#vocab-table .vocab-ranges-v1375'],
  exam: A => !A.wz || A.wz.step === 1 ? (A.wz?.class_name ? ['.wz-foot .btn.primary:not([disabled])'] : ['.wz-body .wz-row:nth-child(2) .wz-chips']) : ['.wz-foot .btn.primary:not([disabled])', '.wz-ranges'],
  result: () => ['.rs-list .rs-group', '.rs-list']
};
export function markTarget(A) {
  const g = startOn(A), id = A.startStep;
  if (!g || !TARGETS[id] || (isDone(g, id) && !(LOOK.includes(id) && !(id === 'book' && bookMode(A) === 'add'))) || stepInfo(A, id).tab !== A.tab) return null;
  for (const q of TARGETS[id](A)) { const el = document.querySelector(q); if (el) { el.classList.add('t1st-target'); return el; } }
  return null;
}

/* ---------- 저절로 체크 ---------- */
// 지금 화면으로 "봤다"고 할 수 있는 단계. 안내를 누르지 않고 직접 찾아가도 체크된다.
export function seenStep(A, { overview = teacherOverview, item = resultItem } = {}) {
  const g = startOn(A);
  if (!g) return null;
  const p = A.data.profile;
  if (!isDone(g, 'code') && (A.data.profiles || []).some(s => s.self_signup && Number(s.created_at || 0) > Number(p.created_at || Infinity))) return 'code';
  if (!isDone(g, 'class') && A.tab === 'students' && overview().data) return 'class';
  if (!isDone(g, 'book') && A.tab === 'books' && !A.teacherAll && bookMode(A) === 'check' && (A.data.books || []).some(b => (b.words || []).length)) return 'book';
  if (!isDone(g, 'result') && A.tab === 'results' && A.rsSel && item(A.rsSel).data) return 'result';
  return null;
}
let sending = '', failedAt = 0;
// 한 번에 하나씩. 실패하면 30초 동안은 다시 보내지 않는다(다음에 화면을 그릴 때 다시).
export async function sendStart(A, body) {
  const r = await api('/teacher/first-steps', body);
  if (A.data?.profile) A.data.profile.start_guide = r.start_guide || undefined;
}
export async function tellSeen(A, changed) {
  const step = seenStep(A);
  if (!step || sending || Date.now() - failedAt < 30000) return;
  sending = step;
  try { await sendStart(A, { seen: step }); } catch { failedAt = Date.now(); sending = ''; return; }
  sending = '';
  changed();
}
// 학생에게 보낼 가입 코드 글.
export const codeText = (row, origin) => `${row.school} ${row.class_name} 가입 코드: ${row.code}\n${origin}\n위 주소에서 [회원가입]을 누르고 이 코드를 넣어 주세요.`;
