# east.py — 동쪽·남동쪽 상가(main 방): 공영주차장, 볼링장 건물, 현수막 상가, 오피스텔, 8층 두 채, 삼일로 건너 북동쪽 모퉁이. 겉모습 표는 east.mjs
def bd(x, y): return next(((b, fp) for b, fp in zip(D['B'], FP) if math.hypot(b['at'][0] - x, b['at'][1] - y) < 6), (None, None))
def walls(x, y, a, m=18, lo=.3, hi=99):   # 그 건물에서 a 쪽을 보는 벽들(잘 맞는 순서)
    b, fp = bd(x, y)
    if not b: return []
    P = b['P']; F = [Face(p, P[(i + 1) % len(P)]) for i, p in enumerate(P) if math.dist(p, P[(i + 1) % len(P)]) > .05]; d = lambda f: abs((math.degrees(math.atan2(f.n[1], f.n[0])) - a + 540) % 360 - 180); return sorted([f for f in F if d(f) < m and lo < f.L < hi], key=d)
def arcgate(f, m, t, c, fg, r=.8, R=1.28, badge=None, dep=.62):   # 둥근 아치 문간판 + 유리문
    y0 = 1.02; n = 16; p = f.p; cl = lin(c); f.q(m - r, m + r, 0, 1.12, .03, 'h_lobby', em=.98); g.light.append((f.p(m, .6, .2), (r * 2, 1), f.n, (1, .86, .6), 2.6))
    for i in range(n):
        a, b = [math.pi * (i + k) / n for k in (0, 1)]; q = lambda ro, an, o: p(m - math.cos(an) * ro, y0 + math.sin(an) * ro, o)
        g.face([q(r, a, dep), q(r, b, dep), q(R, b, dep), q(R, a, dep)], tint=c, em=.55); g.face([q(R, a, 0), q(R, a, dep), q(R, b, dep), q(R, b, 0)], tint=mul(c, .8), em=.2); g.face([q(r, a, 0), q(r, a, dep), q(r, b, dep), q(r, b, 0)][::-1], tint='#fff2d0', em=.8)
        g.face([q(R - .05, a, dep + .02), q(R - .05, b, dep + .02), q(R + .03, b, dep + .02), q(R + .03, a, dep + .02)], tint='#fff6e0', em=.9)
    [f.bar(m + s * (r + R) / 2 - .16, m + s * (r + R) / 2 + .16, 0, y0, .0, dep - .1, '#b98a78', skip='b') for s in (-1, 1)]; [solid('c', *f.at(m + s * (r + R) / 2, dep / 2), .26) for s in (-1, 1)]
    k = len(t); mid = (r + R) / 2; sp = min(.42, 2.5 / max(1, k))
    for i, ch in enumerate(t):
        if ch == ' ': continue
        a = math.pi / 2 - (i - (k - 1) / 2) * sp; V, Fc, sz = glyph(ch, 'BlackHanSans-Regular', .06); s = .3 / max(sz[1], sz[0], .01); K, Sn = math.cos(a - math.pi / 2), math.sin(a - math.pi / 2); X, Yy = m + math.cos(a) * mid, y0 + math.sin(a) * mid
        g.mesh([f.p(X + ((v[0] - sz[0] / 2) * K - (v[1] - sz[1] / 2) * Sn) * s, Yy + ((v[0] - sz[0] / 2) * Sn + (v[1] - sz[1] / 2) * K) * s, dep + .05 + v[2]) for v in V], Fc, fg, 1.0, smooth=False)
    g.light.append((f.p(m, 1.9, dep + .2), (R * 2, .5), f.n, mix(c, '#ffffff', .3), 1.6))
    if badge: q = f.p(m - mid * .94, y0 + mid * .36, dep + .02); g.tube(q, (q[0] + f.n[0] * .05, q[1], q[2] + f.n[1] * .05), .17, .16, 16, badge, .8)
