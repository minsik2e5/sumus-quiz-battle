from shapely.ops import linemerge
from shapely.strtree import STRtree
import glob
# street.py — town.py 가 이어서 부름: 땅(무늬별 면)·길 표시·소품·막히는 칸 → geom.npz + grid.json
# 여기는 「어디나 똑같은 규칙」(큰길·턱·건널목·차선·가로등·가로수·정류장·놀이 구역 끝). 구역마다 다른 것은 areas/<구역>.py 가 @ground·@props·@late 로 얹음
ONEW = {'선부광장로', '삼일로', '동산로', '유턴'}; ln = lambda r: LineString(r['p'])
ow = lambda r: r['c'] == 'tertiary' and (r['n'] in ONEW or not r['n'])   # 한쪽으로만 가는 길(광장 둘레·중앙분리대 양쪽·나들목). 선의 방향 = 차가 가는 방향
def rw(r): return {'선부광장로': 20, '유턴': 11}.get(r['n'], 17 if r['n'] else 15) if ow(r) else {'tertiary': 21, 'secondary': 26, 'residential': 13, 'service': 10, 'living_street': 10}[r['c']]
hwof = lambda r: rw(r) * .075; HW = 21 * .075; isbig = lambda r: r['c'] in ('tertiary', 'secondary'); BIGR = [r for r in D['roads'] if isbig(r) and ln(r).intersects(AREA.buffer(2))]; SMALR = [r for r in D['roads'] if not isbig(r) and ln(r).intersects(AREA.buffer(2))]
flat = lambda r: ln(r).buffer(hwof(r), cap_style=2, join_style=1); joint = lambda R: unary_union([Point(p).buffer(hwof(r) - .02) for r in R for p in (r['p'][0], r['p'][-1]) if any(q is not r and min(math.dist(p, q['p'][0]), math.dist(p, q['p'][-1])) < .05 for q in R)])   # 이어지는 자리의 쐐기 틈 메움
only_poly = lambda q: (lambda L: unary_union(L) if L else Polygon())([a for a in getattr(q, 'geoms', [q]) if a.geom_type in ('Polygon', 'MultiPolygon') and a.area > .001])   # 넓이가 있는 것만(빈 묶음이 섞이면 계산이 멈춤)
onez = unary_union([flat(r) for r in BIGR if ow(r)] + [joint([r for r in BIGR if ow(r)])]).buffer(.9).buffer(-.9); big = unary_union([flat(r) for r in BIGR if not ow(r)] + [onez]); small = unary_union([ln(r).buffer(hwof(r), cap_style=1) for r in SMALR]); rd = unary_union([big, small]); rd = rd.buffer(.9).buffer(-.9).intersection(AREA); rd = rd.difference(BLD.buffer(.35)); big = big.buffer(.08).buffer(-.08).intersection(rd); bigR = big.buffer(.01); small = rd.difference(bigR)
side = big.buffer(1.95).difference(rd).difference(BLD.buffer(.02)).intersection(AREA); edge = big.buffer(.42).difference(rd).difference(BLD.buffer(.02)).intersection(AREA)
isapt = lambda b: b['RL'] and b['RL'].get('apt'); aptz = unary_union([fp.buffer(4.6) for b, fp in zip(D['B'], FP) if isapt(b)]).buffer(1.5).buffer(-1.5); beds = unary_union([fp.buffer(1.15, join_style=2).difference(fp.buffer(.3)) for b, fp in zip(D['B'], FP) if isapt(b)])
green = unary_union([Polygon(q).buffer(0) for q in D['green'] if len(q) > 3]).intersection(AREA).difference(rd).difference(BLD).difference(only_poly(side)); beds, aptz, green, side, edge = [only_poly(q) for q in (beds, aptz, green, side, edge)]
exec(open(HERE + '/props.py').read())
# ── 건널목: 공개 지도 자리. 노란 줄은 노인보호구역(병원 둘레) ──
CR = [wp(x, y) for k, x, y in PT if k == 'crossing' and AREA.contains(Point(wp(x, y)))]; Y = LOW + .012; LINES = [(ln(r), r) for r in BIGR]; zones = []; WHITE, YEL = '#f6f4f8', '#f0b63a'
def cross_at(c):
    q = min(LINES + [(ln(r), r) for r in SMALR if r['c'] == 'residential'], key=lambda l: l[0].distance(Point(c)) - (.3 if isbig(l[1]) else 0)); l, r = q
    if l.distance(Point(c)) > .8: return None
    s = l.project(Point(c)); lo, hi = l.interpolate(max(0, s - .4)), l.interpolate(min(l.length, s + .4)); return (l.interpolate(s).x, l.interpolate(s).y), dirv((lo.x, lo.y), (hi.x, hi.y)), hwof(r), r
