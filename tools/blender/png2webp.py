# 블렌더로 구운 PNG → webp (투명도 유지).  python png2webp.py <in.png> <out.webp> [품질 80] [가로 px]
# 반투명한 곳(물속 모래톱)의 투명도 잡티는 살짝 뭉개서 매끈하게 (파일도 작아짐). 또렷한 가장자리는 그대로.
import os, sys
from PIL import Image, ImageFilter, ImageChops
im = Image.open(sys.argv[1]); q = int(sys.argv[3]) if len(sys.argv) > 3 else 80
if im.mode == 'RGBA':
    r, g, b, a = im.split(); k = im.width / 2640
    soft = a.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(5 * k))
    # 불투명한 것(섬·소품) 가까이는 그대로 두고 물속만 바꿈. 가까운 곳까지 뭉개면 야자수 둘레에 어두운 번짐이 생긴다
    solid = a.point(lambda v: 255 if v > 150 else 0).filter(ImageFilter.GaussianBlur(9 * k)).point(lambda v: 255 if v > 3 else 0)
    near = ImageChops.invert(solid).filter(ImageFilter.GaussianBlur(3 * k)).point(lambda v: max(0, v * 2 - 255))
    a = Image.composite(soft, a, near); im = Image.merge('RGBA', (r, g, b, a))
if len(sys.argv) > 4: w = int(sys.argv[4]); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
im.save(sys.argv[2], 'WEBP', quality=q, alpha_quality=85, method=6)
print(sys.argv[2], im.size, round(os.path.getsize(sys.argv[2]) / 1024), 'KB')
