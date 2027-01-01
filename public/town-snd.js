// town-snd.js — 선부동 게임 둘(좀비 동네 zt · 경찰과 도둑 cr)의 소리와 배경음악. 소리 파일 없이 여기 있는 식으로 직접 만듦(새로 지은 곡·소리)
// 공용 틀(town-host.js · town-play.js)이 스스로 불러와 붙임. 화면이 안 끊기게 작업자(Worker)가 미리 계산해 두고, 게임 중에는 틀기만 함
//   K.snd(이름, 값)  소리를 냈으면 참. 이름은 아래 CUE 표 (값: heart = 두근거림 0~1 · tick = 남은 초 · 나머지는 크기 배수 또는 { v 크기, pan -1~1, at 초 뒤, ms 길이 })
//   빔  sndHost(K, G): 효과음 + 음악 세 단계(0 살금살금 → 1 추격 → 2 마지막 30초. 마디 끝에서 갈아탐). 크기는 음악 단추(BGM.vol), 전부 끄기는 🔊
//   폰  sndPlay(K, G): 효과음만 작게. 내 발소리, 가까운 좀비 소리(오는 쪽 귀에서)
// 귀 대신 재기: node tools/snd-check.js (소리마다 크기·꼭대기·높낮이, 곡마다 LUFS)
const SR = 32000, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dB = (d) => Math.pow(10, d / 20), HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

/* ════════ 1. 소리 만드는 부품 ════════ 모두 Float32Array 를 돌려줌 */
let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1, arr = (s) => new Float32Array(Math.max(1, Math.ceil(s * SR)));
/** f(t, i) 를 sec 초 동안 */
const make = (sec, f) => { const y = arr(sec); for (let i = 0; i < y.length; i++) y[i] = f(i / SR, i); return y; };
/** 음높이가 변하는 파동. hz(t) 를 쌓아 위상을 만들고 wave(위상 0~1) */
const sweep = (sec, hz, amp, wave = (p) => Math.sin(p * TAU)) => { const y = arr(sec); let p = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; p += hz(t) / SR; p -= Math.floor(p); y[i] = wave(p, t) * amp(t); } return y; };
const hit = (a, d) => (t) => Math.min(1, t / a) * Math.exp(-t / d), hold = (a, l, r) => (t) => (t < a ? t / a : t < l ? 1 : Math.max(0, 1 - (t - l) / r));   // 두드린 소리 · 부는 소리의 크기 모양
/** 거르기(상태 변수). k: 'lp' | 'hp' | 'bp', fc 는 수나 t 의 함수 */
function filt(x, k, fc, q = .7) { const y = new Float32Array(x.length), fn = typeof fc === 'function'; let a = 0, b = 0, g = 0, R = 1 / q, h = 0; for (let i = 0; i < x.length; i++) { if (!i || (fn && !(i & 15))) { g = Math.tan(Math.PI * Math.min(.47, (fn ? fc(i / SR) : fc) / SR)); h = 1 / (1 + R * g + g * g); } const hp = (x[i] - (R + g) * a - b) * h, bp = g * hp + a, lp = g * bp + b; a = g * hp + bp; b = g * bp + lp; y[i] = k === 'lp' ? lp : k === 'hp' ? hp : bp * R; } return y; }
const noise = (sec, amp) => make(sec, (t) => rnd() * amp(t)), mul = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= typeof f === 'function' ? f(i / SR) : f; return x; };
/** 여러 소리를 [시작 초, 소리, 크기] 로 겹침 */
const mix = (sec, L) => { const y = arr(sec); for (const [t, x, v = 1] of L) { const o = Math.round(t * SR); for (let i = 0; i < x.length && o + i < y.length; i++) y[o + i] += x[i] * v; } return y; };
const saw = (p) => 2 * p - 1, sq = (p) => (p < .5 ? 1 : -1);
/** 뜯는 줄(카플러스-스트롱). bright 0~1, T 여운 초 */
function pluck(f, sec, bright = .5, T = .5) { const y = arr(sec), s = .5 - bright * .32, N = SR / f - s, n = Math.floor(N), fr = N - n, d = new Float32Array(n + 1), g = Math.pow(.001, 1 / (f * T)); let lp = 0, m = 0; for (let i = 0; i <= n; i++) { lp += (rnd() - lp) * (.25 + bright * .7); d[i] = lp; m += lp / (n + 1); } for (let i = 0; i <= n; i++) d[i] -= m; const c = Math.round(n * .22), e = d.slice(); for (let i = 0; i <= n; i++) d[i] = e[i] - .7 * e[(i + c) % (n + 1)];
  let p = 0, z = 0; for (let i = 0; i < y.length; i++) { const a = d[p], b = d[p + 1 > n ? 0 : p + 1], x = b + (a - b) * fr, v = g * ((1 - s) * x + s * z); z = x; y[i] = a; d[p] = v; p = p + 1 > n ? 0 : p + 1; } const k = Math.min(y.length, 600); for (let i = 0; i < k; i++) y[y.length - 1 - i] *= i / k; return y; }
/** 배음을 쌓은 관악기. h(n, t) = n 번째 배음 크기 */
function pipe(f, sec, n, h, env, vib = 0, from = 0) { const y = arr(sec), a = new Float32Array(n + 1); let p = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; if (!(i & 31)) for (let k = 1; k <= n; k++) a[k] = f * k < SR * .45 ? h(k, t) : 0; p += f * (1 + vib * Math.sin(t * 34) * Math.min(1, t * 4) + from * Math.exp(-t * 34)) / SR; let v = 0; for (let k = 1; k <= n; k++) if (a[k]) v += a[k] * Math.sin(p * k * TAU); y[i] = v * env(t); } return y; }
/** 말소리 비슷한 목소리: 성대 파동을 모음 자리(포먼트)로 거름. V = [[시각, F1, F2], …] */
function voice(sec, hz, amp, V, breath = .05) { const x = sweep(sec, hz, amp, (p) => (p < .55 ? Math.sin(p / .55 * Math.PI) * 1.4 - .6 : -.6) + rnd() * breath), at = (k) => (t) => { let i = 0; while (i < V.length - 2 && V[i + 1][0] < t) i++; const a = V[i], b = V[i + 1] || a, u = clamp((t - a[0]) / Math.max(.001, b[0] - a[0]), 0, 1); return a[k] + (b[k] - a[k]) * u; }; const a = filt(x, 'bp', at(1), 5), b = filt(x, 'bp', at(2), 7), c = filt(x, 'bp', 2700, 6); return make(sec, (t, i) => a[i] * 1.1 + b[i] * .75 + c[i] * .16 + x[i] * .05); }
/** 방 울림. 돌려주는 것은 [왼쪽, 오른쪽] 울림만 */
function room(x, T = 1.1, loop = 0) { const out = []; for (const o of [0, 23]) { const y = new Float32Array(x.length); for (const d of [1031, 1103, 1213, 1327]) { const n = Math.round((d + o) * SR / 32000), b = new Float32Array(n), g = Math.pow(.001, n / SR / T); let p = 0, z = 0; for (let r = loop ? 2 : 1; r--;) for (let i = 0; i < x.length; i++) { const v = b[p]; z += (v - z) * .55; b[p] = x[i] + z * g; p = p + 1 === n ? 0 : p + 1; if (!r) y[i] += v * .25; } } for (const d of [225, 77]) { const n = d + o, b = new Float32Array(n); let p = 0; for (let i = 0; i < y.length; i++) { const v = b[p], w = y[i] + v * .5; b[p] = w; y[i] = v - w * .5; p = p + 1 === n ? 0 : p + 1; } } out.push(y); } return out; }

