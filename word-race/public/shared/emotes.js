// emotes.js — 세리머니(dance) 움직임 [3D]. 뼈대 없이 위치·회전·크기 트윈 + 하트 파티클.
//   const em = playEmote(THREE, av, 'spin')      // av = buildAvatar 결과(권장) 또는 av.group
//   매 프레임: av.tick(dt, t); em.update(dt);    // ← 반드시 av.tick 다음에 (팔 각도를 덮어쓴다)
//   em.stop()                                    // 원래 자세로. opts.loop=false 면 한 번 하고 em.done === true
// 움직이는 마디는 clay.js 의 'emote' 그룹(group → emote → squash). 펫·효과(fx)는 따라 돌지 않는다.
import { ITEM_SLOTS } from './catalog.js';

export const EMOTE_IDS = ITEM_SLOTS.dance.map(d => d.id).filter(id => id !== 'none'); // v, bow, jump, spin, hearts, groove, flip
const DUR = { v: 2.2, bow: 1.9, jump: 1.5, spin: 1.7, hearts: 2.4, groove: 1.6, flip: 2.0 };

const PI = Math.PI, TAU = PI * 2;
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const seg = (p, a, b) => clamp01((p - a) / (b - a));     // p 가 a→b 구간에서 0→1
const hop = q => 4 * q * (1 - q);                          // 0→1→0 포물선

function heartGeo(T) {
  const s = new T.Shape();
  s.moveTo(0, -.95); s.bezierCurveTo(-.3, -.62, -1.05, -.25, -1.05, .3); s.bezierCurveTo(-1.05, .85, -.4, 1.05, 0, .55);
  s.bezierCurveTo(.4, 1.05, 1.05, .85, 1.05, .3); s.bezierCurveTo(1.05, -.25, .3, -.62, 0, -.95);
  const g = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelThickness: .12, bevelSize: .1, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -.15); g.computeVertexNormals(); return g;
}

/**
 * @param THREE  three 모듈
 * @param target buildAvatar 결과(av) 또는 av.group
 * @param id     'v'|'bow'|'jump'|'spin'|'hearts'|'groove'|'flip' (모르는 값이면 'v')
 * @param opts   { loop = true, speed = 1, avatar (target 이 그룹일 때 buildAvatar 결과를 주면 팔을 바로 찾는다) }
 * @returns { update(dt) → boolean(계속 중이면 true), stop(), done, duration(초), id }
 */
