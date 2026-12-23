# 퀴즈쇼 섬 (PART 1) — Blender Cycles 로 고화질 굽기
#   blender -b -P quiz_island.py -- island <out.png> [samples] [width]   섬 한 장 (투명 바탕 + 물 위 그림자)
#   blender -b -P quiz_island.py -- sea    <out.png> [samples] [width]   바다 배경 (화면 전체, 1920×1080 기준)
#
# 게임 화면과 똑같은 정사영 카메라: 내려다보는 각 e = asin(0.52) (섬 윗면 타원 비율 0.52).
# 세계 단위: 섬 윗면 = 반지름 1 원판, 높이 0. 게임 좌표 (x, y)  (y + = 화면 아래 = 앞) → 블렌더 (x, -y, 0).
# 섬 그림 틀: 가로 X0..X1, 세로 Y0..Y1 (섬 반지름 단위, 화면 아래 +).  public/img/quiz/island.json 에 같은 값을 적는다.
import bpy, math, sys, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MODE = argv[0] if argv else 'island'
OUT = argv[1] if len(argv) > 1 else '/tmp/quiz_' + MODE + '.png'
SAMPLES = int(argv[2]) if len(argv) > 2 else 128
WIDTH = int(argv[3]) if len(argv) > 3 else (2400 if MODE == 'island' else 1920)

RATIO = 0.52
E = math.asin(RATIO)
TH = 0.0975                       # 옆면 두께 (섬 반지름 단위)
X0, X1, Y0, Y1 = -1.42, 1.42, -0.80, 0.80   # 섬 그림 틀 (화면 단위 = 섬 반지름)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
random.seed(7)

def hexc(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], a)

def clay(name, color, sss=0.2, rough=0.6, bump=0.05, bscale=9.0, sheen=0.3, coat=0.0, var=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.5, 0.35)
    b.inputs['Subsurface Scale'].default_value = 0.05
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Sheen Roughness'].default_value = 0.6
    b.inputs['Coat Weight'].default_value = coat
    if var:   # 색 얼룩 (두 색 사이를 노이즈로)
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = var[1]; n.inputs['Detail'].default_value = 4
        r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = hexc(color); r.color_ramp.elements[1].color = hexc(var[0])
        r.color_ramp.elements[0].position = 0.35; r.color_ramp.elements[1].position = 0.7
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = hexc(color)
    if bump > 0:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bscale; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = 0.6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.01
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def smooth(o, lvl=2):
    if lvl: m = o.modifiers.new('s', 'SUBSURF'); m.levels = lvl; m.render_levels = lvl
    for p in o.data.polygons: p.use_smooth = True
    return o

def ball(loc, scale, mat, rot=(0, 0, 0), lvl=2, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = scale; o.data.materials.append(mat); return smooth(o, lvl)

def cyl(loc, r, d, mat, r2=None, verts=128):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=d, location=loc, end_fill_type='TRIFAN')
    o = bpy.context.object; o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = abs(p.normal.z) < 0.5
    return o

def tube(pts, r0, r1, mat, res=24):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 6; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = r0 + (r1 - r0) * (i / (len(pts) - 1))
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); o.data.materials.append(mat); return o

G = lambda x, y, z=0.0: Vector((x, -y, z))   # 게임 좌표 → 블렌더

# ── 카메라 (정사영, 화면 위 = 뒤) ──
def camera(width_units, height_units, cx, cy, W, H):
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'
    cam.ortho_scale = max(width_units, height_units * W / H) if W >= H else max(height_units, width_units * H / W)
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    d = 30.0
    fwd = Vector((0, math.cos(E), -math.sin(E)))            # 뒤(+Y)·아래를 봄
    co.location = -fwd * d
    co.rotation_euler = (math.pi / 2 - E, 0, 0)
    # 화면 중심을 (cx, cy) 로: 화면 x → 세계 x, 화면 y(아래 +) → 카메라 위쪽 반대
    big = cam.ortho_scale
    cam.shift_x = cx / big; cam.shift_y = -cy / big
    cam.clip_start = 1; cam.clip_end = 80
    sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.resolution_percentage = 100
    return co

def light_setup(sun_strength=3.2):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = hexc('#cfeeff'); bg.inputs['Strength'].default_value = 0.9
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = sun_strength; s.angle = math.radians(9); s.color = hexc('#fff2dc')[:3]
    so = bpy.data.objects.new('sun', s); sc.collection.objects.link(so)
    so.rotation_euler = Vector((-3, -5, 12)).to_track_quat('Z', 'Y').to_euler()   # 게임 3D 캐릭터 빛과 같은 쪽 (왼쪽 위 앞)
    # 빛이 위에서 → 뒤집기: 해에서 원점을 향하게
    d = -Vector((-3, -5, 12)).normalized(); so.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    f = bpy.data.lights.new('fill', 'AREA'); f.energy = 300; f.size = 8; f.color = hexc('#ffe3c4')[:3]
    fo = bpy.data.objects.new('fill', f); sc.collection.objects.link(fo); fo.location = (6, -8, 5)
    fo.rotation_euler = (-(fo.location)).to_track_quat('-Z', 'Y').to_euler()

