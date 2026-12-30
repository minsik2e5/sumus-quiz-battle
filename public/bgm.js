// SUMUS ISLAND — 선생님 화면 배경음악 + 모든 게임이 같이 쓰는 소리 (BGM). 학생 폰에는 넣지 않는다.
//   BGM.scene('lobby')     대기실 곡 「섬」
//   BGM.scene('play')      그 게임의 곡. 없는 게임(무궁화·반응속도·줄넘기, 의자 뺏기는 따로)은 조용히 사라짐
//   BGM.scene('ceremony')  0.4초 안에 사라짐 (두구두구를 위해)
//   BGM.scene('win')       축하 곡 (1등이 나올 때 부르면 팡파르가 끝나갈 때 = 2.1초 뒤에 시작. 바꾸려면 { after: 초 })
//   BGM.scene(null)        끔
//   BGM.phase(p)           게임 단계 정보(p.phase, p.sub …)를 주면 위 장면을 알아서 고름 — 게임 화면은 이것만 부르면 됨
//   BGM.left(초, 한판초)   남은 시간을 매 프레임 알려 주면 마지막 10초 알림·5초 똑딱·음악 빨라짐을 맡음
//   BGM.cue('count'|'go'|'ten'|'last'|'join')   10게임이 같은 소리. BGM.roster(명단) = 새로 들어온 학생이 있으면 입장 소리
//   BGM.mute(true|false)   🔊 버튼. 음악과 여기서 나는 소리를 모두 끔
//   BGM.tune('chair')      게임의 일부인 음악(의자 뺏기): 음악 버튼과 상관없이 나오고 🔊 만 따름
// 음악 버튼(끔/작게/보통)은 🔊 옆에 스스로 생기고 localStorage 'sumus-bgm' 에 남음. 처음은 작게.
// 곡은 tools/bgm/songs.py 로 만듦. 앞뒤 0.2초는 이어지는 소리라 [0.2, 0.2+len] 을 돌리면 안 끊긴다.
// 소리 파일을 못 받거나 브라우저가 막아도 조용할 뿐, 게임은 그대로 돌아간다 (여기서 오류를 밖으로 내지 않음).
window.BGM = (() => {
  const PAD = 0.2;
  // len·beat(초)·meter: songs.py 가 만들 때 찍어 주는 값. trim: 이 곡만 더 작게(dB)
  const SONGS = {
    island: { len: 80, beat: 0.625, meter: 4 },
    fun: { len: 64, beat: 0.4, meter: 4 },
    tense: { len: 68.5714, beat: 0.53571, meter: 4 },
    think: { len: 72, beat: 0.75, meter: 4, trim: -4 },             // 문제를 읽는 동안: 가장 작게
    win: { len: 60.9524, beat: 0.47619, meter: 4 },
    chair: { len: 62.599, beat: 0.32604, meter: 3 },
    pull1: { len: 22.4, beat: 0.35, meter: 4 }, pull2: { len: 20.48, beat: 0.32, meter: 4 }, pull3: { len: 18.56, beat: 0.29, meter: 4 },   // 줄다리기 「영차」 박자(700·640·580ms)에 맞춘 신나는 곡
  };
  const PLAY = { quiz: 'think', dr: 'think', nc: 'tense', zb: 'tense', zt: 'tense', cr: 'tense', tw: 'fun', ld: 'fun', bk: 'fun' };
  const PULL = { 700: 'pull1', 640: 'pull2', 580: 'pull3' };
  // 크기: 파일은 모두 -15.5 LUFS. 말소리보다 작게는 18dB, 보통은 12dB 작게 (tools/bgm/README.md)
  const VOL = { off: 0, low: -19, mid: -13 }, NEXT = { low: 'mid', mid: 'off', off: 'low' }, NAME = { off: '끔', low: '작게', mid: '보통' };
  const FAST = Math.pow(2, 1 / 12);                                  // 마지막 10초: 6% 빠르게 = 정확히 반음 위라 조가 바뀐 것처럼 들림
  const gain = (dB) => Math.pow(10, dB / 20);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
  const ss = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || 'null'); sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; };
  let vol = VOL[ls('sumus-bgm')] === undefined ? 'low' : ls('sumus-bgm'), muted = ls('sumus-island-mute') === '1';
  let AC = null, out = null, music = null, tuneOut = null, tuneOn = false;

  /* ── 소리 문 ── */
  function audio() {
    if (AC) return AC;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      out = AC.createGain(); out.gain.value = muted ? 0 : 1; out.connect(AC.destination);
      music = AC.createGain(); music.connect(out); tuneOut = AC.createGain(); tuneOut.gain.value = TUNE_VOL; tuneOut.connect(out);
      AC.onstatechange = () => { if (AC.state === 'running') apply(); };
    } catch (e) { AC = null; }
    return AC;
  }
  const running = () => !!(AC && AC.state === 'running');
  function wake() { try { const a = audio(); if (a && a.state !== 'running' && (!document.hidden || tuneOn)) { const r = a.resume(); if (r && r.catch) r.catch(() => {}); } } catch (e) {} }
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);   // 브라우저가 막으면 첫 클릭·키 입력 때 시작
  document.addEventListener('visibilitychange', () => {
    if (!AC) return;
    try { if (!document.hidden) wake(); else if (!tuneOn) { const r = AC.suspend(); if (r && r.catch) r.catch(() => {}); } } catch (e) {}   // 의자 뺏기 음악은 게임의 일부라 안 멈춤
  });

  /* ── 곡 받기 (필요한 것만, 풀어 둔 곡은 셋까지만 들고 있음) ── */
  const bufs = new Map();
  function load(song) {
    let b = bufs.get(song);
    if (b) { bufs.delete(song); bufs.set(song, b); return b.p; }
    b = { buf: null };
    b.p = (async () => {
      const r = await fetch('/snd/' + song + '.mp3'); if (!r.ok) throw new Error('snd ' + r.status);
      const data = await r.arrayBuffer(), a = audio(); if (!a) throw new Error('no audio');
      return (b.buf = await a.decodeAudioData(data));
    })();
    b.p.catch(() => { if (bufs.get(song) === b) bufs.delete(song); });   // 못 받으면 다음에 다시
    bufs.set(song, b);
    for (const k of bufs.keys()) { if (bufs.size <= 3) break; if (k !== song && !(cur && cur.song === k) && k !== 'chair') bufs.delete(k); }
    return b.p;
  }

  /* ── 한 곡 돌리기 ── */
  // 자리(pos) = 한 바퀴 안의 초. 빨라지면 (t0, pos0, rate) 를 새로 잡음
  function start(song, buf, pos, to, fadeIn, dest) {
    const S = SONGS[song], src = AC.createBufferSource(), g = AC.createGain(), t = AC.currentTime + 0.02;
    pos = ((pos % S.len) + S.len) % S.len;
    src.buffer = buf; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + S.len;
    g.gain.setValueAtTime(fadeIn > 0 ? 0 : to, t); if (fadeIn > 0) g.gain.linearRampToValueAtTime(to, t + fadeIn);
    src.connect(g).connect(dest); src.start(t, PAD + pos);
    return { song, S, src, g, lv: to, k: [{ t, pos, rate: 1 }] };
  }
  const at = (p, t) => { let k = p.k[0]; for (const q of p.k) if (q.t <= t) k = q; return k.pos + (t - k.t) * k.rate; };
  function ramp(p, to, sec) { const t = AC.currentTime, v = p.g.gain; try { if (v.cancelAndHoldAtTime) v.cancelAndHoldAtTime(t); else { const x = v.value; v.cancelScheduledValues(t); v.setValueAtTime(x, t); } v.linearRampToValueAtTime(to, t + Math.max(0.01, sec)); } catch (e) {} p.lv = to; }
  function stop(p, sec) { if (!p) return; ramp(p, 0, sec); try { p.src.stop(AC.currentTime + sec + 0.05); } catch (e) {} p.src.onended = () => { try { p.g.disconnect(); } catch (e) {} }; }
  function setRate(p, rate) {                                         // 다음 마디 첫 박에서 바꿈 (한 마디가 길면 두 박 뒤)
    const now = AC.currentTime + 0.03, on = p.k.filter(q => q.t <= now).pop() || p.k[0], last = p.k[p.k.length - 1]; if (last.rate === rate) return;
    p.src.playbackRate.cancelScheduledValues(now); p.k = [on]; if (on.rate === rate) return;
    const pos = at(p, now), bar = p.S.beat * (p.S.beat * p.S.meter > 1.7 ? 2 : p.S.meter), next = Math.ceil(pos / bar) * bar, t = now + (next - pos) / on.rate;
    p.k.push({ t, pos: next, rate }); p.src.playbackRate.setValueAtTime(rate, t);
  }

  /* ── 장면 ── */
  let cur = null, want = { song: null, fade: 0.8, dB: 0 }, asked = 0;
  const game = () => { const p = location.pathname.replace(/\/+$/, '').slice(1); return p === 'host' ? 'quiz' : p; };   // 주소 = 게임 이름 (/games.js 의 id 와 같음)
  const mem = {};                                                      // 곡마다 멈춘 자리 (다시 나오면 이어서)
  function level(s = want.song) { return vol === 'off' || muted ? 0 : gain(VOL[vol] + (want.dB || 0) + ((SONGS[s] || {}).trim || 0)); }
  function apply() {
    try {
      const lv = level();
      if (cur && (cur.song !== want.song || !lv)) { mem[cur.song] = { pos: at(cur, AC.currentTime), t: AC.currentTime }; stop(cur, lv || !want.song ? want.fade : 0.06); cur = null; }
      if (!want.song || !lv) return;
      if (cur) { if (Math.abs(cur.lv - lv) > 1e-4) ramp(cur, lv, 0.5); return; }
      const w = want, id = ++asked; if (!audio()) return; wake();
      load(w.song).then((buf) => {
        const lv2 = level(); if (id !== asked || want !== w || cur || !lv2) return;
        if (!running()) return;                                        // 막혀 있으면 첫 클릭 때 (onstatechange → apply)
        let pos = 0, wait = Math.max(0, (w.at || 0) - performance.now()) / 1000;
        if (w.beat) pos = (performance.now() - w.beat.at) / w.beat.ms * SONGS[w.song].beat * 2;   // 「영·차」에 맞춤: 영 = 마디 첫 박, 차 = 셋째 박
        else if (w.fresh) pos = 0;
        else if (mem[w.song]) pos = mem[w.song].pos;
        else { const l = ss('sumus-bgm-now'); if (l && l.song === w.song && Date.now() - l.at < 15000) pos = l.pos + (Date.now() - l.at) / 1000; }   // 다른 게임 화면에서 넘어옴: 계속 나오고 있던 것처럼
        if (wait > 0.05) return void setTimeout(() => { if (want === w) { w.at = 0; apply(); } }, wait * 1000);
        cur = start(w.song, buf, pos, lv2, w.in, music);
      }).catch(() => {});
    } catch (e) {}
  }
  function set(w) {
    const same = want.song === w.song && !w.fresh && (!w.beat || !!(want.beat && Math.abs(want.beat.at - w.beat.at) < 80));   // 같은 판에서 단계 정보가 또 와도 이어서
    if (same) { want.dB = w.dB || 0; want.fade = w.fade; apply(); return; }
    want = Object.assign({ fade: 0.8, in: 0.3, dB: 0 }, w); apply();
  }
  let scn = null;
  function scene(name, o = {}) {
    try {
      const was = scn; scn = name;
      if (name === 'lobby') return set({ song: 'island', fade: 0.8, in: 0.5 });
      if (name === 'win') return was === 'win' ? undefined : set({ song: 'win', fade: 0.3, in: 0.05, fresh: true, at: performance.now() + (o.after == null ? 2.1 : o.after) * 1000 });   // 1등 팡파르(ceremony.js, 2.3초)가 끝나갈 때 이어받음
      if (name === 'ceremony') { soon('win'); return set({ song: null, fade: 0.35 }); }   // 발표하는 동안 축하 곡을 받아 둠
      if (name === 'play') {
        const g = game(), song = o.beat ? PULL[Math.round(o.beat.ms)] : PLAY[g]; if (!song) return set({ song: null, fade: 0.8 });
        return set({ song, fade: 0.4, in: o.beat ? 0.05 : 0.2, dB: o.soft ? -5 : 0, beat: o.beat || null });
      }
      set({ song: null, fade: o.fade || 0.8 });
    } catch (e) {}
  }

  /* ── 게임 단계 → 장면 ── */
  let lastKey = '', lastS = null;
  const soon = (s) => { if (s && level(s)) load(s).catch(() => {}); };   // 곧 쓸 곡 받아 두기 (음악을 꺼 뒀으면 안 받음)
  const pulls = (p) => !!(p.cfg && p.cfg.mode === 'beat' && game() === 'tw');
  function phase(p, o = {}) {                                          // o.beat = 줄다리기 「영차」 { at: 영(0번 박)의 performance 시각 ms, ms: 간격 }
    try {
      p = p || {}; const ph = p.phase || 'none', key = [ph, p.sub, p.round, p.qIndex].join('|'); now = p;
      if (key !== lastKey) { lastKey = key; lastS = null; if (cur) setRate(cur, 1); }                       // 새 판·새 문제: 빠르기 처음으로
      const pull = pulls(p);
      if (ph === 'lobby') { for (const k in mem) if (k !== 'island') delete mem[k]; return scene('lobby'); }   // 새 게임은 곡 처음부터
      if (ph === 'ready') { soon(pull ? 'pull1' : PLAY[game()]); return scene(null); }                      // 카운트다운은 조용히
      if (ph === 'end') { if (scn !== 'win') scene('ceremony'); return; }
      if (ph === 'question' || ph === 'reveal') return scene('play', { soft: ph === 'reveal' });
      if (ph === 'break' && pull) { soon('pull' + Math.min(3, (p.round || 1) + 1)); return scene(null); }    // 다음 판은 박자가 다름
      if (ph === 'play' || ph === 'break') return scene('play', { beat: ph === 'play' && pull ? o.beat : null, soft: ph === 'break' || p.sub === 'pick' || p.sub === 'reveal' });
      scene(null);
    } catch (e) {}
  }
  // 남은 시간: 10초 알림(딩동) → 5·4·3·2·1. 판이 짧으면(15초) 음악은 마지막 40% 에서만 빨라짐
  function left(sec, total) {
    const s = Math.ceil(sec); if (s === lastS) return; const was = lastS; lastS = s;
    if (s > 0 && s <= Math.min(10, (total || 60) * 0.4) && cur && !want.beat) try { setRate(cur, FAST); } catch (e) {}
    if (was === null || document.hidden) return;                       // 화면을 막 연 순간·숨겨진 화면은 조용히
    if (s === 10 && (total || 60) > 20) cue('ten'); else if (s <= Math.min(5, (total || 60) * 0.4) && s > 0) cue('last', s);   // 5초짜리 문제는 2·1 만
  }

  /* ── 모든 게임이 같이 쓰는 소리: 음악과 어울리는 마림바·종 ── */
  function hit(f, v, when, len, bright = 0.2, top = 3.98) {            // 마림바 한 번: 기본음 + 짧은 윗소리
    const t = AC.currentTime + when;
    for (const [m, a, d] of [[1, 1, len], [top, bright, len * 0.25]]) {
      const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
    }
  }
  const JOIN = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  let joinN = 0, joinT = 0;
  function cue(k, n) {
    try {
      if (muted) return; wake(); if (!running()) return;
      if (k === 'count') { hit(523.25, 0.18, 0, 0.42, 0.35); hit(1046.5, 0.06, 0, 0.25); }                                        // 3 · 2 · 1
      if (k === 'go') { hit(1046.5, 0.16, 0, 0.7, 0.3); hit(783.99, 0.10, 0, 0.6); hit(1318.5, 0.10, 0.07, 0.8, 0.15, 2.76); hit(1568, 0.07, 0.14, 0.9, 0.15, 2.76); }   // 시작!
      if (k === 'ten') { hit(1568, 0.11, 0, 0.7, 0.22, 2.76); hit(1174.66, 0.11, 0.2, 0.9, 0.22, 2.76); }                          // 10초 남음: 딩-동
      if (k === 'last') { const u = Math.max(0, 5 - (n || 5)); hit(880 * Math.pow(2, u / 12), 0.15 + u * 0.015, 0, 0.22, 0.5); hit(1760 * Math.pow(2, u / 12), 0.05, 0, 0.1); }   // 5 4 3 2 1: 조금씩 높고 크게
      if (k === 'join') {                                              // 들어온 순서대로 한 칸씩 올라가는 통통 소리. 한꺼번에 오면 네 개까지만
        const now = AC.currentTime, c = Math.min(4, n || 1);
        for (let i = 0; i < c; i++) { joinT = Math.max(joinT + 0.09, now); if (joinT > now + 0.5) { joinT = now + 0.5; break; } hit(JOIN[joinN++ % JOIN.length], 0.13, joinT - now, 0.3, 0.25); }
      }
    } catch (e) {}
  }
  let known = null, now = {};
  function roster(list, inLobby = true) {                              // 처음 받은 명단은 조용히(새로고침), 그 뒤로 는 사람만큼
    const ids = new Set(list.map(p => p.id)); let n = 0;
    if (known) for (const id of ids) if (!known.has(id)) n++;
    known = ids; if (n && inLobby) { if (!document.hidden) cue('join', n); soon(pulls(now) ? 'pull1' : PLAY[game()]); }   // 학생이 오기 시작하면 게임 곡도 받아 둠
  }

  /* ── 게임의 일부인 음악 (의자 뺏기) ── */
  const TUNE_VOL = gain(-14);                                         // 예전 네모파 음악과 같은 크기 (-30 LUFS 쯤)
  function tune(song) {
    const S = SONGS[song]; let buf = null, p = null, keep = 0;
    const get = () => { if (!buf) load(song).then(b => { buf = b; }).catch(() => {}); }; get();
    return {
      beat: S.beat,
      play() {                                                         // 바로 틀고 { at: 다음 박 시각(performance 초), beat } 를 돌려줌. 아직 못 틀면 null
        get(); tuneOn = true; wake(); if (!buf || !running()) return null;
        try { p = start(song, buf, keep, 1, 0, tuneOut); const lag = p.k[0].t - AC.currentTime, n = Math.ceil(keep / S.beat - 1e-6) * S.beat - keep; return { at: performance.now() / 1000 + lag + n, beat: S.beat }; } catch (e) { return null; }
      },
      stop() { tuneOn = false; if (!p) return; keep = Math.floor(at(p, AC.currentTime) / S.beat) * S.beat % S.len; stop(p, 0.012); p = null; },   // 바늘을 든 것처럼 바로
    };
  }

  /* ── 버튼 ── */
  let btn = null, tip = null, tipT = 0;
  const ICON = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M9 17.5V6.2l9.5-2v10.6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="6.6" cy="17.6" rx="2.9" ry="2.3" fill="currentColor"/><ellipse cx="16.1" cy="14.9" rx="2.9" ry="2.3" fill="currentColor"/><path class="x" d="M3.5 3.5l17 17" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg><i></i><i></i>';
  const CSS = `
  #bgmBtn{position:relative}
  #bgmBtn svg{display:block;margin-top:-6px} #bgmBtn .x{display:none}
  #bgmBtn>i{position:absolute;bottom:6px;width:11px;height:4px;border-radius:3px;background:currentColor;opacity:.2;left:8px} #bgmBtn>i+i{left:auto;right:8px}
  #bgmBtn[data-v=low]>i:first-of-type,#bgmBtn[data-v=mid]>i{opacity:1;background:var(--c-pink,#ff6fa0)}
  #bgmBtn[data-v=off]{color:var(--c-sub,#8f849c)} #bgmBtn[data-v=off] .x{display:block}
  #bgmTip{position:absolute;right:0;top:calc(100% + 10px);z-index:60;padding:7px 13px;border-radius:12px;background:#3a3046;color:#fff;font:800 14px/1.2 Pretendard,'Malgun Gothic',sans-serif;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s}
  #bgmTip.on{opacity:1}`;
  function paint() { if (!btn) return; btn.dataset.v = vol; btn.title = `배경음악: ${NAME[vol]} (누르면 ${NAME[NEXT[vol]]})`; btn.setAttribute('aria-label', btn.title); }
  function mount() {
    const m = document.getElementById('muteBtn'); if (btn || !m) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'bgmBtn'; btn.className = 'ibtn'; btn.innerHTML = ICON; tip = document.createElement('span'); tip.id = 'bgmTip'; btn.appendChild(tip);
    btn.onmousedown = (e) => e.preventDefault();                       // 포커스가 남아 Space(시작)로 다시 눌리지 않게
    btn.onclick = () => { setVol(NEXT[vol]); tip.textContent = '배경음악 ' + NAME[vol] + (muted && vol !== 'off' ? ' (지금은 🔇)' : ''); tip.classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove('on'), 1400); };
    m.before(btn); paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  function setVol(v) { if (VOL[v] === undefined) return; vol = v; ls('sumus-bgm', v); paint(); wake(); apply(); }
  function mute(m) { muted = !!m; ls('sumus-island-mute', muted ? '1' : '0'); try { if (out) out.gain.setTargetAtTime(muted ? 0 : 1, AC.currentTime, 0.012); } catch (e) {} wake(); apply(); }

  /* ── 다른 게임 화면으로 ── */
  function remember() { try { if (cur) ss('sumus-bgm-now', { song: cur.song, pos: at(cur, AC.currentTime) % cur.S.len, at: Date.now() }); } catch (e) {} }
  addEventListener('pagehide', remember);
  function leave(go) { try { remember(); if (cur && running()) { ramp(cur, 0, 0.12); return void setTimeout(go, 140); } } catch (e) {} go(); }   // 뚝 끊기지 않게 살짝 줄이고 넘어감

  return { scene, phase, left, cue, roster, tune, mute, leave, setVol, wake, SONGS,
    get muted() { return muted; }, get vol() { return vol; }, get state() { return { scene: scn, song: cur && cur.song, want: want.song, level: cur ? cur.lv : 0, pos: cur ? at(cur, AC.currentTime) % cur.S.len : 0, rate: cur ? cur.src.playbackRate.value : 1, ac: AC && AC.state }; } };
})();
