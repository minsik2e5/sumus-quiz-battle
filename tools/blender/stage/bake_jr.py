# 단체 줄넘기 선생님 화면 배경 굽기 (시안 scenes.py jr() 를 게임 좌표에 맞춤)
#   python bake_jr.py sky  <가로px> <샘플>  → .work/out/jr_sky.png   (노을 하늘·해·섬·바다. 부두 그림자는 물에 진다)
#   python bake_jr.py deck <가로px> <샘플>  → jr_deck.png (나무 부두·난간·통·튜브·등불 기둥, 투명 — 줄이 칠 때 게임이 출렁이게 함)
#   python bake_jr.py lamps <한 칸 px> <샘플> → jr_lamps.png (색 등불 4개, 투명 — 게임이 줄에 매달아 흔듦)
#   python bake_jr.py phone <가로px> <샘플> · mates <한 칸 px> <샘플>  → 폰 경기 장면 한 장 · 술래 문어/꽃게 (투명)
#   python bake_jr.py pack                   → public/img/baked/jr/*.webp
# ── 게임과 맞춘 값 (public/jr-host.html 의 JRD 와 똑같이 유지할 것) ──
#   단위 1 = 화면 U px @줄 도는 자리(groundY, 여기 y=0). 카메라는 수평 시선, 높이 CAM, 거리 DG → 수평선 = groundY - CAM·U
#   그림 범위: 줄 도는 자리 가운데에서 좌우 XH, 위 YT, 아래 YB (단위). 카메라 거리 z, 높이 h 인 점의 화면 y = 수평선 + (CAM-h)·DG/z
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
CAM, DG, XH, YT, YB = 4.0, 14.5, 8.4, 7.2, 2.4
Y0, Y1, FACE, SEA = -2.05, 3.2, .42, -.95          # 부두 앞끝·뒤끝, 앞면 두께, 물 높이
LAMP = (8.35, 2.95, 5.0)                           # 등불 기둥 (좌우 x, 깊이 y, 높이)
DBOX = (-XH, -5.4, XH, YB)                         # 부두 그림 범위 (줄 도는 자리 기준)
R = random.Random(3)

def camera(w):
    k = w/(2*XH); h = round((YT+YB)*k)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o
    o.location = (0, -DG, CAM); o.rotation_euler = (pi/2, 0, 0)
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*DG/(2*XH); c.clip_end = 600
    c.shift_y = -((YB+CAM)*k-h/2)/w                # 수평선이 아래에서 (YB+CAM) 만큼
    return w, h

def light():
    kit.sky.h = (YB+CAM)/(YT+YB); sky('#f58fae', '#ffdca8', 1., '#ffe4de', .8); sun((-6, -3.5, 5.0), 2.9, '#ffd3a6', 6); area((-6, -12, 9), (0, 0, 1), 900, 8, '#ffe0d6')

def sea_part():
    s = sea(SEA, [(0, .4, 12, 3.4)], '#ffc9b8', '#e79ab4', '#c77fb0', foam=False, y0=0, far_d=40, size=400)
    ball((9, 90, 9.6), 5.2, clay('#ffe9a6', .9, 0, 0, sheen=0, emit=.75))
    far_isle(-19, 46, 3, SEA, '#c9a2c4', 2); far_isle(23, 52, 3.6, SEA, '#c9a2c4', 1); far_isle(-44, 78, 3.4, SEA, '#d0a6c0', 1); far_isle(50, 84, 3.4, SEA, '#d0a6c0', 0)
    for x, y, z, k in ((-17.5, 60, 12.9, 1.9), (25, 64, 13.4, 1.9), (-34, 62, 11.4, 1.5), (4, 66, 17.2, 2.0), (-27, 66, 18.4, 2.2), (32, 70, 18.8, 2.2)): cloud(x, y, z, k, '#fff0ea', .22)
    return s

