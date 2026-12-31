# west.py — 광장 서쪽·북쪽 상가(육각 큰길 안쪽 37채와 그 사이 골목·주차장). 겉모습 표는 west.mjs 의 W, 여기는 그 표를 세우는 법과 거리 소품
# town.py 가 세워 둔 임시 벽(우리 건물 것만)을 걷어 내고, 같은 자리에 둥근 모서리·층마다 다른 창·가게 안이 보이는 벽으로 다시 세움. 막는 땅(BLD)은 그대로
import shapely
MP = json.load(open(HERE + '/map.json')); MYW = [(b, fp, b['RL']['W']) for b, fp in zip(D['B'], FP) if b['RL'] and b['RL'].get('W')]; WG = unary_union([fp for _, fp, _ in MYW]); NG = STRtree(list(FP)); BP = GF + UF   # BP = 통로·필로티 천장 높이(두 층)
def _wipe():
    z = WG.buffer(.8); shapely.prepare(z); c = np.array([(p[:, 0].mean(), p[:, 2].mean()) for p in g.P]); keep = np.flatnonzero(~shapely.contains_xy(z, c[:, 0], c[:, 1])); g.P, g.N, g.U, g.C, g.T, g.E = [[v[i] for i in keep] for v in (g.P, g.N, g.U, g.C, g.T, g.E)]; inz = lambda x, y: bool(shapely.contains_xy(z, x, y)); g.light = [q for q in g.light if not inz(q[0][0], q[0][2])]
    g.solid = [q for q in g.solid if not (inz(q[1], q[2]) if q[0] == 'c' else inz(*np.mean(q[1], 0)) if q[0] == 'poly' else False)]
MYW and _wipe()
WARM = (1, .72, .40); dk = lambda c, k: mul(c, k); lt = lambda c, k: mix(c, '#ffffff', k); norm = lambda v: (lambda m: tuple(q / m for q in v))(max(v)); DN = None
def glow(p, sz, n, c, e): g.light.append((p, sz, n, c, e))

# ── 벽 한 줄(곧거나 둥글거나): x = 앞에서 봐서 왼쪽부터, y = 위, o = 튀어나온 만큼 ──
class Wl:
    def __init__(s, pts):
        s.P = np.array(pts, float); d = np.diff(s.P, axis=0); l = np.hypot(d[:, 0], d[:, 1]); s.c = np.concatenate([[0], np.cumsum(l)]); s.L = s.c[-1]; s.U = d / l[:, None]; s.F = np.stack([-s.U[:, 1], s.U[:, 0]], 1); v = np.vstack([s.F[:1], s.F[:-1] + s.F[1:], s.F[-1:]]); s.V = v / np.hypot(v[:, 0], v[:, 1])[:, None]; s.curved = len(pts) > 2; m = s.V.mean(0) / np.hypot(*s.V.mean(0)); s.n = (m[0], m[1]); s.u = tuple(s.U[len(s.U) // 2]); s.ry = math.atan2(s.n[0], s.n[1]); s.ang = math.degrees(math.atan2(s.n[1], s.n[0])); s.cell = None; s.tint = (1, 1, 1)
    def nn(s, x):
        if not s.curved: return s.n
        k = min(len(s.U) - 1, max(0, int(np.searchsorted(s.c, x) - 1))); t = (x - s.c[k]) / (s.c[k + 1] - s.c[k]); v = s.V[k] * (1 - t) + s.V[k + 1] * t; v = v / math.hypot(*v); return v[0], v[1]
    def p(s, x, y, o=0):
        k = 0 if not s.curved else min(len(s.U) - 1, max(0, int(np.searchsorted(s.c, x) - 1))); n = s.nn(x); q = s.P[k] + s.U[k] * (x - s.c[k]); return (q[0] + n[0] * o, y, q[1] + n[1] * o)
    def at(s, x, o): p = s.p(x, 0, o); return p[0], p[2]
    def q(s, x0, x1, y0, y1, o=0, cell='flat', uv=(0, 0, 1, 1), tint=(1, 1, 1), em=0, y1o=None):
        if x1 - x0 < .004 or y1 - y0 < .004: return
        X = [x0] + ([v for v in s.c[1:-1] if x0 + 1e-4 < v < x1 - 1e-4] if s.curved else []) + [x1]
        for a, b in zip(X, X[1:]):
            u0, u1 = [uv[0] + (uv[2] - uv[0]) * (v - x0) / (x1 - x0) for v in (a, b)]; na, nb = s.nn(a), s.nn(b); g.face([s.p(a, y0, o), s.p(b, y0, o), s.p(b, y1, o), s.p(a, y1, o)], cell, [(u0, uv[1]), (u1, uv[1]), (u1, uv[3]), (u0, uv[3])], tint, em, [(na[0], 0, na[1]), (nb[0], 0, nb[1]), (nb[0], 0, nb[1]), (na[0], 0, na[1])])
    def wall(s, x0, x1, y0, y1, o=0, cell=0, tint=None, step=2.5):   # 벽 바탕: 무늬가 있으면 무늬 칸마다, 없으면 매끈한 점토
        cell = s.cell if cell == 0 else cell; tint = s.tint if tint is None else tint
        if x1 - x0 < .004 or y1 - y0 < .004: return
        if not cell:
            if y1 - y0 > 1.3: m = math.ceil((y1 - y0) / 1.2); [s.wall(x0, x1, y0 + (y1 - y0) * i / m, y0 + (y1 - y0) * (i + 1) / m, o, None, tint, 1.5) for i in range(m)]; return
            n = max(1, math.ceil((x1 - x0) / (step if y1 - y0 < .5 else 1.5))); [s.q(x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n, y0, y1, o, tint=tint) for i in range(n)]; return
        tw, th = C[cell]['w'], C[cell]['h']; ys = [y0] + [GF + k * th for k in range(math.floor((y0 - GF) / th) + 1, math.ceil((y1 - GF) / th)) if y0 + 1e-6 < GF + k * th < y1 - 1e-6] + [y1]; xs = [x0] + [k * tw for k in range(math.floor(x0 / tw) + 1, math.ceil(x1 / tw)) if x0 + 1e-6 < k * tw < x1 - 1e-6] + [x1]
        for y, Y in zip(ys, ys[1:]):
            v = ((y - GF) / th + 1e-7) % 1
            for x, X in zip(xs, xs[1:]): u = (x / tw + 1e-7) % 1; s.q(x, X, y, Y, o, cell, (u, v, min(1, u + (X - x) / tw), min(1, v + (Y - y) / th)), tint)
    def bar(s, x0, x1, y0, y1, o0, o1, tint, em=0, skip='', cell=None, cem=None, ct=(1, 1, 1)):   # 튀어나온 상자. f 앞 l r t b
        if x1 - x0 < .004 or y1 - y0 < .004: return
        X = [x0] + ([v for v in s.c[1:-1] if x0 + 1e-4 < v < x1 - 1e-4] if s.curved else []) + [x1]; P = s.p
        if 'f' not in skip: s.q(x0, x1, y0, y1, o1, cell, tint=ct, em=em if cem is None else cem) if cell else s.q(x0, x1, y0, y1, o1, tint=tint, em=em)
        'l' in skip or g.face([P(x0, y0, o0), P(x0, y0, o1), P(x0, y1, o1), P(x0, y1, o0)], tint=tint, em=em); 'r' in skip or g.face([P(x1, y0, o1), P(x1, y0, o0), P(x1, y1, o0), P(x1, y1, o1)], tint=tint, em=em)
        for a, b in zip(X, X[1:]): 't' in skip or g.face([P(a, y1, o1), P(b, y1, o1), P(b, y1, o0), P(a, y1, o0)], tint=tint, em=em); 'b' in skip or g.face([P(a, y0, o0), P(b, y0, o0), P(b, y0, o1), P(a, y0, o1)], tint=mul(tint, .8), em=em)
    def recess(s, x0, x1, y0, y1, o, tint, skip=''):
        P = s.p; 'l' in skip or g.face([P(x0, y0, 0), P(x0, y0, -o), P(x0, y1, -o), P(x0, y1, 0)], tint=tint); 'r' in skip or g.face([P(x1, y0, -o), P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, -o)], tint=tint); 't' in skip or g.face([P(x0, y1, -o), P(x1, y1, -o), P(x1, y1, 0), P(x0, y1, 0)], tint=mul(tint, .8)); 'b' in skip or g.face([P(x0, y0, 0), P(x1, y0, 0), P(x1, y0, -o), P(x0, y0, -o)], tint=tint)
    def text(s, t, x, y, w, h, tint, em, o=.015, dep=.05, font='BlackHanSans-Regular'):
        V, F, sz = glyph(t, font, dep); k = min(w / sz[0], h / sz[1]); Q = [s.p(x + (v[0] - sz[0] / 2) * k, y + (v[1] - sz[1] / 2) * k, o + dep / 2 + v[2]) for v in V]; fr = [f for f in F if min(V[i][2] for i in f) > dep / 2 - 1e-4]; sd = [f for f in F if min(V[i][2] for i in f) <= dep / 2 - 1e-4]; g.mesh(Q, fr, tint, em, smooth=False); g.mesh(Q, sd, mul(lin(tint), .4), em * .25, smooth=False)
    def cellq(s, name, x, y, w, h, o, em=1.0, tint=(1, 1, 1)): s.q(x - w / 2, x + w / 2, y - h / 2, y + h / 2, o, name, tint=tint, em=em)
def disc(w, x, y, r, o, cell='flat', tint=(1, 1, 1), em=0, n=12, uv=(0, 0, 1, 1), n0=0, n1=None):   # 벽에 붙은 둥근 판
    c = w.p(x, y, o); n1 = n if n1 is None else n1; P = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n + 1)]; U = lambda a, b: (uv[0] + (uv[2] - uv[0]) * (.5 + a * .5), uv[1] + (uv[3] - uv[1]) * (.5 + b * .5))
    for i in range(n0, n1): a, b = P[i], P[i + 1]; g.face([c, w.p(x + a[0] * r, y + a[1] * r, o), w.p(x + b[0] * r, y + b[1] * r, o)], cell, [U(0, 0), U(*a), U(*b)], tint, em)
def hoop(w, x, y, r0, r1, o0, o1, tint, em=0, n=12, n0=0, n1=None):   # 둥근 테(앞면 + 안쪽 면 + 바깥 면)
    P = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n + 1)]; q = lambda a, r, o: w.p(x + a[0] * r, y + a[1] * r, o)
    for i in range(n0, n if n1 is None else n1): a, b = P[i], P[i + 1]; g.face([q(a, r0, o1), q(a, r1, o1), q(b, r1, o1), q(b, r0, o1)], tint=tint, em=em); g.face([q(a, r0, o0), q(a, r0, o1), q(b, r0, o1), q(b, r0, o0)], tint=mul(tint, .8), em=em); g.face([q(a, r1, o1), q(a, r1, o0), q(b, r1, o0), q(b, r1, o1)], tint=tint, em=em)

# ── 창 ──
ROOM = {'gym', 'pc', 'kara', 'bill', 'dance', 'desk', 'clinic', 'office', 'cafe', 'pool', 'piano', 'taek'}
def pick(kind, W, r, lit):   # → 조각 이름, 밝기
    on = r.random() < lit
    if kind in ROOM: return ('m_west_w_' + kind, .95) if r.random() < lit + .22 else ('b_%s0%d' % (W.get('fr', 'w'), r.randrange(2)), 0)
    if kind in ('hotel',): return f'm_west_w_h{r.randrange(2) if on else 2}', .95 if on else 0
    if kind == 'bal': return f'p_{int(on)}{r.randrange(4 if on else 3)}', .92 if on else 0
    k = 'b' if kind in ('bay', 'strip') else 'a'; return f'{k}_{W.get("fr", "w")}{int(on)}{r.randrange(3 if on else 2)}', .92 if on else 0
def floor(w, x0, x1, y, top, kind, W, r, fl, ban, near, tint, frame=None, c2=None):   # 한 층의 한 구간
    D = x1 - x0; lit = W.get('lit', .55); wall = lambda a, b, c, d: w.wall(a, b, c, d, tint=tint); trim = W['trim']
    if kind in ('glass', 'dark', 'tower'):
        a, b = x0 + (.1 if not w.curved else 0), x1 - (.1 if not w.curved else 0); wall(x0, a, y, top); wall(b, x1, y, top); q = max(1, round((b - a) / 1.1)); bl = 0 if kind == 'dark' or (kind == 'tower' and W.get('fr') == 'g') else 1
        for i in range(q):
            e0, e1 = a + (b - a) * i / q, a + (b - a) * (i + 1) / q; k = r.choice([0, 0, 1, 2]) if r.random() < lit else 3
            if not any(e1 > z[0] + .02 and e0 < z[1] - .02 for z in ban): w.q(e0, e1, y, min(top, y + UF), .0, f'g_{bl}{k}', em=.85); k < 3 and near and fl < 7 and i % 2 == 0 and glow(w.p((e0 + e1) / 2, y + .5, .06), (1, .5), w.n, (1, .82, .56), .5)
            else: wall(e0, e1, y, min(top, y + UF))
        top > y + UF + .01 and w.wall(a, b, y + UF, top, tint=lin(trim), cell=None); w.bar(a, b, y - .035, y + .035, 0, .05, trim, skip='lr' + ('t' if fl > 3 else 'b')); return
    if kind in ('none', 'pass'): wall(x0, x1, y, top); return
    if kind == 'slit':
        a, b = x0 + .25, x1 - .25; y0, y1 = y + .56, y + .80; wall(x0, x1, y, y0); wall(x0, x1, y1, top); wall(x0, a, y0, y1); wall(b, x1, y0, y1); w.q(a, b, y0, y1, -.08, tint='#ffcf8a', em=.8 if (fl + r.randrange(3)) % 2 else .55); w.recess(a, b, y0, y1, .08, mul(tint, .8), 'lr'); return
    if kind == 'port':   # 둥근 창
        wall(x0, x1, y, top); q = max(1, round(D / 1.5))
        for i in range(q):
            m = x0 + (i + .5) * D / q; on = r.random() < .8; yy = y + UF * .5
            if any(m + .4 > z[0] and m - .4 < z[1] for z in ban): continue
            disc(w, m, yy, .33, .02, r.choice(['a_w10', 'a_w11', 'm_west_w_cafe']) if on else 'a_w00', em=.95 if on else 0, uv=(.1, .1, .9, .9) if r.random() < .5 else (.0, .0, .5, 1), n=10); hoop(w, m, yy, .33, .43, .0, .09, r.choice(W.get('blocks', ['#fff'])[(fl + i) % 4:][:1] or ['#fff']) if i % 2 else '#ffffff', n=10); on and glow(w.p(m, yy, .12), (.5, .5), w.n, (1, .8, .5), .7)
        return
    O = []
    if kind == 'strip': q = max(1, round((D - .3) / 1.5)); a, b = x0 + .15, x1 - .15; O = [(a + (b - a) * i / q, a + (b - a) * (i + 1) / q, y + UF * .24, .6) for i in range(q)]
    elif kind == 'hotel': q = max(1, round(D / 1.05)); O = [(x0 + (i + .5) * D / q - .28, x0 + (i + .5) * D / q + .28, y + .12, .84) for i in range(q)] if D > .8 else []
    elif kind == 'tall': q = max(1, round(D / 1.2)); O = [(x0 + (i + .5) * D / q - .3, x0 + (i + .5) * D / q + .3, y + .14, .86) for i in range(q)] if D > .8 else []
    elif kind == 'bal': q = max(1, round(D / 2.35)); O = [(x0 + (i + .5) * D / q - min(.98, D / q / 2 - .12), x0 + (i + .5) * D / q + min(.98, D / q / 2 - .12), y + .1, .8) for i in range(q)]
    elif kind == 'sq': q = max(1, round(D / 1.3)); O = [(x0 + (i + .5) * D / q - .32, x0 + (i + .5) * D / q + .32, y + UF * .26, .56) for i in range(q)] if D > .8 else []
    else: q = max(1, round(D / 1.95)); ww = min(1.62, D / q - .26); O = [(x0 + (i + .5) * D / q - ww / 2, x0 + (i + .5) * D / q + ww / 2, y + UF * .22, .64) for i in range(q)] if D > 1.1 else []
    for z in ban: O = [o for o in O if o[1] <= z[0] + .02 or o[0] >= z[1] - .02]
    if not O: wall(x0, x1, y, top); return
    a0, a1 = O[0][2], O[0][2] + O[0][3]; wall(x0, x1, y, a0); wall(x0, x1, a1, top); c = x0
    for o in O: o[0] - c > .004 and wall(c, o[0], a0, a1); c = o[1]
    wall(c, x1, a0, a1); dp = .1
    for i, (a, b, yy, hh2) in enumerate(O):
        ce, em = pick(kind, W, r, lit); uv = (0, 0, 1, 1); jl = i and O[i - 1][1] > a - .01; jr = i + 1 < len(O) and O[i + 1][0] < b + .01
        if kind == 'tall': ce, em = (f'g_{int(em == 0)}{0 if em else 3}', .9); uv = (.03, .5, .5, 1)
        w.q(a, b, yy, yy + hh2, -dp, ce, uv, em=em); w.recess(a, b, yy, yy + hh2, dp, mul(tint, .8), ('l' if jl else '') + ('r' if jr else '') + ('b' if fl > 4 else ''))
        if em and near: glow(w.p((a + b) / 2, yy + hh2 / 2, .06), (b - a, hh2), w.n, norm(C[ce]['avg']) if kind in ROOM else (1, .74, .44), .38 if fl > 2 else .55)
        if kind == 'bal':   # 앞으로 나온 베란다
            cc = c2 or trim; w.bar(a - .06, b + .06, y + .0, y + .08, 0, .4, '#e8e6e0', skip=''); w.bar(a - .06, b + .06, y + .08, y + .4, .35, .4, cc, skip='b'); g.face([w.p(b + .06, y + .08, .35), w.p(a - .06, y + .08, .35), w.p(a - .06, y + .4, .35), w.p(b + .06, y + .4, .35)], tint=mul(cc, .8)); [w.bar(x, x + .05, y + .08, y + .4, 0, .36, cc, skip='bfk') for x in (a - .06, b + .01)]; r.random() < .3 and fl < 7 and w.bar(b - .5, b - .1, y + .1, y + .42, .02, .3, '#d8dad8', skip='bk'); continue
        if frame: t = .09; f = frame; w.bar(a - t, b + t, yy + hh2, yy + hh2 + t, 0, .11, f); w.bar(a - t, b + t, yy - t, yy, 0, .11, f); w.bar(a - t, a, yy, yy + hh2, 0, .11, f, skip='tb'); w.bar(b, b + t, yy, yy + hh2, 0, .11, f, skip='tb')
        elif fl < 7: w.bar(a - (0 if jl else .05), b + (0 if jr else .05), yy - .06, yy, 0, .07, trim, skip=('l' if jl else '') + ('r' if jr else '') + ('b' if fl > 2 else 't' if fl > 3 else ''))
        if near and kind in ('sq', 'bay') and fl in (3, 4, 5) and r.random() < .16: w.bar((a + b) / 2 - .29, (a + b) / 2 + .29, yy - .55, yy - .1, .02, .27, '#dcdedc', cell='m_ac')
