// hexscene.js — 땅 없애기(hexrun) 공용 3D 장면: 빔(host)과 폰(chase)이 같은 타일·같은 캐릭터·같은 연출을 쓴다. [3D]
// DOM 중 HUD·네트워크는 모른다. 장면(타일·캐릭터·파편·먼지·구름·이름표)과 카메라만 맡는다. 서버 메시지는 호출하는 쪽이 이 API 로 넘긴다.
//
// ───────────────────────── 사용법 ─────────────────────────
//   import { createHexScene } from '/shared/hexscene.js';          // (importmap 의 'three' 필요)
//   const sc = createHexScene(container, { mode: 'host' | 'chase', quality: 0..3, dpr, season, sfx, onEvent, frame, tags, autoQuality, slowmo });
//
// 호출 순서 (새 판 · 새로고침 복원 모두 같다)
//   1) sc.setSeason('winter'|'summer'|'auto')         (생략하면 옵션 season, 기본 'auto' = window.Season 을 1초마다 봄)
//   2) sc.setTiming({ tickMs, stepMs, fallMs })        서버 메시지에 실린 값 그대로 (코드에 숫자를 복제하지 말 것)
//   3) sc.setRoster(roster)                            hexState.roster = [pid…] (번호 i = roster 순서)
//      sc.setPlayers(list)                             [{ pid, name, avatar, online?, out? }] — 캐릭터 생성·갱신(아바타가 바뀌면 다시 구움)
//   4) sc.setBoard(radii, tl)                          radii = stackBoard 반지름(0번이 맨 위·가장 넓음), tl = 칸 상태 문자열('0' 멀쩡 '1' 밟힘 '2' 사라짐)
//   5) sc.placeRows(pl, tick)                          hexState.pl (= hexTick.p 와 같은 모양)로 친구 자리를 한 번에 놓기. 보간 기록도 이 한 장으로 시작
//   6) sc.setRunning(true)                             hexGo 를 받으면. (false 면 보간 시계가 멈춤 = 카운트다운)
//   7) 매 hexTick:  sc.applyTick(m)                    m = {k, ms, p, s, g, ev, alive} 그대로. 화면은 DELAY(2틱) 늦게 보간해서 그린다
//   8) sc.setPaused(bool)                              일시정지(보간 시계 정지)
//   9) 그리기: sc.start() 로 내부 requestAnimationFrame 을 쓰거나(기본), 직접 돌리려면 sc.update(dt, tnow) → sc.render()
//  10) sc.dispose()
//
// 좌표계 (서버와 같다)
//   평면 (x, y): 육각 칸 바깥 반지름 = 1, y 는 아래쪽(화면 앞쪽). 3D 에서는 (x, 높이, z=y) 로 놓는다. 층 l 의 바닥 높이 = (L-1-l)*DY (DY=3). 층 0 = 맨 위.
//   행(row) = [i, x×100, y×100, 층, 상태, 진행×100, vx×100, vy×100]  상태 0 달림 · 1 공중 · 2 추락 · 3 탈락
//
// 내 캐릭터 예측 (폰)
//   sc.setSelf(i, { x, y, layer, mode, prog, vx, vy } | null)   i 번 캐릭터는 보간 대신 이 값으로 그린다 (단위는 평면 단위·0~1 진행). null 이면 해제.
//
// 카메라
//   host : 자동. 사람이 가장 모인 구역을 크게 잡고(캐릭터 키가 화면의 약 7% 아래로 작아지지 않게), 인원이 줄면 더 다가간다.
//   chase: sc.setCamera({ mode:'chase', follow: i, yaw, el, dist, fov, shake, lookAhead, k }) — i 번 친구 뒤·위에서 따라감.
//          yaw = 카메라가 있는 방위(0 = 친구의 아래쪽(+y)에서 바라봄, 라디안), el = 내려다보는 각(라디안, 기본 .95≈54°), dist = 거리(기본 17), fov = 세로 시야(기본 48),
//          shake = 흔들림 배율(기본 1, 0 이면 끔), lookAhead = 이동 방향으로 시선을 미리 두는 양(기본 1.2), k = 카메라가 따라오는 빠르기(기본 7)
//   sc.setCamera({ mode:'host' }) 로 되돌릴 수 있다. sc.shake(amount) 로 직접 한 번 흔들기.
//
// 연출 이벤트(소리·HUD)는 onEvent(type, data) 로 알려 준다:
//   'out' {pid}            탈락(화면 시각 기준)      'layerSunk' {layer, instant}   비어 버린 위층이 가라앉기 시작
//   소리는 opts.sfx(name, opts) 로 직접 부른다 (이름은 shared/sfx.js 에 있는 것만: step jump crack fall land out wrong go rankup, 같은 이름은 80ms 이상 간격)
//
// 이름표: opts.tags = 'all' | 숫자 n(카메라에서 가까운 n 명만) | false(끔). 이름표는 DOM(.hx-tag)이며 장면 안의 overlay(sc.overlay)에 들어간다.
//   opts.frame = { w:1920, h:1080 } 이면 overlay 를 그 설계 틀(창에 맞춰 scale)로 그리고(빔), 없으면 컨테이너 픽셀 그대로(폰).
//
//   sc.popEmote(i, kind)  i 번 친구 머리 위에 응원 이모티콘(kind: heart|clap|fire|laugh)이 떠올랐다 사라진다. 한 친구 위 최대 5개(오래된 것부터 제거).
//   sc.setTension(bool)   마지막 몇 명 긴장 구간: 카메라가 더 다가간다.  sc.slowFor(ms, scale=.35)  짧은 슬로모션(우승 확정 순간).
//   opts.reduced / sc.setReduced(bool): true 면 슬로모션·카메라 흔들림을 끈다(기본은 prefers-reduced-motion 을 따름). 폰도 같은 값을 쓸 것.
//
// 조회: sc.info() → { alive, L, pal, perLayer:[{left, ppl}], top, outs:[pid…], winter }, sc.screenPos(pid), sc.stats(), sc.chars (Map pid→캐릭터 상태)
//
// ───────────────────────── 품질 단계 (같은 모델·같은 타일·같은 연출, 개수·해상도만) ─────────────────────────
//   quality | DPR 상한 | 보이는 반경(chase) | 캐릭터 단순 모양(LOD) 거리* | 파편/먼지 | 이름표(기본) | 타일 | 그림자 맵 | 외곽선
//   0 최저  |  0.75    |  16                  | 14 이상                    | 160 / 80   | 가까운 3명   | 단순 | 없음     | 없음
//   1       |  1.0     |  22                  | 20 이상                    | 320 / 160  | 가까운 4명   | 단순 | 없음     | 없음
//   2       |  1.25    |  32                  | 30 이상                    | 600 / 300  | 가까운 6명   | 전체 | 없음     | 가까운 친구만
//   3 빔    |  1.5     |  제한 없음           | 제한 없음                  | 1000 / 520 | 전원         | 전체 | 있음     | 거리별
//   * LOD/보이는 반경: chase 는 따라가는 친구와의 평면 거리, host 는 카메라 거리.
//   (autoQuality 가 켜져 있으면 프레임이 느릴 때 해상도 → 외곽선 순서로 더 낮춘다. 새 셰이더·후처리 없음)
//
// 성능: 타일은 층 × 구역(10단위)마다 InstancedMesh(절두체 컬링), 파편·먼지·그림자는 풀링, 재질은 공유. renderer.info.programs ≤ 20.
import * as T from 'three';
import { RoomEnvironment } from '/vendor/RoomEnvironment.js';
import { soften, softKart } from './looks.js';
import { buildAvatar, clayKit, clayLook } from './clay.js';
import { stackBoard, hexXY } from './hex.js';
import { MV } from './hexmove.js';
import { RT, TH, CH, GRAV, tileGeo, wedgeGeo, bakeAvatar, hexShape, shadeGeo, extrude } from '../host/tile.js';

