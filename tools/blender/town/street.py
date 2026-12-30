from shapely.ops import linemerge
# street.py — town.py 가 이어서 부름: 땅(무늬별 면)·길 표시·소품·막히는 칸 → geom.npz + grid.json
RW = {'tertiary': 21, 'secondary': 26, 'residential': 13, 'service': 10, 'living_street': 10}; ln = lambda r: LineString(r['p']); AREA = sbox(-46.5, -51, 64.5, 60); BIGR = [r for r in D['roads'] if RW[r['c']] > 20]; SMALR = [r for r in D['roads'] if RW[r['c']] <= 20]; HW = 21 * .075
big = unary_union([ln(r).buffer(RW[r['c']] * .075, cap_style=2, join_style=1) for r in BIGR]); small = unary_union([ln(r).buffer(RW[r['c']] * .075, cap_style=1) for r in SMALR]); rd = unary_union([big, small]); rd = rd.buffer(.9).buffer(-.9).intersection(AREA); rd = rd.difference(BLD.buffer(.35)); big = big.buffer(.08).buffer(-.08).intersection(rd); bigR = big.buffer(.01); small = rd.difference(bigR)
near_big = big.buffer(1.05); small_in = small.intersection(big.buffer(.02).buffer(0)); side = big.buffer(1.95).difference(rd).difference(BLD.buffer(.02)).intersection(AREA); edge = big.buffer(.42).difference(rd).difference(BLD.buffer(.02)).intersection(AREA)
aptz = unary_union([fp.buffer(4.6) for b, fp in zip(D['B'], FP) if b['RL'] and b['RL'].get('apt')]).buffer(1.5).buffer(-1.5); beds = unary_union([fp.buffer(1.15, join_style=2).difference(fp.buffer(.3)) for b, fp in zip(D['B'], FP) if b['RL'] and b['RL'].get('apt')])
at7 = lambda t, o: wp(1492 - 58 * t + .561 * o, 1074 - 39 * t - .828 * o); bed = unary_union([Polygon([at7(0, o), at7(t, o), at7(t, e), at7(0, e)]) for o, e, t in ((15, 40, 1), (-15, -44, .66))]).difference(side).difference(rd).difference(BLD.buffer(.4))
park = Polygon([(wp(1166 + a * .898 + b * .44, 863 - a * .44 + b * .898)) for a, b in ((-46, -27), (46, -27), (46, 27), (-46, 27))]).difference(rd); green = unary_union([Polygon(q).buffer(0) for q in D['green'] if len(q) > 3]).intersection(AREA).difference(rd).difference(BLD).difference(side)
beds = beds.intersection(AREA).difference(rd).difference(side).difference(BLD.buffer(.2)).buffer(-.12).buffer(.12); rest = AREA.difference(unary_union([rd, side, bed, park, green, beds])).difference(BLD.buffer(-.3)); inapt = rest.intersection(aptz); shopz = rest.difference(aptz)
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
redz = LineString([wp(1276, 948), wp(1210, 980)]).buffer(1.75, cap_style=2).intersection(big)
lay('g_asph', big.difference(redz), LOW, (.80, .79, .84)); lay('g_asph', redz, LOW, (.78, .36, .36)); lay('g_asph', small, 0, (.94, .93, .97)); lay('g_pave', side.difference(edge), 0, (1.0, .97, .95)); lay('g_brick', edge, 0, (1.15, 1.05, 1.02)); lay('g_conc', inapt, 0, (.92, .92, .95)); lay('g_pave', shopz, 0, (.92, .93, .97)); lay('g_asph', park, 0, (.86, .85, .92)); lay('g_grass', unary_union([green, beds]), 0); lay('g_fall', bed, 0)
# 턱: 큰길 가장자리(작은 길 어귀는 뺌)
CR = [(wp(x, y)) for k, x, y in PT if k == 'crossing' and 820 < x < 1500 and 620 < y < 1180]; bl = big.boundary.difference(small.buffer(.04)).difference(unary_union([LineString([wp(-0, 0), wp(1, 1)])]))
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
strips(bl.intersection(AREA), LOW - .01, .018, .085, '#b9b4b2'); strips(big.boundary.intersection(small.buffer(.06)).intersection(AREA), LOW - .01, .002, .05, '#5c5a66')
# 횡단보도: 공개 지도 자리. 노란 줄은 노인보호구역(병원 둘레)
Y = LOW + .012; LINES = [(ln(r), r) for r in BIGR]; zones = []; WHITE, YEL = '#f6f4f8', '#f0b63a'
def cross_at(c):
    q = min(LINES + [(ln(r), r) for r in SMALR if r['c'] == 'residential'], key=lambda l: l[0].distance(Point(c)) - (.3 if RW[l[1]['c']] > 20 else 0)); l, r = q
    if l.distance(Point(c)) > .8: return None
    s = l.project(Point(c)); lo, hi = l.interpolate(max(0, s - .4)), l.interpolate(min(l.length, s + .4)); return (l.interpolate(s).x, l.interpolate(s).y), dirv((lo.x, lo.y), (hi.x, hi.y)), RW[r['c']] * .075, r
