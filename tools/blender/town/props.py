# props.py — street.py 가 불러 씀: 땅에 까는 도구와 소품 도구(놓을 때마다 막히는 모양 solid 를 같이 적음). 여기에는 「자리」를 적지 않음. 자리는 areas/<구역>.py
TIL = {}; GR = {}   # 무늬 → [점…], [색…], [면…]
def lay(kind, poly, y, tint=(1, 1, 1)):
    q = GR.setdefault(kind, ([], [], []))
    for p in getattr(poly, 'geoms', [poly]):
        if p.geom_type != 'Polygon' or p.area < .002: continue
        p = p.simplify(.01); rings = [np.array(p.exterior.coords[:-1])] + [np.array(h.coords[:-1]) for h in p.interiors]; V = np.concatenate(rings); T = earcut.triangulate_float64(V, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3); s = len(q[0]); q[0].extend((v[0], y, v[1]) for v in V); q[1].extend([lin(tint)] * len(V))
        for t in T: a, b, c = V[t]; f = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); q[2].append((s + t[0], s + t[2], s + t[1]) if f > 0 else (s + t[0], s + t[1], s + t[2]))
def quadp(kind, pts, tint):
    q = GR.setdefault(kind, ([], [], [])); s = len(q[0]); q[0].extend(tuple(p) for p in pts); q[1].extend([lin(tint)] * len(pts)); c = np.cross(np.subtract(pts[1], pts[0]), np.subtract(pts[2], pts[0]))[1]
    for i in range(2, len(pts)): q[2].append((s, s + i - 1, s + i) if c > 0 else (s, s + i, s + i - 1))
def strips(line, h0, h1, wd, col, step=1.6):
    for l in getattr(line, 'geoms', [line]):
        if l.length < .15 or l.geom_type != 'LineString': continue
        c = list(l.simplify(.02).coords)
        for a, b in zip(c, c[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / step)); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); m = (-u[1], u[0]); t = Point((a[0] + b[0]) / 2 + m[0] * .1, (a[1] + b[1]) / 2 + m[1] * .1); s = 1 if big.contains(t) else -1   # s: 길 쪽
            for i in range(n):
                p, q = [(a[0] + u[0] * L * k / n, a[1] + u[1] * L * k / n) for k in (i, i + 1)]; f = lambda v, o, y: (v[0] + m[0] * s * o, y, v[1] + m[1] * s * o); F = [f(p, 0, h0), f(q, 0, h0), f(q, 0, h1), f(p, 0, h1)]; T = [f(p, 0, h1), f(q, 0, h1), f(q, -wd, h1), f(p, -wd, h1)]
                if s < 0: F.reverse()
                g.face(F, tint=mul(col, .8)); g.face(T if np.cross(np.subtract(T[1], T[0]), np.subtract(T[2], T[0]))[1] > 0 else T[::-1], tint=col)
yaw = lambda u: math.atan2(-u[1], u[0]); PP = lambda a, u, t, o: (a[0] + u[0] * t - u[1] * o, a[1] + u[1] * t + u[0] * o)   # 길을 따라 t, 오른쪽(남쪽)으로 o
nU = lambda u, s: (-u[1] * s, u[0] * s)
def arrow(p, u, k=1):   # 직진 화살표
    f = lambda a, b: (p[0] + u[0] * a * k - u[1] * b * k, Y, p[1] + u[1] * a * k + u[0] * b * k); quadp('paint', [f(-.6, -.05), f(-.6, .05), f(.1, .05), f(.1, -.05)], WHITE); quadp('paint', [f(.1, -.17), f(.1, .17), f(.6, 0)], WHITE)
SIGS = []; CANDY = ['#f4f1f6', '#f2b8c6', '#8fc4ee', '#f7d066', '#9adbc4', '#c9b6f0', '#f08a6a', '#e8ebf2', '#6f8fd8', '#f4f1f6']   # 차 색: 말랑한 사탕 색
# ── 소품. 놓을 때마다 막히는 모양도 같이 적음 ──
def lamp(x, z, u):   # 팔이 길 쪽으로 뻗은 가로등
    g.lathe((x, 0, z), [(.13, 0), (.13, .1), (.07, .2), (.06, .5)], 10, DK); g.tube((x, .4, z), (x, 3.75, z), .05, .036, 8, DK); e = (x + u[0] * .95, 4.0, z + u[1] * .95); g.tube((x, 3.7, z), (x + u[0] * .35, 3.95, z + u[1] * .35), .034, .03, 7, DK, cap=False); g.tube((x + u[0] * .35, 3.95, z + u[1] * .35), e, .03, .026, 7, DK); ry = math.atan2(u[0], u[1]); g.lathe((e[0] + u[0] * .1, 3.62, e[2] + u[1] * .1), [(.19, .20), (.21, .22), (.15, .32), (.05, .37), (.03, .42), (.0, .42)], 18, DK); g.ball((e[0] + u[0] * .1, 3.66, e[2] + u[1] * .1), (.165, .17, .165), '#ffd68a', 1.5, 14, 9); LAMPS.append((e[0] + u[0] * .1, 3.46, e[2] + u[1] * .1)); solid('c', x, z, .1); USED.append((x, z))
