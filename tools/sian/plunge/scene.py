"""물놀이 장애물 서바이벌 시안.  STAGE_WORK=<작업 폴더> TH=4 python scene.py <spin|phone|door|wall|tiles|crown> <나갈 png> [가로] [세로] [샘플]
무대 부품은 tools/blender/stage/kit.py. 재질은 전부 「공기 넣은 튜브」(반들반들한 비닐 + 이음매)"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../../blender/stage')
from kit import *
R = random.Random(7); PINK, YEL, SKY, MINT, LAV, CREAM, ORG, NAVY = '#ff6b93', '#ffcf45', '#45b9ff', '#4fd8a0', '#a98bff', '#fff6e8', '#ff9a3d', '#3a4a8c'
V = lambda c, e=0.: clay(c, .26, .18, .012, 5, .1, coat=.55, emit=e)   # 비닐
def arr(pts, h, c, z, par=None, rot=0.): o = poly(pts, h, V(c), z, .03, par=par); o.rotation_euler[2] = rot; return o
def cap(p, q, r, m, par=None):   # 둥근 막대
    p, q = Vector(p), Vector(q); d = q-p; cyl((p+q)/2, r, d.length, m, rot=d.to_track_quat('Z', 'Y').to_euler(), v=40, par=par); [ball(t, (r,)*3, m, seg=28, par=par) for t in (p, q)]
def stripe(p, q, r, a, b, n=8, par=None):   # 줄무늬 둥근 막대
    p, q = Vector(p), Vector(q); e = (q-p).to_track_quat('Z', 'Y').to_euler(); L = (q-p).length/n
    for i in range(n): cyl(p.lerp(q, (i+.5)/n), r*(1. if i % 2 else 1.025), L*1.005, V(a if i % 2 else b), rot=e, v=40, par=par)
    ball(p, (r*1.02,)*3, V(b), seg=28, par=par); ball(q, (r*1.02,)*3, V(a if (n-1) % 2 else b), seg=28, par=par)
def beach(loc, r, rot=(.5, .4, 0), cols=(PINK, CREAM, SKY, CREAM, YEL, CREAM)):
    e = empty(loc, rot); n = len(cols)
    for k in range(n):
        vs, fs, U, W = [], [], 7, 18
        for i in range(U+1):
            a = (k+i/U)*tau/n
            for j in range(W+1): t = pi*j/W; vs.append((r*sin(t)*cos(a), r*sin(t)*sin(a), r*cos(t)))
        for i in range(U):
            for j in range(W): b = i*(W+1)+j; fs.append((b, b+1, b+W+2, b+W+1))
        me = bpy.data.meshes.new('bb'); me.from_pydata(vs, [], fs); smooth(me); add(bpy.data.objects.new('bb', me), V(cols[k]), par=e)
    for s in (1, -1): ball((0, 0, s*r*.985), (r*.2, r*.2, r*.05), V(CREAM), par=e, seg=24)
def donut(x, y, z, R_=.8, a=PINK, b=CREAM, rot=(0, 0, 0)):
    e = empty((x, y, z), rot); n = 10
    torus((0, 0, 0), R_, R_*.34, V(b), par=e)
    for i in range(0, n, 2):
        vs, fs, U, W = [], [], 8, 20; r = R_*.347
        for u in range(U+1):
            t = (i+u/U)/n*tau
            for w in range(W): f = w/W*tau; vs.append(((R_+r*cos(f))*cos(t), (R_+r*cos(f))*sin(t), r*sin(f)))
        for u in range(U):
            for w in range(W): fs.append((u*W+w, u*W+(w+1) % W, (u+1)*W+(w+1) % W, (u+1)*W+w))
        me = bpy.data.meshes.new('dn'); me.from_pydata(vs, [], fs); smooth(me); add(bpy.data.objects.new('dn', me), V(a), par=e)
def pad(x, y, w, l, a, b, z=0., n=6, rail=None, h=.7, feet=True):   # 떠 있는 매트 (길쭉한 쪽 = y)
    box((x, y, z-h/2), (w, l, h), V(a), bev=.24)
    for i in range(n): box((x, y-l/2+(i+.5)*l/n, z+.005), (w-.55, l/n*.5, .05), V(b), bev=.02)
    if rail:
        for s in (-1, 1): stripe((x+s*(w/2-.05), y-l/2+.3, z+.2), (x+s*(w/2-.05), y+l/2-.3, z+.2), .24, CREAM, rail, max(4, int(l/.8)))
    if feet:
        for s in (-1, 1):
            for k in range(max(2, int(l/2.6))): donut(x+s*(w/2-.1), y-l/2+(k+.5)*l/max(2, int(l/2.6)), -.38, .62, [PINK, SKY, YEL, MINT][(k+(s > 0)) % 4])
def wheel(x, y, r, a, b, z=0., turn=0., d=1, bar=True, arm=CREAM, arm2=PINK, h=.62, hb=.55):   # 도는 원판 + 도는 막대
    cyl((x, y, z-h/2), r, h, V(a), bev=.2, v=96); torus((x, y, z-.05), r-.02, .2, V(CREAM)); n = 10
    for i in range(0, n, 2): t0 = turn+i/n*tau; poly([(x, y)]+[(x+(r-.28)*cos(t0+k/8*tau/n), y+(r-.28)*sin(t0+k/8*tau/n)) for k in range(9)], .05, V(b), z+.03, .012)
    for k in range(3):   # 도는 쪽 화살표
        t = turn+k/3*tau+.3; e = empty((x+cos(t)*r*.68, y+sin(t)*r*.68, z+.07), (0, 0, t+pi/2*d)); s = r*.13
        poly([(-s, s), (.1*s, s), (1.15*s, 0), (.1*s, -s), (-s, -s), (0, 0)], .05, V('#ffffff'), 0, .012, par=e)
    if bar:
        cyl((x, y, z+.35), .42, .8, V(arm2), .34, bev=.08); ball((x, y, z+.82), (.4, .4, .3), V(YEL)); t = turn+.9
        for s in (0, pi): stripe((x+cos(t+s)*.4, y+sin(t+s)*.4, z+hb), (x+cos(t+s)*(r-.3), y+sin(t+s)*(r-.3), z+hb), .2, arm, arm2, 7)
def who(name, x, y, z=0., s=.6, rot=0., mood='idle', tilt=0., roll=0.): return animal(name, x, y, s, rot, z, mood, tilt, roll)
def crowd(L, rot, s=.6, seed=3):   # [(x, y, z, 점프 높이)]
    q = random.Random(seed); names = ANI*4
    for i, p in enumerate(L): x, y, z = p[:3]; j = p[3] if len(p) > 3 else 0; who(names[(i*5+seed) % 12], x, y, z+j, s, rot+q.uniform(-.35, .35), 'happy' if j or q.random() < .4 else 'idle', q.uniform(-.1, .04)*(1 if abs(rot) < 1 else -1), q.uniform(-.16, .16))
def splash(x, y, z=-.42, s=1.):
    m = clay('#d9fbff', .1, .3, 0, coat=.8); n = 11; torus((x, y, z+.03), .62*s, .1*s, m, scl=(1, 1, .6)); torus((x, y, z), 1.05*s, .05*s, m, scl=(1, 1, .5))
    for i in range(n): a = i/n*tau; h = s*(.75+.4*((i*7) % 5)/4); tube([(x+cos(a)*.5*s, y+sin(a)*.5*s, z), (x+cos(a)*.66*s, y+sin(a)*.66*s, z+h*.6), (x+cos(a)*.92*s, y+sin(a)*.92*s, z+h)], .1*s, m, .035*s); ball((x+cos(a)*.98*s, y+sin(a)*.98*s, z+h*1.06), (.085*s,)*3, m, seg=16)
def printed(t, loc, w, h, k=.8):   # 한글은 입체로 세우면 속이 메워져서 그림으로 인쇄해 붙임
    from PIL import Image, ImageDraw, ImageFont
    H = 400; im = Image.new('RGB', (int(H*w/h), H), CREAM); ImageDraw.Draw(im).text((im.width/2, H/2), t, NAVY, ImageFont.truetype(WORK+'/ss.ttf', int(H*k)), anchor='mm'); f = f'{WORK}/sign_{os.getpid()}.png'; im.save(f)
    m = bpy.data.materials.new('sg'); m.use_nodes = True; nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f); b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .5; nt.links.new(n.outputs[0], b.inputs['Base Color'])
    me = bpy.data.meshes.new('sg'); me.from_pydata([(-w/2, 0, -h/2), (w/2, 0, -h/2), (w/2, 0, h/2), (-w/2, 0, h/2)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', c) for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]; add(bpy.data.objects.new('sg', me), m, loc)
def arch(x, y, w, h, a, b, label, z=0.):   # 공기 기둥 문
    for s in (-1, 1): stripe((x+s*w/2, y, z), (x+s*w/2, y, z+h), .36, a, b, 7)
    box((x, y, z+h+.25), (w+1.3, .7, 1.25), V(a), bev=.3); box((x, y-.36, z+h+.25), (w+.7, .08, .86), V(CREAM), bev=.04); printed(label, (x, y-.405, z+h+.25), w+.62, .8, .95); [ball((x+s*(w/2+.1), y, z+h+1.1), (.3,)*3, V(YEL)) for s in (-1, 1)]
def view(pos, pitch, vf, tx=0., wh=16/9):   # 카메라: 내려다보는 각과 위아래 화각으로. 수평선 높이에 하늘색을 맞춤
    p, f = radians(pitch), radians(vf); d = pos[2]/math.tan(-p) if pitch < 0 else 50; look(pos, (tx, pos[1]+d, 0), 30); c = sc.camera.data; c.sensor_fit = 'VERTICAL'; c.angle = f; base((1+math.tan(-p)/math.tan(f/2))/2)
def base(h=.62, d=(-5, -5, 8)):
    sky.h = min(.97, max(.05, h)); sky('#3fabf5', '#e9fbff'); sun(d, 3.9); sea(-.55, (), mid='#4ad3dd', far='#2aa3d8', y0=-20, far_d=70, size=260)
    for x, y, s in ((-26, 44, 2.3), (24, 50, 2.6), (-8, 66, 2.2), (44, 62, 3.)): far_isle(x, y, s, -.55, palms=2)
def finish(x, y, w, z=0.):
    n = int(w/.45)
    for i in range(n):
        for j in range(3): box((x-w/2+(i+.5)*w/n, y+(j-1)*.42, z+.03), (w/n*.98, .41, .06), V('#ffffff' if (i+j) % 2 else NAVY), bev=.012)

def course(k):   # 빙글 섬. k = 1 이면 카메라 쪽으로 달려옴, -1 이면 멀리 달려감
    Y = lambda y: y*k
    pad(0, Y(20), 11, 5, SKY, '#7fd0ff', .0, 5, PINK); wheel(-4.1, Y(14.2), 3.1, PINK, '#ff94b1', 0, .2, 1, True, CREAM, SKY); wheel(3.9, Y(13.4), 3.1, MINT, '#86e9c1', 0, 1.1, -1, True, CREAM, ORG)
    wheel(0, Y(8.2), 3.3, LAV, '#c5b0ff', 0, 2., 1, True, CREAM, PINK); wheel(-6.9, Y(8.5), 2.5, YEL, '#ffe07f', 0, .5, -1, False); wheel(6.9, Y(7.6), 2.5, SKY, '#8fd6ff', 0, .9, 1, False)
    pad(0, Y(2.1), 10.5, 5, CREAM, '#ffe3ea', 0, 5, MINT)
    for x in (-3.4, 0, 3.4): cyl((x, Y(2.6), .55), .42, 1.1, V(PINK if x else YEL), bev=.12); torus((x, Y(2.6), .75), .42, .1, V(CREAM)); ball((x, Y(2.6), 1.15), (.5, .5, .34), V(CREAM))   # 통통 튀는 기둥
    return Y
def spin():
    view((0, -15.6, 8.8), -18.2, 39); Y = course(1); pad(0, -3.4, 9.6, 4.6, YEL, '#ffe07f', 0, 5, PINK); finish(0, -2.1, 8.6)
    arch(0, 22.3, 9.4, 3., PINK, CREAM, '출발')
    beach((-3.1, 4.4, .95), .95, (.5, .9, .2)); beach((2.6, -.9, .9), .9, (1.1, .2, .6)); beach((8.6, 1.5, .1), .8)
    crowd([(-3.6, 21, 0), (-1.2, 20.4, 0), (1.4, 21, 0, .4), (3.5, 20.2, 0), (-4.6, 19, 0), (4.8, 19, 0), (-5.6, 14.9, 0), (-3, 12.3, 0), (2.6, 12., 0), (5.6, 14.6, 0, .6), (4.2, 11.6, 0), (-1.9, 9.7, 0), (1.9, 7., 0), (.6, 10.3, 0, .7), (-2.1, 6.4, 0), (-7.6, 8.8, 0), (-6.2, 7.2, 0), (7.4, 7.9, 0), (6.1, 6.2, 0, .5), (-4.4, 2.4, 0), (-1.6, 1.4, 0, .55), (1.7, 2.9, 0), (4.5, 1.2, 0), (-2.7, -2.6, 0), (.4, -3.1, 0), (3.1, -3.7, 0, .5)], 0, .66)
    who('pig', 9.6, 11.4, 1.3, .66, .5, 'happy', .5, 1.1); who('tiger', -.2, 14.7, .9, .66, .2, 'happy', -.9, .6); splash(-10.6, 4.6, -.55, 1.25); who('chick', -10.6, 4.6, -.5, .6, .3, 'happy')
    animal('octo_hat', -12.6, 13.5, 2.5, .35, -1.1); donut(11.8, 3.9, -.35, 1., MINT); who('hamster', 11.8, 3.9, -.3, .62, -.5, 'happy'); animal('turtle', -9.6, -.6, 1.0, .5, -.7)
    [cloud(x, y, z, s) for x, y, z, s in ((-13, 44, 9, 1.9), (9, 50, 10.5, 2.2), (25, 46, 8.6, 1.7))]; palm(13.5, 20, 4.6, -1, -.5); far_isle(14, 20.5, 1.6, -.55, palms=0)
def phone():
    view((.25, -17., 5.1), -18.5, 60, .1); course(-1); pad(0, 5.2, 9.6, 6.4, YEL, '#ffe07f', 0, 7, PINK); arch(0, 8, 8.4, 3.1, PINK, CREAM, '골인'); finish(0, 6.6, 8.6)
    who('bunny', .25, -11.1, .42, .66, pi+.12, 'happy', -.06, .08)
    crowd([(-1.7, -8.9, 0), (2., -8.2, 0), (1.1, -6.6, 0, .5), (-4.7, -14.6, 0), (-6.6, -8.3, 0), (6.9, -7.9, 0), (-1.6, -2.4, 0), (2.3, -1.6, 0, .5), (-3.2, -.8, 0), (.4, 4.3, 0), (3, 3.4, 0)], pi, .66, 5); who('pig', 4.1, -10.2, 1.1, .66, 2.2, 'happy', .7, 1.); beach((-2.9, 1.5, .95), .95); splash(-3.4, -5.3, -.55, 1.)
    animal('octo_hat', 9.5, 3.5, 2.3, -.4, -1.); palm(-10.5, 15, 4.6, 1, -.5); far_isle(-11, 15.5, 1.6, -.55, palms=0); [cloud(x, y, z, s) for x, y, z, s in ((-7, 44, 12, 1.8), (8, 50, 17, 2.1), (2, 46, 23, 1.6))]
def door():
    view((0, -17.4, 9.4), -15.6, 31); q = random.Random(4)
    pad(0, -.6, 13, 9.6, SKY, '#7fd0ff', 0, 9, PINK); pad(0, 9.3, 13, 8.4, MINT, '#86e9c1', .9, 8, YEL); pad(0, 17.6, 13, 6., LAV, '#c5b0ff', 1.8, 6, PINK)
    def row(y, z, words, real, done, cols):
        n = len(words); w = 12.2/n
        for i in range(n+1): x = -6.1+i*w; stripe((x, y, z), (x, y, z+3.05), .26, CREAM, PINK, 7)
        box((0, y, z+3.3), (13, .62, .7), V(YEL), bev=.26)
        for i, t in enumerate(words):
            x = -6.1+(i+.5)*w; c = cols[i % len(cols)]
            if i == real and done:   # 열린 진짜 문: 조각이 날아감
                for a in range(9): box((x+q.uniform(-1.2, 1.2), y+q.uniform(.6, 2.6), z+q.uniform(.3, 2.6)), (q.uniform(.3, .6), .14, q.uniform(.3, .6)), V(c), (q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-1, 1)), .05)
            else: box((x, y, z+1.45), (w-.56, .34, 2.84), V(c), bev=.15); box((x, y-.17, z+.95), (w-1.15, .1, 1.3), V(CREAM), bev=.04); ball((x+w*.27, y-.26, z+.95), (.12,)*3, V(YEL), seg=20)
            box((x, y-.3, z+2.42), (w-.62, .16, .74), V(CREAM), bev=.07); text(t, (x, y-.4, z+2.4), .56, V(NAVY), depth=.02)
    row(3.2, 0, ('bread', 'brave', 'brown', 'break'), 1, True, (SKY, PINK, MINT, ORG)); row(12.9, .9, ('quiet', 'quick', 'queen'), 9, False, (PINK, LAV, SKY))
    crowd([(-1.9, 2.2, 0), (-1.3, .6, 0, .4), (-2.4, -.4, 0), (-.6, -.7, 0), (-1.8, 5.6, .9), (-1., 6.9, .9, .4), (-2.7, 7.6, .9), (.4, 8.8, .9), (2.5, 8., .9), (-3.4, 10.3, .9), (4.6, 9.9, .9), (.3, 11.2, .9), (-3.6, -2.6, 0), (.9, -2.4, 0), (3., -1.9, 0), (-5, -1.2, 0), (4.9, -2.3, 0)], pi, .68, 2)
    who('bear', 1.6, 1.2, .55, .68, .4, 'happy', -.9, .3); who('penguin', 4.5, 1.5, .1, .68, 2.6, 'idle', .25, -.5); [ball((x, y, z), (.1,)*3, V(YEL, .4), seg=16) for x, y, z in ((1.2, 1.9, 1.9), (1.8, 2., 2.1), (2.3, 1.8, 1.7), (.9, 1.6, 1.5))]
    animal('crab_happy', 8.3, 3.6, 1.3, -.5, -.4); animal('octo_hat', -10.4, 8.5, 2.3, .5, -.9); donut(8.6, -2.2, -.35, 1.1, PINK); [cloud(x, y, z, s) for x, y, z, s in ((-15, 46, 9.5, 2.), (10, 52, 11, 2.2))]
def wall():
    view((-4.2, -16.6, 7.4), -12.8, 30, 1.9); pad(0, 1.5, 12.4, 13, SKY, '#7fd0ff', 0, 11, PINK)
    def w_(y, c, holes, sm):   # 구멍 난 벽: 칸을 쌓고 구멍 자리는 비움
        H, n = 3.6, 24; g = 12/n
        for i in range(n):
            x = -6+(i+.5)*g; lo = 0
            segs = [(0, H)]
            for hx, hw, hh, hb in holes:
                if abs(x-hx) < hw/2: segs = [(0, hb), (hb+hh, H)]
            for a, b in segs:
                if b-a > .05: box((x, y, (a+b)/2+.02), (g*1.01, .8, b-a), V(c if (i//3) % 2 else sm), bev=.05)
        for hx, hw, hh, hb in holes: [stripe((hx+s*hw/2, y-.38, hb+.1), (hx+s*hw/2, y-.38, hb+hh), .15, CREAM, YEL, 6) for s in (-1, 1)]; stripe((hx-hw/2, y-.38, hb+hh), (hx+hw/2, y-.38, hb+hh), .15, YEL, CREAM, 6)
        for s in (-1, 1): ball((s*2.9, y-.43, 3.05), (.34, .1, .4), V('#ffffff')); ball((s*2.9+.06, y-.51, 3.0), (.19, .06, .24), V(NAVY))   # 장난스러운 눈
        tube([(-.9, y-.47, 2.75), (0, y-.5, 2.5), (.9, y-.47, 2.75)], .09, V(NAVY)); stripe((-6.2, y, H+.2), (6.2, y, H+.2), .3, CREAM, c, 14)
    w_(3.6, PINK, [(-4.1, 1.9, 1.75, 0), (1.3, 1.7, 1.75, 0), (4.6, 1.5, 1.6, .9)], '#ff8dab'); w_(7.6, LAV, [(-1.2, 1.9, 1.75, 0), (4.2, 1.7, 1.75, 0)], '#bda6ff')
    crowd([(-4.2, 1.7, 0), (-3.5, .3, 0), (-4.7, -.9, 0), (1.3, 2.1, 0), (.7, .6, 0), (1.9, -.6, 0), (2.9, .9, 0), (-2.1, -.4, 0), (-.9, -2.4, 0), (3.6, -2.1, 0), (-3, -3.2, 0), (4.5, 2., 0, .95)], pi, .7, 6)
    who('tiger', -1.3, 2.7, .1, .7, 2.9, 'happy', .35, .1); who('koala', 7.9, 1.6, .9, .7, 1.4, 'happy', .6, 1.); splash(-9.6, 9.5, -.55, 1.25); who('frog', -9.6, 9.5, -.45, .66, .6, 'happy')
    for x, y, c in ((-9.6, 3.9, PINK), (9.9, -1.2, YEL), (8.9, 5.2, MINT)): donut(x, y, -.35, .95, c); 
    who('panda', -9.6, 3.9, -.3, .6, .9, 'happy'); who('cat', 9.9, -1.2, -.3, .6, -.8, 'happy'); who('hamster', 8.9, 5.2, -.3, .6, -.6, 'happy'); animal('octo_hat', 11.8, 13, 2.8, -.5, -1.); [cloud(x, y, z, s) for x, y, z, s in ((-15, 46, 9.5, 2.), (6, 52, 12, 2.2))]
def tiles():
    view((0, -18.4, 10.2), -17, 31); q = random.Random(9); N = {}
    for L, (z, c, d, r0) in enumerate(((0, SKY, '#86d2ff', 7.4), (3., PINK, '#ff95b2', 6.5))):   # 두 층. 둥근 튜브 발판
        for j in range(-7, 8):
            for i in range(-7, 8):
                x, y = (i+.5*(j % 2))*1.42, j*1.23
                if x*x+(y*1.05)**2 > r0*r0 or (L and q.random() < (.34 if x > -1 else .2)) or (not L and q.random() < .1): continue
                t = q.random(); st = 'warn' if L and t < .12 else 'sink' if L and t < .2 else ''; zz = z-(.55 if st == 'sink' else .0)
                m = V('#ffffff', .25) if st == 'warn' else V(c if (i+j) % 2 else d); cyl((x, y+2, zz-.14), .66, .28, m, bev=.1, v=40); torus((x, y+2, zz-.02), .56, .1, V(CREAM if st != 'warn' else YEL)); N.setdefault(L, []).append((x, y+2, zz, st))
    def on(L, x, y): return min((p for p in N[L] if p[3] != 'sink'), key=lambda p: (p[0]-x)**2+(p[1]-y)**2)
    P = [on(1, *p) for p in ((-3.8, -1.6), (-1.1, .6), (1.6, -2.2), (-4.4, 3.6), (.4, 4.2), (4., 1.6))]; names = ('cat', 'penguin', 'bear', 'frog', 'chick', 'fox')
    for i, (n, p) in enumerate(zip(names, P)): who(n, p[0], p[1], 3.02+(.75 if i in (1, 2) else 0), .86, q.uniform(-.5, .5), 'happy' if i in (1, 2, 3) else 'idle', 0, q.uniform(-.12, .12))
    p = on(0, 4.8, -1.); who('pig', p[0], p[1], .02, .84, .3, 'idle'); who('tiger', -5.7, -1.2, 1.3, .84, .3, 'happy', -.5, .7)
    for x, y, c, n in ((10.4, 7.6, PINK, 'bunny'), (-10.4, 3.2, YEL, 'panda'), (8.7, -.5, MINT, 'koala'), (10.6, 2.6, LAV, 'hamster')): donut(x, y, -.35, .98, c); who(n, x, y, -.3, .74, .7 if x < 0 else -.7, 'happy')
    for x, y, z, c in ((-6.9, -1.5, 3., SKY), (7.2, -1.7, 3.3, PINK), (-7.6, 2.4, 4.3, YEL)): ball((x, y, z), (.3, .3, .34), clay(c, .1, .5, 0, coat=.9, alpha=.85)); [ball((x+(.3+k*.22)*(-1 if x > 0 else -1)*(-1 if x > 0 else 1), y, z-.1*k-.1), (.07-.012*k,)*3, clay('#d9fbff', .1, .3, 0, coat=.8), seg=12) for k in range(3)]   # 물풍선
    for a in range(6): t = a/6*tau+.3; sin(t) < -.3 or stripe((cos(t)*8.3, 2+sin(t)*7.2, -.6), (cos(t)*8.3, 2+sin(t)*7.2, 4.6), .22, CREAM, [PINK, YEL][a % 2], 9); ball((cos(t)*8.3, 2+sin(t)*7.2, 4.9 if sin(t) > -.3 else -9), (.36,)*3, V(YEL))
    for a in range(6): t, u = a/6*tau+.3, (a+1)/6*tau+.3; min(sin(t), sin(u)) > -.3 and bunting((cos(t)*8.3, 2+sin(t)*7.2, 4.6), (cos(u)*8.3, 2+sin(u)*7.2, 4.6), .5, 12)
    animal('octo_hat', -14.5, 12, 3., .5, -1.); [cloud(x, y, z, s) for x, y, z, s in ((-16, 46, 8.5, 2.), (15, 52, 8.5, 2.2))]
def crown():
    view((-2., -17.6, 5.9), -4.6, 32, -.5); L = [(-1.5, 6, 0.), (4.6, 5.6, 1.5), (10.4, 5.2, 3.), (15.6, 4.8, 4.5)]; C = [(SKY, '#7fd0ff'), (MINT, '#86e9c1'), (YEL, '#ffe07f'), (PINK, '#ff94b1')]
    for (y, l, z), (a, b) in zip(L, C): pad(0, y, 11.5-y*.22, l, a, b, z, 5, PINK if a != PINK else SKY, .8+z*.55, z < .1)
    for (y, l, z), (y2, l2, z2) in zip(L, L[1:]):   # 오르막 미끄럼
        for s in (-1, 1): a, b = Vector((s*2.5, y+.5, z+.02)), Vector((s*2.5, y2-l2/2+.45, z2+.02)); d = b-a; box((a+b)/2-Vector((0, 0, .12)), (2.5, d.length, .34), V(CREAM), (math.atan2(d.z, d.y), 0, 0), .12); [box(a.lerp(b, t)+Vector((0, 0, .07)), (2.1, .14, .06), V(ORG), (math.atan2(d.z, d.y), 0, 0), .02) for t in (.2, .4, .6, .8)]
    z = 4.5; cyl((0, 16.6, z+.35), 1.5, .7, V(CREAM), 1.3, bev=.15); cyl((0, 16.6, z+.9), 1., .5, V(YEL), .9, bev=.12); gold = clay('#ffc235', .2, .05, 0, coat=.8, metal=.55, emit=.12); e = empty((0, 16.3, z+3.3), (.12, .1, 0), 2.)
    cyl((0, 0, 0), .72, .42, gold, .78, bev=.05, par=e); [(cap((cos(a)*.72, sin(a)*.72, .15), (cos(a)*.86, sin(a)*.86, .78), .13, gold, e), ball((cos(a)*.88, sin(a)*.88, .98), (.15,)*3, V([PINK, SKY, MINT][k % 3]), par=e, seg=24)) for k, a in enumerate([k/7*tau for k in range(7)])]; torus((0, 0, -.16), .76, .09, gold, par=e)
    for s in (-1, 1): stripe((s*3.1, 17.6, z), (s*3.1, 17.6, z+5.4), .26, CREAM, PINK, 8); ball((s*3.1, 17.6, z+5.7), (.38,)*3, V(YEL))
    bunting((-3.1, 17.6, z+5.3), (3.1, 17.6, z+5.3), .4, 12, s=.24); beach((-2.5, 7.6, 3.0), .95, (.3, .8, 0)); beach((2.6, 2.2, 1.45), .95, (1., .4, 0)); beach((-.4, 11., 3.95), .9, (.3, 1.4, .5))
    for x, y, zz, t in ((0, 4.9, 1.5, .5), (0, 10.6, 3., 2.3)): cyl((x, y, zz+.35), .36, .8, V(SKY), .3, bev=.08); ball((x, y, zz+.85), (.34, .34, .26), V(YEL)); [stripe((x+cos(t+s)*.35, y+sin(t+s)*.35, zz+.5), (x+cos(t+s)*2.9, y+sin(t+s)*2.9, zz+.5), .17, CREAM, PINK, 7) for s in (0, pi)]
    crowd([(-3.1, -1.6, 0), (3.4, -1.1, 0), (-2.4, .9, 1.02), (-3.6, 5.2, 1.5), (3.3, 5.6, 1.5, .5)], pi, .72, 4); who('penguin', -1.9, 13.9, 4.5, .72, pi-.3, 'happy'); who('bear', .7, 14.9, 5.9, .8, pi+.1, 'happy', -.35)
    who('frog', -1.2, 7.3, 2.5, .72, .4, 'happy', -.8, .7); animal('octo_hat', -10.6, 7.5, 2.6, .5, -.9); donut(9.4, 1.4, -.35, 1., YEL); who('koala', 9.4, 1.4, -.3, .64, -.5, 'happy'); palm(11.5, 16, 5., -1, -.5); far_isle(12, 16.5, 1.7, -.55, palms=0)
    [cloud(x, y, z, s) for x, y, z, s in ((-13, 44, 15, 2.), (11, 50, 18, 2.2), (-22, 46, 9, 1.8))]

if __name__ == '__main__':
    n, out = sys.argv[1:3]; w, h, spp = [int(v) for v in sys.argv[3:6]] if len(sys.argv) > 5 else (640, 360, 8); globals()[n](); render(out, w, h, spp, -.16)
