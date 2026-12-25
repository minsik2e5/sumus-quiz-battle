// V13.267 서버(메인 상태 객체)의 저장소를 통째로 잃었을 때, Supabase 백업만으로 되살아나는지 끝까지 해 본다.
// 실제 요청으로 연습을 시작해 답을 넣고 → 미뤄진 백업이 저절로 올라가기를 기다리고 → 빈 저장소에서 새 객체를 켠다.
// 통째 백업(v12)과 조각 백업(v13) 둘 다 본다. `npm run check:cloudflare`가 cloudflare-check.mjs 다음에 따로 돌린다.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createStorageMock } from './storage-mock.mjs';
import { builtinBooks } from './service.mjs';
import { VocaStateObject } from '../cloudflare/worker.mjs';
import { createLocalRepository } from '../cloudflare/local-first.mjs';
import { runSuites } from './run-suites.mjs';
import { sampleState, clientFor, loginAs } from './write-budget-check.mjs';

const canonical = value => JSON.stringify(value, (key, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(k => [k, item[k]])) : item);
// 백업 간격은 0: 느린 컴퓨터에서 중간에 한 번 올라가도 다음 백업을 60초 기다리지 않는다.
const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'k', VOCA_STATE_SECRET: 's', VOCA_COMMIT_GROUP_MS: 0, SUPABASE_SYNC_MIN_INTERVAL_MS: 0 };
const OLD_ID = '11111111-1111-4111-8111-111111111111';

function fakeBackup(state, partsEnabled) {
  const full = { revision: 1, data: structuredClone(state) }, parts = { revision: 0, data: {} };
  const conflict = () => Response.json({ code: 'PT409', message: 'revision_conflict' }, { status: 409 });
  return async (url, options = {}) => {
    const name = String(url).split('/').at(-1), body = JSON.parse(options.body || '{}');
    if (name === 'voca_v12_state_read') return Response.json([{ revision: full.revision, data: full.data }]);
    if (name === 'voca_v12_state_commit') {
      if (Number(body.p_revision) !== full.revision) return conflict();
      full.data = body.p_data; full.revision += 1;
      return Response.json(full.revision);
    }
    if (!partsEnabled) return Response.json({ code: 'PGRST202', message: 'missing' }, { status: 404 });
    if (name === 'voca_v13_state_revision') return Response.json(parts.revision);
    if (name === 'voca_v13_state_read') return Response.json([{ revision: parts.revision, parts: parts.data }]);
    if (name === 'voca_v13_state_patch') {
      if (Number(body.p_revision) !== parts.revision) return conflict();
      Object.assign(parts.data, body.p_parts);
      for (const key of body.p_removed || []) delete parts.data[key];
      parts.revision += 1;
      return Response.json(parts.revision);
    }
    throw Error(`unexpected RPC: ${name}`);
  };
}

