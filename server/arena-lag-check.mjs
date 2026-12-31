// V13.286 검사: 펫 아레나에서 스킬을 쓸 때 끊기지 않게 — 싸움 중에는 새 그림을 만들지 않고, 미리 만들어 올려 둔 것을 찍기만 한다.
import { readFileSync } from 'node:fs';
const source = p => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

export async function runArenaLagChecks(assert) {
  const stage = source('../public/modules/arena-stage.js'), art = source('../public/modules/arena-fx-art.js'), ui = source('../public/modules/arena.js'), kit = source('../public/modules/arena-ui-art.js'), fps = source('../public/modules/arena-fps.js'), app = source('../public/app.js');
  // 1) 미리 올리기: 만든 그림마다 keep → 카운트다운 화면에서 한 점 크기로 한 번씩 찍는다(사파리는 처음 찍을 때 그래픽 메모리로 올린다)
  assert(stage.includes('keep = c => { if (!stats.fightAt && c) upQ.push(c); return c; };') && stage.includes('ctx.drawImage(c, 0, 0, 1, 1)') && stage.includes('if (resting && upQ.length) { ctx.setTransform(1, 0, 0, 1, 0, 0); upload(6); }') && (stage.match(/\bkeep\(/g) || []).length >= 10 && art.includes('cache.set(key, c); keep?.(c);'),
    'V13.286 스킬 · 숫자 · 글자 · 펫 그림은 카운트다운 동안 무대에 한 번씩 찍어 미리 올려 둔다(싸움 중 첫 찍기로 멈칫하지 않게)');
  assert(stage.includes('floorImage(`/assets/arena/${name}.webp`); if (!e?.ok) return null;') && stage.includes("const decodeOff = im => typeof createImageBitmap === 'function' ? artBitmap(im.src)") && stage.includes('const matImg = (src, fn) =>') && stage.includes('im.close?.();') && stage.includes('for (const e of imgs.values()) e.img?.close?.();'),
    'V13.286 스킬 · 재료 · 펫 그림은 다른 줄에서 풀고(ImageBitmap), 다 쓰면 버린다');
  // 2) 준비는 카운트다운 안에: 쉬는 화면마다 하나씩, 다음 순서 펫 · 흰 그림 · 상태 색까지
  assert(stage.includes('else { speedStep(); warmStep(); const f = !stats.fightAt && (jobs.shift() || later.shift()); if (f) f(); }') && ui.includes('R.stage?.prep(') && ui.indexOf('R.stage?.prep(') < ui.indexOf('R.stage?.preload([name])') && stage.includes("for (const k of ['poison', 'slow']) job(") && stage.includes("white: silhouette(body, '#fff')"),
    'V13.286 준비는 카운트다운의 쉬는 화면마다 하나씩: 다음 순서 펫의 자세 · 맞을 때 흰 그림 · 중독 · 느려짐 색까지 싸움 전에 끝낸다');
  assert(ui.includes("list.push(['smoke', k])") && ui.includes("list.push(['glow', 0, el])") && ui.includes("['text', 'FIGHT!', 'go']") && ui.includes("['bit', -1, el]") && stage.includes('warmQ.length = 0; warmQ.push(...warmAll);'),
    'V13.286 조각 · 연기 · 번짐 · 카운트 글자도 미리 만들고, 품질 단계가 바뀌면 다시 몇 개씩 만들어 둔다');
  assert(!/mk\(4, 4\)\.getContext\('2d'\);? m\.font|m = mk\(4, 4\)/.test(stage) && (stage.match(/mk\(4, 4\)/g) || []).length === 1, 'V13.286 글자 너비는 칸 하나로 잰다(글자마다 새 캔버스를 만들지 않음)');
  // 3) 매 프레임 그리는 길에 새 캔버스 · 픽셀 읽기가 없다
  const draw = stage.slice(stage.indexOf('  function render(now, f) {'), stage.indexOf('/* ---------- 품질 자동'));
  assert(draw.length > 5000 && !draw.includes('getImageData') && !draw.includes("createElement(") && !/shadowBlur|\.filter\s*=/.test(stage + art), 'V13.286 그리는 동안 픽셀 읽기 · 그림자 흐림 · 필터를 쓰지 않는다');
  // 4) 투명한 여백은 칠하지 않는다
  assert(stage.includes('const inked = (c, x, y, w, h, g = ctx) => { const B = c.nb;') && stage.includes('c.nb = src.nb;') && art.includes('const draw = inked ||'), 'V13.286 그림이 있는 칸만 찍는다(투명한 여백을 칠하지 않음, 보이는 모습은 같음)');
  // 5) 품질 판단: 카운트다운 간격(1초 20장)을 느린 폰으로 세지 않는다 · 캔버스 배율은 2 이하
  assert(stage.includes('if (dt && !resting) frameLog.push(dt * 1000);') && stage.includes('if (idleDrew && !busy && now - bornAt > EARLY_SKIP && now - idleAt < 400) frameLog.push(now - idleAt);') && stage.includes('if (speedMs.length >= 9) return;') && stage.includes('if (speedMs.length === 9 && auto && tier > 1 && [...speedMs].sort((a, b) => a - b)[4] > SLOW_SPEED) setTier(1);') && stage.includes('if (settle) { settle = false; return; }') && stage.includes('stats.fightAt && (hard || mild) && stats.frames > 60') && stage.includes('if (freezeT > 0) return;'),
    'V13.286 품질 판단: 카운트다운 간격은 세지 않아 판을 여는 순간 · 준비 작업의 한 번짜리 멈춤으로는 내려가지 않고, 계산이 정말 느린 폰만 싸움 전에 내려가며, 단계를 바꾼 직후 1초는 세지 않고(연달아 최저까지 떨어지지 않게), 필살기 도중에는 바꾸지 않는다');
  assert(stage.includes('Math.min(window.devicePixelRatio || 1, T.scale)') && !/scale: (2\.[1-9]|[3-9])/.test(stage), 'V13.286 화면 배율이 3이어도 무대 캔버스는 2배까지만');
  assert(kit.includes('let ahead = null;') && kit.includes("dropBitmap(); const p = artBitmap(src);") && stage.includes('(takeBitmap(src) || artBitmap(src))'), 'V13.286 미리 푼 바닥 그림은 한 장만 들고 있는다');
  assert(art.includes('if (bare?.()) return;') && stage.includes('bare: () => tier === 0'), 'V13.286 스킬의 빛 번짐 · 흰 심지는 낮음에서도 그린다(최저에서만 뺌)');
  const perf = source('../docs/arena-perf.mjs');
  assert(perf.includes("process.argv.includes('--count')") && perf.includes('c.canvases > 8 || c.first_mpx > 1.5 || c.paint_avg > .5'), 'V13.286 docs/arena-perf.mjs --count: 싸우는 동안 새 캔버스 · 처음 찍는 그림 · 칠한 넓이 상한');
  // 6) 렉 확인 표시: 평소 꺼짐 · 서버로 보내지 않음 · 켰을 때만 파일을 받음
  assert(app.includes("get('arenafps'); if (v !== null) sessionStorage.setItem('sumus-arenafps', v === '0' ? '0' : '1');") && ui.includes("if (fpsOn()) import('./arena-fps.js')") && !/from '\.\/arena-fps\.js'/.test(ui) && !/\bapi\(|fetch\(|sendBeacon|XMLHttpRequest|localStorage/.test(fps) && fps.includes('worst.length = Math.min(worst.length, 3)') && fps.includes('now - f.t < KEEP_MS'),
    'V13.286 렉 확인 표시(?arenafps)는 기본 꺼짐, 서버로 아무것도 보내지 않고 켰을 때만 파일을 받는다');
}
