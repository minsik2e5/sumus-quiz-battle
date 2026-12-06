// 말랑 워드 레이스 — 게임 결과 카드 (선생님 → 반 단톡방 공유용 PNG). 스티커북 디자인을 canvas 로 그린다.
// 학생 이름이 들어가는 건 의도된 것(선생님이 반 단톡에 올림). 우리 서버로 올리는 것은 없다.

const W = 1080, H = 1350;
const INK = '#2B2433', MUTED = '#6E6578', BG = '#FFF7EC', DOT = '#EADCC6', PAPER = '#FBF3E7', RULE = '#EFE3D2';
const PINK = '#FF4F7B', PINK_T = '#FFE3EA', WORD = '#3D7BF5', WORD_T = '#E3ECFE', QUIZ = '#F5B400', QUIZ_T = '#FFF1C7';
const POINT = '#E8A317', POINT_D = '#9A6A06';
const MEDAL = [null, { c: '#FFD43B', t: '#FFF1C7' }, { c: '#DDE3EA', t: '#F2F4F8' }, { c: '#F0B27A', t: '#FBE6D3' }];
const SOFT = ['#ff9cbb', '#ffb35c', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#f59bd6', '#7fc8f8'];
const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
const SANS = '"Pretendard Variable", Pretendard, system-ui, sans-serif';
const JUA = 'Jua, "Pretendard Variable", Pretendard, sans-serif';
const WD = ['일', '월', '화', '수', '목', '금', '토'];

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

/* ---------- 글꼴: 카드에 쓰일 글자로 미리 받기 (Pretendard·Jua 는 글자 묶음별로 나뉘어 있음) ---------- */
async function loadFonts(text) {
  if (!document.fonts) return;
  const t = String(text || '') + '0123456789명등점P·%+';
  const want = [
    `400 64px Jua`, `800 40px "Pretendard Variable"`, `700 30px "Pretendard Variable"`, `600 28px "Pretendard Variable"`,
  ];
  try {
    await Promise.race([
      Promise.all(want.map((f) => document.fonts.load(f, t).catch(() => null))).then(() => document.fonts.ready),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
  } catch { /* 글꼴 없이도 그린다 */ }
}

/* ---------- 아바타 그림 (clay.js avatarImage, 실패하면 동그라미) ---------- */
let clayP = null;
async function avatarImg(spec, size = 256) {
  if (!spec || typeof spec !== 'object' || !spec.animal) return null;
  try {
    if (!clayP) clayP = import('/shared/clay.js').catch(() => null);
    const clay = await clayP;
    if (!clay?.avatarImage) return null;
    const url = await Promise.race([clay.avatarImage(spec, size), new Promise((r) => setTimeout(() => r(null), 6000))]);
    if (!url) return null;
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch { return null; }
}

/* ---------- 그리기 도구 ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// 스티커 카드: 2px 테두리 + 아래로 단색 그림자 (캔버스 크기에 맞춰 3px/8px)
function sticker(ctx, x, y, w, h, r, fill, lift = 8) {
  rr(ctx, x, y + lift, w, h, r); ctx.fillStyle = INK; ctx.fill();
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
}
// 글자가 칸에 들어가게: 크기를 줄이다가 그래도 넘치면 말줄임
function fit(ctx, text, maxW, size, { weight = 800, family = SANS, min = 18 } = {}) {
  let s = size;
  const set = () => { ctx.font = `${weight} ${s}px ${family}`; };
  set();
  while (ctx.measureText(text).width > maxW && s > min) { s -= 2; set(); }
  let t = String(text);
  if (ctx.measureText(t).width > maxW) {
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    t += '…';
  }
  return { text: t, size: s };
}
function drawText(ctx, text, x, y, maxW, size, opts = {}) {
  const f = fit(ctx, text, maxW, size, opts);
  ctx.fillStyle = opts.color || INK;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.base || 'alphabetic';
  ctx.fillText(f.text, x, y);
  return f;
}
function initials(name) { const n = String(name || '?'); return n.length >= 3 ? n.slice(-2) : n.slice(0, 2); }

function drawAvatar(ctx, img, cx, cy, d, who) {
  const r = d / 2;
  const a = who.avatar && typeof who.avatar === 'object' ? who.avatar : null;
  const col = a ? (typeof a.color === 'string' && /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : PALETTE[Number(a.color) || 0] || PALETTE[0]) : SOFT[hash(who.name) % SOFT.length];
  // 받침 원
  ctx.beginPath(); ctx.arc(cx, cy + 6, r, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = img ? '#fff' : col; ctx.fill();
  if (img) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
    const s = d * 1.12;
    ctx.drawImage(img, cx - s / 2, cy - s / 2 + d * .04, s, s);
    ctx.restore();
  } else {
    drawText(ctx, initials(who.name), cx, cy + d * .13, d * .8, Math.round(d * .36), { family: JUA, weight: 400, align: 'center', color: INK });
  }
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
}

function dateLine(at) {
  const d = new Date(at || Date.now());
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]}) · ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}

/**
 * 카드 그리기.
 * data = { className, game:{title, at, mode, players, questions}, podium:[{rank, name, avatar, score, points}],
 *          missed:[{word, meaning, wrong, of}] | null, stats:{rate, given} }
 * → { canvas, blob }
 */
export async function renderResultCard(data) {
  const g = data.game || {};
  const podium = (data.podium || []).slice(0, 3);
  const missed = Array.isArray(data.missed) ? data.missed.filter((m) => m && m.word && m.wrong > 0).slice(0, 5) : [];
  const allText = [data.className, g.title, dateLine(g.at), ...podium.map((p) => p.name), ...missed.flatMap((m) => [m.word, m.meaning]),
    '말랑 워드 레이스 많이 틀린 단어 모두 잘 맞혔어요 참가 문제 반 정답률 준 포인트 명 개 등 틀림 썸어스 결과 팀전 개인전 SUMUS'].join(' ');
  const [, ...imgs] = await Promise.all([loadFonts(allText), ...podium.map((p) => avatarImg(p.avatar))]);

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // 배경 + 점무늬
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = DOT;
  for (let y = 18; y < H; y += 36) for (let x = 18; x < W; x += 36) { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); }

  const M = 64; // 바깥 여백
  // ── 머리: 브랜드 칩 ──
  ctx.font = `400 34px ${JUA}`;
  const brand = '말랑 워드 레이스';
  const bw = ctx.measureText(brand).width + 96;
  sticker(ctx, M, 56, bw, 64, 32, '#fff', 5);
  // 작은 S 마크
  ctx.beginPath(); ctx.arc(M + 34, 88, 20, 0, Math.PI * 2); ctx.fillStyle = PINK; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  drawText(ctx, 'S', M + 34, 100, 30, 26, { family: JUA, weight: 400, align: 'center', color: '#fff' });
  drawText(ctx, brand, M + 66, 100, bw - 80, 34, { family: JUA, weight: 400 });
  // 오른쪽: 개인전/팀전
  const mode = g.mode === 'team' ? '팀전' : '개인전';
  ctx.font = `800 28px ${SANS}`;
  const mw = ctx.measureText(mode).width + 44;
  sticker(ctx, W - M - mw, 60, mw, 56, 28, g.mode === 'team' ? QUIZ_T : WORD_T, 4);
  drawText(ctx, mode, W - M - mw / 2, 98, mw - 20, 28, { align: 'center', color: INK });

  // 반 이름 · 날짜 · 게임 제목
  drawText(ctx, data.className || '우리 반', M, 204, W - M * 2, 84, { family: JUA, weight: 400, min: 44 });
  drawText(ctx, dateLine(g.at), M, 252, W - M * 2, 32, { weight: 600, color: MUTED, min: 22 });
  // 제목 띠
  const title = g.title || '워드 레이스';
  const tf = fit(ctx, title, W - M * 2 - 60, 36, { weight: 800, min: 22 });
  const tw = Math.min(W - M * 2, ctx.measureText(tf.text).width + 60);
  sticker(ctx, M, 278, tw, 62, 20, PINK_T, 5);
  drawText(ctx, tf.text, M + 30, 321, tw - 60, tf.size, { weight: 800 });

  // ── 시상대 ──
  const top = 360;
  const hasMissed = missed.length > 0;
  // 틀린 단어 상자는 줄 수만큼만 → 남는 높이로 시상대 크기를 고른다
  const rowH = missed.length >= 5 ? 48 : 54;
  const boxH = hasMissed ? 112 + missed.length * rowH + 14 : 0;
  const boxY = H - 112 - boxH;
  const stageBottom = hasMissed ? boxY - 44 : 990;
  const big = stageBottom - top >= 620;
  const colW = 300, gap = 22;
  const cx = [W / 2 - colW - gap, W / 2, W / 2 + colW + gap]; // 2등, 1등, 3등 자리
  const order = [1, 0, 2]; // 자리 → podium 배열 index
  const blockH = big ? [230, 170, 130] : [150, 112, 86]; // 1등, 2등, 3등 단 높이
  const avD = big ? [220, 180, 180] : [170, 140, 140];
  for (let slot = 0; slot < 3; slot++) {
    const place = order[slot];
    const p = podium[place];
    if (!p) continue;
    const rank = p.rank || place + 1;
    const md = MEDAL[Math.min(3, Math.max(1, rank))];
    const bh = blockH[place];
    const by = stageBottom - bh;
    // 단 + 등수
    sticker(ctx, cx[slot] - colW / 2, by, colW, bh, 22, md.c, 8);
    const nf = Math.min(place === 0 ? 96 : 80, bh - 14);
    drawText(ctx, String(rank), cx[slot], by + bh / 2 + nf * .36, colW - 40, nf, { family: JUA, weight: 400, align: 'center' });
    // 이름
    const nameY = by - 24;
    drawText(ctx, p.name || '?', cx[slot], nameY, colW - 10, place === 0 ? 46 : 40, { align: 'center', min: 22 });
    // 점수 · 받은 포인트
    const lineY = nameY - (place === 0 ? 54 : 48);
    pair(ctx, cx[slot], lineY, colW - 10, p.score != null ? `${fmt(p.score)}점` : '', p.points > 0 ? `+${fmt(p.points)}P` : '');
    // 캐릭터
    const ay = lineY - 42 - avD[place] / 2;
    drawAvatar(ctx, imgs[place], cx[slot], ay, avD[place], p);
    if (place === 0) drawCrown(ctx, cx[slot], ay - avD[place] / 2 - 14);
  }
  if (!podium.length) drawText(ctx, '기록된 학생이 없어요', W / 2, (top + stageBottom) / 2, W - M * 2, 40, { align: 'center', color: MUTED });
  // 바닥 선
  ctx.fillStyle = INK; ctx.fillRect(M, stageBottom + 8, W - M * 2, 4);

  // ── 많이 틀린 단어 TOP 5 / 또는 숫자 요약 ──
  if (hasMissed) {
    const y0 = boxY;
    sticker(ctx, M, y0, W - M * 2, boxH, 28, '#fff', 8);
    // 머리
    rr(ctx, M + 28, y0 + 26, 54, 54, 16); ctx.fillStyle = PINK; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    drawText(ctx, '!', M + 55, y0 + 68, 40, 40, { family: JUA, weight: 400, align: 'center', color: '#fff' });
    drawText(ctx, `많이 틀린 단어 TOP ${missed.length}`, M + 98, y0 + 68, 600, 38, { family: JUA, weight: 400 });
    drawText(ctx, '다시 외워 봐요!', W - M - 30, y0 + 66, 300, 26, { weight: 700, color: MUTED, align: 'right' });
    const rowTop = y0 + 104;
    missed.forEach((m, i) => {
      const y = rowTop + i * rowH;
      if (i) { ctx.fillStyle = RULE; ctx.fillRect(M + 28, y - 2, W - M * 2 - 56, 2); }
      const mid = y + rowH / 2;
      // 번호
      ctx.beginPath(); ctx.arc(M + 52, mid, 18, 0, Math.PI * 2); ctx.fillStyle = i === 0 ? QUIZ : PAPER; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      drawText(ctx, String(i + 1), M + 52, mid + 9, 30, 26, { family: JUA, weight: 400, align: 'center' });
      // 단어 · 뜻
      const right = W - M - 30;
      const tag = m.of ? `${m.wrong}/${m.of}명` : `${m.wrong}명`;
      ctx.font = `800 26px ${SANS}`;
      const tagW = ctx.measureText(tag).width + 28;
      const wf = drawText(ctx, m.word, M + 88, mid + 12, 330, 36, { weight: 800, min: 22 });
      const wW = Math.min(330, (ctx.font = `800 ${wf.size}px ${SANS}`, ctx.measureText(wf.text).width));
      drawText(ctx, m.meaning || '', M + 88 + wW + 18, mid + 10, right - tagW - 22 - (M + 88 + wW + 18), 28, { weight: 600, color: MUTED, min: 18 });
      // 틀린 수 칩
      rr(ctx, right - tagW, mid - 19, tagW, 38, 19); ctx.fillStyle = PINK_T; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = PINK; ctx.stroke();
      drawText(ctx, tag, right - tagW / 2, mid + 9, tagW - 12, 25, { align: 'center', color: '#D63460' });
    });
  } else {
    const st = data.stats || {};
    const items = [
      ['참가', `${fmt(g.players || podium.length)}명`],
      ['문제', `${fmt(g.questions || 0)}개`],
      ['반 정답률', st.rate != null ? `${st.rate}%` : '—'],
      ['준 포인트', `${fmt(st.given || 0)}P`],
    ];
    const y0 = 1040, w4 = (W - M * 2 - 3 * 18) / 4;
    items.forEach(([k, v], i) => {
      const x = M + i * (w4 + 18);
      sticker(ctx, x, y0, w4, 150, 24, i === 3 ? '#FDF0D3' : '#fff', 6);
      drawText(ctx, v, x + w4 / 2, y0 + 82, w4 - 24, 52, { family: JUA, weight: 400, align: 'center', color: i === 3 ? POINT_D : INK });
      drawText(ctx, k, x + w4 / 2, y0 + 124, w4 - 24, 26, { weight: 700, align: 'center', color: MUTED });
    });
  }

  // ── 바닥 ──
  const foot = `참가 ${fmt(g.players || podium.length)}명 · 문제 ${fmt(g.questions || 0)}개${data.stats?.rate != null ? ` · 반 정답률 ${data.stats.rate}%` : ''}`;
  drawText(ctx, foot, M, H - 50, W - M * 2 - 200, 26, { weight: 700, color: MUTED });
  drawText(ctx, 'SUMUS', W - M, H - 48, 200, 34, { family: JUA, weight: 400, align: 'right', color: PINK });

  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  return { canvas: cv, blob };
}

// 가운데 맞춘 두 조각 글자: 앞은 회색(점수), 뒤는 금색(포인트)
function pair(ctx, cx, y, maxW, a, b) {
  let size = 28;
  const meas = () => {
    ctx.font = `700 ${size}px ${SANS}`; const wa = a ? ctx.measureText(a).width : 0;
    ctx.font = `800 ${size}px ${SANS}`; const wb = b ? ctx.measureText(b).width : 0;
    return { wa, wb, w: wa + wb + (a && b ? 14 : 0) };
  };
  let m = meas();
  while (m.w > maxW && size > 18) { size -= 2; m = meas(); }
  let x = cx - m.w / 2;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (a) { ctx.font = `700 ${size}px ${SANS}`; ctx.fillStyle = MUTED; ctx.fillText(a, x, y); x += m.wa + 14; }
  if (b) { ctx.font = `800 ${size}px ${SANS}`; ctx.fillStyle = POINT_D; ctx.fillText(b, x, y); }
}

function drawCrown(ctx, x, y) {
  const w = 86, h = 56;
  ctx.save();
  ctx.translate(x - w / 2, y - h / 2);
  ctx.beginPath();
  ctx.moveTo(4, h - 6); ctx.lineTo(0, 10); ctx.lineTo(24, 28); ctx.lineTo(w / 2, 0); ctx.lineTo(w - 24, 28); ctx.lineTo(w, 10); ctx.lineTo(w - 4, h - 6); ctx.closePath();
  ctx.fillStyle = QUIZ; ctx.fill(); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

export const CARD_SIZE = { w: W, h: H };
