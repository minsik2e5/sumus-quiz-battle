# 고화질 무대 굽기 (블렌더 Cycles)

사용자가 고른 새 무대 시안 = `tools/blender/ref/stage/*.jpg`. 그 그림을 만든 코드가 여기 있다.

- `kit.py` — 재질(clay·wood·sand_mat), 도형(ball·cyl·box·torus·tube·poly), 자연물(palm·bush·flower·rock·cloud·shell·starfish·far_isle), 바다 `sea(shores=...)`, 섬 `island`, 장식(flag·bunting·bulbs·balloon), 캐릭터 `animal(이름, x, y, 크기, 회전, z, 표정)`, 카메라 `look`, 하늘·해 `sky`·`sun`, `render`
- `scenes.py` — 게임별 장면 함수. 시안이라 캐릭터·공·줄까지 들어 있고, 카메라가 실제 게임 화면과 다르다
- `models.tar.xz` — 게임 캐릭터·마스코트 GLB (처음 실행할 때 `.work/` 에 풀림, git 에 안 올림)

준비: `python3.11 -m venv` 또는 uv 로 만든 환경에 `pip install bpy==4.2.0 fonttools brotli` (시스템 블렌더 4.0 은 노이즈 제거가 없음)
미리보기: `TH=2 python scenes.py bk 640 8` (1분 안쪽) · 확정: 1920×1080, 샘플 32 이상, 백그라운드로

## 게임에 넣을 때
1. 구운 그림에는 **움직이지 않는 것만** 넣는다. 캐릭터·공·줄·점수판·신호등 불빛처럼 바뀌는 것은 지금처럼 실시간으로 그린다
2. 카메라는 시안이 아니라 **게임의 좌표 계산(투영)에 맞춘다**. 바닥 선·골대·트랙·칸이 게임 판정 위치와 1~2px 안에서 맞아야 한다
3. 화면 비율이 달라도 잘리지 않게: 게임에 필요한 부분은 가운데 두고 바깥은 넉넉히 굽는다. 바다·하늘과 섬·무대를 나눠 구워도 된다
4. 저장은 `public/img/baked/<게임>/<조각>.webp` (한 장 300KB 안쪽), 화면에서는 `public/clay/baked.js` 의 `BAKED.get()`·`BAKED.cover()`. 그림이 없거나 `?bake=0` 이면 지금 배경이 그대로 나와야 한다
5. 빛 방향·바다색은 시안과 같게: 해 `sun((-5,-5,8))` 왼쪽 앞 위, 바다 `#8ff0e0 → #3cc9d6 → #2aa3d8`. 실시간 캐릭터의 그림자 방향도 여기에 맞춘다

## 게임별 굽기
- 땅따먹기: `python ld_bake.py bg 2592 36` · `python ld_bake.py atlas 100 28` → `python ld_pack.py 2592 96 86` (조각 표가 바뀌면 출력된 값을 ld-host.html `BK.A` 에 붙임). 미리보기는 `bg 960 8`
- 줄다리기: `python tw_bake.py bg 2592 36` · `python tw_bake.py atlas 120 48` → `python tw_pack.py 2592 80`. 원근 카메라 값(F·DC·HC·PITCH)은 tw-host.html `BK` 와 같아야 함(3D 캐릭터 카메라도 이 값). 미리보기는 `bg 960 8`
- 바나나킥: `python bake_bk.py stage 2400 40` · `goal 2400 40` · `post 2400 40` · `fans 230 40` → `python bake_bk.py pack`. 미리보기는 `stage 640 8`. 차는 선수 네 명은 아래 「마스코트」
- 시상식: `cer_bake.py bg|arch 2048 48` · `cer_bake.py bits 2.2 40` → `cer_pack.py <PNG 폴더>` → `public/img/baked/cer/{bg,arch,bits}.webp`. 불꽃은 bg 와 arch 사이에 실시간으로 그림. 조각 자리(BITS)·등불 자리(LAMPS)는 `public/ceremony.js` 와 같아야 함
- 의자 뺏기·눈치게임·반응속도: `python bake_ch_nc_rx.py <조각> <배율> <샘플>`(미리보기 `ch.stage .4 6`, 확정 `ch.stage 1 36`) → `python bake_ch_nc_rx.py webp <조각> 80 64`(뒤 숫자 = 투명도 품질. 무대처럼 물가가 서서히 사라지는 조각은 64 여야 300KB 안쪽). 카메라 값은 `public/clay/bakecam.js` 를 쓰는 화면의 `CAM` 과 같아야 함
- 줄넘기: `python bake_jr.py sky 2400 32` · `deck 2400 36` · `lamps 200 48` → `python bake_jr.py pack`. 미리보기는 `deck 640 8`
- 마스코트(문어·꽃게·거북·복어): 모양은 `public/clay/mascots3d.js` 한곳. `STAGE_WORK=<작업 폴더> node tools/bake-mascots.js`(자세별 모양 꺼내기) → 같은 폴더로 `python bake_mascots.py jr|mg|bk|bk-back 28 [몇번째::몇]`(몸과 그림자를 따로, 네 개로 나눠 동시에) → `python bake_mascots.py pack 76` → `public/img/baked/<게임>/mascots[-back].webp` + `public/clay/mascot.js` 의 `SHEETS` 표. 게임이 부르는 자세(jr-host.html `JRP` · mg-host.html `OCTO`·`CRAB` · `bk-host-art.js poseOf`)를 바꾸거나 더하면 bake-mascots.js `JOBS` 도 같이(맨 뒤에 더해야 예전 PNG 번호가 안 밀림. 바나나킥 돌아서는 각도 3장은 `bk-host-art.js turnPose`)(표에 없는 자세는 예전 실시간 그림으로 나옴). 줄넘기 줄 돌리는 팔은 손 높이 9장이고 기준점이 줄 끝이라 어긋나지 않음. 예전 `bake-bk-strikers.js`·`bk/strikers.webp` 는 이제 안 씀
- 두 게임 폰 장면: `python bake_jr.py phone 1320 36` · `mates 340 36`, `python bake_bk.py pground 1400 24` · `pback 1600 32` → 각각 `pack`
- 그림 맞히기: `dr_bake.py bg 2048 40` · `easel 1600 32` · `bits 1.5 24` → `dr_pack.py <PNG 폴더>` → `public/img/baked/dr/{bg,easel,bits}.webp`. easel 이 출력하는 PAPER·LEG 와 pack 의 RECT 는 dr-host.html `EASEL`·`BITS` 와 같아야 함. 그림 칸 크기는 화면이 정하고 이젤이 거기에 맞춰짐
