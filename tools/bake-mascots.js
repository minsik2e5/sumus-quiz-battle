// 섬 마스코트(문어·꽃게·거북이·복어) 게임별 자세 그림 — 시안과 같은 블렌더 점토로 굽기
//   node tools/bake-mascots.js                → 자세마다 3D 모양(public/clay/mascots3d.js)을 tools/blender/stage/.work/masc/ 에 꺼냄
//   python tools/blender/stage/bake_mascots.py jr|mg|bk|bk-back [샘플 28] → 자세마다 PNG (게임 배경과 같은 빛, 바닥 그림자는 따로)
//   python tools/blender/stage/bake_mascots.py pack                   → public/img/baked/<게임>/mascots[-back].webp + public/clay/mascot.js 의 자리표(SHEETS)
// 모양을 고치거나 아래 자세를 바꾸면 세 줄을 다시. 화면은 mascot.js 의 MASCOT.draw 가 같은 자세(pose)를 부르면 이 그림을 씀 (없으면 예전 실시간 그림)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), net = require('net');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const ROOT = path.join(__dirname, '..'), OUT = path.join(process.env.STAGE_WORK || path.join(__dirname, 'blender/stage/.work'), 'masc');
const E = 0.236, JR = { set: 'jr' }, MG = { set: 'mg' };   // E = 줄넘기 카메라가 내려다보는 각 (높이 4 - .5, 거리 14.5)
const JOBS = [];
// [시트, 종류, 자세, { 장수, ppu(세계 1 = 그림 px), rot(도는 각), tilt(내려다보는 각), at(기준점: 없으면 발밑), shadow, also(같은 그림을 쓰는 다른 자세 이름) } ]
const add = (sheet, kind, pose, o) => { const n = o.frames || 1; for (let i = 0; i < n; i++) JOBS.push({ sheet, kind, pose, f: i, build: Object.assign({}, pose, n > 1 ? { ph: i / n } : null, o.each ? o.each(i) : null), ppu: o.ppu, z: o.z, rot: o.rot || 0, tilt: o.tilt, at: o.at ? o.at(i) : [0, 0, 0], shadow: o.shadow !== false, also: o.also ? Object.assign({}, pose, o.also) : null }); };
// 줄넘기: 몸 + 줄 잡은 팔(손 높이 9단계, 기준점 = 줄 끝). 손 자리 [x, y] 는 jr-host.html JRM 과 같게
const HAND = { octo: { x: .46, y: 1.04, r: .134 }, crab: { x: -.47, y: .974, r: .126 } }, NH = 9, hy = (h, i) => h.y + h.r * (i / (NH - 1) * 2 - 1);
for (const [m, n] of [['idle', 4], ['squint', 1], ['focus', 4], ['dizzy', 2]]) add('jr', 'octo', { ...JR, hat: 'captain', hold: 1, mood: m }, { frames: n, ppu: 250, rot: .26, tilt: E });
add('jr', 'octo', { ...JR, hat: 'captain', hold: 1, wave: 1, mood: 'happy' }, { frames: 4, ppu: 250, rot: .26, tilt: E });
add('jr', 'octo', { ...JR, only: 'arm' }, { frames: NH, ppu: 250, tilt: E, shadow: false, each: (i) => ({ to: [HAND.octo.x, hy(HAND.octo, i)] }), at: (i) => [HAND.octo.x, hy(HAND.octo, i), .18] });
for (const m of ['idle', 'squint', 'focus', 'dizzy', 'happy']) add('jr', 'crab', { ...JR, y: .36, mood: m, claws: { L: 'none', R: m === 'happy' ? 'up' : 'down' } }, { frames: 2, ppu: 240, rot: -.2, tilt: E, each: (i) => ({ step: m === 'happy' ? i : null }) });
add('jr', 'crab', { ...JR, only: 'claw' }, { frames: NH, ppu: 240, tilt: E, shadow: false, each: (i) => ({ y: .36, to: [HAND.crab.x, hy(HAND.crab, i)] }), at: (i) => [HAND.crab.x, hy(HAND.crab, i), .14] });
// 무궁화: 자세 값은 mg-host.html OCTO·CRAB 과 같게
const B = { hat: 'captain', ...MG }, HOT = { ...B, mood: 'look', arms: 'up', eye: 1.2, col: '#ff6e62' }, TM = .2;
add('mg', 'octo', { ...B, mood: 'happy', arms: 'up' }, { frames: 4, ppu: 270, tilt: TM });
add('mg', 'octo', { ...B, mood: 'idle', arms: 'eyes', back: true }, { frames: 4, ppu: 270, rot: Math.PI, tilt: TM });
add('mg', 'octo', HOT, { frames: 4, ppu: 300, tilt: TM });
add('mg', 'octo', { ...B, mood: 'idle', arms: 'eyes', rotY: 2.2 }, { ppu: 270, rot: 2.2, tilt: TM });
add('mg', 'octo', { ...HOT, rotY: 1.1 }, { ppu: 270, rot: 1.1, tilt: TM });
add('mg', 'crab', { ...MG, back: true, y: .3 }, { ppu: 150, rot: Math.PI, tilt: TM });
for (const m of ['focus', 'look']) add('mg', 'crab', { ...MG, mood: m, claws: { L: 'up', R: 'up' }, y: .3 }, { ppu: 150, tilt: TM });
// 바나나킥(폰은 뒷모습만 쓰므로 bk-back 시트를 따로 둠): bk-host-art.js poseOf 와 같게. 폰(bk-play.html shooterPose)은 머리띠 문어를 부르지만 같은 그림을 씀(also)
const BK = { octo: { hat: 'captain', restBoot: true }, crab: { restBoot: true, y: .42 }, turtle: {}, puffer: {} };
for (const k of Object.keys(BK)) {
  add('bk-back', k, { ...BK[k], ...MG, back: true }, { frames: k === 'octo' ? 4 : 1, ppu: 270, rot: Math.PI, tilt: TM, also: k === 'octo' ? { hat: 'band' } : null });
  for (const m of ['focus', 'happy', 'sad', 'idle']) add('bk', k, { ...BK[k], ...MG, mood: m, ...(k === 'crab' && m === 'happy' ? { claws: { L: 'up', R: 'up' } } : null) }, { frames: k === 'octo' && m === 'happy' ? 4 : 1, ppu: 270, rot: -.12, tilt: TM });
}
// 돌아서는 중간 각도 (앞 → 45° → 90° → 135° → 뒤): 그림을 가로로 눌러 돌리면 종잇장처럼 얇아 보여서 실제로 돌려 구움. 자세 값은 bk-host-art.js turnPose 와 같게
for (const k of Object.keys(BK)) for (const [i, r] of [.75, 1.6, 2.4].entries()) add('bk', k, { ...BK[k], ...MG, ...(i < 2 ? { mood: 'focus' } : { back: true }), rotY: r }, { ppu: 270, rot: r, tilt: TM, z: .7 });   // z = 묶을 때 더 줄이기 (0.05초씩만 보임)
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  const srv = spawn('node', ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: port }), stdio: 'ignore' }), url = 'http://127.0.0.1:' + port;
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(url); break; } catch (e) { await new Promise((r) => setTimeout(r, 100)); } }
    const b = await pw.chromium.launch(), p = await b.newPage(); await p.goto(url + '/games.js'); await p.setContent('<body></body>');
    const R = await p.evaluate(async ({ url, jobs }) => {
      const [T, { clayKit }, { BUILDERS }] = await Promise.all([import(url + '/clay/three.module.min.js'), import(url + '/clay/clay.js'), import(url + '/clay/mascots3d.js')]), k = clayKit(T), out = [];
      const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      for (const j of jobs) {
        const g = BUILDERS[j.kind](T, k, j.build), parts = []; g.updateMatrixWorld(true);
        g.traverse((m) => {
          if (!m.isMesh) return; const P = m.geometry.attributes.position, v = new Float32Array(P.count * 3), q = new T.Vector3(), c = m.material.color;
          for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); v[i * 3] = q.x; v[i * 3 + 1] = -q.z; v[i * 3 + 2] = q.y; }   // three(y 위) → 블렌더(z 위)
          const ix = m.geometry.index ? new Uint32Array(m.geometry.index.array) : Uint32Array.from({ length: P.count }, (_, i) => i);
          parts.push({ v: b64(v), i: b64(ix), c: [c.r, c.g, c.b], basic: !!m.material.isMeshBasicMaterial, rough: m.material.roughness ?? 1, metal: m.material.metalness || 0 });
        });
        out.push(parts);
      }
      return out;
    }, { url, jobs: JOBS });
    R.forEach((parts, i) => fs.writeFileSync(path.join(OUT, i + '.json'), JSON.stringify(parts)));
    // 자세 이름표: mascot.js 의 canon() 과 같은 규칙 (장수·ph 빼고 이름순)
    fs.writeFileSync(path.join(OUT, 'jobs.json'), JSON.stringify(JOBS.map((j, i) => ({ id: i, sheet: j.sheet, key: canon(j.kind, j.pose), also: j.also ? canon(j.kind, j.also) : undefined, f: j.f, ppu: j.ppu, z: j.z, rot: j.rot, tilt: j.tilt, at: j.at, shadow: j.shadow })), null, 0));
    console.log(OUT, JOBS.length + '장', [...new Set(JOBS.map((j) => j.sheet))].map((s) => s + ' ' + JOBS.filter((j) => j.sheet === s).length).join(' · ')); await b.close();
  } finally { srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
function canon(kind, pose) { const s = (o) => Object.keys(o).filter((k) => k !== 'frames' && k !== 'ph' && o[k] != null).sort().map((k) => k + ':' + (typeof o[k] === 'object' ? '{' + s(o[k]) + '}' : o[k] === true ? 1 : o[k])).join(','); return kind + '|' + s(pose); }
