"""동네 세우기: data.json(건물 표·길) + 조각 크기 → 네모·세모 더미(geom.npz) + 땅 + 막히는 자리(grid). python town.py <일거리 폴더>
건물은 표(areas/<구역>.mjs)에서 저절로, 놀이 구역(PLAY) 안은 창이 벽 안으로 들어가고 소품까지 놓음.
ONLY=<구역 이름> 이면 그 둘레만 세움(빨리 보기용). CROP=x0,y0,x1,y1(지도 점) 이면 그 네모만"""
import sys, os, json, math, random, zlib
import numpy as np, bpy
from shapely.geometry import Polygon, LineString, Point, box as sbox, MultiPolygon
from shapely.ops import unary_union, nearest_points
import mapbox_earcut as earcut
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from geo import *
HERE = os.path.dirname(os.path.abspath(__file__)); W = sys.argv[1]; D = json.load(open(W + '/data.json')); C = cells(W); PT = D['pt']; GF, UF = D['GF'], D['UF']; g = G(C); SG = {(s['t'], s['bg'], s['fg'], s['v']): s['id'] for s in D['signs']}
wp = lambda x, y: ((x - 1090) * .15, (y - 930) * .15); A = wp(1403, 1011); H = wp(1294, 939); LOW = -.045
dirv = lambda a, b: (lambda l: ((b[0] - a[0]) / l, (b[1] - a[1]) / l))(math.hypot(b[0] - a[0], b[1] - a[1]) or 1); U1 = dirv(H, A); U2 = dirv(A, wp(1524, 1091)); PATH = LineString([wp(1240, 966), H, A, wp(1500, 1075)]); UP = LineString([wp(1294, 939), wp(1299, 860)])
# 놀이 구역·구역 나누기·세우는 땅(zones.json)
_z = json.load(open(HERE + '/zones.json')); PLAY = Polygon([wp(*p) for p in _z['play']]); ZONE = {k: Polygon([wp(*q) for q in p]).buffer(0) for k, p in _z['zones']}; FULL = sbox(*_z['area']); ONLY = os.environ.get('ONLY', ''); CROP = os.environ.get('CROP', '')
def _sq(b, m): cx, cz = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; h = max(b[2] - b[0], b[3] - b[1]) / 2 + m; return sbox(cx - h, cz - h, cx + h, cz + h)
AREA = _sq([v for p in (CROP.split(',')[:2], CROP.split(',')[2:]) for v in wp(*map(float, p))], 0) if CROP else _sq(ZONE[ONLY].bounds, 10) if ONLY else FULL; ONLY = ONLY or ('crop' if CROP else '')
PLAY = PLAY.intersection(AREA.buffer(-1.8)) if os.environ.get('EDGE') else PLAY   # EDGE=1: 잘라 만든 맵도 걸어 다닐 수 있게 가장자리를 울타리로 막음
from shapely.prepared import prep; _hp = prep(PLAY.buffer(.6)); HERO = lambda x, z: _hp.contains(Point(x, z)); D['B'] = [b for b in D['B'] if AREA.intersects(Polygon(b['P']).buffer(0))]
FP = [Polygon(b['P']).buffer(0) for b in D['B']]; BLD = unary_union(FP)
# ── 글자(벽에 튀어나온 진짜 글자): 블렌더 글꼴 → 면 ──
_t = {}; _f = {}
def glyph(t, font='Pretendard-ExtraBold', dep=.1):
    k = (t, font, dep)
    if k in _t: return _t[k]
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; _f[font] = _f.get(font) or bpy.data.fonts.load(f'{W}/fonts/{font}.ttf'); c.font = _f[font]; c.extrude = dep / 2; c.resolution_u = 2; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); me = o.to_mesh(); V = np.array([v.co for v in me.vertices]); F = [list(p.vertices) for p in me.polygons if not (dep and p.normal.z < -.9)]; o.to_mesh_clear(); lo, hi = V.min(0), V.max(0); _t[k] = (V - [lo[0], lo[1], 0], F, hi - lo); return _t[k]
def pave_text(t, x, z, ry, w, h, tint, y=0, font='BlackHanSans-Regular'):   # 길바닥 글씨
    V, F, s = glyph(t, font, 0); K, S = math.cos(ry), math.sin(ry); a = (V[:, 0] / s[0] - .5) * w; b = -(V[:, 1] / s[1] - .5) * h; Q = np.stack([x + a * K + b * S, np.full(len(a), y), z - a * S + b * K], 1); return [(Q[f], tint) for f in F]

