# 바나나킥 선생님 화면 배경 굽기 (시안 scenes.py bk() 를 게임 좌표에 맞춤)
#   python bake_bk.py stage <가로px> <샘플>  → .work/out/bk_stage.png   (축구장 한 장: 하늘·바다·섬·잔디·선·관중석·골대·야자수)
#   python bake_bk.py goal  <가로px> <샘플>  → bk_goal.png  (골대 전체, 투명 — 응원단 위·골키퍼 뒤)
#   python bake_bk.py post  <가로px> <샘플>  → bk_post.png  (앞 기둥·크로스바만, 투명 — 골키퍼 위에 덮음)
#   python bake_bk.py fans  <한 칸 px> <샘플> → bk_fans.png  (응원단 4종 × 2자세, 투명 — 게임이 뛰게 함)
#   python bake_bk.py pground <가로px> <샘플> · pback <가로px> <샘플> → 폰 경기 장면의 잔디 · 골대 뒤 관중석
#   python bake_bk.py pack                    → 위 네 장을 public/img/baked/bk/*.webp 로 (골대는 GBOX 만큼 잘라서)
# ── 게임과 맞춘 값 (public/bk-host.html 의 BKD 와 똑같이 유지할 것) ──
#   단위 1 = 골대 반쪽 너비(화면 GWp px @골라인). 카메라는 수평 시선, 높이 CAM, 골라인까지 거리 DG, 공 차는 자리까지 DG/ZK
#   그림 범위: 골대 가운데·수평선에서 왼쪽 XL, 오른쪽 XR, 위 YT, 아래 YB (단위)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
CAM, DG, ZK, GHT, NET_D, NET_H = 1.0, 6.8, 1.7, .66, .75, .62
XL, XR, YT, YB = 3.0, 2.35, .45, 2.04
G = 2.45                                   # 단위 → 시안 미터
GY = 2.6                                   # 골라인 y (시안과 같음)
Yd = lambda d: GY+(d-DG)*G                 # 카메라 거리(단위) → y
R = random.Random(3)

def camera(w):
    k = w/(XL+XR); h = round((YT+YB)*k)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o
    o.location = (0, Yd(0), CAM*G); o.rotation_euler = (pi/2, 0, 0)
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*DG/(XL+XR); c.clip_end = 600
    c.shift_x = .5-XL/(XL+XR); c.shift_y = (YT*k-h/2)/w
    return w, h

def blades(L, m):       # 풀잎 여러 개를 한 덩어리로 (빠르게). L = [(x, y, 굵기, 높이)]
    vs, fs = [], []
    for x, y, r, h in L:
        a, t = R.uniform(0, tau), R.uniform(-.5, .5)*h; tx, ty = x+cos(a)*t, y+sin(a)*t; n = len(vs)
        for u, k in ((0, 1), (.55, .8)):
            for j in range(5): vs.append((x+(tx-x)*u*u+cos(j*tau/5)*r*k, y+(ty-y)*u*u+sin(j*tau/5)*r*k, h*u-.01))
        vs.append((tx, ty, h))
        for j in range(5): q = (j+1) % 5; fs += [(n+j, n+q, n+5+q, n+5+j), (n+5+j, n+5+q, n+10)]
    me = bpy.data.meshes.new('bl'); me.from_pydata(vs, [], fs); smooth(me); add(bpy.data.objects.new('bl', me), m)

def goal(front_only=False):
    P = clay('#ffffff', .28, .1, .01, coat=.6); H = GHT*G; r = .078
    for s in (-1, 1): cyl((s*G, GY, H/2), r, H, P); ball((s*G, GY, H), .115, clay('#ff6f91', .35, .1, 0, coat=.5))
    cyl((0, GY, H), r, 2*G, P, rot=(0, pi/2, 0))
    if front_only: return
    yb, hb = Yd(DG+NET_D), NET_H*H         # 뒤 받침 (그물은 게임이 출렁이게 그림)
    for s in (-1, 1): tube([(s*G, GY, H), (s*G, (GY+yb)/2, (H+hb)/2), (s*G, yb, hb)], .034, P, res=2); tube([(s*G, yb, hb), (s*G, yb, hb/2), (s*G, yb, .02)], .034, P, res=2); tube([(s*G, GY, .03), (s*G, (GY+yb)/2, .03), (s*G, yb, .03)], .03, P, res=2)
    for z in (hb, .03): tube([(-G, yb, z), (0, yb, z), (G, yb, z)], .034, P, res=2)

