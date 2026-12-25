// V13.265 방 코드(야차전 · 단어 던전) 떠보기 막기. 틀린 코드(404)만 센다: 맞게 들어간 것은 세지 않는다.
//   예전에는 주소(IP)마다 모든 시도를 세어, 같은 와이파이를 쓰는 교실에서 30번이면 반 전체가 막혔다.
//   학생 한 명은 10분에 20번, 같은 주소는 모두 합쳐 10분에 200번까지 틀릴 수 있다(로그인을 여러 번 해도 학생 번호로 센다).
export const JOIN_CODE = Object.freeze({ STUDENT_MAX: 20, ADDRESS_MAX: 200, WINDOW_MS: 10 * 60000 });
const ROOMS = { battle: '대결 방', dungeon: '던전 방' };
export const joinCodeRoom = pathname => /^\/api\/(battle|dungeon)\/(?:join|preview)$/.exec(pathname)?.[1] || null;

// rates는 서버의 요청 제한 표(Map: 이름 → 시각 목록). 들어올 때 자리를 먼저 잡아(한꺼번에 여러 번 보내기 막기)
// 끝났을 때 돌려준 함수에 오류를 넘긴다: 틀린 코드면 남기고, 아니면 지운다.
export function joinCodeGuard(rates, { room, student, address, now = Date.now() }) {
  const slots = [[`join-code:${room}:s:${student || address}`, JOIN_CODE.STUDENT_MAX], [`join-code:${room}:a:${address}`, JOIN_CODE.ADDRESS_MAX]]
    .map(([key, max]) => ({ key, max, list: (rates.get(key) || []).filter(time => time > now - JOIN_CODE.WINDOW_MS) }));
  if (slots.some(s => s.list.length >= s.max)) throw Object.assign(new Error(`${ROOMS[room] || '방'} 코드를 여러 번 틀렸어요. 10분 후 다시 시도해주세요.`), { status: 429 });
  for (const s of slots) rates.set(s.key, [...s.list, now]);
  let open = true;
  return error => {
    if (!open) return;
    open = false;
    if (error?.status === 404) return;
    for (const s of slots) {
      const list = rates.get(s.key) || [], i = list.indexOf(now);
      const left = i < 0 ? list : list.filter((_, k) => k !== i);
      if (left.length) rates.set(s.key, left); else rates.delete(s.key);
    }
  };
}