# ── 벽 한 면의 자리: s = 앞에서 봐서 왼쪽부터, y = 위, o = 튀어나온 만큼 ──
class Face:
    def __init__(s, a, d): s.L = math.hypot(d[0] - a[0], d[1] - a[1]); s.d = d; s.u = ((a[0] - d[0]) / s.L, (a[1] - d[1]) / s.L); s.n = ((d[1] - a[1]) / s.L, -(d[0] - a[0]) / s.L); s.ry = math.atan2(s.n[0], s.n[1])
    def p(s, x, y, o=0): return (s.d[0] + s.u[0] * x + s.n[0] * o, y, s.d[1] + s.u[1] * x + s.n[1] * o)
    def q(s, x0, x1, y0, y1, o=0, cell='flat', uv=(0, 0, 1, 1), tint=(1, 1, 1), em=0): (x1 - x0 > .004 and y1 - y0 > .004) and g.face([s.p(x0, y0, o), s.p(x1, y0, o), s.p(x1, y1, o), s.p(x0, y1, o)], cell, [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])], tint, em)
    def tile(s, x0, x1, y0, y1, cell, tint, o=0, base=GF):   # 이어지는 무늬: 무늬 칸마다 자름
        tw, th = C[cell]['w'], C[cell]['h']; ys = [y0] + [base + k * th for k in range(math.floor((y0 - base) / th) + 1, math.ceil((y1 - base) / th)) if y0 + 1e-6 < base + k * th < y1 - 1e-6] + [y1]; xs = [x0] + [k * tw for k in range(math.floor(x0 / tw) + 1, math.ceil(x1 / tw)) if x0 + 1e-6 < k * tw < x1 - 1e-6] + [x1]
        for y, Y in zip(ys, ys[1:]):
            v = ((y - base) / th + 1e-7) % 1
            for x, X in zip(xs, xs[1:]): u = (x / tw + 1e-7) % 1; s.q(x, X, y, Y, o, cell, (u, v, min(1, u + (X - x) / tw), min(1, v + (Y - y) / th)), tint)
    def bar(s, x0, x1, y0, y1, o0, o1, tint, em=0, skip='', cell=None, cem=None, ct=(1, 1, 1)):   # 튀어나온 상자. f 앞 l r t b
        cell and 'f' not in skip and s.q(x0, x1, y0, y1, o1, cell, tint=ct, em=em if cem is None else cem); (cell or 'f' in skip) or s.q(x0, x1, y0, y1, o1, tint=tint, em=em); P = s.p
        for k, v in {'l': [P(x0, y0, o0), P(x0, y0, o1), P(x0, y1, o1), P(x0, y1, o0)], 'r': [P(x1, y0, o1), P(x1, y0, o0), P(x1, y1, o0), P(x1, y1, o1)], 't': [P(x0, y1, o1), P(x1, y1, o1), P(x1, y1, o0), P(x0, y1, o0)], 'b': [P(x0, y0, o0), P(x1, y0, o0), P(x1, y0, o1), P(x0, y0, o1)]}.items(): k in skip or g.face(v, tint=tint, em=em)
    def recess(s, x0, x1, y0, y1, o, tint):   # 벽 안으로 들어간 옆면
        P = s.p; g.face([P(x0, y0, 0), P(x0, y0, -o), P(x0, y1, -o), P(x0, y1, 0)], tint=tint); g.face([P(x1, y0, -o), P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, -o)], tint=tint); g.face([P(x0, y1, -o), P(x1, y1, -o), P(x1, y1, 0), P(x0, y1, 0)], tint=mul(tint, .8)); g.face([P(x0, y0, 0), P(x1, y0, 0), P(x1, y0, -o), P(x0, y0, -o)], tint=tint)
    def text(s, t, x, y, w, h, tint, em, o=.015, dep=.045, font='Pretendard-ExtraBold'):   # 가운데 (x,y) 에 w×h 안으로
        V, F, sz = glyph(t, font, dep); k = min(w / sz[0], h / sz[1]); Q = [s.p(x + (v[0] - sz[0] / 2) * k, y + (v[1] - sz[1] / 2) * k, o + dep / 2 + v[2]) for v in V]; fr = [f for f in F if min(V[i][2] for i in f) > dep / 2 - 1e-4]; sd = [f for f in F if min(V[i][2] for i in f) <= dep / 2 - 1e-4]; g.mesh(Q, fr, tint, em, smooth=False); g.mesh(Q, sd, mul(lin(tint), .4), em * .25, smooth=False)   # 옆면은 어둡게: 글자가 또렷
    def at(s, x, o): p = s.p(x, 0, o); return p[0], p[2]
def solid(kind, *a): g.solid.append((kind, *a))
def sbx(x, z, w, d, ry): K, S = math.cos(ry), math.sin(ry); solid('poly', [(x + a * K + b * S, z - a * S + b * K) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])

KIND = {'약국': 'drug', '편의점': 'cvs', '마트': 'cvs', '분식': 'snack', '떡볶이': 'snack', '만두': 'snack', '김밥': 'snack', '간식': 'snack', '매점': 'cvs', '카페': 'cafe', '빵집': 'bake', '세탁소': 'wash', '미용실': 'hair', '부동산': 'land', '복권': 'land', '여행사': 'land', '과일': 'fruit', '반찬': 'fruit', '꽃 · 화분': 'fruit', '횟집': 'fish', '노래방': 'neon', 'PC방': 'neon', '당구장': 'neon', '라면': 'neon', '탁구': 'neon', '세차용품': 'wash', '세차': 'wash', '타이어': 'wash', '정비': 'wash', '주차장': 'lobby', '요양병원': 'lobby', '볼링장': 'lobby', '문화센터': 'lobby', '은행': 'lobby', '다이어트': 'hair', '안경': 'land', '동물병원': 'drug', '안과': 'drug', '서점': 'land', '밥솥': 'land', '전자': 'land'}
R = random.Random(7)
def pots(x, z, k=1, seed=0): g.lathe((x, 0, z), [(.07 * k, 0), (.1 * k, .16 * k), (.11 * k, .16 * k), (.09 * k, .15 * k)], 8, R.choice(['#b8643c', '#d8d2c6', '#5a6a78'])); g.ball((x, .3 * k, z), (.17 * k, .2 * k, .17 * k), R.choice(['#ffffff', '#ffe8b0']), 0, 8, 6, 't_leaf', .8, .3, seed)
def ac(f, x, y, o=.02): f.bar(x, x + .62, y, y + .5, o, o + .26, '#d8dad8', cell='m_ac'); f.bar(x + .05, x + .57, y - .04, y, o - .02, o + .28, '#5a5c66', skip='')
def winset(fr, n, lit): return [f'{n}_{fr}{int(lit)}{i}' for i in range(3 if lit else 2)]
def frc(c): c = lin(c or '#e8eeee'); return 'w' if lum(c) > .42 else 't' if c[1] > c[0] * 1.5 else 'g'

