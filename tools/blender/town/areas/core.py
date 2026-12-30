# core.py — 병원 사거리 ~ 썸어스 학원 앞 사거리 (main 방)
U3 = dirv(H, wp(1074, 1047)); AC = wp(1363, 1019); at7 = lambda t, o: wp(1492 - 58 * t + .561 * o, 1074 - 39 * t - .828 * o)
bed = unary_union([Polygon([at7(0, o), at7(t, o), at7(t, e), at7(0, e)]) for o, e, t in ((15, 40, 1), (-15, -44, .66))]).difference(side).difference(rd).difference(BLD.buffer(.4))
NOROW.extend([Point(AC[0] + 3, AC[1] + .5).buffer(8.2).intersection(Point(AC[0] + 2, AC[1] - 1).buffer(6.4)), LineString([A, PP(A, U2, 9.5, 2)]).buffer(2.4)])   # 학원 간판을 안 가리게
@ground
def _(): PUT('g_fall', bed)
@late
def _paint():
    TXT = [('천천히', PR(H, U1, 8.4, .44), 1, .6, 1.6), ('천천히', PR(H, U1, 13.4, -.44), -1, .6, 1.6), ('천천히', PR(H, U3, 8.6, -.44), -1, .6, 1.6), ('30', PR(H, U1, 10.4, -1.13), -1, .48, 1.15), ('30', PR(H, U1, 11.6, 1.13), 1, .48, 1.15), ('30', PR(A, U2, 7.9, -.44), -1, .5, 1.2), ('30', PR(A, U2, 7.2, 1.13), 1, .48, 1.15)]
    for t, (p, v), k, w, h in TXT:
        for q, c in pave_text(t, p[0], p[1], yaw((v[0] * k, v[1] * k)) - math.pi / 2, w, h, WHITE, Y): quadp('paint', q, c)
    for a, u, t, o, s in ((H, U1, 15.6, .45, 1), (H, U1, 15.6, 1.12, 1), (H, U1, 7.6, -.45, -1), (H, U1, 7.6, -1.12, -1), (A, U2, 5.9, -.45, -1), (A, U2, 5.9, -1.12, -1), (H, U3, 6.6, -.45, -1), (H, U3, 6.6, -1.12, -1)): (lambda q: arrow(q[0], (q[1][0] * s, q[1][1] * s)))(PR(a, u, t, o))
    for p in (PR(H, U1, 13.2, .44)[0], PR(H, U1, 11.9, -.44)[0], PR(A, U2, 5.4, .44)[0], PP(H, (0.03, -1), 6.6, -.5), PP(A, dirv(A, wp(1371, 1058)), 4, .1)):   # 맨홀
        y = Y - .003 if big.contains(Point(p)) else .01; lay('paint', Point(p).buffer(.24), y, '#6a6872'); lay('paint', Point(p).buffer(.2), y + .003, '#4c4a56'); [lay('paint', sbox(p[0] - .13, p[1] + k * .07 - .012, p[0] + .13, p[1] + k * .07 + .012), y + .006, '#7c7a86') for k in (-1, 0, 1)]
def center(l, a, b):   # 가운데 막대: 횡단보도 사이는 못 건넘(진짜 거리처럼)
    s = LineString([l.interpolate(t) for t in np.linspace(a, b, 24)]).simplify(.02); s = s.difference(zc.buffer(.1)).difference(small.buffer(.3))
    for q in getattr(s, 'geoms', [s]): c = list(q.coords); [rail(p, r) for p, r in zip(c, c[1:]) if math.hypot(p[0] - r[0], p[1] - r[1]) > .5]
