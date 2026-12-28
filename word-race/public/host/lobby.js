// 대기실: 섬(폰으로 뛰어다니기, host/isle.js) 또는 출석판 · QR · 방 번호 · 출석판(반 명단 카드가 입장하면 켜짐) · 팀 배정 · 시작 버튼
import { $, $$, esc, avatarHtml, clamp, lsGet, lsSet } from './util.js';
import { createIsle } from './isle.js';
import { icon } from './ic.js';
import { modal } from './ui.js';
import { plateHtml } from '/shared/plate.js';

const NEW_MS = 5000;   // "방금" 표시 시간

export function createLobby(root, ctx) {
  root.innerHTML = `
    <div class="lb-sea" id="lSea" hidden></div>
    <div class="lb">
      <header class="lb-top">
        <div class="brand"><span class="mark">${icon('flag')}</span><div><h1 class="display">말랑 워드 레이스</h1><small>대기실</small></div></div>
        <div class="lb-game" id="lSum"></div>
        <div class="lb-right"><button class="btn view" data-l="view" id="lView"></button><button class="btn" data-l="setup">${icon('chevron-left')}메뉴판으로</button></div>
      </header>
      <main class="lb-main">
        <div class="lb-left">
          <section class="card join">
            <h2>${icon('device-mobile')}폰으로 들어와요</h2>
            <p class="how">카메라로 QR을 찍거나, 주소에 들어가서 방 번호를 넣어요</p>
            <div class="lj-qr" id="lQr"></div>
            <div class="lj-url" id="lUrl"></div>
            <div class="lj-code-label">방 번호</div>
            <div class="lj-code" id="lCode"></div>
          </section>
          <button class="btn pink start-btn" data-l="start" id="lStart">${icon('player-play')}게임 시작</button>
        </div>
        <section class="card roster" id="lRoster"></section>
      </main>
    </div>`;

  // 섬이 기본. 출석판(팀전은 팀 정하기)으로 바꾼 것은 이 PC 에 기억한다
  let isleOn = lsGet('wr.lobby.view', 'isle') !== 'board';
  let visible = false;
  const isle = createIsle($('#lSea', root), { sfx: ctx.sfx, onPick: pid => playerMenu(pid) });
  function syncIsle() {
    const show = visible && isleOn;
    $('.lb', root).classList.toggle('on-isle', isleOn);
    isle.show(show);
    ctx.isleView(show);
  }

  let lastCode = '';
  let players = [];
  let dragPid = null;
  let lastCount = -1;
  const seen = new Set();          // 이미 보인 친구 (새로 들어온 친구만 팝!)
  const joinedAt = new Map();      // pid → 들어온 시각 ("방금" 표시)
  let firstRender = true;
  let lastCfg = null;
  let newTimer = 0;

  function setRoom({ code, joinUrl, qrSvg }) {
    if (code && code !== lastCode) {
      lastCode = code;
      $('#lCode', root).innerHTML = String(code).split('').map((d, i) => `<span style="--i:${i}">${esc(d)}</span>`).join('');
    }
    if (joinUrl) $('#lUrl', root).textContent = joinUrl.replace(/^https?:\/\//, '');
    if (qrSvg) $('#lQr', root).innerHTML = qrSvg;
  }

  function setSummary(html) { $('#lSum', root).innerHTML = html; }

  // 카드 칸 나누기: 카드가 가장 크게 보이는 열 수
  function gridFit(n) {
    // 출석판 칸 크기 (빔 설계 폭: 16:9 = 1920, 4:3 = 1440 → 왼쪽 QR 칸이 좁아짐)
    const W = (window.__frameW || 1920) < 1900 ? 852 : 1230, H = 740, G = 16;
    let best = { cols: 4, rows: 3, h: 0, score: -1 };
    for (let cols = 3; cols <= 9; cols++) {
      const rows = Math.max(cols <= 4 ? 2 : 1, Math.ceil(n / cols));
      const w = (W - (cols - 1) * G) / cols, h = (H - (rows - 1) * G) / rows;
      const score = Math.min(w, h * 1.3);
      if (score > best.score + 0.5) best = { cols, rows, h, w, score };
    }
    return best;
  }

  function render(list, cfg) {
    players = list || [];
    lastCfg = cfg;
    const on = players.filter(p => p.online !== false);
    $('#lStart', root).disabled = !on.length;
    $('#lStart', root).innerHTML = on.length ? `${icon('player-play')}게임 시작` : `${icon('hourglass')}친구들을 기다려요`;
    const team = cfg?.mode === 'team';
    const classId = cfg?.academy?.classId || '';
    const roster = classId && ctx.roster ? ctx.roster(classId) : [];
    const className = cfg?.academy?.className || '';
    const R = $('#lRoster', root);

    // 새로 들어온 친구
    const now = Date.now();
    const fresh = new Set(on.filter(p => !seen.has(p.pid)).map(p => p.pid));
    on.forEach(p => seen.add(p.pid));
    if (!firstRender) fresh.forEach(pid => joinedAt.set(pid, now));
    if (fresh.size && !firstRender) ctx.sfx('pop');
    const isNew = pid => now - (joinedAt.get(pid) || 0) < NEW_MS;
    clearTimeout(newTimer);
    if ([...joinedAt.values()].some(t => now - t < NEW_MS)) newTimer = setTimeout(() => render(players, lastCfg), NEW_MS + 50);

    const byPid = new Map(players.map(p => [p.pid, p]));
    const rosterPids = new Set(roster.map(s => 'S' + s.id));
    const guests = on.filter(p => !rosterPids.has(p.pid));
    const inCount = roster.filter(s => byPid.get('S' + s.id)?.online !== false && byPid.has('S' + s.id)).length;
    const waiting = roster.filter(s => !byPid.has('S' + s.id));

    let cnt;
    if (roster.length) cnt = `<b class="num" id="lCount">${inCount}</b><span class="of">/ ${roster.length}</span>입장${guests.length ? ` · 손님 ${guests.length}` : ''}`;
    else cnt = `<b class="num" id="lCount">${on.length}</b>명 입장`;
    const total = roster.length ? inCount + guests.length : on.length;

    $('#lView', root).innerHTML = isleOn ? `${icon(team ? 'users' : 'clipboard-list')}${team ? '팀 정하기' : '출석판'}` : `${icon('mood-smile')}섬으로`;
    isle.setPlayers(on, { color: p => (team && p.team != null ? ctx.teamColors[p.team] : null) });

    const foot = roster.length
      ? (waiting.length
        ? `${icon('hourglass')}아직 안 들어온 친구 <b>${waiting.slice(0, 14).map(s => esc(s.name)).join(' · ')}${waiting.length > 14 ? ` 외 ${waiting.length - 14}명` : ''}</b>`
        : `${icon('circle-check')}<b>모두 들어왔어요!</b>`)
      : `${icon('qrcode')}QR을 찍으면 여기에 나타나요`;

    if (isleOn) {
      const n = cfg?.teamCount || 2;
      R.innerHTML = `
        <div class="rh">${className ? `<span class="chip cls-tag">${esc(className)}</span>` : ''}
          ${team ? Array.from({ length: n }, (_, t) => `<span class="isl-team" style="--tc:${ctx.teamColors[t]}"><i></i>${esc(ctx.teamNames[t])} <b>${on.filter(p => p.team === t).length}</b></span>`).join('') : ''}
          <div class="cnt">${cnt}</div></div>
        ${on.length ? '' : `<div class="isl-empty">${icon('device-mobile')}<span>QR을 찍고 들어오면<br>섬에 퐁 떨어져요!</span></div>`}
        <div class="rfoot">${roster.length ? foot : `${icon('device-mobile')}폰을 누르고 끌면 움직여요 · 섬 밖은 바다!`}</div>`;
    } else if (team) {
      const n = cfg.teamCount || 2;
      const cols = [];
      for (let t = 0; t < n; t++) cols.push({ t, ps: on.filter(p => p.team === t) });
      const none = on.filter(p => p.team == null || p.team >= n);
      const chip = p => `<div class="pchip ${fresh.has(p.pid) && !firstRender ? 'new' : ''}" data-pid="${esc(p.pid)}" draggable="true">${avatarHtml(p, 44, { teamColor: p.team != null && p.team < n ? ctx.teamColors[p.team] : undefined })}${plateHtml(p.name, p.avatar, { size: 'md' })}</div>`;
      R.innerHTML = `
        <div class="rh"><h2>팀 정하기</h2>${className ? `<span class="chip cls-tag">${esc(className)}</span>` : ''}
          <button class="btn xs shuffle" data-l="shuffle">${icon('arrows-shuffle')}팀 섞기</button>
          <span class="hint">${cfg.teamPick === 'choose' ? '폰에서 팀을 골라요 · ' : ''}끌어서 옮기거나 눌러서 바꿔요</span>
          <div class="cnt">${cnt}</div></div>
        ${roster.length ? `<div class="meter">${roster.map(s => `<i class="${byPid.has('S' + s.id) ? 'on' : ''}"></i>`).join('')}</div>` : ''}
        <div class="teams-cols" style="--cols:${n}">${cols.map(c => `
          <div class="tcol" data-team="${c.t}" style="--tc:${ctx.teamColors[c.t]}">
            <div class="tcol-h"><b>${esc(ctx.teamNames[c.t])}</b><span>${c.ps.length}명</span></div>
            <div class="tcol-list">${c.ps.map(chip).join('')}</div>
          </div>`).join('')}</div>
        ${none.length ? `<div class="tnone" data-team="-1"><b>아직 팀 없음</b>${none.map(chip).join('')}</div>` : ''}
        <div class="rfoot">${foot}</div>`;
    } else {
      const cards = [];
      for (const s of roster) {
        const p = byPid.get('S' + s.id);
        cards.push(p ? { p, no: `${esc(s.num)}번` } : { wait: s, no: `${esc(s.num)}번` });
      }
      guests.forEach(p => cards.push({ p, no: '손님', guest: true }));
      if (!roster.length) cards.length = 0, on.forEach(p => cards.push({ p, no: '' }));
      const fit = gridFit(Math.max(cards.length, 1));
      const scroll = fit.h < 120;
      const h = scroll ? 150 : fit.h;
      const nm = Math.round(clamp(h * 0.12, 17, 26));
      // 캐릭터가 주인공: 그림 둘레의 투명 여백만큼 칸 밖으로 넘쳐도 되게 크게 (CSS 에서 위아래 -12% 겹침)
      const av = Math.round(clamp(Math.min((h - nm * 1.8 - 14) / .66, (fit.w || 200) * 1.15), 46, 340));
      const kid = c => {
        if (c.wait) return `<div class="kid wait"><span class="no">${c.no}</span><span class="slot">${icon('user')}</span><span class="nm">${esc(c.wait.name)}</span></div>`;
        const p = c.p, off = p.online === false;
        return `<div class="kid ${off ? 'off' : ''} ${c.guest ? 'guest' : ''} ${fresh.has(p.pid) && !firstRender ? 'pop' : ''}" data-pid="${esc(p.pid)}" title="눌러서 내보내기">
          ${c.no ? `<span class="no">${c.no}</span>` : ''}<span class="ok${isNew(p.pid) && !off ? ' fresh' : ''}">${icon(off ? 'zzz' : 'check', '', 3)}</span>
          ${avatarHtml(p, av)}<span class="nmp">${plateHtml(p.name, p.avatar, { size: 'md' })}</span></div>`;
      };
      R.innerHTML = `
        <div class="rh"><h2>${roster.length ? '출석판' : '입장한 친구들'}</h2>${className ? `<span class="chip cls-tag">${esc(className)}</span>` : ''}
          <div class="cnt">${cnt}</div></div>
        ${roster.length ? `<div class="meter">${roster.map(s => `<i class="${byPid.has('S' + s.id) ? 'on' : ''}"></i>`).join('')}</div>` : ''}
        <div class="kids ${scroll ? 'scroll' : ''}" style="--cols:${fit.cols};--rows:${fit.rows};--av:${av}px;--nm:${nm}px">
          ${cards.length ? cards.map(kid).join('') : `<div class="ro-empty">${icon('device-mobile')}<span>아직 아무도 없어요<br>QR을 찍어 들어와요!</span></div>`}
        </div>
        <div class="rfoot">${foot}<span class="r">${cards.some(c => c.p) ? '카드를 누르면 내보낼 수 있어요' : ''}</span></div>`;
    }
    if (total !== lastCount) {
      const c = $('#lCount', root);
      if (c && lastCount >= 0) c.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
      lastCount = total;
    }
    firstRender = false;
  }

  async function playerMenu(pid) {
    const p = players.find(x => x.pid === pid);
    if (!p) return;
    const cfg = ctx.state.config;
    const team = cfg?.mode === 'team';
    const buttons = [];
    if (team) for (let t = 0; t < (cfg.teamCount || 2); t++) if (t !== p.team) buttons.push({ label: `${ctx.teamNames[t]}으로`, value: 'team' + t, style: `background:${ctx.teamColors[t]};color:#fff` });
    buttons.push({ label: `${icon('logout')}내보내기`, value: 'kick', cls: 'danger' }, { label: '취소', value: null, cls: 'ghost' });
    const v = await modal({ title: `${avatarHtml(p, 64)} ${esc(p.name)}`, body: team ? '어느 팀으로 옮길까요?' : '이 친구를 내보낼까요?', buttons });
    if (v === 'kick') {
      const ok = await modal({ title: `${esc(p.name)} 내보내기`, body: '정말 내보낼까요? 다시 들어올 수는 있어요.', buttons: [{ label: '내보내기', value: true, cls: 'danger' }, { label: '취소', value: false, cls: 'ghost' }] });
      if (ok) ctx.send({ t: 'kick', pid });
    } else if (v && v.startsWith('team')) ctx.send({ t: 'setTeam', pid, team: +v.slice(4) });
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-l],[data-pid]');
    if (!b || b.disabled) return;
    if (b.dataset.pid) return playerMenu(b.dataset.pid);
    const a = b.dataset.l;
    if (a === 'start') ctx.start();
    else if (a === 'setup') ctx.goSetup();
    else if (a === 'view') { isleOn = !isleOn; lsSet('wr.lobby.view', isleOn ? 'isle' : 'board'); syncIsle(); render(players, lastCfg); }
    else if (a === 'shuffle') { ctx.send({ t: 'shuffleTeams' }); ctx.sfx('whoosh'); }
  });
  root.addEventListener('dragstart', e => {
    const c = e.target.closest('.pchip[data-pid]');
    if (!c) return;
    dragPid = c.dataset.pid;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', dragPid); } catch {}
    c.classList.add('dragging');
  });
  root.addEventListener('dragend', e => { e.target.closest?.('[data-pid]')?.classList.remove('dragging'); $$('.tcol.over', root).forEach(x => x.classList.remove('over')); });
  root.addEventListener('dragover', e => {
    const col = e.target.closest('.tcol');
    if (!col || !dragPid) return;
    e.preventDefault();
    $$('.tcol.over', root).forEach(x => x !== col && x.classList.remove('over'));
    col.classList.add('over');
  });
  root.addEventListener('drop', e => {
    const col = e.target.closest('.tcol');
    if (!col || !dragPid) return;
    e.preventDefault();
    col.classList.remove('over');
    ctx.send({ t: 'setTeam', pid: dragPid, team: +col.dataset.team });
    dragPid = null;
  });

  return {
    setRoom, render, setSummary, refresh: () => render(players, lastCfg),
    setVisible(v) { visible = !!v; syncIsle(); },
    move: m => isle.input(m), cheer: pid => { if (isle.on) isle.cheer(pid); }, isleDebug: () => isle.debug(),
  };
}
