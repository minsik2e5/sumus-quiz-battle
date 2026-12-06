# 스티커북 디자인 + 캐릭터 꾸미기 — 작업 계약서

시안: `public/lab/mock/*.html` (저장소에 올리지 않음 — 실제 학생 이름이 들어 있다. **시안의 이름을 코드·예시에 절대 옮기지 말 것.** 예시 이름은 홍길동/김하나/이두리/박세찬 같은 가짜만.)

## 1. 공통 디자인

- 토큰·컴포넌트: `public/shared/sticker.css` — 모든 페이지가 `<link rel="stylesheet" href="/shared/sticker.css">` 로 먼저 불러오고, 페이지 CSS 는 그 위에 얹는다.
  - 배경 `--bg #FFF7EC` 점무늬, 글자 `--ink #2B2433`, 테두리 2px + 5px 단색 오프셋 그림자.
  - 영역 색: 단어 `--word` 파랑, 문법 `--gram` 보라, 지문 `--pass` 초록, 상식 `--quiz` 노랑, 포인트 `--point`, 강조 `--pink`.
  - 보기 색은 그대로 (빨강 ● / 파랑 ▲ / 노랑 ■ / 초록 ★).
- 글꼴: 본문 Pretendard, 큰 숫자·제목 Jua (CDN, sticker.css 안에서 import). 로컬 글꼴 파일 넣지 말 것(워커 용량).
- 아이콘: `import { icon, hydrateIcons } from '/shared/icons.js'` — Tabler 아이콘. `icon('trophy')` → svg 문자열, HTML 에는 `<i data-i="trophy"></i>` 후 `hydrateIcons()`. 아이콘이 없으면 ICONS 에 Tabler 원본 path 를 추가한다.
- **화면 장식(버튼·제목·탭)에 이모지 금지.** 단, 문제 내용(그림 힌트 이모지)은 그대로.
- 휴대폰 화면은 390px 폭 기준, 모든 버튼 높이 ≥ 48px, 가로 스크롤 금지.

## 2. 캐릭터 스펙 v2

```js
{ animal: 'bear', color: 0..9 (서버) | '#hex' (그림),
  hat: 'none'|..., face: 'none'|..., outfit: 'none'|..., hand: 'none'|..., fx: 'none'|...,
  vestColor: '#ff6b6b', vestNum: 0..99 }
```
- 예전 `acc` 는 읽을 때만 바꿔 준다: beanie/cap → hat, glasses → face('glasses'), 나머지는 버림.
- 아이템 목록(순수 데이터, 서버도 import): `public/shared/catalog.js`
  - `ITEM_SLOTS` {hat, face, outfit, hand, fx: [{id, name}]}, `SLOT_NAMES` {hat:'모자', face:'얼굴', outfit:'옷', hand:'손', fx:'효과'}
  - `VEST_COLORS`, `normAvatar(spec)` (v2 로 정리, acc 변환 포함), `FREE_ITEMS` (기본 무료 ~15개),
  - `DEFAULT_RULES` — 잠금 해제 규칙 `[{ item:'hat:wizard', stat:'wins', n:3, label:'1등 3번' }]`
  - `STATS` {games:'게임 참여', wins:'1등', top3:'3등 안', streak:'최고 연속 정답', days:'출석한 날', correct:'맞힌 문제'}
  - `unlockedFrom(stats, rules)` → Set('slot:id')  (무료 + 규칙 충족)
- 3D: `public/shared/clay.js` 의 `buildAvatar(THREE, spec, opts)` 가 v2 아이템을 직접 붙이고, `avatarImage(spec, size, {mood})` 캐시 키에 아이템·표정이 들어간다. `itemThumb(slot, id, size)` → 아이템 단독 썸네일 dataURL(꾸미기 탭용).
- 팀전: `buildAvatar(..., {teamColor})` 이면 outfit 이 none 일 때 팀색 목도리를 자동으로 씌운다.

## 3. 서버 API (AVATAR-CORE 담당, 다른 담당은 이 모양을 믿고 만든다)

학생 (헤더 `Authorization: Bearer <학생 토큰>`, 기존 방식 그대로):
- `GET /api/student/avatar-state` → `{ avatar, stats:{games,wins,top3,streak,days,correct}, unlocked:['hat:beanie',...], rules:[...], newly:[] }`
- `POST /api/student/avatar {avatar}` → 잠긴 아이템은 'none' 으로 바꿔 저장 → `{ ok, avatar }`

선생님 (기존 선생님 토큰 헤더):
- `GET /api/teacher/item-rules` → `{ rules, free }` / `POST /api/teacher/item-rules {rules, free}`
- `GET /api/teacher/sets` → `{ sets:[{id, name, config, savedAt}] }` / `POST /api/teacher/sets {name, config}` → 저장 / `POST /api/teacher/sets/delete {id}`

