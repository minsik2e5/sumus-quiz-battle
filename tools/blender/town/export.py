"""합치기: geom.npz + light.npz + ground.npy + pack.json → town.json · b*.bin(뼈대) · d*.bin(가까이 가면 받는 자잘한 것) · lm.webp · sky.webp.  python export.py <일거리 폴더> <나갈 폴더>
동네를 T(13) 단위 타일로 나누고, 타일마다 그릴 차례를 [멀리용 나무 | 뼈대(큰 것부터) | 가까이용 나무 | 자잘한 것(큰 것부터)] 로 적음 → 엔진은 거리에 맞춰 앞에서부터 필요한 만큼만 한 번에 그림.
꼭짓점마다 「내가 속한 물건의 크기와 가운데」를 적어 두어, 멀어지면 톡 사라지지 않고 가운데로 줄어들며 사라짐. 크기 s 인 물건은 s × K(화면 단계) 거리까지 보임.
꼭짓점 색 = 물건 색 × 구운 빛 / GAIN. 넷째 값 = 정전일 때 달빛을 받는 정도. 파일은 앞 값과의 차이로 적어 gzip 이 잘 먹음(엔진의 unpack 과 짝)"""
import sys, json, math, os, glob, base64, time, zlib; import numpy as np; from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from look import DUSK, FLATS, EMIT
W, OUT = sys.argv[1:3]; H0 = os.path.dirname(os.path.abspath(__file__)); EX = float(os.environ.get('EX', 1.75)); GAIN = 3.0 if DUSK else 2.0; T0 = time.time(); Z = np.load(W + '/geom.npz'); PK = json.load(open(W + '/pack.json')); L = np.load(W + '/light.npz')['L']; J = json.load(open(W + '/lights.json')); G = json.load(open(W + '/grid.json')); DD = json.load(open(W + '/data.json')); X0, Z0, X1, Z1 = J['area']; CX, CZ = (X0 + X1) / 2, (Z0 + Z1) / 2; HALF = max(X1 - X0, Z1 - Z0) / 2
Q = 512; TS = 13; BD = 2; BB = 4   # Q = 자리 눈금 · TS = 타일 크기 · 자잘한 것은 BD×BD 타일, 뼈대는 BB×BB 타일이 파일 하나
FARG = [1.08, 1.08, 1.08, 1]   # 멀리용 나무 밝기를 가까이 것과 맞춤
SR = .3; SB = SR   # 나무는 거리 SR × K 부터 멀리용으로. SB 보다 작은 물건(= 그 안에서만 보이는 것)은 자잘한 것 파일로
MOON = np.array([-.283, .743, -.606])   # light.py 의 달빛이 오는 쪽
enc = lambda v: (np.clip(v / GAIN, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8); names = list(Z['names']); P, N, U, C, T, E, tri = [Z[k] for k in ('P', 'N', 'U', 'C', 'T', 'E', 'tri')]; RC = [PK['rec'].get(n, PK['rec']['flat']) for n in names]; rec = np.array([q[1:] for q in RC]); pg = np.array([q[0] for q in RC]); lum = lambda c: c @ np.array([.2126, .7152, .0722])
KN, TOP = .75, float(os.environ.get('TOP', 1.35))
def tone(v):   # 색 맞춤: 어두운 곳은 푸른 보라, 밝은 곳은 따뜻한 살구빛으로 기울이고 아주 밝은 데만 눌러 줌
    if DUSK: m = v.max(-1, keepdims=True); return v * np.where(m > 1.6, (1.6 + 1.3 * (1 - np.exp(-(m - 1.6) / 1.5))) / np.maximum(m, 1e-6), 1)   # 새 분위기: 색은 엔진이 맞추고, 여기서는 넘치는 밝기만 눌러 줌
    v = v * EX; y = (v @ np.array([.3, .5, .2]))[..., None]; t = np.clip((y - .18) / .75, 0, 1); t = t * t * (3 - 2 * t); v = v * (np.array([.84, .74, 1.22]) * (1 - t) + np.array([1.10, 1.0, .90]) * t); v = v / (1 + .26 * np.maximum(0, v - .75)); m = v.max(-1, keepdims=True); return v * np.where(m > KN, (KN + (TOP - KN) * (1 - np.exp(-(m - KN) / .9))) / np.maximum(m, 1e-6), 1)   # 좁은 골목에 등이 몰려도 하얗게 날아가지 않게, 색은 그대로 두고 밝기만 TOP 까지
def twin():   # 글자·그림 판과 똑같은 자리에 겹친 민무늬 면(간판 상자 옆면…)은 뺌: 깊이가 같아 글자가 묻힘
    k = np.sort((np.round(P * 200).astype(np.int64) + (1 << 20)) @ np.array([1 << 42, 1 << 21, 1]), 1); fl = np.array([n in FLATS for n in names])[C]; h = k @ np.array([1, 1000003, 998244353, 1315423911]); return ~(fl & np.isin(h, h[~fl]))
ok = twin(); print('겹쳐서 뺀 면', int((~ok).sum())); P, N, U, C, T, E, tri, L = [v[ok] for v in (P, N, U, C, T, E, tri, L)]
L = L.copy(); rf = np.flatnonzero(np.isin(np.array(names)[C], ['t_slab', 't_urea'])); q = L[rf].mean(-1); m = q.max(1, keepdims=True); k = q < m * .3; L[rf] = np.where(k[..., None], (L[rf] * ~k[..., None]).sum(1, keepdims=True) / np.maximum(1, (~k).sum(1))[:, None, None] * .6, L[rf])   # 옥상: 모서리가 옥탑 속에 묻혀 까맣게 번지는 것을 막음
def clay():   # 점토 덩어리(나무·덤불)는 색을 면마다가 아니라 점마다: 같은 점·같은 방향끼리 평균 → 각져 보이지 않음
    v = np.repeat(T[:, None, :], 4, 1).astype(np.float64); f = np.flatnonzero(np.array([n in ('w_plain0', 'x_leaf', 'x_pine', 'x_car') for n in names])[C] & (np.abs(N - N[:, :1]).max((1, 2)) > .02)); k = np.concatenate([np.round(P[f] * 200), np.round(N[f] * 8)], -1).reshape(-1, 6).astype(np.int32); _, i = np.unique(k, axis=0, return_inverse=True); i = i.ravel(); w = v[f].reshape(-1, 3); c = np.bincount(i); v[f] = np.stack([np.bincount(i, w[:, q]) / c for q in range(3)], 1)[i].reshape(-1, 4, 3); return v
lit = E[:, None, None]; own = np.where(lit > .5, np.minimum(lit, 1.05) * EMIT if DUSK else lit, 0); light = np.where(lit > .5, own, tone(L * (1 if DUSK else 1.3)) + np.where(lit > 0, lit, 0) * .9)
if DUSK:   # 얇은 천(차양·포장마차 지붕): 안쪽에서 비친 불빛이 겉으로 배어 나옴
    k = np.round(P.mean(1) * 100).astype(np.int64) + (1 << 20); k = (k[:, 0] << 42) | (k[:, 1] << 21) | k[:, 2]; g, i, w = np.unique(k, return_inverse=True, return_counts=True); m = np.zeros(len(g)); np.maximum.at(m, i, np.where(E <= .5, E, 0)); thin = (E < .02) & (w[i] == 2) & (m[i] > .1); print('불빛이 배는 천', int(thin.sum())); light = light + np.where(thin, m[i], 0)[:, None, None] * np.array([1.0, .86, .62]) * 2.4 + np.array([.11, .10, .115])
col = enc(clay() * light); isflat = np.array([n in FLATS for n in names])[C]; r = rec[C]; uv = np.stack([r[:, None, 0] + U[..., 0] * (r[:, None, 2] - r[:, None, 0]), r[:, None, 1] + U[..., 1] * (r[:, None, 3] - r[:, None, 1])], -1); uv[isflat] = r[isflat][:, None, :2]; page = pg[C]
# 정전이면 등불 빛을 빼고 달빛만: 그때의 밝기를 색의 넷째 값에 따로 적음
n = N / np.maximum(1e-6, np.linalg.norm(N, axis=-1, keepdims=True)); mt = .16 * (.6 + .4 * n[..., 1]) + .34 * np.maximum(0, n @ MOON); mt = np.where(E[:, None] > .5, .10, mt) * np.maximum(.05, lum(T))[:, None]; col = np.concatenate([col, (np.sqrt(np.clip(mt * 2, 0, 1)) * 255 + .5).astype(np.uint8)[..., None]], -1)
col = np.minimum(254, (col.astype(np.int16) + 1) // 2 * 2).astype(np.uint8)   # 빛깔을 두 칸 단위로: 눈에는 안 보이고 겹치는 꼭짓점이 늘어 내려받기가 줄어듦

# ── 덩이 나누기: 붙어 있는 면끼리 한 물건 ──
def join(keys, f):   # keys (면, 4) 같은 값이면 붙은 것 → 면마다 덩이 번호
    u, inv = np.unique(keys.ravel(), return_inverse=True); inv = inv.reshape(-1, 4); lab = np.arange(len(inv)); fl = np.repeat(lab, 4)
    for _ in range(400):
        vm = np.full(len(u), len(inv)); np.minimum.at(vm, inv.ravel(), lab[fl]); q = np.minimum(vm[inv].min(1), lab); q = q[q]; q = q[q]
        if (q == lab).all(): break
        lab = q
    return np.unique(lab, return_inverse=True)[1]
def span(g, n=None):   # 덩이마다 상자
    n = n or g.max() + 1; lo = np.full((n, 3), 1e9); hi = -lo; np.minimum.at(lo, g, P.min(1)); np.maximum.at(hi, g, P.max(1)); return lo, hi
size = lambda e: (lambda s: np.maximum(np.sqrt(s[:, 2] * s[:, 1]), .4 * s[:, 2]))(np.sort(e, 1)); nt = np.where(tri, 1, 2)
q = np.round(P * 200).astype(np.int64) + (1 << 20); PKY = (q[..., 0] << 42) | (q[..., 1] << 21) | q[..., 2]; comp = join(PKY, P); lo, hi = span(comp); ext = hi - lo; cnt = np.bincount(comp, nt)
# 큰 덩이(건물)는 평평하게(또는 둥글게) 이어진 면끼리 다시 나눔. 무늬가 있는 면(벽·창·가게)은 구멍이 나지 않게 늘 그림
nq = np.round(n * 6).astype(np.int64) + 8; part = join(PKY * 7919 ^ ((nq[..., 0] << 8 | nq[..., 1] << 4 | nq[..., 2]) * 1000003 + comp[:, None] * 2654435761), P); plo, phi = span(part); big = ext.max(1)[comp] >= 2.6
S = np.where(big, size(phi - plo)[part], size(ext)[comp]); mid = np.where(big[:, None], (plo + phi)[part] / 2, (lo + hi)[comp] / 2); S = np.where(big & (~isflat | (E > .5)), 99, S); lamp = (np.bincount(comp, E > .5) > .5 * np.bincount(comp)) & (cnt <= 90); S = np.where(lamp[comp] & (S < .5), np.minimum(S * 2.2, .5), S);   # 켜진 작은 불(신호등·전구)은 두 배 멀리까지
if DUSK:   # 같은 벽면에 나란한 넓은 판들(아파트 베란다 난간벽·층 띠)은 하나씩 보면 작아도 함께 벽을 이룸 → 늘 그림. 안 그러면 폰에서 먼 아파트가 줄무늬만 남음
    pn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); pl = np.linalg.norm(pn, axis=1); ar = pl * np.where(tri, .5, 1); pn = pn / np.maximum(pl, 1e-9)[:, None]; pm = P.mean(1); kq = np.concatenate([np.round(np.concatenate([pn * 12, (pn * pm).sum(1, keepdims=True) * 12], 1)), np.floor(pm[:, ::2] / 24)], 1).astype(np.int64); sh = np.unique(kq, axis=0, return_inverse=True)[1].ravel(); wall = (S < 90) & (np.abs(pn[:, 1]) < .3) & (ar > .07) & (pm[:, 1] > 1.6) & ((E < .5) | ~isflat) & ~np.array([n in ('x_leaf', 'x_pine') for n in names])[C]; tot = np.bincount(sh, np.where(wall, ar, 0))[sh]; wall &= tot > 4; S = np.where(wall, 99, S); one = big & (ext.max(1)[comp] < 6) & (hi[comp][:, 1] < 3.4) & (lo[comp][:, 1] < 1.2); S = np.where(one, size(ext)[comp], S); mid = np.where(one[:, None], (lo + hi)[comp] / 2, mid); big &= ~one   # 정류장·포장마차만 한 것은 통째로 한 물건 → 카메라 앞에 오면 점무늬 대신 작아짐
    print('늘 그리는 벽 판', int(nt[wall].sum()), '/', int(nt.sum()))
grp = np.where(big, part, comp + part.max() + 1)
# ── 카메라를 막는 것(건물·담·집채만 한 것)과 그 밖의 것(기둥·간판·차양·나무·차). 카메라는 막는 것 앞에서 멈추고, 그 밖의 것은 사이에 끼면 흐려짐 ──
_nc = comp.max() + 1; _va = np.bincount(comp, np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) * np.where(tri, .5, 1) * (np.abs(n[:, 0, 1]) < .35), _nc); _wd = np.maximum(ext[:, 0], ext[:, 2]); _lf = np.bincount(comp, np.array([n_ in ('x_leaf', 'x_pine') for n_ in names])[C] | (np.array([n_ == 'w_plain0' for n_ in names])[C] & (np.abs(N - N[:, :1]).max((1, 2)) > .02)), _nc) > .4 * np.bincount(comp)
hardc = ~_lf & (((lo[:, 1] < .5) & (_wd >= .9) & ((_va >= 3) | ((ext.max(1) >= 2.6) & (_va >= 1.3)) | (hi[:, 1] < .35))) | (_va >= 8)); hard = hardc[comp]; print('카메라를 막는 덩이', int(hardc.sum()), '/', _nc)
def camgrid(k=4, LV=16, LS=.25):   # 칸마다 한 바이트: 아래 네 자리 = 땅에서 이어진 것의 높이(칸 수), 위 네 자리 = 그 위에 떠 있는 첫 것의 바닥(15 = 없음). 높이 한 칸 .25
    w = np.flatnonzero(hard & (hi[comp][:, 1] >= .35)); g = np.zeros((LV, G['h'], G['w']), bool); q = lambda v: ((v - np.array([G['x'], G['z']])) / G['s'] * k); y0, y1 = P[w][:, :, 1].min(1), P[w][:, :, 1].max(1); a, b = np.floor(np.maximum(0, y0 + .02) / LS).astype(int), np.floor(np.maximum(0, y1 - .02) / LS).astype(int); xz = q(P[w][:, :, ::2].astype(float))
    for l in range(LV):
        im = Image.new('L', (G['w'] * k, G['h'] * k)); d = ImageDraw.Draw(im)
        for i in np.flatnonzero((a <= l) & (b >= l)): d.polygon([tuple(v) for v in xz[i][:3 if tri[w[i]] else 4]], fill=255, outline=255)
        g[l] = np.asarray(im).reshape(G['h'], k, G['w'], k).max((1, 3)) > 0
    top = np.where(g.all(0), LV, (~g).argmax(0)); up = g & (np.arange(LV)[:, None, None] > top); over = np.where(up.any(0), up.argmax(0), 15); print('카메라 높이 지도: 막힌 칸', round(float((top > 0).mean()), 3), '떠 있는 칸', round(float((over < 15).mean()), 3)); return base64.b64encode((np.minimum(top, 15) | np.minimum(over, 15) << 4).astype(np.uint8).tobytes()).decode()
