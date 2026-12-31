// V13.272 검사: 화면 고르기(원래 · A · B) 공통 기능과 놀이터 세 안.
//   프로필 한 칸만 · 원래를 고른 것과 아직 안 고른 것을 섞지 않음 · 3일 뒤 한 번 · 관리자 GET · 고른 안의 파일만 · 세 안 모두 게임 번호 입력과 증권거래소.
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MOOD_AFTER_MS, SCREEN_KEYS, nextChoice, moodDue, pickedView, askedBefore, screenStats } from '../public/modules/screen-choice-rules.js';
import { registerScreen, screenView, screenSettings, screenMoodCard, screenNow } from '../public/modules/screen-choice.js';
import { screenTable } from '../public/modules/teacher-screens.js';
import { playgroundHtml as original } from '../public/modules/playground-menu.js';
import { playgroundHtml as viewA } from '../public/screens/play-a.js';
import { playgroundHtml as viewB } from '../public/screens/play-b.js';
import { saveScreenChoice, teacherScreens } from './screen-choice.mjs';
import { teacherRoute } from './teacher-roles.mjs';
import { RESPONSE_BUDGET_KB } from './perf-budget.mjs';
import { testSeedState } from './test-seed.mjs';
import { hashToken } from './auth.mjs';
import { service } from './service.mjs';

const path = p => fileURLToPath(new URL(p, import.meta.url)), source = p => readFileSync(path(p), 'utf8');

