// 말랑 워드 레이스 — 게임 결과 카드 (선생님 → 반 단톡방 공유용 PNG). 디자인 v2 "말랑 캐릭터"를 canvas 로 그린다.
// (크림 바탕 + 은은한 번짐, 흰 둥근 카드 + 부드러운 그림자, 검은 테두리 없음, 제목·숫자 = Ssurround, 본문 = Pretendard)
// 학생 이름이 들어가는 건 의도된 것(선생님이 반 단톡에 올림). 우리 서버로 올리는 것은 없다.

const W = 1080, H = 1350;
// sticker.css 토큰과 같은 값
const INK = '#3A3046', SUB = '#8F849C', BG = '#FFF5EA', PAPER = '#FFF8F1', SOFT = '#F7EFE6', LINE = '#F1E6DA';
const PINK = '#FF6FA0', PINK_D = '#E0507F', PINK_T = '#FFE6EF';
const WORD = '#4FA3FF', WORD_D = '#2F7FDB', WORD_T = '#E3F0FF';
const QUIZ = '#FFC23C', QUIZ_D = '#E5A00F', QUIZ_T = '#FFF3D1', QUIZ_INK = '#5B3B00';
const POINT_D = '#B57A00', POINT_T = '#FFF2D6';
// 시상대: 1등 노랑 · 2등 하늘 · 3등 분홍 (위 → 아래 그라데이션, 아래 입체는 진한 색)
const PODIUM = [null,
  { top: '#FFD86B', bot: QUIZ, lip: QUIZ_D, ink: QUIZ_INK },
  { top: '#BFDDFF', bot: '#8EC2FF', lip: WORD_D, ink: '#1F5FAE' },
  { top: '#FFC9DB', bot: '#FF9EBE', lip: PINK_D, ink: '#A3264F' }];