def cycles(samples, transparent):
    sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.01
    c.use_denoising = False
    try: c.max_bounces = 8; c.transmission_bounces = 8; c.glossy_bounces = 4; c.diffuse_bounces = 4
    except Exception: pass
    c.filter_width = 1.2
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.view_settings.view_transform = 'Standard'   # 파스텔 색을 그대로 (AgX·Filmic 은 색이 바래 보임)
    sc.view_settings.look = 'None'; sc.view_settings.exposure = -0.35; sc.view_settings.gamma = 1.0

# ════════ 섬 ════════
def palm(x, y, h, lean, bark, barkD, leafA, leafB, nut):
    base = G(x, y, 0)
    top = base + Vector((lean * 0.22 * h, 0.0, h))
    pts = [base, base + Vector((lean * 0.02 * h, 0, 0.35 * h)), base + Vector((lean * 0.1 * h, 0, 0.7 * h)), top]
    tube(pts, 0.05 * h, 0.032 * h, bark)
    for i in range(1, 9):   # 줄기 마디
        u = i / 9.5; p = base.lerp(top, u) + Vector((lean * 0.1 * h * math.sin(u * math.pi) * 0.3, 0, 0))
        bpy.ops.mesh.primitive_torus_add(major_radius=(0.056 - i * 0.0023) * h, minor_radius=0.012 * h, location=p)
        o = bpy.context.object; o.data.materials.append(barkD); smooth(o, 1)
    for i in range(10):    # 잎
        a = i / 10 * math.tau + 0.3; L = (0.42 + (i % 2) * 0.08) * h
        M = leafA if i % 2 else leafB
        d = Vector((math.cos(a), math.sin(a), 0))
        p1 = top + d * L * 0.45 + Vector((0, 0, 0.03 * h)); p2 = top + d * L * 0.92 + Vector((0, 0, -0.12 * h))
        for p, sx, sz, tilt in ((p1, 0.5, 0.03, -0.2), (p2, 0.38, 0.026, 0.55)):
            o = ball(p, (L * sx, 0.085 * h, sz * h), M, rot=(0, tilt, a), lvl=1, seg=24)
    for i in range(3):
        a = i * 2.1; ball(top + Vector((math.cos(a) * 0.05 * h, math.sin(a) * 0.05 * h, -0.05 * h)), (0.045 * h,) * 3, nut, lvl=1, seg=16)

