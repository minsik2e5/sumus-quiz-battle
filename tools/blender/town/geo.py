"""모양 도구: 네모·세모를 모으는 상자(G)와 기본 모양(상자·통·공·나무·차). 좌표 = 게임 세계(x 동쪽, y 위, z 남쪽). 색은 sRGB '#rrggbb' 로 받고 안에서는 선형"""
import math, random, json, glob, os
import numpy as np
def lin(h):
    if not isinstance(h, str): return tuple(h)
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; return tuple((lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
def mix(a, b, t): a, b = lin(a), lin(b); return tuple(x + (y - x) * t for x, y in zip(a, b))
def mul(a, k): return tuple(q * k for q in lin(a))
def lum(c): r, g, b = lin(c); return .2126 * r + .7152 * g + .0722 * b
UV0 = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float); AX = ([1, 2], [0, 2], [0, 1])
def _cross(a, b): return np.stack([a[..., 1] * b[..., 2] - a[..., 2] * b[..., 1], a[..., 2] * b[..., 0] - a[..., 0] * b[..., 2], a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]], -1)
class G:
    def __init__(s, cells): s.P = []; s.N = []; s.U = []; s.C = []; s.T = []; s.E = []; s.cells = cells; s.solid = []; s.glass = []; s.light = []; s.far = False
    # 네모 하나: 앞에서 봐서 왼쪽아래→오른쪽아래→오른쪽위→왼쪽위. em>0 = 스스로 빛남
    def face(s, p, cell='flat', uv=None, tint=(1, 1, 1), em=0, n=None):
        p = np.asarray(p, float); 
        if n is None:
            m = _cross(p[1] - p[0], p[-1] - p[0]); l = math.sqrt(m @ m)
            if l < 1e-9: m = _cross(p[2] - p[1], p[-1] - p[1]); l = math.sqrt(m @ m)
            if l < 1e-9: return
            n = np.repeat((m / l)[None], len(p), 0)
        s.P.append(p); s.N.append(np.asarray(n, float)); s.C.append(cell); s.T.append(lin(tint)); s.E.append(em); s.U.append(np.asarray(uv, float) if uv is not None else UV0[:len(p)])
    def mesh(s, V, F, tint, em=0, smooth=True, cell='flat', scale=0, M=None, tints=None):   # V 점들, F 면(점 번호). scale>0 이면 무늬를 그 크기로 입힘
        V = np.asarray(V, float); V = V if M is None else V @ M[:3, :3].T + M[:3, 3]; nF = len(F); L = np.array([len(f) for f in F]); I0, I1, I2, IL = [np.array([f[k] for f in F]) for k in (0, 1, 2, -1)]
        FN = _cross(V[I1] - V[I0], V[IL] - V[I0]); z = (FN ** 2).sum(1) <= 1e-24; FN[z] = _cross(V[I2[z]] - V[I1[z]], V[IL[z]] - V[I1[z]]); fl = np.fromiter((i for f in F for i in f), int, int(L.sum())); VN = np.zeros_like(V); np.add.at(VN, fl, np.repeat(FN, L, 0)); VN /= np.maximum(1e-12, np.sqrt((VN ** 2).sum(1)))[:, None]; ln = np.sqrt((FN ** 2).sum(1)); D = np.abs(FN).argmax(1); tl = lin(tint); at = 0
        for k, f in enumerate(F):
            f = fl[at:at + L[k]]; at += L[k]
            if ln[k] < 1e-12: continue
            P = V[f]; uv = UV0[:len(f)]
            if scale: q = P[:, AX[D[k]]] / scale; lo = np.floor(q.min(0)); hi = q.max(0); lo = np.where(hi - lo > 1, hi - 1, lo); uv = np.minimum(np.maximum(q - lo, 0), 1)
            s.P.append(P); s.N.append(VN[f] if smooth else np.repeat(FN[k:k + 1] / ln[k], len(f), 0)); s.C.append(cell); s.T.append(tl if tints is None else lin(tints[k])); s.E.append(em); s.U.append(uv)
    def box(s, c, sz, ry=0, tint='#ffffff', em=0, cells=None, skip='b', tints=None, M=None):   # c = 바닥 가운데. cells = {'f':('이름',밝기), 'k','l','r','t'}. skip = 안 그릴 면
        w, h, d = sz; K, S = math.cos(ry), math.sin(ry); f = lambda x, y, z: (c[0] + x * K + z * S, c[1] + y, c[2] - x * S + z * K); a, b = w / 2, d / 2
        fs = {'f': [(-a, 0, b), (a, 0, b), (a, h, b), (-a, h, b)], 'k': [(a, 0, -b), (-a, 0, -b), (-a, h, -b), (a, h, -b)], 'r': [(a, 0, b), (a, 0, -b), (a, h, -b), (a, h, b)], 'l': [(-a, 0, -b), (-a, 0, b), (-a, h, b), (-a, h, -b)], 't': [(-a, h, b), (a, h, b), (a, h, -b), (-a, h, -b)], 'b': [(-a, 0, -b), (a, 0, -b), (a, 0, b), (-a, 0, b)]}
        for k, q in fs.items():
            if k in skip: continue
            ce = (cells or {}).get(k); s.face([f(*v) for v in q], ce[0] if ce else 'flat', None, (1, 1, 1) if ce and len(ce) < 3 else ce[2] if ce else (tints or {}).get(k, tint), ce[1] if ce else em)
    def tube(s, a, b, r0, r1=None, n=8, tint='#888888', em=0, cap=True, cell='flat', scale=0):   # 두 점을 잇는 통
        a, b = np.asarray(a, float), np.asarray(b, float); r1 = r0 if r1 is None else r1; d = b - a; L = np.linalg.norm(d); d /= L; u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u); V = []; F = []
        for i in range(n): t = i / n * 2 * math.pi; q = u * math.cos(t) + v * math.sin(t); V += [a + q * r0, b + q * r1]
        for i in range(n): j = (i + 1) % n; F.append([i * 2, j * 2, j * 2 + 1, i * 2 + 1])
        s.mesh(V, F, tint, em, cell=cell, scale=scale)
        if cap and r1 > .001:
            for i in range(n): j = (i + 1) % n; s.face([b, V[i * 2 + 1], V[j * 2 + 1]], tint=tint, em=em)
    def lathe(s, c, prof, n=12, tint='#ffffff', em=0, cell='flat', scale=0):   # prof = [(반지름, 높이)…]
        V = [(c[0] + r * math.cos(i / n * 2 * math.pi), c[1] + y, c[2] - r * math.sin(i / n * 2 * math.pi)) for r, y in prof for i in range(n)]; F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(prof) - 1) for i in range(n)]; s.mesh(V, F, tint, em, cell=cell, scale=scale)
    def ball(s, c, r, tint, em=0, n=10, m=7, cell='flat', scale=0, bump=0, seed=0):
        r = (r, r, r) if not hasattr(r, '__len__') else r; R = random.Random(seed); V = [(0, 1, 0)]; 
        for j in range(1, m): a = j / m * math.pi; V += [(math.sin(a) * math.cos(i / n * 2 * math.pi + j * .3), math.cos(a), -math.sin(a) * math.sin(i / n * 2 * math.pi + j * .3)) for i in range(n)]
        V.append((0, -1, 0)); V = [tuple(q * (1 + (R.random() - .5) * bump) for q in v) if bump else v for v in V]; F = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)] + [[1 + j * n + i, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n] for j in range(m - 2) for i in range(n)] + [[len(V) - 1, 1 + (m - 2) * n + (i + 1) % n, 1 + (m - 2) * n + i] for i in range(n)]
        s.mesh([(c[0] + v[0] * r[0], c[1] + v[1] * r[1], c[2] + v[2] * r[2]) for v in V], F, tint, em, cell=cell, scale=scale)
    # ── 나무 ──
    def tree(s, x, z, k=1, kind='leaf', seed=0, tint='#ffffff'):
        R = random.Random(seed); bark = '#6a4c40'; h = 1.25 * k; s.tube((x, -.02, z), (x + .03 * k, h, z), .105 * k, .07 * k, 7, bark, cap=False); 
        for i in range(4): a = i * 1.7 + R.random(); s.tube((x + .02, h * .82, z), (x + math.cos(a) * .42 * k, h + .5 * k, z + math.sin(a) * .42 * k), .045 * k, .02 * k, 5, bark, cap=False)
        B = [(0, 1.95, 0, .66), (.46, 1.72, .12, .46), (-.42, 1.76, -.2, .48), (.05, 1.7, .46, .44), (-.1, 1.8, -.48, .42), (.1, 2.42, .05, .46)]; n = 9 if not s.far else 7; ce = {'leaf': 't_leaf', 'fall': 't_fall'}[kind]; ry = R.random() * 6.28
        for i, (a, b, c, r) in enumerate(B):
            q = (x + (a * math.cos(ry) - c * math.sin(ry)) * k, b * k, z + (a * math.sin(ry) + c * math.cos(ry)) * k); t = mul(tint, R.uniform(.9, 1.15)); s.ball(q, (r * k * 1.05, r * k * .92, r * k * 1.05), t, 0, n, 6, ce, 1.0, .22, seed * 7 + i)
            for _ in range(0 if s.far else 15):   # 삐져나온 잎
                u = np.array([R.gauss(0, 1), R.gauss(0, 1) * .9, R.gauss(0, 1)]); u /= np.linalg.norm(u); p = np.array(q) + u * r * k * .98; v = np.cross(u, (R.random() - .5, R.random(), R.random() - .5)); v /= np.linalg.norm(v); g = .085 * k * R.uniform(.8, 1.4); o = u * .5 + v * .8; w = np.cross(o, u); uv = (R.random() * .8, R.random() * .8); m = [p - w * g * .55, p + o * g * .9, p + w * g * .55, p - o * g * .5]; nn = np.repeat([u], 4, 0); us = [(uv[0], uv[1]), (uv[0] + .1, uv[1]), (uv[0] + .1, uv[1] + .1), (uv[0], uv[1] + .1)]; s.face(m, ce, us, t, 0, nn); s.face(m[::-1], ce, us, t, 0, nn)
    def pine(s, x, z, k=1, seed=0, y=0):
        R = random.Random(seed); s.tube((x, y - .05, z), (x, y + .9 * k, z), .09 * k, .06 * k, 6, '#5e463c', cap=False); n = 18; L = 5
        for j in range(L):
            r = (.86 - j * .155) * k; y0 = y + (.55 + j * .42) * k; t = y0 + .72 * k; V = [(x, t, z)]; ph = R.random() * 6
            for i in range(n): a = i / n * 2 * math.pi + ph; q = r * (1 if i % 2 else .72) * R.uniform(.92, 1.08); V.append((x + math.cos(a) * q, y0 - (.05 if i % 2 else -.05) * k, z - math.sin(a) * q))
            s.mesh(V, [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], mul('#ffffff', .9 + j * .06), cell='t_pine', scale=1.0); s.mesh([(x, y0 + .2 * k, z)] + V[1:], [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)], (.25, .25, .28), cell='t_pine', scale=1.0)
    def bush(s, x, z, r=.3, h=.35, seed=0, tint='#ffffff'): s.ball((x, h * .55, z), (r, h * .62, r), tint, 0, 9, 6, 't_leaf', .9, .2, seed)
    # ── 자동차: 옆모습 단면을 이어 붙임 ──
    def car(s, x, z, ry, col, y=0, kind=0, on=False):
        T = {0: [(-1.02, .20, .40, .40, .36, .30), (-.99, .15, .50, .50, .43, .36), (-.80, .13, .545, .56, .455, .38), (-.62, .13, .555, .74, .46, .36), (-.36, .13, .56, .845, .46, .345), (0, .13, .56, .86, .46, .345), (.20, .13, .555, .83, .46, .345), (.52, .13, .54, .56, .455, .37), (.80, .14, .50, .50, .44, .36), (.97, .16, .42, .42, .40, .32), (1.02, .22, .34, .34, .34, .28)],
             1: [(-1.0, .20, .5, .5, .40, .34), (-.97, .15, .58, .60, .45, .38), (-.88, .13, .62, .96, .47, .37), (-.6, .13, .62, 1.03, .47, .37), (0, .13, .62, 1.04, .47, .37), (.36, .13, .61, .99, .47, .37), (.62, .13, .58, .62, .465, .38), (.86, .14, .53, .53, .44, .36), (.99, .16, .44, .44, .40, .32), (1.02, .22, .36, .36, .34, .28)]}[kind]
        K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, y + b, z - a * S + c * K); V = []; F = []; t = []; m = 12
        for X, lo, be, ro, wb, wr in T: V += [f(X, h, w) for h, w in [(lo, .0), (lo, wb * .93), (lo + .06, wb), ((lo + be) / 2, wb * 1.01), (be, wb * .985), (ro - .03, wr + .02), (ro, wr - .06), (ro, -wr + .06), (ro - .03, -wr - .02), (be, -wb * .985), ((lo + be) / 2, -wb * 1.01), (lo + .06, -wb)]]
        gl = '#20283c'
        for i in range(len(T) - 1):
            cab = T[i][3] - T[i][2] > .05 or T[i + 1][3] - T[i + 1][2] > .05; slope = abs(T[i][3] - T[i + 1][3]) > .1
            for j in range(m):
                k = (j + 1) % m; F.append([i * m + j, (i + 1) * m + j, (i + 1) * m + k, i * m + k]); t.append(gl if cab and (j in (4, 8) or (slope and j in (5, 6, 7))) else '#1c1c24' if j in (0, 11) else col)
        s.mesh(V, F, col, tints=t, smooth=True); 
        for e, sgn in ((0, 1), (len(T) - 1, -1)): c = f(T[e][0], (T[e][1] + T[e][2]) / 2, 0); [s.face([c, V[e * m + (j if sgn > 0 else (j + 1) % m)], V[e * m + ((j + 1) % m if sgn > 0 else j)]], tint=col) for j in range(m)]
        for a in (-.63, .63):
            for b in (-1, 1): p = f(a, .17, b * .36); q = f(a, .17, b * .475); s.tube(p, q, .17, .165, 12, '#17171d'); s.tube(q, f(a, .17, b * .483), .1, .09, 8, '#b9bdc6')
        for b in (-1, 1):
            s.box(f(1.0 if kind == 0 else 1.0, .36 if kind == 0 else .4, b * .27), (.06, .07, .13), ry, '#fff4d0', .95 if on else .55, skip=''); s.box(f(-1.0, .42 if kind == 0 else .52, b * .3), (.05, .07, .12), ry, '#e8303c', .8 if on else .4, skip=''); s.box(f(.42, .58 if kind == 0 else .64, b * .5), (.07, .06, .1), ry, col, skip='')
        s.box(f(1.03, .2, 0), (.03, .09, .34), ry, '#f0f2f4', skip=''); s.box(f(-1.03, .24, 0), (.03, .09, .34), ry, '#f0f2f4', skip='')
    def scooter(s, x, z, ry, col='#d8342c'):   # 배달 오토바이
        K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K)
        for a in (-.27, .3): s.tube(f(a, .11, -.035), f(a, .11, .035), .11, .11, 12, '#18181e')
        s.box(f(-.12, .16, 0), (.42, .1, .16), ry, col, skip=''); s.box(f(-.16, .26, 0), (.36, .05, .13), ry, '#1e1e24', skip=''); s.box(f(.17, .14, 0), (.04, .3, .16), ry, col, skip=''); s.tube(f(.3, .11, 0), f(.2, .48, 0), .02, .02, 6, '#c0c4cc'); s.tube(f(.2, .47, -.14), f(.2, .47, .14), .014, .014, 6, '#22222a'); s.box(f(.23, .4, 0), (.07, .08, .1), ry, '#fff4d0', .6, skip=''); s.box(f(-.32, .32, 0), (.24, .23, .25), ry, '#f2b430', skip=''); s.box(f(-.32, .5, 0), (.25, .03, .26), ry, '#d8342c', skip='')
def cells(path):
    from PIL import Image; C = {}
    for p in sorted(glob.glob(path + '/cells/*.json')):
        j = json.load(open(p)); im = Image.open(p[:-4] + 'png').convert('RGB'); a = np.asarray(im.resize((16, 16), Image.BOX), float) / 255; j['px'] = im.size; j['avg'] = tuple((a ** 2.2).mean((0, 1))); C[j['n']] = j
    C['flat'] = {'n': 'flat', 'w': 1, 'h': 1, 'px': (16, 16), 'avg': (1, 1, 1)}; return C