const AVBG = ['#ff9cbb', '#ffb35c', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#f59bd6', '#7fc8f8'];
const PALETTE = ['#ff9cbb', '#ffb35c', '#ffd85a', '#8edb75', '#5fd3be', '#72b8ff', '#a99bff', '#c69472', '#b8bfcc', '#fff3e0'];
const SANS = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
const DISP = 'Ssurround, Pretendard, "Apple SD Gothic Neo", sans-serif';
const WD = ['일', '월', '화', '수', '목', '금', '토'];

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

/* ---------- 글꼴: 카드에 쓰일 글자로 미리 받기 ---------- */
async function loadFonts(text) {
  if (!document.fonts) return;
  const t = String(text || '') + '0123456789명등점P·%+';
  const want = [`400 64px Ssurround`, `800 40px Pretendard`, `700 30px Pretendard`, `500 28px Pretendard`];
  try {
    await Promise.race([
      Promise.all(want.map((f) => document.fonts.load(f, t).catch(() => null))).then(() => document.fonts.ready),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
  } catch { /* 글꼴 없이도 그린다 */ }
}

/* ---------- 캐릭터 그림 (clay.js avatarImage, 실패하면 동그라미) ---------- */
let clayP = null;
async function avatarImg(spec, size = 320) {
  if (!spec || typeof spec !== 'object' || !spec.animal) return null;
  try {
    if (!clayP) clayP = import('/shared/clay.js').catch(() => null);
    const clay = await clayP;
    if (!clay?.avatarImage) return null;
    const url = await Promise.race([clay.avatarImage(spec, size, { mood: 'happy' }), new Promise((r) => setTimeout(() => r(null), 6000))]);
    if (!url) return null;
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch { return null; }
}

/* ---------- 그리기 도구 ---------- */
function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}
// 흰 카드: 둥근 모서리 + 부드러운 그림자 (테두리 없음)
function card(ctx, x, y, w, h, r, fill = '#fff', soft = 1) {
  ctx.save();
  ctx.shadowColor = `rgba(160, 100, 70, ${0.22 * soft})`;
  ctx.shadowBlur = 48 * soft; ctx.shadowOffsetY = 18 * soft;
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
}
// 말랑 입체: 아래쪽에 같은 색 진한 판
function lip(ctx, x, y, w, h, r, fill, dark, d = 10) {
  rr(ctx, x, y + d, w, h, r); ctx.fillStyle = dark; ctx.fill();
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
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
function textW(ctx, text, size, weight = 800, family = SANS) { ctx.font = `${weight} ${size}px ${family}`; return ctx.measureText(String(text)).width; }
function initials(name) { const n = String(name || '?'); return n.length >= 3 ? n.slice(-2) : n.slice(0, 2); }

// 그림의 투명한 여백만 잘라 낸 실제 그림 칸 (스티커 테두리는 그대로 둔다)
function opaqueBox(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  try {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data;
    let l = w, t = h, r = -1, b = -1;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 10) { if (i < l) l = i; if (i > r) r = i; if (y < t) t = y; if (y > b) b = y; }
    if (r < 0) return { sx: 0, sy: 0, sw: w, sh: h };
    const p = 2; l = Math.max(0, l - p); t = Math.max(0, t - p); r = Math.min(w - 1, r + p); b = Math.min(h - 1, b + p);
    return { sx: l, sy: t, sw: r - l + 1, sh: b - t + 1 };
  } catch { return { sx: 0, sy: 0, sw: w, sh: h }; }
}
// 캐릭터: 손그림 스티커 그림을 자르지 않고 그림자 타원 위에 크게 세운다. 그림이 없으면 색 동그라미 + 이름 글자.
// footY = 발 높이, th = 그림 높이, maxW = 넘으면 안 되는 너비 → 그림 맨 위 y 를 돌려준다
function drawAvatar(ctx, img, cx, footY, th, maxW, who) {
  const sw0 = Math.min(maxW * .8, th * .95);
  const g = ctx.createRadialGradient(cx, footY, 0, cx, footY, sw0 / 2);
  g.addColorStop(0, 'rgba(140, 90, 70, .28)'); g.addColorStop(1, 'rgba(140, 90, 70, 0)');
  ctx.save(); ctx.translate(cx, footY); ctx.scale(1, .2); ctx.translate(-cx, -footY);
  ctx.beginPath(); ctx.arc(cx, footY, sw0 / 2, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  if (img) {
    const b = opaqueBox(img);
    let h = th, w = (b.sw / b.sh) * h;
    if (w > maxW) { w = maxW; h = (b.sh / b.sw) * w; }
    const top = footY - h * .97;
    ctx.drawImage(img, b.sx, b.sy, b.sw, b.sh, cx - w / 2, top, w, h);
    return top;
  }
  const a = who.avatar && typeof who.avatar === 'object' ? who.avatar : null;
  const col = a ? (typeof a.color === 'string' && /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : PALETTE[Number(a.color) || 0] || PALETTE[0]) : AVBG[hash(who.name) % AVBG.length];
  const r = Math.min(th, maxW) * .42, cy = footY - r - 4;
  ctx.save();
  ctx.shadowColor = 'rgba(160, 100, 70, .25)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  ctx.restore();
  drawText(ctx, initials(who.name), cx, cy + r * .3, r * 1.6, Math.round(r * .8), { family: DISP, weight: 400, align: 'center', color: '#fff' });
  return cy - r;
}

function dateLine(at) {
  const d = new Date(at || Date.now());
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]}) · ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}

function background(ctx) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  const blob = (x, y, r, c) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(-80, -60, 620, 'rgba(255, 214, 229, .85)');
  blob(W + 60, -40, 520, 'rgba(217, 246, 234, .8)');
  blob(W + 80, H + 40, 680, 'rgba(213, 235, 255, .85)');
  blob(-60, H * .62, 380, 'rgba(255, 243, 209, .7)');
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
    '말랑 워드 레이스 많이 틀린 단어 모두 잘 맞혔어요 다시 외워 봐요 참가 문제 반 정답률 준 포인트 명 개 등 틀림 썸어스 결과 팀전 개인전 SUMUS 기록된 학생이 없어요 우리 반'].join(' ');
  const [, ...imgs] = await Promise.all([loadFonts(allText), ...podium.map((p) => avatarImg(p.avatar))]);

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  background(ctx);

  const M = 64; // 바깥 여백
  // ── 머리: 브랜드 칩 (흰 알약 + 분홍 마크) ──
  const brand = '말랑 워드 레이스';
  const bw = textW(ctx, brand, 32, 400, DISP) + 104;
  card(ctx, M, 56, bw, 68, 34, '#fff', .6);
  rr(ctx, M + 10, 66, 48, 48, 16); ctx.fillStyle = PINK_T; ctx.fill();
  drawText(ctx, 'S', M + 34, 102, 40, 32, { family: DISP, weight: 400, align: 'center', color: PINK_D });
  drawText(ctx, brand, M + 72, 102, bw - 86, 32, { family: DISP, weight: 400 });
  // 오른쪽: 개인전/팀전 (옅은 알약)
  const team = g.mode === 'team';
  const mode = team ? '팀전' : '개인전';
  const mw = textW(ctx, mode, 28, 800) + 48;
  rr(ctx, W - M - mw, 62, mw, 56, 28); ctx.fillStyle = team ? QUIZ_T : WORD_T; ctx.fill();
  drawText(ctx, mode, W - M - mw / 2, 100, mw - 20, 28, { align: 'center', color: team ? '#9A6A00' : WORD_D });

  // 반 이름 · 날짜 · 게임 제목
  drawText(ctx, data.className || '우리 반', M, 222, W - M * 2, 84, { family: DISP, weight: 400, min: 44 });
  drawText(ctx, dateLine(g.at), M, 270, W - M * 2, 30, { weight: 700, color: SUB, min: 22 });
  const title = g.title || '워드 레이스';
  const tf = fit(ctx, title, W - M * 2 - 64, 34, { weight: 800, min: 22 });
  const tw = Math.min(W - M * 2, ctx.measureText(tf.text).width + 64);
  rr(ctx, M, 294, tw, 60, 30); ctx.fillStyle = PINK_T; ctx.fill();
  drawText(ctx, tf.text, M + 32, 335, tw - 64, tf.size, { weight: 800, color: PINK_D });

  // ── 시상대 ──
  const top = 372;
  const hasMissed = missed.length > 0;
  const rowH = missed.length >= 5 ? 50 : 56;
  const boxH = hasMissed ? 116 + missed.length * rowH + 18 : 0;
  const boxY = H - 112 - boxH;
  const stageBottom = hasMissed ? boxY - 46 : 990;
  const big = stageBottom - top >= 620;
  const colW = 292, gap = 24;
  const cx = [W / 2 - colW - gap, W / 2, W / 2 + colW + gap]; // 2등, 1등, 3등 자리
  const order = [1, 0, 2]; // 자리 → podium 배열 index
  const blockH = big ? [230, 176, 140] : [150, 116, 92]; // 1등, 2등, 3등 단 높이
  const avH = big ? [300, 250, 250] : [210, 172, 172]; // 캐릭터 그림 높이
  for (let slot = 0; slot < 3; slot++) {
    const place = order[slot];
    const p = podium[place];
    if (!p) continue;
    const rank = p.rank || place + 1;
    const pc = PODIUM[Math.min(3, Math.max(1, rank))];
    const bh = blockH[place];
    const by = stageBottom - bh;
    const x0 = cx[slot] - colW / 2;
    // 단: 위 → 아래 그라데이션 + 아래 입체
    rr(ctx, x0, by + 10, colW, bh, 26); ctx.fillStyle = pc.lip; ctx.fill();
    const gr = ctx.createLinearGradient(0, by, 0, by + bh);
    gr.addColorStop(0, pc.top); gr.addColorStop(1, pc.bot);
    rr(ctx, x0, by, colW, bh, 26); ctx.fillStyle = gr; ctx.fill();
    // 등수: 흰 반투명 동그라미 안
    const rd = Math.min(place === 0 ? 56 : 46, bh / 2 - 10);
    const ry = by + Math.min(bh / 2, rd + 22);
    ctx.beginPath(); ctx.arc(cx[slot], ry, rd, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, .55)'; ctx.fill();
    drawText(ctx, `${rank}등`, cx[slot], ry + rd * .3, rd * 1.7, Math.round(rd * .8), { family: DISP, weight: 400, align: 'center', color: pc.ink });
    // 이름 (흰 이름표) · 점수
    const nameSize = place === 0 ? 40 : 34;
    const nf = fit(ctx, p.name || '?', colW - 56, nameSize, { weight: 800, min: 20 });
    const nw = ctx.measureText(nf.text).width + 44;
    const plateH = nf.size + 24, plateY = by - 30 - plateH;
    card(ctx, cx[slot] - nw / 2, plateY, nw, plateH, plateH / 2, '#fff', .45);
    drawText(ctx, nf.text, cx[slot], plateY + plateH / 2 + nf.size * .36, colW - 56, nf.size, { align: 'center', weight: 800 });
    const lineY = plateY - 18;
    pair(ctx, cx[slot], lineY, colW - 10, p.score != null ? `${fmt(p.score)}점` : '', p.points > 0 ? `+${fmt(p.points)}P` : '');
    // 캐릭터 (점수 줄 위에 세움)
    const footY = lineY - 40;
    const topY = drawAvatar(ctx, imgs[place], cx[slot], footY, avH[place], colW - 30, p);
    if (place === 0) drawCrown(ctx, cx[slot] + 64, Math.max(300, topY + 8));
  }
  if (!podium.length) drawText(ctx, '기록된 학생이 없어요', W / 2, (top + stageBottom) / 2, W - M * 2, 40, { align: 'center', color: SUB });

  // ── 많이 틀린 단어 TOP 5 / 또는 숫자 요약 ──
  if (hasMissed) {
    const y0 = boxY;
    card(ctx, M, y0, W - M * 2, boxH, 34);
    // 머리
    lip(ctx, M + 30, y0 + 28, 56, 56, 18, PINK, PINK_D, 5);
    drawText(ctx, '!', M + 58, y0 + 70, 40, 38, { family: DISP, weight: 400, align: 'center', color: '#fff' });
    drawText(ctx, `많이 틀린 단어 TOP ${missed.length}`, M + 104, y0 + 70, 600, 36, { family: DISP, weight: 400 });
    drawText(ctx, '다시 외워 봐요!', W - M - 34, y0 + 68, 300, 25, { weight: 700, color: SUB, align: 'right' });
    const rowTop = y0 + 110;
    missed.forEach((m, i) => {
      const y = rowTop + i * rowH;
      if (i) { ctx.fillStyle = LINE; ctx.fillRect(M + 30, y - 1, W - M * 2 - 60, 2); }
      const mid = y + rowH / 2;
      // 번호
      ctx.beginPath(); ctx.arc(M + 56, mid, 19, 0, Math.PI * 2); ctx.fillStyle = i === 0 ? QUIZ : SOFT; ctx.fill();
      drawText(ctx, String(i + 1), M + 56, mid + 9, 30, 24, { family: DISP, weight: 400, align: 'center', color: i === 0 ? QUIZ_INK : SUB });
      // 단어 · 뜻
      const right = W - M - 34;
      const tag = m.of ? `${m.wrong}/${m.of}명` : `${m.wrong}명`;
      const tagW = textW(ctx, tag, 24, 800) + 30;
      const wf = drawText(ctx, m.word, M + 92, mid + 12, 330, 34, { weight: 800, min: 22 });
      const wW = Math.min(330, textW(ctx, wf.text, wf.size, 800));
      drawText(ctx, m.meaning || '', M + 92 + wW + 18, mid + 10, right - tagW - 22 - (M + 92 + wW + 18), 27, { weight: 500, color: SUB, min: 18 });
      // 틀린 수 칩
      rr(ctx, right - tagW, mid - 19, tagW, 38, 19); ctx.fillStyle = PINK_T; ctx.fill();
      drawText(ctx, tag, right - tagW / 2, mid + 9, tagW - 12, 24, { align: 'center', color: PINK_D });
    });
  } else {
    const st = data.stats || {};
    const items = [
      ['참가', `${fmt(g.players || podium.length)}명`],
      ['문제', `${fmt(g.questions || 0)}개`],
      ['반 정답률', st.rate != null ? `${st.rate}%` : '—'],
      ['준 포인트', `${fmt(st.given || 0)}P`],
    ];
    const y0 = 1040, w4 = (W - M * 2 - 3 * 20) / 4;
    items.forEach(([k, v], i) => {
      const x = M + i * (w4 + 20);
      card(ctx, x, y0, w4, 150, 28, i === 3 ? POINT_T : '#fff', .8);
      // Ssurround 에는 '—' 글자 모양이 없어서 빈 값은 본문 글꼴로
      drawText(ctx, v, x + w4 / 2, y0 + 82, w4 - 24, 50, v === '—' ? { weight: 700, align: 'center', color: SUB } : { family: DISP, weight: 400, align: 'center', color: i === 3 ? POINT_D : INK });
      drawText(ctx, k, x + w4 / 2, y0 + 122, w4 - 24, 24, { weight: 700, align: 'center', color: SUB });
    });
  }

  // ── 바닥 ──
  const foot = `참가 ${fmt(g.players || podium.length)}명 · 문제 ${fmt(g.questions || 0)}개${data.stats?.rate != null ? ` · 반 정답률 ${data.stats.rate}%` : ''}`;
  drawText(ctx, foot, M, H - 50, W - M * 2 - 200, 25, { weight: 700, color: SUB });
  drawText(ctx, 'SUMUS', W - M, H - 48, 200, 34, { family: DISP, weight: 400, align: 'right', color: PINK });

  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  return { canvas: cv, blob };
}

