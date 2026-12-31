# V13.287 펫 아레나 스킬 그림 굽기(2): 풀 · 얼음 · 독 · 바위 · 바람. 칸 자리는 arena-vfx-bake.py와 같다.
#   남의 그림을 쓰지 않는다. 잎 · 수정 · 돌은 "어두운 테두리 → 진한 면 → 밝은 면 → 흰 빛" 네 겹의 도형으로, 독 · 바람은 값 그림(paint)으로 만든다.
# 사용: python3 docs/arena-vfx-bake2.py [leaf ice toxic earth wind]
import sys, os, math, importlib.util
import numpy as np
from PIL import Image, ImageDraw
_s = importlib.util.spec_from_file_location('bake1', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'arena-vfx-bake.py')); B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)
SS, W, H, fbm, smooth, mix, hexs, paint, over, halo, fadeEdge, grid, dots, smax, down = B.SS, B.W, B.H, B.fbm, B.smooth, B.mix, B.hexs, B.paint, B.over, B.halo, B.fadeEdge, B.grid, B.dots, B.smax, B.down
sin, cos, pi, hypot = math.sin, math.cos, math.pi, math.hypot
B.RAMP.update({
  'leaf':  [(0, '#0a3318'), (.10, '#15702f'), (.27, '#37b24a'), (.50, '#8fe05a'), (.73, '#dcf79a'), (.88, '#fffff0')],
  'ice':   [(0, '#0d3a75'), (.10, '#2277c4'), (.27, '#62bdf2'), (.50, '#a9e4ff'), (.73, '#e2f7ff'), (.88, '#ffffff')],
  'toxic': [(0, '#22063f'), (.10, '#56189a'), (.27, '#962fdc'), (.50, '#cf63f7'), (.73, '#f0b4ff'), (.90, '#ffffff')],
  'earth': [(0, '#22130a'), (.10, '#5a3820'), (.27, '#96683c'), (.50, '#cf9d62'), (.73, '#f3dbb0'), (.90, '#fff8e6')],
  'wind':  [(0, '#0d4a4c'), (.10, '#1c8b82'), (.27, '#56cdb0'), (.50, '#a4f0da'), (.73, '#e2fff5'), (.88, '#ffffff')]
})
RS = np.random.RandomState
class Pen:  # 도형 펜(보통 좌표, 안에서 SS배)
    def __init__(s, w, h): s.im = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def poly(s, P, c, a=255): s.d.polygon([(x * SS, y * SS) for x, y in P], fill=tuple(int(v) for v in hexs(c)) + (int(a),))
    def line(s, P, w, c, a=255): s.d.line([(x * SS, y * SS) for x, y in P], fill=tuple(int(v) for v in hexs(c)) + (int(a),), width=max(1, int(round(w * SS))), joint='curve')
    def dot(s, x, y, r, c, a=255): s.d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=tuple(int(v) for v in hexs(c)) + (int(a),))
    def arr(s): return np.asarray(s.im, float).copy()
def grow(P, k):  # 가운데에서 k만큼 부풀린 테두리
    cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P); o = []
    for x, y in P: d = hypot(x - cx, y - cy) or 1; o.append((x + (x - cx) / d * k, y + (y - cy) / d * k))
    return o
def crystal(p, x, y, a, L, w):  # 뿌리(x, y)에서 a쪽으로 솟은 수정
    if L < 3: return
    c, s = cos(a), sin(a); T = lambda u, v: (x + c * L * u - s * w * v, y + s * L * u + c * w * v); sh = .70
    O = [T(0, -.42), T(sh, -.5), T(1, .04), T(sh - .06, .5), T(0, .42)]; p.poly(grow(O, 2.0), '#0f4488'); p.poly(O, '#4aa8e8')
    p.poly([T(0, -.42), T(sh, -.5), T(1, .04), T(sh - .10, -.08), T(0, -.06)], '#dff6ff'); p.poly([T(0, .16), T(sh - .10, .2), T(1, .04), T(sh - .06, .5), T(0, .42)], '#2a7fd0'); p.poly([T(.06, -.30), T(sh - .04, -.38), T(sh - .1, -.24), T(.06, -.18)], '#ffffff')
def rock(p, x, y, r, a, seed):
    if r < 1.2: return
    R = RS(seed); n = 7; P = [(x + cos(a + i / n * 2 * pi) * r * R.uniform(.78, 1.1), y + sin(a + i / n * 2 * pi) * r * R.uniform(.72, 1.02)) for i in range(n)]; p.poly(grow(P, max(1.2, r * .11)), '#24140b'); p.poly(P, '#7c5232')
    m = (x + r * .05, y + r * .08); Q = sorted(range(n), key=lambda i: P[i][0] * .5 + P[i][1])  # 위 · 왼쪽 면이 밝다
    for i in range(n):
        u, v = P[i], P[(i + 1) % n]; k = -((u[1] + v[1]) / 2 - y) / r * .75 - ((u[0] + v[0]) / 2 - x) / r * .45; p.poly([u, v, m], '#f0d3a2' if k > .55 else '#c79460' if k > .15 else '#8f6239' if k > -.35 else '#5b3a21')
