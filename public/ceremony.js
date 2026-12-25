/* ═══════════════════════════════════════════════════════════════════════════
   SUMUS ISLAND — 시상식 (공용)                                   /ceremony.js
   선생님 화면(프로젝터) 전용. 외부 라이브러리·이미지 없음. canvas + DOM.
   캐릭터는 /common.js 의 IQ.drawChar 를 사용(없으면 간단한 대체 그림).

   CEREMONY.show({
     title:    '휘슬! 최고 점수는…',          // 큰 제목
     subtitle: '홍길동 · 13,300점',            // 작은 설명 (선택)
     badge:    'PART 4 · 바나나킥',            // 제목 위 작은 알약 (선택)
     ranking: [                                // 이미 정렬됨 (0번 = 1등). 0~60명 이상
       { id, name, color,                      // color: '#rrggbb'
         main:  '13,300점',                    // 크게 보일 값
         stats: ['선방 71', 'WOW 62'],         // 작은 칩 (시상대에는 앞의 3개, 표에는 전부) — 잘리지 않고 줄바꿈
         tag:   '생존',                        // 선택: 이름 옆 작은 표시
         tagColor: '#1fb36b',                  // 선택 (없으면 '탈락/실패/못' 이 들어가면 빨강, 아니면 초록)
         rank:  4 },                           // 선택: 표시할 순위 (기본: 순서+1)
     ],
     podium:   3,          // 선택: 시상대에 올릴 인원 (기본 min(3, 인원)). 0 이면 시상대 없이 표만
     buttons:  [{ label: '한 판 더', primary: true, onClick() {} }],   // 아래 고정 막대
     sound:    true,       // 효과음 (WebAudio 합성)
     muted:    () => false,// 페이지의 음소거 상태 (매 프레임 확인)
     instant:  false,      // true: 연출 없이 최종 화면으로 바로 (새로고침으로 들어온 경우 등)
     delay:    0,          // 연출 시작 전 대기(ms) — 예: 종료 휘슬이 끝날 때까지
     parent:   document.body, // 붙일 곳 (요소 또는 선택자)
     zIndex:   40,         // 오버레이 z-index. #gameSwitch 막대(와 above 의 요소)는 그 위로 올려 줌
     above:    ['#hudR'],  // 선택: 오버레이 위로 올릴 요소 선택자
     charOpts: { glove: '#c8ff3c' },          // 선택: IQ.drawChar 에 더할 옵션
     drawCharacter: (ctx, x, y, size, entry, t, pose, face, opts) => {}, // 선택: 캐릭터 직접 그리기
                           //   (x,y)=발, pose: 'idle' | 'cheer' | 'clap', opts: { seed, arms, ...charOpts }
   });
   CEREMONY.hide();        // 지우기 (rAF·리스너·소리 정리)
   CEREMONY.skip();        // 연출 건너뛰고 최종 화면 (클릭 / Space / Enter 도 같음)
   CEREMONY.seek(sec, freeze); // (디버그) 연출 시각으로 이동 (freeze=true 면 그 시각에 멈춤)
   CEREMONY.tick(sec);     // (디버그) rAF 가 멈춘 숨은 탭에서 sec 초 진행 + 한 프레임
   CEREMONY.showing        // 보이는 중이면 true

   순서: 두구두구 → 3등(동) → 2등(은) → 두구두구 → 1등(금, 왕관·폭죽·환호) → 나머지 순위표.
   순위표는 절대 '…'로 자르지 않음: 칸 수·글자 크기를 화면에 맞추고, 그래도 넘치면 자동으로 쪽을 넘김.
   무대: 구운 그림 /img/baked/cer/{bg,arch,bits}.webp (tools/blender/stage/cer_bake.py) — 하늘·바다·모래 → 불꽃놀이(실시간) → 풍선 아치 → 시상대 → 캐릭터.
         그림이 없거나 ?bake=0 이면 3D 점토 배경(bd-cer.js), 그것도 없으면 2D 무대.
   ═══════════════════════════════════════════════════════════════════════════ */
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const ease = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const easeOut = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rnd = Math.random;
  const okColor = (c) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#7dd3fc';
  const MET = {
    1: { name: 'gold', c: ['#fff4b8', '#f6cf55', '#d39b16', '#8c5c00'], top: '#ffe98a', txt: '#7a4d00', ink: '#d97a00', lip: '#c98312', plate: '#f7cd4f', glow: 'rgba(255,205,80,' },
    2: { name: 'silver', c: ['#ffffff', '#dfe6ef', '#a5b2c3', '#5f6d80'], top: '#f4f7fb', txt: '#4a5668', ink: '#2f74dc', lip: '#2c5fb8', plate: '#d6e0ec', glow: 'rgba(210,225,245,' },
    3: { name: 'bronze', c: ['#ffd9b5', '#e7a066', '#b0652e', '#6e3a14'], top: '#ffc79a', txt: '#5c2c0a', ink: '#e23f72', lip: '#b93263', plate: '#eba26b', glow: 'rgba(240,160,100,' },
  };
  const CANDY = { 1: '#FFC23C', 2: '#4FA3FF', 3: '#FF6286' }; // 3D 배경일 때 시상대 색 (사탕색)
  const CCOL = ['#ffd35c', '#ff7f9f', '#7fd0ff', '#7fe6b8', '#ffb35c', '#b99bff', '#ffffff', '#ff9cd0'];

  /* ── CSS ── */
  const RING = [.1, .055].flatMap((r, j) => Array.from({ length: j ? 8 : 16 }, (_, i) => { const a = i * Math.PI / (j ? 4 : 8); return `${(Math.cos(a) * r).toFixed(3)}em ${(Math.sin(a) * r + .012).toFixed(3)}em 0 #3a1f7a`; })).join(',');   // 도톰한 글자 테두리
  const CSS = `
.cer{position:fixed;inset:0;overflow:hidden;color:#fff;font-family:Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;user-select:none;-webkit-user-select:none;cursor:default;background:#06061a}
.cer *{box-sizing:border-box}
.cer canvas.cer-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.cer-head{position:absolute;top:0;text-align:center;pointer-events:none;padding-top:clamp(10px,2.2vh,26px)}
.cer-badge{display:inline-block;font-weight:900;font-size:clamp(12px,1.9vh,20px);letter-spacing:.06em;color:#ffe9a8;background:rgba(255,215,110,.12);border:1.5px solid rgba(255,215,110,.45);border-radius:999px;padding:.28em 1em;margin-bottom:.45vh}
.cer-title{display:inline-grid;font-weight:900;font-size:clamp(26px,6.3vh,76px);line-height:1.14;letter-spacing:-.02em;word-break:keep-all;overflow-wrap:anywhere;filter:drop-shadow(0 .07em .06em rgba(20,6,50,.45))}
.cer-title>*{grid-area:1/1}
.cer-title .ol{color:#3a1f7a;text-shadow:RING}
.cer-title .ol .cer-em{visibility:hidden}
.cer-title .fl{background:linear-gradient(180deg,#fff8d6 0%,#ffd75e 45%,#ffab2e 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.cer-sub{font-weight:800;font-size:clamp(14px,2.5vh,30px);color:#dfe6ff;margin-top:.5vh;word-break:keep-all;overflow-wrap:anywhere;text-shadow:0 2px 0 rgba(20,8,50,.55),0 0 10px rgba(20,8,50,.65)}
.cer-head.ns .cer-sub{display:none}
.cer-head.tell .cer-tt{animation:cerTell .55s cubic-bezier(.2,1.5,.4,1) both;transform-origin:20% 50%}
@keyframes cerTell{from{opacity:0;transform:scale(.7)}}
.cer-em{color:#fff;-webkit-text-fill-color:#fff}
.cer-head.anim{animation:cerHead .8s .15s cubic-bezier(.2,1.3,.4,1) both}
@keyframes cerHead{from{opacity:0;transform:translateY(-40px) scale(.9)}}
.cer-plate{position:absolute;text-align:center;color:#32265c;padding:.26em .5em .34em;border-radius:.5em;
  background:linear-gradient(180deg,#fffefa,#fff1dc);border:max(2px,.08em) solid #fff;
  box-shadow:0 .12em 0 var(--pd),0 .3em .7em rgba(50,16,70,.3);transform-origin:50% 60%;opacity:0;transform:scale(.4);
  transition:opacity .2s ease,transform .45s cubic-bezier(.2,1.7,.4,1);pointer-events:none}
.cer-st{position:absolute;left:-.98em;top:-1.12em;width:2em;height:2em;transform:rotate(-10deg)}
.cer-nl{display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;column-gap:.4em}
.cer-plate.r1 .cer-nl{flex-direction:column;align-items:center}
.cer-plate.r1 .cer-chips{font-size:max(12px,.385em)}
.cer-plate.on{opacity:1;transform:none}
.cer-pn{font-weight:900;font-size:1em;line-height:1.16;word-break:keep-all;overflow-wrap:anywhere}
.cer-pm{font-weight:900;font-size:1.22em;line-height:1.08;color:var(--pc);font-variant-numeric:tabular-nums;letter-spacing:-.01em;white-space:nowrap}
.cer-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:.28em;margin-top:.26em;font-size:max(12px,.44em)}
.cer-chips span{background:rgba(96,66,160,.13);border-radius:999px;padding:.16em .62em;font-weight:800;color:#5b4790;white-space:nowrap}
.cer-tag{display:inline-block;font-style:normal;font-weight:900;font-size:.52em;vertical-align:.25em;margin-left:.35em;padding:.12em .55em;border-radius:999px;background:var(--tc);color:#fff;white-space:nowrap}
.cer-tbl{position:absolute;opacity:0;transform:translateY(16px);transition:opacity .5s ease,transform .6s cubic-bezier(.2,1.2,.4,1);pointer-events:none}
.cer-tbl.on{opacity:1;transform:none}
.cer-tl{display:flex;align-items:center;gap:.6em;height:1.7em;font-weight:900;color:#c7d2f2;font-size:.82em;letter-spacing:.03em}
.cer-tl .ln{flex:1;height:1px;background:linear-gradient(90deg,rgba(255,255,255,.25),rgba(255,255,255,0))}
.cer-pg{display:flex;align-items:center;gap:.45em;color:#ffe08a}
.cer-pg i{display:block;width:.55em;height:.55em;border-radius:50%;background:rgba(255,255,255,.25)}
.cer-pg i.on{background:#ffd75e;box-shadow:0 0 .5em #ffd75e}
.cer-pbar{height:3px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden;width:4em}
.cer-pbar b{display:block;height:100%;width:0;background:#ffd75e}
.cer-pages{position:relative}
.cer-page{position:absolute;left:0;top:0;right:0;display:flex;justify-content:center;align-items:flex-start;transition:opacity .5s ease,transform .5s ease}
.cer-page.out{opacity:0;transform:translateX(-30px)}
.cer-page.pre{opacity:0;transform:translateX(30px)}
.cer-col{display:flex;flex-direction:column}
.cer-row{display:flex;flex-wrap:wrap;align-items:center;column-gap:.5em;row-gap:.22em;padding:.32em .65em .32em .38em;border-radius:.5em;background:linear-gradient(90deg,rgba(255,255,255,.1),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.08);line-height:1.15}
.cer-rk{flex:none;min-width:1.85em;height:1.55em;padding:0 .3em;border-radius:.45em;display:grid;place-items:center;font-weight:900;font-size:.9em;background:rgba(255,255,255,.12);color:#ffe08a;font-variant-numeric:tabular-nums}
.cer-dot{flex:none;width:.72em;height:.72em;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px rgba(255,255,255,.25)}
.cer-nm{flex:1 1 auto;min-width:0;font-weight:800;word-break:keep-all;overflow-wrap:anywhere}
.cer-nm .cer-tag{font-size:.66em;vertical-align:.12em}
.cer-mn{flex:none;font-weight:900;color:#ffd75e;font-variant-numeric:tabular-nums;white-space:nowrap}
.cer-ch{flex:0 1 auto;margin-left:auto;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.25em;font-size:.74em}
.cer-ch span{background:rgba(255,255,255,.1);border-radius:999px;padding:.12em .55em;font-weight:700;color:#d2dcef;white-space:nowrap}
.cer-tbl.slim .cer-ch,.cer-meas.slim .cer-ch{display:none}
.cer-tbl.slim .cer-row,.cer-meas.slim .cer-row{flex-wrap:nowrap;padding:.17em .6em .17em .3em}
.cer-row.in{animation:cerRow .45s cubic-bezier(.2,1.3,.4,1) both}
@keyframes cerRow{from{opacity:0;transform:translateY(12px) scale(.96)}}
.cer-meas{position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none}
.cer-empty{text-align:center;font-weight:800;color:#fff;font-size:clamp(18px,4.4vh,48px);padding-top:26vh;text-shadow:0 2px 0 rgba(42,18,96,.6),0 0 16px rgba(42,18,96,.8)}
.cer-tl:has(.lb:empty){visibility:hidden}
.cer-bar{position:absolute;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;padding:10px 16px clamp(10px,1.8vh,20px);
  background:linear-gradient(180deg,rgba(5,5,20,0),rgba(5,5,20,.75) 40%)}
.cer-btn{font:inherit;cursor:pointer;border:0;font-weight:900;font-size:clamp(15px,2.4vh,24px);padding:.6em 1.4em;border-radius:.7em;background:rgba(255,255,255,.92);color:#16233a;box-shadow:0 .2em 0 rgba(0,0,0,.4);white-space:nowrap}
.cer-btn:hover{filter:brightness(1.06)}
.cer-btn:active{transform:translateY(2px);box-shadow:0 .1em 0 rgba(0,0,0,.4)}
.cer-btn.primary{background:linear-gradient(180deg,#ffe07a,#f2b928);color:#3a2600}
.cer-static *{transition:none!important;animation:none!important}
.cer.bg3 .cer-row{background:linear-gradient(90deg,rgba(30,22,84,.86),rgba(30,22,84,.72));border-color:rgba(255,255,255,.16);box-shadow:0 .12em .4em rgba(20,10,50,.25)}
.cer.bg3 .cer-tl{color:#fff;text-shadow:0 1px 0 rgba(20,10,60,.7),0 0 8px rgba(20,10,60,.6)}
.cer.bg3 .cer-tl .ln{background:linear-gradient(90deg,rgba(255,255,255,.6),rgba(255,255,255,0))}
.cer.bg3 .cer-skip{color:rgba(255,255,255,.75);text-shadow:0 1px 2px rgba(30,10,60,.8)}
.cer.bk .cer-row{background:linear-gradient(90deg,rgba(38,26,100,.9),rgba(46,32,112,.8));border-color:rgba(190,170,255,.28)}
.cer.bk .cer-title,.cer.bk .cer-badge,.cer.bk .cer-rk,.cer.bk .cer-btn{font-family:Ssurround,Pretendard,sans-serif;font-weight:400}
.cer.bk .cer-badge{background:rgba(40,24,100,.72)}
.cer.bk .cer-bar{background:none}
.cer.bk .cer-btn{border-radius:14px;box-shadow:0 4px 0 #d8c8ee,0 10px 22px -8px rgba(30,10,60,.6)}
.cer.bk .cer-btn.primary{background:linear-gradient(180deg,#ffd76a,#ffbe35);color:#5b3b00;box-shadow:0 4px 0 #dd9a10,0 10px 22px -8px rgba(30,10,60,.6)}
.cer.bk .cer-skip{background:rgba(34,20,86,.72);color:#e9e0ff;border-radius:999px;padding:.35em 1em}
.cer.st{background:none}
.cer.st>:not(.cer-stop){visibility:hidden!important}
.cer-stop{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;transition:opacity .35s ease}
.cer-stop.go{opacity:0}
.cer-stop>*{position:absolute;inset:0;width:100%;height:100%}
.cer-stop .vg{background:radial-gradient(ellipse 62% 66% at 50% 52%,rgba(255,255,255,0) 30%,rgba(58,24,110,.34) 72%,rgba(58,24,110,.68) 100%),rgba(120,100,150,.12);animation:cerVg .2s ease both}
.cer-stop .ln{animation:cerLn .3s cubic-bezier(.2,.9,.3,1) both,cerLn2 .9s .3s linear both}
.cer-stop .wd{inset:auto;left:50%;top:48%;transform:translate(-50%,-50%);animation:cerWd .4s cubic-bezier(.2,1.7,.4,1) both,cerWd2 .5s .42s ease-in-out both}
.cer-stop .dk{background:#140a38;opacity:0;transition:opacity .15s linear}
.cer-stop.dim .dk{opacity:1}
@keyframes cerVg{from{opacity:0}}
@keyframes cerLn{from{opacity:0;transform:scale(1.35)}}
@keyframes cerLn2{to{transform:scale(1.05)}}
@keyframes cerWd{from{opacity:0;transform:translate(-50%,-50%) scale(2.3) rotate(6deg)}}
@keyframes cerWd2{50%{transform:translate(-50%,-50%) scale(1.035) rotate(-1deg)}}
html.cer-hold :not(.cer,.cer *){animation-play-state:paused!important}
.cer-bar{transition:opacity .35s ease}
.cer.run .cer-bar{opacity:0;pointer-events:none}
.cer-plate.dim{opacity:.62}
.cer-plate.off{opacity:0!important;transition:opacity .15s linear}
.cer-rb{height:1.75em;width:1.39em;margin:-.42em -.34em -.42em;flex:none}
.cer-n1{display:inline-block;max-width:none}
.cer-skip{position:absolute;left:16px;bottom:clamp(14px,2.2vh,24px);font-size:clamp(11px,1.6vh,15px);font-weight:800;color:rgba(255,255,255,.5);pointer-events:none;transition:opacity .4s}
`;
  let cssDone = false;
  function injectCss() { if (cssDone) return; cssDone = true; const st = document.createElement('style'); st.textContent = CSS.replace('RING', RING); document.head.appendChild(st); }

  /* ── 소리 ── */
  let AC = null, noiseBuf = null;
  function audio() {
    try {
      if (!AC) {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
      }
      if (AC.state === 'suspended') AC.resume().catch(() => {});
    } catch (e) { AC = null; }
    return AC;
  }
  const unlock = () => { if (AC && AC.state === 'suspended') AC.resume().catch(() => {}); };
  addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true);

  let S = null; // 현재 시상식 상태

  function bus() {
    if (!S || !S.o.sound) return null; const ac = audio(); if (!ac || ac.state !== 'running') return null;
    if (!S.bus) { S.bus = ac.createGain(); S.bus.gain.value = 0.9; S.bus.connect(ac.destination); }
    return S.bus;
  }
  function cutSound() { if (S && S.bus) { try { S.bus.gain.setValueAtTime(0, AC.currentTime); S.bus.disconnect(); } catch (e) {} S.bus = null; } }
  function tone(f, d, type, v, when, slide, out) {
    const b = out || bus(); if (!b) return; const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + (when || 0);
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    o.connect(g).connect(b); o.start(t0); o.stop(t0 + d + 0.03);
  }
  function noise(d, ftype, f0, f1, v, when, q, attack) {
    const b = bus(); if (!b) return; const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(), t0 = AC.currentTime + (when || 0);
    s.buffer = noiseBuf; s.loop = true; fl.type = ftype; fl.Q.value = q || 1; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + (attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    s.connect(fl).connect(g).connect(b); s.start(t0, rnd() * 0.5); s.stop(t0 + d + 0.03);
  }
  function brass(freqs, when, dur, vol) { // 금관 느낌: 톱니파 두 개 + 열리는 저역 필터
    const b = bus(); if (!b) return; const t0 = AC.currentTime + when;
    const fl = AC.createBiquadFilter(), g = AC.createGain(); fl.type = 'lowpass'; fl.Q.value = 1.5;
    fl.frequency.setValueAtTime(500, t0); fl.frequency.linearRampToValueAtTime(3200, t0 + 0.06); fl.frequency.exponentialRampToValueAtTime(1400, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.03); g.gain.setValueAtTime(vol * 0.8, t0 + Math.max(0.05, dur - 0.12)); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    fl.connect(g).connect(b);
    for (const f of freqs) for (const dt of [-4, 4]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(fl); o.start(t0); o.stop(t0 + dur + 0.05); }
  }
  const SND = {
    drum(dur) { // 스네어 롤 (점점 커짐) + 마지막 둥
      if (!bus()) return; const n = Math.floor(dur / 0.042);
      for (let i = 0; i < n; i++) { const u = i / n; noise(0.06, 'bandpass', 1900, 1500, 0.05 + u * 0.2, i * 0.042 + (i % 2) * 0.006, 0.8, 0.002); if (i % 6 === 0) tone(110 + u * 30, 0.12, 'sine', 0.06 + u * 0.1, i * 0.042, 70); }
    },
    land(rank) { // 따-단!
      if (!bus()) return;
      const ch = rank === 3 ? [392, 494, 587] : [440, 554, 659];
      noise(1.2, 'highpass', 6000, 3500, 0.12, 0, 0.6, 0.002);
      tone(90, 0.3, 'sine', 0.35, 0, 45);
      brass(ch.map(f => f * 0.75), 0, 0.14, 0.09); brass(ch, 0.16, 0.75, 0.11);
    },
    fanfare() {
      if (!bus()) return;
      const q = 0.13;
      [[523], [523], [523], [659, 784]].forEach((n, i) => brass(n, i * q, i === 3 ? 0.3 : 0.11, 0.1));
      brass([392, 523, 659, 1046], 4 * q + 0.12, 1.7, 0.13);
      for (let i = 0; i < 6; i++) tone(70, 0.25, 'sine', 0.3, 4 * q + 0.12 + i * 0.07, 50);
      noise(2, 'highpass', 7000, 3000, 0.16, 4 * q + 0.12, 0.5, 0.002);
      [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.5, 'sine', 0.05, 4 * q + 0.5 + i * 0.09));
    },
    cheer() {
      if (!bus()) return;
      noise(3.2, 'bandpass', 1300, 1700, 0.13, 0, 0.6, 0.45); noise(2.6, 'bandpass', 2800, 2300, 0.06, 0.1, 0.9, 0.4);
      for (let i = 0; i < 40; i++) noise(0.035, 'bandpass', 1500 + rnd() * 900, 1200, 0.07 + rnd() * 0.05, 0.1 + rnd() * 2.6, 1.2, 0.001);
      for (let i = 0; i < 4; i++) { const w = 0.3 + rnd() * 1.8; tone(1800 + rnd() * 500, 0.35, 'sine', 0.025, w, 2600 + rnd() * 400); }
    },
    pop() {
      if (!bus()) return;
      noise(0.45, 'lowpass', 900, 120, 0.22, 0, 0.7, 0.002); tone(80, 0.25, 'sine', 0.15, 0, 40);
      for (let i = 0; i < 7; i++) noise(0.03, 'highpass', 4000, 3000, 0.05, 0.15 + rnd() * 0.5, 1, 0.001);
    },
    stop() { // 그만! (짧은 호루라기 + 쿵)
      if (!bus()) return; tone(2350, 0.13, 'square', 0.05, 0, 2250); tone(2480, 0.34, 'square', 0.055, 0.17, 2300); noise(0.3, 'bandpass', 2600, 2400, 0.05, 0.17, 2, 0.01);
      tone(120, 0.4, 'sine', 0.45, 0, 42); noise(0.25, 'lowpass', 700, 120, 0.3, 0, 0.8, 0.002);
    },
    dark() { if (!bus()) return; tone(90, 0.5, 'sine', 0.35, 0, 38); noise(0.4, 'lowpass', 1200, 160, 0.16, 0, 0.8, 0.004); },   // 불 꺼짐 (덜컹)
    ding(i, when) { if (!bus()) return; [[784, 1175], [880, 1319], [1047, 1568]][i % 3].forEach((f, j) => { tone(f, 0.7, 'sine', 0.13, when + j * 0.07); tone(f * 2, 0.4, 'sine', 0.035, when + j * 0.07); }); noise(0.25, 'highpass', 5000, 3500, 0.05, when, 0.7, 0.002); },   // 특별상
    count(dur, end) { if (!bus()) return; const n = 14; for (let i = 0; i < n; i++) tone(520 + i * 38, 0.06, 'triangle', 0.09, 0.35 + dur * i / n); [659, 784, 1046, 1318].forEach((f, i) => tone(f, i === 3 ? 0.6 : 0.16, 'triangle', 0.13, end + i * 0.09)); },   // 리그 막대가 자라고 순위가 바뀜
    whoosh() { if (!bus()) return; noise(0.5, 'bandpass', 400, 2400, 0.07, 0, 1.4, 0.3); },
  };

  /* ── 3D 점토 배경 (/clay/backdrop.js → bd-cer.js) ──
     밤바다 해변 무대를 한 장 구워 bgCanvas() 대신 깐다. 시상대·캐릭터·꽃가루는 그대로 2D.
     시상식은 게임 끝에 갑자기 뜨므로, 페이지가 열리고 조금 뒤(·화면 크기가 바뀔 때) 미리 구워 둔다.
     BACKDROP 이 없거나(?bg=2d·굽는 중·실패) 그림이 없으면 예전 2D 무대. */
  const bgP = (W, H) => ({ hz: H * 0.5, shore: H * 0.585, gy: H * 1.3 }); // 수평선·모래 시작·세계 원점 (px). 원점은 화면 밖에 (GTAO 가 원점 둘레에 네모 얼룩을 만듦)
  function needBackdrop() { // 페이지에 backdrop.js 가 없으면 직접 붙인다 (HTML 을 고치지 않아도 되게)
    if (window.BACKDROP) return true;
    if (!document.querySelector('script[src*="/clay/backdrop.js"]')) { const sc = document.createElement('script'); sc.src = '/clay/backdrop.js'; document.head.appendChild(sc); }
    return false;
  }
  const viewW = () => Math.max(320, document.documentElement.clientWidth || innerWidth), viewH = () => Math.max(240, document.documentElement.clientHeight || innerHeight);
  const dprNow = () => Math.min(2, window.devicePixelRatio || 1);
  function bg3(W, H, D) { return needBackdrop() ? BACKDROP.get('cer', bgP(W, H), W, H, D) : null; }
  function prebake() { if (S) return; try { if (bkState() === 'no') bg3(viewW(), viewH(), dprNow()); } catch (e) { } }

  /* ── 구운 무대 그림 (블렌더, /clay/baked.js) ──
     bg = 하늘·달·바다·모래, arch = 풍선 아치·야자수·등불(투명), bits = 시상대·별·트로피·왕관·응원단 조각.
     셋이 다 준비돼야 쓴다. 꺼짐(?bake=0)·없음(8초 안에 안 옴)이면 'no' → 위의 3D 점토 배경. */
  const BK = { bg: null, arch: null, bits: null, ok: false };
  function bkState() { // 'ok' | 'wait' | 'no'
    if (BK.ok) return 'ok';
    const late = (k) => performance.now() - (BK[k] || (BK[k] = performance.now())) > 8000;   // 받기 시작한 때부터 잼 (안 그러면 받아 보지도 않고 '없음' → 발표 도중에 무거운 3D 배경을 만들게 됨)
    if (!window.BAKED) {
      if (!document.querySelector('script[src*="/clay/baked.js"]')) { const sc = document.createElement('script'); sc.src = '/clay/baked.js'; sc.onload = () => { if (!S) prebake(); else bkState(); }; document.head.appendChild(sc); }
      return late('js') ? 'no' : 'wait';
    }
    if (BAKED.off) return 'no';
    for (const n of ['bg', 'arch', 'bits']) BK[n] = BAKED.get('cer/' + n);
    if (BK.bg && BK.arch && BK.bits) { BK.ok = true; return 'ok'; }
    return late('img') ? 'no' : 'wait';
  }
  // bits.webp 안의 조각 자리 [x, y, w, h] (cer_pack.py 가 출력한 값)
  const BITS = {
    pod1: [2, 2, 588, 439], pod2: [594, 2, 588, 439], pod3: [1186, 2, 588, 439], star1: [2, 445, 205, 196], star2: [211, 445, 205, 196], star3: [420, 445, 205, 196],
    cup: [629, 445, 230, 228], crown: [863, 445, 271, 178], f_star: [1138, 445, 266, 266], f_seal: [1408, 445, 247, 218], f_fish: [2, 715, 289, 204], f_crab: [295, 715, 286, 177],
  };
  const bit = (g, n, x, y, w, h) => { const r = BITS[n]; g.drawImage(BK.bits, r[0], r[1], r[2], r[3], x, y, w, h); };
  const bitC = (g, n, cx, by, h) => { const r = BITS[n], w = h * r[2] / r[3]; bit(g, n, cx - w / 2, by - h, w, h); }; // 가운데 x, 아래 y, 높이
  const ARC = 0.355; // 풍선 아치의 둥근 윗부분은 이 높이 위 (옆 순위표는 이 아래에서 시작)
  const SAND = 0.735; // 이 높이(화면 비율) 아래면 시상대가 모래 위
  // 등불 자리 (그림 비율, cer_bake.py 의 LAMPS)
  const LAMPS = [[-0.0054, 0.3515, '#7fcaff'], [0.0352, 0.3669, '#ffc94f'], [0.0748, 0.3672, '#ff86ab'], [0.1136, 0.3528, '#7fcaff'], [0.1517, 0.3263, '#ffc94f'],
    [1.0054, 0.3515, '#7fcaff'], [0.9648, 0.3669, '#ffc94f'], [0.9252, 0.3672, '#ff86ab'], [0.8864, 0.3528, '#7fcaff'], [0.8483, 0.3263, '#ffc94f']];
  function bkRect(W, H) { // 그림을 화면에 덮는 자리. 옆으로 넓으면 위를 더 자르고, 좁으면 살짝(12%까지) 눌러서 아치가 덜 잘리게
    const A = BK.bg.naturalWidth / BK.bg.naturalHeight;
    if (W / H >= A) { const h = W / A; return { x: 0, y: (H - h) * 0.7, w: W, h }; }
    const w = Math.max(W, H * A * 0.88); return { x: (W - w) / 2, y: 0, w, h: H };
  }
  // 화면 크기로 미리 줄여 둔 층 (매 프레임 1:1 로 얹기만)
  function bkLayers() {
    if (S.bkL) return S.bkL;
    const r = bkRect(S.W, S.H), D = S.DPR, mk = (im, x, y, w, h, solid) => {
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * D)); c.height = Math.max(1, Math.round(h * D));
      const g = c.getContext('2d', { alpha: !solid }); g.imageSmoothingQuality = 'high'; g.setTransform(D, 0, 0, D, -x * D, -y * D); g.drawImage(im, r.x, r.y, r.w, r.h); return { c, x, y, w, h, g };
    };
    const bg = mk(BK.bg, 0, 0, S.W, S.H, true), fl = S.fin ? S.fin.floor : S.y1;
    if (fl < S.H * SAND) { // 좁은 화면: 시상대가 위쪽에 서면 모래를 거기까지 끌어올림
      const n = BK.bg.naturalHeight, w = BK.bg.naturalWidth, y = fl - S.H * 0.16; bg.g.drawImage(BK.bg, 0, n * 0.62, w, n * 0.38, 0, y, S.W, S.H - y);
    }
    const cut = r.y + r.h * 0.86; // 아치 층은 이 아래가 비어 있음
    const arch = mk(BK.arch, 0, 0, S.W, Math.min(S.H, cut));
    const all = document.createElement('canvas'); all.width = bg.c.width; all.height = bg.c.height; { const g = all.getContext('2d', { alpha: false }); g.drawImage(bg.c, 0, 0); g.drawImage(arch.c, 0, 0); } // 배경+아치 한 장 (평소에는 이것만)
    const m = document.createElement('canvas'); m.width = 160; m.height = 90; const mg = m.getContext('2d', { willReadFrequently: true }); mg.drawImage(arch.c, 0, 0, 160, 90 * arch.h / S.H); const md = mg.getImageData(0, 0, 160, 90).data;
    S.sky = S.stars.filter((q) => { const y = q.y * S.H; return y < r.y + r.h * 0.4 && md[(Math.min(89, (q.y * 90) | 0) * 160 + Math.min(159, (q.x * 160) | 0)) * 4 + 3] < 8; }); // 아치에 안 가리는 별만
    return (S.bkL = { bg, arch, all: { c: all, x: 0, y: 0, w: S.W, h: S.H }, r });
  }
  function fwBox() { // 지금 떠 있는 불꽃이 차지하는 자리 (그 안만 배경 → 불꽃 → 아치 순서로 다시 그림)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9; const H = S.H, add = (x, y, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); };
    for (const r of S.rockets) { add(r.x, r.y1, H * 0.02); add(r.x1, r.y1, H * (r.t > 0.7 ? 0.3 : 0.02)); }
    for (const p of S.sparks) add(p.x, p.y, p.R * 2.25);
    if (x1 < x0) return null;
    const D = S.DPR; return [Math.max(0, Math.floor(x0 * D)), Math.max(0, Math.floor(y0 * D)), Math.min(S.cv.width, Math.ceil(x1 * D)), Math.min(S.bkL.arch.c.height, Math.ceil(H * 0.78 * D))]; // [왼쪽, 위, 오른쪽, 아래]
  }
  const put = (g, L) => g.drawImage(L.c, L.x, L.y, L.w, L.h);

  /* 미리 그려 둔 빛 조각 (그라디언트를 매 프레임 만들지 않게) */
  const LT = {};
  const light = (k, w, h, fn) => LT[k] || (LT[k] = (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; })());
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const glowOf = (c) => light('g' + c, 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, rgba(c, 1)); r.addColorStop(0.25, rgba(c, 0.5)); r.addColorStop(0.6, rgba(c, 0.12)); r.addColorStop(1, rgba(c, 0)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const beamOf = (c) => light('b' + c, 128, 256, (g, w, h) => { // 위(좁음) → 아래(넓음), 가장자리는 흐리게
    const id = g.createImageData(w, h), n = parseInt(c.slice(1), 16);
    for (let y = 0; y < h; y++) { const v = y / h, hw = 0.1 + 0.4 * v, fa = Math.min(1, v * 5) * (1 - 0.62 * v) * (1 - Math.pow(v, 10));
      for (let x = 0; x < w; x++) { const u = Math.abs(x / w - 0.5) / hw, a = u >= 1 ? 0 : Math.pow(Math.cos(u * Math.PI / 2), 1.4) * fa, i = (y * w + x) * 4; id.data[i] = n >> 16; id.data[i + 1] = (n >> 8) & 255; id.data[i + 2] = n & 255; id.data[i + 3] = a * 255; } }
    g.putImageData(id, 0, 0); });
  const raysOf = () => light('rays', 1024, 1024, (g) => { // 1등 뒤 햇살: 18줄기, 화면 위 끝까지 (반지름 안에서 사라짐)
    g.translate(512, 512); g.fillStyle = 'rgb(255,226,158)';
    for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 512, -0.085, 0.085); g.closePath(); g.fill(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; const r = g.createRadialGradient(512, 512, 0, 512, 512, 512); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.3, 'rgba(0,0,0,.66)'); r.addColorStop(0.65, 'rgba(0,0,0,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 1024, 1024); });
  const holeOf = () => light('hole', 256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(16,8,58,0)'); r.addColorStop(0.1, 'rgba(16,8,58,.06)'); r.addColorStop(0.3, 'rgba(16,8,58,.72)'); r.addColorStop(0.55, 'rgba(16,8,58,1)'); r.addColorStop(1, 'rgba(16,8,58,1)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  // (x0, y0) 에서 (x1, y1) 로 비추는 조명. wid = 닿는 곳의 폭
  function beam(g, x0, y0, x1, y1, wid, c, a) {
    if (a <= 0.01) return; const d = Math.hypot(x1 - x0, y1 - y0);
    g.save(); g.globalAlpha *= a; g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); g.drawImage(beamOf(c), -wid * 0.62, 0, wid * 1.24, d * 1.04); g.restore();
  }
  const glow = (g, x, y, r, c, a, ry) => { g.globalAlpha = a; g.drawImage(glowOf(c), x - r, y - (ry || r), r * 2, (ry || r) * 2); };
  // 특별상 리본 그림(폰과 같이 씀). 페이지에 없으면 직접 붙임
  if (!window.AWARDS && !document.querySelector('script[src*="/awards.js"]')) { const sc = document.createElement('script'); sc.src = '/awards.js'; document.head.appendChild(sc); }
  // 학생이 들어올 때마다 뒷모습을 미리 (발표 때 맨 앞줄에 뒤돌아 앉음). 명단은 게임마다 'xx:roster' [{ id, av, … }]
  addEventListener('load', () => { try { if (typeof socket === 'undefined' || !socket.onAny) return; const seen = new Set();
    socket.onAny((ev, l) => { if (!/(^|:)roster$/.test(ev) || !Array.isArray(l) || !window.AV || S) return; for (const p of l) { if (!p || !p.av) continue; const k = JSON.stringify(p.av); if (seen.has(k)) continue; seen.add(k); AV.sprite(AV.of(p), 'back', false, false, 150 * dprNow(), 2); } }); } catch (e) { } });
  { // 미리 굽기: 첫 화면이 자리 잡은 뒤 (게임 화면 첫 그림과 겹치지 않게 조금 늦게)
    const go = () => setTimeout(() => { try { document.fonts.load('400 40px Ssurround', '그만!두구특별상리그점').catch(() => {}); if (!S) stopArt(viewW(), viewH()); } catch (e) { } needBackdrop(); setTimeout(prebake, 1500); setTimeout(() => { if (!S) live3d(); }, 4500); }, 2500); // 3D 캐릭터 무대도 미리 (굽기와 안 겹치게 더 늦게)
    if (document.readyState === 'complete') go(); else addEventListener('load', go);
    let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(prebake, 900); });
  }

  /* ── 실시간 3D 캐릭터 (시상대 위 수상자) ──
     게임 화면이 이미 window.LIVE3D 를 자기 캔버스·카메라로 써서(한 페이지에 하나뿐) 시상식은 따로 한 벌을 만든다:
     /clay/live3d-core.js 를 직접 import 해서 create(). 켜고 끄는 규칙(?live=0 · 휴대폰 · ?bg=2d · force)은 live3d.js 와 같게.
     GL 캔버스는 시상식이 뜰 때마다 새 .cer 안(배경 캔버스 바로 뒤)으로 옮겨 끼운다 → 위의 이름표·순위표(DOM)는 그대로 위.
     준비 전·꺼짐(put=false)이면 예전처럼 2D(IQ.drawChar). */
  const L3 = (() => {
    let q = new URLSearchParams(location.search).get('live');
    try { q = q || localStorage.getItem('sumus-live3d'); } catch (e) { }
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    const want = q === '1' || q === 'force' || (q !== '0' && !coarse && !/[?&]bg=2d/.test(location.search));
    return { want, force: q === 'force', core: null, pending: null, failed: false };
  })();
  // ※ bd-cer.js 의 카메라와 꼭 같아야 함 (u = H/10.5, 26° 내려다보는 정사영, 원점 = (W/2, P.gy)). 한쪽을 바꾸면 다른 쪽도.
  const cerCam = (H3, w, h, P) => H3.orthoCam(w, h, h / 10.5, P.gy, 26 * Math.PI / 180);
  function live3d() { // 준비됐으면 무대, 아니면 만들기 시작하고 null
    if (!L3.want || L3.failed) return null;
    if (L3.core) return L3.core.on ? L3.core : null;
    if (!L3.pending) {
      L3.pending = import('/clay/live3d-core.js').then((m) => {
        try {
          L3.core = m.create({
            kind: 'cer', under: document.createElement('canvas'),   // 아직 어디에도 안 붙임 (show 때 옮겨 끼움)
            camera: cerCam,
            light: 'night',   // 구운 밤바다 무대(tools/blender/stage/cer_bake.py)와 같은 빛 — looks.js
            shadow: { opacity: 0, color: '#4a1e48' },   // 바닥 그림자는 시상대 윗면에 직접 그림 (footShadow) — 무대 밖 하늘에 그림자가 떨어지지 않게
            ...(L3.force ? { auto: false, fallback: false } : {}),
          });
          L3.core.gl.style.display = 'none';
          if (S) attach3d();
        } catch (e) { L3.failed = true; console.warn('[CEREMONY] 3D 시작 실패', e); }
      }).catch((e) => { L3.failed = true; console.warn('[CEREMONY] 3D 불러오기 실패', e); });
    }
    return null;
  }
  function attach3d() { // 지금 시상식 화면 안으로 GL·위 캔버스를 옮기고, 수상자를 미리 만들어 둠
    const c = L3.core; if (!c || !S) return;
    S.cv.insertAdjacentElement('afterend', c.gl); c.gl.insertAdjacentElement('afterend', c.ov);
    if (c.on) c.gl.style.display = '';
    c.stats.frames = 0; c.stats.t0 = c.stats.last = performance.now(); c.stats.slow = c.stats.bad = 0; // 지난 시상식의 빠르기 기록은 버림
    if (!S.o.drawCharacter) S.podium.forEach((e, i) => c.warm(pid(e, i), e.av, { seed: hashId(e.id) }));
  }
  function detach3d() {
    const c = L3.core; if (!c) return;
    c.gl.style.display = 'none'; c.gl.remove(); c.ov.remove();
    for (const id of [...c.actors.keys()]) c.drop(id); // 다음 시상식은 다른 수상자 → 정리
  }
  const pid = (e, i) => 'cer:' + (e.id != null ? e.id : i);
  const hashId = (v) => { const s = String(v == null ? '' : v); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

  /* ── 게임 화면 멈추기 ──
     게임 화면의 그리기 반복은 모두 frame 이라는 이름 (host.html · *-host.html). 시상식이 떠 있는 동안은 부르지 않고 들고 있다가 닫을 때 이어 준다
     → 「그만!」 때 마지막 장면이 그대로 멈추고, 발표하는 동안 느린 PC 가 가려진 게임까지 그리지 않는다. 다른 이름의 반복(음악·기록 폭죽)은 그대로 돈다 */
  const raf = window.requestAnimationFrame.bind(window), HELD = new Set();
  window.requestAnimationFrame = (cb) => (cb && cb.name === 'frame' ? raf((t) => { if (S) HELD.add(cb); else cb(t); }) : raf(cb));
  const game3d = (p) => { try { const c = window.LIVE3D && LIVE3D.api; if (c && c.on) c.pause(p); } catch (e) { } };
  function holdGame(stop) {
    document.documentElement.classList.toggle('cer-hold', !!stop); if (window.AV) AV.hold = false;   // 게임의 3D 가 쉬는 동안 뒷모습·손뼉 그림을 만들 수 있게
    if (!stop) game3d(true);
  }
  function letGo() {
    document.documentElement.classList.remove('cer-hold'); game3d(false);
    const l = [...HELD]; HELD.clear(); for (const cb of l) window.requestAnimationFrame(cb);
  }

  /* ── 한 번 만들어 두는 그림들 (테두리 글자·그림자·둘레 빛) ── 매 프레임에는 얹기만 */
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const DISP = 'Ssurround,Pretendard,sans-serif', BODY = 'Pretendard,sans-serif';
  // 도톰한 사탕 글자. o: { font, al, line(테두리 색), lw, lip, grad[], fill, rot }
  function candy(g, tx, x, y, size, o = {}) {
    g.save(); g.font = o.font || `400 ${size}px ${DISP}`; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.translate(x, y); if (o.rot) g.rotate(o.rot);
    if (o.line) { const k = Math.hypot(g.getTransform().a, g.getTransform().b); g.shadowColor = 'rgba(20,6,50,.5)'; g.shadowBlur = size * .25 * k; g.shadowOffsetY = size * .08 * k; g.strokeStyle = o.line; g.lineWidth = size * (o.lw || .22); g.strokeText(tx, 0, size * (o.lip ?? .05)); g.shadowColor = 'transparent'; g.strokeText(tx, 0, 0); }
    if (o.grad) { const q = g.createLinearGradient(0, -size * .5, 0, size * .5); o.grad.forEach((c, i) => q.addColorStop(i / (o.grad.length - 1), c)); g.fillStyle = q; } else g.fillStyle = o.fill || '#fff';
    g.fillText(tx, 0, 0); g.restore();
  }
  const MG = cvs(1, 1).getContext('2d'), textW = (tx, font) => { MG.font = font; return MG.measureText(tx).width; };
  // 글자 한 덩이 그림: { c, w, h, tw(글자 폭) }. 가운데 기준
  function word(tx, size, o = {}) {
    const k = [tx, size.toFixed(1), S.DPR, o.font, o.line, o.fill, o.grad, o.lw].join('|'); if (S.words[k]) return S.words[k];
    const D = S.DPR, tw = textW(tx, o.font || `400 ${size}px ${DISP}`), w = tw + size * .9, h = size * 2, c = cvs(w * D, h * D), g = c.getContext('2d'); g.scale(D, D); candy(g, tx, w / 2, h / 2, size, Object.assign({}, o, { al: 'center' }));
    return (S.words[k] = { c, w, h, tw });
  }
  function say(g, W, x, y, z = 1, al = 0, rot = 0) { // al: 0 가운데, -1 왼쪽 맞춤, 1 오른쪽 맞춤
    const cx = x - al * W.tw / 2 * z; if (rot) { g.save(); g.translate(cx, y); g.rotate(rot); g.drawImage(W.c, -W.w * z / 2, -W.h * z / 2, W.w * z, W.h * z); g.restore(); } else g.drawImage(W.c, cx - W.w * z / 2, y - W.h * z / 2, W.w * z, W.h * z);
  }
  const TONE = { dark: ['#7a66c4', '#6450ae'], night: ['#fff3e6', '#e0c0c8'] };
  // 그림에 색 입히기: dark 불 꺼짐 · night 무대 빛깔 · shadow 그림자만
  function tint(im, w, h, tone) {
    const c = cvs(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); if (!tone) return c;
    if (tone === 'shadow') { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(.1, '#3b1f73'); l.addColorStop(.9, '#160a36'); g.globalCompositeOperation = 'source-in'; g.fillStyle = l; g.fillRect(0, 0, c.width, c.height); return c; }
    const q = g.createLinearGradient(w * .25, h * .1, w * .8, h * .95); TONE[tone].forEach((x, i) => q.addColorStop(i, x));
    g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, c.width, c.height); return c;
  }
  // 둘레로 번지는 빛까지 한 장으로. blurs: 번지는 폭들(그림 px), n: 겹치는 횟수
  function rimmed(c, color, blurs, a = 1) {
    const m = Math.ceil(Math.max(...blurs) * 2.4), out = cvs(c.width + m * 2, c.height + m * 2), g = out.getContext('2d');
    g.shadowColor = color; g.globalAlpha = a; for (const b of blurs) { g.shadowBlur = b * 2; g.drawImage(c, m, m); } g.shadowColor = 'transparent'; g.globalAlpha = 1; g.drawImage(c, m, m); return { c: out, m };
  }
  /* 캐릭터 한 장(pic) = { c, m, side, foot, ref }: 키 ref(px) 로 만든 그림. side = 그림 한 변, foot = 발 높이(px), m = 둘레 빛 여백(px) */
  let clayP = null; const clayMod = () => (clayP ||= import('/clay/clay.js').catch(() => null));
  async function clayPic(e, h, o, tone, rim) { // 점토 그림을 원하는 자세로 (시안과 같은 방식). 못 만들면 null
    if (!window.AV) return null;
    const clay = await clayMod(); if (!clay || !clay.avatarCanvas) return null;
    const px = h * S_D(), dpr = clamp(window.devicePixelRatio || 1, 1, 2), im = await clay.avatarCanvas(AV.of(e), Math.min(640, Math.ceil(px * (o.arms ? 1.85 : 1.45) / dpr)), o); if (!im || !S) return null;
    // 몸이 그림에서 차지하는 높이: 팔 내린 기본 그림(AV)의 칸을 알면 그대로, 모르면 가운데 줄에서 잰다 (든 팔은 빼고)
    const N = 128, q = cvs(N, N), g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, on = (x, y) => d[(y * N + x) * 4 + 3] > 120;
    let a = N, b = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (on(x, y)) { b = Math.max(b, y + 1); if (x > N * .4 && x < N * .6) a = Math.min(a, y); }
    if (b <= a) return null; const sp = AV.sprite(AV.of(e), 'idle', false, true), z = o.arms ? clay.ARM_ZOOM || 1.3 : 1, frac = sp && sp.f ? sp.f[3] / z : (b - a) / N;
    const side = px / frac, foot = b / N * side, c = tint(im, side, side, tone);
    return rim ? Object.assign(rimmed(c, rim.c, rim.b.map(v => v * px / 230), rim.a), { side, foot, ref: px }) : { c, m: 0, side, foot, ref: px };
  }
  const S_D = () => (S ? S.DPR : 1);
  function avPic(e, h, pose, tone, rim) { // 이미 있는 그림(AV)으로 바로 만들기. real: 진짜 그림이었는지 (임시 그림이면 나중에 다시)
    const px = h * S.DPR, side = px * 1.8, foot = px * 1.45, src = cvs(side, side), av = AV.of(e);
    AV.draw(src.getContext('2d'), av, side / 2, foot, px / .92, { pose, still: true }); const c = tint(src, side, side, tone), real = !!AV.sprite(av, pose, false, true);
    return rim ? Object.assign(rimmed(c, rim.c, rim.b.map(v => v * px / 230), rim.a), { side, foot, ref: px, real }) : { c, m: 0, side, foot, ref: px, real };
  }
  function stand(g, p, x, y, h, o = {}) { // (x, y) = 발, h = 키
    const k = h / p.ref; g.save(); if (o.a != null) g.globalAlpha *= o.a; g.translate(x, y - (o.lift || 0)); if (o.rot) g.rotate(o.rot); g.scale(k * (o.sx || 1), k * (o.sy || 1)); g.drawImage(p.c, -p.side / 2 - p.m, -p.foot - p.m); g.restore();
  }
  const DARK_RIM = { c: '#ffb36b', b: [9], a: .8 }, STAR_RIM = { c: '#ffd98a', b: [34, 14, 5], a: 1 };

  /* ── 「그만!」 ── 멈춘 게임 화면 위에 큰 글자와 속도선. 두 장을 미리 그려 두고 CSS 로만 움직인다 */
  let STOP = null;
  function stopArt(W, H) {
    const D = Math.min(1.25, window.devicePixelRatio || 1), font = !document.fonts || document.fonts.check(`400 40px Ssurround`, '그만'), key = [W, H, D, font].join(); if (STOP && STOP.key === key) return STOP;
    const ln = cvs(W * D, H * D), g = ln.getContext('2d'); g.scale(D, D); g.translate(W / 2, H * .49); g.scale(W / 1600, H / 900); g.fillStyle = 'rgba(255,255,255,.9)';
    let sd = 5; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283 + rn() * .1, r0 = 560 + rn() * 120, w = .008 + rn() * .014; g.beginPath(); g.moveTo(Math.cos(a) * r0 * 1.15, Math.sin(a) * r0 * .72); g.lineTo(Math.cos(a - w) * 1500, Math.sin(a - w) * 1200); g.lineTo(Math.cos(a + w) * 1500, Math.sin(a + w) * 1200); g.fill(); }
    const fs = Math.min(H * .262, W * .19), w = fs * 3.6, h = fs * 2.1, wd = cvs(w * D, h * D), q = wd.getContext('2d'); q.scale(D, D); candy(q, '그만!', w / 2, h / 2, fs, { line: '#fff', lw: .2, lip: 0, rot: -.045, grad: ['#ff9dbd', '#ff5c8d', '#e63d72'] });
    ln.className = 'ln'; wd.className = 'wd'; wd.style.width = w + 'px'; wd.style.height = h + 'px';
    return (STOP = { key, ln, wd });
  }

  /* ── 시작 / 끝 ── */
  // 리그 점수처럼 결과보다 조금 늦게 오는 것 (league.js 가 부름). 시상식이 뜨기 전에 왔으면 3초까지 들고 있다가 씀
  let fed = null;
  function feed(x) {
    if (!x) return;
    if (!S) { fed = { x, at: performance.now() }; return; }
    const o = S.o, tl = S.tl; if (o.instant || S.done || o.stop === false || !x.league || S.league || T() > tl.trans - 0.3) return;
    S.league = x.league; S.tl = timeline(S.P, S.rest.length, { stop: true, awards: S.awards.length, league: true });   // 뒤에 한 장면이 늘 뿐 앞 시각은 그대로
  }
  function show(o) {
    const under = S && S.o; hide(); injectCss(); // under: 이 시상식이 덮은 앞의 시상식 (게임 결과 위에 리그 최종 정산)
    o = Object.assign({ title: '', subtitle: '', badge: '', ranking: [], buttons: [], sound: true, muted: () => false, instant: false, delay: 0, zIndex: 40, above: [], stop: true, awards: [] }, o || {});
    const ranking = (o.ranking || []).map((e, i) => Object.assign({}, e, { color: okColor(e.color), rank: e.rank != null ? e.rank : i + 1, stats: (e.stats || []).filter(x => x != null && x !== '') }));
    const P = clamp(o.podium != null ? Math.floor(o.podium) : 3, 0, Math.min(3, ranking.length));
    const parent = typeof o.parent === 'string' ? document.querySelector(o.parent) : (o.parent || document.body);
    const root = document.createElement('div'); root.className = 'cer' + (o.instant ? '' : ' run'); root.style.zIndex = o.zIndex;
    root.innerHTML = `<canvas class="cer-cv"></canvas>
      <div class="cer-head"><div class="cer-badge"></div><br><div class="cer-title"><span class="ol" aria-hidden="true"></span><span class="fl"></span></div><div class="cer-sub"></div></div>
      <div class="cer-tbl"><div class="cer-tl"><span class="lb"></span><span class="ln"></span><span class="cer-pg"></span></div><div class="cer-pages"></div></div>
      <div class="cer-meas"></div>
      <div class="cer-skip">클릭 또는 Space — 바로 결과 보기</div>
      <div class="cer-bar"></div>`;
    parent.appendChild(root);
    const $r = (s) => root.querySelector(s);
    S = {
      o, ranking, P, root, parent, cv: $r('.cer-cv'), head: $r('.cer-head'), tbl: $r('.cer-tbl'), pagesEl: $r('.cer-pages'), pgEl: $r('.cer-pg'), meas: $r('.cer-meas'), bar: $r('.cer-bar'), skipEl: $r('.cer-skip'),
      rest: ranking.slice(P), podium: ranking.slice(0, P), awards: o.instant ? [] : (o.awards || []).filter(a => a && a.name).slice(0, 3), league: null, words: {}, tiles: new Map(), dk: 0, plates: {}, raised: [], fired: new Set(), parts: [], rockets: [], sparks: [], dust: [],
      t0: performance.now() + (o.instant ? 0 : o.delay || 0), lastPn: performance.now(), done: false, doneAt: 0, table: null, page: 0, pageT: 0, tableOn: false,
    };
    S.lite = LITE || slowPc(); S.stop = !o.instant && o.stop !== false;
    S.ctx = S.cv.getContext('2d'); if (o.sound && !o.instant) audio();
    if (S.stop && fed && performance.now() - fed.at < 3000) S.league = fed.x.league || null; fed = null;
    S.tl = timeline(P, S.rest.length, { stop: S.stop, awards: S.awards.length, league: !!S.league });
    // 버튼
    for (const b of o.buttons || []) {
      const el = document.createElement('button'); el.className = 'cer-btn' + (b.primary ? ' primary' : ''); el.textContent = b.label;
      el.addEventListener('mousedown', (e) => e.preventDefault());
      el.addEventListener('click', (e) => { e.stopPropagation(); try { b.onClick && b.onClick(); } catch (err) { console.error(err); } if (!S && under && b.label === '닫기') show(Object.assign({}, under, { instant: true })); }); // 닫으면 앞의 결과 화면으로
      S.bar.appendChild(el);
    }
    if (!(o.buttons || []).length) S.bar.style.minHeight = '20px';
    // 시상대 이름표
    S.podium.forEach((e, idx) => {
      const m = MET[idx + 1];
      const el = document.createElement('div'); el.className = 'cer-plate';
      el.classList.add('r' + (idx + 1)); el.style.setProperty('--pc', m.ink); el.style.setProperty('--pd', m.lip);
      el.innerHTML = `<canvas class="cer-st" width="128" height="128"></canvas><div class="cer-nl"><div class="cer-pn">${esc(e.name)}${tagHtml(e)}</div>${e.main != null && e.main !== '' ? `<div class="cer-pm">${esc(e.main)}</div>` : ''}</div>${e.stats.length ? `<div class="cer-chips">${e.stats.slice(0, 3).map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}`;
      root.insertBefore(el, S.tbl); S.plates[idx + 1] = el;
    });
    // 순위표 줄 (측정용)
    S.rowEls = S.rest.map(rowEl);
    for (const r of S.rowEls) S.meas.appendChild(r);
    S.meas.style.display = 'flex'; S.meas.style.flexDirection = 'column';
    $r('.lb').textContent = S.rest.length ? (P ? `${S.rest[0].rank}위부터` : '전체 순위') : '';
    // 다른 UI(게임 전환 막대 등)는 오버레이 위로
    const sels = ['#gameSwitch'].concat(o.above || []);
    for (const sel of sels) {
      let el = document.querySelector(sel); if (!el) continue;
      if (sel === '#gameSwitch' && el.parentElement && el.parentElement !== document.body) el = el.parentElement;
      if (S.raised.some(r => r.el === el)) continue;
      S.raised.push({ el, z: el.style.zIndex }); el.style.zIndex = String(o.zIndex + 1);
    }
    // 입력
    S.onKey = (e) => {
      if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (!S.done || performance.now() - S.doneAt < 700) { e.preventDefault(); e.stopImmediatePropagation(); if (!S.done) skip(); }
    };
    S.onClick = (e) => { if (!S.done && !(e.target.closest && e.target.closest('button'))) skip(); };
    S.onResize = () => { S.dirty = true; };
    addEventListener('keydown', S.onKey, true); root.addEventListener('click', S.onClick); addEventListener('resize', S.onResize);
    holdGame(S.stop);
    if (S.stop) { // 게임 화면은 그대로 두고 그 위에 「그만!」 (무대는 뒤에서 준비)
      const a = stopArt(viewW(), viewH()), el = document.createElement('div'); el.className = 'cer-stop'; el.innerHTML = '<div class="vg"></div><div class="dk"></div>'; el.insertBefore(a.ln, el.lastChild); el.insertBefore(a.wd, el.lastChild);
      root.classList.add('st'); root.appendChild(el); S.stopEl = el;
    }
    if (o.instant) jumpToEnd(true);
    stars();
    layout();
    if (L3.core) attach3d(); else live3d();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (S && S.root === root) S.dirty = true; });
    if (!o.instant) { prepare(); try { window.BGM && BGM.scene('ceremony'); } catch (e) { } }
    S.raf = raf(frame);
    return S;
  }
  function hide() {
    if (!S) return;
    cancelAnimationFrame(S.raf); cutSound();
    removeEventListener('keydown', S.onKey, true); removeEventListener('resize', S.onResize);
    for (const r of S.raised) r.el.style.zIndex = r.z;
    if (S.em) { try { S.em.stop(); } catch (e) { } }
    detach3d();
    S.root.remove(); S = null; letGo();
  }
  function endStop() { // 「그만!」을 걷고 무대로
    if (!S.stopEl) return; const el = S.stopEl; S.stopEl = null; S.root.classList.remove('st'); document.documentElement.classList.remove('cer-hold'); game3d(true);
    el.classList.add('go'); if (S.freezeT != null || S.done) el.remove(); else setTimeout(() => el.remove(), 400);
  }
  // 발표에 쓸 그림을 미리 (「그만!」 동안 뒤에서): 1등 그림자, 놀란 2·3등, 특별상 받는 친구들, 맨 앞줄 뒷모습·손뼉
  function prepare() {
    const me = S; if (!window.AV || S.o.drawCharacter) return; S.pic = {};
    const L = S.big, keep = (k, p) => p.then((v) => { if (S === me && v) me.pic[k] = v; }).catch(() => { });
    if (L) {
      const hOf = (r) => L.s * L.cols[r].sk * 2.1 * .92, one = S.podium[0];
      for (const e of S.podium) AV.warm(AV.of(e), ['idle'], true, 200);
      keep('star', clayPic(one, hOf(1), { mood: 'idle', rotY: 0, arms: [.8, 0, .8, 0] }, 'shadow', STAR_RIM));
      for (const r of [2, 3]) if (L.cols[r]) keep('wow' + r, clayPic(S.podium[r - 1], hOf(r), { mood: 'wow', rotY: r === 2 ? .55 : -.55 }, 'dark', DARK_RIM));
    }
    const n = S.awards.length; S.awards.forEach((a, i) => { AV.warm(AV.of(a), ['idle'], false, 200); keep('aw' + i, clayPic(a, S.H * .242, { mood: 'happy', rotY: n < 2 ? 0 : (1 - i * 2 / (n - 1)) * .25, lz: n < 2 ? 0 : (i * 2 / (n - 1) - 1) * .06, arms: n === 3 && i === 1 || n === 1 ? [2.5, 0, 2.5, 0] : i ? [2.9, 0, .8, 0] : [.8, 0, 2.9, 0] }, null)); });
    for (const e of S.rest) { const av = AV.of(e); AV.sprite(av, 'back', false, false, S.H * .15 * S.DPR, 1); AV.sprite(av, 'happy', false, false, S.H * .12 * S.DPR, 2); if (clapping()) for (const i of [0, 1]) AV.sprite(av, 'clap#' + i, false, false, S.H * .15 * S.DPR, 3); }
    if (window.LIVE3D && L3.want) import('/clay/emotes.js').then((m) => { me.play = m.playEmote; }).catch(() => { });
  }
  function tagHtml(e) {
    if (!e.tag) return '';
    const c = e.tagColor || (/탈락|실패|못|아웃|OUT/i.test(e.tag) ? '#d6455c' : '#1fa866');
    return ` <em class="cer-tag" style="--tc:${esc(c)}">${esc(e.tag)}</em>`;
  }
  // 특별상을 받은 친구는 순위표에서 색 점 자리에 작은 리본 (이름 칸이 좁아지지 않게)
  const RB = {};
  function ribbonHtml(e) {
    const a = (S && S.o.awards || []).find(x => x && x.id != null && x.id === e.id); if (!a || !window.AWARDS) return '';
    const u = RB[a.icon] || (RB[a.icon] = (() => { const c = cvs(54, 68); AWARDS.ribbon(c.getContext('2d'), 27, 26, 23, a.icon); return c.toDataURL(); })());
    return `<img class="cer-rb" alt="" title="${esc(a.award)}" src="${u}">`;
  }
  function rowEl(e) {
    const d = document.createElement('div'); d.className = 'cer-row'; d.style.setProperty('--c', e.color);
    d.innerHTML = `<span class="cer-rk">${esc(e.rank)}</span>${ribbonHtml(e) || '<i class="cer-dot"></i>'}<span class="cer-nm"><span class="cer-n1">${esc(e.name)}</span>${tagHtml(e)}</span>${e.main != null && e.main !== '' ? `<b class="cer-mn">${esc(e.main)}</b>` : ''}${e.stats.length ? `<span class="cer-ch">${e.stats.map(s => `<span>${esc(s)}</span>`).join('')}</span>` : ''}`;
    return d;
  }

  /* ── 시간표 (초) ──
     그만!(0) → 3등 → 2등 → 불이 꺼지고 그림자(dark) → 1등(win) → 특별상(award) → 리그(league) → 마지막 화면(trans)
     ※ win·award 는 폰이 답을 보여 주는 시각이라 reveal-wait.js 의 TIMES 와 같아야 함 (tests/16-ceremony.test.js 가 맞춰 봄) */
  function timeline(P, R, o = {}) {
    const z = o.stop ? 1 : 0, tl = { s0: z, reveal: {}, drums: [], dark: null, win: null, award: null, league: null, cut: null, trans: 0, table: 0, end: 0 };
    if (P === 3) { tl.reveal[3] = z + 0.7; tl.reveal[2] = z + 1.4; tl.dark = z + 2.05; tl.win = z + 3.95; }
    else if (P === 2) { tl.reveal[2] = z + 0.7; tl.dark = z + 1.35; tl.win = z + 3.2; }
    else if (P === 1) { tl.dark = z + 0.35; tl.win = z + 2.1; }
    if (P > 1) tl.drums.push([z + 0.05, 0.6]);
    if (P) { tl.reveal[1] = tl.win; tl.drums.push([tl.dark + 0.1, tl.win - tl.dark - 0.2]); }
    let t = P ? tl.win + 2.1 : z + 0.5;
    if (o.awards) { tl.award = t; t += 2.1; }
    if (o.league) { tl.league = t; t += 2.3; }
    tl.cut = tl.award ?? tl.league;   // 시상대가 잠깐 내려가는 때 (특별상·리그)
    tl.trans = t; tl.table = t + (P ? 0.35 : 0.15);
    tl.end = R || !P ? tl.table + 0.3 + Math.min(0.5, R * 0.02) : t + 0.5;
    return tl;
  }
  const T = () => S.freezeT != null ? S.freezeT : (performance.now() - S.t0) / 1000;
  function skip() {
    if (!S || S.done) return;
    const hadWin = S.tl.win != null && S.fired.has('win');
    cutSound(); jumpToEnd(false); endStop();
    if (S.tl.win != null && !hadWin) { winBurst(true); winMusic(); SND.fanfare(); setTimeout(() => { if (S) SND.cheer(); }, 500); }
    else if (!S.tl.win) SND.land(2);
  }
  function jumpToEnd(silent) {
    S.t0 = performance.now() - S.tl.end * 1000 - 50;
    for (const k of eventKeys()) S.fired.add(k);
    cue('end'); S.done = true; S.doneAt = performance.now(); S.silentEnd = silent; S.nextRocket = T() + 2; S.root.classList.remove('run');
    for (const k in S.plates) S.plates[k].classList.add('on');
  }
  const cue = (k) => { try { window.dispatchEvent(new CustomEvent('cer:cue', { detail: k })); } catch (e) { } };   // 화면이 실제로 바뀐 순간 → league.js 가 서버로 → 폰(reveal-wait.js)도 그때 바뀜. win·award·league·end(건너뜀)
  const winMusic = () => { try { window.BGM && BGM.scene('win'); } catch (e) { } };
  function eventKeys() { const ks = ['stop', 'dark', 'win', 'award', 'league']; S.tl.drums.forEach((_, i) => ks.push('drum' + i)); for (const r in S.tl.reveal) ks.push('land' + r); ks.push('table'); return ks; }
  function seek(sec, freeze) {
    if (!S) return;
    cutSound(); S.t0 = performance.now() - sec * 1000; S.freezeT = freeze ? sec : null; S.root.classList.toggle('cer-static', !!freeze);
    for (const k of eventKeys()) S.fired.delete(k);
    S.done = false; S.tableOn = false; S.tbl.classList.remove('on');
    for (const k in S.plates) S.plates[k].classList.remove('on', 'dim', 'off');
    S.root.classList.add('run'); S.dim = null; if (S.stopEl && sec >= S.tl.s0) endStop();
    S.parts.length = 0; S.rockets.length = 0; S.sparks.length = 0; S.dust.length = 0;
    S.seekSilent = true; S.lastPn = performance.now() - 16; step(performance.now());
  }

  /* ── 제목 ── 발표 전에는 1등 이름을 가림: 「결과 발표!」 → 「최후의 생존자는…」(ask) → 「최후의 생존자는 민지!」 */
  function headAt(t) {
    const o = S.o, tl = S.tl, b = o.badge, one = S.podium[0], full = { k: 'full', b, t: o.ask && one ? `${o.ask} ${one.name}!` : o.title, nm: o.ask && one ? one.name + '!' : '', s: true };
    if (!t || S.done || t >= tl.trans) return full;
    if (tl.league != null && t >= tl.league) return { k: 'league', b: `오늘 ${S.league.round}판째`, t: '오늘의 리그' };
    if (tl.award != null && t >= tl.award) return { k: 'award', b, t: '오늘의 특별상' };
    if (tl.win == null || t >= tl.win + 0.1) return full;
    if (o.ask && t >= tl.dark) return { k: 'ask', b, t: o.ask + '…' };
    return { k: 'pre', b, t: '결과 발표!' };
  }
  function paintHead(h) {
    const q = (c) => S.head.querySelector(c), em = (x) => esc(x).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '<span class="cer-em">$&</span>'), tx = h.nm ? em(h.t.slice(0, -h.nm.length)) + `<span style="white-space:nowrap">${em(h.nm)}</span>` : em(h.t); // 이름은 중간에서 줄이 안 바뀌게
    q('.ol').innerHTML = q('.fl').innerHTML = tx; q('.cer-badge').textContent = h.b || ''; q('.cer-badge').style.display = h.b ? '' : 'none';
    q('.cer-sub').textContent = S.o.subtitle || ''; q('.cer-sub').style.display = S.o.subtitle ? '' : 'none'; S.head.classList.toggle('ns', !h.s); S.headK = h.k + h.b + h.t;
    if (S.H) S.skipEl.style.top = S.head.offsetTop + S.head.offsetHeight + S.H * 0.012 + 'px';
  }
  function headNow(t) {
    const h = headAt(t); if (S.headK === h.k + h.b + h.t) return; const first = S.headK == null; paintHead(h);
    if (!S.done && S.freezeT == null) { S.head.classList.remove('tell', 'anim'); void S.head.offsetWidth; S.head.classList.add(first ? 'anim' : 'tell'); }
  }

  /* ── 맨 앞줄: 반 친구들 (4등부터) ──
     발표 동안은 뒤돌아 무대를 보고, 1등이 나오면 앞으로 돌아 이름표를 달고 손뼉. 이름표가 얼굴·시상대를 안 가리게 줄 수와 크기를 정하고, 그만큼(band) 시상대를 올린다.
     사람이 적으면 빈자리는 바다 친구들이 채움 */
  const FANS = ['f_star', 'f_seal', 'f_fish', 'f_crab'];
  function crowdPlan() {
    const W = S.W, H = S.H, n = S.rest.length, pad = W * 0.02, room = W - pad * 2, names = S.rest.map(e => String(e.name || '')), tall = W < H, Q = Math.min(H, W * 0.75), max = n > 40 || tall ? 0.36 : 0.29;
    let best = null;
    if (n) for (let rows = 1; rows <= (tall ? 7 : 4); rows++) {
      const per = Math.ceil(n / rows); if (rows > 1 && per < 5) break;
      for (let h = H * 0.14; h > Q * 0.035; h *= 0.96) {
        const fs = clamp(h * 0.185, Q * 0.0165, Q * 0.021), ww = names.map(x => Math.max(h * (rows > 1 ? 1.04 : 1.1), textW(x, `800 ${fs}px ${BODY}`) + fs * 1.5)), rowH = h * 1.17 + fs * 1.95, band = rows * rowH + H * 0.008;
        if (rows > 1 && band > H * max) continue;
        const rr = Array.from({ length: rows }, (_, r) => ww.slice(r * per, (r + 1) * per)); if (rr.some(l => l.reduce((a, b) => a + b, 0) > room)) continue;
        if (!best || h > best.h * 1.06) best = { rows, per, h, fs, ww, rowH, band, rr }; break;
      }
    }
    const list = [], fans = []; let band = H * 0.135;
    if (best) {
      band = best.band;
      best.rr.forEach((l, r) => {
        const sum = l.reduce((a, b) => a + b, 0), free = room - sum, gap = Math.min(free / l.length, best.h * 0.36), y = H - band + r * best.rowH + best.h * 1.15; let x = W / 2 - (sum + gap * l.length) / 2;
        l.forEach((w, j) => { list.push({ i: r * best.per + j, x: x + (w + gap) / 2, y, h: best.h, w }); x += w + gap; });
        if (best.rows === 1) { const fh = H * 0.1, st = fh * 1.22, side = (W - (sum + gap * l.length)) / 2; for (let k = 0; (k + 0.8) * st < side; k++) { fans.push([W / 2 - (sum + gap * l.length) / 2 - (k + 0.5) * st, k], [W / 2 + (sum + gap * l.length) / 2 + (k + 0.5) * st, k + 2]); } }
      });
    } else for (let k = 0, st = H * 0.122; k * st < W / 2; k++) { fans.push([W / 2 + (k + 0.5) * st, k + 2], [W / 2 - (k + 0.5) * st, k]); }
    // 뒷모습: 머리가 겹쳐도 되니 크게, 아래는 화면 밖으로
    const br = n <= 13 ? 1 : n <= 42 ? 2 : 3, order = list.slice().sort((a, b) => a.x - b.x), bn = Math.ceil(n / br), lone = n < 9, bh = Math.min(H * 0.149, W / bn * 1.22);
    order.forEach((p, k) => { const r = k % br, c = Math.floor(k / br); p.bx = lone ? p.x : W * ((c + 0.5 + (br > 1 ? r / br - 0.25 : 0)) / bn); p.bh = bh; p.by = H + bh * 0.2 - (br - 1 - r) * bh * 0.44; p.br = r; p.dl = Math.abs(p.x - W / 2) / W * 0.4; });
    return { list, back: order.slice().sort((a, b) => a.br - b.br), fans, band, over: best && best.rows === 1 ? best.h * 0.2 : 0, fs: best ? best.fs : 14, fh: H * 0.1 };   // over: 한 줄이면 머리끝이 시상대 아랫단에 조금 겹쳐도 됨 (이름판은 그보다 위)
  }
  const people = () => S.crowd || (S.crowd = crowdPlan());
  /* 마지막 화면: 버튼 양옆에 반 친구들이 이름표까지 다 들어가면 그 자리. 순위표·이름판·버튼을 가리거나 너무 작아지면 null → 바다 친구들 */
  function endPlan() {
    const W = S.W, H = S.H, n = S.rest.length, F = S.fin, B = S.barBox; if (!n || !F || !B || !window.AV) return null;
    const fs = clamp(H * 0.0165, 12, 20), y = H - fs * 2.05, pad = W * 0.012, names = S.rest.map(e => textW(String(e.name || ''), `800 ${fs}px ${BODY}`) + fs * 1.5);
    let top = S.tbl.offsetTop + S.tbl.offsetHeight; for (const r of S.order) { const c = F.cols[r]; top = Math.max(top, (F.floor - c.hb + F.bw * 0.085 + F.floor) / 2 + c.ph / 2 + c.pfs * 0.08); }   // 순위표·이름판의 맨 아래
    const sides = [[pad, B.l - H * 0.012], [B.r + H * 0.012, W - pad]];
    for (let h = Math.min(H * 0.1, (y - top - H * 0.002) / 0.975); h >= Math.max(40, H * 0.064); h *= 0.95) {
      const ww = names.map(w => Math.max(w, h * 1.08)), sum = (a, b) => ww.slice(a, b).reduce((p, q) => p + q, 0), R = sides.map(([a, b]) => b - a); let k = -1;
      for (let i = 0; i <= n; i++) if (sum(0, i) <= R[0] && sum(i, n) <= R[1] && (k < 0 || Math.abs(i - n / 2) < Math.abs(k - n / 2))) k = i;
      if (k < 0) continue;
      const list = [], fans = [], fh = Math.min(H * 0.098, h * 1.15), st = fh * 1.12;
      sides.forEach(([a, b], q) => { // 친구들은 버튼 쪽부터, 남는 바깥 자리는 바다 친구들
        const i0 = q ? k : 0, i1 = q ? n : k, used = sum(i0, i1), room = Math.floor((b - a - used - (i1 - i0) * h * 0.5) / st), more = room > 1 ? room : 0, gap = Math.min((b - a - used - more * st) / (i1 - i0 + more || 1), h * 0.8), all = used + more * st + gap * (i1 - i0 + more); let x = (a + b) / 2 - all / 2;
        const sea = () => { for (let j = 0; j < more; j++) { fans.push([x + (st + gap) / 2, fans.length]); x += st + gap; } };
        if (!q) sea(); for (let i = i0; i < i1; i++) { list.push({ i, x: x + (ww[i] + gap) / 2, w: ww[i] }); x += ww[i] + gap; } if (q) sea();
      });
      return { list, fans, h, fh, fs, y, top };
    }
    return null;
  }
  const endFriends = () => (S.endP === undefined ? (S.endP = endPlan()) : S.endP);

  /* ── 배치 ── */
  function obstruction() {
    let rr = null;
    for (const r of S.raised) { const b = r.el.getBoundingClientRect(); if (!b.width || !b.height) continue; rr = rr ? { left: Math.min(rr.left, b.left), right: Math.max(rr.right, b.right), bottom: Math.max(rr.bottom, b.bottom) } : { left: b.left, right: b.right, bottom: b.bottom }; }
    return rr;
  }
  function layout() {
    S.dirty = false;
    const rb = S.root.getBoundingClientRect(), W = Math.max(320, rb.width), H = Math.max(240, rb.height);
    S.W = W; S.H = H; S.DPR = Math.min(2, window.devicePixelRatio || 1) * (S.lite ? 0.7 : 1);
    S.cv.width = Math.round(W * S.DPR); S.cv.height = Math.round(H * S.DPR); S.words = {}; S.crowd = null; S.endP = undefined; S.lgv = null;
    const nowHead = S.headK; paintHead(headAt(0)); S.headK = nowHead == null ? null : '';   // 자리는 마지막 제목으로 재고, 지금 보일 제목은 다음 장면에서 다시
    const pad = Math.max(14, W * 0.015);
    // 제목: 오른쪽 위 막대와 겹치지 않게
    const ob = obstruction(), hd = S.head.style; hd.top = '0px';
    const side = ob ? W - ob.left + 14 : pad;
    if (ob && W / H >= 1.25 && ob.left - 2 * pad >= 300) { hd.left = pad + 'px'; hd.right = Math.max(W - ob.left + 12, W / 2 + H * (S.P ? 0.24 : 0)) + 'px'; hd.textAlign = 'left'; } // 넓은 화면: 왼쪽 위 (풍선 아치·달을 안 가리게). 긴 제목은 두 줄로 → 가운데 1등과 안 겹침
    else if (!ob || W - 2 * side >= Math.min(560, W * 0.5)) { hd.left = side + 'px'; hd.right = side + 'px'; hd.textAlign = 'center'; }
    else if (ob.left - 2 * pad >= 300) { hd.left = pad + 'px'; hd.right = (W - ob.left + 12) + 'px'; hd.textAlign = 'left'; }
    else { hd.left = pad + 'px'; hd.right = pad + 'px'; hd.textAlign = 'center'; hd.top = Math.round(ob.bottom - rb.top + 2) + 'px'; }
    const hb = S.head.offsetTop + S.head.offsetHeight;
    { let r = 0; for (const el of S.head.children) { const q = document.createRange(); q.selectNodeContents(el); r = Math.max(r, q.getBoundingClientRect().right - rb.left); } S.headR = hd.textAlign === 'left' ? r + H * 0.05 : 0; } // 왼쪽 위 제목이 끝나는 x (그 위에서는 불꽃을 낮게)
    S.skipEl.style.cssText = `left:${pad}px;top:${hb + H * 0.012}px;bottom:auto`;
    const barTop = H - S.bar.offsetHeight;
    S.skipEl.style.display = W < 900 || S.o.buttons.length > 2 ? 'none' : '';
    const y0 = hb + H * 0.018, y1 = barTop - H * 0.01;
    S.y0 = y0; S.y1 = y1; S.pad = pad;
    S.obB = ob ? ob.bottom - rb.top : 0;
    // 시상대 칸 폭
    const P = S.P;
    S.gap = 0;
    S.cw = P >= 2 ? Math.min((W - 2 * pad) / 3, H * 0.43) : Math.min(W * 0.42, H * 0.5);
    S.order = P === 3 ? [2, 1, 3] : P === 2 ? [2, 1] : P === 1 ? [1] : [];
    S.groupW = S.order.length * S.cw + (S.order.length - 1) * S.gap;
    S.baseFs = clamp(Math.min(H * 0.043, S.cw * 0.115), 15, 52);
    const tblW = Math.min(W - 2 * pad, 1700), tblX = (W - tblW) / 2;
    const R = S.rest.length, F1 = Math.max(15, H * 0.025), F2 = Math.max(13, H * 0.02), FP = R > 24 ? F2 : F1, FS = Math.max(14, H * 0.0225);
    let slim = 0; S.fit = null; S.tblRect = { x: tblX, y: y0, w: tblW, h: y1 - y0 }; S.tblCenter = !P;
    if (P) {
      const free = hd.textAlign === 'left' && S.headR - H * 0.05 < W / 2 - H * 0.145;   // 제목이 왼쪽 위에 짧게 있으면 가운데 시상대는 더 위까지 씀
      S.big = S.o.instant ? podLayout(1, y0, y1, W / 2, 1) : podLayout(1, free ? H * 0.07 : y0, Math.min(y1, H * 0.826, H - people().band - H * 0.018 + people().over), W / 2, 1);
      S.fin = R ? S.big : podLayout(1, y0, y1, W / 2, 1);
      if (R) {
        // ① 위: 시상대(작게) / 아래: 순위표   ② 옆: 왼쪽 시상대 / 오른쪽 순위표 — 더 크게 보이는 쪽
        const cands = [];
        const wide = W / H >= 1.25; // 넓은 화면은 옆으로 나란히 (시상대가 늘 모래 위)
        const tryV = (k, floor) => { const L = podLayout(k, y0, y1, W / 2, 1), top = y0 + L.used + H * 0.02, rect = { x: tblX, y: top, w: tblW, h: y1 - top }; return { mode: 'v', L, rect, fit: fitTable(rect.w, rect.h, floor) }; };
        const sand = (k) => !wide || y0 + podLayout(k, y0, y1, W / 2, 1).used >= H * SAND;   // 넓은 화면: 시상대가 모래 위로 뜨면 볼 것도 없음 (글씨 재기가 비싸서 먼저 거름)
        let v = null, ok = true;
        for (const k of [1, 0.9, 0.82, 0.75, 0.68]) { if (!(ok = sand(k))) break; const c = tryV(k, F1); if (c.fit) { v = c; break; } }
        if (!v && ok) for (const k of [0.62, 0.56]) { if (!sand(k)) break; const c = tryV(k, F2); if (c.fit) { v = c; break; } }
        if (!v && !wide) { v = tryV(0.62, 99); v.fit = fitPaged(v.rect.w, v.rect.h, FP); }
        if (v) cands.push(v);
        if (!wide && v.fit.pages.length > 1) { const c = tryV(0.5, 99); c.fit = fitTable(c.rect.w, c.rect.h, F2) || fitPaged(c.rect.w, c.rect.h, FP); cands.push(c); }
        // 옆 순위표는 순위·이름·점수만 (작은 기록 칩은 뺌: 뒤에서 안 읽히고 폭만 넓힘) → 풍선 아치의 둥근 윗부분이 다 보이게 그 아래에, 오른쪽 끝에 좁게
        if (wide) for (const cols of [1, 2]) {
          const tw = clamp(W * (cols === 1 ? 0.215 : 0.36), 240 * cols, 860), regW = W - 2 * pad - tw - W * 0.012, kw = Math.min(1, regW / S.groupW), ty = Math.max(y0 + H * 0.01, H * ARC);
          const L = podLayout(1, y0, y1, pad + regW / 2, kw), rect = { x: W - pad - tw, y: ty, w: tw, h: y1 - ty };
          cands.push({ mode: 's', slim: 1, L, rect, fit: fitTable(rect.w, rect.h, FS * 0.94, cols) || fitPaged(rect.w, rect.h, FS, cols) });
        }
        const score = (c) => (c.fit.pages.length === 1 ? 1000 : 0) - c.fit.pages.length * 25 - (c.slim && c.fit.cols > 1 ? 8 : 0) + c.L.s / H * 100 + c.fit.fs / H * 60;
        cands.sort((a, b) => score(b) - score(a));
        const c = cands[0];
        S.fin = c.mode === 'v' ? podLayout(c.L.k, y0, y0 + c.L.used, W / 2, 1) : c.L;
        S.fit = c.fit; S.tblRect = c.rect; S.tblCenter = c.mode === 's'; slim = c.slim;
      }
    } else { S.big = S.fin = null; if (R) S.fit = fitTable(tblW, y1 - y0, F2) || fitPaged(tblW, y1 - y0, FP); }
    for (const k in S.plates) S.plates[k]._k = null;
    S.tbl.classList.toggle('slim', !!slim); buildTable();
    S.bg = null; S.bkL = null; S.blk = {}; S.sets = {}; S.lkey = S.ldrawn = null; S.cards = null; // 배경·시상대 다시 그림
    paintStars();
    S.barBox = [...S.bar.querySelectorAll('.cer-btn')].map(b => b.getBoundingClientRect()).reduce((a, b) => ({ l: Math.min(a.l, b.left - rb.left), r: Math.max(a.r, b.right - rb.left) }), { l: W, r: 0 });
  }
  function paintStars() { // 이름표 모서리의 순위 별
    for (const k in S.plates) { const c = S.plates[k].querySelector('.cer-st'), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 128, 128);
      if (BK.ok) { const r = BITS['star' + k], h = 122 * r[3] / r[2]; bit(g, 'star' + k, 3, (128 - h) / 2, 122, h); } else vecStar(g, 64, 66, 52, +k); }
  }
  function measurePlate(r, fs, w) { const el = S.plates[r]; el.style.fontSize = fs + 'px'; el.style.width = w + 'px'; return el.offsetHeight; }
  // k: 크기 배율(캐릭터·시상대·글자), cx0: 가운데, wk: 칸 폭 배율. 이름·점수는 시상대 앞면의 팻말에 들어간다
  function podLayout(k, top, bottom, cx0, wk) {
    const H = S.H, cw = S.cw * wk, gap = S.gap * wk, fs = S.baseFs * Math.max(0.74, Math.min(k, 0.25 + 0.75 * wk)), bw = cw * 0.965, pw = bw * 0.9, avail = bottom - top;
    const s0 = Math.min(H * 0.116 * k, cw * 0.355), h0 = H * 0.3 * k, lid = bw * 0.085, m = bw * 0.04;
    const cols = {}, cx = {}, gw = S.order.length * cw + (S.order.length - 1) * gap;
    S.order.forEach((r, i) => { cx[r] = cx0 - gw / 2 + cw / 2 + i * (cw + gap); });
    for (const r of S.order) { let pfs = fs * (r === 1 ? 1.12 : 1), ph = measurePlate(r, pfs, pw); const pm = S.plates[r].querySelector('.cer-pm'); if (pm && pm.offsetWidth > pw * 0.88) { pfs *= pw * 0.88 / pm.offsetWidth; ph = measurePlate(r, pfs, pw); } cols[r] = { r, pfs, ph, sk: r === 1 ? 1.1 : 0.95, charK: r === 1 ? 3.45 : 2.35 }; } // charK: 1등은 왕관 + 점프 여유
    let s = s0, h1 = h0, used = 0;
    for (let q = 1; ; q *= 0.96) { // 다 들어갈 때까지 캐릭터·시상대를 같이 줄임 (팻말 글자는 그대로)
      s = s0 * q; h1 = h0 * q; used = 0; let low = 0;
      for (const r of [3, 2, 1]) { const c = cols[r]; if (!c) continue; c.hb = Math.max(h1 * [1, 0.76, 0.55][r - 1], c.ph + lid + m * 2 + c.pfs * 0.35, low ? low + h1 * 0.14 : 0); low = c.hb; used = Math.max(used, c.hb + c.charK * s); }
      if (used <= avail || q < 0.3) break;
    }
    return { k, fs, pw, cw, bw, cx, s, h1, dpt: bw * 0.1, cols, floor: bottom, used: Math.min(used, avail) };
  }
  // 이름이 칸보다 조금 길면 글씨만 살짝 줄여 한 줄로 (72% 아래로 줄여야 하면 두 줄로 꺾음)
  function squeeze(rows) {
    const n = rows.map(r => r.querySelector('.cer-n1')); for (const q of n) { q.style.whiteSpace = 'nowrap'; q.style.fontSize = ''; }
    const k = n.map(q => q.parentNode.clientWidth / Math.max(1, q.offsetWidth)); n.forEach((q, i) => { if (k[i] >= 1) return; if (k[i] >= 0.72) q.style.fontSize = (k[i] * 0.985).toFixed(3) + 'em'; else q.style.whiteSpace = ''; });
  }
  function tableCfg(Wt, Ht, fs, cols, slim) {
    const gapC = Math.max(10, Wt * 0.012), gapR = fs * (slim ? 0.22 : 0.3), colH = Ht - fs * 0.82 * 1.7 - 4;
    const colW = Math.min((Wt - (cols - 1) * gapC) / cols, fs * 32);
    S.meas.classList.toggle('slim', !!slim); S.meas.style.fontSize = fs + 'px'; S.meas.style.width = colW + 'px';
    squeeze(S.rowEls); const hs = S.rowEls.map(r => r.offsetHeight);
    return { fs, cols, colW, gapC, gapR, colH, max: Math.max(...hs), pages: pack(hs, colH, gapR, cols) };
  }
  const maxColsAt = (Wt, fs) => clamp(Math.floor((Wt + 12) / (fs * 17 + 12)), 1, 3);
  // 한 쪽에 다 들어가는 가장 큰 글씨 (floor 보다 작으면 null)
  function fitTable(Wt, Ht, floor, slim) {   // slim: 칩 없는 좁은 표의 칸 수 (0 = 보통 표)
    const fsMax = clamp(S.H * 0.034, 15, 38);
    if (Ht < floor * 3) return null;
    for (let fs = fsMax; fs >= floor - 0.01; fs *= 0.92) {
      if (slim) { if (Wt / slim < fs * 11.5) continue; const c = tableCfg(Wt, Ht, fs, slim, 1); if (c.pages.length === 1 && (c.max < fs * 2.2 || fs * 0.92 < floor)) return c; continue; }   // 이름이 두 줄로 꺾이면 글씨를 조금 줄여 봄
      for (let cols = 1; cols <= maxColsAt(Wt, fs); cols++) { const c = tableCfg(Wt, Ht, fs, cols); if (c.pages.length === 1) return c; }
    }
    return null;
  }
  // 넘치면: 읽을 수 있는 글씨로 여러 쪽 (자동 넘김)
  function fitPaged(Wt, Ht, fs, slim) { let best = null; if (slim) return tableCfg(Wt, Math.max(Ht, fs * 4), Math.min(fs, Wt / slim / 11.5), slim, 1); for (let c = 1; c <= maxColsAt(Wt, fs); c++) { const t = tableCfg(Wt, Math.max(Ht, fs * 4), fs, c); if (!best || t.pages.length < best.pages.length) best = t; } return best; }
  function pack(hs, colH, gapR, cols) {
    const columns = []; let cur = [], h = 0;
    hs.forEach((hh, i) => { if (cur.length && h + hh > colH) { columns.push(cur); cur = []; h = 0; } cur.push(i); h += hh + gapR; });
    if (cur.length) columns.push(cur);
    if (columns.length <= cols) { // 한 쪽이면 칸 길이를 고르게
      const n = hs.length, per = Math.ceil(n / Math.min(cols, Math.max(1, columns.length)));
      const bal = []; for (let i = 0; i < n; i += per) bal.push([...Array(Math.min(per, n - i)).keys()].map(j => i + j));
      const okBal = bal.every(c => c.reduce((a, i) => a + hs[i] + gapR, -gapR) <= colH);
      return [okBal ? bal : columns];
    }
    if (cols > 1) { const k = Math.ceil(columns.length / cols) * cols, per = Math.ceil(hs.length / k); if (hs.every(h => h === hs[0]) && per <= columns[0].length) { columns.length = 0; for (let i = 0; i < hs.length; i += per) columns.push(hs.slice(i, i + per).map((_, j) => i + j)); } } // 마지막 쪽에 두세 명만 남지 않게 고르게
    const pages = []; for (let i = 0; i < columns.length; i += cols) pages.push(columns.slice(i, i + cols));
    return pages;
  }
  function buildTable() {
    const f = S.fit; S.pagesEl.innerHTML = ''; S.pageEls = [];
    if (!S.rest.length) {
      if (!S.P) { S.pagesEl.innerHTML = `<div class="cer-empty">${S.ranking.length ? '' : '참가자가 없어요'}</div>`; S.tbl.style.cssText = `left:${S.tblRect.x}px;top:${S.tblRect.y}px;width:${S.tblRect.w}px`; }
      S.tbl.style.display = S.P ? 'none' : ''; return;
    }
    S.tbl.style.display = '';
    S.tbl.style.left = S.tblRect.x + 'px'; S.tbl.style.top = S.tblRect.y + 'px'; S.tbl.style.width = S.tblRect.w + 'px'; S.tbl.style.fontSize = f.fs + 'px';
    S.pagesEl.style.height = f.colH + 'px';
    f.pages.forEach((pg, pi) => {
      const p = document.createElement('div'); p.className = 'cer-page' + (pi === S.page % f.pages.length ? '' : ' pre'); p.style.gap = f.gapC + 'px';
      if (pi !== S.page % f.pages.length) p.style.visibility = 'hidden';
      for (const col of pg) {
        const c = document.createElement('div'); c.className = 'cer-col'; c.style.width = f.colW + 'px'; c.style.gap = f.gapR + 'px';
        col.forEach((i) => { const r = S.rowEls[i].cloneNode(true); c.appendChild(r); });
        p.appendChild(c);
      }
      S.pagesEl.appendChild(p); S.pageEls.push(p);
    });
    squeeze([...S.pagesEl.querySelectorAll('.cer-row')]);
    S.page = S.page % f.pages.length;
    if (S.tblCenter) { const ph = Math.max(...S.pageEls.map(p => p.offsetHeight)); if (ph < f.colH) { S.pagesEl.style.height = ph + 'px'; S.tbl.style.top = (S.tblRect.y + (f.colH - ph) / 2) + 'px'; } }
    const n = f.pages.length;
    S.pgEl.innerHTML = n > 1 ? `${[...Array(n)].map((_, i) => `<i class="${i === S.page ? 'on' : ''}"></i>`).join('')}<span>${S.page + 1} / ${n}</span><span class="cer-pbar"><b></b></span>` : '';
    S.pageDur = 4.2 + Math.min(4, S.rowEls.length / n * 0.12);
  }
  function animRows(pageEl, base) {
    [...pageEl.querySelectorAll('.cer-row')].forEach((r, i) => { r.classList.remove('in'); void r.offsetWidth; r.style.animationDelay = (base + Math.min(0.9, i * 0.035)) + 's'; r.classList.add('in'); });
  }
  function flipPage() {
    const n = S.pageEls.length; if (n < 2) return;
    const old = S.pageEls[S.page]; S.page = (S.page + 1) % n; const nw = S.pageEls[S.page];
    old.classList.add('out'); setTimeout(() => { old.style.visibility = 'hidden'; old.classList.remove('out'); old.classList.add('pre'); }, 500);
    nw.style.visibility = ''; nw.classList.add('pre'); void nw.offsetWidth; nw.classList.remove('pre'); animRows(nw, 0.05);
    S.pgEl.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === S.page));
    const sp = S.pgEl.querySelector('span'); if (sp) sp.textContent = `${S.page + 1} / ${n}`;
    SND.whoosh();
  }

  /* ── 효과 ── */
  function stars() { S.stars = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd() * 0.75, r: 0.6 + rnd() * 1.8, p: rnd() * 6, sp: 0.6 + rnd() * 2 })); }
  function confetti(x, y, n, spread, cols) {
    const H = S.H; if (S.lite) n *= 0.4;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (rnd() - 0.5) * spread; const v = H * (0.5 + rnd() * 0.9);
      S.parts.push({ x, y, vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, r: 5 + rnd() * 7, a: rnd() * 6, va: (rnd() - 0.5) * 14, c: (cols || CCOL)[i % (cols || CCOL).length], life: 0 }); }
  }
  function rain(n) { const W = S.W, H = S.H; if (S.lite && n > 1) n *= 0.4; for (let i = 0; i < n; i++) S.parts.push({ x: rnd() * W, y: -rnd() * H * 0.5, vx: (rnd() - 0.5) * 60, vy: rnd() * 80, r: 5 + rnd() * 6, a: rnd() * 6, va: (rnd() - 0.5) * 10, c: CCOL[i % CCOL.length], life: 0 }); }
  // 불꽃놀이: 점으로 된 동심원 (시안) + 별·하트 모양. 하늘 층에 그려서 풍선 아치 뒤에서 터진다
  const FW = ['#ff9cc6', '#ffd45e', '#7fdcff', '#c9a6ff', '#8df0c0', '#ff9a7a'];
  function rocket(loud, x) {
    if (S.lite && S.rockets.length + S.sparks.length > 1) return;
    const W = S.W, H = S.H, tx = S.fit && S.fin && S.tblCenter && T() > S.tl.trans ? S.tblRect.x : W; // 순위표가 옆에 있으면 주로 그 왼쪽 하늘에서
    if (x == null) x = rnd() < 0.72 ? tx * (0.06 + rnd() * 0.88) : W * (0.06 + rnd() * 0.88);
    const i = (rnd() * FW.length) | 0;
    S.rockets.push({ x: x + (rnd() - 0.5) * W * 0.05, x1: x, y: H * 0.7, y0: H * 0.7, y1: H * (x > tx ? 0.08 + rnd() * 0.08 : x < S.headR ? 0.24 + rnd() * 0.12 : 0.09 + rnd() * 0.26), t: 0, d: 0.75 + rnd() * 0.25, c: FW[i], c2: rnd() < 0.55 ? '#fff6dc' : FW[(i + 1 + ((rnd() * 4) | 0)) % FW.length], loud });
  }
  const outline = { // 모양 불꽃의 점 자리 (-1~1)
    star: Array.from({ length: 40 }, (_, i) => { const k = i / 40 * 10, j = Math.floor(k), f = k - j, q = (n) => { const a = -Math.PI / 2 + n * Math.PI / 5, r = n % 2 ? 0.46 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }, A = q(j), B = q(j + 1); return [lerp(A[0], B[0], f), lerp(A[1], B[1], f)]; }),
    heart: Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2; return [Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; }),
  };
  function bigBang(fx, fy, R, c, loud) { // 1등이 나온 순간의 큰 폭죽: 올라가는 것 없이 바로 터짐 (바깥은 하얀 점)
    S.sparks.push({ x: S.W * fx, y: S.H * fy, kind: 'ring', big: 1, R: S.H * R, n: 22, rot: rnd() * 6, c, c2: c, life: 0, max: 2.3 }); S.flash = Math.max(S.flash || 0, 0.3); if (loud) SND.pop();
  }
  function explode(r) {
    const q = rnd(), kind = q < 0.16 ? 'star' : q < 0.3 ? 'heart' : 'ring';
    S.sparks.push({ x: r.x1, y: r.y1, kind, R: S.H * (kind === 'ring' ? 0.105 + rnd() * 0.075 : 0.1 + rnd() * 0.03), n: 20 + ((rnd() * 4) | 0) * 2, rot: rnd() * 6, c: r.c, c2: r.c2, life: 0, max: 1.9 + rnd() * 0.5 });
    S.flash = Math.max(S.flash || 0, 0.18);
    if (r.loud) SND.pop();
  }
  function drawFireworks(ctx, dt, dimK) { // 하늘 층 (아치보다 먼저)
    if (!S.rockets.length && !S.sparks.length) return;
    const W = S.W, H = S.H, hz = BK.ok ? S.bkL.r.y + S.bkL.r.h * 0.455 : bgP(W, H).hz, z = H / 720;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = S.rockets.length - 1; i >= 0; i--) { // 올라가는 불씨
      const r = S.rockets[i]; r.t += dt / r.d; const u = easeOut(Math.min(1, r.t)); r.y = lerp(r.y0, r.y1, u); const x = lerp(r.x, r.x1, u);
      for (let j = 0; j < 6; j++) { ctx.globalAlpha = (0.8 - j * 0.13) * dimK; ctx.fillStyle = r.c; ctx.beginPath(); ctx.arc(x + Math.sin(j * 2 + r.t * 30) * j * 0.4 * z, r.y + j * 7 * z * (1.1 - u), (2.6 - j * 0.3) * z, 0, 7); ctx.fill(); }
      if (r.t >= 1) { S.rockets.splice(i, 1); explode(r); }
    }
    for (let i = S.sparks.length - 1; i >= 0; i--) {
      const p = S.sparks[i]; p.life += dt; if (p.life > p.max) { S.sparks.splice(i, 1); continue; }
      const v = p.life / p.max, e = easeOut(Math.min(1, p.life / (p.big ? 0.5 : 0.75))), R = p.R * e, a = v < 0.55 ? 1 : 1 - (v - 0.55) / 0.45, drop = p.life * p.life * H * 0.012, dot = (p.big ? 3.1 + 0.8 * (1 - v) : (2 + 1.3 * (1 - v)) * (p.R / (H * 0.14))) * z;
      // 번쩍 + 하늘빛, 바다에 비친 빛
      glow(ctx, p.x, p.y, p.R * (1.2 + v), p.c, 0.42 * a * a * (1 - v * 0.6) * dimK);
      glow(ctx, p.x, hz + H * 0.05, p.R * 1.1, p.c, 0.26 * a * (0.8 + 0.2 * Math.sin(p.life * 17)) * dimK, H * 0.09);
      ctx.globalCompositeOperation = 'source-over';
      const late = v > 0.5 ? (Math.sin(p.life * 40) > 0 ? 1 : 0.55) : 1; // 끝에는 깜빡깜빡
      ctx.globalAlpha = a * late * dimK;
      const pts = [[], []];
      if (p.big) for (let s = 0; s < p.n; s++) for (let j = 1; j < 5; j++) { const an = p.rot + s / p.n * Math.PI * 2 + j * 0.14, u = Math.pow(j / 4, 0.8); pts[j === 4 ? 1 : 0].push(p.x + Math.cos(an) * R * u, p.y + Math.sin(an) * R * u + drop * u, dot * (0.52 + 0.12 * j)); }
      else if (p.kind === 'ring') for (let s = 0; s < p.n; s++) {
        const an = p.rot + s / p.n * Math.PI * 2, k = s % 2 ? 1 : 0.7, ca = Math.cos(an), sa = Math.sin(an);
        for (let j = 0; j < 5; j++) { const u = (j + 2) / 6 * k; pts[s % 2].push(p.x + ca * R * u, p.y + sa * R * u + drop * u, dot * (0.55 + 0.17 * j)); }
      } else { const o = outline[p.kind]; for (const k of [1, 0.62]) o.forEach((q, j) => { if (k < 1 && j % 2) return; pts[k < 1 ? 1 : 0].push(p.x + q[0] * R * k * 0.85, p.y + q[1] * R * k * 0.85 + drop * k, dot * (k < 1 ? 0.85 : 1.15)); }); }
      pts.forEach((q, j) => { ctx.fillStyle = p.big && j ? '#fff' : j ? p.c2 : p.c; ctx.beginPath(); for (let n = 0; n < q.length; n += 3) { ctx.moveTo(q[n] + q[n + 2], q[n + 1]); ctx.arc(q[n], q[n + 1], q[n + 2], 0, 6.29); } ctx.fill(); });
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.restore();
  }
  function winBurst(loud) {
    const L = cur(), cx = L ? L.cx[1] : S.W / 2, fy = L ? feetY(L, 1) : S.H * 0.5;
    confetti(cx, fy - (L ? L.s * 1.2 : 0), 200, 2.2); rain(140);
    S.trickleUntil = T() + 6; const me = S;
    [[0.158, 0.3, 0.135, '#ff86c8', 0], [0.856, 0.3, 0.12, '#7fd0ff', 130], [0.69, 0.18, 0.1, '#ffd35c', 290]].slice(0, S.lite ? 2 : 3).forEach(([x, y, R, c, ms], i) => { const go = () => S === me && bigBang(x, y, R, c, loud && i < 2); ms ? setTimeout(go, ms) : go(); });
    [0.32, 0.9, 0.1, 0.72, 0.24, 0.84].forEach((f, i) => setTimeout(() => { if (S === me && !(S.tl.cut != null && T() > S.tl.cut && T() < S.tl.trans)) rocket(loud && i < 5, S.W * (f + (rnd() - 0.5) * 0.06)); }, 500 + i * 280));
    S.nextRocket = T() + 2.2;
    S.flash = 0.6;
  }
  function fire(key, late) {
    if (S.fired.has(key)) return; S.fired.add(key); if (key === 'win' || key === 'award' || key === 'league') { const me = S; setTimeout(() => { if (S === me && !S.done) cue(key); }, 90); }   // 화면에 그려진 뒤에 (폰이 조금이라도 먼저 안 바뀌게)
    const quiet = late || S.seekSilent;
    if (key === 'stop') { if (!quiet) SND.stop(); return; }
    if (key === 'dark') { if (!quiet) SND.dark(); return; }
    if (key === 'award') { S.awards.forEach((a, i) => { if (!quiet) SND.ding(i, 0.42 + i * 0.2); }); return; }
    if (key === 'league') { if (!quiet) SND.count(0.75, S.league.up ? 1.5 : 1.2); return; }
    if (key.startsWith('drum')) { if (!quiet) SND.drum(S.tl.drums[+key.slice(4)][1]); return; }
    if (key.startsWith('land')) {
      const r = +key.slice(4); if (S.plates[r]) { if (S.freezeT != null) S.plates[r].classList.add('on'); else { const me = S; setTimeout(() => S === me && S.fired.has(key) && S.plates[r].classList.add('on'), 140); } }
      const L = cur(); if (L) { const fy = feetY(L, r); for (let i = 0; i < 16; i++) S.dust.push({ x: L.cx[r] + (rnd() - 0.5) * L.s, y: fy, vx: (rnd() - 0.5) * L.s * 6, vy: -rnd() * L.s * 1.5, life: 0, r: L.s * (0.12 + rnd() * 0.12) }); }
      if (r === 1) return; // 1등은 'win' 에서
      if (!quiet) SND.land(r);
      { const L2 = cur(); if (L2) confetti(L2.cx[r], feetY(L2, r) - L2.s, 45, 1.2, [CANDY[r], '#ffffff', '#ffe08a']); if (BK.ok) rocket(!quiet, L2.cx[r]); }
      return;
    }
    if (key === 'win') { if (S.silentEnd) { S.nextRocket = T() + 2; return; } winBurst(!quiet); winMusic(); if (!quiet) { SND.fanfare(); setTimeout(() => { if (S) SND.cheer(); }, 450); } return; }
    if (key === 'table') { if (!S.P && !quiet) SND.land(2); }
  }

  /* ── 그리기 ── */
  function cur() { // 지금의 시상대 배치 (큰 배치 → 최종 배치 보간)
    if (!S.big) return null; const t = T(), tl = S.tl;
    if (tl.cut != null) { // 특별상·리그 동안 시상대는 무대 아래로 내려갔다가 마지막 화면 자리로 다시 올라옴
      if (t < tl.cut) return S.big;
      const up = t >= tl.trans, u = up ? 1 - easeOut((t - tl.trans) / 0.6) : Math.pow(clamp((t - tl.cut) / 0.36, 0, 1), 2), L = up ? S.fin : S.big;
      return u <= 0 ? L : Object.assign({}, L, { floor: L.floor + u * S.H, home: L, gone: u >= 1 });
    }
    const m = S.fin === S.big ? 0 : ease((T() - S.tl.trans) / 0.9);
    if (m <= 0) return S.big; if (m >= 1) return S.fin;
    const a = S.big, b = S.fin, cols = {};
    for (const r of S.order) cols[r] = Object.assign({}, a.cols[r], { pfs: lerp(a.cols[r].pfs, b.cols[r].pfs, m), hb: lerp(a.cols[r].hb, b.cols[r].hb, m), ph: lerp(a.cols[r].ph, b.cols[r].ph, m) });
    const cx = {}; for (const r of S.order) cx[r] = lerp(a.cx[r], b.cx[r], m);
    return { k: lerp(a.k, b.k, m), s: lerp(a.s, b.s, m), h1: lerp(a.h1, b.h1, m), dpt: lerp(a.dpt, b.dpt, m), floor: lerp(a.floor, b.floor, m), pw: lerp(a.pw, b.pw, m), cw: lerp(a.cw, b.cw, m), bw: lerp(a.bw, b.bw, m), cx, cols, m };
  }
  const blockTop = (L, r) => L.floor - L.cols[r].hb; // 윗판 앞 모서리
  const feetY = (L, r) => blockTop(L, r) - L.dpt * 0.42;
  function bgCanvas() {
    const W = S.W, H = S.H, c = document.createElement('canvas'); c.width = S.cv.width; c.height = S.cv.height;
    const g = c.getContext('2d'); g.setTransform(S.DPR, 0, 0, S.DPR, 0, 0);
    let gr = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.75);
    gr.addColorStop(0, '#2a1c66'); gr.addColorStop(0.45, '#140f3d'); gr.addColorStop(1, '#04040f');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 커튼
    const cwid = Math.max(30, W * 0.065);
    for (const side of [0, 1]) {
      const x0 = side ? W - cwid : 0;
      for (let i = 0; i < 6; i++) {
        const fx = x0 + (i / 6) * cwid, fw = cwid / 6;
        const lg = g.createLinearGradient(fx, 0, fx + fw, 0); lg.addColorStop(0, '#3a0618'); lg.addColorStop(0.5, '#8c1434'); lg.addColorStop(1, '#3a0618');
        g.fillStyle = lg; g.fillRect(fx, 0, fw + 0.5, H);
      }
      const sh = g.createLinearGradient(x0, 0, x0 + cwid, 0); sh.addColorStop(side ? 0 : 1, 'rgba(0,0,0,.55)'); sh.addColorStop(side ? 1 : 0, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.fillRect(x0, 0, cwid, H);
    }
    // 위 장식 커튼
    const vh = Math.max(14, H * 0.035);
    const vg = g.createLinearGradient(0, 0, 0, vh); vg.addColorStop(0, '#5a0a22'); vg.addColorStop(1, '#9b1a3c');
    g.fillStyle = vg; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, vh * 0.6);
    const sw = Math.max(60, W / 14); for (let x = W; x > 0; x -= sw) g.quadraticCurveTo(x - sw / 2, vh * 1.5, x - sw, vh * 0.6);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,215,110,.55)'; for (let x = sw / 2; x < W; x += sw) { g.beginPath(); g.arc(W - x, vh * 1.05, 2.2, 0, 7); g.fill(); }
    // 비네트
    const vg2 = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg2.addColorStop(0, 'rgba(0,0,0,0)'); vg2.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg2; g.fillRect(0, 0, W, H);
    return c;
  }
  /* 느린 PC: 그림 크기 70%, 불꽃 두 개까지, 꽃가루 40%. 주소에 ?bg=lite 를 붙이거나, 시작하고 잰 장면 간격의 가운데 값이 40ms(1초에 25장)보다 길면 스스로 켠다.
     발표 도중에 잰 값은 다음 시상식부터 쓴다 (이 브라우저 창을 닫을 때까지 기억) */
  const LITE = /[?&]bg=lite\b/.test(location.search), SLOW = 'sumus-cer-lite';
  const slowPc = (v) => { try { if (v) sessionStorage.setItem(SLOW, '1'); return sessionStorage.getItem(SLOW) === '1'; } catch (e) { return false; } };
  function pace(gap) {
    if (S.lite || document.hidden || S.freezeT != null) return;
    const t = T(), from = S.paced ? S.tl.win : 0.2; if (S.paced > 1 || from == null || t < from) return;
    const a = S.gaps || (S.gaps = []); a.push(gap); if (a.length < 10 || (a.length < 40 && t < from + 1.6)) return;
    const slow = a.sort((x, y) => x - y)[a.length >> 1] > 40; S.gaps = null; S.paced = (S.paced || 0) + 1;
    if (slow) { slowPc(true); if (S.paced === 1) { S.lite = true; S.dirty = true; } else S.paced = 2; }
  }
  const HOLD = 2.4;
  function frame(pn) {
    if (!S) return;
    S.raf = raf(frame); if (S.pn) pace(pn - S.pn); S.pn = pn; step(pn);
  }
  function step(pn) {
    // 느린 PC 에서 화면이 잠깐 멈추면 그만큼 시간표를 뒤로 미룬다 (1등·그림자 장면이 통째로 지나가 버리지 않게. 다 합쳐 HOLD 초까지, 폰은 reveal-wait.js LATE 만큼 더 기다림)
    let gap = pn - S.lastPn; if (gap > 200 && gap < 4000 && S.freezeT == null && !S.done && !S.o.instant && T() - gap / 1000 < S.tl.trans) { const d = Math.min(gap - 60, HOLD * 1000 - (S.held || 0)); if (d > 0) { S.held = (S.held || 0) + d; S.t0 += d; gap -= d; } }
    const dt = Math.min(0.05, Math.max(0, gap / 1000)), gapBig = gap > 450; S.lastPn = pn;
    if (S.dirty) layout();
    const t = T(), tl = S.tl;
    S.dk = tl.dark == null || t < tl.dark ? 0 : t < tl.win ? clamp((t - tl.dark) / 0.28, 0, 1) : clamp(1 - (t - tl.win) / 0.16, 0, 1);   // 불이 꺼진 정도
    if (S.stopEl) { if (t >= tl.s0 - 0.17) S.stopEl.classList.add('dim'); if (t >= tl.s0) endStop(); }
    if (t >= tl.trans && S.root.classList.contains('run')) S.root.classList.remove('run');
    headNow(t);
    for (const r of [2, 3]) if (S.plates[r] && S.plates[r]._d !== S.dk > 0.5) { S.plates[r]._d = S.dk > 0.5; S.plates[r].classList.toggle('dim', S.dk > 0.5); }
    // 사건
    if (S.stop && t >= 0) fire('stop', gapBig || t > 0.4);
    for (const k of ['dark', 'award', 'league']) if (tl[k] != null && t >= tl[k]) fire(k, gapBig || t - tl[k] > 0.5);
    tl.drums.forEach((d, i) => { if (t >= d[0]) fire('drum' + i, gapBig || t - d[0] > 0.4); });
    for (const r of [3, 2]) if (tl.reveal[r] != null && t >= tl.reveal[r]) fire('land' + r, gapBig || t - tl.reveal[r] > 0.5);
    if (tl.reveal[1] != null && t >= tl.reveal[1]) { fire('land1', true); fire('win', gapBig || t - tl.win > 0.6 || S.silentEnd); }
    if (t >= tl.table) { fire('table', gapBig || S.silentEnd); if (!S.tableOn && S.pageEls && S.pageEls.length) { S.tableOn = true; S.tbl.classList.add('on'); animRows(S.pageEls[S.page], 0.1); S.pageT = t; } else if (!S.tableOn && !S.P) { S.tableOn = true; S.tbl.classList.add('on'); } }
    if (!S.done && t >= tl.end) { S.done = true; S.doneAt = performance.now(); }
    S.seekSilent = false;
    if (S.tableOn && S.pageEls.length > 1) {
      const u = (t - S.pageT) / S.pageDur; const b = S.pgEl.querySelector('.cer-pbar b'); if (b) b.style.width = clamp(u, 0, 1) * 100 + '%';
      if (u >= 1) { S.pageT = t; flipPage(); }
    }
    S.skipEl.style.opacity = S.done ? 0 : 1;
    const mute = S.o.muted && S.o.muted(); if (S.bus) S.bus.gain.value = mute ? 0 : 0.9;
    if (S.stopEl && t < tl.s0 - 0.2 && pn - (S.drawnAt || 0) < 90) return; S.drawnAt = pn;   // 「그만!」 동안 무대는 안 보임: 미리 만들기만 띄엄띄엄 (글자가 튀는 움직임이 안 끊기게)
    draw(t, dt);
  }
  function draw(t, dt) {
    let ctx = S.ctx; const W = S.W, H = S.H, D = S.DPR;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 배경: 구운 그림(bk) → 없으면 3D 점토(b3) → 없으면 2D. 시상식 도중에 준비되면 0.6초 동안 서서히 바꾼다
    const st = bkState(), img = st === 'no' ? bg3(W, H, D) : null, has = st === 'ok' || !!img;
    if (has && S.b3t == null) { S.b3t = S.b3a != null ? performance.now() : performance.now() - 1e4; paintStars(); }
    S.b3a = has ? clamp((performance.now() - S.b3t) / 600, 0, 1) : 0; const bk = st === 'ok', b3 = S.b3a;
    if (S.root.classList.contains('bg3') !== b3 > 0) S.root.classList.toggle('bg3', b3 > 0);
    if (S.root.classList.contains('bk') !== bk) { S.root.classList.toggle('bk', bk); S.dirty = true; }
    if (b3 < 1) { if (!S.bg) S.bg = bgCanvas(); ctx.drawImage(S.bg, 0, 0); }
    if (img) { ctx.globalAlpha = b3; ctx.drawImage(img, 0, 0, S.cv.width, S.cv.height); ctx.globalAlpha = 1; }
    ctx.setTransform(D, 0, 0, D, 0, 0);
    const L = cur(), LL = L && (L.home || L), tl = S.tl, won = tl.win != null && t >= tl.win, B = bk ? bkLayers() : null, show = tl.cut != null && t >= tl.cut && t < tl.trans;
    if (won && !show && S.nextRocket && t > S.nextRocket) { S.nextRocket = t + 1.1 + rnd() * 1.9; rocket(t - tl.win < 4.5 && !S.silentEnd); }
    // 구운 무대: 배경+아치 한 장. 불꽃이 떠 있는 자리만 하늘 → 불꽃 → 아치 순서로 그린다. 어둡기와 멈춘 조명은 미리 입혀 둔 한 벌(stageSet)을 쓰고, 움직이는 조명만 매번 얹는다
    const floor = LL ? LL.floor : S.y1, veil = B ? veils(t, B, LL) : [], full = b3 >= 1 && veil.some((v) => v[1] >= 1), still = LL && !full ? lightUp(LL, t, won, floor) : null, box = B && b3 >= 1 && !full ? fwBox() : null;
    if (B && !full) {
      let a = B, b = null, u = 0, live = S.lon, sh = false; // a 위에 b 를 u 만큼 섞는다. live 움직이는 조명, sh 어둡기를 화면에 바로 입힘
      if (still && b3 >= 1) { // 1등에게 모인 조명이 멈춤: 조명까지 입힌 한 벌 → 4초쯤부터 차분한 한 벌로
        const calm = S.lq > 0 || t - tl.win > 2.05 ? stageSet('calm', B, LL, still, CALM[0], CALM[1]) : null;
        if (S.lq >= 1) { if (ready(calm)) { a = calm; live = false; S.sets.lit = S.sets.dark = null; } }
        else { const o = stageSet('lit', B, LL, still, DIM, 1); if (ready(o)) { a = o; live = false; if (calm && ready(calm) && S.lq > 0) { b = calm; u = S.lq; } } }
      }
      if (L && a === B) { // 원래 그림과 어두운 한 벌을 섞으면 그 사이 어느 밝기든 됨. 시상대가 옮겨 가는 동안은 어두운 자리도 매번 달라져서 바로 입힌다
        const k = [LL.cx[1].toFixed(1), feetY(LL, 1).toFixed(1), LL.s.toFixed(1)].join(), o = S.sets.dark, d = S.lmv || (won && !(o && o.key === k)) ? null : stageSet('dark', B, LL, k, DIM, 0), ok = d && b3 >= 1 && ready(d);
        if (!ok) sh = true; else { u = S.dim / DIM; if (u >= 0.97) a = d; else if (u > 0.02) b = d; }
      }
      const lay = (k, r) => { ctx.globalAlpha = b3; part(ctx, a[k], r); if (b) { ctx.globalAlpha = Math.min(1, u) * b3; part(ctx, b[k], r); } ctx.globalAlpha = 1; };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!box) lay('all');
      else {
        const [x0, y0, x1, y1] = box, w = S.cv.width, h = S.cv.height;
        for (const r of [[0, 0, w, y0], [0, y1, w, h - y1], [0, y0, x0, y1 - y0], [x1, y0, w - x1, y1 - y0]]) if (r[2] > 0 && r[3] > 0) lay('all', r);
        const r = [x0, y0, x1 - x0, y1 - y0]; lay('bg', r);
        ctx.save(); ctx.beginPath(); ctx.rect(...r); ctx.clip(); ctx.setTransform(D, 0, 0, D, 0, 0); drawFireworks(ctx, dt, sh || won ? 1 : 1 - 0.75 * (S.dim || 0)); ctx.restore();
        lay('arch', r);
      }
      ctx.setTransform(D, 0, 0, D, 0, 0);
      if (!box) drawFireworks(ctx, dt, 1);
      if (sh) shade(ctx, LL, S.dim);
      if (L && live) addLight(ctx);
    }
    if (full) { S.rockets.length = S.sparks.length = 0; }
    for (let i = full ? veil.findLastIndex((v) => v[1] >= 1) : 0; i < veil.length; i++) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, veil[i][1]) * b3; ctx.drawImage(veil[i][0], 0, 0); ctx.globalAlpha = 1; ctx.setTransform(D, 0, 0, D, 0, 0); }
    // 반짝이는 별 (배경 그림이면 하늘 위쪽만)
    const skyY = bk ? B.r.y + B.r.h * 0.4 : bgP(W, H).hz * 0.8;
    for (const q of B ? S.sky : S.stars) {
      const y = q.y * H; if (b3 >= 1 && y > skyY) continue;
      const a = (0.2 + 0.6 * Math.max(0, Math.sin(t * q.sp + q.p))) * (y > skyY ? 1 - b3 : 1); ctx.fillStyle = `rgba(255,240,210,${a})`; ctx.beginPath(); ctx.arc(q.x * W, y, q.r, 0, 7); ctx.fill();
    }
    if (B) lamps(ctx, B.r, t, b3 * (1 - 0.7 * S.dk) * (show ? 0.8 : 1));
    // 바닥 (2D 무대만. 그림 배경이면 모래가 바닥)
    if (b3 < 1) {
      ctx.globalAlpha = 1 - b3;
      let fg = ctx.createLinearGradient(0, floor - H * 0.02, 0, H); fg.addColorStop(0, '#1d1640'); fg.addColorStop(1, '#07061a');
      ctx.fillStyle = fg; ctx.fillRect(0, floor - 1, W, H - floor + 1);
      ctx.fillStyle = 'rgba(255,220,140,.18)'; ctx.fillRect(0, floor - 1, W, 2);
      ctx.globalAlpha = 1;
    }
    if (!B && L) { shade(ctx, LL, S.dim); if (S.lon) addLight(ctx, lerp(1, CALM[1], S.lq)); if (S.dk > 0) { ctx.globalAlpha = S.dk; nightPaint(ctx, LL); ctx.globalAlpha = 1; } }
    if (!B && show) flood(ctx, 0.5);
    if (L && won && !L.home) rays(ctx, L, t);
    // 시상대
    if (L && !L.gone) for (const r of [3, 2, 1]) if (L.cols[r]) {
      if (b3 < 1) drawBlock(ctx, L, r, t);
      if (b3 > 0) { ctx.globalAlpha = b3; if (bk) drawBaked(ctx, L, r, t); else drawCandyBlock(ctx, L, r, t); ctx.globalAlpha = 1; }
      if (!bk) bigStar(ctx, L, r, t, 1);
      footShadow(ctx, L, r, t);
    }
    if (L && won && !L.home) { const a = Math.min(1, (t - tl.win) / 0.5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, L.cx[1], feetY(L, 1), L.bw * 0.5, '#ffe6a0', 0.75 * a, L.dpt * 0.9); ctx.restore(); }
    if (B) { if (t >= tl.trans) fans(ctx, t, won); } else drawFireworks(ctx, dt, 1);
    // 여기부터는 캐릭터 위: 3D 가 켜져 있으면 3D 무대 위 캔버스(oc)에 그림 (왕관·글자·관중·폭죽·꽃가루)
    const c3 = L && !S.o.drawCharacter ? live3d() : null;
    const oc = c3 && c3.gl.parentNode === S.root ? c3.begin(W, H, D, bgP(W, H)) : null;
    if (oc) ctx = oc;
    if (L) {
      if (!L.gone) for (const r of [3, 2, 1]) if (L.cols[r]) drawPerson(ctx, L, r, t, !!oc, dt);
      // 이름표 위치
      for (const r of S.order) {
        const el = S.plates[r], c = L.cols[r], top = (blockTop(L, r) + L.bw * 0.085 + L.floor) / 2 + c.ph / 2 + c.pfs * 0.08; // top = 팻말의 아래쪽 y (앞면 가운데)
        const key = `${L.cx[r].toFixed(1)},${L.pw | 0},${top.toFixed(1)},${c.pfs.toFixed(1)}`;
        if (el._k !== key) { el._k = key; el.style.fontSize = c.pfs + 'px'; el.style.width = L.pw + 'px'; el.style.left = (L.cx[r] - L.pw / 2) + 'px'; el.style.bottom = (H - top) + 'px'; }
      }
      // 두구두구 글자
      if (S.dk > 0 && !won) {
        const fs = clamp(Math.min(H * 0.069, W * 0.05), 22, 90), W0 = word('두구두구두구…', fs, { line: '#2a1260', grad: ['#fff', '#ffe9b0'] }), a = t - tl.dark, h = L.s * L.cols[1].sk * 2.1 * 0.92;
        ctx.globalAlpha = S.dk; say(ctx, W0, L.cx[1] + Math.sin(t * 31) * fs * 0.03, Math.max(fs * 0.95, feetY(L, 1) - h - fs * 0.92), (1 + Math.sin(t * 22) * 0.03) * (a < 0.3 ? 0.7 + a : 1)); ctx.globalAlpha = 1;
      }
    }
    // 관중 실루엣 (구운 무대에서는 바다 친구 응원단 = fans)
    if (!bk && t >= tl.trans) crowd(ctx, t, won);
    if (L && won && bk && !L.gone) trophy(ctx, L, t);
    if (L && won && !L.home && t < tl.trans) pops(ctx, L, t);
    if (S.P && !S.done && t >= tl.s0 - 0.8) classmates(ctx, t, !bk);
    if (show || (tl.cut != null && t >= tl.trans && t < tl.trans + 0.3)) { drawAwards(ctx, t); drawLeague(ctx, t); }
    // 먼지, 꽃가루
    for (let i = S.dust.length - 1; i >= 0; i--) { const p = S.dust[i]; p.life += dt; if (p.life > 0.7) { S.dust.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; ctx.fillStyle = `rgba(255,240,220,${0.45 * (1 - p.life / 0.7)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.life * 2), 0, 7); ctx.fill(); }
    if (S.trickleUntil && t < S.trickleUntil && !show && rnd() < 0.5) rain(1);
    if (S.flash > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,240,200,${S.flash * 0.22})`; ctx.fillRect(0, 0, W, H); S.flash = Math.max(0, S.flash - dt * 1.5); ctx.restore(); }
    for (let i = S.parts.length - 1; i >= 0; i--) {
      const p = S.parts[i]; p.life += dt; p.vy += H * 0.9 * dt; p.vx *= Math.pow(0.35, dt); p.vy = Math.min(p.vy, H * 0.26); p.x += p.vx * dt + Math.sin(p.life * 5 + p.a) * 30 * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y > H + 20 || p.life > 10) { S.parts.splice(i, 1); continue; }
      const ca = Math.cos(p.a) * D, sa = Math.sin(p.a) * D, f = Math.cos(p.life * 8 + p.a), r = p.r * H / 860; // 팔랑팔랑
      ctx.setTransform(ca, sa, -sa * f, ca * f, p.x * D, p.y * D); ctx.fillStyle = p.c; ctx.fillRect(-r / 2, -r * 0.32, r, r * 0.64);
    }
    ctx.setTransform(D, 0, 0, D, 0, 0);
    if (oc) c3.end();
  }
  /* 무대 조명: 두구두구 = 어두워지고 조명이 이리저리 → 발표 = 그 자리로 → 1등 = 네 줄기가 한꺼번에 모이고 햇살 */
  /* 빛은 다 흐릿하니 작은 캔버스 S.lc(가로 400)에 모아 그린 뒤 한 번에 늘려 얹는다 (화면 크기 겹치기를 여러 번 하지 않게).
     돌려주는 값: 1등 조명이 다 모여 멈췄으면 그 자리의 이름표(key), 아니면 null. S.lon = 얹을 빛이 있는지 */
  function lightUp(L, t, won, floor) {
    const W = S.W, H = S.H, tl = S.tl, cx = L.cx[1], cy = feetY(L, 1) - L.s * 1.0, w = won ? t - tl.win : 0;
    const drum = !won && !S.dk && tl.drums.find(d => t >= d[0] && t < d[0] + d[1] + 0.35), side = S.order.filter(r => r !== 1 && tl.reveal[r] != null && t >= tl.reveal[r] - 0.05);
    S.lq = won ? ease((w - 2.4) / 1.6) : 0; // 0 → 1: 1등 조명이 차분해지는 정도
    // 어둡게 (1등 둘레만 밝음)
    let dim = 0; if (S.dk && !won) dim = DIM; else if (drum) dim = Math.min(1, (t - drum[0]) / 0.4) * DIM; else if (won) dim = lerp(DIM, CALM[0], S.lq); else if (t < tl.trans) dim = 0.3;
    S.dim = S.dim == null || S.freezeT != null || Math.abs(dim - S.dim) < 0.004 ? dim : S.dim + (dim - S.dim) * 0.12;
    S.lon = won || !!drum || side.length > 0; S.lfl = floor;
    S.lmv = L !== S.big && L !== S.fin; // 시상대가 옮겨 가는 중
    const key = [cx.toFixed(1), cy.toFixed(1), L.s.toFixed(1), floor | 0].join(), still = won && w >= 0.6 && !S.lmv && key === S.lkey ? key : null; S.lkey = key;
    if (!S.lon || (still && S.ldrawn === key)) return still; S.ldrawn = still;
    const lc = S.lc || (S.lc = document.createElement('canvas')), k = 400 / W, lw = 400, lh = Math.round(H * k); if (lc.width !== lw || lc.height !== lh) { lc.width = lw; lc.height = lh; }
    const ctx = S.lg || (S.lg = lc.getContext('2d')); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, lw, lh); ctx.setTransform(k, 0, 0, lh / H, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    if (won) { glow(ctx, cx, cy, L.s * 2.6, '#ffc860', 0.34 * Math.min(1, w / 0.6)); ctx.globalAlpha = 1; }
    const src = [[0.1, '#ffd0ea'], [0.36, '#fff0c4'], [0.64, '#fff0c4'], [0.9, '#c8e2ff']], y0 = -H * 0.06;
    if (drum) src.forEach(([fx, c], i) => beam(ctx, W * fx, y0, W / 2 + Math.sin(t * (2 + i * 0.45) + i * 2.1) * W * 0.34, floor - H * 0.04, H * 0.26, c, 0.42 * Math.min(1, (t - drum[0]) / 0.3)));
    for (const r of side) { // 2·3등 자리
      const a = Math.min(1, (t - tl.reveal[r] + 0.05) / 0.25) * (won ? 0.2 : 0.46); beam(ctx, L.cx[r] + (r === 2 ? -1 : 1) * W * 0.05, y0, L.cx[r], feetY(L, r) + L.dpt * 0.5, L.bw * 0.95, r === 2 ? '#cfe2ff' : '#ffd3e2', a);
    }
    if (won) { // 네 줄기가 1등에게 모임 (0.6초 뒤에는 멈춤)
      const u = easeOut(w / 0.55), ty = feetY(L, 1) + L.dpt * 0.4;
      src.forEach(([fx, c], i) => beam(ctx, W * fx, y0, lerp(W * (0.2 + i * 0.2), cx, u), ty, L.bw * (0.95 - 0.1 * (i % 2)), c, 0.36 * Math.min(1, w / 0.2)));
    }
    return still;
  }
  /* 장면마다 한 장으로 굳혀 둔 무대: night = 불 꺼짐 + 가운데 조명 하나, award = 조명 세 줄기, league = 조금 어둡게.
     흐림(blur)은 이 한 장을 만들 때만 쓴다. [그림, 진하기] 를 아래부터 돌려줌 */
  function flat(name, B, key, paint) {
    const o = S.sets[name]; if (o && o.key === key && o.B === B) return o.c;
    const c = cvs(S.cv.width, S.cv.height), g = c.getContext('2d', { alpha: false }); g.drawImage(B.all.c, 0, 0); g.setTransform(S.DPR, 0, 0, S.DPR, 0, 0); paint(g); S.sets[name] = { key, B, c }; return c;
  }
  const flood = (g, a) => { g.fillStyle = `rgba(12,5,42,${a})`; g.fillRect(0, 0, S.W, S.H); };
  function cone(g, x0, y0, x1, y1, w0, w1, c, a) { // 위에서 아래로 넓어지는 조명
    g.save(); g.globalCompositeOperation = 'lighter'; if ('filter' in g) g.filter = `blur(${7 * S.DPR * S.H / 900}px)`; const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, rgba(c, a)); q.addColorStop(1, rgba(c, a * 0.35));
    g.fillStyle = q; g.beginPath(); g.moveTo(x0 - w0, y0); g.lineTo(x0 + w0, y0); g.lineTo(x1 + w1, y1); g.lineTo(x1 - w1, y1); g.fill(); g.restore();
  }
  const lum = (g, x, y, rx, ry, c, a) => { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, rx, c, a * g.globalAlpha, ry); g.restore(); };
  function nightPaint(g, L) {
    const x = L.cx[1], y = feetY(L, 1), k = L.s * L.cols[1].sk / 115; flood(g, 0.74); if (S.sets && g === S.ctx) { lum(g, x, y - 130 * k, 330 * k, 300 * k, '#ff9e5e', 0.5); return; }
    cone(g, x, -40 * k, x, y + 20 * k, 40 * k, L.bw * 0.54, '#ffe3a6', 0.62); lum(g, x, y - 130 * k, 380 * k, 340 * k, '#ff9e5e', 0.6); lum(g, x, y - 130 * k, 240 * k, 230 * k, '#fff0b8', 0.8);
  }
  const awardAt = (i) => { const n = S.awards.length, k = Math.min(S.H / 900, S.W / 1500); return { k, x: S.W / 2 + (i - (n - 1) / 2) * 440 * k, y: S.H * 0.72, m: i - (n - 1) / 2 }; };
  function veils(t, B, L) {
    const tl = S.tl, out = [], id = [S.W, S.H, S.DPR, L ? [L.cx[1], feetY(L, 1), L.s].map(v => v.toFixed(1)) : ''].join(), off = 1 - clamp((t - tl.trans) / 0.4, 0, 1);
    if (S.o.instant || S.done && t > tl.trans + 0.5) return out;
    if (tl.dark != null && t > 0.12 && t < tl.win + 0.2) { const c = flat('night', B, id, (g) => nightPaint(g, L)); if (S.dk > 0) out.push([c, S.dk]); } else S.sets.night = null;
    if (tl.award != null && t > tl.award - 0.9 && t < (tl.league != null ? tl.trans : tl.trans + 0.4)) {
      const c = flat('award', B, id, (g) => { flood(g, 0.46); S.awards.forEach((a, i) => { const p = awardAt(i), col = window.AWARDS ? AWARDS.of(a.icon).c : '#ffb020', k = p.k; cone(g, p.x + p.m * 60 * k, -50 * k, p.x, p.y + 6 * k, 26 * k, 150 * k, '#fff0c4', 0.42); lum(g, p.x, p.y - 90 * k, 230 * k, 210 * k, col, 0.5); lum(g, p.x, p.y, 190 * k, 40 * k, '#ffe6b0', 0.7); }); });
      const a = Math.min(clamp((t - tl.award) / 0.25, 0, 1), off); if (a > 0) out.push([c, a]);
    } else S.sets.award = null;
    if (tl.league != null && t > tl.league - 0.9 && t < tl.trans + 0.4) { const c = flat('league', B, id, (g) => flood(g, 0.5)), a = Math.min(clamp((t - tl.league) / 0.25, 0, 1), off); if (a > 0) out.push([c, a]); } else S.sets.league = null;
    return out;
  }
  // 무대 한 벌(all 배경+아치 · bg 하늘 · arch 아치)에 어둡기 dim 과 멈춘 조명을 입혀 둔 것. 자리(key)가 바뀔 때만 만든다
  function stageSet(name, B, L, key, dim, li) {
    const o = S.sets[name]; if (o && o.key === key && o.B === B) return o;
    const cs = o ? o.cs : {}, n = { key, B, cs }; n.make = (k) => {
      const src = B[k].c, c = cs[k] || (cs[k] = document.createElement('canvas')), g = c.getContext('2d', { alpha: k === 'arch' });
      if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0); g.setTransform(S.DPR, 0, 0, S.DPR, 0, 0);
      g.globalCompositeOperation = k === 'arch' ? 'source-atop' : 'source-over'; shade(g, L, dim); if (li) addLight(g, li);
      if (k === 'arch' && li) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0); } // 아치 밖으로 나간 빛은 지움
      n[k] = { c }; light('nib', 1, 1, () => {}).getContext('2d').drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1); // 한 점만 써 보면 이 자리에서 다 그려짐 (안 그러면 세 장이 처음 쓰일 때 한꺼번에 그려져 멈칫함)
    };
    return (S.sets[name] = n);
  }
  function ready(o) { for (const k of ['all', 'bg', 'arch']) if (!o[k]) { o.make(k); return false; } return true; } // 한 장면에 한 장씩만 만들어 멈칫하지 않게. 다 되면 true
  function part(g, o, r) { if (r) g.drawImage(o.c, r[0], r[1], r[2], r[3], r[0], r[1], r[2], r[3]); else g.drawImage(o.c, 0, 0); } // 점 단위로 1:1
  const CALM = [0.18, 0.66]; // 발표 4초 뒤의 어둡기, 조명 세기
  const DIM = 0.58; // 가장 어두울 때
  function shade(g, L, a) { // 1등 둘레만 밝게 남기고 어둡게
    if (a < 0.01) return; const R = Math.max(S.W, S.H) * 1.3, x = L.cx[1], y = feetY(L, 1) - L.s; g.globalAlpha = a; g.drawImage(holeOf(), x - R, y - R, R * 2, R * 2); g.globalAlpha = 1;
  }
  function addLight(g, a) { g.globalCompositeOperation = 'lighter'; if (a) g.globalAlpha = a; const f = Math.min(1, (S.lfl + S.H * 0.03) / S.H); g.drawImage(S.lc, 0, 0, S.lc.width, S.lc.height * f, 0, 0, S.W, S.H * f); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  function rays(ctx, L, t) { // 1등 뒤 햇살 (천천히 돎)
    const w = t - S.tl.win, a = Math.min(1, w / 0.2) * (1 + 0.45 * Math.exp(-w * 2.6)) * lerp(1, 0.62, S.lq || 0), R = S.H * (0.86 + 0.02 * Math.sin(t * 2)) * (0.45 + 0.55 * easeOut(w / 0.5)); // 확 켜졌다가, 발표가 끝나면 은은하게
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(L.cx[1], feetY(L, 1) - L.s * 1.2); ctx.rotate(t * 0.1); ctx.globalAlpha = Math.min(1, 0.46 * a); ctx.drawImage(raysOf(), -R, -R, R * 2, R * 2); ctx.restore();
  }
  function lamps(ctx, R, t, al) { // 등불이 차례로 은은하게
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    LAMPS.forEach(([x, y, c], i) => { const a = 0.3 + 0.3 * Math.sin(t * 2.2 - (i % 5) * 0.8); glow(ctx, R.x + x * R.w, R.y + y * R.h, R.h * 0.055, c, a * al); });
    ctx.restore();
  }
  const footOf = () => light('foot', 128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(70,20,60,1)'); q.addColorStop(0.5, 'rgba(70,20,60,.75)'); q.addColorStop(1, 'rgba(70,20,60,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  function footShadow(ctx, L, r, t) { // 캐릭터 발밑 그림자 (시상대 윗면). 뛰면 작고 옅게
    const tr = S.tl.reveal[r]; if (tr == null || t < tr - (r === 1 ? 0 : 0.3)) return;
    const s = L.s * L.cols[r].sk, up = clamp((t < tr ? 1 - (t - tr + 0.42) / 0.42 : r === 1 ? S.air || 0 : 0), 0, 1), k = 1 - up * 0.5;
    ctx.globalAlpha = 0.34 * k; ctx.drawImage(footOf(), L.cx[r] - s * 0.8 * k, feetY(L, r) - s * 0.17 * k, s * 1.6 * k, s * 0.34 * k); ctx.globalAlpha = 1;
  }
  // 구운 시상대: 윗판·바닥 모서리는 그대로, 가운데 몸통만 높이에 맞춰 늘림. 크기가 바뀔 때만 다시 만듦 (밝음 / 발표 전 어두움)
  function blockImg(r, bw, hb, dark) {
    const key = `${r}${dark ? 'd' : ''}`, id = `${bw.toFixed(1)},${hb.toFixed(1)}`, o = S.blk[key]; if (o && o.id === id) return o;
    const q = BITS['pod' + r], D = S.DPR, k = bw * POD.lidK / q[2], topSrc = q[3] - POD.lid * q[2], h = hb + topSrc * k, c = (o && o.c) || document.createElement('canvas');
    c.width = Math.ceil(q[2] * k * D) + 2; c.height = Math.ceil(h * D) + 2; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.setTransform(k * D, 0, 0, k * D, 1, 1);
    const top = Math.round(q[3] * POD.cutT), bot = Math.round(q[3] * POD.cutB), H = h / k;
    g.drawImage(BK.bits, q[0], q[1], q[2], top, 0, 0, q[2], top + 0.5);
    g.drawImage(BK.bits, q[0], q[1] + top, q[2], q[3] - top - bot, 0, top, q[2], H - top - bot + 0.5);
    g.drawImage(BK.bits, q[0], q[1] + q[3] - bot, q[2], bot, 0, H - bot, q[2], bot);
    if (dark) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(30,16,86,.5)'; g.fillRect(0, 0, c.width, c.height); }
    return (S.blk[key] = { id, c, w: c.width / D, h: c.height / D });
  }
  const POD = { lidK: 2.84 / 2.7, lid: 1.9 / 2.84, cutT: 0.34, cutB: 0.12 }; // lid: 그림에서 윗판 앞 모서리까지의 높이 / 그림 폭
  function drawBaked(ctx, L, r, t) {
    const cx = L.cx[r], bw = L.bw, hb = L.cols[r].hb, bot = L.floor, tr = S.tl.reveal[r], lit = tr != null && t >= tr, al = ctx.globalAlpha;
    // 모래 위 접촉 그림자
    glowShadow(ctx, cx + bw * 0.03, bot, bw * 0.68, Math.max(8, bw * 0.075));
    const up = lit ? clamp((t - tr) / 0.3, 0, 1) : 0, on = r === 1 ? Math.max(up, 0.55 * S.dk) : up * (1 - S.dk), one = (dark, a) => { if (a <= 0) return; const b = blockImg(r, bw, hb, dark); ctx.globalAlpha = al * a; ctx.drawImage(b.c, cx - b.w / 2, bot - b.h + 1, b.w, b.h); ctx.globalAlpha = al; };   // on = 불이 켜진 정도
    if (on < 1) one(true, 1); one(false, on);
    bigStar(ctx, L, r, t, al);
    // 윗판 앞 모서리의 전구 (차례로 반짝. 1등 발표 뒤에는 빠르게)
    const won = S.tl.win != null && t >= S.tl.win, n = Math.max(7, Math.round(bw / (S.H * 0.042))), y = blockTop(L, r) + bw * 0.036, R = Math.min(bw * 0.019, S.H * 0.0085), x0 = cx - bw * 0.5, st = bw / (n - 1);
    for (let i = 0; i < n; i++) { const on = (r === 1 ? lit || S.dk > 0.5 : lit && S.dk < 0.5) ? ((i + Math.floor(t * (won ? 6 : 2.5))) % 3 === 0 ? 1 : 0.55) : 0.12, x = x0 + i * st;
      ctx.globalAlpha = al; ctx.fillStyle = '#e09a2c'; ctx.beginPath(); ctx.arc(x, y + R * 0.18, R * 1.08, 0, 7); ctx.fill(); ctx.fillStyle = on > 0.9 ? '#fffbe0' : on > 0.3 ? '#ffe27a' : '#b98a5a'; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      if (on > 0.3) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, R * (on > 0.9 ? 4.2 : 2.8), '#ffcf5a', al * on * 0.75); ctx.globalCompositeOperation = 'source-over'; } }
    ctx.globalAlpha = al;
  }
  function glowShadow(ctx, x, y, rx, ry) { const a = ctx.globalAlpha; ctx.globalAlpha = a * 0.6; ctx.drawImage(light('gs', 128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(66,22,70,1)'); q.addColorStop(0.72, 'rgba(66,22,70,.72)'); q.addColorStop(1, 'rgba(66,22,70,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = a; }
  // 발표 전 앞면의 큰 별 숫자. 발표되면 팻말(이름·점수)로 바뀐다
  function bigStar(ctx, L, r, t, al) {
    const tr = S.tl.reveal[r], u = tr == null ? 0 : (t - tr - 0.08) / 0.25; if (u >= 1) return;
    const top = blockTop(L, r) + L.bw * 0.085, h = L.floor - top, R = Math.min(h * 0.42, L.bw * 0.2) * (1 + Math.max(0, u) * 0.35), y = top + h * 0.5, lit = (tr != null && t >= tr) || (r === 1 && S.dk > 0);
    ctx.globalAlpha = al * (u > 0 ? 1 - u : lit ? 1 : 0.8);
    if (BK.ok) { const q = BITS['star' + r]; bit(ctx, 'star' + r, L.cx[r] - R, y - R * q[3] / q[2], R * 2, R * 2 * q[3] / q[2]); } else vecStar(ctx, L.cx[r], y, R, r);
    ctx.globalAlpha = al;
  }
  function vecStar(ctx, x, y, R, r) {
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = R * 0.2; starPath(ctx, x, y, R * 0.92, R * 0.48); ctx.fillStyle = ctx.strokeStyle = '#fffaf0'; ctx.stroke(); ctx.fill();
    ctx.font = `900 ${R * 0.8}px Pretendard, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = MET[r].ink; ctx.fillText(String(r), x, y + R * 0.1); ctx.restore();
  }
  function trophy(ctx, L, t) { // 1등 발표 0.4초 뒤 시상대 위에 뿅
    const w = t - S.tl.win - 0.4; if (w < 0) return;
    const u = Math.min(1, w / 0.45), k = u < 1 ? easeOut(u) * (1 + 0.35 * Math.sin(u * Math.PI)) : 1, h = L.s * 1.02, x = L.cx[1] + L.bw * 0.355, y = feetY(L, 1) + L.dpt * 0.3;
    ctx.save(); ctx.globalAlpha = 0.35; ctx.drawImage(footOf(), x - h * 0.4, y - h * 0.09, h * 0.8, h * 0.18); ctx.globalAlpha = 1;
    ctx.translate(x, y); ctx.scale(k, k * (1 + 0.02 * Math.sin(t * 3))); bitC(ctx, 'cup', 0, 0, h);
    const tw = Math.max(0, Math.sin(t * 2.6)); if (tw > 0.05) { ctx.globalAlpha = tw; ctx.fillStyle = '#fff'; ctx.translate(-h * 0.2, -h * 0.8); ctx.rotate(t); ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = (i % 2 ? 0.03 : 0.13) * h * tw; ctx.lineTo(Math.cos(i * Math.PI / 4) * rr, Math.sin(i * Math.PI / 4) * rr); } ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function fans(ctx, t, won) { // 마지막 화면의 바다 친구 응원단: 버튼 양옆에서 콩콩
    const W = S.W, H = S.H, h = H * 0.098, rise = S.done ? 0 : (1 - easeOut((t - S.tl.trans) / 0.5)) * h * 1.6, gap = h * 1.12, l = S.barBox ? S.barBox.l - h * 0.7 : W * 0.3, r = S.barBox ? S.barBox.r + h * 0.7 : W * 0.7, ks = ['f_star', 'f_seal', 'f_fish', 'f_crab'];
    const one = (x, i) => { const sp = won ? 5.2 : 2.6, ph = Math.abs(Math.sin(t * sp + i * 1.3)), up = ph * h * (won ? 0.26 : 0.07), sq = 1 + (1 - ph) * (won ? 0.07 : 0.03), y = H * 0.985 + (i % 2) * h * 0.06 + rise, n = ks[(i * 3 + 1) % 4], hh = h * (n === 'f_crab' ? 0.8 : n === 'f_fish' ? 0.82 : 1);
      glowShadow(ctx, x, y, h * 0.5 * (1 - ph * 0.25), h * 0.1); ctx.save(); ctx.translate(x, y - up); ctx.rotate(Math.sin(t * sp + i * 1.3) * (won ? 0.12 : 0.04)); ctx.scale(sq, 2 - sq); bitC(ctx, n, 0, 0, hh); ctx.restore(); };
    const E = endFriends(); if (E) return friends(ctx, t, E, rise);
    for (let x = h * 0.75, i = 0; x < l && i < 7; x += gap, i++) one(x, i);
    for (let x = W - h * 0.75, i = 3; x > r && i < 10; x -= gap, i++) one(x, i);
  }
  function friends(ctx, t, E, rise) { // 마지막 화면의 반 친구들. 특별상·리그 장면이 없었으면 서 있던 자리에서 그대로 버튼 옆으로
    const w = t - S.tl.trans, stay = S.tl.cut == null && !S.done && w < 0.5 ? ease(clamp(w / 0.5, 0, 1)) : null, from = stay != null ? new Map(people().list.map(p => [p.i, p])) : null; if (stay != null) rise = 0;
    for (const [x, k] of E.fans) { const n = ['f_star', 'f_seal', 'f_fish', 'f_crab'][(k * 3 + 1) % 4], ph = Math.abs(Math.sin(t * 5.2 + k * 1.3)), y = S.H * 0.985 + rise, a = stay == null ? 1 : stay; ctx.globalAlpha = a; glowShadow(ctx, x, y, E.fh * 0.5, E.fh * 0.1); ctx.save(); ctx.translate(x, y - ph * E.fh * 0.12); ctx.rotate(Math.sin(t * 5.2 + k) * 0.1); bitC(ctx, n, 0, 0, E.fh * (n === 'f_crab' ? 0.8 : n === 'f_fish' ? 0.82 : 1)); ctx.restore(); ctx.globalAlpha = 1; }
    for (const p of E.list) {
      const e = S.rest[p.i], f = from && from.get(p.i), x = f ? lerp(f.x, p.x, stay) : p.x, y = (f ? lerp(f.y, E.y, stay) : E.y) + rise, h = f ? lerp(f.h, E.h, stay) : E.h;
      const clap = w < 5 || (Math.floor(t / 1.4) + p.i) % 3 === 0; cheer(ctx, e, p.i, x, y, h, t, { hop: 0.05, clap, still: false });
      const g = pill(String(e.name || ''), E.fs, e.color); ctx.drawImage(g.c, x - g.w / 2, y + E.fs * 0.15, g.w, g.h);
    }
  }
  function drawBlock(ctx, L, r, t) {
    const m = MET[r], cx = L.cx[r], bw = L.bw, top = blockTop(L, r), bot = L.floor, d = L.dpt;
    const lit = S.tl.reveal[r] != null && t >= S.tl.reveal[r] ? 1 : 0.45;
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx, bot, bw * 0.6, Math.max(4, d * 0.5), 0, 0, 7); ctx.fill();
    // 윗면
    ctx.beginPath(); ctx.moveTo(cx - bw / 2, top); ctx.lineTo(cx + bw / 2, top); ctx.lineTo(cx + bw / 2 - d * 0.8, top - d); ctx.lineTo(cx - bw / 2 + d * 0.8, top - d); ctx.closePath();
    const tg = ctx.createLinearGradient(0, top - d, 0, top); tg.addColorStop(0, m.c[0]); tg.addColorStop(1, m.top); ctx.fillStyle = tg; ctx.fill();
    // 앞면
    const fg = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
    fg.addColorStop(0, m.c[3]); fg.addColorStop(0.12, m.c[2]); fg.addColorStop(0.35, m.c[1]); fg.addColorStop(0.5, m.c[0]); fg.addColorStop(0.68, m.c[1]); fg.addColorStop(0.9, m.c[2]); fg.addColorStop(1, m.c[3]);
    ctx.fillStyle = fg; ctx.fillRect(cx - bw / 2, top, bw, bot - top);
    const vg = ctx.createLinearGradient(0, top, 0, bot); vg.addColorStop(0, 'rgba(255,255,255,.18)'); vg.addColorStop(0.15, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = vg; ctx.fillRect(cx - bw / 2, top, bw, bot - top);
    // 반짝임 (지나가는 빛)
    const ph = ((t * 0.35 + r * 0.31) % 1.6) - 0.3;
    if (ph > -0.3 && ph < 1.3) {
      ctx.save(); ctx.beginPath(); ctx.rect(cx - bw / 2, top - d, bw, bot - top + d); ctx.clip();
      const sx = cx - bw / 2 + ph * bw, sg = ctx.createLinearGradient(sx - bw * 0.15, 0, sx + bw * 0.15, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.4)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.transform(1, 0, -0.35, 1, (top + bot) / 2 * 0.35, 0); ctx.fillRect(sx - bw * 0.2, top - d, bw * 0.4, bot - top + d); ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - bw / 2, top + 0.5); ctx.lineTo(cx + bw / 2, top + 0.5); ctx.stroke();
    if (lit < 1) { ctx.fillStyle = 'rgba(6,6,26,.45)'; ctx.beginPath(); ctx.moveTo(cx - bw / 2, top); ctx.lineTo(cx - bw / 2 + d * 0.8, top - d); ctx.lineTo(cx + bw / 2 - d * 0.8, top - d); ctx.lineTo(cx + bw / 2, top); ctx.lineTo(cx + bw / 2, bot); ctx.lineTo(cx - bw / 2, bot); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  // 3D 배경용 시상대: 사탕색 점토 블록 + 하얀 윗판 + 하얀 별 안에 순위 숫자 (bd-cer 시안과 같은 모양)
  function rrect(ctx, x, y, w, h, rad) {
    rad = Math.max(0, Math.min(rad, w / 2, h / 2)); ctx.beginPath();
    ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
  }
  function starPath(ctx, x, y, R, ri) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
  function drawCandyBlock(ctx, L, r, t) {
    const col = CANDY[r], cx = L.cx[r], bw = L.bw, top = blockTop(L, r), bot = L.floor, d = L.dpt, h = bot - top, x0 = cx - bw / 2;
    const lit = S.tl.reveal[r] != null && t >= S.tl.reveal[r];
    const sh = Math.max(4, Math.min(d * 0.62, h * 0.2)), rad = Math.min(bw * 0.07, h * 0.18), ex = bw * 0.025;
    ctx.save();
    // 모래 위 접촉 그림자
    const sg0 = ctx.createRadialGradient(cx, bot, 0, cx, bot, bw * 0.66);
    sg0.addColorStop(0, 'rgba(110,50,80,.42)'); sg0.addColorStop(0.7, 'rgba(110,50,80,.16)'); sg0.addColorStop(1, 'rgba(110,50,80,0)');
    ctx.fillStyle = sg0; ctx.save(); ctx.translate(cx, bot); ctx.scale(1, Math.max(6, d * 0.9) / (bw * 0.66)); ctx.translate(-cx, -bot); ctx.beginPath(); ctx.arc(cx, bot, bw * 0.66, 0, 7); ctx.fill(); ctx.restore();
    // 몸통 (왼쪽 위에서 빛)
    const bg = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
    bg.addColorStop(0, IQ_shade(col, -0.2)); bg.addColorStop(0.07, IQ_shade(col, 0.1)); bg.addColorStop(0.3, IQ_shade(col, 0.2)); bg.addColorStop(0.62, col); bg.addColorStop(0.93, IQ_shade(col, -0.14)); bg.addColorStop(1, IQ_shade(col, -0.3));
    rrect(ctx, x0, top, bw, h, rad); ctx.fillStyle = bg; ctx.fill();
    ctx.save(); ctx.clip();
    const vg = ctx.createLinearGradient(0, top, 0, bot); vg.addColorStop(0, 'rgba(60,20,60,.22)'); vg.addColorStop(0.16, 'rgba(60,20,60,0)'); vg.addColorStop(0.72, 'rgba(60,20,60,0)'); vg.addColorStop(1, 'rgba(70,20,60,.3)');
    ctx.fillStyle = vg; ctx.fillRect(x0, top, bw, h);
    // 지나가는 반짝임
    const ph = ((t * 0.35 + r * 0.31) % 1.6) - 0.3;
    if (ph > -0.3 && ph < 1.3) {
      const sx = x0 + ph * bw, g2 = ctx.createLinearGradient(sx - bw * 0.15, 0, sx + bw * 0.15, 0);
      g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, 'rgba(255,255,255,.28)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2; ctx.transform(1, 0, -0.35, 1, (top + bot) / 2 * 0.35, 0); ctx.fillRect(sx - bw * 0.2, top, bw * 0.4, h);
    }
    ctx.restore();
    // 하얀 윗판: 앞면 + 윗면
    const sx0 = x0 - ex, sw = bw + ex * 2, ins = d * 0.8;
    rrect(ctx, sx0, top - sh * 0.35, sw, sh, Math.min(sh * 0.45, rad));
    const fg = ctx.createLinearGradient(0, top - sh * 0.35, 0, top + sh * 0.65); fg.addColorStop(0, '#fbf7ff'); fg.addColorStop(1, '#ddd2ec');
    ctx.fillStyle = fg; ctx.fill();
    const ty = top - sh * 0.35, tr = Math.min(d * 0.35, sh * 0.6);
    ctx.beginPath(); ctx.moveTo(sx0 + tr, ty + 0.5); ctx.lineTo(sx0 + sw - tr, ty + 0.5); ctx.lineTo(sx0 + sw - ins, ty - d); ctx.lineTo(sx0 + ins, ty - d); ctx.closePath();
    const tg = ctx.createLinearGradient(0, ty - d, 0, ty); tg.addColorStop(0, '#f1ecfb'); tg.addColorStop(1, '#ffffff');
    ctx.fillStyle = tg; ctx.strokeStyle = tg; ctx.lineJoin = 'round'; ctx.lineWidth = tr * 1.2; ctx.stroke(); ctx.fill();
    // 윗판 아래 그늘
    const ug = ctx.createLinearGradient(0, top + sh * 0.65, 0, top + sh * 0.65 + Math.max(4, h * 0.08)); ug.addColorStop(0, 'rgba(70,20,70,.28)'); ug.addColorStop(1, 'rgba(70,20,70,0)');
    ctx.fillStyle = ug; ctx.fillRect(x0 + 1, top + sh * 0.65, bw - 2, Math.max(4, h * 0.08));
    if (!lit) { // 아직 발표 전: 어둡게
      ctx.fillStyle = 'rgba(28,18,72,.45)'; rrect(ctx, x0, top, bw, h, rad); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx0 + tr, ty); ctx.lineTo(sx0 + sw - tr, ty); ctx.lineTo(sx0 + sw - ins, ty - d); ctx.lineTo(sx0 + ins, ty - d); ctx.closePath(); ctx.fill();
      rrect(ctx, sx0, top - sh * 0.35, sw, sh, Math.min(sh * 0.45, rad)); ctx.fill();
    }
    ctx.restore();
  }
  // #rrggbb 를 밝게(+)/어둡게(-)
  function IQ_shade(hex, a) {
    const n = parseInt(hex.slice(1), 16); let rr = n >> 16, gg = (n >> 8) & 255, bb = n & 255;
    const f = (v) => Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a));
    return `rgb(${f(rr)},${f(gg)},${f(bb)})`;
  }
  // 1등이 추는 춤 (3D 일 때, public/clay/emotes.js). 사람마다 정해짐
  const DANCE = ['jump', 'spin', 'groove', 'hearts', 'v'];
  function dance(e, dt) {
    const c = L3.core, a = c.actors.get(pid(e, 0)); if (!a || !a.api || !a.api.group.visible || !S.play) return null;
    if (!S.em) { try { S.em = S.play(c.T, a.api, DANCE[hashId(e.id != null ? e.id : e.name) % DANCE.length], { loop: true }); } catch (x) { S.play = null; return null; } }
    S.em.update(dt); return a.api;
  }
  // 3D 몸의 한 점이 화면 어디인지 (cerCam 과 같은 정사영)
  function spot3(o, y) { const T3 = L3.core.T, v = o.localToWorld(new T3.Vector3(0, y, 0)), u = S.H / 10.5, e = 26 * Math.PI / 180; return [S.W / 2 + u * v.x, bgP(S.W, S.H).gy - u * (v.y * Math.cos(e) - v.z * Math.sin(e))]; }
  const EARS = { bunny: 0.75, cat: 0.91, tiger: 0.96, bear: 0.95, panda: 0.96, koala: 0.96, fox: 0.86, frog: 0.95 };   // 그림 캐릭터의 머리 높이 ÷ 귀까지의 키 (왕관 자리)
  function drawPerson(ctx, L, r, t, use3d, dt) {
    const tl = S.tl, tr = tl.reveal[r], e = S.podium[r - 1], s = L.s * L.cols[r].sk, x = L.cx[r], fy = feetY(L, r), h = s * 2.1 * 0.92, won = tl.win != null && t >= tl.win, pic = S.pic || (S.pic = {}), own = !S.o.drawCharacter && window.AV;
    if (r === 1 && !won) { // 불 꺼진 무대의 그림자: 누구인지는 아직 물음표
      if (S.dk <= 0 || !own) return; const p = pic.star || (pic.star2 = pic.star2 && pic.star2.real ? pic.star2 : avPic(e, h, 'idle', 'shadow', STAR_RIM)), b = Math.sin(t * 9) * 0.012;
      if (use3d) L3.core.put(pid(e, 0), e.av, { x: S.W / 2, y: fy, s: 0.6, mood: 'happy', still: true, seed: hashId(e.id) });   // 그림자 뒤에 아주 작게 한 번 그려 둠: 불이 켜질 때 멈칫하지 않게
      stand(ctx, p, x, fy, h, { a: S.dk, sx: 1 - b, sy: 1 + b }); const q = word('?', h * 0.56, { line: '#5a2f9a', lw: 0.12, grad: ['#fff7cf', '#ffc94a'] });
      ctx.globalAlpha = S.dk; say(ctx, q, x, fy - h * 0.46 + Math.sin(t * 9) * h * 0.012, 1 + Math.sin(t * 6) * 0.05); ctx.globalAlpha = 1; return;
    }
    if (tr == null || t < tr - (r === 1 ? 0 : 0.42)) return;
    const face = r === 3 ? -1 : 1, dim = r !== 1 && S.dk > 0 && own ? pic['wow' + r] || (pic['w' + r] = pic['w' + r] && pic['w' + r].real ? pic['w' + r] : avPic(e, h, 'wow@' + face * 60, 'dark', DARK_RIM)) : null, br = 1 + Math.sin(t * 3 + r) * 0.008;
    if (dim && S.dk >= 1) { stand(ctx, dim, x, fy, h, { sy: br, sx: 2 - br }); return; }
    lit(); if (dim) stand(ctx, dim, x, fy, h, { a: S.dk, sy: br, sx: 2 - br });
    function lit() {
      let y = fy, sx = 1, sy = 1, pose = 'idle';
      const u = r === 1 ? 1 : (t - (tr - 0.42)) / 0.42; // 2·3등은 하늘에서 떨어지고, 1등은 그림자가 서 있던 자리에서 밝혀짐
      if (u < 1) y = fy - (1 - u * u) * (fy + s * 3);
      else {
        const v = (t - tr) / 0.28; if (v < 1) { const k = Math.sin(Math.PI * v); sy = 1 - 0.22 * k; sx = 1 + 0.16 * k; }
        if (won && t > tl.win + 0.15) {
          const w = t - tl.win;
          if (r === 1) { pose = 'cheer'; y = fy - Math.abs(Math.sin(w * Math.PI * 1.7)) * s * 0.45; }
          else { pose = 'clap'; y = fy - Math.abs(Math.sin(w * 6 + r)) * s * 0.06; }
        } else if (r !== 1 && t > tr + 0.3) pose = 'wave';
      }
      if (r === 1) S.air = (fy - y) / s;
      // 3D: 발 자리 = 시상대 윗면, 떨어지기는 lift 로. 찌그러짐(sx·sy)은 motion.js 의 착지 동작이, 1등의 춤은 emotes.js 가 대신함
      const go = use3d && r === 1 && !!S.play, dark = S.dk > 0;
      if (use3d && L3.core.put(pid(e, r - 1), e.av, { x, y: fy, s, lift: go ? 0 : Math.max(0, fy - y), face: r === 1 ? 0 : face, mood: u < 1 || dark ? 'wow' : 'happy', still: true, seed: hashId(e.id) })) {
        if (r === 1) {
          const a = go ? dance(e, dt || 0.016) : null, act = a || (L3.core.actors.get(pid(e, 0)) || {}).api;
          if (act && act.crownAnchor && act.group.visible) { act.group.updateMatrixWorld(true); const p = spot3(act.crownAnchor, 0), q = spot3(act.crownAnchor, 0.4); S.air = a ? clamp(a.emote.position.y * 1.4, 0, 1) : S.air; crown(ctx, p[0], p[1] + s * 0.06, s, t, Math.min(1, (t - tr) / 0.3), Math.atan2(q[0] - p[0], p[1] - q[1])); }
          else crown(ctx, x, y - s * 1.8, s, t, Math.min(1, (t - tr) / 0.3));
        }
        return;
      }
      const ph = t * 1 + r;
      const arms = pose === 'cheer' ? [2.55 + 0.3 * Math.sin(t * 9), -(2.55 + 0.3 * Math.sin(t * 9 + 1.3))]
        : pose === 'clap' ? (() => { const th = 1.05 + 0.32 * (0.5 + 0.5 * Math.sin(t * 15 + r)); return [-th, th]; })()
        : pose === 'wave' ? (face > 0 ? [0.15 * -1, -(2.4 + 0.35 * Math.sin(t * 7))] : [2.4 + 0.35 * Math.sin(t * 7), 0.15]) : null;
      const sway = r === 1 && pose === 'cheer' ? Math.sin((t - tl.win) * Math.PI * 1.7) * 0.09 : 0;
      ctx.save(); ctx.translate(x, y); if (sway) ctx.rotate(sway); ctx.scale(sx, sy); ctx.translate(-x, -y);
      const opts = Object.assign({ seed: e.id, av: e.av, noShadow: true }, S.o.charOpts || {}, arms ? { arms } : {}, pose === 'clap' ? { pose: 'clap' } : {}); // av: 말랑 캐릭터, arms 가 있으면 기쁜 표정, 그림자는 footShadow 가 시상대 윗면에 그림
      try {
        if (S.o.drawCharacter) S.o.drawCharacter(ctx, x, y, s, e, ph, pose, face, opts);
        else if (window.IQ && IQ.drawChar) { const dr = () => IQ.drawChar(ctx, x, y, s, e.color, ph, false, face, '', opts); if (window.AV && AV.withLook) AV.withLook('night', dr); else dr(); }   // 2D 그림도 밤 무대 빛깔로
        else fallbackChar(ctx, x, y, s, e.color);
      } catch (err) { fallbackChar(ctx, x, y, s, e.color); }
      if (r === 1) { const av = own ? AV.of(e) : {}; crown(ctx, x, y - h * (av.hat ? 0.97 : EARS[av.animal] || 0.97) + s * 0.1, s, t, Math.min(1, (t - tr) / 0.3), 0); }
      ctx.restore();
    }
  }
  function pops(ctx, L, t) { // 1등 둘레의 움직임 선과 반짝이 별
    const s = L.s * L.cols[1].sk, x = L.cx[1], y = feetY(L, 1) - s * 1.05, w = t - S.tl.win, a = clamp(w / 0.25, 0, 1) * (0.35 + 0.65 * Math.abs(Math.sin(w * Math.PI * 1.7)));
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round'; ctx.globalAlpha = a;
    for (const k of [-1, 1]) for (const rr of [1.42, 1.66]) { ctx.beginPath(); ctx.arc(x, y, s * rr, k < 0 ? Math.PI * 0.9 : -0.3, k < 0 ? Math.PI * 1.1 : 0.3); ctx.stroke(); }
    ctx.fillStyle = '#fff3b8'; [[-1.5, -0.95, 0.25], [1.62, -0.7, 0.2], [-1.85, 0.5, 0.16], [1.98, 0.62, 0.2]].forEach(([dx, dy, z], i) => { const q = s * z * (0.55 + 0.45 * Math.sin(t * 5 + i * 1.9)); ctx.globalAlpha = clamp(w / 0.25, 0, 1); ctx.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? q * 0.28 : q, an = 0.3 + j * Math.PI / 4; ctx.lineTo(x + dx * s + Math.cos(an) * rr, y + dy * s + Math.sin(an) * rr); } ctx.fill(); });
    ctx.restore();
  }

  /* 맨 앞줄 그리기. 어두운 뒷모습(둘레 빛)은 사람마다 한 장씩 미리 만들어 두고 얹기만 한다 */
  function pill(tx, fs, col) { // 이름표
    const k = ['pill', tx, fs.toFixed(1), col, S.DPR].join('|'); if (S.words[k]) return S.words[k];
    const font = `800 ${fs}px ${BODY}`, w = textW(tx, font) + fs * 1.1, h = fs * 1.6, m = 4, D = S.DPR, c = cvs((w + m * 2) * D, (h + m * 2 + 3) * D), g = c.getContext('2d'); g.scale(D, D);
    g.fillStyle = 'rgba(40,14,70,.35)'; rrect(g, m, m + 3, w, h, h / 2); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = col; g.lineWidth = Math.max(2, fs * 0.15); rrect(g, m, m, w, h, h / 2); g.fill(); g.stroke();
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#33234f'; g.fillText(tx, m + w / 2, m + h / 2 + fs * 0.05); return (S.words[k] = { c, w: c.width / D, h: c.height / D, tw: w });
  }
  const fanDark = (n) => { const k = 'fan' + n; if (S.words[k]) return S.words[k]; const q = BITS[n], H = S.H * 0.11 * S.DPR, W = H * q[2] / q[3], c = cvs(W, H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(BK.bits, ...q, 0, 0, W, H); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(52,34,120,.82)'; g.fillRect(0, 0, W, H); const r = rimmed(c, DARK_RIM.c, [5 * S.DPR], 0.7); return (S.words[k] = { c: r.c, m: r.m, w: W, h: H }); };
  function cheer(ctx, e, id, x, y, h, t, { sx = 1, hop: hk = 0.17, clap = true, still }) { // 앞을 보고 손뼉 치는 친구 한 명 (홀수는 콩콩 뛰면서)
    const odd = id % 2, q = t * (odd ? 6.4 : 8.6) + id * 1.9, hop = Math.abs(Math.sin(q)), lift = hop * h * (odd ? hk : Math.min(hk, 0.035)), sq = odd ? 1 + (1 - hop) * 0.05 : 1;
    ctx.globalAlpha = 0.32 * (1 - hop * 0.3); ctx.drawImage(footOf(), x - h * 0.42, y - h * 0.07, h * 0.84, h * 0.15); ctx.globalAlpha = 1;
    AV.withLook('night', () => AV.draw(ctx, AV.of(e), x, y - lift, h, { pose: clap ? 'clap' : 'happy', sx: sx * sq, sy: 2 - sq, rot: odd ? Math.sin(q * 0.5) * 0.05 : 0, t: t + id * 0.13, still: still || !clap }));
  }
  const clapping = () => !S.lite || S.rest.length <= 16; // 느린 PC 에서 사람이 많으면 손뼉 그림은 안 만듦
  function classmates(ctx, t, plain) {
    const tl = S.tl, out = tl.cut ?? tl.trans, stay = tl.cut == null && !plain && endFriends(), off = stay ? +(t >= out) : clamp((t - out) / 0.32, 0, 1); if (off >= 1) return;
    const C = people(), H = S.H, dy = off * off * H * 0.4, w = t - tl.win, tiles = S.tiles; let made = 0;
    if (!plain) for (const [x, k] of C.fans) { // 바다 친구들
      const n = FANS[k % 4], hh = C.fh * (n === 'f_crab' ? 0.8 : n === 'f_fish' ? 0.82 : 1), go = w > 0, ph = Math.abs(Math.sin(t * (go ? 5.2 : 2.6) + k * 1.3)), y = H * 0.982 + dy;
      ctx.globalAlpha = 1; glowShadow(ctx, x, y, C.fh * 0.5, C.fh * 0.1); ctx.save(); ctx.translate(x, y - ph * C.fh * (go ? 0.24 : 0.04)); ctx.rotate(Math.sin(t * (go ? 5.2 : 2.6) + k) * (go ? 0.12 : 0.03));
      if (S.dk < 1) bitC(ctx, n, 0, 0, hh); if (S.dk > 0) { const d = fanDark(n), z = hh / d.h; ctx.globalAlpha = S.dk; ctx.drawImage(d.c, -(d.w / 2 + d.m) * z, -(d.h + d.m) * z, d.c.width * z, d.c.height * z); } ctx.restore();
    }
    if (!window.AV) return;
    const turned = w > 0.3;
    for (const p of turned ? C.list : C.back) {
      const e = S.rest[p.i], av = AV.of(e), u = clamp((w - p.dl) / 0.34, 0, 1), m = ease(u), x = lerp(p.bx, p.x, m), y = lerp(p.by, p.y, m) + dy, h = lerp(p.bh, p.h, m), id = p.i;
      if (u < 0.5) { // 뒷모습
        const bob = 1 + Math.sin(t * 2.6 + id * 1.7) * 0.012, sx = u > 0 ? Math.max(0.08, Math.cos(u * Math.PI)) : 1; let d = tiles.get(id);
        if ((!d || (!d.real && (S.tick + id) % 12 === 0)) && made < 3 && tl.dark != null && t < tl.win) { d = avPic(e, p.bh, 'back', 'dark', DARK_RIM); tiles.set(id, d); made++; }
        const a = d ? S.dk : 0;
        if (a < 1) AV.withLook('night', () => AV.draw(ctx, av, x, y, h, { pose: 'back', sx: sx * (2 - bob), sy: bob, still: true }));
        if (a > 0) stand(ctx, d, x, y, h * 0.92, { a, sx: sx * (2 - bob), sy: bob });
        continue;
      }
      cheer(ctx, e, id, x, y, h, t, { sx: u < 1 ? Math.max(0.08, -Math.cos(u * Math.PI)) : 1, still: !clapping() });
      if (u >= 1) { const g = pill(String(e.name || ''), C.fs, e.color), a = clamp((w - p.dl - 0.34) / 0.18, 0, 1); ctx.globalAlpha = a; ctx.drawImage(g.c, x - g.w / 2, y + C.fs * 0.2 + (1 - a) * C.fs * 0.5, g.w, g.h); ctx.globalAlpha = 1; }
    }
    S.tick = (S.tick || 0) + 1;
  }

  /* ── 특별상 ── 서버가 기록으로 고른 친구들 (awards.js). 한 명씩 뛰어내리고 리본·카드가 뿅 */
  function cardOf(a, k) {
    const D = S.DPR, w = 400 * k, h = 160 * k, m = 14 * k, c = cvs((w + m * 2) * D, (h + m * 2 + 8 * k) * D), g = c.getContext('2d'), col = window.AWARDS ? AWARDS.of(a.icon) : { d: '#d98a00' }; g.scale(D, D);
    g.fillStyle = col.d; rrect(g, m, m + 8 * k, w, h, 28 * k); g.fill(); g.fillStyle = '#fffaf2'; rrect(g, m, m, w, h, 28 * k); g.fill();
    const fit = (tx, size, font) => { const W0 = textW(tx, font(size)), max = w - 36 * k; return W0 > max ? size * max / W0 : size; };
    const put1 = (tx, y, size, font, fill) => { const z = fit(tx, size, font); candy(g, tx, m + w / 2, m + y * k, z, { font: font(z), fill }); };
    put1(a.award, 46, 50 * k, (z) => `400 ${z}px ${DISP}`, col.d); put1(a.name, 97, 32 * k, (z) => `400 ${z}px ${DISP}`, '#33234f'); put1(a.why, 134, 24 * k, (z) => `700 ${z}px ${BODY}`, '#6d5f88');
    return { c, w: c.width / D, h: c.height / D, m };
  }
  const back = (u) => { u = clamp(u, 0, 1); const q = u - 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; };   // 살짝 넘쳤다 돌아오는 튕김
  function drawAwards(ctx, t) {
    const tl = S.tl, end = tl.league ?? tl.trans; if (tl.award == null || t < tl.award || t > end + 0.3) return;
    const w = t - tl.award, o = clamp((t - end) / 0.28, 0, 1), dy = o * o * S.H * 0.9; if (!S.cards) S.cards = S.awards.map((a, i) => cardOf(a, awardAt(i).k));
    S.awards.forEach((a, i) => {
      const { k, x, y } = awardAt(i), b = w - 0.06 - i * 0.2; if (b <= 0) return; const h = 218 * k, Y = y + dy;
      const f = Math.min(1, b / 0.3), aft = b - 0.3, hop = aft > 0 ? Math.abs(Math.sin(aft * 5.2 + i)) * 14 * k : 0, lift = f < 1 ? (1 - f * f) * (y + h * 0.4) : hop, sq = aft > 0 && aft < 0.2 ? Math.sin(aft / 0.2 * Math.PI) * 0.16 : 0;
      ctx.globalAlpha = 0.34 * (0.4 + 0.6 * f); ctx.drawImage(footOf(), x - h * 0.42, Y - h * 0.07, h * 0.84, h * 0.15); ctx.globalAlpha = 1;
      const pic = S.pic && S.pic['aw' + i]; if (pic) { if (!pic.lit) { const c = tint(pic.c, pic.side, pic.side, 'night'); pic.c = c; pic.lit = true; } stand(ctx, pic, x, Y, h, { lift, sx: 1 + sq, sy: 1 - sq, rot: aft > 0 ? Math.sin(aft * 5.2) * 0.03 : 0 }); }
      else if (window.AV) AV.withLook('night', () => AV.draw(ctx, AV.of(a), x, Y - lift, h / 0.92, { pose: 'happy', sx: 1 + sq, sy: 1 - sq, still: S.lite }));
      const rb = back((b - 0.42) / 0.34), cd = back((b - 0.28) / 0.34);
      if (b > 0.28) { const c = S.cards[i]; ctx.save(); ctx.globalAlpha = Math.min(1, (b - 0.28) / 0.12); ctx.translate(x, Y + 95 * k); ctx.scale(cd, cd); ctx.drawImage(c.c, -c.w / 2, -c.h / 2, c.w, c.h); ctx.restore(); }
      if (b > 0.42 && window.AWARDS) { const R = 56 * k, q = 'rb' + a.icon, r = S.words[q] || (S.words[q] = (() => { const c = cvs(R * 3 * S.DPR, R * 3.6 * S.DPR), g = c.getContext('2d'); g.scale(S.DPR, S.DPR); AWARDS.ribbon(g, R * 1.5, R * 1.4, R, a.icon); return { c }; })());
        ctx.save(); ctx.translate(x + (i === S.awards.length - 1 && i ? 124 : -124) * k, Y - 60 * k); ctx.scale(rb, rb); ctx.rotate(Math.sin(t * 3 + i) * 0.05); ctx.drawImage(r.c, -R * 1.5, -R * 1.4, R * 3, R * 3.6); ctx.restore(); }
      if (aft > 0 && !S['aw' + i]) { S['aw' + i] = 1; if (S.freezeT == null) confetti(x, Y - h, 40, 1.6); }
    });
  }

  /* ── 리그 ── 이번 점수만큼 막대가 자라고 순위가 바뀐다 (숫자는 서버 리그 점수 그대로, league.js 가 넘겨 줌). 오른 친구만 표시 */
  const mixc = (hex, to, a) => { const n = parseInt(hex.slice(1), 16), m = parseInt(to.slice(1), 16), f = (sh) => Math.round(((n >> sh) & 255) * (1 - a) + ((m >> sh) & 255) * a); return `rgb(${f(16)},${f(8)},${f(0)})`; };
  function drawLeague(ctx, t) {
    const tl = S.tl; if (tl.league == null || t < tl.league || t > tl.trans + 0.3) return;
    const w = t - tl.league, o = clamp((t - tl.trans) / 0.28, 0, 1), W = S.W, H = S.H, k = Math.min(H / 900, W / 1600), R = S.league.rows.slice(0, 6);
    if (!S.lgv) { const from = R.map((r, i) => i).sort((a, b) => R[b].prev - R[a].prev || (R[a].was || 99) - (R[b].was || 99) || a - b); S.lgv = { slot: R.map((_, i) => from.indexOf(i)), mx: Math.max(1, ...R.map(r => r.total)) }; }
    const x0 = W / 2 - 550 * k, st = 110 * k, y0 = Math.max(H * 0.25, S.y0 + 26 * k), full = 1000 * k, min = 165 * k, g = ease((w - 0.35) / 0.75), mv = ease((w - 1.12) / 0.42), len = (p) => min + (full - min) * p / S.lgv.mx;
    ctx.save(); ctx.globalAlpha = 1 - o;
    R.forEach((r, i) => { // 등수 동그라미와 빈 줄은 제자리
      const a = clamp((w - i * 0.04) / 0.2, 0, 1), y = y0 + i * st, mc = ['#ffc23c', '#c9d6e8', '#eba26b'][i] || '#8b7bc4'; ctx.globalAlpha = (1 - o) * a;
      ctx.fillStyle = 'rgba(255,255,255,.13)'; rrect(ctx, x0, y - 4 * k, full + 130 * k, 62 * k, 31 * k); ctx.fill();
      ctx.fillStyle = mixc(mc, '#000000', 0.25); ctx.beginPath(); ctx.arc(x0 - 102 * k, y + 31 * k, 34 * k, 0, 7); ctx.fill(); ctx.fillStyle = mc; ctx.beginPath(); ctx.arc(x0 - 102 * k, y + 26 * k, 34 * k, 0, 7); ctx.fill();
      say(ctx, word(String(r.rank), 38 * k, { fill: i < 3 ? '#4a2d00' : '#fff' }), x0 - 102 * k, y + 28 * k);
    });
    const ups = (r) => (r.was && r.was > r.rank ? r.was - r.rank : 0), order = R.map((_, i) => i).sort((a, b) => ups(R[a]) - ups(R[b]));
    for (const i of order) {
      const r = R[i], up = ups(r), a = clamp((w - S.lgv.slot[i] * 0.04) / 0.22, 0, 1), y = y0 + lerp(S.lgv.slot[i], i, mv) * st, c = okColor(r.color), p = r.prev + r.add * g, L0 = len(r.prev), L1 = len(p), wob = up && mv > 0 && mv < 1 ? Math.sin(mv * Math.PI) : 0;
      ctx.globalAlpha = (1 - o) * a; const X = x0 - (1 - easeOut(a)) * 60 * k;
      if (up && w > 1.1) lum(ctx, X + L1, y + 10 * k, 150 * k, 110 * k, '#ffd88a', 0.6 * clamp((w - 1.1) / 0.3, 0, 1));
      ctx.fillStyle = mixc(c, '#000000', 0.24); rrect(ctx, X, y + 4 * k, L1, 62 * k, 31 * k); ctx.fill();
      const q = ctx.createLinearGradient(0, y - 4 * k, 0, y + 58 * k); q.addColorStop(0, mixc(c, '#ffffff', 0.34)); q.addColorStop(1, c); ctx.fillStyle = q; rrect(ctx, X, y - 4 * k, L1, 62 * k, 31 * k); ctx.fill();
      if (L1 - L0 > 1) { ctx.save(); rrect(ctx, X, y - 4 * k, L1, 62 * k, 31 * k); ctx.clip(); ctx.beginPath(); ctx.rect(X + L0, y - 6 * k, L1 - L0, 70 * k); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); for (let sx = X + L0 - 40 * k + (t * 30 * k) % (34 * k); sx < X + L1; sx += 34 * k) { ctx.moveTo(sx, y + 62 * k); ctx.lineTo(sx + 16 * k, y + 62 * k); ctx.lineTo(sx + 46 * k, y - 8 * k); ctx.lineTo(sx + 30 * k, y - 8 * k); } ctx.fill(); ctx.restore(); }
      const nfs = Math.min(34, 34 * (min / k - 62) / Math.max(1, textW(r.name, `400 34px ${DISP}`))) * k; say(ctx, word(r.name, nfs, { fill: '#fff', line: mixc(c, '#000000', 0.45), lw: 0.16 }), X + 28 * k, y + 28 * k, 1, -1);
      if (up && w > 1.45) { const z = back((w - 1.45) / 0.3), ax = x0 - 38 * k, ay = y + 14 * k; ctx.save(); ctx.translate(ax, y + 26 * k); ctx.scale(z, z); ctx.translate(-ax, -y - 26 * k); ctx.fillStyle = '#54e0a0'; ctx.beginPath(); ctx.moveTo(ax - 12 * k, ay + 9 * k); ctx.lineTo(ax + 12 * k, ay + 9 * k); ctx.lineTo(ax, ay - 9 * k); ctx.fill(); say(ctx, word(String(up), 25 * k, { fill: '#8ff0c4' }), ax, y + 41 * k); ctx.restore(); }
      const big = up ? 104 * k : 90 * k, hop = Math.abs(Math.sin(t * (up ? 7 : 5) + i)) * (up ? 12 : 5) * k + wob * 26 * k, cx = X + L1 - 4 * k, cy = y + 57 * k - hop;
      if (window.AV) { const top = AV.withLook('night', () => AV.draw(ctx, AV.of(r), cx, cy, big, { pose: up ? 'happy' : 'clap', t: t + i, still: S.lite })); if (r.rank === 1 && w > 1.5 && BK.ok) { ctx.save(); ctx.translate(cx, (top || cy - big) + 12 * k); ctx.rotate(-0.1); bitC(ctx, 'crown', 0, 0, 40 * k); ctx.restore(); } }
      const sc = word(Math.round(p) + '점', 42 * k, { fill: '#fff', line: '#2a1260' }), sx = X + L1 + 66 * k; say(ctx, sc, sx, y + 29 * k, 1, -1);
      if (r.add && g > 0.02) say(ctx, word('+' + r.add, 32 * k, { fill: '#ffe27a', line: '#7a3d00', lw: 0.2 }), sx + sc.tw + 18 * k, y + 27 * k, 0.7 + 0.3 * back((w - 0.35) / 0.3), -1);
    }
    const u = S.league.up; if (u && w > 1.5) { const m = word(`${u.name}, ${u.n}계단 올라 ${u.rank}위!`, Math.min(40 * k, W * 0.03), { line: '#1d6b4a', lw: 0.2, fill: '#c9ffe4' }); ctx.globalAlpha = 1 - o; say(ctx, m, W - S.pad - 14 * k, Math.max(92 * k, (S.obB || 0) + 42 * k), back((w - 1.5) / 0.3), 1); }
    ctx.restore();
  }
  function fallbackChar(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y - s * 0.8, s * 0.45, s * 0.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe0c4'; ctx.beginPath(); ctx.arc(x, y - s * 1.7, s * 0.55, 0, 7); ctx.fill(); }
  function crown(ctx, x, y, s, t, a, rot) { // (x, y) = 머리 위
    const w = s * 1.0, h = s * 0.62; y -= (1 - easeOut(a)) * s * 1.6;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate((rot == null ? 0 : rot) - 0.08 + Math.sin(t * 3) * 0.03);
    if (BK.ok) { bitC(ctx, 'crown', 0, s * 0.12, s * 0.74); ctx.restore(); return; }
    const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#fff3a6'); g.addColorStop(0.5, '#ffcf3a'); g.addColorStop(1, '#c48a0a');
    ctx.fillStyle = g; ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2 - w * 0.04, -h); ctx.lineTo(-w * 0.25, -h * 0.45); ctx.lineTo(0, -h * 1.1); ctx.lineTo(w * 0.25, -h * 0.45); ctx.lineTo(w / 2 + w * 0.04, -h); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const [gx, gc] of [[-w * 0.27, '#ff4d6d'], [0, '#4fc3ff'], [w * 0.27, '#5fe08a']]) { ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(gx, -h * 0.2, s * 0.07, 0, 7); ctx.fill(); }
    for (const px of [-w / 2 - w * 0.04, 0, w / 2 + w * 0.04]) { ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.arc(px, px ? -h : -h * 1.1, s * 0.06, 0, 7); ctx.fill(); }
    // 반짝
    const k = (Math.sin(t * 4) + 1) / 2; ctx.globalAlpha = a * k; ctx.fillStyle = '#fff';
    ctx.translate(w * 0.3, -h * 0.85); ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.05 : s * 0.2, an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function crowd(ctx, t, won) {
    const W = S.W, H = S.H, n = Math.ceil(W / 40), base = H + 4, hh = Math.min(H * 0.07, 60);
    ctx.save();
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = S.b3a > 0.5 ? (row ? '#2a1d5e' : '#3d2c7c') : (row ? '#0b0a1e' : '#15123a'); // 3D 해변이면 보랏빛 관중
      for (let i = 0; i <= n; i++) {
        const x = (i + (row ? 0.5 : 0)) * (W / n), seed = (i * 7.3 + row * 3.1) % 1;
        const amp = won ? hh * 0.18 : hh * 0.04, b = Math.abs(Math.sin(t * (won ? 6 : 2) + i * 1.7 + row)) * amp;
        const y = base - row * hh * 0.28 - b, r = hh * (0.22 + ((i * 13) % 5) * 0.012);
        ctx.beginPath(); ctx.ellipse(x, y - hh * 0.2, r * 1.5, hh * 0.45, 0, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y - hh * 0.62, r, 0, 7); ctx.fill();
        if (won && (i + row) % 3 === 0) { // 손 흔들기
          const ang = Math.sin(t * 8 + i) * 0.4; ctx.save(); ctx.translate(x + r * 1.1, y - hh * 0.55); ctx.rotate(-0.3 + ang); ctx.fillRect(-r * 0.18, -hh * 0.55, r * 0.36, hh * 0.55); ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  // tick: (디버그) 화면이 숨겨져 rAF 가 멈춘 때 sec 초만큼 진행시켜 한 프레임 그림
  function tick(sec) { if (!S) return; S.freezeT = null; S.t0 -= (sec || 0) * 1000; S.lastPn = performance.now() - 16; step(performance.now()); }
  window.CEREMONY = { show, hide, skip, seek, tick, feed, timeline, get showing() { return !!S; }, get state() { return S; } };
})();
