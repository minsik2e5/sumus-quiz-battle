"""새 분위기(LOOK=dusk): 해 진 직후의 남색 하늘과 주황 가로등, 진짜 같은 재질. LOOK 이 없으면 아무것도 안 바꿈(예전 보랏빛 동네)
나뭇잎·바늘잎·자동차·유리를 이름(x_leaf x_pine x_car x_glass)으로 갈라 두어, export.py 가 잎을 뿌리고 pack.py 가 번들거리는 곳을 적음"""
import os, colorsys; import numpy as np
DUSK = os.environ.get('LOOK') == 'dusk'
XC = ('x_leaf', 'x_pine', 'x_car', 'x_glass'); FLATS = ('flat',) + XC   # 무늬 없이 색만 쓰는 조각
SKY = [(0, .95, .50, .26), (.05, .80, .46, .36), (.15, .34, .32, .50), (.38, .095, .155, .40), (1, .026, .055, .20)]   # 하늘 띠: (높이, 색). 엔진의 DUSK 하늘과 짝
AMB, MOON, LAMP, SHOP, EMIT = 1.3, .35, 1250, 4.2, 2.6; LAMPC = (1, .58, .25)
def leafc(c):   # 파스텔 점토 색 → 진짜 잎 색
    h, s, v = colorsys.rgb_to_hsv(*[min(1, max(0, q)) ** (1 / 2.2) for q in c])
    if .2 < h < .6: h, s, v = .235 + (h - .3) * .12, .60, v * .74
    elif h < .2 or h > .93: s, v, h = min(1, s * 1.12), v * .84, (h * .92 + .004) % 1
    else: s, v = min(1, s * 1.05), v * .8
    return tuple(q ** 2.2 for q in colorsys.hsv_to_rgb(h % 1, s, v))
def tag(G, LEAFY, lin):
    glass = lin('#34406e'); mesh, puff, pine, car = G.mesh, G.puff, G.pine, G.car
    def paint(s, i, n):
        for j in range(i, len(s.C)):
            if s.E[j] < .5 and (s.C[j] == 'w_plain0' or n == 'x_leaf' and s.C[j] == 'flat'): s.C[j] = n; s.T[j] = leafc(s.T[j])
    def mesh2(s, V, F, tint, em=0, smooth=True, cell='flat', scale=0, M=None, tints=None):
        i = len(s.C); r = mesh(s, V, F, tint, em, smooth, cell, scale, M, tints)
        if cell in LEAFY and em < .5 and cell != 't_west_petal': paint(s, i, 'x_pine' if 'pine' in cell else 'x_leaf')
        return r
    def puff2(s, *a, **k): i = len(s.C); r = puff(s, *a, **k); paint(s, i, 'x_leaf'); return r
    def pine2(s, *a, **k): i = len(s.C); r = pine(s, *a, **k); paint(s, i, 'x_pine'); return r
    def car2(s, *a, **k): i = len(s.C); r = car(s, *a, **k); shine(s, i); return r
    def shine(s, i):   # i 번째부터 쌓은 면을 자동차 몸과 유리로
        for j in range(i, len(s.C)):
            if s.C[j] != 'flat' or s.E[j] > .05: continue
            t = s.T[j]
            if max(abs(p - q) for p, q in zip(t, glass)) < .01: s.C[j] = 'x_glass'; s.T[j] = (.012, .015, .022)
            elif sum(t) > .09: s.C[j] = 'x_car'
    G.mesh, G.puff, G.pine, G.car, G.shine, G.leafy = mesh2, puff2, pine2, car2, shine, paint
