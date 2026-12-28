// stage.js — 빔 3D 무대 [3D]
import * as THREE from 'three';
import { RoomEnvironment } from '/vendor/RoomEnvironment.js';
import { soften } from '../shared/looks.js';
import { buildAvatar, buildLaurel, buildTrophy, buildWinterSet, clayKit, clayLook, disposeClayCache, lighter } from '../shared/clay.js';
import { playEmote } from '../shared/emotes.js';
import { icon } from './ic.js';

const TEAM_COLORS = ['#ff5c6c', '#3d8bff', '#2fbf71', '#ffb800'];
const ITEM_ICON = { first: 'bulb', pic: 'photo', double: 'multiplier-2x' };
const PAL = [0xff5d7d, 0x3d9bff, 0xffb21e, 0x22c27a, 0xffcf3f, 0xff8fd0, 0xa99bff, 0x5fd3be];
const AUD_Y = -.72, AUD_Z = 5.0;   // 골든벨 관객석 띠 (무대 앞 아래)
const PODX = 3.15;   // 시상대 2·3등 자리 (가운데에서)
const AW = { tx: 1.62, tz: 2.4, try: -.35, ts: .78, wy: 3.45, wz: -1.4, wr: 2.25 };   // 시상 소품 자리: 트로피(x,z,기울기,크기) · 월계관(높이,뒤,반지름)
// 로비 겨울 소품 배치 (로비 세트 기준). 로비 화면은 카드가 가운데를 덮으니 위쪽 띠·양옆에서 보이게 뒤쪽 가장자리에 크게
const WINTER_SPEC = {
  trees: [{ x: -5.6, z: -5.2, s: 1.9, ry: .4 }, { x: 6.0, z: -6.2, s: 2.1, ry: 2 }],
  hills: [{ x: -6.4, y: -.35, z: -4.0, sx: 2.6, sy: 1.0, sz: 1.8 }, { x: 6.3, y: -.6, z: -5.3, sx: 3.2, sy: 1.3, sz: 2.2 }, { x: -9.6, y: -.2, z: .6, sx: 1.5, sy: .7, sz: 1.2 }, { x: 9.7, y: -.2, z: 1.8, sx: 1.3, sy: .62, sz: 1.1 }],
  balls: [{ x: -4.2, y: 0, z: -3.4, r: .42 }, { x: -3.6, y: 0, z: -3.8, r: .3 }, { x: 4.4, y: 0, z: -3.9, r: .38 }, { x: 5.0, y: 0, z: -3.3, r: .26 }, { x: -8.4, y: 0, z: 2.6, r: .36 }, { x: 8.3, y: 0, z: 3.5, r: .34 }],
};
const SET = { lobby: new THREE.Vector3(0, 0, 0), game: new THREE.Vector3(44, 0, 0), podium: new THREE.Vector3(88, 0, 0) };
const CAM = {
  lobby: { el: .52, az: .2, V: 15.5, t: new THREE.Vector3(0, 1.1, .4) },
  game: { el: .28, az: 0, V: 15, t: null },
  podium: { el: .24, az: 0, V: 14.5, t: new THREE.Vector3(88, 3.6, 0) },
};
const CSS = `
.wrs-root{position:absolute;inset:0;overflow:hidden;background:radial-gradient(900px 700px at -10% -15%,rgba(255,214,229,.55),transparent 65%),radial-gradient(900px 760px at 110% 110%,rgba(213,235,255,.6),transparent 65%),#FFF5EA}
.wrs-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.wrs-ov{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:Pretendard,system-ui,sans-serif;font-weight:800;color:#3A3046}
.wrs-a{position:absolute;left:0;top:0;will-change:transform}
.wrs-tag{position:absolute;left:0;top:4px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:#fff;border:0;border-radius:999px;padding:4px 14px 2px 9px;font:400 19px/1.25 Ssurround,Pretendard,sans-serif;white-space:nowrap;box-shadow:0 1px 2px rgba(120,80,60,.12),0 6px 14px -4px rgba(150,100,80,.4);transition:opacity .3s}
.wrs-tag i{width:10px;height:10px;border-radius:50%;background:var(--c,#FF6FA0);border:0;box-shadow:0 0 0 2px rgba(255,255,255,.9);flex:none;margin-top:-2px}
.wrs-tag span{max-width:var(--tagw,170px);overflow:hidden;text-overflow:ellipsis}
.wrs-ov.dense .wrs-tag{font-size:16px;padding:3px 11px 1px 8px}
.wrs-ov.crowd .wrs-chk{display:none}
.wrs-ov.crowd .wrs-tag.ans{background:#DDF7EE;color:#0E7F63;box-shadow:0 0 0 3px #22C39C,0 6px 14px -4px rgba(18,160,126,.4)}
.wrs-ov.crowd .wrs-tag.ans i{background:#22C39C}
.wrs-tag.off{opacity:.5}
.wrs-tag.big{font-size:28px;padding:7px 20px 4px 13px}
.wrs-chk{position:absolute;left:14px;top:-50px;width:42px;height:42px;border-radius:50%;background:#22C39C;color:#fff;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 #12A07E,0 8px 14px -4px rgba(18,160,126,.45);border:0;animation:wrsPop .35s cubic-bezier(.3,1.8,.5,1)}
.wrs-ico{position:absolute;left:0;top:-30px;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:36px;background:#FFC23C;color:#5B3B00;border:0;box-shadow:0 5px 0 #E5A00F,0 10px 18px -6px rgba(160,110,20,.45);transform:translateX(-50%);animation:wrsRise 1.6s ease-out forwards}
.wrs-z{position:absolute;left:18px;top:-30px;font:400 26px Ssurround,sans-serif;color:#A98BFF;-webkit-text-stroke:5px #fff;paint-order:stroke fill;animation:wrsZ 2.2s ease-in-out infinite}
.wrs-stk{position:absolute;left:0;top:-64px;font:400 44px/1 Ssurround,Pretendard,sans-serif;color:#fff;background:#FF6FA0;border:0;border-radius:20px;padding:10px 20px 6px;box-shadow:0 6px 0 #E0507F,0 16px 28px -8px rgba(224,80,127,.5);white-space:nowrap;text-shadow:0 3px 0 rgba(0,0,0,.12);animation:wrsStk 2.1s cubic-bezier(.2,1.4,.4,1) forwards}
.wrs-stk.big{font-size:64px;background:#FFC23C;color:#5B3B00;text-shadow:none;box-shadow:0 7px 0 #E5A00F,0 18px 30px -8px rgba(160,110,20,.5);padding:12px 26px 8px;top:-96px}
.wrs-stk::before,.wrs-stk::after{content:"";position:absolute;width:24px;height:24px;background:#FFC23C;border:0;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:wrsTw .5s ease-in-out infinite alternate}
.wrs-stk.big::before,.wrs-stk.big::after{background:#FF6FA0}
.wrs-stk::before{left:-20px;top:-16px}.wrs-stk::after{right:-18px;bottom:-12px;animation-delay:.25s}
.wrs-zs{position:absolute;left:14px;top:-40px;font:400 40px Ssurround,sans-serif;color:#A98BFF;-webkit-text-stroke:7px #fff;paint-order:stroke fill;filter:drop-shadow(0 3px 4px rgba(134,103,230,.35));pointer-events:none}
.wrs-zs b{position:absolute;left:0;top:0;font-weight:400;animation:wrsZ 2.4s ease-in-out infinite;opacity:0}
.wrs-zs b:nth-child(2){animation-delay:.8s;font-size:.8em}.wrs-zs b:nth-child(3){animation-delay:1.6s;font-size:.65em}
.wrs-stk.soft{background:#A99BFF;box-shadow:0 6px 0 #8667E6,0 16px 28px -8px rgba(134,103,230,.45);font-size:38px}
.wrs-stk.soft::before,.wrs-stk.soft::after{background:#fff}
.wrs-hp{display:inline-flex;gap:1px;margin-left:2px;font-style:normal}
.wrs-hp b{display:block;width:17px;height:17px;color:#E9DDE3;transition:color .3s}
.wrs-hp b.on{color:#FF5C8A}
.wrs-hp b svg{display:block;width:100%;height:100%}
.wrs-hp b.brk{animation:wrsHpBrk .7s ease both}
.wrs-ov.dense .wrs-hp b{width:14px;height:14px}
.wrs-tag.big .wrs-hp b{width:24px;height:24px}
.wrs-ov .wrs-tag.aud{font-size:14px;padding:2px 9px 0 7px;color:#8F849C;background:#F4F1F8;opacity:.92}
.wrs-ov .wrs-tag.aud i{background:#C9BFE0}
.wrs-hb{position:absolute;left:0;top:-70px;width:84px;height:76px;transform:translateX(-50%);pointer-events:none;animation:wrsHbIn 1.7s ease forwards}
.wrs-hb i{position:absolute;inset:0;color:#FF5C8A;filter:drop-shadow(0 4px 0 #E0416A) drop-shadow(0 10px 12px rgba(224,65,106,.3))}
.wrs-hb i svg{width:100%;height:100%;display:block}
.wrs-hb i.l{clip-path:polygon(0 0,52% 0,40% 30%,56% 52%,42% 74%,50% 100%,0 100%);animation:wrsHbL 1.7s ease forwards}
.wrs-hb i.r{clip-path:polygon(52% 0,100% 0,100% 100%,50% 100%,42% 74%,56% 52%,40% 30%);animation:wrsHbR 1.7s ease forwards}
.wrs-hb em{position:absolute;left:62px;top:-20px;font:400 32px/1 Ssurround,sans-serif;font-style:normal;color:#fff;background:#FF5C8A;border-radius:14px;padding:6px 12px 3px;box-shadow:0 4px 0 #E0416A;animation:wrsHbM 1.7s ease forwards}
.wrs-aud{position:absolute;left:0;top:0;transform:translate(0,-50%);display:flex;align-items:center;gap:8px;font:400 22px/1 Ssurround,Pretendard,sans-serif;color:#8667E6;background:rgba(255,255,255,.85);border-radius:999px;padding:8px 16px 5px 12px;box-shadow:0 4px 12px -4px rgba(134,103,230,.4);white-space:nowrap;opacity:0;transition:opacity .4s}
.wrs-aud.on{opacity:1}
.wrs-aud svg{width:22px;height:22px;color:#FF5C8A}
@keyframes wrsHbIn{0%{opacity:0;transform:translateX(-50%) scale(.2)}14%{opacity:1;transform:translateX(-50%) scale(1.2)}24%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,10px) scale(1)}}
@keyframes wrsHbL{0%,34%{transform:none}100%{transform:translate(-26px,46px) rotate(-38deg)}}
@keyframes wrsHbR{0%,34%{transform:none}100%{transform:translate(26px,46px) rotate(38deg)}}
@keyframes wrsHbM{0%,20%{opacity:0;transform:scale(.3)}32%{opacity:1;transform:scale(1.15)}40%{transform:scale(1)}85%{opacity:1}100%{opacity:0;transform:translateY(-24px)}}
@keyframes wrsHpBrk{0%{transform:none;color:#FF5C8A}30%{transform:scale(1.5) rotate(-12deg);color:#FF5C8A}60%{transform:scale(.8) rotate(10deg)}100%{transform:none}}
@keyframes wrsStk{0%{opacity:0;transform:translateX(-50%) scale(.2) rotate(-25deg)}14%{opacity:1;transform:translateX(-50%) scale(1.25) rotate(-4deg)}24%{transform:translateX(-50%) scale(1) rotate(-6deg)}80%{opacity:1;transform:translate(-50%,-12px) scale(1) rotate(-6deg)}100%{opacity:0;transform:translate(-50%,-40px) scale(.9) rotate(-6deg)}}
@keyframes wrsTw{to{transform:scale(1.35) rotate(30deg)}}
@keyframes wrsPop{0%{transform:scale(0)}100%{transform:scale(1)}}
@keyframes wrsRise{0%{opacity:0;transform:translate(-50%,10px) scale(.4)}15%{opacity:1;transform:translate(-50%,-10px) scale(1.2)}100%{opacity:0;transform:translate(-50%,-110px) scale(1)}}
@keyframes wrsZ{0%{opacity:0;transform:translate(0,0) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translate(16px,-36px) scale(1.2)}}
`;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4s-7.6-4.6-9.2-9.4C1.6 7.4 3.7 4.2 7.1 4.2c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.4 0 5.5 3.2 4.3 6.8-1.6 4.8-9.2 9.4-9.2 9.4z" fill="currentColor"/></svg>';
const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const rnd = (a, b) => a + Math.random() * (b - a);

