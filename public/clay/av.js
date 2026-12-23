// SUMUS ISLAND 말랑 캐릭터 (말랑 워드 레이스의 3D 클레이 동물을 2D 캔버스용 그림으로)
// - 학생 캐릭터 스펙 v2 { animal, color, hat, face, outfit, hand, fx, eyes, mouth, pattern, back, shoes, pet, vestColor, vestNum }
//   는 휴대폰 localStorage 'sumus-island-av' 에 저장하고, 입장할 때 서버로 보낸다(av).
// - 그림은 /clay/clay.js(three.js)가 자세별로 한 장씩 만들고(처음 한 번), 게임은 그 그림을 drawImage 로 그린다.
//   그림이 아직 없으면 동그란 동물 색 얼굴로 대신 그린다.
// 사용: AV.draw(ctx, spec, x, y, h, { pose, flip, alpha, sx, sy, rot })  — (x, y) = 발 위치, h = 캐릭터 키(px)
window.AV = (() => {
  const KEY = 'sumus-island-av';
  const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
  const NAMES = { bear: '곰', bunny: '토끼', cat: '고양이', penguin: '펭귄', chick: '병아리', frog: '개구리', pig: '돼지', panda: '판다', fox: '여우', hamster: '햄스터', koala: '코알라', tiger: '호랑이' };
  const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
  // 동물 색 → SUMUS 표시 색(이름표 테두리·순위 점 등. 서버 COLORS 와 같은 목록)
  const SUMUS = ['#ff4d6d', '#3d7bff', '#22c55e', '#ffb020', '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#64748b', '#0ea5e9'];
  const TO_SUMUS = ['#ec4899', '#f97316', '#ffb020', '#22c55e', '#14b8a6', '#0ea5e9', '#a855f7', '#ff4d6d', '#64748b', '#3d7bff'];
  // 자세: 그림 한 장 = (표정, 몸 방향)
  const POSES = {
    idle: { mood: 'idle' },
    back: { rotY: 2.8 },             // 뒷모습 (무궁화: 술래 쪽으로 달려감)
    happy: { mood: 'happy' },
    wow: { mood: 'wow' },
    sad: { mood: 'sad' },
  };
  // 손동작: 자세마다 팔 그림 몇 장을 더 구워 두고 차례로 넘겨 보여 준다 (점토 인형극처럼). arms = [왼팔 들기, 왼팔 앞뒤, 오른팔 들기, 오른팔 앞뒤]
  //   선생님 화면(마우스 있는 PC)만 기본으로 켠다. 휴대폰은 그림 수·메모리를 아끼려고 예전처럼 한 장 (AV.anim = true 로 켤 수 있음).
  const ANIM = {
    idle: { fps: 3, seq: [0, 1, 2, 1], f: [{ arms: [.2, .1, .55, -.1], lz: -.03 }, { arms: [.36, 0, .36, 0] }, { arms: [.55, -.1, .2, .1], lz: .03 }] },
    happy: { fps: 7, seq: [0, 1, 2, 1], f: [{ arms: [1.7, .15, 3.0, -.15], lz: -.12 }, { arms: [2.4, 0, 2.4, 0] }, { arms: [3.0, -.15, 1.7, .15], lz: .12 }] },
    wow: { fps: 7, seq: [0, 1], f: [{ arms: [1.0, -.35, 1.5, -.35] }, { arms: [1.5, -.35, 1.0, -.35] }] },
    sad: { fps: 2, seq: [0, 1], f: [{ arms: [.05, -.35, .15, -.25], lz: -.02 }, { arms: [.15, -.25, .05, -.35], lz: .02 }] },
    back: { fps: 8, seq: [0, 1, 2, 1], f: [{ arms: [.75, 1.1, .75, -1.1], lz: -.05 }, { arms: [.6, 0, .6, 0] }, { arms: [.75, -1.1, .75, 1.1], lz: .05 }] },
  };

  let anim = !(window.matchMedia && matchMedia('(pointer: coarse)').matches);

  function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const isSpec = (s) => !!(s && typeof s === 'object' && ANIMALS.includes(s.animal));
  const hexOf = (c) => (typeof c === 'number' ? PALETTE[c] || PALETTE[0] : /^#[0-9a-f]{6}$/i.test(String(c)) ? c : PALETTE[0]);

  function load() { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return isSpec(s) ? s : null; } catch (e) { return null; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } }
  function random(seed) {
    const r = seed != null ? hash(seed) : Math.floor(Math.random() * 1e9);
    return { animal: ANIMALS[r % ANIMALS.length], color: (r >>> 5) % PALETTE.length };
  }
  /** 내 캐릭터 (없으면 하나 골라서 저장) */
  function mine() { let s = load(); if (!s) { s = random(); save(s); } return s; }
  /** 캐릭터가 없는 사람(예전 화면·봇)은 이름으로 정해진 동물 */
  const of = (p) => (p && isSpec(p.av) ? p.av : random((p && (p.id || p.name)) || 'x'));
  /** SUMUS 표시 색 (이름표 테두리 등) */
  function colorOf(s) {
    if (!isSpec(s)) return SUMUS[0];
    if (typeof s.color === 'number') return TO_SUMUS[s.color] || SUMUS[0];
    const n = parseInt(hexOf(s.color).slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    let best = 0, bd = 1e9;
    PALETTE.forEach((p, i) => { const m = parseInt(p.slice(1), 16), d = (r - (m >> 16)) ** 2 + (g - (m >> 8 & 255)) ** 2 + (b - (m & 255)) ** 2; if (d < bd) { bd = d; best = i; } });
    return TO_SUMUS[best];
  }

  // ── 그림 만들기 (한 번에 하나씩, 화면이 멈칫하지 않게 사이사이 쉬면서) ──
  // 크기 단계: 화면에 그려지는 실제 픽셀(키 × 캔버스 배율)에 맞는 단계로 만든다. 작은 그림을 늘리면 흐려지기 때문.
  // 한 (캐릭터, 자세)에는 지금까지 필요했던 가장 큰 단계 하나만 남긴다(작게 그릴 때는 큰 그림을 줄여 씀).
  const TIERS = [128, 256, 384], FILL = 0.72;   // FILL = 그림 칸에서 캐릭터가 차지하는 키 비율(대략)
  const tierFor = (px) => TIERS.find((t) => t >= px) || TIERS[TIERS.length - 1];
  const sigOf = (s) => JSON.stringify(s);
  const CACHE = new Map();          // key → { best: { img, bx, by, bw, bh, size } | null, req: 요청한 가장 큰 단계, fail }
  const queue = []; let busy = false, clayP = null, hideBlob = false;
  const loadClay = () => (clayP ||= import('/clay/clay.js').catch((e) => { console.warn('[AV] clay.js', e); return null; }));
  function keyOf(s, pose) { return sigOf(s) + '|' + pose; }
  function request(k, s, pose, size, front) {
    let e = CACHE.get(k);
    if (!e) CACHE.set(k, (e = { best: null, req: 0, fail: false }));
    if (e.fail || e.req >= size) return;
    e.req = size;
    const job = { k, s, pose, size }, i = queue.findIndex((j) => j.k === k);
    if (i >= 0) queue.splice(i, 1);   // 같은 그림의 작은 단계 요청은 버린다
    if (front) queue.unshift(job);
    else if (pose.includes('#')) queue.push(job);   // 손동작 장은 맨 뒤
    else { const j = queue.findIndex((q) => q.pose.includes('#')); j < 0 ? queue.push(job) : queue.splice(j, 0, job); }   // 기본 자세는 손동작 장들보다 먼저 (모두의 얼굴부터)
    pump();
  }
  function pump() {
    if (busy || !queue.length) return;
    busy = true;
    const job = queue.shift();
    loadClay().then(async (clay) => {
      if (!clay) throw new Error('no clay');
      const url = await clay.avatarImage(job.s, Math.round(job.size / clayDpr()), poseOpts(job.pose));   // clay.js 가 화면 배율(최대 2)을 다시 곱하므로 나눠서 보냄
      const img = new Image(); img.decoding = 'async';
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      const e = CACHE.get(job.k), t = trim(img); t.size = job.size; if (job.pose.includes('#')) t.zoom = clay.ARM_ZOOM || 1.3;
      if (e && (!e.best || e.best.size < job.size)) e.best = t;
    }).catch((err) => { const e = CACHE.get(job.k); if (e && !e.best) e.fail = true; }).finally(() => { busy = false; setTimeout(pump, document.hidden ? 400 : 16); });
  }
  // 그림에서 실제로 칠해진 부분(투명 아닌 곳)만 잘라 둔다 → 발 위치·키를 정확히 맞추고 메모리도 아낀다
  function trim(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    try {
      const d = g.getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    } catch (e) { }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, out = document.createElement('canvas'); out.width = bw; out.height = bh;
    out.getContext('2d').drawImage(c, x0, y0, bw, bh, 0, 0, bw, bh);
    return { img: out, bx: 0, by: 0, bw, bh, f: [x0 / w, y0 / h, bw / w, bh / h] };   // f = 원래 그림 안에서 잘라 낸 칸(비율)
  }
  /** 준비된 그림 (모자라면 더 큰 그림을 만들기 시작). px = 화면에 그려질 키(실제 픽셀) */
  // 'happy#1' = happy 자세의 손동작 둘째 장
  function poseOpts(pose) {
    const [b, i] = pose.split('#'), base = POSES[b] || {};
    if (i == null) return base;
    const fr = ANIM[b] && ANIM[b].f[+i]; return fr ? Object.assign({}, base, fr) : base;
  }
  const validPose = (p) => { const [b, i] = p.split('#'); return !!POSES[b] && (i == null || !!(ANIM[b] && ANIM[b].f[+i])); };
  function sprite(s, pose = 'idle', front = false, lazy = false, px = 128) {
    if (!isSpec(s)) return null;
    if (!validPose(pose)) pose = 'idle';
    const k = keyOf(s, pose), e = CACHE.get(k), size = tierFor(px / FILL);
    if (!lazy && (!e || e.req < size)) request(k, s, pose, size, front);
    return e && e.best;
  }
  const dpr = () => Math.min(3, window.devicePixelRatio || 1);
  const clayDpr = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  /** 미리 만들어 두기 (대기실 등). px = 화면에 그려질 키(CSS px) */
  function warm(s, poses = ['idle'], front = false, px = 110) {
    if (!isSpec(s)) return;
    poses.forEach((p) => sprite(s, p, front, false, px * dpr()));
    if (anim) poses.forEach((p) => { const A = ANIM[p]; if (A) A.f.forEach((_, i) => sprite(s, p + '#' + i, false, false, px * dpr())); });
  }
  /** 아직 만들 그림이 남았는지 */
  const pending = () => queue.length + (busy ? 1 : 0);

  // 그림이 없을 때: 몸 색 동그라미 + 점 눈 + 볼
  function blob(ctx, s, x, y, h) {
    const r = h * 0.42, cy = y - r * 1.02;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, cy, r + Math.max(2, h * 0.035), 0, 7); ctx.fill();
    ctx.fillStyle = hexOf(s && s.color); ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e1822'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + k * r * 0.32, cy - r * 0.05, r * 0.08, r * 0.11, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,120,150,.55)'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(x + k * r * 0.58, cy + r * 0.2, r * 0.11, 0, 7); ctx.fill(); }
  }

  /**
   * 캐릭터 그리기. (x, y) = 발 위치, h = 키(px).
   * o: { pose, flip(좌우 뒤집기), alpha, sx/sy(늘이기·찌그러뜨리기, 발 기준), rot(기울기, 발 기준), front(먼저 그리기),
   *      lazy(그림이 없어도 새로 만들지 않음 — 휴대폰 게임 중 박자가 밀리지 않게) }
   * 돌려주는 값: 그린 그림의 위쪽 y (이름표 자리)
   */
  function draw(ctx, s, x, y, h, o = {}) {
    s = isSpec(s) ? s : random(s);
    const pose = o.pose || 'idle';
    const t = ctx.getTransform ? ctx.getTransform() : null, scale = t ? Math.hypot(t.a, t.b) : dpr();
    const px = h * scale * Math.max(Math.abs(o.sx || 1), Math.abs(o.sy || 1));   // 실제로 그려질 픽셀 키
    let sp = sprite(s, pose, o.front, o.lazy, px);
    if (!sp && pose !== 'idle') sp = sprite(s, 'idle', o.front, o.lazy, px);   // 그 자세가 아직이면 기본 자세로
    if (!sp && hideBlob) return;   // 3D 가 꺼지고 2D 로 돌아온 직후: 임시 동그라미 대신 그림이 준비될 때까지 안 그림
    const sx = o.sx || 1, sy = o.sy || 1;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(sx * (o.flip ? -1 : 1), sy);
    // 손동작 장 (기본 자세 그림이 있을 때만: 그 그림의 크기·발 위치에 맞춰 겹친다)
    let fr = null;
    const A = anim && !o.still && sp && sp.f && ANIM[pose];
    if (A) {
      const tt = (o.t != null ? o.t : performance.now() / 1000) + (hash(sigOf(s)) % 997) / 997 * 4;   // 사람마다 박자를 살짝 다르게
      const n = A.seq.length, j = A.seq[Math.floor(tt * A.fps) % n];
      fr = sprite(s, pose + '#' + j, false, o.lazy, px * 1.3);
      if (!fr) for (let q = 0; q < A.f.length && !fr; q++) fr = sprite(s, pose + '#' + q, false, true, px);   // 그 장이 아직이면 다른 장
      if (!o.lazy) A.f.forEach((_, q) => sprite(s, pose + '#' + q, false, false, px * 1.3));
      if (fr && !fr.f) fr = null;
    }
    if (fr) {
      // 기본 그림의 잘라 낸 칸(비율) 기준: 높이 bh → h px, 아래 가운데 = 발
      const [rx, ry, rw, rh] = sp.f, z = fr.zoom || 1.3, S = h / rh;
      const fx = (fr.f[0] - .5) * z + .5, fy = (fr.f[1] - .5) * z + .5, fw = fr.f[2] * z, fh = fr.f[3] * z;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fr.img, 0, 0, fr.bw, fr.bh, (fx - rx - rw / 2) * S, (fy - ry - rh) * S, fw * S, fh * S);
    } else if (sp) {
      const k = h / sp.bh, w = sp.bw * k;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sp.img, sp.bx, sp.by, sp.bw, sp.bh, -w / 2, -h, w, h);
    } else blob(ctx, s, 0, 0, h);
    ctx.restore();
    return y - h * sy;
  }
  /** 그림 폭/키 비율 (그림이 없으면 1) */
  function aspect(s, pose = 'idle') { const v = CACHE.get(keyOf(isSpec(s) ? s : random(s), pose)); return v && v.best ? v.best.bw / v.best.bh : 1; }

  /** <img> 나 칸에 캐릭터 그림(정지)을 넣기 — 입장 화면 미리보기 */
  async function fill(el, s, size = 160, pose = 'idle') {
    if (!el || !isSpec(s)) return;
    const sig = keyOf(s, pose) + size; el.dataset.av = sig;
    const clay = await loadClay();
    if (!clay || el.dataset.av !== sig) return;
    try {
      const url = await clay.avatarImage(s, size, POSES[pose] || {});
      if (el.dataset.av !== sig) return;
      el.innerHTML = `<img alt="" src="${url}" style="width:100%;height:100%;object-fit:contain;display:block">`;
    } catch (e) { }
  }

  /**
   * 입장 화면: 색 고르기 칸(el)을 "내 캐릭터 + 꾸미기 버튼" 카드로 바꾼다.
   * 꾸미기를 누르면 지금 쓴 이름을 저장하고 /avatar 로 갔다가 같은 화면(방 번호 그대로)으로 돌아온다.
   */
  function mount(el) {
    if (!el) return;
    const s = mine();
    const lbl = el.previousElementSibling; if (lbl && lbl.tagName === 'LABEL') lbl.textContent = '내 캐릭터';
    el.className = 'av-card'; el.removeAttribute('id');
    el.innerHTML = '<span class="av-pic"></span><span class="av-txt"><b></b><small>모자·옷·소품을 꾸밀 수 있어요</small></span><button type="button" class="av-go">꾸미기</button>';
    el.querySelector('b').textContent = NAMES[s.animal] || '내 캐릭터';
    if (!document.getElementById('av-card-css')) {
      const st = document.createElement('style'); st.id = 'av-card-css';
      st.textContent = '.av-card{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 8px;border-radius:16px;background:#fff6ec;border:2px solid #f3e2cf;cursor:pointer}'
        + '.av-pic{width:72px;height:72px;flex:none;display:grid;place-items:center}.av-pic i{width:56px;height:56px;border-radius:50%;display:block}'
        + '.av-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.av-txt b{font-size:18px;font-weight:900;color:#3a3046}.av-txt small{font-size:12.5px;font-weight:700;color:#8f849c}'
        + '.av-go{flex:none;height:44px;padding:0 16px;border-radius:14px;border:0;background:#ff6fa0;color:#fff;font:inherit;font-weight:900;font-size:16px;box-shadow:0 4px 0 #e0507f}'
        + '.av-go:active{transform:translateY(3px);box-shadow:0 1px 0 #e0507f}';
      document.head.appendChild(st);
    }
    const pic = el.querySelector('.av-pic');
    pic.innerHTML = `<i style="background:${hexOf(s.color)}"></i>`;
    fill(pic, s, 160);
    el.onclick = () => {
      const pin = (document.getElementById('pinIn') || {}).value || '', name = ((document.getElementById('nameIn') || {}).value || '').trim();
      try { const k = 'sumus-island-player', o = JSON.parse(localStorage.getItem(k) || '{}') || {}; if (name) { o.name = name; localStorage.setItem(k, JSON.stringify(o)); } } catch (e) { }
      const back = location.pathname + (/^\d{4}$/.test(pin.trim()) ? '?pin=' + pin.trim() : '');
      location.href = '/avatar?back=' + encodeURIComponent(back);
    };
  }

  return { get anim() { return anim; }, set anim(v) { anim = !!v; }, get hideBlob() { return hideBlob; }, set hideBlob(v) { hideBlob = !!v; }, ANIM, KEY, ANIMALS, NAMES, PALETTE, POSES, isSpec, load, save, mine, random, of, colorOf, hexOf, sprite, warm, pending, draw, aspect, fill, mount, hash };
})();
