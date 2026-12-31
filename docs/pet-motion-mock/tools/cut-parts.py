"""부분 그림 공용 도구: 펫마다 parts/<펫>-<단계>/cut.json만 다르다.
  python3 cut-parts.py dog-3 [--preview out.png]
cut.json: parts = 자를 부분(앞에 적은 것이 먼저 가져간다. poly는 대충 찍은 선이고, 실제 경계는 그림의 색이 바뀌는 곳으로 붙는다),
  order = 뒤 → 앞 순서, hide = 더 채울 자리, avoid = 무늬를 빌려 오지 않을 자리(발톱 · 보석), grow = 앞 부분 밑으로 넓혀 채우는 폭(부분 이름마다 따로 적을 수 있다), face = 감은 눈 · 입 자리.
가려졌던 곳은 같은 부분에 실제로 그려진 무늬 조각을 골라 이어 붙인다(번지게 하지 않는다)."""
import argparse, json, os
import numpy as np, cv2
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../../..'); S = 512
ap = argparse.ArgumentParser(); ap.add_argument('name'); ap.add_argument('--preview'); arg = ap.parse_args(); OUT = os.path.join(HERE, '../parts', arg.name); cut = json.load(open(os.path.join(OUT, 'cut.json')))
# 몸 종류마다 이름만 적으면 붙는 기본값. cut.json에 적은 값이 이긴다. (all = 이름표가 없는 부분까지)
EAR = dict(on='head', move='twist', hold=.25); SWAY = dict(on='body', move='twist'); CLOTH = dict(on='body', move='cloth'); HEAD = dict(on='body', grow=9); FLY = dict(on='body', move='wing', up=[0, -1]); FLOAT = dict(move='float', loose=1, grow=0)
KINDS = dict(
    quad=dict(head=HEAD, earL=EAR, earR=EAR, tail=SWAY, tailF=dict(SWAY, copy='tail', front=1), cape=CLOTH, mane=dict(CLOTH, on='head'), sash=SWAY, star=SWAY),
    bird=dict(head=dict(on='body'), wingL=FLY, wingR=FLY, tail=SWAY, tassel=dict(SWAY, on='head'), book=FLOAT),
    bug=dict(head=dict(on='body'), antL=dict(SWAY, on='head', hold=.1, grow=0), antR=dict(SWAY, on='head', hold=.1, grow=0), fore=dict(FLY, up=[.08, -.34]), hind=dict(FLY, up=[.04, -.26]), back=dict(FLY, up=[.08, -.3]), far=dict(FLY, up=[-.06, -.32]), cape=CLOTH, veil=CLOTH, flower=dict(move='pin')),
    sky=dict(head=dict(on='body'), wingL=dict(FLY, up=[.08, -.5]), wingR=dict(FLY, up=[-.08, -.5]), mane=dict(CLOTH, on='head'), tail=CLOTH, sash=CLOTH, tuft=CLOTH, mist=dict(move='pin')),
    swim=dict(body=dict(move='twist'), crown=SWAY, fluke=SWAY, finN=dict(FLY, up=[0, -.6]), finF=FLY, ribbon=dict(on='body')))
def dress(cut):
    base = KINDS[cut['kind']]
    for k, p in cut['parts'].items():
        d = base.get(k) or (FLOAT if k.startswith(('petal', 'leaf')) else {}); cut['parts'][k] = p = {**d, **p}
        if 'r' not in p and 'at' in p and 'poly' in p and p.get('move') in ('twist', 'wing', 'cloth'): q = np.float32([v for r in (p['poly'] if isinstance(p['poly'][0][0], list) else [p['poly']]) for v in r]); p['r'] = int(np.hypot(*(q - p['at']).T).max())
    return cut
def pic(name): return cv2.imread(os.path.join(ROOT, 'public/assets/pets', name + '.webp'), cv2.IMREAD_UNCHANGED).astype(np.float32)
base = pic(arg.name); dress(cut); parts, order, rest_ = cut['parts'], cut['order'], cut.get('rest', 'body'); A = base[..., 3]
def poly(points): m = np.zeros((S, S), np.uint8); [cv2.fillPoly(m, [np.int32(p)], 1) for p in (points if isinstance(points[0][0], list) else [points])]; return m > 0
def ell(r): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
def over(top, back):
    a, b = top[..., 3:] / 255, back[..., 3:] / 255; o = a + b * (1 - a); return np.dstack([(top[..., :3] * a + back[..., :3] * b * (1 - a)) / np.maximum(o, 1e-4), o * 255])
