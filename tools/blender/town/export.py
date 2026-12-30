"""합치기: geom.npz + light.npz + ground.npy + pack.json → town.bin·town.json·lm.webp. python export.py <일거리 폴더> <나갈 폴더>
꼭짓점 색 = 물건 색 × 구운 빛 / GAIN (스스로 빛나는 것은 밝기 그대로). 엔진이 GAIN 을 다시 곱함"""
import sys, json, math, os; import numpy as np; from PIL import Image, ImageDraw
W, OUT = sys.argv[1:3]; EX = float(os.environ.get('EX', 1.75)); GAIN = 2.0; CH = 26; Z = np.load(W + '/geom.npz'); PK = json.load(open(W + '/pack.json')); L = np.load(W + '/light.npz')['L']; J = json.load(open(W + '/lights.json')); G = json.load(open(W + '/grid.json')); X0, Z0, X1, Z1 = J['area']; CX, CZ = (X0 + X1) / 2, (Z0 + Z1) / 2; HALF = max(X1 - X0, Z1 - Z0) / 2; REACH = max(HALF + 2, float(np.abs(Z['P'] - [CX, 0, CZ]).max())); Q = min(500, int(32700 / REACH))   # Q = 자리 눈금: 땅이 넓으면 조금 성기게
enc = lambda v: (np.clip(v / GAIN, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8); names = list(Z['names']); P, U, C, T, E, tri = Z['P'], Z['U'], Z['C'], Z['T'], Z['E'], Z['tri']; RC = [PK['rec'].get(n, PK['rec']['flat']) for n in names]; rec = np.array([q[1:] for q in RC]); pg = np.array([q[0] for q in RC]); 
KN, TOP = .75, float(os.environ.get('TOP', 1.35))
def tone(v):   # 색 맞춤: 어두운 곳은 푸른 보라, 밝은 곳은 따뜻한 살구빛으로 기울이고 아주 밝은 데만 눌러 줌
    v = v * EX; y = (v @ np.array([.3, .5, .2]))[..., None]; t = np.clip((y - .18) / .75, 0, 1); t = t * t * (3 - 2 * t); v = v * (np.array([.84, .74, 1.22]) * (1 - t) + np.array([1.10, 1.0, .90]) * t); v = v / (1 + .26 * np.maximum(0, v - .75)); m = v.max(-1, keepdims=True); return v * np.where(m > KN, (KN + (TOP - KN) * (1 - np.exp(-(m - KN) / .9))) / np.maximum(m, 1e-6), 1)   # 좁은 골목에 등이 몰려도 하얗게 날아가지 않게, 색은 그대로 두고 밝기만 TOP 까지
L = L.copy(); rf = np.flatnonzero(np.isin(np.array(names)[C], ['t_slab', 't_urea'])); q = L[rf].mean(-1); m = q.max(1, keepdims=True); k = q < m * .3; L[rf] = np.where(k[..., None], (L[rf] * ~k[..., None]).sum(1, keepdims=True) / np.maximum(1, (~k).sum(1))[:, None, None] * .6, L[rf])   # 옥상: 모서리가 옥탑 속에 묻혀 까맣게 번지는 것을 막음
lit = E[:, None, None]; own = np.where(lit > .5, lit, 0); light = np.where(lit > .5, own, tone(L * 1.3) + np.where(lit > 0, lit, 0) * .9); col = enc(np.repeat(T[:, None, :], 4, 1) * light); flat = np.array([n == 'flat' for n in names])[C]; r = rec[C]; uv = np.stack([r[:, None, 0] + U[..., 0] * (r[:, None, 2] - r[:, None, 0]), r[:, None, 1] + U[..., 1] * (r[:, None, 3] - r[:, None, 1])], -1); uv[flat] = r[flat][:, None, :2]; page = pg[C]
ctr = P.mean(1); NC = math.ceil(HALF * 2 / CH); chx = np.floor((ctr[:, 0] - X0) / CH).clip(0, NC - 1).astype(int); chz = np.floor((ctr[:, 2] - Z0) / CH).clip(0, NC - 1).astype(int); pos, uvs, cols, idx, chunks = [], [], [], [], []; vb = ib = 0
def put(code, p, u, c, f):   # 꼭짓점 합치기 → 한 덩어리
    global vb, ib
    w = np.unique(f); r = np.zeros(len(p), int); r[w] = np.arange(len(w)); p, u, c, f = p[w], u[w], c[w], r[f]; a = np.zeros((len(p), 10), np.int32); a[:, :3] = np.round((p - [CX, 0, CZ]) * Q); a[:, 3:5] = np.round(np.clip(u, 0, 1) * 65535); a[:, 5:8] = c; q, inv = np.unique(a, axis=0, return_inverse=True); inv = inv.ravel()
    if len(q) > 65000: h = len(f) // 2; put(code, p, u, c, f[:h]); put(code, p, u, c, f[h:]); return   # 너무 크면 반으로
    assert np.abs(q[:, :3]).max() < 32767; f = inv[f].reshape(-1, 3); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; pos.append(np.concatenate([q[:, :3], np.zeros((len(q), 1), int)], 1).astype(np.int16)); uvs.append(q[:, 3:5].astype(np.uint16)); cols.append(np.concatenate([q[:, 5:8], np.full((len(q), 1), 255)], 1).astype(np.uint8)); idx.append(f.astype(np.uint16)); chunks.append([code, vb, len(q), ib, f.size]); vb += len(q); ib += f.size
for i in range(NC):
    for j in range(NC):
        for k in range(PK['pages']):
            s = np.flatnonzero((chx == i) & (chz == j) & (page == k))
            if not len(s): continue
            b = np.arange(len(s))[:, None] * 4; f = np.concatenate([b + [0, 1, 2], (b + [0, 2, 3])[~tri[s]]]); put(k, P[s].reshape(-1, 3), uv[s].reshape(-1, 2), col[s].reshape(-1, 3), f)
gk = []
for n, w, a in PK['tiles']:
    if f'G_{n}_v' not in Z.files: continue
    v, c, f = [Z[f'G_{n}_{k}'] for k in 'vci']; f = f[(np.abs(v[f] - [CX, 0, CZ]).max((1, 2)) < HALF + 1.9)]; v = np.clip(v, [CX - HALF - 1.9, -9, CZ - HALF - 1.9], [CX + HALF + 1.9, 9, CZ + HALF + 1.9]); t = v[f].mean(1); GC = 52; ci = np.floor((t[:, 0] - X0) / GC).astype(int) * 99 + np.floor((t[:, 2] - Z0) / GC).astype(int); [put(10 + len(gk), v, np.zeros((len(v), 2)), enc(c), f[ci == q]) for q in np.unique(ci)]; gk.append([n, w])
if J['glass']: q = np.array([g[0] for g in J['glass']]); c = np.array([g[1] for g in J['glass']]); n = len(q); b = np.arange(n)[:, None] * 4; put(-1, q.reshape(-1, 3), np.zeros((n * 4, 2)), enc(np.repeat(c, 4, 0) * .8), np.concatenate([b + [0, 1, 2], b + [0, 2, 3]]))
pos, uvs, cols, idx = map(np.concatenate, (pos, uvs, cols, idx)); open(OUT + '/town.bin', 'wb').write(pos.tobytes() + uvs.tobytes() + cols.tobytes() + idx.tobytes())
g = np.load(W + '/ground.npy'); S = g.shape[0]
def blur(a, s):
    n = max(1, math.ceil(s * 3)); k = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * s * s)); k /= k.sum(); a = np.pad(a, ((n, n), (n, n), (0, 0)), 'edge'); a = sum(w * a[i:len(a) - 2 * n + i] for i, w in enumerate(k)); return sum(w * a[:, i:a.shape[1] - 2 * n + i] for i, w in enumerate(k))
