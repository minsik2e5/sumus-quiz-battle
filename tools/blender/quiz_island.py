# 퀴즈쇼 섬 (PART 1) — Blender Cycles 로 고화질 굽기
#   blender -b -P quiz_island.py -- island <out.png> [samples] [width]   섬 한 장 (투명 바탕, 물속 모래톱은 멀어질수록 투명)
#   blender -b -P quiz_island.py -- sea    <out.png> [samples] [width]   바다 배경 (화면 전체, 1920×1080 기준)
#   블렌더가 없으면: pip install bpy pillow numpy → python quiz_island.py -- island out.png
#   환경변수 SUMUS_FONT = 표지판·모래 글씨에 쓸 .ttf (public/clay/fonts/Cafe24Ssurround.woff2 를 fonttools 로 푼 것). 없으면 기본 글꼴
#   PNG → webp: tools/blender/png2webp.py (public/img/quiz/island.webp · sea.webp)
# 구성: 반지름 1 원판 = 캐릭터가 다니는 모래밭(소품 없음, 잔물결·발자국·모래 그림만). 그 바깥 낮은 모래톱(물가 RW(a)) 에만 풀·꽃·상자·표지판·파라솔.
#
# 게임 화면과 똑같은 정사영 카메라: 내려다보는 각 e = asin(0.52) (섬 윗면 타원 비율 0.52).
# 세계 단위: 섬 윗면 = 반지름 1 원판, 높이 0. 게임 좌표 (x, y)  (y + = 화면 아래 = 앞) → 블렌더 (x, -y, 0).
# 섬 그림 틀: 가로 X0..X1, 세로 Y0..Y1 (섬 반지름 단위, 화면 아래 +).  public/common.js 의 QB 에 같은 값을 적는다.
import bpy, math, os, sys, random, tempfile
from mathutils import Vector, Euler, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MODE = 'lib' if __name__ != '__main__' else argv[0] if argv else 'island'   # lib = phone_bg.py 가 도우미 함수만 빌려 씀
OUT = argv[1] if len(argv) > 1 else '/tmp/quiz_' + MODE + '.png'
SAMPLES = int(argv[2]) if len(argv) > 2 else 128
WIDTH = int(argv[3]) if len(argv) > 3 else (2640 if MODE == 'island' else 1920)
FONT = os.environ.get('SUMUS_FONT') or None
TMP = tempfile.gettempdir()

RATIO = 0.52
E = math.asin(RATIO)
X0, X1, Y0, Y1 = -1.76, 1.76, -0.98, 0.94   # 섬 그림 틀 (화면 단위 = 섬 반지름). public/common.js QB 와 같은 값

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

_SPH = {}
def ball(loc, scale, mat, rot=(0, 0, 0), lvl=2, seg=32):
    """공 (메시는 나눠 쓰고 물체만 새로 — 소품이 수백 개라 bpy.ops 로 만들면 준비가 느림)"""
    if seg not in _SPH:
        import bmesh
        me = bpy.data.meshes.new('sph%d' % seg); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        me.materials.append(None); _SPH[seg] = me
    o = bpy.data.objects.new('ball', _SPH[seg]); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; o.scale = scale
    o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat
    if lvl: m = o.modifiers.new('s', 'SUBSURF'); m.levels = 0; m.render_levels = lvl
    return o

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
    c.use_denoising = True
    try: c.denoiser = 'OPENIMAGEDENOISE'
    except Exception: c.use_denoising = False
    try: c.max_bounces = 8; c.transmission_bounces = 8; c.glossy_bounces = 4; c.diffuse_bounces = 4
    except Exception: pass
    c.filter_width = 1.2
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.view_settings.view_transform = 'Standard'   # 파스텔 색을 그대로 (AgX·Filmic 은 색이 바래 보임)
    sc.view_settings.look = 'None'; sc.view_settings.exposure = -0.35; sc.view_settings.gamma = 1.0

def palm(x, y, h, lean, bark, barkD, leafA, leafB, nut):
    base = at(x, y, -.01)
    f = lambda u: base + Vector((lean * (0.05 * math.sin(u * math.pi) + 0.24 * u * u) * h, 0, u * h))
    n = 9
    for i in range(n):     # 줄기: 위가 살짝 벌어진 마디를 쌓음
        a, b = f(i / n), f((i + 1.12) / n); d = b - a; r = (0.058 - 0.024 * i / n) * h
        o = cyl((a + b) / 2, r * .86, d.length, bark if i % 2 else barkD, r2=r * 1.12, verts=28); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        m = o.modifiers.new('b', 'BEVEL'); m.width = r * .22; m.segments = 3; m.limit_method = 'ANGLE'
    top = f(1.0)
    for i in range(9):     # 잎: 뿌리에서 솟았다가 끝이 처짐, 가운데 골
        a = i / 9 * math.tau + .35; L = (.50 + (i % 2) * .08) * h; M = leafA if i % 2 else leafB; d = Vector((math.cos(a), math.sin(a), 0)); sd = Vector((-d.y, d.x, 0))
        vs, fs, K = [], [], 12
        for k in range(K + 1):
            u = k / K; c = top + d * L * (u * .98) + Vector((0, 0, h * (.03 + .20 * u - .40 * u * u))); w = h * .098 * (math.sin(math.pi * min(1, u * .93 + .07)) ** .75)
            for j in range(-2, 3): vs.append(tuple(c + sd * w * j / 2 + Vector((0, 0, -abs(j) * w * .16))))
        for k in range(K):
            for j in range(4): q = k * 5 + j; fs.append((q, q + 1, q + 6, q + 5))
        me = bpy.data.meshes.new('leaf'); me.from_pydata(vs, [], fs); o = bpy.data.objects.new('leaf', me); sc.collection.objects.link(o); o.data.materials.append(M)
        t = o.modifiers.new('t', 'SOLIDIFY'); t.thickness = h * .030; t.offset = 0; smooth(o, 2)
    ball(top + Vector((0, 0, .02 * h)), (.055 * h, .055 * h, .05 * h), leafA, lvl=1, seg=16)
    for i in range(3):
        a = i * 2.1 - 1.9; ball(top + Vector((math.cos(a) * .055 * h, math.sin(a) * .055 * h, -.035 * h)), (.044 * h,) * 3, nut, lvl=1, seg=16)

