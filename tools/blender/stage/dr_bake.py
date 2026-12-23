# 그림 맞히기(/dr) 바닷가 화실 굽기 — 시안 scenes.py dr() 를 게임에 맞게 나눔.
#   python dr_bake.py bg    <가로px> <샘플>    하늘·바다·섬·야자수·나무 바닥 (불투명)            → dr/bg.webp
#   python dr_bake.py easel <가로px> <샘플>    이젤 (투명). 종이 자리는 화면과 똑같은 4:3 직사각형 → dr/easel.webp
#   python dr_bake.py bits  <배율>   <샘플>    물감통·붓통·팔레트 (투명 + 바닥 그림자)           → dr_pack.py 가 한 장에 모음
# 이젤 판은 카메라 축과 꼭 직각으로 세운다 → 종이(DOM #paperBox)와 1px 도 안 어긋남. PAPER = 이젤 그림 안의 종이 자리(비율), dr-host.html 의 EASEL 과 같아야 함
import sys, json; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from kit import *
from bpy_extras.object_utils import world_to_camera_view as wv
MODE = sys.argv[1]; OUT = os.environ.get('OUT', WORK); W = float(sys.argv[2]); SPP = int(sys.argv[3])
PIT = math.atan2(4.4-2.45, 14.2)          # 시안 카메라가 내려다보는 각도
C5 = ('#ff5f7a', '#ffc53d', '#4fd38a', '#3f8cff', '#a77bff'); w2 = wood('#c98d58', '#9d683d')
def light(): sky.h = .6; sky(); sun((-5, -6, 8))
def save(name, w, h, alpha): sc.render.film_transparent = alpha; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; render(f'{OUT}/dr_{name}.png', round(w), round(h), SPP)
def deck():
    w = wood('#f0c08a', '#cf925a'); return [box((0, -4.72+i*.44, -.09), (19, .42, .16), w, bev=.02) for i in range(19)]
if MODE == 'bg':
    light(); sea(-.6, [(0, 1.5, 12.5, 6)], y0=6); island(13.5, 7, .6, -.16, 0, .5, .02, 18); far_isle(-14, 24, 1.8); far_isle(16, 26, 2.0)
    for x, y, z, k in ((-11, 28, 8.4, 2.0), (11, 30, 9.4, 2.2), (22, 36, 7.6, 1.6)): cloud(x, y, z, k)
    deck()
    for x, y, r, c in ((-5.9, -2.7, .34, '#5cb8ff'), (-3.4, -3.1, .3, '#ff8fa3'), (-1.2, -2.6, .2, '#ffd35c'), (2.4, -3.0, .34, '#7fe0a8'), (4.3, -2.3, .24, '#ffd35c'), (6.1, -2.9, .32, '#c3a6ff'), (-6.9, -1.2, .26, '#ffd35c'), (6.9, -1.0, .24, '#ff8fa3'), (.6, -3.4, .2, '#5cb8ff')):
        m = clay(c, .2, .15, 0, coat=.7); poly(ell(r, r*.8, 40, .35, int(x*10), x, y), .02, m, .005, .008)
        for j in range(3): a = j*2.2+x; ball((x+cos(a)*r*1.45, y+sin(a)*r*1.2, 0), (r*(.2-.04*j), r*(.16-.03*j), .012), m, seg=16)
    for s in (-1, 1): palm(s*7.6, 2.4, 3.6, -s*.6, -.1); bush(s*7.3, .9, 1.0, -.1)
    palm(-10.2, 3.6, 3.0, .5, -.1); palm(10.4, 3.4, 3.1, -.5, -.1); bush(-9.2, 1.4, 1.2, -.1); bush(9.4, 1.6, 1.2, -.1)
    for x, y, s, c in ((-5.3, 4.4, .3, '#ff8c6b'), (5.6, 4.6, .26, '#ffb347')): starfish(x, y, s, .06, c, x)
    look((0, -13.6, 4.4), (0, .6, 2.45), 54); save('bg', W, W*9/16, False)
