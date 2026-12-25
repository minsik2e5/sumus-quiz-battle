# 대기실 음악 「섬」 — 새로 지은 곡. 느긋한 우쿨렐레 + 마림바 + 휘파람 + 베이스 + 셰이커. 끊김 없이 도는 32마디.
# 만들기: python3 tools/bgm/island.py 섬.wav (numpy 필요, 약 8초). 앞뒤가 이어져 그대로 반복 재생하면 됨
import numpy as np, sys, wave
SR = 44100; BPM = 96; BARS = 32; SW = 0.58                      # SW: 8분음표 살짝 스윙
rng = np.random.default_rng(7)
L = int(round(BARS * 4 * 60 / BPM * SR)); beat = 60 / BPM
NAMES = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def n2m(s):
    p = NAMES[s[0]]; i = 1
    while s[i] in '#b': p += 1 if s[i] == '#' else -1; i += 1
    return p + 12 * (int(s[i:]) + 1)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def at(bar, e):                                                    # e = 그 마디의 8분음표 자리(소수 가능) → 초
    b, f = divmod(e, 2); return (bar * 4 + b + (f * SW if f <= 1 else SW + (f - 1) * (1 - SW))) * beat
bus = {k: np.zeros((L, 2)) for k in ('uke', 'mar', 'whi', 'bass', 'perc', 'bell')}
def put(name, t, s, g=1.0, pan=0.0):                               # 끝을 넘으면 처음으로 이어 붙임 → 반복해도 안 끊김
    i = (int(t * SR) + np.arange(len(s))) % L; a = (pan + 1) * np.pi / 4
    np.add.at(bus[name][:, 0], i, s * g * np.cos(a) * 1.414); np.add.at(bus[name][:, 1], i, s * g * np.sin(a) * 1.414)
def fade(s, n=300): s[-n:] *= np.linspace(1, 0, n); return s
cache = {}
def pluck(m, dur=1.6, bright=1.0, T0=0.95, pos=0.23, v=0):         # 나일론 줄 튕김: 배음마다 따로 사라짐
    k = (m, dur, bright, T0, pos, v)
    if k in cache: return cache[k]
    f = hz(m) * 2 ** (rng.normal(0, 1.5) / 1200); t = np.arange(int(dur * SR)) / SR; s = np.zeros_like(t); T = T0 * (330 / f) ** 0.35
    for h in range(1, 26):
        fh = f * h * np.sqrt(1 + 0.00008 * h * h)
        if fh > 9500: break
        a = abs(np.sin(np.pi * h * pos)) / h ** 1.15 * np.exp(-h / (9 * bright)); s += a * np.sin(2 * np.pi * fh * t + rng.uniform(0, 0.6)) * np.exp(-t / (T / (1 + 0.32 * (h - 1))))
    n = int(0.012 * SR); s[:n] += np.convolve(rng.normal(0, 1, n), np.ones(7) / 7, 'same') * np.linspace(1, 0, n) * 0.10 * bright
    s *= 1 - np.exp(-t / 0.0012); cache[k] = fade(s); return cache[k]
def marimba(m, dur=1.3, v=1.0):
    f = hz(m); t = np.arange(int(dur * SR)) / SR; T = 0.42 * (523 / f) ** 0.6
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / T) + 0.20 * v * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / (T * 0.22)) + 0.05 * v * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t / 0.02)
    return fade(s * (1 - np.exp(-t / 0.0015)))
def bell(m, dur=1.8):
    f = hz(m); t = np.arange(int(dur * SR)) / SR
    return fade((np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55) + 0.25 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.18)) * (1 - np.exp(-t / 0.002)))
def whistle(m, dur, prev=None):                                    # 휘파람: 살짝 밀어 올리고 떨림
    n = int((dur + 0.10) * SR); t = np.arange(n) / SR; f = np.full(n, float(m)); f += (-0.7 if prev is None else np.clip(prev - m, -2, 2) * 0.8) * np.exp(-t / 0.028)
    f += 0.16 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.18) / 0.25, 0, 1); ph = 2 * np.pi * np.cumsum(hz(f)) / SR
    br = np.convolve(rng.normal(0, 1, n), np.ones(5) / 5, 'same') * 0.018
    env = np.clip(t / 0.045, 0, 1) * np.clip((dur + 0.10 - t) / 0.10, 0, 1); env = env * env * (3 - 2 * env)
    return (np.sin(ph) + 0.10 * np.sin(2 * ph) + 0.03 * np.sin(3 * ph) + br) * env
