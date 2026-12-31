// V13.279 학습 첫 화면 A · B가 같이 쓰는 것. 이미 받아 둔 데이터(A.data)만 쓰고 새 서버 요청은 없다.
// 고른 학생만 불러온다(modules/screen-choice.js). 2주 뒤 지울 곳은 CHANGES_v13.279.0.md에 있다.
import { CHARACTERS, PET_FORMS, petForm, cardTier } from '../modules/core.js';
import { avatar, petKey } from '../modules/character.js';
import { icon, esc, num } from '../modules/ui.js';
import { artOr } from '../modules/emblems.js';
import { petDisplayName } from '../modules/pet-moments.js';

/* 오늘 할 일 하나로 정리한다: 무엇을(title), 얼마나(tiles · done/goal), 큰 버튼(cta) */
export function today(A, h) {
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
  if (!left) return { kind: 'done', eyebrow: `단어 학습 · ${name}`, title: `${name} 단어 다 외웠어요!`, done, goal: words.length, tiles, stamp: '다 외움!', cta: '시험으로 확인하기', attr: 'data-go="exam"', pose: 'cheer' };
  return { kind: 'go', eyebrow: `단어 학습 · ${name}`, title: done ? `${left}개만 더 외우면 끝!` : `${name} 단어를 외워요`, done, goal: words.length, tiles, cta: done ? '이어서 외우기' : '단어 외우기', attr: 'data-study="vocab"', pose: 'normal' };
}
export function petOf(A) {
  const p = A.data.profile, g = A.data.stats, x = g.pet || { key: p.avatar_key, level: g.level || 1, form: petForm(g.level) };
  const key = petKey(x.key), form = Math.max(0, Math.min(3, Number(x.form || 0))), level = Number(x.level || 1);
  return { key, form, level, c: CHARACTERS[key], name: form ? petDisplayName(x) : '???', tier: cardTier(level), draw: pose => avatar(x.key, { accessory: p.avatar_accessory, frame: p.avatar_frame, form, size: 'home-featured', expression: form ? pose : 'normal' }) };
}
export const bar = (t, label) => t.goal ? `<span class="stl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${t.goal}" aria-valuenow="${t.done}" aria-label="${label}"><i><u style="transform:scaleX(${(t.done / t.goal).toFixed(3)})"></u></i><b>${t.done}<small>/${t.goal}</small></b></span>` : '';
export const cta = t => `<button type="button" class="stl-cta is-${t.kind}" ${t.attr}><span>${t.cta}</span>${icon('arrow')}</button>`;

/* 나머지 길: 큰 버튼과 같은 '단어 학습'도 고등은 남긴다(추천 학습과 다른 곳이다). */
export function others(A, h, t) {
  const line = h.studyHubProgress(A), none = A.grammarData && !(A.grammarData.passages || []).length && !(A.grammarData.sets || []).length;
  const list = [
    t.attr.includes('"vocab"') || t.kind === 'soon' ? null : ['vocab', '단어 학습', line.vocab, artOr('study-vocab', icon('practice'), 'hub-art')],
    ['grammar', '어법·어휘', none ? '자료 준비 중이에요' : line.grammar, artOr('study-grammar', icon('records'), 'hub-art')],
    h.blankVisible(A) ? ['blank', '빈칸영작', line.blank, artOr('study-blank', icon('exam'), 'hub-art')] : null,
    h.listenVisible(A) ? ['listen', '듣기', A.data.listen.done ? `끝낸 문항 ${num(A.data.listen.done)}/${num(A.data.listen.total)}` : '연습지와 함께 들어요', icon('sound')] : null
  ].filter(Boolean);
  return `<div class="stl-more n${list.length}">${list.map(([key, name, sub, art]) => `<button type="button" class="stl-tile ${key}" data-study="${key}"><span class="stl-tile-art">${art}</span><span class="stl-tile-text"><b>${name}</b><small>${esc(sub)}</small></span>${icon('chevron')}</button>`).join('')}</div>${h.starPracticeButton(A, 'in-hub')}`;
}