if MODE == 'easel':
    light(); cw, ch, z0 = 7.0, 5.25, 1.30; cz = z0+ch/2; FR = .25          # 종이 7 × 5.25, 바닥에서 z0 위
    e = empty((0, 0, 0), (-PIT, 0, 0)); Y = -.13                              # Y = 종이 앞면
    for s in (-1, 1): box((s*2.75, .2, (z0+ch+.75)/2-.6), (.27, .2, z0+ch+1.95), w2, (0, -s*.012, 0), .05, e)     # 기둥 = 다리
    box((0, .28, z0+ch*.45), (5.6, .14, .26), w2, bev=.05, par=e); box((0, .02, cz), (cw+FR*2, .18, ch+FR*2), w2, bev=.07, par=e)
    for z in (z0-FR*.55, z0+ch+FR*.55): box((0, -.09, z), (cw+FR*2.06, .12, FR*.9), w2, bev=.05, par=e)
    for s in (-1, 1): box((s*(cw/2+FR*.55), -.085, cz), (FR*.9, .11, ch+.02), w2, (0, 0, 0), .05, e)
    box((0, Y+.03, cz), (cw, .06, ch), clay('#fffdf6', .8, .1, .03, 60), bev=.0, par=e)
    box((0, -.12, z0-FR-.10), (cw+1.25, .62, .2), w2, bev=.07, par=e); box((0, -.42, z0-FR+.03), (cw+1.25, .07, .14), w2, bev=.03, par=e)      # 받침 선반
    box((0, -.08, z0+ch+FR+.08), (1.05, .34, .3), clay('#ff8fa3', .45, .15, 0, coat=.3), bev=.1, par=e)
    for s in (-1, 1): cyl((s*(cw/2+FR*.55), -.16, z0+ch+FR*.55), .07, .06, clay('#ffd98a', .3, .1, 0, metal=.4), rot=(pi/2, 0, 0), bev=.02, par=e); cyl((s*(cw/2+FR*.55), -.16, z0-FR*.55), .07, .06, clay('#ffd98a', .3, .1, 0, metal=.4), rot=(pi/2, 0, 0), bev=.02, par=e)
    for i, (x, c) in enumerate(((-3.3, '#ff5f7a'), (-2.75, '#ffc53d'), (2.65, '#3f8cff'), (3.25, '#4fd38a'))): cyl((x, -.24, z0-FR+.05), .055, .46, clay(c, .6, .1, .03), rot=(0, pi/2, .12*(i-1.5)), bev=.02, par=e)      # 선반 위 크레파스
    bpy.context.view_layer.update(); X0, X1, Z0, Z1 = -cw/2-.85, cw/2+.85, z0-1.95, z0+ch+.95       # 찍을 범위 (판 좌표)
    n = e.matrix_world.to_3x3() @ Vector((0, -1, 0)); mid = e.matrix_world @ Vector((0, Y, cz)); D = 14.3
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; o.location = mid+n*D; o.rotation_euler = (pi/2-PIT, 0, 0); c.clip_end = 500; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36
    w_, h_ = X1-X0, Z1-Z0; c.lens = 36*D/w_; c.shift_y = ((Z0+Z1)/2-cz)/w_; H = round(W*h_/w_); sc.render.resolution_x, sc.render.resolution_y = round(W), H; bpy.context.view_layer.update()
    q = lambda x, z: (lambda v: (v.x, 1-v.y))(wv(sc, o, e.matrix_world @ Vector((x, Y, z)))); a, b, a2 = q(-cw/2, z0+ch), q(cw/2, z0), q(-cw/2, z0)
    print('PAPER', json.dumps([round(v, 5) for v in (a[0], a[1], b[0]-a[0], b[1]-a[1])]), 'skew', abs(a2[0]-a[0]) < 1e-5, 'LEG', round(q(0, z0-FR-.24)[1], 4))
    save('easel', W, H, True)
if MODE == 'bits':
    only = sys.argv[4].split(',') if len(sys.argv) > 4 else None
    def can(x, y, c, s=1.):
        cyl((x, y, .36*s), .34*s, .72*s, clay('#eef2f7', .35, 0, 0, metal=.35), bev=.02); torus((x, y, .72*s), .34*s, .03, clay('#dfe5ee', .3, 0, 0, metal=.5)); cyl((x, y, .69*s), .31*s, .04, clay(c, .15, .2, 0, coat=.8))
        box((x, y-.33*s, .36*s), (.42*s, .06, .36*s), clay(c, .4, .1, 0), bev=.02); tube([(x-.12*s, y-.34*s, .72*s), (x-.12*s, y-.38*s, .5*s), (x-.12*s, y-.385*s, .34*s)], .045*s, clay(c, .15, .2, 0, coat=.8), .06*s)
    def left(): can(-5.6, -1.0, C5[0], 1.1); can(-4.75, -1.75, C5[3], 1.0)
    def right(): can(4.5, -1.5, C5[1], 1.1); can(5.45, -.9, C5[2], 1.0); can(5.35, -2.2, C5[4], .85)
    def jar():
        cyl((5.2, -1.2, .45), .36, .9, clay('#8fd8ff', .3, .2, 0, coat=.6), .4, bev=.03)
        for i, c in enumerate(C5[:4]): a = (i-1.5)*.22; e2 = empty((5.2+(i-1.5)*.14, -1.2, .5), (0, a, 0)); cyl((0, 0, .6), .04, 1.3, w2, par=e2); cyl((0, 0, 1.28), .055, .16, clay('#cfd6e2', .3, 0, 0, metal=.6), par=e2); ball((0, 0, 1.46), (.085, .085, .19), clay(c, .4, .1, .1), par=e2, seg=20)
    def palette():
        e3 = empty((-3.35, -2.1, .05), (0, 0, .3)); poly(ell(.95, .66, 60, .08, 5), .1, w2, .06, .04, par=e3)
        for i, c in enumerate(C5): a = i*.75+.3; ball((cos(a)*.62, sin(a)*.4, .08), (.17, .15, .08), clay(c, .2, .2, .05, coat=.7), par=e3, seg=20)
    def brush(): e4 = empty((0, 0, 2.0)); cyl((0, 0, .1), .05, 1.5, w2, par=e4); cyl((0, 0, .9), .07, .2, clay('#cfd6e2', .3, 0, 0, metal=.6), par=e4); ball((0, 0, 1.14), (.095, .095, .24), clay('#f4f4f4', .4, .1, .1), par=e4, seg=24)
    # 넷째 값 = 구울 자리 (화면 비율 x0 x1 y0 y1, 아래가 0) — 소품 둘레만 구워서 빠르게
    for name, fn, bd in (('left', left, (0, .3, 0, .42)), ('right', right, (.7, 1, 0, .45)), ('jar', jar, (.78, 1, .04, .5)), ('palette', palette, (.06, .4, 0, .24)), ('brush', brush, (.44, .56, .3, .85))):
        if only and name not in only: continue
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        light(); fn()
        if name != 'brush': g = box((0, 0, -.5), (60, 60, 1.0), clay('#dfa873', .7, .1, 0), bev=0); g.is_shadow_catcher = True      # 붓 끝은 흰색으로 구워 두고 화면에서 지금 그리는 색을 입힘
        look((0, -13.6, 4.4), (0, .6, 2.45), 54); r = sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = bd; save(name, 1280*W, 720*W, True)
