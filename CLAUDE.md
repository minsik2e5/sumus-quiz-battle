# SUMUS ISLAND — 작업 안내 (Claude용)

영어 학원 교실에서 쓰는 실시간 게임 사이트. 선생님 PC(빔프로젝터) + 학생 휴대폰. 사용자와는 한국어로 소통하고, 결과는 짧게 + "확인한 것 / 못 한 것"을 나눠서 보고한다.

## 저장소·배포
- GitHub: `minsik2e5/sumus-quiz-battle` 의 **`sumus-island` 브랜치** (main 아님. 같은 저장소의 다른 브랜치는 다른 프로젝트)
  - 받기: `git clone -b sumus-island https://github.com/minsik2e5/sumus-quiz-battle.git sumus-island`
- 실행: `npm install` → `node server.js` (또는 `실행하기.bat`) → http://localhost:3000
- 배포: Render 무료 플랜, https://sumus-island.onrender.com (서비스 `sumus-island`, id `srv-db29ak3tqb8s73cio490`, 빌드 `npm install --omit=dev`, 시작 `npm start`)
  - **push 해도 자동 배포가 안 됨** → Render 연결 도구 `trigger_deploy` 로 직접 배포하거나 대시보드에서 Manual Deploy
  - 무료 플랜은 15분 미사용 시 잠들고, 다시 켜지면 서버 메모리(방·리그)가 비워짐

## 구조
- 한 "수업 방"(세션) = 방 번호 하나에 4게임 방이 묶임. 선생님 화면 오른쪽 위 ①②③④ 버튼으로 전환, 학생은 `goto` 로 자동 이동(이름·색 유지). `server.js` 의 `KINDS`·`sessions` 참고
- PART 1 퀴즈쇼 `/host` · `/play` (server.js 안, 문제 글 400자까지 — 긴 문제는 화면에서 글자 크기 자동 줄임)
- PART 2 무궁화 `/mg` · `/m` (server.js 안, 거리 설정 dist 1/1.5/2)
- PART 3 단체 줄넘기 `/jr` · `/j` — 서버 `jr.js`, 공용 계산 `public/jr-common.js`, 규약 `docs/jr-protocol.md`
  - 선생님 화면 노을 부두는 `tools/blender/stage/bake_jr.py` 로 구움 → `public/img/baked/jr/`(sky·deck·lamps). 카메라 값은 bake_jr.py 와 jr-host.html `JRD` 가 같아야 함. 25명부터 네 줄(`cellPos4`, 그리는 자리만) 부두(deck)는 하늘 위에 따로 얹어 줄이 땅을 칠 때 출렁이고, 등불은 게임이 흔듦
  - 폰 경기 장면(줄넘기·바나나킥)도 구운 그림: `bake_jr.py phone·mates`, `bake_bk.py pground·pback` → 값은 jr-play.html·bk-play.html 의 `PHD` 와 같아야 함. 폰은 실시간 3D 없음, `?bake=0` 이면 예전 그림
- PART 4 바나나킥 `/bk` · `/b` — 서버 `bk.js`, 공용 계산 `public/bk-common.js`(서버·폰이 같은 골키퍼 계산), 규약 `docs/bk-protocol.md`
  - 선생님 화면 경기장은 `tools/blender/stage/bake_bk.py` 로 구움 → `public/img/baked/bk/`. 카메라 값은 bake_bk.py 와 bk-host.html `BKD` 가 같아야 함. 골키퍼는 `formation()` 이 그리는 자리만 벌림(판정은 서버 위치 그대로)
