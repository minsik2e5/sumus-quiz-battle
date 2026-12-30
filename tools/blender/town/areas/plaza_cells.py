# plaza_cells.py — 선부광장 조각. cells.py 가 이어서 부름(box·cyl·ball·text·mat·shot 을 그대로 씀)
# t_plaza_* 는 흰빛에 가까운 되풀이 무늬: 색은 plaza.py 가 tint 로 입힘(한 장으로 초록·단풍·분홍 나무를 다 만듦)
def _wrap(R, w, h, n, f, m=.2):   # 가장자리에 걸친 것은 반대쪽에도
    for _ in range(n):
        x, z = R.random() * w, R.random() * h; k = f(x, z)
        for dx in (-w, 0, w):
            for dz in (-h, 0, h):
                if -m < x + dx < w + m and -m < z + dz < h + m: k(x + dx, z + dz)
def _ell(rx, ry, rz, nu=14, nv=8):   # 납작한 알 모양 한 벌
    me = bpy.data.meshes.new('e'); V = [(0, 0, rz)] + [(rx * math.sin(j / nv * math.pi) * math.cos(i / nu * 2 * math.pi), ry * math.sin(j / nv * math.pi) * math.sin(i / nu * 2 * math.pi), rz * math.cos(j / nv * math.pi)) for j in range(1, nv) for i in range(nu)] + [(0, 0, -rz)]
    F = [(0, 1 + i, 1 + (i + 1) % nu) for i in range(nu)] + [(1 + j * nu + i, 1 + (j + 1) * nu + i, 1 + (j + 1) * nu + (i + 1) % nu, 1 + j * nu + (i + 1) % nu) for j in range(nv - 2) for i in range(nu)] + [(len(V) - 1, 1 + (nv - 2) * nu + (i + 1) % nu, 1 + (nv - 2) * nu + i) for i in range(nu)]; me.from_pydata(V, [], F); return me
def pl_leaf(name):   # 말랑한 잎: 통통한 잎이 비늘처럼 겹침
    R = random.Random(5); w = h = 1.2; box(-.4, .12, -.4, w + .8, .1, h + .8, mat((.55, .55, .55), .9, .45)); me = _ell(.046, .017, .074)
    def f(x, z):
        d = R.random(); v = .66 + .14 * (1 - d) + R.uniform(-.03, .05); m = mat(tuple(round(q * v, 2) for q in (1.02, 1.0, .93)), .62); rot = (R.uniform(-.3, .05), R.uniform(-1.0, 1.0) + (math.pi if R.random() < .2 else 0), R.uniform(-.35, .35)); s = R.uniform(.8, 1.25)
        return lambda a, b: obj(me.copy(), m, (a, .03 + d * .05, b), rot, True).__setattr__('scale', (s, s, s))
    _wrap(R, w, h, 620, f, .14); shot(name, w, h, 213.33)
def pl_pine(name):   # 솔잎 뭉치: 짧고 통통한 바늘이 둥글게 퍼짐
    R = random.Random(8); w = h = 1.0; box(-.4, .14, -.4, w + .8, .1, h + .8, mat((.52, .53, .53), .9, .4)); ndl = _ell(.0085, .0085, .055, 6, 5)
    def f(x, z):
        d = R.random(); v = .62 + .18 * (1 - d) + R.uniform(-.03, .05); m = mat(tuple(round(q * v, 2) for q in (.95, 1.0, .92)), .6); o0 = R.random() * 6
        def k(a, b):
            for i in range(15): t = o0 + i / 15 * 2 * math.pi; ph = .5 if i % 2 else 1.1; obj(ndl.copy(), m, (a + math.sin(t) * .045 * math.sin(ph), .03 + d * .09 - math.cos(ph) * .03, b + math.cos(t) * .045 * math.sin(ph)), (-(math.pi / 2 - ph) * math.cos(t) * .8, t, 0), True)
        return k
    _wrap(R, w, h, 190, f, .12); shot(name, w, h, 220)
