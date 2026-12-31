// 학습 첫 화면 시안 A/B. 이미 받아 둔 데이터(A.data)만 쓰고 새 서버 요청은 없다. run.mjs가 진짜 앱에 끼워 돌린다.
import { CHARACTERS, PET_FORMS, petForm, cardTier } from '/modules/core.js';
import { avatar, petKey } from '/modules/character.js';
import { icon, esc, num } from '/modules/ui.js';
import { artOr } from '/modules/emblems.js';
import { petDisplayName } from '/modules/pet-moments.js';

/* 오늘 할 일 하나로 정리한다: 무엇을(title), 얼마나(tiles · done/goal), 큰 버튼(cta) */
function today(A, h) {
  const d = A.data, g = d.stats, active = d.active_practice_summary, q = d.daily_quest;
  if (active) {
    const done = Number(active.score_total || 0), goal = Math.max(1, Number(active.target || 1));
    return { kind: 'go', eyebrow: active.daily_quest ? '오늘의 추천 학습' : active.run_mode === 'test' ? '진행 중인 실전' : '진행 중인 연습', title: `${Math.max(0, goal - done)}개만 더 풀면 끝!`, done, goal,
      tiles: [['푼 문제', done, 'ok'], ['남은 문제', Math.max(0, goal - done), 'left']], cta: '이어서 풀기', attr: 'data-quick-practice="true"', pose: 'happy' };
  }
  if (q?.target > 0) {
    const goal = Number(q.goal_today || q.target), done = Number(q.done_today || 0), mix = q.mix || {};
    if (q.completed_today) return { kind: 'done', eyebrow: '오늘의 추천 학습', title: '오늘 목표 달성!', done: goal, goal,
      tiles: [['오늘 푼 단어', num(g.today_total || goal), 'ok'], ['경험치', `+${num(g.today_xp || 0)}`, 'xp'], ['연속 학습', `${num(g.streak || 0)}일`, 'fire']], cta: '한 번 더 하기', attr: 'data-quick-practice="true"', pose: 'cheer' };
    return { kind: 'go', eyebrow: '오늘의 추천 학습', title: done ? `오늘 ${goal - done}개 남았어요` : `오늘은 ${q.target}개만 끝내요`, done, goal,
      tiles: [['오답', mix.wrong || 0, 'wrong'], ['복습', mix.review || 0, 'review'], ['새 단어', mix.new || 0, 'new']], cta: done ? '오늘 학습 계속' : '오늘 학습 시작', attr: 'data-quick-practice="true"', pose: 'normal' };
  }
  if (h.noWordsYet(A)) return { kind: 'soon', eyebrow: `${d.profile.class_name || ''} 단어장`, title: '새 단어를 준비하고 있어요', note: '선생님이 올려 주시면 여기에서 바로 시작해요.', done: 0, goal: 0, tiles: [], cta: '펫 돌보러 가기', attr: 'data-go="home"', pose: 'normal' };
  // 중등 · 초등: 추천 학습이 없으니 지금 외우는 범위가 오늘 할 일이다.
  const { state, active: code } = h.vocabRangeChoices(A), words = state.words.filter(w => String(w.range_code) === code);
  if (!code || !words.length) return { kind: 'go', eyebrow: '단어 학습', title: '오늘 외울 범위를 골라요', done: 0, goal: 0, tiles: [], cta: '단어 외우기', attr: 'data-study="vocab"', pose: 'normal' };
  const known = h.knownWords(d.profile.id), done = words.filter(w => known.has(w.id)).length, left = words.length - done, name = h.lessonLabel(A, code);
  const tiles = [['남은 단어', left, 'left'], ['외운 단어', done, 'ok'], ['오늘 푼 문제', num(g.today_total || 0), 'new']];
  if (!left) return { kind: 'done', eyebrow: `단어 학습 · ${name}`, title: `${name} 단어 다 외웠어요!`, done, goal: words.length, tiles, cta: '시험으로 확인하기', attr: 'data-go="exam"', pose: 'cheer' };
  return { kind: 'go', eyebrow: `단어 학습 · ${name}`, title: done ? `${left}개만 더 외우면 끝!` : `${name} 단어를 외워요`, done, goal: words.length, tiles, cta: done ? '이어서 외우기' : '단어 외우기', attr: 'data-study="vocab"', pose: 'normal' };
}
function petOf(A) {
  const p = A.data.profile, g = A.data.stats, x = g.pet || { key: p.avatar_key, level: g.level || 1, form: petForm(g.level) };
  const key = petKey(x.key), form = Math.max(0, Math.min(3, Number(x.form || 0))), level = Number(x.level || 1);
  return { key, form, level, c: CHARACTERS[key], name: form ? petDisplayName(x) : '???', tier: cardTier(level), draw: pose => avatar(x.key, { accessory: p.avatar_accessory, frame: p.avatar_frame, form, size: 'home-featured', expression: form ? pose : 'normal' }) };
}
const bar = (t, label) => t.goal ? `<span class="sm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${t.goal}" aria-valuenow="${t.done}" aria-label="${label}"><i><u style="transform:scaleX(${(t.done / t.goal).toFixed(3)})"></u></i><b>${t.done}<small>/${t.goal}</small></b></span>` : '';
const cta = t => `<button type="button" class="sm-cta is-${t.kind}" ${t.attr}><span>${t.cta}</span>${icon('arrow')}</button>`;

