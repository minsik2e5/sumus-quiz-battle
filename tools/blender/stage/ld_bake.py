# 섬 땅따먹기(/ld) 게임용 굽기. 시안 = scenes.py ld() 와 같은 재질·부품, 카메라만 게임 좌표에 맞춤
#   python ld_bake.py bg <가로 px> <샘플>      바다 + 모래섬 + 풀 블록(빈 땅) + 웅덩이 + 옆 섬·산호  → .work/out/ld_bg.png
#   python ld_bake.py atlas <1칸 px> <샘플>    팀 블록(4색 × 2) · 모래성 본부 · 깃발 · 돛단배 조각 (투명)   → .work/out/ld_atlas.png
#   python ld_pack.py                          → public/img/baked/ld/*.webp  (자르는 자리도 여기)
# 좌표(1 = 한 칸): 칸(열 c, 줄 r)의 가운데 = (c-4.5, 6.5-r), 모래 윗면 z=0. 정사영, EL 도로 내려다봄
#   화면 = (cx + x·u,  cy - (y·sin EL + z·cos EL)·u)   ← public/ld-host.html 의 BK 와 꼭 같아야 함
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import numpy as np
EL = 48.; SE, CE = sin(radians(EL)), cos(radians(EL))
MAP = ['..####....', '.#######..', '.########.', '##########', '##########', '###..#####', '###..#####', '##########', '##########', '.#########', '.########.', '..#######.', '...#####..', '....##....']
LAND = {(c, r) for r, row in enumerate(MAP) for c, ch in enumerate(row) if ch == '#'}
GH = .42                       # 풀 블록 높이
BGW, BGH = 36., 18.            # 배경 그림이 담는 넓이 (칸)
TALL = 1.5                     # 조각 그림 속 팀 블록 높이 (화면에서는 아래를 잘라 낮춤)
BASEH = .66                    # 본부 블록 높이
SUN = (-5, -4, 9)
TEAM = [('#fb4460', '#ff6a80', '#d42945'), ('#3b7af8', '#5f96ff', '#2456d0'), ('#fdb424', '#ffca4a', '#de8e0c'), ('#10ab5c', '#36c47c', '#0a7d42')]
P = lambda c, r: (c-4.5, 6.5-r)
def cam(w_units, at=(0, 0, 0)):
    d = Vector((0, -cos(radians(EL)), sin(radians(EL)))); a = Vector(at)
    return look(a+d*40, a, None, ortho=w_units)
def outline(margin=.62, n=160):   # 땅 칸을 둘러싼 둥근 모래톱
    g = .05; xs = np.arange(-9, 9, g); ys = np.arange(-11, 11, g); X, Y = np.meshgrid(xs, ys); D = np.full(X.shape, 99.)
    for c, r in LAND:
        x, y = P(c, r); D = np.minimum(D, np.hypot(np.maximum(abs(X-x)-.5, 0), np.maximum(abs(Y-y)-.5, 0)))
    out = []
    for i in range(n):
        a = i/n*tau; rr = np.arange(2, 10.5, .02); ix = np.clip(((rr*cos(a)+9)/g).astype(int), 0, len(xs)-1); iy = np.clip(((rr*sin(a)+11)/g).astype(int), 0, len(ys)-1)
        ok = D[iy, ix] < margin; out.append(rr[ok].max())
    r = np.array(out); k = np.exp(-.5*(np.arange(-12, 13)/4.2)**2); k /= k.sum()
    big = np.maximum.reduce([np.roll(r, s)*(1-abs(s)*.006) for s in range(-3, 4)])      # 살짝 부풀린 뒤 매끈하게 (안쪽으로 파고들지 않게)
    s = np.convolve(np.concatenate([big[-12:], big, big[:12]]), k, 'valid')
    return [(s[i]*cos(i/n*tau), s[i]*sin(i/n*tau)) for i in range(n)]
