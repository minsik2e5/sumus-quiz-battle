// SUMUS ISLAND — PART 5~10 학생 폰 공용 틀 (PK)
// 입장 화면(방 번호·이름·내 말랑 캐릭터) → 자동 재입장·다른 게임으로 이동(goto)·내보내기, 위 막대(내 이름·연결·소리),
// 3·2·1 카운트다운, 큰 글씨 효과, 진동, 효과음, 결과 카드(내 순위), 오늘의 리그 알림(/league-phone.js).
// 게임 화면은 PK.init({...}) 한 번 부르고 #stage 안을 채우면 됨.
window.PK = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COLORS = ['#ff4d6d', '#3d7bff', '#22c55e', '#ffb020', '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#64748b', '#0ea5e9'];
  const LS = 'sumus-island-player', LS_MUTE = 'sumus-island-mute';
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const PK = { esc, me: null, phase: { phase: 'none' }, roster: new Map(), joined: false };

  const CSS = `
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  html,body{margin:0;height:100%;height:100dvh;overflow:hidden;overscroll-behavior:none;touch-action:manipulation}
  body{font-family:var(--font)}
  input{-webkit-user-select:text;user-select:text}
  button{font:inherit;border:0;cursor:pointer}
  .hidden{display:none!important}
  #join{position:fixed;inset:0;overflow:auto;display:grid;place-items:center;padding:calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom));background:var(--bg-join);z-index:50}
  .jbox{width:100%;max-width:380px;padding:22px 20px;border-width:5px}
  .jbox h1{margin:0;font-size:13px;font-weight:800;color:var(--muted)}
  .jbox h2{margin:2px 0 14px;font-size:22px;font-weight:900;color:var(--navy)}
  .jbox label{display:block;font-size:13px;font-weight:800;color:var(--muted);margin:12px 0 6px}
  .jbox input{width:100%;border:2px solid var(--line);border-radius:14px;padding:13px 14px;font-size:20px;font-weight:800;outline:none;font-family:inherit}
  .jbox input:focus{border-color:var(--gold)}
  #pinIn{letter-spacing:6px;text-align:center;font-size:28px}
  .jgo{margin-top:18px;width:100%;padding:16px;border-radius:16px;background:var(--navy);color:#fff;font-weight:900;font-size:19px}
  .jgo:disabled{opacity:.6}
  .jerr{color:var(--red);font-weight:700;font-size:14px;min-height:20px;margin-top:10px;text-align:center}
  .conn{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12.5px;font-weight:700;color:var(--muted)}
  .conn i{width:8px;height:8px;border-radius:50%;background:var(--yellow)}.conn.ok i{background:var(--green)}.conn.bad i{background:var(--red)}
  #game{position:fixed;inset:0;display:flex;flex-direction:column;background:var(--bg-phone);color:#fff;padding-top:env(safe-area-inset-top)}
  .top{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--navy);border-bottom:3px solid var(--gold);z-index:3}
  .me{display:flex;align-items:center;gap:7px;min-width:0;background:rgba(255,255,255,.1);border-radius:999px;padding:3px 12px 3px 3px;font-weight:900;font-size:15px}
  .me canvas{flex:0 0 auto;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.85)}
  .me span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .me b{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--yellow)}
  .me b.ok{background:var(--green)}.me b.bad{background:var(--red)}
  #pkChip{margin-left:auto;flex:0 1 auto;min-width:0;font-weight:900;font-size:12.5px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #pkChip:empty{display:none}
  #pkMute{flex:0 0 auto;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-size:17px;display:grid;place-items:center}
  #pkChip:empty+#pkMute{margin-left:auto}
  #stage{position:relative;flex:1 1 0;min-height:0;overflow:hidden}
  .pk-layer{position:absolute;left:0;right:0;text-align:center;pointer-events:none;z-index:20}
  #pkCount{top:40%;font-weight:900;font-size:min(30vw,140px);line-height:1;color:#fff;text-shadow:0 6px 0 rgba(0,0,0,.3),0 0 30px rgba(63,208,255,.7)}
  #pkCount.tick{animation:pkC .9s ease-out}
  #pkCount.go{color:#ffe15a;font-size:min(18vw,84px)}
  @keyframes pkC{0%{transform:scale(1.6);opacity:0}15%{transform:scale(1);opacity:1}100%{transform:scale(.9);opacity:.85}}
  #pkFx{top:34%;font-weight:900;font-size:min(14vw,64px);line-height:1.05;opacity:0;font-style:italic;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35)}
  #pkFx small{display:block;font-size:.38em;font-style:normal;margin-top:6px}
  #pkFx.pop{animation:pkF 1.1s cubic-bezier(.2,1.4,.4,1) forwards}
  #pkFx.gold{color:#ffd84d;text-shadow:0 5px 0 #b9770a,0 0 26px rgba(255,216,77,.9)}
  #pkFx.green{color:#5cf09a;text-shadow:0 4px 0 #0d7a40}
  #pkFx.red{color:#ff5d73;text-shadow:0 4px 0 #8c1426}
  #pkFx.blue{color:#9cc8ff;text-shadow:0 4px 0 #1c48b8}
  @keyframes pkF{0%{opacity:0;transform:scale(.4) rotate(-6deg)}18%{opacity:1;transform:scale(1.12) rotate(2deg)}32%{transform:scale(1)}75%{opacity:1}100%{opacity:0;transform:translateY(-18px) scale(.96)}}
  #pkFlash{position:absolute;inset:0;pointer-events:none;opacity:0;z-index:19}
  #pkFlash.on{animation:pkFl .6s ease-out}
  @keyframes pkFl{0%{opacity:1}100%{opacity:0}}
  #pkNet{top:50%;transform:translateY(-50%)}
  #pkNet span{display:inline-block;background:rgba(196,42,67,.92);border-radius:14px;padding:10px 16px;font-weight:900;font-size:16px}
  #pkEnd{position:absolute;inset:0;z-index:25;display:grid;place-items:center;padding:16px;background:rgba(4,14,30,.72)}
  #pkEnd .card{width:min(400px,100%);max-height:100%;overflow:auto;padding:18px;text-align:center;color:var(--navy);border-width:5px;animation:pkIn .5s cubic-bezier(.2,1.5,.4,1)}
  #pkEnd .k{font-weight:900;letter-spacing:2px;color:#c27c3a;font-size:13px}
  #pkEnd .big{font-weight:900;font-size:60px;line-height:1;margin:6px 0}
  #pkEnd .sub{font-weight:800;color:#516b88;font-size:15px}
  #pkEnd .line{margin-top:10px;font-weight:900;font-size:18px}
  #pkEnd .top3{margin-top:10px;text-align:left;font-weight:800;font-size:14px}
  #pkEnd .top3 div{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:10px}
  #pkEnd .top3 div.mine{background:#fff4cf}
  #pkEnd .top3 i{width:14px;height:14px;border-radius:50%;flex:0 0 auto}
  #pkEnd .top3 em{margin-left:auto;font-style:normal;color:var(--muted);white-space:nowrap}
  #pkEnd .note{margin-top:12px;font-size:13px;font-weight:800;color:var(--muted)}
  @keyframes pkIn{from{transform:scale(.4);opacity:0}}`;

  function build(o) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (!document.querySelector('link[href="/clay/candy-phone.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/clay/candy-phone.css'; document.head.appendChild(l); } // 새 게임이 빼먹어도 폰 공용 모양이 입혀지게
    if (!window.REVEAL) { const s = document.createElement('script'); s.src = '/reveal-wait.js'; document.head.appendChild(s); } // 선생님 화면에서 1등이 나올 때까지 결과를 가림
    document.body.classList.add('th-body', 'th-phone');
    // 게임별 배경 그림 (PC 에서 미리 구운 3D 점토 섬 한 장 — 폰은 그림만 받음)
    if (o.bg !== false) document.documentElement.style.setProperty('--ph-img', `url(/img/phone/${o.bg || o.kind}.webp)`);
    document.body.insertAdjacentHTML('afterbegin', `
    <section id="join"><div class="jbox th-card">
      <h1>SUMUS ISLAND · PART ${o.no}</h1><h2>${esc(o.title)} ${o.emoji || ''}</h2>
      <label for="pinIn">방 번호</label><input id="pinIn" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0000">
      <label for="nameIn">이름</label><input id="nameIn" maxlength="8" autocomplete="off" placeholder="최대 8글자">
      <label>캐릭터 색</label><div class="sw" id="sw"></div>
      <button class="jgo" id="joinBtn">입장하기</button><div class="jerr" id="jerr"></div>
      <div class="conn" id="conn"><i></i><span>서버 연결 중…</span></div></div></section>
    <section id="game" class="hidden">
      <header class="top"><div class="me"><canvas id="meAv" width="60" height="60"></canvas><span id="meName"></span><b id="netDot" class="ok"></b></div><div id="pkChip"></div><button id="pkMute" aria-label="소리">🔊</button></header>
      <div id="stage">
        <div class="pk-layer" id="pkCount"></div><div class="pk-layer" id="pkFx"></div><div id="pkFlash"></div>
        <div class="pk-layer hidden" id="pkNet"><span>연결 끊김 — 다시 연결 중…</span></div>
        <div id="pkEnd" class="hidden"></div>
      </div>
    </section>`);
  }

  /* ── 소리 ── */
  let AC = null, master = null;
  PK.muted = false; try { PK.muted = localStorage.getItem(LS_MUTE) === '1'; } catch (e) {}
  function unlockAudio() { try { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.8; master.connect(AC.destination); } if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
  addEventListener('pointerdown', unlockAudio, { capture: true });
  function tone(f, d, type = 'triangle', v = 0.16, when = 0, slide) {
    if (!AC || PK.muted || AC.state !== 'running') return;
    try { const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + when; o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t0 + d); o.connect(g).connect(master); o.start(t0); o.stop(t0 + d + 0.02); } catch (e) {}
  }
  function sfx(k) {
    if (PK.opts && PK.opts.sfx && PK.opts.sfx[k]) return PK.opts.sfx[k]();
    if (k === 'tap') tone(660, 0.06, 'square', 0.06);
    if (k === 'good') { tone(880, 0.1, 'triangle', 0.12); tone(1320, 0.14, 'sine', 0.08, 0.05); }
    if (k === 'great') { tone(1046, 0.12, 'triangle', 0.13); tone(1568, 0.2, 'sine', 0.1, 0.06); }
    if (k === 'bad') tone(180, 0.22, 'sawtooth', 0.08, 0, 120);
    if (k === 'tick') tone(880, 0.1, 'square', 0.06);
    if (k === 'go') tone(1320, 0.3, 'square', 0.07);
    if (k === 'out') { tone(330, 0.22, 'triangle', 0.1, 0, 230); tone(250, 0.32, 'triangle', 0.08, 0.16, 170); }
    if (k === 'win') [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.13, i * 0.1));
  }
  const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  /* ── 효과 ── */
  let fxT = 0;
  function fx(text, cls, sub) {
    const el = $('#pkFx'); clearTimeout(fxT);
    el.className = 'pk-layer ' + (cls || ''); el.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); void el.offsetWidth; el.classList.add('pop');
  }
  function flash(color) { const el = $('#pkFlash'); el.style.background = `radial-gradient(ellipse at center,${color || 'rgba(255,40,70,.15)'},rgba(0,0,0,0) 75%)`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  const chip = (t) => { $('#pkChip').textContent = t || ''; };

  function endCard(result) {
    const rk = (result && result.ranking) || [], id = PK.me && PK.me.id, i = rk.findIndex(e => e.id === id), e = rk[i];
    const head = PK.opts.endHead ? PK.opts.endHead(result, e, i) : null;
    const line = e && PK.opts.endLine ? PK.opts.endLine(e, result, i) : '';
    $('#pkEnd').innerHTML = `<div class="card th-card"><div class="k">PART ${PK.opts.no} · ${esc(PK.opts.title)} 결과</div>
      <div class="big">${head ? head.big : e ? (i + 1) + '등' : '관전'}</div><div class="sub">${head ? esc(head.sub) : `${rk.length}명 중`}</div>
      ${line ? `<div class="line">${line}</div>` : ''}
      <div class="top3">${rk.slice(0, 3).map((x, k) => `<div class="${x.id === id ? 'mine' : ''}"><span>${['🥇', '🥈', '🥉'][k]}</span><i style="background:${esc(x.color)}"></i>${esc(x.name)}<em>${PK.opts.endStat ? esc(PK.opts.endStat(x, result)) : ''}</em></div>`).join('')}</div>
      <div class="note">선생님 화면을 봐 주세요 · 다음 게임을 기다려요</div></div>`;
    $('#pkEnd').classList.remove('hidden');
  }

  // 위 막대의 내 캐릭터 얼굴
  function paintMe() {
    const c = $('#meAv'), x = c.getContext('2d'); x.clearRect(0, 0, 60, 60);
    AV.draw(x, PK.av, 30, 66, 64, { pose: 'idle' });
  }

  function init(o) {
    PK.opts = o;
    build(o);
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { saved = {}; }
    const qs = new URLSearchParams(location.search), urlPin = qs.get('pin');
    $('#pinIn').value = urlPin || ''; $('#nameIn').value = saved.name || '';
    const myAv = PK.av = AV.mine(); let color = AV.colorOf(myAv); AV.mount($('#sw')); AV.warm(myAv, o.warm || ['idle', 'happy', 'sad'], true);
    const socket = window.socket = PK.socket = io();
    const clock = PK.clock = IQ.makeClock(socket);
    let logN = 0, retries = 0;
    const report = (msg) => { try { if (++logN > 15) return; socket.emit('clientlog', { msg: o.kind + ' ' + String(msg).slice(0, 280), ua: navigator.userAgent.slice(0, 160), pin: $('#pinIn').value }); } catch (e) {} };
    PK.report = report;
    addEventListener('error', (e) => report('error: ' + e.message + ' @' + (e.lineno || '')));
    const on = (ev, fn) => socket.on(ev, (...a) => { try { fn(...a); } catch (e) { report(ev + ': ' + (e && e.stack || e)); } });
    const setConn = (c, t) => { $('#conn').className = 'conn ' + c; $('#conn span').textContent = t; $('#netDot').className = c; $('#pkNet').classList.toggle('hidden', c !== 'bad' || !PK.joined); };
    const tStart = Date.now();
    socket.on('connect', () => setConn('ok', '서버 연결됨'));
    socket.on('connect_error', () => setConn('bad', Date.now() - tStart < 70000 ? '서버 깨우는 중… (처음엔 최대 1분)' : '서버에 연결할 수 없습니다'));
    socket.on('disconnect', () => { setConn('bad', '연결 끊김 — 다시 연결 중…'); o.onDisconnect && o.onDisconnect(); });

    const keepMe = (pin, name) => lsSet(LS, JSON.stringify({ pin, name: name || saved.name, color, pid: saved.pin === pin ? saved.pid : null }));
    const showJoin = (msg) => { PK.joined = false; if (window.REVEAL) REVEAL.cancel(); $('#game').classList.add('hidden'); $('#join').classList.remove('hidden'); if (msg != null) $('#jerr').textContent = msg; };
    function join(auto) {
      const pin = $('#pinIn').value.trim(), name = $('#nameIn').value.trim();
      if (!auto) { if (!/^\d{4}$/.test(pin)) return ($('#jerr').textContent = '방 번호 4자리를 입력하세요.'); if (!name) return ($('#jerr').textContent = '이름을 입력하세요.'); }
      const pid = saved.pin === pin ? saved.pid : null;
      $('#joinBtn').disabled = true;
      if (!socket.connected && !auto) $('#jerr').textContent = '서버에 연결하는 중입니다. 잠시만 기다려 주세요…';
      const timer = setTimeout(() => { $('#joinBtn').disabled = false; if (!PK.joined) $('#jerr').textContent = '응답이 없습니다. 잠시 후 다시 눌러 주세요.'; }, 15000);
      socket.emit(o.kind + ':join', { pin, name, pid, color, av: myAv }, (r) => {
        clearTimeout(timer); $('#joinBtn').disabled = false; r = r || {};
        if (r.redirect) { keepMe(pin, name); location.href = /auto=1/.test(r.redirect) ? r.redirect : r.redirect + '&auto=1'; return; }
        if (!r.ok) {
          showJoin(r.error || '입장할 수 없습니다.');
          if (auto && saved.pid && saved.pin === pin && ++retries < 40) { $('#jerr').textContent = '선생님 화면을 기다리는 중… 자동으로 다시 들어가요'; setTimeout(() => { if (!PK.joined) join(true); }, 4000); }
          return;
        }
        retries = 0;
        const same = !!(PK.me && PK.me.id === r.pid);
        PK.me = r.me; PK.joined = true; $('#jerr').textContent = '';
        saved = { pin, name: PK.me.name, color: PK.me.color, pid: r.pid }; lsSet(LS, JSON.stringify(saved));
        $('#meName').textContent = PK.me.name; paintMe(); setTimeout(paintMe, 800); setTimeout(paintMe, 2500);
        $('#join').classList.add('hidden'); $('#game').classList.remove('hidden');
        PK.roster.set(PK.me.id, PK.me);
        setConn('ok', '서버 연결됨');
        try { o.onJoined && o.onJoined(PK.me, same); } catch (e) { report('onJoined ' + (e && e.stack || e)); }
      });
    }
    $('#joinBtn').onclick = () => { unlockAudio(); join(false); };
    /* 키보드가 올라와도 입장 버튼이 보이게 */ (() => { const nI = document.getElementById('nameIn'), jB = document.getElementById('joinBtn'); if (!nI || !jB) return; const show = () => { if (document.activeElement === nI) jB.scrollIntoView({ block: 'nearest' }); }; nI.setAttribute('enterkeyhint', 'go'); nI.addEventListener('focus', () => setTimeout(show, 350)); if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(show, 60)); })();
    $('#nameIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { unlockAudio(); join(false); } });
    $('#pinIn').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); });
    if (urlPin && !saved.name) setTimeout(() => $('#nameIn').focus(), 50);
    const autoIn = qs.has('auto');
    socket.on('connect', () => { if (PK.joined || (saved.pid && saved.pin && saved.pin === $('#pinIn').value) || (autoIn && saved.name && saved.pin === urlPin) || (autoIn && saved.name && urlPin && !saved.pin)) join(true); });
    on('goto', (u) => { if (typeof u === 'string') location.href = u; });
    on(o.kind + ':kicked', () => { PK.me = null; saved.pid = null; lsSet(LS, JSON.stringify({ name: saved.name, color })); showJoin('선생님이 방에서 내보냈습니다.'); });
    on(o.kind + ':phase', (p) => {
      if (!p) return;
      const prev = PK.phase.phase; PK.phase = p;
      if (p.phase === 'ready' && prev !== 'ready') countdown(p.readyRemain || 0);
      if (p.phase !== 'ready') { clearInterval(cdT); $('#pkCount').textContent = ''; }
      if (p.phase === 'end' && p.result) { if (prev !== 'end' && prev !== 'none') { sfx('win'); buzz([60, 40, 120]); } }
      const end = () => { const r = PK.phase.phase === 'end' && PK.phase.result; if (r && !(window.REVEAL && REVEAL.on)) endCard(r); else $('#pkEnd').classList.add('hidden'); };
      if (window.REVEAL) REVEAL.phase(p.phase, prev, ((p.result || {}).ranking || []).length, 900, end); // 900 = host-kit.js 가 시상식 전에 쉬는 시간
      end();
      try { o.onPhase && o.onPhase(p, prev); } catch (e) { report('onPhase ' + (e && e.stack || e)); }
    });
    on(o.kind + ':roster', (l) => {
      PK.roster = new Map(l.map(p => [p.id, p]));
      if (PK.me && PK.roster.get(PK.me.id)) Object.assign(PK.me, PK.roster.get(PK.me.id));
      if (PK.phase.phase === 'lobby' || PK.phase.phase === 'end') l.forEach(p => AV.warm(AV.of(p)));
      o.onRoster && o.onRoster(l);
    });
    for (const [ev, fn] of Object.entries(o.on || {})) on(o.kind + ':' + ev, fn);
    $('#pkMute').onclick = () => { PK.muted = !PK.muted; lsSet(LS_MUTE, PK.muted ? '1' : '0'); $('#pkMute').textContent = PK.muted ? '🔇' : '🔊'; unlockAudio(); };
    $('#pkMute').textContent = PK.muted ? '🔇' : '🔊';
    // 오늘의 리그 알림
    const lg = document.createElement('script'); lg.src = '/league-phone.js'; document.body.appendChild(lg);
  }
  let cdT = 0;
  function countdown(ms) {
    if (PK.opts.countdown === false) return;
    const at = performance.now() + ms; let last = null; clearInterval(cdT);
    cdT = setInterval(() => {
      const left = (at - performance.now()) / 1000, n = Math.ceil(left), el = $('#pkCount');
      if (left <= 0) { clearInterval(cdT); el.className = 'pk-layer go'; el.textContent = PK.opts.goText || '시작!'; void el.offsetWidth; el.classList.add('tick'); sfx('go'); buzz(80); setTimeout(() => { if (el.textContent === (PK.opts.goText || '시작!')) el.textContent = ''; }, 900); return; }
      if (n <= 3 && n !== last) { last = n; el.className = 'pk-layer'; el.textContent = n; void el.offsetWidth; el.classList.add('tick'); sfx('tick'); }
    }, 50);
  }
  const act = (k, data) => PK.socket.emit(PK.opts.kind + ':a', Object.assign({ k }, data || {}));
  const myInfo = () => (PK.me && PK.roster.get(PK.me.id)) || PK.me;
  return Object.assign(PK, { init, act, fx, flash, chip, sfx, tone, buzz, myInfo, unlockAudio, COLORS, get AC() { return AC; } });
})();