게임:
- 학생 모드로 들어오면 방은 서버에 저장된 그 학생 캐릭터를 쓴다(잠긴 아이템은 못 씀).
- 게임 끝(`recordFinal`) 뒤 새로 풀린 아이템이 있으면 그 학생 폰에 `{ t:'unlock', items:['hat:wizard', ...] }`.
- 각 결과에 최고 연속 정답(best_streak)을 기록.
- 손님(학생 로그인 안 함)은 무료 아이템만.

## 4. 담당과 파일 (자기 파일만 고친다)

| 담당 | 파일 |
|---|---|
| AVATAR-CORE | `public/shared/catalog.js`(새), `public/shared/clay.js`, `public/shared/items.js`(새, lab/items 에서 옮김), `src/*` 전부 |
| HOST | `public/host.html`, `public/host/*` |
| PHONE | `public/play.html`, `public/play/*`, `public/me.html`, `public/me/*`, `public/index.html` |
| TEACHER | `public/teacher.html`, `public/teacher/*` |

공통 파일(`shared/sticker.css`, `shared/icons.js`)은 아이콘 추가 외에는 고치지 않는다. 필요한 스타일은 자기 페이지 CSS 에.

## 5. 확인

- 개발 서버: `cd word-race && node scripts/gen-static.mjs && WRANGLER_SEND_METRICS=false npx wrangler dev --port <자기 포트> --inspector-port <자기 포트+1000>` (선생님 비밀번호 로컬 `test1234`). 담당끼리 데이터가 섞이지 않게 `--persist-to .wrangler/state-<담당>` 을 붙인다. 포트: CORE 8801, HOST 8802, PHONE 8803, TEACHER 8804.
- `public/shared/catalog.js` 는 이미 만들어 두었다(통합 담당). CORE 는 필요하면 고쳐도 되지만 내보내는 이름은 유지.
- 화면은 Playwright 로 직접 띄워 스크린샷 확인. 커밋·푸시는 하지 않는다(통합 담당이 한다).

## 6. 꾸미기 2차 확장 (9칸 추가, 총 14칸·107개)

`catalog.js` 에 이미 들어 있음: `eyes, mouth, pattern, back, shoes, pet, plate, title, dance` + `SLOTS_3D`, `SLOTS_2D`, `SLOT_GROUPS`(폰 편집기 묶음 탭), 무료 31개, 규칙 76개.

- 눈·입: `'none'` = 동물 기본 얼굴. 고른 눈·입은 평소(idle) 얼굴. 게임 반응 표정(happy/sad/wow)일 때는 반응 표정이 잠깐 우선.
- 무늬: 몸 색을 바탕으로 자동 배색(진한/옅은 색). `shiny` 는 희귀(반짝이 재질).
- 등·신발: 3D 아이템. 펫: 캐릭터 옆에 작게 붙어 통통 뜀(빔 무대에서는 살짝 따라 움직임, 이미지에서는 옆에 함께 그림).
- 이름표(plate)·칭호(title): 3D 없음. `public/shared/plate.js` 의 `plateHtml(name, spec, opts)` 로 이름표+칭호 HTML, 스타일은 `public/shared/plate.css`. 출석판·순위표·최종·폰 대기실·내 기록에서 이름이 나오는 곳에 쓴다.
- 세리머니(dance): `public/shared/emotes.js` 의 `playEmote(THREE, avatarGroup, id, opts) → {update(dt), stop()}` (뼈대 없이 위치·회전·크기 트윈, 하트 날리기는 파티클). 빔 최종 시상대에서 1등(팀전이면 1등 팀 대표)이 자기 세리머니를 한다. 폰 편집기 미리보기에서도 재생.
- 서버: 선생님이 예전에 저장한 규칙에 없는 새 아이템은 기본값(무료/기본 규칙)을 따른다(저장 때 알던 아이템 목록을 함께 저장해서 구분).

## 7. 퀄리티 3차 (연출·자동 진행·백업·오류·결과 카드)

설정(config, `sanitizeConfig` 에 추가):
- `auto` (기존) + `autoSec` 3..15 (기본 6) — 정답 공개/순위 뒤 자동으로 다음.
- `finalBoost` (기본 true) — 마지막 문제 점수 2배.

메시지:
- 빔 → 서버 `{t:'setAuto', on:bool, sec?:int}` 게임 중 자동 진행 켜기/끄기 → 서버가 config 바꾸고 빔에 `{t:'auto', on, sec}`.
- 서버 → 빔/폰 `question` 에 마지막 문제면 `final:true, x2:true` (finalBoost 일 때만 x2).
- 서버 → 빔 `reveal.results[i]` 에 이미 `streak`; `reveal.ranking[i]` 에 `prevRank` 포함(없으면 서버 담당이 넣는다).
- 폰 → 서버 `{t:'cheer', kind:'heart'|'clap'|'fire'|'laugh'}` (lobby/reveal/board/final 에서만, 한 사람 1초에 1번) → 서버 → 빔 `{t:'cheer', pid, kind}`.