XS = []
for c in CR + [wp(1409, 1003)]:
    if (c == wp(1409, 1003)) and any(z[4] == c for z in XS): continue
    q = cross_at(c)
    if c == wp(1409, 1003) or math.hypot(c[0] - wp(1409, 1003)[0], c[1] - wp(1409, 1003)[1]) < .1: u = dirv(A, wp(1437, 960)); q = ((A[0] + u[0] * 2.3, A[1] + u[1] * 2.3), u, .85, None)
    if not q or any(math.hypot(q[0][0] - z[0][0], q[0][1] - z[0][1]) < 1.2 for z in XS): continue
    # 사거리 한가운데에 찍힌 점은 길 어귀 바깥으로 밀어냄
    p, u, hw, r = q
    for J in (A, H):
        d = math.hypot(p[0] - J[0], p[1] - J[1])
        if hw > 1.5 and d < 2.9: s = 1 if (p[0] - J[0]) * u[0] + (p[1] - J[1]) * u[1] > 0 else -1; p = (J[0] + u[0] * s * 2.9, J[1] + u[1] * s * 2.9)
        if hw < 1.2 and d < 2.5: s = 1 if (p[0] - J[0]) * u[0] + (p[1] - J[1]) * u[1] > 0 else -1; p = (J[0] + u[0] * s * 2.7, J[1] + u[1] * s * 2.7)
    XS.append((p, u, hw, r, c))
for p, u, hw, r, c in XS:
    n = (-u[1], u[0]); yl = math.hypot(p[0] - H[0], p[1] - H[1]) < 6 or math.hypot(p[0] - A[0], p[1] - A[1]) < 4.5 and hw > 1.5; k = int(hw * 2 / .37); y = Y if hw > 1.5 else .012; ln2 = 1.5 if hw > 1.5 else 1.1
    for i in range(k):
        o = (i - (k - 1) / 2) * .37; quadp('paint', [(p[0] + n[0] * (o + a) + u[0] * b, y, p[1] + n[1] * (o + a) + u[1] * b) for a, b in ((-.1, -ln2 / 2), (.1, -ln2 / 2), (.1, ln2 / 2), (-.1, ln2 / 2))], YEL if yl and i % 2 else WHITE)
    zones.append(LineString([(p[0] - n[0] * 3, p[1] - n[1] * 3), (p[0] + n[0] * 3, p[1] + n[1] * 3)]).buffer(ln2 / 2 + .5, cap_style=2))
    for s in (-1, 1):   # 노란 점자블록 + 정지선
        e = hw + .34; q = [(p[0] + n[0] * s * (e + a) + u[0] * b, .008, p[1] + n[1] * s * (e + a) + u[1] * b) for a, b in ((-.2, -.7), (.2, -.7), (.2, .7), (-.2, .7))]; ctr = Point(p[0] + n[0] * s * e, p[1] + n[1] * s * e)
        if side.buffer(.2).contains(ctr): quadp('g_tact', q, (1, 1, 1))
        if hw > 1.5: b = ln2 / 2 + .38; quadp('paint', [(p[0] + n[0] * s * a * 1 + u[0] * s * b2, y, p[1] + n[1] * s * a + u[1] * s * b2) for a, b2 in ((.1, b), (hw - .12, b), (hw - .12, b + .13), (.1, b + .13))], WHITE)
zc = unary_union(zones + [Point(A).buffer(2.3), Point(H).buffer(2.3)])
U3 = dirv(H, wp(1074, 1047)); yaw = lambda u: math.atan2(-u[1], u[0]); PP = lambda a, u, t, o: (a[0] + u[0] * t - u[1] * o, a[1] + u[1] * t + u[0] * o)   # 길을 따라 t, 오른쪽(남쪽)으로 o
def PR(a, u, t, o):   # 실제 길 가운데선을 따라: 자리와 방향
    q = Point(PP(a, u, t, 0)); m = min(MER, key=lambda v: v.distance(q)); s = m.project(q); p, e = m.interpolate(s), m.interpolate(min(m.length, s + .3)); v = dirv((p.x, p.y), (e.x, e.y)); v = v if v[0] * u[0] + v[1] * u[1] > 0 else (-v[0], -v[1]); return PP((p.x, p.y), v, 0, o), v
MER = [m.simplify(.05) for m in getattr(linemerge([ln(r) for r in BIGR]), 'geoms', [linemerge([ln(r) for r in BIGR])]) if m.intersection(AREA).length >= 1]
TXT = [('천천히', PR(H, U1, 8.4, .44), 1, .6, 1.6), ('천천히', PR(H, U1, 13.4, -.44), -1, .6, 1.6), ('천천히', PR(H, U3, 8.6, -.44), -1, .6, 1.6), ('30', PR(H, U1, 10.4, -1.13), -1, .48, 1.15), ('30', PR(H, U1, 11.6, 1.13), 1, .48, 1.15), ('30', PR(A, U2, 7.9, -.44), -1, .5, 1.2), ('30', PR(A, U2, 7.2, 1.13), 1, .48, 1.15)]
def road_line(l, o, w, col, dash=None, y=Y, clip=None):
    l = l.parallel_offset(abs(o), 'left' if o > 0 else 'right') if o else l; l = l.intersection(AREA.buffer(-.5)).difference(zc if clip is None else clip)
    for s in getattr(l, 'geoms', [l]):
        if s.geom_type != 'LineString' or s.length < .3: continue
        segs = [(0, s.length)] if not dash else [(t, min(s.length, t + dash[0])) for t in np.arange(0, s.length, dash[0] + dash[1])]
        for a, b in segs: lay('paint', LineString([s.interpolate(a), *[Point(c) for c in s.coords if a < s.project(Point(c)) < b], s.interpolate(b)]).buffer(w / 2, cap_style=2), y, col)
for m in getattr(linemerge([ln(r) for r in BIGR]), 'geoms', [linemerge([ln(r) for r in BIGR])]):
    if m.intersection(AREA).length < 1: continue
    m = m.simplify(.05); [road_line(m, o, .055, YEL) for o in (-.07, .07)]; [road_line(m, o, .06, WHITE, (.75, .7)) for o in (-.82, .82)]; [road_line(m, o, .05, YEL if abs(o) and o > 0 else WHITE) for o in (-HW + .16, HW - .16)]