/* ════════ 2. 악기 ════════ (높이 = MIDI 번호, 길이 초) */
const I = {
  pizz: (m) => pluck(HZ(m), .55, .42, .38), bass: (m, s) => { const f = HZ(m), a = pluck(f, .75, .16, .75), e = hit(.006, .26); return make(.75, (t, i) => (a[i] * 1.5 + Math.sin(t * f * TAU) * e(t) * .75) * (t > s * .92 ? Math.exp(-(t - s * .92) * 26) : 1)); },
  mar: (m) => { const f = HZ(m); return make(.6, (t) => Math.min(1, t / .002) * (Math.sin(t * f * TAU) * Math.exp(-t / .13) + .34 * Math.sin(t * f * 3.98 * TAU) * Math.exp(-t / .03) + (t < .012 ? rnd() * .22 * (1 - t / .012) : 0))); },
  xyl: (m) => { const f = HZ(m); return make(.42, (t) => Math.min(1, t / .001) * (Math.sin(t * f * TAU) * Math.exp(-t / .085) + .55 * Math.sin(t * f * 3 * TAU) * Math.exp(-t / .035) + .12 * Math.sin(t * f * 6.1 * TAU) * Math.exp(-t / .015))); },
  vib: (m, s) => { const f = HZ(m), e = Math.min(1.5, s + .5); return make(e, (t) => Math.min(1, t / .002) * (Math.sin(t * f * TAU) * Math.exp(-t / .55) + .22 * Math.sin(t * f * 4 * TAU) * Math.exp(-t / .16) + .05 * Math.sin(t * f * 9.9 * TAU) * Math.exp(-t / .03)) * (1 + .22 * Math.sin(t * 34)) * (t > s ? Math.exp(-(t - s) * 9) : 1)); },
  whis: (m, s) => { const f = HZ(m), e = hold(.045, Math.max(.05, s - .05), .09), b = filt(noise(s + .05, e), 'bp', f, 9), w = pipe(f, s + .05, 2, (k) => (k < 2 ? 1 : .05), e, .009, -.05); return make(s + .05, (t, i) => w[i] * .9 + b[i] * .55); },
  bsn: (m, s) => { const f = HZ(m), w = Math.min(s * .8, .5); return pipe(f, w + .06, 12, (k) => .9 * Math.exp(-(((k * f - 470) / 330) ** 2)) + .5 / k ** 1.5 + .16 * Math.exp(-(((k * f - 1150) / 260) ** 2)), hold(.022, w, .055), .003); },
  brs: (m, s) => { const f = HZ(m), w = Math.max(.07, s * .85); return pipe(f, w + .07, 14, (k, t) => Math.exp(-(k - 1) * (.26 + .5 * Math.exp(-t * 26) + t * .5)) * .62, hold(.016, w, .06), .003, -.02); },
  mute: (m, s) => { const f = HZ(m), w = Math.max(.08, s * .9); return pipe(f, w + .07, 16, (k) => .2 / k + .5 * Math.exp(-(((k * f - 1750) / 620) ** 2)), hold(.02, w, .06), .007, -.03); },
  fnk: (m, s) => { const f = HZ(m), w = Math.max(.06, Math.min(s * .9, .5)), e = hold(.003, w, .04), x = sweep(w + .05, () => f, (t) => 1, (p, t) => .6 * saw(p) + .5 * sq(p)); const y = filt(x, 'lp', (t) => 190 + 1900 * Math.exp(-t * 17), 1.7); return make(w + .05, (t, i) => (y[i] * .62 + Math.sin(t * f * TAU) * .55) * e(t) * Math.exp(-t * 1.6)); },
  clav: (m, s) => { const f = HZ(m), w = Math.min(.16, s), x = sweep(w + .03, () => f, hold(.002, w, .03), (p) => (p < .18 ? 1 : -.22)), a = filt(x, 'bp', (t) => 900 + 1700 * Math.exp(-t * 28), 1.1), b = filt(x, 'hp', 500); return make(w + .03, (t, i) => (a[i] * .9 + b[i] * .22) * Math.exp(-t * 9)); },
  str: (m, s) => { const f = HZ(m), x = arr(s + .12), e = hold(.05, s, .11); for (const k of [.9955, 1, 1.0052]) { const w = sweep(s + .12, () => f * k, () => .33, saw); for (let i = 0; i < x.length; i++) x[i] += w[i]; } return mul(filt(x, 'lp', Math.min(4200, f * 5 + 700), .6), e); },
  trem: (m, s) => mul(I.str(m, s), (t) => .55 + .45 * Math.cos(t * TAU * 10.6)),
  oo: (m, s) => { const f = HZ(m); return voice(s + .25, (t) => f * (1 + .006 * Math.sin(t * 31)), hold(.12, s, .24), [[0, 340, 760], [s, 380, 820]], .12); },
};
const D = {   // 타악기
  kick: () => sweep(.32, (t) => 46 + 120 * Math.exp(-t * 42), (t) => Math.exp(-t / .1) * Math.min(1, t / .001)), snr: () => mix(.24, [[0, filt(noise(.22, hit(.001, .052)), 'hp', 1500)], [0, sweep(.12, () => 196, hit(.001, .035)), .75]]), gho: () => mul(filt(noise(.1, hit(.001, .022)), 'hp', 1900), .55),
  hat: () => filt(noise(.09, hit(.001, .018)), 'hp', 7200), ohat: () => filt(noise(.3, hit(.001, .085)), 'hp', 6800), brush: () => filt(noise(.15, (t) => Math.sin(Math.min(1, t / .13) * Math.PI) ** 2), 'bp', 5200, .8), ride: () => { const a = [3110, 4270, 5520, 6830, 8090]; return make(.6, (t) => (a.reduce((s, f, i) => s + Math.sin(t * f * TAU + i), 0) * .09 * Math.exp(-t / .16) + rnd() * .12 * Math.exp(-t / .03)) * Math.min(1, t / .001)); },
  snap: () => mix(.2, [[0, filt(noise(.03, hit(.0005, .004)), 'bp', 2500, 2)], [.011, filt(noise(.12, hit(.0005, .016)), 'bp', 2150, 3.2), 2.2]]), wb: () => sweep(.09, () => 940, hit(.001, .017)), wb2: () => sweep(.1, () => 660, hit(.001, .02)), clap: () => mix(.25, [0, .011, .024].map((t, i) => [t, filt(noise(.2, hit(.0005, i < 2 ? .005 : .05)), 'bp', 1500, 1.2), 1.1])),
  timp: () => sweep(.9, (t) => 73.4 + 12 * Math.exp(-t * 30), (t) => Math.exp(-t / .26) * Math.min(1, t / .002)), tom: () => sweep(.4, (t) => 92 + 70 * Math.exp(-t * 20), hit(.001, .11)), tom2: () => sweep(.35, (t) => 138 + 90 * Math.exp(-t * 20), hit(.001, .09)), tamb: () => filt(noise(.14, (t) => Math.exp(-t / .03) * (.6 + .4 * Math.sin(t * 900))), 'bp', 8600, 1.4), cow: () => filt(sweep(.22, () => 562, hit(.001, .05), (p) => sq(p) * .5 + sq(p * 1.504 % 1) * .4), 'bp', 900, 1.1),
  crash: () => mul(filt(noise(1.5, (t) => Math.exp(-t / .36) * Math.min(1, t / .002)), 'hp', 3600), .8), rise: () => filt(noise(1.2, (t) => (t / 1.2) ** 2 * (t > 1.17 ? (1.2 - t) / .03 : 1)), 'bp', (t) => 700 + 5200 * (t / 1.2) ** 2, 1.3), owl: () => mix(1.1, [[0, sweep(.22, (t) => 392 - 30 * t, hold(.05, .16, .06))], [.34, sweep(.6, (t) => 392 + 8 * Math.sin(t * 40) - 46 * t, hold(.06, .42, .16))]]),
};

