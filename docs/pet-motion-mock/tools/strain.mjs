// 그물 검사: 장면마다 20초씩 돌려, 그림이 있는 칸이 접히거나(0 아래) 심하게 눌리고 늘어나는 곳이 없는지 본다. node tools/strain.mjs [all]
import { base, open, serve } from './film.mjs';
const all = process.argv[2] === 'all', s = await serve(), b = await open();
const run = async (part, parts) => { const page = await b.newPage(); await page.goto(base(s) + 'rigs/kinds.json'); const r = await page.evaluate(async ([all, part, parts, root]) => {
  const { buildMesh, deform, strain, CELLS } = await import(root + 'engine/pet-rig.js'), { Motion } = await import(root + 'engine/pet-motion.js'), { load, srcOf } = await import(root + 'stage.js'), { ACTIVE_PET_KEYS } = await import(root + '../../public/modules/core.js'), out = [];
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); const keys = (all ? ACTIVE_PET_KEYS : ['cat', 'penguin', 'gumiho']).filter((_, i) => i % parts === part);
  for (const pet of keys) for (const form of [0, 1, 2, 3]) { const info = await load(pet, form, all); if (!all && !info.first) continue;
    for (const [scene, pose] of [['idle', ''], ['pet', 'happy'], ['eat', 'eat'], ['sad', 'sad'], ['cheer', 'cheer']]) { const p = info.has(pose) ? pose : ''; if (pose && !p) continue;
      const img = new Image(); img.src = srcOf(pet, form)(p); await img.decode(); g.clearRect(0, 0, 512, 512); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, 512, 512).data, solid = new Uint8Array(CELLS * CELLS), n = new Uint16Array(CELLS * CELLS); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) if (d[(y * 512 + x) * 4 + 3] > 128) n[(y >> 4) * CELLS + (x >> 4)]++; n.forEach((v, i) => { solid[i] = v > 128; });
      const mesh = buildMesh(info.auto(p), info.kind, info.rig(p)), q = info.auto('').b, m = new Motion({ mood: info.mood, kind: info.kind.k, parts: info.first?.parts || [], calm: Math.min(1, 1.15 * (q[3] - q[1]) / (q[2] - q[0])), size: q[3] - q[1] }); m.setScene(scene); let lo = 9, hi = 0, at = 0; const tip = mesh.chains.map(() => [1e9, -1e9]);
      for (let i = 0; i < 400; i++) { if (scene === 'pet') m.pet(Math.sin(i * .15), 1); m.advance(.05); deform(mesh, m.s); const [a, z, w] = strain(mesh, solid); if (a < lo) { lo = a; at = w; } hi = Math.max(hi, z); mesh.chains.forEach((k, j) => { const v = Math.abs(k.X[8] - k.X[0]) > Math.abs(k.Y[8] - k.Y[0]) ? k.NY[8] : k.NX[8]; tip[j][0] = Math.min(tip[j][0], v); tip[j][1] = Math.max(tip[j][1], v); }); }
      out.push([pet, form, scene, lo, hi, [at % CELLS * 16, (at / CELLS | 0) * 16], tip.map(t => Math.round(t[1] - t[0]))]); } }
  return out; }, [all, part, parts, base(s)]); await page.close(); return r; };
const rows = (await Promise.all([0, 1, 2].map(i => run(i, 3)))).flat(), bad = rows.filter(r => r[3] < .4 || r[4] > 1.9);
for (const r of all ? bad : rows) console.log(r[0], r[1], r[2], `눌림 ${r[3].toFixed(2)} 늘어남 ${r[4].toFixed(2)}`, r[5].join(','), '끝이 움직인 폭', r[6].join(' ')); console.log(`그림 ${rows.length}장 · 0.4배 아래로 눌리거나 1.9배 넘게 늘어난 그림 ${bad.length}장 · 접힌 그림 ${rows.filter(r => r[3] <= 0).length}장`);
await b.close(); s.close();
