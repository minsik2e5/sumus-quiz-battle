# v13.272.0 놀이터 화면을 학생이 고릅니다 (원래 · A · B)

놀이터 새 모양을 하나로 정하기 전에, 학생이 셋 중에 고르게 하고 2주 동안 반응을 봅니다.

## 학생 화면
- 놀이터에 처음 들어가면 "어떤 놀이터 화면이 좋아요?" 하고 작은 그림 3장이 한 번 뜹니다. "나중에"를 누르거나 닫으면 원래 화면이고 다시 묻지 않습니다. 펫 · 칭호 같은 다른 창이 떠 있으면 그 창이 닫힌 뒤에 뜹니다. 앱 설치 안내는 이 창이 열려 있는 동안 숨깁니다.
- 나 → 계정·설정의 **화면 모양**에서 언제든 바꿉니다. 폰을 바꿔도 따라옵니다.
  - **원래**: 지금 화면 그대로입니다.
  - **A 표지 진열대**: 모든 게임이 표지 그림으로 보이고, 누르면 그 게임 카드 한 장이 나옵니다.
  - **B 표지 간판**: 큰 카드 4장 위에 표지가 붙고, 안쪽은 표지가 있는 한 줄 목록입니다.
  - A · B에는 초록 그라데이션 요약 카드("오늘의 놀이터 · 오늘 남은 판 …"과 게임 이름을 늘어놓은 줄)가 없습니다. 제목 옆 작은 "오늘 n판 남음"과 카드마다의 숫자로 봅니다. 원래 화면은 비교 기준이라 그대로 둡니다.
- 고른 지 3일이 지나면 놀이터 맨 위에서 한 번 "좋아요 · 보통 · 별로"를 묻습니다. 화면을 바꾸면 새 화면에 대해 다시 한 번 묻습니다.
- 표지는 앱에 있던 그림을 오려 만들었습니다(`docs/design/01-playground/make-covers.py`).

## 선생님 화면(관리자)
- 관리 → 설정에 **화면 고르기 반응**이 생겼습니다. 전체와 초등 · 중등 · 고등을 나눠 지금 쓰는 학생 수, 쓰다 바꾼 학생 수, 좋아요 · 보통 · 별로를 보여 줍니다.
- 아직 안 고른 학생은 원래를 고른 학생과 섞지 않고 따로 셉니다. 미리보기 학생과 끈 계정은 세지 않습니다.

## 만든 방식
- 공통 기능: `public/modules/screen-choice.js`(쓰는 법은 파일 맨 위), 규칙 `screen-choice-rules.js`, 서버 `server/screen-choice.mjs`. 학습 화면은 `registerScreen('study', …)`로 얹으면 설정에 저절로 나옵니다.
- 저장은 학생 프로필 `screens` 한 칸(화면마다 약 0.07KB)이고 쌓이는 목록이 없습니다.
- 고른 안의 코드 · 모양 · 표지만 불러옵니다. 원래 화면을 쓰는 학생은 새로 받는 표지가 없습니다.
- 검사: `server/screen-choice-check.mjs`.

## 2주 뒤 하나만 남길 때 지울 곳
- **원래로 정하면**: `public/screens/play-*`, `public/assets/playground/`, `arcade.js`의 `registerScreen('play', …)` · `screenView` · `screenMoodCard` · `askScreen` 줄을 지웁니다.
- **A로 정하면**: `play-b.js` · `play-b.css`를 지우고, `arcade.js`가 늘 `play-a.js`를 쓰게 합니다. `playground-menu.js`의 첫 화면(`hub`) · 미니게임 목록과 `v13209.css`의 `.pg-hub`를 지웁니다.
- **B로 정하면**: `play-a.js` · `play-a.css`를 지우고, 나머지는 A와 같습니다.
- **학습 화면도 정해진 뒤**: `screen-choice.js` · `screen-choice-rules.js` · `teacher-screens.js` · `server/screen-choice.mjs` · `v13272.css` · `public/assets/screens/`, `app.js`의 `screenSettings` · `startScreenChoice` · `onScreensLoaded` · `forgetScreens`, `teacher.js`의 `screensPanel`, `service.mjs`의 `/screen-choice` · `/teacher/screens`, `teacher-roles.mjs` · `perf-budget.mjs`의 줄을 지웁니다. 프로필의 `screens` 칸은 시작할 때 한 번 지우면 됩니다.
