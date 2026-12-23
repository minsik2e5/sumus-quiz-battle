# 시안 10장 (ref/stage/*.jpg). python scenes.py <bk|jr|ld|tw|nc|rx|ch|dr|cer|mg> <가로px> <샘플>
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from kit import *
R = random.Random(3)
def bk():   # 바나나킥: 바다 위 작은 축구장
    sky.h = .74; sky(); sun((-5, -5, 8)); 
    X, Y0, Y1 = 6.6, -5.2, 4.2
    island(9.2, 6.4, .55, -.06, 0, -.2, .02, 3); sea(-.5, [(0, -.2, 9.2, 6.4)], y0=4)
    A, B = clay('#86df5c', .85, .15, .16, 55, .4, var='#74d04c', vs=5), clay('#6ccb48', .85, .15, .16, 55, .4, var='#5cbd40', vs=5)
    n = 9
    for i in range(n): box((0, Y0+(i+.5)*(Y1-Y0)/n, -.04), (2*X, (Y1-Y0)/n+.004, .12), A if i % 2 else B, bev=.012)
    for i in range(1500):    # 잔디 가장자리 풀잎
        t = R.random(); side = R.randrange(4); x, y = (R.uniform(-X, X), Y0-.02) if side == 0 else (R.uniform(-X, X), Y1+.02) if side == 1 else (-X-.02 if side == 2 else X+.02, R.uniform(Y0, Y1))
        ball((x+R.uniform(-.05, .05), y+R.uniform(-.05, .05), .03), (.022, .022, R.uniform(.07, .13)), A if i % 2 else B, (R.uniform(-.4, .4), R.uniform(-.4, .4), 0), 8)
    W = clay('#ffffff', .7, .1, .05); lz = .03
    def line(x, y, w, d): box((x, y, lz), (w, d, .03), W, bev=.012)
    line(0, 2.6, 2*X-.6, .09); line(-3.1, 1.6, .09, 2.0); line(3.1, 1.6, .09, 2.0); line(0, .6, 6.29, .09); torus((0, -3.2, lz-.01), 1.1, .045, W, scl=(1, .95, .5)); ball((0, -1.0, lz), (.11, .11, .03), W, seg=20)
    # 골대
    P = clay('#ffffff', .28, .1, .01, coat=.6); G, H = 2.45, 1.75
    for s in (-1, 1): cyl((s*G, 2.6, H/2), .085, H, P); ball((s*G, 2.6, H), .12, clay('#ff6f91', .35, .1, 0, coat=.5)); tube([(s*G, 2.6, H), (s*G*.96, 3.35, H*.75), (s*G*.94, 3.7, .05)], .035, P)
    cyl((0, 2.6, H), .085, 2*G, P, rot=(0, pi/2, 0))
    N = clay('#f4fbff', .6, 0, 0, sheen=0)
    for i in range(23): x = (i/22*2-1)*G; tube([(x, 2.62, H), (x*.98, 3.3, H*.72), (x*.95, 3.68, .06)], .0085, N, res=6)
    for j in range(9): u = (j+.5)/9; y = 2.62+1.06*sin(u*pi/2); z = H*(1-u**1.7); tube([(-G*.98, y, z), (0, y+.05, z-.03), (G*.98, y, z)], .0085, N, res=6)
    # 나무 관중석 + 응원단
    cs = ['#ff9db3', '#ffd27a', '#8fd0ff']; w1 = wood('#e8b27a', '#c98a50')
    for k in range(3):
        y, z = 5.0+k*.72, .35+k*.45; box((0, y, z/2-.05), (10.2, .7, z+.1), w1, bev=.03); box((0, y-.02, z+.06), (10.3, .62, .12), clay(cs[k], .6, .15, .05), bev=.05)
        for i in range(12):
            x = (i-5.5)*.84+(.42 if k % 2 else 0)-.2
            if R.random() < .93: animal(R.choice(['fan_star', 'fan_fish', 'fan_jelly', 'fan_seal']), x, y, .62, R.uniform(-.25, .25), z+.12)
    for i, c in enumerate(['#ff6f91', '#5cb8ff', '#ffc94a', '#4fd3a0', '#ff6f91']): flag((i-2)*2.45, 7.0, 2.7, c, side=1, w=.85)
    # 야자수 조명탑
    for s in (-1, 1):
        palm(s*7.4, 3.4, 3.2, -s*.8); bush(s*7.3, 1.2, 1.1); bush(s*7.6, -1.9, .9); rock(s*7.9, -.2, .9); 
        pts = [(s*(7.3-i*.33), 3.0+i*.55, 2.9-.5*sin(i/8*pi)) for i in range(9)]; bulbs(pts, .06, ('#ffc93c', '#ff8fb3', '#7fd0ff'), .6)
    starfish(-7.5, -3.6, .3, .0, rot=.4); shell(7.4, -3.4, .4, .05); far_isle(-15, 22, 1.5); far_isle(14, 26, 1.8); cloud(-9.5, 30, 5.3, 1.25); cloud(7.5, 32, 5.6, 1.45); cloud(-1.5, 36, 5.1, .9)
    # 골키퍼들 (벌려 서기) + 공 + 슈터
    for i, a in enumerate(['penguin', 'bunny', 'bear', 'cat', 'frog']): animal(a, (i-2)*.92+.1, 1.9-.3*(i % 2), .66, 0, .03+(.35 if i == 3 else 0), 'happy' if i in (1, 3) else 'idle')
    bl = Vector((1.35, .2, 1.05)); ball(bl, .3, clay('#ffffff', .35, .1, 0, coat=.5))
    g = (1+5**.5)/2
    for v in [(0, 1, g), (0, 1, -g), (0, -1, g), (0, -1, -g), (1, g, 0), (1, -g, 0), (-1, g, 0), (-1, -g, 0), (g, 0, 1), (g, 0, -1), (-g, 0, 1), (-g, 0, -1)]:
        d = Vector(v).normalized(); d.rotate(Euler((.3, .5, .1))); o = cyl(bl+d*.285, .1, .05, clay('#33405e', .4, 0, 0, coat=.4), v=5); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    animal('octo_happy', -.35, -3.3, 1.25, pi+.25, .03)
    look((0, -14.2, 4.6), (0, 1.2, 1.35), 50)
