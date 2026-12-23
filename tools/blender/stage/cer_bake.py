# 시상식(/ceremony.js) 무대 굽기 — 시안 scenes.py cer() 를 게임에 맞게 나눔.
#   python cer_bake.py bg   <가로px> <샘플>    하늘·바다·모래 (불투명, 아치·야자수는 그림자만)      → cer/bg.webp
#   python cer_bake.py arch <가로px> <샘플>    풍선 아치·야자수·등불 (투명) — 실시간 불꽃이 이 뒤에서 터진다 → cer/arch.webp
#   python cer_bake.py bits <배율>   <샘플>    시상대 3색·별·트로피·왕관·응원단 (투명, 조각마다 PNG) → cer_pack.py 로 한 장에 모음
# 화면 약속(1280×720 기준, ceremony.js 의 BK 와 같게): 수평선 .45H, 모래 시작 ≈ .67H, 시상대 바닥 .90H, 아치 꼭대기 ≈ .19H
import sys, json; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from kit import *
R = random.Random(3); MODE = sys.argv[1]; OUT = os.environ.get('OUT', WORK)
CS = ['#ff7f9f', '#ffd35c', '#7fd0ff', '#b99bff', '#7fe6b8']; POD = {1: ('#ffbf38', '#ffe191'), 2: ('#659cf5', '#aecfff'), 3: ('#fa759c', '#ffbdd0')}
CAM = ((0, -14.2, 3.7), (0, 0, 2.75), 51)
def lights(k=1.):
    sky.h = .44; sky('#1f1c5e', '#a56fd6', 1., '#cbbcff', .85*k); sun((-4, -7, 7), 1.5*k, '#fff0dc', 8)
    for s in (-1, 1): area((s*7.5, -6.5, 7.5), (0, 0, 2.2), 1300*k, .5, '#fff3e0', 40); area((s*6.5, 2.0, 7.0), (0, 0, 2.5), 700*k, .4, '#ff9fd0' if s < 0 else '#8fc8ff', 40)
    area((0, -6, 8.5), (0, 0, 2.8), 2000*k, .5, '#fff8ea', 34); area((0, -12, 4), (0, 0, 1.5), 500*k, 7, '#fff0f4')
def snap(fn):       # 이 함수가 새로 만든 물체들
    old = set(bpy.data.objects); fn(); return [o for o in bpy.data.objects if o not in old]
def camera_only(objs, v):
    for o in objs: o.visible_camera = v
LAMPS = []          # 등불 자리 (화면 0~1) — 실시간으로 반짝이게
def back():
    sea(-.55, [(0, 0, 14, 8.6)], '#8d86e6', '#5450b8', '#37348c', y0=6, far_d=34); island(14, 8.6, .6, -.04, 0, 0, .02, 21, sand_mat('#eab9a4', '#c98d86', .8))
    m = (6.1, 60, 16.1); ball(m, 2.05, clay('#ffe3a6', .9, 0, .05, 2, emit=.62)); [ball((m[0]+x, 58.2, m[2]+z), (r, .3, r), clay('#f6cf8c', .9, 0, 0, emit=.5), seg=20) for x, z, r in ((-.7, .5, .42), (.6, -.5, .55), (.5, .95, .26), (-.5, -.95, .3))]      # 달: 왼쪽 위 제목·오른쪽 위 막대를 피한 자리
    for i in range(150): x, z = R.uniform(-34, 34), R.uniform(6.5, 24); ball((x, 70, z), R.choice([.05, .06, .08, .11, .15]), clay('#fffbe6', .5, 0, 0, emit=4), seg=8)
    for x, z, k in ((27, 10.5, 2.2), (-28.5, 9.0, 1.8), (13, 7.4, 1.2), (-12, 7.0, 1.0)): cloud(x, 58, z, k, '#8c78cc')
    for x, y, s in ((-20, 38, 1.7), (21, 42, 2.0)): far_isle(x, y, s, -.5, '#6f63c0')
    # 모래 위 작은 것들 (시상대가 오가는 가운데는 비움)
    for x, y, s, c, r in ((-7.6, 2.6, .3, '#ff8a6b', .3), (6.9, 3.4, .26, '#ffb347', 1.), (4.2, 5.2, .2, '#ff9cc0', .6), (-3.6, 5.6, .2, '#ffb347', 0)): starfish(x, y, s, .05, c, r)
    for x, y, s, c in ((-5.4, 4.6, .24, '#ffc2d1'), (7.9, 2.2, .26, '#cdbbff'), (1.6, 6.4, .18, '#ffe2c4')): shell(x, y, s, .06, c, (.5, 0, x))
    for i in range(150):
        x, y = R.uniform(-9.5, 9.5), R.uniform(-4.5, 6.5); box((x, y, .012), (.13, .08, .012), clay(CS[i % 5], .5, .1, 0, emit=.12), (R.uniform(-.2, .2), R.uniform(-.2, .2), R.uniform(0, 3)), 0)
