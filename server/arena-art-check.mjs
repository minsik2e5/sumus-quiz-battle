// V13.283 검사: 펫 아레나 그림 54장(주문서 68 · 70 · 72 · 73) 붙이기 — arena-ui-art.js · v13283.css · arena-stage.js 바닥 맞춤.
//   - 그림이 다 있고 ARENA_ART에 들어 있다. 스킬 아이콘 28장은 있는 그림으로 만든 것(build-skill-icons.mjs).
//   - 바닥 그림의 테두리 선이 실제 벽(ARENA.FIELD)과 맞는다: 그림은 넓은데 벽에 막히는 곳이 없다.
//   - UI 그림은 묶음을 다 받은 뒤에만 켜진다(못 받으면 예전 CSS 모양). 누르는 자리 · 크기는 그대로.
//   - 렉 방지: 바닥은 이번 판 것 한 장만 미리 받고 한 번만 굽는다. 전투 그림에 blur · filter · 새 움직임 없음.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ARENA, EL_SKILLS } from '../public/modules/arena-rules.js';
import { ARENA_ART } from '../public/modules/arena-art.js';
import { UI_GROUPS, loadArt, uiGroup } from '../public/modules/arena-ui-art.js';

const path = p => fileURLToPath(new URL(p, import.meta.url)), source = p => readFileSync(path(p), 'utf8');

