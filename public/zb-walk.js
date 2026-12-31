// zb-walk.js — 폰 시험: 3D 선부동. 미리 구운 동네(img/town)를 걷고, 화면 세 단계에서 초당 몇 장이 나오는지 잰다. 그리는 것은 zt-3d.js(좀비 동네와 같은 엔진)
import { openTown, mapPic, LV, TAU, turn } from '/zt-3d.js';
import '/town-map.js'; import '/zt-map.js';

const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search);
const PLACE = [[1300, 945, 34, '병원 사거리'], [1410, 1020, 62, '썸어스 학원 앞'], [1300, 860, 46, '빵집 앞'], [1235, 820, 34, '마트 주차장 골목'], [1170, 866, 36, '공영주차장'], [1140, 918, 36, '요양병원 뒷골목'], [1062, 950, 40, '세차장 뒷골목'], [1130, 1010, 44, '선부광장1로'], [985, 1085, 50, '우체국 앞'], [885, 1125, 46, '파출소 사거리'], [950, 720, 60, '선부역 3번 출구'], [1310, 710, 40, '군자농협 사거리'], [1060, 830, 50, '선부광장로']];
const FACE = [['민지', 'cat', '#ffb35c', 'cap'], ['서아', 'bunny', '#ff9cbb'], ['도윤', 'penguin', '#72b8ff'], ['하준', 'bear', '#c98f62', 'beanie'], ['지우', 'chick', '#ffd84f'], ['예린', 'panda', '#fff3e0'], ['시우', 'tiger', '#ffb35c', 'beret'], ['수아', 'frog', '#8edb7a'], ['은우', 'bear', '#8fd3ff'], ['지호', 'cat', '#b9a5ff', 'beanie'], ['채원', 'bunny', '#fff3e0', 'beret'], ['유준', 'penguin', '#ff9cbb', 'cap'], ['다은', 'chick', '#ffb35c'], ['건우', 'tiger', '#fff3e0'], ['소율', 'frog', '#72b8ff', 'cap'], ['현우', 'panda', '#8edb7a']];
const ZOM = [['민재', 'tiger'], ['하윤', 'panda'], ['준서', 'bear'], ['나은', 'bunny'], ['태민', 'cat'], ['서준', 'frog'], ['가은', 'chick'], ['우진', 'penguin']];