- PART 5~10 (새 게임): 공용 서버 틀 `minigame.js` + 게임별 `xx.js`, 공용 화면 틀 `public/g/`(host-kit·phone-kit·scene·**theme.css = 배경·버튼 모양 한곳**), 게임 목록 `public/games.js`(전환 막대·홈·리그 공용), 규약 `docs/minigame-protocol.md`. server.js 의 `MINI` 에 한 줄 추가하면 연결됨
  - PART 5 줄다리기 `/tw` · `/tp` — `tw.js`, `docs/tw-protocol.md`
    - 선생님 화면은 구운 무대: `tools/blender/stage/tw_bake.py` → `tw_pack.py` → `public/img/baked/tw/`. 원근 카메라 값이 파이썬과 tw-host.html `BK` 에 같이 있음. 판이 끝나면 진 팀이 웅덩이에 풍덩(그리기만, 판정은 서버 그대로)
  - PART 6 눈치게임 `/nc` · `/np` — `nc.js`, `docs/nc-protocol.md`
  - PART 7 의자 뺏기 `/ch` · `/cp` — `ch.js`, `docs/ch-protocol.md` (음악은 선생님 PC 에서 합성)
  - PART 8 반응속도 결투 `/rx` · `/rp` — `rx.js`, `docs/rx-protocol.md` (반응 시간은 폰이 직접 잼)
  - PART 9 섬 땅따먹기 `/ld` · `/lp` — `ld.js`, `docs/ld-protocol.md` (팀 2~4, 우리 땅 옆 칸만, 상대 칸은 튼튼함만큼 눌러야 뺏음)
    - 선생님 화면은 구운 무대: `tools/blender/stage/ld_bake.py`(bg·atlas) → `ld_pack.py` → `public/img/baked/ld/`. 48° 정사영, 좌표 식은 파이썬과 ld-host.html `BK` 가 같아야 하고, 지도(`ld.js` MAP)를 바꾸면 다시 구워야 함(안 맞으면 예전 화면으로 나옴)
  - PART 10 그림 맞히기 `/dr` · `/dp` — `dr.js`, `docs/dr-protocol.md` (사람만 그림, 단어는 그리는 폰에만, 기본 단어는 묶음 8개(cfg `cats`), 선생님 단어는 PC localStorage `sumus-dr:words` + 이름 붙인 묶음 `sumus-dr:packs`)
    - 선생님 화면은 구운 바닷가 화실(`dr_bake.py` → `img/baked/dr/`, 이젤이 종이 자리에 맞춰짐). 그리는 폰은 화면 전체를 90도 눕혀 씀(`rot`, 좌표 변환은 dr-play.html `toPt` 한곳, 「세로로 보기」는 폰에 기억)
