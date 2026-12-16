# 글꼴 통일 시안(docs/font-unify.md)용 글꼴 준비 도구. 앱 코드 · 검사에는 들어가지 않는다.
# 무엇을 하나: 후보 글꼴 원본(npm 패키지, 모두 SIL OFL 1.1)을 읽어
#   1) 굵기를 400~800으로 자른 가변 글꼴(시안 화면용, 한글 11,172자 전부)
#   2) 게임 큰 글자용 800 고정 글꼴(캔버스의 'Jua' 자리를 대신함)
#   3) 크기 비교용: 영어 · 숫자 묶음 / 한글 2,350자(KS X 1001) 묶음 / 한글 11,172자 묶음
#   를 만들고, 파일 크기를 sizes.json에 적는다.
# 준비: pip install fonttools brotli
#       npm i --prefix <폴더> pretendard@1.3.9 @sun-typeface/suit@2.0.5 wanted-sans@1.0.3 @ibm/plex-sans-kr@1.1.0
# 사용: python3 docs/font-unify-fonts.py <폴더>/node_modules <출력 폴더>
import io, json, os, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer

NM, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))

KS2350 = []
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF):
        try: KS2350.append(ord(bytes([hi, lo]).decode('cp949')))
        except UnicodeDecodeError: pass
LATIN = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + list(range(0x2000, 0x2070)) + [0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x2605, 0x2606, 0x2665, 0x25B2, 0x25BC, 0x25B6, 0x25C0, 0x2715, 0x2713]
KOR_EXTRA = list(range(0x3131, 0x318F)) + list(range(0x3000, 0x3040)) + list(range(0xFF01, 0xFF5F))
ALL_HANGUL = list(range(0xAC00, 0xD7A4))

# key: (원본, 가변인가, 게임 큰 글자용 굵기)
SRC = {
    'pretendard': ([NM + 'pretendard/dist/web/variable/woff2/PretendardVariable.woff2'], True, 800),
    'suit': ([NM + '@sun-typeface/suit/fonts/variable/woff2/SUIT-Variable.woff2'], True, 800),
    'wanted': ([NM + 'wanted-sans/fonts/webfonts/variable/complete/woff2/WantedSansVariable.woff2'], True, 800),
    # IBM Plex Sans KR은 가변 글꼴이 없고 가장 굵은 것이 700(Bold)이다. 400 · 600 · 700 세 파일을 쓴다.
    'plex': ([NM + '@ibm/plex-sans-kr/fonts/complete/woff2/hinted/IBMPlexSansKR-' + w + '.woff2' for w in ('Regular', 'SemiBold', 'Bold')], False, 700),
    'jua': ([os.path.join(HERE, '../public/assets/fonts/jua-korean.woff2'), os.path.join(HERE, '../public/assets/fonts/jua-latin.woff2')], False, 400),
}

def save_subset(data, codes, path):
    f = TTFont(io.BytesIO(data))
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True; o.hinting = False
    s = subset.Subsetter(o); s.populate(unicodes=codes); s.subset(f)
    f.flavor = 'woff2'; f.save(path)
    return os.path.getsize(path)

def to_bytes(f):
    buf = io.BytesIO(); f.flavor = None; f.save(buf); return buf.getvalue()

sizes = {}
for key, (paths, var, heavy) in SRC.items():
    info = {'original_kb': round(sum(os.path.getsize(p) for p in paths) / 1024), 'files': len(paths)}
    first = TTFont(paths[0]); cmap = first.getBestCmap()
    info['hangul_glyphs'] = sum(1 for c in cmap if 0xAC00 <= c <= 0xD7A3)
    if key == 'jua':
        # 지금 앱이 받는 그대로(한글 묶음 + 영어 묶음)
        info['latin_kb'] = round(os.path.getsize(paths[1]) / 1024); info['ko2350_kb'] = round(os.path.getsize(paths[0]) / 1024)
        sizes[key] = info; continue
    datas = []
    for p in paths:
        f = TTFont(p)
        if var: f = instancer.instantiateVariableFont(f, {'wght': (400, 800)})
        datas.append(to_bytes(f))
    tot = {'latin': 0, 'ko2350': 0, 'ko11172': 0}
    for i, data in enumerate(datas):
        sfx = '' if len(datas) == 1 else f'-{i}'
        tot['latin'] += save_subset(data, LATIN, f'{OUT}{key}{sfx}-latin.woff2')
        tot['ko2350'] += save_subset(data, KS2350 + KOR_EXTRA, f'{OUT}{key}{sfx}-ko2350.woff2')
        tot['ko11172'] += save_subset(data, ALL_HANGUL + KOR_EXTRA, f'{OUT}{key}{sfx}-ko11172.woff2')
        # 시안 화면용: 한 파일에 전부
        save_subset(data, LATIN + ALL_HANGUL + KOR_EXTRA, f'{OUT}{key}{sfx}-mock.woff2')
    # 게임 큰 글자용 고정 굵기 한 파일
    if var:
        hv = instancer.instantiateVariableFont(TTFont(paths[0]), {'wght': heavy})
        save_subset(to_bytes(hv), LATIN + ALL_HANGUL + KOR_EXTRA, f'{OUT}{key}-heavy.woff2')
    else:
        save_subset(datas[-1], LATIN + ALL_HANGUL + KOR_EXTRA, f'{OUT}{key}-heavy.woff2')
    info.update({k + '_kb': round(v / 1024) for k, v in tot.items()}); info['heavy_weight'] = heavy; info['variable'] = var
    sizes[key] = info
    print(key, info)
json.dump(sizes, open(OUT + 'sizes.json', 'w'), ensure_ascii=False, indent=1)
print('저장:', OUT + 'sizes.json')