def bollard(x, z, c='#8a8c96'): g.lathe((x, 0, z), [(.075, 0), (.075, .42), (.06, .47), (.0, .49)], 9, c); g.lathe((x, .3, z), [(.079, 0), (.079, .07)], 9, '#f4c23a'); solid('c', x, z, .075)
def post(x, z, h=.6): g.lathe((x, LOW, z), [(.1, 0), (.1, .04), (.055, .06), (.055, h), (.0, h + .02)], 8, '#23232c'); [g.lathe((x, LOW + k, z), [(.059, 0), (.059, .1)], 8, '#f4b62c') for k in (.16, .4)]
def rail(a, b, col='#2f3038'):   # 가운데 막대 줄(길을 못 건너게 완전히 막음)
    L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / 1.05)); P = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]; [post(*p) for p in P]; [g.tube((p[0], y + LOW, p[1]), (q[0], y + LOW, q[1]), .017, .017, 5, '#f0c24a', cap=False) for p, q in zip(P, P[1:]) for y in (.28, .5)]; solid('line', a, b, .07)
def signal(x, z, u, look):   # u = 팔 방향(길 쪽), look = 불빛이 보는 쪽
    if any(math.hypot(x - a, z - b) < 4.6 for a, b in SIGS): return   # 한 모퉁이에 겹쳐 서지 않게
    SIGS.append((x, z))
    g.lathe((x, 0, z), [(.14, 0), (.14, .1), (.075, .18), (.06, 4.2), (.0, 4.22)], 10, '#6a6d7a'); e = (x + u[0] * 2.0, 4.05, z + u[1] * 2.0); g.tube((x, 3.92, z), e, .04, .03, 7, '#6a6d7a'); ry = math.atan2(look[0], look[1]); c = (x + u[0] * 1.65 + look[0] * .06, 3.9, z + u[1] * 1.65 + look[1] * .06); g.box(c, (.74, .24, .12), ry, '#23252f', skip=''); g.box((c[0] + look[0] * .062, c[1] - .02, c[2] + look[1] * .062), (.79, .28, .01), ry, '#f0c02c', skip=''); g.box((c[0] + look[0] * .05, c[1] + .02, c[2] + look[1] * .05), (.72, .22, .1), ry, '#1c1c24', skip=''); s = (look[1], -look[0])
    for i, (q, em) in enumerate((('#ff4a3c', 1.3), ('#6a5420', .1), ('#1f5a40', .1))): o = (i - 1) * .23; m = (c[0] + look[0] * .115 + s[0] * -o, c[1] + .13, c[2] + look[1] * .115 + s[1] * -o); g.tube(m, (m[0] + look[0] * .015, m[1], m[2] + look[1] * .015), .08, .072, 12, q, em)
    g.light.append(((c[0] + look[0] * .3, c[1], c[2] + look[1] * .3), (.3, .3), look, (1, .2, .15), 2)); g.box((x + look[0] * .1, 1.55, z + look[1] * .1), (.2, .38, .12), ry, '#1c1c24', skip=''); g.box((x + look[0] * .165, 1.6, z + look[1] * .165), (.12, .12, .01), ry, '#3cf08a', 1.3, skip=''); g.box((x + look[0] * .165, 1.76, z + look[1] * .165), (.12, .12, .01), ry, '#4a1c1c', .2, skip=''); g.light.append(((x + look[0] * .3, 1.66, z + look[1] * .3), (.15, .15), look, (.2, 1, .5), 1.2)); solid('c', x, z, .1); USED.append((x, z))