# ════════ 섬 모양 (게임 좌표: x 오른쪽 +, y 화면 아래 +, 캐릭터가 다니는 곳 = 반지름 1 원판, 높이 0) ════════
# 물가 반지름 RW(a), a = atan2(y, x). public/common.js 의 QB.shore 와 **같은 식** (움직이는 파도 거품이 이 선을 따라감)
ZW = -0.100                       # 물 높이
def _g(a, c, w):
    d = (a - c + math.pi) % math.tau - math.pi
    return math.exp(-(d / w) ** 2)
LOBES = ((-2.62, 0.30, 0.19), (-0.47, 0.30, 0.18), (2.58, 0.24, 0.075), (0.60, 0.24, 0.07))   # (방향, 너비, 튀어나온 정도): 뒤 왼쪽·뒤 오른쪽 화단, 앞 양옆 작은 화단
def RW(a):
    return 1.125 + 0.016 * math.sin(3 * a + 0.6) + 0.011 * math.sin(5 * a + 2.1) + sum(k * _g(a, c, w) for c, w, k in LOBES)
def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def ground_z(x, y):
    """모래 높이 (게임 좌표)"""
    r = math.hypot(x, y); a = math.atan2(y, x); rw = RW(a)
    lobe = sum(_g(a, c, w) * (k / 0.19) for c, w, k in LOBES)
    z1 = -0.074 + 0.044 * min(1, lobe)                       # 원판 바로 바깥 낮은 모래톱
    edge = 1.0 + 0.012
    if r <= edge: return 0.010 * math.exp(-((r - 0.985) / 0.022) ** 2)      # 가장자리 둔덕
    if r <= 1.05: return z1 + (0.010 * math.exp(-((r - 0.985) / 0.022) ** 2) - z1) * (1 - smoothstep(edge, 1.05, r))
    if r <= rw: return z1 + (ZW - z1) * ((r - 1.05) / (rw - 1.05)) ** 1.8
    return ZW - (r - rw) * 0.42

