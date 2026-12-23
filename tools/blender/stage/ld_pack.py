# ld_bake.py 결과 → public/img/baked/ld/bg.webp · tiles.webp.   python ld_pack.py [배경 가로 px 2592] [1칸 px 96] [배경 품질 74]
# 조각 자르는 넓이(칸 단위, 바닥 가운데 기준 [왼쪽, 위, 오른쪽, 아래]) = BOX. 출력되는 표를 ld-host.html 의 BK.A 에 그대로 붙인다
import os, sys, json
from math import sin, cos, radians
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('STAGE_WORK', D+'/.work'); OUT = D+'/../../../public/img/baked/ld'; os.makedirs(OUT, exist_ok=True)
bw = int(sys.argv[1]) if len(sys.argv) > 1 else 2592; px = int(sys.argv[2]) if len(sys.argv) > 2 else 96; q = int(sys.argv[3]) if len(sys.argv) > 3 else 74
SE, CE = sin(radians(48)), cos(radians(48)); AW, AH = 24., 13.
S = {}
for t in range(4):
    for v in range(2): S['b%d%d' % (t, v)] = (-10.6+(t*2+v)*2.0, 5.6)
    S['h%d' % t] = (-10.2+t*2.9, .4); S['f%d' % t] = (1.9+t*1.5, .8)
S['boat0'] = (-9.6, -6.2); S['boat1'] = (-5.6, -6.2)
BOX = {'b': (-.56, -1.46, .56, .46), 'h': (-.8, -1.62, .8, .46), 'f': (-.06, -.14, .74, .44), 'o': (-1.05, -1.42, 1.2, .5)}
im = Image.open(WORK+'/out/ld_atlas.png').convert('RGBA'); k = im.width/AW
cells = []; 
for n, (x, y) in S.items():
    b = BOX['o' if n.startswith('boat') else n[0]]; cx, cy = (x+AW/2)*k, (AH/2-y*SE)*k
    c = im.crop((round(cx+b[0]*k), round(cy+b[1]*k), round(cx+b[0]*k)+round((b[2]-b[0])*k), round(cy+b[1]*k)+round((b[3]-b[1])*k)))
    cells.append((n, b, c.resize((round((b[2]-b[0])*px), round((b[3]-b[1])*px)), Image.LANCZOS)))
W = 1000; x = y = rh = 0; pos = {}; g = 4
for n, b, c in cells:
    if x+c.width > W: x = 0; y += rh+g; rh = 0
    pos[n] = (x, y, c, b); x += c.width+g; rh = max(rh, c.height)
at = Image.new('RGBA', (W, y+rh)); A = {}
for n, (x, y, c, b) in pos.items(): at.paste(c, (x, y)); A[n] = [x, y, c.width, c.height, b[0], b[1]]
at.save(OUT+'/tiles.webp', 'WEBP', quality=86, alpha_quality=90, method=6)
bg = Image.open(WORK+'/out/ld_bg.png').convert('RGB')
if bg.width != bw: bg = bg.resize((bw, round(bg.height*bw/bg.width)), Image.LANCZOS)
bg.save(OUT+'/bg.webp', 'WEBP', quality=q, method=6)
print(json.dumps(A).replace('"', '').replace(' ', '')); print(px, at.size, os.path.getsize(OUT+'/tiles.webp')//1024, 'KB |', bg.size, os.path.getsize(OUT+'/bg.webp')//1024, 'KB')
