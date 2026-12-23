// 수업 방(홈에서 연 방) 선생님 화면 공용: 게임 전환 막대
// 지금 게임 표시 + 「게임 바꾸기 ▾」 → 게임 10개 판에서 골라 넘어감 (학생 화면도 함께 넘어감)
// 각 게임 선생님 화면 끝에서 불러옴 — 각 페이지의 socket, phase 를 그대로 사용. 게임 목록은 /games.js
(() => {
  const SESS = 'sumus-sess';
  let sess = null; try { sess = JSON.parse(sessionStorage.getItem(SESS) || 'null'); } catch (e) {}
  if (!sess) return;
  // 방에 문제가 없으면(홈에서 못 보냈거나 서버가 방을 새로 만든 경우) 이 화면의 문제 목록으로 채움 (첫 phase 를 놓치지 않게 바로 등록)
  if (location.pathname.replace(/\/+$/, '') === '/host') {
    const KQ = 'sumus-island-quiz:v1:host';
    let checked = false;
    socket.on('phase', (p) => {
      let c = null; try { c = JSON.parse(sessionStorage.getItem(KQ) || 'null'); } catch (e) {}
      if (checked || !(c && c.pin === sess.pin)) return;
      checked = true;
      if (p.phase === 'lobby' && !p.total && typeof validQuestions === 'function') { const qs = validQuestions(); if (qs.length) socket.emit('host:config', { questions: qs }); }
    });
  }
  if (!window.SUMUS_GAMES) { const s = document.createElement('script'); s.src = '/games.js'; s.onload = init; document.body.appendChild(s); } else init();

  function init() {
    const GAMES = window.SUMUS_GAMES, curG = GAMES.cur(), cur = curG.id;
    const mine = () => { try { return JSON.parse(sessionStorage.getItem(curG.key) || 'null'); } catch (e) { return null; } };
    const inSession = () => { const c = mine(); return !!(c && c.pin === sess.pin); };

    const css = document.createElement('style');
    css.textContent = `
    #gameSwitch{display:flex;gap:3px;padding:4px;border-radius:14px;background:rgba(11,42,74,.82);box-shadow:0 2px 10px rgba(0,0,0,.25);align-items:center;position:relative;font-family:Pretendard,'Malgun Gothic',sans-serif}
    #gameSwitch > button{border:0;cursor:pointer;font:inherit;font-weight:800;font-size:13px;line-height:1;padding:9px 12px;border-radius:10px;background:transparent;color:#cfe0f5;white-space:nowrap;display:flex;gap:6px;align-items:center}
    #gameSwitch > button b{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 3px;border-radius:9px;background:rgba(255,255,255,.18);font-size:11px}
    #gameSwitch > button:hover{background:rgba(255,255,255,.14);color:#fff}
    #gameSwitch > button.on{background:#f2c14e;color:#2b1d00;cursor:default}
    #gameSwitch > button.on b{background:rgba(0,0,0,.15)}
    html body #gameSwitch > button.more.open{background:var(--c-soft,rgba(255,255,255,.2));color:var(--c-ink,#fff)}
    #gameSwitch button:disabled{opacity:.6;cursor:wait}
    #gsPanel{position:absolute;right:0;top:calc(100% + 10px);z-index:200;display:none;grid-template-columns:repeat(2,minmax(190px,1fr));gap:8px;padding:14px;border-radius:24px;background:#fff;box-shadow:0 6px 0 var(--c-lip,#dde5ee),0 24px 50px -14px rgba(20,20,50,.55)}
    #gsPanel.on{display:grid}
    html body #gameSwitch #gsPanel .h{grid-column:1/-1;color:var(--c-ink,#0b2a4a);font-family:var(--f-disp,inherit);font-weight:900;font-size:16px;padding:2px 4px 4px;display:flex;justify-content:space-between;align-items:baseline;gap:12px}
    #gsPanel .h small{color:var(--c-sub,#6b7c93);font-family:Pretendard,sans-serif;font-weight:700;font-size:12px}
    html body #gameSwitch #gsPanel button{border:0;cursor:pointer;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--c-soft,#eef2f7);color:var(--c-ink,#0b2a4a);font-size:17px;text-align:left;box-shadow:0 3px 0 var(--c-lip,#dde5ee)}
    html body #gameSwitch #gsPanel button:hover{filter:brightness(.97)}
    html body #gameSwitch #gsPanel button.on{background:var(--c-pink,#f2c14e);color:#fff;cursor:default;box-shadow:0 3px 0 var(--c-pink-d,#d9a21b)}
    #gsPanel button i{font-style:normal;font-size:22px;width:28px;text-align:center}
    html body #gameSwitch #gsPanel button b{font-size:12px;opacity:.75;min-width:22px;background:none;color:inherit}
    @media (max-width:760px){#gameSwitch > button span{display:none}}`;
    document.head.appendChild(css);

    const bar = document.createElement('div'); bar.id = 'gameSwitch'; bar.title = '게임 바꾸기 — 학생 화면도 함께 넘어갑니다';
    bar.innerHTML = `<button class="on" data-g="${cur}"><b>${curG.no}</b><span>${curG.label}</span></button><button class="more" title="다른 게임으로 바꾸기"><span>게임 바꾸기</span> ▾</button>
      <div id="gsPanel"><div class="h">게임 바꾸기 <small>학생 화면도 함께 넘어가요 · 이름·캐릭터 그대로</small></div>
      ${GAMES.map(g => `<button data-g="${g.id}" class="${g.id === cur ? 'on' : ''}"><b>${g.no}</b><i>${g.emoji}</i>${g.label}</button>`).join('')}</div>`;
    let mount = document.querySelector('.hud-tr') || document.getElementById('hudR');
    if (!mount) { mount = document.createElement('div'); mount.style.cssText = 'position:fixed;right:18px;top:18px;z-index:5;display:flex;gap:8px'; document.body.appendChild(mount); }
    mount.prepend(bar);
    const panel = bar.querySelector('#gsPanel'), more = bar.querySelector('.more');
    const paint = () => { bar.style.display = inSession() ? '' : 'none'; };
    paint(); setInterval(paint, 1000);
    const close = () => { panel.classList.remove('on'); more.classList.remove('open'); };
    document.addEventListener('pointerdown', (e) => { if (!bar.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

    bar.onmousedown = (e) => e.preventDefault(); // 포커스가 남아 Space(진행)로 다시 눌리지 않게
    bar.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b === more) { panel.classList.toggle('on'); more.classList.toggle('open', panel.classList.contains('on')); return; }
      if (b.classList.contains('on') || !inSession()) return;
      const to = GAMES.byId(b.dataset.g); if (!to) return;
      close();
      const busy = curG.busy.includes(typeof phase !== 'undefined' && phase ? phase.phase : '');
      if (!confirm((busy ? `진행 중인 ${curG.label}을(를) 끝내고 ` : '') + `학생 화면을 ${to.no}. ${to.label}(으)로 넘길까요?`)) return;
      bar.querySelectorAll('button').forEach(x => x.disabled = true);
      socket.emit('sess:switch', to.id, (r) => {
        bar.querySelectorAll('button').forEach(x => x.disabled = false);
        if (!r || !r.ok) return alert((r && r.error) || '넘기지 못했습니다. 다시 눌러 주세요.');
        for (const g of GAMES) if (r[g.id]) sessionStorage.setItem(g.key, JSON.stringify(r[g.id]));
        location.href = to.host;
      });
    };

    // 오늘의 리그 · SUMUS RECORD (선생님 화면 공용)
    const lg = document.createElement('script'); lg.src = '/league.js'; document.body.appendChild(lg);
  }
})();