XS = []; AX = wp(1409, 1003)
for c in CR + [AX]:
    if c == AX and any(z[4] == c for z in XS): continue
    if c != AX and math.dist(c, AX) < .1: continue
    q = cross_at(c)
    if c == AX: u = dirv(A, wp(1437, 960)); q = ((A[0] + u[0] * 2.3, A[1] + u[1] * 2.3), u, .85, None)
    if not q or any(math.dist(q[0], z[0]) < 1.2 for z in XS): continue
    p, u, hw, r = q
    for J in (A, H):   # 사거리 한가운데에 찍힌 점은 길 어귀 바깥으로 밀어냄
        d = math.dist(p, J); m = 2.9 if hw > 1.1 else 2.5
        if d < m: s = 1 if (p[0] - J[0]) * u[0] + (p[1] - J[1]) * u[1] > 0 else -1; p = (J[0] + u[0] * s * (m if hw > 1.1 else 2.7), J[1] + u[1] * s * (m if hw > 1.1 else 2.7))
    XS.append((p, u, hw, r, c))
JN = [p for p in {tuple(np.round(e, 2)) for r in BIGR for e in (r['p'][0], r['p'][-1])} if sum((1 if min(math.dist(p, r['p'][0]), math.dist(p, r['p'][-1])) < .06 else 2) for r in BIGR if ln(r).distance(Point(p)) < .05 and not ow(r)) > 2]   # 양쪽 길 셋 이상이 만나는 사거리
zone_of = lambda p, u, hw, L: LineString([(p[0] + u[1] * (hw + 1.4), p[1] - u[0] * (hw + 1.4)), (p[0] - u[1] * (hw + 1.4), p[1] + u[0] * (hw + 1.4))]).buffer(L / 2 + .5, cap_style=2)
zc = unary_union([zone_of(p, u, hw, 1.5 if hw > 1.1 else 1.1) for p, u, hw, r, c in XS] + [Point(p).buffer(2.3) for p in [A, H] + JN])
MER = [m.simplify(.05) for m in getattr(linemerge([ln(r) for r in BIGR if not ow(r)]), 'geoms', [linemerge([ln(r) for r in BIGR if not ow(r)])]) if m.intersection(AREA).length >= 1]
ONE = [(ln(r).simplify(.03), hwof(r), r) for r in BIGR if ow(r) and ln(r).intersection(AREA).length > .3]
def PR(a, u, t, o):   # 실제 길 가운데선을 따라: 자리와 방향
    q = Point(PP(a, u, t, 0)); m = min(MER, key=lambda v: v.distance(q)); s = m.project(q); p, e = m.interpolate(s), m.interpolate(min(m.length, s + .3)); v = dirv((p.x, p.y), (e.x, e.y)); v = v if v[0] * u[0] + v[1] * u[1] > 0 else (-v[0], -v[1]); return PP((p.x, p.y), v, 0, o), v