# 관중석 (단위: 거리·높이). 게임이 응원단을 세우는 자리 = 각 단 윗면 (BKD.tiers 와 같게)
TIERS = [(8.72, .150), (8.97, .315), (9.22, .480)]; STAND_X = 1.62
def stage():
    kit.sky.h = 1-YT/(YT+YB); sky(); sun((-5, -5, 8))
    PX = 1.74*G; Y0, Y1 = Yd(2.4), Yd(7.72)
    island(PX*1.42, 7.6, .55, -.06, 0, -1.5, .022, 3); sea(-.5, [(0, -1.5, PX*1.42, 7.6)]+[(s*2.95*G, Yd(8.6), 1.5, .8) for s in (-1, 1)], y0=4)
    A, B = clay('#86df5c', .85, .15, .2, 48, .4, var='#74d04c', vs=5), clay('#6ccb48', .85, .15, .2, 48, .4, var='#5cbd40', vs=5)
    n = 13
    for i in range(n): box((0, Y0+(i+.5)*(Y1-Y0)/n, -.06), (2*PX, (Y1-Y0)/n+.004, .12), A if i % 2 else B, bev=.012)
    E = lambda k: [(R.uniform(-PX, PX), Y1+.02) if R.random() < .3 else (R.choice((-1, 1))*(PX+.02), R.uniform(Y0, Y1)) for _ in range(k)]
    for M in (A, B): blades([(x+R.uniform(-.05, .05), y+R.uniform(-.05, .05), R.uniform(.022, .034), R.uniform(.07, .15)) for x, y in E(1500)], M)     # 가장자리 풀잎
    for M in (A, B): blades([(cx+R.uniform(-.06, .06), cy+R.uniform(-.05, .05), R.uniform(.016, .024), R.uniform(.05, .10)) for cx, cy in ((R.choice((-1, 1))*PX*R.uniform(.72, .98), Yd(R.uniform(3.6, 7.5))) for _ in range(34)) for _ in range(9)], M)     # 양옆에만 드문드문 풀 뭉치 (가운데는 매끈하게)
    for i in range(16): s = R.choice((-1, 1)); flower(s*PX*R.uniform(.80, .97), Yd(R.uniform(3.9, 7.5)), R.uniform(.045, .06), .05, R.choice(['#ffffff', '#ffe27a', '#ffb3cb']), .5)
    W = clay('#ffffff', .7, .1, .05); top = .004     # 흰 선은 거의 바닥 높이 (판정 위치에서 안 뜨게)
    def line(x0, y0, x1, y1, w=.09): box(((x0+x1)/2, (y0+y1)/2, top-.01), (abs(x1-x0)+w, abs(y1-y0)+w, .03), W, bev=.01)
    line(-PX+.35, GY, PX-.35, GY); bx, by = 1.3*G, Yd(DG-.72)
    line(-bx, GY, -bx, by); line(bx, GY, bx, by); line(-bx, by, bx, by)
    torus((0, Yd(DG/ZK), -.005), .37*G, .042, W, scl=(1, 1, .5)); ball((0, Yd(DG-1.25), .0), (.12, .12, .02), W, seg=24)
    goal()
    # 나무 관중석
    cs = ['#ff9db3', '#ffd27a', '#8fd0ff']; w1 = wood('#e8b27a', '#c98a50')
    for k, (d, h) in enumerate(TIERS):
        dep = .26*G; y = Yd(d)+dep/2-.02; z = h*G; hw = (STAND_X+.015*k)*G
        box((0, y, z/2-.06), (2*hw, dep, z-.02), w1, bev=.025); box((0, y-.02, z-.05), (2*hw+.1, dep-.02, .10), clay(cs[k], .6, .15, .05), bev=.045)
    yF = Yd(9.22+.30)
    for i, c in enumerate(['#ff6f91', '#5cb8ff', '#ffc94a', '#4fd3a0', '#ff6f91', '#5cb8ff']): flag((i-2.5)*.6*G, yF, .82*G, c, side=1, w=.62)
    bunting((-2.5*.6*G, yF, .74*G), (2.5*.6*G, yF, .74*G), .10, 30, s=.085)
    # 야자수 + 등불 줄
    for s in (-1, 1):
        palm(s*1.92*G, Yd(7.45), 2.1, -s*.7)
        bush(s*1.93*G, Yd(6.75), .72); bush(s*1.98*G, Yd(5.75), .6); rock(s*2.1*G, Yd(6.3), .7); bush(s*1.72*G, Yd(8.25), .55); rock(s*1.98*G, Yd(7.9), .5)
        a, b = Vector((s*1.80*G, Yd(7.45), 1.92)), Vector((s*1.5*G, yF, .80*G)); bulbs([a.lerp(b, i/9)-Vector((0, 0, .34*4*(i/9)*(1-i/9))) for i in range(10)], .055, ('#ffc93c', '#ff8fb3', '#7fd0ff', '#8fe3b0'), .9)
        a, b = Vector((s*2.0*G, Yd(7.45), 1.92)), Vector((s*2.9*G, Yd(8.6), 1.6)); bulbs([a.lerp(b, i/11)-Vector((0, 0, .30*4*(i/11)*(1-i/11))) for i in range(12)], .055, ('#ff8fb3', '#ffc93c', '#8fe3b0', '#7fd0ff'), .9)
        island(1.5, .8, .5, -.2, s*2.95*G, Yd(8.6), .05, 4+s); palm(s*2.95*G, Yd(8.6), 1.9, s*.6, -.2); bush(s*3.1*G, Yd(8.45), .5, -.22); flower(s*2.8*G, Yd(8.4), .07, .0, '#ff8fb3')
    starfish(-2.02*G, Yd(5.2), .2, .02, rot=.4); shell(2.02*G, Yd(5.25), .26, .04)
    far_isle(-10.5, 24, 1.05, palms=1); far_isle(9.6, 27, 1.2, palms=2); far_isle(-19, 40, 1.5, palms=2); far_isle(21, 44, 1.6)
    for x, y, z, k in ((-9.3, 40, 2.15, .8), (1.6, 44, 2.5, .62), (10.6, 40, 2.3, .9), (-19.0, 44, 2.7, 1.0), (-14.0, 40, 5.0, .9), (5.5, 42, 5.2, .8)): cloud(x, y, z, k)

