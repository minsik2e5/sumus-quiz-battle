#!/usr/bin/env python3
"""표시를 다른 단계 · 비슷한 몸의 펫에 옮겨 쓸 수 있나: 손으로 찍은 나비 표시와 비교해 몇 px(512 기준) 어긋나는지 잰다."""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2, carry as C
M = json.load(open(f'{C.R}/marks.json')); A = lambda p: json.load(open(f'{C.R}/auto/{p}.json'))
def run(p, f, q, g, truth):
    st = M[p][f]['still']; a, b = A(p)[f]['b'], A(q)[g]['b']; kx, ky = (b[2] - b[0]) / (a[2] - a[0]), (b[3] - b[1]) / (a[3] - a[1])
    G = np.float64([[kx, 0, b[0] - a[0] * kx], [0, ky, b[3] - a[3] * ky]]); src, al = C.load(f'{p}-{f}'); dst, _ = C.load(f'{q}-{g}'); k = (kx + ky) / 2; g0 = np.float64([[k, 0, b[0] - a[0] * k], [0, k, b[3] - a[3] * k]])
    h = st['head']; hm = np.zeros((256, 256), np.uint8); cv2.ellipse(hm, (h[0] // 2, h[1] // 2), (int(h[2] * .45), int(h[3] * .45)), 0, 0, 360, 255, -1); HM, v = C.find(src, al, hm, dst, g0, 70); t = truth['head']
    err = lambda m, x, y: float(np.hypot(*(np.float32(m) - np.float32([x, y])).T).mean())
    line = [f'{p}-{f} → {q}-{g}', f'머리: 상자만 {err([C.move(G, h[:2])], *t[:2]):.0f} / 그림 찾기 {err([C.move(HM, h[:2])], *t[:2]):.0f} (닮음 {v:.2f})']
    for i, (s, u) in enumerate(zip(st['parts'], truth['parts'])):
        P = np.float32(u['p']).reshape(-1, 2)[[0, -1]]; q1 = np.float32(C.move(G, s['p'])).reshape(-1, 2)[[0, -1]]; X, w = C.find(src, al, C.tube(s['p'], s['r']), dst, HM if s['k'] == 'ear' else g0, 34); q2 = np.float32(C.move(X, s['p'])).reshape(-1, 2)[[0, -1]]
        line.append(f"{s['k']}: {np.hypot(*(q1 - P).T).mean():.0f} / {np.hypot(*(q2 - P).T).mean():.0f} ({w:.2f})")
    print(' · '.join(line))
for f, g in (('1', '2'), ('2', '3'), ('3', '2')): run('cat', f, 'cat', g, M['cat'][g]['still'])
# 비슷한 몸(네 발 · 앉은 자세): 눈으로 읽은 자리와 비교
fox3 = {'head': [365, 130], 'parts': [{'p': [150, 330, 110, 95]}, {'p': [317, 110, 258, 33]}, {'p': [396, 85, 369, 27]}]}
run('cat', '3', 'fox', '3', fox3)