def front():
    # 풍선 아치: 굵은 풍선 + 사이 작은 풍선. 발치는 뭉치
    n = 31; ax, az, y0 = 6.0, 4.42, 1.5
    P = lambda a: (cos(a)*ax, .25+sin(a)**.92*az)
    for i in range(n):
        a = pi*i/(n-1); x, z = P(a); s = R.uniform(.40, .455); ball((x, y0+R.uniform(-.15, .15), z), (s, s, s*1.08), clay(CS[i % 5], .22, .3, 0, coat=.7), (0, pi/2-a, 0))
        if i % 2: k = .93 if i % 4 == 1 else 1.065; ball((cos(a)*ax*k, y0-.42, .25+sin(a)**.92*az*k), R.uniform(.17, .22), clay(CS[(i+2) % 5], .22, .3, 0, coat=.7), seg=24)
    for s in (-1, 1):
        for j in range(8): r = R.uniform(.26, .46); ball((s*ax+R.uniform(-.75, .75), y0+R.uniform(-.7, .5), r*.95+(.55 if j % 3 == 0 else 0)), (r, r, r*1.08), clay(CS[(j*2+(s > 0)) % 5], .22, .3, 0, coat=.7))
        # 등불 줄: 기둥(화면 밖 가까이) → 아치 어깨
        w2 = wood('#a87048', '#7d5033'); px = s*8.75
        cyl((px, .4, 2.6), .11, 5.4, w2, bev=.03); ball((px, .4, 5.35), .2, clay('#ffcf4a', .3, .1, 0, coat=.5))
        q = [(px-s*i*.52, .4+i*.12, 5.05-.95*sin(i/8*pi*.92)-i*.02) for i in range(9)]; tube(q, .016, w2, res=4)
        for i, p in enumerate(q[1:-1]):
            c = ['#ffc94f', '#ff86ab', '#7fcaff'][i % 3]; ball((p[0], p[1], p[2]-.26), (.17, .17, .2), clay(c, .5, .3, 0, emit=.85), seg=24); cyl((p[0], p[1], p[2]-.05), .06, .07, clay('#fff6e6', .4, .1, 0)); LAMPS.append(((p[0], p[1], p[2]-.26), c))
        palm(s*9.5, 3.4, 4.3, -s*.62); palm(s*8.2, 5.4, 3.0, -s*.35); bush(s*8.9, 2.2, 1.0, 0)
def save(name, w, h, spp, alpha):
    sc.render.film_transparent = alpha; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; render(f'{OUT}/{name}.png', w, h, spp)
