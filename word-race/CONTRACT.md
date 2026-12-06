# 말랑 워드 레이스 — 팀 공통 계약서 (CONTRACT)

교실용 실시간 영어 단어 퀴즈. **빔(선생님 노트북)** 이 3D 무대로 중계하고, **아이들 폰**은 번호 버튼/입력으로 답한다.
Cloudflare Workers + Durable Object 로 호스팅 (교실 와이파이가 약해서 학생은 LTE로도 접속 가능해야 함).
이 문서는 병렬로 작업하는 5명이 서로의 결과물을 끼워 맞추기 위한 **고정 규격**이다. 바꾸고 싶으면 바꾸지 말고 최종 보고에 "제안"으로 적어라.

## 0. 폴더 & 담당 (남의 파일은 절대 쓰지 말 것)

```
word-race/
  CONTRACT.md                 (이 문서, 수정 금지)
  package.json, wrangler.jsonc        [SERVER]
  src/worker.js, src/room.js, src/game.js, src/grade.js   [SERVER]
  test/*.test.js, scripts/bots.mjs    [SERVER]
  public/index.html           [SERVER]  첫 화면 (선생님/학생 갈림길)
  public/shared/net.js        [SERVER]  WS 클라이언트 (재연결, 시계 보정)
  public/shared/protocol.js   [SERVER]  상수 (점수, 아이템, 시간 기본값)
  public/shared/clay.js       [3D]      클레이 3D 동물 캐릭터 빌더 + 폰용 스냅샷
  public/shared/sfx.js        [3D]      효과음/배경음 (WebAudio 합성, 파일 없음)
  public/host/stage.js        [3D]      빔 3D 무대
  public/lab/stage.html       [3D]      무대 단독 데모 페이지
  public/host.html, public/host/*.js|css (stage.js 제외)   [HOST]
  public/play.html, public/play/*      [PLAY]
  public/data/words.js, public/data/trivia.js              [DATA]
  public/vendor/three.module.min.js, RoomEnvironment.js, qrcode.js  (이미 있음, 수정 금지)
```

- 모든 클라이언트 코드는 **빌드 없는 ES module** (`<script type="module">`). npm 번들러 쓰지 않는다.
- three.js는 import map 으로: `<script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script>` 후 `import * as THREE from 'three'`. RoomEnvironment 는 `/vendor/RoomEnvironment.js` (내부에서 `'three'` import 함).
- QR: `/vendor/qrcode.js` 는 전역 `qrcode` 함수(qrcode-generator 1.4.4, 일반 script 태그로 로드).
- 로컬 실행: `cd word-race && npx wrangler dev --port 8787` → http://localhost:8787 (DO 포함, 오프라인 동작).

## 1. 디자인 토큰 (모든 화면 공통)

전에 만든 "쌤의 AI 회사 3D" 클레이 느낌: 파스텔 핑크→하늘 그라데이션, 말랑한 둥근 3D 캐릭터, 흰 유리 카드.
```
배경        radial-gradient(120% 90% at 30% 10%, #fbeef1, #e6edf9)
잉크        #2b2433   보조글자 #7a6f85
카드        rgba(255,255,255,.78) + backdrop-filter: blur(12px) + 1px solid rgba(255,255,255,.95), radius 24~32px, shadow 0 10px 34px rgba(80,60,110,.13)
보기 색 (번호+모양 항상 같이):  ① #ff5d7d ●   ② #3d9bff ▲   ③ #ffb21e ■   ④ #22c27a ★
정답 #25b06d  오답 #ff5a4e  포인트 #ff5c8a  금색 #ffcf3f
팀 색: 0 빨강팀 #ff5c6c · 1 파랑팀 #3d8bff · 2 초록팀 #2fbf71 · 3 노랑팀 #ffb800
글꼴: 제목/숫자 "Jua", 본문 "Noto Sans KR" (Google Fonts), fallback system-ui
```
- 빔 화면은 **1920×1080 고정 설계** 후 CSS `transform: scale()` 로 창에 맞춘다(프로젝터 해상도 무관하게 같은 모양).
- 폰은 세로, 엄지 버튼 최소 64px, 글자 크게, iOS/안드로이드 크롬·사파리·삼성인터넷.

