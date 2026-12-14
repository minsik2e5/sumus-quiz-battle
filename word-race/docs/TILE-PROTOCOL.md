# 사라지는 땅 — 서버↔화면 메시지 규약 (v2 엔진 기준, 구현 완료)

규칙은 `TILE-MODE-SPEC.md`(v2), 코드는 `src/tile.js`(순수 규칙) + `src/game.js`의 "사라지는 땅" 구역, 테스트는 `test/tile.test.js`.
격자는 `public/shared/hex.js` 의 `stackBoard(layers)` — 서버와 화면이 같은 번호를 쓴다.

## 판 (stackBoard)
- `layers` = 층별 반지름 배열 `[R0, R1, R2(, R3)]` — 0번이 **맨 위층(가장 작음)**, 마지막이 **맨 아래층(가장 넓음)**. 모든 층의 (0,0)이 위아래로 정렬.
- `sb = stackBoard(layers)`: `sb.cells[id] = {id, layer, q, r, ring, lid}`, `sb.n`, `sb.off[layer]`, `sb.layers[l]`(그 층 hexBoard), `sb.nbr[id]`(같은 층 이웃 id), `sb.jump[id]`(뛰어내릴 수 있는 아래층 칸 최대 7개), `sb.at(layer,q,r)`.
- 평면 좌표: `hexXY(q, r, size)` (pointy-top). 층 높이는 화면이 정한다.
- 칸 상태 문자열 `tl` (길이 sb.n, 글자 = 칸 번호): `'0'` 멀쩡(fresh) · `'1'` **밟힘**(흰 점멸, 이번 붕괴 때 사라짐) · `'2'` 사라짐(gone). 서 있는 학생의 칸은 항상 `'1'`.
- `pos` = `{pid: 칸 번호}` (살아 있는 학생만). 탈락자는 없음.

## 한 라운드 흐름 (phase 는 계속 `'reveal'`)
`question` → 정답 공개 `reveal`(+`result`) → 이동 시간(`MOVE_AT` = 정답 공개 후 2.4초에 시작, 사람마다 6/5/4초) → `tileMoved`(점프) → `tileCollapse`(붕괴·추락·탈락) → (자동 다음 / 교사 '다음') → 필요하면 `tileRevive` → 다음 `question`.
시각은 모두 서버 시계 기준 절대 ms (`msg.now` 로 보정, 기존 코드의 offset 방식 그대로). `TILE` 상수는 `src/tile.js`(MOVE_AT 2400, JUMP_MS 1400, ...) — 화면은 메시지에 실린 값을 쓰고 상수를 복제하지 말 것.
교사가 '다음'을 누르면 연출 중에는 한 단계씩 건너뛰어진다(이동 시간 끝내기 → 붕괴).

## 서버 → 빔(host)
- `countdown`: `m.style==='tile'`, `m.tile = tileState`.
- `question`: 기존 그대로 + `style:'tile'`.
- `reveal`: 기존 그대로 + `m.tile = tileRound`.
- `tilePick` `{pid, picked}`: 누가 이동 칸을 정했는지(칸 번호는 안 보냄).
- `tileMoved` `{qi, moves:[{pid,from,to,kind:'walk'|'jump'}], jumpMs}`: 이동 확정. 제자리인 학생은 여기에 없음(곧 추락).
- `tileCollapse` `{qi, gone:[칸], falls:[{pid,from,to|null}], out:[{pid,cell}], tl, pos, alive, fresh, over, last, ranks:{pid:rank}, tickets:[pid], autoEndsAt?}`: `gone` = 사라지는 칸(밟힘이던 칸 전부), `falls` = 제자리라 떨어진 학생 `to` = 아래층 착지 칸, `to===null` 이면 맨 아래에서 떨어져 **탈락**. 이동한 학생의 새 칸은 `tl`에서 `'1'`.
- `tileRevive` `{revived:[{pid,cell}], alive, pos, tl}`: 새 라운드 `question` 직전. 맨 아래층에 돌아온 학생.
- `final`: `m.tile = {winners:[pid], rounds, start, tl, layers, pos}` (우승 = 살아남은 학생들, 공동 우승 가능) + 기존 `ranking`/`podium`.
- `hello`(새로고침): `m.tile = tileState (+ round: tileRound, 정답 공개 중일 때)`.
- `players` 목록의 각 학생에 `out`(탈락), `cell` 필드가 있다(게임 중).