if MODE in ('bg', 'arch', 'all'):
    w = int(sys.argv[2]); spp = int(sys.argv[3]); lights(.8); B = snap(back); F = snap(front); cam = look(*CAM)
    if MODE == 'all': save('cer_all', w, w*9//16, spp, False)
    if MODE == 'bg': camera_only(F, False); save('cer_bg', w, w*9//16, spp, False)
    if MODE == 'arch': camera_only(B, False); save('cer_arch', w, w*9//16, spp, True)
    from bpy_extras.object_utils import world_to_camera_view as wv
    sc.render.resolution_x, sc.render.resolution_y = w, w*9//16; bpy.context.view_layer.update()
    print('LAMPS', json.dumps([[round(wv(sc, cam, Vector(p)).x, 4), round(1-wv(sc, cam, Vector(p)).y, 4), c] for p, c in LAMPS]))
    print('MARK', {k: round(1-wv(sc, cam, Vector(p)).y, 3) for k, p in {'pod_floor': (0, -1.05, 0), 'arch_top': (0, 1.5, 5.15), 'sand_far': (0, 8.6, -.04)}.items()})
if MODE == 'bits':
    k = float(sys.argv[2]); spp = int(sys.argv[3]); only = sys.argv[4].split(',') if len(sys.argv) > 4 else None
    PX = 1280/(2*math.tan(radians(25.5))*14.2)*k      # 시상대 자리(카메라에서 14.2)에서 세계 1 = 몇 px
    def shot(name, fn, x0, x1, z0, z1, d=0., cz=None, amb=1.):      # 세계 (x0~x1, z0~z1, 깊이 y=d) 만 잘라서 찍기 (원근은 무대 카메라 그대로)
        if only and name not in only: return
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        lights(amb); sc.world.node_tree  # noqa
        fn(); cz = 3.7 if cz is None else cz; D_ = 14.2+d; W_, H_ = (x1-x0), (z1-z0)
        c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; o.location = (0, -14.2, cz); o.rotation_euler = (pi/2, 0, 0); c.clip_end = 500
        c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*D_/W_; c.shift_x = ((x0+x1)/2)/W_; c.shift_y = ((z0+z1)/2-cz)/W_      # 똑바로 앞을 보는 카메라 + 시프트 = 세로선이 안 기움
        w = round(W_*PX); h = round(w*H_/W_); save('cer_'+name, w, h, spp, True); print('BIT', name, w, h, round(PX, 2))
    BW, BH = 2.7, 1.75
    def pod(r):
        c, c2 = POD[r]; box((0, 0, BH/2), (BW, 2.1, BH), clay(c, .45, .2, .03, coat=.25), bev=.14); box((0, 0, BH+.05), (BW+.14, 2.24, .2), clay(c2, .5, .2, .03), bev=.08); g = box((0, 0, -.5), (30, 30, 1.0), clay('#f0c5ac', .9, .1, 0), bev=0); g.visible_camera = False
    for r in (1, 2, 3): shot('pod%d' % r, lambda: pod(r), -1.55, 1.55, -.28, 2.42, -1.12, amb=.78)
    def star(r):
        o = poly(star_pts(.52, .27), .13, clay('#fffaf0', .5, .15, .02), 0, .05); o.location = (0, -1.05, 2.0); o.rotation_euler = (pi/2, 0, 0); text(str(r), (0, -1.19, 1.965), .46, clay({1: '#e58a00', 2: '#2a62d8', 3: '#dd2f68'}[r], .45, .05, 0), depth=.04)
    for r in (1, 2, 3): shot('star%d' % r, lambda: star(r), -.6, .6, 1.42, 2.62, -1.1, 2.6)
    def cup():
        g = clay('#ffcf4a', .2, 0, 0, metal=.7, coat=.4); cyl((0, 0, .1), .30, .2, wood('#c98d58', '#9d683d'), bev=.04); cyl((0, 0, .24), .16, .1, g, .09); cyl((0, 0, .36), .055, .24, g); ball((0, 0, .72), (.33, .33, .34), g); cyl((0, 0, .93), .325, .16, g, .37); torus((0, 0, 1.01), .355, .035, g)
        for s in (-1, 1): torus((s*.36, 0, .78), .15, .04, g, (pi/2, 0, 0))
        o = poly(star_pts(.15, .075), .05, clay('#fffaf0', .4, .1, 0), 0, .02); o.location = (0, -.34, .74); o.rotation_euler = (pi/2, 0, 0)
    shot('cup', cup, -.62, .62, -.06, 1.12, 0, 1.6)
    def crown():
        g = clay('#ffc93a', .28, .05, .02, metal=.45, coat=.5); torus((0, 0, .08), .5, .075, g); cyl((0, 0, .2), .5, .26, g, .53, v=64)
        for i in range(7):
            a = -pi/2+i/7*tau; x, y = cos(a), sin(a); cyl((x*.52, y*.52, .44), .17, .36, g, .02, (-.12*y*-1, .12*x, 0), 24); ball((x*.55, y*.55, .66), .075, clay('#fff6e0', .25, .2, 0, coat=.6), seg=20)
            b = -pi/2+(i+.5)/7*tau; ball((cos(b)*.565, sin(b)*.565, .17), (.07, .07, .07), clay(['#ff5f86', '#4fb8ff', '#53d88c'][i % 3], .15, .3, 0, coat=.9), seg=20)
    shot('crown', crown, -.72, .72, -.06, .84, 0, 2.4)
    for a, q in (('fan_star', 1.25), ('fan_seal', 1.3), ('fan_fish', 1.35), ('crab_happy', 1.)):
        def fan(a=a, q=q):
            animal(a, 0, 0, q, 0, 0); g = box((0, 0, -.5), (30, 30, 1.0), clay('#f0c5ac', .9, .1, 0), bev=0); g.visible_camera = False
        shot('f_'+a.split('_')[-1] if a[:3] == 'fan' else 'f_'+a[:4], fan, -.95, .95, -.12, 1.78, 0, 1.4, amb=.85)
