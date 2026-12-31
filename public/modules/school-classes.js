// V13.247 학교마다 고를 수 있는 반 (서버 · 화면이 같이 쓴다).
// - 부마다 기본 반: 중등부 중2 · 중3, 고등부 고1A · 고1B.
// - 학교마다 따로 정한 반: 단원고2(고2 학교)는 고2 한 반. 다른 학교의 반 목록은 그대로다.
// - V13.249 원일중은 중2 · 중3 · 예비고1(중3을 마친 학생, 고등학교가 정해질 때까지 원일중 · 중등부에 둔다).
// 단어장은 school_id로 학교마다 갈리므로 책 규칙은 바꾸지 않는다.
// - V13.262 초등부(elementary)를 더했다. 학원 반 방식으로 학교 하나(SUMUS 초등)에 초5 · 초6 · 예비중1.
export const DIVISIONS = ['elementary', 'middle', 'high'];
export const DIVISION_LABEL = { elementary: '초등부', middle: '중등부', high: '고등부' };
export const DIVISION_SHORT = { elementary: '초등', middle: '중등', high: '고등' };
export const divisionLabel = division => DIVISION_LABEL[division] || '고등부';
export const divisionShort = division => DIVISION_SHORT[division] || '고등';
// V13.262 단어장이 학년(반)마다 갈리고 범위를 하나씩 고르는 학생 화면(중등 · 초등). 고등은 시험 구분 · 모의고사/교과서 탭.
// 중등 교과서 어법 · 빈칸영작은 이것과 따로 division === 'middle'만 본다(초등에는 안 보인다).
export const gradeBooks = division => division === 'middle' || division === 'elementary';
export const DIVISION_CLASSES = { elementary: ['초5', '초6', '예비중1'], middle: ['중2', '중3'], high: ['고1A', '고1B'] };
// - V13.250 단원중은 원일중과 같다(중2 · 중3 · 예비고1, 나중에 "반 전체 학년 올리기"를 그대로 쓴다).
// - V13.262 원일중 · 단원중에 중1을 더했다(3월에 예비중1이 중학교가 정해지면 중1로 옮긴다). 반 순서 = 학년 순서.
export const ELEMENTARY_SCHOOL_ID = 'sumus-elementary';
export const SCHOOL_CLASSES = { 'danwon-high-2': ['고2'], 'wonil-middle': ['중1', '중2', '중3', '예비고1'], 'danwon-middle': ['중1', '중2', '중3', '예비고1'], [ELEMENTARY_SCHOOL_ID]: ['초5', '초6', '예비중1'] };
// V13.250 중등 교과서 어법 선택형 · 빈칸영작(중2 YBM 박준언 · 중3 동아 윤정미) 자료가 있는 학교. 다른 중학교(단원중)는 "자료 준비 중".
export const MIDDLE_TEXTBOOK_SCHOOLS = { 'wonil-middle': '원일중' };
export const middleTextbookSchool = profile => !!profile && (profile.school_id ? Object.hasOwn(MIDDLE_TEXTBOOK_SCHOOLS, profile.school_id) : Object.values(MIDDLE_TEXTBOOK_SCHOOLS).includes(String(profile.school || '')));

// V13.249 학년: 반 이름 앞의 중1~3 · 고1~3, 또는 예비고1(중3 · 고1과 따로 한 학년).
// 서버(competition.mjs gradeOf · arena · 학교 대항전)와 화면이 이 둘을 같이 쓴다.
// V13.262 초1~6 · 예비중1(초6을 마친 학생, 초6 · 중1과 따로 한 학년)도 학년이다. 예비중1을 예비고1보다 먼저 맞춰 본다.
export const GRADE_HEAD = /^(예비중1|예비고1|초[1-6]|중[1-3]|고[1-3])/;
export const GRADE_BAND = /^(예비중1|예비고1|초[1-6]|중[1-3]|고[1-3])$/;
export const gradeOfClass = value => String(value || '').match(GRADE_HEAD)?.[1] || String(value || '');
const schoolIdOf = school => typeof school === 'string' ? school : school?.id || '';

// 학교 하나의 반 목록. division을 따로 주면(학교 객체에 division이 없을 때) 그것을 쓴다.
export function schoolClasses(school, division = school?.division) {
  return [...(SCHOOL_CLASSES[schoolIdOf(school)] || DIVISION_CLASSES[division] || [])];
}
export const schoolClassAllowed = (school, className, division = school?.division) => schoolClasses(school, division).includes(className);
// 학년 묶음(교실 게임 · 대회 대상): 중2 · 중3 · 예비고1, 고1(단원고2는 고2).
export const schoolGrades = (school, division = school?.division) => [...new Set(schoolClasses(school, division).map(gradeOfClass))];
// 교실 게임 · 대회 대상 목록: 반이 둘 이상인 학년은 '고1 전체' + 반, 한 반뿐이면 그 학년 하나.
export const gradeTargets = (school, division = school?.division) => schoolGrades(school, division).flatMap(grade => {
  const classes = schoolClasses(school, division).filter(c => gradeOfClass(c) === grade);
  return classes.length === 1 && classes[0] === grade ? [[grade, grade]] : [[grade, `${grade} 전체`], ...classes.map(c => [c, c])];
});

// V13.262 반 전체 학년 올리기 순서(같은 학교 안): 초5 → 초6 → 예비중1, 중1 → 중2 → 중3 → 예비고1.
// 미리보기에서 옮길 반을 고르면 새 반이 이 순서로 맞춰진다(다른 반도 고를 수 있다).
export const NEXT_CLASS = { 초1: '초2', 초2: '초3', 초3: '초4', 초4: '초5', 초5: '초6', 초6: '예비중1', 중1: '중2', 중2: '중3', 중3: '예비고1' };
export const nextClassOf = (school, className, division = school?.division) => {
  const next = NEXT_CLASS[className];
  return next && schoolClasses(school, division).includes(next) ? next : '';
};
// V13.262 부를 넘는 옮기기: 중등 ↔ 고등은 막는다. 초등 예비중1 → 중등 중1만 예외(관리자만, 서버가 isAdmin으로 한 번 더 본다).
export const PREM1_CLASS = '예비중1';
// V13.275 책임 이름: 한 부만 맡으면 "초등 책임"(여러 부면 "책임"). 서버(teacher-roles.mjs)와 화면이 같이 쓴다.
export const leadLabel = divisions => divisions?.length === 1 ? `${divisionShort(divisions[0])} 책임` : '책임';
// V13.275 단어 파일을 올릴 수 있는 반: 중등 · 초등의 학교 반. 예비중1은 중등과 함께 보는 1800 단어장(also_for)을 써서 따로 올리지 않는다.
export const importClasses = school => gradeBooks(school?.division) ? schoolClasses(school).filter(c => c !== PREM1_CLASS) : [];
export const crossDivisionMove = (fromDivision, fromClass, toDivision, toClass) =>
  fromDivision === 'elementary' && fromClass === PREM1_CLASS && toDivision === 'middle' && toClass === '중1';
