# 선부동 새 맵 게임 두 개 (공용 약속)

🧟 좀비 동네 `/zt` · `/ztp` 와 🚓 경찰과 도둑 `/cr` · `/crp`. 같은 동네(해 질 녘 `public/img/town3/`)를 폰으로 걸어 다니며 놀고, 선생님 PC 는 가장 아슬아슬한 추격과 전체 지도를 빔으로 중계한다. 두 게임 모두 홈 타일에 있다(PART 11·12). 5~30명, 한 판 3분.

## 동네 그림 둘: 해 질 녘(`town3`)과 예전 보랏빛(`town2`)

- 두 게임은 `town-map.js` 의 `DIR`(`/img/town3/`, `LOOK=dusk` 로 구운 것)을 쓴다. 예전 그림 `OLD`(`/img/town2/`)는 지우지 않고 남겨 둠. 벽·걷는 칸이 한 칸도 안 달라서(`tests/26` 이 확인) 한 판 안에서 폰마다 다른 그림을 봐도 된다. **한쪽 자리를 고쳐 다시 구우면 두 쪽 다 구워야 한다.**
- 폰: 「자동」이면 `sumus-3d` 단계로 시작 → 대기실에서부터 재어 1초 23장 아래가 두 번 이어지면 한 단계 내림(그 단계를 `sumus-town-slow` 에 사흘 기억) → 「가볍게」도 계속 느리면 `old: 1` 을 적어 다음에 열 때 예전 그림으로, 13장 아래면 바로 지도 화면. ⚙ 의 「자동」을 다시 누르면 기억을 지움.
- 시험: `/ztp?town=old` · `/crp?town=old` · `/zt?town=old` · `/cr?town=old` 는 예전 그림, `?town=new` 는 기억과 상관없이 새 그림. 걷기만 볼 때는 `/walk?new=3`(새 그림) · `/walk?new=1`(예전).
- 게임 물건: 해 질 녘에서는 감옥·천막·스위치 상자·막차가 `town-look.js` 의 `PROP`(하늘빛 + 둘레 등불)과 엔진의 `E.env`(하늘·안개·색 맞춤)를 쓴다. 스위치 상자·막차 모양은 `public/town-prop.js`. 예전 그림에서는 전부 예전 모습 그대로.

## 파일과 맡은 방

| 파일 | 하는 일 | 맡은 방 |
|---|---|---|
| `public/town-map.js` (`TOWN`) | 좌표·이름 붙은 자리 `PLACES`·정류장·벽·길 찾기 | 본방 |
| `town-game.js` | 서버 공용 틀: 자리·움직임·구르기·위치 소식·튜토리얼 시간 재기 | 본방 |
| `public/town-play.js` · `public/town-host.js` · `public/town.css` | 폰·빔 공용 틀(조작·카메라·지도·불러오기·화면 단계) | 본방이 만들고, 만든 뒤 빔은 ⑦ |
| `zt.js` · `public/zt-map.js` · `public/zt-play.*` · `public/zt-host.*` · `public/zt-things.js`(폰·빔이 같이 쓰는 3D 물건) · `tests/22-zt` · `tools/sian/zombie/` · `docs/zt-protocol.md` | 좀비 규칙과 화면 | ⑤ |
| `cr.js` · `public/cr-map.js` (`CR`) · `public/cr-play.*` · `public/cr-host.*` · `public/cr-3d.js` · `tests/23-cr` · `tools/sian/cr/` · `docs/cr-protocol.md` | 경찰과 도둑 규칙·화면·물건(보석·감옥·모자) | ⑥ |
| `public/town-tut.js` · `public/town-snd.js` | 첫 판 튜토리얼 · 소리와 배경음악 · 빔 연출 | ⑦ |
| `public/town-view.js` · `public/town-hit.js` | 폰 화면 방향(눕히기)·⚙ 설정 카드 · 폰 손맛(멈칫·흔들림·잔상·판 끝 장면) | 폰 방 |
| `public/zt-3d.js` | 3D 엔진. 캐릭터 차림(경찰 모자·도둑 눈가리개) 부분만 ⑥, 나머지는 엔진 방 | 엔진 방 |
| `server.js` · `public/games.js` · `CLAUDE.md` | 게임 등록(⑥이 cr 줄을 더함) | 본방 |

