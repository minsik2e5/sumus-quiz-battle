"""동네 조각 굽기(블렌더 Cycles): 벽 무늬·창문·가게 안·간판을 진짜 입체로 만들어 앞에서 찍은 그림 조각.
python cells.py <일거리 폴더> <묶음 wall|win|shop|sign|misc|tile|area> [몫/나눔]   → 폴더/cells/*.png + *.json(크기·빛나는 곳)
조각 앞면은 y=0, 왼쪽 아래가 (0,0). 보는 쪽은 -y. 여러 건물이 이 조각을 나눠 써서 가까이서도 또렷함"""
import bpy, sys, os, json, math, random, zlib
W = sys.argv[1]; GROUP = sys.argv[2]; PART = [int(v) for v in (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/')]; ONLY = sys.argv[4] if len(sys.argv) > 4 else ''
OUT = W + '/cells'; os.makedirs(OUT, exist_ok=True); FONT = {}
def lin(h): h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; return tuple((lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); FONT.clear(); MATS.clear(); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = SPP; c.use_denoising = True; c.max_bounces = 5; c.diffuse_bounces = 3; c.use_adaptive_sampling = False; s.view_settings.view_transform = 'Standard'; s.render.threads_mode = 'FIXED'; s.render.threads = TH
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.96, .97, 1, 1); b.inputs[1].default_value = .72
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 1.5; l.angle = .16; o = bpy.data.objects.new('s', l); s.collection.objects.link(o); o.rotation_euler = (math.radians(48), 0, math.radians(-32)); s.render.film_transparent = False
MATS = {}; SPP = int(os.environ.get('SPP', 72)); TH = int(os.environ.get('TH', 1))
def mat(col, rough=.75, em=0, metal=0, tex=None):
    k = (col if isinstance(col, str) else tuple(col), rough, em, metal, tex)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree.nodes['Principled BSDF']; c = lin(col) if isinstance(col, str) else col; n.inputs['Base Color'].default_value = (*c, 1); n.inputs['Roughness'].default_value = rough; n.inputs['Metallic'].default_value = metal
    if em: n.inputs['Emission Color'].default_value = (*c, 1); n.inputs['Emission Strength'].default_value = em
    if tex: i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(tex); m.node_tree.links.new(i.outputs[0], n.inputs['Base Color'])
    MATS[k] = m; return m
def obj(me, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    o = bpy.data.objects.new('o', me); o.location = loc; o.rotation_euler = rot; me.materials.clear(); me.materials.append(m); bpy.context.scene.collection.objects.link(o)
    if smooth: me.shade_smooth()
    return o
def box(x, y, z, w, d, h, m, bev=0, rot=0):   # x·z = 왼쪽 아래, y = 앞면(보는 쪽), d = 뒤로 들어가는 깊이
    v = [(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, d, 0), (-w / 2, d, 0), (-w / 2, 0, h), (w / 2, 0, h), (w / 2, d, h), (-w / 2, d, h)]; me = bpy.data.meshes.new('b'); me.from_pydata(v, [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)]); o = obj(me, m if not isinstance(m, str) else mat(m), (x + w / 2, y, z), (0, 0, rot))
    if bev: b = o.modifiers.new('v', 'BEVEL'); b.width = min(bev, w * .45, h * .45, d * .45); b.segments = 3; me.shade_smooth(); b.harden_normals = False
    return o
def cyl(x, y, z, r, h, m, r2=None, ax='z', n=20):
    r2 = r if r2 is None else r2; v = []; f = []
    for i in range(n): a = i / n * 2 * math.pi; v += [(math.cos(a) * r, math.sin(a) * r, 0), (math.cos(a) * r2, math.sin(a) * r2, h)]
    for i in range(n): j = (i + 1) % n; f.append((i * 2, j * 2, j * 2 + 1, i * 2 + 1))
    f += [tuple(range(1, 2 * n, 2)), tuple(range(2 * n - 2, -1, -2))]; me = bpy.data.meshes.new('c'); me.from_pydata(v, [], f); return obj(me, m if not isinstance(m, str) else mat(m), (x, y, z), {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (-math.pi / 2, 0, 0)}[ax])
def ball(x, y, z, r, m, s=(1, 1, 1)):
    import bmesh; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=r); me = bpy.data.meshes.new('s'); b.to_mesh(me); b.free(); o = obj(me, m if not isinstance(m, str) else mat(m), (x, y, z), smooth=True); o.scale = s; return o
def text(t, x, y, z, w, h, m, font='Jua-Regular', dep=.02, bev=.006, align='CENTER', fit=True, vert=False, space=1.0):   # 가운데(x,z)에 w×h 안으로 맞춤
    c = bpy.data.curves.new('t', 'FONT'); c.body = '\n'.join(t) if vert else t; FONT[font] = FONT.get(font) or bpy.data.fonts.load(f'{W}/fonts/{font}.ttf'); c.font = FONT[font]; c.align_x = align; c.align_y = 'CENTER'; c.size = h; c.extrude = dep / 2; c.bevel_depth = bev * .5; c.offset = -bev * .5; c.bevel_resolution = 1; c.space_character = space; c.space_line = .92 if vert else 1
    o = bpy.data.objects.new('t', c); c.materials.append(m if not isinstance(m, str) else mat(m)); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.view_layer.update(); bb = [o.matrix_world @ __import__('mathutils').Vector(q) for q in o.bound_box]; x0, x1, z0, z1 = min(q.x for q in bb), max(q.x for q in bb), min(q.z for q in bb), max(q.z for q in bb); k = min(w / max(1e-4, x1 - x0), h / max(1e-4, z1 - z0)); kx = k
    o.scale = (kx, k, 1); o.location = (x - (x0 + x1) / 2 * kx, y - dep / 2, z - (z0 + z1) / 2 * k); return o
def area(x, y, z, sx, sy, e, col=(1, .8, .5), rot=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e; l.color = col; o = bpy.data.objects.new('a', l); o.location = (x, y, z); o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o)
def shot(name, w, h, px, glow=(), dist=5., meta=None):
    s = bpy.context.scene; r = s.render; r.resolution_x = round(w * px); r.resolution_y = round(h * px); r.resolution_percentage = 100; c = bpy.data.cameras.new('c'); c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 * dist / w; c.clip_end = 50; o = bpy.data.objects.new('c', c); o.location = (w / 2, -dist, h / 2); o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; r.pixel_aspect_x = 1; r.pixel_aspect_y = 1; r.filepath = f'{OUT}/{name}.png'; r.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
    json.dump({'n': name, 'w': w, 'h': h, 'glow': [list(g) for g in glow], **(meta or {})}, open(f'{OUT}/{name}.json', 'w'))
JOBS = []
def job(name, f, *a): JOBS.append((name, f, a))

# ── 벽 무늬: 색은 게임에서 입히므로 흰빛에 가깝게. 한 칸 = 1.4 × 1.12, 옆·위로 이어짐 ──
def wall(name, kind, seed):
    R = random.Random(seed); w, h = 1.4, 1.12; g = lambda v: (v, v * .99, v * .97)
    if kind == 'brick':
        nx, nz = 8, 16; bw, bh = w / nx, h / nz; box(-.3, .03, -.3, w + .6, .1, h + .6, mat((.30, .29, .29), .95))
        tone = {}
        for j in range(-1, nz + 1):
            for i in range(-1, nx + 1):
                k = (i % nx, j % nz); t = tone.setdefault(k, (.52 + R.random() * .34) * (.78 if R.random() < .1 else 1)); x = (i + (.5 if j % 2 else 0)) * bw; box(x + .006, R.random() * .004, j * bh + .006, bw - .012, .05, bh - .012, mat(tuple(round(v, 2) for v in (t, t * (.93 + .06 * (i % 2)), t * .92)), .9), .006)
    if kind == 'stone':
        nx, nz = 2, 3; bw, bh = w / nx, h / nz; box(-.3, .02, -.3, w + .6, .1, h + .6, mat((.34, .34, .36), .95)); tone = {}
        for j in range(-1, nz + 1):
            for i in range(-1, nx + 1): t = tone.setdefault((i % nx, j % nz), .70 + R.random() * .13); box(i * bw + (.5 * bw if j % 2 else 0) + .005, 0, j * bh + .005, bw - .01, .05, bh - .01, mat(tuple(round(v, 2) for v in g(t)), .7), .008)
    if kind == 'panel':
        for i in range(-1, 2):
            for j in range(-1, 3): t = .80 + ((i * 7 + j * 3) % 3) * .02; box(i * w + .008, 0, j * h / 2 + .008, w - .016, .05, h / 2 - .016, mat((t, t, t * 1.01), .35), .012)
        box(-.3, .03, -.3, w + .6, .1, h + .6, mat((.25, .25, .28)))
    if kind == 'plain':
        box(-.3, 0, -.3, w + .6, .1, h + .6, mat((.80, .795, .78), .95)); box(-.3, -.004, h - .012, w + .6, .02, .012, mat((.62, .61, .60)))
    if kind == 'rib':
        for i in range(-2, 22): box(i * w / 20, 0, -.3, w / 40, .05, h + .6, mat((.78, .79, .81), .4), .008)
        box(-.3, .025, -.3, w + .6, .1, h + .6, mat((.55, .56, .6), .5))
    if kind == 'dark':
        for i in range(-1, 3): box(i * w / 2 + .006, 0, -.3, w / 2 - .012, .05, h + .6, mat((.80, .80, .82), .3), .01)
        box(-.3, .03, -.3, w + .6, .1, h + .6, mat((.2, .2, .22)))
    if kind == 'conc':
        for i in range(-1, 2):
            for j in range(-1, 2): box(i * w + .004, 0, j * h + .004, w - .008, .05, h - .008, mat((.70, .70, .71), .95), .006); [cyl(i * w + a, -.001, j * h + b, .018, .01, '#6a6a70', ax='y') for a in (.35, 1.05) for b in (.28, .84)]
        box(-.3, .03, -.3, w + .6, .1, h + .6, mat((.4, .4, .42)))
    shot(name, w, h, 183)
for k in ('brick', 'stone', 'panel', 'plain', 'rib', 'dark', 'conc'):
    if GROUP == 'wall':
        for v in range(2 if k in ('brick', 'stone') else 1): job(f'w_{k}{v}', wall, k, v + 3)

# ── 창문: 틀 안쪽으로 유리가 들어가고 그 뒤에 방이 있음 ──
FR = {'w': '#eceff0', 'g': '#4c5a62', 't': '#2f6a60', 'b': '#33333c'}
def room(x, z, w, h, lit, R, dep=.9):   # 창 뒤의 방
    warm = R.choice(['#f6e3bd', '#f1dcc0', '#f7ecd2', '#ecd9c4']) if lit else R.choice(['#5a5f8e', '#6a6890', '#4e5684']); m = mat(warm, .9); y = .12
    box(x - .05, y + dep, z - .1, w + .1, .05, h + .2, m); box(x - .1, y, z - .1, .05, dep, h + .2, m); box(x + w + .05, y, z - .1, .05, dep, h + .2, m); box(x - .1, y, z + h + .05, w + .2, dep, .05, mat('#fff7e4' if lit else '#6a6fa0')); box(x - .1, y, z - .12, w + .2, dep, .05, mat('#a9825c' if lit else '#4a4a76'))
    if lit: area(x + w / 2, y + dep * .55, z + h - .015, w * .8, dep * .5, 5.2 * w * h / .3 * .36, R.choice([(1, .80, .50), (1, .86, .62), (1, .74, .42), (.96, .93, .82)]))
def curtain(x, z, w, h, col, y=.16, n=None):
    n = n or max(3, int(w / .035)); v = []; f = []
    for i in range(n * 4 + 1): u = i / (n * 4); d = math.sin(u * n * 2 * math.pi) * .012; v += [(x + w * u, y + d, z), (x + w * u, y + d, z + h)]
    for i in range(n * 4): f.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
    me = bpy.data.meshes.new('q'); me.from_pydata(v, [], f); obj(me, mat(col, .9), smooth=True)
def pane(x, z, w, h, lit, fr, R, sty=None, one=False):   # 유리 한 칸 + 속
    sty = sty or R.choice(['cur', 'cur', 'blind', 'shelf', 'plant', 'plain'] if lit else ['cur', 'half', 'blind', 'plain'])
    cc = R.choice(['#e9a86a', '#d98a7a', '#efe2c8', '#8fb0a0', '#b9a0c8'] if lit else ['#8a8fc0', '#7a80b4', '#9a94c0'])
    if sty in ('cur', 'half'): k = R.uniform(.18, .3); curtain(x, z, w * k, h, cc); (sty == 'cur') and curtain(x + w * (1 - k), z, w * k, h, cc)
    if sty == 'blind':
        d = R.uniform(.35, .8) * h
        for i in range(int(d / .035)): box(x, .15, z + h - .03 - i * .035, w, .02, .026, mat('#f6ead0' if lit else '#9aa0c8'), 0)
    if sty == 'shelf':
        for j in range(3): box(x + w * .1, .7, z + h * (.12 + j * .28), w * .8, .15, .015, '#8a5a3a'); [box(x + w * (.12 + i * .075), .69, z + h * (.12 + j * .28) + .015, .03, .1, R.uniform(.05, .11), R.choice(['#c8503c', '#3a7ab0', '#e0b040', '#4a9a6a', '#f0ece0', '#7a4a8a'])) for i in range(10) if R.random() < .8]
    if sty == 'plant': cyl(x + w * .5, .24, z, .05, .08, '#c8683c', .06); [ball(x + w * .5 + R.uniform(-.09, .09), .24, z + .14 + R.uniform(0, .12), .05, '#4a9a50') for _ in range(9)]
    if not lit:   # 유리에 비친 저녁 하늘
        gm = bpy.data.materials.new('gl'); gm.use_nodes = True; t = gm.node_tree; o = t.nodes['Material Output']; t.nodes.remove(t.nodes['Principled BSDF']); a = t.nodes.new('ShaderNodeBsdfTransparent'); e = t.nodes.new('ShaderNodeEmission'); mx = t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .62; g = t.nodes.new('ShaderNodeTexGradient'); mp = t.nodes.new('ShaderNodeMapping'); tc = t.nodes.new('ShaderNodeTexCoord'); cr = t.nodes.new('ShaderNodeValToRGB'); mp.inputs['Rotation'].default_value = (0, math.radians(R.uniform(60, 80)), 0); mp.inputs['Scale'].default_value = (1 / max(w, h), 1, 1 / max(w, h)); L = t.links; L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], g.inputs[0]); L.new(g.outputs[0], cr.inputs[0]); cr.color_ramp.elements[0].color = (*lin('#38408c'), 1); cr.color_ramp.elements[1].color = (*lin('#8f9ad8'), 1); L.new(cr.outputs[0], e.inputs[0]); L.new(a.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0]); me = bpy.data.meshes.new('p'); me.from_pydata([(0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h)], [], [(0, 1, 2, 3)]); obj(me, gm, (x, .1, z))