## 2. 데이터 형식 [DATA]

`public/data/words.js`
```js
export const BOOKS = [
  { id: 'm3-basic-200', name: '중3 기초 어휘 200', level: '중3',
    words: [ { n: 1, word: 'accept', pos: '동', meaning: '받아들이다', pic: '🤝' }, ... ] },
  { id: 'h1-core-200', name: '고1 필수 어휘 200', level: '고1', words: [...] },
  ...(기존 voca 앱 교재들도 추가: ../data/v09-authoritative-books.json → 같은 형식, pos 없으면 '')
];
```
- `n`: 교재 번호(1부터). `pos`: '동'|'명'|'형'|'부'|'' . `meaning`: 원문 그대로(쉼표 구분 다의어 포함). `pic`: 그림 힌트용 이모지 1~2개(필수, 뜻을 떠올리게).
- 단어 ID 는 `${bookId}:${n}`.

`public/data/trivia.js`
```js
export const TRIVIA_CATEGORIES = [{ id:'capital', name:'수도' }, { id:'money', name:'우리 돈' }, ...];
export const TRIVIA = [
  { id: 'money-100', cat: 'money', q: '100원 동전 뒤에 있는 인물은?', choices: ['이순신','세종대왕','신사임당','이황'], answer: 0, pic: '🪙' },
  ...
];
```
- `answer` 는 choices 인덱스(0~3). 아주 쉬운 문제. 사실 확인 철저.

## 3. 방 만들기 / 주소 [SERVER]

| 주소 | 용도 |
|---|---|
| `GET /` | 첫 화면: "빔 화면 열기(선생님)" / "참가하기(학생)" |
| `GET /host` | host.html |
| `GET /play`, `GET /play?code=1234`, `GET /p/1234` (→ /play?code=1234 리다이렉트) | play.html |
| `POST /api/room` | 새 방 → `{ code: '1234', hostKey: '<랜덤 32자>' }` |
| `GET /api/room/1234` | `{ exists: bool, phase }` (학생 코드 확인용) |
| `GET /ws/1234?role=host&key=...` | 빔 WebSocket |
| `GET /ws/1234?role=player` | 학생 WebSocket |
| `GET /health` | `{ ok: true }` |

- 방 코드 4자리 숫자, Durable Object `GameRoom` 은 `idFromName(code)`. 3시간 활동 없으면 방 정리.
- 빔은 `sessionStorage['wr.host'] = {code, hostKey}` 저장 → 새로고침해도 같은 방 복구.
- 학생은 `localStorage['wr.pid.'+code] = pid`(랜덤 토큰) 저장 → 끊겨도 같은 pid 로 재접속하면 점수/아이템 유지.

## 4. 게임 설정 (빔 → 서버 `setup`)

```js
{
  mode: 'solo' | 'team',
  teamCount: 2..4,              // team 일 때
  teamPick: 'auto' | 'choose',  // auto: 서버가 인원 균형 배정 / choose: 학생이 폰에서 고름
  kinds: ['mc_en_ko','mc_ko_en','type_ko','type_en'],  // 체크된 유형들 (1개 이상). 2개 이상이면 문제마다 랜덤 섞기
  order: 'random' | 'sequential',
  count: 20,                    // 단어 문제 수 (words 수보다 많으면 words 수로)
  time: { mc: 15, type: 25, trivia: 15 },   // 초
  words: [{ id, word, meaning, pos, pic }],          // 선생님이 체크한 범위
  pool:  [{ id, word, meaning, pos }],               // 오답 보기용 (같은 교재 전체). 없으면 words 사용
  trivia: [{ id, q, choices, answer, pic }],        // 선생님이 고른 상식 문제 (빈 배열 가능)
  triviaEvery: 5,               // 단어 N문제마다 상식 1문제 끼움 (0 = 안 함). 상식은 선택한 것들 중 순서대로/랜덤
  boardEvery: 5,                // N문제마다 중간 순위 화면 (0 = 안 함)
  auto: false                   // true 면 정답공개 6초 후 자동 다음 문제
}
```

