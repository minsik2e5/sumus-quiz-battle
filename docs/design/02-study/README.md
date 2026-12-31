# 디자인 ② 학습 첫 화면
- `compare.webp`: 처음 시안 비교 그림(전 · A 펫 카드 · B 오늘의 길).
- 시안은 v13.273.0에서 앱 코드가 되었다: `public/modules/looks/study-*.js`, `public/study-look*.css`.
- `run.mjs`: 로컬 앱(테스트 데이터 · 임시 DB)에서 세 화면을 학생별로 찍는다. 먼저 `npm run build:assets`.
  - `node docs/design/02-study/run.mjs --v before,a,b --size 390x844,360x640 --out 폴더`, 큰 버튼을 눌러 보려면 `--tap`(한 번에 안 하나씩)
