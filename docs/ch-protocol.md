# PART 7 의자 뺏기 (조개 의자) — 규약 (`ch.js`)

공용 틀은 `docs/minigame-protocol.md` (이벤트 앞머리 `ch:`). 선생님 `/ch` (public/ch-host.html), 학생 `/cp` (public/ch-play.html).

## 규칙
- 한 판: 🎵 음악(선생님 PC 에서만 나옴, 6.5~12.5초 무작위) → 멈춤 → 폰에 조개 의자가 열림 → 탭해서 앉기
- 의자 수 = 남은 사람 − (cut `auto`: 25% 반올림, 최소 1 / `one`: 1)
- 앉기 순서는 폰이 보낸 ts(서버 시각 추정) 순. 요청을 160ms 모아 ts 순으로 처리. 고른 조개가 이미 찼으면 실패 → 다른 조개를 다시 누름
- 의자가 다 차거나 6초가 지나면 판 끝 → 못 앉은 사람 탈락. 쉬는 시간 4.8초
- 음악 중(가짜 멈춤 포함)에 누르면 반칙: early `slow` = 이번 판 앉기 ts +1초 / `out` = 바로 탈락
- 가짜 멈춤(fake, 2판부터): 음악이 0.7초 멈췄다가 다시 나옴 (0~2번). 진짜 멈춤 시각은 아무에게도 미리 안 보냄
- 끝: 남은 사람 1명 이하(시작 2명 이상일 때). 게임 중 들어온 학생은 구경

## 설정 `cfg`
| 키 | 값 | 기본 |
|---|---|---|
| cut | `auto` / `one` | auto |
| early | `slow` / `out` | slow |
| fake | true / false (홈 화면은 'on' / 'off') | true |

## 학생 → 서버
- `ch:a {k:'sit', i, ts}` — 음악 중이면 반칙 처리, 의자가 열렸으면 i 번 조개에 앉기 요청

## 서버 → 모두
- `ch:phase` 추가 값: `round, sub('music'|'fake'|'seat'|'done'), chairs, startN(판 시작 인원), seats[id|null], seatEnd, stopT, nextAt, outs[], aliveN`
- `ch:seat {i, id, ms}` · `ch:early {id, out}` · `ch:round {round, outs:[{id, why:'stand'|'early'}], seats}`
- roster 값: `state, seat, early, survived, outRound, late`

## 서버 → 그 학생만
- `ch:me` — `{seat, ms}` 앉음 / `{taken, by}` 자리 뺏김 / `{early, pen}` 반칙(늦게) / `{out, why}` 탈락

## 결과
- 순위: 생존 → 늦게 탈락한 판 → 통과한 판 수 → 가장 빨리 앉은 시간
- `result`: `{rounds, ranking:[{id,name,color,av,bot,alive,survived,outRound,why,best,avg,earlies,late}]}`
- SUMUS RECORD `ch` = 가장 빨리 앉기(ms, 낮을수록 좋음, 봇 제외)

## 봇
- 멈춘 뒤 0.26~0.9초 × (1.6 − 실력) 뒤에 빈 조개를 고름, 놓치면 다시. 가짜 멈춤에 가끔 속음
