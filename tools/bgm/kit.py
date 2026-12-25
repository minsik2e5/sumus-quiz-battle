# 배경음악 공용 악기·악보·마무리 도구 (songs.py 가 씀). 전부 numpy 로 합성 — 녹음한 소리나 남의 곡은 안 씀.
# 대기실 곡 island.py 는 쌤이 고른 소리 그대로 두려고 일부러 여기를 쓰지 않는다 (여기를 고쳐도 「섬」은 안 바뀜).
import numpy as np, itertools, os, subprocess, tempfile, wave
SR = 44100; PAD = 0.2                                              # PAD: 파일 앞뒤에 붙이는 이어지는 소리(초). bgm.js 의 loopStart 와 같아야 함
NAMES = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
hz = lambda m: 440 * 2 ** ((np.asarray(m, float) - 69) / 12)
db = lambda x: 20 * np.log10(max(float(x), 1e-9))

# ── 음 이름·화음 ──
def pc(s):                                                         # 'F#m7' → (6, 'm7')
    p, i = NAMES[s[0]], 1
    while i < len(s) and s[i] in '#b': p += 1 if s[i] == '#' else -1; i += 1
    return p % 12, s[i:]
def n2m(s):
    p, i = NAMES[s[0]], 1
    while s[i] in '#b': p += 1 if s[i] == '#' else -1; i += 1
    return p + 12 * (int(s[i:]) + 1)
KIND = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9),
        'sus4': (0, 5, 7), '7sus4': (0, 5, 7, 10), 'm7b5': (0, 3, 6, 10), 'dim7': (0, 3, 6, 9), 'mM7': (0, 3, 7, 11), 'add9': (0, 4, 7, 2)}
def tones(c): r, k = pc(c); return [(r + i) % 12 for i in KIND[k]]
def near(p, lo): return lo + (p - lo) % 12                         # lo 이상에서 가장 낮은 p 음
UKE = (67, 60, 64, 69); _uk = {}
def uke(c):                                                        # 우쿨렐레로 실제 잡을 수 있는 손 모양을 찾아 네 줄의 음으로
    if c not in _uk:
        T = set(tones(c)); best = None
        for fr in itertools.product(range(5), repeat=4):
            ps = [(o + f) % 12 for o, f in zip(UKE, fr)]
            if set(ps) != T: continue
            used = [f for f in fr if f]; cost = (max(used) - min(used) if used else 0) * 2 + sum(fr) * .4 + sum(f > 0 for f in fr) * .3
            if best is None or cost < best[0]: best = (cost, fr)
        _uk[c] = [o + f for o, f in zip(UKE, best[1])]
    return _uk[c]
def mel(s): return [[(t.split(':')[0], float(t.split(':')[1])) for t in b.split()] for b in s.strip().split('|')]