def stop(x, z, ry):
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); T = '#2c8f86'; g.box(f(0, 2.1, 0), (3.1, .1, 1.15), ry, T, skip=''); g.box(f(0, 2.2, .52), (3.1, .16, .1), ry, '#eef4f2', skip=''); [g.box(f(a, 0, b), (.08, 2.1, .08), ry, DK) for a in (-1.45, 1.45) for b in (-.48, .45)]; g.box(f(-.45, .5, -.15), (1.7, .06, .4), ry, '#b8743c', skip=''); [g.box(f(a, 0, -.15), (.06, .5, .3), ry, DK) for a in (-1.1, .2)]; [g.box(f(a, .15, -.48), (.05, 1.95, .04), ry, DK) for a in (-.5, .5)]
    g.glass.append(([f(-1.42, .3, -.48), f(1.42, .3, -.48), f(1.42, 2.0, -.48), f(-1.42, 2.0, -.48)], '#bfe4f4')); g.glass.append(([f(-1.45, .3, -.45), f(-1.45, .3, .42), f(-1.45, 2.0, .42), f(-1.45, 2.0, -.45)], '#bfe4f4')); g.box(f(1.42, .25, 0), (.14, 1.7, .84), ry, '#e8ecee', skip='', cells={'l': ('m_post1', 1.0), 'r': ('m_post3', 1.0)}); g.box(f(0, 2.06, 0), (2.6, .04, .12), ry, '#fff6d8', 1.4, skip='t'); g.light.append((f(0, 2.0, 0), (2.6, .5), None, (1, .93, .76), 3.2)); g.light.append((f(1.2, 1.1, 0), (.8, 1.4), (-K, S), (.6, .8, 1), 1.0)); g.tube(f(1.95, 0, .35), f(1.95, 2.7, .35), .04, .035, 8, STEEL); g.box(f(1.95, 2.25, .35), (.6, .6, .08), ry, '#1f66d0', skip='', cells={'f': ('m_pl5', .9), 'k': ('m_pl5', .9)}); g.box(f(1.95, 1.35, .35), (.42, .75, .05), ry, '#f4f6f8', skip='', tints={'f': '#dfe8f2'}); sbx(*[f(0, 0, -.42)[i] for i in (0, 2)], 3.0, .2, ry); sbx(*[f(1.42, 0, 0)[i] for i in (0, 2)], .16, .9, ry); sbx(*[f(-.45, 0, -.15)[i] for i in (0, 2)], 1.7, .4, ry); solid('c', *[f(1.95, 0, .35)[i] for i in (0, 2)], .08); USED.append((x, z))
def nameplate(x, z, u, pl, w, h=3.05): ry = math.atan2(-u[1], u[0]); g.tube((x, 0, z), (x, h + .35, z), .042, .036, 8, '#7a7d8a'); c = (x + u[0] * w * .5, h, z + u[1] * w * .5); g.box(c, (w, .42, .05), ry, '#1f56b8', skip='', cells={'f': (pl, .55), 'k': (pl, .55)}); solid('c', x, z, .06); USED.append((x, z))
def utility(x, z, top=5.2): g.lathe((x, 0, z), [(.12, 0), (.1, 1.2), (.075, top), (0, top + .02)], 9, '#a39c98'); g.lathe((x, .35, z), [(.121, 0), (.112, .7)], 9, '#e8c43c'); g.box((x, top - .55, z), (1.1, .07, .07), .5, '#6a6c74', skip=''); g.lathe((x + .2, top - 1.25, z), [(.0, 0), (.15, .02), (.16, .1), (.16, .42), (.13, .48), (0, .5)], 10, '#8c9098'); solid('c', x, z, .12); USED.append((x, z)); return (x, top - .48, z)
def wires(a, b, k=3, sag=.45):
    for i in range(k): o = (i - 1) * .4; P = [(a[0] + (b[0] - a[0]) * t + o * .88, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - i * .06, a[2] + (b[2] - a[2]) * t + o * -.48) for t in np.linspace(0, 1, 8)]; [g.tube(p, q, .012, .012, 3, '#1c1a2a', cap=False) for p, q in zip(P, P[1:])]