def bass(m, dur):
    f = hz(m); t = np.arange(int((dur + 0.08) * SR)) / SR; s = np.zeros_like(t)
    for h, a in ((1, 1), (2, .55), (3, .22), (4, .10), (5, .05)): s += a * np.sin(2 * np.pi * f * h * t) * np.exp(-t / (0.85 / (1 + 0.5 * (h - 1))))
    return s * (1 - np.exp(-t / 0.004)) * np.clip((dur + 0.08 - t) / 0.08, 0, 1)
def band(n, lo, hi):
    F = np.fft.rfft(rng.normal(0, 1, n)); fr = np.fft.rfftfreq(n, 1 / SR); F *= 1 / (1 + (lo / np.maximum(fr, 1)) ** 6) / (1 + (fr / hi) ** 6); s = np.fft.irfft(F, n); return s / np.abs(s).max()
SH = [band(int(0.075 * SR), 4200, 10500) * np.sin(np.pi * np.linspace(0, 1, int(0.075 * SR)) ** 0.6) ** 2 for _ in range(6)]
def conga(f, T, slap=0.0):
    t = np.arange(int(0.4 * SR)) / SR; s = np.sin(2 * np.pi * (f * t + f * 0.35 * 0.02 * (1 - np.exp(-t / 0.02)))) * np.exp(-t / T); s[:len(SH[0])] += SH[0] * slap; return fade(s * (1 - np.exp(-t / 0.0015)))
def snap():
    n = int(0.05 * SR); return band(n, 1300, 3800) * np.exp(-np.arange(n) / SR / 0.011)

# ── 화음: 우쿨렐레 네 줄(솔도미라) 손 모양 → 소리 나는 음
UK = dict(C6=(0,0,0,0), Am7=(0,0,0,0), Cmaj7=(0,0,0,2), C=(0,0,0,3), Dm7=(2,2,1,3), G7=(0,2,1,2), Em7=(0,2,0,2), A7=(0,1,0,0), Fmaj7=(2,4,1,3), Fm6=(1,2,1,3), G7s=(0,2,1,3), D7=(2,2,2,3), F=(2,0,1,0), Gsus=(0,2,3,3), Am=(2,0,0,0), E7=(1,2,0,2))
OPEN = (67, 60, 64, 69); voic = lambda c: [o + f for o, f in zip(OPEN, UK[c])]
A = ['C', 'Em7', 'Dm7', 'G7', 'Em7', 'A7', 'Dm7/G7', 'C6']; A2 = ['C', 'Em7', 'Dm7', 'G7', 'Em7', 'A7', 'Dm7/G7', 'C']
B = ['Fmaj7', 'Fm6', 'Em7', 'A7', 'Dm7', 'G7', 'Cmaj7', 'G7s']; A3 = ['C', 'Em7', 'Dm7', 'G7', 'Em7', 'A7', 'Dm7/G7', 'C6']
CH = A + A2 + B + A3
ROOT = dict(C='C3', C6='C3', Cmaj7='C3', Em7='E2', Dm7='D3', G7='G2', A7='A2', Fmaj7='F2', Fm6='F2', G7s='G2')
FIFTH = dict(C='G2', C6='G2', Cmaj7='G2', Em7='B2', Dm7='A2', G7='D3', A7='E3', Fmaj7='C3', Fm6='C3', G7s='D3')
TONES = dict(C='CEGA', C6='CEGA', Cmaj7='CEGB', Em7='EGBD', Dm7='DFACE', G7='GBDFE', Fmaj7='FACEG', G7s='GCDFA')
TON = {k: {NAMES[c] for c in v} for k, v in TONES.items()}; TON['A7'] = {9, 1, 4, 7}; TON['Fm6'] = {5, 8, 0, 2, 7}

