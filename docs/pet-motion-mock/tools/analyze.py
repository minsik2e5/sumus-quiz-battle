#!/usr/bin/env python3
"""펫 그림에서 자동으로 알 수 있는 것만 뽑는다(손이 안 가는 부분).
그림마다: 몸 상자 b=[왼,위,오른,아래] · 발 가운데 f · 떨어진 장식 조각 i=[x,y,w,h,...](반짝이 · 하트) · 몸에 바짝 붙은 조각을 오리는 줄 c.
결과: rigs/auto/<펫>.json   실행: python3 docs/pet-motion-mock/tools/analyze.py  (Pillow · numpy · scipy)"""
import glob, json, os, re
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../../..')
OUT = os.path.join(HERE, '../rigs/auto')
STRIP = 128  # 조각을 모아 두는 띠의 높이(엔진 pet-rig.js 와 같은 값)
PAD = 3
def pack(boxes):
    """엔진과 같은 선반 쌓기. 들어가는 것만 돌려준다."""
    x = y = row = 0; keep = []
    for b in boxes:
        w, h = b[2], b[3]
        if x + w > 512: x, y, row = 0, y + row, 0
        if w > 512 or y + h > STRIP: continue
        keep.append(b); x += w; row = max(row, h)
    return keep
def analyze(path):
    a = np.asarray(Image.open(path).convert('RGBA'))[:, :, 3]
    mask = a > 10
    lab, n = nd.label(mask, np.ones((3, 3)))
    if not n: return None
    size = np.bincount(lab.ravel()); size[0] = 0
    main = int(size.argmax()); M = lab == main
    solid = M & (a > 60)
    ys, xs = np.where(solid)
    l, t, r, b = (int(v) for v in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    foot = xs[ys > b - max(6, (b - t) * .08)]
    big = np.where(size[lab] >= 24, lab, 0); free = []
    for i, q in enumerate(nd.find_objects(lab), 1):
        if i == main or size[i] < 24: continue
        y0, y1, x0, x1 = max(0, q[0].start - PAD), min(512, q[0].stop + PAD), max(0, q[1].start - PAD), min(512, q[1].stop + PAD)
        other = (big[y0:y1, x0:x1] != 0) & (big[y0:y1, x0:x1] != i); band = None
        if other.any():  # 상자가 몸이나 다른 조각과 겹치면 8줄씩 끊어 딱 맞게 오린다. 그래도 겹치면 몸과 함께 움직인다
            mine = big[y0:y1, x0:x1] == i; band = []
            for y in range(0, y1 - y0, 8):
                c = np.where(mine[max(0, y - 2):y + 10].any(0))[0]; r0, r1 = (max(0, int(c[0]) - 2), min(x1 - x0, int(c[-1]) + 3)) if len(c) else (0, 0)
                if other[y:y + 8, r0:r1].any(): band = 0; break
                band += [r0, r1]
            if band == 0: continue
        free.append([x0, y0, x1 - x0, y1 - y0, band])
    free = sorted(free, key=lambda q: -q[2] * q[3])[:14]
    free = pack(sorted(free, key=lambda q: (-q[3], q[0], q[1])))
    return {'b': [l, t, r, b], 'f': int(round((foot.min() + foot.max()) / 2)), 'i': [v for q in free for v in q[:4]], **({'c': cut} if (cut := {str(k): q[4] for k, q in enumerate(free) if q[4]}) else {})}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); pets = {}
    todo = [(p, m) for p in sorted(glob.glob(os.path.join(ROOT, 'public/assets/pets/*.webp')))
            if (m := re.match(r'([a-z]+)-(\d(?:-(?:happy|eat|sad|cheer))?)\.webp$', os.path.basename(p)))]
    with Pool() as pool:
        for (_, m), r in zip(todo, pool.map(analyze, [p for p, _ in todo], 16)): pets.setdefault(m[1], {})[m[2]] = r
    for k, v in pets.items():
        json.dump(v, open(os.path.join(OUT, k + '.json'), 'w'), separators=(',', ':'))
    n = sum(len(v) for v in pets.values()); s = sum(os.path.getsize(os.path.join(OUT, k + '.json')) for k in pets)
    print(f'{len(pets)}마리 · 그림 {n}장 · 설정 {s/1024:.0f}KB (펫 하나 평균 {s/len(pets)/1024:.1f}KB)')