def veil(x, z, w, h, col, k, e, y=.05):   # 빛깔 있는 얇은 유리
    q = bpy.data.materials.new('v'); q.use_nodes = True; t = q.node_tree; o = t.nodes['Material Output']; t.nodes.remove(t.nodes['Principled BSDF']); a = t.nodes.new('ShaderNodeBsdfTransparent'); b = t.nodes.new('ShaderNodeEmission'); b.inputs[0].default_value = (*lin(col), 1); b.inputs[1].default_value = e; m = t.nodes.new('ShaderNodeMixShader'); m.inputs[0].default_value = k; t.links.new(a.outputs[0], m.inputs[1]); t.links.new(b.outputs[0], m.inputs[2]); t.links.new(m.outputs[0], o.inputs[0]); box(x, y, z, w, .004, h, q)
def frame(x, z, w, h, fr, n, t=.035, y=.0, d=.1):   # 바깥 틀 + 세로 살
    m = mat(FR[fr], .4); box(x, y, z, w, d, t, m, .008); box(x, y, z + h - t, w, d, t, m, .008); box(x, y - .003, z, t, d, h, m, .008); box(x + w - t, y - .003, z, t, d, h, m, .008)
    for i in range(1, n): box(x + w * i / n - t * .45, y + .03 + .02 * (i % 2), z, t * .9, .05, h, m, .006)