def jr():   # 줄넘기: 노을 부두
    sky.h = .60; sky('#f58fae', '#ffdcA8', 1., '#ffe4de', .8); sun((-6, -3.5, 5.0), 2.9, '#ffd3a6', 6); area((-6, -12, 9), (0, 0, 1), 900, 8, '#ffe0d6')
    sea(-1.1, [(0, 0, 9, 3.6)], '#ffc9b8', '#e79ab4', '#c77fb0', foam=False, y0=0, far_d=40); ball((9, 90, 5.4), 5.2, clay('#ffe9a6', .9, 0, 0, sheen=0, emit=.75)); far_isle(-22, 46, 3, -1.1, '#c9a2c4', 2); far_isle(24, 52, 3.6, -1.1, '#c9a2c4', 1)
    for x, y, z, k in ((-22, 60, 13, 2.8), (-5, 62, 16.5, 2.4), (24, 64, 14.5, 3.0)): cloud(x, y, z, k, '#ffe9e4')
    w = wood('#eab27c', '#bd7f4c'); w2 = wood('#c58a58', '#95603a'); n = 30
    for i in range(n): box(((i-n/2+.5)*.62, 0, -.09), (.6, 6.4+R.uniform(-.12, .12), .18), w, (0, 0, 0), .03)
    for y in (-3.05, 3.05): box((0, y*.9, -.34), (18.6, .3, .3), w2)
    for i in range(9):
        x = (i-4)*2.25
        cyl((x, -2.9, -.75), .17, 1.6, w2, bev=.03); cyl((x, 3.05, .1), .16, 2.4, w2, bev=.04); ball((x, 3.05, 1.34), (.2, .2, .13), clay('#ff8f8f' if i % 2 else '#fff3df', .5, .1, 0))
        if i < 8: tube([(x, 3.05, 1.05), (x+1.12, 3.0, .74), (x+2.25, 3.05, 1.05)], .045, clay('#fff0d8', .8, .1, .2, 60))
    # 등불 줄
    for s in (-1, 1): cyl((s*8.1, 2.5, 2.2), .12, 4.6, w2, bev=.03)
    P = [(-8.1+16.2*i/12, 2.5-.0, 4.3-1.15*4*(i/12)*(1-i/12)) for i in range(13)]; tube(P, .02, clay('#7a5546', .7, 0, 0), res=4)
    for i, p in enumerate(P[1:-1]):
        c = ['#ffc94f', '#ff7f7f', '#ff93bd', '#ffe59a'][i % 4]; ball((p[0], p[1], p[2]-.36), (.23, .23, .26), clay(c, .5, .3, 0, emit=.55)); cyl((p[0], p[1], p[2]-.11), .1, .06, w2); cyl((p[0], p[1], p[2]-.62), .09, .05, w2)
    # 통·튜브·상자
    for x, y in ((-7.6, .9), (-6.9, 1.7), (7.5, 1.3)):
        cyl((x, y, .52), .44, 1.04, w2, bev=.06); [torus((x, y, z), .45, .035, clay('#9aa3b2', .35, 0, 0, metal=.6)) for z in (.22, .82)]
    box((7.9, .0, .38), (.95, .8, .76), w, (0, 0, .3)); 
    def ring(x, y, z, rot):
        e = empty((x, y, z), rot); torus((0, 0, 0), .42, .15, clay('#ffffff', .4, .2, 0, coat=.4), par=e)
        for a in range(4): ball((cos(a*pi/2+.4)*.42, sin(a*pi/2+.4)*.42, 0), (.17, .2, .17), clay('#ff6f7f', .4, .2, 0, coat=.4), (0, 0, a*pi/2+.4), par=e)
    ring(-6.75, 2.82, .72, (pi/2, 0, 0)); ring(6.75, 2.82, .72, (pi/2, 0, 0))
    animal('octo_happy', -5.1, -.2, 1.45, .55); animal('crab_happy', 5.2, -.2, 1.6, -.4)
    rp = [(-3.95, -.45, 1.5), (-2.6, -.75, .42), (0, -1.0, .1), (2.6, -.75, .42), (4.0, -.45, 1.35)]; tube(rp, .055, clay('#ff6f7f', .6, .1, .3, 30)); 
    for i in range(1, 40, 2):
        u = i/40; x = -3.95+7.95*u; pass
    for i, (a, x, y, z) in enumerate((('hamster', -2.5, .35, .5), ('koala', -1.45, -.1, .62), ('bunny', -.4, .4, .75), ('panda', .7, -.1, .72), ('chick', 1.75, .4, .6), ('tiger', 2.75, 0, .5), ('pig', -1.95, 1.45, .55), ('cat', .1, 1.55, .7), ('frog', 1.95, 1.5, .6))): animal(a, x, y, .66, R.uniform(-.25, .25), z, 'happy' if i % 3 else 'idle')
    look((0, -14.5, 4.0), (0, 0, 1.55), 53)
