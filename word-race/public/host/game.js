// 게임 진행 화면: 카운트다운 · 문제 · 정답 공개
import { $, $$, esc, el, sleep, fitText, josa, avatarHtml, countUp, POS_NAME } from './util.js';
import { feed, banner, clearBanners } from './ui.js';
import { icon } from './ic.js';
import { plateHtml } from '/shared/plate.js';
import { heartbeat } from './fx.js';
import { pulse, shine, punch, sparks, calm } from './juice.js';
import { HEART_SVG, bellSvg, STAGE_NAMES, stageOf, stagesOf, namesHtml } from './bell.js';

const KIND_LABEL = {
  mc_en_ko: ['abc', '영어 → 뜻'], mc_ko_en: ['language', '뜻 → 영어'], type_ko: ['pencil', '뜻 쓰기'], type_en: ['keyboard', '영어 쓰기'], trivia: ['bulb', '상식 퀴즈!'],
};
const ITEM_IC = { first: 'bulb', pic: 'photo', double: 'multiplier-2x' };
const areaOf = (kind, cat) => kind === 'trivia' ? 'quiz' : kind === 'grammar' ? (cat === '지문' ? 'pass' : 'gram') : 'word';
const GTYPE_LABEL = { choose: '어법 선택', concept: '개념 퀴즈', error: '틀린 곳 찾기', blank: '빈칸 채우기', classify: '분류하기', ox: 'O / X', type: '쓰기' };
// 문법 문장: [[구간]] → 밑줄 ①~④, ___ → 빈칸
function grammarHtml(text, gtype) {
  let i = 0;
  let h = esc(text).replace(/\[\[(.+?)\]\]/g, (_, seg) => `<u class="gseg" data-i="${i}"><sup>${NUMS[i++] || ''}</sup>${seg}</u>`);
  h = h.replace(/_{3,}/g, '<span class="gap">&nbsp;?&nbsp;</span>');
  return h;
}
const segsOf = (text) => [...String(text).matchAll(/\[\[(.+?)\]\]/g)].map(m => m[1]);
const NUMS = ['①', '②', '③', '④'];
// '영어 → 뜻' 의 화살표는 제목 글꼴(Ssurround)에 모양이 없어서 아이콘으로 바꿔 그린다
const arrowed = s => esc(s).replace(/\s*→\s*/g, ` ${icon('arrow-right', 'arr', 2.6)} `);
// 보기 모양 (● ▲ ■ ★) — 폰과 같은 순서. 흰 반투명 동그라미 안에 그린다
const SHAPE_SVG = [
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c.5 0 .9.3 1.2.7l8.3 14.6c.6 1-.1 2.2-1.2 2.2H3.7c-1.1 0-1.8-1.2-1.2-2.2L10.8 3.9c.3-.4.7-.7 1.2-.7z" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
];
// 문제 종류가 바뀔 때 띄우는 띠 (다음은 영어 쓰기!)
const TYPE_NAME = { mc_en_ko: ['abc', '영어 → 뜻'], mc_ko_en: ['language', '뜻 → 영어'], type_ko: ['pencil', '뜻 쓰기'], type_en: ['keyboard', '영어 쓰기'], trivia: ['bulb', '상식 퀴즈'] };
const WORD_KINDS = new Set(['mc_en_ko', 'mc_ko_en', 'type_ko', 'type_en']);
/** 역전 계산: prevRank 보다 순위가 올라 누군가를 앞지른 친구들 (passed = 앞지른 친구 pid) */
export function overtakesOf(ranking = []) {
  const out = [];
  for (const p of ranking) {
    if (p.prevRank == null || p.rank == null || !(p.rank < p.prevRank)) continue;
    const passed = ranking.filter(o => o.pid !== p.pid && o.prevRank != null && o.prevRank < p.prevRank && o.rank > p.rank).map(o => o.pid);
    if (passed.length) out.push({ pid: p.pid, rank: p.rank, jump: p.prevRank - p.rank, passed });
  }
  return out.sort((a, b) => a.rank - b.rank || b.jump - a.jump);
}
const RING_R = 96, RING_C = 2 * Math.PI * RING_R;
// 정답 공개 첫 순간: 3D 무대가 캐릭터 반응(점프·울음·졸음)을 크게 보여 주는 동안 화면 아래쪽을 비워 둔다
const REACT_MS = 2600;

