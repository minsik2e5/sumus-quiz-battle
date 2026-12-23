# 학생 폰 배경 (세로) — Blender Cycles 로 고화질 굽기. 마스코트는 빼고 굽고, tools/bake-phone-bg.js 가 얹어서 webp 로 만든다.
#   python phone_bg.py -- <id,id,…|all> <저장 폴더> [samples 64] [가로 px 780]     (블렌더: blender -b -P phone_bg.py -- …)
#   → <폴더>/<id>.png  → BG=<폴더> node tools/bake-phone-bg.js phone  → public/img/phone/<id>.webp
#   id 에 shell 을 주면 의자 뺏기 버튼 속 조개 그림 (→ python png2webp.py shell.png ../../public/img/phone/shell.webp 88 300)
# 구성: 위 = 하늘·구름·먼 섬 / 가운데 = 잔잔한 바다 (버튼·카드가 올라가는 곳이라 비워 둠) / 아래 = 모래사장 + 게임별 소품
# 카메라: 수평을 보는 원근 카메라 + 렌즈 이동(야자수가 안 기울어짐). 수평선 = 위에서 HZ, 물가 = 위에서 약 SH.
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import quiz_island as Q
from quiz_island import bpy, Vector, Euler, hexc, clay, ball, cyl, tube, smooth, cycles
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
IDS = ['quiz', 'mg', 'jr', 'bk', 'tw', 'nc', 'ch', 'rx', 'ld', 'dr']
ids = IDS if not argv or argv[0] == 'all' else argv[0].split(',')
OUT = argv[1] if len(argv) > 1 else '/tmp/phone'
SAMPLES = int(argv[2]) if len(argv) > 2 else 64
W = int(argv[3]) if len(argv) > 3 else 780
H = round(W * 1100 / 540)
F, CH, HZ, SH = 1.2, 1.6, .235, .80          # 초점(세로=1), 카메라 높이, 수평선, 물가 (화면 비율)
D = lambda fy, z=0.0: F * (CH - z) / (fy - HZ)   # 화면 세로 위치 fy 에 보이는 땅의 거리
P = lambda fx, fy, z=0.0: Vector(((fx - .5) * W / H / F * D(fy, z), D(fy, z), z))   # 화면 (0~1, 0~1) → 그 자리의 땅

# 게임별 하늘(위·가운데·수평선) · 바다(얕은 곳·가운데·먼 곳) · 모래
B = dict(sky=('#3fa9f5', '#8ed6ff', '#e4f7ff'), sea=('#b6f5e6', '#4fd3de', '#2fb0dc'), sand=('#ffecc4', '#f8dcaa'), cloud='#ffffff')
TH = {
    'quiz': dict(sand=None), 'mg': {}, 'tw': {}, 'ld': dict(sea=('#b8f7e4', '#46d3cd', '#27aecb')),
    'jr': dict(sky=('#ff9fbd', '#ffc6b0', '#fff0cf'), sea=('#c9f4ea', '#6fd2e2', '#8cc6ea'), cloud='#fff3f0'),
    'bk': dict(sky=('#46b0f7', '#97dcff', '#eafaff'), sand=('#a9e67f', '#7fd46b')),
    'nc': dict(sky=('#a08cff', '#cdbfff', '#f7efff'), sea=('#c6efff', '#7cc4f7', '#8fa8f2'), sand=('#fde7cb', '#f3cfa8'), cloud='#fdf5ff'),
    'ch': dict(sky=('#ff8fc4', '#ffc3e0', '#fff0f8'), sea=('#c4f6ee', '#63d3e6', '#6fbdee'), sand=('#fde6cc', '#f5cfae'), cloud='#fff6fb'),
    'rx': dict(sky=('#ffab5e', '#ffd18f', '#fff4d8'), sea=('#c4f6e6', '#54cfe0', '#3fb0dc'), sand=('#fbe2b4', '#f0cb92'), cloud='#fff8ee'),
    'dr': dict(sky=('#5cd2c0', '#aef0dc', '#fbfde8'), sea=('#c4f8e4', '#5cd6d4', '#38b6cf'), sand=('#fce9c0', '#f3d5a2')),
}

def shore(x):   # 물가 y (거리): 가운데가 살짝 앞으로 나온 만 모양
    return D(SH) + .10 - .34 * x * x + .05 * math.sin(x * 5 + 1) + .03 * math.sin(x * 11)
