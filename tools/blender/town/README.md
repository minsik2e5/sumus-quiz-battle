# 블렌더로 만드는 선부동 (좀비 동네 새 맵)

지금 쓰는 동네(`public/img/town/`, three.js 로 굽는 `tools/sian/zombie/town/`)를 대신할 새 동네. 지도·건물 데이터는 그대로 쓰고, 벽·창문·가게·간판을 Blender(Cycles)로 구워 깊이와 빛을 넣는다.
지금은 **샘플 단계**: `/walk?new=1` 에서만 보인다. 좀비 동네(`/zt`·`/ztp`)는 아직 옛 동네를 쓴다. 공을 들인 곳은 병원 사거리 ~ 썸어스 학원 앞 사거리이고, 나머지 건물은 같은 방식으로 간단히 세워져 있다.

| 순서 | 파일 | 하는 일 |
|---|---|---|
| 1 | `data.mjs` | 옛 동네의 지도·간판 표를 `data.json` 으로 |
| 2 | `cells.py <일거리> <wall\|win\|shop\|sign\|misc\|tile> [i/n]` | 조각 그림 237장을 Cycles 로 굽기(가게 안, 창문, 튀어나온 간판 글자, 나뭇잎…) |
| 3 | `pack.py <일거리> <나갈 곳>` | 조각을 `p0`·`p1` 두 장으로 모으고 땅 무늬(되풀이)를 만듦 |
| 4 | `town.py <일거리>` | `geo.py`(모양 도구)로 건물을 세우고 `street.py`(길·건널목·소품)를 이어서 돌림 → `geom.npz`·`grid.json`·`lights.json`·`plan.png` |
| 5 | `light.py <일거리> <face\|ground> [표본] [땅 크기]` | 면마다 모서리 빛, 땅 빛 지도를 굽기 |
| 6 | `export.py <일거리> <나갈 곳> <옛 town.json>` | 색 × 빛 → `town.bin`·`town.json`·`lm.webp` |
| 7 | `paths.mjs <town.json>` | 저절로 걷는 길이 새 기둥·울타리를 피해 가게 고침 |
| 확인 | `check.mjs <일거리> <town.json>` | 막는 물건마다 여덟 쪽에서 걸어가 부딪혀 보고, 갈림길이 이어지는지 봄 |

- 돌리는 곳: `bpy`(5.3) · `shapely` · `numpy` · `pillow` · `fonttools` 가 든 파이썬. 글꼴은 `<일거리>/fonts/`(BlackHanSans · DoHyeon · Jua · Gugi · Cafe24Ssurround · Pretendard, 모두 무료 글꼴), 학원 로고는 `<일거리>/logo.png`.
- **막는 것은 그리는 것과 같은 자리에서 나온다**: 소품을 세우는 함수가 `solid(...)` 로 막는 모양을 같이 적는다. 새 소품을 넣을 때 빠뜨리지 말 것. 넣은 뒤 `check.mjs` 가 「뚫린 것 0」이어야 한다.
- 큰길은 턱만큼 낮다(`grid.low` · `grid.drop`). 엔진의 `E.low(x, z)` 가 사람과 그늘을 같이 내린다.
- 세모 약 19만(옛 동네 7만), 한 번에 그리는 묶음 25~55. **느린 폰에서는 아직 안 재 봤다.** 전체로 넓히기 전에 작은 소품을 멀리서 안 그리는 단계를 넣을 것.
- 거리 사진(로드뷰·녹화)은 눈으로 참고만 한다. 저장소에 넣거나 무늬로 쓰지 않는다. 가게 이름·상표·전화번호 대신 종류만 적는다. 화면에 「지도 자료 © OpenStreetMap 기여자」를 남긴다.