def bez(P0, P1, P2, n=10): return [((1 - t) ** 2 * P0[0] + 2 * t * (1 - t) * P1[0] + t * t * P2[0], (1 - t) ** 2 * P0[1] + 2 * t * (1 - t) * P1[1] + t * t * P2[1]) for t in [i / n for i in range(n + 1)]]
def leafs(p, x, y, a, L, w, hue=0):
    if L < 2.5: return
    c, s = cos(a), sin(a); T = lambda u, v: (x + c * L * u - s * w * v, y + s * L * u + c * w * v); up, dn = bez(T(0, 0), T(.42, -1.05), T(1, 0)), bez(T(0, 0), T(.42, 1.05), T(1, 0)); C = [('#0c4420', '#8ee65a', '#2f9e44', '#e8ffb0'), ('#0c4420', '#5fce4e', '#1f7f38', '#c9f79a'), ('#8a1f55', '#ffc4dd', '#f286b4', '#ffffff')][hue]
    O = up + dn[::-1]; p.poly(grow(O, 1.5), C[0]); p.poly(up, C[1]); p.poly(dn, C[2]); p.line([T(.04, 0), T(.9, 0)], max(.7, L * .035), C[3])
def flower(p, x, y, r, a=0, c=0):
    if r < 1.5: return
    A, D = [('#ffd3e6', '#c2417c'), ('#fffbe8', '#b98a2e'), ('#e3ccff', '#7a45c0')][c % 3]
    for k in (1, 0):
        for i in range(5): b = a + i * 2 * pi / 5; p.dot(x + cos(b) * r * .58, y + sin(b) * r * .52, r * .46 + k * 1.3, D if k else A)
    p.dot(x, y, r * .34, '#ffb52e'); p.dot(x - r * .08, y - r * .08, r * .16, '#fff1a8')
def glow(p, el, r, k, c=None): return halo(p.arr() if isinstance(p, Pen) else p, el, r * SS, k, c)
def blobs(X, Y, L, n=0, k=8): return smax([1 - np.hypot(X - x, (Y - y)) / r for x, y, r in L if r > .003], k) + n
def goo(d, X, Y, n, el='toxic'):  # 끈적한 덩어리: 매끈한 면 + 위쪽 흰 빛 + 아래쪽 되비침
    v = np.where(d > 0, .05 + .50 * np.clip(d * 1.5, 0, 1) ** .6 + n * .16, d); return v
def hi(v, X, Y, L):  # 덩어리마다 왼쪽 위에 흰 빛
    for x, y, r in L:
        if r > .03: h = 1 - np.hypot((X - x + r * .34) / (r * .34), (Y - y + r * .40) / (r * .20)); v = np.maximum(v, np.where(h > 0, .97, -1))
    return v
def crescent(r, a, R, w, a0, span):  # 초승달 칼날: 가운데가 두껍고 양 끝이 뾰족하다
    da = (a - a0 + pi) % (2 * pi) - pi; k = np.clip(1 - (da / (span / 2)) ** 2, 0, 1); return np.where(k > 0, 1 - np.abs(r - R + w * .4 * (1 - k)) / (w * k ** .8 + 1e-4), -1)

# ---------- 줄기 ----------
def stream(el, f):
    x, y = grid(512, 144); v = (y - .5) * 2; t = f / 8
    if el == 'ice':  # 서리 바람 + 앞으로 나는 얼음 조각
        n = fbm(x * 5 - t * 5, v * 1.6 + 9, t, 5, 64, 1, 3, 1); w = .10 + .52 * smooth(-.1, .85, x); core = 1 - np.abs(v + n * .10) / w; ln = 1 - np.abs(fbm(x * 2 - t * 4, v * 5 + 40, t, 2, 64, 1, 3, 3)) * 3.2; d = np.where(core > 0, .05 + .58 * np.clip(core, 0, 1) ** .7 + smooth(.45, .9, ln) * .4 * (core > .1), core) - smooth(.86, 1, x + n * .05) * 1.4
        p = Pen(512, 144); R = RS(4)
        for i in range(17): u = (R.rand() + t) % 1; o = R.uniform(-1, 1); a = R.uniform(-.35, .35); crystal(p, u * 470, 72 + o * (6 + 46 * u), a + o * .25, 14 + 34 * u, 5 + 11 * u)
        return fadeEdge(halo(over(paint(d, el, alpha=.9), p.arr()), el, 8 * SS, .4), 4)
    if el == 'toxic':  # 끈적한 줄기: 굵기가 울컥거리고 거품이 떠간다
        n = fbm(x * 4 - t * 4, v * 1.2 + 9, t, 4, 64, 1, 3, 1); w = .13 + .44 * smooth(-.1, .8, x) + (.03 + .13 * x) * np.sin((x - t) * 2 * pi * 4) + n * .10; core = 1 - np.abs(v) / w; d = goo(core * .8, x, v, n) - smooth(.88, 1, x + n * .06) * 1.6; R = RS(9); L = []
        for i in range(13): u = (R.rand() + t) % 1; L.append((u, R.uniform(-1, 1) * (.08 + .34 * u), .05 + .10 * u * R.rand()))
        for cx, cy, r in L: q = np.hypot((x - cx) * 3.55, v - cy) / r; d = np.where((q < 1) & (core > .05), np.where(q > .78, .78, .30), d); d = np.where(np.hypot((x - cx) * 3.55 + r * .3, v - cy + r * .35) < r * .22, .98, d)
        dots(d, [((R.rand() + t) % 1 * 1024, (72 + R.choice([-1, 1]) * R.uniform(34, 62)) * SS, R.uniform(3, 8) * SS) for _ in range(14)], .7); return fadeEdge(halo(paint(d, el), el, 9 * SS, .45), 4)
    if el == 'wind':  # 바람 줄: 꼬이며 나가는 흰 결
        d = np.full(x.shape, -1.); sp = .10 + .56 * smooth(-.1, .85, x)
        for i in range(7): ph = i / 7 * 2 * pi; c = np.sin((x * 1.6 - t) * 2 * pi + ph) * sp * (.55 + .4 * ((i * 3) % 7) / 7); z = np.cos((x * 1.6 - t) * 2 * pi + ph); w = (.035 + .075 * x) * (.75 + .45 * z); d = np.maximum(d, (1 - np.abs(v - c) / w) * (.62 + .38 * z))
        env = 1 - np.abs(v) / (sp * 1.15); im = paint(np.where(env > 0, .10 + .22 * env, env) - smooth(.62, .95, x) * 1.2, el, alpha=.55); return fadeEdge(halo(over(im, paint(d * 1.05 - smooth(.86, 1, x) * 1.3, el)), el, 8 * SS, .35), 4)
    p = Pen(512, 144); R = RS(6)
    if el == 'leaf':  # 가시덩굴 + 잎
        ax = lambda u: 72 + sin((u * 2.2 - t) * 2 * pi) * (3 + 13 * u); P = [(u * 488 + 4, ax(u), 4 + 15 * u) for u in np.linspace(0, 1, 60)]
        for i in range(17): u = ((i + .5) / 17 + t / 17 * 2) % 1; s = 1 if i % 2 else -1; leafs(p, u * 480, ax(u), s * (1.0 + .3 * sin(i)) , 16 + 40 * u, 6 + 11 * u, i % 2)
        for k, c in ((1.22, '#0c4420'), (1, '#2f9e44'), (.5, '#7fdc52')):
            for x0, y0, w in P: p.dot(x0, y0 - (0 if k > .6 else w * .18), w * k * .62, c)
        return fadeEdge(glow(p, el, 7, .35), 4)
    for i in range(46): u = (R.rand() + t) % 1; rock(p, u * 490 + 6, 72 + R.uniform(-1, 1) * (5 + 42 * u), (3 + 17 * u) * R.uniform(.5, 1.1), R.rand() * 6 + t * 6, i)  # 바위: 굴러가는 돌무더기
    n = fbm(x * 5 - t * 5, v * 2 + 9, t, 5, 64, 1, 3, 1); d = 1 - np.abs(v) / (.16 + .66 * smooth(-.1, .85, x)) + n * .5 - smooth(.88, 1, x) * 1.4; return fadeEdge(halo(over(paint(np.clip(d, -1, .5), el, alpha=.62), p.arr()), el, 6 * SS, .3), 4)