### tileState
`{layers, tl, pos, alive, start, fresh(멀쩡한 칸 수), revive, round(1부터), rounds, tickets:[pid], need(부활 연속 정답 수=2)}`
### tileRound (= tileState + 아래)
`{phase:'move'|'jump'|'done', qi, stuck:[pid](오답·미응답=제자리), tl0, pos0 (라운드 시작 때 상태), movers:[{pid, from, ms, endsAt, walk:[칸], jump:[칸]}], picked:[pid], moveStartsAt, endsAt(마지막 이동 마감), jumpMs, moves?, collapse?}`
- 정답자(movers) 중 `walk`·`jump` 가 모두 비면 갈 곳이 없는 사람(제자리 = 추락).

## 서버 → 폰(player)
- `welcome`/`result`: `m.tile = tilePlayerBlock` =
  `{layers, tl, alive, start, revive, round, rounds, need, phase:'idle'|'move'|'jump'|'done', occ:[찬 칸], you:{cell, out, run(연속 정답), ticket(부활권), stuck?, mover?, from?, ms?, moveEndsAt?, walk?:[칸], jump?:[칸], sel?}, qi, moveStartsAt, endsAt, jumpMs, taken:[다른 사람이 고른 칸], moves?, collapse?}`
  (`tl` 은 라운드 시작 때 상태. 내 칸 `you.from`.)
- `tileTaken` `{qi, taken:[칸]}` (브로드캐스트): 다른 사람이 먼저 고른 칸 — 내 선택 칸은 포함돼 있을 수 있으니 `you.sel` 은 따로 처리.
- `tileMoveOk` `{qi, to|null, kind}` / `tileMoveFail` `{qi, why:'taken'|'occupied'|'gone'|'far'|'bad'|'late'|'early'|'no', to?, taken:[칸]}`.
- `tileMoved`, `tileCollapse`(위와 같은 메시지, 폰도 받음: `out` 에 내가 있으면 내가 탈락, `falls` 에서 내 pid 찾기), `tileRevive`(내가 `revived` 에 있으면 복귀).
- `final`: `m.tile = {win, winners, lasted, total, start}`.

## 폰 → 서버
`{t:'move', qi, to: 칸 번호}` (같은 층 이웃 = 걷기 / `you.jump` 에 든 칸 = 뛰어내리기), `{t:'move', qi, to:null}` = 취소(제자리). 마지막 유효 선택이 적용. `moveStartsAt` 전에는 거절.

## 개발 도구
- 서버: `cd word-race && node scripts/gen-static.mjs && WRANGLER_SEND_METRICS=false ./node_modules/.bin/wrangler dev --port <포트> --persist-to .wrangler/<이름>` (public/ 을 고치면 `node scripts/gen-static.mjs` 를 다시 돌려야 반영).
- 봇: `node scripts/tile-bots.mjs --base http://localhost:<포트> --n 12 --drive [--count 8 --time 6 --auto 3 --revive 1 --correct 0.7 --jump 0.25]` → 방을 만들고 코드·주소를 출력하고, 봇이 진행자 역할까지 한다(자동 진행).
  `--code 1234`(진짜 빔 화면이 만든 방)로 학생 봇만 넣을 수도 있다. 빔 화면에서 방식 '사라지는 땅' 카드를 눌러 시작.
- Playwright 인자: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, 손님 방(위 봇 스크립트가 만드는 방)만 쓴다.
