# 섬 마스코트 자세 그림 굽기 (시안과 같은 무광 점토) — 먼저 node tools/bake-mascots.js 로 모양을 꺼낸 뒤
#   python bake_mascots.py jr|mg|bk|bk-back [샘플 28] [몇 번째만: 0,4,12]   → .work/masc/<번호>.png (몸) · <번호>s.png (바닥 그림자)
#     빠르게: TH=1 로 넷을 동시에 — 마지막 인자에 0::4, 1::4 처럼 나눠 줌
#   python bake_mascots.py pack [화질 80]                            → public/img/baked/<게임>/mascots[-back].webp + mascot.js 의 SHEETS 표
import sys, os, json, base64; D0 = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D0)
WORK0 = os.environ.get('STAGE_WORK', os.path.join(D0, '.work')); MD = WORK0+'/masc'; JOBS = json.load(open(MD+'/jobs.json'))
PAD, SHX, SHY = .03, .55, .10             # 한 장에 담는 범위 = 몸이 보이는 자리 + 여백, 그림자는 오른쪽·아래로 더 (세계 단위)
SH = {'jr': ('#6a2a3c', .62), 'mg': ('#6a4a3a', .55), 'bk': ('#1f4a34', .6)}      # 바닥 그림자 색·진하기
ZOOM = {'jr': .86, 'mg': 1, 'bk': .9}      # pack 때 줄이는 배율 (1080p 화면에서 1:1 쯤)