export async function createStage(container, opts = {}) {
  if (!document.getElementById('wrs-css')) { const s = document.createElement('style'); s.id = 'wrs-css'; s.textContent = CSS; document.head.appendChild(s); }
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const root = document.createElement('div'); root.className = 'wrs-root'; container.appendChild(root);
  const ov = document.createElement('div'); ov.className = 'wrs-ov';
  try { await Promise.race([document.fonts.load('80px Ssurround'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0);
  root.appendChild(renderer.domElement); root.appendChild(ov);
  const scene = new THREE.Scene();
  const look = clayLook(THREE, renderer, scene, RoomEnvironment); const envTex = look.env;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200); scene.add(cam);
  const sun = look.sun; sun.intensity = 3; sun.castShadow = true;
  const lowQ = opts.quality === 'low';
  clayKit(THREE).outline.visible = !lowQ;   // 낮은 화질: 외곽선 없이 (그리기 양 절반)
  sun.shadow.mapSize.set(lowQ ? 1024 : 2048, lowQ ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  scene.add(sun, sun.target);

  const k = clayKit(THREE);
  const own = []; // disposables
  const M = (h, o) => k.clay(typeof h === 'number' ? '#' + h.toString(16).padStart(6, '0') : h);
  const mesh = (g, m, x = 0, y = 0, z = 0, par) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (par) par.add(o); return o; };
  const anim = []; // per-frame prop animations

  // ---------- helpers for props ----------
  function letterTex(ch, fg = '#ffffff') {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.font = '200px Ssurround, "Noto Sans KR", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(80,40,90,.25)'; g.fillText(ch, 134, 146); g.fillStyle = fg; g.fillText(ch, 128, 138);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; own.push(t); return t;
  }
  function tree(x, z, s, col, par) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); par.add(g);
    mesh(k.cyl(.16, .22, 1.2, 12), M('#d9a38a'), 0, .6, 0, g);
    [[0, 1.6, 0, .75], [.45, 1.35, .15, .5], [-.4, 1.4, -.1, .55], [.1, 2.05, -.1, .5]].forEach(([a, b, c, r]) => { const m = mesh(k.sph(18), M(col), a, b, c, g); m.scale.setScalar(r); });
    anim.push(t => { g.rotation.z = Math.sin(t * 1.3 + x) * .03; });
  }
  function balloon(x, y, z, col, par) {
    const g = new THREE.Group(); g.position.set(x, y, z); par.add(g);
    const b = mesh(k.sph(20), k.gloss(col), 0, 0, 0, g); b.scale.set(.55, .65, .55);
    mesh(k.cone(.09, .14, 10), k.gloss(col), 0, -.68, 0, g).rotation.x = Math.PI;
    const s = mesh(k.cyl(.012, .012, 2.2, 4), k.std('#ffffff'), 0, -1.8, 0, g); s.castShadow = false;
    const ph = Math.random() * 6; anim.push(t => { g.position.y = y + Math.sin(t * 1.4 + ph) * .18; g.rotation.z = Math.sin(t * 1.1 + ph) * .08; });
  }
  function star(x, y, z, s, par) {
    const m = mesh(k.star(1, .45, .3), k.gold(), x, y, z, par); m.scale.setScalar(s);
    const ph = Math.random() * 6; anim.push(t => { m.rotation.y = t * 1.2 + ph; m.position.y = y + Math.sin(t * 1.7 + ph) * .2; });
  }
  function rainbow(x, y, z, R, par) {
    ['#ff9aa8', '#ffc38a', '#ffe58a', '#a8e6a1', '#9cd3ff', '#c7b3ff'].forEach((c, i) => { const m = mesh(k.torus(+(R - i * .42).toFixed(2), .21, Math.PI), M(c), x, y, z, par); m.castShadow = false; });
    [-1, 1].forEach(s => [[0, 0, .9], [.7, -.1, .65], [-.7, -.15, .6]].forEach(([a, b, r]) => { const m = mesh(k.sph(16), M('#ffffff'), x + s * (R - 1.05) + a, y + b, z + .3, par); m.scale.setScalar(r); }));
  }
  // pal 이 있으면 구슬마다 그 색(트리 전구), 깜빡일 때 하양으로. 없으면 노랑↔분홍 (기존 무대 전구 줄). pts(i) 가 돌려주는 점에 .s 가 있으면 그 크기로
  function bulbs(n, pts, par, pal) {
    const im = new THREE.InstancedMesh(k.sph(10), new THREE.MeshBasicMaterial({ toneMapped: false }), n); own.push(im.material, im);
    const d = new THREE.Object3D(), cA = new THREE.Color('#fff3b0'), cB = new THREE.Color('#ff9cc0'), cW = new THREE.Color('#ffffff'), cs = pal ? pal.map(c => new THREE.Color(c)) : null;
    const base = i => cs ? cs[i % cs.length] : cA;
    for (let i = 0; i < n; i++) { const p = pts(i); d.position.copy(p); d.scale.setScalar(p.s || .09); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, base(i)); }
    par.add(im); let last = -1;
    anim.push(t => { const f = Math.floor(t * 4); if (f === last) return; last = f; for (let i = 0; i < n; i++) im.setColorAt(i, (i + f) % 3 === 0 ? (cs ? cW : cB) : base(i)); im.instanceColor.needsUpdate = true; });
    return im;
  }

  // ---------- LOBBY set ----------
  const sets = {};
  {
    const g = sets.lobby = new THREE.Group(); g.position.copy(SET.lobby); scene.add(g);
    const prof = [[0, -1], [7.7, -1], [8.1, -.85], [8.25, -.5], [8.1, -.12], [7.8, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    const plat = mesh(new THREE.LatheGeometry(prof, 64), M('#f7cddb'), 0, 0, 0, g); own.push(plat.geometry);
    const top = mesh(k.cyl(7.5, 7.5, .06, 64), M('#fff4ec'), 0, .02, 0, g);
    const ring = mesh(k.torus(6.2, .06), M('#ffd3e1'), 0, .05, 0, g); ring.rotation.x = Math.PI / 2;
    bulbs(56, i => { const a = i / 56 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 8.28, -.5, Math.sin(a) * 8.28); }, g);
    rainbow(0, -.6, -9, 9.2, g);
    tree(-6.3, -4.6, 1.15, '#9ad97f', g); tree(6.4, -4.4, 1.05, '#ffb3c7', g); tree(-7.2, 1.5, .8, '#ffb3c7', g); tree(7.1, 2.2, .75, '#9ad97f', g);
    balloon(-8.6, 3.2, 3.5, '#ff7fa0', g); balloon(-9.3, 3.8, 2.6, '#7fc4ff', g); balloon(8.7, 3.4, 3.2, '#ffd54a', g); balloon(9.4, 3.9, 2.2, '#a99bff', g);
    star(-4.5, 6.2, -6, .45, g); star(4.8, 6.6, -6, .4, g); star(0, 7.8, -7.5, .5, g);
    const word = ['W', 'O', 'R', 'D', '★', 'R', 'A', 'C', 'E'], cols = ['#ff8fab', '#ffb35c', '#ffd85a', '#8edb75', '#ffcf3f', '#5fd3be', '#72b8ff', '#a99bff', '#ff9cbb'];
    word.forEach((ch, i) => {
      const a = Math.PI * (1.5 + (i - 4) * .095), R = 6.9, b = new THREE.Group(); b.position.set(Math.cos(a) * R, .7, Math.sin(a) * R + .6); b.rotation.y = -(a - Math.PI * 1.5) * .9; g.add(b);
      mesh(k.rbox(1.3, 1.3, 1.3, .2), M(cols[i]), 0, 0, 0, b);
      const lm = new THREE.MeshBasicMaterial({ map: letterTex(ch), transparent: true, toneMapped: false }); own.push(lm);
      const p = new THREE.Mesh(k.G('lplane', () => new THREE.PlaneGeometry(1.15, 1.15)), lm); p.position.z = .66; b.add(p);
      anim.push(t => { const ph = (t * 1.2 - i * .18) % 4.5; const h = ph > 0 && ph < .5 ? Math.sin(ph / .5 * Math.PI) : 0; b.position.y = .7 + h * .9; b.rotation.z = h * .15 * (i % 2 ? 1 : -1); });
    });
    sets.lobby.teamMats = new THREE.Group(); g.add(sets.lobby.teamMats);
    // 겨울 소품 (시즌이 겨울일 때만 보인다): 말랑한 트리 + 눈 언덕·눈덩이. 처음부터 만들어 두고(셰이더 미리 준비) 보이기만 바꾼다.
    // 같은 재질 조각은 하나로 합쳐 둔 것이라 그리기가 몇 번 안 된다 (트리 초록 1 · 줄기 1 · 눈 1 · 별 · 전구 1).
    const wg = sets.lobby.winter = new THREE.Group(); wg.visible = false; g.add(wg);
    const W = buildWinterSet(THREE, WINTER_SPEC);
    if (W.tiers) mesh(W.tiers, k.clay('#5cc07f'), 0, 0, 0, wg);
    if (W.trunks) mesh(W.trunks, k.clay('#b98558'), 0, 0, 0, wg);
    if (W.snow) { const sn = mesh(W.snow, k.clay('#ffffff'), 0, 0, 0, wg); sn.castShadow = false; }
    W.stars.forEach((sp, si) => { const m = mesh(k.star(1, .45, .3), k.gold(), sp.x, sp.y, sp.z, wg); m.scale.setScalar(sp.s); const ph = si * 2.1; anim.push(t => { m.rotation.y = t * 1.1 + ph; m.scale.setScalar(sp.s * (1 + Math.sin(t * 3 + ph) * .06)); }); });
    if (W.bulbs.length) bulbs(W.bulbs.length, i => { const b = W.bulbs[i]; const v = new THREE.Vector3(b.x, b.y, b.z); v.s = .075 * b.s; return v; }, wg, W.bulbs.map(b => b.c));
    // 시즌 확인: window.Season (shared/season.js) 의 state().winter — 0.5초마다 한 번만 읽는다
    let wChk = -1;
    anim.push(t => { if (t - wChk < .5) return; wChk = t; let w = false; try { w = !!(window.Season && window.Season.state && window.Season.state().winter); } catch (e) { } if (w !== wg.visible) wg.visible = w; });
  }
  // ---------- GAME set ----------
  {
    const g = sets.game = new THREE.Group(); g.position.copy(SET.game); scene.add(g);
    mesh(k.rbox(38, .7, 5.6, .25), M('#f6cbd9'), 0, -.35, 1.2, g);
    mesh(k.rbox(37.6, .08, 5.2, .04), M('#fff4ec'), 0, .0, 1.25, g);
    mesh(k.rbox(38, 2.0, 2.6, .25), M('#e3dcf6'), 0, 1.0, -1.3, g);
    mesh(k.rbox(37.6, .08, 2.3, .04), M('#f6f2ff'), 0, 2.0, -1.3, g);
    bulbs(60, i => new THREE.Vector3(-18 + i * .61, 1.0, .02), g);
    bulbs(60, i => new THREE.Vector3(-18 + i * .61, -.35, 4.05), g);
    rainbow(0, 1.5, -9, 12, g);
    sets.game.peds = new THREE.Group(); g.add(sets.game.peds);
    // 골든벨 관객석 막: 뒤 계단(관객석) 앞에 세운 반투명 연보라 판. 처음부터 만들어 두고(셰이더 미리 준비) 투명도만 바꾼다.
    // 앞줄 캐릭터는 이 판보다 앞(카메라 쪽)이라 가려지지 않고, 계단 위 탈락한 친구들만 흐리게 보인다.
    const vc = document.createElement('canvas'); vc.width = 4; vc.height = 64; const vg = vc.getContext('2d'); const vgr = vg.createLinearGradient(0, 0, 0, 64);
    vgr.addColorStop(0, 'rgba(255,255,255,0)'); vgr.addColorStop(.3, 'rgba(255,255,255,1)'); vgr.addColorStop(1, 'rgba(255,255,255,1)'); vg.fillStyle = vgr; vg.fillRect(0, 0, 4, 64);
    const vtex = new THREE.CanvasTexture(vc); own.push(vtex);
    const vm = new THREE.MeshBasicMaterial({ color: '#EEE9F7', map: vtex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }); own.push(vm);
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.5), vm); own.push(veil.geometry);
    veil.position.set(0, AUD_Y + .55, AUD_Z + .75); veil.renderOrder = 2; veil.visible = false; g.add(veil);
    sets.game.veil = veil;
    // 골든벨 관객석 바닥: 무대 앞 낮은 띠 (탈락한 친구들이 작게 서서 응원). 처음부터 만들어 두고 보이기만 바꾼다
    const pit = mesh(k.rbox(38, .12, 2.2, .05), M('#efe6fb'), 0, AUD_Y - .06, AUD_Z - .3, g); pit.castShadow = false; pit.visible = false;
    sets.game.pit = pit;
  }
  // ---------- PODIUM set ----------
  {
    const g = sets.podium = new THREE.Group(); g.position.copy(SET.podium); scene.add(g);
    mesh(k.rbox(40, .7, 9, .25), M('#f6cbd9'), 0, -.35, -1, g); mesh(k.rbox(39.6, .08, 8.6, .04), M('#fff4ec'), 0, 0, -1, g);
    // 시상대 간격: 위에 뜨는 이름 카드(HTML)가 시상대마다 하나씩 겹치지 않게 조금 벌려 둔다
    const steps = [[0, 2.2, '#ffd75e', '1'], [-PODX, 1.45, '#d9def0', '2'], [PODX, .9, '#f6b993', '3']];
    sets.podium.stepObjs = [];
    // 숫자판 재질 1·2·3 (공동 순위면 시상대 숫자를 바꿔 끼운다: 1·2·2 등. 같은 종류 재질이라 셰이더가 새로 생기지 않음)
    sets.podium.numMats = ['1', '2', '3'].map(n => { const lm = new THREE.MeshBasicMaterial({ map: letterTex(n), transparent: true, toneMapped: false }); own.push(lm); return lm; });
    sets.podium.numPlanes = [];
    sets.podium.risers = [];   // 시상식 연출: 시상대가 바닥에서 쑥 올라온다 (같은 상자를 세로로 늘릴 뿐, 새 재질·셰이더 없음)
    sets.podium.tops = steps.map(([x, h, c, n]) => {
      const st = mesh(k.rbox(2.6, h, 2.4, .18), M(c), x, h / 2, 0, g);
      const p = new THREE.Mesh(k.G('nplane', () => new THREE.PlaneGeometry(1.1, 1.1)), sets.podium.numMats[+n - 1]); p.position.set(x, h / 2, 1.22); g.add(p);
      sets.podium.stepObjs.push(st, p); sets.podium.numPlanes.push(p);
      sets.podium.risers.push({ st, pl: p, h, s: 1 });
      return new THREE.Vector3(x, h, 0);
    });
    [[-9, .5, -1.5], [9, .5, -1.5], [-9.5, 1.0, -3.6], [9.5, 1.0, -3.6]].forEach(([x, h, z]) => mesh(k.rbox(9, h, 2.2, .15), M(h > .6 ? '#e3dcf6' : '#efe6fb'), x, h / 2, z, g));
    rainbow(0, 0, -9, 10.5, g);
    balloon(-6, 5.5, -3, '#ff7fa0', g); balloon(-5.2, 6.2, -3.6, '#7fc4ff', g); balloon(6, 5.6, -3, '#ffd54a', g); balloon(5.3, 6.3, -3.6, '#a99bff', g);
    star(-3.2, 6.5, -4, .4, g); star(3.4, 6.9, -4, .45, g); star(0, 7.6, -5, .5, g);
    // spot beams
    const bt = document.createElement('canvas'); bt.width = 4; bt.height = 128; const bg = bt.getContext('2d'); const gr = bg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); bg.fillStyle = gr; bg.fillRect(0, 0, 4, 128);
    const btex = new THREE.CanvasTexture(bt); own.push(btex);
    sets.podium.beams = [];   // 시상식 연출: 자리마다 빛기둥이 켜진다 ([2등, 1등, 3등] 순서)
    [[-PODX, '#ffe9a8'], [0, '#ffffff'], [PODX, '#ffd0e4']].forEach(([x, c], i) => {
      const bm = new THREE.MeshBasicMaterial({ color: c, map: btex, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); own.push(bm);
      sets.podium.beams.push({ m: bm, place: [2, 1, 3][i], base: .07, to: .07 });
      const b = new THREE.Mesh(k.cyl(.25, 1.8, 12, 24, true), bm); b.position.set(x, 6, -.2); g.add(b);
      anim.push(t => { b.rotation.z = Math.sin(t * .8 + i * 2) * .12; });
    });
    // 시상 소품 (3D): 금색 트로피 + 월계관. 처음부터 만들어 두고(셰이더 미리 준비) 보이기·크기만 바꾼다.
    // 트로피 = 1등 시상대 앞 바닥 오른쪽(숫자판 '1' 과 위쪽 이름 카드·왕관을 가리지 않는 자리), 월계관 = 1등 뒤 (카드 뒤로 겹쳐 보이는 반원)
    const tro = buildTrophy(THREE); tro.visible = false; tro.position.set(AW.tx, 0, AW.tz); tro.rotation.y = AW.try; g.add(tro);
    const lau = buildLaurel(THREE); own.push(lau);
    const wp = new THREE.Group(); wp.visible = false; wp.add(lau); g.add(wp);
    sets.podium.awards = { tro, wp, hide() { tro.visible = wp.visible = false; } };
    anim.push(t => { if (tro.visible) tro.rotation.y = AW.try + Math.sin(t * 1.3) * .22; if (wp.visible) wp.rotation.y = Math.sin(t * .7) * .1; });
  }

  // ---------- particles (camera space) ----------
  function pool(n, geo, mat) {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; own.push(geo, mat); cam.add(im);
    const P = Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, max: 1 }));
    const d = new THREE.Object3D(); let head = 0;
    for (let i = 0; i < n; i++) { d.scale.setScalar(0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new THREE.Color(1, 1, 1)); }
    return {
      im, spawn(f) { const q = P[head]; head = (head + 1) % n; f(q); im.setColorAt(P.indexOf(q), q.c); im.instanceColor.needsUpdate = true; },
      clear() { for (let i = 0; i < n; i++) { P[i].life = 0; d.scale.setScalar(0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } im.instanceMatrix.needsUpdate = true; this.dirty = false; },
      tick(dt, g, drag, shrink) {
        let any = false;
        for (let i = 0; i < n; i++) {
          const q = P[i]; if (q.life <= 0) continue; any = true; q.life -= dt;
          q.v.y -= g * dt; q.v.multiplyScalar(1 - drag * dt); q.p.addScaledVector(q.v, dt);
          q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt;
          d.position.copy(q.p); d.rotation.copy(q.r); d.scale.setScalar(q.life > 0 ? q.s * (shrink ? Math.min(1, q.life / q.max * 1.5) : Math.min(1, q.life * 2)) : 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
        }
        if (any || this.dirty) { im.instanceMatrix.needsUpdate = true; this.dirty = any; }
      },
    };
  }
  const confettiP = pool(320, new THREE.PlaneGeometry(.26, .16), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }));
  const sg = new THREE.Shape(); for (let i = 0; i < 8; i++) { const r = i % 2 ? .18 : .5, a = i * Math.PI / 4; i ? sg.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sg.moveTo(r, 0); }
  const sparkP = pool(500, new THREE.ShapeGeometry(sg), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const puffP = (() => { const p = pool(120, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })); cam.remove(p.im); scene.add(p.im); return p; })();
  const camLocal = v => cam.worldToLocal(v.clone());
  function sparkBurst(world, n = 24, cols = [0xffe27a, 0xffffff, 0xff9cc0], spd = 4) {
    const c = camLocal(world); c.z = -2;
    for (let i = 0; i < n; i++) sparkP.spawn(q => { const a = Math.random() * Math.PI * 2, s = rnd(.4, 1) * spd; q.p.copy(c); q.v.set(Math.cos(a) * s, Math.sin(a) * s + 1, 0); q.r.set(0, 0, Math.random() * 6); q.w.set(0, 0, rnd(-6, 6)); q.s = rnd(.25, .5); q.life = q.max = rnd(.5, 1); q.c = new THREE.Color(cols[i % cols.length]); });
  }
  function puff(world, n = 8) {
    for (let i = 0; i < n; i++) puffP.spawn(q => { const a = i / n * Math.PI * 2; q.p.copy(world).add(new THREE.Vector3(Math.cos(a) * .4, .1, Math.sin(a) * .4)); q.v.set(Math.cos(a) * 2.2, .8, Math.sin(a) * 2.2); q.r.set(0, 0, 0); q.w.set(0, 0, 0); q.s = rnd(.14, .24); q.life = q.max = .5; q.c = new THREE.Color(0xffffff); });
  }

  // ---------- 연속 정답 불꽃 (스티커 모양 스프라이트, 캐릭터 뒤) ----------
  // 3연속 이상: 주황 불꽃, 5연속 이상: 더 크고 파랑·보라 불꽃. 텍스처 2장 + 재질 2개를 모두 같이 쓴다.
  function flameTex(outer, inner) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d');
    const path = (sx, sy, ox, oy) => {
      g.beginPath(); g.moveTo(64 * sx + ox, 186 * sy + oy);
      g.bezierCurveTo((64 - 66) * sx + ox, 180 * sy + oy, (64 - 62) * sx + ox, 110 * sy + oy, (64 - 40) * sx + ox, 70 * sy + oy);
      g.quadraticCurveTo((64 - 32) * sx + ox, 96 * sy + oy, (64 - 20) * sx + ox, 100 * sy + oy);
      g.quadraticCurveTo((64 - 24) * sx + ox, 40 * sy + oy, 64 * sx + ox, 6 * sy + oy);
      g.quadraticCurveTo((64 + 10) * sx + ox, 52 * sy + oy, (64 + 24) * sx + ox, 70 * sy + oy);
      g.quadraticCurveTo((64 + 30) * sx + ox, 48 * sy + oy, (64 + 40) * sx + ox, 36 * sy + oy);
      g.bezierCurveTo((64 + 66) * sx + ox, 96 * sy + oy, (64 + 66) * sx + ox, 178 * sy + oy, 64 * sx + ox, 186 * sy + oy);
      g.closePath();
    };
    g.lineJoin = 'round';
    path(1, 1, 0, 0); g.fillStyle = outer; g.fill(); g.lineWidth = 6; g.strokeStyle = '#2B2433'; g.stroke();
    path(.62, .6, 24, 72); g.fillStyle = inner; g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; own.push(t); return t;
  }
  const flameMat = [null, flameTex('#FF7A3D', '#FFD34D'), flameTex('#6C7BFF', '#9FE7FF')].map(t => {
    if (!t) return null; const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }); own.push(m); return m;
  });
  function setFlame(p, tier) {
    tier = tier >= 5 ? 2 : tier >= 3 ? 1 : 0;
    if ((p.flameTier || 0) === tier && (tier === 0 || p.flame)) return;
    if (p.flame) { p.flame.removeFromParent(); p.flame = null; }
    p.flameTier = tier;
    if (!tier) return;
    const sp = new THREE.Sprite(flameMat[tier]); sp.center.set(.5, .06); sp.renderOrder = -1;
    scene.add(sp); p.flame = sp; p.flameT = 0;
    if (p.av) sparkBurst(p.pos.clone().add(new THREE.Vector3(0, .9 * p.scale, 0)), tier === 2 ? 26 : 14, tier === 2 ? [0x9fe7ff, 0x6c7bff, 0xffffff] : [0xffd34d, 0xff7a3d, 0xffffff], 4);
  }
  function tickFlame(p, dt) {
    const sp = p.flame; if (!sp || !p.av) return;
    p.flameT = (p.flameT || 0) + dt;
    const big = p.flameTier === 2, grow = Math.min(1, p.flameT / .35);
    const h = p.av.height * p.scale * (big ? 1.8 : 1.55) * grow, w = h * (big ? .86 : .84);
    const fl = Math.sin(now * 13 + p.order) * .05 + Math.sin(now * 7.3 + p.order * 2) * .04;
    sp.scale.set(w * (1 - fl * .6), h * (1 + fl), 1);
    sp.position.set(p.pos.x, p.pos.y - .05 * p.scale + (p.av.lift || 0), p.pos.z - .55 * p.scale);
    // 불씨: 하나씩 천천히 (비용 적게)
    p.emberT = (p.emberT || 0) - dt;
    if (p.emberT < 0) { p.emberT = big ? .18 : .32; const c = camLocal(sp.position.clone().add(new THREE.Vector3(rnd(-.4, .4) * p.scale, h * rnd(.4, .8), 0))); c.z = -2.2;
      sparkP.spawn(q => { q.p.copy(c); q.v.set(rnd(-.3, .3), rnd(1.2, 2.2), 0); q.r.set(0, 0, Math.random() * 6); q.w.set(0, 0, rnd(-4, 4)); q.s = rnd(.1, .17); q.life = q.max = rnd(.5, .8); q.c = new THREE.Color(big ? (Math.random() < .5 ? 0x9fe7ff : 0x8f7bff) : (Math.random() < .5 ? 0xffd34d : 0xff7a3d)); }); }
  }

  // ---------- crown ----------
  const crown = new THREE.Group(); crown.visible = false; scene.add(crown);
  {
    const gm = k.gold(); mesh(k.cyl(.34, .3, .22, 28, true), new THREE.MeshPhysicalMaterial({ color: 0xffc93c, roughness: .28, metalness: .65, clearcoat: .7, envMapIntensity: 1.2, side: THREE.DoubleSide }), 0, .11, 0, crown);
    own.push(crown.children[0].material);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; mesh(k.cone(.08, .24, 12), gm, Math.cos(a) * .3, .32, Math.sin(a) * .3, crown); mesh(k.sph(10), k.gloss(i % 2 ? '#ff6f91' : '#5fb8ff'), Math.cos(a) * .3, .46, Math.sin(a) * .3, crown).scale.setScalar(.055); }
    mesh(k.torus(.33, .035), gm, 0, .02, 0, crown).rotation.x = Math.PI / 2;
  }
  let leader = null, crownFly = null;

  // ---------- 1등 세리머니 (시상대) ----------
  let podiumCer = null;   // 시상식 연출 중: { placed:Set<pid> } (아직 안 불린 1·2·3등은 시상대 앞에서 기다린다)
  let podSway = 0;        // 시상식 카메라 살랑 돌기 (라디안, 카트 레이스 시상식)
  const riseQ = [];       // 올라오는 중인 시상대 { i, t, d }
  const awardQ = [];      // 등장 중인 시상 소품 { o, s, t, d } (t<0 이면 기다리는 중)
  let dancer = null, danceTimer = 0;
  function stopDance() { clearTimeout(danceTimer); if (dancer) { try { dancer.em.stop(); } catch (e) { } dancer = null; } }
  function startDance(pid) {
    if (dancer) { try { dancer.em.stop(); } catch (e) { } dancer = null; }
    const p = players.get(pid); if (!p || !p.av || p.leaving || mode !== 'podium') return;
    const id = p.data.avatar && p.data.avatar.dance;
    dancer = { pid, av: p.av, em: playEmote(THREE, p.av, id && id !== 'none' ? id : 'v') };
  }
  // 팀전: 1등 팀(teams 의 rank 1, 같으면 팀 번호 작은 쪽)에서 점수가 가장 높은 학생. 정보가 없으면 무대가 아는 점수로 계산
  function pickDancer(pids, o = {}) {
    if (o.dancer && players.has(o.dancer)) return o.dancer;
    if (!teamCount) return pids[0];
    let win = null;
    if (Array.isArray(o.teams) && o.teams.length) win = o.teams.slice().sort((a, b) => (a.rank - b.rank) || (a.team - b.team))[0].team;
    else {
      const sum = {}; players.forEach(p => { const t = p.data.team; if (t == null || t < 0) return; (sum[t] = sum[t] || [0, 0])[0] += p.data.score || 0; sum[t][1]++; });
      const best = Object.entries(sum).map(([t, [a, n]]) => [+t, Math.round(a / n)]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]; win = best ? best[0] : null;
    }
    if (win == null) return pids[0];
    const src = Array.isArray(o.ranking) && o.ranking.length ? o.ranking : [...players.values()].map(p => p.data);
    const top = src.filter(r => r.team === win && players.has(r.pid)).sort((a, b) => (b.score || 0) - (a.score || 0) || (a.rank || 0) - (b.rank || 0))[0];
    return top ? top.pid : pids[0];
  }

  // ---------- 펫: 걸으면 살짝 뒤처져 따라오고 통통 ----------
  const petV = new THREE.Vector3();
  function followPet(p, av, dt) {
    const pet = av.pet; if (!pet || !pet.userData.base) return;
    const base = pet.userData.base;
    if (!p.pv) { p.pv = new THREE.Vector3(); p.lastPos = p.pos.clone(); }
    petV.subVectors(p.pos, p.lastPos).divideScalar(Math.max(dt, 1e-3)); petV.y = 0; p.lastPos.copy(p.pos);
    if (petV.lengthSq() > 900) petV.setLength(30);
    p.pv.lerp(petV, Math.min(1, dt * 5));
    const yaw = av.group.rotation.y, c = Math.cos(yaw), sn = Math.sin(yaw), k = -.22 / Math.max(.5, p.scale);
    let lx = (p.pv.x * c - p.pv.z * sn) * k, lz = (p.pv.x * sn + p.pv.z * c) * k; const L = Math.hypot(lx, lz);
    if (L > .7) { lx *= .7 / L; lz *= .7 / L; }
    const sp = Math.min(1, p.pv.length() / 1.2), f = Math.min(1, dt * 6);
    pet.position.x += (base.x + lx - pet.position.x) * f; pet.position.z += (base.z + lz - pet.position.z) * f;
    p.petHop = (p.petHop || 0) + dt * 11 * sp;
    pet.position.y += (base.y + Math.abs(Math.sin(p.petHop)) * .18 * sp - pet.position.y) * f;
  }

  // ---------- players ----------
  const players = new Map(); let order = 0;
  let mode = 'lobby', teamCount = null, podiumPids = [], now = 0;
  const camState = { t: CAM.lobby.t.clone(), el: CAM.lobby.el, az: CAM.lobby.az, V: CAM.lobby.V }; let camTw = null, shakeAmp = 0;
  let cw = 1, ch = 1;
  // 카메라 연출: 문제 동안 천천히 다가가기 / 공개 때 뒤로 / 1등 바뀔 때 잠깐 확대. 줌 z 는 화면 한 점(ax, ay: 가운데 기준 -0.5..0.5)을 고정하고 커진다
  const rmq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const calm = () => !!(rmq && rmq.matches);
  const camFx = { z: 1, ax: 0, ay: 0, tw: null };
  function camTo(z, ax, ay, d) {
    if (calm()) { camFx.tw = null; camFx.z = 1; return; }
    camFx.tw = { from: { z: camFx.z, ax: camFx.ax, ay: camFx.ay }, to: { z, ax, ay }, t: 0, d: Math.max(.05, d) };
  }
  const _r = new THREE.Vector3(), _u = new THREE.Vector3();

  function teamColorOf(p) { return teamCount && p.data.team != null && p.data.team >= 0 ? TEAM_COLORS[p.data.team % 4] : null; }
  function makeAvatar(p) {
    const av = buildAvatar(THREE, p.data.avatar, { teamColor: teamColorOf(p) });
    soften(THREE, av.group);   // 점토 캐릭터를 가벼운 재질로 (30명)
    av.group.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
    scene.add(av.group); p.av = av; av.group.position.copy(p.pos); av.group.scale.setScalar(p.scale);
    applyMood(p);
  }
  function makeDom(p) {
    p.foot = document.createElement('div'); p.foot.className = 'wrs-a';
    p.tag = document.createElement('div'); p.tag.className = 'wrs-tag'; p.tag.innerHTML = '<i></i><span></span>'; p.foot.appendChild(p.tag);
    p.head = document.createElement('div'); p.head.className = 'wrs-a';
    ov.appendChild(p.foot); ov.appendChild(p.head);
  }
  function updDom(p) {
    p.tag.querySelector('span').textContent = p.data.name || '';
    const c = teamColorOf(p); p.tag.style.setProperty('--c', c || '#ffcf3f');
    p.tag.classList.toggle('off', p.data.online === false);
    let z = p.head.querySelector('.wrs-z');
    if (p.data.online === false && !z) { z = document.createElement('div'); z.className = 'wrs-z'; z.textContent = 'z'; p.head.appendChild(z); }
    if (p.data.online !== false && z) z.remove();
    updHearts(p);
  }
  function applyMood(p) {
    if (!p.av) return;
    let m = p.data.online === false ? 'sleep' : (p.tempMood && p.tempUntil > now ? p.tempMood : p.mood || 'idle');
    if (p.av.mood !== m) p.av.setMood(m);
  }
  function jump(p, to, { h = 1, d = .5, delay = 0, fall = false, hops = 0 } = {}) {
    p.jump = { from: p.pos.clone(), to: to.clone(), h, d, t: -delay, fall }; if (hops) p.hops = hops;
  }

  function lobbySpot(p) {
    let zone = null;
    if (teamCount && p.data.team != null) { const n = teamCount, i = p.data.team % n, w = 12 / n; zone = { x: -6 + w * (i + .5), rx: w / 2 - .5, z: .9, rz: 2.9 }; }
    let best = null, bd = -1;
    for (let tries = 0; tries < 10; tries++) {
      let x, z;
      if (zone) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); x = zone.x + Math.cos(a) * r * zone.rx; z = zone.z + Math.sin(a) * r * zone.rz; }
      else { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 6; x = Math.cos(a) * r; z = Math.sin(a) * r * .85 + .5; if (z < -2.2) z = -2.2 + Math.random() * .8; }
      let md = 99; players.forEach(q => { if (q !== p && q.home) md = Math.min(md, Math.hypot(q.home.x - x - SET.lobby.x, q.home.z - z)); });
      if (md > bd) { bd = md; best = new THREE.Vector3(x + SET.lobby.x, 0, z); }
    }
    return best;
  }
  let gameInfo = { spacing: 2, scale: 1 };
  // ---------- 골든벨: 목숨(하트) · 관객석 ----------
  // bell = { max, seats: { pid: { lives, out } } } (null = 기본 게임). out 인 친구는 뒤 계단(관객석)에 작게, 막 뒤로 흐리게
  let bell = null, podiumBell = null, veilT = 0, audAnchor = null;
  const seatOf = p => (bell && bell.seats[p.pid]) || null;
  const seatOut = p => !!(seatOf(p) && seatOf(p).out);
  const audLbl = document.createElement('div'); audLbl.className = 'wrs-aud'; audLbl.innerHTML = HEART + '<span>관객석 · 응원 중</span>'; ov.appendChild(audLbl);
  function updHearts(p) {
    if (!p.tag) return;
    const s = mode !== 'lobby' ? seatOf(p) : null;
    let hp = p.tag.querySelector('.wrs-hp');
    p.tag.classList.toggle('aud', !!(s && s.out));
    if (!s || s.out) { if (hp) hp.remove(); return; }
    if (!hp) { hp = document.createElement('em'); hp.className = 'wrs-hp'; p.tag.appendChild(hp); }
    const max = Math.max(1, Math.min(5, bell.max || 1)), lives = Math.max(0, Math.min(max, s.lives | 0)), key = lives + '/' + max;
    if (hp._k === key) return;
    const prevN = hp._n; hp._k = key; hp._n = lives;
    hp.innerHTML = Array.from({ length: max }, (_, i) => `<b class="${i < lives ? 'on' : ''}${prevN != null && i >= lives && i < prevN ? ' brk' : ''}">${HEART}</b>`).join('');
  }
  function heartBreak(p) {
    if (!p || !p.head || !p.av) return;
    const d = document.createElement('div'); d.className = 'wrs-hb'; d.innerHTML = `<i class="l">${HEART}</i><i class="r">${HEART}</i><em>-1</em>`;
    p.head.appendChild(d); setTimeout(() => d.remove(), 1800);
    p.tempMood = 'sad'; p.tempUntil = now + 1.6; p.av.bounce(.3);
  }
  // 골든벨 무대 배치: 살아있는 친구 = 앞 받침대 한 줄(big 이면 크게), 탈락한 친구 = 무대 앞 아래 관객석 띠(작게·흐리게)
  // (관객이 살아있는 줄 사이·뒤에 섞이지 않게 따로 낮은 띠. 관객이 있으면 카메라가 살짝 내려가 띠 자리를 만든다)
  function bellLayout(list, homes, scales, big) {
    const alive = list.filter(p => !seatOut(p)), aud = list.filter(p => seatOut(p));
    const n = alive.length, an = aud.length;
    if (big && n && n <= 8) {
      const spacing = Math.min(3.9, 25 / Math.max(1, n)), sc = Math.max(.9, Math.min(2.1, spacing / 1.6));
      alive.forEach((p, i) => { homes.set(p, new THREE.Vector3(SET.game.x + (i - (n - 1) / 2) * spacing, .8, 1.6)); scales.set(p, sc); });
      sets.game.peds.clear();
    } else {
      const spacing = Math.min(2.4, 25.5 / Math.max(1, n)), sc = Math.max(.62, Math.min(1.25, spacing / 1.75)), width = (n - 1) * spacing;
      gameInfo = { spacing, scale: sc, width, rows: 1 };
      alive.forEach((p, i) => { homes.set(p, new THREE.Vector3(SET.game.x - width / 2 + i * spacing, 0, 1.6)); scales.set(p, sc); });
      ov.classList.toggle('dense', spacing < 1.9); ov.style.setProperty('--tagw', Math.max(60, spacing * 66 - 40) + 'px');
      const peds = sets.game.peds; peds.clear();
      alive.forEach(p => { const h = homes.get(p); const m = new THREE.Mesh(k.cyl(.62, .66, .14, 28), k.clay('#ffe3ec')); m.position.set(h.x - SET.game.x, h.y + .07, h.z); m.scale.setScalar(scales.get(p)); m.receiveShadow = true; peds.add(m); });
    }
    // 관객석 띠: 무대 앞 바닥(낮은 곳)에 작게 한두 줄. 막(veil)을 띠 앞에 내려 흐리게
    const rows = an > 20 ? 2 : 1, cols = Math.ceil(an / rows);
    const asp = Math.min(2.1, 24 / Math.max(1, cols)), asc = Math.max(.42, Math.min(.56, asp / 2.1));
    let minX = Infinity;
    aud.forEach((p, i) => {
      const r = rows === 2 ? i % 2 : 0, c = rows === 2 ? Math.floor(i / 2) : i;
      const x = SET.game.x + (c - (cols - 1) / 2) * asp + (r ? asp / 2 : 0);
      homes.set(p, new THREE.Vector3(x, AUD_Y, r ? AUD_Z - .7 : AUD_Z)); scales.set(p, r ? asc * .94 : asc);
      minX = Math.min(minX, x);
    });
    sets.game.pit.visible = an > 0;
    veilT = an ? .55 : 0;
    // '관객석 · 응원 중' 이름표: 띠 맨 왼쪽
    audAnchor = an ? new THREE.Vector3(Math.max(SET.game.x - 12.6, minX - .55 - 3.2), AUD_Y + .5, AUD_Z) : null;
    // 앞줄 발이 화면 아래쪽에 오게. 관객이 있으면 띠 자리만큼 위로 (기본 게임과 같은 계산)
    const el = CAM.game.el, V = CAM.game.V; const ty = (V / 2 - (an ? 2.8 : 1.15) - 1.6 * Math.sin(el)) / Math.cos(el);
    CAM.game.t = new THREE.Vector3(SET.game.x, ty, 0);
  }
  let reactBig = false, reactH = 0;
  let faceFwdUntil = 0;   // 반응 장면 동안은 옆으로 돌지 않고 앞(카메라)을 본다
  function reactEnd() { clearTimeout(reactH); if (!reactBig) return; reactBig = false; if (mode === 'game') layout(true); }
  function layout(animated = true, modeChanged = false) {
    const list = [...players.values()].filter(p => !p.leaving).sort((a, b) => teamCount ? ((a.data.team ?? 9) - (b.data.team ?? 9)) || a.order - b.order : a.order - b.order);
    const homes = new Map(), scales = new Map();
    if (mode === 'lobby') {
      list.forEach(p => { homes.set(p, modeChanged || !p.home || Math.abs(p.home.x - SET.lobby.x) > 12 || p.teamDirty ? lobbySpot(p) : p.home); scales.set(p, 1); p.teamDirty = false; });
      sets.lobby.teamMats.clear();
      if (teamCount) for (let i = 0; i < teamCount; i++) { const w = 12 / teamCount, m = new THREE.Mesh(k.cyl(1, 1, .05, 40), k.clay(lighter(TEAM_COLORS[i], .55))); m.scale.set(w / 2 - .15, 1, 4); m.position.set(-6 + w * (i + .5), .05, .6); m.receiveShadow = true; sets.lobby.teamMats.add(m); }
    } else if (mode === 'game' && bell) {
      bellLayout(list, homes, scales, reactBig);
    } else if (mode === 'game' && reactBig) {
      // 정답 공개 순간: 캐릭터를 크게, 여러 줄로 (뒷줄은 높고 깊게). 받침대는 잠깐 숨김
      const n = list.length, rows = n <= 6 ? 1 : n <= 16 ? 2 : 3, cols = Math.ceil(n / rows);
      const spacing = Math.min(3.9, 25 / Math.max(1, cols)), sc = Math.max(.9, Math.min(2.1, spacing / 1.6));
      list.forEach((p, i) => {
        const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
        const x = (c - (inRow - 1) / 2) * spacing + (r % 2 ? spacing * .25 : 0);
        const back = rows - 1 - r;   // 0 = 맨 앞줄
        homes.set(p, new THREE.Vector3(SET.game.x + x, .8 + back * 2.5 * Math.min(1.5, sc), 1.6 - back * 1.6)); scales.set(p, sc * (1 - back * .06));
      });
      sets.game.peds.clear();
    } else if (mode === 'game') {
      const n = list.length, rows = n > 12 ? 2 : 1, cols = Math.ceil(n / rows);
      let gaps = 0; const gapAt = []; list.forEach((p, i) => { if (i && teamCount && rows === 1 && list[i - 1].data.team !== p.data.team) gaps++; gapAt.push(gaps); });
      const colTeamGap = []; if (rows === 2) { let g = 0; for (let c = 0; c < cols; c++) { const a = list[c * 2], b = list[c * 2 - 2]; if (c && teamCount && a && b && a.data.team !== b.data.team) g++; colTeamGap.push(g); } gaps = g; }
      const usable = 25.5, GAP = .9, spacing = Math.min(2.4, (usable - gaps * GAP) / Math.max(1, cols));
      // 두 줄(13명+)이면 뒷줄 머리가 보기 카드에 닿지 않게 조금 작게, 15명+는 더 작게. 뒷줄은 반 칸 엇갈려 앞줄 사이로 보이게
      const sc = Math.max(.7, Math.min(rows === 2 ? (n >= 15 ? .95 : 1.05) : 1.25, spacing / 1.75));
      const width = (cols - 1) * spacing + gaps * GAP + (rows === 2 ? spacing / 2 : 0);
      gameInfo = { spacing, scale: sc, width, rows };
      list.forEach((p, i) => {
        let c, r; if (rows === 2) { c = Math.floor(i / 2); r = i % 2; } else { c = i; r = 0; }
        const gx = rows === 2 ? colTeamGap[c] : gapAt[i];
        const back = rows === 2 && r === 0;
        const x = -width / 2 + c * spacing + gx * GAP + (back ? spacing / 2 : 0);
        homes.set(p, new THREE.Vector3(SET.game.x + x, back ? 2.04 : 0, back ? -1.3 : 1.6)); scales.set(p, back ? sc * .92 : sc);
      });
      ov.classList.toggle('dense', spacing < 1.9); ov.style.setProperty('--tagw', Math.max(60, spacing * 66 - 40) + 'px');
      // pedestals
      const peds = sets.game.peds; peds.clear();
      list.forEach(p => { const h = homes.get(p), c = teamColorOf(p); const m = new THREE.Mesh(k.cyl(.62, .66, .14, 28), k.clay(c ? lighter(c, .35) : '#ffe3ec')); m.position.set(h.x - SET.game.x, h.y + .07, h.z); m.scale.setScalar(scales.get(p)); m.receiveShadow = true; peds.add(m); });
      // camera framing: front row feet near bottom
      const el = CAM.game.el, V = CAM.game.V; const ty = (V / 2 - 1.15 - 1.6 * Math.sin(el)) / Math.cos(el);
      CAM.game.t = new THREE.Vector3(SET.game.x, ty, 0);
    } else if (podiumBell) {
      // 골든벨 시상: 우승한 친구(1명이든 여러 명이든)를 가운데 크게, 나머지는 양옆 관중석에 작게. 계단 시상대는 숨김
      const win = podiumBell.map(id => players.get(id)).filter(p => p && !p.leaving);
      const rest = list.filter(p => !win.includes(p));
      const n = win.length, spacing = Math.min(3.4, 13 / Math.max(1, n)), sc = n === 1 ? 2 : Math.max(.95, Math.min(1.6, spacing / 1.75));
      win.forEach((p, i) => { homes.set(p, new THREE.Vector3(SET.podium.x + (i - (n - 1) / 2) * spacing, 0, .4)); scales.set(p, sc); });
      const spots = []; [[.5, -1.5], [1.0, -3.6], [0, .9]].forEach(([y, z]) => { for (let j = 0; j < 6; j++) [-1, 1].forEach(s => spots.push(new THREE.Vector3(SET.podium.x + s * (Math.max(5.4, n * spacing / 2 + 1.6) + j * 1.3), y, z))); });
      rest.forEach((p, i) => { const s = spots[i % spots.length].clone(); if (i >= spots.length) s.x += .5; homes.set(p, s); scales.set(p, .8); });
    } else {
      const top = podiumPids.map(id => players.get(id)).filter(Boolean);
      const rest = list.filter(p => !top.includes(p));
      top.forEach((p, i) => { if (i < 3) {
        const placed = !podiumCer || podiumCer.placed.has(p.pid);
        homes.set(p, placed ? sets.podium.tops[i].clone().add(SET.podium) : new THREE.Vector3(SET.podium.x + [0, -PODX - 2.9, PODX + 2.9][i], 0, [2.9, 2.3, 2.3][i])); scales.set(p, 1.3);
      } });
      const spots = []; [[.5, -1.5], [1.0, -3.6], [0, .9]].forEach(([y, z]) => { for (let j = 0; j < 6; j++) [-1, 1].forEach(s => spots.push(new THREE.Vector3(SET.podium.x + s * (5.9 + j * 1.3), y, z))); });
      rest.forEach((p, i) => { const s = spots[i % spots.length].clone(); if (i >= spots.length) s.x += .5; homes.set(p, s); scales.set(p, .9); });
    }
    if (!(mode === 'game' && bell)) { veilT = 0; audAnchor = null; sets.game.pit.visible = false; }
    // 친구가 많으면(15명+) 응답 체크 배지 대신 이름표만 초록으로 (머리 위 배지가 보기 카드를 가리지 않게)
    ov.classList.toggle('crowd', mode === 'game' && list.length >= 15);
    if (sets.podium.stepObjs) sets.podium.stepObjs.forEach(o => { o.visible = !(mode === 'podium' && podiumBell); });
    list.forEach((p, i) => {
      const h = homes.get(p); p.scaleT = scales.get(p) || 1; const prev = p.home; p.home = h;
      if (!p.av) { p.pos.copy(h); return; }
      if (!animated) return;
      if (p.dropping) { p.jump.to.copy(h); return; }
      if (modeChanged) { const d = p.pos.distanceTo(h); let delay = i * .025 + Math.random() * .2;
        if (mode === 'podium' && podiumBell) { if (podiumBell.includes(p.pid)) delay = 1.6 + podiumBell.indexOf(p.pid) * .2; }
        else if (mode === 'podium') { const ti = podiumPids.indexOf(p.pid); if (ti >= 0 && ti < 3) delay = podiumCer ? .3 + ti * .12 : [2.0, 1.4, .8][ti]; }
        jump(p, h, { h: Math.min(9, 2 + d * .18), d: .9 + Math.min(.6, d * .01), delay }); p.walkTo = null; }
      else if (mode !== 'lobby' && (!prev || prev.distanceTo(h) > .05)) { const far = prev && Math.abs(prev.y - h.y) > 1; jump(p, h, { h: far ? 2.2 : .8, d: far ? .75 : .45, delay: Math.random() * .15 }); }
    });
  }

  function setCamMode(m, instant) {
    const c = CAM[m]; const from = { t: camState.t.clone(), el: camState.el, az: camState.az, V: camState.V };
    if (instant) { camState.t.copy(c.t); camState.el = c.el; camState.az = c.az; camState.V = c.V; camTw = null; }
    else camTw = { from, to: c, t: 0, d: 1.3 };
    Object.entries(sets).forEach(([n, g]) => { g.visible = true; });
    clearTimeout(setCamMode.h); setCamMode.h = setTimeout(() => Object.entries(sets).forEach(([n, g]) => { g.visible = n === mode; }), instant ? 0 : 1500);
  }
  function applyCam() {
    const aspect = cw / ch, Vd = camState.V, V = mode === 'podium' ? Vd : Math.max(Vd, Vd * 16 / 9 / aspect);   // 시상식: 4:3 빔에서도 옆으로 넓히지 않고 같은 크기로 (받침대·이름 카드가 작아지지 않게)
    const off = mode === 'game' ? (V - Vd) / 2 : 0;
    cam.left = -V * aspect / 2; cam.right = V * aspect / 2; cam.top = V / 2 + off; cam.bottom = -V / 2 + off;
    const zf = camFx.z, zoom = zf * (1 - shakeAmp * .02); cam.zoom = zoom; cam.updateProjectionMatrix();
    const az = camState.az + (podSway && mode === 'podium' ? Math.sin(now * .6) * podSway : 0);
    const d = new THREE.Vector3(Math.sin(az) * Math.cos(camState.el), Math.sin(camState.el), Math.cos(az) * Math.cos(camState.el));
    cam.position.copy(camState.t).addScaledVector(d, 60);
    if (shakeAmp > .002) cam.position.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(shakeAmp * .35));
    cam.lookAt(camState.t);
    if (Math.abs(zf - 1) > 1e-4) { const kz = 1 - 1 / zf; _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
      cam.position.addScaledVector(_r, camFx.ax * (cam.right - cam.left) * kz).addScaledVector(_u, camFx.ay * (cam.top - cam.bottom) * kz); }
    if (shakeAmp > .002) cam.rotateZ(rnd(-1, 1) * shakeAmp * .012);
    const sc = SET[mode]; sun.position.set(sc.x + 8, 20, 12); sun.target.position.set(sc.x, 0, 0); sun.target.updateMatrixWorld();
  }

  // ---------- frame ----------
  const v3 = new THREE.Vector3();
  function project(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * cw, (1 - v3.y) / 2 * ch]; }
  let fireT = 0, raf = 0, last = performance.now(), frames = [], prFactor = 1;
  function frame() {
    raf = 0; if (document.hidden || disposed || paused) return;
    const tnow = performance.now(); let dt = (tnow - last) / 1000; last = tnow; dt = Math.min(dt, opts.maxDt || .05); now += dt;
    try { step(dt); } catch (e) { console.error('[stage]', e); }
    try { renderer.render(scene, cam); } catch (e) { console.error('[stage render]', e); }
    try { overlay(); } catch (e) { }
    // adaptive quality
    if (opts.quality !== 'high') { frames.push(dt); if (frames.length > 120) { const avg = frames.reduce((a, b) => a + b) / frames.length; frames = []; if (avg > 1 / 42) { if (prFactor > .6) { prFactor -= .15; resize(); } else if (k.outline.visible) k.outline.visible = false; /* 그래도 느리면 스티커 외곽선 끄기 */ } } }
    raf = requestAnimationFrame(frame);
  }
  function step(dt) {
    if (camTw) { camTw.t += dt; const p = Math.min(1, camTw.t / camTw.d), e = ease(p); const tt = camTw.to.t || camState.t;
      camState.t.lerpVectors(camTw.from.t, tt, e); camState.el = camTw.from.el + (camTw.to.el - camTw.from.el) * e; camState.az = camTw.from.az + (camTw.to.az - camTw.from.az) * e; camState.V = camTw.from.V + (camTw.to.V - camTw.from.V) * e;
      if (p >= 1) camTw = null; }
    else if (CAM[mode].t) camState.t.lerp(CAM[mode].t, Math.min(1, dt * 4));
    if (camFx.tw) { const w = camFx.tw; w.t += dt; const q = Math.min(1, w.t / w.d), e = .5 - Math.cos(q * Math.PI) / 2;
      camFx.z = w.from.z + (w.to.z - w.from.z) * e; camFx.ax = w.from.ax + (w.to.ax - w.from.ax) * e; camFx.ay = w.from.ay + (w.to.ay - w.from.ay) * e; if (q >= 1) camFx.tw = null; }
    shakeAmp *= Math.exp(-dt * 5); applyCam();
    { const vl = sets.game.veil, vm = vl.material; if (Math.abs(vm.opacity - veilT) > .002) vm.opacity += (veilT - vm.opacity) * Math.min(1, dt * 4); else vm.opacity = veilT; vl.visible = vm.opacity > .003; }
    anim.forEach(f => f(now));
    if (riseQ.length) riseTick(dt);
    if (awardQ.length) awardTick(dt);
    if (mode === 'podium' && sets.podium.beams) sets.podium.beams.forEach(b => { if (Math.abs(b.m.opacity - b.to) > .002) b.m.opacity += (b.to - b.m.opacity) * Math.min(1, dt * 4); });
    const camYaw = camState.az;
    players.forEach(p => {
      if (!p.av) return; const av = p.av;
      if (p.leaving) { if (dancer && dancer.pid === p.pid) stopDance(); p.leaveT += dt; const q = p.leaveT / .35; av.group.scale.setScalar(p.scale * (q < .3 ? 1 + q : Math.max(0, 1.3 * (1 - (q - .3) / .7)))); if (q >= 1) { av.dispose(); p.foot.remove(); p.head.remove(); if (p.flame) p.flame.removeFromParent(); players.delete(p.pid); } return; }
      let yawT = camYaw + (p.yawOff || 0);
      if (p.run) {
        const r = p.run; r.t += dt;
        if (r.t >= 0) {
          let d = r.durs[r.seg];
          while (r.seg < r.durs.length && r.t >= d) { r.t -= d; r.seg++; d = r.durs[r.seg]; if (r.onSeg) r.onSeg(r.seg); }
          if (r.seg >= r.durs.length) { p.run = null; p.pos.copy(p.home); av.walk = 0; av.air = 0; av.bounce(.35); puff(p.pos.clone(), 6); }
          else {
            const a = r.pts[r.seg], b = r.seg + 1 === r.pts.length - 1 ? p.home : r.pts[r.seg + 1], q = r.t / d, h = r.hops[r.seg];
            p.pos.lerpVectors(a, b, q);
            if (h) { p.pos.y += h * 4 * q * (1 - q); av.air = Math.abs(1 - 2 * q) * .7; av.walk = 0; }
            else { av.air = 0; av.walk = 1; p.hopPh = (p.hopPh || 0) + dt * 18; p.pos.y += Math.abs(Math.sin(p.hopPh)) * .2; if (Math.random() < dt * 10) puff(p.pos.clone(), 3); }
            const dx = b.x - a.x, dz = b.z - a.z; if (Math.hypot(dx, dz) > .1) yawT = Math.atan2(dx, dz);
          }
        }
      } else if (p.jump) {
        const j = p.jump; j.t += dt;
        if (j.t >= 0) {
          const q = Math.min(1, j.t / j.d);
          if (j.fall) { p.pos.lerpVectors(j.from, j.to, q * q); av.air = .9; }
          else { p.pos.lerpVectors(j.from, j.to, q); p.pos.y += j.h * 4 * q * (1 - q); av.air = Math.abs(1 - 2 * q) * .7 * Math.min(1, j.h); }
          const dx = j.to.x - j.from.x, dz = j.to.z - j.from.z; if (Math.hypot(dx, dz) > .5 && q < .85 && now > faceFwdUntil) yawT = Math.atan2(dx, dz);
          if (q >= 1) { p.jump = null; av.air = 0; av.bounce(j.fall ? .45 : Math.min(.4, .12 + j.h * .05)); if (j.fall || j.h > 3) puff(p.pos.clone()); p.dropping = false;
            if (p.hops > 0) { p.hops--; jump(p, p.home, { h: .9, d: .42, delay: .05 }); } }
        }
      } else if (mode === 'lobby') {
        if (!p.walkTo) { p.idleT = (p.idleT ?? rnd(.5, 3)) - dt; if (p.idleT < 0) { p.walkTo = lobbySpot(p); p.home = p.walkTo; p.idleT = rnd(1.5, 5); if (Math.random() < .15) { p.tempMood = 'happy'; p.tempUntil = now + 1.2; jump(p, p.pos, { h: 1, d: .45 }); p.walkTo = null; } } }
        else { const d = v3.subVectors(p.walkTo, p.pos); d.y = 0; const L = d.length();
          if (L < .08) { p.walkTo = null; av.walk = 0; p.pos.y = 0; }
          else { d.multiplyScalar(Math.min(L, 1.5 * dt) / L); p.pos.add(d); p.hopPh = (p.hopPh || 0) + dt * 10; p.pos.y = Math.abs(Math.sin(p.hopPh)) * .16; av.walk = 1; yawT = Math.atan2(d.x, d.z); } }
        if (!p.walkTo) { av.walk = 0; p.pos.y += (0 - p.pos.y) * Math.min(1, dt * 10); }
      } else {
        av.walk = 0; p.pos.lerp(p.home, Math.min(1, dt * 6));
        if (mode === 'podium' && Math.random() < dt * .5 && !(dancer && dancer.pid === p.pid)) jump(p, p.home, { h: .7, d: .4 });
      }
      if (p.spin > 0) { p.spin -= dt / .6; yawT += (1 - Math.max(0, p.spin)) * Math.PI * 2; }
      let dy = yawT - av.group.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); av.group.rotation.y += dy * Math.min(1, dt * 8);
      p.scale += (p.scaleT - p.scale) * Math.min(1, dt * 5);
      av.group.position.copy(p.pos); av.group.scale.setScalar(p.scale);
      if (p.tempMood && p.tempUntil <= now) p.tempMood = null;
      applyMood(p); av.tick(dt, now);
      // 정답 공개 자세: 틀리면 털썩 주저앉기, 안 냈으면 꾸벅꾸벅
      p.slump = (p.slump || 0) + ((p.slumpT || 0) - (p.slump || 0)) * Math.min(1, dt * 5);
      if (!(dancer && dancer.pid === p.pid) && (p.slump > .002 || p.sleepy || p._posed)) {
        const e = av.emote, kk = p.slump, sw = p.sleepy ? Math.sin(now * 1.5 + p.order) * .11 : 0;
        e.position.y = -.1 * kk + (p.sleepy ? -.03 - Math.abs(Math.sin(now * 1.5 + p.order)) * .03 : 0);
        e.rotation.set(-.1 * kk + (p.sleepy ? .1 : 0), 0, sw); e.scale.set(1 + .07 * kk, 1 - .1 * kk, 1 + .07 * kk);
        p._posed = p.slump > .002 || p.sleepy;
        if (!p._posed) { e.position.set(0, 0, 0); e.rotation.set(0, 0, 0); e.scale.set(1, 1, 1); }
      }
      if (p.flame) tickFlame(p, dt);
      if (dancer && dancer.pid === p.pid) { if (dancer.av !== av) startDance(p.pid); if (dancer && !p.jump) dancer.em.update(dt); }
      followPet(p, av, dt);
    });
    // lobby separation
    if (mode === 'lobby') { const arr = [...players.values()].filter(p => !p.jump && !p.leaving); for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) { const a = arr[i].pos, b = arr[j].pos, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 1.2 && d > 1e-4) { const f = (1.2 - d) * .5 * Math.min(1, dt * 8) / d; a.x -= dx * f; a.z -= dz * f; b.x += dx * f; b.z += dz * f; } } }
    // crown
    if (crownFly) {
      crownFly.t += dt; const tp = crownFly.target(), q = Math.min(1, crownFly.t / crownFly.d);
      if (crownFly.drop) { crown.position.lerpVectors(crownFly.from, tp, q * q); }
      else { crown.position.lerpVectors(crownFly.from, tp, ease(q)); crown.position.y += crownFly.h * 4 * q * (1 - q); if (Math.random() < .5) sparkBurst(crown.position, 2, [0xffe27a, 0xffffff], 1.5); }
      crown.rotation.y += dt * 9 * (1 - q); crown.scale.setScalar(crownFly.s0 + (crownFly.s1 - crownFly.s0) * q);
      if (q >= 1) { const p = players.get(crownFly.pid); crownFly = null; if (p && p.av) { p.av.crownAnchor.add(crown); crown.position.set(0, 0, 0); crown.rotation.set(0, 0, .12); crown.scale.setScalar(1); p.av.bounce(.35); p.tempMood = 'happy'; p.tempUntil = now + 1.6; sparkBurst(crownTargetWorld(p), 30); } else crown.visible = false; }
    }
    // particles
    confettiP.tick(dt, camState.V * .55, 1.6, false); sparkP.tick(dt, 2.5, 1.5, true); puffP.tick(dt, 2, 3, true);
    if (mode === 'podium') { fireT -= dt; if (fireT < 0) { fireT = rnd(.5, 1.1); const V = camState.V; const c = new THREE.Vector3(rnd(-V * .75, V * .75), rnd(V * .1, V * .42), -3); const col = PAL[Math.floor(Math.random() * PAL.length)];
      for (let i = 0; i < 34; i++) sparkP.spawn(q => { const a = i / 34 * Math.PI * 2, s = rnd(3.2, 4.2); q.p.copy(c); q.v.set(Math.cos(a) * s, Math.sin(a) * s, 0); q.r.set(0, 0, a); q.w.set(0, 0, 4); q.s = rnd(.3, .45); q.life = q.max = rnd(.9, 1.3); q.c = new THREE.Color(i % 4 ? col : 0xffffff); }); } }
  }
  // 시상 소품 등장: 작게 숨어 있다가 통통 튀며 커진다 (backOut). 보이는 것은 podium 무대 안에서만
  function awardPop(o, s, delay = 0) { o.visible = false; o.scale.setScalar(.001); const i = awardQ.findIndex(w => w.o === o); if (i >= 0) awardQ.splice(i, 1); awardQ.push({ o, s, t: -delay, d: .75 }); }
  function awardHide() { awardQ.length = 0; const a = sets.podium.awards; if (a) a.hide(); }
  function awardTick(dt) {
    for (let n = awardQ.length - 1; n >= 0; n--) {
      const w = awardQ[n]; w.t += dt; if (w.t < 0) continue;
      const q = Math.min(1, w.t / w.d); w.o.visible = true; w.o.scale.setScalar(Math.max(.001, w.s * backOut(q)));
      if (q >= 1) { w.o.scale.setScalar(w.s); awardQ.splice(n, 1); }
    }
  }
  // 월계관 자리: 클래식 = 1등 뒤 / 골든벨 = 우승자(들) 가운데 뒤
  function placeWreath(n = 1, bell = false) {
    const a = sets.podium.awards; if (!a) return 0;
    const R = bell ? (n <= 1 ? 2.4 : 3.3) : AW.wr;   // 골든벨: 우승자 1~2명 뒤에 바닥에 닿는 큰 반원 (바닥 아래로 잎이 새지 않게 중심 = 반지름 + 살짝)
    a.wp.position.set(0, bell ? R + .05 : AW.wy, AW.wz); return R;
  }
  function awardShow(o = {}) {   // o.bell: 골든벨 시상 (월계관만), o.n: 우승자 수, o.delay
    const a = sets.podium.awards; if (!a) return; const d = o.delay || 0, tp = a.tro.position;
    const R = placeWreath(o.n || 1, !!o.bell); awardPop(a.wp, R, d);
    if (!o.bell) { awardPop(a.tro, AW.ts, d + .3); setTimeout(() => { if (!disposed && mode === 'podium') sparkBurst(new THREE.Vector3(SET.podium.x + tp.x, tp.y + 1.5 * AW.ts, tp.z + .3), 22, [0xffe27a, 0xffffff, 0xff7a6b, 0x4ed1b0], 4.5); }, (d + .75) * 1000); }
  }
  // 시상대 올라오기: 바닥에서 쑥 (살짝 넘쳤다가 제자리). 세로로만 늘려서 새 그릴 것이 없다
  const backOut = q => { const c1 = 1.70158, c3 = c1 + 1, u = q - 1; return 1 + c3 * u * u * u + c1 * u * u; };
  function setRise(i, s) {
    const r = sets.podium.risers[i]; if (!r) return; r.s = s;
    const e = Math.max(.001, s);
    r.st.scale.y = e; r.st.position.y = r.h / 2 * e;
    r.pl.scale.y = e; r.pl.position.y = r.h / 2 * e;
  }
  function riseTick(dt) {
    for (let n = riseQ.length - 1; n >= 0; n--) {
      const w = riseQ[n]; w.t += dt; const q = Math.min(1, w.t / w.d);
      setRise(w.i, backOut(q));
      if (q >= 1) { setRise(w.i, 1); riseQ.splice(n, 1); }
    }
  }
  function crownTargetWorld(p) { p.av.group.updateMatrixWorld(true); return p.av.crownAnchor.getWorldPosition(new THREE.Vector3()); }
  function overlay() {
    players.forEach(p => {
      if (!p.av || p.leaving) return; const s = p.scale, P = p.pos;
      const [fx, fy] = project(P.x, P.y, P.z + .45 * s); const [hx, hy] = project(P.x, P.y + p.av.height * s, P.z);
      const ft = `translate3d(${fx.toFixed(1)}px,${fy.toFixed(1)}px,0)`, ht = `translate3d(${hx.toFixed(1)}px,${hy.toFixed(1)}px,0)`;
      if (ft !== p._ft) { p.foot.style.transform = ft; p._ft = ft; } if (ht !== p._ht) { p.head.style.transform = ht; p._ht = ht; }
      p.sx = hx; p.sy = hy;
      const big = mode === 'podium' && (podiumBell ? podiumBell.includes(p.pid) : podiumPids.slice(0, 3).includes(p.pid)); if (big !== p._big) { p.tag.classList.toggle('big', big); p._big = big; }
      const hideTag = !!(mode === 'podium' && podiumBell && podiumBell.length <= 6 && big); if (hideTag !== !!p._tagHid) { p.tag.style.visibility = hideTag ? 'hidden' : ''; p._tagHid = hideTag; }   // 골든벨 우승 이름은 아래 큰 띠에 나오니 발밑 이름표는 숨김
    });
    const showAud = !!(audAnchor && mode === 'game' && !reactBig);
    if (showAud !== audLbl._on) { audLbl.classList.toggle('on', showAud); audLbl._on = showAud; }
    if (showAud) { const [ax, ay] = project(audAnchor.x, audAnchor.y, audAnchor.z); const t = `translate3d(${Math.max(16, ax).toFixed(1)}px,${ay.toFixed(1)}px,0) translateY(-50%)`; if (t !== audLbl._t) { audLbl.style.transform = t; audLbl._t = t; } }
  }

  function resetPose() { players.forEach(p => { p.slumpT = 0; p.sleepy = false; if (p.zs) { p.zs.remove(); p.zs = null; } }); }
  function sticker(p, text, big, cls) {
    if (!p || !p.head) return; const d = document.createElement('div'); d.className = 'wrs-stk' + (big ? ' big' : '') + (cls ? ' ' + cls : ''); d.textContent = text;
    p.head.appendChild(d); setTimeout(() => d.remove(), 2200);
  }

  // ---------- resize / visibility ----------
  function resize() {
    cw = container.clientWidth || 1920; ch = container.clientHeight || 1080;
    const rect = container.getBoundingClientRect(), vis = rect.width ? rect.width / cw : 1;
    const pr = Math.max(.5, Math.min(1.5, (window.devicePixelRatio || 1) * vis) * prFactor);
    renderer.setPixelRatio(pr); renderer.setSize(cw, ch, false); applyCam();
  }
  const ro = new ResizeObserver(resize); ro.observe(container); window.addEventListener('resize', resize);
  const onVis = () => { if (!document.hidden && !raf && !disposed && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', onVis);
  let disposed = false, paused = false;   // paused: 카트 레이스 트랙이 보이는 동안 무대는 그리지 않는다
  resize(); setCamMode('lobby', true); raf = requestAnimationFrame(frame);
  // 셰이더·그림을 미리 준비: 처음 보는 무대(게임·시상식)가 나올 때 멈칫하지 않게.
  // 모든 무대를 잠깐 보이게 한 채로 compileAsync (여러 셰이더를 동시에, 화면을 막지 않고) + 그림(텍스처) 미리 올리기
  let warmH = 0;
  function warm(delay = 800) {
    clearTimeout(warmH);
    warmH = setTimeout(() => {
      if (disposed) return;
      let fw = [];
      try {
        const vis = Object.values(sets).map(g => g.visible); Object.values(sets).forEach(g => { g.visible = true; });
        const vv = sets.game.veil.visible, pv = sets.game.pit.visible; sets.game.veil.visible = true; sets.game.pit.visible = true;
        const sv = (sets.podium.stepObjs || []).map(o => o.visible); (sets.podium.stepObjs || []).forEach(o => { o.visible = true; });
        const aw = sets.podium.awards, wi = sets.lobby.winter, av0 = [aw.tro.visible, aw.wp.visible, wi.visible]; aw.tro.visible = aw.wp.visible = wi.visible = true;
        fw = flameMat.filter(Boolean).map(m => { const sp = new THREE.Sprite(m); sp.position.set(0, -50, 0); scene.add(sp); return sp; });   // 연속 정답 불꽃도 미리 (처음 불꽃이 붙을 때 셰이더 컴파일로 멈칫하지 않게)
        let pr = null; try { pr = renderer.compileAsync ? renderer.compileAsync(scene, cam) : (renderer.compile(scene, cam), null); } finally { Object.values(sets).forEach((g, i) => { g.visible = vis[i]; }); sets.game.veil.visible = vv; sets.game.pit.visible = pv; (sets.podium.stepObjs || []).forEach((o, i) => { o.visible = sv[i]; }); aw.tro.visible = av0[0]; aw.wp.visible = av0[1]; wi.visible = av0[2]; }
        if (pr && pr.catch) pr.catch(() => {});
        const seen = new Set(); scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          ms.forEach(m => ['map', 'matcap', 'gradientMap', 'alphaMap', 'emissiveMap'].forEach(k => { const t = m[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { } } })); });
      } catch (e) { console.warn('[stage.warm]', e); } finally { fw.forEach(sp => sp.removeFromParent()); }
    }, delay);
  }
  warm(1500);

  const safe = (name, f) => (...a) => { try { return f(...a); } catch (e) { console.error('[stage.' + name + ']', e); } };
  const api = {
    setPlayers: safe('setPlayers', (list = []) => {
      const seen = new Set(); let changed = false;
      list.forEach(d => {
        if (!d || !d.pid) return; seen.add(d.pid); let p = players.get(d.pid);
        if (!p || p.leaving) {
          if (p) { p.av && p.av.dispose(); p.foot.remove(); p.head.remove(); if (p.flame) p.flame.removeFromParent(); }
          p = { pid: d.pid, data: d, order: order++, pos: new THREE.Vector3(), scale: 1, scaleT: 1, mood: 'idle' }; players.set(d.pid, p); makeDom(p); changed = true;
          layout(false); const h = p.home.clone(); p.pos.set(h.x, 14, h.z); p.scale = p.scaleT; makeAvatar(p);
          jump(p, h, { fall: true, d: .7, delay: Math.random() * .25 }); p.dropping = true; p.mood = 'idle'; p.tempMood = 'wow'; p.tempUntil = now + 1.3;
        } else {
          const old = p.data; p.data = d;
          const ak = a => JSON.stringify(a || {}); if (ak(old.avatar) !== ak(d.avatar)) { const hadCrown = crown.parent === p.av.crownAnchor; p.av.dispose(); makeAvatar(p); if (hadCrown) p.av.crownAnchor.add(crown); puff(p.pos.clone()); }
          if (old.team !== d.team) { p.av.setTeamColor(teamColorOf(p)); p.teamDirty = true; changed = true; }
        }
        updDom(p);
      });
      players.forEach(p => { if (!seen.has(p.pid) && !p.leaving) { p.leaving = true; p.leaveT = 0; sparkBurst(p.pos.clone().add(new THREE.Vector3(0, .8, 0)), 14); puff(p.pos.clone()); if (crown.parent === p.av.crownAnchor) { scene.attach(crown); crown.visible = false; leader = null; } changed = true; } });
      if (changed) { layout(true); warm(); }
    }),
    setMode: safe('setMode', m => { if (!CAM[m] || m === mode) return; clearTimeout(reactH); reactBig = false; mode = m; if (m !== 'podium') { awardHide(); stopDance(); podiumCer = null; podSway = 0; riseQ.length = 0; sets.podium.risers.forEach((r, i) => setRise(i, 1)); sets.podium.beams.forEach(b => { b.to = b.m.opacity = b.base; }); } resetPose(); camTo(1, 0, 0, .5); if (m === 'lobby') players.forEach(p => setFlame(p, 0));
      if (m !== 'podium') podiumBell = null;
      players.forEach(updHearts);
      layout(true, true); setCamMode(m); if (m !== 'podium') fireT = 0; }),
    setTeams: safe('setTeams', n => { teamCount = n && n >= 2 ? Math.min(4, n) : null; players.forEach(p => { p.av && p.av.setTeamColor(teamColorOf(p)); p.teamDirty = true; updDom(p); }); layout(true); }),
    markAnswered: safe('markAnswered', pid => {
      const p = players.get(pid); if (!p || !p.av || p.answered) return; p.answered = true;
      if (!p.jump) jump(p, p.home || p.pos, { h: .8, d: .38 });
      const b = document.createElement('div'); b.className = 'wrs-chk'; b.innerHTML = icon('check', '', 3); p.head.appendChild(b); p.chk = b; p.tag.classList.add('ans');
    }),
    clearAnswered: safe('clearAnswered', () => { reactEnd(); resetPose(); players.forEach(p => { p.answered = false; p.tag.classList.remove('ans'); if (p.chk) { p.chk.remove(); p.chk = null; } p.mood = 'idle'; p.tempMood = null; p.hops = 0; }); }),
    // 골든벨: setBell(null) = 끔 / setBell({ max, seats: { pid: { lives, out } } }, { lost, out, revived })
    // lost: 하트가 깨지는 연출, out: 관객석으로 (부드러운 스티커), revived: 부활! (큰 스티커 + 반짝). 자리 이동은 반응 장면이 끝난 뒤
    setBell: safe('setBell', (o, a = {}) => {
      if (!o) { if (!bell) return; bell = null; players.forEach(updHearts); if (mode === 'game' && !reactBig) layout(true); return; }
      const prev = bell; bell = { max: +o.max || 2, seats: o.seats || {} };
      let moved = !prev;
      players.forEach(p => { const a0 = prev && prev.seats[p.pid], b0 = bell.seats[p.pid]; if (!!(a0 && a0.out) !== !!(b0 && b0.out)) moved = true; updHearts(p); });
      (a.lost || []).forEach(pid => heartBreak(players.get(pid)));
      if (moved && mode === 'game' && !reactBig) layout(true);
      (a.out || []).forEach((pid, i) => { const p = players.get(pid); if (!p) return; p.tempMood = 'sad'; p.tempUntil = now + 1.8; setTimeout(() => { if (!disposed) sticker(p, a.outText || '관객석으로', false, 'soft'); }, 350 + i * 120); });
      (a.revived || []).forEach((pid, i) => { const p = players.get(pid); if (!p || !p.av) return; p.mood = 'happy'; p.tempMood = 'wow'; p.tempUntil = now + 2.4; if (p.home && mode === 'game') jump(p, p.home, { h: 3.4, d: .85, delay: i * .1 });
        setTimeout(() => { if (disposed || !p.av) return; sticker(p, a.revivedText || '부활!', true); sparkBurst(p.pos.clone().add(new THREE.Vector3(0, 1.4 * p.scale, 0)), 44, [0xffe27a, 0xffffff, 0xff9cc0], 6.5); p.spin = 1; }, 700 + i * 150); });
    }),
    // map[pid] = { ok, answered?, fast?, streak? } — 맞힘: 점프 + 반짝(가장 빠른 친구는 더 크게) / 틀림: 털썩 / 안 냄: 꾸벅꾸벅
    reveal: safe('reveal', (map = {}, o = {}) => {
      resetPose();
      // 반응 크게 보기: 캐릭터들이 앞으로 크게 뛰어나와 웃고/울고, o.hold(기본 2.8초) 뒤 제자리로
      if (mode === 'game' && o.big !== false && !calm()) { clearTimeout(reactH); reactBig = true; faceFwdUntil = now + (o.hold || 2800) / 1000 + 1.6; layout(false); reactH = setTimeout(reactEnd, o.hold || 2800); }
      players.forEach(p => {
        if (p.chk) { p.chk.remove(); p.chk = null; } p.tag.classList.remove('ans'); const r = map[p.pid]; if (!r) return;
        const top = p.pos.clone().add(new THREE.Vector3(0, 1.4 * p.scale, 0));
        if (r.ok && r.fast) {
          p.mood = 'happy'; p.spin = 1; jump(p, p.home || p.pos, { h: 2.6, d: .72, hops: 3 });
          sparkBurst(top, 44, [0xffe27a, 0xffffff, 0xffb21e, 0xff9cc0], 6.5);
          setTimeout(() => { if (!disposed && p.av) sparkBurst(p.pos.clone().add(new THREE.Vector3(0, 1.6 * p.scale, 0)), 30, [0xffe27a, 0xffffff], 5); }, 520);
        } else if (r.ok) { p.mood = 'happy'; jump(p, p.home || p.pos, { h: 1.15, d: .45, delay: rnd(.03, .3), hops: 2 }); sparkBurst(top, 14); }
        else if (r.answered === false) { p.mood = 'sleep'; p.sleepy = true; const z = document.createElement('div'); z.className = 'wrs-zs'; z.innerHTML = '<b>Z</b><b>z</b><b>z</b>'; p.head.appendChild(z); p.zs = z; }
        else { p.mood = 'sad'; p.slumpT = 1; p.av && p.av.bounce(.3); setTimeout(() => { if (!disposed && p.av && p.slumpT) puff(p.pos.clone(), 5); }, 260); }
        if (reactBig && !p.jump && p.av) jump(p, p.home, { h: .9, d: .42, delay: rnd(0, .2) });
        if (typeof r.streak === 'number') setFlame(p, r.streak);
      });
    }),
    // 연속 정답 불꽃: { pid: streak } (3 이상 주황, 5 이상 크게·파랑). 없는 pid 는 그대로
    setStreaks: safe('setStreaks', (map = {}) => { Object.entries(map).forEach(([pid, n]) => { const p = players.get(pid); if (p) setFlame(p, +n || 0); }); }),
    clearStreaks: safe('clearStreaks', () => players.forEach(p => setFlame(p, 0))),
    // 역전! 앞지른 친구 앞을 달려 지나가고 스티커가 터진다. o.big: 1등 역전 (더 크게 + 카메라)
    overtake: safe('overtake', (pid, passed = [], o = {}) => {
      const p = players.get(pid); if (!p || !p.av || p.leaving || mode !== 'game') return;
      const big = !!o.big, label = o.label || (big ? '1등 역전!' : '역전!');
      const showStk = () => { if (disposed) return; sticker(p, label, big); sparkBurst(p.pos.clone().add(new THREE.Vector3(0, 1.5 * p.scale, 0)), big ? 50 : 26, big ? [0xffe27a, 0xffffff, 0xffb21e] : [0xff9cc0, 0xffffff, 0xffe27a], big ? 7 : 5); p.tempMood = 'happy'; p.tempUntil = now + 2; };
      const tgt = passed.map(id => players.get(id)).filter(q => q && q !== p && q.home && !q.leaving)
        .sort((a, b) => Math.abs(a.home.x - p.home.x) - Math.abs(b.home.x - p.home.x))[0];
      if (calm() || !tgt || !p.home || p.run) { jump(p, p.home || p.pos, { h: big ? 2 : 1.2, d: .5 }); setTimeout(showStk, 250); return; }
      p.jump = null; p.hops = 0; p.dropping = false;
      const sgn = Math.sign(tgt.home.x - p.home.x) || 1, laneZ = 3.05, s = p.scale;
      const a = new THREE.Vector3(tgt.home.x - sgn * 1.5 * s, 0, laneZ), b = new THREE.Vector3(tgt.home.x + sgn * 1.6 * s, 0, laneZ);
      const pts = [p.pos.clone(), a, b, p.home.clone()];
      const L1 = p.pos.distanceTo(a), L3 = b.distanceTo(p.home);
      const durs = [.34 + L1 * .03, a.distanceTo(b) / 7.5, .34 + L3 * .03];
      const hops = [Math.min(5, 1 + L1 * .22), 0, Math.min(5, 1.2 + L3 * .22)];
      p.run = { pts, durs, hops, seg: 0, t: -(o.delay || 0), onSeg: i => { if (i === 1) { tgt.tempMood = 'wow'; tgt.tempUntil = now + 1.4; tgt.av && tgt.av.bounce(.35); } if (i === 2) showStk(); } };
    }),
    sticker: safe('sticker', (pid, text, big) => { const p = players.get(pid); if (p) sticker(p, text, big); }),
    // 카메라: 'question'(o.sec 동안 천천히 다가감) | 'reveal'(뒤로) | 'leader'(o.pid 쪽 잠깐 확대) | 'reset'
    camFocus: safe('camFocus', (kind, o = {}) => {
      if (mode !== 'game' && kind !== 'reset') return;
      if (kind === 'question') {
        const Wv = camState.V * Math.max(16 / 9, cw / ch), need = (gameInfo.width || 0) / 2 + 1.3 * (gameInfo.scale || 1);
        const zmax = Math.max(1, Math.min(1.07, (Wv / 2) / Math.max(1, need)));
        camTo(zmax, 0, -.4, Math.min(14, Math.max(4, o.sec || 10)));
      } else if (kind === 'leader') {
        const p = players.get(o.pid); if (!p || !p.av) return;
        const [fx, fy] = project(p.home.x, p.home.y + .4, p.home.z); const ax = Math.max(-.4, Math.min(.4, fx / cw - .5)), ay = Math.max(-.45, Math.min(.2, .5 - fy / ch));
        camTo(1.16, ax, ay, .55); clearTimeout(api._camH); api._camH = setTimeout(() => camTo(1, ax, ay, .9), o.hold || 1700);
      } else camTo(1, camFx.ax, camFx.ay, kind === 'reveal' ? .9 : .5);
    }),
    setLeader: safe('setLeader', pid => {
      const p = players.get(pid);
      if (!p || !p.av || p.leaving) { if (crown.visible) { const from = crown.getWorldPosition(new THREE.Vector3()); scene.attach(crown); const up = from.clone().add(new THREE.Vector3(0, 12, 0)); crownFly = { t: 0, from, target: () => up, d: .8, h: 0, s0: crown.scale.x, s1: 1, pid: null }; } leader = null; return; }
      if (leader === pid && crown.parent === p.av.crownAnchor) return;
      const target = () => crownTargetWorld(p); const s = p.scaleT || 1;
      if (!crown.visible) { crown.visible = true; scene.attach(crown); const t = target(); crown.position.copy(t).add(new THREE.Vector3(0, 10, 0)); crownFly = { t: 0, from: crown.position.clone(), target, d: .7, drop: true, s0: s, s1: s, pid }; }
      else { const from = crown.getWorldPosition(new THREE.Vector3()), ws = crown.getWorldScale(new THREE.Vector3()).x; scene.attach(crown); crownFly = { t: 0, from, target, d: 1.0, h: 3.5, s0: ws, s1: s, pid }; }
      leader = pid;
    }),
    confetti: safe('confetti', () => {
      const V = camState.V, W = V * cw / ch;
      for (let i = 0; i < 300; i++) confettiP.spawn(q => { const s = i % 2 ? 1 : -1; q.p.set(s * W * .5, -V * .5, -1 - Math.random()); q.v.set(-s * rnd(2, W * .45), rnd(V * .9, V * 1.45), 0); q.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); q.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-6, 6)); q.s = rnd(.8, 1.3) * V / 15; q.life = q.max = rnd(2.6, 3.8); q.c = new THREE.Color(PAL[i % PAL.length]); });
    }),
    // 새 문제: 공중에 남은 색종이 치우기
    clearConfetti: safe('clearConfetti', () => confettiP.clear()),
    shake: safe('shake', (level = .5) => { const l = Math.max(0, Math.min(1, +level || 0)); shakeAmp = Math.max(shakeAmp, calm() ? l * .2 : l); players.forEach(p => p.av && p.av.bounce(.12 * l)); }),
    itemFx: safe('itemFx', (pid, item) => {
      const p = players.get(pid); if (!p || !p.av) return;
      sparkBurst(p.pos.clone().add(new THREE.Vector3(0, .9 * p.scale, 0)), 30, item === 'double' ? [0xffe27a, 0xffffff, 0xffb21e] : item === 'pic' ? [0x9cd3ff, 0xffffff, 0xc7b3ff] : [0xfff3a0, 0xffffff, 0xffd54a], 5);
      const ic = document.createElement('div'); ic.className = 'wrs-ico'; ic.innerHTML = icon(ITEM_ICON[item] || 'sparkles'); p.head.appendChild(ic); setTimeout(() => ic.remove(), 1700);
      p.spin = 1; p.tempMood = 'wow'; p.tempUntil = now + 1.2; p.av.bounce(.3);
    }),
    // podium(pids, opts?) — opts: { dancer: pid } 또는 팀전이면 { ranking, teams } (final 메시지 그대로). 세리머니 할 사람을 고른다
    // o.bell = { winners: [pid] } → 골든벨 시상 (우승자 가운데 크게, 왕관 대신 우승자 모두 신나게)
    podium: safe('podium', (pids = [], o = {}) => {
      podiumPids = (pids || []).filter(Boolean);
      // 공동 순위: 시상대 숫자판도 같은 숫자 (o.ranks = [1등 자리, 2등 자리, 3등 자리]의 실제 순위)
      sets.podium.numPlanes.forEach((pl, i) => { const r = Math.max(1, Math.min(3, (o && o.ranks && +o.ranks[i]) || i + 1)); pl.material = sets.podium.numMats[r - 1]; });
      podiumBell = o && o.bell && Array.isArray(o.bell.winners) && o.bell.winners.length ? o.bell.winners.filter(id => players.has(id)) : null;
      if (podiumBell && !podiumBell.length) podiumBell = null;
      // o.ceremony: 시상대가 3등 → 2등 → 1등 차례로 올라오고(podiumPlace) 친구들은 그 앞에서 기다린다. 아니면 예전처럼 바로 다 서 있음
      podiumCer = o && o.ceremony && !podiumBell ? { placed: new Set() } : null;
      riseQ.length = 0; awardHide();
      sets.podium.risers.forEach((r, i) => setRise(i, podiumCer ? 0 : 1));
      sets.podium.beams.forEach(b => { b.to = b.m.opacity = podiumCer ? .03 : b.base; });
      if (mode !== 'podium') { mode = 'podium'; layout(true, true); setCamMode('podium'); } else layout(true, true);
      players.forEach(p => { p.mood = podiumBell && !podiumBell.includes(p.pid) ? 'idle' : 'happy'; if (p.chk) { p.chk.remove(); p.chk = null; } });
      if (podiumBell) {
        const win = podiumBell.slice();
        if (crown.visible) api.setLeader(null);
        setTimeout(() => { if (disposed || mode !== 'podium') return; if (win.length <= 2) awardShow({ bell: true, n: win.length }); api.confetti(); win.forEach((id, i) => { const p = players.get(id); if (p && p.av) { jump(p, p.home, { h: 2.4, d: .7, delay: i * .12, hops: 2 }); sparkBurst(p.pos.clone().add(new THREE.Vector3(0, 1.6 * p.scale, 0)), 40, [0xffe27a, 0xffffff, 0xffb21e], 6); } }); }, 2700);
        stopDance(); if (win.length === 1) { const dp = win[0]; danceTimer = setTimeout(() => { if (!disposed && mode === 'podium') startDance(dp); }, 3800); }
        return;
      }
      stopDance();
      if (podiumCer) return;   // 연출 모드: 왕관·색종이·춤은 podiumPlace 가 순서대로
      setTimeout(() => { if (disposed) return; if (podiumPids[0]) api.setLeader(podiumPids[0]); api.confetti(); if (mode === 'podium') awardShow(); }, 2600);
      const dp = podiumPids.length ? pickDancer(podiumPids, o || {}) : null;
      if (dp) danceTimer = setTimeout(() => { if (!disposed && mode === 'podium') startDance(dp); }, 3500);
    }),
    // 시상식 연출 준비: 시상대를 먼저 바닥으로 내려 둔다 (setMode('podium') 직전에 부른다)
    podiumPrep: safe('podiumPrep', () => { podiumCer = { placed: new Set() }; riseQ.length = 0; sets.podium.risers.forEach((r, i) => setRise(i, 0)); sets.podium.beams.forEach(b => { b.to = b.m.opacity = .03; }); }),
    // 시상식 연출 (podium(..., {ceremony:true}) 뒤): place 자리의 시상대가 올라오고, 그 친구가 폴짝 올라서고, 빛기둥이 켜진다
    // o: { dancer: 1등 춤 켜기(기본 켬), lap: 1등이 시상대 앞을 한 바퀴 (카트 레이스) }
    podiumPlace: safe('podiumPlace', (place, o = {}) => {
      if (mode !== 'podium') return;
      const i = place - 1; if (!sets.podium.risers[i]) return;
      riseQ.push({ i, t: 0, d: .6 });
      const bm = sets.podium.beams.find(b => b.place === place); if (bm) bm.to = place === 1 ? .36 : .22;
      const top = sets.podium.tops[i].clone().add(SET.podium);
      const pid = podiumPids[i], p = pid ? players.get(pid) : null;
      shakeAmp = Math.max(shakeAmp, calm() ? .05 : .3);
      puff(new THREE.Vector3(top.x - 1.2, .2, 1.5), 6); puff(new THREE.Vector3(top.x + 1.2, .2, 1.5), 6);
      if (p && p.av && podiumCer && !podiumCer.placed.has(pid)) {
        podiumCer.placed.add(pid); p.home = top.clone(); p.scaleT = 1.3; p.mood = 'happy';
        if (p.run) p.run = null;
        jump(p, p.home, { h: 3.8, d: .85, delay: .32 });
        setTimeout(() => { if (disposed || !p.av || mode !== 'podium') return; sparkBurst(p.pos.clone().add(new THREE.Vector3(0, 1.8 * p.scale, 0)), place === 1 ? 52 : 28, place === 1 ? [0xffe27a, 0xffffff, 0xffb21e] : [0xffffff, 0xff9cc0, 0xa8d4ff], place === 1 ? 7 : 5); p.av.bounce(.4); }, 1050);
      }
      if (place === 1 && pid) {
        setTimeout(() => { if (!disposed && mode === 'podium') api.setLeader(pid); }, 1250);   // 왕관이 머리에 쏙
        setTimeout(() => { if (!disposed && mode === 'podium') awardShow(); }, 1450);   // 왕관 다음에 월계관·트로피
        stopDance();
        if (o.lap) { setTimeout(() => { if (!disposed && mode === 'podium') api.victoryLap(pid); }, 2300); }
        else if (o.dancer !== false) { const dp = pickDancer(podiumPids, o); if (dp) danceTimer = setTimeout(() => { if (!disposed && mode === 'podium') startDance(dp); }, 2300); }
      }
    }),
    // 시상식 카메라: z 배율로 천천히 다가가기(push-in, 기본 anchor 는 시상대 가운데), sway 는 좌우로 살랑 도는 정도(라디안)
    podiumCam: safe('podiumCam', (o = {}) => {
      if (mode !== 'podium') return;
      podSway = calm() ? 0 : +o.sway || 0;
      camTo(o.z || 1, o.ax || 0, o.ay || 0, o.d || 1.6);
    }),
    // 카트 레이스 시상식: 우승자가 시상대에서 내려와 앞을 한 바퀴 신나게 뛰고 다시 올라간다
    victoryLap: safe('victoryLap', pid => {
      const p = players.get(pid); if (!p || !p.av || p.leaving || mode !== 'podium' || calm()) return;
      stopDance(); p.jump = null; p.hops = 0; p.dropping = false;
      const bx = SET.podium.x, z = 3.0, home = p.home.clone();
      const pts = [p.pos.clone(), new THREE.Vector3(bx - 1.6, 0, z), new THREE.Vector3(bx - 7.2, 0, z - .3), new THREE.Vector3(bx + 7.2, 0, z - .3), new THREE.Vector3(bx + 1.6, 0, z), home];
      const durs = [.55, 1.1, 1.9, 1.1, .6], hops = [Math.min(5, home.y * 1.3), 0, 0, 0, Math.min(5, home.y * 1.3)];
      p.run = { pts, durs, hops, seg: 0, t: 0, onSeg: i => { if (i === 2 || i === 3) { p.tempMood = 'happy'; p.tempUntil = now + 1; sparkBurst(p.pos.clone().add(new THREE.Vector3(0, 1.4 * p.scale, 0)), 26, [0xffe27a, 0xffffff, 0xff9cc0], 5); } } };
      const total = durs.reduce((a, b) => a + b, 0) + .3;
      setTimeout(() => { if (!disposed && mode === 'podium') startDance(pid); }, total * 1000);
    }),
    // 시상식 화면에서 시상대가 올 가로 자리 (0..1, 오른쪽 순위판을 피해 왼쪽 빈 곳 가운데). 카메라만 옆으로 민다
    podiumView: safe('podiumView', (o = {}) => {
      const cx = Math.max(.3, Math.min(.5, +o.cx || .5)), Vd = CAM.podium.V, aspect = cw / ch;
      const worldW = Vd * aspect;
      CAM.podium.t.set(SET.podium.x + (.5 - cx) * worldW, 3.6, 0);
    }),
    // 시상대 1·2·3 자리 윗면 앞쪽의 화면 좌표 (카메라가 시상식 자리에 다 온 뒤 기준, 컨테이너 px). 이름 카드를 시상대 위에 맞출 때
    podiumSpots: () => {
      try {
        const sv = { t: camState.t.clone(), el: camState.el, az: camState.az, V: camState.V }, z = camFx.z, sh = shakeAmp, md = mode, c = CAM.podium, sw = podSway;
        camState.t.copy(c.t); camState.el = c.el; camState.az = c.az; camState.V = c.V; camFx.z = 1; shakeAmp = 0; mode = 'podium'; podSway = 0;
        applyCam(); cam.updateMatrixWorld(true);
        const out = sets.podium.tops.map(t => { const w = t.clone().add(SET.podium); const [x, y] = project(w.x, w.y, w.z + 1.2); const [x2] = project(w.x + 1.3, w.y, w.z + 1.2); return { x, y, w: Math.abs(x2 - x) * 2 }; });
        camState.t.copy(sv.t); camState.el = sv.el; camState.az = sv.az; camState.V = sv.V; camFx.z = z; shakeAmp = sh; mode = md; podSway = sw;
        applyCam(); cam.updateMatrixWorld(true);
        return { spots: out, cw, ch };
      } catch (e) { return null; }
    },
    // 카트 레이스 동안 멈춤 (그리기·캔버스 숨김). 풀면 바로 다시 그린다
    pause: safe('pause', on => {
      on = !!on; if (on === paused || disposed) return; paused = on;
      root.style.visibility = on ? 'hidden' : '';
      if (on) { cancelAnimationFrame(raf); raf = 0; } else if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }),
    get paused() { return paused; },
    screenPos: pid => { try { const p = players.get(pid); if (!p || p.sx == null) return null; return { x: p.sx, y: p.sy }; } catch (e) { return null; } },
    dispose: () => {
      if (disposed) return; disposed = true; stopDance(); cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis);
      clearTimeout(setCamMode.h);
      try {
        const geos = new Set(), mats = new Set();
        scene.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.material) [].concat(o.material).forEach(m => mats.add(m)); });
        geos.forEach(g => g.dispose()); mats.forEach(m => { m.map && m.map.dispose(); m.dispose(); }); own.forEach(o => o.dispose && o.dispose()); envTex.dispose();
        disposeClayCache(); renderer.dispose(); renderer.forceContextLoss();
      } catch (e) { }
      root.remove();
    },
    get mode() { return mode; },
    get dancer() { return dancer ? dancer.pid : null; },
    renderer,
  };
  return api;
}