def window(name, w, h, n, fr, lit, seed):
    R = random.Random(seed); room(0, 0, w, h, lit, R); frame(0, 0, w, h, fr, n); k = 0; st = R.choice(['cur', 'blind', 'shelf', 'plain', 'plant'] if lit else ['half', 'blind', 'plain', 'cur'])
    for i in range(n): pane(w * i / n + .03, .03, w / n - .06, h - .06, lit, fr, R, st if R.random() < .6 else None)
    shot(name, w, h, 200, [(.03, .03, w - .06, h - .06)] if lit else ())
def grid(name, blue, lit, seed):   # 유리벽 두 칸 × 두 칸
    R = random.Random(seed); w, h = 1.1, 1.12; fr = ['#3a4650', '#dfe6ea', '#3f7ea8'][blue]; m = mat(fr, .35)
    for l in range(2): room(0, l * h / 2 + .1, w, h / 2 - .1, lit[l], R, 1.1); box(0, .05, l * h / 2, w, .05, .1, mat(['#4a5868', '#7fb0d0', '#4ab0d8'][blue], .2))
    for l in range(2): [pane(w * i / 2 + .02, l * h / 2 + .1, w / 2 - .04, h / 2 - .12, lit[l], 'w', R, 'plain' if R.random() < .6 else 'blind') for i in range(2)]
    blue == 2 and [veil(w * i / 2 + .02, l * h / 2 + .1, w / 2 - .04, h / 2 - .12, '#2fb4e0' if not lit[l] else '#a8f0e8', .72 if not lit[l] else .22, .62) for i in range(2) for l in range(2)]
    for i in range(3): box(i * w / 2 - .018, 0, 0, .036, .1, h, m, .008)
    for l in range(3): box(0, .01, l * h / 2 - .014, w, .08, .028, m, .006); box(0, .01, l * h / 2 + .09, w, .08, .02, m, .006)
    shot(name, w, h, 183, [(.02, l * h / 2 + .11, w - .04, h / 2 - .13) for l in range(2) if lit[l]])
def aptwin(name, lit, seed):   # 아파트 베란다: 넓은 네 짝 창 + 난간
    R = random.Random(seed); w, h = 1.95, .72; room(0, .1, w, h - .1, lit, R, 1.2); frame(0, .1, w, h - .1, 'w', 4)
    for i in range(4): pane(w * i / 4 + .03, .13, w / 4 - .06, h - .16, lit, 'w', R, R.choice(['cur', 'plain', 'plain', 'blind', 'plant'] if lit else ['half', 'plain', 'blind']))
    m = mat('#c9ced2', .3, metal=.3); box(0, -.05, .34, w, .02, .022, m, .006); box(0, -.05, .1, w, .02, .02, m, .006); [box(.03 + i * (w - .06) / 26, -.045, .1, .01, .01, .25, m) for i in range(27)]; box(0, -.06, 0, w, .16, .1, mat('#dfe0dc', .8), .01)
    shot(name, w, h, 165, [(.03, .13, w - .06, h - .16)] if lit else ())
def arch(name):
    R = random.Random(5); w, h = 1.0, 1.1; room(0, 0, w, h, 1, R); m = mat('#f4f4ee', .7); n = 24; v = [(0, 0, h), (w, 0, h)]
    for i in range(n): a0, a1 = [math.pi * (1 - (i + q) / n) for q in (0, 1)]; p = [(w / 2 + math.cos(a) * .44, .55 + math.sin(a) * .5) for a in (a0, a1)]; me = bpy.data.meshes.new('a'); me.from_pydata([(p[0][0], 0, p[0][1]), (p[1][0], 0, p[1][1]), (p[1][0], 0, h + .1), (p[0][0], 0, h + .1), (p[0][0], .12, p[0][1]), (p[1][0], .12, p[1][1])], [], [(0, 1, 2, 3), (0, 4, 5, 1)]); obj(me, m)
    box(0, 0, 0, .06, .12, h, m); box(w - .06, 0, 0, .06, .12, h, m); box(0, 0, 0, w, .12, .05, m); f = mat('#6a4a9a', .4); [box(w * i / 4 - .012, .08, 0, .024, .03, h, f) for i in (1, 2, 3)]; box(0, .08, .54, w, .03, .024, f)
    cs = ['#ff8a6a', '#ffd86a', '#7ac0ff', '#9ae08a', '#d89aff', '#ff9ac0']; [box(w * i / 4 + .01, .11, .05 + j * .25, w / 4 - .02, .01, .23, mat(cs[(i * 2 + j) % 6], .4, 1.1)) for i in range(4) for j in range(4)]
    shot(name, w, h, 170, [(.08, .06, w - .16, .74)])
def small(name, lit):
    R = random.Random(9); w, h = .42, .36; room(0, 0, w, h, lit, R); frame(0, 0, w, h, 'w', 2, .025); pane(.02, .02, w - .04, h - .04, lit, 'w', R, 'plain'); [box(.03 + i * .06, -.02, 0, .012, .012, h, '#c8ccd0') for i in range(7)]; shot(name, w, h, 200, [(.03, .03, w - .06, h - .06)] if lit else ())
