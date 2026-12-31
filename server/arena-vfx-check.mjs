// V13.287 펫 아레나 스킬 그림(vfx-<속성>.webp + arena-vfx.js) 검사: 그림 칸 자리 · 새 캔버스 없음 · 미리 받기 · 판정은 그대로.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VFX_ELS, CELLS, INK, SHEET, createVfx } from '../public/modules/arena-vfx.js';
import { FLOORS, FLOOR_LOOK, PET_LOOK, VIEW } from '../public/modules/arena-stage.js';
import { ARENA_ART } from '../public/modules/arena-art.js';
import { ELEMENTS } from '../public/modules/battle-fx.js';
import { ARENA } from '../public/modules/arena-rules.js';

const file = p => fileURLToPath(new URL(`../${p}`, import.meta.url)), text = p => readFileSync(file(p), 'utf8');
// webp 크기(VP8X · VP8L 머리)
function webpSize(path) { const b = readFileSync(path); const k = b.toString('latin1', 12, 16); if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (k === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; }

export function runArenaVfxChecks({ assert }) {
  const vfx = text('public/modules/arena-vfx.js'), stage = text('public/modules/arena-stage.js'), arena = text('public/modules/arena.js');
  let total = 0;
  for (const el of VFX_ELS) {
    const p = file(`public/assets/arena/vfx-${el}.webp`); assert(existsSync(p) && ARENA_ART.has(`vfx-${el}`), `arena vfx: ${el} sheet is shipped and listed`);
    const [w, h] = webpSize(p); total += statSync(p).size; assert(w === SHEET.w && h === SHEET.h, `arena vfx: ${el} sheet is ${SHEET.w}x${SHEET.h}`);
    assert(statSync(p).size <= 500 * 1024, `arena vfx: ${el} sheet stays under 500KB`);
  }
  assert(VFX_ELS.length === 8 && Object.keys(ELEMENTS).every(k => VFX_ELS.includes(k)), 'arena vfx: every element has its own sheet');
  assert(total <= 3200 * 1024, 'arena vfx: the eight sheets stay under 3.2MB together (a match only loads the elements of its own pets)');
  const boxes = Object.entries(CELLS).map(([k, [x, y, w, h, cols, n]]) => [k, x, y, x + w * cols, y + h * Math.ceil(n / cols)]);
  assert(boxes.every(b => b[1] >= 0 && b[2] >= 0 && b[3] <= SHEET.w && b[4] <= SHEET.h), 'arena vfx: every cell stays inside the sheet');
  assert(boxes.every((a, i) => boxes.every((b, j) => j <= i || a[3] <= b[1] || b[3] <= a[1] || a[4] <= b[2] || b[4] <= a[2])), 'arena vfx: cells do not overlap');
  assert(VFX_ELS.every(el => Object.entries(CELLS).every(([k, c]) => k === 'stream' || INK[el]?.[k]?.length === c[5] * 4)), 'arena vfx: every cell has its painted box');
  assert(vfx.includes('FLOOR_CAP = .75, ALL_CAP = 1.6') && stage.includes('vfx.frame();'), 'arena vfx: painted area per frame is capped under two screens');
  // 렉 방지: 싸우는 동안 캔버스 · 그러데이션 · 흐림 · 전체 화면 칠하기를 하지 않는다
  assert(!/createElement|OffscreenCanvas|create(Radial|Linear)Gradient|shadowBlur|\.filter\s*=|fillRect|getImageData/.test(vfx), 'arena vfx: no new canvas, gradient, blur or full-screen fill while fighting');
  assert(vfx.includes('if (!main) a *= clamp(') && vfx.includes('cover.R * .85'), 'arena vfx: overlapping floor lights share one large light');
  assert(arena.includes("preload([`vfx-${el}`])"), 'arena vfx: this match\'s sheets are preloaded during the countdown');
  assert(stage.includes("import { createVfx } from './arena-vfx.js'"), 'arena vfx: the stage draws skills with the sheets');
  // 2차 다듬기(선생님 확인): 줄기가 닿은 뒤에 터진다 · 색 띠 없음 · 터짐과 불길은 펫 뒤 · 보이는 순서만 바꾸고 멈춤 시간 · 판정은 규칙 그대로
  assert(/REACH = \.1;/.test(vfx) && /const REACH_MS = 100;/.test(arena), 'arena vfx: the stream reaches the target in 0.1s on both sides');
  assert(/onReach\(wait, \(\) => hurtNow\(e\)\)/.test(arena) && (arena.match(/onReach\(reach\(/g) || []).length >= 4, 'arena vfx: burst, flash and number wait until the stream arrives');
  assert(!/fx2-cut-band|ar-cut-pet|fx2-cut-lines/.test(arena) && arena.includes('stage()?.cast(e.who') && arena.includes('ms = ARENA.ULT_FREEZE_TICKS * ARENA.TICK_MS'), 'arena vfx: no colour band before an ultimate, and the freeze length is the rule');
  assert(arena.includes("e.kind !== 'atk') stage()?.silhouette(e.who, .15)"), 'arena vfx: a hit pet shows as a white silhouette for 0.15s');
  assert(stage.indexOf('drawCone(sc, who, v[who]') > 0 && stage.indexOf('drawCone(sc, who, v[who]') < stage.indexOf('// 잔상 · 쓰러짐 유령'), 'arena vfx: fire breath is drawn behind the pets');
  assert(Object.keys(FLOORS).every(k => FLOOR_LOOK[k]) && new Set(Object.values(FLOOR_LOOK).map(q => q.e)).size === Object.keys(FLOORS).length, 'arena vfx: every arena keeps its own edge colour');
  // 실제로 불러 본다: 그림이 없으면 예전 연출, 있으면 모든 장면이 오류 없이 그려지고 좌표가 숫자다
  let draws = 0, bad = 0, ready = false; const nums = a => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad++; };
  const ctx = new Proxy({}, { get: (_, k) => k === 'drawImage' ? (...a) => { draws++; nums(a); } : (...a) => nums(a), set: () => true });
  const list = []; let t = 0;
  const V = createVfx({ near: at => at, ctx, art: () => ready ? { width: SHEET.w, height: SHEET.h } : null, tint: () => ({ width: 96, height: 96 }), rgb: () => '1,2,3', pal: () => ({ c1: '#fff' }), lite: () => false, tilt: .7, addFx: (dur, draw, layer = 1, delay = 0) => { const f = { dur, draw, delay }; list.push(f); return f; }, addSmoke: () => {}, stampCell: () => {}, petAt: () => ({ x: 100, y: 100, sz: 65, fx: 1, fy: 0 }), top: () => -100, clock: () => t, screen: () => 1e9 });
  assert(!V.has('flame') && !V.has('leaf'), 'arena vfx: without a sheet the earlier effects are used'); ready = true;
  assert(VFX_ELS.every(el => V.has(el)) && !V.has('none'), 'arena vfx: an unknown element keeps the earlier effects');
  const at = { x: 200, y: 150 }, from = { x: 90, y: 220 };
  for (const el of VFX_ELS) for (const [name, go] of Object.entries({ charge: () => V.charge('me', from, el, .3, 2, 1, 0), buff: () => V.buff('me', el), muzzle: () => V.muzzle(from, 1, 0, el, 'me', 1), jet: () => V.jet('me', from, 200, -.6, el, 90, .7), hit: () => V.hit(at, el, 3), erupt: () => V.erupt(at, el, 3), blast: () => V.blast(at, el, 100), ult: () => V.ult(at, el, from), round: () => V.round(at, el, 120), boom: () => V.boom(at, el, true), rush: () => V.rush('me', el), slash: () => V.slash(at, 1, 0, el), victory: () => V.victory('me', at, el), line: () => V.line(from, 260, 60, -.5, el, 'me'), shot: () => { for (let i = 0; i < 6; i++) V.shot(100 + i * 12, 120, 40, -.4, el, true, 5 + i / 60, true, 'foe', 1); V.ends(5.2); } })) {
    list.length = 0; draws = 0; bad = 0; go(); for (const f of list) f.start?.(); for (const f of list) for (const q of [0, .02, .3, .6, .95, 1]) { t += .001; V.frame(); f.draw(q * f.dur, q); }
    assert(draws > 0 && bad === 0, `arena vfx: ${el} ${name} draws with finite numbers`); assert(list.length <= 24, `arena vfx: ${el} ${name} fits the stage effect list`);
  }
  // 2단계(여덟 속성): 장판 · 묶임도 오류 없이 그려진다. 속성마다 모양이 다르다(색만 바꾼 것이 아니다).
  for (const [id, el] of [['petal', 'leaf'], ['crack', 'earth'], ['icefield', 'ice'], ['cloud', 'toxic'], ['tornado', 'wind']]) { draws = 0; bad = 0; V.frame(); V.zone(id, el, 100, 100, 80, 1.3, 1); assert(draws > 1 && bad === 0, `arena vfx: the ${id} field draws with finite numbers`); }
  draws = 0; bad = 0; V.bind(100, 100, 80, 1); assert(draws === 2 && bad === 0, 'arena vfx: a rooted pet is held by two vines');
  for (const el of VFX_ELS) assert(new RegExp(`el === '${el}'|\\b${el}: \\[\\[`).test(vfx), `arena vfx: ${el} has its own ultimate scene`);
  assert(/washFlash\(el, \.6, 190, true\)/.test(arena) && (arena.match(/, true\); else washFlash/g) || []).length === 1, 'arena vfx: the lightning flash is white, short and happens once');
  assert(PET_LOOK > 1 && PET_LOOK <= 1.5 && VIEW.petUnits === 10 && ARENA.BODY === 4.5 && stage.includes('BODY_U * U * 2'), 'arena vfx: pets look larger while the hit size stays the rule, and the foot ring shows that size');
  assert(stage.includes("vfx.prep(n.slice(4))") && !/mk\(/.test(vfx.slice(vfx.indexOf('zone(id'))), 'arena vfx: field floors are merged once before the fight');
  assert(arena.includes("if (has(el)) list.push(...fx(el, 'glow', 'slash')"), 'arena vfx: the earlier pieces are not prepared for elements that have a sheet');
  const css287 = readFileSync(new URL('../public/v13287.css', import.meta.url), 'utf8'), bannerCss = css287.slice(css287.indexOf('.ar-banner'));
  assert(bannerCss.includes('background:none') && !bannerCss.includes('gradient') && bannerCss.includes('paint-order:stroke fill'), 'arena vfx: the win and faint words have no colour band, only outlined letters');
  assert(/o\.kind === 'status'\) \{\s*if \(d\) \{ x = d\.x \/ 100 \* GW; y = d\.y \/ 100 \* GH \+/.test(stage) && stage.includes('NUM_SLOTS.find('), 'arena vfx: status words sit under the feet, and damage numbers step aside from each other');
}
