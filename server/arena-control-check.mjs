// V13.288 펫 아레나 조작 검사: 기본 조준(톡 = 가까운 상대) · 떠다니는 조이스틱 · 16방향 · 예전 기록 그대로 · 친구 대전에서 예전 앱과 섞일 때.
import { readFileSync } from 'node:fs';
import { ARENA, AI, AI_SMART, INPUT, DIR16, fighter, createArena, runArena, runArenaN, cleanInputs, moveCode, dirVec, smartPick, atkReach } from '../public/modules/arena-rules.js';
import { LIVE, mirrorInput } from '../public/modules/arena-live-rules.js';
import { botRate, hitRate, playArena, HIT_MOVES, HIT_PETS } from './arena-sim.mjs';
import { liveMatch, liveMatchN } from './arena-room-check.mjs';

const text = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const T = (keys, level = 12) => keys.map((key, i) => fighter({ key, form: 2, level: level - i, s2: i & 1 }));

export async function runArenaControlChecks({ assert }) {
  // 1) 조작 코드: 이동 30~45 · 기본 조준 21을 받고, 방만 넣는 19 · 20과 모르는 코드는 막는다.
  assert(cleanInputs([[0, 21], [1, 30], [2, 45], [3, 8], [4, 10], [5, 11, 3]]).length === 6 && [19, 20, 22, 29, 46, 9].every(c => cleanInputs([[0, c]]).length === 0) && cleanInputs([[0, 30, 2]]).length === 0,
    'V13.288 조작 기록: 기본 조준 21 · 이동 16방향 30~45를 받고, 19 · 20(방만)과 모르는 코드는 받지 않는다');
  assert(DIR16.every(([x, y], i) => moveCode(x, y) === 30 + i && dirVec(30 + i) === DIR16[i] && mirrorInput([0, 30 + i], true)[1] === 30 + (i + 8) % 16) && mirrorInput([0, 21], true)[1] === 21 && dirVec(3)[0] === 1 && dirVec(0).join() === '0,0',
    'V13.288 이동 16방향: 조이스틱 → 코드 → 단위 벡터, 손님 화면에서는 반대쪽. 예전 1~8도 그대로');

  // 2) 조이스틱: 죽은 구역은 작게, 경계에서 떨리지 않게.
  {
    const at = (deg, l = 1) => [Math.sin(deg * Math.PI / 180) * l, -Math.cos(deg * Math.PI / 180) * l];
    let c = moveCode(...at(0)), flips = 0;
    for (let i = 0; i < 200; i++) { const n = moveCode(...at(11.25 + (i % 2 ? 3 : -3)), c); if (n !== c) { flips++; c = n; } }
    let turns = 0; c = moveCode(...at(0)); for (let d = 0; d <= 360; d++) { const n = moveCode(...at(d), c); if (n !== c) { turns++; c = n; } }
    assert(flips === 0 && turns === 16, `V13.288 방향 경계에서 ±3° 떨어도 바뀌지 않고(${flips}번), 한 바퀴 돌리면 16번 바뀐다(${turns}번)`);
    assert(moveCode(...at(40, .15)) === 0 && moveCode(...at(40, .17)) > 0 && moveCode(...at(40, .13), 31) > 0 && moveCode(...at(40, .1), 31) === 0, 'V13.288 죽은 구역 16%(예전 28%), 이미 움직이는 중이면 11%까지 이어진다');
  }

  // 3) 기본 조준: 톡은 상대 쪽(사거리 밖이어도), 끌면 끈 방향. 날아가는 공격은 쏜 순간의 자리로 가고 따라가지 않는다.
  {
    const stand = (foeAt, key = 'dragon') => { const A = createArena({ seed: 9, me: T([key]), foe: T(['dog']), foeHuman: true }); A.push([0, INPUT.AIM_SMART]); Object.assign(A.S.me, { cd: 0, skill: 0, x: 50, y: 60, fx: 0, fy: 1 }); Object.assign(A.S.foe, foeAt); return A; };
    const dirOf = (A, x) => { A.push(x); A.step(); const q = A.S.shots.find(z => z.from === 'me'); return q ? [Math.sign(Math.round(q.vx * 100)), Math.sign(Math.round(q.vy * 100))].join() : ''; };
    assert(dirOf(stand({ x: 50, y: 30 }), [0, INPUT.ATK]) === '0,-1' && dirOf(stand({ x: 80, y: 60 }), [0, INPUT.ATK]) === '1,0' && dirOf(stand({ x: 50, y: 30 }), [0, INPUT.SKILL]) === '0,-1' && dirOf(stand({ x: 50, y: 30 }), [0, INPUT.SKILL, 4]) === '1,0',
      'V13.288 기본 조준: 등지고 있어도 톡 공격 · 톡 스킬은 상대 쪽, 버튼을 끌면 끈 방향');
    const A = stand({ x: 50, y: 30 }); A.push([0, INPUT.ATK]); A.step(); const v0 = A.S.shots[0].vx; A.S.foe.x = 80; for (let i = 0; i < 4; i++) A.step();
    assert(v0 === 0 && A.S.shots[0].vx === 0, 'V13.288 날아가는 공격은 쏜 순간의 상대 자리로만 간다(따라가지 않으니 옆으로 피할 수 있다)');
    const far = stand({ x: 50, y: 20 }, 'dog'); far.S.me.y = 80; far.push([0, INPUT.ATK]); const ev = far.step();
    assert(ev.some(e => e.e === 'atk' && e.ny < -.9) && !ev.some(e => e.e === 'dmg'), 'V13.288 사거리 밖이면 상대 쪽으로 휘두르고 헛친다');
    // 걷는 방향은 그대로, 몸은 계속 상대를 본다.
    const W = stand({ x: 50, y: 30 }), turned = new Set(), xs = [];
    W.push([0, 34]); for (let t = 0; t < 30; t++) { if (W.S.me.cd <= 1) W.push([t, INPUT.ATK]); if (t === 8) W.push([t, INPUT.SKILL]); const x = W.S.me.x; W.step(); xs.push(W.S.me.x - x); if (t > 2) turned.add(W.S.me.fy < -.5); }
    assert(Math.min(...xs) > 1 && turned.size === 1 && turned.has(true), 'V13.288 옆으로 걸으며 공격 · 스킬을 써도 걸음이 한 틱도 끊기지 않고, 몸은 계속 상대를 본다(홱홱 돌지 않는다)');
  }

  // 4) 여럿이면: 사거리 안 먼저, 가까운 쪽, 비슷하면 보던 쪽. 화면 표시도 같은 함수.
  {
    const me = { x: 50, y: 50, fx: 1, fy: 0 }, R = atkReach(fighter({ key: 'dog', form: 2, level: 12 })), pick = l => smartPick(me, l, R);
    assert(pick([{ n: 'a', x: 36, y: 50 }, { n: 'b', x: 65, y: 50 }]).o.n === 'b' && pick([{ n: 'a', x: 40, y: 50 }, { n: 'b', x: 76, y: 50 }]).o.n === 'a' && pick([{ n: 'a', x: 10, y: 50 }]).near === false && pick([]) === null,
      'V13.288 상대가 여럿이면 사거리 안 · 가까운 상대, 거리가 비슷하면 보던 쪽 상대를 고른다');
  }

  // 5) 명중률: 움직이면서 공격. 예전(직접 조준 · 8방향) → 새(기본 조준 · 16방향).
  {
    const rows = []; let ok = true;
    for (const walk of [false, true]) for (const kind of Object.keys(HIT_PETS)) for (const move of Object.keys(HIT_MOVES)) {
      const a = hitRate(move, kind, true, { walk, n: 8 }).rate, b = hitRate(move, kind, false, { walk, n: 8 }).rate;
      ok &&= b >= (walk ? .6 : .95) && b >= a - .03; if (move !== 'close') rows.push(`${Math.round(a * 100)}→${Math.round(b * 100)}`);
    }
    assert(ok, `V13.288 움직이면서 공격(돌기 · 물러나기) 명중률 %: ${rows.join(' ')}. 선 상대는 95% 이상, 걷는 상대는 60% 이상`);
    assert(hitRate('circle', 'orb', false, { walk: true, n: 8 }).rate < .95, 'V13.288 옆으로 걷는 상대는 느린 구슬을 가끔 피한다(늘 맞지는 않는다)');
  }

  // 6) 컴퓨터 상대: 기본 조준이면 AI_SMART. 보통 학생 승률이 예전 목표(90 · 50 · 35) 그대로.
  {
    const w = [0, 1, 2].map(l => botRate(l, 1, 240, { smart: true }).w), pc = w.map(x => Math.round(x * 100));
    assert(w[0] >= .82 && w[0] <= .96 && w[1] >= .41 && w[1] <= .6 && w[2] >= .27 && w[2] <= .44, `V13.288 기본 조준으로 보통 학생이 쉬움 ${pc[0]}%(≈90) · 보통 ${pc[1]}%(≈50) · 어려움 ${pc[2]}%(≈35)를 이긴다`);
    assert(AI_SMART.every((b, i) => b.acc > AI[i].acc && b.slow < AI[i].slow && b.acc < 1) && JSON.stringify(AI[1]) === '{"dodge":0.25,"slow":1.3,"skill":0.08,"aim":0.85,"acc":0.5}', 'V13.288 컴퓨터 솜씨는 기본 조준 상대에게만 올린다. 직접 조준 · 예전 기록용 표는 그대로');
  }

  // 7) 예전 조작 기록(1~8 · 16~18): v13.287.0에서 나온 결과와 한 틱도 다르지 않다(저장된 다시 보기 · 배포 중에 끝낸 판).
  {
    const out = [];
    for (let i = 0; i < 6; i++) {
      const me = T([['dog', 'penguin', 'snake'], ['dragon', 'owl', 'bear']][i % 2], 30), foe = T([['cat', 'fox', 'panda'], ['tiger', 'turtle', 'rabbit']][i >> 1 & 1], 30), A = createArena({ seed: i * 101 + 5, me, foe, foeLevel: i % 3 });
      const mode = [0, 16, 17][i % 3]; if (mode) A.push([0, mode]);
      playArena(A, 1 + i % 2, i + 1); out.push(`${A.S.t}${A.S.winner[0]}${A.hash()}`);
    }
    assert(out.join() === GOLD, `V13.288 예전 기록 6판이 예전 결과 그대로(${out.join()})`);
  }

  // 8) 새 조작 기록도 서버가 다시 돌리면 같은 결과.
  {
    let same = true;
    for (let k = 1; k <= 6; k++) { const me = T(['bear', 'dragon', 'snake']), foe = T(['cat', 'dog', 'owl']), A = createArena({ seed: k * 53, me, foe, foeLevel: k % 3 }), inputs = cleanInputs(playArena(A, k % 3, k, { smart: true })), r = runArena({ seed: k * 53, me, foe, foeLevel: k % 3, inputs }); same &&= inputs[0][1] === 21 && r.winner === A.S.winner && r.ticks === A.S.t && r.dealt.me === A.S.dealt.me; }
    assert(same, 'V13.288 새 조작(기본 조준 · 16방향) 기록도 서버(runArena) = 화면');
  }

  // 9) 친구 대전: 모두 새 앱이면 새 조작으로 롤백해도 같은 끝, 한 명이라도 예전 앱이면 모두 예전 코드.
  {
    const a = await liveMatch({ seed: 5150, ctl: { a: 2, b: 2 } }), b = await liveMatch({ seed: 5150, ctl: { a: 2, b: 0 } });
    const n = await liveMatchN({ mode: 'ffa', seed: 99, ctl: { a: 2, b: 2, c: 2 }, people: [{ id: 'a', lag: 40 }, { id: 'b', lag: 130 }, { id: 'c', lag: 200 }] });
    const ok = (m, ids) => m.room.result.same && ids.every(w => !m.phones[w].desync && m.phones[w].sim.P.hash() === m.line.E.hash());
    const codes = m => Object.values(m.line.T.inputs).flat().map(x => x[1]);
    assert(a.phones.a.start.ctl === LIVE.CTL && ok(a, ['a', 'b']) && codes(a).some(c => c >= 30) && codes(a).filter(c => c === 21).length === 2 && n.phones.c.start.ctl === LIVE.CTL && ok(n, ['a', 'b', 'c']) && codes(n).some(c => c >= 30),
      'V13.288 친구 대전 · 난투: 새 조작으로도 폰마다 롤백 끝 상태 = 방 판정');
    assert(b.phones.a.start.ctl === 1 && b.phones.b.start.ctl === 1 && ok(b, ['a', 'b']) && codes(b).every(c => c <= 20), 'V13.288 친구가 예전 앱이면 방이 알려 주어 둘 다 예전 조작 코드만 쓴다(두 화면이 어긋나지 않는다)');
  }

  // 10) 화면: 넓은 자리 · 중심 따라오기 · 닿은 점부터 끌기 · 사파리 터치.
  {
    const ui = text('public/modules/arena.js'), css = text('public/v13288.css'), pad = ui.slice(ui.indexOf('function bindPad()'), ui.indexOf('function aimMark()'));
    assert(text('server/build-assets.mjs').includes('"v13288.css"') && ui.includes('id="ar-joyzone"') && /\.ar-joyzone\{[^}]*width:max\(44%[^}]*touch-action:none/.test(css) && pad.includes('cx = e.clientX; cy = e.clientY;') && pad.includes('l > STICK_FOLLOW') && pad.includes('moveCode(dx, ry, R.dir, STICK_DEAD)'),
      'V13.288 조이스틱: 왼쪽 아래 어디든 닿은 곳이 중심, 멀리 끌면 따라온다');
    assert(/\.ar-play\{[^}]*touch-action:none[^}]*-webkit-touch-callout:none/.test(css) && pad.includes("addEventListener('touchstart'") && pad.includes('{ passive: false }') && pad.includes("'gesturestart'") && pad.includes("'lostpointercapture'") && pad.includes("held.get(e.pointerId)") && pad.includes("closest?.('[data-ar]')"),
      'V13.288 아이폰 사파리: 확대 · 스크롤 · 길게 누르기 메뉴를 막고, 손가락마다 따로 떼어진다');
    assert(pad.includes('x: e.clientX, y: e.clientY') && !pad.includes("R.aim !== 'auto'") && ui.includes("load(AIM_KEY, '') === 'free' ? 'free' : 'smart'") && ui.includes('scene.mark = R.mark') && text('public/modules/arena-stage.js').includes('function drawMark(sc)'),
      'V13.288 끌기는 닿은 점부터 잰다 · 처음 값은 기본 조준(직접은 본인이 고른 사람만) · 겨누는 상대 발밑 표시 하나');
  }
}
const GOLD = '1172f3378026117,1145m3111370223,1722m1887568666,1210m983638502,1005f1655689919,1075f2024764743'; // v13.287.0에서 잰 값