# 응원단: 시안의 4종 + 색만 바꾼 4종 (2줄). 순서 = BKD.FAN
FAN = [('fan_fish', None), ('fan_jelly', None), ('fan_seal', None), ('fan_star', None), ('fan_fish', '#ffc23c'), ('fan_jelly', '#b99bff'), ('fan_seal', '#7fdcb8'), ('fan_star', '#ff7f9f')]
def fans(px):
    r = sc.render; sky(); sun((-5, -5, 8)); r.film_transparent = True; cell = 1.3; hh = 1.2
    for i, (n, c) in enumerate(FAN):
        e = animal(n, (i % 4-1.5)*cell, 0, 1.0, 0, -(i//4)*hh)
        for o in e.children:       # 다리 어두운 면 바로잡기 + 색 바꾸기 (몸 색 = 가장 넓은 재질)
            fixn(o.data)
        if not c: continue
        new = {}; k = hexc(c)      # GLB 재질 번호: 0 몸 · 7 지느러미 · 1 배(물고기·바다표범) 또는 다리(해파리)
        tint = {'0': k, '7': tuple(v*.75 for v in k[:3])+(1,), '1': tuple(v*.75 for v in k[:3])+(1,) if n == 'fan_jelly' else tuple(v+(1-v)*.55 for v in k[:3])+(1,)}
        for o in e.children:
            for sl in o.material_slots:
                m = sl.material; i_ = m.name.split('.')[0].split('_')[-1] if m else ''
                if i_ not in tint: continue
                if m not in new: new[m] = m.copy(); next(x for x in new[m].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = tint[i_]
                sl.link = 'OBJECT'; sl.material = new[m]
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.ortho_scale = 4*cell; o.location = (0, -20, hh/2-.08-hh/2); o.rotation_euler = (pi/2, 0, 0)
    return 4*px, round(2*px*hh/cell)

GBOX = (-1.12, .27, 1.12, 1.06)            # 골대 그림 범위 (골대 가운데·수평선 기준 단위)
# ── 폰 (bk-play.html, 값은 PHD 와 같게): 잔디는 바닥만 있는 그림이라 화면 비율에 맞춰 세로로 늘여도 원근이 맞음(수평 시선 투영)
#   s = 원근 배율 1/(ZN+(1-ZN)u), 단위 = 골대 반쪽. 잔디 그림: 가로 ±PG.x, s 는 s0(먼 쪽)~s1(앞), 세로 1 s = PG.k 단위
PN = 1.38; ZN = 1/PN; PG = dict(x=2.3, s0=.78, s1=1.46, k=4.0); PB = dict(x=2.65, t=.95, b=.03, cam=.43, d=7.0)
def pground(w):
    k = w/(2*PG['x']); h = round((PG['s1']-PG['s0'])*PG['k']*k); D = 6.8
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; o.location = (0, 0, PG['k']*G); o.rotation_euler = (pi/2, 0, 0)
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*D/(2*PG['x']); c.clip_end = 600; c.shift_y = -((PG['s1']+PG['s0'])/2*PG['k']*k)/w
    Y = lambda u: D*(ZN+(1-ZN)*u)*G; X = lambda x: x*G
    sky(); sun((-5, -5, 8)); A, B = clay('#86df5c', .85, .15, .2, 48, .4, var='#74d04c', vs=5), clay('#6ccb48', .85, .15, .2, 48, .4, var='#5cbd40', vs=5)
    for i in range(22):
        u0, u1 = 1.0+.14*(i-12), 1.0+.14*(i-11); box((0, (Y(u0)+Y(u1))/2, -.06), (7.4*G, Y(u1)-Y(u0)+.004, .12), A if i % 2 else B, bev=.012)
    for M in (A, B): blades([(cx+R.uniform(-.06, .06), cy+R.uniform(-.05, .05), R.uniform(.016, .024), R.uniform(.05, .10)) for cx, cy in ((R.choice((-1, 1))*G*R.uniform(1.06, 2.6), Y(R.uniform(1.02, 1.6))) for _ in range(26)) for _ in range(9)], M)
    for i in range(10): flower(R.choice((-1, 1))*G*R.uniform(1.08, 2.4), Y(R.uniform(1.08, 1.5)), R.uniform(.04, .055), .05, R.choice(['#ffffff', '#ffe27a', '#ffb3cb']), .3)
    W = clay('#ffffff', .7, .1, .05); top = .004
    def line(x0, u0, x1, u1, w=.06): box(((X(x0)+X(x1))/2, (Y(u0)+Y(u1))/2, top-.01), (abs(X(x1)-X(x0))+w, abs(Y(u1)-Y(u0))+w, .03), W, bev=.01)
    line(-3.6, 1, 3.6, 1); bx = 1.45
    for s in (-1, 1): line(s*bx, 1, s*bx, .78); line(s*3.2, 1, s*3.2, .22)
    line(-bx, .78, bx, .78); line(-3.2, .22, 3.2, .22); ball((0, Y(.45), 0), (.09, .14, .02), W, seg=24)
    arc = [(X(sin(a)*1.35), Y(.45-cos(a)*.42), -.012) for a in [(-1.2+.05*i) for i in range(49)] if .45-cos(a)*.42 < .22]; tube(arc, .034, W, res=4)
    return w, h
def pback(w):       # 골대 뒤: 하늘·바다·관중석·응원단 (아래끝 = 관중석 앞 잔디 선)
    k = w/(2*PB['x']); h = round((PB['t']+PB['b'])*k); D = PB['d']; kit.sky.h = (PB['b']+PB['cam'])/(PB['t']+PB['b'])
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; o.location = (0, 0, PB['cam']*G); o.rotation_euler = (pi/2, 0, 0)
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*D/(2*PB['x']); c.clip_end = 600; c.shift_y = ((PB['t']-PB['b'])/2*k-PB['cam']*k)/w
    sky(); sun((-5, -5, 8)); Yb = D*G; sea(-.3, [(0, Yb-1, 9, 2.5)], y0=Yb)
    box((0, Yb+.9, -.1), (16, 2.0, .2), clay('#7ad552', .85, .15, .2, 48, .4), bev=.02)
    cs = ['#ff9db3', '#ffd27a', '#8fd0ff']; w1 = wood('#e8b27a', '#c98a50'); hw = 1.36*G
    for r, z in enumerate((.10, .215, .33)):
        y = Yb+.30+.55*r; box((0, y, z*G/2-.05), (2*hw, .55, z*G), w1, bev=.02); box((0, y-.03, z*G-.03), (2*hw+.08, .52, .08), clay(cs[r], .6, .15, .05), bev=.035)
        n = 13
        for i in range(n):
            x = ((i+(.75 if r % 2 else .4))/n-.5)*2*(hw-.12)+R.uniform(-.05, .05)
            if R.random() < .08: continue
            q = R.randrange(4); animal(('fan_fish', 'fan_jelly', 'fan_seal', 'fan_star')[q], x, y-.05, .36, R.uniform(-.25, .25), z*G+.01)
    yF = Yb+2.0
    for i, cc in enumerate(['#ff6f91', '#5cb8ff', '#ffc94a', '#4fd3a0', '#ff6f91', '#5cb8ff', '#ffc94a']): flag((i-3)*.44*G, yF, .70*G, cc, side=1, w=.5)
    bunting((-3*.44*G, yF, .60*G), (3*.44*G, yF, .60*G), .08, 34, s=.07)
    for s in (-1, 1): palm(s*1.62*G, Yb+.7, 1.55, -s*.55); bush(s*1.55*G, Yb+.35, .5); bush(s*1.95*G, Yb+.4, .6); rock(s*1.78*G, Yb+.2, .4); palm(s*2.35*G, Yb+.9, 1.7, s*.5)
    far_isle(-9, 46, 1.0, palms=1); far_isle(12, 50, 1.1, palms=2)
    for x, z, q in ((-5.5, 3.0, .55), (3.5, 3.3, .5), (12, 3.0, .6)): cloud(x, 44, z, q)
    for a in list(kit._A.values()): [fixn(m) for m, _ in a[0]]
    return w, h

def pack():
    from PIL import Image
    src, dst = WORK+'/out/bk_%s.png', os.path.join(D, '../../../public/img/baked/bk'); os.makedirs(dst, exist_ok=True)
    for n, q in (('stage', 80), ('goal', 86), ('post', 86), ('fans', 86), ('pground', 76), ('pback', 82)):
        if not os.path.exists(src % n): continue
        im = Image.open(src % n)
        if n in ('stage', 'pground', 'pback'): im = im.convert('RGB')
        if n in ('goal', 'post'): k = im.width/(XL+XR); im = im.crop([round(v*k) for v in (XL+GBOX[0], YT+GBOX[1], XL+GBOX[2], YT+GBOX[3])])
        f = '%s/%s.webp' % (dst, n); im.save(f, 'WEBP', quality=q, alpha_quality=90, method=6); print(f, im.size, os.path.getsize(f)//1024, 'KB')

if __name__ == '__main__':
    if sys.argv[1] == 'pack': pack(); sys.exit()
    what, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(WORK+'/out', exist_ok=True); out = '%s/out/bk_%s.png' % (WORK, what)
    if what in ('fans', 'pground', 'pback'): W_, H_ = {'fans': fans, 'pground': pground, 'pback': pback}[what](w)
    else:
        W_, H_ = camera(w)
        if what == 'stage': stage()
        else:
            sky(); sun((-5, -5, 8)); goal(what == 'post'); r = sc.render; r.film_transparent = True; r.use_border = True      # 골대가 있는 곳만 계산
            r.border_min_x, r.border_max_x = (XL+GBOX[0]-.02)/(XL+XR), (XL+GBOX[2]+.02)/(XL+XR); r.border_min_y, r.border_max_y = 1-(YT+GBOX[3]+.02)/(YT+YB), 1-(YT+GBOX[1]-.02)/(YT+YB)
    if sc.render.film_transparent: sc.render.image_settings.color_mode = 'RGBA'
    render(out, W_, H_, spp)
