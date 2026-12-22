# 클레이 문어 (SUMUS ISLAND 술래) — blender -b -P octopus.py -- out.png [front|back] [samples] [size]
import bpy, math, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/octo.png'
VIEW = argv[1] if len(argv) > 1 else 'front'
SAMPLES = int(argv[2]) if len(argv) > 2 else 96
SIZE = int(argv[3]) if len(argv) > 3 else 900
PHASE = float(argv[4]) if len(argv) > 4 else 0.0   # 다리 흔들기 (0~2π)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def hexc(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*lin, a)

def clay(name, color, sss=0.25, rough=0.62, bump=0.06, sheen=0.35, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexc(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.35)
    b.inputs['Subsurface Scale'].default_value = 0.12
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Sheen Roughness'].default_value = 0.6
    b.inputs['Coat Weight'].default_value = coat
    if bump > 0:  # 점토 손자국 결
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; n.inputs['Detail'].default_value = 6; n.inputs['Roughness'].default_value = 0.55
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.02
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def smooth(o, lvl=2):
    o.modifiers.new('s', 'SUBSURF').levels = lvl; o.modifiers['s'].render_levels = lvl
    for p in o.data.polygons: p.use_smooth = True

def ball(name, loc, scale, mat, rot=(0, 0, 0), lvl=2):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(mat); smooth(o, lvl); return o

def tube(name, pts, r0, r1, mat, res=24):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 8; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = r0 + (r1 - r0) * (i / (len(pts) - 1))
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); o.data.materials.append(mat); return o

PINK, PINK_D = '#ff7f9d', '#f06a8a'
body = clay('body', PINK, sss=0.3)
dots = clay('dots', '#ffb6c7', sss=0.2, bump=0.03)
ink = clay('ink', '#2b2129', sss=0, rough=0.25, bump=0, sheen=0, coat=0.6)
white = clay('white', '#fffaf3', sss=0.15, bump=0.03)
blue = clay('blue', '#7fd3f7', sss=0.15, bump=0.03)
blush = clay('blush', '#ff6f8f', sss=0.1, bump=0, sheen=0.1)
eyeshine = bpy.data.materials.new('shine'); eyeshine.use_nodes = True
es = eyeshine.node_tree; es.nodes.remove(es.nodes['Principled BSDF']); em = es.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 2.2
es.links.new(em.outputs[0], es.nodes['Material Output'].inputs[0])

# ── 머리 ──
HZ, HR = 1.55, 1.0
HZ += .04 * math.sin(PHASE * 2)
ball('head', (0, 0, HZ), (HR * 1.02, HR * 0.95, HR * 0.92), body, lvl=3)
# 머리 무늬(옅은 점)
for (a, z, s) in [(-35, 2.15, .16), (20, 2.3, .12), (48, 1.95, .1), (-60, 1.8, .09), (150, 2.1, .15), (200, 1.9, .12), (110, 2.25, .1)]:
    th = math.radians(a - 90); d = Vector((math.cos(th), math.sin(th), (z - HZ) / HR)).normalized()
    p = Vector((0, 0, HZ)) + Vector((d.x * HR * 1.02, d.y * HR * .95, d.z * HR * .92)) * .985
    o = ball('dot', p, (s, s, s * .35), dots); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)

# ── 다리 8개 (끝이 동그랗게 말림) ──
for i in range(8):
    a = math.radians(-90 + (i + .5) * 45); c, s = math.cos(a), math.sin(a)
    def P(r, z): return Vector((c * r, s * r, z))
    curl = 1 if i % 2 else -1
    side = Vector((-s, c, 0)) * 0.12 * curl
    wv = math.sin(PHASE + i * 1.3)
    pts = [P(.35, 1.05), P(.85, .55), P(1.25, .2 + .05 * wv), P(1.6, .22 + .14 * wv) + side * (1 + .5 * wv), P(1.72 + .05 * wv, .42 + .22 * wv) + side * (1.6 + .8 * wv)]
    tube('leg', pts, .34, .13, body)
    # 빨판 (다리 윗면 대신 앞쪽에 점 3개)
    for k, (r, z) in enumerate([(.95, .5), (1.2, .3), (1.42, .24)]):
        ball('sucker', P(r, z + .2), (.07, .07, .03), dots, lvl=1)

# ── 얼굴 ──
def on_head(ax, az, inset=.99):
    d = Vector((ax, -1, az)).normalized()
    return Vector((0, 0, HZ)) + Vector((d.x * HR * 1.02, d.y * HR * .95, d.z * HR * .92)) * inset, d
if VIEW == 'front':
    for k in (-1, 1):
        p, d = on_head(k * .3, -.02, .985)
        e = ball('eye', p, (.1, .07, .13), ink); e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = Vector((0, -1, 0)).rotation_difference(d)
        h = ball('shine', p + Vector((k * .0 + .03, -.07, .06)), (.03, .02, .03), eyeshine, lvl=1)
        p2, d2 = on_head(k * .52, -.2, .99)
        bl = ball('blush', p2, (.13, .04, .08), blush); bl.rotation_mode = 'QUATERNION'; bl.rotation_quaternion = Vector((0, -1, 0)).rotation_difference(d2)
    # 입 (작은 웃음)
    m0, _ = on_head(-.1, -.2, 1.0); m1, _ = on_head(0, -.29, 1.01); m2, _ = on_head(.1, -.2, 1.0)
    tube('mouth', [m0, m1, m2], .028, .028, ink, res=12)

# ── 세일러 모자 ──
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.5, depth=.34, location=(0, .05, HZ + HR * .92 + .13))
cap = bpy.context.object; cap.data.materials.append(white); cap.rotation_euler = (math.radians(-8), math.radians(6), 0)
bv = cap.modifiers.new('b', 'BEVEL'); bv.width = .09; bv.segments = 6
for p in cap.data.polygons: p.use_smooth = True
bpy.ops.mesh.primitive_torus_add(major_radius=.5, minor_radius=.065, location=(0, .05, HZ + HR * .92 + .0))
band = bpy.context.object; band.data.materials.append(blue); band.rotation_euler = cap.rotation_euler
for p in band.data.polygons: p.use_smooth = True

# ── 바닥 (그림자만) ──
# 바닥 그림자는 게임 화면이 직접 그림(캐릭터와 같게)

# ── 조명 ──
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = hexc('#fff2f6'); bg.inputs['Strength'].default_value = .5
def area(loc, energy, size, color='#ffffff'):
    L = bpy.data.lights.new('L', 'AREA'); L.energy = energy; L.size = size; L.color = hexc(color)[:3]
    o = bpy.data.objects.new('L', L); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.3)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-4.5, -6, 7), 1400, 6)                 # 큰 부드러운 주광
area((5, -4, 2.5), 350, 5, '#fff1e0')        # 오른쪽 보조광
area((2, 6, 5), 900, 4, '#ffe6f0')           # 뒤쪽 가장자리 빛

# ── 카메라 ──
cam = bpy.data.cameras.new('c'); cam.lens = 85
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
ang = 0 if VIEW == 'front' else math.pi
dist = 10.5
co.location = (math.sin(ang) * dist, -math.cos(ang) * dist, 3.6)
co.rotation_euler = (Vector((0, 0, 1.25)) - co.location).to_track_quat('-Z', 'Y').to_euler()

r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = True; sc.cycles.max_bounces = 6
r.film_transparent = True; r.resolution_x = r.resolution_y = SIZE; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = -0.1
r.filepath = OUT
bpy.ops.render.render(write_still=True)
print('DONE', OUT)
