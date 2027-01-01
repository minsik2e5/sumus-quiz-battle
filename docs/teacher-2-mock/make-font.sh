#!/bin/sh
# 시안에 쓰인 글자만 Pretendard(v1.3.9, OFL)에서 잘라 fonts/Pretendard-subset.woff2를 만든다.
# 필요: pip install fonttools brotli · 원본: npm pack pretendard@1.3.9 → package/dist/web/variable/woff2/PretendardVariable.woff2
# 사용: sh make-font.sh /경로/PretendardVariable.woff2
set -e
cd "$(dirname "$0")"
G=$(mktemp)
python3 -c "import glob;t=''.join(open(f,encoding='utf-8').read() for f in glob.glob('*.html'));t+=''.join(chr(c) for c in range(32,127));open('"$G"','w',encoding='utf-8').write(''.join(sorted(set(t))))"
pyftsubset "$1" --text-file="$G" --flavor=woff2 --layout-features='*' --output-file=fonts/Pretendard-subset.woff2
ls -la fonts/Pretendard-subset.woff2
