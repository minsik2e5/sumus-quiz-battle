// 내 카드 (/me 맨 위): 캐릭터 + 이름 + 반 + 칭호 + 숫자 5개, 그리고 PNG 로 저장·공유.
// 저장되는 그림에는 이름과 반(학생이 이미 보는 것)만 들어간다 — 포인트·번호·등수·비밀번호는 넣지 않는다.
import { evalTitles, statsFromGames, TONES } from './titles.js';
import { PALETTE } from '/play/avatar.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');

// 숫자 5칸 (아이콘 없이 글자만 — PNG 와 똑같이 그리려고)
export const CARD_STATS = [
  { k: 'games', label: '참가 게임', tone: 'blue' },
  { k: 'wins', label: '1등 횟수', tone: 'yellow' },
  { k: 'streak', label: '최고 연속', tone: 'pink' },
  { k: 'correct', label: '정답 수', tone: 'mint' },
  { k: 'days', label: '출석 일수', tone: 'purple' },
];

const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 사생활 모드 */ } };

/** 카드에 쓸 기록: 서버 stats 가 있으면 그것, 없으면 최근 게임으로 센 값. 포인트는 쓰고 난 뒤에도 칭호가 사라지지 않게 가장 높았던 값을 기억 */
export function cardStats({ avState, games, student }) {
  const ok = avState && avState.stats && typeof avState.stats === 'object';
  const base = ok ? { ...avState.stats } : statsFromGames(games);
  const sid = student && student.id;
  let pts = Math.max(0, Number(student && student.points) || 0);
  if (sid) {
    const old = Number(lsGet('wr.maxpts.' + sid)) || 0;
    if (pts > old) lsSet('wr.maxpts.' + sid, String(pts)); else pts = old;
  }
  return { stats: { ...base, points: pts }, exact: !!ok };
}

/* ---------------- 화면의 카드 ---------------- */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17.75l-6.172 3.245 1.179-6.873-4.993-4.867 6.9-1.002L12 2l3.086 6.253 6.9 1.002-4.993 4.867 1.179 6.873Z" fill="currentColor"/></svg>';
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.8 6.5 3.5 9.2 12 12-8.5 2.8-11.2 5.5-12 12-.8-6.5-3.5-9.2-12-12C8.5 9.2 11.2 6.5 12 0Z" fill="currentColor"/></svg>';

export function renderCard(root, { student, avState, games, tried = true }) {
  const { stats, exact: ok } = cardStats({ avState, games, student });
  const loading = !tried && !ok;   // 서버 기록을 기다리는 동안만 빈 카드
  const ev = evalTitles(stats);
  const tone = TONES[ev.main ? ev.main.tone : 'blue'];
  const card = root.querySelector('#pcard');
  card.dataset.tier = String(ev.tier);
  card.classList.toggle('loading', loading);
  card.style.setProperty('--tc', tone.c);
  card.style.setProperty('--tcd', tone.d);
  card.style.setProperty('--tct', tone.t);
  card.querySelector('.pc-rib b').textContent = loading ? '…' : ev.main ? ev.main.name : '도전 중!';
  card.querySelector('.pc-stars').innerHTML = ev.tier ? STAR.repeat(Math.min(4, ev.tier)) : '';
  card.querySelector('#pcName').innerHTML = `<span class="pc-pill"><i></i>${esc(student.name)}</span>`;
  card.querySelector('#pcCls').textContent = student.className || '';
  const sec = card.querySelector('#pcSub');
  const subs = [];
  if (ev.main && ev.second) subs.push(ev.second);
  if (!ev.main && !loading) subs.push({ name: '첫 게임에 참가해요', tone: 'blue', hint: true });
  sec.innerHTML = subs.map((t) => { const tn = TONES[t.tone]; return `<span class="pc-chip${t.hint ? ' hint' : ''}" style="--cc:${tn.c};--ccd:${tn.d};--cct:${tn.t}">${t.hint ? '' : STAR}${esc(t.name)}</span>`; }).join('');
  card.querySelector('#pcStats').innerHTML = CARD_STATS.map((s) => {
    const tn = TONES[s.tone];
    return `<div class="pc-st" style="--sc:${tn.c};--scd:${tn.d};--sct:${tn.t}"><b class="num${fmt(stats[s.k]).length >= 5 ? ' long' : ''}">${loading ? '–' : fmt(stats[s.k])}</b><span>${s.label}</span></div>`;
  }).join('');

  // 다음 칭호 힌트
  const nx = root.querySelector('#pcNext');
  if (loading) nx.innerHTML = '';
  else if (!ev.next) nx.innerHTML = `<div class="pn-t"><b>모든 칭호를 모았어요!</b><span>정말 대단해요</span></div>`;
  else {
    const t = ev.next, tn = TONES[t.tone];
    nx.innerHTML = `<div class="pn-t"><span class="pn-l">다음 칭호</span><b>${esc(t.name)}</b><span class="pn-left" style="color:${tn.d}">${esc(t.leftText)}</span></div>
      <div class="pn-bar" style="--pc:${tn.c}"><i style="width:${Math.max(4, t.p * 100).toFixed(1)}%"></i></div>`;
  }

  // 칭호 모아보기
  root.querySelector('#pcAllList').innerHTML = loading ? '' : ev.all.slice().reverse().map((t) => {
    const tn = TONES[t.tone];
    return `<div class="pa${t.done ? ' on' : ''}" style="--cc:${tn.c};--ccd:${tn.d};--cct:${tn.t}"><span class="pa-i">${t.done ? STAR : '<i></i>'}</span>
      <div class="pa-b"><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></div>
      <span class="pa-n num">${t.done ? '획득' : `${fmt(t.now)}/${fmt(t.n)}`}</span></div>`;
  }).join('');
  root.hidden = false;
  return { ev, stats, loading };
}

