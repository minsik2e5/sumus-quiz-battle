"""부분 그림 판 만들기: 지금 그림을 오리고, 가려졌던 곳은 (1) 주문서 76으로 받은 그림 또는 (2) 주변 털로 채운다.
  python3 make-parts.py [--art 76-1~4.png가 든 폴더] [--preview out.png]
만드는 것: parts/cat-3/parts.webp(판) · parts/cat-3/puppet.json(자리 · 순서 · 기준점 · 부모)
지금도 보이는 곳은 언제나 지금 그림을 그대로 쓴다. 그래서 가만히 겹치면 지금 나비와 같다."""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../../..'); OUT = os.path.join(HERE, '../parts/cat-3')
ap = argparse.ArgumentParser(); ap.add_argument('--art'); ap.add_argument('--preview'); arg = ap.parse_args()
cut = json.load(open(os.path.join(OUT, 'cut.json')))
def pic(name):
    p = os.path.join(ROOT, 'public/assets/pets', name + '.webp'); im = cv2.imread(p, cv2.IMREAD_UNCHANGED).astype(np.float32); return im
base, happy, cheer = pic('cat-3'), pic('cat-3-happy'), pic('cat-3-cheer'); S = 512
def poly(points, soft=.7):
    m = np.zeros((S * 4, S * 4), np.uint8); cv2.fillPoly(m, [np.int32(np.array(points) * 4)], 255)
    return np.clip(cv2.GaussianBlur(cv2.resize(m, (S, S), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, (0, 0), soft), 0, 1)
def grow(m, r): return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
def over(top, back):                                           # 알파가 곱해지지 않은 그림끼리 겹치기
    a, b = top[..., 3:] / 255, back[..., 3:] / 255; o = a + b * (1 - a)
    return np.dstack([(top[..., :3] * a + back[..., :3] * b * (1 - a)) / np.maximum(o, 1e-4), o * 255])
def masked(im, m): r = im.copy(); r[..., 3] *= m; return r
def moved(im, dx, dy, k=1, at=(0, 0), turn=0):
    M = cv2.getRotationMatrix2D(at, turn, k); M[:, 2] += (dx, dy); f = im.copy(); f[..., :3] *= f[..., 3:] / 255
    w = cv2.warpAffine(f, M, (S, S), flags=cv2.INTER_CUBIC); a = np.clip(w[..., 3:], 0, 255); return np.dstack([np.clip(w[..., :3] * 255 / np.maximum(a, 1), 0, 255), a])
# 몸에서 떨어진 반짝이는 자동 자료의 조각 자리로 떼어 낸다
n, lab, st, _ = cv2.connectedComponentsWithStats((base[..., 3] > 150).astype(np.uint8)); keep = [i for i in range(1, n) if st[i][4] >= 12]; core = np.isin(lab, keep) # 흐린 빛은 가장 가까운 덩어리의 것
near_, tag = cv2.distanceTransformWithLabels((~core).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); own = np.zeros(tag.max() + 1, np.int32); own[tag[core]] = lab[core]; lab = own[tag]; lab[base[..., 3] < 4] = 0
n = lab.max() + 1; st = [(0, 0, 0, 0, 0)] + [(lambda a: (int(a[1].min()), int(a[0].min()), int(a[1].max() - a[1].min()) + 1, int(a[0].max() - a[0].min()) + 1, a[0].size) if a[0].size else (0, 0, 0, 0, 0))(np.where(lab == i)) for i in range(1, n)]; main = int(np.argmax([q[4] for q in st]))
cat = base.copy(); cat[lab != main] = 0; spark = base.copy(); spark[lab == main] = 0
tail, head, earL, earR, leg, star = [poly(cut[k]) for k in ('tail', 'head', 'earL', 'earR', 'leg', 'star')]
def fill(im, need, color_from=None):                            # 바깥으로 색을 번지게 하고, 가까운 털의 결을 얹는다
    known = ((im[..., 3] > 250) & (cv2.erode((need < .02).astype(np.uint8), np.ones((3, 3))) > 0)); todo = (need > 0) & ~known
    ys, xs = np.where(cv2.dilate(todo.astype(np.uint8), np.ones((15, 15))) > 0); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    c = np.clip(im[y0:y1, x0:x1, :3], 0, 255).astype(np.uint8); t = (~known[y0:y1, x0:x1]).astype(np.uint8)
    f = cv2.inpaint(c, t, 9, cv2.INPAINT_TELEA).astype(np.float32); r = im.copy(); q = r[y0:y1, x0:x1]; w = todo[y0:y1, x0:x1]
    q[w, :3] = f[w]; q[..., 3] = np.maximum(q[..., 3], need[y0:y1, x0:x1] * 255); return r
def grain(im, area, dx, dy, k=.9):                              # (dx, dy)만큼 떨어진 곳의 털 결(잔무늬)을 빌려 온다
    src = moved(cat, dx, dy); fine = src[..., :3] - cv2.GaussianBlur(src[..., :3], (0, 0), 7); ok = area * (cv2.GaussianBlur((src[..., 3] > 250).astype(np.float32), (0, 0), 2) > .98)
    im[..., :3] = np.clip(im[..., :3] + fine * (cv2.GaussianBlur(ok, (0, 0), 2) * k)[..., None], 0, 255); return im

# 오린 선 밖에 남은 가는 조각은 원래 주인(앞다리 · 귀 · 꼬리)에게 돌려준다
def scraps(m, to):
    k, l, q, _ = cv2.connectedComponentsWithStats(((m * cat[..., 3]) > 12).astype(np.uint8)); big = 1 + np.argmax(q[1:, 4])
    for i in range(1, k):
        if i != big: a = (l == i).astype(np.float32); m *= 1 - a; to(q[i])[:] = np.maximum(to(q[i]), a)
    return m
thinR = earR.copy(); earL, earR = grow(earL, 3) * head, grow(earR, 3) * head
rest = scraps(np.clip(1 - tail - head - leg, 0, 1), lambda q: leg if q[0] > 285 and q[1] > 370 else head if q[0] > 225 and q[1] < 235 else tail)
skin = scraps(head * (1 - np.clip(earL + thinR, 0, 1)), lambda q: earR if q[0] > 330 else earL)
real = {}
def art(sheet, part, cell=None):                                # 받은 그림이 있으면 자리를 맞춰 가져온다
    p = arg.art and os.path.join(arg.art, sheet + '.png')
    if not p or not os.path.exists(p): return None
    t = tempfile.mktemp('.png'); r = subprocess.run([sys.executable, os.path.join(HERE, 'align-parts.py'), p, part, '--out', t] + ([] if cell is None else ['--cell', str(cell)]), capture_output=True, text=True)
    print(sheet, part, r.stdout.strip()); 
    if r.returncode: return None
    real[part + (str(cell) if cell else '')] = sheet; return cv2.resize(cv2.imread(t, cv2.IMREAD_UNCHANGED), (S, S), interpolation=cv2.INTER_AREA).astype(np.float32)
layers = {}
# 꼬리: 엉덩이 뒤로 이어지는 뿌리
seen = masked(cat, tail * (1 - head)); hid = art('76-2', 'tail')
if hid is None: # 뿌리 쪽으로 털을 늘여 채운다
    root = poly([[215, 284], [250, 300], [252, 345], [226, 385], [204, 404], [184, 424], [152, 424], [168, 384], [184, 345], [200, 300]], 1.5); hid = fill(seen.copy(), np.maximum(root, seen[..., 3] / 255 * 0)); hid = grain(hid, root * (1 - tail), 52, 6)
layers['tail'] = over(seen, hid)
# 몸: 머리 · 앞다리 · 별 밑을 채운다
gone = np.clip(tail + head + leg + grow(star, 4), 0, 1); seen = masked(cat, rest * (1 - grow(star, 4))); hid = art('76-1', 'body')
if hid is None:
    hid = seen.copy(); neck = poly([[250, 222], [262, 190], [290, 172], [340, 172], [362, 184], [386, 212], [388, 222], [380, 236], [300, 250]], 1.2)
    fringe = [[290, 330], [330, 312], [366, 326], [377, 360], [378, 388], [368, 386], [357, 398], [354, 391], [336, 404], [335, 394], [318, 401], [312, 393], [296, 398]]
    chest = poly(fringe, .8); hid = fill(hid, np.maximum.reduce([neck, chest, grow(star, 5) * (cat[..., 3] / 255)])); hid = grain(hid, neck * np.clip(head * 2, 0, 1) * (np.mgrid[:S, :S][1] < 340), 20, -52); shade = cv2.GaussianBlur(neck * head, (0, 0), 3)[..., None]; hid[..., :3] *= 1 - shade * np.array([.2, .15, .09]); hid = grain(hid, chest * leg, 52, 4); hid = grain(hid, grow(star, 2), 8, -46)
    # 앞다리 밑 테두리: 배의 털끝 선 색
    edge = np.clip(chest - cv2.erode(chest, np.ones((3, 3))), 0, 1) * leg * (np.mgrid[:S, :S][0] > 372); hid[..., :3] = hid[..., :3] * (1 - edge[..., None] * .55) + np.array([80, 120, 165]) * edge[..., None] * .55
layers['body'] = over(seen, hid)
# 뒤쪽 앞다리: 앞쪽 다리를 조금 작고 어둡게(진짜 그림이 오면 몸통 그림 안에 있다)
near = masked(cat, leg)
if 'body' not in real:
    far = moved(near, -7, -9, .93, (340, 345)); far[..., :3] = far[..., :3] * np.array([.86, .88, .93]); layers['far'] = masked(far, poly([[285, 372], [420, 372], [420, 500], [285, 500]], 2))
# 앞다리: 어깨를 둥글게 넓힌다
hid = art('76-4', 'leg', 2)
if hid is None:
    round_ = np.zeros((S, S), np.float32); cv2.ellipse(round_, (330, 350), (35, 33), 0, 0, 360, 1, -1); hid = masked(cat, np.clip(cv2.GaussianBlur(round_, (0, 0), 5), 0, 1) * (1 - star))
layers['leg'] = over(near, hid); k_, l_, q_, _ = cv2.connectedComponentsWithStats((layers['leg'][..., 3] > 12).astype(np.uint8)); crumbs = l_ != 1 + np.argmax(q_[1:, 4]) # 다리에서 떨어진 부스러기는 다리를 들면 떠 보이므로 몸 쪽에 남긴다
layers['body'] = over(masked(layers['leg'], crumbs.astype(np.float32)), layers['body']); layers['leg'][crumbs] = 0
layers['star'] = masked(cat, grow(star, 2))
# 귀: 뿌리를 넓힌다
for k, cell, at in (('earR', 1, (372, 92)), ('earL', 0, (290, 118))):
    see = masked(cat, {'earL': earL, 'earR': earR}[k]); hid = art('76-4', k, cell)
    if hid is None:
        e = np.zeros((S, S), np.float32); cv2.ellipse(e, (374, 106) if k == 'earR' else at, (34, 24) if k == 'earR' else (32, 26), 0 if k == 'earR' else -38, 0, 360, 1, -1); cv2.ellipse(e, (250, 160), (15, 13), 0, 0, 360, 1, -1) if k == 'earL' else cv2.fillPoly(e, [np.int32([[333, 82], [350, 80], [404, 92], [408, 128], [336, 124]])], 1); hid = masked(cat, cv2.GaussianBlur(e, (0, 0), 3 if k == 'earL' else 1) * (head > .5))
    layers[k] = over(see, hid)
# 머리: 귀 밑을 채운다
ears = np.clip(earL + earR, 0, 1); seen = masked(cat, skin); hid = art('76-3', 'head', 0)
if hid is None:
    skull = poly([[250, 160], [252, 128], [270, 100], [296, 78], [318, 84], [336, 85], [366, 84], [392, 96], [404, 112], [390, 140], [300, 150], [262, 176]], 1.2); hid = fill(seen.copy(), skull); gy = (cv2.GaussianBlur((skull * earL > .3).astype(np.float32), (0, 0), 7) * (skull > 0))[..., None]; hid[..., :3] = hid[..., :3] * (1 - gy) + np.median(cat[126:142, 296:312, :3].reshape(-1, 3), 0) * gy;
layers['head'] = over(seen, hid)
# 표정 조각: 눈 감음 · 야옹 · 하품. 피부색이 이어지도록 푸아송 합성으로 얼굴 위에 붙인 뒤, 바뀐 곳만 떼어 낸다
def face(src, frm, to, r, k=1, turn=0):
    canvas = np.clip(layers['head'][..., :3], 0, 255).astype(np.uint8); m = np.zeros((S, S), np.uint8); cv2.ellipse(m, to, r, 0, 0, 360, 255, -1)
    w = moved(src, to[0] - frm[0], to[1] - frm[1], k, frm, turn)[..., :3]; m[layers['head'][..., 3] < 250] = 0
    ys, xs = np.where(m > 0); c = (int((xs.min() + xs.max()) // 2), int((ys.min() + ys.max()) // 2)); o = cv2.seamlessClone(np.clip(w, 0, 255).astype(np.uint8), canvas, m.copy(), c, cv2.NORMAL_CLONE).astype(np.float32)
    return np.dstack([o, cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5))), (0, 0), 1.6).astype(np.float32)])