def shops(f, sd, hero, lit, wc, wcell, seed):
    L = f.L; S = sd['shops'] if L >= 2.2 else sd['shops'][:1]; T = sum(q[3] for q in S); x = 0; r = random.Random(seed); f.tile(0, L, 1.06, GF, wcell, wc)
    for t, bg, fg, w0, *aw in S:
        w = w0 / T * L; k = max(1, round(w / 1.95)); bw = w / k; kd = KIND.get(t, 'eat')
        for j in range(k):
            x0 = x + j * bw; a, b = x0 + .1, x0 + bw - .1; f.tile(x0, a, 0, 1.06, wcell, wc); f.tile(b, x0 + bw, 0, 1.06, wcell, wc); fw = (b - a) / 1.95; uv = (0, 0, 1, 1) if fw > .72 else (max(0, 1 - fw * 1.15), 0, 1, 1)
            f.q(a, b, 0, 1.06, -.13 if hero else 0, 'h_' + kd, uv, em=.98 if lit else .22); hero and f.recess(a, b, 0, 1.06, .13, mul(wc, .85)); g.light.append((f.p((a + b) / 2, .62, .1), (b - a, .9), f.n, C['h_' + kd]['avg'], 2.1 if lit else .2))
        a, b = x + .04, x + w - .04; col = mul(bg, .92); y0 = 1.13 if not aw else 1.17; f.bar(a, b, y0, y0 + .46, 0, .1, col, .5 if lit else 0, 'b' if not hero else ''); sc = SG.get((t, bg, fg, 0))
        if sc: cw, ch = C[sc]['w'], C[sc]['h']; q = min(1, (b - a - .04) / cw, .44 / ch); f.q(x + w / 2 - cw * q / 2, x + w / 2 + cw * q / 2, y0 + .23 - ch * q / 2, y0 + .23 + ch * q / 2, .106, sc, em=1.0 if lit else .25)
        if lit: g.light.append((f.p(x + w / 2, y0 + .23, .16), (w * .9, .4), f.n, mix(bg, '#ffffff', .25), 1.1))
        if aw:   # 줄무늬 차양
            n = max(4, round(w / .2)); y1, y2 = 1.15, .97; o2 = .46
            for i in range(n): u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; c = aw[0] if i % 2 else '#f4f0e8'; g.face([f.p(u, y2, o2), f.p(v, y2, o2), f.p(v, y1, .02), f.p(u, y1, .02)], tint=c); g.face([f.p(v, y2, o2), f.p(u, y2, o2), f.p(u, y1, .02), f.p(v, y1, .02)], tint=mul(c, .7), em=.35 if lit else 0); f.q(u, v, y2 - .09, y2, o2, tint=c); g.face([f.p(v, y2 - .09, o2), f.p(u, y2 - .09, o2), f.p(u, y2, o2), f.p(v, y2, o2)], tint=mul(c, .7))
        if hero:   # 가게 앞에 내놓은 것
            if kd in ('fruit', 'snack') and w > .9: [(f.bar(x + .2 + i * .56, x + .7 + i * .56, .0, .3, .1, .42, '#8a6236', cell='m_crate'), [g.ball(f.p(x + .29 + i * .56 + a * .1, .32, .2 + b2 * .12), .055, r.choice(['#e84030', '#f59a2c', '#f2d040', '#7ab848', '#f07a8a']), 0, 7, 5) for a in range(4) for b2 in range(2)]) for i in range(min(2, int(w / .75)))]; p = f.at(x + .2 + .5, .26); sbx(*p, 1.1, .36, f.ry)
            if kd in ('drug', 'cafe', 'hair', 'land', 'bake', 'lobby'): p = f.at(x + .18, .2); pots(*p, 1.05, seed); solid('c', *p, .12)
            if kd == 'cvs' and w > 1.2: p = f.at(x + w - .42, .24); f.bar(x + w - .7, x + w - .14, 0, 1.0, .06, .42, '#a82c24', cell='m_vend0', em=0, cem=.95); sbx(*p, .56, .4, f.ry); g.light.append((f.p(x + w - .42, .65, .5), (.5, .5), f.n, (.9, .97, 1), 1.6))
            if kd in ('eat', 'cafe', 'snack') and w > 1.4: p = f.at(x + w - .38, .52); g.box((p[0], 0, p[1]), (.34, .56, .07), f.ry + .25, '#3a2a24', cells={'f': (r.choice(['m_post0', 'm_post2']), .35)}); g.box((p[0], 0, p[1]), (.34, .5, .07), f.ry + .25 + math.pi, '#3a2a24'); solid('c', *p, .16)
        x += w
