# 블렌더로 만드는 선부동 (좀비 동네 새 맵)

지금 쓰는 동네(`public/img/town/`)를 대신할 새 동네. 공개 지도(OpenStreetMap·Overture) 자리 그대로 건물·길을 세우고, 벽·창문·가게·간판을 Blender(Cycles)로 구워 깊이와 빛을 넣는다. `/walk?new=1` 에서만 보이고, 좀비 동네(`/zt`·`/ztp`)는 아직 옛 동네를 쓴다.

- **땅**: 선부광장 전체 + 둘레 육각 큰길(선부광장1로) 안쪽 상가 + 동쪽 아파트 단지. 걸을 수 있는 곳(`play`) 약 700×670m, 세우는 땅(`area`) 182×182 세계 단위.
- **좌표**: 지도 점(X, Y) → 세계 `((X−1090)×.15, (Y−930)×.15)`. x 동쪽, y 위, z 남쪽. 1 세계 단위 ≈ 4.5m, 지도 점 1 ≈ 0.68m. 파이썬 `wp(X, Y)`. 1층 `GF` 1.65 · 위층 `UF` 1.12, 사람 키 약 1.0, 몸 반지름 .27.
- 학원 앞 사거리 A = (1403, 1011), 병원 사거리 H = (1294, 939), 광장 가운데 (900, 668), 볼링장 (1191, 763).

## 구역과 맡은 방

| 구역 | 파일 (이것만 고침) | 범위 |
|---|---|---|
| core·east | `areas/core.*` `areas/east.*` + 아래 공용 파일 전부 | 학원·병원 사거리, 동쪽·남동쪽 상가 — main 방 |
| plaza | `areas/plaza.py` · `plaza.mjs` · `plaza_cells.py` | 둘레 큰길 안쪽 광장 전부 |
| west | `areas/west.py` · `west.mjs` · `west_cells.py` | 광장 서쪽·북쪽 상가 |
| apt | `areas/apt.py` · `apt.mjs` · `apt_cells.py` | 아파트 단지와 큰길 건너 |
| 엔진 | `public/zt-3d.js` · `public/zb-walk.js` · `export.py` | 폰 속도, 하늘·달·빛 번짐, 가림 |

공용 파일(`data.mjs cells.py geo.py props.py town.py street.py light.py pack.py zones.json map.json real.js`)은 main 방만 고친다. 꼭 필요하면 자기 구역 파일 안에 새로 만들어 쓰고, 공용으로 올렸으면 하는 것은 보고에 적는다. 어느 구역인지는 `zones.json` 의 앞에서부터 먼저 맞는 것.

## 돌리기

```bash
bash setup.sh <일거리 폴더>                                   # 처음 한 번 (bpy·글꼴·조각 굽기, 10분쯤)
ONLY=plaza bash make.sh <일거리 폴더> build light out          # 우리 구역만 세우고 굽고 넣기 → /walk?new=plaza
ONLY=plaza bash make.sh <일거리 폴더> build                    # 배치만: <일거리>/plan.png (위에서 본 그림)
bash make.sh <일거리 폴더> cells                               # 새 간판·조각을 더한 뒤 (없는 것만 구움)
node shoot.js <port> <나갈 폴더> <이름> [단계 0~2]             # 화면 찍기. SP='[[지도x,지도y,바라보는 각], [x,y,각, 카메라x,높이,y, 보는x,높이,y, 화각]]' WH=390x780
node check.mjs <일거리 폴더> <일거리>/out/town.json            # 「뚫린 것 0」이어야 함
```

`CROP=x0,y0,x1,y1`(지도 점)이면 그 네모만(정사각으로). west·apt 는 고리 모양이라 `ONLY` 로 하면 거의 전체가 되니 `CROP` 으로 잘라 보고, 넣을 이름은 `NAME=west1` 처럼 정한다. 전체를 `build light out` 하면 4코어에서 10분쯤. `Q=fine` 은 마지막 품질. 만든 `public/img/town2-<이름>/` 은 저장소에 안 올라간다(.gitignore). 진짜 자리 `public/img/town2/` 는 main 방이 다 합쳐서 굽는다.

