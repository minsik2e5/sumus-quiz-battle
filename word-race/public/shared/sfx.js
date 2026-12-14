// sfx.js — 말랑 워드 레이스 소리 (빔 + 폰 공용). 파일 없이 전부 WebAudio 로 합성한다. [원본 소리 · 저작권 걱정 없음]
//
//  효과음  sfx.play(name, opts?)
//    join tick go correct correct2 wrong low reveal rankup combo bossHit bossKo boost finalLap bell out fanfare lose whoosh pop crack fall land step jump
//    (예전 이름도 그대로: tock count crown item drum  → 아래 ALIAS / 전용 소리)
//    opts: { vol: 0~1.5 소리 크기 배율, n: tick 3/2/1 · combo 횟수, streak: correct2 연속 정답 수, pitch: pop 음높이 배율 }
//  배경음  sfx.bgm('lobby' | 'game' | 'climax' | 'podium' | null)   (옛 이름 'question' = 'game')
//          sfx.bgmDuck(true)  문제 읽는 동안 더 조용히, false 로 되돌림
//  조절    sfx.setMuted(b) · sfx.setVolume(0~1) · sfx.setBgmOn(b) · sfx.muted / .volume / .bgmOn / .unlocked
//          sfx.configure({ volume, muted, bgm })  → 저장된 값이 없을 때만 쓰는 기본값 (폰: 배경음 꺼짐)
//          sfx.onChange(fn)  상태가 바뀔 때 부름 (화면의 소리 버튼을 맞추는 데 쓴다)
//  설정은 localStorage(wr.sfx.*)에 저장. 첫 터치/클릭 전에는 AudioContext 를 만들지도, 소리를 내지도 않는다 (자동재생 없음).
//  가볍게: AudioContext 하나만 · 동시에 울리는 소리 수 제한 · 끝난 노드는 바로 끊어서 풀어 준다.

const KEY = { muted: 'wr.sfx.muted', vol: 'wr.sfx.vol', bgm: 'wr.sfx.bgm' };
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 */ } },
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const PENT = [0, 2, 4, 7, 9];                            // 장조 5음 (어떻게 쳐도 어울림)
const pent = k => PENT[k % 5] + 12 * Math.floor(k / 5);

// ---------------------------------------------------------------- 상태
let ctx = null, G = null, unlocked = false, primed = false;
const stored = { muted: ls.get(KEY.muted), vol: ls.get(KEY.vol), bgm: ls.get(KEY.bgm) };
let muted = stored.muted === '1';
let volume = stored.vol != null && isFinite(parseFloat(stored.vol)) ? clamp(parseFloat(stored.vol), 0, 1) : .8;
let bgmOn = stored.bgm !== '0';
let wantBgm = null, ducked = false, tempoMult = 1, listeners = [];
const lite = (() => { try { return (navigator.hardwareConcurrency || 4) <= 2; } catch (e) { return false; } })();   // 오래된 폰: 울림(리버브) 생략
const MASTER_MAX = .9;
const levelOf = (v, m) => (m ? 0 : MASTER_MAX * Math.pow(clamp(v, 0, 1), 1.6));
const emit = () => { for (const f of listeners) { try { f({ muted, volume, bgmOn }); } catch (e) { /* */ } } };

// ---------------------------------------------------------------- 그래프 (실제 재생과 오프라인 측정이 같은 걸 쓴다)
function makeIR(C, sec = .85) {          // 난수를 고정해서 매번 똑같은 울림 (측정·재생이 같아진다)
  const n = Math.floor(C.sampleRate * sec), b = C.createBuffer(2, n, C.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), r = rng(9001 + ch * 17); let lp = 0;
    for (let i = 0; i < n; i++) { lp += ((r() * 2 - 1) - lp) * .45; d[i] = lp * Math.pow(1 - i / n, 3.2) * Math.min(1, i / 80); }
  }
  return b;
}
function buildGraph(C, { volume: vol = 1, lite: lt = false, seed = 777 } = {}) {
  const g = { C, active: 0, made: 0, ended: 0, lite: lt };
  const comp = C.createDynamicsCompressor();      // 겹쳐도 깨지지 않게 막아 주는 리미터 역할
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 8; comp.attack.value = .003; comp.release.value = .2;
  g.master = C.createGain(); g.master.gain.value = levelOf(vol, false);
  g.sfx = C.createGain(); g.sfx.gain.value = 1;
  g.music = C.createGain(); g.music.gain.value = 1;          // 문제 읽을 때 낮추는 용도
  g.duck = C.createGain(); g.duck.gain.value = 1;            // 큰 효과음이 나올 때 잠깐 낮추는 용도
  const mlp = C.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 4200; mlp.Q.value = .4;   // 배경음은 부드럽게
  g.duck.connect(g.music); g.music.connect(mlp); mlp.connect(g.master);
  g.sfx.connect(g.master); g.master.connect(comp); comp.connect(C.destination);
  const nb = C.createBuffer(1, C.sampleRate, C.sampleRate), d = nb.getChannelData(0);
  const nr = rng(seed); for (let i = 0; i < d.length; i++) d[i] = nr() * 2 - 1;
  g.noise = nb;
  // wet: 울림이 살짝 섞이는 길 (종소리·반짝임). 울림 없는 폰에서는 그냥 dry.
  g.wet = C.createGain(); g.wet.connect(g.sfx);
  if (!lt) {
    const conv = C.createConvolver(); conv.buffer = makeIR(C);
    const send = C.createGain(); send.gain.value = .42;
    g.wet.connect(send); send.connect(conv); conv.connect(g.sfx);
  }
  return g;
}