def windows(f, sd, RL, hero, plit, wc, wcell, seed, hh):
    L = f.L; n = RL['n']; r = random.Random(seed); fr = frc(RL.get('frame')); parts = sd.get('parts') or [{'w': 1, 'win': RL.get('win', 'sq')}]; ban = {}
    for q in sd.get('s') or []:   # 창에 붙인 간판이 있는 층·자리
        fl, kd, t, bg, fg, a, z = q
        if kd == 'win' and fl > 1: sc = SG.get((t, bg, fg, 2)); cw = C[sc]['w'] if sc else 1; w = (z - a) * L; k = min(1.0, w / cw, 1.08); k = min(k, 1); w2 = cw * k; x = (a + z) / 2 * L; ban.setdefault(fl, []).append((x - w2 / 2, x + w2 / 2, sc, a * L, z * L, bg))
        if kd == 'shut': ban.setdefault(fl, []).append((a * L, z * L, None, a * L, z * L, bg))
    def busy(a, b, c, d):   # 벽의 이 네모(가로 a~b, 높이 c~d)에 간판이 있나
        for ce, cx, cy, k in sd.get('b') or []:
            w, h = C[ce]['w'] * k / 2, C[ce]['h'] * k / 2; m = max(w, min(L - w, cx * L))
            if a < m + w and b > m - w and c < cy + h and d > cy - h: return True
        for fl, kd, t, bg, fg, u, z in sd.get('s') or []:
            y = GF + (fl - 2) * UF
            if kd in ('over', 'text') and fl > 1 and a < z * L and b > u * L and c < y + UF * .81 + .46 and d > y + UF * .7: return True
        return False
    x0 = 0
    for p in parts:
        w = p['w'] * L; x1 = x0 + w; kind = p.get('win')
        if kind == 'grid':
            y0, y1 = GF + .06, hh - .42; f.tile(x0, x1, GF, y0, wcell, wc); f.tile(x0, x1, y1, hh, wcell, wc); mg = 0 if p.get('full') else .08; a, b = x0 + mg, x1 - mg; f.tile(x0, a, y0, y1, wcell, wc); f.tile(b, x1, y0, y1, wcell, wc); q = max(1, round((b - a) / 1.1)); bl = 2 if p.get('teal') else 1 if not p.get('dark') else 0; p.get('full') or f.bar(a - .04, b + .04, y0 - .04, y1 + .04, 0, .05, '#e8ecee' if bl else '#3a4650', skip='f')
            for i in range(q):
                y = y0
                while y < y1 - .05: Y = min(y1, y + UF); f.q(a + (b - a) * i / q, a + (b - a) * (i + 1) / q, y, Y, .05, f'g_{bl}{r.choice([0, 1, 2, 3, 3] if r.random() < plit + .2 else [3])}', (0, 0, 1, (Y - y) / UF), em=.8); y = Y
            fz = GF + UF * 3; p.get('glow', 1) and g.light.append((f.p((a + b) / 2, fz, .12), (b - a, 2), f.n, C[f'g_{bl}0']['avg'], .5))
            x0 = x1; continue
        if p.get('win') == 'arch':
            y0 = GF + (n - 2) * UF; f.tile(x0, x1, y0, hh, wcell, wc); m = (x0 + x1) / 2; f.q(m - .62, m + .62, y0 + .02, y0 + 1.1, .03, 'arch', em=.95); g.light.append((f.p(m, y0 + .5, .1), (1.2, 1), f.n, C['arch']['avg'], 1.2))
        for fl in range(2, n + 1):
            y = GF + (fl - 2) * UF; top = hh if fl == n else y + UF; wy, wh = y + UF * .26, UF * .5; O = []
            if kind == 'arch' and fl == n: continue
            if fl == 2 and sd.get('f2') == 'gal' and w > 2:   # 2층 열린 발코니: 기둥 사이로 안쪽 가게 불빛
                q = max(1, round(w / 2.6)); bw = w / q; dc = '#3b3e4c'
                for i in range(q):
                    a, b = x0 + i * bw + .16, x0 + (i + 1) * bw - .16; f.tile(a - .16, a, y, top, 'w_dark0', wc if not RL.get('base') else lin(RL['base'][0])); f.tile(b, b + .16, y, top, 'w_dark0', wc if not RL.get('base') else lin(RL['base'][0])); f.bar(a, b, y, y + .24, -.06, .02, dc, skip='lr'); f.bar(a, b, y + .92, top, -.06, .02, dc, skip='lr')
                    D0 = .75; P = f.p; g.face([P(a, y + .24, -.06), P(b, y + .24, -.06), P(b, y + .24, -D0), P(a, y + .24, -D0)], tint='#7a7688'); g.face([P(a, y + .92, -D0), P(b, y + .92, -D0), P(b, y + .92, -.06), P(a, y + .92, -.06)], tint='#e8dcc8', em=.35); g.face([P(a, y + .24, 0), P(a, y + .24, -D0), P(a, y + .92, -D0), P(a, y + .92, 0)], tint='#c9b8a4', em=.2); g.face([P(b, y + .24, -D0), P(b, y + .24, 0), P(b, y + .92, 0), P(b, y + .92, -D0)], tint='#c9b8a4', em=.2)
                    m2 = max(1, round((b - a) / 1.6)); [f.q(a + (b - a) * j / m2, a + (b - a) * (j + 1) / m2, y + .24, y + .92, -D0, r.choice(winset('g', 'b', True)), (0, .04, 1, .96), em=.95) for j in range(m2)]; g.light.append((P((a + b) / 2, y + .6, -.1), (b - a, .6), f.n, (1, .78, .5), 1.1))
                    [f.bar(a, b, y + .24 + h9, y + .262 + h9, -.05, -.03, '#e8ecf0', skip='lr') for h9 in (.08, .2)]; [f.bar(a + (b - a) * j / 9 - .01, a + (b - a) * j / 9 + .01, y + .24, y + .46, -.05, -.03, '#e8ecf0', skip='tb') for j in range(1, 9)]
                    g.box(f.p((a + b) / 2, y + .8, -.38), (.3, .07, .3), f.ry, '#ffe9b8', 1.4, skip='')
                continue
            if kind == 'ribbon': q = max(1, round((w - .3) / 1.5)); a, b = x0 + .15, x1 - .15; O = [(a + (b - a) * i / q, a + (b - a) * (i + 1) / q, wy, wh, 'b') for i in range(q)]
            if kind in ('bay', 'arch'): q = max(1, round(w / 1.9)); ww = min(1.62, w / q - .3); O = [(x0 + (i + .5) * w / q - ww / 2, x0 + (i + .5) * w / q + ww / 2, wy, wh, 'b' if ww > 1 else 'a') for i in range(q)]
            if kind == 'sq': q = max(1, round(w / 1.15)); O = [(x0 + (i + .5) * w / q - .32, x0 + (i + .5) * w / q + .32, wy, wh, 'a') for i in range(q)]
            if kind == 'apt': q = max(1, round(w / 2.45)); O = [(x0 + (i + .5) * w / q - .96, x0 + (i + .5) * w / q + .96, y + .22, .7, 'p') for i in range(q)] if w > 2.1 else [(x0 + w / 2 - .32, x0 + w / 2 + .32, wy, wh, 'a')]
            if kind == 'louver': f.bar(x0, x1, y + .02, y + .2, 0, .05, '#c83a4a'); q = max(1, round((w - .3) / 1.5)); O = [(x0 + .15 + (w - .3) * i / q, x0 + .15 + (w - .3) * (i + 1) / q, y + .32, wh, 'b') for i in range(q)]
            if kind == 'none' and hero and w > 1.6: q = max(1, round(w / 3.2)); O = [(x0 + (i + .5) * w / q - .21, x0 + (i + .5) * w / q + .21, y + .5, .36, 's') for i in range(q) if r.random() < .75]
            if kind == 'slit': f.tile(x0, x1, y, top, wcell, wc); [f.q(a, a + .9, y + .5, y + .9, .01, tint='#2a2644') for a in np.arange(x0 + .2, x1 - .9, 1.1)]; continue
            for bx in ban.get(fl, []): O = [o for o in O if o[1] <= bx[0] + .02 or o[0] >= bx[1] - .02]
            O.sort(); ys = sorted({y, top} | {v for o in O for v in (o[2], o[2] + o[3])})
            if hero and O:   # 창이 벽 안쪽으로: 창 아래·위 벽, 창 사이 벽
                a0, a1 = O[0][2], O[0][2] + O[0][3]; f.tile(x0, x1, y, a0, wcell, wc); f.tile(x0, x1, a1, top, wcell, wc); c = x0
                for o in O: f.tile(c, o[0], a0, a1, wcell, wc); c = o[1]
                f.tile(c, x1, a0, a1, wcell, wc)
            else: f.tile(x0, x1, y, top, wcell, wc)
            for a, b, yy, hh2, nm in O:
                lit = r.random() < plit; ce = f'p_{int(lit)}{r.randrange(4 if lit else 3)}' if nm == 'p' else f's_{int(lit)}' if nm == 's' else r.choice(winset(fr, nm, lit)); out = -.09 if hero else .012; f.q(a, b, yy, yy + hh2, out, ce, em=.92 if lit else 0)
                if hero: joined = kind == 'ribbon'; f.recess(a, b, yy, yy + hh2, .09, mul(wc, .8)); f.bar(a - .04, b + .04, yy - .05, yy, 0, .05, '#e2dfd8', skip='b' if fl > 3 else ''); 
                if lit: g.light.append((f.p((a + b) / 2, yy + hh2 / 2, .06), (b - a, hh2), f.n, C[ce]['avg'], .55))
                if RL.get('acs') and hero and nm in ('a', 'b') and fl > 2 and fl < 8: busy(a, b, yy - .6, yy - .02) or ac(f, a - .02 if b - a < 1 else (a + b) / 2 - .31, yy - .53, .0); continue
                if hero and nm in ('a', 'b', 's') and r.random() < (.16 if sd.get('shops') else .3) and fl < 5 and b - a < 1.8 and not busy((a + b) / 2 - .31, (a + b) / 2 + .31, yy - .66, yy - .08): ac(f, (a + b) / 2 - .31, yy - .62 if fl > 2 else yy - .6 + .0) if fl > 2 else None
            for bx in [q for q in ban.get(fl, []) if x0 - .01 <= (q[0] + q[1]) / 2 < x1 + .01]:
                if bx[2]: k = (bx[1] - bx[0]) / C[bx[2]]['w']; h2 = C[bx[2]]['h'] * k; m = y + UF * .52; f.bar(bx[0] - .03, bx[1] + .03, m - h2 / 2 - .03, m + h2 / 2 + .03, 0, .05, '#c9d2ce'); f.q(bx[0], bx[1], m - h2 / 2, m + h2 / 2, .055, bx[2], em=1.0); g.light.append((f.p((bx[0] + bx[1]) / 2, m, .1), (bx[1] - bx[0], h2), f.n, mix(bx[5], '#ffffff', .3), .9))
                else: q = max(1, round((bx[1] - bx[0]) / 1.6)); [f.q(bx[0] + (bx[1] - bx[0]) * i / q + .04, bx[0] + (bx[1] - bx[0]) * (i + 1) / q - .04, y + .16, y + .98, .02, 'm_shut1') for i in range(q)]
        x0 = x1
