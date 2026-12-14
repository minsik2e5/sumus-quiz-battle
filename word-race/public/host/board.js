// 중간 순위 (FLIP 애니메이션) + 최종 시상식
import { $, $$, esc, el, sleep, avatarHtml, countUp, flip } from './util.js';
import { banner } from './ui.js';
import { icon } from './ic.js';
import { plateHtml } from '/shared/plate.js';
import { overtakesOf } from './game.js';
import { HEART_SVG, bellSvg } from './bell.js';
import { bossSvg } from '/play/boss.js';
import { calm, pulse, sparks } from './juice.js';

export function createBoard(root, finalRoot, ctx) {
  let token = 0;
  let prevTeamRank = null; // team → rank (직전 화면)

  const unit = () => (ctx.state.race || ctx.state.config?.style === 'race' ? 'm' : '점');   // 카트 레이스는 달린 거리
  const teamOf = p => (ctx.state.config?.mode === 'team' && p.team != null) ? p.team : null;
  const tcStyle = p => { const t = teamOf(p); return t != null ? `style="--tc:${ctx.teamColors[t]}"` : ''; };
  const avOpt = p => { const t = teamOf(p); return t != null ? { teamColor: ctx.teamColors[t] } : {}; };

  function rowHtml(p, i) {
    const t = teamOf(p);
    const prevScore = Math.max(0, (p.score || 0) - (p.delta || 0));
    return `<div class="brow ${t != null ? 'has-team' : ''} ${p.rank <= 3 ? 'top' + p.rank : ''}" data-pid="${esc(p.pid)}" ${tcStyle(p)}>
      <span class="b-rank" data-rank="${p.prevRank ?? ''}">${p.prevRank ?? '-'}</span>
      ${avatarHtml(p, 60, avOpt(p))}
      <span class="b-name">${t != null ? '<i class="tdot"></i>' : ''}${plateHtml(p.name, p.avatar, { size: 'lg', titlePos: 'side' })}</span>
      <span class="b-move"></span>
      <span class="b-delta">${p.delta ? '+0' : ''}</span>
      <span class="b-score" data-from="${prevScore}" data-to="${p.score || 0}">${prevScore.toLocaleString('ko-KR')}</span>
    </div>`;
  }

  function teamRowHtml(t, prev) {
    return `<div class="trow" data-team="${t.team}" style="--tc:${t.color || ctx.teamColors[t.team]}">
      <span class="b-rank">${prev ?? t.rank}</span>
      <span class="t-name"><b>${esc(t.name || ctx.teamNames[t.team])}</b><small>${t.members ?? ''}명</small></span>
      <span class="t-barbox"><i class="t-fill"></i></span>
      <span class="b-score">${(t.score || 0).toLocaleString('ko-KR')}</span>
    </div>`;
  }

  /* ---------------- 중간 순위 ---------------- */
  async function showBoard({ ranking = [], teams = [] }, { title = '중간 순위', sub = '' } = {}) {
    const tok = ++token;
    const team = ctx.state.config?.mode === 'team' && teams?.length;
    const top = ranking.slice().sort((a, b) => a.rank - b.rank).slice(0, team ? 7 : 8);
    const byPrev = top.slice().sort((a, b) => (a.prevRank ?? 999) - (b.prevRank ?? 999) || a.rank - b.rank);
    root.className = 'screen board ' + (team ? 'team' : 'solo');
    root.innerHTML = `
      <div class="board-title"><h1>${icon('chart-bar')}${title}</h1>${sub ? `<small>${sub}</small>` : ''}</div>
      ${team ? `<div class="board-teams card"><h2>${icon('users')}팀 순위</h2><div class="trows" id="bTeams"></div><small class="foot">팀 점수 = 팀원 점수 평균</small></div>` : ''}
      <div class="board-list card"><h2>${team ? `${icon('user')}개인 순위` : ''}</h2><div class="brows" id="bRows">${byPrev.map(rowHtml).join('')}</div>${ranking.length > top.length ? `<div class="b-more">${icon('users')}외 ${ranking.length - top.length}명</div>` : ''}</div>
      <div class="board-next-box">${ctx.autoBoxHtml()}${reviveBtnHtml()}<button class="btn mid pink board-next next-btn" data-b="next">${boardNextLabel()}<i class="nring"></i></button></div>`;
    ctx.st('setMode', 'game');

    // 팀 막대
    let tRows = [];
    if (team) {
      const ts = teams.slice().sort((a, b) => a.rank - b.rank);
      const prevOrder = prevTeamRank ? ts.slice().sort((a, b) => (prevTeamRank[a.team] ?? 9) - (prevTeamRank[b.team] ?? 9)) : ts;
      $('#bTeams', root).innerHTML = prevOrder.map(t => teamRowHtml(t, prevTeamRank?.[t.team])).join('');
      tRows = $$('.trow', root);
      const max = Math.max(1, ...ts.map(t => t.score || 0));
      requestAnimationFrame(() => tRows.forEach(r => {
        const t = ts.find(x => x.team === +r.dataset.team);
        $('.t-fill', r).style.setProperty('--w', String((t.score || 0) / max));
      }));
    }

    const rows = $$('.brow', root);
    rows.forEach((r, i) => r.animate([{ transform: 'translateX(-80px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 60, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' }));
    ctx.sfx('whoosh');
    await sleep(700 + rows.length * 60);
    if (tok !== token) return;

    // 점수 올라가기
    rows.forEach(r => {
      const p = top.find(x => x.pid === r.dataset.pid);
      const d = $('.b-delta', r), s = $('.b-score', r);
      if (p.delta) { d.classList.add('show'); countUp(d, 0, p.delta, 800, v => '+' + Math.round(v).toLocaleString('ko-KR')); }
      countUp(s, +s.dataset.from, +s.dataset.to, 900).then(() => { if (tok === token && p.delta) s.classList.add('done'); });
    });
    if (rows.some(r => top.find(x => x.pid === r.dataset.pid)?.delta)) ctx.sfx('pop');
    await sleep(1000);
    if (tok !== token) return;

    // 순위 바뀜 (FLIP)
    const list = $('#bRows', root);
    let moved = false;
    await Promise.all([
      flip(rows, () => {
        for (const p of top) {
          const r = rows.find(x => x.dataset.pid === p.pid);
          list.append(r);
          const rk = $('.b-rank', r);
          rk.textContent = p.rank;
          if (p.prevRank != null && p.prevRank !== p.rank) { rk.classList.remove('pop'); void rk.offsetWidth; rk.classList.add('pop'); }
          if (p.prevRank != null && p.prevRank > p.rank) r.classList.add('rose');
          r.className = r.className.replace(/\btop\d\b/g, '') + (p.rank <= 3 ? ' top' + p.rank : '');
          const mv = $('.b-move', r);
          if (p.prevRank != null && p.prevRank > p.rank) { mv.innerHTML = icon('arrow-up', '', 3) + (p.prevRank - p.rank); mv.className = 'b-move up'; moved = true; }
          else if (p.prevRank != null && p.prevRank < p.rank) { mv.innerHTML = icon('arrow-down', '', 3) + (p.rank - p.prevRank); mv.className = 'b-move down'; }
          else if (p.prevRank == null) { mv.textContent = 'NEW'; mv.className = 'b-move new'; }
        }
      }),
      team ? flip(tRows, () => {
        const box = $('#bTeams', root);
        const ts = teams.slice().sort((a, b) => a.rank - b.rank);
        for (const t of ts) { const r = tRows.find(x => +x.dataset.team === t.team); box.append(r); $('.b-rank', r).textContent = t.rank; }
      }) : null,
    ]);
    if (moved) ctx.sfx('rankup');
    if (team) prevTeamRank = Object.fromEntries(teams.map(t => [t.team, t.rank]));

    // 역전! 스티커: 순위가 올라 누군가를 앞지른 줄 (1등이 바뀌었으면 더 크게)
    const ots = overtakesOf(ranking);
    const shown = top.map(p => p.pid);
    const newLeader = top.find(p => p.rank === 1 && p.prevRank != null && p.prevRank !== 1);
    let i = 0;
    for (const o of ots) {
      if (!shown.includes(o.pid) || i >= 4) continue;
      const r = rows.find(x => x.dataset.pid === o.pid);
      if (!r) continue;
      const big = newLeader && newLeader.pid === o.pid;
      setTimeout(() => {
        if (tok !== token) return;
        const st = el(`<span class="row-stk ${big ? 'big' : ''}">${big ? `${icon('crown')}1등 역전!` : '역전!'}</span>`);
        r.append(st); setTimeout(() => st.remove(), 2600);
        r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-26px) skewX(8deg)' }, { transform: 'translateX(14px) skewX(-4deg)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
        ctx.sfx(big ? 'combo' : 'pop');
        if (big) ctx.confetti();
      }, 150 + i * 280);
      i++;
    }
  }

  /* ---------------- 골든벨: 판 화면의 패자부활전 버튼 (새로고침 뒤 복구 화면에서) ---------------- */
  function reviveBtnHtml() {
    const b = ctx.state.bell; if (!b) return '';
    const outN = ctx.state.players.filter(p => p.out).length;
    if (!outN || (ctx.state.total && ctx.state.qi >= ctx.state.total - 1)) return '';
    return `<button class="btn mid revive-btn ${b.reviveNext ? 'on' : ''}" data-b="revive">${HEART_SVG}<span>${b.reviveNext ? '패자부활전 취소' : '패자부활전 열기'}<small>${b.reviveNext ? `다음 문제는 탈락한 ${outN}명만 도전` : `탈락한 친구 ${outN}명`}</small></span></button>`;
  }
  function boardNextLabel() {
    const b = ctx.state.bell;
    if (b?.reviveNext) return `패자부활전 시작${icon('arrow-right')}`;
    if (b?.over) return `골든벨 보기${bellSvg('nb-bell')}`;
    return ctx.willNextBeFinal?.() ? `${icon('flag')}마지막 문제` : `다음 문제${icon('arrow-right')}`;
  }
  function onRevive() {
    const box = $('.board-next-box', root); if (!box || root.hidden) return;
    const old = $('.revive-btn', box); if (old) old.outerHTML = reviveBtnHtml();
    const nb = $('[data-b="next"]', box); if (nb) { const ring = $('.nring', nb); nb.innerHTML = boardNextLabel(); if (ring) nb.append(ring); }
  }

  // 순위판 줄이 하나씩 들어온 다음 '한 번 더' 버튼이 톡 (줄 사이 간격은 CSS --i)
  async function staggerPanel(panel, btns, n, tok) {
    panel.classList.add('in');
    await sleep(Math.min(1500, 450 + Math.min(n, 16) * 55)); if (tok !== token) return;
    btns?.classList.add('in'); ctx.sfx('pop');
  }

  /* ---------------- 골든벨 시상: 끝까지 살아남은 친구(1명 또는 여러 명)를 가운데 크게 ---------------- */
  // 사라지는 땅(tile)도 같은 시상 틀을 쓴다: 끝까지 살아남은 친구(1명 또는 여러 명)를 가운데 크게 (월계관·우승자 폴짝). 글자·그림만 다르다
  async function showBellFinal({ ranking = [], teams = [], podium = [], bell, tile: tile0 = null, hex = null }, { restore = false } = {}) {
    const tile = tile0 || hex;   // 땅 없애기(hex)도 사라지는 땅과 같은 틀 (글자만 다름)
    const sec = hex ? Math.max(1, Math.round((hex.over === 'time' ? hex.durMs : hex.ms || hex.durMs) / 1000)) : 0;
    const tok = ++token;
    const rk = ranking.slice().sort((a, b) => a.rank - b.rank);
    const P = pid => rk.find(p => p.pid === pid) || ctx.player(pid);
    const winners = (bell.winners || []).map(P).filter(Boolean);
    const n = winners.length, qn = Math.max(1, (ctx.state.qi | 0) + 1);
    const solo = !!hex && (hex.start | 0) < 2;   // 혼자 연습
    const multi = !!hex && (hex.rounds | 0) > 1;   // 여러 판 합산: 버틴 시간의 합으로 순위
    const fsec = ms => (ms / 1000).toFixed(1) + '초';
    const hexTeam = !!hex && ctx.state.config?.mode === 'team' && teams.length > 0;   // 팀전: 이긴 팀 전원이 우승자
    const wTeams = hexTeam ? [...new Set(winners.map(w => w.team))] : [], wTeam = wTeams.length === 1 ? ctx.teamNames[wTeams[0]] : '';   // 여러 팀이 같이 끝까지 버티면 공동 우승
    const doneTx = hex ? (multi ? `${hex.rounds}판 합계 ${fsec(hex.totals?.[bell.winners[0]] ?? 0)} 버텼어요!` : solo ? (hex.over === 'time' ? '끝까지 버텼어요!' : `${sec}초 버텼어요!`) : `${sec}초 끝까지 버텼어요!`) : `${tile ? (tile.rounds || qn) + '라운드' : qn + '문제'} 끝까지 살아남았어요!`;
    const hasStage = ctx.hasStage();
    const heartsOf = p => { const max = ctx.state.bell?.max || 2, l = Math.max(0, Math.min(max, p.lives | 0)); return `<span class="bf-hp">${Array.from({ length: max }, (_, i) => `<i class="${i < l ? 'on' : ''}">${HEART_SVG}</i>`).join('')}</span>`; };
    finalRoot.innerHTML = `
      <div class="bell-final ${n > 1 ? 'multi' : ''} ${hasStage ? '' : 'flat'} ${tile ? 'tlwin' : ''} ${hex ? 'hxwin' : ''}">
        <div class="bf-rays"></div>
        <div class="bf-top" id="bfTop">${tile ? icon('trophy', 'bf-bell', 1.6) : bellSvg('bf-bell')}<h1 class="bf-title"><span>${hexTeam && wTeam ? esc(wTeam) + ' 우승!' : solo ? '연습 끝!' : multi ? (n > 1 ? '공동 우승!' : '합계 1등!') : tile ? (n > 1 ? '공동 우승!' : '최후의 1인!') : '골든벨!'}</span></h1></div>
        ${hasStage ? '' : `<div class="bf-avas">${winners.map(p => `<div class="bf-ava">${avatarHtml(p, n > 3 ? 150 : 220, { mood: 'happy' })}${plateHtml(p.name, p.avatar, { size: 'lg' })}</div>`).join('')}</div>`}
        <div class="bf-sub ${n > 1 ? 'many' : ''} ${n > 8 ? 'lots' : ''}" id="bfSub">${n === 1 ? `<b>${esc(winners[0].name)}</b><span>${doneTx}</span>` : `<b>${n}명</b><span><em>${doneTx}</em><i class="bf-names">${winners.map(p => `<u>${esc(p.name || '')}</u>`).join('')}</i></span>`}</div>
      </div>
      <div class="final-panel card bf-panel" id="fPanel">
        ${hexTeam ? `<div class="hxt-row">${teams.slice().sort((a, b) => a.rank - b.rank).map(t => `<span class="hxt-chip" style="--tc:${t.color || ctx.teamColors[t.team]}"><b>${t.rank}</b>${esc(t.name || ctx.teamNames[t.team])}<em>최고 ${((t.score || 0) / 10).toFixed(1)}초</em></span>`).join('')}</div>` : ''}
        <h2>${tile ? icon('tile', 'bf-mini') + (hex ? (multi ? '땅 없애기 합계 순위' : '땅 없애기 결과') : '사라지는 땅 결과') : bellSvg('bf-mini') + '골든벨 결과'}</h2>
        <div class="fp-list ${rk.length > 14 ? 'two' : rk.length <= 10 ? 'big' : ''}">${rk.map(p => {
          const win = bell.winners.includes(p.pid);
          return `<div class="fp-row ${win ? 'win' : 'lost'}" style="--i:${Math.min(rk.indexOf(p), 16)}"><span class="fp-rk">${win ? (tile ? icon('trophy', 'fp-bell', 2) : bellSvg('fp-bell')) : p.rank}</span>${avatarHtml(p, rk.length <= 10 ? 54 : 36)}<b>${hexTeam && p.team != null ? `<i class="tdot2" style="--tc:${ctx.teamColors[p.team]}"></i>` : ''}${plateHtml(p.name, p.avatar, { size: rk.length <= 10 ? 'md' : 'sm', titlePos: 'side' })}</b><em>${multi ? `<small class="${win ? 'fp-live' : 'fp-out'}">합계 ${fsec(hex.totals?.[p.pid] ?? 0)}</small>` : tile ? (win ? '<small class="fp-live">끝까지 생존</small>' : '<small class="fp-out">탈락</small>') : win ? heartsOf(p) : '<small class="fp-out">관객석</small>'}</em></div>`;
        }).join('')}</div>
      </div>
      <div class="final-btns" id="fBtns">
        <button class="btn mid pink" data-f="again">${icon('rotate')}한 번 더 (같은 친구들)</button>
        <button class="btn mid" data-f="setup">${icon('settings')}새 게임 설정</button>
      </div>`;
    const top = $('#bfTop', finalRoot), sub = $('#bfSub', finalRoot), panel = $('#fPanel', finalRoot), btns = $('#fBtns', finalRoot), wrap = $('.bell-final', finalRoot);
    ctx.bgm(null);
    podiumView();
    ctx.st('setMode', 'podium');
    const pids = [...bell.winners, ...rk.map(p => p.pid).filter(id => !bell.winners.includes(id))];
    if (restore) {
      ctx.st('podium', pids, { bell: { winners: bell.winners } });
      [wrap, top, sub, panel, btns].forEach(x => x.classList.add('in'));
      return;
    }
    // 1) 두구두구
    ctx.sfx('whoosh'); setTimeout(() => ctx.sfx('reveal'), 160);
    const ov = $('#overlay');
    ov.hidden = false; ov.className = 'overlay drum dim';
    ov.innerHTML = `<div class="drum-txt">${icon('music')}두구두구두구…</div><small>${tile ? '마지막까지 버틴 친구는?' : '끝까지 살아남은 친구는?'}</small>`;
    wrap.classList.add('dim');
    await sleep(calm() ? 900 : 1900);
    if (tok !== token) return;
    ov.hidden = true; ov.innerHTML = ''; ov.className = 'overlay';
    // 2) 금종이 위에서 내려오고, 우승한 친구들이 가운데로
    ctx.st('podium', pids, { bell: { winners: bell.winners } });
    wrap.classList.add('in');
    await sleep(900); if (tok !== token) return;
    top.classList.add('in'); ctx.sfx('whoosh');
    await sleep(1000); if (tok !== token) return;
    // 3) 종이 크게 흔들리며 세 번 울린다 (소리 · 우승자 폴짝 · 금빛 색종이가 같이)
    const fl = el('<div class="final-flash"></div>'); finalRoot.append(fl); setTimeout(() => fl.remove(), 1000);
    wrap.classList.remove('dim'); top.classList.add('ring'); ctx.bgm(null);
    const winMap = {}; for (const id of bell.winners) winMap[id] = { ok: true };
    [0, 780, 1560].forEach((d, i) => setTimeout(() => {
      if (tok !== token) return;
      ctx.sfx(tile ? (i === 0 ? 'fanfare' : 'boost') : 'bell'); pulse('gold'); ctx.st('reveal', winMap, { big: false });
      if (i === 0) { if (!tile) ctx.sfx('fanfare'); ctx.confetti('cannon'); } else ctx.confetti('gold');
    }, d));
    await sleep(900); if (tok !== token) return;
    sub.classList.add('in');
    confettiLoop(tok);
    await sleep(2400); if (tok !== token) return;
    await staggerPanel(panel, btns, rk.length, tok);
  }

  /* ---------------- 땅 없애기 여러 판: 중간 결과 (이번 판 버틴 시간 · 합계, 다음 판 카운트다운 막대) ---------------- */
  async function showHexRound({ ranking = [], teams = [] }, hr, { nextAt = 0 } = {}) {
    const isTeam = ctx.state.config?.mode === 'team' && teams.length > 0;
    const tdot = p => (isTeam && p.team != null ? `<i class="tdot2" style="--tc:${ctx.teamColors[p.team]}"></i>` : '');
    const tok = ++token;
    const hs = ctx.state.hex || {}, round = hr?.round || hs.round || 1, rounds = hr?.rounds || hs.rounds || 1;
    const res = new Map((hr?.results || []).map(r => [r.pid, r])), winners = new Set(hr?.winners || []);
    const fsec = ms => (ms / 1000).toFixed(1) + '초';
    const rk = ranking.slice().sort((a, b) => a.rank - b.rank), top = rk.slice(0, 7);
    root.className = 'screen board solo';
    root.innerHTML = `
      <div class="board-title"><h1>${icon('chart-bar')}${round}/${rounds}판 결과</h1><small>이번 판 버틴 시간 · 합계가 많을수록 위</small></div>
      <div class="board-list card">${isTeam ? `<div class="hxt-row">${teams.slice().sort((a, b) => a.rank - b.rank).map(t => `<span class="hxt-chip" style="--tc:${t.color || ctx.teamColors[t.team]}"><b>${t.rank}</b>${esc(t.name || ctx.teamNames[t.team])}<em>최고 ${((t.score || 0) / 10).toFixed(1)}초</em></span>`).join('')}</div>` : ''}<div class="brows" id="bRows">${top.map(p => {
        const r = res.get(p.pid), total = r?.totalMs ?? (p.score || 0) * 100;
        return `<div class="brow hxr-row ${p.rank <= 3 ? 'top' + p.rank : ''}" data-pid="${esc(p.pid)}"><span class="b-rank">${p.rank}</span>${avatarHtml(p, 60)}<span class="b-name">${tdot(p)}${plateHtml(p.name, p.avatar, { size: 'lg', titlePos: 'side' })}</span>
          <span class="hxr-t">${r ? `<span class="${winners.has(p.pid) ? 'win' : ''}"><small>${winners.has(p.pid) ? '끝까지 생존' : '이번 판'}</small>${fsec(r.lastedMs || 0)}</span>` : ''}<span class="tot"><small>합계</small>${fsec(total)}</span></span></div>`;
      }).join('')}</div>${rk.length > top.length ? `<div class="b-more">${icon('users')}외 ${rk.length - top.length}명</div>` : ''}</div>
      <div class="hxr-next"><b>다음 판까지 <em id="hxrN">·</em>초</b><span class="bar"><i id="hxrBar"></i></span><button class="btn mid pink" data-b="next">바로 시작${icon('player-skip-forward')}</button></div>`;
    ctx.st('setMode', 'game');
    $$('.brow', root).forEach((r, i) => r.animate([{ transform: 'translateX(-80px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 60, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' }));
    ctx.sfx('whoosh');
    const nEl = $('#hxrN', root), bar = $('#hxrBar', root);
    const total = Math.max(1000, nextAt - ctx.now());
    while (tok === token && nextAt > 0) {
      const left = nextAt - ctx.now();
      nEl.textContent = Math.max(0, Math.ceil(left / 1000)); bar.style.transform = `scaleX(${Math.max(0, Math.min(1, left / total)).toFixed(3)})`;
      if (left < -500) break;
      await sleep(100);
    }
  }

  /* ---------------- 협동 보스전 결과: 1-2-3 시상대 대신 반 전체의 승리(또는 아쉬운 도망) ---------------- */
  let bossFinal = null;   // { win, pids } — 무대가 늦게 준비되면 다시 신나게
  function cheerAll(pids) { const map = {}; for (const id of pids) map[id] = { ok: true }; ctx.st('reveal', map, { big: false }); }
  // 먹힌 단어 칩: rows 줄까지만 보이고 나머지는 "외 N개"
function fitChips(ew, rows, total) {
  if (!ew) return;
  const chips = [...ew.children];
  if (!chips.length) return;
  const top0 = chips[0].offsetTop, rowH = chips[0].offsetHeight + 8, lim = top0 + rowH * (rows - 1) + 2;
  let shown = chips.length;
  const over = () => chips.findIndex(c => c.style.display !== 'none' && c.offsetTop > lim);
  let k = over();
  if (k < 0 && total <= chips.length) return;
  if (k >= 0) { chips.slice(k).forEach(c => { c.style.display = 'none'; }); shown = k; }
  const more = document.createElement('span'); more.className = 'more'; ew.append(more);
  const upd = () => { more.textContent = `외 ${total - shown}개`; };
  upd();
  while (shown > 1 && more.offsetTop > lim) { chips[--shown].style.display = 'none'; upd(); }
}
async function showBossFinal({ ranking = [], boss: fb }, { restore = false } = {}) {
    const tok = ++token;
    const win = !!fb.win;
    const rk = ranking.slice().sort((a, b) => (b.score || 0) - (a.score || 0) || (a.rank || 0) - (b.rank || 0));
    const pids = rk.map(p => p.pid);
    const top = rk.filter(p => (p.score || 0) > 0).slice(0, 5);
    const topMax = Math.max(1, ...top.map(p => p.score || 0));
    const classDmg = Math.max(0, (fb.max || 0) - (fb.hp || 0));
    const eaten = Array.isArray(fb.eaten) ? fb.eaten : [];
    const qn = fb.played | 0;
    const fmt = n => Math.round(n || 0).toLocaleString('ko-KR');
    const medal = i => ['gold', 'silver', 'bronze'][i] || '';
    finalRoot.innerHTML = `
      <div class="boss-final ${win ? 'win' : 'lose'}">
        ${win ? '<div class="bb-rays"></div>' : ''}
        <div class="bb-top" id="bbTop">
          ${win ? `<h1 class="bb-title"><span>보스 퇴치!</span></h1>
            <p class="bb-sub"><b>${icon('confetti')}우리 반 모두 포인트!</b><span>${qn ? `${qn}문제 만에 ` : ''}다 같이 까먹구름을 쓰러뜨렸어요</span></p>`
          : `<h1 class="bb-title lose"><span>다음에 다시!</span></h1>
            <p class="bb-sub"><b>${icon('mood-happy')}우리 반이 힘껏 싸웠어요</b><span>오늘 ${fmt(classDmg)}만큼 때렸어요 · 다음엔 꼭 이겨요!</span></p>`}
        </div>
        ${win ? '' : `<div class="bb-hp card" id="bbHp"><span class="bb-hn">까먹구름 남은 체력</span>
          <span class="bb-bar"><i style="width:${(Math.max(0, Math.min(1, (fb.hp || 0) / Math.max(1, fb.max || 1))) * 100).toFixed(1)}%"></i></span>
          <span class="bb-hv"><b>${fmt(fb.hp)}</b><small>/${fmt(fb.max)}</small></span>
          <small class="bb-hs">우리 반이 ${fmt(classDmg)}만큼 때렸어요!</small></div>`}
        <div class="bb-eaten card${eaten.length ? '' : ' none'}" id="bbEaten">
          ${eaten.length ? `<div class="bb-et"><span class="bb-ei">${bossSvg('munch', { letters: false })}</span><b>까먹구름이 먹은 단어</b><em>${eaten.length}개</em></div>
            <div class="bb-ew${eaten.length > 10 ? ' many' : ''}">${eaten.slice(0, 40).map((e, ix) => `<span style="--i:${Math.min(ix, 14)}" title="${esc(e.meaning || '')}">${esc(e.word)}</span>`).join('')}</div>
            <small class="bb-es">${icon('rotate')}다음 시간 첫 판에 다시 나와요</small>`
          : `<p class="bb-none">${icon('mood-happy')}먹힌 단어 없음! 👏 <small>모두 잘 기억했어요</small></p>`}
        </div>
      </div>
      <div class="final-panel card bb-panel" id="fPanel">
        <h2>${icon('flame')}가장 많이 공격한 친구</h2>
        <div class="bb-list">${top.length ? top.map((p, i) => `<div class="bb-row ${medal(i)}" style="--i:${i}">
          <span class="bb-rk">${i + 1}</span>${avatarHtml(p, 60, avOpt(p))}
          <span class="bb-nm">${plateHtml(p.name, p.avatar, { size: 'md', titlePos: 'none' })}<i class="bb-db"><i style="--w:${((p.score || 0) / topMax).toFixed(3)}"></i></i></span>
          <em>${fmt(p.score)}</em></div>`).join('') : `<p class="bb-none">${icon('zzz')}이번엔 공격한 친구가 없어요</p>`}</div>
        <div class="bb-total"><span>${icon('users')}우리 반 전체 공격</span><b>${fmt(classDmg)}</b></div>
      </div>
      <div class="final-btns bb-fbtns" id="fBtns">
        <button class="btn mid pink" data-f="again">${icon('rotate')}한 번 더 (같은 친구들)</button>
        <button class="btn mid" data-f="setup">${icon('settings')}새 게임 설정</button>
      </div>`;
    const wrap = $('.boss-final', finalRoot), topEl = $('#bbTop', finalRoot), panel = $('#fPanel', finalRoot), eat = $('#bbEaten', finalRoot), hpc = $('#bbHp', finalRoot), btns = $('#fBtns', finalRoot);
    bossFinal = { win, pids };
    ctx.bgm(null);
    ctx.st('setMode', 'game');
    ctx.st('clearAnswered');
    ctx.boss?.final(fb, { restore });
    finalRoot.className = 'screen final-boss' + (win ? ' win' : ' lose');
    fitChips($('.bb-ew', finalRoot), win ? 5 : 3, eaten.length);
    const all = [wrap, topEl, panel, eat, hpc, btns].filter(Boolean);
    if (restore) {
      all.forEach(x => x.classList.add('in'));
      finalRoot.classList.add('still');
      if (win) cheerAll(pids); else ctx.bgm('lobby');
      return;
    }
    wrap.classList.add('in');
    if (win) {
      // 까먹구름 KO: 펑 하고 구름 조각이 흩어지고, 반 전체가 환호 (캐릭터 폴짝 + 색종이 + 금빛 번쩍)
      ctx.sfx('whoosh');
      await sleep(450); if (tok !== token) return;
      topEl.classList.add('in');
      const fl = el('<div class="final-flash"></div>'); finalRoot.append(fl); setTimeout(() => fl.remove(), 1000);
      pulse('gold'); ctx.sfx('bossKo'); ctx.sfx('fanfare'); ctx.confetti('cannon'); cheerAll(pids);
      await sleep(900); if (tok !== token) return;
      panel.classList.add('in'); ctx.sfx('whoosh');
      await sleep(Math.min(1400, 500 + top.length * 120)); if (tok !== token) return;
      eat.classList.add('in'); btns.classList.add('in'); ctx.sfx('pop');
      for (let i = 0; i < 5; i++) {
        await sleep(2800); if (tok !== token) return;
        ctx.confetti(i % 2 ? 'rain' : 'cannon'); cheerAll(pids);
      }
    } else {
      // 졌을 때: 부끄럽지 않게. 부드러운 보랏빛, 따뜻한 말, 우리 반이 때린 만큼을 먼저 보여 준다
      ctx.sfx('lose'); pulse('soft');
      await sleep(700); if (tok !== token) return;
      topEl.classList.add('in');
      await sleep(1000); if (tok !== token) return;
      hpc?.classList.add('in'); ctx.sfx('pop');
      await sleep(700); if (tok !== token) return;
      eat.classList.add('in'); panel.classList.add('in'); btns.classList.add('in'); ctx.sfx('whoosh');
      ctx.bgm('lobby'); ctx.confetti('rain');
    }
  }
  // 새로고침 뒤 무대가 늦게 준비됐을 때: 보스전 결과 화면이면 캐릭터를 다시 신나게
  function stageReady() {
    if (!bossFinal || ctx.state.screen !== 'final') return;
    ctx.st('setMode', 'game');
    if (bossFinal.win) setTimeout(() => cheerAll(bossFinal.pids), 900);
  }

  /* ---------------- 시상식 자리 맞추기 ----------------
     오른쪽 순위판을 피해 왼쪽 빈 곳 가운데에 3D 시상대가 오게 카메라를 밀고(podiumView),
     이름 카드는 3D 시상대 바로 위 가로 자리에 하나씩 (podiumSpots: 카메라가 다 온 뒤 기준 화면 좌표) */
  function freeCenter() {
    const fw = finalRoot.offsetWidth || window.__frameW || 1920;
    const panel = $('#fPanel', finalRoot);
    const right = panel ? panel.offsetLeft - 20 : fw;
    return { fw, cx: Math.max(.3, Math.min(.5, right / 2 / fw)) };
  }
  function podiumView() {
    const { cx } = freeCenter();
    finalRoot.style.setProperty('--fcx', (cx * 100).toFixed(2) + '%');
    ctx.st('podiumView', { cx });
  }
  function placeCards(cards) {
    const box = $('#fCards', finalRoot);
    if (!box || !ctx.hasStage()) return;
    let r = null;
    try { r = ctx.stage?.podiumSpots?.(); } catch {}
    if (!r || !r.spots || !r.cw) return;
    const k = (finalRoot.offsetWidth || 1920) / r.cw;   // 무대 px → 설계 px
    const xs = r.spots.map(p => p.x * k);
    finalRoot.style.setProperty('--sx', xs[0].toFixed(0) + 'px');   // 1등 자리 (스포트라이트·카메라 다가가기 기준)
    const gap = Math.min(xs[0] - xs[1], xs[2] - xs[0]);
    const ph = Math.max(0, ...cards.map(c => c.offsetHeight || 0));
    if (ph) box.style.setProperty('--ph', ph + 'px');
    box.classList.add('placed');
    box.style.setProperty('--cw', Math.round(Math.max(150, Math.min(300, gap - 14))) + 'px');
    for (const c of cards) {
      const place = +c.dataset.place; if (!place) continue;
      c.style.left = xs[place - 1].toFixed(1) + 'px';
    }
    requestAnimationFrame(() => cards.forEach(c => { const np = c.querySelector('.pc-np'); if (np) shrinkTo(np); }));
  }
  // 카드 폭에 이름이 안 들어가면 이름표 글자를 줄인다
  function shrinkTo(np) {
    const plate = np.firstElementChild; if (!plate) return;
    let fs = parseFloat(getComputedStyle(plate).getPropertyValue('--np-fs')) || 40;
    let guard = 12;
    // 이름표의 원래 폭(줄이지 않은 폭)을 재서 칸보다 크면 줄인다 (소수점만 넘쳐도 '…'가 붙으므로 2px 여유)
    const box = np.parentElement, cs = getComputedStyle(box), avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);   // 카드 안쪽 폭 (.pc-np 는 글자 폭만큼만 넓어서 기준이 못 됨)
    const over = () => { plate.style.maxWidth = 'none'; plate.style.flex = 'none'; const w = plate.offsetWidth; plate.style.maxWidth = plate.style.flex = ''; return w > avail - 2; };
    while (guard-- > 0 && over() && fs > 22) { fs -= 3; plate.style.setProperty('--np-fs', fs + 'px'); }
  }

  /* ---------------- 최종 ---------------- */
  async function showFinal(m, opt = {}) {
    bossFinal = null;
    finalRoot.style.removeProperty('--fcx'); finalRoot.style.removeProperty('--sx');
    finalRoot.className = 'screen';
    if (ctx.isBoss?.() && m.boss) return showBossFinal(m, opt);
    if (ctx.isBell?.() && m.bell?.winners?.length) return showBellFinal(m, opt);
    if (ctx.isHex?.() && m.hex) {   // 땅 없애기: 끝까지 버틴 친구 모두 (모두 탈락했으면 가장 오래 버틴 1등)
      const hw = m.hex.winners?.length ? m.hex.winners : (m.ranking || []).filter(p => p.rank === 1).map(p => p.pid);
      if (hw.length) return showBellFinal({ ...m, bell: { winners: hw, start: m.hex.start }, hex: m.hex }, opt);
    }   // 땅 없애기: 끝까지 버틴 친구 모두
    if (ctx.isTile?.() && m.tile?.winners?.length) return showBellFinal({ ...m, bell: { winners: m.tile.winners, start: m.tile.start }, tile: m.tile }, opt);   // 사라지는 땅: 살아남은 친구 모두 (공동 우승)
    return showClassicFinal(m, opt);
  }
  async function showClassicFinal({ ranking = [], teams = [], podium = [] }, { restore = false } = {}) {
    const tok = ++token;
    const team = ctx.state.config?.mode === 'team' && teams?.length;
    const isRace = !!ctx.state.race || ctx.state.config?.style === 'race';
    const rk = ranking.slice().sort((a, b) => a.rank - b.rank);
    const pod = (podium && podium.length ? podium : rk.slice(0, 3).map(p => p.pid)).map(pid => rk.find(p => p.pid === pid) || ctx.player(pid)).filter(Boolean);
    const ts = (teams || []).slice().sort((a, b) => a.rank - b.rank);
    const hasStage = ctx.hasStage();
    // 공동 순위: 메달·시상대 숫자는 자리 번호(i+1)가 아니라 실제 순위 (1·2·2 등)
    const medalOf = (p, i) => Math.max(1, Math.min(3, +p?.rank || i + 1));
    const ranks = [0, 1, 2].map(i => (pod[i] ? medalOf(pod[i], i) : i + 1));

    finalRoot.className = 'screen final' + (isRace ? ' f-race' : '');
    finalRoot.innerHTML = `
      <div class="f-spot" id="fSpot" aria-hidden="true"><i class="beam b1"></i><i class="beam b2"></i></div>
      ${isRace ? `<div class="f-finish" aria-hidden="true"><i class="chk"></i><i class="flag fl"></i><i class="flag fr"></i></div>` : ''}
      <div class="final-title" id="fTitle"><h1>${icon(isRace ? 'flag' : 'trophy')}${isRace ? '결승선 통과!' : '최종 결과'}</h1></div>
      <div class="podium-cards" id="fCards">${[1, 0, 2].map(i => pod[i] ? `
        <div class="pcard p${i + 1}" data-place="${i + 1}" data-rank="${medalOf(pod[i], i)}" ${tcStyle(pod[i])}>
          <div class="pc-medal">${medalOf(pod[i], i) === 1 ? icon('trophy', '', 2.2) : medalOf(pod[i], i)}</div>${avatarHtml(pod[i], i === 0 ? 130 : 108, hasStage ? avOpt(pod[i]) : { ...avOpt(pod[i]), mood: 'happy' })}
          <div class="pc-np">${plateHtml(pod[i].name, pod[i].avatar, { size: 'lg' })}</div><span>${(pod[i].score || 0).toLocaleString('ko-KR')}${unit()}</span>
        </div>` : '<div class="pcard empty"></div>').join('')}</div>
      ${hasStage ? '' : `<div class="html-podium">${[1, 0, 2].map(i => `<div class="hp hp${i + 1}"><span>${i + 1}</span></div>`).join('')}</div>`}
      <div class="final-panel card" id="fPanel">
        ${team ? `<div class="fp-teams">${ts.map(t => `<div class="fp-team" style="--tc:${t.color || ctx.teamColors[t.team]}"><span>${t.rank}</span><b>${esc(t.name || ctx.teamNames[t.team])}</b><em>${(t.score || 0).toLocaleString('ko-KR')}</em></div>`).join('')}</div>` : ''}
        <h2>전체 순위</h2>
        <div class="fp-list ${rk.length > 14 ? 'two' : rk.length <= 10 ? 'big' : ''}">${rk.map((p, ix) => `<div class="fp-row" style="--i:${Math.min(ix, 16)}" ${tcStyle(p)}><span class="fp-rk">${p.rank}</span>${avatarHtml(p, rk.length <= 10 ? 54 : 36, avOpt(p))}<b>${teamOf(p) != null ? '<i class="tdot"></i>' : ''}${plateHtml(p.name, p.avatar, { size: rk.length <= 10 ? 'md' : 'sm', titlePos: 'side' })}</b><em>${(p.score || 0).toLocaleString('ko-KR')}${unit() === 'm' ? '<small>m</small>' : ''}</em></div>`).join('')}</div>
      </div>
      <div class="final-btns" id="fBtns">
        <button class="btn mid pink" data-f="again">${icon('rotate')}한 번 더 (같은 친구들)</button>
        <button class="btn mid" data-f="setup">${icon('settings')}새 게임 설정</button>
      </div>`;
    const cards = $$('.pcard', finalRoot), cardBox = $('#fCards', finalRoot);
    const panel = $('#fPanel', finalRoot), btns = $('#fBtns', finalRoot), spot = $('#fSpot', finalRoot);
    ctx.bgm(null);
    podiumView();
    if (!restore) ctx.st('podiumPrep');   // 시상대를 먼저 내려 둔다 (두구두구 동안 다 서 있다가 사라지지 않게)
    ctx.st('setMode', 'podium');
    placeCards(cards);
    const fw = finalRoot.offsetWidth || window.__frameW || 1920, cx = freeCenter().cx;
    // 카메라 다가가기: 3D 와 같은 점(시상대 가운데)을 기준으로 카드(HTML)도 같이 커진다
    const push = (z, ms) => {
      ctx.st('podiumCam', { z, ax: cx - .5, ay: 0, d: ms / 1000, sway: isRace ? .1 : 0 });
      finalRoot.classList.toggle('pushed', z > 1);
      if (calm()) return;
      cardBox.style.transformOrigin = `${(cx * fw).toFixed(0)}px ${540}px`;
      cardBox.style.transition = `transform ${ms}ms cubic-bezier(.45,0,.55,1)`;
      cardBox.style.transform = z > 1 ? `scale(${z})` : '';
    };
    const stagger = async () => {   // 순위판 줄이 하나씩 → 버튼
      panel.classList.add('in');
      await sleep(Math.min(1500, 450 + Math.min(rk.length, 16) * 55)); if (tok !== token) return;
      btns.classList.add('in'); ctx.sfx('pop');
    };

    if (restore) {
      ctx.st('podium', pod.map(p => p.pid), { ranking: rk, teams: ts, ranks });
      cards.forEach(c => c.classList.add('in'));
      requestAnimationFrame(() => cards.forEach(c => { const np = c.querySelector('.pc-np'); if (np) shrinkTo(np); }));
      finalRoot.classList.add('still');
      panel.classList.add('in'); btns.classList.add('in');
      return;
    }

    // 1) 두구두구: 화면이 살짝 어두워지고 스포트라이트 두 줄기가 좌우로 훑는다 (1.9초)
    ctx.sfx('whoosh'); setTimeout(() => ctx.sfx('reveal'), 160);
    finalRoot.classList.add('dim');
    const ov = $('#overlay');
    ov.hidden = false; ov.className = 'overlay drum dim';
    ov.innerHTML = `<div class="drum-txt">${icon('music')}두구두구두구…</div><small>${isRace ? '우승한 친구는?' : '과연 1등은 누구일까요?'}</small>`;
    await sleep(calm() ? 900 : 1900);
    if (tok !== token) return;
    ov.hidden = true; ov.innerHTML = ''; ov.className = 'overlay';
    ctx.st('podium', pod.map(p => p.pid), { ranking: rk, teams: ts, ranks, ceremony: true });
    await sleep(500); if (tok !== token) return;   // 친구들이 시상대 앞으로 모이는 동안

    // 2) 시상대가 3등 → 2등 → 1등 차례로 쑥 올라오고, 이름표가 확 커지며 들어온다
    for (const place of [3, 2, 1]) {
      const c = cards.find(x => x.dataset.place === String(place));
      await sleep(place === 3 ? 150 : place === 2 ? 950 : 1250);
      if (tok !== token) return;
      ctx.st('podiumPlace', place, { lap: isRace });
      $$('.hp' + place, finalRoot).forEach(x => x.classList.add('in'));
      if (place === 1) { spot.classList.add('lock'); push(1.08, 2600); }
      await sleep(430); if (tok !== token) return;
      if (!c) continue;
      c.classList.add('in');
      { const np = c.querySelector('.pc-np'); if (np) { shrinkTo(np); setTimeout(() => shrinkTo(np), 800); } }   // 화면이 보인 뒤(글꼴까지) 다시 재서 이름이 잘리지 않게
      { const sc = c.querySelector(':scope > span:last-child'), to = pod[place - 1]?.score || 0; if (sc) countUp(sc, 0, to, 1100, v => Math.round(v).toLocaleString('ko-KR') + unit()); }
      if (place === 1) {
        const fl = el('<div class="final-flash"></div>'); finalRoot.append(fl); setTimeout(() => fl.remove(), 1000);
        pulse('gold');
        ctx.sfx('fanfare'); ctx.confetti('cannon'); ctx.bgm(null);
        $('#fTitle', finalRoot).classList.add('gold');
        cards.filter(x => x.dataset.rank === '1').forEach(x => x.classList.add('champ'));
      } else ctx.sfx('reveal');
    }
    confettiLoop(tok);

    // 3) 팀 우승
    if (team && ts[0]) {
      await sleep(2200);
      if (tok !== token) return;
      const winners = ts.filter(t => t.rank === 1);
      const col = winners[0].color || ctx.teamColors[winners[0].team];
      ctx.sfx('fanfare'); ctx.confetti('gold');
      banner(`<small>팀전 우승</small><b>${winners.map(t => esc(t.name || ctx.teamNames[t.team])).join(' · ')}!</b><span>평균 ${(winners[0].score || 0).toLocaleString('ko-KR')}점</span>`, { cls: 'team-win', ms: 3600 }).style.setProperty('--tc', col);
      await sleep(3200);
      if (tok !== token) return;
    } else await sleep(1500);
    if (tok !== token) return;
    finalRoot.classList.remove('dim');
    await stagger();
  }

  async function confettiLoop(tok) {
    for (let i = 0; i < 6; i++) {
      await sleep(2600);
      if (tok !== token) return;
      ctx.confetti(i % 2 ? 'rain' : 'cannon');
    }
  }

  root.addEventListener('click', e => {
    if (e.target.closest('[data-b="next"]')) ctx.next();
    else if (e.target.closest('[data-b="revive"]')) ctx.revive(!ctx.state.bell?.reviveNext);
  });
  finalRoot.addEventListener('click', e => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    if (b.dataset.f === 'again') { if (ctx.isHex?.()) ctx.again(); else ctx.restart(false); }
    else ctx.restart(true);
  });

  return {
    showBoard, showHexRound, showFinal, onRevive, stageReady,
    stop() { token++; },
    resetTeams() { prevTeamRank = null; },
    rememberTeams(teams) { if (teams?.length) prevTeamRank = Object.fromEntries(teams.map(t => [t.team, t.rank])); },
  };
}
