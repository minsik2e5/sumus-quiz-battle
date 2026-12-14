// 빔 화면 "게임쇼" 연출 모음: 오프닝(게임 소개 장면) · 번쩍(펄스) · 반짝(샤인) 같은 작은 도우미.
// 전부 DOM + CSS 애니메이션 (3D 셰이더를 새로 만들지 않는다). 소리는 ctx.sfx / ctx.st 로만 부른다.
import { esc } from './util.js';
import { icon } from './ic.js';
import { HEART_SVG, bellSvg } from './bell.js';
import { bossSvg } from '/play/boss.js';

export const calm = () => { try { return !!matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

/** 화면 전체에 짧게 퍼지는 빛 (kind: 'good' 금빛 · 'all' 하양 · 'soft' 보랏빛 · 'gold' 시상식). 380ms 안에 사라진다 */
export function pulse(kind = 'good') {
  const f = document.getElementById('frame'); if (!f || calm()) return;
  const d = document.createElement('div'); d.className = 'pulse ' + kind;
  f.append(d); setTimeout(() => d.remove(), 520);
}

/** 요소 위로 빛줄기가 한 번 쓸고 지나간다 (overflow:hidden 인 요소 안에 넣는다) */
export function shine(el, { delay = 0 } = {}) {
  if (!el || calm()) return;
  const s = document.createElement('i'); s.className = 'shine'; s.style.animationDelay = delay + 'ms';
  el.append(s); setTimeout(() => s.remove(), 1100 + delay);
}

/** 요소를 한 번 "쾅" 키웠다 줄인다 */
export function punch(el, { scale = 1.12, ms = 340 } = {}) {
  if (!el || calm()) return;
  el.animate([{ transform: 'scale(.94)' }, { transform: `scale(${scale})`, offset: .45 }, { transform: 'scale(1)' }], { duration: ms, easing: 'cubic-bezier(.2,1.4,.4,1)' });
}

/** 불꽃이 튀는 불씨 조각 n 개를 부모 안에 만든다 (CSS 가 움직임). 오래 안 가서 알아서 사라진다 */
export function sparks(parent, n = 8, { cls = '', ms = 1100 } = {}) {
  if (!parent || calm()) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const s = document.createElement('s'); s.className = 'sp ' + cls;
    const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 90;
    s.style.setProperty('--dx', (Math.cos(a) * r).toFixed(0) + 'px');
    s.style.setProperty('--dy', (-Math.abs(Math.sin(a)) * r - 20).toFixed(0) + 'px');
    s.style.animationDelay = (Math.random() * 260).toFixed(0) + 'ms';
    s.style.animationDuration = (ms * (.7 + Math.random() * .5)).toFixed(0) + 'ms';
    frag.append(s);
  }
  parent.append(frag);
  setTimeout(() => parent.querySelectorAll('s.sp').forEach(x => x.remove()), ms * 1.5 + 400);
}

/* =========================================================
   오프닝: 시작 단추를 누르면 3초 남짓 "오늘의 게임" 소개 장면 → 3·2·1
   (서버는 'start' 를 받자마자 3초 카운트다운을 시작하므로, 소개를 먼저 보여 주고 끝나는 순간 start 를 보낸다.
    눌러서 / 키보드로 언제든 건너뛸 수 있다)
   ========================================================= */
const THEMES = {
  classic: { name: '기본 게임', rule: '빨리 맞힐수록 높은 점수', ic: 'bolt', kick: '오늘의 게임', sfx: 'pop' },
  team: { name: '팀 대항전', rule: '우리 팀 점수를 함께 올려요', ic: 'users', kick: '오늘의 게임', sfx: 'pop' },
  bell: { name: '골든벨', rule: '틀리면 목숨이 줄어요', ic: null, kick: '오늘의 게임', sfx: 'bell' },
  race: { name: '카트 레이스', rule: '맞힐수록 앞으로!', ic: 'kart', kick: '오늘의 게임', sfx: 'boost' },
  boss: { name: '보스전', rule: '다 같이 까먹구름을 쓰러뜨려요', ic: null, kick: '오늘의 게임', sfx: 'bossHit' },
  tile: { name: '사라지는 땅', rule: '문제를 맞혀 걸어가요, 끝까지 살아남아요', ic: 'tile', kick: '오늘의 게임', sfx: 'pop' },
  hexrun: { name: '땅 없애기', rule: '달리고 뛰어요, 밟은 땅은 사라져요', ic: 'tile', kick: '오늘의 게임', sfx: 'boost' },
};
export function themeOf(cfg) {
  const s = cfg?.style;
  if (s === 'bell' || s === 'race' || s === 'boss' || s === 'tile' || s === 'hexrun') return s;
  return cfg?.mode === 'team' ? 'team' : 'classic';
}

export function createIntro(frame, ctx) {
  let cur = null;   // { el, resolve, timers, done }

  function extraHtml(theme, cfg) {
    if (theme === 'bell') {
      const n = Math.max(1, Math.min(5, +cfg?.lives || 2));
      return `<div class="in-hearts">${Array.from({ length: n }, (_, i) => `<i style="--i:${i}">${HEART_SVG}</i>`).join('')}<small>목숨 ${n}개</small></div>`;
    }
    if (theme === 'boss') return `<div class="in-boss">${bossSvg('mad')}</div>`;
    if (theme === 'race') return `<div class="in-kart"><i>${icon('kart')}</i><b></b><b></b><b></b></div>`;
    return '';
  }
  function deco(theme) {
    if (theme === 'race') return '<div class="in-deco"><div class="chk top"></div><div class="chk bot"></div><i class="sl l1"></i><i class="sl l2"></i><i class="sl l3"></i></div>';
    if (theme === 'boss') return '<div class="in-deco"><i class="cl c1"></i><i class="cl c2"></i><i class="cl c3"></i><i class="cl c4"></i></div>';
    return '<div class="in-deco"><div class="in-rays"></div><i class="st s1"></i><i class="st s2"></i><i class="st s3"></i><i class="st s4"></i><i class="st s5"></i></div>';
  }

  /** @returns Promise<boolean> true = 끝까지 봄, false = 건너뜀 (둘 다 "이제 start 를 보내도 된다"는 뜻) */
  function play(cfg, { ms = 3000 } = {}) {
    if (cur) return cur.promise;
    const theme = themeOf(cfg), T = THEMES[theme], quick = calm();
    const dur = quick ? 1500 : ms;
    const el = document.createElement('div');
    el.className = `intro t-${theme}` + (quick ? ' calm' : '');
    el.innerHTML = `<div class="in-bg"></div>${deco(theme)}
      <div class="in-card">
        <div class="in-badge">${theme === 'bell' ? bellSvg('in-bell') : theme === 'boss' ? icon('boss') : icon(T.ic)}</div>
        <div class="in-kick">${esc(T.kick)}</div>
        <h1 class="in-title" aria-label="${esc(T.name)}">${[...T.name].map((c, i) => c === ' ' ? '<span class="sp">&nbsp;</span>' : `<span style="--i:${i}">${esc(c)}</span>`).join('')}</h1>
        <p class="in-rule">${esc(T.rule)}</p>
        ${extraHtml(theme, cfg)}
      </div>
      <div class="in-skip">${icon('player-skip-forward')}화면을 누르면 바로 시작해요</div>`;
    frame.append(el);
    document.body.classList.add('intro-on');
    const timers = [];
    const at = (t, f) => timers.push(setTimeout(f, t));
    let resolve; const promise = new Promise(r => { resolve = r; });
    cur = { el, resolve, timers, promise, theme };

    // 무대 캐릭터: 놀이 자리로 폴짝 → 소개 중간에 다 같이 폴짝폴짝
    ctx.st('setMode', 'game');
    ctx.sfx('whoosh');
    if (!quick) {
      at(480, () => ctx.sfx(T.sfx));
      at(1250, () => {
        const map = {}; for (const p of ctx.state.players) if (p.online !== false) map[p.pid] = { ok: true };
        ctx.st('reveal', map, { big: false }); ctx.sfx('pop');
      });
    }
    const finish = skipped => {
      if (!cur || cur.el !== el) return;
      timers.forEach(clearTimeout);
      cur = null;   // body.intro-on 은 서버가 countdown 을 보낼 때 host.js 가 푼다 (대기실이 잠깐 비치지 않게)
      el.classList.add('out');
      setTimeout(() => el.remove(), 320);
      resolve(!skipped);
    };
    cur.finish = finish;
    at(dur, () => finish(false));
    el.addEventListener('click', () => finish(true));
    return promise;
  }
  function skip() { cur?.finish?.(true); }
  return { play, skip, get active() { return !!cur; } };
}