def ground(x, y):   # 게임 좌표 (y 화면 아래 +) 로 받아 높이
    s = shore(x) - (-y)
    return min(.05, s * .10) + .012 * math.sin(x * 4 + y * 3) * min(1, max(0, s) * 4) if s > 0 else s * .35
Q.ground_z = ground
g = lambda fx, fy, dz=0.0: (lambda p: Vector((p.x, p.y, ground(p.x, -p.y) + dz)))(P(fx, fy, .04))
gq = lambda fx, fy: (lambda p: (p.x, -p.y))(P(fx, fy, .04))   # quiz_island 소품 함수용 좌표

def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    N, K = nt.nodes.new, nt.links.new
    def mixc(fac, A, C, mode='MIX'):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode; x.clamp_factor = True
        for s, v in ((0, fac), (6, A), (7, C)):
            if hasattr(v, 'links'): K(v, x.inputs[s])
            else: x.inputs[s].default_value = v
        return x.outputs[2]
    def rng(sock, a, b, c=0.0, d=1.0):
        x = N('ShaderNodeMapRange'); x.interpolation_type = 'SMOOTHSTEP'; K(sock, x.inputs['Value'])
        for k, v in (('From Min', a), ('From Max', b), ('To Min', c), ('To Max', d)): x.inputs[k].default_value = v
        return x.outputs['Result']
    def noise(scale, detail=3, vec=None):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        if vec is not None: K(vec, n.inputs[0])
        return n
    attr = lambda n: (lambda a: (setattr(a, 'attribute_name', n), a.outputs['Fac'])[1])(N('ShaderNodeAttribute'))
    return m, nt, nt.nodes['Principled BSDF'], N, K, mixc, rng, noise, attr

def grid(name, xs, ys, z, attrs):
    vs = [(x, y, z(x, y)) for y in ys for x in xs]; n = len(xs)
    fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(ys) - 1) for i in range(n - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    for k, f in attrs.items(): a = me.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', [f(v[0], v[1]) for v in vs])
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); Q.sc.collection.objects.link(o); return o
lin = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]

