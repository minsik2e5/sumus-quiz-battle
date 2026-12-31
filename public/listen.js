// V13.269 듣기 연습 화면(고등 학습 → 듣기, 또는 연습지 QR /?go=listen-g1-1). 필요할 때만 받는 파일이다.
// 한 문항: 1 풀기 → 2 뜻 잡기(종이 뒷면) → 3 빈칸(또는 종이 받아쓰기) → 4 따라 말하기 → 5 다시 듣기. 번호는 종이 연습지와 같다.
// - 문제와 선택지는 종이에만 있다. 여기서는 음원을 듣고 번호만 누른다.
// - 음원 · 대본 문장은 로그인한 학생에게 온 10분짜리 주소로 받아 메모리에만 둔다.
// - 빈칸 · 문장별 따라 말하기는 대본 자료(script)가 있는 문항에만 나온다. 없으면 음원을 멈추고 되감으며 따라 말한다.
// - 녹음은 이 기기에만 있고 어디에도 보내지 않는다. 자동 발음 점수는 없다.
import { $, $$, esc, icon, toast, api } from './modules/ui.js';
import { CONF, GAP_NAMES, SPEAK_NAMES, SELF_CHECKS, gapNorm, gapOk, gapHint, resultOf } from './modules/listen-rules.js';

