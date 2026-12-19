// V13.262 학교 책을 다른 학교의 한 반도 함께 보게 하기(책을 복사하지 않는다).
//
// 책에 also_for: [{ school_id, grade }]를 적으면 그 학교의 그 반(학년)에게도 같은 책 · 같은 단어 id가 보인다.
// 지금은 「뜯어먹는 중학영단어 1800」(server/prehigh1-vocab.mjs): 원일중 예비고1(원래 그대로) + SUMUS 초등 예비중1.
//   - 단어 데이터 · 단어 id는 하나뿐이다. 숙련도 · 기록은 단어 id로 쌓이므로 예비중1 → 중1 → … → 예비고1로 가도 이어진다.
//   - 보는 학교에서 쓰는 "보기"(학교 · 부 · 학년 칸만 그 학교 것으로 바꾼 겉모양)는 학교마다 한 번 만들어 둔다(요청마다 새로 만들지 않음).
//   - 원래 학교(원일중) 예비고1에게 보이는 것은 바뀌지 않는다(원래 책을 그대로 돌려준다).
// 렉 방지: 학생 첫 화면에는 자기 학교 · 자기 반 책만 간다(service.mjs bootstrap이 grade로 거른다). 전체 학생을 훑지 않는다.

const views = new WeakMap(); // book → Map(school_id → 보기)

const ownSchool = (book, school) => book.school_id === school.id;

// 이 학교에서 보이는 모습의 책(원래 학교면 원래 책, also_for에 있으면 보기, 아니면 null).
// match: 원래 학교인지 보는 함수(기본은 school_id가 같은지. 첫 화면은 이름까지 보는 sameSchool을 넘긴다).
export function bookForSchool(book, school, match = ownSchool) {
  if (!book || !school) return null;
  if (match(book, school)) return book;
  const reach = Array.isArray(book.also_for) ? book.also_for.find(item => item.school_id === school.id) : null;
  if (!reach) return null;
  let bySchool = views.get(book);
  if (!bySchool) views.set(book, bySchool = new Map());
  if (!bySchool.has(school.id)) {
    const grade = reach.grade || null;
    const { also_for, ...rest } = book;
    bySchool.set(school.id, {
      ...rest,
      school_id: school.id, school: school.name, division: school.division, grade,
      title: reach.title || book.title,
      shared_from: book.school_id,
      words: (book.words || []).map(word => ({ ...word, ...(grade ? { grade } : {}) }))
    });
  }
  return bySchool.get(school.id);
}

// 이 책을 함께 보는 학교 · 반 목록(검사 · 선생님 안내용).
export const bookReach = book => [{ school_id: book.school_id, grade: book.grade || null }, ...(book.also_for || []).map(item => ({ school_id: item.school_id, grade: item.grade || null }))];