/* ---------------- PNG 그리기 (캔버스, 외부 그림 없음) ---------------- */
const W = 1080, H = 1440;
const FONT_D = 'Ssurround, Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const FONT_B = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function sparkle(c, x, y, s, color, a = 1) {
  c.save(); c.globalAlpha = a; c.fillStyle = color; c.translate(x, y); c.scale(s / 24, s / 24); c.translate(-12, -12);
  c.fill(new Path2D('M12 0c.8 6.5 3.5 9.2 12 12-8.5 2.8-11.2 5.5-12 12-.8-6.5-3.5-9.2-12-12C8.5 9.2 11.2 6.5 12 0Z')); c.restore();
}
function star(c, x, y, s, color) {
  c.save(); c.fillStyle = color; c.translate(x, y); c.scale(s / 24, s / 24); c.translate(-12, -12);
  c.fill(new Path2D('M12 17.75l-6.172 3.245 1.179-6.873-4.993-4.867 6.9-1.002L12 2l3.086 6.253 6.9 1.002-4.993 4.867 1.179 6.873Z')); c.restore();
}
/** 글자가 maxW 를 넘으면 글자 크기를 줄여서 맞춘다 */
function fit(c, text, font, size, maxW, min = 28) {
  let s = size;
  for (; s > min; s -= 2) { c.font = font.replace('{s}', s); if (c.measureText(text).width <= maxW) break; }
  c.font = font.replace('{s}', s);
  return s;
}
function loadImg(url) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
}

