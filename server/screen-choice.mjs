// V13.272 화면 고르기(원래 · A · B). 학생 프로필 screens 한 칸만 고친다. 반응 숫자는 관리자가 볼 때 GET으로 센다(저장하지 않는다).
import { SCREEN_KEYS, SCREEN_VIEWS, SCREEN_MOODS, screenOf, moodDue, nextChoice, screenStats } from '../public/modules/screen-choice-rules.js';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };

// { key, view: 'o'|'a'|'b'|'' } 고르기 · 나중에, { key, mood } 고른 지 3일 뒤 한 번.
export function saveScreenChoice(p, body, now = Date.now()) {
  const key = body?.key, entry = screenOf(p, key);
  if (!SCREEN_KEYS.includes(key)) fail('어느 화면인지 확인해주세요.');
  let next;
  if (body.mood !== undefined) {
    if (!Object.hasOwn(SCREEN_MOODS, String(body.mood))) fail('좋아요 · 보통 · 별로 중에 골라주세요.');
    if (entry?.mood) return { screens: p.screens };              // 두 번 눌러도 처음 답만
    if (!moodDue(entry, now)) fail('화면을 고르고 3일 뒤에 물어볼게요.', 409);
    next = { ...entry, mood: body.mood };
  } else {
    if (body.view !== '' && !SCREEN_VIEWS.includes(body.view)) fail('원래 · A · B 중에 골라주세요.');
    next = nextChoice(entry, body.view, now);
  }
  if (next !== entry) p.screens = { ...(p.screens || {}), [key]: next };
  return { screens: p.screens };
}
// 켜진 학생만(끈 계정 · 선생님 미리보기 학생은 빼고).
export const teacherScreens = state => ({ screens: screenStats(state.profiles.filter(x => x.role === 'student' && x.active && !x.preview_owner_id)), at: Date.now() });