def bake(sheet, spp, pick):
    import kit; from kit import bpy, clay, sc, COL, sky, sun, area, hexc, radians, sin, cos, tau, Vector
    import bmesh, numpy as np
    r = sc.render; c = sc.cycles; r.engine = 'CYCLES'; c.device = 'CPU'; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.sample_clamp_indirect = 4; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.15; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('TH', '4')); r.use_persistent_data = False
    # 게임 배경과 같은 하늘·해 (bake_jr.py light · bake_mg.py · bake_bk.py)
    if sheet == 'jr': sky('#f58fae', '#ffdca8', 1., '#ffe4de', .8); sun((-6, -3.5, 5.0), 2.9, '#ffd3a6', 6); area((-4, -8.5, 6.2), (0, 0, .7), 430, 5.6, '#ffe0d6'); gc = '#d99a68'
    elif sheet == 'mg': sky(top='#4fb4f0', hor='#dcf6ff'); sun((-5, -6, 10)); gc = '#f2dca8'
    else: sky(); sun((-5, -5, 8)); gc = '#cfd0a4'      # 잔디 그대로면 초록이 몸에 배어 탁해짐
    def plane(m): bpy.ops.mesh.primitive_plane_add(size=30); o = bpy.context.object; o.data.materials.append(m); return o
    floor = plane(clay(gc, .9, 0, 0, sheen=0)); floor.visible_camera = False; catch = plane(clay(gc, .9, 0, 0, sheen=0)); catch.is_shadow_catcher = True
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); COL.objects.link(cam); sc.camera = cam; cd.type = 'ORTHO'
    cache = {}
    def mat(p):
        k = (*[round(v, 4) for v in p['c']], p['basic'], round(p['rough'], 2), round(p['metal'], 2))
        if k in cache: return cache[k]
        m = bpy.data.materials.new('m'); m.use_nodes = True; I = m.node_tree.nodes['Principled BSDF'].inputs; col = (*p['c'], 1); I['Base Color'].default_value = col
        if sum(p['c']) < .12: I['Roughness'].default_value = .28; I['Coat Weight'].default_value = .5                                  # 눈·눈썹
        elif p['basic']: I['Roughness'].default_value = .6; I['Emission Color'].default_value = col; I['Emission Strength'].default_value = .25   # 볼·눈 반짝임
        else:
            I['Roughness'].default_value = .58; I['Subsurface Weight'].default_value = .2; I['Subsurface Radius'].default_value = (1, .5, .4); I['Subsurface Scale'].default_value = .04; I['Sheen Weight'].default_value = .3
            I['Emission Color'].default_value = col; I['Emission Strength'].default_value = .07
            if p['metal'] > .3: I['Metallic'].default_value = .3; I['Roughness'].default_value = .4
        cache[k] = m; return m
    arr = lambda s, t: np.frombuffer(base64.b64decode(s), t)
    jobs = [j for j in JOBS if j['sheet'] == sheet]; jobs = eval('jobs[%s]' % pick) if ':' in pick else [jobs[int(i)] for i in pick.split(',')] if pick else jobs
    for j in jobs:
        root = kit.empty((0, 0, 0), (0, 0, j['rot'])); objs = [root]; bb = []
        e = j['tilt']; a = j['at']; A = Vector((a[0], -a[2], a[1])); up = Vector((0, sin(e), cos(e))); ri = Vector((1, 0, 0)); fw = Vector((0, cos(e), -sin(e)))
        for p in json.load(open('%s/%d.json' % (MD, j['id']))):
            V = arr(p['v'], '<f4').reshape(-1, 3); cr, sr = cos(j['rot']), sin(j['rot']); q = np.stack([V[:, 0]*cr-V[:, 1]*sr-A.x, V[:, 0]*sr+V[:, 1]*cr-A.y, V[:, 2]-A.z], 1); u, v = q[:, 0], q@np.array(up); bb.append((u.min(), v.min(), u.max(), v.max()))
            me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], arr(p['i'], '<u4').reshape(-1, 3).tolist())
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
            for f in me.polygons: f.use_smooth = True
            me.set_sharp_from_angle(angle=radians(50)); me.materials.append(mat(p)); o = bpy.data.objects.new('m', me); COL.objects.link(o); o.parent = root; objs.append(o)
        # 카메라: 기준점(at)이 화면 (0, 0) 에 오게, tilt 만큼 내려다봄
        bb = np.array(bb); sh = j['shadow']; x0, y0 = bb[:, 0].min()-PAD, bb[:, 1].min()-PAD-sh*SHY; x1, y1 = bb[:, 2].max()+PAD+sh*SHX, bb[:, 3].max()+PAD; w, h = round((x1-x0)*j['ppu']), round((y1-y0)*j['ppu']); x1, y0 = x0+w/j['ppu'], y1-h/j['ppu']
        cd.sensor_fit = 'HORIZONTAL'; cd.ortho_scale = x1-x0; json.dump([-x0*j['ppu'], y1*j['ppu']], open('%s/%d.at.json' % (MD, j['id']), 'w'))
        cam.location = A+ri*(x0+x1)/2+up*(y0+y1)/2-fw*20; cam.rotation_euler = (tau/4-e, 0, 0)
        r.resolution_x = w; r.resolution_y = h; r.resolution_percentage = 100; catch.hide_render = True; c.samples = spp; r.filepath = '%s/%d.png' % (MD, j['id']); bpy.ops.render.render(write_still=True)
        if j['shadow'] and not (os.environ.get('KEEP_SHADOW') and os.path.exists('%s/%ds.png' % (MD, j['id']))):   # KEEP_SHADOW=1 이면 그림자는 구워 둔 것 그대로
            catch.hide_render = False; floor.hide_render = True
            for o in objs[1:]: o.visible_camera = False
            c.samples = 12; r.resolution_percentage = 50; r.filepath = '%s/%ds.png' % (MD, j['id']); bpy.ops.render.render(write_still=True); floor.hide_render = False
        for o in objs[1:]: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
        bpy.data.objects.remove(root)
    print('DONE', sheet, len(jobs))

