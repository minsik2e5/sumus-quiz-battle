"""조각 모으기: cells/*.png → p0·p1(2048²) + 땅 무늬 g_*.webp. python pack.py <일거리 폴더> <나갈 폴더> → pack.json(조각 자리 0~1, 아래가 0)"""
import sys, json, glob, os; import numpy as np; from PIL import Image
W, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); PG, PAD = 2048, 4; C = {}
for p in sorted(glob.glob(W + '/cells/*.json')): j = json.load(open(p)); C[j['n']] = j
def pic(n):
    j = C[n]; a = np.asarray(Image.open(f'{W}/cells/{n}.png').convert('RGB'), float) / 255; k = a.shape[1] / j['w']
    if n[0] in 'abghps' and n[1] == '_' or n in ('arch', 'm_door0'):   # 빛나는 유리 둘레의 틀은 저녁 어둠으로
        m = np.zeros(a.shape[:2]); H = a.shape[0]
        for x, y, w, h in j['glow']: m[max(0, int(H - (y + h) * k)):int(H - y * k), int(x * k):int((x + w) * k)] = 1
        if j['glow']: d = np.array([.50, .45, .62]); a = a * np.where(m[..., None] > 0, 1, d)
    if n[:3] in ('t_l', 't_p', 't_f'): a = a * np.array([1, 1, 1])
    return np.clip(a, 0, 1)
def pack(names, sc):
    L = []; 
    for n in names: k = sc * (1 if not n.startswith('h_') else .96); w, h = C[n]['px'] = [max(8, round(v * k)) for v in Image.open(f'{W}/cells/{n}.png').size]; L.append((h, w, n))
    L.sort(reverse=True); x, y, sh = 32, 0, 32; R = {}
    for h, w, n in L:
        if x + w + PAD * 2 > PG: x = 0; y += sh; sh = 0
        if y + h + PAD * 2 > PG: return None
        R[n] = (x + PAD, y + PAD, w, h); x += w + PAD * 2; sh = max(sh, h + PAD * 2)
    return R
A = [n for n in C if n[0] in 'abghpsw' and n[1] == '_' and n not in ('g_asph', 'g_pave', 'g_brick', 'g_tact', 'g_grass', 'g_conc', 'g_fall')] + ['arch'] + [n for n in C if n[:2] == 't_' and n not in ('t_mural', 't_wood')]; B = [n for n in C if n[:2] in ('n_', 'm_')]; REC = {}
for i, names in enumerate((A, B)):
    sc = 1.0
    while not (R := pack(names, sc)): sc *= .97
    im = np.zeros((PG, PG, 3)); im[:24, :24] = 1
    for n, (x, y, w, h) in R.items():
        a = np.asarray(Image.fromarray((pic(n) * 255 + .5).astype(np.uint8)).resize((w, h), Image.LANCZOS), float) / 255; wrap = n[:2] in ('w_', 't_'); im[y - PAD:y + h + PAD, x - PAD:x + w + PAD] = np.pad(a, ((PAD, PAD), (PAD, PAD), (0, 0)), 'wrap' if wrap else 'edge'); REC[n] = [i, x / PG, 1 - (y + h) / PG, (x + w) / PG, 1 - y / PG]
    q = Image.fromarray((im * 255 + .5).astype(np.uint8)); q.save(f'{OUT}/p{i}.webp', quality=88, method=6); q.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/p{i}-s.webp', quality=86, method=6); print('그림', i, len(names), '줄임', round(sc, 3), os.path.getsize(f'{OUT}/p{i}.webp') // 1024, 'KB')
REC['flat'] = [0, 10 / PG, 1 - 12 / PG, 12 / PG, 1 - 10 / PG]; T = []
def noise(n, oct, seed):   # 이어지는 잡음
    r = np.random.default_rng(seed); o = np.zeros((n, n))
    for f, a in oct: q = r.random((f, f)); q = np.pad(q, 1, 'wrap'); m = np.asarray(Image.fromarray((q * 255).astype(np.uint8)).resize(((f + 2) * n // f,) * 2, Image.BICUBIC), float) / 255; k = n // f; o += a * (m[k:k + n, k:k + n] - .5)
    return o
n = 512; v = .50 + noise(n, [(256, .15), (128, .11), (64, .05), (8, .07), (4, .06)], 3); r = np.random.default_rng(1); sp = r.random((n, n)); v = v + (sp > .988) * .10 - (sp < .012) * .10; a = np.clip(v[..., None] * np.array([1.0, .99, 1.05]), 0, 1); T.append(('g_asph', 2.6, a))
v = .93 + noise(n, [(128, .12), (32, .10), (8, .05)], 9) - (r.random((n, n)) > .985) * .16; T.append(('paint', 2.6, np.clip(v[..., None] * np.ones(3), 0, 1)))
for k, w, px in (('g_pave', 1.6, 512), ('g_brick', 1.6, 512), ('g_tact', .4, 128), ('g_grass', 1.6, 512), ('g_conc', 2.4, 256), ('g_fall', 1.2, 512)): T.append((k, w, np.asarray(Image.open(f'{W}/cells/{k}.png').convert('RGB').resize((px, px), Image.LANCZOS), float) / 255))
for k, w, a in T: Image.fromarray((a * 255 + .5).astype(np.uint8)).save(f'{OUT}/{k}.webp', quality=82, method=6)
json.dump({'rec': REC, 'tiles': [[k, w, [float(x) for x in (np.asarray(a) ** 2.2).mean((0, 1))]] for k, w, a in T]}, open(W + '/pack.json', 'w')); print('땅', sum(os.path.getsize(f'{OUT}/{k}.webp') for k, _, _ in T) // 1024, 'KB')