/** 카드 PNG Blob. { name, className, avatarUrl, avatarColor, ev, stats } → Promise<Blob|null> */
export async function drawCardPng({ name, className, avatarUrl, avatarColor, ev, stats }) {
  try { await Promise.all([document.fonts.load(`400 48px Ssurround`, '가나다123'), document.fonts.load(`800 30px Pretendard`, '가나다123')]); } catch { /* 글꼴을 못 받아도 그린다 */ }
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const tier = ev.tier, tone = TONES[ev.main ? ev.main.tone : 'blue'];

  // 바탕 (카드 바깥, 옅은 하늘→분홍)
  let g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#E8F2FF'); g.addColorStop(1, '#FFEAF2');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, y, s, a] of [[110, 120, 30, .8], [980, 200, 22, .7], [80, 1280, 26, .7], [1000, 1330, 34, .8], [990, 760, 18, .6], [70, 640, 20, .6]]) sparkle(c, x, y, s, '#fff', a);

  // 틀(프레임)
  const X = 60, Y = 60, CW = W - 120, CH = 1270, R = 76;
  c.save(); c.shadowColor = 'rgba(60,60,120,.25)'; c.shadowBlur = 50; c.shadowOffsetY = 22;
  rr(c, X, Y, CW, CH, R);
  if (tier === 0) { c.fillStyle = '#E6DDD2'; }
  else if (tier === 1) { c.fillStyle = tone.c; }
  else if (tier === 2) { g = c.createLinearGradient(X, Y, X + CW, Y + CH); g.addColorStop(0, tone.c); g.addColorStop(.35, '#fff'); g.addColorStop(.6, tone.c); g.addColorStop(1, tone.d); c.fillStyle = g; }
  else if (tier === 3) { g = c.createLinearGradient(X, Y, X + CW, Y + CH); [['0', '#FFE08A'], ['.35', '#F2A516'], ['.55', '#FFF1BF'], ['1', '#E5A00F']].forEach(([o, col]) => g.addColorStop(+o, col)); c.fillStyle = g; }
  else { g = c.createConicGradient ? c.createConicGradient(Math.PI * .75, X + CW / 2, Y + CH / 2) : c.createLinearGradient(X, Y, X + CW, Y + CH); ['#ff9cbb', '#ffd85a', '#8edb75', '#72b8ff', '#a99bff', '#ff9cbb'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col)); c.fillStyle = g; }
  c.fill(); c.restore();

  // 안쪽 카드
  const B = tier === 0 ? 10 : 18, ix = X + B, iy = Y + B, iw = CW - B * 2, ih = CH - B * 2;
  g = c.createLinearGradient(0, iy, 0, iy + ih); g.addColorStop(0, tone.t); g.addColorStop(.5, '#FFFFFF'); g.addColorStop(1, '#FFF8F1');
  rr(c, ix, iy, iw, ih, R - B); c.fillStyle = g; c.fill();
  c.save(); rr(c, ix, iy, iw, ih, R - B); c.clip();
  c.fillStyle = tone.t; for (let yy = iy + 40; yy < iy + ih; yy += 64) for (let xx = ix + ((yy / 64) % 2 ? 56 : 24); xx < ix + iw; xx += 64) { c.globalAlpha = .55; c.beginPath(); c.arc(xx, yy, 4, 0, 6.2832); c.fill(); }
  c.globalAlpha = 1;

  // 리본 (대표 칭호)
  const ribText = ev.main ? ev.main.name : '도전 중!';
  c.font = `400 70px ${FONT_D}`;
  const ts = fit(c, ribText, `400 {s}px ${FONT_D}`, 74, 560);
  const rw = Math.min(820, Math.max(420, c.measureText(ribText).width + 190)), rh = 128, rx = W / 2 - rw / 2, ry = 118;
  const ribbonPath = (dy) => { c.beginPath(); c.moveTo(rx, ry + dy); c.lineTo(rx + rw, ry + dy); c.lineTo(rx + rw - 36, ry + dy + rh / 2); c.lineTo(rx + rw, ry + dy + rh); c.lineTo(rx, ry + dy + rh); c.lineTo(rx + 36, ry + dy + rh / 2); c.closePath(); };
  ribbonPath(10); c.fillStyle = tone.d; c.fill();
  ribbonPath(0); c.fillStyle = tone.c; c.fill();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(rx + 40, ry + 10, rw - 80, 6);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `400 ${ts}px ${FONT_D}`; c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowOffsetY = 4; c.shadowBlur = 0;
  c.fillText(ribText, W / 2, ry + rh / 2 + 6); c.shadowColor = 'transparent';
  // 등급 별
  if (tier) { const n = Math.min(4, tier), gap = 62, x0 = W / 2 - ((n - 1) * gap) / 2; for (let i = 0; i < n; i++) star(c, x0 + i * gap, ry + rh + 52, 44, tone.c); }

  // 캐릭터 (둥근 받침 + 그림자)
  const ax = W / 2, ay = 596, ar = 262;
  g = c.createRadialGradient(ax, ay, 20, ax, ay, ar); g.addColorStop(0, '#fff'); g.addColorStop(.7, tone.t); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(ax, ay, ar, 0, 6.2832); c.fill();
  c.fillStyle = 'rgba(140,90,70,.16)'; c.beginPath(); c.ellipse(ax, ay + 178, 150, 19, 0, 0, 6.2832); c.fill();
  if (tier >= 3) { const wr = await loadImg('/assets/art/wreath.webp').catch(() => null); if (wr) c.drawImage(wr, ax - 330, ay - 330 - 6, 660, 660); }
  const img = avatarUrl ? await loadImg(avatarUrl) : null;
  if (img) c.drawImage(img, ax - 270, ay - 270 - 8, 540, 540);
  if (tier >= 4) { const tr = await loadImg('/assets/art/trophy.webp').catch(() => null); if (tr) c.drawImage(tr, ax + 150, ay + 70, 230, 230); }
  else { c.fillStyle = avatarColor || PALETTE[0]; c.beginPath(); c.arc(ax, ay, 150, 0, 6.2832); c.fill(); }

  // 이름 알약 + 반
  c.font = `400 64px ${FONT_D}`;
  const nsz = fit(c, name, `400 {s}px ${FONT_D}`, 66, 640, 34);
  const nw = Math.min(800, c.measureText(name).width + 150), nh = 112, nx = W / 2 - nw / 2, ny = 836;
  c.save(); c.shadowColor = 'rgba(150,100,80,.3)'; c.shadowBlur = 30; c.shadowOffsetY = 12; rr(c, nx, ny, nw, nh, nh / 2); c.fillStyle = '#fff'; c.fill(); c.restore();
  c.fillStyle = '#FF6FA0'; c.beginPath(); c.arc(nx + 52, ny + nh / 2, 14, 0, 6.2832); c.fill();
  c.textAlign = 'left'; c.fillStyle = '#3A3046'; c.font = `400 ${nsz}px ${FONT_D}`; c.fillText(name, nx + 82, ny + nh / 2 + 6);
  if (className) { c.textAlign = 'center'; c.fillStyle = '#8F849C'; c.font = `800 40px ${FONT_B}`; c.fillText(className, W / 2, ny + nh + 50); }

  // 보조 칭호 칩
  const sub = ev.main && ev.second ? ev.second : null;
  if (sub) {
    const tn = TONES[sub.tone]; c.font = `800 34px ${FONT_B}`;
    const sw = c.measureText(sub.name).width + 96, sh = 64, sx = W / 2 - sw / 2, sy = 1036;
    rr(c, sx, sy, sw, sh, sh / 2); c.fillStyle = tn.t; c.fill();
    star(c, sx + 38, sy + sh / 2, 26, tn.c);
    c.textAlign = 'left'; c.fillStyle = tn.d; c.fillText(sub.name, sx + 64, sy + sh / 2 + 3);
  }

  // 숫자 5칸
  const cw = 160, gap = 12, tw = cw * 5 + gap * 4, sx0 = W / 2 - tw / 2, sy0 = 1128;
  CARD_STATS.forEach((s, i) => {
    const tn = TONES[s.tone], x = sx0 + i * (cw + gap);
    rr(c, x, sy0 + 6, cw, 142, 34); c.fillStyle = tn.d; c.globalAlpha = .22; c.fill(); c.globalAlpha = 1;
    rr(c, x, sy0, cw, 142, 34); c.fillStyle = tn.t; c.fill();
    c.textAlign = 'center'; c.fillStyle = tn.d;
    const v = fmt(stats[s.k]); fit(c, v, `400 {s}px ${FONT_D}`, 62, cw - 20, 30); c.fillText(v, x + cw / 2, sy0 + 62);
    c.fillStyle = '#6F647C'; c.font = `800 25px ${FONT_B}`; c.fillText(s.label, x + cw / 2, sy0 + 112);
  });

  // 홀로 번쩍임 (정지 그림) — 비스듬한 흰 띠 + 아주 옅은 무지개
  const gl = c.createLinearGradient(X, Y + CH * .1, X + CW, Y + CH * .75);
  gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(.38, 'rgba(255,255,255,0)'); gl.addColorStop(.47, `rgba(255,255,255,${tier >= 3 ? .5 : .32})`);
  gl.addColorStop(.52, 'rgba(190,170,255,.14)'); gl.addColorStop(.57, 'rgba(120,225,255,.16)'); gl.addColorStop(.66, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fillRect(ix, iy, iw, ih);
  c.restore();

  // 바깥 쪽 작은 이름표 (카드 아래)
  c.textAlign = 'center'; c.fillStyle = '#8F849C'; c.font = `800 30px ${FONT_B}`; c.fillText('말랑 워드 레이스 · 썸어스', W / 2, 1398);
  if (tier >= 2) { sparkle(c, 118, 150, 44, '#fff', .95); sparkle(c, W - 112, 1280, 40, '#fff', .95); }

  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