// ---------------------------------------------------------------- 소리 재료 (모두 끝나면 노드를 끊는다)
function track(g, src, nodes) {
  g.active++; g.made++;
  src.onended = () => { g.active--; g.ended++; for (const n of nodes) { try { n.disconnect(); } catch (e) { /* */ } } };
}
// 톤: f(→f2 로 미끄러짐) · type · dur · vol · atk · lp(저역통과) · rel(끝에서 서서히 줄어드는 시간: 패드용)
function osc(g, t, o) {
  const C = g.C, s = C.createOscillator(), a = C.createGain(), nodes = [s, a];
  s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t);
  if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || o.dur * .9));
  if (o.det) s.detune.value = o.det;
  let head = s;
  if (o.lp) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || .5; s.connect(f); head = f; nodes.push(f); }
  head.connect(a); a.gain.value = .0001;                 // 시작 순간 1 로 새는 딸깍 소리 방지
  const end = t + o.dur, atk = o.atk == null ? .006 : o.atk, v = Math.max(o.vol, .0002);
  a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(v, t + atk);
  if (o.rel) { a.gain.setValueAtTime(v, Math.max(t + atk, end - o.rel)); }
  a.gain.exponentialRampToValueAtTime(.0001, end);
  a.connect(o.dest || g.sfx);
  s.start(t); s.stop(end + .03); track(g, s, nodes);
}
// 잡음: type(필터 종류) · f(→f2) · q · atk(커지는 시간) · dur
function nz(g, t, o) {
  const C = g.C, s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(), nodes = [s, f, a];
  s.buffer = g.noise; s.loop = true;
  f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 2000, t); f.Q.value = o.q || 1;
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
  s.connect(f); f.connect(a); a.gain.value = .0001;
  const end = t + o.dur, atk = o.atk == null ? .004 : o.atk;
  a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(Math.max(o.vol, .0002), t + atk); a.gain.exponentialRampToValueAtTime(.0001, end);
  a.connect(o.dest || g.sfx);
  s.start(t, ((t * 7.31) % 1) * .5); s.stop(end + .03); track(g, s, nodes);
}
// 잡음 하나로 북 롤: 소리 하나에 볼륨만 여러 번 (노드를 아낀다)
function roll(g, t, o) {
  const C = g.C, s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(), nodes = [s, f, a];
  s.buffer = g.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = o.f || 1700; f.Q.value = .8; s.connect(f); f.connect(a); a.gain.value = .0001;
  a.gain.setValueAtTime(.0001, t);
  for (let i = 0; i < o.n; i++) {
    const ti = t + i * o.gap, v = o.v0 + (o.v1 - o.v0) * (i / (o.n - 1));
    a.gain.setValueAtTime(.0001, ti); a.gain.linearRampToValueAtTime(v, ti + .006); a.gain.exponentialRampToValueAtTime(.0001, ti + o.gap * .9);
  }
  a.connect(o.dest || g.sfx);
  const end = t + o.n * o.gap; s.start(t); s.stop(end + .05); track(g, s, nodes);
}
// 종·반짝: 기본음 + 높은 배음(짧게)
const chime = (g, t, f, vol, dur, dest) => {
  osc(g, t, { f, dur, vol, atk: .004, dest });
  if (f * 2.76 < 9000) osc(g, t, { f: f * 2.76, dur: dur * .3, vol: vol * .2, atk: .003, dest });   // 너무 높은 배음은 쓰지 않는다 (귀 아픔 방지)
};
// 말랑 마림바: 기본음 + 4배음(아주 짧게)
const mallet = (g, t, f, vol, dur, dest) => {
  osc(g, t, { f, dur, vol, atk: .003, dest });
  if (f * 4 < 9000) osc(g, t, { f: f * 4, dur: .07, vol: vol * .22, atk: .002, dest });
};
const thump = (g, t, vol, dur = .16, f = 130, f2 = 48, dest) => osc(g, t, { f, f2, dur, vol, atk: .003, dest });