for r in SMALR:
    if ln(r).intersection(AREA).length > 3 and r['c'] == 'residential': road_line(ln(r), 0, .05, YEL, None, .012, unary_union([zc, big.buffer(.2)]))
for t, (p, v), k, w, h in TXT:
    for q, c in pave_text(t, p[0], p[1], yaw((v[0] * k, v[1] * k)) - math.pi / 2, w, h, WHITE, Y): quadp('paint', q, c)
def arrow(p, u, k=1):   # 직진 화살표
    f = lambda a, b: (p[0] + u[0] * a * k - u[1] * b * k, Y, p[1] + u[1] * a * k + u[0] * b * k); quadp('paint', [f(-.6, -.05), f(-.6, .05), f(.1, .05), f(.1, -.05)], WHITE); quadp('paint', [f(.1, -.17), f(.1, .17), f(.6, 0)], WHITE)
for a, u, t, o, s in ((H, U1, 15.6, .45, 1), (H, U1, 15.6, 1.12, 1), (H, U1, 7.6, -.45, -1), (H, U1, 7.6, -1.12, -1), (A, U2, 5.9, -.45, -1), (A, U2, 5.9, -1.12, -1), (H, U3, 6.6, -.45, -1), (H, U3, 6.6, -1.12, -1)): (lambda q: arrow(q[0], (q[1][0] * s, q[1][1] * s)))(PR(a, u, t, o))
for p in (PR(H, U1, 13.2, .44)[0], PR(H, U1, 11.9, -.44)[0], PR(A, U2, 5.4, .44)[0], PP(H, (0.03, -1), 6.6, -.5), PP(A, dirv(A, wp(1371, 1058)), 4, .1)):   # 맨홀
    y = Y - .003 if big.contains(Point(p)) else .01; lay('paint', Point(p).buffer(.24), y, '#6a6872'); lay('paint', Point(p).buffer(.2), y + .003, '#4c4a56'); [lay('paint', sbox(p[0] - .13, p[1] + k * .07 - .012, p[0] + .13, p[1] + k * .07 + .012), y + .006, '#7c7a86') for k in (-1, 0, 1)]
for i in range(9): u = -39.75 + i * 9.4; [quadp('paint', [((1166 + (u + a) * .898 + (v + b) * .44 - 1090) * .15, .012, (863 - (u + a) * .44 + (v + b) * .898 - 930) * .15) for a, b in ((-.25, 0), (.25, 0), (.25, 17), (-.25, 17))], WHITE) for v in (-20, 1.5)]

# ── 소품. 놓을 때마다 막히는 모양도 같이 적음 ──
STEEL, DK = '#5b5f70', '#33343f'; free = lambda p, r=.3: not rd.contains(Point(p)) and BLD.distance(Point(p)) > r; clear = lambda p, r: all(math.hypot(p[0] - q[0], p[1] - q[1]) > r for q in USED); USED = []; LAMPS = []
def lamp(x, z, u):   # 팔이 길 쪽으로 뻗은 가로등
    g.lathe((x, 0, z), [(.13, 0), (.13, .1), (.07, .2), (.06, .5)], 10, DK); g.tube((x, .4, z), (x, 3.75, z), .05, .036, 8, DK); e = (x + u[0] * .95, 4.0, z + u[1] * .95); g.tube((x, 3.7, z), (x + u[0] * .35, 3.95, z + u[1] * .35), .034, .03, 7, DK, cap=False); g.tube((x + u[0] * .35, 3.95, z + u[1] * .35), e, .03, .026, 7, DK); ry = math.atan2(u[0], u[1]); g.box((e[0] + u[0] * .12, 3.955, e[2] + u[1] * .12), (.2, .07, .5), ry, DK, skip=''); g.box((e[0] + u[0] * .12, 3.935, e[2] + u[1] * .12), (.16, .02, .44), ry, '#fff2c8', 1.6, skip='t'); LAMPS.append((e[0] + u[0] * .12, 3.9, e[2] + u[1] * .12)); solid('c', x, z, .1); USED.append((x, z))
def bollard(x, z, c='#8a8c96'): g.lathe((x, 0, z), [(.075, 0), (.075, .42), (.06, .47), (.0, .49)], 9, c); g.lathe((x, .3, z), [(.079, 0), (.079, .07)], 9, '#f4c23a'); solid('c', x, z, .075)
def post(x, z, h=.6): g.lathe((x, LOW, z), [(.1, 0), (.1, .04), (.055, .06), (.055, h), (.0, h + .02)], 8, '#23232c'); [g.lathe((x, LOW + k, z), [(.059, 0), (.059, .1)], 8, '#f4b62c') for k in (.16, .4)]
def rail(a, b, col='#2f3038'):   # 가운데 막대 줄(길을 못 건너게 완전히 막음)
    L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / 1.05)); P = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]; [post(*p) for p in P]; [g.tube((p[0], y + LOW, p[1]), (q[0], y + LOW, q[1]), .017, .017, 5, '#f0c24a', cap=False) for p, q in zip(P, P[1:]) for y in (.28, .5)]; solid('line', a, b, .07)
def signal(x, z, u, look):   # u = 팔 방향(길 쪽), look = 불빛이 보는 쪽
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
# 신호등: 두 사거리 모퉁이
nU = lambda u, s: (-u[1] * s, u[0] * s)
for J, u, t, s in ((A, U1, -2.9, 1), (A, U2, 2.9, -1), (H, U1, 2.9, 1), (H, dirv(H, wp(1074, 1047)), 2.9, -1), (H, (.03, -1), 2.9, 1)):
    p = PP(J, u, t, s * (HW + .32)); (free(p, .15)) and signal(p[0], p[1], nU(u, -s), (u[0] * (1 if t > 0 else -1), u[1] * (1 if t > 0 else -1)))