def ground_floor(f, sd, RL, hero, lit, wc, wcell, seed):
    L = f.L; k = sd.get('ground'); r = random.Random(seed); bs = RL.get('base'); bc = lin(bs[0]) if bs else wc; bcell = 'w_dark0' if bs else wcell
    if k == 'lobby' and L > 2.2:
        q = max(1, min(3, round(L / 3.2))); ww = 2.0; c = 0
        for i in range(q): m = (i + .5) * L / q; f.tile(c, m - ww / 2, 0, GF, bcell, bc); f.q(m - ww / 2, m + ww / 2, 0, 1.12, -.13, 'h_lobby', em=.95); f.recess(m - ww / 2, m + ww / 2, 0, 1.12, .13, mul(wc, .8)); f.tile(m - ww / 2, m + ww / 2, 1.12, GF, bcell, bc); c = m + ww / 2; g.light.append((f.p(m, .6, .1), (ww, 1), f.n, C['h_lobby']['avg'], 2)); f.bar(m - ww / 2 - .15, m + ww / 2 + .15, 1.18, 1.28, 0, .55, '#dfe3e6', skip='')
        f.tile(c, L, 0, GF, bcell, bc); return
    if k in ('park', 'garage') and L > 2:
        q = max(1, int((L - .3) / 2.2)); w0 = (L - q * 2.0) / (q + 1); c = 0; 
        for i in range(q): a = w0 + i * (2.0 + w0); f.tile(c, a, 0, GF, bcell, bc); f.q(a, a + 2.0, 0, 1.35, -.1, 'm_gar' if k == 'park' or i % 2 == 0 else 'm_shut0', em=.6 if k == 'park' or i % 2 == 0 else 0); f.recess(a, a + 2.0, 0, 1.35, .1, mul(wc, .7)); f.tile(a, a + 2.0, 1.35, GF, bcell, bc); c = a + 2.0
        f.tile(c, L, 0, GF, bcell, bc); return
    f.tile(0, L, 0, GF, bcell, bc)
    if k == 'win' or k == 'apt':
        st = 2.45 if k == 'apt' else 1.8; q = max(1, round(L / st))
        for i in range(q):
            m = (i + .5) * L / q; on = r.random() < .6; ce = f'p_{int(on)}{r.randrange(3)}' if k == 'apt' and L > 2.2 else r.choice(winset(frc(RL.get('frame')), 'b' if L / q > 1.6 else 'a', on)); ww, hw = C[ce]['w'], C[ce]['h']
            if k == 'apt' and i % 3 == 1 and q > 2: f.q(m - .3, m + .3, 0, 1.1, .02, 'm_door0', em=.5); f.bar(m - .5, m + .5, 1.16, 1.24, 0, .4, '#d8dade', skip=''); g.light.append((f.p(m, 1.1, .3), (.4, .1), f.n, (1, .85, .6), 1.5)); continue
            f.q(m - ww / 2, m + ww / 2, .5, .5 + hw, .015, ce, em=.92 if on else 0); f.bar(m - ww / 2 - .04, m + ww / 2 + .04, .45, .5, 0, .06, '#e2dfd8', skip='b'); on and g.light.append((f.p(m, .8, .08), (ww, hw), f.n, C[ce]['avg'], .6))
    elif L > 1.6:   # 가게 없는 옆벽: 뒷문·벽보·계량기
        m = L * (.3 + .4 * r.random()); f.q(m - .28, m + .28, 0, 1.05, .02, 'm_door1' if r.random() < .6 else 'm_door0', em=0); f.bar(m - .36, m + .36, 1.12, 1.18, 0, .3, '#8a8c94', skip='')
        if hero:
            for i in range(3): x = m + .6 + i * .56; (x + .5 < L - .2) and r.random() < .7 and f.q(x, x + .42, .42 + r.random() * .1, .98 + r.random() * .06, .012, f'm_post{r.randrange(4)}')
            (m > 1.4) and ac(f, m - 1.2, .06)
            f.bar(m - .62, m - .44, .55, .85, 0, .1, '#c9ccd0')