// ---------------------------------------------------------------- 효과음 (t = 시작 시각, p.V = 소리 크기 배율)
const R = {
  join(g, t, p) {      // 친구 입장: 도-솔 올라가는 통통
    const r = 1 + (Math.random() - .5) * .05, W = g.wet;
    chime(g, t, 659.3 * r, .2 * p.V, .22, W); chime(g, t + .075, 987.8 * r, .22 * p.V, .4, W);
  },
  pop(g, t, p) {       // 작은 UI: 말랑 톡
    const r = p.pitch || (1 + (Math.random() - .5) * .08);
    osc(g, t, { f: 470 * r, f2: 860 * r, dur: .08, vol: .3 * p.V, atk: .003 });
    nz(g, t, { dur: .025, vol: .035 * p.V, f: 2600, q: 1.2 });
  },
  tick(g, t, p) {      // 카운트다운: n 3→2→1 올라감 (도·미·솔)
    const f = p.n === 3 ? 523.3 : p.n === 2 ? 659.3 : p.n === 1 ? 784 : 622;
    osc(g, t, { f, dur: .13, vol: .32 * p.V, atk: .002, type: 'triangle' });
    osc(g, t, { f: f * 2, dur: .05, vol: .06 * p.V, atk: .002 });
    nz(g, t, { dur: .015, vol: .03 * p.V, f: 3000, q: 2 });
  },
  tock(g, t, p) {      // 옛 이름: 낮은 똑
    osc(g, t, { f: 392, dur: .1, vol: .24 * p.V, atk: .002, type: 'triangle' });
    osc(g, t, { f: 784, dur: .04, vol: .05 * p.V, atk: .002 });
  },
  go(g, t, p) {        // 출발!: 위로 솟는 4음 + 환한 화음
    const W = g.wet;
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => chime(g, t + i * .07, f, .17 * p.V, .45, W));
    [1046.5, 1318.5, 1568].forEach(f => osc(g, t + .27, { f, dur: .9, vol: .07 * p.V, atk: .01, dest: W }));
    nz(g, t, { dur: .4, vol: .05 * p.V, f: 500, f2: 2800, atk: .2, q: .7 });
  },
  correct(g, t, p) {   // 정답: 도 → 솔 (맑은 두 음)
    const W = g.wet;
    chime(g, t, 1046.5, .2 * p.V, .35, W); chime(g, t + .09, 1568, .22 * p.V, .75, W);
  },
  correct2(g, t, p) {  // 연속 정답: 점점 높아지고 반짝이가 늘어난다
    const s = clamp(p.streak || 2, 2, 12), k = s - 2, W = g.wet;
    const base = 72 + pent(Math.min(k, 7));                       // C5 에서 시작해 한 칸씩 위로
    chime(g, t, mtof(base + 12), .19 * p.V, .35, W); chime(g, t + .09, mtof(base + 19), .21 * p.V, .8, W);
    const n = Math.min(2 + Math.floor(k / 2), 5);                  // 반짝이 개수
    for (let i = 0; i < n; i++) chime(g, t + .2 + i * .045, mtof(Math.min(base + 24 + pent(i), 100)), .07 * p.V, .35, W);
    if (s >= 5) nz(g, t + .18, { type: 'highpass', f: 6000, dur: .4, vol: .02 * p.V, atk: .05 });
  },
  wrong(g, t, p) {     // 오답: 부드럽게 내려오는 두 음 (거칠지 않게)
    osc(g, t, { f: 392, f2: 370, dur: .16, vol: .2 * p.V, atk: .012, lp: 1100, type: 'triangle' });
    osc(g, t + .15, { f: 330, f2: 262, dur: .4, vol: .2 * p.V, atk: .012, lp: 900, type: 'triangle' });
    osc(g, t, { f: 196, dur: .5, vol: .05 * p.V, atk: .02 });
  },
  low(g, t, p) {       // 시간 얼마 안 남음: 콩콩 두근
    thump(g, t, .26 * p.V, .13, 230, 120);
    osc(g, t, { f: 460, dur: .06, vol: .06 * p.V, atk: .003, type: 'triangle' });
    thump(g, t + .17, .18 * p.V, .12, 210, 110);
  },
  reveal(g, t, p) {    // 정답 공개: 슈우욱 올라가다 딩
    nz(g, t, { dur: .4, vol: .13 * p.V, f: 350, f2: 2600, atk: .3, q: .8 });
    chime(g, t + .36, 1568, .19 * p.V, .9, g.wet); chime(g, t + .39, 2349, .07 * p.V, .6, g.wet);
  },
  rankup(g, t, p) {    // 순위 상승: 반짝반짝 올라가기
    [76, 79, 84, 88].forEach((m, i) => { osc(g, t + i * .06, { f: mtof(m), dur: .2, vol: .13 * p.V, atk: .004, type: 'triangle', dest: g.wet }); osc(g, t + i * .06, { f: mtof(m + 12), dur: .12, vol: .04 * p.V, dest: g.wet }); });
    chime(g, t + .26, mtof(88), .13 * p.V, 1, g.wet);
    osc(g, t, { f: 600, f2: 1800, dur: .3, vol: .035 * p.V, atk: .02 });
  },
  combo(g, t, p) {     // 콤보: 쿵 + 힘차게 올라가는 두 음 (p.n 이 클수록 높게)
    const sh = Math.pow(2, clamp((p.n || 2) - 2, 0, 6) / 12);
    thump(g, t, .22 * p.V, .18, 220, 90);
    chime(g, t, 784 * sh, .15 * p.V, .35, g.wet); chime(g, t + .08, 1174.7 * sh, .18 * p.V, .6, g.wet);
    nz(g, t + .05, { type: 'highpass', f: 5500, dur: .3, vol: .02 * p.V, atk: .03 });
  },
  bossHit(g, t, p) {   // 보스 맞음: 통! + 별빛 톡
    osc(g, t, { f: 260, f2: 70, dur: .22, vol: .3 * p.V, atk: .003 });
    nz(g, t, { type: 'lowpass', f: 1800, f2: 400, dur: .14, vol: .12 * p.V, q: .5 });
    chime(g, t + .02, 1320, .06 * p.V, .22, g.wet);
  },
  bossKo(g, t, p) {    // 보스 쓰러짐: 쿵 → 휘이이 내려감 → 반짝 화음
    R.bossHit(g, t, p);
    osc(g, t + .1, { f: 620, f2: 70, dur: .8, vol: .16 * p.V, atk: .02, lp: 1800 });
    nz(g, t + .1, { type: 'lowpass', f: 3000, f2: 300, dur: .7, vol: .09 * p.V, atk: .05, q: .5 });
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => chime(g, t + .55 + i * .06, f, .11 * p.V, .9, g.wet));
    [523.3, 659.3, 784].forEach(f => osc(g, t + .6, { f, dur: 1.3, vol: .05 * p.V, atk: .03, dest: g.wet }));
  },
  boost(g, t, p) {     // 부스트: 슈웅 가속 + 딩
    nz(g, t, { dur: .5, vol: .12 * p.V, f: 500, f2: 3200, atk: .22, q: .8 });
    osc(g, t, { f: 280, f2: 900, dur: .42, vol: .1 * p.V, atk: .03, lp: 2400, type: 'triangle' });
    chime(g, t + .36, 880, .12 * p.V, .5, g.wet); chime(g, t + .42, 1318.5, .13 * p.V, .7, g.wet);
  },
  finalLap(g, t, p) {  // 마지막 바퀴·마지막 문제: 둥둥둥 올라가며 환하게
    [784, 987.8, 1174.7].forEach((f, i) => mallet(g, t + i * .14, f, .17 * p.V, .32, g.wet));
    [784, 987.8, 1174.7, 1568].forEach(f => osc(g, t + .45, { f, dur: 1.1, vol: .06 * p.V, atk: .02, dest: g.wet }));
    osc(g, t, { f: 196, dur: 1.3, vol: .06 * p.V, atk: .3, rel: .5 });
    nz(g, t + .4, { type: 'highpass', f: 6000, dur: .6, vol: .02 * p.V, atk: .1 });
  },
  bell(g, t, p) {      // 골든벨!: 맑고 오래 울리는 종
    const base = 523.3, W = g.wet;
    const strike = (ts, v) => [[1, 1, 2.4], [2, .55, 1.6], [2.4, .35, 1.2], [3, .3, 1], [4.07, .16, .6], [5.4, .07, .4]]
      .forEach(([r, a, d]) => osc(g, ts, { f: base * r, dur: d, vol: .17 * a * v * p.V, atk: .003, dest: W }));
    strike(t, 1); strike(t + .42, .7);
  },
  out(g, t, p) {       // 탈락: 한숨처럼 천천히 내려옴 (아프지 않게)
    osc(g, t, { f: 440, f2: 196, dur: .7, vol: .19 * p.V, atk: .03, lp: 1000, type: 'triangle', dest: g.wet });
    nz(g, t, { type: 'lowpass', f: 900, dur: .45, vol: .02 * p.V, atk: .08, q: .4 });
  },
  fanfare(g, t, p) {   // 우승: 부드러운 금관 느낌 + 반짝
    const br = (m, s, d, v) => [-7, 7].forEach(c => osc(g, t + s, { f: mtof(m), type: 'sawtooth', det: c, dur: d, vol: v * p.V, atk: .03, lp: 1500, q: .6, dest: g.wet }));
    br(72, 0, .16, .05); br(76, .14, .16, .05); br(79, .28, .16, .05); br(84, .42, .55, .06);
    [72, 76, 79, 84].forEach(m => br(m, 1.05, 1.15, .045));
    [2093, 2637, 3136].forEach((f, i) => chime(g, t + 1.05 + i * .06, f, .06 * p.V, .9, g.wet));
    thump(g, t + 1.05, .26 * p.V, .22, 120, 45);
  },
  lose(g, t, p) {      // 아쉬움: 다정하게 내려오는 세 음 (괜찮아~)
    [659.3, 587.3, 523.3].forEach((f, i) => mallet(g, t + i * .22, f, .14 * p.V, i === 2 ? 1.1 : .4, g.wet));
    [261.6, 329.6].forEach(f => osc(g, t + .45, { f, dur: 1.3, vol: .05 * p.V, atk: .08, dest: g.wet }));
  },
  whoosh(g, t, p) {    // 화면 전환: 부드러운 바람
    nz(g, t, { dur: .42, vol: .17 * p.V, f: 350, f2: 2400, atk: .16, q: .8 });
  },
  crack(g, t, p) {     // 사라지는 땅: 타일이 갈라지는 소리 (딱, 사각사각 — 날카롭지 않게)
    nz(g, t, { type: 'bandpass', f: 3200, f2: 1500, dur: .09, vol: .14 * p.V, atk: .002, q: 1.4 });
    thump(g, t, .1 * p.V, .06, 300, 150);
    nz(g, t + .07, { type: 'highpass', f: 5200, dur: .12, vol: .05 * p.V, atk: .004 });
    nz(g, t + .15, { type: 'bandpass', f: 2600, f2: 1800, dur: .08, vol: .08 * p.V, atk: .002, q: 1.6 });
  },
  step(g, t, p) {      // 땅 없애기: 발소리 (아주 작은 톡)
    thump(g, t, .07 * p.V, .05, 260, 150);
    nz(g, t, { type: 'bandpass', f: 2400, f2: 1800, dur: .04, vol: .03 * p.V, atk: .002, q: 1.2 });
  },
  jump(g, t, p) {      // 땅 없애기: 점프 (뿅 — 위로 휙)
    osc(g, t, { f: 330, f2: 740, dur: .2, vol: .11 * p.V, atk: .008, lp: 2200, type: 'triangle', glide: .16 });
    nz(g, t, { type: 'bandpass', f: 900, f2: 2600, dur: .16, vol: .035 * p.V, atk: .02, q: .8 });
  },
  fall(g, t, p) {      // 떨어지는 소리: 피융~ 내려가다 쿵 (무섭지 않게 귀엽게)
    osc(g, t, { f: 760, f2: 170, dur: .55, vol: .15 * p.V, atk: .02, lp: 1700, type: 'triangle', glide: .5 });
    nz(g, t, { type: 'bandpass', f: 1800, f2: 400, dur: .5, vol: .05 * p.V, atk: .1, q: .7 });
    thump(g, t + .5, .2 * p.V, .16, 130, 50);
  },
  land(g, t, p) {      // 착지: 폭신한 쿵
    thump(g, t, .22 * p.V, .13, 190, 70);
    nz(g, t, { type: 'lowpass', f: 1200, dur: .12, vol: .06 * p.V, atk: .003, q: .5 });
    chime(g, t + .04, 880, .03 * p.V, .25, g.wet);
  },
  item(g, t, p) {      // 옛 이름: 아이템 반짝 (위에서 아래로 흩뿌림)
    for (let i = 0; i < 6; i++) chime(g, t + i * .04, mtof(100 - pent(i + 2) + 0), .07 * p.V, .35, g.wet);
    nz(g, t, { type: 'highpass', f: 6500, dur: .4, vol: .02 * p.V, atk: .03 });
  },
  drum(g, t, p) {      // 옛 이름: 두구두구 → 쿵 (시상식)
    roll(g, t, { n: 38, gap: .05, v0: .015, v1: .13 * p.V, f: 1700 });
    const e = t + 1.9;
    thump(g, e, .3 * p.V, .26, 150, 48);
    nz(g, e, { type: 'highpass', f: 4500, dur: .9, vol: .07 * p.V, atk: .004 });
    chime(g, e + .02, 1046.5, .1 * p.V, 1, g.wet);
  },
};
// 옛 이름 → 새 소리
const ALIAS = { count: ['tick', { n: 2 }], crown: ['rankup'], tap: ['pop'], select: ['pop'] };
// 이름 · 같은 소리 최소 간격(ms) · 중요도(0 낮음: 바쁘면 건너뜀) · 크기
const DEF = {
  join: [90, 1, 1], pop: [55, 0, 1], tick: [120, 0, 1], tock: [120, 0, 1], go: [250, 2, 1],
  correct: [80, 1, 1], correct2: [80, 1, 1], wrong: [80, 1, 1], low: [200, 0, 1], reveal: [200, 1, 1],
  rankup: [200, 1, 1], combo: [150, 1, 1], bossHit: [90, 1, 1], bossKo: [400, 2, 1], boost: [200, 1, 1],
  finalLap: [400, 2, 1], bell: [400, 2, 1], out: [200, 1, 1], fanfare: [600, 2, 1], lose: [400, 2, 1],
  whoosh: [150, 0, 1], item: [150, 1, 1], drum: [800, 2, 1], crack: [70, 1, 1.9], fall: [120, 1, 1], land: [80, 1, 1.6], step: [90, 0, 1], jump: [120, 1, 1],
};
const PUBLIC = ['join', 'tick', 'go', 'correct', 'correct2', 'wrong', 'low', 'reveal', 'rankup', 'combo', 'bossHit', 'bossKo', 'boost', 'finalLap', 'bell', 'out', 'fanfare', 'lose', 'whoosh', 'pop', 'crack', 'fall', 'land', 'step', 'jump'];
const NAMES = [...PUBLIC, 'tock', 'count', 'crown', 'item', 'drum'];
const MAX_ACTIVE = 64, LOAD_CUT = [34, 52, 72];       // 중요도별로, 이 수보다 많이 울리는 중이면 건너뜀
const lastAt = {};

