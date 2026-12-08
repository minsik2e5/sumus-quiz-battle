// 중간 순위 (FLIP 애니메이션) + 최종 시상식
import { $, $$, esc, el, sleep, avatarHtml, countUp, flip } from './util.js';
import { banner } from './ui.js';
import { icon } from './ic.js';
import { plateHtml } from '/shared/plate.js';
import { overtakesOf } from './game.js';

export function createBoard(root, finalRoot, ctx) {
  let token = 0;
  let prevTeamRank = null; // team → rank (직전 화면)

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
      <div class="board-list card"><h2>${team ? `${icon('user')}개인 순위` : ''}</h2><div class="brows" id="bRows">${byPrev.map(rowHtml).join('')}</div></div>
      <div class="board-next-box">${ctx.autoBoxHtml()}<button class="btn mid pink board-next next-btn" data-b="next">${ctx.willNextBeFinal?.() ? `${icon('flag')}마지막 문제` : `다음 문제${icon('arrow-right')}`}<i class="nring"></i></button></div>`;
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
      countUp(s, +s.dataset.from, +s.dataset.to, 900);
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
    if (moved) ctx.sfx('whoosh');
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
        ctx.sfx(big ? 'crown' : 'pop');
        if (big) ctx.confetti();
      }, 150 + i * 280);
      i++;
    }
  }

  /* ---------------- 최종 ---------------- */
  async function showFinal({ ranking = [], teams = [], podium = [] }, { restore = false } = {}) {
    const tok = ++token;
    const team = ctx.state.config?.mode === 'team' && teams?.length;
    const rk = ranking.slice().sort((a, b) => a.rank - b.rank);
    const pod = (podium && podium.length ? podium : rk.slice(0, 3).map(p => p.pid)).map(pid => rk.find(p => p.pid === pid) || ctx.player(pid)).filter(Boolean);
    const ts = (teams || []).slice().sort((a, b) => a.rank - b.rank);
    const hasStage = ctx.hasStage();

    finalRoot.innerHTML = `
      <div class="final-title" id="fTitle"><h1>${icon('trophy')}최종 결과</h1></div>
      <div class="podium-cards" id="fCards">${[1, 0, 2].map(i => pod[i] ? `
        <div class="pcard p${i + 1}" data-place="${i + 1}" ${tcStyle(pod[i])}>
          <div class="pc-medal">${i + 1}</div>${avatarHtml(pod[i], i === 0 ? 130 : 108, hasStage ? avOpt(pod[i]) : { ...avOpt(pod[i]), mood: 'happy' })}
          <div class="pc-np">${plateHtml(pod[i].name, pod[i].avatar, { size: 'lg' })}</div><span>${(pod[i].score || 0).toLocaleString('ko-KR')}점</span>
        </div>` : '<div class="pcard empty"></div>').join('')}</div>
      ${hasStage ? '' : `<div class="html-podium">${[1, 0, 2].map(i => `<div class="hp hp${i + 1}"><span>${i + 1}</span></div>`).join('')}</div>`}
      <div class="final-panel card" id="fPanel">
        ${team ? `<div class="fp-teams">${ts.map(t => `<div class="fp-team" style="--tc:${t.color || ctx.teamColors[t.team]}"><span>${t.rank}</span><b>${esc(t.name || ctx.teamNames[t.team])}</b><em>${(t.score || 0).toLocaleString('ko-KR')}</em></div>`).join('')}</div>` : ''}
        <h2>전체 순위</h2>
        <div class="fp-list ${rk.length > 14 ? 'two' : rk.length <= 10 ? 'big' : ''}">${rk.map(p => `<div class="fp-row" ${tcStyle(p)}><span class="fp-rk">${p.rank}</span>${avatarHtml(p, rk.length <= 10 ? 54 : 36, avOpt(p))}<b>${teamOf(p) != null ? '<i class="tdot"></i>' : ''}${plateHtml(p.name, p.avatar, { size: rk.length <= 10 ? 'md' : 'sm', titlePos: 'side' })}</b><em>${(p.score || 0).toLocaleString('ko-KR')}</em></div>`).join('')}</div>
      </div>
      <div class="final-btns" id="fBtns">
        <button class="btn mid pink" data-f="again">${icon('rotate')}한 번 더 (같은 친구들)</button>
        <button class="btn mid" data-f="setup">${icon('settings')}새 게임 설정</button>
      </div>`;
    const cards = $$('.pcard', finalRoot);
    const panel = $('#fPanel', finalRoot), btns = $('#fBtns', finalRoot);
    ctx.bgm(null);
    ctx.st('setMode', 'podium');

    if (restore) {
      ctx.st('podium', pod.map(p => p.pid), { ranking: rk, teams: ts });
      cards.forEach(c => c.classList.add('in'));
      panel.classList.add('in'); btns.classList.add('in');
      ctx.bgm('podium');
      return;
    }

    // 1) 두구두구
    const ov = $('#overlay');
    ov.hidden = false; ov.className = 'overlay drum';
    ov.innerHTML = `<div class="drum-txt">${icon('music')}두구두구두구…</div><small>과연 1등은 누구일까요?</small>`;
    ctx.sfx('drum');
    await sleep(2600);
    if (tok !== token) return;
    ov.hidden = true; ov.innerHTML = ''; ov.className = 'overlay';
    ctx.st('podium', pod.map(p => p.pid), { ranking: rk, teams: ts });

    // 2) 3등 → 2등 → 1등
    for (const place of [3, 2, 1]) {
      const c = cards.find(x => x.dataset.place === String(place));
      if (!c) continue;
      await sleep(place === 1 ? 1500 : 1100);
      if (tok !== token) return;
      c.classList.add('in');
      { const sc = c.querySelector(':scope > span:last-child'), to = pod[place - 1]?.score || 0; if (sc) countUp(sc, 0, to, 1100, v => Math.round(v).toLocaleString('ko-KR') + '점'); }
      if (place === 1) {
        const fl = el('<div class="final-flash"></div>'); finalRoot.append(fl); setTimeout(() => fl.remove(), 1000);
        ctx.sfx('fanfare'); ctx.confetti(); ctx.bgm('podium');
        $('#fTitle', finalRoot).classList.add('gold');
      } else ctx.sfx('reveal');
      $$('.hp' + place, finalRoot).forEach(x => x.classList.add('in'));
    }
    confettiLoop(tok);

    // 3) 팀 우승
    if (team && ts[0]) {
      await sleep(2200);
      if (tok !== token) return;
      const winners = ts.filter(t => t.rank === 1);
      const col = winners[0].color || ctx.teamColors[winners[0].team];
      ctx.sfx('fanfare'); ctx.confetti();
      banner(`<small>팀전 우승</small><b>${winners.map(t => esc(t.name || ctx.teamNames[t.team])).join(' · ')}!</b><span>평균 ${(winners[0].score || 0).toLocaleString('ko-KR')}점</span>`, { cls: 'team-win', ms: 3600 }).style.setProperty('--tc', col);
      await sleep(3200);
      if (tok !== token) return;
    } else await sleep(1600);
    if (tok !== token) return;
    panel.classList.add('in');
    btns.classList.add('in');
  }

  async function confettiLoop(tok) {
    for (let i = 0; i < 6; i++) {
      await sleep(2600);
      if (tok !== token) return;
      ctx.confetti();
    }
  }

  root.addEventListener('click', e => { if (e.target.closest('[data-b="next"]')) ctx.next(); });
  finalRoot.addEventListener('click', e => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    if (b.dataset.f === 'again') ctx.restart(false);
    else ctx.restart(true);
  });

  return {
    showBoard, showFinal,
    stop() { token++; },
    resetTeams() { prevTeamRank = null; },
    rememberTeams(teams) { if (teams?.length) prevTeamRank = Object.fromEntries(teams.map(t => [t.team, t.rank])); },
  };
}