남의 파일을 고쳐야 하면 고치지 말고 본방에 메시지로 알린다. `public/img/town2/`·`town3/` 는 아무도 커밋하지 않는다(본방이 마지막에 다시 구워 바꾼다).

## 자리와 지도
`TOWN.PLACES.market` = `{id, x, z, n}`. 모두 걸어서 갈 수 있다. 스위치·보석·아지트는 여기서 고른다. 학원 앞에서 걸어서 먹자골목 39초, 시계탑 33초, 파출소 28초. 파출소에서 시계탑 20초. `TOWN.TOWER` = 광장 한가운데 시계탑 기둥(지름 약 4, 못 지나감). `B.world(r, zone)` 의 zone 은 놀이 구역 동그라미 `{x, z, r}`: 사람이 적으면 좁게. 길 찾기는 `w.field([자리…])` → 거리표, `w.at(표, x, z)` = 남은 거리, `w.down(표, x, z)` = 가는 쪽, `w.flee(...)` = 도망갈 쪽. 전체 지도 거리표 하나에 약 4ms(이 컴퓨터)라 판마다 한 번 만들어 아껴 쓴다.

## 서버: `const B = require('./town-game')(ctx, () => game)`
`zt.js` 가 본보기다. `body()` 새 사람 값 · `world(r, zone)` · `place/gather` 자리 정하기 · `me(p, {…})` 그 폰에만 · `apart(w, 자리들, n)` 멀리 떨어진 n 곳 · `dash` · `accept`(폰 자리 `act.p`) · `move(r, now, .025, {speed, still, think})` · `steer(p, 방향, 비틀거림)` · `snap(r, now, flag, extra)`.

### 부딪히면 흔들리는 물건
고깔 5개·입간판 92개·학원 앞 배너 1개는 사람이 닿으면 밀린 쪽으로 기울었다가 흔들리며 선다. **그림만** 움직이고 막는 벽·점수·서버는 그대로다.
- 자리는 두 `town.json` 의 `sway`(`tools/blender/town/sway.py`, 구울 때 `export.py` 가 함께 적음). 셈은 `public/town-sway.js`(폰·빔이 저마다, 눈에 보이는 사람만 보고 셈하므로 숨은 정보가 새지 않음), 기울이기는 타일 셰이더(`zt-3d.js` 의 `sway()`)가 조각의 가운데 점을 보고 함.
- 한 번에 카메라와 가까운 6개까지. 내가 부딪히면 폰에서 '톡' 소리와 짧은 떨림. 기기의 「동작 줄이기」가 켜져 있으면 안 흔들린다.

### 부딪히기
같은 편끼리만 말랑하게 밀린다. 쫓는 쪽과 쫓기는 쪽은 지금처럼 닿으면 잡힌다.
- 셈은 `town-map.js` 의 `bodies()`(밀기·옆으로 미끄러지기·0.5초 밀면 지나감)와 `W.ease()`(팔이 벽에 안 묻히게 띄움). 거리는 `V.body` .82(두 몸 가운데 사이)·`V.arm` .17.
- 누구와 부딪히는지는 `team(표시)` 하나로 정한다: 같은 번호끼리만, -1 은 아무와도 안 부딪힘(못 움직임·구르는 중·없음). **모두에게 보이는 표시로만 정할 것**: 숨은 좀비가 부딪혀 보면 티 나는 일이 없어야 한다. 게임마다 다르면 `cr-map.js` 처럼 자기 것으로 바꿔 끼움(감옥 마당은 -1).
- 가만히 서서 일하는 중(표시 128)이면 안 밀린다. 서버는 폰을 밀지 않는다: 폰마다 **제 몸만** 비키고, 봇은 `move(…, {flag, team})` 에서 비킨다.
- 확인은 `tests/26-town-bump`(편 나누기·일하는 자리·몰리는 자리)와 `21-walk`(미는 셈).