def globes(x, z, ry=0, h=2.5):   # 두 갈래 둥근 등
    g.lathe((x, 0, z), [(.15, 0), (.15, .1), (.08, .2), (.06, .5), (.045, h), (.07, h + .06), (.0, h + .16)], 10, '#3c5a58'); u = (math.cos(ry), -math.sin(ry))
    for s in (-1, 1): e = (x + u[0] * .42 * s, h - .02, z + u[1] * .42 * s); g.tube((x, h - .25, z), (x + u[0] * .26 * s, h + .08, z + u[1] * .26 * s), .025, .022, 6, '#3c5a58', cap=False); g.tube((x + u[0] * .26 * s, h + .08, z + u[1] * .26 * s), e, .022, .02, 6, '#3c5a58', cap=False); g.ball((e[0], e[1] - .2, e[2]), (.17, .18, .17), '#ffe0a0', 1.5, 12, 8); g.lathe((e[0], e[1] - .08, e[2]), [(.12, 0), (.1, .06), (.03, .1), (0, .1)], 9, '#3c5a58')
    LAMPS.append((x, h - .35, z)); solid('c', x, z, .12); USED.append((x, z))
def planter(x, z, k=1, seed=0):   # 큰 화분 + 둥근 나무
    g.lathe((x, 0, z), [(.2 * k, 0), (.27 * k, .3 * k), (.3 * k, .34 * k), (.27 * k, .34 * k), (.24 * k, .28 * k), (0, .28 * k)], 10, '#4c4a5e'); g.puff((x, .62 * k, z), (.34 * k, .33 * k), '#5a9e6c', seed, 11, 7, .06); solid('c', x, z, .3 * k); USED.append((x, z))