/* ════════ 3. 곡 ════════
   한 칸 = 8분음표(g: 8) 또는 16분음표(g: 16). '.' 쉼 · '-' 이어 끔 · 'd4+f4' 화음 · '%' 앞 마디와 같음. 화음 반주는 chords 표에서 */
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, midi = (s) => { const m = /^([a-g])(#|b)?(\d)$/.exec(s); if (!m) throw new Error('음: ' + s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
const bars = (s) => { const L = s.trim().split('|').map(b => b.trim()); return L.map((b, i) => { while (b === '%') b = L[--i]; return b.split(/\s+/); }); };
const rep = (b, n) => Array(n).fill(b).join(' | '), X8 = '. . . . . . . .', X16 = X8 + ' ' + X8;
/** 곡: 악보 → 앞뒤가 이어지는 한 바퀴 { L, R }. 여운은 처음으로 돌아가 겹침 */
function song(S) {
  const beat = 60 / S.bpm, B = 16, len = B * 4 * beat, N = Math.round(len * SR), L = new Float32Array(N), R = new Float32Array(N), W = new Float32Array(N), C = new Map();
  const put = (key, f, t, v, pan, wet) => { let x = C.get(key); if (!x) C.set(key, x = f()); const o = Math.round(t * SR), l = v * Math.cos((pan + 1) * Math.PI / 4) * 1.2, r = v * Math.sin((pan + 1) * Math.PI / 4) * 1.2, w = v * wet; for (let i = 0; i < x.length; i++) { const k = (o + i) % N, y = x[i]; L[k] += y * l; R[k] += y * r; W[k] += y * w; } };
  const time = (b, i, g) => { let u = b * 4 + i / g * 4; if (S.swing && g === 8 && i & 1) u += S.swing - .5; return u * beat; };
  for (const [inst, vol, pan, wet, score, o = {}] of S.parts) {
    const g = o.g || S.g || 8, list = bars(score);
    list.forEach((b, bi) => { if (b.length !== g) throw new Error(`${S.n} ${inst} ${bi + 1}마디: ${b.length}칸`); b.forEach((q, i) => {
      if (q === '.' || q === '-') return; const at = time(bi + (o.from || 0), i, g); let n = 1; while (b[i + n] === '-') n++; const loud = q.endsWith('!') ? 1.35 : 1, w = q.replace('!', ''), hum = 1 + rnd() * .07;
      if (D[inst]) { put(inst, D[inst], at + (inst === 'kick' ? 0 : rnd() * .002), vol * loud * hum * (w === 'o' ? .5 : 1), pan, wet); return; }
      const sec = (time(bi + (o.from || 0), i + n, g) - at) * (o.len || .96) || beat / 2, ms = w.split('+').map(midi); ms.forEach((m, j) => { m += (S.tr || 0) + (o.tr || 0); put(inst + m + '_' + sec.toFixed(2), () => I[inst](m, sec), at + rnd() * .003 + j * (o.roll || 0), vol * loud * hum / Math.sqrt(ms.length), pan + (ms.length > 1 ? (j / (ms.length - 1) - .5) * .3 : 0), wet); });
    }); });
  }
  const [a, b] = room(W, S.room || 1.1, 1); for (let i = 0; i < N; i++) { L[i] += a[i]; R[i] += b[i]; }
  return master(L, R, -15.5);
}
/** 귀에 들리는 크기(LUFS, K 가중) */
function lufs(L, R) { const K = (x) => { const y = filt(x, 'hp', 60, .5), h = filt(x, 'hp', 1500, .7); return y.map((v, i) => v + h[i] * .585); }, a = K(L), b = R ? K(R) : a, n = Math.round(.4 * SR), P = []; for (let o = 0; o + n <= a.length || !o; o += n >> 2) { let s = 0; for (let i = o; i < o + n && i < a.length; i++) s += a[i] * a[i] + b[i] * b[i]; P.push(s / n); } const l = (z) => -.691 + 10 * Math.log10(z + 1e-12), av = (q) => q.reduce((s, v) => s + v, 0) / (q.length || 1), P1 = P.filter(z => l(z) > -70), g = l(av(P1)) - 10; return l(av(P1.filter(z => l(z) > g))); }
/** 크기를 맞추고, 튀는 꼭대기는 부드럽게 눌러 줌 */
function master(L, R, to) { for (let r = 0; r < 2; r++) { const g = dB(to - lufs(L, R)); for (const x of [L, R]) for (let i = 0; i < x.length; i++) { const v = x[i] * g, a = Math.abs(v); x[i] = a < .6 ? v : Math.sign(v) * (.6 + .36 * Math.tanh((a - .6) / .36)); } } return { L, R }; }

// ── 좀비 동네 0 「살금살금」: 라단조, 흔들리는 박자. 발끝으로 걷는 뜯는 베이스와 휘파람, 손가락 튕기기 ──
const SNEAK = { n: 'zt0', bpm: 104, swing: .66, room: 1.5, parts: [
  ['bass', .62, -.05, .05, 'd2 . a2 . d2 . a2 . | c#2 . a2 . c#2 . a2 . | c2 . a2 . c2 . a2 . | b1 . f2 . b1 . a2 . | bb1 . f2 . bb1 . d2 . | a1 . e2 . a1 . c#2 . | d2 . a2 . f2 . a2 . | a1 . e2 . g2 . c#2 . | g1 . d2 . g1 . d2 . | c2 . g2 . e2 . c2 . | d2 . a2 . d2 . a2 . | f2 . e2 . d2 . c2 . | e2 . b2 . e2 . g#2 . | b2 . g#2 . e2 . d2 . | bb1 . f2 . bb1 . d2 . | a1 . c#2 . e2 . g2 .'],
  ['whis', .30, .12, .34, `. . d5 e5 f5 . d5 . | a5 - . g#5 a5 . . . | . . d5 e5 f5 . a5 . | f5 - . e5 d5 . . . | . . d5 e5 f5 . bb5 . | a5 - g5 - e5 - c#5 . | d5 . . a4 d5 . . . | ${rep(X8, 7)} | d5 . f5 . g#5 - f5 . | e5 . g5 . c#6 - . .`],
  ['bsn', .15, -.22, .14, `${rep(X8, 8)} | bb3 . bb3 a3 g3 . d3 . | e3 . g3 . bb3 - . . | a3 . a3 g3 f3 . d3 . | f3 . a3 . d4 - . . | g#3 . b3 . d4 . e4 . | d4 - b3 - g#3 - e3 . | ${X8} | ${X8}`, { len: .8 }],
  ['mar', .40, .34, .2, `. . . f4+a4 . . . f4+a4 | % | . . . f4+a4 . . . f4+c5 | . . . f4+a4 . . . d4+a4 | . . . f4+g#4 . . . f4+g#4 | . . . e4+g4 . . . e4+g4 | . . . f4+a4 . . . f4+a4 | . . e5 . c#5 . a4 . | . . . e4+bb4 . . . e4+bb4 | . . . e4+bb4 . . . e4+c5 | . . . f4+a4 . . . f4+a4 | . . . f4+a4 . d5 a4 f4 | . . . d4+g#4 . . . d4+g#4 | . . . d4+b4 . . . d4+b4 | . . . f4+g#4 . . . f4+g#4 | . . . e4+g4 . . . g4+c#5`],
  ['pizz', .50, -.4, .22, `${rep(X8, 7)} | . . . . a3 . c#4 . | ${rep('g4 . . . bb4 . . . | e4 . . . g4 . . .', 1)} | f4 . . . a4 . . . | d4 . . . f4 . . . | e4 . . . g#4 . . . | b4 . . . g#4 . . . | ${X8} | ${X8}`],
  ['snap', .75, .2, .3, rep('. . x . . . x .', 16)], ['brush', .22, -.15, .1, rep('x . x o x . x o', 16)], ['wb', .16, .5, .2, rep('x . . . x . . .', 16)], ['wb2', .16, .5, .2, rep('. . x . . . x .', 16)], ['kick', .30, 0, 0, rep('x . . . . . . .', 16)], ['owl', .13, -.6, .5, `${rep(X8, 7)} | x . . . . . . . | ${rep(X8, 3)} | . . . . x . . . | ${rep(X8, 4)}`],
] };
// ── 좀비 동네 1 「걸음아 나 살려라」: 같은 가락이 두 배로 뜀. 실로폰과 나팔이 주고받음 ──
const RUN = { n: 'zt1', bpm: 150, room: .9, parts: [
  ['bass', .42, 0, .03, 'd2 d3 a2 d3 d2 d3 a2 d3 | % | bb1 bb2 f2 bb2 bb1 bb2 f2 bb2 | a1 a2 e2 a2 a1 a2 c#2 e2 | d2 d3 a2 d3 d2 d3 a2 d3 | f2 f3 c3 f3 f2 f3 c3 f3 | g2 g3 d3 g3 g2 g3 d3 g3 | a2 a2 g2 g2 e2 e2 c#2 c#2 | g2 g3 d3 g3 g2 g3 d3 g3 | d2 d3 a2 d3 d2 d3 a2 d3 | g2 g3 d3 g3 g2 g3 d3 g3 | d2 d3 a2 d3 f2 f2 e2 e2 | e2 e3 b2 e3 e2 e3 b2 e3 | g#2 g#3 e3 g#3 g#2 g#3 e3 g#3 | a2 . a2 a2 . a2 . a2 | a2 . . a2 . . a1 .'],
  ['xyl', .50, .2, .16, 'd5 e5 f5 d5 a5 . a5 . | g#5 a5 g#5 a5 f5 . d5 . | d5 e5 f5 d5 bb5 . bb5 . | a5 g5 f5 e5 c#5 . a4 . | d5 e5 f5 d5 a5 . a5 . | c6 a5 f5 a5 c6 . a5 . | bb5 a5 g5 bb5 d6 . bb5 . | a5 . g5 . e5 . c#5 . | . . . . d6 c6 bb5 g5 | . . . . a5 g5 f5 d5 | . . . . bb5 d6 c6 bb5 | . . . . a5 d6 a5 f5 | e5 g#5 b5 g#5 d6 b5 g#5 e5 | g#5 b5 d6 b5 e6 d6 b5 g#5 | a5 . a5 a5 . a5 . a5 | c#6 . . c#6 . . e6 .'],
  ['whis', .17, .05, .28, `${rep(X8, 4)} | d5 e5 f5 d5 a5 - - . | c6 - a5 - c6 - - . | bb5 - g5 - d6 - - . | a5 - g5 - e5 - c#5 - | ${rep(X8, 8)}`],
  ['brs', .27, -.25, .16, `${rep(X8, 3)} | . . . . e4+g4+c#5! . e4+g4+c#5 . | ${rep(X8, 3)} | . . . . g4+c#5+e5! . . . | g4+bb4+d5! . . g4+bb4+d5 . . . . | f4+a4+d5! . . f4+a4+d5 . . . . | g4+bb4+d5! . . g4+bb4+d5 . . . . | f4+a4+d5! . . f4+a4+d5 . . . . | e4+g#4+d5 - - - - - . . | g#4+b4+d5 - - - - - . . | e4+g4+c#5! . e4+g4+c#5 e4+g4+c#5 . e4+g4+c#5 . e4+g4+c#5 | g4+c#5+e5! . . g4+c#5+e5! . . a4+c#5+g5! .`],
  ['pizz', .48, .45, .12, '. a4+d5 . a4+d5 . a4+d5 . a4+d5 | % | . f4+d5 . f4+d5 . f4+d5 . f4+d5 | . g4+c#5 . g4+c#5 . g4+c#5 . g4+c#5 | . a4+d5 . a4+d5 . a4+d5 . a4+d5 | . a4+c5 . a4+c5 . a4+c5 . a4+c5 | . g4+d5 . g4+d5 . g4+d5 . g4+d5 | . g4+c#5 . g4+c#5 . g4+c#5 . g4+c#5 | . g4+d5 . g4+d5 . g4+d5 . g4+d5 | . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . g4+d5 . g4+d5 . g4+d5 . g4+d5 | . f4+a4 . f4+a4 . f4+a4 . f4+a4 | . g#4+d5 . g#4+d5 . g#4+d5 . g#4+d5 | . b4+d5 . b4+d5 . b4+d5 . b4+d5 | ' + X8 + ' | ' + X8],
  ['trem', .16, -.5, .2, `${rep(X8, 8)} | d5 - - - - - - - | % | d5 - - - - - - - | f5 - - - - - - - | e5 - - - - - - - | g#5 - - - - - - - | a5 - - - - - - - | ${X8}`],
  ['kick', .62, 0, .01, `${rep('x . . . x . . .', 14)} | x . . x . . x . | x . . x . . x .`], ['snr', .38, .06, .08, `${rep('. . x . . . x .', 14)} | . . x . . . x . | . . x . x . x x`], ['gho', .20, .06, .05, rep('. . o x . . o x . . o x . . o x', 16), { g: 16 }], ['hat', .22, .35, .02, rep('x o x o x o x o', 16)], ['crash', .16, -.3, .2, `x . . . . . . . | ${rep(X8, 7)} | x . . . . . . . | ${rep(X8, 7)}`], ['wb', .22, -.55, .1, `${rep(X16, 8)} | ${rep('x . x x . x . x x . x x . x . .', 4)} | ${rep(X16, 4)}`, { g: 16 }],
] };
// ── 좀비 동네 2 「마지막 30초」: 온음 위, 더 빠르게. 뒤 여덟 마디는 바닥이 반음씩 차올라 숨이 참 ──
const RISE = [['e2', 'b4', 'e5', 'g4'], ['f2', 'c5', 'f5', 'a4'], ['f#2', 'c5', 'f#5', 'a4'], ['g2', 'd5', 'g5', 'b4'], ['g#2', 'd5', 'f5', 'b4'], ['a2', 'e5', 'a5', 'c5'], ['a#2', 'e5', 'g5', 'c#5'], ['b2', 'd#5', 'a5', 'b4']];
const LAST = { n: 'zt2', bpm: 172, room: .8, parts: [
  ['bass', .46, 0, .02, RUN.parts[0][4].split(' | ').slice(0, 8).join(' | '), { tr: 2 }], ['bass', .46, 0, .02, RISE.map(([b]) => Array(8).fill(b).join(' ')).join(' | '), { from: 8 }],
  ['xyl', .50, .22, .14, RUN.parts[1][4].split(' | ').slice(0, 8).join(' | '), { tr: 2 }], ['xyl', .46, .25, .12, RISE.map(([, a, b]) => `${b} . ${a} . ${b} . ${a} .`).join(' | '), { from: 8 }],
  ['brs', .28, -.2, .14, `${X8} | . . . . b4+e5! . b4+e5! . | ${X8} | . . . . a4+d#5! . a4+d#5! . | ${X8} | . . . . b4+d5! . b4+d5! . | ${X8} | a4+d#5! . a4+d#5 . a4+d#5! . a4+d#5 .`], ['brs', .24, -.25, .14, RISE.map(([, a, b, c], i) => (i < 6 ? `${c}+${a} - - . ${c}+${a}! . . .` : `${c}+${a}+${b}! . ${c}+${a}+${b} . ${c}+${a}+${b}! . ${c}+${a}+${b} .`)).join(' | '), { from: 8 }],
  ['trem', .22, .5, .2, `e5 - - - - - - - | % | e5 - - - - - - - | d#5 - - - - - - - | e5 - - - - - - - | g5 - - - - - - - | a5 - - - - - - - | b5 - - - - - - - | ${RISE.map(([, , b]) => `${b} - - - - - - -`).join(' | ')}`],
  ['pizz', .40, -.45, .1, RUN.parts[4][4].split(' | ').slice(0, 8).join(' | '), { tr: 2 }],
  ['kick', .54, 0, .01, rep('x . x . x . x .', 15) + ' | x . x . x x x x'], ['snr', .34, .05, .08, rep('. . x . . . x .', 15) + ' | . . x . x x x x'], ['gho', .20, .05, .05, rep('o x o x . x o x o x o x . x o x', 16), { g: 16 }], ['hat', .22, .35, .02, rep('x o x o x o x o x o x o x o x o', 16), { g: 16 }], ['timp', .36, -.1, .15, `x . . . . . . . | ${rep(X8, 3)} | x . . . . . . . | ${rep(X8, 2)} | . . . . x . x . | ${rep('x . . . x . . .', 8)}`], ['crash', .17, -.3, .2, `x . . . . . . . | ${rep(X8, 3)} | x . . . . . . . | ${rep(X8, 3)} | x . . . . . . . | ${rep(X8, 3)} | x . . . . . . . | ${rep(X8, 3)}`],
] };
// ── 경찰과 도둑 0 「담 넘는 밤」: 다단조 재즈. 걸어가는 베이스, 비브라폰, 약음기 낀 나팔 ──
const HEIST = { n: 'cr0', bpm: 112, swing: .66, room: 1.3, parts: [
  ['bass', .50, -.05, .05, 'c2 . eb2 . g2 . a2 . | c3 . a2 . g2 . eb2 . | f2 . ab2 . c3 . ab2 . | g2 . f2 . d2 . b1 . | c2 . eb2 . g2 . bb2 . | ab2 . gb2 . eb2 . c2 . | g2 . b2 . d3 . g2 . | c3 . g2 . eb2 g2 c2 . | f2 . g2 . ab2 . c3 . | f3 . eb3 . c3 . ab2 . | g2 . eb2 . c2 . d2 . | eb2 . g2 . c3 . a2 . | d2 . f#2 . a2 . c3 . | d3 . c3 . a2 . f#2 . | ab2 . gb2 . eb2 . ab2 . | g2 . a2 . b2 . d3 .'],
  ['vib', .34, .2, .3, `. g4 . c5 eb5 - d5 c5 | . a4 - . . . . . | . ab4 . c5 f5 - eb5 c5 | . b4 - . . d5 . f5 | eb5 . c5 . g5 - gb5 f5 | . eb5 - c5 . . . . | . d5 . f5 ab5 - g5 f5 | eb5 - c5 . . . . . | ${rep(X8, 6)} | ab4 c5 eb5 gb5 - eb5 c5 . | g5 . f5 . d5 . b4 .`],
  ['mute', .27, -.2, .24, `${X8} | . . . . . eb5 d5 c5 | ${rep(X8, 5)} | . . . g4 . b4 c5 . | . c5 . c5 . f5 - . | eb5 c5 ab4 c5 . . . . | . g4 . g4 . eb5 - . | c5 a4 g4 eb4 . . . . | . a4 . c5 . f#5 - . | a5 f#5 d5 c5 . . . . | ${X8} | ${X8}`],
  ['mar', .28, .42, .2, '. . . eb4+a4 . . eb4+a4 . | % | . . . eb4+ab4 . . eb4+ab4 . | . . . f4+b4 . . f4+b4 . | . . . eb4+bb4 . . eb4+bb4 . | . . . c4+gb4 . . c4+gb4 . | . . . f4+b4 . . f4+b4 . | . . . eb4+a4 . . . . | . . . eb4+ab4 . . eb4+ab4 . | . . . eb4+c5 . . eb4+c5 . | . . . eb4+g4 . . eb4+g4 . | . . . eb4+a4 . . eb4+a4 . | . . . f#4+c5 . . f#4+c5 . | % | . . . c4+gb4 . . c4+gb4 . | . . . f4+b4 . . f4+b4 .'],
  ['snap', .75, .15, .3, rep('. . x . . . x .', 16)], ['ride', .30, .35, .08, rep('x . x o x . x o', 16)], ['kick', .26, 0, 0, rep('x . . . . . . o', 16)], ['brush', .14, -.3, .1, rep('. . x . . . x .', 16)], ['gho', .12, -.1, .1, rep(`${X8} | . . . . . . . x`, 8)],
] };
// ── 경찰과 도둑 1 「골목 추격전」: 펑크. 튀는 베이스와 클라비, 나팔이 톡톡 ──
const FUNK = { n: 'cr1', bpm: 126, g: 16, room: .8, parts: [
  ['fnk', .42, 0, .02, 'c2 . . c2 . . eb2 . f2 . g2 . bb2 . g2 . | c2 . . c2 . . bb1 . c2 . . . g1 . bb1 . | c2 . . c2 . . eb2 . f2 . g2 . bb2 . g2 . | c2 . c3 . . bb2 . g2 . f2 . eb2 . . bb1 . | f2 . . f2 . . ab2 . bb2 . c3 . eb3 . c3 . | f2 . . f2 . . eb2 . f2 . . . c2 . eb2 . | c2 . . c2 . . eb2 . f2 . g2 . bb2 . g2 . | c2 . c3 . . bb2 . g2 . . g1 . bb1 . b1 . | ab1 . ab2 . . ab1 . ab2 . . ab1 . eb2 . g2 . | bb1 . bb2 . . bb1 . bb2 . . bb1 . f2 . a2 . | c2 . c3 . . c2 . c3 . . c2 . g2 . bb2 . | c2 . . c3 . . c2 . eb2 . f2 . g2 . . . | ab1 . ab2 . . ab1 . ab2 . . ab1 . eb2 . g2 . | g1 . g2 . . g1 . g2 . . g1 . d2 . f2 . | g1 . g1 . g2 . g1 . ab1 . ab1 . ab2 . ab1 . | b1 . . b1 . . b1 . . . g1 . a1 . b1 .'],
  ['clav', .60, .35, .06, `${rep('. . eb4+bb4 . . eb4+bb4 . g3 . . eb4+bb4 . . g4 . .', 4)} | ${rep('. . eb4+ab4 . . eb4+ab4 . c4 . . eb4+ab4 . . c5 . .', 2)} | ${rep('. . eb4+bb4 . . eb4+bb4 . g3 . . eb4+bb4 . . g4 . .', 2)} | . . c4+eb4 . . c4+eb4 . ab3 . . c4+eb4 . . eb4 . . | . . d4+f4 . . d4+f4 . bb3 . . d4+f4 . . f4 . . | ${rep('. . eb4+g4 . . eb4+g4 . c4 . . eb4+g4 . . g4 . .', 2)} | . . c4+eb4 . . c4+eb4 . ab3 . . c4+eb4 . . eb4 . . | . . b3+f4 . . b3+f4 . g3 . . b3+f4 . . d4 . . | ${X16} | ${X16}`],
  ['whis', .20, .1, .24, `c5 . eb5 . f5 . f#5 g5 - - . . . . . . | . . . . g5 . f5 . eb5 . c5 - . . . . | c5 . eb5 . f5 . f#5 g5 - . bb5 . g5 - . . | . . . . f5 . eb5 . c5 . bb4 . c5 - . . | f5 . ab5 . c6 . b5 bb5 - - . . . . . . | . . . . ab5 . g5 . f5 . eb5 - . . . . | g5 . . g5 . . g5 . f5 . eb5 . c5 - . . | . . . . . . . . g4 . bb4 . c5 . d5 . | ${rep(X16, 8)}`],
  ['vib', .22, .1, .2, `c5 . eb5 . f5 . f#5 g5 - - . . . . . . | . . . . g5 . f5 . eb5 . c5 - . . . . | c5 . eb5 . f5 . f#5 g5 - . bb5 . g5 - . . | . . . . f5 . eb5 . c5 . bb4 . c5 - . . | f5 . ab5 . c6 . b5 bb5 - - . . . . . . | . . . . ab5 . g5 . f5 . eb5 - . . . . | ${rep(X16, 10)}`],
  ['brs', .22, -.2, .16, `${X16} | . . . . . . . . . . . . . . eb4+g4+bb4! . | ${X16} | . . . . . . . . . . . . g4+bb4+d5! . . . | ${X16} | . . . . . . . . . . . . . . eb4+ab4+c5! . | ${X16} | eb4+g4+bb4! . . eb4+g4+bb4! . . . . . . . . . . . . | eb5 - - - c5 - - - ab4 . c5 . eb5 . . . | f5 - - - d5 - - - bb4 . d5 . f5 . . . | g5 - - - - - f5 . eb5 . f5 . g5 . . . | . . . . c5+eb5! . . c5+eb5! . bb4+d5 . g4+bb4 . . . . | eb5 - - - c5 - - - ab4 . c5 . eb5 . . . | f5 - - - d5 - - - b4 . d5 . f5 . . . | g4+d5 . g4+d5 . g4+d5 . g4+d5 . ab4+eb5 . ab4+eb5 . ab4+eb5 . ab4+eb5 . | b4+f5! . . b4+f5! . . b4+f5! . . . . . . . . .`],
  ['kick', .52, 0, .01, `${rep('x . . . . . x . . . x . . . . . | x . . x . . x . . . x . . . . .', 7)} | x . . . x . . . x . . . x . . . | x . . x . . x . . . . . x . x .`], ['snr', .38, .05, .1, `${rep('. . . . x . . . . . . . x . . .', 14)} | . . . . x . . . . . . . x . x . | . . . . x . . . x . x x x x x x`], ['gho', .30, .05, .05, rep('. o . . . . . x . x . . . . . o', 15) + ' | ' + X16], ['hat', .22, .35, .02, rep('x . o . x . o . x . o . x . o .', 16)], ['ohat', .10, .35, .04, rep(`${X16} | . . . . . . . . . . . . . . x .`, 8)], ['tamb', .22, -.45, .08, `${rep(X16, 8)} | ${rep('x o x o x o x o x o x o x o x o', 8)}`], ['crash', .15, -.3, .2, `x ${X16.slice(2)} | ${rep(X16, 7)} | x ${X16.slice(2)} | ${rep(X16, 7)}`],
] };
// ── 경찰과 도둑 2 「마지막 30초」: 온음 위. 사이렌처럼 오르내리는 나팔 ──
const F8 = (k) => FUNK.parts[k][4].split(' | ').slice(0, 8).join(' | '), WEE = [['d2', 'a4', 'd5', 'f4'], ['d2', 'a4', 'd5', 'f4'], ['eb2', 'bb4', 'eb5', 'g4'], ['e2', 'bb4', 'e5', 'g4'], ['f2', 'c5', 'f5', 'a4'], ['g2', 'd5', 'g5', 'bb4'], ['g#2', 'd5', 'f5', 'b4'], ['a2', 'e5', 'g5', 'c#5']];
const SIREN = { n: 'cr2', bpm: 148, g: 16, room: .8, parts: [
  ['fnk', .42, 0, .02, F8(0), { tr: 2 }], ['fnk', .40, 0, .02, WEE.map(([b]) => `${b} . ${b} . ${b} . ${b} . ${b} . ${b} . ${b} . ${b} .`).join(' | '), { from: 8 }], ['clav', .55, .35, .05, F8(1), { tr: 2 }], ['clav', .50, .35, .05, WEE.map(([, a, , c]) => `. . ${c}+${a} . . . ${c}+${a} . . . ${c}+${a} . . . ${c}+${a} .`).join(' | '), { from: 8 }],
  ['xyl', .40, .2, .12, F8(2).replace(/-/g, '.'), { tr: 2 }], ['whis', .17, .1, .2, F8(2), { tr: 2 }], ['brs', .25, -.2, .14, F8(4), { tr: 2 }],
  ['brs', .19, -.15, .16, WEE.map(([, a, b, c], i) => (i < 6 ? `${b} - - - ${a} - - - ${b} - - - ${a} - - -` : `${c}+${a}+${b}! . . ${c}+${a}+${b} . . ${c}+${a}+${b}! . . . ${c}+${a}+${b} . ${c}+${a}+${b}! . . .`)).join(' | '), { from: 8 }], ['trem', .25, .5, .2, WEE.map(([, , b]) => `${b} - - - - - - - - - - - - - - -`).join(' | '), { from: 8 }],
  ['kick', .52, 0, .01, `${rep('x . . . x . . . x . . . x . . .', 15)} | x . . . x . . . x . x . x x x x`], ['snr', .38, .05, .1, `${rep('. . . . x . . . . . . . x . . .', 15)} | . . . . x . . . x . x . x x x x`], ['gho', .22, .05, .05, rep('. o . x . . . x . x . o . . . x', 16)], ['hat', .20, .35, .02, rep('x o x o x o x o x o x o x o x o', 16)], ['cow', .25, -.5, .08, `${rep(X16, 8)} | ${rep('x . . . x . . . x . . . x . x .', 8)}`], ['tamb', .24, -.4, .08, rep('. . x . . . x . . . x . . . x .', 16)], ['crash', .17, -.3, .2, `x ${X16.slice(2)} | ${rep(X16, 7)} | x ${X16.slice(2)} | ${rep(X16, 3)} | x ${X16.slice(2)} | ${rep(X16, 3)}`],
] };
const SONGS = { zt0: SNEAK, zt1: RUN, zt2: LAST, cr0: HEIST, cr1: FUNK, cr2: SIREN };

/* ════════ 4. 효과음 ════════ 이름: () => 소리(한 줄) 또는 [왼쪽, 오른쪽]. to = 맞출 크기(LUFS 쯤) */
const bell = (f, d = .5, v = 1) => make(d * 3, (t) => v * Math.min(1, t / .002) * (Math.sin(t * f * TAU) * Math.exp(-t / d) + .4 * Math.sin(t * f * 2.76 * TAU) * Math.exp(-t / (d * .4)) + .16 * Math.sin(t * f * 5.4 * TAU) * Math.exp(-t / (d * .16)))), chime = (ms, gap, d, inst = bell) => mix(gap * ms.length + d * 3, ms.map((m, i) => [i * gap, inst(HZ(m), d), .8])), wet = (x, T, v) => { const n = arr(x.length / SR + T * .7); n.set(x); const [a, b] = room(n, T); return [make(n.length / SR, (t, i) => n[i] + a[i] * v), make(n.length / SR, (t, i) => n[i] + b[i] * v)]; };
const whoosh = (sec, f0, f1, q = 1.4) => filt(noise(sec, (t) => Math.sin(Math.min(1, t / sec) * Math.PI) ** 1.6), 'bp', (t) => f0 + (f1 - f0) * Math.sin(t / sec * Math.PI * .75), q), thud = (f = 90, d = .12) => sweep(d * 4, (t) => f * .55 + f * Math.exp(-t * 34), hit(.002, d)), boing = (f0, f1, sec) => sweep(sec, (t) => f0 + (f1 - f0) * (t / sec) + 26 * Math.sin(t * 90) * Math.exp(-t * 5), hit(.004, sec * .4), (p) => Math.sin(p * TAU) + .25 * Math.sin(p * 2 * TAU)), clank = (f, d = .2) => make(d * 3, (t) => Math.min(1, t / .001) * ([1, 1.48, 2.09, 2.76, 3.61].reduce((s, k, i) => s + Math.sin(t * f * k * TAU + i) * Math.exp(-t / (d / (1 + i * .5))), 0) * .3 + rnd() * .3 * Math.exp(-t / .008)));
const groan = (f, sec, up) => voice(sec, (t) => f * (1 + up * Math.sin(Math.min(1, t / sec) * Math.PI) + .035 * Math.sin(t * 27) + .02 * Math.sin(t * 61)), hold(.09, sec * .7, sec * .3), [[0, 330, 780], [sec * .4, 640, 1080], [sec, 350, 720]], .16), chomp = () => mix(.3, [[0, filt(noise(.05, hit(.001, .012)), 'bp', 1900, 1.4), 1.6], [0, sweep(.1, (t) => 420 - 2400 * t, hit(.002, .03)), .9], [.09, filt(noise(.07, hit(.001, .016)), 'bp', 1250, 1.6), 2], [.09, thud(130, .035), 1]]);
/** 여럿이 「예~이!」 */
const crowd = (sec, n, up = 1) => { const L = []; for (let i = 0; i < n; i++) { const f = 235 + 250 * Math.abs(rnd()), t0 = Math.abs(rnd()) * .16, s = sec * (.72 + .22 * Math.abs(rnd())); L.push([t0, voice(s, (t) => f * (1 + up * .22 * Math.min(1, t * 4) + .02 * Math.sin(t * (30 + i))), hold(.05, s * .6, s * .4), [[0, 480, 1900], [.16, 520, 1950], [.4, 330, 2300], [s, 320, 2250]], .2), .4]); } return mix(sec + .2, L); }, claps = (sec, n) => mix(sec, Array.from({ length: n }, () => [Math.abs(rnd()) * (sec - .15), D.clap(), .25 + .2 * Math.abs(rnd())]));
const pea = (sec, trill = 1) => mix(sec + .05, [[0, sweep(sec, (t) => 2350 + 240 * Math.sin(t * TAU * 31) * trill + 90 * Math.min(1, t * 20), hold(.012, sec - .04, .04), (p) => Math.sin(p * TAU) + .2 * Math.sin(p * 2 * TAU))], [0, mul(filt(noise(sec, hold(.012, sec - .04, .04)), 'bp', 2500, 3), .35)]]);
const wee = (sec, a = 640, b = 960) => sweep(sec, (t) => { const u = (t % .72) / .72; return u < .5 ? a : b; }, hold(.03, sec - .25, .25), (p) => Math.sin(p * TAU) + .33 * Math.sin(p * 3 * TAU) + .12 * Math.sin(p * 5 * TAU));
const FX = {
  // 튜토리얼 · 두루 쓰는 것
  tock: [-25, () => mix(.3, [[0, D.wb2(), .8], [0, thud(125, .03), .9]])],
  tap: [-24, () => mix(.08, [[0, sweep(.06, () => 1250, hit(.001, .012))], [0, D.wb(), .4]])], pop: [-23, () => sweep(.14, (t) => 420 + 3600 * t, hit(.003, .035))], swish: [-26, () => whoosh(.32, 500, 3600)], step: [-30, () => mix(.12, [[0, thud(150, .018), .8], [0, filt(noise(.05, hit(.001, .011)), 'bp', 900, .9), .9]])], tick: [-22, () => mix(.2, [[0, sweep(.1, () => 1180, hit(.001, .02))], [0, bell(1180, .06), .5]])],
  ready: [-21, () => wet(chime([67, 72, 76], .09, .22), .6, .3)], good: [-22, () => wet(chime([76, 83], .07, .2), .6, .3)], great: [-20, () => wet(chime([72, 76, 79, 84], .065, .24), .8, .3)], star: [-19, () => wet(mix(1.6, [[0, chime([79, 84, 88, 91, 96], .055, .26)], [.24, make(.9, (t) => rnd() * .05 * Math.exp(-t * 4) * (Math.sin(t * 190) > .4 ? 1 : 0))]]), 1, .35)], hint: [-25, () => wet(chime([81, 88], .1, .16), .5, .25)], score: [-20, () => wet(mix(1.1, [[0, chime([83, 88], .075, .3)], [0, clank(2100, .05), .3]]), .7, .3)],
  fanfare: [-17, () => wet(mix(2, [[0, I.brs(67, .12)], [0, I.brs(72, .12), .7], [.14, I.brs(67, .1)], [.28, I.brs(72, .16)], [.28, I.brs(76, .16), .8], [.46, I.brs(79, .75)], [.46, I.brs(76, .75), .8], [.46, I.brs(72, .75), .7], [.46, D.crash(), .5], [.46, D.timp(), .9]]), 1.1, .3)], cheer: [-20, () => wet(mix(1.6, [[0, crowd(1.2, 12)], [.12, claps(1.4, 26), .5]]), .8, .25)],
  charge: [-27, () => sweep(3, (t) => 240 * Math.pow(2, t / 3 * 1.6), (t) => (.35 + .65 * t / 3) * Math.min(1, t * 20) * (.7 + .3 * Math.sin(t * TAU * (6 + t * 4))) * (t > 2.9 ? (3 - t) * 10 : 1), (p) => Math.sin(p * TAU) + .2 * Math.sin(p * 2 * TAU))],
  // 좀비 동네
  groan0: [-23, () => groan(205, .95, .32)], groan1: [-23, () => groan(168, 1.15, .22)], groan2: [-23, () => groan(262, .7, .42)], roll: [-23, () => mix(.42, [[0, whoosh(.36, 420, 2500)], [.02, sweep(.3, (t) => 300 + 1700 * t, (t) => Math.sin(Math.min(1, t / .3) * Math.PI) * .22)], [.3, thud(120, .03), .6]])], lunge: [-20, () => mix(.6, [[0, groan(230, .5, .7), 1.1], [0, whoosh(.42, 260, 1500), .9]])],
  bite: [-18, () => wet(mix(.8, [[0, chomp(), 1.2], [.16, boing(330, 150, .5), .5]]), .5, .2)], bit: [-17, () => wet(mix(1.3, [[0, chomp(), 1.3], [.16, boing(520, 95, .95), .7], [.2, groan(190, .9, -.25), .5]]), .7, .25)], turn: [-20, () => wet(mix(1.5, [...Array.from({ length: 13 }, (_, i) => [i * .085 + .02 * Math.abs(rnd()), sweep(.11, (t) => 190 + i * 38 + 2100 * t, hit(.004, .035)), .55]), [.7, groan(215, .75, .45), .9]]), .6, .2)], catch: [-18, () => wet(mix(1, [[0, chomp(), 1.1], [.17, chime([76, 81, 85], .06, .22), .7]]), .6, .25)],
  heart: [-22, () => mix(.42, [[0, thud(78, .07), 1.1], [.15, thud(66, .08), .85]])], switch: [-18, () => wet(mix(1.5, [[0, clank(420, .05), .8], [0, thud(160, .04), .8], [.05, sweep(.5, (t) => 96 + 48 * Math.min(1, t * 3), (t) => .22 * Math.min(1, t * 9) * Math.exp(-t * 4), saw)], [.1, chime([74, 81, 86], .07, .4), .75]]), .9, .3)],
  power: [-17, () => { const L = [[0, D.rise().subarray(SR * .5), .35]]; [62, 69, 74, 78, 81, 86, 90, 93].forEach((m, i) => L.push([.6 + i * .085, bell(HZ(m), .5), .34])); for (const m of [62, 66, 69, 74, 78]) L.push([1.2, I.str(m, 1.1), .3]); L.push([1.2, D.timp(), .6], [1.2, D.crash(), .3]); return wet(mix(2.8, L), 1.4, .35); }], blackout: [-18, () => wet(mix(1.6, [[0, sweep(1.1, (t) => 62 + 420 * Math.exp(-t * 3.4), (t) => .5 * Math.exp(-t * 1.6) * Math.min(1, t * 60), (p) => saw(p) * .5 + Math.sin(p * TAU) * .6)], [0, clank(310, .06), .6], [1, thud(70, .16), 1.2]]), 1, .3)],
  reveal: [-16, () => wet(mix(1.9, [[0, I.brs(50, .2), .9], [0, I.brs(56, .2), .8], [0, I.brs(62, .2), .7], [0, D.timp()], [.3, I.brs(51, .85), .9], [.3, I.brs(57, .85), .8], [.3, I.brs(63, .85), .8], [.3, D.timp(), 1.2], [.3, D.crash(), .4], [.42, pipe(HZ(81), 1.1, 2, (k) => (k < 2 ? .5 : .05), hold(.12, .7, .4), .03, -.3), .7]]), 1.2, .3)], last: [-17, () => wet(mix(2.2, [[0, D.timp()], [.24, D.timp(), .8], [.48, D.timp(), 1.2], [.48, I.trem(69, 1.3), .5], [.48, I.trem(75, 1.3), .5], [.48, I.brs(57, .4), .7], [.9, I.whis(81, .5), .5]]), 1.1, .3)],
  horn: [-17, () => wet(mix(1, [0, .24].flatMap((t, i) => [349, 440].map(f => [t, pipe(f, i ? .5 : .15, 9, (k) => Math.exp(-(k - 1) * .34) * .5, hold(.014, i ? .44 : .13, .05)), .7]))), .7, .3)], motor: [-22, () => { const x = sweep(2.6, (t) => 52 + 16 * Math.exp(-((t - .4) ** 2) * 6) - 7 * t, (t) => Math.min(1, t * 2.4) * (t > 1.7 ? Math.max(0, 1 - (t - 1.7) / .9) : 1), (p) => saw(p) * .6 + sq(p * 2 % 1) * .25); return mix(2.6, [[0, filt(x, 'lp', 420, 1.1)], [1.7, whoosh(.7, 5200, 2400, .8), .4]]); }], door: [-24, () => mix(.8, [[0, filt(noise(.5, (t) => Math.min(1, t * 30) * Math.exp(-t * 6)), 'bp', (t) => 4600 - 3600 * t, 1)], [.42, thud(120, .04), .8]])], board: [-21, () => wet(chime([79, 84], .06, .18), .5, .2)], escape: [-17, () => wet(mix(1.9, [[0, chime([74, 78, 81, 86, 90], .08, .34), .8], [.42, I.brs(74, .7), .5], [.42, I.brs(78, .7), .45], [.42, I.brs(81, .7), .45], [.42, D.crash(), .3]]), 1, .3)],
  end: [-17, () => wet(mix(1.6, [[0, pea(.16), .8], [.22, pea(.16), .8], [.44, pea(.75), .9]]), .9, .25)],
  // 경찰과 도둑
  whistle: [-17, () => wet(mix(.95, [[0, pea(.14)], [.19, pea(.62)]]), .7, .25)], siren: [-20, () => wet(wee(2.16), .8, .25)], jewel: [-19, () => wet(mix(1.3, [[0, chime([84, 91, 96, 103], .05, .3)], [.04, chime([88, 95, 100], .06, .22), .4]]), .9, .35)], drop: [-20, () => wet(mix(.9, [[0, bell(1980, .16), .8], [.13, bell(1760, .13), .6], [.23, bell(1870, .1), .45], [.3, bell(1810, .08), .3], [0, boing(500, 220, .3), .4]]), .6, .25)],
  // 배고픈 좀비: 배에서 꼬르륵(물방울이 낮게 굴러가는 소리) · 음료: 꿀꺽꿀꺽 슝 · 헛손질: 미끄러지는 휘파람
  hungry: [-18, () => wet(mix(1.5, [[0, sweep(.62, (t) => 96 + 34 * Math.sin(t * 31) + 40 * t, (t) => .5 * Math.sin(Math.min(1, t / .62) * Math.PI) * (.55 + .45 * Math.sin(t * 58)))], [.5, sweep(.7, (t) => 150 - 70 * t + 30 * Math.sin(t * 44), (t) => .45 * Math.sin(Math.min(1, t / .7) * Math.PI) * (.5 + .5 * Math.sin(t * 71)))], ...[.1, .24, .41, .66, .8, 1.02].map((t, i) => [t, boing(170 + 40 * (i % 3), 330 + 60 * (i % 2), .11), .4])]), .5, .15)],
  drink: [-20, () => mix(1.1, [[0, boing(230, 470, .13), .8], [.17, boing(250, 520, .13), .9], [.34, boing(270, 600, .15), 1], [.5, whoosh(.5, 500, 2600, 1.2), .8], [.52, chime([79, 86], .06, .16), .5]])],
  miss: [-22, () => mix(.6, [[0, whoosh(.22, 700, 1700, 1.2), .5], [.12, boing(640, 210, .4), .9]])],
  cuff: [-18, () => wet(mix(.7, [[0, clank(1450, .05), 1], [.09, clank(1720, .07), 1.1], [.09, thud(150, .03), .8], [.2, boing(420, 210, .35), .45]]), .5, .2)], gate: [-17, () => wet(mix(1.3, [[0, filt(sweep(.42, (t) => 210 + 160 * t + 22 * Math.sin(t * 130), (t) => .4 * Math.min(1, t * 8), saw), 'bp', 1400, 2)], [.42, clank(330, .22), 1.3], [.42, thud(95, .12), 1.2], [.6, clank(1250, .05), .6]]), 1, .3)], rattle: [-23, () => mix(.4, [0, .07, .13, .2, .27].map((t, i) => [t, clank(760 + 130 * (i % 3), .035), .7 - i * .08]))], smoke: [-19, () => wet(mix(1.1, [[0, thud(110, .07), 1], [0, filt(noise(1, (t) => Math.min(1, t * 60) * Math.exp(-t * 4.2)), 'lp', (t) => 3000 * Math.exp(-t * 3) + 300, .8), 1.4], [.02, sweep(.3, (t) => 700 - 1500 * t, hit(.004, .07)), .4]]), .7, .2)],
  alarm: [-20, () => wet(mix(1.4, Array.from({ length: 13 }, (_, i) => [i * .085, bell(i % 2 ? 1320 : 1245, .1), .5])), .6, .2)], jailbreak: [-15.5, () => wet(mix(2.5, [[0, clank(300, .2), 1.2], [0, thud(100, .14), 1.4], [0, D.crash(), .5], [.12, chime([67, 72, 76, 79, 84], .07, .3), .8], [.46, I.brs(72, .16), .6], [.46, I.brs(76, .16), .6], [.66, I.brs(79, .8), .7], [.66, I.brs(76, .8), .6], [.66, I.brs(72, .8), .6], [.5, crowd(1.5, 12), .9], [.7, claps(1.6, 24), .4]]), 1.1, .28)],
  // 음악 갈아탈 때
  lift: [-21, () => wet(mix(1.9, [[0, D.rise(), .9], [1.17, D.crash(), .6]]), .8, .2)],
};
function bake(k) { seed = 7 + [...k].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 100000, 0); if (SONGS[k]) return song(SONGS[k]); const [to, f] = FX[k], y = f(), L = Array.isArray(y) ? y[0] : y, R = Array.isArray(y) ? y[1] : null, m = 60; for (const x of R ? [L, R] : [L]) { let hi = x.length - 1; while (hi > 0 && Math.abs(x[hi]) < 1e-4) hi--; for (let i = 0; i < m && i <= hi; i++) x[hi - i] *= i / m; } if (!R) { const o = master(L, L.slice(), to); return { L: o.L, R: null }; } return master(L, R, to); }

/* ════════ 5. 틀기 ════════ */
// 게임·틀·튜토리얼이 부르는 이름 → [효과음, 크기, 몇 초 뒤, 빠르기]. 이름이 효과음과 같으면 안 적음
const CUE = {
  zt: { groan: [['groan*', 1]], bus: [['horn', 1], ['motor', .9, .35]], gate: [['door', 1]], score: [['score', 1]], near: [['swish', 1], ['good', .6, .12]], item: [['star', 1]], got: [['pop', 1], ['great', .8, .05]], cure: [['star', 1], ['great', .9, .22], ['cheer', .5, .5]], rush: [['alarm', 1], ['last', .5, .1]], king: [['fanfare', .7], ['groan*', .8, .3]], win: [['fanfare', 1]], out: [['bit', 1]] },
  cr: { catch: [['cuff', 1], ['whistle', .5, .12]], pick: [['jewel', 1]], gem: [['jewel', 1]], home: [['score', 1], ['jewel', .5, .08]], jail: [['gate', 1]], clank: [['gate', 1]], break: [['jailbreak', 1]], free: [['jailbreak', 1]], rescue: [['jailbreak', 1]], shake: [['rattle', 1]], newcop: [['siren', .8]], near: [['swish', 1], ['good', .6, .12]], caught: [['cuff', 1], ['gate', .7, .55]], jailed: [['gate', 1]], rush: [['alarm', 1], ['last', .5, .1]], win: [['fanfare', 1]], out: [['cuff', 1]], go: [['whistle', 1], ['siren', .7, .5]], blackout: [['whistle', .8]], reveal: [['siren', 1]], bite: [['cuff', 1]], bit: [['cuff', 1], ['gate', .8, .5]], switch: [['score', 1]], groan: [['siren', .7]], lunge: [['roll', 1.2, 0, .8]] },
}, COMMON = ['tap', 'tock', 'pop', 'swish', 'step', 'tick', 'ready', 'good', 'great', 'star', 'hint', 'score', 'fanfare', 'cheer', 'charge', 'roll', 'heart', 'end', 'last', 'escape', 'miss'], ONLY = { zt: ['groan0', 'groan1', 'groan2', 'lunge', 'bite', 'bit', 'turn', 'catch', 'switch', 'power', 'blackout', 'reveal', 'horn', 'motor', 'door', 'board', 'hungry', 'drink', 'alarm'], cr: ['whistle', 'siren', 'jewel', 'drop', 'cuff', 'gate', 'rattle', 'smoke', 'alarm', 'jailbreak'] };
/** 소리 통로. 브라우저가 첫 손길 전에는 막으므로 누를 때마다 열어 봄(아이폰은 손을 뗄 때 열림). 화면이 숨으면 쉼 */
const line = (() => { let ac = null; const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); if (ac.state !== 'running' && !document.hidden) { const r = ac.resume(); if (r && r.catch) r.catch(() => { }); } } catch (e) { } };
  if (typeof document !== 'undefined') { for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, wake, true); if (navigator.userActivation && navigator.userActivation.hasBeenActive) wake(); document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { const r = ac.suspend(); if (r && r.catch) r.catch(() => { }); } else wake(); }); } return () => ac; })();