if GROUP == 'win':
    for fr in 'wgt':
        for i in range(3): job(f'a_{fr}1{i}', window, .64, .56, 2, fr, 1, 20 + i + ord(fr)); job(f'b_{fr}1{i}', window, 1.5, .56, 4 if i % 2 else 3, fr, 1, 40 + i + ord(fr))
        for i in range(2): job(f'a_{fr}0{i}', window, .64, .56, 2, fr, 0, 60 + i + ord(fr)); job(f'b_{fr}0{i}', window, 1.5, .56, 4 if i % 2 else 3, fr, 0, 80 + i + ord(fr))
    for b in (0, 1, 2):   # 0 어두운 틀 · 1 흰 틀 · 2 청록 유리
        for i, l in enumerate([(1, 1), (1, 0), (0, 1), (0, 0)]): job(f'g_{b}{i}', grid, b, l, 7 + i + b * 9)
    for i in range(4): job(f'p_1{i}', aptwin, 1, i + 1)
    for i in range(3): job(f'p_0{i}', aptwin, 0, i + 11)
    job('arch', arch); job('s_1', small, 1); job('s_0', small, 0)

# ── 1층 가게: 유리 너머로 안이 보임. 폭 2.0, 높이 1.06. 왼쪽 유리창, 오른쪽 문 ──
def shop(name, kind, seed):
    R = random.Random(seed); w, h, D = 2.0, 1.06, 1.9; P = {'drug': ('#f4fbf8', '#dfeee8', (.92, 1, .95)), 'cvs': ('#f7fafc', '#d8dee4', (.95, 1, 1)), 'snack': ('#ffe9c4', '#b5764a', (1, .8, .5)), 'cafe': ('#e8c8a0', '#8a5a3c', (1, .76, .46)), 'bake': ('#fbe6c2', '#a8703e', (1, .8, .5)), 'eat': ('#f2d8b0', '#8a5c40', (1, .80, .50)), 'wash': ('#eef6fb', '#cfd8de', (.95, .98, 1)), 'hair': ('#fbeef2', '#d8c8cc', (1, .93, .88)), 'land': ('#f4f4f0', '#c8c4bc', (1, .95, .86)), 'fruit': ('#fff0d0', '#b89a78', (1, .9, .66)), 'neon': ('#3c2c5c', '#2a2040', (.9, .5, 1)), 'lobby': ('#f8f4ea', '#d8d2c6', (1, .95, .86)), 'fish': ('#dff0f8', '#8aa8b8', (.86, .96, 1))}[kind]; y0 = .14
    wm = mat(P[0], .85); box(-.1, y0 + D, -.1, w + .2, .05, h + .3, wm); box(-.1, y0, -.1, .05, D, h + .3, wm); box(w + .05, y0, -.1, .05, D, h + .3, wm); box(-.1, y0, h + .06, w + .2, D, .05, mat('#fffdf4')); box(-.1, y0, -.07, w + .2, D, .06, mat(P[1], .5))
    e = 1 if kind != 'neon' else .35; area(w / 2, y0 + .7, h + .05, w * .9, 1.1, {'drug': 15, 'cvs': 16, 'wash': 17, 'hair': 18, 'land': 19, 'lobby': 18, 'fish': 18}.get(kind, 25) * e, P[2])
    for i in range(3): box(.25 + i * .62, y0 + .5, h + .03, .34, .8, .02, mat('#fff6de', .5, 2.2 * e))
    C = ['#e2503c', '#3a86c8', '#f2c040', '#4aa86a', '#f4f0e6', '#8a5ab0', '#f08a3c', '#e88aa8', '#50b8b8']
    def shelf(x, y, z, W2, n, hh, col='#f4f4f0', it=.055, fill=.93):
        box(x, y + .16, z, W2, .02, n * hh, col)
        for j in range(n): box(x, y, z + j * hh, W2, .18, .018, col); q = 0; c = R.choice(C); u = x + .01
        for j in range(n):
            u = x + .015
            while u < x + W2 - it: ww = it * R.uniform(.7, 1.25); c = R.choice(C) if R.random() < .45 else c; (R.random() < fill) and box(u, y + .02, z + j * hh + .018, ww * .86, .1, hh * R.uniform(.5, .78), mat(c, .5), .006); u += ww
    def table(x, y, col='#a8683c'):
        box(x, y, .3, .5, .34, .03, col, .01); box(x + .23, y + .15, 0, .04, .04, .3, '#4a4a50'); [(box(x + a, y + .08, .17, .16, .17, .025, mat('#d8583c'), .01), box(x + a + .06, y + .15, 0, .03, .03, .17, '#4a4a50')) for a in (-.17, .51)]; cyl(x + .15, y + .15, .33, .05, .035, '#f8f4ea', .065); cyl(x + .35, y + .17, .33, .03, .09, R.choice(C[:4]))
    if kind == 'drug': shelf(.05, y0 + 1.5, .1, 1.9, 5, .17); box(.15, y0 + .75, 0, 1.0, .3, .38, '#ffffff', .02); box(.2, y0 + .74, .1, .9, .01, .16, mat('#2fae74', .5)); text('✚', .62, y0 + 1.42, .92, .2, .2, mat('#22b06c', .4, 1.5), 'Pretendard-ExtraBold') if 0 else [box(.55, y0 + 1.4, .86, .2, .03, .06, mat('#22b06c', .4, 1.6)), box(.62, y0 + 1.4, .79, .06, .03, .2, mat('#22b06c', .4, 1.6))]; shelf(.1, y0 + .12, 0, .55, 3, .13, it=.045)
    if kind == 'cvs': shelf(.05, y0 + 1.55, .08, 1.15, 5, .18, it=.05); box(1.25, y0 + 1.4, .05, .7, .3, .95, mat('#dff2ff', .3, .9)); [shelf(1.28, y0 + 1.33, .08 + j * .22, .64, 1, .2, '#ffffff', .05) for j in range(4)]; shelf(.12, y0 + .55, 0, .95, 3, .16, it=.06); box(1.2, y0 + .7, 0, .5, .25, .36, '#3a7ac0', .01)
    if kind in ('snack', 'eat', 'fish'):
        table(.2, y0 + .4); table(1.15, y0 + .75); table(.5, y0 + 1.1); box(1.1, y0 + 1.55, 0, .85, .25, .45, '#c8a27a', .01); [text(q, .3 + i * .33, y0 + D - .02, .84, .26, .09, '#6a2a14', 'DoHyeon-Regular', .005, 0) for i, q in enumerate(['김치찌개', '비빔밥', '떡볶이', '순대', '라면'] if kind != 'fish' else ['광어', '우럭', '모듬회', '매운탕', '사이다'])]; [box(.15 + i * .33, y0 + D - .012, .78, .29, .01, .13, '#fff6dc') for i in range(5)]
        for i in range(3): cyl(.35 + i * .62, y0 + .7, h - .22, .09, .07, mat('#e8502c', .5), .03); ball(.35 + i * .62, y0 + .7, h - .23, .035, mat('#ffe2a0', .5, 6))
        if kind == 'fish': box(.08, y0 + .06, 0, .95, .3, .34, '#8aa0ac', .01); box(.1, y0 + .07, .34, .91, .28, .3, mat('#4fb8e8', .2, .9)); [ball(.2 + R.random() * .7, y0 + .06, .4 + R.random() * .18, .035, '#e8e4d8', (1.6, .5, .7)) for _ in range(9)]
        if kind == 'snack': box(.1, y0 + .04, 0, .95, .26, .36, '#d8dce0', .01); [box(.14 + i * .3, y0 + .06, .36, .26, .2, .03, c) for i, c in enumerate(['#d8301c', '#b8683a', '#e8b040'])]; [ball(.2 + R.random() * .8, y0 + .15 + R.random() * .06, .4, .03, R.choice(['#e8442c', '#f0a040', '#a8583a'])) for _ in range(26)]
    if kind in ('cafe', 'bake'):
        box(.1, y0 + 1.1, 0, 1.2, .35, .42, '#6a4028', .015); box(.1, y0 + 1.05, .42, 1.25, .42, .03, '#e8d8c0', .008); [cyl(.3 + i * .32, y0 + 1.0, h - .3, .05, .09, mat('#2a2220', .4), .08) for i in range(4)]; [ball(.3 + i * .32, y0 + 1.0, h - .3, .035, mat('#ffe0a0', .5, 7)) for i in range(4)]; box(.95, y0 + 1.15, .45, .28, .2, .2, '#b8bcc0', .02); shelf(.1, y0 + 1.72, .5, 1.1, 2, .17, '#5a3a28', .06, .8); [text(q, 1.62, y0 + D - .02, .84 - i * .1, .5, .07, '#fff2dc', 'Jua-Regular', .004, 0) for i, q in enumerate(['아메리카노', '카페라떼', '케이크'])]; box(1.32, y0 + D - .012, .58, .6, .01, .34, '#3a2a24')
        table(.2, y0 + .25, '#c8905c')
        if kind == 'bake': [box(.08, y0 + .04 + j * .1, .1 + j * .17, 1.0, .16, .015, '#c8905c') for j in range(3)]; [ball(.16 + i * .115, y0 + .1 + j * .1, .15 + j * .17, .05, R.choice(['#c87a34', '#e0a050', '#a8602c', '#e8bc74']), (1, .8, .62)) for i in range(8) for j in range(3)]
    if kind == 'wash': [(box(.08 + i * .42, y0 + 1.3, .02, .38, .4, .42, '#f4f6f8', .015), cyl(.27 + i * .42, y0 + 1.3, .22, .13, .012, '#8a98a4', ax='y'), cyl(.27 + i * .42, y0 + 1.29, .22, .1, .01, mat('#3a5a78', .1), ax='y')) for i in range(3)]; box(.05, y0 + .6, .9, 1.5, .02, .02, '#a8b0b8'); [box(.1 + i * .1, y0 + .55, .48 + (i % 3) * .03, .07, .13, .41 - (i % 3) * .03, mat(R.choice(C), .9), .02) for i in range(14)]
    if kind == 'hair': [(box(.1 + i * .6, y0 + 1.75, .3, .42, .03, .62, mat('#cfe0ee', .05, .3, 0)), box(.08 + i * .6, y0 + 1.76, .28, .46, .02, .66, '#d8a878'), box(.14 + i * .6, y0 + .95, .2, .3, .3, .07, '#2a2a30', .03), box(.14 + i * .6, y0 + .95, .25, .3, .06, .3, '#2a2a30', .03), cyl(.29 + i * .6, y0 + 1.1, 0, .03, .2, '#b8bcc0')) for i in range(3)]; ball(.15, y0 + .3, .5, .12, '#5a9a58'); cyl(.15, y0 + .3, 0, .07, .38, '#e8e0d4')
    if kind == 'land': [box(.08 + i * .19, y0 + .012, .12 + j * .2, .165, .006, .17, R.choice(['#fffdf0', '#fff6c8', '#eaf6ff', '#ffe8e4'])) for i in range(6) for j in range(4)]; [box(.1 + i * .19, y0 + .008, .24 + j * .2, .12, .004, .025, R.choice(['#d8402c', '#2f6fc0'])) for i in range(6) for j in range(4)]; box(.4, y0 + 1.0, 0, .9, .35, .36, '#b8916a', .01); box(.6, y0 + 1.6, .1, .5, .1, .8, '#d8c8b0')
    if kind == 'fruit':
        for j in range(3):
            for i in range(4): box(.06 + i * .3, y0 + .04 + j * .22, .1 + j * .15, .28, .22, .1, '#b98a58', .008); c = ['#e84030', '#f59a2c', '#f2d040', '#7ab848', '#8a4a9a', '#f07a8a'][(i + j * 2) % 6]; [ball(.1 + i * .3 + a * .065, y0 + .09 + j * .22 + b * .07, .215 + j * .15, .036, c) for a in range(4) for b in range(2)]
        shelf(.1, y0 + 1.6, .3, 1.8, 3, .2)
    if kind == 'neon': [box(.2 + i * .5, y0 + 1.2 - i * .1, .2 + i * .1, .34, .02, .02, mat(c, .4, 9)) for i, c in enumerate(['#ff5a9a', '#5ad8ff', '#ffd04a'])]; [box(.1, y0 + .5 + i * .22, i * .1, 1.1, .22, .1, '#5a4a7a') for i in range(8)]; text('B1 3F', .6, y0 + 1.7, .8, .7, .16, mat('#ff7ab8', .4, 5), 'BlackHanSans-Regular'); area(.5, y0 + .5, h, 1, .6, 8, (1, .4, .8)); area(1.6, y0 + .8, h, .6, .6, 9, (.4, .7, 1))
    if kind == 'lobby': box(.3, y0 + 1.3, 0, 1.0, .35, .42, '#c8a47c', .02); box(.28, y0 + 1.25, .42, 1.05, .45, .03, '#fffaf0', .008); box(1.45, y0 + 1.85, 0, .42, .03, .8, '#aab4bc', .01); box(1.655, y0 + 1.84, 0, .01, .01, .8, '#6a747c'); [box(.1 + i * .3, y0 + .55, .16, .26, .24, .05, '#3a8a9a', .02) for i in range(3)]; ball(1.25, y0 + .5, .5, .15, '#4a9a58', (1, 1, 1.3)); cyl(1.25, y0 + .5, 0, .08, .32, '#f4f0e8'); text('안내', .8, y0 + 1.62, .86, .3, .12, mat('#2f7ab8', .5, .6), 'Jua-Regular')
    # 앞틀
    fc = {'cafe': '#3a2a24', 'bake': '#5a3a26', 'neon': '#22202a', 'drug': '#e8f0ec', 'eat': '#5a3a2c', 'snack': '#d8dce0'}.get(kind, '#c9ced4'); f = mat(fc, .35); xd = 1.24
    box(0, 0, 0, w, .12, .07, mat('#8f8a88', .9), .01); box(0, 0, h - .05, w, .12, .06, f, .008)
    for x in (0, .60, xd - .025, w - .05): box(x, -.004 if x != .6 else .04, 0, .05 if x != .6 else .035, .12 if x != .6 else .06, h, f, .008)
    for x in (xd + .03, (xd + w) / 2): ww = (w - xd) / 2 - .03; box(x, .046, .03, .035, .05, h - .08, f, .006); box(x + ww - .035, .046, .03, .035, .05, h - .08, f, .006); box(x, .05, .03, ww, .05, .08, f, .006); box(x, .05, h - .11, ww, .05, .06, f, .006)
    for x in ((xd + w) / 2 - .07, (xd + w) / 2 + .055): box(x, .02, .38, .018, .03, .26, mat('#e8ecf0', .2, metal=.6), .008)
    sc = {'drug': '#2fae74', 'cvs': '#2a7ac8', 'snack': '#e8502c', 'cafe': '#f4e8d4', 'bake': '#f4e8d4', 'eat': '#d8402c', 'wash': '#3a9ad0', 'hair': '#e07aa0', 'land': '#2f6fc0', 'fruit': '#4aa04a', 'neon': '#ff6ab0', 'lobby': '#4a90b8', 'fish': '#2a86c8'}[kind]; box(.05, .09, .1, xd - .08, .004, .05, mat(sc, .6))
    tx = {'drug': '처방전 접수', 'cvs': '24시간', 'snack': '떡볶이 · 순대', 'cafe': 'COFFEE', 'bake': '갓 구운 빵', 'eat': '영업중', 'wash': '세탁 · 수선', 'hair': 'HAIR', 'land': '상담 환영', 'fruit': '오늘의 과일', 'neon': 'OPEN', 'lobby': '', 'fish': '산지 직송'}[kind]
    if tx: box(.048, .03, h - .21, xd - .076, .03, .16, mat(sc, .6, .12)); text(tx, .62, .028, h - .13, .84, .1, mat('#6a3a20' if kind in ('cafe', 'bake') else '#ffffff', .5, .35), 'Pretendard-ExtraBold' if '·' in tx else 'DoHyeon-Regular', .004, 0)
    shot(name, w, h, 230, [(.05, .07, xd - .08, h - .12), (xd + .05, .11, w - xd - .1, h - .22)], 4.2)
