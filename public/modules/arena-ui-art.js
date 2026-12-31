// V13.283 펫 아레나 UI 그림(그림 70 · 73, public/assets/arena/ui2-* · tree-*): 묶음이 다 받아지면 #ar-app에 클래스 하나를 붙인다.
//   모양은 전부 v13283.css의 .u-lobby · .u-battle · .u-tree 아래에만 있어서, 그림이 없거나 하나라도 못 받으면 예전 CSS 모양이 그대로 보인다.
//   렉 방지: 같은 그림은 한 번만 받고, 묶음마다 클래스는 한 번만 붙인다(스타일 계산 한 번). 전투 묶음은 대기실 묶음을 다 받은 뒤 · VS 화면 동안 받는다.
import { ARENA_ART } from './arena-art.js';

export const UI_GROUPS = {
  lobby: ['ui2-panel', 'ui2-frame', 'ui2-chip', 'ui2-ico-coin', 'ui2-ico-ticket', 'ui2-ico-lock', 'ui2-ico-info', 'ui2-ico-exit', 'ui2-ico-practice', 'ui2-ico-deco', 'ui2-ico-rank', 'ui2-ico-emote', 'ui2-ico-medal1', 'ui2-ico-medal2', 'ui2-ico-medal3'],
  battle: ['ui2-btn-attack', 'ui2-btn-ult', 'ui2-btn-skill', 'ui2-btn-dodge', 'ui2-btn-swap', 'ui2-joy-base', 'ui2-joy-knob', 'ui2-ready-ring', 'ui2-hudbar', 'ui2-chip', 'ui2-ico-attack', 'ui2-ico-ult', 'ui2-ico-dodge', 'ui2-ico-swap', 'ui2-ico-exit', 'mat-speed'],
  tree: ['tree-bg', 'tree-node', 'tree-node-on', 'tree-lock', 'tree-flow']
};
export const artUrl = name => `/assets/arena/${name}.webp`;
const got = new Map();
// 그림 하나 받기: 있으면 true, 이름이 없거나 못 받으면 false(다음에 다시 받아 본다).
export function loadArt(name) {
  if (!ARENA_ART.has(name)) return Promise.resolve(false);
  let p = got.get(name);
  if (!p) {
    p = new Promise(ok => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => ok(true); im.onerror = () => { got.delete(name); ok(false); };
      im.src = artUrl(name);
    });
    got.set(name, p);
  }
  return p;
}
// 큰 바닥 그림 한 장을 다른 스레드에서 풀어 받기(정적 그림 파일만). 받아 둔 그림은 브라우저 저장소에서 바로 온다.
export const artBitmap = src => fetch(src).then(r => { if (!r.ok) throw new Error('art'); return r.blob(); }).then(b => createImageBitmap(b));
// V13.286 이번 판 바닥 그림은 대진 화면 동안 미리 풀어 두고(한 장만) 무대가 가져간다 — 판이 뜨는 순간 임시 바닥을 그렸다 버리지 않게.
let ahead = null;
export function warmBitmap(src) { if (typeof createImageBitmap !== 'function' || ahead?.src === src) return; dropBitmap(); const p = artBitmap(src); p.catch(() => {}); ahead = { src, p }; }
export function takeBitmap(src) { if (ahead?.src !== src) return null; const { p } = ahead; ahead = null; return p; }
export function dropBitmap() { const old = ahead; ahead = null; old?.p.then(b => b.close()).catch(() => {}); }
export async function uiGroup(app, group) {
  const all = await Promise.all((UI_GROUPS[group] || []).map(loadArt));
  if (app && all.length && all.every(Boolean)) app.classList.add(`u-${group}`);
}