# 횡단보도 어귀 말뚝: 사이로 지나갈 수 있게 1.05 간격
for p, u, hw, r, c in XS:
    if hw < 1.5: continue
    n = (-u[1], u[0])
    for s in (-1, 1):
        for b in (-1.58, -.53, .53, 1.58): q = (p[0] + n[0] * s * (hw + .2) + u[0] * b, p[1] + n[1] * s * (hw + .2) + u[1] * b); HERO(*q) and free(q, .3) and not small.buffer(.2).contains(Point(q)) and clear(q, .5) and bollard(*q)
# 가운데 막대: 횡단보도 사이는 못 건넘(진짜 거리처럼)
def center(l, a, b):
    s = LineString([l.interpolate(t) for t in np.linspace(a, b, 24)]).simplify(.02); s = s.difference(zc.buffer(.1)).difference(small.buffer(.3))
    for q in getattr(s, 'geoms', [s]):
        c = list(q.coords); [rail(p, r) for p, r in zip(c, c[1:]) if math.hypot(p[0] - r[0], p[1] - r[1]) > .5]
hl = LineString([H, A]); center(hl, 3.9, hl.length - 3.6); w2 = LineString([H, wp(1266, 953), wp(1088, 1040)]); center(w2, 4.4, 12.5)
# 가로등·가로수: 큰길 양쪽 보도 바깥줄
def row(l, step, off, f, start=1.5, alt=True, rng=None):
    k = 0; t = start
    while t < l.length - .5:
        p, q = l.interpolate(t), l.interpolate(min(l.length, t + .3)); u = dirv((p.x, p.y), (q.x, q.y))
        for s in ((1 if k % 2 else -1,) if alt else (1, -1)): e = (p.x - u[1] * off * s, p.y + u[0] * off * s); f(e, (u[1] * s, -u[0] * s), k, s)
        t += step; k += 1
okp = lambda e, r: AREA.buffer(-1).contains(Point(e)) and side.buffer(.05).contains(Point(e)) and free(e, .28) and clear(e, r) and not zc.contains(Point(e)) and not small.buffer(.35).contains(Point(e))
AC = wp(1363, 1019); seenl = [ln(r) for r in BIGR if ln(r).intersection(AREA).length > 1]
for l in seenl: row(l, 6.2, HW + .28, lambda e, u, k, s: okp(e, 3.2) and not (math.hypot(e[0] - AC[0] - 3, e[1] - AC[1] - .5) < 8.2) and LineString([A, PP(A, U2, 9.5, 2)]).distance(Point(e)) > 2.4 and lamp(*e, u))
def tr(e, u, k, s):
    if not okp(e, 1.5) or not HERO(*e): return
    if math.hypot(e[0] - AC[0] - 2, e[1] - AC[1] + 1) < 4.6 or LineString([A, PP(A, U2, 9.5, 2)]).distance(Point(e)) < 2.4: return   # 학원 간판을 안 가리게
    g.tree(e[0], e[1], .98, 'fall' if (k + (s > 0)) % 3 else 'leaf', k * 3 + (s > 0), (1, 1, 1) if k % 2 else (1.1, 1.05, .95)); g.box((e[0], .0, e[1]), (.7, .012, .7), yaw(u), '#4a4650'); solid('c', *e, .13); USED.append(e)
for l in seenl: row(l, 4.1, HW + .34, tr, 3.1, False)
# 학원 앞: 화단·낮은 울타리·포장마차·배너·호두과자 매대
for o, t0, t1, gap in ((15, .02, .97, .52), (-15, .02, .62, .3)):
    for a, b in ((t0, gap - .055), (gap + .055, t1)): p, q = at7(a, o * 1.02), at7(b, o * 1.02); seg = LineString([p, q]).difference(rd.buffer(.15)).difference(BLD.buffer(.4)); [fence_low(s.coords[0], s.coords[-1]) for s in getattr(seg, 'geoms', [seg]) if s.length > .5]
r = random.Random(3)
for i in range(16):
    for _ in range(40):
        t, o = r.random(), r.uniform(18, 39) if i < 10 else -r.uniform(18, 42); p = at7(t, o)
        if bed.buffer(-.35).contains(Point(p)) and clear(p, 1.15): (g.pine(*p, r.uniform(.95, 1.35), i) if i % 3 else g.bush(*p, .42, .55, i, (1, 1, 1))); solid('c', *p, .12 if i % 3 else .32); USED.append(p); break
