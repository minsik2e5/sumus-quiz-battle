// 그림 힌트 이모지 검사/정규화 도우미 (build-words / validate-* 에서 공유)
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });

// Unicode 14 이상에서 추가된 이모지(구형 폰에서 □로 보일 수 있음) — 사용 금지.
// 1FA70–1FAFF 블록 중 Unicode 13 이하에 있던 것만 허용.
const U13_SYMBOLS_EXT_A = new Set([
  ...range(0x1fa70, 0x1fa74), ...range(0x1fa78, 0x1fa7a), ...range(0x1fa80, 0x1fa86),
  ...range(0x1fa90, 0x1faa8), ...range(0x1fab0, 0x1fab6), ...range(0x1fac0, 0x1fac2),
  ...range(0x1fad0, 0x1fad6),
]);
const NEW_ELSEWHERE = new Set([0x1f6dd, 0x1f6de, 0x1f6df, 0x1f7f0, 0x1f6dc]);
function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }

// 글자가 들어간 이모지 / 국기 / 키캡 금지
function isTextLike(cp) {
  return (cp >= 0x1f1e6 && cp <= 0x1f1ff) // regional indicators (국기)
    || (cp >= 0x1f170 && cp <= 0x1f251)   // 🅰 🆗 🈶 등
    || (cp >= 0x1f519 && cp <= 0x1f51d)   // 🔙🔚🔛🔜🔝
    || (cp >= 0x1f520 && cp <= 0x1f524)   // 🔠🔡🔢🔣🔤
    || cp === 0x1f4af                     // 💯
    || cp === 0x20e3                      // keycap
    || cp === 0x2122 || cp === 0xa9 || cp === 0xae || cp === 0x2139 || cp === 0x24c2
    || cp === 0x1f3e7;                    // 🏧
}

const EP = /\p{Extended_Pictographic}/u;
const PRES = /\p{Emoji_Presentation}/u;

/** 이모지 문자열을 정규화(텍스트 표현 기호에 VS16 붙이기)하고 문제 목록을 돌려준다. */
export function checkPic(pic) {
  const problems = [];
  if (typeof pic !== 'string' || !pic) return { pic, problems: ['empty'] };
  const out = [];
  const gs = [...seg.segment(pic)].map((s) => s.segment);
  for (let g of gs) {
    const cps = [...g].map((c) => c.codePointAt(0));
    if (!cps.some((cp) => EP.test(String.fromCodePoint(cp)))) problems.push(`not emoji: ${JSON.stringify(g)}`);
    for (const cp of cps) {
      if (isTextLike(cp)) problems.push(`text-like/flag emoji: ${g}`);
      if ((cp >= 0x1fa70 && cp <= 0x1faff && !U13_SYMBOLS_EXT_A.has(cp)) || NEW_ELSEWHERE.has(cp)) {
        problems.push(`Unicode 14+ emoji: ${g}`);
      }
    }
    // 단일 코드포인트인데 기본이 텍스트 표현이면 VS16 붙임
    if (cps.length === 1 && EP.test(g) && !PRES.test(g)) g = g + '️';
    out.push(g);
  }
  if (gs.length < 1 || gs.length > 2) problems.push(`must be 1–2 emoji, got ${gs.length}`);
  return { pic: out.join(''), problems, count: gs.length };
}
