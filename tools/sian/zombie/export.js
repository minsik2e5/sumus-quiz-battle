// 게임 캐릭터를 자세 잡아 블렌더용 모델(glb)로 내보내기. 서버를 켠 뒤: node export.js <포트> <작업 폴더> [이름 정규식]
//   GLTFExporter.js 는 three.js 예제 파일(MIT): GLTF=<파일 경로> 로 알려 줌 (npm pack three → examples/jsm/exporters/GLTFExporter.js)
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw, fs = require('fs'), S = __dirname, [, , port, WORK, only] = process.argv; fs.mkdirSync(WORK + '/glb', { recursive: true });
const G = '#a6ec5c';                                         // 좀비 젤리색
const Z = (animal, x, o) => [{ animal, color: G, eyes: 'dizzy', ...x }, { arms: [.34, -1.62], reach: 1.5, eye: 1.25, run: .9, feet: .7, lean: [.12, .1], ...o }];
const H = (animal, color, x, o) => [{ animal, color, ...x }, { mood: 'wow', arms: [2.35, -.3], run: 1.1, lean: [.16, -.07], lift: .07, ...o }];
const L = {
  h_bunny: H('bunny', '#ffb27a', { hat: 'flowercrown' }), h_penguin: H('penguin', '#6fb4ff', { hat: 'beanie' }, { run: 4.2, lean: [.16, .08] }), h_chick: H('chick', '#ffd84a', { back: 'backpack' }, { run: 2.4 }),
  h_panda: H('panda', '#ffd9d0', { hat: 'cap' }, { run: 4.0, mood: 'happy', arms: [2.5, 0] }), h_fox: H('fox', '#ff9a5a', { outfit: 'scarf' }, { arms: [.7, .9, .7, -1.1] }), h_koala: H('koala', '#b9a4f2', { hat: 'party' }, { run: 4.4, lean: [.18, .1] }),
  h_pig: H('pig', '#ff9dbb', { hat: 'tiara' }, { run: 1.6 }), h_cat: H('cat', '#7fd8f5', { outfit: 'bowtie' }, { run: 4.6 }), h_hamster: H('hamster', '#ffcf9a', { hat: 'bucket' }, { arms: [.7, 1, .7, -1.1], mood: 'happy' }),
  w_cat: [{ animal: 'cat', color: '#ff9dbb', hat: 'party' }, { mood: 'wow', reach: 1.25, arms: [2.1, -.25], lift: .32, lean: [-.08, .1], run: .8 }],
  w_catz: [{ animal: 'cat', color: G, hat: 'party', eyes: 'dizzy', mouth: 'open' }, { eye: 1.25, arms: [1.7, -.2], lift: .32, lean: [-.08, .1], run: .8 }],
  last_bunny: [{ animal: 'bunny', color: '#ffb27a', hat: 'flowercrown' }, { mood: 'wow', arms: [.95, -.55], lean: [-.06, 0] }],
  z_bear: Z('bear', { hat: 'cap', mouth: 'open' }), z_frog: Z('frog', { mouth: 'tongue', face: 'bandage' }, { run: 4, lean: [.1, -.12] }), z_tiger: Z('tiger', { hat: 'party', mouth: 'fang' }, { arms: [.5, -1.45] }),
  z_pig: Z('pig', { mouth: 'open', hat: 'beanie' }, { run: 4, lean: [.14, -.1] }), z_koala: Z('koala', { mouth: 'tongue', face: 'glasses' }, { lean: [.1, .14] }), z_penguin: Z('penguin', { hat: 'wizard' }, { run: 4.1, arms: [.4, -1.75] }),
  z_bunny: Z('bunny', { mouth: 'tongue', face: 'bandage' }, { run: 3.8, lean: [.14, .1] }), z_panda: Z('panda', { mouth: 'open' }, { lean: [.12, -.1] }), z_fox: Z('fox', { mouth: 'open', outfit: 'scarf' }), z_hamster: Z('hamster', { mouth: 'open', hat: 'chef' }, { run: 4 }),
};
(async () => { const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('오류', e.message));
  await p.route('**/zi.html', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(S + '/page.html', 'utf8') }));
  await p.route('**/GLTFExporter.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.GLTF, 'utf8').replace(/from\s+['"][^'"]*three[^'"]*['"]/, "from '/clay/three.module.min.js'") }));
  await p.goto(`http://localhost:${port}/zi.html`); await p.waitForFunction(() => window.READY, null, { timeout: 30000 });
  for (const [n, [sp, o]] of Object.entries(L)) if (!only || n.match(only)) { const s = await p.evaluate(([a, b]) => exportAv(a, b), [sp, o]); fs.writeFileSync(`${WORK}/glb/${n}_idle.glb`, Buffer.from(s, 'base64')); }
  await b.close(); console.log(fs.readdirSync(WORK + '/glb').length + '개'); })();
