# 디자인 ② 학습 첫 화면 시안 (v13.270.0 기준)
- `compare.webp`: 전 · A(펫 카드) · B(오늘의 길) 비교 그림.
- `study-mock.js` · `study-mock.css`: 시안. 이미 받아 둔 데이터만 쓰고 새 서버 요청은 없다. 움직임은 transform · opacity만 쓴다.
- `run.mjs`: 진짜 앱을 로컬(테스트 데이터 · 임시 DB)로 띄우고 학습 첫 화면만 시안으로 바꿔 찍는다. 앱 코드는 바꾸지 않는다.
  - 먼저 `npm run build:assets`, 그다음 `node docs/design/02-study/run.mjs --v before,a,b --size 390x844,360x640 --out 폴더`
  - 큰 버튼이 실제로 열리는지: `--tap`(한 번에 안 하나씩)
- 앱에 넣을 때 볼 것: 앱 설치 안내(`pwa-install-hint`)가 큰 버튼을 가리지 않게 한다.
