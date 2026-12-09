// 게임 취소(되돌리기) · 포인트 조정 되돌리기 — Academy 를 메모리 SQLite 로 돌려서 확인
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSqlite, newAcademy } from './helpers/academy-rig.js';

const skip = !hasSqlite && 'node:sqlite 가 없는 node 버전';
const NAMES = ['홍길동', '김하나', '이두리', '박세찬'];

// 선생님 로그인 + 반 + 학생 4명
async function setup() {
  const rig = await newAcademy();
  const { call } = rig;
  const { token } = await call('/api/teacher/login', { password: 'test-pass-1' });
  const { id: classId } = await call('/api/teacher/class', { name: '테스트반' }, token);
  await call('/api/teacher/students', { classId, lines: NAMES.map((n, i) => `${i + 1} ${n}`).join('\n') }, token);
  const st = await call('/api/teacher/state', undefined, token);
  const ids = Object.fromEntries(st.students.map((s) => [s.name, s.id]));
  const pts = async (name) => (await call('/api/teacher/state', undefined, token)).students.find((s) => s.name === name).points;
  const record = (gameId, rows, extra = {}) => call('/internal/record', {
    teacherToken: token, gameId, classId, code: 'ABCD', mode: 'solo', title: '테스트 게임', players: rows.length, questions: 52, prizes: { first: 40 },
    results: rows.map((r, i) => ({ studentId: ids[r.name], rank: i + 1, of: rows.length, score: r.score ?? 100 - i, correct: r.correct ?? 2, total: 52, points: r.points, bestStreak: r.streak ?? 2, reason: r.reason })),
    ...extra,
  });
  const history = (name) => call('/api/teacher/history?id=' + ids[name], undefined, token);
  const me = async (name) => {
    // 학생 쪽 /api/student/me — 학생 세션을 직접 만든다
    const t = rig.a.newSession('student', ids[name]);
    return call('/api/student/me', {}, t);
  };
  return { ...rig, token, classId, ids, pts, record, history, me };
}

test('게임 취소: 포인트가 빠지고 기록·통계에서 사라진다', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }, { name: '김하나', points: 20 }, { name: '이두리', points: 5 }]);
  assert.equal(await t.pts('홍길동'), 40);
  const r = await t.call('/api/teacher/game/void', { id: 'g1', note: '중간에 멈춤' }, t.token);
  assert.equal(r.ok, true);
  assert.equal(r.wanted, 65); assert.equal(r.applied, 65); assert.equal(r.short, 0);
  assert.deepEqual(r.reversed.map((x) => [x.name, x.wanted, x.applied]), [['홍길동', 40, 40], ['김하나', 20, 20], ['이두리', 5, 5]]);
  for (const n of ['홍길동', '김하나', '이두리']) assert.equal(await t.pts(n), 0);

  // 통계 (아이템 잠금 해제 규칙의 바탕) 에서 빠진다
  const st = (await t.call('/api/teacher/state', undefined, t.token)).students.find((s) => s.name === '홍길동');
  assert.deepEqual(st.stats, { games: 0, wins: 0, top3: 0, streak: 0, days: 0, correct: 0 });
  assert.equal(st.games, 0);
  assert.deepEqual(st.recent, []);

  // 학생 /me: 게임 기록에 안 나오고, 포인트 내역은 +40, −40 이 둘 다 나온다
  const me = await t.me('홍길동');
  assert.equal(me.games.length, 0);
  assert.deepEqual(me.log.map((l) => l.delta).sort((a, b) => a - b), [-40, 40]);
  assert.equal(me.log.reduce((a, l) => a + l.delta, 0), me.student.points);
  assert.equal(me.log.some((l) => 'id' in l || 'gameId' in l), false, '학생에게는 내부 id 를 안 준다');

  // 선생님: 취소된 게임도 목록·상세·학생 기록에 보인다 (voided 표시)
  const list = await t.call('/api/teacher/games?classId=' + t.classId, undefined, t.token);
  assert.equal(list.games[0].voided, true); assert.equal(list.games[0].voidNote, '중간에 멈춤');
  const detail = await t.call('/api/teacher/game?id=g1', undefined, t.token);
  assert.equal(detail.game.voided, true);
  const h = await t.history('홍길동');
  assert.equal(h.games.length, 1); assert.equal(h.games[0].voided, true);
  const vrow = h.log.find((l) => l.kind === 'void');
  assert.equal(vrow.delta, -40); assert.equal(vrow.reason, '게임 취소(되돌림)'); assert.equal(vrow.gameId, 'g1'); assert.equal(vrow.canUndo, false);
  assert.equal(h.log.find((l) => l.delta === 40).canUndo, false, '게임 줄은 줄별 되돌리기 없음');
});