def pl_lawn(name):   # 마른 잔디: 짧고 통통한 풀잎이 누움
    R = random.Random(3); w = h = 1.2; box(-.4, .10, -.4, w + .8, .1, h + .8, mat((.55, .55, .54), .9, .35)); me = _ell(.011, .009, .075, 6, 5)
    def f(x, z): v = R.uniform(.62, .86); m = mat(tuple(round(q * v, 2) for q in (1.02, 1.0, .92)), .8); rot = (R.uniform(-.5, .1), R.uniform(-.9, .9), 0); y = R.uniform(.02, .08); return lambda a, b: obj(me.copy(), m, (a, y, b), rot, True)
    _wrap(R, w, h, 900, f, .12); shot(name, w, h, 213.33)
def pl_giwa(name):   # 기와: 수키와·암키와가 번갈아
    w = h = .84; n = 6; k = w / n; box(-.2, .07, -.2, w + .4, .1, h + .4, mat((.34, .34, .37), .8))
    for i in range(-1, n + 1):
        for j in range(-1, 5):
            t = .60 + ((i * 5 + j * 3) % 4) * .035; m = mat((round(t, 2), round(t, 2), round(t * 1.04, 2)), .55); o = cyl((i + .5) * k, .055 - .008, j * h / 4, k * .30, h / 4 + .02, m, k * .27, 'z', 18); o.data.shade_smooth()
        [box(i * k - k * .25, .058 - .01 * (j % 1), j * h / 4, k * .5, .02, h / 4 - .012, mat((.46, .46, .50), .7), .006) for j in range(-1, 5)]
    shot(name, w, h, 230)
# ── 판·간판 ──
def pl_station(name, n):   # 선부역 출입구 번호판: 서해선 연두 줄
    w, h = 2.2, .46; box(0, 0, 0, w, .05, h, '#23304a', .015); box(0, -.004, 0, w, .03, .055, mat('#8fc31f', .5, .4), .004); cyl(.27, -.012, h / 2 + .02, .155, .02, mat('#8fc31f', .4, .5), ax='y', n=40); text(str(n), .27, -.022, h / 2 + .02, .2, .22, mat('#ffffff', .4, .9), 'Pretendard-ExtraBold', .006, .001)
    text('선부역', 1.02, -.008, h / 2 + .02, .84, .27, mat('#ffffff', .4, .8), 'Pretendard-ExtraBold', .006, .001); text('Seonbu', 1.78, -.008, h / 2 + .07, .56, .13, mat('#dfe8f4', .4, .6), 'Pretendard-ExtraBold', .005, 0); text('Station', 1.78, -.008, h / 2 - .08, .44, .1, mat('#a9b8cf', .4, .5), 'Pretendard-ExtraBold', .005, 0); shot(name, w, h, 190, [(0, 0, w, h)])
def pl_clock(name):   # 막차 10분 전
    w = 1.3; c = w / 2; box(-.1, .08, -.1, w + .2, .1, w + .2, '#e8b48a'); cyl(c, 0, c, .64, .06, '#5a3b2c', ax='y', n=64); cyl(c, -.012, c, .575, .05, mat('#ffe2a0', .6, .42), ax='y', n=64)
    for i in range(12):
        a = i / 12 * 2 * math.pi; b = i % 3 == 0; L = .11 if b else .06; o = box(c - (.022 if b else .011), -.022, c - L / 2, .044 if b else .022, .02, L, '#4a3428', .006); r = .535 - L / 2; o.location = (c + math.sin(a) * r, -.022, c + math.cos(a) * r); o.rotation_euler = (0, a, 0)
        for v in o.data.vertices: v.co.z -= L / 2
    for a, L, t in ((-math.pi / 3, .40, .034), (-math.pi / 180 * 5, .27, .05)):   # 분침 50분, 시침 11시 50분
        o = box(0, 0, 0, t, .02, L, '#33241c', .008); o.location = (c, -.03, c); o.rotation_euler = (0, a, 0)
    cyl(c, -.045, c, .05, .02, '#c98a2c', ax='y', n=24); shot(name, w, w, 200, [(.07, .07, w - .14, w - .14)])
