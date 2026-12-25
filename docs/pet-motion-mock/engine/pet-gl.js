// 그리기: 라이브러리 없는 WebGL 하나. 그물 하나 = 그리기 한 번. 점마다 x · y · 진하기(· 밝기). 여러 마리도 캔버스 하나에 그릴 수 있다.
import { ATLAS_H, SIZE, STRIP } from './pet-rig.js';
const VS = 'attribute vec2 u;attribute vec4 p;uniform vec4 m;varying vec2 t;varying float a,l;void main(){t=u;a=p.z;l=p.w;gl_Position=vec4(p.xy*m.xy+m.zw,0.,1.);}';
const FS = 'precision mediump float;uniform sampler2D s;varying vec2 t;varying float a,l;void main(){vec4 c=texture2D(s,t)*a;gl_FragColor=vec4(min(c.rgb*l,c.a),c.a);}';
export class Stage {
  constructor(canvas, options = {}) {
    const o = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', ...options };
    const gl = canvas.getContext('webgl2', o) || canvas.getContext('webgl', o); if (!gl) throw new Error('no webgl');
    this.gl = gl; this.canvas = canvas; this.mips = 'createVertexArray' in gl;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh); }
    gl.bindAttribLocation(prog, 0, 'u'); gl.bindAttribLocation(prog, 1, 'p'); gl.linkProgram(prog); gl.useProgram(prog);
    this.view = gl.getUniformLocation(prog, 'm'); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  add(atlas, mesh) {
    const gl = this.gl, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    if (this.mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, this.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const uv = new Float32Array(mesh.count * 2); for (let k = 0; k < mesh.count; k++) { uv[k * 2] = mesh.u[k]; uv[k * 2 + 1] = mesh.v[k]; }
    const make = (target, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use); return b; };
    return { tex, uv: make(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW), pos: make(gl.ARRAY_BUFFER, mesh.out.byteLength, gl.DYNAMIC_DRAW), idx: make(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW), n: mesh.index.length, size: mesh.stride || 3 };
  }
  drop(h) { const gl = this.gl; gl.deleteTexture(h.tex); gl.deleteBuffer(h.uv); gl.deleteBuffer(h.pos); gl.deleteBuffer(h.idx); }
  clear() { const gl = this.gl; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  // box: 512 그림이 놓일 자리(캔버스 픽셀) [x, y, 크기]
  draw(h, out, [x, y, size]) {
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height, k = size / SIZE;
    gl.uniform4f(this.view, 2 * k / W, -2 * k / H, 2 * x / W - 1, 1 - 2 * y / H);
    gl.bindTexture(gl.TEXTURE_2D, h.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, h.uv); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, h.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out); gl.vertexAttribPointer(1, h.size, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, h.idx); gl.drawElements(gl.TRIANGLES, h.n, gl.UNSIGNED_SHORT, 0);
  }
  end() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
// 그림 한 장 → 그물에 입힐 판: 위는 떨어진 조각을 지운 그림, 아래 띠는 조각 · 감은 눈 · 그림자
let scratch;
export function atlasOf(img, mesh, rig, happy) {
  const c = scratch ||= document.createElement('canvas'); c.width = SIZE; c.height = ATLAS_H; const g = c.getContext('2d');
  g.drawImage(img, 0, 0, SIZE, SIZE);
  for (const s of mesh.islands) for (let i = 0, rows = s.cut ? s.cut.length / 2 : 1; i < rows; i++) { // cut: 몸에 바짝 붙은 조각은 8줄씩 딱 맞게 오린다
    const x = s.cut ? s.cut[i * 2] : 0, w = s.cut ? s.cut[i * 2 + 1] - x : s.w, y = i * 8, h = s.cut ? Math.min(8, s.h - y) : s.h; if (w <= 0) continue;
    g.drawImage(img, s.x + x, s.y + y, w, h, s.u + x, s.v + y, w, h); g.clearRect(s.x + x, s.y + y, w, h);
  }
  if (happy && mesh.eyes.length) mesh.eyes.forEach((e, i) => { // 웃는 그림의 감은 눈을 이 그림의 눈 자리에 맞춰(돌리고 · 크기 맞춰) 오린다
    const [p, q] = [rig.eyes[0], rig.eyes[1] || rig.eyes[0]], [a, b] = [rig.shut[0], rig.shut[1] || rig.shut[0]], two = rig.eyes.length > 1;
    const turn = two ? Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]) : 0, k = two ? Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]) : 1;
    g.save(); g.beginPath(); g.rect(e.u, e.v, e.w, e.h); g.clip(); g.translate(e.u + e.w / 2, e.v + e.h / 2);
    g.save(); g.rotate(turn); g.scale(k, k); g.drawImage(happy, -rig.shut[i][0], -rig.shut[i][1], SIZE, SIZE); g.restore();
    g.scale(e.w / 2, e.h / 2); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, '#000'); f.addColorStop(.74, '#000'); f.addColorStop(1, '#0000');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore();
  });
  g.save(); g.translate(480, ATLAS_H - 16); g.scale(30, 14); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, '#1b3c3255'); f.addColorStop(.55, '#1b3c3230'); f.addColorStop(1, '#1b3c3200'); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore();
  if (mesh.glowAt) { g.save(); g.translate(384, ATLAS_H - 48); g.scale(62, 46); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, '#fff3c0b0'); f.addColorStop(.45, '#ffefb458'); f.addColorStop(1, '#ffedb000'); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore(); }
  return c;
}