k = ImageDraw.Draw(m := Image.new('L', (S, S), 255)); q = lambda c: [((x - X0) / (X1 - X0) * S, (Z1 - z) / (Z1 - Z0) * S) for x, z in c]
for b in json.load(open(W + '/data.json'))['B']: k.polygon(q(b['P']), fill=0)
m = (np.asarray(m, float) / 255)[..., None]; s = S / (X1 - X0) * 111 / 1024 * .7; a, b, c, d = blur(g * m, s), blur(m, s), blur(g * m, s * 5), blur(m, s * 5); g = np.where(m > .5, a / np.maximum(b, 1e-6), np.where(d > 1e-3, c / np.maximum(d, 1e-3), g))   # 건물 안쪽 빛이 벽 밑으로 새지 않게
im = Image.fromarray(enc(tone(g))[::-1]); im.save(OUT + '/lm.webp', quality=88, method=6); im.resize((S // 2, S // 2), Image.LANCZOS).save(OUT + '/lm-s.webp', quality=86, method=6)
mx = lambda x: round(x / .15 + 1090, 1); mz = lambda z: round(z / .15 + 930, 1); PB = [G['x'], G['z'], G['x'] + G['w'] * G['s'], G['z'] + G['h'] * G['s']]; DD = json.load(open(W + '/data.json')); MAP = {'a': [round(mx(PB[0])), round(mz(PB[1])), round(mx(PB[2])), round(mz(PB[3]))], 'r': [[{'tertiary': 24, 'secondary': 24, 'residential': 13}.get(r['c'], 10), [[mx(x), mz(z)] for x, z in r['p']]] for r in DD['roads']], 'b': [[[mx(x), mz(z)] for x, z in b['P'] + b['P'][:1]] for b in DD['B']], 'h': [round(b['h'], 1) for b in DD['B']], 'g': [[[mx(x), mz(z)] for x, z in q] for q in DD['green']]}
M = {'v': 2, 'U': .15, 'O': [1090, 930], 'c': [CX, CZ], 'q': Q, 'nv': int(vb), 'ni': int(ib), 'gain': GAIN, 'pages': PK['pages'], 'gk': gk, 'lm': [round(v, 3) for v in J['area']], 'chunks': [[int(v) for v in c] for c in chunks], 'grid': G, 'lamps': [[round(x, 2), round(z, 2), round(y - .02, 2)] for x, y, z in J['lamps']], 'paths': [], 'tour': [], 'map': MAP}
json.dump(M, open(OUT + '/town.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('꼭짓점', vb, '세모', ib // 3, '덩어리', len(chunks), 'KB', {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))}, '모두', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024)
