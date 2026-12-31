// V13.286 펫 아레나 필살기 큰 장면(arena-ult.js) · 큰 펫 · 렉 줄이기 검사. 가능한 것은 가짜 캔버스로 실제로 그려 본다.
import { readFileSync } from 'node:fs';
import { ARENA } from '../public/modules/arena-rules.js';
import { BAKE_MAX, ULT_IN, createFx } from '../public/modules/arena-ult.js';
import { PET_LOOK, TIERS, VIEW } from '../public/modules/arena-stage.js';

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const EL = ['flame', 'water', 'leaf', 'earth', 'wind', 'ice', 'toxic', 'star'];

// 부른 것을 세는 가짜 캔버스
function canvas() {
  const log = { image: 0, screen: 0, calls: 0 }; let stack = [], m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const own = {
    save() { stack.push({ ...m }); }, restore() { m = stack.pop() || m; }, getTransform: () => ({ ...m }),
    setTransform(a, b, c, d, e, f) { m = typeof a === 'object' ? { ...a } : { a, b, c, d, e, f }; },
    translate(x, y) { m = { ...m, e: m.e + m.a * x, f: m.f + m.d * y }; }, scale(x, y) { m = { ...m, a: m.a * x, d: m.d * y }; }, rotate(r) { m = { ...m, b: r }; },
    createRadialGradient: () => ({ addColorStop() {} }), drawImage() { log.image++; }, fillRect(x, y, w, h) { if (w >= 390 && h >= 800) log.screen++; }
  };
  const ctx = new Proxy(own, { get: (t, k) => k in t ? t[k] : (() => { log.calls++; }), set: (t, k, v) => { t[k] = v; return true; } });
  return { ctx, log, depth: () => stack.length };
}
function rig(tier) {
  const T = TIERS[tier], cv = canvas(), pic = { width: 64, height: 64 }, made = { n: 0 };
  const mat = new Proxy({}, { get: () => pic });
  const pets = new Map(['me', 'foe'].map(who => [who, { sz: 90, drawn: { sx: who === 'me' ? 120 : 260, sy: 400, flip: false } }]));
  const doc = globalThis.document; globalThis.document = { createElement: () => { made.n++; const c = canvas(); return { width: 0, height: 0, getContext: () => c.ctx }; } };
  const FX = createFx({ low: () => T.scale < 2, still: () => false, ctx: cv.ctx, mat, big: () => null, tint: () => pic, view: { k: 1, ox: 0, oy: 0 }, pets, lite: () => T.glow === false, artReady: () => pic, glowAt() {}, spark2() {}, mult: () => T.mult,
    size: () => ({ W: 390, H: 844, S: T.scale, U: 6.5, inset: { top: 60, bot: 200 }, tilt: VIEW.tilt }) });
  return { FX, cv, made, end: () => { globalThis.document = doc; } };
}
const cast = (FX, who, el) => FX.ultIn({ who, el, name: '필살기', nx: 1, ny: 0, from: { x: 120, y: 420 }, to: { x: 260, y: 380 }, plain: false, key: 'a', pic: { width: 512, height: 512 }, pic2: { width: 665, height: 665 }, pad: 1.3, box: null, word: [{ c: {}, w: 20, pw: 30, h: 40 }] });
const frame = (FX, dt, t) => { FX.update(dt); FX.dim(); FX.under(t); FX.over(t); FX.hero(t); };

