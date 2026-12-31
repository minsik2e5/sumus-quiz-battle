// town-look.js — 넓은 새 동네의 새 분위기(town.json 의 look: 'dusk'): 해 진 직후의 남색 하늘·주황 가로등·진짜 같은 재질. zt-3d.js 의 wideTown 이 골라 씀
// 빛과 그늘은 블렌더가 미리 구워 둠(tools/blender/town/look.py 와 짝). 여기서는 구운 색 위에 ① 필름 같은 색 맞춤 ② 벽 때·거친 결 ③ 유리·자동차·젖은 길에 비침 ④ 나뭇잎 ⑤ 빛 번짐만 얹음
// 폰에서 돌게: 비친 장면을 한 번 더 그리는 것(mirror)과 화면 전체 빛 번짐(bloom)은 센 단계에서만. 나머지는 그림 몇 번 더 읽는 정도
import * as T from '/clay/three.module.min.js';

export const DAY = [[.640, .400, .375], [.690, .450, .450], [.400, .372, .590], [.1235, .2015, .520], [.0338, .0715, .260]];   // 지평선 → 머리 위. look.py 의 SKY × AMB 에서 지평선만 뿌연 노을빛으로(먼 건물이 주황 먼지처럼 보이지 않게)
export const NGT = [[.070, .078, .200], [.052, .062, .170], [.030, .040, .120], [.014, .022, .075], [.006, .010, .036]];
export const EXPO = 1.6;
/** 색 맞춤(필름처럼: 밝은 데는 부드럽게 눌리고 색은 남음). 화면에 바로 쓰는 값을 냄 */
export const TONE = `vec3 film(vec3 c){ c = mat3(.842, .042, .042, .078, .878, .078, .080, .080, .880) * (c * ${EXPO.toFixed(2)}); c = clamp((log2(max(c, 1e-5)) + 9.2) / 12.8, 0., 1.); vec3 q = c * c, r = q * q; c = 15.5 * r * q - 40.14 * r * c + 31.96 * r - 6.868 * q * c + .4298 * q + .1191 * c - .00232; c = mat3(1.1975, -.0525, -.0525, -.0975, 1.1525, -.0975, -.1, -.1, 1.15) * c; float g = dot(c, vec3(.33333)); return clamp((g + (c - g) * 1.30 - .5) * 1.06 + .515, 0., 1.); }
vec3 unfilm(vec3 y){ y = min(y, vec3(.985)); return .45 * pow(y, vec3(1.6)) / pow(1.08 - y, vec3(.75)) + .012; }\n`;
export const SKYG = TONE + 'uniform vec3 uS[5]; vec3 skyC(float e){ vec3 c = mix(uS[0], uS[1], smoothstep(-.01, .06, e)); c = mix(c, uS[2], smoothstep(.03, .17, e)); c = mix(c, uS[3], smoothstep(.12, .42, e)); return mix(c, uS[4], smoothstep(.34, 1., e)); }\n';
export const OUT = ' gl_FragColor = vec4(film(c), 1.); }';
const HAZE0 = 'vec3(.150, .134, .196)';
/** 타일은 하늘빛을 점마다가 아니라 칸마다 셈(높은 건물의 긴 기둥이 하늘에 줄무늬로 남지 않게) */
export const FOGP = 'c = mix(c, mix(' + HAZE0 + ', skyC(max(-E.y, 0.)), vF.r), vF.a);';
export const HAZE = HAZE0;
/** 안개: 가까이는 옅은 보랏빛 회색, 끝에서는 그쪽 하늘빛에 녹음 */
export const FOG = `uniform vec2 uFg; varying vec4 vF; void fogAt(vec3 w){ vec3 d = w - cameraPosition; float l = length(d), f = clamp((length(d.xz) - uFg.x) / (uFg.y - uFg.x), 0., 1.); vF = vec4(mix(${HAZE}, skyC(max(d.y, 0.) / l), smoothstep(.35, 1., f)), max(f * f * (2. - f) * mix(.94, 1., smoothstep(.72, .96, f)), (1. - exp(-max(0., l - 7.) / 95.)) * .55)); }\n`;