# ── 멜로디 (음:8분음표 길이, r = 쉼)
def mel(s): return [[(t.split(':')[0], float(t.split(':')[1])) for t in b.split()] for b in s.strip().split('|')]
M1 = mel('r:1 E5:1 G5:1 A5:1 G5:2 E5:2 | r:1 D5:1 E5:1 G5:1 B4:3 r:1 | r:1 D5:1 F5:1 A5:1 F5:2 D5:2 | E5:1 D5:1 B4:2 D5:3 r:1 | r:1 E5:1 G5:1 B5:1 G5:2 E5:1 D5:1 | C#5:2 E5:1 G5:4 r:1 | F5:1 E5:1 D5:2 B4:1 D5:1 F5:1 G5:1 | E5:3 D5:1 C5:3 r:1')
M2 = mel('r:1 E5:1 G5:1 A5:1 C6:2 G5:2 | r:1 G5:1 E5:1 D5:1 B4:3 r:1 | r:1 D5:1 F5:1 A5:1 C6:2 A5:2 | G5:1 F5:1 D5:2 B4:3 r:1 | r:1 E5:1 G5:1 B5:1 D6:2 B5:2 | C#6:1 A5:1 G5:2 E5:3 r:1 | F5:1 A5:1 F5:1 D5:1 B4:1 D5:1 G5:2 | E5:1 G5:1 C5:5 r:1')
M3 = mel('A5:3 G5:1 F5:2 E5:2 | Ab5:3 G5:1 F5:2 D5:2 | G5:3 E5:1 D5:2 E5:2 | C#5:1 E5:1 G5:2 A5:3 r:1 | r:1 A5:1 G5:1 F5:1 E5:1 F5:1 D5:2 | r:1 B4:1 D5:1 F5:1 G5:3 E5:1 | E5:3 G5:1 B5:4 | A5:3 G5:1 F5:2 D5:2')
M4 = mel('r:1 E5:1 G5:1 A5:1 C6:2 G5:2 | r:1 D5:1 E5:1 G5:1 B5:3 r:1 | r:1 D5:1 F5:1 A5:1 F5:2 D5:2 | E5:1 D5:1 B4:2 D5:3 r:1 | r:1 E5:1 G5:1 B5:1 D6:2 B5:1 G5:1 | C#6:2 A5:1 G5:4 r:1 | F5:1 E5:1 D5:2 B4:1 D5:1 F5:1 D5:1 | C5:6 r:2')
MEL = M1 + M2 + M3 + M4
assert len(MEL) == BARS and all(abs(sum(d for _, d in b) - 8) < 1e-6 for b in MEL)
chord = lambda bar, e: (CH[bar].split('/') * 2)[0 if e < 4 or '/' not in CH[bar] else 1]
bad = [(b + 1, n) for b, bar in enumerate(MEL) for i, (n, d) in enumerate(bar) if n != 'r' and (e := sum(x[1] for x in bar[:i])) % 4 == 0 and n2m(n) % 12 not in TON[chord(b, e)]]
print('센박에서 화음과 안 맞는 음:', bad or '없음')

# ── 우쿨렐레: 1·2·4절은 통통 치기, 3절은 한 줄씩 뜯기
for bar in range(BARS):
    sec = bar // 8; hum = lambda: rng.normal(0, 0.004)
    if sec != 2:
        pat = [(0, 'D', 1.0), (2, 'D', .78), (3, 'U', .5), (5, 'U', .62), (6, 'D', .8), (7, 'U', .5)]
        if bar % 8 == 7: pat = [(0, 'D', 1.0), (3, 'U', .45), (4, 'D', .6)] if sec != 1 else [(0, 'D', 1.0), (2, 'D', .7), (4, 'D', .6)]
        for e, dr, g in pat:
            v = voic(chord(bar, e)); t = at(bar, e) + hum(); order = range(4) if dr == 'D' else range(3, 0, -1); dur = 0.55 if e in (2, 6) else 1.5
            for j, s in enumerate(order): put('uke', t + j * (0.011 if dr == 'D' else 0.008), pluck(v[s], dur, 1.0 if dr == 'D' else 1.25, 0.32 if e in (2, 6) else 0.8, v=int(rng.integers(3))), g * rng.uniform(.88, 1.05) * (0.9 if j else 1), -0.28)
    else:
        v = voic(chord(bar, 0)); lo = sorted(v)
        for e, s in enumerate((0, 2, 1, 3, 0, 2, 3, 1)): put('uke', at(bar, e) + hum(), pluck(lo[s], 1.6, 1.1, 0.95, v=int(rng.integers(3))), (1.25 if e % 4 == 0 else 0.95) * rng.uniform(.9, 1.05), -0.28)
