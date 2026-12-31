# V13.282 화면 배경 그림 만들기: 앱에 있는 그림을 쓰는 크기로 자르고 이어 붙여 public/assets/scenes/*.webp를 만든다. 원본은 읽기만 한다.
# 사용(저장소 맨 위에서): python3 docs/design/06-screens/build-scenes.py   (Pillow · numpy 필요)
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

A = Path(__file__).resolve().parents[3] / 'public/assets'
OUT = A / 'scenes'
OUT.mkdir(exist_ok=True)
LIMIT = 60 * 1024
load = lambda name: Image.open(A / f'{name}.webp')
rgb = lambda name: load(name).convert('RGB')
fit = lambda im, w: im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def save(im, name):
    for q in range(84, 40, -2):
        im.save(OUT / f'{name}.webp', quality=q, method=6)
        size = (OUT / f'{name}.webp').stat().st_size
        if size <= LIMIT: break
    print(f'{name}.webp {im.size} {size / 1024:.0f}KB q{q}')


def shade(im, start, end, amount, color):
    """위에서 아래로 갈수록 어둡게(그림 위 흰 글씨가 읽히게)."""
    y = np.clip((np.linspace(0, 1, im.height) - start) / (end - start), 0, 1)[:, None, None] * amount
    return Image.fromarray((np.asarray(im) * (1 - y) + np.array(color) * y).astype('uint8'))


def glow(im, cx, cy, rx, ry, color, amount):
    """뒤에서 비치는 빛(밝은 쪽으로만)."""
    h, w = im.height, im.width
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx / w - cx) / rx) ** 2 + ((yy / h - cy) / ry) ** 2)
    k = np.minimum(np.clip(1 - d, 0, 1) ** 1.3 * amount, .86)[..., None]
    a = np.asarray(im).astype(float)
    return Image.fromarray((255 - (255 - a) * (1 - k * np.array(color) / 255)).astype('uint8'))


# 시험: 밝은 교실 · 밤 강당
save(fit(rgb('battle/bg-practice').crop((0, 0, 1280, 590)), 840), 'exam-practice')
save(fit(rgb('dungeon/bg-f1').crop((0, 0, 1280, 590)), 840), 'exam-test')
# 랭킹 시상대: 경기장 대기실(아래쪽은 글씨 자리라 어둡게)
save(shade(rgb('arena/lobby-bg').crop((0, 70, 720, 650)), .24, .5, .72, (18, 14, 58)), 'podium')
# 던전 입구: 성문 + 골렘 뒤의 불빛
save(glow(fit(rgb('dungeon/bg-gate').crop((40, 0, 1240, 850)), 720), .5, .56, .46, .62, (255, 176, 92), 1.15), 'dungeon-gate')

# 알 상점: 나무 가게 안쪽(fishing/bg-forge) + 놀이터 표지에서 오린 차양(playground/egg, 윤곽은 같은 그림인 ui/egg-shop의 투명 부분)
stall = Image.new('L', (480, 360))
n = round(256 * 1.43)
stall.paste(load('ui/egg-shop').convert('RGBA').resize((n, n), Image.LANCZOS).getchannel('A'), (58, -18))
cut = rgb('playground/egg').convert('RGBA')
cut.putalpha(stall)
tile = np.array(cut.crop((180, 52, 297, 107)))
r, g, b = (tile[..., i].astype(int) for i in range(3))
tile[..., 3][(r > g + 28) & (r < 215)] = 0  # 차양 뒤 나무 기둥은 뺀다
for col in tile[..., 3].T:  # 물결 아래에 남은 점은 지운다
    gap = np.flatnonzero(col < 128)
    if len(gap): col[gap[0]:] = 0