| 순서 | 파일 | 하는 일 |
|---|---|---|
| 0 | `prep.py` | 공개 지도 원본 → `map.json`(건물 168 · 길 262 · 건널목·정류장·주차장 점). 다시 돌릴 일 없음 |
| 1 | `data.mjs` | `map.json` + `areas/*.mjs` 겉모습 표 → `data.json` |
| 2 | `cells.py` | 조각 그림(가게 안, 창문, 튀어나온 간판, 나뭇잎…)을 Cycles 로 굽기. `areas/<구역>_cells.py` 도 여기서 이어 돎 |
| 3 | `town.py` → `street.py` → `areas/*.py` | `geo.py`(모양)·`props.py`(소품)로 건물·땅·소품을 세움 → `geom.npz` `grid.json` `lights.json` `plan.png` |
| 4 | `pack.py` | 쓴 조각만 `p0`·`p1`…(2048²)로 모으고 되풀이 땅 무늬를 만듦 |
| 5 | `light.py face·ground` | 면마다 모서리 빛, 땅 빛 지도 |
| 5½ | `denoise.py` | 땅 빛 지도의 잡음 지우기(블렌더 Denoise). `light` 단계 끝에 저절로 |
| 5¾ | `relight.py <구운 폴더> <새로 세운 폴더>` | 간판 글자·작은 소품만 바꿨을 때 구운 빛을 옮겨 씀(다시 안 구움). 그다음 `make.sh <새 폴더> out` |
| 6 | `export.py` | 색 × 빛 → `town.bin` · `town.json` · `lm.webp` |
| 7 | `routes.mjs` | 저절로 걷는 길·친구들 길을 새 땅 위에서 만듦 |

## 구역 파일 쓰는 법

**겉모습 표 `areas/<구역>.mjs`** — `export const look = [ … ]`. 한 줄이 건물 하나(`at` = `map.json` 의 `c`, 6점 안쪽이면 맞음). 보기: `tools/sian/zombie/town/real.js`.
`{ at:[1191,763], n:10, wall:['tile','#cfd6da'], win:'grid', frame:'#fff', roof:'#ccc', sides:[{ a:200, shops:[['약국','#1f9d55','#fff'], …], s:[…], v0:[…], v1:[…] }], def:{…} }`
더 쓸 수 있는 것(보기: `areas/east.mjs`):
- `parts:[{w, win:'grid', teal:1, full:1}]` 청록 유리벽(빈틈 없이 이어짐) · `acs:1`(건물) 창마다 밑에 실외기(간판 자리는 피함)
- 벽에 `f2:'gal'` 2층 열린 발코니 · `s` 의 `[층,'roof',글자,0,색,왼쪽,오른쪽]` 옥상에 선 글자 · `b:[[조각, 가로 자리 0~1, 가운데 높이, 크기]…]` 큰 간판·현수막(조각은 `areas/<구역>_cells.py` 에서 구움)
- 벽 고르기: `a`(보는 쪽) + `min`·`max`(벽 길이) · 둥근 모서리는 `east.mjs` 의 `round(점들, 몇째, 반지름, 조각 수)`

고치기: `poly:[[x,y]…]`(모양 바꾸기) · `skip:1`(없애기) · `add:1`(지도에 없는 건물, `poly` 필요) · `signs:[[글자,바탕,글자색,0가로|1세로|2창문]…]`(파이썬에서 쓸 간판만 등록).

**배치 `areas/<구역>.py`** — `street.py` 안의 이름을 다 쓸 수 있다.
```python
@ground
def _(): PUT('g_brick', Polygon([wp(x, y) for x, y in …]), (1, .9, .85), over=True)   # 땅 무늬. 나중에 적은 것이 위. over=True 면 보도까지 덮음
@props
def _():  # 가로등·가로수가 저절로 서기 전. 자리를 먼저 차지함
    p = wp(900, 668); g.box((p[0], 0, p[1]), (2, .4, .6), 0, '#c98a52'); sbx(p[0], p[1], 2, .6, 0); USED.append(p)
@late
def _():  # 마지막. 남은 자리에 나무 등
```
- **막는 것은 그리는 것과 같은 자리에서**: 소품을 세우면 `solid('c', x, z, 반지름)` · `sbx(x, z, 가로, 세로, ry)` · `solid('line', a, b, 반폭)` · `solid('poly', [점…])` 을 꼭 같이 적는다. 사람이 지나갈 틈은 1.05 이상.
- 이름: `rd`(모든 찻길) `big`(큰길) `side`(보도) `green` `rest` `BLD`(건물) `PLAY` `ZONE['west']` `HERO(x, z)`(놀이 구역 안인가) `free(p, r)` `clear(p, r)` `inside(p, m)` `zc`(건널목 둘레) `NOROW`(저절로 서는 가로등·가로수를 막을 땅) `g.light.append((자리, 크기, 방향|None, 색, 세기))`(진짜 빛) `LAMPS.append((x, y, z))`(등불).
- 스스로 빛나는 것은 `em` .5 이상. 한 덩어리로 부드러운 모양은 `g.lathe` · `g.ball` · `g.tube` · `g.mesh`.
- 큰길은 턱만큼 낮다(`LOW`). 큰길 위 물건은 `y=LOW`.
- 멀리서 안 보일 작은 소품은 세모를 아낀다. 구역 하나가 세모 25만을 넘지 않게.