SK = ['drug', 'cvs', 'snack', 'cafe', 'bake', 'eat', 'wash', 'hair', 'land', 'fruit', 'neon', 'lobby', 'fish']
if GROUP == 'shop': [job('h_' + k, shop, k, i + 2) for i, k in enumerate(SK)]

# ── 간판: 판 + 튀어나온 글자 ──
def h32(s): return zlib.crc32(s.encode())
def lum(c): r, g, b = lin(c); return .2126 * r + .7152 * g + .0722 * b
def sign(name, t, bg, fg, v):
    H = h32(t + bg); n = len(t.replace(' ', '').replace('·', '')); F = ['BlackHanSans-Regular', 'DoHyeon-Regular', 'Cafe24Ssurround', 'Jua-Regular', 'Pretendard-ExtraBold'][H % 5]; F = 'Pretendard-ExtraBold' if '·' in t else F
    if '썸어스' in t: F = 'Pretendard-ExtraBold'
    if v == 1: w, h = .5, max(1.05, n * .5)
    elif v == 2: w, h = max(1.6, min(4.2, n * .52 + .5)), .65
    else: w, h = max(1.1, min(2.9, n * .42 + .42)), .5
    base = mat(bg, .45, .18 if lum(bg) > .02 else .05); L = mat(fg, .4, .75 if lum(fg) > .2 else .1)
    if v == 2:   # 창문에 붙인 글자: 유리 석 장 + 살
        q = max(2, round(w / .75)); box(0, .05, 0, w, .02, h, base); [box(i * w / q - .012, .042, 0, .024, .02, h, mat(mix(lin(bg), (1, 1, 1), .4), .4), .004) for i in range(q + 1)]; box(0, 0, 0, w, .06, .03, mat('#cfd8d4', .4), .006); box(0, 0, h - .03, w, .06, .03, mat('#cfd8d4', .4), .006); text(t, w / 2, .036, h / 2, w * .9, h * .66, L, F, .012, .003)   # 이음줄은 글자 뒤로
    else:
        rim = mat(mix(lin(bg), (1, 1, 1), .35) if lum(bg) < .5 else mix(lin(bg), (.1, .1, .15), .35), .35); box(0, 0, 0, w, .1, h, rim, .015); box(.025, -.004, .025, w - .05, .1, h - .05, base, .01); 
        if v == 1: text(t.replace(' ', ''), w / 2, -.004, h / 2, w * .74, h * .9, L, F, .035, .006, vert=True)
        else:
            text(t, w / 2, -.004, h / 2 + (.02 if H % 3 == 0 else 0), w * .84, h * .62, L, F, .04, .007)
            if H % 3 == 0: box(.06, -.01, .05, w - .12, .02, .025, L)
    shot(name, w, h, 150 if v != 1 else 130, [(0, 0, w, h)], 5, {'t': t, 'bg': bg, 'fg': fg, 'v': v})