# ---------- 터짐 ----------
def burst(el, f):
    x, y = grid(256, 256); X, Y = (x - .5) * 2, (y - .5) * 2; r, a = np.hypot(X, Y), np.arctan2(Y, X); q = (f + .35) / 8; g = 1 - (1 - q) ** 2.4; R = RS(31); fade = 1 - smooth(.72, 1.05, q)
    nn = fbm(X * 3 + 9, Y * 3 + 9, 0 * X + q * 2, 64, 64, 64, 4, 5)
    if el == 'ice':  # 수정 가시가 사방으로 돋았다가 깨져 흩어진다
        p = Pen(256, 256); br = smooth(.42, .95, q)
        for i in range(15):
            b = i / 15 * 6.283 + R.uniform(-.2, .2); L = R.uniform(58, 112) * min(1, .45 + g * .9); o = 6 + br * R.uniform(20, 74); s = 1 - .5 * br
            if br < .12: crystal(p, 128 + cos(b) * o, 128 + sin(b) * o * .92, b, L, L * .30)
            else:
                for k in range(3): e = b + (k - 1) * .16 * (1 + br); D = o + L * (.25 + .32 * k) * (.7 + .5 * br); crystal(p, 128 + cos(e) * D, 128 + sin(e) * D * .92 + 26 * br * br, b + br * R.uniform(-2.5, 2.5), L * .34 * s, L * .19 * s)
        im = paint((1 - r / (.62 * (1.1 - q)) + nn * .3) * (1.5 - q) if f < 5 else r * 0 - 1, el); mist = paint(np.clip(1 - r / (.35 + .6 * g) + nn * .6, -1, .7), el, alpha=.42 * (1 - q)); im = over(over(mist, p.arr()), im) if f < 2 else over(over(mist, im), p.arr()); im[..., 3] *= fade; return fadeEdge(halo(im, el, 9 * SS, .5 * (1 - q)), 3)
    if el == 'leaf':  # 잎이 소용돌이치며 터지고 꽃잎이 흩날린다
        p = Pen(256, 256)
        for i in range(44):
            k = math.sqrt((i + .5) / 44); b = i * 2.39996 + q * 1.5 * (1.2 - k); D = 118 * k * (.20 + .86 * g); s = (1 - .55 * q) * R.uniform(.75, 1.2); leafs(p, 128 + cos(b) * D, 128 + sin(b) * D + 14 * q * q, b + .5 + q * R.uniform(-1, 2), 40 * s, 15 * s, 2 if i % 4 == 3 else i % 2)
        core = paint((1 - r / (.62 * (1.12 - q)) + nn * .5) * (1.7 - 1.7 * q), el) if f < 5 else np.zeros(X.shape + (4,)); im = over(p.arr(), core) if f < 2 else over(core, p.arr()); im[..., 3] *= fade; return fadeEdge(halo(im, el, 9 * SS, .5 * (1 - q)), 3)
    if el == 'earth':  # 흙먼지 덩어리를 뚫고 돌이 위로 튄다
        L = []
        for i in range(15): b = i * 2.39996; k = math.sqrt((i + .5) / 15); L.append((cos(b) * k * (.14 + .60 * g), .22 + sin(b) * k * (.10 + .34 * g) - .34 * g * (1 - k), (.20 + .16 * g) * R.uniform(.8, 1.15) * (1 - .5 * smooth(.5, 1.05, q))))
        d = blobs(X, Y, L, nn * .34); h = np.max([np.where(1 - np.hypot(X - a0, Y - b0) / c0 > 0, .55 - ((X - a0) * .5 + (Y - b0)) / c0 * .42, 0) for a0, b0, c0 in L], 0); v = np.where(d > 0, np.clip(np.minimum(h * (.98 - .30 * q) + nn * .2, .05 + d * 4), .03, .82), d); im = paint(v, el); p = Pen(256, 256)
        for i in range(24): b = -pi / 2 + R.uniform(-1.35, 1.35); vv = R.uniform(.7, 1.35); rock(p, 128 + cos(b) * vv * 150 * g, 158 + sin(b) * vv * 190 * q ** .7 + 190 * q * q * .8, R.uniform(5, 17) * (1 - .4 * q), i + q * 7, i)
        if f < 2: im = over(im, paint((1 - np.hypot(X, Y - .15) / (.40 + .1 * f) + nn * .7) * [1.9, 1.2][f], el))
        im = over(im, p.arr()); im[..., 3] *= fade; return fadeEdge(halo(im, el, 7 * SS, .3 * (1 - q)), 3)
    if el == 'toxic':  # 독 덩어리가 퍽 터져 사방으로 늘어지고, 거품이 부푼다
        L = [(0, .05, (.36 + .12 * g) * (1 - .55 * smooth(.45, 1.05, q)))]
        for i in range(13):
            b = i / 13 * 6.283 + R.uniform(-.2, .2); D = R.uniform(.55, .92) * g; s = R.uniform(.09, .17) * (1 - .35 * q); up = .32 * q * q
            for k in range(7): u = smooth(.4, 1.1, q) + (1 - smooth(.4, 1.1, q)) * k / 6; L.append((cos(b) * D * u, sin(b) * D * u + up * u, s * (.42 + .58 * (u if k else .9)) if k < 6 else s))
        d = blobs(X, Y, L, nn * .10, 9); v = hi(goo(d, X, Y, nn), X, Y, [l for i, l in enumerate(L) if i == 0 or i % 7 == 0])
        for i in range(9): b, D = R.rand() * 6.283, R.uniform(.05, .5) * (.5 + g); cx, cy, s = cos(b) * D, sin(b) * D - .35 * q * R.rand(), R.uniform(.05, .13) * min(1, q * 2 + .3); e = np.hypot(X - cx, Y - cy) / s; v = np.where(e < 1, np.where(e > .8, .80, np.maximum(v, .34)), v); v = np.where(np.hypot(X - cx + s * .32, Y - cy + s * .36) < s * .22, .98, v)
        if f < 2: v = np.maximum(v, (1 - r / (.42 + .1 * f) + nn * .6) * [1.9, 1.2][f])
        im = paint(v, el); im[..., 3] *= fade; return fadeEdge(halo(im, el, 10 * SS, .55 * (1 - q)), 3)
    d = np.full(X.shape, -1.)  # 바람: 초승달 칼날이 회전하며 퍼진다
    for i in range(8): k = i % 3; R0 = (.22 + .22 * k) * (.55 + .62 * g); d = np.maximum(d, crescent(r * (1 + .06 * nn), a, R0, (.11 + .03 * k) * (1.15 - .85 * q), i * 2.4 + q * (4.2 - k), 2.0 - .5 * q) * (1.05 - .1 * k))
    if f < 3: d = np.maximum(d, (1 - r / (.40 - .06 * f) + nn * .5) * [1.8, 1.3, .7][f])
    p = Pen(256, 256)
    for i in range(12): b = i * 2.4 + q * 4; D = R.uniform(40, 112) * (.3 + .8 * g); leafs(p, 128 + cos(b) * D, 128 + sin(b) * D, b + 1.6, 17 * (1 - .4 * q), 6.5, i % 2)
    im = over(paint(d, el), p.arr()); im[..., 3] *= fade; return fadeEdge(halo(im, el, 9 * SS, .45 * (1 - q)), 3)