/** 소리 창고: 작업자가 만들어 주는 대로 쌓아 둠 */
function shelf(kind, names, muted, vol) {
  const raw = new Map(), bufs = new Map(); let ac = null, out = null, w = null;
  const got = (d) => { raw.set(d.k, d); if (S.onGot) S.onGot(d.k); };
  try { w = new Worker('/town-snd.js', { type: 'module' }); w.onmessage = (e) => { if (e.data.done) { w.terminate(); w = null; } else got(e.data); }; w.onerror = () => { w = null; slow(names.filter(k => !raw.has(k))); }; w.postMessage(names); } catch (e) { slow(names); }
  function slow(l) { l = l.slice(); const go = () => { const k = l.shift(); if (!k || (SONGS[k] && l.length < 0)) return; if (!SONGS[k]) try { const o = bake(k); got({ k, L: o.L, R: o.R }); } catch (e) { } setTimeout(go, 60); }; setTimeout(go, 1500); }   // 작업자가 막힌 브라우저: 효과음만 틈틈이
  const S = {
    raw, get ac() { return ac; }, get out() { return out; },
    on() { const a = line(); if (!a || a.state !== 'running') return false; if (a !== ac) { ac = a; bufs.clear(); out = ac.createGain(); out.gain.value = 1; const c = ac.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 5; c.attack.value = .004; c.release.value = .16; out.connect(c).connect(ac.destination); if (S.onAC) S.onAC(ac); } return true; },
    buf(k) { let b = bufs.get(k); if (!b) { const d = raw.get(k); if (!d) return null; b = ac.createBuffer(d.R ? 2 : 1, d.L.length, SR); b.copyToChannel(d.L, 0); if (d.R) b.copyToChannel(d.R, 1); bufs.set(k, b); if (SONGS[k]) d.L = d.R = null; } return b; },
    /** 효과음 하나 */
    play(k, v = 1, at = 0, rate = 1, pan = 0) { if (muted() || !S.on()) return false; const b = S.buf(k); if (!b) return false; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v * vol; s.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p).connect(out); } else g.connect(out); s.start(ac.currentTime + at); s.onended = () => g.disconnect(); return true; },
  };
  return S;
}
/** K.snd. 같은 소리가 한꺼번에 몰리면(60ms 안) 한 번만 */
function caller(kind, S, big) { const T = CUE[kind] || {}, was = {}; let gi = 0; return (name, o) => {
  const O = typeof o === 'number' ? (name === 'tick' ? {} : { v: o }) : o || {}, now = performance.now(); if (now - (was[name] || -1e9) < 60) return true; const L = T[name] || [[name, 1]]; let ok = false;
  for (const [k0, v, at = 0, rate = 1] of L) { const k = k0 === 'groan*' ? 'groan' + (gi++ % 3) : k0; if (!FX[k]) continue; let r = rate * (name === 'tick' ? 1 + .06 * (typeof o === 'number' ? clamp(5 - o, 0, 5) : clamp(O.n || 0, 0, 5) * 1.5) : k === 'step' || k[0] === 'g' ? .93 + Math.random() * .14 : 1); if (k === 'charge' && O.ms) r = 3000 / O.ms; ok = S.play(k, v * (O.v ?? 1), at + (O.at || 0), r, O.pan || 0) || ok; }
  if (ok) { was[name] = now; if (big) big(name); } return ok;
}; }

