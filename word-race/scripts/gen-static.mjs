// public/ 의 정적 파일을 Worker 번들 안에 넣는다 (assets 업로드 없이 배포하기 위함).
// 글자 파일은 { type, body: 문자열 }, 소리 같은 바이너리 파일은 { type, body: base64 문자열, bin: true }.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml' };
const BIN_TYPES = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', woff2: 'font/woff2', webp: 'image/webp', png: 'image/png' };
const out = {};
let binBytes = 0;
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name), rel = '/' + relative(root, p).split('\\').join('/');
    if (rel.startsWith('/lab') || name.startsWith('.')) continue;
    if (statSync(p).isDirectory()) { walk(p); continue; }
    const ext = name.split('.').pop().toLowerCase();
    if (TYPES[ext]) out[rel] = { type: TYPES[ext], body: readFileSync(p, 'utf8') };
    else if (BIN_TYPES[ext]) {
      const buf = readFileSync(p); binBytes += buf.length;
      out[rel] = { type: BIN_TYPES[ext], body: buf.toString('base64'), bin: true };
    }
  }
})(root);
const target = new URL('../src/static.gen.js', import.meta.url);
const text = '// 자동 생성 파일 (scripts/gen-static.mjs). 직접 고치지 마세요.\nexport const STATIC = ' + JSON.stringify(out) + ';\n';
// 내용이 같으면 쓰지 않는다 (wrangler dev 가 무한 재빌드하지 않도록)
if (!existsSync(target) || readFileSync(target, 'utf8') !== text) writeFileSync(target, text);
console.log('static files:', Object.keys(out).length, `(binary ${Object.values(out).filter(f => f.bin).length}, ${(binBytes / 1024).toFixed(0)} KB)`, `bundle ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`);
