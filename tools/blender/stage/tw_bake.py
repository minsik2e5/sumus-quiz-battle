# 줄다리기(/tw) 게임용 굽기. 시안 = scenes.py tw() 와 같은 재질·부품. 캐릭터·줄·깃발은 뺌(실시간)
#   python tw_bake.py bg <가로 px> <샘플>       하늘·바다·모래 경기장·웅덩이·매트·북·깃발  → .work/out/tw_bg.png
#   python tw_bake.py atlas <1단위 px> <샘플>   물 튀김 왕관·물방울 조각 (투명)             → .work/out/tw_atlas.png
#   python tw_pack.py                           → public/img/baked/tw/*.webp
# 카메라 (public/tw-host.html 의 BK.CAM 과 꼭 같아야 함). 기준 화면 1280×720 px, 초점 F px, 광축 = (640, 360)
#   자리 (0, -DC, HC), 아래로 PITCH 도 숙임. 그림이 담는 넓이 = 기준 px 로 x 640±1080, y -100~860
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
F, DC, HC, PITCH = 1000., 11.2, 4.21, 14.3
X0, X1, Y0, Y1 = -440., 1720., -100., 860.
RED, BLU = '#ff4d6d', '#3d7bff'
def cam():
    p = radians(PITCH); pos = Vector((0, -DC, HC)); o = look(pos, pos+Vector((0, cos(p), -sin(p))), 40)
    w, h = X1-X0, Y1-Y0; o.data.sensor_fit = 'HORIZONTAL'; o.data.angle = 2*math.atan(w/2/F); o.data.shift_x = ((X0+X1)/2-640)/w; o.data.shift_y = -((Y0+Y1)/2-360)/w; return o
def proj(x, y, z):       # 화면 쪽과 같은 식 (점검용)
    p = radians(PITCH); d = y+DC; dep = d*cos(p)+(HC-z)*sin(p); v = (HC-z)*cos(p)-d*sin(p); return 640+F*x/dep, 360+F*v/dep
def bg(w, spp):
    # 하늘 색 띠: 수평선(기준 y≈105)부터 위로
    sky.h = 1-(105-Y0)/(Y1-Y0); sky('#4fb2f0', '#d8f5ff'); sun((-5, -5, 8)); island(9.4, 5.0, .6, 0, 0, .1, .025, 7); sea(-.5, [(0, .1, 9.4, 5.0)], y0=6, size=420, far_d=34)
    # 가운데 물웅덩이
    poly(ell(1.52, 2.32, 80, .04, 3, 0, .1), .12, sand_mat('#f6d79b', '#e9c07c', .3), .06, .05); poly(ell(1.27, 2.02, 80, .04, 3, 0, .1), .10, clay('#54d6dc', .08, .1, .10, 3, 0, coat=1.), .075, .02)
    for x, y, r in ((-.45, .95, .26), (.5, -.75, .24), (.25, 1.45, .16)): torus((x, y, .078), r, .012, clay('#e8fffb', .2, 0, 0)); torus((x, y, .078), r*1.6, .008, clay('#e8fffb', .2, 0, 0))
    animal('puffer', 0, 2.95, .72, -.1, .0)
    for s, c, c2, tc in ((-1, '#ff8fa3', '#ffb7c4', RED), (1, '#7fb0ff', '#aecdff', BLU)):
        for i in range(8): box((s*(2.32+i*.70), .1, .02), (.71, 4.5, .10), clay(c if i % 2 else c2, .85, .15, .14, 50, .5), bev=.03)
        for y in (-2.2, 2.4): box((s*4.77, y, .05), (5.7, .13, .14), clay('#fff6ea', .7, .1, .05), bev=.05)
        # 이기는 선 (깃발이 여기까지 오면 승리) + 작은 깃대
        box((s*1.72, .1, .045), (.15, 4.75, .11), clay(tc, .5, .2, .05, coat=.2), bev=.045); flag(s*1.72, 2.62, 1.25, tc, 0, s, .5)
        flag(s*7.6, 3.2, 3.0, tc, 0, -s, 1.25)
        e = empty((s*5.9, 3.55, 0)); cyl((0, 0, .5), .5, .8, clay('#ff6f7f' if s < 0 else '#5a93ff', .45, .15, 0, coat=.3), par=e, bev=.04); cyl((0, 0, .92), .52, .08, clay('#fff6ea', .6, .1, .05), par=e, bev=.02); torus((0, 0, .12), .5, .05, clay('#ffcf4a', .35, .1, 0, coat=.4), par=e); torus((0, 0, .9), .51, .05, clay('#ffcf4a', .35, .1, 0, coat=.4), par=e)
        for k in (-1, 1): st = cyl((k*.12, -.05, 1.12), .035, .85, wood(), .03, rot=(1.15, 0, k*.7), par=e); ball((k*.34, -.33, 1.29), .075, clay('#fff6ea', .5, .1, 0), par=e, seg=20)
        palm(s*8.5, 1.9, 3.1, -s*.7); palm(s*9.0, .1, 2.2, s*.5); bush(s*8.2, -1.2, .9); bush(s*4.0, 3.85, 1.0); bush(s*8.6, 3.0, 1.1); rock(s*8.7, -.3, .8)
        for bx, by, bz, bc in ((s*4.75, 3.9, 2.35, '#ffd35c'), (s*4.35, 4.0, 2.85, '#ff9fc0' if s < 0 else '#9fd0ff')): balloon(bx, by, bz, bc); tube([(bx, by, bz-.38), (s*4.55, 3.95, .5)], .008, clay('#ffffff', .6, 0, 0))
    bunting((-7.6, 3.2, 2.95), (0, 3.9, 3.35), .5, 14); bunting((0, 3.9, 3.35), (7.6, 3.2, 2.95), .5, 14); cyl((0, 3.9, 1.68), .06, 3.36, clay('#ffffff', .4, .1, 0)); ball((0, 3.9, 3.4), .13, clay('#ffcf4a', .3, .1, 0, coat=.5))
    for x, y, c, r in ((-6.1, -3.1, '#ff8c6b', .2), (5.0, -3.6, '#ffb86b', 1), (-1.2, -4.0, '#ffb86b', .6)): starfish(x, y, .26, .06, c, r)
    shell(-3.9, -3.5, .32, .05); shell(6.9, -2.8, .32, .05, '#cdbbff'); shell(2.7, -3.0, .22, .05)
    far_isle(-30, 58, 3.9, palms=2); far_isle(31, 66, 4.6, palms=2); far_isle(-74, 80, 5, palms=1); far_isle(78, 84, 5, palms=1)
    for x, y, z, k in ((-26, 70, 9.5, 2.2), (6, 74, 11.2, 2.6), (40, 78, 9.0, 2.3), (-58, 80, 13, 3.0), (68, 82, 14, 3.0), (-5, 90, 19, 3.0), (30, 90, 20, 3.2)): cloud(x, y, z, k)
    cam(); from bpy_extras.object_utils import world_to_camera_view as wv
    bpy.context.view_layer.update(); W_, H_ = X1-X0, Y1-Y0; sc.render.resolution_x = w; sc.render.resolution_y = round(w*H_/W_)
    for q in ((0, 0, 0), (5, 2, 0), (-6, -2, 1)): c = wv(sc, sc.camera, Vector(q)); print('CHECK', q, [round(v, 2) for v in proj(*q)], round(X0+c.x*W_, 2), round(Y0+(1-c.y)*H_, 2))
    os.makedirs(WORK+'/out', exist_ok=True); render(WORK+'/out/tw_bg.png', w, round(w*H_/W_), spp)
