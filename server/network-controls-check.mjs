// V13.265 연결 · 조작 고침 검사: 느린 인터넷에서 나가기 · 결과 화면, 야차전 다시 연결, 폰 뒤로가기, 버튼 잠김, 쓰던 답,
//   시작 화면, 방 코드 시도 제한, 펫 아레나 다시 들어가기, 자정을 넘긴 10초 맞추기, 야바위 다시 보내기, 로그아웃한 폰의 알림.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { emptyState, migrateState } from './state.mjs';
import { passwordHash } from './auth.mjs';
import { service } from './service.mjs';
import { JOIN_CODE, joinCodeGuard, joinCodeRoom } from './join-guard.mjs';
import { yabawiDeal, yabawiPick } from './yabawi.mjs';
import { timingStart, timingFinish } from './timing.mjs';
import { TIMING } from '../public/modules/timing-rules.js';
import { ballAt, roundMs } from '../public/modules/yabawi-rules.js';
import { liveOpen, liveJoin } from './arena-live.mjs';
import { ArenaRoom } from '../cloudflare/arena-room.mjs';
import { dayKey } from '../public/modules/core.js';

const source = path => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const status = fn => { try { fn(); return 200; } catch (e) { return e.status || 500; } };
const between = (text, a, b) => { const i = text.indexOf(a); return i < 0 ? '' : text.slice(i, text.indexOf(b, i + a.length)); };

