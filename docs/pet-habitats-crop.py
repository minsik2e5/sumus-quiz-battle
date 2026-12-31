# 펫이 사는 곳 배경 만들기: 앱에 이미 있는 배경 원본(바꾸지 않는다)에서 카드에 보일 만큼만 잘라 작은 webp로 저장한다.
#   python3 docs/pet-habitats-crop.py      (Pillow 필요, 저장소 맨 위에서 실행)
# 한 장 45KB 이하(server/habitat-check.mjs가 본다). 펫이 앞에서 또렷하게 보이도록 배경은 아주 살짝만 부드럽게 한다.
from PIL import Image, ImageFilter
import io, os

SIZE, LIMIT = (640, 480), 44 * 1024
# 이름: (원본, 자르는 칸 x, y, 너비) — 높이는 너비의 3/4
CROPS = {
    'forest': ('hunt/bg-forest-day', 0, 32, 720), 'field': ('hunt/bg-field-day', 0, 16, 720), 'beach': ('hunt/bg-beach-day', 0, 22, 720),
    'sea': ('fishing/bg-under', 0, 440, 720), 'ice': ('runner/bg-ice', 0, 32, 720), 'sky': ('runner/bg-sky', 0, 32, 720),
    'night': ('hunt/bg-forest-night', 0, 0, 720), 'volcano': ('runner/bg-volcano', 0, 10, 720), 'nightfield': ('hunt/bg-field-night', 0, 0, 720),
    'nightsea': ('hunt/bg-beach-night', 0, 0, 720), 'desert': ('runner/bg-desert', 0, 10, 720), 'pumpkin': ('battle/bg-halloween', 230, 0, 1050),
}
os.makedirs('public/assets/habitat', exist_ok=True)
for name, (src, x, y, w) in CROPS.items():
    im = Image.open(f'public/assets/{src}.webp').convert('RGB').crop((x, y, x + w, y + w * 3 // 4)).resize(SIZE, Image.LANCZOS).filter(ImageFilter.GaussianBlur(.6))
    for q in range(82, 30, -2):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
        if b.tell() <= LIMIT: break
    open(f'public/assets/habitat/{name}.webp', 'wb').write(b.getvalue())
    print(name, q, round(b.tell() / 1024, 1), 'KB')
