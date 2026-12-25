import { esc, num, icon } from './ui.js';
import { avatar } from './character.js';
import { coin } from './emblems.js';
import { SUDOKU, LEVELS, LEVEL_KEYS, boxShape, sudokuTime } from './sudoku-rules.js';
import { picture, petSrc } from './sudoku-show.js';

// V13.268 스도쿠 화면 조각: 첫 화면 · 내 기록(달력) · 순위 · 결과. 문자열만 만든다(서버 요청 · 상태는 sudoku.js).
export const dayLabel = (day, opts = { month: 'long', day: 'numeric', weekday: 'long' }) => new Date(`${day}T12:00:00+09:00`).toLocaleDateString('ko-KR', { ...opts, timeZone: 'Asia/Seoul' });
const LINE = {
  undo: '<path d="M8 6 4 10l4 4"/><path d="M4 10h10a5 5 0 0 1 0 10h-3"/>',
  erase: '<path d="M9 5h11v14H9l-6-7z"/><path d="m12 9 5 6m0-6-5 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  gear: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  cell: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 9v6M9 12h6"/>',
  digit: '<path d="M8 9.5 11 7v10"/><rect x="3.5" y="3.5" width="17" height="17" rx="5"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  learn: '<path d="M3 9.5 12 5l9 4.5-9 4.5z"/><path d="M7 11.8V16q5 3.4 10 0v-4.2"/>',
  next: '<path d="m9 5 7 7-7 7"/>'
};
export const draw = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[name]}</svg>`;

// 작은 판 그림: 처음 있는 숫자와 내가 채운 칸(2)을 색으로. 하던 판은 진짜 모양을 그린다.
export function miniBoard(size, cells) {
  const { h, w } = boxShape(size), u = 60 / size;
  const paint = cells.map((v, c) => { if (!v) return ''; const r = Math.floor(c / size), k = c % size, on = (Math.floor(r / h) + Math.floor(k / w)) % 2; return `<rect x="${k * u + .5}" y="${r * u + .5}" width="${u - 1}" height="${u - 1}" rx="${size === 6 ? 2 : 1.4}" class="${v === 2 ? 'me' : on ? 'b' : 'a'}"/>`; }).join('');
  return `<svg viewBox="0 0 60 60" aria-hidden="true">${paint}${Array.from({ length: size / w - 1 }, (_, i) => `<path d="M${(i + 1) * w * u} 0V60"/>`).join('')}${Array.from({ length: size / h - 1 }, (_, i) => `<path d="M0 ${(i + 1) * h * u}H60"/>`).join('')}</svg>`;
}
// 난이도 카드의 견본: 점대칭으로 놓은 숫자 자리(실제 문제가 아니다). 어려울수록 비어 있다.
const DEMO = { easy: '101001010110001011', normal: '10100110100101001001100101001001010011010', hard: '01000100100010010001000100100100010010000' };
const demo = k => { const n = LEVELS[k].size ** 2, s = DEMO[k]; return Array.from({ length: n }, (_, i) => Number(s[Math.min(i, n - 1 - i)])); };

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const weekday = day => new Date(`${day}T12:00:00Z`).getUTCDay();
// 이번 주 일곱 칸(지난달 날은 비워 둔다). 푼 날은 펫 도장.
function weekStrip(d, cal, pet) {
  const today = Number(d.day.slice(8)), w = weekday(d.day), done = new Set(cal.days);
  return `<ol class="sd-week" aria-label="이번 주 오늘의 스도쿠">${WEEK.map((name, i) => { const n = today - w + i, on = done.has(n), out = n < 1; return `<li class="${on ? 'on' : ''}${i === w ? ' today' : ''}${i > w || out ? ' later' : ''}" aria-label="${name}요일${on ? ' 완료' : i === w ? ' 오늘' : ''}"><small>${name}</small><span>${on ? `<img src="${petSrc(pet)}" alt="" data-stamp="${n}">` : ''}</span></li>`; }).join('')}</ol>`;
}
const streakText = cal => cal.streak > 1 ? `<b>${cal.streak}일</b> 이어서 푸는 중` : cal.streak === 1 ? '하루 풀었어요. 내일도 만나요!' : '오늘부터 도장을 모아 볼까요?';

export function homeView({ v, level, pet, saved, pending, codes, label, coming, grade, first }) {
  const d = v.daily, dl = LEVELS[d.level], cal = v.calendar || { days: [], streak: 0 }, left = v.left ?? SUDOKU.DAILY, L = LEVELS[level];
  const learn = `<button type="button" class="sd-learn${first ? ' first' : ''}" data-sd="lesson">${draw('learn')}<span><b>${first ? '스도쿠가 처음인가요?' : '연습판'}</b><small>${first ? '1분 연습판에서 규칙부터 배워요' : '규칙을 처음부터 다시'}</small></span>${draw('next')}</button>`;
  return `<div class="sd-home">
    ${pending ? `<section class="sd-pending" role="status"><b>아직 보내지 못한 결과가 있어요</b><button type="button" class="btn primary" data-sd="resend" data-id="${esc(pending.id)}">다시 보내기</button></section>` : ''}
    <section class="sd-hero" aria-label="오늘의 스도쿠">
      <div class="sd-hero-top"><div><small>${dayLabel(d.day)}</small><h2>오늘의 스도쿠</h2><p>${dl.size}×${dl.size} ${dl.label} · ${esc(grade)} 친구들과 시간 겨루기</p></div>${picture('daily', pet, d.done ? 'happy' : 'cheer')}</div>
      ${weekStrip(d, cal, pet)}
      <p class="sd-streak">${streakText(cal)}</p>
      ${d.done ? `<div class="sd-hero-done">${icon('check')}<span><small>오늘 완료${d.done.hints ? ` · 힌트 ${d.done.hints}번` : ''}</small><b>${sudokuTime(d.done.ms)}</b></span><button type="button" class="btn" data-sd="board">순위 보기</button></div>`
      : `<div class="sd-row"><button type="button" class="btn sd-go" data-sd="daily">${d.live ? '이어서 하기' : '시작하기'}</button><button type="button" class="btn sd-ghost" data-sd="board">순위</button></div>`}
    </section>
    ${first ? learn : ''}
    <section class="sd-free" aria-label="자유 판"><header><h2>자유 판</h2><span class="sd-pips" aria-label="오늘 코인 받는 판 ${left}판 남음">${left ? '코인 판' : '오늘 코인 판 끝'} ${Array.from({ length: SUDOKU.DAILY }, (_, i) => `<i class="${i < left ? 'on' : ''}">${coin()}</i>`).join('')}</span></header>
      ${v.free && pending?.id !== v.free.id ? `<button type="button" class="sd-resume" data-sd="resume"><span class="sd-mini">${miniBoard(LEVELS[v.free.level].size, saved ? saved.values.map((x, c) => !x ? 0 : saved.puzzle[c] === '.' ? 2 : 1) : demo(v.free.level))}</span><span><b>하던 판 이어서 하기</b><small>${LEVELS[v.free.level].label}${saved ? ` · 빈칸 ${saved.values.filter(x => !x).length}개` : ''}</small></span>${draw('next')}</button>` : ''}
      <div class="sd-levels" role="group" aria-label="난이도">${LEVEL_KEYS.map(k => { const X = LEVELS[k], best = v.best?.[k]; return `<button type="button" class="sd-level ${k}" data-sd="level" data-k="${k}" aria-pressed="${k === level}"><span class="sd-mini">${miniBoard(X.size, demo(k))}</span><b>${X.label}</b><small>${X.size}×${X.size}</small><em>${coin()}${SUDOKU.COINS[k]}</em><small class="sd-best">${best ? `최고 ${sudokuTime(best)}` : '도전 전'}</small></button>`; }).join('')}</div>
      <button type="button" class="btn ${v.free ? '' : 'primary'} sd-wide" data-sd="start"><span id="sd-start-label">${startLabel(level, !!v.free)}</span></button>
    </section>
    <div class="sd-links"><button type="button" data-sd="records">${draw('calendar')}<span><b>내 기록</b><small>달력 · 난이도별</small></span></button>${first ? '' : learn}</div>
    <p class="sd-foot">힌트 단어 <b>${coming ? '준비 중' : codes ? esc(label) : '아직 안 골랐어요'}</b>${coming ? ' · 게임은 그대로 할 수 있어요' : ''}</p>
  </div>`;
}
export const startLabel = (level, running) => `${LEVELS[level].label} ${running ? '새 판 시작' : '시작하기'}`;

export function recordsView({ v, pet }) {
  const cal = v.calendar, today = Number(v.daily.day.slice(8)), [y, m] = cal.month.split('-').map(Number), firstDay = weekday(`${cal.month}-01`), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), done = new Set(cal.days);
  return `<div class="sd-home">
    <section class="sd-card sd-cal"><header><h2>${m}월의 스도쿠</h2><span>${done.size ? `도장 ${done.size}개` : '첫 도장을 찍어 봐요'}</span></header>
      <ol class="sd-month" aria-label="${m}월 달력">${WEEK.map(x => `<li class="head" aria-hidden="true">${x}</li>`).join('')}${Array.from({ length: firstDay }, () => '<li class="blank" aria-hidden="true"></li>').join('')}${Array.from({ length: n }, (_, i) => { const x = i + 1, on = done.has(x); return `<li class="${on ? 'on' : ''}${x === today ? ' today' : ''}${x > today ? ' later' : ''}" aria-label="${x}일${on ? ' 완료' : ''}">${on ? `<img src="${petSrc(pet)}" alt="">` : ''}<span>${x}</span></li>`; }).join('')}</ol>
      <dl class="sd-two"><div><dt>이어서 푼 날</dt><dd>${cal.streak}일</dd></div><div><dt>가장 길게</dt><dd>${cal.longest}일</dd></div></dl>
    </section>
    <section class="sd-card"><h2>난이도별 기록</h2>
      <table class="sd-table"><thead><tr><th scope="col">난이도</th><th scope="col">내 최고</th><th scope="col">푼 판</th><th scope="col">힌트 없이</th></tr></thead><tbody>${LEVEL_KEYS.map(k => `<tr><th scope="row">${LEVELS[k].label}</th><td><b>${v.best?.[k] ? sudokuTime(v.best[k]) : '—'}</b></td><td>${num(v.counts?.[k] || 0)}</td><td>${num(v.clean?.[k] || 0)}</td></tr>`).join('')}</tbody></table>
      <p class="sd-small">내 최고 시간은 힌트를 쓰지 않은 판으로 정해요.</p>
    </section></div>`;
}

const face = pet => pet ? avatar(pet, { size: 'mini' }) : icon('user');
export function boardView(b, back) {
  const sub = r => [esc(r.school), r.hints ? `힌트 ${r.hints}번` : '힌트 없이'].filter(Boolean).join(' · '), name = r => `${esc(r.name)}${r.me ? ' (나)' : ''}`;
  const top = b.rows.slice(0, 3), stand = [top[1], top[0], top[2]].filter(Boolean);
  return `<p>${dayLabel(b.day)} · ${esc(b.grade)} · ${num(b.total)}명 완료</p>
    ${b.rows.length ? `<ol class="sd-podium">${stand.map(r => `<li class="p${r.rank}${r.me ? ' me' : ''}"><span class="sd-face" aria-hidden="true">${face(r.pet)}</span><b>${name(r)}</b><strong>${sudokuTime(r.ms)}</strong><small>${r.hints ? `힌트 ${r.hints}번` : '힌트 없이'}</small><i>${r.rank}위</i></li>`).join('')}</ol>
      <ol class="sd-list">${b.rows.slice(3).map(r => `<li class="${r.me ? 'me' : ''}"><i>${r.rank}</i><span class="sd-face" aria-hidden="true">${face(r.pet)}</span><span class="sd-who"><b>${name(r)}</b><small>${sub(r)}</small></span><strong>${sudokuTime(r.ms)}</strong></li>`).join('')}</ol>`
    : `<p class="sd-empty">${back ? '어제는 끝낸 친구가 없어요.' : '아직 끝낸 친구가 없어요. 첫 번째로 풀어 보세요!'}</p>`}
    ${b.me && !b.me.rank ? `<p>내 시간 ${sudokuTime(b.me.ms)}${b.me.unranked ? ' · 순위에는 들어가지 않았어요.' : ` · ${SUDOKU.BOARD_ROWS}위 밖이에요.`}</p>` : ''}<p class="sd-small">학생마다 하루 첫 완료 기록만 올라가요. 순위에는 코인이 없어요.</p>`;
}

export function resultView({ res, v, pet, petWith, words }) {
  const L = LEVELS[res.level], daily = res.mode === 'daily', best = v.best?.[res.level], kind = daily ? 'daily' : res.level;
  const why = { daily: `오늘 코인 판(${SUDOKU.DAILY}판)을 다 써서 코인은 없어요. 기록은 남아요.`, fast: '너무 빨리 끝나서 기록과 코인이 없어요.', stale: '시작한 지 하루가 지나서 기록과 코인이 없어요.' }[res.reason] || '';
  const gap = res.before ? Math.abs(Math.round((res.before - res.ms) / 1000)) : 0;
  const note = res.record && res.before ? `지난 최고보다 <b>${sudokuTime(gap * 1000)}</b> 빨라졌어요!` : res.record ? '첫 기록이 생겼어요. 다음 판에 넘어 볼까요?' : res.hints ? '힌트로 배운 방법, 다음 판에서 혼자 써 봐요.' : best && gap ? `최고 기록까지 ${sudokuTime(gap * 1000)} 남았어요.` : '';
  return `<div class="sd-result">
    <div class="sd-frame" id="sd-frame">${picture(kind, pet)}${res.record ? `<span class="sd-ribbon">${icon('star')}${res.first ? '첫 기록' : '신기록'}</span>` : ''}</div>
    <section class="sd-card">
      <p class="sd-kicker">${esc(petWith)} 함께 그림 완성!</p><h2>${daily ? '오늘의 스도쿠' : L.label} ${L.size}×${L.size}</h2>
      <strong class="sd-time" aria-label="걸린 시간 ${sudokuTime(res.ms)}">${sudokuTime(res.ms)}</strong>
      ${why ? `<p>${why}</p>` : note ? `<p>${note}</p>` : ''}
      <dl class="sd-three"><div><dt>코인</dt><dd>${res.coins ? `${coin()}+${num(res.coins)}` : '0'}</dd></div><div><dt>힌트</dt><dd>${res.hints ? `${res.hints}번` : '없이!'}</dd></div><div><dt>내 최고</dt><dd>${best ? sudokuTime(best) : '—'}</dd></div></dl>
      ${daily && !['fast', 'stale'].includes(res.reason) ? `${weekStrip(v.daily, v.calendar, pet)}<p class="sd-streak">${streakText(v.calendar)}</p>` : ''}${daily ? '<p id="sd-rank" role="status">순위를 보는 중…</p>' : ''}
    </section>
    ${words.length ? `<section class="sd-card sd-met"><h2>이번 판에서 만난 단어</h2><ul>${words.map(w => `<li class="${w.ok ? 'ok' : ''}"><b lang="en">${esc(w.en)}</b><span>${esc(w.ko)}</span><i>${w.ok ? '맞힘' : '다시 보기'}</i></li>`).join('')}</ul></section>` : ''}
    <div class="sd-row sd-end"><button type="button" class="btn" data-sd="home">첫 화면</button><button type="button" class="btn primary" data-sd="${daily ? 'board' : 'again'}">${daily ? '순위 보기' : '한 판 더'}</button></div>
  </div>`;
}