STEEL, DK = '#6c6a8c', '#4c4870'; USED = []; LAMPS = []; NOROW = []   # NOROW: 저절로 서는 가로등·가로수를 막을 땅
_rd, _sd, _zc, _sm, _ar = [prep(q) for q in (rd, side.buffer(.05), zc, small.buffer(.35), AREA.buffer(-1))]; _bt = STRtree([p for p in getattr(BLD, 'geoms', [BLD])]); far_b = lambda p, r: len(_bt.query(Point(p), 'dwithin', r)) == 0   # 건물에서 r 넘게 떨어졌나
free = lambda p, r=.3: not _rd.contains(Point(p)) and far_b(p, r); clear = lambda p, r: all(math.hypot(p[0] - q[0], p[1] - q[1]) > r for q in USED); inside = lambda p, m=0: AREA.buffer(-m).contains(Point(p))
okp = lambda e, r: _ar.contains(Point(e)) and _sd.contains(Point(e)) and free(e, .28) and clear(e, r) and not _zc.contains(Point(e)) and not _sm.contains(Point(e)) and not any(q.contains(Point(e)) for q in NOROW)

# ── 구역 파일: 땅(ground) → 소품(props, 저절로 서는 것보다 먼저) → 나중(late) ──
NS = []; OWN = []; HOOK = {'ground': [], 'props': [], 'late': []}; PUTS = []
def ground(f): HOOK['ground'].append(f); return f
def props(f): HOOK['props'].append(f); return f
def late(f): HOOK['late'].append(f); return f
def PUT(kind, poly, tint=(1, 1, 1), y=0, over=False): PUTS.append((kind, poly, tint, y, over))   # 땅 한 조각을 이 무늬로. over=True 면 보도까지 덮음. 큰길은 못 덮음
for f in sorted(glob.glob(HERE + '/areas/*.py')):
    n = os.path.basename(f)[:-3]
    if n.endswith('_cells') or n not in ZONE or not ZONE[n].buffer(3).intersects(AREA): continue
    NS.append(dict(globals())); _own = set(NS[-1]); exec(compile(open(f).read(), f, 'exec'), NS[-1]); OWN.append({k for k in NS[-1] if k not in _own})
def run(k):   # 구역 파일 안에서도 지금까지 정해진 이름(rest·inapt·green…)이 다 보이게
    for q, own in zip(NS, OWN): q.update({a: b for a, b in globals().items() if a not in own and a[:1] != '_'})
    [f() for f in HOOK[k]]
run('ground')
# ── 땅 ──
taken = Polygon(); done = []
for kind, poly, tint, y, over in reversed(PUTS):   # 나중에 적은 것이 위
    p = only_poly(poly.intersection(AREA))
    if p.is_empty: continue
    p = p.difference(rd if not over else big).difference(BLD.buffer(-.02)).difference(taken); p = p if over else p.difference(side); done.append((kind, p, tint, y)); taken = only_poly(unary_union([taken, p]))