문제 유형
| kind | 빔에 보임 | 폰 | 정답 |
|---|---|---|---|
| `mc_en_ko` | 영어 단어 + 보기 4개(한글 뜻) | ①②③④ 버튼만 | 보기 인덱스 |
| `mc_ko_en` | 한글 뜻 + 보기 4개(영어) | ①②③④ 버튼만 | 보기 인덱스 |
| `type_ko` | 영어 단어 | 단어 + 입력칸(한글) | 뜻 (관대한 채점) |
| `type_en` | 한글 뜻 + 글자 수 칸 `_ _ _ _ _` | 뜻 + 입력칸(영어) | 철자 |
| `trivia` | 상식 문제 + 보기 4개 + "상식 퀴즈!" 배너 | ①②③④ 버튼만 | 보기 인덱스 |

- 오답 보기: 같은 품사 우선, 정답과 뜻/철자가 같은 것 제외, 중복 없음. 보기 순서 셔플.
- 채점(`src/grade.js`): 공백/문장부호/물결(~) 무시, 쉼표·세미콜론·슬래시로 나뉜 뜻 중 하나와 맞으면 정답, `~을/~를/~에/~에게/~와/~로` 머리 제거, 뜻이 "…하다/…다" 일 때 어간만 써도(2글자 이상, 길이 차 2 이하) 정답. 영어는 대소문자 무시, 5글자 이상은 1글자 오타 허용.

## 5. 점수 · 아이템 (`public/shared/protocol.js` 에 상수로)

```js
export const SCORE = { base: 500, speed: 500, streakBonus: 100, streakFrom: 3 };
// 정답 = base + speed*(남은시간/제한시간), 3연속부터 +streakBonus. 오답 0점(감점 없음).
export const ITEMS = {
  first:  { icon: '💡', name: '첫 글자', start: 2 },   // 내 폰에만 정답 첫 글자: "받 ○ ○ ○ ○" / "a _ _ _ _ _"
  pic:    { icon: '🖼️', name: '그림 힌트', start: 2 },  // 내 폰에만 그 단어의 pic 이모지 크게
  double: { icon: '✨', name: '더블', start: 1 },        // 이번 문제 점수 ×2 (틀리면 0점)
};
export const ITEM_PER_QUESTION = 1;    // 한 문제에 아이템 1개
export const RECHARGE_STREAK = 3;      // 3연속 정답마다 랜덤 아이템 +1 (종류별 최대 3)
export const DEFAULT_TIME = { mc: 15, type: 25, trivia: 15 };
export const TEAM_COLORS = ['#ff5c6c','#3d8bff','#2fbf71','#ffb800'];
export const TEAM_NAMES = ['빨강팀','파랑팀','초록팀','노랑팀'];
export const CHOICE_COLORS = ['#ff5d7d','#3d9bff','#ffb21e','#22c27a'];
export const CHOICE_SHAPES = ['●','▲','■','★'];
```
- 아이템 버튼은 개수가 0이 되면 **폰에서 사라진다**(팝 애니메이션). 충전되면 다시 '뿅' 나타남.
- 아이템은 문제 진행 중 & 아직 답하기 전에만 사용. 힌트는 **그 학생 폰에만** 보인다(빔에는 "○○가 💡 사용!" 알림만).
- 팀전: 팀 점수 = 팀원 점수 **평균**(반올림). 화면 구성은 개인전과 **같은 화면**, 캐릭터/순위에 팀 색만 입힌다.

## 6. 실시간 프로토콜 (JSON, WebSocket) [SERVER 구현, HOST/PLAY 사용]

모든 서버 메시지에는 `now`(서버 ms)가 들어간다. 클라이언트는 `offset = now - Date.now()` 로 보정하고 마감은 `endsAt` 로 각자 계산한다 → **매초 방송 없음**.

### 공통 객체
```js
Player  = { pid, name, avatar: {animal, color, acc}, team: 0..3|null, online: bool, score, rank }
Ranking = [{ pid, name, avatar, team, score, rank, delta /*이번 증가*/, prevRank }]   // 점수 내림차순, 동점 같은 rank
Teams   = [{ team, name, color, score /*평균*/, total, members, rank }]
Question(공개용) = { qi /*0부터*/, n /*1부터*/, total, kind, prompt, pos, choices /*MC·trivia만*/, len /*type_en 글자수*/, endsAt, timeLimit, isTrivia }
```

