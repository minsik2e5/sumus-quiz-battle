// 관대한 채점 (CONTRACT §4)
// - 공백/문장부호/물결(~) 무시
// - 쉼표·세미콜론·슬래시로 나뉜 뜻 중 하나와 맞으면 정답
// - 머리의 "~을/~를/~에/~에게/~와/~로" 등 제거
// - 뜻이 "…하다/…다" 일 때 어간만 써도 정답 (2글자 이상, 길이 차 2 이하)
// - 영어: 대소문자 무시. 철자는 정확히 (선생님이 켜면 5글자 이상 1글자 오타 허용 — advise/advice 같은 다른 단어도 통과하므로 기본은 끔)

const TILDE = '[~∼～〜]';
// "~을 형성하다" 의 앞머리. 긴 것부터 검사.
const HEAD_RE = new RegExp(
  '^\\s*' + TILDE + '\\s*(?:을\\/를|를\\/을|와\\/과|과\\/와|이\\/가|은\\/는|에게서|에게|에서|으로|을|를|에|와|과|로|이|가|의|은|는)?\\s*'
);
// 쪼개기 전에 "을/를" 같은 조사 묶음의 슬래시를 보호 (와/과 → 와)
const PARTICLE_PAIR_RE = /(을|를|와|과|이|가|은|는)\/(을|를|와|과|이|가|은|는)/g;
const PAREN_RE = /\([^)]*\)|\[[^\]]*\]|（[^）]*）/g;

/** 비교용 정규화: NFC, 소문자, 한글/영문/숫자만 남김 */
export function norm(s) {
  return String(s ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^0-9a-z가-힣ㄱ-ㆎ]/g, '');
}

/** 뜻 원문 → 대안 목록 (원문 조각, 정규화 전) */
export function splitMeanings(meaning) {
  return String(meaning ?? '')
    .normalize('NFC')
    .replace(PARTICLE_PAIR_RE, '$1')
    .split(/[,;\/·、，；]|\s\d+[.)]\s*/)
    .map((s) => s.replace(/^\s*\d+[.)]\s*/, '').trim())
    .filter(Boolean);
}

/** 머리 조사 제거: "~을 형성하다" → "형성하다" */
export function stripHead(s) {
  return String(s ?? '').replace(HEAD_RE, '').replace(new RegExp(TILDE, 'g'), ' ').trim();
}

/** 대안 하나의 정규화 변형들 */
function altVariants(alt, set) {
  const noParen = alt.replace(PAREN_RE, ' ');
  for (const v of [alt, noParen, stripHead(alt), stripHead(noParen), stripHead(stripHead(noParen))]) {
    const n = norm(v);
    if (n) set.add(n);
  }
}

const variantCache = new Map();
/** 뜻 전체 → 정답으로 인정할 정규화 문자열 집합 */
export function meaningVariants(meaning) {
  const key = String(meaning ?? '');
  let set = variantCache.get(key);
  if (set) return set;
  set = new Set();
  const full = norm(key);
  if (full) set.add(full);
  for (const alt of splitMeanings(key)) altVariants(alt, set);
  if (variantCache.size > 5000) variantCache.clear();
  variantCache.set(key, set);
  return set;
}

/** 첫 번째 뜻(화면/힌트용): 머리 조사·괄호 제거한 깨끗한 형태 */
export function primaryMeaning(meaning) {
  const alts = splitMeanings(meaning);
  const first = alts[0] || String(meaning ?? '');
  const clean = stripHead(first.replace(PAREN_RE, ' ')).replace(/\s+/g, ' ').trim();
  return clean || first.trim();
}

function matchOneKo(t, variants) {
  if (!t) return false;
  if (variants.has(t)) return true;
  // 어간만: "받아들이" / "의사소통" / "다치게"
  if (t.length >= 2) {
    for (const v of variants) {
      if (v.endsWith('다') && v.length > t.length && v.length - t.length <= 2 && v.startsWith(t)) return true;
    }
  }
  return false;
}

/** 한글 뜻 채점 */
export function gradeKo(typed, meaning) {
  const variants = meaningVariants(meaning);
  if (!variants.size) return false;
  const raw = String(typed ?? '').normalize('NFC');
  if (matchOneKo(norm(raw), variants) || matchOneKo(norm(stripHead(raw)), variants)) return true;
  // "부수다, 깨다" 처럼 여러 개 쓴 경우: 모든 조각이 각각 정답이어야 인정 (찍기 방지)
  for (const pieces of [splitMeanings(raw), raw.split(/[\s,;\/]+/)]) {
    const parts = pieces.map((p) => norm(stripHead(p))).filter(Boolean);
    if (parts.length > 1 && parts.every((p) => matchOneKo(p, variants))) return true;
  }
  return false;
}

/** 편집 거리 ≤ 1 (삽입/삭제/교체/인접 바꿈) */
export function withinOneEdit(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true; // 교체
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); // 바꿈
  }
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function normEn(s) {
  return String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^0-9a-z]/g, '');
}

/** 영어 철자 채점 */
export function gradeEn(typed, word, { typo = false } = {}) {
  const t = normEn(typed);
  if (!t) return false;
  const alts = String(word ?? '').split(/[,;\/]/).map(normEn).filter(Boolean);
  for (const w of alts) {
    if (t === w) return true;
    if (typo && w.length >= 5 && withinOneEdit(t, w)) return true;
  }
  return false;
}

/** 한글이 들어있나 */
export function hasHangul(s) {
  return /[가-힣ㄱ-ㆎ]/.test(String(s ?? ''));
}

/** 💡 첫 글자 힌트: 한글 "받 ○ ○ ○ ○", 영어 "a _ _ _ _ _" */
export function firstMask(answer) {
  if (hasHangul(answer)) {
    const chars = Array.from(primaryMeaning(answer)).filter((c) => !/\s/.test(c));
    if (!chars.length) return '';
    return chars[0] + ' ○'.repeat(chars.length - 1);
  }
  const s = String(answer ?? '').split(/[,;\/]/)[0].trim().replace(/\s+/g, ' ');
  const chars = Array.from(s);
  if (!chars.length) return '';
  let out = chars[0];
  for (const c of chars.slice(1)) {
    if (c === ' ') out += '  ';
    else if (/[a-z0-9]/i.test(c)) out += ' _';
    else out += ' ' + c;
  }
  return out;
}

/** 두 뜻이 겹치는가 (오답 보기에서 "이것도 정답"인 보기 제외용) */
export function meaningsOverlap(a, b) {
  const va = meaningVariants(a);
  const vb = meaningVariants(b);
  for (const x of va) if (vb.has(x)) return true;
  for (const alt of splitMeanings(a)) if (gradeKo(alt, b)) return true;
  for (const alt of splitMeanings(b)) if (gradeKo(alt, a)) return true;
  return false;
}
