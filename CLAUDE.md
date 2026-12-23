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
- PART 4 바나나킥 `/bk` · `/b` — 서버 `bk.js`, 공용 계산 `public/bk-common.js`(서버·폰이 같은 골키퍼 계산), 규약 `docs/bk-protocol.md`
- PART 5~10 (새 게임): 공용 서버 틀 `minigame.js` + 게임별 `xx.js`, 공용 화면 틀 `public/g/`(host-kit·phone-kit·scene·**theme.css = 배경·버튼 모양 한곳**), 게임 목록 `public/games.js`(전환 막대·홈·리그 공용), 규약 `docs/minigame-protocol.md`. server.js 의 `MINI` 에 한 줄 추가하면 연결됨
  - PART 5 줄다리기 `/tw` · `/tp` — `tw.js`, `docs/tw-protocol.md`
  - PART 6 눈치게임 `/nc` · `/np` — `nc.js`, `docs/nc-protocol.md`
  - PART 7 의자 뺏기 `/ch` · `/cp` — `ch.js`, `docs/ch-protocol.md` (음악은 선생님 PC 에서 합성)
  - PART 8 반응속도 결투 `/rx` · `/rp` — `rx.js`, `docs/rx-protocol.md` (반응 시간은 폰이 직접 잼)
  - PART 9 섬 땅따먹기 `/ld` · `/lp` — `ld.js`, `docs/ld-protocol.md` (팀 2~4, 우리 땅 옆 칸만, 상대 칸은 튼튼함만큼 눌러야 뺏음)
  - PART 10 그림 맞히기 `/dr` · `/dp` — `dr.js`, `docs/dr-protocol.md` (사람만 그림, 단어는 그리는 폰에만, 기본 단어는 묶음 8개(cfg `cats`), 선생님 단어는 PC localStorage `sumus-dr:words` + 이름 붙인 묶음 `sumus-dr:packs`)
- 꾸미기 바탕: 세로 화면 `img/deco/avbg.webp`, 가로로 넓은 화면(PC) `img/deco/avbgw.webp` (avatar.html media query)
- 캐릭터: 말랑 워드 레이스(`word-race` 브랜치)의 3D 클레이 동물을 `public/clay/` 에 복사해 씀. `public/clay/av.js`(AV.draw: three.js 로 자세별 그림을 한 번 만들어 2D 캔버스에 drawImage, 휴대폰 게임 중에는 lazy 로 새 그림 안 만듦), 꾸미기 화면 `/avatar`(public/avatar.html + clay/editor.js, 아이템 전부 열림), 학생 폰 localStorage `sumus-island-av` → 입장 때 `av` 로 보냄 → 서버 `avatar.js` cleanAv 로 정리해 roster·결과·리그에 실어 보냄(봇은 randomAv)
- 이름표: `public/tags.js`(TAGS) — 모여 있어도 이름표끼리 비켜서고 머리까지 선으로 이어 줌(그리기만, 서버 위치 그대로). 퀴즈쇼·무궁화가 씀. 무궁화는 11명마다 한 줄씩 늘려 세움(mg-host.html `layoutRows`)
- 퀴즈쇼 섬·바다 그림: `tools/blender/quiz_island.py` 로 구움(블렌더 없이 `pip install bpy` 로도 됨) → `png2webp.py` → `public/img/quiz/*.webp`. 물가 모양 식은 파이썬 `RW()` 와 `common.js` `QB.shore()` 가 같아야 함. `?bake=0` = 예전 2D
- 배경 속 마스코트: `MASCOT` 자세에 `set:'mg'` 를 넣으면 스티커 테두리 없이 그 배경과 같은 빛·바닥 그림자로 구움(mascots3d.js `SETS`)
- 공용: `public/common.js`(IQ.makeClock 서버 시계, 스냅샷 보간, drawChar), `public/session-bar.js`(게임 전환 막대), `public/ceremony.js`(공용 시상식 CEREMONY.show)
- 오늘의 리그: server.js `setupLeague` + `public/league.js`(선생님) + `public/league-phone.js`(학생). 순위 점수 10/8/6/상위30% 4/참가 2, 중간에 멈춘 판은 기본 미반영
- SUMUS RECORD: 게임별 역대 최고 기록, **선생님 PC 브라우저 localStorage `sumus-records`** 에 저장(학원 전체 하나). 다른 PC/브라우저로 옮길 때는 리그 창의 「💾 기록 백업」(JSON 파일) → 새 PC에서 「📂 불러오기」(기록은 더 좋은 쪽만 남김, 리그는 선택해서 덮어씀)
- 이동 방식: 내 캐릭터는 폰에서 직접 움직이고 위치만 보고(서버는 속도 제한), 서버 40Hz 계산·20Hz 전송, 화면은 서버 시각 기준 보간

## 자동 테스트
- `npm test` (약 1분) — `tests/run.js` 가 빈 포트에 서버를 띄우고 `tests/*.test.js` 실행. 일부만: `npm test -- bk`
- 서버 흐름(수업 방·4게임·봇·리그·기록 알림)과 `bk-common.js`/`jr-common.js` 계산을 점검. 화면은 브라우저로 따로 확인
- 고친 뒤 push 전에 꼭 돌릴 것
- `tests/15-reconnect.test.js`: 10게임 모두 게임 중 학생 끊김→같은 pid 재입장(이름·색·팀·점수 유지)·선생님 화면 새로고침 이어짐
- 부하 점검(별도): `npm run load` (학생 50명, 약 3분) · `npm run load -- 60 ld` — 서버 CPU·지연·학생 1명 수신량, 기준 넘으면 실패. 명단(roster)은 `coalesce.js` 로 0.2초(눈치게임 0.4초) 안의 여러 번을 한 번으로 모아 보냄

## 새 게임/큰 화면 작업 방식
서버 모듈(`jr.js`·`bk.js` 패턴) + `docs/*-protocol.md` 작성 → 선생님 화면/폰 화면을 서브에이전트 2개로 병렬 제작 → 통합·테스트. 테스트는 socket.io-client 스크립트로 서버 흐름 확인 + 브라우저 확인.

## 남은 계획 (2026-10 기준)
- 게임 전환 타이틀 카드 연출, 게임별 배경음악(기본 작게, 끄기 가능), 퀴즈쇼·무궁화 연출 강화
- 사용자가 실제 수업에서 써 보고 줄 피드백 반영