export async function runNetworkControlChecks(assert) {
  const app = source('../public/app.js'), sessions = source('../public/modules/sessions.js'), battle = source('../public/modules/battle.js');

  /* ---------- 1 · 2 나가기는 먼저 그리고 데이터는 뒤에서 ---------- */
  const behind = between(app, 'async function refreshBehind', '\nfunction leaveTo');
  assert(behind.includes('turn !== behindTurn') && behind.includes('A.data.profile?.id !== who') && behind.includes('!!A.screen') && behind.indexOf('if (stale()) return;') < behind.indexOf('applyBootstrap(data)'),
    'V13.265 뒤에서 받은 데이터는 그 사이 다른 화면을 열었거나 계정이 바뀌었으면 넣지 않는다');
  assert(/function leaveTo\([^)]*\) \{[^\n]*render\(\);[^\n]*return refreshBehind\(\); \}/.test(app), 'V13.265 나가기는 화면을 먼저 그리고 최신 데이터는 뒤에서 받는다');
  for (const open of ['openWallGame', 'openArena', 'openClaw', 'openHunt', 'openRunner', 'openTiming', 'openReel', 'openClassTv', 'openBlankWriting', 'openBracketTv', 'openPartyTv']) {
    const calls = app.split('\n').filter(line => line.includes(`${open}(A,`) && !line.includes("location.replace('/')")); // 주소로 따로 연 TV 화면은 빼고
    assert(calls.length > 0 && calls.every(line => line.includes('leaveTo(')), `V13.265 ${open}의 나가기는 인터넷을 기다리지 않는다`);
  }
  assert(sessions.includes('const go = tab => leaveResult(tab, x.id);'), 'V13.265 연습 결과의 두 버튼은 leaveResult로 나간다');
  for (const id of ['result-home', 'practice-home', 'practice-records', 'practice-next-exam'])
    assert(new RegExp(`#${id}'\\)[^\\n]*(leaveResult|=> go)\\(`).test(sessions), `V13.265 결과 화면 버튼 #${id}은 인터넷이 끊겨도 바로 화면을 바꾼다`);
  const leaveResult = between(sessions, 'function leaveResult', '\n}');
  assert(leaveResult && !/await/.test(leaveResult) && /render|draw/i.test(leaveResult) && leaveResult.includes('behind'), 'V13.265 결과 화면 나가기는 응답을 기다리지 않고 뒤에서 새로 받는다');

  /* ---------- 3 야차전 다시 연결 ---------- */
  assert(battle.includes('data-yb="reconnect"') && between(battle, 'function lostCard', '\n}').includes('data-yb="exit"') && battle.includes("addEventListener('online'"), 'V13.265 야차전: 여덟 번 실패하면 다시 연결 · 나가기 카드, 인터넷이 돌아오면 저절로 다시 연결');
  assert(/B\.retries\s*(>=|>|<)|\+\+B\.retries|B\.retries\+\+/.test(battle), 'V13.265 야차전 다시 연결은 횟수가 정해져 있다(끝없이 하지 않는다)');

  /* ---------- 4 폰 뒤로가기(가짜 브라우저로 방문 기록까지) ---------- */
  assert(app.includes("import { startBackButton } from './modules/back-button.js'") && app.includes('startBackButton(A, navigate)'), 'V13.265 폰 뒤로가기는 한 곳에서 모든 화면을 맡는다');
  assert(!/pushState|popstate/.test(sessions) && sessions.includes('setBackBlock('), 'V13.265 실전시험 뒤로 막기도 같은 한 칸을 쓴다(방문 기록에 따로 쌓지 않는다)');
  await backButtonChecks(assert);

  /* ---------- 5 버튼 잠김: await 뒤에는 event.currentTarget이 비어 있다 ---------- */
  const files = ['../public/app.js', ...readdirSync(fileURLToPath(new URL('../public/modules/', import.meta.url))).filter(n => n.endsWith('.js')).map(n => '../public/modules/' + n)];
  const late = files.flatMap(f => source(f).split('\n').map((line, i) => ({ f, i: i + 1, line })).filter(x => /(catch\b[^\n]*|await [^\n;]*;[^\n]*)\b(event|e)\.currentTarget/.test(x.line)));
  assert(!late.length, 'V13.265 오류 뒤에 버튼을 풀 때 event.currentTarget을 쓰지 않는다: ' + late.map(x => `${x.f}:${x.i}`).join(', '));

  /* ---------- 6 쓰던 답 지키기 ---------- */
  const redraw = between(sessions, 'function refreshPracticeView', '\n}');
  assert(redraw.includes('drawnKey') && redraw.includes('keepDraft(') && between(sessions, 'async function syncPracticeState', '\n}').includes('refreshPracticeView('), 'V13.265 앱을 바꿨다 오거나 인터넷이 돌아와도 같은 문제면 쓰던 답을 지우지 않는다');
  assert(['passed_left', 'leaves', 'can_pass', 'question_deadline'].every(k => between(sessions, 'const drawnKey', ';\n').includes(k)), 'V13.265 다시 그릴지는 화면에 나오는 값으로 정한다(남은 PASS · 이탈 · 제한 시간)');

  /* ---------- 7 시작 화면 ---------- */
  const open = between(app, 'async function openApp', '\n}\n');
  assert(open.includes('if (e.status === 401) { stopStart(); return loginView(); }') && (open.match(/loginView\(\)/g) || []).length === 1, 'V13.265 로그인 화면은 서버가 401이라고 답했을 때만 나온다');
  assert(app.includes('id="start-retry"') && /START_RETRY_MS = \[3000, 6000, 12000, 24000\]/.test(app) && open.includes('startTries < START_RETRY_MS.length') && app.includes('if (starting) return openApp();'), 'V13.265 시작 화면: 다시 시도 버튼, 점점 늦게 네 번까지만, 인터넷이 돌아오면 이어서 연다');

  /* ---------- 8 방 코드 시도 제한 ---------- */
  {
    assert(joinCodeRoom('/api/battle/join') === 'battle' && joinCodeRoom('/api/dungeon/preview') === 'dungeon' && joinCodeRoom('/api/battle/home') === null, 'V13.265 방 코드를 넣는 요청만 센다');
    const rates = new Map(), now = 1e12, tryAs = (student, error, at = now, address = 'ip') => { let done; const s = status(() => { done = joinCodeGuard(rates, { room: 'battle', student, address, now: at }); }); done?.(error); return s; };
    for (let i = 0; i < 60; i++) if (tryAs('s' + (i % 30), null) !== 200) throw new Error('맞는 코드가 막혔다');
    assert(rates.size === 0, 'V13.265 같은 와이파이의 30명이 두 번씩 들어가도 세지 않는다(남는 기록 없음)');
    const wrong = { status: 404 };
    const codes = Array.from({ length: JOIN_CODE.STUDENT_MAX + 1 }, () => tryAs('bad', wrong));
    assert(codes.slice(0, -1).every(s => s === 200) && codes.at(-1) === 429 && tryAs('good', null) === 200, 'V13.265 한 학생이 20번 틀리면 그 학생만 막히고 옆 학생은 들어간다');
    assert(tryAs('bad', wrong, now + JOIN_CODE.WINDOW_MS + 1) === 200, 'V13.265 10분이 지나면 다시 넣을 수 있다');
    const held = []; let blocked = 0;
    for (let i = 0; i < 50; i++) { try { held.push(joinCodeGuard(rates, { room: 'dungeon', student: 'burst', address: 'x', now })); } catch { blocked++; } }
    assert(held.length === JOIN_CODE.STUDENT_MAX && blocked === 50 - JOIN_CODE.STUDENT_MAX, 'V13.265 한꺼번에 보내도 20번까지만 받는다(떠보기 막기)');
    const many = new Map(); let n = 0;
    for (let i = 0; i < 400; i++) { try { joinCodeGuard(many, { room: 'battle', student: 'a' + i, address: 'y', now })(wrong); n++; } catch {} }
    assert(n === JOIN_CODE.ADDRESS_MAX, 'V13.265 계정을 바꿔 가며 틀려도 같은 주소에서 10분에 200번까지');
    const worker = source('../cloudflare/worker.mjs');
    assert(worker.includes('joinCodeGuard(this.rates') && !worker.includes(':battle-join`') && !worker.includes(':dungeon-join`'), 'V13.265 서버가 새 제한을 쓴다(주소마다 30번 제한은 없앴다)');
  }

  /* ---------- 9 펫 아레나 다시 들어가기 ---------- */
  {
    const school = { id: 's1', division: 'high' }, stu = id => ({ id, role: 'student', active: true, display_name: id, class_name: '고1A', school_id: 's1', division: 'high' });
    const a = stu('na-a'), b = stu('na-b'), state = { profiles: [a, b] }, now = 9e12, pets = [{ key: 'dog', form: 2, level: 5, s2: 0 }];
    const made = liveOpen(state, a, school, pets, { id: '22222222-2222-4222-8222-222222222222', now });
    const first = liveJoin(state, b, school, pets, { code: made.room.code, now: now + 1000 }), again = liveJoin(state, b, school, pets, { code: made.room.code, now: now + 2000 });
    const m1 = first._arenas.at(-1), m2 = again._arenas?.at(-1);
    assert(m2?.action === 'join' && m2.again && m2.ticket === m1.ticket && m2.player.id === 'na-b' && state.arenaInvites[0].m.length === 2, 'V13.265 이미 들어왔던 손님이 다시 들어가면 방에도 다시 알린다(인원은 그대로)');
    const store = new Map(), ctx = { storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAlarm: async () => {}, deleteAll: async () => store.clear() }, blockConcurrencyWhile: fn => fn(), getWebSockets: () => [], getTags: () => [] };
    const room = new ArenaRoom(ctx, { VOCA_STATE_SECRET: 't' }, { timers: false }); await room.ready;
    const send = async msg => { const res = await room.admin(msg); return { status: res.status, ...(await res.json()) }; };
    await send(made._arenas.at(-1)); const j1 = await send(m1); const before = JSON.stringify(room.room); const j2 = await send(m2);
    assert(j1.ok && j2.ok && j2.again && JSON.stringify(room.room) === before, 'V13.265 자리가 있는 손님의 들어가기가 두 번 와도 방은 달라지지 않는다');
    const ui = source('../public/modules/arena-live.js');
    assert(ui.includes("join', { id: d.room.id") && ui.includes('d.room.id !== leftRoom') && ui.includes('if (d.room.is_host) return enter(d.room);'), 'V13.265 화면: 손님은 방에 다시 알리고 들어가고, 스스로 나온 방에는 저절로 들어가지 않는다');
  }

  /* ---------- 10 자정을 넘긴 10초 맞추기 ---------- */
  {
    const start = Date.parse('2026-11-08T14:59:55Z'), end = start + TIMING.COUNTDOWN_MS + 10000 + 100; // 한국 일요일 23:59:55 → 월요일
    const daily = { day: dayKey(start), target: 10000, show: 0, msg: '', auto: false }, p = { id: 'tn-a', pets: [{ key: 'dog' }] }, base = { id: 'tn-b', pets: [{ key: 'dog' }] };
    timingStart(p, { id: 'tn-0001', mode: 'daily', daily, echo: start - 100, now: start });
    timingFinish(p, { id: 'tn-0001', ms: 10020, result: 'press', now: end });
    const early = start - 3600000;
    timingStart(base, { id: 'tn-0002', mode: 'daily', daily, echo: early - 100, now: early });
    timingFinish(base, { id: 'tn-0002', ms: 10020, result: 'press', now: early + (end - start) });
    assert(dayKey(end) !== dayKey(start) && p.timing.dc.d === dayKey(start) && p.timing.dc.e === 20 && p.timing.d === dayKey(start), 'V13.265 자정을 넘겨 끝난 챌린지는 시작한 날 기록에 남는다');
    assert(JSON.stringify(p.timing.wk) === JSON.stringify(base.timing.wk), 'V13.265 주간 기록도 시작한 날의 주로 정산한다(일요일 밤 → 월요일)');
  }

  /* ---------- 11 작은 것 ---------- */
  {
    assert(!/[^$]\$\('\[data-memorize-word\]'\)\.find/.test(app), 'V13.265 단어 외우기 다음 단어는 여러 개 고르기($$)로 찾는다');
    const now = Date.UTC(2026, 11, 2, 3), p = { id: 'yb-r', role: 'student' }, d = yabawiDeal(p, { bet: 10 }, 100, { now }), at = now + roundMs(d.round) + 10;
    const r1 = yabawiPick(p, { slot: (ballAt(d.round) + 1) % d.round.cups, rid: d.round.rid }, { now: at }), spent = p.points_spent, plays = p.yabawi.plays;
    const r2 = yabawiPick(p, { slot: 0, rid: d.round.rid }, { now: at + 4000 });
    assert(r1.result === 'lose' && r1.done && r2.again && r2.result === 'lose' && r2.ball === r1.ball && p.points_spent === spent && p.yabawi.plays === plays, 'V13.265 야바위: 응답을 못 받아 다시 보낸 고르기는 같은 결과(두 번 정산하지 않는다)');
    assert(status(() => yabawiPick(p, { slot: 0, rid: 'other' }, { now: at + 5000 })) !== 200 && JSON.stringify(p.yabawi.last).length < 1200, 'V13.265 다른 판 번호는 받지 않고, 남기는 답은 마지막 하나뿐이다');
    assert(source('../public/modules/yabawi.js').includes('rid:') && source('./service.mjs').includes('if (result.done && !result.again) logActivity'), 'V13.265 야바위 화면이 판 번호를 보내고, 다시 보낸 답은 기록에 또 남기지 않는다');
    const start = between(source('../public/modules/runner.js'), 'async function startGame', '\n}');
    assert(start.includes('const mine = R') && (start.match(/R !== mine/g) || []).length >= 1, 'V13.265 펫 대행진: 시작을 기다리다 나가면 조용히 멈춘다');
    assert(/@media ?\(max-width: ?430px\)\{\.cw-ctrl[^\n]*\.cw-drop\{width:min\(/.test(source('../public/v13181.css')), 'V13.265 인형뽑기: 좁은 폰에서 DROP이 잘리지 않게 조작 칸을 줄인다');
  }

  /* ---------- 11-ㅁ 방장이 지워진 던전 방 · 12 로그아웃한 폰의 알림 ---------- */
  {
    const state = emptyState(), hash = await passwordHash('QaNetwork1!');
    const stu = id => ({ id, username: id, display_name: id, role: 'student', active: true, class_name: '고1A', school_id: 'danwon-high', school: '단원고', division: 'high', password: hash, passwordHash: hash, password_hash: hash, pets: [{ key: 'dog', form: 2, level: 3 }], avatar_key: 'dog' });
    state.profiles.push(stu('qa-net-a'), stu('qa-net-b')); migrateState(state);
    const login = async id => (await service(state, 'POST', '/login', { username: id, password: 'QaNetwork1!', division: 'high' }, null))._cookie;
    const a = await login('qa-net-a'), b = await login('qa-net-b');
    const range = (await service(state, 'GET', '/bootstrap', {}, a)).books.flatMap(x => x.words || [])[0].range_code;
    const { room } = await service(state, 'POST', '/dungeon/rooms', { cut: 'c3', range_codes: [String(range)] }, a);
    await service(state, 'POST', '/dungeon/join', { code: room.code, range_codes: [String(range)] }, b);
    state.profiles.splice(state.profiles.findIndex(x => x.id === 'qa-net-a'), 1);
    const home = await service(state, 'GET', '/dungeon/home', {}, b).catch(e => ({ error: e.message }));
    assert(!home.error && home.room?.id === room.id && home.room.host === '', 'V13.265 방장 계정이 지워져도 던전 입구가 열린다 ' + (home.error || ''));

    const sub = n => ({ endpoint: `https://fcm.googleapis.com/fcm/send/net-${n}`, keys: { p256dh: 'BPk', auth: 'aa' } });
    state.push = { ...(state.push || {}), subs: { 'qa-net-b': [sub(1), sub(2)] } };
    const c = await login('qa-net-b');
    await service(state, 'POST', '/logout', { push_endpoint: sub(1).endpoint }, c);
    assert(JSON.stringify(state.push.subs['qa-net-b'].map(x => x.endpoint)) === JSON.stringify([sub(2).endpoint]), 'V13.265 로그아웃하면 그 폰의 알림 주소만 지운다(다른 기기는 그대로)');
    await service(state, 'POST', '/logout', {}, b);
    assert(state.push.subs['qa-net-b'].length === 1 && app.includes('push_endpoint: sub.endpoint') && app.includes('pushChecked !== A.data.profile.id'), 'V13.265 알림을 안 켠 폰의 로그아웃은 전과 같고, 다음 학생이 로그인하면 알림을 다시 맞춘다');
  }
}

// 브라우저 대신 쓰는 아주 작은 흉내: 방문 기록(뒤 · 앞 · 넣기)과 버튼 몇 개만 있다.
async function backButtonChecks(assert) {
  const names = ['window', 'document', 'history', 'location', 'innerWidth', 'innerHeight', 'getComputedStyle', 'MutationObserver'];
  const kept = names.map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const put = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value });
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const listeners = {}, watchers = [];
  const stack = [{ page: '앱 밖' }, { state: null }]; let at = 1, outside = 0;
  const move = by => setTimeout(() => { const to = at + by; if (to < 0 || to >= stack.length) return; at = to; if (at === 0) { outside++; at = 1; return; } for (const f of listeners.popstate || []) f({}); }, 1);
  const history = { get state() { return stack[at].state; }, pushState(state) { stack.splice(at + 1); stack.push({ state }); at++; }, back: () => move(-1), forward: () => move(1) };
  const button = (label, dataset, click) => ({ disabled: false, id: '', dataset, click, contains: () => false, closest: () => null, getClientRects: () => [1], getAttribute: k => k === 'aria-label' ? label : null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 40, height: 40 }) });
  const box = id => ({ id, children: [], buttons: [], tagName: 'DIV', classList: { contains: () => false }, querySelectorAll(s) { return s === 'button' ? this.buttons : []; }, get lastElementChild() { return this.children.at(-1); }, getBoundingClientRect: () => ({ width: 0, height: 0 }) });
  const appEl = box('app'), modal = box('modal-root'), body = { children: [appEl, modal] };
  const changed = () => watchers.forEach(f => f());
  try {
    put('window', { addEventListener: (k, f) => (listeners[k] ||= []).push(f) });
    put('document', { body, getElementById: id => ({ app: appEl, 'modal-root': modal })[id] || null, elementFromPoint: () => appEl.buttons[0] || null, querySelector: () => null, querySelectorAll: () => [] });
    put('history', history); put('location', { href: '/' }); put('innerWidth', 360); put('innerHeight', 640); put('getComputedStyle', () => ({ visibility: 'visible' }));
    put('MutationObserver', class { constructor(f) { watchers.push(f); } observe() {} });
    const A = { data: { profile: { role: 'student' }, stats: {} }, tab: 'home', screen: null };
    const { startBackButton, setBackBlock } = await import('../public/modules/back-button.js?check=v13265');
    startBackButton(A, tab => { A.tab = tab; changed(); });
    assert(stack.length === 2, 'V13.265 첫 화면에서는 방문 기록을 건드리지 않는다');
    let exits = 0;
    const openGame = () => { A.screen = 'new-game'; appEl.buttons = [button('나가기', {}, () => { exits++; A.screen = null; appEl.buttons = []; changed(); })]; changed(); };
    for (let i = 0; i < 12; i++) { openGame(); await wait(4); history.back(); await wait(6); }
    assert(exits === 12 && outside === 0 && stack.length <= 3, `V13.265 처음 보는 게임도 뒤로가기 = 나가기, 열두 번 드나들어도 방문 기록은 한 칸만(${stack.length})`);
    // 확인 창: 첫 뒤로 = 창 띄우기, 다음 뒤로 = 창 닫기(계속하기), 앱은 그대로.
    A.screen = 'asks'; appEl.buttons = [button('나가기', {}, () => { const m = box('m'); m.buttons = [button('계속', { confirm: 'no' }, () => { modal.children = []; changed(); })]; modal.children = [m]; changed(); })]; changed(); await wait(4);
    history.back(); await wait(6); const asked = modal.children.length; history.back(); await wait(6);
    assert(asked === 1 && modal.children.length === 0 && A.screen === 'asks' && outside === 0, 'V13.265 확인 창이 있는 화면은 창을 띄우고, 한 번 더 누르면 계속하기');
    let blockedCount = 0; setBackBlock(() => { blockedCount++; return true; });
    for (let i = 0; i < 5; i++) { history.back(); await wait(6); }
    assert(blockedCount === 5 && A.screen === 'asks' && outside === 0 && stack.length <= 3, 'V13.265 실전시험은 뒤로를 여러 번 눌러도 그대로');
    setBackBlock(null); A.screen = null; appEl.buttons = []; A.tab = 'arcade'; changed(); await wait(4);
    history.back(); await wait(200);
    assert(A.tab === 'home' && outside === 0, 'V13.265 다른 탭에서 뒤로 = 첫 화면');
    history.back(); await wait(10);
    assert(outside === 1, 'V13.265 첫 화면에서 뒤로 = 전처럼 앱을 나간다');
  } finally {
    await wait(420); // 남은 확인 시계(앞으로 가기 0.4초)가 끝난 뒤에 되돌린다
    for (const [k, d] of kept) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let n = 0;
  await runNetworkControlChecks((ok, label) => { if (!ok) { console.log('FAIL', label); process.exitCode = 1; } else n++; });
  console.log(`[network-controls-check] ${n}개 통과`);
}