function fire(g, name, opts, t) {                      // 실제로 소리 내기 (재생·측정 공용)
  let o = opts || {};
  if (ALIAS[name]) { o = { ...ALIAS[name][1], ...o }; name = ALIAS[name][0]; }
  const fn = R[name]; if (!fn) return false;
  const p = { ...o, V: clamp(o.vol == null ? 1 : +o.vol, 0, 1.6) * DEF[name][2] };
  fn(g, t, p); return DEF[name][1] === 2 ? 'big' : true;
}

// ---------------------------------------------------------------- 배경음 (아주 가볍게: 한 번에 몇 개 음만)
// step(g, s, t, d, ex): s = 16분음표 번호, t = 시각, d = 이 곡의 볼륨 노드, ex.rnd() = 곡마다 고정된 난수
const pluck = (g, t, f, v, d) => { osc(g, t, { f, dur: .55, vol: v, atk: .004, dest: d }); osc(g, t, { f: f * 2, dur: .1, vol: v * .25, atk: .003, dest: d }); };
const kick = (g, t, v, d) => osc(g, t, { f: 110, f2: 46, dur: .14, vol: v, atk: .003, dest: d });
const hat = (g, t, v, d) => nz(g, t, { type: 'highpass', f: 7000, dur: .03, vol: v, dest: d });
const LOB = [{ r: 48, iv: [0, 4, 7, 11] }, { r: 45, iv: [0, 3, 7, 10] }, { r: 41, iv: [0, 4, 7, 11] }, { r: 43, iv: [0, 4, 7, 9] }];
const GAM = [{ r: 48, iv: [0, 4, 7] }, { r: 43, iv: [0, 4, 7] }, { r: 45, iv: [0, 3, 7] }, { r: 41, iv: [0, 4, 7] }];
const CLX = [{ r: 45, iv: [0, 3, 7] }, { r: 41, iv: [0, 4, 7] }, { r: 38, iv: [0, 3, 7] }, { r: 40, iv: [0, 4, 7] }];
const POD = [{ r: 48, iv: [0, 4, 7] }, { r: 41, iv: [0, 4, 7] }, { r: 43, iv: [0, 4, 7] }, { r: 48, iv: [0, 4, 7] }];
const BGM = {
  lobby: { bpm: 84, vol: .6, step(g, s, t, d, ex) {        // 잔잔: 포근한 패드 + 가끔 튕기는 마림바
    const k = s & 15, c = LOB[(s >> 4) & 3];
    if (k === 0) {
      c.iv.slice(1).forEach(x => osc(g, t, { f: mtof(c.r + 12 + x), dur: 3.1, atk: .6, rel: 1.3, vol: .022, dest: d }));
      osc(g, t, { f: mtof(c.r), dur: 1.8, vol: .08, atk: .03, dest: d });
    }
    if (k === 8) osc(g, t, { f: mtof(c.r + 7), dur: 1.1, vol: .045, atk: .03, dest: d });
    if (k % 2 === 0 && ex.rnd() < .72) { const i = [0, 2, 1, 3, 2, 1, 3, 2][k >> 1]; pluck(g, t, mtof(c.r + 24 + c.iv[i % c.iv.length] + (i > 2 ? 12 : 0)), .042, d); }
  } },
  game: { bpm: 104, vol: .45, step(g, s, t, d, ex) {        // 일정한 박자: 문제 읽는 데 방해되지 않게 담백하게
    const k = s & 15, c = GAM[(s >> 4) & 3];
    if (k === 0 || k === 8) kick(g, t, .1, d);
    if (k === 4 || k === 12) hat(g, t, .012, d);
    if (k === 0 || k === 6 || k === 8 || k === 14) osc(g, t, { f: mtof(c.r + (k === 8 ? 7 : 0)), type: 'triangle', dur: .22, vol: .075, atk: .006, lp: 650, dest: d });
    if (k % 2 === 0 && ex.rnd() < .8) pluck(g, t, mtof(c.r + 24 + c.iv[(k >> 1) % c.iv.length] + (((k >> 1) + (s >> 4)) % 3 === 2 ? 12 : 0)), .032, d);
  } },
  climax: { bpm: 126, vol: .55, step(g, s, t, d, ex) {      // 두근두근: 8분 펄스 베이스 + 달리는 16분 아르페지오 + 마지막 마디 상승음
    const bar = (s >> 4) & 3, k = s & 15, c = CLX[bar];
    if (k % 4 === 0) kick(g, t, .1, d);
    if (k === 4 || k === 12) nz(g, t, { f: 1800, q: 1, dur: .07, vol: .026, dest: d });
    if (k % 2 === 0) osc(g, t, { f: mtof(c.r), type: 'triangle', dur: .16, vol: .075, atk: .005, lp: 700, dest: d });
    const arp = [0, 1, 2, 3, 2, 1, 2, 1][k >> 1];
    if (k % 2 === 1 || ex.rnd() < .5) pluck(g, t, mtof(c.r + 24 + (c.iv[arp % 3] || 0) + (arp === 3 ? 12 : 0)), .026, d);
    if (k === 0) osc(g, t, { f: mtof(c.r + 36), dur: 2, vol: .012, atk: .5, rel: .8, dest: d });
    if (bar === 3 && k === 0) nz(g, t, { f: 600, f2: 3400, q: .8, dur: 1.9, atk: 1.7, vol: .028, dest: d });
  } },
  podium: { bpm: 120, vol: .55, step(g, s, t, d, ex) {      // 시상식: 밝고 경쾌하게
    const k = s & 15, c = POD[(s >> 4) & 3];
    if (k % 4 === 0) kick(g, t, .1, d);
    if (k === 4 || k === 12) nz(g, t, { f: 1700, q: 1, dur: .06, vol: .025, dest: d });
    if (k % 2 === 0) osc(g, t, { f: mtof(c.r + (k % 4 ? 12 : 0)), type: 'triangle', dur: .2, vol: .07, atk: .005, lp: 800, dest: d });
    if (k % 2 === 0 && ex.rnd() < .85) chime(g, t, mtof(c.r + 24 + c.iv[(k >> 1) % 3] + (((k >> 1) & 1) ? 12 : 0)), .05, .5, d);
  } },
};
BGM.question = BGM.game;                                  // 옛 이름
const mood = n => (BGM[n] ? (n === 'question' ? 'game' : n) : null);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let cur = null, fading = [], timer = 0;
const stepLen = (m) => 60 / (BGM[m].bpm * (m === 'game' ? tempoMult : 1)) / 4;
function runInst(inst, now, ahead) {
  if (inst.next < now - .4) inst.next = now + .03;       // 한참 멈췄다 돌아오면 밀린 걸 한꺼번에 치지 않고 다시 맞춘다
  while (inst.next < now + ahead) {
    try { BGM[inst.name].step(G, inst.step, inst.next, inst.gain, inst); } catch (e) { /* */ }
    inst.next += stepLen(inst.name); inst.step++;
  }
}
function tickBgm() {
  if (!ctx || !G) return;
  const now = ctx.currentTime, ahead = document.hidden ? 1.8 : .32;
  if (cur && ctx.state === 'running') runInst(cur, now, ahead);
  for (const f of fading) if (now < f.until && ctx.state === 'running') runInst(f, now, ahead);
  fading = fading.filter(f => now < f.until + 1);
  if (!cur && !fading.length) { clearInterval(timer); timer = 0; }
}
function fadeOut(inst, sec) {
  const now = ctx.currentTime;
  try { inst.gain.gain.cancelScheduledValues(now); inst.gain.gain.setValueAtTime(inst.gain.gain.value, now); inst.gain.gain.linearRampToValueAtTime(0, now + sec); } catch (e) { /* */ }
  inst.until = now + sec; fading.push(inst);
  setTimeout(() => { try { inst.gain.disconnect(); } catch (e) { /* */ } }, sec * 1000 + 1500);
}
function applyBgm(fade = 1.1) {                           // 지금 원하는 배경음과 실제 재생을 맞춘다
  if (!ctx || !G || !unlocked) return;
  const want = (!muted && bgmOn && wantBgm) ? mood(wantBgm) : null;
  if (cur && (!want || cur.name !== want)) { fadeOut(cur, fade); cur = null; }
  if (want && !cur) {
    const gain = ctx.createGain(); gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(BGM[want].vol, ctx.currentTime + fade); gain.connect(G.duck);
    cur = { name: want, gain, step: 0, next: ctx.currentTime + .06, rnd: rng(1234 + want.length * 77), until: 0 };
  }
  if ((cur || fading.length) && !timer) timer = setInterval(tickBgm, 60);
}
function setMusicLevel() {
  if (!G) return;
  const now = ctx.currentTime; G.music.gain.cancelScheduledValues(now); G.music.gain.setTargetAtTime(ducked ? .38 : 1, now, .25);
}
function duckFor(amount, sec) {                           // 큰 효과음이 들릴 때 배경음을 잠깐 낮춘다
  if (!G || !cur) return;
  const now = ctx.currentTime; G.duck.gain.cancelScheduledValues(now);
  G.duck.gain.setTargetAtTime(amount, now, .03); G.duck.gain.setTargetAtTime(1, now + sec, .4);
}