const STYLE_ID = 'ls-v13269-style';
const CSS = `
.ls{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;background:#f3f6f5;color:#16242f;font-family:var(--font);word-break:keep-all;-webkit-tap-highlight-color:transparent}
.ls.session-app{max-width:none!important;margin:0;border-radius:0}.ls *{box-sizing:border-box}.ls button,.ls input{font-family:inherit;color:inherit;touch-action:manipulation}.ls button{cursor:pointer}.ls button:disabled{opacity:1;filter:none}.ls button:focus-visible{outline:3px solid #7fd6bb;outline-offset:2px}
.ls h1,.ls h2,.ls p{margin:0;letter-spacing:-.02em}.ls .in{width:100%;max-width:560px;margin:0 auto}
.ls-ic{width:22px;height:22px;flex:none}
.ls-top{flex:none;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;background:#fff;border-bottom:1px solid #e3e9e6}.ls-nav{display:flex;align-items:center;gap:11px}
.ls-back{width:44px;height:44px;flex:none;border:1px solid #e3e9e6;background:#fff;border-radius:14px;display:grid;place-items:center}
.ls-meta{flex:1;min-width:0}.ls-meta strong{display:block;font-size:17px;font-weight:800;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ls-meta small{display:block;margin-top:2px;font-size:13px;font-weight:600;color:#5c6b66}
.ls-rail{display:grid;grid-auto-flow:column;gap:5px;margin-top:13px}.ls-rail div{font-size:12px;font-weight:700;color:var(--text-mute);padding-top:8px;border-top:4px solid #e0e7e4;white-space:nowrap;letter-spacing:-.04em}.ls-rail .on{color:#07815f;border-color:#12b886}.ls-rail .ok{color:#16242f;border-color:#a9dfcc}
.ls-body{flex:1;min-height:0;overflow-y:auto;padding:16px;-webkit-overflow-scrolling:touch}
.ls-card{background:#fff;border:1px solid #e3e9e6;border-radius:22px;padding:18px 16px;margin-bottom:14px}.ls-card h2{font-size:19px;font-weight:800}.ls-card p{margin-top:6px;font-size:15px;line-height:1.55;font-weight:500;color:#44544f}.ls-card>p:first-child{margin-top:0}
.ls-pl{display:flex;align-items:center;gap:16px}.ls-play{position:relative;width:78px;height:78px;flex:none;border:0;border-radius:50%;background:none;padding:0}.ls-play svg.ring{position:absolute;inset:0;transform:rotate(-90deg)}.ls-play i{position:absolute;inset:8px;border-radius:50%;background:#07815f;color:#fff;display:grid;place-items:center}.ls-play i svg{width:28px;height:28px}.ls-play:disabled i{background:#e9f8f1;color:#07815f}.ls-play:disabled{cursor:default}
.ls-time{font-variant-numeric:tabular-nums;font-size:14px;font-weight:700;color:#07815f;margin-top:5px;min-height:20px}
.ls-link{display:block;margin:4px 0 -10px;min-height:44px;padding:0 2px;border:0;background:none;font-size:14px;font-weight:700;color:#5c6b66!important;text-decoration:underline;text-underline-offset:3px}
.ls-nums{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:14px}.ls-nums button{height:58px;padding:0;border:1.5px solid #d5dedb;border-radius:16px;background:#fff;font-size:22px;font-weight:800}
.ls-conf{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}.ls-conf button{height:76px;padding:0;border:1.5px solid #d5dedb;border-radius:16px;background:#fff;font-size:14.5px;font-weight:700}.ls-conf b{display:block;font-size:22px;line-height:1.2;margin-bottom:3px}
.ls .ls-nums .on,.ls .ls-conf .on,.ls .ls-pick .on,.ls .ls-self .on{border-color:#07815f;background:#e9f8f1;color:#07815f;box-shadow:0 0 0 1px #07815f}
.ls-foot{flex:none;padding:12px 16px calc(14px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e3e9e6}.ls .ls-btn{display:block;width:100%;min-height:56px;border:0;border-radius:16px;background:#07815f;color:#fff;font-size:17px;font-weight:800}.ls .ls-btn:disabled{background:#dfe6e3;color:#5f6d68;cursor:default}.ls .ls-btn.line{margin-top:8px;background:#fff;color:#16242f;border:1.5px solid #d5dedb}
.ls-chk{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;margin-top:10px;padding:10px 14px;border:1.5px solid #d5dedb;border-radius:16px;background:#fff;text-align:left;font-size:16px;font-weight:700}.ls-chk i{width:28px;height:28px;flex:none;border:2px solid #b9c6c1;border-radius:9px;display:grid;place-items:center;color:transparent}.ls-chk i svg{width:18px;height:18px;stroke-width:3}.ls-chk.on{border-color:#07815f;background:#e9f8f1}.ls-chk.on i{background:#07815f;border-color:#07815f;color:#fff}
.ls-res{border-radius:18px;padding:16px;margin-bottom:14px;background:#e9f8f1;color:#075f47}.ls-res.x{background:#fff1ef;color:#a5321f}.ls-res.w{background:#fff6e3;color:#7d4d00}.ls-res b{display:block;font-size:20px;font-weight:800}.ls-res span{display:block;margin-top:4px;font-size:15px;line-height:1.5;font-weight:600}
.ls-ctl{display:flex;gap:8px;margin-top:14px}.ls-ctl button{flex:1;min-height:52px;padding:0 6px;border:1.5px solid #d5dedb;border-radius:15px;background:#fff;font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}.ls .ls-ctl .m{flex:1.3;background:#07815f;border-color:#07815f;color:#fff}
.ls-bar{height:6px;border-radius:9px;background:#e0e7e4;margin-top:14px;overflow:hidden}.ls-bar i{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:0 50%;background:#12b886}.ls-bar.t i{background:#e8922a}
.ls-done{text-align:center;padding:26px 16px}.ls-done .mk{width:78px;height:78px;margin:0 auto 14px;border-radius:50%;background:#07815f;color:#fff;display:grid;place-items:center}.ls-done .mk svg{width:40px;height:40px;stroke-width:2.6}.ls-done h2{font-size:24px}
.ls-sum{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;margin-top:18px;border-top:1px solid #e3e9e6}.ls-sum div{padding:14px 4px 0}.ls-sum div+div{border-left:1px solid #e3e9e6}.ls-sum b{display:block;font-size:19px;font-weight:800}.ls-sum span{font-size:13px;font-weight:600;color:#5c6b66}
.ls-hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-size:14px;font-weight:700;color:#07815f}.ls-hd span{color:#5c6b66}
.ls .ls-say{display:flex;align-items:center;gap:10px;width:100%;min-height:58px;border:0;border-radius:16px;background:#e9f8f1;color:#075f47;font-size:16px;font-weight:800;padding:0 16px}.ls-say em{margin-left:auto;display:flex;gap:5px}.ls-say em i{width:10px;height:10px;border-radius:50%;background:#07815f}.ls-say em i.u{background:#c3d9d0}.ls-say:disabled{opacity:.65;cursor:default}
.ls-card .en{margin-top:18px;font-size:20px;line-height:1.75;font-weight:600;color:#16242f;word-break:normal;letter-spacing:0}.ls-gap{display:inline-block;min-width:92px;padding:0 10px;border-bottom:3px solid #07815f;text-align:center;font-weight:800;color:#07815f}.ls-gap.g{background:#e3f6ee;border-radius:8px 8px 0 0}.ls-gap.b{background:#ffedc6;border-color:#b87a00;color:#7d4d00;border-radius:8px 8px 0 0}
.ls-pick{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:18px}.ls-pick button{min-height:56px;padding:0 2px;border:1.5px solid #d5dedb;border-radius:16px;background:#fff;font-size:16.5px;font-weight:800;overflow-wrap:anywhere}
.ls-inp{width:100%;height:58px;margin-top:18px;padding:0 16px;border:2px solid #b9c6c1;border-radius:16px;font-size:19px;font-weight:700;background:#fff}.ls-inp:focus{outline:none;border-color:#07815f;box-shadow:0 0 0 3px rgba(18,184,134,.22)}
.ls-card .ls-hint{margin-top:12px;font-weight:700;color:#7d4d00;white-space:pre-wrap}.ls-cmp{margin-top:16px;border-radius:16px;background:#fff6e3;padding:14px 16px;font-size:15px;font-weight:600;line-height:1.5}.ls-cmp.g{background:#e9f8f1}.ls-cmp dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0 0 8px;font-size:17px}.ls-cmp dt{font-size:14px;color:#5c6b66;line-height:1.8}.ls-cmp dd{margin:0;font-weight:800;overflow-wrap:anywhere}.ls-cmp s{color:#a5321f;text-decoration-thickness:2px}
.ls-md{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;margin-bottom:14px}.ls-md button{min-height:52px;padding:4px;border:1.5px solid #d5dedb;border-radius:14px;background:#fff;font-size:13.5px;font-weight:700;line-height:1.25;color:#44544f}.ls .ls-md button.ok{border-color:#a9dfcc;background:#e9f8f1;color:#07674c}.ls .ls-md button.on{border-color:#07815f;background:#07815f;color:#fff}
.ls-cue{min-height:128px;display:flex;flex-direction:column;justify-content:center}.ls-cue .en{margin-top:0}.ls-cue .ko{font-size:17px;font-weight:600;color:#16242f}.ls-cue small{font-size:13.5px;font-weight:700;color:#5c6b66}
.ls-now{display:flex;align-items:center;margin-top:12px;font-size:16px;font-weight:800;min-height:28px;color:#07815f}.ls-now.t{color:#a34e00}
.ls-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}.ls-two.one{grid-template-columns:1fr}.ls-two button{min-height:54px;padding:0 6px;border:1.5px solid #d5dedb;border-radius:16px;background:#fff;font-size:15.5px;font-weight:800}.ls .ls-two .rec{background:#fff1ef;border-color:#f3b8ae;color:#a5321f}.ls .ls-two .rec.on{background:#b93a25;border-color:#b93a25;color:#fff}.ls .ls-two button:disabled{color:#75837e;background:#f3f6f5;border-color:#e3e9e6;cursor:default}
.ls-self{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;margin-top:10px;font-size:15px;font-weight:700}.ls-self button{min-height:44px;padding:0 13px;border:1.5px solid #d5dedb;border-radius:13px;background:#fff;font-size:14px;font-weight:700}
.ls-tabs{display:flex;gap:8px;margin-bottom:14px;overflow-x:auto}.ls-tabs button{flex:1;min-height:48px;padding:0 14px;border:1.5px solid #d5dedb;border-radius:14px;background:#fff;font-size:15px;font-weight:800;white-space:nowrap}.ls .ls-tabs .on{background:#16242f;border-color:#16242f;color:#fff}
.ls-row{display:flex;align-items:center;gap:12px;width:100%;min-height:66px;padding:10px 14px 10px 10px;margin-bottom:8px;border:1px solid #e3e9e6;border-radius:18px;background:#fff;text-align:left}.ls-row>b{flex:none;min-width:46px;height:46px;padding:0 8px;border-radius:13px;background:#eef3f1;display:grid;place-items:center;font-size:17px;font-weight:800}.ls-row div{flex:1;min-width:0}.ls-row strong{display:block;font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ls-row small{font-size:13px;font-weight:600;color:#5c6b66}.ls-row em{flex:none;font-style:normal;font-size:13px;font-weight:800;padding:6px 10px;border-radius:10px;background:#eef3f1;color:#5c6b66}.ls-row em.go{background:#fff6e3;color:#7d4d00}.ls-row em.ok{background:#e3f6ee;color:#07674c}
@media(max-width:350px){.ls-body{padding:12px}.ls-rail div{font-size:11px}.ls-pick button{font-size:15px}.ls-self button{padding:0 9px}}
@media(prefers-reduced-motion:reduce){.ls *{animation:none!important;transition:none!important}}`;
const PATHS = { check: '<path d="m5 12 4 4L19 6"/>', sound: '<path d="M4 9h4l5-4v14l-5-4H4zM17 8q5 4 0 8"/>', play: '<path d="M8 5v14l11-7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3.4"/>', rew: '<path d="M5 5v5h5M5.5 10a7.5 7.5 0 1 1-1 5"/>', back: '<path d="m14 5-7 7 7 7"/>' };
const ic = n => `<svg class="ls-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n]}</svg>`;
const RING = 2 * Math.PI * 36;
const mm = t => { t = Math.max(0, Math.round(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const PLAYS_KEY = 'sumus-listen-plays';
const readPlays = () => { try { return JSON.parse(localStorage.getItem(PLAYS_KEY) || '{}') || {}; } catch { return {}; } };
const savePlays = (key, n) => { const all = readPlays(); if (n) all[key] = n; else delete all[key]; try { localStorage.setItem(PLAYS_KEY, JSON.stringify(all)); } catch { /* 저장이 안 되는 기기 */ } };
const freeRecs = run => { for (const url of Object.values(run.recs)) if (url !== 'no') URL.revokeObjectURL(url); run.recs = {}; };
let owner = '';
const runs = new Map(); // 하던 문항(화면을 나갔다 와도 이어서). 새로 고침하면 서버에 남은 곳부터.

// go: { set, n }이면 그 문항을 바로 연다. onExit: 앱으로 돌아가기.
export async function openListen(A, go, onExit) {
  if (!document.getElementById(STYLE_ID)) { const style = document.createElement('style'); style.id = STYLE_ID; style.textContent = CSS; document.head.appendChild(style); }
  A.screen = 'listen';
  // 같은 기기에서 다른 학생이 로그인하면 앞 학생이 하던 것과 녹음을 지운다.
  if (owner !== A.data?.profile?.id) { runs.forEach(freeRecs); runs.clear(); owner = A.data?.profile?.id; }
  const au = new Audio(); au.preload = 'auto';
  const voice = new Audio(); // 내 녹음용. 아이폰은 누른 순간에 한 번 튼 재생기만 나중에 소리를 낼 수 있다.
  let S = null, tick = 0, wait = 0, recorder = null, mine = null, turn = 0, tab = go?.set || '';

  const frame = (head, body, foot = '') => {
    $('#app').innerHTML = `<div class="session-app ls"><header class="ls-top"><div class="in">${head}</div></header><main class="ls-body"><div class="in">${body}</div></main>${foot ? `<footer class="ls-foot"><div class="in">${foot}</div></footer>` : ''}</div>`;
  };
  const nav = (label, title, sub) => `<div class="ls-nav"><button class="ls-back" id="ls-back" aria-label="${label}">${ic('back')}</button><div class="ls-meta"><strong>${esc(title)}</strong><small>${esc(sub)}</small></div></div>`;

  /* ---------- 소리 ---------- */
  function hush() {
    clearInterval(tick); clearInterval(wait); tick = wait = 0;
    if (mine) { mine.pause(); mine = null; }
    if (recorder && recorder.state !== 'inactive') { recorder.drop = true; recorder.stop(); }
    recorder = null; au.pause(); au.playbackRate = 1;
    if (S) S.ph = '';
  }
  function leave() { turn++; hush(); if (S?.url) URL.revokeObjectURL(S.url); if (S) S.url = ''; }
  const lineOf = n => S.script.lines[n]; // [시작, 끝, 영어, 우리말] (초)
  const lineLen = n => lineOf(n)[1] - lineOf(n)[0] + .32;
  // 문장 하나만 재생. 소리가 비는 곳에서 자른 시각이라 앞뒤로 조금 여유를 둔다.
  function playLine(n, rate, progress, end) {
    clearInterval(tick); clearInterval(wait);
    if (mine) { mine.pause(); mine = null; }
    const from = Math.max(0, lineOf(n)[0] - .12), to = lineOf(n)[1] + .2;
    au.pause(); au.currentTime = from; au.playbackRate = rate;
    au.play().then(() => {
      tick = setInterval(() => {
        progress?.(Math.max(0, Math.min(1, (au.currentTime - from) / (to - from))));
        const over = au.currentTime >= to || au.ended;
        if (!over && !au.paused) return;
        // 전화 · 이어폰 때문에 밖에서 멈췄으면(over 아님) 다시 누를 수 있게 돌려놓는다.
        clearInterval(tick); tick = 0; au.pause(); au.playbackRate = 1; end(!over);
      }, 25);
    }, () => end(true));
  }
  // 누른 순간에 재생기를 소리 없이 한 번 틀어 둔다(조금 뒤에 트는 소리가 아이폰에서 막히지 않게).
  function unlock(el) {
    el.muted = true;
    el.play().then(() => el.pause(), () => {}).finally(() => { el.muted = false; });
  }
  function countdown(sec, progress, end) {
    clearInterval(wait); const t = performance.now();
    wait = setInterval(() => { const p = (performance.now() - t) / sec / 1000; progress(Math.min(1, p)); if (p >= 1) { clearInterval(wait); wait = 0; end(); } }, 40);
  }
  const bar = p => { const b = $('#ls-br'); if (b) b.style.transform = `scaleX(${p})`; };

  /* ---------- 목록 ---------- */
  const exit = () => { leave(); S = null; au.removeAttribute('src'); A.screen = null; onExit(); };
  async function list() {
    leave(); S = null; const my = turn;
    frame(nav('나가기', '듣기', '연습지의 QR을 찍으면 그 문항이 바로 열려요'), '<section class="ls-card"><p role="status">문항을 불러오고 있어요…</p></section>');
    $('#ls-back').onclick = exit;
    let data;
    try { data = await api('/listen'); } catch (err) { if (my === turn && A.screen === 'listen') failView(err.message, list, exit); return; }
    if (my !== turn || A.screen !== 'listen') return;
    if (A.data) A.data.listen = data.sets.length ? { total: data.sets.reduce((n, s) => n + s.items.length, 0), done: data.sets.reduce((n, s) => n + s.items.filter(x => x.rec?.s >= 3).length, 0) } : null;
    const draw = () => {
      const set = data.sets.find(s => s.id === tab) || data.sets[0];
      const state = x => !x.rec ? ['', '시작하기'] : x.rec.s < 3 ? ['go', '이어서 하기'] : ['ok', x.rec.solid ? '끝냄' : '끝냄 · 복습'];
      frame(nav('나가기', '듣기', '연습지의 QR을 찍으면 그 문항이 바로 열려요'), !set ? '<section class="ls-card"><h2>아직 열린 자료가 없어요</h2><p>선생님이 자료를 열면 여기에 나와요.</p></section>'
        : `${data.sets.length > 1 ? `<div class="ls-tabs" role="tablist">${data.sets.map(s => `<button role="tab" data-set="${esc(s.id)}" aria-selected="${s === set}" class="${s === set ? 'on' : ''}">${esc(s.title)}</button>`).join('')}</div>` : `<section class="ls-card"><h2>${esc(set.title)}</h2></section>`}
        ${set.items.map(x => `<button class="ls-row" data-n="${x.n}"><b>${esc(x.label.replace('번', ''))}</b><div><strong>${esc(x.t)}</strong><small>${x.p ? `연습지 ${x.p}쪽` : ''}${x.gaps ? `${x.p ? ' · ' : ''}빈칸 ${x.gaps}개` : ''}</small></div><em class="${state(x)[0]}">${state(x)[1]}</em></button>`).join('')}`);
      $('#ls-back').onclick = exit;
      $$('[data-set]').forEach(b => { b.onclick = () => { tab = b.dataset.set; draw(); }; });
      $$('.ls-row').forEach(b => { b.onclick = () => { tab = set.id; open(set.id, Number(b.dataset.n)); }; });
    };
    draw();
  }
  function failView(message, again, back) {
    frame(nav('나가기', '듣기', ''), `<section class="ls-card"><h2>열지 못했어요</h2><p role="alert">${esc(message)}</p></section>`, '<button class="ls-btn" id="ls-go">다시 시도</button>');
    $('#ls-back').onclick = back; $('#ls-go').onclick = again;
  }

  /* ---------- 문항 열기 ---------- */
  async function open(setId, n) {
    leave(); const my = turn, live = () => my === turn && A.screen === 'listen';
    frame(nav('나가기', '듣기', ''), '<section class="ls-card"><p role="status">음원을 받고 있어요…</p></section>');
    $('#ls-back').onclick = list;
    try {
      const r = await api(`/listen/item?set=${encodeURIComponent(setId)}&n=${n}`);
      if (!live()) return;
      const key = `${A.data?.profile?.id || ''}:${r.set.id}-${r.item.n}`, rec = r.item.rec;
      // 답을 내기 전에 나갔다 와도 들은 횟수는 이어서 센다.
      S = runs.get(key) || { key, step: 1, ans: Array(r.item.q).fill(0), cf: '', plays: Number(readPlays()[key]) || 0, chk: {}, b: 0, gaps: null, m: 0, k: 0, md: {}, recs: {}, slf: {} };
      Object.assign(S, { set: r.set, item: r.item, rec, answer: r.key || '', ph: '', heard: S.plays > 0 && S.step === 1 });
      if (rec?.s === 1) S.step = 2;
      if (rec?.s >= 2 && S.step < 2) S.step = 2;
      if (rec?.s >= 3 && !S.again) S.step = 9;
      runs.set(key, S);
      const [audio] = await Promise.all([grab(r.audio), loadScript(r.script, S)]);
      if (!live()) return;
      S.url = URL.createObjectURL(audio); au.src = S.url;
      draw();
    } catch (err) { if (live()) { S = null; failView(err.message, () => open(setId, n), list); } }
  }
  async function grab(url, kind = 'blob') {
    if (!url) throw new Error('이 서버에는 음원 보관함이 없어요.');
    let res;
    try { res = await fetch(url, { credentials: 'same-origin' }); } catch { throw new Error('연결이 끊겨 음원을 받지 못했어요. 인터넷을 확인해 주세요.'); }
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || '음원을 받지 못했어요. 다시 시도해 주세요.');
    return kind === 'json' ? res.json() : res.blob();
  }
  // 받는 동안 화면을 나갔을 수 있어서 S가 아니라 시작할 때의 문항(at)에 담는다.
  async function loadScript(url, at) {
    if (!at.script) { if (!url) return; at.script = await grab(url, 'json'); }
    at.gaps ||= freshGaps(at);
  }
  const freshGaps = at => at.script.gaps.map(() => ({ n: 0, v: '', done: false, hint: false, ok: false }));

  /* ---------- 틀 ---------- */
  // 종이와 같은 번호. 2단계 종이에는 3번(받아쓰기)이 없다.
  const paperGap = () => !S.item.gaps && S.set.lv >= 3;
  const steps = () => [[1, '1 풀기'], [2, '2 뜻 잡기'], ...(S.item.gaps ? [[3, '3 빈칸']] : paperGap() ? [[3, '3 받아쓰기']] : []), [4, '4 따라 말하기'], [5, '5 다시 듣기']];
  const skipRest = () => S.set.lv === 5 && S.rec?.solid;
  function show(body, foot) {
    const y = S.keep ? $('.ls-body')?.scrollTop || 0 : 0; S.keep = false;
    const st = steps();
    frame(`${nav('문항 나가기', `${S.item.label} ${S.item.t}`, `${S.set.title}${S.item.p ? ` · 연습지 ${S.item.p}쪽` : ''}`)}<div class="ls-rail" style="grid-template-columns:${st.map(([, t]) => `${t.length}fr`).join(' ')}">${st.map(([n, t]) => `<div class="${n < S.step ? 'ok' : n === S.step ? 'on' : ''}">${t}</div>`).join('')}</div>`, body, foot);
    if (y) $('.ls-body').scrollTop = y;
    $('#ls-back').onclick = list;
  }
  const draw = () => { if (S) ({ 1: solve, 2: mean, 3: S.item.gaps ? gap : paperStep, 4: S.item.gaps ? speak : freeSpeak, 5: again, 9: finish })[S.step](); };
  const redraw = () => { S.keep = true; draw(); };
  const nextStep = () => { hush(); const st = steps().map(x => x[0]); S.step = st[st.indexOf(S.step) + 1]; au.currentTime = 0; draw(); };
  au.ontimeupdate = () => {
    if (!S || S.step === 2 || tick || wait) return;
    const total = au.duration || 1, p = Math.min(1, au.currentTime / total);
    bar(p);
    const ring = $('#ls-ring');
    if (ring && !au.paused) { ring.style.strokeDashoffset = RING * (1 - p); $('#ls-tm').textContent = mm(total - au.currentTime); }
  };
  au.onended = () => { if (!S || tick) return; if (S.step === 1) S.heard = true; au.currentTime = 0; redraw(); };
  au.onloadedmetadata = () => { if (S?.step === 1 && au.paused && !S.heard && $('#ls-tm')) $('#ls-tm').textContent = mm(au.duration); };
  const check = (id, label) => `<button class="ls-chk ${S.chk[id] ? 'on' : ''}" data-chk="${id}" aria-pressed="${!!S.chk[id]}"><i>${ic('check')}</i>${label}</button>`;
  const bindChecks = () => $$('[data-chk]').forEach(b => { b.onclick = () => { S.chk[b.dataset.chk] = !S.chk[b.dataset.chk]; redraw(); }; });
  // 서버에 보내는 버튼: 두 번 눌리지 않게 하고, 끊기면 그대로 다시 누를 수 있다.
  async function send(path, body, done) {
    const at = S, b = $('#ls-go'); b.disabled = true;
    try { const r = await api(path, { set: S.set.id, n: S.item.n, ...body }); if (S !== at) return; S.item = r.item; S.rec = r.item.rec; S.answer = r.key || ''; await loadScript(r.script, at); if (S === at) done(); }
    catch (err) { if (S === at) { toast(err.message); b.disabled = false; } }
  }

  /* ---------- 1 풀기 ---------- */
  function solve() {
    const on = !au.paused, heard = S.heard && !on, two = S.item.q > 1, full = S.ans.every(Boolean);
    show(`<section class="ls-card"><div class="ls-pl"><button class="ls-play" id="ls-play" ${on || heard ? 'disabled' : ''} aria-label="음원 듣기"><svg class="ring" viewBox="0 0 78 78" width="78" height="78"><circle cx="39" cy="39" r="36" fill="none" stroke="#e0e7e4" stroke-width="5"/><circle id="ls-ring" cx="39" cy="39" r="36" fill="none" stroke="#12b886" stroke-width="5" stroke-linecap="round" stroke-dasharray="${RING}" stroke-dashoffset="${heard ? 0 : RING}"/></svg><i>${ic(heard ? 'check' : on ? 'sound' : 'play')}</i></button><div><h2>${heard ? '다 들었어요' : on ? '듣는 중이에요' : '한 번만 들려요'}</h2><p>${heard ? '답과 확신도를 고르세요.' : on ? '종이의 선택지를 보며 들으세요.' : '종이의 선택지를 먼저 읽고 누르세요.'}</p><div class="ls-time" id="ls-tm">${heard ? '' : mm(on ? au.duration - au.currentTime : au.duration)}</div></div></div><button class="ls-link" id="ls-re" ${on || heard ? '' : 'style="visibility:hidden"'}>소리가 끊겼어요. 처음부터 다시 듣기</button></section>
    ${S.ans.map((v, i) => `<section class="ls-card"><h2>${two ? `${S.item.n + i}번 답` : '내 답'}</h2><div class="ls-nums">${[1, 2, 3, 4, 5].map(n => `<button data-a="${i}-${n}" class="${v === n ? 'on' : ''}" aria-pressed="${v === n}">${n}</button>`).join('')}</div></section>`).join('')}
    <section class="ls-card"><h2>얼마나 확실해요?</h2><div class="ls-conf">${Object.entries(CONF).map(([c, [mark, label]]) => `<button data-c="${c}" class="${S.cf === c ? 'on' : ''}" aria-pressed="${S.cf === c}"><b>${mark}</b>${label}</button>`).join('')}</div></section>`,
    `<button class="ls-btn" id="ls-go" ${full && S.cf && S.plays ? '' : 'disabled'}>${!S.plays ? '먼저 음원을 들으세요' : !full ? '답을 고르세요' : !S.cf ? '확신도를 고르세요' : '답 내기'}</button>`);
    const start = () => { au.currentTime = 0; S.plays++; S.heard = false; savePlays(S.key, S.plays); au.play().then(redraw, () => { S.plays--; savePlays(S.key, S.plays); toast('소리를 켜지 못했어요. 한 번 더 눌러 주세요.'); redraw(); }); };
    $('#ls-play').onclick = start; $('#ls-re').onclick = start;
    $$('[data-a]').forEach(b => { b.onclick = () => { const [i, n] = b.dataset.a.split('-').map(Number); S.ans[i] = n; redraw(); }; });
    $$('[data-c]').forEach(b => { b.onclick = () => { S.cf = b.dataset.c; redraw(); }; });
    $('#ls-go').onclick = () => { hush(); send('/listen/answer', { a: S.ans.join(''), c: S.cf, plays: S.plays }, () => { savePlays(S.key, 0); S.step = 2; draw(); }); };
  }

  /* ---------- 2 뜻 잡기(종이 뒷면) ---------- */
  function verdict() {
    const rec = S.rec, item = { n: S.item.n, k: S.answer }, rs = [...S.answer].map((_, i) => resultOf(item, rec, i)), guess = rs.includes('G'), wrong = rs.includes('X'), two = rs.length > 1;
    return `<div class="ls-res ${wrong ? 'x' : guess ? 'w' : ''}"><b>${!wrong ? '맞았어요' : two && rs.some(r => r !== 'X') ? '하나는 틀렸어요' : '틀렸어요'}</b>${rs.map((_, i) => `<span>${two ? `${S.item.n + i}번 · ` : ''}정답 ${S.answer[i]}번 · 내 답 ${rec.a[i]}번</span>`).join('')}${guess ? '<span>찍어서 맞힌 문항은 틀린 것으로 세고 다시 풀어요.</span>' : ''}</div>`;
  }
  function mean() {
    if (S.rec?.s >= 2) {
      const skip = skipRest(), names = S.item.gaps ? [...new Set(S.script.gaps.map(g => GAP_NAMES[g.k]))].join(', ') : '';
      show(verdict() + (skip ? '<section class="ls-card"><h2>빈칸과 말하기는 건너뛰어요</h2><p>5단계는 틀린 문항만 연습해요. 이 문항은 여기서 끝이에요.</p></section>'
        : S.item.gaps ? `<section class="ls-card"><h2>다음은 빈칸이에요</h2><p>대본이 보이지 않게 종이를 앞면으로 돌리세요.</p><p>빈칸 ${S.item.gaps}문장 · ${names}</p></section>`
          : paperGap() ? '<section class="ls-card"><h2>다음은 받아쓰기예요</h2><p>종이를 앞면으로 돌리세요. 아래쪽 3번의 빈칸을 채워요.</p></section>'
            : '<section class="ls-card"><h2>다음은 따라 말하기예요</h2><p>종이 뒷면의 대본을 보며 해요.</p></section>'),
      `<button class="ls-btn" id="ls-go">${skip ? `${S.item.label} 끝내기` : '다음으로'}</button>`);
      $('#ls-go').onclick = () => skip ? send('/listen/done', { skip: true }, () => { S.step = 9; draw(); }) : nextStep();
      return;
    }
    show(`<section class="ls-card"><h2>답을 냈어요</h2><p>이제 종이를 뒤집어 뒷면을 하세요. 끝낸 것에 표시하면 정답이 열려요.</p>${check('w', '단어 6개를 확인했어요')}${check('t', '번호가 붙은 문장을 해석했어요')}</section><section class="ls-card"><p>내 답 <b>${[...S.rec.a].map(x => `${x}번`).join(', ')}</b> · 확신도 <b>${CONF[S.rec.c][1]}</b></p></section>`,
    `<button class="ls-btn" id="ls-go" ${S.chk.w && S.chk.t ? '' : 'disabled'}>정답 보기</button>`);
    bindChecks();
    $('#ls-go').onclick = () => send('/listen/open', {}, draw);
  }

  /* ---------- 3 빈칸 ---------- */
  const missed = () => S.gaps ? S.gaps.map((q, i) => q.done && (!q.ok || q.hint) ? i : -1).filter(i => i >= 0) : [];
  function gap() {
    const g = S.script.gaps[S.b], q = S.gaps[S.b], en = lineOf(g.s)[2], at = en.indexOf(g.a), last = S.b === S.gaps.length - 1, rate = S.script.speak.r || 1;
    const ask = { p: '들리는 말을 고르세요', w: '들리는 단어 하나를 쓰세요', c: '이어지는 소리를 통째로 쓰세요' }[g.k];
    const slot = q.done ? `<span class="ls-gap ${q.ok ? 'g' : 'b'}">${esc(g.a)}</span>` : `<span class="ls-gap" id="ls-gp">${g.k === 'p' && q.v ? esc(q.v) : '&nbsp;'}</span>`;
    const typed = gapNorm(q.v).split(' ').filter(Boolean), want = gapNorm(g.a).split(' ');
    const note = !q.done ? '' : q.ok ? `<div class="ls-cmp g">${q.hint ? '힌트를 보고 맞혔어요.' : '맞았어요.'}<br>${esc(g.w)}</div>`
      : `<div class="ls-cmp"><dl><dt>${g.k === 'p' ? '내가 고른 말' : '내가 쓴 말'}</dt><dd>${typed.length ? typed.map(w => want.includes(w) ? esc(w) : `<s>${esc(w)}</s>`).join(' ') : '없음'}</dd><dt>실제 말</dt><dd>${esc(g.a)}</dd></dl>${esc(g.w)} 위의 다시 듣기로 확인하세요.</div>`;
    show(`<section class="ls-card"><div class="ls-hd">${GAP_NAMES[g.k]}<span>${S.b + 1} / ${S.gaps.length}</span></div><button class="ls-say" id="ls-say">${ic('sound')}<b id="ls-sl">${q.done || q.n ? '다시 듣기' : '문장 듣기'}</b>${q.done ? '' : `<em aria-label="남은 횟수 ${3 - q.n}번">${[0, 1, 2].map(i => `<i class="${i < q.n ? 'u' : ''}"></i>`).join('')}</em>`}</button>
      <p class="en">${esc(en.slice(0, at))}${slot}${esc(en.slice(at + g.a.length))}</p>${q.done ? note : g.k === 'p' ? `<div class="ls-pick">${g.o.map(o => `<button data-o="${esc(o)}" class="${q.v === o ? 'on' : ''}">${esc(o)}</button>`).join('')}</div>` : `<input class="ls-inp" id="ls-in" aria-label="${ask}" placeholder="${ask}" maxlength="80" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done">`}<p class="ls-hint" id="ls-ht">${!q.done && q.hint ? `첫 글자 힌트: ${esc(gapHint(g.a))}` : ''}</p></section>`,
    `<button class="ls-btn" id="ls-go">${q.done ? (last ? '따라 말하기로' : '다음 빈칸') : '확인'}</button>`);
    const goBtn = $('#ls-go'), input = $('#ls-in'), say = $('#ls-say'), ready = () => { if (!q.done) goBtn.disabled = !(q.n && gapNorm(q.v)); };
    if (input) { input.value = q.v; input.oninput = () => { q.v = input.value; ready(); }; input.onkeydown = e => { if (e.key === 'Enter' && !goBtn.disabled) goBtn.click(); }; }
    $$('[data-o]').forEach(b => { b.onclick = () => { q.v = b.dataset.o; $$('[data-o]').forEach(x => x.classList.toggle('on', x === b)); $('#ls-gp').textContent = q.v; ready(); }; });
    const dots = () => say.querySelectorAll('em i').forEach((d, i) => { d.className = i < q.n ? 'u' : ''; }), out = () => !q.done && q.n >= 3;
    if (out()) { say.disabled = true; $('#ls-sl').textContent = '세 번 다 들었어요'; }
    say.onclick = () => {
      if (!q.done) { q.n++; dots(); }
      say.disabled = true; $('#ls-sl').textContent = '듣는 중'; ready();
      playLine(g.s, rate, null, failed => {
        if (!document.contains(say)) return;
        if (failed && !q.done) { q.n--; dots(); toast('소리를 켜지 못했어요. 한 번 더 눌러 주세요.'); }
        $('#ls-sl').textContent = out() ? '세 번 다 들었어요' : '다시 듣기'; say.disabled = out();
        if (out() && !q.hint && g.k !== 'p') { q.hint = true; $('#ls-ht').textContent = `첫 글자 힌트: ${gapHint(g.a)}`; }
        ready();
      });
    };
    goBtn.onclick = () => {
      hush();
      if (!q.done) { q.done = true; q.ok = gapOk(q.v, g.a); return draw(); }
      if (last) nextStep(); else { S.b++; draw(); }
    };
    ready();
  }

  /* ---------- 4 따라 말하기 ---------- */
  function speak() {
    const P = S.script.speak, mode = P.m[S.m], linesFor = m => m === 4 ? P.rec : P.s, ls = linesFor(mode), n = ls[S.k], [, , en, ko] = lineOf(n), key = `${mode}-${n}`, ph = S.ph, rate = P.r || 1;
    const lastLine = S.k === ls.length - 1, lastMode = S.m === P.m.length - 1, done = !!S.md[key], at = S;
    const tabs = P.m.length > 1 ? `<div class="ls-md">${P.m.map((x, i) => `<button data-m="${i}" class="${i === S.m ? 'on' : linesFor(x).every(y => S.md[`${x}-${y}`]) ? 'ok' : ''}">${SPEAK_NAMES[x]}</button>`).join('')}</div>` : '';
    const head = `<div class="ls-hd">${SPEAK_NAMES[mode]}<span>${S.k + 1} / ${ls.length}${rate > 1 ? ` · ${rate}배속` : ''}</span></div>`;
    const set = x => { if (S !== at || S.step !== 4) return; S.ph = x; redraw(); };
    const next = () => { hush(); if (!lastLine) S.k++; else if (!lastMode) { S.m++; S.k = 0; } else return nextStep(); draw(); };
    if (mode < 4) {
      const TXT = { 1: { '': '한 문장을 듣고, 멈추면 따라 말하세요.', play: '듣는 중', talk: '지금 따라 말하세요' }, 2: { '': '대본을 보며 소리와 함께 말하세요.', ready: '곧 시작해요', play: '함께 말하세요' }, 3: { '': '대본 없이 소리와 함께 말하세요.', ready: '곧 시작해요', play: '함께 말하세요' } }[mode];
      show(`${tabs}<section class="ls-card">${head}<div class="ls-cue">${mode === 3 ? `<small>대본은 가렸어요. 뜻을 보고 말하세요.</small><p class="ko">${esc(ko)}</p>` : `<p class="en">${esc(en)}</p>`}</div><div class="ls-bar ${ph === 'talk' ? 't' : ''}"><i id="ls-br"></i></div><div class="ls-now ${ph === 'talk' ? 't' : ''}" role="status">${done && !ph ? '끝까지 했어요. 어려우면 한 번 더 하세요.' : TXT[ph]}</div>${done && !ph ? '<div class="ls-two one"><button id="ls-more">한 번 더</button></div>' : ''}</section>`,
        `<button class="ls-btn" id="ls-go" ${ph ? 'disabled' : ''}>${ph ? TXT[ph] : !done ? '시작하기' : !lastLine ? '다음 문장' : !lastMode ? `${SPEAK_NAMES[P.m[S.m + 1]]} 하러 가기` : '다시 듣기로'}</button>`);
      const fine = () => { at.md[key] = true; set(''); }, fail = () => { toast('소리를 켜지 못했어요. 한 번 더 눌러 주세요.'); set(''); };
      const run = () => mode === 1
        ? (set('play'), playLine(n, rate, bar, bad => { if (bad) return fail(); set('talk'); countdown(lineLen(n) * 1.4, bar, fine); }))
        : (set('ready'), unlock(au), countdown(1.2, () => {}, () => { set('play'); playLine(n, rate, bar, bad => bad ? fail() : fine()); }));
      $('#ls-go').onclick = () => done ? next() : run();
      const more = $('#ls-more'); if (more) more.onclick = run;
    } else {
      const mineUrl = S.recs[n], F = S.slf[n] ||= {}, full = SELF_CHECKS.every((_, i) => F[i]);
      show(`${tabs}<section class="ls-card">${head}<p class="en" style="margin-top:0">${esc(en)}</p><div class="ls-two"><button id="ls-or" ${ph ? 'disabled' : ''}>${ph === 'or' ? '듣는 중' : '원음 듣기'}</button><button id="ls-rc" class="rec ${ph === 'rec' ? 'on' : ''}" ${ph && ph !== 'rec' ? 'disabled' : ''}>${ph === 'rec' ? '녹음 끝내기' : mineUrl && mineUrl !== 'no' ? '다시 녹음하기' : '녹음하기'}</button></div>${mineUrl === 'no' ? '<p class="ls-hint">마이크를 쓸 수 없어요. 소리 내어 말한 뒤 아래에 표시하세요.</p>' : `<div class="ls-two one"><button id="ls-cp" ${mineUrl && !ph ? '' : 'disabled'}>${ph === 'cp' ? '원음 다음에 내 녹음이 나와요' : '원음과 내 녹음 이어 듣기'}</button></div>`}</section>${mineUrl ? `<section class="ls-card"><h2>원음과 비슷했나요?</h2>${SELF_CHECKS.map((x, i) => `<div class="ls-self">${x}<button data-f="${i}o" class="${F[i] === 'o' ? 'on' : ''}">비슷해요</button><button data-f="${i}x" class="${F[i] === 'x' ? 'on' : ''}">달라요</button></div>`).join('')}</section>` : '<section class="ls-card"><p>녹음은 이 기기에만 있고, 선생님이나 서버로 보내지 않아요.</p></section>'}`,
      `<button class="ls-btn" id="ls-go" ${full && !ph ? '' : 'disabled'}>${!mineUrl ? '녹음을 먼저 하세요' : !full ? '비교한 결과를 고르세요' : !lastLine ? '다음 문장' : !lastMode ? `${SPEAK_NAMES[P.m[S.m + 1]]} 하러 가기` : '다시 듣기로'}</button>`);
      $('#ls-go').onclick = () => { S.md[key] = true; next(); };
      $('#ls-or').onclick = () => { set('or'); playLine(n, rate, null, () => set('')); };
      $$('[data-f]').forEach(b => { b.onclick = () => { S.slf[n][b.dataset.f[0]] = b.dataset.f[1]; redraw(); }; });
      $('#ls-rc').onclick = async () => {
        if (S.ph === 'rec') { recorder?.stop(); return; }
        const b = $('#ls-rc'), place = `${S.m}-${S.k}`; b.disabled = true;
        let stream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); if (typeof MediaRecorder === 'undefined') throw 0; }
        catch { stream?.getTracks().forEach(x => x.stop()); at.recs[n] = 'no'; return set(''); }
        if (S !== at || S.step !== 4 || S.ph || place !== `${S.m}-${S.k}`) { stream.getTracks().forEach(x => x.stop()); return; }
        const chunks = [];
        let r;
        try { r = new MediaRecorder(stream); r.start(); }
        catch { stream.getTracks().forEach(x => x.stop()); at.recs[n] = 'no'; return set(''); }
        recorder = r;
        r.ondataavailable = e => chunks.push(e.data);
        r.onstop = () => {
          stream.getTracks().forEach(x => x.stop());
          if (r.drop) return;
          if (at.recs[n] && at.recs[n] !== 'no') URL.revokeObjectURL(at.recs[n]);
          at.recs[n] = URL.createObjectURL(new Blob(chunks, { type: r.mimeType })); at.slf[n] = {}; set('');
        };
        set('rec');
      };
      const cp = $('#ls-cp');
      if (cp) cp.onclick = () => {
        const bad = () => { mine = null; toast('소리를 켜지 못했어요. 한 번 더 눌러 주세요.'); set(''); };
        voice.src = at.recs[n]; unlock(voice); set('cp');
        playLine(n, rate, null, failed => {
          if (S !== at || S.ph !== 'cp') return;
          if (failed) return bad();
          mine = voice; voice.currentTime = 0; voice.onended = () => { mine = null; set(''); };
          voice.play().catch(bad);
        });
      };
    }
    $$('[data-m]').forEach(b => { b.onclick = () => { hush(); S.m = Number(b.dataset.m); S.k = 0; draw(); }; });
  }

  /* ---------- 대본 자료가 없는 문항: 멈추고 되감으며 ---------- */
  const player = () => `<div class="ls-bar"><i id="ls-br"></i></div><div class="ls-ctl"><button id="ls-rw">${ic('rew')}5초 전으로</button><button class="m" id="ls-tg">${ic(au.paused ? 'play' : 'pause')}${au.paused ? '듣기' : '멈춤'}</button></div>`;
  function bindPlayer() {
    $('#ls-rw').onclick = () => { au.currentTime = Math.max(0, au.currentTime - 5); };
    $('#ls-tg').onclick = () => { if (au.paused) au.play().then(redraw, () => toast('소리를 켜지 못했어요. 한 번 더 눌러 주세요.')); else { au.pause(); redraw(); } };
    bar(Math.min(1, au.currentTime / (au.duration || 1)));
  }
  function playerStep({ title, text, checks, foot, next }) {
    show(`<section class="ls-card"><h2>${title}</h2><p>${text}</p>${player()}</section><section class="ls-card"><h2>종이에 하기</h2>${checks.map(([id, label]) => check(id, label)).join('')}</section>`,
      `<button class="ls-btn" id="ls-go" ${checks.every(([id]) => S.chk[id]) ? '' : 'disabled'}>${foot}</button>`);
    bindPlayer(); bindChecks(); $('#ls-go').onclick = next;
  }
  const paperStep = () => playerStep({ title: '빈칸을 받아쓰세요', text: '종이 앞면 3번의 빈칸이 나오는 곳만 멈추고 다시 들으세요.', checks: [['d', '빈칸을 다 채웠어요']], foot: '따라 말하기로', next: nextStep });
  const freeSpeak = () => playerStep({ title: '따라 말하기', text: '한 문장씩 멈추고 따라 말한 뒤, 대본을 보며 소리와 함께 말하세요.', checks: [['s1', '멈추고 따라 말했어요'], ['s2', '소리와 함께 말했어요']], foot: '다시 듣기로', next: nextStep });

  /* ---------- 5 다시 듣기 ---------- */
  function again() {
    const see = S.set.lv === 1;
    playerStep({
      title: see ? '대본을 보며 다시 듣기' : '대본을 덮고 다시 듣기',
      text: see ? '뒷면 대본을 눈으로 따라가며 들으세요. 다 들은 뒤 앞면 질문에 답을 쓰세요.' : '종이 앞면을 보세요. 끝까지 들은 뒤 아래쪽 질문에 답을 쓰세요.',
      checks: [['q', '질문 3개에 답을 썼어요']], foot: `${S.item.label} 끝내기`,
      next: () => { hush(); const bad = SELF_CHECKS.map((_, i) => i).filter(i => Object.values(S.slf).some(f => f[i] === 'x')); send('/listen/done', { missed: missed(), self: bad }, () => { S.step = 9; S.again = false; draw(); }); }
    });
  }
  function finish() {
    const item = { n: S.item.n, k: S.answer }, rs = [...S.answer].map((_, i) => resultOf(item, S.rec, i)), names = { O: '맞음', G: '찍음', X: '틀림' };
    const m = S.rec.m || [], words = S.script ? m.map(i => S.script.gaps[i]?.a).filter(Boolean) : [], skip = skipRest();
    show(`<section class="ls-card ls-done"><div class="mk">${ic('check')}</div><h2>${S.item.label}을 끝냈어요</h2><p>${skip ? '다음 문항으로 넘어가세요.' : '내일 이 장을 5분만 복습하세요.'}</p><div class="ls-sum"><div><b>${rs.map(r => names[r]).join(' · ')}</b><span>풀기</span></div>${S.item.gaps && !skip ? `<div><b>${S.item.gaps - m.length} / ${S.item.gaps}</b><span>힌트 없이 맞힌 빈칸</span></div>` : ''}</div></section>${words.length ? `<section class="ls-card"><h2>내일 다시 들을 말</h2><p>${words.map(esc).join(', ')}</p></section>` : ''}`,
      `<button class="ls-btn" id="ls-go">다른 문항 보기</button><button class="ls-btn line" id="ls-ag">한 번 더 연습하기</button>`);
    $('#ls-go').onclick = list;
    // 다시 연습은 3번부터. 처음 낸 답과 기록은 바뀌지 않는다.
    $('#ls-ag').onclick = () => { freeRecs(S); Object.assign(S, { again: true, chk: {}, b: 0, m: 0, k: 0, md: {}, slf: {}, recs: {}, gaps: S.script ? freshGaps(S) : null, step: steps()[2][0] }); au.currentTime = 0; draw(); };
  }

  if (go) await open(go.set, go.n); else await list();
}