def signs_on(f, sd, hero, hh):
    L = f.L
    for fl, kd, t, bg, fg, a, z in sd.get('s') or []:
        y = GF - .55 if fl == 1 else GF + (fl - 2) * UF; w = (z - a) * L; m = (a + z) / 2 * L
        if kd == 'over':
            yy = GF - .1 if fl == 1 else y + UF * .81; f.bar(a * L, z * L, yy, yy + .44, 0, .12, mul(bg, .92), .5, ''); sc = SG.get((t, bg, fg, 0))
            if sc: cw, ch = C[sc]['w'], C[sc]['h']; q = min(1, (w - .04) / cw, .43 / ch); f.q(m - cw * q / 2, m + cw * q / 2, yy + .22 - ch * q / 2, yy + .22 + ch * q / 2, .126, sc, em=1.0)
            g.light.append((f.p(m, yy + .22, .18), (w, .4), f.n, mix(bg, '#ffffff', .3), .9))
        if kd == 'text': pl = t == '✚'; yy = 1.34 if fl == 1 else y + UF * (.2 if pl else .78); (f.bar(m - .12, m + .12, yy, yy + .8, 0, .1, fg, .9), f.bar(m - .4, m + .4, yy + .28, yy + .52, 0, .1, fg, .9)) if pl else f.text(t, m, yy + .2, w * .92, .42, fg, .85 if lum(fg) > .12 else .5, .15 if t == '사회복지관' else .015)
        if kd == 'roof':   # 옥상 난간 위에 선 글자
            f.bar(a * L, z * L, hh + .16, hh + .2, -.1, -.06, '#5a5870', skip=''); [f.bar(u - .02, u + .02, hh, hh + .75, -.12, -.08, '#5a5870', skip='') for u in np.linspace(a * L + .1, z * L - .1, max(2, round(w / 1.2)))]; f.text(t, m, hh + .52, w, .62, fg, 1.0, -.06, .07); g.light.append((f.p(m, hh + .5, .25), (w, .5), f.n, mix(fg, '#ffffff', .2), 1.0))
        if kd == 'big': f.bar(m - .55, m + .55, y - .2, y + .9, 0, .12, bg, .6); f.q(m - .4, m + .4, y - .05, y + .75, .126, 'm_pl9', em=1)
    for ce, cx, cy, k in sd.get('b') or []:   # 현수막·큰 간판: [조각, 가로 자리 0~1, 가운데 높이, 크기]
        w, h = C[ce]['w'] * k, C[ce]['h'] * k; m = max(w / 2, min(L - w / 2, cx * L)); f.bar(m - w / 2 - .03, m + w / 2 + .03, cy - h / 2 - .03, cy + h / 2 + .03, 0, .09, '#d8d4e2', skip=''); f.q(m - w / 2, m + w / 2, cy - h / 2, cy + h / 2, .096, ce, em=1.0); g.light.append((f.p(m, cy, .16), (w, h), f.n, C[ce]['avg'], 1.3))
    for k, x, sg in (('v0', .34, 1), ('v1', L - .34, -1)):
        y = hh - .15
        for t, bg, fg in sd.get(k) or []:
            sc = SG.get((t, bg, fg, 1)); h = C[sc]['h'] if sc else 1.05; y1 = y; y0 = y - h; y = y0 - .07
            for s in (-1, 1):   # 벽에서 직각으로 나온 양면 간판
                X = x + s * .07; q = [f.p(X, y0, .62), f.p(X, y0, .1), f.p(X, y1, .1), f.p(X, y1, .62)] if s > 0 else [f.p(X, y0, .1), f.p(X, y0, .62), f.p(X, y1, .62), f.p(X, y1, .1)]; g.face(q, sc, em=1.0); g.light.append(((lambda p: p)(f.p(x + s * .12, (y0 + y1) / 2, .36)), (.5, h), (f.u[0] * s, f.u[1] * s), mix(bg, '#ffffff', .3), .9))
            f.bar(x - .07, x + .07, y0, y1, .1, .62, mul(bg, .6), .2, ''); f.bar(x - .03, x + .03, y1 - .2, y1 - .14, 0, .1, '#5a5c66'); f.bar(x - .03, x + .03, y0 + .14, y0 + .2, 0, .1, '#5a5c66')
