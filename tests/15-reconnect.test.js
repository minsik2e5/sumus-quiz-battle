// 실제 수업 상황: 게임 중에 학생 와이파이가 끊겼다 다시 들어오거나(같은 pid), 선생님 화면을 새로고침(hostKey 로 resume)해도
// 같은 사람으로 이어지는지 — 10게임 모두 (이름·색·팀·점수 유지, 명단에 두 번 안 생김)
const { assert, ask, waitFor, sleep, createSession, hostFor, phone, lastOf, KIND, COLORS } = require('./lib');

const START = { quiz: (h) => h.emit('host:next'), mg: (h) => h.emit('mg:start'), jr: (h) => h.emit('jr:start'), bk: (h) => h.emit('bk:start') };
const BOTS = { quiz: 'host:bots' };
const keep = (e) => ({ name: e.name, color: e.color, team: e.team, score: e.score, animal: e.av && e.av.animal });

module.exports = ['quiz', 'mg', 'jr', 'bk', 'tw', 'nc', 'ch', 'rx', 'ld', 'dr'].map((kind) => ({
  name: `${kind}: student drops & rejoins mid-game, teacher screen refresh → same player, game goes on`, timeout: 20000, async fn() {
    const K = KIND[kind];
    const Q = { text: 'Q', options: [{ text: 'a' }, { text: 'b' }], answer: 0, time: 20 };
    const s = await createSession({ first: kind, [kind]: kind === 'dr' ? { time: 100 } : kind === 'quiz' ? { questions: [Q, Q], auto: false } : {} });
    const h = await hostFor(s, kind);
    h.emit(BOTS[kind] || kind + ':bots', 4);
    const a = await phone(kind, s.pin, '끊김이', COLORS[3]);
    const b = await phone(kind, s.pin, '친구', COLORS[4]);
    assert.equal(a.join.ok, true); await sleep(200);
    const inGame = waitFor(h, K.phase, (p) => p.phase !== 'lobby', 8000);
    if (START[kind]) START[kind](h); else assert.equal((await ask(h, kind + ':start', null)).ok, true);
    await inGame; await sleep(kind === 'quiz' || kind === 'mg' ? 300 : 4500); // 카운트다운 뒤 진행 중
    const r0 = await waitFor(h, K.roster, () => true, 3000).catch(() => null) || lastOf(h, K.roster);
    const before = r0.find(e => e.id === a.pid); assert.ok(before, 'in roster');
    const n0 = r0.length;
    // 1) 학생 와이파이 끊김 → 표시만 끊김, 명단에서 안 빠짐
    const off = waitFor(h, K.roster, (l) => { const e = l.find(x => x.id === a.pid); return e && !e.connected; }, 4000); // 예전 게임은 false 대신 값이 빠져서 옴
    a.disconnect(); await off;
    await sleep(500);
    // 2) 같은 폰(pid 기억)으로 다시 입장
    const back = waitFor(h, K.roster, (l) => { const e = l.find(x => x.id === a.pid); return e && !!e.connected; }, 4000);
    const a2 = await phone(kind, s.pin, '', null, a.pid);
    assert.equal(a2.join.ok, true, JSON.stringify(a2.join)); assert.equal(a2.pid, a.pid, 'same player id');
    const r1 = await back;
    assert.equal(r1.length, n0, 'no duplicate in roster');
    assert.deepEqual(keep(r1.find(e => e.id === a.pid)), keep(before));
    assert.ok(a2.phase0 && a2.phase0.phase !== 'lobby', 'rejoined phone gets current game phase: ' + (a2.phase0 && a2.phase0.phase));
    // 3) 선생님 화면 새로고침 → 같은 방·같은 진행
    h.disconnect(); await sleep(300);
    const h2 = await hostFor(s, kind);
    assert.ok(h2.phase0.phase !== 'lobby', 'host resumes into running game: ' + h2.phase0.phase);
    const rr = await waitFor(h2, K.roster, () => true, 3000).catch(() => lastOf(h2, K.roster));
    assert.equal(rr.length, n0);
    // 새로고침한 화면에서도 계속 조작됨 (멈추기 → 결과)
    if (kind !== 'quiz') {
      const end = waitFor(a2, K.phase, (p) => p.phase === 'end' || p.phase === 'lobby', 5000);
      h2.emit({ mg: 'mg:stop', jr: 'jr:stop', bk: 'bk:stop' }[kind] || kind + ':stop'); await end;
    } else {
      const end = waitFor(a2, K.phase, (p) => p.phase === 'end', 5000); h2.emit('host:finish'); await end;
    }
    void b;
  },
}));
