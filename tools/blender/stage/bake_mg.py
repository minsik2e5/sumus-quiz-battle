# 무궁화(/mg) 선생님 화면 배경 굽기: 산호·조개 둑길 + 야자수 문어 섬 (시안 = tools/blender/ref/stage/mg.jpg)
#   python bake_mg.py <출력.png> [가로 1920] [샘플 40]        예) TH=4 python bake_mg.py /tmp/mg.png 640 8
#   → python -c "from PIL import Image; Image.open('/tmp/mg.png').convert('RGB').save('public/img/baked/mg/bg.webp', quality=84, method=6)"
# 카메라 = 게임 원근 그대로 (public/clay/bd-mg.js mgCam, mg-host.html P): 화면 = [W/2 + x·HW·s, HZ + (Y0-HZ)·s],  s = 1/(1+K·z),  K 1.2 · HZ .235H · Y0 .80H · HW .25W (= mg-host.html VIEW)
#   세계: 트랙 x 1 = 3, 트랙 z 1 = Lz(≈10.1), 트랙 윗면 z = 0. 화면 비율이 16:9 가 아니어도 그림을 화면에 꽉 늘리면 좌표가 그대로 맞는다.
#   트랙·결승선·문어 무대(MG_STAGE)·꽃게 바위(z .82, x 1.55) 자리를 바꾸면 게임 쪽 숫자도 같이 바꿔야 한다.
from kit import *
import kit
AR = 16/9; F = 1.25; HWh = .25*AR                      # H = 1 기준
KZ, HZ, Y0 = 1.2, .235, .80
D0 = F*3/HWh; HC = 3*(Y0-HZ)/HWh; LZ = D0*KZ
YI = 14.7                                             # 문어 섬 가운데
Y = lambda z: LZ*z
X = lambda x: 3*x
R = random.Random(11)
WATER = -.5

def camera():
    o = look((0, -D0, HC), (0, 10, HC), 30, shift=(0, -(.5-HZ)/AR)); o.data.angle = 2*math.atan(.5*AR/F); o.data.clip_end = 4000; return o

def shoreline_as_segment(sea_o, ya, yb):
    """첫 번째 물가(타원)를 '둑길을 따라 곧은 물가'로: 세로 자리를 [ya, yb] 안에서는 거리 0 으로 접는다"""
    nt = sea_o.data.materials[0].node_tree; L = nt.links.new; N = nt.nodes.new
    su = next(n for n in nt.nodes if n.type == 'VECT_MATH' and n.operation == 'SUBTRACT'); src = su.inputs[0].links[0].from_socket
    sp = N('ShaderNodeSeparateXYZ'); L(src, sp.inputs[0]); cl = N('ShaderNodeClamp'); cl.inputs['Min'].default_value = ya; cl.inputs['Max'].default_value = yb; L(sp.outputs['Y'], cl.inputs['Value'])
    mi = N('ShaderNodeMath'); mi.operation = 'SUBTRACT'; L(sp.outputs['Y'], mi.inputs[0]); L(cl.outputs[0], mi.inputs[1])
    cb = N('ShaderNodeCombineXYZ'); L(sp.outputs['X'], cb.inputs[0]); L(mi.outputs[0], cb.inputs[1]); L(cb.outputs[0], su.inputs[0])

def coral(x, y, k, c, n=7):                            # 가지 산호
    m = clay(c, .6, .3, .12, 25)
    for j in range(n):
        a = j/n*tau+R.uniform(-.3, .3); q = R.uniform(.05, .3)*k; h = R.uniform(.55, 1.05)*k
        tube([(x+cos(a)*q*.3, y+sin(a)*q*.3, WATER-.05), (x+cos(a)*q, y+sin(a)*q, WATER+h*.6), (x+cos(a)*q*1.7, y+sin(a)*q*1.7, WATER+h)], .11*k, m, .08*k); ball((x+cos(a)*q*1.7, y+sin(a)*q*1.7, WATER+h), .105*k, m, seg=16)
def brain(x, y, k, c):                                 # 몽글 산호
    m = clay(c, .6, .3, .3, 12)
    for j in range(5): a = j/5*tau; ball((x+cos(a)*.3*k, y+sin(a)*.3*k, WATER+.12*k), (.29*k, .29*k, .32*k), m, seg=24)
    ball((x, y, WATER+.22*k), (.3*k, .3*k, .32*k), m, seg=24)

