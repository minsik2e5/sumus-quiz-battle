// V13.283 펫 아레나 스킬 아이콘 28장을 이미 있는 아레나 그림(66 fx-* · 71 mat-*)으로 만든다(새로 그리지 않음).
//   public/assets/arena/ui-s2-<스킬 ②> 16장 · ui-ico-<스킬 ① 종류> 4장 · ui-el-<속성> 8장, 128×128 투명 webp. 그림 70 아이콘처럼 남색 외곽선을 두른다.
//   방패 · 위 화살표 둘은 맞는 그림이 없어 같은 금 · 흰 · 남색 재료로 SVG를 그린다.
// 사용: npm i --no-save sharp 다음에 node docs/asset-requests/runner/build-skill-icons.mjs, 그다음 npm run build:assets
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const sharp = createRequire(import.meta.url)('sharp');
const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../public/assets/arena');
const SIZE = 128, CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

// 검은 배경(더하기) 재료는 밝기를 투명도로 바꾼다.
async function read(name) {
  const { data, info } = await sharp(resolve(dir, `${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (data[3] === 255 && data[0] + data[1] + data[2] < 40) for (let i = 0; i < data.length; i += 4) { const a = Math.max(data[i], data[i + 1], data[i + 2]); data[i + 3] = a; if (a) for (let k = 0; k < 3; k++) data[i + k] = Math.min(255, data[i + k] * 255 / a); }
  return sharp(data, { raw: info }).png().toBuffer();
}
// 조각 하나(넓은 장판은 칸보다 크게 넣고 양옆을 자른다): 돌리기 → 여백 자르기 → size에 맞추기.
async function part(src, size, { rot = 0, hue = 0, sat = 1, bright = 1, flop = false } = {}) {
  let b = typeof src === 'string' && !src.startsWith('<') ? await read(src) : await sharp(Buffer.from(src)).png().toBuffer();
  if (flop) b = await sharp(b).flop().png().toBuffer();
  if (rot) b = await sharp(b).rotate(rot, { background: CLEAR }).png().toBuffer();
  b = await sharp(b).trim({ background: CLEAR, threshold: 40 }).png().toBuffer();
  let s = sharp(b).resize(size, size, { fit: 'inside' });
  if (hue || sat !== 1 || bright !== 1) s = s.modulate({ hue, saturation: sat, brightness: bright });
  return s.png().toBuffer({ resolveWithObject: true });
}
async function icon(out, parts, { outline = true } = {}) {
  const comps = [];
  for (const [src, size, x = 0, y = 0, o] of parts) { const p = await part(src, size, o); if (p.info.width > SIZE) p.data = await sharp(p.data).extract({ left: (p.info.width - SIZE) >> 1, top: 0, width: SIZE, height: p.info.height }).toBuffer(); p.info.width = Math.min(p.info.width, SIZE); comps.push({ input: p.data, left: Math.round(64 + x - p.info.width / 2), top: Math.round(64 + y - p.info.height / 2) }); }
  const body = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: CLEAR } }).composite(comps).png().toBuffer();
  let img = body;
  if (outline) {
    const a = await sharp(body).extractChannel(3).blur(2.2).linear(3.2, -40).raw().toBuffer();
    const edge = await sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: '#0b1233' } }).joinChannel(a, { raw: { width: SIZE, height: SIZE, channels: 1 } }).png().toBuffer();
    img = await sharp(edge).composite([{ input: body }]).png().toBuffer();
  }
  const { size } = await sharp(img).webp({ quality: 84, alphaQuality: 90 }).toFile(resolve(dir, `${out}.webp`));
  console.log(out, `${(size / 1024).toFixed(1)}KB`);
}
const GOLD = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".35" stop-color="#f6c445"/><stop offset=".7" stop-color="#c98612"/><stop offset="1" stop-color="#f8dc7a"/></linearGradient>';
const SHIELD = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><defs>${GOLD}<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3d0ea"/></linearGradient></defs><path d="M60 6 108 22v36c0 28-20 46-48 56C32 104 12 86 12 58V22z" fill="url(#g)"/><path d="M60 19 96 31v28c0 20-14 33-36 42z" fill="#b9c8e8"/><path d="M60 19 24 31v28c0 20 14 33 36 42z" fill="url(#b)"/><path d="M60 38l6.5 13.5L81 53.5 70.5 63.5 73 78 60 71 47 78l2.5-14.5L39 53.5l14.5-2z" fill="url(#g)" stroke="#8a5a10" stroke-width="1.5"/></svg>`;
const BOOST = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><defs>${GOLD}</defs><path d="M60 8 104 52 88 68 60 40 32 68 16 52z" fill="url(#g)"/><path d="M60 19 93 52l-5 5-28-28-28 28-5-5z" fill="#fff" opacity=".85"/><path d="M60 52 104 96 88 112 60 84 32 112 16 96z" fill="url(#g)"/><path d="M60 63 93 96l-5 5-28-28-28 28-5-5z" fill="#fff" opacity=".85"/></svg>`;

const S = 112;
await icon('ui-s2-breath', [['fx-flame-breath', S, 0, 0, { rot: -40 }]]);
await icon('ui-s2-meteor', [['fx-meteor', S]]);
await icon('ui-s2-jet', [['fx-water-jet', S, 0, 0, { rot: -40 }]]);
await icon('ui-s2-bubble', [['fx-bubble', S]]);
await icon('ui-s2-vine', [['fx-vine', S]]);
await icon('ui-s2-petal', [['mat-petal', 62, -24, -20, { rot: -70 }], ['mat-petal', 62, 26, -18, {}], ['mat-petal', 62, 0, 26, { rot: 130 }]]);
await icon('ui-s2-boulder', [['fx-boulder', S]]);
await icon('ui-s2-crack', [['fx-crack-field', 160]]);
await icon('ui-s2-tornado', [['fx-tornado', S]]);
await icon('ui-s2-gale', [['mat-swirl', S], ['mat-leaf', 46]]);
await icon('ui-s2-icefield', [['fx-ice-field', 170]]);
await icon('ui-s2-spear', [['fx-ice-spear', 118, 0, 0, { rot: -42 }]]);
await icon('ui-s2-cloud', [['fx-poison-cloud', 160]]);
await icon('ui-s2-darts', [['mat-shard', 66, -24, -22, { hue: 45, sat: 1.4 }], ['mat-shard', 66, 24, -10, { hue: 45, sat: 1.4 }], ['mat-shard', 66, -8, 26, { hue: 45, sat: 1.4 }]]);
await icon('ui-s2-chain', [['fx-lightning', 120, 0, 0, { rot: -50 }]]);
await icon('ui-s2-clone', [['fx-clone', S], ['mat-star', 56, -14, 4], ['mat-star', 42, 20, -8]]);
await icon('ui-ico-burst', [['fx-crit', 116]]);
await icon('ui-ico-boost', [[BOOST, 96]]);
await icon('ui-ico-poison', [['mat-bubble', 80, -12, 10], ['mat-bubble', 44, 34, -28, { hue: -40 }]]);
await icon('ui-ico-guard', [[SHIELD, 106]]);
await icon('ui-el-flame', [['mat-flame', S]]);
await icon('ui-el-ice', [['mat-frost', S]]);
await icon('ui-el-water', [['mat-drop', 104]]);
await icon('ui-el-leaf', [['mat-leaf', 104]]);
await icon('ui-el-earth', [['mat-rock-a', 104]]);
await icon('ui-el-wind', [['mat-swirl', S]]);
await icon('ui-el-toxic', [['mat-bubble', 100]]);
await icon('ui-el-star', [['mat-star', 116]]);
