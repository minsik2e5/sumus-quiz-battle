// SUMUS ISLAND 섬 마스코트 그림 (문어·꽃게·바다거북·복어·응원단) — /clay/mascots3d.js(three.js)로 자세마다 한 번 굽고
// 2D 캔버스에는 drawImage 로 그린다. 그림이 아직 없으면 false 를 돌려주고, 부르는 쪽은 예전 2D 그림으로 대신 그린다.
// 사용: MASCOT.draw(ctx, kind, pose, x, y, G, { t, sx, sy, rot, alpha, lazy })
//   (x, y) = 발 기준점(바닥), G = 세계 1(게임 2D 코드의 크기 G)이 몇 px 인지. pose = { mood, back, hat, claws, restBoot, band, frames, color, kind... }
//   pose.frames = 다리 흔들기 그림 수 (t 로 돌려 가며 그림: 점토 인형극처럼 초당 fps 장)
// 휴대폰 게임 중에는 lazy:true (새 그림을 만들지 않음) — 대기실에서 MASCOT.warm 으로 미리.
// 줄넘기·무궁화·바나나킥 자세는 블렌더로 미리 구운 그림(img/baked/<게임>/mascots.webp, tools/bake-mascots.js)을 그대로 씀 → three.js 를 안 부름.
//   표(SHEETS)에 없는 자세이거나 ?bake=0 이면 위의 실시간 그림. 그림을 받는 잠깐은 MASCOT.wait() 가 true (예전 2D 그림을 내보내지 않게)
//   o.frame = 몇 번째 장을 쓸지 직접 (줄 잡은 팔: 손 높이 단계)
window.MASCOT = (() => {
  const TIERS = [90, 160, 260, 380, 560, 760];   // 세계 1 당 그림 px (화면 배율 곱하기 전)
  const tierFor = (px) => TIERS.find((t) => t >= px) || TIERS[TIERS.length - 1];
  // 구운 자세: '시트': { '종류|자세': [ppu, [x, y, w, h, 기준점 x, 기준점 y] × 장수] }
  const SHEETS = {
    /* SHEETS — python bake_mascots.py pack 이 채움 (손으로 고치지 말 것) */
    'jr/mascots': {
      'octo|hat:captain,hold:1,mood:idle,set:jr': [215,[0,0,359,292,133.6,249.7],[1447,294,367,291,133.9,249.6],[361,0,363,292,131.8,248.9],[726,0,354,292,131,249.7]],
      'octo|hat:captain,hold:1,mood:squint,set:jr': [215,[0,588,359,291,133.6,249.6]],
      'octo|hat:captain,hold:1,mood:focus,set:jr': [215,[1082,0,359,292,133.6,249.7],[361,588,367,291,133.9,249.6],[1443,0,364,292,131.9,248.9],[0,294,354,292,131,249.7]],
      'octo|hat:captain,hold:1,mood:dizzy,set:jr': [215,[730,588,359,291,133.6,249.6],[356,294,363,292,131.8,249.7]],
      'octo|hat:captain,hold:1,mood:happy,set:jr,wave:1': [215,[1091,588,360,291,135.4,249.6],[1453,588,383,291,150.3,249.6],[721,294,368,292,135.5,248.9],[1091,294,354,292,131,249.7]],
      'octo|only:arm,set:jr': [215,[1095,1312,87,158,64.8,22.7],[936,1312,87,166,64.8,22.7],[777,1312,87,173,64.8,22.7],[618,1312,87,180,64.8,22.7],[389,1312,87,187,64.8,22.8],[1040,881,87,194,64.8,23.5],[951,881,87,201,64.8,23.5],[862,881,87,208,64.8,23.6],[772,881,88,216,64.9,23.6]],
      'crab|claws:{L:none,R:down},mood:idle,set:jr,y:0.36': [206.4,[1129,881,387,189,140.7,156.6],[1518,881,387,189,140.7,156.6]],
      'crab|claws:{L:none,R:down},mood:squint,set:jr,y:0.36': [206.4,[0,1122,387,188,140.7,156.4],[389,1122,387,188,140.7,156.4]],
      'crab|claws:{L:none,R:down},mood:focus,set:jr,y:0.36': [206.4,[778,1122,387,188,140.7,156.4],[1167,1122,387,188,140.7,156.4]],
      'crab|claws:{L:none,R:down},mood:dizzy,set:jr,y:0.36': [206.4,[1556,1122,387,188,140.7,156.4],[0,1312,387,188,140.7,156.4]],
      'crab|claws:{L:none,R:up},mood:happy,set:jr,y:0.36': [206.4,[0,881,384,239,140.9,207.2],[386,881,384,234,140.9,208.2]],
      'crab|only:claw,set:jr': [206.4,[1394,1312,68,137,37.1,18.2],[1324,1312,68,143,37.1,18.2],[1254,1312,68,149,37.1,18.2],[1184,1312,68,156,37.1,18.2],[1025,1312,68,162,37.1,18.2],[866,1312,68,168,37.1,18.2],[707,1312,68,175,37.1,18.2],[548,1312,68,181,37.1,18.2],[478,1312,68,187,37.1,18.2]],
    },
    'mg/mascots': {
      'octo|arms:up,hat:captain,mood:happy,set:mg': [270,[1069,1152,526,345,195.5,324.7],[0,1152,533,346,196.5,324.7],[535,1152,532,346,201.4,324.7],[1245,792,524,347,198.8,324.7]],
      'octo|arms:eyes,back:1,hat:captain,mood:idle,set:mg': [270,[1034,398,399,359,151.7,322.5],[429,792,407,357,160.1,322.5],[838,792,405,357,159.2,322.5],[1435,398,396,359,150.7,322.5]],
      'octo|arms:up,col:#ff6e62,eye:1.2,hat:captain,mood:look,set:mg': [300,[594,0,584,394,217,360.6],[0,0,592,396,218.1,360.6],[1180,0,591,394,223.6,360.6],[0,398,582,392,220.7,360.6]],
      'octo|arms:eyes,hat:captain,mood:idle,rotY:2.2,set:mg': [270,[0,792,427,358,157.5,321.2]],
      'octo|arms:up,col:#ff6e62,eye:1.2,hat:captain,mood:look,rotY:1.1,set:mg': [270,[584,398,448,362,163.1,325]],
      'crab|back:1,set:mg,y:0.3': [150,[267,1500,247,127,102.8,111.3]],
      'crab|claws:{L:up,R:up},mood:focus,set:mg,y:0.3': [150,[1597,1152,265,162,97.5,150.4]],
      'crab|claws:{L:up,R:up},mood:look,set:mg,y:0.3': [150,[0,1500,265,162,97.5,150.4]],
    },
    'bk/mascots': {
      'octo|hat:captain,mood:focus,restBoot:1,set:mg': [243,[0,0,374,320,143.2,282.2]],
      'octo|hat:captain,mood:happy,restBoot:1,set:mg': [243,[1516,0,377,319,146,282.9],[0,322,384,317,152,282.8],[376,0,383,320,150.8,282.2],[386,322,380,317,148.7,282.8]],
      'octo|hat:captain,mood:sad,restBoot:1,set:mg': [243,[761,0,374,320,143.2,282.2]],
      'octo|hat:captain,mood:idle,restBoot:1,set:mg': [243,[1137,0,377,320,146,282.2]],
      'crab|mood:focus,restBoot:1,set:mg,y:0.42': [243,[319,954,454,233,185.9,200]],
      'crab|claws:{L:up,R:up},mood:happy,restBoot:1,set:mg,y:0.42': [243,[353,641,472,307,182,274]],
      'crab|mood:sad,restBoot:1,set:mg,y:0.42': [243,[775,954,454,233,185.9,200]],
      'crab|mood:idle,restBoot:1,set:mg,y:0.42': [243,[1231,954,451,233,183.1,200]],
      'turtle|mood:focus,set:mg': [243,[768,322,357,314,129,284.2]],
      'turtle|mood:happy,set:mg': [243,[0,641,351,311,114,283.9]],
      'turtle|mood:sad,set:mg': [243,[1127,322,357,314,129,284.2]],
      'turtle|mood:idle,set:mg': [243,[1486,322,357,314,129,284.2]],
      'puffer|mood:focus,set:mg': [243,[827,641,320,264,109,243.6]],
      'puffer|mood:happy,set:mg': [243,[1149,641,320,264,109,243.6]],
      'puffer|mood:sad,set:mg': [243,[1471,641,320,264,109,243.6]],
      'puffer|mood:idle,set:mg': [243,[0,954,317,264,105.6,243.6]],
      'octo|hat:captain,mood:focus,restBoot:1,rotY:0.75,set:mg': [170.1,[277,1220,276,222,100.7,199]],
      'octo|hat:captain,mood:focus,restBoot:1,rotY:1.6,set:mg': [170.1,[0,1220,275,223,100,201]],
      'octo|back:1,hat:captain,restBoot:1,rotY:2.4,set:mg': [170.1,[1684,954,268,226,93.7,203.1]],
      'crab|mood:focus,restBoot:1,rotY:0.75,set:mg,y:0.42': [170.1,[491,1445,290,169,114.9,142.8]],
      'crab|mood:focus,restBoot:1,rotY:1.6,set:mg,y:0.42': [170.1,[0,1445,198,176,76.6,146.8]],
      'crab|back:1,restBoot:1,rotY:2.4,set:mg,y:0.42': [170.1,[200,1445,289,175,114.5,148.6]],
      'turtle|mood:focus,rotY:0.75,set:mg': [170.1,[751,1220,220,218,60.5,199.5]],
      'turtle|mood:focus,rotY:1.6,set:mg': [170.1,[555,1220,194,221,55.9,200.2]],
      'turtle|back:1,rotY:2.4,set:mg': [170.1,[973,1220,219,215,60.6,200]],
      'puffer|mood:focus,rotY:0.75,set:mg': [170.1,[1416,1220,214,187,67.9,171.3]],
      'puffer|mood:focus,rotY:1.6,set:mg': [170.1,[1194,1220,220,188,74.2,172.6]],
      'puffer|back:1,rotY:2.4,set:mg': [170.1,[1632,1220,217,181,72.5,171]],
    },
    'bk/mascots-back': {
      'octo|back:1,hat:captain,restBoot:1,set:mg': [243,[375,0,374,322,143.1,290],[751,0,382,322,150.6,290],[1135,0,381,322,149.7,290],[0,0,373,323,142.1,290.1]],
      'octo|back:1,hat:band,restBoot:1,set:mg': [243,[375,0,374,322,143.1,290],[751,0,382,322,150.6,290],[1135,0,381,322,149.7,290],[0,0,373,323,142.1,290.1]],
      'crab|back:1,restBoot:1,set:mg,y:0.42': [243,[322,325,457,244,188.9,209.1]],
      'turtle|back:1,set:mg': [243,[1518,0,356,313,127.3,286.1]],
      'puffer|back:1,set:mg': [243,[0,325,320,266,109.3,243.1]],
    },
    // SHEETS 끝
  };
  // 자세 → 이름 (tools/bake-mascots.js canon 과 같은 규칙: 장수·ph 빼고 이름순)
  const canon = (o) => Object.keys(o).filter((k) => k !== 'frames' && k !== 'ph' && o[k] != null).sort().map((k) => k + ':' + (typeof o[k] === 'object' ? '{' + canon(o[k]) + '}' : o[k] === true ? 1 : o[k])).join(',');
  const BYKEY = new Map(), IMG = {}, KEYS = new WeakMap();
  for (const sh of Object.keys(SHEETS)) for (const k of Object.keys(SHEETS[sh])) BYKEY.set(k, { sh, a: SHEETS[sh][k] });
  /** 구운 그림: { im(다 받았으면), a } · 표에 없거나 못 받았으면 null */
  function baked(kind, pose) {
    if (!window.BAKED || BAKED.off) return null;
    let k = KEYS.get(pose); if (!k) KEYS.set(pose, (k = kind + '|' + canon(pose)));
    const b = BYKEY.get(k); if (!b) return null;
    let s = IMG[b.sh];
    if (!s) {
      s = IMG[b.sh] = { im: null, bad: false }; const im = new Image(); im.decoding = 'async';
      im.onload = () => { const ok = () => { s.im = im; }; im.decode ? im.decode().then(ok, ok) : ok(); }; im.onerror = () => { s.bad = true; }; im.src = '/img/baked/' + b.sh + '.webp';
    }
    return s.bad ? null : { im: s.im, a: b.a };
  }
  const CACHE = new Map();   // key → { best, req, fail }
  const queue = []; let busy = false, modP = null;
  const load = () => (modP ||= import('/clay/mascots3d.js').catch((e) => { console.warn('[MASCOT] mascots3d.js', e); return null; }));
  const dpr = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const keyOf = (kind, pose) => kind + '|' + JSON.stringify(pose);
  function request(k, kind, pose, ppu, front) {
    let e = CACHE.get(k); if (!e) CACHE.set(k, (e = { best: null, req: 0, fail: false }));
    if (e.fail || e.req >= ppu) return;
    e.req = ppu;
    const i = queue.findIndex((j) => j.k === k); if (i >= 0) queue.splice(i, 1);
    (front ? queue.unshift : queue.push).call(queue, { k, kind, pose, ppu });
    pump();
  }
  function pump() {
    if (busy || !queue.length) return;
    busy = true;
    const job = queue.shift();
    load().then(async (m) => {
      if (!m) throw new Error('no mascots3d');
      const r = await m.mascotImage(job.kind, job.pose, job.ppu);
      if (!r) throw new Error('render');
      const img = new Image(); img.decoding = 'async';
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = r.url; });
      const e = CACHE.get(job.k), t = { img, w: r.w, h: r.h, ax: r.ax, ay: r.ay, ppu: r.ppu, tier: job.ppu };
      if (e && (!e.best || e.best.tier < job.ppu)) e.best = t;
    }).catch(() => { const e = CACHE.get(job.k); if (e && !e.best) e.fail = true; })
      .finally(() => { busy = false; setTimeout(pump, document.hidden ? 300 : 12); });
  }
  function sprite(kind, pose, pxPerUnit, lazy, front) {
    const k = keyOf(kind, pose), e = CACHE.get(k), ppu = tierFor(pxPerUnit / dpr());
    if (!lazy && (!e || e.req < ppu)) request(k, kind, pose, ppu, front);
    return e && e.best;
  }
  const frameOf = (pose, f) => (pose.frames ? Object.assign({}, pose, { ph: f / pose.frames }) : pose);
  /** 그리기. 그렸으면 true, 그림이 아직이면 false (예전 그림으로 대신) */
  function draw(ctx, kind, pose, x, y, G, o = {}) {
    pose = pose || {};
    const bk = baked(kind, pose);
    if (bk) {
      if (!bk.im) return false;
      const n = bk.a.length - 1, f = o.frame != null ? Math.max(0, Math.min(n - 1, o.frame)) : pose.frames ? Math.floor((o.t || 0) * (o.fps || 8)) % n : 0, c = bk.a[1 + f], k = G / bk.a[0];
      ctx.save();
      if (o.alpha != null) ctx.globalAlpha *= o.alpha;
      ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.sx || o.sy) ctx.scale(o.sx || 1, o.sy || 1);
      ctx.drawImage(bk.im, c[0], c[1], c[2], c[3], -c[4] * k, -c[5] * k, c[2] * k, c[3] * k);
      ctx.restore(); return true;
    }
    const tr = ctx.getTransform ? ctx.getTransform() : null, scale = tr ? Math.hypot(tr.a, tr.b) : 1;
    const px = G * scale * Math.max(Math.abs(o.sx || 1), Math.abs(o.sy || 1));
    let sp = null;
    if (pose.frames) {
      const n = pose.frames, f = Math.floor((o.t || 0) * (o.fps || 8)) % n;
      sp = sprite(kind, frameOf(pose, f), px, o.lazy);
      for (let i = 1; !sp && i < n; i++) sp = sprite(kind, frameOf(pose, (f + i) % n), px, true);   // 그 장이 아직이면 다른 장
      if (!o.lazy) for (let i = 0; i < n; i++) sprite(kind, frameOf(pose, i), px, false);
    } else sp = sprite(kind, pose, px, o.lazy, o.front);
    if (!sp) return false;
    const k = G / sp.ppu;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); ctx.scale(o.sx || 1, o.sy || 1);
    ctx.drawImage(sp.img, -sp.ax * k, -sp.ay * k, sp.w * k, sp.h * k);
    ctx.restore();
    return true;
  }
  /** 미리 만들기. G = 화면에서 쓸 크기(CSS px) */
  function warm(kind, poses, G) {
    const px = G * dpr();
    for (const p of poses) { if (baked(kind, p)) continue; if (p.frames) for (let i = 0; i < p.frames; i++) sprite(kind, frameOf(p, i), px, false); else sprite(kind, p, px, false); }
  }
  /** 이 자세가 준비됐는지 */
  const wait = (kind, pose) => { const b = baked(kind, pose); return !!b && !b.im; };
  const ready = (kind, pose) => { const b = baked(kind, pose); if (b) return !!b.im; const e = CACHE.get(keyOf(kind, pose.frames ? frameOf(pose, 0) : pose)); return !!(e && e.best); };
  const pending = () => queue.length + (busy ? 1 : 0);
  return { draw, warm, ready, wait, pending };
})();