**조각 `areas/<구역>_cells.py`** — `if` 없이 `job('m_<구역>_이름', 함수, …)`. 이름 앞글자: `m_`·`n_` = 간판·판(둘째 장), `t_` = 되풀이 무늬. 쓰기: `g.box(…, cells={'f': ('m_plaza_board', 1)})` 또는 `g.face(네 점, 'm_plaza_board', em=.8)`.

## 지킬 것
- 저장소는 **공개**다. 거리 사진·녹화·캡처는 눈으로 참고만 하고 넣거나 무늬로 쓰지 않는다. 가게 이름·상표·전화번호 대신 **종류만**(약국·치과·분식). 공공 이름(선부역·선부광장·길 이름·우체국·파출소·동 번호)과 썸어스 학원은 됨. 지도 사이트의 거리 사진을 자동으로 받지 않는다.
- 화면에 「지도 자료 © OpenStreetMap 기여자」를 남긴다.
- 목표 그림: `tools/blender/ref/zombie/{chase,turn,town3d,phone}.jpg` — 보라빛 밤하늘과 큰 달, 따뜻한 등불 웅덩이, 말랑하고 둥근 점토 모양, 또렷한 간판, 지저분하지 않은 바닥.

## 덜 끝난 맵을 먼저 보여 줄 때
`EDGE=1 CROP=x0,y0,x1,y1 Q=mid FULL=1 bash make.sh <일거리> build light out` — 잘라 만든 맵의 가장자리를 울타리로 막아 걸어 다닐 수 있게 하고, 빛은 중간 품질(약 12분). 내보낼 때 글자 판과 똑같은 자리에 겹친 민무늬 면은 저절로 뺌(깊이가 같아 글자가 묻힘). 아주 밝은 데는 `TOP`(1.35)까지만.

## 새 분위기 「해 질 녘」 (`LOOK=dusk`) — 두 게임이 쓰는 동네 `public/img/town3/`

보랏빛 밤 대신 남색 저녁 하늘 + 주황 가로등 + 젖은 길. `LOOK=dusk` 없이 구우면 예전 그대로이고, 엔진도 `town.json` 에 `look:'dusk'` 가 있을 때만 새 그리기를 쓴다(없으면 예전 그림과 같음).

```bash
LOOK=dusk Q=fine FULL=1 bash make.sh <일거리 폴더> build light out                          # 동네 전체 마지막 품질 → public/img/town3/ → /walk?new=3
LOOK=dusk Q=mid NAME=dusk bash make.sh <일거리 폴더> build light out                        # 전체를 빨리 보기(약 15분) → /walk?new=dusk
LOOK=dusk CROP=1150,760,1570,1180 NAME=cut1 bash make.sh <일거리 폴더> build light out     # 학원 앞만 → /walk?new=cut1 (학생 폰) · /walk?new=cut1&beam=1 (선생님 화면과 같은 단계)
BEAM=1 node pose.js <port> beam.png cut1 2 1920x1080 1 pose-a.json                         # 캐릭터 다섯을 세우고 시안과 같은 카메라로 찍기
node pose.js <port> phone.png cut1 1 844x390 2 pose-g.json follow                          # 뒤따라가는 실제 카메라 (DARK=1 이면 정전)
```

