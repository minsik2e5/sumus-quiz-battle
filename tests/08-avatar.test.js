// 말랑 캐릭터(av): 입장할 때 보낸 캐릭터를 정리해서 저장·전달, 게임을 옮겨도 그대로, 봇도 동물
const { assert, connect, ask, waitFor, createSession, hostFor, KIND, URL } = require('./lib');
const { cleanAv } = require('../avatar');

const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
async function join(kind, pin, name, av, pid) {
  const s = await connect();
  const r = await ask(s, KIND[kind].join, { pin, name, pid, av });
  assert.equal(r.ok, true, kind + ' join: ' + JSON.stringify(r));
  return r;
}
const okAv = (a) => a && ANIMALS.includes(a.animal) && (Number.isInteger(a.color) || /^#[0-9a-f]{6}$/.test(a.color));

module.exports = [
  { name: 'cleanAv keeps known shape only', async fn() {
    assert.equal(cleanAv(null), null);
    assert.equal(cleanAv({ animal: 'dragon' }), null);
    assert.equal(cleanAv([1]), null);
    assert.deepEqual(cleanAv({ animal: 'fox', color: 3, hat: 'wizard', face: 'none', evil: 'x', outfit: '<script>' }), { animal: 'fox', color: 3, hat: 'wizard' });
    assert.deepEqual(cleanAv({ animal: 'cat', color: '#ABCDEF', outfit: 'vest', vestColor: '#FF0000', vestNum: '12' }), { animal: 'cat', color: '#abcdef', outfit: 'vest', vestColor: '#ff0000', vestNum: 12 });
    assert.deepEqual(cleanAv({ animal: 'cat', color: 99 }), { animal: 'cat', color: 0 });
  } },

  { name: 'join with av in all 4 games → me.av cleaned; no av → random animal; carry to other game', async fn() {
    const s = await createSession({ first: 'quiz' });
    const av = { animal: 'panda', color: 5, hat: 'beanie', junk: 'x' };
    let h = await hostFor(s, 'quiz');
    for (const k of ['quiz', 'mg', 'jr', 'bk']) {
      if (k !== 'quiz') { await ask(h, 'sess:switch', k); h = await hostFor(s, k); }
      const r = await join(k, s.pin, '판다' + k, av);
      assert.deepEqual(r.me.av, { animal: 'panda', color: 5, hat: 'beanie' }, k);
      const n = await join(k, s.pin, '없음' + k, undefined);
      assert.ok(okAv(n.me.av), k + ' random av');
    }
    // 퀴즈에서 들어온 학생이 무궁화로 넘어가면(같은 pid, av 없이) 캐릭터 그대로
    await ask(h, 'sess:switch', 'quiz'); h = await hostFor(s, 'quiz');
    const q = await join('quiz', s.pin, '여우', { animal: 'fox', color: 1 });
    await ask(h, 'sess:switch', 'mg'); h = await hostFor(s, 'mg');
    const m = await join('mg', s.pin, '', undefined, q.pid);
    assert.deepEqual(m.me.av, { animal: 'fox', color: 1 });
    // 다시 들어오며 캐릭터를 바꾸면 바뀜
    const m2 = await join('mg', s.pin, '', { animal: 'frog', color: 3 }, q.pid);
    assert.deepEqual(m2.me.av, { animal: 'frog', color: 3 });
  } },

  { name: 'bots get animals in all 4 games', timeout: 15000, async fn() {
    const s = await createSession({ first: 'quiz' });
    let h = await hostFor(s, 'quiz');
    for (const [k, pre] of [['quiz', 'host'], ['mg', 'mg'], ['jr', 'jr'], ['bk', 'bk']]) {
      if (k !== 'quiz') { await ask(h, 'sess:switch', k); h = await hostFor(s, k); }
      const rev = KIND[k].roster;
      const got = waitFor(h, rev, (r) => r.filter(p => p.bot).length >= 3);
      h.emit(pre + ':bots', 3);
      const r = await got;
      assert.ok(r.filter(p => p.bot).every(p => okAv(p.av)), k + ' bot av');
    }
  } },
];
