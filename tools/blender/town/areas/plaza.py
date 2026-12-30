# plaza.py — 선부광장(둘레 큰길 안쪽 전부). 산책로·분수·출입구·화장실 자리는 공개 지도 그대로, 나머지는 「한국 동네 큰 공원」답게 설계
# 차례: ① 도구 ② 점토 나무 ③ 소품 ④ 큰 구조물 ⑤ 땅 ⑥ 배치. 자리는 지도 점(가운데 (900, 668)), 크기는 세계 단위(사람 키 1)
O = (900, 668); PC = wp(*O); LF, PN, GW, LW, MB = 't_plaza_leaf', 't_plaza_pine', 't_plaza_giwa', 't_plaza_lawn', 't_plaza_bush'   # MB = 핑크뮬리 솜털(나무는 geo.py 가 매끈한 점토로 바꾸지만 이것은 솜털 그대로)
def pol(a, r): t = math.radians(a); return wp(O[0] + math.sin(t) * r, O[1] - math.cos(t) * r)   # 북쪽에서 시계 방향 a도, 가운데에서 r(지도 점)
def tn(c, cell=LF, k=1.): return tuple(k * v / max(.05, m) for v, m in zip(lin(c), C[cell]['avg']))   # 흰빛 무늬에 이 색을 입힘
def fr(x, z, ry, y=0): K, S = math.cos(ry), math.sin(ry); return lambda a, b, c: (x + a * K + c * S, y + b, z - a * S + c * K)   # a 오른쪽 · b 위 · c 앞
face_to = lambda p, q: math.atan2(q[0] - p[0], q[1] - p[1])   # p 에서 q 를 바라보는 ry
def glow(p, sz, col, e, n=None): g.light.append((tuple(p), sz if hasattr(sz, '__len__') else (sz, sz), n, col, e))
WOOD, WOOD2, STONE, IRON, LAMPC = '#c98a52', '#8f5a38', '#cdc3d4', '#4b4760', '#ffe9b4'

# ── ① 모양 도구 ──
_ico = {}
def ico(n):   # 둥근 점 구름(정이십면체의 한 변을 k 로 나눔): 0 → 세모 20 · 1 → 80 · 1.5 → 180 · 2 → 320 · 2.5 → 500
    if n in _ico: return _ico[n]
    k = {0: 1, 1: 2, 1.5: 3, 2: 4, 2.5: 5, 3: 6}[n]; t = (1 + 5 ** .5) / 2; B0 = [np.array(v, float) for v in [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]; V, F, M = [], [], {}
    def at(p):
        p = p / np.linalg.norm(p); q = tuple(np.round(p, 5)); M.setdefault(q, len(V)) == len(V) and V.append(p); return M[q]
    for a, b, c in [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]:
        g3 = [[at(B0[a] + (B0[b] - B0[a]) * i / k + (B0[c] - B0[a]) * j / k) for j in range(k - i + 1)] for i in range(k + 1)]
        for i in range(k):
            for j in range(k - i): F.append([g3[i][j], g3[i + 1][j], g3[i][j + 1]]); j < k - i - 1 and F.append([g3[i + 1][j], g3[i + 1][j + 1], g3[i][j + 1]])
    _ico[n] = (np.array(V), F); return _ico[n]
def blob(c, L, tint, n=1, cell=LF, sc=1.2, sy=1., em=0, k=8., ry=0, tints=None, fat=0):   # 공 여러 개(L = [(x, y, z, 반지름)…])를 한 겉껍질로 이은 말랑한 덩어리. 겹친 속이 없어 세모를 아낌. fat = 높이가 너비의 이만큼은 되게(.5 보다 납작하면 엔진이 나무로 못 알아봐 멀리서도 촘촘하게 다 그림)
    V, F = ico(n); K, S = math.cos(ry), math.sin(ry); V = np.stack([V[:, 0] * K + V[:, 2] * S, V[:, 1], -V[:, 0] * S + V[:, 2] * K], 1); L = np.asarray(L, float); d = V @ L[:, :3].T; D = d * d - (L[:, :3] ** 2).sum(1) + L[:, 3] ** 2; t = np.where(D > 0, d + np.sqrt(np.maximum(D, 0)), -9.); m = t.max(1, keepdims=True); r = m[:, 0] + np.log(np.exp(k * (t - m)).sum(1)) / k * .8
    if fat: r = r.mean() + (r - r.mean()) * .88; e = np.ptp(V * r[:, None], axis=0); s0, sy = sy, max(sy, fat * max(e[0], e[2]) / e[1]); c = (c[0], c[1] + (s0 - sy) * (V[:, 1] * r).min(), c[2])   # 아래 끝은 그대로 두고 위로만 도톰하게(사람·카메라 머리 위를 안 가림)
    g.mesh(V * r[:, None] * [1, sy, 1] + np.asarray(c, float), F, tint, em, cell=cell, scale=sc if cell != 'flat' else 0, tints=tints)
def lumps(R, rx, ry, n, r0, r1, up=.1): return [(0, 0, 0, min(rx, ry) * .82)] + [(math.cos(a) * rx * .62, R.uniform(-.25, .45) * ry + up * ry, math.sin(a) * rx * .62, R.uniform(r0, r1)) for a in [i / n * 6.283 + R.uniform(-.3, .3) for i in range(n)]] + [(R.uniform(-.2, .2) * rx, ry * .55, R.uniform(-.2, .2) * rx, r1)]
def pipe(P, rad, n=6, tint='#888888', em=0, cell='flat', scale=0, cap=True):   # 구부러진 관
    P = np.asarray(P, float); m = len(P); rad = [rad] * m if not hasattr(rad, '__len__') else rad; T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], (0, 0, 1) if abs(T[0][2]) < .9 else (1, 0, 0)); V = []
    for i in range(m):
        u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); v = np.cross(T[i], u)
        V += [P[i] + (u * math.cos(k / n * 6.28319) + v * math.sin(k / n * 6.28319)) * rad[i] for k in range(n)]
    F = [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for i in range(m - 1) for k in range(n)]
    if cap: F += [[(m - 1) * n + k for k in range(n)], [k for k in range(n - 1, -1, -1)]]
    g.mesh(V, F, tint, em, cell=cell, scale=scale)
def turn(c, prof, n=8, tint='#ffffff', ph=0., smooth=True, em=0, cell='flat', scale=0, sq=(1, 1)):   # 돌려 깎기(각진 것도). prof = [(반지름, 높이)…] 아래에서 위로
    V = [(c[0] + r * math.cos(i / n * 6.28319 + ph) * sq[0], c[1] + y, c[2] - r * math.sin(i / n * 6.28319 + ph) * sq[1]) for r, y in prof for i in range(n)]; g.mesh(V, [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(prof) - 1) for i in range(n)], tint, em, smooth, cell, scale)
def sheet(V, tint, cell='flat', em=0, flip=False, smooth=True, scale=0):   # 점 격자 (m, n, 3) 를 한 장으로. 네모 하나에 무늬 한 벌
    V = np.asarray(V, float); m, n = V.shape[:2]; F = [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(m - 1) for j in range(n - 1)]; g.mesh(V.reshape(-1, 3), [f[::-1] for f in F] if flip else F, tint, em, smooth, cell, scale)
def octa(c, r, tint, em=0, sy=1.):   # 싼 구슬(세모 20). 여덟이면 가까이서 마름모로 보임
    x, y, z = c; k = (1 + 5 ** .5) / 2; q = r / math.hypot(1, k); V = [(-1, k, 0), (1, k, 0), (-1, -k, 0), (1, -k, 0), (0, -1, k), (0, 1, k), (0, -1, -k), (0, 1, -k), (k, 0, -1), (k, 0, 1), (-k, 0, -1), (-k, 0, 1)]
    g.mesh([(x + a * q, y + b * q * sy, z + d * q) for a, b, d in V], [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)], tint, em)
def arcw(c, r0, r1, a0, a1, y0, y1, tint, side=None, step=.42, block=True, skip='', em=0):   # 둥근 턱·벤치: 가운데 c, 반지름 r0~r1, 각도는 라디안(x 에서 z 쪽으로)
    n = max(3, round(abs(a1 - a0) * r1 / step)); q = lambda r, i, y: (c[0] + math.cos(a0 + (a1 - a0) * i / n) * r, y, c[1] + math.sin(a0 + (a1 - a0) * i / n) * r); full = abs(a1 - a0) > 6.28; side = side or mul(tint, .8)
    sheet([[q(r0, i, y1) for i in range(n + 1)], [q(r1, i, y1) for i in range(n + 1)]], tint, flip=False, em=em); 'o' in skip or sheet([[q(r1, i, y1) for i in range(n + 1)], [q(r1, i, y0) for i in range(n + 1)]], side, em=em * .6); 'i' in skip or sheet([[q(r0, i, y0) for i in range(n + 1)], [q(r0, i, y1) for i in range(n + 1)]], side)
    if not full: g.face([q(r1, 0, y0), q(r0, 0, y0), q(r0, 0, y1), q(r1, 0, y1)][::-1], tint=side); g.face([q(r0, n, y0), q(r1, n, y0), q(r1, n, y1), q(r0, n, y1)][::-1], tint=side)
    if block: m = (r0 + r1) / 2; solid('path', [(c[0] + math.cos(a0 + (a1 - a0) * i / n) * m, c[1] + math.sin(a0 + (a1 - a0) * i / n) * m) for i in range(n + 1)], (r1 - r0) / 2)
def slab(P, y0, y1, tint, side=None, cell=None):   # 다각형을 위로 뽑기(무대 바닥 등)
    for p in getattr(P, 'geoms', [P]):
        c = np.array(p.exterior.coords[:-1]); T = earcut.triangulate_float64(c, np.array([len(c)], np.uint32)).reshape(-1, 3); ccw = p.exterior.is_ccw
        for t in T: q = [(c[k][0], y1, c[k][1]) for k in t]; g.face(q if np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0]))[1] > 0 else q[::-1], tint=tint)
        for a, b in zip(c, np.roll(c, -1, 0)): q = [(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])]; g.face(q[::-1] if ccw else q, tint=side or mul(tint, .75))