- **굽기** `look.py` 가 하늘·등불 밝기와 나뭇잎 진짜 색을 정하고 잎·차·유리 면에 이름을 붙임(`x_leaf` `x_pine` `x_car` `x_glass`). `pack.py` 는 그림의 넷째 값(alpha)에 재질을 적음: 1 벽, .92 잎, .8 간판, .66 차, .5 유리. `export.py` 는 색을 맞추지 않고 밝기만 눌러 담음(색은 엔진이).
- **늘 그리는 벽 판** 아파트 베란다처럼 조각난 벽은 하나씩 보면 작아서 폰에서 먼저 사라졌음(하늘이 비쳐 줄무늬로 보임). `export.py` 가 같은 벽면끼리 묶어 넓으면 늘 그림. 예전 분위기로 구운 지금 동네에는 이 고침이 없음.
- **엔진** `public/town-look.js`(하늘·안개·젖은 길·유리·잎·빛 번짐)와 `zt-3d.js` 의 `DK` 갈래. 잎은 내려받지 않고 폰이 나무 덩어리 겉에 스스로 뿌림. 단계표 `LQ`: r 잎 거리, n 촘촘함, s 크기, mi 길에 비친 그림의 해상도(0 = 흉내만), bl 화면 전체 빛 번짐. 「가볍게」는 벽 얼룩·간판 도드라짐·젖은 길 되비침을 빼고(`uLo`), 「보통」은 길에 비친 장면을 두 장면에 한 번만 그림(`W.half`).
- **재질 이름**: 차는 `G.car`(이름이 저절로 붙음) 말고 직접 만들면 `g.shine(시작 번호)`, 나무·울타리를 민무늬 벽으로 만들었으면 `g.leafy(시작 번호, 'x_leaf' 또는 'x_pine')` 를 불러야 윤기와 잎이 생김. 바늘잎(`x_pine`)은 옆면이 가파르면(향나무) 엔진이 잎을 작고 촘촘하게 뿌려 뿔 모양을 살림(`town-look.js` 의 `strew`).
- **카메라 앞 물건** 점무늬로 비치지 않고 통째로 작아지며 비킴(`export.py` 가 정류장·포장마차를 한 물건으로 묶음). 큰 건물 벽만 예전처럼 잘라 냄.
- 캐릭터 0.8배(`E.cs`), 뒤따라가는 카메라는 그만큼 가까이.
- 폰 부담(학원 앞, 보통 단계, 가로): 그리는 세모 14.3만 → 22.9만, 그리기 부름 42 → 91. 가볍게 단계는 10.1만 · 41. 진짜 폰에서는 아직 안 재 봄.

### 겹친 판 · 카메라 · 부딪히기 (해 질 녘 동네만. 예전 `town2` 에는 없음)

- **겹친 판**: 같은 자리에 두 판이 겹치면 걸을 때 까맣게 반짝인다. `street.py` 가 마지막에 `coplanar.split` 으로 작은 판(그림 있는 판)을 .0055 앞으로 떼고 똑같은 민판은 버린다. 로그의 「겹친 판 N 쌍 → 뗀 뒤 0」을 꼭 확인. 따로 세기: `python coplanar.py <일거리 폴더>/geom.npz`.
- **카메라를 막는 것**: `export.py` 의 `hard`(건물·담·자동차처럼 땅에 닿은 큰 것)가 꼭짓점 종류 `k = 3` 이 되고, 높이 지도 `grid.cam`(.25 칸마다 한 바이트: 아래 4비트 = 땅에서 이어진 높이, 위 4비트 = 떠 있는 것의 밑, 15 = 없음 → 빈 칸은 240)이 `town.json` 에 들어간다. `grid.cam` 이 있는 동네에서만 엔진(`zt-3d.js`)의 `NC` 길이 켜진다.
- **카메라**(`roomy`): 벽 앞에서 멈추고, 가까워질수록 조금 높아지며 넓게 본다. 벽이 들어오기 전에 양옆과 0.3초 뒤 자리를 미리 봐서 부드럽게 다가선다.
- **흐려지기**(`veils`): 막는 것은 절대 안 지운다. 사이에 낀 기둥·간판·지붕은 붙어 있는 조각끼리 묶어(`bunch`) 통째로 부드럽게 흐려진다. 또렷한 쪽은 `HOLE`, 흐린 쪽은 `GHOST` 로 한 번 더 그린다(한 번에 여덟 개까지).
- **부딪히기**(`town-map.js`): `bodies()` = 몸끼리 살짝 밀림(지름 `BODY.R` .66, 0.5초 밀면 지나감), `ease()` = 벽에서 팔 길이만큼 띄움. 잡히는 거리 `V.touch` .8 이 더 크므로 술래에게 잡히는 규칙은 그대로다.