export function createGame(root, ctx) {
  const trk = () => ctx.race || ctx.tile || null;   // 카트 레이스 트랙 또는 사라지는 땅 3D (같은 메서드 이름: question · reveal · after · markAnswered · itemFx)
  root.innerHTML = `
    <div class="q-card card t-word" id="gCard">
      <div class="q-head">
        <span class="q-num" id="gNum"></span>
        <span class="q-bell" id="gBell" hidden></span>
        <span class="q-revive" id="gRevive" hidden></span>
        <span class="q-kind" id="gKind"></span>
        <span class="q-steps" id="gSteps" hidden></span>
        <span class="q-pos" id="gPos"></span>
        <span class="q-final" id="gFinal" hidden></span>
        <span class="q-say-box" id="gSay"></span>
      </div>
      <div class="q-prompt-box" id="gPromptBox"><div class="q-prompt" id="gPrompt"></div></div>
      <div class="q-answer" id="gAnswer" hidden></div>
    </div>
    <div class="q-side" id="gSide">
      <div class="q-timer" id="gTimer">
        <svg viewBox="0 0 240 240">
          <circle class="ring-bg" cx="120" cy="120" r="${RING_R}"/>
          <circle class="ring-fg" id="gRing" cx="120" cy="120" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="0" transform="rotate(-90 120 120)"/></svg>
        <b id="gSec">0</b><small>초</small>
      </div>
      <div class="q-count card" id="gCount"><b id="gCountN">0</b><span id="gCountTx">/<i id="gCountOf">0</i>명 응답</span></div>
      <div class="q-stats card" id="gStats" hidden></div>
    </div>
    <div class="q-choices" id="gChoices"></div>
    <div class="q-typing card" id="gTyping" hidden></div>
    <div class="q-typed" id="gTyped" hidden></div>
    <div class="rv-bar" id="gRv" aria-live="polite"></div>
    <div class="q-paused" id="gPaused" hidden><div>${icon('player-pause')}잠깐 멈춤!</div><small>선생님이 다시 시작하면 계속해요</small></div>`;

  const R = id => $('#' + id, root);
  let q = null;            // 현재 문제
  let frozenLeft = null;   // 일시정지 시 남은 ms
  let lastSec = -1;
  let raf = 0;
  let revealed = false;
  let lastTypeKey = null;  // 직전 문제 종류 (띠 보여주기용)
  let intro = null, introQi = -1;   // 마지막 문제 소개 (FINAL QUESTION)
  let sayWord = '';
  let reactTimer = 0;
  let bellTok = 0;         // 골든벨 공개 연출 순서 (다음 문제가 오면 끊는다)
  let lastReveal = null;   // 골든벨: 패자부활전 버튼 다시 그릴 때

  /* ---------------- 타이머 (rAF, 쓰기만 함) ---------------- */
  const ring = R('gRing'), secEl = R('gSec'), timerEl = R('gTimer');
  function loop() {
    raf = 0;
    if (!q || revealed) return;
    const left = frozenLeft != null ? frozenLeft : Math.max(0, q.endsAt - ctx.now());
    const total = (q.timeLimit || 15) * 1000;
    ring.style.strokeDashoffset = String(RING_C * (1 - Math.max(0, Math.min(1, left / total))));
    const sec = Math.ceil(left / 1000);
    if (sec !== lastSec) {
      lastSec = sec;
      secEl.textContent = sec;
      const urgent = sec <= 5 && sec > 0;
      timerEl.classList.toggle('urgent', urgent);
      timerEl.classList.toggle('last', urgent && sec <= 2);
      // 마지막 5초: 주황 → 산호색 + 숨 쉬듯 두근 + 낮은 '똑' 소리 (빨간 번쩍·큰 흔들림 없이 은은하게)
      if (urgent && frozenLeft == null) {
        ctx.sfx('low', { n: sec });
        if (sec <= 3) ctx.st('shake', .06 * (4 - sec));
        thump(sec);
      }
    }
    if (frozenLeft == null) raf = requestAnimationFrame(loop);
  }
  function startLoop() { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }

  function thump(sec) {
    if (calm()) return;
    secEl.animate([{ transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  }

  /* ---------------- 카운트다운 ---------------- */
  let cdToken = 0;
  async function countdown(endsAt, { race = false, tile = false, hex = false } = {}) {
    const tok = ++cdToken;
    const trk = race || tile || hex;   // 땅 없애기도 3D 가 바탕. 카트 레이스·사라지는 땅: 3D 가 바탕이라 흐림 없이 (게임 화면 배치도 같은 틀)
    lastTypeKey = null; introQi = -1; closeIntro(true);
    const ov = $('#overlay');
    ov.hidden = false;
    // 카트 레이스: 흐림 없이 출발 신호등 (트랙의 출발선이 보이게)
    const cfgNow = ctx.state.config || {};
    const tcd = trk ? '' : cfgNow.style === 'bell' ? ' t-bell' : cfgNow.style === 'boss' ? ' t-boss' : cfgNow.mode === 'team' ? ' t-team' : '';
    ov.className = 'overlay cd' + (trk ? ' race' : '') + (tile ? ' istile' : '') + (hex ? ' ishex' : '') + tcd;
    root.classList.toggle('race', trk);
    root.classList.toggle('istile', tile);
    root.classList.toggle('ishex', hex);
    root.classList.toggle('cdown', trk);
    // 기본·골든벨: 준비~ 동안 지난 문제의 '0초 · 0명 응답'·빈 카드 글자가 비치지 않게
    root.classList.toggle('cdsoft', !trk);
    ov.innerHTML = race || hex
      ? `<div class="cd-lights" id="cdLights"><i></i><i></i><i></i></div><div class="cd-num" id="cdNum"></div>`
      : `<div class="cd-ready">준비~</div><div class="cd-num" id="cdNum"></div>`;
    ctx.bgm(null);
    const num = $('#cdNum', ov), lights = race || hex ? $$('#cdLights i', ov) : [];
    let shown = null;
    while (tok === cdToken) {
      const left = endsAt - ctx.now();
      const s = Math.ceil(left / 1000);
      const label = s > 0 ? String(Math.min(3, s)) : race || hex ? '출발!' : '시작!';
      if (label !== shown) {
        shown = label;
        num.textContent = label;
        num.className = 'cd-num' + (s > 0 ? '' : ' go');
        if (race || hex) { const lit = s > 0 ? 4 - Math.min(3, s) : 3; lights.forEach((l, i) => { l.className = s > 0 ? (i < lit ? 'on' : '') : 'go'; }); }
        num.animate([{ transform: 'scale(2.4) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.9) rotate(2deg)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
        if (s > 0) ctx.sfx('tick', { n: Math.min(3, s) }); else ctx.sfx('go');
        if (s > 0) ctx.st('shake', 0.18); else { ctx.st('shake', .3); pulse('good'); }
      }
      if (left < -700) break;
      await sleep(50);
    }
    if (tok === cdToken) { hideOverlay(); root.classList.remove('cdown', 'cdsoft'); }
  }
  function hideOverlay() {
    const ov = $('#overlay');
    if (!ov.classList.contains('cd')) return;
    // 숫자가 툭 사라지지 않게: 복사본이 0.22초 동안 부드럽게 사라진다 (진짜 오버레이는 바로 비워 다음 장면을 막지 않음)
    if (!ov.hidden && !calm() && !ov.classList.contains('race')) {
      const g = ov.cloneNode(true); g.removeAttribute('id'); g.classList.add('cd-ghost');
      ov.parentNode.insertBefore(g, ov.nextSibling); setTimeout(() => g.remove(), 260);
    }
    ov.hidden = true; ov.innerHTML = ''; ov.className = 'overlay';
  }

  /* ---------------- 문제 ---------------- */
  function showQuestion(nq, { restore = false } = {}) {
    cdToken++; hideOverlay(); clearBanners();
    q = nq; revealed = false; frozenLeft = null; lastSec = -1;
    clearTimeout(reactTimer);
    root.classList.remove('revealed', 'react', 'rv-only', 'cdown', 'cdsoft');
    const isT = !!ctx.isTile?.(), race = !!ctx.isRace?.() || isT;   // 사라지는 땅도 카트 레이스와 같은 배치 (3D 바탕 + 위 띠 + 오른쪽 카드)
    root.classList.toggle('race', race);
    root.classList.toggle('istile', isT);
    // 협동 보스전: 오른쪽 칸에 까먹구름 + 체력 (기본·골든벨·카트는 그대로)
    const bossOn = !!ctx.isBoss?.();
    root.classList.toggle('boss', bossOn);
    if (bossOn) ctx.boss?.question({ restore });
    const kind = q.isTrivia ? 'trivia' : q.kind;
    const card = R('gCard');
    const area = areaOf(kind, q.cat);
    card.className = `q-card card k-${kind} t-${area}`;
    R('gTimer').className = `q-timer t-${area}`;
    R('gNum').textContent = `${q.n} / ${q.total}`;
    const kl = kind === 'grammar' ? [q.cat === '지문' ? 'file-text' : 'text-grammar', `${q.cat === '지문' ? '지문' : '문법'}${q.part ? ' · ' + q.part : ''}`] : (KIND_LABEL[kind] || ['abc', '']);
    R('gKind').innerHTML = `${icon(kl[0])}${arrowed(kl[1])}`;
    R('gKind').className = 'q-kind';
    const pos = kind === 'grammar' ? (GTYPE_LABEL[q.gtype] || '') : !q.isTrivia && q.pos ? (POS_NAME[q.pos] || q.pos) : '';
    R('gPos').textContent = pos; R('gPos').hidden = !pos;
    // 골든벨 머리: 배지 + 남은 친구 + 단계 (기본 게임은 그대로)
    const bell = ctx.isBell?.() && q.style === 'bell';
    bellTok++;
    root.classList.toggle('bell', !!bell);
    card.classList.toggle('revive', !!(bell && q.revive));
    R('gBell').hidden = !bell; R('gSteps').hidden = !bell; R('gRevive').hidden = !(bell && q.revive);
    R('gKind').hidden = !!bell;
    if (bell) { renderBellHead(); R('gRevive').innerHTML = `${HEART_SVG}패자부활전`; ctx.syncBell?.(); }
    R('gAnswer').hidden = true;
    sayWord = ''; R('gSay').innerHTML = '';
    // 마지막 문제: 배지 (+ 소개를 못 봤으면 짧게, 화면을 막지 않고)
    const isFinal = q.final === true || (q.final == null && q.n > 1 && q.n === q.total);
    const x2 = q.x2 === true;
    card.classList.toggle('final', isFinal);
    R('gFinal').hidden = !isFinal || q.style === 'bell';   // 골든벨은 머리줄에 단계가 있어 FINAL 배지는 생략 (점수도 의미 없음)
    R('gFinal').innerHTML = isFinal ? `${icon('flag')}FINAL${x2 ? `<em>${icon('multiplier-2x')}점수 2배</em>` : ''}` : '';
    let shortIntro = false;
    if (!isFinal) closeIntro();
    else if (!restore) {
      if (intro) closeIntro();
      else if (introQi !== q.qi) { finalIntro({ x2, short: true, forQi: q.qi }); shortIntro = true; }
    }
    const prompt = R('gPrompt');
    const isEn = kind === 'mc_en_ko' || kind === 'type_ko';
    if (kind === 'grammar') {
      const askLine = q.ask ? `<div class="g-ask">${esc(q.ask)}</div>` : '';
      prompt.innerHTML = askLine + `<div class="g-sent">${grammarHtml(q.prompt || '', q.gtype)}</div>`;
      prompt.className = 'q-prompt grammar ' + (q.gtype === 'concept' || q.gtype === 'type' ? 'ko' : 'en');
    } else {
      prompt.textContent = q.prompt || '';
      prompt.className = 'q-prompt ' + (kind === 'trivia' ? 'trivia' : isEn ? 'en' : 'ko');
    }
    R('gPromptBox').style.height = '';
    requestAnimationFrame(() => {
      if (kind === 'grammar') fitText(prompt, (q.prompt || '').length > 140 ? 60 : 76, 26, { lines: 4 });
      else if (kind === 'trivia') fitText(prompt, 78, 40, { lines: 3 });
      else fitText(prompt, isEn ? 150 : 112, 44, { lines: 2 });
    });

    // 보기 또는 입력 안내
    const choices = R('gChoices'), typing = R('gTyping');
    R('gTyped').hidden = true; R('gTyped').innerHTML = '';
    if (Array.isArray(q.choices) && q.choices.length) {
      choices.hidden = false; typing.hidden = true;
      const segs = kind === 'grammar' && q.gtype === 'error' ? segsOf(q.prompt) : null;
      choices.classList.toggle('two', q.choices.length === 2);
      choices.innerHTML = q.choices.map((c0, i) => { const c = segs ? (segs[i] || c0) : c0; return `
        <div class="tile c${i}" style="--d:${i * 70}ms">
          <span class="t-num">${SHAPE_SVG[i] || ctx.shapes[i]}</span>
          <span class="t-txt ${kind === 'mc_ko_en' ? 'en' : ''}">${esc(c)}</span>
          <span class="t-shape">${NUMS[i]}</span>
          <span class="t-bar"></span><span class="t-cnt"></span>
        </div>`; }).join('');
      requestAnimationFrame(() => $$('.t-txt', choices).forEach(t => fitText(t, kind === 'mc_ko_en' ? 58 : 50, 26, { lines: 2 })));
    } else {
      choices.hidden = true; typing.hidden = false;
      const slots = kind === 'type_en' && q.len ? `<div class="slots">${Array.from({ length: Math.min(q.len, 18) }, (_, i) => `<span style="--d:${i * 50}ms"></span>`).join('')}</div><div class="slots-n">${q.len}글자</div>` : '';
      typing.innerHTML = `${slots}<div class="type-msg">${icon('device-mobile')}폰에 정답을 써 주세요</div>`;
    }

    // 사이드 (타이머 + 응답 수)
    R('gTimer').hidden = false; R('gCount').hidden = false; R('gStats').hidden = true;
    R('gCountTx').innerHTML = `/<i id="gCountOf">0</i>명 ${bell && q.revive ? '도전' : '응답'}`;
    R('gCountN').textContent = q.answered || 0;
    R('gCountOf').textContent = Math.max(+(q.of ?? ctx.onlineCount()) || 0, q.answered || 0);   // 서버 재시작 직후 of=0 이어도 "18/0명" 이 안 되게
    R('gPaused').hidden = true;
    $('#itemFeed').innerHTML = '';
    $('#floatLayer').innerHTML = '';

    const typeKey = kind === 'grammar' ? 'g:' + (q.cat === '지문' ? '지문' : '문법') : kind;
    if (!restore) {
      card.animate([{ transform: 'translateY(-40px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
      ctx.sfx('whoosh');
      if (bell && q.revive) reviveBanner();
      else if (typeKey !== lastTypeKey && !shortIntro) typeRibbon(kind, area, q);
      if (kind === 'trivia') ctx.sfx('boost');
    }
    lastTypeKey = typeKey;
    ctx.st('setMode', 'game');
    ctx.st('clearAnswered');
    ctx.st('camFocus', 'question', { sec: q.timeLimit || 15 });
    trk()?.question({ restore, n: q.n, total: +q.total || 0 });
    ctx.bgm(climaxNow(isFinal) ? 'climax' : 'game');
    startLoop();
  }

  // 배경음 '클라이맥스': 마지막 문제 · 보스 체력 25% 이하 · 카트 레이스 마지막 바퀴
  function climaxNow(isFinal) {
    if (isFinal) return true;
    const b = ctx.state.boss;
    if (b && b.max > 0 && !b.ko && b.hp / b.max <= .25) return true;
    const tl = ctx.state.tile;   // 사라지는 땅: 마지막 몇 명 · 칸이 얼마 안 남으면 긴장 BGM
    if (tl && (tl.alive ?? 99) > 0 && ((tl.alive ?? 99) <= 3 || (tl.fresh ?? 99) <= Math.max(6, (tl.alive || 0) * 2))) return true;
    const rc = ctx.state.race;
    if (rc && rc.lapLen) {
      const lead = Math.max(0, ...(ctx.state.ranking || []).map(p => +p.score || 0));
      if (lead >= Math.max(1, (rc.laps || 3) - 1) * rc.lapLen) return true;
    }
    return false;
  }

  /* ---------------- 골든벨 ---------------- */
  function renderBellHead() {
    const b = ctx.state.bell; if (!b || !q) return;
    R('gBell').innerHTML = `${bellSvg('qb-ic')}<b>골든벨</b><span class="qb-alive">남은 친구 <em>${b.alive ?? 0}</em>/${b.start || b.alive || 0}</span>`;
    const cur = stageOf(q.level), list = stagesOf(ctx.state.config, b.levels);
    if (!list.includes(cur)) list.push(cur), list.sort();
    R('gSteps').innerHTML = list.map((st, i) => `${i ? icon('arrow-right', 'qs-arr', 2.6) : ''}<span class="qs ${st === cur ? 'on' : st < cur ? 'done' : ''}"><i>${i + 1}</i>${st === cur ? `${i + 1}단계 ` : ''}${STAGE_NAMES[st]}</span>`).join('');
  }
  function reviveBanner() {
    $$('.type-ribbon').forEach(x => x.remove());
    banner(`<span class="bic">${HEART_SVG}</span><div><small>패자부활전!</small><b>탈락한 친구만 도전</b><span class="rb-sub">맞히면 목숨 1개로 다시 무대에!</span></div>`, { cls: 'revive-banner', ms: 2800 });
    ctx.sfx('fanfare');
  }
  // 정답 공개 옆 패널: 패자부활전 버튼 (탈락한 친구가 있고 마지막 문제가 아닐 때)
  function bellCtrlHtml(r) {
    const b = ctx.state.bell; if (!b || !r || r.last) return '';
    const outN = ctx.state.players.filter(p => p.out).length;
    if (!outN) return '';
    return `<button class="btn mid revive-btn ${b.reviveNext ? 'on' : ''}" data-g="revive">${HEART_SVG}<span>${b.reviveNext ? '패자부활전 취소' : '패자부활전 열기'}<small>${b.reviveNext ? `다음 문제는 탈락한 ${outN}명만 도전` : `탈락한 친구 ${outN}명`}</small></span></button>`;
  }
  function nextLabel(r) {
    const b = ctx.state.bell;
    if (r.last) return `${icon('trophy')}최종 결과`;
    if (b && b.reviveNext) return `패자부활전 시작${icon('arrow-right')}`;
    if (b && r.bell?.over) return `골든벨 보기${bellSvg('nb-bell')}`;
    return `다음${icon('arrow-right')}`;
  }
  function onRevive() {
    const st = R('gStats'); if (!lastReveal || st.hidden) return;
    const old = $('.revive-btn', st);
    const html = bellCtrlHtml(lastReveal);
    if (old) old.outerHTML = html || '';
    const nb = $('[data-g="next"]', st);
    if (nb) { const ring = $('.nring', nb); nb.innerHTML = nextLabel(lastReveal); nb.append(ring || Object.assign(document.createElement('i'), { className: 'nring' })); }
  }
  // 공개 뒤 골든벨 연출: 하트 깨짐 → (반응 장면 끝나면) 관객석으로 / 부활!
  async function bellSequence(r, results) {
    const b = r.bell, tk = ++bellTok, alive = () => tk === bellTok;
    const wasOut = x => (b.revive ? !x.sitOut : !!x.practice);
    // 1) 하트만 먼저 (자리는 그대로: 공개 전 탈락 상태)
    const mid = {};
    for (const x of results) mid[x.pid] = { lives: x.revived ? 0 : x.lives, out: wasOut(x) };
    await sleep(650); if (!alive()) return;
    if (b.lost?.length) { ctx.st('setBell', ctx.bellSeats(mid), { lost: b.lost }); ctx.sfx('pop'); }
    if (b.safe) {
      await sleep(350); if (!alive()) return;
      banner(`<span class="bic emo">😮‍💨</span><div><small>모두 틀렸어요!</small><b>이번엔 봐줄게요</b></div>`, { cls: 'safe-banner', ms: 2400 });
      ctx.sfx('whoosh');
    }
    // 2) 반응 장면이 끝나면 자리 이동 (탈락 → 관객석, 부활 → 무대)
    await sleep(Math.max(200, REACT_MS + 300 - 650 - (b.safe ? 350 : 0))); if (!alive()) return;
    ctx.st('setBell', ctx.bellSeats(), { out: b.out, revived: b.revived, outText: '탈락' });
    const P = id => ctx.player(id);
    if (b.revived?.length) {
      ctx.sfx('fanfare'); ctx.sfx('rankup'); ctx.confetti();
      banner(`<span class="bic">${HEART_SVG}</span><div><small>부활! 다시 무대로</small><b>${namesHtml(b.revived.map(P))}</b></div>`, { cls: 'revived-banner', ms: 2800 });
    } else if (b.revive) {
      banner(`<span class="bic">${icon('mood-smile')}</span><div><small>이번엔 아무도 부활하지 못했어요</small><b>다음 기회에!</b></div>`, { cls: 'out-banner', ms: 2400 });
    } else if (b.out?.length) {
      ctx.sfx('out');
      banner(`<span class="bic">${icon('mood-smile')}</span><div><small>아쉽게 탈락! 관객석에서 계속 풀어요</small><b>${namesHtml(b.out.map(P))}</b></div>`, { cls: 'out-banner', ms: 2600 });
    }
    renderBellHead();
  }

  /* ---------------- 다음 문제 종류 띠 (1.2초, 화면을 막지 않음) ---------------- */
  function typeRibbon(kind, area, qq) {
    const [ic, name] = kind === 'grammar' ? [qq.cat === '지문' ? 'file-text' : 'text-grammar', qq.cat === '지문' ? '지문 문제' : '문법 문제'] : (TYPE_NAME[kind] || ['abc', '단어 문제']);
    const lead = qq.n === 1 ? '첫 문제는' : '다음은';
    $$('.type-ribbon').forEach(x => x.remove());
    const t = document.createElement('div');
    t.className = `type-ribbon t-${area}`;
    t.innerHTML = `<span class="tr-ic">${icon(ic)}</span><small>${lead}</small><b>${arrowed(name)}!</b>`;
    $('#frame').append(t);
    setTimeout(() => t.remove(), 1250);
  }

  /* ---------------- 마지막 문제 소개 ----------------
     long: 2.4초 (선생님이 '다음'을 누르면 이걸 먼저 보여 주고, 끝날 때쯤 서버에 next 를 보낸다 → 답할 시간을 잡아먹지 않음)
     short: 1.1초 (소개 없이 문제가 와 버렸을 때. 화면 클릭을 막지 않고 문제 위에 잠깐 겹침) */
  function finalIntro({ x2 = false, short = false, forQi = -1 } = {}) {
    closeIntro(true);
    introQi = forQi;
    const box = document.createElement('div');
    box.className = 'final-intro' + (short ? ' short' : '');
    box.innerHTML = `<div class="fi-box"><small>${icon('flag')}마지막 문제</small><b class="fi-t"><span>FINAL</span><span>QUESTION</span></b>${x2 ? `<span class="fi-x2">${icon('multiplier-2x')}점수 2배!</span>` : ''}</div>`;
    $('#frame').append(box);
    const ms = short ? 1100 : 2400;
    const loud = !ctx.isMuted?.();
    if (short) { ctx.sfx('whoosh'); if (loud) heartbeat(1, 600); }
    else {
      ctx.bgm(null); ctx.sfx('reveal'); if (loud) heartbeat(3, 720);
      [0, 720, 1440].forEach(d => setTimeout(() => { if (intro?.el === box) ctx.st('shake', .22 + d / 5000); }, d));
      if (x2) setTimeout(() => { if (intro?.el === box) { ctx.sfx('rankup'); ctx.confetti(); } }, 1800);
    }
    let done;
    const p = new Promise(r => { done = r; });
    intro = { el: box, done };
    setTimeout(() => { if (intro?.el === box) closeIntro(); }, ms);
    setTimeout(() => done(true), short ? 0 : ms - 180);
    return p;
  }
  function closeIntro(instant) {
    if (!intro) return;
    const { el: box, done } = intro; intro = null;
    done?.(false);
    if (instant) { box.remove(); return; }
    box.classList.add('out'); setTimeout(() => box.remove(), 320);
  }

  let lastPop = 0;
  function onAnswered(m) {
    if (!q || m.qi !== q.qi) return;
    const n = R('gCountN');
    n.textContent = m.count;
    { const of = R('gCountOf'); const v = Math.max(m.of ? +m.of : +of.textContent || 0, +m.count || 0); if (String(v) !== of.textContent) of.textContent = v; }   // 응답 수가 전체보다 크게 보이지 않게
    R('gCount').animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    ctx.st('markAnswered', m.pid);
    trk()?.markAnswered(m.pid);
    const t = performance.now();
    if (t - lastPop > 70) { lastPop = t; ctx.sfx('pop'); }
  }

  function onItemUsed(m) {
    if (q && m.qi !== q.qi) return;
    const p = ctx.player(m.pid);
    const it = { ...(ctx.items[m.item] || { name: m.item }), icon: icon(ITEM_IC[m.item] || 'gift') };
    const team = ctx.state.config?.mode === 'team' && p?.team != null;
    const nm = esc(p?.name || '친구');
    const who = josa(nm, '이', '가');
    if (team) {
      const tc = ctx.teamColors[p.team], tn = ctx.teamNames[p.team];
      feed(`<span class="f-ic">${it.icon}</span><div><small style="color:${tc}">${esc(tn)}</small><b>${who} ${esc(it.name)} 사용!</b><small>팀 전체 공유</small></div>`, { color: tc });
      for (const mate of ctx.state.players) if (mate.team === p.team) ctx.st('itemFx', mate.pid, m.item);
    } else {
      feed(`<span class="f-ic">${it.icon}</span><div><b>${who}</b><small>${esc(it.name)} 사용!</small></div>`, { color: 'var(--quiz)' });
      ctx.st('itemFx', m.pid, m.item);
    }
    trk()?.itemFx(m.pid, m.item);
    ctx.sfx('boost');
  }

  function onPaused() {
    if (!q || revealed) return;
    frozenLeft = Math.max(0, q.endsAt - ctx.now());
    R('gPaused').hidden = false;
    loop();
  }
  function onResumed(m) {
    R('gPaused').hidden = true;
    if (!q) return;
    if (m?.endsAt) q.endsAt = m.endsAt;
    else if (frozenLeft != null) q.endsAt = ctx.now() + frozenLeft;
    frozenLeft = null; lastSec = -1;
    startLoop();
  }

  /* ---------------- 정답 공개 ---------------- */
  // 쓰기 문제 답 요약: 한 줄에 들어가는 만큼만, 나머지는 '+N'
  function oneRow(wall) {
    const chips = [...wall.querySelectorAll('.tchip.bad')], more = wall.querySelector('.tmore');
    if (!chips.length || !more) return;
    chips.forEach(c => { c.style.display = ''; }); more.hidden = true;
    const top0 = wall.firstElementChild.offsetTop, fits = () => chips.every(c => c.style.display === 'none' || c.offsetTop <= top0 + 4) && (more.hidden || more.offsetTop <= top0 + 4);
    let shown = chips.length;
    while (shown > 0 && !fits()) {
      chips[--shown].style.display = 'none';
      more.hidden = false; more.textContent = `+${chips.length - shown}`;
    }
  }
  // 정답 줄: 긴 답은 글자를 줄여서 한 줄에 (잘리지 않게)
  function fitAnswer(ans) {
    const b = ans.querySelector('b'), lab = ans.querySelector('span');
    if (!b) return;
    let size = 64; b.style.fontSize = size + 'px';
    const maxW = ans.clientWidth - (lab ? lab.offsetWidth + 24 : 0);
    while (size > 30 && b.scrollWidth > maxW) { size -= 4; b.style.fontSize = size + 'px'; }
  }
  let revealToken = 0;
  async function showReveal(r, { restore = false } = {}) {
    const tok = ++revealToken;
    revealed = true; cancelAnimationFrame(raf);
    R('gPaused').hidden = true;
    root.classList.add('revealed');
    root.classList.remove('cdown', 'cdsoft');
    const isT = !!ctx.isTile?.(), race = !!ctx.isRace?.() || isT;
    root.classList.toggle('race', race);
    root.classList.toggle('istile', isT);
    // 협동 보스전: 문제 카드 대신 가운데 까먹구름 공격 장면 (위 띠 + 오른쪽 정답률 카드는 바로)
    const bossR = ctx.isBoss?.() && r.boss ? r.boss : null;
    root.classList.toggle('boss', !!bossR);
    // 첫 2.6초: 위쪽 작은 정답 띠만 → 그 뒤 보기별 인원·쓴 답·통계
    // (카트 레이스는 카트가 다 달릴 때까지 띠만, 새로고침이면 바로 결과)
    clearTimeout(reactTimer);
    if (!restore && !bossR) root.classList.add('react');
    else root.classList.remove('react');
    if (!race && !restore && !bossR) reactTimer = setTimeout(() => { if (tok === revealToken) root.classList.remove('react'); }, REACT_MS);
    root.classList.toggle('rv-only', !q || q.qi !== r.qi);
    if (!q || q.qi !== r.qi) {
      // 새로고침 직후 등: 문제 정보가 없으면 정답만
      q = { qi: r.qi, kind: r.kind, prompt: r.prompt || '', n: r.qi + 1, total: '?', choices: null };
    }
    const results = r.results || [];
    // 골든벨: 이번 문제에 진짜로 답해야 했던 친구만 센다 (탈락자 연습·패자부활전에 쉬는 친구 빼고)
    const bellR = ctx.isBell?.() && r.bell ? r.bell : null;
    lastReveal = bellR ? r : null;
    const part = bellR ? results.filter(x => !x.practice && !x.sitOut) : results;
    const okN = part.filter(x => x.ok).length;
    const total = bellR ? part.length : Math.max(results.length, +R('gCountOf').textContent || 0);
    const map = {}; for (const x of results) map[x.pid] = { ok: !!x.ok, answered: x.answered !== false, fast: x.pid === r.fastest, streak: typeof x.streak === 'number' ? x.streak : undefined };
    if (bellR) for (const x of results) if ((x.practice || x.sitOut) && x.answered === false) delete map[x.pid];

    // 정답 띠 (보기 문제는 보기 색·모양 그대로, 쓰기 문제는 초록)
    {
      const hasCh = Array.isArray(q.choices) && q.choices.length && r.answer != null;
      const ti = hasCh ? $$('.tile', R('gChoices'))[r.answer] : null;
      const txt = hasCh ? ($('.t-txt', ti || root)?.textContent || q.choices[r.answer] || '') : (r.answerText || '');
      const rate = !total ? '' : okN === 0 ? `<span class="rv-rate zero">${icon('users')}아무도 못 맞혔어요</span>`
        : okN === total && total > 1 ? `<span class="rv-rate">${icon('users')}<b>모두</b> 맞혔어요!</span>`
        : `<span class="rv-rate">${icon('users')}${total}명 중 <b>${okN}명</b> 맞혔어요</span>`;
      const ansHtml = txt ? `<span class="rv-ans ${hasCh ? 'c' + r.answer : 'typed'}">${hasCh ? `<span class="shp">${SHAPE_SVG[r.answer] || ''}</span>` : ''}<b>${esc(txt)}</b></span>` : '';
      if (bossR || race) {
        // 보스전·카트 레이스 위 띠: 7 / 15 · 문제 단어 → 정답 (목업). 레이스는 이 얇은 띠만 남기고 트랙에 화면을 준다 (race.css)
        const pr = String(q.prompt || '');
        const showPr = pr && q.kind !== 'grammar' && !q.isTrivia && pr.length <= 28;
        R('gRv').innerHTML = `<span class="q-num">${esc(String(q.n ?? r.qi + 1))} / ${esc(String(q.total && q.total !== '?' ? q.total : (ctx.state.total || '?')))}</span>${showPr ? `<b class="bv-pr ${/[가-힣]/.test(pr) ? 'ko' : 'en'}">${esc(pr)}</b>${icon('arrow-right', 'bv-arr', 2.6)}` : '<span class="al">정답</span>'}${ansHtml}`;
      } else {
        // 새로고침 직후(문제 카드 없음): 띠에 '문제 → 정답' (서버가 reveal.prompt 를 같이 준다)
        const pr = root.classList.contains('rv-only') ? String(q.prompt || '') : '';
        const showPr = pr && q.kind !== 'grammar' && !q.isTrivia && pr.length <= 28;
        R('gRv').innerHTML = `${showPr ? `<b class="bv-pr ${/[가-힣]/.test(pr) ? 'ko' : 'en'}">${esc(pr)}</b>${icon('arrow-right', 'bv-arr', 2.6)}` : '<span class="al">정답</span>'}${ansHtml}${rate}`;
      }
    }

    if (!restore) ctx.sfx('reveal');
    R('gRv').classList.toggle('good', okN > 0 && !restore);
    if (race) { /* 무대는 쉬는 중: 트랙이 대신 보여 준다 (아래) */ }
    else if (bossR) ctx.st('reveal', map, { big: false });   // 보스전: 캐릭터는 아래 한 줄 그대로 (맞힌 친구만 깡충 → 별 던지기)
    else if (bellR) ctx.st('reveal', map, { big: !bellR.revive && part.length > 0 && part.length <= 8 });
    else ctx.st('reveal', map, { hold: REACT_MS - 300 });   // 카드가 돌아오기 전에 캐릭터도 제자리로 (겹쳐 보이지 않게)
    if (!race) ctx.st('camFocus', 'reveal');
    // 발음: 단어 문제만 (문법·지문·상식 X), 정답 소리 뒤에 한 번
    const qKind = q.isTrivia ? 'trivia' : (q.kind || r.kind);
    sayWord = WORD_KINDS.has(qKind) && r.word ? String(r.word) : '';
    R('gSay').innerHTML = sayWord ? `<button class="q-say" data-g="say" title="발음 다시 듣기 (R)">${icon('volume')}<b>${esc(sayWord)}</b></button>` : '';
    if (sayWord && !restore) setTimeout(() => { if (tok === revealToken) ctx.say(sayWord); }, 1150);

    if (Array.isArray(q.choices) && q.choices.length && r.answer != null) {
      const tiles = $$('.tile', R('gChoices'));
      const dist = r.dist || [0, 0, 0, 0];
      const max = Math.max(1, ...dist);
      tiles.forEach((t, i) => {
        t.classList.add(i === r.answer ? 'right' : 'wrong');
        $('.t-cnt', t).textContent = (dist[i] || 0) + '명';
        $('.t-bar', t).style.setProperty('--w', String((dist[i] || 0) / max));
        t.classList.add('cnt');   // 'N명' 배지 자리만큼 글자 칸을 줄이고 다시 맞춤 (배지가 보기 글자를 덮지 않게)
      });
      requestAnimationFrame(() => { if (tok === revealToken) tiles.forEach(t => {
        const x = $('.t-txt', t); if (!x) return;
        let fs = parseFloat(x.style.fontSize) || 50, g = 20;
        while (g-- > 0 && fs > 24 && (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1)) { fs = Math.max(24, Math.round(fs * .92)); x.style.fontSize = fs + 'px'; }
      }); });
      if (tiles[r.answer]) $('.t-num', tiles[r.answer]).innerHTML = icon('check', '', 3.2);
      if (tiles[r.answer] && !restore) shine(tiles[r.answer], { delay: 140 });   // 정답 카드: 쾅 키웠다가 빛줄기가 쓱
      if (q.gtype === 'error') { const seg = $(`.gseg[data-i="${r.answer}"]`, R('gPrompt')); if (seg) seg.classList.add('bad'); }
    } else {
      // 쓰기 문제: 정답 크게 + 한 줄 요약 (정답 ✓ N명 · 틀린 답들(이름 없이, 많이 나온 순) · +N)
      const ans = R('gAnswer');
      ans.hidden = false;
      ans.innerHTML = `<span>정답</span> <b>${esc(r.answerText || '')}</b>`;
      requestAnimationFrame(() => fitAnswer(ans));
      R('gTyping').hidden = true;
      const wall = R('gTyped');
      const typed = r.typed || [];
      const okCnt = typed.filter(x => x.ok).length;
      const wrong = new Map();
      for (const x of typed) {
        if (x.ok) continue;
        const t = String(x.text || '').trim(); if (!t) continue;
        const k = t.toLowerCase();
        const w = wrong.get(k) || { t, n: 0 }; w.n++; wrong.set(k, w);
      }
      const wl = [...wrong.values()].sort((a, b) => b.n - a.n);
      wall.hidden = false;
      wall.classList.remove('dense');
      wall.classList.add('sum');
      wall.innerHTML = typed.length
        ? `<div class="tchip ok tc-sum" style="--d:0ms"><i>${icon('check', '', 3)}</i><b>정답</b><em>${okCnt}명</em></div>`
          + wl.map((w, i) => `<div class="tchip bad" style="--d:${Math.min(i + 1, 12) * 45}ms"><i>${icon('x', '', 3)}</i><b>${esc(w.t)}</b>${w.n > 1 ? `<em>×${w.n}</em>` : ''}</div>`).join('')
          + `<span class="tmore" hidden></span>`
        : `<div class="tchip-empty">${icon('zzz')}아무도 답하지 않았어요</div>`;
      requestAnimationFrame(() => oneRow(wall));
    }
    // 쓰기 문제가 아니어도 정답 텍스트 보여주기 (상식 X)
    if (Array.isArray(q.choices) && q.choices.length && r.answerText && q.kind !== 'trivia' && !q.isTrivia) {
      R('gAnswer').hidden = true;
    }
    // 문법: 해설 한 줄 (+ 해석)
    if (q.kind === 'grammar' && (r.explain || r.ko)) {
      const ans = R('gAnswer');
      ans.hidden = false;
      ans.className = 'q-answer g-explain';
      requestAnimationFrame(() => fitText(R('gPrompt'), parseFloat(R('gPrompt').style.fontSize) || 60, 24, { lines: 4 }));
      ans.innerHTML = `${q.gtype === 'type' ? `<span>정답</span> <b>${esc(r.answerText || '')}</b> · ` : q.gtype === 'error' ? `<span>고치기</span> <b>${esc(r.answerText || '')}</b> · ` : ''}<span>${icon('bulb')}해설</span> <b>${esc(r.explain || '')}</b>${r.ko ? `<small>${esc(r.ko)}</small>` : ''}`;
    } else {
      R('gAnswer').className = 'q-answer';
      if (!restore && !R('gAnswer').hidden) { R('gAnswer').classList.add('pop'); shine(R('gAnswer'), { delay: 120 }); }   // 쓰기 문제: 정답 줄이 쾅 + 빛줄기
      // 정답 줄이 생기며 문제 칸이 줄어든다 → 큰 단어가 아래로 잘리지 않게 글자를 줄임
      requestAnimationFrame(() => {
        if (tok !== revealToken) return;
        const p = R('gPrompt'), box = p?.parentElement; if (!p || !box || !box.clientHeight) return;
        let fs = parseFloat(p.style.fontSize) || 0, g = 24;
        while (g-- > 0 && fs > 36 && p.offsetHeight > box.clientHeight + 1) { fs = Math.round(fs * .93); p.style.fontSize = fs + 'px'; }
      });
    }

    // 사이드 통계
    R('gTimer').hidden = true; R('gCount').hidden = true;
    const st = R('gStats');
    st.hidden = false;
    const fast = r.fastest ? ctx.player(r.fastest) : null;
    const pct = total ? Math.round(okN / total * 100) : 0;
    const hotList = results.filter(x => x.ok && x.streak >= 3).sort((a, b) => b.streak - a.streak);
    const hotAll = hotList[0] || null, hotN = hotList.length, maxStreak = hotAll ? hotAll.streak : 0;
    if (bossR) st.innerHTML = bossStatsHtml(r, bossR, okN, total);
    else st.innerHTML = `
      <div class="st-big"><b id="gOkN">0</b><span>/${total}명</span></div>
      <div class="st-lbl">${okN === 0 ? '앗, 다 같이 다시 기억해요!' : pct >= 80 ? '대단해요!' : pct >= 50 ? '정답! 잘했어요' : '정답!'}</div>
      <div class="st-bar"><i style="--w:${pct / 100}"></i></div>
      ${hotAll && !bellR ? `<div class="st-streak t${hotAll.streak >= 10 ? 3 : hotAll.streak >= 5 ? 2 : 1}"><span class="sk-fl">${icon('flame')}</span><div><b>${hotAll.streak}연속 정답!</b><small>${esc(ctx.player(hotAll.pid)?.name || '')}${hotN > 1 ? ` 외 ${hotN - 1}명` : ''}</small></div></div>` : ''}
      ${bellR ? `<div class="st-alive">${HEART_SVG}남은 친구 <b>${bellR.alive}</b>/${bellR.start}</div>` : ''}
      ${fast && !bellR ? `<div class="fast">${avatarHtml(fast, 52)}<div><small>${icon('bolt')}가장 빨리 맞힌 친구</small><b>${plateHtml(fast.name, fast.avatar, { size: 'md', titlePos: 'none' })}</b></div></div>` : ''}
      <button class="btn mid primary next-btn ${bellR?.over && !r.last ? 'bell-go' : ''}" data-g="next">${bellR ? nextLabel(r) : r.last ? `${icon('trophy')}최종 결과` : `다음${icon('arrow-right')}`}<i class="nring"></i></button>
      ${bellR ? bellCtrlHtml(r) : ''}
      ${r.last ? '' : ctx.autoBoxHtml()}`;
    const okTo = bossR ? (bossR.acc | 0) : okN;
    // 연속 정답 불꽃: 3연속 이상인 친구가 있으면 결과 카드에 불꽃이 점점 커지며 불씨가 튄다
    if (hotAll && !bossR && !bellR) {
      const sk = $('.st-streak', st);
      if (sk && !restore) setTimeout(() => { if (tok === revealToken) sparks($('.sk-fl', sk), 8 + (sk.classList.contains('t3') ? 12 : sk.classList.contains('t2') ? 6 : 0), { cls: sk.classList.contains('t3') ? 'blue' : '', ms: 1300 }); }, 220);
    }
    if (restore) $('#gOkN', st).textContent = okTo;
    else {
      countUp($('#gOkN', st), 0, okTo, 700);
      st.animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    }

    // 보스전: 별 던지기 → 피해 → 체력 줄기 (→ 단어 먹기 · KO). 역전·왕관·점수 띄우기는 없음 (반 전체가 한 팀)
    if (bossR) {
      ctx.boss?.reveal(r, { restore });
      if (restore) return;
      await sleep(380);
      if (tok !== revealToken) return;
      ctx.sfx(okN ? 'correct' : 'wrong');
      pulse(okN ? 'good' : 'soft');
      return;
    }

    // 카트 레이스: 트랙에서 달리기·주인공 카메라 → 끝나면 자세한 결과 + 순위판은 결과 카드 밑으로
    if (race) {
      if (restore) { requestAnimationFrame(() => { if (tok === revealToken) trk()?.after(statsBottom()); }); return; }
      const rr = trk() ? trk().reveal(r) : { ms: REACT_MS, done: sleep(REACT_MS) };
      Promise.race([rr.done, sleep(rr.ms + 2500)]).then(() => {
        if (tok !== revealToken) return;
        root.classList.remove('react');
        requestAnimationFrame(() => { if (tok === revealToken) trk()?.after(statsBottom()); });
      });
      await sleep(380);
      if (tok !== revealToken) return;
      ctx.sfx(okN ? (maxStreak >= 3 ? 'correct2' : 'correct') : 'wrong', { streak: maxStreak });
      if (okN) { ctx.confetti(); flash(); } else pulse('soft');
      return;
    }
    if (restore) return;

    await sleep(380);
    if (tok !== revealToken) return;
    // 맞힌 친구가 있으면 '정답' (3연속 이상이면 더 신나는 '정답2'), 아무도 못 맞혔으면 부드러운 '오답' — 빨간 번쩍 없이 보랏빛 은은한 펄스
    ctx.sfx(okN ? (maxStreak >= 3 ? 'correct2' : 'correct') : 'wrong', { streak: maxStreak });
    if (okN) ctx.confetti();
    floatGains(results, r.fastest);
    celebrate(part, okN, total, tok);
    if (!okN) pulse('soft');
    if (maxStreak >= 3 && !bellR) setTimeout(() => { if (tok === revealToken) ctx.sfx('combo', { n: maxStreak }); }, 700);
    if (bellR) { bellSequence(r, results); return; }   // 골든벨: 역전·왕관 대신 목숨 연출

    // 역전! (1등이 바뀐 건 따로 크게)
    const leaderChange = !!(r.leader && r.prevLeader && r.leader !== r.prevLeader);
    const ots = overtakesOf(r.ranking || []).filter(o => o.pid !== r.leader || !leaderChange).slice(0, 2);
    await sleep(1000);
    if (tok !== revealToken) return;
    ots.forEach((o, i) => setTimeout(() => { if (tok === revealToken) { ctx.st('overtake', o.pid, o.passed); ctx.sfx('rankup'); } }, i * 450));
    if (ots.length) { await sleep(700 + ots.length * 450); if (tok !== revealToken) return; }

    // 왕관 이동
    if (r.leader && r.leader !== r.prevLeader) {
      const lp = ctx.player(r.leader);
      if (leaderChange) {
        ctx.st('overtake', r.leader, [r.prevLeader], { big: true });
        ctx.sfx('rankup');
        await sleep(900);
        if (tok !== revealToken) return;
        ctx.st('camFocus', 'leader', { pid: r.leader, hold: 1800 });
      }
      ctx.st('setLeader', r.leader);
      ctx.sfx('rankup');
      if (lp) banner(`<span class="bic">${icon('crown')}</span><div><small>${r.prevLeader ? '1등 역전!' : '1등 등장!'}</small><b>${esc(lp.name)}</b></div>`, { cls: 'leader-banner', ms: 2400 });
    }
  }

  // 보스전 오른쪽 카드: 반 정답률 · 콤보 · 이번 공격 · 다음 (퇴치하면 '결과 보기')
  function bossStatsHtml(r, b, okN, total) {
    const combo = b.combo >= 2 ? `<span class="bs-ctag">${icon('flame')}콤보 x${b.combo}!<small>공격 ×${(+b.mul || 1).toFixed(1)}</small></span>`
      : b.combo === 1 ? `<span class="bs-ctag soft">${icon('flame')}콤보 시작!</span>`
        : `<span class="bs-ctag off">70% 넘으면 콤보!</span>`;
    const label = b.ko ? `${icon('trophy')}결과 보기` : r.last ? `${icon('trophy')}최종 결과` : `다음${icon('arrow-right')}`;
    return `
      <div class="bs-al">반 정답률</div>
      <div class="st-big bs-acc"><b id="gOkN">0</b><span>%</span></div>
      ${combo}
      <div class="st-bar"><i style="--w:${Math.max(0, Math.min(1, (b.acc | 0) / 100))}"></i></div>
      <div class="bs-sum"><span>${okN}/${total}명 맞힘</span><span>공격 <b>${(b.dmg || 0).toLocaleString('ko-KR')}</b></span></div>
      <button class="btn mid primary next-btn ${b.ko ? 'boss-go' : ''}" data-g="next">${label}<i class="nring"></i></button>
      ${r.last || b.ko ? '' : ctx.autoBoxHtml()}`;
  }

  // 결과 카드(오른쪽) 아래 끝 (1920×1080 기준 px) — 카트 순위판 자리
  function statsBottom() {
    // (전환 애니메이션 중이라 화면 위치 대신 배치 값으로: 오른쪽 칸 top + 카드 아래 끝)
    const st = R('gStats'), side = R('gSide');
    if (!st || st.hidden) return 476;
    return Math.round(side.offsetTop + st.offsetTop + st.offsetHeight) + 18;
  }
  // 트랙 위치 맞추기 (트랙이 늦게 준비됐을 때 host 가 부른다)
  function syncRace() {
    const rc = trk(); if (!rc) return;
    const ph = ctx.state.phase;
    if (ph === 'countdown') rc.countdown();
    else if (ph === 'question') rc.question({ restore: true });
    else if (ph === 'reveal' || ph === 'board') { rc.question({ restore: true }); rc.after(statsBottom()); }
  }
  function flash(kind = 'good') {
    const frame = $('#frame');
    if (frame) {
      pulse(kind);
      if (calm()) return;
      frame.classList.remove('bump'); void frame.offsetWidth; frame.classList.add('bump');
      setTimeout(() => frame.classList.remove('bump'), 500);
    }
  }
  // 정답 순간 연출: 번쩍, 쿵, 전원 정답, 연속 정답 불꽃
  async function celebrate(results, okN, total, tok) {
    if (!okN) return;
    flash(total >= 3 && okN === total ? 'all' : 'good');
    ctx.st('shake', Math.min(.4, .12 + okN / Math.max(1, total) * .25));
    setTimeout(() => ctx.st('shake', 0), 380);
    let t = 700;
    if (total >= 3 && okN === total) {
      await sleep(t); t = 0;
      if (tok !== revealToken) return;
      ctx.sfx('fanfare'); ctx.confetti();
      banner(`<span class="bic">${icon('confetti')}</span>전원 정답!`, { cls: 'perfect-banner', ms: 1900 });
    }
    // 연속 정답 (5, 10, 15 … 연속에 도달한 친구)
    const hot = results.filter(x => x.ok && x.streak >= 5 && x.streak % 5 === 0).sort((a, b) => b.streak - a.streak)[0];
    if (hot) {
      const p = ctx.player(hot.pid);
      if (p) {
        await sleep(t + 1100); t = 0;
        if (tok !== revealToken) return;
        banner(`<span class="bic">${icon('flame')}</span><div><small>${hot.streak}연속 정답!</small><b>${esc(p.name)}</b></div>`, { cls: 'streak-banner', ms: 2100 });
      }
    }
  }

  function floatGains(results, fastestPid) {
    if (!ctx.hasStage()) return;
    const layer = $('#floatLayer');
    layer.innerHTML = '';
    const s = window.__frameScale || 1;
    const frag = document.createDocumentFragment();
    const place = (pid, cls, html, dx, dy, delay) => {
      let p = null;
      try { p = ctx.stage.screenPos(pid); } catch {}
      if (!p || !isFinite(p.x) || !isFinite(p.y)) return null;
      const d = document.createElement('div');
      d.className = cls; d.innerHTML = html;
      d.style.left = (p.x / s + dx) + 'px';
      d.style.top = (p.y / s + dy) + 'px';
      d.style.animationDelay = delay + 'ms';
      frag.append(d); return d;
    };
    for (const x of results) {
      if (!x.ok) continue;
      const delay = Math.random() * 300 | 0;
      if (x.gain) {
        const d = place(x.pid, 'gain' + (x.double ? ' dbl' : '') + (x.gain >= 900 ? ' big' : ''), `+${x.gain}${x.double ? ' <em>×2</em>' : ''}`, 0, -40, delay);
        if (d && x.gain >= 900) d.style.fontSize = (x.double ? 64 : 54) + 'px';
      }
      if (x.streak >= 3) place(x.pid, 'streak-tag' + (x.streak >= 5 ? ' hot' : ''), `${icon('flame')}${x.streak}`, 0, 34, delay + 150);
    }
    if (fastestPid) place(fastestPid, 'fast-tag', icon('bolt'), 46, -30, 250);
    layer.append(frag);
    setTimeout(() => { layer.innerHTML = ''; }, 2800);
  }

  root.addEventListener('click', e => {
    if (e.target.closest('[data-g="next"]')) ctx.next();
    else if (e.target.closest('[data-g="revive"]')) ctx.revive(!ctx.state.bell?.reviveNext);
    else if (e.target.closest('[data-g="say"]')) ctx.say(sayWord, { force: true });
  });

  function stop() { clearBanners(); cancelAnimationFrame(raf); raf = 0; cdToken++; revealToken++; bellTok++; clearTimeout(reactTimer); root.classList.remove('react', 'race', 'istile', 'ishex', 'rv-only', 'cdown', 'cdsoft', 'boss'); hideOverlay(); closeIntro(true); }

  return {
    setHex: on => root.classList.toggle('ishex', !!on),   // 땅 없애기: 진행 중에는 문제 화면 요소를 숨긴다 (3D 만)
    countdown, showQuestion, onAnswered, onItemUsed, onPaused, onResumed, showReveal, stop, finalIntro, closeIntro, onRevive, syncRace,
    introFor: qi => introQi === qi, get introOpen() { return !!intro; },
    replaySay: () => { if (sayWord && revealed) ctx.say(sayWord, { force: true }); },
    get q() { return q; }, get revealed() { return revealed; },
  };
}
