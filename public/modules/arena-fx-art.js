// V13.283 펫 아레나 공격 그림: 그림 재료(그림 71 mat-*)로 광선 · 베기 · 투사체 · 터짐 · 필살기를 그린다. 무대(arena-stage.js)가 부르고, 보기만의 것이라 판정과 무관하다.
//   모양 순서는 구성안 4-1 그대로: 예비(총구 빛) → 발사(광선 · 베기 · 투사체) → 맞음(섬광 · 고리 · 조각) → 남는 자국(속성마다 다름).
//   렉 방지: 색을 입힌 그림 · 광선 · 베기는 속성마다 한 번만 만들어 두고 찍기만 한다. 효과 하나는 addFx 한 칸(상한 24) 안에서 그림 몇 장. blur · filter 없음.
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const out3 = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
// 속성마다 솟는 것 · 날아가는 것: [재료, 위를 보게 돌리는 각, 색 입히기]
const PROP = { flame: ['flame', 0], ice: ['shard', -Math.PI / 4], water: ['splash', 0], leaf: ['leaf', -Math.PI / 5], earth: ['rock-a', 0], wind: ['swirl', 0], toxic: ['bubble', 0], star: ['star', 0, 1] };

export function createFxArt({ ctx, mat, mk, tint, pal, rgb, scale, lite, addFx, addRing, addSparks, addGlow, addSmoke, addDebris, addBit, stamp, art, tilt, dim, blit }) {
  const cache = new Map();
  const once = (key, make) => { let c = cache.get(key); if (!c) { c = make(); cache.set(key, c); } return c; };
  const add = on => { ctx.globalCompositeOperation = on ? 'lighter' : 'source-over'; };
  const put = (im, x, y, w, h = w, rot = 0, a = 1) => {
    if (a <= .01 || w < .5) return;
    if (blit && lite() && w * h < 2e4) return blit(im, x, y, w, h, rot, Math.min(1, a)); // 느린 단계: 구워 둔 크기 · 각도로 화소에 맞춰 찍는다
    ctx.globalAlpha = Math.min(1, a);
    if (!rot) { ctx.drawImage(im, x - w / 2, y - h / 2, w, h); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
  };
  const hot = (k, el) => tint(k, rgb(pal(el).c1));
  // 빛 번짐은 보통 합성으로(밝은 바닥에서 더하기로 겹치면 하얗게 타서 펫이 안 보인다), 흰 심지는 작게. 느린 단계(TIERS glow: false)는 번짐 · 심지를 뺀다.
  const glo = (im, x, y, w, h = w, rot = 0, a = 1) => { if (lite()) return; const o = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; put(im, x, y, w, h, rot, a * .62); ctx.globalCompositeOperation = o; };
  const core = (x, y, w, h, rot, a = 1) => lite() ? 0 : put(tint('glow', '255,255,255'), x, y, w * .7, undefined, 0, a * .8);
  // 땅에서 솟는 것 하나: 발밑(x, y)을 기준으로 위로 자란다.
  const grow = (im, x, y, w, h, k, rot = 0, a = 1) => { if (k <= 0) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(x, y - h * k * .46); if (rot) ctx.rotate(rot); ctx.drawImage(im, -w / 2, -h * k / 2, w, h * k); ctx.restore(); };
  const prop = (el, x, y, size, k, a, spin = 0) => { const [n, rot, t] = PROP[el] || PROP.star, im = t ? hot(n, el) : mat[n]; if (el === 'flame') { grow(im, x, y, size * .9, size * 1.5, k, 0, a); return; } put(im, x, y - size * .42 * k, size * k, size * k, rot + spin, a); };

  // 광선 몸통: 가로로 이어 붙일 수 있는 그림(가장자리 물결 + 속에 흐르는 빛줄기). 속성마다 한 번.
  function beamSprite(el) {
    return once('beam' + el, () => {
      const s = scale(), w = 128, h = 64, c = mk(w * s, h * s), g = c.getContext('2d'), P = pal(el), col = rgb(P.c1); g.scale(s, s);
      const wave = (amp, half, fill, f1, f2, p) => {
        g.beginPath();
        for (let x = 0; x <= w; x += 4) g.lineTo(x, h / 2 - half - amp * (Math.sin(x / w * TAU * f1 + p) + .6 * Math.sin(x / w * TAU * f2 + p * 2)));
        for (let x = w; x >= 0; x -= 4) g.lineTo(x, h / 2 + half + amp * (Math.sin(x / w * TAU * f2 + p + 1) + .6 * Math.sin(x / w * TAU * f1 + p)));
        g.closePath(); g.fillStyle = fill; g.fill();
      };
      const gr = g.createLinearGradient(0, 0, 0, h); for (const [o, a] of [[0, 0], [.25, .22], [.5, .6], [.75, .22], [1, 0]]) gr.addColorStop(o, `rgba(${col},${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      wave(2.4, 14, `rgba(${rgb(P.c3)},.85)`, 2, 5, .4); wave(2, 11.5, P.c1, 3, 4, 1.7); wave(1.6, 7.5, P.c2, 2, 5, 3); wave(1.2, 4.4, '#fff', 3, 5, .9);
      g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = i * 18 + 3, y = h / 2 + (i % 2 ? -1 : 1) * (6 + i % 3 * 2.4); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 13, y); g.stroke(); }
      return c;
    });
  }
  // 초승달 베기 자국: 꼬리는 가늘고 옅게, 머리는 희고 굵게.
  function slashSprite(el) {
    return once('slash' + el, () => {
      const s = scale(), n = 128, c = mk(n * s, n * s), g = c.getContext('2d'), P = pal(el); g.scale(s, s); g.translate(n / 2, n / 2);
      const N = 26, A0 = -1.45, A1 = 1.15, moon = (r, thick, fill) => { g.beginPath(); for (let i = 0; i <= N; i++) { const a = A0 + (A1 - A0) * i / N; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (let i = N; i >= 0; i--) { const u = i / N, a = A0 + (A1 - A0) * u, k = Math.sin(Math.PI * Math.min(1, u * .82 + .02)) ** 1.2; g.lineTo(Math.cos(a) * (r - thick * k), Math.sin(a) * (r - thick * k)); } g.closePath(); g.fillStyle = fill; g.fill(); };
      const grad = (c0, a0, a1) => { const gr = g.createLinearGradient(0, -56, 0, 52); gr.addColorStop(0, `rgba(${c0},${a0})`); gr.addColorStop(.55, `rgba(${c0},${a1})`); gr.addColorStop(1, `rgba(${c0},${a1})`); return gr; };
      moon(60, 27, grad(rgb(P.c1), 0, .5)); moon(57, 20, grad(rgb(P.c1), .1, 1)); moon(56, 12, grad(rgb(P.c2), .1, 1)); moon(56, 6.5, grad('255,255,255', .2, 1));
      return c;
    });
  }

  // 투사체 꼬리: 빛줄기 그림에서 위아래 빈 곳을 잘라 낸 얇은 띠(돌려 찍는 넓이를 줄인다)
  function shotSprite(el) {
    return once('shot' + el, () => {
      const s = scale(), u = 34, c = mk(u * 3.1 * s, u * .62 * s), g = c.getContext('2d'); g.scale(s, s); g.translate(0, u * .31);
      const im = hot('streak', el); g.drawImage(im, 0, -u * .7, u * 3.1, u * 1.4); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; g.drawImage(im, 0, -u * .7, u * 3.1, u * 1.4);
      return c;
    });
  }

  const shots = new Map();
  let lastZ = 0, bakeZ = 0, steady = 0;
  function bakeShot(u, ang, el, foe, s) {
    const tx = -Math.cos(ang) * u * 2.3, ty = -Math.sin(ang) * u * 2.3, R = u * .92, x = Math.max(R, R * .4 - tx), y = Math.max(R, R * .4 - ty), w = x + Math.max(R, R * .4 + tx), h = y + Math.max(R, R * .4 + ty, 17 + u * .22);
    const c = mk(w * s, h * s), g = c.getContext('2d'), e = u * 1.28; g.scale(s, s); g.translate(x, y);
    const at = (im, iw, ih, rot = 0) => { g.save(); g.rotate(rot); g.drawImage(im, -iw / 2, -ih / 2, iw, ih); g.restore(); };
    g.globalAlpha = .22; g.fillStyle = '#000'; g.beginPath(); g.ellipse(0, 17, u * .5, u * .2, 0, 0, TAU); g.fill();
    g.globalAlpha = .75; at(hot('glow', el), u * 1.84, u * 1.84); g.globalAlpha = 1;
    g.save(); g.rotate(ang); g.drawImage(shotSprite(el), -u * 2.3, -u * .31, u * 2.9, u * .62); g.restore();
    if (el === 'flame' || el === 'water') at(mat[el === 'flame' ? 'flame' : 'drop'], e * 1.1, e * 1.35, ang - Math.PI / 2);
    else if (el === 'ice') at(mat.shard, e * 1.35, e * 1.35, ang + Math.PI / 4);
    else if (el === 'toxic') at(mat.bubble, e, e);
    else if (el === 'star') at(hot('burst', 'star'), e * 1.3, e * 1.3);
    if (foe) { g.globalAlpha = .75; g.strokeStyle = '#fb7185'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, u * .72, 0, TAU); g.stroke(); }
    return { c, x, y, w, h };
  }

  const F = {
    // 카운트다운 동안 한 프레임에 하나씩: 이 판 펫들의 속성 색 그림을 미리 만든다.
    warm(el, part) { if (part === 'beam') beamSprite(el); else if (part === 'shot') shotSprite(el); else if (part === 'slash') slashSprite(el); else if (part === 'core') tint('glow', '255,255,255'); else hot(part, el); },
    clear() { cache.clear(); shots.clear(); },
    // 쏘는 순간 앞쪽 빛
    muzzle(at, nx, ny, el, big = 0) {
      const x = at.x + nx * 26, y = at.y - 14 + ny * 20, s = big ? 92 : 54, r0 = rnd() * TAU;
      addFx(big ? .3 : .18, (t, q) => { put(hot('burst', el), x, y, s * (.45 + .75 * out3(q)), undefined, r0 + q, 1 - q * q); glo(hot('glow', el), x, y, s * .9, undefined, 0, .8 * (1 - q)); });
      if (!lite()) addSparks(x, y, big ? 9 : 4, el, 190, 8);
    },
    slash(at, nx, ny, el, k = 1) {
      const im = slashSprite(el), ang = Math.atan2(ny * tilt, nx), dir = (F.sw = -(F.sw || 1)), x = at.x + nx * 12, y = at.y - 16 + ny * 10, s = 104 * k;
      addFx(.26, (t, q) => {
        const u = out3(Math.min(1, q / .55)), a = q < .5 ? 1 : 1 - (q - .5) / .5;
        ctx.translate(x + nx * 12 * u, y + ny * 8 * u); ctx.rotate(ang); ctx.scale(1, dir * .86);
        for (let i = lite() ? 0 : 2; i >= 0; i--) { const v = Math.max(0, u - i * .16); ctx.save(); ctx.rotate(-1.25 + 1.55 * v); ctx.globalAlpha = a * [1, .4, .18][i]; ctx.drawImage(im, -s / 2, -s / 2, s, s); ctx.restore(); }
      });
      if (!lite()) addSparks(x + nx * 40, y + ny * 30, 4, el, 170, 8);
    },
    // 맞는 순간 섬광(n: 1 평타 · 2 스킬 · 3 필살): 별 모양 빛 + 튀는 불꽃
    hit(at, el, n = 1) {
      const s = [0, 58, 108, 168][n], im = hot('burst', el), g = hot('glow', el);
      addFx([0, .17, .24, .36][n], (t, q) => { const k = out3(q); if (n > 1) glo(g, at.x, at.y, s * (1.1 - .3 * q), undefined, 0, (1 - q) * .9); put(im, at.x, at.y, s * (.4 + .85 * k), undefined, 0, 1 - q * q); if (q < .35) core( at.x, at.y, s * .55 * (1 - q), undefined, 0, 1 - q / .35); });
      addSparks(at.x, at.y, [0, 5, 11, 20][n], el, [0, 200, 290, 380][n], 6 + n * 3);
    },
    // 광선: 끝까지 뻗고(0.1초) 흐르며 떨리다 가늘어져 사라진다.
    beam(from, to, el, big, wide = 0) {
      const dx = to.x - from.x, dy = to.y - from.y, L = Math.hypot(dx, dy) || 1, nx = dx / L, ny = dy / L, ang = Math.atan2(dy, dx), h = wide || (big ? 74 : 36), dur = big ? .78 : .4;
      const x0 = from.x + nx * 24, y0 = from.y - 14 + ny * 14, len = Math.max(20, L - 16), im = beamSprite(el), tw = h * 2, r0 = rnd() * TAU; let last = 0;
      addFx(dur, (t, q) => {
        const reach = len * out3(Math.min(1, q / .16)), body = q < .1 ? .5 + 5 * q : q < .68 ? 1 + .09 * Math.sin(t * 70) : Math.max(.06, 1 - (q - .68) / .32), a = q < .8 ? 1 : (1 - q) / .2, H = h * body;
        ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang); ctx.globalAlpha = a;
        let x = -((t * 620) % tw), sw = im.width;
        while (x < reach) { const a0 = Math.max(0, x), a1 = Math.min(reach, x + tw); if (a1 > a0) ctx.drawImage(im, (a0 - x) / tw * sw, 0, Math.max(1, (a1 - a0) / tw * sw), im.height, a0, -H / 2, a1 - a0 + .6, H); x += tw; }
        ctx.restore();
        const tx = x0 + Math.cos(ang) * reach, ty = y0 + Math.sin(ang) * reach;
        glo(hot('glow', el), x0, y0, h * .95 * body, undefined, 0, a); core( x0, y0, h * .6 * body, undefined, 0, a);
        put(hot('burst', el), tx, ty, h * 1.6 * body, undefined, r0 + t * 5, a); glo(hot('glow', el), tx, ty, h * 1.7 * body, undefined, 0, a);
        if (!lite() && t - last > .11 && q < .7) { last = t; addSparks(tx, ty, big ? 4 : 2, el, 230, 9); addGlow(x0 + (tx - x0) * rnd(), y0 + (ty - y0) * rnd(), 1, el, 46, 9, .4); }
      });
      if (!lite()) F.muzzle(from, nx, ny, el, big);
    },
    // 굵은 줄기(물대포 · 덩굴 · 번개): 그림을 쏜 자리부터 차례로 드러낸다(늘이지 않음).
    stream(from, len, thick, ang, el, id, im) {
      const dur = id === 'chain' ? .42 : .56, nx = Math.cos(ang), ny = Math.sin(ang), x0 = from.x + nx * 18, y0 = from.y + ny * 12, L = len - 18; let last = 0;
      addFx(dur, (t, q) => {
        const reach = out3(Math.min(1, q / (id === 'vine' ? .42 : .2))), a = q < .72 ? 1 : (1 - q) / .28, flip = id === 'chain' && ((t / .055) | 0) % 2, H = thick * 1.9 * (id === 'jet' ? 1 + .07 * Math.sin(t * 55) : 1) * (q > .72 ? .6 + .4 * a : 1);
        ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang); ctx.globalAlpha = a; if (flip) ctx.scale(1, -1);
        if (im) ctx.drawImage(im, 0, 0, Math.max(1, (im.naturalWidth || im.width) * reach), im.naturalHeight || im.height, 0, -H / 2, L * reach, H);
        else { const b = beamSprite(el); ctx.drawImage(b, 0, -H / 2, L * reach, H); }
        if (id === 'chain') { add(1); ctx.globalAlpha = a * .5; ctx.scale(1, -1); ctx.drawImage(hot('bolt', el), 0, -H * .6, L * reach, H * 1.2); }
        ctx.restore();
        const tx = x0 + nx * L * reach, ty = y0 + ny * L * reach;
        glo(hot('glow', el), x0, y0, thick * 1.5, undefined, 0, a * .9); put(hot('burst', el), tx, ty, thick * 2.3, undefined, t * 6, a * .9);
        if (!lite() && t - last > .11 && q < .7) { last = t; addSparks(tx, ty, 3, el, 220, 9); }
      });
    },
    // 둘레로 번지는 원 + 원을 따라 솟는 것(두 번째 필살기 원 · 지진)
    props(at, R, n, el, size, dur = .8, delay = 0) {
      const seed = rnd() * TAU, list = Array.from({ length: lite() ? Math.ceil(n / 2) : n }, (_, i, a = seed + i / n * TAU * (lite() ? 2 : 1)) => ({ x: at.x + Math.cos(a) * R * rr(.82, 1.06), y: at.y + Math.sin(a) * R * tilt * rr(.82, 1.06), s: size * rr(.75, 1.2), d: rr(0, .16), r: rr(-.35, .35) })).sort((a, b) => a.y - b.y);
      addFx(dur, (t, q) => { for (const p of list) { const u = clamp((q - p.d) / .3, 0, 1), o = clamp((q - .68) / .32, 0, 1); if (u > 0) prop(el, p.x, p.y, p.s, back(u) * (1 - o * .5), 1 - o, el === 'wind' ? t * 9 : p.r); } }, 1, delay);
    },
    // 땅이 울림: 납작한 충격파 + 흙먼지. 땅 속성은 바위가 솟는다. 바닥 자국은 속성마다 다르다.
    quake(at, el, big) {
      const R = big ? 96 : 60, P = pal(el);
      addRing(at.x, at.y, R * .2, R * .2 * tilt * .7, R * 1.25, R * 1.25 * tilt * .7, big ? 7 : 4, P.c1, .55, 0, 1); addRing(at.x, at.y, R * .1, R * .1 * tilt * .7, R * .85, R * .85 * tilt * .7, 3, '#ffffff', .4, .05, 1);
      const im = mat.dust, k = big ? 1 : .65;
      addFx(.6, (t, q) => { const u = out3(q), a = .85 * (1 - q); for (const s of [-1, 1]) { ctx.save(); ctx.translate(at.x + s * R * (.3 + .55 * u), at.y - 8 * k); ctx.scale(s, 1); ctx.globalAlpha = a; const w = 86 * k * (.6 + .7 * u); ctx.drawImage(im, -w / 2, -w * .45, w, w * .6); ctx.restore(); } });
      F.scar(at, el, big);
      if (el === 'earth') { F.props(at, R * .62, big ? 9 : 6, 'earth', big ? 34 : 24, .75); addDebris(at.x, at.y, big ? 22 : 12, 1.1); } else if (big) addDebris(at.x, at.y, 8, .8);
    },
    scar(at, el, big) {
      const k = big ? 1 : .68;
      if (el === 'flame') stamp('scorch', at, 104 * k, 80 * k, .42); else if (el === 'ice') stamp('frost', at, 96 * k, 82 * k, .42); else if (el === 'water') stamp('scorch', at, 90 * k, 60 * k, .14);
      else if (el === 'leaf') for (let i = 0; i < 3; i++) stamp(i % 2 ? 'petal' : 'leaf', { x: at.x + rr(-34, 34) * k, y: at.y + rr(-20, 20) * k }, 15, 15, .75); else if (el === 'wind') stamp('swirl', at, 100 * k, 84 * k, .28);
      else if (el === 'toxic') stamp('puddle', at, 92 * k, 76 * k, .5); else stamp('crack-star', at, 92 * k, 78 * k, big ? .75 : .5);
    },
    // 큰 폭발(운석 · 필살기 마무리): 흰 섬광 → 불덩이 → 연기 · 돌 → 구덩이
    blast(at, el, R = 90) {
      F.hit(at, el, 3); addSmoke(at.x, at.y - 6, 9, el === 'toxic' ? 3 : el === 'flame' ? 0 : 1, 20, R * .35); addDebris(at.x, at.y, 24, 1.3); addGlow(at.x, at.y, 8, el, 150, 17, .5);
      addRing(at.x, at.y, R * .2, R * .15, R * 1.5, R * 1.5 * tilt * .75, 8, pal(el).c1, .6, 0, 1); stamp('crater', at, R * 1.05, R * .9, .8);
    },
    meteor(at, sec, mini) {
      const im = art('fx-meteor'), s = mini ? 58 : 104; let last = 0;
      addFx(sec, (t, q) => {
        const p = q * q * (.6 + .4 * q), x = at.x + 120 * (1 - p), y = at.y - 330 * (1 - p) - 6, k = .55 + .45 * p;
        ctx.globalAlpha = .5 * p; ctx.fillStyle = '#1c1210'; ctx.beginPath(); ctx.ellipse(at.x, at.y, s * .5 * p, s * .3 * p, 0, 0, TAU); ctx.fill();
        add(1); glo(hot('glow', 'flame'), x, y, s * 1.9 * k, undefined, 0, .85); add(0);
        if (im) put(im, x, y, s * k * 1.15); else put(mat.flame, x + 8, y - 12, s * k, undefined, .35);
        if (!lite() && t - last > .07) { last = t; addGlow(x + 14, y - 24, 1, 'flame', 30, 22, .45); if (!mini) addSmoke(x + 20, y - 30, 1, 0, 11, 6); }
      });
    },
    // 속성 터짐(impact에 겹침): 물 왕관 · 얼음 결정 · 불길 · 별빛 …
    bloom(at, el, n) {
      const s = 62 + n * 26, y = at.y + 4;
      if (el === 'water') addFx(.5, (t, q) => { const k = back(Math.min(1, q / .4)); put(mat.splash, at.x, y - s * .2 * k, s * 1.5 * (.4 + .6 * k), s * 1.2 * k, 0, 1 - Math.max(0, (q - .5) / .5)); });
      else if (el === 'ice') addFx(.5, (t, q) => { add(1); put(hot('frost', 'ice'), at.x, at.y - 8, s * 1.5 * back(Math.min(1, q / .35)), undefined, q * .7, 1 - q * q); });
      else if (el === 'flame') addFx(.5, (t, q) => { for (let i = -1; i <= 1; i++) grow(mat.flame, at.x + i * s * .34, y + 10 - Math.abs(i) * 5, s * .62, s * (1.15 - Math.abs(i) * .3), back(clamp((q - Math.abs(i) * .08) / .35, 0, 1)) * (1 + .06 * Math.sin(t * 50 + i)), 0, 1 - Math.max(0, (q - .45) / .55)); });
      else if (el === 'wind') addFx(.5, (t, q) => { put(mat.swirl, at.x, at.y - 8, s * (.6 + 1.1 * out3(q)), s * (.5 + .9 * out3(q)), t * 13, 1 - q); });
      else if (el === 'toxic') { addSmoke(at.x, at.y - 8, 2 + n, 3, 14, 14); addFx(.45, (t, q) => { put(mat.bubble, at.x, at.y - 10, s * back(Math.min(1, q / .5)), undefined, 0, q < .5 ? .85 : .85 * (1 - (q - .5) / .5)); }); }
      else if (el === 'earth') { addDebris(at.x, at.y, 6 + n * 4, 1); addFx(.5, (t, q) => { const k = out3(q); put(mat.dust, at.x, y, s * 1.7 * (.5 + .7 * k), s * .9 * (.6 + .5 * k), 0, 1 - q); }); }
      else if (el === 'leaf') addFx(.5, (t, q) => { put(mat.swirl, at.x, at.y - 8, s * (.6 + .8 * out3(q)), s * (.5 + .7 * out3(q)), -t * 9, .6 * (1 - q)); });
      else addFx(.42, (t, q) => { add(1); put(hot('star', 'star'), at.x, at.y - 8, s * 1.9 * back(Math.min(1, q / .4)), undefined, 0, 1 - q * q); put(hot('stardust', 'star'), at.x, at.y - 8, s * (.8 + q), undefined, q * .8, 1 - q); });
    },
    // 필살기 마무리(맞은 자리, 1.2초): 주변을 어둡게 하고 속성마다 다른 큰 그림
    ult(at, el, im, mine = true) {
      if (mine && !lite()) dim(); // 어두워지는 것은 캔버스가 아니라 바닥 위 DOM 한 장(투명도만 · 칠하기 없음)
      const x = at.x, y = at.y, fade = q => q < .7 ? 1 : (1 - q) / .3, flat = (pic, R) => addFx(1.25, (t, q) => { if (pic) put(pic, x, y, R * 2 * back(Math.min(1, q / .22)), R * 2 * tilt * .8 * back(Math.min(1, q / .22)), 0, fade(q)); }, 0);
      if (el === 'flame') {
        const spots = [[0, 4, 1.25], [-46, -14, .9], [48, -10, .95], [-26, 26, 1], [30, 28, 1.05]].slice(0, lite() ? 3 : 5);
        addFx(1.2, (t, q) => { spots.forEach(([dx, dy, k], i) => { const u = clamp((q - i * .07) / .16, 0, 1), o = clamp((q - .62 - i * .03) / .22, 0, 1), f = ((t / .075 + i) | 0) % 2 ? -1 : 1; if (u <= 0 || o >= 1) return; add(1); glo(hot('glow', 'flame'), x + dx, y + dy, 120 * k, 60 * k, 0, .8 * (1 - o)); add(0); ctx.save(); ctx.translate(x + dx, 0); ctx.scale(f, 1); grow(mat.flame, 0, y + dy + 8, 74 * k * (1 - o * .5), 170 * k, back(u) * (1 + .05 * Math.sin(t * 44 + i * 2)), 0, 1 - o); ctx.restore(); }); });
        F.scar(at, 'flame', 1); F.scar({ x: x - 40, y: y + 14 }, 'flame', 0); F.scar({ x: x + 42, y: y + 8 }, 'flame', 0); addSmoke(x, y - 40, 8, 0, 18, 40);
      } else if (el === 'water') {
        addFx(1.15, (t, q) => { for (const [d, s] of [[0, 1], [.16, 1.45]]) { const u = clamp((q - d) / .26, 0, 1), o = clamp((q - d - .4) / .4, 0, 1); if (u > 0 && o < 1) put(mat.splash, x, y - 34 * back(u) * s + 20 * o, 170 * s * (.4 + .6 * out3(u)), 150 * s * back(u) * (1 - .4 * o), 0, (1 - o) * (s > 1 ? .75 : 1)); } });
        addRing(x, y, 20, 12, 150, 92, 7, pal('water').c2, .8, .05, 1); addRing(x, y, 10, 6, 110, 68, 5, pal('water').c1, .7, .2, 1); addSmoke(x, y - 20, 6, 2, 20, 46);
      } else if (el === 'leaf') {
        flat(im, 104); F.props(at, 78, 10, 'leaf', 34, 1.1, .08); addFx(1.1, (t, q) => put(mat.swirl, x, y - 12, 230 * (.5 + .6 * out3(q)), 180 * (.5 + .6 * out3(q)), -t * 7, .55 * (1 - q)));
      } else if (el === 'earth') {
        flat(im, 118); F.props(at, 74, 11, 'earth', 50, 1.15, .03); F.props(at, 34, 5, 'earth', 66, 1.05, .1); addDebris(x, y, 34, 1.6); addSmoke(x, y, 8, 1, 22, 60); stamp('crater', at, 128, 108, .9);
      } else if (el === 'wind') {
        const tor = art('fx-tornado');
        addFx(1.2, (t, q) => { const u = back(Math.min(1, q / .25)), a = fade(q); for (let i = 0; i < 3; i++) put(mat.swirl, x, y + 6 - i * 34, (190 - i * 44) * u, (116 - i * 26) * u, t * (10 + i * 3), a * .9); if (tor) grow(tor, x + 8 * Math.sin(t * 16), y + 14, 130, 190, u, .05 * Math.sin(t * 13), a); });
        F.props(at, 84, 6, 'leaf', 20, 1, .1);
      } else if (el === 'ice') {
        flat(im, 118); F.props(at, 80, 11, 'ice', 62, 1.2, .04); F.props(at, 36, 5, 'ice', 92, 1.15, .1); addSmoke(x, y, 8, 2, 20, 60);
        addFx(.7, (t, q) => { add(1); put(hot('frost', 'ice'), x, y - 20, 260 * out3(q), undefined, q * .5, 1 - q); });
      } else if (el === 'toxic') {
        addFx(1.25, (t, q) => { const u = back(Math.min(1, q / .3)), a = fade(q); if (im) put(im, x, y - 10, 215 * u * (1 + .04 * Math.sin(t * 9)), 190 * u, 0, a); for (let i = 0; i < (lite() ? 3 : 7); i++) { const v = (q * 1.5 + i * .29) % 1, bx = x + Math.sin(i * 2.4) * 66; put(mat.bubble, bx + 6 * Math.sin(t * 6 + i), y + 20 - v * 104, 16 + i % 3 * 9, undefined, 0, a * Math.sin(v * Math.PI)); } });
        addSmoke(x, y, 8, 3, 22, 56);
      } else {
        const T0 = [[0, 0, 0], [-44, 10, .13], [46, 4, .22], [-10, 24, .33]].slice(0, lite() ? 2 : 4), im2 = hot('bolt', 'star');
        addFx(1, (t, q) => { add(1); for (const [dx, dy, d] of T0) { const u = q - d; if (u < 0 || u > .3) continue; const a = u < .14 ? 1 : 1 - (u - .14) / .16, f = ((t / .05) | 0) % 2 ? 1 : -1, bx = x + dx, by = y + dy; ctx.save(); ctx.translate(bx, by - 170); ctx.rotate(Math.PI / 2); ctx.scale(1, f); ctx.globalAlpha = a; ctx.drawImage(im2, -175, -30, 350, 60); ctx.restore(); put(hot('burst', 'star'), bx, by, 130 * (1.1 - u), undefined, u * 3, a); core( bx, by, 54, undefined, 0, a); } put(hot('star', 'star'), x, y - 12, 250 * out3(Math.min(1, q * 2)), undefined, 0, Math.max(0, 1 - q * 1.6)); });
        if (im) addFx(.75, (t, q) => { const k = (t / .09) | 0, on = q > .82 ? (1 - q) / .18 : k % 3 === 2 ? .45 : 1; ctx.translate(x, y); ctx.scale(k % 2 ? 1 : -1, 1); put(im, 0, -74, 170, 200, 0, on); });
        addFx(.9, (t, q) => { add(1); put(hot('stardust', 'star'), x, y - 20, 150 + 110 * q, undefined, q * .6, 1 - q); }); F.scar(at, 'star', 1);
      }
    },
    // 두 번째 필살기: 원 · 일직선
    ring(at, el, R) {
      for (const [d, w, c] of [[0, 9, pal(el).c1], [.1, 5, '#ffffff'], [.2, 6, pal(el).c2]]) addRing(at.x, at.y, R * .15, R * .15 * tilt, R, R * tilt, w, c, .75, d, 1);
      addFx(.6, (t, q) => { add(1); glo(hot('glow', el), at.x, at.y, R * 2.3 * (.3 + .7 * out3(q)), R * 2.3 * tilt * (.3 + .7 * out3(q)), 0, .9 * (1 - q)); });
      F.props(at, R * .5, 7, el, 46, .85, .05); F.props(at, R * .88, 12, el, 58, .95, .16); F.hit(at, el, 2);
    },
    line(from, len, w, ang, el) {
      const nx = Math.cos(ang), ny = Math.sin(ang), n = lite() ? 5 : 9, moon = el === 'wind' ? slashSprite('wind') : null;
      const list = Array.from({ length: n }, (_, i) => ({ x: from.x + nx * len * (i + 1) / n - ny * rr(-w, w) * .3, y: from.y + ny * len * (i + 1) / n + nx * rr(-w, w) * .3, s: 40 + w * .5 * rr(.7, 1.1) }));
      addFx(.95, (t, q) => {
        if (moon) { for (let i = 0; i < 4; i++) { const u = q * 1.7 - i * .13; if (u <= 0 || u >= 1) continue; const d = len * u, s = 80 + w * 1.4; put(moon, from.x + nx * d, from.y - 12 + ny * d, s, s * .92, ang, (1 - u * u) * (1 - i * .16)); } return; }
        list.forEach((p, i) => { const u = clamp((q - i * .045) / .18, 0, 1), o = clamp((q - .62) / .38, 0, 1); if (u > 0) prop(el, p.x, p.y, p.s, back(u) * (1 - .4 * o), 1 - o); });
      });
    },
    // 독침: 가는 빛줄기 꼬리 + 뾰족한 침
    dart(d, ang, el) {
      ctx.translate(0, -12); ctx.rotate(ang); ctx.drawImage(hot('streak', el), -d * 3.4, -d * .8, d * 4, d * 1.6);
      ctx.beginPath(); ctx.moveTo(d * 1.25, 0); ctx.lineTo(-d * .35, -d * .3); ctx.lineTo(-d * .1, 0); ctx.lineTo(-d * .35, d * .3); ctx.closePath(); ctx.fillStyle = '#f5e9ff'; ctx.fill(); ctx.strokeStyle = pal(el).c3; ctx.lineWidth = 1.4; ctx.stroke();
    },
    // 투사체: 그림자 · 빛 · 꼬리 · 속성 그림을 각도(5도)마다 한 장으로 구워 화소에 맞춰 한 번에 찍는다(다섯 번 돌려 찍던 것의 1/4 값). 도는 것(잎 · 돌 · 바람 · 별)만 그 위에 한 번 더.
    shot(x, y, d, ang, el, skill, tt, foe, m) {
      // 화면 배율이 한동안 멈춰 있으면(1:1은 1 · 난전은 .8) 그 배율로 구워 화소에 딱 맞춘다. 줌이 움직이는 동안은 있는 것을 늘여 찍는다.
      const z = m ? Math.round(m.a * 1000) / 1000 : 0; if (z !== lastZ) { lastZ = z; steady = 0; } else if (z && ++steady === 40) bakeZ = z;
      const u = d * (skill ? 1.25 : 1), s = bakeZ || scale(), key = el + '|' + Math.round(u) + '|' + Math.round(ang * 36 / Math.PI) + '|' + s + (foe ? '|f' : '');
      let c = shots.get(key);
      if (!c) { if (shots.size >= 40) shots.delete(shots.keys().next().value); c = bakeShot(u, ang, el, foe, s); shots.set(key, c); }
      ctx.globalAlpha = 1;
      if (m && Math.abs(m.a - s) < .001) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c.c, Math.round(m.a * x + m.e - c.x * s), Math.round(m.d * (y - 12) + m.f - c.y * s)); ctx.restore(); }
      else ctx.drawImage(c.c, x - c.x, y - 12 - c.y, c.w, c.h);
      const e = u * 1.28;
      if (el === 'star') put(hot('star', 'star'), x, y - 12, e * 1.9, undefined, tt * 5);
      else if (el === 'leaf' || el === 'earth' || el === 'wind') put(mat[el === 'leaf' ? 'leaf' : el === 'earth' ? 'rock-a' : 'swirl'], x, y - 12, e * (el === 'wind' ? 1.5 : 1.1), undefined, tt * (el === 'earth' ? 9 : 14));
      ctx.globalAlpha = 1;
    }
  };
  return F;
}
