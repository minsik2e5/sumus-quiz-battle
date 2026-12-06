// 꾸미기 화면 세리머니 미리보기: 무대 위 캐릭터 그림 자리에 잠깐 three.js 캔버스를 띄워 춤을 보여 준다.
// /shared/emotes.js 의 playEmote(THREE, avatarGroup, id, opts) → {update(dt), stop()} 를 쓴다. 파일이 없거나 실패하면 false.
// 폰 부담을 줄이려고: 춤이 끝나면 캔버스를 숨기고, 잠시 뒤 WebGL 을 놓아 준다.
import { loadClay } from './avatar.js';

let emP = null;
const loadEmotes = () => (emP ||= import('/shared/emotes.js').catch((e) => { console.info('[dance] emotes.js 없음', e?.message || e); return null; }));

const D = { R: null, run: null, idle: 0 };
const DUR = 3.4;  // 초 (emote 가 duration 을 알려 주면 그것)

async function ensure(T, box) {
  if (!D.R) {
    const canvas = document.createElement('canvas');
    canvas.className = 'dance-cv';
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    renderer.setClearColor(0x000000, 0);
    const scene = new T.Scene();
    try {
      const { RoomEnvironment } = await import('/vendor/RoomEnvironment.js');
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    } catch { /* 환경광 없이 */ }
    scene.add(new T.HemisphereLight(0xfff6f8, 0xb9a6d3, 1.4));
    const sun = new T.DirectionalLight(0xfff0e4, 3.2); sun.position.set(3, 6, 6); scene.add(sun);
    const cam = new T.PerspectiveCamera(24, 1, 0.1, 60);
    D.R = { renderer, scene, cam, canvas };
  }
  clearTimeout(D.idle);
  const { renderer, canvas } = D.R;
  if (canvas.parentNode !== box) box.appendChild(canvas);
  const w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  D.R.cam.aspect = w / h; D.R.cam.updateProjectionMatrix();
  return D.R;
}

function release() {
  clearTimeout(D.idle);
  D.idle = setTimeout(() => {
    if (D.run || !D.R) return;
    try { D.R.renderer.dispose(); D.R.renderer.forceContextLoss(); } catch { /* */ }
    D.R.canvas.remove();
    D.R = null;
  }, 5000);
}

/** 지금 춤 멈추기 (그림으로 돌아감) */
export function stopDance() {
  const r = D.run;
  if (!r) return;
  D.run = null;
  try { r.emote?.stop?.(); } catch { /* */ }
  try { r.av?.dispose?.(); } catch { /* */ }
  r.stage?.classList.remove('dancing');
  release();
}

/**
 * imgEl(캐릭터 그림 칸) 이 들어 있는 무대(.stage) 위에서 춤. 반환: true(춤 시작) / false(세리머니 기능 없음)
 */
export async function playDance(imgEl, spec, id) {
  stopDance();
  const stage = imgEl && imgEl.closest('.stage');
  if (!stage) return false;
  const tok = {};
  D.run = tok;
  const [em, clay] = await Promise.all([loadEmotes(), loadClay()]);
  if (D.run !== tok) return true;
  if (!em || typeof em.playEmote !== 'function' || !clay || typeof clay.buildAvatar !== 'function') { D.run = null; return false; }
  let T;
  try { T = await import('three'); } catch { D.run = null; return false; }
  if (D.run !== tok) return true;
  let R, av, emote;
  try {
    R = await ensure(T, stage);
    if (D.run !== tok) { release(); return true; }
    av = clay.buildAvatar(T, spec);
    av.setMood?.('happy');
    av.group.rotation.y = -0.35;
    R.scene.add(av.group);
    av.tick?.(0, 0);
    av.group.updateMatrixWorld(true);
    // 그림(avatarImage)과 같은 크기·자리로 잡는다: 그림 칸 크기/위치를 무대 기준으로 재서 카메라를 맞춘다
    const box = new T.Box3().setFromObject(av.group);
    const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
    const ext = Math.max(sz.x, sz.y) * 0.62 + 0.08;            // 그림 칸 반 높이에 해당하는 월드 크기
    const sr = stage.getBoundingClientRect(), ir = imgEl.getBoundingClientRect();
    const k = sr.height / Math.max(1, ir.height);              // 무대 높이 / 그림 칸 높이
    const half = ext * k;
    const dist = half / Math.tan((R.cam.fov / 2) * Math.PI / 180);
    // 그림 칸 가운데가 무대 가운데에서 얼마나 떨어졌나 (위로 +)
    const offY = ((sr.top + sr.height / 2) - (ir.top + ir.height / 2)) / (sr.height / 2) * half;
    const offX = ((ir.left + ir.width / 2) - (sr.left + sr.width / 2)) / (sr.width / 2) * half * R.cam.aspect;
    const tgt = new T.Vector3(c.x - offX, c.y - offY, c.z);
    R.cam.position.set(tgt.x, tgt.y + dist * 0.18, tgt.z + dist);
    R.cam.lookAt(tgt);
    emote = em.playEmote(T, av.group, id, { avatar: av, scene: R.scene, THREE: T });
  } catch (e) {
    console.warn('[dance] 미리보기 실패', e);
    try { av?.dispose?.(); } catch { /* */ }
    if (D.run === tok) D.run = null;
    stage.classList.remove('dancing');
    release();
    return false;
  }
  Object.assign(tok, { av, emote, stage });
  const dur = Number(emote && emote.duration) > 0 ? Math.min(8, Number(emote.duration) + 0.4) : DUR;
  let last = performance.now(), t = 0, shown = false;
  const frame = (now) => {
    if (D.run !== tok) return;
    if (!document.getElementById('s-join')?.classList.contains('on') || document.hidden) { stopDance(); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    let res;
    try { av.tick?.(dt, t); res = emote && emote.update ? emote.update(dt) : undefined; R.renderer.render(R.scene, R.cam); } catch (e) { console.warn('[dance]', e); stopDance(); return; }
    if (!shown) { shown = true; stage.classList.add('dancing'); }
    if (t >= dur || res === false || (res && res.done)) { stopDance(); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return true;
}