def sand_mat():
    """모래: 잔물결 무늬(바람 자국) + 가장자리로 갈수록 진하게 + 고운 알갱이"""
    m = bpy.data.materials.new('sand'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.88; b.inputs['Sheen Weight'].default_value = 0.5; b.inputs['Sheen Roughness'].default_value = 0.5
    b.inputs['Subsurface Weight'].default_value = 0.05
    tc = nt.nodes.new('ShaderNodeTexCoord')
    # 가운데→가장자리 거리
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(tc.outputs['Object'], ln.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 3
    mix = nt.nodes.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = 0.25
    nt.links.new(nz.outputs['Fac'], mix.inputs[0]); nt.links.new(ln.outputs['Value'], mix.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); E0, E1 = ramp.color_ramp.elements
    E0.position = 0.2; E0.color = hexc('#fbe9bf'); E1.position = 1.15; E1.color = hexc('#e9c98a')
    mid = ramp.color_ramp.elements.new(0.75); mid.color = hexc('#f6dfab')
    nt.links.new(mix.outputs[0], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    # 잔물결 + 알갱이
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 9; wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 2
    gr = nt.nodes.new('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 400; gr.inputs['Detail'].default_value = 2
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = 0.35
    nt.links.new(gr.outputs['Fac'], add.inputs[0]); nt.links.new(wv.outputs['Fac'], add.inputs[2])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.12; bp.inputs['Distance'].default_value = 0.004
    nt.links.new(add.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def build_island():
    sand = sand_mat()
    rim = clay('rim', '#f2d89f', sss=0.05, rough=0.85, bump=0.1, bscale=120, sheen=0.4)
    cliff = clay('cliff', '#ddb273', sss=0.08, rough=0.8, bump=0.25, bscale=30, var=('#c99a5c', 6))
    wet = clay('wet', '#b98a52', sss=0.05, rough=0.45, bump=0.2, bscale=30, coat=0.3)
    grassA = clay('grassA', '#79cf62', sss=0.25, rough=0.55, bump=0.05)
    grassB = clay('grassB', '#5dbb52', sss=0.25, rough=0.55, bump=0.05)
    rockM = clay('rock', '#a9adb6', sss=0.05, rough=0.7, bump=0.2, bscale=20)
    rockL = clay('rockL', '#cdd0d7', sss=0.05, rough=0.7, bump=0.15, bscale=20)
    bark = clay('bark', '#a97a48', sss=0.1, rough=0.75, bump=0.2, bscale=40)
    barkD = clay('barkD', '#8d6236', sss=0.1, rough=0.75, bump=0.15)
    leafA = clay('leafA', '#5cc06a', sss=0.35, rough=0.5, bump=0.04)
    leafB = clay('leafB', '#46a858', sss=0.35, rough=0.5, bump=0.04)
    nut = clay('nut', '#7a5530', sss=0.05, rough=0.6)
    shellP = clay('shellP', '#ffb7c5', sss=0.3, rough=0.4, coat=0.4)
    shellW = clay('shellW', '#fff4ea', sss=0.3, rough=0.4, coat=0.4)
    star = clay('star', '#ff8c6b', sss=0.25, rough=0.55, bump=0.15, bscale=60)
    # 윗면: 살짝 볼록한 모래 원판 (y=0 이 캐릭터 발바닥)
    bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=1.0, depth=0.02, location=(0, 0, -0.01), end_fill_type='TRIFAN')
    top = bpy.context.object; top.data.materials.append(sand)
    for p in top.data.polygons: p.use_smooth = abs(p.normal.z) < 0.5   # 윗면은 평평하게(부드럽게 하면 가운데가 검게 깨짐)
    # 가장자리 둔덕
    bpy.ops.mesh.primitive_torus_add(major_radius=0.985, minor_radius=0.022, major_segments=192, minor_segments=16, location=(0, 0, -0.004))
    t = bpy.context.object; t.scale = (1, 1, 0.55); t.data.materials.append(rim); smooth(t, 0)
    # 옆면 (두 층: 마른 모래 절벽 + 젖은 아랫단)
    cyl((0, 0, -TH * 0.3 - 0.015), 1.0, TH * 0.6, cliff, r2=0.995)   # 윗면과 겹치는 면이 없게 살짝 아래로 (겹치면 검게 깨짐)
    cyl((0, 0, -TH * 0.78), 0.99, TH * 0.44, wet, r2=0.975)
    # 야자수 (게임 2D 그림과 같은 자리: 뒤 가장자리)
    palm(-0.80, -0.45, 0.30, 1, bark, barkD, leafA, leafB, nut)
    palm(0.82, -0.38, 0.24, -1, bark, barkD, leafA, leafB, nut)
    palm(-0.62, -0.68, 0.22, 1, bark, barkD, leafA, leafB, nut)
    # 야자수 밑 풀 덤불
    for (x, y, s) in ((-0.78, -0.5, 1.0), (-0.66, -0.66, 0.8), (0.8, -0.43, 0.9), (-0.92, -0.25, 0.6), (0.95, -0.2, 0.6)):
        for j in range(5):
            a = j / 5 * math.tau
            ball(G(x + math.cos(a) * 0.035 * s, y + math.sin(a) * 0.03 * s, 0.012 * s), (0.05 * s, 0.045 * s, 0.035 * s), grassA if j % 2 else grassB, lvl=1, seg=20)
    # 바위
    for (x, y, k) in ((-0.9, 0.25, 1), (0.93, 0.12, 0.8), (0.62, -0.72, 0.6), (-0.3, -0.9, 0.55)):
        ball(G(x, y, 0.012 * k), (0.06 * k, 0.05 * k, 0.04 * k), rockM, lvl=2, seg=20)
        ball(G(x - 0.015 * k, y - 0.01 * k, 0.03 * k), (0.035 * k, 0.03 * k, 0.025 * k), rockL, lvl=2, seg=16)
    # 조개·불가사리 (가장자리 앞쪽, 정답 구역과 안 겹치게)
    for (x, y, m, r) in ((-0.55, 0.78, shellP, 0.4), (0.48, 0.82, shellW, -0.6), (0.86, 0.38, shellP, 1.2), (-0.86, 0.42, shellW, 2.0)):
        for j in range(5):
            ball(G(x + (j - 2) * 0.008, y, 0.006), (0.006, 0.03 - abs(j - 2) * 0.004, 0.008), m, rot=(0, 0, r + (j - 2) * 0.25), lvl=1, seg=12)
    for (x, y, r) in ((0.2, 0.9, 0.3), (-0.95, 0.05, 1.0)):
        for j in range(5):
            a = j / 5 * math.tau + r
            ball(G(x, y, 0.006) + Vector((math.cos(a) * 0.018, math.sin(a) * 0.018, 0)), (0.024, 0.009, 0.007), star, rot=(0, 0, a), lvl=1, seg=12)
        ball(G(x, y, 0.008), (0.014, 0.014, 0.008), star, lvl=1, seg=12)
    # 물 위 그림자 받는 판 (물 높이 = 옆면 아래)
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -TH))
    p = bpy.context.object; p.is_shadow_catcher = True
    pm = clay('pc', '#ffffff', bump=0); p.data.materials.append(pm)

def build_sea():
    # 바닥: 모래·자갈·산호가 깔린 얕은 바다 → 깊어질수록 짙은 파랑. 물 표면은 유리처럼 (굴절·반사), 물빛은 부피 흡수로
    floor = clay('floor', '#f3f1e6', sss=0, rough=0.9, bump=0.4, bscale=10, var=('#dfe6e0', 2.0))
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -1.2)); f = bpy.context.object; f.data.materials.append(floor)
    # 바닥 언덕 (가운데 섬 밑은 얕게, 가장자리는 깊게)
    dis = f.modifiers.new('d', 'DISPLACE'); tex = bpy.data.textures.new('dt', 'CLOUDS'); tex.noise_scale = 2.5; dis.texture = tex; dis.strength = 0.5
    f.modifiers.new('s', 'SUBSURF').levels = 0
    bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); bpy.context.view_layer.objects.active = f
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=80); bpy.ops.object.mode_set(mode='OBJECT')
    rockM = clay('rock', '#9aa3ad', rough=0.7, bump=0.3, bscale=15)
    coral = [clay('c%d' % i, c, sss=0.3, rough=0.5, bump=0.1) for i, c in enumerate(['#ff9db3', '#ffb86b', '#b49cff', '#7fdcc0'])]
    for i in range(70):
        x = random.uniform(-9, 9); y = random.uniform(-6, 6)
        if abs(x) < 3.2 and abs(y) < 2.4: continue
        if random.random() < 0.55:
            r = random.uniform(.15, .4); ball((x, y, -1.15), (r, r * random.uniform(.7, 1), r * .6), rockM, lvl=1, seg=16)
        else:
            m = random.choice(coral)
            for j in range(4):
                a = random.uniform(0, math.tau); r = random.uniform(.03, .12)
                ball((x + math.cos(a) * r, y + math.sin(a) * r, -1.05 + random.uniform(0, .12)), (.1, .1, .2), m, lvl=1, seg=14)
    # 물: 투명(파란 색 거름) + 반사. 위(먼 곳)는 짙게, 아래(가까운 곳)는 밝게 — 게임 2D 바다와 같은 흐름. 부피 계산 없음(빠르고 깨끗)
    w = bpy.data.materials.new('water'); w.use_nodes = True; nt = w.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    out = nt.nodes['Material Output']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.6; nz.inputs['Detail'].default_value = 2
    m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY_ADD'; m1.inputs[1].default_value = 1.4   # 노이즈*1.4 + y
    nt.links.new(nz.outputs['Fac'], m1.inputs[0]); nt.links.new(sep.outputs['Y'], m1.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); e0, e1 = ramp.color_ramp.elements
    e0.position = 0.0; e0.color = hexc('#8fe3f5'); e1.position = 1.0; e1.color = hexc('#2466b0')
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -4.0; mr.inputs['From Max'].default_value = 6.0
    nt.links.new(m1.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); nt.links.new(ramp.outputs['Color'], tr.inputs['Color'])
    gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = 0.08; gl.inputs['Color'].default_value = hexc('#ffffff')
    wv = nt.nodes.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 3.5; wv.inputs['Detail'].default_value = 5
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.05
    nt.links.new(wv.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], gl.inputs['Normal'])
    fr = nt.nodes.new('ShaderNodeLayerWeight'); fr.inputs['Blend'].default_value = 0.25; nt.links.new(bp.outputs['Normal'], fr.inputs['Normal'])
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(fr.outputs['Fresnel'], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    # 물 두 겹 (아래 판이 한 번 더 걸러 깊은 곳을 더 진하게)
    for z in (0.0, -0.5):
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, z)); o = bpy.context.object; o.data.materials.append(w)
        o.visible_shadow = False

if MODE == 'island':
    W = WIDTH; H = round(WIDTH * (Y1 - Y0) / (X1 - X0))
    camera(X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2, W, H)
    light_setup(); build_island(); cycles(SAMPLES, True)
else:
    W = WIDTH; H = round(WIDTH * 9 / 16)
    camera(16, 9, 0, 0, W, H)   # 화면 너비 = 16 단위
    light_setup(3.6); build_sea(); cycles(SAMPLES, False)
    sc.view_settings.exposure = -0.3
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('WROTE', OUT, W, H)
