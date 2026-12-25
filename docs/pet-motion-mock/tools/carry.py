#!/usr/bin/env python3
"""표시 옮기기: '가만히' 그림에 찍은 표시를 같은 단계의 표정 그림(happy · eat · sad · cheer)에 자동으로 옮긴다.
표시한 부위의 그림 조각을 돌리고 · 키우며 다른 그림에서 가장 닮은 자리를 찾는다. 닮은 정도(0~1)가 낮으면 사람이 본다.
marks.json(손으로 찍은 것) + fixes.json(손으로 고친 것) → rigs.json(엔진이 읽는 것)
실행: python3 tools/carry.py [--view 그림폴더]   (opencv-python-headless · numpy · Pillow)"""
import json, os, sys
from multiprocessing import Pool
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '../rigs'); PETS = os.path.join(HERE, '../../../public/assets/pets')
POSES = ['happy', 'eat', 'sad', 'cheer']; GOOD = .62
def load(name):
    a = cv2.imread(os.path.join(PETS, name + '.webp'), cv2.IMREAD_UNCHANGED).astype(np.float32); k = a[:, :, 3:] / 255
    return cv2.resize(a[:, :, :3] * k + np.float32([150, 150, 150]) * (1 - k), (256, 256), interpolation=cv2.INTER_AREA), cv2.resize(a[:, :, 3], (256, 256), interpolation=cv2.INTER_AREA)
def tube(p, r):
    m = np.zeros((256, 256), np.uint8); pts = np.float32(p).reshape(-1, 2) / 2; r = [r, r] if np.isscalar(r) else r
    for i in range(len(pts) - 1):
        for f in np.linspace(0, 1, 12):
            c = pts[i] + (pts[i + 1] - pts[i]) * f; t = (i + f) / (len(pts) - 1); cv2.circle(m, (int(c[0]), int(c[1])), int((r[0] + (r[1] - r[0]) * t) / 2), 255, -1)
    return m
def find(src, alpha, mask, dst, guess, reach):
    """guess: 512 좌표 2×3 행렬(대강의 자리). 돌려주는 값: (행렬, 닮은 정도)"""
    ys, xs = np.where((mask > 0) & (alpha > 40)); best = (-1, guess)
    if len(xs) < 40: return guess, 0
    c = np.float32([xs.mean(), ys.mean()]); m0 = ((mask > 0) & (alpha > 40)).astype(np.float32); s0 = np.hypot(guess[0, 0], guess[1, 0]); a0 = np.degrees(np.arctan2(guess[1, 0], guess[0, 0])); to = guess[:, :2] @ (c * 2) + guess[:, 2]; to = to / 2
    n = int(np.hypot(np.ptp(xs), np.ptp(ys)) * .62) + 4
    for rot in range(-24, 25, 6):
        for k in (.82, .91, 1, 1.1):
            A = cv2.getRotationMatrix2D((0, 0), -(a0 + rot), s0 * k); A[:, 2] = np.float32([n, n]) - A[:, :2] @ c
            t = cv2.warpAffine(src, A, (2 * n, 2 * n), borderValue=(150, 150, 150)); m = cv2.warpAffine(m0, A, (2 * n, 2 * n))
            pad = n + reach; big = cv2.copyMakeBorder(dst, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(150, 150, 150)); x, y = int(to[0]) + pad, int(to[1]) + pad
            x = min(max(x, pad), big.shape[1] - pad); y = min(max(y, pad), big.shape[0] - pad)
            win = big[y - pad:y + pad, x - pad:x + pad]; res = np.nan_to_num(cv2.matchTemplate(win, t, cv2.TM_CCOEFF_NORMED, mask=m), nan=-1, posinf=-1, neginf=-1); res[np.abs(res) > 1.01] = -1
            _, v, _, p = cv2.minMaxLoc(res); v -= abs(rot) * .0012 + abs(k - 1) * .06
            if v > best[0]:
                at = np.float32([x - 2 * pad + p[0] + n + pad - 0, y - 2 * pad + p[1] + n + pad]) - pad + 0
                at = np.float32([x - pad - pad + p[0] + n, y - pad - pad + p[1] + n]); M = np.zeros((2, 3)); M[:, :2] = A[:, :2]; M[:, 2] = at * 2 - A[:, :2] @ (c * 2); best = (v, M)
    return best[1], float(best[0])
