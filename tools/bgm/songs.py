# 배경음악 — 모두 이 프로젝트를 위해 새로 지은 곡. 멜로디·화음은 아래 악보, 소리는 kit.py.
# 만들기: python3 tools/bgm/songs.py            → public/snd/*.mp3 전부 (numpy, ffmpeg 필요, 1~2분)
#         python3 tools/bgm/songs.py fun win    → 고른 것만
#         python3 tools/bgm/check.py            → 음정·이음매·크기 재기 (소리를 못 듣는 대신)
# 곡 길이·빠르기를 바꾸면 public/bgm.js 의 SONGS 도 같이 (만들 때 표를 출력함)
import multiprocessing, os, subprocess, sys, tempfile, wave
import numpy as np
from kit import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'snd')
C = lambda s: s.split()

# ═══ 신나는 (줄다리기·땅따먹기·바나나킥) — F 장조, 스틸팬 + 통통 우쿨렐레 + 콩가 + 손뼉 ═══
FUN = [ # (화음, 멜로디) 8마디씩
 (C('F F Bb C7 F Dm7 Gm7/C7 F'),
  'C5:1 F5:1 F5:1 A5:2 F5:1 C5:2 | r:1 D5:1 F5:1 A5:2 G5:1 F5:2 | D5:1 F5:1 F5:1 Bb5:2 F5:1 D5:2 | E5:1 G5:1 Bb5:1 G5:3 r:2 | C5:1 F5:1 F5:1 A5:2 F5:1 C5:2 | r:1 D5:1 F5:1 A5:2 C6:1 A5:2 | Bb5:1 A5:1 G5:2 E5:1 G5:1 Bb5:1 G5:1 | F5:1 r:1 A5:1 r:1 F5:2 r:2'),
 (C('F F Bb C7 Am7 Dm7 Gm7/C7 F'),
  'C5:1 F5:1 F5:1 A5:2 F5:1 C5:2 | r:1 D5:1 F5:1 A5:2 C6:1 A5:2 | D5:1 F5:1 Bb5:1 D6:2 Bb5:1 F5:2 | E5:1 G5:1 C6:1 Bb5:3 r:2 | C6:1 A5:1 G5:1 E5:2 G5:1 A5:2 | F5:1 A5:1 A5:1 D6:2 C6:1 A5:2 | Bb5:1 A5:1 G5:1 D5:1 E5:1 G5:1 Bb5:1 C6:1 | A5:1 r:1 C6:1 r:1 F5:2 r:2'),
 (C('Bb C7 Am7 Dm7 Gm7 C7 F F7'),
  'D6:3 C6:1 Bb5:2 F5:2 | E5:1 G5:1 Bb5:2 C6:3 r:1 | C6:3 A5:1 G5:2 E5:2 | F5:1 A5:1 C6:2 D6:3 r:1 | Bb5:3 A5:1 G5:2 D5:2 | E5:1 G5:1 Bb5:1 D6:1 C6:3 r:1 | A5:3 C6:1 A5:2 F5:2 | C6:1 r:1 C6:1 r:1 Eb6:3 r:1'),
 (C('Bb Bbm6 F D7 Gm7 C7 F/Dm7 Gm7/C7'),
  'D6:2 r:1 C6:1 Bb5:2 r:2 | Db6:2 r:1 C6:1 Bb5:2 r:2 | C6:2 r:1 A5:1 F5:2 r:2 | F#5:1 A5:1 C6:2 A5:3 r:1 | Bb5:2 r:1 A5:1 G5:2 r:2 | E5:1 G5:1 Bb5:1 C6:1 E6:3 r:1 | F6:1 C6:1 A5:1 C6:1 D6:1 A5:1 F5:1 A5:1 | Bb5:1 G5:1 Bb5:1 D6:1 C6:4'),
 (C('F F Bb C7 F D7 Gm7/C7 F'),
  'C5:1 F5:1 F5:1 A5:2 F5:1 C5:2 | r:1 D5:1 F5:1 A5:2 C6:1 A5:2 | D5:1 F5:1 Bb5:1 D6:2 Bb5:1 F5:2 | E5:1 G5:1 C6:1 Bb5:3 r:2 | A5:1 C6:1 C6:1 F6:2 C6:1 A5:2 | F#5:1 A5:1 C6:1 D6:3 r:2 | Bb5:1 D6:1 Bb5:1 G5:1 E5:1 G5:1 Bb5:1 G5:1 | F5:1 r:1 A5:1 r:1 F5:2 r:2')]
