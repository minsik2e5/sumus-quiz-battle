# apt.py — 아파트 단지(11~15단지)와 큰길 건너 둘레 아파트. 겉모습 표는 apt.mjs(st = 단지 색), 조각 그림은 apt_cells.py
# 순서: ① town.py 가 그린 상자 아파트를 지움 → ② 가까운 동(hero)·먼 동(back)을 새로 세움 → ③ 땅 무늬(@ground) → ④ 소품(@props) → ⑤ 나무(@late)
MY = [(b, fp) for b, fp in zip(D['B'], FP) if b['RL'] and b['RL'].get('st')]; RA = random.Random(77)
def _strip():
    from shapely import contains_xy
    if not MY or not g.P: return
    Z = unary_union([fp.buffer(.75, join_style=2) for _, fp in MY]); c = np.array([p[:, (0, 2)].mean(0) for p in g.P]); ok = ~contains_xy(Z, c[:, 0], c[:, 1])
    for k in 'PNUCTE': L = getattr(g, k); L[:] = [v for v, q in zip(L, ok) if q]
    g.light[:] = [q for q in g.light if not Z.contains(Point(q[0][0], q[0][2]))]
_strip()
WARM = (1, .80, .50); OAK, OAK2, IRON = '#c08a56', '#8a5a3a', '#4a4e60'
def T(x, z, ry=0, y=0): K, S = math.cos(ry), math.sin(ry); return lambda a, b, c: (x + a * K + c * S, y + b, z - a * S + c * K)   # 소품 자리: a 옆, b 위, c 앞
def off(f, o): h = Face.__new__(Face); h.__dict__.update(f.__dict__); h.d = (f.d[0] + f.n[0] * o, f.d[1] + f.n[1] * o); return h   # 벽을 o 만큼 앞으로
def jit(r, *c): return c[int(r.random() * len(c)) % len(c)]
# ── 말랑한 기본 모양 ──
def pod(f, x0, x1, o0, o1, y0, y1, r=.1, tint='#ffffff', seg=2, skip='', tt=None, em=0):   # 벽에서 나온 둥근 모서리 판(베란다·캐노피)
    A = [math.pi * (1 - i / seg / 2) for i in range(seg + 1)]; Q = [(x0, o0, -1, 0)] + [(x0 + r + r * math.cos(a), o1 - r + r * math.sin(a), math.cos(a), math.sin(a)) for a in A] + [(x1 - r - r * math.cos(a), o1 - r + r * math.sin(a), -math.cos(a), math.sin(a)) for a in A[::-1]] + [(x1, o0, 1, 0)]
    for p, q in zip(Q, Q[1:]):
        if abs(p[0] - q[0]) + abs(p[1] - q[1]) > 1e-4: n = [(f.u[0] * v[2] + f.n[0] * v[3], 0, f.u[1] * v[2] + f.n[1] * v[3]) for v in (p, q, q, p)]; g.face([f.p(p[0], y0, p[1]), f.p(q[0], y0, q[1]), f.p(q[0], y1, q[1]), f.p(p[0], y1, p[1])], tint=tint, n=n, em=em)
    't' in skip or g.face([f.p(q[0], y1, q[1]) for q in Q], tint=tt or tint, em=em); 'b' in skip or g.face([f.p(q[0], y0, q[1]) for q in Q[::-1]], tint=tt or tint, em=em)
def slab(t, w, d, y0, y1, r=.08, tint='#ffffff', seg=2, skip='b', tt=None, em=0, bev=0, cx=0, cz=0, k=1):   # 둥근 네모 덩어리. bev = 위 모서리도 둥글게, k = 위가 좁아지는 정도
    C4 = [(cx + sx * (w / 2 - r) + r * math.cos(a), cz + sz * (d / 2 - r) + r * math.sin(a), math.cos(a), math.sin(a)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + 90 * i / seg) for i in range(seg + 1)]]; m = len(C4); q3 = lambda v, y, s: t(cx + (v[0] - cx) * s, y, cz + (v[1] - cz) * s); o = t(0, 0, 0); R3 = [(y0, 1, 0), (y1 - bev, k, 0)] + ([(y1, k * (1 - 2 * bev / max(w, d)), 1)] if bev else [])
    nn = lambda v, up: (lambda e: (e[0] - o[0], up, e[2] - o[2]))(t(v[2], 0, v[3]))
    for (ya, ka, ua), (yb, kb, ub) in zip(R3, R3[1:]):
        for i in range(m): p, q = C4[i], C4[(i + 1) % m]; g.face([q3(q, ya, ka), q3(p, ya, ka), q3(p, yb, kb), q3(q, yb, kb)], tint=tint, em=em, n=[nn(q, ua), nn(p, ua), nn(p, ub), nn(q, ub)])
    ye, ke, _ = R3[-1]; 't' in skip or g.face([q3(v, ye, ke) for v in C4[::-1]], tint=tt or tint, em=em); 'b' in skip or g.face([q3(v, y0, 1) for v in C4], tint=tt or tint, em=em)
def bx(t, ry, a, b, c, w, h, d, tint, **k): g.box(t(a, b, c), (w, h, d), ry, tint, **k)
BL = []   # 지금 만드는 나무의 덩어리들(면 자리, 가운데, 크기)
def blob(p, r, tint, n=8, m=5, seed=0, dark=.84): a = len(g.P); q = ((r[0] + r[2]) / 2, r[1]); g.puff(p, q, tint, seed, n, m, .06, dark); BL.append((a, len(g.P), p, q))
def bury():   # 다른 덩어리 속에 다 파묻혔거나 땅 밑에 있어 안 보이는 면은 지움(겉모습은 그대로)
    dr = []
    for a, b, c, q in BL:
        for i in range(a, b):
            v = g.P[i]
            if v[:, 1].max() < .01 or any(o != c and (((v[:, 0] - o[0]) ** 2 + (v[:, 2] - o[2]) ** 2) / (e[0] * .92) ** 2 + ((v[:, 1] - o[1]) / (e[1] * np.where(v[:, 1] > o[1], .92, .78))) ** 2).max() < 1 for _, _, o, e in BL): dr.append(i)
    for L in (g.P, g.N, g.U, g.C, g.T, g.E):
        for i in reversed(dr): del L[i]
    BL.clear()
def globe(p, r, em=1.5, col='#ffe2a0', n=8, m=5): g.ball(p, r, col, em, n, m)
def glow(p, w, h, e, col=WARM, n=None): g.light.append((tuple(p), (w, h), n, col, e))
def barrel(f, x0, x1, o0, o1, y, h, tint, seg=6):   # 둥근 지붕(계단탑·문주 모자)
    c, w = (x0 + x1) / 2, (x1 - x0) / 2; Q = [(c - w * math.cos(i / seg * math.pi), y + h * math.sin(i / seg * math.pi), -math.cos(i / seg * math.pi), math.sin(i / seg * math.pi)) for i in range(seg + 1)]
    for p, q in zip(Q, Q[1:]): n = [(f.u[0] * v[2], v[3], f.u[1] * v[2]) for v in (p, q, q, p)]; g.face([f.p(p[0], p[1], o1), f.p(q[0], q[1], o1), f.p(q[0], q[1], o0), f.p(p[0], p[1], o0)], tint=tint, n=n)
    g.face([f.p(q[0], q[1], o1) for q in Q[::-1]], tint=mul(tint, .92)); g.face([f.p(q[0], q[1], o0) for q in Q], tint=mul(tint, .92))
_g1 = {}
def glyph1(t, font):   # glyph 와 같지만 곡선을 덜 나눔(숫자 하나 세모 20개쯤)
    if t not in _g1: c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(f'{W}/fonts/{font}.ttf', check_existing=True); c.resolution_u = 1; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); me = o.to_mesh(); V = np.array([v.co for v in me.vertices]); F = [list(p.vertices) for p in me.polygons]; o.to_mesh_clear(); lo, hi = V.min(0), V.max(0); _g1[t] = (V - [lo[0], lo[1], 0], F, hi - lo)
    return _g1[t]
def flat_no(f, t, x, y, w, h, tint, o=.02, font='BlackHanSans-Regular'):   # 벽에 칠한 큰 숫자(얇은 글자)
    V, F, s = glyph1(t, font); k = min(w / s[0], h / s[1]); Q = [f.p(x + (v[0] - s[0] / 2) * k, y + (v[1] - s[1] / 2) * k, o) for v in V]; g.mesh(Q, F, tint, .12, smooth=False)
# ── 나무·덤불: 둥근 덩어리 여럿(점토 느낌). 한 그루 세모 90~380 ──
GREEN = ['#6fc07c', '#5fb58a', '#86c96a', '#59ad78']; FALL = ['#f8c848', '#f58a45', '#f0733f', '#f7a6c4']
def trunk(x, z, h, k, col='#8a6048', lean=0): g.mesh([(x + lean * (y / h) ** 2 + r * k * math.cos(i / 6 * TAU), y, z - r * k * math.sin(i / 6 * TAU)) for r, y in ((.17, -.02), (.105, .14 * k), (.075, h * .6), (.06, h)) for i in range(6)], [[j * 6 + i, j * 6 + (i + 1) % 6, (j + 1) * 6 + (i + 1) % 6, (j + 1) * 6 + i] for j in range(3) for i in range(6)], col)
TAU = math.pi * 2
def leafy(x, z, k=1, col=None, seed=0, far=False):   # 둥근 활엽수
    BL.clear(); r = random.Random(seed * 7 + 3); col = col or jit(r, *GREEN); h = 1.15 * k; a0 = r.random() * TAU; trunk(x, z, h + .25 * k, k, lean=.05); B = [(0, 1.62, 0, .62), (.44, 1.42, 0, .42), (-.24, 1.48, .40, .44), (-.24, 1.40, -.40, .42), (.06, 2.08, .04, .44)]
    for i, (a, b, c, q) in enumerate(B[:2 if far else 5]): blob((x + (a * math.cos(a0) - c * math.sin(a0)) * k, b * k, z + (a * math.sin(a0) + c * math.cos(a0)) * k), (q * k * 1.06, q * k * .92, q * k * 1.06), mul(col, r.uniform(.92, 1.12)), 6 if far else 8, 4 if far else 5, seed=seed + i)
    bury(); solid('c', x, z, .13); USED.append((x, z))
def rpine(x, z, k=1, seed=0, lean=None):   # 소나무: 붉은 줄기에 구름 같은 잎
    BL.clear(); r = random.Random(seed * 5 + 1); L = (lean if lean is not None else r.uniform(-.35, .35)) * k; h = 2.1 * k; a = r.random() * TAU; ca, sa = math.cos(a), math.sin(a); C2 = lambda t: (x + L * t * t * ca, h * t, z + L * t * t * sa); P = [C2(t) for t in (0, .35, .7, 1)]; [g.tube(p, q, (.12 - i * .025) * k, (.095 - i * .025) * k, 6, '#b06a4c', cap=False) for i, (p, q) in enumerate(zip(P, P[1:]))]
    for i, (t, o, q) in enumerate(((1, 0, .50), (.86, .52, .40), (.80, -.50, .42), (.66, .46, .32))): c = C2(t); b = a + 1.2 + i * 1.1; blob((c[0] + math.cos(b) * o * k, c[1] + (.14 if i == 0 else .06) * k, c[2] + math.sin(b) * o * k), (q * k * 1.1, q * k * .46, q * k * 1.1), mul('#4f9468', r.uniform(.85, 1.2)), 8, 4, seed=seed + i)
    bury(); solid('c', x, z, .13); USED.append((x, z))
def juni(x, z, k=1, seed=0, col='#4fa27c'):   # 향나무: 불꽃 모양
    r = random.Random(seed + 11); ph = r.random() * TAU; R5 = [(.17, .06), (.34, .32), (.33, .72), (.25, 1.2), (.13, 1.66)]; n = 7; V = [(x + q * k * (1 + .13 * math.sin(3 * i / n * TAU + j * 1.1 + ph)) * math.cos(i / n * TAU + j * .35), y * k, z - q * k * (1 + .13 * math.sin(3 * i / n * TAU + j * 1.1 + ph)) * math.sin(i / n * TAU + j * .35)) for j, (q, y) in enumerate(R5) for i in range(n)] + [(x, 2.02 * k, z)]
    g.mesh(V, [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(4) for i in range(n)] + [[4 * n + i, 4 * n + (i + 1) % n, 5 * n] for i in range(n)], mul(col, r.uniform(.85, 1.15)), cell='w_plain0', scale=1.2); solid('c', x, z, .24 * k); USED.append((x, z))
def boxw(x, z, r=.3, seed=0, col='#7ab862', s=True): blob((x, r * .72, z), (r, r * .86, r), mul(col, .88 + (seed * 37 % 10) * .03), 8, 5, seed=seed); s and solid('c', x, z, r * .85)   # 회양목
def persim(x, z, k=1, seed=0):   # 감나무: 잎은 몇 장, 감이 주렁주렁
    r = random.Random(seed + 5); trunk(x, z, 1.35 * k, k, '#6e5648'); T3 = []
    for i in range(5): a = i * 1.257 + r.random() * .5; e = (x + math.cos(a) * .62 * k, r.uniform(1.75, 2.25) * k, z + math.sin(a) * .62 * k); g.tube((x, 1.2 * k, z), e, .05 * k, .02 * k, 5, '#6e5648', cap=False); T3.append(e)
    for i, e in enumerate(T3): i % 2 == 0 and blob((e[0], e[1] + .1, e[2]), (.3 * k, .22 * k, .3 * k), '#d88a3c', 7, 4, seed=i); [g.ball((e[0] + r.uniform(-.3, .3) * k, e[1] - r.uniform(.05, .34) * k, e[2] + r.uniform(-.3, .3) * k), .07 * k, '#ff8a2c', .12, 5, 3) for _ in range(4)]
    solid('c', x, z, .13); USED.append((x, z))
def hedge(a, b, h=.5, w=.2, col='#5fa866', s=True, seed=0):   # 생울타리: 윗모서리가 둥근 긴 덩어리
    L = math.dist(a, b)
    if L < .3: return
    r = random.Random(seed + int(L * 100)); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); m = (-u[1], u[0]); n = max(1, round(L / .85)); PR2 = [(-1, 0), (-1.06, .55), (-.62, 1), (.62, 1), (1.06, .55), (1, 0)]; V = []
    for i in range(n + 1): k = r.uniform(.9, 1.1); V += [(a[0] + u[0] * L * i / n + m[0] * o * w * k, y * h * k - .01, a[1] + u[1] * L * i / n + m[1] * o * w * k) for o, y in PR2]
    F = [[i * 6 + j + 1, i * 6 + j, i * 6 + 6 + j, i * 6 + 7 + j] for i in range(n) for j in range(5)] + [[0, 1, 2, 3, 4, 5], [n * 6 + 5 - j for j in range(6)]]; g.mesh(V, [f[::-1] for f in F], col, cell='w_plain0', scale=1.2, tints=[mul(col, (.72, .98, 1.14, .98, .72)[i % 5]) if i < n * 5 else mul(col, .85) for i in range(len(F))]); s and solid('line', a, b, w)
def curb(poly, h=.075, w=.1, tint='#cbc4c6', step=2.2):   # 화단 턱(넘어 다닐 수 있음)
    for p in getattr(poly, 'geoms', [poly]):
        if p.geom_type != 'Polygon' or p.is_empty: continue
        c = list(p.exterior.coords); c = c if p.exterior.is_ccw else c[::-1]
        for a, b in zip(c, c[1:]):
            L = math.dist(a, b)
            if L < .05: continue
            n = max(1, round(L / step)); m = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); P = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
            for p1, p2 in zip(P, P[1:]): i1, i2 = [(q[0] - m[0] * w, q[1] - m[1] * w) for q in (p1, p2)]; v = lambda q, y: (q[0], y, q[1]); g.face([v(p2, 0), v(p1, 0), v(p1, h), v(p2, h)], tint=mul(tint, .86)); g.face([v(p2, h), v(p1, h), v(i1, h), v(i2, h)], tint=tint); g.face([v(i1, 0), v(i2, 0), v(i2, h), v(i1, h)], tint=mul(tint, .8))

# ── 가까운 동 ──
VK = [f'm_apt_v1{i}' for i in (0, 0, 1, 2, 2, 3, 4, 5, 5, 6, 6, 7)]; VD = [f'm_apt_v0{i}' for i in range(4)]; WT = [(1, 1, 1), (1, .94, .84), (1.04, .98, .88), (1, .90, .76), (.94, .97, 1.06), (1, 1, 1)]; PC = {k: C[k]['avg'] for k in set(VK)}
def vstrip(P, w, y0, y1, cell, tint, u0=0):   # 층마다 자른 세로 벽(계단탑 옆면 같은 곳). P(t, y) = 자리
    th, tw = C[cell]['h'], C[cell]['w']; y = y0
    while y < y1 - 1e-4: v = ((y - GF) / th + 1e-7) % 1; Y = min(y1, y + (1 - v) * th); g.face([P(0, y), P(1, y), P(1, Y), P(0, Y)], cell, [(u0, v), (min(1, u0 + w / tw), v), (min(1, u0 + w / tw), v + (Y - y) / th), (u0, v + (Y - y) / th)], tint); y = Y
def split(b):   # 네 변 → 남쪽(베란다) 면, 북쪽(현관) 면, 옆면 둘
    P = b['P']; E4 = sorted([Face(a, P[(i + 1) % len(P)]) for i, a in enumerate(P) if math.dist(a, P[(i + 1) % len(P)]) > .05], key=lambda f: -f.L); S, N = sorted(E4[:2], key=lambda f: -f.n[1]); return S, N, E4[2:]