- 맛보기(시험판) 좀비 섬 `/zb` · `/zp` — `zb.js`, `docs/zb-protocol.md`. `games.js` 의 `beta: true` 라 홈 타일 12개에는 없고 머리 줄 「맛보기」 버튼으로 고름. 지도·숫자는 `public/zb-map.js` 한곳, 숨은 좀비는 공개 전까지 그 폰의 `zb:me` 에만 실음, 밸런스는 `tools/sian/zombie/balance.js`
- 선부동 새 맵 게임(PART 11·12, 홈 타일에 「새 게임」 표시 = `games.js` 의 `fresh: true`): 🧟 좀비 동네 `/zt` · `/ztp`(`zt.js`, 숫자 `public/zt-map.js`) — 폰에서 3D 선부동을 걸어 다님. 🚓 경찰과 도둑 `/cr` · `/crp`(`cr.js`, 숫자 `public/cr-map.js`, 감옥·천막·모자 `public/cr-3d.js`) — 도둑은 보석을 아지트로, 경찰은 잡아서 시계탑 감옥으로. **같이 쓰는 것**: 서버 `town-game.js`, 지도·길 찾기 `public/town-map.js`, 폰 틀 `public/town-play.js`, 빔 틀 `public/town-host.js`, 모양 `public/town.css`, 첫 판 튜토리얼 `public/town-tut.js`(설정 처음만·늘·안 함), 소리 `public/town-snd.js`, 빔의 큰 순간 연출 `public/town-show.js` (젤리·방울·별 `public/town-fx.js`)(`docs/town-show.md`, 주소 끝 `?show=0` 이면 끔, 폰 `?tut=reset` 이면 도움말 다시), 3D 엔진 `public/zt-3d.js`(`/walk` 도 씀). 게임 파일은 규칙에 맞춘 글·물건만 넘김. 약속은 `docs/town-games.md`, 소식 말은 `docs/zt-protocol.md`·`docs/cr-protocol.md`. 폰에서 실시간 3D 를 돌리는 것은 이 게임들과 `/walk` 뿐. 난이도는 `tools/sian/zombie/balance-town.js`·`tools/sian/cr/balance.js`(규칙·맵을 바꾸면 6·12·20·30명 다시 재기, 어느 편도 60% 안 넘게), 홈 그림은 `tools/shoot-town.js`. 테스트 22·23 은 오래 걸리니 `PART=0/4 npm test -- 23-` 처럼 나눠 나란히
- 꾸미기 바탕: 세로 화면 `img/deco/avbg.webp`, 가로로 넓은 화면(PC) `img/deco/avbgw.webp` (avatar.html media query)
- 캐릭터: 말랑 워드 레이스(`word-race` 브랜치)의 3D 클레이 동물을 `public/clay/` 에 복사해 씀. `public/clay/av.js`(AV.draw: three.js 로 자세별 그림을 한 번 만들어 2D 캔버스에 drawImage, 휴대폰 게임 중에는 lazy 로 새 그림 안 만듦), 꾸미기 화면 `/avatar`(public/avatar.html + clay/editor.js, 아이템 전부 열림), 학생 폰 localStorage `sumus-island-av` → 입장 때 `av` 로 보냄 → 서버 `avatar.js` cleanAv 로 정리해 roster·결과·리그에 실어 보냄(봇은 randomAv)
  - 그림 두 가지: **선생님 화면은 테두리 없는 부드러운 그림**(`AV.soft`, candy.css 만 있는 화면. 연한 캐릭터가 안 묻히게 둘레에 번지는 그늘 `SHADE`), 휴대폰·꾸미기 화면은 흰+먹색 스티커 테두리(clay.js `stickerize`). 마스코트도 선생님 화면에서는 테두리 없음(clay.js `hostSoft`)
  - 캐릭터 빛은 `public/clay/looks.js` 한곳(day·sunset·night, 시안 = 블렌더 해·하늘과 같은 값). 게임은 `LIVE3D.init({ light: 'day' | { look: 'day', dir: [x,y,z] } })` 만 고르면 실시간 3D 와 그림 캐릭터 색(`AV.look`)이 같이 바뀐다. 그림은 낮 빛 한 벌만 만들고 노을·밤은 색을 입힘(av.js `TONE`). 이 빛을 쓰면 그림자 상자·바닥이 캐릭터 자리에 맞춰지고(live3d-core.js `hug`) 발밑 그늘은 한 번에 그림(`contactShadow`). 빛을 바꾸면 임시 그림도 다시 굽기
  - 그림 캐릭터의 바닥 그림자는 `AV.shade`(av.js) 한곳: `LIVE3D.init` 의 light·shadow 와 같은 해 방향·색으로 눕고, `SCENE.shadow`·`IQ.drawChar`·무궁화가 부름. 휴대폰·예전 배경은 `false` 를 돌려줘 예전 타원 그대로. 내려다보는 정도는 live3d.js `FLAT`(카메라를 바꾸면 같이)
  - 그림 캐릭터가 걷는 쪽 보기: `AV.draw(..., { pose: 'happy', yaw })`(라디안, + = 화면 오른쪽, 3D 의 yaw 와 같음) 또는 `HK.drawAv(..., { pose: e.tv = AV.turn('happy', yaw, e.tv), mood: 'happy' })`. 네 방향(±20·±60°) + 걷는 팔 두 장, 대기실에서 `AV.warm(av, ['happy@-60', 'happy@60', 'happy@20', 'happy@-20'])` 로 미리 만들기. 쓰는 게임에서만 만들어짐(지금은 의자 뺏기)
  - 그림이 뜨는 순서·보관: `av.js` RANK(지금 화면 → 모두의 첫 자세 → 나머지 → 손동작). 아직 없으면 미리 구운 임시 그림 `img/baked/av/`(동물×색, clay.js 의 모양·색을 바꾸면 서버를 켜고 `node tools/bake-av.js` 후 출력된 표를 `STAND` 에). 만든 그림은 PC 브라우저 IndexedDB `sumus-av` 에 남아 다음 게임에서 바로 씀(clay.js·items.js·looks.js·av.js 가 바뀌면 스스로 비움, 끄기 `?avcache=0`)