heads = [art('76-3', 'head', c) for c in (1, 2, 3)]
def patch(sheet, at, r): m = np.zeros((S, S), np.float32); cv2.ellipse(m, at, r, 0, 0, 360, 1, -1); return masked(sheet, cv2.GaussianBlur(m, (0, 0), 2.5))
E1, E2, MO = (347, 154), (403, 146), (392, 176)
if heads[0] is not None: layers['shut1'], layers['shut2'] = patch(heads[0], E1, (38, 32)), patch(heads[0], E2, (20, 28))
else: layers['shut1'], layers['shut2'] = face(happy, (345, 152), (344, 157), (36, 31), 1, 6), face(happy, (412, 142), (402, 150), (17, 25), 1, 6)
if heads[1] is not None: layers['meow'] = patch(heads[1], MO, (26, 22))
else: layers['meow'] = face(happy, (394, 164), (393, 171), (23, 18), .92, 4)
if heads[2] is not None: layers['yawn'] = patch(heads[2], MO, (32, 34))
else: layers['yawn'] = face(cheer, (358, 166), (391, 177), (25, 25), 1.0, -2)
layers['spark'] = spark
# 판에 담기
ORDER = ['tail', 'far', 'body', 'star', 'leg', 'earR', 'head', 'shut1', 'shut2', 'meow', 'yawn', 'earL']
boxes, W = {}, 1024
for k in ORDER + ['spark']:
    if k not in layers: continue
    a = layers[k][..., 3] > 3; ys, xs = np.where(a); boxes[k] = [max(0, int(xs.min()) - 2), max(0, int(ys.min()) - 2), min(S, int(xs.max()) + 3), min(S, int(ys.max()) + 3)]
