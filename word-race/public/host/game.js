// 게임 진행 화면: 카운트다운 · 문제 · 정답 공개
import { $, $$, esc, el, sleep, fitText, josa, avatarHtml, countUp, POS_NAME } from './util.js';
import { feed, banner } from './ui.js';
import { icon } from './ic.js';
import { plateHtml } from '/shared/plate.js';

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
const RING_R = 96, RING_C = 2 * Math.PI * RING_R;

export function createGame(root, ctx) {
  root.innerHTML = `
    <div class="q-card card t-word" id="gCard">
      <div class="q-head">
        <span class="q-num" id="gNum"></span>
        <span class="q-kind" id="gKind"></span>
        <span class="q-pos" id="gPos"></span>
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
      <div class="q-count card" id="gCount"><b id="gCountN">0</b><span>/<i id="gCountOf">0</i>명 응답</span></div>
      <div class="q-stats card" id="gStats" hidden></div>
    </div>
    <div class="q-choices" id="gChoices"></div>
    <div class="q-typing card" id="gTyping" hidden></div>
    <div class="q-typed" id="gTyped" hidden></div>
    <div class="q-paused" id="gPaused" hidden><div>${icon('player-pause')}잠깐 멈춤!</div><small>선생님이 다시 시작하면 계속해요</small></div>`;

  const R = id => $('#' + id, root);
  let q = null;            // 현재 문제
  let frozenLeft = null;   // 일시정지 시 남은 ms
  let lastSec = -1;
  let raf = 0;
  let revealed = false;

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
      if (urgent && frozenLeft == null) {
        ctx.sfx(sec <= 3 ? 'tock' : 'tick');
        ctx.st('shake', Math.min(1, 0.25 + (5 - sec) * 0.18));
        thump(sec);
      }
    }
    if (frozenLeft == null) raf = requestAnimationFrame(loop);
  }
  function startLoop() { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }

  function thump(sec) {
    const k = 1 + (6 - sec) * 0.006;
    $('#ui').animate([{ transform: `scale(${k})` }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' });
    secEl.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  }

  /* ---------------- 카운트다운 ---------------- */
  let cdToken = 0;
  async function countdown(endsAt) {
    const tok = ++cdToken;
    const ov = $('#overlay');
    ov.hidden = false;
    ov.className = 'overlay cd';
    ov.innerHTML = `<div class="cd-ready">준비~</div><div class="cd-num" id="cdNum"></div>`;
    ctx.bgm(null);
    const num = $('#cdNum', ov);
    let shown = null;
    while (tok === cdToken) {
      const left = endsAt - ctx.now();
      const s = Math.ceil(left / 1000);
      const label = s > 0 ? String(Math.min(3, s)) : '시작!';
      if (label !== shown) {
        shown = label;
        num.textContent = label;
        num.className = 'cd-num' + (s > 0 ? '' : ' go');
        num.animate([{ transform: 'scale(2.4) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.9) rotate(2deg)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
        ctx.sfx(s > 0 ? 'count' : 'go');
        if (s > 0) ctx.st('shake', 0.25);
      }
      if (left < -700) break;
      await sleep(50);
    }
    if (tok === cdToken) hideOverlay();
  }
  function hideOverlay() {
    const ov = $('#overlay');
    if (!ov.classList.contains('cd')) return;
    ov.hidden = true; ov.innerHTML = ''; ov.className = 'overlay';
  }

  /* ---------------- 문제 ---------------- */
  function showQuestion(nq, { restore = false } = {}) {
    cdToken++; hideOverlay();
    q = nq; revealed = false; frozenLeft = null; lastSec = -1;
    root.classList.remove('revealed');
    const kind = q.isTrivia ? 'trivia' : q.kind;
    const card = R('gCard');
    const area = areaOf(kind, q.cat);
    card.className = `q-card card k-${kind} t-${area}`;
    R('gTimer').className = `q-timer t-${area}`;
    R('gNum').textContent = `${q.n} / ${q.total}`;
    const kl = kind === 'grammar' ? [q.cat === '지문' ? 'file-text' : 'text-grammar', `${q.cat === '지문' ? '지문' : '문법'}${q.part ? ' · ' + q.part : ''}`] : (KIND_LABEL[kind] || ['abc', '']);
    R('gKind').innerHTML = `${icon(kl[0])}${esc(kl[1])}`;
    R('gKind').className = 'q-kind';
    const pos = kind === 'grammar' ? (GTYPE_LABEL[q.gtype] || '') : !q.isTrivia && q.pos ? (POS_NAME[q.pos] || q.pos) : '';
    R('gPos').textContent = pos; R('gPos').hidden = !pos;
    R('gAnswer').hidden = true;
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
          <span class="t-num">${NUMS[i]}</span>
          <span class="t-txt ${kind === 'mc_ko_en' ? 'en' : ''}">${esc(c)}</span>
          <span class="t-shape">${ctx.shapes[i]}</span>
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
    R('gCountN').textContent = q.answered || 0;
    R('gCountOf').textContent = q.of || ctx.onlineCount();
    R('gPaused').hidden = true;
    $('#itemFeed').innerHTML = '';
    $('#floatLayer').innerHTML = '';

    if (!restore) {
      card.animate([{ transform: 'translateY(-40px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
      ctx.sfx('whoosh');
      if (kind === 'trivia') { banner(`<span class="bic">${icon('bulb')}</span>상식 퀴즈 타임!`, { cls: 'rainbow-banner', ms: 1600 }); ctx.sfx('item'); }
    }
    ctx.st('setMode', 'game');
    ctx.st('clearAnswered');
    ctx.bgm('question');
    startLoop();
  }

  let lastPop = 0;
  function onAnswered(m) {
    if (!q || m.qi !== q.qi) return;
    const n = R('gCountN');
    n.textContent = m.count;
    if (m.of) R('gCountOf').textContent = m.of;
    R('gCount').animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    ctx.st('markAnswered', m.pid);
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
    ctx.sfx('item');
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
  let revealToken = 0;
  async function showReveal(r) {
    const tok = ++revealToken;
    revealed = true; cancelAnimationFrame(raf);
    R('gPaused').hidden = true;
    root.classList.add('revealed');
    if (!q || q.qi !== r.qi) {
      // 새로고침 직후 등: 문제 정보가 없으면 정답만
      q = { qi: r.qi, kind: r.kind, prompt: '', n: r.qi + 1, total: '?', choices: null };
    }
    const results = r.results || [];
    const okN = results.filter(x => x.ok).length;
    const total = Math.max(results.length, +R('gCountOf').textContent || 0);
    const map = {}; for (const x of results) map[x.pid] = { ok: !!x.ok };

    ctx.sfx('reveal');
    ctx.st('reveal', map);

    if (Array.isArray(q.choices) && q.choices.length && r.answer != null) {
      const tiles = $$('.tile', R('gChoices'));
      const dist = r.dist || [0, 0, 0, 0];
      const max = Math.max(1, ...dist);
      tiles.forEach((t, i) => {
        t.classList.add(i === r.answer ? 'right' : 'wrong');
        $('.t-cnt', t).textContent = (dist[i] || 0) + '명';
        $('.t-bar', t).style.setProperty('--w', String((dist[i] || 0) / max));
      });
      if (tiles[r.answer]) $('.t-num', tiles[r.answer]).innerHTML = icon('check', '', 3.2);
      if (q.gtype === 'error') { const seg = $(`.gseg[data-i="${r.answer}"]`, R('gPrompt')); if (seg) seg.classList.add('bad'); }
    } else {
      // 쓰기 문제: 정답 크게 + 학생 답 벽
      const ans = R('gAnswer');
      ans.hidden = false;
      ans.innerHTML = `<span>정답</span> <b>${esc(r.answerText || '')}</b>`;
      R('gTyping').hidden = true;
      const wall = R('gTyped');
      const typed = (r.typed || []).slice().sort((a, b) => (b.ok - a.ok));
      wall.hidden = false;
      wall.classList.toggle('dense', typed.length > 20);
      wall.innerHTML = typed.length ? typed.map((x, i) => {
        const p = ctx.player(x.pid);
        return `<div class="tchip ${x.ok ? 'ok' : 'bad'}" style="--d:${Math.min(i, 30) * 45}ms"><i>${icon(x.ok ? 'check' : 'x', '', 3)}</i><b>${esc(x.text || '…')}</b><small>${esc(p?.name || '')}</small></div>`;
      }).join('') : `<div class="tchip-empty">${icon('zzz')}아무도 답하지 않았어요</div>`;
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
    }

    // 사이드 통계
    R('gTimer').hidden = true; R('gCount').hidden = true;
    const st = R('gStats');
    st.hidden = false;
    const fast = r.fastest ? ctx.player(r.fastest) : null;
    const pct = total ? Math.round(okN / total * 100) : 0;
    st.innerHTML = `
      <div class="st-big"><b id="gOkN">0</b><span>/${total}명</span></div>
      <div class="st-lbl">${okN === 0 ? '앗, 다 같이 다시 기억해요!' : pct >= 80 ? '대단해요!' : pct >= 50 ? '정답! 잘했어요' : '정답!'}</div>
      <div class="st-bar"><i style="--w:${pct / 100}"></i></div>
      ${fast ? `<div class="fast">${avatarHtml(fast, 52)}<div><small>${icon('bolt')}가장 빨리 맞힌 친구</small><b>${plateHtml(fast.name, fast.avatar, { size: 'md', titlePos: 'none' })}</b></div></div>` : ''}
      <button class="btn mid primary next-btn" data-g="next">${r.last ? `${icon('trophy')}최종 결과` : `다음${icon('arrow-right')}`}</button>
      ${ctx.state.config?.auto && !r.last ? '<div class="auto-bar"><i></i><small>자동으로 넘어가요</small></div>' : ''}`;
    countUp($('#gOkN', st), 0, okN, 700);
    st.animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.2)' });

    await sleep(380);
    if (tok !== revealToken) return;
    ctx.sfx(okN ? 'correct' : 'wrong');
    if (okN) ctx.confetti();
    floatGains(results, r.fastest);
    celebrate(results, okN, total, tok);

    // 왕관 이동
    if (r.leader && r.leader !== r.prevLeader) {
      await sleep(900);
      if (tok !== revealToken) return;
      ctx.st('setLeader', r.leader);
      ctx.sfx('crown');
      const lp = ctx.player(r.leader);
      if (lp) banner(`<span class="bic">${icon('crown')}</span><div><small>${r.prevLeader ? '새로운 1등!' : '첫 번째 1등!'}</small><b>${esc(lp.name)}</b></div>`, { cls: 'leader-banner', ms: 2400 });
    }
  }

  // 정답 순간 연출: 번쩍, 쿵, 전원 정답, 연속 정답 불꽃
  async function celebrate(results, okN, total, tok) {
    if (!okN) return;
    const frame = $('#frame');
    if (frame) {
      const f = document.createElement('div'); f.className = 'flash';
      frame.append(f); setTimeout(() => f.remove(), 600);
      frame.classList.remove('bump'); void frame.offsetWidth; frame.classList.add('bump');
      setTimeout(() => frame.classList.remove('bump'), 500);
    }
    ctx.st('shake', Math.min(.55, .2 + okN / Math.max(1, total) * .35));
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
        ctx.sfx('item');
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

  root.addEventListener('click', e => { if (e.target.closest('[data-g="next"]')) ctx.next(); });

  function stop() { cancelAnimationFrame(raf); raf = 0; cdToken++; revealToken++; hideOverlay(); }

  return { countdown, showQuestion, onAnswered, onItemUsed, onPaused, onResumed, showReveal, stop, get q() { return q; }, get revealed() { return revealed; } };
}
