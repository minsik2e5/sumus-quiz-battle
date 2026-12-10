// 반 전체 협동 보스전 (빔 화면): 까먹구름 + 체력 막대 + 공격 연출
// 그림은 폰과 같은 원작 SVG(/play/boss.js). 전부 DOM/SVG + CSS·WAAPI (transform·opacity 만 움직임)
// → WebGL 셰이더를 새로 만들지 않으니 게임 중 셰이더 컴파일 멈칫이 없다.
import { bossSvg, STAR_SVG } from '/play/boss.js';
import { esc, sleep, countUp } from './util.js';
import { icon } from './ic.js';

const W = 480, H = Math.round(W * 214 / 260);   // 보스 그림 크기 (viewBox 260×214)
// 장면별 자리 (1920×1080 기준 가운데 점 · 크기 · 기울기)
const SPOT = {
  q: { x: 1710, y: 694, s: .6, r: 0 },      // 문제: 오른쪽 칸 (타이머·응답 수 아래)
  r: { x: 960, y: 446, s: 1, r: 0 },        // 정답 공개: 가운데 크게 (목업)
  fw: { x: 1080, y: 500, s: .8, r: -14 },   // 최종 · 퇴치: 쓰러진 채로
  fl: { x: 1190, y: 196, s: .5, r: 8 },     // 최종 · 실패: 멀리 도망
};
const MOODS = ['mad', 'hurt', 'ko', 'munch'];
const fmt = n => Math.round(Math.max(0, n || 0)).toLocaleString('ko-KR');
// 영어 단어 뒤 을/를 (읽을 때 받침이 남는 끝소리 n·m·l·ng·ck… 이면 '을')
// (abandon 을 · trip 을 · film 을 / curious 를 · guarantee 를 · word 를)
export const objJosa = w => { const s = String(w || '').trim().toLowerCase(); return /(ng|[nml])$/.test(s) || /(^|[^aeiou])[aeiou](ck|[kpt])$/.test(s) ? '을' : '를'; };
const rnd = (a, b) => a + Math.random() * (b - a);