spots = []
for i in range(1, n):
    if i == main or st[i][4] < 30: continue
    x, y, w, h = [int(v) for v in st[i][:4]]; spots.append([x - 1, y - 1, x + w + 1, y + h + 1])
items = [(k, boxes[k], layers[k]) for k in ORDER if k in layers] + [('s%d' % i, b, spark) for i, b in enumerate(spots)]
x = y = row = 0; place = {}
for k, b, im in sorted(items, key=lambda q: q[1][1] - q[1][3]):
    w, h = b[2] - b[0], b[3] - b[1]
    if x + w + 2 > W: x, y, row = 0, y + row + 2, 0
    place[k] = (x, y); x += w + 2; row = max(row, h)
H = 512; atlas = np.zeros((H, W, 4), np.float32); assert y + row <= H and x < 880, (x, y, row) # 오른쪽 아래 128칸은 그림자 · 빛 자리
for k, b, im in items: u, v = place[k]; atlas[v:v + b[3] - b[1], u:u + b[2] - b[0]] = im[b[1]:b[3], b[0]:b[2]]
cv2.imwrite(os.path.join(OUT, 'parts.webp'), np.clip(atlas, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
rig = { # 관절: at 도는 자리 · on 부모 · bend 휘는 선. 그림이 바뀌어도 그대로 쓴다
    'tail': dict(on='body', at=[205, 335], bend=[205, 335, 165, 352, 122, 330, 118, 275, 140, 215, 150, 150]), 'far': dict(on='body', at=[330, 372]), 'body': dict(), 'star': dict(on='body', at=[371, 238]),
    'leg': dict(on='body', at=[326, 348], bend=[326, 348, 340, 392, 362, 432, 380, 474]), 'earR': dict(on='head', at=[372, 92], bend=[372, 92, 366, 24]), 'head': dict(on='body', at=[322, 228]),
    'shut1': dict(on='head', show='shut'), 'shut2': dict(on='head', show='shut'), 'meow': dict(on='head', show='meow'), 'yawn': dict(on='head', show='yawn'), 'earL': dict(on='head', at=[290, 118], bend=[290, 118, 250, 34]) }
spec = {'note': '임시: 지금 그림을 오려 주변 털로 채움' if len(set(real.values())) < 4 else '주문서 76 그림', 'atlas': [W, H], 'real': sorted(set(real.values())), 'face': [335, 150, 92, 84], 'layers': [dict(n=k, box=boxes[k], uv=place[k], **rig[k]) for k in ORDER if k in layers], 'sparks': [dict(box=b, uv=place['s%d' % i]) for i, b in enumerate(spots)]}
json.dump(spec, open(os.path.join(OUT, 'puppet.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
# 가만히 겹쳤을 때 지금 그림과 얼마나 다른가
flat = np.zeros((S, S, 4), np.float32)
for k in ORDER:
    if k in layers and 'show' not in rig[k]: flat = over(layers[k], flat)
flat = over(flat, spark); g = lambda im: im[..., :3] * im[..., 3:] / 255 + 128 * (1 - im[..., 3:] / 255); d = np.abs(g(flat) - g(base)).max(2)
print('판 %dx%d %dKB · 겹친 그림과 지금 그림: 평균 차이 %.2f / 255 · 24 넘게 다른 점 %d개' % (W, H, os.path.getsize(os.path.join(OUT, 'parts.webp')) // 1024, d.mean(), (d > 24).sum()))
if arg.preview:
    show = [flat] + [layers[k] for k in ('body', 'tail', 'head', 'leg', 'far', 'earL') if k in layers] ; f2 = over(layers['yawn'], over(layers['shut2'], over(layers['shut1'], layers['head']))); f3 = over(layers['meow'], layers['head']); show += [f2, f3][:2]; bg = np.array([150, 110, 90], np.float32)
    tiles = [im[..., :3] * im[..., 3:] / 255 + bg * (1 - im[..., 3:] / 255) for im in show]; tiles += [np.zeros((S, S, 3), np.float32)] * (-len(tiles) % 3); cv2.imwrite(arg.preview, np.vstack([np.hstack(tiles[i:i + 3]) for i in range(0, len(tiles), 3)]))