위치 소식 `xx:s` 20Hz `[id, x·100, z·100, 표시, …]`. 표시 비트: **1 동네에 있음 · 2 걷는 중 · 8 쫓는 쪽(좀비·경찰) · 16 못 움직임(변하는 중·잡힌 순간) · 32 구르기 · 64 화면에 없음 · 128 일하는 중(스위치·보석 집기·문 열기)** · 256 보석을 들고 있음 · 512 감옥 안 · 1024 연막 속. 빔과 폰 공용 틀은 8 과 64 만 알면 되고 256 부터는 게임마다 뜻이 다르고(위는 `cr`, 좀비는 `ZT.F` = 해독제·음료·빠름·안 잡힘·비틀거림) 게임이 읽는다.

숨은 것은 새지 않게: 숨은 좀비처럼 모두가 알면 안 되는 것은 `me` 로 그 폰에만 보낸다(명단·단계·위치 소식에 넣지 않고, 테스트로 확인한다).

## 폰: `const K = townPlay(G)` (`/town-play.js`, 본보기 `public/zt-play.js`)
공용 틀이 하는 것: 왼쪽 끌기 걷기·오른쪽 끌기 둘러보기·단추 둘·내 움직임과 벽·뒤따라가는 카메라·작은 지도(내가 보는 쪽이 위)·길 안내 화살표·불러오기와 느린 폰 대비(지도 화면)·글자 칸·심장 소리와 붉은 가장자리·튜토리얼과 소리 끼워 넣기. html 은 `zt-play.html` 을 그대로 베껴 스크립트 두 줄만 바꾼다. 모양은 `town.css`(쫓는 쪽 색은 `:root{--side-bg --side-ink --side-btn --side-lip --side-glow --side-cap}` 로 바꿈).
```
kind, no, title, emoji, goText, map(ZT·CR), dust, endBig, endLine, endFirst
lobby() → 대기실 카드 html · rest(p, 이번 판 점수, 지금까지) → 쉬는 시간 카드 html
onPhase(p, prev, t) · onRound(p, t, 다시들어옴) 새 판 · onMe(d, t, first) · extra(w) 위치 소식의 덧붙인 값 · e(d, t) 소식 · loaded(K)
state(f) → 'h' 쫓기는 쪽 · 'z' 쫓는 쪽 · 't' 못 움직임 · 'e' 구경       K.me.st 에 담김 (K.me.f = 내 표시 비트)
speed(p, t) → 빠르기(구르기 배수 빼고) · walls(me, x0, z0) → 벽을 지난 뒤 자리를 더 막을 때(감옥 울타리). me.x/z 를 고침
dash(t) → {n: '구르기', cd: 6000, side: 0} · {n: '두드리기', tap(t)} · null · skill(t) → {n: '연막', left: 남은 ms, cd, off} 또는 null, onSkill(t)
look(id, f, t) → 차림 번호: 0 그대로 · 1 좀비 · 2 경찰 · 3 도둑   → 엔진의 w.look 에 담김(1 이면 w.zom 도 1)
guide(p, t) → [{key, x, z, n: '스위치', c: '#ffd23f', near: 1.7, bias, move, far}, …] 또는 null. 가장 가까운 곳으로 안내. 움직이는 사람은 move: 1. 고른 것이 K.guide (+ d 남은 거리, dir)
hud(p, t) → {role, side, icons: [1, 1, 0], say: html, left: 남은 ms, count: 초만 크게, warn, danger: 0~1}
dots(p, eye) → 작은 지도의 사람들. 보통은 K.dots(p, eye, {see: 18, prey: 26, mate: 40, all: (id, e) => 멀어도 보일지}) · dot(e, id) → {k, c 색, e 테두리}(빔과 같은 모양)
marks(p, t) → {sw, bus, items: [{x, z, t: '💎', c, e, r, p: 고리 0~1, area: 둘레, edge: 1 지도 밖이면 가장자리에, blink}]}
place(p, X) 단계가 바뀔 때 물건 놓기 · draw(X, p, t, T, dt, eye) 매 장면 · dark(p, t) → 어둠 0~1
```
`K`: `me {x, z, yaw, st, f, v, cd, stun}` · `S.map`(모두의 자리 id → {x, z, yaw, v, f}) · `E`(엔진) · `X`(엔진의 게임 물건) · `W`(벽·길) · `M`(town.json) · `toast(html, ms)` · `nm(id)` · `act(k, 값)` · `cool(ms)` 구르기 다시 쓰기까지 · `fx(id, 'turn'|'roll'|'lunge', ms)` · `puff(x, y, z, 색, 개수, 세기, ms, 크기)` · `blink(at, t)` 정전 깜빡임 · `ago(d)` → '25m' · `endAt` · `goAt`(숨는 시간 끝).
게임이 더 줄 수 있는 것: `won(p)` → 판 끝 장면에서 내가 이겼는지 · `ghost` 구르기 잔상 색. 단추 색은 html 에서 `:root{--roll --skill --skill-ink --side-btn}`.
`K.snd(이름, 값)`(소리를 냈으면 참 → `K.snd('catch') || PK.sfx('great')`), `K.card({side, title, lines, cls, sub})` 역할 카드, `K.hint(이름, 글)` 처음 한 번 도움말은 ⑦의 모듈이 채운다(없으면 기본 동작).

