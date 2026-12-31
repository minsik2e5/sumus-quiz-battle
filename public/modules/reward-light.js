// V13.280 기쁜 순간 연출의 빛 엔진. 앱에 이미 있는 빛 그림(assets/arena/mat-*.webp)을 원하는 색으로 물들여 캔버스에 더하기(lighter)로 겹친다.
// 뒤 캔버스(넓고 부드러운 빛: 낮은 해상도)와 앞 캔버스(불꽃 · 별: 또렷하게) 한 장, 그 사이에 큰 고리 · 폭발(낮은 해상도) 한 장. 조각 상한이 있고, 긴 프레임이 이어지는 폰은 조각 수를 스스로 줄인다.
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
export const image = (() => { const m = new Map(); return src => { if (!m.has(src)) m.set(src, load(src)); return m.get(src); }; })();
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const rnd = (a, b) => a + Math.random() * (b - a);
const MATS = { ring: 256, star: 96, streak: 128, burst: 256, ember: 48 }, raw = {}, tinted = new Map();
export const preloadLight = () => Promise.all(Object.keys(MATS).map(async k => { raw[k] ||= await image(`/assets/arena/mat-${k}.webp`); }));
// 물들이기는 무거운 일이라, 움직임이 시작되기 전에 쓸 색을 하나씩 나누어 미리 만든다(한 프레임에 몰리지 않게).
export async function warm(list) { await preloadLight(); for (const [kinds, colors] of list) for (const k of kinds) for (const c of colors) if (!tinted.has(k + c)) { sprite(k, c); await new Promise(r => setTimeout(r)); } }
// 밝은 곳은 하얗게, 어두운 곳은 고른 색으로: 한 번 만들어 두고 다시 쓴다.
function sprite(kind, color) {
  const id = kind + color; if (tinted.has(id)) return tinted.get(id);
  const own = { rays, beam, glow }[kind]; if (own) return tinted.set(id, own(color)).get(id);
  const im = raw[kind]; if (!im) return null;
  const w = MATS[kind], h = Math.round(w * im.height / im.width), c = cv(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data, [r, G, b] = rgb(color);
  for (let i = 0; i < p.length; i += 4) {
    const top = Math.max(p[i], p[i + 1], p[i + 2]) / 255 * p[i + 3] / 255, low = Math.min(p[i], p[i + 1], p[i + 2]) / 255, core = low * low;
    p[i] = r + (255 - r) * core; p[i + 1] = G + (255 - G) * core; p[i + 2] = b + (255 - b) * core; p[i + 3] = top * 255;
  }
  g.putImageData(d, 0, 0); tinted.set(id, c); return c;
}
// 부드러운 빛줄기: 굵기 · 길이가 제각각인 쐐기를 겹친다(같은 간격의 줄무늬가 아니다).
function rays(color) {
  const n = 256, c = cv(n), g = c.getContext('2d'), [r, G, b] = rgb(color); g.translate(n / 2, n / 2); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * 6.283 + Math.sin(i * 7.3) * .11, w = .025 + Math.abs(Math.sin(i * 3.7)) * .075, L = n / 2 * (.55 + Math.abs(Math.sin(i * 5.1)) * .45);
    for (const [k, q] of [[1, .1], [.55, .14], [.22, .16]]) { const f = g.createRadialGradient(0, 0, 8, 0, 0, L); f.addColorStop(0, `rgba(${r},${G},${b},${q})`); f.addColorStop(.35, `rgba(${r},${G},${b},${q * .7})`); f.addColorStop(1, `rgba(${r},${G},${b},0)`); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w * k) * L, Math.sin(a - w * k) * L); g.lineTo(Math.cos(a + w * k) * L, Math.sin(a + w * k) * L); g.fill(); }
  }
  return c;
}
// 가운데가 밝고 끝이 아주 천천히 사라지는 둥근 빛(가장자리가 보이지 않게 여러 단계로 줄인다).
function glow(color) {
  const c = cv(192), g = c.getContext('2d'), [r, G, b] = rgb(color), f = g.createRadialGradient(96, 96, 0, 96, 96, 96);
  for (let i = 0; i <= 12; i++) { const u = i / 12, k = Math.max(0, 1 - u * 3.2) * .8, m = v => Math.round(v + (255 - v) * k); f.addColorStop(u, `rgba(${m(r)},${m(G)},${m(b)},${((1 - u) ** 2.2).toFixed(3)})`); }
  g.fillStyle = f; g.fillRect(0, 0, 192, 192); return c;
}
function beam(color) {
  const c = cv(128, 256), g = c.getContext('2d'), [r, G, b] = rgb(color), f = g.createLinearGradient(0, 0, 128, 0);
  f.addColorStop(0, `rgba(${r},${G},${b},0)`); f.addColorStop(.35, `rgba(${r},${G},${b},.45)`); f.addColorStop(.5, 'rgba(255,255,255,.95)'); f.addColorStop(.65, `rgba(${r},${G},${b},.45)`); f.addColorStop(1, `rgba(${r},${G},${b},0)`); g.fillStyle = f; g.fillRect(0, 0, 128, 256);
  g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.6, 'rgba(0,0,0,.8)'); v.addColorStop(1, '#000'); g.fillStyle = v; g.fillRect(0, 0, 128, 256); return c;
}
// V13.285 제 색 그대로 쓰는 빛 그림: 검은 바탕(또는 흰 바탕의 자국 그림: ink)을 투명하게 바꿔 둔다. 한 번 만들어 두고 다시 쓴다.
const cuts = new Map();
export function cutout(name, { size = 128, ink = false } = {}) {
  if (!cuts.has(name)) cuts.set(name, image(`/assets/arena/mat-${name}.webp`).then(im => {
    if (!im) return null; const c = cv(size, Math.round(size * im.height / im.width)), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const a = ink ? 255 - Math.min(p[i], p[i + 1], p[i + 2]) : Math.max(p[i], p[i + 1], p[i + 2]); if (a && !ink) for (let j = 0; j < 3; j++) p[i + j] = p[i + j] * 255 / a; p[i + 3] = p[i + 3] * a / 255; }
    g.putImageData(d, 0, 0); return c;
  }));
  return cuts.get(name);
}
// 그림의 하얀 실루엣(filter 대신 한 번 만들어 opacity로만 섞는다).
export async function silhouette(src, color = '#fff') { const im = await image(src), c = cv(320); if (!im) return c; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 320, 320); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, 320, 320); return c; }
// 그 알의 무늬가 그대로 있는 껍데기 조각.
export async function shards(src, { l, r, top, cut }) {
  const im = await image(src); if (!im) return [];
  return Array.from({ length: 7 }, (_, i) => { const c = cv(56), g = c.getContext('2d'), S = im.width / 100, x = l + (r - l) * (.2 + .6 * (i / 6)), y = top + (cut - top) * (.45 + (i % 3) * .22), k = 5 + i % 2; g.beginPath(); for (let j = 0; j < k; j++) { const a = j / k * 6.283 + i, q = 17 + (i * 7 + j * 11) % 10; g.lineTo(28 + Math.cos(a) * q, 28 + Math.sin(a) * q * .8); } g.closePath(); g.save(); g.clip(); g.drawImage(im, (x - 7) * S, (y - 7) * S, 14 * S, 14 * S, 0, 0, 56, 56); g.restore(); g.strokeStyle = 'rgba(120,80,40,.55)'; g.lineWidth = 2; g.stroke(); return c; });
}