def fence_low(a, b, col='#7a4438'):   # 학원 앞 낮은 나무 울타리(막힘)
    L = math.hypot(b[0] - a[0], b[1] - a[1]); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); ry = math.atan2(-u[1], u[0]); n = max(1, round(L / .28)); [g.box(((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), (L, .055, .035), ry, col, skip='') for y in (.16, .36)]
    for i in range(n + 1): p = (a[0] + u[0] * L * i / n, a[1] + u[1] * L * i / n); g.box((p[0], 0, p[1]), (.085, .5, .03), ry, mul(col, 1.15 if i % 2 else .95), skip='b'); g.box((p[0], .5, p[1]), (.05, .04, .028), ry, col, skip='b')
    solid('line', a, b, .05)
def netfence(l, h=.95):   # 단지 담장: 낮은 벽돌 + 초록 철망
    for s in getattr(l, 'geoms', [l]):
        if s.geom_type != 'LineString' or s.length < .8: continue
        n = max(1, round(s.length / 1.2)); P = [s.interpolate(i / n, True) for i in range(n + 1)]
        for a, b in zip(P, P[1:]):
            L = a.distance(b); u = ((b.x - a.x) / L, (b.y - a.y) / L); ry = math.atan2(-u[1], u[0]); c = ((a.x + b.x) / 2, (a.y + b.y) / 2); g.box((c[0], 0, c[1]), (L, .3, .13), ry, '#b06a50'); g.box((c[0], .3, c[1]), (L + .02, .04, .17), ry, '#d8d2c8'); g.box((c[0], .34, c[1]), (L, h - .34, .02), ry, '#3fa070', cells={'f': ('t_net', 0), 'k': ('t_net', 0)}, skip='blr'); g.box((a.x, .3, a.y), (.06, h - .26, .06), ry, '#2f8a5c')
        solid('path', [tuple(c) for c in s.coords], .1)
def bin_bags(x, z, n=5, seed=1):
    r = random.Random(seed); [g.ball((x + r.uniform(-.35, .35), .12, z + r.uniform(-.2, .2)), (.17, .15, .16), r.choice(['#e8e4d8', '#f2c83a', '#7ac08a', '#e8e4d8']), 0, 8, 5, bump=.18, seed=seed + i) for i in range(n)]; solid('c', x, z, .34)
# 가로등·가로수: 큰길 양쪽 보도 바깥줄
def row(l, step, off, f, start=1.5, alt=True, rng=None):
    k = 0; t = start
    while t < l.length - .5:
        p, q = l.interpolate(t), l.interpolate(min(l.length, t + .3)); u = dirv((p.x, p.y), (q.x, q.y))
        for s in ((1 if k % 2 else -1,) if alt else (1, -1)): e = (p.x - u[1] * off * s, p.y + u[0] * off * s); f(e, (u[1] * s, -u[0] * s), k, s)
        t += step; k += 1
def tent(x, z, ry):
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); G1 = '#1f8f62'; [g.tube(f(a, 0, b), f(a, 1.12, b), .02, .02, 5, '#c8ccd4') for a in (-.75, .75) for b in (-.42, .42)]; ap = [f(-.4, 1.52, 0), f(.4, 1.52, 0)]; e = [f(-.86, 1.08, .56), f(.86, 1.08, .56), f(.86, 1.08, -.56), f(-.86, 1.08, -.56)]
    for q in ([e[0], e[1], ap[1], ap[0]], [e[2], e[3], ap[0], ap[1]], [e[1], e[2], ap[1]], [e[3], e[0], ap[0]]): g.face(q, tint=G1); g.face(q[::-1], tint=mul(G1, .8), em=.5)
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        for i in range(6): p, q = [np.array(e[a]) + (np.array(e[b]) - e[a]) * k / 6 for k in (i, i + 1)]; m = (p + q) / 2; dn = np.array((0, -.16, 0)); [g.face(v, tint='#f4f0e4' if i % 2 else G1) for v in ([p + dn * .6, m + dn, q + dn * .6, q, p], [q + dn * .6, m + dn, p + dn * .6, p, q])]
    for a, c0, c1 in ((-.75, -.42, .42), (.75, -.42, .42)): q = [f(a, .1, c0), f(a, .1, c1), f(a, 1.08, c1), f(a, 1.08, c0)]; g.face(q, tint=mul(G1, .9)); g.face(q[::-1], tint=mul(G1, .9))
    q = [f(.75, .1, -.42), f(-.75, .1, -.42), f(-.75, 1.08, -.42), f(.75, 1.08, -.42)]; g.face(q, tint=G1); g.face(q[::-1], tint=mul(G1, .8), em=.35); g.box(f(0, 0, .12), (1.3, .52, .5), ry, '#c9ced6', cells={'f': ('m_pl8', .9)}); g.box(f(0, .52, .12), (1.36, .03, .56), ry, '#e8ecf0'); g.box(f(-.36, .55, .1), (.5, .07, .4), ry, '#7a4a2a'); [g.tube(f(-.56 + i * .1, .6, .02 + (i % 2) * .16), f(-.56 + i * .1, .78, .02 + (i % 2) * .16), .012, .012, 4, '#e8c890') for i in range(5)]; g.box(f(.34, .55, .1), (.5, .07, .4), ry, '#3a3a44'); [g.ball(f(.16 + i * .12, .64, .0 + j * .18), (.055, .03, .08), '#d8933c', 0, 7, 5) for i in range(4) for j in range(2)]; g.ball(f(0, .98, 0), .07, '#ffe6a8', 2.2, 8, 6); g.light.append((f(0, .93, 0), (.5, .4), None, (1, .74, .4), 7)); sbx(x, z, 1.6, .95, ry); USED.append((x, z))