def fun(bpm=150, secs=(0, 1, 2, 3, 4), pull=False):               # pull = 줄다리기 「영차」 박자용: 1·3박(영·차)을 더 또렷하게
    s = Song(bpm, sum((FUN[k][0] for k in secs), []), sum((mel(FUN[k][1]) for k in secs), []), sw=.53, seed=21)
    for bar in range(s.bars):
        sec, i = secs[bar // 8], bar % 8; brk = sec == 3; end = i == 7 and sec != 3; c0, c1 = s.chord(bar), s.chord(bar, 4)
        # 우쿨렐레: 뒷박에 짧게 통통, 셋째 묶음은 길게
        pat = [(0, 'D', .8, .9), (4, 'D', .7, .9), (7, 'U', .5, .5)] if brk else [(0, 'D', .75, .3), (2, 'D', 1.0, .30), (3, 'U', .55, .25), (5, 'U', .6, .25), (6, 'D', 1.0, .30), (7, 'U', .5, .25)]
        if end: pat = [(0, 'D', 1.0, .3), (2, 'D', 1.0, .3), (4, 'D', 1.0, .9)]
        for e, dr, g, du in pat: s.strum(bar, e, dr, g, max(du, .3) + .1, .30 if du < .5 else .8)
        # 베이스: 근음 - (당김) 근음 - 5도
        two = c0 != c1; r0, r1 = s.low(c0), s.low(c1)
        line = [(0, r0, 1.0, 1.0), (3, r0, .5, .7), (4, r1 if two else s.fifth(c0), 1.0, .95), (6, (r1 if two else r0) + (12 if (r1 if two else r0) < 46 else 0), .9, .7)]
        if end: line = [(0, r0, .5, 1.0), (2, r0, .5, .9), (4, r0, 1.4, 1.0)]
        for e, m, d, g in line: s.put('bass', s.at(bar, e), s.bass(m, s.beat * d * .92), g)
        # 타악기
        for e, g in ((0, 1.0), (4, .95)) if not end else ((0, 1.0), (2, .9), (4, 1.0)): s.put('low', s.at(bar, e), s.kick(64), g * (1.25 if pull else 1))
        if not brk:
            for e in (2, 6): s.put('perc', s.at(bar, e), s.snap(), .13, .1)
        if (sec in (1, 4) and not end) or pull:
            for e in ((4,) if pull else (2, 6)): s.put('perc', s.at(bar, e) + s.hum(), s.clap(), .20, -.1)
        for e in range(8): s.put('perc', s.at(bar, e) + s.hum(), s.shaker(), (.10 if e % 2 else .065) * s.rng.uniform(.85, 1.1), .35)
        for e, f, g in ((1, 262, .12), (3, 262, .22), (4, 196, .26), (6, 262, .13), (7, 330, .20)): s.put('perc', s.at(bar, e) + s.hum(), s.conga(f, .085), g * (1.3 if brk else .9), -.4)
        if sec == 3 and i == 7:
            for k in range(8): s.put('perc', s.at(bar, 4 + k / 2), s.snap(), .05 + .02 * k, .1)
    for b, e, m, t, du, d in s.notes():
        sec = secs[b // 8]; ac = 1.0 if e % 2 == 0 or d >= 2 else .86; hu = s.hum()
        if sec == 3:
            s.put('mar.lead', t + hu, s.marimba(m, v=ac), ac * 1.15, .15); s.put('mar.lead', t + .004 + hu, s.marimba(m - 12, v=.7), .45 * ac, .15)
        else:
            s.put('pan.lead', t + hu, s.pan(m, 1.0 if d >= 2 else .7, ac), ac * (.88 if m > 84 else 1), .15); s.put('mar.lead', t + .003 + hu, s.marimba(m - 12, v=.6), .30 * ac, .15)
        if sec in (2, 4) and d >= 2 and (u := s.under(m, s.chord(b, e))): s.put('pan.har', t + hu, s.pan(u, .8, .7), .42, -.15)
    return s, dict(uke=.185, bass=.36, low=.42, perc=1.0, **{'pan.lead': .42, 'mar.lead': .42, 'pan.har': .30})

# ═══ 두근두근 (눈치게임) — D 단조, 살금살금 뜯는 줄 + 똑딱 + 낮은 클라리넷 + 심장 소리 ═══
TENSE_C = C('Dm A7 Dm A7 Gm Dm Em7b5 A7 Dm A7 Dm D7 Gm Dm Em7b5/A7 Dm Bb F Gm Dm Bb F Em7b5 A7 Dm DmM7 Dm7 Bm7b5 Bb Gm A7 A7')
TENSE_M = '''D5:1 r:1 F5:1 r:1 A5:1 G#5:1 A5:2 | r:2 E5:1 r:1 G5:1 F#5:1 G5:2 | F5:1 r:1 A5:1 r:1 D6:1 C#6:1 D6:2 | r:1 C#6:1 A5:1 G5:1 E5:2 r:2 | D5:1 r:1 G5:1 r:1 Bb5:1 A5:1 Bb5:2 | r:2 F5:1 r:1 A5:1 G#5:1 A5:2 | G5:1 r:1 Bb5:1 G5:1 E5:2 D5:1 E5:1 | C#5:3 r:1 E5:1 r:3
| D5:1 r:1 F5:1 r:1 A5:1 G#5:1 A5:2 | r:2 E5:1 r:1 G5:1 A5:1 G5:2 | F5:1 r:1 A5:1 r:1 D6:1 C#6:1 D6:2 | r:1 C6:1 A5:1 F#5:1 D5:2 r:2 | G5:1 r:1 Bb5:1 r:1 D6:1 C#6:1 D6:2 | r:1 A5:1 F5:1 A5:1 D5:2 r:2 | E5:1 G5:1 Bb5:1 G5:1 C#5:1 E5:1 G5:1 E5:1 | D5:1 r:1 A4:1 r:1 D5:2 r:2
| D5:3 F5:1 Bb5:3 A5:1 | C6:3 A5:1 F5:4 | Bb5:3 A5:1 G5:2 D5:2 | F5:2 E5:2 D5:4 | D5:3 F5:1 Bb5:3 C6:1 | A5:3 G5:1 F5:2 C5:2 | G5:3 F5:1 E5:2 Bb5:2 | A5:2 G5:2 E5:2 C#5:2
| D5:1 F5:1 A5:1 F5:1 D5:1 F5:1 A5:1 F5:1 | C#5:1 F5:1 A5:1 F5:1 C#5:1 F5:1 A5:1 F5:1 | C5:1 F5:1 A5:1 F5:1 C5:1 F5:1 A5:1 C6:1 | B4:1 F5:1 A5:1 F5:1 B4:1 D5:1 F5:1 A5:1 | Bb4:1 D5:1 F5:1 D5:1 Bb5:1 F5:1 D5:1 F5:1 | G5:1 Bb5:1 D6:1 Bb5:1 G5:1 Bb5:1 D6:1 Bb5:1 | A5:1 r:1 A5:1 r:1 C#6:1 r:1 E6:1 r:1 | A5:3 r:5'''
def tense(bpm=112):
    s = Song(bpm, TENSE_C, mel(TENSE_M), sw=.60, seed=22)
    for bar in range(s.bars):
        sec, i = bar // 8, bar % 8; c0, c1 = s.chord(bar), s.chord(bar, 4); two = c0 != c1; r0, r1 = s.low(c0), s.low(c1); stop = bar == 31
        # 까치발 베이스: 짧게 끊어 근음 - 5도, 마지막 마디는 멈칫
        for e, m, g in ([(0, r0, 1.0)] if stop else [(0, r0, 1.0), (2, r0 + 12 if r0 < 45 else r0, .55), (4, r1 if two else s.fifth(c0), .9), (6, (r1 if two else s.fifth(c0)), .5)]): s.put('bass', s.at(bar, e), s.bass(m, s.beat * .52, .35), g)
        # 줄 뜯기: 뒷박에 짧게 (3절은 길게 받쳐 줌)
        v = sorted(uke(c0)); v1 = sorted(uke(c1))
        if sec == 2:
            for e, k in enumerate((0, 2, 1, 3, 0, 2, 3, 1)): s.put('uke', s.at(bar, e) + s.hum(), s.pluck((v if e < 4 else v1)[k], 1.0, .9, .5, v=int(s.rng.integers(3))), .8, -.3)
        elif not stop:
            for e in (2, 6) + ((7,) if i % 2 else ()):
                for k, m in enumerate((v if e < 4 else v1)[1:4]): s.put('uke', s.at(bar, e) + k * .004, s.pluck(m, .32, .75, .14, .32, v=int(s.rng.integers(3))), .95 if e != 7 else .6, -.3)
        # 똑딱 시계: 똑(높음)·딱(낮음)
        for q in range(4): s.put('perc', s.at(bar, q * 2), s.wood(1180 if q % 2 == 0 else 880), .085 if q % 2 == 0 else .07, .3)
        if stop:
            for q in range(4): s.put('perc', s.at(bar, 4 + q), s.wood(1180), .05 + .012 * q, .3)
        # 심장: 두근 …… 두근
        for e in (0, 4) if sec == 3 else (0,): s.put('low', s.at(bar, e), s.kick(58, .10), .85); s.put('low', s.at(bar, e) + .21, s.kick(52, .12), .65)
        if sec in (1, 3):
            for e in range(8): s.put('perc', s.at(bar, e) + s.hum(), s.shaker(), .05 if e % 2 else .035, -.35)
        if sec == 3 and i in (5, 6):
            for k in range(16): s.put('perc', s.at(bar, k / 2), s.snap(), .02 + .0035 * (k + 16 * (i - 5)), .1)
    for b, e, m, t, du, d in s.notes():
        sec = b // 8; hu = s.hum(); ac = 1.0 if e % 4 == 0 else .88
        if sec == 2: s.put('clar.lead', t, s.clar(m - 12 if m > 90 else m, du * .96), .85, .15); s.put('clar.lead', t, s.clar(m - 12, du * .96), .35, .15)
        elif sec == 3: s.put('mar.lead', t + hu, s.marimba(m, .8, v=ac), ac * (.85 + .05 * (b % 8)), .15); (e % 4 == 0) and s.put('mar.lead', t + .003, s.marimba(m - 12, .9, v=.6), .4, .15)
        else: s.put('mar.lead', t + hu, s.marimba(m, .55 if d < 2 else 1.0, v=ac), ac, .15); s.put('uke.lead', t + hu, s.pluck(m - 12, .45, .9, .22, v=int(s.rng.integers(3))), .55 * ac, .1)
    return s, dict(uke=.19, bass=.40, low=.42, perc=1.0, **{'mar.lead': .37, 'uke.lead': .19, 'clar.lead': .235})

# ═══ 생각하는 (퀴즈쇼·그림 맞히기) — G 장조, 칼림바 + 은은한 받침 + 드문드문 마림바. 타악기 없음 ═══
THINK_C = C('Gmaj7 Em7 Cmaj7 D Gmaj7 Em7 Am7 D Cmaj7 Bm7 Am7 G Cmaj7 Bm7 Am7 D7 Gmaj7 Em7 Cmaj7 D Gmaj7 Em7 Am7/D G')
THINK_M = '''D5:3 B4:1 D5:2 r:2 | r:4 G4:1 A4:1 B4:2 | E5:3 D5:1 B4:2 r:2 | A4:4 r:4 | D5:3 B4:1 D5:2 G5:2 | E5:4 r:4 | C5:3 B4:1 A4:2 C5:2 | D5:2 A4:4 r:2
| E5:4 G5:4 | F#5:3 D5:3 r:2 | E5:4 C5:4 | D5:6 r:2 | E5:4 G5:4 | A5:3 F#5:3 r:2 | G5:2 E5:2 C5:4 | D5:3 C5:1 A4:4
| D5:3 B4:1 D5:2 r:2 | r:4 G4:1 A4:1 B4:2 | E5:3 D5:1 B4:2 r:2 | A4:4 r:4 | D5:3 B4:1 D5:2 G5:2 | E5:4 r:4 | C5:2 E5:2 D5:2 F#5:2 | G5:4 r:4'''
def think(bpm=80):
    s = Song(bpm, THINK_C, mel(THINK_M), sw=.5, seed=23)
    for bar in range(s.bars):
        c0, c1 = s.chord(bar), s.chord(bar, 4); two = c0 != c1
        for c, e0, ln in ((c0, 0, 4), (c1, 4, 4)) if two else ((c0, 0, 8),):
            r = s.low(c, 43); t = s.at(bar, e0); du = s.beat * ln / 2
            s.put('bass', t, s.bass(r, du * .9, 1.3), .8)
            up = sorted(near(p, 55) for p in tones(c)); [s.put('pad', t, s.pad(m, du * .92, .45, .7), .5, p) for m, p in zip(up, (-.35, .1, .35, -.1))]
            arp = [near(r % 12, 55)] + [near(p, 60) for p in tones(c)[1:]]; arp = sorted(set(arp + [arp[0] + 12]))
            seq = (0, 2, 3, 2, 1, 3, 2, 3) if ln == 8 else (0, 2, 3, 1)
            for k, j in enumerate(seq): s.put('kal', s.at(bar, e0 + k) + s.hum(4), s.kalimba(arp[j % len(arp)]), (.62 if k % 4 == 0 else .42) * s.rng.uniform(.9, 1.05), -.25)
    for b, e, m, t, du, d in s.notes(): s.put('mar.lead', t + s.hum(), s.marimba(m, 1.6, v=.45), .95 if d >= 2 else .78, .2); s.put('kal.lead', t + .004, s.kalimba(m, 1.8), .35, .2)
    return s, dict(kal=.20, pad=.055, bass=.26, **{'mar.lead': .46, 'kal.lead': .30})

# ═══ 축하 (1등이 나온 뒤) — C 장조, 금관 + 스틸팬 + 종 + 손뼉 ═══
WIN_C = C('C F C G7 Am7 F Dm7/G7 C C E7 Am7 F C A7 Dm7/G7 C F G7 Em7 Am7 F G7 C C7 F Fm6 Em7 A7 Dm7 G7 C/F C/G7')
WIN_M = '''G5:3 E5:1 G5:2 C6:2 | A5:3 G5:1 A5:2 C6:2 | G5:1 G5:1 E5:1 G5:1 C6:2 E6:2 | D6:3 B5:1 G5:2 r:2 | C6:3 A5:1 E5:2 A5:2 | C6:1 C6:1 A5:1 C6:1 F5:2 A5:2 | D6:1 C6:1 A5:1 F5:1 G5:1 A5:1 B5:1 D6:1 | C6:2 G5:1 G5:1 C6:2 r:2
| G5:3 E5:1 G5:2 C6:2 | B5:3 G#5:1 E5:2 G#5:2 | A5:1 A5:1 G5:1 A5:1 C6:2 E6:2 | C6:3 A5:1 F5:2 r:2 | E6:3 D6:1 C6:2 G5:2 | C#6:3 A5:1 G5:2 E5:2 | F5:1 A5:1 D6:1 A5:1 B5:1 D6:1 F6:1 D6:1 | E6:2 C6:1 C6:1 C6:2 r:2
| A5:3 C6:1 A5:2 F5:2 | B5:3 D6:1 B5:2 G5:2 | G5:3 B5:1 G5:2 E5:2 | C6:4 A5:4 | A5:3 C6:1 F5:2 A5:2 | B5:1 C6:1 D6:2 B5:2 G5:2 | E6:4 C6:4 | Bb5:2 G5:2 E5:2 G5:2
| A5:2 r:1 A5:1 C6:2 A5:2 | Ab5:2 r:1 Ab5:1 C6:2 Ab5:2 | G5:2 r:1 G5:1 B5:2 D6:2 | C#6:4 E6:4 | D6:1 D6:1 C6:1 A5:1 F5:2 A5:2 | B5:1 B5:1 A5:1 G5:1 D6:2 B5:2 | E6:1 C6:1 G5:1 E5:1 F5:1 A5:1 C6:1 A5:1 | G5:1 C6:1 E6:1 C6:1 B5:2 D6:2'''
def win(bpm=126):
    s = Song(bpm, WIN_C, mel(WIN_M), sw=.54, seed=24)
    for bar in range(s.bars):
        sec, i = bar // 8, bar % 8; c0, c1 = s.chord(bar), s.chord(bar, 4); two = c0 != c1; end = bar in (7, 15); r0, r1 = s.low(c0), s.low(c1)
        for e, dr, g, du in ([(0, 'D', 1.0, .5), (2, 'U', .6, .3), (3, 'U', .6, .3), (4, 'D', 1.0, 1.0)] if end else [(0, 'D', 1.0, 1.2), (2, 'D', .75, .4), (3, 'U', .55, 1.0), (5, 'U', .6, 1.0), (6, 'D', .8, .4), (7, 'U', .5, 1.0)]): s.strum(bar, e, dr, g, du + .2, .30 if du < .6 else .8)
        for e, m, d, g in ([(0, r0, .8, 1.0), (4, r0, 1.4, 1.0)] if end else [(0, r0, 1.3, 1.0), (3, r0, .45, .6), (4, r1 if two else s.fifth(c0), 1.3, .95), (7, (r1 if two else s.fifth(c0)), .4, .55)]): s.put('bass', s.at(bar, e), s.bass(m, s.beat * d * .95), g)
        for e in (0, 4): s.put('low', s.at(bar, e), s.kick(62), .95)
        for e in (2, 6): s.put('perc', s.at(bar, e) + s.hum(2), s.clap() if sec != 2 else s.snap(), .22 if sec != 2 else .13, -.05)
        for e in range(8): s.put('perc', s.at(bar, e) + s.hum(), s.shaker(), (.075 if e % 2 else .10) * s.rng.uniform(.85, 1.1), .35)
        if sec in (1, 3):
            for e, f, g in ((3, 262, .20), (4, 196, .24), (6, 262, .14), (7, 262, .22)): s.put('perc', s.at(bar, e) + s.hum(), s.conga(f), g, -.4)
        if i == 0: s.put('perc', s.at(bar, 0), s.tri(), .035, .5)
        if sec != 2:                                                # 금관이 뒷박에 짧게 받쳐 줌
            for e, d in (((3, .4), (6, .6)) if not end else ((4, 1.2),)):
                for m in [near(p, 57) for p in tones(s.chord(bar, e))[:3]]: s.put('brass', s.at(bar, e), s.brass(m, s.beat * d), .55, -.2)
        if i == 7 and sec in (1, 2):                                # 다음 묶음으로 올라가는 종
            for k, p in enumerate((67, 72, 76, 79) if sec == 1 else (70, 72, 76, 79)): s.put('bell', s.at(bar, 4 + k) if sec == 2 else s.at(bar, 6 + k / 2), s.bell(p + 12), .5, .3)
    for b, e, m, t, du, d in s.notes():
        sec = b // 8; hu = s.hum(2); ac = 1.0 if e % 2 == 0 else .88
        if sec == 2: s.put('whi.lead', t, s.whistle(m, du * .96), .75, .1); s.put('mar.lead', t + hu, s.marimba(m - 12, v=.6), .5, .1)
        else:
            s.put('pan.lead', t + hu, s.pan(m, 1.1 if d >= 2 else .7, ac), ac * (.88 if m > 86 else 1), .15); s.put('brass.lead', t, s.brass(m - 12, du * (.9 if d >= 2 else .72)), .62 * ac, .05)
            if e % 4 == 0 or d >= 2: s.put('bell', t + hu, s.bell(m + 12), .34, .4)
            if (sec in (1, 3)) and d >= 2 and (u := s.under(m, s.chord(b, e))): s.put('pan.har', t + hu, s.pan(u, .9, .7), .5, -.15)
    return s, dict(uke=.150, bass=.35, low=.36, perc=1.0, brass=.09, bell=.20, **{'pan.lead': .48, 'brass.lead': .27, 'mar.lead': .40, 'whi.lead': .36, 'pan.har': .28})

# ═══ 회전목마 왈츠 (의자 뺏기에서 도는 동안) — G 장조 3박자, 풍금 + 마림바 + 종 ═══
CHA = (C('G G D7 D7 Am7 D7 G D7'), 'D5:2 G5:2 B5:2 | B5:1 C6:1 B5:2 G5:2 | F#5:2 A5:2 C6:2 | C6:1 D6:1 C6:2 A5:2 | E5:2 A5:2 C6:2 | D6:2 C6:2 A5:2 | B5:1 C6:1 D6:2 B5:2 | A5:4 r:2')
CHB = (C('G G C C Am7 D7 G G'), 'D5:2 G5:2 B5:2 | B5:1 C6:1 D6:2 B5:2 | E6:4 C6:2 | G5:2 C6:2 E6:2 | C6:2 B5:2 A5:2 | F#5:2 A5:2 C6:2 | B5:2 D6:2 A5:2 | G5:4 r:2')
CHC = (C('C C G G A7 A7 D7 D7'), 'E6:2 r:1 E6:1 D6:1 E6:1 | C6:4 G5:2 | D6:2 r:1 D6:1 C6:1 D6:1 | B5:4 G5:2 | C#6:2 r:1 C#6:1 B5:1 C#6:1 | A5:2 C#6:2 E6:2 | D6:2 A5:2 F#5:2 | A5:1 B5:1 C6:1 B5:1 A5:1 F#5:1')
CHD = (C('Em Em B7 B7 Em Em A7 D7'), 'E5:2 G5:2 B5:2 | B5:1 C6:1 B5:2 G5:2 | F#5:2 A5:2 B5:2 | B5:1 C6:1 B5:2 A5:2 | G5:2 B5:2 E6:2 | E6:1 D6:1 B5:2 G5:2 | A5:2 C#6:2 E6:2 | D6:4 r:2')
CHAIR = [(CHA, 'pipe'), (CHB, 'pipe'), (CHC, 'mar'), (CHB, 'both'), (CHD, 'pipe'), (CHA, 'mar'), (CHC, 'both'), (CHB, 'both')]
def chair(bpm=184):
    s = Song(bpm, sum((x[0][0] for x in CHAIR), []), sum((mel(x[0][1]) for x in CHAIR), []), meter=3, sw=.5, seed=25)
    for bar in range(s.bars):
        sec, i = divmod(bar, 8); c = s.chord(bar); v = uke(c); r = s.low(c) if i % 2 == 0 or s.chord(bar - 1) != c else s.fifth(c)
        s.put('bass', s.at(bar, 0), s.bass(r, s.beat * 1.5), 1.0); s.put('low', s.at(bar, 0), s.kick(66), .8)
        for e in (2, 4): s.strum(bar, e, 'D' if e == 2 else 'U', .95 if e == 2 else .75, .36, .22); s.put('perc', s.at(bar, e) + s.hum(2), s.brush(), .10 if e == 2 else .075, .2)
        if i % 4 == 0: s.put('perc', s.at(bar, 0), s.tri(), .04, .5)
        if sec % 2 or sec == 4:                                     # 빙글빙글 도는 마림바 분산화음
            a = sorted(near(p, 60) for p in tones(c)); a = a + [a[0] + 12]
            for e, k in enumerate((0, 1, 2, 3, 2, 1) if len(a) >= 4 else (0, 1, 2, 1, 2, 1)): s.put('mar', s.at(bar, e) + s.hum(2), s.marimba(a[k], .7, .6), .36 if e else .48, -.3)
    for b, e, m, t, du, d in s.notes():
        k = CHAIR[b // 8][1]; ac = 1.0 if e == 0 else .9; hu = s.hum(2)
        if k != 'mar': s.put('pipe.lead', t, s.pipe(m, du * .86), .9 * ac, .12)
        if k != 'pipe': s.put('mar.lead', t + hu, s.marimba(m, v=ac), ac * (.7 if k == 'both' else 1), .12); s.put('mar.lead', t + .003 + hu, s.marimba(m - 12, v=.6), .35 * ac, .12)
        if d >= 2 and (k == 'mar' or e == 0): s.put('bell', t + hu, s.bell(m + 12), .40, .45)
        if k == 'both' and d >= 2 and (u := s.under(m, s.chord(b, e))): s.put('pipe.har', t, s.pipe(u, du * .8), .5, -.2)
    return s, dict(uke=.17, bass=.38, low=.36, perc=1.0, bell=.20, mar=.24, **{'pipe.lead': .32, 'mar.lead': .41, 'pipe.har': .20})

BEAT = (700, 640, 580)                                             # tw.js BEAT_MS: 줄다리기 1·2·3판의 「영·차」 간격(ms). 한 마디 = 영 + 차
SONGS = dict(fun=fun, tense=tense, think=think, win=win, chair=chair,
             **{f'pull{i + 1}': (lambda ms=ms: fun(120000 / ms, (0, 4), True)) for i, ms in enumerate(BEAT)})
def island(path):                                                  # 쌤이 고른 대기실 곡: island.py 가 만든 소리를 그대로, 앞뒤 0.2초만 붙여 mp3 로
    f = tempfile.mktemp('.wav'); subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'island.py'), f], check=True, stdout=subprocess.DEVNULL)
    with wave.open(f) as w: x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32767
    os.remove(f); save(x, path); return len(x) / SR, 96, 4

def make(name):
    p = os.path.join(OUT, name + '.mp3'); bad = []
    if name == 'island': ln, bpm, meter = island(p)
    else: s, g = SONGS[name](); bad = lint(s); save(finish(s, g)[0], p); ln, bpm, meter = s.L / SR, s.bpm, s.meter
    return f"{name}: len {ln:.4f}, beat {60 / bpm:.5f}, meter {meter}   ({os.path.getsize(p) / 1024:.0f} KB)" + (f'\n   악보에서 살펴볼 곳: {bad}' if bad else '')
def each(fn, names):                                               # 곡마다 따로 동시에
    with multiprocessing.Pool(min(4, len(names))) as po:
        for line in po.imap(fn, names): print(line, flush=True)
if __name__ == '__main__': os.makedirs(OUT, exist_ok=True); each(make, sys.argv[1:] or ['island', *SONGS])
