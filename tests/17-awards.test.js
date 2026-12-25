// 특별상(award-rules.js)과 결과 발표의 리그 장면(server.js leagueScene): 서버에 남은 기록·리그 점수 그대로인지
const { assert, waitFor, expectNone, sleep, createSession, hostFor, phone, phaseOf, COLORS } = require('./lib');
const { RULES, pickAwards } = require('../award-rules');
const ICONS = ['bolt', 'ice', 'heart', 'star', 'shield'];
const ONE = [{ text: 'Q', options: [{ text: 'a' }, { text: 'b' }], answer: 0, time: 5 }];

// 상이 규칙대로인지: 4등부터만, 한 사람에 하나, 상도 겹치지 않게, 이유 속 숫자가 기록 그대로
function check(kind, res, label) {
  const A = res.awards, R = res.ranking; assert.ok(Array.isArray(A), label + ' awards 없음');
  if (R.length < 4) { assert.equal(A.length, 0, label + ' 4명 미만'); return; }
  assert.ok(A.length <= 3, label + ' 최대 3명'); assert.equal(new Set(A.map(a => a.id)).size, A.length, label + ' 한 사람이 두 개'); assert.equal(new Set(A.map(a => a.key)).size, A.length, label + ' 같은 상 두 번');
  for (const a of A) {
    const i = R.findIndex(e => e.id === a.id), e = R[i], r = RULES[kind].find(x => x.key === a.key);
    assert.ok(i >= 3, `${label} ${a.name} 는 ${i + 1}등 (시상대에 선 사람은 빼야 함)`);
    assert.equal(a.name, e.name); assert.equal(a.award, r.award); assert.ok(ICONS.includes(a.icon));
    const v = r.v(e, res), topV = Math.max(...R.map(x => r.v(x, res)).filter(x => x != null)); assert.ok(v != null, `${label} ${a.award}: 받을 기록이 없음`);
    assert.ok(a.why === r.why(e, res) || (r.top && a.why === r.top(e, res)), `${label} 이유가 기록과 다름: ${a.why}`);
    if (/가장/.test(a.why)) { assert.equal(v, topV, `${label} 「가장」인데 1등 기록이 아님: ${a.why}`); assert.equal(R.filter(x => r.v(x, res) === topV).length, 1, `${label} 「가장」인데 같은 기록이 또 있음: ${a.why}`); }
    assert.ok(!/undefined|NaN|null/.test(a.why), a.why);
  }
}

