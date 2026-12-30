#!/bin/bash
# setup.sh <일거리 폴더> — 처음 한 번: 블렌더(bpy)·글꼴·로고를 받아 두고 조각 그림을 다 구움(4코어에서 10분쯤). 이미 있는 것은 건너뜀
set -e; H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/../../.." && pwd); mkdir -p "$1/fonts" "$1/cells"; W=$(cd "$1" && pwd); PY=$W/vb/bin/python
[ -x "$PY" ] || python3.13 -m venv "$W/vb" 2>/dev/null || python3 -m venv "$W/vb"
"$PY" -c 'import bpy, shapely, mapbox_earcut, fontTools, brotli' 2>/dev/null || "$W/vb/bin/pip" install -q bpy==5.3.1 shapely numpy pillow fonttools brotli mapbox_earcut
for f in blackhansans/BlackHanSans-Regular dohyeon/DoHyeon-Regular jua/Jua-Regular gugi/Gugi-Regular; do [ -s "$W/fonts/$(basename $f).ttf" ] || curl -sf --max-time 40 -o "$W/fonts/$(basename $f).ttf" "https://raw.githubusercontent.com/google/fonts/main/ofl/$f.ttf"; done
"$PY" - "$W" "$R" "$H" <<'P'
import sys, os; from fontTools.ttLib import TTFont; from PIL import Image
W, R, H = sys.argv[1:4]
for n in ('Cafe24Ssurround', 'Pretendard-ExtraBold'):
    if not os.path.exists(f'{W}/fonts/{n}.ttf'): f = TTFont(f'{R}/public/clay/fonts/{n}.woff2'); f.flavor = None; f.save(f'{W}/fonts/{n}.ttf')
if not os.path.exists(W + '/logo.png'): Image.open(H + '/../../sian/zombie/town/logo.webp').save(W + '/logo.png')
P
bash "$H/make.sh" "$W" cells; echo "준비 끝: 조각 $(ls "$W"/cells/*.png | wc -l)장"
