# 땅 없애기 (style:'hexrun') — 서버↔화면 메시지 규약 (1단계 구현)

규칙 `TILE-ACTION-SPEC.md`, 순수 엔진 `src/hexrun.js`(칸·낙하·탈락) + 공용 이동 물리 `public/shared/hexmove.js`(서버·폰 예측이 같은 코드), 게임 연결은 `src/game.js`의 "땅 없애기" 구역, 테스트 `test/hexrun.test.js`.
격자는 `public/shared/hex.js` 의 `stackBoard(radii)` — **radii[0] = 맨 위층 = 가장 넓음**, 아래로 갈수록 같거나 작음. 칸 번호는 모든 쪽이 `stackBoard` 로 똑같이 만든다.

## 좌표
- 평면 (x, y): 육각 칸 바깥 반지름 = 1. `hexXY(q, r, 1)`(shared/hex.js) 이 칸 중심. 인접한 칸 중심 거리 = √3 ≈ 1.73. y 는 아래쪽(화면 앞쪽).
- 층(layer) 0 = 맨 위. 모든 층의 (0,0) 이 위아래로 정렬. 층 높이는 화면이 정함.
- 칸 상태 `tl` 문자열(길이 `sb.n`): `'0'` 멀쩡 · `'1'` 밟힘(번쩍, STEP_MS=800ms 뒤 사라짐) · `'2'` 사라짐.
- 시간 상수는 메시지에 실린 값(`tickMs`, `stepMs`, `fallMs`)을 쓰고 복제하지 말 것.

## phase
`lobby` → `countdown`(3초) → **`hex`**(진행, 서버 틱) → `final`. 진행 중 `reveal/question/board` 는 없다. 호스트가 'next'/'skip' 을 보내도 무시.

## 서버 → 빔(host)
- `countdown`: `m.style==='hexrun'`, `m.hex = hexState`.
- `hello`(새로고침): `m.hex = hexState` (phase 가 `countdown`/`hex`/`final` 일 때). `hexState.running` 은 phase==='hex'.
- `hexGo` `{startAt, tickMs, durMs}`: 진행 시작. startAt 은 서버 시계 절대 ms (기존처럼 `m.now` 로 보정).
- `hexTick` (매 틱 50ms = 20Hz):
  `{k: 틱 번호, ms: 지난 시간, p: [[i, x×100, y×100, 층, 상태, 진행×100, vx×100, vy×100], …], s:[밟힌 칸], g:[사라진 칸], ev:[…], alive}`
  - `i` = roster 번호(아래 hexState). 상태: 0 달림 · 1 공중(점프) · 2 추락 중 · 3 탈락(더 이상 안 그림). 진행: 점프 중이면 0→100 (호 모양), 추락 중이면 0→100.
  - 추락 중(2)인 학생의 층은 **떨어지기 시작한 층**. 진행 100 에 도달하면 다음 틱에 착지(`ev` 2)하고 층이 한 칸 내려가 있다.
  - `ev` 항목: `[0, i]` 점프 시작 · `[1, i, 층]` 추락 시작(발 아래가 사라짐) · `[2, i, 층, x×100, y×100]` 착지(새 층·좌표) · `[3, i, 층]` 탈락(층 = 떨어진 마지막 층).
  - `s`: 이 틱에 새로 밟힘(번쩍 시작), `g`: 이 틱에 사라짐(조각 낙하 시작). 한 틱에 둘 다 여러 개 올 수 있음.
- `players`: 탈락자가 생길 때마다 명단 갱신(`out`, `hi` = roster 번호).
- `final`: 기존 `ranking`/`podium` + `m.hex = {winners:[pid], ms, durMs, start, radii, tl, pl, over:'time'|'last'|'all'}`, 중간 종료면 `m.early = {solved:초, total:초, unit:'sec'}`.
- `paused`/`resumed`: 일시정지(진행 중도 가능). `resumed` 에 `hex:{startAt}`(멈춘 시간만큼 뒤로 민 시작 시각).

### hexState (hello · countdown · 폰 welcome)
`{radii, tl, pl:[…hexTick.p 와 같은 모양], roster:[pid…](번호 = i), startAt, durMs, ms, tick, tickMs, stepMs, fallMs, alive, start, over, running, paused}`
폰 welcome 은 여기에 `you:{i, out}` 가 더 붙는다 (i = -1 이면 구경꾼: 늦게 들어옴).
`players[].hi` = roster 번호(-1 이면 판에 없음), `players[].out` = 탈락.

