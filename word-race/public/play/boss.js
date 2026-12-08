// 반 전체 협동 보스전 (폰): 원작 보스 "까먹구름" (단어를 먹는 보라 먹구름) 그림 + 체력 막대
// 그림은 전부 SVG + CSS 애니메이션 (캔버스·JS 루프 없음 — 오래된 아이폰도 가볍게)

let uid = 0;
const BODY = 'M60 170c-34 0-46-30-30-52-12-28 14-56 42-46 8-34 52-44 74-22 22-20 66-10 70 22 30-4 46 30 30 52 14 26-6 50-36 46-8 22-44 30-62 12-18 16-52 12-60-8-10 4-20 0-28-4z';
const HORNS = 'M62 92 L52 52 L84 78 Z M198 92 L208 52 L176 78 Z';

/**
 * 까먹구름 SVG
 * mood: 'mad'(장난꾸러기 · 문제 중·도망) | 'hurt'(맞아서 X눈) | 'ko'(쓰러짐) | 'munch'(단어 먹는 중)
 * letters: 주위에 떠다니는 글자 a·z·k (작은 그림에서는 끔)
 */
export function bossSvg(mood = 'mad', { letters = true, cls = '' } = {}) {
  const g = 'bc' + (++uid);   // 그라디언트 id 는 그림마다 따로 (숨긴 그림과 겹치면 iOS 에서 색이 빠짐)
  const xEyes = mood === 'hurt' || mood === 'ko';
  const eyes = xEyes
    ? '<path d="M92 104 l18 10 M92 116 l18 -10 M150 104 l18 10 M150 116 l18 -10" stroke="#2b2129" stroke-width="6" stroke-linecap="round"/>'
    : '<ellipse cx="102" cy="110" rx="10" ry="12" fill="#2b2129"/><ellipse cx="158" cy="110" rx="10" ry="12" fill="#2b2129"/><circle cx="105" cy="105" r="3.5" fill="#fff"/><circle cx="161" cy="105" r="3.5" fill="#fff"/><path d="M86 92 l26 8 M174 92 l-26 8" stroke="#2b2129" stroke-width="6" stroke-linecap="round"/>';
  const mouth = mood === 'munch'
    ? '<ellipse cx="130" cy="146" rx="20" ry="15" fill="#2b2129"/><ellipse cx="130" cy="152" rx="11" ry="6" fill="#FF8FB5"/>'
    : xEyes
      ? '<path d="M106 144 q8 -8 16 0 q8 8 16 0 q8 -8 16 0" stroke="#2b2129" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
      : '<path d="M108 140 q22 16 44 0" stroke="#2b2129" stroke-width="6" stroke-linecap="round" fill="#2b2129"/>';
  const abc = letters
    ? '<g class="bl-abc" fill="#fff" stroke="#2b2129" stroke-width="5" paint-order="stroke" font-size="22"><text x="20" y="200">a</text><text x="214" y="196">z</text><text x="232" y="150">k</text></g>'
    : '';
  return `<svg class="boss-svg ${mood}${cls ? ' ' + cls : ''}" viewBox="${letters ? '0 0 260 214' : '14 40 232 166'}" aria-hidden="true">
<defs><radialGradient id="${g}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#D9CCF5"/><stop offset=".6" stop-color="#A893D8"/><stop offset="1" stop-color="#7D66B8"/></radialGradient></defs>
<g stroke="#2b2129" stroke-width="10" stroke-linejoin="round" fill="none"><path d="${HORNS}"/><path d="${BODY}"/></g>
<path d="${HORNS}" fill="#FFC23C"/>
<path d="${BODY}" fill="url(#${g})"/>
<ellipse cx="92" cy="68" rx="26" ry="10" fill="#fff" opacity=".45" transform="rotate(-18 92 68)"/>
${eyes}${mouth}
<ellipse cx="80" cy="132" rx="12" ry="7" fill="#FF9CC0" opacity=".7"/><ellipse cx="180" cy="132" rx="12" ry="7" fill="#FF9CC0" opacity=".7"/>
${abc}</svg>`;
}

export const STAR_SVG = '<svg class="bstar-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFC23C" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';

const pct = (hp, max) => Math.max(0, Math.min(100, max > 0 ? (hp / max) * 100 : 0));

/** 체력 막대. from 이 있으면 from → hp 로 줄어드는 애니메이션 (startHp 로 시작) */
export function hpBarHtml(hp, max, { from = null, sm = false } = {}) {
  const now = pct(hp, max);
  const was = from != null ? pct(from, max) : now;
  const low = now <= 25 ? ' low' : '';
  return `<span class="hpbar${sm ? ' sm' : ''}${low}" data-to="${now.toFixed(2)}"><i class="hdm" style="width:${was.toFixed(2)}%"></i><i class="hfl" style="width:${was.toFixed(2)}%"></i></span>`;
}
/** hpBarHtml 로 그린 막대를 실제로 줄인다 (CSS transition · delay ms 뒤) */
export function startHp(root, delay = 350) {
  const bars = root ? root.querySelectorAll('.hpbar') : [];
  bars.forEach((b) => {
    const to = b.getAttribute('data-to') + '%';
    const fl = b.querySelector('.hfl'), dm = b.querySelector('.hdm');
    if (!fl) return;
    void fl.offsetWidth;
    setTimeout(() => { fl.style.width = to; if (dm) setTimeout(() => { dm.style.width = to; }, 650); }, delay);
  });
}