# ---------- 기둥(170×320): 아래가 땅 ----------
def foot(im, X, u): im[..., 3] *= smooth(0, .022, u - .008 - .085 * X * X - .008 * np.sin(X * 17)) * smooth(1, .93, np.abs(X)); return im  # 밑동을 땅에 누운 원처럼 둥글게
def pillar(el, f):
    x, y = grid(170, 320); X = (x - .5) * 2; u = 1 - y; t = f / 6; p = Pen(170, 320); R = RS(50 + f)
    if el == 'ice':  # 장마다 다른 수정 무리(움직이지 않는다)
        L = sorted([(85 + o * 40 + R.uniform(-4, 4), o * .20 + R.uniform(-.06, .06), (1 - abs(o) * .52) * R.uniform(.86, 1.06)) for o in (-1, -.55, .6, 1, 0)], key=lambda l: l[2] < .9)[::1]
        for bx, tl, k in sorted(L, key=lambda l: -l[2]): crystal(p, bx, 312, -pi / 2 + tl, 285 * k, 60 * (.6 + .5 * k))
        for i in range(7): crystal(p, 85 + (i - 3) * 19, 316, -pi / 2 + (i - 3) * .16, R.uniform(34, 62), 20)
        return fadeEdge(foot(glow(p, el, 9, .5), X, u), 3)
    if el == 'earth':  # 솟은 바위 가시
        def spike(bx, tl, L, w, s):
            Q = RS(s); T = lambda k, v: (bx + sin(tl) * L * k + v * w * cos(tl), 312 - cos(tl) * L * k + v * w * sin(tl)); lf = [T(k, -.5 * (1 - k) ** .62 * Q.uniform(.86, 1.1)) for k in (0, .22, .45, .68, .86)]; rt = [T(k, .5 * (1 - k) ** .62 * Q.uniform(.86, 1.1)) for k in (.8, .6, .36, .15, 0)]; tip = [T(1, 0)]; O = lf + tip + rt; mid = [T(k, .02 + Q.uniform(-.08, .08) * (1 - k)) for k in (0, .3, .55, .8)]
            p.poly(grow(O, 2.6), '#24140b'); p.poly(O, '#6b4527'); p.poly(lf + tip + mid[::-1], '#c39059'); p.poly(lf[1:] + tip + [T(.8, -.03), T(.5, -.20), T(.25, -.22)], '#e8c890')
            for k in (.2, .42, .62): p.line([T(k, -.44 * (1 - k) ** .62), T(k - .03, -.05), T(k + .05, .40 * (1 - k) ** .62)], 1.5, '#3c2412')
        for o in sorted((-1, -.5, .55, 1, 0), key=lambda o: -abs(o) * -1 if False else -(1 - abs(o))): spike(85 + o * 42, o * .20, 288 * (1 - abs(o) * .52) * R.uniform(.88, 1.04), 62 * (1 - .25 * abs(o)), f * 9 + int(o * 10) + 40)
        for i in range(9): rock(p, 85 + (i - 4) * 17, 306 + R.uniform(-4, 3), R.uniform(8, 15), i, f * 20 + i)
        n = fbm(X * 1.5 + 9, u * 8 + 9, t + 0 * X, 64, 64, 64, 3, 3); return fadeEdge(foot(halo(over(p.arr(), paint(np.clip(.16 - u + n * .10 - .06 * X * X, -1, .06) * 7, el, alpha=.8)), el, 6 * SS, .3), X, u), 3)
    if el == 'leaf':  # 꼬이며 솟는 덩굴 둘 + 잎 + 끝의 꽃
        for s in (1, -1):
            ax = lambda k: (85 + s * sin(k * 5.2 + t * 6.283 * .5 * 2) * (34 - 14 * k) * (1 - .2 * k), 314 - k * 276); th = lambda k: (17 - 11 * k) * (.8 if s < 0 else 1)
            for i in range(9): k = .10 + i * .098; X0, Y0 = ax(k); o = 1 if (i + (s > 0)) % 2 else -1; leafs(p, X0, Y0, -pi / 2 + o * (1.15 + .15 * sin(t * 6.283 + i)), 50 - 20 * k, 17 - 5 * k, i % 2)
            for z, c in ((1.25, '#0c4420'), (1, '#237f39' if s < 0 else '#2f9e44'), (.42, '#8be35a')):
                for k in np.linspace(0, 1, 90): X0, Y0 = ax(k); p.dot(X0 - (0 if z > .6 else th(k) * .22), Y0, th(k) * z * .62, c)
            X0, Y0 = ax(1); flower(p, X0, Y0, 20 if s > 0 else 14, t * 1.2, 0 if s > 0 else 1)
        return fadeEdge(foot(glow(p, el, 8, .4), X, u), 3)
    if el == 'toxic':  # 끓어오르는 독 기둥: 거품이 올라가며 부푼다
        n = fbm(X * 1.4 + 9, u * 3 - t * 3, t, 64, 3, 1, 3, 1); w = .34 + .20 * smooth(.55, .8, u) + .30 * np.exp(-u * 9) + .07 * np.sin((u * 3 - t * 3) * 2 * pi) + n * .10; d = np.minimum(1 - np.abs(X + n * .1) / w, (.90 - u - .16 * X * X + n * .06) * 9); L = []
        for i in range(12): k = (R.rand() * 0 + i / 12 + t / 12 * 2) % 1; Q = RS(i); L.append((Q.uniform(-.42, .42) * (.6 + .6 * k), .08 + .80 * k, .06 + .13 * k * Q.uniform(.6, 1.1)))
        A = 320 / 170; bl = [1 - np.hypot(X - a0, (u - b0) * 2 * A) / (c0 * 1.7) for a0, b0, c0 in L]; d = smax([d] + bl, 8) - smooth(.93, 1, u) * 2; v = goo(d * .85, X, y, n)
        for a0, b0, c0 in L: e = np.hypot(X - a0, (u - b0) * 2 * A) / (c0 * 1.5); v = np.where(e < 1, np.where(e > .82, .82, np.maximum(v * .8, .30)), v); v = np.where(np.hypot(X - a0 + c0 * .5, (u - b0) * 2 * A - c0 * .55) < c0 * .34, .98, v)
        v = np.minimum(v, (u - .012 - .07 * X * X) * 26); return fadeEdge(halo(paint(v, el), el, 9 * SS, .5), 4)
    d = np.full(X.shape, -1.); env = np.full(X.shape, -1.)  # 회오리: 위로 갈수록 넓은 고리들이 돈다
    for i in range(13):
        k = (i + .5) / 13; rx = .16 + .66 * k ** 1.25; cx = .10 * sin(k * 5 + t * 6.283); cy = .04 + .82 * k; e = np.hypot((X - cx) / rx, (u - cy) / (rx * .12)); b = np.arctan2((u - cy) / (rx * .12), (X - cx) / rx); s = (b + t * 6.283 * (1 if i % 2 else 2) + i * 1.9) % (2 * pi); z = np.clip(1 - np.abs(s - 2.6) / 2.6, 0, 1); front = np.where(u < cy, 1, .62)
        d = np.maximum(d, (1 - np.abs(e - 1) / (.05 + .34 * z)) * (.42 + .62 * z) * front)
    wx = .14 + .64 * np.clip((u - .04) / .82, 0, 1) ** 1.25; env = 1 - np.abs(X - .10 * np.sin(np.clip((u - .035) / .9, 0, 1) * 5 + t * 6.283)) / wx; env = np.where(u > .02, env, -1) - smooth(.78, .90, u) * 1.2; im = over(paint(np.where(env > 0, .06 + .24 * env, env), el, alpha=.5), paint(d, el))
    for i in range(8): k = (i / 8 + t / 8 * 2) % 1; b = i * 2.4 + t * 6.283; leafs(p, 85 + cos(b) * (14 + 62 * k), 305 - 285 * k + sin(b) * 6, b, 16, 6.5, i % 2)
    return fadeEdge(halo(over(im, p.arr()), el, 8 * SS, .35), 4)