const t0 = performance.now(), bar = $('#bar i'), step = (p, t) => { if (bar) bar.style.width = Math.round(p * 100) + '%'; if (t && $('#ld')) $('#ld').textContent = t; }, nap = () => new Promise(r => setTimeout(r, 0));
const fail = (t) => { $('#ov').classList.remove('hide'); $('#card').innerHTML = `<h1>3D 화면이 안 열려요</h1><p>${t}</p>`; };
let mode = 'load', lv = 0, E;
$('#gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); mode = 'dead'; fail('폰이 힘들어서 3D 화면을 껐어요. 이 폰에는 가벼운 화면이 필요해요. 쌤에게 보여 주세요.'); });
const NEW = Q.get('new');   // ?new=1 = 예전 보랏빛 동네(img/town2), ?new=3(예전 샘플 주소 real1 도) = 게임이 쓰는 해 질 녘 동네(img/town3), ?new=이름 = 시험으로 구운 동네(img/town2-이름)
if (NEW) PLACE.push([895, 683, 214, '선부광장'], [1390, 620, 230, '아파트 단지'], [740, 420, 190, '광장 북쪽 상가'], [1130, 430, 170, '광장 북동쪽 상가'], [560, 690, 170, '광장 서쪽 상가'], [720, 940, 210, '광장 남서쪽 상가'], [1150, 910, 160, '광장 남동쪽 상가']);
try { E = await openTown($('#gl'), NEW ? { step, max: 32, all: !!(Q.get('all') || Q.get('beam')), ...(Q.get('beam') ? { holes: true, tag: 2 } : {}), dir: /^(3|real1)$/.test(NEW) ? window.TOWN.DIR : `/img/town2${/^[a-z]\w*$/.test(NEW) ? '-' + NEW : ''}/` } : { step, max: 32, all: true }); } catch (e) { fail(/WebGL/i.test(e.message) ? '이 폰은 3D 화면을 열 수 없어요. 쌤에게 알려 주세요.' : '동네 그림을 다 못 받았어요. 와이파이를 확인하고 새로고침해 주세요.'); throw e; }
if (NEW && Q.get('beam')) { E.farK = 1.75; E.dprMax = 1.5; }   // beam=1: 선생님 화면과 같은 단계로 봄(PC 에서)
const { M, R, wx, wz } = E, loadMs = performance.now() - t0, W = window.ZT.world(M), hit = W.wall, BODY = window.TOWN.BODY, push = window.TOWN.bodies(), go = (o, x, z) => W.slide(o, x, z);

// ── 친구들 ──
const who = [...FACE.map(([n, animal, color, hat]) => ({ n, s: Object.assign({ animal, color }, hat ? { hat } : {}), z: 0 })), ...ZOM.map(([n, animal]) => ({ n, s: { animal, color: '#93e04c' }, z: 1 }))].map((q, i) => { const w = E.person(i, { name: q.n, spec: q.s, me: !i }); w.zom = q.z; w.noTag = !i; return w; }), N = who.length;
for (let left = 1, all = 0; left;) { left = E.work(24, false); all = all || left; step(.8 + (1 - left / (all || 1)) * .16, '친구들을 부르고 있어요'); await nap(); }

const line = (pts) => { const p = pts.map(q => q.slice()), l = [0]; for (let k = 0; k < 2; k++) for (let i = 1; i < p.length - 1; i++) for (const j of [0, 1]) p[i][j] = (p[i - 1][j] + p[i][j] * 2 + p[i + 1][j]) / 4; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { L: l[l.length - 1], at(s, o) { s = Math.max(0, Math.min(this.L - .001, s)); let i = 1; while (l[i] < s) i++; const f = (s - l[i - 1]) / (l[i] - l[i - 1] || 1), a = p[i - 1], b = p[i]; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.dx = (b[0] - a[0]) / (l[i] - l[i - 1] || 1); o.dz = (b[1] - a[1]) / (l[i] - l[i - 1] || 1); return o; } }; };
const TOUR = line(M.tour), PATHS = M.paths.map(line), tmp = {}, me = who[0]; let time = 0, cy = 0, orbit = 0;
function reset() { time = 0; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; who.forEach((w, i) => { if (!i) return; const onTour = i % 2 || i > 18; w.p = onTour ? TOUR : PATHS[(i * 7) % PATHS.length]; w.s = onTour ? 6 + r() * (TOUR.L - 8) : r() * w.p.L; w.d = r() < .5 ? 1 : -1; w.v = w.zom ? 1.7 + r() * .7 : 2.3 + r() * 1.2; w.o = (r() - .5) * 1.1; w.px = w.pz = 0; }); }
/** 친구들도 몸이 있음: 닿으면 밀리면서 옆으로 비켜 가고, 떨어지면 제 길로 돌아옴 */
function aside(w, i, dt) { const f = Math.exp(-dt * 1.1); w.px *= f; w.pz *= f; if (!time) return; for (let j = 0; j < N; j++) { if (j === i) continue; const q = who[j]; let x = w.x - q.x, z = w.z - q.z, d = Math.hypot(x, z); if (d >= BODY.R) continue; if (d < .01) { x = 1; z = 0; d = 1; } x /= d; z /= d; const k = Math.min(1, (BODY.R - d) / BODY.soft), v = 3.6 * k * dt, s = (tmp.dx * w.d * -z + tmp.dz * w.d * x) >= 0 ? .7 : -.7, X = w.px + (x - z * s) * v, Z = w.pz + (z + x * s) * v; if (Math.hypot(X, Z) < 1.6 && !hit(w.x + (x - z * s) * .12, w.z + (z + x * s) * .12)) { w.px = X; w.pz = Z; } if (k > (w.sq || 0) && (!j || k > .5)) w.sq = k; } }
function bots(dt) { for (let i = 1; i < N; i++) { const w = who[i]; w.s += w.d * w.v * dt; if (w.s <= 0 || w.s >= w.p.L) { w.d = -w.d; w.s = Math.max(0, Math.min(w.p.L, w.s)); } w.p.at(w.s, tmp); let k = 1; while (k > .1 && hit(tmp.x - tmp.dz * w.o * k, tmp.z + tmp.dx * w.o * k)) k -= .3; const o = Math.max(0, k) * w.o; aside(w, i, dt); w.x += (tmp.x - tmp.dz * o + w.px - w.x) * (time ? Math.min(1, dt * 8) : 1); w.z += (tmp.z + tmp.dx * o + w.pz - w.z) * (time ? Math.min(1, dt * 8) : 1); w.yaw = turn(w.yaw, Math.atan2(tmp.dx * w.d, tmp.dz * w.d), time ? Math.min(1, dt * 7) : 1); E.gait(w, w.v, dt); } }

// ── 조작: 왼쪽 끌기 = 걷기, 오른쪽 끌기 = 둘러보기, PC 는 방향키 ──
const inp = { x: 0, y: 0, id: null, ox: 0, oy: 0, lid: null, lx: 0, keys: {} }, joy = $('#joy'), knob = $('#joy i'), cv = $('#gl');
cv.addEventListener('pointerdown', (e) => { if (mode !== 'walk') return; $('#hint').classList.add('hide'); if (e.clientX < innerWidth * .55 && inp.id == null) { inp.id = e.pointerId; inp.ox = e.clientX; inp.oy = e.clientY; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; knob.style.transform = ''; joy.classList.remove('hide'); } else if (inp.lid == null) { inp.lid = e.pointerId; inp.lx = e.clientX; } try { cv.setPointerCapture(e.pointerId); } catch (_) { } });
cv.addEventListener('pointermove', (e) => { if (e.pointerId === inp.id) { let dx = e.clientX - inp.ox, dy = e.clientY - inp.oy; const d = Math.hypot(dx, dy), m = Math.min(1, d / 54); if (d > 54) { dx *= 54 / d; dy *= 54 / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; inp.x = d > 7 ? dx / 54 : 0; inp.y = d > 7 ? dy / 54 : 0; } else if (e.pointerId === inp.lid) { cy -= (e.clientX - inp.lx) * .0085; inp.lx = e.clientX; orbit = 1.6; } });
const up = (e) => { if (e.pointerId === inp.id) { inp.id = null; inp.x = inp.y = 0; joy.classList.add('hide'); } if (e.pointerId === inp.lid) inp.lid = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { inp.keys[e.key] = 1; }); addEventListener('keyup', (e) => { delete inp.keys[e.key]; }); addEventListener('contextmenu', (e) => e.preventDefault());

function walk(dt) { const k = inp.keys; let ix = inp.x + ((k.ArrowRight || k.d ? 1 : 0) - (k.ArrowLeft || k.a ? 1 : 0)), iy = inp.y + ((k.ArrowDown || k.s ? 1 : 0) - (k.ArrowUp || k.w ? 1 : 0)); const l = Math.min(1, Math.hypot(ix, iy)); let v = 0;
  if (l > .05) { const a = cy + Math.atan2(-ix, -iy); v = 1.1 + 2.7 * l; me.yaw = turn(me.yaw, a, Math.min(1, dt * 11)); const sx = Math.sin(a) * v * dt, sz = Math.cos(a) * v * dt, x0 = me.x, z0 = me.z; go(me, sx, sz); v = Math.min(v, Math.hypot(me.x - x0, me.z - z0) / dt);
    if (orbit <= 0) { let d = a - cy; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; cy += Math.sin(d) * dt * 1.5; } } const b = push(me, who.slice(1).map((w, i) => ({ id: i, x: w.x, z: w.z })), dt, l > .05 ? { x: Math.sin(me.yaw), z: Math.cos(me.yaw) } : null, go); if (b > (me.sq || 0)) me.sq = b; W.ease(me, dt); if (orbit > 0 && inp.lid == null) orbit -= dt; E.gait(me, v, dt); }
function tour(dt, s) { TOUR.at(s, tmp); me.x = tmp.x; me.z = tmp.z; me.yaw = turn(me.yaw, Math.atan2(tmp.dx, tmp.dz), Math.min(1, dt * 8)); TOUR.at(s + 3, tmp); cy = turn(cy, Math.atan2(tmp.x - me.x, tmp.z - me.z), Math.min(1, dt * 2.4)); E.gait(me, 3.4, dt); }
const view = (dt) => { E.follow(me, cy, dt); E.people(); };

function level(i) { lv = i; E.level(i); $('#lvl').textContent = '화면: ' + LV[i].n; }
addEventListener('resize', () => E.size(innerWidth, innerHeight));

// ── 재기 ──
const WARM = +(Q.get('warm') || 1.2), SEC = +(Q.get('sec') || 9); let run = null, res = [], best = 0, last = 0, acc = [], slow = 0, peak = { calls: 0, tris: 0 };
const score = (a) => { const s = a.slice().sort((x, y) => x - y), sum = s.reduce((p, q) => p + q, 0); return { fps: s.length / sum, low: 1 / s[Math.min(s.length - 1, Math.floor(s.length * .95))], n: s.length }; };
const grade = (f) => f >= 48 ? 3 : f >= 36 ? 2 : f >= 25 ? 1 : 0, WORD = ['끊겨요', '조금 끊겨요', '부드러워요', '아주 부드러워요'];
function begin(i) { reset(); level(i); run = { i, t: -WARM, s: 0, d: [] }; TOUR.at(0, tmp); me.yaw = cy = Math.atan2(tmp.dx, tmp.dz); E.camReset(); if (!E.ready) return mode = 'test'; mode = 'wait'; E.ready(me.x, me.z).then(() => { if (mode === 'wait' && run.i === i) { last = 0; mode = 'test'; } }); }   // 넓은 동네는 둘레를 다 받은 뒤에 재기 시작
function start() { res = []; best = 0; $('#ov').classList.add('hide'); $('#hud').classList.add('hide'); begin(0); }
function finish() { const ok = res.filter(Boolean); best = 0; ok.forEach((r) => { if (r.fps >= 45) best = r.i; }); if (!best) ok.forEach((r) => { if (r.fps >= 28) best = r.i; }); const g = grade(res[best].fps), cap = ok.length === 3 && ok.every(r => r.fps > 27 && r.fps < 31.5), gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; mode = 'result'; level(best); try { localStorage.setItem('sumus-3d', best); } catch (e) { }   // 좀비 동네가 이 단계로 시작
  $('#say').classList.add('hide');
  $('#card').innerHTML = `<h1>시험 결과</h1><div class="big g${g}">${WORD[g]}<small>1초에 ${Math.round(res[best].fps)}장, ‘${LV[best].n}’ 화면</small></div><p>이 화면을 쌤에게 보여 주세요.</p>${cap ? '<p>세 화면이 모두 30장쯤에서 멈췄어요. 폰이 <b>절전 모드</b>이면 끄고 다시 재 보세요.</p>' : ''}<table>${LV.map((l, i) => `<tr class="${i === best ? 'on' : ''}"><td>${l.n}</td><td>${res[i] ? `${Math.round(res[i].fps)}장` : '건너뛰었어요'}</td><td>${res[i] ? `느릴 때 ${Math.round(res[i].low)}장` : ''}</td></tr>`).join('')}</table><button class="btn" id="go" type="button">직접 걸어 보기</button><button class="btn b2" id="re" type="button">다시 재기</button><p class="sm">여는 데 ${(loadMs / 1000).toFixed(1)}초 · 화면 ${innerWidth}×${innerHeight} (${(devicePixelRatio || 1).toFixed(1)}배)${gpu ? '<br>' + gpu.replace(/[<>&]/g, '') : ''}<br>지도 자료 © OpenStreetMap 기여자</p>`; $('#ov').classList.remove('hide'); $('#go').onclick = free; $('#re').onclick = start; }
const say = (t, ms) => { const e = $('#say'); e.textContent = t; e.classList.remove('hide'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => e.classList.add('hide'), ms); };
function free() { reset(); level(best); [me.x, me.z] = W.free(wx(1440), wz(1040)); me.yaw = cy = Math.atan2(wx(1330) - me.x, wz(966) - me.z); E.camReset(); acc = []; slow = 0; mode = 'walk'; $('#ov').classList.add('hide'); $('#hud').classList.remove('hide'); $('#hint').classList.remove('hide'); }
// 새 동네 둘러보기: 누를 때마다 다음 자리로 [선 자리 x, y, 보는 자리 x, y, 이름]. 이 맵 안에 있는 자리만
const JUMP = [[1440, 1040, 1330, 966, '학원 앞'], [1140, 745, 1170, 845, '볼링장·주차장'], [1128, 672, 1000, 668, '광장 입구'], [884, 742, 893, 667, '광장 가운데'], [792, 800, 850, 850, '광장 미로'], [1185, 470, 1095, 409, '시장 골목'], [716, 937, 630, 880, '먹자골목'], [1250, 1055, 1290, 1080, '아파트 놀이터']].filter(([x, y]) => { const G = M.grid; return wx(x) > G.x + 3 && wz(y) > G.z + 3 && wx(x) < G.x + G.w * G.s - 3 && wz(y) < G.z + G.h * G.s - 3; }); let jn = 0;
const jlabel = () => { $('#jump').textContent = '다음 자리: ' + JUMP[(jn + 1) % JUMP.length][4]; };
if (M.v >= 2 && JUMP.length > 1) { $('#jump').classList.remove('hide'); jlabel(); } $('#jump').onclick = () => { jn = (jn + 1) % JUMP.length; const [x, y, a, b, n] = JUMP[jn]; [me.x, me.z] = W.free(wx(x), wz(y)); me.yaw = cy = Math.atan2(wx(a) - me.x, wz(b) - me.z); E.camReset(); jlabel(); say('📍 ' + n, 1400); };
$('#lvl').onclick = () => { level((lv + 1) % 3); acc = []; slow = 0; };
document.addEventListener('visibilitychange', () => { last = 0; if ((mode === 'test' || mode === 'wait') && !document.hidden) begin(run.i); });

// 작은 지도: 한 번만 그리고 밀기만 함
const MK = .62, mm = mapPic(M, 2 * MK), mI = $('#mm i'); mm.style.width = mm.width / 2 + 'px'; $('#mm').prepend(mm);
const pl = $('#place'), fp = $('#fps'); let hudT = 0, plN = '';
function hud(dt) { mm.style.transform = `translate(${53 - ((me.x / M.U + M.O[0]) - M.map.a[0]) * MK}px,${53 - ((me.z / M.U + M.O[1]) - M.map.a[1]) * MK}px)`; mI.style.transform = `rotate(${Math.PI - me.yaw}rad)`; hudT += dt; if (hudT < .5) return; hudT = 0; const s = score(acc.slice(-90)); fp.textContent = `1초에 ${Math.round(s.fps)}장`; fp.style.color = ['#ff9db4', '#ffd98a', '#fff', '#b9ff8a'][grade(s.fps)]; const x = me.x / M.U + M.O[0], y = me.z / M.U + M.O[1], p = PLACE.find(q => Math.hypot(q[0] - x, q[1] - y) < q[2]), n = p ? p[3] : '선부동 골목'; if (n !== plN) pl.textContent = '📍 ' + (plN = n);
  // 폰이 뜨거워져 느려지면 스스로 한 단계 가볍게
  slow = s.fps < 24 && acc.length > 60 ? slow + .5 : 0; if (slow > 4 && lv > 0) { level(lv - 1); acc = []; slow = 0; say(`느려져서 화면을 ‘${LV[lv].n}’로 바꿨어요`, 2600); } }

function frame(now) { requestAnimationFrame(frame); if (mode === 'load' || mode === 'dead') return; const raw = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(.05, raw); last = now;
  if (mode === 'test') { run.t += raw; run.s += raw * 5; if (run.t >= 0) run.d.push(raw); bots(dt); tour(dt, run.s); const all = (WARM + SEC) * 3, p = Math.round(((run.i * (WARM + SEC)) + run.t + WARM) / all * 100); say(`${run.i + 1}단계 ‘${LV[run.i].n}’ 재는 중 ${Math.min(99, p)}%`);
    if (run.t >= SEC) { const r = Object.assign({ i: run.i }, score(run.d), peak); res[run.i] = r; peak = { calls: 0, tris: 0 }; if (run.i < 2 && (r.fps >= 24 || Q.get('all'))) begin(run.i + 1); else finish(); } }
  else if (mode === 'wait') { tour(dt, 0); say(`${run.i + 1}단계 ‘${LV[run.i].n}’ 준비 중`); }
  else if (mode === 'walk') { bots(dt); walk(dt); acc.push(raw); if (acc.length > 400) acc.splice(0, 200); hud(raw); }
  else { bots(dt); run ? 0 : tour(dt, 2); if (run) E.gait(me, 0, dt); }
  time += dt; view(dt); E.render(); const i = R.info.render; if (i.calls > peak.calls) peak = { calls: i.calls, tris: i.triangles }; }

reset(); level(0); for (let i = 0; i < 3; i++) { tour(.05, 2); bots(.02); view(1); E.render(); step(.97 + i * .01); await nap(); }
const pc = innerWidth > 760 && matchMedia('(pointer:fine)').matches;
$('#card').innerHTML = `<h1>3D 선부동 폰 시험</h1>${pc ? `<div id="pc"><img alt="이 페이지 주소 QR" src="/api/qr?text=${encodeURIComponent(location.origin + '/walk' + (NEW ? '?new=' + NEW : ''))}"><p>학생 폰으로 찍으면 이 시험이 열려요. 폰마다 한 번씩 재 보세요.</p></div>` : ''}<p>30초쯤 동네를 저절로 걸으면서 화면이 부드러운지 재요. 다 재면 직접 걸을 수 있어요.</p><button class="btn" id="st" type="button">시험 시작</button><button class="btn b2" id="sk" type="button">안 재고 바로 걷기</button><p class="sm">지도 자료 © OpenStreetMap 기여자</p>`;
$('#st').onclick = start; $('#sk').onclick = () => { best = NEW ? 2 : 1; free(); };   // 새 동네는 가장 선명하게 시작(느리면 스스로 낮춤)
mode = 'ready'; requestAnimationFrame(frame);
window.ZW = { E, get mode() { return mode; }, get res() { return res; }, get best() { return best; }, get lv() { return lv; }, get peak() { return peak; }, info: () => ({ ...E.stat(), avTris: E.tris(), loadMs }), level, free, start, begin, me, who, put(x, y, yaw) { [me.x, me.z] = W.free(wx(x), wz(y)); me.yaw = cy = yaw; E.camReset(); view(1); }, hit: (x, y) => hit(wx(x), wz(y)) };