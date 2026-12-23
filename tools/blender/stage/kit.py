# SUMUS 고화질 무대 공용 부품 (블렌더 bpy). 쓰는 법은 README.md
import bpy, math, random, os, sys
from mathutils import Vector, Euler, Matrix
from math import sin, cos, pi, tau, radians
D = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('STAGE_WORK', os.path.join(D, '.work'))   # 풀어 둔 모델·글꼴·결과 (git 에 안 올림)
def _prep():
    if not os.path.isdir(WORK+'/glb'):
        import tarfile
        os.makedirs(WORK+'/glb', exist_ok=True)
        with tarfile.open(D+'/models.tar.xz') as t: t.extractall(WORK+'/glb', filter='data')
    if not os.path.exists(WORK+'/ss.ttf'):
        try:
            from fontTools.ttLib import TTFont
            f = TTFont(D+'/../../../public/clay/fonts/Cafe24Ssurround.woff2'); f.flavor = None; f.save(WORK+'/ss.ttf')
        except Exception as e: print('글꼴 없이 진행 (pip install fonttools brotli):', e)
_prep()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; COL = sc.collection
def hexc(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return (*[x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c], a)
_M = {}
def clay(color, rough=.58, sss=.16, bump=.06, bs=14., sheen=.25, coat=0., var=None, vs=3., emit=0., metal=0., alpha=1.):
    k = (color, rough, sss, bump, bs, sheen, coat, var, vs, emit, metal, alpha)
    if k in _M: return _M[k]
    m = bpy.data.materials.new('c'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; I = b.inputs
    I['Roughness'].default_value = rough; I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (1, .5, .35); I['Subsurface Scale'].default_value = .05
    I['Sheen Weight'].default_value = sheen; I['Sheen Roughness'].default_value = .6; I['Coat Weight'].default_value = coat; I['Metallic'].default_value = metal
    if alpha < 1: I['Alpha'].default_value = alpha
    tc = nt.nodes.new('ShaderNodeTexCoord')
    if var:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = vs; n.inputs['Detail'].default_value = 4; nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc(color); e[1].color = hexc(var); e[0].position = .38; e[1].position = .66
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], I['Base Color'])
    else: I['Base Color'].default_value = hexc(color)
    if emit: I['Emission Color'].default_value = hexc(color); I['Emission Strength'].default_value = emit
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bs; n.inputs['Detail'].default_value = 6; nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, bump*5); bp.inputs['Distance'].default_value = .02
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], I['Normal'])
    _M[k] = m; return m
