# cer_bake.py 결과 PNG → public/img/baked/cer/{bg,arch,bits}.webp.  python cer_pack.py <PNG 폴더> [미리보기 배율]
# bits.webp = 시상대·별·트로피·왕관·응원단을 한 장에 모은 것. 출력된 RECT 를 ceremony.js 의 BITS 에 붙인다.
import sys, os, glob, json
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
D = sys.argv[1]; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/img/baked/cer'); os.makedirs(O, exist_ok=True)
def put(im, name, q, **k):
    p = f'{O}/{name}.webp'; im.save(p, 'WEBP', quality=q, method=6, **k); print(name, im.size, round(os.path.getsize(p)/1024), 'KB')
if os.path.exists(D+'/cer_bg.png'):
    im = Image.open(D+'/cer_bg.png').convert('RGB'); w = im.width
    hi = im.point(lambda v: max(0, v-205)*5)      # 달·별 둘레의 은은한 빛
    for r, a in ((.004, .35), (.022, .55)): im = ImageChops.screen(im, ImageEnhance.Brightness(hi.filter(ImageFilter.GaussianBlur(w*r))).enhance(a))
    put(im, 'bg', 91)
if os.path.exists(D+'/cer_arch.png'): put(Image.open(D+'/cer_arch.png'), 'arch', 90, alpha_quality=92)
names = ['pod1', 'pod2', 'pod3', 'star1', 'star2', 'star3', 'cup', 'crown', 'f_star', 'f_seal', 'f_fish', 'f_crab']
ims = []
for n in names:
    im = Image.open(f'{D}/cer_{n}.png').convert('RGBA'); a = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); ims.append((n, im.crop(a)))
W = max(2+sum(i.width+4 for n, i in ims if n[:3] == 'pod'), 1200); x = y = 2; rh = 0; R = {}; pos = []
for n, i in ims:
    if x+i.width+2 > W: x = 2; y += rh+4; rh = 0
    pos.append((i, x, y)); R[n] = [x, y, i.width, i.height]; x += i.width+4; rh = max(rh, i.height)
sh = Image.new('RGBA', (W, y+rh+2), (0, 0, 0, 0))
for i, x, y in pos: sh.paste(i, (x, y))
put(sh, 'bits', 86, alpha_quality=90); print('RECT', json.dumps(R))