// ---------------------------------------------------------------- 켜기 (iOS: 첫 터치 안에서 만들고 resume)
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
  G = buildGraph(ctx, { volume, lite });
  G.master.gain.value = levelOf(volume, muted);
  try { ctx.onstatechange = () => { if (ctx.state !== 'running') arm(); else { disarm(); applyBgm(.2); } }; } catch (e) { /* */ }
  return ctx;
}
function unlock() {
  try {
    if (!ensure()) return;
    unlocked = true;
    if (ctx.state !== 'running') { const r = ctx.resume(); if (r && r.catch) r.catch(() => { }); }
    if (!primed) {            // 조용한 한 샘플로 iOS 오디오를 깨운다
      primed = true;
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    }
    applyBgm(.2);
    if (ctx.state === 'running') disarm();
  } catch (e) { /* */ }
}
const GESTURES = ['pointerdown', 'touchend', 'mousedown', 'click', 'keydown'];
let armed = false;
function arm() { if (armed || typeof document === 'undefined') return; armed = true; GESTURES.forEach(e => document.addEventListener(e, unlock, { capture: true, passive: true })); }
function disarm() { if (!armed) return; armed = false; GESTURES.forEach(e => document.removeEventListener(e, unlock, { capture: true })); }
if (typeof document !== 'undefined') {
  arm();
  document.addEventListener('visibilitychange', () => {
    try {
      if (!ctx || !unlocked) return;
      if (document.hidden) { if (!cur && !fading.length && ctx.state === 'running') ctx.suspend().catch(() => { }); }
      else if (ctx.state !== 'running') { ctx.resume().catch(() => { }); arm(); }
    } catch (e) { /* */ }
  });
}