side = side.difference(taken); edge = edge.difference(taken); small = small.difference(taken); green = green.difference(taken); beds = only_poly(beds.intersection(AREA)).difference(rd).difference(side).difference(BLD.buffer(.2)).difference(taken).buffer(-.12).buffer(.12)
rest = AREA.difference(unary_union([rd, side, green, beds, taken])).difference(BLD.buffer(-.3)); inapt = rest.intersection(aptz); shopz = rest.difference(aptz)
for q in done: lay(q[0], q[1], q[3], q[2])
redz = LineString([wp(1276, 948), wp(1210, 980)]).buffer(1.75, cap_style=2).intersection(big)   # 병원 앞 붉은 노인보호구역 길
lay('g_asph', big.difference(redz), LOW, (.80, .79, .84)); lay('g_asph', redz, LOW, (.78, .36, .36)); lay('g_asph', small, 0, (.94, .93, .97)); lay('g_pave', side.difference(edge), 0, (1.0, .97, .95)); lay('g_brick', edge, 0, (1.15, 1.05, 1.02)); lay('g_conc', inapt, 0, (.92, .92, .95)); lay('g_pave', shopz, 0, (.92, .93, .97)); lay('g_grass', unary_union([green, beds]), 0)
big = only_poly(big); bl = big.boundary.difference(small.buffer(.04)); strips(bl.intersection(AREA), LOW - .01, .018, .085, '#b9b4b2'); strips(big.boundary.intersection(small.buffer(.06)).intersection(AREA), LOW - .01, .002, .05, '#5c5a66')   # 턱: 작은 길 어귀는 뺌
# ── 건널목 그리기 ──
for p, u, hw, r, c in XS:
    B2 = hw > 1.1; n = (-u[1], u[0]); yl = math.dist(p, H) < 6 or math.dist(p, A) < 4.5 and B2; k = int(hw * 2 / .37); y = Y if B2 else .012; ln2 = 1.5 if B2 else 1.1
    for i in range(k):
        o = (i - (k - 1) / 2) * .37; quadp('paint', [(p[0] + n[0] * (o + a) + u[0] * b, y, p[1] + n[1] * (o + a) + u[1] * b) for a, b in ((-.1, -ln2 / 2), (.1, -ln2 / 2), (.1, ln2 / 2), (-.1, ln2 / 2))], YEL if yl and i % 2 else WHITE)
    for s in (-1, 1):   # 노란 점자블록 + 정지선
        e = hw + .34; q = [(p[0] + n[0] * s * (e + a) + u[0] * b, .008, p[1] + n[1] * s * (e + a) + u[1] * b) for a, b in ((-.2, -.7), (.2, -.7), (.2, .7), (-.2, .7))]
        if side.buffer(.2).contains(Point(p[0] + n[0] * s * e, p[1] + n[1] * s * e)): quadp('g_tact', q, (1, 1, 1))
        if B2 and not (r and ow(r)): b = ln2 / 2 + .38; quadp('paint', [(p[0] + n[0] * s * a + u[0] * s * b2, y, p[1] + n[1] * s * a + u[1] * s * b2) for a, b2 in ((.1, b), (hw - .12, b), (hw - .12, b + .13), (.1, b + .13))], WHITE)
    if B2 and r and ow(r): b = -ln2 / 2 - .38; quadp('paint', [(p[0] + n[0] * a + u[0] * b2, y, p[1] + n[1] * a + u[1] * b2) for a, b2 in ((-hw + .12, b), (hw - .12, b), (hw - .12, b - .13), (-hw + .12, b - .13))], WHITE)
# ── 차선 ──
def road_line(l, o, w, col, dash=None, y=Y, clip=None):
    l = l.parallel_offset(abs(o), 'left' if o > 0 else 'right') if o else l; l = l.intersection(AREA.buffer(-.5)).difference(zc if clip is None else clip)
    for s in getattr(l, 'geoms', [l]):
        if s.geom_type != 'LineString' or s.length < .3: continue
        segs = [(0, s.length)] if not dash else [(t, min(s.length, t + dash[0])) for t in np.arange(0, s.length, dash[0] + dash[1])]
        for a, b in segs: lay('paint', LineString([s.interpolate(a), *[Point(c) for c in s.coords if a < s.project(Point(c)) < b], s.interpolate(b)]).buffer(w / 2, cap_style=2), y, col)
bands = [(m, HW, None) for m in MER] + ONE
for m, hw, r in bands:
    ring = r is not None and r['n'] == '선부광장로'; oth = unary_union([q.buffer(h - .06, cap_style=2) for q, h, r2 in bands if q is not m and not (ring and (r2 is None or r2['n'] != '선부광장로')) and q.distance(m) < 4]); full = unary_union([zc] + [q.buffer(h - .06, cap_style=2) for q, h, r2 in bands if q is not m and q.distance(m) < 4]); cut = unary_union([zc, oth])
    if r is None: [road_line(m, o, .055, YEL, None, Y, cut) for o in (-.07, .07)]; [road_line(m, o, .06, WHITE, (.75, .7), Y, cut) for o in (-.82, .82)]; [road_line(m, o, .05, YEL if o > 0 else WHITE, None, Y, cut) for o in (-HW + .16, HW - .16)]
    else: [road_line(m, o, .06, WHITE, (.75, .7), Y, cut) for o in ((-hw / 3, hw / 3) if hw > 1.2 else (0,))]; road_line(m, hw - .16, .05, WHITE, None, Y, full); road_line(m, -hw + .16, .05, YEL, None, Y, full)
