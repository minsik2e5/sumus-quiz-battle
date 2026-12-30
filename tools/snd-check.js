// 선부동 게임 소리(public/town-snd.js)를 귀 대신 숫자로 재기: node tools/snd-check.js [wav 를 둘 폴더] [이름 …]
// 이름마다 길이(초) · 크기(LUFS 쯤) · 꼭대기 · 만드는 데 걸린 시간(ms) · 소리 무게(낮음/가운데/높음 %)
const fs = require('fs'), path = require('path'), os = require('os');
(async () => {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'snd-')), 'snd.mjs'); fs.copyFileSync(path.join(__dirname, '../public/town-snd.js'), tmp); const { bake, lufs, SONGS, FX, SR } = await import(tmp), out = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : '', pick = process.argv.slice(3); let bad = 0;
  const wav = (f, L, R) => { const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (R || L)[i])) * 32767), 46 + i * 4); } fs.writeFileSync(f, b); };
  const low = (x, f) => { const a = 1 - Math.exp(-2 * Math.PI * f / SR); let y = 0, z = 0, s = 0; for (const v of x) { y += (v - y) * a; z += (y - z) * a; s += z * z; } return s; };
  for (const k of [...Object.keys(SONGS), ...Object.keys(FX)]) { if (pick.length && !pick.includes(k)) continue; const t = Date.now(), { L, R } = bake(k), ms = Date.now() - t; let pk = 0, nan = 0, e = 0; for (const x of R ? [L, R] : [L]) for (const v of x) { if (!(Math.abs(v) <= 1)) nan++; pk = Math.max(pk, Math.abs(v)); } for (const v of L) e += v * v; const a = low(L, 220), b = low(L, 2200), w = [a, b - a, e - b].map(v => Math.max(0, Math.round(v / e * 100))); if (nan) bad++;
    console.log(k.padEnd(10), (L.length / SR).toFixed(2).padStart(6) + '초', lufs(L, R || L).toFixed(1).padStart(6), 'LUFS  꼭대기', pk.toFixed(2), ' 무게', w.join('/').padEnd(9), ms + 'ms', nan ? '← 깨짐 ' + nan : ''); if (out) wav(path.join(out, k + '.wav'), L, R); }
  process.exit(bad ? 1 : 0);
})();
