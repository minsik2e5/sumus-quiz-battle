# 좀비 섬 시안 배경·캐릭터 굽기. STAGE_WORK=<작업 폴더> python scene.py <chase|turn|last|pa|pb|map> <가로px> <샘플>  (자세한 순서는 README.md)
import sys, os, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../blender/stage'))
from kit import *; import kit
from bpy_extras.object_utils import world_to_camera_view as w2c
class _Later:                                                    # 물건은 다 만든 뒤 한꺼번에 장면에 넣음 (하나씩 넣으면 부품을 만들 때마다 장면 전체를 다시 계산해 아주 느림)
    def __init__(s): s.q = []; s.objects = s
    def __contains__(s, n): return False
    def link(s, o): s.q.append(o)
    def flush(s):
        seen = set()
        for o in s.q:
            try: k = o.as_pointer()
            except ReferenceError: continue
            if k not in seen: seen.add(k); REAL.objects.link(o)
        s.q = []
REAL = kit.COL; COL = kit.COL = _Later()
R = random.Random(11); TAGS = []
LIME = '#8be82f'
def jelly():                                                     # 연두 젤리: 매끈하고 속이 비치는 느낌
    if 'jelly' in kit._M: return kit._M['jelly']
    m = clay('#93e838', .16, .55, 0, coat=1., sheen=0, emit=.10).copy(); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Radius'].default_value = (.6, 1., .25); b.inputs['Subsurface Scale'].default_value = .22
    nt = m.node_tree; lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = hexc('#7fdc2a'); e[1].color = hexc('#d8ff86'); nt.links.new(lw.outputs['Facing'], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    kit._M['jelly'] = m; return m
def is_lime(m):
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
    if not b or b.inputs['Base Color'].is_linked: return False
    r, g, bl = b.inputs['Base Color'].default_value[:3]; return g > r*1.25 and g > bl*1.6 and g > .25
def who(key, x, y, s=.95, rot=0., z=0.02, tag=None, kind=None, roll=0.):
    e = animal(key, x, y, s, rot, z, 'idle', 0, roll)
    if key.startswith(('z_', 'w_catz')):
        for me, _ in kit._A[key+'_idle'][0]:
            for i, m in enumerate(me.materials):
                if is_lime(m): me.materials[i] = jelly()
    if tag: TAGS.append((tag, kind or ('z' if key[0] == 'z' else 'h'), (x, y, z+2.05*s), (x, y, z)))
    return e
def point(loc, e, c='#ffb45a', r=.12): l = bpy.data.lights.new('p', 'POINT'); l.energy = e; l.color = hexc(c)[:3]; l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); COL.objects.link(o); o.location = loc
def glass(c='#bfe9ff', rim='#ffffff', k=1.):                      # 방울 방패
    m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes.new; L = nt.links.new; out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
    lw = N('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .28; tr = N('ShaderNodeBsdfTransparent'); em = N('ShaderNodeEmission'); gl = N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .04
    rp = N('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].color = hexc(c); e[1].color = hexc(rim); q = e.new(.72); q.color = hexc('#ffb8ec'); q = e.new(.5); q.color = hexc('#9fe3ff'); L(lw.outputs['Facing'], rp.inputs[0]); L(rp.outputs[0], em.inputs[0]); em.inputs[1].default_value = 1.1*k
    ad = N('ShaderNodeMixShader'); ad.inputs[0].default_value = .25; L(em.outputs[0], ad.inputs[1]); L(gl.outputs[0], ad.inputs[2]); pw = N('ShaderNodeMath'); pw.operation = 'MULTIPLY_ADD'; pw.inputs[1].default_value = .75; pw.inputs[2].default_value = .06; L(lw.outputs['Facing'], pw.inputs[0]); mx = N('ShaderNodeMixShader'); L(pw.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(ad.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0]); return m
def bubble(x, y, z, r): o = ball((x, y, z), (r,)*3, glass(), seg=64); o.visible_shadow = False
W2 = None
def lantern(x, y, h=2.0, e=120, side=1):
    w = wood('#9a6b48', '#6d4730'); cyl((x, y, h/2), .075, h, w, bev=.02); tube([(x, y, h-.12), (x+side*.28, y, h+.06), (x+side*.52, y, h-.02)], .045, w); lx, lz = x+side*.52, h-.42
    ball((lx, y, lz), (.2, .2, .24), clay('#ffd27a', .4, .3, 0, emit=3.2)); cyl((lx, y, lz+.24), .13, .07, w, bev=.02); cyl((lx, y, lz-.23), .11, .06, w, bev=.02); [ball((x+a, y+b, .05), (.13, .11, .09), clay('#a9a3c4', .8, .05), seg=16) for a, b in ((.13, 0), (-.1, .1), (-.06, -.13))]
    point((lx, y-.32, lz-.1), e, '#ffae58', .22)
def shroom(x, y, s=1., c='#7ff0d8', z=0.):
    cyl((x, y, z+.17*s), .06*s, .34*s, clay('#fff3e2', .6, .3), .045*s); ball((x, y, z+.36*s), (.2*s, .2*s, .13*s), clay(c, .4, .4, 0, coat=.5, emit=.9), seg=28); [ball((x+cos(a)*.11*s, y+sin(a)*.11*s, z+.45*s), (.028*s,)*3, clay('#ffffff', .5, .2, 0, emit=.6), seg=10) for a in (4.2, 5.4, 2.)]
def grass(cx, cy, rx, ry, seed=1, n=130):
    q = random.Random(seed); poly(ell(rx, ry, 90, .07, seed, cx, cy), .16, clay('#62bd93', .85, .2, .16, 40, .4, var='#4ea583', vs=1.6), .07, .05); B = [clay('#74cfa0', .8, .25, 0), clay('#4ea583', .8, .25, 0)]
    for i in range(n):
        a = q.uniform(0, tau); r = q.random()**.5*.95; x, y = cx+cos(a)*rx*r, cy+sin(a)*ry*r; h = q.uniform(.08, .17); [ball((x+d, y, .08+h*.7), (.022, .022, h), B[i % 2], (0, d*9, 0), 8) for d in (-.04, 0, .04)]
def boulder(x, y, s=1.):
    q = random.Random(int(x*13+y*7)); m = clay('#a6a0c8', .8, .06, .2, 5, var='#8d87b4', vs=1.6)
    for dx, dy, k in ((0, 0, 1.), (.62, -.1, .62), (-.55, .1, .7), (.15, -.42, .45)): ball((x+dx*s, y+dy*s, .3*k*s), (.62*k*s, .52*k*s, .58*k*s), m, (q.uniform(-.2, .2), q.uniform(-.2, .2), q.uniform(0, 3)), 36)
    ball((x-.1*s, y-.02, .74*s), (.36*s, .3*s, .12*s), clay('#62bd93', .85, .2, .2, 30), seg=28)
def puff(x, y, s=1.):
    for i in range(5): ball((x+R.uniform(-.28, .28)*s, y+R.uniform(-.1, .1), .1+R.uniform(0, .16)*s), (R.uniform(.09, .17)*s,)*3, clay('#f6dfe0', .95, .3, .05, 8, alpha=.8), seg=20)
def puddle(x, y, s=1., sd=1): poly(ell(.5*s, .32*s, 48, .16, sd, x, y), .05, jelly(), .045, .02)
def trail(x, y, rot, n=4, s=1.):                                  # 젤리 발자국
    d = Vector((sin(rot), -cos(rot))); p = Vector((-d.y, d.x))
    for i in range(1, n+1): q = Vector((x, y))-d*(.62*i*s)+p*(.2*s*(1 if i % 2 else -1)); puddle(q.x, q.y, .42*s*(1-.1*i), i)
def hut(x, y, s=1., rot=0.):
    e = empty((x, y, 0), (0, 0, rot), s); w = wood('#b98a62', '#86593c'); cyl((0, 0, .75), 1.15, 1.5, w, bev=.05, par=e); th = clay('#c9a06a', .9, .1, .4, 18, var='#a87d4e', vs=6)
    for k in range(4): cyl((0, 0, 1.6+k*.42), 1.62-k*.4, .5, th, 1.3-k*.4, bev=.06, par=e)
    box((0, -1.1, .5), (.55, .16, 1.), clay('#6d4730', .7), bev=.05, par=e); [ball((k*.66, -.93, .92), (.2, .1, .2), clay('#ffd27a', .4, .2, 0, emit=3.), par=e, seg=24) for k in (-1, 1)]
def isle(red=False, front=True, amb=None):
    if red: sky.h = .50; sky('#2a1140', '#d9586a', 1., amb or '#c79adf', .62); sun((3, 7, 6), 2.0, '#ff9a8a', 5)
    else: sky.h = .50; sky('#1c1c56', '#8a6fd6', 1., amb or '#a9a4f4', .66); sun((-5, 7, 7), 1.9, '#b9c4ff', 5)
    X, Y = 17., 12.; sea(-.62, [(0, 0, X, Y)], *(('#c77aa6', '#7a4a90', '#4a2c6c') if red else ('#8f8cf0', '#5553c0', '#33318c')), y0=8, far_d=40)
    island(X, Y, .7, 0, 0, 0, .035, 9, sand_mat('#f0cdbd', '#cf9fa3'), .22)
    # 가운데 돌 광장 (좀비가 나오는 곳)
    poly(ell(2.7, 2.35, 90, .02, 3), .12, clay('#c3b6de', .8, .1, .16, 12, var='#ab9ccf', vs=1.4), .06, .04)
    for i in range(22): a = i/22*tau; box((cos(a)*2.72, sin(a)*2.36, .09), (.66, .4, .16), clay('#e0d5f2' if i % 2 else '#b4a6d8', .75, .1, .14, 9), (0, 0, a+pi/2), .06)
    o = poly(star_pts(1.25, .62), .05, clay('#ffe39a', .5, .2, .05, emit=.35), .1, .03)
    # 젤리 늪 + 통나무 다리
    px, py = -8.6, 2.6; poly(ell(2.9, 1.75, 90, .06, 5, px, py), .1, clay('#8d6f86', .9, .1, .1), .04, .04); poly(ell(2.6, 1.5, 90, .06, 5, px, py), .1, jelly(), .07, .05); point((px, py-.6, .9), 60, '#9cff4a', .5)
    for i in range(9): a = R.uniform(0, tau); q = R.uniform(.15, .85); k = R.uniform(.09, .26); ball((px+cos(a)*2.2*q, py+sin(a)*1.2*q, .08), (k, k, k*.8), jelly(), seg=28)
    for i in range(9): cyl((px-1.0+i*.25, py, .22), .12, 1.0*2+1.6, wood('#b98a62', '#86593c'), rot=(pi/2, 0, 0), bev=.03)
    # 풀밭·수풀·바위
    for i, (x, y, a, b) in enumerate(((-10.5, -4.3, 3.6, 2.3), (8.6, 4.9, 4.1, 2.5), (.2, 8.2, 5.4, 2.0), (11.2, -4.6, 3.1, 2.1), (-4.6, -8.6, 3.0, 1.5), (5.2, -8.4, 3.2, 1.6))): grass(x, y, a, b, i+2)
    BC = ('#58c48d', '#3f9f78')
    for x, y, s in ((-11.6, -3.5, 1.9), (-9.6, -4.9, 1.6), (-10.9, -5.4, 1.4), (7.4, 5.4, 2.0), (9.2, 4.4, 1.7), (10.6, 5.6, 2.0), (6.6, 3.9, 1.3), (-1.8, 8.6, 1.8), (2.0, 8.9, 2.1), (11.0, -4.2, 1.9), (12.6, -5.0, 1.6), (-5.2, -8.6, 1.5), (5.6, -8.4, 1.7), (3.9, -8.9, 1.3)): bush(x, y, s, .05, True, BC)
    for x, y, s in ((5.6, 1.9, 1.35), (-4.9, -3.9, 1.15), (8.3, -1.4, 1.0), (-3.4, 6.2, 1.2), (-.6, -7.4, .95 if front else 0), (-13.2, .6, 1.3)): s and boulder(x, y, s)
    for x, y, h, l in ((-12.8, 6.2, 5.0, .8), (-10.6, 8.0, 4.2, -.7), (12.6, 6.6, 5.2, -.8), (10.4, 8.3, 4.3, .6), (-14.4, -2.6, 4.4, .8), (14.6, -1.2, 4.6, -.8), (-6.4, 9.4, 3.8, .5), (5.9, 9.8, 4.1, -.5)): palm(x, y, h, l)
    for x, y, sd in ((-4.3, 3.1, 1), (4.2, 3.4, -1), (-6.2, -2.4, 1), (10.0, -1.6, -1), (.0 if front else -3.6, 6.0 if front else 8.4, 1), (12.0, 1.2, -1), (-12.4, -1.4, 1)): lantern(x, y, 2.1, 105, sd)
    hut(-1.6 if red else 3.2, 10.0, 1.05, .1); hut(-8.8, 9.0, .9, -.2)
    for i in range(46):
        a = R.uniform(0, tau); q = R.uniform(.42, .93); x, y = cos(a)*X*q, sin(a)*Y*q
        if abs(x-px) < 3.2 and abs(y-py) < 2.1: continue
        (shroom(x, y, R.uniform(.7, 1.25), R.choice(['#7ff0d8', '#ff9fd8', '#b9a2ff'])) if i % 2 else (shell(x, y, .2, .05, R.choice(['#ffc2d1', '#d9ccff'])) if i % 4 else starfish(x, y, .22, .03, '#ff9d8a', a)))
    for i in range(46): ball((R.uniform(-14, 14), R.uniform(1.2, 10), R.uniform(.5, 3.0)), (R.uniform(.02, .036),)*3, clay('#fff2a0', .5, 0, 0, sheen=0, emit=7), seg=8)
def heavens(red=False, mx=-15., mz=9.4, mr=3.0):
    ball((mx, 62, mz), mr, clay('#ff8a6a' if red else '#fff3c9', .9, 0, .05, 2, emit=1.25)); [ball((mx+a*mr, 62-mr*.86, mz+b*mr), (c*mr, .1, c*mr), clay('#f0704f' if red else '#f4e2ac', .9, 0, 0, emit=1.0), seg=24) for a, b, c in ((-.3, .2, .16), (.22, -.12, .11), (.1, .34, .08))]
    for i in range(120): x, z = R.uniform(-44, 44), R.uniform(5.5, 26); ball((x, 80, z), R.uniform(.05, .15), clay('#fffbe6', .5, 0, 0, emit=4), seg=8)
    for x, z, k in ((20, 8.2, 2.6), (-32, 8.0, 2.2), (4, 11.0, 1.6)): cloud(x, 66, z, k, '#a2506e' if red else '#7e6cc8')
    far_isle(26, 46, 2.4, -.62, '#7a5a9c' if not red else '#7a3e6a'); far_isle(-30, 50, 2.2, -.62, '#7a5a9c' if not red else '#7a3e6a')
def coconut(x, y, z, s=.24): ball((x, y, z), (s,)*3, clay('#8a5c34', .7, .05, .5, 40)); [ball((x+a*s, y-s*.86, z+b*s), (s*.14,)*3, clay('#4d3018', .8), seg=12) for a, b in ((-.25, .2), (.25, .2), (0, -.12))]
def potion(x, y, z=.0, s=1.):
    ball((x, y, z+.36*s), (.3*s, .3*s, .3*s), clay('#ff6fb0', .1, .5, 0, coat=1., emit=.5)); cyl((x, y, z+.7*s), .11*s, .2*s, clay('#ffd6ea', .15, .3, 0, coat=1.), bev=.02); cyl((x, y, z+.84*s), .13*s, .14*s, wood(), bev=.03); o = poly([(-.05, -.15), (.05, -.15), (.05, -.05), (.15, -.05), (.15, .05), (.05, .05), (.05, .15), (-.05, .15), (-.05, .05), (-.15, .05), (-.15, -.05), (-.05, -.05)], .04, clay('#ffffff', .5, .1, 0, emit=.5), 0, .01); o.scale = (s, s, s); o.location = (x, y-.3*s, z+.36*s); o.rotation_euler = (pi/2, 0, 0); torus((x, y, z+.05), .5*s, .035*s, clay('#ff9fd0', .4, .1, 0, emit=2.2)); point((x, y-.5, z+.6), 25, '#ff86c4', .2)

def chase():      # 큰 화면 중계: 추격
    isle(front=False); heavens(False, -15.2, 5.6, 2.3)
    for k, x, y, s, r, t in (('h_bunny', 1.7, -4.2, 1.22, .5, '민지'), ('h_penguin', 4.35, -2.3, 1.08, .55, '지호'), ('h_chick', 2.75, -.3, 1.05, .7, '하은'), ('h_fox', 7.0, .9, 1.02, .5, '도현'), ('h_hamster', .9, 2.6, .95, .9, '서연')): who(k, x, y, s, r, .02+(.18 if k in ('h_bunny', 'h_chick', 'h_fox') else .05), t); puff(x-.85, y+.5, 1.1)
    for k, x, y, s, r, t in (('z_bear', -1.0, -3.9, 1.22, .72, '준우'), ('z_tiger', .15, -.8, 1.08, .7, '유진'), ('z_pig', -3.55, -3.5, 1.2, .62, '시우'), ('z_frog', -4.0, .1, 1.1, .7, '채원'), ('z_koala', -1.75, 2.0, 1.02, .6, '건우')): who(k, x, y, s, r, .02, t); trail(x, y, r, 4, s)
    bubble(4.35, -2.3, 1.1, 1.4); coconut(-.6, -3.2, 3.05, .27)
    for i in range(1, 5): ball((-.6+i*.3, -3.2-i*.1, 3.05+.10*i-.055*i*i), (.075-.011*i,)*3, clay('#ffffff', .5, 0, 0, emit=1.4), seg=12)
    potion(3.2, -4.9, .02, .8); area((3, -12, 6), (1, -3, .8), 620, 5, '#ffe4d2'); point((-3, -4.2, 2.6), 95, '#b6ff5a', .8)
    look((1.0, -16.2, 4.4), (1.0, 0, 1.62), 45)
def turn():       # 변신 순간: 아래에서부터 젤리가 차오름
    isle(front=False); heavens(False, -17.5, 7.6, 2.7); e = who('w_cat', 0, -5.4, 1.75, .12, .1); jl = jelly().node_tree.nodes['Principled BSDF']
    for me, _ in kit._A['w_cat_idle'][0]:
        for i, m in enumerate(me.materials):
            b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b or b.inputs['Base Color'].is_linked: continue
            r, g, bl = b.inputs['Base Color'].default_value[:3]
            if not (r > .55 and .12 < g < .6 and bl > g*.9 and bl < .75): continue
            nt = m.node_tree; N = nt.nodes.new; L = nt.links.new; ge = N('ShaderNodeNewGeometry'); sx = N('ShaderNodeSeparateXYZ'); L(ge.outputs['Position'], sx.inputs[0]); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.9; L(ge.outputs['Position'], nz.inputs['Vector'])
            a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = 1.5; L(nz.outputs['Fac'], a.inputs[0]); L(sx.outputs['Z'], a.inputs[2]); mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 2.02; mr.inputs['From Max'].default_value = 2.10; mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = 0; L(a.outputs[0], mr.inputs[0])
            nb = N('ShaderNodeBsdfPrincipled'); j2 = jelly().node_tree
            nb.inputs['Base Color'].default_value = hexc('#93e838'); nb.inputs['Roughness'].default_value = .14; nb.inputs['Coat Weight'].default_value = 1; nb.inputs['Subsurface Weight'].default_value = .5; nb.inputs['Subsurface Scale'].default_value = .2; nb.inputs['Emission Color'].default_value = hexc('#93e838'); nb.inputs['Emission Strength'].default_value = .16
            mx = N('ShaderNodeMixShader'); L(mr.outputs[0], mx.inputs[0]); L(b.outputs[0], mx.inputs[1]); L(nb.outputs[0], mx.inputs[2]); L(mx.outputs[0], nt.nodes['Material Output'].inputs[0])
    cx, cy = 0, -5.4; J = jelly()
    poly(ell(2.1, 1.35, 90, .12, 4, cx, cy), .1, J, .07, .05)
    for i in range(18):                                             # 바닥에서 튀는 젤리 왕관
        a = i/18*tau; h = R.uniform(.45, 1.0)*(1.0 if sin(a) > -.3 else .6); x, y = cx+cos(a)*1.75, cy+sin(a)*1.15; tube([(x, y, .0), (x+cos(a)*.18, y+sin(a)*.12, h*.6), (x+cos(a)*.42, y+sin(a)*.28, h)], .15, J, .06); ball((x+cos(a)*.44, y+sin(a)*.3, h+.05), (.13,)*3, J, seg=24)
        if i % 2: ball((x+cos(a)*.75, y+sin(a)*.5, h+R.uniform(.25, .9)), (R.uniform(.05, .11),)*3, J, seg=20)
    sp = [(cx+cos(t*.40+2.6)*(1.25+.03*t), cy+sin(t*.40+2.6)*(1.0+.022*t), .25+t*.12) for t in range(0, 17)]; tube(sp, .25, J, .012); [ball((cx+cos(t*.40+2.6)*(1.25+.03*t)*1.02, cy+sin(t*.40+2.6)*(1.0+.022*t), .25+t*.12+.2), (.05+.03*(t % 3),)*3, J, seg=20) for t in range(2, 19, 3)]
    for i in range(22): a = R.uniform(0, tau); q = R.uniform(1.7, 3.0); ball((cx+cos(a)*q, cy+abs(sin(a))*q*.5, R.uniform(.8, 4.0)), (R.uniform(.03, .075),)*3, clay('#c9ff6a', .3, .2, 0, emit=1.3), seg=12)
    for k, x, y, s, r in (('z_bear', -4.4, -4.2, 1.35, .75), ('z_bunny', 4.5, -3.9, 1.3, -.7), ('z_hamster', -2.6, .4, 1.05, .35)): who(k, x, y, s, r)
    for k, x, y, s, r in (('h_penguin', 5.6, 1.8, 1.0, 2.2), ('h_hamster', 3.0, 1.5, 1.0, 2.7)): who(k, x, y, s, r, .15)
    point((0, -7.0, .8), 45, '#b6ff5a', .5); area((0, -4.2, 7), (0, -5.4, 1), 650, 1.2, '#fff0fa'); area((0, -13, 5), (0, -5, 1.5), 330, 5, '#ffe4ee')
    look((0, -15.8, 3.2), (0, -4, 2.15), 47); c = sc.camera.data; c.dof.use_dof = True; c.dof.focus_distance = 10.1; c.dof.aperture_fstop = .55; c.lens
def last():       # 마지막 생존자
    isle(True, False); heavens(True, -18.6, 5.2, 2.9); z0 = .1
    who('last_bunny', 0, -1.6, 1.25, 0, z0, '민지', 'h'); [ball((a, -2.35, b), (.055*k, .05*k, .085*k), clay('#a8e6ff', .1, .3, 0, coat=1., emit=.5), (0, c, 0), 20) for a, b, k, c in ((.92, 1.98, 1.2, -.5), (1.12, 1.62, .9, -.7), (-.95, 1.9, 1., .5))]
    ring = (('z_bear', -3.3, -2.3, 1.15, 1.1), ('z_tiger', 3.3, -2.2, 1.15, -1.1), ('z_pig', -4.6, -4.3, 1.2, 1.85), ('z_frog', 4.7, -4.2, 1.2, -1.85), ('z_koala', -2.5, .9, 1.0, .5), ('z_fox', 2.5, 1.0, 1.0, -.5), ('z_hamster', -.6, 2.3, .95, .1), ('z_penguin', 5.4, .2, 1.0, -.9), ('z_panda', -5.6, -.3, 1.0, .9), ('z_bunny', 1.2, 3.8, .95, -.1), ('z_bear', -3.6, 3.6, .9, .4), ('z_tiger', 4.4, 3.5, .9, -.5))
    for k, x, y, s, r in ring: who(k, x, y, s, r, .02); trail(x, y, r, 2, s)
    m = bpy.data.materials.new('beam'); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF']); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = hexc('#fff3d0'); lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHERSTEP'; mr.inputs['From Max'].default_value = .62; mr.inputs['To Min'].default_value = .10; mr.inputs['To Max'].default_value = 0.; nt.links.new(lw.outputs['Facing'], mr.inputs[0]); mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs[0])
    b = cyl((0, -1.6, 5.6), 1.85, 11, m, .12); b.visible_shadow = False
    area((0, -2.6, 11), (0, -1.6, .5), 2600, .35, '#fff4dc', 19); area((0, -13, 5), (0, -2, 1), 330, 5, '#ffd2cc'); [point((s*4, -3.2, 2.2), 85, '#b6ff5a', .8) for s in (-1, 1)]
    look((0, -13.6, 4.3), (0, 0, 1.75), 47)
def _phone(pos, at, fov): look(pos, at, fov)
def pa():         # 폰: 사람일 때 (내 주변을 따라다니는 화면)
    isle(amb='#b9b4ff'); mx, my = 6.2, -1.0
    who('h_bunny', mx, my, 1.0, .35, .12, '나', 'me'); puff(mx-.5, my+.6, .9); trail(3.7, 2.2, .75, 3, .95)
    who('z_bear', 4.9, .95, 1.02, .65, .02, '준우'); who('z_frog', 7.5, 1.9, .98, -.5, .02, '채원'); who('h_panda', 7.75, -3.3, .95, .4, .1, '소율'); who('h_penguin', 4.65, -3.9, .92, -.3, .1, '지호'); bubble(4.65, -3.9, .92, 1.16)
    potion(6.5, -5.0, .02, 1.0); area((6, -10, 9), (6, -1, 0), 700, 5, '#ffe8dc'); point((5.4, 1.2, 2.6), 70, '#b6ff5a', .6); look((6.2, -12.2, 11.6), (6.2, -1.9, .4), 21.5)
def pb():         # 폰: 좀비일 때
    isle(amb='#b9c4e8'); mx, my = -5.6, -5.6
    who('z_pig', mx, my, 1.0, 2.75, .02, '나', 'me'); trail(mx, my, 2.75, 3, 1.)
    who('h_cat', -4.6, -2.4, .95, 2.6, .14, '예린'); who('h_chick', -7.4, -1.2, .95, 2.9, .14, '하은'); who('z_koala', -7.9, -4.3, .95, 2.5, .02, '건우'); who('h_hamster', -3.4, .2, .95, 2.4, .14, '서연'); puff(-4.8, -3.2, .9); puff(-7.3, -2.0, .8)
    potion(-8.6, -7.0, .02, .95); area((-6, -14, 9), (-6, -4, 0), 700, 5, '#ffe8dc'); point((-5.8, -6.8, 2.6), 60, '#b6ff5a', .6); look((-5.6, -14.6, 11.6), (-5.6, -4.3, .4), 21.5)
def map_():       # 구석 지도: 섬 전체를 위에서
    isle(amb='#c4c0ff'); area((0, -8, 26), (0, 0, 0), 6000, 14, '#fff1ea'); look((0, -20, 34), (0, -.2, 0), ortho=37)
if __name__ == '__main__':
    os.makedirs(WORK+'/out', exist_ok=True)
    n, w, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); {'map': map_}.get(n, globals().get(n))(); h = int(w*{'pa': 2.05, 'pb': 2.05, 'map': .74}.get(n, .5625))
    if h > w: sc.camera.data.sensor_fit = 'HORIZONTAL'
    sc.render.resolution_x, sc.render.resolution_y = w, h; COL.flush(); bpy.context.view_layer.update(); P = lambda p: [round(v, 4) for v in w2c(sc, sc.camera, Vector(p))[:2]]
    json.dump([dict(n=t, k=k, top=P(a), foot=P(b)) for t, k, a, b in TAGS], open(f'{WORK}/out/{n}.json', 'w'), ensure_ascii=False); render(f'{WORK}/out/{n}.png', w, h, spp, exp=float(os.environ.get('EXP', '0')))
