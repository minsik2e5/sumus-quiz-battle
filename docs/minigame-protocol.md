# PART 5~10 공용 틀 — `minigame.js` · `public/g/*`

PART 5부터의 게임은 모두 같은 서버 틀(`minigame.js`)과 화면 틀(`public/g/host-kit.js`, `public/g/phone-kit.js`) 위에 만든다.
게임 이름 `xx` (예: `tw`) 하나로 이벤트·저장소 키가 정해진다.

## 파일
| 파일 | 역할 |
|---|---|
| `minigame.js` | 방·입장·재접속·봇·내보내기·단계(lobby→ready→play…→end)·결과·리그 연결 공용 서버 틀 |
| `xx.js` | 게임 규칙 (spec 을 넘겨 `makeGame(ctx, spec)`) |
| `server.js` 의 `MINI` | `['xx', require('./xx'), 학생 주소, 선생님 주소]` 한 줄 추가 → 주소·KINDS·리그 이름이 자동 연결 |
| `public/games.js` | 게임 목록(전환 막대·홈·리그 공용). 홈 설정 칸(`set`)·힌트도 여기 |
| `public/g/theme.css` | **배경·버튼·카드 모양을 한곳에** (말랑 디자인으로 바꿀 때 이 파일만) |
| `public/g/scene.js` | 캔버스 배경(하늘·바다·섬·야자수·이름표) `SCENE.*` |
| `public/g/host-kit.js` | 선생님 화면 틀 `HK.init({...})` — 대기실 카드(QR·명단·설정·봇·시작), 진행 버튼, 3·2·1, 배너, 효과음, 시상식 |
| `public/g/phone-kit.js` | 학생 폰 틀 `PK.init({...})` — 입장 화면, 자동 재입장·goto·내보내기, 위 막대, 3·2·1, 효과, 결과 카드, 리그 알림 |

## 서버 → 화면 (공통)
| 이벤트 | 내용 |
|---|---|
| `xx:phase` | `{phase, cfg, serverT, readyRemain, result, recKey, ...게임별}` — phase: `lobby` · `ready`(카운트다운) · `play` · 게임별 중간 단계(`break` 등) · `end` |
| `xx:roster` | `[{id,name,color,av,connected,bot, ...게임별}]` |
| `xx:kicked` | 내보내짐 |
| `goto` | 선생님이 다른 게임으로 바꿈 → `location.href` |

`result` = `{why:'done'|'stop'|…, kind, cfg, at, ranking:[{id,name,color,av,bot,…}], awards, rec?, …}` (ranking 은 순위순, 리그 점수에 그대로 쓰임. awards = 특별상, 서버가 채움 → 결과 발표는 `docs/ceremony-protocol.md`).
`rec` = SUMUS RECORD 후보 `{key,label,v,text,low,e:{id,name,color}}` — 서버가 봇을 빼고 골라 둠. `/league.js` 가 이 PC 기록과 비교.

## 화면 → 서버 (공통)
- 선생님: `xx:resume {pin,hostKey}` · `xx:create {pin,sk,...cfg}`(서버 재시작 뒤 같은 번호) · `xx:config cfg`(대기실) · `xx:start` (ack `{ok,error}`) · `xx:stop` · `xx:reset` · `xx:kick id` · `xx:bots n` · `xx:clearbots` · `xx:h {k, …}`(게임별 선생님 동작)
- 학생: `xx:join {pin,name,pid,color,av}` → ack `{ok,pid,me}` / `{redirect}` / `{error}` · `xx:a {k, …}`(게임별 동작) · `time`(시계 맞추기)

## 저장소 키
- sessionStorage `sumus-xx:host` = 호스트 열쇠, `sumus-sess` = 수업 방
- localStorage `sumus-xx:cfg` = 설정 (홈 화면과 선생님 화면이 같이 씀), 학생 `sumus-island-player`, `sumus-island-av`