export async function runArenaArtChecks(assert) {
  const ui = source('../public/modules/arena.js'), stage = source('../public/modules/arena-stage.js'), css = source('../public/v13283.css'), art = source('../public/modules/arena-ui-art.js');
  const mod = await import('../public/modules/arena-stage.js');
  const file = n => path(`../public/assets/arena/${n}.webp`), kb = n => statSync(file(n)).size / 1024;

  // 1) 그림
  const FLOORS = ['plaza', 'forest', 'night', 'sky', 'glacier', 'volcano', 'galaxy'];
  const drawn = [...FLOORS.map(k => `floor-${k}`), 'bg-sky', 'bg-glacier', 'bg-volcano', 'bg-galaxy', 'ring-flower', 'ring-rune', 'ring-gold', 'ring-star', 'entry-smoke', 'entry-thunder', 'entry-flame', 'entry-rainbow', 'pose-crown', 'dummy', ...UI_GROUPS.tree,
    'ui2-panel', 'ui2-frame', 'ui2-chip', 'ui2-hudbar', 'ui2-btn-attack', 'ui2-btn-ult', 'ui2-btn-skill', 'ui2-btn-dodge', 'ui2-btn-swap', 'ui2-joy-base', 'ui2-joy-knob', 'ui2-ready-ring', ...['attack', 'ult', 'dodge', 'swap', 'practice', 'deco', 'rank', 'ticket', 'coin', 'lock', 'info', 'exit', 'medal1', 'medal2', 'medal3', 'emote'].map(k => `ui2-ico-${k}`)];
  const icons = [...Object.values(EL_SKILLS).flat().map(k => `ui-s2-${k.id}`), ...['burst', 'boost', 'poison', 'guard'].map(k => `ui-ico-${k}`), ...Object.keys(EL_SKILLS).map(k => `ui-el-${k}`)];
  assert(new Set(drawn).size === 54 && icons.length === 28 && [...drawn, ...icons].every(n => ARENA_ART.has(n) && existsSync(file(n))), 'V13.283 펫 아레나 그림 54장과 스킬 아이콘 28장이 모두 있고 ARENA_ART에 들어 있다');
  assert(drawn.every(n => kb(n) <= 200) && icons.every(n => kb(n) <= 16), 'V13.283 그림 크기: 한 장 200KB 이하, 스킬 아이콘 16KB 이하');
  const urls = [...css.matchAll(/url\(\/assets\/arena\/([a-z0-9-]+)\.webp\)/g)].map(m => m[1]), grouped = new Set(Object.values(UI_GROUPS).flat());
  assert(urls.length > 25 && urls.every(n => grouped.has(n)) && Object.values(UI_GROUPS).flat().every(n => ARENA_ART.has(n)), 'V13.283 CSS가 쓰는 그림은 전부 묶음(UI_GROUPS)에 있다 — 다 받은 뒤에만 켜진다');

  // 2) 바닥 그림의 선 = 실제 벽
  const R = mod.FLOOR_RIM, [fx0, fx1, fy0, fy1] = [ARENA.FIELD.minX, ARENA.FIELD.maxX, ARENA.FIELD.minY, ARENA.FIELD.maxY];
  assert([fx0, fx1, fy0, fy1].every(Number.isFinite) && fx0 - R.x0 === 4 && R.x1 - fx1 === 4 && fy0 - R.y0 === 2 && R.y1 - fy1 === 4, 'V13.283 바닥 테두리 선은 실제 벽에서 펫 몸 반폭(좌우 4 · 위 2 · 아래 4)만큼만 바깥이다: 그림은 넓은데 벽에 막히는 곳이 없다');
  assert(FLOORS.every(k => {
    const a = mod.FLOOR_ART[k], b = mod.floorBox(k), near = (p, q) => Math.abs(p - q) < 1e-9;
    return near(b.x + a.l * b.w, R.x0) && near(b.x + a.r * b.w, R.x1) && near(b.y + a.t * b.h, R.y0) && near(b.y + a.b * b.h, R.y1) && /^#[0-9a-f]{6}$/.test(a.edge) && b.w / b.h > .5 && b.w / b.h < .7;
  }) && mod.floorBox('none') === null, 'V13.283 바닥 7장: 그림마다 잰 테두리 선 네 변이 FLOOR_RIM에 정확히 놓이고 찌그러지지 않는다');
  const base = stage.slice(stage.indexOf('function paintBase()'), stage.indexOf('// 2) 판: 그림자'));
  assert(base.includes('const box = floorBox(floorKey);') && base.includes('if (art?.ok && box)') && base.includes('g.scale(i ? -1 : 1, j ? -1 : 1)') && base.includes('art.asked = true;') && base.includes('art.wait.push(again); setTimeout(() => { art.late = true; if (!art.ok) again(); }, 300);') && base.includes('was.key === floorKey && was.u === U && was.c.width >= floor.width'), 'V13.283 바닥 그림은 구울 때 한 번만 그리고(가장자리는 뒤집어 이음), 0.3초 안에 안 오거나 못 받으면 코드 바닥, 품질만 내려가면 구워 둔 것을 줄여 쓴다');

  // 바닥 그림이 제때 · 늦게 · 아예 안 와도 paintBase가 자기를 되풀이해 부르지 않는다(전체 주소로 다시 기다리면 끝없이 부르던 문제).
  {
    const src = stage.slice(stage.indexOf('  function paintBase()'), stage.indexOf('  // 바닥 그림 + 자국을 바닥 층 캔버스에 합친다'));
    const run = (when, first = false) => {
      const g = new Proxy({}, { get: (t, k) => t[k] ?? (/Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
      const entry = { img: {}, ok: first, wait: [] }, timers = [], log = { paints: 0, composes: 0, waits: 0 };
      const push = entry.wait.push; entry.wait.push = (...f) => { log.waits++; return push.apply(entry.wait, f); };
      const env = { floor: { width: 100, height: 100 }, baked: null, baseC: null, floorKey: '', groundDirty: 0, fs: 1, U: 6, PX: 0, PY: 0, dead: false, TAU: Math.PI * 2, VIEW: { tilt: .85 }, field: { style: {} }, host: { floor: () => { if (++log.paints > 50) throw new Error('되풀이'); return 'plaza'; } },
        mk: (w, h) => ({ width: w, height: h, getContext: () => g }), ARENA_ART, floorImage: () => entry, floorBox: mod.floorBox, FLOOR_ART: mod.FLOOR_ART, composeGround: () => log.composes++, setTimeout: f => timers.push(f), performance, Math };
      const scope = new Proxy(env, { has: (t, k) => typeof k === 'string' && !['Object', 'undefined'].includes(k), get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : k === 'FLOOR_PAD' || k === 'FLOORS' ? tables[k] : globalThis[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } });
      new Function('scope', `with (scope) { ${src.replace('function paintBase()', 'paintBase = function ()')} }`)(scope);
      const arrive = () => { entry.ok = true; for (const f of entry.wait.splice(0)) f(); }, tick = () => { for (const f of timers.splice(0)) f(); };
      env.paintBase(); env.paintBase();
      if (when === 'soon') { arrive(); tick(); } else if (when === 'late') { tick(); arrive(); } else if (when === 'never') { entry.bad = true; entry.wait.length = 0; tick(); }
      return { ...log, art: env.baked?.key === 'plaza' };
    };
    const grab = name => { const i = stage.search(new RegExp(`(export )?const ${name} = \\{`)), j = stage.indexOf('{', i); let d = 0, k = j; do { d += stage[k] === '{' ? 1 : stage[k] === '}' ? -1 : 0; k++; } while (d); return new Function(`return (${stage.slice(j, k)})`)(); };
    const tables = { FLOOR_PAD: grab('FLOOR_PAD'), FLOORS: grab('FLOORS') };
    const ready = run('ready', true), soon = run('soon'), late = run('late'), never = run('never');
    assert(ready.waits === 0 && ready.art && soon.waits === 1 && soon.paints === 3 && soon.art && late.waits === 1 && late.paints === 4 && late.art && never.paints === 3 && !never.art,
      'V13.283 바닥 그림이 제때 · 0.3초 뒤에 · 아예 안 와도 바닥은 정해진 횟수만 그리고 끝없이 되풀이하지 않는다');
  }
  assert(art.includes('.then(b => createImageBitmap(b))') && stage.includes('artBitmap(src)') && stage.includes("if (typeof createImageBitmap !== 'function') return image(src);") && stage.includes('for (const e of imgs.values()) e.img?.close?.();'), 'V13.283 바닥 그림은 다른 스레드에서 풀고, 판이 끝나면 메모리를 돌려준다');

  assert(stage.includes('const all = composed !== baseC; composed = baseC;') && stage.includes('of all ? [[0, 0, ground.width, ground.height]] : dirt)') && stage.includes('if (x1 > x0 && y1 > y0) dirt.push([x0, y0, x1 - x0, y1 - y0]); scar(n);') && stage.includes('dirt.length = 0;'), 'V13.283 → V13.286 자국을 합칠 때는 그 자국이 덮은 칸만 다시 칠한다(전부는 바닥이 바뀐 때 · 아물 때만)');

  // 3) 렉 방지: 이번 판 바닥만 · 묶음마다 클래스 한 번
  assert(ui.includes('const warmFloor = name => { loadArt(`floor-${name}`).then(ok => ok && warmBitmap(artUrl(`floor-${name}`)));') && ui.includes('warmFloor(curBg)') && (ui.match(/warmFloor\(/g) || []).length === 1 && !Object.values(UI_GROUPS).flat().some(n => /^(floor|bg)-/.test(n)), 'V13.283 바닥 그림은 이번 판에 쓰는 한 장만 VS 화면에서 미리 받는다(7장을 한꺼번에 받지 않음)');
  assert(!/blur\(|drop-shadow|backdrop-filter|will-change/.test(css) && [...css.matchAll(/@keyframes [\w-]+\{(.*)\}/g)].every(m => !/(left|top|width|height|box-shadow|background)[\w-]*:/.test(m[1])) && !/\.u-battle[^{]*\{[^}]*animation/.test(css) && css.includes('.ar-lite :is(.ar-board .ar-flow){animation:none}') && css.includes('@media (prefers-reduced-motion:reduce)'),
    'V13.283 새 그림 CSS: blur · filter 없음, 움직임은 transform · opacity만, 전투 화면에는 새 움직임 없음, 저사양 · 움직임 줄이기에서 멈춤');
  assert(!art.includes('setInterval') && !art.includes('requestAnimationFrame') && !/api\(|\/api/.test(art) && (art.match(/fetch\(/g) || []).length === 1, 'V13.283 그림 붙이기는 서버 요청 · 반복 타이머가 없다');

  // 4) 못 받으면 예전 모양 · 같은 그림은 한 번만
  const Old = globalThis.Image; let fail = 'ui2-panel', made = 0;
  globalThis.Image = class { set src(u) { made++; queueMicrotask(() => u.includes(`/${fail}.`) ? this.onerror() : this.onload()); } };
  const cls = [], app = { classList: { add: c => cls.push(c) } };
  try {
    await uiGroup(app, 'lobby'); await uiGroup(app, 'tree');
    const first = cls.join(), n = made; fail = ''; await uiGroup(app, 'lobby');
    assert(first === 'u-tree' && cls.join() === 'u-tree,u-lobby' && made === n + 1 && await loadArt('no-such-art') === false, 'V13.283 한 장이라도 못 받으면 그 묶음은 예전 CSS 모양 그대로, 다시 열 때 못 받은 그림만 다시 받는다');
  } finally { globalThis.Image = Old; }
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => /url\(\/assets/.test(l));
  assert(rules.every(l => /\.u-(lobby|battle|tree)\b/.test(l) || l.startsWith('.ar-board ')) && css.includes('.ar-btn>.ui,.ar-btn>.base,.u2,.ar-board{display:none}'), 'V13.283 그림 CSS는 전부 묶음 클래스(.u-lobby · .u-battle · .u-tree) 안에서만 켜진다');

  // 5) 누르는 자리 · 크기 그대로
  const touch = css.split('\n').filter(l => /^\.u-battle \.ar-(btn(\.\w+)?|stick)\{/.test(l));
  assert(touch.length >= 6 && touch.every(l => !/[{;](width|height|left|top|right|bottom|margin|padding|transform|inset):/.test(l)) && !/pointer-events:auto/.test(css), 'V13.283 전투 버튼 · 조이스틱은 바탕 그림만 바뀐다: 누르는 자리 · 크기 규칙은 건드리지 않음');
  assert(ui.includes('<div class="ar-board" aria-hidden="true">') && ui.includes('data-ar="tree" data-key="${esc(key)}" data-l="${i}" data-b="${n}" ${x.open ? \'\' : \'disabled\'}'), 'V13.283 스킬트리 그림판은 아래 칸과 같은 동작(data-ar="tree")을 쓰고, 잠긴 층은 눌리지 않는다');
  assert(css.includes('.dc-en.core.art:is(.en-smoke,.en-thunder,.en-flame,.en-rainbow){'), 'V13.283 입장 효과 그림이 예전 CSS 모양에 덮이지 않는다');
}