def clip_tiles(P, y, cell, tint, ry=0, up=True):   # 지붕 같은 넓은 면: 무늬 칸마다 잘라 세모로
    from shapely import affinity; w, h = C[cell]['w'], C[cell]['h']; c = P.centroid; Q = affinity.rotate(P, math.degrees(ry), origin=c); x0, z0, x1, z1 = Q.bounds
    for i in range(math.ceil((x1 - x0) / w)):
        for j in range(math.ceil((z1 - z0) / h)):
            b = sbox(x0 + i * w, z0 + j * h, x0 + (i + 1) * w, z0 + (j + 1) * h); q = Q.intersection(b)
            for part in getattr(q, 'geoms', [q]):
                if part.geom_type != 'Polygon' or part.area < 1e-4: continue
                V = np.array(part.exterior.coords[:-1]); T = earcut.triangulate_float64(V, np.array([len(V)], np.uint32)).reshape(-1, 3); a = -ry
                O = V - [c.x, c.y]; r = np.stack([c.x + O[:, 0] * math.cos(a) - O[:, 1] * math.sin(a), c.y + O[:, 0] * math.sin(a) + O[:, 1] * math.cos(a)], 1)
                for t in T:
                    p = [(r[k][0], y, r[k][1]) for k in t]; uv = [((V[k][0] - b.bounds[0]) / w, 1 - (V[k][1] - b.bounds[1]) / h) for k in t]
                    if np.cross(np.subtract(p[1], p[0]), np.subtract(p[2], p[0]))[1] < 0: p.reverse(); uv.reverse()
                    g.face(p, cell, uv, tint)
