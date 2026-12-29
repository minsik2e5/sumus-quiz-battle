# 좀비 섬 맛보기 게임용 그림. STAGE_WORK=<작업 폴더> python plate.py <plate|lamp0|lamp1|boat> <가로px> <샘플>
#   plate = 섬 바닥 한 장(등불·배 없음), lamp0/1 = 꺼진/켜진 등불, boat = 탈출 배 (뒤 셋은 투명 배경)
# 좌표: 섬 17 x 12 타원 = 게임의 반지름 1 원 (게임 x = X/17, 게임 y = -Y/12). 정사영으로 60도 내려다봄 → 화면 세로 비율 12/17*sin60 = 0.611
#   부딪히는 자리는 public/zb-map.js 와 같은 값
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from math import atan2
import scene as S; from scene import *
def cam(w, at=(0, 0, 0)): a = Vector(at); look(a+Vector((0, -cos(radians(60)), sin(radians(60))))*42, a, ortho=w)
def lights(): area((0, -8, 26), (0, 0, 0), 6000, 14, '#fff1ea')
def pier(a):                                                     # 나루터: 섬 가장자리에서 바다 쪽으로
    x, y = cos(a)*17, sin(a)*12; r = atan2(y, x*.82); w = wood('#c39468', '#8d6240'); e = empty((x*.965, y*.965, 0), (0, 0, r))
    for i in range(9): box((-.5+i*.42, 0, .12), (.36, 1.9, .12), w, (0, 0, R.uniform(-.03, .03)), .04, e)
    for i in (0, 4, 8):
        for k in (-1, 1): cyl((-.5+i*.42, k*.95, .1), .13, 1.1, w, bev=.04, par=e)
def plate(): S.lantern = lambda *a, **k: None; S.shroom = (lambda f: lambda x, y, *a: None if y > 11 else f(x, y, *a))(S.shroom); isle(amb='#c4c0ff'); [pier(radians(d)) for d in (-90, -160, -20)]; lights(); cam(44)
def lamp(on):
    if not on: S.ball = (lambda f: lambda loc, s, m, *a, **k: f(loc, s, clay('#5a5470', .5, .2, 0) if s == (.2, .2, .24) else m, *a, **k))(S.ball); S.point = lambda *a, **k: None
    sky('#1c1c56', '#8a6fd6', 1., '#c4c0ff', .66); sun((-5, 7, 7), 1.9, '#b9c4ff', 5); lights(); S.lantern(-.26, 0, 2.5, 60); cam(3.2, (0, 0, 1.2)); sc.render.film_transparent = True
def boat():
    sky('#1c1c56', '#8a6fd6', 1., '#c4c0ff', .66); sun((-5, 7, 7), 1.9, '#b9c4ff', 5); lights(); w = wood('#d9a06a', '#a06a42')
    for i, (z, k) in enumerate(((.15, .72), (.45, .9), (.75, 1.))): poly(ell(2.3*k, 1.05*k, 80), .34, w if i % 2 else clay('#ff8fab', .5, .2, .05), z, .1)
    poly(ell(1.95, .78, 80), .1, wood('#8d6240', '#6d4730'), .84, .02); torus((0, 0, .9), 1., .1, clay('#fff3e2', .5, .2), scl=(2.2, 1.0, 1)); cyl((-.2, 0, 2.2), .08, 2.9, w)
    poly([(0, 0), (1.7, .1), (0, 2.2)], .08, clay('#fff6e6', .7, .2), 0, .03); o = bpy.data.objects; q = [x for x in S.COL.q if x.name.startswith('p')][-1]; q.rotation_euler = (pi/2, 0, 0); q.location = (-.1, 0, 1.3)
    ball((2.0, 0, 1.35), (.2, .2, .26), clay('#ffd27a', .4, .3, 0, emit=3.)); point((2.0, -.4, 1.4), 60, '#ffae58', .2); cam(6.4, (0, 0, 1.4)); sc.render.film_transparent = True
if __name__ == '__main__':
    os.makedirs(WORK+'/out', exist_ok=True); n, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); {'plate': plate, 'lamp0': lambda: lamp(0), 'lamp1': lambda: lamp(1), 'boat': boat}[n]()
    h = int(w*{'plate': .5625, 'boat': .8}.get(n, 1.)); sc.render.image_settings.color_mode = 'RGB' if n == 'plate' else 'RGBA'; COL.flush(); bpy.context.view_layer.update(); render(f'{WORK}/out/zb_{n}.png', w, h, spp, exp=0)