export function createBoss(frame, ctx) {
  const layer = document.createElement('div');
  layer.className = 'bs-layer';
  layer.id = 'bossLayer';
  layer.hidden = true;
  layer.dataset.mode = 'q';
  layer.innerHTML = `
    <div class="bs-hp" id="bsHp"><span class="bs-hn">까먹구름</span><span class="bs-bar"><i class="bs-dm"></i><i class="bs-fl"></i></span><span class="bs-hv"><b>0</b><small>/0</small></span></div>
    <div class="bs-mvp" id="bsMvp" hidden></div>
    <div class="bs-pos"><div class="bs-fall"><div class="bs-anim"><div class="bs-bob">
      <div class="bs-moods" data-mood="mad">${MOODS.map(m => bossSvg(m)).join('')}</div>
      <div class="bs-dizzy"><i>${STAR_SVG}</i><i>${STAR_SVG}</i><i>${STAR_SVG}</i></div>
    </div></div></div></div>
    <svg class="bs-arcs" viewBox="0 0 1920 1080" aria-hidden="true"></svg>
    <div class="bs-fx"></div>`;
  frame.insertBefore(layer, frame.firstChild);   // #ui 보다 아래 (문제 카드가 위에 오게), 3D 무대보다는 위
  const $l = s => layer.querySelector(s);
  const pos = $l('.bs-pos'), fall = $l('.bs-fall'), anim = $l('.bs-anim'), moodsEl = $l('.bs-moods');
  const hpEl = $l('#bsHp'), fillEl = $l('.bs-fl'), dmEl = $l('.bs-dm'), hvEl = $l('.bs-hv b'), hmEl = $l('.bs-hv small');
  const mvpEl = $l('#bsMvp'), arcs = $l('.bs-arcs'), fx = $l('.bs-fx');

  let hitK = 0, mode = 'q', tok = 0, shakeA = null, crownRaf = 0, hp = 0, max = 1, curMood = 'mad';
  const alive = t => t === tok;

  // 친구가 많으면(13명+) 무대가 두 줄이라 뒷줄 머리가 높다 → 가운데 보스를 조금 위로·작게
  const spot = m => {
    const p = SPOT[m] || SPOT.q, n = (ctx.state?.players || []).length;
    if (n > 12 && m === 'r') return { ...p, y: 420, s: .88 };
    if (n > 12 && m === 'fw') return { ...p, y: 420, s: .72 };
    return p;
  };
  function place(m, { instant = false, ms = 700, ease = 'cubic-bezier(.3,.9,.3,1.1)' } = {}) {
    const p = spot(m);
    mode = m; layer.dataset.mode = m;
    pos.style.transition = instant ? 'none' : `transform ${ms}ms ${ease}`;
    pos.style.transform = `translate(${(p.x - W / 2).toFixed(1)}px,${(p.y - H / 2).toFixed(1)}px) rotate(${p.r}deg) scale(${p.s})`;
    if (instant) void pos.offsetWidth;
  }
  function mood(m) { if (MOODS.includes(m) && m !== curMood) { curMood = m; moodsEl.dataset.mood = m; } }
  function setHp(h, mx, { anim: a = false, from = null } = {}) {
    const prev = from != null ? from : hp;
    hp = Math.max(0, +h || 0); max = Math.max(1, +mx || 1);
    const pc = v => (Math.max(0, Math.min(1, v / max)) * 100).toFixed(2) + '%';
    hmEl.textContent = '/' + fmt(max);
    hpEl.classList.toggle('low', hp / max <= .25);
    if (!a) {
      fillEl.style.transition = dmEl.style.transition = 'none';
      fillEl.style.width = dmEl.style.width = pc(hp); hvEl.textContent = fmt(hp);
      void fillEl.offsetWidth; fillEl.style.transition = dmEl.style.transition = '';
      return;
    }
    fillEl.style.transition = dmEl.style.transition = 'none';
    fillEl.style.width = dmEl.style.width = pc(prev); void fillEl.offsetWidth;
    fillEl.style.transition = dmEl.style.transition = '';
    fillEl.style.width = pc(hp);
    setTimeout(() => { dmEl.style.width = pc(hp); }, 650);
    countUp(hvEl, prev, hp, 900, v => fmt(v));
    hpEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  }
  function shake(power = 1) {
    try { shakeA?.cancel(); } catch { }
    const k = 10 * power;
    shakeA = anim.animate([
      { transform: 'none' }, { transform: `translate(${-k}px,${k * .3}px) rotate(-2deg)` }, { transform: `translate(${k}px,${-k * .3}px) rotate(2deg)` },
      { transform: `translate(${-k * .6}px,0) rotate(-1deg)` }, { transform: `translate(${k * .4}px,0)` }, { transform: 'none' },
    ], { duration: 300, easing: 'ease-out' });
  }
  function clearFx() {
    cancelAnimationFrame(crownRaf); crownRaf = 0;
    fx.innerHTML = ''; arcs.innerHTML = '';
    mvpEl.hidden = true; mvpEl.innerHTML = '';
    fall.className = 'bs-fall'; layer.classList.remove('ko', 'flee');
    try { shakeA?.cancel(); } catch { }
  }
  const add = (cls, html, x, y) => {
    const d = document.createElement('div'); d.className = cls; d.innerHTML = html;
    if (x != null) { d.style.left = x.toFixed(1) + 'px'; d.style.top = y.toFixed(1) + 'px'; }
    fx.append(d); return d;
  };
  const center = () => { const p = spot(mode); return { x: p.x, y: p.y, s: p.s }; };

  // 캐릭터 머리 위치 (1920×1080 기준). 3D 무대가 없으면 아래쪽에 고르게
  function headOf(pid, i, n) {
    const s = window.__frameScale || 1;
    try { const p = ctx.stage?.screenPos?.(pid); if (p && isFinite(p.x) && isFinite(p.y)) return { x: p.x / s, y: p.y / s }; } catch { }
    return { x: 160 + (n > 1 ? i * 1600 / (n - 1) : 800), y: 860 };
  }
  const bez = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });

  // 별 던지기: 점선 포물선 + 별이 따라 날아가 보스에 맞는다
  function throwStar(t, from, dmg, small, onHit) {
    const c0 = center();
    const to = { x: c0.x + rnd(-.3, .3) * W * c0.s, y: c0.y + rnd(-.26, .18) * H * c0.s };
    const ctl = { x: (from.x + to.x) / 2 + rnd(-80, 80), y: Math.min(from.y, to.y) - rnd(170, 260) };
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M${from.x.toFixed(1)} ${from.y.toFixed(1)} Q${ctl.x.toFixed(1)} ${ctl.y.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`);
    path.setAttribute('class', 'bs-arc');
    arcs.append(path);
    path.animate([{ opacity: 0 }, { opacity: .95 }], { duration: 160, fill: 'forwards' });
    const st = add('bs-star' + (small ? ' sm' : ''), STAR_SVG);
    const N = 14, kf = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = bez(from, ctl, to, u), sc = .55 + Math.sin(u * Math.PI) * .55;
      kf.push({ transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) rotate(${Math.round(u * 540)}deg) scale(${sc.toFixed(2)})`, offset: u });
    }
    const a = st.animate(kf, { duration: 600, easing: 'cubic-bezier(.35,.1,.6,1)', fill: 'forwards' });
    a.onfinish = () => {
      st.remove();
      path.animate([{ opacity: .95 }, { opacity: 0 }], { duration: 420, fill: 'forwards' }).onfinish = () => path.remove();
      if (!alive(t)) return;
      onHit?.(to, dmg);
    };
  }
  let lastPop = 0;
  function impact(t, at, dmg, small) {
    if (!alive(t)) return;
    if (curMood !== 'ko') mood('hurt'); shake(small ? .7 : 1);
    const sp = add('bs-spark', '', at.x, at.y);
    sp.addEventListener('animationend', () => sp.remove(), { once: true });
    const now = performance.now();
    if (now - lastPop > 90) { lastPop = now; ctx.sfx('bossHit'); }
    // 숫자가 한 자리에 겹쳐 쌓이지 않게: 맞은 순서대로 좌우·높이를 엇갈리게
    const k = hitK++, lane = [0, -1, 1, -2, 2][k % 5];
    if (k >= 10) return;   // 친구가 많으면 숫자는 앞 10개만 (나머지는 반짝임만 · 합계가 크게 나온다)
    const d = add('bs-dmg' + (small ? ' sm' : ''), `-${fmt(dmg)}`, at.x + lane * (small ? 62 : 80) + rnd(-18, 18), Math.max(330, at.y - 30 - (k % 3) * (small ? 38 : 50)));
    d.addEventListener('animationend', () => d.remove(), { once: true });
  }

  // MVP 별: 그 친구 캐릭터 머리 위를 따라다님 (뛰는 동안 rAF 로 몇 초만)
  function mvpCrown(pid, t) {
    const el = add('bs-crown', `${STAR_SVG}<b>MVP</b>`);
    const until = performance.now() + 5200;
    const tick = () => {
      crownRaf = 0;
      if (!alive(t) || !el.isConnected) return;
      const p = headOf(pid, 0, 1);
      el.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - 6).toFixed(1)}px)`;
      if (performance.now() < until) crownRaf = requestAnimationFrame(tick);
    };
    tick();
  }
  function mvpChip(pid) {
    const p = ctx.player(pid);
    if (!p) return;
    mvpEl.innerHTML = `<span class="bm-ic">${STAR_SVG}</span><span class="bm-l">이번 문제 MVP</span><b>${esc(p.name || '')}</b>`;
    mvpEl.title = '가장 빨리 맞혔어요';
    mvpEl.hidden = false;
  }
  function comboStk(b, still) {
    if (!(b.combo >= 2)) return;
    const d = add('bs-combo' + (still ? ' still' : ''), `${icon('flame')}콤보 x${b.combo}!<small>공격 ×${(+b.mul || 1).toFixed(1)}</small>`);
    return d;
  }
  function totalNum(dmg, still) {
    const c0 = spot('r');
    return add('bs-total' + (still ? ' still' : ''), `-${fmt(dmg)}`, c0.x + W * .34, c0.y - H * .36);
  }
  function ateCard(ate, still) {
    return add('bs-ate' + (still ? ' still' : ''), `<span class="ba-ic">${bossSvg('munch', { letters: false })}</span><span class="ba-t">까먹구름이 <b>'${esc(ate.word)}'</b>${objJosa(ate.word)} 먹었어요!<small>다음 시간에 복습해요</small></span>`);
  }
  function koStamp(still) {
    return add('bs-ko' + (still ? ' still' : ''), 'KO!');
  }
  function puffs() {
    const c0 = center();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, r = rnd(150, 260);
      const d = add('bs-puff', '', c0.x, c0.y + 40);
      const sz = rnd(60, 110);
      d.style.width = d.style.height = sz.toFixed(0) + 'px';
      d.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: .95 },
        { transform: `translate(calc(-50% + ${(Math.cos(a) * r).toFixed(0)}px),calc(-50% + ${(Math.sin(a) * r * .7).toFixed(0)}px)) scale(1.2)`, opacity: 0 },
      ], { duration: rnd(700, 1100), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).onfinish = () => d.remove();
    }
  }

  // 정답 공개 연출. 끝나는 Promise 를 돌려준다
  function reveal(r, { restore = false } = {}) {
    const b = r.boss || {};
    const t = ++tok;
    clearFx();
    layer.hidden = false;
    const hits = (b.hits || []).filter(h => h && h.dmg > 0);
    const dmg = b.dmg || hits.reduce((a, h) => a + h.dmg, 0);
    if (restore) {
      place('r', { instant: true });
      setHp(b.hp, b.max);
      mood(b.ko ? 'ko' : 'mad');
      if (b.ko) { fall.classList.add('down'); layer.classList.add('ko'); koStamp(true); }
      if (dmg > 0 && !b.ko) totalNum(dmg, true);
      comboStk(b, true);
      if (b.mvp) { mvpChip(b.mvp); mvpCrown(b.mvp, t); }
      if (b.ate && !b.ko) ateCard(b.ate, true);
      return { ms: 0, done: Promise.resolve() };
    }
    hitK = 0;
    const from = Math.min(b.max || 1, (b.hp || 0) + dmg);
    setHp(from, b.max);
    place('r', { ms: 650 });
    mood('mad');
    // 순서: MVP 먼저, 나머지는 무대 왼쪽 → 오른쪽 (가까운 친구부터 우르르)
    const order = hits.slice();
    const xOf = new Map(order.map((h, i) => [h.pid, headOf(h.pid, i, order.length).x]));
    order.sort((a, c) => (a.pid === b.mvp ? -1 : c.pid === b.mvp ? 1 : xOf.get(a.pid) - xOf.get(c.pid)));
    const n = order.length, small = n > 10;
    const gap = n <= 1 ? 0 : Math.min(230, 1700 / (n - 1));
    const T0 = 650, FLY = 600;
    const seqMs = n ? T0 + (n - 1) * gap + FLY + 300 : 900;
    const done = (async () => {
      order.forEach((h, i) => setTimeout(() => {
        if (!alive(t)) return;
        const fromP = headOf(h.pid, i, n);
        throwStar(t, { x: fromP.x, y: fromP.y - 10 }, h.dmg, small, (at, d) => impact(t, at, d, small));
        if (i === 0 && b.mvp && h.pid === b.mvp) { mvpChip(b.mvp); mvpCrown(b.mvp, t); ctx.st('sticker', b.mvp, 'MVP!', true); }
      }, T0 + i * gap));
      if (!n && b.mvp) { mvpChip(b.mvp); mvpCrown(b.mvp, t); }
      await sleep(seqMs); if (!alive(t)) return;
      // 반 전체 피해 크게 + 체력 줄기
      if (dmg > 0) {
        totalNum(dmg); setHp(b.hp, b.max, { anim: true, from });
        ctx.sfx('whoosh');
        if (b.combo >= 2) setTimeout(() => { if (alive(t)) { comboStk(b); ctx.sfx('combo', { n: b.combo }); } }, 380);
      } else {
        mood('mad');
        add('bs-taunt', '메롱~ 아무도 못 때렸지롱!');
        anim.animate([{ transform: 'none' }, { transform: 'rotate(-6deg) scale(1.04)' }, { transform: 'rotate(6deg) scale(1.04)' }, { transform: 'none' }], { duration: 700, iterations: 2 });
      }
      await sleep(dmg > 0 ? 1000 : 600); if (!alive(t)) return;
      if (b.ate) {
        // 단어를 꿀꺽: 단어 카드가 위에서 날아와 입으로
        mood('munch');
        const c0 = spot('r'), mouth = { x: c0.x, y: c0.y + (H * .68 - H / 2) * c0.s };
        const w = add('bs-word', esc(b.ate.word));
        w.animate([
          { transform: 'translate(960px,120px) translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(${mouth.x - 120}px,${mouth.y - 150}px) translate(-50%,-50%) scale(.9) rotate(-8deg)`, opacity: 1, offset: .55 },
          { transform: `translate(${mouth.x}px,${mouth.y}px) translate(-50%,-50%) scale(.1) rotate(20deg)`, opacity: .2 },
        ], { duration: 800, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'forwards' }).onfinish = () => w.remove();
        await sleep(780); if (!alive(t)) return;
        ctx.sfx('pop');
        anim.animate([{ transform: 'none' }, { transform: 'scale(1.06,.92)' }, { transform: 'scale(.97,1.04)' }, { transform: 'scale(1.05,.94)' }, { transform: 'none' }], { duration: 760, easing: 'ease-in-out' });
        setTimeout(() => { if (alive(t)) ctx.sfx('pop'); }, 380);
        await sleep(500); if (!alive(t)) return;
        ateCard(b.ate);
        await sleep(b.newKo ? 900 : 700); if (!alive(t)) return;
        if (!b.newKo) mood('mad');
      } else if (!b.newKo) mood('mad');
      if (b.newKo) {
        mood('ko'); shake(1.6);
        $l('.bs-ate')?.remove();
        await sleep(260); if (!alive(t)) return;
        $l('.bs-total')?.classList.add('out');
        koStamp(); ctx.sfx('bossKo');
        await sleep(420); if (!alive(t)) return;
        puffs(); fall.classList.add('down'); layer.classList.add('ko');
        ctx.sfx('fanfare'); ctx.confetti('cannon');
        await sleep(1300); if (!alive(t)) return;
      }
    })();
    return { ms: seqMs + 2200, done };
  }

  function question({ restore = false } = {}) {
    tok++;
    clearFx();
    layer.hidden = false;
    mood('mad');
    place('q', { instant: restore || mode === 'q' });
  }

  // 최종: win → 쓰러진 까먹구름 / lose → 멀리 도망 (메롱 얼굴로 둥실)
  function final(fb, { restore = false } = {}) {
    const t = ++tok;
    clearFx();
    layer.hidden = false;
    setHp(fb.hp, fb.max);
    if (fb.win) {
      mood('ko'); fall.classList.add('down'); layer.classList.add('ko');
      place('fw', { instant: restore, ms: 900 });
      if (!restore) { puffs(); setTimeout(() => { if (alive(t)) puffs(); }, 420); }   // 펑! 구름 조각이 흩어진다
      add('bs-ko fin' + (restore ? ' still' : ''), 'KO!').style.top = (spot('fw').y - 110) + 'px';
    } else {
      mood('mad'); layer.classList.add('flee');
      if (restore) place('fl', { instant: true });
      else {
        place('r', { instant: mode !== 'r' });
        setTimeout(() => {
          if (!alive(t)) return;
          place('fl', { ms: 1700, ease: 'cubic-bezier(.5,0,.3,1)' });
          anim.animate([{ transform: 'none' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(8deg) translateY(-20px)' }, { transform: 'rotate(-6deg)' }, { transform: 'none' }], { duration: 1700, easing: 'ease-in-out' });
          ctx.sfx('whoosh');
        }, 250);
      }
    }
  }

  function hide() { tok++; clearFx(); layer.hidden = true; }

  return {
    el: layer, place, mood, setHp, reveal, question, final, hide,
    show(info, { instant = true } = {}) { layer.hidden = false; if (info) setHp(info.hp, info.max); mood(info?.ko ? 'ko' : 'mad'); fall.classList.toggle('down', !!info?.ko); if (instant) place(mode, { instant: true }); },
    stop() { tok++; },
    get mode() { return mode; },
  };
}