class Song:
    """한 바퀴로 도는 곡. e = 그 마디 안의 8분음표 자리. 끝을 넘은 소리는 처음으로 감겨서 이음매가 없다"""
    def __init__(s, bpm, chords, melody, meter=4, sw=.5, seed=1):
        s.bpm, s.beat, s.meter, s.sw, s.ch, s.mel, s.bars = bpm, 60 / bpm, meter, sw, chords, melody, len(chords)
        s.len = s.bars * meter * s.beat; s.L = smooth(s.len * SR); s.beat = s.L / SR / s.bars / meter; s.rng = np.random.default_rng(seed); s.bus = {}; s.cache = {}
        assert len(melody) == s.bars, (len(melody), s.bars)
        for i, b in enumerate(melody): assert abs(sum(d for _, d in b) - meter * 2) < 1e-6, ('마디 길이', i + 1, b)
    def at(s, bar, e):
        b, f = divmod(e, 2); return (bar * s.meter + b + (f * s.sw if f <= 1 else s.sw + (f - 1) * (1 - s.sw))) * s.beat
    def chord(s, bar, e=0): c = s.ch[bar % s.bars].split('/'); return c[0] if len(c) == 1 or e < s.meter else c[1]
    def put(s, name, t, x, g=1.0, pan=0.0):
        b = s.bus.setdefault(name, np.zeros((s.L, 2))); i = (int(round(t * SR)) + np.arange(len(x))) % s.L; a = (pan + 1) * np.pi / 4
        np.add.at(b[:, 0], i, x * g * np.cos(a) * 1.414); np.add.at(b[:, 1], i, x * g * np.sin(a) * 1.414)
    def hum(s, ms=3): return s.rng.normal(0, ms / 1000)
    def notes(s, bars=None):                                       # (마디, 자리, 음, 시작 초, 길이 초, 8분음표 수)
        for b in (range(s.bars) if bars is None else bars):
            e = 0
            for n, d in s.mel[b]:
                if n != 'r':
                    t = s.at(b, e); yield b, e, n2m(n), t, (s.at(b, e + d) if e + d < s.meter * 2 else s.at(b + 1, 0)) - t, d
                e += d

    # ── 악기 ──
    def _c(s, k, f):
        if k not in s.cache: s.cache[k] = f()
        return s.cache[k]
    def pluck(s, m, dur=1.5, bright=1.0, T0=.9, pos=.23, v=0):     # 나일론 줄
        def f():
            fz = hz(m) * 2 ** (s.rng.normal(0, 1.2) / 1200); t = T(dur); x = np.zeros_like(t); Td = T0 * (330 / fz) ** .35
            for h in range(1, 26):
                fh = fz * h * np.sqrt(1 + .00008 * h * h)
                if fh > 9000: break
                x += abs(np.sin(np.pi * h * pos)) / h ** 1.15 * np.exp(-h / (9 * bright)) * np.sin(2 * np.pi * fh * t + s.rng.uniform(0, .6)) * np.exp(-t / (Td / (1 + .32 * (h - 1))))
            n = int(.012 * SR); x[:n] += np.convolve(s.rng.normal(0, 1, n), np.ones(7) / 7, 'same') * np.linspace(1, 0, n) * .08 * bright
            return fade(x * att(t, .0012))
        return s._c(('pl', m, dur, bright, T0, pos, v), f)
    def marimba(s, m, dur=1.3, v=1.0):
        def f():
            fz = hz(m); t = T(dur); Td = .42 * (523 / fz) ** .6
            return fade((np.sin(2 * np.pi * fz * t) * np.exp(-t / Td) + .20 * v * np.sin(2 * np.pi * fz * 3.98 * t) * np.exp(-t / (Td * .22)) + .05 * v * np.sin(2 * np.pi * fz * 9.6 * t) * np.exp(-t / .02)) * att(t, .0015))
        return s._c(('ma', m, dur, v), f)
    def bell(s, m, dur=1.6):
        def f(): fz = hz(m); t = T(dur); return fade((np.sin(2 * np.pi * fz * t) * np.exp(-t / .5) + .22 * np.sin(2 * np.pi * fz * 2.76 * t) * np.exp(-t / .16)) * att(t, .002))
        return s._c(('be', m, dur), f)
    def pan(s, m, dur=1.1, v=1.0):                                 # 스틸팬(드럼통 악기): 한 옥타브 위 소리가 조금 늦게 피어남
        def f():
            fz = hz(m); t = T(dur); k = (523 / fz) ** .35
            return fade((np.sin(2 * np.pi * fz * t) * np.exp(-t / (.34 * k)) + .50 * v * np.sin(2 * np.pi * fz * 2.003 * t) * (1 - np.exp(-t / .010)) * np.exp(-t / (.24 * k))
                         + .17 * v * np.sin(2 * np.pi * fz * 3.004 * t) * np.exp(-t / .10) + .05 * v * np.sin(2 * np.pi * fz * 4.21 * t) * np.exp(-t / .035)) * att(t, .0018))
        return s._c(('pa', m, dur, v), f)
    def kalimba(s, m, dur=1.8):
        def f():
            fz = hz(m); t = T(dur); k = (392 / fz) ** .4
            return fade((np.sin(2 * np.pi * fz * t) * np.exp(-t / (.62 * k)) + .10 * np.sin(2 * np.pi * fz * 2.0 * t) * np.exp(-t / (.3 * k)) + .10 * np.sin(2 * np.pi * fz * 5.4 * t) * np.exp(-t / .035) + .12 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .012)) * att(t, .0022))
        return s._c(('ka', m, dur), f)
    def whistle(s, m, dur, prev=None):
        n = int((dur + .10) * SR); t = np.arange(n) / SR; f = np.full(n, float(m)); f += (-.7 if prev is None else np.clip(prev - m, -2, 2) * .8) * np.exp(-t / .028)
        f += .16 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - .18) / .25, 0, 1); ph = 2 * np.pi * np.cumsum(hz(f)) / SR
        br = np.convolve(s.rng.normal(0, 1, n), np.ones(5) / 5, 'same') * .015; en = np.clip(t / .045, 0, 1) * np.clip((dur + .10 - t) / .10, 0, 1); en = en * en * (3 - 2 * en)
        return (np.sin(ph) + .10 * np.sin(2 * ph) + .03 * np.sin(3 * ph) + br) * en
    def reed(s, m, dur, amps, a=.03, r=.07, vib=.10, chiff=0.0, trem=0.0):   # 관악기·풍금: 배음 크기만 다르게
        n = int((dur + r) * SR); t = np.arange(n) / SR; f = m + vib * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - .2) / .3, 0, 1); ph = 2 * np.pi * np.cumsum(hz(f)) / SR; x = np.zeros(n)
        for h, g in enumerate(amps, 1):
            if g and hz(m) * h < 9000: x += g * np.sin(h * ph + h * .7)
        en = np.clip(t / a, 0, 1) * np.clip((dur + r - t) / r, 0, 1); en = en * en * (3 - 2 * en)
        if trem: en = en * (1 - trem / 2 + trem / 2 * np.sin(2 * np.pi * 6.2 * t))
        x *= en
        if chiff: k = int(.05 * SR); x[:k] += s.band(k, hz(m) * 1.5, hz(m) * 4) * np.linspace(1, 0, k) ** 2 * chiff
        return x
    def pipe(s, m, dur): return s.reed(m, dur, (1, .30, .15, .04, .02), a=.016, r=.05, vib=.05, chiff=.10, trem=.10)   # 회전목마 풍금
    def clar(s, m, dur): return s.reed(m, dur, (1, .03, .26, .02, .09, .01, .03), a=.035, r=.07, vib=.09)              # 낮은 클라리넷
    def brass(s, m, dur):                                          # 부드러운 금관: 세게 불 때만 밝아짐
        n = int((dur + .09) * SR); t = np.arange(n) / SR; en = np.clip(t / .04, 0, 1) * (1 - .22 * np.clip((t - .04) / .25, 0, 1)); rel = np.clip((dur + .09 - t) / .09, 0, 1); x = np.zeros(n)
        for dt in (-.035, .035):
            f = m + dt + .08 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - .25) / .3, 0, 1); ph = 2 * np.pi * np.cumsum(hz(f)) / SR
            for h in range(1, 13):
                if hz(m) * h > 7000: break
                x += h ** -.85 * np.exp(-h / (1.2 + 3.4 * en)) * np.sin(h * ph + h * h * .4)
        return x * .55 * en * rel * rel * (3 - 2 * rel)
    def pad(s, m, dur, a=.5, r=.6):                                # 은은한 받침 소리
        n = int((dur + r) * SR); t = np.arange(n) / SR; x = np.zeros(n)
        for dt in (-.05, .05): x += sum(h ** -1.8 * np.sin(2 * np.pi * hz(m + dt) * h * t + h * 1.3 + dt * 40) for h in range(1, 5))
        en = np.clip(t / a, 0, 1) * np.clip((dur + r - t) / r, 0, 1); return x * .5 * en * en * (3 - 2 * en)
    def bass(s, m, dur, T0=.85):
        fz = hz(m); t = T(dur + .08); x = np.zeros_like(t)
        for h, a in ((1, 1), (2, .55), (3, .22), (4, .10), (5, .05)): x += a * np.sin(2 * np.pi * fz * h * t) * np.exp(-t / (T0 / (1 + .5 * (h - 1))))
        return x * att(t, .004) * np.clip((dur + .08 - t) / .08, 0, 1)
    # ── 타악기 ──
    def band(s, n, lo, hi):
        F = np.fft.rfft(s.rng.normal(0, 1, n)); fr = np.fft.rfftfreq(n, 1 / SR); F *= 1 / (1 + (lo / np.maximum(fr, 1)) ** 6) / (1 + (fr / hi) ** 6); x = np.fft.irfft(F, n); return x / np.abs(x).max()
    def shaker(s): n = int(.075 * SR); return s._c(('sh', int(s.rng.integers(6))), lambda: s.band(n, 4200, 10500) * np.sin(np.pi * np.linspace(0, 1, n) ** .6) ** 2)
    def conga(s, f, Td=.09, slap=.05):
        t = T(.4); x = np.sin(2 * np.pi * (f * t + f * .007 * (1 - np.exp(-t / .02)))) * np.exp(-t / Td); k = s.shaker(); x[:len(k)] += k * slap; return fade(x * att(t, .0015))
    def snap(s): n = int(.05 * SR); return s._c(('sn', int(s.rng.integers(4))), lambda: s.band(n, 1300, 3800) * np.exp(-np.arange(n) / SR / .011))
    def clap(s):
        def f():
            n = int(.16 * SR); t = np.arange(n) / SR; en = sum(np.where(t >= d, np.exp(-(t - d) / .006), 0) for d in (0, .010, .021)) + np.where(t >= .028, .75 * np.exp(-(t - .028) / .035), 0); return s.band(n, 1000, 3600) * en / 1.4
        return s._c(('cl', int(s.rng.integers(4))), f)
    def kick(s, f=62, Td=.11): t = T(.35); return fade(np.sin(2 * np.pi * (f * t + 1.9 * (1 - np.exp(-t / .022)))) * np.exp(-t / Td) * att(t, .002) + .18 * np.sin(4 * np.pi * f * t) * np.exp(-t / (Td * .6)))
    def brush(s, d=.11): n = int(d * SR); return s._c(('br', d, int(s.rng.integers(4))), lambda: s.band(n, 1800, 8000) * np.exp(-np.arange(n) / SR / (d * .28)) * att(np.arange(n) / SR, .003))
    def wood(s, f=1050): t = T(.09); return fade((np.sin(2 * np.pi * f * t) * np.exp(-t / .016) + .45 * np.sin(2 * np.pi * f * 1.51 * t) * np.exp(-t / .010)) * att(t, .0008))
    def tri(s): t = T(1.2); return fade(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in ((2510, .5, .5), (4130, 1, .45), (6270, .7, .3), (8420, .4, .2))) * att(t, .001))

    # ── 연주 도우미 ──
    def strum(s, bar, e, dr='D', g=1.0, dur=1.4, T0=.8, pan=-.28, name='uke', c=None):
        v = uke(c or s.chord(bar, e)); t = s.at(bar, e) + s.hum(); order = range(4) if dr == 'D' else range(3, 0, -1)
        for j, k in enumerate(order): s.put(name, t + j * (.010 if dr == 'D' else .007), s.pluck(v[k], dur, 1.0 if dr == 'D' else 1.2, T0, v=int(s.rng.integers(3))), g * s.rng.uniform(.9, 1.05) * (.9 if j else 1), pan)
    def low(s, c, lo=40): return near(pc(c)[0], lo)                 # 베이스 자리의 밑음 (E2 이상)
    def fifth(s, c, lo=43): r, k = pc(c); return near((r + KIND[k][2]) % 12, lo)
    def under(s, m, c, lo=3, hi=9):                                 # 멜로디 아래로 3~9 반음 안의 화음 음 (화음 넣기)
        for d in range(lo, hi + 1):
            if (m - d) % 12 in tones(c): return m - d
        return None