/** 빔: 효과음 + 음악 */
export function sndHost(K, G) {
  const kind = G.kind; if (!SONGS[kind + '0']) return null; const names = [...COMMON, ...ONLY[kind], 'lift', kind + '0', kind + '1', kind + '2'], S = shelf(kind, names, () => HK.muted, .95);
  const VOL = { low: -19, mid: -13 }, BIG = { reveal: 1.6, last: 1.8, bus: 2, break: 2.4, free: 2.4, rescue: 2.4, power: 2, escape: 1.2, end: 1.6, fanfare: 1.6, bite: .5, catch: .6, switch: 1, siren: 1.6, go: 1.8, blackout: 1.4 };
  let bus = null, cur = null, want = -1, soft = 0, left = 999, hot = false, last1 = false, quiet = true, lv = -1, beat = 0; S.onAC = (ac) => { bus = ac.createGain(); bus.gain.value = 1; bus.connect(ac.destination); cur = null; };
  /** 큰 소리가 나는 동안 음악을 살짝 낮춤 */
  const duck = (n) => { const s = BIG[n]; if (!s || !bus) return; const g = bus.gain, t = S.ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.42, t, .03); g.setTargetAtTime(1, t + s, .35); };
  const say = caller(kind, S, duck), level = () => (HK.muted || !window.BGM || BGM.vol === 'off' ? 0 : dB(VOL[BGM.vol] + soft));
  function stop(sec) { if (!cur) return; const t = S.ac.currentTime; cur.g.gain.cancelScheduledValues(t); cur.g.gain.setTargetAtTime(0, t, sec / 4); try { cur.s.stop(t + sec + .1); } catch (e) { } cur = null; lv = -1; }
  /** 곡 갈아타기: 지금 마디가 끝나는 때 새 곡의 첫 박 */
  function tune() {
    if (!S.on() || !bus) return; const v = level(); if (want < 0 || !v) { if (cur) stop(want < 0 ? .5 : .1); return; } const k = kind + want; if (cur && cur.k === k) { if (Math.abs(v - lv) > 1e-4) { cur.g.gain.setTargetAtTime(v, S.ac.currentTime, .25); lv = v; } return; }
    if (cur && cur.to) return; const b = S.buf(k); if (!b) return; const ac = S.ac, now = ac.currentTime; let t = now + .06;
    if (cur) { const bar = 240 / SONGS[cur.k].bpm; t = cur.t0 + Math.ceil((now + .12 - cur.t0) / bar) * bar; if (want > +cur.k.slice(-1)) S.play('lift', .55, Math.max(0, t - now - 1.17)); cur.g.gain.setValueAtTime(lv, t); cur.g.gain.linearRampToValueAtTime(0, t + .07); try { cur.s.stop(t + .1); } catch (e) { } }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(cur ? v : 0, t); if (!cur) g.gain.linearRampToValueAtTime(v, t + .5); s.connect(g).connect(bus); s.start(t); cur = { k, s, g, t0: t }; lv = v;
  }
  /** 지금 긴장: -1 없음 · 0 살금살금 · 1 추격 · 2 마지막 */
  function mood(p) { const ph = p.phase; soft = 0; if (ph === 'break') { soft = -5; return 0; } if (ph !== 'play') return -1; if (p.sub === 'tut') { soft = -5; return 0; } if (['hide', 'scatter', 'run', 'ready', 'go'].includes(p.sub)) return 0; return left <= 30.5 || last1 || hot ? 2 : 1; }
  const mine = () => S.raw.has(kind + '0') && S.raw.has(kind + '1'), hush = () => { if (window.BGM && want >= 0 && mine()) BGM.scene(null, { fade: .25 }); };
  K.snd = (name, o) => { if (name === 'left') { left = typeof o === 'number' ? o : left; return false; } if (name === 'last') last1 = true; if (name === 'bus') hot = true; return say(name, o); };   // 'left' 는 거짓: 10초·5초 알림은 다른 게임과 같은 소리(BGM.left)
  S.onGot = (k) => { if (SONGS[k] && want >= 0) hush(); };
  const steps = new Map(); let pollT = 0;
  return window.SND = K.use({
    phase(p, prev) { if (p.phase !== 'play' || prev !== 'play') { hot = last1 = false; left = 999; } want = mood(p); hush(); tune(); }, round() { hot = last1 = false; left = 999; },
    frame(p, t) {
      if (t > pollT) { pollT = t + 240; const w = mood(p); if (w !== want) { want = w; hush(); } tune(); }
      // 화면 가운데 뛰는 사람들의 발소리
      if (p.phase === 'play' && K.E && K.view && t > beat) { let n = 0; for (const [id, w] of K.E.who) { if (!w.on || w.a.y < .4) continue; const d = Math.hypot(w.x - K.view.x, w.z - K.view.z); if (d > 7) continue; const s = Math.sin(w.a.x) > 0, o = steps.get(id); if (o !== s) { steps.set(id, s); if (o != null && n < 2 && S.play('step', .55 * (1 - d / 8), 0, .9 + Math.random() * .25)) { n++; beat = t + 45; } } } }
      return null;
    },
    get state() { return { want, k: cur && cur.k, lv, left, have: [...S.raw.keys()].length, all: names.length }; }, S, play: (n, o) => K.snd(n, o),
  });
}

