# 좀비 섬 이미지 시안

새 게임 「좀비 섬」을 만들기 전에 그린 시안 네 장. 결과 그림은 `tools/blender/ref/zombie/`.
캐릭터는 게임 모델(`public/clay/clay.js`)을 그대로 내보낸 것이고, 무대는 `tools/blender/stage/kit.py` 부품으로 만듦 → 게임도 같은 모양으로 만들 수 있음.

1. 캐릭터 내보내기: `PORT=3581 node server.js` 를 켜고 `GLTF=<GLTFExporter.js> node tools/sian/zombie/export.js 3581 <작업 폴더>`
2. 굽기(bpy 4.2, 1920px 한 장에 코어 하나로 약 15분): `STAGE_WORK=<작업 폴더> TH=1 python tools/sian/zombie/scene.py chase 1920 26` (chase·last·turn, 폰은 `pa`·`pb` 860, 지도는 `map` 640)
   - `kit.py` 는 `<작업 폴더>/glb` 가 이미 있으면 마스코트 모델을 풀지 않음. 글꼴 `ss.ttf` 는 없으면 알아서 만듦
3. 점수판 얼굴: `out/last.png`·`out/chase.png` 에서 얼굴만 잘라 `out/face_h.png`(토끼)·`face_z.png`(곰)·`face_p.png`(돼지)
4. 글자·버튼 얹기: `node tools/sian/zombie/shot.js <작업 폴더>/out <저장 폴더> chase last turn phone`

- 큰 장면은 물건을 하나씩 넣으면 부품을 만들 때마다 장면 전체를 다시 계산해 아주 느림(100초 넘음). `scene.py` 의 `_Later` 처럼 다 만든 뒤 한꺼번에 넣으면 4초.
- 연두 젤리 재질은 `jelly()`, 방울 방패는 `glass()`, 변신(아래부터 차오름)은 `turn()` 의 높이 섞기.