test('게임 취소는 여러 번 눌러도 한 번만 (멱등)', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }]);
  await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  const again = await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  assert.equal(again.already, true); assert.equal(again.applied, 0);
  assert.equal(await t.pts('홍길동'), 0);
  assert.equal((await t.history('홍길동')).log.filter((l) => l.kind === 'void').length, 1);
  // 없는 게임 / 로그인 없이
  assert.equal((await t.call('/api/teacher/game/void', { id: 'nope' }, t.token)).status, 404);
  assert.equal((await t.call('/api/teacher/game/void', { id: 'g1' })).status, 401);
  assert.equal((await t.call('/api/teacher/game/restore', { id: 'g1' })).status, 401);
  assert.equal((await t.call('/api/teacher/points/undo', { logId: 1 })).status, 401);
});

test('복원: 되돌린 만큼 그대로 돌아오고 기록도 다시 센다', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40, correct: 10, streak: 6 }, { name: '김하나', points: 20 }]);
  await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  const r = await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token);
  assert.equal(r.ok, true); assert.equal(r.applied, 60);
  assert.equal(await t.pts('홍길동'), 40); assert.equal(await t.pts('김하나'), 20);
  const st = (await t.call('/api/teacher/state', undefined, t.token)).students.find((s) => s.name === '홍길동');
  assert.equal(st.stats.games, 1); assert.equal(st.stats.wins, 1); assert.equal(st.stats.correct, 10); assert.equal(st.stats.streak, 6);
  assert.equal((await t.me('홍길동')).games.length, 1);
  const h = await t.history('홍길동');
  assert.ok(h.log.some((l) => l.kind === 'restore' && l.delta === 40 && l.reason === '게임 복원'));
  assert.equal((await t.call('/api/teacher/games?classId=' + t.classId, undefined, t.token)).games[0].voided, false);
  // 멱등
  assert.equal((await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token)).already, true);
  assert.equal(await t.pts('홍길동'), 40);
  // 다시 취소 → 다시 복원도 정확히
  await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  assert.equal(await t.pts('홍길동'), 0);
  await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token);
  assert.equal(await t.pts('홍길동'), 40);
});

test('포인트 바닥: 이미 쓴 학생은 가진 만큼만 빼고 0 아래로 안 내려간다 (복원하면 뺀 만큼만 돌려줌)', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }, { name: '김하나', points: 30 }, { name: '이두리', points: 10 }]);
  // 홍길동: 30P 를 이미 썼다(선생님이 직접 뺌) → 10P 남음. 김하나: 30 모두 씀 → 0P. 이두리: 그대로.
  await t.call('/api/teacher/points', { id: t.ids['홍길동'], delta: -30, reason: '간식' }, t.token);
  await t.call('/api/teacher/points', { id: t.ids['김하나'], delta: -30, reason: '간식' }, t.token);
  const r = await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  const by = Object.fromEntries(r.reversed.map((x) => [x.name, x]));
  assert.deepEqual([by['홍길동'].wanted, by['홍길동'].applied], [40, 10]);
  assert.deepEqual([by['김하나'].wanted, by['김하나'].applied], [30, 0]);
  assert.deepEqual([by['이두리'].wanted, by['이두리'].applied], [10, 10]);
  assert.equal(r.wanted, 80); assert.equal(r.applied, 20); assert.equal(r.short, 60);
  for (const n of NAMES) assert.ok((await t.pts(n)) >= 0, n + ' 는 0 아래로 내려가면 안 돼요');
  assert.equal(await t.pts('홍길동'), 0);
  // 뺄 게 없던 학생은 0 짜리 로그를 남기지 않는다
  assert.equal((await t.history('김하나')).log.filter((l) => l.kind === 'void').length, 0);
  // 복원: 실제로 뺀 만큼만
  const back = await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token);
  assert.equal(back.applied, 20);
  assert.equal(await t.pts('홍길동'), 10); assert.equal(await t.pts('김하나'), 0); assert.equal(await t.pts('이두리'), 10);
});