### 화면 방향 (`town-view.js`)
- 대기실 카드와 ⚙ 에서 「자동 · 가로 · 세로」(`sumus-town-view`). 폰을 든 방향과 다르면 **body 를 통째로 90도 돌린다**(회전 잠금·아이폰에서도 됨). 입장 화면은 글자판 때문에 안 돌린다.
- 눕히면 `clientX/Y`·`getBoundingClientRect`·`innerWidth` 가 어긋난다. 폰 코드에서는 쓰지 말고 `K.view.pt(e)`(손가락)·`K.view.rect(el)`(네모)·`K.view.w/h/land` 를 쓴다(`tests/25-town-view` 가 확인).
- 모양 파일은 평소처럼 쓴다: `vw·vh`, `env(safe-area-inset-*)`, `@media (orientation …)` 를 눕힐 때 한꺼번에 뒤집는다. 글자로 박은 `style="…vw"` 는 안 뒤집힌다.
- 방향이 바뀌면 끌던 손가락을 놓은 것으로 치고, 모듈의 `turned()` 를 부른다. 크기는 시안 값 × `--k`. 노는 동안과 가로에서는 위 흰 막대가 없다(이름·판 수·소리는 ⚙ 안).
### 그래픽
- 폰 ⚙ 「자동 · 가볍게 · 보통 · 예쁘게」(`sumus-town-gfx`). 자동만 `sumus-3d` 로 시작해 스스로 내린다. 고르면 그대로 두고, 많이 느리면 한 번만 묻는다. `sumus-3d` 에는 쓰지 않는다.
- 빔 「자동 · 보통 · 예쁘게 · 최고」: 대기실 설정 맨 아래와 게임 중 왼쪽 아래 「그래픽」. 이 PC 에만 기억(`sumus-town-beam-gfx`), 서버 설정에는 없다. 값은 `town-host.js` 의 `GQ`.
### 화면 가운데는 한 번에 하나
큰 글자(`PK.fx`) → 알림(`K.toast`) → 도움말(`K.hint`) 순서로 앞선 것이 뜨면 뒤의 것은 비켰다가 다시 나온다. 새로 가운데에 띄우는 것을 만들면 `K.busy`(큰 글자나 알림이 떠 있거나 ⚙ 카드가 열림)를 보고 기다릴 것. ⚙ 카드가 열려 있는 동안에는 알림·도움말이 기다리고(알림은 4초까지) 「느려요」 질문을 안 띄우며, 떠 있을 때 카드를 열면 질문은 닫힌다(카드 안에 같은 고르기가 있음).