export const DY = 3.0;             // 층 사이 높이
const DELAY = 2;                   // 화면은 서버보다 2틱(100ms) 늦게 그린다 (보간용)
const CS = 1.45, CHS = CH * CS;    // 캐릭터를 타일 대비 크게
const SHOW_FRAC = .068;            // 빔: 화면 높이 대비 캐릭터 키 (카메라가 이보다 멀어지지 않게)
const BS = 10;                     // 타일 구역 크기(평면 단위)
const P = { ...MV };               // 이동 물리 (난이도별 값은 setPhysics 로 덮는다)
const jumpH = () => clamp(P.JUMP_V * .28, 1, 2.6);   // 점프 호 높이는 이동 물리(shared/hexmove.js)에서
export const HEX_PAL = {           // 분홍 → 파랑 → 주황 → 보라 (맨 위가 첫 색)
  summer: ['#FF9EC6', '#8FB8FF', '#FFB873', '#B79BFF'],
  winter: ['#FFDDEC', '#CBE0FF', '#FFE3C4', '#DCD0FF'],
};
const QCFG = [
  { dpr: .75, cullR: 16, lodFar: 14, chunk: 160, puff: 80, tags: 3, low: true, shadow: false, ol: 0 },
  { dpr: 1, cullR: 22, lodFar: 20, chunk: 320, puff: 160, tags: 4, low: true, shadow: false, ol: 0 },
  { dpr: 1.25, cullR: 32, lodFar: 30, chunk: 600, puff: 300, tags: 6, low: false, shadow: false, ol: 1 },
  { dpr: 1.5, cullR: Infinity, lodFar: Infinity, chunk: 1000, puff: 520, tags: 'all', low: false, shadow: true, ol: 2 },
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const nowMs = () => performance.now();
let reducedOpt;
const reducedMotion = () => { try { return !!matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const Qd = (() => { let lv = 0; try { lv = +sessionStorage.getItem('wr.hex.q') || 0; } catch (e) { } return { lv }; })();   // 이 탭에서 느려서 더 낮춘 정도 (0~4)
const saveQd = () => { try { sessionStorage.setItem('wr.hex.q', String(Qd.lv)); } catch (e) { } };

// 이름표·스티커 모양 (빔 hexrun.css 와 폰이 같이 쓰도록 여기서 한 번만 넣는다)
const CSS = `
.hx-a{position:absolute;left:0;top:0;will-change:transform}
.hx-tag{position:absolute;left:0;bottom:0;transform:translate(-50%,var(--dy,0px));display:flex;align-items:center;background:#fff;border-radius:999px;padding:5px 18px 3px;font:400 32px/1.2 Ssurround,Pretendard,system-ui,sans-serif;color:#2B2233;white-space:nowrap;border:3px solid #fff;box-shadow:0 0 0 2.5px rgba(58,48,70,.72),0 8px 16px -4px rgba(60,40,80,.5);transition:opacity .25s,background .3s,color .3s}
.hx-tag span{max-width:210px;overflow:hidden;text-overflow:ellipsis}
.hx-tag.off{opacity:.5}.hx-tag.out{background:#D9D5DD;color:#7B7585}
.hx-tag.lnd{animation:hxLnd .5s ease-out}
@keyframes hxLnd{0%{box-shadow:0 0 0 0 rgba(255,159,90,.9)}100%{box-shadow:0 0 0 16px rgba(255,159,90,0)}}
.hx-ov.dense .hx-tag{font-size:27px;padding:4px 14px 2px}.hx-ov.many .hx-tag{font-size:23px;padding:3px 12px 1px}
.hx-tag.mini{padding:0;width:24px;height:24px;border-radius:50%;background:#FF9EC6;border:4px solid #fff;box-shadow:0 2px 6px rgba(80,50,70,.35);transform:translate(-50%,0)}
.hx-tag.mini.out{background:#BDB8C4}.hx-tag.mini>*{display:none!important}
.hx-ov.px .hx-tag{font-size:15px;padding:2px 9px 1px;border-width:2px;box-shadow:0 0 0 1.5px rgba(58,48,70,.7),0 4px 8px -3px rgba(60,40,80,.5)}
.hx-ov.px .hx-tag span{max-width:110px}.hx-ov.px .hx-tag.mini{width:12px;height:12px;padding:0;border-width:2px}
.hx-stk{position:absolute;left:0;bottom:50px;transform:translateX(-50%) rotate(-5deg);font:400 34px/1 Ssurround,Pretendard,system-ui,sans-serif;color:#fff;padding:9px 18px 5px;border-radius:18px;white-space:nowrap;box-shadow:0 5px 0 rgba(0,0,0,.14),0 14px 24px -8px rgba(80,40,60,.35);animation:hxStk var(--ms,1400ms) cubic-bezier(.2,1.4,.4,1) forwards;z-index:3}
.hx-ov.px .hx-stk{font-size:16px;padding:4px 9px 2px;border-radius:10px;bottom:26px}
.hx-stk.aah{background:#FF9F5A;box-shadow:0 5px 0 #E0502A,0 14px 24px -8px rgba(224,80,42,.45)}
.hx-stk.g0{background:#25B892;box-shadow:0 5px 0 #14866A,0 14px 24px -8px rgba(20,134,106,.45)}
.hx-stk.g1{background:#F5A800;box-shadow:0 5px 0 #C27C00,0 14px 24px -8px rgba(194,124,0,.45)}
.hx-stk.bye{background:#A98BFF;box-shadow:0 5px 0 #8667E6,0 14px 24px -8px rgba(134,103,230,.45)}
@keyframes hxStk{0%{opacity:0;scale:.2;translate:0 20px}14%{opacity:1;scale:1.2;translate:0 0}26%{scale:1}80%{opacity:1;translate:0 -10px}100%{opacity:0;translate:0 -34px}}
@media (max-aspect-ratio:16/10){.hx-ov:not(.px) .hx-tag{font-size:38px;padding:6px 22px 4px}.hx-ov.dense:not(.px) .hx-tag{font-size:32px}.hx-ov.many:not(.px) .hx-tag{font-size:27px}.hx-ov:not(.px) .hx-tag.mini{width:26px;height:26px;padding:0}.hx-ov:not(.px) .hx-stk{font-size:40px}}
@media (prefers-reduced-motion:reduce){.hx-stk{animation-duration:.01s}}
`;
function injectCss() {
  if (document.getElementById('hexscene-css')) return;
  const s = document.createElement('style'); s.id = 'hexscene-css'; s.textContent = CSS; document.head.appendChild(s);
}

const GEO_LOW = {};
function tileGeoLow() {   // 단순한 타일 (모서리 한 단계, 안쪽 판 없음) — 낮은 품질 단계용
  if (GEO_LOW.t) return GEO_LOW.t;
  const bt = .11; GEO_LOW.t = shadeGeo(extrude(hexShape(RT - bt, .14), TH, bt, 1, 1)); return GEO_LOW.t;
}

export function createHexScene(container, opts = {}) {
  injectCss();
  const mode0 = opts.mode === 'chase' ? 'chase' : 'host';
  const sfxFn = opts.sfx || (() => { });
  reducedOpt = opts.reduced;
  const isReduced = () => reducedOpt !== undefined ? !!reducedOpt : reducedMotion();
  const emit = (type, data) => { try { opts.onEvent && opts.onEvent(type, data); } catch (e) { console.error('[hexscene.onEvent]', e); } };
  const frameDef = opts.frame || null;
  const slowmoOn = opts.slowmo !== undefined ? !!opts.slowmo : mode0 === 'host';
  const autoQ = opts.autoQuality !== undefined ? !!opts.autoQuality : opts.quality !== 'high';
  let qlv = clamp(opts.quality === 'high' ? 3 : (opts.quality | 0), 0, 3);
  if (opts.quality === undefined) qlv = mode0 === 'host' ? 3 : 1;
  let QC = QCFG[qlv];
  const tagsOpt = opts.tags !== undefined ? opts.tags : QC.tags;

  const root = document.createElement('div'); root.className = 'hx-root';
  if (mode0 === 'chase') { root.style.cssText = 'position:absolute;inset:0;overflow:hidden'; }
  const ov = document.createElement('div'); ov.className = 'hx-ov' + (frameDef ? '' : ' px');
  ov.style.cssText = frameDef ? '' : 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:hidden;font-family:Pretendard,system-ui,sans-serif;color:#3A3046';
  container.appendChild(root);

  const renderer = new T.WebGLRenderer({ antialias: qlv >= 2, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  const useShadow = QC.shadow;
  renderer.shadowMap.enabled = useShadow; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  root.appendChild(renderer.domElement); root.appendChild(ov);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  const scene = new T.Scene();
  const look = clayLook(T, renderer, scene, RoomEnvironment);
  const sun = look.sun; sun.position.set(-12, 30, 20); sun.intensity = 2.5; sun.castShadow = useShadow; if (useShadow) sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 100 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  sun.target.position.set(0, 4, 0); scene.add(sun.target);
  const cam = new T.PerspectiveCamera(32, 16 / 9, .5, 500); scene.add(cam);
  const k = clayKit(T);
  const outlineWas = k.outline.visible;
  const own = [look.env];
  const O = x => { own.push(x); return x; };

  // ── 재질 ──
  const grad3 = O(new T.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat));
  grad3.magFilter = grad3.minFilter = T.NearestFilter; grad3.needsUpdate = true;
  const tileMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad3 }));
  const kartMat = O(new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: k.grad }));
  const vcBasic = O(new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }));
  const bakeShared = { toon: kartMat, soft: O(softKart(T)), basic: vcBasic, outline: k.outline, cached: k.cached };
  const cloudMat = O(new T.MeshToonMaterial({ color: 0xffffff, gradientMap: k.grad }));
  function cTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = O(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; return t; }
  const blobTex = cTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(70,45,100,.34)'); gr.addColorStop(.6, 'rgba(70,45,100,.18)'); gr.addColorStop(1, 'rgba(60,40,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const blobM = O(new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const blobG = O(new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2));
  const ringTex = cTex(64, 64, (g, w) => { g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 6, 0, 6.2832); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(90,60,130,.5)'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 11, 0, 6.2832); g.stroke(); });
  const ringM = O(new T.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: .8, depthWrite: false, depthTest: false }));
  const puffM = O(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92, depthWrite: false }));
  const tmat = (hex) => new T.Color(hex);
  const LOD_COL = ['#FF9CBB', '#8EDB75', '#72B8FF', '#FFB35C', '#A99BFF', '#5FD3BE', '#FFD85A'].map(c => O(new T.MeshToonMaterial({ color: c, gradientMap: k.grad })));
  const lodGeo = O(k.sph(6));

  // ── 하늘 아래 구름바다 ──
  {
    const list = [], nC = qlv >= 2 ? 18 : 8;
    for (let i = 0; i < nC; i++) { const a = Math.random() * 6.28, d = rnd(14, 44), y = rnd(-30, -20); for (const [dx, dy, r] of [[0, 0, 1], [1.2, -.2, .75], [-1.2, -.25, .7]]) list.push({ p: [Math.cos(a) * d + dx * 2.6, y + dy * 1.8, Math.sin(a) * d - 6], s: r * rnd(2.8, 4.6) }); }
    const im = new T.InstancedMesh(k.sph(10), cloudMat, list.length); im.frustumCulled = false;
    const m = new T.Matrix4(), sc = new T.Vector3(), q0 = new T.Quaternion(), ps = new T.Vector3();
    list.forEach((it, i) => { ps.set(...it.p); sc.set(it.s, it.s * .62, it.s); m.compose(ps, q0, sc); im.setMatrixAt(i, m); });
    scene.add(im); own.push(im);
  }

  /* ================= 판 정보 ================= */
  const H = { radii: null, roster: [], tickMs: 50, stepMs: 800, fallMs: 520, running: false, paused: false };
  let winter = false, seasonOpt = opts.season || 'auto';
  const wantWinter = () => { if (seasonOpt === 'winter') return true; if (seasonOpt === 'summer') return false; try { return !!window.Season?.state?.().winter; } catch (e) { return false; } };
  const setSkyBg = () => {   // 폰(chase)은 하늘 바탕을 직접 칠한다. 빔은 hexrun.css 가 칠함
    if (mode0 === 'chase') root.style.background = winter ? 'linear-gradient(#A9D4F5 0,#CBE6FA 28%,#E8F4FD 56%,#F5FAFF 100%)' : 'linear-gradient(#BFE6FF 0,#DDEEFF 26%,#F4EDFF 52%,#FFEFF7 78%,#FFF6EE 100%)';
  };

  /* ================= 판 (층 × 구역별 InstancedMesh) ================= */
  let sb = null, L = 0, lg = [], blocks = [], cm = [], ci = [], layerCol = [], cellX = [], cellZ = [], cellY = [], boardKey = '';
  const V = { tl: [], t1: new Map(), stepped: new Set(), bump: new Map(), fade: new Map(), cracked: new Set() };   // 지금 화면에 보이는 칸 상태: 0 멀쩡 · 1 밟힘 · 2 사라짐
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1), _c = new T.Color();
  const WHITE = new T.Color(1.55, 1.55, 1.58), SKY = new T.Color('#52E0FF');
  const layerOfCell = id => sb.cells[id].layer;
  const Y = l => (L - 1 - clamp(l, 0, L - 1)) * DY;
  let shadowDirty = true;
  const sunk = [];
  function disposeBoard() {
    if (sb) clearFx();
    lg.forEach(g => g.removeFromParent()); blocks.forEach(bl => bl.forEach(b => b.im.dispose())); lg = []; blocks = []; cm = []; ci = [];
  }
  function buildBoard(radii) {
    const key = radii.join(',') + (winter ? 'w' : '') + (QC.low ? 'l' : '');
    if (sb && boardKey === key) return;
    const nsb = stackBoard(radii);
    const keep = sb && sb.n === nsb.n ? V.tl.slice() : null;
    disposeBoard();
    sb = nsb; L = sb.L; boardKey = key; sunk.length = 0; V.fade.clear(); V.cracked.clear(); V.t1.clear(); V.stepped.clear(); V.bump.clear();
    const pal = HEX_PAL[winter ? 'winter' : 'summer'];
    layerCol = Array.from({ length: L }, (_, l) => tmat(pal[Math.min(l, 3)]));
    cellX = []; cellZ = []; cellY = [];
    for (const c of sb.cells) { const p = hexXY(c.q, c.r, 1); cellX[c.id] = p.x; cellZ[c.id] = p.y; cellY[c.id] = Y(c.layer); }
    const geo = QC.low ? tileGeoLow() : tileGeo();
    for (let l = 0; l < L; l++) {
      const g = new T.Group(); scene.add(g); lg.push(g);
      const map = new Map();
      for (let i = 0; i < sb.layers[l].n; i++) { const id = sb.off[l] + i, bk = Math.floor(cellX[id] / BS) + ',' + Math.floor(cellZ[id] / BS); let b = map.get(bk); if (!b) map.set(bk, b = []); b.push(id); }
      const list = [];
      map.forEach(ids => {
        const im = new T.InstancedMesh(geo, tileMat, ids.length);
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        ids.forEach((id, j) => { cm[id] = im; ci[id] = j; im.setColorAt(j, layerCol[l]); x0 = Math.min(x0, cellX[id]); x1 = Math.max(x1, cellX[id]); z0 = Math.min(z0, cellZ[id]); z1 = Math.max(z1, cellZ[id]); });
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.hypot(x1 - x0, z1 - z0) / 2 + 2.2;
        im.boundingSphere = new T.Sphere(new T.Vector3(cx, cellY[ids[0]] - .3, cz), r + .6);
        im.castShadow = useShadow; im.receiveShadow = useShadow;
        g.add(im); list.push({ im, cx, cz, r });
      });
      blocks.push(list);
    }
    V.tl = keep || new Array(sb.n).fill(0);
    if (keep) for (let id = 0; id < sb.n; id++) if (V.tl[id] === 1) { V.stepped.add(id); V.t1.set(id, nowMs() - 200); }
    if (useShadow) { const R = radii[0] * 1.8 + 3; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); sun.shadow.camera.updateProjectionMatrix(); }
    sun.target.position.set(0, (L - 1) * DY * .5, 0);
    refreshAllCells();
  }
  function writeCell(id, tnow = 0) {
    const c = sb.cells[id], im = cm[id], i = ci[id], st = V.tl[id];
    let sc = st === 2 ? 0 : 1, x = cellX[id], y = cellY[id] - TH / 2, z = cellZ[id], rx = 0, rz = 0;
    let age = 0;
    if (st === 1) {
      age = tnow - (V.t1.get(id) ?? tnow);
      y -= .07;   // 밟으면 살짝 가라앉음
      const late = (age - H.stepMs * .5) / (H.stepMs * .5);
      if (late > 0) { const amp = clamp(.3 + late, .3, 1.4), w = tnow * .062 + id; x += Math.sin(w * 9.1) * .05 * amp; z += Math.cos(w * 7.3) * .05 * amp; y += Math.sin(w * 11.7) * .035 * amp; rz = Math.sin(w * 8.2) * .055 * amp; rx = Math.cos(w * 6.4) * .055 * amp; }
    }
    const bp = V.bump.get(id);
    if (bp && sc) { const p = (tnow - bp.t0) / 380; if (p < 1) y -= Math.sin(p * Math.PI) * .2; }
    _p.set(x, y, z); _e.set(rx, 0, rz); _q.setFromEuler(_e); _s.set(sc, sc, sc); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
    if (st === 1) {   // 하늘색으로 번쩍 → 점점 빠르게 깜빡
      const f = .5 + .5 * Math.sin(age * (.012 + age / Math.max(300, H.stepMs) * .016));
      const a = clamp(.72 + .2 * f + age / Math.max(300, H.stepMs) * .08, 0, .98);
      _c.copy(layerCol[c.layer]).lerp(SKY, a);
      if (age < 160) _c.lerp(WHITE, (1 - age / 160) * .6);
    } else _c.copy(layerCol[c.layer]);
    if (c.layer > 0 && st !== 1) _c.multiplyScalar(darkOf(c, tnow));
    im.setColorAt(i, _c);
  }
  // 위층에 덮여 있는 아래층은 어둡게, 위층 칸이 사라지면 0.7초에 걸쳐 밝아진다
  function darkOf(c, tnow) {
    if (sunk[c.layer - 1]) return 1;
    const ab = sb.at(c.layer - 1, c.q, c.r);
    if (ab < 0) return 1;
    if (V.tl[ab] !== 2) return .8;
    const f = V.fade.get(c.id);
    return f ? .8 + .2 * clamp((tnow - f) / 700, 0, 1) : 1;
  }
  const flushMesh = im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; };
  function flushAll() { blocks.forEach(bl => bl.forEach(b => flushMesh(b.im))); }
  function refreshAllCells() { const t = nowMs(); for (let id = 0; id < sb.n; id++) writeCell(id, t); flushAll(); shadowDirty = true; }
  const touchedM = new Set();
  function tickCells(tnow) {
    if (!V.stepped.size && !V.bump.size && !V.fade.size) return;
    touchedM.clear();
    V.stepped.forEach(id => { writeCell(id, tnow); touchedM.add(cm[id]); if (!V.cracked.has(id) && tnow - (V.t1.get(id) ?? tnow) > H.stepMs * .5) { V.cracked.add(id); sf('crack', 90); } });
    V.fade.forEach((t0, id) => { writeCell(id, tnow); touchedM.add(cm[id]); if (tnow - t0 > 720) V.fade.delete(id); });
    V.bump.forEach((b, id) => { if (tnow - b.t0 > 400) V.bump.delete(id); if (V.tl[id] !== 1) writeCell(id, tnow); touchedM.add(cm[id]); });
    touchedM.forEach(flushMesh);
  }
  const inFx = (x, z) => QC.cullR === Infinity || !camTarget || Math.hypot(x - camTarget.x, z - camTarget.z) < QC.cullR + 6;   // 멀면 연출을 만들지 않는다
  function setCell(id, st) {
    if (id < 0 || id >= V.tl.length || V.tl[id] === st) return;
    V.tl[id] = st;
    if (st === 1) { V.stepped.add(id); V.t1.set(id, nowMs()); V.bump.set(id, { t0: nowMs() }); } else { V.stepped.delete(id); V.t1.delete(id); V.bump.delete(id); V.cracked.delete(id); }
    writeCell(id, nowMs()); flushMesh(cm[id]); shadowDirty = true;
    if (st === 1 && burst++ < 8 && inFx(cellX[id], cellZ[id])) puff(cellX[id], cellY[id] + .1, cellZ[id], rnd(.07, .11), rnd(-1.2, 1.2), rnd(1, 2.2), rnd(-1.2, 1.2), rnd(.35, .6), SPARK[id % 4], 6, .4);
  }
  const tlArr = s => Array.from(String(s || ''), ch => ch === '1' ? 1 : ch === '2' ? 2 : 0);
  function setAllCells(tl) {
    const arr = tlArr(tl); if (!sb || arr.length !== sb.n) return;
    V.tl = arr; V.t1.clear(); V.stepped.clear(); V.bump.clear(); V.fade.clear(); V.cracked.clear();
    for (let id = 0; id < arr.length; id++) if (arr[id] === 1) { V.stepped.add(id); V.t1.set(id, nowMs() - 250); }
    refreshAllCells();
  }

  /* ================= 조각 · 먼지 (풀링한 InstancedMesh) ================= */
  const CHUNK_MAX = QC.chunk, PUFF_MAX = QC.puff;
  const chunkIM = new T.InstancedMesh(wedgeGeo(), tileMat, CHUNK_MAX); chunkIM.frustumCulled = false; scene.add(chunkIM);
  const chunks = Array.from({ length: CHUNK_MAX }, () => ({ life: 0, max: 1, p: new T.Vector3(), v: new T.Vector3(), base: 0, ax: new T.Vector3(0, 1, 0), w: 0, ang: 0 }));
  const puffIM = new T.InstancedMesh(k.sph(8), puffM, PUFF_MAX); puffIM.frustumCulled = false; scene.add(puffIM);
  const puffs = Array.from({ length: PUFF_MAX }, () => ({ life: 0, max: 1, s: 1, p: new T.Vector3(), v: new T.Vector3(), g: 0, grow: 1 }));
  chunkIM.count = 0; puffIM.count = 0;
  let chunkHead = 0, puffHead = 0, chunkDirty = false, puffDirty = false, chunkDraw = false;
  const ZERO = (() => { const o = new T.Object3D(); o.scale.setScalar(0); o.updateMatrix(); return o.matrix.clone(); })();
  for (let i = 0; i < CHUNK_MAX; i++) { chunkIM.setMatrixAt(i, ZERO); chunkIM.setColorAt(i, WHITE); }
  for (let i = 0; i < PUFF_MAX; i++) { puffIM.setMatrixAt(i, ZERO); puffIM.setColorAt(i, WHITE); }
  const DUST = ['#ffffff', '#f4ecff', '#ffe9f2'].map(c => new T.Color(c));
  const SPARK = ['#fff6c8', '#ffffff', '#ffd1e6', '#c9f1ff'].map(c => new T.Color(c));
  function puff(x, y, z, s, vx, vy, vz, life, c, g = 0, grow = 1.5) {
    const i = puffHead; puffHead = (puffHead + 1) % PUFF_MAX; const q = puffs[i];
    q.p.set(x, y, z); q.v.set(vx, vy, vz); q.s = s; q.life = q.max = life; q.g = g; q.grow = grow; puffIM.setColorAt(i, c || DUST[0]); puffIM.instanceColor.needsUpdate = true;
  }
  let burst = 0;
  function spawnChunks(id) {   // 한 칸이 6조각으로 갈라져 떨어진다
    const col = layerCol[layerOfCell(id)], x = cellX[id], y = cellY[id] - TH / 2, z = cellZ[id];
    for (let j = 0; j < 6; j++) {
      const i = chunkHead; chunkHead = (chunkHead + 1) % CHUNK_MAX; const c = chunks[i];
      const mid = Math.PI / 2 + Math.PI / 6 + j * Math.PI / 3 + rnd(-.25, .25), sp = rnd(.8, 2.4);
      c.p.set(x, y, z); c.v.set(Math.cos(mid) * sp, rnd(.5, 3.2), Math.sin(mid) * sp);
      c.base = -j * Math.PI / 3; c.ax.set(rnd(-1, 1), rnd(-.3, .3), rnd(-1, 1)).normalize(); c.w = rnd(3, 9) * (Math.random() < .5 ? -1 : 1); c.ang = 0;
      c.life = c.max = rnd(.95, 1.35); chunkIM.setColorAt(i, _c.copy(col).multiplyScalar(rnd(.9, 1.04)));
    }
    chunkIM.instanceColor.needsUpdate = true;
    if (burst < 6) for (let j = 0; j < 2; j++) puff(x, y + .25, z, rnd(.06, .1), rnd(-2.2, 2.2), rnd(1.4, 3.4), rnd(-2.2, 2.2), rnd(.45, .8), SPARK[j % 4], 7, .4);
    const np = burst++ < 6 ? 3 : 1;
    for (let j = 0; j < np; j++) { const a = Math.random() * 6.28; puff(x + Math.cos(a) * .5, y + .1, z + Math.sin(a) * .5, rnd(.22, .4), Math.cos(a) * rnd(.6, 1.8), rnd(.4, 1.6), Math.sin(a) * rnd(.6, 1.8), rnd(.5, .9), winter ? SPARK[(j + 1) % 4] : DUST[j % 3], 0, 1.7); }
  }
  const _qa = new T.Quaternion(), _qb = new T.Quaternion(), _yv = new T.Vector3(0, 1, 0), _sv = new T.Vector3();
  function tickParts(dt) {
    let any = false, hi = 0;
    for (let i = 0; i < CHUNK_MAX; i++) {
      const c = chunks[i]; if (c.life <= 0) continue; any = true; hi = i + 1;
      c.life -= dt; c.v.y -= GRAV * dt; c.p.addScaledVector(c.v, dt); c.ang += c.w * dt;
      const a = Math.max(0, c.life / c.max), sc = c.life > 0 ? Math.min(1, a * 3) : 0;
      _qa.setFromAxisAngle(_yv, c.base); _qb.setFromAxisAngle(c.ax, c.ang); _qb.multiply(_qa);
      _sv.setScalar(sc); _m.compose(c.p, _qb, _sv); chunkIM.setMatrixAt(i, _m);
    }
    if (any || chunkDirty) { chunkIM.instanceMatrix.needsUpdate = true; chunkDirty = any; }
    chunkIM.count = chunkDraw ? CHUNK_MAX : hi;
    any = false; hi = 0;
    for (let i = 0; i < PUFF_MAX; i++) {
      const q = puffs[i]; if (q.life <= 0) continue; any = true; hi = i + 1;
      q.life -= dt; q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - dt * 2.2); q.v.y -= q.g * dt;
      const a = Math.max(0, q.life / q.max); _sv.setScalar(q.life > 0 ? q.s * (1 + (1 - a) * q.grow * .4) * Math.min(1, a * 3.5) : 0);
      _m.compose(q.p, _qa.identity(), _sv); puffIM.setMatrixAt(i, _m);
    }
    if (any || puffDirty) { puffIM.instanceMatrix.needsUpdate = true; puffDirty = any; }
    puffIM.count = chunkDraw ? PUFF_MAX : hi;
  }
  function dustRing(x, y, z, n = 9, s = 1) {
    if (!inFx(x, z)) return;
    if (QC.puff < 200) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * .5, sp = rnd(1.2, 2.6) * s; puff(x + Math.cos(a) * .4, y + .08, z + Math.sin(a) * .4, rnd(.2, .34) * s, Math.cos(a) * sp, rnd(.3, 1), Math.sin(a) * sp, rnd(.45, .75), DUST[i % 3], 0, 1.6); }
  }

  /* ================= 그림자 · 위치 고리 ================= */
  let blobIM = null, ringIM = null;
  function ensureBlobs(n) {
    if (blobIM && blobIM.userData.cap >= n) return;
    const cap = Math.max(16, Math.ceil(n * 1.5));
    if (blobIM) { blobIM.removeFromParent(); blobIM.dispose(); }
    if (ringIM) { ringIM.removeFromParent(); ringIM.dispose(); }
    blobIM = new T.InstancedMesh(blobG, blobM, cap); blobIM.userData.cap = cap; blobIM.count = 0; blobIM.frustumCulled = false; blobIM.renderOrder = 1; scene.add(blobIM);
    ringIM = new T.InstancedMesh(blobG, ringM, cap); ringIM.userData.cap = cap; ringIM.count = 0; ringIM.frustumCulled = false; ringIM.renderOrder = 5; scene.add(ringIM);
    for (let i = 0; i < cap; i++) ringIM.setColorAt(i, WHITE);
  }
  ensureBlobs(16);

  /* ================= 캐릭터 ================= */
  const chars = new Map();   // pid → c
  let order = 0;
  const hash = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
  function bakeInto(c) {
    c.av.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    c.av.group.scale.setScalar(CHS);
    try { bakeAvatar(c.av, bakeShared); } catch (e) { console.warn('[hexscene] bake', e); }
    c.avOl = []; c.av.group.traverse(o => { if (o.userData.ol) c.avOl.push(o); });
    c.topY = (c.av.height || 1.4) * CHS + .25;
  }
  function buildChar(d) {
    const av = buildAvatar(T, d.avatar || {}); soften(T, av.group);
    const rootG = new T.Group(), holder = new T.Group(); rootG.add(holder); holder.add(av.group); scene.add(rootG);
    const lod = new T.Mesh(lodGeo, LOD_COL[hash(d.pid) % LOD_COL.length]); lod.scale.setScalar(.62 * CHS); lod.position.y = .6 * CHS; lod.visible = false; holder.add(lod);
    const c = {
      pid: d.pid, data: d, idx: order++, i: -1, av, root: rootG, holder, lodMesh: lod, lod: false, vis: false, ph: Math.random() * 6, mood: 'idle', moodUntil: 0,
      x: 0, y: 0, z: 0, hop: 0, ground: 0, layer: 0, mode: 0, rmode: 0, prog: 0, sq: 0, yaw: 0, spin: 0, gscale: 1, sy: 1, speed: 0, dx: 0, dz: 1,
      protect: false, outAnim: null, dead: false, olOn: true, tagW: null, dy: 0, inited: false, culled: false,
    };
    bakeInto(c);
    rootG.visible = false;
    c.anchor = document.createElement('div'); c.anchor.className = 'hx-a'; c.anchor.style.display = 'none';
    c.tag = document.createElement('div'); c.tag.className = 'hx-tag';
    c.tag.innerHTML = '<span></span>'; c.anchor.appendChild(c.tag); ov.appendChild(c.anchor);
    chars.set(d.pid, c); updTag(c); ensureBlobs(chars.size);
    return c;
  }
  let teamCols = [];
  function updTag(c) {
    const sp = c.tag.querySelector('span'), nm = c.data.name || '';
    if (sp.textContent !== nm) { sp.textContent = nm; c.tagW = null; }
    c.tag.classList.toggle('off', c.data.online === false);
    c.tag.classList.toggle('out', !!(c.data.out || c.dead));
    const tcol = c.data.team != null ? teamCols[c.data.team] : null;   // 팀전: 이름표 테두리를 팀 색으로 (setPlayers 의 team 번호 + setTeamColors)
    c.tag.style.borderColor = tcol || '';
  }
  function removeChar(c) { try { c.av.dispose(); } catch (e) { } c.root.removeFromParent(); c.anchor.remove(); chars.delete(c.pid); }
  function setMood(c, m, ms = 0) { if (c.mood !== m) { c.mood = m; try { c.av.setMood(m); } catch (e) { } } c.moodUntil = ms ? nowMs() + ms : 0; }
  function showChar(c, on) { c.vis = on; c.root.visible = on && !c.culled; c.anchor.style.display = on && tagsOpt !== false ? '' : 'none'; if (!on) c._t = null; }
  const nameOf = c => c?.data?.name || '친구';
  const byIdx = i => { const pid = H.roster[i]; return pid ? chars.get(pid) : null; };
  const aliveChars = () => { const a = []; chars.forEach(c => { if (c.vis && !c.outAnim && !c.dead) a.push(c); }); return a; };
  const aliveN = () => { let n = 0; chars.forEach(c => { if (c.i >= 0 && !c.dead) n++; }); return n; };

  /* ================= 시간표 (실제 시계 기준) ================= */
  const tweens = [];
  function tween(delay, dur, upd, end) { const tw = { t0: nowMs() + delay * 1000, dur: dur * 1000, upd, end }; tweens.push(tw); return tw; }
  function stepTimeline(tnow) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const w = tweens[i]; if (tnow < w.t0) continue;
      const p = clamp((tnow - w.t0) / w.dur, 0, 1);
      try { w.upd(p); } catch (e) { console.error('[hexscene.tween]', e); }
      if (p >= 1) { tweens.splice(tweens.indexOf(w), 1); try { w.end && w.end(); } catch (e) { console.error('[hexscene.end]', e); } }
    }
  }
  const lastSfx = {};
  let quiet = false;
  function sf(name, gap = 140, o) { if (quiet) return; gap = Math.max(80, gap); const t = nowMs(); if (t - (lastSfx[name] || 0) < gap) return; lastSfx[name] = t; try { sfxFn(name, o); } catch (e) { } }

  /* ================= 서버 소식 (틱 기록 → 보간) ================= */
  let hist = [], pending = [], latestK = 0, rt = 0, haveTick = false, self = null;
  const rowsOf = pl => { const rows = []; for (const r of pl || []) rows[r[0]] = r; return rows; };
  function setRoster(roster) { H.roster = roster || []; chars.forEach(c => { c.i = H.roster.indexOf(c.pid); }); }
  function placeFromRows(rows) {
    chars.forEach(c => {
      const r = c.i >= 0 ? rows[c.i] : null;
      if (!r) { if (!c.protect && !c.outAnim) showChar(c, false); return; }
      const mode = r[4];
      c.layer = r[3]; c.mode = c.rmode = mode; c.prog = r[5]; c.dead = mode === 3; c.outAnim = null;
      c.x = r[1] / 100; c.z = r[2] / 100; c.ground = Y(c.layer); c.y = c.ground; c.hop = 0; c.sq = 0; c.gscale = 1; c.spin = 0; c.sy = 1; c.inited = true;
      c.av.walk = 0; c.av.air = 0; setMood(c, 'idle');
      showChar(c, mode !== 3 && !c.protect ? true : c.vis);
      if (mode === 3) showChar(c, false);
      updTag(c);
    });
  }
  function applyTick(m) {
    if (!sb || !m || !Array.isArray(m.p)) return;
    const rows = rowsOf(m.p);
    if (hist.length && m.k <= hist[hist.length - 1].k) return;   // 중복·옛 소식
    hist.push({ k: m.k, rows }); if (hist.length > 48) hist.shift();
    latestK = m.k;
    if (!haveTick) { haveTick = true; rt = Math.max(hist[0].k, m.k - DELAY); }
    if ((m.s && m.s.length) || (m.g && m.g.length) || (m.ev && m.ev.length)) pending.push({ k: m.k, s: m.s || [], g: m.g || [], ev: m.ev || [] });
  }
  function revealBelow(id) {
    const c = sb.cells[id]; if (c.layer >= L - 1) return;
    const b = sb.at(c.layer + 1, c.q, c.r); if (b < 0) return;
    const t = nowMs(), list = [b, ...sb.nbr[b]];
    for (const j of list) V.fade.set(j, t);
  }
  // 화면 시각(rt)이 소식의 틱에 닿으면 칸·소리·말풍선 연출
  function playPending() {
    while (pending.length && pending[0].k <= rt) {
      const p = pending.shift(); burst = 0;
      for (const id of p.s) setCell(id, 1);
      if (p.g.length) {
        for (const id of p.g) {
          if (V.tl[id] === 2) continue;
          if (inFx(cellX[id], cellZ[id])) spawnChunks(id);
          V.tl[id] = 2; V.stepped.delete(id); V.t1.delete(id); V.bump.delete(id); V.cracked.delete(id); writeCell(id, nowMs());
          revealBelow(id);
        }
        flushAll(); shadowDirty = true;
        if (p.g.length > 6) camShake = Math.max(camShake, .12);
      }
      for (const e of p.ev) {
        if (e[0] >= 4) { fxEvent(e, p.k); continue; }
        const c = byIdx(e[1]);
        if (e[0] === 1 && c) { if (aliveN() <= 14) sticker(c, 'aah', '으아~!', 1100); sf('wrong', 500, { vol: .5 }); }
        else if (e[0] === 2) sf('land', 120);
        else if (e[0] === 3 && c) {
          sf('out', 250); c.dead = true; updTag(c);
          if (aliveN() <= 10) sticker(c, 'bye', '탈락!', 1500);
          emit('out', { pid: c.pid });
        }
      }
    }
  }
  // 모두 아래층으로 내려가서 비어 버린 위층은 아래로 가라앉아 사라진다 (남은 친구가 위층 타일에 가리지 않게)
  function checkSink(instant) {
    if (!sb || !H.running) return;
    let m = L;
    chars.forEach(c => { if (c.i >= 0 && !c.dead && !c.outAnim && c.vis) m = Math.min(m, c.layer); });
    for (let l = 0; l < Math.min(m, L - 1); l++) {
      if (sunk[l]) continue;
      sunk[l] = instant ? nowMs() - 5000 : nowMs();
      if (!instant) { sf('rankup', 400); camShake = Math.max(camShake, .15); }
      emit('layerSunk', { layer: l, instant: !!instant });
    }
  }
  function stepSink(tnow) {
    for (let l = 0; l < L; l++) {
      if (!sunk[l] || !lg[l] || !lg[l].visible) continue;
      const p = (tnow - sunk[l]) / 1300;
      if (p >= 1) { lg[l].visible = false; lg[l].position.y = 0; shadowDirty = true; continue; }
      lg[l].position.y = -p * p * 30; shadowDirty = true;
    }
  }

  // 한 친구의 지금 행: 기록에서 rt 앞뒤 두 틱을 섞는다 (내 캐릭터는 setSelf 값)
  function rowFor(c) {
    if (self && self.i === c.i && self.s) {
      const s = self.s; return { x: s.x, z: s.y, mode: s.mode | 0, layer: s.layer | 0, prog: clamp(s.prog || 0, 0, 1), vx: s.vx || 0, vz: s.vy || 0, fl: s.fl | 0 };
    }
    if (c.i < 0 || !hist.length) return null;
    let b = hist.length - 1;
    while (b > 0 && hist[b - 1].k >= rt) b--;
    let a = Math.max(0, b - 1);
    if (hist[b].k < rt) a = b;   // 가장 최근 소식보다 앞서가지 않는다
    const A = hist[a], B = hist[b];
    const f = A === B ? 0 : clamp((rt - A.k) / Math.max(1, B.k - A.k), 0, 1);
    const ra = A.rows[c.i] || B.rows[c.i], rb = B.rows[c.i] || ra;
    if (!ra) return null;
    const fx = ra[4] === 2 && rb[4] !== 2 ? (f >= .5 ? 1 : 0) : f;   // 착지로 칸에 붙을 땐 순간 이동
    const mode = f < .999 ? ra[4] : rb[4];
    let prog = 0;
    if (mode === 2) prog = lerp(ra[5], rb[4] === 2 ? rb[5] : 100, f) / 100;
    else if (mode === 1) prog = lerp(ra[5], rb[4] === 1 ? rb[5] : 100, f) / 100;
    return { x: lerp(ra[1], rb[1], fx) / 100, z: lerp(ra[2], rb[2], fx) / 100, mode, layer: f < .999 ? ra[3] : rb[3], prog, vx: lerp(ra[6], rb[6], f) / 100, vz: lerp(ra[7], rb[7], f) / 100, fl: rb[8] | 0 };
  }
  function applyRow(c, r, dt) {
    c.x = r.x; c.z = r.z; c.layer = r.layer; c.fl = r.fl;
    if (r.mode !== c.rmode) onModeChange(c, c.rmode, r.mode);
    c.rmode = r.mode;
    let h = Y(r.layer), hop = 0;
    if (r.mode === 2) h = lerp(Y(r.layer), r.layer + 1 < L ? Y(r.layer + 1) : Y(r.layer) - DY, r.prog * r.prog);
    else if (r.mode === 1) hop = 4 * jumpH() * r.prog * (1 - r.prog);
    c.prog = r.prog;
    if (!c.inited) { c.y = h; c.inited = true; }
    const d = h - c.y;
    if (d < -.4) c.y += Math.max(d, -24 * dt); else c.y = h;   // 여러 층을 한꺼번에 떨어졌을 때만 부드럽게 따라감
    if (!c.protect) c.hop = hop;
    c.ground = r.mode === 2 ? (r.layer + 1 < L ? Y(r.layer + 1) : Y(r.layer) - DY) : Y(r.layer);
    const sp = Math.hypot(r.vx, r.vz);
    c.speed = sp;
    if (sp > .3) { c.dx = r.vx / sp; c.dz = r.vz / sp; }
    if (r.mode === 2) { c.spin = r.prog * 6.5; c.gscale = 1 - .3 * r.prog; c.sy = 1 + .1 * r.prog; }
    else { c.spin = 0; if (!c.protect) c.gscale = 1; }
  }
  function onModeChange(c, from, to) {
    if (to === 1) { c.sq = -.5; c.av.bounce?.(.1); if (nearCam(c, 8)) sf('jump', 90, { vol: .6 }); }   // 이륙: 쭉 늘어남
    else if (from === 1 && to === 0) { c.sq = .55; c.av.bounce?.(.2); if (c.layer < L) dustRing(c.x, Y(c.layer) + .02, c.z, 6, .6); }   // 점프 착지: 납작
    else if (to === 2) { setMood(c, 'wow'); sf('fall', 90); }
    else if (from === 2 && to === 0) {
      c.sq = .9; c.av.bounce?.(.5); setMood(c, 'sad', 1000);
      dustRing(c.x, Y(c.layer) + .02, c.z, 10, 1.1); camShake = Math.max(camShake, .08);
      c.tag.classList.remove('lnd'); void c.tag.offsetWidth; c.tag.classList.add('lnd');
    } else if (to === 3) startOut(c);
  }
  // 카메라 과녁에 가까운 순서로 n 명 안인가 (소리를 가까운 친구만 내려고)
  function nearCam(c, n) {
    let k0 = 0; const dd = Math.hypot(c.x - camS.look.x, c.z - camS.look.z);
    chars.forEach(o => { if (o !== c && o.vis && !o.outAnim && Math.hypot(o.x - camS.look.x, o.z - camS.look.z) < dd) k0++; });
    return k0 < n;
  }
  let slowUntil = 0, slowCool = 0, timeScale = 1, slowScale = .35;
  const from2 = () => 2 * DY / (H.fallMs / 1000);   // 추락이 끝나는 순간의 아래 방향 속도
  function startOut(c) {
    if (c.outAnim) return;
    const t0 = nowMs();
    if (slowmoOn && t0 > slowCool && !isReduced() && aliveN() > 0 && aliveN() <= 8) { slowUntil = t0 + 600; slowScale = .35; slowCool = t0 + 2600; }   // 마지막 몇 명 남았을 때만 짧은 슬로모션
    c.dead = true; updTag(c);
    c.outAnim = { t: 0, y0: c.y + c.hop, v0: from2() };
    setMood(c, 'wow');
  }
  function stepOut(c, sdt) {
    c.outAnim.t += sdt; const t = c.outAnim.t;
    c.y = c.outAnim.y0 - c.outAnim.v0 * t - .5 * GRAV * t * t; c.hop = 0;
    c.spin = 6.5 + t * 6; c.gscale = Math.max(0, 1 - t * .5);
    if (t > 1.5 || c.y < -40) { c.outAnim = null; showChar(c, false); }
  }
  let stkN = 0, stkAt = 0;
  function sticker(c, cls, text, ms = 1400) {
    if (!tagsOn(c)) return;
    const t = nowMs(); if (t - stkAt > 700) { stkAt = t; stkN = 0; } if (stkN++ >= 4) return;
    const d = document.createElement('div'); d.className = 'hx-stk ' + cls; d.textContent = text; d.style.setProperty('--ms', ms + 'ms'); c.anchor.appendChild(d); setTimeout(() => d.remove(), ms + 50);
  }

  /* ================= 응원 이모티콘 (머리 위로 떠올랐다 사라짐) ================= */
  const EMO_KINDS = ['heart', 'clap', 'fire', 'laugh'], emoMat = {}, emoFree = [], emoAct = [];
  function emoMaterial(kind) {
    if (emoMat[kind]) return emoMat[kind];
    const tex = cTex(128, 128, (g, w) => {
      g.translate(w / 2, w / 2); g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#fff';
      if (kind === 'heart') { g.fillStyle = '#FF5C8A'; g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-74, -6, -42, -58, 0, -22); g.bezierCurveTo(42, -58, 74, -6, 0, 42); g.closePath(); g.stroke(); g.fill(); }
      else if (kind === 'fire') { g.fillStyle = '#FF8A2B'; g.beginPath(); g.moveTo(0, -58); g.bezierCurveTo(10, -30, 48, -16, 40, 18); g.bezierCurveTo(36, 48, -36, 48, -40, 18); g.bezierCurveTo(-44, -2, -18, -14, 0, -58); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#FFD45A'; g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(6, 4, 24, 8, 20, 26); g.bezierCurveTo(16, 40, -16, 40, -20, 26); g.bezierCurveTo(-22, 14, -8, 8, 0, -12); g.fill(); }
      else if (kind === 'clap') { g.fillStyle = '#FFD45A'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832 - 1.5708, r = i % 2 ? 28 : 58; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#FF9F5A'; g.font = '700 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('짝', 0, 3); }
      else { g.fillStyle = '#FFD45A'; g.beginPath(); g.arc(0, 0, 50, 0, 6.2832); g.stroke(); g.fill(); g.strokeStyle = '#5B3B00'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(-18, -10, 9, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(18, -10, 9, Math.PI, 0); g.stroke(); g.fillStyle = '#7A2B00'; g.beginPath(); g.moveTo(-26, 8); g.quadraticCurveTo(0, 50, 26, 8); g.closePath(); g.fill(); }
    });
    return emoMat[kind] = O(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  }
  function popEmote(i, kind) {
    const c = byIdx(i); if (!c || !c.vis || c.culled || !EMO_KINDS.includes(kind)) return;
    c.emotes = c.emotes || [];
    if (c.emotes.length >= 5) { const o = c.emotes.shift(); o.visible = false; emoAct.splice(emoAct.indexOf(o), 1); emoFree.push(o); }
    let sp = emoFree.pop();
    if (!sp) { sp = new T.Sprite(emoMaterial(kind)); sp.renderOrder = 12; scene.add(sp); }
    sp.material = emoMaterial(kind); sp.visible = true; sp.userData = { c, t: 0, ox: rnd(-.7, .7), oz: rnd(-.2, .2) };
    c.emotes.push(sp); emoAct.push(sp);
  }
  function tickEmotes(dt) {
    for (let j = emoAct.length - 1; j >= 0; j--) {
      const sp = emoAct[j], u = sp.userData, c = u.c; u.t += dt;
      const p = u.t / 1.9;
      if (p >= 1 || !c.vis || !chars.has(c.pid)) { sp.visible = false; emoAct.splice(j, 1); emoFree.push(sp); if (c.emotes) { const k2 = c.emotes.indexOf(sp); if (k2 >= 0) c.emotes.splice(k2, 1); } continue; }
      const pop = p < .14 ? easeOut(p / .14) * 1.15 : p > .78 ? Math.max(0, (1 - p) / .22) : 1, s = 1.5 * pop * (QC.low ? .9 : 1);
      sp.scale.set(s, s, 1);
      sp.position.set(c.x + u.ox, c.y + c.hop + c.topY * c.gscale + .6 + p * 2.4, c.z + u.oz);
    }
  }

  /* ================= 아이템 · 별똥별 (서버 사건 ev 4~7) ================= */
  // 모양은 우리가 그린 것: 깃털(민트) · 번개(노랑) 이 방울 안에서 돈다. 별똥별은 빨간 원(찰수록 곧 떨어짐) + 하늘에서 내려오는 별
  const FXC = ['#3FD6AE', '#FFC629'], fxCol = FXC.map(c => new T.Color(c)), STAR_C = new T.Color('#FFD84A'), HOT = new T.Color('#FF7A4D');
  const fxItems = new Map(), fxStars = new Map(), itemPool = [[], []], starPool = [];
  let FXG = null, starSeen = false;
  function fxGeo() {
    if (FXG) return FXG;
    const poly = pts => { const sh = new T.Shape(); pts.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])); sh.closePath(); return sh; };
    const up = g => { g.rotateX(Math.PI / 2); return O(g); };
    const f = new T.Shape(); f.moveTo(-.06, -.5); f.quadraticCurveTo(.5, -.3, .42, .3); f.quadraticCurveTo(.34, .66, .06, .8); f.quadraticCurveTo(-.4, .5, -.4, .02); f.lineTo(-.2, .02); f.lineTo(-.4, -.2); f.quadraticCurveTo(-.3, -.42, -.06, -.5); f.closePath();
    const st = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 + 1.5708, r = i % 2 ? .52 : 1.1; st.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const toon = c => O(new T.MeshToonMaterial({ color: c, gradientMap: k.grad }));
    const flat = (c, o) => O(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
    return FXG = {
      icon: [up(extrude(f, .26, .06, 1, 4)), up(extrude(poly([[.14, .8], [-.46, -.1], [-.06, -.1], [-.16, -.8], [.46, .14], [.06, .14]]), .3, .05, 1, 1))],
      quill: up(extrude(poly([[-.1, -.86], [0, -.86], [.1, .5], [.02, .5]]), .34, .02, 1, 1)), star: up(extrude(poly(st), .5, .12, 1, 1)),
      bub: O(k.sph(12)), disc: O(new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2)), ring: O(new T.RingGeometry(.88, 1, 40).rotateX(-Math.PI / 2)),
      toon: [toon(FXC[0]), toon(FXC[1])], white: toon('#FFFFFF'), starM: toon('#FFD84A'),
      glow: [flat(FXC[0], .5), flat(FXC[1], .5)], bubM: [flat('#D6FFF2', .34), flat('#FFF3C4', .34)], red: flat('#FF3D63', .26), red2: flat('#FF3D63', .95), hot: flat('#FF3D63', .5),
    };
  }
  const mesh = (g, m, order2) => { const o = new T.Mesh(g, m); if (order2) o.renderOrder = order2; return o; };
  function addItem(id, c, kind, instant) {
    if (!sb || c < 0 || c >= sb.n || fxItems.has(id)) return;
    const G = fxGeo(); let o = itemPool[kind].pop();
    if (!o) {
      o = new T.Group(); const spin = new T.Group(); o.userData.spin = spin; o.add(spin); spin.add(mesh(G.icon[kind], G.toon[kind]));
      if (!kind) { spin.add(mesh(G.quill, G.white)); spin.rotation.z = -.4; }
      const bub = mesh(G.bub, G.bubM[kind], 4); bub.scale.setScalar(1.08); bub.position.y = 0; o.userData.bub = bub; spin.parent.add(bub);
      const gl = mesh(G.disc, G.glow[kind], 2); gl.scale.setScalar(.95); o.userData.gl = gl; scene.add(gl);
      scene.add(o);
    }
    o.position.set(cellX[c], Y(sb.cells[c].layer) + 1.35, cellZ[c]); o.userData.gl.position.set(cellX[c], Y(sb.cells[c].layer) + .1, cellZ[c]);
    fxItems.set(id, { o, c, kind, t: instant ? 1 : 0, ph: Math.random() * 6 });
  }
  function dropItem(id, pop) {
    const it = fxItems.get(id); if (!it) return; fxItems.delete(id);
    it.o.visible = it.o.userData.gl.visible = false; itemPool[it.kind].push(it.o);
    if (pop && inFx(cellX[it.c], cellZ[it.c])) for (let j = 0; j < 9; j++) { const a = j / 9 * 6.28; puff(cellX[it.c], Y(sb.cells[it.c].layer) + 1.2, cellZ[it.c], rnd(.12, .22), Math.cos(a) * 3, rnd(.5, 3), Math.sin(a) * 3, rnd(.4, .7), j % 2 ? fxCol[it.kind] : WHITE, 4, .6); }
  }
  function addStar(c, k0, k1) {
    if (!sb || c < 0 || c >= sb.n || fxStars.has(c)) return;
    const G = fxGeo(); let o = starPool.pop();
    if (!o) { o = { a: mesh(G.disc, G.red, 2), b: mesh(G.disc, G.hot, 3), r: mesh(G.ring, G.red2, 3), s: mesh(G.star, G.starM) }; for (const kk of ['a', 'b', 'r', 's']) scene.add(o[kk]); o.s.scale.setScalar(1.25); }
    const y = Y(sb.cells[c].layer); let h = .09; for (const kk of ['a', 'b', 'r']) { o[kk].position.set(cellX[c], y + h, cellZ[c]); o[kk].visible = true; h += .015; }
    o.a.scale.setScalar(2.7); o.s.visible = false; fxStars.set(c, { o, c, k0, k1, y });
    if (!starSeen) { starSeen = true; emit('star', {}); }
  }
  function dropStar(c, hit) {
    const s = fxStars.get(c); if (!s) return; fxStars.delete(c); for (const kk of ['a', 'b', 'r', 's']) s.o[kk].visible = false; starPool.push(s.o);
    const x = cellX[c], z = cellZ[c];
    if (!hit || !inFx(x, z)) return;
    dustRing(x, s.y, z, 14, 1.7);
    for (let j = 0; j < 12; j++) { const a = j / 12 * 6.28; puff(x, s.y + .6, z, rnd(.16, .3), Math.cos(a) * rnd(3, 6), rnd(2, 5), Math.sin(a) * rnd(3, 6), rnd(.5, .9), j % 3 ? STAR_C : HOT, 8, .5); }
    camShake = Math.max(camShake, camTarget ? .28 * clamp(1 - Math.hypot(x - camTarget.x, z - camTarget.z) / 14, 0, 1) : .16);
    sf('bossHit', 160, { vol: .7 });
  }
  function clearFx() { [...fxItems.keys()].forEach(id => dropItem(id)); [...fxStars.keys()].forEach(c => dropStar(c)); }
  function fxEvent(e, k0) {
    if (e[0] === 4) addItem(e[1], e[2], e[3] ? 1 : 0);
    else if (e[0] === 5) { const it = fxItems.get(e[1]), c = e[2] >= 0 ? byIdx(e[2]) : null; dropItem(e[1], !!c); if (c && it) { sticker(c, 'g' + it.kind, it.kind ? '번개 신발!' : '깃털 발!', 1300); c.av.bounce?.(.4); sf('item', 160, { vol: .7 }); } }
    else if (e[0] === 6) { addStar(e[1], k0, k0 + e[2]); sf('whoosh', 400, { vol: .5 }); }
    else if (e[0] === 7) dropStar(e[1], true);
  }
  function tickFx(dt) {
    fxItems.forEach(it => {
      const u = it.o.userData, l = sb.cells[it.c].layer, on = !sunk[l] && V.tl[it.c] !== 2 && inFx(cellX[it.c], cellZ[it.c]);
      it.o.visible = u.gl.visible = on; if (!on) return;
      it.t = Math.min(1, it.t + dt * 2.6); const s = easeOut(it.t) * (mode0 === 'host' ? 1.3 : 1);
      it.o.scale.setScalar(s); it.o.position.y = Y(l) + 1.35 * s + Math.sin(clock * 2.6 + it.ph) * .12; u.spin.rotation.y = Math.atan2(cam.position.x - it.o.position.x, cam.position.z - it.o.position.z) + Math.sin(clock * 2.2 + it.ph) * .6;   // 늘 카메라 쪽을 보며 살랑
      u.gl.scale.setScalar(s * (.9 + .08 * Math.sin(clock * 5 + it.ph)));
    });
    fxStars.forEach(s => {
      const o = s.o, p = (rt - s.k0) / Math.max(1, s.k1 - s.k0), on = p >= -.1 && !sunk[sb.cells[s.c].layer] && inFx(cellX[s.c], cellZ[s.c]);
      if (p > 1.6) { dropStar(s.c); return; }
      o.a.visible = o.b.visible = o.r.visible = on; if (!on) { o.s.visible = false; return; }
      const q = clamp(p, 0, 1); o.b.scale.setScalar(Math.max(.01, 2.7 * q)); o.r.scale.setScalar(2.78 * (1 + .05 * Math.sin(clock * (10 + q * 16))));
      const f = (p - .55) / .45; o.s.visible = f > 0; if (f <= 0) return;
      const up2 = Math.max(0, 1 - f), x = cellX[s.c] + up2 * 6, y = s.y + .8 + up2 * 17, z = cellZ[s.c] - up2 * 4;
      o.s.position.set(x, y, z); o.s.rotation.set(clock * 7, 0, clock * 9);
      if ((s.tr = (s.tr || 0) + dt) > (QC.low ? .05 : .025)) { s.tr = 0; puff(x + rnd(-.3, .3), y + .4, z + rnd(-.3, .3), rnd(.18, .36), rnd(.4, 1.4), rnd(1, 3), rnd(-1, 0), rnd(.3, .55), Math.random() < .5 ? STAR_C : HOT, 0, -.4); }
    });
  }

  /* ================= 화면 틀 · 카메라 ================= */
  let DW = 1920, DHs = 1080, fs = 1, VW = 1920, VH = 1080, OX = 0, OY = 0, W = 1920, Hh = 1080;
  function band() {
    const b = { x: 0, y: 0, w: DW, h: DHs };
    b.y -= OY; b.h += OY; b.h += OY * .85; b.x -= OX; b.w += OX;
    return b;
  }
  const camS = { pos: new T.Vector3(0, 30, 34), look: new T.Vector3(0, 3, 0), band: band(), fov: 32 };
  let camShake = 0, camK = 1.6, goalCache = null, goalAt = 0, camSnap = true, camMode = mode0, camTarget = null;
  const CAM = { follow: -1, yaw: 0, el: .95, dist: 17, fov: 48, shake: 1, lookAhead: 1.2, k: 7 };
  function applyCam() {
    const b = camS.band; cam.fov = camS.fov; cam.aspect = b.w / b.h;
    cam.setViewOffset(b.w, b.h, -(b.x + OX), -(b.y + OY), VW, VH); cam.updateProjectionMatrix();
    cam.position.copy(camS.pos);
    if (camShake > .001) cam.position.add(_sv.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(camShake * (camMode === 'chase' ? CAM.shake : 1)));
    cam.lookAt(camS.look);
  }
  const _f = new T.Vector3(), _r = new T.Vector3(), _u = new T.Vector3(), _v = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const dirOf = (az, el) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  // 점들이 화면 칸(band)에 다 들어오는 카메라 (방향 dir 고정, 거리·과녁만 찾음)
  function fit(points, dir, b, fov = 32, mx = .9, my = .84, minD = 12, maxD = 120) {
    const aspect = b.w / b.h, tv = Math.tan(fov / 2 * Math.PI / 180), th = tv * aspect;
    const bb = new T.Box3().setFromPoints(points), t = bb.getCenter(new T.Vector3());
    let D = Math.max(minD, bb.getSize(_v).length() * 1.1);
    _f.copy(dir).negate().normalize(); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f).normalize();
    for (let it = 0; it < 12; it++) {
      const c = t.clone().addScaledVector(dir, D);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of points) { _v.subVectors(p, c); const z = Math.max(.5, _v.dot(_f)); const x = _v.dot(_r) / (z * th), y = _v.dot(_u) / (z * tv); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = Math.max((x1 - x0) / 2 / mx, (y1 - y0) / 2 / my);
      t.addScaledVector(_r, cx * D * th).addScaledVector(_u, cy * D * tv);
      D = clamp(D * Math.pow(s, it < 6 ? .8 : 1), minD, maxD);
    }
    return { pos: t.clone().addScaledVector(dir, D), look: t, band: { ...b }, fov };
  }
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const AZ = .2, EL = .86;   // 빔: 약 49° 내려다보기
  let focusPid = null, tension = false;
  // 빔 카메라: 사람들이 모여 있는 곳(가장 북적이는 자리)을 크게 잡는다. 캐릭터 키가 화면의 SHOW_FRAC 아래로 작아지지 않게 거리를 제한하고,
  // 인원이 줄면 남은 친구들이 모두 들어오는 만큼 더 다가간다. 자리는 자꾸 바뀌지 않게 이전 자리를 우선한다.
  function goalHost() {
    const b = band(), pts = [], list = aliveChars();
    const crowd = list.length;
    const hC = (list[0]?.topY || 2.2) * Math.cos(EL);
    const dCap = clamp(hC / (SHOW_FRAC * 2 * Math.tan(16 * Math.PI / 180)), 18, 60) * (tension ? .8 : 1);
    let use = list, maxD = 120;
    if (crowd > 5) {
      const RC = 14, dens = c => { let n = 0; for (const o of list) if (Math.hypot(o.x - c.x, o.z - c.z) < RC) n++; return n; };
      let best = null, bs = -1; for (const c of list) { const d = dens(c); if (d > bs) { bs = d; best = c; } }
      const cur = focusPid && list.find(c => c.pid === focusPid);
      if (!cur || dens(cur) < bs * .75) focusPid = best.pid;
      const f = list.find(c => c.pid === focusPid) || best;
      use = list.filter(o => Math.hypot(o.x - f.x, o.z - f.z) < RC + 2); maxD = dCap;
    } else focusPid = null;
    const mg = (use.length > 12 ? 2.6 : use.length > 4 ? 3.4 : 4.6) * (tension ? .8 : 1);
    for (const c of use) {
      const g = c.mode === 2 ? c.ground : Y(c.layer);
      pts.push(V3(c.x - mg, g - .3, c.z - mg * .8), V3(c.x + mg, g - .3, c.z - mg * .8), V3(c.x - mg, g - .3, c.z + mg * .8), V3(c.x + mg, g - .3, c.z + mg * .8), V3(c.x, g + c.topY + 1.2, c.z));   // 머리 위 이름표까지
    }
    if (!pts.length) { const top = Y(0); pts.push(V3(-9, top - 1, -8), V3(9, top - 1, -8), V3(-9, top - 1, 8), V3(9, top - 1, 8), V3(0, top + 4, 0)); }
    return fit(pts, dirOf(AZ, EL), b, 32, .9, .84, Math.max(tension ? 10 : 13, dCap * (tension ? .55 : .7)), maxD);
  }
  // 폰 카메라: i 번 친구 뒤·위에서 따라간다
  const _look = new T.Vector3(), _pos = new T.Vector3();
  function goalChase() {
    const c = CAM.follow >= 0 ? byIdx(CAM.follow) : null;
    const b = { x: 0, y: 0, w: DW, h: DHs };
    if (!c || !c.vis) return { pos: camS.pos.clone(), look: camS.look.clone(), band: b, fov: CAM.fov };
    const la = CAM.lookAhead * clamp(c.speed / P.VMAX, 0, 1);
    _look.set(c.x + c.dx * la, c.y + c.hop * .5 + .8, c.z + c.dz * la);
    _pos.copy(_look).addScaledVector(dirOf(CAM.yaw, CAM.el), CAM.dist);
    return { pos: _pos.clone(), look: _look.clone(), band: b, fov: CAM.fov };
  }
  function updCam(dt) {
    camShake = isReduced() ? 0 : camShake * Math.pow(.02, dt);
    const t = nowMs(), chase = camMode === 'chase';
    if (!goalCache || t - goalAt > (chase ? 0 : 160)) { goalCache = chase ? goalChase() : goalHost(); goalAt = t; }
    const g = goalCache;
    if (camSnap) { camS.pos.copy(g.pos); camS.look.copy(g.look); camS.fov = g.fov; Object.assign(camS.band, g.band); camSnap = false; }
    else {
      const a = 1 - Math.exp(-dt * (chase ? CAM.k : camK));
      camS.pos.lerp(g.pos, a); camS.look.lerp(g.look, a); camS.fov += (g.fov - camS.fov) * a;
      for (const kk of ['x', 'y', 'w', 'h']) camS.band[kk] += (g.band[kk] - camS.band[kk]) * a;
    }
    camTarget = chase ? camS.look : null;
    applyCam();
  }

  /* ================= 그리기 ================= */
  let raf = 0, lastR = 0, clock = 0, prFactor = 1, frames = [], tagT = 0, shadowT = 0, wCheck = 0, sinkT = 0, cullT = 0, liveCount = 0, active = false, disposed = false, looping = false;
  const stats = { n: 0, sum: 0 };
  const v3 = new T.Vector3();
  const qLevels = () => { prFactor = [1, .8, .8, .66, .55][Math.min(4, Qd.lv)]; k.outline.visible = (Qd.lv >= 2 || QC.ol === 0) ? false : outlineWas; };
  function resize() {
    if (frameDef) {
      W = window.innerWidth || root.clientWidth || frameDef.w; Hh = window.innerHeight || root.clientHeight || frameDef.h;
      DW = window.__frameW === 1440 ? 1440 : frameDef.w; DHs = frameDef.h;
      fs = window.__frameScale || Math.min(W / DW, Hh / DHs);
      VW = W / fs; VH = Hh / fs; OX = (VW - DW) / 2; OY = (VH - DHs) / 2;
      ov.style.width = DW + 'px'; ov.style.height = DHs + 'px';
      ov.style.transform = `translate(${((W - DW * fs) / 2).toFixed(2)}px,${((Hh - DHs * fs) / 2).toFixed(2)}px) scale(${fs})`;
      ov.style.transformOrigin = '0 0'; ov.style.position = 'absolute'; ov.style.left = '0'; ov.style.top = '0'; ov.style.pointerEvents = 'none';
    } else {
      W = root.clientWidth || container.clientWidth || window.innerWidth; Hh = root.clientHeight || container.clientHeight || window.innerHeight;
      DW = VW = W; DHs = VH = Hh; fs = 1; OX = OY = 0;
    }
    const pr = opts.dpr ? opts.dpr : Math.max(.5, Math.min(QC.dpr, window.devicePixelRatio || 1) * prFactor);
    renderer.setPixelRatio(pr); renderer.setSize(W, Hh, false);
    goalCache = null; camSnap = true; chars.forEach(c => { c.tagW = null; }); applyCam();
  }
  let rzRaf = 0;
  const onResize = () => { cancelAnimationFrame(rzRaf); rzRaf = requestAnimationFrame(resize); };
  function frame(tnow) {
    raf = 0; if (disposed || !active || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (frameDef && ((window.__frameScale && window.__frameScale !== fs) || (window.__frameW || frameDef.w) !== DW)) resize();
    let dt = lastR ? (tnow - lastR) / 1000 : 1 / 60; lastR = tnow; const rdt = Math.min(dt, .2); dt = Math.min(dt, .1);
    try { update(dt, tnow, rdt); } catch (e) { console.error('[hexscene]', e); }
    render(rdt, tnow);
    if (autoQ) {
      frames.push(rdt);
      if (frames.length >= 30) {
        const avg = frames.reduce((a, b) => a + b) / frames.length; frames = [];
        if (avg > 1 / 22 && Qd.lv < 4) { Qd.lv++; saveQd(); qLevels(); resize(); console.info('[hexscene] 화질 낮춤', Qd.lv, (avg * 1000).toFixed(1) + 'ms'); }
      }
    }
    stats.n++; stats.sum += rdt;
    try { opts.onFrame && opts.onFrame(rdt); } catch (e) { }
  }
  function render(rdt = 0, tnow = nowMs()) {
    if (useShadow && shadowDirty && (tnow - shadowT > 250)) { shadowDirty = false; shadowT = tnow; renderer.shadowMap.needsUpdate = true; }
    try { renderer.render(scene, cam); } catch (e) { console.error('[hexscene render]', e); }
    try { overlay(rdt); } catch (e) { }
  }
  const _bm = new T.Matrix4(), _bq = new T.Quaternion(), _bs = new T.Vector3(), _bp = new T.Vector3(), _tq = new T.Quaternion(), _ax = new T.Vector3();
  function update(dt, tnow = nowMs(), rdt = dt) {
    clock += dt;
    timeScale += ((tnow < slowUntil ? slowScale : 1) - timeScale) * Math.min(1, dt * 14);
    const sdt = dt * timeScale;   // 슬로모션이 걸리는 시간 (서버 시각·파편·몸짓)
    stepTimeline(tnow);
    // 화면 시각 rt: 서버 틱보다 DELAY 만큼 뒤를 부드럽게 따라간다 (일시정지·시작 전에는 멈춤)
    if (haveTick && H.running && !H.paused) {
      const target = latestK - DELAY, err = target - rt;
      if (err > 16 || err < -8) rt = target; else rt += sdt * 1000 / H.tickMs * (timeScale < .9 ? 1 : 1 + clamp(err, 0, 10) * .12) + (timeScale < .9 ? 0 : err < 0 ? err * Math.min(1, dt * 1.5) : 0);
      rt = Math.min(rt, latestK);
    }
    playPending();
    if (sb) tickFx(dt);
    tickCells(tnow); tickParts(sdt); tickEmotes(dt);
    if (tnow - sinkT > 300) { sinkT = tnow; checkSink(false); }
    stepSink(tnow);
    if (wCheck < tnow) {
      wCheck = tnow + 1000; const w = wantWinter();
      if (w !== winter && H.radii) { winter = w; boardKey = ''; setSkyBg(); buildBoard(H.radii); checkSink(true); emit('season', { winter }); }
    }
    // 반경 밖 구역은 그리지 않는다 (폰)
    if (camTarget && QC.cullR !== Infinity && tnow - cullT > 200) {
      cullT = tnow;
      blocks.forEach(bl => bl.forEach(b => { b.im.visible = Math.hypot(b.cx - camTarget.x, b.cz - camTarget.z) - b.r < QC.cullR; }));
    }
    let bi = 0, ri = 0;
    chars.forEach(c => {
      if (!c.vis) return;
      if (c.moodUntil && tnow > c.moodUntil) setMood(c, 'idle');
      if (c.outAnim) stepOut(c, sdt);
      else { const r = H.running || self ? rowFor(c) : null; if (r) applyRow(c, r, dt); }
      if (!c.vis) return;
      // 멀리 있으면 안 그린다 / 단순 모양으로
      let cull = false, lod = false;
      if (camTarget) { const d = Math.hypot(c.x - camTarget.x, c.z - camTarget.z); cull = d > QC.cullR; }
      if (QC.lodFar !== Infinity) lod = (camTarget ? Math.hypot(c.x - camTarget.x, c.z - camTarget.z) : cam.position.distanceTo(c.root.position)) > QC.lodFar;   // chase 는 따라가는 친구와의 평면 거리, host 는 카메라 거리
      if (cull !== c.culled) { c.culled = cull; c.root.visible = !cull; }
      if (cull) { c.root.position.set(c.x, c.y + c.hop, c.z); return; }
      if (lod !== c.lod) { c.lod = lod; c.av.group.visible = !lod; c.lodMesh.visible = lod; }
      // 몸짓: 달리는 방향으로 몸을 기울이고 그쪽을 본다
      c.sq *= Math.exp(-dt * 11);
      const run = c.rmode === 0 ? clamp(c.speed / P.VMAX, 0, 1) : c.rmode === 1 ? .5 : 0;
      if (c.speed > .3 && c.rmode !== 2) c.yaw += angDiff(c.yaw, Math.atan2(c.dx, c.dz)) * Math.min(1, dt * 12);
      _q.setFromAxisAngle(_yv, c.yaw + c.spin);
      const tilt = c.rmode === 2 ? Math.sin(clock * 22 + c.ph) * .22 : run * .3 + (c.rmode === 1 ? .12 : 0);
      if (tilt > .001 || tilt < -.001) { _ax.set(c.dz, 0, -c.dx).normalize(); _tq.setFromAxisAngle(_ax, tilt); _q.premultiply(_tq); }
      c.holder.quaternion.copy(_q);
      const sq = c.sq, jmp = c.rmode === 1 ? 1 + .14 * Math.sin(c.prog * Math.PI) : 1;
      const sy = c.sy * (1 - sq * .3) * jmp, gs = c.gscale;
      c.holder.scale.set(gs / Math.sqrt(sy), gs * sy, gs / Math.sqrt(sy));
      if (c.rmode === 0 && run > .5 && tnow > (c.stepAt || 0)) { c.stepAt = tnow + 300 + Math.random() * 120; if (nearCam(c, 3)) sf('step', 90, { vol: .35 }); }
      c.av.walk = c.rmode === 0 ? run : 0; c.av.air = c.rmode === 1 ? 1 : 0;
      c.root.position.set(c.x, c.y + c.hop, c.z);
      if (!lod) c.av.tick(sdt, clock);
      if (c.fl && c.rmode < 2 && tnow > (c.fxAt || 0)) {   // 아이템 효과: 발밑에 색 반짝이
        c.fxAt = tnow + (QC.low ? 130 : 70); const fk = c.fl === 3 ? (Math.random() < .5 ? 0 : 1) : c.fl - 1, a = Math.random() * 6.28;
        puff(c.x + Math.cos(a) * .55, c.y + c.hop + .15, c.z + Math.sin(a) * .55, rnd(.12, .22), -c.dx * c.speed * .15, rnd(.6, 1.6), -c.dz * c.speed * .15, rnd(.4, .7), fxCol[fk], 0, .2);
      }
      // 바닥 그림자 · (아래층이면) 위치 고리
      const gy = c.rmode === 2 ? c.ground : Y(c.layer), hh = clamp(c.y + c.hop - gy, 0, 8), sc = gs * Math.max(.3, 1 - hh * .1);
      if (gs > .05 && !c.outAnim && bi < blobIM.userData.cap) { _bq.identity(); _bp.set(c.x, gy + .035, c.z); _bs.set(sc, 1, sc); _bm.compose(_bp, _bq, _bs); blobIM.setMatrixAt(bi++, _bm); }
      if (opts.rings && c.layer >= 1 && !c.outAnim && c.rmode !== 2 && ri < ringIM.userData.cap) {   // 위층 타일에 가려진 아래층 친구 자리 고리 (옵션)
        _bq.identity(); _bp.set(c.x, c.y + c.hop + .05, c.z); _bs.set(.8, 1, .8); _bm.compose(_bp, _bq, _bs); ringIM.setMatrixAt(ri, _bm);
        ringIM.setColorAt(ri, layerCol[Math.min(c.layer, L - 1)]); ri++;
      }
    });
    blobIM.count = bi; blobIM.instanceMatrix.needsUpdate = true;
    ringIM.count = ri; ringIM.instanceMatrix.needsUpdate = true; if (ringIM.instanceColor) ringIM.instanceColor.needsUpdate = true;
    // 멀리 있으면 캐릭터 외곽선을 끈다 (친구가 많을수록 가까운 친구만)
    if (QC.ol > 0 && Qd.lv < 2) {
      const olD = QC.ol === 1 ? 14 : liveCount > 20 ? 34 : liveCount > 12 ? 46 : 64;
      chars.forEach(c => { if (!c.vis || c.culled) return; const d = cam.position.distanceTo(c.root.position), on = c.olOn ? d < olD + 3 : d < olD; if (on !== c.olOn) { c.olOn = on; c.avOl.forEach(o => { o.visible = on; }); } });
    }
    updCam(rdt);
  }
  // ── 이름표 ──
  const tagsOn = c => tagsOpt !== false && c.vis && !c.culled;
  function project(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * VW - OX, (1 - v3.y) / 2 * VH - OY, v3.z]; }
  const placed = [];
  function overlay(rdt) {
    if (tagsOpt === false) return;
    const vis = [];
    chars.forEach(c => {
      if (!c.vis || c.culled) { if (c._t !== 'x') { c.anchor.style.transform = 'translate3d(-9999px,0,0)'; c._t = 'x'; } return; }
      const [x, y, z] = project(c.x, c.y + c.hop + c.topY * c.gscale, c.z);
      const on = z < 1 && x > -200 - OX && x < DW + OX + 200 && y > -100 - OY && y < DHs + OY + 200;
      c.sx = x; c.sy2 = y; c._on = on && c.gscale > .25;
      if (c._on) vis.push(c);
      else if (c._t !== 'x') { c.anchor.style.transform = 'translate3d(-9999px,0,0)'; c._t = 'x'; }
    });
    tagT -= rdt || 0;
    const relayout = tagT <= 0; if (relayout) tagT = .15;
    vis.forEach(c => { c._d = cam.position.distanceTo(c.root.position); });
    vis.sort((a, b) => a._d - b._d || a.idx - b.idx);   // 가까운 친구의 이름표를 먼저 자리 잡는다 (멀리 있는 것이 점으로 줄어듦)
    const maxN = typeof tagsOpt === 'number' ? tagsOpt : tagsOpt === 'all' ? 1e9 : (typeof QC.tags === 'number' ? QC.tags : 1e9);
    vis.forEach((c, j) => {
      if (j >= maxN) { if (c._t !== 'x') { c.anchor.style.transform = 'translate3d(-9999px,0,0)'; c._t = 'x'; } c._on = false; return; }
      const t = `translate3d(${c.sx.toFixed(1)}px,${c.sy2.toFixed(1)}px,0)`;
      if (t !== c._t) { c.anchor.style.transform = t; c._t = t; }
    });
    if (!relayout) return;
    // 이름표끼리 겹치면 위로 한 칸씩 쌓기 (그래도 겹치면 이름 없이 점으로)
    const n = liveCount = aliveN();
    if (frameDef) { ov.classList.toggle('dense', n > 16); ov.classList.toggle('many', n > 24); }
    placed.length = 0;
    vis.forEach((c, j) => {
      if (j >= maxN) return;
      if (c.tagW == null) { const had = c.tag.classList.contains('mini'); if (had) c.tag.classList.remove('mini'); c.tagW = c.tag.offsetWidth || 120; c.tagH = c.tag.offsetHeight || 40; if (had) c.tag.classList.add('mini'); }
      const w = c.tagW + 6, h = c.tagH;
      let dy = 0, okp = false;
      for (let s = 0; s < 3 && !okp; s++) {
        dy = -s * (h + 2);
        const x0 = c.sx - w / 2, y0 = c.sy2 + dy - h;
        okp = !placed.some(b => x0 < b.x1 && x0 + w > b.x0 && y0 < b.y1 && y0 + h > b.y0);
        if (okp) placed.push({ x0, x1: x0 + w, y0, y1: y0 + h });
      }
      c.tag.classList.toggle('mini', !okp);
      if (!okp) dy = 0;
      if (dy !== c.dy) { c.dy = dy; c.tag.style.setProperty('--dy', dy + 'px'); }
    });
  }
  const onVis = () => { if (!document.hidden && active && !raf && !disposed && looping) { lastR = 0; if (haveTick) rt = Math.max(rt, latestK - DELAY); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(onResize); ro.observe(root); window.addEventListener('resize', onResize);
  winter = wantWinter(); setSkyBg(); qLevels(); resize();

  // ── 미리 준비: 모든 재질·효과를 한꺼번에 컴파일 ──
  let warmP = null, prepared = false;
  function warm(sub) {
    let p = null;
    const was = [chunkIM.visible, puffIM.visible]; chunkIM.visible = puffIM.visible = true; chunkDraw = true; chunkIM.count = CHUNK_MAX; puffIM.count = PUFF_MAX;
    const bc = blobIM.count, rc = ringIM.count; blobIM.count = Math.max(1, bc); ringIM.count = Math.max(1, rc);
    try { p = renderer.compileAsync ? renderer.compileAsync(sub || scene, cam, scene) : (renderer.compile(sub || scene, cam, scene), null); } catch (e) { console.warn('[hexscene.warm]', e); }
    finally { chunkIM.visible = was[0]; puffIM.visible = was[1]; blobIM.count = bc; ringIM.count = rc; chunkDraw = false; chunkIM.count = 0; puffIM.count = 0; }
    const seen = new Set(); (sub || scene).traverse(o => { const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => ['map', 'gradientMap'].forEach(kk => { const t = m[kk]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { } } })); });
    return Promise.resolve(p).catch(() => { });
  }

  /* ================= 밖으로 ================= */
  const api = {
    root, overlay: ov, renderer, scene, cam, chars,
    get active() { return active; },
    get running() { return H.running; },
    get quality() { return qlv; },
    setTeamColors(arr) { teamCols = Array.isArray(arr) ? arr : []; chars.forEach(c => updTag(c)); },   // 팀 색 배열(팀 번호 → css 색). 이름표 테두리에 쓴다
    setSeason(s) { seasonOpt = s || 'auto'; wCheck = 0; },
    // 난이도별 이동 물리(hexState.mv: VMAX, JUMP_V, JUMP_T …). 없는 값은 shared/hexmove.js 의 MV 를 쓴다
    setPhysics(mv) { Object.assign(P, MV, mv || {}); },
    // 연습 중: 보간 시계를 돌려 움직임을 보여 주되(setRunning 의 출발 효과 없이) 소리는 끈다
    setLive(on) { H.running = !!on; },
    setQuiet(on) { quiet = !!on; },
    popEmote,
    setTension(on) { tension = !!on; goalCache = null; },
    slowFor(ms = 1800, scale = .35) { if (isReduced()) return; const t0 = nowMs(); slowUntil = Math.max(slowUntil, t0 + ms); slowScale = scale; slowCool = t0 + ms + 600; },
    setReduced(b) { reducedOpt = b === undefined ? undefined : !!b; if (isReduced()) camShake = 0; },
    // hexGo 로 서버 틱 번호가 0 으로 돌아갔을 때: 지금 자리를 새 시계의 시작으로 삼는다 (자리는 그대로)
    rebase() {
      const last = hist[hist.length - 1]; pending = [];
      if (last) { hist = [{ k: 0, rows: last.rows }]; latestK = 0; rt = 0; haveTick = false; }
    },
    setTiming(t = {}) { for (const kk of ['tickMs', 'stepMs', 'fallMs']) if (t[kk] > 0) H[kk] = t[kk]; },
    setRoster,
    // 학생 목록 [{pid,name,avatar,online?,out?}] (들어오고 나감 · 이름·접속·탈락 바뀜). 새 친구는 컴파일해 둔다
    setPlayers(list = []) {
      const seen = new Set(), fresh = [];
      for (const d of list) {
        if (!d || !d.pid) continue; seen.add(d.pid);
        let c = chars.get(d.pid);
        if (!c) { c = buildChar(d); c.i = H.roster.indexOf(d.pid); fresh.push(c); }
        else {
          const ak = a => JSON.stringify(a || {});
          if (ak(c.data.avatar) !== ak(d.avatar)) {
            const vis = c.vis; c.av.dispose(); c.holder.clear();
            c.av = buildAvatar(T, d.avatar || {}); soften(T, c.av.group); c.holder.add(c.av.group); c.lodMesh.visible = false; c.lod = false; c.holder.add(c.lodMesh); bakeInto(c); fresh.push(c); c.vis = vis;
          }
          c.data = { ...c.data, ...d };
        }
        if (d.out && c.i >= 0 && !c.dead && c.rmode !== 2 && !c.outAnim && H.running) c.dead = true;
        updTag(c);
      }
      chars.forEach(c => { if (!seen.has(c.pid)) removeChar(c); });
      if (fresh.length && sb) {
        const sub = fresh.map(c => c.root);
        const run = async () => {
          const vis = fresh.map(c => c.root.visible); fresh.forEach(c => { c.root.visible = true; });
          const p = warm(sub.length === 1 ? sub[0] : scene);
          fresh.forEach((c, i) => { c.root.visible = vis[i]; });
          await p;
        };
        warmP = (warmP || Promise.resolve()).then(run);
      }
    },
    setBoard(radii, tl) { if (!radii) return; H.radii = radii; winter = wantWinter(); setSkyBg(); buildBoard(radii); if (tl) setAllCells(tl); },
    setTiles(tl) { setAllCells(tl); },
    // hexState.fx {items:[[번호,칸,종류]], stars:[[칸,남은 틱]]} | null — 새 판·새로고침 때 통째로 맞춘다 (placeRows 뒤에)
    setFx(fx, tick = 0) {
      clearFx(); starSeen = false; if (!fx || !sb) return;
      fxGeo();
      for (const it of fx.items || []) addItem(it[0], it[1], it[2] ? 1 : 0, true);
      for (const s of fx.stars || []) addStar(s[0], tick - 20, tick + s[1]);
    },
    // hexState.pl 로 친구 자리를 놓고 보간 기록을 이 한 장으로 다시 시작한다 (카운트다운 · 새로고침 복원)
    placeRows(pl, tick = 0) {
      const rows = rowsOf(pl); hist = [{ k: tick, rows }]; pending = []; latestK = tick; rt = tick; haveTick = false;
      chars.forEach(c => { c.protect = false; c.outAnim = null; c.dead = false; });
      placeFromRows(rows); sunk.length = 0; lg.forEach(g => { g.visible = true; g.position.y = 0; }); if (sb) refreshAllCells();
    },
    setRunning(on) { H.running = !!on; if (on) { goalCache = null; camK = 1.6; chars.forEach(c => { c.protect = false; c.gscale = 1; }); sf('go', 0); } },
    setPaused(on) { H.paused = !!on; if (!on && haveTick) rt = Math.max(rt, latestK - DELAY); },
    applyTick,
    // 친구들이 하나씩 통통 나타난다 (카운트다운)
    popIn() {
      let i = 0;
      chars.forEach(c => {
        if (!c.vis) return; c.protect = true; c.gscale = .01;
        tween(.05 * (i++ % 20) + rnd(0, .15), .6, p => { c.gscale = easeOut(Math.min(1, p * 1.5)); c.hop = 4 * .7 * p * (1 - p); }, () => { c.gscale = 1; c.hop = 0; c.protect = false; c.av.bounce?.(.3); });
      });
    },
    // 모두 아래층으로 내려가 비어 있던 위층은 바로 가라앉은 상태로 (새로고침 복원)
    settleSink() { checkSink(true); const t = nowMs(); stepSink(t + 5000); },
    setSelf(i, s) { self = s ? { i, s } : null; },
    setCamera(o = {}) {
      if (o.mode && o.mode !== camMode) { camMode = o.mode === 'chase' ? 'chase' : 'host'; camSnap = true; goalCache = null; }
      for (const kk of ['follow', 'yaw', 'el', 'dist', 'fov', 'shake', 'lookAhead', 'k']) if (o[kk] !== undefined) CAM[kk] = o[kk];
      goalCache = null;
    },
    // 카운트다운 시작 때: 카메라를 멀리서 가까이로 (host)
    introCamera() { camSnap = false; goalCache = null; const g0 = goalHost(); camS.pos.copy(g0.pos).add(_sv.set(0, 6, 10)); camS.look.copy(g0.look); camS.fov = g0.fov; Object.assign(camS.band, g0.band); applyCam(); camK = 1.4; },
    snapCamera() { camSnap = true; goalCache = null; },
    shake(a = .12) { camShake = Math.max(camShake, a); },
    setQuality(q) { qlv = clamp(q | 0, 0, 3); QC = QCFG[qlv]; qLevels(); resize(); },
    // 대기실에서 미리: 판·친구·효과를 다 만들고 컴파일 (화면에는 아직 안 보임)
    async prepare() {
      await (warmP || Promise.resolve());
      if (prepared) return; prepared = true;
      const had = !!sb;
      if (!sb) { winter = wantWinter(); buildBoard([6, 5, 4]); }
      const tmp = []; let i = 0; const ids = sb.layers[0].n;
      chars.forEach(c => { if (!c.vis) { c.x = cellX[(i * 3) % ids]; c.z = cellZ[(i * 3) % ids]; c.y = Y(0); i++; c.root.position.set(c.x, c.y, c.z); c.root.visible = true; tmp.push(c); } });
      spawnChunks(0); puff(0, 0, 0, .3, 0, 0, 0, .01);
      applyCam();
      await warm();
      try { if (useShadow) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); } catch (e) { }
      tmp.forEach(c => { c.root.visible = false; });
      chunks.forEach(c => { c.life = 0; }); puffs.forEach(q => { q.life = 0; });
      for (let j = 0; j < CHUNK_MAX; j++) chunkIM.setMatrixAt(j, ZERO); chunkIM.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < PUFF_MAX; j++) puffIM.setMatrixAt(j, ZERO); puffIM.instanceMatrix.needsUpdate = true;
      if (!had) { sb = null; boardKey = ''; disposeBoard(); }   // 임시 판은 버린다 (진짜 판은 setBoard 에서)
    },
    show() { if (disposed) return; root.style.visibility = ''; resize(); },
    hide() { root.style.visibility = 'hidden'; },
    // 내부 그리기 루프
    start() {
      if (active || disposed) return; active = true; looping = true; root.style.visibility = ''; resize();
      lastR = 0; if (!raf) raf = requestAnimationFrame(frame);
    },
    stop() { active = false; looping = false; cancelAnimationFrame(raf); raf = 0; root.style.visibility = 'hidden'; tweens.length = 0; },
    update, render, resize,
    info() {
      const perL = Array.from({ length: L }, () => ({ left: 0, ppl: 0 }));
      for (let id = 0; id < V.tl.length; id++) if (V.tl[id] !== 2 && !sunk[layerOfCell(id)]) perL[layerOfCell(id)].left++;
      const outs = [];
      chars.forEach(c => { if (c.i >= 0 && !c.dead && c.vis) perL[clamp(c.layer, 0, L - 1)].ppl++; else if (c.i >= 0 && c.dead && !c.outAnim) outs.push(c); });
      outs.sort((a, b) => a.idx - b.idx);
      return { alive: aliveN(), L, pal: HEX_PAL[winter ? 'winter' : 'summer'], perLayer: perL, top: perL.findIndex(p => p.ppl > 0), outs: outs.map(c => c.pid), winter };
    },
    nameOf: pid => nameOf(chars.get(pid)),
    screenPos(pid) { const c = chars.get(pid); if (!c || c.sx == null || !active || !c.vis) return null; return { x: c.sx * fs, y: c.sy2 * fs }; },
    stats() { const r = renderer.info; return { fps: stats.n ? stats.n / stats.sum : 0, frames: stats.n, calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length, q: Qd.lv, quality: qlv, pr: renderer.getPixelRatio(), chars: chars.size, cells: sb?.n || 0, layers: L }; },
    resetStats() { stats.n = 0; stats.sum = 0; },
    _dbg: { H, V, chars, get timeScale() { return timeScale; }, get rt() { return rt; }, get latestK() { return latestK; }, get hist() { return hist; } },
    dispose() {
      if (disposed) return; disposed = true; active = false; tweens.length = 0; cancelAnimationFrame(raf); cancelAnimationFrame(rzRaf);
      ro.disconnect(); window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
      try {
        chars.forEach(c => { try { c.av.dispose(); } catch (e) { } });
        disposeBoard(); chunkIM.dispose(); puffIM.dispose(); if (blobIM) blobIM.dispose(); if (ringIM) ringIM.dispose();
        own.forEach(o => { try { o.dispose(); } catch (e) { } });
        k.outline.visible = outlineWas;
        renderer.dispose(); renderer.forceContextLoss();
      } catch (e) { }
      root.remove();
    },
  };
  return api;
}
