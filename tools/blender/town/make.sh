#!/bin/bash
# make.sh <일거리 폴더> <단계…>   단계: cells(새 조각만 굽기) · build(세우기) · light(빛) · out(묶기) · all
# 빨리 보기: ONLY=plaza make.sh W build light out  → 그 구역만. west·apt 는 고리 모양이라 거의 전체가 되므로 CROP=x0,y0,x1,y1(지도 점)으로 잘라 봄.  넣은 곳: public/img/town2-<NAME 또는 구역 이름>/ (저장소에는 안 올라감) → /walk?new=<이름>
# 빛 품질: Q=rough(기본, 몇 분) · Q=mid(확인용) · Q=fine(마지막).  FULL=1 이면 진짜 자리에 넣음(합치는 방에서만): LOOK=dusk 는 public/img/town3/(게임이 쓰는 동네), 아니면 public/img/town2/(예전 보랏빛)
set -eo pipefail; H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/../../.." && pwd); W=$(cd "$1" && pwd); shift; PY=$W/vb/bin/python; [ -x "$PY" ] || PY=${BPY:-python3}; N=$(nproc); cd "$H"
[ "$Q" = fine ] && SP=(64 48 3072) || SP=(16 12 ${ONLY:+1536}${CROP:+1280}); [ "$Q" = mid ] && SP=(32 24 2560); [ -n "${SP[2]}" ] || SP[2]=2048; T0=$SECONDS
step() { case $1 in
  cells) node --no-warnings data.mjs "$W"; for g in wall win shop sign misc tile area; do for ((i = 0; i < N; i++)); do TH=1 "$PY" cells.py "$W" $g $i/$N 2>&1 | { grep -E 'Error|Trace|line [0-9]' || true; } & done; wait; done ;;
  build) node --no-warnings data.mjs "$W"; "$PY" town.py "$W" 2>&1 | { grep -vE '^$|Warning' || true; }; "$PY" pack.py "$W" "$W/out" ;;
  light) (TH=$(((N + 1) / 2)) "$PY" light.py "$W" face ${SP[0]} 2>&1 | { grep -E '빛|Error|line' || true; } & TH=$(((N + 1) / 2)) "$PY" light.py "$W" ground ${SP[1]} ${SP[2]} 2>&1 | { grep -E '빛|Error|line' || true; } & wait); "$PY" denoise.py "$W" 2>&1 | { grep -E '잡음|Error|line [0-9]' || true; } ;;
  out) "$PY" export.py "$W" "$W/out"; node --no-warnings routes.mjs "$W/out/town.json"; D=$R/public/img/town2; [ "$FULL$LOOK" != 1dusk ] || D=$R/public/img/town3; [ -n "$FULL" ] || D=$D-${NAME:-${ONLY:-test}}; mkdir -p "$D"; cp "$W"/out/* "$D/"; echo "넣은 곳 $D" ;;
  all) step cells; step build; step light; step out ;;
  esac; echo "[$1] $((SECONDS - T0))초"; }
for s in "$@"; do step $s; done
