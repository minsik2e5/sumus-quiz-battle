// V13.283 검사: 펫 아레나 공격 · 움직임 · 필살기 연출(arena-fx-art.js · arena-stage.js · arena.js).
//   - 보기만의 것이다: 판정 · 서버 · 규칙을 부르지 않는다.
//   - 여덟 속성 모두 모든 연출이 오류 없이 그려지고, 한 번에 쓰는 효과 칸 · 그림 수에 상한이 있다.
//   - 렉 방지: 색 그림은 카운트다운에 미리, 재료는 한 프레임에 하나, 투사체는 한 장, 어둡게는 DOM 한 장(투명도만).
import { readFileSync } from 'node:fs';
import { createFxArt } from '../public/modules/arena-fx-art.js';

const source = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const ELS = ['flame', 'ice', 'water', 'leaf', 'earth', 'wind', 'toxic', 'star'];

// 그리기 명령만 세는 가짜 캔버스
function fake() {
  const n = { draw: 0, bad: 0, depth: 0 }, grad = { addColorStop() {} };
  const own = { save() { n.depth++; }, restore() { n.depth--; }, createLinearGradient: () => grad, createRadialGradient: () => grad, drawImage(im, ...a) { n.draw++; if (!im || a.some(v => !Number.isFinite(v))) n.bad++; } };
  const ctx = new Proxy(own, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) n.bad++; t[k] = v; return true; } });
  return { n, ctx };
}
function rig(lite) {
  const { n, ctx } = fake(), fx = [], count = { ring: 0, spark: 0, glow: 0, smoke: 0, debris: 0, stamp: 0, dim: 0 }, pic = { width: 64, height: 64 };
  const F = createFxArt({ ctx, mat: new Proxy({}, { get: () => pic }), mk: (w, h) => ({ width: Math.ceil(w), height: Math.ceil(h), getContext: () => ctx }), tint: () => pic, pal: () => ({ c1: '#ff0000', c2: '#ffff00', c3: '#990000' }), rgb: () => '255,0,0', scale: () => 2, lite: () => lite,
    addFx: (dur, draw) => { const f = { dur, draw }; fx.push(f); return f; }, addRing: () => count.ring++, addSparks: (x, y, k) => { count.spark += k; }, addGlow: (x, y, k) => { count.glow += k; }, addSmoke: (x, y, k) => { count.smoke += k; }, addDebris: (x, y, k) => { count.debris += k; }, addBit() {}, art: () => pic, tilt: .85, stamp: () => count.stamp++, dim: () => count.dim++ });
  return { F, n, fx, count };
}