def tent(x, z, ry):
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); G1 = '#1f8f62'; [g.tube(f(a, 0, b), f(a, 1.12, b), .02, .02, 5, '#c8ccd4') for a in (-.75, .75) for b in (-.42, .42)]; ap = [f(-.4, 1.52, 0), f(.4, 1.52, 0)]; e = [f(-.86, 1.08, .56), f(.86, 1.08, .56), f(.86, 1.08, -.56), f(-.86, 1.08, -.56)]
    for q in ([e[0], e[1], ap[1], ap[0]], [e[2], e[3], ap[0], ap[1]], [e[1], e[2], ap[1]], [e[3], e[0], ap[0]]): g.face(q, tint=G1); g.face(q[::-1], tint=mul(G1, .8), em=.5)
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        for i in range(6): p, q = [np.array(e[a]) + (np.array(e[b]) - e[a]) * k / 6 for k in (i, i + 1)]; m = (p + q) / 2; dn = np.array((0, -.16, 0)); [g.face(v, tint='#f4f0e4' if i % 2 else G1) for v in ([p + dn * .6, m + dn, q + dn * .6, q, p], [q + dn * .6, m + dn, p + dn * .6, p, q])]
    for a, c0, c1 in ((-.75, -.42, .42), (.75, -.42, .42)): q = [f(a, .1, c0), f(a, .1, c1), f(a, 1.08, c1), f(a, 1.08, c0)]; g.face(q, tint=mul(G1, .9)); g.face(q[::-1], tint=mul(G1, .9))
    q = [f(.75, .1, -.42), f(-.75, .1, -.42), f(-.75, 1.08, -.42), f(.75, 1.08, -.42)]; g.face(q, tint=G1); g.face(q[::-1], tint=mul(G1, .8), em=.35); g.box(f(0, 0, .12), (1.3, .52, .5), ry, '#c9ced6', cells={'f': ('m_pl8', .9)}); g.box(f(0, .52, .12), (1.36, .03, .56), ry, '#e8ecf0'); g.box(f(-.36, .55, .1), (.5, .07, .4), ry, '#7a4a2a'); [g.tube(f(-.56 + i * .1, .6, .02 + (i % 2) * .16), f(-.56 + i * .1, .78, .02 + (i % 2) * .16), .012, .012, 4, '#e8c890') for i in range(5)]; g.box(f(.34, .55, .1), (.5, .07, .4), ry, '#3a3a44'); [g.ball(f(.16 + i * .12, .64, .0 + j * .18), (.055, .03, .08), '#d8933c', 0, 7, 5) for i in range(4) for j in range(2)]; g.ball(f(0, .98, 0), .07, '#ffe6a8', 2.2, 8, 6); g.light.append((f(0, .93, 0), (.5, .4), None, (1, .74, .4), 7)); sbx(x, z, 1.6, .95, ry); USED.append((x, z))
ta = wp(1421, 1047); tent(ta[0] + .1, ta[1] - .1, -yaw(U2) * 0 + math.atan2(-U2[1], U2[0]) + math.pi)
def kiosk(x, z, ry):
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); g.box(f(0, 0, 0), (1.5, .52, 1.0), ry, '#8a5230', tints={'f': '#7a4428'}); [g.box(f(a, .34, 0), (1.52, .035, 1.02), ry, '#c08a58', skip='') for a in (0,)]; g.box(f(0, .52, -.42), (1.5, .72, .12), ry, '#f8ecd0', em=.7); [g.box(f(a, .52, 0), (.08, .72, 1.0), ry, '#f3dcae', skip='', cells={('l' if a < 0 else 'r'): ('m_post0', .8)}) for a in (-.71, .71)]; g.box(f(0, .52, .1), (1.44, .05, .82), ry, '#d8c4a0'); [g.ball(f(-.5 + i * .17, .6, .1 + j * .15), .055, '#c8843c', 0, 7, 5) for i in range(7) for j in range(2)]; g.box(f(0, 1.24, .02), (1.66, .1, 1.25), ry, '#7a4428', skip=''); g.box(f(0, 1.34, .5), (1.5, .42, .08), ry, '#6a3a24', skip='', cells={'f': ('m_pl7', 1.0)}); [g.face([f(-.8 + i * .2, 1.06, .95), f(-.6 + i * .2, 1.06, .95), f(-.6 + i * .2, 1.26, .62), f(-.8 + i * .2, 1.26, .62)], tint='#f6ead0' if i % 2 else '#b8532c') for i in range(8)]; [g.face([f(-.6 + i * .2, 1.06, .95), f(-.8 + i * .2, 1.06, .95), f(-.8 + i * .2, 1.26, .62), f(-.6 + i * .2, 1.26, .62)], tint='#8a4a2c', em=.4) for i in range(8)]; g.light.append((f(0, 1.18, .2), (1.2, .6), None, (1, .8, .5), 8)); sbx(x, z, 1.56, 1.05, ry); USED.append((x, z))
kp = PP(A, U1, -4.4, -HW - 1.0); kiosk(kp[0], kp[1], math.atan2(-U1[1], U1[0]))
def xbanner(x, z, ry): K, S = math.cos(ry), math.sin(ry); g.box((x, .06, z), (.84, 1.72, .03), ry, '#ffffff', skip='b', cells={'f': ('m_ban', 1.0), 'k': ('m_ban', .7)}); g.box((x, 0, z), (.8, .07, .42), ry, '#2a2c3a'); g.light.append(((x + S * .15, .9, z + K * .15), (.8, 1.6), (S, K), (.85, .93, 1), .8)); solid('c', x, z, .3); USED.append((x, z))
xb = (lambda c: (c[0] + (wp(1392, 1022)[0] - c[0]) * 1.3, c[1] + (wp(1392, 1022)[1] - c[1]) * 1.3))(AC); xbanner(44.22, 13.72, .98)
# 정류장: 공개 지도 자리(병원 앞·12단지 앞)
for p, l in (((1249, 955), LINES), ((1474, 1067), LINES)):
    q = wp(*p); L = min((m for m, _ in LINES), key=lambda m: m.distance(Point(q))); s = L.project(Point(q)); c = L.interpolate(s); e = L.interpolate(min(L.length, s + .3)); u = dirv((c.x, c.y), (e.x, e.y)); sd2 = 1 if (q[0] - c.x) * -u[1] + (q[1] - c.y) * u[0] > 0 else -1; o = HW + .95; P0 = (c.x - u[1] * o * sd2, c.y + u[0] * o * sd2)
    for k in (2.4, -2.4, 3.6, -3.6, 0):
        P1 = (P0[0] + u[0] * k, P0[1] + u[1] * k)
        if BLD.distance(Point(P1)) > .75 and clear(P1, 1.4) and zc.distance(Point(P1)) > 1.6: stop(*P1, math.atan2(-u[1], u[0]) + (math.pi if sd2 > 0 else 0)); break