const weak = () => (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 3;
// o.k: 작은 화면(야차전 경기장)용. 캔버스 한 장에 모두 그린다 { w, h, k: 해상도, cap: 조각 상한, q: 조각 비율 }.
export function light(back, front, soft, o = {}) {
  const W = o.w || innerWidth, H = o.h || innerHeight, sheet = ([c, k]) => { c.width = Math.round(W * k); c.height = Math.round(H * k); return { g: c.getContext('2d'), k }; };
  const one = o.k ? sheet([back, o.k]) : null, layers = one ? [one, one, one] : [[back, .34], [front, Math.min(devicePixelRatio || 1, weak() ? .8 : 1)], [soft, .4]].map(sheet), sheets = [...new Set(layers)];
  const parts = [], cap = 260, most = Math.min(cap, o.cap || cap); let q = (weak() ? .5 : 1) * (o.q || 1), raf = 0, last = 0, slow = 0, dead = false, hold = 0;
  const wake = () => { if (!raf && !dead) { last = 0; raf = requestAnimationFrame(frame); } };
  // s: 크기(px) [처음, 끝], a: 밝기 [올라가는 때, 내려가기 시작하는 때](0~1), z: 0 뒤 · 1 앞(또렷) · 2 앞(큰 빛)
  const add = p => { if (dead || parts.length >= most) return; parts.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, t: 0, delay: 0, max: 1, s: [40, 40], a: [.1, .5], op: 1, z: 1, mix: 'lighter', kind: 'glow', color: '#ffd86b', ...p }); wake(); };
  function frame(now) {
    raf = 0; if (dead) return;
    let dt = last ? Math.min(.05, (now - last) / 1000) : .016; if (last && now - last > 26) { if (++slow > 10 && q > .4) { q *= .7; slow = 0; } } else slow = Math.max(0, slow - .5);
    last = now; if (hold > 0) { hold -= dt; raf = requestAnimationFrame(frame); return; }
    for (const { g } of sheets) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt; const u = p.t / p.max; if (u >= 1) { parts.splice(i, 1); continue; }
      if (p.path) p.path(p, u, dt); else { const f = Math.pow(p.drag, dt * 60); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; } p.rot += p.vr * dt;
      const im = p.img || sprite(p.kind, p.color); if (!im) continue;
      const { g, k } = layers[p.z], e = 1 - (1 - u) ** (p.ease || 1), s = p.s[0] + (p.s[1] - p.s[0]) * e; let o = u < p.a[0] ? u / p.a[0] : u > p.a[1] ? 1 - (u - p.a[1]) / (1 - p.a[1]) : 1; if (p.blink) o *= .55 + .45 * Math.sin(p.t * p.blink + p.x);
      let w = s, h = s * im.height / im.width, r = p.rot; if (p.long) { const v = Math.hypot(p.vx, p.vy); r = Math.atan2(p.vy, p.vx); w = s * Math.min(3.4, .5 + v / p.long); h = s * .34; } if (p.tall) h = p.tall * (p.grow ? e : 1);
      g.globalCompositeOperation = p.mix; g.globalAlpha = Math.max(0, Math.min(1, o * p.op)); const c = Math.cos(r) * k, n = Math.sin(r) * k; g.setTransform(c, n, -n, c, p.x * k, p.y * k); const fl = p.flip ? Math.cos(p.t * p.flip) : 1; if (fl !== 1) g.scale(1, fl);
      g.drawImage(im, p.long ? -w * .85 : -w / 2, p.kind === 'beam' ? -h : -h / 2, w, h);
    }
    if (parts.length) raf = requestAnimationFrame(frame);
  }
  const count = n => Math.max(1, Math.round(n * q)), pick = a => a[Math.random() * a.length | 0];
  return {
    add, freeze: s => { hold = s; }, stop() { dead = true; cancelAnimationFrame(raf); parts.length = 0; },
    // 사방의 빛이 휘어 돌며 한 점으로 모인다.
    gather(x, y, { n = 60, r = [120, 330], ms = 800, colors, size = 26 }) { for (let i = 0; i < count(n); i++) { const a0 = rnd(0, 6.283), r0 = rnd(...r), turn = rnd(1.1, 2.1); add({ kind: 'streak', long: 420, color: pick(colors), s: [size, size * .5], a: [.25, .85], op: .9, delay: Math.random() * ms * .00055, max: ms / 1000 * rnd(.45, .62), path: (p, u, dt) => { const e = u * u * (1.6 - .6 * u), rr = r0 * (1 - e), a = a0 + e * turn, px = p.x, py = p.y, first = !p.on; p.on = 1; p.x = x + Math.cos(a) * rr; p.y = y + Math.sin(a) * rr; if (!first) { p.vx = (p.x - px) / dt; p.vy = (p.y - py) / dt; } else { p.vx = -Math.cos(a); p.vy = -Math.sin(a); } } }); } },
    // 폭발: 하얀 심지 → 충격파 두 겹 → 꼬리 있는 불꽃 → 천천히 떠도는 별.
    burst(x, y, { R = 300, colors, n = 54, stars = 22, up = 0 }) {
      add({ kind: 'glow', z: 0, x, y, color: colors[0], s: [R * .8, R * 3.2], ease: 3, a: [.02, .15], max: .75 }); add({ kind: 'burst', z: 2, x, y, color: colors[0], s: [R * .5, R * 2.1], ease: 4, a: [.02, .2], max: .5, rot: rnd(0, 1) });
      add({ kind: 'ring', z: 2, x, y, color: colors[0], s: [R * .2, R * 2.5], ease: 3, a: [.02, .2], max: .7 }); add({ kind: 'ring', z: 2, x, y, color: colors[1] || colors[0], s: [R * .1, R * 1.7], ease: 2.4, a: [.02, .2], max: .85, delay: .09, rot: 1, op: .8 });
      for (let i = 0; i < count(n); i++) { const a = rnd(0, 6.283), v = R * rnd(1.4, 4.6); add({ kind: 'streak', long: 420, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, drag: .925, g: 190, color: pick(colors), s: [rnd(20, 40), 8], a: [.02, .45], max: rnd(.55, 1.15) }); }
      for (let i = 0; i < count(stars); i++) { const a = rnd(0, 6.283), v = R * rnd(.7, 2.6); add({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up * .6, drag: .93, g: 26, vr: rnd(-1.4, 1.4), color: pick(colors), s: [rnd(22, 58), 6], a: [.04, .5], max: rnd(1, 2), blink: rnd(9, 17) }); }
    },
    shine(x, y, { R = 420, color, ms = 1800, op = .9 }) { for (const d of [1, -1]) add({ kind: 'rays', z: 0, x, y, color, s: [R * 1.3, R * 2.2], ease: 3, a: [.12, .6], max: ms / 1000, rot: d, vr: .2 * d, op: op * (d > 0 ? 1 : .7) }); },
    // 떠다니는 빛 먼지(초점이 나간 큰 빛 + 작은 반짝임).
    dust(n, { colors, ms = 5000, box = [0, 0, W, H] }) { for (let i = 0; i < count(n); i++) { const big = i % 4 === 0; add({ kind: big ? 'glow' : 'ember', z: big ? 0 : 1, x: box[0] + Math.random() * box[2], y: box[1] + Math.random() * box[3], vx: rnd(-10, 10), vy: rnd(-26, -6), color: pick(colors), s: big ? [rnd(40, 90), 60] : [rnd(10, 22), 12], a: [.2, .7], op: big ? .16 : .95, max: ms / 1000 * rnd(.5, 1), delay: Math.random() * .5, blink: big ? 0 : rnd(2, 5) }); } },
    fall(imgs, n, { ms = 3600, size = [18, 34] } = {}) { for (let i = 0; i < count(n); i++) add({ img: pick(imgs), mix: 'source-over', x: rnd(-20, W), y: rnd(-120, H * .15), vx: rnd(-18, 46), vy: rnd(90, 190), rot: rnd(0, 6), vr: rnd(-2, 2), flip: rnd(2, 5), s: Array(2).fill(rnd(...size)), a: [.05, .75], max: ms / 1000 * rnd(.7, 1), delay: Math.random() * .6 }); },
    chips(imgs, x, y, n, { v = [220, 560], size = [18, 34] } = {}) { for (let i = 0; i < count(n); i++) { const a = -Math.PI / 2 + rnd(-1.5, 1.5), s = rnd(...v); add({ img: pick(imgs), mix: 'source-over', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 980, drag: .985, rot: rnd(0, 6), vr: rnd(-9, 9), flip: rnd(4, 9), s: Array(2).fill(rnd(...size)), a: [.01, .7], max: rnd(.8, 1.25) }); } }
  };
}