def kiosk(x, z, ry):
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); g.box(f(0, 0, 0), (1.5, .52, 1.0), ry, '#8a5230', tints={'f': '#7a4428'}); [g.box(f(a, .34, 0), (1.52, .035, 1.02), ry, '#c08a58', skip='') for a in (0,)]; g.box(f(0, .52, -.42), (1.5, .72, .12), ry, '#f8ecd0', em=.7); [g.box(f(a, .52, 0), (.08, .72, 1.0), ry, '#f3dcae', skip='', cells={('l' if a < 0 else 'r'): ('m_post0', .8)}) for a in (-.71, .71)]; g.box(f(0, .52, .1), (1.44, .05, .82), ry, '#d8c4a0'); [g.ball(f(-.5 + i * .17, .6, .1 + j * .15), .055, '#c8843c', 0, 7, 5) for i in range(7) for j in range(2)]; g.box(f(0, 1.24, .02), (1.66, .1, 1.25), ry, '#7a4428', skip=''); g.box(f(0, 1.34, .5), (1.5, .42, .08), ry, '#6a3a24', skip='', cells={'f': ('m_pl7', 1.0)}); [g.face([f(-.8 + i * .2, 1.06, .95), f(-.6 + i * .2, 1.06, .95), f(-.6 + i * .2, 1.26, .62), f(-.8 + i * .2, 1.26, .62)], tint='#f6ead0' if i % 2 else '#b8532c') for i in range(8)]; [g.face([f(-.6 + i * .2, 1.06, .95), f(-.8 + i * .2, 1.06, .95), f(-.8 + i * .2, 1.26, .62), f(-.6 + i * .2, 1.26, .62)], tint='#8a4a2c', em=.4) for i in range(8)]; g.light.append((f(0, 1.18, .2), (1.2, .6), None, (1, .8, .5), 8)); sbx(x, z, 1.56, 1.05, ry); USED.append((x, z))
def xbanner(x, z, ry): K, S = math.cos(ry), math.sin(ry); g.box((x, .06, z), (.84, 1.72, .03), ry, '#ffffff', skip='b', cells={'f': ('m_ban', 1.0), 'k': ('m_ban', .7)}); g.box((x, 0, z), (.8, .07, .42), ry, '#2a2c3a'); g.light.append(((x + S * .15, .9, z + K * .15), (.8, 1.6), (S, K), (.85, .93, 1), .8)); solid('c', x, z, .3); USED.append((x, z))
def gate(x, z, ry): K, S = math.cos(ry), math.sin(ry); g.box((x, 0, z), (.26, .72, .26), ry, '#e8b43a'); g.box((x, .72, z), (.3, .06, .3), ry, '#3a3c48'); a = (x + .1 * K, .6, z - .1 * S); L = 1.35; [g.tube((a[0] + K * L * i / 6, .6 + 0 * i, a[2] - S * L * i / 6), (a[0] + K * L * (i + 1) / 6, .6, a[2] - S * L * (i + 1) / 6), .03, .03, 6, '#e23c34' if i % 2 else '#f6f6f6') for i in range(6)]; solid('c', x, z, .16)
top = lambda x, y: next((b['h'] for b in D['B'] if math.hypot(b['at'][0] - x, b['at'][1] - y) < 6), 3)
def tower(x, y, rad, h, c, cap=None, win=0): p = wp(x, y); g.lathe((p[0], 0, p[1]), [(rad, 0)] + [(rad, h * k / 6) for k in range(1, 6)] + [(rad, h)], 22, c); cap and g.lathe((p[0], h - .5, p[1]), [(rad, 0), (rad * 1.25, .05), (rad * 1.25, .3), (rad * .9, .34), (0, .4)], 22, cap); solid('c', *p, rad)
def tb(b, x, y, w, d, h, c, ry=.45, cl=None): p = wp(x, y); g.box((p[0], top(*b) - .3, p[1]), (w, h + .3, d), ry, c, skip='', cells=cl)