if GROUP == 'sign': [job(s['id'], sign, s['t'], s['bg'], s['fg'], s['v']) for s in json.load(open(W + '/data.json'))['signs']]

# ── 그 밖: 실외기·자판기·문·셔터·차고·벽보·현수막·길 이름판 ──
def ac(name):
    w, h = .62, .5; box(0, 0, 0, w, .1, h, '#e6e8e6', .02); cyl(.24, -.004, .25, .2, .01, '#3a3d44', ax='y', n=32); [cyl(.24, -.012, .25, r, .006, '#c8ccd0', ax='y', n=32) and cyl(.24, -.013, .25, r - .012, .006, '#3a3d44', ax='y', n=32) for r in (.2, .15, .1)]; cyl(.24, -.02, .25, .045, .01, '#d8dcde', ax='y'); [box(.235, -.018, .25, .012, .006, .2, '#c8ccd0').__setattr__('rotation_euler', (0, a * math.pi / 4, 0)) for a in range(8)]; [box(.49, -.003, .08 + i * .045, .1, .01, .014, '#a8acb0') for i in range(8)]; shot(name, w, h, 170)
def vend(name, c):
    w, h = .56, 1.0; R = random.Random(len(c)); box(0, 0, 0, w, .2, h, c, .02); box(.04, -.004, .4, w - .08, .1, .54, mat('#f4fbff', .3, 1.1), .01); [box(.07 + i * .087, -.03, .44 + j * .17, .055, .03, .11, mat(R.choice(['#e2503c', '#3a86c8', '#f2c040', '#4aa86a', '#8a5ab0', '#f08a3c']), .4, .5), .012) for i in range(5) for j in range(3)]; box(.1, -.004, .08, w - .2, .05, .12, '#1c1c24', .01); box(.38, -.006, .24, .1, .04, .1, '#d8dce0', .01); shot(name, w, h, 170, [(.04, .4, w - .08, .54)])
def door(name, c, lit):
    w, h = .56, 1.05; box(0, 0, 0, w, .06, h, '#8a8c94', .01); box(.05, -.012, .02, w - .1, .06, h - .07, c, .008); box(.13, -.02, .62, w - .26, .05, .26, mat('#ffdc94', .4, 1.2) if lit else mat('#5a64a0', .2), .01); box(.43, -.05, .45, .03, .04, .12, mat('#e8ecf0', .2, metal=.5), .01); shot(name, w, h, 150, [(.13, .62, w - .26, .26)] if lit else ())
def shut(name, c):
    w, h = 1.6, 1.06; [box(0, .02 - .015 * math.sin(0), i * h / 18, w, .05, h / 18 - .012, c, .012) for i in range(18)]; box(0, .04, 0, w, .1, h, mat(mix(lin(c), (0, 0, 0), .5))); box(w / 2 - .1, -.005, .06, .2, .03, .035, '#e8e8e8', .008); shot(name, w, h, 130)