### 빔(host) → 서버
| t | 내용 |
|---|---|
| `setup` | `{config}` (§4). lobby 에서 여러 번 보내도 됨 |
| `start` | 카운트다운 3초 후 첫 문제 |
| `next` | reveal → (board 또는 다음 문제) / board → 다음 문제 / 마지막이면 final |
| `skip` | 진행 중 문제 즉시 마감 → reveal |
| `pause` / `resume` | 문제 타이머 정지/재개 (endsAt 재계산해서 다시 보냄) |
| `kick` | `{pid}` |
| `setTeam` | `{pid, team}` |
| `shuffleTeams` | 균형 재배정 |
| `end` | 바로 final |
| `restart` | 점수/아이템 초기화, 같은 학생들로 lobby 복귀 |

### 학생(player) → 서버
| t | 내용 |
|---|---|
| `join` | `{pid?, name, avatar, team?}` (name 1~8자, 서버가 금칙어/중복 이름 처리: 중복이면 뒤에 숫자) |
| `pickTeam` | `{team}` (teamPick=choose, lobby 에서만) |
| `answer` | `{qi, choice}` 또는 `{qi, text}` — 한 문제 1번만 |
| `item` | `{qi, item: 'first'|'pic'|'double'}` |
| `ping` | 20초마다 |

### 서버 → 빔
| t | 내용 |
|---|---|
| `hello` | `{code, phase, config, players, joinUrl /*https://<host>/p/1234*/, question?, ranking?, teams?}` (새로고침 복구용 전체 스냅샷) |
| `players` | `{players, event?: {type:'join'|'leave'|'online'|'offline'|'team'|'kick', pid}}` |
| `countdown` | `{endsAt}` (3초) |
| `question` | `Question` + `{answered: 0, of: 접속인원}` |
| `answered` | `{qi, pid, count, of}` (학생이 답할 때마다 1개) |
| `itemUsed` | `{qi, pid, item}` |
| `paused` / `resumed` | `{endsAt?}` |
| `reveal` | `{qi, kind, answer /*인덱스 또는 null*/, answerText, dist /*[4] MC만*/, typed /*[{pid,text,ok}] type만*/, results /*[{pid,ok,gain,streak,double}]*/, ranking, teams, leader /*1등 pid*/, prevLeader, fastest /*가장 빨리 맞힌 pid*/, last /*마지막 문제면 true*/}` |
| `board` | `{ranking, teams}` (중간 순위, prevRank 포함) |
| `final` | `{ranking, teams, podium: [pid1, pid2, pid3]}` |
| `error` | `{msg}` |

### 서버 → 학생
| t | 내용 |
|---|---|
| `welcome` | `{pid, code, phase, mode, teamPick, teamCount, you: Player, items: {first,pic,double}, question? /*진행중이면*/, myAnswer? /*이미 답했으면 true*/}` |
| `lobby` | `{count, mode, teamPick, teamCount, teams /*팀별 인원*/ , you}` (변화 있을 때) |
| `countdown` | `{endsAt}` |
| `question` | `Question` (MC 는 choices 도 보냄 — 폰은 기본적으로 번호만 보여줌) |
| `accepted` | `{qi}` (답 접수됨) |
| `hint` | `{qi, item, first?: '받 ○ ○ ○ ○', pic?: '🤝', double?: true, items}` |
| `result` | `{qi, ok, gain, score, rank, of, streak, answerText, items, recharged?: 'pic', team?: {rank, score}}` |
| `board` | `{rank, of, score, team?}` |
| `final` | `{rank, of, score, team?, podium: bool}` |
| `points` | `{gained, rankPts, joinPts, total}` (학생 모드, 게임 끝) |
| `unlock` | `{items: ['hat:wizard', ...], now}` (학생 모드, 이번 게임으로 새로 풀린 캐릭터 아이템. 다시 접속하면 `final` 의 `last.unlock`) |
| `paused` / `resumed` | |
| `kicked` | |
| `error` | `{msg}` (예: '방이 없어요', '이미 시작했어요'는 없음 — 진행 중에도 입장 가능, 다음 문제부터 참여) |