for r in SMALR:
    if ln(r).intersection(AREA).length > 3 and r['c'] == 'residential': road_line(ln(r), 0, .05, YEL, None, .012, unary_union([zc, big.buffer(.2)]))
for p, u, hw, r, c in XS:   # 정지선 앞 직진 화살표(학원·병원 사거리는 areas/core.py 가 따로 그림)
    if hw < 1.1 or r is None or ZONE['core'].buffer(2).contains(Point(p)): continue
    for s, L in (((-1, (-hw * 2 / 3, 0, hw * 2 / 3) if hw > 1.2 else (-hw / 2, hw / 2)),) if ow(r) else ((-1, (.45, 1.12)), (1, (-.45, -1.12)))):
        for o in L: q = PP(p, u, s * 2.5, o); big.buffer(-.3).contains(Point(q)) and not zc.contains(Point(PP(p, u, s * 2.9, o))) and arrow(q, (u[0] * -s, u[1] * -s))

# ── 소품: 구역 것부터 ──
run('props')
for p, u, hw, r, c in XS:   # 신호등: 건널목마다 하나, 오는 차를 봄
    if hw < 1.1 or r is None or not HERO(*p): continue
    for s in (1, -1) if not ow(r) else (-1,):
        q = PP(p, u, -s * .95 if not ow(r) else 1.1, s * (hw + .32) if not ow(r) else hw + .32)
        if free(q, .15) and inside(q, 1) and clear(q, 1.2) and not any(z.contains(Point(q)) for z in NOROW): signal(q[0], q[1], nU(u, -s) if not ow(r) else nU(u, -1), (-u[0] * (s if not ow(r) else 1), -u[1] * (s if not ow(r) else 1))); break
for p, u, hw, r, c in XS:   # 건널목 어귀 말뚝: 사이로 지나갈 수 있게 1.05 간격
    if hw < 1.1: continue
    n = (-u[1], u[0])
    for s in (-1, 1):
        for b in (-1.58, -.53, .53, 1.58): q = (p[0] + n[0] * s * (hw + .2) + u[0] * b, p[1] + n[1] * s * (hw + .2) + u[1] * b); HERO(*q) and free(q, .3) and _sd.contains(Point(q)) and not _sm.contains(Point(q)) and clear(q, .5) and bollard(*q)
seenl = [(ln(r), hwof(r)) for r in BIGR if ln(r).intersection(AREA).length > 1]
for l, hw in seenl: row(l, 6.2, hw + .28, lambda e, u, k, s: okp(e, 3.2) and lamp(*e, u))
def tr(e, u, k, s):
    if not okp(e, 1.5) or not HERO(*e): return
    g.tree(e[0], e[1], .98, ('gold', 'fall', 'leaf', 'gold', 'fall')[(k * 2 + (s > 0)) % 5], k * 3 + (s > 0)); g.box((e[0], .0, e[1]), (.7, .012, .7), yaw(u), '#4a4650'); solid('c', *e, .13); USED.append(e)