# ---------- 날아가는 덩이(160×112) ----------
def ball(el, f):
    x, y = grid(160, 112); X, Y = x * 160 - 112, y * 112 - 56; t = f / 6; p = Pen(160, 112); R = RS(7 + f)
    n = fbm(x * 5 + t * 5, Y / 22 + 20, t * 2, 5, 64, 2, 3, 2); u = np.clip(-X / 104, 0, 1); tail = (1 - np.abs(Y + n * 10 * u) / np.maximum(28 * (1 - u) ** .8, .1)) * (X < 12)
    if el == 'ice':
        im = paint(np.where(tail > 0, .05 + .5 * tail, tail), el, alpha=.75); crystal(p, 30, 56, 0, 124, 38); crystal(p, 52, 46, -.22, 66, 18); crystal(p, 48, 67, .24, 62, 17)
        for i in range(5): crystal(p, 40 - (i * 9 + t * 30) % 38, 56 + (i - 2) * 11, R.uniform(-.5, .5), 13, 6)
        return fadeEdge(halo(over(im, p.arr()), el, 7 * SS, .5), 3)
    if el == 'leaf':
        for i in range(9): k = (i / 9 + t / 9) % 1; leafs(p, 104 - k * 92, 56 + sin(i * 2.1 + t * 6.283) * (8 + 20 * k), pi + sin(i * 3) * .8, 26 * (1 - .6 * k), 9 * (1 - .5 * k), i % 2)
        for i in range(11): b = i * 2 * pi / 11 + t * 2 * pi / 11 * 2; leafs(p, 112 + cos(b) * 7, 56 + sin(b) * 7, b + .7, 36, 13, 2 if i % 4 == 3 else i % 2)
        p.dot(112, 56, 10, '#eaffb0'); return fadeEdge(glow(p, el, 7, .5), 3)
    if el == 'earth':
        im = paint(np.where(X < 10, np.clip(tail * .7 + n * .3, -1, .5), -1), el, alpha=.75)
        for i in range(6): k = (i / 6 + t) % 1; rock(p, 92 - k * 84, 56 + (R.rand() - .5) * 40, 8 * (1 - .5 * k), i + t * 5, i)
        rock(p, 112, 56, 36, t * pi * 2 / 7 * 2, 3); return fadeEdge(halo(over(im, p.arr()), el, 6 * SS, .35), 3)
    if el == 'toxic':
        L = [(6, 0, 34 + 2.5 * sin(t * 6.283))] + [(-14 - 22 * i - 8 * t, 9 * sin(i * 2 + t * 6.283), 21 - 4.6 * i) for i in range(4)]; d = blobs(X, Y, L, n * .10, 7); v = hi(goo(d, X, Y, n), X, Y, [(a / 1, b, c) for a, b, c in []])
        h = 1 - np.hypot((X + 4) / 13, (Y + 14) / 7); v = np.maximum(v, np.where(h > 0, .97, -1))
        for i in range(5): a0, b0, c0 = -4 + 26 * cos(i * 2.2 + t * 3), 18 * sin(i * 2.2 + t * 3), 4 + i; e = np.hypot(X - a0, Y - b0) / c0; v = np.where((e < 1) & (d > .1), np.where(e > .72, .82, .34), v)
        dots(v, [((k * 100) * SS, (56 + 28 * sin(i * 2.4)) * SS, (2 + 4 * k) * SS) for i, k in enumerate([(j / 6 + 1 - t) % 1 for j in range(6)])], .6); return fadeEdge(halo(paint(v, el), el, 8 * SS, .5), 3)
    r, a = np.hypot(X + 14, Y), np.arctan2(Y, X + 14); d = np.maximum(crescent(r, a, 46, 15, 0, 2.5), crescent(np.hypot(X + 40, Y), np.arctan2(Y, X + 40), 44, 7, 0, 2.0) * .72)  # 초승달 칼날
    for i in range(5): d = np.maximum(d, (1 - np.abs(Y - (i - 2) * 13 - 3 * np.sin(x * 9 + t * 6.283)) / 2.6) * smooth(-112, -30, X) * (X < 8) * (.55 + .3 * ((i + f) % 3 == 0)))
    return fadeEdge(halo(paint(d, el), el, 7 * SS, .5), 3)

