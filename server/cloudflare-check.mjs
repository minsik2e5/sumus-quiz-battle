import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createStorageMock } from './storage-mock.mjs';
import { passwordHash } from './auth.mjs';
import { emptyState } from './state.mjs';
import { builtinBooks } from './service.mjs';
import { VocaStateObject, uploadTimeoutMs } from '../cloudflare/worker.mjs';
import { createLocalRepository, createSupabaseSync } from '../cloudflare/local-first.mjs';
import { assembleState } from '../cloudflare/state-parts.mjs';
import { runBattleRoomChecks } from './battle-room-check.mjs';
import { runDungeonRoomChecks } from './dungeon-room-check.mjs';
import { runPartyRoomChecks } from './party-room-check.mjs';
import { runArenaRoomChecks } from './arena-room-check.mjs';
import { runWriteBudgetChecks } from './write-budget-check.mjs';
import { runTestAppChecks } from './test-app-check.mjs';

const deepCopy = value => structuredClone(value);

export async function runCloudflareCheck() {
  const book = builtinBooks.find(item => item.school === '단원고');
  assert(book?.words?.length, '단원고 단어 데이터가 존재해야 합니다.');

  const originalHash = await passwordHash('Student123!');
  const state = emptyState();
  state.profiles.push({
    id: 'student-preserved', role: 'student', username: 'student_preserved',
    password_hash: originalHash, display_name: '이관보존', class_name: '고1A',
    school_id: 'danwon-high', school: '단원고', active: true,
    avatar_key: 'terra', ranking_public: true, created_at: Date.now() - 86400000
  });
  state.sessions.push({
    id: 'session-preserved', student_id: 'student-preserved', school_id: 'danwon-high',
    school: '단원고', range_codes: [book.words[0].range_code], mode: 'word_to_meaning',
    correct: 30, total: 30, xp: 900, best_combo: 30, duration_sec: 240,
    created_at: Date.now() - 3600000
  });

  let persisted = deepCopy(state);
  let revision = 41;
  let commits = 0;
  let holdNextCommit = null;
  let failNextCommit = false;
  let failAfterCommit = false;
  let failReads = 0;
  // Parts backup (supabase/voca_v13_parts.sql): absent (404) until a test turns it on.
  const partsStore = { enabled: false, revision: 0, parts: {}, patches: [], loseNextAnswer: false };
  const nativeFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const name = String(url).split('/').at(-1);
    const body = JSON.parse(options.body || '{}');
    if (name === 'voca_v12_state_read') {
      assert.equal(body.p_secret, 'test-state-secret');
      if (failReads > 0) {
        failReads -= 1;
        return Response.json({ message: 'temporary storage failure' }, { status: 503 });
      }
      return Response.json([{ revision, data: deepCopy(persisted) }]);
    }
    if (name === 'voca_v12_state_commit') {
      assert.equal(body.p_secret, 'test-state-secret');
      if (failNextCommit) {
        failNextCommit = false;
        return Response.json({ message: 'temporary storage failure' }, { status: 503 });
      }
      if (holdNextCommit) {
        const hold = holdNextCommit;
        holdNextCommit = null;
        hold.started();
        await hold.release;
      }
      if (Number(body.p_revision) !== revision) {
        return Response.json({ code: '40001', message: 'revision_conflict' }, { status: 409 });
      }
      persisted = deepCopy(body.p_data);
      revision += 1;
      commits += 1;
      if (failAfterCommit) {
        failAfterCommit = false;
        return Response.json({ message: 'response lost after commit' }, { status: 503 });
      }
      return Response.json(revision);
    }
    if (name.startsWith('voca_v13_')) {
      if (!partsStore.enabled) return Response.json({ code: 'PGRST202', message: `Could not find the function public.${name}` }, { status: 404 });
      assert.equal(body.p_secret, 'test-state-secret');
      if (name === 'voca_v13_state_revision') return Response.json(partsStore.revision);
      if (name === 'voca_v13_state_read') return Response.json([{ revision: partsStore.revision, parts: deepCopy(partsStore.parts) }]);
      if (name === 'voca_v13_state_patch') {
        if (Number(body.p_revision) !== partsStore.revision) return Response.json({ code: '40001', message: 'revision_conflict' }, { status: 409 });
        Object.assign(partsStore.parts, deepCopy(body.p_parts));
        for (const key of body.p_removed || []) delete partsStore.parts[key];
        partsStore.revision += 1;
        partsStore.patches.push({ keys: Object.keys(body.p_parts), removed: body.p_removed || [], bytes: options.body.length });
        if (partsStore.loseNextAnswer) { partsStore.loseNextAnswer = false; return Response.json({ message: 'response lost after commit' }, { status: 503 }); }
        return Response.json(partsStore.revision);
      }
    }
    throw new Error(`unexpected RPC: ${name}`);
  };

  const storage = createStorageMock();
  const env = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'test-anon-key',
    VOCA_STATE_SECRET: 'test-state-secret',
    // 검사는 요청을 하나씩 보내므로 쓰기 모으기 창을 끈다(모으기는 아래 V13.144 검사가 따로 본다).
    VOCA_COMMIT_GROUP_MS: 0
  };
  // A new object on the same storage is what a Durable Object restart looks like.
  // V13.265 요청 직후 1초는 '바쁨'이라 백업을 미룬다(V13.212, yacha-lag-check가 본다). 여기서는 백업을 바로 불러 보므로 끈다.
  // 연습 답은 빠른 길(V13.155)이라 응답 뒤 0.5초 안에 모아 저장한다. 백업을 부르기 전에 그 저장부터 끝낸다.
  const quiet = made => {
    made.busy = () => false;
    made.ready.then(() => { const run = made.sync.run; made.sync.run = async () => { await made.mutations.flush(); return run(); }; }, () => {});
    return made;
  };
  // 저절로 도는 백업 타이머(1초)가 '응답이 유실된' 한 번을 먼저 써 버리면 아래 sync.run()은 성공해, 느린 기계에서 가끔 실패했다.
  // 바꾸는 동안 백업을 미뤄 두고(busy), 바뀐 것을 저장한 다음 유실을 켜서 바로 올린다.
  const loseReply = async (made, act, lose, message) => {
    made.busy = () => true;
    try { await made.sync.run(); await act(); await made.mutations.flush(); lose(); } finally { made.busy = () => false; }
    await assert.rejects(made.sync.run(), message);
  };
  const boot = () => quiet(new VocaStateObject({ storage, blockConcurrencyWhile: callback => callback(), waitUntil: () => {} }, env));
  // 한 저장소에는 상태 객체가 하나만 산다(Cloudflare가 보장). 곁가지 검사용 객체는 자기 저장소를 쓴다.
  // 다 쓴 곁가지 객체는 백업 타이머를 끈다. 켜 두면 1초 뒤 같은 흉내 Supabase에 올려, 본 객체의 백업 번호 · 유실 검사를 어긋나게 했다.
  const sides = [];
  const bootSide = () => { const made = quiet(new VocaStateObject({ storage: createStorageMock(), blockConcurrencyWhile: callback => callback(), waitUntil: () => {} }, env)); sides.push(made); return made; };
  const client = object => async (path, options = {}) => {
    const response = await object.fetch(new Request(`https://sumus-voca.example${path}`, {
      method: options.method || 'GET',
      headers: {
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(options.cookie ? { cookie: options.cookie } : {}),
        origin: 'https://sumus-voca.example'
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    }));
    const payload = await response.json();
    assert.equal(response.status, options.status || 200, JSON.stringify(payload));
    return { response, payload };
  };
  const practiceBody = { school: '단원고', range_codes: [book.words[0].range_code], mode: 'eng2mean', target: 10 };

  try {
    let object = boot();
    let call = client(object);
    const syncNow = async () => { await object.ready; await object.sync.run(); };

    const login = await call('/api/login', {
      method: 'POST', body: { username: 'student_preserved', password: 'Student123!', role: 'student' }
    });
    const cookie = login.response.headers.get('set-cookie').split(';')[0];
    assert.equal(login.payload.profile.id, 'student-preserved');
    assert.match(login.response.headers.get('server-timing') || '', /app;dur=\d+, commit;dur=\d+;desc="local \d+ bytes", supabase;dur=\d+/, '저장 요청은 Server-Timing으로 로컬 저장·Supabase 업로드 시간을 알려야 합니다.');
    await call('/api/login', {
      method: 'POST', status: 401, body: { username: 'student_preserved', password: 'wrong-password', role: 'student' }
    });

    // V13.136: 맞게 로그인한 횟수는 세지 않는다. 같은 아이디로 틀린 시도만 5분에 10번까지.
    {
      const lockCall = client(bootSide());
      const right = { username: 'student_preserved', password: 'Student123!', role: 'student' };
      const wrong = { ...right, password: 'wrong-password' };
      for (let i = 0; i < 15; i++) await lockCall('/api/login', { method: 'POST', body: right });
      for (let i = 0; i < 9; i++) await lockCall('/api/login', { method: 'POST', status: 401, body: wrong });
      await lockCall('/api/login', { method: 'POST', body: right });
      for (let i = 0; i < 10; i++) await lockCall('/api/login', { method: 'POST', status: 401, body: wrong });
      const locked = await lockCall('/api/login', { method: 'POST', status: 429, body: right });
      assert.match(locked.payload.error || locked.payload.message || '', /5분/, '틀린 시도가 10번 쌓이면 5분 쉬라고 알려야 합니다.');
    }

    // V13.141: 가입 코드 확인은 로그인 없이 되고, 학교·반만 알려 준다. 틀린 코드는 같은 기기 30분에 20번까지.
    {
      const codeObject = bootSide(), codeCall = client(codeObject);
      await codeObject.ready;
      const entry = codeObject.mutations.current().state.signupCodes.find(item => item.school_id === 'gangseo-high' && item.class_name === '고1A');
      const found = await codeCall('/api/signup/check', { method: 'POST', body: { code: entry.code } });
      assert.deepEqual(found.payload, { ok: true, school: '강서고', class_name: '고1A', division: 'high' }, '맞는 가입 코드는 학교·반만 알려 줘야 합니다.');
      for (let i = 0; i < 20; i++) await codeCall('/api/signup/check', { method: 'POST', status: 400, body: { code: 'ZZZZZZ' } });
      const blocked = await codeCall('/api/signup/check', { method: 'POST', status: 429, body: { code: entry.code } });
      assert.match(blocked.payload.error || '', /30분/, '틀린 가입 코드 20번 뒤에는 30분 쉬어야 합니다.');
      await codeCall('/api/signup', { method: 'POST', status: 429, body: { code: entry.code, username: 'blocked_join', password: 'Blocked123!', display_name: '막힘' } });
      const joined = await client(bootSide())('/api/signup', { method: 'POST', body: { code: entry.code, username: 'cf_code_join', password: 'CfJoin123!', display_name: '코드가입' } });
      assert.equal(joined.payload.class_name, '고1A', '맞는 가입 코드로 운영 서버에서 가입되어야 합니다.');
      assert.ok(!JSON.stringify(joined.payload).includes(entry.code), '가입 응답에 코드가 없어야 합니다.');
    }
    for (const side of sides) { await side.ready; side.sync.close(); }

    const bootstrap = await call('/api/bootstrap', { cookie });
    assert.equal(bootstrap.payload.stats.points, 900, '기존 XP가 그대로 노출되어야 합니다.');
    assert.equal(bootstrap.payload.stats.practice_count, 1, '기존 학습 기록이 보존되어야 합니다.');
    assert.equal(bootstrap.payload.profile.avatar_key, 'terra', '기존 캐릭터가 보존되어야 합니다.');

    // 1. Answers no longer wait for Supabase.
    const practice = await call('/api/practice/start', { method: 'POST', cookie, body: practiceBody });
    await syncNow();
    let commitStarted;
    let releaseCommit;
    const started = new Promise(resolve => { commitStarted = resolve; });
    const release = new Promise(resolve => { releaseCommit = resolve; });
    holdNextCommit = { started: commitStarted, release };
    const answer = await call(`/api/practice/${practice.payload.id}/answer`, {
      method: 'POST', cookie,
      body: { question_id: practice.payload.question_id, answer: '__cloudflare_check__', prefetch_next: true }
    });
    assert.equal(typeof answer.payload.feedback.ok, 'boolean', 'Supabase 업로드가 멈춰 있어도 답안은 바로 응답해야 합니다.');
    const pendingSync = object.sync.run();
    await started;
    assert.equal(persisted.practices.find(item => item.id === practice.payload.id)?.answer_records?.length || 0, 0, '업로드가 끝나기 전에는 Supabase에 반영되지 않아야 합니다.');

    // 2. The answer is already durable on the object's own disk.
    const onDisk = await createLocalRepository(storage).read();
    assert.equal(onDisk.state.practices.find(item => item.id === practice.payload.id).total, 1, '응답 전에 답안이 로컬 디스크에 저장되어 있어야 합니다.');
    releaseCommit();
    await pendingSync;
    assert.equal(persisted.practices.find(item => item.id === practice.payload.id).answer_records.length, 1, '백그라운드 업로드 후 Supabase에 답안이 반영되어야 합니다.');

    // 3. Supabase stored the upload but the response was lost -> no duplicate, retry succeeds.
    const nextQuestion = answer.payload.prefetched_next;
    assert(nextQuestion?.question_id, '다음 문제를 미리 받아야 합니다.');
    await loseReply(object, () => call(`/api/practice/${practice.payload.id}/answer`, {
      method: 'POST', cookie, body: { question_id: nextQuestion.question_id, answer: '__cloudflare_retry__', prefetch_next: true }
    }), () => { failAfterCommit = true; }, '응답 유실은 동기화 실패로 보고되어야 합니다.');
    await syncNow();
    assert.equal(persisted.practices.find(item => item.id === practice.payload.id).answer_records.length, 2, '업로드 응답이 유실돼도 답안이 중복되지 않아야 합니다.');
    assert.equal(object.sync.status().pending, false, '재시도 후 동기화 대기가 없어야 합니다.');

    await call(`/api/practice/${practice.payload.id}/finish`, { method: 'POST', cookie, body: {} });
    await syncNow();

    // 4. Supabase outage: students keep working, backup catches up later.
    failNextCommit = true;
    const duringOutage = await call('/api/practice/start', { method: 'POST', cookie, body: practiceBody });
    await assert.rejects(syncNow());
    assert(!persisted.practices.some(item => item.id === duringOutage.payload.id), '장애 중에는 Supabase에 아직 없어야 합니다.');
    const health = await call('/api/health');
    assert.equal(health.payload.storage.mode, 'local-first');
    assert.equal(health.payload.storage.supabase_pending, true, '상태 점검에서 백업 대기를 보여야 합니다.');
    assert(health.payload.storage.state_breakdown?.keys_kb?.sessions >= 0 && Number.isInteger(health.payload.storage.state_breakdown.practices.active), '상태 점검에서 항목별 크기를 보여야 합니다.');
    // V13.99: when the backup last succeeded (kept in ctx.storage) and how it is stored.
    const lastOk = health.payload.storage.supabase_last_ok_at;
    assert(Number.isFinite(lastOk) && lastOk > 0 && lastOk <= Date.now(), `V13.99 상태 점검에서 마지막 백업 성공 시각을 보여야 합니다: ${lastOk}`);
    // V13.144: 따로 쓰지 않고, 백업이 어차피 쓰는 meta 한 줄에 같이 둔다.
    assert.equal(createLocalRepository(storage).status().okAt, lastOk, 'V13.99 마지막 백업 성공 시각은 로컬 meta에 저장해야 합니다.');
    assert.equal(storage.kv.has('supabase_last_ok_at'), false, 'V13.144 마지막 백업 시각을 위해 줄을 따로 쓰지 않아야 합니다.');
    assert.equal(health.payload.storage.supabase_backup_mode, 'full', 'V13.99 상태 점검에서 백업 방식(full)을 보여야 합니다.');

    // 5. Restart with changes Supabase has not received: local wins, then uploads.
    object.sync.close();
    failReads = 1;
    object = boot();
    call = client(object);
    await object.ready;
    assert.equal(failReads, 1, '미동기화 변경이 있으면 Supabase를 읽지 않고 로컬로 시작해야 합니다.');
    failReads = 0;
    assert(object.mutations.current().state.practices.some(item => item.id === duringOutage.payload.id), '미동기화 로컬 변경이 재시작 후에도 유지되어야 합니다.');
    const afterRestart = await call('/api/health');
    assert.equal(afterRestart.payload.storage.supabase_last_ok_at, lastOk, 'V13.99 재시작 뒤에도 마지막 백업 성공 시각이 남아 있어야 합니다.');
    await syncNow();
    assert(persisted.practices.some(item => item.id === duringOutage.payload.id), '복구 후 Supabase가 따라잡아야 합니다.');

    // 6. Local disk failure -> request fails and nothing half-applied remains.
    storage.failNextWrite();
    const beforeFailure = deepCopy(object.mutations.current().state);
    await call(`/api/practice/${duringOutage.payload.id}/finish`, { method: 'POST', cookie, body: {}, status: 503 });
    await call('/api/health');
    assert.deepEqual(object.mutations.current().state.practices, beforeFailure.practices, '로컬 저장 실패는 적용되지 않아야 합니다.');

    // 7. Supabase restored from a backup while the local copy is fully synced -> adopt it.
    await syncNow();
    persisted = deepCopy(persisted);
    persisted.profiles[0].display_name = '백업복원';
    revision += 5;
    object.sync.close();
    object = boot();
    call = client(object);
    const restored = await call('/api/bootstrap', { cookie });
    assert.equal(restored.payload.profile.display_name, '백업복원', '외부에서 복원된 Supabase 데이터를 받아들여야 합니다.');

    const concurrent = await Promise.all(Array.from({ length: 200 }, () => call('/api/health')));
    assert(concurrent.every(item => item.payload.ok), '동시 API 200건이 모두 성공해야 합니다.');
    assert.equal(persisted.profiles[0].password_hash, originalHash, '비밀번호 해시는 재생성하지 않고 그대로 보존해야 합니다.');
    assert(persisted.sessions.some(item => item.id === 'session-preserved'), '기존 학습 기록이 영구 저장에 남아야 합니다.');
    assert(persisted.mastery['student-preserved'], '신규 정답 데이터가 영구 저장되어야 합니다.');

    // 8. Minimum upload interval: after a successful upload the next one waits, and a
    //    newer snapshot is not uploaded back to back.
    {
      let version = 1, synced = 0, uploads = 0, alarmAt = null;
      const fakeLocal = { status: () => ({ version, syncedVersion: synced, supabaseRevision: 1 }), latest: () => ({ version, json: '{}' }), markSynced(v) { synced = v; } };
      const fakeRemote = { async commitSerialized() { uploads += 1; version += uploads === 1 ? 1 : 0; return 2; } };
      const sync = createSupabaseSync({ local: fakeLocal, supabase: fakeRemote, storage: { setAlarm(at) { alarmAt = at; } }, minIntervalMs: 60000, log: { warn() {}, error() {} } });
      await sync.run();
      assert.equal(uploads, 1, '최소 간격이 있으면 새 스냅샷을 연달아 올리지 않아야 합니다.');
      assert.equal(sync.pending(), true);
      assert(alarmAt >= Date.now() + 60000, '다음 업로드는 최소 간격 뒤로 예약되어야 합니다.');
      sync.close();
    }

    // 9. Parts backup (supabase/voca_v13_parts.sql): once the functions exist, only the
    //    parts that changed are uploaded, a lost answer is retried safely, a periodic full
    //    v12 copy is still stored, and an object without a local copy restores from parts.
    {
      object.sync.close();
      partsStore.enabled = true;
      object = boot();
      call = client(object);
      await object.ready;
      const partsLogin = await call('/api/login', { method: 'POST', body: { username: 'student_preserved', password: 'Student123!', role: 'student' } });
      const partsCookie = partsLogin.response.headers.get('set-cookie').split(';')[0];
      const commitsBefore = commits;
      await object.sync.run();
      assert.equal(object.sync.status().mode, 'parts', '파트 함수가 있으면 파트 백업을 써야 합니다.');
      const partsHealth = (await call('/api/health')).payload.storage;
      assert(partsHealth.supabase_backup_mode === 'parts' && partsHealth.supabase_last_ok_mode === 'parts' && partsHealth.supabase_last_ok_at >= lastOk, 'V13.99 상태 점검에서 백업 방식(parts)과 마지막 성공을 보여야 합니다.');
      assert(partsStore.revision >= 1 && partsStore.parts['o:keys'] && partsStore.parts['k:profiles'], '첫 파트 백업은 모든 파트를 올려야 합니다.');
      assert.equal(commits, commitsBefore + 1, '파트 백업 중에도 전체 사본(v12)을 주기적으로 남겨야 합니다.');

      const run = await call('/api/practice/start', { method: 'POST', cookie: partsCookie, body: practiceBody });
      await object.sync.run();
      partsStore.patches = [];
      await call(`/api/practice/${run.payload.id}/answer`, { method: 'POST', cookie: partsCookie, body: { question_id: run.payload.question_id, answer: '__parts__' } });
      await object.mutations.flush(); // 답 저장(빠른 길)의 줄은 빼고 백업이 쓰는 줄만 센다
      const rowsBeforeSync = storage.rowsWritten;
      await object.sync.run();
      // V13.144: 파트 백업 한 번이 로컬에 쓰는 줄은 해시 한 줄 + meta 한 줄뿐(예전: 바뀐 파트마다 한 줄 + meta 여러 줄 + 성공 시각 2줄).
      assert(storage.rowsWritten - rowsBeforeSync <= 2, `V13.144 파트 백업은 로컬에 2줄 이하로 써야 합니다: ${storage.rowsWritten - rowsBeforeSync}`);
      const sent = partsStore.patches.flatMap(patch => patch.keys);
      assert(sent.length > 0 && sent.every(key => key.includes('student-preserved') || key.startsWith('o:')), `답 하나에는 그 학생의 파트만 올라가야 합니다: ${sent.join(', ')}`);
      assert(!sent.includes('k:profiles') && !sent.some(key => key.startsWith('a:sessions:')), '바뀌지 않은 파트는 다시 올리지 않아야 합니다.');
      assert.equal(commits, commitsBefore + 1, '전체 사본은 주기(6시간)마다만 올려야 합니다.');

      await loseReply(object, () => call(`/api/practice/${run.payload.id}/next`, { method: 'POST', cookie: partsCookie, body: {} }),
        () => { partsStore.loseNextAnswer = true; }, '응답이 유실되면 이번 동기화는 실패로 보고해야 합니다.');
      await object.sync.run();
      assert.equal(object.sync.status().pending, false, '응답 유실 뒤 재시도로 파트 백업이 따라잡아야 합니다.');

      const canonical = value => JSON.stringify(value, (key, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(k => [k, item[k]])) : item);
      const live = object.mutations.current().state;
      const restoredObject = quiet(new VocaStateObject({ storage: createStorageMock(), blockConcurrencyWhile: callback => callback(), waitUntil: () => {} }, env));
      await restoredObject.ready;
      assert.equal(canonical(restoredObject.mutations.current().state), canonical(live), '로컬 사본이 없으면 파트 백업에서 똑같이 복원해야 합니다.');
      partsStore.patches = [];
      assert.equal(restoredObject.sync.pending(), false, '파트에서 복원한 직후에는 다시 올릴 것이 없어야 합니다.');
      restoredObject.sync.close();

      const beforeReset = partsStore.revision;
      partsStore.revision += 3; // changed elsewhere (e.g. a manual restore)
      await call(`/api/practice/${run.payload.id}/finish`, { method: 'POST', cookie: partsCookie, body: {} });
      await assert.rejects(object.sync.run(), '다른 곳에서 파트가 바뀌면 이번 동기화는 실패로 보고해야 합니다.');
      await object.sync.run();
      assert(partsStore.revision > beforeReset + 3 && partsStore.patches.some(patch => patch.keys.includes('k:profiles')), '다른 곳에서 바뀌었으면 모든 파트를 다시 올려야 합니다.');
      assert.equal(canonical(assembleState(deepCopy(partsStore.parts))), canonical(object.mutations.current().state), 'Supabase 파트를 합치면 현재 상태와 같아야 합니다.');

      // The periodic v12 copy is older than the parts backup: a restart must not adopt it,
      // even when its revision moved (e.g. a full copy whose answer was lost).
      const beforeRestart = canonical(object.mutations.current().state);
      persisted = deepCopy(state);
      revision += 7;
      object.sync.close();
      object = boot();
      await object.ready;
      assert.equal(canonical(object.mutations.current().state), beforeRestart, '파트 백업 중에는 오래된 v12 사본으로 되돌아가면 안 됩니다.');
      object.sync.close();
    }
    // V13.150.2 큰 백업은 크기만큼 시간을 더 준다(8.8MB 통째 백업이 45초에 끊기던 문제).
    assert.equal(uploadTimeoutMs(1000), 130000, 'V13.223 작은 업로드도 Supabase 시간 제한(120초)보다 오래 기다린다(남는 쿼리 없게)');
    assert(uploadTimeoutMs(8851 * 1024) >= 170000, '8.8MB 업로드는 3분 가까이 기다린다');
    assert.equal(uploadTimeoutMs(50 * 1048576), 180000, '아무리 커도 3분까지');
    console.log(`[cloudflare-check] PASS local-first storage + ${concurrent.length} concurrent reads (${commits} Supabase commits)`);
  } finally {
    globalThis.fetch = nativeFetch;
  }
}

// pathToFileURL: a hand-built `file://${path}` never matches on Windows, which made this check exit 0 without running.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // V13.265 검사 중에 unref 타이머만 남으면 Node가 조용히 0으로 끝나 뒤 검사가 아예 돌지 않았다(통과로 보였다).
  // 끝날 때까지 붙잡아 두고, 그래도 끝까지 오지 못하면 실패로 끝낸다.
  const hold = setInterval(() => {}, 1000), limit = setTimeout(() => { console.error('[cloudflare-check] FAIL 15분 안에 끝나지 않았어요.'); process.exit(1); }, 15 * 60000);
  runCloudflareCheck().then(runWriteBudgetChecks).then(runBattleRoomChecks).then(runDungeonRoomChecks).then(runPartyRoomChecks).then(runArenaRoomChecks).then(runTestAppChecks).catch(error => {
    console.error('[cloudflare-check] FAIL', error);
    process.exitCode = 1;
  }).finally(() => { clearInterval(hold); clearTimeout(limit); });
}
