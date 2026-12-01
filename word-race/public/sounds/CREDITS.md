# 효과음 출처 (모두 CC0 1.0 · 퍼블릭 도메인)

모든 파일은 CC0 1.0 Universal(https://creativecommons.org/publicdomain/zero/1.0/)이라
상업적 이용·수정·재배포가 자유롭고 출처 표기 의무가 없습니다. 아래 표는 기록용입니다.
각 파일은 원본을 잘라(trim) 모노 44.1 kHz로 바꾸고, 소리 크기를 맞추고(피크 약 -3 dBFS),
끝을 페이드아웃한 뒤 MP3(LAME VBR q4)로 저장했습니다.

| 파일 | 원본 파일 | 만든 사람 / 묶음 | 가져온 곳 (CC0 확인) | 가공 |
| --- | --- | --- | --- | --- |
| join.mp3 | `pop1.ogg` | cogitollc, "Pop sounds" (OpenGameArt) | github.com/zuujis-cc0/opengameart-sound-effect-8 (`pop-sounds/pop1.ogg`, 원래 opengameart.org/content/pop-sounds) | 앞 무음 제거 |
| pop.mp3 | `pop7.ogg` | cogitollc, "Pop sounds" (OpenGameArt) | 위와 같음 (`pop-sounds/pop7.ogg`) | 앞 무음 제거, -3 dB |
| tick.mp3 | `tick_002` | Kenney, "Interface Sounds" 1.0 | github.com/Calinou/kenney-interface-sounds (LICENSE.txt: CC0) · zuujis-cc0/opengameart-kenney-sound-effect | 그대로 |
| tock.mp3 | `drop_002` | Kenney, "Interface Sounds" 1.0 | 위와 같음 | 그대로 |
| correct.mp3 | `jingles_STEEL10.ogg` | Kenney, "Music Jingles" (스틸드럼) | github.com/Boyquotes/kenney-music-jingles-for-godot (LICENSE: CC0) · zuujis-cc0/opengameart-kenney-sound-effect (SHA-256 동일 확인) | 끝 무음 제거 |
| wrong.mp3 | `boing.flac` | Aeva, "BOING!" (OpenGameArt) | github.com/zuujis-cc0/opengameart-sound-effect-8 (`boing/boing.flac`, 원래 opengameart.org/content/boing) | 앞 1.15초만, 0.45초 페이드 |
| reveal.mp3 | `shimmer-medium-bright.wav` | Wyzowl "SFX Kit" | github.com/wyzowl/sfx-kit (LICENSE: CC0) — 코드로 합성해 사람이 듣고 고른 소리 | 끝 페이드 |
| whoosh.mp3 | `whoosh2_0.wav` | pyranostudios, "Air whoosh" (OpenGameArt, 녹음) | github.com/zuujis-cc0/opengameart-sound-effect-3 (`air-whoosh/whoosh2_0.wav`, 원래 opengameart.org/content/air-whoosh) | 0.95–1.75초 구간 1회분 |
| crown.mp3 | `Chime_LevelUp.mp3` | MouseBYTE, "Chimey UI Sounds" (OpenGameArt) | github.com/zuujis-cc0/opengameart-sound-effect-3 (`chimey-ui-sounds/…`, 원래 opengameart.org/content/chimey-ui-sounds) | 앞 무음 제거, 1.5초 |
| item.mp3 | `Chime_Load.mp3` | MouseBYTE, "Chimey UI Sounds" (OpenGameArt) | 위와 같음 | 앞 무음 제거, 1.2초 |
| fanfare.mp3 | `fanfare_3.ogg` | fvcalderan, "Classic fanfare lick" (OpenGameArt) | github.com/zuujis-cc0/opengameart-sound-effect-3 (`classic-fanfare-lick/fanfare_3.ogg`, 원래 opengameart.org/content/classic-fanfare-lick) | 2.3초, 끝 페이드 |
| count.mp3 | `countdown.ogg` (첫 "삐") | kheetor, "Race Start Countdown" (OpenGameArt) | github.com/zuujis-cc0/opengameart-sound-effect-4 (`race-start-countdown/countdown.ogg`, 원래 opengameart.org/content/race-start-countdown) | 0–0.62초 |
| go.mp3 | `countdown.ogg` (마지막 높은 "삐—") | 위와 같음 | 위와 같음 | 3.0–4.3초 |
| drum.mp3 | `drum_snare_hard`, `drum_cymbal_hard`, `drum_heavy_kick` | 스네어·심벌: menegass (freesound 100058, 100056), 킥: Zajo (freesound 4832) — Sonic Pi 샘플(CC0) | github.com/Gradigang-Solutions/kringel-samples (`SonicPiAcoustic/sd·cr·bd.flac`, LICENSE: CC0) | 실제 드럼 샘플로 두구두구 롤(2.05초, 점점 크게) + 심벌·킥 마무리를 새로 짬 |

## 확인한 라이선스 파일

- Kenney 묶음: 원본 `License.txt` — "License (Creative Commons Zero, CC0) … free to use in personal, educational and commercial projects"
- zuujis-cc0 저장소: `LICENSE` = CC0 1.0 전문, README — "OpenGameArt entries licensed CC0 … CC0 is the one that applies here"
- wyzowl/sfx-kit: `LICENSE` = CC0 1.0 전문
- Gradigang-Solutions/kringel-samples: `LICENSE` = CC0 1.0 전문 (Sonic Pi 샘플은 "placed in the public domain via the Creative Commons 0 License")

참고: facebookincubator/Meta-open-sound 의 효과음(Oculus Audio Pack)은 **CC BY 4.0**(출처 표기 필수)이라 쓰지 않았습니다.
배경음(lobby / question / podium)은 sfx.js 안에서 WebAudio로 합성합니다(파일 없음).