def ld():   # 땅따먹기: 도톰한 블록 섬
    sky.h = .5; sky(); sun((-5, -4, 9)); rows = ['..#####..', '.#######.', '#########', '#########', '####o####', '#########', '#########', '.#######.', '..#####..']
    W = len(rows[0]); H = len(rows); sh = [(0, 0, 5.4, 5.3), (-9.3, 1.8, 1.7, 1.5), (9.4, -1.6, 1.8, 1.5)]; sea(-.62, sh, y0=-2, far_d=20)
    island(5.45, 5.35, .6, -.1, 0, 0, .035, 4, sand_mat()); g1, g2 = clay('#8fe06a', .8, .2, .14, 40, .4, var='#7ad257', vs=5), clay('#74cf58', .8, .2, .14, 40, .4); soil = clay('#d39a62', .85, .05, .16, 12, var='#b97e49', vs=3)
    rd = [clay('#ff5f78', .5, .25, .05, coat=.15), clay('#ff7f93', .5, .25, .05, coat=.15)]; bl = [clay('#4f8dff', .5, .25, .05, coat=.15), clay('#70a6ff', .5, .25, .05, coat=.15)]
    red = {(0, y) for y in range(2, 7)} | {(1, y) for y in range(1, 8)} | {(2, y) for y in range(0, 8)} | {(3, 0), (3, 1), (3, 3), (3, 4), (3, 6)}; blue = {(8, y) for y in range(2, 7)} | {(7, y) for y in range(1, 8)} | {(6, y) for y in range(1, 9)} | {(5, 2), (5, 5), (5, 6), (5, 7), (5, 3)}
    T = {}
    for j, r_ in enumerate(rows):
        for i, ch in enumerate(r_):
            if ch != '#': continue
            x, y = i-(W-1)/2, (H-1)/2-j; t = 'r' if (i, j) in red else 'b' if (i, j) in blue else 'g'; h = .5+(.0 if t == 'g' else .12+.13*R.randrange(3)); T[i, j] = h-.1
            box((x, y, -.1+h*.36), (.94, .94, h*.72), soil if t == 'g' else (rd if t == 'r' else bl)[0], bev=.09); m = (g1 if (i+j) % 2 else g2) if t == 'g' else (rd if t == 'r' else bl)[(i+j) % 2]; box((x, y, -.1+h-.13), (.95, .95, .26), m, bev=.1)
            if t == 'g' and R.random() < .3: flower(x+R.uniform(-.3, .3), y+R.uniform(-.3, .3), .09, h-.05, R.choice(['#ffffff', '#ffd35c', '#ff9fc0']), .4)
            if t != 'g':
                for d in range(max(1, round((h-.62)/.13)+1)): ball((x-.26+d*.26, y-.3, h-.1), (.07, .07, .035), clay('#ffffff', .4, .1, 0), seg=16)
    cyl((0, 0, -.08), .52, .1, clay('#ffffff', .6, .1, .05)); cyl((0, 0, -.03), .43, .06, clay('#7fe6e6', .12, .1, .05, coat=.8))
    def castle(x, y, z, c):
        s = sand_mat('#fbdc9c', '#eec27a', .5); cyl((x, y, z+.28), .30, .56, s, .26); [box((x+cos(a)*.24, y+sin(a)*.24, z+.62), (.12, .12, .14), s, (0, 0, a), .02) for a in [k*tau/6 for k in range(6)]]
        for sx in (-1, 1): cyl((x+sx*.34, y-.18, z+.18), .15, .36, s, .13); cyl((x+sx*.34, y-.18, z+.47), .17, .24, clay(c, .5, .2, .05), .01)
        box((x, y-.27, z+.14), (.16, .06, .26), clay('#8a5c34', .7, 0, 0), bev=.03); flag(x, y, 1.05, c, z+.45, 1, .5)
    castle(-4, 0, T[0, 4], '#ff4d6d'); castle(4, 0, T[8, 4], '#3d7bff')
    for a, i, j, m in (('penguin', 2, 2, 'happy'), ('bear', 3, 4, 'idle'), ('cat', 1, 6, 'happy'), ('pig', 3, 6, 'idle'), ('tiger', 2, 4, 'idle'), ('frog', 5, 3, 'happy'), ('panda', 6, 5, 'idle'), ('bunny', 5, 6, 'happy'), ('koala', 7, 2, 'idle'), ('fox', 6, 7, 'happy')): animal(a, i-4, 4-j-.05, .5, R.uniform(-.4, .4), T.get((i, j), .3), m)
    for cx, cy in ((-9.3, 1.8), (9.4, -1.6)): island(1.6, 1.35, .5, -.25, cx, cy, .08, int(cx)); palm(cx-.2, cy+.2, 2.1, 1 if cx > 0 else -1, -.27); bush(cx+.7, cy-.1, .6, -.27); rock(cx-.8, cy-.5, .6, -.27)
    # 돛단배·산호·튜브
    def boat(x, y, c, r):
        e = empty((x, y, -.45), (0, 0, r)); w = wood(); ball((0, 0, .12), (.85, .36, .3), w, par=e); ball((0, 0, .3), (.72, .27, .16), clay('#8a5a36', .8, 0, .1), par=e); cyl((0, 0, 1.0), .04, 1.7, w, par=e)
        o = poly([(.06, .2), (.95, .3), (.06, 1.65)], .05, clay('#fffaf0', .8, .1, .1), 0, .02, par=e); o.rotation_euler = (pi/2, 0, 0); o.location = (0, 0, .15); o = poly([(-.06, .2), (-.7, .3), (-.06, 1.35)], .05, clay(c, .8, .1, .1), 0, .02, par=e); o.rotation_euler = (pi/2, 0, 0); o.location = (0, 0, .15)
    boat(-8.4, -3.2, '#ff8f9f', .3); boat(8.6, 3.4, '#8fc4ff', -.3)
    for x, y, c in ((-6.9, -1.2, '#ff9db3'), (-6.4, 4.0, '#c3a6ff'), (6.6, -4.4, '#ffb86b'), (6.8, 1.5, '#ff9db3'), (-7.6, 4.9, '#ffb86b'), (3.6, -6.3, '#c3a6ff'), (-4.4, -6.2, '#ff9db3')):
        for k in range(6): a = R.uniform(0, tau); q = R.uniform(.05, .3); ball((x+cos(a)*q, y+sin(a)*q, -.56), (.13, .13, .24), clay(c, .6, .3, .1), (R.uniform(-.4, .4), R.uniform(-.4, .4), 0), 18)
    look((0, -15.5, 15.6), (0, -.15, 0), None, ortho=17.6)
def tw():   # 줄다리기: 모래 경기장 + 물웅덩이
    sky.h = .66; sky(); sun((-5, -5, 8)); island(9.0, 4.9, .6, 0, 0, .2, .025, 7); sea(-.5, [(0, .2, 9.0, 4.9)], y0=4)
    # 가운데 물웅덩이
    poly(ell(1.75, 2.35, 80, .05, 3, 0, .1), .10, sand_mat('#f6d79b', '#e9c07c', .3), .055, .05); poly(ell(1.5, 2.05, 80, .05, 3, 0, .1), .10, clay('#5fdce0', .08, .1, .12, 3, 0, coat=1.), .075, .02)
    for x, y, r in ((-.5, .6, .28), (.55, -.5, .24)): torus((x, y, .078), r, .012, clay('#e8fffb', .2, 0, 0)); torus((x, y, .078), r*1.6, .008, clay('#e8fffb', .2, 0, 0))
    animal('puffer', .1, 1.25, .8, -.2, .0)
    for s, c, c2 in ((-1, '#ff8fa3', '#ffb7c4'), (1, '#7fb0ff', '#aecdff')):
        for i in range(8): box((s*(2.55+i*.66), .1, .02), (.67, 3.5, .10), clay(c if i % 2 else c2, .85, .15, .14, 50, .5), bev=.03)
        for y in (-1.72, 1.92): box((s*4.87, y, .05), (5.5, .13, .14), clay('#fff6ea', .7, .1, .05), bev=.05)
        animal_row = (('tiger', 'bear', 'pig', 'fox', 'hamster') if s < 0 else ('penguin', 'koala', 'frog', 'cat', 'panda'))
        for i, a in enumerate(animal_row): animal(a, s*(2.65+i*1.12), -.35+.42*(i % 2), .78, -s*.75, .07, 'happy' if i % 2 else 'idle', roll=s*.16)
        flag(s*7.8, 3.0, 3.0, '#ff4d6d' if s < 0 else '#3d7bff', 0, -s, 1.25)
        e = empty((s*6.3, 3.25, 0)); cyl((0, 0, .5), .48, .8, clay('#ff6f7f' if s < 0 else '#5a93ff', .45, .15, 0, coat=.3), par=e, bev=.04); cyl((0, 0, .92), .5, .08, clay('#fff6ea', .6, .1, .05), par=e, bev=.02); torus((0, 0, .12), .48, .05, clay('#ffcf4a', .35, .1, 0, coat=.4), par=e); torus((0, 0, .9), .49, .05, clay('#ffcf4a', .35, .1, 0, coat=.4), par=e)
        palm(s*8.3, 1.2, 3.0, -s*.7); bush(s*7.9, -1.7, .9); bush(s*4.2, 3.6, 1.0); rock(s*8.3, -.6, .8); balloon(s*5.0, 3.6, 2.4, '#ffd35c'); balloon(s*4.6, 3.7, 2.9, '#ff9fc0' if s < 0 else '#9fd0ff'); tube([(s*5.0, 3.6, 2.0), (s*4.8, 3.6, .8)], .008, clay('#ffffff', .6, 0, 0))
    bunting((-7.8, 3.0, 2.95), (0, 3.6, 3.3), .45, 13); bunting((0, 3.6, 3.3), (7.8, 3.0, 2.95), .45, 13); cyl((0, 3.6, 1.65), .06, 3.3, clay('#ffffff', .4, .1, 0)); ball((0, 3.6, 3.34), .13, clay('#ffcf4a', .3, .1, 0, coat=.5))
    # 줄
    m = clay('#d9a45f', .85, .05, .3, 40, var='#bd8544', vs=12); tube([(-7.9, -.62, .75), (-4, -.62, .82), (0, -.62, .80), (4, -.62, .82), (7.9, -.62, .75)], .075, m)
    for i in range(75): ball((-7.8+i*.21, -.62, .80), (.12, .085, .085), m, (0, .6, 0), 12)
    o = poly([(-.2, 0), (.2, 0), (.2, -.55), (0, -.42), (-.2, -.55)], .05, clay('#ff4d6d', .7, .1, .05), 0, .015); o.location = (0, -.74, .78); o.rotation_euler = (pi/2, 0, 0)
    for x, y, c, r in ((-6.4, -3.1, '#ff8c6b', .2), (5.6, -3.3, '#ffb86b', 1)): starfish(x, y, .28, .06, c, r)
    shell(-2.6, -3.5, .34, .05); shell(7.0, -2.7, .32, .05, '#cdbbff'); far_isle(-15, 24, 1.7); far_isle(13, 28, 2.0); cloud(-7, 30, 5.5, 1.25); cloud(5, 32, 5.9, 1.45); cloud(20, 36, 5.3, 1.1)
    look((0, -14.6, 4.9), (0, .3, 1.45), 54)