test('이미 마이너스인 학생에게서는 더 빼지 않는다', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }]);
  await t.call('/api/teacher/points', { id: t.ids['홍길동'], delta: -100 }, t.token);   // 선생님 수동 차감은 0 아래도 가능 (기존 동작): −60
  assert.equal(await t.pts('홍길동'), -60);
  const r = await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  assert.equal(r.applied, 0);
  assert.equal(await t.pts('홍길동'), -60);
});

test('직접 준/뺀 포인트 되돌리기', { skip }, async () => {
  const t = await setup();
  const id = t.ids['홍길동'];
  await t.call('/api/teacher/points', { id, delta: 10, reason: '발표 칭찬' }, t.token);
  await t.call('/api/teacher/points', { id, delta: -3 }, t.token);   // 선생님 차감
  let h = await t.history('홍길동');
  const give = h.log.find((l) => l.delta === 10), take = h.log.find((l) => l.delta === -3);
  assert.equal(give.canUndo, true); assert.equal(take.canUndo, true); assert.equal(take.reason, '선생님 차감');

  const u1 = await t.call('/api/teacher/points/undo', { logId: take.id }, t.token);
  assert.equal(u1.ok, true); assert.equal(u1.applied, 3); assert.equal(u1.points, 10);
  const u2 = await t.call('/api/teacher/points/undo', { logId: give.id }, t.token);
  assert.equal(u2.applied, -10); assert.equal(u2.points, 0);
  assert.equal(await t.pts('홍길동'), 0);

  h = await t.history('홍길동');
  assert.equal(h.log.filter((l) => l.kind === 'undo').length, 2);
  assert.ok(h.log.find((l) => l.kind === 'undo' && l.delta === -10).reason.startsWith('조정 되돌림'));
  assert.equal(h.log.find((l) => l.id === give.id).undone, true);
  assert.equal(h.log.find((l) => l.id === give.id).canUndo, false);
  assert.equal(h.log.reduce((a, l) => a + l.delta, 0), 0, '내역을 다 더하면 현재 포인트');

  // 두 번 못 함 / 되돌림 줄은 못 되돌림
  const twice = await t.call('/api/teacher/points/undo', { logId: give.id }, t.token);
  assert.equal(twice.status, 400); assert.match(twice.error, /이미 되돌린/);
  const undoRow = h.log.find((l) => l.kind === 'undo');
  assert.equal((await t.call('/api/teacher/points/undo', { logId: undoRow.id }, t.token)).status, 400);
  assert.equal(await t.pts('홍길동'), 0);
  assert.equal((await t.call('/api/teacher/points/undo', { logId: 99999 }, t.token)).status, 404);
});

test('직접 준 포인트를 되돌릴 때도 바닥 0', { skip }, async () => {
  const t = await setup();
  const id = t.ids['김하나'];
  await t.call('/api/teacher/points', { id, delta: 50, reason: '숙제' }, t.token);
  await t.call('/api/teacher/points', { id, delta: -45, reason: '간식' }, t.token);   // 5P 남음
  const give = (await t.history('김하나')).log.find((l) => l.delta === 50);
  const u = await t.call('/api/teacher/points/undo', { logId: give.id }, t.token);
  assert.equal(u.wanted, -50); assert.equal(u.applied, -5); assert.equal(u.short, 45);
  assert.equal(await t.pts('김하나'), 0);
});