export async function runScreenChoiceChecks(assert, expectStatus) {
  const DAY = 86400000, T = 1.8e12;
  // 1) 규칙.
  {
    const later = nextChoice(null, '', T), a = nextChoice(later, 'a', T + 1), same = nextChoice(a, 'a', T + 5), b = nextChoice({ ...a, mood: 'good' }, 'b', T + 9);
    assert(pickedView(later) === null && askedBefore(later) && !askedBefore(null) && a.v === 'a' && a.n === 0 && same === a && b.v === 'b' && b.n === 1 && b.f === 'a' && !b.mood && nextChoice(b, '', T + 10) === b, 'V13.272 "나중에"는 고른 것이 아니고 다시 묻지 않는다 · 같은 안을 또 눌러도 그대로 · 바꾸면 횟수와 전 화면만 남는다');
    assert(!moodDue(a, a.at + MOOD_AFTER_MS - 1) && moodDue(a, a.at + MOOD_AFTER_MS) && !moodDue({ ...a, mood: 'ok' }, a.at + 9 * DAY) && !moodDue(later, T + 9 * DAY) && MOOD_AFTER_MS === 3 * DAY, 'V13.272 느낌은 고른 지 3일 뒤 한 번만 묻는다(안 고른 학생에게는 묻지 않는다)');
    let e = null; for (let i = 0; i < 300; i++) e = nextChoice(e, i % 2 ? 'a' : 'b', T + i);
    assert(e.n === 99 && JSON.stringify(e).length < 80, 'V13.272 몇 번을 바꿔도 한 칸 크기가 늘지 않는다');
  }
  // 2) 저장 · 숫자.
  {
    const fails = (fn, status) => { try { fn(); return false; } catch (err) { return err.status === status; } };
    const p = {};
    assert(fails(() => saveScreenChoice(p, { key: 'home', view: 'a' }), 400) && fails(() => saveScreenChoice(p, { key: 'play', view: 'c' }), 400) && fails(() => saveScreenChoice(p, { key: '__proto__', view: 'a' }), 400) && fails(() => saveScreenChoice(p, { key: 'play', mood: 'good' }), 409) && !p.screens, 'V13.272 없는 화면 · 없는 안 · 고르기 전 느낌은 거절하고 아무것도 쓰지 않는다');
    saveScreenChoice(p, { key: 'play', view: 'a' }, T); saveScreenChoice(p, { key: 'study', view: 'o' }, T);
    assert(fails(() => saveScreenChoice(p, { key: 'play', mood: 'good' }, T + DAY), 409) && fails(() => saveScreenChoice(p, { key: 'play', mood: 'toString' }, T + 4 * DAY), 400), 'V13.272 3일 전 느낌 · 없는 느낌은 받지 않는다');
    saveScreenChoice(p, { key: 'play', mood: 'good' }, T + 4 * DAY); saveScreenChoice(p, { key: 'play', mood: 'bad' }, T + 5 * DAY);
    assert(p.screens.play.mood === 'good' && p.screens.study.v === 'o', 'V13.272 느낌은 처음 답만 남고 화면마다 따로 저장한다');
    const s = screenStats([{ division: 'high', ...p }, { division: 'high' }, { division: 'middle', screens: { play: { v: '', at: T, n: 0 } } }, { division: 'middle', screens: { play: { v: 'o', at: T, n: 1, f: 'b' } } }]).play;
    assert(s.high.total === 2 && s.high.none === 1 && s.high.views.a.good === 1 && s.middle.none === 1 && s.middle.later === 1 && s.middle.views.o.now === 1 && s.middle.changed === 1 && s.middle.views.b.left === 1 && s.elementary.total === 0, 'V13.272 부마다 세고, 원래를 고른 학생과 아직 안 고른 학생을 따로 센다');
    const table = screenTable('play', s);
    assert(table.includes('전체 · 고른 학생 2명 · 아직 안 고름 2명(그중 "나중에" 1명) · 바꾼 학생 1명') && table.includes('중등 ·') && !table.includes('초등 ·'), 'V13.272 선생님 표는 전체와 학생이 있는 부만 보인다');
  }
  // 3) 서버 길: 학생은 자기 칸만, 반응은 관리자 GET만.
  {
    const state = await testSeedState(), stu = state.profiles.find(p => p.username === 'ts1'), admin = state.profiles.find(p => p.role === 'teacher' && p.username === 'tteacher');
    for (const [id, t] of [[stu.id, 'sc-stu'], [admin.id, 'sc-admin']]) state.tokens.push({ hash: hashToken(t), user_id: id, expires_at: Date.now() + DAY });
    const others = JSON.stringify(state.profiles.filter(p => p !== stu));
    const res = await service(state, 'POST', '/screen-choice', { key: 'play', view: 'b' }, 'sc-stu');
    assert(res.screens.play.v === 'b' && stu.screens.play.v === 'b' && JSON.stringify(state.profiles.filter(p => p !== stu)) === others && (await service(state, 'GET', '/bootstrap', {}, 'sc-stu')).profile.screens.play.v === 'b', 'V13.272 고른 화면은 그 학생 프로필에만 저장하고 첫 화면 응답으로 따라온다(폰을 바꿔도 같다)');
    await expectStatus(403, () => service(state, 'POST', '/screen-choice', { key: 'play', view: 'a' }, 'sc-admin'), 'V13.272 선생님 계정은 고르지 않는다');
    await expectStatus(403, () => service(state, 'GET', '/teacher/screens', {}, 'sc-stu'), 'V13.272 학생은 반응 숫자를 볼 수 없다');
    state.profiles.push({ ...stu, id: 'sc-preview', username: 'sc-preview', preview_owner_id: admin.id }, { ...stu, id: 'sc-off', username: 'sc-off', active: false });
    const before = JSON.stringify(state.profiles), seen = await service(state, 'GET', '/teacher/screens', {}, 'sc-admin'), sums = Object.values(seen.screens.play);
    assert(sums.reduce((n, d) => n + d.views.b.now, 0) === 1 && JSON.stringify(state.profiles) === before && teacherRoute('GET', '/teacher/screens').need === 'admin', 'V13.272 반응은 관리자만 GET으로 보고, 미리보기 학생 · 끈 계정은 세지 않고, 아무것도 쓰지 않는다');
    assert(Buffer.byteLength(JSON.stringify(teacherScreens(state))) / 1024 < RESPONSE_BUDGET_KB.teacher_screens, 'V13.272 반응 응답은 예산 안(학생 수와 상관없이 숫자만)');
    const kid = { ...stu, id: 'sc-look', username: 'sc-look', preview_owner_id: admin.id, screens: undefined };
    state.profiles.push(kid); state.tokens.push({ hash: hashToken('sc-look'), user_id: kid.id, expires_at: Date.now() + DAY, preview_owner_id: admin.id });
    assert((await service(state, 'POST', '/screen-choice', { key: 'play', view: 'a' }, 'sc-look')).screens.play.v === 'a' && JSON.stringify((await service(state, 'GET', '/teacher/screens', {}, 'sc-admin')).screens) === JSON.stringify(seen.screens), 'V13.272 미리보기 학생도 세 화면을 골라 볼 수 있고, 골라도 반응 숫자는 그대로다');
    admin.teacher_role = 'teacher'; admin.owner = false;
    await expectStatus(403, () => service(state, 'GET', '/teacher/screens', {}, 'sc-admin'), 'V13.272 선생님 권한 계정은 반응을 볼 수 없다');
  }
  // 4) 놀이터 세 안: 게임 · 남은 판 · 교실 게임 번호 · 증권거래소.
  {
    const KEYS = ['reel', 'match', 'wall', 'sudoku', 'arena', 'hunt', 'claw', 'timing', 'runner'];
    const A = r => ({ school: '', ranges: {}, data: { profile: { id: 's', role: 'student', class_name: '고1A' }, books: [], stats: { pets: [{ key: 'dog', form: 1 }] }, rewards: r } });
    const o = { balance: 10, yabawi: true, art: new Set(), game: k => KEYS.includes(k) ? `<i id="G-${k}"></i>` : '', games: () => '', party: () => '<i id="PARTY"></i>', market: () => '<i id="MARKET"></i>', shop: () => '<i id="egg-stand"></i>', collection: () => '', rps: () => '<i id="RPS"></i>', yabawiGame: () => '<i id="YW"></i>' };
    const r = { match: { left: 4 }, timing: { left: 0 }, sudoku: { left: 0 }, rps: { left: 2 }, yabawi: { left: 5 }, lucky: { left: 7 }, market_open: true };
    const views = { o: original, a: viewA, b: viewB };
    for (const [k, draw] of Object.entries(views)) {
      const hub = draw(A(r), { view: 'hub' }, o), closed = draw(A({ ...r, market_open: false }), { view: 'hub' }, o);
      assert(hub.includes('id="PARTY"') && hub.includes('data-pg="market"') && !closed.includes('data-pg="market"') && hub.includes('data-action="coins"') && draw(A(r), { view: 'market' }, o).includes('id="MARKET"') && draw(A(r), { view: 'rps' }, o).includes('id="RPS"') && draw(A(r), { view: 'shop' }, o).includes('egg-stand') && draw(A(r), { view: 'g-none' }, o).includes('id="PARTY"'), `V13.272 놀이터 ${k}: 교실 게임 번호 · 코인 지갑 · 증권거래소(열린 날만) · 상점 · 가위바위보가 있고, 모르는 화면이면 첫 화면`);
    }
    const a = viewA(A(r), { view: 'hub' }, o), list = viewB(A(r), { view: 'arcade' }, o);
    assert(KEYS.every(k => a.includes(`data-pg="g-${k}"`) && viewA(A(r), { view: `g-${k}` }, o).includes(`id="G-${k}"`)) && a.includes('짝 맞추기 · 4판') && a.includes('10초 맞추기 · 오늘 끝') && a.includes('스도쿠 · 코인 판 끝') && viewA(A(r), { view: 'rps' }, o).includes('data-pg="hub"'), 'V13.272 A: 모든 게임이 표지로 있고 남은 판이 보이고, 누르면 그 게임 카드 한 장');
    assert((list.match(/class="pgb-row/g) || []).length === KEYS.length && ['reel-open', 'arcade-match', 'wall-open', 'sudoku-open', 'arena-open', 'hunt-open', 'claw-open', 'timing-open', 'runner-open', 'arcade-words'].every(x => list.includes(`data-action="${x}"`)) && list.includes('오늘 4판') && list.includes('id="PARTY"'), 'V13.272 B: 목록에서 모든 게임을 바로 시작하고 게임 단어를 바꿀 수 있다');
    const covers = readdirSync(path('../public/assets/playground')), used = [...(a + viewB(A(r), { view: 'hub' }, o)).matchAll(/assets\/playground\/([\w-]+\.webp)/g)].map(m => m[1]);
    assert(used.every(f => covers.includes(f)) && covers.every(f => used.includes(f) && statSync(path(`../public/assets/playground/${f}`)).size <= 41000) && !/<img(?![^>]*loading="lazy")[^>]*playground/.test(a), 'V13.272 표지는 한 장 41KB 아래, 보일 때 받는다');
  }
  // 5) 고른 안만 불러온다 · 등록한 화면만 설정에 보인다.
  {
    const sw = source('../public/sw.js'), menu = source('../public/modules/playground-menu.js'), arcade = source('../public/modules/arcade.js'), common = source('../public/modules/screen-choice.js');
    assert(!sw.includes('"/screens/') && !/from '[^']*screens\//.test(menu + arcade + common + source('../public/app.js')) && arcade.includes("a: '/screens/play-a.js', b: '/screens/play-b.js'"), 'V13.272 A · B 파일은 미리 받지 않고 고른 학생만 받는다');
    assert([source('../public/screens/play-a.js'), source('../public/screens/play-b.js')].every(x => !x.includes('pgSummary') && !x.includes('pg-today') && x.includes("leftText(n('all'))")), 'V13.272 A · B에는 초록 요약 카드 대신 제목 옆 작은 남은 판 표시만 있다');
    {
      // 고른 안의 모양 파일은 다른 화면에서도 켜져 있으므로, 이름이 앱의 다른 모양과 겹치면 안 된다(펫 도감 .pb-card와 겹친 적이 있다).
      const own = f => new Set([...source('../public/' + f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.((?:pga|pgb|sc)-[a-z0-9-]+|[a-z]+-[a-z0-9-]+)(?=[^{}]*\{)/g)].map(m => m[1]));
      const rest = readdirSync(new URL('../public/', import.meta.url)).filter(f => /^v\d+\.css$/.test(f) && f !== 'v13272.css').map(f => source('../public/' + f)).join('\n');
      const clash = ['screens/play-a.css', 'screens/play-b.css', 'v13272.css'].flatMap(f => [...own(f)].filter(c => /^(?:pga|pgb|sc)-/.test(c) ? new RegExp(`\\.${c}(?![\\w-])`).test(rest) : !['study-hub-arrow', 'yl-cta', 'pwa-install-hint'].includes(c)).map(c => `${f} .${c}`));
      assert(!clash.length, 'V13.272 화면 고르기 · A · B의 모양 이름은 앱의 다른 화면과 겹치지 않는다: ' + clash.join(', '));
    }
    assert(source('../public/v13272.css').includes('body:has(.sc-sheet) .pwa-install-hint{display:none}') && source('../public/modules/screen-choice.js').includes('sc-sheet'), 'V13.272 앱 설치 안내가 처음 묻는 창의 단추를 가리지 않는다');
    assert(!/play-b/.test(source('../public/screens/play-a.js')) && !/play-a/.test(source('../public/screens/play-b.js')) && !/transition:(?!transform|none)|@keyframes/.test(source('../public/screens/play-a.css') + source('../public/screens/play-b.css')), 'V13.272 안끼리 서로 쓰지 않는다(하나씩 지울 수 있다) · 움직임은 transform만');
    const A = { data: { server_time: T + 4 * DAY, profile: { role: 'student', screens: { play: { v: 'o', at: T, n: 0 } } } } };
    registerScreen('play', { title: '놀이터', names: { o: '원래', a: 'A', b: 'B' }, shots: {}, views: {} });
    assert(screenView(A, 'play') === null && screenView(A, 'home') === null && screenNow({ data: { profile: {} } }, 'home') === 'o' && screenSettings(A).includes('aria-pressed="true"') && !screenSettings(A).includes('data-screen-pick="home"') && screenSettings({ data: { profile: { role: 'teacher' } } }) === '' && screenMoodCard(A, 'play').includes('좋아요') && screenMoodCard(A, 'home') === '' && SCREEN_KEYS.join() === 'play,study', 'V13.272 등록하지 않은 화면은 설정에 숨고 원래 화면으로 그린다');
    assert(common.includes("#modal-root > *") && common.includes('tries < 30') && !common.includes('setInterval'), 'V13.272 처음 묻는 창은 다른 안내 창이 닫힌 뒤에만 뜬다');
  }
}