for p in [wp(x, y) for k, x, y in PT if k == 'bus_stop']:   # 정류장: 공개 지도 자리
    if not HERO(*p) or not inside(p, 3): continue
    L, r = min(LINES, key=lambda m: m[0].distance(Point(p))); s = L.project(Point(p)); c = L.interpolate(s); e = L.interpolate(min(L.length, s + .3)); u = dirv((c.x, c.y), (e.x, e.y)) if s < L.length - .1 else dirv((L.interpolate(s - .3).x, L.interpolate(s - .3).y), (c.x, c.y)); sd2 = 1 if (p[0] - c.x) * -u[1] + (p[1] - c.y) * u[0] > 0 else -1; o = hwof(r) + .95; P0 = (c.x - u[1] * o * sd2, c.y + u[0] * o * sd2)
    for k in (2.4, -2.4, 3.6, -3.6, 0, 5.5, -5.5):
        P1 = (P0[0] + u[0] * k, P0[1] + u[1] * k)
        if BLD.distance(Point(P1)) > .75 and clear(P1, 1.4) and zc.distance(Point(P1)) > 1.6 and big.distance(Point(P1)) > .6: stop(*P1, math.atan2(-u[1], u[0]) + (math.pi if sd2 > 0 else 0)); break
for l, hw in seenl: row(l, 4.1, hw + .34, tr, 3.1, False)
# 놀이 구역 끝: 길이면 공사 가림막, 땅이면 초록 울타리(진짜로 막힌 것이 보이게)
def barrier(a, b):
    L = math.dist(a, b); u = dirv(a, b); ry = math.atan2(-u[1], u[0]); n = max(1, round(L / 1.5)); y = LOW if big.contains(Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) else 0
    for i in range(n):
        c = (a[0] + u[0] * L * (i + .5) / n, a[1] + u[1] * L * (i + .5) / n); w = L / n - .06; g.box((c[0], y, c[1]), (w, .2, .34), ry, '#e8762c'); g.box((c[0], y + .2, c[1]), (w - .1, .62, .1), ry, '#f4f2ee', skip='b')
        [g.box((c[0], y + .3 + k * .26, c[1]), (w - .1, .13, .112), ry, '#e84a34', skip='bt') for k in (0, 1)]; i % 2 == 0 and g.ball((c[0], y + .9, c[1]), .06, '#ffb43c', 1.6, 7, 5)
    solid('line', a, b, .17)
for s in getattr(PLAY.boundary.intersection(AREA), 'geoms', [PLAY.boundary.intersection(AREA)]):
    s = s.difference(BLD.buffer(.2)); road = s.intersection(rd.buffer(.12)); land = s.difference(rd.buffer(.12))
    for q in getattr(road, 'geoms', [road]):
        if q.geom_type == 'LineString' and q.length > .4: c = list(q.simplify(.05).coords); [barrier(a, b) for a, b in zip(c, c[1:]) if math.dist(a, b) > .3]
    for q in getattr(land, 'geoms', [land]): q.geom_type == 'LineString' and q.length > .8 and netfence(q.simplify(.05))
# 풀밭·숲: 놀이 구역 가까이만 촘촘히
r = random.Random(9); gz = green.intersection(PLAY.buffer(16)); _gz = prep(gz); _rn = prep(rd.buffer(.5))
if not gz.is_empty:
    x0, z0, x1, z1 = gz.bounds; k = 0; n = int(gz.area / 9)
    for _ in range(n * 14):
        if k >= n: break
        p = (r.uniform(x0, x1), r.uniform(z0, z1))
        if not _gz.contains(Point(p)) or not far_b(p, 1) or not clear(p, 1.7) or _rn.contains(Point(p)): continue
        g.far = not HERO(*p); k += 1; USED.append(p); (g.tree(*p, r.uniform(.85, 1.2), r.choice(['leaf', 'leaf', 'fall']), k) if k % 3 else g.pine(*p, r.uniform(1.1, 1.6), k)); solid('c', *p, .13)
g.far = False; run('late')