def cone(x, z, y=0): g.lathe((x, y, z), [(.1, 0), (.1, .03), (.045, .04), (.04, .62), (0, .64)], 8, '#e8443c'); [g.lathe((x, y + h, z), [(.047, 0), (.046, .07)], 8, '#ffffff') for h in (.24, .42)]; solid('c', x, z, .06)
def rect(x, z, w, d, ry): K, S = math.cos(ry), math.sin(ry); return Polygon([(x + a * K + b * S, z - a * S + b * K) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
# ── 공영주차장: u = 긴 쪽(동북동), v = 짧은 쪽(남남동). 지도 점 ──
LT = lambda u, v: wp(1166 + u * .898 + v * .44, 863 - u * .44 + v * .898); LR = math.atan2(.44, .898); lot = lambda x0, x1, y0, y1: Polygon([LT(x0, y0), LT(x1, y0), LT(x1, y1), LT(x0, y1)])
park = lot(-46, 46, -27, 27); isl = lot(-45, -21, -25.5, -9).buffer(-.4).buffer(.4); bed = lot(24, 45, -26, -19).buffer(-.3).buffer(.3)
isle = min([Polygon(r) for q in getattr(rd, 'geoms', [rd]) for r in q.interiors if 1 < Polygon(r).area < 60] or [Polygon()], key=lambda q: q.distance(Point(wp(1143, 690))) if not q.is_empty else 99); isle = isle if not isle.is_empty and isle.distance(Point(wp(1143, 690))) < 2 else Polygon()
_b20 = bd(1191, 763)[1]; _b23 = bd(1202, 625)[1]
@ground
def _():
    PUT('g_asph', park, (.92, .90, 1.0)); PUT('g_brick', isl, (1, .96, .92), .09); PUT('g_grass', bed, (1, 1, .9), .06)
    isle.is_empty or PUT('g_pave', isle.buffer(-.18), (.80, .80, .92), 0, True)
    _b20 is None or PUT('g_brick', _b20.buffer(2.1, join_style=2), (1.05, .98, .94)); _b23 is None or PUT('g_brick', _b23.buffer(2.6, join_style=2), (1.1, .84, .84))
    for x, y in ((1099, 882), (1053, 913), (967, 946)): q = bd(x, y)[1]; q is None or PUT('g_pave', q.buffer(1.7, join_style=2), (.98, .95, 1.0))
@late
def _():   # 주차 칸 금
    ln2 = lambda a, b, c, d: quadp('paint', [(*LT(a, b), 0)] and [(LT(p, q)[0], .012, LT(p, q)[1]) for p, q in ((a, b), (c, b), (c, d), (a, d))], WHITE)
    for i in range(9): u = -39.75 + i * 9.4; (u > -10) and ln2(u - .28, -19, u + .28, -3); (u > -32) and ln2(u - .28, 2.5, u + .28, 19)
    if not isle.is_empty:   # 나들목 섬: 노란 줄무늬 벽, 천천히·30 표지판
        c = isle.representative_point(); tip = min(isle.exterior.coords, key=lambda p: Point(p).distance(Point(wp(1128, 720)))); u = dirv((c.x, c.y), tip); q = (c.x + u[0] * (math.dist((c.x, c.y), tip) - .9), c.y + u[1] * (math.dist((c.x, c.y), tip) - .9)); ry = math.atan2(u[0], u[1])
        if isle.contains(Point(q)): g.box((q[0], 0, q[1]), (.9, .75, .22), ry, '#2c2a38', skip='b'); [g.box((q[0] + u[0] * .115 + math.cos(ry) * k * .22, .1, q[1] + u[1] * .115 - math.sin(ry) * k * .22), (.11, .55, .02), ry, '#f8c93a', .5) for k in (-1.5, -.5, .5, 1.5)]; sbx(*q, .9, .3, ry)
        for k, (pl, w) in enumerate((('m_pl4', 1.7), ('m_pl2', 1.9))): p = (c.x - u[1] * .5 * (1 if k else -1) - u[0] * .5 * k, c.y + u[0] * .5 * (1 if k else -1) - u[1] * .5 * k); isle.buffer(-.4).contains(Point(p)) and clear(p, .5) and (nameplate(*p, (-u[1], u[0]), pl, w, 2.7 + .4 * k), solid('c', *p, .08), USED.append(p))
@props
def _():
    r = random.Random(21)
    # ── 주차장: 차, 벽돌 섬(둥근 소나무·둥근 의자·화분), 흰 지붕 정산기, 자율방범대 초소 ──
    CARS = []
    for i in range(16):
        j = i % 8; k = i // 8; u = -35.05 + j * 9.4; v = -11 if k else 10.7
        if (k and j < 3) or (not k and j < 1) or r.random() < .16: continue
        CARS.append((*LT(u, v), LR + (-1 if k else 1) * math.pi / 2, CANDY[(i * 3 + k) % len(CANDY)], i % 3 == 1))
    for x, z, ry, c, k in CARS: g.car(x, z, ry, c, 0, int(k)); sbx(x, z, 2.0, .92, ry); USED.append((x, z))
    for u, v, k in ((-39, -19, 1.25), (-27, -19, 1.05)):
        x, z = LT(u, v); g.tube((x, .05, z), (x + .06, 1.35 * k, z), .13 * k, .1 * k, 8, '#8a5a48', cap=False); [g.puff((x + a * k, y * k, z + b * k), (q * k, h * k), c, int(u * 9 + a * 30), 12, 7, .05, .76) for a, b, y, q, h, c in ((0, 0, 1.62, .86, .5, '#4f9a72'), (.34, .2, 1.86, .5, .34, '#5aa87c'), (-.36, -.12, 1.8, .52, .34, '#55a276'))]
        n = 12; [g.box((x + math.cos(i / n * 6.283) * .62, .1, z + math.sin(i / n * 6.283) * .62), (.36, .3, .26), -i / n * 6.283 + math.pi / 2, '#c08a5c' if i % 2 else '#b07a50', skip='b') for i in range(n)]; solid('c', x, z, .78); USED.append((x, z))
    for u, v in ((-43, -11), (-33, -11.6)): x, z = LT(u, v); g.box((x, .09, z), (.95, .34, .5), LR, '#3f9a84', skip='b'); [g.ball((x + math.cos(LR) * a, .47, z - math.sin(LR) * a), (.15, .13, .15), c, 0, 8, 5) for a, c in ((-.3, '#f7a6c4'), (-.1, '#f7d066'), (.1, '#ffffff'), (.3, '#f08a6a'))]; sbx(x, z, .95, .5, LR); USED.append((x, z))
    x, z = LT(-11, -21.5); K, Sn = math.cos(LR), math.sin(LR); f = lambda a, b, c: (x + a * K + c * Sn, b, z - a * Sn + c * K)   # 정산기: 흰 기둥 넷 + 둥근 지붕
    g.box(f(0, 0, 0), (2.7, .1, .62), LR, '#e2dce6', skip='b'); [g.tube(f(a, .1, 0), f(a, 1.75, 0), .05, .05, 7, '#f6f4fa') for a in (-1.15, 1.15)]
    for i in range(7): a0, a1 = [(-.95 + 1.9 * (i + q) / 7) for q in (0, 1)]; h = lambda a: 1.72 + .34 * (1 - (a / .95) ** 2); v = [f(-1.4, h(a0), a0), f(1.4, h(a0), a0), f(1.4, h(a1), a1), f(-1.4, h(a1), a1)]; g.face([(q[0], q[1] + .05, q[2]) for q in v[::-1]], tint='#fbfaff'); g.face(v, tint='#fff0cc', em=.7)
    [g.box(f(0, 1.72, .95 * s), (2.84, .06, .05), LR, '#e6e2f2', skip='') for s in (-1, 1)]; g.box(f(-.5, .1, 0), (.42, .95, .36), LR, '#f4f6fb', cells={'f': ('m_vend1', .9)}); g.box(f(.5, .1, 0), (.36, .8, .3), LR, '#4a86d8', skip='b'); g.light.append((f(0, 1.5, 0), (2, .3), None, (1, .88, .65), 2.4)); sbx(x, z, 2.7, .62, LR)
    for s in (-1, 1): p = f(1.05 * s, 0, .5 * s); g.box(p, (.2, .72, .2), LR, '#f7c93a', skip='b'); q = f(1.05 * s, .66, 1.75 * s); g.tube((p[0], .66, p[2]), q, .035, .03, 6, '#ffffff'); [g.tube(*[tuple(p[i] + (q[i] - p[i]) * t if i != 1 else .66 for i in range(3)) for t in (a, a + .12)], .038, .038, 6, '#e8443c', cap=False) for a in (.2, .5, .8)]; solid('c', p[0], p[2], .16)
    [cone(*LT(u, v)) for u, v in ((-19.5, -26), (-19.5, -22), (-19.5, -18), (-2.5, -26), (-2.5, -22))]
    x, z = LT(-40.5, 13); g.box((x, 0, z), (1.35, 1.35, 2.5), LR, '#f6f6fb', skip='b', cells=None); g.box((x, 1.35, z), (1.5, .1, 2.65), LR, '#3a6fd8', skip=''); [g.box((x + math.cos(LR) * .68, .55, z - math.sin(LR) * .68 + a), (.03, .5, .6), LR, '#ffe2a0', .9, skip='') for a in (-.6, .5)]; g.box((x + math.cos(LR) * .69, 1.12, z - math.sin(LR) * .69), (.03, .2, 2.4), LR, '#3a6fd8', .3, skip=''); sbx(x, z, 1.35, 2.5, LR); USED.append((x, z))
    for u, v in ((-20.5, 25), (4, 25.5), (28, 25.5)): p = LT(u, v); clear(p, 1) and globes(*p, LR)
    for i in range(3): p = LT(28 + i * 7, -22.5); g.bush(*p, .42, .5, i + 3, col='#6ab87a'); solid('c', *p, .34)
    # ── 볼링장 건물 ──
    if _b20 is not None:
        CV = sorted(walls(1191, 763, -132, 46, .05, 1.35), key=lambda f: f.at(0, 0)[0], reverse=True)
        for f, ch in zip(CV, ['', '통', '증', '의', '학', '과', '', '']): ch and f.text(ch, f.L / 2, 3.41, f.L * .8, .42, '#ffffff', 1.0, .1, .04, 'BlackHanSans-Regular')
        for f, ch in zip(CV, ['', '임', '플', '란', '트', '', '', '']): ch and f.text(ch, f.L / 2, 2.32, f.L * .7, .34, '#ffe14a', 1.0, .1, .04, 'BlackHanSans-Regular')
        for f, ch in zip(CV, ['', '', '약', '국', '', '', '', '']): ch and f.text(ch, f.L / 2, 1.37, f.L * .8, .34, '#1f56b8', .8, .11, .04, 'BlackHanSans-Regular')
        for f in CV:   # 둥근 모서리: 띠 간판이 벽을 따라 이어짐
            f.q(0, f.L, 0, 1.08, .03, 'h_drug', (.2, 0, min(1, .2 + f.L / 1.95), 1), em=.98); f.bar(-.02, f.L + .02, 1.13, 1.6, 0, .1, '#f7d02c', .8); f.bar(-.02, f.L + .02, 2.06, 2.58, 0, .09, '#5c449c', .55); f.bar(-.02, f.L + .02, 3.1, 3.72, 0, .09, '#2aa05a', .6); g.light.append((f.p(f.L / 2, .6, .1), (f.L, .9), f.n, (.95, 1, .95), 2)); g.light.append((f.p(f.L / 2, 3.4, .2), (f.L, .6), f.n, (.5, 1, .6), .8))
        W0 = walls(1191, 763, -176.5, 4, 2, 4.4); W0 and arcgate(W0[0], W0[0].L * .52, '플라자', '#2f9a68', '#ffffff', .82, 1.3, '#e8405c')
        S0 = walls(1191, 763, 93, 6, 3); S0 and arcgate(S0[0], S0[0].L * .965 - 1.3, '볼링장', '#e8609a', '#fff6c0', .7, 1.12)
        h = top(1191, 763) - .3; p = wp(1189, 789); g.lathe((p[0], h, p[1]), [(0, 0), (.42, .05), (.62, .7), (.5, 1.4), (.24, 2), (.24, 2.25), (.36, 2.6), (.24, 2.95), (0, 3.05)], 18, '#fff8f2', .25); g.lathe((p[0], h + 2.02, p[1]), [(.25, 0), (.29, .06), (.25, .12)], 18, '#e8405c')   # 옥상 큰 핀
        for i, (x, y) in enumerate(((1176, 736), (1186, 733), (1200, 735), (1174, 752), (1172, 784), (1210, 740))): q = wp(x, y); (g.redpine(*q, .62, i + 5, y=h) if i % 2 == 0 else g.bush(*q, .5, .62, i, y=h))
        for f, xs in ((W0[0] if W0 else None, (.2, 3.6)), (S0[0] if S0 else None, (.7, 2.6, 4.2))):
            for i, x in enumerate(xs if f else ()): p = f.at(x, 1.15); free(p, .3) and clear(p, .7) and planter(*p, 1.05, i)
        for a, o in ((-177, 1.45), (93, 1.6)):
            for f in walls(1191, 763, a, 5, 4.4)[:1]: [free(f.at(x, o), .2) and clear(f.at(x, o), .9) and globes(*f.at(x, o), f.ry) for x in (f.L * .12, f.L * .62)]
    # ── 현수막 상가: 파란 세로 띠, 가게 앞 ──
    for f in walls(1099, 882, -27, 8, 2)[:1]: f.bar(f.L * .3, f.L * .48, .0, top(1099, 882) + .5, 0, .14, '#3f78dc', .12, 'b')
    # ── 오피스텔: 유리 부스 두 칸, 8층: 간판 비추는 작은 등 ──
    for f in walls(1053, 913, -114, 8, 3)[:1]:
        for x in (1.7, 4.4):
            p = f.at(x, 1.15)
            if not free(p, .5): continue
            q = lambda a, y, o: f.p(x + a, y, 1.15 + o); [g.tube(q(a, 0, o), q(a, 1.25, o), .025, .025, 5, '#f4f4fa') for a in (-.62, .62) for o in (-.3, .3)]; g.box((p[0], 1.25, p[1]), (1.36, .06, .72), f.ry, '#f4f4fa', skip=''); [g.glass.append(([q(a, .1, -.3), q(a, .1, .3), q(a, 1.22, .3), q(a, 1.22, -.3)], '#cfeaf8')) for a in (-.62, .62)]; g.glass.append(([q(-.62, .1, .3), q(.62, .1, .3), q(.62, 1.22, .3), q(-.62, 1.22, .3)], '#cfeaf8')); g.box((p[0], 0, p[1]), (.5, .42, .5), f.ry, '#c08a5c', skip='b'); g.light.append((q(0, 1.15, 0), (1, .5), None, (1, .85, .6), 1.6)); sbx(*p, 1.3, .66, f.ry); USED.append(p)
    for x0, y0, a in ((967, 946, -116), (973, 978, 64), (967, 946, 63), (973, 978, -116)):
        for f in walls(x0, y0, a, 6, 5)[:1]:
            for x in np.arange(.7, f.L - .3, 1.3): g.tube(f.p(x, 2.52, 0), f.p(x, 2.62, .34), .014, .014, 5, '#e8e8f0', cap=False); g.lathe(f.p(x, 2.5, .34), [(.07, 0), (.045, .1), (0, .12)], 7, '#f4f4fa'); g.ball(f.p(x, 2.5, .34), (.045, .03, .045), '#fff0c0', 1.8, 6, 4)
            g.light.append((f.p(f.L / 2, 2.3, .3), (f.L * .9, .3), f.n, (1, .9, .7), 1.2))
    # ── 가게 앞에 나란히 선 차 ──
    for x0, y0, a, off in ((967, 946, -116, 1.05), (1099, 882, -117, 1.35), (1253, 857, -177, 1.2), (1254, 773, 93, 1.3)):
        for f in walls(x0, y0, a, 8, 5)[:1]:
            for i, x in enumerate(np.arange(1.5, f.L - 1, 2.9)):
                p = f.at(x, off + .3); q = rect(*p, 2.1, 1.0, f.ry)
                if q.intersects(rd) or q.intersects(BLD.buffer(.25)) or not clear(p, 1.5) or r.random() < .25: continue
                g.car(*p, f.ry, CANDY[(i * 7 + x0) % len(CANDY)], 0, i % 2); sbx(*p, 2.0, .92, f.ry); USED.append(p)
    # ── 흰 5층(요양병원)의 둥근 계단탑, 옆 건물 옥상의 붉은 뾰족탑 ──
    b, fp = bd(1179, 937)
    if b:
        P = b['P']; c0 = max(P, key=lambda p: p[0] - p[1]); ct = fp.centroid; u = dirv(c0, (ct.x, ct.y)); x, z = c0[0] + u[0] * .5, c0[1] + u[1] * .5; h = b['h'] + 1.1; n = 16; R0 = .92; g.lathe((x, 0, z), [(R0, 0), (R0, h), (R0 + .06, h), (R0 + .06, h + .12), (0, h + .12)], n, '#e6e8f2', cell='w_plain0', scale=1.2); solid('c', x, z, R0)
        for k in range(n):
            a0, a1 = k / n * 6.2832, (k + 1) / n * 6.2832; m = (a0 + a1) / 2; q = (x + math.cos(m) * R0, z + math.sin(m) * R0)
            if fp.buffer(.2).contains(Point(q)) or k % 2: continue
            f = Face((x + math.cos(a1) * R0, z + math.sin(a1) * R0), (x + math.cos(a0) * R0, z + math.sin(a0) * R0)); f = f if f.n[0] * math.cos(m) + f.n[1] * math.sin(m) > 0 else Face((x + math.cos(a0) * R0, z + math.sin(a0) * R0), (x + math.cos(a1) * R0, z + math.sin(a1) * R0)); [f.q(.03, f.L - .03, y, y + 1.0, .02, f'g_1{(k + i) % 4}', (.05, 0, .5, .9), em=.85) for i, y in enumerate(np.arange(.6, h - 1.1, 1.12))]
    b, fp = bd(1130, 963)
    if b: c = fp.centroid; h = b['h'] - .3; g.box((c.x, h, c.y), (1.0, 1.0, 1.0), .46, '#f2ece6'); g.lathe((c.x, h + 1.0, c.y), [(.68, 0), (.62, .06), (.0, 2.3)], 4, '#d8604a'); g.box((c.x, h + 3.2, c.y), (.07, .6, .07), 0, '#fff6d8', 1.2, skip=''); g.box((c.x, h + 3.5, c.y), (.34, .07, .07), .46, '#fff6d8', 1.2, skip='')
    # ── 삼일로 건너 모퉁이: 낮은 소나무, 말뚝, 화분 ──
    if _b23 is not None:
        for i, (x, y) in enumerate(((1180, 668), (1196, 669), (1214, 670), (1172, 654), (1240, 672), (1256, 673))): p = wp(x, y); free(p, .5) and clear(p, 1.2) and (g.redpine(*p, .8, i), solid('c', *p, .16), USED.append(p))
        for i in range(9): p = wp(1166 + i * 6.5, 676 + i * .3); free(p, .3) and clear(p, .5) and bollard(*p, '#3c3a4c')
    if not isle.is_empty:
        q = isle.buffer(-.32).exterior; k = max(3, int(q.length / 1.15)); [clear((p.x, p.y), .35) and min([math.dist((p.x, p.y), z[0]) - z[2] for z in XS] or [9]) > .9 and bollard(p.x, p.y, '#3c3a4c') for p in (q.interpolate(i / k, True) for i in range(k))]
        c = isle.representative_point(); clear((c.x, c.y), .8) and (g.tree(c.x, c.y, .85, 'gold', 4), solid('c', c.x, c.y, .13), USED.append((c.x, c.y)))