def masked(im, m): r = im.copy(); r[..., 3] = r[..., 3] * m; return r
# 1. 몸에서 떨어진 반짝이 · 잎은 자동으로 떼어 낸다(흐린 빛은 가장 가까운 덩어리의 것)
n, lab, st, _ = cv2.connectedComponentsWithStats((A > 150).astype(np.uint8)); keep = [i for i in range(1, n) if st[i][4] >= 12]; core = np.isin(lab, keep)
_, tag = cv2.distanceTransformWithLabels((~core).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); own = np.zeros(tag.max() + 1, np.int32); own[tag[core]] = lab[core]; lab = own[tag]; lab[A < 4] = 0
# 2. 이름표: 찍은 선 둘레 band 폭만 색 경계로 다시 정한다
names = [rest_] + [k for k in parts if k != rest_ and 'copy' not in parts[k]]; label = np.zeros((S, S), np.int32)
for k in reversed([k for k in parts if 'poly' in parts[k]]): label[poly(parts[k]['poly'])] = names.index(k)
spots = [] # 자른 부분에 걸리지 않는 작은 덩어리만 따로 떠다닌다
for i in range(1, n):
    q = lab == i
    if i in keep and st[i][4] < 2600 and (label[q] == 0).mean() > .75: spots.append(i)
free = np.isin(lab, spots); band = cut.get('band', 4); flat = np.dstack([base[..., :3] * (A[..., None] / 255) + 128 * (1 - A[..., None] / 255)]).astype(np.uint8)
mark = np.zeros((S, S), np.int32); body_ = (A > 3) & ~free
for i in range(len(names)): mark[cv2.erode((label == i).astype(np.uint8), ell(band)) > 0] = i + 1
for i in range(len(names)): # 가늘어서 사라진 부분은 찍은 그대로
    q = label == i; lost = q & (cv2.dilate((mark == i + 1).astype(np.uint8), ell(band + 1)) == 0); mark[lost] = i + 1
big = cv2.resize(cv2.bilateralFilter(flat, 5, 40, 3), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); m2 = cv2.resize(mark.astype(np.float32), None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST).astype(np.int32); cv2.watershed(big, m2); m2[m2 < 1] = 0
hard = [cv2.resize((m2 == i + 1).astype(np.float32), (S, S), interpolation=cv2.INTER_AREA) for i in range(len(names))]; label = np.argmax(np.stack([cv2.GaussianBlur(h, (0, 0), .6) for h in hard]), 0); label[~body_] = -1
firm = body_ & (A > 190); _, tg = cv2.distanceTransformWithLabels((~firm).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); own = np.full(tg.max() + 1, -1, np.int32); own[tg[firm]] = label[firm]; label = np.where(body_ & ~firm, own[tg], label) # 흐린 테두리는 가장 가까운 또렷한 점의 것
for i in range(len(names)): # 자르고 남은 부스러기는 둘러싼 부분에게
    k, l, q, _ = cv2.connectedComponentsWithStats((label == i).astype(np.uint8)); big_ = max([q[j][4] for j in range(1, k)] or [0])
    for j in range(1, k):
        if q[j][4] < min(cut.get('crumb', 1500) if i == 0 else 400, big_): ring = (cv2.dilate((l == j).astype(np.uint8), ell(2)) > 0) & (l != j); v = label[ring]; v = v[(v >= 0) & (v != i)]; label[l == j] = np.bincount(v).argmax() if len(v) else i
for k, p in parts.items(): # exact: 찍은 선 그대로(행성처럼 비슷한 색 위에 떠 있는 것)
    if p.get('exact'): i = names.index(k); label[label == i] = 0; label[poly(p['poly']) & body_] = i
