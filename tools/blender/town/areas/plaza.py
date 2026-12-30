# plaza.py — 선부광장(둘레 큰길 안쪽 전부): 잔디·산책길·바닥분수·나무·선부역 출입구
@props
def _():   # 3번 출구(임시)
    p = wp(971, 709); ry = -2.3; K, S = math.cos(ry), math.sin(ry); f = lambda a, b, c: (p[0] + a * K + c * S, b, p[1] - a * S + c * K); g.box(f(0, 2.4, 0), (2.7, .14, 4.2), ry, '#eef6e4', skip=''); [g.box(f(a, 0, 0), (.14, .8, 4.1), ry, '#d8cfe8') for a in (-1.25, 1.25)]; [g.glass.append(([f(a, .8, -1.95), f(a, .8, 1.95), f(a, 2.4, 1.95), f(a, 2.4, -1.95)], '#c4e8f4')) for a in (-1.25, 1.25)]; g.box(f(0, 2.54, 2.05), (2.6, .5, .1), ry, '#7fb52a', .8, skip=''); g.text = None; [sbx(*[f(a, 0, 0)[i] for i in (0, 2)], .2, 4.1, ry) for a in (-1.25, 1.25)]; g.light.append((f(0, 2.3, 0), (2, 3), None, (1, .95, .8), 5))