## 서버 → 폰(player)
- `welcome`: `m.hex = hexPlayerBlock` (위). `final` 일 때도 같이.
- `countdown`: 빔과 같은 `hex`. `hexGo`: 빔과 같음.
- `hexTick`: **2틱(100ms)마다** 한 번, 그 사이 일어난 `s`/`g`/`ev` 를 모아서 한꺼번에. 위치 `p` 는 전원 (필요하면 주변만 걸러 쓰기).
- `final`: `m.hex = {win, winners, start, lastedMs, durMs}`, `rank`, `of`, `score`(버틴 시간 0.1초 단위), `early?`.

## 폰 → 서버
`{t:'in', x, y, j}`: 조이스틱 방향 x,y 는 정수 -100~100(길이 100 이하로 잘림, 화면 아래쪽이 +y), j = **점프 누른 횟수**(누를 때마다 +1, 바뀌면 점프 요청 — 서버가 0.25초 동안 기억). 진행 중(`hex`)에만 받음. **변화가 있을 때만**, 최대 약 14회/초로 보낼 것(서버는 초당 25회까지 받음). 손가락을 떼면 x=y=0 한 번 반드시 보내기. 접속이 끊기면 서버가 입력 0 으로 만든다(제자리).

## 이동 물리 (폰 예측용, `shared/hexmove.js`)
`newBody(x,y)`, `stepBody(body, {x,y}, dt초)`, 점프는 `body.jbuf = MV.JBUF` 로 걸어 두면 다음 stepBody 에서 이륙(쿨타임 `MV.JUMP_CD`). 서버 틱은 dt = 0.05. 폰은 매 프레임 dt 로 같은 함수를 돌려 내 캐릭터를 즉시 움직이고, 서버 위치(`p`)가 오면 부드럽게 맞춘다 (오차가 크면(>1.2 단위) 순간 이동, 층이 다르거나 추락/탈락 상태는 서버 값 우선).

## 개발 도구
`node scripts/hexrun-bots.mjs --base http://localhost:<포트> --n 12 [--drive] [--sec 60]` → 손님 방을 만들고 코드·주소를 출력, 가짜 학생 봇이 입력을 보냄(`--drive` 면 진행자 역할까지: 설정·시작·결과 확인). 서버 실행·Playwright 인자는 `TILE-PROTOCOL.md` 맨 아래와 같다.

## 난이도 · 연습 10초 (후속 규약)
- 설정: `config.level` = `easy|normal|hard`(기본 normal), `config.hexPractice`(기본 true).
- hexState 에 추가: `level`, `mv`(그 난이도의 이동 물리 객체: VMAX, JUMP_V, JUMP_T, JUMP_CD … — 화면·폰 예측은 `shared/hexmove.js` 의 MV 대신 이 값을 쓴다), `stepMs`(난이도별), `practiceUntil`(서버 시각 ms, 연습 중이면 >0 — 연습이 끝나도 `hexGo` 전까지 0 이 아님), `goAt`(출발 시각 = `countdown.endsAt`).
- 흐름: `countdown` 메시지(phase 는 연습 + 3-2-1 동안 계속 `countdown`)의 `endsAt` = 연습 끝 + 3초 = 출발 시각, `hex.practiceUntil` = 연습 끝 시각. 연습 동안에도 `hexTick` 이 20Hz 로 온다(칸은 안 깨짐: `s`/`g` 빔, 추락 없음, `ms` 는 무의미). 연습이 끝나면 3-2-1(빔은 `game.countdown` 호출을 `practiceUntil` 까지 미룬다), 그 뒤 `hexGo`.
- `hexGo` 에서 서버가 틱 번호를 0 으로 되돌린다(자리·속도는 그대로). 화면은 보간 시계를 새로 시작해야 한다(`hexscene.rebase()`).
- 빔: 연습 중 안내 띠(남은 초) + 칸 번쩍·소리 없음(`hexscene.setQuiet`), 위치 보간은 그대로(`hexscene.setLive`). HUD 시간은 `hexGo`(running) 부터. 새로고침(hello)은 `practiceUntil` 이 남았으면 남은 연습 시간부터 이어진다. 난이도 칩 "보통 · 90초".

