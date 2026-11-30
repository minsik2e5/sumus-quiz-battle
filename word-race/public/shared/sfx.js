// sfx.js — WebAudio 합성 효과음/배경음 (파일 없음) [3D]
let ctx = null, master, sfxBus, musicBus, noiseBuf, muted = false, wantBgm = null, cur = null, tempoMult = 1, timer = 0;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function ac() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
  master = ctx.createGain(); master.gain.value = muted ? 0 : .85;
  sfxBus = ctx.createGain(); sfxBus.gain.value = .8; musicBus = ctx.createGain(); musicBus.gain.value = .22;
  sfxBus.connect(master); musicBus.connect(master); master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
function env(g, t, vol, atk, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function tone(f, t, dur, vol, { type = 'sine', f2 = null, atk = .005, dest = sfxBus, lp = 0, vib = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * .9);
  let out = g;
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 7; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .05); }
  if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); fl.connect(g); } else o.connect(g);
  env(g, t, vol, atk, dur); out.connect(dest); o.start(t); o.stop(t + dur + .05);
}
function noise(t, dur, vol, { type = 'bandpass', f = 2000, f2 = null, q = 1, dest = sfxBus, atk = .003 } = {}) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  s.connect(fl); fl.connect(g); env(g, t, vol, atk, dur); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
const bell = (f, t, vol = .2, dur = 1, dest = sfxBus) => { tone(f, t, dur, vol, { dest }); tone(f * 2.76, t, dur * .4, vol * .25, { dest }); tone(f * 5.4, t, dur * .2, vol * .1, { dest }); };
const marimba = (f, t, vol = .2, dest) => { tone(f, t, .35, vol, { dest, atk: .002 }); tone(f * 4, t, .08, vol * .3, { dest, atk: .002 }); };
const kick = (t, v, d) => tone(140, t, .18, v, { f2: 45, dest: d });
const hat = (t, v, d) => noise(t, .04, v, { type: 'highpass', f: 7000, dest: d });
const clap = (t, v, d) => { [0, .012, .024].forEach(o => noise(t + o, .06, v, { f: 1500, q: 1.2, dest: d })); };
const bass = (m, t, v, d) => tone(mtof(m), t, .24, v, { type: 'triangle', lp: 900, dest: d });

const SOUNDS = {
  join(t) { const r = 1 + (Math.random() - .5) * .15; tone(880 * r, t, .1, .5, { f2: 340 * r }); tone(1760 * r, t, .03, .12, { type: 'triangle' }); },
  pop(t) { tone(300, t, .08, .45, { f2: 1150 }); noise(t, .03, .08, { f: 3000 }); },
  tick(t) { tone(1500, t, .05, .3, { atk: .001 }); noise(t, .02, .12, { f: 3200, q: 3 }); },
  tock(t) { tone(1000, t, .06, .3, { atk: .001 }); noise(t, .02, .1, { f: 2200, q: 3 }); },
  correct(t) { [84, 88, 91, 96].forEach((m, i) => bell(mtof(m), t + i * .08, i === 3 ? .22 : .16, i === 3 ? 1.1 : .5)); },
  wrong(t) { tone(520, t, .14, .3, { type: 'triangle', f2: 430, lp: 1400 }); tone(470, t + .15, .45, .3, { type: 'triangle', f2: 240, lp: 1200, vib: 14 }); },
  reveal(t) { noise(t, .38, .25, { f: 400, f2: 2600, q: .8 }); bell(mtof(91), t + .26, .22, 1); bell(mtof(100), t + .3, .08, .8); },
  whoosh(t) { noise(t, .5, .3, { f: 300, f2: 2600, q: .9 }); },
  crown(t) { [84, 86, 88, 91, 93, 96, 98, 100].forEach((m, i) => bell(mtof(m), t + i * .045, .12, .5)); noise(t, .7, .06, { type: 'highpass', f: 8000 }); },
  fanfare(t) {
    const br = (m, s, d, v = .16) => { tone(mtof(m), t + s, d, v, { type: 'sawtooth', lp: 2200, atk: .02 }); tone(mtof(m), t + s, d, v * .6, { type: 'square', lp: 1500, atk: .02 }); };
    br(67, 0, .12); br(72, .14, .12); br(76, .28, .12); br(79, .42, .5); br(76, .98, .12); br(79, 1.1, .9);
    [72, 76, 79].forEach(m => br(m, 1.1, .9, .07)); [96, 100, 103].forEach((m, i) => bell(mtof(m), t + 1.1 + i * .06, .1, .9));
    kick(t + 1.1, .4, sfxBus);
  },
  count(t) { tone(880, t, .16, .35, { type: 'square', lp: 2200 }); tone(880, t, .16, .2); },
  go(t) { [1320, 1760, 2640].forEach(f => tone(f, t, .5, .16, { type: 'triangle' })); tone(660, t, .3, .2, { type: 'square', lp: 1800 }); },
  item(t) { [100, 96, 98, 93, 96, 91, 93, 88].forEach((m, i) => bell(mtof(m), t + i * .03, .08, .4)); noise(t, .5, .07, { type: 'highpass', f: 7500 }); },
  drum(t) {
    const n = 40; for (let i = 0; i < n; i++) noise(t + i * .045, .06, .08 + .35 * i / n, { f: 1800, q: .7 });
    kick(t + n * .045, .6, sfxBus); noise(t + n * .045, 1.3, .3, { type: 'highpass', f: 5000, atk: .002 });
  },
};

