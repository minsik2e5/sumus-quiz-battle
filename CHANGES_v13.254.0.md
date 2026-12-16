# v13.254.0 — 글꼴 하나로 1단계(기반): SUIT

선생님이 정한 글꼴 **SUIT**(@sun-typeface/suit 2.0.5, SIL OFL 1.1, 예약 이름 "SUIT") 하나로 앱 글꼴을 모았습니다.
시안은 초안 PR #323(`docs/font-unify.md`)입니다. 이번은 **기반 단계**이고, 화면마다 크기 · 굵기를 맞추는 일은 다음 PR에서 합니다.

## 바뀐 것
### 1. 글꼴 파일 · 라이선스
- `public/assets/fonts/SUIT-Variable-2.0.5.woff2`(610KB): 제작자 가변 파일 `fonts/variable/woff2/SUIT-Variable.woff2`를 **자르거나 고치지 않고 그대로** 넣었습니다(이름만 버전을 붙임). 검사가 원본 해시를 확인합니다.
- `public/assets/fonts/SUIT-OFL.txt`: 라이선스 전문(예약 이름 SUIT 포함).
- 주아 파일(`jua-korean.woff2` · `jua-latin.woff2` · `Jua-OFL.txt`, 376KB)과 주아 `@font-face`를 지웠습니다.

### 2. 기반 CSS `public/v13254.css`
- `@font-face`: `"SUIT"`, 굵기 `400 800`, `font-display: swap`. 900 · 950을 쓰던 글자는 800으로 보입니다.
- `:root`: `--font`(SUIT → 애플 SD 고딕 Neo → Noto Sans KR → 맑은 고딕), 크기 `--fs-1~6`(12 · 14 · 16 · 20 · 26 · 34), 굵기 `--fw-1~3`(400 · 600 · 800).
- `body`: `font-feature-settings: "ss17"`(i · l · I · 1 구분), `font-variant-numeric: tabular-nums`(같은 폭 숫자).
- 기존 크기 변수 연결: 놀이터 `--a-fs-1~5`(12 · 14 · 17 · 22 · 32 → 12 · 14 · 16 · 20 · 26), 야차전 `--yl-t1~3`(19 · 15 · 12 → 20 · 14 · 12).
- SUIT에 없는 드문 한글(가진 글자 약 2,668자 밖)은 `--font` 뒤의 기기 고딕으로 보입니다.

### 3. 모든 글꼴 선언을 `var(--font)` 하나로
- `font-family`와 `font:` 줄임 선언 99곳(CSS 15개 파일): 기기 고딕(`Pretendard, …`) · 고정폭(`ui-monospace`) · 명조 장식(`Noto Serif KR`) · `system-ui` · `ui-rounded` · `Georgia` · `'Jua'` · `var(--a-num)`.
- 주아를 쓰던 곳(던전 v13130 · 몬스터 카드 v13118 · 펫 대행진 v13241 · 놀이터 v13239 · v13243)은 **800**으로. 외곽선 · 그림자 · 움직임은 그대로입니다.
- `--a-num` 변수는 없앴습니다(전부 `var(--font)`).
- 인앱 브라우저 안내(`inapp.js`), 빈칸 쓰기 힌트(`blank-writing.js`), 설치 안내 페이지(`install.html`, 같은 SUIT 파일)도 같습니다.
- 캔버스 글자: 펫 대행진(`runner.js`) 숫자 · 배너는 `800 …px SUIT`, 펫 아레나(`arena-stage.js`) 데미지 숫자 · 외침은 900 → 800.
- 시험 페이지(`public/proto/arena-fx` · `runner-fx`)도 주아 대신 SUIT 800.

### 4. 캐시
- `_headers`: `/assets/fonts/*` → `public, max-age=31536000, immutable`(파일 이름에 버전이 있어 바뀌지 않음, 새 버전은 새 이름).
- 서비스 워커 precache에는 **넣지 않습니다**. 학생 앱은 첫 화면에서 한 번 받고(610KB), 그 뒤에는 브라우저 캐시(1년)와 서비스 워커의 "처음 쓸 때 받아 두기"로 다시 받지 않습니다.
  precache에 넣으면 앱 설치 · 업데이트 때마다 서비스 워커 설치가 610KB를 더 기다리고(한 파일이라도 실패하면 설치 실패), 배포마다 캐시를 새로 만들 때 다시 내려받을 수 있습니다.

### 5. 누름 영역 두 곳
- SUIT의 기본 줄 높이가 기기 고딕보다 조금 작아서 44px 아래로 내려간 두 버튼에 `min-height: 44px`를 넣었습니다.
  학습 화면 '← 학습'(`.study-back` 42px) · 홈 '오늘 돌본 펫'(`.pet-care-more-v1390` 29px, 글자가 좁아져 한 줄이 됨).

## 검사
- 새 `server/font-check.mjs`:
  - `font-family` · `font:`의 글꼴은 `var(--font)`만(또는 `inherit`). `public/`(vendor 빼고) css · js · html + 기본 스타일 조각.
  - `public/`에 Jua 참조 · 파일 없음.
  - SUIT 파일(원본 해시)과 라이선스 전문이 있음, `@font-face` 하나(400~800, swap), 변수, body 설정, 기존 크기 변수 연결.
  - 글꼴 캐시 헤더가 있고 서비스 워커 precache에 woff2가 없음. 캔버스 글자도 SUIT 800.
- 바뀐 기존 검사: `dungeon-lobby-check.mjs`(주아 → SUIT 800), `arena-screens-check.mjs`(`--a-fs-*`가 `--fs-*`에 연결), `yacha-tab-check.mjs`(`--yl-t*`가 `--fs-*`에 연결).

## 다음 PR(크기 · 굵기 맞추기)
학생 홈 · 학습 → 야차전 · 놀이터 → 선생님 순서. 6단계 크기 · 3단계 굵기, 문제 영어 단어 34/800(`.question-prompt`, `.yb-q-word`),
목록 · 카드 영어 단어 20/600, 가장 작은 글자 12px.