## 응원 · 여러 판 · 긴장 연출 · 한 번 더 (후속 규약, 빔)
- 응원: 탈락한 친구 폰이 `{t:'cheer', kind:'heart|clap|fire|laugh', to:<받는 pid>}` 를 보내면 서버가 `{t:'cheer', pid:<보낸 친구>, kind, to, i:<받는 roster 번호>}` 를 빔·폰에 보낸다. 빔은 `hexscene.popEmote(i, kind)` 로 그 친구 머리 위에 이모티콘이 떠올랐다 사라지게 한다(한 친구 위 최대 5개, 오래된 것부터 제거). 폰도 같은 이름으로 호출한다.
- 긴장: 생존자 ≤ 5 (시작 인원 ≥ 3) 이면 빔은 BGM 을 `climax` 로, 화면 가장자리 맥박(비네트), 카메라 접근(`hexscene.setTension`). `prefers-reduced-motion` 이면 슬로모션·카메라 흔들림·맥박 애니메이션을 끈다(`hexscene` 의 `reduced` 옵션 하나로 폰도 같게).
- 우승 확정: 빔은 `final`(over ≠ 'all')을 받으면 시상 화면 전에 마지막 장면을 약 1.8초 슬로모션으로 보여 준다(`hexrun.celebrate`).
- 여러 판(`config.hexRounds` 1|3|5): hexState 에 `round`, `rounds`. 한 판이 끝나고 마지막 판이 아니면 phase `board` + `board`(합계 순위, `autoEndsAt` = 9초 뒤) + `hexRound {round, rounds, results:[{pid, lastedMs, totalMs, out}], nextAt, winners}`. 빔은 중간 결과 화면(이번 판 버틴 시간 · 합계 · 다음 판 카운트다운 막대, '바로 시작' = `{t:'next'}`)을 보이고, 그 뒤 새 world 의 `countdown`(연습 없음)이 온다. `final.hex.rounds > 1` 이면 합계(`final.hex.totals[pid]`, ms) 기준 순위 문구. 새로고침(hello)이 board 단계면 합계 순위만 그린다.
- 일시정지: phase `hex` 에서만(연습·카운트다운 중엔 컨트롤 비활성). `{t:'pause'|'resume'}` → `paused`/`resumed`(`hex.startAt` 반영). 빔은 '잠깐 멈췄어요' 카드 + 시계 정지.
- 한 번 더: 최종 화면 버튼 → `{t:'again'}` (서버가 같은 친구들·같은 설정으로 새 판 `countdown`).


## 맵 · 아이템 · 별똥별 (후속 규약)
- 설정: `config.hexMap` = `full|donut|isle|mix`(기본 full, 빔 화면 기본값은 mix = 판마다 다른 맵), `config.hexFx`(기본 false, 빔 화면 기본값은 true).
- 맵: 칸 번호·층 크기는 그대로고, 시작할 때 `tl` 에 이미 `2`(사라짐)인 칸이 있다(`src/hexrun.js mapHoles`). 맨 아래층은 늘 가득. 연습 중 빈 칸으로 가면 서버·폰 모두 가장 가까운 땅으로 돌려놓는다.
- hexState 에 추가: `map`, `fx` = `{items:[[번호, 칸, 종류]], stars:[[칸, 남은 틱]], buffMs}` (꺼져 있으면 null). 화면은 `placeRows` 뒤에 `hexscene.setFx(fx, tick)`.
- 종류: 0 깃털 발(4초 동안 밟아도 땅이 안 깨짐) · 1 번개 신발(4초 동안 달리기 1.3배, `shared/hexmove.js fastMV`).
- 위치 줄 9번째 값(있을 때만): 효과 비트 1 깃털 발 · 2 번개 신발. 폰 예측은 이 값이 켜져 있는 동안 같은 물리를 쓴다(따로 시계를 재지 않음).
- `ev` 추가: `[4, 번호, 칸, 종류]` 아이템 나타남 · `[5, 번호, i|-1]` 먹음(-1 = 그냥 사라짐) · `[6, 칸, 틱]` 별똥별 표시(그만큼 뒤에 떨어짐) · `[7, 칸]` 떨어짐(그 칸과 둘레 칸은 같은 틱의 `g` 로 바로 사라짐).