def pl_led(name):   # 야외무대 뒷판
    w, h = 3.4, 1.5; R = random.Random(4); box(0, .02, 0, w, .05, h, mat('#3b2a86', .5, .5)); box(0, .012, 0, w, .05, h * .42, mat('#7a3f9c', .5, .5)); box(0, .006, 0, w, .05, h * .2, mat('#d0608f', .5, .6)); cyl(2.82, .004, 1.08, .24, .02, mat('#fff0b8', .5, 1.0), ax='y', n=48)
    [cyl(R.uniform(.1, w - .1), .004, R.uniform(.55, h - .06), R.uniform(.008, .02), .01, mat('#ffffff', .5, 1), ax='y', n=8) for _ in range(46)]
    for i in range(24): bh = .1 + .26 * abs(math.sin(i * 1.3) * math.cos(i * .7)); box(.06 + i * .139, -.002, 0, .1, .02, bh, mat(['#ffd45c', '#ff8fb0', '#7fe0d8'][i % 3], .5, .8), .012)
    text('가을밤 음악회', 1.42, -.008, .86, 2.3, .40, mat('#ffffff', .4, 1.1), 'Jua-Regular', .02, .004); text('선부광장 야외무대', 1.42, -.008, 1.24, 1.5, .17, mat('#ffe08a', .4, 1.0), 'Jua-Regular', .012, .002); text('오늘 저녁, 누구나', 1.42, -.008, .54, 1.3, .14, mat('#ffe3f0', .4, .9), 'Jua-Regular', .01, .002); shot(name, w, h, 110, [(0, 0, w, h)])
def pl_map(name):   # 광장 안내도: 둥근 광장, 산책로, 여덟 어귀
    w, h = 1.5, 1.0; box(0, 0, 0, w, .04, h, '#6a4632', .02); box(.04, -.006, .04, w - .08, .03, h - .08, mat('#f6efdc', .6, .4), .01); cx, cz = .5, .44; cyl(cx, -.012, cz, .36, .02, mat('#8a86a4', .6, .3), ax='y', n=64); cyl(cx, -.016, cz, .33, .02, mat('#6fae6a', .6, .35), ax='y', n=64); pth = mat('#f3dcb4', .6, .5)
    for i in range(8): o = box(0, 0, 0, .026, .01, .33, pth); o.location = (cx, -.020, cz); o.rotation_euler = (0, i * math.pi / 4 + .02, 0)
    cyl(cx, -.022, cz, .235, .02, pth, ax='y', n=48); cyl(cx, -.024, cz, .205, .02, mat('#84c07a', .6, .35), ax='y', n=48); cyl(cx, -.027, cz, .14, .02, mat('#f0c8b0', .6, .5), ax='y', n=48); cyl(cx - .045, -.03, cz + .09, .042, .02, mat('#5ab4e8', .5, .6), ax='y', n=32)
    for x, z in ((-.03, -.07), (.11, .13), (.12, -.06)): cyl(cx + x, -.034, cz + z, .026, .02, mat('#8fc31f', .5, .6), ax='y', n=20)
    cyl(cx + .02, -.04, cz + .0, .03, .02, mat('#e8443c', .5, .8), ax='y', n=20); text('선부광장 안내도', 1.17, -.012, .84, .5, .12, '#5a3a28', 'Pretendard-ExtraBold', .004, 0)
    for i, (c, t) in enumerate((('#e8443c', '지금 여기'), ('#8fc31f', '선부역'), ('#5ab4e8', '바닥분수'), ('#f0a03c', '야외무대'), ('#b86ad0', '놀이터'))): cyl(.98, -.012, .68 - i * .115, .03, .01, mat(c, .5, .5), ax='y', n=20); text(t, 1.05, -.012, .68 - i * .115, .34, .075, '#4a4038', 'Pretendard-ExtraBold', .004, 0, 'LEFT').__setattr__('location', (1.05, -.014, .68 - i * .115 - .004))
    shot(name, w, h, 190, [(0, 0, w, h)])
def pl_board(name, t, bg, fg, w, h, F='Jua-Regular', em=.5): box(0, 0, 0, w, .06, h, mat(mix(lin(bg), (1, 1, 1), .35), .5, em * .5), .03); box(.03, -.006, .03, w - .06, .05, h - .06, mat(bg, .5, em * .5), .02); text(t, w / 2, -.012, h / 2, w * .84, h * .60, mat(fg, .4, .8 if lum(fg) > .3 else .1), F, .02, .004); shot(name, w, h, 170, [(0, 0, w, h)])
def pl_wc(name):   # 화장실: 사람 그림 둘
    w, h = 1.5, .42; box(0, 0, 0, w, .06, h, mat('#2f6f8c', .5, .3), .03)
    for x, c, d in ((.24, '#9fd4ff', 0), (.46, '#ffb0c8', 1)): m = mat(c, .4, .9); cyl(x, -.012, .315, .045, .02, m, ax='y', n=24); (cyl(x, -.012 + .0, .07, .001, .001, m), box(x - .05, -.012, .12, .1, .02, .14, m, .02), box(x - .035, -.012, .055, .028, .02, .1, m, .01), box(x + .007, -.012, .055, .028, .02, .1, m, .01), d and box(x - .075, -.012, .12, .15, .02, .06, m, .02))
    text('화장실', 1.0, -.012, h / 2, .72, .24, mat('#ffffff', .4, .9), 'Jua-Regular', .014, .002); shot(name, w, h, 170, [(0, 0, w, h)])