# ---------- 고리 · 자국 · 조각 · 소용돌이 ----------
def ring(el):
    p = Pen(256, 256); R = RS(12); x, y = grid(256, 256); X, Y = (x - .5) * 2, (y - .5) * 2; r, a = np.hypot(X, Y), np.arctan2(Y, X); c, s = np.cos(a), np.sin(a); n = fbm(c * 3 + 9, s * 3 + 9, r * 3 + 3, 64, 64, 64, 4, 11)
    if el == 'leaf':
        for i in range(46): b = i / 46 * 6.283; D = R.uniform(84, 100); leafs(p, 128 + cos(b) * D, 128 + sin(b) * D, b + R.uniform(-.5, .9), R.uniform(17, 27), 7.5, 2 if i % 7 == 0 else i % 2)
        return fadeEdge(glow(p, el, 7, .5), 2)
    if el == 'ice':
        for i in range(34): b = i / 34 * 6.283; crystal(p, 128 + cos(b) * 86, 128 + sin(b) * 86, b + R.uniform(-.2, .2), R.uniform(18, 38), 10)
        return fadeEdge(halo(over(paint((1 - np.abs(r - .68 + n * .03) / .07) * .8, el), p.arr()), el, 7 * SS, .5), 2)
    if el == 'earth':
        im = paint(np.clip(1 - np.abs(r - .74 + n * .08) / (.17 + n * .1), -1, .62), el, alpha=.85)
        for i in range(30): b = i / 30 * 6.283; D = R.uniform(84, 112); rock(p, 128 + cos(b) * D, 128 + sin(b) * D, R.uniform(4, 10), i, i)
        return fadeEdge(over(im, p.arr()), 2)
    if el == 'toxic':
        d = 1 - np.abs(r - .74 - n * .05) / (.10 + .10 * np.abs(n)); v = goo(d, X, Y, n)
        for i in range(20): b, D, z = R.rand() * 6.283, R.uniform(.62, .90), R.uniform(.025, .06); e = np.hypot(X - cos(b) * D, Y - sin(b) * D) / z; v = np.where(e < 1, np.where(e > .7, .85, .4), v)
        return fadeEdge(halo(paint(v, el), el, 7 * SS, .5), 2)
    d = np.maximum.reduce([crescent(r, a, R0, w, i * 1.7, 2.3) for i, (R0, w) in enumerate([(.84, .07), (.80, .06), (.70, .05), (.62, .04), (.88, .04), (.74, .05)])]); return fadeEdge(halo(paint(d, el), el, 7 * SS, .4), 2)
