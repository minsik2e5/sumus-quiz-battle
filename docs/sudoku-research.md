# 스도쿠 조사 — 무엇을 보고, 무엇을 다르게 했나

놀이터 스도쿠(PR #331)의 품질을 올리려고 2026년 12월에 조사한 내용입니다.
**원리와 아이디어만 참고했습니다. 코드 · 화면 · 그림 · 이름 · 문제는 하나도 가져오지 않았습니다.** 문제 은행, 풀이 설명, 소리, 그림 배경은 모두 이 저장소에서 직접 만들었습니다.

## 1. 고치기 전 우리 화면의 약한 곳
1. 첫 화면이 설정 목록 같았다. 오늘 할 일이 눈에 띄지 않았다.
2. 폰에서 푸는 화면 아래 1/3이 비어 있고, 숫자 버튼이 작았다.
3. 다 풀어도 물결 한 번과 작은 결과 카드뿐이었다. 기억에 남지 않았다.
4. 우리 앱이라는 느낌이 없었다. 펫이 없고, 단어는 힌트 창에서 한 번 스치고 끝났다.
5. 힌트가 숫자만 알려 줬다. 왜 그 숫자인지 배우지 못했다.
6. 처음 하는 학생이 규칙을 익힐 곳이 없었다.
7. 메모를 한 칸씩만 할 수 있었고, 메모를 켜고 끄는 일이 잦았다.
8. 문제를 늘리는 과정에서 처음 숫자의 대칭이 깨졌다. "보통" 가운데 갑자기 막히는 판이 있었다.

## 2. GitHub 오픈소스 (저장소 첫 페이지를 직접 읽음, 12곳)
라이선스는 저장소 첫 페이지에 적힌 대로입니다. GPL · AGPL 저장소가 있어서 코드는 열어 옮기지 않고 기능 설명만 참고했습니다.

| 저장소 | 라이선스 | 배운 점 | 우리는 |
|---|---|---|---|
| [TN1ck/super-sudoku](https://github.com/TN1ck/super-sudoku) | MIT | 후보 자동 채우기, 시계 숨기기, 완료 화면에 횟수 · 최고 기록 | 메모 채우기와 시계 숨기기를 설정에 두고, 기본은 스스로 메모 |
| [kaajjo/LibreSudoku](https://github.com/kaajjo/LibreSudoku) | GPL-3.0 | 볼 곳을 비추는 단계별 힌트, 가장 어려운 기법으로 난이도 정하기 | 단어를 맞혀야 설명이 열리고, 문장은 초등학생이 읽을 말로 |
| [ogarcia/opensudoku](https://github.com/ogarcia/opensudoku) | 첫 페이지에 표시 없음 | 손가락과 키보드를 모두 지원 | 두 가지를 같은 규칙으로 |
| [SecUSo/privacy-friendly-sudoku](https://github.com/SecUSo/privacy-friendly-sudoku) | GPLv3 | 광고 · 추적 없이도 충분한 기본기 | 칸마다의 기록은 서버로 보내지 않음 |
| [grantm/sudoku-web-app](https://github.com/grantm/sudoku-web-app) | AGPL-3.0 | 여러 칸을 골라 한꺼번에 메모, 되돌리기 단축키 | 판 위에서 밀면 여러 칸, 숫자를 누르면 함께 메모 |
| [komeilmehranfar/sudoku-core](https://github.com/komeilmehranfar/sudoku-core) | MIT | 힌트를 "비출 칸 + 쉬운 말"로 나눔, 날짜 씨앗으로 하루 문제 | 우리 풀이 순서에 맞춰 장면 2 ~ 6개로 직접 만듦 |
| [pocketjoso/sudokuJS](https://github.com/pocketjoso/sudokuJS) | MIT | 다음 한 걸음만 푸는 방식, 판을 분석해 난이도 재기 | 검사에서 모든 문제를 한 걸음씩 풀어 확인 |
| [robatron/sudoku.js](https://github.com/robatron/sudoku.js) | MIT | 난이도를 처음 숫자 개수로만 나눔 | 반대로 했다. 개수가 아니라 "막히는 정도"로 |
| [stephenostermiller/qqwing](https://github.com/stephenostermiller/qqwing) | GPL-2.0 이상 | 만들기 · 풀기 · 등급을 한 도구에서 | 미리 만들어 은행에 넣고 서버 요청에서는 만들지 않음 |
| [t-dillon/tdoku](https://github.com/t-dillon/tdoku) | BSD-2-Clause | 답이 하나인지 빠르게 확인하는 방법들 | 은행이 작아 단순한 확인으로 충분 |
| [xc2f/sudoLite](https://github.com/xc2f/sudoLite) | MIT(보관됨) | 작은 화면에 꼭 필요한 것만 | 폰 화면은 판 · 도구 4개 · 숫자판만 |
| [TheSunCat/Sudoku](https://github.com/TheSunCat/Sudoku) | GPL-3.0 | 같은 숫자 강조, 매끄러운 움직임, 난이도별 최고 | 같은 숫자는 색과 테두리로, 메모 속 같은 숫자는 밑줄로 |

## 3. 글 · 연구 (검색 결과의 요약으로만 봄)
아래는 이 작업 환경에서 원문이 열리지 않아 **검색 결과에 나온 요약만** 읽었습니다. 숫자를 인용할 때는 원문을 다시 확인해야 합니다.

- 조작: [터치 스도쿠 입력 방식 연구(HCII 2020)](https://www.springerpflege.de/chapter/10.1007/978-3-030-49282-3_15) — 칸을 먼저 고르는 방식이 빠르고 더 좋아한다. [sudoku9x9 설명서](https://www.sudoku9x9.com/manual/) — 두 방식을 모두 준다.
  → 기본은 칸 먼저, 한 번 눌러 숫자 먼저로 바꿈.
- 난이도: [Pelánek, 스도쿠 난이도 평가](https://arxiv.org/abs/1403.7373) — 한 걸음의 어려움과, 걸음끼리 얼마나 매여 있는지(한 번에 보이는 칸이 적은지) 두 가지가 중요하다.
  → 방법의 어려움과 함께 "지금 풀 수 있는 칸이 적은 순간"을 세어 난이도를 다시 나눔.
- 가르치는 힌트: [Good Sudoku 리뷰](https://www.vice.com/en/article/good-sudoku-is-making-me-good-at-sudoku) — 까닭을 알려 주면 실력이 는다. 도구가 늘 켜져 있으면 배움을 막는다는 비판도 있다.
  → 설명은 한 판 3번, 단어를 맞혔을 때만. 메모 자동 채우기는 설정 안쪽에.
- 손맛: [퍼즐 게임의 피드백 연구](https://arxiv.org/pdf/2011.09201), [게임 연출 글](https://gamedeveloper.com/design/squeezing-more-juice-out-of-your-game-design-) — 퍼즐에도 반응이 필요하지만 지나치면 생각을 방해한다.
  → 푸는 동안은 0.2 ~ 0.5초로 짧게, 큰 연출은 다 풀었을 때 한 번만.
- 연속 기록: [Smashing Magazine](https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/), [Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs) — 끊김을 탓하면 그만두게 된다.
  → 끊겨도 경고하지 않고 도장은 남긴다. 연속 기록에 코인을 걸지 않는다.
- 접근성: [LogRocket](https://blog.logrocket.com/build-rich-accessible-javascript-interfaces) — 판은 grid 역할, 탭 한 번에 들어가 방향키로 이동, 글자 대비 4.5:1, 색만으로 알리지 않기.
- 대칭: [Clarity Media](https://www.clarity-media.co.uk/puzzleblog/sudoku-and-symmetry) — 처음 숫자를 마주 보는 짝으로 지우면 모양이 정돈된다. → 모든 문제를 점대칭으로.
- 초등 지도: [교실에서 스도쿠](https://sudokupulse.pages.dev/articles/sudoku-in-the-classroom) — 숫자 하나를 정해 훑는 법부터. → 연습판과 "숫자 먼저"에 반영.

## 4. 우리만의 것
- **다 풀면 판이 뒤집혀 내 펫 그림이 된다.** 마지막으로 채운 칸에서 물결처럼 번지고, 그 그림이 결과 카드의 액자로 들어간다.
- 펫이 옆에서 상황을 말해 준다(어느 줄에 같은 숫자가 있는지, 상자를 몇 개 채웠는지).
- 숫자마다 음 높이가 달라서 채우는 순서가 짧은 가락이 된다.
- 힌트에서 만난 영어 단어를 결과에서 다시 본다.
- 이번 달 달력에 펫 도장이 찍힌다.

## 5. 일부러 하지 않은 것
- 틀린 횟수 제한 · 목숨 · 광고 보고 이어 하기: 생각할 시간을 빼앗는다.
- 넣을 때마다 맞고 틀림을 알려 주기: 답을 화면에 보내야 하고, 찍어서 풀게 된다. 겹침만 보여 주고, 힌트를 맞혔을 때만 잘못 둔 칸을 알려 준다.
- 연속 기록 보상 · 새 화폐.