# 이름판·보호구역 판
nameplate(*PP(A, U1, -4.9, -HW - .3), U1, 'm_pl0', 1.6) if clear(PP(A, U1, -4.9, -HW - .3), .8) else None; q = PP(H, (.03, -1), 4.6, -HW - .3); clear(q, .7) and nameplate(*q, (0, -1), 'm_pl1', 2.0); q = PP(H, U1, 7.4, HW + .3); clear(q, .6) and nameplate(*q, (-U1[0], -U1[1]), 'm_pl3', 1.6, 2.9)
# 전봇대와 전깃줄
UT = [utility(*p) for p in (PP(A, dirv(A, wp(1371, 1058)), 7.9, 1.35), PP(A, dirv(A, wp(1371, 1058)), 14.2, 1.4), wp(1330, 1040), wp(1309, 978), wp(1228, 936))]; [wires(a, b) for a, b in ((UT[0], UT[1]), (UT[1], UT[2]), (UT[2], UT[3]))]; wires(UT[0], (AC[0] + 1.2, 4.4, AC[1] + 1.6), 2, .2)
# 서 있는 차와 오토바이: 옆길 가장자리
S1 = dirv(A, wp(1371, 1058)); CARS = [(*PP(A, S1, 6.4, -.72), yaw(S1), '#eef0f4', 0), (*PP(A, S1, 9.0, -.72), yaw(S1), '#3a4456', 1), (*wp(1262, 1031.5), 0, '#c8ccd4', 0), (*wp(1346, 876.5), -.03, '#f2f3f6', 1), (*wp(1364, 877.5), -.03, '#b23a48', 0), (*wp(1385, 878.5), 3.11, '#2f3440', 0), (*wp(1440, 925), 1.5, '#dfe2e8', 0), (*PP(H, U1, 11.6, 1.16), yaw(U1), '#f4f5f8', 1)]
for i in range(15): j = i % 8; k = i // 8; u = -35.3 + j * 9.4; v = -11.5 if k else 10; CARS.append((*wp(1166 + u * .898 + v * .44, 863 - u * .44 + v * .898), -1.115 if k else 2.027, ['#f4f4f6', '#2f3038', '#c9ccd2', '#f4f4f6', '#d8405a', '#3a3f55', '#f4f4f6'][(i * 3) % 7], i % 3 == 1))
for x, z, ry, c, k in CARS: y = LOW if big.contains(Point(x, z)) else 0; g.car(x, z, ry, c, y, int(k)); sbx(x, z, 2.0, .92, ry)
for p, ry, c in ((PP(A, S1, 4.3, 1.62), .6, '#d8342c'), (PP(A, S1, 4.8, 1.72), .75, '#2f6fc0'), (PP(H, U1, 13.4, HW + .5), 1.2, '#e8b43a')): (BLD.distance(Point(p)) > .3) and (g.scooter(*p, ry, c), sbx(*p, .8, .3, ry))
[bin_bags(*p, 5, i) for i, p in enumerate((PP(A, S1, 6.0, 1.5), wp(1312, 981), wp(1232, 938))) if BLD.distance(Point(p)) > .3]
# 단지 담장: 13단지(북쪽), 12단지(남쪽), 14단지(동쪽). 어귀는 비움
gates = unary_union([Point(wp(x, y)).buffer(1.7) for k, x, y in PT if k == 'lift_gate'] + [small.buffer(.25), rd.buffer(.1)])
def border(pts, off=0): return LineString([wp(*p) for p in pts]).difference(gates).difference(BLD.buffer(.35))
netfence(border([(1318, 742), (1312, 866)])); netfence(border([(1312, 884), (1436, 890)])); netfence(border([(1381, 1071), (1340, 1126)])); netfence(border([(1451, 905), (1449, 958), (1428, 990)])); netfence(border([(1300, 1040), (1240, 1037)]))
def gate(x, z, ry): K, S = math.cos(ry), math.sin(ry); g.box((x, 0, z), (.26, .72, .26), ry, '#e8b43a'); g.box((x, .72, z), (.3, .06, .3), ry, '#3a3c48'); a = (x + .1 * K, .6, z - .1 * S); L = 1.35; [g.tube((a[0] + K * L * i / 6, .6 + 0 * i, a[2] - S * L * i / 6), (a[0] + K * L * (i + 1) / 6, .6, a[2] - S * L * (i + 1) / 6), .03, .03, 6, '#e23c34' if i % 2 else '#f6f6f6') for i in range(6)]; solid('c', x, z, .16)
gate(*wp(1430, 872.5), -1.5); gate(*wp(1327, 1025), -1.45); gate(*wp(1444, 951.5), 1.3)
# 아파트 화단·빈 땅: 나무와 덤불
r = random.Random(9)
for zone, n, kd in ((beds.intersection(sbox(18, -14, 62, 34)), 60, 'b'), (green.intersection(sbox(-40, -40, 60, 30)), 34, 't'), (inapt.intersection(sbox(18, -14, 62, 34)).buffer(-.8), 9, 't')):
    if zone.is_empty: continue
    x0, z0, x1, z1 = zone.bounds; k = 0
    for _ in range(4000):
        if k >= n: break
        p = (r.uniform(x0, x1), r.uniform(z0, z1))
        if not zone.contains(Point(p)) or BLD.distance(Point(p)) < (.5 if kd == 'b' else 1.0) or not clear(p, .8 if kd == 'b' else 1.6) or rd.distance(Point(p)) < .3: continue
        g.far = not HERO(*p); k += 1; USED.append(p)
        if kd == 'b' and k % 4: g.bush(*p, r.uniform(.26, .4), r.uniform(.35, .55), k, (1, 1, 1)); solid('c', *p, .24)
        elif kd == 'b' or k % 3: g.tree(*p, r.uniform(.75, 1.05), r.choice(['leaf', 'leaf', 'fall']), k, (1, 1, 1)); solid('c', *p, .13)
        else: g.pine(*p, r.uniform(1, 1.4), k); solid('c', *p, .13)
