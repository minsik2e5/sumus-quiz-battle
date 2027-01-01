"""부딪히면 흔들리는 가벼운 물건(고깔·입간판)을 굽는 자료에서 골라 냄 → town.json 의 sway.  python sway.py <일거리 폴더> [town.json …]  (town.json 을 주면 그 파일의 sway 만 새로 적음)
한 줄 = [종류(0 고깔 · 1 입간판 · 2 큰 배너), x, z, 너비, 두께, 높이, 앞이 보는 쪽(라디안)]. 막는 자리는 그대로이고 그림만 흔들림(public/town-sway.js)"""
import sys, json, math; import numpy as np

def find(Z, J):
    P, C, T, N = Z['P'], Z['C'], Z['T'], [str(n) for n in Z['names']]; mid = P.mean(1); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); A = np.linalg.norm(np.cross(P[:, 2] - P[:, 0], P[:, 3] - P[:, 1]), axis=1) / 2; out = []
    dots = []   # 둥근 막는 자리의 가운데와 반지름
    for k, q in J['solids']:
        if k == 'c' and q: a = np.array(q); dots.append((*((a.min(0) + a.max(0)) / 2), (a[:, 0].max() - a[:, 0].min()) / 2))
    D = np.array(dots)
    face = np.array([c.startswith('m_west_menu') or c in ('m_post0', 'm_post2', 'm_ban') for c in N])[C] & (np.abs(n[:, 1]) < .3) & (P[:, :, 1].min(1) < .12)
    seen = set()
    for i in np.where(face)[0]:   # 글·그림이 있는 앞면 → 그 물건
        d = np.hypot(D[:, 0] - mid[i, 0], D[:, 1] - mid[i, 2]); j = int(d.argmin())
        if d[j] > .12 or j in seen: continue
        seen.add(j); p = P[i]; w = max(np.hypot(*(p[a] - p[b])[[0, 2]]) for a in range(4) for b in range(a)); h = float(p[:, 1].max()); back = np.hypot(mid[:, 0] - D[j, 0], mid[:, 2] - D[j, 1]) < .2
        t = 2 * abs((mid[i, 0] - D[j, 0]) * n[i, 0] + (mid[i, 2] - D[j, 1]) * n[i, 2]); big = N[C[i]] == 'm_ban'; out.append([2 if big else 1, float(D[j, 0]), float(D[j, 1]), float(w), max(.42 if big else .06, float(t)), h, math.atan2(n[i, 0], n[i, 2])])
    for x, z, r in dots:   # 고깔: 반지름 .06 이고 높이 .64, 빨강과 하양
        if abs(r - .06) > .006: continue
        m = np.hypot(mid[:, 0] - x, mid[:, 2] - z) < .1; m &= mid[:, 1] < 1
        if m.sum() > 12 and abs(P[m][:, :, 1].max() - .64) < .02: out.append([0, x, z, .2, .2, .64, 0])
    return [[q[0]] + [round(float(v), 3) for v in q[1:]] for q in sorted(out)]

if __name__ == '__main__':
    W = sys.argv[1]; L = find(np.load(W + '/geom.npz'), json.load(open(W + '/lights.json'))); print('흔들리는 것', len(L), {k: sum(q[0] == i for q in L) for i, k in enumerate(('고깔', '입간판', '배너'))})
    for p in sys.argv[2:]: M = json.load(open(p)); M['sway'] = L; json.dump(M, open(p, 'w'), separators=(',', ':'), ensure_ascii=False); print('적음', p)
    if len(sys.argv) < 3: [print(q) for q in L]
