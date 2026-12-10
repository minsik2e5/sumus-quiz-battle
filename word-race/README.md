# 말랑 워드 레이스

빔(선생님 노트북)으로 중계하고, 아이들은 폰으로 답하는 교실용 영어 단어 퀴즈.
Cloudflare Workers + Durable Objects로 돌아간다.

- 주소: https://sumus-word-race.minsik2e5.workers.dev
  - `/host` 빔 화면 (선생님)
  - `/play` 학생 참가 (QR로 들어옴)
  - `/teacher` 반 명단 · 썸어스 포인트 관리
  - `/me` 학생 내 기록
  - `/lab/sounds.html` 효과음 미리 듣기
- 코드: GitHub `minsik2e5/sumus-quiz-battle` 저장소의 **`word-race` 브랜치**, `word-race/` 폴더

## 자동 배포 (다른 컴퓨터에서 고쳐도 됨)

`word-race` 브랜치에 push 하면 **Cloudflare가 자동으로 빌드·배포**한다 (Workers Builds).

- 설정: Cloudflare 대시보드 → Workers & Pages → `sumus-word-race` → Settings → Build
- 저장소 `sumus-quiz-battle` / 브랜치 `word-race` / Root directory `word-race`
- Build command `npm ci` / Deploy command `npx wrangler deploy`
- 배포 결과는 같은 화면의 Deployments(빌드 기록)에서 본다. 보통 1~2분.

## 집(다른 컴퓨터)에서 작업하기

### Claude Code로 할 때 (추천)
1. claude.ai/code 에서 새 작업을 열고 저장소 `minsik2e5/sumus-quiz-battle`를 고른다.
2. "word-race 브랜치에서 ○○ 고쳐줘" 라고 말한다.
3. Claude가 `word-race` 브랜치에 push 하면 자동으로 배포된다.

### 직접 할 때
```bash
git clone https://github.com/minsik2e5/sumus-quiz-battle.git
cd sumus-quiz-battle
git checkout word-race
cd word-race
npm install
npm run dev        # http://localhost:8787 (내 컴퓨터에서 미리 보기, 실제 명단·포인트와는 따로)
```
고친 뒤 `git add`, `git commit`, `git push` 하면 자동 배포된다.

## 폴더 구조

| 위치 | 내용 |
|---|---|
| `src/worker.js` | 주소 나누기, 정적 파일 내보내기 |
| `src/room.js`, `src/game.js` | 게임방 하나 (실시간 진행, 점수, 아이템, 팀전) |
| `src/academy.js` | 학원 전체 명단 · 번호/비밀번호 로그인 · 게임 기록 · 썸어스 포인트 (SQLite) |
| `src/grade.js` | 쓰기 문제 채점 |
| `public/host*` | 빔 화면 (설정, 대기실, 문제, 순위, 시상식) |
| `public/play*` | 학생 폰 화면 |
| `public/teacher*`, `public/me*` | 명단·포인트 관리, 학생 내 기록 |
| `public/shared/` | 3D 캐릭터(clay.js), 효과음(sfx.js), 통신(net.js), 상수 |
| `public/data/words.js`, `books-extra.js` | 단어 교재 (중2 YBM 5~8과, 중3, 고1, voca 앱 교재) |
| `public/data/trivia.js` | 상식 퀴즈 |
| `public/shared/sfx.js` | 효과음·배경음악 (WebAudio로 직접 합성, 파일 없음. 오래된 mp3 목록은 `public/sounds/CREDITS.md`) |
| `scripts/gen-static.mjs` | `public/`을 Worker 안에 넣는 빌드 (배포할 때 자동 실행) |
| `CONTRACT.md` | 화면 ↔ 서버 메시지 규격 |

## 주의
- 명단·포인트는 Cloudflare의 Durable Object(`Academy`) 안에 저장된다. 코드를 고쳐 배포해도 그대로 남는다.
- 선생님 비밀번호는 `/teacher`에서 처음 로그인할 때 정해진다. 바꾸기는 `/teacher` ⚙️ 메뉴.
- 이 저장소는 공개 저장소라 단어 목록이 공개된다. 비밀번호·토큰은 절대 코드에 넣지 않는다.
