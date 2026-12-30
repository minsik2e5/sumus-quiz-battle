# apt_cells.py — 아파트 단지 조각: 베란다·거실·현관·계단실 창·배경 동(두 층씩)·벽화·안내판·분리수거 이름표·말랑한 나뭇잎
# 빛나는 조각(em)은 폰에서 구운 빛을 안 받으므로, 틀과 벽이 이미 저녁빛을 받은 모습으로 구움(dusk)
def _apt():   # 이름이 다른 구역 조각과 섞이지 않게 한 함수 안에
    def dusk(k=.34, sun=.5):
        s = bpy.context.scene; b = s.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.52, .43, .78, 1); b.inputs[1].default_value = k
        for o in s.objects:
            if o.type == 'LIGHT' and o.data.type == 'SUN': o.data.energy = sun; o.data.color = (.80, .72, 1)
    def shell(x, y, z, w, d, h, wall, floor='#a9825c', ceil='#fff3da', back=True):   # 앞이 트인 방
        back and box(x - .05, y + d, z - .05, w + .1, .05, h + .1, mat(wall, .9)); box(x - .05, y, z - .05, .05, d, h + .1, mat(wall, .9)); box(x + w, y, z - .05, .05, d, h + .1, mat(wall, .9)); box(x - .05, y, z + h, w + .1, d, .05, mat(ceil, .9)); box(x - .05, y, z - .05, w + .1, d, .05, mat(floor, .8))
    def sash(x, z, w, h, n, col='#e6eaee', y=0, t=.032):   # 미닫이 샷시
        m = mat(col, .4); box(x, y, z, w, .07, t, m, .008); box(x, y, z + h - t, w, .07, t, m, .008); box(x, y + .002, z + t, t, .066, h - 2 * t, m, .004); box(x + w - t, y + .002, z + t, t, .066, h - 2 * t, m, .004); [box(x + w * i / n - t * .5, y + .015 * (i % 2), z, t, .05, h, m, .006) for i in range(1, n)]
    def plant(x, y, z, r, R, c='#4a9a50', pot='#c8683c'): cyl(x, y, z, r * .55, r * .8, pot, r * .7); [ball(x + R.uniform(-.7, .7) * r, y + R.uniform(-.3, .3) * r, z + r * R.uniform(1.0, 2.1), r * .42, c) for _ in range(9)]
    CLO = ['#f4f6fa', '#f08a7a', '#7ab0e0', '#f6d06a', '#9ad0a8', '#c8a0d8', '#f4f6fa', '#e8788a']
    def cloth(x, y, z, R, k=1):   # 널린 빨래: 티셔츠·수건·바지·양말. z = 줄 높이
        m = mat(R.choice(CLO), .9); t = R.choice('TTWPS')
        if t == 'T': box(x - .075 * k, y, z - .24 * k, .15 * k, .015, .24 * k, m, .01); box(x - .13 * k, y + .003, z - .1 * k, .26 * k, .010, .09 * k, m, .004)
        if t == 'W': box(x - .08 * k, y, z - .30 * k, .16 * k, .012, .30 * k, m, .006); box(x - .08 * k, y - .003, z - .27 * k, .16 * k, .012, .03 * k, mat(R.choice(CLO), .9))
        if t == 'P': box(x - .07 * k, y, z - .07 * k, .14 * k, .015, .07 * k, m, .006); [box(x + a * k, y + .002, z - .3 * k, .058 * k, .015, .25 * k, m, .008) for a in (-.07, .012)]
        if t == 'S': [(box(x + a * k, y, z - .12 * k, .03 * k, .012, .12 * k, m, .006), box(x + a * k, y, z - .13 * k, .055 * k, .012, .03 * k, m, .006)) for a in (-.07, .02)]
    def living(x, y, z, w, d, h, kind, R):   # 불 켜진 거실
        W0, F0, L0, E0 = {'warm': ('#f3d6a8', '#a8703e', (1, .74, .42), 8), 'tv': ('#6a72a8', '#4a4470', (.55, .68, 1), 4), 'study': ('#eef0e6', '#b8906a', (1, .95, .84), 8), 'kids': ('#f6cfc4', '#c89a70', (1, .80, .58), 7.5), 'plant': ('#e9e2c0', '#a8784a', (1, .84, .55), 8), 'kitchen': ('#f7e6c4', '#b08a5c', (1, .80, .50), 8.5)}[kind]
        shell(x, y, z, w, d, h, W0, F0); area(x + w / 2, y + d * .5, z + h - .02, w * .8, d * .6, E0 * w * h / 1.4 * .62, L0); yb = y + d
        if kind == 'warm': box(x + w * .30, yb - .42, z, w * .42, .34, .2, '#b85a44', .05); box(x + w * .30, yb - .16, z, w * .42, .14, .4, '#c86a50', .05); [box(x + w * (.34 + i * .18), yb - .3, z + .2, .16, .06, .14, c, .03) for i, c in enumerate(['#f2c860', '#f6eede'])]; box(x + w * .40, yb - .02, z + h * .58, w * .2, .02, h * .26, '#7a4a30'); box(x + w * .415, yb - .024, z + h * .60, w * .17, .02, h * .22, '#8fc0d8'); cyl(x + w * .82, yb - .3, z, .02, h * .62, '#6a4a38'); cyl(x + w * .82, yb - .3, z + h * .6, .13, .16, mat('#ffe2a4', .5, 3.2), .08)
        if kind == 'tv': box(x + w * .30, yb - .06, z + h * .34, w * .4, .04, h * .42, '#15151f', .01); box(x + w * .315, yb - .07, z + h * .37, w * .37, .02, h * .36, mat('#a8d0ff', .3, 3.4)); box(x + w * .40, yb - .075, z + h * .42, w * .12, .01, h * .2, mat('#ff9ac0', .3, 2.4)); box(x + w * .24, yb - .3, z, w * .52, .24, .16, '#5a4a6a', .02)
        if kind == 'study':
            for j in range(4): box(x + w * .06, yb - .16, z + h * (.1 + j * .22), w * .56, .15, .02, '#9a6a40'); [box(x + w * .07 + i * .062, yb - .15, z + h * (.1 + j * .22) + .02, .045, .1, R.uniform(.08, .15), R.choice(['#c8503c', '#3a7ab0', '#e0b040', '#4a9a6a', '#f4f0e6', '#8a5ab0'])) for i in range(int(w * .54 / .062)) if R.random() < .85]
            box(x + w * .68, yb - .34, z + .26, w * .28, .3, .03, '#c89058'); cyl(x + w * .88, yb - .2, z + .29, .015, .2, '#3a3a44'); ball(x + w * .84, yb - .2, z + .5, .05, mat('#fff0c0', .5, 6))
        if kind == 'kids': [ball(x + w * (i + .5) / 13, yb - .05, z + h * (.86 - .09 * math.sin((i + .5) / 13 * math.pi * 3) ** 2), .022, mat(['#ffd86a', '#ff9ac0', '#9ad8ff'][i % 3], .5, 7)) for i in range(13)]; box(x + w * .1, yb - .36, z, w * .34, .3, .22, '#8ac0e8', .05); ball(x + w * .16, yb - .3, z + .32, .08, '#c89060'); [ball(x + w * .16 + a, yb - .3, z + .40, .03, '#c89060') for a in (-.055, .055)]; ball(x + w * .74, yb - .1, z + h * .52, .13, mat('#fff0b0', .5, 2.6)); [ball(x + w * (.60 + i * .1), yb - .3, z + .08, .07, c) for i, c in enumerate(['#f07a6a', '#f6d06a', '#7ac08a'])]
        if kind == 'plant': [plant(x + w * a, yb - .25, z, b, R, c) for a, b, c in ((.14, .17, '#3f8f4c'), (.86, .2, '#58a050'), (.62, .1, '#7ab050'))]; box(x + w * .34, yb - .3, z, w * .24, .24, .3, '#a87048', .02); cyl(x + w * .46, yb - .2, z + .3, .05, .1, '#f4efe6', .07)
        if kind == 'kitchen': box(x + w * .06, yb - .2, z, w * .6, .2, .36, '#e8e2d6', .01); box(x + w * .06, yb - .22, z + .36, w * .6, .22, .03, '#8a6a50'); box(x + w * .06, yb - .16, z + h * .66, w * .6, .16, h * .26, '#c8b69a', .01); box(x + w * .72, yb - .22, z, w * .2, .22, h * .8, '#dfe6ea', .02); [(cyl(x + w * (.32 + i * .26), y + d * .5, z + h - .28, .1, .1, mat('#f2b04a', .5, 1.6), .04), ball(x + w * (.32 + i * .26), y + d * .5, z + h - .29, .045, mat('#fff0c8', .5, 6))) for i in range(2)]; box(x + w * .25, y + d * .42, z + .28, w * .42, .3, .03, '#b87a48', .01)
    def veranda(name, kind, lit, seed):   # 앞 난간벽 위의 샷시 한 칸(2.2 × .76): 샷시 → 베란다 → 거실
        R = random.Random(seed); w, h = 2.2, .76; lit and dusk(); wc = '#d9cfc0' if lit else '#8a88b0'
        if lit:
            shell(0, .06, -.3, w, .42, h + .32, wc, '#b8a890', '#efe6d6', False); box(0, .5, -.3, .14, .05, h + .4, wc); box(w - .14, .5, -.3, .14, .05, h + .4, wc)
            if kind == 'curtain': living(.14, .52, -.3, w - .28, .9, h + .26, 'warm', R); c = R.choice(['#f2b874', '#eea07a', '#f0d8a0']); curtain(.14, -.3, w - .28, h + .26, c, .56, 34); area(w / 2, .10, h * .55, w * .8, h * .5, 7, (1, .74, .44), (math.pi / 2, 0, 0))
            else: living(.14, .52, -.3, w - .28, 1.25, h + .26, 'warm' if kind == 'laundry' else kind, R); c = R.choice(['#e8a878', '#8fb8a8', '#e6d6b8', '#c0a0c8']); curtain(.14, -.3, .24, h + .26, c, .55); curtain(w - .38, -.3, .24, h + .26, c, .55)
            sash(.14, -.3, w - .28, h + .26, 3 if seed % 2 else 4, '#efe9de', .5, .026)
        else: room(0, 0, w, h, 0, R, 1.0)
        if kind == 'laundry': box(.12, .26, h - .1, w - .24, .012, .012, '#d8dce2'); [cloth(.28 + i * .235, .26 + (i % 2) * .05, h - .1, R, 1.35) for i in range(8)]
        elif lit and kind != 'curtain': [plant(x, .3, -.06, .07, R, R.choice(['#4a9a50', '#6aa84a', '#3f8a58']), R.choice(['#c8683c', '#e8e0d4', '#5a7a9a'])) for x in [R.uniform(.1, w - .1) for _ in range(4 if kind == 'plant' else 2)]]
        if kind == 'boxes': [box(.2 + i * .33, .16, 0, .28, .2, R.uniform(.12, .4), R.choice(['#b08a60', '#7a80a8', '#a89a88']), .01) for i in range(3)]; cyl(1.6, .2, .24, .22, .02, '#3a3a4a', ax='y', n=24); cyl(1.6, .19, .24, .19, .03, '#7a80b0', ax='y', n=24)
        sash(0, 0, w, h, 4, '#eef0f2' if lit else '#e4e8ec')
        if not lit: [pane(w * i / 4 + .03, .03, w / 4 - .06, h - .06, 0, 'w', R, ['cur', 'half', 'blind', 'plain'][(i * (1 + seed % 2) + seed) % 4] if kind != 'boxes' else 'plain') for i in range(4)]
        m = mat('#cfd4d8', .3, metal=.3); [box(0, -.035, z, w, .018, .018, m, .006) for z in (.10, .20)]   # 안전봉
        shot(name, w, h, 165, [(0, 0, w, h)] if lit else ())
    def ldoor(name, kind, lit, seed):   # 트인 베란다 안쪽의 거실 문(2.2 × 1.0)
        R = random.Random(seed); w, h = 2.2, 1.0; lit and dusk(.3, .3); wm = mat('#e6dccb' if lit else '#e2ddd6', .9); box(0, 0, 0, .2, .1, h - .08, wm); box(w - .2, 0, 0, .2, .1, h - .08, wm); box(0, 0, h - .08, w, .1, .08, wm)
        if lit: living(.2, .08, 0, w - .4, 1.3, h - .08, kind, R); c = R.choice(['#e8a878', '#8fb8a8', '#e6d6b8']); curtain(.2, 0, .22, h - .08, c, .12); curtain(w - .42, 0, .22, h - .08, c, .12)
        else: room(.2, 0, w - .4, h - .08, 0, R); [pane(.2 + (w - .4) * i / 3 + .03, .03, (w - .4) / 3 - .06, h - .14, 0, 'w', R, ['cur', 'plain', 'half'][i]) for i in range(3)]
        sash(.2, 0, w - .4, h - .08, 3, '#f0ece4' if lit else '#e4e8ec', .02); shot(name, w, h, 150, [(0, 0, w, h)] if lit else ())
    def lobby(name, hi, seed):   # 현관 안: 우편함, 승강기나 계단, 게시판, 불빛
        R = random.Random(seed); w, h = 1.5, 1.24; dusk(.3, .3); shell(.06, .05, 0, w - .12, 1.5, h - .04, '#f2e6d0', '#b9ab98', '#fffaf0'); area(w / 2, .7, h - .06, .9, .8, 15, (1, .84, .56)); [box(w / 2 - .3, .4 + i * .5, h - .07, .6, .1, .03, mat('#fff4d8', .5, 5)) for i in range(2)]
        if hi: box(.62, 1.5, 0, .62, .04, .94, '#8a7a6a', .01); [box(.65 + i * .285, 1.47, .02, .275, .04, .88, mat('#c4ccd4', .3, metal=.6), .006) for i in range(2)]; box(1.29, 1.5, .5, .07, .03, .16, '#3a3f4a', .01); box(1.305, 1.49, .57, .04, .02, .05, mat('#ff7a5a', .4, 5)); box(.83, 1.49, .98, .2, .03, .09, mat('#1c1c26', .4)); text('7', .93, 1.48, 1.025, .1, .07, mat('#ff8a4a', .4, 6), 'Pretendard-ExtraBold', .004, 0)
        else: [box(.62, .75 + i * .13, 0, .8, .14, .075 * (i + 1), '#cbbfae', .006) for i in range(7)]; [box(.63, .74 + i * .13, .075 * (i + 1) - .012, .78, .02, .014, '#e0a040') for i in range(7)]; box(.6, .7, .2, .03, .95, .03, '#7a5a40').rotation_euler = (.52, 0, 0); [box(.6, .74 + i * .15, .07 * i, .02, .02, .34, '#8a94a0') for i in range(6)]
        for j in range(5):   # 우편함
            for i in range(5): box(.085, .18 + i * .19, .42 + j * .12, .035, .17, .105, mat(['#8fb8c8', '#7aa6ba'][(i + j) % 2], .4), .004)
        [box(.1 + i * .098, 1.44, .40 + j * .115, .09, .06, .105, mat(['#9cc4d4', '#86b2c6'][(i + j) % 2], .4), .006) for i in range(5) for j in range(5)]; [box(.12 + i * .098, 1.435, .455 + j * .115, .05, .01, .012, '#28343c') for i in range(5) for j in range(5)]; [box(.13 + i * .098, 1.42, .45 + j * .115, .055, .03, .03, '#fff8ec') for i, j in ((1, 2), (3, 0), (4, 4), (0, 3))]
        box(1.39, .5, .5, .02, .5, .36, '#a8784a'); plant(1.24, .3, 0, .12, R); cyl(.22, .4, 0, .05, .2, '#d8342c', .05)
        f = mat('#dfe5ea', .35); box(0, .002, .03, .06, .1, h - .09, f, .004); box(w - .06, .002, .03, .06, .1, h - .09, f, .004); box(0, 0, h - .06, w, .1, .06, f, .01); box(0, 0, 0, w, .1, .03, '#8f8a88'); box(.36, .01, 0, .03, .07, h, f, .006); box(1.11, .01, 0, .03, .07, h, f, .006); box(.36, .01, h - .26, .78, .07, .03, f, .006); shot(name, w, h, 170, [(0, 0, w, h)])
    def stair(name, lit, seed):   # 계단실 창: 비스듬한 계단과 난간
        R = random.Random(seed); w, h = .9, .62; dusk(.3, .3) if lit else None; wall = '#f1e2c4' if lit else '#767aa8'; shell(0, .05, -.1, w, 1.0, h + .2, wall, '#b8a890' if lit else '#5a5c88', '#fff3da' if lit else '#7a7eac')
        if lit: area(w / 2, .5, h + .06, .5, .5, 6.5, R.choice([(1, .80, .48), (1, .90, .70)])); ball(w * .5, .55, h + .02, .07, mat('#fff0c8', .5, 5))
        d = 1 if seed % 2 else -1; m = mat('#cfc2ae' if lit else '#6a6e9c', .9); [box(w / 2 + d * (i - 3.5) * .13 - .07, .6, -.1, .14, .3, .06 + i * .09, m) for i in range(8)]; b = box(-.1, .5, h * .52, w + .3, .03, .03, '#8a5a3a' if lit else '#4a4a78'); b.rotation_euler = (0, -d * .6, 0); [box(w / 2 + d * (i - 3.5) * .13, .52, -.1 + i * .09, .014, .014, .34, '#9aa4ae' if lit else '#7a80b0') for i in range(8)]
        sash(0, 0, w, h, 2, '#eef0f2' if lit else '#dfe4e8'); shot(name, w, h, 170, [(0, 0, w, h)] if lit else ())
    # ── 배경 동: 두 집 × 두 층(4.8 × 2.24)을 한 장에. 벽까지 저녁빛으로 구워 그대로 붙임 ──
    LITC = ['#ffc978', '#ffd998', '#ffb45c', '#ffe9bf', '#ffcf86', '#bcd4ff']
    def farwin(x, z, w, h, on, R, n=4, y=.06):
        if on: c = R.choice(LITC); box(x, y + .05, z, w, .02, h, mat(c, .5, R.uniform(.75, 1.15))); k = R.random(); (k < .55) and [box(a, y + .03, z, w * .16, .02, h, mat(mix(lin(c), lin('#c8683c'), .45), .6, .5)) for a in (x, x + w * .84)]; (k > .7) and box(x, y + .03, z + h * .55, w * R.uniform(.4, 1), .02, h * .45, mat(mix(lin(c), lin('#a86a3a'), .4), .6, .5)); (.3 < k < .6) and box(x + w * R.uniform(.2, .6), y + .03, z, w * .12, .02, h * .42, mat('#7a5a3a', .6, .2))
        else: box(x, y + .05, z, w, .02, h, mat(R.choice(['#5a62a8', '#4c5296', '#666cb0']), .3, .10))
        m = mat('#dfe3ea', .5); [box(x + w * i / n - .014, y, z, .028, .04, h, m) for i in range(n + 1)]; [box(x, y, a, w, .04, .028, m) for a in (z - .01, z + h - .02)]
    def far(name, kind, seed, p, wc='#e9e4dc'):
        R = random.Random(seed); w, h = 4.8, 2.24; dusk(.40, .75); u = 1.12; m = mat(wc, .95); W2 = mat('#f4f1ea', .9)
        if kind == 'S':   # 앞쪽: 베란다
            box(-.5, .30, -.5, w + 1, .1, h + 1, m)
            for f in range(-1, 3):
                for i in range(2):
                    x = .10 + i * 2.4; z = f * u; box(x, -.02, z, 2.2, .34, .40, W2, .02); box(x + .25, -.03, z + .12, 1.7, .02, .16, mat('#dcd3c6', .9)); farwin(x + .02, z + .42, 2.16, .62, R.random() < p, R); box(x, 0, z + 1.04, 2.2, .3, .08, W2, .01); (R.random() < .35) and box(x + R.choice([.1, 1.66]), -.16, z + .03, .42, .16, .32, mat('#cfd2d6', .6), .02)
            [box(x - .08, -.08, -.5, .16, .4, h + 1, m, .01) for x in (0, 2.4, 4.8)]
        if kind == 'N':   # 뒤쪽: 계단실과 작은 창
            box(-.5, .30, -.5, w + 1, .1, h + 1, m); box(1.7, -.04, -.5, 1.4, .4, h + 1, W2, .02)
            for f in range(-1, 3): z = f * u; q = z + .62; farwin(2.0, q, .8, .5, R.random() < .55, R, 2, -.12); [farwin(a, z + .36, b, .56, R.random() < p, R, c, .22) for a, b, c in ((.25, 1.0, 3), (3.55, 1.0, 3))]; [farwin(a, z + .6, .26, .26, R.random() < p * .7, R, 1, .22) for a in (1.36, 3.18)]; box(-.5, .27, z - .02, w + 1, .04, .035, mat('#c9c2b8', .9))
            [box(x, .2, -.5, .05, .08, h + 1, mat('#c9b46a', .6)) for x in (.12, 4.62)]
        if kind == 'G':   # 새 아파트: 큰 유리창과 넓은 띠
            box(-.5, .22, -.5, w + 1, .1, h + 1, m)
            for f in range(-1, 3):
                z = f * u; box(-.5, .02, z - .04, w + 1, .24, .20, W2, .01)
                for i in range(2): farwin(.14 + i * 2.4, z + .2, 1.5, .78, R.random() < p, R, 3, .10); farwin(1.76 + i * 2.4, z + .34, .5, .5, R.random() < p, R, 1, .14)
            [box(x - .05, -.06, -.5, .1, .32, h + 1, mat('#8f94b4', .8), .01) for x in (0, 2.4, 4.8)]
        shot(name, w, h, 62, [(0, 0, w, h)])
    def farbase(name, kind, seed, wc='#e9e4dc'):   # 배경 동 1층(4.8 × 1.65)
        R = random.Random(seed); w, h = 4.8, 1.65; dusk(.40, .75); m = mat(wc, .95); box(-.5, .30, -.3, w + 1, .1, h + .6, m); box(-.5, .24, -.2, w + 1, .1, .7, mat('#b98a6c', .95))
        if kind == 'S': [(box(.10 + i * 2.4, -.02, .38, 2.2, .34, .42, mat('#f4f1ea', .9), .02), farwin(.12 + i * 2.4, .82, 2.16, .66, R.random() < .5, R)) for i in range(2)]; [ball(.2 + i * .37, .02, .1, R.uniform(.2, .3), '#4a7a50', (1, .6, 1)) for i in range(13)]
        else: box(1.7, -.04, 0, 1.4, .4, h + .4, mat('#f4f1ea', .9), .02); box(1.95, -.06, 0, .9, .05, 1.12, mat('#ffd894', .5, 1.2)); [box(1.95 + i * .43, -.08, 0, .035, .04, 1.12, '#7a7f96') for i in range(3)]; box(1.6, -.5, 1.2, 1.6, .5, .1, '#f4f1ea', .02); [farwin(a, .55, 1.0, .58, R.random() < .5, R, 3, .22) for a in (.25, 3.55)]; area(2.4, -.4, 1.18, 1, .4, 4, (1, .8, .5))
        shot(name, w, h, 62, [(0, 0, w, h)])
    # ── 벽화·안내판·이름표 ──
    def disc(x, z, r, c, y=-.004, s=(1, 1), em=0): o = cyl(x, y, z, r, .006, mat(c, .9, em), ax='y', n=40); o.scale = (s[0], s[1], 1); return o
    def mural(name, k):   # 옆벽 벽화(2.0 × 2.7): 0 고래, 1 해바라기, 2 달토끼
        R = random.Random(k); w, h = 2.0, 2.7; box(-.1, 0, -.1, w + .2, .1, h + .2, mat(['#5fb4e6', '#ffe39a', '#46409a'][k], .95))
        if k == 0:
            for j in range(5): [disc(-.2 + i * .4 + (j % 2) * .2, .12 + j * .13, .24, ['#3f86c8', '#4c96d6', '#3474b4'][j % 3], -.006 - (5 - j) * .005 - (i % 2) * .0022) for i in range(7)]
            disc(1.0, 1.25, .62, '#2f5fa8', -.038, (1.12, .86)); disc(.92, 1.08, .5, '#f4f8fc', -.044, (1.12, .6)); disc(1.62, 1.72, .2, '#2f5fa8', -.03, (1.3, .6)).rotation_euler = (-math.pi / 2, .7, 0); disc(1.86, 1.66, .16, '#2f5fa8', -.03, (.6, 1.3)); disc(.62, 1.34, .055, '#1c2440', -.052); disc(.605, 1.36, .018, '#ffffff', -.06); disc(.74, 1.2, .06, '#f59ab0', -.052, (1.3, .8)); [disc(.86 + a, 1.92 + b, r, '#e8f6ff', -.03) for a, b, r in ((0, 0, .05), (-.1, .16, .07), (.1, .18, .07), (-.24, .26, .08), (.24, .28, .08), (0, .3, .06))]; [disc(a, b, .09, '#ffffff', -.012, (2.2, .8)) for a, b in ((.4, 2.45), (1.5, 2.3))]; disc(1.62, 2.52, .12, '#ffd84a', -.012)
        if k == 1:
            disc(.45, 2.35, .2, '#ff9a5a', -.006); [disc(a, .1, .5, '#6ab05a', -.010 - i * .003, (1.4, .7)) for i, a in enumerate((.2, 1.0, 1.9))]
            for x, z, r in ((1.02, 1.72, .5), (.42, 1.08, .34), (1.62, 1.0, .36)): box(x - .035, -.018, 0, .07, .02, z, '#4a9a4a'); [disc(x + s * .16, z * .42 + s * .05, .11, '#58a850', -.024 - s * .001, (1.6, .7)) for s in (-1, 1)]; [disc(x + math.cos(a) * r * .62, z + math.sin(a) * r * .62, r * .24, ['#ffc02c', '#ffae1c'][i % 2], -.028 - (i % 2) * .003) for i, a in enumerate([q / 14 * 2 * math.pi for q in range(14)])]; disc(x, z, r * .52, '#7a4a28', -.038); [disc(x + s * r * .2, z + r * .08, r * .06, '#fff8e8', -.046) for s in (-1, 1)]; disc(x, z - r * .12, r * .14, '#fff8e8', -.046, (1, .6)); disc(x, z - r * .06, r * .15, '#7a4a28', -.05, (1.1, .6))
        if k == 2:
            disc(1.0, 1.62, .8, '#ffe9a8', -.006); [disc(a, b, r, '#f6d88a', -.01) for a, b, r in ((.6, 1.95, .13), (1.42, 1.9, .09), (1.5, 1.3, .12), (.55, 1.35, .08))]; [disc(R.random() * w, R.uniform(.2, h), .022, '#fff6d8', -.006) for _ in range(26)]
            for s, x in ((1, .72), (-1, 1.3)): disc(x, 1.26, .2, '#ffffff', -.02, (1, 1.1)); disc(x, 1.6, .16, '#ffffff', -.024); [disc(x + a, 1.86, .045, '#ffffff', -.022, (1, 2.8)) for a in (-.07, .07)]; [disc(x + a, 1.86, .022, '#f7b0c0', -.03, (1, 3)) for a in (-.07, .07)]; disc(x + s * .05, 1.62, .02, '#3a2a40', -.034); disc(x + s * .09, 1.56, .03, '#f7a0b4', -.034)
            box(.92, -.026, .98, .2, .02, .26, '#b8743c', .02); box(.88, -.028, 1.2, .28, .02, .06, '#c88a4a', .01); [disc(.25 + i * .42, .12, .3, '#8a7ac8', -.012 - (i % 2) * .003, (1.2, .8)) for i in range(5)]
        shot(name, w, h, 118)
    def board(name, t):   # 단지 안내도(1.5 × .95)
        R = random.Random(len(t)); w, h = 1.5, .95; box(0, 0, 0, w, .05, h, '#3a5a4a', .02); box(.04, -.006, .04, w - .08, .04, h - .08, mat('#eaf4dc', .6, .55), .01); box(.04, -.01, h - .2, w - .08, .04, .16, mat('#2f8a62', .5, .3)); text(t, w / 2, -.012, h - .12, w * .7, .11, mat('#ffffff', .5, .8), 'Pretendard-ExtraBold', .004, 0); [box(.08, -.012, z, w - .16, .01, .05, mat('#c8ccd8', .8, .4)) for z in (.16, .42)]; box(.72, -.012, .08, .05, .01, .64, mat('#c8ccd8', .8, .4)); [box(.12 + (i % 2) * .72, -.014, .25 + (i // 2) * .24 - .02, .5, .02, .1, mat(['#f2a65a', '#6ab0d8', '#f2c84a', '#e88a9a'][i], .7, .5), .01) for i in range(4)]; [disc(R.uniform(.1, 1.4), R.choice([.12, .38, .6]), .03, '#5aa85a', -.016, (1, 1), .3) for _ in range(12)]; disc(.745, .185, .04, '#e8302c', -.03, (1, 1), 1); shot(name, w, h, 150, [(0, 0, w, h)])
    def locker(name):   # 무인 택배함(1.7 × 1.15)
        w, h = 1.7, 1.15; dusk(.4, .6); box(0, .02, 0, w, .2, h, '#e8ecf0', .02); [box(.05 + i * .32, -.005, .06 + j * .23, .3, .04, .21, mat(['#f2a03c', '#f6b65a', '#f2a03c', '#e8923a'][(i * 2 + j) % 4], .5, .28), .012) for i in range(5) for j in range(4) if i != 2]; [box(.29 + i * .32, -.02, .14 + j * .23, .03, .03, .05, '#5a4a3a', .006) for i in range(5) for j in range(4) if i != 2]; box(.69, -.005, .06, .3, .04, .9, '#3a4050', .012); box(.72, -.02, .56, .24, .03, .3, mat('#a8e8ff', .3, 1.7), .01); [disc(.84, .7 + i * .05, .02, '#ffffff', -.03, (3, 1), 2) for i in range(2)]; [box(.76 + (i % 3) * .06, -.02, .28 + (i // 3) * .06, .04, .03, .04, '#cfd6e0', .006) for i in range(9)]; box(0, -.02, h - .15, w, .1, .15, mat('#2f6fc0', .5, .7), .01); text('무인 택배함', w / 2, -.024, h - .075, .9, .1, mat('#ffffff', .5, 1.4), 'Pretendard-ExtraBold', .004, 0); shot(name, w, h, 140, [(0, 0, w, h)])
    def notice(name):   # 게시판(1.3 × .8)
        w, h = 1.3, .8; dusk(.5, .8); box(0, 0, 0, w, .05, h, '#8a5a38', .02); box(.05, -.006, .05, w - .1, .02, h - .1, '#c89a68'); area(w / 2, -.25, h + .1, 1.1, .1, 2.6, (1, .9, .7), (.5, 0, 0)); [box(.09 + i * .3, -.012, .12 + (i % 2) * .05, .25, .008, .44 - (i % 3) * .06, c) for i, c in enumerate(['#fff8e4', '#ffe27a', '#bfe4f6', '#ffd0d4'])]; [box(.115 + i * .3, -.015, .46 - k * .06 - (i % 3) * .05, .2 - k % 2 * .05, .004, .016, '#5a5868') for i in range(4) for k in range(5)]; text('알 림', w / 2, -.012, h - .12, .4, .1, '#fff6e0', 'Jua-Regular', .004, 0); shot(name, w, h, 140, [(0, 0, w, h)])
    def bloom(name):   # 말랑한 나뭇잎 덩어리(이어지는 무늬). 색은 게임에서 입힘
        R = random.Random(8); w = h = 1.2; box(-.4, .22, -.4, w + .8, .1, h + .8, mat((.40, .42, .40), .95)); import bmesh; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=16, v_segments=10, radius=1); me = bpy.data.meshes.new('s'); b.to_mesh(me); b.free(); me.shade_smooth()
        for _ in range(330):
            x, z = R.random() * w, R.random() * h; d = R.random() ** .8; r = R.uniform(.045, .085); t = .60 + d * .32 + R.uniform(-.06, .06); m = mat((round(t, 2), round(min(1, t * 1.02), 2), round(t * .95, 2)), .75); rot = R.uniform(-1.2, 1.2)
            for dx in (-w, 0, w):
                for dz in (-h, 0, h):
                    if -.15 < x + dx < w + .15 and -.15 < z + dz < h + .15: o = obj(me.copy(), m, (x + dx, .2 - d * .16, z + dz), (0, rot, 0)); o.scale = (r, r * .5, r * 1.45); o.data.shade_smooth()
        shot(name, w, h, 200)
    def plaque(name, t, bg, fg, w, h, F='BlackHanSans-Regular', em=0):
        box(0, 0, 0, w, .05, h, mat(bg, .5, em), .03); text(t, w / 2, -.004, h / 2, w * .84, h * .62, mat(fg, .5, .5 if em else 0), F, .01, .003); shot(name, w, h, 150, [(0, 0, w, h)] if em else ())
    VK = ['warm', 'tv', 'laundry', 'study', 'kids', 'plant', 'curtain', 'kitchen']
    for i, k in enumerate(VK): job(f'm_apt_v1{i}', veranda, k, 1, i + 1)
    for i, k in enumerate(['cur', 'laundry', 'boxes', 'cur']): job(f'm_apt_v0{i}', veranda, k, 0, i + 31)
    for i, k in enumerate(['warm', 'kids', 'plant']): job(f'm_apt_d1{i}', ldoor, k, 1, i + 50)
    job('m_apt_d00', ldoor, '', 0, 60); job('m_apt_e0', lobby, 0, 3); job('m_apt_e1', lobby, 1, 4); [job(f'm_apt_s{a}{b}', stair, a, a * 2 + b + 5) for a in (0, 1) for b in (0, 1)]
    for i, p in enumerate((.25, .5, .7, .4)): job(f'm_apt_fs{i}', far, 'S', 70 + i, p)
    for i, p in enumerate((.3, .55)): job(f'm_apt_fn{i}', far, 'N', 80 + i, p)
    for i, p in enumerate((.3, .55, .45)): job(f'm_apt_fg{i}', far, 'G', 90 + i, p, '#dfe2ea')
    job('m_apt_bs', farbase, 'S', 95); job('m_apt_bn', farbase, 'N', 96); [job(f'm_apt_mural{k}', mural, k) for k in range(3)]; job('m_apt_map', board, '단지 안내도'); job('m_apt_lock', locker); job('m_apt_note', notice); job('t_apt_leaf', bloom)
    for i, (t, c) in enumerate([('종이', '#2f7ad0'), ('플라스틱', '#2f9a5a'), ('캔', '#e8a82c'), ('유리병', '#d8503c'), ('비닐', '#8a5ab8'), ('음식물', '#6a7a3c')]): job(f'm_apt_bin{i}', plaque, t, c, '#ffffff', .62, .3)
    job('m_apt_cloth', plaque, '헌 옷', '#2a8a5a', '#ffffff', .6, .34); job('m_apt_pg', plaque, '어린이 놀이터', '#ff8a4a', '#ffffff', 1.5, .36, 'Jua-Regular', .3); job('m_apt_slow', plaque, '천천히', '#f6c22c', '#2a2430', .8, .36)
_apt()