async function restoreOnce(mode) {
  const word = builtinBooks.find(item => item.school === '단원고').words[0];
  const state = await sampleState();
  // 열흘 지난 연습 기록: 답 상세는 보관 표(voca_archive)로 옮겨진다(V13.216).
  state.sessions.push({
    id: OLD_ID, student_id: 'student-0', school_id: 'danwon-high', school: '단원고', range_codes: [word.range_code], mode: 'eng2mean',
    correct: 1, total: 2, xp: 40, best_combo: 1, answered_count: 2, wrong_count: 1, unanswered_count: 0, duration_sec: 20, created_at: Date.now() - 10 * 86400000,
    answer_records: [{ word_id: 'a', answer: '맞음', ok: true }, { word_id: 'b', answer: '틀림', ok: false }], wrong_details: [{ word_id: 'b', answer: '틀림' }]
  });
  globalThis.fetch = fakeBackup(state, mode === 'parts');
  const boot = (storage = createStorageMock()) => new VocaStateObject({ storage, blockConcurrencyWhile: callback => callback(), waitUntil: () => {} }, env);

  const disk = createStorageMock();
  const lost = boot(disk);
  await lost.ready;
  const call = clientFor(lost);
  const cookie = await loginAs(call, 'student_0');
  const run = (await call('/api/practice/start', { method: 'POST', cookie, body: { school: '단원고', range_codes: [word.range_code], mode: 'eng2mean', target: 10 } })).payload;
  let question = run.question_id;
  for (let i = 0; i < 3; i++) question = (await call(`/api/practice/${run.id}/answer`, { method: 'POST', cookie, body: { question_id: question, answer: `답${i}`, prefetch_next: true } })).payload.prefetched_next.question_id;
  // V13.212 요청 직후에는 진짜 busy()가 백업을 미루고(false), 다시 할 알람을 남긴다.
  disk.alarm = null;
  assert.equal(await lost.sync.run(), false, `V13.267 (${mode}) 학생 요청 직후에는 백업을 미뤄야 합니다.`);
  assert(lost.sync.pending() && disk.alarm > Date.now(), `V13.267 (${mode}) 미룬 백업은 다시 할 알람이 있어야 합니다.`);
  // V13.155 연습 답은 답한 뒤 곧 저절로 로컬 디스크에 저장된다(flush를 부르지 않고 최대 2초 기다린다).
  let saved = 0;
  for (const end = Date.now() + 2000; saved < 3 && Date.now() < end; await new Promise(resolve => setTimeout(resolve, 20))) {
    saved = (await createLocalRepository(disk).read()).state.practices.find(item => item.id === run.id)?.total || 0;
  }
  assert.equal(saved, 3, `V13.267 (${mode}) 답 3개가 저절로 로컬 디스크에 저장되어야 합니다.`);
  lost.archivedAt = 0; // 지난 기록 옮기기 차례가 된 것으로
  await call('/api/bootstrap', { cookie });
  // 백업은 부르지 않는다: 요청이 잠잠해지면 저절로 올라가야 한다(V13.212 미루기 1초 + 다시 하기 2초).
  const until = Date.now() + 15000;
  while (Date.now() < until && (lost.sync.pending() || !lost.sync.status().last_ok_at)) await new Promise(resolve => setTimeout(resolve, 50));
  assert(!lost.sync.pending() && lost.sync.status().last_ok_mode === mode, `V13.267 (${mode}) 요청이 잠잠해지면 백업이 저절로 올라가야 합니다.`);
  lost.sync.close();
  const live = lost.mutations.current().state;
  const moved = live.sessions.find(item => item.id === OLD_ID);
  assert(moved.details_archived_at && !moved.answer_records, `V13.267 (${mode}) 열흘 지난 기록의 답 상세는 보관 표로 옮겨져 있어야 합니다.`);

  const restored = boot(); // 빈 저장소: 가진 것은 Supabase 백업뿐
  await restored.ready;
  const back = restored.mutations.current().state;
  assert.equal(canonical(back), canonical(live), `V13.267 (${mode}) 되살린 메인 상태(계정 · 기록 · 숙련도 · 진행 중 연습)가 잃기 전과 같아야 합니다.`);
  assert.deepEqual(back.practices.find(item => item.id === run.id)?.answer_records?.map(item => item.answer), ['답0', '답1', '답2'], `V13.267 (${mode}) 진행 중 연습의 답이 모두 돌아와야 합니다.`);
  const again = clientFor(restored);
  const next = await again(`/api/practice/${run.id}/answer`, { method: 'POST', cookie, body: { question_id: question, answer: '이어서' } });
  assert.equal(typeof next.payload.feedback?.ok, 'boolean', `V13.267 (${mode}) 되살린 서버에서 로그인 그대로 연습을 이어 풀 수 있어야 합니다.`);
  const open = async client => { const { payload } = await client(`/api/sessions/${OLD_ID}`, { cookie }); return payload.session || payload; };
  const summary = await open(again);
  assert(summary.xp === 40 && summary.correct === 1 && summary.total === 2, `V13.267 (${mode}) 보관한 기록도 점수 · 경험치는 돌아와야 합니다.`);
  assert.equal((await open(call)).answer_records?.length, 2, `V13.267 (${mode}) 잃기 전 서버에서는 보관한 답 상세가 열려야 합니다.`);
  await restored.mutations.flush();
  restored.sync.close();
  return Array.isArray(summary.answer_records);
}

export async function runBackupRestoreChecks() {
  const nativeFetch = globalThis.fetch;
  try {
    const details = [];
    for (const mode of ['full', 'parts']) details.push(await restoreOnce(mode));
    console.log('[backup-restore-check] PASS 통째 · 조각 백업: 메인 상태 그대로 · 진행 중 연습 이어 풀기 · 지난 기록 요약');
    // 아직 고치지 않은 빈틈(docs/session-archive-backup-plan.md): 보관 표는 Supabase로 백업하지 않는다. 숨기지 않고 매번 적는다.
    if (details.some(ok => !ok)) console.warn('[backup-restore-check] 주의: 보관 표(voca_archive)의 답 상세는 백업에 없어서, 저장소를 잃으면 일주일 지난 기록의 답안 보기는 되살아나지 않습니다.');
  } finally {
    globalThis.fetch = nativeFetch;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) runSuites('backup-restore-check', [['백업에서 되살리기', runBackupRestoreChecks]]);