def wood(c1='#e2a86c', c2='#b9773f', scale=1.6):
    k = ('wood', c1, c2, scale)
    if k in _M: return _M[k]
    m = bpy.data.materials.new('w'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .6; b.inputs['Sheen Weight'].default_value = .15; b.inputs['Coat Weight'].default_value = .08
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale*7, scale*7); nt.links.new(tc.outputs['Object'], mp.inputs[0])
    oi = nt.nodes.new('ShaderNodeObjectInfo'); va = nt.nodes.new('ShaderNodeVectorMath'); va.operation = 'ADD'; cb = nt.nodes.new('ShaderNodeCombineXYZ'); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 40
    nt.links.new(oi.outputs['Random'], mu.inputs[0]); nt.links.new(mu.outputs[0], cb.inputs[0]); nt.links.new(mu.outputs[0], cb.inputs[1]); nt.links.new(mp.outputs[0], va.inputs[0]); nt.links.new(cb.outputs[0], va.inputs[1])
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.5; n.inputs['Detail'].default_value = 6; n.inputs['Distortion'].default_value = 1.2; nt.links.new(va.outputs[0], n.inputs['Vector'])
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc(c2); e[1].color = hexc(c1); e[0].position = .33; e[1].position = .58; nt.links.new(n.outputs['Fac'], r.inputs[0])
    hs = nt.nodes.new('ShaderNodeHueSaturation'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .86; mr.inputs['To Max'].default_value = 1.12; nt.links.new(oi.outputs['Random'], mr.inputs[0]); nt.links.new(mr.outputs[0], hs.inputs['Value']); nt.links.new(r.outputs[0], hs.inputs['Color']); nt.links.new(hs.outputs[0], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .015; nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    _M[k] = m; return m
def add(o, m=None, loc=None, rot=None, scl=None, par=None):
    if o.name not in COL.objects: COL.objects.link(o)
    if m is not None:
        if o.type in ('MESH', 'CURVE', 'FONT') and not o.data.materials: o.data.materials.append(None)
        if o.type in ('MESH', 'CURVE', 'FONT'): o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = m
    if loc is not None: o.location = loc
    if rot is not None: o.rotation_euler = rot
    if scl is not None: o.scale = (scl,)*3 if isinstance(scl, (int, float)) else scl
    if par: o.parent = par
    return o
_G = {}
def _mesh(key, fn):
    if key not in _G:
        fn(); o = bpy.context.object; me = o.data; bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(None); _G[key] = me
    return bpy.data.objects.new(key, _G[key])
def smooth(me):
    for p in me.polygons: p.use_smooth = True
def ball(loc, s, m, rot=(0, 0, 0), seg=40, par=None):
    def f(): bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg//2); smooth(bpy.context.object.data)
    return add(_mesh('b%d' % seg, f), m, loc, rot, s, par)
def cyl(loc, r, h, m, r2=None, rot=(0, 0, 0), v=64, bev=0., par=None):     # 바닥 중심이 아니라 가운데 기준
    r2 = r if r2 is None else r2; k = 'y%.4f_%.4f_%.4f_%d_%.3f' % (r, r2, h, v, bev)
    def f():
        bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h); o = bpy.context.object
        if bev:
            md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = 4; md.limit_method = 'ANGLE'; md.angle_limit = radians(50); bpy.ops.object.modifier_apply(modifier='b')
        smooth(o.data); o.data.set_sharp_from_angle(angle=radians(45)) if hasattr(o.data, 'set_sharp_from_angle') else None
    return add(_mesh(k, f), m, loc, rot, None, par)
def box(loc, s, m, rot=(0, 0, 0), bev=.03, par=None):
    k = 'x%.3f_%.3f_%.3f_%.3f' % (*s, bev)
    def f():
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(scale=True, location=False, rotation=False)
        if bev: md = o.modifiers.new('b', 'BEVEL'); md.width = min(bev, min(s)*.49); md.segments = 4; bpy.ops.object.modifier_apply(modifier='b')
        smooth(o.data); o.data.set_sharp_from_angle(angle=radians(60)) if hasattr(o.data, 'set_sharp_from_angle') else None
    return add(_mesh(k, f), m, loc, rot, None, par)
def torus(loc, R, r, m, rot=(0, 0, 0), scl=None, par=None):
    def f(): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, minor_segments=20); smooth(bpy.context.object.data)
    return add(_mesh('t%.4f_%.4f' % (R, r), f), m, loc, rot, scl, par)
def tube(pts, r0, m, r1=None, par=None, res=16):
    r1 = r0 if r1 is None else r1
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 5; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for i, p in enumerate(pts):
        b = sp.bezier_points[i]; b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'; b.radius = r0+(r1-r0)*i/(len(pts)-1)
    return add(bpy.data.objects.new('t', cu), m, par=par)
def poly(pts, h, m, z=0., bev=.02, smooth_=False, par=None, res=12):       # 평면 도형을 h 만큼 도톰하게 (윗면 = z)
    cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; b = min(bev, h*.49); cu.extrude = max(.0001, h/2-b); cu.bevel_depth = b; cu.bevel_resolution = 4; cu.offset = -b
    if smooth_:
        sp = cu.splines.new('NURBS'); sp.points.add(len(pts)-1)
        for i, p in enumerate(pts): sp.points[i].co = (p[0], p[1], 0, 1)
        sp.use_cyclic_u = True; sp.order_u = 4; sp.resolution_u = res
    else:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts)-1)
        for i, p in enumerate(pts): sp.points[i].co = (p[0], p[1], 0, 1)
        sp.use_cyclic_u = True
    return add(bpy.data.objects.new('p', cu), m, (0, 0, z-h/2), par=par)
def ell(rx, ry, n=96, wob=0., seed=0, cx=0, cy=0):
    R = random.Random(seed); ph = [R.random()*tau for _ in range(4)]
    f = lambda a: 1+wob*(.5*sin(2*a+ph[0])+.35*sin(3*a+ph[1])+.3*sin(5*a+ph[2])+.15*sin(8*a+ph[3]))
    return [(cx+rx*cos(i/n*tau)*f(i/n*tau), cy+ry*sin(i/n*tau)*f(i/n*tau)) for i in range(n)]