def fan(x, y, s, c, rot=0., n=9):                       # 부채 조개: 끝이 동글동글 이어지는 부챗살
    e = empty((x, y, WATER), (1.05, 0, rot)); A = clay(c, .4, .35, .02, coat=.4); B = clay('#fff6f0', .4, .35, .02, coat=.4); st = .29
    for i in range(n):
        a = pi/2+(i-(n-1)/2)*st; L = s*(1-.022*(i-(n-1)/2)**2); rr = L*sin(st/2)*.98; m = A if i % 2 else B; g = empty((0, 0, 0), (0, 0, a), (1, 1, .62), par=e)
        up = .16*s; pts = [(.10*s, 0, 0), (L*.4, 0, up*.8), (L*.75, 0, up), (L, 0, up*.62)]
        tube(pts, .035*s, m, rr, par=g); ball((L, 0, up*.62), rr, m, par=g, seg=20)
    ball((0, .07*s, .02*s), (.24*s, .13*s, .13*s), A, par=e, seg=24)
def scene():
    sky.h = .725; sky(top='#4fb4f0', hor='#dcf6ff'); sun((-5, -6, 10))     # 실시간 캐릭터(mgLight)와 같은 방향
    zs, ze = -.42, 1.05
    s = sea(WATER, [(0, 0, 3.72, 3.72), (0, YI, 8.6, 5.0)], y0=2, far_d=46, size=6000, mid='#3fcfdc', far='#25aeee'); shoreline_as_segment(s, -40, YI-3.2)
    # 둑길 (살짝 굽이치는 모래 가장자리)
    pts = []
    for sd in (1, -1):
        ys = [Y(zs)-2+i*.55 for i in range(int((Y(ze)-Y(zs)+2)/.55)+1)]
        side = [(sd*(3.68+.07*sin(y*1.3+sd)+.05*sin(y*2.9)), y) for y in ys]; pts += side if sd > 0 else side[::-1]
    poly(pts, .75, sand_mat(), -.06, .2); island(8.4, 4.75, .8, -.05, 0, YI, .035, 23)
    # 캔디 타일 4줄 (한 칸 = 거리 0.1)
    cs = [('#ff8ba4', '#ffa3b7'), ('#83b4ff', '#9dc5ff'), ('#ffcb62', '#ffd985'), ('#7fdcaa', '#9ce8bf')]
    for k in range(4):
        for i in range(-5, 10):
            y0, y1 = Y(i*.1), Y(min(i*.1+.1, .964)); box(((k-1.5)*1.5, (y0+y1)/2, -.07), (1.455, y1-y0-.045, .14), clay(cs[k][i % 2], .7, .15, .1, 22, .4), bev=.05)
    # 둑길 가장자리 조개 구슬
    for sd in (-1, 1):
        n = 0; y = Y(-.4)
        while y < Y(.97):
            k = R.uniform(.92, 1.12); ball((sd*3.27, y, -.02), (.17*k, .24*k, .15*k), clay('#fff6ea' if n % 2 else '#ffd3dc', .6, .15, .1), seg=24); y += .5; n += 1
    # 출발선 + START
    box((0, 0, -.045), (6.24, .24, .13), clay('#ffffff', .55, .1, .03), bev=.05)
    text('START', (0, -.78, -.02), .78, clay('#fffdf6', .5, .1, .02), (0, 0, 0), .05)
    # 결승선 (체크, 거리 1 을 가운데로)
    dz = LZ*.036
    for i in range(16):
        for j in range(2): box(((i-7.5)*.3975, Y(1)+(j-.5)*dz, -.035), (.39, dz-.01, .09), clay('#ffffff' if (i+j) % 2 else '#4a4668', .5, .1, .02), bev=.015)
    # 결승 깃대 (천은 화면에서 펄럭임: mg-host.html FLAG_H)
    ph = .30/HWh*3
    for sd in (-1, 1):
        cyl((X(sd*1.1), Y(1), ph/2), .085, ph, clay('#fff6ea', .4, .1, 0, coat=.4)); ball((X(sd*1.1), Y(1), ph+.08), .16, clay('#ffcf4a', .3, .1, 0, coat=.5))
        cyl((X(sd*1.1), Y(1), .05), .24, .14, clay('#ffd3dc', .6, .15, .05), .2, bev=.03)
    # 문어 무대 = MG_STAGE { z 1.2, rx 1.02, rz 1.45, h .5 } — 전구 불빛은 화면에서 켠다
    zt, rx, rz, hh = Y(1.2), X(1.02), 1.45, .5
    def disc(r, z, h, m, bev=.04): o = cyl((0, zt, z), 1, h, m, bev=bev, v=128); o.scale = (rx*r, rz*r, 1); return o
    disc(1.045, .05, .14, clay('#fff6ea', .5, .15, .03)); disc(1.0, hh/2-.02, hh, clay('#ff8fa8', .55, .2, .05)); disc(1.03, hh-.0, .11, clay('#fff3e2', .55, .15, .05))
    for i in range(11): a = pi*(.06+.88*i/10); ball((cos(a)*rx*1.03, zt-sin(a)*rz*1.03, hh*.55), .125, clay('#fff6da', .3, .2, 0, coat=.5), seg=20)
    # 섬 앞 모래밭(트랙 x ±1.25~2.4, z 1.03~1.2)은 비워 둠 = 통과한 학생이 서는 자리 (mg-host.html finSpot)
    # 섬: 야자수 · 꽃덤불 · 야자수 사이 깃발줄
    for sd in (-1, 1):
        palm(sd*4.75, YI+1.3, 5.2, -sd*.55, -.05); palm(sd*6.7, YI+.4, 4.1, sd*.35, -.05)
        bush(sd*5.75, YI-1.7, 1.9, -.05); bush(sd*4.0, YI-.4, 1.6, -.05); bush(sd*7.2, YI-.8, 1.4, -.05)
    bunting((-4.75, YI+1.1, 3.5), (4.75, YI+1.1, 3.5), .5, 21, s=.27)
    starfish(-4.6, YI-3.2, .27, .02, '#ff8c6b', .4); starfish(6.4, YI-2.8, .24, .02, '#ffcf4a', 1.1)
    shell(4.7, YI-3.3, .34, .05, '#ffc2d1', (.5, 0, .3)); shell(-6.3, YI-2.8, .32, .05, '#cdbbff', (.5, 0, -.3))
    # 둑길 양옆: 왼쪽 = 부채 조개와 가지 산호, 오른쪽 = 바위와 몽글 산호
    cc = ['#ff7f7f', '#6fdcc4', '#ff8fa8', '#b99bff', '#ffb067']
    for i, (z, x, k) in enumerate(((-.17, 5.0, .9), (-.05, 5.6, .85), (.07, 4.7, .95), (.18, 5.35, .85), (.30, 4.65, .95), (.41, 5.3, .9), (.52, 4.65, .95), (.63, 5.25, .9), (.75, 4.6, .85))):
        if i % 2: coral(-x, Y(z), 1.12*k, cc[(i//2) % 5])
        else: fan(-x, Y(z), .86*k, '#ffabc0' if i % 4 == 0 else '#c3aeff', -.15)
    for i, (z, x, k) in enumerate(((-.15, 5.3, .8), (-.03, 5.9, .95), (.09, 4.7, .75), (.21, 5.5, 1.0), (.33, 4.65, .8), (.45, 5.4, 1.0), (.57, 4.65, .8), (.67, 5.3, .9))):
        if i % 2: brain(x, Y(z), k, cc[(i//2+2) % 5])
        else: rock(x, Y(z), 1.75*k, WATER, '#c6cbd6')
    # 꽃게 바위 (윗면이 트랙 높이 근처)
    m = clay('#c6cbd6', .75, .05, .14, 6, var='#dfe3ea', vs=2); x, y = X(1.55), Y(.82)
    ball((x, y, -.45), (1.0, .72, .5), m); ball((x-.62, y-.3, -.5), (.5, .42, .36), m); ball((x+.72, y-.16, -.52), (.42, .4, .34), m); ball((x+.35, y+.3, -.12), (.3, .24, .1), clay('#7fd873', .7, .2, .2, 20))
    brain(x+1.35, y+.2, .95, '#ff8fa8')
    # 먼 섬 · 구름
    D = lambda fx, d: fx*AR/2/F*d
    far_isle(D(-.84, 60), 60-D0, 3.7, WATER); far_isle(D(.86, 66), 66-D0, 4.0, WATER, palms=2)
    for fx, d, z, k in ((-.58, 100, 7.4, 2.5), (.6, 104, 7.8, 2.4), (-.99, 120, 24, 5.0), (.99, 124, 22, 4.6), (-.2, 130, 9, 2.2), (.27, 128, 8, 1.9)): cloud(D(fx, d), d-D0, z, k)
    return camera()

if __name__ == '__main__':
    out = sys.argv[1]; w = int(sys.argv[2]) if len(sys.argv) > 2 else 1920; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 40
    cam = scene(); bpy.context.view_layer.update()
    from bpy_extras.object_utils import world_to_camera_view as wv      # 게임 식과 맞는지 (1920×1080 px 차이)
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; worst = 0
    for z in (-.15, 0, .3, .7, 1, 1.2):
        for x in (-1, 0, 1.1):
            v = wv(sc, cam, Vector((X(x), Y(z), 0))); s = 1/(1+KZ*z); worst = max(worst, abs(v.x*1920-(960+x*.25*1920*s)), abs((1-v.y)*1080-(1080*(HZ+(Y0-HZ)*s))))
    print('게임 좌표와 차이(px):', round(worst, 3)); assert worst < .5
    render(out, w, round(w*9/16), spp)