def pack(q):
    from PIL import Image, ImageFilter; import numpy as np, re
    ROOT = os.path.join(D0, '../../..'); T = {}
    for sheet in ('jr', 'mg', 'bk', 'bk-back'):
        zoom, name = ZOOM[sheet[:2]], sheet[:2]+'/mascots'+sheet[2:]; cells = []
        for j in [j for j in JOBS if j['sheet'] == sheet]:
            f = '%s/%d.png' % (MD, j['id'])
            if not os.path.exists(f): print('없음', f); continue
            a = np.asarray(Image.open(f).convert('RGBA')).astype(float)/255; al = a[..., 3:4]; rgb = a[..., :3]
            if j['shadow'] and os.path.exists(f[:-4]+'s.png'):
                col, op = SH[sheet[:2]]; s = np.asarray(Image.open(f[:-4]+'s.png').convert('RGBA').resize((a.shape[1], a.shape[0]), Image.LANCZOS)).astype(float)[..., 3:4]/255*op; s = np.asarray(Image.fromarray((s[..., 0]*255).astype('uint8')).filter(ImageFilter.GaussianBlur(j['ppu']/70))).astype(float)[..., None]/255
                hh, ww = s.shape[:2]; s = s*np.clip((ww-np.arange(ww))/(.34*j['ppu']), 0, 1)[None, :, None]*np.clip((hh-np.arange(hh))/(.07*j['ppu']), 0, 1)[:, None, None]; s[s < .016] = 0; cc = np.array([int(col[i:i+2], 16)/255 for i in (1, 3, 5)])
                oa = al+s*(1-al); rgb = np.where(oa > 0, (rgb*al+cc*s*(1-al))/np.maximum(oa, 1e-6), 0); al = oa
            im = Image.fromarray((np.concatenate([rgb, al], 2)*255+.5).clip(0, 255).astype('uint8'), 'RGBA'); ys, xs = np.where(al[..., 0] > .012); x0, x1, y0, y1 = xs.min(), xs.max()+1, ys.min(), ys.max()+1
            ox, oy = json.load(open(f[:-4]+'.at.json')); im = im.crop((x0, y0, x1, y1)); z = zoom*j.get('z', 1); w, h = max(1, round(im.width*z)), max(1, round(im.height*z)); im = im.resize((w, h), Image.LANCZOS, reducing_gap=3) if z != 1 else im; cells.append((j, im, round((ox-x0)*w/(x1-x0), 1), round((oy-y0)*h/(y1-y0), 1)))
        if not cells: continue
        W = 2048; order = sorted(range(len(cells)), key=lambda i: -cells[i][1].height); pos = {}; x = y = h = 0      # 키 큰 것부터 한 줄씩
        for i in order:
            w, hh = cells[i][1].size
            if x+w+2 > W: x = 0; y += h+2; h = 0
            pos[i] = (x, y); x += w+2; h = max(h, hh)
        at = Image.new('RGBA', (W, y+h)); tab = {}
        for i, (j, im, ax, ay) in enumerate(cells): at.paste(im, pos[i]); [tab.setdefault(k, [round(j['ppu']*zoom*j.get('z', 1), 1)]).append([*pos[i], *im.size, ax, ay]) for k in (j['key'], j.get('also')) if k]
        out = os.path.normpath('%s/public/img/baked/%s.webp' % (ROOT, name)); at.save(out, 'WEBP', quality=q, alpha_quality=80, method=6); print(out, at.size, os.path.getsize(out)//1024, 'KB', len(cells)); T[name] = tab
    p = os.path.normpath(ROOT+'/public/clay/mascot.js'); s = open(p, encoding='utf8').read(); num = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']')
    body = '\n'.join("    '%s': {\n%s\n    }," % (sh, '\n'.join("      '%s': %s," % (k, num(v)) for k, v in t.items())) for sh, t in T.items())
    s2 = re.sub(r'(/\* SHEETS.*?\*/\n).*?( *// SHEETS 끝)', lambda m: m.group(1)+body+'\n'+m.group(2), s, flags=re.S); open(p, 'w', encoding='utf8').write(s2); print('mascot.js SHEETS', 'updated' if s2 != s else 'same')

if __name__ == '__main__':
    if sys.argv[1] == 'pack': pack(int(sys.argv[2]) if len(sys.argv) > 2 else 80)
    else: bake(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 28, sys.argv[3] if len(sys.argv) > 3 else '')