### 손맛 (`town-hit.js`, 그리기만)
소식 `bite`·`catch` 에 내가 있으면 0.1초 멈칫 + 0.3초 흔들림(자리 계산과 보고는 계속), 구르기·덮치기 잔상 4장(가볍게 2장), 판이 끝나면 1.8초 동안 내 캐릭터 장면 뒤에 쉬는 시간 카드. 움직임 줄이기 폰은 흔들림·잔상이 없다.

## 빔: `const K = townHost(G)` (`/town-host.js`, 본보기 `public/zt-host.js`)
공용 틀이 하는 것: 대기실·설정(「첫 판 연습」 줄은 저절로 붙음)·중계 카메라(추격 고르기, 건물에 안 가리는 각도, 가린 건물 뚫기)·전체 지도·소식 줄·결과·튜토리얼 건너뛰기 단추.
```
kind, no, title, emoji, cfgKey, defaults, settings, summary, how, startLabel, goText, map · onPhase · onRound · extra · e · place · draw · dark · dot · marks · look 은 폰과 같음
shots(p, t, A, B, want, b) → 비출 장면 또는 null. A = 쫓기는 쪽, B = 쫓는 쪽 [{id, x, z, yaw, f}], want = 새 장면을 고를 때인지, b = 가장 가까운 추격 {d, h, z}. {…, now: 1} 이면 want 가 아니어도 바꿈
hideShot(p, t, A, B) → 숨는 10초의 장면(없으면 흩어지는 모습) · work(id) → 일하는 장면의 글
top(p, t) → {left, count, warn, a: '사람 5', b: '좀비 2', icons: [1, 0]} · sum(p) → 판 끝 카드 html · end(result) → HK.ceremony 값
```
장면 `K.cut({k: 'look' 한 사람 · 'spot' 자리 · 'sky' 높이서 · 'chase' 추격, id, by, x, z, ms, D 거리, el 각, hole, cap})`. `K`: `S · E · X · W · M · cam · view · near(d) · tip(html, ms) · feed(html) · names([id…], n) · nm · esc · shake() · fx · puff · blink · snd`.

## 끼워 넣는 모듈 (⑦)
틀이 `/town-tut.js`(`tutPlay(K, G)`·`tutHost(K, G)`)와 `/town-snd.js`(`sndPlay`·`sndHost`)를 스스로 불러온다(없으면 그냥 지나감). 모듈은 `K.use({…})` 로 붙는다: `phase(p, prev, t)` · `round(p, t, again)` · `me(d, t)` · `e(d, t)`(연습 소식 `{k: 'tut', id, i}` 포함) · `frame(p, t, dt, T)` · `draw(X, p, t, T, dt, eye)` · `dash(t)` · `loaded()`.
- 폰에서 연습 동안에는 게임의 `guide · hud · marks` 대신 모듈의 것을 쓴다. `K.tut {on, try, at 따라 하기 시작, left 끝, p}`, `K.turned`(둘러본 만큼), `K.want`(지금 끄는 쪽), 화면에 덮을 것은 `#over` 안에. `camera(p, t, dt, T)` 가 참이면 카메라를 모듈이 움직임.
- 빔의 `frame` 은 `{solo: 1 학생 캐릭터 숨김, camera: 1 카메라(K.E.cam)를 내가 움직임, dark: 0~1, tags}` 를 돌려줄 수 있다. 배우는 `K.E.person('~이름', {name, spec})` 처럼 id 가 `~` 로 시작하면 틀이 건드리지 않는다. `shots(…)` 는 게임 것보다 먼저 묻는다. `tut()` 이 참이면 기본 안내 줄을 안 띄운다.

