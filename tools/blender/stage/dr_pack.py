# dr_bake.py 결과 PNG → public/img/baked/dr/{bg,easel,bits}.webp.  python dr_pack.py <PNG 폴더>
# 출력된 RECT 를 dr-host.html 의 BITS 에 붙인다 ([x, y, w, h, 발 x, 발 y])
import sys, os, json
from PIL import Image
D = sys.argv[1]; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/img/baked/dr'); os.makedirs(O, exist_ok=True)
def put(im, name, q, **k):
    p = f'{O}/{name}.webp'; im.save(p, 'WEBP', quality=q, method=6, **k); print(name, im.size, round(os.path.getsize(p)/1024), 'KB')
if os.path.exists(D+'/dr_bg.png'): put(Image.open(D+'/dr_bg.png').convert('RGB'), 'bg', 90)
if os.path.exists(D+'/dr_easel.png'): put(Image.open(D+'/dr_easel.png').convert('RGBA'), 'easel', 90, alpha_quality=92)
ims = []
for n in ('left', 'right', 'jar', 'palette', 'brush'):
    im = Image.open(f'{D}/dr_{n}.png').convert('RGBA'); im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 14 else min(255, round((v-14)*255/241))))     # 아주 옅은 바닥 그림자 자투리는 버림
    ims.append((n, im.crop(im.getchannel('A').point(lambda v: 255 if v > 45 else 0).getbbox())))
W = sum(i.width+4 for n, i in ims); H = max(i.height for n, i in ims)+4; sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); x = 2; R = {}
for n, i in ims: sh.paste(i, (x, 2)); R[n] = [x, 2, i.width, i.height]; x += i.width+4
put(sh, 'bits', 88, alpha_quality=90); print('RECT', json.dumps(R))