tile = Image.fromarray(tile)
tile = tile.resize((round(tile.width * 1.45), round(tile.height * 1.45)), Image.LANCZOS)
edge = Image.new('L', (tile.width * 3, tile.height + 20))
for i in range(3): edge.paste(tile.getchannel('A'), (tile.width * i, 0))
edge.paste(255, (0, 0, edge.width, 20))
edge = edge.filter(ImageFilter.GaussianBlur(4)).point(lambda v: max(0, min(255, (v - 140) * 5)))
edge.paste(255, (0, 0, edge.width, 20))
tile.putalpha(edge.crop((tile.width, 0, tile.width * 2, tile.height)))
shop = rgb('fishing/bg-forge').crop((0, 560, 720, 1010)).convert('RGBA')
awning = Image.new('RGBA', shop.size)
x = shop.width // 2 - tile.width // 2 - tile.width * 3
while x < shop.width:
    awning.paste(tile, (x, 0), tile); x += tile.width
drop = Image.new('RGBA', shop.size, (60, 30, 10, 0))
drop.putalpha(awning.getchannel('A').point(lambda v: v * .5))
moved = Image.new('RGBA', shop.size); moved.paste(drop, (0, 12))
for name, size, at in [('ui/epic-egg', 128, (6, 52)), ('ui/bugdino-egg', 150, (568, 48))]:  # 양옆 상자 위의 다른 알
    egg = load(name).convert('RGBA').resize((size, size), Image.LANCZOS)
    dark = Image.new('RGBA', egg.size, (50, 24, 8, 0)); dark.putalpha(egg.getchannel('A').point(lambda v: v * .45))
    under = Image.new('RGBA', shop.size); under.paste(dark, (at[0], at[1] + 6))
    shop.alpha_composite(under.filter(ImageFilter.GaussianBlur(5)))
    shop.alpha_composite(egg, at)
shop.alpha_composite(moved.filter(ImageFilter.GaussianBlur(9)))
shop.alpha_composite(awning)
save(shop.convert('RGB'), 'egg-shop')

# 출석: 나무 벽에 걸린 달력(ui/attendance를 바로 세우고, 도장 자리를 비우고, 요일 일곱 칸이 들어가게 옆으로 늘림)
cal = np.array(load('ui/attendance').convert('RGBA').resize((768, 768), Image.LANCZOS).rotate(-4.2, Image.BICUBIC))
cx, cy, rad = 372, 452, 168
for y in range(cy - rad, cy + rad):  # 가운데 초록 도장을 같은 줄의 종이 색으로 채운다
    half = int((rad ** 2 - (y - cy) ** 2) ** .5) + 6
    a, z = cal[y, cx - half - 6:cx - half].mean(0), cal[y, cx + half:cx + half + 6].mean(0)
    t = np.linspace(0, 1, half * 2)[:, None]
    cal[y, cx - half:cx + half] = a * (1 - t) + z * t
cal = np.concatenate([cal[:, :400], np.repeat(cal[:, 400:401], 330, 1), cal[:, 400:]], 1)
cal = np.concatenate([cal[:400], np.repeat(cal[400:401], 96, 0), cal[400:]], 0)
cal = Image.fromarray(cal)
cal = cal.crop(cal.getbbox())
cal = fit(cal, 560)
wall = rgb('fishing/bg-forge').crop((0, 10, 720, 560)).convert('RGBA')
pos = ((720 - cal.width) // 2 + 4, 34)
drop = Image.new('RGBA', wall.size, (50, 24, 8, 0))
mask = Image.new('L', wall.size)
mask.paste(cal.getchannel('A').point(lambda v: v * .5), (pos[0], pos[1] + 12))
drop.putalpha(mask.filter(ImageFilter.GaussianBlur(10)))
gift = load('ui/gift').convert('RGBA').resize((190, 190), Image.LANCZOS)  # 7번째 도장 선물
wall.alpha_composite(gift.crop((22, 0, 190, 176)), (0, 374))
wall.alpha_composite(drop)
wall.alpha_composite(cal, pos)
save(wall.convert('RGB'), 'attendance')