- 이름표: `public/tags.js`(TAGS) — 모여 있어도 이름표끼리 비켜서고 머리까지 선으로 이어 줌(그리기만, 서버 위치 그대로). 퀴즈쇼·무궁화가 씀. 무궁화는 뒷모습이라 이름표를 등에 붙임(통과는 머리 위, 잡혀서 빠질 때는 발밑)
  - 줄지어 서는 게임(바나나킥·줄넘기)은 `public/rowtags.js`(ROWTAGS): 앞줄 이름은 발밑 한 줄, 뒷줄 이름은 머리 위로 줄마다 한 줄씩. 게임 중 칸은 작게: 조작 안내는 첫 판 처음 15초만, 게임 이름 칩은 숨김(candy.css). 시상식 옆 순위표(`.slim`)는 풍선 아치 아래에서 시작하고 이름·점수만
- 퀴즈쇼 섬·바다 그림: `tools/blender/quiz_island.py` 로 구움(블렌더 없이 `pip install bpy` 로도 됨) → `png2webp.py` → `public/img/quiz/*.webp`. 물가 모양 식은 파이썬 `RW()` 와 `common.js` `QB.shore()` 가 같아야 함. `?bake=0` = 예전 2D
- 무궁화 배경(산호 둑길 + 야자수 문어 섬): `tools/blender/stage/bake_mg.py` 로 구움(카메라 = 게임 원근 그대로, 끝나면 px 차이를 스스로 검사) → `public/img/baked/mg/bg.webp`. mg-host.html 이 `BAKED.get('mg/bg')` 로 화면에 꽉 늘려 그림(비율이 달라도 트랙 자리 그대로). 그림이 없거나 `?bake=0` 이면 예전 배경(bd-mg.js)
  - 카메라 값은 세 곳이 같아야 함: mg-host.html `VIEW`·`K`, bd-mg.js `MG_K`, bake_mg.py `KZ·HZ·Y0·HWh`. 당겨 보기(`follow`, 최대 1.6배): 맨 뒤 사람이 화면에 남는 만큼 천천히 따라 들어가고, 술래가 보는 동안은 멈춤. 누가 출발선으로 돌아가면 다시 넓게
  - 서는 자리(`layoutRows`, 그리기만): 다섯 명쯤씩 출발선 뒤로 줄 서고, 벌어지거나 결승선에 가까울수록 진짜 거리로. 통과한 사람은 결승선 옆 모래밭 양쪽(`finSpot`)
