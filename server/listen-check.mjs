// V13.269 검사: 듣기(public/modules/listen-rules.js · public/listen.js · teacher-listen.js, server/listen.mjs, cloudflare/listen-store.mjs).
//   처음 낸 답만 남는다 · 정답과 대본은 답을 낸 뒤에만 · 찍은 답은 틀린 것으로 · 기록은 한 칸씩 작게 · 음원은 서명 주소로만 · 시험 자료는 저장소에 없다.
// 여기 쓰는 문항은 모두 지어낸 것이다(실제 시험 문제 · 대본 · 정답 아님).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LISTEN, findItem, itemLabel, parseListenGo, resultOf, solidItem, gapOk, gapHint, buildPack, readPack, packMeta } from '../public/modules/listen-rules.js';
import { listenNumbers } from '../public/modules/teacher-listen.js';
import { attachListenLinks, listenMedia, listenStored, verifyListen, ListenStore } from '../cloudflare/listen-store.mjs';
import { listenHome, listenAnswer, listenOpen, listenDone, listenItem, listenSave, listenSwitch, listenTable } from './listen.mjs';
import { createStorageMock } from './storage-mock.mjs';
import { publicProfile, hashToken } from './auth.mjs';
import { ACTIVITY_MODES } from './activity.mjs';
import { STATE_BUDGET_KB } from './perf-budget.mjs';
import { PRUNE_RULES } from './autoclean.mjs';
import { testSeedState } from './test-seed.mjs';
import { service } from './service.mjs';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const fails = (fn, word, status) => { try { fn(); return false; } catch (err) { return String(err.message).includes(word) && (!status || err.status === status); } };
const SCRIPT = { lines: { 1: [1, 3, 'We keep the red box under the desk.', '우리는 빨간 상자를 책상 아래에 둡니다.'] }, gaps: [{ s: 1, k: 'w', a: 'under', w: '설명' }, { s: 1, k: 'c', a: 'the red box', w: '설명' }], speak: { m: [1, 2, 4], s: [1], rec: [1], r: 1 } };
const mp3 = size => { const a = new Uint8Array(size).fill(7); a[0] = 0xff; a[1] = 0xfb; return a; };
const HEAD = { id: 'x1', title: '검사용 자료', lv: 2, items: [{ n: 1, k: '2', t: '첫 문항', p: 3, script: SCRIPT }, { n: 2, k: '5', t: '둘째 문항', p: 5 }, { n: 16, k: '31', t: '긴 담화', p: 33 }] };