# 3. 채우기: 7×7 조각이 가장 닮은 곳을 그 부분의 그려진 곳에서 찾아 잇는다(큰 모양 → 잔무늬)
def fill(im, known, todo, avoid=None):
    ys, xs = np.where(todo); 
    if not len(ys): return im
    pad = 70; y0, y1, x0, x1 = max(0, ys.min() - pad), min(S, ys.max() + pad), max(0, xs.min() - pad), min(S, xs.max() + pad); C = np.clip(im[y0:y1, x0:x1, :3], 0, 255); K = known[y0:y1, x0:x1]; T = todo[y0:y1, x0:x1]
    res = cv2.inpaint(C.astype(np.uint8), (~K).astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32); prev = None
    for lv in (4, 2, 1):
        sz = (max(8, C.shape[1] // lv), max(8, C.shape[0] // lv)); w = cv2.resize(K.astype(np.float32), sz, interpolation=cv2.INTER_AREA); k = w > .97; t = (cv2.resize(T.astype(np.float32), sz, interpolation=cv2.INTER_AREA) > 0) & ~k
        c = cv2.resize(C * K[..., None], sz, interpolation=cv2.INTER_AREA) / np.maximum(w, 1e-3)[..., None]; cur = cv2.resize(res if prev is None else prev, sz, interpolation=cv2.INTER_CUBIC); cur[k] = c[k]; R = 3
        solid = cv2.erode(k.astype(np.uint8), np.ones((7, 7))) > 0; solid[:R] = solid[-R:] = 0; solid = solid & (cv2.resize(avoid[y0:y1, x0:x1].astype(np.uint8), sz, interpolation=cv2.INTER_NEAREST) == 0) if avoid is not None else solid > 0; solid[:, :R] = solid[:, -R:] = 0; sy, sx = np.where(solid); ty, tx = np.where(t)
        if len(sy) < 60 or not len(ty): prev = cur; continue
        off = [(a, b) for a in range(-R, R + 1) for b in range(-R, R + 1)]; get = lambda im_, y, x: np.concatenate([im_[np.clip(y + a, 0, sz[1] - 1), np.clip(x + b, 0, sz[0] - 1)] for a, b in off], 1)
        src = get(cur, sy, sx); mu = src.mean(0); _, _, Vt = np.linalg.svd((src - mu)[:: max(1, len(src) // 3000)], full_matrices=False); P = Vt[:20].T; tree = cKDTree((src - mu) @ P)
        for it in range(6 if lv > 1 else 4):
            _, j = tree.query((get(cur, ty, tx) - mu) @ P, workers=-1); acc = np.zeros_like(cur); cnt = np.zeros(cur.shape[:2]); last = lv == 1 and it == 3
            for a, b in ([(0, 0)] if last else off): yy, xx = np.clip(ty + a, 0, sz[1] - 1), np.clip(tx + b, 0, sz[0] - 1); np.add.at(acc, (yy, xx), cur[sy[j] + a, sx[j] + b]); np.add.at(cnt, (yy, xx), 1)
            new = acc / np.maximum(cnt, 1)[..., None]; cur[t] = new[t]
        prev = cur
    r = im.copy(); q = r[y0:y1, x0:x1]; q[T, :3] = np.clip(prev, 0, 255)[T]; return r
layers, filled = {}, {}
for z, k in enumerate(order):
    p = parts.get(k, {}); 
    if 'copy' in p: continue
    mine = label == names.index(k); front = np.isin(label, [names.index(q) for q in order[z + 1:] if q in names]); soft = cv2.GaussianBlur(mine.astype(np.float32), (0, 0), .8); near = cv2.dilate(mine.astype(np.uint8), ell(2)) > 0
    seen = masked(base, np.where(near & body_, np.clip(soft * 1.35 - .1, 0, 1), 0) if not p.get('loose') else mine); solid = mine & (A > 235) & (cv2.erode((mine | ~body_).astype(np.uint8), ell(1)) > 0)
    g = p.get('grow', 20); g = g if isinstance(g, dict) else {q: g for q in order[z + 1:] if q in names}; want = np.zeros((S, S), bool)
    for q, r in g.items(): want |= (cv2.dilate((mine & (A > 200)).astype(np.uint8), ell(r)) > 0) & front & (label == names.index(q)) if r else False
    if 'hide' in p: want |= poly(p['hide']) & front
    want |= near & ~mine & front; todo = want & ~solid; todo |= near & ~solid & (A > 200) & (want | mine) # 경계 줄은 옆 부분 색이 섞여 있어 다시 채운다
    f = fill(base.copy(), solid, todo, poly(p['avoid']) if 'avoid' in p else None); w = want | mine; fade = np.clip(cv2.distanceTransform(w.astype(np.uint8), cv2.DIST_L2, 3) / 5, 0, 1); edge = np.where(front, np.where(cv2.dilate(mine.astype(np.uint8), ell(3)) > 0, 1, fade), 1) * w
    hid = np.dstack([f[..., :3], 255 * edge * (cv2.dilate(front.astype(np.uint8), ell(1)) > 0) * (A > 3)]).astype(np.float32); layers[k] = over(seen, hid); filled[k] = int((want & ~mine).sum())
sparkle = masked(base, free)
# 4. 표정: 웃는 그림을 얼굴에 맞춰 놓고(자동), 찍은 자리만 피부색을 이어 붙인다
face = cut.get('face', {})
if face:
    happy = pic(arg.name + '-happy'); x0, y0, x1, y1 = face['box']; head = layers[face['on']]; g1, g2 = [cv2.cvtColor((q[..., :3] * q[..., 3:] / 255).astype(np.uint8), cv2.COLOR_BGR2GRAY) for q in (happy, base)]; m = np.zeros((S, S), np.uint8); m[max(0, y0 - 25):y1 + 25, max(0, x0 - 25):x1 + 25] = 255; m1 = np.zeros((S, S), np.uint8); m1[max(0, y0 - 60):y1 + 60, max(0, x0 - 60):x1 + 60] = 255
    sf = cv2.SIFT_create(3000, contrastThreshold=.01); a, da = sf.detectAndCompute(g1, m1); b, db = sf.detectAndCompute(g2, m); mt = [u for u, v in cv2.BFMatcher().knnMatch(da, db, k=2) if u.distance < .8 * v.distance]
    M, ok = cv2.estimateAffinePartial2D(np.float32([a[u.queryIdx].pt for u in mt]), np.float32([b[u.trainIdx].pt for u in mt]), method=cv2.RANSAC, ransacReprojThreshold=3.5); print('웃는 얼굴 맞춤: 닮은 점 %d/%d · 크기 %.3f · 각도 %.1f도' % (ok.sum(), len(mt), np.hypot(M[0, 0], M[1, 0]), np.degrees(np.arctan2(M[1, 0], M[0, 0]))))
    f = happy.copy(); f[..., :3] *= f[..., 3:] / 255; w = cv2.warpAffine(f, M, (S, S), flags=cv2.INTER_CUBIC); wa = np.clip(w[..., 3:], 1, 255); w = np.clip(w[..., :3] * 255 / wa, 0, 255).astype(np.uint8)
    for k, spot in face['spots'].items():
        cx, cy, rx, ry = spot[:4]; q = np.zeros((S, S), np.uint8); cv2.ellipse(q, (cx, cy), (rx, ry), spot[4] if len(spot) > 4 else 0, 0, 360, 255, -1); q[head[..., 3] < 245] = 0; ys, xs = np.where(q > 0); c = (int((xs.min() + xs.max()) // 2), int((ys.min() + ys.max()) // 2))
        o = cv2.seamlessClone(w, np.clip(head[..., :3], 0, 255).astype(np.uint8), q.copy(), c, cv2.NORMAL_CLONE).astype(np.float32); layers[k] = np.dstack([o, cv2.GaussianBlur(cv2.erode(q, np.ones((5, 5))), (0, 0), 1.5).astype(np.float32)])
# 5. 판에 담기. 비어 있는 칸은 그리지 않게 칸마다 표시한다(칠하는 넓이를 줄인다)
seq = []
for k in order: seq += [k] + ([q for q in face.get('spots', {})] if face.get('on') == k else [])
def bound(a): ys, xs = np.where(a); return [max(0, int(xs.min()) - 2), max(0, int(ys.min()) - 2), min(S, int(xs.max()) + 3), min(S, int(ys.max()) + 3)]
items = [(k, bound(layers[k][..., 3] > 3), layers[k]) for k in seq if k in layers] + [('s%d' % i, bound(lab == i), masked(sparkle, lab == i)) for i in spots]; W = 1024
def pack(H):
    shelf, place, y = [], {}, 0
    for k, b, _ in sorted(items, key=lambda q: q[1][1] - q[1][3]):
        w, h = b[2] - b[0] + 2, b[3] - b[1] + 2; s_ = next((s_ for s_ in shelf if s_[1] >= h and s_[2] + w <= W), None)
        if not s_: s_ = [y, h, 0]; shelf.append(s_); y += h
        place[k] = (s_[2], s_[0]); s_[2] += w
        if y > H: return None
    return place, y
place, tall = pack(4096); H = next(h for h in (512, 640, 768, 896, 1024, 1280) if h >= tall + 34); atlas = np.zeros((H, W, 4), np.float32) # 맨 아래 32줄은 그림자 자리
for k, b, im in items: u, v = place[k]; atlas[v:v + b[3] - b[1], u:u + b[2] - b[0]] = im[b[1]:b[3], b[0]:b[2]]
cv2.imwrite(os.path.join(OUT, 'parts.webp'), np.clip(atlas, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
box = {k: b for k, b, _ in items}; area = 0
def cells(k):
    global area; b = box[k]; w, h = b[2] - b[0], b[3] - b[1]; step = 8 if k in face.get('spots', {}) else cut.get('step', 16); nx, ny = max(2, int(np.ceil(w / step))), max(2, int(np.ceil(h / step))); a = layers[k][..., 3]; out = ''
    for j in range(ny):
        for i in range(nx): full = a[b[1] + h * j // ny - 1 if h * j // ny else b[1]:b[1] + h * (j + 1) // ny + 1, b[0] + w * i // nx - 1 if w * i // nx else b[0]:b[0] + w * (i + 1) // nx + 1].max() > 3; out += '1' if full else '0'; area += w * h / nx / ny * full
    bits = out + '0' * (-len(out) % 4); return [nx, ny, ''.join('%x' % int(bits[i:i + 4], 2) for i in range(0, len(bits), 4))]
L = []
for k in seq:
    p = {q: v for q, v in parts.get(k, {}).items() if q not in ('poly', 'hide', 'avoid', 'grow', 'loose', 'exact')}; src = p.pop('copy', k); show = dict(show=k, on=face['on']) if k in face.get('spots', {}) else {}; L.append(dict(n=k, box=box[src], uv=place[src], cells=cells(src), **p, **show)); 
    if src != k: L[-1]['of'] = src
q = bound((A > 150) & body_); spec = dict(note='임시: 지금 그림을 오려 같은 그림의 무늬로 채움', atlas=[W, H], kind=cut['kind'], area=q, base=cut.get('base', q[3] - 4), layers=L, sparks=[dict(box=box['s%d' % i], uv=place['s%d' % i]) for i in spots])
if 'face' in face: spec['face'] = face['face']
if 'neck' in cut: spec['neck'] = cut['neck']
json.dump(spec, open(os.path.join(OUT, 'puppet.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
im = np.zeros((S, S, 4), np.float32)
for k in order:
    if k in layers: im = over(layers[k], im)
im = over(sparkle, im); g = lambda im: im[..., :3] * im[..., 3:] / 255 + 128 * (1 - im[..., 3:] / 255); d = np.abs(g(im) - g(base)).max(2); pts = sum(len(q) for k in parts for q in ((parts[k]['poly'] if isinstance(parts[k]['poly'][0][0], list) else [parts[k]['poly']]) if 'poly' in parts[k] else []))
print('%s: 부분 %d개 · 찍은 점 %d개 · 떠다니는 것 %d개 · 판 %dx%d %dKB · 채운 넓이 %d점(펫의 %.0f%%) · 원래 그림과 평균 차이 %.2f · 24 넘게 다른 점 %d개 · 칸 넓이 %.2f배' % (arg.name, len(layers), pts, len(spots), W, H, os.path.getsize(os.path.join(OUT, 'parts.webp')) // 1024, sum(filled.values()), 100 * sum(filled.values()) / (label >= 0).sum(), d.mean(), (d > 24).sum(), area / S / S))
if arg.preview:
    bg = np.array([150, 110, 90], np.float32); tiles = [im] + [layers[k] for k in seq if k in layers]; tiles = [t[..., :3] * t[..., 3:] / 255 + bg * (1 - t[..., 3:] / 255) for t in tiles]; tiles += [np.zeros((S, S, 3), np.float32)] * (-len(tiles) % 4); cv2.imwrite(arg.preview, cv2.resize(np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]).astype(np.uint8), None, fx=.75, fy=.75, interpolation=cv2.INTER_AREA))