export async function runArenaFxChecks(assert) {
  const art = source('../public/modules/arena-fx-art.js'), stage = source('../public/modules/arena-stage.js'), ui = source('../public/modules/arena.js'), css = source('../public/v13283.css');
  const at = { x: 200, y: 200 }, to = { x: 320, y: 150 };
  const SHOW = {
    muzzle: (F, el) => F.muzzle(at, 1, 0, el, 1), slash: (F, el) => F.slash(at, .8, -.6, el), hit: (F, el) => { F.hit(at, el, 1); F.hit(at, el, 2); F.hit(at, el, 3); }, beam: (F, el) => F.beam(at, to, el, true),
    stream: (F, el) => F.stream(at, 200, 30, .4, el, { water: 'jet', leaf: 'vine', star: 'chain' }[el] || 'jet', null), quake: (F, el) => F.quake(at, el, true), blast: (F, el) => F.blast(at, el, 90), meteor: F => F.meteor(at, .6, false),
    bloom: (F, el) => F.bloom(at, el, 3), ult: (F, el) => F.ult(at, el, null), ring: (F, el) => F.ring(at, el, 160), line: (F, el) => F.line(at, 300, 40, .3, el), dart: (F, el) => F.dart(20, .3, el), shot: (F, el) => F.shot(200, 200, 30, .5, el, true, 1.2, true, null)
  };
  const bad = [], slots = {}, draws = {};
  for (const lite of [false, true]) for (const el of ELS) for (const [name, run] of Object.entries(SHOW)) {
    const r = rig(lite); try {
      run(r.F, el); let most = 0;
      for (const f of r.fx) for (let q = 0; q < 1; q += .04) { const before = r.n.draw; f.draw(q * f.dur, q); most = Math.max(most, r.n.draw - before); }
      if (r.n.bad || r.n.depth) bad.push(`${name} ${el} 숫자/짝`);
      const k = `${name}${lite ? '-lite' : ''}`; slots[k] = Math.max(slots[k] || 0, r.fx.length); draws[k] = Math.max(draws[k] || 0, most);
    } catch (e) { bad.push(`${name} ${el}: ${e.message}`); }
  }
  assert(!bad.length, `V13.283 여덟 속성 × 연출 ${Object.keys(SHOW).length}가지가 오류 없이 그려진다(좌표는 모두 숫자 · save/restore 짝 맞음)${bad.length ? ': ' + bad.slice(0, 3).join(' / ') : ''}`);
  assert(Object.values(slots).every(n => n <= 6) && Object.values(draws).every(n => n <= 24), 'V13.283 연출 하나가 쓰는 효과 칸은 6 이하, 효과 하나가 한 프레임에 찍는 그림은 24장 이하');
  assert(draws['ult-lite'] <= draws.ult && draws['line-lite'] < draws.line && draws['ring-lite'] < draws.ring, 'V13.283 품질 "낮음"에서는 솟는 것 · 불기둥 수가 줄어든다');
  { const kinds = ELS.map(el => { const r = rig(false); r.F.ult(at, el, null); return r.count.dim; }), r = rig(true); r.F.ult(at, 'flame', null); assert(kinds.every(n => n === 1) && r.count.dim === 0, 'V13.283 필살기 때 바닥이 한 번 어두워진다(낮은 품질에서는 안 함)'); }
  { const r = rig(false); for (let i = 0; i < 50; i++) r.F.shot(200 + i, 200, 30, .5, 'ice', false, i, false, null); const once = r.n.draw; r.F.shot(1, 1, 30, .5, 'ice', false, 1, false, null); assert(once < 60 && r.n.draw === once + 1, 'V13.283 투사체는 각도마다 한 장으로 구워 두고 한 번만 찍는다'); }

  { // 카메라 배율이 조금씩 움직이는 동안에는 새로 굽지 않는다(매 프레임 다시 굽던 실수를 막는다)
    const r = rig(false); let made = 0; const m = z => ({ a: z, d: z, e: 0, f: 0 }), seen = () => { const b = r.n.draw; return () => r.n.draw - b; };
    r.F.shot(1, 1, 30, .5, 'ice', false, 1, false, m(2)); for (let i = 0; i < 200; i++) { const d = seen(); r.F.shot(1, 1, 30, .5, 'ice', false, 1, false, m(1.6 + i * .002)); if (d() > 1) made++; }
    const moving = made; for (let i = 0; i < 200; i++) { const d = seen(); r.F.shot(1, 1, 30, .5, 'ice', false, 1, false, m(1.6)); if (d() > 1) made++; }
    assert(moving === 0 && made === 1, 'V13.283 카메라 배율이 움직이는 동안에는 투사체를 다시 굽지 않고, 멈춘 뒤 한 번만 굽는다');
  }

  // 보기만 · 렉 방지
  assert(!/fetch\(|api\(|\.step\(|ctx\.filter|getImageData|querySelector|new Image\(|arena-rules|Math\.random\(\)\s*\*\s*dmg/.test(art), 'V13.283 연출 파일은 보기만 한다: 서버 · 규칙 · 판정 · 흐림 필터 · 픽셀 읽기 없음');
  assert(art.includes('if (shots.size >= 40) shots.delete(') && stage.includes('if (matStep()) return;') && stage.includes("if (key.startsWith(k + '|')) tintCache.delete(key)"), 'V13.283 구운 투사체는 40장까지, 재료는 한 프레임에 하나씩 바꾸고 그 재료로 만든 색 그림만 버린다');
  assert(ui.includes("...['glow', 'burst', 'streak', 'shot', 'beam', 'slash', 'star', 'core'].map(k => ['fx', el, k])"), 'V13.283 이 판 펫들의 속성 색 그림은 카운트다운 동안 하나씩 미리 만든다');
  assert(ui.includes('<div class="ar-dim" aria-hidden="true"></div>') && /\.ar-field \.ar-dim\{[^}]*opacity:0;pointer-events:none\}/.test(css) && stage.includes('if (!still) dimEl?.animate?.([{ opacity: 0 }'), 'V13.283 어두워지는 막은 DOM 한 장의 투명도만 바꾸고 누르기를 막지 않는다');

  // 움직임: 판정 자리는 그대로, 움직임 줄이기에서는 멈춘다
  const move = stage.slice(stage.indexOf('  function move(p, b, at, dt) {'), stage.indexOf('  function drawPets('));
  assert(!/\bb\.(x|y|hp|dash|stun|slide|cd)\s*[-+*/]?=[^=]/.test(move) && !/\bat\.(x|y)\s*[-+*/]?=[^=]/.test(move), 'V13.283 달리기 · 기울기 · 돌진 모습은 규칙의 자리 · 상태를 바꾸지 않는다');
  assert(move.includes('reduced() || b.slide > 0 || b.stun > 0') && /lunge\([^)]*\) \{ const p = pets\.get\(who\); if \(p && !reduced\(\)\)/.test(stage) && stage.includes('if (!p || reduced()) return; p.entryT'), 'V13.283 움직임 줄이기를 켜면 뛰기 · 내지르기 · 떨어지기를 하지 않는다');
  assert(ui.includes("const by = R.cur[e.by] || R.cur[e.who === 'me' ? 'foe' : 'me']") && ui.includes('stage()?.recoil(e.who, dir, dirY)'), 'V13.283 맞은 펫은 실제로 때린 펫의 반대쪽으로 움찔한다');
}
