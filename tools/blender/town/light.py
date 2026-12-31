"""빛 굽기(Cycles): geom.npz + lights.json → light.npz(면마다 모서리 빛) + ground.npy(땅 빛 지도). python light.py <일거리 폴더> <face|ground> [표본 수] [땅 크기]
그림은 안 굽고 빛만 구움. 무늬(p0·p1)는 여러 벽이 나눠 쓰므로 가까이서도 또렷하고, 폰은 구운 결과만 그림"""
import bpy, sys, json, math, os, time; import numpy as np
W, MODE = sys.argv[1:3]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 64; GP = int(sys.argv[4]) if len(sys.argv) > 4 else 2048; TH = int(os.environ.get('TH', 4)); t0 = time.time(); Z = np.load(W + '/geom.npz'); J = json.load(open(W + '/lights.json')); names = list(Z['names']); cj = {}
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from geo import cells; from look import DUSK, SKY, AMB, MOON, LAMP, SHOP, LAMPC
CI = cells(W); avg = np.array([CI[n]['avg'] for n in names]); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = SPP; c.max_bounces = 4; c.diffuse_bounces = 3; c.use_adaptive_sampling = False; c.use_denoising = False; s.render.threads_mode = 'FIXED'; s.render.threads = TH; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 0
B = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)   # 게임 → 블렌더 좌표
def node(m, kind, **k): n = m.node_tree.nodes.new(kind); [setattr(n, a, v) for a, v in k.items()]; return n
def base(name, attr=None, col=(.3, .3, .3)):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = node(m, 'ShaderNodeOutputMaterial'); d = node(m, 'ShaderNodeBsdfDiffuse'); t.links.new(d.outputs[0], o.inputs[0]); d.inputs[0].default_value = (*col, 1)
    if attr: a = node(m, 'ShaderNodeAttribute', attribute_name=attr); t.links.new(a.outputs['Color'], d.inputs[0])
    return m
