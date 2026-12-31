// 전후 영상 시안의 장면(같은 펫 · 같은 자리 · 같은 조작). 규칙(arena-rules.js)은 그대로 돌고, 시작 자리 · 체력 · 쿨타임만 장면에 맞게 놓는다.
//   me · foe: 팀 3마리 · init(S): 시작 상태 · in/foeIn: [틱, 조작 코드, 조준 16방향?] · from ~ to: 찍는 틱(1틱 = 0.05초)
import { INPUT } from '../../../../public/modules/arena-rules.js';
const { ATK, SKILL2, ULT, DODGE } = INPUT;
const atk = (a, b, every = 1, aim = null) => { const out = []; for (let t = a; t < b; t += every) out.push(aim == null ? [t, ATK] : [t, ATK, aim]); return out; };
export const OFF = 24; // FIGHT! 글자가 사라진 뒤에 장면을 놓는다
const at = (s, x, y) => { s.x = x; s.y = y; };
const TY = ['tyranno', 'firefly', 'gumiho'], FF = ['firefly', 'tyranno', 'gumiho'], GU = ['gumiho', 'tyranno', 'firefly'];
const EL = ['elephant', 'penguin', 'bear'], PE = ['penguin', 'bear', 'elephant'], BE = ['bear', 'elephant', 'penguin'], PH = ['phoenix', 'penguin', 'bear'];
export const SCENES = {
  fight: { floor: 'plaza', title: '평소 싸움', me: TY, foe: EL, s2: 0, from: 4, to: 86,
    init: S => { at(S.me, 34, 64); at(S.foe, 62, 42); S.me.cd = 3; S.foe.cd = 9; },
    in: [[0, 0], ...atk(2, 34), [12, 3], [26, 0], [34, 2], ...atk(38, 80), [44, 0], [56, 7], [64, 0]],
    foeIn: [[0, 0], ...atk(6, 30), [14, 7], [26, 0], [38, 6], [46, 0], ...atk(50, 80, 2), [60, 3], [68, 0]] },
  breath: { floor: 'plaza', title: '스킬: 불 뿜기', me: TY, foe: EL, s2: 0, from: 0, to: 40,
    init: S => { at(S.me, 40, 60); at(S.foe, 55, 46); S.me.skill2 = 4; S.me.cd = 90; S.foe.cd = 90; },
    in: [[5, SKILL2]], foeIn: [[12, 3], [30, 0]] },
  chain: { floor: 'night', title: '스킬: 번개 연쇄', me: FF, foe: PE, s2: 0, from: 0, to: 32,
    init: S => { at(S.me, 38, 62); at(S.foe, 60, 42); S.me.skill2 = 4; S.me.cd = 90; S.foe.cd = 90; },
    in: [[5, SKILL2]], foeIn: [] },
  cloud: { floor: 'forest', title: '스킬: 독구름', me: GU, foe: BE, s2: 0, from: 0, to: 42,
    init: S => { at(S.me, 38, 64); at(S.foe, 58, 44); S.me.fx = .707; S.me.fy = -.707; S.me.skill2 = 3; S.me.cd = 12; S.foe.cd = 90; },
    in: [[4, SKILL2, -1], ...atk(16, 40)], foeIn: [] },
  ultfire: { floor: 'plaza', title: '필살기: 불', me: TY, foe: EL, s2: 0, from: 0, to: 62,
    init: S => { at(S.me, 34, 68); at(S.foe, 62, 38); S.me.gauge = 100; S.me.cd = 90; S.foe.cd = 90; },
    in: [[7, ULT]], foeIn: [] },
  ultstar: { floor: 'night', title: '필살기: 번개', me: FF, foe: PE, s2: 0, from: 0, to: 58,
    init: S => { at(S.me, 34, 67); at(S.foe, 62, 39); S.me.gauge = 100; S.me.cd = 90; S.foe.cd = 90; },
    in: [[5, ULT]], foeIn: [] },
  ulttoxic: { floor: 'forest', title: '필살기: 독', me: GU, foe: BE, s2: 0, from: 0, to: 62,
    init: S => { at(S.me, 34, 68); at(S.foe, 62, 39); S.me.gauge = 100; S.me.cd = 90; S.foe.cd = 90; },
    in: [[5, ULT]], foeIn: [] },
  foeult: { floor: 'plaza', title: '상대가 쓴 필살기', me: TY, foe: PH, s2: 0, from: 0, to: 48,
    init: S => { at(S.me, 42, 66); at(S.foe, 58, 42); S.foe.gauge = 100; S.me.cd = 90; S.foe.cd = 90; S.me.dodgeCd = 0; },
    // 터진 뒤 바로 옆으로 구른다
    in: [[0, 3], [5, 0], [31, 7], [32, DODGE], [40, 0]], foeIn: [[4, ULT]] },
  final: { floor: 'plaza', title: '마지막 한 방', me: TY, foe: EL, s2: 1, from: 0, to: 24, tail: 1850,
    init: S => { at(S.me, 40, 63); at(S.foe, 57, 45); S.me.skill2 = 3; S.me.cd = 90; S.foe.cd = 90; S.foe.team[1].cur = 0; S.foe.team[2].cur = 0; S.foe.team[0].cur = 40; },
    in: [[4, SKILL2]], foeIn: [[5, 3], [9, 0]] }
};
export const ORDER = ['fight', 'breath', 'chain', 'cloud', 'ultfire', 'ultstar', 'ulttoxic', 'foeult', 'final'];