def smooth(n):                                                     # n 에 가장 가까운 '잘게 나뉘는' 수 (계산이 몇 배 빨라짐, 빠르기 차이는 0.01% 아래)
    def ok(k):
        for p in (2, 3, 5, 7, 11, 13, 29):
            while k % p == 0: k //= p
        return k == 1
    n = int(round(n)); return next(n + d for a in range(4000) for d in (a, -a) if ok(n + d))
def T(d): return np.arange(int(d * SR)) / SR
def att(t, a): return 1 - np.exp(-t / a)
def fade(x, n=300): x = x.copy(); x[-n:] *= np.linspace(1, 0, n); return x

# ── 마무리: 음색 다듬기, 방 울림(한 바퀴로 도는 합성), 크기 맞추기 ──
def K2(fr):                                                        # 사람 귀 크기(LUFS) 재는 필터의 세기 제곱
    def bq(b, a): z = np.exp(-2j * np.pi * fr / SR); return np.abs((b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)) ** 2
    A = 10 ** (3.999843853973347 / 40); w = 2 * np.pi * 1681.974450955533 / SR; al = np.sin(w) / 2 / .7071752369554196; c = np.cos(w); q = 2 * np.sqrt(A) * al
    h1 = bq((A * ((A + 1) + (A - 1) * c + q), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - q)), ((A + 1) - (A - 1) * c + q, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - q))
    w = 2 * np.pi * 38.13547087602444 / SR; al = np.sin(w) / 2 / .5003270373238773; c = np.cos(w)
    return h1 * bq(((1 + c) / 2, -(1 + c), (1 + c) / 2), (1 + al, -2 * c, 1 - al))