def mesh(name, P, tri, mat, col=None, uv=None):   # P (n,4,3) 네모(세모는 앞 세 점)
    n = len(P); lt = np.where(tri, 3, 4); ls = np.concatenate([[0], np.cumsum(lt)[:-1]]); m = np.ones((n, 4), bool); m[tri, 3] = False; V = B(P)[m]; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(len(V)); me.loops.foreach_set('vertex_index', np.arange(len(V), dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', ls.astype(np.int32)); me.polygons.foreach_set('loop_total', lt.astype(np.int32)); me.update(calc_edges=True)
    if col is not None: a = me.attributes.new('tint', 'FLOAT_COLOR', 'FACE'); a.data.foreach_set('color', np.concatenate([col, np.ones((n, 1))], 1).astype(np.float32).ravel())
    if uv is not None: u = me.uv_layers.new(name='bake'); u.data.foreach_set('uv', uv[m].astype(np.float32).ravel())
    me.materials.append(mat); o = bpy.data.objects.new(name, me); s.collection.objects.link(o); return o
P, tri, T, E, CC = Z['P'], Z['tri'], Z['T'], Z['E'], Z['C']; col = np.clip(T * avg[CC], .0, .9); lit = E > .5
if DUSK: q = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); z = np.linalg.norm(q, axis=1) < 1e-9; q[z] = np.cross(P[z, 2] - P[z, 0], P[z, 3] - P[z, 0]); P = P + (q / np.maximum(1e-12, np.linalg.norm(q, axis=1))[:, None])[:, None] * .003   # 앞뒤가 똑같은 자리에 겹친 천·판이 서로 빛을 막지 않게 살짝 띄움
# 하늘: 지평선 분홍보라 → 꼭대기 남색
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; tc = t.nodes.new('ShaderNodeTexCoord'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); cr = t.nodes.new('ShaderNodeValToRGB'); t.links.new(tc.outputs['Generated'], sx.inputs[0]); t.links.new(sx.outputs[2], cr.inputs[0]); t.links.new(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements; e[0].color = (.66, .30, .56, 1); e[1].color = (.09, .10, .46, 1); e[1].position = .8; q = e.new(.25); q.color = (.34, .20, .58, 1); bg.inputs[1].default_value = .74
if DUSK:
    while len(e) > 2: e.remove(e[1])
    e[0].position, e[0].color, e[1].position, e[1].color = 0, (*SKY[0][1:], 1), 1, (*SKY[-1][1:], 1); bg.inputs[1].default_value = AMB
    for p, *q in SKY[1:-1]: e.new(p).color = (*q, 1)
def sun(col, en, el, az, ang): l = bpy.data.lights.new('s', 'SUN'); l.energy = en; l.color = col; l.angle = ang; o = bpy.data.objects.new('s', l); o.rotation_euler = (math.radians(90 - el), 0, math.radians(az)); s.collection.objects.link(o)
sun((.60, .72, 1), MOON, 40, 205, .06) if DUSK else sun((.62, .60, 1), 1.0, 46, 205, .10)   # 달빛: 북서쪽에서
for x, y, z in J['lamps']: l = bpy.data.lights.new('l', 'SPOT'); l.energy = LAMP if DUSK else 1500; l.color = LAMPC if DUSK else (1, .60, .27); l.spot_size = 2.5 if DUSK else 2.35; l.spot_blend = 1.0; l.shadow_soft_size = .16; o = bpy.data.objects.new('l', l); o.location = (x, -z, y - .06); s.collection.objects.link(o)
# 가게·간판·창에서 나오는 빛: 앞쪽으로만 비추는 판
L = [q for q in J['light']]; LP, LC = [], []
for p, sz, n, cl, en in L:
    p = np.array(p); n3 = np.array([0, -1., 0]) if n is None else np.array([n[0], 0, n[-1]], float); n3 /= np.linalg.norm(n3); u = np.array([1., 0, 0]) if n is None else np.array([n3[2], 0, -n3[0]]); v = np.cross(n3, u); a, b = u * sz[0] / 2, v * sz[1] / 2; LP.append([p - a - b, p + a - b, p + a + b, p - a + b]); LC.append(np.array(cl) * en)
m = bpy.data.materials.new('em'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = node(m, 'ShaderNodeOutputMaterial'); em = node(m, 'ShaderNodeEmission'); tr = node(m, 'ShaderNodeBsdfTransparent'); mx = node(m, 'ShaderNodeMixShader'); g = node(m, 'ShaderNodeNewGeometry'); a = node(m, 'ShaderNodeAttribute', attribute_name='tint'); t.links.new(a.outputs['Color'], em.inputs[0]); em.inputs[1].default_value = SHOP if DUSK else 3.0; t.links.new(g.outputs['Backfacing'], mx.inputs[0]); t.links.new(em.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); m.cycles.emission_sampling = 'FRONT'
ob = mesh('lights', np.array(LP), np.zeros(len(LP), bool), m, np.array(LC)); ob.visible_camera = False
def bake(o, img, mat):
    n = node(mat, 'ShaderNodeTexImage'); n.image = img; mat.node_tree.nodes.active = n; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; r = s.render.bake; r.use_pass_direct = r.use_pass_indirect = True; r.use_pass_color = False; r.margin = 0; r.use_clear = True; bpy.ops.object.bake(type='DIFFUSE'); a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(img.size[1], img.size[0], 4)[..., :3]
gm = base('ground', None, (.30, .27, .30)); X0, Z0, X1, Z1 = J['area']; face = base('face', 'tint')
if MODE == 'face':
    ix = np.flatnonzero(~lit); rest = np.flatnonzero(lit); K = 2; n = len(ix); side = math.ceil(math.sqrt(n)); S = side * K; cx, cy = np.arange(n) % side, np.arange(n) // side; uv = np.zeros((n, 4, 2)); tq = tri[ix]
    for i, (a, b) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[:, i, 0] = cx * K + a * K; uv[:, i, 1] = cy * K + b * K
    for i, (a, b) in enumerate(((-.1, -.1), (2.3, -.1), (-.1, 2.3))): uv[tq, i] = np.stack([cx[tq] * K + a, cy[tq] * K + b], 1)   # 세모: 세 점이 다 들어오게 조금 넘침(옆 칸 가운데에는 안 닿음)
    uv[tq, 3] = uv[tq, 2]; eps = .02; ctr = uv.mean(1, keepdims=True); uv = np.where(tq[:, None, None], uv, ctr + (uv - ctr) * (1 - eps)) / S; o1 = mesh('faces', P[ix], tq, face, col[ix], uv); len(rest) and mesh('rest', P[rest], tri[rest], base('r', 'tint'), col[rest]); mesh('gr', np.array([[[X0, -.05, Z1], [X1, -.05, Z1], [X1, -.05, Z0], [X0, -.05, Z0]]]), np.array([False]), gm)
    im = bpy.data.images.new('b', S, S, alpha=False, float_buffer=True); a = bake(o1, im, face); g3 = lambda i, j: a[(cy * K + j).astype(int), (cx * K + i).astype(int)]; out = np.ones((len(P), 4, 3), np.float32); q = np.stack([g3(0, 0), g3(1, 0), g3(1, 1), g3(0, 1)], 1); q[tq, 3] = q[tq, 2]; lo, hi = q.min(1, keepdims=True), q.max(1, keepdims=True); e = q.copy(); nt = ~tq; o = q[nt]; e[nt] = np.stack([2.25 * o[:, i] - .75 * o[:, (i + 1) % 4] - .75 * o[:, (i + 3) % 4] + .25 * o[:, (i + 2) % 4] for i in range(4)], 1); q = np.clip(e, lo * .55, hi * 1.35)
    # 같은 자리·같은 방향 모서리는 평균(이음매가 안 보이게)
    N = Z['N'][ix]; key = np.concatenate([np.round(P[ix] * 40), np.round(N * 3)], -1).reshape(-1, 6).astype(np.int32); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); f = q.reshape(-1, 3); cnt = np.bincount(inv); v = np.stack([np.bincount(inv, f[:, k]) / cnt for k in range(3)], 1); q4 = inv.reshape(-1, 4); e = np.concatenate([q4[:, [i, (i + 1) % 4]] for i in range(4)]); e = e[e[:, 0] != e[:, 1]]; e = np.concatenate([e, e[:, ::-1]]); dg = np.maximum(1, np.bincount(e[:, 0], minlength=len(v)))
    for _ in range(int(os.environ.get('SMOOTH', 2))): v = v * .5 + np.stack([np.bincount(e[:, 0], v[e[:, 1], k], len(v)) / dg for k in range(3)], 1) * .5   # 같은 벽의 이웃 모서리와 섞어 잡음·사선 얼룩을 지움
    f = v[inv]; out[ix] = f.reshape(-1, 4, 3); np.savez(W + '/light.npz', L=out); print('면 빛', n, S, '가운데값', np.median(f, 0).round(3), '95%', np.percentile(f, 95, 0).round(2), round(time.time() - t0), '초')
else:
    gp = mesh('gr', np.array([[[X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0]]]), np.array([False]), gm, None, np.array([[[0, 0], [1, 0], [1, 1], [0, 1]]], float)); mesh('faces', P, tri, face, col); im = bpy.data.images.new('g', GP, GP, alpha=False, float_buffer=True); a = bake(gp, im, gm); np.save(W + '/ground.npy', a); print('땅 빛', GP, '가운데값', np.median(a.reshape(-1, 3), 0).round(3), '95%', np.percentile(a.reshape(-1, 3), 95, 0).round(2), round(time.time() - t0), '초')