test('게임 줄과 보상 교환 줄은 여기서 되돌릴 수 없다', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }]);
  let h = await t.history('홍길동');
  const gameRow = h.log.find((l) => l.gameId === 'g1');
  const e = await t.call('/api/teacher/points/undo', { logId: gameRow.id }, t.token);
  assert.equal(e.status, 400); assert.match(e.error, /게임/);
  assert.equal(await t.pts('홍길동'), 40);

  // 보상 신청 → 승인 (reward_requests 와 point_log 가 같이 생김)
  const stuTok = t.a.newSession('student', t.ids['홍길동']);
  const tiers = (await t.call('/api/student/rewards', {}, stuTok)).tiers;
  t.ctx.db.exec("UPDATE reward_tiers SET points = 10 WHERE id = '" + tiers[0].id + "'");
  const rq = await t.call('/api/student/reward', { tierId: tiers[0].id, text: '키링' }, stuTok);
  assert.equal(rq.ok, true);
  const ap = await t.call('/api/teacher/reward/decide', { id: rq.id, action: 'approve' }, t.token);
  assert.equal(ap.ok, true);
  h = await t.history('홍길동');
  const rw = h.log.find((l) => l.reason.startsWith('보상'));
  assert.equal(rw.canUndo, false);
  const e2 = await t.call('/api/teacher/points/undo', { logId: rw.id }, t.token);
  assert.equal(e2.status, 400); assert.match(e2.error, /보상/);
  assert.equal(await t.pts('홍길동'), 30);

  // 예전 방식으로 쌓인 보상 줄(kind 없음)도 막는다
  t.ctx.db.exec('UPDATE point_log SET kind = NULL WHERE id = ' + rw.id);
  const e3 = await t.call('/api/teacher/points/undo', { logId: rw.id }, t.token);
  assert.equal(e3.status, 400); assert.match(e3.error, /보상/);
  assert.equal((await t.history('홍길동')).log.find((l) => l.id === rw.id).canUndo, false);
  // 보상으로 쓴 뒤 게임을 취소하면 바닥 규칙대로 가진 만큼만
  const v = await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  assert.equal(v.applied, 30); assert.equal(await t.pts('홍길동'), 0);
});

test('아이템 규칙: 취소한 게임은 기록으로 안 센다', { skip }, async () => {
  const t = await setup();
  await t.call('/api/teacher/item-rules', { rules: [{ item: 'hat:party', stat: 'games', n: 1 }], free: [] }, t.token);
  const sid = t.ids['홍길동'];
  const before = [...t.a.unlockedOf(sid)];
  await t.record('g1', [{ name: '홍길동', points: 40 }]);
  const during = [...t.a.unlockedOf(sid)];
  assert.notDeepEqual(during, before, '게임 1판이면 풀리는 규칙이 실제로 적용돼야 이 테스트가 의미가 있다');
  await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  assert.deepEqual([...t.a.unlockedOf(sid)], before);
  await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token);
  assert.deepEqual([...t.a.unlockedOf(sid)], during);
});

test('CSV 내보내기도 취소한 게임은 세지 않는다', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }]);
  await t.call('/api/teacher/game/void', { id: 'g1' }, t.token);
  const res = await t.a.fetch(new Request('https://x.test/api/teacher/export?classId=' + t.classId, { headers: { authorization: 'Bearer ' + t.token } }));
  const line = (await res.text()).split('\r\n').find((l) => l.includes('홍길동'));
  assert.match(line, /"0",""$/);
});