def plaza_decor():
    far_isle(-16, 24, 1.8); far_isle(15, 28, 2.1); cloud(-7, 30, 5.7, 1.1); cloud(6, 32, 6.0, 1.3); cloud(21, 36, 5.5, 1.0)
def nc():   # 눈치게임: 조개 모자이크 광장 + 돌계단
    sky.h = .7; sky(); sun((-5, -5, 8)); island(9.3, 5.8, .6, 0, 0, .3, .025, 9); sea(-.5, [(0, .3, 9.3, 5.8)], y0=4); plaza_decor()
    st = [clay(c, .75, .08, .14, 9, .3, var=v, vs=2) for c, v in (('#f3dfd3', '#e6cbbd'), ('#ecd6e6', '#dcc3d8'), ('#d9e2f2', '#c5d2e6'))]
    for k in range(3):     # 반원 계단 (돌 블록)
        r = 6.2+k*.8; h = .42+k*.42; n = 20
        for i in range(n):
            a = pi*(.045+.91*(i+.5)/n); x, y = cos(a)*r*1.08, sin(a)*r*.60+.15; box((x, y, h/2), (r*1.08*pi*.91/n*.97, .8, h), st[k], (0, 0, math.atan2(cos(a)*.60, -sin(a)*1.08)), .06)
    cy = -.35; cyl((0, 0, -.02), 5.55, .16, clay('#fff3df', .7, .1, .08), bev=.05).scale = (1.05, .60, 1); bpy.context.view_layer.update()
    # 모자이크: 부채 조개 무늬
    cols = [['#ffb3c4', '#ffc7d3', '#ff9fb5'], ['#fff1d8', '#ffe7bf', '#fff8ea'], ['#a9e6e0', '#bff0ea', '#93dcd6'], ['#cfc0ff', '#dccfff', '#bfaefb'], ['#ffdf9a', '#ffe9b5', '#ffd27a']]
    pe = empty((0, 0, 0), (0, 0, 0), (1.05, .60, 1))
    for ring in range(1, 26):
        rr = ring*.245; n = max(6, int(rr*tau/.27))
        for i in range(n):
            a = (i+.5*(ring % 2))/n*tau; x, y = cos(a)*rr, sin(a)*rr
            if x*x/(5.4*5.4)+y*y/(5.4*5.4) > 1: continue
            d = Vector((x, y+4.6)); L = d.length; ang = math.atan2(d.x, d.y); inside = L < 7.9 and abs(ang) < .92; rib = int((ang+.92)/.23)
            e = math.sqrt(x*x+y*y)/5.4
            pal = cols[3] if e > .93 else cols[2] if not inside else (cols[0] if rib % 2 else cols[1]); pal = cols[4] if (inside and L > 7.55) or L < .75 else pal
            box((x, y, .075+R.uniform(-.006, .006)), (round(rr*tau/n-.028, 2), .222, .05), clay(R.choice(pal), .42, .15, .02, coat=.35), (0, 0, a+pi/2), .02, pe)
    names = ANI*2; q = 0
    for row, (y, n) in enumerate(((1.55, 6), (.25, 7), (-1.15, 6))):
        for i in range(n): animal(names[q], (i-(n-1)/2)*1.32, y, .72, R.uniform(-.2, .2), .1+(.45 if q in (8, 15) else 0), 'happy' if q in (3, 8, 15) else 'idle'); q += 1
    for i, (a, x, k) in enumerate((('fan_star', -4.9, 0), ('fan_jelly', -3.4, 1), ('fan_fish', -1.8, 2), ('fan_seal', 0, 2), ('fan_star', 1.8, 2), ('fan_jelly', 3.4, 1), ('fan_fish', 4.9, 0))): r = 6.2+k*.8; animal(a, x, sin(math.acos(x/(r*1.08)))*r*.60+.1, .7, 0, .42+k*.42)
    # 떠 있는 숫자 공
    ball((0, 2.2, 5.0), .95, clay('#ffcf4a', .3, .2, 0, coat=.6)); torus((0, 1.72, 4.9), .70, .06, clay('#ffffff', .3, .1, 0, coat=.5), (pi/2-.1, 0, 0)); text('7', (0, 1.24, 4.87), 1.05, clay('#4a3550', .4, 0, 0), (pi/2-.1, 0, 0), .06)
    for s in (-1, 1): palm(s*8.3, .6, 3.0, -s*.7); bush(s*7.4, -1.9, 1.1); bush(s*6.0, -3.4, .8); rock(s*8.3, -1.2, .8)
    starfish(-4.2, -4.3, .28, .05, rot=.4); shell(4.0, -4.4, .36, .06); look((0, -15.2, 6.2), (0, .35, 2.15), 53)