disc = lambda c, r, s=16: Point(c).buffer(r, s); ring = lambda c, r0, r1, s=16: disc(c, r1, s).difference(disc(c, r0, s))
def wedge(c, r0, r1, a0, a1): n = max(3, round((a1 - a0) / .12)); return Polygon([(c[0] + math.cos(a0 + (a1 - a0) * i / n) * r1, c[1] + math.sin(a0 + (a1 - a0) * i / n) * r1) for i in range(n + 1)] + [(c[0] + math.cos(a0 + (a1 - a0) * i / n) * r0, c[1] + math.sin(a0 + (a1 - a0) * i / n) * r0) for i in range(n, -1, -1)])
def hedge(l, w=.62, h=.62, tint=None, seed=0, step=.55, dots=None):   # 둥글둥글한 생울타리(막힘). dots = 꽃 색
    R = random.Random(seed * 7 + 1); tint = tint or tn('#4f8f5c'); PR = [(-.5, 0), (-.56, .38), (-.50, .74), (-.29, .97), (0, 1.03), (.29, .97), (.50, .74), (.56, .38), (.5, 0)]
    for s in getattr(l, 'geoms', [l]):
        if s.geom_type != 'LineString' or s.length < .35: continue
        s = s.simplify(.03); n = max(2, round(s.length / step)); Q = [np.array(s.interpolate(i / n, True).coords[0]) for i in range(n + 1)]; V = []; T = np.gradient(np.array(Q), axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
        ends = [(Q[0] - T[0] * .20, .50, T[0]), (Q[0] - T[0] * .13, .84, T[0])] + [(q, 1., t) for q, t in zip(Q, T)] + [(Q[-1] + T[-1] * .13, .84, T[-1]), (Q[-1] + T[-1] * .20, .50, T[-1])]
        for i, (q, k, t) in enumerate(ends):
            hh = h * (1 + R.uniform(-.09, .11)) * (.74 if k < .6 else .93 if k < 1 else 1)
            for a, b in PR: j = 1 + R.uniform(-.065, .065); V.append((q[0] - t[1] * a * w * k * j, b * hh * (1 + (j - 1) * .5), q[1] + t[0] * a * w * k * j))
        m = len(PR); F = [[i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j] for i in range(len(ends) - 1) for j in range(m - 1)]; e = (len(ends) - 1) * m; F += [list(range(m - 1, -1, -1)), list(range(e, e + m))]
        g.mesh(V, F, tint, cell=LF, scale=1.2); solid('path', [tuple(c) for c in s.coords], w / 2)
        if dots:
            for i in range(int(s.length * 2.2)): p = s.interpolate(R.random(), True); a = R.uniform(-.42, .42); octa((p.x + R.uniform(-.1, .1), h * (1.02 - abs(a) * .5), p.y + a * w), R.uniform(.045, .07), R.choice(dots), .12, .8)

# ── ② 점토 나무: 줄기 관 + 둥근 덩어리. 한 그루 세모 500~900(카메라 가까이서 각이 안 보이게. 멀리서는 엔진이 낮은 덩어리로 바꿈) ──
TEAL, GREEN, OLIVE, GOLD, ORG, RED, PINK = '#3f8f74', '#5a9d58', '#8a9a4a', '#efa83e', '#e8783a', '#d2453c', '#ee9ab6'
def took(x, z, r=.16): solid('c', x, z, r); USED.append((x, z))
def pine_tall(x, z, k=1., seed=0, y=0, block=True):   # 키 큰 소나무: 붉은 줄기가 굽어 오르고 위쪽에만 납작한 솔구름
    R = random.Random(seed); a = R.random() * 6.28; b = R.uniform(.18, .42) * k; h = R.uniform(3.5, 4.2) * k; dx, dz = math.cos(a), math.sin(a); f = lambda t: (x + dx * b * math.sin(t * 2.6) , y + h * t, z + dz * b * math.sin(t * 2.6)); pipe([(x, y - .05, z)] + [f(t) for t in (.12, .4, .7, 1.)], [.17 * k, .13 * k, .11 * k, .09 * k, .06 * k], 9, '#9a5a44', cap=False); tp = f(1.); c0 = R.choice(['#3f8a70', '#468f68', '#4f9a6c'])
    for i in range(3 + (seed % 2)):
        t = i * 2.2 + R.random(); r = R.uniform(.62, .78) * k; o = R.uniform(.55, .8) * k; yy = y + h * (.74 + i * .08); c = (tp[0] + math.cos(t) * o, yy, tp[2] + math.sin(t) * o); q = f(.66 + i * .08); pipe([q, (c[0], c[1] - .08 * k, c[2])], [.055 * k, .03 * k], 6, '#8a4f3e', cap=False); blob(c, lumps(R, r, r * .8, 5, r * .42, r * .55, 0), tn(c0, PN, R.uniform(.92, 1.12)), 1.5, PN, 1., .56, ry=t, fat=.515)
    r = .86 * k; blob((tp[0], tp[1] + .22 * k, tp[2]), lumps(R, r, r * .8, 5, r * .42, r * .55), tn(c0, PN, 1.12), 1.5, PN, 1., .62, ry=a, fat=.515); block and took(x, z, .19 * k)
def pine_dome(x, z, k=1., seed=0, y=0):   # 둥글게 다듬은 소나무(반송)
    R = random.Random(seed); [pipe([(x + math.cos(a) * .08, y - .03, z + math.sin(a) * .08), (x + math.cos(a) * .3 * k, y + .55 * k, z + math.sin(a) * .3 * k)], [.07 * k, .05 * k], 5, '#9a5a44', cap=False) for a in [i * 2.1 + R.random() for i in range(3)]]; blob((x, y + .82 * k, z), [(0, 0, 0, .55 * k)] + [(math.cos(a) * .42 * k, R.uniform(-.05, .12) * k, math.sin(a) * .42 * k, R.uniform(.34, .44) * k) for a in [i * 1.05 for i in range(6)]] + [(0, .3 * k, 0, .42 * k)], tn(R.choice(['#478f62', '#3f8a70', '#5a9a58']), PN), 2.5 if k > .9 else 2, PN, 1., .8); took(x, z, .62 * k)
def meta(x, z, k=1., seed=0, y=0):   # 메타세쿼이아: 뾰족한 층층 나무, 꼭대기에 붉은 잎이 남음
    R = random.Random(seed); H2 = R.uniform(6.9, 7.8) * k; n = 11; turn((x, y - .04, z), [(.24 * k, 0), (.15 * k, .3 * k), (.11 * k, 3.0 * k)], 9, '#7d5140'); J = 6; V = []; F = []; tt = []; y0 = y + 2.4 * k; hh = H2 - 2.4 * k
    for j in range(J):
        u = j / J; r = (1.02 - .86 * u) * k * R.uniform(.94, 1.06); yb = y0 + hh * u; ph = R.random() * 3; s = len(V)
        for q, yy, w in ((r * .55, yb - .02 * k, 0), (r * .95, yb - .03 * k, .8), (r, yb + .09 * k, .8), (r * .44, yb + hh / J * 1.12, .3)): V += [(x + math.cos(i / n * 6.283 + ph) * q * (1 + w * R.uniform(-.14, .14)), yy + w * R.uniform(-.07, .07) * k, z - math.sin(i / n * 6.283 + ph) * q * (1 + w * R.uniform(-.14, .14))) for i in range(n)]
        F += [[s + l * n + i, s + l * n + (i + 1) % n, s + (l + 1) * n + (i + 1) % n, s + (l + 1) * n + i] for l in (0, 1, 2) for i in range(n)]; c = mix(mix('#a06a3c', '#c8743a', R.random()), '#e0503a', max(0, u - .25) * 1.3); tt += [tn(c, LF, 1.05)] * (3 * n)
    top_ = (x, y + H2 + .15 * k, z); s = len(V) - n; V.append(top_); F += [[s + i, s + (i + 1) % n, len(V) - 1] for i in range(n)]; tt += [tn('#e8583a')] * n; g.mesh(V, F, tn('#c86a3a'), cell=LF, scale=1.2, tints=tt); took(x, z, .24 * k)
def zelk(x, z, k=1., col=GOLD, seed=0, bulbs=False, block=True, up=.35):   # 느티나무: 셋으로 갈라진 줄기 + 크고 둥근 머리. bulbs 면 줄기에 전구를 감음
    R = random.Random(seed); b = '#7d5a4c'; h = 1.55 * k + up; pipe([(x, -.05, z), (x + .01, .14 * k, z), (x + .02, .5 * k, z), (x, h * .82, z), (x, h * 1.02, z)], [.31 * k, .21 * k, .165 * k, .155 * k, .10 * k], 8, b, cap=False); a0 = R.random() * 6
    for i in range(3): a = a0 + i * 2.1; pipe([(x + math.cos(a) * d * k, h * f0 + y0 * k, z + math.sin(a) * d * k) for d, f0, y0 in ((.02, .72, 0), (.10, 1., .02), (.34, 1., .52), (.78, 1., 1.2))], [.10 * k, .105 * k, .075 * k, .045 * k], 6, b, cap=False)
    L = [(0, 0, 0, 1.0 * k), (0, .55 * k, 0, .78 * k)] + [(math.cos(a) * .92 * k, R.uniform(-.22, .12) * k, math.sin(a) * .92 * k, R.uniform(.52, .72) * k) for a in [a0 + i * .8976 + R.uniform(-.2, .2) for i in range(7)]] + [(math.cos(a) * .55 * k, .55 * k, math.sin(a) * .55 * k, R.uniform(.45, .6) * k) for a in [a0 + .5 + i * 1.5708 for i in range(4)]]; blob((x, 3.55 * k + up, z), L, tn(col, LF, R.uniform(.95, 1.1)), 2, LF, 1.5, .84, k=11 / k)
    if bulbs:
        for i in range(26): t = i / 26; a = t * 26; r = (.25 - .10 * min(1, t * 3)) * k + .02; octa((x + math.cos(a) * r, .12 + t * h * 1.05, z + math.sin(a) * r), .035, '#ffdf9a', 1.5)
        glow((x, h * .6, z + .5), (.9, .9), '#ffc878', 3.2)
    block and took(x, z, .27 * k)
def maple(x, z, k=1., col=RED, seed=0, up=.42):   # 단풍나무: 층진 붉은 구름 셋. up = 머리를 카메라(높이 2.3) 위로 올림
    R = random.Random(seed); b = '#7a5044'; a0 = R.random() * 6; pipe([(x, -.04, z), (x + .06 * k, 1.1 * k + up * .5, z), (x, 2.1 * k + up, z + .05 * k)], [.16 * k, .11 * k, .08 * k], 8, b, cap=False)
    for i, (o, yy, r) in enumerate(((.62, 2.94, .84), (.55, 3.36, .76), (.12, 3.84, .80))): a = a0 + i * 2.6; c = (x + math.cos(a) * o * k, yy * k + up, z + math.sin(a) * o * k); i < 2 and pipe([(x, 1.9 * k + up, z), (c[0], c[1] - .1, c[2])], [.07 * k, .035 * k], 4, b, cap=False); blob(c, lumps(R, r * k, r * .8 * k, 6, r * .4 * k, r * .55 * k), tn(col, LF, (.9, 1., 1.14)[i]), 1.5, LF, 1.3, .62, fat=.515)
    took(x, z, .17 * k)
def bare(x, z, k=1., seed=0, bulbs=0):   # 잎 진 큰 나무. bulbs = 가지에 단 전구 수
    R = random.Random(seed); b = '#8d7a86'; h = 1.7 * k; T = []; pipe([(x, -.05, z), (x, .5 * k, z), (x + .04, h, z)], [.24 * k, .15 * k, .12 * k], 7, b, cap=False)
    for i in range(5):
        a = i * 1.257 + R.uniform(-.25, .25); l = R.uniform(1.2, 1.6) * k; e = R.uniform(.75, 1.05); s = np.array((x + .03, h * R.uniform(.78, .98), z)); d = np.array((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); m = s + d * l * .5 + (0, .06, 0); q = s + d * l + (0, .25 * k, 0); pipe([s, m, q], [.085 * k, .06 * k, .035 * k], 5, b, cap=False)
        for j in range(3): v = d + np.array((R.uniform(-.75, .75), R.uniform(0, .5), R.uniform(-.75, .75))); v /= np.linalg.norm(v); s2 = (m, q, q)[j]; t = s2 + v * R.uniform(.6, .95) * k; pipe([s2, t], [.034 * k, .012 * k], 3, b, cap=False); T += [(s2, t), (s, q)]
    for i in range(bulbs): s, t = T[i % len(T)]; p = s + (t - s) * R.random(); octa((p[0], p[1] - .06, p[2]), .036, '#ffe0a0', 1.5)
    bulbs and glow((x, h + .5, z), 1.6, '#ffc878', 2.4); took(x, z, .24 * k)
def fir(x, z, k=1., y=0, bulbs=True, block=True):   # 전구를 두른 큰 전나무
    R = random.Random(int(x * 9)); turn((x, y, z), [(.2 * k, 0), (.16 * k, .8 * k)], 7, '#7d5140'); n = 14; J = 6
    for j in range(J):
        u = j / J; r = (1.5 - 1.22 * u) * k; yb = y + (.55 + 4.4 * u) * k; ph = j * .3; P = [(r * .5, 0), (r, .06 * k), (r * .72, .42 * k), (r * .30, 1.12 * k)]; V = [(x + math.cos(i / n * 6.283 + ph) * q * (1 + (.09 if i % 2 else -.05) * (q == r)), yb + yy - (.07 * k if i % 2 and q == r else 0), z - math.sin(i / n * 6.283 + ph) * q * (1 + (.09 if i % 2 else -.05) * (q == r))) for q, yy in P for i in range(n)]; g.mesh(V, [[l * n + i, l * n + (i + 1) % n, (l + 1) * n + (i + 1) % n, (l + 1) * n + i] for l in range(3) for i in range(n)], tn(mix('#2f7f66', '#58a878', u), PN), cell=PN, scale=1.)
        if bulbs: [octa((x + math.cos(i / 9 * 6.283 + ph + j) * r * 1.02, yb + .05 * k + .05 * math.sin(i * 2), z - math.sin(i / 9 * 6.283 + ph + j) * r * 1.02), .062 * k, ('#ffd66a', '#ff8fa8', '#8fe0ff', '#fff2c8')[(i + j) % 4], 1.4) for i in range(max(4, 9 - j))]
    s = [(x + math.sin(i * math.pi / 5) * (.34 if i % 2 == 0 else .15) * k, y + 5.75 * k + math.cos(i * math.pi / 5) * (.34 if i % 2 == 0 else .15) * k, z) for i in range(10)]
    for o, fl in ((.07, 1), (-.07, 0)): [g.face(([(x, y + 5.75 * k, z + o * 1.6), s[(i + 1) % 10], s[i]] if fl else [(x, y + 5.75 * k, z + o * 1.6), s[i], s[(i + 1) % 10]]), tint='#ffd84a', em=1.4) for i in range(10)]
    block and took(x, z, 1.25 * k)
def bush(x, z, r=.42, col='#4a9270', seed=0, fl=None, h=.8, block=True):   # 울퉁불퉁 덤불(목표 그림의 덤불). fl = 꽃 색
    R = random.Random(seed); blob((x, r * h * .62, z), [(0, 0, 0, r * .72)] + [(math.cos(a) * r * .55, R.uniform(-.1, .28) * r, math.sin(a) * r * .55, r * R.uniform(.38, .55)) for a in [i * 1.257 + R.random() * .5 for i in range(5)]], tn(col, LF, R.uniform(.94, 1.1)), 1.5, LF, 1.1, h, ry=R.random() * 3)
    if fl:
        for i in range(4): a = R.random() * 6.28; e = R.uniform(.5, 1.2); flower((x + math.cos(a) * math.cos(e) * r * .95, r * h * .62 + math.sin(e) * r * h * .98, z + math.sin(a) * math.cos(e) * r * .95), R.choice(fl), .085, a, e)
    block and (solid('c', x, z, r * .86), USED.append((x, z)))
def flower(p, col, r=.09, a=0, e=1.2):   # 다섯 잎 꽃. a·e = 보는 쪽
    n = np.array((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); u = np.cross(n, (0, 1, .01)); u /= np.linalg.norm(u); v = np.cross(n, u); p = np.array(p) + n * .02; w = lambda t, q, o=0: p + (u * math.cos(t) + v * math.sin(t)) * q + n * o
    for i in range(5):
        t = i * 1.2566; q = [w(t, r * .15), w(t - .55, r * .8, .012), w(t, r * 1.15, .004), w(t + .55, r * .8, .012)]; q = q if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) > 0 else q[::-1]; g.face(q, tint=col, n=np.repeat([n], 4, 0), em=.06)
    q = [w(i * 1.5708 + .6, r * .3, .022) for i in range(4)]; q = q if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) > 0 else q[::-1]; g.face(q, tint='#ffd24a', n=np.repeat([n], 4, 0), em=.25)
def plume(p, d, l, r, cols, n=5, droop=.3, cell=PN):   # 솜털 꽃대 하나: p 에서 d 쪽으로 휘며 l 만큼. cols = 아래→끝 색 넷
    p, d = np.array(p, float), np.array(d, float); T = (0, .28, .55, .8, 1.); P = [p + d * l * t - np.array((0, droop * l * t * t, 0)) for t in T]; pipe_t(P, [r * q for q in (.18, .72, 1., .72, .06)], n, [tn(c, cell) if cell != 'flat' else c for c in cols], cell)
def pipe_t(P, rad, n, cols, cell):   # 마디마다 색이 다른 관
    P = np.asarray(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], (0, 0, 1) if abs(T[0][2]) < .9 else (1, 0, 0)); V = []
    for i in range(len(P)): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); v = np.cross(T[i], u); V += [P[i] + (u * math.cos(k / n * 6.28319) + v * math.sin(k / n * 6.28319)) * rad[i] for k in range(n)]
    g.mesh(V, [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for i in range(len(P) - 1) for k in range(n)], cols[0], cell=cell, scale=1., tints=[cols[i] for i in range(len(P) - 1) for k in range(n)])
def tuss(x, z, k, n, pal, seed=0, block=False, cell=PN, th=.085):   # 억새·뮬리 한 포기
    R = random.Random(seed)
    for i in range(n): a = i * 2.4 + R.uniform(-.3, .3); e = .15 + .55 * (i / n) ** .6; plume((x + math.cos(a) * .05, 0, z + math.sin(a) * .05), (math.cos(a) * e, 1., math.sin(a) * e), k * R.uniform(.72, 1.) * (1 - .15 * i / n), th * k ** .5 * R.uniform(.9, 1.2), R.choice(pal), cell=cell)
    USED.append((x, z)); block and solid('c', x, z, .3 * k)
MUH = [('#5a8a5c', '#c05a92', '#ee8fbc', '#fbc6dc'), ('#5a8a5c', '#b0508e', '#e27fb4', '#f6b4d4'), ('#648c58', '#cc6aa0', '#f4a2c8', '#ffd8e6')]; RUS = [('#6a5a3c', '#9a5a3c', '#c07a50', '#dca878'), ('#6a5a3c', '#8a4c3a', '#b0664a', '#d09470')]; REED = [('#7a8a4c', '#c8b070', '#eadcb0', '#fff6de'), ('#7a8a4c', '#b8a060', '#dccb9a', '#f6ead0')]
def mum(x, z, r, col, seed=0): turn((x, -.02, z), [(r * .8, 0), (r * 1.04, r * .45), (r * .86, r * .95), (r * .45, r * 1.25), (.001, r * 1.34)], 8, tn(col, LF, 1.05), seed, cell=LF, scale=.8)   # 국화 한 다발
def rock(x, z, r, seed=0, col='#9c90b6', h=.8, block=True): R = random.Random(seed); blob((x, r * h * .45, z), [(0, 0, 0, r * .8)] + [(R.uniform(-.5, .5) * r, R.uniform(-.1, .25) * r, R.uniform(-.5, .5) * r, r * R.uniform(.4, .65)) for _ in range(3)], mul(col, R.uniform(.92, 1.1)), 1.5 if r > .25 else 1, 'flat', sy=h); block and solid('c', x, z, r * .85)
def tuft(x, z, k=1., col='#3f8f78', seed=0, y=0):   # 풀 한 포기(세모 6)
    R = random.Random(seed); c = tn(col, LF); a0 = R.random() * 6
    for i in range(6): a = a0 + i * 1.047 + R.uniform(-.3, .3); d = (math.cos(a), math.sin(a)); l = R.uniform(.11, .2) * k; b = (x + d[0] * .02, z + d[1] * .02); w = .022 * k; g.face([(b[0] + d[1] * w, y, b[1] - d[0] * w), (b[0] - d[1] * w, y, b[1] + d[0] * w), (b[0] + d[0] * l * .6, y + l, b[1] + d[1] * l * .6)], LF, [(.2, .2), (.24, .2), (.22, .26)], c, 0, np.array([(d[0] * .3, .9, d[1] * .3)] * 3))
def leafy(x, z, r, n, seed=0, cols=(GOLD, ORG, RED, '#c98a3a')):   # 바닥에 흩어진 낙엽
    R = random.Random(seed)
    for _ in range(n): a = R.random() * 6.28; q = r * math.sqrt(R.random()); p = (x + math.cos(a) * q, z + math.sin(a) * q); t = R.random() * 6.28; s = R.uniform(.05, .085); not _rd.contains(Point(p)) and g.face([(p[0] + math.cos(t + b) * s * e, .012 + (.03 if b == 0 else 0), p[1] - math.sin(t + b) * s * e) for b, e in ((0, 1.2), (1.57, .7), (3.14, 1.2), (4.71, .7))], tint=R.choice(cols))
def pile(x, z, r, seed=0): R = random.Random(seed); blob((x, r * .10, z), [(0, 0, 0, r * .7)] + [(math.cos(i * 1.3) * r * .4, 0, math.sin(i * 1.3) * r * .4, r * R.uniform(.4, .55)) for i in range(5)], tn(R.choice([ORG, GOLD]), LF, 1.05), 1, LF, .9, .55); leafy(x, z, r * 1.9, 14, seed); solid('c', x, z, r * .8)   # 쓸어 모은 낙엽 더미
def mound(P, h, tint='#b9a552', kerb=True):   # 못 올라가는 마른 잔디 둔덕. 높이 함수를 돌려줌
    P = __import__('shapely.geometry.polygon', fromlist=['orient']).orient(P, 1.); c = np.array((P.centroid.x, P.centroid.y)); n = max(28, round(P.exterior.length / .42)); E = [np.array(P.exterior.interpolate(i / n, True).coords[0]) for i in range(n)]; T = [1, .93, .84, .72, .58, .42, .24]; pf = lambda t: h * (1 - t * t) ** 1.25; m = len(T); R = random.Random(int(h * 99))
    V = [(c[0] + (e[0] - c[0]) * t, pf(t) - (.02 if t == 1 else 0) + (R.uniform(-.015, .015) if t < 1 else 0), c[1] + (e[1] - c[1]) * t) for t in T for e in E] + [(c[0], h, c[1])]; F = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m - 1) for i in range(n)] + [[(m - 1) * n + i, m * n, (m - 1) * n + (i + 1) % n] for i in range(n)]
    A = np.array([V[k] for k in F[0]]); F = F if np.cross(A[1] - A[0], A[2] - A[0])[1] > 0 else [f[::-1] for f in F]; k = [mix('#8a9a4c', tint, min(1, .25 + (1 - T[min(j, m - 1)]) * 1.6)) for j in range(m)]; g.mesh(V, F, tint, cell=LW, scale=1., tints=[tn(k[j], LW) for j in range(m) for i in range(n)])
    if kerb: curb(P.buffer(.02))
    solid('poly', [tuple(v) for v in P.buffer(.12).exterior.coords]); return lambda x, z: (lambda d: pf(min(1, d)))(max((np.array((x, z)) - c) @ (e - c) / ((e - c) @ (e - c)) for e in E))