test('예전 DB(새 칸이 없는 표)에서도 안전하게 올라가고 기존 줄은 취소 안 된 것으로 본다', { skip }, async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE students (id TEXT PRIMARY KEY, class_id TEXT NOT NULL, num TEXT NOT NULL, name TEXT NOT NULL, pin_hash TEXT, pin_salt TEXT, avatar TEXT, points INTEGER DEFAULT 0, created INTEGER, active INTEGER DEFAULT 1);
    CREATE TABLE games (id TEXT PRIMARY KEY, at INTEGER, class_id TEXT, code TEXT, mode TEXT, title TEXT, players INTEGER, questions INTEGER, prizes TEXT);
    CREATE TABLE results (game_id TEXT, student_id TEXT, rank INTEGER, of INTEGER, score INTEGER, correct INTEGER, total INTEGER, team INTEGER, team_rank INTEGER, points INTEGER, PRIMARY KEY (game_id, student_id));
    CREATE TABLE point_log (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id TEXT, delta INTEGER, reason TEXT, game_id TEXT, at INTEGER);
    INSERT INTO students (id, class_id, num, name, points) VALUES ('s1', 'c1', '1', '강바다', 40);
    INSERT INTO games VALUES ('old', 1700000000000, 'c1', 'ABCD', 'solo', '옛 게임', 1, 20, '{}');
    INSERT INTO results VALUES ('old', 's1', 1, 1, 90, 18, 20, NULL, NULL, 40);
    INSERT INTO point_log (student_id, delta, reason, game_id, at) VALUES ('s1', 40, '워드 레이스', 'old', 1700000000000);`);
  const { a, call } = await newAcademy(db);
  assert.equal(a.statsOf('s1').games, 1);
  assert.equal(db.prepare('SELECT voided FROM games').get().voided, 0);
  const { token } = await call('/api/teacher/login', { password: 'test-pass-1' });
  const v = await call('/api/teacher/game/void', { id: 'old' }, token);
  assert.equal(v.applied, 40);
  assert.equal(a.statsOf('s1').games, 0);
  // 두 번째 생성(= 재시작)에서도 ALTER 가 에러 없이 넘어간다
  const again = await newAcademy(db);
  assert.equal(again.a.statsOf('s1').games, 0);
});

test('백업 → 복원: 새 칸(voided, kind, undone)이 그대로 오간다', { skip }, async () => {
  const t = await setup();
  await t.record('g1', [{ name: '홍길동', points: 40 }]);
  await t.call('/api/teacher/game/void', { id: 'g1', note: '테스트' }, t.token);
  const snap = JSON.parse(JSON.stringify(t.a.snapshotAll()));
  assert.ok(snap.tables.games.cols.includes('voided') && snap.tables.point_log.cols.includes('kind') && snap.tables.point_log.cols.includes('undone'));
  await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token);
  assert.equal(await t.pts('홍길동'), 40);
  t.a.restoreTables(snap, {});   // 취소한 상태로 되돌림
  assert.equal(await t.pts('홍길동'), 0);
  assert.equal(t.ctx.db.prepare('SELECT voided, void_note FROM games').get().void_note, '테스트');
  const again = await t.call('/api/teacher/game/restore', { id: 'g1' }, t.token);
  assert.equal(again.applied, 40);
  assert.equal(await t.pts('홍길동'), 40);
  // 새 칸이 없는 예전 백업도 복원된다
  const old = JSON.parse(JSON.stringify(snap));
  for (const [tb, drop] of [['games', ['voided', 'voided_at', 'void_note']], ['point_log', ['kind', 'undone']]]) {
    const keep = old.tables[tb].cols.map((c, i) => (drop.includes(c) ? -1 : i)).filter((i) => i >= 0);
    old.tables[tb] = { cols: keep.map((i) => old.tables[tb].cols[i]), rows: old.tables[tb].rows.map((r) => keep.map((i) => r[i])) };
  }
  t.a.restoreTables(old, {});
  assert.equal(t.a.statsOf(t.ids['홍길동']).games, 1);   // voided 칸이 없던 백업 = 취소 안 된 게임
});