def scar(el, hot):
    n = 192; x, y = grid(n, n); X, Y = (x - .5) * 2, (y - .5) * 2; r, a = np.hypot(X, Y), np.arctan2(Y, X); nn = fbm(X * 2.2 + 9, Y * 2.2 + 9, 0 * X + .5, 64, 64, 8, 4, 31); p = Pen(n, n); R = RS(8 + hot); im = np.zeros((n * SS, n * SS, 4))
    if el == 'leaf':
        if not hot:
            im[..., :3] = mix(hexs('#12300f'), hexs('#2c5a22'), smooth(0, .5, .7 - r + nn * .4)[..., None]); im[..., 3] = smooth(0, .3, .72 - r + nn * .5) * 170
            for i in range(120): b = i * 2.39996; k = math.sqrt((i + .5) / 120); gx, gy = 96 + cos(b) * k * 74, 96 + sin(b) * k * 70; tl = R.uniform(-.5, .5); L = R.uniform(9, 19) * (1.1 - .4 * k); p.poly([(gx - 1.7, gy), (gx + tl * L, gy - L), (gx + 1.7, gy)], ['#1f6b2c', '#3b9a3e', '#69c24c'][i % 3])
        for i in range(15 if hot else 7): b = i * 2.39996 + hot; k = math.sqrt((i + .7) / 15); flower(p, 96 + cos(b) * k * 72, 94 + sin(b) * k * 66, R.uniform(5, 9.5), i, i)
        return fadeEdge(over(im, p.arr()) if not hot else glow(p, el, 4, .5), 2)
    if el == 'ice':
        for i in range(8):  # 서리 별: 가지 친 눈꽃
            b = i / 8 * 6.283 + R.uniform(-.1, .1); L = R.uniform(66, 88); P = lambda k, o=0: (96 + cos(b) * L * k - sin(b) * o, 96 + sin(b) * L * k + cos(b) * o); p.line([P(0), P(1)], 2.6, '#e8faff', 235)
            for k in (.3, .48, .66, .82):
                for s in (-1, 1): p.line([P(k), P(k + .20 * (1.1 - k), s * L * .34 * (1.1 - k))], 1.8, '#cdf0ff', 220)
        if hot: return fadeEdge(glow(p, el, 5, .8, '#8fdcff'), 2)
        d = .80 - r + nn * .30; im[..., :3] = mix(hexs('#5aa4d8'), hexs('#d6f3ff'), smooth(.0, .5, .5 + nn * .8 - r * .4)[..., None]); im[..., 3] = smooth(0, .04, d) * 120 + smooth(0, .03, d) * (1 - smooth(.05, .1, d)) * 90; q = p.arr(); q[..., 3] *= .75; return fadeEdge(over(im, q), 2)
    if el == 'toxic':
        L = [(cos(b) * D, sin(b) * D * .9, z) for b, D, z in [(i * 2.4, .16 + .47 * (i / 9), R.uniform(.20, .34) * (1.2 - i / 14)) for i in range(9)]] + [(cos(i * 1.9) * .84, sin(i * 1.9) * .8, R.uniform(.04, .08)) for i in range(7)]; L = [(cos(i * 2.4) * D, sin(i * 2.4) * D * .9, z) for i, (_, _, z), D in [(i, L[i], .12 + .05 * i) for i in range(9)]] + L[9:]
        d = blobs(X, Y, L, nn * .08, 10)
        if not hot: ed = smooth(.0, .03, d) * (1 - smooth(.06, .14, d)); im[..., :3] = mix(mix(hexs('#1c0736'), hexs('#5b1f96'), smooth(0, .6, d + nn * .3)[..., None]), hexs('#c77bff'), (ed * .7)[..., None]); im[..., 3] = smooth(0, .03, d) * 205; return fadeEdge(im, 2)
        v = np.full(X.shape, -1.)
        for i in range(17): b = i * 2.4; D = .06 + .036 * i; cx, cy, z = cos(b) * D, sin(b) * D * .9, R.uniform(.035, .10); e = np.hypot(X - cx, Y - cy) / z; v = np.where(e < 1, np.where(e > .76, .80, .36), v); v = np.where(np.hypot(X - cx + z * .3, Y - cy + z * .34) < z * .24, .98, v)
        return fadeEdge(halo(paint(v, el), el, 5 * SS, .7), 2)
    if el == 'earth':
        ck = [(P, w * 1.5) for P, w in B.cracks(R, 11, 172, 192, 192)]; m = Image.new('L', (n * SS, n * SS)); dr = ImageDraw.Draw(m)
        for P, w in ck:
            for i in range(len(P) - 1): dr.line([P[i], P[i + 1]], fill=255, width=max(2, int(w * SS * 1.5 * (1 - .75 * i / len(P)))))
        k = np.asarray(m, float) / 255
        if hot: return fadeEdge(halo(paint(k * (1.0 - r * .8) - .02, 'flame'), 'flame', 4 * SS, .6, '#ff9a3a'), 2)
        pit = smooth(.44, .30, r + nn * .10); im[..., :3] = mix(hexs('#5a3b22'), hexs('#140a05'), np.maximum(pit * (.6 + .4 * smooth(.3, -.3, Y)), k)[..., None]); im[..., 3] = np.maximum(smooth(.62, .30, r + nn * .3) * 190, k * 245)
        for i in range(22): b = i / 22 * 6.283; D = R.uniform(38, 52); rock(p, 96 + cos(b) * D, 96 + sin(b) * D, R.uniform(4, 9.5), i, i + 60)
        return fadeEdge(over(im, p.arr()), 2)
    d = np.maximum.reduce([crescent(r + nn * .03, a, .16 + .09 * i, .030 + .004 * i, i * 2.1, 3.2 - .12 * i) for i in range(8)])  # 바람: 쓸린 소용돌이 결
    if hot: return fadeEdge(halo(paint(d * .95, el), el, 4 * SS, .4), 2)
    im[..., :3] = mix(hexs('#0c2c2c'), hexs('#8fd9c4'), smooth(.1, .7, d)[..., None]); im[..., 3] = np.maximum(smooth(0, .5, .85 - r + nn * .3) * 95, smooth(0, .3, d) * 150); 
    for i in range(9): b = i * 2.4; leafs(p, 96 + cos(b) * (18 + 7 * i), 96 + sin(b) * (18 + 7 * i), b + 1.7, 12, 5, i % 2)
    return fadeEdge(over(im, p.arr()), 2)
