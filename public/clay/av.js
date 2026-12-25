// SUMUS ISLAND 말랑 캐릭터 (말랑 워드 레이스의 3D 클레이 동물을 2D 캔버스용 그림으로)
// - 학생 캐릭터 스펙 v2 { animal, color, hat, face, outfit, hand, fx, eyes, mouth, pattern, back, shoes, pet, vestColor, vestNum }
//   는 휴대폰 localStorage 'sumus-island-av' 에 저장하고, 입장할 때 서버로 보낸다(av).
// - 그림은 /clay/clay.js(three.js)가 자세별로 한 장씩 만들고(처음 한 번), 게임은 그 그림을 drawImage 로 그린다.
//   만드는 순서: 지금 화면에 나온 사람 → 모두의 첫 자세 → 나머지 자세 → 손동작 장 (RANK)
//   그림이 아직 없으면: 있는 다른 자세 → 미리 구운 '동물×색' 그림(STAND, 선생님 화면만) → 동그란 얼굴
//   한 번 만든 그림은 이 브라우저(IndexedDB 'sumus-av')에 남겨 두고 다음 화면·다음 수업에서 바로 쓴다. 끄기 ?avcache=0
// 사용: AV.draw(ctx, spec, x, y, h, { pose, yaw, flip, alpha, sx, sy, rot })  — (x, y) = 발 위치, h = 캐릭터 키(px)
//   걷는 쪽 보기: yaw(라디안, + = 화면 오른쪽, 3D 의 yaw 와 같음)를 주면 네 방향 그림 중 맞는 것. HK.drawAv 로 그릴 때는 pose: AV.turn('happy', yaw) (아래 VIEW)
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
    clap: { mood: 'happy' },   // 손뼉 (시상식 맨 앞줄). 바탕 그림은 happy 를 그대로 쓰고 팔 두 장만 따로 → plain()
  };
  // 손동작: 자세마다 팔 그림 몇 장을 더 구워 두고 차례로 넘겨 보여 준다 (점토 인형극처럼). arms = [왼팔 들기, 왼팔 앞뒤, 오른팔 들기, 오른팔 앞뒤]
  //   선생님 화면(마우스 있는 PC)만 기본으로 켠다. 휴대폰은 그림 수·메모리를 아끼려고 예전처럼 한 장 (AV.anim = true 로 켤 수 있음).
  const ANIM = {
    idle: { fps: 3, seq: [0, 1, 2, 1], f: [{ arms: [.2, .1, .55, -.1], lz: -.03 }, { arms: [.36, 0, .36, 0] }, { arms: [.55, -.1, .2, .1], lz: .03 }] },
    happy: { fps: 7, seq: [0, 1, 2, 1], f: [{ arms: [1.7, .15, 3.0, -.15], lz: -.12 }, { arms: [2.4, 0, 2.4, 0] }, { arms: [3.0, -.15, 1.7, .15], lz: .12 }] },
    wow: { fps: 7, seq: [0, 1], f: [{ arms: [1.0, -.35, 1.5, -.35] }, { arms: [1.5, -.35, 1.0, -.35] }] },
    sad: { fps: 2, seq: [0, 1], f: [{ arms: [.05, -.35, .15, -.25], lz: -.02 }, { arms: [.15, -.25, .05, -.35], lz: .02 }] },
    clap: { fps: 8, seq: [0, 0, 1], f: [{ arms: [1.7, 0, 1.7, 0] }, { arms: [.2, -1.5, .2, -1.5] }] },   // 옆으로 활짝 ↔ 앞으로 모음
    back: { fps: 8, seq: [0, 1, 2, 1], f: [{ arms: [.75, 1.1, .75, -1.1], lz: -.05 }, { arms: [.6, 0, .6, 0] }, { arms: [.75, -1.1, .75, 1.1], lz: .05 }] },
  };

  // 몸 방향: 기본 그림은 살짝 왼쪽(-20°). 옆·빗각은 자세 이름 뒤에 @각도 를 붙인 그림 (예: 'happy@60' = 오른쪽 옆모습). 쓰는 게임에서만 만들어진다
  const VIEW = { '-60': -1.05, '-20': -.35, 20: .35, 60: 1.05 }, VIEWS = ['@-60', '@-20', '@20', '@60'], EDGE = [-40, 0, 40];   // '@-20' 은 기본 그림을 그대로 쓰고 걷는 팔만 따로
  // 옆모습의 손동작 = 걷는 팔 (앞뒤로 흔들기 두 장)
  const WALK = { fps: 6, seq: [0, 1], f: [{ arms: [.45, .95, .45, -.95], lz: -.04 }, { arms: [.45, -.95, .45, .95], lz: .04 }] };
  const split = (pose) => { const [b, i] = pose.split('#'), [p, v] = b.split('@'); return { p, v, i }; };
  const plain = (pose) => (pose === 'clap' ? 'happy' : pose.endsWith('@-20') ? pose.slice(0, -4) : pose);
  const animOf = (pose) => { const { p, v } = split(pose); return v ? WALK : ANIM[p]; };
  /** 몸 방향에 맞는 자세 이름. was = 지난번에 돌려준 이름(주면 경계에서 두 그림이 번갈아 깜빡이지 않음) */
  function turn(pose, yaw, was) {
    if (pose === 'back') return pose;
    const d = (yaw || 0) * 57.3, at = (x) => EDGE.filter((e) => x > e).length; let i = at(d);
    const j = was == null ? i : Math.max(0, VIEWS.indexOf('@' + was.split('@')[1]));
    if (j !== i && at(d + (j > i ? 6 : -6)) === j) i = j;
    return pose + VIEWS[i];
  }

  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  let anim = !coarse;
  // 선생님 화면(큰 화면)인지: 테두리 없는 부드러운 그림을 쓴다. 휴대폰 화면(candy-phone.css)과 꾸미기 화면(candy.css 없음)은 예전 스티커 그림 그대로
  const SOFT = !!document.querySelector('link[href*="/clay/candy.css"]') && !document.querySelector('link[href*="candy-phone.css"]');
  const FIT = SOFT ? .92 : 1;   // 테두리가 차지하던 만큼 줄여 그려서 몸 크기는 예전과 같게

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
  function colorOf(s) { return isSpec(s) ? TO_SUMUS[palIdx(s)] || SUMUS[0] : SUMUS[0]; }
  /** 가장 가까운 PALETTE 번호 */
  function palIdx(s) {
    if (typeof s.color === 'number') return s.color;
    const n = parseInt(hexOf(s.color).slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    let best = 0, bd = 1e9;
    PALETTE.forEach((p, i) => { const m = parseInt(p.slice(1), 16), d = (r - (m >> 16)) ** 2 + (g - (m >> 8 & 255)) ** 2 + (b - (m & 255)) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  }

  // ── 그림 만들기 (한 번에 하나씩, 화면이 멈칫하지 않게 사이사이 쉬면서) ──
  // 크기 단계: 화면에 그려지는 실제 픽셀(키 × 캔버스 배율)에 맞는 단계로 만든다. 작은 그림을 늘리면 흐려지기 때문.
  // 한 (캐릭터, 자세)에는 지금까지 필요했던 가장 큰 단계 하나만 남긴다(작게 그릴 때는 큰 그림을 줄여 씀).
  const TIERS = [128, 256, 384], FILL = 0.72;   // FILL = 그림 칸에서 캐릭터가 차지하는 키 비율(대략)
  const tierFor = (px) => TIERS.find((t) => t >= px) || TIERS[TIERS.length - 1];
  const sigOf = (s) => (SOFT ? 'soft|' : '') + JSON.stringify(s);   // 저장해 둔 스티커 그림과 섞이지 않게
  const RANK = { now: 0, first: 1, pose: 2, side: 3, hand: 4, later: 5 };   // 지금 화면에 필요 · 모두의 첫 자세 · 나머지 자세 · 옆모습 · 화면에 나온 자세의 손동작 · 미리 만드는 손동작
  const CACHE = new Map();          // key → { best: { img, bx, by, bw, bh, size } | null, req: 요청한 가장 큰 단계, job: 줄 서 있는 일, fail }
  const queue = []; let busy = false, clayP = null, hideBlob = false, hold = false, seq = 0, timer = 0;
  const loadClay = () => (clayP ||= import('/clay/clay.js').catch((e) => { console.warn('[AV] clay.js', e); return null; }));
  function keyOf(s, pose) { return sigOf(s) + '|' + pose; }
  function request(k, s, pose, size, rank) {
    let e = CACHE.get(k);
    if (!e) CACHE.set(k, (e = { best: null, req: 0, fail: false, job: null }));
    if (e.fail) return;
    if (e.job && rank < e.job.rank) { e.job.rank = rank; pump(); }   // 미리 만들기로 줄 서 있던 그림이 화면에 필요해지면 앞으로
    if (e.req >= size) return;
    e.req = size;
    if (e.job) { e.job.size = size; return; }   // 같은 그림의 작은 단계는 건너뛰고 큰 단계로 한 번만
    queue.push((e.job = { k, s, pose, size, rank, n: seq++, ready: false }));
    DISK.look(e.job);
  }
  // 실시간 3D 가 켜져 있는 동안(hold)은 2D 옆모습·손동작 장을 만들지 않는다 (3D 가 꺼지면 그때 이어서)
  const can = (j) => !(hold && j.rank >= RANK.side);
  function unqueue(job) { const i = queue.indexOf(job), e = CACHE.get(job.k); if (i >= 0) queue.splice(i, 1); if (e && e.job === job) e.job = null; }
  function pump() {
    if (busy || timer) return;
    let job = null;
    for (const j of queue) if (j.ready && can(j) && (!job || j.rank < job.rank || (j.rank === job.rank && j.n < job.n))) job = j;
    if (!job) return;
    busy = true; unqueue(job);
    loadClay().then(async (clay) => {
      if (!clay) throw new Error('no clay');
      const sz = Math.round(job.size / clayDpr());   // clay.js 가 화면 배율(최대 2)을 다시 곱하므로 나눠서 보냄
      let img;
      if (SOFT) { img = await clay.avatarCanvas(job.s, sz, poseOpts(job.pose)); if (!img) throw new Error('no image'); }
      else {
        const url = await clay.avatarImage(job.s, sz, poseOpts(job.pose)); img = new Image(); img.decoding = 'async';
        await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      }
      const e = CACHE.get(job.k), t = trim(img); t.size = job.size; if (job.pose.includes('#')) t.zoom = clay.ARM_ZOOM || 1.3;
      if (e && (!e.best || e.best.size < job.size)) { e.best = t; DISK.save(job.k, t); }
    }).catch((err) => { const e = CACHE.get(job.k); if (e && !e.best) e.fail = true; }).finally(() => {
      busy = false;   // 얼굴부터는 쉬지 않고, 나머지는 화면이 멈칫하지 않게 사이사이 쉬면서
      timer = setTimeout(() => { timer = 0; pump(); }, document.hidden ? 400 : hold ? 60 : job.rank <= RANK.first ? 2 : 16);
    });
  }

  // ── 만든 그림 남겨 두기 (IndexedDB) ── 게임을 바꿀 때마다(화면이 새로 열림) 처음부터 다시 만들지 않게
  // 캐릭터 그림 코드(clay.js·items.js·looks.js·av.js)가 바뀌면(서버가 주는 ETag 로 앎) 싹 비우고 새로 만든다. 저장을 못 하는 브라우저면 그냥 예전처럼.
  const DISK = (() => {
    const MAX = coarse ? 300 : 3000; let db = null, state = 'wait', wait = [];   // wait → (slow) → on | off
    const free = (l) => { l.forEach((j) => { j.ready = true; }); pump(); };
    function finish(v) { if (state === 'on' || state === 'off' || state === v) return; state = v; const l = wait; wait = []; v === 'on' ? read([...new Set([...l, ...queue])]) : free(l); }
    async function open() {
      if (!window.indexedDB || /[?&]avcache=0/.test(location.search)) return finish('off');
      setTimeout(() => finish('slow'), 1500);   // 늦으면 기다리지 않고 만들기 시작 (열리면 그때부터 씀)
      try {
        const ver = Promise.all(['clay.js', 'items.js', 'looks.js', 'av.js'].map((f) => fetch('/clay/' + f, { method: 'HEAD', cache: 'no-cache' }).then((r) => (r.ok && r.headers.get('etag')) || Promise.reject(new Error('no etag')))));
        const d = await new Promise((ok, no) => { const r = indexedDB.open('sumus-av', 1); r.onupgradeneeded = () => { r.result.createObjectStore('img', { keyPath: 'k' }).createIndex('t', 't'); r.result.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
        const v = (await ver).join('|'), tx = d.transaction(['img', 'meta'], 'readwrite'), im = tx.objectStore('img'), me = tx.objectStore('meta');
        await new Promise((ok, no) => {
          tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error);
          const g = me.get('v'); g.onsuccess = () => { if (g.result !== v) { im.clear(); me.put(v, 'v'); return; }
            const c = im.count(); c.onsuccess = () => { let over = c.result - MAX; if (over <= 0) return; over += MAX * .3; const cur = im.index('t').openCursor(); cur.onsuccess = () => { const x = cur.result; if (x && over-- > 0) { x.delete(); x.continue(); } }; }; };   // 너무 많으면 오래된 것부터
        });
        db = d; finish('on');
      } catch (e) { finish('off'); }
    }
    function read(jobs) {
      if (!jobs.length) return;
      let st; try { st = db.transaction('img').objectStore('img'); } catch (e) { return free(jobs); }
      for (const job of jobs) {
        const r = st.get(job.k); r.onerror = () => free([job]);
        r.onsuccess = async () => {
          const v = r.result, e = CACHE.get(job.k); if (!v) return free([job]);
          try { const img = await createImageBitmap(v.blob); if (e && (!e.best || e.best.size < v.size)) e.best = { img, bx: 0, by: 0, bw: v.bw, bh: v.bh, m: v.m || 0, f: v.f, size: v.size, ...(v.zoom ? { zoom: v.zoom } : {}) }; } catch (err) { return free([job]); }
          if (v.size >= job.size) unqueue(job); else job.rank = Math.max(job.rank, RANK.pose);   // 작은 그림이라도 있으면 급하지 않음
          free([job]);
        };
      }
    }
    let batch = null;
    function look(job) {
      if (state === 'off' || state === 'slow') { job.ready = true; pump(); return; }
      if (state === 'wait') { wait.push(job); return; }
      if (batch) { batch.push(job); return; }
      batch = [job]; queueMicrotask(() => { const l = batch; batch = null; read(l); });
    }
    // clay.js 가 3D 를 못 써서 돌려주는 동그라미 그림이나 빈 그림은 남기지 않는다
    const bad = (f) => (Math.abs(f[0] - .12) < .02 && Math.abs(f[1] - .17) < .02 && Math.abs(f[2] - .76) < .02 && Math.abs(f[3] - .76) < .02) || (f[2] > .995 && f[3] > .995);
    function save(k, t) {
      if (state !== 'on' || !t.img.toBlob || bad(t.f)) return;
      t.img.toBlob((blob) => { if (!blob) return; try { db.transaction('img', 'readwrite').objectStore('img').put({ k, blob, f: t.f, bw: t.bw, bh: t.bh, m: t.m, size: t.size, zoom: t.zoom, t: Date.now() }); } catch (e) { } });
    }
    open();
    return { look, save };
  })();

  // ── 임시 그림 ── 미리 구운 '동물 12 × 색 10' 한 장 (tools/bake-av.js). 꾸미기는 없지만 동물·색은 맞다. 진짜 그림이 되면 바뀐다
  const STAND = {
    idle: { cw: 125, ch: 153, wh: [[117, 119], [117, 151], [119, 124], [112, 115], [112, 131], [117, 117], [117, 115], [117, 118], [121, 135], [117, 117], [123, 113], [117, 116]] },
    back: { cw: 125, ch: 141, wh: [[115, 108], [115, 139], [114, 109], [111, 104], [111, 120], [115, 107], [115, 104], [115, 107], [121, 123], [115, 106], [123, 104], [115, 105]] },
  };
  const SHEET = {};
  /** 임시 그림 (없으면 null). 선생님 화면만 (테두리 없는 그림이라 휴대폰 화면의 스티커 그림과 다르고, 휴대폰은 받을 양도 아낌) */
  function stand(s, pose) {
    if (coarse || !SOFT || !isSpec(s)) return null;
    const p = pose === 'back' ? 'back' : 'idle', S = STAND[p]; let a = SHEET[p];
    if (!a) { a = SHEET[p] = { im: new Image(), ok: false, c: [] }; a.im.onload = () => { const done = () => { a.ok = true; if (p === 'idle') stand(s, 'back'); }; a.im.decode ? a.im.decode().then(done, done) : done(); }; a.im.src = '/img/baked/av/' + p + '.webp'; }
    if (!a.ok) return null;
    const i = ANIMALS.indexOf(s.animal), c = palIdx(s) % 10, n = c * 12 + i;
    return a.c[n] || (a.c[n] = Object.assign(cut(a.im, i * S.cw + 1, c * S.ch + 1, S.wh[i][0], S.wh[i][1], 192), { size: 0 }));   // 192 = 구운 크기(tools/bake-av.js TIER)
  }
  stand({ animal: 'bear', color: 0 }, 'idle');   // 화면이 열리면 바로 받아 둠 (학생이 들어올 때는 이미 있게)

  // 그림에서 실제로 칠해진 부분(투명 아닌 곳)만 잘라 둔다 → 발 위치·키를 정확히 맞추고 메모리도 아낀다
  // 선생님 화면 그림에는 둘레에 번지는 옅은 그늘을 같이 칠해 둔다: 흰색·연한 색 캐릭터가 밝은 배경이나 뒤 친구에게 묻히지 않게 (선이 아니라 그림자)
  //   m = 그늘이 들어갈 여백(px). bw·bh·f 는 그늘을 뺀 몸 크기
  const SHADE = { color: 'rgba(74,38,72,.5)', blur: .034, dx: .008, dy: .012, m: .06, a: SOFT ? 90 : 40 };
  function trim(img) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    try {
      const d = g.getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > SHADE.a) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    } catch (e) { }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, f = [x0 / w, y0 / h, bw / w, bh / h];   // f = 원래 그림 안에서 잘라 낸 칸(비율)
    return Object.assign(cut(c, x0, y0, bw, bh, w), { f });
  }
  /** src 의 한 칸을 잘라 새 캔버스로 (선생님 화면이면 둘레 그늘까지). w = 그 그림의 원래 칸 크기(그늘 폭 기준) */
  function cut(src, x, y, bw, bh, w) {
    const m = SOFT ? Math.ceil(w * SHADE.m) : 0, img = document.createElement('canvas'); img.width = bw + m * 2; img.height = bh + m * 2;
    const g = img.getContext('2d');
    if (m) { g.shadowColor = SHADE.color; g.shadowBlur = w * SHADE.blur; g.shadowOffsetX = w * SHADE.dx; g.shadowOffsetY = w * SHADE.dy; }
    g.drawImage(src, x, y, bw, bh, m, m, bw, bh);
    return { img, bx: 0, by: 0, bw, bh, m };
  }
  // ── 빛깔 ── 그림은 낮 빛으로 한 벌만 만들고, 노을(줄넘기)·밤(시상식)은 그 그림에 색을 한 겹 입힌다 (장마다 처음 한 번, 1ms 안쪽)
  //   LIVE3D.init({ light: 'sunset' }) 이 화면 전체 빛깔을 정하고(AV.look), 시상식처럼 잠깐 다른 빛은 AV.withLook('night', () => 그리기)
  // mul = [밝은 쪽(왼쪽 위), 그늘 쪽(오른쪽 아래)] 곱하는 색, add = 그늘에 더하는 색
  const TONE = { sunset: { mul: ['#ffeedd', '#ffdacb'], add: '#0a0203' }, night: { mul: ['#fff3e6', '#e0c0c8'], add: '#04020a' } };
  let look = 'day', over = null;
  function paint(im, name) {
    const N = TONE[name], w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.drawImage(im, 0, 0); const q = g.createLinearGradient(w * .25, h * .1, w * .8, h * .95); q.addColorStop(0, N.mul[0]); q.addColorStop(1, N.mul[1]);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = N.add; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); return c;
  }
  function toned(sp) {
    const want = over || look, was = sp.tone || 'day';
    if (want === was || !SOFT || !TONE[want]) return sp.img;
    if (over) return (sp.ov ||= {})[want] || (sp.ov[want] = paint(sp.img, want));
    sp.img = paint(sp.img, want); sp.tone = want; return sp.img;   // 화면 전체 빛깔이면 바꿔 끼움 (두 벌을 들고 있지 않게)
  }
  function withLook(name, fn) { const o = over; over = name; try { return fn(); } finally { over = o; } }
  // ── 바닥 그림자 ── 3D(looks.js 해 + live3d-core 발밑 그늘)와 같은 쪽으로 눕는 부드러운 그림자. 한 번 그려 두고 drawImage 만 함
  //   LIVE3D.init 의 light·shadow 로 정해짐(AV.sun). 휴대폰이나 예전 배경(light 가 함수)이면 false → 부르는 쪽이 예전 타원을 그림
  let sun = null, casts = new Map();
  // W = 화면에서 '키 1' 의 px. 그림자가 있는 칸만 그려 둔다 (빈 자리를 칠하지 않게)
  function castImage({ dir, color = '#3a1a10', opacity = .26, flat = .4 }, W) {
    const n = parseInt(color.slice(1), 16), rgb = (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255);
    const dx = -dir[0] / dir[1], dz = -dir[2] / dir[1], l = Math.hypot(dx, dz) || 1e-3, r = .5, R = r * Math.hypot(1, l), c0 = dx / l, s0 = dz / l;   // 바닥(위에서 본) 좌표, 가운데 = 발, 키 = 1
    const cx = dx * .46, cz = dz * .46, ex = Math.hypot(R * c0, r * s0), ez = Math.hypot(R * s0, r * c0), kx = c0 * .06, kz = s0 * .06;   // 해가 눕힌 몸 그림자의 가운데·반폭, 발밑 그늘의 가운데
    const x0 = Math.min(cx - ex, kx - .54), x1 = Math.max(cx + ex, kx + .54), z0 = Math.min(cz - ez, kz - .44), z1 = Math.max(cz + ez, kz + .44);
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil((x1 - x0) * W)); c.height = Math.max(1, Math.ceil((z1 - z0) * W * flat)); const g = c.getContext('2d');
    const spot = (x, z, rx, rz, turn, stops) => { g.save(); g.scale(W, W * flat); g.translate(x - x0, z - z0); g.rotate(turn); g.scale(rx, rz); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([t, a]) => q.addColorStop(t, `rgba(${rgb},${a})`)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    spot(cx, cz, R, r, Math.atan2(dz, dx), [[0, opacity], [.6, opacity], [.8, opacity * .55], [1, 0]]);
    spot(kx, kz, .54, .44, 0, [[0, .42], [.35, .32], [.7, .1], [1, 0]]);
    return { c, x: x0 * W, y: z0 * flat * W };
  }
  /** (x, y) = 발 자리, w = 그림자 반폭(px, 예전 타원과 같은 값 ≈ 키의 .3), k = 진하기 배율. 그렸으면 true */
  function shade(ctx, x, y, w, k = 1) {
    if (!SOFT || !sun) return false;
    const H = w / .3, t = Math.round(Math.log(Math.max(8, H)) * 16); let I = casts.get(t); if (!I) casts.set(t, (I = castImage(sun, Math.exp(t / 16))));   // 크기 단계(6%)마다 한 장 → 늘이지 않고 그대로 찍음 (느린 PC 에서 빠름)
    const a = ctx.globalAlpha; ctx.globalAlpha = a * Math.min(1, k); ctx.drawImage(I.c, Math.round(x + I.x), Math.round(y + I.y)); ctx.globalAlpha = a; return true;
  }
  /** 준비된 그림 (모자라면 더 큰 그림을 만들기 시작). px = 화면에 그려질 키(실제 픽셀) */
  // 'happy#1' = happy 자세의 손동작 둘째 장
  function poseOpts(pose) {
    const { p, v, i } = split(pose), base = Object.assign({ soft: SOFT }, POSES[p], v ? { rotY: VIEW[v] } : null);
    if (i == null) return base;
    const A = animOf(pose), fr = A && A.f[+i]; return fr ? Object.assign({}, base, fr) : base;
  }
  const validPose = (s) => { const { p, v, i } = split(s), A = animOf(s); return !!POSES[p] && (v == null || (v in VIEW && p !== 'back')) && (i == null || !!(A && A.f[+i])); };
  function sprite(s, pose = 'idle', front = false, lazy = false, px = 128, rank = null, sig = null) {
    if (!isSpec(s)) return null;
    if (!validPose(pose)) pose = 'idle';
    pose = plain(pose);
    const k = (sig || sigOf(s)) + '|' + pose, e = CACHE.get(k), size = tierFor(px / FILL);
    if (!lazy && (!e || e.req < size || e.job)) request(k, s, pose, size, front ? RANK.now : rank != null ? rank : pose.includes('#') ? RANK.later : RANK.pose);
    return e && e.best;
  }
  const dpr = () => Math.min(3, window.devicePixelRatio || 1);
  const clayDpr = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  /** 미리 만들어 두기 (대기실 등). px = 화면에 그려질 키(CSS px) */
  function warm(s, poses = ['idle'], front = false, px = 110) {
    if (!isSpec(s)) return;
    poses.forEach((p, i) => sprite(s, p, front, false, px * dpr(), p.includes('@') ? RANK.side : i ? RANK.pose : RANK.first));   // 옆모습은 앞모습 자세들이 다 된 뒤에 (3D 가 켜져 있으면 미뤄 둠)
    if (anim) poses.forEach((p) => { const A = animOf(p); if (A) A.f.forEach((_, i) => sprite(s, p + '#' + i, false, false, px * dpr(), RANK.later)); });
  }
  /** 아직 만들 그림이 남았는지 (3D 가 켜져 있어 미뤄 둔 것은 빼고) */
  const pending = () => queue.filter(can).length + (busy ? 1 : 0);

  // 그림이 없을 때: 몸 색 동그라미 + 점 눈 + 볼
  function blob(ctx, s, x, y, h) {
    const r = h * 0.42, cy = y - r * 1.02;
    if (!SOFT) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, cy, r + Math.max(2, h * 0.035), 0, 7); ctx.fill(); }
    ctx.fillStyle = hexOf(s && s.color); ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e1822'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + k * r * 0.32, cy - r * 0.05, r * 0.08, r * 0.11, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,120,150,.55)'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(x + k * r * 0.58, cy + r * 0.2, r * 0.11, 0, 7); ctx.fill(); }
  }

  /**
   * 캐릭터 그리기. (x, y) = 발 위치, h = 키(px).
   * o: { pose, yaw(몸 방향 라디안 — 네 방향 그림 중 맞는 것. 아직이면 기본 그림을 그쪽으로 뒤집어 씀), flip(좌우 뒤집기), alpha, sx/sy(늘이기·찌그러뜨리기, 발 기준), rot(기울기, 발 기준), front(먼저 그리기),
   *      lazy(그림이 없어도 새로 만들지 않음 — 휴대폰 게임 중 박자가 밀리지 않게) }
   * 돌려주는 값: 그린 그림의 위쪽 y (이름표 자리)
   */
  function draw(ctx, s, x, y, h, o = {}) {
    s = isSpec(s) ? s : random(s);
    const pose = o.yaw != null ? turn(o.pose || 'idle', o.yaw) : o.pose || 'idle', { p: p0, v: view } = split(pose);
    let flip = o.flip;
    const t = ctx.getTransform ? ctx.getTransform() : null, scale = t ? Math.hypot(t.a, t.b) : dpr();
    const px = h * scale * Math.max(Math.abs(o.sx || 1), Math.abs(o.sy || 1));   // 실제로 그려질 픽셀 키
    const sig = sigOf(s), k0 = CACHE.get(sig + '|' + plain(pose));
    let sp = sprite(s, pose, o.front, o.lazy, px, k0 && k0.best ? RANK.pose : view && hold ? RANK.side : RANK.now, sig);
    if (!sp && view) { sp = sprite(s, p0, false, true, px, null, sig); if (+view > 0) flip = !flip; }   // 옆모습이 아직이면 기본 그림을 그쪽으로 뒤집어서
    if (!sp) {   // 그 자세가 아직이면: 뒷모습은 임시 뒷모습, 나머지는 이미 있는 내 기본 자세 → 임시 그림
      if (pose === 'back') sp = stand(s, pose);
      if (!sp && pose !== 'idle') sp = sprite(s, 'idle', false, true, px, null, sig);
      if (!sp) sp = stand(s, pose);
      if (!sp && pose !== 'idle') sp = sprite(s, 'idle', o.front, o.lazy, px, RANK.now, sig);
    }
    if (!sp && hideBlob) return;   // 3D 가 꺼지고 2D 로 돌아온 직후: 임시 동그라미 대신 그림이 준비될 때까지 안 그림
    const sx = o.sx || 1, sy = o.sy || 1;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(sx * (flip ? -1 : 1), sy);
    // 손동작 장 (기본 자세 그림이 있을 때만: 그 그림의 크기·발 위치에 맞춰 겹친다)
    let fr = null;
    const A = anim && !o.still && sp && sp.f && (!view || k0 && sp === k0.best) && animOf(pose);
    if (A) {
      const tt = (o.t != null ? o.t : performance.now() / 1000) + (hash(sig) % 997) / 997 * 4;   // 사람마다 박자를 살짝 다르게
      const n = A.seq.length, j = A.seq[Math.floor(tt * A.fps) % n];
      fr = sprite(s, pose + '#' + j, false, o.lazy, px * 1.3, RANK.hand, sig);
      if (!fr) for (let q = 0; q < A.f.length && !fr; q++) fr = sprite(s, pose + '#' + q, false, true, px, null, sig);   // 그 장이 아직이면 다른 장
      if (!o.lazy) A.f.forEach((_, q) => sprite(s, pose + '#' + q, false, false, px * 1.3, RANK.hand, sig));
      if (fr && !fr.f) fr = null;
    }
    if (fr) {
      // 기본 그림의 잘라 낸 칸(비율) 기준: 높이 bh → h px, 아래 가운데 = 발
      const [rx, ry, rw, rh] = sp.f, z = fr.zoom || 1.3, S = h * FIT / rh;
      const fx = (fr.f[0] - .5) * z + .5, fy = (fr.f[1] - .5) * z + .5, fw = fr.f[2] * z, fh = fr.f[3] * z, m = fr.m * fw * S / fr.bw;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(toned(fr), (fx - rx - rw / 2) * S - m, (fy - ry - rh) * S - m, fw * S + m * 2, fh * S + m * 2);
    } else if (sp) {
      const H = h * FIT, k = H / sp.bh, w = sp.bw * k;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      const m = sp.m, q = m * k;
      ctx.drawImage(toned(sp), sp.bx, sp.by, sp.bw + m * 2, sp.bh + m * 2, -w / 2 - q, -H - q, w + q * 2, H + q * 2);
    } else blob(ctx, s, 0, 0, h * FIT);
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
      const url = await clay.avatarImage(s, size, poseOpts(pose));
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

  return { soft: SOFT, turn, shade, get sun() { return sun; }, set sun(v) { sun = v && v.dir ? v : null; casts.clear(); }, get look() { return look; }, set look(v) { look = v === 'day' || TONE[v] ? v : 'day'; }, withLook, get anim() { return anim; }, set anim(v) { anim = !!v; }, get hideBlob() { return hideBlob; }, set hideBlob(v) { hideBlob = !!v; }, get hold() { return hold; }, set hold(v) { if (hold === !!v) return; hold = !!v; if (!hold) pump(); }, stand, trim, ANIM, KEY, ANIMALS, NAMES, PALETTE, POSES, isSpec, load, save, mine, random, of, colorOf, hexOf, sprite, warm, pending, draw, aspect, fill, mount, hash };
})();