const rnd = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
/** 이어지는 잡음 그림: R 잔 알갱이 · G 큰 얼룩 · B 세로로 흐른 자국 · A 잎 뭉치 */
export function noiseT() {
  const n = 256, d = new Uint8Array(n * n * 4), r = rnd(4711), F = [0, 1, 2, 3].map(() => new Float32Array(n * n)), add = (o, fx, fy, a) => { const g = Array.from({ length: fx * fy }, r), k = (t) => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) { const v = y / n * fy, j = v | 0, f = k(v - j), j1 = (j + 1) % fy; for (let x = 0; x < n; x++) { const u = x / n * fx, i = u | 0, e = k(u - i), i1 = (i + 1) % fx; o[y * n + x] += a * ((g[j * fx + i] * (1 - e) + g[j * fx + i1] * e) * (1 - f) + (g[j1 * fx + i] * (1 - e) + g[j1 * fx + i1] * e) * f - .5); } } };
  add(F[0], 128, 128, .7); add(F[0], 64, 64, .5); add(F[0], 256, 256, .5); add(F[1], 4, 4, .7); add(F[1], 8, 8, .45); add(F[1], 16, 16, .28); add(F[1], 32, 32, .16); add(F[1], 64, 64, .10); add(F[2], 64, 4, .55); add(F[2], 128, 8, .40); add(F[2], 24, 2, .5); add(F[3], 24, 24, .75); add(F[3], 48, 48, .55); add(F[3], 96, 96, .35);
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.max(0, Math.min(255, (F[k][i] * (k === 3 ? 1.25 : 1) + .5) * 255)); const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ── 벽·간판·자동차 ── 그림의 넷째 값(번들거림): 1 벽 · .8 간판 · .5 유리. 색만 쓰는 조각은 .66 자동차 · .5 유리 · .92 잎
/** r 쪽에 비치는 것. s = 흐릿한 정도(.16 이면 창 불빛 네모가 안 보임: 자동차처럼 작은 유리에 네모가 크게 찍히지 않게) */
export const ENV = `vec3 env(vec3 r, float s){ float a = atan(r.x, r.z), h = .16 + .22 * texture2D(uNz, vec2(a * .9, .37)).g + .10 * step(.5, fract(a * 2.7)), k = smoothstep(h + .015 + s, h - .015 - s, r.y); vec3 c = skyC(max(r.y, 0.)); vec2 g = vec2(a * 26., r.y * 34.), f = fract(g); float w = step(.72, fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453)) * step(.18, f.x) * step(f.x, .82) * step(.25, f.y) * step(f.y, .8); return mix(c, mix(vec3(.055, .050, .080), vec3(1.5, .95, .45), w * (1. - s * 6.)), k); }\n`;
/** 조각 셰이더의 가운데 부분. t = 그림 색(고침), vC = 구운 빛 × 물건 색, m = 번들거림 */
export const WALL = `
  vec3 N = cross(dFdx(vP), dFdy(vP)); N = N / max(length(N), 1e-9); vec3 E = cameraPosition - vP; float dc = length(E); E /= dc; if (dot(N, E) < 0.) N = -N; float NE = max(dot(N, E), 0.); bool fl = max(vT.x, vT.y) < .0115 && vT.z < .5; vec3 L = vC.rgb; float hot = smoothstep(1.1, 1.9, max(L.r, max(L.g, L.b)));
  float gl = fl ? step(m, .57) : smoothstep(.64, .54, m), car = fl ? step(abs(m - .66), .06) : 0., leaf = fl ? step(abs(m - .92), .035) : 0.;
  vec3 an = abs(N); vec2 w = an.y > .62 ? vP.xz : an.x > an.z ? vP.zy : vP.xy; vec4 z1 = vec4(.5), z2 = z1; if (uLo < .5) { z1 = texture2D(uNz, w * .83); z2 = texture2D(uNz, w * .127 + .31); }
  if (leaf > .5) { float q = texture2D(uNz, (an.x > an.z ? vP.zy : vP.xy) * .62 + vP.zx * .21).a; t *= mix(.42, 1.30, q) * mix(.40, 1., smoothstep(uLr * .62, uLr * .95, dc)); }
  else if (uLo > .5) t *= 1. - (1. - smoothstep(.5, .7, an.y)) * (1. - smoothstep(0., .55, vP.y)) * .26 * (1. - hot * .92);   // 「가볍게」: 얼룩 없이 아래쪽 때만
  else if (gl + car < .5) { float side = 1. - smoothstep(.5, .7, an.y), g = (z1.r - .5) * .34 + (z2.g - .5) * .46; if (side > .01) { float s = texture2D(uNz, vec2(w.x * .31, w.y * .043 + .2)).b, lo = smoothstep(.0, .55, vP.y + (z2.g - .5) * .5); g += side * ((s - .5) * .42 - (1. - lo) * .30); } t *= 1. + g * (1. - hot * .92);
#ifdef RELIEF
    if (dc < 16. && !fl && uLo < .5) { float h = textureLod(uPg, vec3(vT.x, vT.y - 1.6 / 2048., vT.z), 0.).g; t *= 1. + clamp((tg - h) * 1.5, -.34, .34) * side * (1. - hot) * smoothstep(16., 6., dc); }
#endif
  }
  vec3 c = t * L; { float hi = max(c.r, max(c.g, c.b)), sa = (hi - min(c.r, min(c.g, c.b))) / max(hi, .001); c *= 1. - .48 * hot * sa * sa; }   // 켜진 간판의 진한 색이 하얗게 뜨지 않게
  if (gl + car > .05) { vec3 R = reflect(-E, N); float f = 1. - NE, f2 = f * f, F = gl > .5 ? .10 + .80 * f2 * f2 * f : .05 + .55 * f2 * f2; vec3 e = env(R, fl ? .16 : 0.); F *= mix(1., .45, hot); c = c * (1. - F * .8) + e * F * (gl > .5 ? 1.15 : .9) + (car > .5 ? t * skyC(.35) * .10 : vec3(0.)); }
  else if (m < .86 && !fl) c += skyC(max(reflect(-E, N).y, .1)) * .06 * pow(1. - NE, 3.);`;