module.exports = [
  { name: '특별상: 고르는 규칙 (4등부터, 한 사람 하나, 받은 사람은 뒤로, 봇은 학생 다음)', fn() {
    const mk = (n, f) => ({ mode: 'out', cfg: { mode: 'beat' }, ranking: Array.from({ length: n }, (_, i) => Object.assign({ id: 'p' + i, name: '학생' + i, color: COLORS[i % 10], bot: false, score: 1000 - i * 10, jumps: 20 - i % 7, perfect: 3 + (i * 7) % 9, best: 4 + (i * 5) % 8, hearts: 0, alive: false }, f ? f(i) : {})) });
    for (const n of [0, 1, 2, 3]) assert.deepEqual(pickAwards('jr', mk(n), new Map()), [], n + '명');
    assert.equal(pickAwards('jr', mk(4), new Map()).length, 1); assert.equal(pickAwards('jr', mk(6), new Map()).length, 2); assert.equal(pickAwards('jr', mk(14), new Map()).length, 3);
    const got = new Map(), seen = [];
    for (let k = 0; k < 3; k++) { const res = mk(14); res.awards = pickAwards('jr', res, got); check('jr', res, 'jr ' + k); seen.push(...res.awards.map(a => a.id)); }
    assert.equal(new Set(seen.slice(0, 6)).size, 6, '이어진 두 판에서 같은 사람이 또 받음: ' + seen.join()); assert.ok(new Set(seen).size >= 8, '세 판 동안 골고루: ' + seen.join());
    const mix = mk(14, (i) => ({ bot: i % 3 !== 0 })), m = pickAwards('jr', mix, new Map()); assert.ok(m.length && m.every(a => !a.bot), '학생이 있는데 봇이 받음');
    assert.ok(pickAwards('jr', mk(8, () => ({ bot: true })), new Map()).length, '봇만 있으면 봇이 받음 (시험용)');
    assert.deepEqual(pickAwards('jr', mk(10, () => ({ perfect: 0, best: 0, jumps: 0 })), new Map()), [], '기록이 없으면 상도 없음');
    for (const k of Object.keys(RULES)) for (const r of RULES[k]) { assert.ok(ICONS.includes(r.icon), k + r.key); assert.ok(!/꼴찌|못|실수|느린|아쉬/.test(r.award), r.award); }
  } },

  { name: '특별상: 10게임을 실제로 돌려 받은 상이 기록과 같다', timeout: 40000, async fn() {
    const START = { quiz: 'host:next', mg: 'mg:start', jr: 'jr:start', bk: 'bk:start' }, run = async (kind, wait) => {
      const s = await createSession({ first: kind, quiz: { questions: [ONE[0], ONE[0], ONE[0]], mode: 'score', gather: false, auto: false }, mg: { level: 1, dist: 1, mode: 'back' }, jr: { mode: 'life', level: 2 }, bk: { mode: 'score', time: 60 } });
      const h = await hostFor(s, kind), a = [];
      for (let i = 0; i < 3; i++) a.push(await phone(kind, s.pin, '학생' + i, COLORS[i]));
      const pre = kind === 'quiz' ? 'host' : kind, ros = waitFor(h, kind === 'quiz' ? 'roster' : kind + ':roster', (r) => r.length >= 14); h.emit(pre + ':bots', 11); await ros;
      if (kind === 'dr') for (const p of a) p.on('dr:pick', () => p.emit('dr:a', { k: 'pick', i: 0 }));
      const end = phaseOf(h, kind, (p) => p.phase === 'end', 38000); h.emit(START[kind] || kind + ':start');
      if (kind === 'quiz') { for (let i = 0; i < 3; i++) { await sleep(1500); h.emit('host:next'); await sleep(300); h.emit('host:next'); } } else await sleep(wait);
      h.emit(kind === 'quiz' ? 'host:finish' : kind + ':stop');
      const res = (await end).result; check(kind, res, kind); assert.ok(res.ago >= 0 && res.ago < 1500, kind + ' ago ' + res.ago);
      if (['quiz', 'mg', 'jr', 'bk', 'tw'].includes(kind)) { await sleep(600); const back = await phone(kind, s.pin, '학생0', COLORS[0], a[0].pid); assert.ok(back.phase0.result.ago >= 500, kind + ' 다시 들어온 폰 ago ' + back.phase0.result.ago); } return [kind, res.awards.map(x => x.award + ' ' + x.name + ' ' + x.why)];
    };
    const out = await Promise.all([run('quiz'), run('mg', 13000), run('jr', 14000), run('bk', 16000), run('tw', 12000), run('nc', 15000), run('ch', 22000), run('rx', 13000), run('ld', 10000), run('dr', 24000)]);
    const none = out.filter(([, l]) => !l.length).map(x => x[0]); assert.ok(none.length <= 2, '상이 하나도 안 나온 게임: ' + none.join());
    if (process.env.SHOW) for (const [k, l] of out) console.log('   ', k, l.join(' / '));
  } },

  { name: '리그 장면: 이번 점수·순위가 서버 리그 그대로, 멈춘 판·봇만 있는 판은 없음', timeout: 20000, async fn() {
    const s = await createSession({ first: 'quiz', quiz: { questions: ONE, mode: 'score', gather: false, auto: false } });
    const h = await hostFor(s, 'quiz'), P = []; for (let i = 0; i < 8; i++) P.push(await phone('quiz', s.pin, '친구' + i, COLORS[i]));
    const round = async (stop) => { const q = phaseOf(h, 'quiz', (p) => p.phase === 'question'); h.emit('host:next'); await q; const u = waitFor(h, 'league:update'), e = phaseOf(h, 'quiz', (p) => p.phase === 'end');
      if (stop) h.emit('host:finish'); else { const r = phaseOf(h, 'quiz', (p) => p.phase === 'reveal'); h.emit('host:next'); await r; h.emit('host:next'); } const res = (await e).result, m = await u; const l = phaseOf(h, 'quiz', (p) => p.phase === 'lobby'); h.emit('host:reset'); await l; return { res, m }; };
    let prev = [];
    for (let k = 1; k <= 3; k++) {
      const { m } = await round(false), S = m.scene, last = m.rounds[m.rounds.length - 1]; assert.ok(S, '장면 없음'); assert.equal(m.fresh, last.id); assert.deepEqual(S.was, Object.fromEntries(prev.map((x, i) => [x.id, i + 1])), '모두의 앞 순위'); assert.equal(S.round, k); assert.equal(S.rows.length, 6);
      S.rows.forEach((r, i) => {
        const st = m.standings[i], e = last.entries.find(x => x.id === r.id); assert.equal(r.id, st.id); assert.equal(r.total, st.total); assert.equal(r.rank, i + 1);
        assert.equal(r.add, e.pts, '이번 점수'); assert.equal(r.prev, r.total - e.pts); assert.equal(r.was, prev.findIndex(x => x.id === r.id) + 1, '앞 순위');
      });
      const best = Math.max(0, ...S.rows.map(r => (r.was ? r.was - r.rank : 0))); if (best > 0) assert.equal(S.up.n, best); else assert.equal(S.up, null);
      prev = m.standings;
    }
    assert.equal((await round(true)).m.scene, undefined, '멈춘 판');
    const b = await createSession({ first: 'quiz', quiz: { questions: ONE, mode: 'score', gather: false, auto: false } }), hb = await hostFor(b, 'quiz');
    const ros = waitFor(hb, 'roster', (r) => r.length === 6); hb.emit('host:bots', 6); await ros;
    const q = phaseOf(hb, 'quiz', (p) => p.phase === 'question'); hb.emit('host:next'); await q; const rv = phaseOf(hb, 'quiz', (p) => p.phase === 'reveal'); hb.emit('host:next'); await rv; const u = waitFor(hb, 'league:update'); hb.emit('host:next');
    assert.equal((await u).scene, undefined, '봇만 있는 판');
  } },

  { name: '결과 발표 신호(cer:cue): 선생님 화면만 보낼 수 있고 같은 방 폰에만 간다', async fn() {
    const s = await createSession({ first: 'quiz', quiz: { questions: ONE } }), h = await hostFor(s, 'quiz'), a = await phone('quiz', s.pin, '가', COLORS[0]), b = await phone('quiz', s.pin, '나', COLORS[1]);
    const s2 = await createSession({ first: 'quiz', quiz: { questions: ONE } }), x = await phone('quiz', s2.pin, '다', COLORS[2]);
    const got = waitFor(a, 'cer:cue', (k) => k === 'win'), none = expectNone(x, 'cer:cue'); h.emit('cer:cue', 'win'); assert.equal(await got, 'win'); await none;
    const quiet = expectNone(a, 'cer:cue'); b.emit('cer:cue', 'win'); h.emit('cer:cue', 'hack'); h.emit('cer:cue', { k: 1 }); await quiet;
  } },
];