## 첫 판 튜토리얼 (⑦이 화면, 서버는 다 됨)
설정 `tut`: `first`(기본, 이 방에서 처음 할 때만) · `on` · `off`. 판이 시작되면 `phase: 'play', sub: 'tut'` 가 되고 단계 소식에 `tut {show, showMs, tryIn, left, steps, n, done, by[], over}` 가 실린다.
1. **보기**(장면 하나 6.5초 × `show`): 빔이 진짜 동네에서 캐릭터들이 직접 보여 주는 짧은 3D 장면을 틀고 큰 글자로 설명한다. 폰은 같은 설명을 카드로 보여 준다. 움직이지 못한다.
2. **따라 하기**(최대 50초): 학원 앞에서 각자 폰으로 `steps` 를 차례로 해 본다. 목표 동그라미는 자기 폰에만 보인다. 해내면 `act('t', {i: 몇 번째})`. 빔에는 다 같이 연습하는 모습과 「걷기 12/18」. 열에 아홉이 끝내면 넘어간다. 선생님은 `xx:h {k: 'skip'}` 으로 건너뛴다.
3. 판이 시작되면 **내 역할 카드**(할 일 세 줄, 3~4초). 그 뒤로는 처음 겪는 순간에만 한 줄 도움말(한 사람에게 한 번씩).

연습에서는 아무도 안 잡히고 점수도 없다. 다시 들어온 사람·늦게 온 사람은 3번만.

## 🧟 좀비 동네 규칙 (⑤)
지금 규칙(숨은 좀비 10초 → 스위치 → 막차)에 더할 것. 숫자는 시작값이고 봇으로 맞춘다.
- 한 판 180초(150·180·210), 2판. **초반**: 공개 뒤 40초 동안 아무도 못 잡으면 좀비 폰에 가장 가까운 사람 방향 화살표가 멀리까지 뜬다. **후반**: 사람이 줄면 켤 스위치도 줄어든다(남은 사람 수에 맞춰, 이미 켠 것보다 적어지지는 않게). 마지막 생존자는 10% 빨라지고 대신 모두의 지도에 뜬다.
- 덮치기가 빗나가면 좀비가 1초 동안 느려진다.
- 아슬아슬 보너스: 좀비 3 이내에 들어갔다가 안 잡히고 벗어나면 +3(사람마다 5초에 한 번).
- 아이템 둘: 약국 해독제(동네에 하나씩, 주우면 가까운 좀비 친구 한 명을 사람으로 되돌림, 한 판에 한 번) · 편의점 음료(5초 동안 25% 빠르게).
- 판이 끝나면 가장 많이 잡은 사람이 다음 판에 좀비가 되면 「왕좀비」 모습(크게·왕관, 능력은 같음).
- 목표: 6·12·20·30명 봇 판에서 막차가 온 판 50~70%, 사람 가운데 탈출하거나 버틴 비율 30~55%, 첫 잡기는 공개 뒤 25초 안쪽.

## 🚓 경찰과 도둑 규칙 (⑥)
지금 규칙과 숫자, 균형을 잰 결과는 모두 [cr-protocol.md](cr-protocol.md) 에 있다(「한 판」·「균형」). 여기에는 뼈대만 적는다.
- 경찰은 3.6명에 1명, 도둑은 보석을 두 아지트로 나른다. 닿으면 시계탑 감옥, 문 앞에서 버티면 먼저 잡힌 3명이 풀린다. 목표를 채우면 도둑 승, 모두 갇히거나 시간이 다 되면 경찰 승.
- 숫자는 **사람처럼 뛰는 봇**(`tools/sian/cr/human/`)으로 맞춘다. 게임 봇끼리만 보면 치우친 것이 안 보인다. 목표: 도둑 승 45~55%, 한 사람이 감옥에 있는 시간은 판의 3분의 1 이하.
- 선생님 설정: 판 수 · 한 판 시간 · 맵 크기(자동/넓게/전체) · 첫 판 연습.

## 지킬 것
- 소리·그림·이름·코드는 모두 새로 만든다. 다른 게임의 것을 베끼지 않는다. 실제 가게 이름·로고·전화번호는 쓰지 않는다(우리 학원만 예외). 「지도 자료 © OpenStreetMap 기여자」 줄은 지우지 않는다.
- 폰 한 장면 세모 15만·그리기 60번을 넘기지 않는다. 글자는 15px 아래로 내려가지 않게, 버튼은 엄지로 누를 크기로.
- 올리기 전에 `npm test` 전부 통과. 사이트에는 쌤이 「올려」라고 할 때 본방만 올린다.
