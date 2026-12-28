// 섬 대기실: 폰 조이스틱으로 섬 위를 뛰어다닌다. 바다·섬 그림은 sumus-island 에서 구운 것(shared/img), 캐릭터는 clay.js avatarCanvas 그림.
// 움직임은 전부 이 화면이 계산한다(부딪힘·점프·바다에 퐁당). 서버는 폰의 {t:'lv', x, y, j} 를 건네주기만 한다.
// 손을 떼면 그 자리에 선다: 저절로 움직이는 일은 없다.
// 좌표: 섬 윗면 = 반지름 1 인 원 (x 오른쪽, y 화면 아래쪽). 화면에서는 세로를 RATIO 로 눌러 그린다.
import { avatarCanvas } from '../shared/clay.js';
import { plateHtml } from '../shared/plate.js';
import { createTags } from './tags.js';

const RATIO = .52, IMG = { X0: -1.76, X1: 1.76, Y0: -.98, Y1: .94 }, ZW = -.1;   // 섬 그림 틀·물 높이 (구울 때 값)
const SPEED = .74, ACC = 11, GRAV = 5.2, JUMP = 1.75, EDGE = 1.02, STALE = 2600, SEA = -.203;   // SEA: 물 높이 (z 단위)
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 물가까지의 거리 (섬 그림의 물가 모양과 같은 식)
function shore(a) {
  const g = (c, w) => { const d = ((a - c + Math.PI) % TAU + TAU) % TAU - Math.PI; return Math.exp(-((d / w) ** 2)); };
  return 1.125 + .016 * Math.sin(3 * a + .6) + .011 * Math.sin(5 * a + 2.1) + .19 * g(-2.62, .3) + .18 * g(-.47, .3) + .075 * g(2.58, .24) + .07 * g(.6, .24);
}
const rngOf = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// 얕은 물에 비치는 빛 그물 무늬 (이음새 없는 256 타일)
function causticTile(size = 256, cells = 18, seed = 5) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), r = rngOf(seed), pts = [], TW = TAU / size;
  for (let i = 0; i < cells; i++) pts.push([r() * size, r() * size]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let d1 = 1e9, d2 = 1e9;
    const X = x + 9 * Math.sin(y * TW * 2 + 1) + 5 * Math.sin(y * TW * 5), Y = y + 9 * Math.sin(x * TW * 2 + 2) + 5 * Math.sin(x * TW * 4 + 1);
    for (const [px, py] of pts) {
      let dx = Math.abs(X - px) % size, dy = Math.abs(Y - py) % size; if (dx > size / 2) dx = size - dx; if (dy > size / 2) dy = size - dy;
      const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const a = Math.max(0, 1 - (Math.sqrt(d2) - Math.sqrt(d1)) / 9), i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.pow(a, 2.4) * 210;
  }
  g.putImageData(img, 0, 0); return c;
}

/* ---------- 캐릭터 그림 (한 캐릭터 = 왼쪽·오른쪽 보기 + 신난 얼굴 + 놀란 얼굴). 필요할 때 한 장씩 만든다 ---------- */
const SHEET = new Map();   // 캐릭터 key → { used, img: { 자세: {c, foot, ppu} | null } }
const POSE = { L: { rotY: -.5 }, R: { rotY: .5 }, HL: { rotY: -.5, mood: 'happy' }, HR: { rotY: .5, mood: 'happy' }, W: { rotY: 0, mood: 'wow' } };
function footOf(c) {   // 맨 아래 불투명한 줄 = 발바닥
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  for (let y = c.height - 1; y > 0; y--) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 120) return y + 1;
  return c.height;
}
function sprite(p, pose) {
  const s = p.sheet; s.used = performance.now();
  if (s.img[pose] === undefined) {
    s.img[pose] = null;
    avatarCanvas(p.data.avatar || {}, 230, POSE[pose]).then(c => { if (c) s.img[pose] = { c, foot: footOf(c), ppu: c.ppu || c.width / 2 }; });
  }
  return s.img[pose] || s.img.L || s.img.R;
}
function sheetOf(avatar) {
  const k = JSON.stringify(avatar || {}); let s = SHEET.get(k);
  if (!s) {
    if (SHEET.size > 90) [...SHEET].sort((a, b) => a[1].used - b[1].used).slice(0, 30).forEach(([q]) => SHEET.delete(q));
    SHEET.set(k, s = { used: performance.now(), img: {} });
  }
  return s;
}