def sea(c, sandy):
    m, nt, b, N, K, mixc, rng, noise, attr = nodes('sea')
    ob = N('ShaderNodeTexCoord').outputs['Object']; d = attr('d')
    big = noise(.9, 2, ob).outputs['Fac']
    col = mixc(rng(d, .0, .30) if sandy else 1.0, hexc(c[0]), hexc(c[1])); col = mixc(rng(d, .55, .98), col, hexc(c[2]))
    col = mixc(rng(big, .45, .75, 0, .22), col, hexc(c[0]))
    def net(scale, w):   # 물속에 어른거리는 빛 그물
        va = N('ShaderNodeVectorMath'); va.operation = 'MULTIPLY_ADD'; va.inputs[1].default_value = (.9 / scale, .9 / scale, 0); K(noise(scale * .8, 2, ob).outputs['Color'], va.inputs[0]); K(ob, va.inputs[2])
        vo = N('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = scale; K(va.outputs[0], vo.inputs['Vector']); return rng(vo.outputs['Distance'], w, 0)
    fade = rng(d, .75, .2)
    def mul(a, k): x = N('ShaderNodeMath'); x.operation = 'MULTIPLY'; K(a, x.inputs[0]); (K(k, x.inputs[1]) if hasattr(k, 'links') else setattr(x.inputs[1], 'default_value', k)); return x.outputs[0]
    col = mixc(mul(mul(net(2.4, .09), fade), .42), col, hexc('#f4fffb')); col = mixc(mul(mul(net(5.2, .05), fade), .18), col, hexc('#ffffff'))
    K(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .30; b.inputs['Specular IOR Level'].default_value = .30
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .22; bp.inputs['Distance'].default_value = .03; K(noise(7, 3, ob).outputs['Fac'], bp.inputs['Height']); K(bp.outputs['Normal'], b.inputs['Normal'])
    near = 2.2; far = 60
    ys = [near * (far / near) ** (i / 159) for i in range(160)]
    sc_d = lambda x, y: max(0, 1 - HZ_FY(y) / (1 if not sandy else (HZ_FY(shore(x)))))
    o = grid('sea', lin(-30, 30, 121), ys, lambda x, y: 0.0, {'d': sc_d}); o.data.materials.append(m)
HZ_FY = lambda y: F * CH / y    # 거리 y 의 땅이 수평선에서 얼마나 아래에 보이나

def sand(c, grass=False):
    m, nt, b, N, K, mixc, rng, noise, attr = nodes('sand'); ob = N('ShaderNodeTexCoord').outputs['Object']; s = attr('s')
    n1 = noise(2.2, 3, ob).outputs['Fac']
    col = mixc(rng(n1, .35, .7), hexc(c[0]), hexc(c[1]))
    wv = N('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'; wv.inputs['Scale'].default_value = 5.2; wv.inputs['Distortion'].default_value = 3.4; wv.inputs['Detail'].default_value = 1.5; K(ob, wv.inputs[0])
    msk = rng(noise(1.6, 1, ob).outputs['Fac'], .5, .68)
    def mul(a, k): x = N('ShaderNodeMath'); x.operation = 'MULTIPLY'; K(a, x.inputs[0]); (K(k, x.inputs[1]) if hasattr(k, 'links') else setattr(x.inputs[1], 'default_value', k)); return x.outputs[0]
    rip = mul(wv.outputs['Fac'], msk)
    if not grass:
        col = mixc(mul(rip, .30), col, hexc('#fff6df')); col = mixc(rng(s, .13, .02), col, hexc('#e5bf86'))
        gr = N('ShaderNodeMath'); gr.operation = 'MULTIPLY_ADD'; gr.inputs[1].default_value = .10; K(noise(260, 2, ob).outputs['Fac'], gr.inputs[0]); K(rip, gr.inputs[2])
        bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .55; bp.inputs['Distance'].default_value = .014; K(gr.outputs[0], bp.inputs['Height'])
    else:   # 바나나킥: 깎은 잔디 줄무늬 + 물가는 모래
        st = N('ShaderNodeTexWave'); st.wave_type = 'BANDS'; st.bands_direction = 'Y'; st.inputs['Scale'].default_value = 1.15; st.inputs['Distortion'].default_value = 0; K(ob, st.inputs[0])
        col = mixc(rng(st.outputs['Fac'], .4, .6), hexc(c[0]), hexc(c[1])); col = mixc(rng(s, .26, .20), col, hexc('#fbe6b8')); col = mixc(rng(s, .10, .02), col, hexc('#e5bf86'))
        bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .012; K(noise(120, 3, ob).outputs['Fac'], bp.inputs['Height'])
    K(bp.outputs['Normal'], b.inputs['Normal']); K(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; b.inputs['Sheen Weight'].default_value = .3
    o = grid('sand', lin(-1.6, 1.6, 200), lin(1.9, D(SH) + .5, 200), lambda x, y: ground(x, -y), {'s': lambda x, y: shore(x) - y}); o.data.materials.append(m)
    foam = clay('foam', '#ffffff', sss=.3, rough=.5, bump=0)
    for off, r, ph in ((.015, .016, 0), (.085, .007, 1.4)):   # 물가 거품: 도톰한 흰 줄 + 얇은 줄
        pts = [(x, shore(x) + off + .012 * math.sin(x * 23 + ph) + .008 * math.sin(x * 41 + ph)) for x in lin(-1.5, 1.5, 70)]
        o = tube([Vector((x, y, .002)) for x, y in pts], r, r, foam, res=6); o.scale.z = .5

def sky(c, cloud, sun):
    w = bpy.data.worlds.new('w'); Q.sc.world = w; w.use_nodes = True; nt = w.node_tree; N, K = nt.nodes.new, nt.links.new
    bg = nt.nodes['Background']; bg.inputs['Color'].default_value = hexc('#e4f3ff'); bg.inputs['Strength'].default_value = .95
    tc = N('ShaderNodeTexCoord'); sp = N('ShaderNodeSeparateXYZ'); K(tc.outputs['Window'], sp.inputs[0])
    rp = N('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = 1 - HZ - .01; e[0].color = hexc(c[2]); e[1].position = 1; e[1].color = hexc(c[0]); q = e.new(1 - HZ * .5); q.color = hexc(c[1]); K(sp.outputs['Y'], rp.inputs['Fac'])
    b2 = N('ShaderNodeBackground'); K(rp.outputs['Color'], b2.inputs['Color']); b2.inputs['Strength'].default_value = 1.15   # 노출(-0.20)만큼 되돌림
    lp = N('ShaderNodeLightPath'); mx = N('ShaderNodeMixShader'); K(lp.outputs['Is Camera Ray'], mx.inputs[0]); K(bg.outputs[0], mx.inputs[1]); K(b2.outputs[0], mx.inputs[2]); K(mx.outputs[0], nt.nodes['World Output'].inputs[0])
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 3.6; s.angle = math.radians(7); s.color = hexc('#fff0d6')[:3]; o = bpy.data.objects.new('sun', s); Q.sc.collection.objects.link(o)
    o.rotation_euler = (-Vector((-4, -5, 9)).normalized()).to_track_quat('-Z', 'Y').to_euler()
    M = clay('cloud', cloud, sss=.4, rough=.8, bump=0); bs = M.node_tree.nodes['Principled BSDF']; bs.inputs['Emission Color'].default_value = hexc(cloud); bs.inputs['Emission Strength'].default_value = .32; y = 26; k = y / F
    at = lambda fx, fy: Vector(((fx - .5) * W / H * k, y, CH + (HZ - fy) * k))
    for fx, fy, r in ((.17, .125, 1.0), (.60, .155, 1.25), (.93, .205, .8), (-.02, .20, .7)):
        c0 = at(fx, fy)
        for dx, dz, q in ((0, 0, 1), (-1.0, -.22, .66), (1.02, -.18, .72), (-.45, .42, .62), (.5, .48, .7), (1.75, -.36, .4), (-1.7, -.38, .38)): ball(c0 + Vector((dx * r * .62, 0, dz * r * .5)), (q * r * .62, q * r * .5, q * r * .52), M, lvl=1)
    e = bpy.data.materials.new('sunm'); e.use_nodes = True; em = e.node_tree.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = hexc('#fff3b8'); em.inputs[1].default_value = 1.35; e.node_tree.links.new(em.outputs[0], e.node_tree.nodes['Material Output'].inputs[0])
    o = ball(at(*sun) + Vector((0, 3, 0)), (.95, .1, .95), e, lvl=1); o.visible_diffuse = o.visible_glossy = False; o.visible_shadow = False

def mats():
    c = lambda n, col, **k: clay(n, col, **{**dict(sss=.22, rough=.5, coat=.2), **k})
    M = dict(grassA=c('gA', '#a6e47e', bump=.1, bscale=60, coat=0), grassB=c('gB', '#7fd36a', bump=.1, bscale=60, coat=0), leaf=[c('l%d' % i, x, coat=0) for i, x in enumerate(('#74d06a', '#5cc068', '#8edb78'))],
        bark=c('bark', '#c2905a', bump=.15, bscale=40, coat=0), barkD=c('barkD', '#a87443', bump=.15, coat=0), leafA=c('leafA', '#63cb72', sss=.35, coat=0), leafB=c('leafB', '#4bb763', sss=.35, coat=0), nut=c('nut', '#8a6036'),
        wood=c('wood', '#e0b077', bump=.18, bscale=26, coat=0), woodD=c('woodD', '#bb8450', bump=.15, bscale=26, coat=0), pink=c('pink', '#ff8fb1'), red=c('red', '#ff5f7e'), blue=c('blue', '#4d9dff'), yellow=c('yellow', '#ffc93c'), green=c('green', '#2fcf9f'),
        violet=c('violet', '#b18cff'), cream=c('cream', '#fffaf0'), sky=c('skyb', '#7cc6ff'), rockA=c('rockA', '#b9bfca'), rockB=c('rockB', '#d6dae2'), ink=c('ink', '#4a3d57'), rope=c('rope', '#f0cf94', bump=.3, bscale=60, coat=0), islet=c('islet', '#8edb78', coat=0), sandc=c('sandc', '#fbe6b8', coat=0))
    Q.MATS.update(yolk=M['yellow'], stem=M['leaf'][1]); Q.E = math.radians(26); return M

def far_isles(M):
    for fx, w, h, pl in ((.10, 3.2, 1.0, (.4, 1.5, 1)), (.93, 2.4, .8, (-.3, 1.2, -1))):
        y = 24; x = (fx - .5) * W / H / F * y; ball((x, y, -.15), (w, 1.4, h), M['islet'], lvl=1); ball((x + w * .55, y - .3, -.1), (w * .55, 1, h * .6), M['grassB'], lvl=1); ball((x, y, -.1), (w * 1.12, 1.6, .22), M['sandc'], lvl=1)
        keep = Q.ground_z; Q.ground_z = lambda a, b: h * .8; Q.palm(x + pl[0], -y, pl[1], pl[2], M['bark'], M['barkD'], M['leafA'], M['leafB'], M['nut']); Q.ground_z = keep

def islet(M, fx, fy, r, flag=None, palm=0, top='sandc'):
    p = P(fx, fy); ball(p + Vector((0, 0, -.01)), (r, r * .8, r * .22), M['sandc'], lvl=1)
    if top != 'sandc': ball(p + Vector((0, 0, r * .08)), (r * .82, r * .62, r * .2), M[top], lvl=1)
    foam = clay('foam2', '#ffffff', sss=.3, rough=.5, bump=0); n = 40
    o = tube([p + Vector((math.cos(i / n * math.tau) * r * 1.09 * (1 + .02 * math.sin(i * 1.9)), math.sin(i / n * math.tau) * r * .9, .002)) for i in range(n + 1)], r * .035, r * .035, foam, res=4)
    if flag: flagpole(p + Vector((-r * .1, 0, r * .2)), r * 1.5, M, flag)
    keep = Q.ground_z; Q.ground_z = lambda a, b: r * .15
    if palm: Q.palm(p.x, -p.y, palm, 1 if fx < .5 else -1, M['bark'], M['barkD'], M['leafA'], M['leafB'], M['nut'])
    Q.ground_z = keep
def flagpole(p, h, M, col, wave=1):
    cyl(p + Vector((0, 0, h / 2)), h * .022, h, M['cream'], verts=20); ball(p + Vector((0, 0, h)), (h * .05,) * 3, M['yellow'], lvl=1, seg=16)
    n = 12; vs = []; w = h * .5 * wave; hh = h * .32
    for i in range(n + 1):
        u = i / n
        for v in (0, 1): vs.append((p.x + u * w, p.y - .02 + math.sin(u * 5) * h * .035, p.z + h * .94 - v * hh - math.sin(u * 3) * h * .02))
    me = bpy.data.meshes.new('fl'); me.from_pydata(vs, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]); o = bpy.data.objects.new('fl', me); Q.sc.collection.objects.link(o); o.data.materials.append(M[col]); t = o.modifiers.new('t', 'SOLIDIFY'); t.thickness = h * .03; smooth(o, 2)
def buoy(M, fx, fy, r, col='red'):
    p = P(fx, fy, .02); Q.ring_buoy(p, r, (.12, .06, .3), M[col], M['cream'])

def beach(M, h1=.62, h2=.42, bushes=True):
    """양쪽 야자수 + 풀숲 + 자잘한 조개·불가사리 (가운데와 마스코트 자리는 비움)"""
    pal = lambda fx, fy, h, ln: Q.palm(*gq(fx, fy), h, ln, M['bark'], M['barkD'], M['leafA'], M['leafB'], M['nut'])
    pal(.035, .885, h1, 1); pal(.13, .845, h2, -1); pal(.965, .885, h1, -1); pal(.87, .843, h2 * .95, 1)
    for fx, fy, rx in ((.05, .89, .17), (.95, .89, .17), (.14, .85, .10), (.86, .85, .10)): Q.turf(*gq(fx, fy), rx, rx * .6, M['grassA'], fx * 9)
    if bushes: Q.bush(*gq(.045, .905), .075, M['leaf'], (M['pink'], M['cream'])); Q.bush(*gq(.955, .905), .075, M['leaf'], (M['yellow'], M['pink']))
    for fx, fy, c in ((.155, .905, 'pink'), (.12, .925, 'yellow'), (.85, .905, 'violet'), (.89, .925, 'cream')): Q.flower(*gq(fx, fy), .075, .026, M[c])
    for fx, fy in ((.20, .872), (.79, .872), (.03, .955), (.97, .955)): Q.tuft(*gq(fx, fy), .08, M['leaf'][1])
def bits(M, items):
    for k, fx, fy, col in items:
        x, y = gq(fx, fy)
        if k == 'star': Q.starfish(x, y, .036, M[col], fx * 9)
        if k == 'shell': Q.shell(x, y, .05, M[col], fx * 3 - 1)
        if k == 'rock': Q.rock(x, y, 1.0, M['rockA'], M['rockB'])

def rbox(loc, dim, mat, bev=.01, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = dim; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(mat)
    m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 5
    for p in o.data.polygons: p.use_smooth = True
    return o
def shell_seat(M, fx, fy, r, col):
    """조개 의자: 부채꼴 골이 있는 등받이 + 방석"""
    p = g(fx, fy); n = 7
    for i in range(n):
        a = (i - (n - 1) / 2) * .25; d = Vector((math.sin(a), .16, math.cos(a))); L = r * (1.08 - .10 * abs(i - 3) / 3)
        ball(p + Vector((0, r * .28, r * .30)) + d * L * .5, (r * (.205 - .012 * abs(i - 3)), r * .13, L * .58), M[col], rot=(-.16, a, 0), lvl=1, seg=20)
    ball(p + Vector((0, -.02 * r, r * .20)), (r * .70, r * .52, r * .20), M[col], lvl=1); ball(p + Vector((0, -.05 * r, r * .33)), (r * .54, r * .38, r * .12), M['cream'], lvl=1)

def scene(id):
    bpy.ops.wm.read_factory_settings(use_empty=True); Q.sc = bpy.context.scene; Q._SPH.clear(); random.seed(5)
    th = {**B, **TH[id]}; M = mats(); sandy = th['sand'] is not None
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; cam.lens = 24 * F; cam.shift_y = -(.5 - HZ); cam.clip_end = 200
    co = bpy.data.objects.new('cam', cam); Q.sc.collection.objects.link(co); Q.sc.camera = co; co.location = (0, 0, CH); co.rotation_euler = (math.pi / 2, 0, 0)
    rd = Q.sc.render; rd.resolution_x, rd.resolution_y, rd.resolution_percentage = W, H, 100
    sky(th['sky'], th['cloud'], (.80, .075)); sea(th['sea'], sandy); far_isles(M)
    if sandy: sand(th['sand'], id == 'bk')
    if id == 'quiz':
        islet(M, .06, .40, .42, palm=.85); islet(M, .95, .455, .26, top='islet'); buoy(M, .10, .66, .085); buoy(M, .90, .90, .075, 'blue'); buoy(M, .16, .95, .05, 'yellow')
    if id == 'mg':
        beach(M); Q.bush(*gq(.30, .965), .10, M['leaf'], (M['pink'], M['cream'])); Q.bush(*gq(.44, .985), .07, M['leaf'], (M['pink'], M['yellow'])); buoy(M, .10, .60, .06)
        for i, (fx, fy) in enumerate(((.20, .955), (.24, .985), (.37, .945), (.52, .965), (.55, .985), (.92, .975))): Q.flower(*gq(fx, fy), .08, .034, M[('pink', 'red', 'cream')[i % 3]])
        bits(M, (('star', .36, .905, 'yellow'), ('shell', .50, .895, 'cream')))
    if id == 'jr':
        beach(M); a, c = g(.25, .955), g(.75, .955)
        for q in (a, c): cyl(q + Vector((0, 0, .13)), .014, .26, M['cream'], verts=20); ball(q + Vector((0, 0, .27)), (.026,) * 3, M['red'], lvl=1, seg=16)
        n = 24; a = a + Vector((0, 0, .24)); c = c + Vector((0, 0, .24))
        for i in range(n): u0, u1 = i / n, (i + 1.02) / n; f = lambda u: a.lerp(c, u) + Vector((0, 0, math.sin(u * math.pi) * .20)); tube([f(u0), f((u0 + u1) / 2), f(u1)], .012, .012, M['red' if i % 2 else 'cream'], res=4)
        bits(M, (('star', .5, .905, 'yellow'), ('shell', .40, .99, 'pink'), ('star', .62, .99, 'violet')))
    if id == 'bk':
        beach(M, bushes=False); y = .905; L, R = g(.30, y), g(.70, y); hh = .20
        for q in (L, R): cyl(q + Vector((0, 0, hh / 2)), .011, hh, M['cream'], verts=20)
        top = (L + R) / 2 + Vector((0, 0, hh)); o = cyl(top, .011, (R - L).length + .02, M['cream'], verts=20); o.rotation_euler = (0, math.pi / 2, 0)
        for i in range(1, 14): u = i / 14; q = L.lerp(R, u); tube([q + Vector((0, 0, hh)), q + Vector((0, .05, hh * .5)), q + Vector((0, .10, 0))], .0018, .0018, M['cream'], res=4)
        for i in range(1, 7): z = hh * i / 7; bow = .10 * (1 - i / 7); tube([L + Vector((0, bow * .7, z)), (L + R) / 2 + Vector((0, bow, z)), R + Vector((0, bow * .7, z))], .0018, .0018, M['cream'], res=6)
        p = g(.28, .965, .05); ball(p, (.05,) * 3, M['cream'])
        for i in range(12):   # 축구공 점 (정이십면체 꼭짓점)
            t = (1 + 5 ** .5) / 2; v = [(0, s, u * t) for s in (1, -1) for u in (1, -1)] + [(s, u * t, 0) for s in (1, -1) for u in (1, -1)] + [(u * t, 0, s) for s in (1, -1) for u in (1, -1)]
            d = (Euler((.4, .3, .2)).to_matrix() @ Vector(v[i])).normalized(); ball(p + d * .0475, (.016, .016, .004), M['ink'], rot=d.to_track_quat('Z', 'Y').to_euler(), lvl=1, seg=10)
        for fx, fy in ((.42, .975), (.60, .985), (.16, .97)): Q.tuft(*gq(fx, fy), .06, M['leaf'][0])
    if id == 'tw':
        beach(M); a, c = g(.27, .95, .13), g(.75, .95, .12); f = lambda u: a.lerp(c, u) + Vector((0, 0, -math.sin(u * math.pi) * .055))
        n = 26
        for i in range(n): tube([f(i / n), f((i + .55) / n), f((i + 1.1) / n)], .0125, .0125, M['rope' if i % 2 else 'wood'], res=4)
        m = f(.5); ball(m, (.02, .02, .026), M['red'], lvl=1, seg=16); tube([m, m + Vector((.012, 0, -.045)), m + Vector((.004, 0, -.085))], .012, .006, M['yellow'], res=6)
        flagpole(g(.33, .872), .20, M, 'red'); flagpole(g(.63, .872), .20, M, 'blue')
        for i, c in ((-1, 'red'), (1, 'blue')): q = g(.5 + i * .055, .978); ball(q, (.010, .075, .006), M[c], lvl=1, seg=14)
        bits(M, (('shell', .47, .905, 'cream'), ('star', .60, .905, 'yellow')))
    if id == 'nc':
        beach(M); buoy(M, .90, .60, .06, 'violet')
        for fx, fy, col, t in ((.33, .972, 'yellow', '1'), (.505, .985, 'red', '2'), (.68, .972, 'blue', '3')):   # 숫자 조약돌
            q = g(fx, fy, .012); ball(q, (.078, .062, .034), M[col], lvl=1)
            cu = bpy.data.curves.new('n', 'FONT'); cu.body = t; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = .085; cu.extrude = .003; cu.bevel_depth = .0015
            if Q.FONT: cu.font = bpy.data.fonts.load(Q.FONT)
            to = bpy.data.objects.new('n', cu); Q.sc.collection.objects.link(to); to.data.materials.append(M['cream']); to.location = q + Vector((0, -.006, .034)); to.rotation_euler = (.22, 0, 0)
        bits(M, (('star', .20, .985, 'pink'), ('star', .82, .985, 'yellow')))
    if id == 'ch':
        beach(M)
        for fx, fy, col in ((.24, .915, 'red'), (.405, .90, 'yellow'), (.585, .90, 'green'), (.755, .915, 'blue')): shell_seat(M, fx, fy, .105, col)
        a, c = g(.10, .86, .42), g(.90, .86, .42); f = lambda u: a.lerp(c, u) + Vector((0, 0, -math.sin(u * math.pi) * .12)); tube([f(i / 12) for i in range(13)], .004, .004, M['cream'], res=6)
        for i in range(1, 14):
            q = f(i / 14); s = .036; me = bpy.data.meshes.new('b'); me.from_pydata([(q.x - s * .8, q.y, q.z), (q.x + s * .8, q.y, q.z), (q.x, q.y, q.z - s * 1.8)], [], [(0, 1, 2)]); o = bpy.data.objects.new('b', me); Q.sc.collection.objects.link(o); o.data.materials.append(M[('red', 'yellow', 'green', 'blue', 'violet')[i % 5]]); o.modifiers.new('t', 'SOLIDIFY').thickness = .006
        bits(M, (('star', .30, .985, 'pink'), ('shell', .70, .985, 'cream')))
    if id == 'rx':
        beach(M); q = g(.5, .905); cyl(q + Vector((0, 0, .11)), .015, .22, M['cream'], verts=24); ball(q, (.05, .04, .016), M['cream'], lvl=1)
        rbox(q + Vector((0, 0, .335)), (.135, .075, .27), M['ink'], .03)
        for i, (col, c) in enumerate((('#ff4d6d', 3.2), ('#ffc93c', .75), ('#35e08a', 3.2))):
            e = clay('lamp%d' % i, col, sss=0, rough=.25, bump=0, coat=.6); bs = e.node_tree.nodes['Principled BSDF']; bs.inputs['Emission Color'].default_value = hexc(col); bs.inputs['Emission Strength'].default_value = c * .22; ball(q + Vector((0, -.036, .415 - i * .08)), (.032, .016, .032), e, lvl=1)
        bits(M, (('star', .36, .985, 'pink'), ('shell', .62, .985, 'cream'), ('star', .60, .90, 'violet')))
    if id == 'ld':
        for fx, fy, r, col, top in ((.09, .40, .40, 'red', 'islet'), (.92, .47, .33, 'blue', 'islet'), (.08, .60, .22, 'green', 'islet'), (.93, .67, .20, 'yellow', 'islet')): islet(M, fx, fy, r, flag=col, top=top)
        beach(M); flagpole(g(.5, .90), .26, M, 'red')
        for i, (fx, fy) in enumerate(((.42, .945), (.50, .945), (.58, .945), (.42, .985), (.50, .985), (.58, .985))): q = g(fx, fy); rbox(q, (.088, .088, .03), M[('red', 'red', 'blue', 'red', 'blue', 'blue')[i]], .012)
    if id == 'dr':
        beach(M); q = g(.32, .925)
        for dx, dy in ((-.085, 0), (.085, 0), (0, .12)): tube([q + Vector((dx * 1.25, dy, 0)), q + Vector((dx * .6, dy * .5, .2)), q + Vector((dx * .1, .01, .40))], .010, .008, M['woodD'], res=4)
        rbox(q + Vector((0, -.012, .26)), (.30, .016, .225), M['wood'], .006, (-.10, 0, 0)); bd = q + Vector((0, -.026, .26)); rbox(bd, (.265, .008, .19), M['cream'], .003, (-.10, 0, 0)); z = lambda x, y: bd + Vector((x, -.010 + y * .10, y))
        ball(z(-.075, .045), (.026, .004, .026), M['red'], lvl=1, seg=20)
        for k, col in enumerate(('red', 'yellow', 'blue')): r = .072 - k * .017; tube([z(.045 + math.cos(t) * r, -.045 + math.sin(t) * r) for t in lin(0, math.pi, 9)], .0065, .0065, M[col], res=6)
        tube([z(x, -.062 + .008 * math.sin(x * 60)) for x in lin(-.115, -.02, 12)], .005, .005, M['green'], res=4)
        p = g(.46, .978, .006); ball(p, (.13, .095, .010), M['wood'], lvl=1)
        for i, c in enumerate(('red', 'yellow', 'green', 'blue', 'violet')): a = i / 5 * 4.6 + .4; ball(p + Vector((math.cos(a) * .078, math.sin(a) * .055, .012)), (.022, .018, .012), M[c], lvl=1, seg=16)
        bits(M, (('star', .20, .985, 'pink'), ('shell', .60, .905, 'cream')))
    cycles(SAMPLES, False); Q.sc.cycles.adaptive_threshold = .02; Q.sc.view_settings.exposure = -.20
    rd.filepath = os.path.join(OUT, id + '.png'); bpy.ops.render.render(write_still=True); print('WROTE', rd.filepath, W, H, flush=True)

def shell_icon():
    """의자 뺏기 버튼 속 조개 의자 (투명 바탕) → public/img/phone/shell.webp"""
    bpy.ops.wm.read_factory_settings(use_empty=True); Q.sc = bpy.context.scene; Q._SPH.clear(); M = mats(); Q.ground_z = lambda a, b: 0
    global ground; ground = lambda a, b: 0
    M['shell'] = clay('shell', '#ff7fa6', sss=.3, rough=.4, coat=.4); shell_seat(M, .5, .9, 1, 'shell'); y = P(.5, .9, .04).y
    Q.light_setup(3.0); Q.E = math.radians(20); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.05; co = bpy.data.objects.new('c', cam); Q.sc.collection.objects.link(co); Q.sc.camera = co
    d = Vector((0, math.cos(Q.E), -math.sin(Q.E))); co.location = Vector((0, y, .66)) - d * 20; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    rd = Q.sc.render; rd.resolution_x = rd.resolution_y = 360; rd.resolution_percentage = 100; cycles(96, True); Q.sc.view_settings.exposure = -.32; rd.filepath = os.path.join(OUT, 'shell.png'); bpy.ops.render.render(write_still=True)

os.makedirs(OUT, exist_ok=True)
for i in ids: shell_icon() if i == 'shell' else scene(i)