export function playEmote(THREE, target, id, opts = {}) {
  const T = THREE, group = target && target.isObject3D ? target : target && target.group;
  if (!group) return { update() { return false; }, stop() { }, get done() { return true; }, duration: 0, id };
  if (!DUR[id]) id = 'v';
  const node = group.getObjectByName('emote') || group;
  const arms = target.arms || (opts.avatar && opts.avatar.arms) || findArms(node);
  const loop = opts.loop !== false, speed = opts.speed || 1, D = DUR[id];
  const base = { p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() };
  const pivot = new T.Vector3(0, .66, 0);   // 몸 가운데 (덤블링 회전축)
  const e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3();
  let t = 0, done = false, stopped = false;

  // 브이: 손가락 두 개 (왼팔 끝에)
  let vsign = null;
  if (id === 'v' && arms[0]) {
    const cap = arms[0].children.find(o => o.isMesh);
    if (cap) {
      vsign = new T.Group(); vsign.position.set(0, -.4, 0);
      const fg = new T.CapsuleGeometry(.035, .1, 4, 8);
      [-1, 1].forEach(s => { const f = new T.Mesh(fg, cap.material); f.position.set(s * .04, -.07, 0); f.rotation.z = s * .32; f.scale.set(1, 1, .8); vsign.add(f); });
      vsign.visible = false; arms[0].add(vsign); vsign.userData.geo = fg;
    }
  }
  // 하트 날리기 파티클
  let hearts = null;
  if (id === 'hearts') {
    const N = 10, geo = heartGeo(T), mat = new T.MeshPhysicalMaterial({ color: 0xff5c8a, roughness: .2, clearcoat: 1, envMapIntensity: .9 });
    const im = new T.InstancedMesh(geo, mat, N); im.frustumCulled = false; group.add(im);
    const P = Array.from({ length: N }, () => ({ life: 0, p: new T.Vector3(), v: new T.Vector3(), s: 1, r: 0 }));
    const d = new T.Object3D(); d.scale.setScalar(0); d.updateMatrix(); for (let i = 0; i < N; i++) im.setMatrixAt(i, d.matrix);
    const pink = [new T.Color('#ff5c8a'), new T.Color('#ff8fb1'), new T.Color('#ff3d6e')]; for (let i = 0; i < N; i++) im.setColorAt(i, pink[i % 3]);
    hearts = { im, P, d, head: 0, acc: 0, geo, mat };
  }

  function reset() {
    node.position.copy(base.p); node.quaternion.copy(base.q); node.scale.copy(base.s);
    if (vsign) vsign.visible = false;
  }
  function setRot(x, y, z, aroundPivot = false) {
    e.set(x, y, z); node.quaternion.copy(base.q).multiply(q.setFromEuler(e));
    if (aroundPivot) { v.copy(pivot).applyQuaternion(q); node.position.add(pivot).sub(v); }
  }
  const arm = (i, z, x = 0) => { const a = arms[i]; if (!a) return; const s = i ? 1 : -1; a.rotation.z = s * z; a.rotation.x = x; };

  function pose(p, tt) {
    node.position.copy(base.p); node.scale.copy(base.s);
    let sx = 1, sy = 1;
    switch (id) {
      case 'v': { // 한 팔 번쩍 + 고개 갸웃 + 통통
        const up = ease(seg(p, 0, .15)) * (1 - ease(seg(p, .82, 1)));
        node.position.y += Math.abs(Math.sin(tt * 7)) * .07 * up;
        setRot(0, 0, (.16 + Math.sin(tt * 3.5) * .05) * up);
        arm(0, .32 + 2.4 * up, -.2 * up); arm(1, .32 + Math.sin(tt * 3.5) * .05);
        if (vsign) vsign.visible = up > .6;
        break;
      }
      case 'bow': { // 꾸벅
        const d = ease(seg(p, .05, .35)) * (1 - ease(seg(p, .6, .9)));
        setRot(.62 * d, 0, 0);
        arm(0, .1 + .1 * d, -.5 * d); arm(1, .1 + .1 * d, -.5 * d);
        break;
      }
      case 'jump': { // 콩콩 두 번 (웅크렸다 쭉)
        const j = p < .5 ? p / .5 : (p - .5) / .5, prep = seg(j, 0, .2), air = seg(j, .2, .8), land = seg(j, .8, 1);
        if (j < .2) { sy = 1 - .16 * Math.sin(prep * PI); sx = 1 + .1 * Math.sin(prep * PI); }
        else if (j < .8) { node.position.y += hop(air) * .6; sy = 1 + .1 * (1 - Math.abs(1 - 2 * air)); sx = 1 / Math.sqrt(sy); }
        else { sy = 1 - .12 * Math.sin(land * PI); sx = 1 + .08 * Math.sin(land * PI); }
        const armUp = j >= .2 && j < .8 ? 2.4 : .4; arm(0, armUp); arm(1, armUp);
        break;
      }
      case 'spin': { // 폴짝 뛰며 한 바퀴
        const r = ease(seg(p, .1, .7));
        node.position.y += hop(seg(p, .1, .7)) * .35;
        setRot(0, r * TAU, 0);
        arm(0, .32 + 1.3 * Math.sin(r * PI)); arm(1, .32 + 1.3 * Math.sin(r * PI));
        break;
      }
      case 'hearts': { // 좌우로 흔들며 하트 뿅뿅
        const w = ease(seg(p, 0, .1)) * (1 - ease(seg(p, .9, 1)));
        setRot(0, 0, Math.sin(tt * 4) * .14 * w);
        node.position.y += Math.abs(Math.sin(tt * 4)) * .05 * w;
        arm(0, .3 + (1.7 + Math.sin(tt * 8) * .25) * w, -.5 * w); arm(1, .3 + (1.7 + Math.sin(tt * 8 + 1) * .25) * w, -.5 * w);
        break;
      }
      case 'groove': { // 막춤: 엉덩이 흔들기 + 팔 번갈아
        const b = tt * 7.8;
        node.position.x += Math.sin(b * .5) * .08; node.position.y += Math.abs(Math.sin(b)) * .06;
        setRot(0, Math.sin(b * .5) * .35, Math.sin(b * .5) * .16);
        arm(0, 1.4 + Math.sin(b) * 1.0, -.3); arm(1, 1.4 - Math.sin(b) * 1.0, -.3);
        sy = 1 - Math.abs(Math.cos(b)) * .05; sx = 1 / Math.sqrt(sy);
        break;
      }
      case 'flip': { // 덤블링: 웅크림 → 높이 뛰어 뒤로 한 바퀴 → 착지
        const prep = seg(p, 0, .18), air = seg(p, .18, .68), land = seg(p, .68, .85);
        if (p < .18) { sy = 1 - .2 * Math.sin(prep * PI * .5); sx = 1 + .12 * Math.sin(prep * PI * .5); arm(0, .3 - .2 * prep, .4 * prep); arm(1, .3 - .2 * prep, .4 * prep); }
        else if (p < .68) {
          node.position.y += hop(air) * 1.3;
          setRot(-ease(air) * TAU, 0, 0, true);
          arm(0, 2.6); arm(1, 2.6);
        } else { sy = 1 - .16 * Math.sin(land * PI); sx = 1 + .1 * Math.sin(land * PI); arm(0, 1.2 * (1 - land) + .3); arm(1, 1.2 * (1 - land) + .3); }
        break;
      }
    }
    node.scale.set(base.s.x * sx, base.s.y * sy, base.s.z * sx);
  }

  function tickHearts(dt, p) {
    const H = hearts; if (!H) return;
    const emit = !done && p < .9;
    H.acc += dt;
    while (emit && H.acc > .2) {
      H.acc -= .2; const h = H.P[H.head]; H.head = (H.head + 1) % H.P.length;
      const side = H.head % 2 ? 1 : -1;
      h.life = 1.4; h.p.set(side * .45, 1.05, .45); h.v.set(side * (.25 + Math.random() * .3), 1.1 + Math.random() * .4, .25); h.s = .07 + Math.random() * .04; h.r = (Math.random() - .5) * .8;
    }
    if (!emit) H.acc = 0;
    let any = false;
    H.P.forEach((h, i) => {
      if (h.life > 0) { h.life -= dt; h.p.addScaledVector(h.v, dt); h.v.multiplyScalar(1 - dt * .8); any = true; }
      const k = h.life > 0 ? Math.min(1, (1.4 - h.life) * 8) * Math.min(1, h.life * 2.5) : 0;
      H.d.position.copy(h.p); H.d.rotation.set(0, 0, h.r + Math.sin((1.4 - h.life) * 6) * .2); H.d.scale.setScalar(h.s * k); H.d.updateMatrix(); H.im.setMatrixAt(i, H.d.matrix);
    });
    H.im.instanceMatrix.needsUpdate = true; H.im.visible = any || emit;
  }

  const api = {
    // 돌려줌: 아직 하는 중이면 true, 한 번만(loop:false) 하다가 끝났거나 stop() 뒤면 false
    update(dt = 0) {
      if (stopped) return false;
      if (done) { tickHearts(dt, 1); return false; }
      t += Math.min(dt, .1) * speed;
      let p = t / D;
      if (p >= 1 && !loop) { done = true; reset(); tickHearts(dt, 1); return false; }
      p %= 1;
      pose(p, t);
      tickHearts(dt * speed, p);
      return true;
    },
    stop() {
      if (stopped) return; stopped = true; done = true; reset();
      if (vsign) { vsign.removeFromParent(); vsign.userData.geo.dispose(); }
      if (hearts) { hearts.im.removeFromParent(); hearts.geo.dispose(); hearts.mat.dispose(); hearts.im.dispose && hearts.im.dispose(); }
    },
    get done() { return done; },
    duration: D / speed,   // 한 번 하는 데 걸리는 시간(초)
    id,
  };
  return api;
}

// av 객체 대신 그룹만 받았을 때: core 아래 x=±0.6 에 있는 팔 그룹을 찾는다
function findArms(node) {
  const out = [];
  node.traverse(o => { if (o.isGroup && Math.abs(Math.abs(o.position.x) - .6) < 1e-6 && Math.abs(o.position.y + .16) < 1e-6) out.push(o); });
  return out.sort((a, b) => a.position.x - b.position.x);
}