- 모든 학생이 답하면 즉시 reveal. 시간 끝나도 reveal.
- 서버는 phase: `lobby | countdown | question | reveal | board | final` 만 쓴다.

## 7. 3D 무대 API (`public/host/stage.js`) [3D 구현, HOST 사용]

```js
import { createStage } from './stage.js';
const stage = await createStage(containerEl, { quality: 'auto' });  // 컨테이너 크기에 맞춰 canvas, 창 크기 변경 대응
stage.setPlayers(players)          // Player[] 전체. 새로 온 사람은 위에서 '톡' 떨어지며 등장, 나간 사람은 '뿅' 사라짐
stage.setMode('lobby'|'game'|'podium')   // 카메라/배치 전환 (lobby: 무대에 모여 놀기, game: 화면 아래쪽 관객석 줄, podium: 시상대)
stage.setTeams(teamCountOrNull)    // 팀전이면 팀 색 받침대/스카프 + 팀별로 모여 앉기
stage.markAnswered(pid)            // 톡 튀어오름 + 머리 위 작은 ✓ 말풍선 (정답 여부는 아직 모름)
stage.clearAnswered()
stage.reveal(resultsMap)           // {pid:{ok}} → 정답: 만세 점프 + 웃음 / 오답: 시무룩 + 땀방울
stage.setLeader(pid)               // 왕관: 이전 1등 머리에서 날아가 새 1등 머리에 쏙 (처음엔 위에서 떨어짐)
stage.confetti()                   // 색종이 폭발 (3D 또는 2D 오버레이 캔버스)
stage.shake(level)                 // 0~1, 화면 쿵쿵 (5초 남았을 때 매초 호출됨)
stage.itemFx(pid, item)            // 아이템 사용 반짝 이펙트 + 아이콘 떠오름
stage.podium([pid1, pid2, pid3])   // 시상대 3D, 1등 가운데 높은 단 + 왕관 + 폭죽
stage.screenPos(pid)               // → {x,y} 컨테이너 좌표 (HTML 이름표/말풍선 얹을 때)
stage.dispose()
```
- 캐릭터 30명까지 60fps 목표(노트북 내장그래픽). 이름표는 3D 위에 HTML 로 3D가 그린다(stage 내부 처리).
- `clay.js`:
```js
export const ANIMALS = [{id:'bear',name:'곰'}, ...12종 이상];  export const COLORS = [10색 hex];  export const ACCS = [{id:'none',name:'없음'}, ...];
export function buildAvatar(THREE, spec, {teamColor}={})  // → { group, setMood(m), tick(dt,t), dispose() }  mood: 'idle'|'happy'|'sad'|'wow'|'sleep'
export async function avatarImage(spec, size=256)          // → dataURL PNG (폰 캐릭터 고르기/표시용, 임시 렌더러 생성 후 해제)
export function randomAvatar()
```
- `sfx.js`: `export const sfx = { unlock(), play(name), bgm(name|null), setMuted(b), muted }` — name: `join pop tick tock correct wrong reveal whoosh crown fanfare count go item drum`. bgm: `lobby question podium` (부드러운 합성 루프, 작게).

## 8. 성능 / 안정성 규칙 (렉 금지)

- 폰: three.js 금지(캐릭터 이미지 1회 생성 `avatarImage` 만 허용), 큰 라이브러리 금지, 애니메이션은 CSS transform/opacity.
- 빔: devicePixelRatio 최대 1.5, 그림자맵 1024~2048, 지오메트리/머티리얼 공유, 탭 숨겨지면 렌더 정지.
- 네트워크: 서버는 매초 방송하지 않는다. 학생 메시지는 학생 본인 것만, 빔은 집계만.
- 재연결: 지수 백오프(0.5s→최대 5s), 다시 붙으면 `welcome`/`hello` 로 화면 복구. 폰 화면 꺼졌다 켜져도 복구.
- 모든 입력 검증(서버): 길이 제한, qi 확인, 중복 답 거부, 시간 지난 답 거부.