export function createIsle(root, { sfx = () => { }, onPick = () => { } } = {}) {
  root.innerHTML = '<canvas></canvas><div class="isl-tags"></div>';
  const cv = root.firstElementChild, tagBox = root.lastElementChild, ctx = cv.getContext('2d', { alpha: false });
  const men = new Map(), tags = createTags(), fx = [];   // fx: 물보라·먼지
  const pics = {};
  for (const [k, src] of [['isle', '/shared/img/isle.webp'], ['sea', '/shared/img/sea.webp']]) { const im = new Image(); im.onload = () => { pics[k] = im; pre = null; }; im.src = src; }
  let on = false, raf = 0, last = 0, W = 0, H = 0, S = 1, G = { cx: 0, cy: 0, rx: 500, ry: 260 }, pre = null, caus = null, slow = 0, lite = reduced, colorOf = () => null, first = true;
  const glint = (() => { const r = rngOf(12345); return Array.from({ length: 60 }, () => ({ x: r(), y: r(), p: r() * 6.28, sp: .6 + r() * 1.6, w: .5 + r() })); })();
  const rim = Array.from({ length: 97 }, (_, i) => { const a = i / 96 * TAU; return [Math.cos(a), Math.sin(a), shore(a), a]; });

  /* ---------- 크기 ---------- */
  function layout() {
    const fs = window.__frameScale || 1, FW = window.__frameW || 1920, ox = Math.max(0, (innerWidth / fs - FW) / 2), oy = Math.max(0, (innerHeight / fs - 1080) / 2);
    const w = FW + ox * 2, h = 1080 + oy * 2;   // 화면 비율이 달라 남는 띠까지 바다로 채운다
    const k = Math.min(1.25, fs * Math.min(1.5, devicePixelRatio || 1)) * (lite ? .8 : 1);
    if (w === W && h === H && k === S && pre) return;
    W = w; H = h; S = k; root._ox = ox; root._oy = oy;
    Object.assign(cv.style, { left: -ox + 'px', top: -oy + 'px', width: w + 'px', height: h + 'px' });
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const x0 = ox + (FW < 1900 ? 480 : 590), x1 = ox + FW - 24, rx = Math.min((x1 - x0) / 2.42, 550);
    G = { cx: (x0 + x1) / 2, cy: oy + (FW < 1900 ? 590 : 606), rx, ry: rx * RATIO };
    pre = null;
  }
  // 안 움직이는 그림은 화면 크기로 미리 줄여 둔다
  function prepare() {
    const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * S)); c.height = Math.max(1, Math.round(h * S)); const g = c.getContext('2d'); g.scale(S, S); g.imageSmoothingQuality = 'high'; f(g); return c; };
    const iw = (IMG.X1 - IMG.X0) * G.rx, ih = (IMG.Y1 - IMG.Y0) * G.rx;
    pre = {
      sea: mk(W, H, g => {
        if (pics.sea) { const k = Math.max(W / pics.sea.width, H / pics.sea.height); g.drawImage(pics.sea, (W - pics.sea.width * k) / 2, (H - pics.sea.height * k) / 2, pics.sea.width * k, pics.sea.height * k); }
        else { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#35b4cd'); q.addColorStop(1, '#7fe0d6'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
        // 섬 둘레의 얕은 물빛
        for (const [d, al] of [[.34, .1], [.27, .12], [.2, .15], [.135, .2], [.08, .28]]) { g.fillStyle = `rgba(205,255,238,${al})`; ring(g, a => d + .012 * Math.sin(a * 5 + d * 30)); g.fill(); }
      }),
      isle: pics.isle ? mk(iw, ih, g => g.drawImage(pics.isle, 0, 0, iw, ih)) : null, iw, ih,
    };
  }
  function ring(g, f) {
    const wy = G.cy - ZW * .854 * G.rx; g.beginPath();
    rim.forEach((p, i) => { const r = p[2] + f(p[3]), x = G.cx + p[0] * r * G.rx, y = wy + p[1] * r * G.ry; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath();
  }

  /* ---------- 사람 ---------- */
  function spot() {   // 다른 친구와 떨어진 빈 자리
    let best = null, bd = -1;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * .72, x = Math.cos(a) * r, y = Math.sin(a) * r;
      let d = 9; men.forEach(o => { d = Math.min(d, Math.hypot(o.x - x, o.y - y)); });
      if (d > bd) { bd = d; best = { x, y }; }
    }
    return best;
  }
  function setPlayers(list, { color } = {}) {
    if (color) colorOf = color;
    const keep = new Set();
    for (const d of list) {
      if (d.online === false) continue;
      keep.add(d.pid);
      let p = men.get(d.pid);
      if (!p) {
        const s = spot(), drop = !first && on;
        p = { pid: d.pid, x: s.x, y: s.y, z: drop ? 1.5 : 0, vx: 0, vy: 0, vz: 0, ix: 0, iy: 0, at: 0, j: null, air: drop, face: s.x > 0 ? 'L' : 'R', step: Math.random() * 6, sq: 0, sv: 0, happy: 0, wet: 0, el: null, w: 0, h: 0 };
        men.set(d.pid, p);
      }
      const key = [d.name, d.avatar?.plate, d.avatar?.title, colorOf(d) || ''].join('|');
      p.data = d; p.sheet = sheetOf(d.avatar); sprite(p, p.face);
      if (p.key !== key) {
        p.key = key;
        if (!p.el) { p.el = document.createElement('button'); p.el.type = 'button'; p.el.className = 'isl-tag'; p.el.dataset.pid = d.pid; p.el.title = '눌러서 내보내기'; tagBox.append(p.el); }
        p.el.innerHTML = plateHtml(d.name, d.avatar, { size: 'sm', titlePos: 'none' });
        const c = colorOf(d); p.el.classList.toggle('tm', !!c); if (c) p.el.style.setProperty('--tc', c);
        p.w = 0;
      }
    }
    for (const [pid, p] of men) if (!keep.has(pid)) { p.el?.remove(); tags.drop(pid); men.delete(pid); }
    if (on) first = false;
    tagBox.classList.toggle('many', men.size > 20);
  }
  function input(m) {
    const p = men.get(m.pid); if (!p) return;
    let x = m.x / 100, y = m.y / 100; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    p.ix = x; p.iy = y; p.at = performance.now();
    if (p.j != null && m.j !== p.j && !p.air && !p.wet) { p.vz = JUMP; p.air = true; p.sv = 2.2; p.happy = Math.max(p.happy, .7); }   // 여럿이 계속 누르니 점프 소리는 없다
    p.j = m.j;
  }
  function cheer(pid) { const p = men.get(pid); if (p) { p.happy = 1.6; if (!p.air && !p.wet) { p.vz = JUMP * .6; p.air = true; } } }

  let splashAt = 0;
  function splash(p) {
    p.wet = 1.5; p.wx = p.x; p.wy = p.y; p.vx = p.vy = 0;
    const wy = p.y; p.z = SEA;
    for (let i = 0; i < (lite ? 7 : 16); i++) { const a = Math.random() * TAU, v = .12 + Math.random() * .3; fx.push({ k: 'drop', x: p.x, y: wy, z: SEA, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: .8 + Math.random() * 1.1, t: 0, d: .9, r: 4 + Math.random() * 7 }); }
    fx.push({ k: 'ring', x: p.x, y: wy, t: 0, d: 1 }, { k: 'ring', x: p.x, y: wy, t: -.22, d: 1 });
    const t = performance.now(); if (t - splashAt > 250) { splashAt = t; sfx('whoosh'); }
  }
  function sim(dt, now) {
    const list = [...men.values()], n = list.length, R = n > 24 ? .072 : n > 14 ? .08 : .09;
    for (const p of list) {
      if (p.at && now - p.at > STALE) { p.ix = p.iy = 0; }   // 소식이 끊긴 폰은 멈춘다
      p.happy = Math.max(0, p.happy - dt);
      p.sv += (-p.sq * 190 - p.sv * 15) * dt; p.sq += p.sv * dt;   // 말랑 스프링
      if (p.wet) {   // 물속 → 1.5초 뒤 섬으로 퐁
        p.wet = Math.max(0, p.wet - dt);
        if (!p.wet) { const a = Math.atan2(p.y, p.x), r = .62 + Math.random() * .15; p.hop = { x0: p.x, y0: p.y, z0: SEA, x1: Math.cos(a) * r, y1: Math.sin(a) * r, z1: 0, up: .5, d: .75, t: 0 }; p.air = true; }
        continue;
      }
      if (p.hop) {
        const h = p.hop; h.t = Math.min(1, h.t + dt / h.d); p.x = h.x0 + (h.x1 - h.x0) * h.t; p.y = h.y0 + (h.y1 - h.y0) * h.t; p.z = h.z0 + (h.z1 - h.z0) * h.t + Math.sin(h.t * Math.PI) * h.up;
        if (h.t >= 1 && h.z1 < 0) { p.hop = null; p.air = false; p.vz = 0; splash(p); }
        else if (h.t >= 1) { p.hop = null; p.z = 0; p.air = false; p.vz = 0; p.sv = -3.4; }
        continue;
      }
      const k = Math.min(1, dt * (p.air ? 4 : ACC));
      p.vx += (p.ix * SPEED - p.vx) * k; p.vy += (p.iy * SPEED * 1.25 - p.vy) * k;   // 세로는 눌러 보이니 조금 빠르게
      if (!p.ix && !p.iy && Math.hypot(p.vx, p.vy) < .012) p.vx = p.vy = 0;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const sp = Math.hypot(p.vx, p.vy * .8); p.sp = sp;
      if (Math.abs(p.ix) > .18) p.face = p.ix < 0 ? 'L' : 'R';
      if (!p.air) { const q = p.step; p.step += dt * (3.4 + sp * 13) * (sp > .06 ? 1 : 0); if (sp > .45 && !lite && Math.floor(q / Math.PI) !== Math.floor(p.step / Math.PI)) fx.push({ k: 'dust', x: p.x, y: p.y, t: 0, d: .5 }); }
      if (p.air) { p.vz -= GRAV * dt; p.z += p.vz * dt; if (p.z <= 0) { p.sv = -Math.min(5, 1.4 + Math.abs(p.vz) * 1.1); p.z = 0; p.vz = 0; p.air = false; p.leapt = Math.hypot(p.x, p.y) > EDGE + .02; if (!lite && !p.leapt) fx.push({ k: 'dust', x: p.x - .03, y: p.y, t: 0, d: .5 }, { k: 'dust', x: p.x + .03, y: p.y, t: 0, d: .5 }); } }
    }
    // 부딪히면 말랑하게 밀려난다
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = list[i], b = list[j]; if (a.wet || b.wet || a.hop || b.hop || Math.abs(a.z - b.z) > .2) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= R * 2) continue;
      if (d < 1e-4) { dx = .01; dy = 0; d = .01; }
      const nx = dx / d, ny = dy / d, push = (R * 2 - d) / 2, rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      const ma = Math.hypot(a.ix, a.iy) > .1, mb = Math.hypot(b.ix, b.iy) > .1, wa = ma === mb ? 1 : ma ? .7 : 1.3;   // 달려온 쪽보다 서 있던 쪽이 더 밀린다
      a.x -= nx * push * wa * .6; a.y -= ny * push * wa * .6; b.x += nx * push * (2 - wa) * .6; b.y += ny * push * (2 - wa) * .6;
      if (rv > .22) { const q = rv * .75; a.vx -= nx * q; a.vy -= ny * q; b.vx += nx * q; b.vy += ny * q; if (rv > .4) { a.sv -= 1.6; b.sv -= 1.6; } }
    }
    for (const p of list) {
      if (p.wet || p.hop) continue;
      const r = Math.hypot(p.x, p.y);
      if (r <= EDGE) continue;
      if (Math.hypot(p.ix, p.iy) < .1 && !p.air && !p.leapt) { const q = 1 + (EDGE / r - 1) * Math.min(1, dt * 10); p.x *= q; p.y *= q; continue; }   // 가만히 있는데 밀려서 빠지는 일은 없다
      if (!p.air) {   // 섬 끝에서 바다로 폴짝
        const a = Math.atan2(p.y, p.x), q = Math.max(r, shore(a) + .09);
        p.hop = { x0: p.x, y0: p.y, z0: 0, x1: Math.cos(a) * q, y1: Math.sin(a) * q, z1: SEA, up: .2, d: .42, t: 0 }; p.air = true; p.leapt = false; p.happy = .5;
      } else if (r > 1.42) { p.x *= 1.42 / r; p.y *= 1.42 / r; }
    }
    for (const f of fx) { f.t += dt; if (f.k === 'drop') { f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= GRAV * dt; f.z += f.vz * dt; if (f.z < SEA) f.t = 9; } }
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t >= fx[i].d) fx.splice(i, 1);
  }

  /* ---------- 그리기 ---------- */
  const U = () => (men.size > 24 ? 74 : men.size > 14 ? 84 : 98) * G.rx / 560;   // 몸 1 단위 = 몇 px (설계 좌표)
  const sx = x => G.cx + x * G.rx, sy = y => G.cy + y * G.ry;
  function draw(t) {
    if (!pre) prepare();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(pre.sea, 0, 0);
    ctx.setTransform(S, 0, 0, S, 0, 0);
    if (!lite) {
      caus ||= ctx.createPattern(causticTile(), 'repeat');
      const ox = (t * 7) % 256, oy = (t * 4) % 256, k = 3;
      ctx.save(); ctx.globalAlpha = .13 + .03 * Math.sin(t * .7); ctx.scale(k, k * .55); ctx.translate(-ox, -oy); ctx.fillStyle = caus; ctx.fillRect(0, 0, W / k + 256, H / (k * .55) + 256); ctx.restore();
      for (const g of glint) { const a = Math.pow(Math.max(0, Math.sin(t * g.sp + g.p)), 10); if (a < .03) continue; const q = .45 + .75 * g.y; ctx.fillStyle = `rgba(255,255,248,${a * .85})`; ctx.beginPath(); ctx.ellipse(((g.x * W + t * 8 * q) % W + W) % W, g.y * H, 7 * g.w * q, 1.5 * q, 0, 0, 7); ctx.fill(); }
      const v = (t * .14) % 1; ring(ctx, a => .3 - .2 * v + .01 * Math.sin(a * 11 + t)); ctx.strokeStyle = `rgba(255,255,255,${.55 * Math.sin(Math.PI * v)})`; ctx.lineWidth = 4; ctx.stroke();
    }
    const u = (Math.sin(t * .9) + 1) / 2, edge = (a, k) => .02 + .022 * u + k * (.012 * Math.sin(a * 9 + t * .7) + .009 * Math.sin(a * 17 - t * .5));
    ring(ctx, a => edge(a, 1.1) + .03); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill(); ring(ctx, a => edge(a, 1)); ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.fill();
    // 물에 빠진 친구가 섬 뒤쪽이면 섬보다 먼저 그린다
    const list = [...men.values()].sort((a, b) => a.y - b.y), back = p => p.y < 0 && (p.wet || p.z < 0);
    for (const p of list) if (back(p)) man(p, t);
    if (pre.isle) ctx.drawImage(pre.isle, G.cx + IMG.X0 * G.rx, G.cy + IMG.Y0 * G.rx, pre.iw, pre.ih);
    for (const f of fx) if (f.k === 'ring' && f.t > 0) { const q = f.t / f.d; ctx.strokeStyle = `rgba(255,255,255,${.9 * (1 - q)})`; ctx.lineWidth = 5 * (1 - q) + 1; ctx.beginPath(); ctx.ellipse(sx(f.x), sy(f.y) - SEA * G.rx * .42, 20 + 70 * q, (20 + 70 * q) * .45, 0, 0, 7); ctx.stroke(); }
      else if (f.k === 'dust') { const q = f.t / f.d; ctx.fillStyle = `rgba(255,248,226,${.75 * (1 - q)})`; ctx.beginPath(); ctx.ellipse(sx(f.x), sy(f.y) - 8 * q, 7 + 13 * q, 5 + 7 * q, 0, 0, 7); ctx.fill(); }
    const un = U();
    for (const p of list) if (!p.wet && Math.hypot(p.x, p.y) < 1.06) { const q = 1 / (1 + p.z * 1.3); ctx.fillStyle = `rgba(96,52,20,${.3 * q})`; ctx.beginPath(); ctx.ellipse(sx(p.x) + un * .1, sy(p.y) + un * .02, un * .5 * q, un * .17 * q, 0, 0, 7); ctx.fill(); }
    for (const p of list) if (!back(p)) man(p, t);
    for (const f of fx) if (f.k === 'drop') { ctx.fillStyle = 'rgba(238,253,255,.95)'; ctx.beginPath(); ctx.arc(sx(f.x), sy(f.y) - f.z * G.rx * .42, f.r * (1 - f.t / f.d * .5), 0, 7); ctx.fill(); }
  }
  function man(p, t) {
    const un = U(), happy = p.happy > 0 || p.air, s = sprite(p, p.wet ? 'W' : happy ? 'H' + p.face : p.face);
    const moving = p.sp > .06 && !p.air && !p.wet, w = moving ? Math.sin(p.step) : 0;
    let x = sx(p.x), y = sy(p.y) - p.z * G.rx * .42, cut = 0;
    if (p.wet) { y += un * .55 + Math.sin(t * 5) * 3; cut = 1; }
    else if (moving) y -= Math.abs(w) * un * .07;
    p.px = x; p.py = y;
    if (!s) return;
    const breathe = moving || p.air ? 0 : Math.sin(t * 2.4 + p.step) * .012, k = un / s.ppu;
    ctx.save();
    if (cut) { ctx.beginPath(); ctx.rect(x - un * 2, y - un * 3, un * 4, un * 3 - un * .55); ctx.clip(); }
    ctx.translate(x, y); ctx.rotate(w * .09 + clamp(p.vx, -1, 1) * .07);
    const q = clamp(p.sq + breathe + (p.air ? clamp(p.vz * .05, -.08, .09) : 0), -.28, .28); ctx.scale(k * (1 - q * .8), k * (1 + q));
    ctx.drawImage(s.c, -s.c.width / 2, -s.foot); ctx.restore();
  }
  function labels(now) {
    const un = U(), ox = root._ox, oy = root._oy, many = men.size > 20;
    tags.begin({ bounds: [ox + (window.__frameW < 1900 ? 478 : 580), oy + 100, W - ox - 8, H - oy - 64] });
    for (const p of men.values()) {
      if (!p.w && p.el) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; }
      const e = tags.add(p.pid, { x: p.px ?? sx(p.x), top: (p.py ?? sy(p.y)) - un * (p.wet ? 1.02 : 1.36), w: p.w || 80, h: p.h || 30, r: un * .5 }); e.p = p;
    }
    for (const e of tags.solve(now)) { const el = e.p.el; if (!el) continue; el.style.transform = `translate(${(e.x + e.dx - e.w / 2 - ox).toFixed(1)}px,${(e.top + e.dy - e.h - oy).toFixed(1)}px)`; const z = 10 + Math.round(e.p.y * 100 + 200); if (e.p.zi !== z) { e.p.zi = z; el.style.zIndex = z; } }
  }
  function frame(now) {
    if (!on) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const real = now - last; if (lite && real < 30) return;
    last = now; const dt = clamp(real / 1000, 0, .1);
    layout();
    for (let r = dt; r > 0; r -= 1 / 60) sim(Math.min(r, 1 / 60), now);
    draw(now / 1000); labels(now);
    // 느린 PC: 물결 무늬·먼지를 빼고 조금 작게 그린다
    if (!lite && real < 500) { slow += ((real > 38 ? 1 : 0) - slow) * .02; if (slow > .6) { lite = true; pre = null; W = 0; } }
  }
  cv.addEventListener('click', e => {   // 캐릭터를 눌러도 이름표를 누른 것과 같다
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, un = U();
    let hit = null; for (const p of men.values()) if (p.px != null && Math.abs(x - p.px) < un * .55 && y < p.py + 6 && y > p.py - un * 1.3 && (!hit || p.y > hit.y)) hit = p;
    if (hit) onPick(hit.pid);
  });
  return {
    setPlayers, input, cheer,
    show(v) {
      v = !!v; if (v === on) return; on = v; root.hidden = !v;
      if (v) { W = 0; first = false; last = performance.now(); men.forEach(p => { p.ix = p.iy = p.vx = p.vy = 0; }); raf ||= requestAnimationFrame(frame); }
      else { cancelAnimationFrame(raf); raf = 0; }
    },
    get on() { return on; },
    debug: () => ({ lite, slow, n: men.size, men: [...men.values()].map(p => ({ pid: p.pid, x: p.x, y: p.y, z: p.z, wet: p.wet, px: p.px, py: p.py })), tags: [...tagBox.children].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }) }),
  };
}
