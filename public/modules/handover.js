// V13.277 학생 인계 카드: 학생 상세 창의 [인계 카드](한 명) · 학생 표에서 여러 명 고르고 [인계 카드](한 반).
// GET /api/teacher/handover/:id를 한 명씩 차례로 받아(한꺼번에 부르지 않는다, HANDOVER_MAX명까지) A4 한 장씩 보여 주고 인쇄한다.
// 화면의 종이가 그대로 인쇄된다(public/v13277.css). 글이 길면 글자를 줄여 한 장에 맞춘다. 자동 새로고침 없음.
import { esc, num, icon, api, toast } from './ui.js';
import { itemTitle } from './teacher-results.js';

export const HANDOVER_MAX = 60;   // 여러 명 고르기 상한(BULK_MAX)과 같은 값
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const kst = at => new Date(Number(at) + 9 * 3600000);
const md = at => at ? `${kst(at).getUTCMonth() + 1}/${kst(at).getUTCDate()}` : '-';
const ymd = at => { const d = kst(at); return `${d.getUTCFullYear()}. ${d.getUTCMonth() + 1}. ${d.getUTCDate()}.`; };

// 선생님 메모 한 줄의 "누가 · 언제"(상세 창과 같이 쓴다).
export const noteWho = n => `${esc(n.name)} · ${md(n.at)}${n.edited_at ? ` (${n.edited_by && n.edited_by !== n.name ? `${esc(n.edited_by)} ` : ''}${md(n.edited_at)} 고침)` : ''}`;

const bookRow = b => `<tr><td>${esc(b.title)}</td><td class="bar"><i><b style="width:${Math.min(100, b.conquest)}%"></b></i></td><td class="n">${num(b.conquest)}%</td><td class="n">${num(b.started)}</td><td class="n">${num(b.mastered)}</td><td class="n">${num(b.total)}</td></tr>`;
export function handoverSheet(c, { by = '' } = {}) {
  const s = c.student, y = c.study, p = c.progress, max = Math.max(1, ...y.wd);
  const figs = [['연속 학습', `${num(y.streak)}일`, ''], ['이번 주 맞힌 단어', `${num(y.week_correct)}개`, `${num(y.week_days)}일 공부`], ['지난주 맞힌 단어', `${num(y.last_week_correct)}개`, `${num(y.last_week_days)}일 공부`],
    ['정답률', y.practice_count ? `${num(y.accuracy)}%` : '-', '최근 연습 20번'], ['마지막 공부', md(y.last), `누적 연습 ${num(y.practice_count)}번`]];
  const before = p.before ? `<tr class="ho-before"><td colspan="6">옮기기 전 · ${esc([p.before.school, p.before.class_name].filter(Boolean).join(' '))}</td></tr>${p.before.books.map(bookRow).join('')}` : '';
  const tests = c.tests.map(t => `<tr><td>${esc(itemTitle(t, { name: t.school, division: t.division }))}${t.school && t.school !== s.school ? ` <small>${esc(t.school)}</small>` : ''}</td><td class="n">${md(t.at)}</td><td class="n">${num(t.tries)}번</td><td class="n"><b>${num(t.score)}점</b></td></tr>`).join('');
  return `<article class="ho-sheet" aria-label="${esc(s.name)} 인계 카드"><div class="ho-in">
    <header><div><small>학생 인계 카드</small><h2>${esc(s.name)}${s.active ? '' : ' <em>숨김</em>'}</h2><p>${esc([s.school, s.class_name].filter(Boolean).join(' · '))}</p></div><p class="ho-made">${ymd(c.at)} 기준${by ? `<br>${esc(by)}` : ''}</p></header>
    <section><h3>최근 학습량</h3><div class="ho-figs">${figs.map(([k, v, sub]) => `<div><small>${k}</small><b>${v}</b><span>${sub}</span></div>`).join('')}</div>
      <div class="ho-week" role="img" aria-label="이번 주 요일별 맞힌 단어">${DAYS.map((d, i) => `<div><span>${d}</span><i><b style="width:${Math.round(y.wd[i] / max * 100)}%"></b></i><em>${num(y.wd[i])}</em></div>`).join('')}</div></section>
    <div class="ho-two">
      <section><h3>단어장 진도 <small>다 외운 범위 ${num(p.mastered)} / ${num(p.total)} · 정복도 ${num(p.conquest)}%</small></h3>
        ${p.books.length || before ? `<table><thead><tr><th>단어장</th><th colspan="2">정복도</th><th class="n">시작</th><th class="n">외움</th><th class="n">전체</th></tr></thead><tbody>${p.books.map(bookRow).join('')}${p.more ? `<tr><td colspan="6" class="ho-more">그 밖의 단어장 ${num(p.more)}권</td></tr>` : ''}${before}</tbody></table>` : '<p class="ho-none">이 반에 보이는 단어장이 없어요.</p>'}
        ${p.grammar.items ? `<p class="ho-line">어법 · 다 한 지문 ${num(p.grammar.mastered)} / ${num(p.grammar.items)}</p>` : ''}</section>
      <section><h3>최근 시험 <small>같은 시험은 마지막 점수</small></h3>
        ${tests ? `<table><thead><tr><th>시험</th><th class="n">날짜</th><th class="n">본 횟수</th><th class="n">점수</th></tr></thead><tbody>${tests}</tbody></table>` : '<p class="ho-none">아직 본 시험이 없어요.</p>'}</section>
    </div>
    <section><h3>자주 틀리는 단어 <small>${c.wrong.total ? `아직 못 외운 단어 ${num(c.wrong.total)}개 중 많이 틀린 순` : ''}</small></h3>
      ${c.wrong.list.length ? `<ol class="ho-words">${c.wrong.list.map(w => `<li><b>${esc(w.word)}</b><span>${esc(w.meaning)}</span><em>${num(w.wrong)}번</em></li>`).join('')}</ol>` : '<p class="ho-none">자주 틀리는 단어가 없어요.</p>'}</section>
    <section class="ho-notes"><h3>선생님 메모</h3>
      ${c.notes.length ? `<ul class="${c.notes.length > 3 ? 'two' : ''}">${c.notes.map(n => `<li><p>${esc(n.text).replace(/\n/g, '<br>')}</p><small>${noteWho(n)}</small></li>`).join('')}</ul>` : '<p class="ho-none">남긴 메모가 없어요.</p>'}</section>
    <footer><span class="ho-with">선생님끼리만 보는 자료예요. 학생 · 학부모께 보일 때는 메모를 빼고 인쇄해 주세요.</span><span>SUMUS VOCA</span></footer>
  </div></article>`;
}

