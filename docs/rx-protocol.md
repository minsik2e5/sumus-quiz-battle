# PART 8 반응속도 결투 — 규약 (`rx.js`)

공용 틀은 `docs/minigame-protocol.md` (이벤트 앞머리 `rx:`). 선생님 `/rx` (public/rx-host.html), 학생 `/rp` (public/rx-play.html).

## 규칙
- 한 판: 빨강 ✋ "기다려…"(1.8~4.3초 무작위) → 초록 ⚡ 신호 → 2.5초 안에 탭
- 2판부터(fake 켜짐) 60% 확률로 파랑 🐟 가짜 신호(0.9초)가 섞임
- 신호 전·가짜 신호에 누르면 부정 출발, 신호 뒤 안 누르면 탈락. 통과한 사람 중 느린 30%도 탈락(최소 2명은 남김)
- 아무도 통과 못 하면 그 판은 없던 걸로(모두 다시)
- 2명이 남으면 1:1 결승(3판 2선승, 최대 7판). 결승에선 부정 출발 = 그 판 패배(탈락 아님). 처음부터 2명이면 바로 결승. 1명이면 연습 3판
- 반응 시간은 폰이 직접 잼: 신호(`rx:sig`)를 받은 순간 ~ 탭한 순간 (performance.now). 와이파이 지연과 무관
- 서버 검사: 탭에 담긴 신호 번호 `n` 이 지금 신호와 다르면(폰이 아직 신호를 못 받음) 부정 출발. 80ms 미만도 부정 출발
- 게임 중 들어온 학생은 구경

## 설정 `cfg`
| 키 | 값 | 기본 |
|---|---|---|
| fake | true / false (홈 화면 'on' / 'off') | true |

## 학생 → 서버
- `rx:a {k:'tap', n, ms}` (신호 뒤) · `rx:a {k:'tap', early:true, n}` (신호 전)

## 서버 → 모두
- `rx:sig {n, s:'wait'|'fake'|'go', round}` — 신호 (번호는 게임 내내 1씩 증가)
- `rx:tap {id, early, ms, fake}` · `rx:final {ids}` — 결승 시작
- `rx:round {round, final, results:[{id,ms,early,fake}], outs:[{id,why:'slow'|'early'|'fake'|'miss',ms}], winner, wins, redo}`
- `rx:phase` 추가 값: `round, sub, sigN, final, duel{ids,wins,n}, results, outs, winner, nextAt, aliveN, redo`
- roster 값: `state, best, survived, outRound, late`

## 서버 → 그 학생만
- `rx:me` — `{ms}` / `{early, fake, final}` / `{out, why}`

## 결과
- 순위: 결승 승자 → 결승 패자 → 늦게 탈락한 순 → 최고 기록
- `result`: `{rounds, final, finalNames, ranking:[{id,name,color,av,bot,best,avg,falses,survived,outRound,why,late,finalist,duelWins}]}`
- 리그 라벨 "결승 A vs B". SUMUS RECORD `rx` = 가장 빠른 반응(ms, 낮을수록 좋음, 봇 제외)

## 봇
- 신호 뒤 170~300ms + (1−실력)×380ms. 가끔 부정 출발·가짜 신호에 속음
