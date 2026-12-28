# 말랑 워드 레이스 — 인수인계 (2026-12-12)

새 세션이 이어받을 때 이 문서를 먼저 읽는다. 사용자는 한국어로 대화하는 영어 강사(민식 선생님)다. 답은 한국어로 짧고 쉽게.

## 프로젝트
- 교실용 실시간 영어 단어 퀴즈. 저장소 `sumus-quiz-battle`(공개), 브랜치 `word-race`, 폴더 `word-race/`. **`word-race` 브랜치에 푸시하면 Cloudflare Workers에 자동 배포**된다.
- 사이트: https://sumus-word-race.minsik2e5.workers.dev (`/host` 교사 빔, `/teacher`, `/play` 폰, `/me` 학생 기록).
- 구조: Cloudflare Workers + Durable Objects(GameRoom, Academy). 순수 엔진 `src/game.js`(스타일 classic|bell|race|boss), 호스트 three.js 무대 `public/host/`, 폰 `public/play/`, 공용 `public/shared/`.
- 개발: `cd word-race && node scripts/gen-static.mjs && WRANGLER_SEND_METRICS=false ./node_modules/.bin/wrangler dev --port 8800 --persist-to .wrangler/state-x` , 테스트 `npm test`(96개 통과가 기준).
- 브라우저 확인은 Playwright(swiftshader 인자 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`).

## 지켜야 할 것 (중요)
- **저장소가 공개**다. 실제 학생 이름·비밀번호·토큰·학평/교과서 지문 원문을 절대 올리지 않는다. 테스트·스크린샷은 가짜 이름만(홍길동 김하나 이두리 박세찬 강바다 윤나래 정다솜 한별이 오누리 임초롱 조은비 문가람). `word-race/.dev.vars`는 열거나 출력하지 않는다.
- 커밋 전에 실제 이름이 diff에 없는지 검사한다(.dev.vars의 3글자 한글 이름 중 가짜 이름을 뺀 것이 diff에 0건이어야 함).
- 비공개 단어 팩(단원고·강서고 등)은 코드가 아니라 Cloudflare KV(`CONTENT`, 키 `packs`)에 있다. 쓰기 전에 항상 GET→병합→PUT(통째로 덮어씀).
- 커밋 문구 끝에 `Co-Authored-By`와 세션 줄. 코드·주석에 모델 이름을 쓰지 않는다.
- 유명 캐릭터·게임을 닮은 디자인 금지(오리지널만).

## 2026-12-14 능률VOCA 표제어/파생어 (구현·배포)
- `public/host/relfilter.js`(순수 함수) + `setup.js`: 교재 단어에 `rel`(head|deriv)이 있으면 `전체·표제어·파생어` 칩(메인 카드·단어 고르기 창). 설정값 `S.rel`은 `wr.settings`·반 저장·최근 수업에 같이 저장. 선택(`wr.sel.<교재>`)은 그대로 두고 칩으로 걸러서 보여 주므로 '전체'로 돌리면 원래 선택이 돌아온다.
- 단어 줄 `표`/`파` 배지(파생어는 들여쓰기), DAY 체크·범위 칩·전체 선택/해제·개수·예상 문제 수가 칩 기준. 단어 600개 넘는 교재는 DAY를 접어서 그림(▾ 버튼).
- 오답 보기: 단어에 `grp`(DAY|종류)를 실어 `pickDistractors`가 같은 묶음에 +3점(없으면 예전 그대로). 테스트 `test/relfilter.test.js`.
- 상식 난이도(B)는 아직 안 함(쌤 확인 대기).

## 지금까지 끝낸 것 (모두 배포됨)
- 설정 화면 개편(오늘은 뭐 할까요? → 새 수업), 기록/포인트 되돌리기, 게임 취소(voided).
- 소리(WebAudio 합성 20종, BGM 4종), 진동, 폰 움직임, 호스트 연출(오프닝 타이틀, 정답 공개, 우승 세리머니, 보스 KO).
- 겨울 시즌 스킨 + D-day 띠 + 시험 날짜 설정, `/me` 내 카드(칭호 11종, 등급 프레임, PNG 저장).
- Codex 2D 그림: 겨울 마을 배경(`public/assets/art/winter-bg.webp`), 월계관·트로피를 내 카드에 사용.
- 3D 소품: 시상 화면 트로피·월계관, 겨울 로비 트리·눈.
- 버튼·메뉴 통일(말랑 캔디 스타일, 토큰은 `shared/sticker.css`, `html[data-ui="candy"]`로 호스트·폰·/me에만 적용).

## 2026-12-14 땅 없애기(hexrun) 1·2단계 (구현)
- 영상 같은 영어 없는 실시간 액션. 규칙 `docs/TILE-ACTION-SPEC.md`, 메시지 규약 `docs/HEXRUN-PROTOCOL.md`. 서버 틱 20Hz(빔)/10Hz(폰), 방 안 타이머로 돌림(알람 아님). 엔진 `src/hexrun.js`, 공용 이동 물리 `public/shared/hexmove.js`(서버·폰 예측이 같은 코드), `src/game.js` "땅 없애기" 구역, 테스트 `test/hexrun.test.js`(21개).
- 빔 3D `public/host/hexrun.js`+css(tile.js 지오메트리 재사용, tile.js 는 export 만 추가), 폰 `public/play/hexrun.js`(조이스틱·점프·미니맵·예측), 설정 카드 '땅 없애기'(60/90/120초, 영어 설정 숨김), 기존 카드는 '사라지는 땅 (영어 퀴즈)'.
- 점검 봇 `scripts/hexrun-bots.mjs` (`--n 30 --drive --sec 60`). 순위=오래 버틴 순(생존자 공동 1등), 예정 시간 절반 미만에서 교사가 끝내면 포인트 없음.
- 2단계: 밟힘 번쩍→떨림→조각 낙하, 층 드러남, 탈락 슬로모션(0.35배 0.6초)·카메라 접근, 소리 step/jump 추가(`shared/sfx.js`), 프레임 `docs/hexrun-frames/`.
- 쌤 피드백 반영(2026-12-14): 출발 3초·착지 1.2초 유예, 속도 4.2·점프 4.2단위·땅 1.3초, 인원 7명 이상 4층·사람당 170칸(최대 반지름 14), 빔 캐릭터 1.45배·이름표 크게, 혼자 연습 결과 "연습 끝!", 폰 3인칭 3D 추격 뷰(저사양·fps<24 이면 2D 미니맵 자동 폴백, `?hx=2d|3d`), 터치 점검 `scripts/hexrun-e2e.cjs`.
- 빔·폰 공용 3D 장면 `public/shared/hexscene.js`(mode host|chase, 품질 0~3, API는 파일 머리 주석). 폰은 자동 2D 폴백 없음(WebGL 불가일 때만 2D), 느리면 3D 안에서 품질 단계를 낮춤. 폰은 친구 이름을 몰라 친구는 번호별 동물·색, 이름표 없음. 땅 사라짐 1.6초·점프 4.8로 완화. 비교 사진 `docs/hexrun-frames/06-beam-vs-phone.jpg`.
- 추가 7가지(2026-12-14, 쌤 승인): ① 난이도 쉬움/보통/어려움(`config.level`; 땅 사라짐 2.0/1.6/1.1초, 유예·속도·점프는 `src/hexrun.js` LEVELS + `shared/hexmove.js` LEVEL_MV, 폰 예측은 hexState.mv 사용) ② 시작 전 연습 10초(`hexPractice`, 땅 안 깨짐·추락 없음, 이어서 3-2-1) ③ 탈락 후 3D 관전(◀▶·탭)+응원 4종(`cheer` + `to`, 탈락자만) ④ 긴장 연출(생존 ≤5명 비네트·BGM·카메라, 우승 슬로모션, reduced-motion 끔) ⑤ 1·3·5판 합산(`hexRounds`, 점수=버틴 시간 합계, 판 사이 9초 자동, 포인트 정산은 전체 세션 1회, 일찍 끝내기 규칙은 전체 예정 시간 기준) ⑥ 일시정지·'한 번 더'(`{t:'again'}`, 새 기록) ⑦ 팀전(`mode:'team'`, 팀 기록=가장 오래 버틴 친구, 남은 팀 1개면 끝). 봇 옵션: `--level --rounds --practice --team`.
- 쌤 폰 녹화 분석으로 확정된 원인(2026-12-16): 조이스틱 원점을 영역 안쪽으로 clamp 해서, 화면 가장자리에 닿은 손(엄지·손바닥)이 처음부터 최대 기울기가 됨. 수정: 원점=닿은 점, 가장자리 28px·큰 접촉(≥40px) 무시, 데드존 19%(멈춤 12%) 히스테리시스, 링 그림만 화면 안으로 보정. 진단 패널(시간 칩 3초 길게)에 손가락 좌표·원점·접촉 크기·무시 횟수 표시. 점검 `scripts/hexrun-e2e.cjs --scenarios` 의 8~11번.
- 실측 필요: 실제 폰 지연에서의 보정 느낌, 교실 PC 속도(swiftshader 30명 약 5fps 상대치만), 소리 크기. 이 환경에는 `.dev.vars`가 없어 이름 검사는 가짜 이름 기준만. `hexrun.js`의 `layerLeft`는 안 쓰는 함수(지워도 됨).

## 남은 일
0. **새 방식 "사라지는 땅"(v2) 구현 완료(2026-12-14)**: 규칙 `docs/TILE-MODE-SPEC.md`, 서버↔화면 메시지 `docs/TILE-PROTOCOL.md`, 엔진 `src/tile.js`(순수)+`src/game.js` '사라지는 땅' 구역, 테스트 `test/tile.test.js`, 빔 3D `public/host/tile.js`·`tile.css`, 폰 `public/play/tile.js`, 격자 공용 `public/shared/hex.js`, 소리 crack/fall/land. 점검용 봇 `scripts/tile-bots.mjs`(손님 방), 연속 프레임 컨택트시트 `docs/tile-frames/`. 남은 것: 실제 교실 PC·폰에서 속도·소리 확인, 위층 타일에 가려진 아래층 캐릭터, 부활 장면 실측.
1. **Codex 이미지 2차(UI용)**: 방식 카드 대표 그림 4장(mode-basic/bell/race/boss), 아이콘 12장(ic-coin, medal, heart, flame, bolt, shield, star, gift, notebook, phone, speaker, gear), 빈 화면 3장(empty-waiting/error/offline). 스타일은 `docs/codex-samples.md`의 공통 규칙(따뜻한 플랫, 투명 배경 PNG 1024, 글자 없음). 생성은 쌤 컴퓨터의 Codex 앱으로만 가능(codex-image 스킬). 결과는 WebP로 줄여 `public/assets/art/`(또는 `ui/`)에 넣고 방식 카드·메뉴 아이콘에 연결. 오프닝 일러스트(`opening.webp`)는 아직 어디에도 안 썼다(평면 그림이라 오프닝 카드 배경으로 쓸지 판단 필요).
2. **중간 종료 상금 규칙 — 쌤이 결정함(2026-12-12)**: 교사가 "끝내기"를 눌렀을 때 **푼 문제 수가 전체 문제의 절반 미만이면 포인트 없이 끝난다**(순위·참가 포인트 모두 지급 안 함, 기록은 '중간 종료'로 남기되 통계·상금에서 제외). 절반 이상이면 지금처럼 정상 지급. 보스를 일찍 쓰러뜨려 끝난 경우는 **정상 종료**로 처리(쌤이 따로 말하지 않아 기본값으로 정함). 지금 코드: `host.msg 'end'` → `_final` → `recordFinal`(`src/room.js` 약 290행)이 무조건 지급. 구현 방향: 끝내기 때 확인창(문제 수와 "포인트가 지급되지 않아요" 안내, 취소/그래도 끝내기), `_final`에 `early` 플래그를 넘겨 recordFinal에서 지급을 건너뜀, 호스트 최종 화면과 폰 최종 화면에 "중간에 끝나서 포인트는 없어요" 표시, 교사 화면 기록에서 '중간 종료' 라벨. 테스트(src/game 엔진·academy)를 추가하고 4가지 방식 모두 확인.
3. 후보(쌤이 아직 고르지 않음): 틀린 단어 자동 기록+복습 게임, 수업 끝 요약, 숙제 모드, 단원고 3·4과·21/22번 지문 문제 팩, 폰 없는 학생용, 실제 교실 PC 속도 점검(24명 이상·팀전), 4:3 프로젝터 확인.
4. 알려진 사소한 것: 교재 9개 이상이면 설정 왼쪽 열이 스크롤됨, `/me`의 "이번 주 +N P"가 약간 부풀 수 있음, 게임 취소 뒤 수동 차감 이중 차감 가능성, 소리는 실제 기기로 들어보지 못함(폰 기본 볼륨 0.6), 호스트 시상대 타이밍은 느린 렌더링으로만 확인.

## 작업 습관
- 큰 변경은 에이전트로 나눠 하되 같은 파일을 동시에 고치지 않게 소유 파일을 나눈다. 끝나면 `npm test`, 4가지 방식(classic/bell/race/boss) 끝까지 돌리기, 이름 검사 후 커밋·푸시, 빌드 성공 확인.
- 작업 중간에 커밋하면 안 될 때는 `word-race-wip` 브랜치에만 스냅샷을 올린다(배포 안 됨).

## 섬 대기실 + 새 캐릭터 (2026-12-28)

- **캐릭터**: `sumus-island` 브랜치의 부드러운 점토 캐릭터를 `shared/clay.js`·`shared/looks.js` 로 가져옴. 그림(스티커·섬)은 촘촘한 공(`clayKit().dense`), 게임 3D 장면은 `soften()` 으로 가벼운 재질 + 예전 촘촘함·예전 빛(`clayLook`) 그대로. 그림·춤 화면만 새 빛(`softLook`).
- **섬 대기실**: `host/isle.js`(움직임·부딪힘·바다에 퐁당·그리기), `host/tags.js`(이름표 비켜서기), `play/isle.js`(폰 조종기). 계산은 전부 빔 PC 가 하고 서버는 저장 없이 건네주기만 한다.
  - 빔 → 서버 `{t:'isle', on}`: 섬이 떠 있는지. 서버는 `lobby`·`welcome` 에 `isle` 을 실어 폰의 조종기를 켜고 끈다.
  - 폰 → 서버 → 빔 `{t:'lv', x, y, j}` (x·y −100~100, j 점프 번호). 바뀔 때만(110ms 간격) + 누르는 동안 1초마다. 빔은 2.6초 소식이 없으면 멈춘다.
  - 보기 전환(섬 ↔ 출석판·팀 정하기)은 localStorage `wr.lobby.view`. 느린 PC 는 물결 무늬를 자동으로 뺀다(`lite`).
- 시험: `node scripts/isle-bots.mjs --base … --code 1234 --n 30 --sec 40`, 빔 `?dbg` 에서 `__dbgIsle()`.
- 섬·바다 그림(`shared/img/isle.webp`, `sea.webp`)은 `sumus-island` 에서 직접 구운 것을 줄인 것.