def move(M, p): q = np.float32(p).reshape(-1, 2) @ M[:, :2].T + M[:, 2]; return [int(round(v)) for v in q.ravel()]
def carry(job):
    pet, f, pose, still, auto = job; src, al = load(f'{pet}-{f}'); dst, _ = load(f'{pet}-{f}-{pose}'); a, b = auto[f]['b'], auto[f'{f}-{pose}']['b']
    k = ((b[2] - b[0]) / (a[2] - a[0]) + 1) / 2; G = np.float64([[k, 0, b[0] - a[0] * k], [0, k, b[3] - a[3] * k]]); out = {'parts': []}; score = {}
    h = still['head']; hm = np.zeros((256, 256), np.uint8); cv2.ellipse(hm, (h[0] // 2, h[1] // 2), (int(h[2] / 2 * .9), int(h[3] / 2 * .9)), 0, 0, 360, 255, -1)
    HM, score['머리'] = find(src, al, hm, dst, G, 70); s = np.hypot(HM[0, 0], HM[1, 0]); out['head'] = move(HM, h[:2]) + [round(h[2] * s), round(h[3] * s)] + move(HM, h[4:])
    for i, p in enumerate(still['parts']):
        ear = p['k'] == 'ear'; M, v = find(src, al, tube(p['p'], p['r']), dst, HM if ear else G, 16 if ear else 34)
        if v < .4: M = HM if ear else G
        z = np.hypot(M[0, 0], M[1, 0]); q = dict(p); q['p'] = move(M, p['p']); q['r'] = [round(r * z) for r in p['r']] if isinstance(p['r'], list) else round(p['r'] * z); out['parts'].append(q); score[f"{i}{p['k']}"] = v
    if still.get('eyes'): out['_eyes'] = move(HM, [v for e in still['eyes'] for v in e[:2]]); out['_s'] = float(s)
    return pet, f, pose, out, score
def view(folder, rigs):
    for pet, r in rigs.items():
        for f in (x for x in r if x != 'mood'):
            row = []
            for pose, q in r[f].items():
                im = load(f'{pet}-{f}' + ('' if pose == 'still' else '-' + pose))[0]; im = cv2.resize(im, (440, 440)).astype(np.uint8); z = 440 / 512; pt = lambda x, y: (int(x * z), int(y * z))
                h = q['head']; cv2.ellipse(im, pt(h[0], h[1]), pt(h[2], h[3]), 0, 0, 360, (0, 0, 255), 1); cv2.circle(im, pt(h[4], h[5]), 5, (0, 0, 255), -1)
                for i, p in enumerate(q['parts']):
                    c = [(255, 0, 0), (0, 140, 0), (200, 0, 200), (0, 120, 255)][i % 4]; P = p['p']; rr = p['r'] if isinstance(p['r'], list) else [p['r']] * 2
                    for j in range(0, len(P) - 2, 2): cv2.line(im, pt(P[j], P[j + 1]), pt(P[j + 2], P[j + 3]), c, 2)
                    cv2.circle(im, pt(*P[:2]), 4, c, -1); cv2.circle(im, pt(*P[-2:]), int(rr[1] * z), c, 1)
                for e in q.get('eyes', []): cv2.ellipse(im, pt(e[0], e[1]), pt(e[2], e[3]), 0, 0, 360, (0, 0, 0), 1)
                for e in q.get('shut', []): cv2.drawMarker(im, pt(*e), (0, 0, 0), 0, 9)
                cv2.putText(im, f'{pet}-{f}-{pose}', (4, 14), 0, .45, (0, 0, 0)); row.append(im)
            cv2.imwrite(os.path.join(folder, f'carry-{pet}-{f}.png'), np.hstack(row))
if __name__ == '__main__':
    marks = json.load(open(f'{R}/marks.json')); fixes = json.load(open(f'{R}/fixes.json')) if os.path.exists(f'{R}/fixes.json') else {}; jobs = []
    for pet, r in marks.items():
        auto = json.load(open(f'{R}/auto/{pet}.json'))
        jobs += [(pet, f, pose, r[f]['still'], auto) for f in r if f != 'mood' for pose in POSES]
    rigs = {p: {'mood': r['mood'], **{f: {'still': json.loads(json.dumps(r[f]['still']))} for f in r if f != 'mood'}} for p, r in marks.items()}
    with Pool() as pool: done = pool.map(carry, jobs, 1)
    low = total = 0
    for pet, f, pose, q, score in done:
        eyes, s = q.pop('_eyes', None), q.pop('_s', 1); still = marks[pet][f]['still']; bad = {k: round(v, 2) for k, v in score.items() if v < GOOD}; low += len(bad); total += len(score)
        fix = fixes.get(f'{pet}-{f}-{pose}', {}); shut = fixes.get(f'{pet}-{f}-happy', {}).get('shut') or None
        if 'head' in fix: q['head'] = fix['head']
        for i, p in fix.get('parts', {}).items(): q['parts'][int(i)].update(p)
        if eyes and pose == 'happy': rigs[pet][f]['still']['shut'] = shut or [eyes[:2], eyes[2:]]
        if 'eyes' in fix and shut: q['eyes'] = fix['eyes']; q['shut'] = shut
        rigs[pet][f][pose] = q; print(f'{pet}-{f}-{pose}', '확인할 곳:' if bad else '좋음', bad or '')
    json.dump(rigs, open(f'{R}/rigs.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(f'부위 {total}곳 중 닮은 정도 {GOOD} 아래 {low}곳 · 설정 {os.path.getsize(f"{R}/rigs.json")/1024:.1f}KB')
    if '--view' in sys.argv: view(sys.argv[sys.argv.index('--view') + 1], rigs)
