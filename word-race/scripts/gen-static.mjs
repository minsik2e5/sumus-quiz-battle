// public/ 의 정적 파일을 Worker 번들 안에 넣는다 (assets 업로드 없이 배포하기 위함).
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = new URL('../public/', import.meta.url).pathname;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml' };
const out = {};
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name), rel = '/' + relative(root, p);
    if (rel.startsWith('/lab') || name.startsWith('.')) continue;
    if (statSync(p).isDirectory()) { walk(p); continue; }
    const ext = name.split('.').pop();
    if (!TYPES[ext]) continue;
    out[rel] = { type: TYPES[ext], body: readFileSync(p, 'utf8') };
  }
})(root);
const target = new URL('../src/static.gen.js', import.meta.url);
const text = '// 자동 생성 파일 (scripts/gen-static.mjs). 직접 고치지 마세요.\nexport const STATIC = ' + JSON.stringify(out) + ';\n';
// 내용이 같으면 쓰지 않는다 (wrangler dev 가 무한 재빌드하지 않도록)
if (!existsSync(target) || readFileSync(target, 'utf8') !== text) writeFileSync(target, text);
console.log('static files:', Object.keys(out).length);
