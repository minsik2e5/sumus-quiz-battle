# V13.287 펫 아레나 스킬 그림 굽기: 속성마다 움직이는 그림 한 장(public/assets/arena/vfx-<속성>.webp)을 코드로 만든다.
#   남의 그림 · 사진을 쓰지 않는다. 물결 무늬(펄린 노이즈)를 "흰 심지 → 밝은 색 → 진한 색 → 어두운 가장자리" 네 겹으로 끊어 칠한 것이다.
#   폰에서는 이 한 장을 카운트다운에 받아 두고, 싸우는 동안에는 칸을 잘라 찍기만 한다(arena-vfx.js의 CELLS와 자리가 같아야 한다).
# 사용: pip install numpy scipy pillow 뒤에  python3 docs/arena-vfx-bake.py [flame water star] [--sheet 미리보기.png]
import sys, os, math
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw

W, H = 1024, 1776
SS = 2  # 두 배로 그려 줄인다(가장자리를 매끈하게)
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'arena')

# ---------- 되풀이되는 3차원 펄린 노이즈 ----------
_G = np.random.RandomState(5).normal(size=(4096, 3)); _G /= np.linalg.norm(_G, axis=1, keepdims=True)
_P = np.random.RandomState(9).permutation(65536).astype(np.int64)
def perlin(x, y, z, px, py, pz, seed=0):
    x, y, z = np.broadcast_arrays(x, y, z)
    X, Y, Z = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64)
    fx, fy, fz = x - X, y - Y, z - Z
    s = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    u, v, w = s(fx), s(fy), s(fz)
    def g(i, j, k):
        a, b, c = (X + i) % px, (Y + j) % py, (Z + k) % pz
        h = _P[(_P[(_P[(a + seed * 131) % 65536] + b) % 65536] + c) % 65536] % 4096
        q = _G[h]; return q[..., 0] * (fx - i) + q[..., 1] * (fy - j) + q[..., 2] * (fz - k)
    L = lambda a, b, t: a + (b - a) * t
    return 1.55 * L(L(L(g(0,0,0), g(1,0,0), u), L(g(0,1,0), g(1,1,0), u), v), L(L(g(0,0,1), g(1,0,1), u), L(g(0,1,1), g(1,1,1), u), v), w)
def fbm(x, y, z, px, py, pz, oct=4, seed=0, gain=.52):
    s, a = 0, 1
    for o in range(oct):
        k = 2 ** o; s = s + a * perlin(x * k, y * k, z * k, px * k, py * k, pz * k, seed + o * 17); a *= gain
    return s
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t

# ---------- 색 띠: 값이 클수록 뜨겁다. 띠 사이는 짧게 이어 덩어리로 보이게 ----------
hexs = lambda s: np.array([int(s[i:i+2], 16) for i in (1, 3, 5)], float)
RAMP = {
  'flame': [(0, '#4a0a0a'), (.10, '#a3160c'), (.25, '#ec4210'), (.45, '#ff8a17'), (.66, '#ffd034'), (.85, '#fffbe2')],
  'water': [(0, '#04245c'), (.10, '#0a4fb0'), (.27, '#1787ee'), (.50, '#46c1ff'), (.73, '#aeeaff'), (.88, '#ffffff')],
  'star':  [(0, '#1d1270'), (.10, '#4030d8'), (.24, '#7f7bff'), (.40, '#ffc928'), (.62, '#fff08a'), (.80, '#ffffff')]
}
def paint(v, el, soft=.045, edge=.035, alpha=1.0):
    r = RAMP[el]; col = np.zeros(v.shape + (3,)) + hexs(r[0][1])
    for t, c in r[1:]: col = mix(col, hexs(c), smooth(t - soft, t + soft, v)[..., None])
    a = smooth(0, edge, v) * alpha
    return np.dstack([col, a * 255])
def over(dst, src):
    a = src[..., 3:] / 255; b = dst[..., 3:] / 255; o = a + b * (1 - a)
    rgb = np.where(o > 0, (src[..., :3] * a + dst[..., :3] * b * (1 - a)) / np.maximum(o, 1e-6), 0)
    return np.dstack([rgb, o * 255])
def halo(im, el, r, k, color=None):  # 둘레로 번지는 색 빛
    a = gaussian_filter(im[..., 3] / 255, r); c = hexs(color or RAMP[el][2][1]); g = np.zeros_like(im); g[..., :3] = c; g[..., 3] = np.clip(a * k, 0, 1) * 255
    return over(g, im)