def sand_maps(path, N=2400):
    """모래 무늬 그림 (R = 높이, G = 진하기): 바람 잔물결 · 발자국 길 · 막대기로 그린 그림. 게임 좌표 [-1.2, 1.2]²"""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    rs = np.random.RandomState(5); S = N / 2.4
    P = lambda x, y: ((x + 1.2) * S, (y + 1.2) * S)
    def noise(n, seed):
        r = np.random.RandomState(seed).rand(n, n) * 255
        return np.asarray(Image.fromarray(r.astype('uint8')).resize((N, N), Image.BICUBIC), dtype='float32') / 255
    yy, xx = np.mgrid[0:N, 0:N] / S - 1.2
    n1, n2, n3 = noise(7, 1), noise(16, 2), noise(5, 3)
    # 바람 잔물결: 비스듬한 물결 줄, 군데군데만
    ph = (yy * 1.0 + xx * 0.22) * 15 + n1 * 3.2 + n2 * 0.7
    rip = np.sin(ph * 2 * np.pi); rip = np.sign(rip) * np.abs(rip) ** 0.8
    mask = np.clip((n3 * 0.6 + n2 * 0.4 - 0.40) * 4.2, 0, 1); rr = np.hypot(xx, yy)
    h = rip * mask * 0.34
    # 파낸 자국 (발자국 · 그림)
    dig = Image.new('L', (N, N), 0); d = ImageDraw.Draw(dig)
    def print_at(x, y, a, side):
        nx, ny = -math.sin(a) * side * 0.019, math.cos(a) * side * 0.019
        L, Wd = 0.0195, 0.0135; pts = []
        for i in range(28):
            t = i / 28 * math.tau; u, v = math.cos(t) * L, math.sin(t) * Wd * (1 + 0.18 * math.cos(t))
            pts.append(P(x + nx + u * math.cos(a) - v * math.sin(a), y + ny + u * math.sin(a) + v * math.cos(a)))
        d.polygon(pts, fill=255)
    def trail(p0, p1, p2, p3):
        pts = []
        for i in range(400):
            t = i / 399; q = 1 - t
            pts.append((q**3 * p0[0] + 3*q*q*t * p1[0] + 3*q*t*t * p2[0] + t**3 * p3[0], q**3 * p0[1] + 3*q*q*t * p1[1] + 3*q*t*t * p2[1] + t**3 * p3[1]))
        acc, last, side = 0, pts[0], 1
        for i, p in enumerate(pts[1:], 1):
            acc += math.hypot(p[0] - last[0], p[1] - last[1]); 
            if acc > 0.052:
                a = math.atan2(p[1] - last[1], p[0] - last[0]); print_at(p[0], p[1], a, side); side = -side; acc = 0
            last = p
    trail((-0.93, -0.12), (-0.5, 0.15), (-0.1, -0.05), (0.18, 0.12)); trail((0.18, 0.12), (0.4, 0.22), (0.62, 0.1), (0.95, 0.12))
    trail((-0.08, -0.93), (-0.12, -0.6), (0.14, -0.4), (0.02, -0.16)); trail((-0.72, 0.62), (-0.4, 0.75), (-0.25, 0.5), (-0.08, 0.16))
    trail((0.70, 0.62), (0.80, 0.45), (0.78, 0.2), (0.90, -0.05))
    w = max(2, int(0.011 * S))
    def line(pts, k=1.0):
        q = [P(*p) for p in pts]; d.line(q, fill=235, width=int(w * k), joint='curve')
        for p in (q[0], q[-1]): d.ellipse([p[0] - w * k / 2, p[1] - w * k / 2, p[0] + w * k / 2, p[1] + w * k / 2], fill=235)
    def star(cx, cy, r, rot=-math.pi / 2):
        line([(cx + math.cos(rot + i * math.pi / 5) * r * (1 if i % 2 == 0 else 0.45), cy + math.sin(rot + i * math.pi / 5) * r * (1 if i % 2 == 0 else 0.45)) for i in range(11)])
    circ = lambda cx, cy, r, a0=0, a1=math.tau, k=1.0: line([(cx + math.cos(a0 + (a1 - a0) * i / 60) * r, cy + math.sin(a0 + (a1 - a0) * i / 60) * r) for i in range(61)], k)
    # 가운데: 별 + 두 겹 동그라미 (모든 보기 수에서 정답 구역 사이에 남는 자리)
    star(0, 0.0, 0.082); circ(0, 0, 0.118, k=0.8)
    # 뒤 가운데: 웃는 해
    sx, sy = 0.30, -0.80
    circ(sx, sy, 0.058)
    for i in range(10): a = i / 10 * math.tau; line([(sx + math.cos(a) * 0.076, sy + math.sin(a) * 0.076), (sx + math.cos(a) * 0.102, sy + math.sin(a) * 0.102)], 0.8)
    circ(sx, sy + 0.004, 0.030, 0.35, math.pi - 0.35, 0.7)
    # 왼쪽 뒤: 물고기, 앞 가운데: SUMUS
    fx, fy = -0.30, -0.80
    line([(fx + math.cos(t) * 0.075, fy + math.sin(t) * 0.045) for t in [i / 40 * math.tau for i in range(41)]]); line([(fx + 0.072, fy), (fx + 0.125, fy - 0.045), (fx + 0.125, fy + 0.045), (fx + 0.072, fy)])
    d.ellipse([*P(fx - 0.045, fy - 0.015), *P(fx - 0.030, fy)], fill=235)
    if FONT:
        f = ImageFont.truetype(FONT, int(0.15 * S)); tx, ty = P(0, 0.875); d.text((tx, ty), 'SUMUS', font=f, anchor='mm', fill=235)
    soft = np.asarray(dig.filter(ImageFilter.GaussianBlur(S * 0.0022)), dtype='float32') / 255
    wide = np.asarray(dig.filter(ImageFilter.GaussianBlur(S * 0.0075)), dtype='float32') / 255
    rim = np.clip(wide - soft, 0, 1)                         # 파낸 둘레에 밀려 올라온 모래
    h = h * (1 - np.clip(wide * 2, 0, 1)) - soft * 1.0 + rim * 0.9
    dark = np.clip(0.5 - h * 0.5, 0, 1)
    fade = 1 - np.clip((rr - 0.97) / 0.03, 0, 1)
    h = h * fade; dark = 0.5 + (dark - 0.5) * fade
    img = np.zeros((N, N, 3), 'uint8'); img[..., 0] = np.clip(h * 0.4 + 0.5, 0, 1) * 255; img[..., 1] = dark * 255; img[..., 2] = np.clip(n1 * .5 + n2 * .5, 0, 1) * 255
    Image.fromarray(img).save(path)