def pl_dir(name, t, c):   # 이정표 화살 판
    w, h = 1.0, .22; box(0, 0, 0, w, .05, h, mat('#5a3a28', .7), .0); m = mat(c, .6, .25); box(.012, -.006, .012, w - .024, .04, h - .024, m, .012); text(t, .46, -.012, h / 2, .66, .135, mat('#fffaf0', .4, .8), 'Jua-Regular', .008, .001); cyl(.87, -.012, h / 2, .062, .012, mat('#fffaf0', .4, .8), ax='y', n=3); shot(name, w, h, 190, [(0, 0, w, h)])
def pl_banner(name): w, h = 2.4, .62; box(0, 0, 0, w, .02, h, mat('#d8324a', .7, .3)); box(0, -.003, .03, w, .02, .035, mat('#ffd45c', .6, .5)); box(0, -.003, h - .065, w, .02, .035, mat('#ffd45c', .6, .5)); text('우리 동네 가을 축제', w / 2, -.006, h / 2, w * .84, h * .46, mat('#ffffff', .5, .9), 'BlackHanSans-Regular', .004, 0); shot(name, w, h, 150, [(0, 0, w, h)])
def pl_gate(name):   # 막차 뒤 접이문: 세로 살 + 안내
    w, h = 1.9, .8; box(-.1, .3, -.1, w + .2, .1, h + .2, mat('#ffcf86', .8, .9)); [box(i * w / 13 - .012, .1, 0, .024, .03, h, '#6a6f80', .004) for i in range(14)]; [box(0, .07, z, w, .05, .05, '#8a90a2', .01) for z in (.0, h - .05)]
    box(w / 2 - .42, .0, .26, .84, .03, .32, mat('#fff7e4', .5, .4), .02); text('막차 운행 중', w / 2, -.006, .47, .66, .1, '#d8324a', 'Jua-Regular', .004, 0); text('3번 출구 이용', w / 2, -.006, .34, .6, .08, '#4a4038', 'Jua-Regular', .004, 0); shot(name, w, h, 150, [(0, 0, w, h)])

for n, f in (('leaf', pl_leaf), ('pine', pl_pine), ('bush', pl_pine), ('giwa', pl_giwa), ('lawn', pl_lawn)): job('t_plaza_' + n, f)
for n in (1, 2, 3): job(f'm_plaza_st{n}', pl_station, n)
job('m_plaza_clock', pl_clock); job('m_plaza_led', pl_led); job('m_plaza_map', pl_map); job('m_plaza_wc', pl_wc); job('m_plaza_banner', pl_banner); job('m_plaza_gate', pl_gate)
job('m_plaza_work', pl_board, '새 출입구 만드는 중', '#f2b21c', '#3a2a4a', 1.7, .5); job('m_plaza_shop', pl_board, '매점  어묵  솜사탕', '#e8743c', '#fff6e0', 2.2, .42); job('m_plaza_info', pl_board, '안내소', '#2a62c0', '#ffffff', 1.3, .36); job('m_plaza_play', pl_board, '선부 어린이 놀이터', '#38a48c', '#fff6e0', 1.9, .36); job('m_plaza_maze', pl_board, '초록 미로', '#4a7a3a', '#fff3c0', 1.5, .4); job('m_plaza_rose', pl_board, '장미 정원', '#b8446a', '#fff0f4', 1.4, .36)
for i, (t, c) in enumerate((('야외무대', '#c8643c'), ('놀이터', '#2f8f7c'), ('선부역', '#5f8a1c'), ('초록 미로', '#4a7a3a'), ('장미 정원', '#b8446a'), ('화장실', '#2f6f8c'))): job(f'm_plaza_dir{i}', pl_dir, t, c)