def upper(w, sd, W, n, hh, near, r, f0=2, lintel=None):   # 2층부터 꼭대기까지
    L = w.L; ban = {}; win = sd.get('win', 'sq'); parts = sd.get('parts') or [{'w': 1, 'win': win}]; frames = sd.get('frames')
    for q in sd.get('s') or []:
        if q[1] == 'win': sc = SG.get((q[2], q[3], q[4], 2)); cw = C[sc]['w'] if sc else 1; k = min(1.05, (q[6] - q[5]) * L / cw); m = (q[5] + q[6]) / 2 * L; ban.setdefault(q[0], []).append((m - cw * k / 2, m + cw * k / 2, sc, q[3]))
        if q[1] == 'cell': m = (q[5] + q[6]) / 2 * L; h = q[3]; cw = min((q[6] - q[5]) * L, h * C[q[2]]['w'] / C[q[2]]['h']); y0 = GF + (q[0] - 2) * UF + UF * .55 - cw * C[q[2]]['h'] / C[q[2]]['w'] / 2; [ban.setdefault(f, []).append((m - cw / 2, m + cw / 2, None, 0)) for f in range(2, n + 1) if q[0] > 1 and GF + (f - 2) * UF < y0 + cw * C[q[2]]['h'] / C[q[2]]['w'] and GF + (f - 1) * UF > y0]
        if q[1] == 'text': ban.setdefault(q[0], []).append((q[5] * L, q[6] * L, None, 0))
    x0 = 0
    for p in parts:
        x1 = x0 + p['w'] * L; kinds = p.get('win', win); kinds = [kinds] if isinstance(kinds, str) else kinds
        for fl in range(f0, n + 1):
            y = GF + (fl - 2) * UF; top = hh if fl == n else y + UF; tint = w.tint
            if W.get('blocks'): tint = lin(W['blocks'][(fl + int(w.ang // 60)) % 4])
            floor(w, x0, x1, y, top, kinds[min(fl - 2, len(kinds) - 1)], W, r, fl, ban.get(fl, []), near, tint, frames[(fl - 2) % len(frames)] if frames else None, sd.get('c2'))
        x0 = x1
    for fl, L2 in ban.items():
        for a, b, sc, bg in L2:
            if sc: y = GF + (fl - 2) * UF; h2 = C[sc]['h'] * (b - a) / C[sc]['w']; m = y + UF * .5; w.bar(a - .04, b + .04, m - h2 / 2 - .04, m + h2 / 2 + .04, 0, .07, '#c9d2ce'); w.q(a, b, m - h2 / 2, m + h2 / 2, .075, sc, em=1.0); glow(w.p((a + b) / 2, m, .14), (b - a, h2), w.n, mix(bg, '#ffffff', .3), 1)

# ── 1층 가게 ──
KD = {'약국': 'h_drug', '편의점': 'h_cvs', '카페': 'h_cafe', '빵집': 'h_bake', '분식': 'h_snack', '부동산': 'h_land', '미용실': 'h_hair', '횟집': 'h_fish', '세탁소': 'h_wash', '노래방': 'h_neon'}
def ckey(k): return 'h_' + k if 'h_' + k in C else 'm_west_s_' + k
AWN = []   # 차양이 덮은 자리(기둥이 뚫고 올라가지 않게)
def awning(w, a, b, col, kind, lit=1):
    AWN.append(LineString([w.at(a, .25), w.at(b, .25)]).buffer(.3))
    col = lin(col); y1, y2, o2 = 1.17, .98, .5; n = max(4, round((b - a) / .24))
    if kind == 'barrel':   # 통통한 둥근 차양
        n = max(3, round((b - a) / .3)); A = [(0.02, 1.2), (.22, 1.17), (.4, 1.06), (.48, .92)]
        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; c = col if i % 2 == 0 else (.9, .87, .8)
            for (o0, h0), (o1, h1) in zip(A, A[1:]): g.face([w.p(u, h1, o1), w.p(v, h1, o1), w.p(v, h0, o0), w.p(u, h0, o0)], tint=c)
        g.face([w.p(a, .92, .48), w.p(a, 1.2, .02), w.p(a, .92, .02)], tint=col); g.face([w.p(b, .92, .02), w.p(b, 1.2, .02), w.p(b, .92, .48)], tint=col); g.face([w.p(b, .92, .48), w.p(a, .92, .48), w.p(a, 1.18, .02), w.p(b, 1.18, .02)], tint=mul(col, .7), em=.5); return
    for i in range(n): u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; c = col if i % 2 else (.9, .87, .8); g.face([w.p(u, y2, o2), w.p(v, y2, o2), w.p(v, y1, .02), w.p(u, y1, .02)], tint=c); w.q(u, v, y2 - .1, y2, o2, tint=c)
    g.face([w.p(b, y2, o2), w.p(a, y2, o2), w.p(a, y1, .02), w.p(b, y1, .02)], tint=mul(col, .75), em=.5)
LANE = unary_union([(lambda a, b, u: LineString([(a[0] - u[0] * 1.6, a[1] - u[1] * 1.6), (b[0] + u[0] * 1.6, b[1] + u[1] * 1.6)]).buffer(w, cap_style=2))(wp(*a), wp(*b), dirv(wp(*a), wp(*b))) for a, b, w in (   # 늘 비워 두는 길목(골목 한가운데와 양 끝)
    ((763.7, 277.9), (834.5, 422.1), .85), ((1080, 308.2), (994, 432.2), .85), ((766.2, 885.2), (682.7, 1007.6), .85), ((616.9, 352.3), (692.8, 500.6), .85), ((1216.6, 386.7), (1120.5, 528.4), .85), ((670.1, 820.4), (631.1, 881.6), .85), ((586, 467), (804.2, 359.9), .95), ((1035.5, 371.5), (1234.4, 504.6), .95), ((566.3, 838.1), (832, 1014.2), .95))])
def pot(x, z, k=1, c='#c8744c', leaf='#5a9a58', seed=0): g.lathe((x, 0, z), [(.09 * k, 0), (.13 * k, .2 * k), (.1 * k, .19 * k)], 7, c); g.ball((x, .34 * k, z), (.19 * k, .2 * k, .19 * k), leaf, 0, 7, 5, bump=.12, seed=seed)
def round_sign(w, x, y, ic, o=.42, r=.27):   # 벽에서 직각으로 나온 둥근 그림 간판
    n = 14; P = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]; ce = 'm_west_i_' + ic
    for s in (-1, 1): X = x + s * .05; V = [w.p(X, y + b * r, o - a * r * s) for a, b in P]; [g.face([w.p(X, y, o), V[i], V[(i + 1) % n]], ce, [(.5, .5), (.5 + P[i][0] * .47, .5 + P[i][1] * .47), (.5 + P[(i + 1) % n][0] * .47, .5 + P[(i + 1) % n][1] * .47)], (1, 1, 1), 1.0) for i in range(n)]
    for i in range(n): a, b = P[i], P[(i + 1) % n]; q = lambda c, X: w.p(X, y + c[1] * r, o + c[0] * r); g.face([q(a, x - .05), q(a, x + .05), q(b, x + .05), q(b, x - .05)], tint='#f4f0e8', em=.5)
    w.bar(x - .02, x + .02, y - .02, y + .02, 0, .16, '#4a4a56', skip='f'); glow(w.p(x, y - .2, o), (.4, .3), DN, (1, .85, .65), .8)
def bays(w, a, b, cell, W, near, e=1.45, h=1.08, dp=.16, open_=0):   # 가게 유리 한 칸씩
    k = max(1, round((b - a) / 2.05)); bw = (b - a) / k; bt = lin(W.get('base', W['trim'])); col = norm(C[cell]['avg'])
    for j in range(k):
        x0 = a + j * bw; p, q = x0 + .09, x0 + bw - .09; fw = (q - p) / 1.95; uv = (0, 0, 1, 1) if fw > .7 else ((max(0, 1 - fw * 1.12), 0, 1, 1) if cell[:2] == 'h_' or not open_ else (0, 0, min(1, fw * 1.1), 1)); w.wall(x0, p, 0, h, cell=None, tint=bt); w.wall(q, x0 + bw, 0, h, cell=None, tint=bt); w.q(p, q, 0, h, -dp, cell, uv, em=1.0); w.recess(p, q, 0, h, dp, mul(bt, .9), 'b'); glow(w.p((p + q) / 2, .6, .08), (q - p, .95), w.n, col, e * 1.25)
def shopfront(w, sd, W, near, r, x0=0, x1=None):
    x1 = w.L if x1 is None else x1; L = x1 - x0; Sx = sd['shops']; tot = sum(q[3] for q in Sx); bt = lin(W.get('base', W['trim']))
    while len(Sx) > 1 and L / tot < .95: Sx = Sx[:-1]; tot = sum(q[3] for q in Sx)   # 좁으면 가게 수를 줄임
    w.wall(x0, x1, 1.08, GF, cell=None, tint=bt); x = x0
    for i, q in enumerate(Sx):
        t, bg, fg, w0 = q[:4]; o = q[4] if len(q) > 4 else {}; ww = w0 / tot * L; a, b = x + .05, x + ww - .05; m = (a + b) / 2; ce = ckey(o['k']) if o.get('k') else KD.get(t, 'h_eat'); bays(w, x, x + ww, ce, W, near, open_=o.get('st', 0)); sc = SG.get((t, bg, fg, 0)); st = o.get('t') or (['box', 'box', 'plate'][r.randrange(3)]); y0 = 1.16 if not o.get('aw') else 1.22; sh = .46 if not o.get('aw') else .4
        if o.get('aw'): awning(w, a, b, o['aw'], 'barrel' if (i + int(abs(w.ang))) % 2 else 'stripe'); glow(w.p(m, .95, .3), (ww * .8, .3), DN, WARM, 1.3)
        if st == 'wood': w.bar(a, b, y0, y0 + sh, 0, .1, '#6a4028', cell='t_west_slat', ct=(.75, .62, .55), cem=0); [(w.bar(e - .025, e + .025, y0 + sh - .06, y0 + sh, .1, .3, '#3a2a24', skip='k'), g.ball(w.p(e, y0 + sh - .13, .28), .07, '#ffe2a0', 1.7, 7, 5)) for e in (a + .2, b - .2)]
        else: w.bar(a, b, y0, y0 + sh, 0, .13 if st == 'box' else .07, bg, .62 if st == 'box' else .5, 'b' if o.get('aw') else '')
        if sc: cw, ch = C[sc]['w'], C[sc]['h']; k = min(1.08, (b - a - .06) / cw, (sh - .03) / ch); w.q(m - cw * k / 2, m + cw * k / 2, y0 + sh / 2 - ch * k / 2, y0 + sh / 2 + ch * k / 2, .137 if st == 'box' else .106 if st == 'wood' else .077, sc, em=1.05)
        glow(w.p(m, y0 + .2, .2), (ww * .9, .4), w.n, mix(bg, '#ffffff', .3), 1.0); st != 'wood' and not o.get('aw') and (w.bar(a + .05, b - .05, y0 - .05, y0 - .02, .03, .09, '#ffe6b0', 1.5, skip='lrt'), glow(w.p(m, y0 - .07, .22), (ww * .85, .22), DN, WARM, 1.1))
        if near:
            if o.get('i'): round_sign(w, b - .1 if i % 2 else a + .1, 1.98 if not o.get('aw') else 2.02, o['i'])
            if t in ('약국', '카페', '빵집', '미용실', '서점', '스터디카페', '꽃집', '은행') and ww > 1.2: p = w.at(a + .12, .22); LANE.distance(Point(p)) > .5 and (pot(*p, .95, r.choice(['#c8744c', '#e8dcc8', '#5a6a7a']), r.choice(['#5a9a58', '#4a8a62', '#78a84a']), i), solid('c', *p, .13))
            if t in ('편의점', '문구점') and ww > 1.5: p = w.at(b - .36, .25); v = r.randrange(2); w.bar(b - .64, b - .08, 0, 1.0, .06, .44, ['#b8302a', '#2a5ab0'][v], skip='bk', cell=f'm_vend{v}', cem=1.0); sbx(*p, .56, .42, w.ry); glow(w.p(b - .36, .65, .5), (.5, .5), w.n, (.85, .95, 1), 2.2)
            if t in ('카페', '분식', '국수', '치킨', '고깃집', '만화카페', '라면') and ww > 1.3: p = w.at(a + .42, .4); e = {'카페': 1, '만화카페': 1, '분식': 2}.get(t, 0); f2 = w.ry + r.uniform(-.3, .3); LANE.distance(Point(p)) > .4 and (g.box((p[0], 0, p[1]), (.38, .58, .1), f2, '#6a4428', cells={'f': (f'm_west_menu{e}', .8), 'k': (f'm_west_menu{e}', .8)}), solid('c', *p, .18))
            if o.get('st') and ww > 1: p = w.at(m, .42); n = max(1, int((ww - .2) / .62)); [(w.bar(m - n * .31 + j * .62 + .03, m - n * .31 + j * .62 + .59, 0, .34, .2, .6, '#a87444', cell='m_crate', skip='bk'), [g.ball(w.p(m - n * .31 + j * .62 + .14 + c * .17, .37, .32 + d * .17), .085, ['#e84030', '#ffb03c', '#8ac84a', '#f2d84a', '#b85ac0', '#ff8a6a'][(j + i) % 6], 0, 6, 4) for c in range(3) for d in range(2)]) for j in range(n)]; sbx(*p, n * .62, .44, w.ry)
        x += ww
def base1(w, sd, W, near, r, gap):
    k = sd.get('ground', 'none'); L = w.L; bt = lin(W.get('base', W['trim'])); wall = lambda a, b, c, d: w.wall(a, b, c, d, cell=None, tint=bt); trim = W['trim']
    CELL = {'hall': 'h_lobby', 'hosp': 'm_west_s_hosp', 'er': 'm_west_s_hosp', 'kino': 'm_west_s_kino', 'mart': 'h_cvs', 'bank': 'm_west_s_atm', 'show': 'm_west_s_phone', 'kids': 'm_west_s_kids', 'book': 'm_west_s_book', 'grand': 'h_lobby', 'gate': 'm_west_s_hanok', 'hanok': 'm_west_s_hanok', 'arc': None}
    if k in CELL and L > 1.7:
        ce = CELL[k]
        if k == 'arc':   # 통로 안쪽: 작은 가게 + 위에 벽보·네온
            q = max(1, round(L / 2.3)); cs = ['m_west_s_book', 'h_hair', 'm_west_s_toy', 'h_wash', 'm_west_s_cloth', 'm_west_s_flower']; wall(0, L, 1.1, GF)
            for i in range(q): m = (i + .5) * L / q; c = cs[(i * 2 + r.randrange(2)) % 6]; ww = min(2.0, L / q - .2); wall(i * L / q, m - ww / 2, 0, 1.1); wall(m + ww / 2, (i + 1) * L / q, 0, 1.1); w.q(m - ww / 2, m + ww / 2, 0, 1.1, -.08, c, em=.98); w.recess(m - ww / 2, m + ww / 2, 0, 1.1, .08, mul(bt, .9), 'b'); glow(w.p(m, .6, .06), (ww, 1), w.n, norm(C[c]['avg']), 2.2); w.bar(m - ww / 2, m + ww / 2, 1.14, 1.2, 0, .1, ['#ff8ab0', '#ffd23c', '#5ad8ff'][i % 3], 1.3); wall(i * L / q, (i + 1) * L / q, GF, BP); w.q(m - .4, m + .4, 1.42, 2.57, .02, f'm_west_mv{(i + r.randrange(4)) % 4}', em=.9); w.bar(m - .45, m + .45, 1.37, 2.62, 0, .015, '#f4e8d0')
            return
        q = max(1, round(L / (2.3 if k not in ('hanok',) else 2.05))); ww = min(2.0, L / q - .14); wall(0, L, 1.1, GF)
        for i in range(q):
            m = (i + .5) * L / q; c = ce
            if k == 'mart': c = ['h_cvs', 'h_lobby', 'm_west_s_veg', 'h_lobby'][i % 4]
            if k == 'bank' and i % 2: c = 'h_lobby'
            if k == 'show' and i % 2: c = 'm_west_tv'
            wall(i * L / q, m - ww / 2, 0, 1.1); wall(m + ww / 2, (i + 1) * L / q, 0, 1.1); w.q(m - ww / 2, m + ww / 2, .0, 1.1, -.16, c, em=1.0); w.recess(m - ww / 2, m + ww / 2, 0, 1.1, .16, mul(bt, .9), 'b'); glow(w.p(m, .6, .08), (ww, 1), w.n, norm(C[c]['avg']), 1.8)
        if k in ('hall', 'hosp', 'er', 'grand', 'mart', 'kino', 'bank'):   # 앞으로 나온 지붕 + 밑등
            a, b = (L * .12, L * .88) if L > 4 else (.05, L - .05); d = .74 if k != 'kino' else 1.0; y0 = 1.2 if k != 'kino' else 1.62; c = {'hall': W['trim'], 'hosp': '#8ad0cc', 'bank': '#c4ccd8'}[k] if k in ('hall', 'hosp', 'bank') else R_ if (R_ := {'er': '#e02c3c', 'grand': '#2a3a6a', 'mart': '#e23b3b', 'kino': '#8c1c34'}[k]) else 0; w.bar(a, b, y0, y0 + (.14 if k != 'kino' else .5), 0, d, c, skip='k'); n = max(2, round((b - a) / .42)); k != 'kino' and [w.bar(a + (b - a) * i / n - .02, a + (b - a) * i / n + .02, y0 + .14, y0 + .175, .02, d - .03, lt(c, .35), skip='kb') for i in range(1, n)]; k != 'kino' and w.bar(a - .03, b + .03, y0 + .02, y0 + .19, d - .03, d + .02, lt(c, .5), skip='k'); w.bar(a + .1, b - .1, y0 - .02, y0, .1, d - .1, '#fff2cc', 1.6, skip='tlrf'); glow(w.p((a + b) / 2, y0 - .05, d * .5), (b - a - .3, d * .7), DN, (1, .86, .6), 1.9)
            if k in ('grand', 'er', 'hosp'): [(g.tube(w.p(x, 0, d - .12), w.p(x, y0, d - .12), .05, .05, 8, '#e8d8a8' if k == 'grand' else '#e8ecee', cap=False), solid('c', *w.at(x, d - .12), .08)) for x in (a + .15, b - .15)]
            if k == 'kino': w.q(a + .05, b - .05, y0 + .02, y0 + .48, d + .01, 'm_west_now', em=1.1); n = max(2, int(L / 1.15)); [(w.bar(x - .43, x + .43, .06, 1.27, -.02, .06, '#ffc85a', .3), w.cellq(f'm_west_mv{i % 4}', x, .665, .78, 1.12, .066, 1.0)) for i, x in enumerate([L / q * j for j in range(1, q)])]
            if k == 'er': w.bar(L * .3, L * .7, 1.42, 1.86, .3, .4, '#e02c3c', 1, 'k', 'm_west_er', 1.2); glow(w.p(L / 2, 1.5, .8), (1.6, .5), w.n, (1, .2, .2), 4)
        if k in ('hanok', 'gate'): [(w.bar(x - .07, x + .07, 0, GF, 0, .1, '#5a3420'), ) for x in np.linspace(.08, L - .08, q + 1)]; w.bar(0, L, 1.16, 1.3, 0, .14, '#6a4028'); [(g.tube(w.p(x, 1.3, .3), w.p(x, 1.18, .3), .008, .008, 3, '#3a2a24', cap=False), g.ball(w.p(x, 1.04, .3), (.1, .14, .1), '#ff9a4a' if j % 2 else '#ffe0a0', 1.4, 8, 6), glow(w.p(x, .92, .3), (.3, .3), DN, (1, .6, .3), 3)) for j, x in enumerate(np.linspace(L / q * .5, L - L / q * .5, q))]
        return
    if k == 'park' and L > 2.4:
        q = max(1, int((L - .3) / 2.5)); c = 0; wall(0, L, 1.35, GF)
        for i in range(q): m = (i + .5) * L / q; wall(c, m - 1, 0, 1.35); w.q(m - 1, m + 1, 0, 1.35, -.14, 'm_gar' if i % 2 == 0 else 'm_shut0', em=.7 if i % 2 == 0 else 0); w.recess(m - 1, m + 1, 0, 1.35, .14, mul(bt, .7), 'b'); c = m + 1; i % 2 == 0 and glow(w.p(m, .7, .06), (1.8, 1), w.n, (.9, 1, .85), 1.4)
        wall(c, L, 0, 1.35); return
    wall(0, L, 0, GF)
    if gap < 1.25: return
    if k == 'win':
        q = max(1, round(L / 1.9))
        for i in range(q):
            m = (i + .5) * L / q
            if L > 3 and i == q // 2: w.q(m - .3, m + .3, 0, 1.08, .02, 'm_door0', em=.6); w.bar(m - .45, m + .45, 1.14, 1.22, 0, .4, trim, skip=''); glow(w.p(m, 1.1, .25), (.5, .2), DN, WARM, 2.4); continue
            on = r.random() < .75; ce = f'b_{W.get("fr", "w")}{int(on)}{r.randrange(2)}'; ww = min(1.5, L / q - .25); w.q(m - ww / 2, m + ww / 2, .5, 1.1, .015, ce, em=.92 if on else 0); w.bar(m - ww / 2 - .05, m + ww / 2 + .05, .44, .5, 0, .07, trim, skip='b'); on and glow(w.p(m, .8, .08), (ww, .6), w.n, (1, .78, .48), 1.5)
    elif L > 1.5:   # 가게 없는 옆벽: 뒷문·벽보·실외기·계량기·등
        m = L * (.25 + .3 * r.random()); w.q(m - .28, m + .28, 0, 1.05, .02, 'm_door1' if r.random() < .6 else 'm_door0', em=.4); w.bar(m - .38, m + .38, 1.13, 1.2, 0, .32, trim, skip=''); g.ball(w.p(m + .42, 1.3, .1), .055, '#ffe2a0', 1.8, 6, 5); glow(w.p(m + .2, 1.28, .22), (.3, .3), DN, WARM, 3.2)
        x = m + .7
        while near and x < L - .75: j = r.randrange(5); (w.q(x, x + .42, .42, 1.0, .012, f'm_post{r.randrange(4)}') if j < 2 else (w.bar(x, x + .6, .05, .52, .02, .28, '#dcdedc', cell='m_ac', skip='k'), sbx(*w.at(x + .3, .15), .6, .28, w.ry)) if j == 2 and LANE.distance(Point(w.at(x + .3, .15))) > .3 else w.bar(x, x + .2, .5, .82, 0, .1, '#c9ccd0') if j == 3 else w.bar(x + .1, x + .17, .0, GF, .02, .09, '#c9b46a', skip='tb')); x += .75
def signs(w, sd, W, n, hh, near):
    L = w.L; N2 = (lambda v: v)(w.n)
    for q in sd.get('s') or []:
        fl, kd = q[0], q[1]; y = GF - .5 if fl == 1 else GF + (fl - 2) * UF
        if kd == 'over':
            t, bg, fg, a, z = q[2:7]; ww = (z - a) * L; m = (a + z) / 2 * L; yy = 1.14 if fl == 1 else y + UF * .81; w.bar(a * L + .02, z * L - .02, yy, yy + .46, 0, .14, bg, .6, '' if fl < 4 else 't'); sc = SG.get((t, bg, fg, 0))
            if sc: cw, ch = C[sc]['w'], C[sc]['h']; k = min(1.0, (ww - .06) / cw, .45 / ch); w.q(m - cw * k / 2, m + cw * k / 2, yy + .23 - ch * k / 2, yy + .23 + ch * k / 2, .147, sc, em=1.05)
            glow(w.p(m, yy + .22, .22), (ww, .42), w.n, mix(bg, '#ffffff', .3), 1.2)
        if kd == 'cell':
            nm, h, em, a, z = q[2:7]; m = (a + z) / 2 * L; asp = C[nm]['w'] / C[nm]['h']; cw = min((z - a) * L, h * asp); ch = cw / asp; yy = 1.18 + ch / 2 if fl == 1 else y + UF * .55; w.bar(m - cw / 2 - .05, m + cw / 2 + .05, yy - ch / 2 - .05, yy + ch / 2 + .05, 0, .12, '#2a2834'); w.cellq(nm, m, yy, cw, ch, .127, em); glow(w.p(m, yy, .22), (cw, ch), w.n, norm(C[nm]['avg']), 1.5)
        if kd == 'text': t, _, fg, a, z = q[2:7]; w.text(t, (a + z) / 2 * L, y + UF * .5, (z - a) * L * .94, .72, fg, 1.05 if lum(fg) > .12 else .5, .03, .06); glow(w.p((a + z) / 2 * L, y + .5, .45), ((z - a) * L, .5), (-w.n[0], -w.n[1]), norm(lin(fg)), 1.4)
    for k, x in (('v0', .3), ('v1', L - .3)):   # 벽에서 직각으로 나온 양면 간판: 사람 눈에 들어오는 높이부터
        L2 = sd.get(k) or []; hs = [C[SG[(t, bg, fg, 1)]]['h'] * 1.12 if (t, bg, fg, 1) in SG else 1 for t, bg, fg in L2]; y = min(hh - .1, 2.25 + sum(hs) + .08 * len(hs))
        for (t, bg, fg), h in zip(L2, hs):
            sc = SG.get((t, bg, fg, 1)); y1, y0 = y, y - h; y = y0 - .08; o0, o1 = .14, .72
            if y0 < 1.75: break
            for s in (-1, 1): X = x + s * .08; f = [w.p(X, y0, o1), w.p(X, y0, o0), w.p(X, y1, o0), w.p(X, y1, o1)]; f = f if s > 0 else [f[1], f[0], f[3], f[2]]; g.face(f, sc, em=1.05); glow(w.p(x + s * .16, (y0 + y1) / 2, .43), (.5, h), (w.u[0] * s, w.u[1] * s), mix(bg, '#ffffff', .3), 1.1)
            w.bar(x - .08, x + .08, y0, y1, o0, o1, mul(lt(bg, .15), .9), .55, 'k'); [w.bar(x - .03, x + .03, v, v + .06, 0, o0, '#5a5c66', skip='f') for v in (y0 + .14, y1 - .2)]; glow(w.p(x, y0 - .05, .43), (.2, .5), DN, mix(bg, '#ffffff', .3), 1.2)
def neon(w, y0, y1, col, near):   # 벽 둘레 네온 줄
    t = .055; L = w.L; [w.bar(x, x + t, y0, y1, .02, .08, col, 1.5, skip='tb') for x in (.06, L - .06 - t)]; [w.bar(.06, L - .06, y, y + t, .02, .08, col, 1.5, skip='lr') for y in (y0, y1 - t)]; [glow(w.p(L / 2, y, .4), (L, .2), (-w.n[0], -w.n[1]), norm(lin(col)), 2.6) for y in (y0 + .1, y1 - .2)]; [glow(w.p(x, (y0 + y1) / 2, .4), (.2, y1 - y0), (-w.n[0], -w.n[1]), norm(lin(col)), 1.8) for x in (.2, L - .2)]
def decor(w, sd, W, n, hh, near, r, f0):
    L = w.L; trim = W['trim']; y0 = GF + (f0 - 2) * UF
    for d in sd.get('deco') or []:
        if d == 'zig':   # 벽을 가로지르는 번개 네온
            c = sd.get('neon', '#ff5ab0'); m = 6; P = [(.3 + (L - .6) * i / m, hh - .55 - (i % 2) * .42) for i in range(m + 1)]
            for (a, b), (e, f) in zip(P, P[1:]): g.face([w.p(a, b - .05, .1), w.p(e, f - .05, .1), w.p(e, f + .05, .1), w.p(a, b + .05, .1)], tint='#ffe05a', em=1.5)
        if d == 'up':   # 아래에서 비추는 벽등
            for x in np.linspace(.5, L - .5, max(2, round(L / 2.1))): g.ball(w.p(x, GF + .1, .12), .06, '#ffe6b0', 1.6, 6, 4); glow(w.p(x, GF + .2, .28), (.25, .5), (-w.n[0], -w.n[1]), (1, .78, .45), 9)
        if d == 'cols':   # 은행 기둥
            q = max(2, round(L / 2.3) + 1); [(g.lathe((*w.p(x, 0, .3)[:1], 0, w.p(x, 0, .3)[2]), [(.2, 0), (.2, .12), (.14, .18), (.125, 1.5), (.19, 1.6), (.2, GF)], 10, '#f4ecdc'), solid('c', *w.at(x, .3), .2)) for x in np.linspace(.22, L - .22, q)]; w.bar(0, L, GF, GF + .26, 0, .52, '#f4ecdc', skip='k'); w.bar(.1, L - .1, GF - .03, GF, .1, .45, '#fff0c8', 1.4, skip='tlrf'); glow(w.p(L / 2, GF - .06, .32), (L * .9, .3), DN, (1, .84, .56), 3)
        if d == 'stripe':   # 마트 색 띠
            for y, c, h in ((GF + .02, '#e23b3b', .22), (GF + .24, '#ffd23c', .14), (hh - .3, '#e23b3b', .22)): w.bar(0, L, y, y + h, 0, .06, c, skip='lr')
        if d == 'bulbs': y = GF + UF * .55; [[g.ball(w.p(x, yy, .1), .05, '#fff0b8' if (i + j) % 2 else '#ffb84a', 1.8, 5, 4) for i, x in enumerate(np.linspace(.2, L - .2, max(3, round(L / .55))))] for j, yy in enumerate((hh - .2,))]; w.bar(0, L, hh - .34, hh - .28, 0, .06, '#ffc85a', .6, skip='lr'); w.bar(0, L, hh - .12, hh - .06, 0, .06, '#ffc85a', .6, skip='lr')
        if d == 'fins': q = max(2, round(L / .98)); [w.bar(x - .035, x + .035, GF + .1, hh - .05, 0, .17, '#c8905c', skip='tb') for x in [L * i / q for i in range(1, q)] if not any(k[1] != 'win' and k[-2] * L - .1 < x < k[-1] * L + .1 and k[1] == 'text' for k in sd.get('s') or [])]
        if d == 'green': q = max(2, round(L / 1.95)); [w.bar(x - .06, x + .06, GF, hh, 0, .13, '#5aa86a' if i % 2 else '#8aca7a', skip='tb') for i, x in enumerate([L * i / q for i in range(q + 1)])]
        if d == 'ivy':   # 담쟁이
            for k in range(int(L * 1.6)): x = r.choice([r.uniform(.1, .7), r.uniform(L - .7, L - .1), r.uniform(.1, L - .1)]); yy = r.choice([GF + r.random() * UF * (n - 1), hh - r.random() * .5]); s = r.uniform(.16, .3); g.ball(w.p(x, yy, .03), (s * abs(w.u[0]) + .07, s * .9, s * abs(w.u[1]) + .07), r.choice(['#4a8a4e', '#5a9a58', '#3f7a4c', '#7aa84a']), 0, 6, 4, bump=.2, seed=k)
        if d == 'stair' and near:   # 바깥 철 계단
            a, b = (.5, L - .5) if L < 6 else (L * .25, L * .25 + 4.6); o0, o1 = .06, .62; q = 7
            for fl in range(2, min(n, 5) + 1):
                yb, yt = (0 if fl == 2 else GF + (fl - 3) * UF), GF + (fl - 2) * UF; s = 1 if fl % 2 else -1; A, B = (a + .6, b - .6) if s > 0 else (b - .6, a + .6); w.bar(min(B, B + s * .6), max(B, B + s * .6), yt - .06, yt, 0, o1, '#7a6a78', skip='')
                for i in range(q): x = A + (B - A) * (i + .5) / q; yy = yb + (yt - yb) * (i + 1) / q; w.bar(x - .17, x + .17, yy - .04, yy, .08, o1 - .04, '#8a7a88', skip='lrk')
                for o in (o1,): g.face([w.p(A, yb - .02, o), w.p(B, yt - .1, o), w.p(B, yt + .02, o), w.p(A, yb + .1, o)][::s], tint='#c8543c'); g.face([w.p(A, yb - .02, o - .03), w.p(B, yt - .1, o - .03), w.p(B, yt + .02, o - .03), w.p(A, yb + .1, o - .03)][::-s], tint='#c8543c'); [g.face([w.p(A, yb + .44, o), w.p(B, yt + .4, o), w.p(B, yt + .46, o), w.p(A, yb + .5, o)][::k * s], tint='#c8543c') for k in (1, -1)]
                [w.bar(x - .025, x + .025, yb + (yt - yb) * t2, yb + (yt - yb) * t2 + .46, o1 - .04, o1, '#c8543c', skip='tb') for x, t2 in ((A, 0), ((A + B) / 2, .5), (B, 1))]
            c = w.at((a + b) / 2, .34); sbx(*c, b - a, .62, w.ry); glow(w.p((a + b) / 2, GF - .1, .3), (1.5, .3), DN, WARM, 2.5)
    if sd.get('neon'): neon(w, y0 + .03, hh - .04, sd['neon'], near)

# ── 옥상 물건(점토처럼 둥근 큰 모양 = 멀리서 보이는 길잡이) ──
def TX(x, z, ry, k=1): K, S = math.cos(ry), math.sin(ry); return lambda a, b, c=0: (x + (a * K + c * S) * k, b, z + (-a * S + c * K) * k)
def t_house(p, y, ry, k, W, r): g.box((p[0], y, p[1]), (1.5, 1.05, 1.2), ry, lt(W['wall'][1], .25)); g.box((p[0], y + 1.05, p[1]), (1.7, .1, 1.4), ry, W['trim'], skip=''); f = TX(*p, ry); q = f(0, 0, .61); g.box((q[0], y, q[2]), (.5, .85, .02), ry, '#5a7a8a', cells={'f': ('m_door0', .8)}); glow((q[0], y + .7, q[2]), (.4, .3), (math.sin(ry), math.cos(ry)), WARM, 1.5)
def t_tank(p, y, ry, k, W, r): c = '#f0b83c' if r.random() < .5 else '#4a9ad0'; [g.box((*[f for f in TX(*p, ry)(a, y, e)],), (.08, .3, .08), ry, '#6a6c74') for a in (-.33, .33) for e in (-.33, .33)]; g.lathe((p[0], y + .3, p[1]), [(.5, 0), (.54, .16), (.54, .34), (.5, .42), (.54, .5), (.54, .68), (.42, .9), (0, 1.0)], 12, c)
def t_ac(p, y, ry, k, W, r): f = TX(*p, ry); [g.box(f(a * .74, y, 0), (.64, .52, .34), ry, '#dcdedc', cells={'f': ('m_ac', 0)}) for a in (-1, 0, 1)]
def t_beacon(p, y, ry, k, W, r): g.tube((p[0], y + 1.0, p[1]), (p[0], y + 3.0, p[1]), .05, .02, 5, '#c8ccd4', cap=False); g.ball((p[0], y + 3.0, p[1]), .1, '#ff3a3a', 1.6, 7, 5)
def t_garden(p, y, ry, k, W, r):   # 옥상 쉼터: 파라솔·화분·전구 줄
    f = TX(*p, ry); g.box(f(0, y, 0), (2.6, .06, 2.0), ry, '#b8825a')
    for a, c in ((-.7, '#ff8a6a'), (.7, '#ffe08a')): q = f(a, 0, .1); g.tube((q[0], y, q[2]), (q[0], y + 1.25, q[2]), .025, .025, 5, '#f4f0e8', cap=False); g.lathe((q[0], y + 1.05, q[2]), [(.6, 0), (.3, .16), (0, .24)], 8, c); g.lathe((q[0], y, q[2]), [(.05, 0), (.05, .36), (.3, .38), (.3, .42), (0, .43)], 8, '#f4e4cc')
    P = [f(a, y + 1.5, b) for a, b in ((-1.3, -1), (1.3, -1), (1.3, 1), (-1.3, 1))]; [g.tube((q[0], y, q[2]), q, .03, .03, 5, '#6a4a3a', cap=False) for q in P]
    for a, b in zip(P, P[1:] + P[:1]): [g.ball((a[0] + (b[0] - a[0]) * t, a[1] - .5 * t * (1 - t), a[2] + (b[2] - a[2]) * t), .055, '#ffe2a0', 1.7, 5, 4) for t in (.1, .3, .5, .7, .9)]
    glow(f(0, y + 1.45, 0), (2.2, 1.6), DN, WARM, 5); [pot(*(f(a, 0, b)[i] for i in (0, 2)), 1.0) if 0 else g.ball(f(a, y + .2, b), (.22, .26, .22), '#5a9a58', 0, 7, 5, bump=.15) for a, b in ((-1.1, -.8), (0, -.85), (1.1, -.8))]
def t_tooth(p, y, ry, k, W, r):
    f = TX(*p, ry, k); w1 = '#ffffff'; g.box((p[0], y, p[1]), (1.2 * k, .16, .7 * k), ry, '#4ab4f0'); [g.lathe((*f(a, y + .16, 0),), [(.06 * k, 0), (.13 * k, .2 * k), (.19 * k, .5 * k)], 9, w1, .3) for a in (-.2, .2)]; [g.ball(f(a, y + (.16 + .72 * k), 0), (.3 * k, .32 * k, .27 * k), w1, .3, 10, 7) for a in (-.17, .17)]; [g.ball(f(a, y + .16 + .74 * k, .26), (.035 * k, .05 * k, .03 * k), '#2a2a3a', 0, 5, 4) for a in (-.12, .12)]; [g.ball(f(a, y + .16 + .66 * k, .24), (.05 * k, .03 * k, .03 * k), '#ff9ab0', .4, 5, 4) for a in (-.22, .22)]; glow(f(0, y + .3, .9), (1.4, .6), (-math.sin(ry), -math.cos(ry)), (.8, .95, 1), 3)
def t_mic(p, y, ry, k, W, r):
    f = TX(*p, ry, k); b = np.array(f(-.32, y + .1, 0)); e = np.array(f(.25, y + 1.05 * k, 0)); g.box((p[0], y, p[1]), (1.1 * k, .14, .8 * k), ry, '#3a2a5c'); g.tube(b, e, .1 * k, .2 * k, 10, '#4a4a60'); d = (e - b) / np.linalg.norm(e - b); m = e + d * .1 * k; g.tube(e, m, .24 * k, .24 * k, 10, '#ffd23c', .6, cap=False); g.ball(m + d * .2 * k, .32 * k, '#ff7ac0', .7, 12, 8); [g.ball(f(a, y + h * k, c), .05 * k, q, 1.5, 6, 4) for a, h, c, q in ((-.6, .9, .2, '#ffe05a'), (-.4, 1.35, -.1, '#5ad8ff'), (.75, .75, .2, '#ffe05a'), (.7, 1.6, 0, '#5ad8ff'))]; glow((p[0], y + 1.8 * k, p[1]), (2, 2), DN, (1, .5, .8), 3)
def t_hen(p, y, ry, k, W, r):
    f = TX(*p, ry, k); c = '#fff6e4'; g.ball(f(0, y + .52 * k, 0), (.5 * k, .46 * k, .42 * k), c, .25, 11, 8); g.ball(f(.36, y + .92 * k, 0), (.26 * k, .3 * k, .25 * k), c, .25, 10, 7); [g.ball(f(.3 + a * .11, y + (1.2 + (a == 1) * .04) * k, 0), .09 * k, '#e8303c', .4, 7, 5) for a in (0, 1, 2)]; g.tube(f(.56, y + .92 * k, 0), f(.76, y + .88 * k, 0), .08 * k, .005, 6, '#ffb02c', .3, cap=False); g.ball(f(.58, y + .78 * k, 0), (.06 * k, .1 * k, .05 * k), '#e8303c', .3, 6, 5); [g.ball(f(.5, y + 1.0 * k, s * .19), .045 * k, '#22222c', 0, 6, 4) for s in (-1, 1)]; [g.ball(f(-.05, y + .55 * k, s * .4), (.27 * k, .2 * k, .1 * k), '#ffe2b8', .2, 7, 5) for s in (-1, 1)]; [g.ball(f(-.5, y + (.75 + i * .1) * k, (i - 1) * .1), (.14 * k, .16 * k, .08 * k), '#ffe2b8', .2, 6, 5) for i in range(3)]; [g.tube(f(a, y, .12 * s), f(a, y + .2 * k, .12 * s), .035 * k, .035 * k, 5, '#ffb02c', .3, cap=False) for a, s in ((0, 1), (.05, -1))]; glow(f(.2, y + .3, .9), (1.4, .6), (-math.sin(ry), -math.cos(ry)), WARM, 4)
def t_corn(p, y, ry, k, W, r):
    g.lathe((p[0], y, p[1]), [(.34 * k, 0), (.5 * k, .78 * k), (.53 * k, .8 * k), (.53 * k, .86 * k), (.48 * k, .86 * k)], 16, '#ffffff', .35); n = 8; f = TX(*p, 0, k)
    for i in range(n): a0, a1 = [2 * math.pi * (i + v) / n for v in (0, .5)]; q = lambda a, R0, h: (p[0] + math.cos(a) * R0 * k, y + h * k, p[1] - math.sin(a) * R0 * k); g.face([q(a0, .35, 0), q(a1, .35, 0), q(a1, .51, .78), q(a0, .51, .78)], tint='#f0384c', em=.45)
    R2 = random.Random(3)
    for i in range(16): a = i * 2.4; d = .4 * math.sqrt(i / 16) ; g.ball((p[0] + math.cos(a) * d * k, y + (1.12 - d * .55) * k, p[1] + math.sin(a) * d * k), R2.uniform(.13, .17) * k, R2.choice(['#fff6d0', '#fff0b0', '#ffe89a']), .45, 6, 5, bump=.25, seed=i)
    glow((p[0], y + 2.2 * k, p[1]), (1.5, 1.5), DN, WARM, 4)
def t_pencil(p, y, ry, k, W, r):   # 기울어 꽂힌 큰 연필
    f = TX(*p, ry, k); a = np.array(f(-.35, y + .1, 0)); b = np.array(f(.25, y + 1.25 * k, 0)); d = (b - a) / np.linalg.norm(b - a); R0 = .17 * k; q = lambda t: a + d * t * k; g.tube(q(0), q(.18), R0, R0, 8, '#ff8ab0', .3); g.tube(q(.18), q(.28), R0 * 1.06, R0 * 1.06, 8, '#d8dce4', .2); g.tube(q(.28), q(1.2), R0, R0, 8, '#ffc83c', .4, cap=False); g.tube(q(1.2), q(1.42), R0, R0 * .35, 8, '#f4dcb0', .3, cap=False); g.tube(q(1.42), q(1.54), R0 * .35, .002, 8, '#2a2a34', cap=False); g.lathe((*f(-.3, y, 0),), [(.5 * k, 0), (.5 * k, .1), (.4 * k, .3 * k), (0, .34 * k)], 12, '#5ab8f0', .2); glow(f(0, y + .4, .9), (1.4, .8), (-math.sin(ry), -math.cos(ry)), WARM, 4)
def t_cone(p, y, ry, k, W, r):
    g.lathe((p[0], y, p[1]), [(.03 * k, .02), (.12 * k, .2 * k), (.34 * k, .78 * k), (.38 * k, .8 * k), (.38 * k, .88 * k), (.3 * k, .9 * k)], 12, '#f0b05a', .25); g.lathe((p[0], y, p[1]), [(.4 * k, 0), (.4 * k, .1), (.2 * k, .16)], 12, '#ffffff'); [g.ball((p[0] + a * k, y + h * k, p[1] + b * k), q2 * k, c, .4, 10, 7) for a, h, b, q2, c in ((-.16, 1.08, .05, .28, '#fff4c8'), (.17, 1.08, -.03, .28, '#ff9ac0'), (0, 1.4, 0, .28, '#a8e8d8'))]; g.ball((p[0], y + 1.72 * k, p[1]), .1 * k, '#ff3a4c', .7, 8, 6); glow((p[0], y + 2.6 * k, p[1]), (1.6, 1.6), DN, (1, .8, .85), 4)
def t_cup(p, y, ry, k, W, r):
    f = TX(*p, ry, k); g.lathe((p[0], y, p[1]), [(.62 * k, .02), (.66 * k, .06 * k), (.3 * k, .1 * k)], 14, '#fff4e4', .3); g.lathe((p[0], y + .08 * k, p[1]), [(.24 * k, 0), (.4 * k, .14 * k), (.46 * k, .5 * k), (.42 * k, .5 * k)], 14, '#ff8a6a', .35); g.lathe((p[0], y + .5 * k, p[1]), [(.43 * k, 0), (0, .01)], 14, '#6a3a20', .3); P = [f(.44 + .22 * math.sin(t), y + (.36 + .15 * math.cos(t)) * k, 0) for t in np.linspace(.3, 2.85, 6)]; [g.tube(a, b, .05 * k, .05 * k, 6, '#ff8a6a', .35, cap=False) for a, b in zip(P, P[1:])]; [g.ball(f(a, y + h * k, 0), q * k, '#ffffff', .55, 7, 5) for a, h, q in ((-.12, .74, .09), (-.05, .9, .11), (-.14, 1.08, .13), (.14, .8, .08), (.2, .96, .1))]; glow((p[0], y + 1.8 * k, p[1]), (1.5, 1.5), DN, WARM, 4)
def t_fish(p, y, ry, k, W, r):   # 큰 붕어빵
    f = TX(*p, ry, k); c = '#e0944a'; g.box((p[0], y, p[1]), (1.3 * k, .14, .6 * k), ry, '#7a4428'); g.ball(f(-.05, y + .55 * k, 0), (.55 * k, .36 * k, .2 * k), c, .35, 12, 8) if 0 else None; V = lambda a, b, c2: f(a, y + b * k, c2)
    n = 14; O = [(-.62, .52), (-.5, .72), (-.25, .84), (.05, .84), (.3, .72), (.45, .6), (.75, .84), (.78, .5), (.75, .2), (.45, .44), (.28, .3), (.02, .2), (-.28, .22), (-.52, .36)]; T2 = .15
    for s in (1, -1): cc = V(-.1, .54, s * (T2 + .1)); [g.mesh([cc, V(*O[i], s * T2), V(*O[(i + 1) % n], s * T2)], [[0, 2, 1] if s > 0 else [0, 1, 2]], c, .4) for i in range(n)]
    [g.face([V(*O[i], T2), V(*O[(i + 1) % n], T2), V(*O[(i + 1) % n], -T2), V(*O[i], -T2)][::-1], tint='#c87a34', em=.35) for i in range(n)]
    for s in (1, -1): g.ball(V(-.4, .6, s * (T2 + .05)), .055 * k, '#3a2418', 0, 7, 5); [g.ball(V(-.12 + i * .16, .56 + (j - .5) * .2, s * (T2 + .06 - i * .015)), (.075 * k, .06 * k, .03 * k), '#f0b06a', .4, 6, 4) for i in range(3) for j in range(2)]
    glow(f(0, y + .4, 1.0), (1.6, .8), (-math.sin(ry), -math.cos(ry)), WARM, 4)
def t_steam(p, y, ry, k, W, r):   # 만두 찜통
    [g.lathe((p[0], y + i * .3 * k, p[1]), [(.56 * k, 0), (.58 * k, .02), (.58 * k, .24 * k), (.62 * k, .25 * k), (.62 * k, .3 * k), (.5 * k, .3 * k)], 16, '#e8b878' if i else '#d8a060', .2) for i in range(2)]; [g.ball((p[0] + math.cos(a) * d * k, y + .68 * k, p[1] + math.sin(a) * d * k), (.19 * k, .15 * k, .19 * k), '#fffaf0', .4, 8, 6) for a, d in [(i * 1.047, .36) for i in range(6)] + [(0, 0)]]; [g.ball((p[0] + a * k, y + h * k, p[1] + b * k), q * k, '#ffffff', .6, 7, 5) for a, h, b, q in ((-.2, 1.0, 0, .1), (-.1, 1.22, .05, .13), (.18, 1.08, .05, .1), (.25, 1.34, 0, .14))]; glow((p[0], y + 2.0 * k, p[1]), (1.4, 1.4), DN, WARM, 4)
def t_notes(p, y, ry, k, W, r):
    f = TX(*p, ry, k); g.box((p[0], y, p[1]), (1.5 * k, .14, .5 * k), ry, '#ffffff')
    for a, c in ((-.42, '#ff7a9a'), (.42, '#5ab8f0')): [(g.ball(f(a + d, y + .28 * k, 0), (.15 * k, .12 * k, .1 * k), c, .5, 8, 6), g.tube(f(a + d + .12, y + .28 * k, 0), f(a + d + .12, y + 1.0 * k, 0), .035 * k, .035 * k, 6, c, .5, cap=False)) for d in (-.14, .2)]; q = f(a + .15, 0, 0); g.box((q[0], y + .92 * k, q[2]), (.42 * k, .13 * k, .1 * k), ry, c, .5, skip='')
def t_balls(p, y, ry, k, W, r): [g.ball((p[0] + a, y + q * .9, p[1] + b), q, c, .35, 10, 7) for a, b, q, c in ((0, 0, .5, '#ff7a8a'), (.8, .3, .36, '#ffd84a'), (-.7, .4, .4, '#5ac8ff'), (.2, .85, .3, '#8ae06a'), (-.3, -.7, .33, '#c88af0'))]
def t_bigx(p, y, ry, k, W, r): g.box((p[0], y, p[1]), (.5, .5, .3), ry, '#e8ecee'); [g.box((p[0], y + h, p[1]), s, ry, '#ffffff', skip='') for h, s in ((.45, (1.7 * k, 1.7 * k, .16)),)]; [g.box((p[0], y + .45 + h * k, p[1]), (a * k, b * k, .2), ry, '#2ad07a', 1.6, skip='') for h, a, b in ((.25, .42, 1.2), (.64, 1.2, .42))]; glow((p[0], y + 2.6 * k, p[1]), (1.5, 1.5), DN, (.3, 1, .6), 4)
def t_cross(p, y, ry, k, W, r): g.lathe((p[0], y, p[1]), [(.4, 0), (.34, .5), (0, 2.0)], 6, '#e8e4dc'); [g.box((p[0], y + h, p[1]), s, ry, '#ff3a4a', 1.7, skip='') for h, s in ((1.9, (.09, .95, .09)), (2.42, (.52, .09, .09)))]
def t_chim(p, y, ry, k, W, r):   # 목욕탕 굴뚝
    g.lathe((p[0], y, p[1]), [(.62, 0), (.56, 1.2), (.52, 2.6), (.48, 4.4), (.56, 4.45), (.56, 4.75), (.4, 4.78)], 14, '#e8785c'); [g.lathe((p[0], y + h, p[1]), [(q + .02, 0), (q + .015, .34)], 14, '#fff6ec', .3) for h, q in ((1.5, .555), (3.3, .51))]; f = TX(*p, ry); [g.ball((p[0] + a, y + h, p[1] + b), q, '#f0e8f8', .5, 8, 6) for a, h, b, q in ((.05, 5.1, 0, .26), (.25, 5.5, .1, .34), (.6, 6.0, .1, .42))]
    for s in (0, math.pi): K, S = math.cos(ry + s), math.sin(ry + s); q = lambda a, h: (p[0] + a * K + .56 * S, y + 2.4 + h, p[1] - a * S + .56 * K); g.face([q(-.42, -.42), q(.42, -.42), q(.42, .42), q(-.42, .42)], 'm_west_onsen', em=1.1)
def t_bill(p, y, ry, k, W, r, nm='m_west_bb0', w2=3.2):   # 옥상 전광판
    f = TX(*p, ry); h = w2 * C[nm]['h'] / C[nm]['w']; [g.box(f(a, y, -.16), (.1, .7, .1), ry, '#4a4c5a') for a in (-w2 * .36, w2 * .36)]; [g.tube(f(a, y, -.9), f(a, y + h * .6, -.16), .04, .04, 5, '#4a4c5a', cap=False) for a in (-w2 * .36, w2 * .36)]; g.box(f(0, y + .55, -.08), (w2 + .16, h + .16, .2), ry, '#22222e', skip='', cells={'f': (nm, 1.15)}); glow(f(0, y + .55 + h / 2, .3), (w2, h), (math.sin(ry), math.cos(ry)), norm(C[nm]['avg']), 3.5); [(g.tube(f(a, y + .5, .0), f(a, y + .42, .5), .02, .02, 4, '#4a4c5a', cap=False)) for a in (-w2 * .3, 0, w2 * .3)]
def t_heli(p, y, ry, k, W, r):
    n = 20; [g.lathe((p[0], y, p[1]), [(q, 0), (q, .12), (0, .13)], n, c) for q, c in ((2.3, '#7a8a98'),)]; g.lathe((p[0], y + .135, p[1]), [(2.0, 0), (1.85, .001)], n, '#ffffff', .6); f = TX(*p, ry); [g.box(f(a, y + .13, 0), s, ry, '#ffffff', .6) for a, s in ((-.5, (.22, .012, 1.5)), (.5, (.22, .012, 1.5)), (0, (.9, .012, .22)))]; [g.ball((p[0] + math.cos(i * .785) * 2.2, y + .18, p[1] + math.sin(i * .785) * 2.2), .06, '#ffd23c' if i % 2 else '#5affa0', 1.7, 5, 4) for i in range(8)]
def t_solar(p, y, ry, k, W, r):
    f = TX(*p, ry)
    for i in (-1, 0, 1): v = [f(-1.6, y + .25, i * 1.15 + .45), f(1.6, y + .25, i * 1.15 + .45), f(1.6, y + .75, i * 1.15 - .35), f(-1.6, y + .75, i * 1.15 - .35)]; g.face(v, tint='#2a3f86'); g.face(v[::-1], tint='#8a8c9a'); [g.face([f(a - .02, y + .262, i * 1.15 + .45), f(a + .02, y + .262, i * 1.15 + .45), f(a + .02, y + .762, i * 1.15 - .35), f(a - .02, y + .762, i * 1.15 - .35)], tint='#c8d4e8') for a in (-.8, 0, .8)]
def t_skyl(p, y, ry, k, W, r): f = TX(*p, ry); L2, H2 = 1.5, .8; [g.face([f(-L2, y, s * .8), f(L2, y, s * .8), f(L2, y + H2, 0), f(-L2, y + H2, 0)][::s], 'g_10', (0, 0, 1, 1) and [(0, 0), (1, 0), (1, 1), (0, 1)], em=.9) for s in (1, -1)]; [g.face([f(e * L2, y, .8), f(e * L2, y, -.8), f(e * L2, y + H2, 0)][::e], tint='#ffe2b0', em=.8) for e in (1, -1)]
def t_flags(p, y, ry, k, W, r): pass
def t_attic(p, y, ry, k, W, r):   # 옥탑방 + 평상
    f = TX(*p, ry); g.box((p[0], y, p[1]), (2.4, 1.15, 1.7), ry, '#f4e4c8', cells={'f': ('b_w10', .95)}); g.lathe((p[0], y + 1.15, p[1]), [(1.75, 0), (1.7, .12), (0, .7)], 4, '#4a8a62') if 0 else [g.face([f(-1.35, y + 1.1, s * 1.0), f(1.35, y + 1.1, s * 1.0), f(1.35, y + 1.6, 0), f(-1.35, y + 1.6, 0)][::s], tint='#4a8a72') for s in (1, -1)]; [g.face([f(e * 1.2, y + 1.15, .85), f(e * 1.2, y + 1.15, -.85), f(e * 1.2, y + 1.55, 0)][::e], tint='#f4e4c8') for e in (1, -1)]; glow(f(0, y + .7, 1.0), (1.6, .7), (math.sin(ry), math.cos(ry)), WARM, 3); g.box(f(.2, y, 1.9), (1.4, .2, .9), ry, '#c89058')
def t_laundry(p, y, ry, k, W, r):
    f = TX(*p, ry); [g.tube(f(a, y, 0), f(a, y + .95, 0), .025, .025, 5, '#b8bcc4', cap=False) for a in (-1.3, 1.3)]
    for i in range(6): a = -1.1 + i * .38; h = .34 + (i * 7 % 3) * .1; v = [f(a, y + .9 - h, 0), f(a + .3, y + .9 - h, .03), f(a + .3, y + .9, 0), f(a, y + .9, 0)]; c = ['#fff', '#ff9a8a', '#8ac8f0', '#ffe08a', '#c8a0e8', '#a8dc9a'][i]; g.face(v, tint=c); g.face(v[::-1], tint=c)
def t_vent(p, y, ry, k, W, r): g.lathe((p[0], y - .2, p[1]), [(.2, 0), (.2, .7), (.3, .75), (.3, .95), (.1, 1.05), (0, 1.06)], 9, '#b8bcc6'); [g.ball((p[0] + a, y + h, p[1]), q, '#e8dcec', .45, 7, 5) for a, h, q in ((.05, 1.15, .16), (.2, 1.5, .22), (.45, 1.9, .28))]
def t_siren(p, y, ry, k, W, r): g.box((p[0], y, p[1]), (.9, .12, .3), ry, '#e8ecf4', skip='b'); f = TX(*p, ry); [g.ball(f(a, y + .2, 0), (.2, .14, .16), c, 1.6, 8, 6) for a, c in ((-.25, '#ff3a4a'), (.25, '#3a7aff'))]
TOPF = {k[2:]: v for k, v in list(globals().items()) if k[:2] == 't_' and callable(v)}

# ── 지붕 ──
def deck(P, y, col, cs=2.6):
    x0, z0, x1, z1 = P.bounds; c = lin(col)
    for i in range(math.ceil((x1 - x0) / cs)):
        for j in range(math.ceil((z1 - z0) / cs)):
            for q in (lambda m: getattr(m, 'geoms', [m]))(P.intersection(sbox(x0 + i * cs, z0 + j * cs, x0 + (i + 1) * cs, z0 + (j + 1) * cs))):
                if q.geom_type != 'Polygon' or q.area < .01: continue
                q = q.simplify(.05); V = np.array(q.exterior.coords[:-1]); [g.face([(V[t][0], y, V[t][1]) for t in (f if (V[f[1]][0] - V[f[0]][0]) * (V[f[2]][1] - V[f[0]][1]) - (V[f[1]][1] - V[f[0]][1]) * (V[f[2]][0] - V[f[0]][0]) < 0 else f[::-1])], tint=c) for f in earcut.triangulate_float64(V, np.array([len(V)], np.uint32)).reshape(-1, 3)]
def hip(P, y, over, h, inset, cell, col, em=0, lift=0):   # 우진각 지붕: 처마가 나온 바깥 네모 → 안쪽 용마루
    o = P.buffer(over, join_style=2); R4 = o.minimum_rotated_rectangle; V = list(R4.exterior.coords)[:-1]; V = V if Polygon(V).exterior.is_ccw else V[::-1]; e = [math.dist(V[i], V[(i + 1) % 4]) for i in range(4)]; V = V if e[0] >= e[1] else V[1:] + V[:1]; a, b, c, d = map(np.array, V); s = min(e) * inset; u = (b - a) / np.linalg.norm(b - a); m0, m1 = (a + d) / 2 + u * s, (b + c) / 2 - u * s; Y = lambda p, yy: (p[0], yy, p[1]); T2 = C[cell]['w'] if cell else 9
    def slope(A, B, M1, M0, n):   # 아래 두 점 A→B, 위 M0→M1
        for i in range(n):
            for j in range(3):
                q = lambda s2, t: ((1 - t) * ((1 - s2) * A + s2 * B) + t * ((1 - s2) * M0 + s2 * M1)); k = lambda t, s2: y + h * (t ** 1.25) + lift * (abs(2 * s2 - 1) ** 3) * (1 - t) ** 2; v = [Y(q((i + p) / n, (j + r2) / 3), k((j + r2) / 3, (i + p) / n)) for p, r2 in ((0, 0), (1, 0), (1, 1), (0, 1))]
                if np.dot(np.cross(np.subtract(v[1], v[0]), np.subtract(v[3], v[0])), (0, 1, 0)) < 0: v = [v[1], v[0], v[3], v[2]]
                g.face(v if np.linalg.norm(np.subtract(v[2], v[3])) > 1e-6 else v[:3], cell or 'flat', None, col, em)
    nn = max(2, round(max(e) / 1.3)); n2 = max(2, round(min(e) / 1.3)); slope(a, b, m1, m0, nn); slope(c, d, m0, m1, nn); slope(d, a, m0, m0, n2); slope(b, c, m1, m1, n2)
    for A, B in ((a, b), (b, c), (c, d), (d, a)):   # 처마 밑면
        n3 = 4; k = lambda s2: y + lift * abs(2 * s2 - 1) ** 3
        for i in range(n3): p0, p1 = A + (B - A) * i / n3, A + (B - A) * (i + 1) / n3; g.face([Y(p0, k(i / n3) - .1), Y(p1, k((i + 1) / n3) - .1), Y(p1, k((i + 1) / n3)), Y(p0, k(i / n3))][::-1 if Polygon(V).exterior.is_ccw else 1], tint=mul(col, .7) if not cell else '#4a3a34')
    g.face([Y(a, y - .1), Y(b, y - .1), Y(c, y - .1), Y(d, y - .1)][::1], tint='#8a5a3a', em=.12); g.face([Y(a, y - .1), Y(b, y - .1), Y(c, y - .1), Y(d, y - .1)][::-1], tint='#8a5a3a', em=.12); g.tube(Y(m0, y + h + .03), Y(m1, y + h + .03), .09, .09, 6, '#3a3c48' if cell else mul(col, .8)); return m0, m1
def parapet(ls, W, y):
    c = W['trim']; [(w.bar(0, w.L, y, y + .13, -.14, .07, c, skip='lrk'), g.face([w.p(w.L, y - .22, -.14), w.p(0, y - .22, -.14), w.p(0, y + .13, -.14), w.p(w.L, y + .13, -.14)], tint=mul(c, .75)) if not w.curved else None) for w in ls]

# ── 건물 하나 세우기 ──
def lines(P, W, near=1):   # 네모꼴 점(town 과 같은 차례) → 벽 줄들(앞에서 봐서 왼→오). 모서리는 둥글게
    P = [np.array(p, float) for p in P]; Q = [P[0]]
    for p in P[1:]: np.linalg.norm(p - Q[-1]) > .05 and Q.append(p)
    P = Q[::-1]; n = len(P); r0 = W.get('r', .2) if near else 0; C2 = []; ang = lambda v: math.degrees(math.atan2(v[1], v[0]))
    if W.get('drum'):   # 작은 변(모따기)은 합쳐서 하나의 큰 모서리로
        E = [(P[(i + 1) % n] - P[i]) for i in range(n)]; bis = []
        for i in range(n): a, b = E[i - 1] / np.linalg.norm(E[i - 1]), E[i] / np.linalg.norm(E[i]); m = np.array([-a[1] - b[1], a[0] + b[0]]); bis.append(abs((ang(m) - W['da'] + 540) % 360 - 180) if min(np.linalg.norm(E[i - 1]), np.linalg.norm(E[i])) > 2.2 else 999)
        dc = int(np.argmin(bis))
    for i in range(n):
        a, p, b = P[i - 1], P[i], P[(i + 1) % n]; u, v = p - a, b - p; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u, v = u / lu, v / lv; cr = u[0] * v[1] - u[1] * v[0]; rr = r0; seg = 2
        if W.get('drum') and i == dc: rr = W['drum']; seg = 6
        rr = min(rr, lu * .42, lv * .42) if cr > .2 else 0
        if rr < .06: C2.append([p, p]); continue
        s, e = p - u * rr, p + v * rr; C2.append([(1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e for t in np.linspace(0, 1, seg + 1)])
    out = []
    for i in range(n):
        if len(C2[i]) > 2: w = Wl(C2[i]); w.corner = 1; w.drum = bool(W.get('drum')) and i == dc; out.append(w)
        a, b = C2[i][-1], C2[(i + 1) % n][0]
        if np.linalg.norm(b - a) > .05: w = Wl([a, b]); w.corner = 0; w.drum = False; out.append(w)
    return out
def pickside(W, ang, L):
    df = lambda q: abs((q['a'] - ang + 540) % 360 - 180); c = sorted([q for q in W.get('sides') or [] if df(q) < 38], key=df); return c[0] if c else W.get('def') or {}
def wtint(c, cell): c = lin(c); av = (sum(C[cell]['avg']) / 3) if cell else 1; return tuple(min(1.7, q * min(2.0, .76 / av)) for q in c) if cell else c
def raise_(b, fp, W, poly=None, f0=2):
    P = poly or (mapP(b['at']) if W.get('drum') else b['P']); n = b['n']; hh = b['h']; near = PLAY.intersects(fp); seed = b['i'] * 13 + 5; r = random.Random(seed); cell, col = W['wall']; ls = lines(P, W); tint = wtint(mul(col, .88) if not cell else col, cell); hide = W.get('hanok') or W.get('gable') or W.get('saw')
    for k, w in enumerate(ls):
        w.cell = cell or None; w.tint = tint; bt = lin(W.get('base', col)); m = w.p(w.L / 2, 0, .06); ray = LineString([(m[0], m[2]), (m[0] + w.n[0] * 3, m[2] + w.n[1] * 3)]); gap = min([ray.intersection(FP[i]).distance(Point(m[0], m[2])) for i in NG.query(ray) if FP[i].intersects(ray) and not FP[i].equals(fp)], default=9); y0 = GF + (f0 - 2) * UF
        if w.corner and not w.drum:   # 둥근 모서리
            if f0 == 2: w.wall(0, w.L, 0, GF, cell=None, tint=bt); w.bar(0, w.L, GF - .02, GF + .07, 0, .07, W['trim'], skip='lr')
            v = [y0] + [GF + UF * j for j in range(f0, n - 1, 2)] + [hh]
            for a, c in zip(v, v[1:]): tt = lin(W['blocks'][(round((a - GF) / UF) + 2 + int(w.ang // 60)) % 4]) if W.get('blocks') else tint; w.wall(0, w.L, a, c, tint=tt)
            continue
        if w.drum:   # 유리로 두른 둥근 모서리: 1층 가게 + 층마다 유리 + 네온 띠
            sd = pickside(W, w.ang, w.L); c = ckey((sd.get('shops') or [['', 0, 0, 1]])[0][4].get('k', 'cafe') if sd.get('shops') and len(sd['shops'][0]) > 4 else 'cafe'); w.q(0, w.L, 0, 1.1, 0, 'h_cafe', (.03, 0, .6, 1), em=1.0); glow(w.p(w.L / 2, .6, .1), (w.L * .9, 1), w.n, WARM, 4.5); w.bar(0, w.L, 1.1, 1.22, 0, .3, W['trim'], skip='lrk'); w.bar(0, w.L, 1.07, 1.1, .06, .26, '#fff0c0', 1.6, skip='tlrf'); w.wall(0, w.L, 1.22, GF, cell=None, tint=bt); w.bar(0, w.L, GF + .0, GF + .07, 0, .09, '#ffd27a', 1.5, skip='lr')
            for fl in range(2, n + 1): y = GF + (fl - 2) * UF; top_ = hh if fl == n else y + UF; floor(w, 0, w.L, y, top_, 'glass' if W.get('fr') == 'w' else 'dark', {**W, 'lit': .9}, r, fl, [], near, tint)
            continue
        sd = pickside(W, w.ang, w.L)
        if gap < 1.05 or w.L < .7: w.wall(0, w.L, 0 if f0 == 2 else y0, GF if f0 == 2 else hh, cell=None, tint=bt if f0 == 2 else tint); f0 == 2 and w.wall(0, w.L, GF, hh); continue   # 옆 건물에 붙은 벽
        if gap < 2.7 and sd is W.get('def') and isinstance(sd.get('win'), str) and sd['win'] not in ('none', 'slit', 'port', 'hotel'): sd = {**sd, 'win': 'sq', 'shops': None if gap < 1.9 else sd.get('shops')}
        near2 = near and HERO(m[0] + w.n[0] * .5, m[2] + w.n[1] * .5); sh = f0 == 2 and sd.get('shops') and w.L > 1.4; isp = sd.get('win') == 'pass'
        if f0 == 2: shopfront(w, sd, W, near2, r) if sh else base1(w, sd, W, near2, r, gap)
        if isp: continue   # 통로 안쪽 벽: 3층부터는 다리에 가려짐
        upper(w, sd, W, n, hh, near2, r, f0); signs(w, sd, W, n, hh, near2); decor(w, sd, W, n, hh, near2, r, f0)
        if f0 == 2 and not (sd.get('deco') and 'cols' in sd['deco']): w.bar(0, w.L, GF - .02, GF + .07, 0, .07, W['trim'], skip='lr')
        if not cell and n < 9 and not sd.get('frames') and not sd.get('neon') and not hide and sd.get('win') not in ('glass', 'dark', 'bal', 'port'): [w.bar(0, w.L, GF + UF * j - .02, GF + UF * j + .04, 0, .05, mix(col, W['trim'], .5), skip='lrb') for j in range(max(1, f0 - 1), n - 1)]
    inner = fp if poly is None else Polygon(P); y = hh
    if W.get('hanok'): roof_hanok(b, fp, W, hh, ls); return
    if W.get('gable'): hip(inner, hh, .35, 1.25, .5, 't_west_giwa', wtint(W['gable'], 't_west_giwa')); return
    if W.get('saw'): saw(inner, hh, W, r); parapet(ls, W, hh); return
    if W.get('mans'):   # 꺾인 지붕 + 지붕창
        I = inner.buffer(-.55, join_style=2); deck(I if I.geom_type == 'Polygon' else max(I.geoms, key=lambda q: q.area), hh + .95, W['roof'])
        for w in ls:
            q = max(1, round(w.L / 1.3)); ins = [w.p(0, 0, -.55), w.p(w.L, 0, -.55)]; g.face([w.p(0, hh + .1, .02), w.p(w.L, hh + .1, .02), w.p(w.L, hh + .95, -.5), w.p(0, hh + .95, -.5)], tint=W['mans'])
            if not w.corner and w.L > 1.3: [(w.bar(x - .24, x + .24, hh + .12, hh + .75, -.3, .02, '#ffffff'), w.q(x - .18, x + .18, hh + .18, hh + .68, .03, 'm_west_w_h0', em=.95), glow(w.p(x, hh + .4, .1), (.3, .5), w.n, WARM, 1)) for x in [(i + .5) * w.L / q for i in range(q)]]
        parapet(ls, {**W, 'trim': W['trim']}, hh - .02); return
    parapet(ls, W, hh); q = inner.buffer(-.12); deck(q if q.geom_type == 'Polygon' else max(q.geoms, key=lambda v: v.area), hh - .2, W['roof'])
    if W.get('crown'): [w.bar(0, w.L, hh - .2, hh - .1, .02, .1, W['crown'], 1.5, skip='lr') for w in ls]; [w.bar(0, w.L, hh + .12, hh + .2, -.1, .02, W['crown'], 1.4, skip='lrk') for w in ls]
    c = inner.representative_point() if not inner.contains(inner.centroid) else inner.centroid; e = max(((np.subtract(P[(i + 1) % len(P)], P[i])) for i in range(len(P))), key=lambda v: np.hypot(*v)); ry = -math.atan2(e[1], e[0]); LX = np.hypot(*e) / 2; WZ = inner.area / (LX * 4)
    for t in W.get('top') or []:
        if t[0] == 'bill': a = math.radians(t[2]); u = (math.cos(a), math.sin(a)); s = min(min(q2.distance(Point(c)) for q2 in [LineString([w.P[0], w.P[-1]]) for w in ls if not w.corner and abs((w.ang - t[2] + 540) % 360 - 180) < 50] or [Point(c)]), 9); t_bill((c.x + u[0] * (s - .7) - u[1] * t[3], c.y + u[1] * (s - .7) + u[0] * t[3]), hh - .1, math.atan2(u[0], u[1]), 1, W, r, t[1], t[4]); continue
        x, z = t[1] * LX, t[2] * WZ; p = (c.x + x * math.cos(ry) + z * math.sin(ry), c.y - x * math.sin(ry) + z * math.cos(ry)); f2 = min(W.get('sides') or [{'a': 0}], key=lambda q3: 0 if q3 is (W.get('sides') or [None])[0] else 1); fa = math.radians(f2['a']); TOPF[t[0]](p, hh - .2, math.atan2(math.cos(fa), math.sin(fa)), t[3] if len(t) > 3 else 1, W, r)
def roof_hanok(b, fp, W, hh, ls):   # 기와지붕 + 처마 끝 등
    y = 2.35; hip(fp, y, .55, 1.5, .55, 't_west_giwa', wtint('#6a6e86', 't_west_giwa'), lift=.35)
def saw(P, y, W, r):   # 톱니 지붕(시장 건물)
    R4 = P.minimum_rotated_rectangle; V = [np.array(v) for v in list(R4.exterior.coords)[:-1]]; a, b, d = V[0], V[1], V[3]; n = 4; u, v = (b - a), (d - a); Y = lambda p, h: (p[0], h, p[1])
    for i in range(n):
        p0, p1 = a + u * i / n, a + u * (i + 1) / n; q0, q1 = p0 + v, p1 + v; F = [([Y(p0, y), Y(q0, y), Y(q0, y + .95), Y(p0, y + .95)], '#ffe6b0', .9), ([Y(p0, y + .95), Y(q0, y + .95), Y(q1, y), Y(p1, y)], W['saw'], 0), ([Y(p0, y), Y(p0, y + .95), Y(p1, y)], W['trim'], 0), ([Y(q0, y), Y(q1, y), Y(q0, y + .95)], W['trim'], 0)]
        for f, c, e in F:
            g.face(f, tint=c, em=e); g.face(f[::-1], tint=c, em=e)
def bridge(W, A, Bp, b):   # 두 채를 3층부터 잇는 다리 = 아래는 뚫린 통로
    G2 = unary_union([A, Bp]).convex_hull.difference(unary_union([A.buffer(.01), Bp.buffer(.01)])); G2 = max(getattr(G2, 'geoms', [G2]), key=lambda q: q.area).minimum_rotated_rectangle; V = [np.array(v) for v in list(G2.exterior.coords)[:-1]]; V = V if Polygon(V).exterior.is_ccw else V[::-1]; n = b['n']; hh = b['h']; r = random.Random(3); ends = []
    for i in range(4):
        a, c = V[i], V[(i + 1) % 4]; w = Wl([c, a]); m = w.p(w.L / 2, 0, .3)
        if Point(m[0], m[2]).distance(unary_union([A, Bp])) < .28: w = Wl([a, c]); m = w.p(w.L / 2, 0, .3)
        if w.L > 4: continue
        w.corner = 0; w.drum = 0; w.cell = None; w.tint = lin(W['trim']); ends.append(w)
        for fl in range(3, n + 1): y = GF + (fl - 2) * UF; floor(w, 0, w.L, y, hh if fl == n else y + UF, 'glass', {**W, 'lit': .95}, r, fl, [], 1, w.tint)
        w.bar(-.02, w.L + .02, BP - .1, BP + .1, 0, .12, '#ffd27a', 1.5, skip='lr'); w.bar(-.1, w.L + .1, BP + .12, BP + .5, 0, .16, W['base'], .0); w.text('상가 통로', w.L / 2, BP + .31, w.L * .8, .3, '#ffe9b0', 1.2, .165, .03)
    c = [tuple(v) for v in V]; f = [(p[0], BP - .02, p[1]) for p in c]; nrm = np.cross(np.subtract(f[1], f[0]), np.subtract(f[2], f[0]))[1]; g.face(f if nrm < 0 else f[::-1], tint=lt(W['base'], .4)); q = Polygon(c); L0 = LineString([(V[0] + V[1]) / 2, (V[2] + V[3]) / 2]); L1 = LineString([(V[1] + V[2]) / 2, (V[3] + V[0]) / 2]); L0 = max((L0, L1), key=lambda l: l.length); u = dirv(L0.coords[0], L0.coords[1])
    for t in np.linspace(.12, .88, 5): p = L0.interpolate(t, True); g.box((p.x, BP - .09, p.y), (.16, .07, 1.6), yaw(u), '#fff2cc', 1.7, skip='t'); glow((p.x, BP - .12, p.y), (.6, 1.2), DN, (1, .84, .56), 2.6)
    deck(q, hh - .2, W['roof']); parapet(ends, W, hh); g.solid = [z for z in g.solid if not (z[0] == 'c' and q.buffer(-.75).contains(Point(z[1], z[2])))]
def lifted(b, fp, W):   # 필로티: 계단실만 땅에 닿고 3층부터 떠 있음
    P = mapP(b['at']); full = Polygon(P); raise_(b, fp, W, P, 4 - 1)
    f = [(p[0], BP, p[1]) for p in P]; g.face(f if np.cross(np.subtract(f[1], f[0]), np.subtract(f[2], f[0]))[1] < 0 else f[::-1], tint='#c89a70'); I = full.buffer(-.28, join_style=2); I = [np.array(p) for p in list(I.exterior.coords)[:-1]]
    for i, p in enumerate(I):
        g.lathe((p[0], 0, p[1]), [(.2, 0), (.2, .1), (.15, .14), (.15, BP - .3), (.24, BP)], 9, '#f0d8b0'); solid('c', *p, .2); n = I[(i + 1) % len(I)]
        if math.dist(p, n) > 1: u = dirv(p, n); m = (p + n) / 2; g.box((m[0], BP - .07, m[1]), (math.dist(p, n) - .3, .06, .07), yaw(u), '#ffd27a', 1.7, skip='t')
    c = full.centroid; glow((c.x, BP - .12, c.y), (2.2, 3.6), DN, WARM, 5); K, S = math.cos(math.radians(27)), math.sin(math.radians(27)); f = lambda a, b, e=0: (c.x + a * K + e * S, b, c.y - a * S + e * K); [(g.box(f(a, 0, -1.0), (.62, 1.12, .5), math.radians(27), k2, cells={'f': (v, 1.0)}), sbx(*(f(a, 0, -1.0)[i] for i in (0, 2)), .62, .5, math.radians(27)), glow(f(a, .7, -.6), (.6, .8), (S, K), (.8, .95, 1), 2.4)) for a, v, k2 in ((-1.35, 'm_vend0', '#b8302a'), (-.68, 'm_vend1', '#2a5ab0'))]; [(g.lathe(f(a, 0, e), [(.05, 0), (.05, .4), (.3, .42), (.3, .46), (0, .47)], 9, '#e8b04a'), [g.lathe(f(a + b2 * .45, 0, e), [(.13, 0), (.13, .26), (0, .27)], 7, c2) for b2, c2 in ((-1, '#ff7a6a'), (1, '#4ab4f0'))], solid('c', *(f(a, 0, e)[i] for i in (0, 2)), .3)) for a, e in ((.75, 1.55), (.75, -1.5))]; [w.bar(0, w.L, 0, .3, 0, .03, W['trim'], skip='lr') or w.wall(0, w.L, 0, BP) or (w.L > 1 and (w.q(w.L / 2 - .3, w.L / 2 + .3, 0, 1.08, .03, 'm_door0', em=.8), w.L > 1.4 and w.q(w.L / 2 + .36, w.L / 2 + .74, .5, 1.05, .03, 'm_west_mv0', em=.9))) for w in [(lambda v: (setattr(v, 'cell', 't_west_slat'), setattr(v, 'tint', wtint(W['wall'][1], 't_west_slat')), v)[2])(Wl([a, z])) for a, z in zip(b['P'][::-1], b['P'][::-1][1:] + b['P'][::-1][:1])]]
def mapP(at):   # 지도 원래 네모(1.3배)
    q = min(MP['b'], key=lambda z: math.dist(z['c'], at)); cx, cy = q['c']; P = [wp(cx + (x - cx) * 1.3, cy + (y - cy) * 1.3) for x, y in q['p'][:-1]]; A = sum(p[0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * p[1] for i, p in enumerate(P)); return P[::-1] if A < 0 else P
def build_all():
    tw = {W['bridge']: (b, fp, W) for b, fp, W in MYW if W.get('bridge')}; tws = [fp for b, fp, W in MYW if W.get('twin')]
    for b, fp, W in MYW:
        g.far = not PLAY.intersects(fp); n0 = len(g.P)
        if W.get('lift'): lifted(b, fp, W)
        else: raise_(b, fp, W)
        if W.get('bridge'): bridge(W, fp, min(tws, key=lambda q: q.distance(fp)), b)
        os.environ.get('WV') and print('건물', b['at'], b['n'], '세모', sum(2 if len(p) == 4 else 1 for p in g.P[n0:]))
    g.far = False
build_all()

# ══ 거리 소품 ══ 좌표는 지도 점(M) 또는 세계 단위
M = wp; OUTW = big.buffer(.2); _nb = prep(BLD.buffer(.3)); _bg = prep(big.buffer(.12)); ZW = ZONE['west'].buffer(1.5); _zw = prep(ZW); CARP = []
fits = lambda P, m=0: _zw.contains(P) and P.distance(LANE) > .15 and not _nb.intersects(P) and not _bg.intersects(P) and not any(P.intersects(q) for q in CARP)
def okw(p, r=.3, u=.6, m=.32): return _zw.contains(Point(p)) and LANE.distance(Point(p)) > m and BLD.distance(Point(p)) > r and not _bg.contains(Point(p)) and clear(p, u) and not any(q.distance(Point(p)) < r * .6 for q in CARP)
def rect(x, z, w, d, ry): K, S = math.cos(ry), math.sin(ry); return Polygon([(x + a * K + b * S, z - a * S + b * K) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
VT = {'sedan': [(-1.0, .2, .44, .44, .38, .30), (-.9, .14, .52, .54, .45, .36), (-.66, .13, .54, .58, .46, .36), (-.36, .13, .55, .84, .46, .34), (.16, .13, .55, .85, .46, .34), (.5, .13, .54, .57, .455, .37), (.88, .14, .48, .49, .44, .34), (1.02, .2, .36, .36, .36, .28)],
      'suv': [(-1., .2, .56, .56, .42, .36), (-.9, .14, .6, .98, .47, .37), (-.4, .13, .61, 1.04, .47, .37), (.3, .13, .6, 1.0, .47, .37), (.6, .13, .58, .62, .465, .38), (.92, .15, .52, .53, .44, .35), (1.02, .2, .38, .38, .37, .3)],
      'van': [(-1.22, .2, .62, .62, .44, .4), (-1.15, .14, .7, 1.16, .49, .42), (-.3, .13, .7, 1.22, .49, .42), (.6, .13, .69, 1.17, .49, .41), (.98, .14, .6, .64, .48, .4), (1.2, .18, .5, .52, .44, .36), (1.26, .22, .38, .38, .38, .32)],
      'truck': [(.4, .2, .62, 1.1, .45, .4), (.46, .14, .62, 1.14, .46, .4), (.95, .14, .6, 1.06, .46, .39), (1.16, .16, .55, .58, .45, .38), (1.24, .2, .4, .4, .42, .34)],
      'bus': [(-2.32, .22, .7, 1.3, .55, .5), (-2.2, .16, .74, 1.56, .62, .56), (-1.1, .16, .74, 1.6, .62, .56), (0, .16, .74, 1.6, .62, .56), (1.1, .16, .74, 1.6, .62, .56), (2.14, .16, .72, 1.54, .62, .55), (2.32, .2, .64, 1.3, .58, .5)]}
WH = {'sedan': (.6, .17), 'suv': (.62, .19), 'van': (.78, .19), 'truck': (.8, .19), 'bus': (1.5, .24)}; LEN = {'sedan': 2.04, 'suv': 2.04, 'van': 2.5, 'truck': 2.6, 'bus': 4.7}
def veh(kind, x, z, ry, col='#e8eaf0', sp='', box_='#f4f4f0', ic=None, y=0, force=False):   # 점토 차: 앞은 +x. sp: taxi·police·amb
    L = LEN[kind]; W2 = 1.26 if kind == 'bus' else .98; P = rect(x, z, L, W2, ry); ic = ic or ('m_west_i_fish', 'm_west_i_hen', 'm_west_i_bowl', 'm_west_i_pizza')[int(abs(x * 3 + z * 7)) % 4]; box_ = '#f0dcb8' if box_ == '#f4f4f0' else box_
    if not force and not fits(P): return False
    CARP.append(P.buffer(.12)); K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, y + b, z - a * S + c * K); T = VT[kind]; V = []; F = []; t = []; m = 8; gl = '#34406e'; at = len(g.C)
    for X, lo, be, ro, wb, wr in T: V += [f(X, h, w) for h, w in ((lo, wb * .92), ((lo + be) * .5, wb), (be, wb * .97), (ro, wr), (ro, -wr), (be, -wb * .97), ((lo + be) * .5, -wb), (lo, -wb * .92))]
    for i in range(len(T) - 1):
        cab = max(T[i][3] - T[i][2], T[i + 1][3] - T[i + 1][2]) > .1; sl = abs(T[i][3] - T[i + 1][3]) > .15
        for j in range(7): F.append([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]); t.append(gl if cab and (j in (2, 4) and kind != 'bus' or sl and j == 3) else col)
    for e, s in ((0, 1), (len(T) - 1, -1)): b = e * m; q = [b + 0, b + 1, b + 2, b + 3, b + 4, b + 5, b + 6, b + 7]; F += [[q[0], q[1], q[6], q[7]][::s], [q[1], q[2], q[5], q[6]][::s], [q[2], q[3], q[4], q[5]][::s]]; t += [col, col, gl if T[e][3] - T[e][2] > .1 else col]
    g.mesh(V, F, col, tints=t); r0 = WH[kind]; wd = T[1][4]
    for a in (-r0[0], r0[0]):
        for b in (-1, 1): p, q = f(a, r0[1], b * (wd - .12)), f(a, r0[1], b * (wd + .015)); g.tube(p, q, r0[1], r0[1] * .95, 9, '#1b1b22'); q2 = f(a, r0[1], b * (wd + .02)); n = 6; R0 = [f(a + math.cos(i * 1.047) * r0[1] * .5, r0[1] + math.sin(i * 1.047) * r0[1] * .5, b * (wd + .02)) for i in range(n)]; g.face(R0 if b > 0 else R0[::-1], tint='#c0c4ce')
    X1, X0 = T[-1][0], T[0][0]; hy = (T[-1][1] + T[-1][2]) / 2 + .04; [g.box(f(X1 - .04, hy, b * T[-1][4] * .8), (.09, .09, .15), ry, '#fff2cc', .9, skip='bk') for b in (-1, 1)]; ty = T[0][2] - .1 if kind != 'truck' else .34; tx = X0 if kind != 'truck' else -1.28; [g.box(f(tx + .03, ty, b * T[0][4] * .82), (.08, .1, .12), ry, '#ff3a44', .8, skip='bk') for b in (-1, 1)]
    if kind == 'truck': g.box(f(-.45, .26, 0), (1.66, .12, .84), ry, '#3a3c48'); g.box(f(-.46, .36, 0), (1.68, .98, .98), ry, box_, cells={**({'f': (ic, .55), 'k': (ic, .55)} if ic else {})}); g.box(f(-.46, 1.34, 0), (1.72, .05, 1.02), ry, mul(box_, .8), skip='b'); [g.box(f(-1.2 + i * .3, 1.39, 0), (.05, .03, .92), ry, mul(box_, .62), skip='b') for i in range(6)]
    if kind == 'bus': n = 6; [[g.face([f(-2.0 + i * .68 + .04, .8, s * .632), f(-2.0 + (i + 1) * .68 - .02, .8, s * .632), f(-2.0 + (i + 1) * .68 - .02, 1.36, s * .592), f(-2.0 + i * .68 + .04, 1.36, s * .592)][::s], tint='#ffe6b4' if i % 3 else '#9ad0e8', em=.8) for i in range(n)] for s in (1, -1)]; g.box(f(2.2, 1.38, 0), (.16, .16, .8), ry, '#ffb43c', 1.1, skip='bk'); [g.box(f(0, .34, s * .615), (4.2, .1, .03), ry, '#ffffff', skip='') for s in (1, -1)]; h2 = T[1][3]; g.box(f(-.5, h2 - .02, 0), (1.3, .14, .7), ry, '#e8ecf0'); [g.box(f(-.5 + e, h2 + .12, 0), (.4, .03, .46), ry, '#8a94a4') for e in (-.34, .34)]; g.box(f(1.2, h2 - .02, 0), (.5, .08, .5), ry, '#dfe4ea'); [g.box(f(0, h2 - .03, s * .44), (4.0, .05, .05), ry, mix(col, '#ffffff', .5)) for s in (1, -1)]
    if sp == 'taxi': g.box(f(-.1, .85, 0), (.16, .12, .34), ry, '#ffe08a', 1.3)
    if sp in ('police', 'amb'): h = T[2][3]; hx = .3 if sp == 'amb' else -.1; g.box(f(hx, h, .16), (.16, .11, .28), ry, '#ff3a4a', 1.5); g.box(f(hx, h, -.16), (.16, .11, .28), ry, '#3a7aff', 1.5); [g.box(f(0, .4, s * .475), (1.9, .12, .03), ry, '#e02c3c' if sp == 'amb' else '#2a5ac8', skip='') for s in (1, -1)]; glow(f(hx, h + .3, 0), (.6, .6), None, (1, .35, .5), 2)
    g.shine(at); g.solid.append(('poly', list(P.buffer(-.04, join_style=2).exterior.coords)[:-1])); return True
CCOL = CANDY
def anycar(i, x, z, ry, r): k = ['sedan', 'suv', 'sedan', 'van', 'sedan', 'suv', 'truck'][i % 7]; return veh(k, x, z, ry, r.choice(CCOL if k != 'van' else ['#f4f4f6', '#f6c83c', '#d8dce4']), '', r.choice(['#f4f4f0', '#8ac8e8', '#f6d86a']), r.choice([None, 'm_west_i_fish', 'm_west_i_hen', 'm_west_i_bowl']))
def lot(P4, a, fill=.8, seed=1, start=0, tint=(.86, .85, .92), wheel=True):   # 주차장: 네모 안에 칸을 그리고 차를 세움. a = 칸이 늘어선 쪽(도)
    P = Polygon([M(*p) for p in P4]).difference(BLD.buffer(.45)).difference(OUTW); PUT('g_asph', P, tint, 0, True); r = random.Random(seed); c = P.centroid; t = math.radians(a); u = (math.cos(t), math.sin(t)); v = (-u[1], u[0]); k = 0; xy = [((p[0] - c.x) * u[0] + (p[1] - c.y) * u[1], (p[0] - c.x) * v[0] + (p[1] - c.y) * v[1]) for p in P.convex_hull.exterior.coords]; x0, x1 = min(q[0] for q in xy), max(q[0] for q in xy); y0, y1 = min(q[1] for q in xy), max(q[1] for q in xy); y = y0 + .15 + start; row_ = 0; BAY.append(P)
    while y + 2.3 < y1:
        n = int((x1 - x0 - .3) / 1.32)
        for i in range(n):
            x = x0 + .15 + (x1 - x0 - .3 - n * 1.32) / 2 + (i + .5) * 1.32; w = lambda a2, b2: (c.x + u[0] * a2 + v[0] * b2, c.y + u[1] * a2 + v[1] * b2); m = w(x, y + 1.15); B = Polygon([w(x - .66, y), w(x + .66, y), w(x + .66, y + 2.3), w(x - .66, y + 2.3)])
            if not P.buffer(.1).contains(B): continue
            LINES2.append([w(x - .66, y), w(x - .66, y + 2.3)]); LINES2.append([w(x + .66, y), w(x + .66, y + 2.3)]); e = y if row_ % 2 == 0 else y + 2.3; LINES2.append([w(x - .66, e), w(x + .66, e)])
            if r.random() < fill: CARQ.append((k + seed, *m, yaw(v) + (math.pi if (row_ % 2) ^ (r.random() < .3) else 0), r)); k += 1
            else: r.random() < .5 and STOPB.append((w(x, y + (.25 if row_ % 2 == 0 else 2.05)), yaw(u)))
        y += 2.3 + (2.7 if row_ % 2 == 0 else .05); row_ += 1
BAY = []; LINES2 = []; CARQ = []; STOPB = []
def ctree(x, z, k=1, kind='leaf', seed=0, low=False, base=True):   # 뭉게뭉게 점토 나무. 길가 나무는 잎이 따라오는 눈(높이 2.75)보다 위에
    r = random.Random(seed); th = 1.3 if low else 2.85; g.tube((x, 0, z), (x + .05, th * k + .25, z), .12 * k, .075 * k, 6, '#7a5644', cap=False); a0 = r.random() * 6; c = lin(r.choice(g.LEAF[kind]))
    for i, (d, h, q) in enumerate(((0, .85, .74), (.5, .42, .5), (.5, .5, .54), (.48, .4, .5))): a = a0 + i * 2.1; g.puff((x + math.cos(a) * d * k, (th + h) * k, z + math.sin(a) * d * k), (q * k, q * k * .88), mul(c, 1.06 if i == 0 else 1 - .05 * (i % 2)), seed * 5 + i, 10, 6, .055)
    base and g.lathe((x, 0, z), [(.36, 0), (.36, .12), (.3, .13), (.29, .06), (0, .06)], 8, '#b8a090'); solid('c', x, z, .17); USED.append((x, z))
def planter(x, z, ry, w=1.2, seed=0, c='#c88a5c'):   # 나무 화분 + 동글 꽃
    r = random.Random(seed); K, S = math.cos(ry), math.sin(ry); g.box((x, 0, z), (w, .34, .4), ry, c); n = max(2, int(w / .32)); [g.ball((x + K * (a := (i + .5) * w / n - w / 2), .42, z - S * a), (.2, .16, .19), r.choice(['#5a9a58', '#6aaa5a', '#4a8a62']), 0, 6, 4, bump=.15, seed=i) for i in range(n)]; [g.ball((x + K * (a := r.uniform(-w / 2, w / 2) * .85) + S * (b := r.uniform(-.12, .12)), .56, z - S * a + K * b), .055, r.choice(['#ff8ab0', '#ffd84a', '#ffffff', '#ff7a5a']), .15, 5, 4) for i in range(n + 2)]; sbx(x, z, w, .4, ry); USED.append((x, z))
def alamp(x, z, u, h=3.1, c=DK):   # 골목등: 둥근 갓
    g.lathe((x, 0, z), [(.1, 0), (.1, .12), (.045, .2)], 7, c); g.tube((x, .15, z), (x, h, z), .042, .036, 6, c, cap=False); e = (x + u[0] * .5, h + .12, z + u[1] * .5); g.tube((x, h - .02, z), e, .03, .03, 5, c, cap=False); g.lathe((e[0], h - .06, e[2]), [(.24, 0), (.18, .12), (.05, .2)], 9, c); g.ball((e[0], h - .06, e[2]), .13, '#ffe6b0', 1.7, 7, 5); glow((e[0], h - .16, e[2]), (.5, .5), DN, (1, .74, .42), 17); LAMPS.append((e[0], h - .06, e[2])); solid('c', x, z, .1); USED.append((x, z))
def hit(p, r):   # 이미 선 물건·차양에 닿나
    q = Point(p)
    for k in g.solid:
        if k[0] == 'c': d = math.hypot(k[1] - p[0], k[2] - p[1]) - k[3]
        elif k[0] == 'poly': d = Polygon(k[1]).distance(q)
        elif k[0] == 'path': d = LineString(k[1]).distance(q) - k[2]
        else: d = LineString([k[1], k[2]]).distance(q) - k[3]
        if d < r: return True
    return any(a.distance(q) < r for a in AWN)
def span(p, n, r, need=2.35):   # p 에 반지름 r 짜리를 세워도 맞은편(n 쪽)까지 need 만큼 남나
    k = Polygon([(p[0] + n[0] * a - n[1] * b, p[1] + n[1] * a + n[0] * b) for a, b in ((r + .02, -.75), (r + need * .7, -1.3), (r + need, -.75), (r + need, .75), (r + need * .7, 1.3), (r + .02, .75))])
    if k.intersects(BLD): return False
    return not any((Point(q[1], q[2]).buffer(q[3]) if q[0] == 'c' else Polygon(q[1]) if q[0] == 'poly' else LineString(q[1]).buffer(q[2]) if q[0] == 'path' else LineString([q[1], q[2]]).buffer(q[3])).intersects(k) for q in g.solid if q[0] in ('poly', 'path', 'line') or abs(q[1] - p[0]) + abs(q[2] - p[1]) < 9)
def side_(l, t, s, far=4.2):   # 줄에서 옆 벽까지의 거리(없으면 9)
    a, b = on(l, t)[0], on(l, t, far * s)[0]; k = LineString([a, b]).intersection(BLD); return 9 if k.is_empty else k.distance(Point(a))
def nook(l, t, s, gap, open_=2.55, m=.45, r=.16, u=.6, both=True):   # 골목 한가운데를 비우고 설 자리: 벽에 붙이거나, 벽이 없으면 골목 바닥 밖. → 자리, 방향, 쪽
    for wall in (1, 0):
        for dt in (0, .5, -.5, 1, -1, 1.6, -1.6, 2.2, -2.2):
            for q in ((s, -s) if both else (s,)):
                if not 1.05 < t + dt < l.length - .4: continue
                D = side_(l, t + dt, q)
                if (D < 4.2) != bool(wall): continue
                p, v = on(l, t + dt, (D - gap if wall else open_) * q)
                if okw(p, min(gap - .06, .3), u, m) and not hit(p, r) and span(p, nU(v, -q), min(r, .4)): return p, v, q
def wlamp(p, u):   # 좁은 골목: 벽에 붙은 등(기둥 없음). p = 벽, u = 골목 쪽
    y = 2.86; f = lambda a, h: (p[0] + u[0] * a, h, p[1] + u[1] * a); g.box(f(.03, y - .16), (.2, .3, .06), math.atan2(u[0], u[1]), DK); g.tube(f(.03, y + .02), f(.42, y + .16), .03, .026, 5, DK, cap=False); e = f(.46, y); g.lathe(e, [(.2, 0), (.15, .1), (.04, .18)], 9, DK); g.ball(e, .11, '#ffe6b0', 1.7, 7, 5); glow((e[0], y - .1, e[2]), (.45, .45), DN, (1, .74, .42), 14); LAMPS.append((e[0], y, e[2]))
def blamp(x, z, u):   # 큰길 가로등: 두 갈래 등
    c = DK; g.lathe((x, 0, z), [(.13, 0), (.12, .16), (.06, .26)], 7, c); g.tube((x, .2, z), (x, 3.7, z), .05, .038, 6, c, cap=False); e = (x + u[0] * .8, 3.92, z + u[1] * .8); g.tube((x, 3.66, z), e, .034, .03, 5, c, cap=False); g.lathe((e[0], 3.74, e[2]), [(.26, 0), (.2, .14), (.05, .22)], 9, c); g.ball((e[0], 3.74, e[2]), .14, '#ffe6b8', 1.7, 7, 5); glow((e[0], 3.6, e[2]), (.5, .5), DN, (1, .76, .46), 26); LAMPS.append((e[0], 3.72, e[2])); e2 = (x - u[0] * .4, 2.7, z - u[1] * .4); g.tube((x, 2.6, z), e2, .025, .025, 5, c, cap=False); g.ball((e2[0], 2.62, e2[2]), .12, '#ffe6b8', 1.6, 7, 5); glow((e2[0], 2.5, e2[2]), (.4, .4), DN, WARM, 7); solid('c', x, z, .12); USED.append((x, z))
def strand(a, b, n=7, cols=('#ffe2a0',), sag=.4, em=1.7, r=.07):   # 전구 줄
    P = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t) for t in np.linspace(0, 1, n + 1)]; [g.tube(p, q, .012, .012, 3, '#2a2438', cap=False) for p, q in zip(P, P[1:])]; [g.ball((p[0], p[1] - .07, p[2]), r, cols[i % len(cols)], em, 8, 5) for i, p in enumerate(P[1:-1])]; m = P[len(P) // 2]; glow((m[0], m[1] - .2, m[2]), (math.dist(a, b) * .7, .3), DN, WARM if len(cols) == 1 else (1, .7, .55), 1.6 * n / 7)
def facade(a, d, h, mx=8):   # a 에서 d 쪽으로 쏘아 만나는 건물 벽 위 점
    l = LineString([a, (a[0] + d[0] * mx, a[1] + d[1] * mx)]); q = [l.intersection(FP[i]) for i in NG.query(l) if FP[i].intersects(l)]; q = [v for v in q if not v.is_empty]
    if not q: return None
    p = min((nearest_points(Point(a), v)[1] for v in q), key=lambda p: p.distance(Point(a))); return (p.x - d[0] * .06, h, p.y - d[1] * .06)
def across(l, step, h, start=1.0, **k):   # 골목을 따라 가며 양쪽 벽 사이에 전구 줄
    t = start; i = 0
    while t < l.length - .5:
        p, q = l.interpolate(t), l.interpolate(t + .3); u = dirv((p.x, p.y), (q.x, q.y)); n = (-u[1], u[0]); s = .22 * (1 if i % 2 else -1); d = (n[0] + u[0] * s, n[1] + u[1] * s); a, b = facade((p.x, p.y), d, h, 5), facade((p.x, p.y), (-d[0], -d[1]), h + .15, 5); a and b and strand(a, b, max(5, round(math.dist(a, b) / .62)), **k); t += step; i += 1
def arch(p, u, w, cell, col='#3a2a5c', h=3.75, y=0):   # 골목 들머리 문: 기둥 둘 + 큰 간판. u = 지나가는 쪽
    n = (-u[1], u[0]); ry = math.atan2(u[0], u[1])
    for s in (-1, 1): q = (p[0] + n[0] * w / 2 * s, p[1] + n[1] * w / 2 * s); g.lathe((q[0], 0, q[1]), [(.26, 0), (.26, .22), (.16, .3), (.15, h - .1), (.2, h)], 9, col); [g.lathe((q[0], v, q[1]), [(.175, 0), (.175, .12)], 9, '#ffd23c', .9) for v in (.7, 1.6, 2.5)]; g.ball((q[0], h + 1.0, q[1]), .2, '#ffe2a0', 1.6, 8, 6); g.tube((q[0], h - .05, q[1]), (q[0], h + .9, q[1]), .1, .08, 7, col, cap=False); solid('c', *q, .24); USED.append(q)
    ch = C[cell]['h'] / C[cell]['w'] * (w - .2); g.box((p[0], h - .06, p[1]), (w, ch + .16, .26), ry, col, skip='', cells={'f': (cell, 1.15), 'k': (cell, 1.15)}); g.box((p[0], h + ch + .1, p[1]), (w + .3, .1, .36), ry, '#ffd23c', .9, skip=''); [glow((p[0] + math.sin(ry) * s * .3, h + ch / 2, p[1] + math.cos(ry) * s * .3), (w, ch), (math.sin(ry) * s, math.cos(ry) * s), norm(C[cell]['avg']), 1.6) for s in (1, -1)]; glow((p[0], h - .12, p[1]), (w * .8, .3), DN, WARM, 5)
def pocha(x, z, ry, col='#f0642c', seed=0):   # 포장마차: 주황 천막 + 불 켜진 안
    P = rect(x, z, 2.5, 1.6, ry)
    if not fits(P): return False
    CARP.append(P.buffer(.2)); K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); w2, d2 = 1.2, .72; [g.tube(f(a, 0, b), f(a, 1.45, b), .025, .025, 5, '#e8e4dc', cap=False) for a in (-w2, w2) for b in (-d2, d2)]; n = 8
    A = [(d2 + .22, 1.36), (d2 * .5, 1.66), (0, 1.76), (-d2 * .5, 1.66), (-d2 - .1, 1.36)]
    for i in range(n):
        u, v = -w2 - .1 + (2 * w2 + .2) * i / n, -w2 - .1 + (2 * w2 + .2) * (i + 1) / n; c = lin(col) if i % 2 == 0 else (.93, .88, .8)
        for (z0, h0), (z1, h1) in zip(A, A[1:]): q = [f(u, h0, z0), f(v, h0, z0), f(v, h1, z1), f(u, h1, z1)]; g.face(q, tint=c, em=.28); g.face(q[::-1], tint=mul(c, .8), em=.75)
        q = [f(u, 1.2, d2 + .24), f(v, 1.2, d2 + .24), f(v, 1.36, d2 + .22), f(u, 1.36, d2 + .22)]; g.face(q, tint=c, em=.35); g.face(q[::-1], tint=c, em=.6)
    q = [f(-w2, .1, -d2), f(w2, .1, -d2), f(w2, 1.4, -d2), f(-w2, 1.4, -d2)]; g.face(q, tint=col, em=.75); g.face(q[::-1], tint=col, em=.28); [(g.face(v, tint=col, em=.3), g.face(v[::-1], tint=col, em=.7)) for v in ([f(s * w2, .1, -d2), f(s * w2, .1, d2 * .35), f(s * w2, 1.4, d2 * .35), f(s * w2, 1.4, -d2)] for s in (1, -1))]
    bw = Wl([(x + w2 * K - S * d2, z - w2 * S - K * d2), (x - w2 * K - S * d2, z + w2 * S - K * d2)]); bw.text('포장마차', bw.L / 2, 1.2, 1.5, .26, '#fff4d8', 1.3, .02, .03); [(bw.bar(a0, a0 + .7, .5, 1.0, 0, .02, '#ffe2a8', .85, 'k'), bw.bar(a0 + .33, a0 + .37, .5, 1.0, .02, .03, mul(col, .7), .2, 'k')) for a0 in (.1, .85, 1.6)]; bw.bar(0, bw.L, .1, .3, 0, .02, '#fff0d8', .3, 'k')
    for s in (1, -1): a, c2 = (f(s * w2, 0, d2 * .35), f(s * w2, 0, -d2)) if s > 0 else (f(s * w2, 0, -d2), f(s * w2, 0, d2 * .35)); sw = Wl([(a[0], a[2]), (c2[0], c2[2])]); sw.bar(.12, sw.L - .12, .5, 1.05, 0, .02, '#ffe2a8', .85, 'k'); sw.bar(0, sw.L, .1, .3, 0, .02, '#fff0d8', .3, 'k')
    g.box(f(0, 0, .28), (2.0, .62, .55), ry, '#8a5230', cells={'f': ('m_west_pocha', 1.0)}); g.box(f(0, .62, .28), (2.1, .05, .65), ry, '#d8a868', skip=''); r = random.Random(seed); [g.lathe(f(a, .67, .24 + (i % 2) * .12), [(.09, 0), (.12, .1), (0, .11)], 7, c, .3) for i, (a, c) in enumerate(((-.75, '#ff5a3c'), (-.45, '#ffb84a'), (-.12, '#ff5a3c'), (.2, '#e8d8b0'), (.52, '#ffb84a')))]; g.ball(f(.75, .8, .2), (.13, .12, .13), '#c8ccd4', 0, 7, 5); [g.ball(f(.78 + i * .04, 1.05 + i * .2, .2), .09 + i * .03, '#f8f0ff', .5, 6, 4) for i in range(2)]
    g.tube(f(-.7, 1.42, .1), f(.7, 1.42, .1), .05, .05, 6, '#fff0c0', 1.8); glow(f(0, 1.36, .1), (1.8, .8), DN, (1, .7, .36), 13); glow(f(0, .9, .95), (2, .8), (S, K), (1, .66, .34), 4); [(lambda q: (g.lathe(q, [(.13, 0), (.13, .3), (.0, .31)], 7, '#e84a3c'), solid('c', q[0], q[2], .14)))(f(a, 0, 1.05)) for a in (-.6, .1, .7)]; sbx(*(f(0, 0, -.1)[i] for i in (0, 2)), 2.45, 1.35, ry); USED.append((x, z)); return True
def aboard(x, z, ry, k=0): g.box((x, 0, z), (.4, .62, .12), ry, ['#6a4428', '#2a4a3c', '#c8442c'][k % 3], cells={'f': (f'm_west_menu{k % 3}', .85), 'k': (f'm_west_menu{k % 3}', .85)}); solid('c', x, z, .19); USED.append((x, z))
def airsign(x, z, t, bg, fg):   # 바람 넣은 기둥 간판
    sc = SG.get((t, bg, fg, 1)); g.lathe((x, 0, z), [(.2, 0), (.22, .1), (.26, .3), (.27, 1.3), (.2, 1.52), (0, 1.58)], 10, bg, .75); g.lathe((x, 0, z), [(.3, 0), (.3, .08), (0, .09)], 10, '#3a3c48')
    if sc: h = C[sc]['h']; k = min(1.15 / h, .4 / C[sc]['w']); [g.face([(x + math.cos(a) * (w := s * C[sc]['w'] * k / 2) + math.sin(a) * .275, .25 + v * h * k, z - math.sin(a) * w + math.cos(a) * .275) for s, v in ((-1, 0), (1, 0), (1, 1), (-1, 1))], sc, em=1.1) for a in (AX0, AX0 + 2.094, AX0 + 4.19)]
    glow((x, .9, z), (.6, 1), None, mix(bg, '#ffffff', .35), 2.2); solid('c', x, z, .28); USED.append((x, z))
AX0 = .4
def bags(x, z, n=4, seed=1): r = random.Random(seed); [g.ball((x + r.uniform(-.3, .3), .13, z + r.uniform(-.22, .22)), (.19, .17, .18), r.choice(['#f0ece0', '#f2c83a', '#8ad09a', '#c8d8f0']), 0, 6, 4, bump=.2, seed=seed + i) for i in range(n)]; g.box((x + .1, 0, z - .1), (.4, .3, .3), r.random() * 3, '#b88a5a'); solid('c', x, z, .36); USED.append((x, z))
def bike(x, z, ry, c='#4ab4f0'):
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, o=0: (x + a * K + o * S, b, z - a * S + o * K); [g.tube(f(a, .2, -.02), f(a, .2, .02), .2, .2, 9, '#2a2a34') for a in (-.33, .33)]; [g.tube(f(*a), f(*b), .022, .022, 4, c, cap=False) for a, b in (((-.33, .2), (-.1, .5)), ((-.1, .5), (.22, .5)), ((-.1, .2), (.22, .5)), ((.33, .2), (.22, .6)), ((-.1, .2), (-.14, .58)), ((-.33, .2), (-.1, .2)))]; g.box(f(-.14, .58), (.2, .05, .12), ry, '#2a2a34'); g.tube(f(.2, .62, -.16), f(.2, .62, .16), .018, .018, 4, '#2a2a34', cap=False); g.box(f(.36, .42), (.18, .14, .2), ry, '#d8c8a8')
def moto(x, z, ry, c='#e8482c'):   # 배달 오토바이
    if not okw((x, z), .5, .9): return
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, o=0: (x + a * K + o * S, b, z - a * S + o * K); [g.tube(f(a, .15, -.05), f(a, .15, .05), .15, .15, 9, '#1b1b22') for a in (-.36, .4)]; g.box(f(-.12, .16), (.6, .18, .24), ry, c); g.box(f(-.12, .34), (.5, .09, .2), ry, '#22222c'); g.box(f(.25, .14), (.08, .42, .24), ry, c); g.tube(f(.4, .15), f(.27, .66), .03, .03, 5, '#c8ccd4', cap=False); g.tube(f(.26, .66, -.22), f(.26, .66, .22), .02, .02, 5, '#22222c', cap=False); g.ball(f(.34, .52), (.09, .08, .09), '#fff2cc', 1.0, 6, 5); g.box(f(-.42, .42), (.36, .34, .36), ry, '#ffd23c', cells={'f': ('m_west_i_hen', .5), 'k': ('m_west_i_pizza', .5)}); solid('c', x + K * .2, z - S * .2, .24); solid('c', x - K * .25, z + S * .25, .26); USED.append((x, z))
def bench(x, z, ry): g.box((x, .26, z), (1.3, .07, .4), ry, '#c8844c', skip=''); K, S = math.cos(ry), math.sin(ry); g.box((x - S * .18, .36, z - K * .18), (1.3, .3, .06), ry, '#d8945c', skip=''); [g.box((x + a * K, 0, z - a * S), (.08, .27, .36), ry, '#4a4c5a') for a in (-.5, .5)]; sbx(x, z, 1.3, .42, ry); USED.append((x, z))
def manhole(p, y=.01): lay('paint', Point(p).buffer(.25, 5), y, '#77747f'); lay('paint', Point(p).buffer(.205, 5), y + .002, '#55525e'); [lay('paint', sbox(p[0] - .13, p[1] + k * .075 - .012, p[0] + .13, p[1] + k * .075 + .012), y + .004, '#807d88') for k in (-1, 0, 1)]
def pline(a, b, w=.055, c=WHITE, y=.011): u = dirv(a, b); n = (-u[1] * w / 2, u[0] * w / 2); quadp('paint', [(a[0] + n[0], y, a[1] + n[1]), (a[0] - n[0], y, a[1] - n[1]), (b[0] - n[0], y, b[1] - n[1]), (b[0] + n[0], y, b[1] + n[1])], c)
def flagp(x, z, c, h=4.2): g.lathe((x, 0, z), [(.16, 0), (.14, .2), (.04, .24)], 8, '#c8ccd4'); g.tube((x, .2, z), (x, h, z), .035, .025, 6, '#e8ecf0', cap=False); g.ball((x, h, z), .06, '#ffd23c', .3, 6, 4); P = [(x + i * .26, h - .15 + math.sin(i * 1.2) * .05, z + math.sin(i * 1.5) * .06) for i in range(5)]; [(g.face(v, tint=c), g.face(v[::-1], tint=c)) for v in ([(a[0], a[1] - .6, a[2]), (b[0], b[1] - .6, b[2]), b, a] for a, b in zip(P, P[1:]))]; solid('c', x, z, .15); USED.append((x, z))

# ══ 자리 ══ (지도 점 — map.json 과 같은 자리)
LN = lambda *p: LineString([M(*q) for q in p])
NWA, NWF, NEA, NEF, SWA, SWF = LN((586, 467), (804.2, 359.9)), LN((651.3, 519.3), (905.4, 391.8)), LN((1035.5, 371.5), (1234.4, 504.6)), LN((945.9, 399.3), (1163.5, 551.2)), LN((566.3, 838.1), (832, 1014.2)), LN((652.4, 809.3), (849.7, 928.2))
NX_, NEX, SWX, NWP, NEP, WPP = LN((763.7, 277.9), (834.5, 422.1)), LN((1080, 308.2), (994, 432.2)), LN((766.2, 885.2), (682.7, 1007.6)), LN((616.9, 352.3), (692.8, 500.6)), LN((1216.6, 386.7), (1120.5, 528.4)), LN((670.1, 820.4), (631.1, 881.6))
def on(l, t, o=0):   # 줄을 따라 t(0~1 이면 비율, 아니면 거리), 오른쪽으로 o → 자리, 방향
    s = t * l.length if t <= 1 else t; p, q = l.interpolate(s), l.interpolate(min(l.length, s + .3)); u = dirv((p.x, p.y), (q.x, q.y)) if s < l.length - .05 else dirv((l.interpolate(s - .3).x, l.interpolate(s - .3).y), (p.x, p.y)); return PP((p.x, p.y), u, 0, o), u
def bandp(l, w, a=0, b=None): b = l.length if b is None else b; return LineString([l.interpolate(a), l.interpolate(b)]).buffer(w, cap_style=2)
WIN = ZW.difference(unary_union([Point(z[0]).buffer(2.3) for z in XS]) if XS else Polygon()); NOROW.append(WIN)
@ground
def _():
    ns = lambda q: q.difference(side).difference(OUTW)
    PUT('g_pave', ns(ZW.difference(ZONE['plaza'].buffer(.5) if 'plaza' in ZONE else Polygon())), (.80, .72, .73))
    for l, w, c1, c2, kd in ((NWA, 2.35, (1.02, .84, .82), (1.22, 1.04, .86), 'g_brick'), (NEA, 2.3, (.52, .60, .60), (.76, .66, .52), 'g_pave'), (SWA, 2.3, (1.0, .9, .8), (.84, .76, .74), 'g_brick')):   # 골목 바닥: 무늬 띠
        PUT(kd, ns(bandp(l, w)), c1, 0, True); t = 1.6
        while t < l.length - 1: PUT(kd, ns(bandp(l, w, t, t + .5)), c2, 0, True); t += 3.2
    for l in (NX_, NEX, SWX): PUT('g_asph', ns(bandp(l, 1.0)), (.92, .9, .98), 0, True)
    for l in (NWP, NEP, WPP): PUT('g_brick', ns(bandp(l, 1.0)), (1.2, 1.0, .88), 0, True)
    PUT('g_pave', side.intersection(ZW), (.76, .70, .75), 0, True); PUT('g_brick', edge.intersection(ZW), (1.0, .9, .9), 0, True)
    for l in (NWF, NEF, SWF): PUT('g_asph', ns(bandp(l, .85)), (.95, .93, 1.0), 0, True)
    lot([(596, 473), (655, 444), (681, 496), (655, 512), (597, 512)], -27, .8, 3); lot([(512, 526), (640, 532), (634, 562), (512, 556)], 3, .75, 7)
    PUT('g_brick', ns(Polygon([M(*p) for p in ((576, 566), (640, 568), (634, 626), (572, 622))])), (1.1, .98, .9), 0, True)
    lot([(492, 842), (546, 842), (552, 872), (500, 868)], 5, .85, 17); lot([(576, 812), (616, 778), (652, 804), (622, 848)], 33, .9, 21)
    lot([(1138, 520), (1160, 483), (1212, 512), (1202, 548), (1160, 552)], 31, .8, 23); lot([(864, 252), (890, 238), (920, 296), (896, 312)], 63, .85, 29); lot([(735, 1010), (766, 985), (800, 1010), (768, 1052)], 33, .8, 37)
    PUT('g_grass', ns(Polygon([M(*p) for p in ((768, 1062), (786, 1040), (782, 1020), (850, 1020), (850, 1118), (842, 1118))]).difference(BLD.buffer(1.1))), (1.05, 1.1, 1.0), 0, True); PUT('g_pave', ns(LN((776, 1052), (800, 1032), (836, 1040), (842, 1100)).buffer(.6)), (.95, .85, .78), .004, True)
    PUT('g_grass', ns(Polygon([M(*p) for p in ((942, 312), (945, 262), (978, 246), (982, 262), (956, 316))])), (1.05, 1.1, 1.0), 0, True)
@props
def _():
    for a, b in LINES2: pline(a, b)
    for q in CARQ: anycar(q[0], q[1], q[2], q[3], q[4])
    for p, r2 in STOPB: okw(p, .3, .4) and (g.box((p[0], 0, p[1]), (.8, .1, .14), r2, '#f2c84a'))
    r = random.Random(5); cream = ('#ffe2a0',); party = ('#ffd84a', '#ff7a8a', '#5ad8ff', '#8ae06a')
    # 먹자골목: 문 둘, 전구 줄, 골목등, 바람 간판, 전봇대
    for t, k in ((.035, 1), (.945, 1)): p, u = on(NWA, t); arch(p, u, 4.0, 'm_west_gate0', '#5a2a4c')
    across(NWA, 2.5, 3.5, 2.2); across(NX_, 3.4, 3.7, 9, cols=party); across(NWP, 3.0, 3.6, 9.5, cols=party)
    for l, L2, sd in ((NWA, (4.5, 10.5, 16.5, 23, 29), 1), (SWA, (3.5, 10, 16.5, 23, 30, 36), -1), (NX_, (4, 10, 16), 1), (SWX, (4, 10), 1), (NEX, (4.5, 12), -1), (NWP, (12.5,), 1), (NEP, (6, 14), 1), (WPP, (4.5,), 1)):
        for i, t in enumerate(L2):   # 골목등: 넓은 곳은 벽에 붙여 기둥, 좁은 곳은 벽등
            q = (1 if i % 2 else -1) * sd; D = [side_(l, t, k) for k in (q, -q)]; k = nook(l, t, q, .24) if min(D) > 1.7 else None
            if k: alamp(*k[0], nU(k[1], -k[2]))
            elif min(D) < 4: q = q if D[0] < 4 else -q; p, u = on(l, t, side_(l, t, q) * q); wlamp(p, nU(u, -q))
    for l, ts, o in ((NWA, (2.2, 13.4, 25.6), 1.95), (SWA, (1.2, 13, 26.4), 1.95), (NX_, (1.5, 13.5), 1.7), (NEX, (8,), 1.3)):   # 전봇대 + 전깃줄
        U5 = [utility(*q[0], 4.9) for q in (nook(l, t, 1, .3, 2.7, u=.7, both=False) for t in ts) if q]; [wires(a, b, 2, .35) for a, b in zip(U5, U5[1:])]
    SGN = [(NWA, 6.2, -1.55, '치킨', O_, W_), (NWA, 12, 1.5, '노래방', K_, PK_), (NWA, 19, -1.5, '라면', K_, Y_), (NWA, 26.5, 1.5, '횟집', B_, W_), (SWA, 21, -1.5, '만두', R_1, '#fbf4e4'), (SWA, 33, 1.5, '고깃집', K_, O_), (NEF, 13, 1.4, '분식', Y_, R_1), (NWF, 9, -1.6, '컴퓨터', B_, W_), (NWF, 24, -1.6, '피아노', K_, W_)]
    for l, t, o, tx, bg, fg in SGN:
        k = nook(l, t, 1 if o > 0 else -1, .5, 2.6, r=.32, u=.8, both=False); k and (tx, bg, fg, 1) in SG and airsign(*k[0], tx, bg, fg)
    for l, n, w in ((NWA, 9, 1.7), (SWA, 9, 1.7), (NEA, 5, 1.6), (NWF, 8, 1.8), (NEF, 8, 1.8), (SWF, 7, 1.8)):   # 골목 세간: 입간판·쓰레기 봉투·오토바이·자전거·화분
        for i in range(n):
            t = (i + .3 + r.random() * .5) / n * .96 + .02; s = r.choice((-1, 1)); k = (i * 5 + int(l.length)) % 6; q = nook(l, max(1.06, t * l.length), s, (.5, .46, .4, .4, .46, .5)[k], max(w, 2.3) if w < 1.8 else w, r=(.34, .4, .24, .3, .4, .5)[k], u=1.0)
            if not q: continue
            p, u, s = q; ry = yaw(u) + (math.pi if s > 0 else 0)
            if k == 0: bags(*p, 4, i)
            elif k in (1, 4): moto(*p, yaw(u) + r.uniform(-.12, .12), r.choice(['#e8482c', '#2a6fd6', '#3a3c48', '#1f9a78']))
            elif k == 2: aboard(*p, yaw(nU(u, 1)) + r.uniform(-.3, .3) + math.pi / 2, i)
            elif k == 3: planter(*p, yaw(u), 1.1, i, r.choice(['#c88a5c', '#e8dcc8', '#6a8a9a']))
            else: [bike(p[0] + u[0] * j * .34, p[1] + u[1] * j * .34, yaw(u) + 1.2, c) for j, c in enumerate(('#4ab4f0', '#ff7a6a', '#ffd23c'))]; solid('path', [p, (p[0] + u[0] * .7, p[1] + u[1] * .7)], .26); USED.append(p)
    for l in (NWA, SWA, NEA, NWF, NEF, SWF, NX_, SWX, NEX): [manhole(on(l, t, .35 * (1 if i % 2 else -1))[0]) for i, t in enumerate(np.arange(3, l.length - 1, 6.5))]
    # 전통시장: 문 둘 + 둥근 지붕 길
    p, u = on(NEA, .045); arch(p, u, 3.9, 'm_west_gate1', '#1f6a4a'); arcade(NEA, 3.0, 20.3); p, u = on(NEA, 21.6); arch(p, u, 3.9, 'm_west_gate1', '#1f6a4a'); across(NEA, 2.6, 3.5, 25.5); across(NEX, 3.2, 3.7, 9, cols=party); across(NEP, 3.0, 3.6, 7, cols=party)
    across(SWA, 2.7, 3.5, 6); across(SWX, 3, 3.7, 1.5, cols=party); [strand(*q, 6, ('#ff5a48', '#ff7a5a'), .25, 1.5, .13) for q in [(facade(a, d, 2.9, 4), facade(a, (-d[0], -d[1]), 2.9, 4)) for a, d in [(on(l, t)[0], nU(on(l, t)[1], 1)) for l, t in ((WPP, .3), (WPP, .75), (SWA, .93), (NX_, .3), (NX_, .5))]] if q[0] and q[1]]   # 골목 끝 붉은 등
    # 광장 쪽 앞길: 포장마차·택시·서 있는 차
    PO = [(NWF, 5.5, 1.75), (NWF, 8.9, 1.75), (NWF, 12.3, 1.75), (NEF, 6, -1.8), (NEF, 9.4, -1.8), (SWF, 9.5, -1.8), (SWF, 13, -1.8), (NWA, 1.4, 3.2)]
    for i, (l, t, o) in enumerate(PO): p, u = on(l, t, o); any(pocha(p[0] + n2[0] * d, p[1] + n2[1] * d, math.atan2(-n2[0], -n2[1]), ('#f0642c', '#e23b3b', '#f0a02c')[i % 3], i) for n2 in [nU(u, 1 if o > 0 else -1)] for d in (0, .3, .6))
    for i, (l, t, o, k, c, sp) in enumerate(((NWF, 17.2, 1.3, 'sedan', '#f0a03c', 'taxi'), (NWF, 19.6, 1.3, 'sedan', '#f0a03c', 'taxi'), (NWF, 22, 1.3, 'sedan', '#e8eaf0', 'taxi'), (NEF, 14, -1.3, 'truck', '#4a7ac8', ''), (NEF, 17, -1.3, 'sedan', '#c8404a', ''), (NEF, 20, -1.3, 'van', '#f6c83c', ''), (SWF, 4, -1.3, 'van', '#f4f4f6', ''), (SWF, 17, -1.3, 'suv', '#3a4052', ''), (SWF, 19.5, -1.3, 'sedan', '#8ab8a8', ''), (NX_, 5.2, -1.2, 'truck', '#e8eaf0', ''), (NEX, 11, -1.2, 'truck', '#1f9a58', ''), (SWX, 7, 1.2, 'sedan', '#f2f3f7', ''))):
        p, u = on(l, t, o); veh(k, *p, yaw(u) + (math.pi if o < 0 else 0), c, sp, ('#8ad0b8', '#f6d86a', '#f4f4f0')[i % 3], ('m_west_i_fish', 'm_west_i_bowl')[i % 2])
    # 병원 앞 구급차, 파출소 순찰차
    for q in ((626, 706, 90), (628, 728, 90), (612, 768, 3)): veh('van', *M(q[0], q[1]), math.radians(-q[2]), '#ffffff', 'amb')
    for q in ((783, 1072, -60), (792, 1084, -60)): veh('sedan', *M(q[0], q[1]), math.radians(q[2]), '#ffffff', 'police')
    # 큰길: 정류장 버스와 신호 기다리는 차
    wz = ZW.difference(ZONE['plaza'].buffer(1)) if 'plaza' in ZONE else ZW; _wz = prep(wz)
    for i, p in enumerate([wp(x, y) for k, x, y in PT if k == 'bus_stop']):
        if not _wz.contains(Point(p)): continue
        L, q = min(LINES, key=lambda m: m[0].distance(Point(p))); s = L.project(Point(p)) + 3.2; c, u = on(L, max(1.01, min(L.length - .4, s))); sd2 = 1 if (p[0] - c[0]) * -u[1] + (p[1] - c[1]) * u[0] > 0 else -1; e = PP(c, u, 0, sd2 * (hwof(q) - .72)); P = rect(*e, 4.7, 1.26, yaw(u)); big.contains(P) and not zc.intersects(P) and i % 2 == 0 and veh('bus', *e, yaw(u) + (0 if ow(q) or sd2 > 0 else math.pi), ('#3a8ad8', '#4ab06a', '#e8553c')[i % 3], y=LOW, force=True)
    k = 0
    for q in BIGR:
        L = ln(q)
        if not L.intersects(wz) or L.length < 5: continue
        for t in np.arange(3.2, L.length - 2, 10.5):
            k += 1; sd2 = 1 if k % 2 else -1; c, u = on(L, max(1.01, t)); e = PP(c, u, 0, sd2 * (hwof(q) - .55)); kd = ('sedan', 'suv', 'van', 'sedan', 'truck', 'sedan')[k % 6]; P = rect(*e, LEN[kd] + .3, 1.0, yaw(u)); _wz.contains(Point(e)) and big.contains(P) and not zc.intersects(P) and not any(P.intersects(v) for v in CARP) and veh(kd, *e, yaw(u) + (0 if ow(q) or sd2 > 0 else math.pi), CCOL[((k * 5) % 12) % len(CCOL)] if kd != 'van' else '#f6c83c', '', ('#f4f4f0', '#8ac8e8')[k % 2], ('m_west_i_hen', None, 'm_west_i_pizza')[k % 3], y=LOW, force=True)
    # 큰길 가: 가로등과 나무(내 것으로)
    okb = lambda e, q: _wz.contains(Point(e)) and _ar.contains(Point(e)) and _sd.contains(Point(e)) and free(e, .3) and clear(e, q) and not _zc.contains(Point(e)) and not _sm.contains(Point(e))
    for q in BIGR:
        if ln(q).intersects(wz): row(ln(q), 6.6, hwof(q) + .3, lambda e, u, k, s: okb(e, 3.4) and blamp(*e, u))
    for q in BIGR:
        if ln(q).intersects(wz): row(ln(q), 6.6, hwof(q) + .36, lambda e, u, k, s: okb(e, 2.4) and ctree(*e, .92 + (k % 3) * .06, ('leaf', 'fall', 'fall', 'leaf', 'pink')[(k + (s > 0)) % 5], k * 3 + (s > 0)), 4.8)
    # 주차장 등과 현수막
    for i, P in enumerate(BAY):
        bn = 0
        for j, q in enumerate(list(P.convex_hull.exterior.coords)[:-1]):
            c = P.centroid; v = dirv(q, (c.x, c.y)); p = (q[0] + v[0] * .35, q[1] + v[1] * .35)
            if j % 2 == i % 2: okw(p, .3, 1.5) and alamp(*p, v, 3.5)
            elif not bn and okw((p[0] + v[0] * .4, p[1] + v[1] * .4), .5, 1.2, 2.3): bn = 1; banner(p[0] + v[0] * .4, p[1] + v[1] * .4, math.atan2(v[0], v[1]), f'm_west_bn{(i + j) % 4}')
    # 벼룩시장(서쪽 위 마당), 이름 글자(북쪽 나들목), 쉼터(남쪽 끝), 병원 앞 화단
    for i, (x, y) in enumerate(((584, 577), (605, 578), (626, 579), (583, 608), (604, 610), (624, 612))): stall(*M(x, y), math.radians(-3) + (math.pi if i > 2 else 0), ('#ff7a6a', '#4ab4f0', '#ffc83c', '#8ad070', '#b07ae8', '#ff8ab0')[i], i)
    c = M(604, 594); g.tube((c[0], 0, c[1]), (c[0], 4.6, c[1]), .09, .06, 7, '#f4e4cc', cap=False); g.ball((c[0], 4.7, c[1]), .2, '#ffe2a0', 1.7, 8, 6); solid('c', *c, .2); USED.append(c); [strand((c[0], 4.5, c[1]), (c[0] + math.cos(a) * 4.4, 2.55, c[1] + math.sin(a) * 4.0), 7, party, .35) for a in np.arange(.2, 6.2, 1.047)]
    ptower(*M(588, 553), -.05); ptower(*M(690, 512), .5); ptower(*M(1150, 482), -.5)
    bigtext('선부동', *M(958, 283), math.radians(62), 1.5, ('#ff7a5a', '#ffd23c', '#4ab4f0')); [ctree(*M(x, y), .8, k2, i, True) for i, (x, y, k2) in enumerate(((966, 256, 'pink'), (948, 306, 'fall'), (973, 262, 'leaf')))]
    pavilion(*M(822, 1086)); slide(*M(800, 1022), .6); [ctree(*M(x, y), .95, k2, i, True) for i, (x, y, k2) in enumerate(((845, 1030, 'fall'), (846, 1062, 'pink'), (838, 1112, 'leaf'), (806, 1078, 'fall'), (846, 1094, 'fall'), (826, 1026, 'leaf'), (788, 1048, 'pink')))]; [bench(*M(x, y), a) for x, y, a in ((818, 1046, -.2), (840, 1070, 1.5))]
    for i, (x, y, a) in enumerate(((640, 706, 1.45), (644, 730, 1.35), (648, 752, 1.2), (658, 552, 1.2), (662, 576, 1.3), (664, 598, 1.4), (560, 640, -.05), (590, 641, -.05), (690, 790, -.6), (716, 806, -.6))): okw(M(x, y), .4, 1) and (planter(*M(x, y), a, 1.5, i, ('#e8dcc8', '#c88a5c')[i % 2]) if i % 3 else bench(*M(x, y), a))
    [okw(M(x, y), .4, 1.2) and ctree(*M(x, y), .95, k2, i + 40) for i, (x, y, k2) in enumerate(((650, 540, 'pink'), (652, 610, 'fall'), (634, 748, 'pink'), (650, 716, 'leaf'), (702, 796, 'fall'), (900, 424, 'pink'), (560, 632, 'leaf'), (610, 634, 'fall')))]; [flagp(*M(x, 640), c2) for x, c2 in ((524, '#ffffff'), (531, '#4ab4f0'), (538, '#5aa86a')) if okw(M(x, 640), .3, .5)]
def stall(x, z, ry, col, seed=0):   # 벼룩시장 천막: 뾰족 지붕 + 물건 놓인 탁자
    P = rect(x, z, 2.3, 1.9, ry)
    if not fits(P): return
    CARP.append(P.buffer(.1)); K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (x + a * K + c * S, b, z - a * S + c * K); r = random.Random(seed); [g.tube(f(a, 0, b), f(a, 1.5, b), .03, .03, 5, '#f4f0e8', cap=False) for a in (-1.05, 1.05) for b in (-.85, .85)]; E4 = [f(-1.15, 1.46, .95), f(1.15, 1.46, .95), f(1.15, 1.46, -.95), f(-1.15, 1.46, -.95)]; T = f(0, 2.25, 0)
    for i in range(4):
        a, b = np.array(E4[i]), np.array(E4[(i + 1) % 4])
        for j in range(4): p, q = a + (b - a) * j / 4, a + (b - a) * (j + 1) / 4; c = lin(col) if (i * 4 + j) % 2 else (.95, .9, .82); g.face([p, q, T], tint=c, em=.22); g.face([q, p, T], tint=c, em=.6); dn = np.array((0, -.16, 0)); v = [p + dn, q + dn, q, p]; g.face(v, tint=c, em=.3); g.face(v[::-1], tint=c, em=.5)
    g.box(f(0, 0, .3), (1.8, .5, .7), ry, mix(col, '#ffffff', .2)); g.box(f(0, .36, .31), (1.84, .13, .74), ry, '#fff0d0'); g.box(f(0, .5, .3), (1.9, .05, .8), ry, '#fff4e0', skip=''); [(g.ball(f(-.75 + i * .3, .64, .18 + (i % 2) * .26), (.1, .11, .1), r.choice(['#ff7a6a', '#ffd23c', '#5ab8f0', '#8ad070', '#b07ae8', '#ffffff']), .1, 6, 5) if i % 3 else g.box(f(-.75 + i * .3, .55, .2 + (i % 2) * .2), (.2, .2, .16), ry + r.random(), r.choice(['#ff8ab0', '#ffb84a', '#6ac8c0']))) for i in range(6)]
    g.ball(f(0, 1.62, 0), .1, '#ffe6b0', 1.8, 6, 5); glow(f(0, 1.5, .1), (1.4, 1.2), DN, WARM, 9); sbx(*(f(0, 0, .2)[i] for i in (0, 2)), 1.95, 1.0, ry); [solid('c', *(f(a, 0, -.85)[i] for i in (0, 2)), .08) for a in (-1.05, 1.05)]; USED.append((x, z))
def ptower(x, z, ry, h=3.4):   # 멀리서 보이는 주차장 P 간판
    if not okw((x, z), .3, .8): return
    g.box((x, 0, z), (.5, .22, .5), ry, '#c8ccd4'); g.box((x, .2, z), (.2, h - .9, .2), ry, '#3a5ac8'); g.box((x, h - .75, z), (.95, .95, .24), ry, '#2a62d8', .9, skip=''); K, S = math.cos(ry), math.sin(ry)
    for s in (1, -1): w = Wl([(x - .4 * K * s + S * .125 * s, z + .4 * S * s + K * .125 * s), (x + .4 * K * s + S * .125 * s, z - .4 * S * s + K * .125 * s)]); w.text('P', .4, h - .28, .6, .68, '#ffffff', 1.5, .0, .03); glow((x + S * .4 * s, h - .3, z + K * .4 * s), (.9, .9), (S * s, K * s), (.4, .6, 1), 2.5)
    solid('c', x, z, .3); USED.append((x, z))
def bigtext(t, x, z, ry, h, cols, y=.35):   # 길가에 세운 큰 점토 글자
    n = len(t); K, S = math.cos(ry), math.sin(ry); w = n * h * 1.02; g.box((x, 0, z), (w + .5, y, .9), ry, '#f0e4d0'); g.box((x, y - .05, z), (w + .3, .06, .7), ry, '#ffe2a0', 1.0, skip=''); g.box((x, y, z), (w + .24, h + .3, .14), ry, '#34306a', .12); g.box((x, y + h + .3, z), (w + .34, .1, .24), ry, '#ffd98a', .9, skip=''); [g.box((x + a * K, y, z - a * S), (.1, h + .3, .24), ry, '#ffd98a', .9) for a in (-w / 2 - .12, w / 2 + .12)]
    for s in (1, -1): w2 = Wl([(x - w / 2 * K * s + S * .07 * s, z + w / 2 * S * s + K * .07 * s), (x + w / 2 * K * s + S * .07 * s, z - w / 2 * S * s + K * .07 * s)]); [w2.text(ch, (i + .5) * h * 1.02, y + .15 + h / 2, h * .96, h * .96, cols[i % len(cols)], .75, .02, .22) for i, ch in enumerate(t)]; glow((x + S * .8 * s, y + h / 2, z + K * .8 * s), (w, h), (S * s, K * s), (1, .8, .6), 1.6)
    sbx(x, z, w + .5, .95, ry); USED.append((x, z))
def pavilion(x, z):   # 육각 정자: 기와지붕 + 마루 + 등
    n = 6; P = [(x + math.cos(i * 1.047) * 1.5, z + math.sin(i * 1.047) * 1.5) for i in range(n)]; g.lathe((x, 0, z), [(1.85, 0), (1.8, .22), (1.7, .24), (0, .25)], 6, '#c89a6a'); [(g.tube((p[0], .2, p[1]), (p[0], 2.3, p[1]), .1, .09, 7, '#a8442c', cap=False), solid('c', *p, .16)) for p in P]
    prof = [(2.35, 2.3, .15), (1.75, 2.58, .06), (1.05, 3.0, .02), (.45, 3.5, 0), (.12, 3.8, 0)]; gt = wtint('#6a7098', 't_west_giwa')
    for (r0, h0, l0), (r1, h1, l1) in zip(prof, prof[1:]):
        for i in range(n):
            q = lambda j, R0, h, up=0: (x + math.cos(j * 1.047) * R0, h + up, z + math.sin(j * 1.047) * R0)
            for s in range(2): a, b = i + s / 2, i + (s + 1) / 2; cr = lambda v: math.cos(math.pi / 6) / math.cos((v % 1 - .5) * 1.047); up = lambda v, l: l * abs((v % 1) * 2 - 1) ** 2; f = [q(b, r0 * cr(b), h0, up(b, l0)), q(a, r0 * cr(a), h0, up(a, l0)), q(a, r1 * cr(a), h1, up(a, l1)), q(b, r1 * cr(b), h1, up(b, l1))]; g.face(f, 't_west_giwa', [(1, 0), (0, 0), (0, min(1, math.dist(f[1], f[2]))), (1, min(1, math.dist(f[1], f[2])))], gt); r0 > 2 and g.face(f[::-1], tint='#c86a3c', em=.45)
    [g.tube((x + math.cos(i * 1.047) * 1.8, 2.62, z + math.sin(i * 1.047) * 1.8), (x + math.cos(i * 1.047) * .4, 3.56, z + math.sin(i * 1.047) * .4), .05, .06, 4, '#3a4060', cap=False) for i in range(n)]; g.ball((x, 3.86, z), .16, '#ffd23c', .4, 7, 5); g.face([(x + math.cos(-i * 1.047) * 1.75, 2.5, z + math.sin(-i * 1.047) * 1.75) for i in range(6)][::-1], tint='#d88a5c', em=.4); g.ball((x, 2.1, z), (.2, .24, .2), '#ffd890', 1.5, 8, 6); glow((x, 1.95, z), (.8, .8), DN, WARM, 14); solid('c', x, z, 1.55); USED.append((x, z))
def slide(x, z, ry):   # 놀이터: 지붕 있는 탑 + 노란 미끄럼틀 + 그네
    K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c=0: (x + a * K + c * S, b, z - a * S + c * K); PUT2 = Point(x, z); [g.tube(f(a, 0, c), f(a, 2.0, c), .06, .06, 6, '#4ab4f0', cap=False) for a in (-.5, .5) for c in (-.5, .5)]; g.box(f(0, .95, 0), (1.15, .1, 1.15), ry, '#ff8a6a', skip=''); T = f(0, 2.75, 0); E4 = [f(-.7, 2.0, .7), f(.7, 2.0, .7), f(.7, 2.0, -.7), f(-.7, 2.0, -.7)]; [(g.face([E4[i], E4[(i + 1) % 4], T], tint='#ff5a6a'), g.face([E4[(i + 1) % 4], E4[i], T], tint='#ff8a8a', em=.2)) for i in range(4)]
    A = [(.55, 1.05), (.95, .95), (1.5, .5), (2.0, .2), (2.35, .16)]
    for (a, h), (b, h2) in zip(A, A[1:]): v = [f(a, h, .3), f(b, h2, .3), f(b, h2, -.3), f(a, h, -.3)]; g.face(v, tint='#ffd23c'); g.face(v[::-1], tint='#e8b030'); [(g.face(u, tint='#ffb02c'), g.face(u[::-1], tint='#ffb02c')) for u in ([f(a, h - .02, c), f(b, h2 - .02, c), f(b, h2 + .2, c), f(a, h + .2, c)] for c in (-.32, .32))]
    [g.box(f(-.62 - i * .14, .78 - i * .2, 0), (.16, .06, .7), ry, '#8ad070', skip='') for i in range(4)]; sbx(*(f(.7, 0)[i] for i in (0, 2)), 3.4, 1.1, ry); [g.tube(f(a, 0, 2.2 + c), f(a, 1.9, 2.2), .05, .05, 5, '#ff8ab0', cap=False) for a in (-1.1, 1.1) for c in (-.5, .5)]; g.tube(f(-1.2, 1.9, 2.2), f(1.2, 1.9, 2.2), .05, .05, 6, '#ff8ab0')
    for a in (-.5, .5): [g.tube(f(a + e, 1.88, 2.2), f(a + e, .5, 2.2 + a * .3), .012, .012, 3, '#c8ccd4', cap=False) for e in (-.18, .18)]; g.box(f(a, .46, 2.2 + a * .3), (.46, .05, .22), ry, '#4ab4f0', skip='')
    sbx(*(f(0, 0, 2.2)[i] for i in (0, 2)), 2.5, .9, ry); g.lathe(f(-1.6, 0, 1.0), [(.2, 0), (.08, .1), (.08, .35)], 7, '#c8ccd4'); g.ball(f(-1.6, .55, 1.0), (.3, .2, .16), '#ff7a6a', 0, 8, 6); solid('c', *(f(-1.6, 0, 1.0)[i] for i in (0, 2)), .28); glow(f(0, 1.9, 0), (1, 1), DN, WARM, 6); USED.append((x, z)); USED.append(tuple(f(0, 0, 2.2)[i] for i in (0, 2)))
def banner(x, z, ry, cell):   # 말뚝 사이에 건 현수막
    K, S = math.cos(ry), math.sin(ry); w = C[cell]['w'] * .85; h = C[cell]['h'] * .85; [g.tube((x + a * K, 0, z - a * S), (x + a * K, 1.55, z - a * S), .035, .03, 5, '#c8b498', cap=False) for a in (-w / 2, w / 2)]; g.box((x, 1.05, z), (w - .06, h, .02), ry, '#ffffff', skip='', cells={'f': (cell, .8), 'k': (cell, .8)}); solid('line', (x - w / 2 * K, z + w / 2 * S), (x + w / 2 * K, z - w / 2 * S), .06); USED.append((x, z)); glow((x + S * .3, 1.2, z + K * .3), (w, h), (S, K), (1, .9, .8), .8)
def arcade(l, a, b, w=1.62, y0=3.3, hh=.85):   # 시장 지붕: 벽에서 뻗은 테 + 물빛·살구빛 천장
    n = round((b - a) / 1.9); q = 6; col = ['#ffe6b8', '#8ad8c0', '#ffe6b8', '#ff9a7a']; X = [(math.cos(math.pi * (1 - j / q)) * w, y0 + math.sin(math.pi * j / q) * hh) for j in range(q + 1)]; R3 = []
    for i in range(n + 1): p, u = on(l, a + (b - a) * i / n); m = nU(u, 1); V = [(p[0] + m[0] * x, y, p[1] + m[1] * x) for x, y in X]; R3.append((V, p, u, m)); [g.tube(c, d, .05, .05, 4, '#d8c8b0', 0, cap=False) for c, d in zip(V, V[1:])]; g.tube((p[0] - m[0] * 2.35, y0, p[1] - m[1] * 2.35), (p[0] + m[0] * 2.35, y0, p[1] + m[1] * 2.35), .04, .04, 4, '#d8d4c8', cap=False)
    for i in range(n):
        A2, B2 = R3[i][0], R3[i + 1][0]; c = col[i % 4]
        for j in range(q): f = [A2[j], B2[j], B2[j + 1], A2[j + 1]]; f = f if np.cross(np.subtract(f[1], f[0]), np.subtract(f[3], f[0]))[1] > 0 else f[::-1]; g.face(f, tint=mul(c, .8), em=.18); g.face(f[::-1], tint=c, em=.42)
        p = np.add(R3[i][1], R3[i + 1][1]) / 2; m = R3[i][3]; u = R3[i][2]; glow((p[0], y0 + .3, p[1]), (1.6, 2.2), DN, (1, .84, .6), 1.5); [(g.ball((p[0] + m[0] * o, y0 - .34, p[1] + m[1] * o), (.15, .19, .15), ('#ff6a4a', '#ffd84a')[(i + (o > 0)) % 2], 1.3, 14, 8), g.tube((p[0] + m[0] * o, y0 - .16, p[1] + m[1] * o), (p[0] + m[0] * o, y0 + .4, p[1] + m[1] * o), .01, .01, 3, '#3a2a24', cap=False)) for o in (-.8, .8)]
        for s in range(8): o0, o1 = -1.5 + s * .375, -1.5 + (s + 1) * .375 - .04; q2 = R3[i][1]; c2 = ('#ff7a8a', '#ffd84a', '#5ad8ff', '#8ae06a')[(s + i) % 4]; v = [(q2[0] + m[0] * o0, y0 - .02, q2[1] + m[1] * o0), (q2[0] + m[0] * (o0 + o1) / 2, y0 - .32, q2[1] + m[1] * (o0 + o1) / 2), (q2[0] + m[0] * o1, y0 - .02, q2[1] + m[1] * o1)]; i % 2 == 0 and (g.face(v, tint=c2, em=.45), g.face(v[::-1], tint=c2, em=.45))
O_, W_, K_, PK_, Y_, B_, R_1 = '#f0802c', '#ffffff', '#26242e', '#f0588a', '#ffd23c', '#2a6fd6', '#e23b3b'