if DUSK: G['cam'] = camgrid()

# ── 나무: 둥근 덩어리가 겹친 무리를 멀리서는 낮은 덩어리 하나로 ──
def round_(g, c, h):   # 정말 공처럼 생겼나: 꼭짓점이 타원 껍질에서 고르게 붙어 있는 것만(나무 머리 .13 아래. 아치·계단·상자·고리는 그보다 커서 멀리서도 제 모양대로)
    r = np.linalg.norm((P - c[g][:, None]) / np.maximum(h, 1e-6)[g][:, None], axis=2); n = np.bincount(g); m = np.bincount(g, r.mean(1)) / n; return (np.sqrt(np.maximum(0, np.bincount(g, (r * r).mean(1)) / n - m * m)) < .138) & (m > .8) & (m < 1.15)
es = np.sort(ext, 1); isball = (cnt >= 40) & (es[:, 2] > .45) & (es[:, 2] < 5) & (es[:, 0] > es[:, 2] * .5) & round_(comp, (lo + hi) / 2, ext / 2)
leafy = np.array([n in ('w_plain0', 'x_leaf', 'x_pine') or any(k in n for k in ('leaf', 'pine', 'fall', 'hedge', 'needle', 'bush')) for n in names])[C] & (T.max(1) > 2 * np.maximum(.02, T.min(1))); rb = int(isball.sum()); isball &= np.bincount(comp, leafy) > .5 * np.bincount(comp); print('나무 덩어리', int(isball.sum()), '/ 둥근 것', rb)   # 잎 무늬에 색이 있는 것만. 시계탑 지붕·옥상 모형 같은 둥근 물건은 뭉뚱그리지 않음
bi = np.flatnonzero(isball); bc = (lo + hi)[bi] / 2; br = ext[bi] / 2; par = list(range(len(bi)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
cellm = {}
for i, c in enumerate(bc): cellm.setdefault((int(c[0] // 2.5), int(c[2] // 2.5)), []).append(i)
for (a, b), l in cellm.items():
    o = np.array([i for da in (-1, 0, 1) for db in (-1, 0, 1) for i in cellm.get((a + da, b + db), [])])
    for i in l:
        d = np.linalg.norm(bc[o] - bc[i], axis=1); [par.__setitem__(find(int(j)), find(i)) for j in o[(d < (br[o].mean(1) + br[i].mean()) * .62)]]
root = np.array([find(i) for i in range(len(bi))]) if len(bi) else np.zeros(0, int); order = np.argsort(comp, kind='stable'); at = np.searchsorted(comp[order], np.arange(comp.max() + 2)); kind = np.zeros(len(P), np.uint8); far = []   # far = (점, 색, uv, 면, 쪽, 가운데, 크기)
def ico(k):   # 둥근 공: 12 또는 42점
    t = (1 + 5 ** .5) / 2; v = [np.array(p, float) for p in [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]; f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(k):
        c = {}; g = []
        def h(a, b):
            q = (min(a, b), max(a, b))
            if q not in c: c[q] = len(v); v.append((v[a] + v[b]) / 2)
            return c[q]
        for a, b, d in f: x, y, z = h(a, b), h(b, d), h(d, a); g += [(a, x, z), (b, y, x), (d, z, y), (x, y, z)]
        f = g
    v = np.array(v); return v / np.linalg.norm(v, axis=1, keepdims=True), np.array(f)
def four(n, F):   # 이웃한 점끼리 무늬 네 귀퉁이 가운데 다른 곳을 쓰게(세모마다 무늬가 고르게 펴짐)
    nb = [set() for _ in range(n)]; [nb[a].update((b, c)) or nb[b].update((a, c)) or nb[c].update((a, b)) for a, b, c in F.tolist()]; g = [-1] * n; seq = [0]
    while len(seq) < n: seq.append(max((i for i in range(n) if i not in seq), key=lambda i: len(nb[i] & set(seq))))
    def go(k):
        if k == n: return True
        i = seq[k]
        for c in range(4):
            if all(g[j] != c for j in nb[i]):
                g[i] = c
                if go(k + 1): return True
        g[i] = -1; return False
    assert go(0); return np.array([(.06, .06), (.94, .06), (.94, .94), (.06, .94)])[g]
ICO = [ico(0), ico(1)]; FU = [four(len(d), f) for d, f in ICO]
def paint(V, D, c, t, q, fs, ik, a, b):   # 멀리용 덩어리의 점마다: 둘레의 진짜 잎 색을 섞고(바깥쪽일수록 많이), 무늬 자리를 정함
    vs = P[fs].reshape(-1, 3); cv = col[fs].reshape(-1, 4).astype(float); w = np.exp(-((V[:, None] - vs[None]) ** 2).sum(-1) / (.10 * np.square(b - a).mean())) * np.exp(4 * np.minimum(0, ((vs - c) @ D.T).T / t[:, None] - 1)) + 1e-12; w /= w.sum(1, keepdims=True); ce = np.bincount(C[fs]).argmax(); rr = rec[ce]; uu = np.repeat(rr[None, :2], len(V), 0) if names[ce] in FLATS else rr[:2] + FU[ik] * (rr[2:] - rr[:2]); cl = w @ cv ** 2.2; y = cl[:, :3].max(1); cl *= np.maximum(1, .6 * np.median(cv[:, :3].max(1) ** 2.2) / np.maximum(1e-3, y))[:, None]   # 덩어리 속에 묻혀 새까만 점이 틈으로 보이지 않게
    far.append((V, np.minimum(255, cl ** (1 / 2.2) * FARG + .5).astype(np.uint8), uu, ICO[ik][1], int(pg[ce]), *q))
def unfold(V, R, F, c):   # 덩어리가 접혀 뒤집힌 면(검은 구멍)이 생기면, 다 펴질 때까지 둥근 공 R 쪽으로
    for s in (0, .15, .3, .45, .6, .8, 1):
        v = V + (R - V) * s; n = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); h = (n * (v[F].mean(1) - c)).sum(1) / np.maximum(1e-9, np.linalg.norm(n, axis=1))
        if h.min() > .12 * np.abs(R - c).max(0).min(): break
    FOLD.append(s); return v
FOLD = []
faces = lambda m: np.concatenate([order[at[c]:at[c + 1]] for c in bi[m]])
for g in np.unique(root):
    m = np.flatnonzero(root == g); fs = faces(m); tn = int(nt[fs].sum()); a, b = P[fs].min((0, 1)), P[fs].max((0, 1)); c0 = (a + b) / 2; c0[1] = (bc[m][:, 1] * br[m].prod(1)).sum() / br[m].prod(1).sum(); q = (c0, float(np.linalg.norm(b - a) / 2))
    if len(m) >= 3 and tn > 240:   # 여러 덩어리 나무: 네 무리로 묶어 무리마다 스무 면짜리 덩어리
        X = bc[m] * [1, 1.25, 1]; ct = X[[X[:, 1].argmax()]]
        while len(ct) < min(4, len(m)): ct = np.concatenate([ct, X[[((X[:, None] - ct[None]) ** 2).sum(-1).min(1).argmax()]]])
        for _ in range(8): k = ((X[:, None] - ct[None]) ** 2).sum(-1).argmin(1); ct = np.array([X[k == i].mean(0) if (k == i).any() else ct[i] for i in range(len(ct))])
        D = ICO[0][0]
        for i in np.unique(k): fg = faces(m[k == i]); vs = P[fg].reshape(-1, 3); a, b = vs.min(0), vs.max(0); c = (a + b) / 2; V = unfold(c + (vs[(((vs - c) / np.maximum(.05, b - a)) @ D.T).argmax(0)] - c) * 1.06, c + D * (b - a) / 2, ICO[0][1], c); paint(V, D, c, np.maximum(.05, ((V - c) * D).sum(1)), q, fg, 0, a, b)
    else:
        ik = 1 if tn > 240 else 0; D = ICO[ik][0]; o = (c0 - bc[m][:, :])[None] / br[m][None]; d = D[:, None] / br[m][None]; A = (d * d).sum(-1); B = (o * d).sum(-1); s = B * B - A * ((o * o).sum(-1) - 1); t = np.where(s > 0, (-B + np.sqrt(np.maximum(0, s))) / A, 0).max(1); t = np.maximum(t, np.median(t) * .5) * (1.03 if len(m) > 1 else 1.0); paint(c0 + D * t[:, None], D, c0, t, q, fs, ik, a, b)
    kind[fs] = 1; mid[fs] = c0; S[fs] = q[1]; grp[fs] = grp.max() + 1
kind[hard & (kind == 0)] = 3 if DUSK else 0   # 3 = 카메라를 막는 것: 엔진이 절대 안 지움

print('멀리용 덩어리', len(FOLD), '펴 준 것', sum(s > 0 for s in FOLD))
# ── 타일마다 적기 ──
NT = math.ceil(HALF * 2 / TS); tx = lambda c: np.clip(np.floor((c[..., 0] - X0) / TS), 0, NT - 1).astype(int) * NT + np.clip(np.floor((c[..., 2] - Z0) / TS), 0, NT - 1).astype(int); ctr = P.mean(1); own2 = np.where((big & (np.linalg.norm((phi - plo)[part], axis=1) > TS))[:, None], ctr, mid); tile = tx(own2)
SC = lambda s: np.where(s > 9, 127, np.clip(np.round(np.log2(np.maximum(s, .021) / .02) / 8.6 * 126), 1, 126)).astype(int); US = lambda c: .02 * 2 ** (c / 126 * 8.6)   # 크기 → 1~126(로그), 127 = 늘 보임
CUT = [round(float(v), 3) for v in np.geomspace(.06, 3.2, 14)][::-1]   # 이 크기까지 그리면 색인이 몇 개인지를 표로 적음
def verts(p, u, c, lay, s, m, k, o, f):   # → (꼭짓점 표, 색인). s 크기, m 가운데, k 1 = 가까이용 나무 · 2 = 멀리용 나무 · 3 = 카메라를 막는 것
    sc = SC(s); a = np.zeros((len(p), 13), np.int64); a[:, :3] = np.round((p - o) * Q); a[:, 3] = lay + k * 16; a[:, 4:6] = np.round(np.clip(u, 0, 1) * 65535); a[:, 6:10] = c; a[:, 10:13] = np.where(((sc < 127) | (DUSK & (k != 3)))[:, None], np.round((m - o) * 64), 0); a = np.concatenate([a, sc[:, None]], 1); assert np.abs(a[:, :3]).max() < 32767; return a, f
def pack(a, f):   # 겹치는 꼭짓점 합치고, 색인에 처음 나오는 차례로. keep = 접힌 세모를 뺀 표시
    q, inv = np.unique(a, axis=0, return_inverse=True); i3 = inv.ravel()[f.ravel()].reshape(-1, 3); keep = (i3[:, 0] != i3[:, 1]) & (i3[:, 1] != i3[:, 2]) & (i3[:, 0] != i3[:, 2]); i = i3[keep].ravel(); u, first = np.unique(i, return_index=True); od = u[np.argsort(first)]; mp = np.empty(len(q), int); mp[od] = np.arange(len(od)); return q[od], mp[i], keep
def faces(ix, o):
    b = np.arange(len(ix))[:, None] * 4; rp = lambda v: np.repeat(v[ix], 4, 0); f = np.stack([b + [0, 1, 2], b + [0, 2, 3]], 1).reshape(-1, 3); f = f[np.stack([np.ones(len(ix), bool), ~tri[ix]], 1).ravel()]; return verts(P[ix].reshape(-1, 3), uv[ix].reshape(-1, 2), col[ix].reshape(-1, 4), rp(page), rp(S), rp(mid), rp(kind), o, f)
def sort(ix): return ix[np.lexsort((ix, grp[ix], -SC(S[ix])))]   # 큰 것부터, 같은 물건끼리 붙여서
def near(ix, keep):   # 크기 CUT[k] 까지 그리려면 색인 몇 개
    c = np.concatenate([[0], np.cumsum(np.bincount(np.repeat(np.arange(len(ix)), nt[ix]), keep, len(ix)) * 3)]) if len(ix) else np.zeros(1); s = US(SC(S[ix]).astype(float)); return [int(c[np.searchsorted(-s, -v, 'right')]) for v in CUT]
class Pack:   # 파일 하나: 여러 타일의 꼭짓점·색인을 값마다 모아 앞 값과의 차이로
    def __init__(s): s.v = []; s.i = []
    def add(s, a, i): s.v.append(a); s.i.append(i)
    def data(s):
        out = []
        for a in s.v: cut = np.concatenate([[0], (np.diff(a[:, 10:14], axis=0) != 0).any(1) | (DUSK & (np.diff(a[:, 3] >> 4) != 0))]); a[:, 3] += (np.cumsum(cut) & 1) * 64; a[:, 6] -= a[:, 7]; a[:, 8] -= a[:, 7]   # 물건이 바뀔 때마다 층 번호의 64 자리가 뒤집힘 → 가운데는 엔진이 다시 셈
        for k in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13):   # x y z 층 u v (16비트) · 빛깔 r-g, g, b-g, 달빛 · 크기 (8비트)
            d = np.concatenate([np.diff(a[:, k], prepend=0) for a in s.v]); d = ((d + 32768) & 65535) - 32768; z = np.where(d < 0, -2 * d - 1, 2 * d).astype(np.uint16) if k < 6 else None
            if z is not None: out += [(z & 255).astype(np.uint8).tobytes(), (z >> 8).astype(np.uint8).tobytes()]
            else: out.append((d & 255).astype(np.uint8).tobytes())
        hw = []
        for i in s.i: top = np.concatenate([[0], np.maximum.accumulate(i)[:-1] + 1]); hw.append(top - i)
        h = np.concatenate(hw).astype(np.uint32); return b''.join(out + [((h >> b) & 255).astype(np.uint8).tobytes() for b in (0, 8, 16)])
nB = math.ceil(NT / BB); nD = math.ceil(NT / BD); base = {}; det = {}; tiles = []; grounds = []; fc = np.array([f[5] for f in far]).reshape(-1, 3); ft = tx(fc) if len(far) else np.zeros(0, int); stat = np.zeros(4, int)
for t in range(NT * NT):
    ix = np.flatnonzero(tile == t); fx = np.flatnonzero(ft == t); i, j = divmod(t, NT); o = np.array([round((X0 + (i + .5) * TS) * Q) / Q, 0, round((Z0 + (j + .5) * TS) * Q) / Q])
    if not len(ix) and not len(fx): continue
    B = sort(ix[(kind[ix] % 3 == 0) & (S[ix] >= SB)]); Hh = sort(ix[kind[ix] == 1]); Dd = sort(ix[(kind[ix] % 3 == 0) & (S[ix] < SB)]); a, f = [], []; nv = 0
    for V, c, u, F, lay, c0, s in [far[k] for k in fx]: q = verts(V, u, c, np.full(len(V), lay), np.full(len(V), s), np.repeat(c0[None], len(V), 0), 2, o, F); a.append(q[0]); f.append(q[1] + nv); nv += len(V)
    nF = sum(len(q) for q in f); q = faces(B, o); a.append(q[0]); f.append(q[1] + nv); av, fi, kp = pack(np.concatenate(a), np.concatenate(f)); kb = i // BB * nB + j // BB; base.setdefault(kb, Pack()).add(av, fi); nP = int(kp[:nF].sum()) * 3; tB = near(B, kp[nF:])
    kd = i // BD * nD + j // BD; both = np.concatenate([Hh, Dd]); dv, di, dk = pack(*faces(both, o)) if len(both) else (np.zeros((0, 14), int), np.zeros(0, int), np.zeros(0, bool)); hn = int(nt[Hh].sum()); nH = int(dk[:hn].sum()) * 3; tD = near(Dd, dk[hn:])
    if len(di): det.setdefault(kd, Pack()).add(dv, di)
    allp = np.concatenate([P[ix].reshape(-1, 3), *[far[k][0] for k in fx]]); bl, bh = allp.min(0), allp.max(0); tiles.append([i, j, *[round(float(v), 2) for v in (*bl, *bh)], int(kb), int(kd) if len(di) else -1, len(av), nP, len(fi) - nP, len(dv), nH, len(di) - nH, tB, tD]); stat += [nP // 3, (len(fi) - nP) // 3, nH // 3, (len(di) - nH) // 3]
# 땅: 52 단위(뼈대 파일 하나)마다 한 덩어리(무늬는 겹겹 그림의 층 번호로). 뼈대 파일 뒤에 이어 붙임
gk = []; gv, gf = [], []; nv = 0; GQ = 256; GS = 52; NG = math.ceil(HALF * 2 / GS)
for n, w, a in PK['tiles']:
    if f'G_{n}_v' not in Z.files: continue
    v, c, f = [Z[f'G_{n}_{k}'] for k in 'vci']; f = f[(np.abs(v[f] - [CX, 0, CZ]).max((1, 2)) < HALF + 1.9)]; v = np.clip(v, [CX - HALF - 1.9, -9, CZ - HALF - 1.9], [CX + HALF + 1.9, 9, CZ + HALF + 1.9]); gv.append(np.concatenate([v, enc(c), np.full((len(v), 1), len(gk))], 1)); gf.append(f + nv); nv += len(v); gk.append([n, w])
gv, gf = np.concatenate(gv), np.concatenate(gf); gt = gv[gf][:, :, :3].mean(1); gi = np.clip((gt[:, 0] - X0) // GS, 0, NG - 1).astype(int) * NG + np.clip((gt[:, 2] - Z0) // GS, 0, NG - 1).astype(int)
for t in np.unique(gi):
    i, j = divmod(int(t), NG); o = np.array([X0 + (i + .5) * GS, 0, Z0 + (j + .5) * GS]); f = gf[gi == t]; w, r = np.unique(f, return_inverse=True); v = gv[w]; a = np.zeros((len(v), 14), np.int64); a[:, :3] = np.round((v[:, :3] - o) * GQ); a[:, 3] = v[:, 6]; a[:, 6:9] = v[:, 3:6]; a[:, 9] = 255; a[:, 13] = 127; assert np.abs(a[:, :3]).max() < 32767; av, fi, _ = pack(a, r.reshape(-1, 3)); kb = min(i * GS // TS // BB, nB - 1) * nB + min(j * GS // TS // BB, nB - 1); base.setdefault(kb, Pack()).add(av, fi); grounds.append([i, j, *[round(float(q), 2) for q in (*v[:, :3].min(0), *v[:, :3].max(0))], int(kb), len(av), len(fi)])
os.makedirs(OUT, exist_ok=True); [os.remove(p) for p in glob.glob(OUT + '/*.bin')]; size_ = {'b': {}, 'd': {}}
for k, D in (('b', base), ('d', det)):
    for i, p in D.items(): b = p.data(); open(f'{OUT}/{k}{i}.bin', 'wb').write(b); size_[k][i] = len(zlib.compress(b, 9))
print('타일', len(tiles), '땅', len(grounds), '세모: 멀리용 나무', stat[0], '뼈대', stat[1], '가까이 나무', stat[2], '자잘한 것', stat[3], '· 땅', len(gf), '· 줄인 크기 KB: 뼈대', sum(size_['b'].values()) // 1024, '자잘한 것', sum(size_['d'].values()) // 1024, round(time.time() - T0), '초')
g = np.load(W + '/ground.npy'); S_ = g.shape[0]
def blur(a, s):
    n = max(1, math.ceil(s * 3)); k = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * s * s)); k /= k.sum(); a = np.pad(a, ((n, n), (n, n), (0, 0)), 'edge'); a = sum(w * a[i:len(a) - 2 * n + i] for i, w in enumerate(k)); return sum(w * a[:, i:a.shape[1] - 2 * n + i] for i, w in enumerate(k))
k = ImageDraw.Draw(m := Image.new('L', (S_, S_), 255)); q = lambda c: [((x - X0) / (X1 - X0) * S_, (Z1 - z) / (Z1 - Z0) * S_) for x, z in c]
for b in DD['B']: k.polygon(q(b['P']), fill=0)
m = (np.asarray(m, float) / 255)[..., None]; s = S_ / (X1 - X0) * 111 / 1024 * .7; a, b, c, d = blur(g * m, s), blur(m, s), blur(g * m, s * 5), blur(m, s * 5); g = np.where(m > .5, a / np.maximum(b, 1e-6), np.where(d > 1e-3, c / np.maximum(d, 1e-3), g))   # 건물 안쪽 빛이 벽 밑으로 새지 않게
im = Image.fromarray(enc(tone(g))[::-1]); im.save(OUT + '/lm.webp', quality=84, method=6); im.resize((S_ // 2, S_ // 2), Image.LANCZOS).save(OUT + '/lm-s.webp', quality=80, method=6)

# ── 하늘 그림: 한 번 구우면 W/sky.png 에 두고 다시 씀(고치면 지우기) ──
def sky(path):   # 하늘 그림: 말랑한 구름 여덟 덩이 + 멀리 불 켜진 아파트와 산 띠 → sky.png (2048×768, 위 512 = 구름 512×256 여덟 칸, 아래 256 = 반 바퀴 띠)
    import bpy, random
    V = lambda c: (*[(lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(c[i:i + 2], 16) / 255) for i in (1, 3, 5)], 1)
    def scene(w, h, sx, spp):
        bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'Standard'; s.render.image_settings.color_mode = 'RGBA'; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = sx; c.clip_end = 400; o = bpy.data.objects.new('c', c); o.location = (0, -100, 0); o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True; return s, w_.node_tree.nodes['Background']
    def lamp(col, e, rot, ang=.4): l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.color = V(col)[:3]; l.angle = ang; o = bpy.data.objects.new('l', l); o.rotation_euler = [math.radians(v) for v in rot]; bpy.context.scene.collection.objects.link(o)
    def mat(col, em=None):
        m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value = V(col); n.inputs['Roughness'].default_value = .8
        if em: n.inputs['Emission Color'].default_value = V(em[0]); n.inputs['Emission Strength'].default_value = em[1]
        return m
    # 구름: 공 여러 개를 말랑하게 녹여 붙임
    s, bg = scene(2048, 512, 32, 40); bg.inputs[0].default_value = V('#6a5cc0'); bg.inputs[1].default_value = .55; lamp('#fff0dc', 3.0, (52, 0, -38)); lamp('#e08ac0', .9, (150, 0, 25)); R = random.Random(4); m = mat('#8478d2')
    for i in range(8):
        cx, cz = -12 + i % 4 * 8, 2 - i // 4 * 4; mb = bpy.data.metaballs.new('mb'); mb.resolution = mb.render_resolution = .10; mb.threshold = .35; o = bpy.data.objects.new(f'k{chr(97 + i)}', mb); s.collection.objects.link(o); o.location = (cx, 0, cz); n = R.randint(5, 8); L = R.uniform(2.1, 3.0)
        for k in range(n): u = (k + .5) / n * 2 - 1; r = (1.05 - abs(u) ** 1.7 * .55) * R.uniform(.75, 1.12); e = mb.elements.new(); e.co = (u * L * .82, R.uniform(-.2, .2), -.55 + r * .55 + R.uniform(-.06, .08)); e.radius = r * 1.25
        for k in range(3): e = mb.elements.new(); e.co = ((k - 1) * L * .42, 0, -.62); e.radius = .95
        mb.materials.append(m)
    s.render.filepath = path + '.a.png'; bpy.ops.render.render(write_still=True)
    # 멀리: 산 → 아파트 두 겹. 180도 = 폭 180, 높이 22.5도
    s, bg = scene(2048, 256, 180, 32); bg.inputs[0].default_value = V('#7a66bc'); bg.inputs[1].default_value = .8; lamp('#ffe9d2', 1.6, (56, 0, -34)); lamp('#d987b8', .5, (120, 0, 40)); R = random.Random(11); base_ = -11.25
    def box(x, y, w, d, h, m):
        v = [(a * w / 2, b * d / 2, c * h) for c in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; me = bpy.data.meshes.new('b'); me.from_pydata(v, [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]); me.materials.append(m)
        for dx in (-180, 0, 180):
            if abs(x + dx) < 100: o = bpy.data.objects.new('b', me); o.location = (x + dx, y, base_); o.rotation_euler = (0, 0, box.r); s.collection.objects.link(o)
    hill = mat('#6d5cb0')
    for x, w, h in [(-92 + i * 11 + R.uniform(-4, 4), R.uniform(20, 40), R.uniform(3.2, 7.4)) for i in range(16)]:
        for dx in (-180, 0, 180): bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=(x + dx, 90, base_)); o = bpy.context.object; o.scale = (w / 2, 8, h); o.data.materials.append(hill); bpy.ops.object.shade_smooth()
    glow = [mat('#ffcf86', ('#ffbe6a', 1.35)), mat('#fff0cc', ('#ffe6b4', 1.2)), mat('#ffb0a0', ('#ff9c8c', 1.0))]; dark = mat('#4b428c')
    for y, cols, hs, ws, gap, lit in ((40, ('#7f6cc0', '#8a74c4', '#7664ba'), (5.5, 12.5), (3.2, 6.5), (0, 3.5), .30), (0, ('#5c4fa2', '#675aae', '#544894'), (2.6, 8.0), (3.6, 8.5), (0, 5), .42)):
        x = -90
        while x < 90:
            n = R.choice([1, 2, 3, 4]) if y else R.choice([1, 1, 2]); h = R.uniform(*hs) * (.75 if R.random() < .35 else 1); w = R.uniform(*ws) * (.62 if n > 2 else 1); m = mat(R.choice(cols))
            for _ in range(n):
                if x + w > 90: break
                hh = h * R.uniform(.92, 1.06); box.r = R.uniform(-.25, .25); box(x + w / 2, y, w * .92, 3, hh, m); box.r = 0; box(x + w * .35, y, w * .26, 2, hh + .55, m)
                nx = max(2, int(w / .62)); nz = max(2, int(hh / .62))
                for i in range(nx):
                    for j in range(1, nz):
                        if R.random() < lit * (.4 if (i // 2 + j) % 5 == 0 else 1): c = (x + w * .08 + (i + .5) * w * .84 / nx, y - 2.2, base_ + (j + .35) * hh / nz); me = bpy.data.meshes.new('q'); a, b = w * .84 / nx * .30, hh / nz * .27; me.from_pydata([(-a, 0, -b), (a, 0, -b), (a, 0, b), (-a, 0, b)], [], [(0, 1, 2, 3)]); me.materials.append(R.choice([glow[0]] * 6 + [glow[1]] * 3 + [glow[2]])); o = bpy.data.objects.new('q', me); o.location = c; s.collection.objects.link(o)
                x += w
            x += R.uniform(*gap)
    s.render.filepath = path + '.b.png'; bpy.ops.render.render(write_still=True); a, b = Image.open(path + '.a.png').convert('RGBA'), Image.open(path + '.b.png').convert('RGBA'); im = Image.new('RGBA', (2048, 768)); im.paste(a, (0, 0)); im.paste(b, (0, 512)); im.save(path); [os.remove(path + q) for q in ('.a.png', '.b.png')]
if not os.path.exists(W + '/sky.png'): sky(W + '/sky.png')
Image.open(W + '/sky.png').save(OUT + '/sky.webp', quality=86, alpha_quality=90, method=6)

# ── 빛 번짐: 간판·가게·등에서 나오는 빛을 판 하나로. [x, y, z, 가로, 세로, r, g, b, 세기, 보는 쪽(255 = 사방)] ──
b64 = lambda a: base64.b64encode(a.tobytes()).decode(); glow = []; cl = {}
for p, sz, d, c, e in J['light']:
    if e < .6 or sz[0] * sz[1] < .02: continue
    d = d or [0, 0, 0]; k = (round(p[0] / 1.5), round(p[1] / 1.2), round(p[2] / 1.5), round(d[0] * 2), round(d[-1] * 2)); cl.setdefault(k, []).append((p, sz, d, c, e))
for l in cl.values():
    w = np.array([q[1][0] * q[1][1] * q[4] for q in l]); p = np.array([q[0] for q in l]); d = np.array([l[0][2][0], 0, l[0][2][-1]]); c = np.average([q[3] for q in l], 0, w); u = np.array([d[2], 0, -d[0]]); sx = np.ptp(p @ u) + max(q[1][0] for q in l); sy = np.ptp(p[:, 1]) + max(q[1][1] for q in l); glow.append([*(np.average(p, 0, w) + d * .12), sx, sy, *(c / max(1e-6, c.max())), min(1, (w.sum() ** .5) * .55), round((math.atan2(d[0], d[2]) / (2 * math.pi) % 1) * 254) if abs(d).max() > .1 else 255])
em = (E >= .8) & (ext.max(1)[comp] < 1.3); av = np.array([PK.get('avg', {}).get(n, [.8, .8, .8]) if n not in FLATS else [1, 1, 1] for n in names]); have = np.array([v[:3] for v in glow]).reshape(-1, 3)
for k in np.unique(comp[em]):   # 전구·신호등·전조등처럼 작은 빛
    f = order[at[k]:at[k + 1]]; f = f[E[f] >= .8]; p = P[f].reshape(-1, 3); lo_, hi_ = p.min(0), p.max(0); c0 = (lo_ + hi_) / 2; d = float(np.linalg.norm(hi_ - lo_)); c = (T[f] * av[C[f]]).mean(0)
    if d < .04 or c.max() < .05 or (len(have) and np.abs(have - c0).max(1).min() < .3): continue
    glow.append([*c0, d, d, *(c / c.max()), min(1, .35 + .15 * float(E[f].max())), 255])
glow.sort(key=lambda v: -v[8] * (v[3] * v[4]) ** .5); glow = np.array(glow[:6500]).reshape(-1, 10); gb = np.zeros((len(glow), 6), '<i2'); gb[:, :3] = np.round(glow[:, :3] * 64); gb[:, 3:5] = np.clip(np.round(glow[:, 3:5] * 64), 1, 2000); q = np.round(np.clip(glow[:, 5:8] ** (1 / 2.2), 0, 1) * np.array([31, 63, 31])).astype(int); gb[:, 5] = (q[:, 0] << 11 | q[:, 1] << 5 | q[:, 2]).astype(np.uint16).view(np.int16); gw = np.stack([np.round(glow[:, 8] * 255), glow[:, 9]], 1).astype(np.uint8)

# ── 어디서 무엇이 보이나: 걷는 높이의 눈에서 사방으로 줄을 쏘아, 건물에 막히기 전에 지나는 타일만 적음 → 벽 뒤 타일은 아예 안 그림 ──
PS = TS / 4; PN = math.ceil(HALF * 2 / PS); top = np.zeros(NT * NT); [top.__setitem__(t[0] * NT + t[1], t[6]) for t in tiles]
def eyes(part, parts):
    import bpy; from mathutils.bvhtree import BVHTree; ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); w = np.flatnonzero(big & (ar > .12)); w3, w4 = w[tri[w]], w[~tri[w]]; V = np.concatenate([P[w3][:, :3].reshape(-1, 3), P[w4].reshape(-1, 3)]); n3 = len(w3) * 3; F = np.arange(n3).reshape(-1, 3).tolist() + (n3 + np.arange(len(w4) * 4)).reshape(-1, 4).tolist(); bv = BVHTree.FromPolygons(V.tolist(), F); tall = np.unpackbits(np.frombuffer(base64.b64decode(G['tall']), np.uint8), bitorder='little')[:G['w'] * G['h']].reshape(G['h'], G['w'])
    az = np.arange(96) / 96 * 2 * math.pi; el = np.radians([-5, -1, 2, 5.5, 10, 16, 25, 40]); D = np.array([(math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a)) for a in az for e in el]); DL = [tuple(d) for d in D]; st = np.arange(1, 60) * 1.75; out = np.zeros((PN * PN, NT * NT), bool); sk = np.zeros(PN * PN, bool); cast = bv.ray_cast; far_ = 104.
    for c in range(part, PN * PN, parts):
        i, j = divmod(c, PN); ok = 0
        for a, b in ((.5, .5), (.12, .2), (.88, .24), (.2, .86), (.82, .8)):
            x, z = X0 + (i + a) * PS, Z0 + (j + b) * PS; u, v = int((x - G['x']) // G['s']), int((z - G['z']) // G['s'])
            if 0 <= u < G['w'] and 0 <= v < G['h'] and tall[v, u]: continue
            ok = 1; e = (x, 2.7, z); h = np.array([cast(e, d, far_)[3] or far_ for d in DL]); q = st[None] <= h[:, None] + 1.5; xx, yy, zz = [np.array(e)[k] + D[:, k:k + 1] * st[None] for k in range(3)]; ti = np.floor((xx - X0) / TS).astype(int); tj = np.floor((zz - Z0) / TS).astype(int); q &= (ti >= 0) & (tj >= 0) & (ti < NT) & (tj < NT) & (yy > -.6); t = (ti * NT + tj)[q]; out[c, t[yy[q] < top[t] + .4]] = 1
        if not ok: sk[c] = 1
    return out, sk
if os.environ.get('PVS', '1') == '1':
    import multiprocessing as mp; nc = int(os.environ.get('TH', os.cpu_count()))
    with mp.get_context('fork').Pool(nc) as pl: rs = pl.starmap(eyes, [(k, nc) for k in range(nc)])
    see = np.any([r[0] for r in rs], 0); sk = np.any([r[1] for r in rs], 0); see[sk] = 1; cen = np.stack(np.meshgrid(np.arange(PN), np.arange(PN), indexing='ij'), -1).reshape(-1, 2) / 4; tt = np.stack(np.divmod(np.arange(NT * NT), NT), -1); see |= (np.abs(cen[:, None] + .125 - tt[None] - .5) < 1.25).all(-1); pvs = {'s': PS, 'n': PN, 'b': b64(np.packbits(see, axis=1, bitorder='little'))}; print('보이는 타일 평균', round(float(see[~sk].sum(1).mean()), 1), '/', len(tiles), round(time.time() - T0), '초')
else: pvs = None

mx = lambda x: round(x / .15 + 1090, 1); mz = lambda z: round(z / .15 + 930, 1); PB = [G['x'], G['z'], G['x'] + G['w'] * G['s'], G['z'] + G['h'] * G['s']]; MAP = {'a': [round(mx(PB[0])), round(mz(PB[1])), round(mx(PB[2])), round(mz(PB[3]))], 'r': [[{'tertiary': 24, 'secondary': 24, 'residential': 13}.get(r['c'], 10), [[mx(x), mz(z)] for x, z in r['p']]] for r in DD['roads']], 'b': [[[mx(x), mz(z)] for x, z in b['P'] + b['P'][:1]] for b in DD['B']], 'h': [round(b['h'], 1) for b in DD['B']], 'g': [[[mx(x), mz(z)] for x, z in q] for q in DD['green']]}
rev = '%08x' % (zlib.crc32(b''.join(open(p, 'rb').read() for p in sorted(glob.glob(OUT + '/*')) if not p.endswith('.json'))) & 0xffffffff)
M = {'v': 3, **({'look': 'dusk', 'leaf': [[round(float(v), 6) for v in PK['rec'][k][1:3]] for k in ('x_leaf', 'x_pine')]} if DUSK else {}), 'rev': rev, 'U': .15, 'O': [1090, 930], 'c': [CX, CZ], 'a0': [X0, Z0], 'q': Q, 'gq': GQ, 'ts': TS, 'gs': GS, 'nt': NT, 'cut': CUT, 'sr': SR, 'gain': GAIN, 'pages': PK['pages'], 'gk': gk, 'lm': [round(v, 3) for v in J['area']], 'tiles': tiles, 'ground': grounds, 'pvs': pvs, 'glow': [b64(gb), b64(gw)], 'glass': [[[round(v, 2) for q in f for v in q], [round(v, 3) for v in c]] for f, c in J['glass']], 'grid': G, 'lamps': [[round(x, 2), round(z, 2), round(y - .02, 2)] for x, y, z in J['lamps']], 'paths': [], 'tour': [], 'map': MAP}
import sway; M['sway'] = sway.find(Z, J)   # 부딪히면 흔들리는 고깔·입간판
json.dump(M, open(OUT + '/town.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('빛 번짐', len(glow), 'KB', {os.path.basename(f): os.path.getsize(f) // 1024 for f in sorted(glob.glob(OUT + '/*')) if not f.endswith('.bin')}, '표', len(zlib.compress(open(OUT + '/town.json', 'rb').read(), 9)) // 1024, '· 모두', sum(os.path.getsize(f) for f in glob.glob(OUT + '/*') if not f.endswith('.bin')) // 1024 + sum(sum(v.values()) for v in size_.values()) // 1024, round(time.time() - T0), '초')
