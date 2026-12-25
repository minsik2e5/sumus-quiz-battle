// SUMUS ISLAND — PART 5~10 선생님 화면 공용 틀 (HK)
// 방 열쇠로 다시 연결(resume) / 서버 재시작 후 같은 번호로 되찾기(create), QR·방 번호, 대기실 카드(명단·설정·봇·시작),
// 진행 중 버튼, 3·2·1 카운트다운, 큰 글씨 배너, 효과음(WebAudio 합성. 카운트다운·마지막 10초·입장 소리와 배경음악은 /bgm.js), 시상식(/ceremony.js), 전체 화면.
// 게임 화면은 HK.init({...}) 한 번 부르고, 캔버스 그림·게임 연출만 만들면 됨.
// 전역 socket / phase 를 만들어 둠 (/session-bar.js · /league.js 가 씀)
window.HK = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const jparse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const HK = { esc, jparse, roster: new Map(), phase: { phase: 'none' }, cfg: {}, muted: lsGet('sumus-island-mute') === '1' };

  const CSS = `
  html,body{margin:0;height:100%;overflow:hidden}
  body{font-family:var(--font)}
  button{font:inherit;cursor:pointer;border:0}
  .hidden{display:none!important}.invis{visibility:hidden}
  #cv{position:fixed;inset:0;width:100%;height:100%;display:block}
  #hudL{position:fixed;left:20px;top:18px;display:flex;gap:8px;z-index:5;flex-wrap:wrap;max-width:44vw;align-items:center}
  #hudR{position:fixed;right:18px;top:18px;display:flex;gap:8px;z-index:6;align-items:flex-start}
  .ibtn{width:42px;height:42px;border-radius:12px;background:rgba(6,22,46,.75);color:#fff;font-size:17px;display:grid;place-items:center}
  #ctrl{position:fixed;left:20px;bottom:18px;display:flex;gap:8px;z-index:6}
  #conn{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:9;background:rgba(226,54,79,.92);color:#fff;font-weight:800;padding:8px 18px;border-radius:999px}
  #hkBig{position:fixed;left:50%;top:44%;transform:translate(-50%,-50%);z-index:30;font-size:clamp(70px,11vw,210px);pointer-events:none;white-space:nowrap;text-align:center;line-height:1.05}
  #hkBig small{display:block;font-size:.3em;letter-spacing:0;margin-top:.2em}
  #hkBig.mid{font-size:clamp(50px,7vw,130px)}
  #hkBig.pop{animation:hkPop .5s cubic-bezier(.2,1.6,.4,1)}
  @keyframes hkPop{from{transform:translate(-50%,-50%) scale(.3);opacity:0}}
  /* 대기실 */
  #lobby{position:fixed;left:2vw;top:11vh;bottom:4vh;width:min(29vw,480px);z-index:7;padding:2vh 1.5vw;display:flex;flex-direction:column;gap:1vh;color:var(--navy)}
  #lobby .t{font-weight:900;font-size:clamp(17px,1.5vw,28px);display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  #lobby .t small{font-size:.55em;color:var(--muted);font-weight:800}
  #lobby .join{display:flex;gap:1vw;align-items:center}
  #lobby .qr{width:clamp(100px,8.6vw,172px);height:clamp(100px,8.6vw,172px);border-radius:12px;border:1px solid var(--line);image-rendering:pixelated;flex:none;background:#f4f7fb}
  #lobby .join>div{min-width:0}
  #lobby .lbl{font-size:clamp(11px,.9vw,15px);color:var(--muted);font-weight:700}
  #lobby .pin{font-weight:900;font-size:clamp(38px,3.7vw,74px);letter-spacing:3px;line-height:1}
  #lobby .url{font-weight:800;font-size:clamp(11px,.85vw,15px);color:var(--navy2);word-break:break-all;margin-top:.5vh}
  #lobby .meta{font-size:clamp(12px,1vw,17px);font-weight:800;display:flex;justify-content:space-between;gap:8px}
  #plist{flex:1;min-height:40px;overflow:auto;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;border-top:1px solid var(--line);padding-top:1vh}
  .pc{display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:5px 10px 5px 6px;font-weight:700;font-size:clamp(11px,.9vw,15px);background:#fff;cursor:pointer}
  .pc:hover{border-color:var(--red);color:var(--red)}
  .pc i{width:13px;height:13px;border-radius:50%}
  .pc.off{opacity:.45}
  .sets{display:flex;flex-direction:column;gap:.7vh;border-top:1px solid var(--line);padding-top:1vh}
  .sets .f{display:flex;align-items:center;gap:8px}
  .sets .f>span{font-size:clamp(11px,.85vw,14px);font-weight:800;color:var(--muted);width:4.6em;flex:none}
  .seg{display:flex;gap:5px;flex:1;flex-wrap:wrap}
  .seg button{flex:1;padding:clamp(5px,.8vh,10px) 4px;border-radius:10px;background:var(--soft);font-weight:800;color:var(--navy);font-size:clamp(12px,.9vw,15px);white-space:nowrap}
  .seg button.on{background:var(--navy);color:#fff}
  .how{font-size:clamp(11px,.82vw,14px);color:#38506d;line-height:1.5;background:#f5f8fc;border-radius:12px;padding:.8vh .8vw;font-weight:600}
  .how b{color:var(--navy)}
  #lobby .row{display:flex;gap:8px}
  #lobby .row .th-start{flex:1}
  #lobby .small{font-size:12px;color:var(--muted);display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  #lobby .small button{background:none;color:var(--navy2);font-weight:700;font-size:12px;padding:0;text-decoration:underline}
  #lobby .err{color:var(--red);font-weight:800;font-size:13px;min-height:0}
  @media (max-height:640px){#lobby{top:9vh;bottom:2vh;gap:.6vh}#lobby .how{display:none}#lobby .qr{width:84px;height:84px}#lobby .pin{font-size:40px}}`;

  function build(o) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    document.body.classList.add('th-body', 'th-host');
    const html = `
    <div id="hudL"><div class="th-chip chip">방 <b id="hPin">----</b></div><div class="th-chip chip" id="hTitle">${o.emoji || ''} PART ${o.no} · ${esc(o.title)}</div></div>
    <div id="hudR"><button class="ibtn" id="muteBtn" title="소리">🔊</button><button class="ibtn" id="fsBtn" title="전체 화면">⛶</button></div>
    <div id="ctrl" class="hidden"><button class="th-btn btn ghost" id="stopBtn">그만하고 결과 보기</button><button class="th-btn btn ghost" id="resetBtn">대기실로</button></div>
    <div id="hkBig" class="th-banner hidden"></div>
    <div id="conn" class="hidden">서버와 다시 연결하는 중…</div>
    <section id="lobby" class="th-card hidden">
      <div class="t">휴대폰으로 들어오세요 <small>PART ${o.no} ${esc(o.title)}</small></div>
      <div class="join"><img class="qr" id="qr" alt="QR"><div><div class="lbl">방 번호</div><div class="pin" id="lPin">----</div><div class="url" id="lUrl"></div></div></div>
      <div class="meta"><span id="lCnt">0명 입장</span><span style="color:var(--muted)" id="lSet"></span></div>
      <div id="plist"></div>
      <div class="sets" id="sets"></div>
      ${o.how ? `<div class="how">${o.how}</div>` : ''}
      <div class="small">테스트: <button id="bot10">봇 10명 추가</button><button id="botClr">봇 지우기</button><span id="lExtra"></span></div>
      <div class="err" id="lErr"></div>
      <div class="row"><button class="th-start start" id="startBtn">${esc(o.startLabel || '시작!')} <span style="font-size:.6em;opacity:.6">Space</span></button></div>
    </section>`;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  /* ── 설정 ── */
  function buildSets(o) {
    $('#sets').innerHTML = (o.settings || []).map(s => `<div class="f" data-k="${s.k}"><span>${esc(s.label)}</span><div class="seg">${s.opts.map(([v, t]) => `<button data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div></div>`).join('');
    $('#sets').onclick = (e) => {
      const b = e.target.closest('button'), f = e.target.closest('.f'); if (!b || !f) return;
      const s = o.settings.find(x => x.k === f.dataset.k); const v = s.opts.find(x => String(x[0]) === b.dataset.v)[0];
      HK.cfg[s.k] = v; lsSet(o.cfgKey, JSON.stringify(HK.cfg)); paintSets(o);
      HK.socket.emit(o.kind + ':config', HK.cfg);
    };
  }
  function paintSets(o) {
    const c = (HK.phase && HK.phase.cfg) || HK.cfg;
    for (const s of o.settings || []) {
      const f = document.querySelector(`#sets .f[data-k="${s.k}"]`); if (!f) continue;
      f.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(c[s.k])));
      f.classList.toggle('hidden', !!(s.show && !s.show(c)));
    }
    $('#lSet').textContent = o.summary ? o.summary(c) : '';
  }

  /* ── 소리 ── */
  let AC = null, master = null, noiseBuf = null;
  function unlockAudio() {
    try {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.85; master.connect(AC.destination);
        noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) {}
  }
  addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);
  const ok = () => AC && !HK.muted && AC.state === 'running';
  function tone(f, d, type = 'triangle', v = 0.18, when = 0, slide) {
    if (!ok()) return; const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function noise(d, ftype, f0, f1, v, when = 0, q = 1, attack = 0.005) {
    if (!ok()) return; const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(), t0 = AC.currentTime + when;
    s.buffer = noiseBuf; s.loop = true; fl.type = ftype; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + attack); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
    s.connect(fl).connect(g).connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.02);
  }
  function whistle(when, dur, v = 0.11) {
    if (!ok()) return; const o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain(), t0 = AC.currentTime + when;
    o.type = 'sine'; o.frequency.value = 2700; lfo.frequency.value = 36; lg.gain.value = 190; lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.02); g.gain.setValueAtTime(v, t0 + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); lfo.start(t0); o.stop(t0 + dur + 0.02); lfo.stop(t0 + dur + 0.02);
  }
  const lastSfx = {};
  function sfx(k, a) {
    try {
      if (!ok()) return;
      const pn = performance.now(); if (pn - (lastSfx[k] || 0) < 60) return; lastSfx[k] = pn;
      if (HK.opts.sfx && HK.opts.sfx[k]) return HK.opts.sfx[k](a);
      if (k === 'whistle') { whistle(0, 0.16); whistle(0.22, 0.55); }
      if (k === 'whistleEnd') { whistle(0, 0.3); whistle(0.38, 0.3); whistle(0.76, 0.85); }
      if (k === 'pop') tone(520, 0.1, 'sine', 0.13, 0, 980);
      if (k === 'out') { tone(330, 0.22, 'triangle', 0.1, 0, 230); tone(250, 0.32, 'triangle', 0.08, 0.16, 170); }
      if (k === 'ding') { tone(1046, 0.25, 'sine', 0.12); tone(1568, 0.35, 'sine', 0.08, 0.06); }
      if (k === 'buzz') { tone(140, 0.35, 'sawtooth', 0.09); tone(147, 0.35, 'sawtooth', 0.07); }
      if (k === 'cheer') { const v = Math.min(0.14, 0.05 + 0.02 * Math.log2(1 + (a || 1))); noise(1.3, 'bandpass', 1700, 1300, v, 0, 0.5, 0.25); noise(1.0, 'bandpass', 3200, 2600, v * 0.5, 0.05, 0.8, 0.2); }
      if (k === 'win') { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.26, 'triangle', 0.15, i * 0.12)); [1046, 1318, 1568].forEach(f => tone(f, 0.9, 'sine', 0.07, 0.86)); }
      if (k === 'drum') { tone(110, 0.18, 'sine', 0.35, 0, 50); noise(0.08, 'lowpass', 1800, 300, 0.2, 0, 0.7, 0.002); }
      if (k === 'level') { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.15, i * 0.08)); }
    } catch (e) {}
  }

  /* ── 배너 ── */
  let bigT = 0;
  function banner(html, o = {}) {
    const el = $('#hkBig'); clearTimeout(bigT);
    el.innerHTML = html; el.className = 'th-banner ' + (o.cls || ''); void el.offsetWidth; el.classList.add('pop');
    if (o.color) el.style.color = o.color; else el.style.color = '';
    if (o.ms !== 0) bigT = setTimeout(() => el.classList.add('hidden'), o.ms || 1600);
  }
  const hideBanner = () => { clearTimeout(bigT); $('#hkBig').classList.add('hidden'); };

  /* ── 명단 ── */
  function renderRoster() {
    const list = [...HK.roster.values()];
    $('#lCnt').textContent = `${list.filter(p => !p.bot).length}명 입장` + (list.some(p => p.bot) ? ` · 봇 ${list.filter(p => p.bot).length}` : '');
    if (HK.opts.playerList) return HK.opts.playerList($('#plist'), list);
    $('#plist').innerHTML = list.map(p => `<span class="pc ${p.connected ? '' : 'off'}" data-id="${esc(p.id)}" title="눌러서 내보내기"><i style="background:${esc(p.color)}"></i>${esc(p.name)}</span>`).join('')
      || '<span style="color:var(--muted);font-weight:700;font-size:14px">아직 아무도 없어요. QR 을 찍고 들어오세요!</span>';
  }
  function kick(id) { const p = HK.roster.get(id); if (p && confirm(`${p.name} 학생을 내보낼까요?`)) HK.socket.emit(HK.opts.kind + ':kick', id); }

  /* ── 시작 ── */
  function init(o) {
    HK.opts = o;
    build(o);
    HK.cfg = Object.assign({}, o.defaults || {}, jparse(lsGet(o.cfgKey)) || {});
    buildSets(o);
    const socket = window.socket = HK.socket = io();
    HK.clock = IQ.makeClock(socket);
    window.phase = HK.phase;
    const K = o.kind, HOST_KEY = 'sumus-' + K + ':host';
    let room = null;
    const joined = (r) => { room = r; setupJoin(r.pin); apply('none'); };
    socket.on('connect', () => {
      $('#conn').classList.add('hidden');
      const saved = jparse(sessionStorage.getItem(HOST_KEY)), sess = jparse(sessionStorage.getItem('sumus-sess'));
      const recreate = () => {
        if (!sess) return location.replace('/?need=1');
        socket.emit(K + ':create', Object.assign({ pin: sess.pin, sk: sess.key }, HK.cfg), (n) => {
          if (!n || !n.ok) return alert((n && n.error) || '방을 다시 열지 못했습니다.');
          sessionStorage.setItem(HOST_KEY, JSON.stringify(n)); joined(n);
          if (n.pin !== sess.pin) alert(`서버가 다시 시작되어 새 방을 열었습니다.\n새 방 번호: ${n.pin}\n학생들은 다시 입장해야 합니다.`);
        });
      };
      if (!saved) return recreate();
      socket.emit(K + ':resume', saved, (r) => { if (r && r.ok) joined(saved); else recreate(); });
    });
    socket.on('disconnect', () => $('#conn').classList.remove('hidden'));
    async function setupJoin(pin) {
      let origin = location.origin;
      if (/^(localhost|127\.)/.test(location.hostname)) { try { const i = await (await fetch('/api/info')).json(); if (i.ips[0]) origin = `http://${i.ips[0]}:${location.port || 80}`; } catch (e) {} }
      const url = `${origin}/play?pin=${pin}`;
      $('#qr').src = `/api/qr?text=${encodeURIComponent(url)}`; $('#lUrl').textContent = url.replace(/^https?:\/\//, '');
      $('#lPin').textContent = pin; $('#hPin').textContent = pin;
    }
    socket.on(K + ':phase', (p) => {
      const prev = HK.phase.phase; HK.phase = window.phase = p;
      if (p.cfg) { Object.assign(HK.cfg, p.cfg); }
      apply(prev);
    });
    socket.on(K + ':roster', (l) => { HK.roster = new Map(l.map(p => [p.id, p])); BGM.roster(l, HK.phase.phase === 'lobby'); renderRoster(); o.onRoster && o.onRoster(l); });
    for (const [ev, fn] of Object.entries(o.on || {})) socket.on(K + ':' + ev, (...a) => { try { fn(...a); } catch (e) { console.error(ev, e); } });

    function apply(prev) {
      const p = HK.phase.phase, P = HK.phase;
      BGM.phase(P, { beat: P.beatMs ? { ms: P.beatMs, at: performance.now() + P.beatStart - (HK.clock.ready ? HK.clock.now() : P.serverT) } : null });   // 배경음악 (/bgm.js)
      $('#lobby').classList.toggle('hidden', p !== 'lobby' || !room);
      $('#ctrl').classList.toggle('hidden', p === 'lobby' || p === 'end' || p === 'none');
      if (p === 'ready' && prev !== 'ready') countdown();
      if (p !== 'ready') clearInterval(cdT);
      if (p !== 'end' && window.CEREMONY) CEREMONY.hide();
      if (p === 'lobby') hideBanner();
      paintSets(o); renderRoster();
      try { o.onPhase && o.onPhase(HK.phase, prev); } catch (e) { console.error(e); }
    }
    let cdT = 0;
    function countdown() {
      if (o.countdown === false) return;
      const at = performance.now() + (HK.phase.readyRemain || 0); let last = null;
      clearInterval(cdT);
      cdT = setInterval(() => {
        const left = (at - performance.now()) / 1000, n = Math.ceil(left);
        if (left <= 0) { clearInterval(cdT); if (last !== 0) { banner(o.goText || '시작!', { ms: 900 }); BGM.cue('go'); } return; }
        if (n <= 3 && n !== last) { last = n; banner(String(n), { ms: 950 }); BGM.cue('count'); }
      }, 50);
    }
    // 버튼들
    $('#plist').onclick = (e) => { const c = e.target.closest('[data-id]'); if (c && !e.target.closest('[data-act]')) kick(c.dataset.id); };
    $('#bot10').onclick = () => socket.emit(K + ':bots', 10);
    $('#botClr').onclick = () => socket.emit(K + ':clearbots');
    $('#startBtn').onclick = () => start();
    $('#stopBtn').onclick = () => { if (confirm('지금 끝내고 결과를 볼까요?')) socket.emit(K + ':stop'); };
    $('#resetBtn').onclick = () => { if (confirm('결과 없이 대기실로 돌아갈까요?')) socket.emit(K + ':reset'); };
    $('#muteBtn').onclick = () => { HK.muted = !HK.muted; BGM.mute(HK.muted); paintMute(); unlockAudio(); };
    const paintMute = () => { $('#muteBtn').textContent = HK.muted ? '🔇' : '🔊'; }; paintMute();
    $('#fsBtn').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) {} };
    for (const id of ['#startBtn', '#stopBtn', '#resetBtn', '#muteBtn', '#fsBtn', '#bot10', '#botClr']) $(id).onmousedown = (e) => e.preventDefault();
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Space' && HK.phase.phase === 'lobby') { e.preventDefault(); start(); }
    });
  }
  function start() {
    $('#lErr').textContent = '';
    HK.socket.emit(HK.opts.kind + ':start', null, (r) => { if (r && !r.ok && r.error) $('#lErr').textContent = r.error; });
  }
  // 결과 화면 (시상식). 게임이 ranking 을 만들어 넘김
  function ceremony(o, fresh) {
    if (!window.CEREMONY) return;
    CEREMONY.show(Object.assign({
      buttons: [{ label: '한 판 더', primary: true, onClick: () => { HK.socket.emit(HK.opts.kind + ':reset'); setTimeout(start, 400); } }, { label: '설정 바꾸기', onClick: () => HK.socket.emit(HK.opts.kind + ':reset') }],
      sound: true, muted: () => HK.muted, instant: !fresh, awards: ((HK.phase || {}).result || {}).awards,
    }, o));
  }
  const hostAct = (k, data, ack) => HK.socket.emit(HK.opts.kind + ':h', Object.assign({ k }, data || {}), ack || (() => {}));

  /* ── 실시간 3D 캐릭터 (LIVE3D, docs/live3d.md) — 2D 섬 장면용 기본 틀 ──
   * 화면에 /clay/live3d.js 를 불러 둔 게임만 켜짐 (없으면 모두 2D 그대로).
   *   HK.live3d(cv, { kind, elev, light, shadow })   한 번. 카메라 = 정사영(깊이에 따라 크기 안 바뀜 = 2D 그림과 같음), elev = 내려다보는 각(도, 기본 26)
   *   const oc = HK.l3begin(W, H, DPR)               매 프레임, 캐릭터 그리기 전. 3D 켜졌으면 위 캔버스(이름표·앞 소품·효과용), 아니면 null
   *   HK.drawAv(ctx, id, av, x, y, h, o)              AV.draw 대신. (x, y) = 발, h = 키(px). 3D 로 그렸으면 true, 아니면 AV.draw(2D) 로 그리고 false
   *       o = AV.draw 옵션(pose·rot·alpha·flip) + lift(뜬 높이 px) + 3D 옵션(mood·face·yaw·still·speed·k·tilt·seed·hide·pitch·ghost) + shadow2d: [폭, 진하기] (2D 일 때만 그림자)
   *   HK.l3end()                                      매 프레임 끝 (begin 한 뒤에만)
   */
  const L3 = () => window.LIVE3D;
  const MOOD = { idle: 'idle', happy: 'happy', wow: 'wow', sad: 'sad', sleep: 'sleep' };
  function live3d(cv, o = {}) {
    if (!L3()) return;
    const elev = o.elev ?? 26;
    L3().init({ kind: o.kind || (HK.opts && HK.opts.kind) || 'g', under: cv,
      // 1칸 = 화면 높이/10 (그림자 상자 크기에 알맞음), 원점 = 화면 가운데
      camera: (H3, w, h, P) => H3.orthoCam(w, h, P.u || h / 10, P.gy ?? h * 0.5, (P.e ?? elev) * Math.PI / 180),
      // 2D 하늘의 해가 오른쪽 위 → 빛도 오른쪽 위 앞에서
      light: o.light || ((L) => { L.sun.position.set(5, 9, 7); L.fill.position.set(-5, 2.5, 4); }),
      shadow: o.shadow || { opacity: 0.22, color: '#0b3050' } });
  }
  const l3begin = (W, H, DPR, P) => (L3() ? L3().begin(W, H, DPR, P || {}) : null);
  const l3end = () => { if (L3()) L3().end(); };
  function drawAv(ctx, id, av, x, y, h, o = {}) {
    const pose = o.pose || 'idle';
    if (L3() && L3().on) {
      const back = pose === 'back';
      const ok = L3().put(id, av, { x, y, s: h / 2.1, lift: o.lift || 0, rot: o.rot || 0, mood: o.mood || MOOD[pose] || 'idle',
        face: o.face, yaw: o.yaw ?? (back ? Math.PI : undefined), still: o.still, speed: o.speed, k: o.k, tilt: o.tilt, seed: o.seed, pitch: o.pitch, ghost: o.ghost ?? (o.alpha != null && o.alpha < 0.9 ? Math.max(.3, o.alpha) : 0),
        hide: o.hide || (o.alpha != null && o.alpha < 0.3) });
      if (ok) return true;
    }
    if (o.hide) return false;
    if (o.shadow2d) SCENE.shadow(ctx, x, y, o.shadow2d[0], o.shadow2d[1]);
    AV.draw(ctx, av, x, y - (o.lift || 0), h, { pose, rot: o.rot, alpha: o.alpha, flip: o.flip, sx: o.sx, sy: o.sy });
    return false;
  }

  return Object.assign(HK, { init, banner, hideBanner, sfx, tone, noise, whistle, ceremony, hostAct, start, renderRoster, unlockAudio, lsGet, lsSet,
    live3d, l3begin, l3end, drawAv,
    get AC() { return AC; } });
})();
