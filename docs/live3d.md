# 실시간 3D 캐릭터 무대 (LIVE3D) — 선생님 화면용

학생 캐릭터를 2D 그림(AV.draw) 대신 **실시간 3D**(three.js)로 그린다. 게임 규칙·서버·자리 계산은 그대로 두고, **그리는 층만** 바꾼다.

## 층 구조 (아래 → 위)
1. 게임 캔버스(`#cv` 등): 배경(구운 3D 그림 `BACKDROP` 또는 2D), 캐릭터 **뒤**에 있어야 하는 것
2. LIVE3D GL 캔버스(투명): 3D 캐릭터 + 바닥 그림자 (게임 캔버스 바로 뒤에 자동으로 끼움)
3. LIVE3D 위 2D 캔버스(`oc`): 캐릭터 **앞**에 있어야 하는 것 — 이름표·말풍선·효과·앞쪽 소품·글자
4. HUD / 대기실 / 버튼 (DOM, z-index 그대로)

## 쓰는 법
```html
<script src="/clay/live3d.js"></script>   <!-- backdrop.js 다음 -->
```
```js
const cv = $('#cv'), ctx0 = cv.getContext('2d');
let ctx = ctx0;   // 캐릭터 위에 그릴 때는 ctx 를 oc 로 잠깐 바꿔 끼우면 기존 그리기 함수를 그대로 쓸 수 있다
LIVE3D.init({
  kind: 'jr', under: cv,
  // 구운 배경(bd-*.js / backdrop3d.js)과 **같은 카메라**. H3 = backdrop3d.js 의 도구(orthoCam, zAt, T ...), P = begin 에 준 값
  camera: (H3, w, h, P) => H3.orthoCam(w, h, P.s0, P.gy, 30 * Math.PI / 180),
  light: 'day',   // 시안과 같은 빛 묶음(clay/looks.js): 'day' | 'sunset' | 'night', 해 방향만 다르면 { look: 'day', dir: [x, y, z] }. 그림 캐릭터 색도 같이 바뀜
                  // (예전 방식: 함수 (L) => { L.sun / L.rim / L.hemi } — 구운 배경이 없을 때만)
  shadow: { opacity: .26, y: 0, color: '#3a1a10', contact: .5 },   // 선택: 그림자 진하기, 바닥 높이, 색, 발밑 그늘 진하기. opacity 0 = 바닥 그림자를 게임이 직접 그림(시상식)
});

function render() {
  // ... 배경, 캐릭터 뒤 것들 (ctx0)
  const oc = LIVE3D.begin(W, H, DPR, { s0: Lg.s0, gy: Lg.groundY });   // 카메라 값이 바뀌면 카메라를 다시 만듦
  if (oc) { oc.setTransform(ctx.getTransform()); ctx = oc; }          // 흔들림 등 변환도 같이
  for (const e of 학생들) {
    if (LIVE3D.put(e.id, info.av, { x, y, s, lift, face, mood, rot })) continue;   // 3D 로 그렸음
    AV.draw(ctx, ...);   // 아직 3D 준비 전이거나 3D 꺼짐 → 예전처럼
  }
  // ... 이름표·효과 (ctx = oc 이면 3D 위에)
  if (oc) { LIVE3D.end(); ctx = ctx0; }
}
```

### `put(id, av, o)`
| 값 | 뜻 |
|---|---|
| `x, y` | 발 자리 (화면 px). 바닥(y=0) 위 점으로 바꿔 놓는다 |
| `s` | 2D 때의 크기 (AV.draw 높이 ≈ `s·2.1`). 3D 도 같은 크기로 보이게 맞춘다 (`k` 로 미세 조정, 기본 .86) |
| `lift` | 발이 뜬 높이 (px). 점프·떨어지기 |
| `face` | -1 / 1 바라보는 쪽 (살짝 돌림), 0 정면. `yaw` 로 직접 방향(라디안) |
| `mood` | `idle` `happy` `wow` `sad` `sleep` |
| `rot` | 화면에서 기울기(라디안, 시계방향 +) — 넘어짐·떨어짐 |
| `hide` | 잠깐 숨김 (깜빡임) |
| `ghost` | 흐리게 (true = 40%, 숫자 = 불투명도) — 탈락·연결 끊김 |
| `still` | 걷기 동작 끔 (자리가 움직여도 발 안 구름) |
| `speed` | 걷기 빠르기 직접 지정 (없으면 자리 변화로 자동: 0 서기, ~1.2 걷기, 2.5+ 뛰기) |
| `tilt` | 카메라 쪽으로 젖히는 정도 (기본 .85) |
| `pitch` | 몸 앞뒤 기울기 (라디안, + 앞으로 · − 뒤로 젖힘). 몸 방향(yaw)을 따라감 — 줄다리기 당기기 |
| `k` | 크기 미세 조정 (기본 .86, `init({ k })` 로 게임 전체 기본값) |

- 처음 `put` 하면 캐릭터를 만들기 시작한다(한 프레임 12ms 까지). 만드는 동안 미리 구운 임시 그림(`img/baked/av/`)이 있으면 `false` 를 돌려줘 2D 로 그리고, 없으면 `true`(아무것도 안 그림). 만들기에 실패한 캐릭터도 `false` → 2D.
- 대기실에서 `LIVE3D.warm(id, av)` 로 미리 만들어 두면 좋다.
- 그 프레임에 `put` 안 한 캐릭터는 자동으로 숨김, 20초 지나면 정리.
- 걷기·점프 움직임(`clay/motion.js`)과 조각 합치기(`clay/live.js`)는 자동.

## 꺼짐·화질
- 자동 화질: 1초에 42장보다 느리면 그림 배율·그림자를 단계적으로 낮춤. 가장 낮은 단계에서도 22장보다 느리면 3D 를 끄고(`LIVE3D.on = false`) 2D 로 돌아감.
- 주소 `?live=0` 끔 · `?live=1` 휴대폰에서도 켬 · `?live=force` 느려도 안 끔(시험용). `localStorage['sumus-live3d']` 도 같은 값.
- 휴대폰(pointer: coarse)은 기본 꺼짐.
- `?bg=2d` 이면 3D 캐릭터도 꺼짐.

## 카메라 맞추기
- 구운 배경이 있는 게임: 그 장면 파일(bd-*.js)이 쓰는 카메라를 그대로 함수로 빼서 쓴다 (배경과 캐릭터가 같은 원근).
- 배경이 2D 인 게임: 그 화면의 바닥 원근에 맞는 카메라를 만든다. 보통 `H3.orthoCam(w, h, 1칸px, 바닥y, 내려다보는각)` 하나면 된다(정사영이라 깊이에 따라 크기가 안 바뀜 = 2D 화면과 같음).
- 캐릭터가 바닥에 서 있지 않은 화면(퀴즈 카드 위 등)도 `x, y` = 발 자리로 주면 된다.

## 파일
- `public/clay/live3d.js` — 불러오기 (classic, `window.LIVE3D`)
- `public/clay/live3d-core.js` — 실제 무대 (ES module)
- `public/clay/motion.js` — 걷기·뛰기·점프 움직임
- `public/clay/live.js` — 조각 합치기(그리기 수 줄이기)
- `public/stage-test.html` — 성능 시험 페이지