# ── 멜로디: 1·2절 마림바, 3절 휘파람(마림바가 대답), 4절 마림바 + 작은 종
for b, bar in enumerate(MEL):
    e = 0; sec = b // 8; prev = None
    for n, d in bar:
        if n != 'r':
            m = n2m(n); t = at(b, e); du = at(b, e + d) - t if e + d < 8 else (at(b + 1, 0) - t)
            if sec == 2: put('whi', t, whistle(m, du * 0.96, prev), 0.8, 0.12); prev = m
            else:
                ac = 1.0 if e % 2 == 0 else 0.86; put('mar', t + rng.normal(0, .003), marimba(m, v=ac), ac, 0.2); put('mar', t + 0.004, marimba(m - 12, v=.6), 0.32 * ac, 0.2)
                if sec == 3 and d >= 2: put('bell', t, bell(m + 12), 0.16, 0.45)
        else: prev = None
        e += d
    if sec == 2:
        tn = sorted(voic(chord(b, 4)))
        for i, ee in enumerate((5, 6, 7)): put('mar', at(b, ee), marimba(tn[(i + b) % 4]), 0.34, 0.4)
# ── 베이스·타악기
for bar in range(BARS):
    c0, c1 = chord(bar, 0), chord(bar, 4); two = '/' in CH[bar]; sec = bar // 8
    put('bass', at(bar, 0), bass(n2m(ROOT[c0]), beat * 1.45)); put('bass', at(bar, 4), bass(n2m(ROOT[c1] if two else FIFTH[c0]), beat * 1.3), 0.86)
    if bar % 2 == 1 and bar % 8 != 7: nx = n2m(ROOT[chord((bar + 1) % BARS, 0)]); put('bass', at(bar, 7), bass(nx + (2 if bar % 4 == 1 else -1), beat * 0.36), 0.6)
    for e in range(8):
        if sec == 0 and bar < 2: break
        put('perc', at(bar, e) + rng.normal(0, .003), SH[int(rng.integers(6))], (0.115 if e % 2 == 0 else 0.07) * (1.35 if e in (2, 6) else 1) * rng.uniform(.85, 1.1), 0.35)
    if sec in (1, 3):
        for e, f, g in ((3, 262, .20), (4, 196, .30), (6, 262, .15), (7, 262, .24)): put('perc', at(bar, e) + rng.normal(0, .004), conga(f, 0.09, 0.05), g, -0.4)
    if sec != 0 or bar >= 4:
        for e in (2, 6): put('perc', at(bar, e), snap(), 0.10, 0.05)

# ── 소리 다듬기: 울림통, 방 울림(한 바퀴로 도는 합성 → 이음매 없음), 크기
fr = np.fft.rfftfreq(L, 1 / SR); pk = lambda f0, g, q: 1 + (10 ** (g / 20) - 1) / (1 + (q * (fr / f0 - f0 / np.maximum(fr, 1))) ** 2)
hp = lambda f0: 1 / np.sqrt(1 + (f0 / np.maximum(fr, 1)) ** 4); lp = lambda f0: 1 / np.sqrt(1 + (fr / f0) ** 4)
EQ = dict(uke=pk(280, 5, 2) * pk(540, 3, 2) * pk(2600, -3, 1) * hp(150) * lp(7000), mar=hp(180) * lp(9000), whi=hp(300) * lp(8000), bass=hp(45) * lp(1800), perc=hp(120) * lp(11000), bell=hp(500) * lp(10000))
GAIN = dict(uke=.17, mar=.42, whi=.27, bass=.36, perc=1.0, bell=.5); SEND = dict(uke=.16, mar=.26, whi=.36, bass=.02, perc=.10, bell=.5)
n = int(1.3 * SR); ir = np.zeros((L, 2)); e = np.exp(-np.arange(n) / SR / 0.26); ir[:n] = rng.normal(0, 1, (n, 2)) * e[:, None]; ir[:int(.012 * SR)] = 0
IR = np.fft.rfft(ir, axis=0) * (hp(300) * lp(5200))[:, None]; IR /= np.sqrt((np.abs(IR) ** 2).mean())
mix = np.zeros((L, 2)); lev = {}
for k, x in bus.items():
    X = np.fft.rfft(x, axis=0) * EQ[k][:, None] * GAIN[k]; d = np.fft.irfft(X, L, axis=0); mix += d + np.fft.irfft(X * IR, L, axis=0) * SEND[k]; lev[k] = 20 * np.log10(np.sqrt((d ** 2).mean()) + 1e-9)
mix *= 0.5 / np.percentile(np.abs(mix), 99.9); mix = np.tanh(mix * 1.15) / 1.15
print('악기별 크기(dB):', {k: round(float(v), 1) for k, v in lev.items()}, '최고', round(float(np.abs(mix).max()), 3), '길이', round(L / SR, 2), '초')
print('이음매 차이:', float(np.abs(mix[0] - mix[-1]).max()).__round__(4), '보통 표본 차이:', float(np.abs(np.diff(mix[:, 0])).mean()).__round__(4))
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
