// 학원 전체 명단 · 썸어스 포인트 · 게임 기록. Durable Object 하나(idFromName('academy')) + 내장 SQLite.
//   선생님: 비밀번호 로그인 → 반/학생 명단 관리, 포인트 수동 지급, 기록 보기, CSV
//   학생: 반 + 번호 + PIN(4자리, 처음 들어올 때 직접 정함) → 토큰
//   게임방(GameRoom): 학생 토큰 확인(/verify), 게임 끝나면 결과 기록 + 포인트 지급(/record)
import { DurableObject } from 'cloudflare:workers';
import { normAvatar, unlockedFrom, cleanRules, cleanFree, ruleLabel, DEFAULT_RULES, FREE_ITEMS, ALL_ITEMS } from '../public/shared/catalog.js';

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
const parse = (t, def = null) => { if (!t) return def; try { return JSON.parse(t); } catch { return def; } };
const SET_MAX = 30;              // 저장해 두는 게임 설정 개수
const SET_BYTES = 20000;         // 게임 설정 하나 크기 (JSON)
const STAT_KEYS = ['games', 'wins', 'top3', 'streak', 'days', 'correct'];
// 2차 확장(눈·입·무늬·등·신발·펫·이름표·칭호·세리머니) 전에 있던 아이템. item_known 없이 저장된 규칙은 이것만 알던 것으로 본다
const LEGACY_ITEMS = ALL_ITEMS.filter((k) => ['hat', 'face', 'outfit', 'hand', 'fx'].includes(k.split(':')[0]));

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
      CREATE TABLE IF NOT EXISTS reward_tiers (id TEXT PRIMARY KEY, points INTEGER, name TEXT, max_won INTEGER, note TEXT, sort INTEGER, active INTEGER DEFAULT 1);
      CREATE TABLE IF NOT EXISTS reward_requests (
        id TEXT PRIMARY KEY, student_id TEXT, tier_id TEXT, tier_points INTEGER, tier_name TEXT, max_won INTEGER, text TEXT, won INTEGER,
        status TEXT, deducted INTEGER, reason TEXT, created INTEGER, decided INTEGER, delivered INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS reward_student ON reward_requests(student_id, status);
    `);
    try { this.sql.exec('ALTER TABLE reward_tiers ADD COLUMN deleted INTEGER DEFAULT 0'); } catch { /* 이미 있음 */ }
    try { this.sql.exec('ALTER TABLE results ADD COLUMN best_streak INTEGER DEFAULT 0'); } catch { /* 이미 있음 */ }
    try { this.sql.exec('ALTER TABLE students ADD COLUMN seen_items TEXT'); } catch { /* 이미 있음 */ }
    this.sql.exec('CREATE TABLE IF NOT EXISTS game_sets (id TEXT PRIMARY KEY, name TEXT, config TEXT, saved INTEGER)');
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

  pubStudent(s, unlocked = null) {
    return { id: s.id, classId: s.class_id, num: s.num, name: s.name, points: s.points, hasPin: !!s.pin_hash, active: !!s.active, avatar: this.avatarOf(s.avatar, unlocked) };
  }
  // 저장된 캐릭터(예전 v1 포함) → v2. 저장한 적 없으면 null. unlocked(Set) 를 주면 잠긴 아이템은 'none'
  avatarOf(text, unlocked = null) { const a = parse(text); return a && typeof a === 'object' ? normAvatar(a, unlocked) : null; }

  /* ---------- 캐릭터 아이템: 기록 → 잠금 해제 ---------- */
  // 선생님이 저장한 규칙/무료 목록 + 저장할 때 알던 아이템 목록(item_known).
  // 저장 뒤에 새로 생긴 아이템(known 에 없음)은 기본값(DEFAULT_RULES / FREE_ITEMS)을 따른다.
  // item_known 이 없는 예전 저장분은 1차 아이템(2차 확장 전 43개)만 알던 것으로 본다.
  itemRules() {
    const rawR = parse(this.kvGet('item_rules')), rawF = parse(this.kvGet('item_free')), kn = parse(this.kvGet('item_known'));
    const known = new Set(Array.isArray(kn) ? kn : LEGACY_ITEMS);
    const free = Array.isArray(rawF) ? cleanFree(rawF) : cleanFree(FREE_ITEMS);
    const rules = Array.isArray(rawR) ? cleanRules(rawR) : cleanRules(DEFAULT_RULES);
    if (Array.isArray(rawF)) for (const k of FREE_ITEMS) if (!known.has(k) && !free.includes(k) && !rules.some((r) => r.item === k)) free.push(k);
    if (Array.isArray(rawR)) for (const r of cleanRules(DEFAULT_RULES)) if (!known.has(r.item) && !free.includes(r.item) && !rules.some((x) => x.item === r.item)) rules.push(r);
    return { rules, free };
  }
  // 학생 기록 (results + games 에서 계산). wins/top3 는 0점이면 세지 않는다 (등수 포인트와 같은 규칙)
  statsOf(sid) {
    const r = this.one(`SELECT COUNT(*) AS games,
        COALESCE(SUM(CASE WHEN r.rank = 1 AND r.score > 0 THEN 1 ELSE 0 END), 0) AS wins,
        COALESCE(SUM(CASE WHEN r.rank <= 3 AND r.score > 0 THEN 1 ELSE 0 END), 0) AS top3,
        COALESCE(MAX(r.best_streak), 0) AS streak,
        COUNT(DISTINCT date((g.at + 32400000) / 1000, 'unixepoch')) AS days,
        COALESCE(SUM(r.correct), 0) AS correct
      FROM results r LEFT JOIN games g ON g.id = r.game_id WHERE r.student_id = ?`, sid) || {};
    return Object.fromEntries(STAT_KEYS.map((k) => [k, Number(r[k]) || 0]));
  }
  unlockedOf(sid, rules = this.itemRules()) { return unlockedFrom(this.statsOf(sid), rules.rules, rules.free); }
  withLabels(rules) { return rules.map((r) => ({ ...r, label: ruleLabel(r) })); }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    let body = {};
    if (request.method === 'POST' || request.method === 'PATCH') { try { body = await request.json(); } catch { body = {}; } }
    const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    try {
      await this.applySeed();
      await this.applyTeacherReset();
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
      if (path === '/api/student/avatar-state') return this.studentAvatarState(auth);
      if (path === '/api/student/rewards') return this.studentRewards(auth);
      if (path === '/api/student/reward') return this.studentRewardRequest(auth, body);
      if (path === '/api/student/reward/cancel') return this.studentRewardCancel(auth, body);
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
      if (path === '/api/teacher/rewards') return this.teacherRewards();
      if (path === '/api/teacher/reward/decide') return this.rewardDecide(body);
      if (path === '/api/teacher/reward/deliver') return this.rewardDeliver(body);
      if (path === '/api/teacher/tiers') return this.saveTiers(body);
      if (path === '/api/teacher/item-rules') return request.method === 'POST' ? this.saveItemRules(body) : json(this.itemRulesOut());
      if (path === '/api/teacher/sets') return request.method === 'POST' ? this.saveSet(body) : json({ sets: this.sets() });
      if (path === '/api/teacher/sets/delete') return this.deleteSet(body);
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
    for (const s of students) { s.recent = byS.get(s.id) || []; s.stats = this.statsOf(s.id); s.games = s.stats.games; }
    return json({ classes, students, pendingRewards: this.one("SELECT COUNT(*) AS n FROM reward_requests WHERE status = 'pending'").n });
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

  // "1 홍길동" 한 줄에 한 명. 같은 번호면 이름만 바꾼다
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
  // 선생님 비밀번호를 잊었을 때: 시크릿 TEACHER_RESET 에 새 값(아무 글자)을 넣으면 한 번만 비밀번호를 지운다.
  // 그다음 처음 로그인하는 비밀번호가 새 비밀번호가 된다. 같은 값으로는 다시 지우지 않는다.
  async applyTeacherReset() {
    if (this.resetChecked) return;
    this.resetChecked = true;
    const v = this.env && this.env.TEACHER_RESET;
    if (!v) return;
    const h = await sha('reset:' + v);
    if (this.kvGet('teacher_reset_hash') === h) return;
    this.sql.exec("DELETE FROM kv WHERE k IN ('teacher_hash', 'teacher_salt')");
    this.sql.exec("DELETE FROM sessions WHERE kind = 'teacher'");
    this.fails.delete('teacher');
    this.kvSet('teacher_reset_hash', h);
  }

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

  /* ================= 보상 교환 ================= */
  tiers(all = false) {
    if (!this.one('SELECT id FROM reward_tiers LIMIT 1')) {
      // 기본 보상표 (선생님이 /teacher 에서 바꿀 수 있음)
      const base = [[300, '귀여운 키링, 작은 인형', 0, ''], [500, '먹고 싶은 음식', 7000, ''], [1000, '마라탕, 엽떡', 15000, ''], [1500, '사고 싶은 옷, 올리브영', 25000, ''], [15000, '샤넬백', 0, '']];
      base.forEach(([pts, name, won, note], i) => this.sql.exec('INSERT INTO reward_tiers (id, points, name, max_won, note, sort, active) VALUES (?, ?, ?, ?, ?, ?, 1)', 't' + randomId(8), pts, name, won, note, i));
    }
    return this.rows(`SELECT id, points, name, max_won AS maxWon, note, active FROM reward_tiers WHERE COALESCE(deleted, 0) = 0 ${all ? '' : 'AND active = 1'} ORDER BY points, sort`);
  }
  reserved(sid) { return this.one("SELECT COALESCE(SUM(tier_points), 0) AS n FROM reward_requests WHERE student_id = ? AND status = 'pending'", sid).n; }
  pubRequest(r) {
    return { id: r.id, tierId: r.tier_id, tierPoints: r.tier_points, tierName: r.tier_name, maxWon: r.max_won, text: r.text, won: r.won, status: r.status, deducted: r.deducted, reason: r.reason, created: r.created, decided: r.decided, delivered: !!r.delivered };
  }

  studentRewards(token) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    const reserved = this.reserved(s.id);
    const requests = this.rows('SELECT * FROM reward_requests WHERE student_id = ? ORDER BY created DESC LIMIT 30', s.id).map((r) => this.pubRequest(r));
    return json({ points: s.points, reserved, available: s.points - reserved, tiers: this.tiers(), requests });
  }

  studentRewardRequest(token, body) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    if (this.one("SELECT id FROM reward_requests WHERE student_id = ? AND status = 'pending'", s.id)) return bad('이미 확인을 기다리는 신청이 있어요');
    const t = this.one('SELECT * FROM reward_tiers WHERE id = ? AND active = 1', str(body.tierId, 40));
    if (!t) return bad('보상을 다시 골라 주세요', 404);
    const text = str(body.text, 80);
    if (!text) return bad('원하는 것을 써 주세요');
    const won = int(body.won, 0, 10000000, 0);
    if (t.max_won && won > t.max_won) return bad(`이 단계는 ${t.max_won.toLocaleString('ko-KR')}원까지예요`);
    if (s.points - this.reserved(s.id) < t.points) return bad('포인트가 모자라요');
    const id = 'r' + randomId(12);
    this.sql.exec("INSERT INTO reward_requests (id, student_id, tier_id, tier_points, tier_name, max_won, text, won, status, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)",
      id, s.id, t.id, t.points, t.name, t.max_won, text, won, Date.now());
    return json({ ok: true, id });
  }

  studentRewardCancel(token, body) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    const r = this.one("SELECT * FROM reward_requests WHERE id = ? AND student_id = ? AND status = 'pending'", str(body.id, 40), s.id);
    if (!r) return bad('취소할 신청이 없어요', 404);
    this.sql.exec("UPDATE reward_requests SET status = 'cancelled', decided = ? WHERE id = ?", Date.now(), r.id);
    return json({ ok: true });
  }

  teacherRewards() {
    const cls = new Map(this.rows('SELECT id, name FROM classes').map((c) => [c.id, c.name]));
    const rows = this.rows(`SELECT r.*, s.name AS sname, s.num AS snum, s.class_id AS scls, s.points AS spoints, s.avatar AS savatar FROM reward_requests r LEFT JOIN students s ON s.id = r.student_id
      ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created DESC LIMIT 200`);
    const requests = rows.map((r) => ({ ...this.pubRequest(r), student: { id: r.student_id, name: r.sname, num: r.snum, className: cls.get(r.scls) || '', points: r.spoints, avatar: this.avatarOf(r.savatar) } }));
    return json({ tiers: this.tiers(true), requests, pending: requests.filter((r) => r.status === 'pending').length });
  }

  rewardDecide(body) {
    const r = this.one("SELECT * FROM reward_requests WHERE id = ? AND status = 'pending'", str(body.id, 40));
    if (!r) return bad('이미 처리된 신청이에요', 404);
    const now = Date.now();
    if (body.action === 'reject') {
      this.sql.exec("UPDATE reward_requests SET status = 'rejected', reason = ?, decided = ? WHERE id = ?", str(body.reason, 80), now, r.id);
      return json({ ok: true });
    }
    if (body.action !== 'approve') return bad('잘못된 요청이에요');
    const s = this.one('SELECT * FROM students WHERE id = ?', r.student_id);
    if (!s) return bad('학생을 찾을 수 없어요', 404);
    const pts = body.points == null ? r.tier_points : int(body.points, 0, 1000000, r.tier_points);
    if (s.points < pts) return bad(`포인트가 모자라요 (지금 ${s.points}P)`);
    this.sql.exec('UPDATE students SET points = points - ? WHERE id = ?', pts, s.id);
    this.sql.exec('INSERT INTO point_log (student_id, delta, reason, game_id, at) VALUES (?, ?, ?, NULL, ?)', s.id, -pts, str(`보상: ${r.text}`, 40), now);
    this.sql.exec("UPDATE reward_requests SET status = 'approved', deducted = ?, reason = ?, decided = ? WHERE id = ?", pts, str(body.reason, 80), now, r.id);
    return json({ ok: true, points: s.points - pts });
  }

  rewardDeliver(body) {
    const r = this.one("SELECT id FROM reward_requests WHERE id = ? AND status = 'approved'", str(body.id, 40));
    if (!r) return bad('승인된 신청만 표시할 수 있어요', 404);
    this.sql.exec('UPDATE reward_requests SET delivered = ? WHERE id = ?', body.delivered === false ? 0 : 1, r.id);
    return json({ ok: true });
  }

  // 보상표 통째로 저장: [{id?, points, name, maxWon, note, active}]
  saveTiers(body) {
    const list = Array.isArray(body.tiers) ? body.tiers.slice(0, 30) : null;
    if (!list) return bad('보상표가 비었어요');
    this.tiers(true); // 기본값이 없으면 먼저 만든다
    const keep = new Set();
    list.forEach((t, i) => {
      const name = str(t.name, 40), pts = int(t.points, 1, 1000000, 0);
      if (!name || !pts) return;
      const id = t.id && this.one('SELECT id FROM reward_tiers WHERE id = ?', str(t.id, 40)) ? str(t.id, 40) : 't' + randomId(8);
      if (this.one('SELECT id FROM reward_tiers WHERE id = ?', id)) {
        this.sql.exec('UPDATE reward_tiers SET points = ?, name = ?, max_won = ?, note = ?, sort = ?, active = ? WHERE id = ?', pts, name, int(t.maxWon, 0, 100000000, 0), str(t.note, 80), i, t.active === false ? 0 : 1, id);
      } else {
        this.sql.exec('INSERT INTO reward_tiers (id, points, name, max_won, note, sort, active) VALUES (?, ?, ?, ?, ?, ?, ?)', id, pts, name, int(t.maxWon, 0, 100000000, 0), str(t.note, 80), i, t.active === false ? 0 : 1);
      }
      keep.add(id);
    });
    // 목록에서 빠진 단계는 숨김 (기록 보존)
    for (const t of this.rows('SELECT id FROM reward_tiers')) if (!keep.has(t.id)) this.sql.exec('UPDATE reward_tiers SET active = 0, deleted = 1 WHERE id = ?', t.id);
    return json({ ok: true, tiers: this.tiers(true) });
  }

  studentMe(token) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    const cls = this.one('SELECT name FROM classes WHERE id = ?', s.class_id);
    const rankInClass = this.one('SELECT COUNT(*) + 1 AS r FROM students WHERE class_id = ? AND active = 1 AND points > ?', s.class_id, s.points).r;
    return json({ student: { ...this.pubStudent(s), className: cls?.name || '', pointRank: rankInClass }, ...this.historyOf(s.id) });
  }

  // 캐릭터 저장: 잠긴 아이템은 'none' 으로 바꿔 저장
  studentAvatar(token, body) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    if (!body.avatar || typeof body.avatar !== 'object') return bad('캐릭터를 골라 주세요');
    const avatar = normAvatar(body.avatar, this.unlockedOf(s.id));
    this.sql.exec('UPDATE students SET avatar = ? WHERE id = ?', JSON.stringify(avatar), s.id);
    return json({ ok: true, avatar });
  }

  // 꾸미기 화면: 캐릭터 + 기록 + 풀린 아이템 + 규칙. newly = 지난번 본 뒤로 새로 풀린 것 (한 번만)
  studentAvatarState(token) {
    const s = this.studentOf(token);
    if (!s) return bad('다시 로그인해 주세요', 401);
    const ir = this.itemRules(), stats = this.statsOf(s.id), un = unlockedFrom(stats, ir.rules, ir.free);
    const unlocked = [...un], seen = parse(s.seen_items);
    const newly = Array.isArray(seen) ? unlocked.filter((k) => !seen.includes(k)) : [];
    if (!Array.isArray(seen) || newly.length || seen.length !== unlocked.length) this.sql.exec('UPDATE students SET seen_items = ? WHERE id = ?', JSON.stringify(unlocked), s.id);
    return json({ avatar: this.avatarOf(s.avatar, un), stats, unlocked, rules: this.withLabels(ir.rules), newly });
  }

  /* ================= 선생님: 아이템 규칙 · 게임 설정 저장 ================= */
  itemRulesOut() { const ir = this.itemRules(); return { rules: this.withLabels(ir.rules), free: ir.free }; }
  saveItemRules(body) {
    if (body.rules != null && !Array.isArray(body.rules)) return bad('규칙 목록이 이상해요');
    if (body.free != null && !Array.isArray(body.free)) return bad('무료 목록이 이상해요');
    // 한쪽만 보내도 지금 보이는 다른 쪽(기본값 채움 포함)을 같이 저장해서 known 과 어긋나지 않게 한다
    const cur = this.itemRules();
    this.kvSet('item_rules', JSON.stringify(body.rules != null ? cleanRules(body.rules) : cur.rules));
    this.kvSet('item_free', JSON.stringify(body.free != null ? cleanFree(body.free) : cur.free));
    this.kvSet('item_known', JSON.stringify(ALL_ITEMS));
    return json({ ok: true, ...this.itemRulesOut() });
  }

  sets() {
    return this.rows('SELECT id, name, config, saved FROM game_sets ORDER BY saved DESC LIMIT ?', SET_MAX)
      .map((r) => ({ id: r.id, name: r.name, config: parse(r.config, {}), savedAt: r.saved }));
  }
  // {name, config, id?} — id 가 있으면 그 설정을 덮어쓴다. config 는 그대로 보관 (빔 담당이 정한 모양)
  saveSet(body) {
    const name = str(body.name, 40);
    if (!name) return bad('설정 이름을 써 주세요');
    if (!body.config || typeof body.config !== 'object') return bad('저장할 설정이 없어요');
    const text = JSON.stringify(body.config);
    if (enc.encode(text).length > SET_BYTES) return bad('설정이 너무 커요');
    const now = Date.now();
    const old = body.id ? this.one('SELECT id FROM game_sets WHERE id = ?', str(body.id, 40)) : null;
    if (old) {
      this.sql.exec('UPDATE game_sets SET name = ?, config = ?, saved = ? WHERE id = ?', name, text, now, old.id);
      return json({ ok: true, id: old.id, sets: this.sets() });
    }
    if (this.one('SELECT COUNT(*) AS n FROM game_sets').n >= SET_MAX) return bad(`설정은 ${SET_MAX}개까지 저장할 수 있어요. 안 쓰는 것을 지워 주세요`);
    const id = 'g' + randomId(10);
    this.sql.exec('INSERT INTO game_sets (id, name, config, saved) VALUES (?, ?, ?, ?)', id, name, text, now);
    return json({ ok: true, id, sets: this.sets() });
  }
  deleteSet(body) {
    this.sql.exec('DELETE FROM game_sets WHERE id = ?', str(body.id, 40));
    return json({ ok: true, sets: this.sets() });
  }

  /* ================= 게임방 ================= */
  verify(body) {
    const s = this.studentOf(body.token);
    if (!s) return json({ ok: false, error: '다시 로그인해 주세요' });
    if (body.classId && s.class_id !== body.classId) return json({ ok: false, error: '이 방은 다른 반 방이에요' });
    const un = this.unlockedOf(s.id);
    return json({ ok: true, student: this.pubStudent(s, un), unlocked: [...un] });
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
    const ir = this.itemRules();
    for (const r of results) {
      const s = this.one('SELECT id, points FROM students WHERE id = ?', str(r.studentId, 40));
      if (!s) continue;
      const pts = int(r.points, 0, 100000, 0);
      const before = this.unlockedOf(s.id, ir);
      this.sql.exec('INSERT OR IGNORE INTO results (game_id, student_id, rank, of, score, correct, total, team, team_rank, points, best_streak) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        gameId, s.id, int(r.rank, 1, 999, 1), int(r.of, 1, 999, 1), int(r.score, 0, 1e7, 0), int(r.correct, 0, 999, 0), int(r.total, 0, 999, 0),
        r.team == null ? null : int(r.team, 0, 3, 0), r.teamRank == null ? null : int(r.teamRank, 1, 4, 1), pts, int(r.bestStreak, 0, 999, 0));
      const items = [...this.unlockedOf(s.id, ir)].filter((k) => !before.has(k));   // 이번 게임으로 새로 풀린 아이템
      if (pts) {
        this.sql.exec('UPDATE students SET points = points + ? WHERE id = ?', pts, s.id);
        this.sql.exec('INSERT INTO point_log (student_id, delta, reason, game_id, at) VALUES (?, ?, ?, ?, ?)', s.id, pts, str(r.reason, 40) || '워드 레이스', gameId, now);
      }
      awards.push({ studentId: s.id, points: pts, total: s.points + pts, items });
    }
    return json({ ok: true, awards });
  }
}
