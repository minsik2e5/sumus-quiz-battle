# PART 6 눈치게임 — 규약 (`nc.js`)

공용 틀은 `docs/minigame-protocol.md` (이벤트 앞머리 `nc:`). 선생님 `/nc` (public/nc-host.html), 학생 `/np` (public/nc-play.html).

## 규칙
- 한 판: 1부터 차례로 숫자를 차지. 폰의 큰 숫자 버튼을 누르면 다음 숫자를 외친 것
- 판정 시간(`win` ms) 안에 함께 누른 사람은 **모두 💥** (한 사람만 누른 묶음이 숫자를 차지)
- 끝까지 안 누른 **마지막 한 사람**도 걸림(🐢) · 제한 시간(`time` 초) 안에 안 누른 사람도 걸림(⏰)
- 걸리면: 탈락전(`out`)은 바로 탈락, 하트(`life`)는 하트 −1 (0 이면 탈락)
- 판 사이 쉬는 시간 5.2초. 끝: 살아남은 사람 1명 이하(시작 2명 이상일 때) · 모두 탈락 · 하트 모드 8판
- 판정은 폰이 보낸 "누른 순간의 서버 시각 추정값(ts)" 기준 (최근 450ms 안으로 제한). 도착을 280ms 더 기다린 뒤 판정
- 게임 중 들어온 학생은 구경(`state: 'out'`, `late: true`)

## 설정 `cfg`
| 키 | 값 | 기본 |
|---|---|---|
| mode | `out` 탈락전 / `life` 하트 3개 | out |
| win | 300 / 450 / 600 (ms) | 450 |
| time | 10 / 15 / 20 (초) | 15 |

## 학생 → 서버
- `nc:a {k:'press', ts}` — 누르기 (판마다 한 번)

## 서버 → 모두
- `nc:phase` 추가 값: `round, count(차지된 마지막 숫자), roundEnd, nextAt, claims[], outs[], aliveN, maxRounds(하트 모드 8, 아니면 0)`
- `nc:press {id}` — 누군가 눌렀음 (판정 전, 손 들기 연출)
- `nc:claim {n, ids, ok|crash|last|time}` — 숫자 판정
- `nc:round {round, claims, outs:[{id, why, out}]}` — 판 끝
- roster 의 학생 값: `state(in|out), hearts, claimed(0 아직, n 성공, -1 걸림), pending, score, survived, outRound, late`

## 서버 → 그 학생만
- `nc:me {n, ok, crash, with[이름], last, time, hearts, out}`

## 점수·결과
- 숫자 차지 +100 + n×10, 판 통과 +50
- 순위: 생존 → (하트 모드) 남은 하트 → 늦게 탈락한 판 → 점수
- `result`: `{rounds, ranking:[{id,name,color,av,bot,alive,hearts,score,survived,outRound,crashes,best,wait,late}]}` (best = 혼자 누른 가장 큰 숫자, wait = 부딪친 것까지 넣은 가장 큰 숫자)
- 리그 라벨 "탈락전 · 3판" / "하트 3개 · 8판". SUMUS RECORD `nc:out` / `nc:life` = 최고 점수(봇 제외)

## 봇
- 판마다 무작위 시각에 한 번 누름(6%는 끝까지 안 누름)