export async function runArenaUltChecks(assert) {
  const stage = source('../public/modules/arena-stage.js'), ui = source('../public/modules/arena.js'), ult = source('../public/modules/arena-ult.js'), art = source('../public/modules/arena-fx-art.js'), kit = source('../public/modules/arena-ui-art.js'), base = source('../public/v13119.css');

  // 1) 큰 장면: 여덟 속성 × 품질 넷이 끝까지 그려지고, 규칙의 멈춤 시간 안에 끝난다
  let drawn = 0, unbalanced = 0, stuck = 0; const looks = new Set();
  for (const tier of [0, 1, 2, 3]) for (const el of EL) {
    const r = rig(tier); cast(r.FX, 'me', el); let peak = 0;
    for (let t = 0; t < 1.15; t += 1 / 30) { const n = r.cv.log.image + r.cv.log.calls; frame(r.FX, 1 / 30, t); peak = Math.max(peak, r.cv.log.image + r.cv.log.calls - n); }
    if (peak > 3) drawn++; if (tier === 3) looks.add(`${r.cv.log.image}/${r.cv.log.calls}`); unbalanced += r.cv.depth();
    r.FX.ultOut({ who: 'me', to: { x: 260, y: 380 } }); for (let i = 0; i < 12; i++) frame(r.FX, 1 / 30, 1.2); if (r.FX.on) stuck++;
    r.end();
  }
  assert(drawn === 32 && !unbalanced && !stuck && looks.size >= 7 && Math.abs(ULT_IN * 1000 - ARENA.ULT_FREEZE_TICKS * ARENA.TICK_MS) < 1, `V13.286 필살기 큰 장면: 여덟 속성이 저마다 다르게, 품질 네 단계 모두 규칙의 멈춤(1.2초) 안에 끝난다(그려짐 ${drawn}/32 · 모양 ${looks.size})`);

  // 2) 상대 필살기는 화면을 덮지 않는다: 어둠 · 번쩍임 · 큰 펫 없음, 위험한 부채꼴만
  let cover = 0, mark = 0, mineCover = 0;
  for (const el of EL) { const r = rig(3); cast(r.FX, 'foe', el); for (let t = 0; t < 1.6; t += 1 / 30) { r.FX.update(1 / 30); r.FX.dim(); const n = r.cv.log.calls; r.FX.under(t); if (t < 1 && r.cv.log.calls > n) mark++; r.FX.hero(t); if (t > 1.2) r.FX.ultOut({ who: 'foe', to: { x: 1, y: 1 } }); } cover += r.cv.log.screen; r.end(); }
  { const r = rig(3); cast(r.FX, 'me', 'flame'); for (let i = 0; i < 20; i++) frame(r.FX, 1 / 30, i / 30); mineCover = r.cv.log.screen; r.end(); }
  assert(cover === 0 && mark > 100 && mineCover > 0 && art.includes('if (mine && !lite()) dim();') && ui.includes("artName(ULT_ART[el]), mine), mine = e.who === 'me';") && ui.includes('if (mine) washFlash(el, .55, 700);') && ui.includes('if (mine) washFlash(e.el, .6, 640);') && (ui.match(/shakeField\(mine\);/g) || []).length === 2,
    'V13.286 상대 필살기는 화면을 덮지 않고(어둠 · 번쩍임 · 큰 흔들림 없음) 위험한 자리만 바닥에 보인다');
  assert(ult.includes('a - .61, a + .61') && Math.abs(Math.acos(ARENA.ULT_ARC) - .61) < .02, 'V13.286 상대 필살기 부채꼴은 규칙의 각도(ULT_ARC)와 같다');

  // 3) 색 띠 없음 · 규칙은 읽기만
  const cut = ui.slice(ui.indexOf('function cutin('), ui.indexOf('function ultFx('));
  assert(!ui.includes('fx2-cut') && base.includes('.fx2-cut-band{') && cut.includes('stage()?.ultIn({') && cut.includes('stage()?.ultFreeze(ARENA.ULT_FREEZE_TICKS * ARENA.TICK_MS);') && !/R\.sim|\.step\(|\.push\(/.test(cut) && !/import .*arena-(rules|live)/.test(ult) && !/createLinearGradient|\.filter\s*=/.test(ult),
    'V13.286 아레나 필살기에 색 띠가 없고(야차전 띠는 그대로), 큰 장면은 규칙을 건드리지 않으며 그라데이션 띠 · 흐림을 쓰지 않는다');

  // 4) 큰 펫과 맞는 크기
  assert(PET_LOOK === 1.5 && TIERS[0].look === 1.3 && TIERS[1].look === 1.3 && !TIERS[2].look && !TIERS[3].look && stage.includes('const petSize = () => Math.round(VIEW.petUnits * U * (T.look || PET_LOOK));') && stage.includes(`const BODY_U = ${ARENA.BODY};`) && stage.includes('R = BODY_U * U') && !/PET_LOOK|BODY_U/.test(source('../public/modules/arena-rules.js')),
    'V13.286 펫은 1.5배(낮음 이하 1.3배)로 크게 보이고, 발밑 원은 규칙의 맞는 크기(ARENA.BODY)와 같다');

  // 5) 굽기: 처음은 그 자리에, 두 번째에 굽고, 그다음부터 다시 쓴다 · 상한 · 높음은 굽지 않음
  { const r = rig(1), one = k => r.FX.bake(k, 50, 50, 40, 40, 1, () => {}); one('x'); const a = r.made.n; one('x'); const b = r.made.n; for (let i = 0; i < 20; i++) one('x'); const c = r.made.n;
    for (let i = 0; i < 700; i++) for (let j = 0; j < 2; j++) r.FX.bake(`k${i}`, 0, 0, 120, 120, 1, () => {}); const px = r.FX.bakePx; r.end();
    const h = rig(3); for (let i = 0; i < 5; i++) h.FX.bake('x', 0, 0, 40, 40, 1, () => {}); h.end();
    assert(a === 0 && b === 1 && c === 1 && px <= BAKE_MAX && h.made.n === 0, 'V13.286 렉 방지: 되풀이되는 모양만 화면 크기로 한 번 굽고 다시 쓴다(상한 500만 칸), 품질 높음은 굽지 않고 그대로 그린다'); }

  // 6) 그림 풀기는 다른 줄에서, 이번 판 것만
  assert(stage.includes("const decodeOff = im => typeof createImageBitmap === 'function' ? artBitmap(im.src)") && stage.includes('const matImg = (src, fn) =>') && stage.includes('im.close?.();') && kit.includes('let ahead = null;') && kit.includes('dropBitmap();') && ui.includes('for (const f of [...r.me, ...r.foe.team, ...(r.others || []).flatMap(o => o.team)])') && (ui.match(/^ {2}warmPoses\(r\);/gm) || []).length >= 1,
    'V13.286 렉 방지: 펫 · 재료 · 바닥 그림은 다른 줄에서 풀고 다 쓰면 버린다, 자세 그림은 이 판에 나오는 펫 것만 대진 화면 동안 받는다');

  // 7) 품질 조절: 카운트다운의 느린 그리기(1초 20장)를 느린 폰으로 세지 않는다
  assert(stage.includes('if (dt && !resting) { frameLog.push(dt * 1000);') && stage.includes('if (idleDrew && now - idleAt < 400) frameLog.push(now - idleAt);') && stage.includes('const early = !stats.fightAt && slow > .22 && log.length >= 10;') && stage.includes('if (FX.on) return;'),
    'V13.286 품질 조절: 카운트다운 간격은 세지 않아 빠른 폰은 높음을 지키고, 느린 폰은 싸움 전에 내려가며, 필살기 도중에는 바꾸지 않는다');
  assert(stage.includes('render(now); resting = false; } else warmStep();') && stage.includes("else if (kind === 'word') { wordOf(a, b); break; }"), 'V13.286 준비(색 입힌 그림 · 글자)는 카운트다운의 빈 화면마다 하나씩 끝낸다');

  // 8) 이겼을 때
  assert(ui.includes("const cheer = local === 'me' && R.stage && !R.multi && !reduced();") && ui.includes('if (!cheer) banner(') && stage.includes("if (big) FX.winIn(wordOf('승리!', 'star'));") && stage.includes("p.winT > 0 ? 'cheer'"), 'V13.286 1:1에서 이기면 펫이 만세하고 승리! 글자가 뜬다(여러 명 판 · 움직임 줄이기는 배너 그대로)');
}