API:
- 오류 기록: `POST /api/log {page, msg, stack, url}` (누구나, 크기 제한·초당 제한, 최근 300개 보관) / `GET /api/teacher/errors` → `{errors:[{at, page, msg, stack, url, ua, n}]}` (같은 오류는 n 으로 묶기) / `POST /api/teacher/errors/clear`.
  `public/shared/errlog.js` — 페이지에서 `<script type="module" src="/shared/errlog.js">` 한 줄로 window error/unhandledrejection 을 보냄(같은 오류는 1번만).
- 백업: 매일 새벽 3시(한국) 크론 → Academy 전체(반·학생·포인트·기록·보상·규칙·세트)를 KV `CONTENT` 의 `backup:YYYY-MM-DD` 에 JSON 저장(35일 뒤 자동 삭제).
  `GET /api/teacher/backups` → `{backups:[{date, size, students, points}]}` / `POST /api/teacher/backup/now` / `POST /api/teacher/backup/restore {date}` (되돌리기 전에 지금 상태를 `backup:before-restore-<시각>` 으로 먼저 저장).
- 결과 카드: 게임 기록에 문제별 정답률을 저장. `GET /api/teacher/game?id=` 응답에 `missed:[{word, meaning, wrong, of}]` (많이 틀린 순 10개) 추가. `GET /api/teacher/games` 각 게임에 `top3:[{name, avatar, score}]`.

## 8. 디자인 v2 "말랑 캐릭터" (테두리 없는 깔끔한 카드 + 손그림 스티커 캐릭터)

시안 그림(저장소 밖, 이름은 가짜): 빔 `…/scratchpad/design/d/e-host.png`, 폰 `…/scratchpad/design/d/e-phone.png`, 시안 HTML·CSS `…/scratchpad/design/d/gen.mjs` (CSS 값은 여기서 가져다 쓴다).

- **검은 테두리·검은 오프셋 그림자는 모두 없앤다.** `--bw` `--lift` 는 0 으로 바뀌었다(예전 규칙이 자동으로 꺼짐). `border:… var(--ink)` 나 `box-shadow:0 Npx 0 var(--ink)` 를 직접 쓴 곳은 고친다.
- 카드: 흰 바탕 `border-radius:var(--r-lg)` + `box-shadow:var(--sh)` (큰 판은 `--sh-lg`). 카드 안 구역 나눔은 옅은 선 `var(--line)` 이나 `var(--paper)` 바탕.
- 버튼: 색 바탕 + 아래쪽 입체 `box-shadow:0 var(--lip) 0 <진한 색>` (`.btn.pink/.mint/.sky/.purple/.yellow/.red`, 흰 버튼은 `--lip-c`). 누르면 내려감. 테두리 없음.
- 보기 4개: `--a1..a4` 바탕 + `--a1-d..a4-d` 입체, 노랑 위 글자 `--a3-ink`. 모양 아이콘은 흰 반투명 동그라미 안.
- 글꼴: 제목·큰 숫자·버튼·이름표 = `var(--f-disp)` (Ssurround), 본문 = `var(--f-body)` (Pretendard 500/700/800 만 있음). CDN 금지 — `/fonts` 에 있다.
- 모서리: `--r-xs 10 / --r-sm 14 / --r 20 / --r-lg 28 / --r-xl 34`, 알약 999px. 이 값만 쓴다.
- 색: 글자 `--ink`, 보조 글자 `--sub`, 옅은 바탕 `--soft`/`--paper`, 선 `--line`. 영역 색 `--word/--gram/--pass/--quiz/--point/--pink` (각 `-t` 옅은, `-d` 진한).
- 바탕: body 에 크림색 + 분홍/하늘 번짐(sticker.css 에 있음). 점무늬 없음.
- 컴포넌트(공통): `.card` `.btn` `.chip` `.tag` `.kbd` `.seg`(여럿 중 하나) `.switch`(켜기/끄기) `.mark`.
- **캐릭터가 주인공**: 캐릭터 그림은 크게, 그림자 타원 위에 세운다. 캐릭터 그림은 손그림 스티커(흰·검 테두리 포함)로 바뀐다 — 그림을 원·네모 칸에 잘라 넣지 말고 그대로 둔다(테두리가 잘리지 않게 여유를 둔다).
- 반응: 정답 = 웃는 얼굴(mood happy), 오답 = 우는 얼굴(mood sad), 안 냄 = 졸음. 폰은 정답 "정답!" / 오답 "아깝다!" 화면에 내 캐릭터를 크게.
- 이모지 금지·버튼 높이 ≥ 48px·390px 폰 가로 스크롤 금지 규칙은 그대로.