/** 폰: 효과음만 작게 */
export function sndPlay(K, G) {
  const kind = G.kind; if (!CUE[kind]) return null; const S = shelf(kind, [...COMMON, ...ONLY[kind]], () => PK.muted, .55), say = caller(kind, S); let foot = null, moanAt = 0; K.snd = (name, o) => { if (name === 'left') return false; if (name === 'heart') return S.play('heart', .35 + .65 * clamp(typeof o === 'number' ? o : .6, 0, 1), 0, 1); return say(name, o); };
  return window.SND = K.use({
    frame(p, t) {
      if (p.phase !== 'play' || !K.me.ready) return null; const me = K.me, w = K.E && K.E.who.get(K.my());
      if (w && me.v > .5 && me.st !== 'e') { const s = Math.sin(w.a.x) > 0; if (foot !== s) { foot = s; if (t > me.dashEnd) S.play('step', .3 + .35 * clamp(me.v / 4, 0, 1), 0, .92 + Math.random() * .18, s ? .15 : -.15); } }
      // 가까운 좀비가 가끔 「우어~」. 오는 쪽 귀에서 들림 (정체를 숨기는 동안과 내가 좀비일 때는 조용히)
      if (kind === 'zt' && p.sub !== 'tut' && p.sub !== 'hide' && me.st === 'h' && t > moanAt) { let b = null, bd = 12; for (const [id, e] of K.S.map) if (e.f & 8 && id !== K.my()) { const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < bd) { bd = d; b = e; } } if (b) { const a = Math.atan2(b.x - me.x, b.z - me.z) - (K.flat ? Math.PI : K.cy); say('groan', { v: .9 * (1 - bd / 14), pan: -Math.sin(a) * .8 }); moanAt = t + 1500 + bd * 170 + Math.random() * 1400; } else moanAt = t + 300; }
      return null;
    }, S,
  });
}

/* 작업자로 불렸을 때: 달라는 이름을 차례로 만들어 보냄 */
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function') self.onmessage = (e) => { for (const k of e.data) try { const o = bake(k); self.postMessage({ k, L: o.L, R: o.R }, o.R ? [o.L.buffer, o.R.buffer] : [o.L.buffer]); } catch (err) { console.warn('소리', k, err.message); } self.postMessage({ done: 1 }); };
export { bake, lufs, SONGS, FX, SR, CUE, COMMON, ONLY };