/* 나머지 길: 큰 버튼과 같은 '단어 학습'도 고등은 남긴다(추천 학습과 다른 곳이다). */
function others(A, h, t) {
  const line = h.studyHubProgress(A), none = A.grammarData && !(A.grammarData.passages || []).length && !(A.grammarData.sets || []).length;
  const list = [
    t.attr.includes('"vocab"') || t.kind === 'soon' ? null : ['vocab', '단어 학습', line.vocab, artOr('study-vocab', icon('practice'), 'hub-art')],
    ['grammar', '어법·어휘', none ? '자료 준비 중이에요' : line.grammar, artOr('study-grammar', icon('records'), 'hub-art')],
    h.blankVisible(A) ? ['blank', '빈칸영작', line.blank, artOr('study-blank', icon('exam'), 'hub-art')] : null,
    h.listenVisible(A) ? ['listen', '듣기', A.data.listen.done ? `끝낸 문항 ${num(A.data.listen.done)}/${num(A.data.listen.total)}` : '연습지와 함께 들어요', icon('sound')] : null
  ].filter(Boolean);
  return `<div class="sm-more n${list.length}">${list.map(([key, name, sub, art]) => `<button type="button" class="sm-tile ${key}" data-study="${key}"><span class="sm-tile-art">${art}</span><span class="sm-tile-text"><b>${name}</b><small>${esc(sub)}</small></span>${icon('chevron')}</button>`).join('')}</div>${h.starPracticeButton(A, 'in-hub')}`;
}

/* A — 펫 카드: 홈 펫 카드의 학습판. 등급 테두리 · 그림 창 · 펫 색을 그대로 쓰고, 기술 칸 자리에 오늘 할 양을 넣는다. */
function viewA(A, h) {
  const t = today(A, h), p = petOf(A);
  return `<h1 class="sm-sr">학습</h1><section class="partner-card-v1358 tier-${p.tier.key} sm-a is-${t.kind}" style="--pet:${p.c.color};--pet-light:${p.c.light};--pet-soft:${p.c.soft}" aria-label="오늘 학습">
    <div class="partner-face partner-front"><div class="partner-inner">
      <span class="partner-head"><span class="partner-stage">${PET_FORMS[p.form]}</span><span class="partner-name">${esc(p.name)}</span><span class="partner-lv"><small>Lv.</small><b>${p.level}</b></span></span>
      <span class="partner-art">${p.draw(t.pose)}${t.kind === 'done' ? '<span class="sm-stamp">오늘 끝!</span>' : ''}</span>
      <div class="sm-what"><small>${esc(t.eyebrow)}</small><strong>${esc(t.title)}</strong>${t.note ? `<p>${esc(t.note)}</p>` : ''}</div>
      ${t.tiles.length ? `<div class="sm-tiles n${t.tiles.length}">${t.tiles.map(([n, v, k]) => `<span class="k-${k}"><b>${v}</b><small>${n}</small></span>`).join('')}</div>` : ''}
      ${bar(t, t.title)}
      ${cta(t)}
    </div></div>
  </section>${others(A, h, t)}`;
}

/* B — 오늘의 길: 펫이 깃발까지 걸어간다. 푼 만큼 발자국이 차고 펫이 앞으로 간다. 큰 버튼은 늘 엄지 자리(메뉴 바로 위)에 있다. */
const ROAD = [[34, 150], [62, 141], [92, 137], [122, 139], [152, 146], [182, 152], [212, 151], [240, 143], [264, 130], [282, 115]];
function viewB(A, h) {
  const t = today(A, h), p = petOf(A), k = t.goal ? t.done / t.goal : 0, at = Math.round(k * (ROAD.length - 1));
  const sum = t.tiles.reduce((n, [, v]) => n + (Number(v) || 0), 0), mixed = t.tiles.some(([, , x]) => x === 'wrong');
  return `<h1 class="sm-sr">학습</h1><section class="sm-b is-${t.kind}" aria-label="오늘 학습">
    <div class="sm-scene">
      <svg class="sm-land" viewBox="0 0 350 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="l1" d="M0 96Q60 58 130 88T262 74T350 92V190H0Z"/><path class="l2" d="M0 128Q80 98 170 124T350 104V190H0Z"/><path class="road" d="M14 160Q90 124 150 146T246 142T292 108"/>
        ${ROAD.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4.2" class="${t.goal && i <= at && k > 0 ? 'on' : ''}"/>`).join('')}</svg>
      <div class="sm-say"><small>${esc(t.eyebrow)}</small><strong>${esc(t.title)}</strong></div>
      <span class="sm-flag">${artOr('study-daily', '', 'sm-flag-art')}</span>
      <span class="sm-pet" style="--k:${k.toFixed(3)}">${p.draw(t.pose)}</span>
      <span class="sm-who"><i>${PET_FORMS[p.form]}</i><b>${esc(p.name)}</b> Lv.${p.level}</span>
      ${t.goal ? `<span class="sm-count"><b>${t.done}</b>/${t.goal}</span>` : ''}
    </div>
    ${t.tiles.length ? `<div class="sm-mix ${mixed ? 'by-size' : ''}">${t.tiles.map(([n, v, x]) => `<span class="k-${x}" style="flex-grow:${mixed && sum ? Math.max(4, Number(v) || 0) : 1}"><b>${v}</b><small>${n}</small></span>`).join('')}</div>` : t.note ? `<p class="sm-note">${esc(t.note)}</p>` : ''}
  </section>${others(A, h, t)}<div class="sm-dock">${cta(t)}</div>`;
}
export const studyMock = (A, v, h) => `<div class="sm sm-v-${v}">${v === 'a' ? viewA(A, h) : viewB(A, h)}</div>`;