def gar(name):
    w, h = 2.0, 1.35; m = mat('#4a4a58', .9); box(-.1, 2.6, -.1, w + .2, .1, h + .3, m); box(-.1, 0, -.12, w + .2, 2.7, .1, '#5a5a68'); box(-.1, 0, h + .02, w + .2, 2.7, .1, m); [box(.45 + i * 1.1, .7, 0, .13, .13, h, '#c8c4bc') for i in range(2)]; [box(.45 + i * 1.1, .69, .1 + j * .16, .13, .02, .08, '#f0c030' if j % 2 else '#2a2a30') for i in range(2) for j in range(3)]; area(w / 2, 1.4, h, 1.6, .3, 7, (.95, 1, .9)); [box(.3 + i * .8, 1.3, h - .03, .5, .06, .03, mat('#f4fff0', .4, 6)) for i in range(2)]; box(.85, 1.6, .06, .8, .8, .28, '#c8503c', .08); box(.95, 1.7, .3, .6, .6, .18, '#2a2a38', .07); shot(name, w, h, 120, [(0, 0, w, h)])
def poster(name, i):
    w, h = .5, .68; T = [('#ffd84a', '#d8302c', '전단지', '오늘 할인'), ('#3a78d0', '#ffffff', '수학 · 영어', '학생 모집'), ('#f4f0e6', '#2a8a5a', '우리 동네', '벼룩시장'), ('#ff7a9a', '#ffffff', '노래자랑', '선부광장')][i]; box(0, 0, 0, w, .02, h, T[0], .004); box(.03, -.002, .3, w - .06, .01, .2, mat(mix(lin(T[0]), (1, 1, 1), .5))); text(T[2], w / 2, -.004, h - .1, w * .84, .1, T[1], 'Pretendard-ExtraBold', .003, 0); text(T[3], w / 2, -.004, .16, w * .84, .13, T[1], 'DoHyeon-Regular', .003, 0); [ball(.12 + k * .13, .0, .4, .05, c, (1, .1, 1)) for k, c in enumerate(['#e8503c', '#f2c040', '#4aa86a'])]; shot(name, w, h, 150)
