# 놀이터 시안 표지 만들기: public/assets에 이미 있는 그림만 오려 붙인다(새 그림 없음). 한 장 480×360 webp, 40KB 안팎.
# 사용: python3 docs/design/01-playground/make-covers.py
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); A = R + '/public/assets/'; OUT = os.path.dirname(os.path.abspath(__file__)) + '/covers/'
W, H = 480, 360
im = lambda n: Image.open(A + n + '.webp').convert('RGBA')
def crop(n, x, y, w):                       # 원본에서 4:3으로 오림(x, y, 너비)
    return im(n).crop((x, y, x + w, y + round(w * .75))).resize((W, H), Image.LANCZOS)
def put(bg, n, cx, cy, h, flip=False, rot=0, shadow=True):
    o = im(n); o = o.crop(o.getbbox()); s = h / o.height; o = o.resize((round(o.width * s), h), Image.LANCZOS)
    if flip: o = o.transpose(Image.FLIP_LEFT_RIGHT)
    if rot: o = o.rotate(rot, expand=True, resample=Image.BICUBIC)
    x, y = round(cx - o.width / 2), round(cy - o.height / 2)
    if shadow:
        a = o.getchannel('A').point(lambda v: v * 90 // 255); sh = Image.new('RGBA', bg.size); sh.paste((8, 20, 40, 255), (x, y + 8), a)
        bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)))
    lay = Image.new('RGBA', bg.size); lay.paste(o, (x, y)); bg.alpha_composite(lay)
def grad(top, bot, glow):
    g = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(g)
    for y in range(H): d.line([(0, y), (W, y)], fill=tuple(round(a + (b - a) * y / H) for a, b in zip(top, bot)) + (255,))
    l = Image.new('RGBA', (W, H)); ImageDraw.Draw(l).ellipse((90, -10, 390, 290), fill=glow + (190,)); g.alpha_composite(l.filter(ImageFilter.GaussianBlur(50))); return g
C = {}
b = crop('fishing/bg-entry', 380, 178, 900); put(b, 'fishing/fx-splash', 150, 225, 150, shadow=False); put(b, 'fish/goldcarp', 150, 145, 150, rot=28); C['reel'] = b
C['match'] = crop('match/entry', 500, 0, 780)
C['wall'] = crop('wall/entry', 370, 0, 910)
C['arena'] = crop('arena/entry', 415, 60, 865)
b = crop('hunt/entry', 420, 60, 860); put(b, 'monsters/leafbug' if os.path.exists(A + 'monsters/leafbug.webp') else 'monsters/cliphopper', 175, 185, 190); C['hunt'] = b
C['claw'] = crop('claw/entry', 510, 0, 770)
C['timing'] = crop('timing/entry', 480, 130, 800)
b = crop('runner/entry', 250, 160, 900); put(b, 'runner/spirit-cheer', 95, 205, 150); put(b, 'pets/penguin-2-cheer', 395, 200, 165, flip=True); C['runner'] = b
C['rps'] = crop('rps/entry', 500, 0, 780)
C['yabawi'] = crop('yabawi/entry', 330, 60, 860)
# 스도쿠: 지금 카드의 SVG 판과 같은 색 · 숫자, 펫만 옆에
b = grad((94, 234, 212), (15, 118, 110), (204, 251, 241)); d = ImageDraw.Draw(b); X, Y, S = 172, 20, 48
F = lambda s: (lambda f: (f.set_variation_by_axes([800]), f)[1])(ImageFont.truetype(FONT, s))
import subprocess, tempfile
from fontTools.ttLib import TTFont
FONT = tempfile.mktemp('.ttf'); t = TTFont(A + 'fonts/SUIT-Variable-2.0.5.woff2'); t.flavor = None; t.save(FONT)
d.rounded_rectangle((X - 8, Y - 8, X + 6 * S + 8, Y + 6 * S + 8), 20, fill='#fff'); d.rectangle((X, Y + S, X + 6 * S, Y + 2 * S), fill='#e3fbef'); d.rectangle((X + 3 * S, Y + S, X + 4 * S, Y + 2 * S), fill='#a7f3d0')
for i in range(7):
    d.line([(X + i * S, Y), (X + i * S, Y + 6 * S)], fill='#0f766e', width=5 if i % 3 == 0 else 2); d.line([(X, Y + i * S), (X + 6 * S, Y + i * S)], fill='#0f766e', width=5 if i % 2 == 0 else 2)
for r, c, n in [(0,0,5),(0,3,2),(1,1,3),(1,4,6),(2,0,1),(2,2,4),(2,5,5),(3,3,3),(4,1,6),(4,4,1)]: d.text((X + c * S + S / 2, Y + r * S + S / 2), str(n), font=F(32), fill='#134e4a', anchor='mm')
put(b, 'pets/panda-2-cheer', 108, 195, 220); C['sudoku'] = b
# 상점 · 기록
b = grad((255, 214, 165), (249, 115, 80), (255, 247, 220)); put(b, 'lucky/machine-lit', 240, 160, 300); C['lucky'] = b
b = grad((187, 247, 208), (22, 163, 110), (240, 253, 244)); put(b, 'ui/egg-shop', 240, 165, 280); C['egg'] = b
b = grad((221, 214, 254), (124, 92, 220), (250, 245, 255)); put(b, 'ui/me-petbook', 325, 172, 150); put(b, 'ui/trophy', 170, 160, 190); C['records'] = b
for k, v in C.items():
    q = 80
    while True:
        v.convert('RGB').save(OUT + k + '.webp', quality=q, method=6); n = os.path.getsize(OUT + k + '.webp')
        if n <= 40000 or q < 50: break
        q -= 5
    print(k, q, n // 1000, 'KB')
os.remove(FONT)