WP = lambda c, k=1: tuple(min(1.9, q * k / (sum(C['w_plain0']['avg']) / 3)) for q in lin(c))   # 흰 벽 무늬에 입힐 색
def veranda(f, x0, x1, k, n, st, near, hi, r, y0, last):   # 한 집의 앞쪽 한 층. near 2 = 바로 앞(둥글고 소품까지), 1 = 조금 멀리, 0 = 반듯한 판만
    y = y0 + (.42 if k == 1 else 0); w = x1 - x0; lit = r.random() < .60; O = .42; pb = y - .06 if k > 1 else 0; pt = y + .36; top = (GF if k == 1 else y + UF) - .06; W0 = st['w'] if k > 1 else mix(st['g'], '#ffffff', .12); rd2 = .1 if near else .001; open_ = near == 2 and not hi and 1 < k < 5 and r.random() < .22
    if near: pod(f, x0, x1, 0, O, pb, pt, rd2, W0, 2 if near == 2 else 1, '' if k < 6 else 't')
    else: f.q(x0, x1, pb, pt, O, tint=W0); g.face([f.p(x0, pb, 0), f.p(x1, pb, 0), f.p(x1, pb, O), f.p(x0, pb, O)], tint=W0); g.face([f.p(x0, pb, 0), f.p(x0, pb, O), f.p(x0, pt, O), f.p(x0, pt, 0)], tint=W0); g.face([f.p(x1, pb, O), f.p(x1, pb, 0), f.p(x1, pt, 0), f.p(x1, pt, O)], tint=W0)
    f.q(x0 + .12, x1 - .12, pb + .10, pb + .20, O + .004, tint=st['b'] if k > 1 else st['g'])
    if hi and k > 1: f.q(x0 + .12, x1 - .12, pb + .245, pb + .27, O + .004, tint=mix(st['b'], '#ffffff', .4))
    if open_:   # 트인 베란다: 안쪽 거실 문, 빨래, 화분
        ce = jit(r, 'm_apt_d10', 'm_apt_d11', 'm_apt_d12', 'm_apt_d00'); e = 0 if ce[-2] == '0' else r.uniform(.92, 1.04); f.q(x0 + .04, x1 - .04, y + .02, top, .015, ce, em=e); e and glow(f.p((x0 + x1) / 2, y + .6, .1), w * .8, .7, 1.3, WARM, f.n); a, b = x0 + .2, x1 - .2; g.tube(f.p(a, top - .1, .3), f.p(b, top - .1, .3), .012, .012, 4, '#e8ecf0', cap=False); [g.tube(f.p(q, top - .1, .3), f.p(q, top, .3), .01, .01, 3, '#e8ecf0', cap=False) for q in (a, b)]; m = max(3, int((b - a) / .34))
        for i in range(m):
            if r.random() < .8: c = jit(r, '#f4f6fa', '#f08a7a', '#7ab0e0', '#f6d06a', '#9ad0a8', '#f4f6fa', '#c8a0d8'); q0 = a + (b - a) * (i + .15) / m; h = r.uniform(.28, .5); q1 = q0 + r.uniform(.17, .26); f.q(q0, q1, top - .1 - h, top - .1, .31, tint=c, em=.3); h > .4 and f.q(q0, q1, top - .1 - h * .75, top - .1 - h * .6, .314, tint=mix(c, '#5a6ab0', .5), em=.3)
        [blob(f.p(q, pt + .1, .3), (.12, .13, .1), jit(r, *GREEN), 6, 4, seed=i) for i, q in enumerate((x0 + .3, x1 - .4)) if r.random() < .7]
    else:
        ce = jit(r, *VK) if lit else jit(r, *VD); e = r.uniform(.84, 1.02) * (.9 if ce == 'm_apt_v11' else 1) if lit else 0; t = jit(r, *WT) if lit else (1, 1, 1.02); fl = r.random() < .5; uv = (1, 0, 0, 1) if fl else (0, 0, 1, 1); f.q(x0 + .03, x1 - .03, pt, top, O - .05, ce, uv, t, e)
        if near: g.face([f.p(x0 + .03, pt, 0), f.p(x0 + .03, pt, O - .05), f.p(x0 + .03, top, O - .05), f.p(x0 + .03, top, 0)], ce, [(0, 0), (.16, 0), (.16, 1), (0, 1)], t, e * .8); g.face([f.p(x1 - .03, pt, O - .05), f.p(x1 - .03, pt, 0), f.p(x1 - .03, top, 0), f.p(x1 - .03, top, O - .05)], ce, [(.16, 0), (0, 0), (0, 1), (.16, 1)], t, e * .8)
        if lit and k < 7: glow(f.p((x0 + x1) / 2, (pt + top) / 2, O + .06), w * .9, .6, .62 if k < 5 else .4, tuple(a * b for a, b in zip(PC[ce], (1.4, 1.3, 1.2))), f.n)
    if k > 1 and near == 2:   # 난간에 내놓은 것
        q = r.random(); X = jit(r, x0 + .16, x1 - .72)
        if q < .30: f.bar(X, X + .56, y - .02, y + .40, O, O + .24, '#dcdedd', cell='m_ac', skip='t' if k > 4 else ''); f.bar(X + .04, X + .52, y - .06, y - .02, O - .01, O + .25, '#5a5c66', skip='t')
        elif q < .38 and k < 6: c, c2 = jit(r, ('#f2a0a8', '#fff2e4'), ('#8ab8e8', '#f4f8ff'), ('#f6d480', '#d8703c'), ('#a8d8a8', '#ffffff')); Z = x0 + w * .3; [f.q(Z + i * .19, Z + i * .19 + .19, y - .02, pt + .02, O + .03, tint=c if i % 2 else c2) for i in range(5)]; g.face([f.p(Z, pt + .02, O + .03), f.p(Z + .95, pt + .02, O + .03), f.p(Z + .95, pt + .02, O - .06), f.p(Z, pt + .02, O - .06)], tint=c2)   # 널어 둔 이불
        elif q < .47 and k < 5: f.bar(x0 + .4, x0 + 1.3, pt - .12, pt + .02, O, O + .16, '#b8704a', skip=''); [blob(f.p(x0 + .5 + i * .24, pt + .09, O + .08), (.13, .12, .11), c, 6, 4, seed=i) for i, c in enumerate((GREEN[0], '#f07a8a', GREEN[2], '#f6c84a'))]
        elif q < .52: p = f.p(X + .2, pt + .1, O + .1); g.lathe(p, [(.0, .0), (.13, .03), (.19, .1)], 9, '#e8eaee')
def hero(b, fp):
    st = b['RL']['st']; n = b['n']; hh = b['h']; nm = b['RL']['apt']; hi = n > 9; S, N, EN = split(b); L = S.L; m = max(1, round(L / 4.9)); pw = L / m; uw = pw / 2; W0 = WP(st['w'], .80 if hi else .86); r = random.Random(zlib.crc32(nm.encode())); dn = lambda f, x: PLAY.distance(Point(f.p(x, 0, 1)[0], f.p(x, 0, 1)[2])); det = lambda f, x, k: (lambda d: 2 if d < 1.5 and k <= 4 else 1 if d < 1.5 and k <= 7 or d < 6 and k <= 4 else 0)(dn(f, x)); bd = min(2.75, uw - (.10 if hi else .2)); acc = st['a']; fy = lambda k: 0 if k == 1 else GF + (k - 2) * UF
    # 앞(남쪽): 베란다
    for i in range(m * 2):
        ex = uw - bd - .2; c = (i + .5) * uw; a, e = c - bd / 2, c + bd / 2
        if ex > .4: s = -1 if i % 2 else 1; a, e = (i * uw + .1, i * uw + .1 + bd) if s > 0 else ((i + 1) * uw - .1 - bd, (i + 1) * uw - .1)
        for x0, x1 in ((i * uw, a), (e, (i + 1) * uw)): S.tile(x0, x1, 0, hh, 'w_plain0', W0)
        for k in range(1, n + 1):
            veranda(S, a, e, k, n, st, det(S, c, k), hi, r, fy(k), k == n)
            if ex > .4: X = (e + (i + 1) * uw) / 2 if a - i * uw < .2 else (i * uw + a) / 2; on = r.random() < .5; S.q(X - .21, X + .21, fy(k) + .48, fy(k) + .84, .012, f's_{int(on)}', em=.95 if on else 0)
        y = GF + (n - 1) * UF - .06; pod(S, a - .04, e + .04, 0, .5, y, y + .12, .1, st['w'], 1)   # 맨 위 차양
        if hi and i % 2 == 0: S.bar((i + 1) * uw - .06, (i + 1) * uw + .06, 0, hh, 0, .5, mul(st['w'], .96), skip='')
    if hi: [(S.bar(j * pw - .11, j * pw + .11, 0, hh + .02, 0, .56, st['b'], skip='')) for j in range(m + 1)]
    # 뒤(북쪽): 계단탑과 작은 창
    TP = .62; tw = .76; NT = off(N, TP); H2 = hh + (1.25 if hi else .55 if st['c'] != 14 else .25)
    for j in range(m):
        xc = (j + .5) * pw; a, e = xc - tw, xc + tw; dd = [det(N, xc, k) for k in range(n + 2)]; back = -.0 if not hi else -1.3
        for P in (lambda t, y: N.p(a, y, t * TP), lambda t, y: N.p(e, y, (1 - t) * TP)): vstrip(P, TP, 0, hh + .1, 'w_plain0', W0)
        if hi: vstrip(lambda t, y: N.p(a, y, back + t * (TP - back)), 1.4, hh + .1, H2, 'w_plain0', W0); vstrip(lambda t, y: N.p(e, y, TP - t * (TP - back)), 1.4, hh + .1, H2, 'w_plain0', W0); g.face([N.p(e, hh, back), N.p(a, hh, back), N.p(a, H2, back), N.p(e, H2, back)], tint=st['w'])
        barrel(N, a - .1, e + .1, (back if hi else -.3) - .1, TP + .12, H2 - .02, .42 if hi else .34, acc, 6)
        x0, x1 = xc - .65, xc + .65; NT.tile(a, x0, 0, GF, 'w_plain0', W0); NT.tile(x1, e, 0, GF, 'w_plain0', W0); NT.tile(x0, x1, 1.22, GF, 'w_plain0', W0); NT.q(x0, x1, 0, 1.22, -.16, f'm_apt_e{int(hi)}', em=1.0)
        F2 = NT; P = F2.p; [g.face(v, tint=mul(acc, .9)) for v in ([P(x0, 0, 0), P(x0, 0, -.16), P(x0, 1.22, -.16), P(x0, 1.22, 0)], [P(x1, 0, -.16), P(x1, 0, 0), P(x1, 1.22, 0), P(x1, 1.22, -.16)], [P(x0, 1.22, -.16), P(x1, 1.22, -.16), P(x1, 1.22, 0), P(x0, 1.22, 0)])]; glow(P(xc, .62, .06), 1.2, 1.1, 2.5, WARM, N.n)
        for k in range(2, n + 1):   # 계단실 창: 층과 층 사이
            y0, y1 = GF + (k - 2) * UF, GF + (k - 1) * UF; wy = y0 + .50; on = r.random() < .62; NT.tile(a, xc - .43, y0, y1, 'w_plain0', W0); NT.tile(xc + .43, e, y0, y1, 'w_plain0', W0); NT.tile(xc - .43, xc + .43, y0, wy, 'w_plain0', W0); wy + .58 < y1 and NT.tile(xc - .43, xc + .43, wy + .58, y1, 'w_plain0', W0); d = .06 if dd[k] == 2 and k < 4 else -.012; ce = f'm_apt_s{int(on)}{r.randrange(2)}'; NT.q(xc - .43, xc + .43, wy, wy + .58, -d, ce, em=r.uniform(.9, 1.02) if on else 0)
            if dd[k] == 2 and k < 4: [g.face(v, tint=mul(st['w'], .8)) for v in ([P(xc - .43, wy, 0), P(xc - .43, wy, -d), P(xc - .43, wy + .58, -d), P(xc - .43, wy + .58, 0)], [P(xc + .43, wy, -d), P(xc + .43, wy, 0), P(xc + .43, wy + .58, 0), P(xc + .43, wy + .58, -d)])]; NT.bar(xc - .48, xc + .48, wy - .05, wy, 0, .06, acc)
            on and k < 6 and glow(P(xc, wy + .3, .06), .8, .5, .6, WARM, N.n)
        NT.tile(a, e, GF + (n - 1) * UF, H2, 'w_plain0', W0); NT.bar(xc - tw - .02, xc + tw + .02, H2 - .16, H2, 0, .05, mix(acc, '#ffffff', .3)); hi and NT.bar(xc - .06, xc + .06, GF + (n - 1) * UF + .5, H2 - .3, 0, .04, acc, .55)
        cp = .52 if HERO(*N.at(xc, TP + 1.6)) and nm == '1302' else .78; pod(NT, xc - .98, xc + .98, 0, cp, 1.29, 1.46, .2, acc, 3, '', mix(acc, '#ffffff', .18)); g.face([P(xc - .3, 1.285, .2), P(xc + .3, 1.285, .2), P(xc + .3, 1.285, .46), P(xc - .3, 1.285, .46)], tint='#fff0cc', em=1.5); glow(P(xc, 1.26, .36), .8, .4, 3.0)
        sg = SG.get((nm + '동', acc, '#ffffff', 0))
        if sg: NT.bar(xc - .94, xc + .94, 1.47, 1.90, cp - .16, cp - .06, acc, .5, 'b', sg, 1.0)
        else: NT.bar(xc - .5, xc + .5, 1.47, 1.75, cp - .16, cp - .06, acc)
        if max(dd[1:3]) == 2 and cp > .6: [(g.tube(P(xc + s * .8, 0, cp - .16), P(xc + s * .8, 1.3, cp - .16), .055, .05, 7, '#f2eee6', cap=False), solid('c', *NT.at(xc + s * .8, cp - .16), .08)) for s in (-1, 1)]
        for s in (-1, 1):   # 계단탑 양옆의 집
            x0, x1 = (j * pw, a) if s < 0 else (e, (j + 1) * pw); w = x1 - x0; bw = min(1.12, w - .62); bc = (x0 + .16 + bw / 2) if s < 0 else (x1 - .16 - bw / 2); sc = (x1 - .27) if s < 0 else (x0 + .27)
            for k in range(1, n + 1):
                y0, y1 = fy(k), GF + (k - 1) * UF if k > 1 else GF; wy, wh = y0 + (.62 if k == 1 else .30), .56; d2 = dd[k] == 2 and k < 4; y1 = hh if k == n else y1; OP = sorted([(bc - bw / 2, bc + bw / 2, wy, wh, 'b'), (sc - .15, sc + .15, wy + .24, .32, 's')]); base = WP(st['g'], .95) if k == 1 else W0; bc2 = ('w_brick1' if k == 1 and hi else 'w_plain0')
                if d2:   # 창이 벽 안으로
                    N.tile(x0, x1, y0, wy, bc2, base); N.tile(x0, x1, wy + wh, y1, bc2, base); X = x0
                    for o in OP: N.tile(X, o[0], wy, wy + wh, bc2, base); X = o[1]
                    N.tile(X, x1, wy, wy + wh, bc2, base); N.tile(sc - .15, sc + .15, wy, wy + .24, bc2, base)
                else: N.tile(x0, x1, y0, y1, bc2, base)
                for q0, q1, qy, qh, kd in OP:
                    on = r.random() < (.5 if kd == 'b' else .4); ce = jit(r, 'b_w10', 'b_w11', 'b_w12') if kd == 'b' and on else jit(r, 'b_w00', 'b_w01') if kd == 'b' else f's_{int(on)}'; N.q(q0, q1, qy, qy + qh, -.09 if d2 else .012, ce, (0, 0, .75, 1) if kd == 'b' else (0, 0, 1, 1), jit(r, *WT) if on else (1, 1, 1), r.uniform(.84, .98) if on else 0)
                    if d2: N.recess(q0, q1, qy, qy + qh, .09, mul(st['w'], .85))
                    on and kd == 'b' and k < 6 and glow(N.p((q0 + q1) / 2, qy + qh / 2, .06), q1 - q0, qh, .5, WARM, N.n)
                    if kd == 'b' and k < 7: N.bar(q0 - .04, q1 + .04, qy - .055, qy, 0, .06, '#eeeae2', skip='b' if k > 3 else '')
                    if d2 and kd == 'b' and k == 1: [N.q(q0 + (q1 - q0) * i / 5 - .009, q0 + (q1 - q0) * i / 5 + .009, qy, qy + qh, .02, tint='#e8ecf0') for i in range(1, 5)]; [N.q(q0, q1, qy + qh * t - .009, qy + qh * t + .009, .022, tint='#e8ecf0') for t in (.25, .75)]   # 방범창
                if d2 and k > 1 and r.random() < .16: ac(N, bc - .31, y0 - .12)
            gx = x0 + .05 if s < 0 else x1 - .10; N.bar(gx, gx + .05, .1, hh - .3, .02, .08, '#d8b858', skip='tb')   # 가스관
        N.bar(xc - tw - .10, xc - tw - .04, 0, hh, .02, .09, '#a8a4a4', skip='tb')
    # 옆벽
    for q, f in enumerate(EN): endwall(f, st, n, hh, nm, hi, dn(f, f.L / 2), bd, MUR.get((nm, q)))
    # 옥상
    for f in (S, N, *EN): f.bar(-.08, f.L + .08, hh - .10, hh + .10, -.14, .10, mix(st['b'], '#ffffff', .55), skip='')
    q = [S.p(0, hh - .02, 0), S.p(L, hh - .02, 0), N.p(0, hh - .02, 0), N.p(L, hh - .02, 0)]; g.face(q, tint='#9a98a8'); ry = S.ry; mid = [(q[0][i] + q[2][i]) / 2 for i in range(3)]; t = T(mid[0], mid[2], ry, hh)
    if st['c'] == 14:   # 박공지붕
        H = .95; e = .34; D2 = math.dist(q[1], q[2]) / 2
        for f, s in ((S, 1), (N, -1)):
            k = max(1, round((L + .6) / 1.4)); sl = lambda x, v: f.p(-.3 + (L + .6) * x / k, hh + .04 - .14 + (H + .14) * v, e - (D2 + e) * v); C3 = f.n[0], 1.2, f.n[1]
            for i in range(k): g.face([sl(i, 0), sl(i + 1, 0), sl(i + 1, 1), sl(i, 1)], 'w_rib0', None, WP('#5fae8c', 1.0)); g.face([sl(i + 1, 0), sl(i, 0), f.p(-.3 + (L + .6) * i / k, hh - .06, 0), f.p(-.3 + (L + .6) * (i + 1) / k, hh - .06, 0)], tint='#d8e0d4')
        for f in EN: c = f.L / 2; g.face([f.p(0, hh, .02), f.p(f.L, hh, .02), f.p(c, hh + H - .04, .02)], tint=st['w']); g.lathe(f.p(c, hh + .34, .0), [(.0, 0), (.0, 0)], 4) if 0 else f.q(c - .16, c + .16, hh + .22, hh + .5, .03, 's_1', em=.95)
    elif not hi:   # 물탱크·안테나·환기구
        for i, a in enumerate((-L * .30, L * .18)): p = t(a, 0, -.2); g.lathe(p, [(.42, 0), (.46, .06), (.46, .5), (.40, .66), (.0, .74)], 11, ('#f0c04a', '#7ab4e0')[i]); g.lathe(p, [(.475, .24), (.475, .32)], 11, '#ffffff')
        p = t(L * .38, 0, .2); g.tube(p, (p[0], p[1] + 1.3, p[2]), .02, .015, 4, '#c8ccd6'); [g.tube(t(L * .38 - .3 * q, .8 + .16 * i, .2), t(L * .38 + .3 * q, .8 + .16 * i, .2), .012, .012, 3, '#dfe3ea') for i, q in enumerate((1, .8, .6))]
    else: [(g.tube(t(a, 0, .3), t(a, 2.1, .3), .03, .012, 4, '#c8ccd6'), g.ball(t(a, 2.12, .3), .07, '#ff4a4a', 1.4, 6, 4)) for a in (-L * .44, L * .44)]