def kfilt(x): n = len(x); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.sqrt(K2(np.fft.rfftfreq(n, 1 / SR)))[:, None], n, axis=0)
def lufs(x):                                                       # BS.1770 (0.4초 조각, 조용한 조각은 빼고 평균)
    p = kfilt(x) ** 2; h = int(.1 * SR); n = len(p) // h; q = p[:n * h].reshape(n, h, 2).mean(1).sum(1); b = np.array([q[i:i + 4].mean() for i in range(n - 3)])
    L = lambda v: -.691 + 10 * np.log10(np.maximum(v, 1e-12)); b = b[L(b) > -70]; return float(L(b[L(b) > L(b.mean()) - 10].mean()))
class Curve:
    def __init__(s, L): s.f = np.fft.rfftfreq(L, 1 / SR); s.g = np.maximum(s.f, 1)
    def pk(s, f0, g, q): return 1 + (10 ** (g / 20) - 1) / (1 + (q * (s.f / f0 - f0 / s.g)) ** 2)
    def hp(s, f0): return 1 / np.sqrt(1 + (f0 / s.g) ** 4)
    def lp(s, f0): return 1 / np.sqrt(1 + (s.f / f0) ** 4)
def tone_eq(q, k):
    return {'uke': lambda: q.pk(280, 4, 2) * q.pk(540, 3, 2) * q.pk(2600, -3, 1) * q.hp(150) * q.lp(6500), 'mar': lambda: q.hp(180) * q.lp(9000), 'pan': lambda: q.hp(220) * q.pk(1900, -2.5, 1.2) * q.lp(7500),
            'whi': lambda: q.hp(300) * q.lp(8000), 'pipe': lambda: q.hp(220) * q.pk(2400, -3, 1) * q.lp(6000), 'clar': lambda: q.hp(160) * q.lp(5000), 'brass': lambda: q.hp(200) * q.pk(1200, -2, 1) * q.lp(5200),
            'kal': lambda: q.hp(160) * q.lp(6000), 'pad': lambda: q.hp(170) * q.lp(2600), 'bass': lambda: q.hp(45) * q.lp(1800), 'low': lambda: q.hp(45) * q.lp(900), 'perc': lambda: q.hp(120) * q.lp(11000), 'bell': lambda: q.hp(500) * q.lp(9000)}[k]()