// 한 장에 맞추기: 넘치면 글자 크기(--ho)를 조금씩 줄인다. 모든 크기가 이 값을 따라간다.
function fit(sheet) {
  const inner = sheet.firstElementChild;
  let size = 1;
  sheet.style.setProperty('--ho', size);
  while (inner.scrollHeight > inner.clientHeight + 1 && size > 0.56) { size = Math.round((size - 0.02) * 100) / 100; sheet.style.setProperty('--ho', size); }
}

let closeOpen = null;
export function openHandover(ids, { by = '', title = '' } = {}) {
  closeOpen?.();
  const list = [...new Set(ids)].slice(0, HANDOVER_MAX), many = list.length > 1, prior = document.activeElement;
  const root = document.createElement('div');
  root.className = 'ho'; root.tabIndex = -1;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '학생 인계 카드');
  root.innerHTML = `<div class="ho-top"><b>인계 카드${many ? ` ${num(list.length)}명` : ''}</b><span class="ho-state" role="status"></span>
    <label class="ho-switch"><input type="checkbox" checked data-ho-notes> 메모 넣기</label>
    <button type="button" class="btn primary" data-ho-print disabled>${icon('download')} 인쇄 · PDF 저장</button><button type="button" class="st2-x" data-ho-close aria-label="닫기">${icon('x')}</button></div>
    <div class="ho-pages"></div>`;
  document.body.append(root);
  document.body.classList.add('ho-open');
  const pages = root.querySelector('.ho-pages'), state = root.querySelector('.ho-state'), print = root.querySelector('[data-ho-print]'), withNotes = root.querySelector('[data-ho-notes]');
  let open = true, busy = true;
  const names = [];
  const fitAll = () => { root.classList.add('measure'); pages.querySelectorAll('.ho-sheet').forEach(fit); root.classList.remove('measure'); };
  // 폰에서는 종이를 화면 폭에 맞춰 줄여 보인다(인쇄 크기는 그대로).
  const zoom = () => root.style.setProperty('--ho-zoom', Math.min(1, (root.clientWidth - 24) / 794));
  const close = () => { if (!open) return; open = false; closeOpen = null; removeEventListener('resize', zoom); document.removeEventListener('keydown', onKey, true); root.remove(); document.body.classList.remove('ho-open'); if (prior?.isConnected) prior.focus(); };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const nodes = [...root.querySelectorAll('button:not(:disabled),input')], first = nodes[0], last = nodes.at(-1), at = document.activeElement;
    if (!root.contains(at) || (e.shiftKey ? at === first || at === root : at === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  };
  closeOpen = close;
  document.addEventListener('keydown', onKey, true);
  addEventListener('resize', zoom); zoom();
  root.querySelector('[data-ho-close]').onclick = close;
  withNotes.onchange = () => { root.classList.toggle('no-notes', !withNotes.checked); fitAll(); };
  print.onclick = () => {
    const old = document.title, day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    document.title = `인계카드_${many ? title || `${names.length}명` : names[0] || ''}_${day}`; // PDF로 저장할 때 파일 이름
    addEventListener('afterprint', () => { document.title = old; }, { once: true });
    fitAll();
    print.blur();
    window.print();
  };
  root.focus();
  (async () => {
    const failed = [];
    for (const [i, id] of list.entries()) {
      state.textContent = many ? `${num(i + 1)} / ${num(list.length)}명 불러오는 중…` : '불러오는 중…';
      try {
        const card = await api('/teacher/handover/' + encodeURIComponent(id)); // 한 명씩 차례로
        if (!open) return;
        names.push(card.student.name);
        pages.insertAdjacentHTML('beforeend', handoverSheet(card, { by }));
        root.classList.add('measure'); fit(pages.lastElementChild); root.classList.remove('measure');
      } catch (err) { if (!open) return; failed.push(err?.message || ''); if (!many) toast(err.message); }
    }
    await document.fonts?.ready;
    if (!open) return;
    busy = false; fitAll();
    print.disabled = !names.length;
    state.textContent = failed.length ? (many ? `${num(failed.length)}명은 불러오지 못했어요. 닫고 다시 열어 주세요.` : failed[0]) : '';
  })();
  return { close, busy: () => busy };
}
