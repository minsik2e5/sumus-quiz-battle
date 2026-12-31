"""겹친 판 찾기·떼기: 같은 평면에서 같은 쪽을 보는 두 판이 겹치면 폰이 어느 것을 앞에 그릴지 못 정해 반짝인다.
split(P, tri, C, T, ...) → 옮긴 P 와 남길 판. street.py 가 세운 뒤에 부르고, 따로 세어 보려면  python coplanar.py <geom.npz>"""
import sys, collections, numpy as np
from shapely.geometry import Polygon
from shapely.strtree import STRtree
EPS, GAP = .003, .0055   # 이보다 가까우면 같은 평면 · 떼어 놓는 틈(자리 눈금 1/512 의 세 칸쯤)


def pairs(P, tri, C, T, amin=.004):
    """겹친 쌍 [(i, j, 겹친 넓이)]. 그림도 색도 같은 두 판은 겹쳐도 안 보이므로 뺌"""
    P = P.astype(float); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); l = np.linalg.norm(n, axis=1); z = l < 1e-7; n[z] = np.cross(P[z][:, 2] - P[z][:, 1], P[z][:, 3] - P[z][:, 1]); l = np.linalg.norm(n, axis=1); ok = (l > 1e-6) & (l * np.where(tri, .5, 1) > amin); n[ok] /= l[ok][:, None]; d = (n * P[:, 0]).sum(1); w = np.flatnonzero(ok); out = []; seen = set()
    for sh in (0, .5):   # 칸 경계에 걸친 쌍도 잡히게 반 칸 밀어 한 번 더
        K = np.concatenate([np.floor(n[w] * 40 + sh + .25), np.floor(d[w][:, None] * 60 + sh)], 1).astype(np.int64); u, inv = np.unique(K, axis=0, return_inverse=True); inv = inv.ravel(); o = np.argsort(inv, kind='stable'); at = np.searchsorted(inv[o], np.arange(len(u) + 1))
        for k in np.flatnonzero(np.diff(at) > 1):
            L = w[o[at[k]:at[k + 1]]]; a = int(np.argmax(np.abs(n[L[0]]))); ax = [q for q in range(3) if q != a]; pol = [Polygon(P[i][:3 if tri[i] else 4][:, ax]) for i in L]; pol = [q if q.is_valid else q.buffer(0) for q in pol]; t = STRtree(pol); A, B = t.query(pol, 'intersects')
            for x, y in zip(A, B):
                if x >= y: continue
                i, j = int(L[x]), int(L[y])
                if abs(d[i] - d[j]) > EPS or n[i] @ n[j] < .9995 or (i, j) in seen or (C[i] == C[j] and np.abs(T[i] - T[j]).max() < .03): continue
                s = pol[x].intersection(pol[y]).area
                if s > .003 and s > .08 * min(pol[x].area, pol[y].area): seen.add((i, j)); out.append((i, j, s))
    return out, n, l * np.where(tri, .5, 1)


def split(P, tri, C, T, flat):
    """작은 판(그림 있는 판 먼저)을 보는 쪽으로 GAP 씩 내밂. 똑같은 자리의 민무늬 판은 뺌. flat = 민무늬 조각 표시(면마다)"""
    P = P.copy(); keep = np.ones(len(P), bool); first = None
    for turn in range(14):
        L, n, ar = pairs(P, tri, C, T); L = [q for q in L if keep[q[0]] and keep[q[1]]]
        if first is None: first = len(L)
        if not L: break
        up = np.zeros(len(P)); key = lambda i: (round(float(ar[i]), 3), bool(flat[i]), i)   # 넓은 것이 아래, 같은 넓이면 민무늬가 아래
        for i, j, s in L:
            lo, hi = (i, j) if key(i) > key(j) else (j, i)
            if turn == 0 and flat[lo] and s > .985 * ar[lo] and s > .985 * ar[hi]: keep[lo] = 0; continue
            up[hi] = GAP
        P += (n * up[:, None])[:, None, :].astype(P.dtype)
    left = len([q for q in pairs(P[keep], tri[keep], C[keep], T[keep])[0]]); print('겹친 판', first, '쌍 → 뗀 뒤', left, '· 뺀 판', int((~keep).sum())); return P, keep, left


if __name__ == '__main__':
    z = np.load(sys.argv[1], allow_pickle=True); L = pairs(z['P'], z['tri'], z['C'], z['T'])[0]; nm = z['names']; g = collections.Counter(' + '.join(sorted((str(nm[z['C'][i]]), str(nm[z['C'][j]])))) for i, j, _ in L); print('판', len(z['P']), '겹친 쌍', len(L)); [print(v, k) for k, v in g.most_common(20)]
