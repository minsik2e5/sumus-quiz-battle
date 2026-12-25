# 배경음악 재 보기 — 귀 대신 숫자로. python3 tools/bgm/check.py [곡 이름…]
#  악보: 센박·긴 음이 화음에 맞나 / 멜로디-반주: 멜로디가 반주보다 몇 dB 큰가(8마디마다) / 음정: 긴 음의 오차(cent)
#  화음 밖: 섞은 소리에서 화음·멜로디에 없는 음이 차지하는 비율 / 크기: LUFS(ffmpeg) / 최고: 찢어지지 않나 / 이음매: 도는 자리의 튐이 보통 소리의 움직임보다 작은가
#  멜로디-반주는 300~5000Hz(교실 스피커로 들리는 자리)에서 잼. 맛보기 곡 「섬」이 이 잣대로 3.2~4.7dB
import re, subprocess, sys
from songs import *
def eb(p): o = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; return [float(re.findall(k + r':\s+(-?[\d.]+)', o)[-1]) for k in ('I', 'Peak', 'LRA')]
def mid(x): F = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); F[(f < 300) | (f > 5000)] = 0; return np.fft.irfft(F, len(x), axis=0)   # 교실 스피커로 잘 들리는 자리
pw = lambda x: 10 * np.log10(max(1e-12, (x ** 2).sum(1).mean()))
kdb = lambda x: 10 * np.log10(max(1e-12, (kfilt(x) ** 2).sum(1).mean()))
def cents(x, m):                                                   # 소리 조각 x 에서 음 m 이 몇 cent 어긋났나
    n = 1 << 18; w = x * np.hanning(len(x)); F = np.abs(np.fft.rfft(w, n)); f = float(hz(m)); a, b = int(f * .94 * n / SR), int(f * 1.06 * n / SR) + 1
    k = a + int(np.argmax(F[a:b])); y0, y1, y2 = np.log(F[k - 1:k + 2] + 1e-12); return 1200 * np.log2((k + (y0 - y2) / (2 * (y0 - 2 * y1 + y2))) * SR / n / f)
def chroma(x):
    n = 1 << 16; F = np.abs(np.fft.rfft(x * np.hanning(len(x)), n)) ** 2; f = np.fft.rfftfreq(n, 1 / SR); k = (f > 70) & (f < 1500); m = 69 + 12 * np.log2(f[k] / 440); r = np.round(m).astype(int); c = np.zeros(12)
    np.add.at(c, r % 12, F[k] * (np.abs(m - r) < .35)); return c / c.sum()
def seam(p, ln):
    y = load(p); a, n = int(round(PAD * SR)), int(round(ln * SR)); h = int(.12 * SR); d = y[a + n - h:a + n + h] - y[a - h:a + h]; j = np.abs(y[a] - y[a + n - 1]).max() / np.percentile(np.abs(np.diff(y[:, 0])), 99); return round(float(j), 2), db(np.sqrt((d ** 2).mean()) / np.sqrt((y[a - h:a + h] ** 2).mean())), float(np.abs(y).max()), len(y) / SR, y
def one(name):
    p = os.path.join(OUT, name + '.mp3')
    if name == 'island': ln = 80.0; I, pk, lra = eb(p); jp, sm, mx, du, _ = seam(p, ln); return f'{name:7s} 크기 {I:.1f} LUFS  최고 {pk:.1f} dB  이음매 {jp}배(1 넘으면 딱 소리)·차이 {sm:.0f} dB  파일 {du:.2f}초'
    s, g = SONGS[name](); mix, st = finish(s, g); lead = sum(v for k, v in st.items() if k.endswith('.lead')); back = sum(v for k, v in st.items() if not k.endswith('.lead'))
    I, pk, lra = eb(p); jp, sm, mx, du, y = seam(p, s.L / SR); q = 8 * s.meter * s.beat
    ml, mb = mid(lead), mid(back); cut = lambda x, i: x[int(i * q * SR):int((i + 1) * q * SR)]; bal = [round(float(pw(cut(ml, i)) - pw(cut(mb, i))), 1) for i in range(s.bars // 8)]
    off = []
    for b, e, m, t, dur, d in s.notes():
        if dur < .4: continue
        i = int((t + .04) * SR); x = np.take(lead.sum(1), np.arange(i, i + int((min(dur, 1.2) - .06) * SR)), mode='wrap'); off.append(abs(cents(x, m)))
    out = []
    for bar in range(s.bars):
        for e in (0, s.meter):
            i = int(s.at(bar, e) * SR); n = int(s.meter / 2 * s.beat * SR); ok = set(tones(s.chord(bar, e))) | {m % 12 for b, e2, m, t, dur, d in s.notes([bar - 1, bar] if bar else [bar])}
            if pw(x := np.take(mix, np.arange(i, i + n), axis=0, mode='wrap')) < pw(mix) - 9: continue   # 쉬는 자리
            c = chroma(x.sum(1)); out.append((float(sum(c[k] for k in range(12) if k not in ok)), bar + 1, e))
    lv = {k: round(float(kdb(v) - kdb(mix)), 1) for k, v in st.items()}
    return (f'{name:7s} 크기 {I:.1f} LUFS(폭 {lra:.1f})  최고 {pk:.1f} dB  이음매 {jp}배(1 넘으면 딱 소리)·차이 {sm:.0f} dB  파일 {du:.2f}초 / 한 바퀴 {s.L / SR:.4f}초\n'
          f'        악보 {lint(s) or "어긋난 곳 없음"}  음정 오차 평균 {np.mean(off):.1f} · 최대 {max(off):.1f} cent (긴 음 {len(off)}개)\n'
          f'        멜로디-반주 {bal} dB  화음 밖 소리 평균 {np.mean([o[0] for o in out]) * 100:.1f}% · 최대 {max(out)[0] * 100:.0f}% ({max(out)[1]}마디)\n        악기 {lv}')
if __name__ == '__main__':
    each(one, sys.argv[1:] or ['island', *SONGS])