- 의자 뺏기 무대(회전목마)는 구운 조각 + 실시간: `tools/blender/stage/bake_ch_nc_rx.py <조각> <배율> <샘플>` → `… webp <조각>` → `public/img/baked/ch/`(bg·stage·chair·note). 카메라 값은 파이썬 `CH` 와 ch-host.html `CAM`(`public/clay/bakecam.js`)이 같아야 함. 전구 불빛·의자·걷는 자리는 게임이 그리고, 지붕·기둥은 위 캔버스에 한 번 더 그려 학생 앞에 옴. `?bake=0` = 예전 배경. 이름표는 `tags.js`
- 눈치게임 광장(조개 모자이크 + 돌계단 응원석)도 같은 스크립트(`nc.bg·stage·fan·ball`, 파이썬 `NC`·`NT` = nc-host.html `CAM`·`STEP`). 살아 있는 사람은 광장에 어긋난 무리로(`public/crowd.js`), 지난 판까지 탈락한 사람은 돌계단에 앉음(`place()`), 판 결과는 까닭별 한 줄씩. 누른 번호·💥·하트는 이름표 안(`plate()`), 이름표는 모두 발등 자리, 막 눌렀을 때 1초만 머리 위
- 서는 자리 `public/crowd.js`(CROWD, 눈치게임·반응속도): 이름표가 남의 얼굴을 안 가리고 이름표끼리 안 겹치게 판마다 한 번 계산해 고정(그리기만). 반응속도 14명까지는 `spots`(매트 두 개 자리)에 한 무리씩. 이름표 크기·캐릭터 키를 바꾸면 `label`·`U` 값도 같이
- 반응속도 결투 나무 무대도 같은 스크립트(`rx.bg·stage`, 파이썬 `RX`·`RLX/RLY/RLZ` = rx-host.html `CAM`·`rig()`). 신호등 몸통만 굽고 불은 `#lamp.b3`(DOM, 전환 효과 없음 = 즉시), 신호를 기다리는 동안 장식 전구는 꺼 둠
- 홈(/) 게임 고르기: 그림 타일 10개 → 고른 게임 설정만 크게, 「수업 방 열기」는 아래 막대에 늘 보임. 타일 그림 `public/img/home/<id>.webp` 는 `node tools/shoot-home.js` 로 실제 게임 화면을 찍어 만듦(새 게임이면 다시 돌리기)
- 학생 폰 모양: `public/clay/candy-phone.css` 한곳(흰 카드·번호 동그라미·큰 버튼, 폰 화면 10개에 맨 마지막으로 얹음, 새 게임은 phone-kit.js 가 자동으로 불러 줌). 글자 강조는 색 대신 `<b class="hy|hr|hg|hb">`(노랑 형광펜·빨강·초록·파랑)
- 폰 배경 그림: `tools/blender/phone_bg.py`(블렌더 PNG) → `BG=<폴더> node tools/bake-phone-bg.js phone`(마스코트 얹기) → `public/img/phone/<id>.webp` 장당 약 50KB. 폰 퀴즈쇼 섬은 `node tools/bake-phone-bg.js island`(퀴즈쇼 섬을 다시 구우면 이것도 다시), 의자 뺏기 조개는 `phone_bg.py -- shell`. 폰에서 실시간 3D 는 안 돌림
- 반응속도 선생님 화면: 이름+기록을 발밑 이름판 한 장(`plate()`)에, 판 결과는 신호등 자리 카드(`#rres`)에 → 40명까지 안 겹침
- 줄넘기·무궁화·바나나킥 마스코트는 배경과 같은 빛으로 구운 점토 그림(`img/baked/<게임>/mascots.webp`, 표는 `mascot.js` SHEETS). 자세를 바꾸면 다시 굽기: `tools/bake-mascots.js` → `stage/bake_mascots.py` (`tools/blender/stage/README.md`)
- 배경 속 마스코트: `MASCOT` 자세에 `set:'mg'` 를 넣으면 스티커 테두리 없이 그 배경과 같은 빛·바닥 그림자로 구움(mascots3d.js `SETS`)
- 공용: `public/common.js`(IQ.makeClock 서버 시계, 스냅샷 보간, drawChar), `public/session-bar.js`(게임 전환 막대), `public/ceremony.js`(공용 시상식 CEREMONY.show — 구운 밤바다 무대 `img/baked/cer`, 층 순서 하늘→불꽃→풍선 아치→조명→시상대→캐릭터, 멈춘 층은 한 장으로 합쳐 둠)
  - 발표 전에 1등이 새지 않게: 시상식 제목·설명에 시상대에 설 사람 이름이 있으면 1등이 나올 때까지 가림. 폰 결과 화면은 `public/reveal-wait.js`(REVEAL) 한곳, 선생님 화면이 바뀐 순간 오는 신호 `cer:cue` 를 따름(신호가 없으면 ceremony.js `timeline()` 과 같은 시각).
  - 결과 발표 순서(그만! → 3·2등 → 그림자 → 1등 → 특별상 → 리그)·특별상 규칙 `award-rules.js`·폰 카드는 `docs/ceremony-protocol.md`. 느린 PC 는 시상식이 스스로 가벼워짐(강제: `?bg=lite`)
- 배경음악·공용 소리: `public/bgm.js`(BGM) 한곳, 선생님 화면에서만. 게임은 `BGM.phase(단계)`·`BGM.left(남은 초, 한 판 초)`·`BGM.cue('count'|'go')` 만 부르면 곡·마지막 10초·카운트다운이 같게 나옴. 음악 버튼(끔/작게/보통, `sumus-bgm`)과 🔊(`sumus-island-mute`, 전부 끔)는 따로
  - 곡은 새로 지은 것: `tools/bgm/songs.py` → `public/snd/*.mp3`(설명 `tools/bgm/README.md`, 고치면 `check.py` 로 재기). 의자 뺏기 음악은 게임의 일부라 `BGM.tune('chair')`(음악 버튼과 무관)