g.far = False
# 캡처에서 본 큰 덩어리(교회 종탑·첨탑, 병원 승강기탑, 요양병원 계단탑, 복지관 빨간 철골, 매점·우체국 지붕, 볼링핀, 3번 출구)
top = lambda x, y: next((b['h'] for b in D['B'] if math.hypot(b['at'][0] - x, b['at'][1] - y) < 6), 3)
def tower(x, y, rad, h, c, cap=None, win=0): p = wp(x, y); g.lathe((p[0], 0, p[1]), [(rad, 0)] + [(rad, h * k / 6) for k in range(1, 6)] + [(rad, h)], 22, c); cap and g.lathe((p[0], h - .5, p[1]), [(rad, 0), (rad * 1.25, .05), (rad * 1.25, .3), (rad * .9, .34), (0, .4)], 22, cap); solid('c', *p, rad)
def tb(b, x, y, w, d, h, c, ry=.45, cl=None): p = wp(x, y); g.box((p[0], top(*b) - .3, p[1]), (w, h + .3, d), ry, c, skip='', cells=cl)
tb((1245, 908), 1258, 911, 1.6, 1.5, 1.7, '#d6d2ca'); tb((1245, 908), 1240, 924, 3, 1.2, .8, '#cfe0e8'); tb((973, 978), 976, 978, 3.6, 1.8, 1.4, '#c3cad4'); tb((967, 946), 968, 946, 3.2, 1.8, 1.4, '#c3cad4'); tb((1053, 913), 1052, 913, 2.4, 2, 1.1, '#cfcac0'); tower(1206, 951, .85, 7.7, '#dcd6c8', '#c9c2b2'); tower(1386, 962, .5, 8.7, '#f3f4ef', '#e6e8e2')
p = wp(1412, 963); h = top(1402, 965); g.lathe((p[0], h, p[1]), [(.5, 0), (.44, .3), (.0, 2.6)], 8, '#ec7a34'); [g.box((p[0], h + y, p[1]), s, 0, '#fff4d8', 1.3, skip='') for s, y in (((.07, .8, .07), 2.5), ((.42, .07, .07), 2.95))]
p = wp(1351, 937); GHT = 1.65 + 1.12 * 2 + .3; [g.box((p[0] + a, 0, p[1]), (.2, GHT, .2), 0, '#d8283a', skip='') or solid('c', p[0] + a, p[1], .12) for a in (-1.7, 0, 1.7)]; [g.box((p[0], y, p[1]), (3.6, .2, .2), 0, '#d8283a', skip='') for y in (1.5, 2.65, GHT - .1)]; [g.tube((p[0] + s * .05, 2.75, p[1]), (p[0] + s * 1.65, 1.6, p[1]), .08, .08, 6, '#d8283a') for s in (-1, 1)]
for at, hh2, w, c in (((1186, 1025), .75, 1.5, '#4a4652'), ((946, 1071), .95, 2.1, '#5f4a52')): p = wp(*at); y = top(*at); k = .45; q = [(p[0] + a * w * 1.25 * math.cos(k) + b * w * math.sin(k), y, p[1] - a * w * 1.25 * math.sin(k) + b * w * math.cos(k)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; [g.face([q[i], q[(i + 1) % 4], (p[0], y + hh2, p[1])], tint=c) for i in range(4)]
p = wp(1185, 790); h = top(1191, 763); g.lathe((p[0], h, p[1]), [(0, 0), (.42, .05), (.62, .7), (.5, 1.4), (.24, 2), (.24, 2.25), (.36, 2.6), (.24, 2.95), (0, 3.05)], 18, '#fff8f2', .25); g.lathe((p[0], h + 2.02, p[1]), [(.25, 0), (.29, .06), (.25, .12)], 18, '#e8405c')
p = wp(971, 709); ry = -2.3; K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (p[0] + a * K + c * S, b, p[1] - a * S + c * K); g.box(f(0, 2.4, 0), (2.7, .14, 4.2), ry, '#eef6e4', skip=''); [g.box(f(a, 0, 0), (.14, .8, 4.1), ry, '#d8cfe8') for a in (-1.25, 1.25)]; [g.glass.append(([f(a, .8, -1.95), f(a, .8, 1.95), f(a, 2.4, 1.95), f(a, 2.4, -1.95)], '#c4e8f4')) for a in (-1.25, 1.25)]; g.box(f(0, 2.54, 2.05), (2.6, .5, .1), ry, '#7fb52a', .8, skip=''); g.text = None; [sbx(*[f(a, 0, 0)[i] for i in (0, 2)], .2, 4.1, ry) for a in (-1.25, 1.25)]; g.light.append((f(0, 2.3, 0), (2, 3), None, (1, .95, .8), 5))

# ── 막히는 칸: 위에서 적은 모양 그대로 + 몸 반지름 .27 ──
sh = []
for s in g.solid: k = s[0]; sh.append(Polygon(s[1]).buffer(0) if k == 'poly' else Point(s[1], s[2]).buffer(s[3]) if k == 'c' else LineString([s[1], s[2]]).buffer(s[3]) if k == 'line' else LineString(s[1]).buffer(s[2]))
SOL = unary_union(sh); X0, Z0 = wp(850, 640); CS = .25; GWN, GHN = round((wp(1480, 0)[0] - X0) / CS), round((wp(0, 1160)[1] - Z0) / CS); from PIL import Image, ImageDraw
def raster(P, k=4):
    im = Image.new('L', (GWN * k, GHN * k)); d = ImageDraw.Draw(im); q = lambda c: [((x - X0) / CS * k, (z - Z0) / CS * k) for x, z in c]
    for p in sorted(getattr(P, 'geoms', [P]), key=lambda v: -v.area):
        if p.geom_type == 'Polygon': d.polygon(q(p.exterior.coords), fill=255); [d.polygon(q(h.coords), fill=0) for h in p.interiors]
    return np.asarray(im.resize((GWN, GHN), Image.BOX)) > 110
walk = raster(unary_union([SOL, BLD]).buffer(.27)); tall = raster(BLD.buffer(.12)); low = raster(big); b64 = lambda a: __import__('base64').b64encode(np.packbits(a.reshape(-1), bitorder='little').tobytes()).decode()
json.dump({'x': X0, 'z': Z0, 's': CS, 'w': GWN, 'h': GHN, 'walk': b64(walk), 'tall': b64(tall), 'low': b64(low), 'drop': -LOW}, open(W + '/grid.json', 'w'))
Pn = np.array([p if len(p) == 4 else np.vstack([p, p[-1:]]) for p in g.P if len(p) < 5], np.float32); keep = [i for i, p in enumerate(g.P) if len(p) < 5]; more = [i for i, p in enumerate(g.P) if len(p) >= 5]
ext = []   # 다섯 모 이상은 네모·세모로 쪼갬
for i in more: p, n, u = g.P[i], g.N[i], g.U[i]; u = np.zeros((len(p), 2)) if len(u) != len(p) else u; [ext.append((np.array([p[0], p[k], p[k + 1], p[k + 1]]), np.array([n[0], n[k], n[k + 1], n[k + 1]]), np.array([u[0], u[k], u[k + 1], u[k + 1]]), i)) for k in range(1, len(p) - 1)]
pad = lambda a: a if len(a) == 4 else np.vstack([a, a[-1:]]); names = sorted(C); ci = {n: i for i, n in enumerate(names)}; ids = keep + [e[3] for e in ext]
np.savez(W + '/geom.npz', P=np.concatenate([Pn, np.array([e[0] for e in ext], np.float32).reshape(-1, 4, 3)]), N=np.concatenate([np.array([pad(g.N[i]) for i in keep], np.float32), np.array([e[1] for e in ext], np.float32).reshape(-1, 4, 3)]), U=np.concatenate([np.array([pad(g.U[i]) for i in keep], np.float32), np.array([e[2] for e in ext], np.float32).reshape(-1, 4, 2)]), tri=np.array([len(g.P[i]) == 3 for i in keep] + [True] * len(ext)), C=np.array([ci[g.C[i]] for i in ids], np.int32), T=np.array([g.T[i] for i in ids], np.float32), E=np.array([g.E[i] for i in ids], np.float32), names=np.array(names), **{f'G_{k}_{n}': np.array(v[j], np.float32 if j < 2 else np.int32) for k, v in GR.items() for j, n in enumerate('vci')})
json.dump({'light': [[list(map(float, p)), list(map(float, s)), list(map(float, n)) if n is not None else None, list(map(float, lin(c))), float(e)] for p, s, n, c, e in g.light], 'lamps': LAMPS, 'glass': [[[list(map(float, v)) for v in q], list(lin(c))] for q, c in g.glass], 'solid': len(g.solid), 'solids': [[k[0], [[round(x, 3), round(z, 3)] for x, z in (v.exterior.coords if v.geom_type == 'Polygon' else [])]] for k, v in zip(g.solid, sh)], 'xs': [[list(p), list(u), hw] for p, u, hw, r, c in XS]}, open(W + '/lights.json', 'w'))
ntri = int((np.array([len(g.P[i]) == 4 for i in keep]).sum() * 2) + np.array([len(g.P[i]) == 3 for i in keep]).sum() + len(ext)); print('면', len(ids), '세모', ntri, '빛', len(g.light), '가로등', len(LAMPS), '막는 것', len(g.solid), '땅', {k: len(v[2]) for k, v in GR.items()}, '걷는 칸', round(1 - walk.mean(), 3))
# 위에서 본 그림(배치 확인)
k = 12; im = Image.new('RGB', (int(46 * k * 2), int(36 * k * 2)), '#445'); d = ImageDraw.Draw(im); OX, OZ = 16, -13; q = lambda c: [((x - OX) * k * 2, (z - OZ) * k * 2) for x, z in c]
def dr(P, col):
    m = Image.new('L', im.size); e = ImageDraw.Draw(m)
    for p in sorted(getattr(P, 'geoms', [P]), key=lambda v: -v.area): p.geom_type == 'Polygon' and (e.polygon(q(p.exterior.coords), fill=255), [e.polygon(q(h.coords), fill=0) for h in p.interiors])
    im.paste(Image.new('RGB', im.size, col), (0, 0), m)
[dr(P, c) for P, c in ((rest, '#8d8a90'), (green, '#5d7a50'), (small, '#6b6976'), (side, '#b8a99c'), (edge, '#a06a58'), (big, '#56545f'), (bed, '#b07a4a'), (beds, '#6d8a58'), (BLD, '#d8d2e0'), (SOL, '#ff5a4a'))]
for n in ('paint', 'g_tact'):
    v = GR[n]; [d.polygon([((v[0][i][0] - OX) * k * 2, (v[0][i][2] - OZ) * k * 2) for i in t], fill=tuple(int(255 * c ** .45) for c in v[1][t[0]])) for t in v[2]]
im.save(W + '/plan.png')