WC = {'tile': 'w_brick', 'stone': 'w_stone', 'panel': 'w_panel0', 'plain': 'w_plain0', 'box': 'w_rib0', 'rib': 'w_rib0'}
PLAIN = [{'wall': ['stone', '#d9cfc4'], 'win': 'sq'}, {'wall': ['tile', '#c89a80'], 'win': 'bay'}, {'wall': ['plain', '#e8e0d2'], 'win': 'ribbon'}]
for b, fp in zip(D['B'], FP):
    RL = b['RL'] or {**PLAIN[b['i'] % 3], 'frame': '#4c5a62', 'roof': '#a8a49c', 'sides': [], 'def': {'ground': 'win'}}; RL['n'] = b['n']; hh = b['h'] if b['RL'] else GF + (b['n'] - 1) * UF + .3; b['h'] = hh; P = b['P']; bi = b['i']; apt = RL.get('apt'); near = PLAY.intersects(fp); ck = RL['wall'][0]; wcell = WC[ck] + (str(bi % 2) if ck in ('tile', 'stone') else ''); wc = lin(RL['wall'][1]); av = sum(C[wcell]['avg']) / 3; wc = tuple(min(1.9, q * min(2.1, .9 / av)) for q in wc); wn = lin(RL['wall'][1]); g.far = not near
    for i, a in enumerate(P):
        d = P[(i + 1) % len(P)]
        if math.hypot(d[0] - a[0], d[1] - a[1]) < .05: continue
        f = Face(a, d); ang = math.degrees(math.atan2(f.n[1], f.n[0])); df = lambda q: abs(((q - ang + 540) % 360) - 180); cand = sorted([q for q in RL.get('sides') or [] if df(q['a']) < 36 and q.get('min', 0) < f.L < q.get('max', 1e9)], key=lambda q: df(q['a'])); sd = cand[0] if cand else RL.get('def') or {}; seed = bi * 31 + i; mid = f.p(f.L / 2, 0, 0); hero = near and (HERO(mid[0], mid[2])) and not (fp.distance(Point(mid[0] + f.n[0] * .3, mid[2] + f.n[1] * .3)) < .01)
        w2 = lin(sd['c']) if sd.get('c') else wc
        if ck == 'box': w2 = lin(RL['wall'][2])
        if sd.get('c'): w2 = mul(w2, .84 / av)
        if apt and f.L < 3.4:   # 아파트 옆벽: 큰 동 번호
            hi = RL['n'] > 9; ec = lin(RL['end'][1]); y1 = RL['end'][3]; f.tile(0, f.L, y1, hh, 'w_rib0' if hi else 'w_plain0', ec); f.tile(0, f.L, 0, y1, 'w_plain0', lin(RL['end'][2])); f.text(apt, f.L / 2, 3.6 if hi else hh - 1.05, f.L * .72, 1.0 if hi else .8, '#f4ece2' if hi else '#8a6040', .12, .0, .03); hero and [f.q(f.L / 2 - .21, f.L / 2 + .21, GF + (k - 2) * UF + .45, GF + (k - 2) * UF + .81, .01, 's_1' if (k + bi) % 3 == 0 else 's_0', em=.9 if (k + bi) % 3 == 0 else 0) for k in range(2, RL['n'] - 1)]
            hero and (f.bar(f.L - .3, f.L - .24, 0, hh, 0, .06, '#c8c2b4', skip='t')); continue
        windows(f, sd, RL, hero, .5 if not apt else .46, w2, wcell, seed, hh); shops(f, sd, hero, 1, w2, wcell, seed) if sd.get('shops') else ground_floor(f, sd, RL, hero, 1, w2, wcell, seed); signs_on(f, sd, hero, hh)
        if ck == 'box': [f.bar(0, f.L, y, y + .13, 0, .05, RL['wall'][1], skip='') for y in (GF - .06, GF + UF - .06, hh - .13)]; [f.bar(x, x + .12, 0, hh, 0, .05, RL['wall'][1]) for x in np.arange(0, f.L - .1, 2.4)]
        elif not apt: f.bar(-.02, f.L + .02, GF + .0, GF + .06, 0, .06, mix(wn, '#ffffff', .2), skip='' if hero else 'b') if not RL.get('trim') else f.bar(0, f.L, hh - .3, hh, 0, .04, RL['trim'])
        if hero and f.L > 3:   # 홈통·가스관
            x = .12 if not sd.get('v0') else f.L - .16; f.bar(x, x + .07, GF + .1 if sd.get('shops') else 0, hh - .05, .02, .09, '#9a9692' if bi % 2 else '#c9b46a', skip='t')
    # 옥상: 난간 + 바닥 + 물건
    for i, a in enumerate(P):
        d = P[(i + 1) % len(P)]
        if math.hypot(d[0] - a[0], d[1] - a[1]) > .05: f = Face(a, d); f.bar(-.05, f.L + .05, hh, hh + .1, -.16, .06, mix(wn, '#ffffff', .35) if not apt else '#eceae4', skip=''); g.face([f.p(f.L, hh - .3, -.16), f.p(0, hh - .3, -.16), f.p(0, hh, -.16), f.p(f.L, hh, -.16)], tint=mul(wn, .9))
    inner = fp.buffer(-.14); L0 = max(((P[(i + 1) % len(P)][0] - a[0], P[(i + 1) % len(P)][1] - a[1]) for i, a in enumerate(P)), key=lambda v: math.hypot(*v)); ry = -math.atan2(L0[1], L0[0]); y = hh - .3; gr = bi % 3 != 1 and not apt; clip_tiles(inner, y, 't_urea' if gr else 't_slab', (1, 1, 1) if gr else (1.1, 1.08, 1.05), ry)
    if not near and not apt: continue
    r = random.Random(bi + 5); c = inner.representative_point() if not inner.contains(inner.centroid) else inner.centroid; f3 = lambda s, t: (c.x + s * math.cos(ry) + t * math.sin(ry), y, c.y - s * math.sin(ry) + t * math.cos(ry)); LX = math.hypot(*L0) * .5; WZ = fp.area / (LX * 2) * .5
    if apt: [g.box(f3(s, 0), (1.5, .95, min(1.5, WZ * 1.5)), ry, '#e6e2d8') for s in ((-LX * .5, LX * .5) if RL['n'] > 9 else (0,))]; near and g.tube(f3(LX * .2, 0), (lambda p: (p[0], p[1] + 1.8, p[2]))(f3(LX * .2, 0)), .02, .015, 5, '#8a8c96'); continue
    if fp.area < 5 or RL['n'] < 2: continue
    ok = lambda s, t, m=.5: inner.contains(Point(f3(s, t)[0], f3(s, t)[2]).buffer(m))
    if ok(-LX * .45, 0, .7): p = f3(-LX * .45, 0); g.box(p, (1.5, 1.15, 1.2), ry, mix(wn, '#ffffff', .15)); q = f3(-LX * .45, .61); g.box((q[0], y, q[2]), (.5, .9, .02), ry, '#5a7a8a', cells={'f': ('m_door0', .7)}); g.box((p[0], y + 1.15, p[2]), (1.7, .08, 1.4), ry, '#e8e4dc', skip='')
    for (s, t) in ((LX * .35, -WZ * .3),):   # 노란 물탱크
        if ok(s, t, .55): p = f3(s, t); [g.box(f3(s + a, t + e), (.07, .3, .07), ry, '#6a6c74') for a in (-.35, .35) for e in (-.35, .35)]; g.lathe((p[0], y + .3, p[2]), [(.5, 0), (.52, .1), (.52, .3), (.54, .34), (.52, .38), (.52, .62), (.54, .66), (.52, .7), (.48, .92), (.2, 1.02), (.0, 1.04)], 16, '#e8b93c' if bi % 2 else '#4a8ac8')
    for k in range(4 if near else 2):
        s, t = LX * -.02 + .72 * k, WZ * .42
        if ok(s, t, .3): p = f3(s, t); g.box(p, (.62, .5, .3), ry, '#d8dad8', cells={'f': ('m_ac', 0)})
    if near and ok(LX * .1, -WZ * .35, .6):   # 빨랫줄·장독·화분
        a, e = f3(-LX * .12, -WZ * .4), f3(LX * .16, -WZ * .4); [g.tube((q[0], y, q[2]), (q[0], y + .85, q[2]), .02, .02, 5, '#b8bcc4') for q in (a, e)]; g.tube((a[0], y + .82, a[2]), (e[0], y + .82, e[2]), .008, .008, 3, '#e8e8e8'); m = 5
        for k in range(m): u = (k + .6) / (m + .4); q = [a[j] + (e[j] - a[j]) * u for j in (0, 2)]; q2 = [a[j] + (e[j] - a[j]) * (u + .12) for j in (0, 2)]; c1 = r.choice(['#e8f0f8', '#f08a7a', '#7ab0e0', '#f6d86a', '#ffffff']); h = r.uniform(.3, .5); v = [(q[0], y + .81 - h, q[1]), (q2[0], y + .81 - h, q2[1]), (q2[0], y + .81, q2[1]), (q[0], y + .81, q[1])]; g.face(v, tint=c1); g.face([v[1], v[0], v[3], v[2]], tint=c1)
        for k in range(4): p = f3(-LX * .1 + k * .3, WZ * .0); ok(-LX * .1 + k * .3, 0, .15) and g.lathe((p[0], y, p[2]), [(.08, 0), (.14, .1), (.15, .2), (.1, .3), (.12, .32), (.04, .37), (0, .38)], 10, '#5a3a2c')
    if near: p = f3(LX * .6, WZ * .1); ok(LX * .6, WZ * .1, .2) and (g.tube(p, (p[0], y + 1.7, p[2]), .02, .015, 5, '#8a8c96'), [g.tube((p[0] - .3 * k, y + 1.3 + .12 * i, p[2]), (p[0] + .3 * k, y + 1.3 + .12 * i, p[2]), .01, .01, 3, '#b8bcc4') for i, k in enumerate((1, .8, .6))])
g.far = False
exec(compile(open(HERE + '/street.py').read(), HERE + '/street.py', 'exec'))
