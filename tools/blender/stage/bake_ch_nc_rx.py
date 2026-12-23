# 의자 뺏기·눈치게임·반응속도 결투 배경 굽기 (게임 화면 카메라에 맞춘 확정본)
#   python bake_ch_nc_rx.py <조각> <배율> <샘플>      예: python bake_ch_nc_rx.py ch.stage 0.33 8  (미리보기) · ch.stage 1 48 (확정)
#   결과: .work/out/<조각>.png → python bake_ch_nc_rx.py webp <조각> [품질] [투명도 품질]  → public/img/baked/<게임>/<이름>.webp
# 좌표: 게임 쪽(ch-host.html 등)과 똑같은 식을 쓴다.  기준 그림 1920×1080,  화면 px = P0 + f·(가로, 세로)/깊이,  f = D·ppu
#   카메라는 무대 바닥 한가운데 (0, 0, FZ) 를 거리 D 에서 e 도 내려다보고, 그 점이 기준 그림의 P0 에 온다 (ppu = 그 자리에서 1칸 = 몇 px)
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ARG = sys.argv[1:]; OUT = os.path.join(os.environ.get('STAGE_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '.work')), 'out'); PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/img/baked')
if ARG[0] == 'webp':
    from PIL import Image
    n = ARG[1]; q = int(ARG[2]) if len(ARG) > 2 else 82; g, p = n.split('.'); im = Image.open('%s/%s.png' % (OUT, n)); os.makedirs(PUB+'/'+g, exist_ok=True); f = '%s/%s/%s.webp' % (PUB, g, p)
    if n in ('ch.chair', 'nc.fan'):   # 그림자 꼬리가 옆 칸으로 넘어가 잘려 보이지 않게, 칸 양 끝에서 서서히 사라지게
        from PIL import ImageChops
        cw = im.width/(3 if n == 'ch.chair' else 4); row = Image.new('L', (im.width, 1)); ss = lambda t: (lambda u: u*u*(3-2*u))(min(1, max(0, t)))
        row.putdata([round(255*ss(((x+.5)/cw % 1-.05)/.1)*ss((.97-(x+.5)/cw % 1)/.2)) for x in range(im.width)]); im.putalpha(ImageChops.multiply(im.getchannel('A'), row.resize(im.size)))
    im.save(f, quality=q, method=6, alpha_quality=int(ARG[3]) if len(ARG) > 3 else 90, exact=False); print(f, im.size, os.path.getsize(f)//1024, 'KB'); sys.exit()
from kit import *
SC_, SPP = float(ARG[1]), int(ARG[2])
R = random.Random(3)
def gamecam(e, D, ppu, P0, frame, at=(0, 0, 0)):
    e = radians(e); x0, y0, x1, y1 = frame; W, H = x1-x0, y1-y0; f = D*ppu
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o
    o.location = (at[0], at[1]-D*cos(e), at[2]+D*sin(e)); o.rotation_euler = (Vector(at)-o.location).to_track_quat('-Z', 'Y').to_euler()
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = f*36/W; c.shift_x = (W/2-(P0[0]-x0))/W; c.shift_y = ((P0[1]-y0)-H/2)/W; c.clip_end = 600
    return round(W*SC_), round(H*SC_)
def bake(name, wh, alpha=None, exp=-.15):
    """alpha: None = 불투명, 'film' = 투명 배경 그대로, 함수 = 가림 그림(흰=보임)을 만들 재질 바꾸기"""
    os.makedirs(OUT, exist_ok=True); f = '%s/%s.png' % (OUT, name); sc.render.film_transparent = alpha == 'film'; sc.render.image_settings.color_mode = 'RGBA' if alpha == 'film' else 'RGB'
    render(f, *wh, SPP, exp)
    if callable(alpha):
        alpha(); m = f[:-4]+'_mask.png'; sc.view_settings.view_transform = 'Raw'; sc.view_settings.exposure = 0; sc.cycles.use_denoising = False; sc.cycles.samples = 24; sc.cycles.use_adaptive_sampling = False; sc.render.filepath = m; bpy.ops.render.render(write_still=True)
        from PIL import Image
        a = Image.open(m).convert('L').point([min(255, int((i/255)**.75*255+.5)) for i in range(256)]); im = Image.open(f).convert('RGB'); im.putalpha(feather(a)); im.save(f); os.remove(m)
def pale(name, k):      # 투명 조각의 바닥 그림자만 옅게
    from PIL import Image; f = '%s/%s.png' % (OUT, name); im = Image.open(f); im.putdata([(r, g, b, round(a*k)) if a < 252 and max(r, g, b) < 40 else (r, g, b, a) for r, g, b, a in im.getdata()]); im.save(f)
def feather(a, w=70):      # 조각의 왼쪽·오른쪽·아래 끝을 부드럽게 (창 비율이 달라 끝이 보여도 잘린 선이 안 생기게)
    from PIL import Image, ImageChops
    W, H = a.size; w = max(1, round(w*SC_)); q = Image.new('L', (W, H), 255); px = [min(255, round(255*(3*u*u-2*u*u*u))) for u in ((i+.5)/w for i in range(w))]
    row = Image.new('L', (W, 1), 255); row.putdata([px[min(i, W-1-i)] if min(i, W-1-i) < w else 255 for i in range(W)]); col = Image.new('L', (1, H), 255); col.putdata([px[H-1-j] if H-1-j < w else 255 for j in range(H)])
    return ImageChops.multiply(a, ImageChops.multiply(row.resize((W, H)), col.resize((W, H))))
def emat(v):
    m = bpy.data.materials.new('e'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (v, v, v, 1); nt.links.new(e.outputs[0], o.inputs[0]); return m, nt, e
def shore_mask(sea_o, shores, d0=1.0, d1=3.4):
    """섬·무대는 그대로 보이고, 바다는 물가에서 멀어질수록 사라지게"""
    def go():
        w, _, _ = emat(1.); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
        for n in sc.world.node_tree.nodes:
            if n.type == 'BACKGROUND': n.inputs[1].default_value = 0
        m, nt, e = emat(1.); N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord'); dm = None
        for cx, cy, rx, ry in shores:
            su = N('ShaderNodeVectorMath'); su.operation = 'SUBTRACT'; su.inputs[1].default_value = (cx, cy, 0); L(tc.outputs['Object'], su.inputs[0]); s2 = N('ShaderNodeVectorMath'); s2.operation = 'MULTIPLY'; s2.inputs[1].default_value = (1/rx, 1/ry, 0); L(su.outputs[0], s2.inputs[0])
            ln = N('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L(s2.outputs[0], ln.inputs[0]); o = N('ShaderNodeMath'); o.operation = 'MULTIPLY_ADD'; o.inputs[1].default_value = min(rx, ry); o.inputs[2].default_value = -min(rx, ry); L(ln.outputs['Value'], o.inputs[0])
            if dm is None: dm = o.outputs[0]
            else: mi = N('ShaderNodeMath'); mi.operation = 'MINIMUM'; L(dm, mi.inputs[0]); L(o.outputs[0], mi.inputs[1]); dm = mi.outputs[0]
        mr = N('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Min'].default_value = d0; mr.inputs['From Max'].default_value = d1; mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = 0; L(dm, mr.inputs[0]); L(mr.outputs[0], e.inputs[1])
        for o in bpy.data.objects:
            if o.type not in ('MESH', 'CURVE', 'FONT'): continue
            for s in o.material_slots: s.link = 'OBJECT'; s.material = m if o == sea_o else w
            if o == sea_o: o.data.materials.clear(); o.data.materials.append(m)
        for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(l)
    return go
def sea_bg(hz=.245, top='#4fb3f0', hor='#e2f7ff', isles=True, y0=-2):
    """하늘·바다·먼 섬 (무대 조각과 따로: 창 비율·대기실에 따라 무대만 옮긴다). hz = 수평선 높이(화면 비율)"""
    sky.h = 1-hz; sky(top, hor); sun((-5, -5, 8)); o = sea(-.5, [], '#8ff0e0', '#35d3da', '#1ea6e6', size=3000, y0=y0, far_d=75); b = o.data.materials[0].node_tree.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .16; b.inputs['Roughness'].default_value = .3
    f = 2150; p = math.degrees(math.atan((.5-hz)*1080/f)); c = look((0, -15, 6.3), (0, -15+cos(radians(p)), 6.3-sin(radians(p))), 2*math.degrees(math.atan(960/f)))
    if isles: far_isle(-9.2, 27, 1.7); far_isle(10.5, 33, 2.1); far_isle(24, 70, 2.6, palms=0); cloud(-9, 40, 9.4, 1.5); cloud(6.5, 42, 10.4, 1.8); cloud(17, 44, 8.9, 1.4); cloud(-19, 44, 11.0, 1.3)
    return round(1920*SC_), round(1080*SC_)

# ═════════ PART 7 의자 뺏기 ═════════
CH = dict(e=25, D=18, ppu=126, P0=(960, 664)); FZ = .86; K = .62     # K = 무대 앞뒤 납작함
def ch_bg(): bake('ch.bg', sea_bg())
def ch_stage():
    sky.h = .7; sky('#6cb8f5', '#ffe9f2'); sun((-5, -5, 8), ang=9); sh = [(0, .2, 9.7, 5.9)]; island(9.7, 5.9, .6, 0, 0, .2, .02, 15); so = sea(-.5, sh, y0=4)
    def disc(r, z, h, m, bev=.05): o = cyl((0, 0, z-h/2), r, h, m, bev=bev, v=128); o.scale = (1.12, K*1.12, 1); return o
    gold = clay('#ffc94a', .28, .1, 0, coat=.6, metal=.35); disc(5.85, .28, .4, clay('#ffd7e3', .6, .15, .04))
    for i in range(48): a = (i+.5)/48*tau; box((cos(a)*5.68*1.12, sin(a)*5.68*K*1.12, .44), (.80 if abs(sin(a)) > .5 else .62, .2, .5), clay('#ff8fae' if i % 2 else '#fff6ec', .55, .15, .03), (0, 0, math.atan2(cos(a)*K, -sin(a))), .05)
    disc(5.68, .72, .16, gold); disc(5.5, .78, .16, clay('#fff0f5', .55, .15, .04)); disc(5.25, .81, .1, clay('#cdbbff', .5, .15, .04, coat=.2)); disc(3.85, .84, .1, clay('#fff6ec', .55, .15, .04)); disc(3.7, .86, .1, clay('#b9f0e4', .5, .15, .04, coat=.2))
    for i in range(16): a = (i+.5)/16*tau; o = poly([(0, 0), (3.55*cos(a-.1), 3.55*sin(a-.1)), (3.55*cos(a+.1), 3.55*sin(a+.1))], .05, clay('#dcfaf1', .5, .15, .03), .875, .012); o.scale = (1.12, K*1.12, 1)
    for i in range(28):      # 도는 길 가운데 흰 점 (어느 쪽으로 도는지)
        a = (i+.5)/28*tau; o = cyl((cos(a)*4.6*1.12, sin(a)*4.6*1.12*K, .81), .085, .05, clay('#f1eaff', .5, .15, .02), bev=.02, v=32); o.scale = (1.5, .9, 1)
    BC = ('#ffd34d', '#fff0a8', '#ff9dbd'); [ball((cos(i/56*tau)*5.59*1.12, sin(i/56*tau)*5.59*1.12*K, .82), (.085,)*3, clay(BC[i % 3], .25, .3, 0, coat=.7), seg=20) for i in range(56)]    # 전구: 꺼진 모습만 (불빛은 게임이 박자에 맞춰)
    # 가운데 기둥 + 줄무늬 지붕: 뒤쪽 학생 머리 위로 높이 (기둥은 가늘게)
    pr = .20; cyl((0, 0, .96), .62, .22, clay('#ffd7e3', .5, .15, 0, coat=.4), .56, bev=.05).scale = (1.05, .8, 1); torus((0, 0, 1.07), .5, .05, gold, scl=(1.05, .8, 1))
    ZR = 3.55; RR = 1.62; cyl((0, 0, (ZR+1.0)/2), pr, ZR-1.0+.4, clay('#fff6ec', .4, .15, 0, coat=.4))
    [torus((0, 0, 1.32+i*.42), pr*1.0, .042, clay('#ff8fae' if i % 2 else '#ffc94a', .35, .1, 0, coat=.4)) for i in range(6)]
    for i in range(16):
        a0, a1 = i/16*tau, (i+1)/16*tau; me = bpy.data.meshes.new('rf'); N = 8; vs = []; fs = []
        for j in range(N+1):
            u = j/N; rr = .10+(RR-.1)*u; z = ZR+.88-.88*u**.75
            for a in (a0, a0*.75+a1*.25, (a0+a1)/2, a0*.25+a1*.75, a1): vs.append((cos(a)*rr, sin(a)*rr*.8, z+.05*u*sin((a-a0)/(a1-a0)*pi)))
        for j in range(N):
            for k in range(4): b = j*5+k; fs.append((b, b+1, b+6, b+5))
        me.from_pydata(vs, [], fs); smooth(me); o = add(bpy.data.objects.new('rf', me), clay('#ff8fae' if i % 2 else '#fff6ec', .6, .15, .03)); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .05
        am = (a0+a1)/2; ball((cos(am)*RR*1.0, sin(am)*RR*.8, ZR-.07), (.185, .07, .17), clay('#ffc94a' if i % 2 else '#8fd8ff', .5, .15, 0), (0, 0, am+pi/2), 20)
    torus((0, 0, ZR+.03), RR*.985, .035, gold, scl=(1, .8, 1)); ball((0, 0, ZR+.92), .12, gold); o = poly(star_pts(.25, .12), .09, gold, 0, .03); o.location = (0, 0, ZR+1.19); o.rotation_euler = (pi/2, 0, 0)
    for s in (-1, 1):       # 스피커 · 야자수 · 덤불 (음표는 게임이 띄움)
        box((s*7.35, 3.2, .85), (1.05, .8, 1.7), clay('#a78bfa', .45, .15, .02, coat=.3), (0, 0, -s*.25), .16)
        for z, r in ((1.2, .24), (.62, .36)): e = empty((s*7.35-s*.10, 2.79, z), (pi/2, 0, -s*.25)); torus((0, 0, 0), r, .06, clay('#ffcf4a', .35, .1, 0, coat=.4), par=e); ball((0, 0, 0), (r*.85, r*.85, .1), clay('#4a3f6b', .5, .1, 0), par=e)
        palm(s*8.55, 1.9, 3.1, -s*.55); palm(s*7.9, 4.3, 2.5, s*.5); bush(s*8.6, -.6, .9); bush(s*6.3, 4.6, 1.1); bush(s*4.7, 5.0, .8); rock(s*8.9, .9, .7)
    starfish(-7.3, -3.0, .3, .03, rot=.4); shell(7.2, -3.2, .4, .05); shell(-5.4, -4.6, .32, .05, '#cdbbff'); starfish(5.6, -4.7, .26, .03, '#ffc35c', 1.1)
    bake('ch.stage', gamecam(**{k: CH[k] for k in ('e', 'D', 'ppu', 'P0')}, frame=(-330, 90, 2250, 1300), at=(0, 0, FZ)), shore_mask(so, sh))
def ch_chair():     # 조개 의자 조각: 가로 = 왼쪽·가운데·오른쪽을 보는 의자, 세로 = 분홍·하늘·노랑·(닫힌 조개 셋)
    sky.h = .7; sky('#6cb8f5', '#ffe9f2', amb_s=1.15); sun((-5, -5, 8), 3.1, ang=12); C = [('#ffa9c2', '#ff8fb0'), ('#9fd8ff', '#7cc4fb'), ('#ffdd8f', '#ffcb5e')]
    bpy.ops.mesh.primitive_plane_add(size=40); g = bpy.context.object; g.is_shadow_catcher = True; CW, CHH = 250, 200; DX, DY = CW/126, CHH/126/sin(radians(CH['e']))     # 한 칸 250×200px, 발 = (125, 138)
    for r in range(4):
        for i in range(3):
            c, c2 = C[r if r < 3 else i]; m = clay(c, .26, .35, 0, coat=.8, sheen=.1); w = clay('#fffaf4', .35, .35, 0, coat=.5); e = empty(((i-1)*DX, (1.5-r)*DY, 0), (0, 0, (i-1)*.5 if r < 3 else 0))
            if r < 3:
                ball((0, 0, .15), (.52, .42, .16), m, par=e); torus((0, 0, .22), .43, .05, clay(c2, .3, .3, 0, coat=.7), scl=(1.05, .82, 1), par=e); ball((0, -.02, .25), (.42, .32, .10), w, par=e)
                h = empty((0, .27, .16), (pi/2-.2, 0, 0), par=e); n = 9
                for j in range(n):
                    q = (j-(n-1)/2)/((n-1)/2); a = pi/2+q*1.12; L_ = .82*(1-.16*abs(q)**1.5); ball((cos(a)*L_*.5, sin(a)*L_*.5, -.02*abs(q)), (L_*.52, .098, .085), m if j % 2 else w, (0, 0, a), par=h, seg=28)
                ball((0, .06, .03), (.2, .12, .12), clay(c2, .3, .3, 0, coat=.7), par=h, seg=24); [ball((s*.44, -.05, .2), (.09, .09, .09), clay('#fffdf8', .12, .4, 0, coat=1.), par=e, seg=24) for s in (-1, 1)]
            else:       # 닫힌 조개 (음악이 나오는 동안)
                for s in (0, 1):
                    n = 9
                    for j in range(n): q = (j-(n-1)/2)/((n-1)/2); a = -pi/2+q*1.15; L_ = .60*(1-.10*abs(q)**2); ball((cos(a)*L_*.45, .2+sin(a)*L_*.45, .12+s*.13-.02*abs(q)), (L_*.52, .082, .11 if s else .09), m if j % 2 else w, (0, 0, a), par=e, seg=24)
                ball((0, .24, .17), (.17, .09, .11), clay(c2, .3, .3, 0, coat=.7), par=e, seg=24)
    W = 3*CW; H = 4*CHH; f = CH['ppu']*1.0      # 정사영: 1칸 = 126px (기준 그림과 같은 크기)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = W/f; e = radians(CH['e']); o.location = (0, -40*cos(e), .33/cos(e)*cos(e)+40*sin(e)); o.rotation_euler = (pi/2-e, 0, 0)
    bake('ch.chair', (round(W*SC_), round(H*SC_)), 'film')
    pale('ch.chair', .62)
def ch_note():     # 스피커에서 떠오르는 음표 (분홍 홑음표 · 파랑 겹음표)
    sky(); sun((-5, -5, 8), ang=9)
    for x, c, dbl in ((-.62, '#ff7fa0', 0), (.5, '#5cb8ff', 1)):
        m = clay(c, .35, .2, 0, coat=.6); e = empty((x, 0, 0), (0, .12, 0))
        for dx in ((0, .52) if dbl else (0,)): ball((dx, 0, -.42), (.22, .14, .17), m, (0, .35, 0), par=e); cyl((dx+.17, 0, 0), .042, .84, m, par=e)
        box((.43, 0, .42), (.60, .1, .14), m, (0, -.06, 0), .04, e) if dbl else ball((.31, 0, .33), (.2, .07, .1), m, (0, .7, 0), par=e)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = 2.4; o.location = (0, -20, 0); o.rotation_euler = (pi/2, 0, 0)
    bake('ch.note', (round(240*SC_), round(120*SC_)), 'film')

# ═════════ PART 6 눈치게임 ═════════
NC = dict(e=22, D=18, ppu=122, P0=(960, 756)); NA, NB = 6.3, 4.0     # 광장 타원 반지름
NT = [(NA+.62+.66*k, NB+.62+.66*k, .40+.40*k) for k in range(3)]       # 돌계단 (가로·세로 반지름, 높이) — nc-host.html 의 STEP 과 같은 값
def nc_bg(): bake('nc.bg', sea_bg(.30))
def nc_stage():
    sky.h = .7; sky(); sun((-5, -5, 8), ang=9); sh = [(0, .75, 10.2, 7.3)]; island(10.2, 7.3, .6, 0, 0, .75, .02, 9); so = sea(-.5, sh, y0=4)
    st = [clay(c, .75, .08, .14, 9, .3, var=v, vs=2) for c, v in (('#fbe6d8', '#f0d3c3'), ('#f3dcee', '#e4c9e0'), ('#dfe8f8', '#cad7ec'))]
    for k, (a_, b_, h) in enumerate(NT):
        n = 26
        for i in range(n):
            a = pi*(.03+.94*(i+.5)/n); x, y = cos(a)*a_, sin(a)*b_+.1; ds = math.hypot(a_*sin(a), b_*cos(a))*pi*.94/n; box((x, y, h/2), (ds*1.0, .70, h), st[k], (0, 0, math.atan2(cos(a)*b_, -sin(a)*a_)), .06)
    o = cyl((0, 0, -.05), 1, .16, clay('#fff3df', .7, .1, .08), bev=.02, v=128); o.scale = (NA+.12, NB+.12, 1)
    cols = [['#ffb3c4', '#ffc7d3', '#ff9fb5'], ['#fff1d8', '#ffe7bf', '#fff8ea'], ['#a9e6e0', '#bff0ea', '#93dcd6'], ['#cfc0ff', '#dccfff', '#bfaefb'], ['#ffdf9a', '#ffe9b5', '#ffd27a']]
    pe = empty((0, 0, -.045), (0, 0, 0), (NA/5.4, NB/5.4, 1))
    for ring in range(1, 23):
        rr = ring*.245; n = max(6, int(rr*tau/.29))
        if rr > 5.42: continue
        for i in range(n):
            a = (i+.5*(ring % 2))/n*tau; x, y = cos(a)*rr, sin(a)*rr; d = Vector((x, y+4.7)); L = d.length; ang = math.atan2(d.x, d.y); inside = L < 8.6 and abs(ang) < 1.0; rib = int((ang+1.0)/(2/11)); e = rr/5.4
            pal = cols[3] if e > .93 else cols[2] if not inside else (cols[0] if rib % 2 else cols[1]); pal = cols[4] if (inside and L > 8.2) or L < .75 else pal
            box((x, y, .075+R.uniform(-.005, .005)), (round(rr*tau/n-.028, 2), .222, .05), clay(R.choice(pal), .42, .15, .02, coat=.35), (0, 0, a+pi/2), .02, pe)
    for s in (-1, 1): palm(s*8.35, .1, 3.1, -s*.55); palm(s*9.3, 3.4, 3.4, -s*.4); bush(s*7.7, -2.3, 1.1); bush(s*6.3, -4.1, .8); rock(s*8.5, -1.5, .8); bush(s*8.9, -3.4, .9)
    starfish(-5.0, -5.0, .3, .03, rot=.4); shell(5.0, -5.1, .4, .06); shell(-7.4, -4.4, .32, .05, '#cdbbff')
    bake('nc.stage', gamecam(**NC, frame=(-330, 90, 2250, 1330)), shore_mask(so, sh))
def nc_fan():      # 계단 응원단 (불가사리·해파리·물고기·물범) — 탈락한 학생이 앉으면 비켜 줌
    sky(); sun((-5, -5, 8), 3.4, ang=12); bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.is_shadow_catcher = True
    for i, a in enumerate(('fan_star', 'fan_jelly', 'fan_fish', 'fan_seal')): animal(a, (i-1.5)*1.25, 0, .8)
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = 5; e = radians(20); o.location = (0, -20*cos(e), .42+20*sin(e)); o.rotation_euler = (pi/2-e, 0, 0)
    bake('nc.fan', (round(640*SC_), round(160*SC_)), 'film'); pale('nc.fan', .5)
def nc_ball():     # 떠 있는 숫자 공: 노랑 · 빨강(걸렸을 때). 숫자는 화면 글자
    sky(); sun((-5, -5, 8), ang=9)
    for x, c in ((-1.1, '#ffcf4a'), (1.1, '#ff5f78')): ball((x, 0, 0), (.95,)*3, clay(c, .28, .2, 0, coat=.7), seg=64); torus((x, -.42, -.22), .74, .055, clay('#ffffff', .3, .1, 0, coat=.5), (pi/2-.42, 0, 0))
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); COL.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = 4.4; o.location = (0, -20, 0); o.rotation_euler = (pi/2, 0, 0)
    bake('nc.ball', (round(680*SC_), round(340*SC_)), 'film')

# ═════════ PART 8 반응속도 결투 ═════════
RX = dict(e=22, D=60, ppu=120, P0=(960, 810)); RXX, RYF, RYB = 7.45, -3.95, 5.77      # 무대 바닥 (반너비, 앞 끝, 뒤 끝). 줄마다 캐릭터 크기가 같아서 원근을 약하게
RLX, RLZ, RLY, RLR = 2.15, 3.21, 5.0, .915                                             # 신호등: 불 사이 간격, 가운데 높이, 깊이, 불 반지름
def rx_bg(): bake('rx.bg', sea_bg(.36))
def rx_stage():
    sky.h = .7; sky('#6cb8f5', '#e6f3ff'); sun((-5, -5, 8), ang=9); sh = [(0, .6, 11.6, 8.2)]; island(11.6, 8.2, .6, -.6, 0, .6, .02, 12); so = sea(-1.1, sh, y0=4)
    w, w2 = wood('#edb77f', '#c78750'), wood('#b97a4a', '#8d5835'); X, Yf, Yb = RXX, RYF, RYB; cream, pink = clay('#fff3e2', .6, .15, .06), clay('#ff8fa3', .6, .15, .06); gold = clay('#ffcf4a', .3, .1, 0, coat=.5)
    box((0, (Yf+Yb)/2, -.36), (2*X-.1, Yb-Yf-.1, .5), w2, bev=.05); n = 26
    for i in range(n): box(((i-(n-1)/2)*2*X/n, (Yf+Yb)/2, -.07), (2*X/n-.02, Yb-Yf, .14), w, bev=.02)
    n = 16; [box(((i-(n-1)/2)*2*X/n, Yf-.02, -.42), (2*X/n-.03, .1, .56), pink if i % 2 else cream, bev=.03) for i in range(n)]; box((0, Yf-.03, -.09), (2*X+.2, .22, .22), w2, bev=.05)
    dull = [clay('#ffd34d', .25, .3, 0, coat=.7), clay('#fff0b8', .25, .3, 0, coat=.7)]; [ball(((i-15)*2*X/30.4, Yf-.16, -.07), (.075,)*3, dull[i % 2], seg=20) for i in range(31)]      # 전구: 꺼진 모습 (불빛은 게임이)
    for s, c, c2 in ((-1, '#ff6f8f', '#ffc2d0'), (1, '#4f93ff', '#bcd8ff')):
        for r, m, z in ((2.05, c2, .015), (1.75, c, .03)): cyl((s*3.36, -2.55, z), r, .05, clay(m, .6, .15, .05), bev=.02, v=96).scale = (1, .62, 1)
        o = poly(star_pts(1.15, .55), .04, clay('#fff6ea', .6, .1, .05), .07, .015); o.location.x = s*3.36; o.location.y = -2.55; o.scale = (1, .62, 1)
        cyl((s*7.15, 5.5, 2.3), .17, 4.75, w2, bev=.04); ball((s*7.15, 5.5, 4.78), .26, gold)
        for i in range(8): cyl((s*(6.88-i*.225), 5.58+.05*(i % 2), 2.12), .165, 4.35-i*.03, clay(c, .75, .15, .05, sheen=.6), r2=.13)
        torus((s*6.1, 5.5, 1.35), .92, .075, gold, scl=(1, .36, 1))
        flag(s*8.35, 3.4, 3.1, c, -.6, s*-1, 1.0); palm(s*9.9, 6.1, 3.4, -s*.5, -.6); palm(s*10.4, 1.6, 2.7, -s*.5, -.6); bush(s*8.4, .8, 1.0, -.6); bush(s*8.7, -2.6, .9, -.6); rock(s*8.6, 2.6, .7, -.6)
    n = 13; [ball(((i-(n-1)/2)*1.09, 5.5, 4.2), (.60, .12, .42), pink if i % 2 else cream) for i in range(n)]
    box((0, 5.48, 4.49), (14.7, .28, .3), w2, bev=.08); [ball(((i-11)*.63, 5.30, 4.49), (.07,)*3, dull[i % 2], seg=20) for i in range(23)]
    # 큰 신호등 (불은 꺼진 유리. 켜진 불은 게임이 그 위에)
    cyl((0, 5.15, 1.05), .17, 2.2, clay('#fff3e2', .5, .1, 0, coat=.3)); cyl((0, 5.15, .06), .5, .14, clay('#ffd7e3', .5, .15, 0, coat=.4), .44, bev=.04); [torus((0, 5.15, .42+i*.42), .172, .05, clay('#ff8fa3', .5, .1, 0)) for i in range(4)]
    box((0, RLY+.3, RLZ), (6.85, .6, 2.36), clay('#4a4668', .45, .1, .03, coat=.35), bev=.29); torus_m = clay('#2f2b4a', .5, 0, 0)
    for i, c in enumerate(('#7c4652', '#6f6a52', '#44695c')): torus(((i-1)*RLX, RLY+.0, RLZ), RLR+.03, .085, torus_m, (pi/2, 0, 0)); ball(((i-1)*RLX, RLY+.04, RLZ), (RLR, .22, RLR), clay(c, .22, .15, 0, coat=.8), seg=64)
    starfish(-5.6, -5.6, .3, -.57, rot=.4); shell(5.8, -5.7, .4, -.54)
    bake('rx.stage', gamecam(**RX, frame=(-330, 40, 2250, 1330)), shore_mask(so, sh))
{'rx.bg': rx_bg, 'rx.stage': rx_stage, 'nc.bg': nc_bg, 'nc.stage': nc_stage, 'nc.fan': nc_fan, 'nc.ball': nc_ball, 'ch.note': ch_note, 'ch.bg': ch_bg, 'ch.stage': ch_stage, 'ch.chair': ch_chair}[ARG[0]]()