# ── 막히는 칸: 위에서 적은 모양 그대로 + 몸 반지름 .27 ──
sh = []
for s in g.solid: k = s[0]; sh.append(Polygon(s[1]).buffer(0) if k == 'poly' else Point(s[1], s[2]).buffer(s[3]) if k == 'c' else LineString([s[1], s[2]]).buffer(s[3]) if k == 'line' else LineString(s[1]).buffer(s[2]))
SOL = unary_union(sh); PB = PLAY.intersection(AREA).bounds; CS = .25; X0, Z0 = [math.floor(v / CS) * CS for v in PB[:2]]; GWN, GHN = [2 * math.ceil((PB[k + 2] - (X0, Z0)[k]) / CS / 2) for k in (0, 1)]; from PIL import Image, ImageDraw
def raster(P, k=4):
    im = Image.new('L', (GWN * k, GHN * k)); d = ImageDraw.Draw(im); q = lambda c: [((x - X0) / CS * k, (z - Z0) / CS * k) for x, z in c]
    for p in sorted(getattr(P, 'geoms', [P]), key=lambda v: -v.area):
        if p.geom_type == 'Polygon': d.polygon(q(p.exterior.coords), fill=255); [d.polygon(q(h.coords), fill=0) for h in p.interiors]
    return np.asarray(im.resize((GWN, GHN), Image.BOX)) > 110
walk = raster(unary_union([SOL, BLD]).buffer(.27)) | ~raster(PLAY.intersection(AREA)); tall = raster(BLD.buffer(.12)); low = raster(big); b64 = lambda a: __import__('base64').b64encode(np.packbits(a.reshape(-1), bitorder='little').tobytes()).decode()
json.dump({'x': X0, 'z': Z0, 's': CS, 'w': GWN, 'h': GHN, 'walk': b64(walk), 'tall': b64(tall), 'low': b64(low), 'drop': -LOW}, open(W + '/grid.json', 'w'))
if ONLY:   # 한 구역만 굽기: 바깥 것은 버림
    _in = [i for i, p in enumerate(g.P) if AREA.contains(Point(p[:, 0].mean(), p[:, 2].mean()))]; g.P, g.N, g.U, g.C, g.T, g.E = [[v[i] for i in _in] for v in (g.P, g.N, g.U, g.C, g.T, g.E)]; g.light = [q for q in g.light if AREA.contains(Point(q[0][0], q[0][2]))]; LAMPS = [q for q in LAMPS if AREA.contains(Point(q[0], q[2]))]; g.glass = [q for q in g.glass if AREA.contains(Point(q[0][0][0], q[0][0][2]))]