def dist_img(polys, x0=-24., y0=-16., w=48., h=32., g=.08):   # 물가까지 거리 그림 (얕은 물빛·거품 줄이 진짜 섬 모양을 따라가게)
    nx, ny = int(w/g), int(h/g); X, Y = np.meshgrid(x0+(np.arange(nx)+.5)*g, y0+(np.arange(ny)+.5)*g); D = np.full(X.shape, 99.)
    for pts in polys:
        p = np.array(pts); q = np.roll(p, -1, 0); ins = np.zeros(X.shape, bool); d = np.full(X.shape, 99.)
        for (ax, ay), (bx, by) in zip(p, q):
            vx, vy = bx-ax, by-ay; t = np.clip(((X-ax)*vx+(Y-ay)*vy)/(vx*vx+vy*vy+1e-9), 0, 1); d = np.minimum(d, np.hypot(X-ax-vx*t, Y-ay-vy*t))
            c = ((ay > Y) != (by > Y)) & (X < (bx-ax)*(Y-ay)/((by-ay) or 1e-9)+ax); ins ^= c
        D = np.minimum(D, np.where(ins, 0, d))
    im = bpy.data.images.new('dist', nx, ny, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    a = np.ones((ny, nx, 4), np.float32); a[..., :3] = D[..., None]; im.pixels.foreach_set(a.ravel()); im.update(); return im, (x0, y0, w, h)
def sea_shape(z, polys, near='#8ff0e0', mid='#3cc9d6', far='#2aa3d8'):   # kit.sea 와 같은 물, 물가만 섬 모양 그대로
    im, (x0, y0, w, h) = dist_img(polys)
    m = bpy.data.materials.new('sea'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new; N = nt.nodes.new
    b.inputs['Roughness'].default_value = .16; b.inputs['IOR'].default_value = 1.33; b.inputs['Specular IOR Level'].default_value = .45
    tc = N('ShaderNodeTexCoord')
    mp0 = N('ShaderNodeMapping'); mp0.inputs['Location'].default_value = (-x0/w, -y0/h, 0); mp0.inputs['Scale'].default_value = (1/w, 1/h, 1); L(tc.outputs['Object'], mp0.inputs[0])
    ti = N('ShaderNodeTexImage'); ti.image = im; ti.interpolation = 'Cubic'; ti.extension = 'EXTEND'; L(mp0.outputs[0], ti.inputs[0]); dmin = ti.outputs[0]
    mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 2.2; mr.inputs['From Max'].default_value = 11; L(dmin, mr.inputs[0])     # 멀수록 파랑
    r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc(mid); e[1].color = hexc(far); L(mr.outputs[0], r.inputs[0]); col = r.outputs[0]
    wn = N('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = .8; wn.inputs['Detail'].default_value = 3; L(tc.outputs['Object'], wn.inputs['Vector'])
    a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .5; L(wn.outputs['Fac'], a.inputs[0]); L(dmin, a.inputs[2]); d2 = a.outputs[0]
    rs = N('ShaderNodeValToRGB'); e = rs.color_ramp.elements; e[0].color = (1, 1, 1, 1); e[0].position = .08; e[1].color = (0, 0, 0, 1); e[1].position = .9; rs.color_ramp.interpolation = 'EASE'
    mm = N('ShaderNodeMapRange'); mm.inputs['From Max'].default_value = 3.2; L(d2, mm.inputs[0]); L(mm.outputs[0], rs.inputs[0])
    mx = N('ShaderNodeMixRGB'); L(rs.outputs[0], mx.inputs[0]); L(col, mx.inputs[1]); mx.inputs[2].default_value = hexc(near); col = mx.outputs[0]
    fr = N('ShaderNodeValToRGB'); cr = fr.color_ramp; cr.elements[0].position = 0; cr.elements[0].color = (1, 1, 1, 1); cr.elements[1].position = 1; cr.elements[1].color = (0, 0, 0, 1)
    for p, v in ((.125, 1), (.14, 0), (.215, 0), (.225, .75), (.245, .75), (.26, 0), (.40, 0), (.41, .4), (.425, .4), (.44, 0)): q = cr.elements.new(p); q.color = (v, v, v, 1)
    mm2 = N('ShaderNodeMapRange'); mm2.inputs['From Max'].default_value = 2.6; L(d2, mm2.inputs[0]); L(mm2.outputs[0], fr.inputs[0])
    mf = N('ShaderNodeMixRGB'); L(fr.outputs[0], mf.inputs[0]); L(col, mf.inputs[1]); mf.inputs[2].default_value = (1, 1, 1, 1); col = mf.outputs[0]
    vo = N('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = .62; nd = N('ShaderNodeTexNoise'); nd.inputs['Scale'].default_value = 1.0
    av = N('ShaderNodeVectorMath'); av.operation = 'MULTIPLY_ADD'; av.inputs[1].default_value = (.8,)*3; L(tc.outputs['Object'], nd.inputs['Vector']); L(nd.outputs['Color'], av.inputs[0]); L(tc.outputs['Object'], av.inputs[2]); L(av.outputs[0], vo.inputs['Vector'])
    cr = N('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].color = (.30, .30, .30, 1); e[1].color = (0, 0, 0, 1); e[1].position = .11; cr.color_ramp.interpolation = 'EASE'; L(vo.outputs['Distance'], cr.inputs[0])
    mc = N('ShaderNodeMixRGB'); L(cr.outputs[0], mc.inputs[0]); L(col, mc.inputs[1]); mc.inputs[2].default_value = hexc('#e8fffb'); L(mc.outputs[0], b.inputs['Base Color'])
    bn = N('ShaderNodeTexNoise'); bn.inputs['Scale'].default_value = 1.6; bn.inputs['Detail'].default_value = 4; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 1.5, 1); L(tc.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], bn.inputs['Vector'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .4; bp.inputs['Distance'].default_value = .12; L(bn.outputs['Fac'], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, z)); o = bpy.context.object; o.data.materials.append(m); return o
def lights(): sky.h = .5; sky(); sun(SUN)
def bg(w, spp):
    lights(); R = random.Random(11); main = outline()
    isles = [(-10.4, -2.7, 1.95, 1.75), (10.7, -4.6, 1.8, 1.6), (12.6, 7.4, 1.7, 1.5), (-14.6, 6.6, 1.6, 1.4)]
    sea_shape(-.52, [main]+[ell(rx, ry, 60, .08, int(cx*3), cx, cy) for cx, cy, rx, ry in isles])
    poly(main, .7, sand_mat(), 0, .16)
    g1, g2 = clay('#8fe06a', .8, .2, .14, 40, .4, var='#7ad257', vs=5), clay('#7fd75f', .8, .2, .14, 40, .4, var='#6fca50', vs=5); soil = clay('#d39a62', .85, .05, .16, 12, var='#b97e49', vs=3)
    for c, r in sorted(LAND):
        x, y = P(c, r); box((x, y, GH*.36), (.94, .94, GH*.72+.1), soil, bev=.09); box((x, y, GH-.12), (.96, .96, .24), g1 if (c+r) % 2 else g2, bev=.09)
        if R.random() < .2: flower(x+R.uniform(-.3, .3), y+R.uniform(-.3, .3), .085, GH+.03, R.choice(['#ffffff', '#ffd35c', '#ff9fc0']), .5)
    # 가운데 웅덩이 (바다 칸 2×2)
    poly(ell(.98, .96, 72, .02, 2, -1, 1), .14, clay('#fff8ea', .6, .1, .05), .07, .05); poly(ell(.80, .78, 72, .02, 2, -1, 1), .12, clay('#62dfe2', .1, .1, .1, 4, 0, coat=1.), .085, .02)
    for x, y, q in ((-1.25, 1.2, .16), (-.72, .72, .12)): torus((x, y, .088), q, .010, clay('#e8fffb', .2, 0, 0)); torus((x, y, .088), q*1.6, .007, clay('#e8fffb', .2, 0, 0))
    # 모래톱 장식 (칸 밖)
    starfish(-3.9, 5.75, .2, .05, '#ff8c6b', .3); shell(4.75, 5.0, .22, .05); shell(-3.6, -5.35, .22, .05, '#cdbbff'); starfish(4.35, -5.75, .2, .05, '#ffb86b', 1.)
    # 옆 섬들
    for k, (cx, cy, rx, ry) in enumerate(isles):
        island(rx, ry, .6, -.16, cx, cy, .08, int(cx*3)); s = 1 if cx > 0 else -1
        palm(cx+.25*s, cy+.35, 2.3, -s, -.18); palm(cx+.75*s, cy-.1, 1.5, s, -.18) if k < 2 else None; bush(cx-.75*s, cy-.15, .7, -.18); rock(cx+.4*s, cy-.95, .6, -.18)
        if k < 2: starfish(cx-.5*s, cy-1.0, .17, -.13, '#ff8c6b', .5)
    cols = ('#ff9db3', '#c3a6ff', '#ffb86b')
    for i, (x, y) in enumerate(((-7.9, .8), (-7.3, 5.2), (7.6, -1.6), (7.9, 3.4), (-9.6, 7.9), (8.4, -8.2), (-7.0, -7.2), (13.4, 1.2), (-13.2, .9), (-12.6, -6.6), (13.6, -8.6), (6.2, 8.6), (-15.5, -3.2), (16, 4.6))):
        c = cols[i % 3]
        for k in range(7): a = R.uniform(0, tau); q = R.uniform(.05, .34); ball((x+cos(a)*q, y+sin(a)*q, -.46), (.14, .14, .26), clay(c, .6, .3, .1), (R.uniform(-.4, .4), R.uniform(-.4, .4), 0), 18)
    cam(BGW); os.makedirs(WORK+'/out', exist_ok=True); render(WORK+'/out/ld_bg.png', w, round(w*BGH/BGW), spp)
def castle(x, y, z, c, k=1.18):
    e = empty((x, y, z), s=k); s = sand_mat('#fbdc9c', '#eec27a', .5); cyl((0, 0, .28), .30, .56, s, .26, par=e); [box((cos(a)*.24, sin(a)*.24, .62), (.12, .12, .14), s, (0, 0, a), .02, par=e) for a in [q*tau/6 for q in range(6)]]
    for sx in (-1, 1): cyl((sx*.34, -.18, .18), .15, .36, s, .13, par=e); cyl((sx*.34, -.18, .47), .17, .24, clay(c, .5, .2, .05), .01, par=e); ball((sx*.34, -.18, .6), .035, clay('#fff6e6', .4, .1, 0), par=e, seg=16)
    box((0, -.27, .14), (.16, .06, .26), clay('#8a5c34', .7, 0, 0), bev=.03, par=e); cyl((0, 0, .86), .028, .62, clay('#fff6e6', .4, .1, 0, coat=.3), par=e); ball((0, 0, 1.19), .055, clay('#ffcf4a', .35, .1, 0, coat=.4), seg=20, par=e)
def cloth(x, y, z, c, w=.62):   # 깃발 천 (펄럭임은 화면에서 세로로 잘라 흔듦)
    me = bpy.data.meshes.new('fl'); N = 14; M = 6; vs = []; fs = []
    for i in range(N+1):
        for j in range(M+1): u = i/N; vs.append((w*u, .05*sin(u*6.5+.4)*u**.6, -(j/M)*w*.62))
    for i in range(N):
        for j in range(M): a = i*(M+1)+j; fs.append((a, a+1, a+M+2, a+M+1))
    me.from_pydata(vs, [], fs); smooth(me); o = add(bpy.data.objects.new('fl', me), clay(c, .7, .1, .03, sheen=.5), (x, y, z)); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .03
def boat(x, y, z, c, r):
    e = empty((x, y, z), (0, 0, r)); w = wood(); ball((0, 0, .12), (.85, .36, .3), w, par=e); ball((0, 0, .3), (.72, .27, .16), clay('#8a5a36', .8, 0, .1), par=e); cyl((0, 0, 1.0), .04, 1.7, w, par=e)
    for pts, cc in (([(.06, .2), (.95, .3), (.06, 1.65)], '#fffaf0'), ([(-.06, .2), (-.7, .3), (-.06, 1.35)], c)): o = poly(pts, .05, clay(cc, .8, .1, .1), 0, .02, par=e); o.rotation_euler = (pi/2, 0, 0); o.location = (0, 0, .15)
# 조각 그림 자리: 이름 → (가운데 x, 가운데 y) 세계 좌표. 한 그림에 띄엄띄엄 놓고 한 번에 굽는다 (ld_pack.py 가 같은 표를 읽어 자름)
AW, AH = 24., 13.
def slots():
    s = {}
    for t in range(4):
        for v in range(2): s['b%d%d' % (t, v)] = (-10.6+(t*2+v)*2.0, 5.6)
        s['h%d' % t] = (-10.2+t*2.9, .4); s['f%d' % t] = (1.9+t*1.5, .8)
    s['boat0'] = (-9.6, -6.2); s['boat1'] = (-5.6, -6.2); return s
def atlas(px, spp):
    lights(); S = slots()
    for t, (c1, c2, dk) in enumerate(TEAM):
        body = clay(dk, .55, .22, .05, coat=.12); caps = [clay(c1, .5, .25, .05, coat=.15), clay(c2, .5, .25, .05, coat=.15)]
        def block(x, y, h, v): box((x, y, h*.5-.1), (.985, .985, h-.16), body, bev=.09); box((x, y, h-.15), (.97, .97, .30), caps[v], bev=.1)
        for v in range(2): block(*S['b%d%d' % (t, v)], TALL, v)
        x, y = S['h%d' % t]; block(x, y, BASEH, 0); castle(x, y, BASEH-.01, c1); x, y = S['f%d' % t]; cloth(x, y, 0, c1)
    for i, c in enumerate(('#ff8f9f', '#8fc4ff')): x, y = S['boat%d' % i]; boat(x, y, 0, c, .3 if i == 0 else -.3)
    # 배가 물에 잠긴 부분은 안 보이게 (물 자리 = 구멍)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(-7.6, -6.2, .02)); o = bpy.context.object; o.scale = (7, 3, 1); o.is_holdout = True; o.visible_shadow = False
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; cam(AW); os.makedirs(WORK+'/out', exist_ok=True); render(WORK+'/out/ld_atlas.png', round(AW*px), round(AH*px), spp)
if __name__ == '__main__': {'bg': bg, 'atlas': atlas}[sys.argv[1]](int(sys.argv[2]), int(sys.argv[3])); os._exit(0)