def star_pts(R, r, n=5, rot=pi/2): return [((R if i % 2 == 0 else r)*cos(rot+i*pi/n), (R if i % 2 == 0 else r)*sin(rot+i*pi/n)) for i in range(2*n)]
def empty(loc=(0, 0, 0), rot=(0, 0, 0), s=1., par=None): return add(bpy.data.objects.new('e', None), None, loc, rot, s, par)
FONT = None
def text(s, loc, size, m, rot=(pi/2, 0, 0), depth=.02, par=None):
    global FONT
    f = WORK+'/ss.ttf'
    if FONT is None and os.path.exists(f): FONT = bpy.data.fonts.load(f)
    cu = bpy.data.curves.new('f', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = size*.012; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    if FONT: cu.font = FONT
    return add(bpy.data.objects.new('f', cu), m, loc, rot, par=par)
# ── 자연물 ──
R_ = random.Random(5)
def palm(x, y, h=2.2, lean=1., z=0., face=0.):
    e = empty((x, y, z), (0, 0, face)); bark = clay('#c58f57', .75, .08, .1, 20, var='#a87343', vs=5); ring = clay('#a5703f', .75, .05)
    P = lambda u: Vector((lean*.26*h*u**1.8, 0, h*u))
    tube([P(i/5) for i in range(6)], .062*h, bark, .036*h, par=e)
    for i in range(1, 12):
        u = i/12.; torus(P(u), (.066-.028*u)*h, .0085*h, ring, (0, lean*.42*u, 0), par=e)
    t = P(1); L1 = clay('#63cf72', .5, .3, .03, var='#46b560', vs=2); L2 = clay('#3fae5c', .5, .3, .03)
    for i in range(11):
        a = i/11*tau+.25; ln = (.50+.07*(i % 3))*h; dr = .30+.12*(i % 2); prev = None
        le = empty(t, (0, 0, a), par=e); n = 6
        for j in range(n):
            u = (j+.6)/n; px = ln*u; pz = h*(.10*sin(u*pi*.9)-dr*u*u*.9); w = .085*h*(1-.75*abs(u-.42)**1.2*1.6); tl = math.atan2(h*(.10*pi*.9*cos(u*pi*.9)-2*dr*.9*u), ln)
            ball((px, 0, pz), (ln/n*.86, max(.02*h, w), .017*h), L1 if (i+j) % 2 else L2, (0, -tl, 0), 24, le)
    for i in range(3): a = i*2.1; ball(t+Vector((cos(a)*.06*h, sin(a)*.06*h, -.05*h)), .046*h, clay('#8a5c34', .6, .05), par=e, seg=24)
    return e
def bush(x, y, s=1., z=0., flowers=True, c=('#7fd873', '#5fc163')):
    R = random.Random(int(x*91+y*37)); A = clay(c[0], .6, .25, .12, 9, var=c[1], vs=3)
    for i in range(7):
        a = i/7*tau; r = .26*s if i else 0; k = R.uniform(.2, .3)*s*(1.25 if i == 0 else 1)
        ball((x+cos(a)*r, y+sin(a)*r*.8, z+k*.55), (k, k*.92, k*.85), A, seg=28)
    if flowers:
        for i in range(5):
            a = R.uniform(pi*1.05, pi*1.95); rr = R.uniform(.1, .32)*s; flower(x+cos(a)*rr, y+sin(a)*rr*.9-.05*s, .075*s, z+R.uniform(.22, .4)*s, R.choice(['#ff8fb3', '#ffd35c', '#ffffff', '#b99bff']), tilt=.9)
def flower(x, y, r, z, c, tilt=.5):
    e = empty((x, y, z), (tilt, 0, 0)); m = clay(c, .5, .3, 0)
    for i in range(5): a = i/5*tau; ball((cos(a)*r*.62, sin(a)*r*.62, 0), (r*.5, r*.5, r*.2), m, par=e, seg=16)
    ball((0, 0, r*.12), (r*.34, r*.34, r*.22), clay('#ffcf4a' if c != '#ffd35c' else '#ff9d4a', .5, .2, 0), par=e, seg=16)
def rock(x, y, s=1., z=0., c='#b9bfcb'):
    R = random.Random(int(x*13+y*71)); m = clay(c, .75, .05, .14, 6, var='#d6dae2', vs=2)
    for i in range(3): ball((x+R.uniform(-.2, .2)*s, y+R.uniform(-.12, .12)*s, z+.1*s*(1-i*.2)), (R.uniform(.22, .34)*s*(1-i*.2), R.uniform(.2, .28)*s*(1-i*.2), R.uniform(.17, .26)*s), m, (R.uniform(-.2, .2), 0, R.uniform(0, 3)), 24)
def cloud(x, y, z, s=1., c='#ffffff', e=0.):
    R = random.Random(int(x*7+z*13)); m = clay(c, .9, .3, .05, 5, .5, emit=e)
    for dx, r, dz in ((-1.05, .42, -.05), (-.5, .62, .12), (.12, .78, .26), (.75, .56, .08), (1.2, .36, -.08), (.3, .5, -.12), (-.3, .5, -.12)):
        ball((x+dx*s, y+R.uniform(-.15, .15)*s, z+dz*s), (r*s, r*s*.7, r*s*.82), m, seg=36)
def starfish(x, y, s, z, c='#ff8c6b', rot=0.):
    e = empty((x, y, z), (0, 0, rot)); m = clay(c, .6, .2, .2, 30)
    for i in range(5): a = i/5*tau; ball((cos(a)*s*.5, sin(a)*s*.5, 0), (s*.55, s*.2, s*.16), m, (0, 0, a), par=e, seg=20)
    ball((0, 0, .02*s), (s*.34, s*.34, s*.2), m, par=e, seg=20)
def shell(x, y, s, z, c='#ffc2d1', rot=(0.5, 0, 0), par=None, coat=.5):       # 부채 조개 (부챗살)
    e = empty((x, y, z), rot, par=par); m = clay(c, .35, .35, .02, coat=coat); m2 = clay('#fff3ee', .35, .35, .02, coat=coat)
    n = 9
    for i in range(n):
        a = pi/2+(i-(n-1)/2)*.27; L = s*(1-.12*abs(i-(n-1)/2)/4)
        ball((cos(a)*L*.52, sin(a)*L*.52, 0), (L*.52, s*.13, s*.12), m if i % 2 else m2, (0, 0, a), par=e, seg=24)
    ball((0, .02*s, 0), (s*.2, s*.12, s*.13), m, par=e, seg=20); return e
def flag(x, y, h, c, z=0., side=1, w=.7, pole='#fff6e6'):
    cyl((x, y, z+h/2), .035, h, clay(pole, .4, .1, 0, coat=.3)); ball((x, y, z+h+.03), .07, clay('#ffcf4a', .35, .1, 0, coat=.4), seg=20)
    me = bpy.data.meshes.new('fl'); N = 14; M = 6; vs = []; fs = []
    for i in range(N+1):
        for j in range(M+1): u = i/N; vs.append((side*w*u, .10*sin(u*6.5+.4)*u**.6, -(j/M)*w*.62+.05*sin(u*5)*u))
    for i in range(N):
        for j in range(M): a = i*(M+1)+j; fs.append((a, a+1, a+M+2, a+M+1))
    me.from_pydata(vs, [], fs); smooth(me); o = add(bpy.data.objects.new('fl', me), clay(c, .7, .1, .03, sheen=.5), (x, y, z+h-.06)); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .03
    return o
def bunting(p0, p1, sag=.35, n=12, cols=('#ff6f91', '#ffd35c', '#5cc8ff', '#7fe0a8', '#b99bff'), s=.17):
    p0, p1 = Vector(p0), Vector(p1); P = lambda u: p0.lerp(p1, u)-Vector((0, 0, sag*4*u*(1-u)))
    tube([P(i/8) for i in range(9)], .012, clay('#fff6e6', .6, 0, 0))
    ax = math.atan2((p1-p0).y, (p1-p0).x)
    for i in range(n):
        o = poly([(-s*.62, 0), (s*.62, 0), (0, -s*1.35)], .03, clay(cols[i % len(cols)], .65, .15, .02), 0, .012); o.location = P((i+.5)/n)+Vector((0, 0, .01)); o.rotation_euler = (pi/2, 0, ax)
def bulbs(pts, r=.05, cols=('#ffe08a', '#ff9db8', '#8fd8ff', '#a6f0c0'), e=2.5, wire=True):
    if wire: tube(pts, .010, clay('#6b5346', .7, 0, 0), res=2)
    for i, p in enumerate(pts): ball(Vector(p)-Vector((0, 0, r*.9 if wire else 0)), (r, r, r*1.15), clay(cols[i % len(cols)], .3, .2, 0, emit=e), seg=16)
def balloon(x, y, z, c, s=.3): ball((x, y, z), (s, s, s*1.18), clay(c, .22, .25, 0, coat=.6)); cyl((x, y, z-s*1.2), .05*s*3, .08, clay(c, .3, .2, 0), .02)
# ── 모래·바다 ──
def sand_mat(c1='#fdebc2', c2='#f1d193', rip=1.):
    k = ('sand', c1, c2, rip)
    if k in _M: return _M[k]
    m = bpy.data.materials.new('sand'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .9; b.inputs['Sheen Weight'].default_value = .4
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .9; n.inputs['Detail'].default_value = 5; nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc(c1); e[1].color = hexc(c2); e[0].position = .35; e[1].position = .72; nt.links.new(n.outputs['Fac'], r.inputs[0])
    sp = nt.nodes.new('ShaderNodeTexNoise'); sp.inputs['Scale'].default_value = 60; sp.inputs['Detail'].default_value = 2; nt.links.new(tc.outputs['Object'], sp.inputs['Vector'])
    r2 = nt.nodes.new('ShaderNodeValToRGB'); e = r2.color_ramp.elements; e[0].color = (1, 1, 1, 1); e[1].color = hexc('#e2b97a'); e[0].position = .66; e[1].position = .74; nt.links.new(sp.outputs['Fac'], r2.inputs[0])
    mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .5; nt.links.new(r.outputs[0], mx.inputs[1]); nt.links.new(r2.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
    w = nt.nodes.new('ShaderNodeTexWave'); w.bands_direction = 'Y'; w.inputs['Scale'].default_value = 1.7; w.inputs['Distortion'].default_value = 5; w.inputs['Detail'].default_value = 2; w.inputs['Detail Scale'].default_value = .8; nt.links.new(tc.outputs['Object'], w.inputs['Vector'])
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .15; nt.links.new(sp.outputs['Fac'], ad.inputs[0]); nt.links.new(w.outputs['Fac'], ad.inputs[2])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35*rip; bp.inputs['Distance'].default_value = .05; nt.links.new(ad.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    _M[k] = m; return m
def sea(z=-.42, shores=(), near='#8ff0e0', mid='#3cc9d6', far='#2aa3d8', size=160, foam=True, far_d=26., y0=-6.):
    """얕은 물 = 섬(타원들) 가까이 옥빛, 멀수록 파랑. shores = [(cx, cy, rx, ry)]"""
    m = bpy.data.materials.new('sea'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new; N = nt.nodes.new
    b.inputs['Roughness'].default_value = .16; b.inputs['IOR'].default_value = 1.33; b.inputs['Specular IOR Level'].default_value = .45
    tc = N('ShaderNodeTexCoord'); sx = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sx.inputs[0])
    mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = y0; mr.inputs['From Max'].default_value = y0+far_d; L(sx.outputs['Y'], mr.inputs[0])
    r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc(mid); e[1].color = hexc(far); L(mr.outputs[0], r.inputs[0]); col = r.outputs[0]
    dmin = None
    for cx, cy, rx, ry in shores:
        su = N('ShaderNodeVectorMath'); su.operation = 'SUBTRACT'; su.inputs[1].default_value = (cx, cy, 0); L(tc.outputs['Object'], su.inputs[0])
        sc_ = N('ShaderNodeVectorMath'); sc_.operation = 'MULTIPLY'; sc_.inputs[1].default_value = (1/rx, 1/ry, 0); L(su.outputs[0], sc_.inputs[0])
        ln = N('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L(sc_.outputs[0], ln.inputs[0])
        o = N('ShaderNodeMath'); o.operation = 'MULTIPLY_ADD'; o.inputs[1].default_value = min(rx, ry); o.inputs[2].default_value = -min(rx, ry); L(ln.outputs['Value'], o.inputs[0]); d = o.outputs[0]
        if dmin is None: dmin = d
        else: mi = N('ShaderNodeMath'); mi.operation = 'SMOOTH_MIN'; mi.inputs[2].default_value = .3; L(dmin, mi.inputs[0]); L(d, mi.inputs[1]); dmin = mi.outputs[0]
    if dmin is not None:
        wn = N('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = .8; wn.inputs['Detail'].default_value = 3; L(tc.outputs['Object'], wn.inputs['Vector'])
        a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .5; L(wn.outputs['Fac'], a.inputs[0]); L(dmin, a.inputs[2]); d2 = a.outputs[0]
        rs = N('ShaderNodeValToRGB'); e = rs.color_ramp.elements; e[0].color = (1, 1, 1, 1); e[0].position = .08; e[1].color = (0, 0, 0, 1); e[1].position = .9; rs.color_ramp.interpolation = 'EASE'
        mm = N('ShaderNodeMapRange'); mm.inputs['From Max'].default_value = 3.2; L(d2, mm.inputs[0]); L(mm.outputs[0], rs.inputs[0])
        mx = N('ShaderNodeMixRGB'); L(rs.outputs[0], mx.inputs[0]); L(col, mx.inputs[1]); mx.inputs[2].default_value = hexc(near); col = mx.outputs[0]
        if foam:
            fr = N('ShaderNodeValToRGB'); cr = fr.color_ramp; cr.elements[0].position = 0; cr.elements[0].color = (1, 1, 1, 1); cr.elements[1].position = 1; cr.elements[1].color = (0, 0, 0, 1)
            for p, v in ((.115, 1), (.13, 0), (.215, 0), (.225, .75), (.245, .75), (.26, 0), (.40, 0), (.41, .4), (.425, .4), (.44, 0)): q = cr.elements.new(p); q.color = (v, v, v, 1)
            mm2 = N('ShaderNodeMapRange'); mm2.inputs['From Max'].default_value = 2.6; L(d2, mm2.inputs[0]); L(mm2.outputs[0], fr.inputs[0])
            mf = N('ShaderNodeMixRGB'); L(fr.outputs[0], mf.inputs[0]); L(col, mf.inputs[1]); mf.inputs[2].default_value = (1, 1, 1, 1); col = mf.outputs[0]
    # 빛 그물
    vo = N('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = .85; nd = N('ShaderNodeTexNoise'); nd.inputs['Scale'].default_value = 1.2
    av = N('ShaderNodeVectorMath'); av.operation = 'MULTIPLY_ADD'; av.inputs[1].default_value = (.7,)*3; L(tc.outputs['Object'], nd.inputs['Vector']); L(nd.outputs['Color'], av.inputs[0]); L(tc.outputs['Object'], av.inputs[2]); L(av.outputs[0], vo.inputs['Vector'])
    cr = N('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].color = (.32, .32, .32, 1); e[1].color = (0, 0, 0, 1); e[1].position = .10; cr.color_ramp.interpolation = 'EASE'; L(vo.outputs['Distance'], cr.inputs[0])
    mc = N('ShaderNodeMixRGB'); L(cr.outputs[0], mc.inputs[0]); L(col, mc.inputs[1]); mc.inputs[2].default_value = hexc('#e8fffb'); L(mc.outputs[0], b.inputs['Base Color'])
    bn = N('ShaderNodeTexNoise'); bn.inputs['Scale'].default_value = 1.6; bn.inputs['Detail'].default_value = 4; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 1.5, 1); L(tc.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], bn.inputs['Vector'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .12; L(bn.outputs['Fac'], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, size*.3, z)); o = bpy.context.object; o.data.materials.append(m); me = o.data
    o.location = (0, 0, z); return o
def island(rx, ry, h=.5, z=0., cx=0, cy=0, wob=.03, seed=1, m=None, edge=.16):
    return poly(ell(rx, ry, 120, wob, seed, cx, cy), h, m or sand_mat(), z, edge)
def far_isle(x, y, s=1., z=-.42, c='#8fdc8a', palms=1):
    ball((x, y, z), (2.6*s, 1.2*s, .28*s), sand_mat()); ball((x, y+.2, z+.1*s), (1.9*s, .9*s, .75*s), clay(c, .8, .2, .1, 4, var='#76cc86', vs=.8))
    for i in range(palms): palm(x+(i-.5)*1.1*s, y-.3, 1.5*s, 1 if i % 2 else -1, z+.45*s)
# ── 캐릭터 ──
_A = {}
def animal(name, x, y, s=.62, rot=0., z=0., mood='idle', tilt=0., roll=0.):
    k = name if name in ('octo', 'octo_hat', 'octo_happy', 'crab', 'crab_happy', 'turtle', 'puffer') or name.startswith('fan') else name+'_'+mood
    if k not in _A:
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=WORK+'/glb/'+k+'.glb'); new = [o for o in bpy.data.objects if o not in old]
        bpy.context.view_layer.update(); parts = []
        for o in new:
            if o.type == 'MESH':
                if k[:4] in ('octo', 'crab', 'turt'): fixn(o.data)
                for p in o.data.polygons: p.use_smooth = True
                for sl in o.material_slots: fixm(sl.material)
                parts.append((o.data, o.matrix_world.copy()))
        for o in new: bpy.data.objects.remove(o)
        lo = min((mw @ v.co).z for me, mw in parts for v in me.vertices); _A[k] = (parts, lo)
    parts, lo = _A[k]; e = empty((x, y, z), (tilt, roll, rot), s)
    for me, mw in parts:
        o = bpy.data.objects.new('a', me); COL.objects.link(o); o.parent = e; o.matrix_local = Matrix.Translation((0, 0, -lo)) @ mw
    return e
def fixn(me):      # 뒤집힌 면 바로잡기 (다리가 검게 나오는 것 방지)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if me.has_custom_normals:
        a = me.attributes.get('custom_normal'); 
        bpy.context.view_layer.objects.active = None
        me.free_normals_split() if hasattr(me, 'free_normals_split') else None
        o = bpy.data.objects.new('tmp', me); COL.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.mesh.customdata_custom_splitnormals_clear(); bpy.data.objects.remove(o)
_F = set()
def fixm(m):
    if not m or m.name in _F or not m.use_nodes: return
    _F.add(m.name); nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: return
    c = b.inputs['Base Color'].default_value; tex = b.inputs['Base Color'].is_linked
    if sum(c[:3]) < .12 and not tex: b.inputs['Roughness'].default_value = .28; b.inputs['Coat Weight'].default_value = .5; return
    if b.inputs['Roughness'].default_value < .3: return
    b.inputs['Roughness'].default_value = .58; b.inputs['Subsurface Weight'].default_value = .2; b.inputs['Subsurface Radius'].default_value = (1, .5, .4); b.inputs['Subsurface Scale'].default_value = .04; b.inputs['Sheen Weight'].default_value = .3
ANI = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger']
# ── 카메라·빛·굽기 ──
def look(pos, at, fov=30., ortho=None, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; o.location = pos; o.rotation_euler = (Vector(at)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.angle = radians(fov)
    c.shift_x, c.shift_y = shift; c.clip_end = 500; return o
def sky(top='#58b9f2', hor='#d8f5ff', strength=1., amb='#cfeaff', amb_s=.72):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; L = nt.links.new; N = nt.nodes.new
    out = nt.nodes['World Output']; bg = nt.nodes['Background']; tc = N('ShaderNodeTexCoord'); sx = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Window'], sx.inputs[0])
    r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc(hor); e[1].color = hexc(top); e[0].position = sky.h; e[1].position = 1.; L(sx.outputs['Y'], r.inputs[0]); L(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    b2 = N('ShaderNodeBackground'); b2.inputs[0].default_value = hexc(amb); b2.inputs[1].default_value = amb_s; lp = N('ShaderNodeLightPath'); mx = N('ShaderNodeMixShader'); L(lp.outputs['Is Camera Ray'], mx.inputs[0]); L(b2.outputs[0], mx.inputs[1]); L(bg.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
sky.h = .55
def sun(d=(-4, -5, 8), e=3.9, c='#ffeecb', ang=7.):
    s = bpy.data.lights.new('s', 'SUN'); s.energy = e; s.angle = radians(ang); s.color = hexc(c)[:3]; o = bpy.data.objects.new('s', s); COL.objects.link(o); o.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler()
def area(loc, at, e, size, c='#ffffff', spot=None):
    l = bpy.data.lights.new('a', 'SPOT' if spot else 'AREA'); l.energy = e; l.color = hexc(c)[:3]
    if spot: l.spot_size = radians(spot); l.spot_blend = .5; l.shadow_soft_size = size
    else: l.size = size
    o = bpy.data.objects.new('a', l); COL.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def render(out, w=1280, h=720, spp=48, exp=-.15):
    r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transmission_bounces = 2; c.sample_clamp_indirect = 4
    r.resolution_x = w; r.resolution_y = h; r.resolution_percentage = 100; r.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = exp
    r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('TH', '4')); r.filepath = out; bpy.ops.render.render(write_still=True); print('WROTE', out)
