// 그림 주문서 76: 나비(cat) 최종 부분 그림 4장(1024×1024). 펫 움직임 시안(docs/pet-motion-mock)의 2단계용.
//   node docs/asset-requests/runner/build-76.mjs
// 만드는 것: 76-nabi-parts.txt(전체), split/ 시트별 파일(76-N …). 앱 그림이 아니라 시안 재료라 slice-map.csv에는 적지 않는다.
// 한 장씩 "기준 그림을 고쳐 그리기"로 받는다: 처음부터 새로 그리면 위치 · 비율이 어긋난다. 그래도 어긋나면 docs/pet-motion-mock/tools/align-parts.py가 맞춘다.
// CLAUDE.md 그림 주문서 규칙 두 가지를 시트마다 넣는다:
//   ① Google Drive의 기존 그림을 열어 그림체를 맞추라 ② 정해진 Drive 폴더에 정확한 파일 이름(76-N.png)으로 저장하라.
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
export const DRIVE = 'SUMUS 나비 부분 그림 76 (Runner용)';
const LIST = '76-nabi-parts.txt';

const SIZE = 'Create ONE square image, 1024×1024 pixels, with a fully TRANSPARENT background (real alpha channel). If you cannot make transparency, use one flat pure green (#00FF00) background instead; never white, never a checkerboard. No shadow on the ground, no text, no letters, no labels, no frame, no watermark. Do not ask me any questions; just generate the image.';
const REF = `STYLE REFERENCE — before drawing, open these two existing pictures in Google Drive, in the folder "${DRIVE}": "76-ref.png" (the finished cat; this is THE picture to match) and "76-guide.png" (the same cat with colored areas and letters that show which part is which; never copy its colors, lines or letters). If the folder is not there, search Google Drive for those exact file names. If you cannot open "76-ref.png", stop and say so instead of guessing. Do NOT use the NABI folder in "SUMUS_PET_SPRITES_ALL_20261002": that is the baby cat.`;
const EDIT = 'This is an EDIT of "76-ref.png", not a new drawing: the parts will be cut out and animated like a paper puppet, so they must fit back together. Match the art style, soft painted fur, thin golden-brown outline, gold glow on the edges, colors, stripes and light of "76-ref.png" exactly. Do not redesign, simplify or beautify the cat.';
const FULL = 'SAME CANVAS: keep everything that stays at exactly the same position, size, angle and shape as in "76-ref.png" (both pictures are 1024×1024 and will be laid on top of each other). Do not move, center, zoom, rotate or mirror it.';
const GRID = 'Lay the picture out as a 2×2 grid: four separate pieces, one centered in each quarter (each quarter is 512×512), with at least 24 empty pixels around every piece. Every piece keeps the same angle and viewing direction as in "76-ref.png"; do not turn or mirror it.';
const DONE = n => `WHEN DONE — upload the finished PNG to Google Drive, into the folder "${DRIVE}", named exactly "${n}.png" (if a file with that name is already there, replace it; if the folder does not exist, create it). Actually save the file to Google Drive; showing the picture in the chat is not enough.`;

export const SHEETS = [
  { no: '76-1', ko: '몸통', lines: [FULL,
    'DRAW ONLY THE BODY of the cat from "76-ref.png". It is a puppet part, like a plush toy body before the head is attached: clean and cute, no cut, no wound, no hole.',
    'REMOVE completely: the tail (area A), the head with both ears (areas B, C, D), the near front leg (area E), the star pendant (area F) and all floating sparkles.',
    'KEEP exactly as they are: the back, the belly, the fluffy chest and neck fur, the gold fur marks, the near hind leg and the middle leg.',
    'PAINT WHAT WAS HIDDEN, with the same fur: (1) the neck goes on upward as a rounded fluffy stump about 90 pixels above the old edge of the head, closed at the top with fur; (2) the rump is round and finished where the tail was; (3) the shoulder and side are finished with grey striped fur where the near front leg was; (4) smooth white chest fur where the star was; (5) the FAR FRONT LEG, which was hidden: one straight white leg under the chest, a little to the right of and behind the old near front leg, slightly darker because it is farther away, with its paw at about the same height as the middle paw. The cat must look able to stand without the near front leg.'] },
  { no: '76-2', ko: '꼬리', lines: [FULL,
    'DRAW ONLY THE TAIL (area A) of the cat from "76-ref.png": the whole big fluffy curled tail with its gold tip, grey stripes and gold glow. Nothing else: no body, no legs, no sparkles.',
    'PAINT WHAT WAS HIDDEN: at the lower right, where the tail goes behind the hip, continue the tail about 110 pixels farther toward the body as a rounded, furry root, so that it can swing without showing a gap.'] },
  { no: '76-3', ko: '머리 네 표정', lines: [GRID,
    'DRAW THE HEAD of the cat from "76-ref.png" (area B) FOUR TIMES, WITHOUT EARS. Each head is about 440 pixels wide. All four heads are identical in size, angle, outline, fur, stripes and gold forehead mark; ONLY the eyes and the mouth change. No neck, no body, no star, no sparkles.',
    'Where each ear was, the skull is finished smoothly with the same short fur (no hole, no stump). The fluffy cheek fur at the bottom left stays, and the bottom edge of the head goes on about 30 pixels lower as soft white fur.',
    'TOP-LEFT: eyes open and small smile, exactly the face in "76-ref.png".',
    'TOP-RIGHT: BLINK. Both eyes gently closed (two soft dark curved lashes, at the place of the eyes), the same small smile.',
    'BOTTOM-LEFT: MEOW. Eyes open exactly as in "76-ref.png", the mouth open in a small happy "meow" with a pink tongue.',
    'BOTTOM-RIGHT: YAWN. Both eyes closed, the mouth wide open in a big sleepy yawn, pink tongue, two tiny rounded fangs. Cute, not scary.'] },
  { no: '76-4', ko: '귀 · 앞다리', lines: [GRID,
    'DRAW FOUR SEPARATE PARTS of the cat from "76-ref.png", each about 440 pixels along its longer side. No head, no body, no star, no sparkles.',
    'TOP-LEFT: the LEFT EAR (area C): the big ear with the pink inside, white inner fur and gold tip. Its base goes on about one fifth longer than the visible ear, as a rounded grey-furred root.',
    'TOP-RIGHT: the RIGHT EAR (area D): the ear with the gold tip. Its base also goes on about one fifth longer, as a rounded furred root.',
    'BOTTOM-LEFT: the NEAR FRONT LEG (area E): the whole leg from the shoulder to the paw, with the dark stripe and gold marks, at the same angle. The shoulder end is a big, round, softly furred shape, larger than the visible area, so that the leg can rotate at the shoulder.',
    'BOTTOM-RIGHT: the SAME FRONT LEG RAISED TO WAVE HELLO: the same length, thickness, fur and marks, bent softly at the elbow, the paw up and turned to the viewer with small pink paw pads. The shoulder end is the same big round shape.'] }
];
export const promptOf = s => [SIZE, REF, EDIT, ...s.lines, DONE(s.no)].join('\n');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(resolve(here, LIST), SHEETS.map(s => `### ${s.no} 나비 ${s.ko}\n${promptOf(s)}`).join('\n\n') + '\n');
  const dir = resolve(here, 'split');
  for (const f of readdirSync(dir).filter(f => /^76-\d+ /.test(f))) unlinkSync(resolve(dir, f));
  for (const s of SHEETS) writeFileSync(resolve(dir, `${s.no} 나비 ${s.ko}.txt`), promptOf(s) + '\n');
  console.log(`[76] ${SHEETS.length}장`);
}