export async function runListenChecks(assert) {
  // 1) 규칙.
  {
    assert(findItem(HEAD, 17)?.n === 16 && findItem(HEAD, 3) === null && itemLabel(HEAD.items[2]) === '16~17번' && itemLabel(HEAD.items[0]) === '1번', 'V13.269 17번 QR도 16~17번 문항을 연다');
    assert(parseListenGo('listen-g1-16').n === 16 && parseListenGo('listen-g1-16').set === 'g1' && ['listen-g1', 'yacha', 'listen-G1-1', 'listen-g1-1x', null, 'listen-../a-1'].every(x => parseListenGo(x) === null), 'V13.269 QR 주소는 정해진 모양만 받는다');
    const item = HEAD.items[2];
    assert(resultOf(item, { a: '32', c: 'o' }, 0) === 'O' && resultOf(item, { a: '32', c: 'o' }, 1) === 'X' && resultOf(item, { a: '31', c: 'x' }, 1) === 'G' && resultOf(item, null) === '.' && solidItem(item, { a: '31', c: 't' }) && !solidItem(item, { a: '31', c: 'x' }), 'V13.269 찍어서 맞힌 답은 따로 세고, 맞힌 것으로 치지 않는다');
    assert(gapOk(' The  red box. ', 'the red box') && gapOk('we’re', "we're") && !gapOk('', 'a') && !gapOk('the red', 'the red box') && gapHint('red box') === 'r _ _   b _ _', 'V13.269 빈칸은 대소문자 · 문장부호를 보지 않는다');
  }
  // 2) 자료 파일.
  {
    const audios = [mp3(900), mp3(700), mp3(800)], bytes = buildPack(HEAD, audios), pack = readPack(bytes.buffer), meta = packMeta(pack);
    assert(pack.items.map(x => x.audio.length).join() === '900,700,800' && pack.items[0].script.gaps.length === 2 && meta.items[0].b.join() === 'under,the red box' && !JSON.stringify(meta).includes('We keep') && !('script' in meta.items[0]), 'V13.269 자료 파일을 풀고, 서버 목록에는 대본 문장을 넣지 않는다');
    assert(fails(() => readPack(bytes.buffer.slice(0, -1)), '잘렸어요') && fails(() => readPack(new TextEncoder().encode('hello world hello').buffer), '아니거나'), 'V13.269 잘린 파일 · 다른 파일은 거절');
  }
  // 3) 학생 기록.
  {
    const state = { listenSets: [] }, p = { role: 'student', division: 'high' }, meta = packMeta(readPack(buildPack(HEAD, [mp3(9), mp3(9), mp3(9)]).buffer));
    const saved = listenSave(state, meta, 1000);
    assert(saved._listen.upload.join() === 'x1,1000' && !saved.set.on && listenHome(state, p) === null && fails(() => listenItem(state, p, { set: 'x1', n: 1 }), '열리지', 404), 'V13.269 올린 자료는 닫힌 채로 시작하고 학생에게 안 보인다');
    assert(fails(() => listenSwitch(state, { id: 'x1', on: true }, { audio: [[1, 1000], [2, 1000]], script: [[1, 1000]] }), '16~17번', 409) && fails(() => listenSwitch(state, { id: 'x1', on: true }, { audio: [[1, 1000], [2, 1000], [16, 1000]], script: [] }), '1번', 409) && fails(() => listenSwitch(state, { id: 'x1', on: true }, null), '1번', 409), 'V13.269 음원이나 대본이 덜 올라가면 열 수 없다');
    const stored = v => ({ audio: [[1, 1000], [2, 1000], [16, v]], script: [[1, 1000]] });
    assert(fails(() => listenSwitch(state, { id: 'x1', on: true }, stored(900)), '16~17번', 409), 'V13.269 다시 올리다 끊겨 옛 음원이 섞이면 열 수 없다');
    listenSwitch(state, { id: 'x1', on: true }, stored(1000));
    assert(listenHome(state, p).total === 3 && listenHome(state, { role: 'student', division: 'middle' }) === null && fails(() => listenItem(state, { role: 'student', division: 'middle' }, { set: 'x1', n: 1 }), '고등부', 403), 'V13.269 고등부 학생만');
    const first = listenItem(state, p, { set: 'x1', n: 1 });
    assert(!('key' in first) && !first._listen.script && first._listen.audio.join() === 'x1,1', 'V13.269 답을 내기 전에는 정답 · 대본 주소가 가지 않는다');
    assert(fails(() => listenOpen(state, p, { set: 'x1', n: 1 }), '먼저 듣고', 409) && fails(() => listenAnswer(state, p, { set: 'x1', n: 1, a: '6', c: 'o' }), '답을 골라') && fails(() => listenAnswer(state, p, { set: 'x1', n: 16, a: '3', c: 'o' }), '답을 골라') && fails(() => listenAnswer(state, p, { set: 'x1', n: 1, a: '2', c: 'constructor' }), '확실한지') && !p.listen, 'V13.269 잘못된 답은 저장하지 않는다');
    const sent = listenAnswer(state, p, { set: 'x1', n: 1, a: '2', c: 'x', plays: 1 }, 5);
    assert(!('key' in sent) && !('solid' in sent.item.rec) && !JSON.stringify(sent).includes('"k"'), 'V13.269 답을 내도 종이 뒷면을 끝낼 때까지 맞았는지 알려 주지 않는다');
    const twice = listenAnswer(state, p, { set: 'x1', n: 1, a: '3', c: 'o', plays: 9 }, 6);
    assert(twice.again && p.listen.x1[1].a === '2' && p.listen.x1[1].n === 1, 'V13.269 처음 낸 답만 남는다');
    assert(fails(() => listenDone(state, p, { set: 'x1', n: 1 }), '정답을 확인', 409), 'V13.269 정답을 보기 전에는 끝낼 수 없다');
    const open = listenOpen(state, p, { set: 'x1', n: 1 });
    assert(open.key === '2' && open._listen.script.join() === 'x1,1' && open.item.rec.solid === false, 'V13.269 정답을 열면 정답과 대본 주소가 함께 온다');
    const done = listenDone(state, p, { set: 'x1', n: 1, missed: [1, 1, 7, -1, 'a'], self: [2, 9], skip: true }, 9), again = listenDone(state, p, { set: 'x1', n: 1, missed: [] }, 10);
    assert(done.first && p.listen.x1[1].m.join() === '1' && p.listen.x1[1].f.join() === '2' && !p.listen.x1[1].k && again.again && !again.first && p.listen.x1[1].at === 9 && p.listen.x1[1].m.join() === '1', 'V13.269 다시 연습해도 처음 기록은 그대로');
    assert(JSON.stringify(p.listen.x1[1]).length < 80 && listenHome(state, p).done === 1, 'V13.269 학생 기록은 문항마다 작은 한 칸');
    assert(!('listen' in publicProfile({ ...p, id: 'a' })), 'V13.269 다른 화면으로 나가는 학생 정보에 듣기 기록이 없다');
    listenAnswer(state, p, { set: 'x1', n: 17, a: '32', c: 't' }, 11);
    listenSave(state, meta, 2000);
    assert(state.listenSets.length === 1 && !state.listenSets[0].on && p.listen.x1[16].a === '32', 'V13.269 같은 자료를 다시 올려도 학생 기록은 그대로');
    const table = listenTable(state, [{ id: 'a', display_name: '가', class_name: '고1A', ...p }, { id: 'b', display_name: '나' }], {}), n = listenNumbers(table.set.items, table.rows);
    assert(table.rows.length === 1 && table.students === 2 && n.guess === 1 && n.sent === 3 && n.stuck.map(x => x[0]).join() === '1,17' && n.gaps === 2 && n.heard === 1 && n.miss[0][0] === 'the red box', 'V13.269 결과표 숫자: 찍은 답 · 막힌 문항 · 놓친 소리');
    assert(fails(() => listenSave(state, { ...meta, id: '../a' }), '이름') && fails(() => listenSave(state, { ...meta, items: [meta.items[0], meta.items[0]] }), '문항을') && fails(() => listenSave(state, { ...meta, items: [] }), '문항을'), 'V13.269 잘못된 목록은 거절');
    for (let i = 1; i < LISTEN.SETS_MAX; i++) listenSave(state, { ...meta, id: 'y' + i }, 1);
    assert(fails(() => listenSave(state, { ...meta, id: 'z' }), '개까지', 409), 'V13.269 자료는 20개까지');
    const full = Array.from({ length: LISTEN.SETS_MAX }, (_, i) => ({ id: 's' + i, title: '고3 6월 모의', lv: 4, on: true, at: 1.8e12, items: Array.from({ length: 16 }, (_, k) => ({ n: k + 1, k: '1', t: '언급되지 않은 것', p: 33, b: ['recommend', 'into', 'as soon as'] })) }));
    assert(JSON.stringify(full).length / 1024 < STATE_BUDGET_KB.listenSets && PRUNE_RULES.listenSets?.kind === 'keep' && ACTIVITY_MODES.listen, 'V13.269 자료 목록이 가득 차도 크기 예산 안');
  }
  // 4) 비공개 보관함과 서명 주소.
  {
    const store = new ListenStore({ storage: createStorageMock() }), env = { VOCA_STATE_SECRET: 'check-only', LISTEN_STORE: { idFromName: x => x, get: () => ({ fetch: (url, init) => store.fetch(new Request(url, init)) }) } };
    const at = path => new URL('https://app.test' + path), go = (path, init = {}) => listenMedia(new Request(at(path), init), env, at(path));
    const now = Date.now(), up = (await attachListenLinks(env, { _listen: { upload: ['x1', 77] } }, now)).upload, both = await attachListenLinks(env, { _listen: { audio: ['x1', 1], script: ['x1', 1] } }, now);
    assert(!('_listen' in both) && both.audio.startsWith('/api/listen/media/x1/1?k=a&') && !both.audio.includes('check-only'), 'V13.269 주소에는 자료 · 문항 번호 · 시각 · 서명만');
    const put = (n, what, body) => { const path = up.replace('/0?', `/${n}?`) + '&w=' + what; return go(path, { method: 'PUT', body, headers: { 'content-length': String(body.length) } }); };
    const big = mp3(1300000), script = new TextEncoder().encode(JSON.stringify(SCRIPT));
    assert((await put(1, 'a', big)).status === 200 && (await put(1, 's', script)).status === 200 && (await put(2, 'a', mp3(50))).status === 200, 'V13.269 음원 · 대본 올리기');
    const got = await go(both.audio), bytes = new Uint8Array(await got.arrayBuffer());
    assert(got.status === 200 && got.headers.get('content-type') === 'audio/mpeg' && bytes.length === big.length && bytes.every((b, i) => b === big[i]) && (await (await go(both.script)).json()).gaps.length === 2, 'V13.269 나눠 담은 음원이 그대로 돌아온다');
    await put(1, 'a', mp3(40));
    assert((await (await go(both.audio)).arrayBuffer()).byteLength === 40, 'V13.269 다시 올리면 옛 조각이 남지 않는다');
    assert((await listenStored(env, 'x1')).audio.join('|') === '1,77|2,77' && (await listenStored(env, 'x1')).script.join() === '1,77' && (await listenStored(env, 'zz')).audio.length === 0, 'V13.269 올라온 문항 확인');
    const bad = [both.audio.replace('/x1/1?', '/x1/2?'), both.audio.replace('k=a', 'k=s'), both.audio.replace(/s=\w{4}/, 's=0000'), '/api/listen/media/x1/1', both.audio.replace(/e=\d+/, 'e=99999999999999'), both.audio + '&v=3'];
    for (const path of bad) assert((await go(path)).status === 403, 'V13.269 서명이 안 맞으면 음원을 주지 않는다');
    assert(await verifyListen(env, at(both.audio), 'GET', now + LISTEN.LINK_MS + 1) === null && await verifyListen(env, at(both.audio), 'GET', now) && await verifyListen(env, at(both.audio), 'PUT', now) === null && await verifyListen(env, at(up), 'GET', now) === null, 'V13.269 주소는 10분 뒤 닫히고, 받는 주소로 올릴 수 없다');
    assert((await go(both.audio, { headers: { 'sec-fetch-site': 'cross-site' } })).status === 403 && (await put(3, 'a', new TextEncoder().encode('<html>'))).status === 415 && (await put(3, 's', new TextEncoder().encode('{}'))).status === 415, 'V13.269 다른 사이트 · 음원이 아닌 파일은 거절');
    assert((await go(up.replace('/0?', '/3?') + '&w=a', { method: 'PUT', body: mp3(10), headers: { 'content-length': String(LISTEN.AUDIO_MAX + 1) } })).status === 413, 'V13.269 너무 큰 파일은 거절');
  }
  // 5) 서버 길: 실제 요청으로.
  {
    const state = await testSeedState(), student = state.profiles.find(x => x.username === 'ts1'), admin = state.profiles.find(x => x.username === 'tteacher');
    for (const [token, x] of [['ls-s', student], ['ls-t', admin]]) state.tokens.push({ hash: hashToken(token), user_id: x.id, created_at: Date.now(), expires_at: Date.now() + 1e7 });
    const call = (method, path, body = {}, token = 'ls-s', options = {}) => service(state, method, path, body, token, options), meta = packMeta(readPack(buildPack(HEAD, [mp3(9), mp3(9), mp3(9)]).buffer));
    const denied = (...a) => call(...a).then(() => 0, e => e.status);
    assert((await call('GET', '/bootstrap')).listen === null && await denied('POST', '/teacher/listen/save', meta) === 403, 'V13.269 자료가 없으면 카드가 없고, 학생은 자료를 올릴 수 없다');
    await call('POST', '/teacher/listen/save', meta, 'ls-t');
    assert(await denied('POST', '/teacher/listen/switch', { id: 'x1', on: true }, 'ls-t') === 409, 'V13.269 보관함 확인 없이는 열 수 없다');
    await call('POST', '/teacher/listen/switch', { id: 'x1', on: true }, 'ls-t', { listenStored: { audio: [1, 2, 16].map(n => [n, state.listenSets[0].at]), script: [[1, state.listenSets[0].at]] } });
    const before = (await call('GET', '/bootstrap')).stats.points_balance;
    await call('POST', '/listen/answer', { set: 'x1', n: 1, a: '2', c: 'o', plays: 1 });
    await call('POST', '/listen/open', { set: 'x1', n: 1 });
    const done = await call('POST', '/listen/done', { set: 'x1', n: 1, missed: [0] }), boot = await call('GET', '/bootstrap');
    assert(!('first' in done) && boot.listen.done === 1 && boot.listen.total === 3 && !boot.profile.listen && boot.stats.points_balance === before && student.activity.at(-1).k === 'listen', 'V13.269 끝낸 문항이 카드에 세어지고 활동 기록에 남는다(코인 없음)');
    const table = await call('GET', '/teacher/listen', { school: 'all' }, 'ls-t');
    assert(table.rows.length === 1 && table.rows[0].r[1].m[0] === 0 && !JSON.stringify(table).includes('password') && await denied('GET', '/teacher/listen', { school: 'nope' }, 'ls-t') === 403 && await denied('GET', '/teacher/listen', {}) === 403, 'V13.269 결과표는 맡은 학교만, 선생님만');
    admin.teacher_role = 'teacher'; delete admin.owner;
    assert(await denied('POST', '/teacher/listen/save', meta, 'ls-t') === 403 && (await call('GET', '/teacher/listen', {}, 'ls-t')).rows.length === 1, 'V13.269 자료 올리기는 관리자만, 결과표는 모든 선생님');
  }
  // 6) 연결 · 화면.
  {
    const app = source('../public/app.js'), ui = source('../public/listen.js'), worker = source('../cloudflare/worker.mjs'), wrangler = source('../wrangler.jsonc');
    assert(app.includes("A.screen = 'listen';") && ui.includes('class="session-app ls"') && app.includes("await import('./listen.js')") && source('./build-assets.mjs').includes('blank-writing|listen|') && !/from '\.\/listen\.js'/.test(app), 'V13.269 듣기 화면은 필요할 때만 받는다');
    assert(app.includes('if (listenGo) openGo(go);') && app.includes('if (!afterLoginGo() && ') && app.includes('startPolling(); afterLoginGo();') && app.includes('A.listenLater = listen;') && app.includes('if (later) openListening(later)') && app.includes('leaveListen(); A.listenLater = null;'), 'V13.269 QR은 이미 로그인 · 로그인 직후 · 가입 직후(첫 펫을 고른 뒤) 모두 그 문항을 연다');
    assert(ui.includes('at.script = await grab(') && ui.includes('if (!over && !au.paused) return;') && ui.includes('unlock(voice)') && ui.includes('place !== `${S.m}-${S.k}`') && ui.includes('runs.forEach(freeRecs); runs.clear();'), 'V13.269 받는 중에 나가도 문항이 깨지지 않고, 밖에서 소리가 멈추면 다시 누를 수 있고, 다른 학생이 로그인하면 녹음을 지운다');
    assert(ui.includes("nav('나가기'") && ui.includes("'문항 나가기'") && ui.includes('aria-label="${label}"') && ui.includes('getTracks().forEach(x => x.stop())') && !/api\([^)]*(blob|chunks|recs)/i.test(ui), 'V13.269 뒤로 가기 단추 · 마이크 끄기 · 녹음은 보내지 않는다');
    assert((wrangler.match(/"LISTEN_STORE"/g) || []).length === 2 && wrangler.includes('"tag": "v6"') && worker.includes('export { ListenStore }') && worker.indexOf('LISTEN_PATH.test(url.pathname)') < worker.indexOf('// V13.129: 너무 큰 요청은') && source('./index.mjs').includes('delete result._listen;'), 'V13.269 보관함은 운영 · 테스트 앱에 따로 있고, 음원은 메인 객체를 거치지 않는다');
    const files = ['../public', '../public/modules', '../public/assets', '../data', '..'].flatMap(dir => { try { return readdirSync(fileURLToPath(new URL(dir, import.meta.url))); } catch { return []; } });
    assert(!files.some(f => /\.listen$/.test(f)) && source('../.gitignore').includes('*.listen'), 'V13.269 시험 자료 파일(.listen)은 저장소에 넣지 않는다');
  }
}
