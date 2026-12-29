import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
export const hashToken = s => createHash('sha256').update(s).digest('hex');
export async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}
export async function verifyPassword(password, stored = '') {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) { await derive(password, 'invalid-user-timing', 64); return false; }
  const key = await derive(password, salt, 64), target = Buffer.from(expected, 'hex');
  return key.length === target.length && timingSafeEqual(key, target);
}
export const publicProfile = p => {
  // V13.67: chance_live holds the answer of an open double-chance word. V13.70: `bonus` is the
  // 경험치 ledger of robot matches and exams, already counted into the stats sent with it.
  // V13.173: activity · usage는 선생님 전용 기록이라 학생 화면 · 목록에는 싣지 않는다(server/activity.mjs).
  // V13.180: claw(인형뽑기 기록 · 영수증)는 화면이 rewards.claw(clawView)로만 받는다.
  // V13.263: once(요청 번호 영수증)는 서버만 쓴다. 풀고 있는 열매 문제의 답(hunt.quiz.answer)과 아직 안 연 선물 속 펫도 보내지 않는다.
  const { password_hash, password, chance_live, bonus, blank, activity, usage, claw, once, listen, ...safe } = p;
  if (safe.hunt?.quiz) { const { answer, ...quiz } = safe.hunt.quiz; safe.hunt = { ...safe.hunt, quiz }; }
  if (safe.gift_box?.log?.some(g => g?.pet && !g.opened)) safe.gift_box = { ...safe.gift_box, log: safe.gift_box.log.map(g => { if (!g?.pet || g.opened) return g; const { pet, ...rest } = g; return rest; }) };
  // V13.268 스도쿠: 하고 있는 판(은행 번호 · 힌트 단어 답)은 화면에 보내지 않는다. 화면은 rewards.sudoku(sudokuView)로만 받는다.
  if (safe.games?.sudoku) { const { sudoku, ...games } = safe.games; safe.games = games; }
  return safe;
};
// Optional existing Supabase Auth integration. A local password is never substituted
// after a configured Supabase sign-in fails. Legacy profiles remain authoritative.
export async function supabaseLogin(username, password) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  const email = username.includes('@') ? username : `${username}@${process.env.AUTH_DOMAIN || 'students.sumus.local'}`;
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Object.assign(new Error('아이디 또는 비밀번호를 확인해주세요.'), { status: 401 });
  const auth = await response.json();
  const r = await fetch(`${url}/rest/v1/profiles?id=eq.${auth.user.id}&select=*`, { headers: { apikey: key, Authorization: `Bearer ${auth.access_token}` }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('계정 프로필을 불러올 수 없습니다.');
  const [profile] = await r.json();
  if (!profile?.active || !['student', 'teacher'].includes(profile.role)) throw Object.assign(new Error('사용할 수 없는 계정입니다.'), { status: 403 });
  return { profile: publicProfile(profile), accessToken: auth.access_token };
}