MUR = {('1123', 1): 0, ('1124', 0): 1, ('1122', 1): 2, ('1120', 0): 0, ('1125', 1): 1, ('1413', 0): 2, ('1415', 0): 1, ('1412', 0): 0, ('1121', 1): 1}
def endwall(f, st, n, hh, nm, hi, d, bd, mur):
    L = f.L; E0, W0, B0 = WP(st['e'], .9), WP(st['w'], .80 if hi else .86), WP(st['g'], .95); acc = st['a']
    f.tile(0, L, 0, GF, 'w_brick1' if hi else 'w_plain0', B0 if hi else W0)
    if hi:
        f.tile(0, .3, GF, hh, 'w_plain0', W0); f.tile(L - .3, L, GF, hh, 'w_plain0', W0); y = GF + UF * 4; f.tile(.3, L - .3, GF, hh - UF * 1.9, 'w_rib0', E0); f.tile(.3, L - .3, hh - UF * 1.9, hh, 'w_plain0', W0); f.bar(0, L, GF - .05, GF + .07, 0, .06, st['w']); f.bar(.24, .32, GF, hh, 0, .05, mix(st['e'], '#ffffff', .3), skip='tb'); f.bar(L - .32, L - .24, GF, hh, 0, .05, mix(st['e'], '#ffffff', .3), skip='tb'); f.q(0, L, hh - UF * 2.05, hh - UF * 1.9, .015, tint=acc)
        flat_no(f, nm, L / 2, hh - UF * .98, L * .80, .95, mul(acc, .75)); d < 9 and flat_no(f, nm, L / 2, GF + UF * 1.0, L * .70, .8, '#ffffff'); r = random.Random(int(nm)); [f.q(L / 2 - .2, L / 2 + .2, GF + (k - 2) * UF + .42, GF + (k - 2) * UF + .76, .012, f's_{q}', em=.95 * q) for k in range(5, n - 1) for q in [int(r.random() < .4)]]
    else:
        f.tile(0, L, GF, hh, 'w_plain0', W0); f.q(0, L, 0, .42, .012, tint=st['g']); f.q(0, L, .46, .53, .012, tint=st['b']); [f.q(0, L, y, y + .16, .012, tint=st['b']) for y in (hh - 1.62,)]; f.q(0, L, hh - 1.72, hh - 1.67, .012, tint=acc)
        flat_no(f, nm, L / 2, hh - .86, L * .72, .82, mul(acc, .78))
        if mur is not None and d < 9: w = min(1.94, L - .14); hm = w * 1.35; f.q(L / 2 - w / 2 - .05, L / 2 + w / 2 + .05, .58, .68 + hm, .014, tint='#fff6e8'); f.q(L / 2 - w / 2, L / 2 + w / 2, .63, .63 + hm, .022, f'm_apt_mural{mur}', em=.38); q = f.p(L / 2, .63 + hm + .3, .02); g.tube(q, f.p(L / 2, .63 + hm + .3, .34), .02, .02, 4, IRON); globe(f.p(L / 2, .63 + hm + .26, .36), .07, 1.6, n=6, m=4); glow(f.p(L / 2, .63 + hm + .2, .4), .6, .5, 3.6)   # 벽화와 그 위의 등
        else: [(f.q(L / 2 - .2, L / 2 + .2, fy2 + .42, fy2 + .76, .012, f's_{q}', em=.95 * q)) for k in range(2, n - 1) for fy2 in [GF + (k - 2) * UF] for q in [int((k * 7 + int(nm)) % 3 == 0)]]
        f.bar(L - .16, L - .09, 0, hh, .0, .07, '#b8b2ac', skip='tb')

# ── 큰길 건너 배경 동: 두 집 × 두 층을 한 장으로 붙이고 기둥·계단탑·옥상만 입체 (동 하나 세모 150~450) ──
def facade(f, x0, x1, hh, cells, base, tint, r, em, half=False):   # 벽 한 폭을 두 층씩
    f.q(x0, x1, 0, GF, 0, base, (0, 0, .5 if half else 1, 1), tint, em); y = GF; a = r.choice((0, .5)) if half else 0
    while y < hh - .32: Y = min(hh - .3, y + UF * 2); f.q(x0, x1, y, Y, 0, jit(r, *cells), (a, 0, a + (.5 if half else 1), (Y - y) / (UF * 2)), mul(tint, r.uniform(.92, 1.06)), em); y = Y
    f.q(x0, x1, hh - .3, hh, 0, tint=mul(tint, .30))
def back(b, fp, d):
    st = b['RL']['st']; n = b['n']; hh = b['h']; nm = b['RL']['apt']; r = random.Random(zlib.crc32(nm.encode()) + b['i']); acc = st['a']; P = b['P']; em = 1.0; near = d < 16
    if st['k'] == 'n':   # 새 아파트: 높은 탑
        FS = [f for f in (Face(a, P[(i + 1) % len(P)]) for i, a in enumerate(P)) if f.L > .05]; dk = '#8a86b8'
        for f in FS:
            k = max(1, round(f.L / 2.4)) if f.L > 1.3 else 0
            if not k:
                for y in range(0, 4): f.q(0, f.L, hh * y / 4, hh * (y + 1) / 4, 0, tint=dk if f.L < .9 else '#c9cbe0')
            for i in range(k): facade(f, f.L * i / k, f.L * (i + 1) / k, hh, ('m_apt_fg0', 'm_apt_fg1', 'm_apt_fg2'), 'm_apt_bn' if i % 2 else 'm_apt_bs', (.96, .96, 1.04), r, em, True)
            f.bar(-.04, f.L + .04, hh - .12, hh + .22, -.2, .08, '#e4e4f0', skip='b'); f.q(0, f.L, hh - .24, hh - .16, .05, tint='#ffe0a0', em=1.25)   # 옥상 띠 불빛
        g.face([(p[0], hh, p[1]) for p in P[::-1]], tint='#8a88a0') if len(P) < 5 else None; c = fp.representative_point() if not fp.contains(fp.centroid) else fp.centroid; s = min(1.6, math.sqrt(fp.area) * .32); t = T(c.x, c.y, FS[0].ry, hh); kd = b['i'] % 3
        slab(t, s * 2, s * 1.6, -.4, 1.1, .1, '#d6d6e8', 1)
        if kd == 0: [slab(t, .16, .16, 1.0, 2.5, .03, '#eeeef8', 1, cx=sx * s * .8, cz=sz * s * .6) for sx in (-1, 1) for sz in (-1, 1)]; slab(t, s * 2.3, s * 1.9, 2.45, 2.65, .3, '#eeeef8', 2, ''); slab(t, s * 2.34, s * 1.94, 2.36, 2.46, .3, '#ffe0a0', 2, 'tb', em=1.2)
        if kd == 1: slab(t, s * 1.3, s * 1.1, 1.1, 2.0, .1, '#c3c3dc', 1); slab(t, s * 1.34, s * 1.14, 1.72, 1.82, .1, '#9ad8ff', 1, 'tb', em=1.1)
        if kd == 2: h = Face(t(s, 0, 0)[::2], t(-s, 0, 0)[::2]); barrel(h, 0, h.L, -s * .7, s * .7, hh + 1.0, .9, '#c8cae4', 6)
        q = t(0, 2.0, 0); g.tube(q, (q[0], q[1] + 1.8, q[2]), .05, .02, 4, '#c8c8d8', cap=False); g.ball((q[0], q[1] + 1.85, q[2]), .13, '#ff4a4a', 1.5, 6, 4)
        if near:
            f = max(FS, key=lambda f: f.L); flat_no(f, nm, f.L / 2, hh - 1.7, min(1.9, f.L * .7), .9, '#fff2d8', .06)
        return
    S, N, EN = split(b); m = max(1, round(S.L / 4.9)); W0 = (1, .98, .95) if n < 9 else (1, 1, 1.02)
    for f, cs, bs in ((S, ('m_apt_fs0', 'm_apt_fs1', 'm_apt_fs2', 'm_apt_fs3'), 'm_apt_bs'), (N, ('m_apt_fn0', 'm_apt_fn1'), 'm_apt_bn')):
        for i in range(m): facade(f, f.L * i / m, f.L * (i + 1) / m, hh, cs, bs, W0, r, em)
    [S.bar(S.L * i / m - .07, S.L * i / m + .07, 0, hh, 0, .30, mix(st['b'], '#ffffff', .2), skip='tb') for i in range(m + 1)]
    for i in range(m):   # 계단탑 머리
        xc = (i + .5) * N.L / m; N.bar(xc - .72, xc + .72, hh - .2, hh + (1.1 if n > 9 else .5), -1.2 if n > 9 else -.5, .3, st['w'], skip='b'); near and barrel(N, xc - .8, xc + .8, -1.2 if n > 9 else -.5, .4, hh + (1.08 if n > 9 else .48), .36, acc, 4)
    for f in EN:   # 옆벽
        w = f.L; ec = lin(st['e'] if n > 9 else st['w']); f.q(0, w, 0, GF, 0, tint=st['g'])
        k = max(2, round((hh - GF) / 3)); [f.q(0, w, GF + (hh - GF) * i / k, GF + (hh - GF) * (i + 1) / k, 0, tint=ec) for i in range(k)]; f.q(0, w, hh - 1.75, hh - 1.58, .012, tint=acc)
        if near: flat_no(f, nm, w / 2, hh - .86, w * .7, .8, mul(acc, .78))
        for y in range(2, n - 1): (y * 5 + b['i']) % 4 == 0 and f.q(w / 2 - .18, w / 2 + .18, GF + (y - 2) * UF + .4, GF + (y - 2) * UF + .74, .012, tint='#ffd48a', em=1.0)
    for f in (S, N, *EN): f.bar(-.06, f.L + .06, hh - .08, hh + .10, -.14, .08, mix(st['b'], '#ffffff', .5), skip='b' if d > 8 else '')
    if n < 9: t = T(fp.centroid.x, fp.centroid.y, S.ry, hh); d < 22 and g.lathe(t(-S.L * .3, 0, 0), [(.46, 0), (.46, .5), (.36, .7), (0, .74)], 8, '#f0c04a')
    else: t = T(fp.centroid.x, fp.centroid.y, S.ry, hh); p = t(S.L * .42, 0, 0); g.tube(p, (p[0], p[1] + 2, p[2]), .03, .015, 3, '#c8ccd6', cap=False); g.ball((p[0], p[1] + 2, p[2]), .09, '#ff4a4a', 1.5, 5, 4)
HR = {}; FAR = []   # HR: 동 → (앞면, 뒷면, 옆면들, 계단 수, 단지 색)
for _b, _fp in MY:
    _d = PLAY.distance(_fp); _c = _b['at']
    if _b['i'] == 46 or _d < 7 and 1040 < _c[0] < 1600 and _b['RL']['apt'] not in ('111', '112', '1514', '1515'): hero(_b, _fp); _S, _N, _E = split(_b); HR[_b['RL']['apt']] = (_S, _N, _E, max(1, round(_S.L / 4.9)), _b['RL']['st'])
    else: back(_b, _fp, _d); FAR.append((_b, _fp, _d))

# ── 소품 (세울 때마다 막는 모양도 같이) ──
def quad(P, want, tint, **k): P = [np.asarray(p, float) for p in P]; n = np.cross(P[1] - P[0], P[-1] - P[0]); g.face(P if n @ np.asarray(want, float) >= 0 else P[::-1], tint=tint, **k)
def lantern(x, z, u=(1, 0), h=3.45, col='#b8743c'):   # 휘어진 나무 기둥 등(목표 그림의 등). u = 등이 뻗는 쪽
    n = math.hypot(*u); u = (u[0] / n, u[1] / n); g.lathe((x, 0, z), [(.17, 0), (.16, .08), (.07, .5)], 7, mul(col, .7)); p = lambda a, y: (x + u[0] * a, y, z + u[1] * a); g.tube(p(0, .5), p(0, h + .1), .062, .05, 6, col, cap=False); Q = [(0, h + .08), (.09, h + .34), (.30, h + .47), (.52, h + .42)]; [g.tube(p(*a), p(*b), .05, .044, 5, col, cap=False) for a, b in zip(Q, Q[1:])]; g.lathe(p(.52, h + .27), [(.13, 0), (.09, .09), (.0, .17)], 7, mul(col, .6)); g.lathe(p(.52, h - .04), [(.0, 0), (.085, .02), (.148, .09), (.158, .18), (.12, .29), (.0, .31)], 11, '#ffe3a4', 1.42); LAMPS.append(p(.52, h - .08)); solid('c', x, z, .1); USED.append((x, z))
def stub(x, z, col='#e8e2d6'): g.lathe((x, 0, z), [(.075, 0), (.065, .34), (.075, .36)], 7, col); g.lathe((x, .36, z), [(.07, 0), (.075, .09), (.0, .12)], 7, '#ffe2a0', 1.4); glow((x, .32, z), .5, .5, 1.6)   # 화단 낮은 등
def bench(x, z, ry, col=OAK, back=True):
    t = T(x, z, ry); slab(t, 1.25, .36, .24, .31, .06, col, 1, ''); back and slab(T(*t(0, 0, -.2)[::2], ry), 1.25, .07, .40, .62, .03, col, 1, ''); [bx(t, ry, a, 0, -.04, .07, .26 if not back else .5, .3 if not back else .1, IRON) for a in (-.45, .45)]; back and [bx(t, ry, a, 0, .08, .07, .25, .07, IRON) for a in (-.45, .45)]; sbx(x, z, 1.25, .42, ry); USED.append((x, z))