def rx():   # 반응속도: 나무 결투 무대
    sky.h = .7; sky('#6cb8f5', '#e6f3ff'); sun((-5, -5, 8)); island(9.4, 5.6, .6, 0, 0, .3, .025, 12); sea(-.5, [(0, .3, 9.4, 5.6)], y0=4); plaza_decor()
    w, w2 = wood('#edb77f', '#c78750'), wood('#b97a4a', '#8d5835'); X, Yf, Yb, Z = 6.5, -2.9, 2.9, .6
    box((0, 0, Z/2-.04), (2*X-.1, Yb-Yf-.1, Z-.08), w2, bev=.05)
    for i in range(22): box(((i-10.5)*2*X/22, 0, Z-.06), (2*X/22-.02, Yb-Yf, .14), w, bev=.02)
    for i in range(14): box(((i-6.5)*2*X/14, Yf-.02, .24), (2*X/14-.03, .1, .5), clay('#ff8fa3' if i % 2 else '#fff3e2', .6, .15, .06), bev=.03)
    box((0, Yf-.02, Z-.02), (2*X+.2, .2, .2), w2, bev=.05)
    n = 27; bulbs([((i-13)*2*X/26, Yf-.14, Z+.0) for i in range(n)], .075, ('#ffc93c', '#ffe48a'), .8, False)
    for s in (-1, 1): bulbs([(s*(X+.05), Yf+.35+i*.45, Z+.06) for i in range(13)], .07, ('#ffc93c', '#ffe48a'), .8, False)
    for s, c, c2 in ((-1, '#ff6f8f', '#ffc2d0'), (1, '#4f93ff', '#bcd8ff')):
        e = cyl((s*3.25, -.05, Z+.035), 2.05, .07, clay(c2, .6, .15, .05), bev=.03); e.scale = (1, .82, 1); e = cyl((s*3.25, -.05, Z+.06), 1.75, .07, clay(c, .6, .15, .05), bev=.03); e.scale = (1, .82, 1)
        o = poly(star_pts(1.15, .55), .05, clay('#fff6ea', .6, .1, .05), Z+.12, .02); o.location.x = s*3.25; o.location.y = -.05; o.scale = (1, .82, 1)
        # 무대 기둥 + 커튼
        cyl((s*6.15, 2.6, 2.5), .16, 3.9, w2, bev=.04); ball((s*6.15, 2.6, 4.55), .24, clay('#ffcf4a', .3, .1, 0, coat=.5))
        for i in range(6): cyl((s*(5.95-i*.24), 2.68+.05*(i % 2), 2.45), .17, 3.6-i*.05, clay(c, .75, .15, .05, sheen=.6), r2=.13)
        torus((s*5.35, 2.62, 1.75), .72, .07, clay('#ffcf4a', .35, .1, 0, coat=.4), (0, 0, 0), (1, .4, 1))
        flag(s*7.6, 2.2, 3.1, c, 0, s*-1, 1.0); palm(s*8.5, .6, 2.8, -s*.6); bush(s*7.7, -1.9, 1.0); rock(s*8.4, -1.0, .7)
    for i in range(11):      # 위쪽 물결 가림막
        x = (i-5)*1.12; ball((x, 2.62, 4.18), (.62, .12, .42), clay('#ff8fa3' if i % 2 else '#fff3e2', .7, .15, .05))
    box((0, 2.6, 4.45), (12.6, .26, .28), w2, bev=.08); bulbs([((i-9)*.66, 2.42, 4.45) for i in range(19)], .065, ('#ffc93c',), .8, False)
    # 큰 신호등
    cyl((0, 2.2, 1.6), .16, 2.2, clay('#fff3e2', .5, .1, 0, coat=.3)); [torus((0, 2.2, 1.0+i*.42), .165, .05, clay('#ff8fa3', .5, .1, 0)) for i in range(4)]
    box((0, 2.0, 3.25), (3.5, .6, 1.3), clay('#4a4668', .45, .1, .03, coat=.35), bev=.28)
    for i, (c, em) in enumerate((('#ff6b6b', .0), ('#ffcf4a', .0), ('#3be07a', .75))): torus(((i-1)*1.08, 1.68, 3.25), .43, .06, clay('#343050', .5, 0, 0), (pi/2, 0, 0)); ball(((i-1)*1.08, 1.72, 3.25), (.40, .17, .40), clay(c if em else {'#ff6b6b': '#b85560', '#ffcf4a': '#b89a55'}[c], .25, .2, 0, coat=.6, emit=em))
    area((1.1, .8, 3.1), (1.0, -1.5, .6), 60, .5, '#7dffb0')
    for i, a in enumerate(('panda', 'pig', 'cat', 'bear', 'chick', 'penguin', 'fox', 'koala')): s = -1 if i < 4 else 1; k = i % 4; animal(a, s*(1.9+(k % 2)*1.35+(k//2)*.7), .75-1.45*(k//2), .76, -s*.25, Z+.1+(.4 if i in (1, 6) else 0), 'happy' if i in (1, 6) else 'idle')
    starfish(-4.4, -4.2, .28, .05, rot=.4); shell(4.2, -4.3, .36, .06); look((0, -14.8, 5.2), (0, .3, 1.95), 50)
def ch():   # 의자 뺏기: 회전목마 느낌 무대
    sky.h = .7; sky('#6cb8f5', '#ffe9f2'); sun((-5, -5, 8)); island(9.4, 5.8, .6, 0, 0, .3, .025, 15); sea(-.5, [(0, .3, 9.4, 5.8)], y0=4); plaza_decor(); K = .62
    def disc(r, z, h, m, bev=.05): o = cyl((0, 0, z-h/2), r, h, m, bev=bev, v=128); o.scale = (1.12, K*1.12, 1); return o
    gold = clay('#ffc94a', .28, .1, 0, coat=.6, metal=.35); disc(5.9, .28, .4, clay('#ffd7e3', .6, .15, .04)); 
    for i in range(48): a = (i+.5)/48*tau; box((cos(a)*5.72*1.12, sin(a)*5.72*K*1.12, .44), (.80 if abs(sin(a)) > .5 else .62, .2, .5), clay('#ff8fae' if i % 2 else '#fff6ec', .55, .15, .03), (0, 0, math.atan2(cos(a)*K, -sin(a))), .05)
    disc(5.72, .72, .16, gold); disc(5.55, .78, .16, clay('#fff0f5', .55, .15, .04)); disc(5.3, .81, .1, clay('#cdbbff', .5, .15, .04, coat=.2)); disc(3.75, .84, .1, clay('#fff6ec', .55, .15, .04)); disc(3.6, .86, .1, clay('#b9f0e4', .5, .15, .04, coat=.2))
    for i in range(12): a = i/12*tau; o = poly([(0, 0), (3.45*cos(a-.13), 3.45*sin(a-.13)), (3.45*cos(a+.13), 3.45*sin(a+.13))], .05, clay('#e2fbf4', .5, .15, .03), .885, .015); o.scale = (1.12, K*1.12, 1)
    bulbs([(cos(i/56*tau)*5.63*1.12, sin(i/56*tau)*5.63*1.12*K, .82) for i in range(56)], .085, ('#ffc93c', '#fff0a8', '#ff8fb3'), .8, False)
    # 가운데 기둥 + 리본 지붕
    cyl((0, 0, 1.5), .34, 1.4, clay('#fff6ec', .4, .15, 0, coat=.4), .28); [torus((0, 0, .98+i*.36), .345-.012*i, .05, clay('#ff8fae' if i % 2 else '#ffc94a', .35, .1, 0, coat=.4)) for i in range(4)]
    for i in range(16):
        a0, a1 = i/16*tau, (i+1)/16*tau; me = bpy.data.meshes.new('rf'); N = 6; vs = []; fs = []
        for j in range(N+1):
            u = j/N; rr = .15+1.95*u; z = 3.75-1.35*u**.75
            for a in (a0, (a0+a1)/2, a1): vs.append((cos(a)*rr, sin(a)*rr*.8, z+(.06*u if a not in (a0, a1) else 0)))
        for j in range(N):
            for k in range(2): b = j*3+k; fs.append((b, b+1, b+4, b+3))
        me.from_pydata(vs, [], fs); smooth(me); o = add(bpy.data.objects.new('rf', me), clay('#ff8fae' if i % 2 else '#fff6ec', .6, .15, .03)); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .05
        am = (a0+a1)/2; ball((cos(am)*2.1, sin(am)*2.1*.8, 2.36), (.21, .1, .22), clay('#ffc94a' if i % 2 else '#8fd8ff', .5, .15, 0), (0, 0, am+pi/2), 20)
    ball((0, 0, 3.86), .2, gold); o = poly(star_pts(.34, .16), .1, gold, 0, .03); o.location = (0, 0, 4.25); o.rotation_euler = (pi/2, 0, 0); cyl((0, 0, 2.1), .1, 1.2, gold)
    # 조개 의자 (진주빛)
    for i in range(9):
        a = i/9*tau-pi/2+.35; x, y = cos(a)*3.0*1.12, sin(a)*3.0*1.12*K; c = ['#ffb3c9', '#a9dcff', '#ffe09a'][i % 3]; f = math.atan2(x, -y)
        e = empty((x, y, .9), (0, 0, f*.55)); ball((0, .0, .16), (.50, .40, .17), clay(c, .28, .3, 0, coat=.7), par=e); ball((0, -.03, .26), (.40, .30, .10), clay('#fffaf4', .4, .3, 0, coat=.4), par=e); shell(0, .30, .66, .2, c, (pi/2-.18, 0, 0), e, .7)
    for i, a_ in enumerate(ANI[:11]): a = i/11*tau-pi/2; x, y = cos(a)*4.62*1.12, sin(a)*4.62*1.12*K; animal(a_, x, y, .74, (.95 if y < 1 else .8), .83+.16*(i % 2), 'happy' if i % 2 else 'idle')
    for s in (-1, 1):       # 스피커 + 음표
        box((s*7.6, 2.4, .85), (1.05, .8, 1.7), clay('#a78bfa', .45, .15, .02, coat=.3), (0, 0, -s*.25), .16)
        for z, r in ((1.2, .24), (.62, .36)): e = empty((s*7.6-s*.10, 1.99, z), (pi/2, 0, -s*.25)); torus((0, 0, 0), r, .06, clay('#ffcf4a', .35, .1, 0, coat=.4), par=e); ball((0, 0, 0), (r*.85, r*.85, .1), clay('#4a3f6b', .5, .1, 0), par=e)
        for dx, z, c in ((.2, 3.0, '#ff7fa0'), (-1.2, 3.7, '#5cb8ff')): x = s*(7.4+dx); ball((x, 2.2, z), (.22, .13, .17), clay(c, .35, .2, 0, coat=.5), (0, .35, 0)); cyl((x+.18, 2.2, z+.42), .04, .84, clay(c, .35, .2, 0, coat=.5)); ball((x+.32, 2.2, z+.74), (.2, .06, .09), clay(c, .35, .2, 0, coat=.5), (0, .6, 0))
        palm(s*8.7, .6, 2.9, -s*.6); bush(s*7.9, -2.0, .9); bush(s*6.3, 3.7, 1.0)
    look((0, -15.0, 6.3), (0, .1, 2.2), 52)
def dr():   # 그림 맞히기: 바닷가 화실
    sky.h = .6; sky(); sun((-5, -6, 8)); sea(-.6, [(0, 1.5, 11, 6)], y0=6); island(12, 7, .6, -.16, 0, .5, .02, 18); far_isle(-14, 24, 1.8); far_isle(16, 26, 2.0); cloud(-11, 28, 8.4, 2.0); cloud(11, 30, 9.4, 2.2)
    w, w2 = wood('#f0c08a', '#cf925a'), wood('#c98d58', '#9d683d')
    for i in range(16): box((0, -3.4+i*.44, -.09), (15.4, .42, .16), w, bev=.02)
    # 이젤 + 큰 종이
    e = empty((-.6, 1.4, 0), (-.13, 0, 0)); cw, chh = 7.0, 4.2
    for s in (-1, 1): box((s*2.9, .16, 2.75), (.24, .2, 6.0), w2, (0, -s*.07, 0), .05, e)
    box((0, .12, .78), (8.0, .5, .22), w2, bev=.06, par=e); box((0, .14, 5.32), (6.6, .22, .22), w2, bev=.06, par=e); box((0, .02, .95+chh/2), (cw+.34, .16, chh+.34), w2, bev=.07, par=e); box((0, -.09, .95+chh/2), (cw, .08, chh), clay('#fffdf6', .8, .1, .05, 60), bev=.03, par=e); box((0, -.02, 5.45), (1.0, .36, .34), clay('#ff8fa3', .45, .15, 0, coat=.3), bev=.1, par=e)
    c0 = Vector((0, -.15, .95+chh/2))
    def st(pts, c, r=.06): tube([c0+Vector((x, 0, z)) for x, z in pts], r, clay(c, .5, .15, .02), par=e, res=8)
    # 고래 그림 (크레파스 느낌)
    st([(-2.1, -.3), (-1.9, .45), (-1.0, .85), (.1, .75), (1.0, .2), (1.7, .15), (2.0, .75)], '#3f8cff', .075); st([(2.0, .75), (1.55, .95), (1.35, .65)], '#3f8cff', .075); st([(2.0, .75), (2.45, .9), (2.55, .5)], '#3f8cff', .075); st([(2.55, .5), (2.1, -.35), (1.0, -1.0), (-.6, -1.1), (-1.7, -.85), (-2.1, -.3)], '#3f8cff', .075)
    ball(c0+Vector((-1.35, -.02, .05)), (.12, .05, .14), clay('#33304a', .4, 0, 0), par=e); st([(-1.9, -.45), (-1.5, -.62), (-1.1, -.5)], '#ff6f8f', .055); st([(-.9, .95), (-.95, 1.35), (-1.35, 1.55)], '#5cd0ff', .055); st([(-.9, .95), (-.8, 1.4), (-.4, 1.55)], '#5cd0ff', .055)
    for i in range(5): st([(-3.0+i*1.25, -1.62), (-2.7+i*1.25, -1.45), (-2.4+i*1.25, -1.62), (-2.05+i*1.25, -1.75)], '#4fd3b0', .05)
    for i in range(8): a = i/8*tau; st([(2.55+cos(a)*.42, 1.55+sin(a)*.35), (2.55+cos(a)*.62, 1.55+sin(a)*.5)], '#ffb52e', .045)
    ball(c0+Vector((2.55, -.01, 1.55)), (.32, .05, .3), clay('#ffcf4a', .5, .1, .02), par=e)
    # 물감통·붓·팔레트·얼룩
    def can(x, y, c, s=1.):
        cyl((x, y, .36*s), .34*s, .72*s, clay('#eef2f7', .35, 0, 0, metal=.35), bev=.02); torus((x, y, .72*s), .34*s, .03, clay('#dfe5ee', .3, 0, 0, metal=.5)); cyl((x, y, .69*s), .31*s, .04, clay(c, .15, .2, 0, coat=.8)); box((x, y-.33*s, .36*s), (.42*s, .06, .36*s), clay(c, .4, .1, 0), bev=.02); tube([(x-.12*s, y-.34*s, .72*s), (x-.12*s, y-.38*s, .5*s), (x-.12*s, y-.385*s, .34*s)], .045*s, clay(c, .15, .2, 0, coat=.8), .06*s)
    for x, y, c, s in ((-5.6, -.1, '#ff5f7a', 1.1), (-4.75, -.9, '#3f8cff', 1.0), (3.9, -.9, '#ffc53d', 1.1), (4.85, -.2, '#4fd38a', 1.0), (4.6, -1.7, '#a77bff', .85)): can(x, y, c, s)
    cyl((5.95, -.9, .45), .36, .9, clay('#8fd8ff', .3, .2, 0, coat=.6), .4)
    for i, c in enumerate(('#ff5f7a', '#ffc53d', '#4fd38a', '#3f8cff')): a = (i-1.5)*.22; e2 = empty((5.95+(i-1.5)*.14, -.9, .5), (0, a, 0)); cyl((0, 0, .6), .04, 1.3, w2, par=e2); cyl((0, 0, 1.28), .055, .16, clay('#cfd6e2', .3, 0, 0, metal=.6), par=e2); ball((0, 0, 1.46), (.075, .075, .17), clay(c, .4, .1, .1), par=e2, seg=20)
    e3 = empty((-3.35, -2.3, .05), (0, 0, .3)); poly(ell(.95, .66, 60, .08, 5), .1, w2, .06, .04, par=e3)
    for i, c in enumerate(('#ff5f7a', '#ffc53d', '#4fd38a', '#3f8cff', '#a77bff')): a = i*.75+.3; ball((cos(a)*.62, sin(a)*.4, .08), (.16, .14, .07), clay(c, .2, .2, .05, coat=.7), par=e3, seg=20)
    for x, y, r, c in ((-4.4, -2.6, .3, '#5cb8ff'), (3.2, -2.5, .34, '#ffd35c'), (1.4, -2.9, .22, '#ff8fa3'), (-1.7, -2.9, .2, '#7fe0a8'), (5.4, -2.7, .26, '#c3a6ff')):
        poly(ell(r, r*.8, 40, .35, int(x*10), x, y), .02, clay(c, .2, .15, 0, coat=.7), .005, .008); ball((x+r*1.2, y+.1, .0), (r*.2, r*.16, .012), clay(c, .2, .15, 0, coat=.7), seg=16)
    animal('fox', -4.6, .55, .95, .55, 0, 'happy'); e4 = empty((-3.72, .02, 1.0), (.2, .9, .3)); cyl((0, 0, .35), .035, .9, w2, par=e4); ball((0, 0, .9), (.07, .07, .16), clay('#3f8cff', .4, .1, .1), par=e4, seg=20)
    for a, x, y, r in (('bunny', .1, -2.35, -.15), ('panda', 1.55, -2.0, -.3), ('koala', -1.35, -2.1, .15)): animal(a, x, y, .72, pi+r, 0)
    for s in (-1, 1): palm(s*7.6, 2.4, 3.6, -s*.6, -.1); bush(s*7.3, .9, 1.0, -.1)
    look((0, -13.6, 4.4), (0, .6, 2.45), 54)
def cer():   # 시상식: 밤바다 축제
    sky.h = .42; sky('#2b2770', '#9c6cd0', 1., '#cbbcff', .85); sun((-4, -7, 7), 1.5, '#fff0dc', 8); sea(-.55, [(0, 0, 11, 5.2)], '#7f78d8', '#4b4aa8', '#37348c', y0=4, far_d=30)
    island(11, 5.2, .6, -.04, 0, 0, .02, 21, sand_mat('#f3cfb4', '#d9a78f')); ball((-19, 60, 14.5), 3.1, clay('#fff3c9', .9, 0, .05, 2, emit=1.5))
    for i in range(110): x, z = R.uniform(-32, 32), R.uniform(6, 21); ball((x, 70, z), R.uniform(.05, .16), clay('#fffbe6', .5, 0, 0, emit=5), seg=8)
    for x, z, k in ((26, 8.5, 2.0), (-27, 8, 1.7)): cloud(x, 58, z, k, '#8c78cc')
    # 불꽃놀이
    for x, z, r, c in ((20, 15.5, 3.4, '#ff9cc6'), (-25.5, 10.8, 2.3, '#ffd45e'), (26.5, 11, 2.2, '#7fdcff')):
        for i in range(26):
            a = i/26*tau; k = 1 if i % 2 else .68
            for j in range(5): u = (j+2)/6*k; ball((x+cos(a)*r*u, 56, z+sin(a)*r*u-.25*u*u), .05+.05*j/4+.02, clay(c, .5, 0, 0, sheen=0, emit=1.1), seg=8)
    # 시상대
    for x, h, w, c, c2, t in ((0, 1.75, 2.7, '#ffc94a', '#ffe39a', '1'), (-2.75, 1.2, 2.5, '#7fb0ff', '#bcd8ff', '2'), (2.75, .85, 2.5, '#ff8fae', '#ffc7d7', '3')):
        box((x, 0, h/2), (w, 2.1, h), clay(c, .45, .2, .03, coat=.25), bev=.14); box((x, 0, h+.05), (w+.14, 2.24, .2), clay(c2, .5, .2, .03), bev=.08); o = poly(star_pts(.52, .25), .1, clay('#fffaf0', .5, .15, .02), 0, .04); o.location = (x, -1.07, h*.5); o.rotation_euler = (pi/2, 0, 0); text(t, (x, -1.17, h*.5-.02), .42, clay(c, .5, .1, 0), depth=.03)
        bulbs([(x-w/2+.12+i*(w-.24)/8, -1.12, h+.04) for i in range(9)], .055, ('#ffd85e',), 1.1, False)
    animal('panda', 0, 0, 1.12, 0, 1.9, 'happy'); animal('bunny', -2.75, 0, 1.0, .12, 1.35, 'happy'); animal('tiger', 2.75, 0, 1.0, -.12, 1.0, 'happy')
    def cup(x, y, z, s, c):
        g = clay(c, .2, 0, 0, metal=.7, coat=.4); cyl((x, y, z+.06*s), .24*s, .12*s, wood()); cyl((x, y, z+.2*s), .05*s, .2*s, g); ball((x, y, z+.5*s), (.25*s, .25*s, .27*s), g); cyl((x, y, z+.68*s), .25*s, .1*s, g, .28*s); [torus((x+k*.27*s, y, z+.54*s), .11*s, .03*s, g, (pi/2, 0, 0)) for k in (-1, 1)]
    cup(1.0, -.62, 1.9, 1.25, '#ffcf4a')
    # 풍선 아치 + 등불
    cs = ['#ff7f9f', '#ffd35c', '#7fd0ff', '#b99bff', '#7fe6b8']
    for i in range(29):
        a = pi*i/28; ball((cos(a)*5.7, 1.5+R.uniform(-.12, .12), .3+sin(a)*5.05), (.44, .44, .48), clay(cs[i % 5], .22, .3, 0, coat=.7)); 
        if i % 2: ball((cos(a)*5.32, 1.2, .3+sin(a)*4.7), .2, clay(cs[(i+2) % 5], .22, .3, 0, coat=.7), seg=24)
    w2 = wood('#a87048', '#7d5033')
    for s in (-1, 1):
        cyl((s*8.6, .8, 2.1), .11, 4.3, w2, bev=.03); P = [(s*(8.6-i*.40), .8+i*.05, 4.1-.55*sin(i/7*pi)+i*.05) for i in range(8)]; tube(P, .016, w2, res=3)
        for i, p in enumerate(P[1:-1]): ball((p[0], p[1], p[2]-.28), (.18, .18, .21), clay(['#ffc94f', '#ff86ab', '#7fcaff'][i % 3], .5, .3, 0, emit=.8), seg=24)
        palm(s*9.3, 2.4, 3.6, -s*.6); area((s*7.5, -6.5, 7.5), (0, 0, 2.2), 1300, .5, '#fff3e0', 40); area((s*6.5, 2.0, 7.0), (0, 0, 2.5), 700, .4, '#ff9fd0' if s < 0 else '#8fc8ff', 40)
        for k, (a, x, y) in enumerate((('fan_star', 5.2, -1.4), ('fan_seal', 6.4, -.4), ('fan_jelly', 7.5, -1.6), ('fan_fish', 6.3, -2.6))): animal(a, s*x, y, .85, -s*.35, .02+.25*(k % 2))
    area((0, -6, 8.5), (0, 0, 2.8), 2000, .5, '#fff8ea', 34); area((0, -12, 4), (0, 0, 1.5), 500, 7, '#fff0f4')
    for i in range(130): x, y, z = R.uniform(-7, 7), R.uniform(-3, 2.4), R.uniform(.3, 7); o = box((x, y, z), (.13, .09, .015), clay(cs[i % 5], .5, .1, 0, emit=.35), (R.uniform(0, 3), R.uniform(0, 3), R.uniform(0, 3)), 0)
    look((0, -14.2, 3.7), (0, 0, 2.75), 51)
def mg():   # 무궁화: 산호 둑길 + 문어 섬
    sky.h = .62; sky(); sun((-5, -4, 8)); L = 26.; Wd = 3.2; Y0 = -8.
    sea(-.55, [(0, 6, 4.6, 15), (0, 20.5, 7.5, 4.2)], y0=6, far_d=40)
    poly([(-4.2, Y0-6), (4.2, Y0-6), (4.0, 17), (-4.0, 17)], .6, sand_mat(), -.03, .2); island(7.4, 4.0, .7, .04, 0, 20.6, .04, 23)
    cs = [('#ff9fb3', '#ffb5c4'), ('#9cc4ff', '#b3d2ff'), ('#ffdc93', '#ffe6ac'), ('#a5ecc6', '#bcf3d5')]; n = 17
    for k in range(4):
        for i in range(n): y = Y0-3+i*1.55; box(((k-1.5)*1.62, y, .0), (1.57, 1.5, .14), clay(cs[k][i % 2], .7, .15, .1, 22, .4), bev=.05)
    for s in (-1, 1): 
        for i in range(27): ball((s*3.42, Y0-3+i*.98, .04), (.2, .3, .17), clay('#fff6ea' if i % 2 else '#ffd3dc', .6, .15, .1), seg=20)
    for i in range(14):
        for j in range(2): box(((i-6.5)*.48, 15.6+j*.42, .09), (.47, .41, .08), clay('#ffffff' if (i+j) % 2 else '#4a4668', .5, .1, .02), bev=.015)
    for s in (-1, 1): cyl((s*3.7, 15.8, 1.5), .1, 3., clay('#fff6ea', .4, .1, 0, coat=.4)); ball((s*3.7, 15.8, 3.05), .18, clay('#ffcf4a', .3, .1, 0, coat=.5))
    bunting((-3.7, 15.8, 2.95), (3.7, 15.8, 2.95), .35, 13, s=.24)
    # 산호·조개·바위 (둑길 양옆)
    cc = ['#ff8fa8', '#ffb067', '#b99bff', '#ff7f7f', '#6fdcc4']
    for i in range(26):
        s = -1 if i % 2 else 1; y = Y0-1+i*.95; x = s*R.uniform(4.5, 5.6); c = cc[i % 5]; k = R.uniform(.8, 1.35)
        if i % 4 == 0: rock(x, y, 1.3*k, -.45)
        elif i % 4 == 1:
            for j in range(7): a = R.uniform(0, tau); q = R.uniform(0, .3)*k; h = R.uniform(.5, 1.0)*k; tube([(x+cos(a)*q*.3, y+sin(a)*q*.3, -.5), (x+cos(a)*q, y+sin(a)*q, -.5+h*.6), (x+cos(a)*q*1.7, y+sin(a)*q*1.7, -.5+h)], .10*k, clay(c, .6, .3, .12, 25), .075*k); ball((x+cos(a)*q*1.7, y+sin(a)*q*1.7, -.5+h), .1*k, clay(c, .6, .3, .12, 25), seg=16)
        elif i % 4 == 2:
            for j in range(5): a = j/5*tau; ball((x+cos(a)*.28*k, y+sin(a)*.28*k, -.3), (.27*k, .27*k, .3*k), clay(c, .6, .3, .3, 12), seg=24)
        else: shell(x, y, .75*k, -.3, '#ffc2d1' if i % 8 == 3 else '#cdbbff', (1.0, 0, s*.3))
    animal('octo_hat', 0, 19.8, 3.3, pi+.0, .05)
    for s in (-1, 1): palm(s*5.0, 21.6, 5.2, -s*.7, .0); palm(s*6.4, 20.4, 4.0, s*.3, .0); bush(s*4.4, 19.0, 1.7, .0); bush(s*2.9, 21.6, 1.6)
    for i, (a, x, y) in enumerate((('hamster', -2.45, 3.2), ('penguin', -.8, 5.8), ('cat', .85, 2.4), ('bear', 2.4, 4.9), ('bunny', -2.35, -.9), ('pig', -.75, .6), ('frog', .9, -1.9), ('fox', 2.45, .1), ('tiger', -.9, -4.2), ('koala', 2.3, -3.9), ('panda', -2.6, -4.9))): animal(a, x, y, .82, pi+R.uniform(-.2, .2), .08+(.12 if i % 2 else 0))
    far_isle(-21, 48, 3.0, -.5); far_isle(23, 54, 3.4, -.5); cloud(-15, 62, 21, 3.8); cloud(16, 66, 23, 4.4); cloud(-2, 70, 27, 2.6)
    look((0, -17.5, 7.4), (0, 9, 1.9), 45)
SC = {k: v for k, v in globals().items() if callable(v) and k in ('bk', 'jr', 'ld', 'tw', 'nc', 'rx', 'ch', 'dr', 'cer', 'mg')}
if __name__ == '__main__':
    n = sys.argv[1]; w = int(sys.argv[2]); spp = int(sys.argv[3]); SC[n](); os.makedirs(WORK+'/out', exist_ok=True); render('%s/out/%s.png' % (WORK, n), w, w*9//16, spp)