Pn = np.array([p if len(p) == 4 else np.vstack([p, p[-1:]]) for p in g.P if len(p) < 5], np.float32); keep = [i for i, p in enumerate(g.P) if len(p) < 5]; more = [i for i, p in enumerate(g.P) if len(p) >= 5]
ext = []   # 다섯 모 이상은 네모·세모로 쪼갬
for i in more: p, n, u = g.P[i], g.N[i], g.U[i]; u = np.zeros((len(p), 2)) if len(u) != len(p) else u; [ext.append((np.array([p[0], p[k], p[k + 1], p[k + 1]]), np.array([n[0], n[k], n[k + 1], n[k + 1]]), np.array([u[0], u[k], u[k + 1], u[k + 1]]), i)) for k in range(1, len(p) - 1)]
pad = lambda a: a if len(a) == 4 else np.vstack([a, a[-1:]]); names = sorted(C); ci = {n: i for i, n in enumerate(names)}; ids = keep + [e[3] for e in ext]
GEO = dict(P=np.concatenate([Pn, np.array([e[0] for e in ext], np.float32).reshape(-1, 4, 3)]), N=np.concatenate([np.array([pad(g.N[i]) for i in keep], np.float32), np.array([e[1] for e in ext], np.float32).reshape(-1, 4, 3)]), U=np.concatenate([np.array([pad(g.U[i]) for i in keep], np.float32), np.array([e[2] for e in ext], np.float32).reshape(-1, 4, 2)]), tri=np.array([len(g.P[i]) == 3 for i in keep] + [True] * len(ext)), C=np.array([ci[g.C[i]] for i in ids], np.int32), T=np.array([g.T[i] for i in ids], np.float32), E=np.array([g.E[i] for i in ids], np.float32), names=np.array(names))
import coplanar; GEO['P'], _keep, _left = coplanar.split(GEO['P'], GEO['tri'], GEO['C'], GEO['T'], np.array([n == 'flat' for n in names])[GEO['C']]); GEO = {k: v if k == 'names' else v[_keep] for k, v in GEO.items()}; ids = [i for i, q in zip(ids, _keep) if q]   # 겹쳐서 반짝이는 판 떼기
np.savez(W + '/geom.npz', **GEO, **{f'G_{k}_{n}': np.array(v[j], np.float32 if j < 2 else np.int32) for k, v in GR.items() if len(v[2]) for j, n in enumerate('vci')})
json.dump({'light': [[list(map(float, p)), list(map(float, s)), list(map(float, n)) if n is not None else None, list(map(float, lin(c))), float(e)] for p, s, n, c, e in g.light], 'area': [float(v) for v in AREA.bounds], 'only': ONLY, 'lamps': LAMPS, 'glass': [[[list(map(float, v)) for v in q], list(lin(c))] for q, c in g.glass], 'solid': len(g.solid), 'solids': [[k[0], [[round(x, 3), round(z, 3)] for x, z in (v.exterior.coords if v.geom_type == 'Polygon' else [])]] for k, v in zip(g.solid, sh)], 'xs': [[list(p), list(u), hw] for p, u, hw, r, c in XS]}, open(W + '/lights.json', 'w'))
ntri = int((np.array([len(g.P[i]) == 4 for i in keep]).sum() * 2) + np.array([len(g.P[i]) == 3 for i in keep]).sum() + len(ext)); print('면', len(ids), '세모', ntri, '빛', len(g.light), '가로등', len(LAMPS), '막는 것', len(g.solid), '땅', {k: len(v[2]) for k, v in GR.items()}, '걷는 칸', round(1 - walk.mean(), 3))
# 위에서 본 그림(배치 확인)
AB = AREA.bounds; k = min(12, 2400 / (AB[2] - AB[0]) / 2); im = Image.new('RGB', (int((AB[2] - AB[0]) * k * 2), int((AB[3] - AB[1]) * k * 2)), '#445'); d = ImageDraw.Draw(im); q = lambda c: [((x - AB[0]) * k * 2, (z - AB[1]) * k * 2) for x, z in c]
def dr(P, col):
    m = Image.new('L', im.size); e = ImageDraw.Draw(m)
    for p in sorted(getattr(P, 'geoms', [P]), key=lambda v: -v.area): p.geom_type == 'Polygon' and not p.is_empty and (e.polygon(q(p.exterior.coords), fill=255), [e.polygon(q(h.coords), fill=0) for h in p.interiors])
    im.paste(Image.new('RGB', im.size, col), (0, 0), m)
KC = {'g_grass': '#5d7a50', 'g_fall': '#b07a4a', 'g_asph': '#6b6976', 'g_conc': '#9a9aa4', 'g_brick': '#a06a58'}
[dr(P, c) for P, c in [(rest, '#8d8a90'), (green, '#5d7a50'), (small, '#6b6976'), (side, '#b8a99c'), (edge, '#a06a58'), (big, '#56545f'), (beds, '#6d8a58')] + [(q[1], KC.get(q[0], '#c0b8c8')) for q in done] + [(BLD, '#d8d2e0'), (SOL, '#ff5a4a')]]
for n in ('paint', 'g_tact'):
    if n in GR: v = GR[n]; [d.polygon([((v[0][i][0] - AB[0]) * k * 2, (v[0][i][2] - AB[1]) * k * 2) for i in t], fill=tuple(int(255 * c ** .45) for c in v[1][t[0]])) for t in v[2]]
d.line(q(PLAY.exterior.coords), fill='#ffe14a', width=2); im.save(W + '/plan.png')