def fadeEdge(im, m=5):  # 칸 가장자리에서 잘린 자국이 보이지 않게
    h, w = im.shape[:2]; y = np.minimum(np.arange(h), np.arange(h)[::-1])[:, None]; x = np.minimum(np.arange(w), np.arange(w)[::-1])[None]
    im[..., 3] *= np.clip(np.minimum(x, y) / (m * SS), 0, 1); return im
def down(im):
    h, w = im.shape[:2]; a = im[..., 3:] / 255; p = np.dstack([im[..., :3] * a, a]).reshape(h // SS, SS, w // SS, SS, 4).mean((1, 3))
    rgb = np.where(p[..., 3:] > 1e-4, p[..., :3] / np.maximum(p[..., 3:], 1e-4), 0); return np.dstack([rgb, p[..., 3:] * 255]).clip(0, 255).astype(np.uint8)
def grid(w, h): return np.meshgrid((np.arange(w * SS) + .5) / (w * SS), (np.arange(h * SS) + .5) / (h * SS))
def dots(d, pts, val):  # 방울 · 불씨: 둥근 덩어리를 값 그림에 더한다
    h, w = d.shape
    for x, y, r in pts:
        if r < .6: continue
        x0, x1, y0, y1 = [int(v) for v in (max(0, x - r - 1), min(w, x + r + 2), max(0, y - r - 1), min(h, y + r + 2))]
        if x1 <= x0 or y1 <= y0: continue
        Y, X = np.mgrid[y0:y1, x0:x1]; k = 1 - np.hypot(X - x, Y - y) / r; d[y0:y1, x0:x1] = np.maximum(d[y0:y1, x0:x1], np.where(k > 0, k * val, -1))

# ---------- 줄기(512×144, 8장 되풀이): 왼쪽이 입, 오른쪽으로 한 장에 1/8씩 흐른다 ----------
def stream(el, f):
    x, y = grid(512, 144); v = (y - .5) * 2; t = f / 8
    if el == 'flame':
        warp = fbm(x * 3 - t * 3, v * .8 + 9, t * 2, 3, 64, 2, 3, 1); v2 = v + warp * (.05 + .26 * x)
        w = .11 + .64 * smooth(-.1, .85, x) + .04 * np.sin((x - t) * 2 * np.pi * 2)
        core = 1 - np.abs(v2) / w
        n = fbm(x * 4 - t * 4, v2 * 2.1 + 20, t * 2, 4, 64, 2, 4, 2); lick = np.abs(fbm(x * 6 - t * 12, v2 * 3 + 40, t * 1, 6, 64, 1, 3, 3))
        d = core * .98 + n * (.20 + .60 * x) - lick * .25 * x + .04 - smooth(.72, 1.0, x) * (.95 + n * .5); d *= 1.02 - .12 * x
        return fadeEdge(halo(paint(d, el), el, 9 * SS, .42), 4)
    if el == 'water':
        warp = fbm(x * 3 - t * 3, v * .6 + 9, t, 3, 64, 1, 2, 1); v2 = v + warp * (.04 + .16 * x)
        w = .13 + .52 * smooth(-.1, .85, x) + (.02 + .05 * x) * np.sin((x - t) * 2 * np.pi * 4) + .10 * x * fbm(x * 8 - t * 8, v * 0 + np.sign(v) * 3 + 6, t, 8, 64, 1, 2, 7)
        core = 1 - np.abs(v2) / w
        d = np.where(core > 0, .06 + .60 * np.clip(core, 0, 1) ** .6, core)
        tw = np.sin((x - t) * 2 * np.pi * 3 + v2 * 3.4 / (w + .1)); lines = 1 - np.abs(fbm(x * 2 - t * 4, v2 * 5 + 40, t, 2, 64, 1, 3, 3)) * 3.4
        d = d + smooth(.42, .86, lines) * .62 * (core > .10) + smooth(.72, .98, tw) * .22 * (core > .12) - smooth(-.6, -1, tw) * .12 * (core > .16)
        foam = fbm(x * 9 - t * 9, v * 4 + 11, t, 9, 64, 1, 3, 5); d = np.maximum(d, np.where((core < .26) & (core > -.05), .60 + foam * 1.1, -1))
        rs = np.random.RandomState(3); pts = []
        for i in range(34):
            u = (rs.rand() + t) % 1; s = 1 if i % 2 else -1; pts.append((u * 1024, (72 + s * (12 + 48 * min(1, u * 1.5)) * (.95 + .32 * rs.rand())) * 2, (2 + 4.6 * rs.rand()) * SS * (.4 + .6 * u)))
        dots(d, pts, .95); d -= smooth(.86, 1.0, x) * (.5 + foam)
        return fadeEdge(halo(paint(d, el), el, 8 * SS, .34), 4)
    # 번개: 여기서는 줄기를 감싸는 옅은 빛만(또렷한 줄은 arena-vfx.js가 2~3프레임마다 새로 그린다)
    n = fbm(x * 7 - t * 14, v * 2 + 20, t * 2, 7, 64, 2, 3, 2); w = .16 + .30 * smooth(-.1, .8, x) + n * .16; core = np.clip(1 - np.abs(v) / w, 0, 1) * (1 - smooth(.9, 1, x)); im = np.zeros(v.shape + (4,))
    im[..., :3] = mix(hexs('#5a48f0'), hexs('#ffe9a0'), smooth(.35, .95, core)[..., None]); im[..., 3] = core ** 1.3 * 190; return fadeEdge(im, 4)

# ---------- 터짐(256×256, 8장 한 번) ----------
def zig(rs, x0, y0, x1, y1, amp, n=5):  # 지그재그 번개 줄
    p = [(x0, y0), (x1, y1)]
    for _ in range(n):
        q = [p[0]]
        for a, b in zip(p, p[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); o = rs.uniform(-1, 1) * amp * L; q += [((a[0] + b[0]) / 2 - (b[1] - a[1]) / (L + 1e-6) * o, (a[1] + b[1]) / 2 + (b[0] - a[0]) / (L + 1e-6) * o), b]
        p = q
    return p
def bolts(w, h, lines, el='star'):  # 줄마다 (점들, 굵기). 네 겹: 남색 → 파랑 → 금 → 흰
    im = np.zeros((h * SS, w * SS, 4)); im[..., :3] = hexs('#4030d8')
    for k, c in ((2.3, '#2a1c8f'), (1.8, '#7a6bff'), (1.35, '#ffe27a'), (1, '#ffffff')):
        L = Image.new('L', (w * SS, h * SS)); d = ImageDraw.Draw(L)
        for p, wd in lines:
            n = len(p)
            for i in range(n - 1): z = max(1, wd * SS * k * (1 - .6 * i / n)); d.line([p[i], p[i + 1]], fill=255, width=int(round(z))); d.ellipse([p[i][0] - z / 2, p[i][1] - z / 2, p[i][0] + z / 2, p[i][1] + z / 2], fill=255)
        s = np.zeros_like(im); s[..., :3] = hexs(c); s[..., 3] = np.asarray(L, float); im = over(im, s)
    return im
def smax(ds, k=9): m = np.max(ds, 0); return m + np.log(sum(np.exp(np.clip((d - m) * k, -30, 0)) for d in ds)) / k
def flash(a, r, R, n, seed, thin=.5):  # 뾰족한 별 모양 섬광
    rs = np.random.RandomState(seed); d = 1 - r / (R * .52)
    for i in range(n):
        b = i / n * 6.283 + rs.uniform(-.25, .25); L = R * rs.uniform(.7, 1); da = np.abs((a - b + np.pi) % (2 * np.pi) - np.pi); w = thin * np.clip(1 - r / L, 0, 1); d = np.maximum(d, np.where(da < w + 1e-3, (1 - da / (w + 1e-3)) * (1 - r / L) * 1.5, -1))
    return d
def burst(el, f):
    n = 256; x, y = grid(n, n); X, Y = (x - .5) * 2, (y - .5) * 2; r, a = np.hypot(X, Y), np.arctan2(Y, X); q = f / 7
    if el == 'star':  # 가운데 흰 심지 + 굵은 줄 셋 · 가는 가지 몇 개. 장마다 모양이 아주 달라 깜빡여 보인다
        rs = np.random.RandomState(140 + f); R = .50 + .44 * (1 - (1 - q) ** 2.4); n = fbm(X * 3 + 9, Y * 3 + 9, 0 * X + q * 4, 64, 64, 64, 3, 5); d = 1 - r / (.34 * (1.15 - .75 * q)) + n * .35; im = paint(d * 1.25, el); b0 = rs.rand() * 6.283; L = []
        for i in range(3):
            b = b0 + i * 2.094 + rs.uniform(-.35, .35); m = zig(rs, 256, 256, 256 + math.cos(b) * R * 244, 256 + math.sin(b) * R * 244, .13, 4); L.append((m, 7.2 - 4 * q)); k = m[len(m) // 2]; b2 = b + rs.choice([-1, 1]) * rs.uniform(.6, .9); L.append((zig(rs, *k, k[0] + math.cos(b2) * R * 100, k[1] + math.sin(b2) * R * 100, .16, 3), 2.6 - q))
        im = over(im, bolts(n.shape[0] // SS, n.shape[0] // SS, L)); im[..., 3] *= [1, 1, .8, 1, .7, .9, .5, .3][f]; return fadeEdge(halo(im, el, 13 * SS, .6 * (1 - q * .5), '#6a5cff'), 3)
    if el == 'water':  # 왕관 물보라: 납작한 고리에서 물기둥이 위 · 바깥으로 솟았다가 방울로 흩어져 쏟아진다. 바닥은 칸의 아래쪽(.42)
        rs = np.random.RandomState(8); g = 1 - (1 - q) ** 2.2; up = math.sin(math.pi * min(1, q * .92 + .16)); by, Rx = .42, .20 + .44 * g; nn = fbm(X * 3 + 9, Y * 3 + 9 + q * 3, 0 * X + q * 1.5, 64, 64, 8, 3, 5); ln = 1 - np.abs(fbm(X * 7 + 20, Y * 2.2 + 20 + q * 5, 0 * X + q, 64, 64, 64, 3, 9)) * 3.0
        ds, tips = [], []; off = smooth(.50, 1.05, q)
        for i in range(15):
            b = i / 15 * 6.283 + rs.uniform(-.12, .12); h = (.62 + .50 * rs.rand()) * up * (1 - .18 * math.sin(b)); bx, y0 = math.cos(b) * Rx, by + math.sin(b) * Rx * .30; tx, ty = bx * (1.35 + .5 * g) + math.cos(b) * .06, y0 - h; mx, my = bx * 1.08, y0 - h * .62
            best = None
            for k in range(19):  # 휜 물줄기 = 원 여러 개를 이은 것(뿌리는 굵고 끝은 가늘다)
                u = off + (1 - off) * k / 18; px, py = (1 - u) ** 2 * bx + 2 * u * (1 - u) * mx + u * u * tx, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * ty; z = (.135 * (1 - u) + .038) * (1.05 - .45 * q) + (.030 if k == 18 else 0); v = 1 - np.hypot(X - px, Y - py) / z; best = v if best is None else np.maximum(best, v)
            ds.append(best); tips.append((tx, ty))
        rim = 1 - np.abs(np.hypot(X / Rx, (Y - by) / (Rx * .30)) - 1) / (.42 * (1 - .8 * q) + .02); ds.append(np.where(rim > 0, rim, rim * 4) - off * 1.6); d = smax(ds, 7) + nn * .14
        d = np.where(d > 0, .06 + .52 * np.clip(d, 0, 1) ** .7, d); d += smooth(.45, .9, ln) * .45 * (d > .14) + .22 * smooth(by, by - .8, Y) * (d > .1)
        if f < 2: d = np.maximum(d, (1 - np.hypot(X, (Y - by * .6) / .8) / (.34 + .10 * f) + nn * .5) * (1.7 - .6 * f))
        P = []
        for i in range(40): b = rs.rand() * 6.283; sp = .35 + .65 * rs.rand(); vy = 1.0 + 1.0 * rs.rand(); P.append((256 + math.cos(b) * (Rx * .6 + sp * .72 * g) * 256, 256 + (by - vy * 1.25 * q + 1.55 * q * q + math.sin(b) * .12) * 256, (2.5 + 5.5 * rs.rand()) * (1 - .45 * q) * SS))
        dots(d, P if f else [], .98); im = paint(d, el); im[..., 3] *= 1 - smooth(.80, 1.14, q); return fadeEdge(halo(im, el, 7 * SS, .30), 3)
    rs = np.random.RandomState(21); g = 1 - (1 - q) ** 2.5; ds, hs = [], []; nn = fbm(X * 2.6 + 9, Y * 2.6 + 9 + q * 1.4, 0 * a + q * 1.6, 64, 64, 8, 4, 5)
    for i in range(17):
        b = i * 2.39996; k = math.sqrt((i + .5) / 17); D = (.10 + .62 * g) * k * rs.uniform(.85, 1.1); sz = (.20 + .20 * g) * rs.uniform(.75, 1.15) * (1 - .62 * smooth(.45, 1.05, q + (k - .5) * .25)); up = .20 * q * q
        v = 1 - np.hypot(X - math.cos(b) * D, Y - math.sin(b) * D + up) / sz; ds.append(v); hs.append(np.where(v > 0, v * (1.25 - .5 * k), 0))
    d = smax(ds, 8) + nn * .42 - .04; heat = (np.max(hs, 0) + nn * .30 + .18) * (1.42 - 1.27 * smooth(.08, .80, q))
    im = paint(np.where(d > 0, np.clip(np.minimum(heat, .06 + d * 5), .03, 2), d), el)
    sm = np.zeros_like(im); sm[..., :3] = mix(hexs('#180d10'), hexs('#6b463e'), smooth(.15, .85, d + nn * .3)[..., None]); k = smooth(.40, .85, q) * (1 - smooth(.10, .34, heat)); im[..., :3] = mix(im[..., :3], sm[..., :3], k[..., None])
    if f < 2: im = over(im, paint(flash(a, r, [.80, .96][f], 10, 6 + f, .55) * [2.1, 1.7][f], el))
    e = np.full(r.shape, -1.); dots(e, [(256 + math.cos(b) * L, 256 + math.sin(b) * L - 40 * q, z * (1 - .5 * q) * SS) for b, L, z in [(rs.rand() * 6.283, min(238, 250 * (.25 + .75 * g) * (.8 + .5 * rs.rand())), 2 + 4.6 * rs.rand()) for _ in range(34)]] if f else [], .9); im = over(im, paint(e, el))
    im[..., 3] *= [1, 1, 1, 1, 1, .92, .66, .30][f]; return fadeEdge(halo(im, el, 11 * SS, .66 * (1 - q)), 3)

# ---------- 기둥(170×320, 6장 되풀이): 아래가 땅 ----------
def pillar(el, f):
    x, y = grid(170, 320); X = (x - .5) * 2; u = 1 - y; t = f / 6
    base = smooth(0, .05, .028 + .07 * X * X - u)  # 밑동은 둥글게(땅에 누운 원처럼)
    if el == 'star':  # 전기 기둥(빛기둥 + 감기는 번개)
        rs = np.random.RandomState(70 + f); w = .30 + .28 * np.exp(-u * 7) + .05 * np.sin(u * 20 + f * 2); d = (1 - np.abs(X) / w) * 1.0 - smooth(.7, 1, u) * .9 - base * 2
        im = paint(d * .95, el); L = [(zig(rs, 170 + rs.uniform(-60, 60), 0, 170 + rs.uniform(-30, 30), 610, .13, 5), 4.2) for _ in range(3)]
        return fadeEdge(halo(over(im, bolts(170, 320, L)), el, 11 * SS, .6, '#6a5cff'), 4)
    if el == 'water':
        w = .42 + .42 * np.exp(-u * 13) * (1 + .22 * np.sin(X * 9 + t * 6.283)) + .30 * smooth(.62, .86, u) + .05 * np.sin((u * 2 - t * 2) * 2 * np.pi); wb = fbm(X * .5 + 9, u * 3 - t * 3, t, 64, 3, 1, 2, 3) * .12; core = 1 - np.abs(X + wb) / w
        d = np.where(core > 0, .06 + .60 * np.clip(core, 0, 1) ** .65, core); ln = 1 - np.abs(fbm(X * 4 + 20, u * 2 - t * 4, t, 64, 2, 1, 3, 9)) * 3.2; d += smooth(.5, .95, ln) * .46 * (core > .1)
        foam = fbm(X * 4 + 9, u * 6 - t * 6, t, 64, 6, 1, 3, 5); lim = .22 + 1.1 * smooth(.62, .86, u + foam * .10) + 1.1 * smooth(.20, .02, u + foam * .10); d = np.maximum(d, np.where(core > -.04, .60 + foam * .9 - smooth(lim - .22, lim + .02, core) * 1.2, -1)); d -= smooth(.84, 1.0, u + foam * .12) * 1.6; d -= base * 2
        rs = np.random.RandomState(6); dots(d, [((.5 + (rs.rand() - .5) * (.5 + .5 * k)) * 340, (1 - k) * 640, (2 + 5 * rs.rand()) * SS) for k in [(rs.rand() + t) % 1 for _ in range(26)]], .98)
        d = np.minimum(d, (u - .012 - .085 * X * X - .012 * np.sin(X * 13 + t * 6.283)) * 26)  # 밑동은 둥글게 퍼지는 물보라
        return fadeEdge(halo(paint(d, el), el, 8 * SS, .34), 4)
    wx = fbm(X * .8 + 9, u * 3 - t * 3, t * 2, 64, 3, 2, 3, 1); X2 = X + wx * (.08 + .42 * u); w = .62 - .30 * u + .16 * np.exp(-u * 8); core = 1 - np.abs(X2) / w
    n = fbm(X2 * 1.8 + 20, u * 4 - t * 4, t * 2, 64, 4, 2, 4, 2); d = core * 1.02 + n * (.22 + .50 * u) - smooth(.45, 1.0, u) * (.72 + n * .5) + .05 - base * 2
    return fadeEdge(halo(paint(d * 1.05, el), el, 9 * SS, .5), 4)

# ---------- 날아가는 덩이(160×112, 6장 되풀이): 오른쪽이 머리 ----------
def ball(el, f):
    x, y = grid(160, 112); X, Y = x * 160 - 112, y * 112 - 56; t = f / 6; r = np.hypot(X, Y)
    if el == 'star':
        rs = np.random.RandomState(90 + f); im = paint((1 - r / 26) * 1.25, el); tail = paint((1 - np.abs(Y) / (17 * np.clip((X + 108) / 108, 0, 1) + .1)) * smooth(-108, 0, X) * .9 * (X < 4) - .02, el); im = over(tail, im)
        L = [(zig(rs, 224 + math.cos(b) * 24, 112 + math.sin(b) * 24, 224 + math.cos(b) * q * 2, 112 + math.sin(b) * q * 2, .3, 3), 3) for b, q in [(rs.rand() * 6.283, rs.uniform(30, 44)) for _ in range(5)]] + [(zig(rs, 212, 112, 20, 112 + rs.uniform(-40, 40), .14, 4), 3.4)]
        return fadeEdge(halo(over(im, bolts(160, 112, L)), el, 8 * SS, .7, '#6a5cff'), 3)
    u = np.clip(-X / 104, 0, 1); n = fbm(X / 26 + t * 4 + 4, Y / 22 + 20, t * 2, 4 if False else 64, 64, 2, 3, 2)
    n = fbm(x * 5 + t * 5, Y / 22 + 20, t * 2, 5, 64, 2, 3, 2)
    if el == 'water':
        w = np.where(X > 0, np.sqrt(np.clip(1 - (X / 34) ** 2, 0, 1)) * 33, 33 * (1 - u) ** .8) + 2.5 * np.sin(x * 2 * np.pi * 3 + t * 2 * np.pi) * u; c = 1 - np.abs(Y) / np.maximum(w, .01); c = np.where(X > 34, -1, c)
        d = np.where(c > 0, .07 + .60 * np.clip(c, 0, 1) ** .6, c); ln = 1 - np.abs(n) * 3.4; d += smooth(.5, .95, ln) * .40 * (c > .1) * (.3 + u); hl = 1 - np.hypot((X - 8) / 13, (Y + 14) / 7); d = np.maximum(d, np.where(hl > 0, .95, -1)); d = np.maximum(d, np.where((c > 0) & (X > 14) & (Y > 0) & (c < .3), .72, -1))
        rs = np.random.RandomState(5); dots(d, [((1 - k) * 200, 112 + (rs.rand() - .5) * 110 * (1 - k * .3), (1.5 + 3.5 * rs.rand()) * SS) for k in [(rs.rand() + t) % 1 for _ in range(12)]], .95)
        return fadeEdge(halo(paint(d, el), el, 7 * SS, .36), 3)
    w = np.where(X > 0, np.sqrt(np.clip(1 - (X / 32) ** 2, 0, 1)) * 32, 34 * (1 - u) ** .75); c = 1 - np.abs(Y + n * 16 * u) / np.maximum(w, .01); c = np.where(X > 32, -1, c); d = c * .95 + n * (.16 + .62 * u) + .12 - u * .30; d = np.where(X > 32, np.minimum(d, -1), d)
    return fadeEdge(halo(paint(d, el), el, 8 * SS, .55), 3)

# ---------- 한 장짜리: 충격 고리 · 자국 둘 · 조각 넷 · 모이는 소용돌이 ----------
def ring(el):
    x, y = grid(256, 256); X, Y = (x - .5) * 2, (y - .5) * 2; r, a = np.hypot(X, Y), np.arctan2(Y, X); c, s = np.cos(a), np.sin(a)
    n = fbm(c * 3 + 9, s * 3 + 9, r * 3 + 3, 64, 64, 64, 4, 11); R = .74 + n * .10; d = np.where(r < R, 1 - (R - r) / (.20 + .12 * n), 1 - (r - R) / .11); d = d * .92 + n * .22
    if el == 'water':  # 번지는 물결: 얇은 고리 셋
        d = np.maximum.reduce([(1 - np.abs(r + n * .035 - R0) / w) * k for R0, w, k in ((.86, .055, .95), (.66, .035, .70), (.48, .022, .5))]); return fadeEdge(halo(paint(d, el), el, 5 * SS, .3), 2)
    if el == 'star':  # 바닥을 기는 전기: 끊긴 지그재그 고리
        rs = np.random.RandomState(77); L = []
        for i in range(7): b = i / 7 * 6.283; e = b + rs.uniform(.45, .75); q0, q1 = rs.uniform(200, 232), rs.uniform(200, 232); L.append((zig(rs, 256 + math.cos(b) * q0, 256 + math.sin(b) * q0, 256 + math.cos(e) * q1, 256 + math.sin(e) * q1, .16, 4), 2.6))
        return fadeEdge(halo(bolts(256, 256, L), el, 8 * SS, .6, '#6a5cff'), 2)
    return fadeEdge(halo(paint(d, el), el, 9 * SS, .5, '#6a5cff' if el == 'star' else None), 2)
def cracks(rs, n, R, cx, cy):
    L = []
    for i in range(n):
        b = i / n * 6.283 + rs.uniform(-.3, .3); r = R * rs.uniform(.6, 1); p = zig(rs, cx, cy, cx + math.cos(b) * r, cy + math.sin(b) * r, .2, 4); L.append((p, rs.uniform(1.6, 2.6)))
        j = len(p) // 2; b2 = b + rs.choice([-1, 1]) * rs.uniform(.5, .9); L.append((zig(rs, *p[j], p[j][0] + math.cos(b2) * r * .4, p[j][1] + math.sin(b2) * r * .4, .2, 3), 1.2))
    return L
def scar(el, hot):
    n = 192; x, y = grid(n, n); X, Y = (x - .5) * 2, (y - .5) * 2; r = np.hypot(X, Y); nn = fbm(X * 2.2 + 9, Y * 2.2 + 9, 0 * X + .5, 64, 64, 8, 4, 31); im = np.zeros((n * SS, n * SS, 4))
    if el == 'water':
        d = .66 - r + nn * .55  # 젖은 자국: 여러 갈래로 번진 물웅덩이(가장자리는 밝은 선, 위쪽에 하늘빛 반짝임)
        if not hot: rimw = smooth(.0, .03, d) * (1 - smooth(.05, .09, d)); gl = smooth(.62, .9, fbm(X * 1.6 + 30, Y * 4 + 9, 0 * X + .5, 64, 64, 8, 3, 6) + .35) * smooth(.12, .3, d); im[..., :3] = mix(mix(hexs('#071a2c'), hexs('#123c5e'), smooth(.0, .5, d)[..., None]), hexs('#9fdcff'), np.clip(rimw * .55 + gl * .7, 0, 1)[..., None]); im[..., 3] = smooth(0, .03, d) * 190; return fadeEdge(im, 2)
        rip = smooth(.80, 1, np.sin(r * 26 + nn * 5)) * smooth(0, .12, d) + smooth(.0, .03, d) * (1 - smooth(.04, .09, d)); im[..., :3] = hexs('#c8f2ff'); im[..., 3] = np.clip(rip, 0, 1) * 215; return fadeEdge(im, 2)
    aa = np.arctan2(Y, X); st = fbm(np.cos(aa) * 4.5 + 9, np.sin(aa) * 4.5 + 9, r * .8 + 3, 64, 64, 64, 3, 41); d = (.60 if el == 'flame' else .40) - r + nn * .16 + st * .62; L = cracks(np.random.RandomState(12), 9, 170, 192, 192); m = Image.new('L', (n * SS, n * SS)); dr = ImageDraw.Draw(m)
    for p, w in L:
        for i in range(len(p) - 1): dr.line([p[i], p[i + 1]], fill=255, width=max(1, int(w * SS * 1.5 * (1 - .7 * i / len(p)))))
    ck = np.asarray(m, float) / 255
    if not hot:
        im[..., :3] = mix(hexs('#120a0c'), hexs('#3a221c') if el == 'flame' else hexs('#241a3e'), smooth(.5, .0, d)[..., None]); im[..., 3] = np.maximum(smooth(0, .38, d) * 225, ck * 250); im[..., 3] = np.maximum(im[..., 3], (np.random.RandomState(4).rand(n * SS // 4, n * SS // 4).repeat(4, 0).repeat(4, 1) > .985) * smooth(-.35, -.05, d) * 200); return fadeEdge(im, 2)
    pool = smooth(.35, .9, 1 - np.abs(nn) * 2.6) * smooth(.15, .6, d) * (1 if el == 'flame' else .4); v = np.maximum(ck * (1.05 - r * .75), pool * (.85 - r * .5))
    im = paint(v * 1.0 - .02, el); return fadeEdge(halo(im, el, 5 * SS, .9, '#6a5cff' if el == 'star' else '#ff5a10'), 2)
def bit(el, i):
    x, y = grid(64, 64); X, Y = (x - .5) * 2, (y - .5) * 2; rs = np.random.RandomState(i + 3); b = .6 * i; c, s = math.cos(b), math.sin(b); U, V = X * c + Y * s, -X * s + Y * c
    if el == 'star': d = np.maximum(1 - (np.abs(U) * 1.1 + np.abs(V) * (4.5 + i)), 1 - (np.abs(V) * 1.1 + np.abs(U) * (4.5 + i))) * 1.3
    elif el == 'water': d = 1 - np.hypot(X, Y + np.where(Y < 0, Y * -.35, 0)) / (.44 + .08 * i); d = np.where(d > 0, .1 + d * .6, d); h = 1 - np.hypot((X + .13) / .15, (Y + .12) / .11); d = np.maximum(d, np.where(h > 0, .97, -1))
    else: d = (1 - np.hypot(U / .74, V / (.34 + .06 * i)) + fbm(X * 1.8 + i * 5 + 9, Y * 1.8 + 9, 0 * X + .5, 64, 64, 8, 3, i) * .5) * 1.05
    return fadeEdge(halo(paint(d, el), el, 4 * SS, .5), 2)
def swirl(el):  # 예비 동작: 바깥에서 가운데로 빨려 드는 팔
    x, y = grid(256, 256); X, Y = (x - .5) * 2, (y - .5) * 2; r, a = np.hypot(X, Y), np.arctan2(Y, X); n = fbm(np.cos(a) * 2 + 9, np.sin(a) * 2 + 9, r * 3, 64, 64, 64, 3, 8)
    arm = np.cos((a + np.log(r + .06) * 2.1 + n * .5) * 5); w = smooth(.96, .30, r); d = (arm - .30 - r * .35) * 1.1 * w - smooth(.80, .98, r) * .6; d = np.maximum(d, (1 - r / .20) * 1.3)
    return fadeEdge(halo(paint(d, el), el, 7 * SS, .45, '#6a5cff' if el == 'star' else None), 2)

def lamp(el):  # 바닥에 비치는 빛: 가운데 밝고 바깥은 옅은 세 겹
    x, y = grid(128, 128); r = np.hypot(x - .5, y - .5) * 2; R = RAMP[el]; hot = hexs({'flame': '#ffd98a', 'water': '#c4f0ff', 'star': '#fff0b0'}[el]); far = hexs({'flame': '#ff6a1a', 'water': '#2b9bff', 'star': '#8a78ff'}[el]); im = np.zeros(r.shape + (4,))
    im[..., :3] = mix(hot, far, smooth(.15, .62, r)[..., None]); im[..., 3] = (.40 * (1 - smooth(.04, .42, r)) + .22 * (1 - smooth(.34, .70, r)) + .12 * (1 - smooth(.62, 1.0, r))) * 255; return im

def bake(el):
    A = np.zeros((H, W, 4), np.uint8)
    def put(x, y, im): im = down(im); A[y:y + im.shape[0], x:x + im.shape[1]] = im
    for f in range(8): put(f % 2 * 512, f // 2 * 144, stream(el, f)); put(f % 4 * 256, 576 + f // 4 * 256, burst(el, f))
    for f in range(6): put(f * 170, 1088, pillar(el, f)); put(f * 160, 1408, ball(el, f))
    put(0, 1520, ring(el)); put(256, 1520, scar(el, False)); put(448, 1520, scar(el, True)); put(768, 1520, swirl(el)); put(640, 1648, lamp(el))
    for i in range(4): put(640 + i % 2 * 64, 1520 + i // 2 * 64, bit(el, i))
    return Image.fromarray(A)

if __name__ == '__main__':
    args = sys.argv[1:]; sheet = args[args.index('--sheet') + 1] if '--sheet' in args else None
    els = [a for a in args if a in RAMP] or list(RAMP); ims = []
    for el in els:
        im = bake(el); p = os.path.join(OUT, f'vfx-{el}.webp'); im.save(p, quality=78, alpha_quality=88, method=6); print(el, os.path.getsize(p) // 1024, 'KB'); ims.append(Image.open(p).convert('RGBA'))
    if sheet:
        S = Image.new('RGB', (W * len(ims), H), (38, 40, 62))
        for i, im in enumerate(ims): S.paste(im, (i * W, 0), im)
        S.save(sheet)