def deck():
    w = wood('#eab27c', '#bd7f4c'); w2 = wood('#c58a58', '#95603a'); PW = .62; n = 34; hw = n*PW/2; L = Y1-Y0
    for i in range(n): box(((i-n/2+.5)*PW, (Y0+Y1)/2, -.09), (PW-.02, L+R.uniform(-.10, .06), .18), w, (0, 0, R.uniform(-.003, .003)), .03)
    for i in range(n):                             # 판자 못
        for y in (Y0+.22, Y1-.3): ball(((i-n/2+.5)*PW, y, .0), (.035, .035, .015), clay('#8d5a3c', .5, 0, 0), seg=12)
    for y in (Y0+.17, Y1-.17): box((0, y, -.18-(FACE-.18)/2), (2*hw, .3, FACE-.18), w2)
    for i in range(9):
        x = (i-4)*2.3
        cyl((x, Y0+.2, -1.05), .17, 1.75, w2, bev=.03); cyl((x, Y1-.15, .1), .16, 2.4, w2, bev=.04); ball((x, Y1-.15, 1.34), (.2, .2, .13), clay('#ff8f8f' if i % 2 else '#fff3df', .5, .1, 0))
        if i < 8: tube([(x, Y1-.15, 1.05), (x+1.15, Y1-.2, .74), (x+2.3, Y1-.15, 1.05)], .045, clay('#fff0d8', .8, .1, .2, 60))
        torus((x, Y0+.2, SEA+.01), .24, .03, clay('#fff1ea', .5, .2, 0, emit=.15), scl=(1, 1, .4))        # 기둥 둘레 물거품
    for s in (-1, 1): cyl((s*LAMP[0], LAMP[1], LAMP[2]/2-.1), .12, LAMP[2]+.2, w2, bev=.03); ball((s*LAMP[0], LAMP[1], LAMP[2]+.05), .17, clay('#ffcf6b', .4, .2, 0, coat=.4))
    band = clay('#9aa3b2', .35, 0, 0, metal=.6)
    def barrel(x, y, k=1.):
        cyl((x, y, .52*k), .42*k, 1.04*k, w2, bev=.06); [torus((x, y, z*k), .43*k, .035*k, band) for z in (.22, .82)]; cyl((x, y, 1.03*k), .36*k, .04, wood('#d9a06c', '#a86e42'), bev=.01)
    barrel(-7.1, 1.9); barrel(-6.15, 2.45, .9); barrel(7.05, 2.1)
    box((6.05, 2.4, .36), (.85, .72, .72), w, (0, 0, .3)); [box((6.05, 2.4, z), (.9, .77, .1), w2, (0, 0, .3), .02) for z in (.07, .66)]
    def ring(x, y, z, rot, r=.42):
        e = empty((x, y, z), rot, r/.42); torus((0, 0, 0), .42, .15, clay('#ffffff', .4, .2, 0, coat=.4), par=e)
        for a in range(4): ball((cos(a*pi/2+.4)*.42, sin(a*pi/2+.4)*.42, 0), (.17, .2, .17), clay('#ff6f7f', .4, .2, 0, coat=.4), (0, 0, a*pi/2+.4), par=e)
    ring(-4.6, Y1-.42, .74, (pi/2, 0, 0)); ring(4.6, Y1-.42, .74, (pi/2, 0, 0)); ring(7.05, 2.1, 1.16, (.1, 0, .3), .36)
    # 앞쪽 모서리 밧줄 뭉치·불가사리·조개 (캐릭터 자리 밖)
    rp = clay('#f3d9ae', .8, .1, .2, 50); [torus((-7.55, -1.35, .07+.11*i), .34-.03*i, .06, rp) for i in range(3)]
    starfish(7.45, -1.3, .24, .05, '#ffc34f', .5); shell(6.9, -1.6, .2, .06, '#ff9fb8')

LC = ('#ffc94f', '#ff7f7f', '#ff93bd', '#ffe59a')
def lamps(px):
    light(); sc.render.film_transparent = True; cell = .9; hh = 1.05
    for i, c in enumerate(LC):
        x = (i-1.5)*cell; z = -.42; w2 = wood('#c58a58', '#95603a')
        ball((x, 0, z), (.27, .27, .30), clay(c, .5, .3, 0, emit=.55)); cyl((x, 0, z+.29), .12, .07, w2, bev=.015); cyl((x, 0, z-.29), .10, .06, w2, bev=.015); tube([(x, 0, z+.3), (x, 0, 0)], .014, clay('#7a5546', .7, 0, 0), res=2)
        for a in (-.12, .12): torus((x, 0, z+a), .262, .008, clay(c, .6, 0, 0, emit=.35))
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.ortho_scale = 4*cell; o.location = (0, -20, .08-hh/2); o.rotation_euler = (pi/2, 0, 0)     # 매다는 자리 = 칸 가운데, 위에서 .08
    return 4*px, round(px*hh/cell)

