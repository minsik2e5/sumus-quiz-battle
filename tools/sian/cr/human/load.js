// 진짜 cr.js 를 읽어, 메모리에서만 사람 같은 봇(human.js)을 끼워 불러옴. cr.js 를 고치면 저절로 따라가므로 복사본이 없음
const fs = require('fs'), path = require('path'), Module = require('module'), FILE = path.join(__dirname, '../../../../cr.js');
module.exports = (P) => {
  const src = fs.readFileSync(FILE, 'utf8'), at = '\n  const game = makeGame(ctx, {'; if (src.split(at).length !== 2) throw new Error('cr.js 에서 끼울 자리를 못 찾음');
  const m = new Module(FILE, module); m.filename = FILE; m.paths = Module._nodeModulePaths(path.dirname(FILE));
  m._compile(src.replace(at, '\n  { const H = module.HUMAN({ C, V, B, all, dist, free, cop, misty, way, maps, dash, smoke, whistle, rand }); thinkCop = H.cop(thinkCop); thinkThief = H.thief(thinkThief); }' + at), Object.assign(m, { HUMAN: (S) => require('./human.js')(S, P) }).filename); return m.exports;
};