@props
def _():
    # 신호등: 두 사거리 모퉁이
    for J, u, t, s in ((A, U1, -2.9, 1), (A, U2, 2.9, -1), (H, U1, 2.9, 1), (H, dirv(H, wp(1074, 1047)), 2.9, -1), (H, (.03, -1), 2.9, 1)):
        p = PP(J, u, t, s * (HW + .32)); (free(p, .15)) and signal(p[0], p[1], nU(u, -s), (u[0] * (1 if t > 0 else -1), u[1] * (1 if t > 0 else -1)))
    hl = LineString([H, A]); center(hl, 3.9, hl.length - 3.6); w2 = LineString([H, wp(1266, 953), wp(1088, 1040)]); center(w2, 4.4, 12.5)
    # 학원 앞: 화단·낮은 울타리·포장마차·배너·호두과자 매대
    for o, t0, t1, gap in ((15, .02, .97, .52), (-15, .02, .62, .3)):
        for a, b in ((t0, gap - .055), (gap + .055, t1)): p, q = at7(a, o * 1.02), at7(b, o * 1.02); seg = LineString([p, q]).difference(rd.buffer(.15)).difference(BLD.buffer(.4)); [fence_low(s.coords[0], s.coords[-1]) for s in getattr(seg, 'geoms', [seg]) if s.length > .5]
    r = random.Random(3)
    for i in range(16):
        for _ in range(40):
            t, o = r.random(), r.uniform(18, 39) if i < 10 else -r.uniform(18, 42); p = at7(t, o)
            if bed.buffer(-.35).contains(Point(p)) and clear(p, 1.15): (g.pine(*p, r.uniform(.95, 1.35), i) if i % 3 else g.bush(*p, .42, .55, i, (1, 1, 1))); solid('c', *p, .12 if i % 3 else .32); USED.append(p); break
    ta = wp(1421, 1047); tent(ta[0] + .1, ta[1] - .1, -yaw(U2) * 0 + math.atan2(-U2[1], U2[0]) + math.pi)
    kp = PP(A, U1, -4.4, -HW - 1.0); kiosk(kp[0], kp[1], math.atan2(-U1[1], U1[0]))
    xb = (lambda c: (c[0] + (wp(1392, 1022)[0] - c[0]) * 1.3, c[1] + (wp(1392, 1022)[1] - c[1]) * 1.3))(AC); xbanner(44.22, 13.72, .98)
    # 이름판·보호구역 판
    nameplate(*PP(A, U1, -4.9, -HW - .3), U1, 'm_pl0', 1.6) if clear(PP(A, U1, -4.9, -HW - .3), .8) else None; q = PP(H, (.03, -1), 4.6, -HW - .3); clear(q, .7) and nameplate(*q, (0, -1), 'm_pl1', 2.0); q = PP(H, U1, 7.4, HW + .3); clear(q, .6) and nameplate(*q, (-U1[0], -U1[1]), 'm_pl3', 1.6, 2.9)
    # 전봇대와 전깃줄
    UT = [utility(*p) for p in (PP(A, dirv(A, wp(1371, 1058)), 7.9, 1.35), PP(A, dirv(A, wp(1371, 1058)), 14.2, 1.4), wp(1330, 1040), wp(1309, 978), wp(1228, 936))]; [wires(a, b) for a, b in ((UT[0], UT[1]), (UT[1], UT[2]), (UT[2], UT[3]))]; wires(UT[0], (AC[0] + 1.2, 4.4, AC[1] + 1.6), 2, .2)
    # 서 있는 차와 오토바이: 옆길 가장자리
    S1 = dirv(A, wp(1371, 1058)); CARS = [(*PP(A, S1, 6.4, -.72), yaw(S1), '#eef0f4', 0), (*PP(A, S1, 9.0, -.72), yaw(S1), '#3a4456', 1), (*wp(1262, 1031.5), 0, '#c8ccd4', 0), (*wp(1346, 876.5), -.03, '#f2f3f6', 1), (*wp(1364, 877.5), -.03, '#b23a48', 0), (*wp(1385, 878.5), 3.11, '#2f3440', 0), (*wp(1440, 925), 1.5, '#dfe2e8', 0), (*PP(H, U1, 11.6, 1.16), yaw(U1), '#f4f5f8', 1)]
    for x, z, ry, c, k in CARS: y = LOW if big.contains(Point(x, z)) else 0; g.car(x, z, ry, c, y, int(k)); sbx(x, z, 2.0, .92, ry)
    for p, ry, c in ((PP(A, S1, 4.3, 1.62), .6, '#d8342c'), (PP(A, S1, 4.8, 1.72), .75, '#2f6fc0'), (PP(H, U1, 13.4, HW + .5), 1.2, '#e8b43a')): (BLD.distance(Point(p)) > .3) and (g.scooter(*p, ry, c), sbx(*p, .8, .3, ry))
    [bin_bags(*p, 5, i) for i, p in enumerate((PP(A, S1, 6.0, 1.5), wp(1312, 981), wp(1232, 938))) if BLD.distance(Point(p)) > .3]
    tb((1245, 908), 1258, 911, 1.6, 1.5, 1.7, '#d6d2ca'); tb((1245, 908), 1240, 924, 3, 1.2, .8, '#cfe0e8'); tb((973, 978), 976, 978, 3.6, 1.8, 1.4, '#c3cad4'); tb((967, 946), 968, 946, 3.2, 1.8, 1.4, '#c3cad4'); tb((1053, 913), 1052, 913, 2.4, 2, 1.1, '#cfcac0'); tower(1206, 951, .85, 7.7, '#dcd6c8', '#c9c2b2'); tower(1386, 962, .5, 8.7, '#f3f4ef', '#e6e8e2')
    p = wp(1412, 963); h = top(1402, 965); g.lathe((p[0], h, p[1]), [(.5, 0), (.44, .3), (.0, 2.6)], 8, '#ec7a34'); [g.box((p[0], h + y, p[1]), s, 0, '#fff4d8', 1.3, skip='') for s, y in (((.07, .8, .07), 2.5), ((.42, .07, .07), 2.95))]
    p = wp(1351, 937); GHT = 1.65 + 1.12 * 2 + .3; [g.box((p[0] + a, 0, p[1]), (.2, GHT, .2), 0, '#d8283a', skip='') or solid('c', p[0] + a, p[1], .12) for a in (-1.7, 0, 1.7)]; [g.box((p[0], y, p[1]), (3.6, .2, .2), 0, '#d8283a', skip='') for y in (1.5, 2.65, GHT - .1)]; [g.tube((p[0] + s * .05, 2.75, p[1]), (p[0] + s * 1.65, 1.6, p[1]), .08, .08, 6, '#d8283a') for s in (-1, 1)]
    for at, hh2, w, c in (((1186, 1025), .75, 1.5, '#4a4652'), ((946, 1071), .95, 2.1, '#5f4a52')): p = wp(*at); y = top(*at); k = .45; q = [(p[0] + a * w * 1.25 * math.cos(k) + b * w * math.sin(k), y, p[1] - a * w * 1.25 * math.sin(k) + b * w * math.cos(k)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; [g.face([q[i], q[(i + 1) % 4], (p[0], y + hh2, p[1])], tint=c) for i in range(4)]
