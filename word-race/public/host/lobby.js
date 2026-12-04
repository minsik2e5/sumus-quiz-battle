// 대기실: QR · 방 코드 · 입장 인원 · 팀 배정 · 시작 버튼
import { $, $$, esc, avatarHtml } from './util.js';
import { modal } from './ui.js';

export function createLobby(root, ctx) {
  root.innerHTML = `
    <div class="lobby-join card glass-strong">
      <div class="lj-title">📱 폰으로 들어와요!</div>
      <div class="lj-qr" id="lQr"></div>
      <div class="lj-url" id="lUrl"></div>
      <div class="lj-code-label">방 코드</div>
      <div class="lj-code" id="lCode"></div>
    </div>
    <div class="lobby-title"><span>말랑</span> <span>워드</span> <span>레이스</span></div>
    <div class="lobby-count"><span class="lc-ic">👥</span><b id="lCount">0</b><small>명</small></div>
    <div class="lobby-roster card" id="lRoster"></div>
    <div class="lobby-bottom">
      <div class="lobby-sum" id="lSum"></div>
      <div class="lobby-btns">
        <button class="btn mid ghost" data-l="setup">⚙️ 설정 바꾸기</button>
        <button class="btn huge primary start-btn" data-l="start" id="lStart">시작! <span>▶</span></button>
      </div>
    </div>`;

  let lastCode = '';
  let players = [];
  let dragPid = null;
  const seen = new Set(); // 이미 보인 친구 (새로 들어온 친구만 팝!)
  let firstRender = true;

  function setRoom({ code, joinUrl, qrSvg }) {
    if (code && code !== lastCode) {
      lastCode = code;
      $('#lCode', root).innerHTML = String(code).split('').map((d, i) => `<span style="--i:${i}">${esc(d)}</span>`).join('');
    }
    if (joinUrl) $('#lUrl', root).textContent = joinUrl.replace(/^https?:\/\//, '');
    if (qrSvg) $('#lQr', root).innerHTML = qrSvg;
  }

  function setSummary(html) { $('#lSum', root).innerHTML = html; }

  function render(list, cfg) {
    players = list;
    const on = players.filter(p => p.online !== false);
    const cnt = $('#lCount', root);
    if (cnt.textContent !== String(on.length)) {
      cnt.textContent = on.length;
      cnt.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    }
    $('#lStart', root).disabled = !on.length;
    const team = cfg?.mode === 'team';
    const R = $('#lRoster', root);
    R.classList.toggle('team', team);
    const fresh = new Set(on.filter(p => !seen.has(p.pid)).map(p => p.pid));
    on.forEach(p => seen.add(p.pid));
    if (fresh.size && !firstRender) ctx.sfx('pop');
    firstRender = false;
    const chip = p => `<div class="pchip ${p.online === false ? 'off' : ''} ${fresh.has(p.pid) ? 'new' : ''}" data-pid="${esc(p.pid)}" draggable="true">${avatarHtml(p, 40)}<span>${esc(p.name)}</span></div>`;
    if (!team) {
      R.innerHTML = `<div class="ro-h">입장한 친구들 <small>이름을 누르면 내보낼 수 있어요</small></div>
        <div class="ro-list">${on.length ? on.map(chip).join('') : '<div class="ro-empty">아직 아무도 없어요…<br>QR을 찍어 들어와요! 🙌</div>'}</div>`;
    } else {
      const n = cfg.teamCount || 2;
      const cols = [];
      for (let t = 0; t < n; t++) cols.push({ t, ps: on.filter(p => p.team === t) });
      const none = on.filter(p => p.team == null || p.team >= n);
      R.style.setProperty('--cols', n);
      R.innerHTML = `<div class="ro-h">팀 정하기 <small>${cfg.teamPick === 'choose' ? '폰에서 팀을 골라요 · ' : ''}끌어서 옮기거나 눌러서 바꿔요</small>
          <button class="btn xs sky" data-l="shuffle">🔀 팀 섞기</button></div>
        <div class="teams-cols">${cols.map(c => `
          <div class="tcol" data-team="${c.t}" style="--tc:${ctx.teamColors[c.t]}">
            <div class="tcol-h"><b>${esc(ctx.teamNames[c.t])}</b><span>${c.ps.length}명</span></div>
            <div class="tcol-list">${c.ps.map(chip).join('')}</div>
          </div>`).join('')}</div>
        ${none.length ? `<div class="tnone" data-team="-1"><b>아직 팀 없음</b>${none.map(chip).join('')}</div>` : ''}`;
    }
  }

  async function playerMenu(pid) {
    const p = players.find(x => x.pid === pid);
    if (!p) return;
    const cfg = ctx.state.config;
    const team = cfg?.mode === 'team';
    const buttons = [];
    if (team) for (let t = 0; t < (cfg.teamCount || 2); t++) if (t !== p.team) buttons.push({ label: `${ctx.teamNames[t]}으로`, value: 'team' + t, style: `background:${ctx.teamColors[t]};color:#fff` });
    buttons.push({ label: '내보내기', value: 'kick', cls: 'danger' }, { label: '취소', value: null, cls: 'ghost' });
    const v = await modal({ title: `${avatarHtml(p, 56)} ${esc(p.name)}`, body: team ? '어느 팀으로 옮길까요?' : '이 친구를 내보낼까요?', buttons });
    if (v === 'kick') {
      const ok = await modal({ title: `${esc(p.name)} 내보내기`, body: '정말 내보낼까요? 다시 들어올 수는 있어요.', buttons: [{ label: '내보내기', value: true, cls: 'danger' }, { label: '취소', value: false, cls: 'ghost' }] });
      if (ok) ctx.send({ t: 'kick', pid });
    } else if (v && v.startsWith('team')) ctx.send({ t: 'setTeam', pid, team: +v.slice(4) });
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-l],[data-pid]');
    if (!b) return;
    if (b.dataset.pid) return playerMenu(b.dataset.pid);
    const a = b.dataset.l;
    if (a === 'start') ctx.start();
    else if (a === 'setup') ctx.goSetup();
    else if (a === 'shuffle') { ctx.send({ t: 'shuffleTeams' }); ctx.sfx('whoosh'); }
  });
  root.addEventListener('dragstart', e => {
    const c = e.target.closest('[data-pid]');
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

  return { setRoom, render, setSummary };
}
