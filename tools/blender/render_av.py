# three.js 클레이 캐릭터(glb)를 블렌더 Cycles 로 렌더
# blender -b -P render_av.py -- in.glb out.png [mode=full|body|items] [samples] [size] [frame.glb]
#   full : 전부 / body : ITEM_ 숨김 / items : BODY_ 는 holdout(가리기만, 안 보임) → 몸 그림 위에 겹치는 아이템 층
import bpy, sys, math
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = a[0], a[1]
MODE = a[2] if len(a) > 2 else 'full'
SAMPLES = int(a[3]) if len(a) > 3 else 96
SIZE = int(a[4]) if len(a) > 4 else 700
FRAME = a[5] if len(a) > 5 else GLB

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def bbox_of(objs):
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    return lo, hi

# 틀(카메라 위치)은 가장 큰 모델 기준으로 고정 → 층끼리 정확히 겹침
bpy.ops.import_scene.gltf(filepath=FRAME)
fl, fh = bbox_of([o for o in sc.objects if o.type == 'MESH'])
for o in list(sc.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in sc.objects if o.type == 'MESH']

def is_item(o):
    p = o
    while p:
        if p.name.startswith('ITEM_') or p.get('item'): return True
        p = p.parent
    return False

# ── 재질: 점토 느낌으로 (색은 그대로, 빛 스며듦 + 결 + 부드러운 광택) ──
done = set()
for o in meshes:
    for slot in o.material_slots:
        m = slot.material
        if not m or m.name in done or not m.use_nodes: continue
        done.add(m.name)
        nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        tex = b.inputs['Base Color'].is_linked
        col = b.inputs['Base Color'].default_value
        dark = (col[0] + col[1] + col[2]) < 0.12 and not tex
        rough = b.inputs['Roughness'].default_value
        if dark:   # 눈·입 같은 먹색: 살짝 윤기
            b.inputs['Roughness'].default_value = 0.3; b.inputs['Coat Weight'].default_value = 0.4
            continue
        if rough < 0.35: continue   # 유리·금속·광택 아이템은 그대로
        b.inputs['Roughness'].default_value = 0.6
        b.inputs['Subsurface Weight'].default_value = 0.25
        b.inputs['Subsurface Radius'].default_value = (1.0, 0.5, 0.4)
        b.inputs['Subsurface Scale'].default_value = 0.03
        b.inputs['Sheen Weight'].default_value = 0.3; b.inputs['Sheen Roughness'].default_value = 0.6
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 40; n.inputs['Detail'].default_value = 5
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.05; bp.inputs['Distance'].default_value = 0.005
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
for o in meshes:
    for p in o.data.polygons: p.use_smooth = True

# ── 층 나누기 ──
for o in meshes:
    it = is_item(o)
    if MODE == 'body' and it: o.hide_render = True
    if MODE == 'items' and not it: o.is_holdout = True

# ── 조명 (문어와 같게) ──
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (1, .88, .91, 1); bg.inputs['Strength'].default_value = .5
c = (fl + fh) / 2; ext = max(fh.x - fl.x, fh.z - fl.z)
def area(d, energy, size, color=(1, 1, 1)):
    L = bpy.data.lights.new('L', 'AREA'); L.energy = energy * ext * ext / 4; L.size = size * ext / 2; L.color = color
    o = bpy.data.objects.new('L', L); sc.collection.objects.link(o); o.location = c + Vector(d) * ext / 2
    o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()
area((-4.5, -6, 7), 1400, 6)
area((5, -4, 2.5), 350, 5, (1, .94, .88))
area((2, 6, 5), 900, 4, (1, .9, .94))

# ── 카메라 (three.js 그림과 같은 각도: 화각 24°, 살짝 위에서) ──
cam = bpy.data.cameras.new('c'); cam.lens = 85
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
e = ext * .62 + .08; dist = e / math.tan(math.radians(12))
co.location = (c.x, c.y - dist, c.z + dist * .18)
co.rotation_euler = (c - co.location).to_track_quat('-Z', 'Y').to_euler()

r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
sc.cycles.max_bounces = 6; r.film_transparent = True; r.resolution_x = r.resolution_y = SIZE
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -0.1
r.filepath = OUT
bpy.ops.render.render(write_still=True)
print('DONE', OUT, [o.name for o in meshes if is_item(o)][:6])