AW, AH = 8., 3.2
def atlas(px, spp):        # 물 튀김: 왕관 2장 + 물방울 (같은 기울기로 내려다본 정사영)
    sky.h = .5; sky(); sun((-5, -5, 8)); W1 = clay('#c9fbf7', .12, .3, .02, coat=.8); W2 = clay('#7fe9ea', .12, .3, .02, coat=.8); R = random.Random(4)
    for j, (cx, n, H, r0, sp) in enumerate(((-2.5, 13, .95, .42, .34), (.5, 15, .62, .62, .52))):
        torus((cx, 0, .05), r0+.05, .10, W2, scl=(1, 1, .7))
        for i in range(n):
            a = i/n*tau+R.uniform(-.1, .1); h = H*R.uniform(.62, 1.1); x0, y0 = cos(a)*r0, sin(a)*r0; x1, y1 = cos(a)*(r0+sp*R.uniform(.7, 1.1)), sin(a)*(r0+sp*R.uniform(.7, 1.1))
            tube([(cx+x0, y0, 0), (cx+(x0*.75+x1*.25), y0*.75+y1*.25, h*.6), (cx+x1, y1, h)], .10, W1 if i % 2 else W2, .045); ball((cx+x1, y1, h+.03), R.uniform(.06, .10), W1, seg=20)
            if i % 3 == 0: ball((cx+x1*1.15, y1*1.15, h+R.uniform(.2, .4)), R.uniform(.035, .06), W1, seg=16)
    ball((3., 0, .5), (.2, .2, .24), W1); ball((3.0, 0, .72), (.09, .09, .16), W1)
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; e = radians(24); d = Vector((0, -cos(e), sin(e))); look(d*30+Vector((0, 0, .5)), (0, 0, .5), None, ortho=AW); os.makedirs(WORK+'/out', exist_ok=True); render(WORK+'/out/tw_atlas.png', round(AW*px), round(AH*px), spp)
if __name__ == '__main__': {'bg': bg, 'atlas': atlas}[sys.argv[1]](int(sys.argv[2]), int(sys.argv[3])); os._exit(0)
