// race.js — 카트 레이스 3D 트랙 (빔 화면) [3D]
// 카운트다운·문제·정답 공개 동안 교실 무대(stage.js) 대신 보인다. 대기실·시상식은 무대가 그대로 맡는다.
// 우리 그림: '말랑 그랑프리' 운동장 트랙 + 동글동글 카트 + 학생 캐릭터 (buildAvatar).
//
// 성능 (빔 컴퓨터가 셰이더를 늦게 만들다 멈춘 적이 있음):
//  - 트랙·카트·캐릭터·효과를 모두 먼저 만들고 compileAsync 로 미리 준비 (효과는 숨긴 채로도 함께 컴파일됨)
//  - 카트 몸통은 부품을 한 덩어리(정점 색)로 합쳐 카트 하나 = 그리기 몇 번. 나무·관중·연석은 인스턴스
//  - 그림자는 트랙 장식만 한 번 구워 두고(정적), 카트는 바닥 동그란 그림자
//  - 문제 동안은 30fps, 느리면 해상도 → 외곽선 순서로 화질을 낮춘다
import * as T from 'three';
import { RoomEnvironment } from '/vendor/RoomEnvironment.js';
import { buildAvatar, clayKit, clayLook, lighter, darker } from '../shared/clay.js';
import { icon } from './ic.js';
import { esc, avatarHtml } from './util.js';

const FW = 1920, FH = 1080;
// ── 트랙 (운동장 모양): 앞 직선(z=+R, +x 방향) → 오른쪽 곡선 → 뒤 직선 → 왼쪽 곡선 ──
const L = 26, R = 9, TW = 7.6, P = 2 * L + 2 * Math.PI * R;
const SF = 20;                       // 출발·결승선 (트랙 위 거리 s). 출발 그리드는 바로 뒤
const LANES = [0, 2.15, -2.15];      // 차선 (+ = 바깥쪽)
const GAP = 3.1;                     // 같은 차선 앞뒤 간격
const KC = ['#FF6286', '#4FA3FF', '#FFC23C', '#22C39C', '#A98BFF', '#FF9F5A', '#5FD3BE', '#FF8FB8', '#72B8FF', '#8EDB75', '#FFB35C', '#C69BFF'];
const BANDS = {   // 장면을 맞출 화면 칸 (1920×1080 기준). 문제 카드·순위판을 피해서
  full: { x: 0, y: 0, w: FW, h: FH },
  q: { x: 24, y: 648, w: 1496, h: 420 },
  drive: { x: 0, y: 176, w: 1548, h: 890 },
};
const DRIVE_AT = .35, DRIVE_MS = 3300;          // 공개: 0.35초 뒤 출발, 3.3초 동안 달림
const HERO_IN = 1.0, HERO_OUT = 3.3;            // 주인공 카메라 (따라가기 2초 남짓)
const ease3 = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const ease2 = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

function at(s) {
  s = ((s % P) + P) % P;
  if (s < L) return { x: -L / 2 + s, z: R, dx: 1, dz: 0 };
  s -= L; if (s < Math.PI * R) { const a = s / R; return { x: L / 2 + R * Math.sin(a), z: R * Math.cos(a), dx: Math.cos(a), dz: -Math.sin(a) }; }
  s -= Math.PI * R; if (s < L) return { x: L / 2 - s, z: -R, dx: -1, dz: 0 };
  s -= L; const a = s / R; return { x: -L / 2 - R * Math.sin(a), z: -R * Math.cos(a), dx: -Math.cos(a), dz: Math.sin(a) };
}
// lane > 0: 바깥쪽 (달리는 방향의 오른쪽)
function posAt(s, lane = 0) { const p = at(s); return { x: p.x - p.dz * lane, z: p.z + p.dx * lane, dx: p.dx, dz: p.dz }; }

// ── 화질 (느리면 낮춤; 이 탭에서 다음 레이스에도 이어서) ──
const Q = (() => { let lv = 0; try { lv = +sessionStorage.getItem('wr.race.q') || 0; } catch (e) { } return { lv }; })();
const saveQ = () => { try { sessionStorage.setItem('wr.race.q', String(Q.lv)); } catch (e) { } };

const CSS = `
.rc-root{position:absolute;inset:0;overflow:hidden;background:linear-gradient(#A9D8FF 0,#D6ECFF 24%,#EEF6FF 42%,#EEF6FF 100%);z-index:2}
.rc-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rc-ov{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;transform:scale(var(--fscale,1));pointer-events:none;overflow:hidden;font-family:Pretendard,system-ui,sans-serif;color:#3A3046}
.rc-a{position:absolute;left:0;top:0;will-change:transform}
.rc-tag{position:absolute;left:0;bottom:0;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:#fff;border-radius:999px;padding:4px 14px 2px 6px;font:400 20px/1.2 Ssurround,Pretendard,sans-serif;white-space:nowrap;box-shadow:0 1px 2px rgba(120,80,60,.12),0 6px 14px -4px rgba(150,100,80,.4);transition:opacity .25s}
.rc-tag b{font:400 15px/1 Ssurround,sans-serif;color:#fff;background:var(--c);border-radius:999px;min-width:26px;text-align:center;padding:4px 7px 2px}
.rc-tag.p1 b{background:#FFC23C;color:#5B3B00}
.rc-tag span{max-width:150px;overflow:hidden;text-overflow:ellipsis}
.rc-tag i{display:none;width:22px;height:22px;border-radius:50%;background:#22C39C;color:#fff;place-items:center;margin-right:-6px}
.rc-tag i svg{width:15px;height:15px}
.rc-tag.ok i{display:grid}
.rc-tag.off{opacity:.55}
.rc-ov.dense .rc-tag{font-size:16px;padding:3px 10px 1px 4px;gap:4px}
.rc-ov.dense .rc-tag b{font-size:12px;min-width:20px;padding:3px 5px 1px}
.rc-ov.dense .rc-tag span{max-width:96px}
.rc-ov.tiny .rc-tag span{display:none}
.rc-ov.tiny .rc-tag{padding:3px 4px 1px}
.rc-ov.hero .rc-a:not(.hero){opacity:0}
.rc-stk{position:absolute;left:0;bottom:40px;transform:translateX(-50%) rotate(-6deg);font:400 34px/1 Ssurround,Pretendard,sans-serif;color:#fff;padding:9px 18px 5px;border-radius:18px;white-space:nowrap;display:flex;align-items:center;gap:6px;box-shadow:0 5px 0 rgba(0,0,0,.14),0 14px 24px -8px rgba(80,40,60,.35);animation:rcStk var(--ms,2600ms) cubic-bezier(.2,1.4,.4,1) forwards}
.rc-stk svg{width:1em;height:1em}
.rc-stk.boost{background:linear-gradient(#FF9F5A,#FF6A3D);box-shadow:0 5px 0 #E0502A,0 14px 24px -8px rgba(224,80,42,.45)}
.rc-stk.boost svg{color:#FFE27A}
.rc-stk.pad{background:#22C39C;box-shadow:0 5px 0 #12A07E,0 14px 24px -8px rgba(18,160,126,.45);bottom:auto;top:58px;font-size:30px}
.rc-stk.spin{background:#FF6286;box-shadow:0 5px 0 #E0416A,0 14px 24px -8px rgba(224,65,106,.4)}
.rc-stk.pass{background:#FFC23C;color:#5B3B00;box-shadow:0 5px 0 #E5A00F,0 14px 24px -8px rgba(160,110,20,.45);transform:translateX(-20%) rotate(-7deg)}
.rc-stk.idle{background:#A98BFF;box-shadow:0 5px 0 #8667E6,0 14px 24px -8px rgba(134,103,230,.45);font-size:30px;transform:translateX(-50%) rotate(4deg)}
.rc-stk.item{background:#fff;color:#E0507F;font-size:28px}
.rc-ov.dense .rc-stk{font-size:26px;padding:7px 14px 4px}
.rc-ov.dense .rc-stk.pad{top:40px;font-size:22px}
@keyframes rcStk{0%{opacity:0;scale:.2;translate:0 20px}12%{opacity:1;scale:1.2;translate:0 0}22%{scale:1}82%{opacity:1;translate:0 -8px}100%{opacity:0;translate:0 -30px}}
.rc-zz{position:absolute;left:24px;bottom:30px;font:400 34px Ssurround,sans-serif;color:#A98BFF;-webkit-text-stroke:7px #fff;paint-order:stroke fill;pointer-events:none}
.rc-zz b{position:absolute;left:0;bottom:0;font-weight:400;opacity:0;animation:rcZ 2.4s ease-in-out infinite}
.rc-zz b:nth-child(2){animation-delay:.8s;font-size:.8em}.rc-zz b:nth-child(3){animation-delay:1.6s;font-size:.65em}
@keyframes rcZ{0%{opacity:0;transform:translate(0,0) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translate(18px,-40px) scale(1.2)}}
.rc-rank{position:absolute;right:28px;width:330px;bottom:24px;background:#fff;border-radius:28px;box-shadow:0 2px 0 rgba(120,80,60,.04),0 18px 44px -14px rgba(160,100,70,.34);padding:14px 12px 10px;display:flex;flex-direction:column;transition:top .45s cubic-bezier(.2,.9,.3,1.05),opacity .35s,transform .35s;overflow:hidden}
.rc-ov.hero .rc-rank,.rc-rank.off{opacity:0;transform:translateX(40px)}
.rk-h{display:flex;align-items:center;gap:8px;padding:0 6px 8px;flex:none}
.rk-t{display:flex;align-items:center;gap:6px;font:400 24px Ssurround,sans-serif}
.rk-t svg{width:26px;height:26px;color:#FF6286}
.rk-lap{margin-left:auto;display:flex;align-items:baseline;gap:4px;background:#F4EEFF;color:#6B55C9;border-radius:16px;padding:6px 12px 3px;font:400 30px/1 Ssurround,sans-serif;white-space:nowrap}
.rk-lap small{font:800 14px Pretendard,sans-serif;color:#8F849C;margin-right:2px}
.rk-lap i{font-style:normal;font-size:19px;color:#8F849C}
.rk-lap.final{background:linear-gradient(#FF9F5A,#FF6A3D);color:#fff}.rk-lap.final small,.rk-lap.final i{color:#FFE9D6}
.rk-lap.done{background:#3A3046;color:#fff}.rk-lap.done small,.rk-lap.done i{color:#D9D2E3}
.rk-lap.bump{animation:rcBump .6s cubic-bezier(.2,1.6,.4,1)}
@keyframes rcBump{30%{transform:scale(1.25)}}
.rk-list{position:relative;flex:none}
.rk-row{position:absolute;left:0;right:0;top:0;height:var(--rh,44px);display:flex;align-items:center;gap:8px;padding:0 10px 0 6px;border-radius:14px;font:400 19px Ssurround,sans-serif;transition:transform .7s cubic-bezier(.2,.9,.3,1.05),background .3s}
.rk-row .n{width:28px;text-align:center;color:#8F849C;flex:none}
.rk-row.p1 .n{color:#E5A00F}
.rk-row .ava{flex:none}
.rk-row b{font-weight:400;min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rk-row em{font:800 14px Pretendard,sans-serif;font-style:normal;flex:none;opacity:0;transition:opacity .3s}
.rk-row em.up{color:#12A07E;opacity:1}.rk-row em.dn{color:#E0416A;opacity:1}
.rk-row .m{font:800 14px Pretendard,sans-serif;color:#B3A9BF;flex:none;min-width:44px;text-align:right}
.rk-row.hi{background:#FFF1DA}
.rk-row.off{opacity:.55}
.rc-rank.compact .rk-row{font-size:16px;gap:6px}
.rc-rank.compact .rk-row .m{font-size:12px;min-width:36px}
.rk-more{font:700 15px Pretendard,sans-serif;color:#8F849C;text-align:center;padding:4px 0 0}
.rc-speed{position:absolute;inset:-20%;pointer-events:none;opacity:0;transition:opacity .3s;background:repeating-conic-gradient(from 0deg at var(--cx,50%) var(--cy,50%),rgba(255,255,255,0) 0 4deg,rgba(255,255,255,.8) 4deg 4.6deg,rgba(255,255,255,0) 4.6deg 11deg);-webkit-mask:radial-gradient(circle at var(--cx,50%) var(--cy,50%),transparent 26%,#000 60%);mask:radial-gradient(circle at var(--cx,50%) var(--cy,50%),transparent 26%,#000 60%);animation:rcSpd .25s steps(2) infinite}
.rc-ov.hero .rc-speed{opacity:1}
@keyframes rcSpd{to{transform:rotate(3deg)}}
.rc-hero{position:absolute;left:50%;top:34px;transform:translateX(-50%) rotate(-3deg) scale(.4);opacity:0;display:flex;align-items:center;gap:14px;font:400 66px/1 Ssurround,sans-serif;color:#fff;background:linear-gradient(#FF9F5A,#FF6A3D);padding:18px 40px 10px;border-radius:28px;box-shadow:0 8px 0 #E0502A,0 22px 44px -10px rgba(224,80,42,.5);white-space:nowrap;transition:opacity .25s,transform .45s cubic-bezier(.2,1.5,.4,1)}
.rc-hero svg{width:64px;height:64px;color:#FFE27A}
.rc-hero small{font-size:36px;opacity:.95;margin-left:6px}
.rc-hero.lead{background:linear-gradient(#FFD45A,#FFB21E);color:#5B3B00;box-shadow:0 8px 0 #E5A00F,0 22px 44px -10px rgba(160,110,20,.5)}
.rc-hero.lead svg{color:#fff}
.rc-hero.pass{background:linear-gradient(#5FB8FF,#3D8BFF);box-shadow:0 8px 0 #2A6FD6,0 22px 44px -10px rgba(42,111,214,.5)}
.rc-ov.hero .rc-hero{opacity:1;transform:translateX(-50%) rotate(-3deg) scale(1)}
.rc-final{position:absolute;left:774px;top:520px;transform:translate(-50%,-50%) scale(.3) rotate(-4deg);opacity:0;font:400 128px/1 Ssurround,sans-serif;color:#fff;-webkit-text-stroke:14px #3A3046;paint-order:stroke fill;filter:drop-shadow(0 10px 0 #FF6A3D) drop-shadow(0 26px 30px rgba(224,80,42,.35));white-space:nowrap;text-align:center;transition:opacity .3s,transform .5s cubic-bezier(.2,1.6,.4,1)}
.rc-final small{display:block;font-size:44px;-webkit-text-stroke:8px #3A3046;margin-bottom:6px;color:#FFE27A}
.rc-final::before,.rc-final::after{content:"";position:absolute;left:-30px;right:-30px;height:26px;background:repeating-conic-gradient(#3A3046 0 25%,#fff 0 50%) 0 0/26px 26px;border-radius:6px}
.rc-final::before{top:-44px}.rc-final::after{bottom:-36px}
.rc-final.on{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-4deg)}
@media (prefers-reduced-motion: reduce){.rc-speed{animation:none}}
`;