SEND = dict(uke=.15, mar=.24, pan=.24, whi=.34, pipe=.26, clar=.30, brass=.26, kal=.34, pad=.30, bass=.02, low=.02, perc=.10, bell=.45)
def finish(s, gain, target=-15.2, wet=.26, roll=5200):
    """버스마다 크기(gain)·음색·울림을 입혀 합치고 전체를 target LUFS 로. 돌려줌: (섞은 소리, {버스: 울림 포함 소리})"""
    L = s.L; q = Curve(L); n = int(1.3 * SR); ir = np.zeros((L, 2)); ir[:n] = np.random.default_rng(99).normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / SR / wet)[:, None]; ir[:int(.012 * SR)] = 0
    IR = np.fft.rfft(ir, axis=0) * (q.hp(300) * q.lp(roll))[:, None]; IR /= np.sqrt((np.abs(IR) ** 2).mean()); st = {}
    for k, x in s.bus.items(): b = k.split('.')[0]; X = np.fft.rfft(x, axis=0) * tone_eq(q, b)[:, None] * gain[k]; st[k] = np.fft.irfft(X + X * IR * SEND[b], L, axis=0)
    mix = sum(st.values()); lim = lambda g: np.tanh(mix * g * 1.15) / 1.15; g = 1.0
    for _ in range(5): g *= 10 ** ((target - lufs(lim(g))) / 20)      # 크기를 재서 모자란 만큼 올리기 (몇 번이면 0.01 안으로 들어옴)
    return lim(g), {k: v * g for k, v in st.items()}
