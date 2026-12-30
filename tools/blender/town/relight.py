# relight.py <구운 폴더> <새로 세운 폴더> — 간판 글자·작은 소품만 바꿨을 때 빛을 다시 굽지 않고 옮김. 면은 자리로 맞추고, 새로 생긴 면은 가까운 면의 빛을 빌림
import sys, shutil, numpy as np
A, B = sys.argv[1:3]; P, Q = np.load(A + '/geom.npz')['P'], np.load(B + '/geom.npz')['P']; L = np.load(A + '/light.npz'); key = lambda p: [q.tobytes() for q in np.round(p, 3).astype(np.float32).reshape(len(p), -1)]
D = {}
for i, k in enumerate(key(P)): D.setdefault(k, []).append(i)
at = {}; M = np.empty(len(Q), int); new = []
for j, k in enumerate(key(Q)):
    v = D.get(k); n = at.get(k, 0)
    if v: M[j] = v[min(n, len(v) - 1)]; at[k] = n + 1
    else: M[j] = -1; new.append(j)
c = P.mean(1); N = lambda p: np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); nP, nQ = N(P), N(Q[new]) if new else None
for i, j in enumerate(new): d = ((c - Q[j].mean(0)) ** 2).sum(1); f = (nP @ nQ[i]) > .3 * np.sqrt((nP ** 2).sum(1)) * np.linalg.norm(nQ[i]); M[j] = np.where(f, d, d + 4).argmin()
np.savez(B + '/light.npz', **{k: L[k][M] if L[k].shape[:1] == (len(P),) else L[k] for k in L.files})
for f in ('ground.npy', 'ground-raw.npy', 'sky.png'): shutil.copy(f'{A}/{f}', f'{B}/{f}')
if len(new) > len(Q) * .02: sys.exit(f'새 면이 너무 많음({len(new)}) — light 를 다시 구울 것')
print(f'면 {len(Q)} 가운데 새로 생긴 {len(new)} 면만 이웃 빛을 빌림')
