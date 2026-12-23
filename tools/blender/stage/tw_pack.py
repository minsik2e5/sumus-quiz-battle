# tw_bake.py 결과 → public/img/baked/tw/bg.webp · fx.webp.   python tw_pack.py [배경 가로 px 2592] [품질 80]
import os, sys
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('STAGE_WORK', D+'/.work'); OUT = D+'/../../../public/img/baked/tw'; os.makedirs(OUT, exist_ok=True)
bw = int(sys.argv[1]) if len(sys.argv) > 1 else 2592; q = int(sys.argv[2]) if len(sys.argv) > 2 else 80
bg = Image.open(WORK+'/out/tw_bg.png').convert('RGB')
if bg.width != bw: bg = bg.resize((bw, round(bg.height*bw/bg.width)), Image.LANCZOS)
bg.save(OUT+'/bg.webp', 'WEBP', quality=q, method=6)
# 조각: 왕관 A · 왕관 B · 물방울 → 가로로 나란히. 자리는 tw-host.html 의 BK.FX 와 같음 (단위 px = 100)
im = Image.open(WORK+'/out/tw_atlas.png').convert('RGBA'); k = im.width/8.; out = Image.new('RGBA', (600, 170)); x = 0
for x0, y0, x1, y1 in ((-3.6, .1, -1.4, 2.5), (-.85, .6, 1.85, 2.4), (2.7, 1.1, 3.3, 1.95)):
    c = im.crop([round(v) for v in ((x0+4)*k, y0*k, (x1+4)*k, y1*k)]); w, h = round((x1-x0)*100), round((y1-y0)*100); s = min(1, 170/h); c = c.resize((round(w*s), round(h*s)), Image.LANCZOS); out.paste(c, (x, 0)); print((x, 0, c.width, c.height), 'scale', round(s, 3)); x += c.width+4
out = out.crop((0, 0, x, 170)); out.save(OUT+'/fx.webp', 'WEBP', quality=86, alpha_quality=90, method=6)
print(bg.size, os.path.getsize(OUT+'/bg.webp')//1024, 'KB |', out.size, os.path.getsize(OUT+'/fx.webp')//1024, 'KB')