def curb(P, w=.2, h=.17, tint='#c9bfd2', step=.62):   # 둥근 돌 테두리(둔덕·화단)
    P = __import__('shapely.geometry.polygon', fromlist=['orient']).orient(P, 1.); l = P.exterior; n = max(8, round(l.length / step)); Q = [np.array(l.interpolate(i / n, True).coords[0]) for i in range(n)]; V = []
    for i, q in enumerate(Q): t = Q[(i + 1) % n] - Q[i - 1]; t /= np.linalg.norm(t); o = np.array((t[1], -t[0])); V += [(q[0] + o[0] * a * w, y * h, q[1] + o[1] * a * w) for a, y in ((.5, -.1), (.5, .66), (.2, 1.), (-.25, 1.), (-.5, .7))]
    F = [[i * 5 + j, i * 5 + j + 1, ((i + 1) % n) * 5 + j + 1, ((i + 1) % n) * 5 + j] for i in range(n) for j in range(4)]; A = np.array([V[k] for k in F[0]]); nn = np.cross(A[1] - A[0], A[2] - A[0]); o = np.array((V[0][0] - V[4][0], V[0][2] - V[4][2])); F = F if nn[0] * o[0] + nn[2] * o[1] > 0 else [f[::-1] for f in F]; g.mesh(V, F, tint, tints=[mul(tint, (.90, 1., 1.08)[(i * 5 // 3) % 3]) for i in range(n) for j in range(4)])

# ── ③ 소품 ──
WARM = (1, .72, .40)
def lantern(x, y, z, e=0, em=1.0):   # 매단 등(목표 그림의 둥근 등). (x, y, z) = 매다는 곳. 불(LAMPS)은 등 속에 있고 뚫린 아래로만 새어 부드러운 동그라미 빛이 됨
    turn((x, y - .45, z), [(.11, 0), (.158, .06), (.176, .15), (.15, .27), (.08, .32)], 12, '#ffdf9e', em=em); turn((x, y - .16, z), [(.19, -.022), (.212, 0), (.14, .08), (.03, .135), (.001, .17)], 12, '#b5673a'); turn((x, y - .47, z), [(.125, 0), (.125, .035)], 12, '#b5673a'); LAMPS.append((x, y - .20, z))
def lamp2(x, z, ry=0, e=66):   # 두 갈래 옛날식 등
    f = fr(x, z, ry); W3 = '#a8643c'; turn((x, 0, z), [(.2, 0), (.2, .07), (.12, .13), (.085, .42), (.055, .5), (.048, 3.02), (.085, 3.06), (.03, 3.16), (.001, 3.24)], 10, W3)
    for s in (-1, 1): pipe([f(0, 2.72, 0), f(s * .22, 3.02, 0), f(s * .46, 3.06, 0), f(s * .60, 2.94, 0)], [.036, .034, .03, .026], 8, W3, cap=False); lantern(*f(s * .60, 2.96, 0), e=e)
    solid('c', x, z, .15); USED.append((x, z))
def lamp1(x, z, ry=0, h=2.75, e=105, stones=True):   # 한 갈래 등(산책로)
    f = fr(x, z, ry); W3 = '#b8703f'; pipe([f(0, 0, 0), f(0, h * .8, 0), f(0, h + .02, .05), f(0, h + .16, .28), f(0, h + .08, .5)], [.07, .055, .05, .042, .03], 9, W3, cap=False); lantern(*f(0, h + .12, .5), e=e); stones and [rock(*[f(math.cos(a) * .15, 0, math.sin(a) * .15)[i] for i in (0, 2)], .1, int(a * 7), '#a89ab8', .8, False) for a in (.4, 2.4, 4.4)]
    solid('c', x, z, .14); USED.append((x, z))
def footlight(x, z): turn((x, 0, z), [(.06, 0), (.05, .30), (.10, .31)], 8, '#8d6248'); turn((x, .31, z), [(.095, 0), (.10, .05), (.07, .12), (.001, .15)], 8, '#ffdf9e', em=1.05); glow((x, .62, z), .7, WARM, 1.3); solid('c', x, z, .07); USED.append((x, z))   # 낮은 산책로 등
def bench(x, z, ry, back=True, w=1.7, col=WOOD):
    f = fr(x, z, ry); [g.box(f(0, .33, -.11 + i * .15), (w, .055, .13), ry, mul(col, (1, .93, 1.05)[i]), skip='') for i in range(3)]; [g.box(f(s * w * .38, 0, .04), (.09, .33, .42), ry, IRON) for s in (-1, 1)]
    if back: [g.box(f(0, .50 + i * .16, -.23 - i * .04), (w, .12, .045), ry, mul(col, (1.04, .95)[i]), skip='') for i in (0, 1)]; [g.box(f(s * w * .38, .33, -.22), (.07, .44, .05), ry, IRON) for s in (-1, 1)]
    sbx(*[f(0, 0, -.04)[i] for i in (0, 2)], w, .5, ry); USED.append((x, z))
def roundbench(x, z, r=.95): arcw((x, z), r - .38, r, 0, 6.28319, .30, .37, WOOD, WOOD2, .27, False); [g.box((x + math.cos(i * 1.047) * (r - .2), 0, z + math.sin(i * 1.047) * (r - .2)), (.3, .3, .08), -i * 1.047, IRON) for i in range(6)]; solid('c', x, z, r)   # 나무를 두른 둥근 긴의자
def table(x, z, ry=0, par=None, open_=True):   # 야외 탁자 + 양산(접힌 것도)
    turn((x, 0, z), [(.24, 0), (.05, .05), (.045, .5), (.40, .52), (.42, .56), (.40, .59), (.001, .595)], 16, '#f2ead8'); [(turn((x + math.cos(a) * .72, 0, z + math.sin(a) * .72), [(.13, 0), (.15, .27), (.17, .32), (.001, .34)], 11, (WOOD, '#e88a6a', '#6ab0a8')[i % 3])) for i, a in enumerate((ry, ry + 2.1, ry + 4.2))]
    if par: pipe([(x, .55, z), (x, 2.35, z)], .03, 5, '#f4efe6', cap=False); (turn((x, 1.85, z), [(1.05, 0), (.98, .10), (.55, .34), (.001, .52)], 16, par), turn((x, 1.84, z), [(.001, .46), (1.03, 0)], 16, mul(par, .75), em=.3)) if open_ else turn((x, 1.2, z), [(.05, 0), (.15, .12), (.11, .8), (.001, 1.15)], 8, par)
    solid('c', x, z, .84); USED.append((x, z))
def bin2(x, z, ry): f = fr(x, z, ry); [(g.box(f(s * .22, 0, 0), (.38, .62, .36), ry, c), g.box(f(s * .22, .62, 0), (.42, .06, .40), ry, IRON, skip=''), g.box(f(s * .22, .43, .182), (.22, .08, .01), ry, '#2a2838')) for s, c in ((-1, '#5aa9c8'), (1, '#e8a13c'))]; sbx(x, z, .86, .4, ry); USED.append((x, z))
def panel(x, z, ry, cell, w, h, y=.7, em=.95, roof=True, back=True):   # 기둥 둘 + 판(안내도·이름판)
    f = fr(x, z, ry); [turn(f(s * (w / 2 + .05), 0, 0), [(.075, 0), (.06, .1), (.055, y + h + .12), (.001, y + h + .2)], 6, WOOD2) for s in (-1, 1)]; g.box(f(0, y, 0), (w, h, .09), ry, WOOD2, skip='', cells={'f': (cell, em), **({'k': (cell, em)} if back else {})}); glow(f(0, y + h / 2, .14), (w, h), '#ffe6c0', .9, (math.sin(ry), math.cos(ry)))
    if roof: g.box(f(0, y + h + .1, .0), (w + .36, .07, .42), ry, '#5a8a78', skip=''); g.box(f(0, y + h + .17, .0), (w + .2, .05, .24), ry, '#4a7a6a', skip='')
    sbx(x, z, w + .2, .2, ry); USED.append((x, z))
def signpost(x, z, D2):   # 이정표: [(각도 ry, 판 번호)…]
    turn((x, 0, z), [(.12, 0), (.06, .12), (.05, 2.5), (.09, 2.54), (.001, 2.68)], 7, WOOD2)
    for i, (a, n) in enumerate(D2): f = fr(x, z, a); g.box(f(.52, 1.62 + i * .27, 0), (1.0, .22, .06), a, WOOD2, skip='', cells={'f': (f'm_plaza_dir{n}', .8)})
    solid('c', x, z, .1); USED.append((x, z))
def wire(a, b, n=9, sag=.55, cols=('#ffe0a0',), r=.05):   # 늘어진 전구 줄
    a, b = np.array(a, float), np.array(b, float); P = [a + (b - a) * t - (0, sag * 4 * t * (1 - t), 0) for t in np.linspace(0, 1, 7)]; pipe(P, .012, 3, '#4a4260', cap=False); q = lambda t: a + (b - a) * t - (0, sag * 4 * t * (1 - t) + .07, 0)
    for i in range(n): octa(q((i + .5) / n), r, cols[i % len(cols)], 1.45)
    m = q(.5); glow((m[0], m[1] - .1, m[2]), (.6, .6), '#ffcf86', 3.2)
def wrail(a, b, h=.46):   # 낮은 갈색 나무 난간(두 줄 가로대)
    L = math.dist(a, b); n = max(1, round(L / 1.1)); P = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]; [turn((p[0], 0, p[1]), [(.055, 0), (.055, h), (.03, h + .05), (.001, h + .06)], 6, '#8a5a40') for p in P]; [pipe([(a[0], y, a[1]), (b[0], y, b[1])], .032, 5, '#a06c4a', cap=False) for y in (h * .48, h * .88)]; solid('line', a, b, .06)
def chevron(x, z, ry):   # 노란 바탕 검은 꺾쇠(급커브)
    f = fr(x, z, ry); pipe([f(0, 0, 0), f(0, 1.5, 0)], .035, 5, '#9a98a8', cap=False); g.box(f(0, .82, .03), (.52, .66, .05), ry, '#f6c42c', skip='', em=.25)
    for s in (0, 1): q = lambda a, b: f(a, .82 + b, .062); g.face([q(-.13 + .0, .10 if s == 0 else .33), q(.02, .10 if s == 0 else .33), q(.17, .33 if s == 0 else .56), q(.02, .33 if s == 0 else .56)] if s == 0 else [q(.02, .33), q(.17, .33), q(.02, .56), q(-.13, .56)], tint='#221e2c')
    solid('c', x, z, .07); USED.append((x, z))
def stake(x, z): turn((x, 0, z), [(.045, 0), (.045, .30), (.001, .36)], 5, '#f4f0ee'); solid('c', x, z, .05)
def bike(x, z, ry, col):
    f = fr(x, z, ry); [(sheet([[f(a + math.cos(t) * r, .25 + math.sin(t) * r, o) for t in np.linspace(0, 6.28319, 11)] for r, o in ((.25, 0), (.2, .02))], '#2a2838'), sheet([[f(a + math.cos(t) * r, .25 + math.sin(t) * r, o) for t in np.linspace(0, 6.28319, 11)] for r, o in ((.2, -.02), (.25, 0))], '#2a2838')) for a in (-.36, .36)]
    for p, q in (((-.36, .25), (-.1, .26)), ((-.1, .26), (.24, .56)), ((-.1, .26), (-.18, .58)), ((-.18, .52), (.24, .56)), ((-.36, .25), (-.18, .5)), ((.36, .25), (.22, .66))): pipe([f(*p, 0), f(*q, 0)], .022, 4, col, cap=False)
    g.box(f(-.2, .58, 0), (.2, .05, .1), ry, '#3a2a24', skip=''); pipe([f(.2, .67, -.17), f(.2, .67, .17)], .016, 4, IRON); g.box(f(.38, .5, 0), (.2, .15, .22), ry, '#d8c8a8', skip='')
def parasol(x, z, c='#8fd0ec'): turn((x, 0, z), [(.2, 0), (.2, .08), (.03, .1), (.028, 1.0), (.06, 1.02), (.14, 1.12), (.10, 1.9), (.001, 2.3)], 8, c); solid('c', x, z, .2); USED.append((x, z))   # 접힌 파라솔
def rosearch(p, u, w=1.95, h=3.35, seed=0):   # 장미 아치: 지나가는 길 위로. 덩굴 한 줄이 울퉁불퉁하게 감쌈
    ry = math.atan2(u[0], u[1]); R = random.Random(seed); f = fr(p[0], p[1], ry); L = LineString([(-w / 2, 0)] + [(-w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in np.linspace(0, math.pi, 13)] + [(w / 2, 0)]); m, n = 21, 8; V = []; Q = []
    for i in range(m):
        q, q2 = L.interpolate(i / (m - 1), True), L.interpolate(min(1, i / (m - 1) + .01), True); q1 = L.interpolate(max(0, i / (m - 1) - .01), True); t = np.array((q2.x - q1.x, q2.y - q1.y)); t /= np.linalg.norm(t); k = R.uniform(.82, 1.22) * (1.15 if i in (0, m - 1) else 1)
        for j in range(n): a = j / n * 6.28319; e = k * R.uniform(.88, 1.14); o = math.cos(a) * .22 * e; V.append(f(q.x - t[1] * o, max(0, q.y + t[0] * o), math.sin(a) * .40 * e)); i and j % 2 == i % 2 and Q.append(V[-1])
    g.mesh(V, [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)], tn('#4f9a5e', LF, R.uniform(.94, 1.08)), cell=LF, scale=1.)
    for q in Q:   # 장미: 둥근 송이 + 밝은 속
        if R.random() < .5: r = R.uniform(.075, .115); c = R.choice(['#f0567a', '#ff86a8', '#ffe4ea', '#e63c5e', '#ffb4c8']); blob(q, [(0, 0, 0, r)] if q[1] > 2.3 else [(0, 0, 0, r * .8), (r * .4, .1 * r, 0, r * .6), (-r * .3, .1 * r, r * .35, r * .6), (-r * .2, 0, -r * .4, r * .6)], c, 0 if q[1] > 2.3 else 1, 'flat', 0, .85, .10)
    for s in (-1, 1): q = f(s * w / 2, 0, 0); solid('c', q[0], q[2], .3); USED.append((q[0], q[2]))
def pergola(x, z, ry, L=4.4, w=2.2):   # 등나무 그늘막 + 긴의자
    f = fr(x, z, ry); [turn(f(a, 0, c), [(.13, 0), (.13, .12), (.085, .16), (.085, 3.05)], 7, '#e8dcd0') for a in (-L / 2, 0, L / 2) for c in (-w / 2, w / 2)]; [g.box(f(0, 3.02, c), (L + .8, .14, .12), ry, WOOD, skip='') for c in (-w / 2, w / 2)]; [g.box(f(a, 3.16, 0), (.1, .12, w + .9), ry, mul(WOOD, .92), skip='') for a in np.linspace(-L / 2 - .2, L / 2 + .2, 9)]; R = random.Random(3)
    for i in range(7): blob(f(-L / 2 + L * i / 6 + R.uniform(-.1, .1), 3.34, R.uniform(-.7, .7)), [(0, 0, 0, .3)] + [(R.uniform(-.45, .45), R.uniform(-.06, .1), R.uniform(-.45, .45), .28) for _ in range(5)], tn('#5a9c68', LF, R.uniform(.9, 1.1)), 1, LF, 1., .6)
    for i in range(40):   # 위는 통통하고 끝은 뾰족한 꽃송이
        R0 = R.uniform(.55, .95); a, c = R.uniform(-L / 2, L / 2), R.uniform(-w / 2, w / 2); w9 = abs(abs(a) - L / 4) < .4 and abs(c) < .45; p = f(a, 3.06, c); pal = ('#7d5abf', '#c9a8f4', '#eadcfb') if i % 3 else ('#a258b4', '#dc9ee0', '#f8dcf4'); w9 or turn((p[0], p[1] - .86 * R0, p[2]), [(.012, 0), (.055, .14 * R0), (.09, .30 * R0), (.12, .48 * R0), (.13, .67 * R0), (.05, .86 * R0)], 7, tn(mix(pal[0], pal[1], R.uniform(.35, .95)), LF, 1.3), i, cell=LF, scale=.55, em=.22)
    for c in (-w / 2 + .1,): bench(*[f(-L / 4 - .1, 0, c)[i] for i in (0, 2)], ry, False, L / 2 - .45); bench(*[f(L / 4 + .1, 0, c)[i] for i in (0, 2)], ry, False, L / 2 - .45)
    for a in (-L / 2, 0, L / 2): [solid('c', *[f(a, 0, c)[i] for i in (0, 2)], .13) for c in (-w / 2, w / 2)]
    for a in (-L / 4, L / 4): lantern(*f(a, 3.1, 0))
    USED.append((x, z))
def mist(x, z, k, seed=0):   # 핑크뮬리 한 포기: 안개처럼 둥근 분홍 구름 + 삐져나온 가는 꽃대 몇 올
    R = random.Random(seed); V, F = ico(1.5); a = [R.uniform(0, 6.28) for _ in range(3)]; q = 1 + .10 * np.sin(V[:, 0] * 5 + a[0]) + .10 * np.sin(V[:, 1] * 5 + a[1]) + .10 * np.sin(V[:, 2] * 5 + a[2]); P = V * q[:, None] * [.37 * k, .36 * k, .37 * k] + [x, .40 * k, z]; c = R.choice([('#8a4a8a', '#ee96c2', '#ffd4e6'), ('#80488c', '#e58abf', '#fcc6e2'), ('#94508a', '#f4a6c8', '#ffe0ec')]); h = [float(np.mean([V[i][1] for i in f])) for f in F]
    g.mesh(P, F, c[1], .07, cell=MB, scale=.8, tints=[tn(mix(c[0], c[1], min(1, (t + 1) * 1.1)) if t < -.1 else mix(c[1], c[2], min(1, (t + .1) * 1.0)), MB) for t in h])
    for i in range(5): a = i * 2.4 + R.random(); e = R.uniform(.08, .42); o = .05 + .022 * i; plume((x + math.cos(a) * o * k, .52 * k, z + math.sin(a) * o * k), (math.cos(a) * e, 1., math.sin(a) * e), k * R.uniform(.34, .48), .022, (c[1], c[1], c[2], '#fff0f6'), 4, .35, 'flat')
    USED.append((x, z))
def muhly(P, seed=0, n=26):   # 핑크뮬리 밭: 분홍 솜털 포기가 빽빽하게(막힘)
    R = random.Random(seed); x0, z0, x1, z1 = P.bounds; k = 0; Q = P.buffer(-.18); S = []
    for _ in range(1500):
        p = (R.uniform(x0, x1), R.uniform(z0, z1))
        if k < n and Q.contains(Point(p)) and all(math.dist(p, q) > .52 for q in S): mist(*p, R.uniform(.86, 1.08), seed * 99 + k); S.append(p); k += 1
    solid('poly', [tuple(c) for c in P.buffer(.02).exterior.coords])

# ── ④ 큰 구조물 ──
def sthole(x, z, ry, W2=.92, L2=2.15): f = fr(x, z, ry); return Polygon([(lambda q: (q[0], q[2]))(f(a, 0, c)) for a, c in ((-W2, -L2), (W2, -L2), (W2, L2), (-W2, L2))])
def station(x, z, ry, n):   # 선부역 출입구: 계단이 정말로 내려감(땅에 구멍) + 파란 유리 지붕 + 안쪽 따뜻한 빛. 앞(c+)으로 열림
    f = fr(x, z, ry); W2, L2 = .92, 2.15; st = 12; dp = 2 * L2 / st; T = '#e4dfe8'; 
    for i in range(st):   # 계단
        y0, y1, c = -.17 * i, -.17 * (i + 1), L2 - dp * (i + 1)
        g.face([f(-W2, y0, c + dp), f(W2, y0, c + dp), f(W2, y0, c), f(-W2, y0, c)], tint='#a99fba'); g.face([f(-W2, y0 + .001, c + dp), f(W2, y0 + .001, c + dp), f(W2, y0 + .001, c + dp - .07), f(-W2, y0 + .001, c + dp - .07)], tint='#f2c23c', em=.12); g.face([f(W2, y1, c), f(-W2, y1, c), f(-W2, y0, c), f(W2, y0, c)], tint='#8f86a6')
    yb = -.17 * st
    for s in (-1, 1): [g.face((lambda q: q if s > 0 else q[::-1])([f(s * W2, b0, c0), f(s * W2, b0, c0 + .86), f(s * W2, b1, c0 + .86), f(s * W2, b1, c0)]), tint=col) for c0 in np.arange(5) * .86 - L2 for b0, b1, col in ((yb - .3, -1.62, '#e8dcd8'), (-1.62, -1.5, '#8fc31f'), (-1.5, -.7, '#f2e8e4'), (-.7, 0, '#efe4e2'))]; pipe([f(s * (W2 - .1), .42, L2 - .1), f(s * (W2 - .1), yb + .42, -L2 + .1)], .028, 5, '#c9ccd8', cap=False)
    g.face([f(-W2, yb - .3, -L2), f(W2, yb - .3, -L2), f(W2, 0, -L2), f(-W2, 0, -L2)], tint='#ffc987', em=.9); [glow(f(0, -.25 - k * .5, L2 - 1.2 - k * 1.1), (1.4, 1.0), '#ffd9a0', .35) for k in range(3)]; glow(f(0, -1.1, -L2 + .15), (1.6, 1.4), '#ffc880', .8, (math.sin(ry), math.cos(ry)))
    # 난간벽(양옆·뒤)과 위의 유리
    for s in (-1, 1): g.box(f(s * (W2 + .1), 0, -.05), (.2, .72, 2 * L2 + .1), ry, T, skip='b'); [g.box(f(s * (W2 + .1), y, -.05), (.225, h, 2 * L2 + .12), ry, c, skip='b') for y, h, c in ((0, .1, '#8d86a4'), (.46, .10, '#3f6f9a'))]; g.box(f(s * (W2 + .1), .72, -.05), (.26, .07, 2 * L2 + .16), ry, '#8fc31f', skip=''); sbx(*[f(s * (W2 + .1), 0, -.05)[i] for i in (0, 2)], .24, 2 * L2 + .1, ry)
    g.box(f(0, 0, -L2 - .1), (2 * W2 + .4, .72, .2), ry, T, skip='b'); g.box(f(0, .72, -L2 - .1), (2 * W2 + .46, .07, .26), ry, '#8fc31f', skip=''); sbx(*[f(0, 0, 0)[i] for i in (0, 2)], 2 * W2 + .4, 2 * L2 + .2, ry)
    hs, ht = 2.25, 2.95; arc = [(-(W2 + .28) * math.cos(t), hs + (ht - hs) * math.sin(t)) for t in np.linspace(0, math.pi, 9)]; C5 = [-L2 - .25, -L2 + .9, -.35, L2 - 1.35, L2 + .55]
    for c in C5: pipe([f(a, b, c) for a, b in arc], .045, 5, '#eef2f8', cap=False)
    for c in (C5[0], C5[2], C5[-1] - .35): [pipe([f(s * (W2 + .16), .75, c), f(s * (W2 + .24), hs + .03, c)], .045, 5, '#eef2f8', cap=False) for s in (-1, 1)]
    for c, d in zip(C5, C5[1:]):
        for (a0, b0), (a1, b1) in zip(arc, arc[1:]): g.glass.append(([f(a0, b0, d), f(a1, b1, d), f(a1, b1, c), f(a0, b0, c)], '#4fb0f4'))
    for s in (-1, 1): g.glass.append(([f(s * (W2 + .12), .8, -L2 - .1), f(s * (W2 + .12), .8, L2 - .05), f(s * (W2 + .2), hs, L2 - .05), f(s * (W2 + .2), hs, -L2 - .1)], '#bfe4f8'))
    g.glass.append(([f(-W2 - .1, .8, -L2 - .12), f(W2 + .1, .8, -L2 - .12), f(W2 + .16, hs, -L2 - .12), f(-W2 - .16, hs, -L2 - .12)], '#bfe4f8'))
    g.box(f(0, 2.16, L2 + .68), (2.36, .5, .1), ry, '#23304a', skip='', cells={'f': (f'm_plaza_st{n}', 1.), 'k': (f'm_plaza_st{n}', .9)}); glow(f(0, 2.4, L2 + .78), (2.2, .4), '#dfe8ff', 1.6, (math.sin(ry), math.cos(ry))); g.box(f(0, hs + .32, 0), (.12, .05, 3.2), ry, '#fff4d8', 1.4, skip=''); glow(f(0, hs + .25, 0), (.8, 3.4), (1, .88, .68), 1.0)
    # 접이문(막차 뒤에는 못 들어감): 세로 살과 가운데 안내판
    for i in range(9): g.box(f(-W2 + .05 + i * (2 * W2 - .1) / 8, 0, L2 + .04), (.03, .74, .03), ry, '#9aa0b4')
    [g.box(f(0, y, L2 + .04), (2 * W2, .045, .05), ry, '#b8bece', skip='') for y in (.08, .70)]; g.box(f(0, .22, L2 + .075), (.86, .36, .02), ry, '#fff7e4', cells={'f': ('m_plaza_gate', .9)})
    # 번호 기둥: 멀리서도 보이는 네모 등
    q = f(W2 + .66, 0, L2 - .35); g.box(q, (.34, .18, .34), ry, STONE); g.box((q[0], .18, q[2]), (.12, 2.1, .12), ry, '#23304a'); g.box((q[0], 2.28, q[2]), (.26, .30, 1.36), ry, '#8fc31f', .5, skip='', cells={'l': (f'm_plaza_st{n}', 1.), 'r': (f'm_plaza_st{n}', 1.)}); solid('c', q[0], q[2], .2); USED.extend([(x, z), (q[0], q[2])] + [(lambda v: (v[0], v[2]))(f(0, 0, c)) for c in (-1.6, 1.6, 2.6)])
def works(x, z, ry, W=3.0, L=4.4):   # 새 출입구 공사장: 초록 골판 가림막 뒤로 파란 둥근 지붕. 앞(c+)
    f = fr(x, z, ry); GF = tn('#46a864', 'w_rib0'); GD = tn('#3a9058', 'w_rib0')
    def side(a, b, n):
        a, b = np.array(a), np.array(b); d = (b - a) / n; t = math.atan2(d[0], d[1]); r9 = ry + t - math.pi / 2; w = float(np.hypot(*d))
        for i in range(n): m = a + d * (i + .5); g.box(f(m[0], .06, m[1]), (w - .05, 1.24, .05), r9, GF if i % 2 else GD, skip='', cells={k9: ('w_rib0', .05, GF if i % 2 else GD) for k9 in 'fk'}); g.box(f(m[0], 1.28, m[1]), (w, .07, .08), r9, '#f6f2ea', skip='')
        for i in range(n): m = a + d * i; q = f(m[0], 0, m[1]); turn(q, [(.055, 0), (.055, 1.42), (.001, 1.45)], 6, '#e8e4ee'); i % 2 or (turn((q[0], 1.45, q[2]), [(.07, 0), (.08, .06), (.05, .14), (.001, .16)], 7, '#ffb03a', em=1.1))
    w, l = W / 2, L / 2; side((-w, l), (w, l), 3); side((w, l), (w, -l), 4); side((w, -l), (-w, -l), 3); side((-w, -l), (-w, l), 4); g.box(f(0, .52, l + .05), (1.7, .5, .04), ry, '#ffffff', .5, skip='', cells={'f': ('m_plaza_work', 1.)}); sbx(x, z, W + .1, L + .1, ry)
    w2, l2, hs, ht = 1.02, 1.75, 1.55, 2.75; arc = lambda c, k=1.: [f(-w2 * k * math.cos(t), hs + (ht - hs) * k * math.sin(t), c) for t in np.linspace(0, math.pi, 11)]; C5 = np.linspace(-l2, l2, 6); sheet([arc(c) for c in C5], '#3f9cf0', em=.12, flip=True); sheet([arc(c, .97) for c in C5], '#8fd0ff', em=.22); [pipe(arc(c, 1.02), .045, 5, '#f2f5fb', cap=False) for c in C5]; [pipe([f(-w2 * 1.02 * math.cos(t), hs + (ht - hs) * 1.02 * math.sin(t), c) for c in (-l2, l2)], .03, 5, '#f2f5fb', cap=False) for t in (0, .8, math.pi / 2, math.pi - .8, math.pi)]
    for c in C5[::2] if len(C5) % 2 else (C5[0], C5[2], C5[3], C5[5]): [pipe([f(s * w2, 0, c), f(s * w2, hs, c)], .045, 5, '#f2f5fb', cap=False) for s in (-1, 1)]
    for s in (-1, 1): g.glass.append(([f(s * w2, .5, -l2), f(s * w2, .5, l2), f(s * w2, hs, l2), f(s * w2, hs, -l2)], '#bfe4f8'))
    glow(f(0, 1.6, 0), (1.4, 3.0), '#ffd9a0', 1.6); glow(f(0, 1.9, l2 - .1), (1.4, 1.), '#ffe2b0', 1.2, (math.sin(ry), math.cos(ry)))
    for a in (-1.1, .2, 1.25): q = f(a, 0, l + .42); turn(q, [(.17, 0), (.17, .04), (.12, .05), (.085, .2)], 8, '#ff7a3a'); turn((q[0], .2, q[2]), [(.085, 0), (.06, .12)], 8, '#fff6ee'); turn((q[0], .32, q[2]), [(.06, 0), (.03, .13), (.001, .15)], 8, '#ff7a3a'); solid('c', q[0], q[2], .15)
    USED.extend([(lambda q: (q[0], q[2]))(f(a, 0, c)) for a in (-1, 1) for c in (-1.6, 0, 1.6)])
def clocktower(x, z):   # 시계탑: 어디서나 보이는 길잡이
    P = math.pi / 4; S0 = '#efe2dc'; turn((x, 0, z), [(1.42, 0), (1.42, .20), (1.30, .27), (1.18, .27), (1.18, .46), (1.06, .54), (.8, .56)], 8, STONE, math.pi / 8); solid('c', x, z, 1.4); d = 2 ** .5 / 2
    turn((x, .5, z), [(.98 * d, 0), (.98 * d, .5), (.86 * d, .62), (.80 * d, 4.3), (1.05 * d, 4.45), (1.22 * d, 4.52), (1.22 * d, 4.62), (1.04 * d, 4.66)], 4, S0, P, False)
    for a in range(4): t = P + a * P * 2; q = (x + math.cos(t) * .80 * d, z - math.sin(t) * .80 * d); pipe([(q[0], .5, q[1]), (x + math.cos(t) * .74 * d, 4.9, z - math.sin(t) * .74 * d)], [.10, .085], 6, '#c98268', cap=False)
    for a in range(4):   # 네 면: 불 켜진 아치창 + 빛나는 시계
        ry = a * math.pi / 2; f = fr(x, z, ry)
        for y, w, h in ((1.35, .30, .62), (3.1, .24, .5)): e = .445 - y * .0075; q = [f(-w / 2, y, e), f(w / 2, y, e), f(w / 2, y + h, e), f(w / 2 * .7, y + h + w * .32, e), f(0, y + h + w * .45, e), f(-w / 2 * .7, y + h + w * .32, e), f(-w / 2, y + h, e)]; g.face(q, tint='#ffd486', em=1.15); g.box(f(0, y - .07, e), (w + .16, .07, .1), ry, '#c98268', skip='')
        g.box(f(0, 5.16, .0), (1.34, 1.34, 1.34), ry, S0, skip='bkrlt', cells={'f': ('m_plaza_clock', 1.05)}); glow(f(0, 5.8, .8), (1.1, 1.1), '#ffe0a0', 1.4, (math.sin(ry), math.cos(ry))); [pipe([f(s * .67, 5.1, .67), f(s * .67, 6.52, .67)], .07, 6, '#c98268', cap=False) for s in (-1,)]
    turn((x, 6.5, z), [(1.0 * d * 1.42, -.02), (1.12 * d * 1.42, .06), (.98 * d * 1.2, .18), (.62 * d * 1.2, .62), (.26 * d * 1.2, 1.25), (.05, 1.75)], 4, '#4f9a8c', P, False); pipe([(x, 8.1, z), (x, 8.75, z)], .03, 5, '#e8b84a'); octa((x, 8.45, z), .13, '#ffd25a', .7); [mum(x + math.cos(i * .7854 + .39) * 1.05, z + math.sin(i * .7854 + .39) * 1.05, .001, GOLD) for i in range(0)]; USED.append((x, z))
def fountain(x, z, r=3.7):   # 바닥분수: 평평한 돌바닥에서 물줄기가 솟음(걸어서 지나갈 수 있음). 물은 스스로 빛남
    R = random.Random(2)
    def jet(a, b, h, c, m=5):
        turn((a, .01, b), [(.075, 0), (.04, h * .12), (.032, h * .6), (.022, h * .94), (.001, h * 1.02)], 5, c, em=.95); t0 = R.random() * 6; g.face([(a + math.cos(i * .785) * .2, .02, b - math.sin(i * .785) * .2) for i in range(8)], tint=mix(c, '#ffffff', .4), em=1.05)
        for i in range(m): t = t0 + i / m * 6.283; q = h * R.uniform(.17, .23); pipe([(a + math.cos(t) * q * u, h * (.96 + .28 * u - .62 * u * u), b + math.sin(t) * q * u) for u in (0, .4, .8, 1.15)], [.02, .022, .017, .006], 3, mix(c, '#ffffff', .35), .95, cap=False); [octa((a + math.cos(t + .3) * q * u, h * (.96 + .28 * u - .62 * u * u), b + math.sin(t + .3) * q * u), R.uniform(.018, .034), '#f0fbff', 1.0) for u in (1.25, 1.42)]
        for i in range(2): t = i * 1.57 + .4; w = .16 + h * .06; g.glass.append(([(a - math.cos(t) * .06, .02, b - math.sin(t) * .06), (a + math.cos(t) * .06, .02, b + math.sin(t) * .06), (a + math.cos(t) * w, h * 1.0, b + math.sin(t) * w), (a - math.cos(t) * w, h * 1.0, b - math.sin(t) * w)], '#d8f2ff'))
        glow((a, 1.0, b), .8, c, 1.4)
    jet(x, z, 2.5, '#bfeaff'); [jet(x + math.cos(i * 1.0472) * r * .40, z + math.sin(i * 1.0472) * r * .40, 1.7, ('#ffc4dc', '#bfeaff')[i % 2]) for i in range(6)]; [jet(x + math.cos(i * .5236 + .26) * r * .78, z + math.sin(i * .5236 + .26) * r * .78, 1.05, ('#bfeaff', '#d8c8ff', '#c4f4e4')[i % 3]) for i in range(12)]; USED.extend([(x, z)] + [(x + math.cos(i) * 2.4, z + math.sin(i) * 2.4) for i in range(6)])
def pavilion(x, z, R0=2.25):   # 팔각정: 기둥 사이로 뛰어 지나갈 수 있음
    N = 8; ph = math.pi / 8; col = lambda i, r, y: (x + math.cos(i * math.pi / 4 + ph) * r, y, z + math.sin(i * math.pi / 4 + ph) * r)
    for i in range(N):
        p, q = col(i, R0, 0), col(i + 1, R0, 0); turn(p, [(.2, 0), (.2, .12), (.13, .17), (.12, 3.0), (.17, 3.1)], 8, '#b5523c'); turn(p, [(.205, 0), (.205, .13), (.12, .17)], 8, STONE); solid('c', p[0], p[2], .2); m = ((p[0] + q[0]) / 2, (p[2] + q[2]) / 2); L = math.dist((p[0], p[2]), (q[0], q[2])); ry = math.atan2(m[0] - x, m[1] - z)
        g.box((m[0], 2.86, m[1]), (L, .16, .12), ry, '#3f9484', skip=''); g.box((m[0], 3.03, m[1]), (L + .06, .10, .16), ry, '#e8a13c', skip=''); g.box((m[0], 3.12, m[1]), (L + .1, .14, .18), ry, '#c8543c', skip='')
        if i % 2: f = fr(m[0], m[1], ry); g.box(f(0, .32, -.02), (L - .3, .07, .36), ry, WOOD, skip=''); [g.box(f(s * L * .3, 0, -.02), (.1, .32, .3), ry, WOOD2) for s in (-1, 1)]; g.box(f(0, .62, .15), (L - .2, .06, .06), ry, '#b5523c', skip=''); [g.box(f(s, .36, .15), (.05, .28, .05), ry, '#b5523c') for s in np.linspace(-L * .36, L * .36, 5)]; sbx(*[f(0, 0, 0)[k] for k in (0, 2)], L - .2, .44, ry)
    PR = [(3.42, 3.22), (2.35, 3.62), (1.30, 4.22), (.42, 5.05)]; J = 4   # 처마 끝이 살짝 들린 기와지붕
    for i in range(N):
        def P(r, y, u, lift): a, b = np.array(col(i, r, y)), np.array(col(i + 1, r, y)); v = a + (b - a) * u; v[1] += lift * (2 * abs(u - .5)) ** 2.4; return v
        V = [[P(r, y, 1 - u, (.34, .12, .03, 0)[j]) for u in np.linspace(0, 1, J)] for j, (r, y) in enumerate(PR)]; sheet(V, tn('#6f7fa4', GW), GW); sheet([[P(3.42, 3.16, 1 - u, .34) for u in np.linspace(0, 1, J)], [P(.3, 3.4, 1 - u, 0) for u in np.linspace(0, 1, J)]], '#58a690', flip=True, em=.12); sheet([[P(3.42, 3.10, 1 - u, .34) for u in np.linspace(0, 1, J)], [P(3.43, 3.24, 1 - u, .34) for u in np.linspace(0, 1, J)]], '#e8d8c0')
        pipe([P(r, y + .05, 0, l) for (r, y), l in zip(PR, (.36, .12, .03, 0))], [.085, .075, .07, .06], 5, '#5d6a90'); octa(P(3.5, 3.30, 0, .36), .09, '#e8d8c0')
    turn((x, 5.0, z), [(.5, 0), (.44, .1), (.2, .18), (.28, .34), (.22, .5), (.06, .62), (.001, .85)], 8, '#5d6a90'); lantern(x, 3.3, z, 90); USED.append((x, z)); [USED.append((x + math.cos(i) * 2.2, z + math.sin(i) * 2.2)) for i in range(6)]
def stage(x, z, ry):   # 야외 무대: 조개 지붕 + 반원 계단석. 앞(c+) = 관객 쪽
    f = fr(x, z, ry); u2 = lambda a, c: (lambda q: (q[0], q[2]))(f(a, 0, c)); dk = Polygon([u2(math.cos(t) * 3.1, -.55 + math.sin(t) * 2.2) for t in np.linspace(0, math.pi, 15)] + [u2(-3.1, -1.5), u2(3.1, -1.5)]); slab(dk, 0, .34, '#c08a5c', '#8a5a44'); solid('poly', [tuple(c) for c in dk.exterior.coords]); e = [f(math.cos(t) * 3.12, 0, -.55 + math.sin(t) * 2.22) for t in np.linspace(0.02, math.pi - .02, 15)]; sheet([[(p[0], .345, p[2]) for p in e], [(p[0], .27, p[2]) for p in e]], '#ffc46a', em=1.1)
    for k in range(6): c = -1.2 + k * .5; w = 3.0 if c < -.5 else 3.05 * math.sqrt(max(.05, 1 - ((c + .55) / 2.2) ** 2)); g.box(f(0, .341, c), (2 * w, .004, .03), ry, '#9a6a48')
    RR, NB = 2.95, 9; dome = lambda t, p, r=RR: f(-math.cos(t) * r, .34 + math.sin(t) * math.sin(p) * r * .98, -1.35 + math.sin(t) * math.cos(p) * -.55 * 0 + (1 - math.sin(p) ** 1.0) * 0 + 0) ; TT = np.linspace(0, math.pi, NB + 1)
    shell = lambda t, s, o=0: f(-math.cos(t) * (RR + o) * (.80 + .20 * s), .34 + math.sin(t) * (RR + o) * (.80 + .24 * s), -1.42 + s * 1.75)   # t = 왼쪽→오른쪽, s = 뒤→앞
    for i in range(NB):
        q = np.linspace(TT[i], TT[i + 1], 3); V = [[shell(t, s) for t in q] for s in (0, .33, .66, 1.)]; c = ('#f2b878', '#ee94a8')[i % 2]; sheet(V, c, em=.10)
    T9 = np.linspace(0, math.pi, 28); S9 = np.linspace(0, 1, 5); m9 = len(T9); g.mesh([shell(t, s, .12 + .05 * math.sin(t * 9) ** 2) for s in S9 for t in T9], [[i * m9 + j, (i + 1) * m9 + j, (i + 1) * m9 + j + 1, i * m9 + j + 1] for i in range(4) for j in range(m9 - 1)], '#9a7edc', .06, tints=[('#8f72d2', '#b39af0')[(j // 3) % 2] for i in range(4) for j in range(m9 - 1)])   # 바깥 껍질: 조개처럼 골이 진 한 장
    [pipe([shell(t, s, .16) for s in S9], .05, 5, '#f4e4ff', cap=False) for t in TT[1:-1]]; [octa(shell(.35 + i * .61, .28 + (i % 3) * .24, .2), .085, '#ffe08a', 1.2) for i in range(5)]
    g.box(f(0, 0, -1.6), (.95, 1.75, .06), ry, '#6a4aa8', skip='b'); g.box(f(0, .1, -1.64), (.78, 1.58, .05), ry, '#f0b070', skip='b'); octa(f(-.28, .85, -1.69), .05, '#ffe08a', .6); g.box(f(0, 1.86, -1.68), (.6, .12, .16), ry, '#ffd890', 1.1, skip=''); glow(f(0, 1.7, -1.9), (1.0, .5), '#ffc880', 1.8)
    [g.box(f(s * 1.35, .95, -1.55), (1.3, .335, .05), ry, '#fff6e8', skip='', cells={'k': ('m_plaza_banner', .6)}) for s in (-1, 1)]
    sheet([[shell(t, 1.) for t in np.linspace(0, math.pi, 19)], [shell(t, 1., .12) for t in np.linspace(0, math.pi, 19)]], '#fff0d8', em=.5)
    [octa(shell(t, 1.02, .06), .075, ('#ffe08a', '#ffffff')[i % 2], 1.5) for i, t in enumerate(np.linspace(.06, math.pi - .06, 19))]; bk = [shell(t, 0) for t in np.linspace(0, math.pi, 13)]; c0 = f(0, .34, -1.42); [g.face([c0, bk[i + 1], bk[i]], tint='#5a4a9c', em=.1) for i in range(12)]; bo = [shell(t, 0, .12) for t in np.linspace(0, math.pi, 13)]; [g.face([f(0, .34, -1.45), bo[i], bo[i + 1]], tint='#8a6ac8') for i in range(12)]
    g.box(f(0, .62, -1.33), (3.3, 1.46, .1), ry, '#2a2450', skip='b', cells={'f': ('m_plaza_led', 1.1)}); glow(f(0, 1.3, -1.2), (3.2, 1.4), '#c89aff', 3.4, (math.sin(ry), math.cos(ry))); glow(f(0, 2.75, -.2), (3.2, .5), '#ffd29a', 26)
    for s in (-1, 1): [g.box(f(s * 2.45, .34 + k * .5, .15), (.55, .48, .42), ry - s * .3, '#3a3450', skip='') for k in (0, 1)]; [turn(f(0, 0, 0), [(.001, 0)], 3) for _ in ()]
    pipe([f(.7, .34, .7), f(.7, 1.22, .7)], .018, 4, '#3a3450'); turn(f(.7, 1.2, .7), [(.03, 0), (.055, .06), (.05, .12), (.001, .16)], 7, '#4a4468'); USED.extend([(lambda q: (q[0], q[2]))(f(a, 0, c)) for a in (-2.4, 0, 2.4) for c in (-1.2, .8)]); return f
def seats(x, z, ry, R=(3.7, 5.05, 6.4)):   # 반원 계단석: 줄 사이 통로 1.1, 가운데와 양옆에 뚫린 길
    f = math.atan2(math.cos(ry), math.sin(ry))   # 앞쪽의 각(x→z)
    for k, r in enumerate(R):   # 사람이 다니는 틈: 줄 사이 1.1, 가운데(뒷줄은 양쪽) 통로 1.15
        gp = 1.15 / r; W9 = (.84, 1.02)[k]
        for a, b in ((-W9, -.36 - gp / 2), (-.36 + gp / 2, .36 - gp / 2), (.36 + gp / 2, W9)) if k % 2 else ((-W9, -gp / 2), (gp / 2, W9)): arcw((x, z), r - .24, r + .24, f + a, f + b, 0, .30 + k * .14, '#c4b4c4', '#9c8cb0', step=.4); arcw((x, z), r - .20, r + .18, f + a + .02, f + b - .02, .30 + k * .14, .36 + k * .14, WOOD, WOOD2, block=False)
        USED.extend([(x + math.cos(f + a) * r, z + math.sin(f + a) * r) for a in np.linspace(-1, 1, 7)])
def toilet(x, z, ry):   # 공중화장실: 둥근 지붕 작은 집
    f = fr(x, z, ry); w, d, h = 3.0, 2.0, 1.75; g.box(f(0, 0, 0), (w, h, d), ry, '#f0dccc'); g.box(f(0, 0, 0), (w + .1, .4, d + .1), ry, '#a87a68', skip='b'); A9 = [(-(w / 2 + .3) * math.cos(t), h + .02 + .62 * math.sin(t)) for t in np.linspace(0, math.pi, 9)]; sheet([[f(a, b, c) for a, b in A9] for c in (d / 2 + .3, -d / 2 - .3)], tn('#5a9c8c', GW), GW); sheet([[f(a, b - .08, c) for a, b in A9] for c in (d / 2 + .3, -d / 2 - .3)], '#c8b8b0', flip=True)
    for c, s in ((d / 2 + .3, 1), (-d / 2 - .3, -1)): sheet([[f(a, b - .08, c) for a, b in A9], [f(a, b, c) for a, b in A9]], '#e8ddd0', flip=s < 0)
    for c, s in ((d / 2, 1), (-d / 2, -1)): m = f(0, h, c); [g.face((lambda q: q if s > 0 else q[::-1])([m, f(a1, b1 - .08, c), f(a0, b0 - .08, c)]), tint='#f0dccc') for (a0, b0), (a1, b1) in zip(A9, A9[1:])]
    for s, c in ((-1, '#5aa9e0'), (1, '#f08aa0')): g.box(f(s * .82, 0, d / 2 + .01), (.62, 1.22, .06), ry, c, skip='b'); g.box(f(s * .82, .02, d / 2 + .03), (.46, 1.1, .06), ry, '#ffe8bc', .95, skip='b'); glow(f(s * .82, .7, d / 2 + .15), (.5, 1), '#ffe0a8', 3, (math.sin(ry), math.cos(ry)))
    g.box(f(0, 1.32, d / 2 + .05), (1.5, .42, .08), ry, '#2f6f8c', skip='', cells={'f': ('m_plaza_wc', 1.)}); [g.box(f(s * (w / 2 + .04), 1.05, 0), (.04, .30, 1.0), ry, '#ffdf9a', .85, skip='') for s in (-1, 1)]; [g.box(f(a, .42, c), (.11, 1.12, .05), ry, ('#c98d62', '#b87c54', '#d49a70')[int(abs(a) * 9) % 3], skip='b') for c, L9 in ((-d / 2 - .02, np.arange(-1.42, 1.43, .158)), (d / 2 + .02, [-1.42, -1.27, -.33, -.16, 0, .16, .33, 1.27, 1.42])) for a in L9]; [g.box(f(s * (w / 2 + .02), .42, c), (.05, 1.12, .11), ry, ('#c98d62', '#b87c54', '#d49a70')[int(abs(c) * 9) % 3], skip='b') for s in (-1, 1) for c in np.arange(-.92, .93, .153)]
    for a in (-.7, .7): g.box(f(a, 1.0, -d / 2 - .06), (.8, .34, .03), ry, '#ffdf9a', .85, skip='k' if 0 else ''); g.box(f(a, .95, -d / 2 - .07), (.92, .05, .05), ry, '#f4e6d8', skip='')
    for s in (-1, 1): q = f(s * 1.62, 0, d / 2 + .3); turn((q[0], 0, q[2]), [(.2, 0), (.26, .3), (.22, .32), (.001, .3)], 8, '#e8dccc'); bush(q[0], q[2], .3, '#4f9a62', s + 3, ('#ff9ab8', '#fff2e4'), 1., False); solid('c', q[0], q[2], .27)
    sbx(x, z, w + .1, d + .1, ry); USED.extend([(lambda q: (q[0], q[2]))(f(a, 0, c)) for a in (-1, 1) for c in (-.6, .8)])
def shop(x, z, ry):   # 매점: 나무 오두막 + 줄무늬 차양
    f = fr(x, z, ry); g.box(f(0, 0, 0), (2.5, .62, 1.6), ry, '#b8704a'); [g.box(f(-1.1 + i * .275, .04, .81), (.24, .54, .03), ry, ('#c98058', '#b06a46')[i % 2], skip='b') for i in range(9)]; g.box(f(0, .62, .62), (2.6, .07, .55), ry, '#f0dcc0', skip=''); g.box(f(0, .62, -.72), (2.5, 1.3, .16), ry, '#fff0d0', cells=None, em=.75); [g.box(f(s * 1.2, .62, -.05), (.12, 1.3, 1.5), ry, '#e8b888', skip='') for s in (-1, 1)]; g.box(f(0, 1.92, -.05), (2.9, .12, 1.95), ry, '#8f5238', skip='')
    n = 11; [(lambda a, b, c: (g.face([f(a, 1.52, 1.42), f(b, 1.52, 1.42), f(b, 1.92, .78), f(a, 1.92, .78)], tint=c), g.face([f(b, 1.52, 1.42), f(a, 1.52, 1.42), f(a, 1.92, .78), f(b, 1.92, .78)], tint=mul(c, .8), em=.4), turn(f((a + b) / 2, 1.49, 1.40), [(.001, 0), (.10, .06)], 5, c)))(-1.45 + 2.9 * i / n, -1.45 + 2.9 * (i + 1) / n, ('#fff4e4', '#e8604a')[i % 2]) for i in range(n)]
    g.box(f(0, 2.04, .62), (2.3, .44, .1), ry, '#e8743c', skip='', cells={'f': ('m_plaza_shop', 1.05)}); [g.box(f(-1.17 + i * .26, .62, -.815), (.24, 1.3, .03), ry, ('#c98058', '#b06a46')[i % 2], skip='b') for i in range(10)]; g.box(f(-.55, .82, -.84), (.7, .84, .03), ry, '#ffffff', skip='', cells={'k': ('m_post2', .7)}); R = random.Random(4); [turn(f(-.95 + i * .3, .69, .62 + (i % 2) * .12), [(.07, 0), (.08, .16), (.06, .24), (.001, .28)], 7, R.choice(['#e8503c', '#ffd24a', '#7ac08a', '#f29ab8'])) for i in range(7)]; [g.box(f(-.9 + i * .36, .72 + j * .36, -.62), (.3, .28, .12), ry, R.choice(['#e8503c', '#ffd24a', '#5aa9c8', '#7ac08a', '#f29ab8']), .3, skip='') for i in range(6) for j in range(3)]
    for i in range(4): blob(f(1.42, 1.2 + i * .0, .9), [(0, 0, 0, .16), (.1, .08, 0, .14), (-.09, .07, .03, .14), (0, .16, 0, .12)], ('#ffc4dc', '#c8e8ff', '#fff0b0')[i % 3], 0, 'flat') if i == 0 else None
    glow(f(0, 1.86, .3), (2.2, 1.0), '#ffcf90', 5); glow(f(0, 1.2, .95), (2.2, .9), '#ffcf90', 3, (math.sin(ry), math.cos(ry))); sbx(x, z, 2.6, 1.8, ry); USED.extend([(lambda q: (q[0], q[2]))(f(a, 0, c)) for a in (-.9, .9) for c in (-.4, .8)])
def booth(x, z, ry):   # 파란 지붕 안내소
    f = fr(x, z, ry); g.box(f(0, 0, 0), (1.5, .7, 1.2), ry, '#f2f0f6'); [g.box(f(a, .7, c), (.1, .95, .1), ry, '#f2f0f6') for a in (-.7, .7) for c in (-.55, .55)]; g.box(f(0, .72, 0), (1.3, .86, 1.0), ry, '#ffe6b4', .8, cells={'f': ('h_lobby', .95), 'k': ('h_lobby', .95), 'l': ('h_lobby', .9), 'r': ('h_lobby', .9)}); g.box(f(0, .30, 0), (1.53, .16, 1.23), ry, '#2f74d0', skip='b'); [g.box(f(0, .69, s * .66), (1.5, .05, .22), ry, '#e8dcd0', skip='') for s in (-1, 1)]; [g.box(f(a, .72, .52), (.04, .86, .03), ry, '#f2f0f6') for a in (-.2, .25)]; g.box(f(0, 1.65, 0), (1.9, .1, 1.6), ry, '#2f74d0', skip=''); turn(f(0, 1.75, 0), [(1.18, 0), (.8, .28), (.2, .5), (.001, .54)], 4, '#3f8ae0', ry + math.pi / 4, False, sq=(1, 1)); g.box(f(0, 1.34, .62), (1.3, .34, .06), ry, '#2a62c0', skip='', cells={'f': ('m_plaza_info', 1.)}); glow(f(0, 1.1, .75), (1.2, .7), '#ffe0b0', 3, (math.sin(ry), math.cos(ry))); sbx(x, z, 1.6, 1.3, ry); USED.append((x, z))
def bannerstand(x, z, ry): f = fr(x, z, ry); [g.box(f(s * 1.32, 0, 0), (.1, 2.1, .1), ry, '#d84a4a') for s in (-1, 1)]; [g.box(f(0, y, 0), (2.7, .08, .08), ry, '#d84a4a', skip='') for y in (.55, 2.0)]; [g.box(f(0, y, 0), (2.5, .62, .03), ry, '#d8324a', skip='', cells={'f': ('m_plaza_banner', .75), 'k': ('m_plaza_banner', .75)}) for y in (.66, 1.33)]; sbx(x, z, 2.8, .22, ry); USED.append((x, z))   # 빨간 현수막 게시대
def ringart(x, z, ry):   # 빨간 고리 조형물
    f = fr(x, z, ry); turn((x, 0, z), [(1.25, 0), (1.25, .2), (1.1, .3), (.001, .32)], 14, STONE)
    for a, b, c, r, tx, ty in ((-.42, .95, 0, .62, .2, 0), (.42, .86, .12, .52, -.35, .5), (.02, 1.72, -.05, .58, .1, -.4), (-.55, 1.98, .1, .38, .6, .3), (.62, 1.62, .0, .36, -.5, -.7)):
        n, m = 14, 6; V = []
        for i in range(n):
            t = i / n * 6.28319
            for j in range(m): p = j / m * 6.28319; q = r + math.cos(p) * r * .19; X, Yy, Zz = math.cos(t) * q, math.sin(t) * q, math.sin(p) * r * .19; Yy, Zz = Yy * math.cos(tx) - Zz * math.sin(tx), Yy * math.sin(tx) + Zz * math.cos(tx); X, Zz = X * math.cos(ty) + Zz * math.sin(ty), -X * math.sin(ty) + Zz * math.cos(ty); V.append(f(a + X, .15 + b + Yy, c + Zz))
        g.mesh(V, [[i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m] for i in range(n) for j in range(m)], '#ea3f3a', .10)
    solid('c', x, z, 1.25); USED.append((x, z)); [glow(f(s * 1.5, 1.6, 1.2), 1.2, '#ffb890', 1.6, None) for s in (-1, 1)]
def namestone(x, z, ry, t='선부광장'):   # 이름 새긴 큰 돌
    f = fr(x, z, ry); blob(f(0, .62, 0), [(0, 0, 0, .66), (-.62, -.05, 0, .60), (.62, -.08, 0, .58), (-1.05, -.2, .02, .42), (1.02, -.24, 0, .40), (.2, .3, -.05, .5), (-.35, .26, -.05, .48)], '#8c80aa', 2, 'flat', sy=1.); a, b = f(1.5, 0, .60), f(-1.5, 0, .60); F9 = Face((b[0], b[2]), (a[0], a[2])) if 0 else Face((a[0], a[2]), (b[0], b[2])); F9.text(t, F9.L / 2, .66, 1.9, .46, '#fff2d0', .85, .02, .06, 'BlackHanSans-Regular'); solid('path', [(lambda q: (q[0], q[2]))(f(s, 0, 0)) for s in (-.95, .95)], .62); USED.append((x, z)); glow(f(0, 1.2, 1.1), (2., .6), WARM, 2.4)
def letters(x, z, ry):   # 빛나는 큰 글자 「선부 ♥」(사진 찍는 곳)
    f = fr(x, z, ry); g.box(f(0, 0, 0), (4.5, .22, .8), ry, STONE); g.box(f(0, .05, .405), (4.3, .08, .02), ry, '#ffd08a', 1.2, skip='b'); [(lambda F9: F9.text('선부', x9, .22 + .72, 2.7, 1.42, '#fff4e0', .95, .0, .17, 'Cafe24Ssurround'))(Face((p9[0], p9[2]), (q9[0], q9[2]))) for p9, q9, x9 in ((f(2.25, 0, .1), f(-2.25, 0, .1), 1.55), (f(-2.25, 0, .1), f(2.25, 0, .1), 2.95))]; g.box(f(0, .05, -.405), (4.3, .08, .02), ry, '#ffd08a', 1.2, skip='')
    h = [(math.sin(t) ** 3 * .62, .92 + (.8125 * math.cos(t) - .3125 * math.cos(2 * t) - .125 * math.cos(3 * t) - .0625 * math.cos(4 * t)) * .66) for t in np.linspace(0, 6.28319, 21)[:-1]]; c = 1.42
    for o, s in ((.30, 1), (-.02, -1)): m = f(c, .95, o + .1 * s); [g.face([m, f(c + h[(i + s) % 20][0], h[(i + s) % 20][1], o)[0:3], f(c + h[i][0], h[i][1], o)] if s > 0 else [m, f(c + h[(i + 1) % 20][0], h[(i + 1) % 20][1], o), f(c + h[i][0], h[i][1], o)][::-1], tint='#ff5a78', em=1.0) for i in range(20)]
    for i in range(20): p, q = h[i], h[(i + 1) % 20]; g.face([f(c + q[0], q[1], .30), f(c + p[0], p[1], .30), f(c + p[0], p[1], -.02), f(c + q[0], q[1], -.02)][::-1], tint='#c83a5a', em=.3)
    glow(f(0, 1.0, .6), (4, 1.4), '#ffe0c0', 1.8, (math.sin(ry), math.cos(ry))); sbx(x, z, 4.5, .85, ry); USED.extend([(lambda q: (q[0], q[2]))(f(a, 0, 0)) for a in (-1.8, 0, 1.8)])
def playground(x, z, ry):   # 놀이터: 미끄럼 탑 두 개 + 그네 + 시소 + 흔들 동물
    f = fr(x, z, ry); xz = lambda a, c: (lambda q: (q[0], q[2]))(f(a, 0, c)); TC = ('#f28a3c', '#3aa89c')
    for s in (-1, 1):   # 탑: 아래로 지나갈 수 있음
        cx = s * 1.75; [(turn(f(cx + a, 0, c), [(.075, 0), (.075, 2.35), (.001, 2.4)], 6, '#f4c23c'), solid('c', *xz(cx + a, c), .1)) for a in (-.68, .68) for c in (-.68, .68)]; g.box(f(cx, 1.28, 0), (1.5, .1, 1.5), ry, '#e8dcf0', skip='', tints={'b': '#a898b8'}); turn(f(cx, 2.28, 0), [(1.18, 0), (1.12, .08), (.42, .62), (.001, .98)], 6 if s < 0 else 4, TC[(s + 1) // 2], ry + (0 if s < 0 else math.pi / 4), False); turn(f(cx, 2.27, 0), [(.001, .3), (1.16, 0)], 6 if s < 0 else 4, mul(TC[(s + 1) // 2], .8), ry + (0 if s < 0 else math.pi / 4), em=.25); octa(f(cx, 3.3, 0), .1, '#ffe08a', 1.2)
        [g.box(f(cx + a, 1.38, c), (w, .42, d), ry, ('#ff9fb4', '#8fd0f0')[(s + 1) // 2], skip='') for a, c, w, d in ((s * .7, 0, .05, 1.3), (0, -.7, 1.3, .05))]; octa(f(cx, 2.12, 0), .09, '#ffe4a4', 1.5); glow(f(cx, 1.98, 0), 1.2, WARM, 2.6)
    g.box(f(0, 1.28, 0), (2.05, .09, .72), ry, WOOD, skip=''); [pipe([f(-1.05, 1.72, c), f(0, 1.62, c), f(1.05, 1.72, c)], .03, 4, '#f4c23c', cap=False) for c in (-.36, .36)]; [pipe([f(a, 1.3, c), f(a, 1.66, c)], .016, 3, '#f4c23c', cap=False) for a in (-.6, -.2, .2, .6) for c in (-.36, .36)]
    for s, c1 in ((-1, '#ffcf3c'), (1, '#ff7f9c')):   # 미끄럼틀: 앞으로 내려옴
        cx = s * 1.75; P = [(.72, 1.30), (1.05, 1.22), (1.55, .82), (2.05, .42), (2.45, .22), (2.85, .18)]; sheet([[f(cx + a, y + b, c) for a, b in ((-.34, .20), (-.26, .02), (0, -.02), (.26, .02), (.34, .20))] for c, y in P[::-1]], c1, flip=False); sheet([[f(cx + a, y + b, c) for a, b in ((-.36, .20), (-.28, -.03), (0, -.07), (.28, -.03), (.36, .20))] for c, y in P[::-1]], mul(c1, .8), flip=True); sbx(*xz(cx, 1.85), .74, 2.2, ry); [pipe([f(cx + a, 0, 2.5), f(cx + a, .2, 2.5)], .04, 4, IRON, cap=False) for a in (-.24, .24)]
    for i in range(5): g.box(f(-1.75 - .78 - .11 * (4 - i), .2 + i * .24, 0), (.2, .06, .7), ry, WOOD, skip='')   # 계단
    sbx(*xz(-2.75, 0), .7, .8, ry); [pipe([f(-3.05, .1, c), f(-2.45, 1.4, c)], .03, 4, '#f4c23c', cap=False) for c in (-.36, .36)]
    f2 = lambda a, b, c: f(a + 5.3, b, c + .2)   # 그네
    for s in (-1, 1): [pipe([f2(s * 1.25, 0, c * .75), f2(s * 1.15, 2.1, 0)], .055, 5, '#3aa89c', cap=False) for c in (-1, 1)]
    pipe([f2(-1.25, 2.1, 0), f2(1.25, 2.1, 0)], .06, 6, '#f28a3c'); [(g.box(f2(a, .42 + abs(t) * .2, t), (.42, .05, .2), ry, '#4a3a6a', skip=''), [pipe([f2(a + e, 2.08, 0), f2(a + e, .45 + abs(t) * .2, t)], .012, 3, '#c8c4d8', cap=False) for e in (-.18, .18)]) for a, t in ((-.55, .18), (.55, -.32))]; sbx(*xz(5.3, .2), 2.6, 1.2, ry)
    f3 = lambda a, b, c: f(a - 5.2, b, c + .8); turn(f3(0, 0, 0), [(.22, 0), (.12, .38), (.001, .42)], 6, '#8a6ac8'); T0 = np.array(f3(-1.5, .22, 0)); T1 = np.array(f3(1.5, .66, 0)); pipe([T0, T1], .07, 5, '#ff7f9c'); [(octa(p + (0, .08, 0), .14, c, 0, .5), pipe([p + (0, .04, 0), p + (0, .3, 0)], .02, 4, IRON)) for p, c in ((T0 + (T1 - T0) * .06, '#ffcf3c'), (T0 + (T1 - T0) * .94, '#3aa89c'))]; sbx(*xz(-5.2, .8), 3.1, .34, ry)   # 시소
    for i, (a, c, c1) in enumerate(((-.0, 3.0, '#8fd0f0'), (-3.4, 3.0, '#ffb0c4'), (3.6, 3.1, '#ffd86a'))):   # 흔들 동물
        q = f(a, 0, c); turn(q, [(.16, 0), (.07, .04), (.11, .12), (.07, .2), (.11, .28), (.05, .32)], 7, '#9a98b8'); r2 = ry + (i - 1) * .6; h = fr(q[0], q[2], r2); blob(h(0, .52, 0), [(0, 0, 0, .2), (0, .02, -.18, .17), (0, .03, .16, .16)], c1, 1, 'flat'); blob(h(0, .78, .26), [(0, 0, 0, .15), (.09, .11, 0, .06), (-.09, .11, 0, .06), (0, -.02, .1, .08)], c1, 1, 'flat'); [octa(h(e, .82, .39), .022, '#2a2440') for e in (-.06, .06)]; solid('c', q[0], q[2], .26)
    USED.extend([xz(a, c) for a in (-6, -4.6, -3, -1.5, 0, 1.5, 3, 4.4, 6) for c in (-.8, 1, 2.6)])
def gym(x, z, ry, k):   # 운동 기구
    f = fr(x, z, ry); B, Y2 = '#4f9fe0', '#ffcf4a'; p = lambda P, r=.05, c=B: pipe([f(*q) for q in P], r, 5, c); w, d = 1.3, .7
    if k == 0: [p([(s * .5, 0, 0), (s * .5, 1.15, 0)]) for s in (-1, 1)]; p([(-.5, 1.12, 0), (.5, 1.12, 0)], .045, Y2); [(p([(s * .24, 1.1, .0), (s * .24, .22, .22 * s)], .035), g.box(f(s * .24, .17, .22 * s), (.16, .05, .36), ry, Y2, skip='')) for s in (-1, 1)]; p([(-.3, 1.12, 0), (-.3, 1.42, .2), (.3, 1.42, .2), (.3, 1.12, 0)], .03)   # 하늘 걷기
    if k == 1: [p([(a, 0, 0), (a, h, 0)], .055) for a, h in ((-.95, 1.55), (0, 1.9), (.95, 1.9))]; p([(-.95, 1.5, 0), (0, 1.5, 0)], .035, Y2); p([(0, 1.85, 0), (.95, 1.85, 0)], .035, Y2); w = 2.1; d = .24   # 철봉
    if k == 2: p([(0, 0, 0), (0, 1.2, 0)], .06); [(turn(f(math.cos(t) * .5, 0, math.sin(t) * .5), [(.06, 0), (.06, .12), (.24, .14), (.24, .19), (.001, .2)], 9, Y2)) for t in (.5, 2.6, 4.7)]; turn(f(0, 1.1, 0), [(.03, 0), (.32, .02), (.32, .06), (.03, .08)], 9, B); w = d = 1.4   # 허리 돌리기
    if k == 3: g.box(f(0, .42, 0), (.5, .08, 1.5), ry, Y2, skip=''); [p([(s * .2, 0, c), (s * .2, .42, c)], .04) for s in (-1, 1) for c in (-.6, .6)]; p([(-.3, .3, .72), (-.3, .62, .8), (.3, .62, .8), (.3, .3, .72)], .035); w, d = .7, 1.7   # 윗몸 일으키기
    if k == 4: [p([(s * .62, 0, 0), (s * .62, 1.7, 0)], .055) for s in (-1, 1)]; p([(-.62, 1.65, 0), (.62, 1.65, 0)], .05); [(turn(f(s * .3, .85, 0), [(.001, -.02), (.26, 0), (.26, .06), (.001, .08)], 10, Y2), octa(f(s * .3, .93, 0), .07, B)) for s in (-1, 1)]; d = .6   # 어깨 돌리기
    sbx(x, z, w, d, ry); USED.append((x, z))
def hoop(x, z, ry):   # 농구대
    f = fr(x, z, ry); pipe([f(0, 0, -.55), f(0, 1.7, -.55), f(0, 2.15, -.1)], [.09, .08, .07], 6, '#5a78c8'); g.box(f(0, .0, -.55), (.42, .5, .42), ry, '#ff9a4a'); g.box(f(0, 1.85, .0), (1.25, .85, .06), ry, '#f6f2fa', skip=''); [g.box(f(a, y, .035), s, ry, '#ea4a4a') for a, y, s in ((0, 1.98, (.42, .035, .01)), (0, 2.26, (.42, .035, .01)), (-.2, 1.98, (.035, .3, .01)), (.2, 1.98, (.035, .3, .01)))]; c = f(0, 1.95, .33); n = 12; sheet([[(c[0] + math.cos(t) * r, c[1] + y, c[2] - math.sin(t) * r) for t in np.linspace(0, 6.28319, n + 1)] for r, y in ((.26, -.02), (.28, .02), (.22, .02))], '#ff6a3c', em=.2)
    for i in range(8): t = i * .7854; pipe([(c[0] + math.cos(t) * .24, c[1], c[2] - math.sin(t) * .24), (c[0] + math.cos(t + .4) * .15, c[1] - .34, c[2] - math.sin(t + .4) * .15)], .008, 3, '#f6f2fa', cap=False)
    sbx(*[f(0, 0, -.55)[i] for i in (0, 2)], .46, .46, ry); USED.append((x, z))
def maze(P, ang, cw, seed, gates=6, w=.52, h=.78, hole=()):   # 생울타리 미로: 막다른 곳 없음(막힌 칸마다 벽 하나를 틈). 돌려줌 = 가운데 빈터
    R = random.Random(seed); c0 = P.centroid; K, S = math.cos(ang), math.sin(ang); W3 = lambda a, b: (c0.x + a * K + b * S, c0.y - a * S + b * K); N = 9; ok_ = {(i, j) for i in range(-N, N) for j in range(-N, N) if P.contains(Polygon([W3((i + a) * cw, (j + b) * cw) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]))}
    nb = lambda q: [(q[0] + a, q[1] + b) for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1)) if (q[0] + a, q[1] + b) in ok_]; ctr = min(ok_, key=lambda q: math.hypot(q[0] + .5, q[1] + .5)); comp = set(); st = [ctr]
    while st: q = st.pop(); q not in comp and (comp.add(q), st.extend(nb(q)))
    ok_ = comp; link = set(); E = lambda a, b: (min(a, b), max(a, b)); seen = {ctr}; st = [ctr]
    while st:
        q = st[-1]; o = [v for v in nb(q) if v not in seen]
        if not o: st.pop(); continue
        v = R.choice(o); link.add(E(q, v)); seen.add(v); st.append(v)
    big_ = [q for q in ((ctr[0] + a, ctr[1] + b) for a in (0, -1) for b in (0, -1)) if q in ok_]; [link.add(E(a, b)) for a in big_ for b in nb(a) if b in big_]   # 가운데 빈터 2×2
    rim = sorted({(q, d) for q in ok_ for d in ((1, 0), (0, 1), (-1, 0), (0, -1)) if (q[0] + d[0], q[1] + d[1]) not in ok_}, key=lambda e: math.atan2(e[0][1] + .5 + e[1][1] * .5, e[0][0] + .5 + e[1][0] * .5)); gate_ = {rim[int((i + .5) * len(rim) / gates)] for i in range(gates)}; deg = lambda q: sum(E(q, v) in link for v in nb(q)) + sum((q, d) in gate_ for d in ((1, 0), (0, 1), (-1, 0), (0, -1)))
    for q in sorted(ok_):   # 막다른 칸 틔우기
        while deg(q) < 2: v = R.choice([v for v in nb(q) if E(q, v) not in link] or [None]); (v and link.add(E(q, v))); v or gate_.add(next((q, d) for d in ((1, 0), (0, 1), (-1, 0), (0, -1)) if (q[0] + d[0], q[1] + d[1]) not in ok_ and (q, d) not in gate_))
    H_, V_ = {}, {}   # 벽 조각을 줄마다 이어 붙임
    for q in ok_:
        for d in ((1, 0), (0, 1), (-1, 0), (0, -1)):
            v = (q[0] + d[0], q[1] + d[1]); open_ = E(q, v) in link if v in ok_ else (q, d) in gate_
            if not open_: (V_.setdefault(q[0] + (d[0] > 0), set()).add(q[1]) if d[0] else H_.setdefault(q[1] + (d[1] > 0), set()).add(q[0]))
    n = 0
    for D3, sw in ((V_, 1), (H_, 0)):
        for k, s in D3.items():
            s = sorted(s); run_ = [[s[0], s[0]]]
            for v in s[1:]: run_[-1].__setitem__(1, v) if v == run_[-1][1] + 1 else run_.append([v, v])
            for a, b in run_: p, q = (W3(k * cw, a * cw), W3(k * cw, (b + 1) * cw)) if sw else (W3(a * cw, k * cw), W3((b + 1) * cw, k * cw)); n += 1; hedge(LineString([p, q]), w, h, tn(R.choice(['#4f9464', '#478a68', '#569a5e'])), n, .6, ('#ff9ab8', '#fff0f4') if n % 3 == 0 else None)
    USED.extend([W3((q[0] + .5) * cw, (q[1] + .5) * cw) for q in ok_]); q = W3(ctr[0] * cw, ctr[1] * cw); return q, len(ok_), unary_union([Polygon([W3((i + a) * cw, (j + b) * cw) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]) for i, j in ok_])

_p2 = __import__('shapely.prepared', fromlist=['prep']).prep
# ── ⑤ 땅: 공개 지도의 산책로를 그대로 폭만 줘서 깖 ──
_q = disc(PC, 34, 48).difference(big.buffer(1.97)); PKI = max(getattr(_q, 'geoms', [_q]), key=lambda v: v.area)   # 보도 안쪽 공원 땅
FOOT = [LineString(q['p']) for q in D['foot'] if disc(PC, 38.6).contains(LineString(q['p'])) and LineString(q['p']).intersects(PKI)]; rad = lambda p: math.dist(p, PC) / .15
C1 = wp(897, 667); C1R = 12.7   # 가운데 마당
def pwid(l): r = [rad(c) for c in l.coords]; return 2.1 if l.length > 30 else 2.5 if max(r) > 176 and max(r) - min(r) > 8 else 1.5 if l.length < 14 and l.is_ring else 1.75
er = lambda a: (lambda q: rad((lambda c: (c.x, c.y))(getattr(q, 'geoms', [q])[0])))(PKI.exterior.intersection(LineString([pol(a, 120), pol(a, 260)]))); pe = lambda a, d: pol(a, er(a) - d / .15)   # 공원 가장자리(완전한 원이 아님)에서 d 만큼 안쪽
def _ent(p):   # 어귀: 산책로가 공원 가장자리를 넘는 곳. (안쪽 끝, 찻길 쪽 끝)
    l, q = min(((l, q) for l in FOOT for q in [l.intersection(PKI.exterior)] if not q.is_empty), key=lambda v: v[1].distance(Point(p))); q = min(getattr(q, 'geoms', [q]), key=lambda v: v.distance(Point(p))); t = l.project(q); a, b = l.interpolate(max(0, t - .3)), l.interpolate(min(l.length, t + .3)); u = dirv((a.x, a.y), (b.x, b.y)); s = 1 if (q.x - PC[0]) * u[0] + (q.y - PC[1]) * u[1] > 0 else -1; return (q.x - u[0] * s * 2.6, q.y - u[1] * s * 2.6), (q.x + u[0] * s * 2.0, q.y + u[1] * s * 2.0)
ENT = {k: _ent(wp(*q)) for k, q in {'N': (903, 480), 'NE': (1040, 535), 'E': (1101, 682), 'SE': (1038, 824), 'S': (884, 886), 'SW': (735, 828), 'W': (686, 664), 'NW': (745, 538)}.items()}; ENT['W'] = (wp(710, 664), wp(680, 664))
GATE = unary_union([LineString(v).buffer(1.75, cap_style=2) for v in ENT.values()] + [l.intersection(PKI.exterior.buffer(1.5)).buffer(1.3) for l in FOOT])   # 어귀: 울타리를 비움
ROSE = LineString([wp(953, 776), wp(938, 786), wp(921, 803), wp(903, 825)]); XPATH = [ROSE, LineString([wp(769, 669), wp(790, 630), wp(799, 593)])]   # 지도에 없는 샛길(장미 아치길·뮬리길)
PW = [(l, pwid(l)) for l in FOOT] + [(l, 1.6) for l in XPATH]; PATHS = unary_union([l.buffer(w / 2, join_style=1) for l, w in PW]).buffer(.35).buffer(-.35); PATHE = PATHS.buffer(.18).intersection(PKI)
SC = wp(887, 833); SEP, EP = wp(1036, 824), wp(1093, 679); COURT = (pol(247.5, 185), math.radians(247.5)); BADM = (pol(291, 178), math.radians(291)); PLAYC = pol(68, 167.5); STG = pe(206.5, 1.55); SR = (3.45, 5.05); PAV = wp(800, 671); FTN = wp(872.5, 610.9)
rot = lambda P, c, t: __import__('shapely.affinity', fromlist=['a']).rotate(P, t, origin=c, use_radians=True); rect = lambda c, w, h, t: rot(sbox(c[0] - w / 2, c[1] - h / 2, c[0] + w / 2, c[1] + h / 2), c, t); ell = lambda c, a, b, t=0: rot(__import__('shapely.affinity', fromlist=['a']).scale(disc(c, 1, 10), a, b), c, t)
to0 = lambda p: math.atan2(PC[0] - p[0], PC[1] - p[1])   # 가운데를 바라보는 ry
PLAYP = unary_union([ell(PLAYC, 7.4, 2.75, math.radians(68)), ell(pol(56, 165), 2.9, 2.4), ell(pol(80, 168), 2.9, 2.4)]).intersection(PKI.buffer(-1.15)).difference(PATHS.buffer(.3)); GYMP = ell(pol(109.2, 176), 5.4, 2.7, math.radians(109)).intersection(PKI.buffer(-1.15)).difference(PATHS.buffer(.25))
BLUSH, CREAM, MAUVE = (.90, .72, .77), (.98, .86, .84), (.74, .63, .84)
STN = [(*wp(878, 705.7), 0, 1), (*wp(968, 575.5), math.pi, 2), (*wp(973, 709), face_to(wp(973, 709), wp(992, 712.4)), 3)]; HOLES = [sthole(*q[:3]) for q in STN]; WRK = (*wp(985.5, 817.5), face_to(wp(985.5, 817.5), SEP))
@ground
def _lawn():
    R = random.Random(12); PUT('g_grass', PKI, (.86, 1.10, .92))
    for i in range(46): p = pol(R.uniform(0, 360), R.uniform(95, 190)); PUT('g_grass', ell(p, R.uniform(1.6, 3.6), R.uniform(1.1, 2.1), R.random() * 3).intersection(PKI), ((1.28, 1.16, .72), (1.05, 1.16, .80), (.70, 1.0, .90))[i % 3])
    PUT('g_brick', PATHE, (1.12, .98, 1.02)); PUT('g_pave', PATHS.intersection(PKI), BLUSH)
    # 가운데 마당: 시계탑을 둘러싼 동심원
    PUT('g_pave', disc(C1, C1R + .3, 24), CREAM); PUT('g_brick', ring(C1, C1R - .1, C1R + .32, 24), (1.2, 1.0, 1.0))
    for i, (a, b, k, t) in enumerate(((10.6, 12.3, 'g_pave', BLUSH), (9.9, 10.2, 'g_brick', (1.2, .95, .95)), (7.6, 9.1, 'g_pave', MAUVE), (6.4, 6.65, 'g_brick', (1.2, .95, .95)), (4.4, 5.7, 'g_pave', BLUSH), (2.5, 3.5, 'g_pave', MAUVE), (2.2, 2.42, 'g_brick', (1.3, 1., .95)))): PUT(k, ring(C1, a, b, 20), t)
    for i in range(16): a = i * math.pi / 8; PUT('g_brick', LineString([(C1[0] + math.cos(a) * r, C1[1] + math.sin(a) * r) for r in (3.5, 12.4)]).buffer(.09), (1.2, .96, .96))
    for i in range(16): a = (i + .5) * math.pi / 8; d = lambda r: (C1[0] + math.cos(a) * r, C1[1] + math.sin(a) * r); PUT('g_brick', ell(d(8.25), 1.95, .86, a), (1.3, 1.1, 1.05)); PUT('g_pave', ell(d(8.25), 1.8, .72, a), ((.92, .50, .60), (.52, .78, .82))[i % 2]); PUT('g_pave', ell(d(4.6), 1.15, .50, a), ((1.08, .82, .48), (.72, .56, .86))[i % 2])
    PUT('g_conc', disc(FTN, 4.35, 16), (.86, .96, 1.14)); PUT('g_brick', ring(FTN, 4.1, 4.4, 16), (1.25, 1.1, 1.15)); PUT('g_pave', ring(FTN, 2.2, 3.2, 14), (.84, .98, 1.22)); PUT('g_pave', disc(FTN, .8), (.84, .98, 1.22))
    # 정자·전나무·무대·탁자 마당
    PUT('g_brick', disc(PAV, 3.0), (1.1, .92, .94)); PUT('g_pave', disc(PAV, 2.75), CREAM); PUT('g_brick', disc(SC, 2.75), (1.15, .98, 1.)); PUT('g_pave', disc(SC, 2.5), BLUSH)
    a = to0(STG); a = math.atan2(math.cos(a), math.sin(a)); PUT('g_brick', wedge(STG, 0, 6.2, a - 1.24, a + 1.24).buffer(.16).intersection(PKI.buffer(-.9)), (1.15, .98, 1.)); PUT('g_pave', wedge(STG, 0, 6.2, a - 1.24, a + 1.24).intersection(PKI.buffer(-1.)), MAUVE); [PUT('hole', q, over=True) for q in HOLES]
    PUT('g_pave', ell(wp(978, 741), 3.6, 3.0).union(rect(wp(985, 712), 4, 3.4, .1)), CREAM); PUT('g_pave', rect(wp(928, 551), 6.0, 3.6, .16), MAUVE); PUT('g_pave', rect(wp(968, 556), 2.6, 3.4, 0), CREAM)
    # 어귀 마당: 남동쪽은 부채꼴 동심원, 동쪽은 넓은 앞마당
    for k, (a, b) in ENT.items(): c = (a[0] * .5 + b[0] * .5, a[1] * .5 + b[1] * .5); PUT('g_brick', disc(c, 2.9), (1.14, .98, 1.), over=True); PUT('g_pave', disc(c, 2.65), BLUSH, over=True)
    for i in range(9, 0, -1): PUT('g_pave' if i % 2 else 'g_brick', disc(SEP, i * .56, 20), (CREAM, BLUSH, MAUVE)[i % 3] if i % 2 else (1.2, 1.02, 1.05), over=True)
    PUT('g_brick', ell(EP, 4.9, 4.2), (1.15, .98, 1.), over=True); PUT('g_pave', ell(EP, 4.65, 3.95), CREAM, over=True); PUT('g_pave', ring(EP, 1.7, 2.6), MAUVE, over=True)
    for k in ('SE', 'E', 'S', 'N', 'W', 'NE', 'NW', 'SW'):   # 어귀마다 노란 점자블록 한 줄
        a, b = ENT[k]; c = SEP if k == 'SE' else EP if k == 'E' else a; PUT('g_tact', LineString([b, c]).buffer(.16, cap_style=2), (1, 1, 1), over=True); PUT('g_tact', rect(c, .66, .66, math.atan2(c[1] - b[1], c[0] - b[0])), (1, 1, 1), over=True)
    # 놀이터(폭신한 바닥)·운동 마당·농구장·배드민턴장
    PUT('g_conc', PLAYP.buffer(.2), (1.5, 1.2, .95)); PUT('g_conc', PLAYP, (.62, 1.25, 1.12)); [PUT('g_conc', ell(pol(68 + b, 163 + (i % 2) * 9), 1.5, 1.15).intersection(PLAYP), c) for i, (b, c) in enumerate(((-13, (1.55, .92, .55)), (0, (1.6, 1.3, .55)), (12, (1.5, .72, .88))))]; PUT('g_conc', GYMP, (1.42, .98, .70))
    c, t = COURT; PUT('g_conc', rect(c, 5.4, 4.7, t).intersection(PKI), (.50, .86, 1.2)); PUT('g_conc', rect(c, 5.9, 5.1, t).difference(rect(c, 5.4, 4.7, t)).intersection(PKI), (1.4, .8, .62)); PUT('g_conc', rect(BADM[0], 5.6, 3.3, BADM[1]).intersection(PKI), (.52, 1.05, .82))
def pline(P, w=.06, col='#fbf4ee', y=.013): lay('paint', LineString(P).buffer(w / 2, cap_style=2, join_style=2), y, col)
@ground
def _lines():   # 경기장 선·바닥 놀이
    c, t = COURT; q = lambda a, b: (c[0] + a * math.cos(t) - b * math.sin(t), c[1] + a * math.sin(t) + b * math.cos(t))   # b- = 바깥쪽(골대)
    e = lambda pts: pline([q(*p) for p in pts]); e([(-2.6, -2.2), (2.6, -2.2), (2.6, 2.2), (-2.6, 2.2), (-2.6, -2.2)]); e([(-.75, -2.2), (-.75, -.35), (.75, -.35), (.75, -2.2)]); e([(math.cos(a) * .75, -.35 + math.sin(a) * .75) for a in np.linspace(0, math.pi, 12)]); e([(math.cos(a) * 2.2, -1.6 + math.sin(a) * 2.5) for a in np.linspace(-.24, math.pi + .24, 20)]); e([(math.cos(a) * .7, 2.2 - math.sin(a) * .7) for a in np.linspace(0, math.pi, 10)])
    c2, t2 = BADM; q2 = lambda a, b: (c2[0] + a * math.cos(t2) - b * math.sin(t2), c2[1] + a * math.sin(t2) + b * math.cos(t2)); [pline([q2(*p) for p in P]) for P in ([(-2.4, -1.2), (2.4, -1.2), (2.4, 1.2), (-2.4, 1.2), (-2.4, -1.2)], [(-2.4, -.95), (2.4, -.95)], [(-2.4, .95), (2.4, .95)], [(-.75, -1.2), (-.75, 1.2)], [(.75, -1.2), (.75, 1.2)], [(-2.4, 0), (-.75, 0)], [(.75, 0), (2.4, 0)])]
    p0 = wp(915, 733); [(lay('paint', rect((p0[0] + a, p0[1] - b), .5, .5, 0), .012, '#4a3f6a'), lay('paint', rect((p0[0] + a, p0[1] - b), .43, .43, 0), .013, col)) for a, b, col in ((0, 0, '#ff9fb8'), (0, .52, '#ffd86a'), (-.27, 1.04, '#8fd8c8'), (.27, 1.04, '#8fc8f0'), (0, 1.56, '#ffb48a'), (-.27, 2.08, '#c8a8f0'), (.27, 2.08, '#ff9fb8'), (0, 2.6, '#ffd86a'))]   # 사방치기

# ── ⑥ 배치 ──
SPOTS = []
def on(l, step, off, f, start=.8, end=.5, alt=False):   # 길을 따라 놓기. f(자리, 길 쪽을 보는 ry, 차례)
    t, k = start, 0
    while t < l.length - end: p, q = l.interpolate(t), l.interpolate(min(l.length, t + .1)); u = dirv((p.x, p.y), (q.x, q.y)); s = -1 if alt and k % 2 else 1; e = (p.x - u[1] * off * s, p.y + u[0] * off * s); f(e, face_to(e, (p.x, p.y)), k); t += step; k += 1
OUT, INN = [max((l for l in FOOT if l.length > 60), key=k) for k in (lambda l: l.length, lambda l: -l.length)]
_in = _p2(PKI.buffer(-.8)); __import__('shapely').prepare(PATHS); fine = lambda p, r=.3, m=1.: (lambda q: _in.contains(q) and not PATHS.dwithin(q, r) and clear(p, m) and not any(z.contains(q) for z in KEEP))(Point(p))
GAPS = [pe(a, .4) for a in (24, 59, 118, 160, 196, 236, 283, 349.5)]; _SH = []; _BB = []
def room(p, r, hi=1.1):   # p 에 반지름 r 짜리를 세워도 둘레에 사람이 지나갈 틈(1.1)이 남나
    from shapely import box as bx
    for q in g.solid[len(_SH):]: k = q[0]; h = Polygon(q[1]).buffer(0) if k == 'poly' else Point(q[1], q[2]).buffer(q[3], 6) if k == 'c' else LineString([q[1], q[2]]).buffer(q[3], 4) if k == 'line' else LineString(q[1]).buffer(q[2], 4); _SH.append(h); _BB.append(h.bounds)
    d = r + hi; B = np.array(_BB); return not any(_SH[i].distance(Point(p)) < d for i in np.flatnonzero((B[:, 0] < p[0] + d) & (B[:, 2] > p[0] - d) & (B[:, 1] < p[1] + d) & (B[:, 3] > p[1] - d)))
def _short(q): e = PATHS.boundary.interpolate(PATHS.boundary.project(Point(q))); return LineString([q, (e.x, e.y)])
KEEP = [disc(p, 1.5) for p in GAPS] + [_short(p).buffer(.8) for p in GAPS] + [q.buffer(.85) for q in HOLES] + [disc(C1, C1R + .4), disc(FTN, 4.3), disc(STG, 6.2), PLAYP.buffer(.3), GYMP.buffer(.3), rect(COURT[0], 6, 5.4, COURT[1]), rect(BADM[0], 5.7, 3.4, BADM[1]), GATE.buffer(.6), disc(SEP, 5), ell(EP, 5, 4.3), disc(SC, 2.6), ell(wp(978, 741), 3.4, 2.9), rect(wp(968, 556), 2.6, 3.4, 0), rect(wp(928, 551), 6., 3.6, .16)]
@props
def _big():
    clocktower(*C1); arcw(C1, 1.40, 2.02, 0, 6.28319, 0, .16, '#7a5a4a', '#b8aac8', .4, False); curb(disc(C1, 2.06, 12), .18, .24); [mum(C1[0] + math.cos(i * .3307 + (i % 2) * .05) * (1.62, 1.86)[i % 2], C1[1] + math.sin(i * .3307) * (1.62, 1.86)[i % 2], .17, ('#ffd24a', '#f29ac8', '#fff2e4', '#b88ae8', '#ff9a5a')[i % 5], i) for i in range(19)]; solid('c', *C1, 2.16); [footlight(C1[0] + math.cos(i * .7854 + .39) * 2.32, C1[1] + math.sin(i * .7854 + .39) * 2.32) for i in range(8)]; [glow((C1[0] + math.cos(i * 1.5708) * 2.9, 1.5, C1[1] + math.sin(i * 1.5708) * 2.9), 1.8, WARM, 1.5) for i in range(4)]; fountain(*FTN); pavilion(*PAV); fir(*SC, k=.86, block=False); arcw(SC, 1.02, 1.3, 0, 6.28319, 0, .34, STONE, block=False); solid('c', *SC, 1.28); USED.append(SC)
    [station(*q) for q in STN]; works(*WRK); KEEP.append(rect(WRK[:2], 4.2, 5.8, -WRK[2]))
    f = stage(*STG, to0(STG)); seats(*STG, to0(STG), SR); playground(*PLAYC, to0(PLAYC)); toilet(*wp(1040, 756), to0(wp(1040, 756))); toilet(*pol(321, 174), to0(pol(321, 174)))
    shop(*wp(994, 746), face_to(wp(994, 746), wp(960, 735))); [table(*wp(x, y), i, c, o) for i, (x, y, c, o) in enumerate(((974, 731, '#ff9a8a', 1), (962, 744, '#8fd0ec', 0), (977, 752, '#ffd27a', 1)))]
    letters(*wp(960, 676), face_to(wp(960, 676), C1)); ringart(*pol(162, 186), to0(pol(162, 186))); namestone(*pe(178.2, 1.9), face_to(pe(178.2, 1.9), pol(184.5, 236))); booth(*wp(1092, 706), face_to(wp(1092, 706), wp(1090, 680))); bannerstand(*wp(1066, 697), face_to(wp(1066, 697), wp(1080, 672))); pergola(*wp(928, 551), -.16)
    [gym(*pol(100.6 + i * 4.3, (168, 184)[i % 2]), to0(pol(100.6 + i * 4.3, 176)), (0, 1, 3, 4, 2)[i]) for i in range(5)]; c, t = COURT; h = (c[0] + 1.75 * math.sin(t), c[1] - 1.75 * math.cos(t)); hoop(*h, face_to(h, c)); c, t = BADM; n = [(c[0] - s * 1.45 * math.sin(t), c[1] + s * 1.45 * math.cos(t)) for s in (-1, 1)]; [turn((p[0], 0, p[1]), [(.16, 0), (.05, .06), (.04, 1.02), (.001, 1.06)], 6, '#ffcf4a') for p in n]; m = ((n[0][0] + n[1][0]) / 2, (n[0][1] + n[1][1]) / 2); g.box((m[0], .52, m[1]), (2.86, .46, .02), yaw(dirv(*n)), '#d8e4ee', skip=''); g.box((m[0], .96, m[1]), (2.86, .06, .035), yaw(dirv(*n)), '#ffffff', skip=''); solid('line', *n, .07); USED.extend(n + [m])
    panel(*wp(1078, 662), face_to(wp(1078, 662), wp(1096, 690)), 'm_plaza_map', 1.6, 1.06); panel(*pe(188.8, 1.9), face_to(pe(188.8, 1.9), pe(182, 3)), 'm_plaza_map', 1.6, 1.06)
    for a, k in ((62, 0), (118, 1), (207, 2), (298, 3)): q = (C1[0] + math.sin(math.radians(a)) * 11.4, C1[1] - math.cos(math.radians(a)) * 11.4); T = [(STG, 0), (PLAYC, 1), (wp(968, 575), 2), (wp(836, 779), 3), (wp(925, 800), 4), (wp(1040, 756), 5)]; signpost(*q, [(face_to(q, p) - math.pi / 2, n) for p, n in T[k:] + T[:k]][:4])
@props
def _maze():
    P = Polygon([wp(*q) for q in ((813, 699), (843, 738), (872, 759), (891, 769), (886, 826), (837, 819), (799, 799), (768, 770), (808, 693))]).difference(PATHS.buffer(.35)).difference(disc(SC, 3.0)); P = max(getattr(P, 'geoms', [P]), key=lambda v: v.area); (q, n, Z) = maze(P, -.62, 1.86, 5, 7); lamp2(*q, .4); KEEP.append(Z.buffer(.5)); MZ.append(Z); print('미로 칸', n)
    p = wp(829, 734); panel(*p, face_to(p, wp(845, 715)), 'm_plaza_maze', 1.5, .4, .95)
MZ = []
@props
def _rose():
    L = ROSE.length; [(lambda t: (lambda p, q: rosearch((p.x, p.y), dirv((p.x, p.y), (q.x, q.y)), seed=i))(ROSE.interpolate(t), ROSE.interpolate(t + .1)))(1.1 + i * 1.66) for i in range(int((L - 1.2) / 1.66) + 1)]; on(ROSE, 1.3, 1.72, lambda e, a, k: fine(e, .2, .8) and bush(*e, .42, '#458a60', k, ('#ff6a8a', '#ffd0dc', '#fff4f0')), alt=False); on(ROSE, 1.3, -1.72, lambda e, a, k: fine(e, .2, .8) and bush(*e, .42, '#458a60', k + 50, ('#ff6a8a', '#ffb0c4', '#fff4f0'))); p = wp(945, 769 + 14); panel(*wp(957, 786), face_to(wp(957, 786), wp(957, 772)), 'm_plaza_rose', 1.4, .36, .95)
@props
def _hills():   # 못 올라가는 둔덕 + 소나무
    W1 = Polygon([wp(*q) for q in ((688, 653), (690, 636), (699, 629), (725, 637), (769, 669), (720, 688), (697, 693), (689, 690), (686, 681))]).difference(PATHS.buffer(.42)).intersection(sbox(*wp(714, 600), *wp(780, 720))); W1 = max(getattr(W1, 'geoms', [W1]), key=lambda v: v.area).buffer(-.5).buffer(.5); H1 = [(W1, 1.0, ((.35, .1), (-.9, -.4), (1.9, .5), (-1.9, .6))), (ell(pol(338.5, 171.5), 3.2, 1.55, math.radians(338.5)), 1.0, ((0, 0), (-1.6, .2), (1.5, -.3), (-.8, .6), (2.3, .1))), (ell(pol(34, 165), 2.9, 1.6, math.radians(34)), .95, ((0, .3), (1.4, -.2), (-1.4, .1), (.4, -.8))), (ell(wp(991, 623), 2.2, 1.2, .55), .7, ((0, 0), (1., -.2))), (ell(pol(128.6, 172), 2.3, 1.5, 2.24), .85, ((0, 0), (1.1, .3), (-1.1, -.2)))]
    for i, (P, h, T) in enumerate(H1):
        P = P.intersection(PKI.buffer(-1.05)).difference(PATHS.buffer(.45)).difference(GATE.buffer(.7)).buffer(-.4).buffer(.4); P = max(getattr(P, 'geoms', [P]), key=lambda v: v.area); yy = mound(P, h); c = P.centroid; KEEP.append(P.buffer(.7)); a = math.atan2(PC[1] - c.y, PC[0] - c.x) + math.pi / 2
        for j, (x, z) in enumerate(T): p = (c.x + x * math.cos(a) - z * math.sin(a), c.y + x * math.sin(a) + z * math.cos(a)); P.contains(Point(p)) and pine_tall(*p, 1.0 + .12 * ((j * 7 + i) % 3), i * 9 + j, yy(*p), False)
        for j in range(6): t = (j + .4) / 6; e = P.exterior.interpolate(t, True); q = (c.x + (e.x - c.x) * .88, c.y + (e.y - c.y) * .88); (tuss(*q, .72, 8, REED, i * 9 + j, cell='flat', th=.055) if j % 2 else blob((q[0], .14, q[1]), [(0, 0, 0, .26), (.2, .02, .05, .2), (-.18, 0, .06, .2), (0, .1, -.14, .19)], tn(('#4a9270', '#e89a4a', '#d8748c')[(i + j) % 3]), 1, LF, .9, .8))
@props
def _muhly():   # 핑크뮬리 정원
    Q = Polygon([wp(*q) for q in ((765, 594), (799, 593), (820, 622), (813, 645), (795, 648), (780, 658), (769, 669), (763, 633))]).difference(PATHS.buffer(.4)).difference(disc(PAV, 4.7)); [muhly(p.buffer(-.15).buffer(.1), i, 30) for i, p in enumerate(getattr(Q, 'geoms', [Q])) if p.area > 2]; KEEP.extend([p.buffer(.4) for p in getattr(Q, 'geoms', [Q])])
@props
def _edge():   # 둘레: 화강암 턱은 street.py, 그 안에 둥근 생울타리. 어귀 여덟 곳 + 사이마다 개구멍
    L = PKI.buffer(-.36).exterior; gaps = [disc(p, .95) for p in GAPS] + [disc(STG, 2.6), ell(EP, 3.4, 3.4), disc(SEP, 3.2)]; E = L.difference(GATE).difference(unary_union(gaps)); E = linemerge(E) if E.geom_type != 'LineString' else E
    for i, s in enumerate(getattr(E, 'geoms', [E])): hedge(s, .66, .66, tn(('#4f9464', '#5f9a56', '#478a6c', '#6a9a54')[i % 4]), i, .6, (None, ('#ff8fae', '#fff0f4'), None)[i % 3])
    R = random.Random(5); I2 = PKI.buffer(-1.12).exterior
    for i in range(int(I2.length / .82)):   # 안쪽: 갈색 겨울 관목 띠·국화 띠가 군데군데
        p = I2.interpolate(i * .82); a = math.degrees(math.atan2(p.x - PC[0], PC[1] - p.y)) % 360; b = int(a / 11.25)
        if b % 4 in (1, 2) and fine((p.x, p.y), .25, .6): ((tuss(p.x, p.y, R.uniform(.6, .8), 9, RUS, i, cell='flat', th=.06), solid('c', p.x, p.y, .3)) if b % 8 < 4 else (mum(p.x, p.y, R.uniform(.26, .34), ('#ffd24a', '#f29ac8', '#fff2e4', '#b88ae8')[i % 4], i), solid('c', p.x, p.y, .28), USED.append((p.x, p.y))))
    O2 = PKI.buffer(.34).exterior
    for i in range(int(O2.length / 1.15)):   # 바깥쪽: 흰 말뚝과 낮은 나무 난간이 번갈아
        p = O2.interpolate(i * 1.15); q = O2.interpolate(((i + 1) * 1.15) % O2.length); a = math.degrees(math.atan2(p.x - PC[0], PC[1] - p.y)) % 360; b = int(a / 22.5)
        if GATE.buffer(.3).contains(Point(p)) or GATE.buffer(.3).contains(Point(q)) or any(z.buffer(.4).contains(p) or z.buffer(.4).contains(q) for z in gaps) or big.distance(p) < 1.0: continue
        (wrail((p.x, p.y), (q.x, q.y)) if b % 4 == 2 else stake(p.x, p.y) if b % 2 else None)
    for a in (15, 33, 60, 81, 106, 127, 150, 170, 196, 214, 240, 260, 283, 300, 322, 345):   # 급커브 표지: 찻길 쪽 보도 끝
        p = next((q for q in (pol(a, r) for r in np.arange(er(a) + 15, er(a), -.5)) if big.distance(Point(q)) > .28), None)
        if p and _sd.contains(Point(p)) and clear(p, .9) and not GATE.buffer(1).contains(Point(p)): t = math.radians(a); chevron(*p, math.atan2(math.cos(t), math.sin(t)))
@props
def _street():   # 둘레 큰길: 가로등 먼저(street.py 와 같은 간격), 그 사이에 점토 가로수
    LR = [(ln(r), hwof(r)) for r in BIGR if r['n'] == '선부광장로']; NOROW.append(GATE.buffer(.5)); [row(l, 6.2, hw + .28, lambda e, u, k, s: okp(e, 3.2) and lamp(*e, u)) for l, hw in LR]; I3 = disc(PC, 33.2)
    def t(e, u, k, s):
        if not I3.contains(Point(e)) or not okp(e, 1.5) or not HERO(*e): return
        g.box((e[0], 0, e[1]), (.72, .014, .72), yaw(u), '#5a5262'); zelk(*e, .74, (GOLD, ORG, OLIVE)[k % 3], k * 3 + s, up=1.0)
    [row(l, 4.6, hw + .36, t, 3.1, False) for l, hw in LR]
@late
def _lights():   # 등: 마당 둘레·산책로·샛길
    for i in range(12):
        a = math.radians(i * 30 + 21); p = (C1[0] + math.sin(a) * 11.9, C1[1] - math.cos(a) * 11.9)
        if i % 2 == 0 and clear(p, 1.1) and room(p, .15) and not any(q.dwithin(Point(p), 1.2) for q in HOLES) and not disc(FTN, 4.4).contains(Point(p)): lamp2(*p, -a)
    on(OUT, 6.4, 1.32, lambda e, a, k: fine(e, .1, 1.2) and room(e, .14) and lamp1(*e, a), 2.2); on(INN, 7.4, -1.32, lambda e, a, k: fine(e, .1, 1.2) and room(e, .14) and lamp1(*e, a), 3.)
    for k, (a, b) in ENT.items():
        u = dirv(a, b); w9 = 3.5 if k == 'SE' else 2.05; [(lambda p: PKI.buffer(-.2).contains(Point(p)) and clear(p, 1.) and not PATHS.buffer(.05).contains(Point(p)) and lamp2(*p, math.atan2(-u[1], u[0]) + math.pi / 2))((a[0] + u[0] * 1.0 - u[1] * w9 * s, a[1] + u[1] * 1.0 + u[0] * w9 * s)) for s in (-1, 1)]
    for l in FOOT + XPATH:
        if l.length < 60 and not l.is_ring: on(l, 2.6, pwid(l) / 2 + .26 if l not in XPATH else 1.06, lambda e, a, k: fine(e, .05, .7) and room(e, .07, 1.02) and footlight(*e), 1.2, alt=True)
PN9 = []
def picnic(x, z, ry, c='#e8604a'):   # 돗자리 + 바구니
    f = fr(x, z, ry); [g.face([f(a, .016, b), f(a, .016, b + .36), f(a + .36, .016, b + .36), f(a + .36, .016, b)], tint=c if (i + j) % 2 else '#fff4ea') for i, a in enumerate(np.arange(5) * .36 - .9) for j, b in enumerate(np.arange(4) * .36 - .72)]
    g.box(f(.45, .02, -.35), (.42, .24, .3), ry, '#b87a44'); g.box(f(.45, .26, -.35), (.46, .04, .34), ry, '#d49a5c', skip=''); pipe([f(.26, .28, -.35), f(.34, .5, -.35), f(.56, .5, -.35), f(.64, .28, -.35)], .02, 4, '#8f5a34', cap=False); turn(f(-.3, .016, -.2), [(.07, 0), (.07, .22), (.05, .26), (.001, .3)], 7, '#5aa9c8'); [turn(f(-.5 + i * .2, .016, .25 + (i % 2) * .12), [(.09, 0), (.12, .02), (.001, .015)], 8, '#fffaf0') for i in range(3)]; [octa(f(-.5 + i * .2, .05, .25 + (i % 2) * .12), .045, ('#e8503c', '#ffd24a', '#7ac08a')[i]) for i in range(3)]; solid('c', *[f(.45, 0, -.35)[k] for k in (0, 2)], .26)
@late
def _stones():
    for i, q in enumerate(GAPS):
        L = _short(q); n = int(L.length / .56); [turn((L.interpolate(j * .56).x + (.09 if j % 2 else -.09), -.01, L.interpolate(j * .56).y + (.07 if j % 2 else -.07)), [(.23, 0), (.215, .04), (.001, .052)], 8, mul('#bdb2cc', (.95, 1.05, 1.)[j % 3]), j, sq=(1, .82)) for j in range(n)]
    for (a, r), c in (((13, 164), '#e8604a'), ((169, 192), '#5aa9c8'), ((222, 190), '#8ac07a'), ((342, 128), '#e8a13c'), ((130, 178), '#c88ae0'), ((95, 118), '#f08aa8'), ((60, 108), '#5ab09c')):
        q = pol(a, r)
        if fine(q, .5, .9) and room(q, .5, .9): PN9.append(q); picnic(*q, a * .7, c); USED.append(q); KEEP.append(disc(q, 1.25))
@late
def _trees():
    R = random.Random(22); ZK = []
    for i in range(12):   # 마당 둘레 느티나무 + 시계탑에서 뻗는 전구 줄
        a = math.radians(i * 30 + 6); p = (C1[0] + math.sin(a) * 10.3, C1[1] - math.cos(a) * 10.3)
        if clear(p, 1.4) and room(p, .95) and not disc(FTN, 5.2).contains(Point(p)) and not any(q.dwithin(Point(p), 1.5) for q in HOLES): zelk(*p, 1., (GOLD, ORG, '#f2b85a')[i % 3], i, True); roundbench(*p); ZK.append(p)
        else: ZK.append(None)
        q = p if ZK[-1] else (C1[0] + math.sin(a) * 9.4, C1[1] - math.cos(a) * 9.4)
        if ZK[-1]: wire((C1[0] + math.sin(a) * .7, 5.0, C1[1] - math.cos(a) * .7), (q[0] - math.sin(a) * .5, 3.0, q[1] + math.cos(a) * .5), 11, .5)
    for i in range(12):
        a, b = ZK[i], ZK[(i + 1) % 12]
        if a and b: wire((a[0], 2.95, a[1]), (b[0], 2.95, b[1]), 7, .28, ('#ffe0a0', '#ffb8cc', '#bfe8ff'))
    [meta(*wp(x, y), .92 + .08 * (i % 3), i) for i, (x, y) in enumerate(((887, 573), (874, 571), (859, 572), (847, 580), (836, 590), (825, 601), (814, 607))) if room(wp(x, y), .25) and fine(wp(x, y), .2, 1.3)]
    H = [(zelk, (1.18, GREEN)), (zelk, (1.12, GOLD)), (bare, (1.15,)), (pine_tall, (1.15,)), (maple, (1.1, RED)), (maple, (1., ORG)), (pine_tall, (1.0,)), (pine_dome, (.95,)), (meta, (1.05,)), (bare, (1.,)), (maple, (.95, PINK)), (zelk, (.95, TEAL)), (pine_tall, (1.22,)), (pine_dome, (1.1,))]; k = 0; LN = PKI.buffer(-1.3).difference(PATHS.buffer(.6)); x0, z0, x1, z1 = LN.bounds
    for i in range(22000):   # 잔디밭 나무: 서너 그루씩 같은 종류로 무리
        p = (R.uniform(x0, x1), R.uniform(z0, z1)); s = int((math.degrees(math.atan2(p[0] - PC[0], PC[1] - p[1])) % 360) / 24) * 3 + int(rad(p) / 62); f, a = H[(s * 5 + (i % 5 == 0) * 3) % len(H)]
        if k < 120 and LN.contains(Point(p)) and room(p, .28) and fine(p, .6, (2.5 if f in (zelk, pine_tall) else 2.0) if i < 4000 else 1.8 if f in (zelk, pine_tall) else 1.5): f(*p, a[0] * R.uniform(.9, 1.08), *([a[1]] if len(a) > 1 else []), seed=i, **({'bulbs': 30} if f is bare and k % 2 else {})); k += 1; SPOTS.append(p)
    print('잔디밭 나무', k, '돗자리', len(PN9))
@late
def _rest():
    R = random.Random(31); on(OUT, 6.4, 1.42, lambda e, a, k: fine(e, .15, 1.35) and room(e, .55) and bench(*e, a), 5.4); on(OUT, 9.2, -1.42, lambda e, a, k: fine(e, .15, 1.35) and room(e, .55) and bench(*e, a), 4.); on(INN, 7.4, -1.42, lambda e, a, k: fine(e, .15, 1.35) and room(e, .55) and bench(*e, a), 6.6)
    [(clear(p, 1.1) and room(p, .55) and bench(*p, face_to(p, EP))) for p in (wp(1108, 662), wp(1078, 690), wp(1088, 655))]; [clear(p, .9) and room(p, .3, 1.0) and bin2(*p, face_to(p, q)) for p, q in ((wp(1106, 699), EP), (wp(1005, 757), wp(990, 765)), (wp(1048, 815), SEP), (pol(66, 151), PC), (pol(272, 178), PC), (wp(924, 737), C1))]; parasol(*wp(1104, 654)); parasol(*wp(1072, 664))
    for i, c in enumerate(('#e8604a', '#3aa89c', '#ffcf4a', '#7a8ae8')): p = pe(253.5 + i * 1.35, 1.75); a = to0(p); bike(*p, a, c); sbx(*p, .3, 1.2, a); USED.append(p)   # 서쪽 어귀 자전거 보관대
    for x, z in SPOTS: leafy(x, z, 1.7, 9, int(x * 9 + z * 5))
    for i in range(12): a = math.radians(i * 30 + 6); leafy(C1[0] + math.sin(a) * 10.3, C1[1] - math.cos(a) * 10.3, 2.4, 16, i)
    k = 0; LN = PKI.buffer(-1.3).difference(PATHS.buffer(.5)); x0, z0, x1, z1 = LN.bounds; KD = [(bush, .44), (bush, .36), (rock, .4), (bush, .5), (pile, .5), (bush, .4)]
    for i in range(5000):   # 빈 잔디: 덤불·바위·낙엽 더미
        p = (R.uniform(x0, x1), R.uniform(z0, z1)); f, r = KD[i % 6]
        if k >= 90: break
        if LN.contains(Point(p)) and room(p, r * .86) and fine(p, .62, .9): k += 1; USED.append(p); bush(*p, r, ('#4a9270', '#3f8a7a', '#5a9a5c', '#d98a4a', '#4f8f86')[i % 5], i, (None, ('#ffd86a', '#fff2e4'), ('#ff9ab8', '#fff0f4'), ('#b8a0ff', '#f0e0ff'))[i % 4]) if f is bush else rock(*p, r, i) if f is rock else pile(*p, r, i)
    GL = _p2(PKI.buffer(-.8).difference(PATHS.buffer(.12)).difference(disc(C1, C1R + .4)).difference(unary_union(KEEP)).difference(unary_union(MZ)) ); n = 0
    for i in range(6000):   # 풀 포기
        p = (R.uniform(x0, x1), R.uniform(z0, z1))
        if GL.contains(Point(p)): tuft(*p, R.uniform(.85, 1.4), ('#3f8f78', '#57a070', '#b8a456', '#4a9a8a')[i % 4], i); n += 1
        if n >= 1500: break
@late
def _hole(): GR.pop('hole', None)   # 지하철 계단 자리는 땅에 진짜 구멍(표시만 지움)