// ---- BGM (lookahead scheduler) ----
const _ = null;
const SONGS = {
  lobby: {
    bpm: 112, chords: [48, 45, 41, 43],
    mel: [[72, _, 76, _, 79, _, 76, _, 81, _, 79, _, 76, _, _, _], [76, _, 72, _, 69, _, 72, _, 76, _, 74, _, 72, _, _, _],
      [77, _, 76, _, 74, _, 72, _, 74, _, 76, _, 77, _, 79, _], [79, _, _, _, 74, _, 77, _, 76, _, 74, _, 71, _, 74, _]],
    play(step, t, d) {
      const s = step % 16, bar = Math.floor(step / 16) % 4, r = this.chords[bar];
      if (s === 0 || s === 6) bass(r, t, .3, d); if (s === 8) bass(r + 7, t, .28, d); if (s === 12) bass(r + 12, t, .22, d);
      const m = this.mel[bar][s]; if (m) marimba(mtof(m), t, .16, d);
      if (s === 0) [12, 16, 19].forEach(o => tone(mtof(r + o + 12), t, 1.2, .025, { dest: d, atk: .05 }));
      if (s === 0 || s === 8) kick(t, .22, d); if (s % 4 === 2) hat(t, .05, d); if (s === 4 || s === 12) clap(t, .06, d);
    },
  },
  question: {
    bpm: 100, chords: [45, 41, 38, 40],
    play(step, t, d) {
      const s = step % 16, bar = Math.floor(step / 16) % 4, r = this.chords[bar];
      if (s % 2 === 0) bass(r, t, .2, d);
      if (s % 4 === 0) tone(s % 8 ? 1000 : 1500, t, .04, .05, { dest: d });
      const arp = [r + 24, r + 27 + (bar === 3 ? 1 : 0), r + 31, r + 36];
      if ([0, 3, 6, 10].includes(s)) marimba(mtof(arp[[0, 3, 6, 10].indexOf(s)]), t, .1, d);
      if (s % 2 === 1) hat(t, .025, d); if (s === 0) kick(t, .18, d);
    },
  },
  podium: {
    bpm: 128, chords: [48, 41, 43, 48],
    mel: [[72, _, 76, _, 79, _, 84, _, 79, _, 76, _, 79, _, _, _], [77, _, 81, _, 84, _, 81, _, 77, _, 81, _, 84, _, _, _],
      [79, _, 83, _, 86, _, 83, _, 79, _, 77, _, 74, _, _, _], [84, _, _, _, 79, _, _, _, 76, _, 79, _, 84, _, _, _]],
    play(step, t, d) {
      const s = step % 16, bar = Math.floor(step / 16) % 4, r = this.chords[bar];
      if (s % 2 === 0) bass(r + (s % 4 ? 12 : 0), t, .24, d);
      const m = this.mel[bar][s]; if (m) bell(mtof(m), t, .09, .6, d);
      if (s % 4 === 0) kick(t, .25, d); if (s === 4 || s === 12) clap(t, .08, d); if (s % 4 === 2) hat(t, .05, d);
    },
  },
};
function schedule() {
  if (!ctx || !cur) return;
  const ahead = document.hidden ? 1.5 : .15;
  for (const inst of [cur, ...fading]) {
    while (inst.next < ctx.currentTime + ahead) {
      try { inst.song.play(inst.step, Math.max(inst.next, ctx.currentTime), inst.gain); } catch (e) { }
      inst.next += 60 / (inst.song.bpm * (inst.song === SONGS.question ? tempoMult : 1)) / 4; inst.step++;
    }
  }
}
let fading = [];
function startBgm(name) {
  if (!ac()) return;
  if (cur) { const old = cur; old.gain.gain.cancelScheduledValues(ctx.currentTime); old.gain.gain.setValueAtTime(old.gain.gain.value, ctx.currentTime); old.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + .9); fading.push(old); setTimeout(() => { fading = fading.filter(f => f !== old); try { old.gain.disconnect(); } catch (e) { } }, 1100); cur = null; }
  if (!name || !SONGS[name]) return;
  const gain = ctx.createGain(); gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(1, ctx.currentTime + .7); gain.connect(musicBus);
  cur = { name, song: SONGS[name], gain, step: 0, next: ctx.currentTime + .05 };
  if (!timer) timer = setInterval(schedule, 25);
}

export const sfx = {
  unlock() {
    try {
      if (!ac()) return; if (ctx.state !== 'running') ctx.resume();
      const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0);
      if (wantBgm && (!cur || cur.name !== wantBgm)) startBgm(wantBgm);
    } catch (e) { }
  },
  play(name) {
    try {
      if (!ac() || !SOUNDS[name]) return; if (ctx.state === 'suspended') ctx.resume().catch(() => { });
      SOUNDS[name](ctx.currentTime + .01);
    } catch (e) { }
  },
  bgm(name) {
    try { wantBgm = name || null; if (cur && cur.name === wantBgm) return; if (!ac()) return; startBgm(wantBgm); } catch (e) { }
  },
  bgmTempo(m) { tempoMult = Math.max(.5, Math.min(2.5, +m || 1)); },
  setMuted(b) {
    muted = !!b;
    try { if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(muted ? 0 : .85, ctx.currentTime, .05); } } catch (e) { }
  },
  get muted() { return muted; },
  names: Object.keys(SOUNDS),
};
export default sfx;