def bit(el, i):
    p = Pen(64, 64); x, y = grid(64, 64); X, Y = (x - .5) * 2, (y - .5) * 2
    if el == 'leaf': leafs(p, 8, 32, 0, 48, 17, 2 if i == 3 else i % 2) if i != 2 else flower(p, 32, 32, 18, .3, 0)
    elif el == 'ice': crystal(p, 8, 32 + i, .1 * i, 48, 15 + 3 * i)
    elif el == 'earth': rock(p, 32, 32, 21 + i, i * 1.3, i + 3)
    elif el == 'wind':
        if i % 2: leafs(p, 9, 32, 0, 44, 14, i // 2)
        else: return fadeEdge(halo(paint(crescent(np.hypot(X + .5, Y), np.arctan2(Y, X + .5), .85, .30, 0, 2.1), el), el, 4 * SS, .5), 2)
    else:
        r = np.hypot(X, Y); z = .52 + .06 * i; e = r / z; v = np.where(e < 1, np.where(e > .8, .78, .30 + .1 * (i % 2)), 1 - e); v = np.where(np.hypot(X + z * .32, Y + z * .36) < z * .24, .98, v); return fadeEdge(halo(paint(v, el), el, 4 * SS, .5), 2)
    return fadeEdge(glow(p, el, 4, .5), 2)
def swirl(el):
    if el in ('toxic', 'wind'): return B.swirl(el)
    p = Pen(256, 256); im = B.swirl(el); im[..., 3] *= .62
    for i in range(30): k = i / 30; b = i * 2.39996; D = 22 + 94 * k; X, Y = 128 + cos(b) * D, 128 + sin(b) * D; s = .5 + .6 * k; leafs(p, X, Y, b + 1.9, 26 * s, 9 * s, i % 2) if el == 'leaf' else crystal(p, X, Y, b + 1.9, 26 * s, 9 * s) if el == 'ice' else rock(p, X, Y, 9 * s, i, i)
    return fadeEdge(over(im, p.arr()), 2)
LAMP = {'leaf': ('#e4ffb0', '#58d048'), 'ice': ('#eefbff', '#5cbcff'), 'toxic': ('#f3c8ff', '#a43cf0'), 'earth': ('#ffe3b0', '#d08a3a'), 'wind': ('#eafff8', '#4fd6b4')}
def lamp(el):
    x, y = grid(128, 128); r = np.hypot(x - .5, y - .5) * 2; im = np.zeros(r.shape + (4,)); im[..., :3] = mix(hexs(LAMP[el][0]), hexs(LAMP[el][1]), smooth(.15, .62, r)[..., None]); im[..., 3] = (.40 * (1 - smooth(.04, .42, r)) + .22 * (1 - smooth(.34, .70, r)) + .12 * (1 - smooth(.62, 1.0, r))) * 255; return im

if __name__ == '__main__':
    for n in ('stream', 'burst', 'pillar', 'ball', 'ring', 'scar', 'bit', 'lamp'): setattr(B, n, globals()[n])
    base_swirl = B.swirl; mine = swirl
    def _sw(el): B.swirl = base_swirl; r = mine(el); B.swirl = _sw; return r
    B.swirl = _sw
    for el in [a for a in sys.argv[1:] if a in LAMP] or list(LAMP):
        im = B.bake(el); q = os.path.join(B.OUT, f'vfx-{el}.webp'); im.save(q, quality=76, alpha_quality=86, method=6); print(el, os.path.getsize(q) // 1024, 'KB')