def banner(name):
    w, h = .84, 1.75; import bpy as B; box(0, 0, 0, w, .02, h, '#ffffff'); box(0, -.003, h - .06, w, .02, .06, '#4fb4f2'); box(0, -.003, 0, w, .02, .42, '#4fb4f2'); LG = W + '/logo.png'; im = B.data.images.load(LG); k = (w * .84) / im.size[0]; hh = im.size[1] * k; me = B.data.meshes.new('l'); me.from_pydata([(0, 0, 0), (w * .84, 0, 0), (w * .84, 0, hh), (0, 0, hh)], [], [(0, 1, 2, 3)]); u = me.uv_layers.new(); [setattr(u.data[i], 'uv', q) for i, q in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]; m = mat('#ffffff', .6); m2 = B.data.materials.new('lg'); m2.use_nodes = True; N = m2.node_tree; ti = N.nodes.new('ShaderNodeTexImage'); ti.image = im; bs = N.nodes['Principled BSDF']; N.links.new(ti.outputs[0], bs.inputs['Base Color']); N.links.new(ti.outputs[1], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = .6; obj(me, m2, (w * .08, -.004, h - .25 - hh)); text('나에게는', w / 2, -.004, .86, .5, .13, '#2b2058', 'Cafe24Ssurround', .003, 0); text('한계가 없다', w / 2, -.004, .68, .66, .13, '#2b2058', 'Cafe24Ssurround', .003, 0); text('4층', w / 2, -.006, .21, .4, .22, '#ffffff', 'Cafe24Ssurround', .004, 0); shot(name, w, h, 190, [(0, 0, w, h)])
def plate(name, t, bg, fg, w=1.5, h=.42, F='Pretendard-ExtraBold'): box(0, 0, 0, w, .04, h, fg, .02); box(.022, -.004, .022, w - .044, .03, h - .044, bg, .015); text(t, w / 2, -.004, h / 2, w * .84, h * .56, fg, F, .004, 0); shot(name, w, h, 150)
def crate(name): w, h = .5, .3; [box(0, 0, i * .1, w, .03, .085, '#c89a60', .006) for i in range(3)]; [box(x, -.01, 0, .04, .03, h, '#a87a44', .006) for x in (.02, .44)]; box(0, .03, 0, w, .02, h, '#5a4028'); shot(name, w, h, 150)
if GROUP == 'misc':
    job('m_ac', ac); job('m_vend0', vend, '#d8382c'); job('m_vend1', vend, '#2a62c0'); job('m_door0', door, '#5a7a8a', 1); job('m_door1', door, '#8a5a48', 0); job('m_shut0', shut, '#a8b0b8'); job('m_shut1', shut, '#d02a5c'); job('m_gar', gar); job('m_ban', banner); job('m_crate', crate); [job(f'm_post{i}', poster, i) for i in range(4)]
    for i, (t, bg, fg, w) in enumerate([('화정로', '#1f56b8', '#ffffff', 1.6), ('선부광장1로', '#1f56b8', '#ffffff', 2.0), ('선부광장로', '#1f56b8', '#ffffff', 1.9), ('노인보호구역', '#f6b92c', '#2a2010', 1.7), ('천천히', '#ffffff', '#2a5fb8', 1.7), ('버스', '#1f66d0', '#ffffff', .6), ('30', '#ffffff', '#d8302c', .5), ('호두과자', '#6a3a24', '#ffe9c0', 1.5), ('어묵 · 붕어빵', '#f2c02c', '#7a2a10', 1.3), ('P', '#1f66d0', '#ffffff', .6)]): job(f'm_pl{i}', plate, t, bg, fg, w, .6 if t in ('버스', 'P') else .5 if t == '30' else .42)
# ── 이어지는 무늬: 나뭇잎·지붕·땅. 위에서 본 것도 같은 방식(앞에서 찍음) ──
def tile(name, kind, w, h, px, seed):
    R = random.Random(seed); back = lambda c, y=.05: box(-.4, y, -.4, w + .8, .1, h + .8, mat(c, .95))
    def wrap(f, n, m=.2):   # 가장자리에 걸친 것은 반대쪽에도
        for _ in range(n):
            x, z = R.random() * w, R.random() * h; k = f(x, z)
            for dx in (-w, 0, w):
                for dz in (-h, 0, h):
                    if -m < x + dx < w + m and -m < z + dz < h + m: k(x + dx, z + dz)
    if kind in ('leaf', 'pine', 'fall'):
        import bmesh; back({'leaf': '#2f5230', 'pine': '#1f3f30', 'fall': '#7a4a26'}[kind], .2); C = {'leaf': (.75, 1.25), 'pine': (.8, 1.2), 'fall': (.75, 1.2)}[kind]
        b = bmesh.new(); L = [(0, 0, 0), (.42, .06, .35), (.5, .02, 1), (0, .1, 1.6), (-.5, .02, 1), (-.42, .06, .35)]; me = bpy.data.meshes.new('l'); me.from_pydata([(x * .09, y * .09, z * .09) for x, y, z in L] if kind != 'pine' else [(-.004, 0, 0), (.004, 0, 0), (.001, 0, .15), (-.001, 0, .15)], [], [(0, 1, 2, 3, 4, 5)] if kind != 'pine' else [(0, 1, 2, 3)])
        def leaf(x, z):
            d = R.random(); y = d * .2; v = C[0] + (C[1] - C[0]) * R.random() + (1 - d) * .2; col = tuple(round(q * v, 2) for q in (R.choice([(.20, .40, .09), (.16, .36, .10), (.28, .44, .10)]) if kind == 'leaf' else (.09, .24, .12) if kind == 'pine' else R.choice([(.84, .36, .05), (.88, .52, .08), (.70, .24, .05), (.62, .38, .12)]))); rot = (R.uniform(-.7, .7), R.random() * 6.283, R.uniform(-.7, .7)); s = R.uniform(.62, 1.0) if kind != 'pine' else R.uniform(.8, 1.35)
            def k(a, b): o = bpy.data.objects.new('l', me.copy()); o.data.materials.append(mat(col, .7)); o.location = (a, y - .04, b); o.rotation_euler = rot; o.scale = (s, s, s); bpy.context.scene.collection.objects.link(o)
            return k
        wrap(leaf, 760 if kind != 'pine' else 1100)
    if kind == 'asph':
        back('#77767c', .02); wrap(lambda x, z: (lambda r, c: lambda a, b: ball(a, .022, b, r, c))(R.uniform(.008, .018), mat(R.choice(['#6a6970', '#84838a', '#94939a', '#5e5d66', '#7c7b84']), .95)), 520, .03)
    if kind == 'pave':   # 서울식 회색 보도블록
        back('#77716c', .03); nx, nz = 8, 8; bw, bh = w / nx, h / nz; T = {}
        for j in range(-1, nz + 1):
            for i in range(-1, nx + 1): t = T.setdefault((i % nx, j % nz), R.choice([.60, .64, .68, .72, .57]) + R.random() * .04); k = R.random() * .003; box(i * bw + (bw / 2 if j % 2 else 0) + .004, k, j * bh + .004, bw - .008, .05, bh - .008, mat(tuple(round(q, 2) for q in (t * 1.03, t, t * .96)), .9), .006)
    if kind == 'brick2':   # 붉은 보도블록(헤링본 대신 엇갈림)
        back('#7a5a50', .03); nx, nz = 6, 12; bw, bh = w / nx, h / nz; T = {}
        for j in range(-1, nz + 1):
            for i in range(-1, nx + 1): t = T.setdefault((i % nx, j % nz), R.uniform(.82, 1.1)); box(i * bw + (bw / 2 if j % 2 else 0) + .004, 0, j * bh + .004, bw - .008, .05, bh - .008, mat(tuple(round(q * t, 2) for q in (.52, .29, .22)), .9), .006)
    if kind == 'tact': back('#d8a428', .01); [cyl(.05 + i * .1, .012, .05 + j * .1, .034, .022, '#f0bc38', .026, 'y') .__setattr__('rotation_euler', (math.pi / 2, 0, 0)) for i in range(int(w / .1)) for j in range(int(h / .1))]
    if kind == 'grass':
        back('#4f6a3c', .06); me = bpy.data.meshes.new('g'); me.from_pydata([(-.006, 0, 0), (.006, 0, 0), (.001, -.03, .08)], [], [(0, 1, 2)])
        def bl(x, z): c = mat(tuple(round(q * R.uniform(.7, 1.25), 2) for q in (.23, .36, .15)) if R.random() < .86 else (.46, .40, .20), .9); rot = (R.uniform(-1.2, -.2), R.random() * 6.28, 0); y = R.uniform(0, .05); return lambda a, b: obj(me.copy(), c, (a, y, b), rot)
        wrap(bl, 1500, .09)
    if kind == 'conc': back('#a3a09c', 0); [box(i * w / 2 - .006, -.001, -.2, .012, .02, h + .4, '#7c7976') for i in range(3)]; wrap(lambda x, z: (lambda r: lambda a, b: ball(a, .0, b, r, '#96938e', (1, .1, 1)))(R.uniform(.01, .03)), 60)
    if kind == 'urea':   # 옥상 초록 방수
        back((.20, .40, .27), 0); wrap(lambda x, z: (lambda r, c: lambda a, b: ball(a, 0, b, r, c, (1, .02, 1)))(R.uniform(.05, .16), mat(R.choice([(.18, .37, .25), (.23, .44, .30), (.21, .39, .28)]), .8)), 40, .2)
    if kind == 'slab': back('#8c8a86', .03); nx = 4; bw = w / nx; [box(i * bw + .006, 0, j * bw + .006, bw - .012, .05, bw - .012, mat((lambda t: (t, t, t * .97))(round(.46 + ((i * 5 + j * 3) % 4) * .025, 3)), .9), .006) for i in range(-1, nx + 1) for j in range(-1, int(h / bw) + 2)]
    if kind == 'mural':
        back('#8fc6e0', 0); [box(R.random() * w, -.004, 0, R.uniform(.12, .3), .02, R.uniform(.2, .55), R.choice(['#f2c84a', '#ef8a5a', '#f4f0e4', '#e0708a', '#6aa86a']), .02) for _ in range(9)]; [ball(R.random() * w, 0, h * .8, .09, '#ffffff', (1.7, .1, .6)) for _ in range(5)]
    if kind == 'wood': [box(-.1, 0, j * h / 5 + .004, w + .2, .05, h / 5 - .008, mat(tuple(round(q * R.uniform(.85, 1.15), 2) for q in (.42, .24, .13)), .8), .006) for j in range(5)]
    if kind == 'net':   # 초록 철망 울타리(뒤가 비치는 것은 구멍 대신 어둡게)
        back('#3a4a48', .06); m = mat('#3fa070', .5); [box(i * w / 12 - .006, .0, -.1, .012, .012, h + .2, m) for i in range(13)]; [box(-.1, .004, j * h / 8, w + .2, .012, .012, m) for j in range(9)]
    shot(name, w, h, px)
if GROUP == 'tile':
    for n, k, w, h, px in [('t_leaf', 'leaf', 1.2, 1.2, 213.33), ('t_pine', 'pine', 1., 1., 256), ('t_fall', 'fall', 1.2, 1.2, 213.33), ('g_asph', 'asph', 2., 2., 256), ('g_pave', 'pave', 1.6, 1.6, 320), ('g_brick', 'brick2', 1.6, 1.6, 320), ('g_tact', 'tact', .4, .4, 320), ('g_grass', 'grass', 1.6, 1.6, 320), ('g_conc', 'conc', 2.4, 2.4, 213.33), ('g_fall', 'fall', 1.2, 1.2, 426.67), ('t_urea', 'urea', 1.4, 1.4, 128), ('t_slab', 'slab', 1.4, 1.4, 128), ('t_mural', 'mural', 2.4, .6, 128), ('t_wood', 'wood', 1., .5, 128), ('t_net', 'net', 1.2, .8, 160)]: job(n, tile, k, w, h, px, 4)
if GROUP == 'area':   # 구역이 따로 굽는 조각: areas/<구역>_cells.py 안에서 job('m_이름', 함수, …)
    for q in sorted(__import__('glob').glob(os.path.dirname(os.path.abspath(__file__)) + '/areas/*_cells.py')): exec(compile(open(q).read(), q, 'exec'))
for i, (n, f, a) in enumerate(JOBS):
    if i % PART[1] != PART[0] or (ONLY and ONLY not in n) or (not ONLY and os.path.exists(f'{OUT}/{n}.json')): continue
    reset(); f(n, *a)
print('끝', GROUP, PART, len(JOBS))