def bulbs(a, b, n=9, sag=.4):   # 전구 줄
    P = [tuple(a[i] + (b[i] - a[i]) * t - (sag * 4 * t * (1 - t) if i == 1 else 0) for i in range(3)) for t in [k / n for k in range(n + 1)]]; [g.tube(p, q, .011, .011, 3, '#2a2438', cap=False) for p, q in zip(P, P[1:])]; [g.ball((p[0], p[1] - .06, p[2]), .058, ('#ffd070', '#ff9a8a', '#9ae0ff', '#ffe9a8')[i % 4], 1.7, 5, 3) for i, p in enumerate(P[1:-1])]; m = P[len(P) // 2]; glow((m[0], m[1] - .15, m[2]), 1.6, .4, 1.5)
def jeong(x, z, ry, r=1.35, roof='#4f8a78', half=True):   # 정자: 안을 지나다닐 수 있음(마주 보는 두 쪽이 트임)
    t = T(x, z, ry); P6 = [(r * math.cos(i / 6 * TAU), r * math.sin(i / 6 * TAU)) for i in range(6)]
    for i, (a, c) in enumerate(P6): p = t(a, 0, c); g.lathe(p, [(.13, 0), (.13, .1), (.075, .14), (.07, 1.95)], 7, '#a8623c'); solid('c', p[0], p[2], .09)
    for i in range(6):
        p, q = t(P6[i][0], 0, P6[i][1]), t(P6[(i + 1) % 6][0], 0, P6[(i + 1) % 6][1]); f = Face((q[0], q[2]), (p[0], p[2])) if 0 else Face((p[0], p[2]), (q[0], q[2])); f.bar(0, f.L, 1.80, 1.96, -.05, .05, '#c07a48', skip='')
        if i % 3 != 1: f.bar(.1, f.L - .1, .26, .34, -.30, .04, OAK, skip=''); f.bar(.1, f.L - .1, .56, .62, -.02, .03, '#a8623c', skip=''); [f.bar(k, k + .04, .34, .56, -.01, .02, '#a8623c', skip='tb') for k in np.linspace(.2, f.L - .24, 5)]; solid('line', (p[0], p[2]), (q[0], q[2]), .16)
    g.lathe(t(0, 1.94, 0), [(r * 1.46, -.10), (r * 1.50, .0), (r * 1.12, .24), (r * .66, .60), (.20, .98), (.13, 1.04)], 18, roof); g.lathe(t(0, 1.94, 0), [(.0, .55), (r * 1.46, -.10)], 18, '#d8a468', .32); g.lathe(t(0, 2.96, 0), [(.15, 0), (.17, .07), (.08, .15), (.12, .24), (.0, .36)], 9, '#f0c860'); globe(t(0, 1.70, 0), .15, 1.6); g.tube(t(0, 1.8, 0), t(0, 2.4, 0), .015, .015, 4, '#5a3a2c', cap=False); glow(t(0, 1.5, 0), 1.1, 1.1, 7.5); USED.append((x, z))
def pyeong(x, z, ry, w=1.9, d=1.3):   # 평상과 간식
    t = T(x, z, ry); slab(t, w, d, .22, .33, .07, OAK, 1, ''); [slab(t, w, .012, .331, .333, .005, OAK2, 1, cz=c) for c in (-d / 4, 0, d / 4)]; [bx(t, ry, a, 0, c, .1, .23, .1, OAK2) for a in (-w * .4, w * .4) for c in (-d * .38, d * .38)]; g.lathe(t(-.3, .33, .1), [(.0, 0), (.26, .01), (.3, .06), (.27, .06), (.0, .035)], 11, '#e8e2f0'); [g.ball(t(-.3 + a, .43, .1 + c), .075, q, .1, 7, 4) for a, c, q in ((-.1, 0, '#ff8a2c'), (.07, .07, '#ffa03c'), (.05, -.1, '#e8503c'), (-.02, .11, '#ff8a2c'))]; slab(t, .5, .36, .33, .37, .05, '#e8707a', 1, cx=.45, cz=-.2); sbx(x, z, w, d, ry); USED.append((x, z))
def bike(t, col, a=0, c=0):   # 자전거. t = 자리, a·c = 밀기
    q = lambda x, y, z=0: t(a + z, y, c + x)
    for x in (-.32, .32):
        V = [q(x + r * math.cos(i / 10 * TAU), .22 + r * math.sin(i / 10 * TAU), z) for i in range(10) for r, z in ((.21, -.018), (.21, .018), (.165, 0))]; g.mesh(V, [[i * 3 + j, i * 3 + (j + 1) % 3, ((i + 1) % 10) * 3 + (j + 1) % 3, ((i + 1) % 10) * 3 + j] for i in range(10) for j in range(3)], '#3a3c4c')
    [g.tube(q(*u), q(*v), .022, .022, 4, col, cap=False) for u, v in (((-.32, .22), (-.1, .46)), ((-.1, .46), (.22, .48)), ((-.02, .22), (.22, .48)), ((-.12, .54), (-.02, .22)), ((-.32, .22), (-.02, .22)), ((.32, .22), (.2, .60)))]; g.ball(q(-.12, .56), (.05, .03, .09), '#3a2c34', 0, 6, 4); g.tube(q(.2, .60, -.14), q(.2, .60, .14), .015, .015, 4, '#2c2e3a'); g.box(q(.36, .42), (.16, .11, .12), 0, '#e8dcc8', skip='')
def bikeshed(x, z, ry, n=4, col='#3a86c8', sign=True):   # 자전거 보관대(폭 n×.62)
    t = T(x, z, ry); w = n * .62 + .2; f = Face(t(w / 2, 0, .55)[::2], t(-w / 2, 0, .55)[::2]); [(g.tube(t(a, 0, -.42), t(a, 1.35, -.42), .04, .04, 6, '#e8ecf0', cap=False), g.tube(t(a, 1.35, -.42), t(a, 1.5, .3), .035, .03, 5, '#e8ecf0', cap=False)) for a in (-w / 2 + .1, w / 2 - .1)]
    Q = [(-.62, 1.24), (-.40, 1.46), (-.05, 1.58), (.30, 1.58), (.62, 1.46)]
    for (c0, y0), (c1, y1) in zip(Q, Q[1:]): quad([t(-w / 2, y0, c0), t(w / 2, y0, c0), t(w / 2, y1, c1), t(-w / 2, y1, c1)], (0, 1, 0), mix(col, '#ffffff', .06)); quad([t(-w / 2, y0 - .03, c0), t(w / 2, y0 - .03, c0), t(w / 2, y1 - .03, c1), t(-w / 2, y1 - .03, c1)], (0, -1, 0), mix(col, '#ffffff', .35), em=.3)
    sg = SG.get(('자전거 보관대', '#3a86c8', '#ffffff', 0)); sign and sg and f.bar(w / 2 - .7, w / 2 + .7, 1.40, 1.66, .06, .10, col, .5, '', sg, 1.0); bx(t, ry, 0, 1.36, 0, w - .5, .03, .06, '#fff6dc', em=1.4, skip='t'); glow(t(0, 1.3, 0), w * .7, .4, 2.6, (1, .9, .7)); bx(t, ry, 0, .28, -.4, w - .2, .04, .04, '#c8ccd6', skip='')
    [bike(t, ('#e8604a', '#4aa8d8', '#f2b83c', '#6ab87a', '#c87ac0', '#f4f4f6')[(i * 5 + int(abs(x))) % 6], -w / 2 + .42 + i * .62, .02) for i in range(n) if (i * 7 + int(abs(z))) % 5]; sbx(x, z, w, 1.05, ry); USED.append((x, z))
def recycle(x, z, ry, n=6):   # 분리수거장
    t = T(x, z, ry); w = n * .68 + .3; f = Face(t(w / 2, 0, .62)[::2], t(-w / 2, 0, .62)[::2]); [(slab(t, w, .08, y0, y1, .03, c, 1, '' if y1 > 1 else 'bt', cz=-.6), [slab(t, .08, 1.2, y0, y1, .03, c, 1, '' if y1 > 1 else 'bt', cx=a) for a in (-w / 2 + .04, w / 2 - .04)]) for y0, y1, c in ((0, .42, '#5cb88c'), (.42, .52, '#f8f4ea'), (.52, 1.35, '#a8dcc0'))]; slab(t, w + .3, 1.55, 1.72, 1.84, .16, '#3fae74', 2, '', bev=.05, tt='#5cc48c'); [g.tube(t(a, 0, .58), t(a, 1.72, .58), .045, .045, 6, '#e8ecf0', cap=False) for a in (-w / 2 + .06, w / 2 - .06)]; [g.tube(t(a, 1.3, -.58), t(a, 1.72, -.58), .035, .035, 5, '#e8ecf0', cap=False) for a in (-w / 2 + .06, w / 2 - .06)]
    sg = SG.get(('분리수거', '#2f9a5a', '#ffffff', 0)); sg and f.bar(w / 2 - .75, w / 2 + .75, 1.84, 2.18, .02, .1, '#2f9a5a', .5, '', sg, 1.0); bx(t, ry, 0, 1.64, 0, w - .6, .05, .09, '#fffbe8', em=1.7, skip='t'); glow(t(0, 1.58, .1), w * .8, .7, 6, (1, .95, .82)); q = t(0, .85, -.54); g.light.append((q, (w * .8, .8), f.n, (1, .95, .82), .8))
    for i in range(n): c = ('#3a86d8', '#3fae68', '#f0b43c', '#e0604c', '#9a68c8', '#7a8a48')[i % 6]; a = -w / 2 + .49 + i * .68; ti = T(*t(a, 0, -.18)[::2], ry); slab(ti, .58, .56, .03, .66, .09, c, 2, '', bev=.03); slab(ti, .62, .60, .66, .74, .1, mul(c, .75), 2, 'b', bev=.04); p = ti(0, .38, .284); fb = Face(ti(.27, 0, .284)[::2], ti(-.27, 0, .284)[::2]); fb.q(.0, .54, .24, .50, .004, f'm_apt_bin{i % 6}', em=.35)
    r = random.Random(int(abs(x * 7))); [g.ball(t(r.uniform(-w * .4, w * .4), .16, .42), (.2, .17, .16), jit(r, '#f4f0e8', '#f6d86a', '#a8d8e8', '#f4f0e8'), 0, 7, 4, bump=.15, seed=i) for i in range(4)]; sbx(x, z, w, 1.3, ry); USED.append((x, z))
def clothbox(x, z, ry): t = T(x, z, ry); slab(t, .72, .66, 0, .98, .12, '#2f9a68', 2, '', bev=.12); f = Face(t(.33, 0, .33)[::2], t(-.33, 0, .33)[::2]); f.q(.06, .60, .30, .60, .006, 'm_apt_cloth', em=.4); f.bar(.10, .56, .68, .78, 0, .07, '#e8ecf0', skip=''); sbx(x, z, .72, .66, ry); USED.append((x, z))
def locker_(x, z, ry): t = T(x, z, ry); g.box((x, 0, z), (1.75, 1.18, .5), ry, '#d8dce4', cells={'f': ('m_apt_lock', 1.0)}); slab(t, 2.0, .95, 1.42, 1.52, .12, '#2f6fc0', 2, '', cz=.12); [bx(t, ry, a, 1.1, -.1, .06, .34, .06, IRON) for a in (-.7, .7)]; g.light.append((t(0, .8, .34), (1.5, .7), (math.sin(ry), math.cos(ry)), (.95, .9, 1), 1.7)); sbx(x, z, 1.75, .55, ry); USED.append((x, z))
def signb(x, z, ry, cell='m_apt_map', w=1.5, h=.95, col='#3a5a4a', em=.95):   # 다리 달린 판(안내도·게시판·놀이터 이름)
    t = T(x, z, ry); [g.tube(t(a, 0, 0), t(a, .5 + h, 0), .045, .04, 6, IRON) for a in (-w / 2 + .1, w / 2 - .1)]; g.box(t(0, .42, .02), (w, h, .07), ry, col, cells={'f': (cell, em)}, skip=''); slab(t, w + .2, .34, .46 + h, .54 + h, .06, col, 1, ''); g.light.append((t(0, .4 + h / 2, .14), (w, h), (math.sin(ry), math.cos(ry)), (1, .95, .8), .7)); sbx(x, z, w, .2, ry); USED.append((x, z))
def guard(x, z, ry, acc):   # 경비실
    t = T(x, z, ry); slab(t, 1.45, 1.3, 0, .5, .16, '#c88a68', 2); slab(t, 1.40, 1.25, .5, 1.62, .16, '#f6efe0', 2)
    for q, L in ((0, 1.4), (1, 1.25), (2, 1.4), (3, 1.25)): a = ry + q * math.pi / 2; k = T(x, z, a); o = .625 if q % 2 == 0 else .70; f = Face(k(.5, 0, o)[::2], k(-.5, 0, o)[::2]); q != 2 and (f.q(.08, .92, .68, 1.36, .012, 'b_w10', (0, 0, .7, 1), em=1.0), f.bar(.04, .96, .62, .68, 0, .07, '#ffffff', skip=''), g.light.append((f.p(.5, 1.0, .08), (.9, .7), f.n, WARM, 1.6))); q == 2 and f.q(.24, .76, .03, 1.24, .012, 'm_door0', em=.6)
    slab(t, 1.95, 1.8, 1.62, 1.80, .3, acc, 3, '', bev=.10, tt=mix(acc, '#ffffff', .2)); f = Face(t(.6, 0, .9)[::2], t(-.6, 0, .9)[::2]); sg = SG.get(('경비실', '#3a4a5c', '#ffffff', 0)); sg and f.bar(.05, 1.15, 1.80, 2.12, -.12, -.04, '#3a4a5c', .5, '', sg, 1.0); glow(t(0, 1.58, .82), .9, .3, 3); globe(t(.62, 1.92, .0), .09, 1.6, '#ff8a5a', 6, 4); sbx(x, z, 1.45, 1.3, ry); USED.append((x, z))
def boom(x, z, ry, L=1.45, up=.9):   # 차단기: 막대는 들려 있음(지나다님)
    t = T(x, z, ry); slab(t, .3, .3, 0, .78, .07, '#f2b83c', 2, '', bev=.05); a, b = t(.06, .66, 0), t(.06 + L * math.cos(up), .66 + L * math.sin(up), 0); n = 7; P = [tuple(a[i] + (b[i] - a[i]) * k / n for i in range(3)) for k in range(n + 1)]; [g.tube(p, q, .035, .035, 5, '#e84a3c' if i % 2 else '#fbf7f2', cap=i == n - 1) for i, (p, q) in enumerate(zip(P, P[1:]))]; globe(t(0, .86, 0), .07, 1.5, '#ff7a4a', 6, 4); solid('c', x, z, .17); USED.append((x, z))
def mun(a, b, text, acc, h=2.75):   # 문주: 길 위로 넘어가는 둥근 문
    L = math.dist(a, b); f = Face(b, a); ry = f.ry
    for p in (a, b): t = T(*p, ry); slab(t, .56, .56, 0, .42, .1, '#c8b8b0', 2, '', bev=.05); slab(t, .42, .42, .42, h, .1, '#f6f0e6', 2, 't'); slab(t, .46, .46, 1.9, 1.98, .1, '#ffe2a0', 2, 'tb', em=1.2); solid('c', *p, .32); USED.append(p)
    n = 9; Q = [(-.42 + (L + .84) * i / n, h - .02 + .50 * math.sin(math.pi * i / n)) for i in range(n + 1)]; H = .46
    for (x0, y0), (x1, y1) in zip(Q, Q[1:]): [g.face(v, tint=c, em=e) for v, c, e in (([f.p(x0, y0, .30), f.p(x1, y1, .30), f.p(x1, y1 + H, .30), f.p(x0, y0 + H, .30)], acc, .3), ([f.p(x1, y1, -.30), f.p(x0, y0, -.30), f.p(x0, y0 + H, -.30), f.p(x1, y1 + H, -.30)], acc, .3), ([f.p(x0, y0 + H, .30), f.p(x1, y1 + H, .30), f.p(x1, y1 + H, -.30), f.p(x0, y0 + H, -.30)], mix(acc, '#ffffff', .3), 0), ([f.p(x0, y0, -.30), f.p(x1, y1, -.30), f.p(x1, y1, .30), f.p(x0, y0, .30)], '#ffe6b8', .55))]
    [g.face(v, tint=acc) for v in ([f.p(Q[0][0], Q[0][1], -.3), f.p(Q[0][0], Q[0][1], .3), f.p(Q[0][0], Q[0][1] + H, .3), f.p(Q[0][0], Q[0][1] + H, -.3)], [f.p(Q[-1][0], Q[-1][1], .3), f.p(Q[-1][0], Q[-1][1], -.3), f.p(Q[-1][0], Q[-1][1] + H, -.3), f.p(Q[-1][0], Q[-1][1] + H, .3)])]
    sg = SG.get((text, acc, '#ffffff', 0)); y = h + .40; w = min(1.9, L * .8); k = Face(a, b)
    for q in (f, k): sg and (q.bar(L / 2 - w / 2, L / 2 + w / 2, y, y + .52, .28, .40, acc, .6, '', sg, 1.05), g.light.append((q.p(L / 2, y + .2, .5), (w, .4), q.n, mix(acc, '#ffffff', .4), 1.2)))
    glow(f.p(L / 2, h + .3, 0), L * .7, .4, 4.5)
def bump(x, z, ry, w=1.42):   # 과속 방지턱
    t = T(x, z, ry); n = 6
    for i in range(n): a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n; [quad([t(a, y0, c0), t(b, y0, c0), t(b, y1, c1), t(a, y1, c1)], (0, 1, 0), '#f4c23c' if (i + q) % 2 else '#4a4658') for q, (c0, y0, c1, y1) in enumerate(((.2, .012, .07, .055), (.07, .055, -.07, .055), (-.07, .055, -.2, .012)))]
def bay(p, u, n, d=2.05, w=1.18, cars=(), col=None, seed=0, one=False):   # 주차 칸 n 개. p = 첫 칸 안쪽 모서리, u = 줄 방향, 차는 u 의 오른쪽(시계 방향)으로 놓임
    v = (-u[1], u[0]); P = lambda s, t: (p[0] + u[0] * s + v[0] * t, .013, p[1] + u[1] * s + v[1] * t); ry = math.atan2(-v[1], v[0]); r = random.Random(seed)
    for i in range(n + 1): quadp('paint', [P(i * w - .03, 0), P(i * w + .03, 0), P(i * w + .03, d), P(i * w - .03, d)], WHITE)
    quadp('paint', [P(-.03, -.03), P(n * w + .03, -.03), P(n * w + .03, .03), P(-.03, .03)], WHITE)
    for i in range(n):
        if i in cars: q = P((i + .5) * w, d / 2 + .02); fl = r.random() < .35; g.car(q[0], q[2], ry + (math.pi if fl else 0), jit(r, *CANDY), 0, int(r.random() < .4)); sbx(q[0], q[2], 2.0, .92, ry); USED.append((q[0], q[2]))
        else: q = P((i + .5) * w, .3); quadp('paint', [P((i + .5) * w - .3, .16), P((i + .5) * w + .3, .16), P((i + .5) * w + .3, .26), P((i + .5) * w - .3, .26)], '#c8c4d0')

# ── 놀이터 기구 ──
def vec(t, a, b, c): p, o = t(a, b, c), t(0, 0, 0); return (p[0] - o[0], p[1] - o[1], p[2] - o[2])
def beam(p, q, w, h, col, em=0):   # 비스듬해도 되는 네모 막대
    p, q = np.asarray(p, float), np.asarray(q, float); d = (q - p) / np.linalg.norm(q - p); s = np.cross(d, (0, 1, 0)); s = s / np.linalg.norm(s) if np.linalg.norm(s) > .05 else np.array((1., 0, 0)); u = np.cross(s, d); K = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; A = [p + s * a * w / 2 + u * b * h / 2 for a, b in K]; B = [q + s * a * w / 2 + u * b * h / 2 for a, b in K]
    for i, n in enumerate((-u, s, u, -s)): j = (i + 1) % 4; quad([A[i], A[j], B[j], B[i]], n, col, em=em)
    quad(A, -d, col, em=em); quad(B, d, col, em=em)
def plate(t, pts, c0, c1, col):   # 세운 두꺼운 판(지느러미·날개). pts = (a, b) 도는 순서 상관없음
    F = [t(a, b, c1) for a, b in pts]; B = [t(a, b, c0) for a, b in pts]; m = np.mean(F, 0); quad(F, vec(t, 0, 0, 1), col); quad(B, vec(t, 0, 0, -1), col)
    for i in range(len(pts)): j = (i + 1) % len(pts); e = (np.array(F[i]) + F[j]) / 2 - m; quad([F[i], F[j], B[j], B[i]], e, mul(col, .85))
def chute(t, Q, w=.52, col='#ffcf4a', h=.17, a=0):   # 미끄럼판. Q = [(앞으로, 높이)…]
    U, D0, X = (0, 1, 0), (0, -1, 0), vec(t, 1, 0, 0)
    for (c0, y0), (c1, y1) in zip(Q, Q[1:]):
        L = lambda x, k, b=0: t(a + x, (y1 if k else y0) + b, c1 if k else c0); quad([L(-w / 2, 0), L(w / 2, 0), L(w / 2, 1), L(-w / 2, 1)], U, mix(col, '#ffffff', .25)); quad([L(-w / 2 - .06, 0, -.05), L(w / 2 + .06, 0, -.05), L(w / 2 + .06, 1, -.05), L(-w / 2 - .06, 1, -.05)], D0, mul(col, .75))
        for s in (-1, 1): i, o = s * w / 2, s * (w / 2 + .06); quad([L(i, 0), L(i, 1), L(i, 1, h), L(i, 0, h)], [-s * v for v in X], mul(col, .92)); quad([L(o, 0, -.05), L(o, 1, -.05), L(o, 1, h), L(o, 0, h)], [s * v for v in X], col); quad([L(i, 0, h), L(i, 1, h), L(o, 1, h), L(o, 0, h)], U, col)
    p, q = t(a, 0, Q[0][0]), t(a, 0, Q[-1][0]); solid('line', p[::2], q[::2], w / 2)
def ladder(t, c, y1, w=.5, col='#f4f6fa', a=0, lean=.35): [g.tube(t(a + s * w / 2, 0, c - lean), t(a + s * w / 2, y1 + .32, c), .035, .035, 6, col) for s in (-1, 1)]; n = int(y1 / .24); [g.tube(t(a - w / 2, y1 * (i + 1) / (n + 1), c - lean + lean * (i + 1) / (n + 1) * y1 / (y1 + .32)), t(a + w / 2, y1 * (i + 1) / (n + 1), c - lean + lean * (i + 1) / (n + 1) * y1 / (y1 + .32)), .026, .026, 5, col, cap=False) for i in range(n)]; p = t(a, 0, c - lean / 2); solid('c', p[0], p[2], w / 2)
def eye(p, r, look): g.ball(p, r, '#ffffff', .15, 7, 4); g.ball(tuple(a + b * r * .55 for a, b in zip(p, look)), r * .62, '#22243a', 0, 6, 4); g.ball(tuple(a + b * r * 1.02 + c for a, b, c in zip(p, look, (0, r * .3, 0))), r * .2, '#ffffff', .9, 4, 3)
def oval(x, z, a, c, ry, k=14): t = T(x, z, ry); solid('poly', [t(a * math.cos(i / k * TAU), 0, c * math.sin(i / k * TAU))[::2] for i in range(k)])
def whale(x, z, ry):   # 11단지 고래 놀이터
    t = T(x, z, ry); B = '#4a9ee2'; g.ball(t(0, .66, 0), (1.5, .84, .98), B, 0, 18, 11); g.ball(t(.16, .40, 0), (1.44, .62, .955), '#f4f8ff', 0, 18, 9); g.tube(t(-1.15, .80, 0), t(-1.62, 1.12, 0), .40, .26, 10, B, cap=False); g.tube(t(-1.62, 1.12, 0), t(-1.90, 1.56, 0), .26, .14, 10, B, cap=False)
    for s in (-1, 1): g.ball(t(-2.02, 1.68, s * .30), (.27, .10, .38), mul(B, .92), 0, 9, 5); g.ball(t(.42, .30, s * .98), (.42, .09, .30), mul(B, .9), 0, 9, 5); eye(t(1.03, .80, s * .66), .125, vec(t, .45, .1, s * .9)); g.ball(t(1.20, .56, s * .60), (.09, .05, .08), '#ff9ab0', .1, 7, 4); [g.tube(t(1.60 * math.cos(v), .50 - .05 * math.cos(v * 3), .98 * math.sin(v) * s), t(1.60 * math.cos(v + .16), .50 - .05 * math.cos(v * 3 + .48), .98 * math.sin(v + .16) * s), .022, .022, 4, '#2a4a7a', cap=False) for v in (.0, .16, .32)]
    g.lathe(t(.42, 1.44, 0), [(.13, 0), (.10, .06), (.05, .07)], 9, mul(B, .7)); g.tube(t(.42, 1.46, 0), t(.42, 1.98, 0), .055, .085, 7, '#d8f2ff', .75, cap=False); [g.ball(t(.42 + .30 * math.cos(i / 6 * TAU), 2.02 + .1 * (i % 2), .30 * math.sin(i / 6 * TAU)), .12, '#e4f6ff', .7, 7, 5) for i in range(6)]; g.ball(t(.42, 2.16, 0), .17, '#eefaff', .75, 8, 5); glow(t(.42, 2.0, 0), .9, .6, 2.2, (.8, .95, 1))
    slab(t, .8, .8, 1.40, 1.50, .16, '#ffcf4a', 2, '', cx=-.42); [g.tube(t(-.80, 1.5, c), t(-.80, 1.92, c), .03, .03, 5, '#ff7a5a', cap=False) for c in (-.36, .36)]; g.tube(t(-.80, 1.92, -.36), t(-.80, 1.92, .36), .03, .03, 5, '#ff7a5a', cap=False); chute(t, [(.38, 1.46), (.72, 1.38), (1.45, .55), (1.80, .22), (2.10, .16)], .52, '#ff8a5a', a=-.42); ladder(t, -.42, 1.45, .5, '#ffe9a8', -.42, .62); oval(x, z, 1.5, .98, ry); p = t(-1.6, 0, 0); solid('c', p[0], p[2], .3); USED.append((x, z))
def shroom(p, k=1, cap='#e8503c', em=0, dots=True, n=14):   # 버섯
    x, y, z = p; g.lathe(p, [(.30 * k, 0), (.24 * k, .18 * k), (.22 * k, .55 * k)], 10, '#f8efdc', em * .5); g.lathe((x, y + .48 * k, z), [(.20 * k, .06 * k), (.62 * k, -.02 * k)][::-1], n, '#f2dcc0', .25 + em); g.lathe((x, y + .46 * k, z), [(.60 * k, 0), (.66 * k, .06 * k), (.62 * k, .22 * k), (.46 * k, .42 * k), (.24 * k, .54 * k), (0, .58 * k)], n, cap, em)
    dots and [g.ball((x + r * k * math.cos(a), y + .46 * k + h * k, z + r * k * math.sin(a)), (.10 * k, .05 * k, .10 * k) if h > .4 else (.085 * k, .085 * k, .085 * k), '#fff6e6', em * .6, 6, 4) for r, h, a in ((.0, .575, 0), (.40, .44, .4), (.40, .44, 2.5), (.40, .44, 4.6), (.60, .20, 1.4), (.60, .20, 3.5), (.60, .20, 5.6))]
def mushroom(x, z, ry):   # 12단지 버섯 집 놀이터
    t = T(x, z, ry); g.lathe((x, 0, z), [(.86, 0), (.74, .3), (.66, .9), (.70, 1.5)], 18, '#fbf0da'); g.lathe((x, 1.38, z), [(1.66, .0), (.66, .16)], 20, '#f6dfc0', .42); g.lathe((x, 1.30, z), [(1.62, .06), (1.74, .16), (1.68, .48), (1.36, .92), (.86, 1.26), (.36, 1.42), (0, 1.46)], 20, '#ea4f3e'); [g.ball((x + r * math.cos(a), 1.30 + h, z + r * math.sin(a)), (.24, .13, .24) if h > 1 else (.22, .20, .22), '#fff8ea', .08, 9, 5) for r, h, a in ((.0, 1.44, 0), (1.02, 1.10, .5), (1.02, 1.10, 2.6), (1.02, 1.10, 4.7), (1.52, .62, 1.55), (1.52, .62, 3.65), (1.52, .62, 5.75))]
    f = Face(t(.3, 0, .74)[::2], t(-.3, 0, .74)[::2]); f.bar(.02, .58, 0, .84, -.12, .05, '#a8623c', skip='b'); barrel(f, .02, .58, -.12, .05, .84, .24, '#a8623c', 6); g.ball(f.p(.48, .5, .08), .035, '#ffd86a', .5, 5, 4); f.bar(-.06, .66, 0, .05, 0, .3, '#c8b8b0')
    for a in (.95, -.95, 2.4): q = (x + .70 * math.sin(ry + a), .92, z + .70 * math.cos(ry + a)); g.tube(q, (q[0] + .06 * math.sin(ry + a), .92, q[2] + .06 * math.cos(ry + a)), .20, .20, 12, '#c8784a'); g.tube(q, (q[0] + .075 * math.sin(ry + a), .92, q[2] + .075 * math.cos(ry + a)), .145, .145, 12, '#ffdf96', 1.35); glow((q[0] + .3 * math.sin(ry + a), .92, q[2] + .3 * math.cos(ry + a)), .4, .4, 2.2, WARM, (math.sin(ry + a), math.cos(ry + a)))
    h = T(x, z, ry + math.pi / 2); chute(h, [(.62, 1.02), (.95, .95), (1.6, .36), (1.9, .18), (2.2, .15)], .52, '#ffcf4a'); solid('c', x, z, .84); glow((x, 1.2, z), 1.6, 1.0, 5)
    for a, c, k, col in ((-1.35, 1.15, .62, '#f6a83c'), (-1.95, .45, .5, '#8ac85a'), (-1.75, -.55, .72, '#5aa8e0'), (1.2, 1.35, .5, '#f08ab0')): p = t(a, 0, c); shroom(p, k, col, .12); solid('c', p[0], p[2], .22 * k + .06)
    USED.append((x, z))
def rocket(x, z, ry):   # 13단지 로켓 놀이터
    t = T(x, z, ry); W1, R1, B1 = '#f6f4f2', '#ee5a48', '#4a86d8'; g.lathe((x, 0, z), [(.34, .16), (.46, .34), (.40, .5)], 14, '#8a8fa8'); g.ball((x, .22, z), (.36, .22, .36), '#ffb43c', 1.0, 10, 5); [g.ball(t(.42 * math.cos(i * 1.05), .10, .42 * math.sin(i * 1.05)), .17, ('#ffd86a', '#ff9a4a')[i % 2], .85, 7, 4) for i in range(6)]; g.lathe((x, 0, z), [(.44, .46), (.62, .95), (.70, 1.55), (.66, 2.2), (.52, 2.75)], 18, W1); g.lathe((x, 2.72, z), [(.545, 0), (.40, .42), (.20, .78), (.05, .98), (0, 1.0)], 18, R1); g.lathe((x, 3.70, z), [(.0, 0), (.09, .04), (.09, .12), (0, .17)], 8, '#ffe07a', 1.5); [g.lathe((x, y, z), [(r, 0), (r + .02, .05), (r, .10)], 18, B1) for y, r in ((1.02, .645), (2.36, .640))]
    for i in range(4): plate(T(x, z, ry + i * math.pi / 2 + math.pi / 4), [(.50, .52), (1.02, .0), (1.10, .0), (1.05, .62), (.62, 1.45)], -.05, .05, R1); p = T(x, z, ry + i * math.pi / 2 + math.pi / 4)(1.0, 0, 0); solid('c', p[0], p[2], .1)
    for a, y in ((0, 1.72), (math.pi, 1.72), (.0, 2.14)): k = T(x, z, ry + a); r = .2 if y < 2 else .12; g.tube(k(0, y, .64), k(0, y, .74), r + .06, r + .05, 14, '#ffcf4a'); g.tube(k(0, y, .64), k(0, y, .755), r, r, 14, '#aee6ff', 1.25); glow(k(0, y, .95), .4, .4, 1.6, (.7, .9, 1), (math.sin(ry + a), math.cos(ry + a)))
    h = T(x, z, ry + math.pi / 2); chute(h, [(.60, 1.20), (.95, 1.12), (1.75, .42), (2.1, .18), (2.4, .15)], .52, '#ffcf4a'); h2 = T(x, z, ry - math.pi / 2); ladder(T(x, z, ry - math.pi / 2 + math.pi), -.66, 1.15, .46, '#dfe6f0', 0, .42); solid('c', x, z, .72); USED.append((x, z))
def planet(x, z, h, r, col, ring=None): g.tube((x, 0, z), (x, h, z), .05, .04, 6, '#e8ecf4', cap=False); g.ball((x, h + r * .8, z), r, col, .22, 11, 7); ring and (g.lathe((x, h + r * .8, z), [(r * 1.25, -.02), (r * 1.75, .06)], 18, ring, .3), g.lathe((x, h + r * .8, z), [(r * 1.75, .06), (r * 1.25, -.02)], 18, ring, .3)); solid('c', x, z, .09)
def dino(x, z, ry):   # 14단지 공룡 놀이터
    t = T(x, z, ry); G1, G2, Y1 = '#5cb86a', '#3f9a58', '#f6e09a'; g.ball(t(0, .98, 0), (1.05, .66, .66), G1, 0, 16, 10); g.ball(t(.12, .84, 0), (.96, .56, .62), Y1, 0, 14, 8); N1 = [(.78, 1.22, .34), (1.18, 1.72, .26), (1.36, 2.26, .20)]; [g.tube(t(p[0], p[1], 0), t(q[0], q[1], 0), p[2], q[2], 11, G1, cap=False) for p, q in zip(N1, N1[1:])]; g.ball(t(1.18, 1.72, 0), .265, G1, 0, 9, 6); g.ball(t(1.54, 2.40, 0), (.42, .27, .30), G1, 0, 12, 8); g.ball(t(1.74, 2.32, 0), (.26, .17, .24), mix(G1, '#ffffff', .25), 0, 9, 6)
    for s in (-1, 1):
        eye(t(1.50, 2.56, s * .22), .095, vec(t, .5, .15, s * .8)); g.ball(t(1.96, 2.38, s * .09), .025, '#2a4a34', 0, 5, 3); g.ball(t(1.62, 2.30, s * .25), (.07, .045, .04), '#ff9a9a', .1, 6, 4); g.tube(t(1.97, 2.27, 0), t(1.86, 2.22, s * .17), .016, .016, 4, '#2a4a34', cap=False); g.tube(t(1.86, 2.22, s * .17), t(1.70, 2.26, s * .25), .016, .012, 4, '#2a4a34', cap=False)
        for a in (-.55, .55): p = t(a, 0, s * .42); g.lathe(p, [(.27, 0), (.25, .1), (.21, .5), (.24, .8)], 10, G2); solid('c', p[0], p[2], .22)
        [g.ball(t(a, b, s * c), (.16, .13, .06), G2, 0, 7, 4) for a, b, c in ((-.30, 1.28, .56), (.25, 1.35, .52), (.02, 1.08, .655))]
    [g.lathe(t(a, b, 0), [(w, 0), (0, h)], 5, '#ff9a4a') for a, b, w, h in ((1.38, 2.62, .10, .22), (1.14, 2.20, .11, .24), (.92, 1.72, .12, .26), (.52, 1.52, .13, .28), (.16, 1.60, .13, .28))]
    h = T(x, z, ry - math.pi / 2); chute(h, [(.22, 1.60), (.55, 1.50), (1.35, .72), (1.95, .28), (2.40, .16), (2.7, .14)], .56, '#8fd87a'); slab(t, .7, .7, 1.52, 1.62, .14, '#ffcf4a', 2, '', cx=-.12); ladder(t, -.36, 1.55, .46, '#ffe9a8', -.12, .75); oval(x, z, 1.05, .66, ry); USED.append((x, z))
def castle(x, z, ry):   # 15단지 성 놀이터: 가운데 문은 지나다닐 수 있음
    t = T(x, z, ry); L1, P1 = '#c4b4e0', '#8a58bc'
    for s, r, h, roof in ((-1, .58, 2.15, '#9a68c8'), (1, .58, 1.75, '#4ab0a8')):
        p = t(s * 1.36, 0, 0); g.lathe(p, [(r + .10, 0), (r + .06, .18), (r, .26), (r * .96, h), (r + .10, h + .10), (r + .10, h + .30)], 16, L1); [g.box((p[0] + (r + .05) * math.cos(i / 8 * TAU), h + .30, p[2] + (r + .05) * math.sin(i / 8 * TAU)), (.13, .15, .24), -i / 8 * TAU, L1) for i in range(8)]; g.lathe((p[0], h + .30, p[2]), [(.02, .02), (r * .78, .0)][::-1], 14, '#ffe2a0', .8); g.lathe((p[0], h + .62, p[2]), [(r + .16, 0), (r * .62, .52), (.06, 1.12), (0, 1.14)], 16, roof); g.lathe((p[0], h + .30, p[2]), [(r * .74, 0), (r * .74, .34)], 14, '#e8dcf4', .1); g.tube((p[0], h + 1.7, p[2]), (p[0], h + 2.2, p[2]), .018, .014, 4, '#e8ecf4'); q = t(s * 1.36 + .36, 0, 0); g.face([(p[0], h + 2.18, p[2]), (p[0], h + 1.94, p[2]), (q[0], h + 2.06, q[2])], tint='#ff6a5a', em=.3); g.face([(p[0], h + 1.94, p[2]), (p[0], h + 2.18, p[2]), (q[0], h + 2.06, q[2])], tint='#ff6a5a', em=.3)
        solid('c', p[0], p[2], r + .06); g.lathe((p[0], h * .62, p[2]), [(r + .005, 0), (r + .02, .05), (r + .0, .10)], 16, P1)
        for a in (0, math.pi): k = T(p[0], p[2], ry + a); f = Face(k(.15, 0, r - .02)[::2], k(-.15, 0, r - .02)[::2]); f.q(.03, .27, h * .70, h * .70 + .30, .03, tint='#ffd98a', em=1.35); f.bar(-.01, .31, h * .70 - .05, h * .70, 0, .07, P1, skip=''); glow(f.p(.15, h * .7 + .15, .2), .3, .3, 1.5, WARM, f.n)
    for c in (-.34, .34):   # 다리(문 위)와 톱니
        f = Face(t(.84, 0, c)[::2], t(-.84, 0, c)[::2]) if c > 0 else Face(t(-.84, 0, c)[::2], t(.84, 0, c)[::2]); f.bar(0, f.L, 1.30, 1.74, -.05, .05, L1, skip=''); [f.bar(f.L * (i + .5) / 5 - .1, f.L * (i + .5) / 5 + .1, 1.74, 1.88, -.05, .05, L1, skip='b') for i in range(5)]; f.bar(0, f.L, 1.30, 1.37, .05, .07, P1); [f.bar(e0, e1, 1.0, 1.30, -.04, .04, L1, skip='') for e0, e1 in ((0, .18), (f.L - .18, f.L))]
    g.box(t(0, 1.28, 0), (1.7, .07, .66), ry, '#c89a6a', skip=''); glow(t(0, 1.2, 0), .9, .5, 4); globe(t(0, 1.17, 0), .08, 1.6, '#ffe2a0', 7, 5); chute(T(*t(1.36, 0, 0)[::2], ry), [(.55, 1.25), (.9, 1.16), (1.6, .46), (1.95, .2), (2.25, .15)], .5, '#ffcf4a'); ladder(T(*t(-1.36, 0, 0)[::2], ry + math.pi), -1.0 + .4, 1.2, .46, '#f6c8e0', 0, .4); USED.append((x, z))
def swing(x, z, ry, n=2, col='#ff7a5a', seed=0):
    t = T(x, z, ry); r = random.Random(seed + int(x * 10)); w = n * .92 + .3; H = 1.72; g.tube(t(-w / 2 - .08, H, 0), t(w / 2 + .08, H, 0), .05, .05, 7, col)
    for a in (-w / 2, w / 2): [g.tube(t(a, H, 0), t(a + (.10 if a > 0 else -.10), 0, c), .048, .048, 7, mix(col, '#ffffff', .1), cap=False) for c in (-.58, .58)]; g.tube(t(a, .8, -.31), t(a, .8, .31), .03, .03, 5, '#ffffff', cap=False); g.ball(t(a, H, 0), .075, '#ffcf4a', 0, 7, 4)
    for i in range(n): a = -w / 2 + .15 + .46 + i * .92; k = r.uniform(-.42, .42); c, y = 1.28 * math.sin(k), H - 1.28 * math.cos(k); [g.tube(t(a + s * .19, H, 0), t(a + s * .19, y, c), .011, .011, 3, '#c8ccd8', cap=False) for s in (-1, 1)]; p = t(a, y, c); g.box((p[0], p[1] - .05, p[2]), (.48, .05, .2), ry, ('#ffcf4a', '#5ab0e8', '#8fd87a')[i % 3], skip='')
    solid('poly', [t(a, 0, c)[::2] for a, c in ((-w / 2 - .1, -.2), (w / 2 + .1, -.2), (w / 2 + .1, .2), (-w / 2 - .1, .2))]); [solid('c', *t(a, 0, c)[::2], .08) for a in (-w / 2 - .08, w / 2 + .08) for c in (-.5, .5)]; USED.append((x, z))
def seesaw(x, z, ry, col='#5ab0e8', k=.2):
    t = T(x, z, ry); g.lathe((x, 0, z), [(.2, 0), (.1, .30), (.0, .36)], 8, '#ffcf4a'); A, B = t(-1.0 * math.cos(k), .36 - math.sin(k), 0), t(1.0 * math.cos(k), .36 + math.sin(k), 0); beam(A, B, .2, .06, col)
    for s in (-1, 1): q = t(s * .78 * math.cos(k), .36 + s * .78 * math.sin(k) + .06, 0); g.ball(q, (.15, .05, .13), '#ff7a5a', 0, 7, 4); q2 = t(s * .55 * math.cos(k), .36 + s * .55 * math.sin(k), 0); [g.tube(q2, (t(s * .55 * math.cos(k), 0, c)[0], q2[1] + .30, t(s * .55 * math.cos(k), 0, c)[2]), .018, .018, 4, '#f4f6fa') for c in (-.09, .09)]
    solid('line', A[::2], B[::2], .14); USED.append((x, z))
def springy(x, z, ry, kind=0):   # 흔들 말(오리·꿀벌·돌고래)
    t = T(x, z, ry); c, c2 = (('#ffd24a', '#ff9a3c'), ('#ffcf3c', '#3a3040'), ('#6ac0ea', '#f4f8ff'))[kind % 3]; [g.lathe((x, i * .06, z), [(.10, 0), (.13, .03), (.10, .06)], 9, ('#ff6a5a', '#f4f6fa')[i % 2]) for i in range(5)]; g.ball(t(0, .52, 0), (.36, .22, .2), c, 0, 9, 6); g.ball(t(.30, .80, 0), (.17, .17, .16), c, 0, 8, 5); kind % 3 != 1 and g.ball(t(.47, .77, 0), (.10, .05, .09), c2, 0, 7, 4); [eye(t(.38, .86, s * .11), .045, vec(t, .6, .1, s * .7)) for s in (-1, 1)]; g.ball(t(-.36, .64, 0), (.12, .10, .08), c if kind % 3 != 1 else c2, 0, 6, 4); kind % 3 == 1 and [g.lathe(t(a, .52, 0), [(.0, 0), (.0, 0)], 4) if 0 else g.ball(t(a, .52, 0), (.05, .225, .205), c2, 0, 8, 6) for a in (-.12, .10)]; g.tube(t(.16, .78, -.2), t(.16, .78, .2), .02, .02, 5, '#ff6a5a'); solid('c', x, z, .27); USED.append((x, z))
def jungle(x, z, ry, n=(3, 2, 3), s=.52):   # 정글짐
    t = T(x, z, ry); nx, ny, nz = n; CJ = ('#ff7a5a', '#ffcf4a', '#5ab0e8', '#8fd87a'); X, Z = [(i - (nx - 1) / 2) * s for i in range(nx)], [(i - (nz - 1) / 2) * s for i in range(nz)]
    [g.tube(t(a, 0, c), t(a, ny * s + (.42 if i == 1 and j == 1 else 0), c), .028, .028, 5, CJ[(i + j) % 4], cap=False) for i, a in enumerate(X) for j, c in enumerate(Z)]
    for k in range(1, ny + 1): [g.tube(t(X[0], k * s, c), t(X[-1], k * s, c), .024, .024, 5, CJ[(k + j) % 4], cap=False) for j, c in enumerate(Z)]; [g.tube(t(a, k * s, Z[0]), t(a, k * s, Z[-1]), .024, .024, 5, CJ[(k + i + 2) % 4], cap=False) for i, a in enumerate(X)]
    sbx(x, z, (nx - 1) * s + .1, (nz - 1) * s + .1, ry); USED.append((x, z))
def sandbox(x, z, r=.95, n=8, col='#ff9a5a'):   # 모래밭: 둘레는 낮아서 넘어다님
    lay('paint', Point(x, z).buffer(r), .013, '#e8cf98'); P = [(x + r * math.cos(i / n * TAU), z + r * math.sin(i / n * TAU)) for i in range(n)]; [beam((p[0], .05, p[1]), (q[0], .05, q[1]), .16, .11, col if i % 2 else '#ffe0a0') for i, (p, q) in enumerate(zip(P, P[1:] + P[:1]))]; g.lathe((x - .25, .01, z + .1), [(.24, 0), (.15, .18), (.0, .24)], 9, '#f0d8a4'); g.lathe((x + .3, .01, z - .25), [(.09, 0), (.12, .15), (.10, .15)], 8, '#5ab0e8'); g.lathe((x + .1, .01, z + .42), [(.12, 0), (.09, .13), (.0, .13)], 7, '#f0d8a4')
# ── 단지 살림 ──
def pergola(x, z, ry, w=2.6, d=1.5, vine='#a88ad8'):   # 덩굴 시렁과 긴 의자
    t = T(x, z, ry); [(g.box(t(a, 0, c), (.13, 1.95, .13), ry, '#f2e6d4'), g.box(t(a, 0, c), (.22, .16, .22), ry, '#c8a88a'), solid('c', *t(a, 0, c)[::2], .1)) for a in (-w / 2, w / 2) for c in (-d / 2, d / 2)]; [beam(t(-w / 2 - .25, 2.0, c), t(w / 2 + .25, 2.0, c), .09, .13, '#c08a56') for c in (-d / 2, d / 2)]; n = 7; [beam(t(-w / 2 + w * i / (n - 1), 2.12, -d / 2 - .25), t(-w / 2 + w * i / (n - 1), 2.12, d / 2 + .25), .07, .11, '#d8a06a') for i in range(n)]
    r = random.Random(int(abs(x * 9))); [blob(t(r.uniform(-w / 2, w / 2), 2.24, r.uniform(-d / 2, d / 2)), (.34, .15, .3), jit(r, *GREEN), 7, 4, seed=i) for i in range(6)]; [g.lathe(t(r.uniform(-w * .45, w * .45), 1.98 - .38, r.uniform(-d * .42, d * .42)), [(.0, 0), (.06, .10), (.10, .26), (.05, .38)], 6, jit(r, vine, mix(vine, '#ffffff', .4)), .25) for i in range(10)]; bulbs(t(-w / 2, 1.9, -d / 2), t(w / 2, 1.9, d / 2), 7, .16); bench(*t(0, 0, -d / 2 + .12)[::2], ry); USED.append((x, z))
def jangdok(x, z, ry, w=2.0, d=1.1):   # 장독대
    t = T(x, z, ry); slab(t, w, d, 0, .16, .12, '#b8b2bc', 2, '', bev=.03); r = random.Random(3)
    for i, (a, c, k) in enumerate(((-.68, -.25, 1.15), (-.1, -.28, 1.3), (.5, -.25, 1.1), (-.8, .28, .7), (-.36, .25, .85), (.12, .26, .7), (.52, .28, .6), (.82, .16, .55))): p = t(a * w / 2, .16, c * d * .9); q = jit(r, '#7a4a38', '#8a5640', '#6a4034'); g.lathe(p, [(.15 * k, 0), (.25 * k, .16 * k), (.27 * k, .32 * k), (.20 * k, .47 * k), (.22 * k, .50 * k)], 11, q); g.lathe((p[0], p[1] + .49 * k, p[2]), [(.25 * k, 0), (.22 * k, .05 * k), (.06 * k, .10 * k), (.05 * k, .14 * k), (0, .15 * k)], 11, mul(q, 1.2))
    sbx(x, z, w, d, ry); USED.append((x, z))
def dryrack(x, z, ry, w=1.7, seed=0):   # 마당 빨래줄
    t = T(x, z, ry); r = random.Random(seed + 5); [(g.tube(t(a, 0, 0), t(a, 1.32, 0), .035, .03, 6, '#e8ecf0'), g.tube(t(a, 1.3, -.3), t(a, 1.3, .3), .022, .022, 5, '#e8ecf0'), solid('c', *t(a, 0, 0)[::2], .07)) for a in (-w / 2, w / 2)]
    for c in (-.26, .26):
        g.tube(t(-w / 2, 1.3, c), t(w / 2, 1.3, c), .008, .008, 3, '#f4f6fa', cap=False); f = Face(t(w / 2, 0, c)[::2], t(-w / 2, 0, c)[::2]); q = .1
        while q < w - .35: k = r.uniform(.22, .5); hh2 = r.uniform(.4, .8); c1 = jit(r, '#f4f6fa', '#f08a7a', '#7ab0e0', '#f6d06a', '#9ad0a8', '#c8a0d8'); (g.face([f.p(q, 1.3 - hh2, 0), f.p(q + k, 1.3 - hh2, 0), f.p(q + k, 1.3, 0), f.p(q, 1.3, 0)], tint=c1, em=.12), g.face([f.p(q + k, 1.3 - hh2, 0), f.p(q, 1.3 - hh2, 0), f.p(q, 1.3, 0), f.p(q + k, 1.3, 0)], tint=mul(c1, .92), em=.12)); q += k + .06
    solid('line', t(-w / 2, 0, 0)[::2], t(w / 2, 0, 0)[::2], .28); USED.append((x, z))
def gym(x, z, ry, kind):   # 운동 기구
    t = T(x, z, ry); c, y = '#3a8ad0', '#ffcf4a'
    if kind == 0: [(g.tube(t(a, 0, 0), t(a, 1.5, 0), .045, .045, 7, c), g.ball(t(a, 1.52, 0), .06, y, 0, 6, 4)) for a in (-.95, 0, .95)]; g.tube(t(-.95, 1.42, 0), t(0, 1.42, 0), .028, .028, 6, '#dfe6f0', cap=False); g.tube(t(0, 1.10, 0), t(.95, 1.10, 0), .028, .028, 6, '#dfe6f0', cap=False); sbx(x, z, 2.0, .16, ry)   # 철봉
    if kind == 1: g.tube(t(0, 0, 0), t(0, 1.25, 0), .06, .05, 8, c); g.tube(t(-.42, 1.18, 0), t(.42, 1.18, 0), .03, .03, 6, y); [(g.lathe(t(a, .06, .42 * s), [(.24, 0), (.24, .07), (.0, .09)], 12, y), solid('c', *t(a, 0, .42 * s)[::2], .2)) for a, s in ((-.3, 1), (.3, -1))]; solid('c', x, z, .12)   # 허리 돌리기
    if kind == 2: [(g.tube(t(-.5, 0, s), t(-.12, 1.15, s), .04, .04, 6, c, cap=False), g.tube(t(.5, 0, s), t(.12, 1.15, s), .04, .04, 6, c, cap=False)) for s in (-.42, .42)]; g.tube(t(0, 1.15, -.46), t(0, 1.15, .46), .05, .05, 7, y); [(g.tube(t(0, 1.12, s), t(d, .26, s), .03, .03, 5, '#dfe6f0', cap=False), g.box(t(d, .20, s), (.34, .05, .16), ry, y, skip='')) for s, d in ((-.18, .3), (.18, -.3))]; g.tube(t(.34, 1.3, -.4), t(.34, 1.3, .4), .024, .024, 5, '#dfe6f0'); [g.tube(t(.1, 1.12, s), t(.34, 1.3, s), .024, .024, 5, '#dfe6f0', cap=False) for s in (-.4, .4)]; sbx(x, z, .95, .95, ry)   # 하늘 걷기
    USED.append((x, z))
def cat(x, z, ry, col='#e8a05a', sit=True): t = T(x, z, ry); g.ball(t(0, .13, -.04), (.095, .14 if sit else .10, .13), col, 0, 7, 5); g.ball(t(0, .30, .06), (.095, .085, .085), col, 0, 7, 5); [g.lathe(t(s * .055, .355, .05), [(.034, 0), (0, .07)], 4, mul(col, .85)) for s in (-1, 1)]; [g.ball(t(s * .038, .31, .135), .016, '#22243a', 0, 4, 3) for s in (-1, 1)]; g.ball(t(0, .28, .14), (.03, .022, .02), '#ffffff', 0, 5, 3); g.tube(t(0, .06, -.14), t(.14, .10, -.22), .026, .022, 5, col); g.tube(t(.14, .10, -.22), t(.2, .22, -.18), .022, .016, 5, col)
def vend(x, z, ry, k=0): t = T(x, z, ry); g.box((x, 0, z), (.72, 1.25, .5), ry, ('#d8342c', '#2f6fc0')[k % 2], cells={'f': (f'm_vend{k % 2}', .95)}); g.light.append((t(0, .7, .34), (.6, .9), (math.sin(ry), math.cos(ry)), (.9, .95, 1), 2.4)); sbx(x, z, .72, .5, ry); USED.append((x, z))
def postbox(x, z, ry): t = T(x, z, ry); g.box((x, .30, z), (.42, .5, .34), ry, '#e23a2c', skip=''); slab(t, .5, .42, .80, .90, .1, '#e23a2c', 2, '', bev=.03); [g.box(t(a, 0, 0), (.06, .3, .06), ry, '#8a8f9c') for a in (-.14, .14)]; f = Face(t(.21, 0, .17)[::2], t(-.21, 0, .17)[::2]); f.q(.06, .36, .62, .67, .006, tint='#3a1a1a'); f.q(.08, .34, .40, .56, .006, tint='#fff4e4'); sbx(x, z, .45, .4, ry); USED.append((x, z))
def rock(x, z, ry, text, acc, w=1.7, h=.95):   # 단지 이름을 새긴 바위
    t = T(x, z, ry); g.mesh([t(a * w / 2 * k, b * h, c * k * .26 + (.02 if c > 0 else 0)) for b, k in ((-.03, 1.06), (.35, 1.0), (.8, .84), (1.0, .55)) for a, c in ((-1, .7), (-.5, 1), (.5, 1), (1, .7), (1, -.7), (.4, -1), (-.4, -1), (-1, -.7))], [[j * 8 + i, j * 8 + (i + 1) % 8, (j + 1) * 8 + (i + 1) % 8, (j + 1) * 8 + i] for j in range(3) for i in range(8)] + [[24 + i for i in range(8)]], '#b8b0bc', smooth=False)
    slab(t, w + .5, .95, 0, .1, .2, '#cfc6cc', 2, ''); f = Face(t(w / 2, 0, .275)[::2], t(-w / 2, 0, .275)[::2]); flat_no(f, text, w / 2, .50, w * .62, .34, acc, .03); glow(t(0, .3, .7), 1.2, .4, 2.6); [g.lathe(t(a, 0, .62), [(.06, 0), (.08, .08), (.0, .1)], 6, '#ffe9b4', 1.5) for a in (-.45, .45)]; [boxw(*t(s * (w / 2 + .15), 0, .2)[::2], .22, i, s=False) for i, s in enumerate((-1, 1))]; sbx(x, z, w, .6, ry); USED.append((x, z))
def flowers(poly, n, seed=0, cols=('#ffcf4a', '#ff8ab0', '#f4f6fa', '#ff9a5a', '#c89ae8'), r0=.13):   # 국화 무더기
    n = max(2, int(n * .7)); r = random.Random(seed); x0, z0, x1, z1 = poly.bounds; k = 0; pr = prep(poly)
    for _ in range(n * 20):
        if k >= n: break
        p = (r.uniform(x0, x1), r.uniform(z0, z1))
        if pr.contains(Point(p)): q = r0 * r.uniform(.8, 1.4); blob((p[0], q * .6, p[1]), (q, q * .85, q), jit(r, *cols), 5, 3, seed=k); k += 1
def fen(pts, gaps=(), h=1.05, vine=0, seed=0):   # 단지 담장: 벽돌 위 초록 살 울타리(사이로 비쳐 보임). gaps = (지도 x, 지도 y, 폭)
    l = LineString([wp(*p) for p in pts]); cut = unary_union([Point(wp(x, y)).buffer(w / 2) for x, y, w in gaps] + [rd.buffer(.2), BLD.buffer(.12)]); r = random.Random(seed + 4); l = l.difference(cut); GR2 = '#2f9a6a'
    for s in getattr(l, 'geoms', [l]):
        if s.geom_type != 'LineString' or s.length < .7: continue
        n = max(1, round(s.length / 1.3)); P = [s.interpolate(i / n, True) for i in range(n + 1)]
        for i, (a, b) in enumerate(zip(P, P[1:])):
            L = a.distance(b); u = ((b.x - a.x) / L, (b.y - a.y) / L); ry = math.atan2(-u[1], u[0]); c = ((a.x + b.x) / 2, (a.y + b.y) / 2); g.box((c[0], 0, c[1]), (L, .30, .18), ry, '#b8705a', skip='btlr'); g.box((c[0], .30, c[1]), (L + .02, .05, .24), ry, '#e4dcd2', skip='lr'); [g.box((c[0], y, c[1]), (L, .04, .035), ry, GR2, skip='lrb') for y in (.42, h - .08)]
            [g.tube((a.x + u[0] * L * k / 6, .35, a.y + u[1] * L * k / 6), (a.x + u[0] * L * k / 6, h - .04, a.y + u[1] * L * k / 6), .015, .015, 3, '#43b07c', cap=False) for k in range(1, 6)]
            if r.random() < vine: [blob((a.x + u[0] * L * q, r.uniform(.5, .95), a.y + u[1] * L * q), (.26, .22, .15), jit(r, *GREEN), 6, 4, seed=i + k) for k, q in enumerate((.2, .5, .8))]; [g.ball((a.x + u[0] * L * r.random() + r.uniform(-.14, .14), r.uniform(.5, 1.1), a.y + u[1] * L * r.random() + r.uniform(-.14, .14)), .055, jit(r, '#ff5a6a', '#ff8aa0'), .1, 4, 3) for _ in range(4)]
        for p in P[1:-1]: g.box((p.x, .3, p.y), (.075, h - .22, .075), 0, mul(GR2, .85))
        for p in (P[0], P[-1]): g.box((p.x, 0, p.y), (.3, h + .02, .3), ry, '#b8705a'); g.box((p.x, h + .02, p.y), (.38, .08, .38), ry, '#e4dcd2', skip=''); globe((p.x, h + .2, p.y), .10, 1.35, n=6, m=4); glow((p.x, h + .2, p.y), .5, .3, 1.6)
        solid('path', [tuple(c) for c in s.coords], .11)

# ── 단지 배치 (지도 점) ──
RY = -math.radians(3.45); ES, NS_, WS = math.pi / 2 + RY, math.pi + RY, -math.pi / 2 + RY; SS = RY; ZA = ZONE['apt']; ACC = {11: '#ef7d5c', 12: '#e8a83a', 13: '#4a86d8', 14: '#4aa878', 15: '#9a68c8'}   # 보는 쪽: ES 동, NS_ 북, WS 서, SS 남
mp = lambda *p: Polygon([wp(*q) for q in p]); box_ = lambda x0, y0, x1, y1: mp((x0, y0), (x1, y0), (x1, y1), (x0, y1))
def rect(x, y, w, d, ry=RY): c = wp(x, y); t = T(c[0], c[1], ry); return Polygon([t(a, 0, b)[::2] for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
fpoly = lambda f, x0, x1, o0, o1: Polygon([f.at(x0, o0), f.at(x1, o0), f.at(x1, o1), f.at(x0, o1)])
SD = {'1502': .85, '1205': .85, '1301': .85, '1121': 1.6, '1120': 1.5, '1123': .62, '1122': .75, '1124': .62, '1413': .8, '1415': .65, '1503': 1.45, '1414': .5, '1126': .6}; ND = {'1122': .8, '1302': .8, '1126': .75}   # 앞·뒤 화단 깊이
def nspan(nm):   # 뒤쪽 화단: 계단탑 사이
    S, N, EN, m, st = HR[nm]; pw = N.L / m; e = [0] + [v for j in range(m) for v in ((j + .5) * pw - 1.02, (j + .5) * pw + 1.02)] + [N.L]; return [(e[i], e[i + 1]) for i in range(0, len(e), 2)]
BEDS = {nm: ([fpoly(q[0], 0, q[0].L, 0, SD.get(nm, 1.0))], [fpoly(q[1], a, b, 0, ND.get(nm, .9)) for a, b in nspan(nm)]) for nm, q in HR.items()}
BASE = {13: (((1296, 712), (1447, 722), (1437, 898), (1290, 896)), 'g_pave', (.64, .68, .84)), 15: (((1326, 428), (1494, 428), (1494, 702), (1322, 700)), 'g_pave', (.76, .64, .82)), 14: (((1447, 730), (1494, 734), (1494, 1018), (1440, 988), (1438, 890)), 'g_pave', (.74, .74, .62)), 11: (((1030, 1028), (1327, 1028), (1322, 1170), (1048, 1170), (1048, 1092), (1030, 1096)), 'g_pave', (.86, .70, .60)), 12: (((1327, 1050), (1494, 1050), (1494, 1172), (1319, 1172)), 'g_brick', (1.0, .92, .92))}
WOOD = mp((1044, 1088), (1080, 1064), (1112, 1080), (1104, 1100), (1116, 1132), (1140, 1168), (1048, 1168)); PATH = LineString([wp(*p) for p in ((1078, 1052), (1090, 1076), (1093, 1092), (1106, 1112), (1112, 1130), (1126, 1150), (1132, 1167))]).buffer(.62)
LAWN = {13: [box_(1428, 806, 1439, 849), box_(1326, 768, 1352, 773)], 15: [box_(1437, 598, 1464, 603), mp((1354, 593.5), (1428, 597.5), (1426.5, 617), (1353, 613)), box_(1482, 470, 1491, 660), box_(1452, 640, 1455, 668)], 14: [box_(1448, 896, 1452, 900)], 11: [box_(1231, 1056, 1256, 1100), box_(1310, 1062, 1326, 1102)], 12: [mp((1338, 1122), (1356, 1096), (1377, 1102), (1370, 1128)), box_(1456, 1084, 1491, 1098), mp((1406, 1142), (1420, 1147), (1428, 1166), (1390, 1166), (1390, 1142))]}
PG = {13: rect(1342, 806, 3.1, 9.6), 15: rect(1371, 530, 6.6, 3.4), 14: rect(1461.5, 820, 1.95, 5.4), 11: rect(1283, 1081, 8.4, 3.1), 12: rect(1362, 1153.5, 7.0, 2.7)}; PGC = {13: ('#4a78b8', '#7ab4ea', '#ffd060'), 15: ('#8a68b4', '#c8a4e4', '#ffc4dc'), 14: ('#c8a860', '#e4c880', '#8fc870'), 11: ('#3f94b8', '#86d0e0', '#ffe09a'), 12: ('#c86a50', '#f0a070', '#ffd884')}
@ground
def _():
    for c, (p, k, t) in BASE.items(): PUT(k, mp(*p).intersection(ZA), t)
    PUT('g_grass', WOOD.intersection(ZA), (.95, 1.0, .85)); PUT('g_fall', WOOD.buffer(-1.0).intersection(ZA).difference(PATH.buffer(.5)), (.95, .85, .8)); PUT('g_pave', PATH, (1.2, 1.02, .82)); [PUT('g_grass', q, (1.0, 1.08, .9)) for L in LAWN.values() for q in L]
    for p in (rect(1392.5, 807.5, 8.7, 2.8), rect(1113, 1084, 2.2, 2.5), rect(1383, 1125, 3.6, 1.6), rect(1428, 1127.5, 6.4, 1.6), *[fpoly(HR['1503'][1], x - 1.25, x + 1.25, 2.3, 3.6) for x in ((HR['1503'][1].L / 3, HR['1503'][1].L * 2 / 3) if '1503' in HR else ())]): PUT('g_asph', p, (.88, .87, .95))
    q = [wp(1462, 492.5), wp(1430, 508)]; PUT('g_asph', LineString([wp(1459, 480), wp(1429, 494.6)]).buffer(1.25, cap_style=2), (.88, .87, .95))
    for c, p in PG.items(): d, l, y = PGC[c]; PUT('paint', p, d); PUT('paint', p.buffer(-.22), l)
    PUT('paint', rect(1449, 622, 3.2, 5.2), '#5aa088'); PUT('paint', rect(1449, 622, 2.8, 4.8), '#7cc0a0'); PUT('g_brick', rect(1449.5, 1138, 2.9, 5.6), (1.25, 1.12, .92))
    for S, N in BEDS.values(): [PUT('g_grass', q, (1.0, 1.1, .92)) for q in S + N]
def dots(poly, n, cols, seed, r0=(.2, .55)):   # 놀이터 바닥의 둥근 무늬
    r = random.Random(seed); x0, z0, x1, z1 = poly.bounds; L = []
    for _ in range(n * 30):
        if len(L) >= n: break
        p = (r.uniform(x0, x1), r.uniform(z0, z1)); q = r.uniform(*r0)
        if poly.buffer(-q - .2).contains(Point(p)) and all(math.dist(p, a[:2]) > q + a[2] + .1 for a in L): L.append((*p, q)); lay('paint', Point(p).buffer(q), .012, jit(r, *cols))
def bedS(nm, trees=(), col='#5fa866', seed=0, junk=True):
    S, N, EN, m, st = HR[nm]; d = SD.get(nm, 1.0); L = S.L; q = fpoly(S, 0, L, 0, d); solid('poly', list(fpoly(S, .02, L - .02, 0, d - .1).exterior.coords)[:-1]); curb(q); hedge(S.at(.12, d - .24), S.at(L - .12, d - .24), .34, .15, col, False, seed)
    if d > .6: [juni(*S.at(min(L - .3, max(.3, i * L / m / 2)), min(d - .3, .62)), .58 + .1 * (i % 3), seed + i, jit(random.Random(i + seed), '#4c9a62', '#5aa86a', '#3f8c5e')) for i in range(m * 2 + 1) if PLAY.buffer(1).contains(Point(S.at(i * L / m / 2, 1)))]
    for i, (x, k) in enumerate(trees): x = L * x; (persim if k == 'p' else rpine if k == 'n' else leafy)(*S.at(x, d - .3), 1, seed=seed + i) if k in 'pn' else leafy(*S.at(x, d - .25), .9, FALL[(seed + i) % 4] if k == 'f' else None, seed + i)
    flowers(fpoly(S, .2, L - .2, d - .13, d - .02).intersection(PLAY), int(L * .8), seed)
def bedN(nm, col='#5fa866', seed=0):
    S, N, EN, m, st = HR[nm]; d = ND.get(nm, .9); pw = N.L / m; solid('poly', list(fpoly(S, 0, S.L, 0, .47).exterior.coords)[:-1])
    for j in range(m): x = (j + .5) * pw; solid('poly', list(fpoly(N, x - .80, x + .80, 0, .66).exterior.coords)[:-1])
    for i, (a, b) in enumerate(nspan(nm)):
        if b - a < .4: continue
        q = fpoly(N, a, b, 0, d); solid('poly', list(fpoly(N, a + .02, b - .02, 0, d - .1).exterior.coords)[:-1]); curb(q); hedge(N.at(a + .1, d - .24), N.at(b - .1, d - .24), .36, .16, col, False, seed + i); near = PLAY.buffer(1).contains(Point(N.at((a + b) / 2, 1)))
        if near: [juni(*N.at(x, d - .38), .55, seed + i, '#57a468') for x in ((a + .28, b - .28) if b - a > 1.2 else ((a + b) / 2,))]; flowers(q.buffer(-.1), 3, seed + i)
def on(P, r=.4): return PLAY.contains(Point(P)) and free(P, r) and clear(P, .5)
def trees(L, seed=0):   # [(지도 x, y, 종류, 크기)]
    for i, (x, y, k, s) in enumerate(L):
        P = wp(x, y)
        if BLD.distance(Point(P)) < .45 or big.distance(Point(P)) < .3: print('나무 못 심음', x, y); continue
        {'l': lambda: leafy(*P, s, None, seed + i), 'f': lambda: leafy(*P, s, FALL[(seed + i) % 4], seed + i), 'n': lambda: rpine(*P, s, seed + i), 'j': lambda: juni(*P, s, seed + i), 'p': lambda: persim(*P, s, seed + i), 'b': lambda: boxw(*P, s, seed + i)}[k]()
def road_text(t, x, y, ry, w=.62, h=1.5): p = wp(x, y); [quadp('paint', q, c) for q, c in pave_text(t, p[0], p[1], ry, w, h, WHITE, .013)]
@props
def _apt_props():
    r = random.Random(5); HC = {11: '#6ab060', 12: '#5fa866', 13: '#4f9c70', 14: '#7ab058', 15: '#5aa07a'}
    for i, nm in enumerate(HR): c = HR[nm][4]['c']; bedS(nm, {'1302': ((.18, 'f'), (.52, 'p'), (.84, 'n')), '1301': ((.3, 'n'), (.72, 'f')), '1501': ((.2, 'n'), (.5, 'f'), (.8, 'p')), '1502': ((.5, 'f'),), '1503': ((.12, 'l'), (.33, 'f'), (.55, 'n'), (.78, 'l'), (.93, 'f')), '1125': ((.5, 'p'),), '1205': ((.35, 'f'), (.7, 'n')), '1121': ((.2, 'l'), (.5, 'f'), (.8, 'l')), '1120': ((.3, 'f'), (.75, 'n')), '1412': ((.08, 'f'),), '1411': ((.06, 'n'),)}.get(nm, ()), HC.get(c, '#5fa866'), i * 9); bedN(nm, HC.get(c, '#5fa866'), i * 5)
    for c, p in PG.items(): q = p.centroid; glow((q.x, 3.4, q.y), *[v * .8 for v in (p.bounds[2] - p.bounds[0], p.bounds[3] - p.bounds[1])], .13 * p.area, (1, .80, .66)); curb(p, .06, .12, PGC[c][2]); dots(p, 12 if c in (13, 15, 11) else 7, (PGC[c][2], mix(PGC[c][1], '#ffffff', .4), PGC[c][0]), c)
@props
def _p13():   # 13단지: 로켓 놀이터
    if not {'1301', '1302'} <= HR.keys(): return
    r = random.Random(13)
    a = ACC[13]; S, N, EN, m, st = HR['1302']; rocket(*wp(1341.5, 789), WS); swing(*wp(1338, 829), ES, 2, '#4a86d8', 1); springy(*wp(1348.5, 813), .4, 0); springy(*wp(1334, 811), -.5, 2); planet(*wp(1332.5, 779), 2.3, .28, '#ffb45a', '#ffe9b0'); planet(*wp(1351.5, 776), 2.7, .22, '#8fd0ff'); planet(*wp(1331.5, 840), 2.5, .26, '#ff8a9a', '#fff2d0'); signb(*wp(1345, 841.5), NS_, 'm_apt_pg', 1.5, .36, '#4a86d8'); bench(*wp(1348.5, 824), WS); lantern(*wp(1351.5, 797), (-1, .3)); lantern(*wp(1330, 818), (1, 0))
    [bench(*S.at(S.L * k, SD.get('1302', 1) + .22), SS) for k in (.34, .68)]; lantern(*S.at(S.L * .5, 1.22), (0, 1)); lantern(*S.at(S.L * .06, 1.3), (0, 1)); p = wp(1367.5, 799.9); hedge(p, wp(1419, 802.9), .4, .18, '#5aa870'); u = (math.cos(-RY), math.sin(-RY)); bay(wp(1369, 802.2), u, 6, cars=(0, 1, 3, 5), seed=4); [curb(rect(x, y, .75, 2.5)) for x, y in ((1366, 806), (1420.3, 809.3))]; trees([(1366.3, 806.5, 'f', .95), (1420, 809.5, 'l', .95)], 2); lantern(*wp(1394.6, 799.8), (0, 1))
    N = HR['1301'][1]; pw = N.L / HR['1301'][3]; bikeshed(*N.at(pw, 1.62), NS_, 4, a); bench(*N.at(pw * 2, 1.2), NS_); bench(*N.at(pw * 2 + 1.5, 1.2), NS_); lantern(*N.at(pw * 2 - 1.0, 1.25), (0, -1)); lantern(*N.at(.35, 1.2), (0, -1)); vend(*N.at(pw * 1.5 + 1.45, .95), NS_, 1); locker_(*N.at(pw * .5 + 2.0, .95), NS_) if 0 else None
    mun(wp(1438.6, 788), wp(1437.7, 803.6), '13단지', a); boom(*wp(1431.5, 788.6), -math.pi / 2); guard(*wp(1435, 780.3), SS, a); recycle(*wp(1434, 837.5), WS, 4); rock(*wp(1434.6, 812.5), ES, '13단지', '#3a6ab8'); clothbox(*wp(1433, 851.5) if 0 else wp(1430.5, 824.5), WS); signb(*wp(1425, 781.2), SS); trees([(1431.5, 818.5, 'l', .85), (1329.5, 769.5, 'f', .9)], 5)
    fen([(1330.3, 774), (1324.6, 860)], [(1328.9, 795, 1.7), (1326.2, 836, 1.7)], vine=.5, seed=1); fen([(1332, 736.6), (1441, 743.4)], [(*[(q[0] / .15 + 1090, q[1] / .15 + 930) for q in (HR['1302'][1].at(HR['1302'][1].L * (j + .5) / 3, 2.6),)][0], 1.9) for j in range(3)], vine=.35, seed=2)
@props
def _p15():   # 15단지: 성 놀이터
    if not {'1501', '1502', '1503'} <= HR.keys(): return
    r = random.Random(15)
    a = ACC[15]; castle(*wp(1377, 524.5), RY); swing(*wp(1353, 530), ES, 2, '#9a68c8', 3); seesaw(*wp(1361, 543.5), RY, '#ff8ab0'); springy(*wp(1373, 543), -.6, 1); springy(*wp(1366, 518.5), .3, 0); signb(*wp(1392, 516), SS + .3, 'm_apt_pg', 1.5, .36, a); lantern(*wp(1355.5, 517), (-.6, 1)); lantern(*wp(1395, 541), (.2, 1)); bench(*wp(1350, 545), ES)
    recycle(*wp(1457, 538), WS, 5); locker_(*wp(1459, 512), WS); clothbox(*wp(1457.5, 522), WS); lantern(*wp(1449, 551), (.3, -1)); ue = (-.899, .438); bay(wp(1460.2, 488.5), ue, 4, cars=(0, 2, 3), seed=9); S = HR['1501'][0]; [bench(*S.at(S.L * k, 1.22), S.ry) for k in (.3, .66)]; lantern(*S.at(S.L * .48, 1.25), S.n); lantern(*S.at(.4, 1.3), S.n); N = HR['1502'][1]; pw = N.L / HR['1502'][3]; bench(*N.at(pw, 1.2), NS_); bikeshed(*N.at(pw * 2, 1.58), NS_, 3, a); lantern(*N.at(pw - 1.0, 1.25), (0, -1))
    pergola(*wp(1390, 606), RY); bench(*wp(1376, 611), SS); bench(*wp(1404, 599.8), NS_); lantern(*wp(1369, 601), (.3, 1)); lantern(*wp(1412, 612), (-.3, -1)); trees([(1360, 604, 'n', 1), (1422, 607.5, 'f', 1), (1357, 611, 'b', .3), (1364, 596.5, 'b', .26), (1417, 599.5, 'b', .3), (1416, 615, 'b', .24)], 7); jangdok(*wp(1364.5, 608.5), RY, 1.4, .8) if 0 else rock(*wp(1366, 609.5) if 0 else wp(1455, 652), ES, '15단지', '#7a4ab0')
    N = HR['1503'][1]; [(lambda q: (g.car(q[0], q[1], N.ry - math.pi / 2 + math.pi / 2, c, 0, k), sbx(q[0], q[1], 2.0, .92, N.ry), USED.append(q)))(N.at(N.L * x, 2.95)) for x, c, k in ((1 / 3, '#f4f4f6', 1), (2 / 3, '#d8605a', 0))]; lantern(*N.at(N.L / 3 - 1.4, 1.3), (0, -1)); lantern(*N.at(N.L * .93, 1.4), (0, -1))
    gym(*wp(1449, 609), RY, 0); gym(*wp(1443, 622), .3, 1); gym(*wp(1455.5, 623), RY, 2); gym(*wp(1444, 634), 1.2, 1); bench(*wp(1455, 638), NS_ - .4); lantern(*wp(1439, 613), (1, .2)); mun(wp(1456.3, 667.5), wp(1474.5, 669), '15단지', a, 2.6); bikeshed(*wp(1456.5, 641.5) if 0 else wp(1478.5, 655), WS, 3, a, False) if 0 else None; signb(*wp(1476, 645), WS)
    fen([(1351, 497), (1346.5, 552), (1340.5, 652)], [(1349.8, 511, 1.8), (1345.8, 555.5, 1.8), (1341.7, 634, 1.8)], vine=.45, seed=3); fen([(1335.5, 668.4), (1455, 676.8)], vine=.6, seed=4); fen([(1475.5, 678), (1489, 679)], vine=.5, seed=5); hedge(wp(1341, 654), wp(1337.5, 668), .5, .2); trees([(1484, 486, 'j', .9), (1484.5, 505, 'f', .95), (1484, 524, 'j', .85), (1479, 618, 'j', .9)], 3)
@props
def _p14():   # 14단지: 공룡 놀이터와 장독대
    if not {'1412', '1413', '1414', '1415'} <= HR.keys(): return
    r = random.Random(14)
    a = ACC[14]; dino(*wp(1461.5, 816.5), math.pi / 2 + RY); springy(*wp(1477, 817), -.6, 1); sandbox(*wp(1481, 821.5), .72); bench(*wp(1472.5, 815.6), SS); lantern(*wp(1469.5, 829.5), (-.5, -1)); recycle(*wp(1461.8, 796), WS, 3); lantern(*wp(1458.5, 784), (.2, -1)); signb(*wp(1467.3, 839), WS, 'm_apt_pg', 1.2, .3, a) if 0 else None
    mun(wp(1456, 855.6), wp(1455, 870.8), '14단지', a); guard(*wp(1458, 846), WS, a); boom(*wp(1461, 857.3), -math.pi / 2); rock(*wp(1456.5, 878), WS, '14단지', '#2f8a5a', 1.4); bikeshed(*wp(1457.6, 891), WS, 3, a); pyeong(*wp(1455, 911), ES); persim(*wp(1451.3, 903.5), 1.05, 3); jangdok(*wp(1470.5, 903.4), RY); dryrack(*wp(1484, 906.5), RY, 1.5, 2); lantern(*wp(1461, 905.5), (.2, 1)); cat(*wp(1459.5, 917), 2.4); clothbox(*wp(1454.5, 931.5), WS); lantern(*wp(1456.3, 941.5), (-.3, 1)); trees([(1451.6, 959.5, 'l', .9), (1452, 973, 'f', 1.0), (1463, 787.5, 'b', .3), (1466, 762, 'f', .95), (1462, 750, 'l', .9)], 4); lantern(*wp(1455.5, 979), (.3, 1)); fen([(1456, 745), (1471, 746)], vine=.5); fen([(1447.6, 976), (1446.8, 987)], vine=.5)
@props
def _p11():   # 11단지: 고래 놀이터
    if not {'1121', '1122', '1123', '1124', '1125'} <= HR.keys(): return
    r = random.Random(11)
    a = ACC[11]; whale(*wp(1297, 1079), RY); swing(*wp(1264, 1080), ES, 2, '#ff8a5a', 5); seesaw(*wp(1275, 1074.5), RY, '#5ab0e8'); springy(*wp(1274, 1088), .5, 2); sandbox(*wp(1310.5, 1090), .7); signb(*wp(1257, 1068.5), SS + .2, 'm_apt_pg', 1.5, .36, a); lantern(*wp(1281, 1070.4), (.2, 1)); lantern(*wp(1312, 1072), (-.6, 1)); bulbs((*wp(1281.6, 1073)[:1], 3.2, wp(1281.6, 1073)[1]), (wp(1310, 1074.5)[0], 3.2, wp(1310, 1074.5)[1]), 11, .35)
    jeong(*wp(1242, 1083), RY + .26, 1.3); trees([(1235, 1097, 'l', 1), (1252, 1064, 'p', 1.05), (1251, 1099.5, 'b', .3), (1234.5, 1072.5, 'b', .26), (1317, 1096, 'n', 1.0), (1318.5, 1068, 'f', 1)], 8); bikeshed(*wp(1237, 1064), ES, 3, a); lantern(*wp(1252.5, 1093), (-1, -.3)); pyeong(*wp(1250, 1073), RY, 1.4, 1.0)
    mun(wp(1314.4, 1124.8), wp(1313.4, 1141.6), '11단지', a); boom(*wp(1307, 1141.0), math.pi / 2); guard(*wp(1304.5, 1119.6), ES, a); clothbox(*wp(1300.5, 1107), SS); signb(*wp(1309.5, 1106.5), SS, 'm_apt_note', 1.3, .8, '#8a5a38'); signb(*wp(1307, 1148), NS_); recycle(*wp(1232, 1157), NS_, 3); lantern(*wp(1228.3, 1141.5), (.2, -1)); locker_(*wp(1311.5, 1152), WS) if 0 else postbox(*wp(1297.5, 1129.5) if 0 else wp(1311.7, 1147.5), NS_); bay(wp(1106, 1092), (0, -1), 2, cars=(0,), seed=6); N = HR['1121'][1]; bench(*N.at(N.L / 2, 1.18), NS_); lantern(*N.at(N.L / 2 - 1, 1.25), (0, -1)); N = HR['1122'][1]; lantern(*N.at(N.L - .4, 1.0), (0, -1)); S = HR['1123'][0]; S2 = HR['1122'][0]; lantern(*S2.at(S2.L * .55, .95), (0, 1)); lantern(*wp(1231.5, 1124.8) if 0 else HR['1124'][0].at(HR['1124'][0].L * .5, .85), (0, 1)); g.scooter(*wp(1298.5, 1125.5), .3, '#e8b43a'); sbx(*wp(1298.5, 1125.5), .8, .3, .3)
    fen([(1324.5, 1068), (1322.4, 1096), (1315.8, 1117)], [(1323.4, 1083, 1.8)], vine=.5, seed=6); fen([(1315.3, 1149), (1314.2, 1164)], vine=.6, seed=7); cat(*wp(1246.5, 1092.5), -.6, '#f4f0ea')
    TR = [(1056, 1096, 'n', 1.1), (1068, 1082, 'l', 1.1), (1062, 1110, 'f', 1.05), (1080, 1074, 'f', .95), (1077, 1096, 'n', 1.2), (1072, 1124, 'l', 1.15), (1088, 1108, 'f', 1.1), (1058, 1134, 'f', 1.1), (1084, 1138, 'n', 1.25), (1098, 1124, 'l', 1.05), (1070, 1152, 'l', 1.15), (1096, 1152, 'f', 1.1), (1112, 1160, 'n', 1.1), (1056, 1160, 'n', 1.1), (1106, 1144, 'l', 1.0), (1084, 1162, 'f', 1.05), (1101, 1101, 'n', .95), (1124, 1138, 'f', .9), (1104, 1070, 'l', .95), (1134, 1158, 'l', .9)]; trees(TR, 20); [boxw(*wp(x, y), .3, i, jit(r, '#7ab862', '#e0a04a', '#6aa85a')) for i, (x, y) in enumerate(((1064, 1100), (1082, 1118), (1076, 1140), (1100, 1136), (1090, 1096), (1116, 1150), (1066, 1144), (1108, 1106), (1120, 1158)))]; [lantern(*wp(x, y), u) for x, y, u in ((1084, 1082, (1, .2)), (1100, 1118, (1, -.4)), (1118.5, 1152, (1, -.3)))]; bench(*wp(1101.5, 1111) if 0 else wp(1086, 1090), ES); cat(*wp(1099, 1108.5), 1.2, '#5a5468')
    q = LineString([wp(1100.5, 1104), wp(1110, 1126)]); [g.tube((a_.x, .06, a_.y), (b_.x, .06, b_.y), .07, .07, 6, '#8a5a3c') for s in (-1, 1) for o in [q.parallel_offset(.72, 'left' if s > 0 else 'right')] for i in range(3) for a_, b_ in [(o.interpolate(i / 3 + .02, True), o.interpolate((i + 1) / 3 - .02, True))]]
@props
def _p12():   # 12단지: 버섯 놀이터와 상가
    if not {'1205',} <= HR.keys(): return
    r = random.Random(12)
    a = ACC[12]; mushroom(*wp(1353, 1153.5), RY); swing(*wp(1381, 1154), ES, 2, '#e8a83a', 6); springy(*wp(1369.5, 1147.3), -2.6, 1); signb(*wp(1341.5, 1147.3), WS, 'm_apt_pg', 1.5, .36, a); lantern(*wp(1373.5, 1161), (-.2, -1)); lantern(*wp(1343, 1161.5), (.3, -1)); jeong(*wp(1402, 1154), RY, 1.22, '#c8703a'); pyeong(*wp(1415.5, 1160), ES, 1.3, .9); trees([(1391, 1161, 'p', 1), (1411.5, 1150, 'f', .9), (1389.5, 1146.5, 'b', .28), (1421, 1162.5, 'b', .3)], 6)
    mun(wp(1341.4, 1127), wp(1340.4, 1142.8), '12단지', a); boom(*wp(1348, 1128), -math.pi / 2); guard(*wp(1351.5, 1120.5), WS, a); rock(*wp(1362.5, 1122.8), SS, '12단지', '#b8741c'); trees([(1361, 1103, 'n', 1.05), (1370.5, 1096, 'l', 1), (1353, 1108, 'f', .95), (1370, 1110, 'b', .3)], 9); signb(*wp(1370, 1122) if 0 else wp(1356.5, 1111.5), WS + .5)
    for x, y, c, k in ((1382, 1125, '#8fc4ee', 0), (1415, 1127, '#f7d066', 1), (1445, 1129, '#f2b8c6', 0)): p = wp(x, y); g.car(*p, RY, c, 0, k); sbx(*p, 2.0, .92, RY); USED.append(p)
    hedge(wp(1424, 1126.8), wp(1433, 1127.4), .42, .2, '#6ab060'); lantern(*wp(1395.8, 1122) if 0 else wp(1428.5, 1124.8) if 0 else wp(1404.8, 1125), (-.2, 1)) if 0 else lantern(*wp(1436, 1127.8), (0, 1)); S = HR['1205'][0]; lantern(*S.at(S.L * .12, 1.05), (0, 1)); lantern(*S.at(S.L * .62, 1.05), (0, 1))
    tent(*wp(1444, 1137), ES + math.pi); USED.append(wp(1444, 1137)); sbx(*wp(1444, 1137), 1.6, 1.0, ES); parasol(*wp(1449, 1148), '#ff8a5a'); parasol(*wp(1453, 1137.5), '#5ab0e8') if 0 else None; vend(*wp(1458.6, 1153), WS, 1); springy(*wp(1457, 1124.5), -1.2, 2); lantern(*wp(1440.5, 1155), (1, -.2)); lantern(*wp(1450, 1127), (.2, 1)); g.scooter(*wp(1455.8, 1129.8) if 0 else wp(1451.5, 1157), 1.4, '#d8342c'); sbx(*wp(1451.5, 1157), .8, .3, 1.4)
    recycle(*wp(1484.5, 1101), WS, 5); bikeshed(*wp(1461.5, 1098), ES, 3, a); bench(*wp(1470, 1090), SS); lantern(*wp(1467, 1108.5), (.4, -1)); trees([(1476, 1088, 'f', 1.0), (1463, 1086.5, 'n', .9), (1480, 1113.5, 'b', .3), (1470.5, 1112.5, 'b', .28)], 11)
    hedge(wp(1346, 1163), wp(1386, 1163), .55, .2, '#5fa866'); hedge(wp(1396, 1163.3), wp(1418, 1163.6), .5, .2, '#6ab060')
@props
def _bumps():   # 과속 방지턱과 길바닥 글씨
    [bump(*wp(x, y), q) for x, y, q in ((1396, 793.2, ES), (1390, 821.2, ES), (1443, 822, SS), (1441.5, 880, SS) if 0 else (1390, 871.6, ES), (1405, 591.4, ES), (1469.5, 545, SS), (1385, 618.6, ES), (1250, 1129.2, ES), (1170, 1081.4, ES), (1385, 1137.5, ES), (1395, 498.8, math.pi / 2 + .45))]
    [road_text('천천히', x, y, q) for x, y, q in ((1441.6, 842, RY), (1467.6, 575, RY), (1280, 1131, ES), (1362, 1136.2, WS))]
def parasol(x, z, col):   # 파라솔과 둥근 의자
    g.lathe((x, 0, z), [(.22, 0), (.2, .06), (.03, .08), (.03, 1.72)], 8, '#e8ecf0'); g.lathe((x, .52, z), [(.44, 0), (.46, .03), (.0, .05)], 14, '#ffffff'); n = 10; ap = (x, 1.98, z); e = [(x + 1.0 * math.cos(i / n * TAU), 1.58, z - 1.0 * math.sin(i / n * TAU)) for i in range(n)]
    for i in range(n): p, q = e[i], e[(i + 1) % n]; c = col if i % 2 else '#fff6ea'; g.face([p, q, ap], tint=c); g.face([q, p, ap], tint=mul(c, .9), em=.35); g.face([(p[0], 1.46, p[2]), (q[0], 1.46, q[2]), q, p], tint=c)
    g.ball((x, 2.0, z), .05, '#ffcf4a', 0, 6, 4); [(g.lathe((x + .72 * math.cos(a), 0, z + .72 * math.sin(a)), [(.12, 0), (.15, .28), (.19, .30), (.0, .33)], 9, jit(random.Random(i), '#ff7a5a', '#5ab0e8', '#ffcf4a')), solid('c', x + .72 * math.cos(a), z + .72 * math.sin(a), .17)) for i, a in enumerate((.4, 2.5, 4.6))]; g.lathe((x + .1, .57, z), [(.05, 0), (.06, .12), (.0, .12)], 7, '#ffb45a', .3); solid('c', x, z, .42); USED.append((x, z))
@late
def _apt_far():   # 큰길 건너 단지의 나무(싼 것): 건물 앞뒤로 드문드문
    r = random.Random(31); k = 0
    for b, fp, d in FAR:
        if d > 34: continue
        S, N, EN = split(b)
        for f, o in ((S, 1.6), (N, 2.0)):
            for i in range(max(1, int(f.L / (3.4 if d < 14 else 5.5)))):
                p = f.at(f.L * (i + r.uniform(.2, .8)) / max(1, int(f.L / (3.4 if d < 14 else 5.5))), o + r.uniform(-.2, .6))
                if inside(p, 1) and not PLAY.buffer(.8).contains(Point(p)) and free(p, .5) and clear(p, 1.3) and side.distance(Point(p)) > .1 and k < 260: (leafy(*p, r.uniform(.95, 1.3), jit(r, *GREEN, *FALL[:3]), k, True) if r.random() < .78 else juni(*p, r.uniform(.9, 1.3), k)); k += 1