- 오늘의 리그: server.js `setupLeague` + `public/league.js`(선생님) + `public/league-phone.js`(학생). 순위 점수 10/8/6/상위30% 4/참가 2, 중간에 멈춘 판은 기본 미반영
- SUMUS RECORD: 게임별 역대 최고 기록, **선생님 PC 브라우저 localStorage `sumus-records`** 에 저장(학원 전체 하나). 다른 PC/브라우저로 옮길 때는 리그 창의 「💾 기록 백업」(JSON 파일) → 새 PC에서 「📂 불러오기」(기록은 더 좋은 쪽만 남김, 리그는 선택해서 덮어씀)
- 이동 방식: 내 캐릭터는 폰에서 직접 움직이고 위치만 보고(서버는 속도 제한), 서버 40Hz 계산·20Hz 전송, 화면은 서버 시각 기준 보간

## 자동 테스트
- `npm test` (약 1분. 클라우드에서는 6분쯤 걸려서 파일별로 동시에 돌리는 편이 빠름) — `tests/run.js` 가 빈 포트에 서버를 띄우고 `tests/*.test.js` 실행. 일부만: `npm test -- bk`
- 서버 흐름(수업 방·4게임·봇·리그·기록 알림)과 `bk-common.js`/`jr-common.js` 계산을 점검. 화면은 브라우저로 따로 확인
- 고친 뒤 push 전에 꼭 돌릴 것
- `tests/15-reconnect.test.js`: 10게임 모두 게임 중 학생 끊김→같은 pid 재입장(이름·색·팀·점수 유지)·선생님 화면 새로고침 이어짐
- 부하 점검(별도): `npm run load` (학생 50명, 약 3분) · `npm run load -- 60 ld` — 서버 CPU·지연·학생 1명 수신량, 기준 넘으면 실패. 명단(roster)은 `coalesce.js` 로 0.2초(눈치게임 0.4초) 안의 여러 번을 한 번으로 모아 보냄

## 새 게임/큰 화면 작업 방식
서버 모듈(`jr.js`·`bk.js` 패턴) + `docs/*-protocol.md` 작성 → 선생님 화면/폰 화면을 서브에이전트 2개로 병렬 제작 → 통합·테스트. 테스트는 socket.io-client 스크립트로 서버 흐름 확인 + 브라우저 확인.

## 남은 계획 (2026-10 기준)
- 시안(미리 보기 그림) 그리는 도구: `tools/sian/`
- 「좀비 섬」: 맛보기까지 만듦. 학생들과 해 본 뒤 그래픽에 더 들일지, 접을지 사용자가 정함. 구성안 `docs/zb-plan.md`, 시안 `tools/blender/ref/zombie/`. 둥근 섬 대신 실제 동네 길로 바꾸는 구성안은 `docs/zb-town-plan.md`
- 블렌더로 만든 넓은 선부동: `/walk?new=3`(「다음 자리」 단추로 학원·광장·시장·먹자골목·아파트를 건너뜀)와 선부동 게임들이 씀. 파일 `public/img/town3/`(해 질 녘, 게임이 씀) · `public/img/town2/`(예전 보랏빛, 느린 폰만. 둘의 벽은 똑같아야 함) (`town.json` 의 `v: 3`, 칸마다 나눠 받음), 만드는 법 `tools/blender/town/README.md`, 간판·작은 소품만 고쳤으면 `relight.py` 로 구운 빛을 옮겨 씀. 다시 굽기는 `LOOK=dusk Q=fine FULL=1 bash tools/blender/town/make.sh <폴더> all` → town3, `LOOK` 없이 하면 town2(하나에 약 40분, 마지막 판은 본방에서만)
- 3D 선부동 폰 시험 `/walk` (`public/zb-walk.html`·`zb-walk.js`, 홈에는 안 보임): 미리 구운 동네(`public/img/town/`, `node tools/sian/zombie/town/bake.js <port>`)를 폰에서 실시간 3D 로 걷고 초당 장면 수를 잼. 다른 게임의 「폰에서 실시간 3D 는 안 돌림」 규칙은 그대로, `/walk` 와 좀비 동네만 예외
- 게임 전환 타이틀 카드 연출, 퀴즈쇼·무궁화 연출 강화
- 사용자가 실제 수업에서 써 보고 줄 피드백 반영
