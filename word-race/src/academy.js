// 학원 전체 명단 · 썸어스 포인트 · 게임 기록. Durable Object 하나(idFromName('academy')) + 내장 SQLite.
//   선생님: 비밀번호 로그인 → 반/학생 명단 관리, 포인트 수동 지급, 기록 보기, CSV
//   학생: 반 + 번호 + PIN(4자리, 처음 들어올 때 직접 정함) → 토큰
//   게임방(GameRoom): 학생 토큰 확인(/verify), 게임 끝나면 결과 기록 + 포인트 지급(/record)
import { DurableObject } from 'cloudflare:workers';

const TEACHER_TTL = 30 * 24 * 3600 * 1000;
const STUDENT_TTL = 365 * 24 * 3600 * 1000;
const PIN_FAIL_MAX = 5;
const PIN_LOCK_MS = 5 * 60 * 1000;

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
function randomId(n = 24) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of bytes) s += abc[b % abc.length];
  return s;
}
async function pbkdf2(pass, salt, iter = 100000) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: iter }, key, 256));
}
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const str = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
const int = (v, lo, hi, def = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const bad = (msg, status = 400) => json({ error: msg }, status);
const cleanNum = (v) => str(String(v ?? ''), 12).replace(/\s+/g, '');
const cleanAvatar = (a) => (a && typeof a === 'object' ? { animal: str(a.animal, 20) || 'bear', color: int(a.color, 0, 30, 0), acc: str(a.acc, 20) || 'none' } : null);

export class Academy extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.fails = new Map();   // studentId → {n, until}
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS classes (id TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER, archived INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY, class_id TEXT NOT NULL, num TEXT NOT NULL, name TEXT NOT NULL,
        pin_hash TEXT, pin_salt TEXT, avatar TEXT, points INTEGER DEFAULT 0, created INTEGER, active INTEGER DEFAULT 1);
      CREATE INDEX IF NOT EXISTS students_class ON students(class_id, num);
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, kind TEXT, sid TEXT, expires INTEGER);
      CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, at INTEGER, class_id TEXT, code TEXT, mode TEXT, title TEXT, players INTEGER, questions INTEGER, prizes TEXT);
      CREATE TABLE IF NOT EXISTS results (game_id TEXT, student_id TEXT, rank INTEGER, of INTEGER, score INTEGER, correct INTEGER, total INTEGER, team INTEGER, team_rank INTEGER, points INTEGER, PRIMARY KEY (game_id, student_id));
      CREATE INDEX IF NOT EXISTS results_student ON results(student_id);
      CREATE TABLE IF NOT EXISTS point_log (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id TEXT, delta INTEGER, reason TEXT, game_id TEXT, at INTEGER);
      CREATE INDEX IF NOT EXISTS point_student ON point_log(student_id);
    `);
  }

  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.rows(q, ...a)[0] || null; }
  kvGet(k) { return this.one('SELECT v FROM kv WHERE k = ?', k)?.v ?? null; }
  kvSet(k, v) { this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v); }

  session(token, kind) {
    if (typeof token !== 'string' || token.length < 20) return null;
    const s = this.one('SELECT * FROM sessions WHERE token = ? AND kind = ?', token, kind);
    if (!s) return null;
    if (s.expires < Date.now()) { this.sql.exec('DELETE FROM sessions WHERE token = ?', token); return null; }
    return s;
  }
  newSession(kind, sid) {
    const token = randomId(32);
    this.sql.exec('INSERT INTO sessions (token, kind, sid, expires) VALUES (?, ?, ?, ?)', token, kind, sid, Date.now() + (kind === 'teacher' ? TEACHER_TTL : STUDENT_TTL));
    return token;
  }

  pubStudent(s) {
    return { id: s.id, classId: s.class_id, num: s.num, name: s.name, points: s.points, hasPin: !!s.pin_hash, active: !!s.active, avatar: s.avatar ? JSON.parse(s.avatar) : null };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    let body = {};
    if (request.method === 'POST' || request.method === 'PATCH') { try { body = await request.json(); } catch { body = {}; } }
    const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    try {
      await this.applySeed();
      /* ---------- 내부: 게임방 ---------- */
      if (path === '/internal/verify') return this.verify(body);
      if (path === '/internal/record') return this.record(body);
      if (path === '/internal/teacher') return json({ ok: !!this.session(body.token, 'teacher') });

      /* ---------- 공개 ---------- */
      if (path === '/api/academy/classes') return json({ classes: this.rows('SELECT id, name FROM classes WHERE archived = 0 ORDER BY created') });
      if (path === '/api/student/check') return this.studentCheck(body);
      if (path === '/api/student/login') return this.studentLogin(body);
      if (path === '/api/student/me') return this.studentMe(auth);
      if (path === '/api/student/avatar') return this.studentAvatar(auth, body);
      if (path === '/api/teacher/status') return json({ hasPassword: !!this.kvGet('teacher_hash') });
      if (path === '/api/teacher/login') return this.teacherLogin(body);

      /* ---------- 선생님 ---------- */
      if (!path.startsWith('/api/teacher/')) return bad('not found', 404);
      if (!this.session(auth, 'teacher')) return bad('선생님 로그인이 필요해요', 401);
      if (path === '/api/teacher/state') return this.teacherState();
      if (path === '/api/teacher/password') return this.teacherPassword(body);
      if (path === '/api/teacher/class') return this.classEdit(request.method, body);
      if (path === '/api/teacher/students') return this.studentsBulk(body);
      if (path === '/api/teacher/import') return json({ ok: true, classes: this.importSections(body.text, body.reason) });
      if (path === '/api/teacher/student') return this.studentEdit(body);
      if (path === '/api/teacher/points') return this.pointsEdit(body);
      if (path === '/api/teacher/history') return this.history(url.searchParams.get('id'));
      if (path === '/api/teacher/games') return this.games(url.searchParams.get('classId'));
      if (path === '/api/teacher/game') return this.gameDetail(url.searchParams.get('id'));
      if (path === '/api/teacher/export') return this.exportCsv(url.searchParams.get('classId'));
      return bad('not found', 404);
    } catch (err) {
      console.error('academy error', err && err.stack || err);
      return bad('서버 오류가 났어요', 500);
    }
  }

  /* ================= 선생님 ================= */
  async teacherLogin(body) {
    const pass = str(body.password, 64);
    if (pass.length < 4) return bad('비밀번호는 4자 이상이에요');
    const stored = this.kvGet('teacher_hash');
    if (!stored) {
      // 처음: 이 비밀번호로 정한다
      const salt = randomId(16);
      this.kvSet('teacher_salt', salt);
      this.kvSet('teacher_hash', await pbkdf2(pass, salt));
      return json({ token: this.newSession('teacher', 'teacher'), created: true });
    }
    const fail = this.fails.get('teacher');
    if (fail && fail.until > Date.now()) return bad('잠시 후 다시 해 주세요', 429);
    if (await pbkdf2(pass, this.kvGet('teacher_salt')) !== stored) {
      const n = (fail?.n || 0) + 1;
      this.fails.set('teacher', { n, until: n >= 8 ? Date.now() + PIN_LOCK_MS : 0 });
      return bad('비밀번호가 맞지 않아요', 401);
    }
    this.fails.delete('teacher');
    return json({ token: this.newSession('teacher', 'teacher') });
  }

  async teacherPassword(body) {
    const pass = str(body.password, 64);
    if (pass.length < 4) return bad('비밀번호는 4자 이상이에요');
    const salt = randomId(16);
    this.kvSet('teacher_salt', salt);
    this.kvSet('teacher_hash', await pbkdf2(pass, salt));
    this.sql.exec("DELETE FROM sessions WHERE kind = 'teacher'");
    return json({ ok: true, token: this.newSession('teacher', 'teacher') });
  }

  teacherState() {
    const classes = this.rows('SELECT id, name, created FROM classes WHERE archived = 0 ORDER BY created');
    const students = this.rows('SELECT * FROM students WHERE active = 1 ORDER BY class_id, CAST(num AS INTEGER), num').map((s) => this.pubStudent(s));
    // 학생별 최근 등수 3개
    const recent = this.rows(`SELECT r.student_id, r.rank, r.of, g.at FROM results r JOIN games g ON g.id = r.game_id ORDER BY g.at DESC LIMIT 3000`);
    const byS = new Map();
    for (const r of recent) { const a = byS.get(r.student_id) || []; if (a.length < 3) a.push({ rank: r.rank, of: r.of, at: r.at }); byS.set(r.student_id, a); }
    for (const s of students) { s.recent = byS.get(s.id) || []; s.games = this.one('SELECT COUNT(*) AS n FROM results WHERE student_id = ?', s.id).n; }
    return json({ classes, students });
  }

  classEdit(method, body) {
    if (method === 'POST' && !body.id) {
      const name = str(body.name, 30);
      if (!name) return bad('반 이름을 써 주세요');
      const id = 'c' + randomId(10);
      this.sql.exec('INSERT INTO classes (id, name, created) VALUES (?, ?, ?)', id, name, Date.now());
      return json({ ok: true, id });
    }
    const c = this.one('SELECT * FROM classes WHERE id = ?', str(body.id, 40));
    if (!c) return bad('반을 찾을 수 없어요', 404);
    if (body.archive) { this.sql.exec('UPDATE classes SET archived = 1 WHERE id = ?', c.id); return json({ ok: true }); }
    const name = str(body.name, 30);
    if (name) this.sql.exec('UPDATE classes SET name = ? WHERE id = ?', name, c.id);
    return json({ ok: true });
  }

  // "1 김민준" 한 줄에 한 명. 같은 번호면 이름만 바꾼다
  studentsBulk(body) {
    const c = this.one('SELECT * FROM classes WHERE id = ? AND archived = 0', str(body.classId, 40));
    if (!c) return bad('반을 찾을 수 없어요', 404);
    return json({ ok: true, ...this.bulkLines(c, body.lines, body.reason) });
  }

  bulkLines(c, text, reasonIn) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 200);
    let added = 0, updated = 0;
    const errors = [];
    let pointsSet = 0;
    for (const line of lines) {
      // 번호 이름 [포인트]  — 포인트가 있으면 그 값으로 맞춘다 (엑셀 포인트 옮기기)
      const m = line.match(/^(\S+)[\s,\t]+(.+?)(?:[\s,\t]+(-?\d{1,7})\s*P?)?$/i);
      if (!m) { errors.push(line); continue; }
      const num = cleanNum(m[1]), name = str(m[2].replace(/[,\t]/g, ' '), 12);
      if (!num || !name) { errors.push(line); continue; }
      let ex = this.one('SELECT * FROM students WHERE class_id = ? AND num = ?', c.id, num);
      if (ex) { this.sql.exec('UPDATE students SET name = ?, active = 1 WHERE id = ?', name, ex.id); updated++; }
      else {
        const id = 's' + randomId(15);
        this.sql.exec('INSERT INTO students (id, class_id, num, name, created) VALUES (?, ?, ?, ?, ?)', id, c.id, num, name, Date.now());
        ex = { id, points: 0 }; added++;
      }
      if (m[3] != null) {
        const target = int(m[3], -1000000, 10000000, 0), delta = target - (ex.points || 0);
        if (delta) {
          this.sql.exec('UPDATE students SET points = ? WHERE id = ?', target, ex.id);
          this.sql.exec('INSERT INTO point_log (student_id, delta, reason, game_id, at) VALUES (?, ?, ?, NULL, ?)', ex.id, delta, str(reasonIn, 40) || '기존 포인트 옮기기', Date.now());
          pointsSet++;
        }
      }
    }
    return { added, updated, pointsSet, errors };
  }

  // [반이름] 줄 아래에 "번호 이름 포인트" — 반이 없으면 만든다
  importSections(text, reason) {
    let cls = null, buf = [];
    const out = [];
    const flush = () => { if (cls && buf.length) out.push({ cls: cls.name, ...this.bulkLines(cls, buf.join('\n'), reason) }); buf = []; };
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const h = line.match(/^\[(.+)\]$/);
      if (h) {
        flush();
        const name = str(h[1], 30);
        cls = this.one('SELECT * FROM classes WHERE name = ? AND archived = 0', name);
        if (!cls) {
          const id = 'c' + randomId(10);
          this.sql.exec('INSERT INTO classes (id, name, created) VALUES (?, ?, ?)', id, name, Date.now() + out.length);
          cls = { id, name };
        }
        continue;
      }
      buf.push(line);
    }
    flush();
    return out;
  }

  // Cloudflare 비밀값 SEED_ROSTER (공개 저장소에 명단을 올리지 않으려고) — 내용이 바뀌었을 때 한 번만 넣는다
  async applySeed() {
    if (this.seedChecked) return;
    this.seedChecked = true;
    const seed = this.env && this.env.SEED_ROSTER;
    if (!seed) return;
    const h = await sha(seed);
    if (this.kvGet('seed_hash') === h) return;
    const res = this.importSections(seed, '기존 포인트 옮기기');
    this.kvSet('seed_hash', h);
    console.log('seed roster applied', JSON.stringify(res.map((r) => ({ cls: r.cls, added: r.added, pointsSet: r.pointsSet }))));
  }

  studentEdit(body) {
    const s = this.one('SELECT * FROM students WHERE id = ?', str(body.id, 40));
    if (!s) return bad('학생을 찾을 수 없어요', 404);
    if (body.remove) { this.sql.exec('UPDATE students SET active = 0 WHERE id = ?', s.id); this.sql.exec("DELETE FROM sessions WHERE kind = 'student' AND sid = ?", s.id); return json({ ok: true }); }
    if (body.resetPin) { this.sql.exec('UPDATE students SET pin_hash = NULL, pin_salt = NULL WHERE id = ?', s.id); this.sql.exec("DELETE FROM sessions WHERE kind = 'student' AND sid = ?", s.id); this.fails.delete(s.id); }
    const name = str(body.name, 12);
    if (name) this.sql.exec('UPDATE students SET name = ? WHERE id = ?', name, s.id);
    const num = body.num != null ? cleanNum(body.num) : '';
    if (num && num !== s.num) {
      if (this.one('SELECT id FROM students WHERE class_id = ? AND num = ? AND id != ?', s.class_id, num, s.id)) return bad('이미 있는 번호예요');
      this.sql.exec('UPDATE students SET num = ? WHERE id = ?', num, s.id);
    }
    return json({ ok: true });
  }

  pointsEdit(body) {
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, 300) : [body.id];
    const delta = int(body.delta, -100000, 100000, 0);
    if (!delta) return bad('포인트를 써 주세요');
    const reason = str(body.reason, 40) || (delta > 0 ? '선생님 지급' : '선생님 차감');
    const now = Date.now();
    let n = 0;
    for (const id of ids) {
      const s = this.one('SELECT id FROM students WHERE id = ?', str(id, 40));
      if (!s) continue;
      this.sql.exec('UPDATE students SET points = points + ? WHERE id = ?', delta, s.id);
      this.sql.exec('INSERT INTO point_log (student_id, delta, reason, game_id, at) VALUES (?, ?, ?, NULL, ?)', s.id, delta, reason, now);
      n++;
    }
    return json({ ok: true, n });
  }

  historyOf(id) {
    const games = this.rows(`SELECT g.id, g.at, g.title, g.mode, r.rank, r.of, r.score, r.correct, r.total, r.team, r.team_rank, r.points
      FROM results r JOIN games g ON g.id = r.game_id WHERE r.student_id = ? ORDER BY g.at DESC LIMIT 60`, id);
    const log = this.rows('SELECT delta, reason, at FROM point_log WHERE student_id = ? ORDER BY at DESC, id DESC LIMIT 60', id);
    return { games, log };
  }

  history(id) {
    const s = this.one('SELECT * FROM students WHERE id = ?', str(id, 40));
    if (!s) return bad('학생을 찾을 수 없어요', 404);
    return json({ student: this.pubStudent(s), ...this.historyOf(s.id) });
  }

  games(classId) {
    const list = classId
      ? this.rows('SELECT * FROM games WHERE class_id = ? ORDER BY at DESC LIMIT 50', str(classId, 40))
      : this.rows('SELECT * FROM games ORDER BY at DESC LIMIT 50');
    return json({ games: list.map((g) => ({ ...g, prizes: g.prizes ? JSON.parse(g.prizes) : null })) });
  }

  gameDetail(id) {
    const g = this.one('SELECT * FROM games WHERE id = ?', str(id, 60));
    if (!g) return bad('기록이 없어요', 404);
    const rows = this.rows('SELECT r.*, s.name, s.num FROM results r LEFT JOIN students s ON s.id = r.student_id WHERE r.game_id = ? ORDER BY r.rank', g.id);
    return json({ game: { ...g, prizes: g.prizes ? JSON.parse(g.prizes) : null }, results: rows });
  }

  exportCsv(classId) {
    const cls = new Map(this.rows('SELECT id, name FROM classes').map((c) => [c.id, c.name]));
    const list = this.rows('SELECT * FROM students WHERE active = 1' + (classId ? ' AND class_id = ?' : '') + ' ORDER BY class_id, CAST(num AS INTEGER), num', ...(classId ? [str(classId, 40)] : []));
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['반', '번호', '이름', '썸어스 포인트', '참가 게임 수', '평균 등수'].map(esc).join(',')];
    for (const s of list) {
      const st = this.one('SELECT COUNT(*) AS n, AVG(rank) AS avg FROM results WHERE student_id = ?', s.id);
      lines.push([cls.get(s.class_id) || '', s.num, s.name, s.points, st.n, st.avg ? st.avg.toFixed(1) : ''].map(esc).join(','));
    }
    return new Response('﻿' + lines.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="sumus-points.csv"` } });
  }

  /* ================= 학생 ================= */
  findStudent(body) {
    const classId = str(body.classId, 40), num = cleanNum(body.num);
    if (!classId || !num) return null;
    return this.one('SELECT * FROM students WHERE class_id = ? AND num = ? AND active = 1', classId, num);
  }

  studentCheck(body) {
    const s = this.findStudent(body);
    if (!s) return json({ exists: false });
    return json({ exists: true, name: s.name, hasPin: !!s.pin_hash });
  }

  async studentLogin(body) {
    const s = this.findStudent(body);
    if (!s) return bad('번호를 찾을 수 없어요. 선생님께 물어보세요', 404);
    const pin = String(body.pin ?? '');
    if (!/^\d{4}$/.test(pin)) return bad('비밀번호는 숫자 4자리예요');
    const f = this.fails.get(s.id);
    if (f && f.until > Date.now()) return bad(`비밀번호를 여러 번 틀렸어요. ${Math.ceil((f.until - Date.now()) / 60000)}분 뒤에 다시 해 주세요`, 429);
    let first = false;
    if (!s.pin_hash) {
      const salt = randomId(12);
      this.sql.exec('UPDATE students SET pin_hash = ?, pin_salt = ? WHERE id = ?', await sha(salt + ':' + pin), salt, s.id);
      first = true;
    } else if (await sha(s.pin_salt + ':' + pin) !== s.pin_hash) {
      const n = (f?.n || 0) + 1;
      this.fails.set(s.id, { n, until: n >= PIN_FAIL_MAX ? Date.now() + PIN_LOCK_MS : 0 });
      return bad(n >= PIN_FAIL_MAX ? '비밀번호를 여러 번 틀렸어요. 5분 뒤에 다시 해 주세요' : `비밀번호가 맞지 않아요 (${n}/${PIN_FAIL_MAX})`, 401);
    }
    this.fails.delete(s.id);
    const fresh = this.one('SELECT * FROM students WHERE id = ?', s.id);
    return json({ token: this.newSession('student', s.id), first, student: this.pubStudent(fresh) });
  }

  studentOf(token) {
    const ses = this.session(token, 'student');
    if (!ses) return null;
    return this.one('SELECT * FROM students WHERE id = ? AND active = 1', ses.sid);
  }

  studentMe(token) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    const cls = this.one('SELECT name FROM classes WHERE id = ?', s.class_id);
    const rankInClass = this.one('SELECT COUNT(*) + 1 AS r FROM students WHERE class_id = ? AND active = 1 AND points > ?', s.class_id, s.points).r;
    return json({ student: { ...this.pubStudent(s), className: cls?.name || '', pointRank: rankInClass }, ...this.historyOf(s.id) });
  }

  studentAvatar(token, body) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    const a = cleanAvatar(body.avatar);
    if (a) this.sql.exec('UPDATE students SET avatar = ? WHERE id = ?', JSON.stringify(a), s.id);
    return json({ ok: true });
  }

  /* ================= 게임방 ================= */
  verify(body) {
    const s = this.studentOf(body.token);
    if (!s) return json({ ok: false, error: '다시 로그인해 주세요' });
    if (body.classId && s.class_id !== body.classId) return json({ ok: false, error: '이 방은 다른 반 방이에요' });
    return json({ ok: true, student: this.pubStudent(s) });
  }

  // 게임 결과 기록 + 포인트 지급 (같은 gameId 는 한 번만)
  record(body) {
    if (!this.session(body.teacherToken, 'teacher')) return json({ ok: false, error: '선생님 로그인이 풀려서 포인트를 못 줬어요' });
    const gameId = str(body.gameId, 60);
    if (!gameId) return json({ ok: false, error: 'no game id' });
    if (this.one('SELECT id FROM games WHERE id = ?', gameId)) return json({ ok: true, duplicate: true, awards: [] });
    const prizes = body.prizes || {};
    const results = Array.isArray(body.results) ? body.results.slice(0, 100) : [];
    const now = Date.now();
    const title = str(body.title, 80);
    this.sql.exec('INSERT INTO games (id, at, class_id, code, mode, title, players, questions, prizes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      gameId, now, str(body.classId, 40), str(body.code, 8), str(body.mode, 8), title, int(body.players, 0, 999), int(body.questions, 0, 999), JSON.stringify(prizes));
    const awards = [];
    for (const r of results) {
      const s = this.one('SELECT id, points FROM students WHERE id = ?', str(r.studentId, 40));
      if (!s) continue;
      const pts = int(r.points, 0, 100000, 0);
      this.sql.exec('INSERT OR IGNORE INTO results (game_id, student_id, rank, of, score, correct, total, team, team_rank, points) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        gameId, s.id, int(r.rank, 1, 999, 1), int(r.of, 1, 999, 1), int(r.score, 0, 1e7, 0), int(r.correct, 0, 999, 0), int(r.total, 0, 999, 0),
        r.team == null ? null : int(r.team, 0, 3, 0), r.teamRank == null ? null : int(r.teamRank, 1, 4, 1), pts);
      if (pts) {
        this.sql.exec('UPDATE students SET points = points + ? WHERE id = ?', pts, s.id);
        this.sql.exec('INSERT INTO point_log (student_id, delta, reason, game_id, at) VALUES (?, ?, ?, ?, ?)', s.id, pts, str(r.reason, 40) || '워드 레이스', gameId, now);
      }
      awards.push({ studentId: s.id, points: pts, total: s.points + pts });
    }
    return json({ ok: true, awards });
  }
}