// ── 땅 ── 층마다 [젖는 정도, 비치는 정도]. 젖은 데는 짙어지고, 고인 데는 거울처럼 비침
const WETS = { g_asph: [1, 1], paint: [.75, .8], g_pave: [.62, .55], g_brick: [.62, .55], g_tact: [.4, .35], g_grass: [0, 0], g_conc: [.55, .5], g_fall: [.1, .05] };
export const groundVS = (gk, lmx, gain) => `attribute vec4 aP; attribute vec4 aC; uniform mat4 uMm; varying vec3 vU; varying vec2 vM; varying vec3 vC; varying vec3 vW; varying vec2 vK; varying vec4 vR; float wOf(float i){ ${gk.map(([, w], i) => `if (i < ${i}.5) return ${w.toFixed(3)};`).join(' ')} return 1.; } vec2 kOf(float i){ ${gk.map(([n], i) => `if (i < ${i}.5) return vec2(${(WETS[n] || [.4, .4]).map(v => v.toFixed(2)).join(',')});`).join(' ')} return vec2(0.); }
  void main(){ vec4 w = modelMatrix * vec4(aP.xyz, 1.); vW = w.xyz; vU = vec3(w.xz / wOf(aP.w), aP.w); vK = kOf(aP.w); vM = ${lmx}; vC = pow(aC.rgb, vec3(2.2)) * ${gain.toFixed(1)}; vR = uMm * w; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const groundFS = (lit, gain, paint) => `precision highp sampler2DArray; uniform sampler2DArray uGd; uniform sampler2D uLm, uNz, uMr; uniform float uMk; varying vec3 vU; varying vec2 vM; varying vec3 vC; varying vec3 vW; varying vec2 vK; varying vec4 vR; ${lit}${SKYG}uniform vec2 uFg;
  void main(){ vec3 V = cameraPosition - vW; float dc = length(V); V /= dc; float f = clamp((length(vW.xz - cameraPosition.xz) - uFg.x) / (uFg.y - uFg.x), 0., 1.); vec4 vF = vec4(mix(${HAZE}, uS[0], smoothstep(.35, 1., f)), max(f * f * (2. - f), (1. - exp(-max(0., dc - 7.) / 95.)) * .55));
    vec3 t = texture(uGd, vU).rgb, l = texture2D(uLm, vM).rgb * ${gain.toFixed(1)}; vec4 n1 = texture2D(uNz, vW.xz * .29), n2 = texture2D(uNz, vW.xz * .047 + .13), n3 = n1; if (uLo < .5) n3 = texture2D(uNz, vW.xz * 1.9); float pud = smoothstep(.555, .625, n2.g * .74 + n1.g * .26) * vK.y * (abs(vU.z - PAINT) < .5 ? .62 : 1.), damp = vK.x * (.55 + .45 * smoothstep(.35, .6, n2.g)), dry = 1. - pud;
    vec3 a = t * vC * (1. + (n1.g - .5) * .55 + (n2.r - .5) * .16 + (n3.r - .5) * .22 * dry); if (abs(vU.z - ${paint.toFixed(1)}) < .5) a = mix(a, vec3(.075, .075, .082), smoothstep(.62, .84, n1.r * .55 + n1.a * .45 + (n2.g - .5) * .4) * .72);
    a *= mix(1., .80, damp) * mix(1., .72, pud); vec3 c = a * (l + vec3(.046, .039, .044)) * 1.22;
    vec2 b = (n3.rg - .5) * mix(.11, .010, pud) + (n1.ra - .5) * mix(.06, .006, pud); vec3 N = normalize(vec3(b.x, 1., b.y)), R = reflect(-V, N); float nv = max(dot(N, V), .02), F = .035 + .965 * pow(1. - nv, 5.), k = mix(damp * .34, .95, pud);
    vec3 r; if (uMk > .5) { vec2 q = vR.xy / vR.w + b * vec2(.55, 1.5) * clamp(6. / dc, .25, 1.6); float s = mix(3.1, 1.2, pud); r = unfilm(textureLod(uMr, q, s).rgb); r = mix(r, unfilm(textureLod(uMr, q + vec2(0., .035) * dry, s + 1.).rgb), .45 * dry); }
    else { vec2 o = -V.xz / max(length(V.xz), .05); vec3 g = l; if (uLo < .5) g = texture2D(uLm, vM + vec2(o.x, -o.y) * uLs * 3.2).rgb * ${gain.toFixed(1)}; r = mix(vec3(.075, .066, .100), skyC(R.y), smoothstep(.22, .62, R.y + (n2.g - .5) * .3)) + g * g * vec3(.22, .18, .15); }
    r = min(mix(vec3(dot(r, vec3(.34, .52, .14))), r, .62) * vec3(1.04, 1., .92), 1.6);   // 비친 색은 물 아래 아스팔트에 눌려 조금 탁하게
    c = c * (1. - F * k) + r * F * k * mix(.85, 1.1, pud);
    if (uD > .001) { float q = litAt(vW.xz), hi = max(l.r, max(l.g, l.b)); vec3 nl = mix(vec3(.056, .078, .165) + l * .05, l * .9 + vec3(.30, .19, .07) * max(0., 1. - hi * .7), q); c = mix(c, a * nl + r * F * k * mix(.10, .8, q), uD); }
    c = mix(c, vF.rgb, vF.a);${OUT}`.replace('PAINT', paint.toFixed(1)).replace('uniform float uMk;', 'uniform float uMk, uLo; uniform vec2 uLs;');

// ── 하늘 ── 남색 하늘에 옅은 노을 구름, 가는 달, 멀리 불 켜진 아파트
export const domeFS = (moon) => `varying vec3 vD; uniform sampler2D uSky, uNz; uniform float uD, uT; ${SKYG}
  void main(){ vec3 d = normalize(vD); float up = max(d.y, 0.); vec3 c = skyC(up); vec2 p = d.xz / (up + .16) * .055; float n = texture2D(uNz, p * vec2(1., 2.6) + uT * .0006).g * .62 + texture2D(uNz, p * vec2(2.7, 7.) + .4 + uT * .0009).g * .38, w = smoothstep(.54, .78, n) * smoothstep(.02, .10, up) * smoothstep(.95, .35, up);
    c = mix(c, mix(vec3(1.05, .56, .42), vec3(.30, .27, .46), smoothstep(.05, .30, up)) * mix(1., .10, uD), w * .34);
    vec3 m = ${moon}; float a = acos(clamp(dot(d, m), -1., 1.)); c += vec3(.55, .52, .62) * exp(-a * 11.) * .16; { vec3 x = normalize(cross(m, vec3(0., 1., 0.))), y = cross(x, m); vec2 q = vec2(dot(d, x), dot(d, y)) / .030; float r = length(q); c = mix(c, vec3(2.4, 2.1, 1.7) * (1. - .22 * texture2D(uNz, q * .16 + .5).g), smoothstep(1., .93, r) * smoothstep(-.12, .06, q.x * .8 + sqrt(max(0., 1. - q.y * q.y)) * .52)); }
    float e = asin(d.y) / .245 + .02; if (e > 0. && e < 1.) { vec4 t = textureLod(uSky, vec2(atan(d.x, d.z) / 3.14159265, e / 3.), 0.); vec3 k = pow(t.rgb / max(t.a, .01), vec3(2.2)); float w = smoothstep(.35, .75, dot(k, vec3(.4))); vec3 b = mix(vec3(.115, .105, .185), vec3(1.5, .92, .42), w) * mix(1., .16, uD); c = mix(c, mix(b, skyC(.03), mix(.50 - .25 * w, .12, smoothstep(0., .55, e))), t.a); }${OUT}`;

// ── 캐릭터 ── 바닥 빛(빛 지도)과 하늘빛을 받는 말랑한 장난감. a·b·z… 는 zt-3d.js 의 몸 셰이더와 같은 뜻
export const BODY = `${SKYG} void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float up = n.y * .5 + .5, nv = max(dot(n, v), 0.), ao = mix(.36, 1., smoothstep(-.06, .50, vH.x + n.y * .14)), z = uA.w, dk = uD * (1. - vH.y);
  vec3 k = normalize(vec3(uQ.x * 1.2, .80, uQ.y * 1.2)), f = normalize(vec3(v.x, .85, v.z) + vec3(v.z, 0., -v.x) * .75); float a = clamp(dot(n, k) * .66 + .34, 0., 1.), b = clamp(dot(n, f) * .62 + .38, 0., 1.);
  vec3 g = uP / max(max(uP.r, max(uP.g, uP.b)), .01), l = mix(vec3(.17, .14, .17), vec3(.25, .27, .42), up) * ao + uP * (.22 + a * a * 1.02) * ao + mix(vec3(.40, .37, .40), g * .5, .45) * b * b * .74;
  l = mix(l, vec3(.030, .042, .105) * (.6 + up) + vec3(.03, .04, .09) * b, dk * .92); float hi = max(vC.r, max(vC.g, vC.b)), wh = smoothstep(.62, .9, min(vC.r, min(vC.g, vC.b))); vec3 q = mix(vC, vC * vC / max(hi, .05), (.16 + (1. - b) * .50) * (1. - wh)), c = max(mix(vec3(dot(q, vec3(.3, .55, .15))), q, 1.16), 0.) * l * 1.18;
  c += vC * uP * .34 * max(-n.y * .7 + .25, 0.) * ao * (1. - dk * .8); float r = 1. - nv, r3 = r * r * r; vec3 e = reflect(-v, n); c += skyC(clamp(e.y, .05, 1.)) * (.014 + r3 * .26) * mix(1., .35, dk) * ao * smoothstep(-.35, .35, e.y) + g * uP * r3 * .16 * a;
  c += vC * vec3(.62, 1., .22) * z * (1. - wh) * (r * r * .34 + (1. - up) * .16) * mix(1., .4, dk);
  vec3 h = normalize(v + f), h2 = normalize(v + k); float s = max(dot(n, h), 0.), s2 = max(dot(n, h2), 0.); c += (vec3(1., .96, .92) * (pow(s, 46.) * .20 + pow(s, 9.) * .035) + g * min(uP, vec3(1.6)) * pow(s2, 60.) * .42) * mix(1., .30, dk) * mix(1., 1.6, z);
  c += vec3(.20, .85, .10) * uG; c = mix(c, vF.rgb, vF.a);${OUT}`;

// ── 게임 물건 ── 감옥·천막·스위치·막차: 하늘빛 + 둘레 등불의 주황빛. vC = 색(rgb)·스스로 빛나는 정도(a), 뒤에 안개와 OUT 이 붙음
export const PROP = `float up = n.y * .5 + .5, k = clamp(dot(n, normalize(vec3(.42, .62, .56))) * .60 + .40, 0., 1.), r = 1. - max(dot(n, v), 0.), s = pow(max(dot(n, normalize(v + vec3(.42, .62, .56))), 0.), 34.), hi = max(vC.r, max(vC.g, vC.b)), dim = mix(1., .36, uD * (1. - vC.a));
  vec3 l = mix(vec3(.150, .120, .140), vec3(.24, .27, .43), up) * mix(.62, 1., smoothstep(-.05, .5, vW.y)) + vec3(1.02, .66, .37) * k * k * .80, c = vC.rgb * l * dim + skyC(clamp(reflect(-v, n).y, .05, 1.)) * (.02 + r * r * r * .30) * dim + vec3(1., .80, .56) * s * .30 * dim; c = mix(c, vC.rgb * vC.rgb / max(hi, .1) * (1.9 + .5 * (1. - r)), vC.a);`;

// ════════ 나뭇잎 ════════ 받은 나무 덩어리의 겉면에 잎 뭉치 그림을 뿌림. 내려받기는 그대로, 멀수록 성기고 크게
/** 잎 뭉치 그림 넷(넓은 잎 둘 · 바늘잎 · 단풍)을 그려서 만듦. 밝기만 있고 색은 뿌릴 때 */
export function leafT(size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), h = size / 2, r = rnd(907), R = (a, b) => a + r() * (b - a);
  const leaf = (px, py, a, L, W, v, kind) => { x.save(); x.translate(px, py); x.rotate(a); const g = (k) => { const q = Math.round(Math.max(0, Math.min(255, k * 255))); return `rgb(${q},${q},${q})`; };
    if (kind === 2) { x.strokeStyle = g(v); x.lineWidth = W; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(L, R(-.08, .08) * L); x.stroke(); }
    else { const shape = (s) => { x.beginPath(); x.moveTo(0, 0); if (kind === 3) { x.bezierCurveTo(L * .18, s * W * 1.25, L * .52, s * W * 1.15, L * .60, s * W * .62); x.lineTo(L, 0); } else x.bezierCurveTo(L * .22, s * W * 1.05, L * .68, s * W * .95, L, 0); x.lineTo(0, 0); x.closePath(); x.fill(); }; x.fillStyle = g(v * 1.12); shape(1); x.fillStyle = g(v * .86); shape(-1); x.strokeStyle = g(v * 1.34); x.lineWidth = Math.max(1, W * .10); x.beginPath(); x.moveTo(0, 0); x.lineTo(L * .92, 0); x.stroke(); } x.restore(); };
  for (let k = 0; k < 4; k++) { const ox = k % 2 * h, oy = (k >> 1) * h; x.save(); x.beginPath(); x.rect(ox + 3, oy + 3, h - 6, h - 6); x.clip(); const n = [62, 50, 150, 54][k]; for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * h * .33, L = h * [R(.15, .21), R(.18, .25), R(.18, .32), R(.15, .21)][k], px = ox + h / 2 + Math.cos(a) * d, py = oy + h / 2 + Math.sin(a) * d; leaf(px, py, a + R(-1.1, 1.1), L * .72, L * [.24, .20, .036, .30][k], .30 + .38 * (i / n) + R(-.08, .11), k); } x.restore(); }
  // 투명한 데의 색을 잎 색으로 채움(멀리서 가장자리가 까매지지 않게)
  const im = x.getImageData(0, 0, size, size), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = 118; } const t = new T.DataTexture(new Uint8Array(d.buffer), size, size, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
/** 타일 하나의 세모들 가운데 잎(그림 자리가 U[0] 넓은 잎, U[1] 바늘잎)인 데에 잎 뭉치를 뿌림. 차례를 섞어 두어 앞에서부터 필요한 만큼만 그리면 고르게 성겨짐. 일꾼에서 돌므로 바깥 이름을 쓰지 않음
 * → { n, p: Int16(자리 3, 크기 ÷ 2000), v: Int8(바깥 쪽 3, 돌림), c: Uint8(색 3, 그림 번호) } */
export function strew({ p, u, c, f }, U, Q, dens, seed, kinds) {
  let s = seed * 7919 % 2147483646 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647, P = [], V = [], C = [], U16 = U.map(q => q.map(v => Math.round(v * 65535))), near = (i, q) => Math.abs(u[i * 2] - q[0]) < 14 && Math.abs(u[i * 2 + 1] - q[1]) < 14;
  for (let t = 0; t < f.length; t += 3) { const a = f[t], b = f[t + 1], d = f[t + 2], k = near(a, U16[0]) ? 0 : near(a, U16[1]) ? 1 : -1; if (k < 0 || !(kinds >> ((p[a * 4 + 3] & 63) >> 4) & 1)) continue; const ax = p[a * 4], ay = p[a * 4 + 1], az = p[a * 4 + 2], x1 = p[b * 4] - ax, y1 = p[b * 4 + 1] - ay, z1 = p[b * 4 + 2] - az, x2 = p[d * 4] - ax, y2 = p[d * 4 + 1] - ay, z2 = p[d * 4 + 2] - az, nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, w = Math.hypot(nx, ny, nz); if (w < 1) continue;
    const lit = Math.max(c[a * 4] + c[a * 4 + 1], c[b * 4] + c[b * 4 + 1], c[d * 4] + c[d * 4 + 1]); const up = k && Math.abs(ny) < w * .45;   // 바늘잎인데 옆면이 가파름 = 향나무처럼 뾰족한 나무: 잎을 작고 촘촘하게 해서 뿔 모양이 살게
    let n = w / 2 / (Q * Q) * dens * (up ? 2.4 : k ? 1.35 : 1) * (lit < 34 ? .25 : 1); n = Math.floor(n + r());
    for (; n > 0; n--) { let i = r(), j = r(); if (i + j > 1) { i = 1 - i; j = 1 - j; } const o = 1 - i - j, h = (r() - .35) * .16 * Q; P.push(Math.round(ax + x1 * i + x2 * j + nx / w * h), Math.round(ay + y1 * i + y2 * j + ny / w * h), Math.round(az + z1 * i + z2 * j + nz / w * h), Math.round((up ? 560 : 1000) * (.78 + r() * .5))); V.push(Math.round(nx / w * 127), Math.round(ny / w * 127), Math.round(nz / w * 127), Math.floor(r() * 254) - 127); const q = .80 + r() * .42, e = (m) => c[a * 4 + m] * o + c[b * 4 + m] * i + c[d * 4 + m] * j, R0 = e(0), G0 = e(1); C.push(Math.min(255, R0 * q * (.92 + r() * .2)), Math.min(255, G0 * q), Math.min(255, e(2) * q * .94), k ? 2 : R0 > G0 * 1.12 ? 3 : r() < .5 ? 0 : 1); } }
  const n = P.length / 4, A = new Int16Array(n * 4), B = new Int8Array(n * 4), D = new Uint8Array(n * 4), id = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [id[i], id[j]] = [id[j], id[i]]; } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { A[i * 4 + k] = P[id[i] * 4 + k]; B[i * 4 + k] = V[id[i] * 4 + k]; D[i * 4 + k] = C[id[i] * 4 + k]; } return { n, p: A, v: B, c: D };
}
export const leafM = (u, gain, lit, veil) => new T.ShaderMaterial({ side: T.DoubleSide, alphaToCoverage: true, uniforms: u,
  vertexShader: `attribute vec4 iP; attribute vec4 iV; attribute vec4 iC; uniform float uT, uLk, uLr; uniform vec4 uH[2]; varying vec2 vU; varying vec3 vC; varying float vL; ${veil || ''}${lit}${SKYG}${FOG}
    void main(){ vec3 o = (modelMatrix * vec4(iP.xyz, 1.)).xyz, n = normalize(iV.xyz); float a = iV.w * 3.14159, d = distance(o, cameraPosition), s = iP.w / 1000. * uLk * mix(1., 1.9, smoothstep(6., 34., d)) * smoothstep(uLr, uLr * .86, d) * smoothstep(.55, 1.7, d); if (dot(n, o - cameraPosition) > d * .30) { gl_Position = vec4(2., 2., 2., 1.); return; }   // 나무 뒤쪽 잎은 어차피 안 보여서 안 그림
      { vec4 h = uH[0]; if (h.w > .05) { vec3 e = h.xyz - cameraPosition, q = o - cameraPosition; float l = dot(e, e), k = dot(q, e) / l; if (k > 0. && k < 1.) s *= smoothstep(.55, 1.15, length(q - e * k) / (h.w * (.35 + .75 * k) + .25)); } }
      ${veil ? 's *= smoothstep(.15, .95, veil(o));' : ''}
      vec3 r = normalize(vec3(sin(a * 5.), cos(a * 3.) - .35, sin(a * 7. + 1.))); n = normalize(n + r * .85); vec3 x = normalize(cross(n, vec3(sin(a), .3, cos(a)))), y = cross(n, x); vec2 q = position.xy; float w = sin(uT * 1.5 + o.x * .7 + o.z * .5) * .5 + sin(uT * 3.1 + a * 4. + o.y) * .3; vec3 p = o + (x * q.x + y * q.y) * s * .5 + vec3(.035, .012, .025) * w;
      float k = floor(iC.a * 255. + .5); vU = (vec2(mod(k, 2.), floor(k / 2.)) + q * .5 + .5) * .5; vC = pow(iC.rgb, vec3(2.2)) * ${gain.toFixed(1)}; vL = uD < .001 ? 1. : litAt(o.xz); fogAt(p); gl_Position = s < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: `uniform sampler2D uLf; uniform float uD; varying vec2 vU; varying vec3 vC; varying vec4 vF; varying float vL; ${TONE} void main(){ vec4 t = texture2D(uLf, vU); float a = clamp((t.a - .40) / max(fwidth(t.a), .02) + .5, 0., 1.); if (a < .20) discard; vec3 c = vC * (t.rgb * t.rgb * 2.1 + .07); if (uD > .001) c = mix(c, mix(c * vec3(.10, .14, .30), c, vL), uD); c = mix(c, vF.rgb, vF.a); gl_FragColor = vec4(film(c), a); }` });

// ════════ 젖은 길에 비친 장면 ════════ 카메라를 땅 밑으로 뒤집어 한 번 더 그림(작게, 큰 것만)
export function mirror(R, scene, cam) {
  const rt = new T.WebGLRenderTarget(4, 4, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: true }), vc = new T.PerspectiveCamera(), m = new T.Matrix4(), S = new T.Vector2(), t = new T.Vector3(), u = new T.Vector3(), q = new T.Matrix4(); const X = { tex: rt.texture, mat: m, k: .5, on: false };
  X.size = (k) => { X.k = k; R.getDrawingBufferSize(S); rt.setSize(Math.max(16, S.x * k | 0), Math.max(16, S.y * k | 0)); };
  X.draw = (hide, show) => { R.getDrawingBufferSize(S); if (Math.abs(rt.width - (S.x * X.k | 0)) > 1 || Math.abs(rt.height - (S.y * X.k | 0)) > 1) X.size(X.k); const p = cam.position; vc.position.set(p.x, -p.y, p.z); cam.getWorldDirection(t); u.set(0, 1, 0).applyQuaternion(cam.quaternion); vc.up.set(u.x, -u.y, u.z).negate(); vc.lookAt(p.x + t.x, -p.y - t.y, p.z + t.z); vc.near = cam.near; vc.far = cam.far; vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); vc.updateMatrixWorld(); m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(q.multiplyMatrices(vc.projectionMatrix, vc.matrixWorldInverse)); hide(); const o = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); R.render(scene, vc); R.setRenderTarget(o); show(); };
  X.free = () => rt.dispose(); return X;
}

