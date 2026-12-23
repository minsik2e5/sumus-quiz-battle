# PART 5 · 줄다리기 (`tw`) — 규칙과 이벤트

서버 `tw.js` · 선생님 `/tw` (`public/tw-host.html`) · 학생 `/tp` (`public/tw-play.html`). 공용 틀은 `docs/minigame-protocol.md`.

## 규칙
- 빨강(team 0, 왼쪽) vs 파랑(team 1, 오른쪽). 들어오는 대로 인원이 적은 팀에 배정, 시작할 때 2명 이상 차이 나면 맞춤. 대기실에서 선생님이 ⇄(팀 옮기기)·🔀(다시 섞기).
- **팀 힘 = 팀원 힘의 합 ÷ 팀 인원(접속 중)** → 인원이 달라도 평균 힘으로 겨룸.
- 줄 가운데 깃발 위치 `x` (-1 … +1). -1 에 닿으면 빨강, +1 이면 파랑이 그 판 승리. 시간이 끝나면 깃발이 가까운 쪽(같으면 그 판에 더 많이 당긴 쪽).
- **3판 2선승**, 한 판 40/50/60초(`cfg.time`), 판 사이 6초 쉼(`break`). 판마다 박자가 빨라짐(700→640→580ms).
- 모드 `beat`(영차): 박자 시각 = `beatStart + k*beatMs`. 폰이 누른 순간 서버 시각 `ts` 로 판정 — ±90ms PERFECT(힘 1.0), ±180ms GOOD(0.6), 그 밖이거나 같은 박자에 두 번 = MISS(-0.35, 막 누르면 손해). 콤보마다 +4%(최대 10).
- 모드 `quiz`(영어): 수업 방 퀴즈쇼 문제(보기가 모두 글자인 것, 3개 미만이면 기본 단어 문제) 를 각자 다른 순서로. 맞히면 힘 3.4, 틀리면 1.5초 잠금.
- 순위: 이긴 팀 → 개인 힘. 기록(SUMUS RECORD): 영차 = 한 판 최다 PERFECT, 영어 = 최다 정답.

## 이벤트 (공통 외)
| 이벤트 | 내용 |
|---|---|
| `tw:phase` 추가 값 | `round, wins:[빨강,파랑], roundEnd, beatStart, beatMs, nextAt, last, teamN, x, history` · phase 에 `break` 추가 |
| `tw:roster` 추가 값 | `team, power, perfect, correct, combo` |
| `tw:s` | `[x*1000, 속도*1000, 서버시각]` 20Hz |
| `tw:p` | `[id, 결과, id, 결과 …]` 당김 묶음 (결과 0 MISS·1 GOOD·2 PERFECT·3 정답) — 큰 화면 연출 |
| `tw:round` | `{round, winner, how:'pull'|'time', x}` |
| `tw:q` (그 학생만) | `{n, text, options[], lock?}` — 정답은 보내지 않음 |
| `tw:r` (그 학생만) | 영차 `{k:'beat', res, d, combo, beat}` / 영어 `{k:'ans', ok, answer, combo, lock}` |

학생 → `tw:a {k:'tap', ts}` · `tw:a {k:'ans', n, c}`. 선생님 → `tw:h {k:'move', id}` · `tw:h {k:'shuffle'}`.
결과 `result` 추가 값: `winner, wins, history, teamN`, ranking 항목 `team, win, power, perfect, good, miss, correct, wrong, best`.
