"""주문서 76으로 받은 부분 그림을 지금 그림 자리에 맞춘다.
  python3 align-parts.py <76-1.png> body [--cell 0..3] --out out.png
닮은 점(SIFT)으로 크기 · 각도 · 자리를 찾고, 지금도 보이는 곳에서 얼마나 어긋났는지 잰다. 어긋남이 크면 '다시 받기'."""
import argparse, json, os, sys
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '../../..')

def load(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None: raise SystemExit('그림을 열 수 없음: ' + path)
    if im.shape[2] == 3 or im[..., 3].min() > 250:            # 초록 배경 지우기
        b, g, r = [im[..., k].astype(np.float32) for k in range(3)]
        a = np.clip(1.15 - (g - np.maximum(r, b)) / 90, 0, 1)
        g = np.minimum(g, np.maximum(r, b) + 6)               # 털에 묻은 초록
        im = np.dstack([b, g, r, a * 255]).astype(np.uint8)
    return im

def flat(im):                                                 # 배경을 회색으로 깔아 특징점을 찾는다
    a = im[..., 3:].astype(np.float32) / 255
    return cv2.cvtColor((im[..., :3] * a + 128 * (1 - a)).astype(np.uint8), cv2.COLOR_BGR2GRAY)

def visible(name, cut, size):                                 # 지금 그림에서 그 부분이 보이는 곳
    def poly(k):
        m = np.zeros((size, size), np.uint8)
        cv2.fillPoly(m, [np.int32(np.array(cut[k]) * size / cut['size'])], 255); return m
    others = {'body': ['tail', 'head', 'leg', 'star'], 'head': ['earL', 'earR']}
    m = np.full((size, size), 255, np.uint8) if name == 'body' else poly(name)
    for k in others.get(name, []): m[poly(k) > 0] = 0
    return m

def align(part, ref, mask):
    sift = cv2.SIFT_create(4000, contrastThreshold=.015)
    k1, d1 = sift.detectAndCompute(flat(part), cv2.erode((part[..., 3] > 200).astype(np.uint8) * 255, np.ones((7, 7))))
    k2, d2 = sift.detectAndCompute(flat(ref), mask)
    if d1 is None or d2 is None: return None
    good = [m for m, n in cv2.BFMatcher().knnMatch(d1, d2, k=2) if m.distance < .8 * n.distance]
    if len(good) < 8: return None
    p = np.float32([k1[m.queryIdx].pt for m in good]); q = np.float32([k2[m.trainIdx].pt for m in good])
    M, ok = cv2.estimateAffinePartial2D(p, q, ransacReprojThreshold=5, maxIters=8000)
    if M is None or ok.sum() < 8: return None
    ok = ok.ravel() > 0; e = np.linalg.norm(p[ok] @ M[:, :2].T + M[:, 2] - q[ok], axis=1)
    return M, int(ok.sum()), len(good), float(np.median(e))

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('file'); ap.add_argument('part'); ap.add_argument('--cell', type=int); ap.add_argument('--out', required=True); a = ap.parse_args()
    cut = json.load(open(os.path.join(HERE, '../parts/cat-3/cut.json')))
    ref = cv2.imread(os.path.join(ROOT, 'docs/asset-requests/runner/refs/76-ref.png'), cv2.IMREAD_UNCHANGED); size = ref.shape[0]
    im = load(a.file)
    if a.cell is not None:
        h, w = im.shape[0] // 2, im.shape[1] // 2; im = im[(a.cell // 2) * h:][:h, (a.cell % 2) * w:][:, :w]
    mask = visible(a.part, cut, size) & ((ref[..., 3] > 200) * 255).astype(np.uint8)
    got = align(im, ref, mask)
    if not got: print('다시 받기: 닮은 점이 모자람'); sys.exit(1)
    M, n, total, err = got
    # 알파를 곱해 옮겨야 가장자리에 검은 테가 안 생긴다
    f = im.astype(np.float32); f[..., :3] *= f[..., 3:] / 255
    w = cv2.warpAffine(f, M, (size, size), flags=cv2.INTER_CUBIC); al = np.clip(w[..., 3:], 0, 255)
    w = np.dstack([np.clip(w[..., :3] * 255 / np.maximum(al, 1), 0, 255), al]).astype(np.uint8)
    cv2.imwrite(a.out, w)
    see = (mask > 0) & (w[..., 3] > 200)
    diff = np.abs(cv2.GaussianBlur(w, (0, 0), 3)[see][:, :3].astype(int) - cv2.GaussianBlur(ref, (0, 0), 3)[see][:, :3]).mean() if see.any() else 999
    cover = see.sum() / max(1, (mask > 0).sum())
    scale = float(np.hypot(M[0, 0], M[1, 0])); rot = float(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
    bad = err > 4 or diff > 28 or cover < .85
    print(json.dumps({'크기': round(scale, 3), '각도': round(rot, 2), '옮김': [round(float(v), 1) for v in M[:, 2]], '닮은 점': f'{n}/{total}', '어긋남px(1024)': round(err, 2), '색 차이': round(float(diff), 1), '덮음': round(float(cover), 3), '판정': '다시 받기' if bad else '사용 가능'}, ensure_ascii=False))
    sys.exit(1 if bad else 0)
