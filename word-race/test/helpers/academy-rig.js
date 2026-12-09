// Academy(Durable Object) 를 노드에서 그대로 돌리기 위한 가짜 환경.
//  - 'cloudflare:workers' 는 빈 DurableObject 껍데기로 바꿔치기 (module.register 로더)
//  - ctx.storage.sql 은 node:sqlite(메모리 DB) 로 흉내냄. node 22.5+ 에 들어 있어서 따로 설치할 게 없다
import { register } from 'node:module';

const stub = 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }';
register('data:text/javascript,' + encodeURIComponent(`
  export async function resolve(spec, ctx, next) {
    if (spec === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(stub)}), shortCircuit: true };
    return next(spec, ctx);
  }`));

export let hasSqlite = true;
let DatabaseSync;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { hasSqlite = false; }

function makeSql(db) {
  return {
    exec(q, ...args) {
      const head = q.trim().slice(0, 8).toUpperCase();
      const reads = head.startsWith('SELECT') || head.startsWith('PRAGMA') || head.startsWith('WITH');
      let rows = [], cols = [];
      if (reads || args.length) {
        const st = db.prepare(q);
        if (reads) { cols = st.columns().map((c) => c.name); rows = st.all(...args); } else st.run(...args);
      } else db.exec(q);
      return { columnNames: cols, toArray: () => rows, raw: () => rows.map((r) => cols.map((c) => r[c])), one: () => rows[0] };
    },
  };
}

export function fakeCtx(db = new DatabaseSync(':memory:')) {
  return {
    db,
    storage: {
      sql: makeSql(db),
      transactionSync(fn) {
        db.exec('BEGIN');
        try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
      },
    },
  };
}

export async function newAcademy(db) {
  const { Academy } = await import('../../src/academy.js');
  const ctx = fakeCtx(db);
  const a = new Academy(ctx, {});
  const call = async (path, body, token) => {
    const res = await a.fetch(new Request('https://x.test' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, ...(typeof data === 'object' ? data : { text: data }) };
  };
  return { a, ctx, call };
}
