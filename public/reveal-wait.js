// 학생 폰 공용 결과 발표: 그림자(선생님 화면을 보게) → 1등·등수 → 특별상 → 리그 점수
// - 바뀌는 때: 선생님 화면(ceremony.js)이 실제로 바뀐 순간 오는 신호 'cer:cue'(win·award·league·end) 를 따름. 신호가 안 오면 같은 시간표 + LATE 뒤에 스스로 바뀜
// - 한 판이 끝났을 때: 단계(phase)가 올 때마다 REVEAL.phase(지금, 앞 단계, 시상대 인원, 선생님 화면이 시작 전에 쉬는 시간 ms, 다시 그리는 함수, 판이 끝난 지 몇 ms(result.ago))
//   → REVEAL.on 이면 결과를 그리지 않고 기다림. 때가 되면 다시 그리는 함수를 불러 줌. 방에서 나가면 REVEAL.cancel()
// - 결과 그리기: REVEAL.card(res, 내 id, { me: {name,color,av}, big: 큰 숫자, line: 작은 글 한 줄(배열이면 빈 것을 빼고 이음), first: 1등 글자, podium: 시상대 인원, cheer: 1등·상 소리 })
//   특별상(res.awards)을 받은 폰은 선생님 화면에서 내 카드가 나올 때 상 카드로 바뀜. 리그 점수는 league-phone.js 가 REVEAL.league(...) 로 넣음
// - 리그 최종 정산: REVEAL.start(시상대 인원, 0, 보여 줄 함수)
// - 새로고침·재입장으로 끝 화면에 들어오면 발표가 남은 만큼만 기다림(이미 끝났으면 바로). 시상대가 없으면(0명) 기다리지 않음
// - 다음 판·대기실·다른 게임으로 바뀌면 기다리던 것과 화면을 모두 버림 (예전 카드가 나중에 떠서 게임을 가리지 않게)
// 폰에서 실시간 3D 는 안 돌린다: 캐릭터는 발표를 기다리는 동안 한 장만 만들어 두고, 움직임은 CSS
window.REVEAL = (() => {
  const WIN = [0, 2.1, 3.2, 3.95]; // 시상대 0~3명일 때 1등이 나오는 시각(초) = ceremony.js timeline() 의 win (한 판이 끝난 뒤에는 「그만!」 1초가 더 있음 = delay 1000)
  const NEXT = 2.1, AW = 2.1, SWAP = 1.55; // 1등 → 특별상 · 특별상 → 리그 · 리그 장면이 시작하고 순위가 다 바뀌는 데 걸리는 시간(초) = ceremony.js timeline()·drawLeague()
  const LATE = 2800; // 신호가 늦거나 안 올 때 더 기다려 주는 시간(ms). 선생님 화면이 느려서 미뤄지는 시간(ceremony.js HOLD)보다 길게
  const pod = (n) => Math.max(0, Math.min(3, n | 0));
  const ms = (podium, delay) => { const w = WIN[pod(podium)]; return w ? Math.min(6000, (delay || 0) + w * 1000 + 250) : 0; };
  // 발표 시작부터 특별상 i 번째 카드·리그 순위가 다 나오는 시각(ms)
  const awardMs = (podium, delay, i) => (delay || 0) + ((WIN[pod(podium)] ? WIN[pod(podium)] + NEXT : 0.5) + 0.06 + (i || 0) * 0.2) * 1000 + 350;
  const leagueMs = (podium, delay, awards) => (delay || 0) + ((WIN[pod(podium)] ? WIN[pod(podium)] + NEXT : 0.5) + (awards ? AW : 0) + SWAP) * 1000 + 250;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const long = (s) => (s.length > 6 ? ' rv-s' : s.length > 4 ? ' rv-m' : ''), word = (s, size) => `<div class="rv-t${size}"><b data-t="${esc(s)}"><i>${esc(s)}</i></b></div>`;
  const buzz = (p) => { try { const ua = navigator.userActivation; if (!document.hidden && navigator.vibrate && !(ua && !ua.hasBeenActive)) navigator.vibrate(p); } catch (e) {} };

  const st = document.createElement('style');
  st.textContent = `
  #rv{position:fixed;inset:0;z-index:100;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:min(2.8vh,24px);padding:calc(14px + env(safe-area-inset-top)) 20px calc(14px + env(safe-area-inset-bottom));font-family:Pretendard,sans-serif;text-align:center;color:#33234f;-webkit-user-select:none;user-select:none;--u:min(1vw,.56vh);animation:rvBg .3s both}
  #rv>*{position:relative}
  #rv .rv-t{font:400 calc(var(--u)*21)/1.1 Ssurround,Pretendard,sans-serif;white-space:nowrap;animation:rvPop .5s cubic-bezier(.2,1.6,.4,1) both}
  #rv .rv-t.rv-m{font-size:calc(var(--u)*14.5)}#rv .rv-t.rv-s{font-size:calc(var(--u)*12)}
  #rv .rv-t b{display:inline-block;position:relative;font-weight:400;filter:drop-shadow(0 calc(var(--u)*1.1) calc(var(--u)*1.2) rgba(60,20,90,.35))}#rv .rv-t b::before{content:attr(data-t);position:absolute;left:0;top:0;color:var(--o,#fff);-webkit-text-stroke:calc(var(--u)*4.2) var(--o,#fff);stroke-linejoin:round}
  #rv .rv-t i{position:relative;font-style:normal;color:transparent;background:linear-gradient(var(--c0,#a57bff) 15%,var(--c1,#6a3fd6) 85%);-webkit-background-clip:text;background-clip:text}
  #rv .rv-pic{width:calc(var(--u)*76);height:calc(var(--u)*76);flex:0 1 auto;min-height:0}
  #rv .rv-pic>*{position:absolute}
  #rv .rv-glow{inset:-14%;background:radial-gradient(closest-side,rgba(255,255,255,.75),rgba(255,255,255,0))}
  #rv .rv-sh{left:22%;right:22%;bottom:3%;height:11%;border-radius:50%;background:radial-gradient(closest-side,rgba(50,14,60,.42),rgba(50,14,60,0))}
  #rv .rv-who{inset:0;animation:rvHop 1.1s ease-in-out infinite}#rv .rv-who canvas{position:absolute;left:-25%;top:-25%;width:150%;height:150%}
  #rv .rv-who img{position:absolute;transform:translate(-50%,-78%) rotate(-7deg)}
  #rv .rv-rb{right:-3%;bottom:14%;width:36%;height:52%;animation:rvPop .55s .18s cubic-bezier(.2,1.7,.4,1) both}
  #rv .rv-card{width:min(88vw,calc(var(--u)*88));background:#fffaf2;border-radius:30px;box-shadow:0 8px 0 rgba(80,30,110,.2);padding:calc(var(--u)*4.4) 16px calc(var(--u)*5);animation:rvUp .5s .08s cubic-bezier(.2,1.3,.4,1) both}
  #rv .rv-n{font:400 calc(var(--u)*10.4)/1.15 Ssurround,Pretendard,sans-serif}
  #rv .rv-v{font:400 calc(var(--u)*8.6)/1.25 Ssurround,Pretendard,sans-serif;color:#c96a00}
  #rv .rv-l{font-weight:800;font-size:calc(var(--u)*5.1);line-height:1.4;color:#6a5c84;word-break:keep-all;margin-top:calc(var(--u)*.6)}
  #rv .rv-c{display:inline-block;margin-top:calc(var(--u)*2.8);font:400 calc(var(--u)*6.9)/1.2 Ssurround,Pretendard,sans-serif;border-radius:99px;padding:calc(var(--u)*2.3) calc(var(--u)*6.4);background:#FFC23C;color:#5B3B00;box-shadow:0 5px 0 rgba(120,60,0,.22)}
  #rv .rv-c:empty,#rv .rv-l:empty,#rv .rv-v:empty{display:none}
  #rv .rv-g{font-weight:800;font-size:calc(var(--u)*4.7);color:#5E5270;margin-top:calc(var(--u)*2.6);min-height:1.35em}#rv .rv-g b{color:#33234f}#rv .rv-g i{font-style:normal;color:#12a07e}
  #rv .rv-g.rv-pop{animation:rvPop .45s cubic-bezier(.2,1.6,.4,1) both}
  #rv .rv-w{font-weight:800;font-size:calc(var(--u)*4.4);color:rgba(51,35,79,.66)}
  #rv canvas.rv-cf{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  #rv.rv-r{background:linear-gradient(#ddd0ff,#ffd9e8)}
  #rv.rv-r2{--c0:#5aa2f0;--c1:#2c62c4}#rv.rv-r3{--c0:#ff8aa8;--c1:#d9406c}
  #rv.rv-r1{background:linear-gradient(#ffcf5a,#ff8fb0)}#rv.rv-r1{--c0:#ffb02e;--c1:#ff5a2d}
  #rv.rv-r1::before{content:'';position:absolute;left:50%;top:42%;width:240vmax;height:240vmax;margin:-120vmax;background:repeating-conic-gradient(rgba(255,240,150,.62) 0 10deg,rgba(255,240,150,0) 10deg 20deg);-webkit-mask-image:radial-gradient(closest-side,#000 18%,transparent 62%);mask-image:radial-gradient(closest-side,#000 18%,transparent 62%);animation:rvTurn 60s linear infinite}
  #rv.rv-a{background:linear-gradient(var(--b1),var(--b2))}#rv.rv-a .rv-c{background:var(--cd);color:#fff}#rv.rv-a{--c0:var(--cc);--c1:var(--cd)}
  #rv.rv-wait{background:linear-gradient(#231450,#4b2a86);color:#fff;gap:min(3.4vh,28px)}
  #rv.rv-wait::before{content:'';position:absolute;inset:0 0 44%;background:radial-gradient(1.6px 1.6px at 12% 18%,#fff2d0,transparent),radial-gradient(1.4px 1.4px at 78% 12%,#fff2d0,transparent),radial-gradient(1.8px 1.8px at 88% 46%,#ffe3a6,transparent),radial-gradient(1.2px 1.2px at 30% 40%,#fff,transparent),radial-gradient(1.5px 1.5px at 8% 66%,#ffe3a6,transparent),radial-gradient(1.3px 1.3px at 62% 28%,#fff,transparent),radial-gradient(1.6px 1.6px at 22% 88%,#fff2d0,transparent),radial-gradient(1.4px 1.4px at 92% 82%,#fff,transparent),radial-gradient(1.3px 1.3px at 46% 8%,#ffe3a6,transparent)}
  #rv.rv-wait::after{content:'';position:absolute;left:50%;top:-2%;width:calc(var(--u)*76);height:66%;transform:translateX(-50%);background:linear-gradient(rgba(255,227,166,.5),rgba(255,227,166,.16) 82%,rgba(255,227,166,0));clip-path:polygon(38% 0,62% 0,100% 100%,0 100%)}
  #rv.rv-wait>*{z-index:1}
  #rv.rv-wait{--o:#1a0b40;--c0:#fff;--c1:#ffdf85}
  #rv.rv-wait .rv-pic{height:calc(var(--u)*68);animation:rvHop 1.2s ease-in-out infinite}#rv.rv-wait .rv-pic img{inset:0;width:100%;height:100%;object-fit:contain}
  #rv.rv-wait .rv-pic b{left:0;right:0;top:20%;font:400 calc(var(--u)*27)/1 Ssurround,Pretendard,sans-serif;color:#ffd35c;paint-order:stroke fill;-webkit-text-stroke:calc(var(--u)*3.4) #5a2f9a}
  #rv.rv-wait .rv-w{font-size:calc(var(--u)*6.4);color:#e6d8ff}
  @media (orientation:landscape) and (max-height:560px){#rv{--u:min(.52vw,1.02vh);flex-flow:row wrap;align-content:center;column-gap:5vw;row-gap:0}#rv .rv-t{width:100%}#rv .rv-w{width:100%}#rv .rv-card{width:calc(var(--u)*82)}#rv .rv-pic{width:calc(var(--u)*62);height:calc(var(--u)*62)}#rv.rv-wait .rv-pic{height:calc(var(--u)*54)}}
  @keyframes rvBg{from{opacity:0}}@keyframes rvPop{from{transform:scale(.3);opacity:0}}@keyframes rvUp{from{transform:translateY(60px);opacity:0}}@keyframes rvHop{0%,100%{transform:none}50%{transform:translateY(-4%)}}@keyframes rvTurn{to{transform:rotate(1turn)}}
  @media (prefers-reduced-motion:reduce){#rv,#rv *,#rv::before{animation:none!important}}`;
  document.head.appendChild(st);

  let timer = 0, el = null, lost = false, todo = [], later = [], t0 = 0, dl = 0, fresh = false, key = '', lg = null, view = null, open = null, cued = {}, wait4 = {};
  const wipe = () => { if (el) { el.remove(); el = null; } key = ''; };
  function cancel() { clearTimeout(timer); timer = 0; todo = []; later.forEach(clearTimeout); later = []; lg = view = open = null; fresh = false; cued = {}; wait4 = {}; wipe(); }
  function mount(cls, html) { if (el) el.remove(); el = document.createElement('div'); el.id = 'rv'; el.className = cls; el.setAttribute('role', 'status'); el.innerHTML = html; document.body.appendChild(el); return el; }

  function start(podium, delay, again, ago) {
    const wait = ms(podium, delay); if (!wait) return again();
    clearTimeout(timer); later.forEach(clearTimeout); later = []; wait4 = {}; todo.push(again); key = '';
    mount('rv-wait', `${word('1등은 누구?', ' rv-s')}<div class="rv-pic"><img src="/img/phone/who.webp" alt=""><b>?</b></div><div class="rv-w">선생님 화면을 봐 주세요</div>`);
    try { picOf(window.AV && AV.mine ? AV.mine() : null); } catch (e) {}   // 기다리는 동안 내 캐릭터 그림을 미리
    open = () => { clearTimeout(timer); timer = 0; const l = todo; todo = []; open = null; wipe(); l.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
    timer = setTimeout(() => open && open(), Math.max(0, wait + LATE - (ago || 0)));
  }
  function phase(ph, prev, podium, delay, again, ago) {
    const back = lost; lost = false;
    if (ph !== 'end') { if (ph !== prev) cancel(); return; }
    if (prev === 'end' && (!back || view || timer)) return; ago = Math.max(0, +ago || 0);
    if ((prev === 'none' || back) && ago > ms(podium, delay) + LATE) return;   // 이미 발표가 지남
    fresh = true; t0 = performance.now() - ago; dl = delay || 0;
    if (podium) start(podium, delay, again, ago);
  }
  // 선생님 화면의 name 장면이 시작하고 lag ms 뒤에 fn. t = 신호가 없을 때의 시각(발표 시작에서 ms). 새로고침으로 들어왔거나 선생님이 건너뛰었으면 바로
  function at(name, lag, t, fn) {
    if (!fresh || cued.end) return fn();
    let done = false; const go = () => { if (!done) { done = true; fn(); } }; wait4[name] = (ms) => later.push(setTimeout(go, ms ?? lag)); if (cued[name]) wait4[name]();
    later.push(setTimeout(go, Math.max(0, t + LATE - (performance.now() - t0))));
  }
  function cue(k) { if (!fresh && !timer) return; cued[k] = true; if (open) open(); if (k === 'end') { for (const n in wait4) wait4[n](0); } else if (wait4[k]) wait4[k](); }

  /* ── 내 캐릭터 한 장 (선생님 화면과 같은 점토 그림, 팔 들고 웃는 자세). 못 만들면 예전 스티커 그림 ── */
  const pics = new Map();
  function picOf(av) {
    if (!av) return Promise.resolve(null); const k = JSON.stringify(av); if (pics.has(k)) return pics.get(k);
    const job = import('/clay/clay.js').then(c => c.avatarCanvas ? c.avatarCanvas(av, 340, { soft: true, mood: 'happy', arms: [2.5, 0, 2.5, 0] }) : null).then(im => {
      if (!im) return null; const N = 170, q = document.createElement('canvas'); q.width = q.height = N; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data;
      let a = N, b = 0, w = 0; for (let y = 0; y < N; y++) { let l = N, r = 0; for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 120) { l = Math.min(l, x); r = x; } if (r < l) continue; b = y + 1; if (l < N * .58 && r > N * .42) a = Math.min(a, y); w = Math.max(w, r - l); }
      return b > a ? { im, top: a / N, bot: b / N, w: w / N } : null; }).catch(() => null);
    pics.set(k, job); return job;
  }
  function paint(box, me, crown) { // 발이 아래, 귀·모자까지 칸에 꽉 차게
    const cv = box.querySelector('canvas'), S = Math.round(box.clientWidth * Math.min(3, devicePixelRatio || 1)) || 600; cv.width = cv.height = S * 1.5; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.translate(S / 4, S / 4);   // 캔버스는 칸의 1.5배: 별·귀가 안 잘리게
    const av = (me && me.av) || (window.AV && AV.of ? AV.of(me || {}) : null), room = crown ? .74 : .88, foot = .93;
    const hat = (top) => { const i = box.querySelector('img'); if (i) { i.style.left = '49%'; i.style.top = top * 100 + '%'; i.style.width = '43%'; i.style.visibility = ''; } };
    const old = () => { try { const top = AV.draw(g, av, S / 2, S * foot, S * .62, { pose: 'happy' }); hat(((top || S * .3) + S * .06) / S); } catch (e) {} };
    let done = false; if (window.AV) setTimeout(() => { if (!done && box.isConnected) old(); }, 250);
    picOf(av).then(p => { done = true; if (!box.isConnected) return; if (!p) return window.AV && old(); g.clearRect(-S, -S, S * 3, S * 3); const k = Math.min(room / (p.bot - p.top), .98 / p.w), z = S * k; g.drawImage(p.im, S / 2 - z / 2, S * foot - p.bot * z, z, z); hat(foot - (p.bot - p.top) * k + .055); });
  }
  function confetti(n) {
    const cv = el && el.querySelector('canvas.rv-cf'); if (!cv || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const D = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, g = cv.getContext('2d'), C = ['#ffd35c', '#ff7f9f', '#7fd0ff', '#7fe6b8', '#ffb35c', '#b99bff', '#ffffff', '#ff9cd0']; cv.width = W * D; cv.height = H * D;
    const P = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1; return { x: W / 2 - s * W * .5, y: H * .62, vx: s * W * (.25 + Math.random() * .9), vy: -H * (.7 + Math.random() * .85), a: Math.random() * 7, r: 7 + Math.random() * 7, c: C[i % 8] }; });
    let last = performance.now(); const from = last;
    (function f(now) {
      if (!cv.isConnected) return; const dt = Math.min(.05, (now - last) / 1000); last = now; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (now - from > 5200) return;
      for (const p of P) { p.vy += H * 1.5 * dt; p.vx *= Math.pow(.3, dt); p.vy = Math.min(p.vy, H * .24); p.x += p.vx * dt; p.y += p.vy * dt; p.a += dt * 3; const q = Math.cos(p.a * 2.4), c = Math.cos(p.a) * D, s = Math.sin(p.a) * D; g.setTransform(c, s, -s * q, c * q, p.x * D, p.y * D); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r * .32, p.r, p.r * .64); }
      requestAnimationFrame(f);
    })(last);
  }

  /* ── 결과 카드 ── */
  const chip = () => { if (!el || !view) return; const L = lg && lg.counted ? `리그 +${lg.pts}점` : '', c = el.querySelector('.rv-c'), withRank = view.rank && (view.aw || !view.titled); if (c) c.textContent = [withRank ? view.rank + '등' : '', L].filter(Boolean).join(' · '); total(); };
  function total() { const g = el && el.querySelector('.rv-g'); if (!g || !lg || g.textContent) return; const s = !lg.counted ? '이번 판은 리그에 안 들어가요' : lg.show && lg.total != null ? `오늘 합계 <b>${lg.total}점</b> · 지금 <b>${lg.rank}위</b>${lg.up ? ` <i>▲${lg.up}</i>` : ''}` : ''; if (s) { g.innerHTML = s; g.classList.add('rv-pop'); } }
  function rankCard() {
    const v = view, one = v.rank === 1 && v.podium > 0, title = one ? v.first || '1등!' : v.late ? '다음 판에 만나요!' : v.titled ? v.rank + '등!' : '수고했어요!';
    mount('rv-r rv-r' + (one ? 1 : v.titled && v.rank <= v.podium ? v.rank : 'n'), `<canvas class="rv-cf"></canvas>${word(title, long(title))}<div class="rv-pic"><div class="rv-glow"></div><div class="rv-sh"></div><div class="rv-who"><canvas></canvas>${one ? '<img src="/img/phone/crown.webp" alt="" style="visibility:hidden">' : ''}</div></div>
      <div class="rv-card"><div class="rv-n">${esc(v.me.name)}</div><div class="rv-v">${esc(v.big)}</div><div class="rv-l">${esc(v.line)}</div><div class="rv-c"></div><div class="rv-g"></div></div>`);
    paint(el.querySelector('.rv-who'), v.me, one); chip();
    if (one && fresh) { confetti(90); buzz([120, 60, 120, 60, 120, 60, 380]); v.cheer && v.cheer(); } else if (fresh && v.titled && v.rank <= v.podium) buzz([60, 40, 60]);
  }
  function awardCard() {
    const v = view, a = v.award, k = window.AWARDS ? AWARDS.of(a.icon) : { c: '#a57bff', d: '#7a4fe0', bg: ['#d6c2ff', '#ffc7e2'] }; v.aw = true;
    mount('rv-a', `<canvas class="rv-cf"></canvas>${word(a.award + '!', long(a.award + '!'))}<div class="rv-pic"><div class="rv-glow"></div><div class="rv-sh"></div><div class="rv-who"><canvas></canvas></div><canvas class="rv-rb"></canvas></div>
      <div class="rv-card"><div class="rv-n">${esc(v.me.name)}</div><div class="rv-l">${esc(a.why)}</div><div class="rv-c"></div><div class="rv-g"></div></div>`);
    el.style.setProperty('--b1', k.bg[0]); el.style.setProperty('--b2', k.bg[1]); el.style.setProperty('--cd', k.d); el.style.setProperty('--cc', k.c);
    paint(el.querySelector('.rv-who'), v.me); const r = el.querySelector('.rv-rb'), D = Math.min(3, devicePixelRatio || 1); r.width = r.clientWidth * D; r.height = r.clientHeight * D; if (window.AWARDS) AWARDS.ribbon(r.getContext('2d'), r.width / 2, r.height * .37, r.width * .42, a.icon);
    chip(); if (fresh) { confetti(50); buzz([80, 50, 80, 50, 220]); v.cheer && v.cheer(); }
  }
  function card(res, id, o) {
    const R = (res && res.ranking) || [], i = R.findIndex(e => e.id === id), e = R[i], k = JSON.stringify([i, R.length, o.big, o.line, o.podium]); if (timer || (el && k === key)) return;
    const j = ((res && res.awards) || []).findIndex(a => a.id === id);
    view = { me: Object.assign({}, o.me, e ? { name: e.name, av: e.av || (o.me || {}).av } : null), rank: e && !o.late ? i + 1 : 0, late: !!o.late || !e, titled: !!e && !o.late && (o.podium > 0 || i > 2), big: e && !o.late && !/^(0(점|판|칸|번|%)|힘 0$)/.test(o.big || '') ? o.big || '' : '', line: e && !o.late ? [].concat(o.line || '').filter(Boolean).join(' · ') : '이번 판은 구경했어요', first: o.first, podium: pod(o.podium), award: j >= 0 ? res.awards[j] : null, awards: ((res && res.awards) || []).length, cheer: o.cheer };
    if (!view.me.name) view.me.name = '';
    if (view.award && (!fresh || cued.end)) awardCard(); else { rankCard(); if (view.award) at('award', 410 + j * 200, awardMs(view.podium, dl, j), awardCard); }
    key = k; if (lg) plan();
  }
  /* 리그 점수: { pts, counted, total, rank, up } — 이번 점수는 등수와 같이, 누적과 순위는 선생님 화면에서 막대가 다 자란 뒤에 */
  function plan() { if (!view || !lg || lg.timed) return; lg.timed = true; const l = lg, go = () => { if (lg === l) { l.show = true; total(); } }; if (l.counted) at('league', SWAP * 1000 + 250, leagueMs(view.podium, dl, view.awards), go); }
  function league(d) { lg = Object.assign({ show: false, timed: false }, d); if (view) { chip(); plan(); } }

  // phase() 를 안 부르는 폰도 다음 단계로 가면 버리게 여기서 한 번 더 듣는다
  const hook = () => { new Image().src = '/img/phone/who.webp'; new Image().src = '/img/phone/crown.webp';
    if (!window.AWARDS) { const s = document.createElement('script'); s.src = '/awards.js'; document.head.appendChild(s); }
    const s = window.PK && PK.socket || (typeof socket !== 'undefined' ? socket : null); if (!s) return;
    s.on('cer:cue', cue); s.on('disconnect', () => { lost = true; }); s.onAny((ev, p) => { if (/(^|:)phase$/.test(ev) && p && p.phase && p.phase !== 'end' && p.phase !== seen) cancel(); if (/(^|:)phase$/.test(ev) && p) seen = p.phase; }); };
  let seen = '';
  if (document.readyState === 'complete') hook(); else addEventListener('load', hook);
  return { phase, start, cancel, cue, card, league, ms, awardMs, leagueMs, get on() { return !!timer; }, get showing() { return !!view && !!el; } };
})();