// ════════ 화면 전체 빛 번짐 ════════ 다 그린 화면을 베껴 밝은 데만 흐리게 퍼뜨려 더함. 가장자리는 살짝 어둡게
export function bloom(R) {
  const S = new T.Vector2(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q); let full = null, L = [], w = 0, h = 0; const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }', mat = (fs, u, x = {}) => new T.ShaderMaterial(Object.assign({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: VS, fragmentShader: fs }, x));
  const src = { value: null }, px = { value: new T.Vector2() }, A = [0, 1, 2, 3].map(() => ({ value: null })), D13 = 'vec3 at(vec2 o){ return texture2D(uT, vU + o * uX).rgb; } vec3 down(){ return at(vec2(0.)) * .25 + (at(vec2(1., 1.)) + at(vec2(-1., 1.)) + at(vec2(1., -1.)) + at(vec2(-1., -1.))) * .125 + (at(vec2(2., 0.)) + at(vec2(-2., 0.)) + at(vec2(0., 2.)) + at(vec2(0., -2.))) * .0625; }';
  const hi = mat(`uniform sampler2D uT; uniform vec2 uX; varying vec2 vU; ${D13} void main(){ vec3 c = down(); float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.70, .98, m), 1.); }`, { uT: src, uX: px }), dn = mat(`uniform sampler2D uT; uniform vec2 uX; varying vec2 vU; ${D13} void main(){ gl_FragColor = vec4(down(), 1.); }`, { uT: src, uX: px });
  const mix = mat(`uniform sampler2D a, b, c, d; varying vec2 vU; void main(){ vec3 s = texture2D(a, vU).rgb * .09 + texture2D(b, vU).rgb * .10 + texture2D(c, vU).rgb * .12 + texture2D(d, vU).rgb * .13; vec2 q = vU * 2. - 1.; float v = 1. - .17 * clamp(dot(q, q) * .7 - .35, 0., 1.); gl_FragColor = vec4(s, v); }`, { a: A[0], b: A[1], c: A[2], d: A[3] }, { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneMinusDstColorFactor, blendDst: T.SrcAlphaFactor });
  const pass = (m, to) => { q.material = m; R.setRenderTarget(to); R.render(sc, cam); };
  const X = { draw() { R.getDrawingBufferSize(S); if (S.x !== w || S.y !== h) { X.free(); w = S.x; h = S.y; full = new T.FramebufferTexture(w, h); full.minFilter = full.magFilter = T.LinearFilter; for (let i = 0; i < 5; i++) L.push(new T.WebGLRenderTarget(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1), { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter })); A.forEach((a, i) => { a.value = L[i + 1].texture; }); }
    const ac = R.autoClear; R.autoClear = false; R.copyFramebufferToTexture(full); src.value = full; px.value.set(1 / w, 1 / h); pass(hi, L[0]); for (let i = 1; i < 5; i++) { src.value = L[i - 1].texture; px.value.set(1 / L[i - 1].width, 1 / L[i - 1].height); pass(dn, L[i]); } pass(mix, null); R.autoClear = ac; }, free() { if (full) full.dispose(); for (const t of L) t.dispose(); full = null; L = []; w = h = 0; } }; return X;
}
