# 결과 발표 (한 판이 끝난 뒤, 10게임 공용)

시안: `tools/blender/ref/cer2/{stop,shadow,win,award,phone,league}.webp`, 만든 화면과 비교: 같은 폴더 `compare_*.webp`, 10게임 모음 `games_10.webp`

## 시간표 (선생님 화면 `public/ceremony.js` `timeline(P, R, {stop, awards, league})`, 시상대 3명일 때 초)
| 장면 | 시각 | 비고 |
|---|---|---|
| 그만! | 0 | 게임 화면이 그대로 멈춤(게임의 `frame` 그리기를 붙잡아 둠). 리그 최종 정산은 `stop: false` 로 없음 |
| 3등 → 2등 | 1.7 → 2.4 | |
| 그림자 | 3.05 | 불이 꺼지고 1등은 물음표 그림자, 맨 앞줄 친구들은 뒷모습 |
| 1등 | 4.95 | 제목 `ask`(예: 「최후의 생존자는」) 뒤에 이름이 채워짐. 친구들(4등부터)이 앞을 보고 이름표 + 손뼉, 모자라면 바다 동물. 나오자마자 큰 폭죽 셋(0·0.13·0.29초)과 화면 위까지 뻗는 햇살 |
| 특별상 | 7.05 | `awards` 가 있을 때만 |
| 리그 | 9.15 | `CEREMONY.feed({ league })` 가 왔을 때만 (상이 없으면 7.05) |
| 마지막 화면 | 11.4 | 시상대 + 순위표 + 단추. 반 친구들이 이름표까지 버튼 양옆에 다 들어가면(16:9 에서 스무 명쯤까지) 그대로 남고, 순위표·이름판을 가리게 되면 바다 동물(`endPlan`) |

- 느린 PC 에서 화면이 0.2초 넘게 멈추면 그만큼 시간표를 미룸(다 합쳐 2.4초까지, `HOLD`) → 1등 장면이 통째로 지나가지 않음. 폰의 `LATE` 는 이보다 길어야 함
- 클릭·Space·Enter = 바로 마지막 화면. `instant: true`(새로고침) = 연출 없음. `CEREMONY.hide()` 면 붙잡아 둔 게임 그리기까지 풀림
- 게임이 넘길 것: `CEREMONY.show({ title, subtitle, badge, ask, ranking, podium?, awards: result.awards, buttons, instant, muted })`
- 확인: `CEREMONY.seek(초, true)` 로 그 순간에 멈춤

## 특별상 (`award-rules.js`)
- 서버가 `end` 를 보내기 직전에 `result.awards = [{ id, name, color, av, bot, key, icon, award, why }]` 를 채움 (`giveAwards`)
- 4등부터의 친구 가운데 1~3명. 한 사람 하나, 그 수업 방에서 이미 받은 사람은 뒤로, 봇은 학생 다음. 기록이 없으면 안 줌
- 이유 한 줄은 `result.ranking` 의 숫자 그대로. 「가장」은 그 판 전체에서 혼자 1등일 때만. 놀리는 것처럼 들리는 상은 만들지 않음
- 새 게임: `RULES` 에 게임 id 로 세 줄 이상 추가. `icon` 은 `public/awards.js` 의 리본(bolt·ice·heart·star·shield)

## 리그 장면
- 한 판이 끝난 `league:update` 에만 `fresh`(방금 판 id)와 `scene`(반영되는 판 + 학생이 뛴 판일 때)이 붙음
- `scene = { id, round, rows: 6위까지 [{ id, name, color, av, bot, prev, add, total, rank, was }], up: { id, name, n, rank } | null, was: { id: 앞 순위 } }`. `was` 0 = 처음. 내려간 친구는 표시하지 않음

## 학생 폰 (`public/reveal-wait.js`)
- 끝나면 그림자 화면 「1등은 누구?」 → 1등·등수 카드 → (받았으면) 특별상 카드 → 리그 합계와 순위. 폰에서 실시간 3D 는 안 돌림
- 선생님 화면이 실제로 바뀐 순간 `cer:cue`(`win`·`award`·`league`·`end` = 건너뜀)가 서버를 거쳐 폰으로 감. 신호가 안 오면 같은 시간표 + 2.8초 뒤에 스스로 바뀜
- 발표 중에 새로고침한 폰도 `result.ago`(판이 끝난 지 몇 ms, 서버가 보내는 순간 계산)를 보고 남은 만큼 기다림
- 시간표를 바꾸면 `WIN·NEXT·AW·SWAP` 도 같이 (`tests/16-ceremony.test.js` 가 검사)
- 게임이 넘길 것: PART 5~10 은 `PK.init` 의 `endBig(e, res)`(큰 숫자)·`endLine(e, res)`(작은 글 한 줄)·`endFirst`(1등 글자, 기본 「1등!」), 나머지는 `REVEAL.phase(...)` + `REVEAL.card(...)`
- 그림 `img/phone/who.webp`·`crown.webp` 는 `node tools/bake-phone-cer.js` 로 구움. 그림자는 모든 폰이 같은 모양(1등 동물이 새지 않게)