// ── 공용 지오메트리 (카트 몸통·바퀴는 정점 색으로 합쳐 캐시; 레이스가 여러 번이어도 다시 만들지 않음) ──
const GEO = new Map();
function rbox(w, h, d, r) {   // 둥근 상자 (clay 의 rbox 보다 면이 적게)
  r = Math.min(r, h / 2 - .001, w / 2 - .001, d / 2 - .001);
  const key = 'rb' + [w, h, d, r].map(v => v.toFixed(3)).join('|');
  let g = GEO.get(key); if (g) return g;
  const s = new T.Shape(), ww = w - 2 * r, dd = d - 2 * r, rr = Math.max(.0001, Math.min(r * .6, ww / 2, dd / 2)), x = -ww / 2, y = -dd / 2;
  s.moveTo(x + rr, y); s.lineTo(x + ww - rr, y); s.quadraticCurveTo(x + ww, y, x + ww, y + rr); s.lineTo(x + ww, y + dd - rr); s.quadraticCurveTo(x + ww, y + dd, x + ww - rr, y + dd);
  s.lineTo(x + rr, y + dd); s.quadraticCurveTo(x, y + dd, x, y + dd - rr); s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
  g = new T.ExtrudeGeometry(s, { depth: Math.max(h - 2 * r, .001), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 3 });
  g.rotateX(-Math.PI / 2); g.translate(0, -(h - 2 * r) / 2, 0); g.computeVertexNormals();
  GEO.set(key, g); return g;
}
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();
function mat(p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) { _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e); _s.set(...(typeof s === 'number' ? [s, s, s] : s)); _p.set(p[0], p[1], p[2]); return _m.clone().compose(_p, _q, _s); }
// parts: [geo, Matrix4, '#hex'] → 하나의 지오메트리 (position·normal·color)
function mergeParts(parts) {
  const pos = [], nor = [], col = [];
  for (const [geo, m, hex] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(m);
    const c = new T.Color(hex), pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++) { pos.push(pa.getX(i), pa.getY(i), pa.getZ(i)); nor.push(na.getX(i), na.getY(i), na.getZ(i)); col.push(c.r, c.g, c.b); }
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
const DK = '#4a3f52', METAL = '#E4DEEC', TIRE = '#3d3446';
function kartBodyGeo(color) {
  const key = 'kb' + color; let g = GEO.get(key); if (g) return g;
  const k = clayKit(T), c = color, cl = lighter(color, .4), cd = darker(color, .12);
  const B = (w, h, d, r, hex, x, y, z) => [rbox(w, h, d, r), mat([x, y, z]), hex];
  const parts = [
    B(1.75, .16, 2.6, .07, DK, 0, .3, 0),
    B(1.36, .48, 1.95, .2, c, 0, .6, -.05),
    B(.38, .34, 1.25, .14, cl, -.8, .5, .05), B(.38, .34, 1.25, .14, cl, .8, .5, .05),
    B(1.0, .34, .85, .16, c, 0, .54, 1.2),
    B(2.0, .1, .44, .05, cd, 0, .32, 1.66),
    B(.08, .26, .5, .03, cl, -1.0, .4, 1.66), B(.08, .26, .5, .03, cl, 1.0, .4, 1.66),
    B(1.05, .72, .22, .1, DK, 0, 1.0, -.62),
    B(.08, .34, .1, .03, DK, -.45, .9, -1.1), B(.08, .34, .1, .03, DK, .45, .9, -1.1),
    B(1.7, .1, .46, .05, c, 0, 1.08, -1.15),
    B(.08, .26, .5, .03, cl, -.85, 1.04, -1.15), B(.08, .26, .5, .03, cl, .85, 1.04, -1.15),
    [k.sph(14), mat([-.32, .55, 1.62], [0, 0, 0], [.13, .1, .06]), '#ffffff'], [k.sph(14), mat([.32, .55, 1.62], [0, 0, 0], [.13, .1, .06]), '#ffffff'],
    [k.cyl(.12, .14, .5, 14), mat([-.32, .55, -1.2], [Math.PI / 2, 0, 0]), METAL], [k.cyl(.12, .14, .5, 14), mat([.32, .55, -1.2], [Math.PI / 2, 0, 0]), METAL],
    [k.cyl(.07, .07, .52, 10), mat([-.32, .55, -1.21], [Math.PI / 2, 0, 0]), DK], [k.cyl(.07, .07, .52, 10), mat([.32, .55, -1.21], [Math.PI / 2, 0, 0]), DK],
    [k.torus(.2, .05), mat([0, 1.0, .5], [-.9, 0, 0]), DK],
    [k.cyl(.025, .025, .9, 6), mat([-.62, 1.25, -.95]), METAL],
    [k.cone(.17, .42, 3), mat([-.62, 1.55, -1.12], [Math.PI / 2, 0, Math.PI / 2], [1, 1, .25]), cl],
  ];
  g = mergeParts(parts); GEO.set(key, g); return g;
}
function axleGeo(color, r) {   // 바퀴 2개 (타이어·휠·허브), 축은 x
  const key = 'ax' + color + r; let g = GEO.get(key); if (g) return g;
  const k = clayKit(T), cl = lighter(color, .4), parts = [];
  for (const x of [-.9, .9]) {
    parts.push([k.cyl(r, r, .36, 20), mat([x, 0, 0], [0, 0, Math.PI / 2]), TIRE]);
    parts.push([k.cyl(r * .6, r * .6, .38, 16), mat([x, 0, 0], [0, 0, Math.PI / 2]), cl]);
    parts.push([k.cyl(r * .22, r * .22, .4, 10), mat([x, 0, 0], [0, 0, Math.PI / 2]), METAL]);
  }
  g = mergeParts(parts); GEO.set(key, g); return g;
}
function linesGeo() {   // 속도선 7개
  let g = GEO.get('lines'); if (g) return g;
  const parts = []; for (let j = 0; j < 7; j++) parts.push([new T.BoxGeometry(.06, .06, 2.2 + j % 3), mat([-1.6 + j * .53, .4 + (j % 3) * .45, -3.4 - (j % 2) * 1.2]), '#ffffff']);
  g = mergeParts(parts); parts.forEach(p => p[0].dispose()); GEO.set('lines', g); return g;
}

export async function createRace(container, opts = {}) {
  if (!document.getElementById('rc-css')) { const s = document.createElement('style'); s.id = 'rc-css'; s.textContent = CSS; document.head.appendChild(s); }
  const sfx = opts.sfx || (() => { });
  const high = opts.quality === 'high';
  const root = document.createElement('div'); root.className = 'rc-root'; root.style.visibility = 'hidden';
  const ov = document.createElement('div'); ov.className = 'rc-ov';
  container.appendChild(root);
  try { await Promise.race([document.fonts.load('80px Ssurround'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { }

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  root.appendChild(renderer.domElement); root.appendChild(ov);
  const scene = new T.Scene();
  scene.fog = new T.Fog('#EAF4FF', 120, 330);
  const look = clayLook(T, renderer, scene, RoomEnvironment);
  const sun = look.sun; sun.position.set(-14, 40, 26); sun.intensity = 2.8; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
  sun.target.position.set(0, 0, 0); scene.add(sun.target);
  const cam = new T.PerspectiveCamera(36, FW / FH, .5, 600); scene.add(cam);
  const k = clayKit(T);
  const outlineWas = k.outline.visible;
  const own = [look.env];                 // 우리가 만든 것만 정리 (clayKit 공용 캐시는 무대도 쓰니 건드리지 않음)
  const O = x => { own.push(x); return x; };
  const toonC = new Map();
  const tm = (hex, extra) => { const key = hex + (extra ? JSON.stringify(extra) : ''); let m = toonC.get(key); if (!m) { m = O(new T.MeshToonMaterial({ color: new T.Color(hex), gradientMap: k.grad, ...(extra || {}) })); toonC.set(key, m); } return m; };
  const instToon = O(new T.MeshToonMaterial({ color: 0xffffff, gradientMap: k.grad }));
  const instOl = O(new T.ShaderMaterial({
    side: T.BackSide, uniforms: { th: { value: .03 } },
    vertexShader: 'uniform float th; attribute vec3 onormal; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * onormal); mv.xyz += n * th; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.17,0.13,0.16,1.0); }',
  }));
  const env = new T.Group(); scene.add(env);
  const add = (o, par = env) => { par.add(o); return o; };
  const mesh = (g, m, x = 0, y = 0, z = 0, par = env, cast = false) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; par.add(o); return o; };
  function cTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = O(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; }
  // 인스턴스 묶음 (+ 같은 자리 외곽선). list: [{ p:[x,y,z], r:[..], s:num|[..], c:'#hex' }]
  function inst(geo, list, { m = instToon, outline = true, cast = false, receive = true } = {}) {
    const im = new T.InstancedMesh(geo, m, list.length); im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = receive; im.userData.toon = 1; im.userData.noOutline = true;
    list.forEach((it, i) => { im.setMatrixAt(i, mat(it.p, it.r || [0, 0, 0], it.s ?? 1)); if (it.c) im.setColorAt(i, new T.Color(it.c)); });
    env.add(im);
    if (outline) { const ol = new T.InstancedMesh(k.olGeo(geo), instOl, list.length); ol.instanceMatrix = im.instanceMatrix; ol.frustumCulled = false; ol.renderOrder = -1; ol.userData.ol = 1; ol.userData.toon = 1; env.add(ol); }
    return im;
  }

  /* ================= 트랙 ================= */
  {
    const grass = cTex(256, 256, (g, w, h) => { g.fillStyle = '#C3EAAA'; g.fillRect(0, 0, w, h); g.fillStyle = '#B6E39C'; g.fillRect(0, 0, w / 2, h); for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.18)' : 'rgba(80,150,60,.10)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 5); } }, [90, 70]);
    const ground = mesh(O(new T.PlaneGeometry(900, 700)), O(new T.MeshToonMaterial({ map: grass, gradientMap: k.grad })), 0, -.02, -60); ground.rotation.x = -Math.PI / 2;
    const stripes = cTex(256, 32, (g, w, h) => { for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? '#AEDF95' : '#B7E49E'; g.fillRect(i * w / 11, 0, w / 11 + 1, h); } });
    const inner = mesh(O(new T.PlaneGeometry(26.4, 2 * R - TW - .4)), O(new T.MeshToonMaterial({ map: stripes, gradientMap: k.grad })), 0, -.01, 0); inner.rotation.x = -Math.PI / 2;
    function ribbon(w0, w1, y, m, n = 280, vRep = 4) {
      const pos = [], idx = [], uv = [];
      for (let i = 0; i <= n; i++) { const s = i / n * P, a = posAt(s, w0), b = posAt(s, w1); pos.push(a.x, y, a.z, b.x, y, b.z); uv.push(0, s / vRep, 1, s / vRep); if (i < n) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } }
      const g = O(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const o = new T.Mesh(g, m); o.receiveShadow = true; env.add(o); return o;
    }
    const asph = cTex(256, 256, (g, w, h) => { g.fillStyle = '#A197B3'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(60,40,80,.12)'; const r = 1 + Math.random() * 1.6; g.fillRect(Math.random() * w, Math.random() * h, r, r); }
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(60,40,80,.10)'); gr.addColorStop(.5, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(60,40,80,.10)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(60,40,80,.12)'; for (const x of [.3, .7]) g.fillRect(x * w - 6, 0, 12, h); });
    asph.wrapS = asph.wrapT = T.RepeatWrapping;
    const amat = O(new T.MeshToonMaterial({ map: asph, gradientMap: k.grad, side: T.DoubleSide }));
    ribbon(-TW / 2, TW / 2, .02, amat);
    const sand = O(new T.MeshToonMaterial({ color: new T.Color('#F6E7CF'), gradientMap: k.grad, side: T.DoubleSide }));
    ribbon(TW / 2 + .5, TW / 2 + 1.7, .01, sand, 200);
    // 연석 (빨강/흰색)
    const curbs = [];
    for (let s = 0, i = 0; s < P - .5; s += 1.1, i++) for (const o of [-TW / 2 - .2, TW / 2 + .2]) { const q = posAt(s, o); curbs.push({ p: [q.x, .07, q.z], r: [0, Math.atan2(q.dx, q.dz) + Math.PI / 2, 0], c: i % 2 ? '#ffffff' : '#FF6286' }); }
    inst(O(new T.BoxGeometry(1.05, .14, .55)), curbs);
    // 차선 점선
    const dashes = [];
    for (let s = 0; s < P - 1; s += 2.4) for (const o of [-1.08, 1.08]) { const q = posAt(s, o); dashes.push({ p: [q.x, .035, q.z], r: [-Math.PI / 2, 0, Math.atan2(q.dx, q.dz)] }); }
    inst(O(new T.PlaneGeometry(.16, 1.1)), dashes, { m: O(new T.MeshBasicMaterial({ color: 0xffffff })), outline: false, receive: false });
    // 출발/결승선
    const chk = cTex(256, 32, g => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#3A3046' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } });
    chk.magFilter = T.NearestFilter;
    const sf = posAt(SF), line = mesh(O(new T.PlaneGeometry(TW, 1.0)), O(new T.MeshBasicMaterial({ map: chk })), sf.x, .04, sf.z); line.rotation.x = -Math.PI / 2; line.rotation.z = Math.PI / 2;
  }
  // 결승 아치 + 현수막 '말랑 그랑프리' (양쪽 면)
  function textTex(txt, w, h, bg, fg, font) { return cTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2 - h * .25, h / 2 + h * .06);
    const fx = w / 2 + g.measureText(txt).width / 2 - h * .1, s = h * .17; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { g.fillStyle = (a + b) % 2 ? '#3A3046' : '#fff'; g.fillRect(fx + a * s, h * .24 + b * s, s, s); } }); }
  {
    const p = posAt(SF), x = p.x, z = p.z, pm = tm('#FFC23C');
    for (const o of [-TW / 2 - 1.1, TW / 2 + 1.1]) { mesh(k.cyl(.32, .36, 5.2), pm, x, 2.6, z + o, env, true); mesh(k.sph(16), tm('#FF6FA0'), x, 5.4, z + o, env, true).scale.setScalar(.55); }
    mesh(rbox(.5, 1.5, TW + 2.6, .2), tm('#ffffff'), x, 4.5, z, env, true);
    const tex = textTex('말랑 그랑프리', 1024, 140, '#FF6FA0', '#fff', '92px Ssurround, sans-serif');
    const fm = O(new T.MeshBasicMaterial({ map: tex }));
    const fg = O(new T.PlaneGeometry(TW + 1.8, 1.15));
    const f1 = mesh(fg, fm, x - .27, 4.5, z); f1.rotation.y = -Math.PI / 2;
    const f2 = mesh(fg, fm, x + .27, 4.5, z); f2.rotation.y = Math.PI / 2;
  }
  // 부스트 발판 (노란 화살표) + 따라잡기 발판(초록, 카트마다 하나씩 숨겨 둠)
  function chevTex(bg, fg) { return cTex(128, 192, g => { g.fillStyle = bg; g.fillRect(0, 0, 128, 192); g.fillStyle = fg; for (const y of [20, 80, 140]) { g.beginPath(); g.moveTo(14, y + 40); g.lineTo(64, y); g.lineTo(114, y + 40); g.lineTo(114, y + 58); g.lineTo(64, y + 18); g.lineTo(14, y + 58); g.fill(); } }); }
  const chevM = O(new T.MeshBasicMaterial({ map: chevTex('#FFC23C', '#FFF3D1') }));
  const padM = O(new T.MeshBasicMaterial({ map: chevTex('#22C39C', '#E3FFF6') }));
  const padG = O(new T.PlaneGeometry(1.7, 2.5));
  for (const [s, o] of [[4, -1.3], [L + Math.PI * R + 8, 1.3], [L + Math.PI * R * .5, 0], [2 * L + Math.PI * R + 10, -1]]) { const q = posAt(s, o), m = mesh(padG, chevM, q.x, .05, q.z); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(q.dx, q.dz) + Math.PI; }

  /* ================= 꾸미기 (인스턴스) ================= */
  let crowdIM = null, crowdBase = [];
  {
    const trunks = [], blobs = [], bushes = [], flowers = [], tires = [], cones = [], hills = [], clouds = [], crowd = [], heads = [], flags = [], seats = [];
    const tree = (x, z, s = 1, c = '#7CCB6B') => {
      trunks.push({ p: [x, .5 * s, z], s: [s, s, s], c: '#C69472' });
      blobs.push({ p: [x, 1.55 * s, z], s: [1.05 * s, 1.15 * s, 1.05 * s], c });
      blobs.push({ p: [x + .35 * s, 2.15 * s, z + .1 * s], s: .6 * s, c: lighter(c, .2) });
    };
    [[-8, 0, 1.3], [-3, -1.5, 1], [2, 1.2, 1.15], [7, -.5, 1.25], [11.5, .6, .9]].forEach(([x, z, s], i) => tree(x, z, s, i % 2 ? '#7CCB6B' : '#6FC08A'));
    for (const [x, z, s] of [[-36, 6, 1.5], [-34, -6, 1.3], [-30, 15, 1.2], [36, 4, 1.5], [33, -8, 1.3], [30, 16, 1.2], [-20, 19, 1.1], [22, 20, 1.15], [0, 21, 1.2], [-10, 22, 1], [-42, -14, 1.4], [44, -14, 1.3], [12, 23, 1.1]]) tree(x, z, s);
    const bush = (x, z, s = 1) => { for (const [dx, dy, r] of [[0, 0, .7], [.6, -.1, .5], [-.55, -.1, .5]]) bushes.push({ p: [x + dx * s, (.35 + dy) * s, z], s: r * s, c: '#8ED67A' }); };
    [[-11, 1.8], [4.5, -2.2], [-5.5, 2.2], [9, 2]].forEach(([x, z]) => bush(x, z, .9));
    [[-24, 16], [18, 17], [-38, 0], [40, -2]].forEach(([x, z]) => bush(x, z, 1.2));
    for (let i = 0; i < 46; i++) flowers.push({ p: [-13 + Math.random() * 26, .12, -3 + Math.random() * 6], s: .16, c: ['#FF9CBB', '#FFD85A', '#ffffff', '#A99BFF'][i % 4] });
    const tire = (x, z) => { for (let i = 0; i < 3; i++) tires.push({ p: [x, .2 + i * .36, z], r: [Math.PI / 2, 0, 0], c: i === 1 ? '#FF6286' : '#4a3f52' }); };
    [[L / 2 + R + TW / 2 + 2.8, -2], [L / 2 + R + TW / 2 + 2.6, 1.6], [-L / 2 - R - TW / 2 - 2.8, 3], [-L / 2 - R - TW / 2 - 2.7, -1]].forEach(([x, z]) => tire(x, z));
    for (const s of [L + 4, L + 10, L + Math.PI * R + 3, 2 * L + Math.PI * R + 6]) { const q = posAt(s, TW / 2 + 2.2); cones.push({ p: [q.x, .4, q.z], c: '#FFA53D' }); }
    for (const [x, z, sx, sy, c] of [[-120, -130, 80, 22, '#A6DE9A'], [-30, -150, 90, 28, '#B4E6A6'], [70, -140, 80, 24, '#9FD993'], [150, -120, 70, 20, '#B4E6A6'], [-190, -100, 70, 20, '#A6DE9A']]) hills.push({ p: [x, -2, z], s: [sx, sy, 24], c });
    const cloud = (x, y, z, s) => { for (const [dx, dy, r] of [[0, 0, 1], [1.1, -.2, .75], [-1.1, -.25, .7], [.5, .45, .7], [-.45, .4, .6]]) clouds.push({ p: [x + dx * s * 2.2, y + dy * s * 1.6, z], s: r * s * 1.8 }); };
    [[-80, 40, -170, 4], [10, 48, -190, 4.6], [90, 36, -160, 3.6], [-20, 30, -130, 2.8], [150, 44, -175, 3.8]].forEach(a => cloud(...a));
    // 관중석 (뒤 직선 너머) + 동글 관중 + 깃발 줄
    const z0 = -R - TW / 2 - 3.4, cols = ['#FF9CBB', '#FFB35C', '#FFD85A', '#8EDB75', '#5FD3BE', '#72B8FF', '#A99BFF', '#fff3e0'];
    for (let r = 0; r < 4; r++) seats.push({ p: [0, .35 + r * .7, z0 - r * 1.3], c: ['#E9DDF7', '#F3E8FF', '#E9DDF7', '#F3E8FF'][r] });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 28; i++) { const x = -15.5 + i * 1.1 + (r % 2) * .5, y = 1.1 + r * .7, z = z0 - r * 1.3; crowd.push({ p: [x, y, z], s: .36, c: cols[(i * 3 + r * 5) % cols.length] }); heads.push({ p: [x - .2, y + .32, z], s: .13, c: cols[(i * 7 + r) % cols.length] }); }
    const fl = ['#FF6286', '#FFC23C', '#4FA3FF', '#22C39C', '#A98BFF'];
    for (let i = 0; i < 26; i++) flags.push({ p: [-16.5 + i * 1.3, 4.3 - Math.sin(i / 25 * Math.PI) * .5, z0 - 4.6], r: [Math.PI, 0, 0], c: fl[i % 5] });
    inst(k.cyl(.18, .24, 1), trunks, { cast: true });
    inst(k.sph(16), blobs, { cast: true });
    inst(k.sph(12), bushes, { cast: true });
    inst(k.sph(8), flowers, { outline: false, receive: false });
    inst(k.torus(.42, .2), tires, { cast: true });
    inst(k.cone(.3, .8, 16), cones, { cast: true });
    inst(k.sph(20), hills, { receive: false });
    inst(k.sph(14), clouds, { m: O(new T.MeshBasicMaterial({ color: 0xffffff, fog: false })), outline: false, receive: false });
    inst(rbox(31, .7, 1.4, .1), seats, { cast: true });
    crowdIM = inst(k.sph(12), crowd);
    crowdBase = crowd.map(c => c.p[1]);
    inst(k.sph(8), heads, { outline: false });
    inst(k.cone(.28, .55, 3), flags);
  }

  /* ================= 카트 ================= */
  const kartMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: k.grad }));
  const flameO = O(new T.MeshBasicMaterial({ color: 0xFF8A3D })), flameY = O(new T.MeshBasicMaterial({ color: 0xFFE27A }));
  const lineM = O(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false }));
  const blobTex = cTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(70,40,90,.5)'); gr.addColorStop(.6, 'rgba(70,40,90,.28)'); gr.addColorStop(1, 'rgba(70,40,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const blobM = O(new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const blobG = O(new T.PlaneGeometry(2.6, 3.6));
  const starM = tm('#FFC93C');
  const discG = O(new T.CircleGeometry(.3, 24));
  function numTex(n, color) { return cTex(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = color; g.stroke(); g.fillStyle = '#3A3046'; g.font = `${n > 9 ? 60 : 72}px Ssurround, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70); }); }

  const karts = new Map(); let order = 0;
  const usedColor = new Map();
  function pickColor(avatar) {
    // 캐릭터 색과 비슷한 카트 색 (안 겹치게)
    let best = 0, bd = 1e9; const ac = new T.Color(/^#[0-9a-f]{6}$/i.test(avatar?.color || '') ? avatar.color : '#FF6286'), hsl = {}; ac.getHSL(hsl);
    KC.forEach((c, i) => { const h2 = {}; new T.Color(c).getHSL(h2); let dh = Math.abs(h2.h - hsl.h); dh = Math.min(dh, 1 - dh); const d = dh + (usedColor.get(i) || 0) * .35; if (d < bd) { bd = d; best = i; } });
    usedColor.set(best, (usedColor.get(best) || 0) + 1); return best;
  }
  function buildKart(d) {
    const idx = order++;
    const ci = pickColor(d.avatar), color = KC[ci];
    const kt = { pid: d.pid, data: d, idx, ci, color, dist: 0, u: -2 - idx * 1.2, lane: LANES[idx % 3], yaw: 0, rank: idx + 1, prevRank: null, ph: Math.random() * 6, puffT: rnd(.2, 1.5), fx: null };
    const rootG = new T.Group(); scene.add(rootG); kt.root = rootG;
    const body = new T.Group(); rootG.add(body); kt.body = body;
    const bm = new T.Mesh(kartBodyGeo(color), kartMat); body.add(bm);
    kt.axF = new T.Mesh(axleGeo(color, .34), kartMat); kt.axF.position.set(0, .34, .82); body.add(kt.axF);
    kt.axB = new T.Mesh(axleGeo(color, .4), kartMat); kt.axB.position.set(0, .4, -.86); body.add(kt.axB);
    const disc = new T.Mesh(discG, O(new T.MeshBasicMaterial({ map: numTex(idx + 1, color) }))); disc.position.set(0, .72, 1.25); disc.rotation.x = -Math.PI / 2 + .25; disc.userData.noOutline = true; body.add(disc);
    k.toonify(body, { min: .1 });   // 카트 몸통·바퀴 외곽선
    // 효과 (숨김): 불꽃 · 속도선 · 별
    const fl = new T.Group(); fl.visible = false; body.add(fl); kt.flames = fl;
    for (const x of [-.32, .32]) { const a = new T.Mesh(k.cone(.26, 1.3, 12), flameO); a.position.set(x, .55, -2.05); a.rotation.x = -Math.PI / 2; fl.add(a); const b = new T.Mesh(k.cone(.15, .8, 10), flameY); b.position.set(x, .55, -1.8); b.rotation.x = -Math.PI / 2; fl.add(b); }
    const ln = new T.Mesh(linesGeo(), lineM); ln.visible = false; body.add(ln); kt.lines = ln;
    const st = new T.Group(); st.visible = false; st.position.y = 2.55; rootG.add(st); kt.stars = st;
    for (let j = 0; j < 4; j++) { const s = new T.Mesh(k.star(.22, .1, .08), starM); s.position.set(Math.cos(j * 1.57) * .8, 0, Math.sin(j * 1.57) * .8); s.userData.noOutline = true; st.add(s); }
    const blob = new T.Mesh(blobG, blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = .045; blob.renderOrder = 1; rootG.add(blob);
    // 따라잡기 발판 (공개 때 출발 자리에서 반짝)
    const pad = new T.Mesh(padG, padM); pad.rotation.x = -Math.PI / 2; pad.position.y = .06; pad.visible = false; scene.add(pad); kt.pad = pad;
    // 캐릭터
    const av = buildAvatar(T, d.avatar || {});
    av.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    av.group.scale.setScalar(.82); av.group.position.set(0, .62, -.15); body.add(av.group); kt.av = av;
    kt.topY = .62 + (av.height || 1.4) * .82 + .15;
    // 이름표
    kt.anchor = document.createElement('div'); kt.anchor.className = 'rc-a';
    kt.tag = document.createElement('div'); kt.tag.className = 'rc-tag'; kt.tag.style.setProperty('--c', color);
    kt.tag.innerHTML = `<i>${icon('check', '', 3)}</i><b>${kt.rank}</b><span></span>`; kt.anchor.appendChild(kt.tag); ov.appendChild(kt.anchor);
    karts.set(d.pid, kt); updTag(kt);
    return kt;
  }
  function updTag(kt) {
    kt.tag.querySelector('span').textContent = kt.data.name || '';
    kt.tag.querySelector('b').textContent = kt.rank;
    kt.tag.classList.toggle('p1', kt.rank === 1 && kt.dist > 0);
    kt.tag.classList.toggle('off', kt.data.online === false);
  }
  function removeKart(kt) {
    try { kt.av.dispose(); } catch (e) { }
    kt.root.removeFromParent(); kt.pad.removeFromParent(); kt.anchor.remove();
    usedColor.set(kt.ci, Math.max(0, (usedColor.get(kt.ci) || 1) - 1));
    karts.delete(kt.pid);
  }

  /* ================= 연기 (카메라와 상관없는 세계 좌표 파티클 한 묶음) ================= */
  const puffMax = 160;
  const puffIM = new T.InstancedMesh(k.sph(8), O(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false })), puffMax); puffIM.frustumCulled = false; scene.add(puffIM);
  const puffs = Array.from({ length: puffMax }, () => ({ life: 0, max: 1, s: 1, p: new T.Vector3(), v: new T.Vector3() }));
  let puffHead = 0;
  { const z = new T.Object3D(); z.scale.setScalar(0); z.updateMatrix(); for (let i = 0; i < puffMax; i++) puffIM.setMatrixAt(i, z.matrix); }
  function puff(x, y, z, s, vx, vy, vz, life) { const q = puffs[puffHead]; puffHead = (puffHead + 1) % puffMax; q.p.set(x, y, z); q.v.set(vx, vy, vz); q.s = s; q.life = q.max = life; }
  const _o = new T.Object3D(); let puffDirty = false;
  function tickPuffs(dt) {
    let any = false;
    for (let i = 0; i < puffMax; i++) { const q = puffs[i]; if (q.life <= 0) continue; any = true; q.life -= dt; q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - dt * 2.5);
      const a = Math.max(0, q.life / q.max); _o.position.copy(q.p); _o.scale.setScalar(q.life > 0 ? q.s * (1.4 - a * .6) * Math.min(1, a * 3) : 0); _o.updateMatrix(); puffIM.setMatrixAt(i, _o.matrix); }
    if (any || puffDirty) { puffIM.instanceMatrix.needsUpdate = true; puffDirty = any; }
  }

  /* ================= 자리 (거리 → 트랙 위치) ================= */
  let lapLen = 40, laps = 3;
  const uOf = dist => dist / Math.max(1, lapLen) * P;
  // 멀리 간 순서대로 차선 3개를 돌아가며, 같은 차선은 앞뒤 GAP 이상 (같은 거리면 엇갈린 출발 그리드처럼)
  function arrange(getDist) {
    const list = [...karts.values()].map(kt => ({ kt, d: getDist(kt) })).sort((a, b) => b.d - a.d || a.kt.idx - b.kt.idx);
    const last = [Infinity, Infinity, Infinity], out = new Map();
    list.forEach((e, i) => { const li = i % 3; let u = uOf(e.d) - 1.6 - li * .9; u = Math.min(u, last[li] - GAP); last[li] = u; out.set(e.kt.pid, { u, lane: LANES[li], i }); });
    return out;
  }
  function snapTo(map) { map.forEach((t, pid) => { const kt = karts.get(pid); if (kt) { kt.u = t.u; kt.lane = t.lane; kt.drive = null; place(kt, 0); } }); }
  function place(kt, dt) {
    const p = posAt(SF + kt.u, kt.lane);
    const px = kt.root.position.x, pz = kt.root.position.z;
    kt.root.position.set(p.x, 0, p.z);
    let yaw = Math.atan2(p.dx, p.dz);
    if (kt.drive && dt > 0) { const mx = p.x - px, mz = p.z - pz; if (mx * mx + mz * mz > 1e-6) yaw = Math.atan2(mx, mz); }
    let dy = yaw - kt.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); kt.yaw = dt > 0 ? kt.yaw + dy * Math.min(1, dt * 10) : yaw;
    kt.root.rotation.y = kt.yaw;
  }

  /* ================= 카메라 ================= */
  const camS = { pos: new T.Vector3(0, 30, 60), look: new T.Vector3(), band: { ...BANDS.full }, fov: 36 };
  let camFrom = null, camGoal = null, camT = 0, camD = 0;
  const snapCam = () => ({ pos: camS.pos.clone(), look: camS.look.clone(), band: { ...camS.band }, fov: camS.fov });
  function camTo(goal, d = 1) { camFrom = snapCam(); camGoal = goal; camT = 0; camD = d; }
  function applyCam() {
    const b = camS.band; cam.fov = camS.fov; cam.aspect = b.w / b.h;
    cam.setViewOffset(b.w, b.h, -b.x, -b.y, FW, FH); cam.updateProjectionMatrix();
    cam.position.copy(camS.pos); cam.lookAt(camS.look);
  }
  function updCam(dt) {
    if (!camGoal) return;
    const g = typeof camGoal === 'function' ? camGoal() : camGoal;
    if (camFrom && camT < camD) {
      camT += dt; const e = ease2(Math.min(1, camT / camD));
      camS.pos.lerpVectors(camFrom.pos, g.pos, e); camS.look.lerpVectors(camFrom.look, g.look, e); camS.fov = camFrom.fov + (g.fov - camFrom.fov) * e;
      for (const kk of ['x', 'y', 'w', 'h']) camS.band[kk] = camFrom.band[kk] + (g.band[kk] - camFrom.band[kk]) * e;
    } else { camS.pos.copy(g.pos); camS.look.copy(g.look); camS.fov = g.fov; Object.assign(camS.band, g.band); camFrom = null; }
    applyCam();
  }
  // 점들을 화면 칸(band)에 맞추는 카메라 (방향 dir 고정, 거리·과녁만 찾음)
  const _f = new T.Vector3(), _r = new T.Vector3(), _u = new T.Vector3(), _v = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function fit(points, dir, band, fov = 34, mx = .9, my = .84) {
    const aspect = band.w / band.h, tv = Math.tan(fov / 2 * Math.PI / 180), th = tv * aspect;
    const bb = new T.Box3().setFromPoints(points), t = bb.getCenter(new T.Vector3()); t.y = Math.min(t.y, 1.2);
    let D = Math.max(12, bb.getSize(_v).length() * 1.1);
    _f.copy(dir).negate().normalize(); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f).normalize();
    for (let it = 0; it < 12; it++) {
      const c = t.clone().addScaledVector(dir, D);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of points) { _v.subVectors(p, c); const z = Math.max(.5, _v.dot(_f)); const x = _v.dot(_r) / (z * th), y = _v.dot(_u) / (z * tv); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = Math.max((x1 - x0) / 2 / mx, (y1 - y0) / 2 / my);
      t.addScaledVector(_r, cx * D * th).addScaledVector(_u, cy * D * tv);
      D = clamp(D * Math.pow(s, it < 6 ? .8 : 1), 7, 190);
    }
    return { pos: t.clone().addScaledVector(dir, D), look: t, band: { ...band }, fov };
  }
  const dirOf = (az, el) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  function spreadOf(us) {   // 트랙 위에 퍼진 길이 (둥근 고리에서 가장 큰 빈칸 빼고)
    if (us.length < 2) return 0;
    const a = us.map(u => ((u % P) + P) % P).sort((x, y) => x - y); let gap = P - a[a.length - 1] + a[0];
    for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]);
    return P - gap;
  }
  // 전체 카트가 보이는 넓은 카메라. tl: [{u, lane}] (여러 묶음이면 모두 포함)
  function wideGoal(tl, bandName) {
    const band = BANDS[bandName];
    const pts = [];
    for (const t of tl) { const p = posAt(SF + t.u, t.lane); pts.push(new T.Vector3(p.x - p.dx * 1.6, 0, p.z - p.dz * 1.6), new T.Vector3(p.x + p.dx * 1.8, 0, p.z + p.dz * 1.8), new T.Vector3(p.x, 3.3, p.z)); }
    if (!pts.length) pts.push(new T.Vector3(posAt(SF).x, 0, R));
    const spread = spreadOf(tl.map(t => SF + t.u));
    overview = spread > P * .48;
    if (overview) {
      const X = L / 2 + R + TW / 2 + .6, Z = R + TW / 2 + .6;
      for (const [x, z] of [[-X, -Z], [X, -Z], [-X, Z], [X, Z], [0, -Z - 3]]) pts.push(new T.Vector3(x, 0, z));
      return fit(pts, dirOf(0, .98), band, 34, .94, .9);
    }
    const c = new T.Box3().setFromPoints(pts).getCenter(new T.Vector3());
    // 너무 가까이 붙지 않게 최소 넓이 (출발선에 다 모여 있을 때 카트가 화면을 덮지 않게)
    const hx = bandName === 'q' ? 15 : 11, hz = bandName === 'q' ? 8 : 6;
    for (const [x, z] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) pts.push(new T.Vector3(c.x + x, 0, c.z + z));
    const back = clamp((R - c.z) / (2 * R), 0, 1);
    return fit(pts, dirOf(clamp(c.x / 34, -.55, .55), .44 + .36 * back), band, 34);
  }
  let overview = false;
  const curTL = () => [...karts.values()].map(kt => ({ u: kt.u, lane: kt.lane }));
  function gridGoal(dolly = 0) {
    const a = posAt(SF + 7 + dolly, 8.6), b = posAt(SF - 8, -.6);
    return { pos: new T.Vector3(a.x, 3.4 + dolly * .3, a.z), look: new T.Vector3(b.x, .8, b.z), band: { ...BANDS.full }, fov: 42 };
  }
  // 주인공 카메라: 카트 앞 3/4 낮은 자리에서 따라감. 옆 차선에 친구가 붙어 있으면 반대쪽에서 (가리지 않게)
  function heroGoal(kt) {
    const end = o => (o.drive ? { u: o.drive.u1, l: o.drive.l1 } : { u: o.u, l: o.lane }), me = end(kt);
    const near = sd => [...karts.values()].filter(o => { if (o === kt) return false; const e = end(o); return Math.abs(e.u - me.u) < 4.5 && (e.l - me.l) * sd > .5; }).length;
    const side = near(1) > near(-1) ? -1 : 1, blocked = near(side) > 0;   // 양쪽 다 막히면 조금 높이서 내려다보기
    return () => {
      const p = posAt(SF + kt.u, kt.lane), rx = -p.dz, rz = p.dx;
      const ro = side * clamp(side > 0 ? 4.4 - kt.lane : 4.4 + kt.lane, 2.6, 5.4) * (blocked ? .8 : 1);
      return { pos: new T.Vector3(p.x + p.dx * 4.4 + rx * ro, blocked ? 3.2 : 2.3, p.z + p.dz * 4.4 + rz * ro), look: new T.Vector3(p.x - p.dx * .4, 1.0, p.z - p.dz * .4), band: { ...BANDS.full }, fov: 46 };
    };
  }

  /* ================= 화면 위 글씨 (이름표·스티커·순위판) ================= */
  const rankEl = document.createElement('div'); rankEl.className = 'rc-rank off'; rankEl.style.top = '476px'; ov.appendChild(rankEl);
  const speedEl = document.createElement('div'); speedEl.className = 'rc-speed'; ov.appendChild(speedEl);
  const heroEl = document.createElement('div'); heroEl.className = 'rc-hero'; ov.appendChild(heroEl);
  const finalEl = document.createElement('div'); finalEl.className = 'rc-final'; ov.appendChild(finalEl);
  let rankTop = 476, rankRows = new Map(), shownLap = 0, finalShown = false, goalShown = false;
  function renderRank({ deltas = null, hi = null } = {}) {
    const list = [...karts.values()].sort((a, b) => a.rank - b.rank || b.dist - a.dist || a.idx - b.idx);
    const avail = 1056 - rankTop - 74 - 26;
    const n = list.length;
    let rh = 44, show = n;
    if (n * rh > avail) { rh = Math.max(34, Math.floor(avail / n)); if (n * rh > avail) show = Math.max(3, Math.floor(avail / rh) - 1); }
    rankEl.classList.toggle('compact', rh < 40);
    const lap = curLap();
    if (!rankEl._built) {
      rankEl.innerHTML = `<div class="rk-h"><span class="rk-t">${icon('flag')}순위</span><span class="rk-lap"><small>바퀴</small><b>1</b><i>/ ${laps}</i></span></div><div class="rk-list"></div><div class="rk-more"></div>`;
      rankEl._built = true;
    }
    const lapEl = rankEl.querySelector('.rk-lap');
    const done = leaderDist() >= laps * lapLen && leaderDist() > 0;
    lapEl.querySelector('b').textContent = done ? '골인' : String(lap);
    lapEl.querySelector('i').textContent = done ? '' : `/ ${laps}`;
    lapEl.querySelector('small').textContent = done ? '' : '바퀴';
    lapEl.classList.toggle('final', lap >= laps && !done); lapEl.classList.toggle('done', done);
    const box = rankEl.querySelector('.rk-list'); box.style.height = Math.min(n, show) * rh + 'px';
    const seen = new Set();
    list.forEach((kt, i) => {
      seen.add(kt.pid);
      let row = rankRows.get(kt.pid);
      if (!row) { row = document.createElement('div'); row.className = 'rk-row'; row.innerHTML = `<span class="n"></span>${avatarHtml(kt.data, 30)}<b></b><em></em><span class="m"></span>`; box.appendChild(row); rankRows.set(kt.pid, row); row.style.transform = `translateY(${i * rh}px)`; }
      row.style.setProperty('--rh', rh + 'px');
      row.style.transform = `translateY(${i * rh}px)`;
      row.style.visibility = i < show ? '' : 'hidden';
      row.querySelector('.n').textContent = kt.rank;
      row.querySelector('b').textContent = kt.data.name || '';
      row.querySelector('.m').textContent = `${Math.round(kt.dist)}m`;
      row.classList.toggle('p1', kt.rank === 1); row.classList.toggle('off', kt.data.online === false); row.classList.toggle('hi', hi === kt.pid);
      const em = row.querySelector('em'), dd = deltas ? deltas.get(kt.pid) : 0;
      em.className = dd > 0 ? 'up' : dd < 0 ? 'dn' : ''; em.textContent = dd > 0 ? `▲${dd}` : dd < 0 ? `▼${-dd}` : '';
    });
    rankRows.forEach((row, pid) => { if (!seen.has(pid)) { row.remove(); rankRows.delete(pid); } });
    rankEl.querySelector('.rk-more').textContent = show < n ? `외 ${n - show}명` : '';
    rankEl.querySelector('.rk-more').style.display = show < n ? '' : 'none';
  }
  function setRankTop(y) { rankTop = y; rankEl.style.top = y + 'px'; renderRank({ deltas: lastDeltas }); }
  const leaderDist = () => Math.max(0, ...[...karts.values()].map(kt => kt.dist));
  const curLap = () => Math.min(laps, Math.floor(leaderDist() / Math.max(1, lapLen)) + 1);
  let lastDeltas = null;
  function sticker(kt, cls, html, ms = 2600) {
    const d = document.createElement('div'); d.className = 'rc-stk ' + cls; d.innerHTML = html; d.style.setProperty('--ms', ms + 'ms');
    kt.anchor.appendChild(d); setTimeout(() => d.remove(), ms + 50); return d;
  }
  function zz(kt, on) {
    if (on && !kt.zz) { kt.zz = document.createElement('div'); kt.zz.className = 'rc-zz'; kt.zz.innerHTML = '<b>Z</b><b>z</b><b>z</b>'; kt.anchor.appendChild(kt.zz); }
    if (!on && kt.zz) { kt.zz.remove(); kt.zz = null; }
  }
  function clearStickers() { karts.forEach(kt => { kt.anchor.querySelectorAll('.rc-stk').forEach(x => x.remove()); zz(kt, false); }); }

  /* ================= 상태·연출 ================= */
  let phase = 'idle', fps = 30, seq = null, heroKt = null;
  const timers = [];
  const later = (ms, f) => { const h = setTimeout(() => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); if (!disposed) f(); }, ms); timers.push(h); };
  function cancelSeq() {
    timers.splice(0).forEach(clearTimeout);
    if (seq) { const s = seq; seq = null; s.resolve?.(); }
    heroKt = null; ov.classList.remove('hero'); document.body.classList.remove('race-hero'); finalEl.classList.remove('on');
    karts.forEach(kt => { if (kt.drive) { kt.u = kt.drive.u1; kt.lane = kt.drive.l1; kt.drive = null; place(kt, 0); } kt.fx = null; kt.flames.visible = false; kt.lines.visible = false; kt.stars.visible = false; kt.pad.visible = false; kt.spinT = 1; kt.body.rotation.set(0, 0, 0); kt.anchor.classList.remove('hero'); });
    applyPend();
  }
  function moods(m) { karts.forEach(kt => { try { kt.av.setMood(m); } catch (e) { } }); }

  // 정답 공개: 결과 → 이전 자리에서 새 자리로 달리기 + 스티커 + 주인공 카메라
  // 새 등수·거리(pend)는 도착할 때 이름표·순위판에 반영한다
  function applyPend() { karts.forEach(kt => { if (kt.pend) { Object.assign(kt, kt.pend); kt.pend = null; updTag(kt); } }); }
  function reveal(r) {
    cancelSeq(); clearStickers();
    if (r.race?.lapLen) { lapLen = r.race.lapLen; laps = r.race.laps || laps; }
    const res = new Map((r.results || []).map(x => [x.pid, x]));
    const rk = new Map((r.ranking || []).map(x => [x.pid, x]));
    const prevLap = curLap(), prevLeaderD = leaderDist();
    karts.forEach(kt => {
      const p = rk.get(kt.pid), x = res.get(kt.pid);
      if (p) kt.pend = { prevRank: p.prevRank ?? kt.rank, rank: p.rank ?? kt.rank, dist: p.score ?? kt.dist };
      else if (x?.race) kt.pend = { prevRank: kt.rank, rank: kt.rank, dist: kt.dist + (x.race.d || 0) };
      if (p?.name) kt.data = { ...kt.data, name: p.name };
    });
    const nd = kt => (kt.pend ? kt.pend.dist : kt.dist), nr = kt => (kt.pend ? kt.pend.rank : kt.rank), pr = kt => (kt.pend ? kt.pend.prevRank : kt.rank);
    const tgt = arrange(nd);
    const ms = DRIVE_MS, t0 = performance.now() + DRIVE_AT * 1000;
    const all = [], ends = [];
    karts.forEach(kt => {
      const t = tgt.get(kt.pid); if (!t) return;
      kt.drive = { u0: kt.u, u1: t.u, l0: kt.lane, l1: t.lane, t0, ms };
      all.push({ u: kt.u, lane: kt.lane }, { u: t.u, lane: t.lane }); ends.push({ u: t.u, lane: t.lane });
      for (let f = .25; f < 1; f += .25) all.push({ u: kt.u + (t.u - kt.u) * f, lane: t.lane });
      const x = res.get(kt.pid), st = x?.race || {};
      kt.fx = { boost: !!st.boost, pad: !!st.pad, spin: !!st.spin, idle: !!st.idle, ok: !!x?.ok, d: st.d || 0, streak: x?.streak || 0 };
    });
    // 스티커·표정 (곧바로)
    let nBoost = 0, nSpin = 0, nPad = 0;
    karts.forEach(kt => {
      const f = kt.fx; if (!f) return;
      if (f.boost) { nBoost++; sticker(kt, 'boost', `${icon('flame')}${f.streak >= 3 ? f.streak : 3}연속 부스트!`, 3200); }
      if (f.pad) { nPad++; sticker(kt, 'pad', `${icon('arrow-big-up')}따라잡기 부스트!`, 3000); const p = posAt(SF + kt.u, kt.lane); kt.pad.position.set(p.x, .06, p.z); kt.pad.rotation.z = Math.atan2(p.dx, p.dz) + Math.PI; kt.pad.visible = true; kt.padT = 0; }
      if (f.spin) { nSpin++; later(150 + Math.random() * 200, () => { kt.spinT = 0; kt.stars.visible = true; kt.starsUntil = clock + 2.4; sticker(kt, 'spin', '빙글~', 2400); }); }
      if (f.idle) { sticker(kt, 'idle', 'Zz', 2600); zz(kt, true); }
      try { kt.av.setMood(f.boost || f.pad ? 'wow' : f.ok ? 'happy' : f.spin ? 'sad' : f.idle ? 'sleep' : 'idle'); } catch (e) { }
    });
    if (nBoost) sfx('item'); else if (nPad) sfx('whoosh');
    if (nSpin) later(260, () => sfx('pop'));
    // 넓은 카메라 (출발 자리 + 지나갈 길 + 도착 자리)
    camTo(wideGoal(all.length ? all : curTL(), 'drive'), .55);
    phase = 'reveal'; fps = 60; setRankTop(40); rankEl.classList.remove('off');
    // 주인공 고르기: 부스트 → 새 1등 → 가장 많이 추월
    const ks = [...karts.values()], moved = kt => kt.fx?.d > 0;
    const boosts = ks.filter(kt => kt.fx?.boost && moved(kt)).sort((a, b) => nr(a) - nr(b));
    const ones = ks.filter(kt => nr(kt) === 1);
    const first = prevLeaderD <= 0;   // 첫 출발: 원래 다 같은 자리라 ▲▼·추월은 없음
    const lead = ones.length === 1 && (pr(ones[0]) > 1 || first) && moved(ones[0]) ? ones[0] : null;
    const jumps = first ? [] : ks.filter(kt => pr(kt) && nr(kt) < pr(kt) && moved(kt)).sort((a, b) => (pr(b) - nr(b)) - (pr(a) - nr(a)) || nr(a) - nr(b));
    let hero = null, hk = '';
    if (boosts[0]) { hero = boosts[0]; hk = 'boost'; } else if (lead) { hero = lead; hk = 'lead'; } else if (jumps[0]) { hero = jumps[0]; hk = 'pass'; }
    const done = new Promise(res2 => { seq = { resolve: res2 }; });
    if (hero) {
      const nm = esc(hero.data.name || '');
      heroEl.className = 'rc-hero ' + (hk === 'boost' ? '' : hk);
      heroEl.innerHTML = hk === 'boost' ? `${icon('flame')}${hero.fx.streak >= 3 ? hero.fx.streak : 3}연속 부스트!<small>${nm}</small>` : hk === 'lead' ? `${icon('crown')}${first ? '첫 1등!' : '1등으로 쑥!'}<small>${nm}</small>` : `${icon('arrow-big-up')}추월! ▲${pr(hero) - nr(hero)}<small>${nm}</small>`;
      later(HERO_IN * 1000, () => {
        heroKt = hero; hero.anchor.classList.add('hero'); ov.classList.add('hero'); document.body.classList.add('race-hero');
        camTo(heroGoal(hero), .55); sfx('whoosh');
      });
      later(HERO_OUT * 1000, () => {
        ov.classList.remove('hero'); document.body.classList.remove('race-hero'); hero.anchor.classList.remove('hero'); heroKt = null;
        camTo(wideGoal(ends, 'drive'), .8);
      });
    }
    // 도착: 추월 스티커 + 순위판 + 바퀴 (+ 마지막 바퀴 / 골인 띠)
    const arrive = DRIVE_AT * 1000 + ms + 60;
    const newLead = Math.max(0, ...ks.map(nd));
    const lapNow = Math.min(laps, Math.floor(newLead / Math.max(1, lapLen)) + 1);
    const goal = newLead >= laps * lapLen && prevLeaderD < laps * lapLen && !goalShown;
    const fin = !goal && lapNow >= laps && prevLap < laps && !finalShown;
    later(arrive, () => {
      const deltas = new Map(); if (!first) karts.forEach(kt => { if (kt.pend && kt.pend.prevRank) deltas.set(kt.pid, kt.pend.prevRank - kt.pend.rank); });
      const passers = first ? [] : ks.filter(kt => kt.pend && kt.pend.rank < kt.pend.prevRank && moved(kt)).sort((a, b) => (b.pend.prevRank - b.pend.rank) - (a.pend.prevRank - a.pend.rank)).slice(0, 4);
      applyPend();
      lastDeltas = deltas;
      passers.forEach((kt, i) => later(i * 160, () => sticker(kt, 'pass', kt.rank === 1 ? `${icon('crown')}1등!` : '추월!', 2400)));
      if (passers.length) sfx('whoosh');
      renderRank({ deltas, hi: hero?.pid });
      if (curLap() > prevLap) { const le = rankEl.querySelector('.rk-lap'); le.classList.remove('bump'); void le.offsetWidth; le.classList.add('bump'); }
      if (goal || fin) {
        if (goal) { goalShown = true; finalShown = true; const w = ks.find(kt => kt.rank === 1); finalEl.innerHTML = `<small>${esc(w?.data.name || '')}</small>골인!`; }
        else { finalShown = true; finalEl.innerHTML = '<small>마지막 바퀴!</small>FINAL LAP!'; }
        later(hero ? 900 : 250, () => { finalEl.classList.add('on'); sfx('fanfare'); later(2000, () => finalEl.classList.remove('on')); });
      }
    });
    const anyMove = ks.some(moved);
    const total = !anyMove ? 2600 : Math.max(arrive + (hero ? 1150 : 700), hero ? HERO_OUT * 1000 + 950 : 0) + (goal || fin ? 2200 : 0);
    later(total, () => { const s = seq; seq = null; s?.resolve?.(); });
    return { ms: total, done };
  }

  // 공개 뒤 (자세한 결과가 보일 때): 카메라를 아래 칸으로, 순위판은 오른쪽 결과 카드 밑
  function after(top) {
    if (seq) cancelSeq();
    phase = 'after'; fps = 30;
    camTo(wideGoal(curTL(), 'q'), .8);
    setRankTop(Math.max(40, Math.min(760, top || 476)));
    rankEl.classList.remove('off');
  }
  function question({ restore = false } = {}) {
    cancelSeq(); clearStickers(); moods('idle');
    karts.forEach(kt => kt.tag.classList.remove('ok'));
    lastDeltas = null;
    phase = 'question'; fps = 30;
    snapTo(arrange(kt => kt.dist));
    camTo(wideGoal(curTL(), 'q'), restore ? 0 : 1.0);
    rankTop = 476; rankEl.style.top = '476px'; rankEl.classList.remove('off'); renderRank();
  }
  function countdown() {
    cancelSeq(); clearStickers(); moods('happy');
    phase = 'countdown'; fps = 30;
    snapTo(arrange(kt => kt.dist));
    const g0 = gridGoal(4);
    camS.pos.copy(g0.pos); camS.look.copy(g0.look); camS.fov = g0.fov; Object.assign(camS.band, g0.band); applyCam();
    camTo(gridGoal(0), 3.2);
    rankEl.classList.add('off'); finalShown = false; goalShown = false;
    renderRank();
  }

  /* ================= 그리기 ================= */
  let baked = false;
  let raf = 0, lastR = 0, clock = 0, active = false, disposed = false, cw = 1, ch = 1, prFactor = 1, frames = [], last60 = 0;
  const v3 = new T.Vector3();
  const qLevels = () => { prFactor = [1, .8, .8, .66, .55][Math.min(4, Q.lv)]; k.outline.visible = Q.lv >= 2 ? false : outlineWas; instOl.visible = k.outline.visible; };
  function resize() {
    cw = container.clientWidth || FW; ch = container.clientHeight || FH;
    const pr = Math.max(.5, Math.min(1.5, window.devicePixelRatio || 1) * prFactor);
    renderer.setPixelRatio(pr); renderer.setSize(cw, ch, false);
  }
  function frame(tnow) {
    raf = 0; if (disposed || !active || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (fps < 60 && tnow - lastR < 1000 / fps - 4) return;
    let dt = lastR ? (tnow - lastR) / 1000 : 1 / 60; lastR = tnow; const rdt = Math.min(dt, .2); dt = Math.min(dt, .1);
    clock += dt;
    try { step(dt, rdt, tnow); } catch (e) { console.error('[race]', e); }
    if (!baked) { baked = true; renderer.shadowMap.needsUpdate = true; }
    try { renderer.render(scene, cam); } catch (e) { console.error('[race render]', e); }
    try { overlay(); } catch (e) { }
    // 느리면 화질 낮추기 (공개 60fps 때는 38fps, 문제 30fps 때는 22fps 를 못 지키면 한 단계씩)
    if (!high) {
      if (frames.fps !== fps) { frames = []; frames.fps = fps; }
      frames.push(rdt);
      if (frames.length >= 24) {
        const avg = frames.reduce((a, b) => a + b) / frames.length; frames = []; frames.fps = fps;
        if (avg > (fps >= 60 ? 1 / 38 : 1 / 22) && Q.lv < 4) { Q.lv++; saveQ(); qLevels(); resize(); console.info('[race] 화질 낮춤', Q.lv, (avg * 1000).toFixed(1) + 'ms'); }
      }
    }
    stats.n++; stats.sum += rdt;
  }
  const stats = { n: 0, sum: 0 };
  function step(dt, rdt, tnow) {
    // 카트를 먼저 옮기고 카메라는 끝에 (주인공 카메라가 한 장면 늦게 따라가지 않게)
    karts.forEach(kt => {
      let du = 0;
      if (kt.drive) {
        const d = kt.drive, q = clamp((tnow - d.t0) / d.ms, 0, 1), e = ease3(q), u = d.u0 + (d.u1 - d.u0) * e;
        du = u - kt.u; kt.u = u; kt.lane = d.l0 + (d.l1 - d.l0) * ease2(q);
        if (q >= 1) { kt.drive = null; kt.u = d.u1; kt.lane = d.l1; }
      }
      place(kt, dt);
      const speed = Math.abs(du) / Math.max(1e-3, rdt);
      kt.axF.rotation.x += du / .34; kt.axB.rotation.x += du / .4;
      const f = kt.fx, boosting = !!(f && (f.boost || f.pad) && speed > .8);
      kt.flames.visible = boosting; kt.lines.visible = boosting && speed > 3;
      if (boosting) { const fl = 1 + Math.sin(clock * 40 + kt.ph) * .15; kt.flames.scale.set(1, 1, fl * (f.boost ? 1.25 : 1)); }
      // 흔들흔들 (엔진) + 달릴 때 통통
      let y = Math.sin(clock * 9 + kt.ph) * .022 + (speed > .5 ? Math.abs(Math.sin(clock * 18 + kt.ph)) * .05 : 0);
      if (kt.spinT < 1) { kt.spinT = Math.min(1, kt.spinT + dt / .9); const e = ease2(kt.spinT); kt.body.rotation.y = e * Math.PI * 2; y += Math.sin(kt.spinT * Math.PI) * .45; kt.body.rotation.z = Math.sin(kt.spinT * Math.PI * 2) * .12; }
      kt.body.position.y = y;
      if (kt.stars.visible) { kt.stars.rotation.y += dt * 4; if (clock > (kt.starsUntil || 0)) kt.stars.visible = false; }
      if (kt.pad.visible) { kt.padT = (kt.padT || 0) + dt; const s = 1 + Math.sin(kt.padT * 14) * .12; kt.pad.scale.set(s, s, 1); if (kt.padT > 2.2) kt.pad.visible = false; }
      // 연기: 달릴 때 먼지, 서 있을 때 배기구 퐁퐁
      const p = kt.root.position, fx = Math.sin(kt.yaw), fz = Math.cos(kt.yaw);
      if (speed > 1.5) { if (Math.random() < rdt * (boosting ? 26 : 14)) puff(p.x - fx * 1.7 + rnd(-.5, .5), .25, p.z - fz * 1.7 + rnd(-.5, .5), rnd(.22, .4), -fx * 1.5, .9, -fz * 1.5, rnd(.45, .7)); }
      else { kt.puffT -= dt; if (kt.puffT < 0) { kt.puffT = rnd(.9, 1.8); const sx = Math.random() < .5 ? -.32 : .32; puff(p.x - fx * 1.55 + fz * sx, .58 + kt.body.position.y, p.z - fz * 1.55 - fx * sx, rnd(.1, .15), -fx * .5, .6, -fz * .5, .9); } }
      // 얼굴은 달리는 쪽과 카메라 사이로
      const tx = cam.position.x - p.x, tz = cam.position.z - p.z, tl = Math.hypot(tx, tz) || 1, w = heroKt === kt ? .8 : .62;
      const ax = fx * (1 - w) + tx / tl * w, az = fz * (1 - w) + tz / tl * w;
      let ay = Math.atan2(ax, az) - kt.yaw - kt.body.rotation.y; ay = Math.atan2(Math.sin(ay), Math.cos(ay));
      let da = ay - kt.av.group.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); kt.av.group.rotation.y += da * Math.min(1, dt * 6);
      kt.av.tick(dt, clock);
    });
    tickPuffs(dt);
    updCam(rdt);
    // 관중: 공개 중에는 들썩들썩
    if (crowdIM && phase === 'reveal') {
      const m = new T.Matrix4(); for (let i = 0; i < crowdBase.length; i++) { crowdIM.getMatrixAt(i, m); m.elements[13] = crowdBase[i] + Math.abs(Math.sin(clock * 9 + i * 1.7)) * .18; crowdIM.setMatrixAt(i, m); }
      crowdIM.instanceMatrix.needsUpdate = true; crowdIM._moved = true;
    } else if (crowdIM && crowdIM._moved) { const m = new T.Matrix4(); for (let i = 0; i < crowdBase.length; i++) { crowdIM.getMatrixAt(i, m); m.elements[13] = crowdBase[i]; crowdIM.setMatrixAt(i, m); } crowdIM.instanceMatrix.needsUpdate = true; crowdIM._moved = false; }
  }
  function project(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * FW, (1 - v3.y) / 2 * FH, v3.z]; }
  function overlay() {
    const n = karts.size;
    const dense = n > 8 || overview, tiny = overview && n > 12 && phase !== 'reveal';
    if (dense !== ov._dense) { ov.classList.toggle('dense', dense); ov._dense = dense; }
    if (tiny !== ov._tiny) { ov.classList.toggle('tiny', tiny); ov._tiny = tiny; }
    karts.forEach(kt => {
      const p = kt.root.position, [x, y, z] = project(p.x, kt.topY + kt.body.position.y, p.z);
      const vis = z < 1 && x > -200 && x < FW + 200 && y > -100 && y < FH + 200;
      const t = vis ? `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)` : 'translate3d(-9999px,0,0)';
      if (t !== kt._t) { kt.anchor.style.transform = t; kt._t = t; }
      kt.sx = x; kt.sy = y;
    });
    if (heroKt) { speedEl.style.setProperty('--cx', ((heroKt.sx / FW + .2) / 1.4 * 100).toFixed(1) + '%'); speedEl.style.setProperty('--cy', ((heroKt.sy / FH + .2) / 1.4 * 100).toFixed(1) + '%'); }
  }
  const onVis = () => { if (!document.hidden && active && !raf && !disposed) { lastR = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(resize); ro.observe(container); window.addEventListener('resize', resize);
  qLevels(); resize();

  // ── 미리 준비: 모든 재질·효과를 한꺼번에 컴파일 + 그림 올리기 + 그림자 한 번 굽기 ──
  let warmP = null;
  function warm(sub) {
    const vis = []; karts.forEach(kt => [kt.flames, kt.lines, kt.stars, kt.pad].forEach(o => { vis.push([o, o.visible]); o.visible = true; }));
    let p = null;
    try { p = renderer.compileAsync ? renderer.compileAsync(sub || scene, cam, scene) : (renderer.compile(sub || scene, cam, scene), null); } catch (e) { console.warn('[race.warm]', e); }
    finally { vis.forEach(([o, v]) => { o.visible = v; }); }
    const seen = new Set(); (sub || scene).traverse(o => { const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => ['map', 'gradientMap'].forEach(kk => { const t = m[kk]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { } } })); });
    return Promise.resolve(p).catch(() => { });
  }

  /* ================= 밖으로 ================= */
  let addQ = [];
  const api = {
    get active() { return active; },
    get phase() { return phase; },
    setInfo(info) { if (info?.lapLen) lapLen = info.lapLen; if (info?.laps) laps = info.laps; },
    // 학생 목록 (들어오고 나감 · 이름·접속 바뀜). 새 카트는 컴파일이 끝날 때까지 숨겨 둔다 (멈칫 없게)
    setPlayers(list = []) {
      const seen = new Set(), fresh = [];
      for (const d of list) {
        if (!d || !d.pid) continue; seen.add(d.pid);
        let kt = karts.get(d.pid);
        if (!kt) { kt = buildKart(d); if (typeof d.score === 'number' && d.score > 0) kt.dist = d.score; fresh.push(kt); }
        else { const ak = a => JSON.stringify(a || {}); if (ak(kt.data.avatar) !== ak(d.avatar)) { const g = kt.av.group, par = g.parent; kt.av.dispose(); const av = buildAvatar(T, d.avatar || {}); av.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); av.group.scale.setScalar(.82); av.group.position.copy(g.position); par.add(av.group); kt.av = av; fresh.push(kt); } kt.data = { ...kt.data, ...d }; updTag(kt); }
      }
      karts.forEach(kt => { if (!seen.has(kt.pid)) removeKart(kt); });
      if (fresh.length) {
        if (phase === 'question' || phase === 'after' || phase === 'countdown') {
          // 게임 중 늦게 온 친구: 그리드 뒤쪽에 숨겨 두었다가 준비되면 쏙
          const t = arrange(kt => kt.dist); fresh.forEach(kt => { const a = t.get(kt.pid); if (a) { kt.u = a.u; kt.lane = a.lane; place(kt, 0); } });
        }
        fresh.forEach(kt => { kt.root.visible = false; kt.anchor.style.display = 'none'; });
        addQ.push(...fresh);
        // 새 카트만 컴파일 (장면의 조명·안개 기준)
        const sub = fresh.map(kt => kt.root);
        const run = async () => {
          for (const o of sub) { o.visible = true; }
          const p = warm(sub.length === 1 ? sub[0] : scene);
          for (const o of sub) { o.visible = false; }
          await p;
          if (disposed) return;
          fresh.forEach(kt => { if (karts.get(kt.pid) === kt) { kt.root.visible = true; kt.anchor.style.display = ''; } });
          addQ = addQ.filter(x => !fresh.includes(x));
        };
        warmP = (warmP || Promise.resolve()).then(run);
      }
      if (phase !== 'idle') renderRank({ deltas: lastDeltas });
    },
    // 대기실에서 미리: 다 만들고 컴파일 (화면에는 아직 안 보임)
    async prepare() { await (warmP || Promise.resolve()); await warm(); if (!disposed && !baked) { baked = true; applyCam(); try { renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); } catch (e) { } } },
    show() {
      if (active || disposed) return;
      active = true; root.style.visibility = '';
      lastR = 0; if (!raf) raf = requestAnimationFrame(frame);
    },
    hide() { active = false; root.style.visibility = 'hidden'; cancelAnimationFrame(raf); raf = 0; cancelSeq(); },
    countdown, question, reveal, after,
    // 새로고침: 점수(거리)로 자리 다시 맞추기
    restore(ranking = [], ph = 'question') {
      const rk = new Map(ranking.map(p => [p.pid, p]));
      karts.forEach(kt => { const p = rk.get(kt.pid); if (p) { kt.dist = p.score || 0; kt.rank = p.rank || kt.rank; kt.prevRank = p.prevRank ?? null; } updTag(kt); });
      const lap = curLap(); finalShown = lap >= laps; goalShown = leaderDist() >= laps * lapLen;
      if (ph === 'countdown') countdown(); else question({ restore: true });
    },
    markAnswered(pid) { const kt = karts.get(pid); if (kt) kt.tag.classList.add('ok'); },
    itemFx(pid, item) { const kt = karts.get(pid); if (!kt) return; sticker(kt, 'item', item === 'double' ? `${icon('multiplier-2x')}더블!` : icon('sparkles'), 1800); },
    screenPos(pid) { const kt = karts.get(pid); if (!kt || kt.sx == null || !active) return null; const s = cw / FW; return { x: kt.sx * s, y: kt.sy * s }; },
    stats() { const r = renderer.info; return { fps: stats.n ? stats.n / stats.sum : 0, frames: stats.n, calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length, q: Q.lv, pr: renderer.getPixelRatio(), karts: karts.size, overview }; },
    resetStats() { stats.n = 0; stats.sum = 0; },
    dispose() {
      if (disposed) return; disposed = true; active = false; cancelSeq(); cancelAnimationFrame(raf);
      ro.disconnect(); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis);
      document.body.classList.remove('race-hero');
      try {
        karts.forEach(kt => { try { kt.av.dispose(); } catch (e) { } });
        own.forEach(o => { try { o.dispose(); } catch (e) { } });
        k.outline.visible = outlineWas;
        renderer.dispose(); renderer.forceContextLoss();
      } catch (e) { }
      root.remove();
    },
    renderer, scene, cam,
  };
  return api;
}