def save(mix, path, kbps=112):                                     # 앞뒤에 이어지는 소리 PAD 초를 붙여 mp3 로 (mp3 는 앞뒤가 조금 밀려도 이 안에서 돌면 안 끊김)
    p = int(PAD * SR); y = np.concatenate([mix[-p:], mix, mix[:p]]); f = tempfile.mktemp('.wav') if path.endswith('.mp3') else path
    with wave.open(f, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).round().astype('<i2').tobytes())
    if f != path: subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path], check=True); os.remove(f)
def load(path):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(r, '<f4').reshape(-1, 2).astype(float)

# ── 악보 점검: 소리를 못 듣는 대신 규칙으로 ──
def lint(s, name='', lead_max=9):
    """센박·긴 음이 화음 안의 음인지, 화음 음 바로 반음 위에 오래 머무는지, 너무 큰 뜀이 없는지"""
    bad = []; prev = None; ok = {'': (2, 9), '6': (2,), 'maj7': (2, 9), 'm7': (2, 5), 'm': (2,), '7': (2, 9)}   # 길어도 예쁜 덧음(9도·6도 …)
    strong = (0, s.meter) if s.meter == 4 else (0,)
    ev = list(s.notes())
    for i, (b, e, m, t, du, d) in enumerate(ev):
        c = s.chord(b, e); r, k = pc(c); T_ = tones(c); inn = m % 12 in T_; rel = (m - r) % 12
        nx = ev[i + 1][2] if i + 1 < len(ev) else None
        if e in strong and not inn: bad.append(f'{b + 1}마디 센박 {m} / {c}')
        if d >= 3 and not inn and rel not in ok.get(k, ()): bad.append(f'{b + 1}마디 긴 음 {m} / {c}')
        if not inn and (m - 1) % 12 in T_ and not (nx is not None and abs(nx - m) <= 2): bad.append(f'{b + 1}마디 반음 부딪힘 {m} / {c}')
        if e < s.meter < e + d and s.chord(b, e) != s.chord(b, s.meter) and m % 12 not in tones(s.chord(b, s.meter)): bad.append(f'{b + 1}마디 화음 바뀐 뒤 {m}')
        if prev is not None and abs(m - prev) > lead_max and e not in (0,): bad.append(f'{b + 1}마디 큰 뜀 {prev}→{m}')
        prev = m
    return bad