// ---------------------------------------------------------------- 공개
export const sfx = {
  unlock,
  play(name, opts) {
    try {
      if (!unlocked || !ctx || muted || !G) return;
      if (!NAMES.includes(name)) return;
      if (ctx.state !== 'running') { ctx.resume().catch(() => { }); arm(); return; }   // 멈춘 상태에서 쌓아 두었다가 한꺼번에 울리지 않게 이번 소리는 버린다
      const real = ALIAS[name] ? ALIAS[name][0] : name, d = DEF[real];
      const now = performance.now(); if (now - (lastAt[name] || -1e9) < d[0]) return; lastAt[name] = now;
      if (G.active > LOAD_CUT[d[1]] || G.active > MAX_ACTIVE) return;
      const r = fire(G, name, opts, ctx.currentTime + .008);
      if (r === 'big') duckFor(.45, 1.1);
    } catch (e) { /* 소리 때문에 게임이 멈추면 안 된다 */ }
  },
  bgm(name) {
    try { wantBgm = name || null; if (unlocked) applyBgm(); } catch (e) { /* */ }
  },
  bgmDuck(on) { try { ducked = !!on; setMusicLevel(); } catch (e) { /* */ } },
  bgmTempo(m) { tempoMult = clamp(+m || 1, .5, 2.5); },
  setMuted(b) {
    muted = !!b; ls.set(KEY.muted, muted ? '1' : '0');
    try { if (G) { G.master.gain.cancelScheduledValues(ctx.currentTime); G.master.gain.setTargetAtTime(levelOf(volume, muted), ctx.currentTime, .04); } applyBgm(.15); } catch (e) { /* */ }
    emit();
  },
  setVolume(v) {
    volume = clamp(+v || 0, 0, 1); ls.set(KEY.vol, String(Math.round(volume * 100) / 100));
    try { if (G) { G.master.gain.cancelScheduledValues(ctx.currentTime); G.master.gain.setTargetAtTime(levelOf(volume, muted), ctx.currentTime, .04); } } catch (e) { /* */ }
    emit();
  },
  setBgmOn(b) { bgmOn = !!b; ls.set(KEY.bgm, bgmOn ? '1' : '0'); try { applyBgm(.5); } catch (e) { /* */ } emit(); },
  // 저장된 값이 없을 때만 적용되는 기본값 (폰: 배경음 꺼짐)
  configure(o = {}) {
    if (o.volume != null && ls.get(KEY.vol) == null) volume = clamp(+o.volume, 0, 1);
    if (o.muted != null && ls.get(KEY.muted) == null) muted = !!o.muted;
    if (o.bgm != null && ls.get(KEY.bgm) == null) bgmOn = !!o.bgm;
    try { if (G) G.master.gain.value = levelOf(volume, muted); } catch (e) { /* */ }
    emit();
  },
  onChange(fn) { if (typeof fn === 'function') listeners.push(fn); return () => { listeners = listeners.filter(f => f !== fn); }; },
  get muted() { return muted; },
  get volume() { return volume; },
  get bgmOn() { return bgmOn; },
  get unlocked() { return unlocked && !!ctx && ctx.state === 'running'; },
  get bgmMood() { return cur ? cur.name : null; },
  names: NAMES,
  // 예전 호환 (파일 소리를 쓰지 않으므로 항상 준비됨)
  ready() { return Promise.resolve(); },
  get _loaded() { return NAMES.slice(); },
  get _failed() { return {}; },
  // ---- 시험용 ----
  _stats() { return { active: G ? G.active : 0, made: G ? G.made : 0, ended: G ? G.ended : 0, state: ctx ? ctx.state : 'none', bgm: cur ? cur.name : null, fading: fading.length, lite }; },
  // 오프라인으로 한 소리(또는 배경음 한 바퀴)를 그려서 크기·길이를 잰다 (실제와 같은 그래프·리미터 통과)
  async _measure(name, opts = {}, secs = 4, o = {}) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 44100;
    const C = new OAC(2, Math.ceil(sr * secs), sr), g = buildGraph(C, { volume: o.volume == null ? 1 : o.volume, lite: !!o.lite, seed: o.seed || 777 });
    if (o.bgm) {
      const m = mood(o.bgm), L = stepLen(m), d = C.createGain(); d.gain.value = BGM[m].vol; d.connect(g.duck);
      const ex = { rnd: rng(1234 + m.length * 77) };
      for (let s = 0, tt = .02; tt < secs - .01; s++, tt += L) BGM[m].step(g, s, tt, d, ex);
    } else if (!fire(g, name, opts, .02)) throw new Error('no sound ' + name);
    const buf = await C.startRendering();
    let peak = 0, sum = 0, sq = 0, clip = 0, last = 0; const a = buf.getChannelData(0), b = buf.getChannelData(1);
    for (let i = 0; i < a.length; i++) {
      const x = a[i], y = b[i], m = Math.max(Math.abs(x), Math.abs(y));
      if (m > peak) peak = m; if (m >= .999) clip++; if (m > .001) last = i; sum += x; sq += x * x;
    }
    return { name: o.bgm || name, opts, peak, peakDb: 20 * Math.log10(peak || 1e-9), rms: Math.sqrt(sq / a.length), rmsDb: 20 * Math.log10(Math.sqrt(sq / a.length) || 1e-9), dc: sum / a.length, endSec: last / sr, clip, voices: g.made };
  },
};
export default sfx;