// 가운데 맞춘 두 조각 글자: 앞은 회색(점수), 뒤는 금색(포인트)
function pair(ctx, cx, y, maxW, a, b) {
  let size = 27;
  const meas = () => {
    ctx.font = `700 ${size}px ${SANS}`; const wa = a ? ctx.measureText(a).width : 0;
    ctx.font = `800 ${size}px ${SANS}`; const wb = b ? ctx.measureText(b).width : 0;
    return { wa, wb, w: wa + wb + (a && b ? 14 : 0) };
  };
  let m = meas();
  while (m.w > maxW && size > 18) { size -= 2; m = meas(); }
  let x = cx - m.w / 2;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (a) { ctx.font = `700 ${size}px ${SANS}`; ctx.fillStyle = SUB; ctx.fillText(a, x, y); x += m.wa + 14; }
  if (b) { ctx.font = `800 ${size}px ${SANS}`; ctx.fillStyle = POINT_D; ctx.fillText(b, x, y); }
}

// 1등 왕관 (캐릭터 머리 옆에 살짝 기울여서)
function drawCrown(ctx, x, y) {
  const w = 78, h = 52;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(.22); ctx.translate(-w / 2, -h / 2);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(6, h - 6); ctx.lineTo(0, 10); ctx.lineTo(22, 26); ctx.lineTo(w / 2, 0); ctx.lineTo(w - 22, 26); ctx.lineTo(w, 10); ctx.lineTo(w - 6, h - 6); ctx.closePath();
  };
  ctx.translate(0, 5); path(); ctx.fillStyle = QUIZ_D; ctx.fill();
  ctx.translate(0, -5); path(); ctx.fillStyle = QUIZ; ctx.fill();
  ctx.beginPath(); ctx.arc(w / 2, 4, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}

export const CARD_SIZE = { w: W, h: H };
