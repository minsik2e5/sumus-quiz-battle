// 시안 공통: 아래 탭 5개(얇은 선 아이콘)와 화면 넘김. 실제 앱 코드가 아니다.
const ICON = {
  shop: '<path d="M4 9h16l-1.5 10.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2"/>',
  rank: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4M17 6h2.5a2.5 2.5 0 0 1-2.6 4"/>',
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  pet: '<ellipse cx="12" cy="15.5" rx="4.5" ry="3.8"/><circle cx="6" cy="10" r="1.8"/><circle cx="9.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/>',
  me: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'
};
const TABS = [['shop', '상점', null], ['rank', '랭킹', '04-ranking.html'], ['home', '홈', '01-home.html'], ['pet', '내 펫', null], ['me', '나', null]];
export function mountNav(active = 'home') {
  const nav = document.createElement('nav');
  nav.className = 'nav';
  nav.innerHTML = TABS.map(([k, label, href]) => {
    const svg = `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
    const on = k === active ? ' on' : '';
    if (k === 'home') return `<button class="home${on}" data-href="${href}" data-tab="home"><span class="disc">${svg}</span>${label}</button>`;
    return `<button class="${on.trim()}" data-tab="${k}" ${href ? `data-href="${href}"` : ''}>${svg}${label}</button>`;
  }).join('');
  document.querySelector('.phone').append(nav);
}
// data-href가 있는 것은 누르면 들어가는 느낌을 준 뒤 그 화면으로 간다.
document.addEventListener('click', e => {
  const el = e.target.closest('[data-href]');
  if (!el) return;
  e.preventDefault();
  el.classList.add('is-press');
  setTimeout(() => { location.href = el.dataset.href; }, 160);
});
