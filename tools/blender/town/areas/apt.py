# apt.py — 아파트 단지(11~15단지와 큰길 건너 둘레 아파트)
gates = unary_union([Point(wp(x, y)).buffer(1.7) for k, x, y in PT if k == 'lift_gate'] + [small.buffer(.25), rd.buffer(.1)])
def border(pts, off=0): return LineString([wp(*p) for p in pts]).difference(gates).difference(BLD.buffer(.35))
@props
def _():   # 단지 담장: 13단지(북쪽), 12단지(남쪽), 14단지(동쪽). 어귀는 비움
    netfence(border([(1318, 742), (1312, 866)])); netfence(border([(1312, 884), (1436, 890)])); netfence(border([(1381, 1071), (1340, 1126)])); netfence(border([(1451, 905), (1449, 958), (1428, 990)])); netfence(border([(1300, 1040), (1240, 1037)]))
    gate(*wp(1430, 872.5), -1.5); gate(*wp(1327, 1025), -1.45); gate(*wp(1444, 951.5), 1.3)
@late
def _():   # 화단·빈 땅: 나무와 덤불
    r = random.Random(9)
    for zone, n, kd in ((beds.intersection(sbox(18, -14, 62, 34)), 60, 'b'), (green.intersection(sbox(-40, -40, 60, 30)), 34, 't'), (inapt.intersection(sbox(18, -14, 62, 34)).buffer(-.8), 9, 't')):
        if zone.is_empty: continue
        x0, z0, x1, z1 = zone.bounds; k = 0
        for _ in range(4000):
            if k >= n: break
            p = (r.uniform(x0, x1), r.uniform(z0, z1))
            if not zone.contains(Point(p)) or BLD.distance(Point(p)) < (.5 if kd == 'b' else 1.0) or not clear(p, .8 if kd == 'b' else 1.6) or rd.distance(Point(p)) < .3: continue
            g.far = not HERO(*p); k += 1; USED.append(p)
            if kd == 'b' and k % 4: g.bush(*p, r.uniform(.26, .4), r.uniform(.35, .55), k, (1, 1, 1)); solid('c', *p, .24)
            elif kd == 'b' or k % 3: g.tree(*p, r.uniform(.75, 1.05), r.choice(['leaf', 'leaf', 'fall']), k, (1, 1, 1)); solid('c', *p, .13)
            else: g.pine(*p, r.uniform(1, 1.4), k); solid('c', *p, .13)
    g.far = False