def terrain():
    """모래 땅 전체 한 장 (원판 + 낮은 모래톱 + 물속 비탈). 물속은 멀어질수록 투명 → 바다 그림과 자연스럽게 이어짐"""
    NR, NA = 260, 480
    rs = [1.01 * (i / 90) for i in range(1, 91)] + [1.01 + 0.09 * (i / 90) for i in range(1, 91)] + [1.10 + 0.82 * (i / 80) ** 1.2 for i in range(1, 81)]
    NR = len(rs); verts = [(0, 0, 0)]; dep = [0.0]; wet = [0.0]; uv = [(0.5, 0.5)]
    for r in rs:
        for j in range(NA):
            a = j / NA * math.tau; x, y = r * math.cos(a), r * math.sin(a); rw = RW(a)
            verts.append((x, -y, ground_z(x, y)))
            dep.append(max(0.0, (r - rw) / 0.44)); wet.append(smoothstep(-0.055, 0.01, r - rw)); uv.append(((x + 1.2) / 2.4, 1 - (y + 1.2) / 2.4))
    faces = [(0, 1 + (j + 1) % NA, 1 + j) for j in range(NA)]
    for i in range(NR - 1):
        for j in range(NA):
            p, q = 1 + i * NA + j, 1 + i * NA + (j + 1) % NA; faces.append((p, q, q + NA, p + NA))
    me = bpy.data.meshes.new('land'); me.from_pydata(verts, [], faces); me.update()
    for n, v in (('dep', dep), ('wet', wet)):
        at = me.attributes.new(n, 'FLOAT', 'POINT'); at.data.foreach_set('value', v)
    l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', [c for lp in me.loops for c in uv[lp.vertex_index]])
    o = bpy.data.objects.new('land', me); sc.collection.objects.link(o)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if me.polygons[0].normal.z < 0: me.flip_normals()
    for p in me.polygons: p.use_smooth = True
    # 재질
    m = bpy.data.materials.new('sand'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; N = nt.nodes.new; K = nt.links.new
    b.inputs['Roughness'].default_value = 0.9; b.inputs['Sheen Weight'].default_value = 0.35; b.inputs['Sheen Roughness'].default_value = 0.5
    path = os.path.join(TMP, 'sand_maps.png'); sand_maps(path)
    im = N('ShaderNodeTexImage'); im.image = bpy.data.images.load(path); im.image.colorspace_settings.name = 'Non-Color'; im.extension = 'EXTEND'
    sp = N('ShaderNodeSeparateColor'); K(im.outputs['Color'], sp.inputs['Color'])
    def mixc(fac, A, B):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.clamp_factor = True
        for s, v in ((0, fac), (6, A), (7, B)):
            if hasattr(v, 'links'): K(v, x.inputs[s])
            else: x.inputs[s].default_value = v
        return x.outputs[2]
    def rng(sock, a, b2, c=0.0, d=1.0):
        x = N('ShaderNodeMapRange'); K(sock, x.inputs['Value'])
        for k, v in (('From Min', a), ('From Max', b2), ('To Min', c), ('To Max', d)): x.inputs[k].default_value = v
        return x.outputs['Result']
    attr = lambda n: (lambda a: (setattr(a, 'attribute_name', n), a.outputs['Fac'])[1])(N('ShaderNodeAttribute'))
    base = mixc(rng(sp.outputs['Blue'], 0.3, 0.75), hexc('#f9e2b2'), hexc('#efcd90'))        # 큰 얼룩
    base = mixc(rng(sp.outputs['Green'], 0.5, 1.0, 0, 0.62), base, hexc('#cf9a58'))          # 패인 곳은 진하게
    base = mixc(rng(sp.outputs['Green'], 0.5, 0.2, 0, 0.55), base, hexc('#fff4da'))          # 솟은 곳은 밝게
    base = mixc(attr('wet'), base, hexc('#d8ab6c'))                                            # 젖은 모래
    base = mixc(rng(attr('dep'), 0.0, 0.14, 0, 0.92), base, hexc('#9df3e2'))                  # 물속 = 옥빛
    K(base, b.inputs['Base Color'])
    gr = N('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 330; gr.inputs['Detail'].default_value = 2
    ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 0.10; K(gr.outputs['Fac'], ad.inputs[0]); K(sp.outputs['Red'], ad.inputs[2])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.85; bp.inputs['Distance'].default_value = 0.012; K(ad.outputs[0], bp.inputs['Height']); K(bp.outputs['Normal'], b.inputs['Normal'])
    tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); out = nt.nodes['Material Output']
    # 물속 투명도: 물가를 넘자마자 대부분 투명 (파도 거품은 이 그림 '뒤'에 그려서 소품·나무를 안 덮음), 옅은 옥빛 비탈만 조금 남김
    fa = N('ShaderNodeValToRGB'); e = fa.color_ramp.elements; K(attr('dep'), fa.inputs['Fac'])
    e[0].position = 0.0; e[0].color = (0, 0, 0, 1); e[1].position = 0.9; e[1].color = (1, 1, 1, 1); q = e.new(0.035); q.color = (.72, .72, .72, 1); q = e.new(0.35); q.color = (.86, .86, .86, 1)
    K(fa.outputs['Color'], mx.inputs[0]); K(b.outputs[0], mx.inputs[1]); K(tr.outputs[0], mx.inputs[2]); K(mx.outputs[0], out.inputs['Surface'])
    o.data.materials.append(m); return o

# ── 소품 (전부 반지름 1 바깥 모래톱 위: 캐릭터가 다니는 곳을 가리지 않음) ──
def at(x, y, dz=0.0): return G(x, y, ground_z(x, y) + dz)
def bush(x, y, s, mats, flowers=None):
    for j, (dx, dy, dz, r) in enumerate(((0, 0, .5, 1.0), (-.85, .12, .30, .72), (.85, .10, .32, .76), (-.35, .45, .25, .62), (.42, .48, .24, .60), (.1, -.5, .45, .8))):
        p = at(x, y) + Vector((dx * s, -dy * s, dz * s)); r *= s * .62
        ball(p, (r, r * .95, r * .86), mats[j % len(mats)], lvl=1, seg=24)
    if flowers:
        for j in range(5):
            a = j * 1.25 + x * 7; p = at(x, y) + Vector((math.cos(a) * s * .62, -abs(math.sin(a)) * s * .55 - .012, s * (.55 + .32 * math.sin(a * 1.7))))
            blossom(p, s * .17, flowers[j % len(flowers)], face=True)
def blossom(p, r, mat, face=False, center=None):
    """꽃 한 송이 (꽃잎 5 + 노란 가운데). face: 카메라 쪽을 봄"""
    n = Vector((0, -math.cos(E) * .75, math.sin(E) + .35)).normalized() if face else Vector((0, -.25, 1)).normalized()
    q = n.to_track_quat('Z', 'Y')
    for i in range(5):
        a = i / 5 * math.tau; off = q @ Vector((math.cos(a) * r * .62, math.sin(a) * r * .62, 0))
        o = ball(p + off, (r * .50, r * .42, r * .20), mat, rot=(q @ Euler((0, 0, a)).to_quaternion()).to_euler(), lvl=1, seg=14)
    ball(p + q @ Vector((0, 0, r * .12)), (r * .30,) * 3, MATS['yolk'] if center is None else center, lvl=1, seg=14)
def flower(x, y, h, r, mat):
    b = at(x, y); t = b + Vector((.006, 0, h)); tube([b, b.lerp(t, .5) + Vector((.004, 0, 0)), t], .0035, .003, MATS['stem'], res=6)
    ball(b + Vector((.010, -.004, h * .45)), (.012, .005, .004), MATS['stem'], rot=(0, -.6, .3), lvl=1, seg=12)
    blossom(t, r, mat, face=True)
def tuft(x, y, s, mat, n=7):
    """풀 한 포기: 끝이 휘는 잎"""
    b = at(x, y)
    for i in range(n):
        a = i / n * math.tau + x * 9; k = .55 + .45 * ((i * 37) % 10) / 10; d = Vector((math.cos(a), math.sin(a) * .8, 0))
        tube([b + d * s * .10, b + d * s * .28 * k + Vector((0, 0, s * .62 * k)), b + d * s * .72 * k + Vector((0, 0, s * .86 * k))], s * .085, s * .018, mat, res=8)
def turf(x, y, rx, ry, mat, seed=0):
    """잔디 방석 (둥글둥글한 낮은 덩어리)"""
    for i in range(9):
        a = i / 8 * math.tau; k = 0 if i == 8 else .62
        px, py = x + math.cos(a) * rx * k, y + math.sin(a) * ry * k; r = .62 + .12 * math.sin(i * 2.3 + seed)
        ball(at(px, py, -.006), (rx * r, ry * r, .021), mat, lvl=1, seg=28)
def planks_box(c, s, yaw, mats, lid=None):
    """나무 상자: 널빤지 + 모서리 띠"""
    wood, woodD = mats; R = Euler((0, 0, yaw)).to_matrix()
    def bx(off, dim, mat, bev=.006, rz=0):
        bpy.ops.mesh.primitive_cube_add(size=1, location=c + R @ Vector(off), rotation=(0, rz, yaw)); o = bpy.context.object; o.scale = dim; o.data.materials.append(mat)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 4
        for p in o.data.polygons: p.use_smooth = True
        return o
    h = s / 2
    bx((0, 0, h), (s * .95, s * .95, s * .96), woodD, .004)
    for i in range(4):
        z = s * (.125 + .25 * i)
        for sd in (-1, 1): bx((0, sd * h * .97, z), (s * .98, s * .05, s * .225), wood); bx((sd * h * .97, 0, z), (s * .05, s * .98, s * .225), wood)
    for i in range(4): bx((s * (-.375 + .25 * i), 0, s * .985), (s * .225, s * .98, s * .05), wood)
    for sx in (-1, 1):
        for sy in (-1, 1): bx((sx * h * .93, sy * h * .93, h), (s * .16, s * .16, s * 1.03), woodD, .01)
    L = s * 1.15; bx((0, -h * 1.03, h), (L * .98, s * .05, s * .13), woodD, .006, math.pi / 4)   # 앞면 대각선 띠
    return bx
def signpost(x, y, h, mats, boards):
    wood, woodD, ink = mats; b = at(x, y); cyl(b + Vector((0, 0, h / 2)), .017, h, woodD, r2=.014, verts=24); ball(b + Vector((0, 0, h)), (.019, .019, .014), woodD, lvl=1, seg=16)
    for (z, txt, col, yaw, dr) in boards:   # 화살표 널빤지 + 글자
        w, t, hh = .118, .012, .036; v = [(-w, -hh), (w * .78, -hh), (w * 1.12, 0), (w * .78, hh), (-w, hh)]
        if dr < 0: v = [(-p, q) for p, q in v][::-1]
        me = bpy.data.meshes.new('s'); n = len(v)
        me.from_pydata([(p, -t, q) for p, q in v] + [(p, t, q) for p, q in v], [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)])
        o = bpy.data.objects.new('s', me); sc.collection.objects.link(o); o.location = b + Vector((0, -.024, z)); o.rotation_euler = (-.12, 0, yaw); o.data.materials.append(col)
        m = o.modifiers.new('b', 'BEVEL'); m.width = .008; m.segments = 5
        for p in o.data.polygons: p.use_smooth = True
        cu = bpy.data.curves.new('tx', 'FONT'); cu.body = txt; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = .062; cu.extrude = .0035; cu.bevel_depth = .0012
        if FONT: cu.font = bpy.data.fonts.load(FONT)
        to = bpy.data.objects.new('tx', cu); sc.collection.objects.link(to); to.data.materials.append(ink)
        to.matrix_world = Matrix.Translation(o.location) @ o.rotation_euler.to_matrix().to_4x4() @ Matrix.Translation((0, -t - .003, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
def parasol(x, y, h, r, cols, pole, lean):
    b = at(x, y); top = b + Vector((lean * h * .28, 0, h)); tube([b, b.lerp(top, .5), top], .010, .009, pole, res=4)
    ax = (top - b).normalized(); q = ax.to_track_quat('Z', 'Y'); n = 8; seg = 10; rings = 14
    for k in range(n):
        vs, fs = [], []
        for i in range(rings + 1):
            u = i / rings; ph = u * 1.12; rr = r * math.sin(ph) / math.sin(1.12); zz = r * .62 * (math.cos(ph) - 1)
            for j in range(seg + 1):
                a = (k + j / seg) / n * math.tau; sag = 1 - .06 * u * u * math.sin(j / seg * math.pi) * 1.0
                vs.append(tuple(top + q @ Vector((rr * math.cos(a) * sag, rr * math.sin(a) * sag, zz + .02))))
        for i in range(rings):
            for j in range(seg): p = i * (seg + 1) + j; fs.append((p, p + 1, p + seg + 2, p + seg + 1))
        me = bpy.data.meshes.new('u'); me.from_pydata(vs, [], fs); o = bpy.data.objects.new('u', me); sc.collection.objects.link(o); o.data.materials.append(cols[k % len(cols)])
        m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .010; m.offset = 0; o.modifiers.new('s', 'SUBSURF').render_levels = 1
        for p in o.data.polygons: p.use_smooth = True
    ball(top + ax * .026, (.017,) * 3, cols[0], lvl=1, seg=16)
def ring_buoy(p, r, rot, a, b):
    for k in range(8):
        n = 12; cu = bpy.data.curves.new('r', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * .30; cu.bevel_resolution = 8; cu.use_fill_caps = False
        s = cu.splines.new('POLY'); s.points.add(n)
        for i in range(n + 1): t = (k + i / n) / 8 * math.tau; s.points[i].co = (math.cos(t) * r, math.sin(t) * r, 0, 1)
        o = bpy.data.objects.new('r', cu); sc.collection.objects.link(o); o.data.materials.append(a if k % 2 else b); o.location = p; o.rotation_euler = rot
def beach_ball(p, r, cols):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=p, rotation=(.7, .35, .2)); o = bpy.context.object
    for c in cols: o.data.materials.append(c)
    for q in o.data.polygons:
        c = q.center; q.material_index = len(cols) - 1 if abs(c.z) > r * .93 else int(((math.atan2(c.y, c.x) / math.tau) % 1) * 6) % (len(cols) - 1); q.use_smooth = True
def starfish(x, y, s, mat, r=0.0):
    p = at(x, y, .004)
    for j in range(5):
        a = j / 5 * math.tau + r; ball(p + Vector((math.cos(a) * .55 * s, math.sin(a) * .55 * s, 0)), (.62 * s, .27 * s, .22 * s), mat, rot=(0, 0, a), lvl=1, seg=14)
    ball(p, (.42 * s, .42 * s, .28 * s), mat, lvl=1, seg=14)
def shell(x, y, s, mat, r=0.0):
    p = at(x, y, .002)
    for j in range(7):
        a = (j - 3) * .27 + r; d = Vector((math.sin(a), math.cos(a), 0)); ball(p + d * s * .55, (s * .13, s * .55, s * .16), mat, rot=(.18, 0, -a), lvl=1, seg=12)
    ball(p - Vector((math.sin(r), math.cos(r), 0)) * s * .05, (s * .22, s * .16, s * .14), mat, lvl=1, seg=12)
def rock(x, y, k, A, B):
    ball(at(x, y, .02 * k), (.062 * k, .052 * k, .044 * k), A, lvl=1, seg=24, rot=(0, .1, x * 3)); ball(at(x - .03 * k, y + .02 * k, .012 * k), (.036 * k, .032 * k, .026 * k), B, lvl=1, seg=20)

MATS = {}
def build_island():
    grassA = clay('grassA', '#a6e47e', sss=.25, bump=.10, bscale=60); grassB = clay('grassB', '#7fd36a', sss=.25, bump=.10, bscale=60)
    leaf = [clay('l%d' % i, c, sss=.25, rough=.55, bump=.05, bscale=20) for i, c in enumerate(('#74d06a', '#5cc068', '#8edb78'))]
    bark = clay('bark', '#c2905a', sss=.1, rough=.7, bump=.15, bscale=40); barkD = clay('barkD', '#a87443', sss=.1, rough=.7, bump=.15)
    leafA = clay('leafA', '#63cb72', sss=.35, rough=.5, bump=.04); leafB = clay('leafB', '#4bb763', sss=.35, rough=.5, bump=.04); nut = clay('nut', '#8a6036', sss=.05)
    wood = clay('wood', '#e0b077', sss=.08, rough=.65, bump=.18, bscale=26); woodD = clay('woodD', '#bb8450', sss=.08, rough=.65, bump=.15, bscale=26)
    pink = clay('pink', '#ff8fb1', sss=.3, rough=.45, coat=.2); coral = clay('coral', '#ff7f7a', sss=.25, rough=.5, coat=.2); sky = clay('skyb', '#6db8ff', sss=.2, rough=.5, coat=.2)
    cream = clay('cream', '#fffaf0', sss=.25, rough=.5, coat=.15); lemon = clay('lemon', '#ffd45e', sss=.25, rough=.5, coat=.2); mint = clay('mint', '#58d8b6', sss=.2, rough=.5, coat=.2); lilac = clay('lilac', '#c3a4ff', sss=.25, rough=.5)
    rockA = clay('rockA', '#b9bfca', sss=.05, rough=.65, bump=.15, bscale=20); rockB = clay('rockB', '#d6dae2', sss=.05, rough=.65, bump=.12, bscale=20); ink = clay('ink', '#fffdf6', sss=.1, rough=.5, bump=0)
    MATS.update(yolk=clay('yolk', '#ffc93c', sss=.2, rough=.5), stem=clay('stem', '#5dbb5c', sss=.2, rough=.6))
    terrain()
    P2 = lambda a, r: (math.cos(a) * r, math.sin(a) * r)
    # ── 뒤 왼쪽 화단: 야자수 두 그루 + 상자 + 구명튜브 ──
    for a, r, rx, ry in ((-2.62, 1.16, .17, .15), (-2.36, 1.12, .12, .10), (-2.86, 1.13, .11, .11)): turf(*P2(a, r), rx, ry, grassA, r)
    palm(*P2(-2.60, 1.20), .40, -1, bark, barkD, leafA, leafB, nut); palm(*P2(-2.34, 1.13), .29, 1, bark, barkD, leafA, leafB, nut)
    bush(*P2(-2.50, 1.21), .058, leaf, (pink, cream)); bush(*P2(-2.72, 1.17), .046, leaf, (lemon,))
    x, y = P2(-2.93, 1.115); c = at(x, y, -.004); planks_box(c, .088, .35, (wood, woodD))
    x2, y2 = P2(-3.05, 1.095); planks_box(at(x2, y2, -.004), .060, -.3, (wood, woodD))
    ring_buoy(c + Vector((.012, -.062, .040)), .034, (1.25, 0, .3), coral, cream); 
    for a, r, m in ((-2.80, 1.09, pink), (-2.74, 1.075, cream), (-2.46, 1.09, lemon), (-2.20, 1.085, pink), (-2.12, 1.075, lilac)): flower(*P2(a, r), .040, .017, m)
    # ── 뒤 오른쪽 화단: 파라솔 + 표지판 + 야자수 ──
    for a, r, rx, ry in ((-.47, 1.15, .17, .14), (-.72, 1.11, .11, .10), (-.22, 1.12, .11, .10)): turf(*P2(a, r), rx, ry, grassA, r)
    palm(*P2(-.62, 1.17), .34, -1, bark, barkD, leafA, leafB, nut)
    parasol(*P2(-.35, 1.225), .245, .150, (coral, cream), cream, .35)
    signpost(*P2(-.20, 1.10), .175, (wood, woodD, ink), ((.140, 'QUIZ', coral, .10, 1), (.066, 'GO!', sky, -.12, -1)))
    bush(*P2(-.52, 1.20), .054, leaf, (cream, pink)); bush(*P2(-.80, 1.10), .042, leaf, (lemon,))
    beach_ball(at(*P2(.10, 1.105), .030), .034, (coral, cream, sky, cream, lemon, cream, cream))
    for a, r, m in ((-.60, 1.08, lemon), (-.54, 1.07, pink), (-.88, 1.075, cream), (-.96, 1.08, lilac), (-.30, 1.075, pink)): flower(*P2(a, r), .040, .017, m)
    # ── 앞 양옆 작은 화단: 낮은 것만 ──
    for a0, sgn in ((2.58, 1), (.60, -1)):
        turf(*P2(a0, 1.10), .105, .070, grassA, a0); turf(*P2(a0 + .20 * sgn, 1.085), .06, .042, grassB, a0)
        tuft(*P2(a0 + .10, 1.12), .052, leaf[1]); tuft(*P2(a0 - .08, 1.115), .046, leaf[0])
        for da, r, m in ((-.13, 1.085, pink), (.0, 1.08, lemon), (.16, 1.09, cream), (.05, 1.13, lilac), (-.05, 1.135, pink)): flower(*P2(a0 + da, r), .026, .016, m)
    # ── 둘레 띄엄띄엄: 풀 포기·바위·조개·불가사리 ──
    for a, r, s in ((-1.92, 1.075, .050), (-1.15, 1.075, .048), (-1.45, 1.08, .040), (.20, 1.075, .044), (3.02, 1.08, .044), (1.9, 1.075, .034), (1.15, 1.075, .034)): tuft(*P2(a, r), s, leaf[int(a * 7) % 3])
    for a, r, k in ((-1.72, 1.10, .85), (-1.60, 1.115, .5), (.28, 1.10, .9), (2.86, 1.105, 1.0), (.80, 1.155, .6), (2.2, 1.10, .55)): rock(*P2(a, r), k, rockA, rockB)
    starfish(*P2(1.32, 1.08), .026, coral, .4); starfish(*P2(2.05, 1.085), .022, lemon, 1.0); starfish(*P2(.02, 1.085), .022, lilac, .2)
    shell(*P2(1.72, 1.085), .034, pink, .5); shell(*P2(.98, 1.085), .032, cream, -.5); shell(*P2(2.33, 1.085), .028, cream, .9)

def build_sea():
    """밝은 에메랄드 얕은 바다 (화면 전체). 모래 바닥 위로 빛 그물이 어른거리고, 가장자리로 갈수록 조금 진한 청록"""
    m = bpy.data.materials.new('sea'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; N = nt.nodes.new; K = nt.links.new
    tc = N('ShaderNodeTexCoord')
    def mixc(fac, A, B, mode='MIX'):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        for s, v in ((0, fac), (6, A), (7, B)):
            if hasattr(v, 'links'): K(v, x.inputs[s])
            else: x.inputs[s].default_value = v
        return x.outputs[2]
    def rng(sock, a, b2, c=0.0, d=1.0, smooth=False):
        x = N('ShaderNodeMapRange'); K(sock, x.inputs['Value'])
        if smooth: x.interpolation_type = 'SMOOTHSTEP'
        for k, v in (('From Min', a), ('From Max', b2), ('To Min', c), ('To Max', d)): x.inputs[k].default_value = v
        return x.outputs['Result']
    # 화면 가운데에서 떨어진 거리 (타원) + 큰 얼룩
    mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 8.6, 1 / 9.2, 0); K(tc.outputs['Object'], mp.inputs[0])
    ln = N('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; K(mp.outputs[0], ln.inputs[0])
    nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .55; nz.inputs['Detail'].default_value = 3; K(tc.outputs['Object'], nz.inputs[0])
    ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .55; K(nz.outputs['Fac'], ad.inputs[0]); K(ln.outputs['Value'], ad.inputs[2])
    rp = N('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .45; e[0].color = hexc('#8fe9d6'); e[1].position = 1.0; e[1].color = hexc('#37b7cc')
    e2 = rp.color_ramp.elements.new(.72); e2.color = hexc('#5fd6d6'); K(rng(ad.outputs[0], 0, 1.35), rp.inputs['Fac'])
    # 빛 그물 (바닥에 비친 무늬): 보로노이 경계를 노이즈로 흔들어 부드럽게, 두 겹
    def caustic(scale, w):
        ns = N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = scale * .8; ns.inputs['Detail'].default_value = 2; K(tc.outputs['Object'], ns.inputs[0])
        va = N('ShaderNodeVectorMath'); va.operation = 'MULTIPLY_ADD'; va.inputs[1].default_value = (.9 / scale, .9 / scale, 0); K(ns.outputs['Color'], va.inputs[0]); K(tc.outputs['Object'], va.inputs[2])
        vo = N('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = scale; K(va.outputs[0], vo.inputs['Vector'])
        return rng(vo.outputs['Distance'], w, 0, 0, 1, True)
    col = mixc(rng(caustic(1.05, .20), 0, 1, 0, .17), rp.outputs['Color'], hexc('#e6fff6')); col = mixc(rng(caustic(2.2, .16), 0, 1, 0, .08), col, hexc('#f2fffb'))
    K(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .35; b.inputs['Specular IOR Level'].default_value = .5
    wv = N('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 2.6; wv.inputs['Detail'].default_value = 3; K(tc.outputs['Object'], wv.inputs[0])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .30; bp.inputs['Distance'].default_value = .10; K(wv.outputs['Fac'], bp.inputs['Height']); K(bp.outputs['Normal'], b.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (60, 60, 1); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)

if MODE == 'island':
    W = WIDTH; H = round(WIDTH * (Y1 - Y0) / (X1 - X0))
    camera(X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2, W, H)
    light_setup(); build_island(); cycles(SAMPLES, True)
elif MODE == 'sea':
    W = WIDTH; H = round(WIDTH * 9 / 16)
    camera(16, 9, 0, 0, W, H)   # 화면 너비 = 16 단위
    light_setup(3.0); build_sea(); cycles(SAMPLES, False)
    sc.view_settings.exposure = -0.3
if MODE != 'lib':
    sc.render.filepath = OUT
    bpy.ops.render.render(write_still=True)
    print('WROTE', OUT, W, H)
