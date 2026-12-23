// SUMUS ISLAND 섬 마스코트 그림 (문어·꽃게·바다거북·복어·응원단) — /clay/mascots3d.js(three.js)로 자세마다 한 번 굽고
// 2D 캔버스에는 drawImage 로 그린다. 그림이 아직 없으면 false 를 돌려주고, 부르는 쪽은 예전 2D 그림으로 대신 그린다.
// 사용: MASCOT.draw(ctx, kind, pose, x, y, G, { t, sx, sy, rot, alpha, lazy })
//   (x, y) = 발 기준점(바닥), G = 세계 1(게임 2D 코드의 크기 G)이 몇 px 인지. pose = { mood, back, hat, claws, restBoot, band, frames, color, kind... }
//   pose.frames = 다리 흔들기 그림 수 (t 로 돌려 가며 그림: 점토 인형극처럼 초당 fps 장)
// 휴대폰 게임 중에는 lazy:true (새 그림을 만들지 않음) — 대기실에서 MASCOT.warm 으로 미리.
window.MASCOT = (() => {
  const TIERS = [90, 160, 260, 380, 560, 760];   // 세계 1 당 그림 px (화면 배율 곱하기 전)
  const tierFor = (px) => TIERS.find((t) => t >= px) || TIERS[TIERS.length - 1];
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
    for (const p of poses) { if (p.frames) for (let i = 0; i < p.frames; i++) sprite(kind, frameOf(p, i), px, false); else sprite(kind, p, px, false); }
  }
  /** 이 자세가 준비됐는지 */
  const ready = (kind, pose) => { const e = CACHE.get(keyOf(kind, pose.frames ? frameOf(pose, 0) : pose)); return !!(e && e.best); };
  const pending = () => queue.length + (busy ? 1 : 0);
  return { draw, warm, ready, pending };
})();