# ── 폰 (jr-play.html): 정사각에 가까운 장면 한 장. 화면 높이 H 기준 — 수평선 .42H, 부두 뒤끝 .76H, 발 자리 .86H (jr-play.html PHD 와 같게)
PC = dict(hz=.42, back=.76, g=.86, u=.234, d=6.0, xh=.72)
def phone(w):
    C = (PC['g']-PC['hz'])/PC['u']; hy = PC['xh']/PC['u']; h = round(w/(2*PC['xh'])); at = lambda f: PC['d']*(PC['g']-PC['hz'])/(f-PC['hz'])-PC['d']      # 화면 높이 f 인 바닥의 깊이
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; o.location = (0, -PC['d'], C); o.rotation_euler = (pi/2, 0, 0)
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*PC['d']/(2*hy); c.clip_end = 600; c.shift_y = -((1-PC['hz'])*h-h/2)/w
    kit.sky.h = 1-PC['hz']; sky('#f58fae', '#ffdca8', 1., '#ffe4de', .8); sun((-6, -3.5, 5.0), 2.9, '#ffd3a6', 6); area((-6, -12, 9), (0, 0, 1), 900, 8, '#ffe0d6')
    sea(-.5, [(0, .2, 7, 1.7)], '#ffc9b8', '#e79ab4', '#c77fb0', foam=False, y0=0, far_d=40, size=400)
    k = 66/PC['d']; ball((.55*k, 60, C+.86*k), .40*k, clay('#ffe9a6', .9, 0, 0, sheen=0, emit=.75))
    far_isle(-7.6, 34, 1.35, -.5, '#c9a2c4', 1); far_isle(9.4, 38, 1.5, -.5, '#c9a2c4', 1)
    for x, z, s in ((-1.15, 1.18, .19), (-2.6, .62, .16), (2.5, 1.35, .2)): cloud(x*k, 60, C+z*k, s*k, '#fff0ea', .22)
    wd = wood('#eab27c', '#bd7f4c'); w2 = wood('#c58a58', '#95603a'); y1 = at(PC['back']); y0 = at(1.0)-.6; PW = .46; n = 22
    for i in range(n): box(((i-n/2+.5)*PW, (y0+y1)/2, -.09), (PW-.018, y1-y0+R.uniform(-.06, .02), .18), wd, (0, 0, R.uniform(-.003, .003)), .025); ball(((i-n/2+.5)*PW, y1-.16, .0), (.025, .025, .012), clay('#8d5a3c', .5, 0, 0), seg=12)
    xs = [-3.6, -1.75, 0, 1.75, 3.6]
    for i, x in enumerate(xs):
        cyl((x, y1-.05, .1), .10, 1.0, w2, bev=.03); ball((x, y1-.05, .62), (.13, .13, .085), clay('#ff8f8f' if i % 2 else '#fff3df', .5, .1, 0))
        if i: a = xs[i-1]; tube([(a, y1-.05, .50), ((a+x)/2, y1-.07, .33), (x, y1-.05, .50)], .028, clay('#fff0d8', .8, .1, .2, 60))
    zt = C+1.02
    P = [(-3.1+6.2*i/8, 1.2, zt+.42-.55*4*(i/8)*(1-i/8)) for i in range(9)]; tube(P, .011, clay('#7a5546', .7, 0, 0), res=4)
    for i, p in enumerate(P):
        cc = LC[(i*3) % 4]; ball((p[0], p[1], p[2]-.17), (.105, .105, .12), clay(cc, .5, .3, 0, emit=.55)); cyl((p[0], p[1], p[2]-.05), .05, .03, w2); cyl((p[0], p[1], p[2]-.285), .045, .025, w2)
    return w, h
def mates(px):      # 폰 술래: 문어·꽃게 (평소·신남), 투명
    light(); sc.render.film_transparent = True; cell = 1.5
    for i, (n, s, r) in enumerate((('octo_hat', .92, .42), ('octo_happy', .92, .42), ('crab', 1.0, -.34), ('crab_happy', 1.0, -.34))): animal(n, (i-1.5)*cell, 0, s, r)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.ortho_scale = 4*cell; o.rotation_euler = (radians(84), 0, 0); o.location = (0, -20*sin(radians(84)), .70+20*cos(radians(84)))
    return 4*px, px

def pack():
    from PIL import Image
    src, dst = WORK+'/out/jr_%s.png', os.path.join(D, '../../../public/img/baked/jr'); os.makedirs(dst, exist_ok=True)
    for n, q in (('sky', 80), ('deck', 82), ('lamps', 88), ('phone', 80), ('mates', 86)):
        if not os.path.exists(src % n): continue
        im = Image.open(src % n)
        if n in ('sky', 'phone'): im = im.convert('RGB')
        if n == 'deck': k = im.width/(2*XH); im = im.crop([round(v*k) for v in (XH+DBOX[0], YT+DBOX[1], XH+DBOX[2], YT+DBOX[3])])
        f = '%s/%s.webp' % (dst, n); im.save(f, 'WEBP', quality=q, alpha_quality=90, method=6); print(f, im.size, os.path.getsize(f)//1024, 'KB')

if __name__ == '__main__':
    if sys.argv[1] == 'pack': pack(); sys.exit()
    what, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(WORK+'/out', exist_ok=True); out = '%s/out/jr_%s.png' % (WORK, what)
    if what in ('lamps', 'phone', 'mates'): W_, H_ = {'lamps': lamps, 'phone': phone, 'mates': mates}[what](w)
    else:
        W_, H_ = camera(w); light(); s = sea_part(); n0 = set(sc.objects); deck()
        if what == 'sky':                          # 부두는 안 보이고 그림자·비침만
            for o in sc.objects:
                if o not in n0: o.visible_camera = False
        elif what == 'deck':
            for o in n0:                           # 물은 구멍으로 (기둥이 물 높이에서 잘리게), 섬·해·구름은 뺀다
                if o == s: o.is_holdout = True
                elif o.type not in ('LIGHT', 'CAMERA'): o.hide_render = True
            sc.render.film_transparent = True; sc.render.use_border = True; r = sc.render; r.border_min_x, r.border_max_x = 0, 1; r.border_min_y, r.border_max_y = 0, 1-(YT+DBOX[1])/(YT+YB)
    if sc.render.film_transparent: sc.render.image_settings.color_mode = 'RGBA'
    render(out, W_, H_, spp)
