// V13.286 렉 확인 표시(주소에 ?arenafps를 붙였을 때만). 전투 화면 왼쪽 위에 화면 빠르기 · 가장 길게 멈춘 순간과 그때 쓴 스킬 · 품질 단계를 보여 준다.
//   서버로 아무것도 보내지 않는다. 평소에는 이 파일을 받지도 않는다. 끄기: ?arenafps=0
const TIER = ['최저', '낮음', '중간', '높음'], KEEP_MS = 5000;
export function fpsBadge(host, stage) {
  const box = document.createElement('div'); box.className = 'ar-fps'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:absolute;left:6px;top:96px;z-index:30;padding:5px 7px;border-radius:6px;background:rgba(0,0,0,.72);color:#fff;font:600 11px/1.45 var(--font);white-space:pre;pointer-events:none;contain:content'; host.appendChild(box);
  let raf = 0, last = 0, shown = 0, frames = [], worst = [], n33 = 0, n50 = 0, secs = 0, cast = { name: '', at: -1e9 };
  const ms = v => `${Math.round(v)}ms`;
  function draw(now) {
    const st = stage(), s = st?.stats; frames = frames.filter(f => now - f.t < KEEP_MS);
    const sum = frames.reduce((a, f) => a + f.d, 0), top = frames.reduce((a, f) => f.d > a.d ? f : a, { d: 0 }), cv = host.querySelector('.ar-cv');
    box.textContent = [`${sum ? Math.round(frames.length / sum * 1000) : '-'}fps · 품질 ${TIER[st?.tier] ?? '-'} · ${cv ? `${cv.width}×${cv.height} (배율 ${devicePixelRatio})` : ''}`,
      `최근 5초 가장 긴 화면 ${ms(top.d)}${top.name ? ` (${top.name})` : ''}`,
      `33ms↑ ${n33} · 50ms↑ ${n50} / ${Math.round(secs)}초`,
      ...worst.map((f, i) => `${i + 1}. ${ms(f.d)} · 계산 ${ms(f.js)} · ${f.name || '-'}${f.first ? ' (첫 번째)' : ''}`),
      s?.tierLog?.length ? `단계 ${s.tierLog.join(' ')}` : ''].filter(Boolean).join('\n');
  }
  const used = new Set();
  function tick(now) {
    if (!box.isConnected) return;
    raf = requestAnimationFrame(tick);
    const d = last ? now - last : 0, s = stage()?.stats; last = now;
    if (!s?.fightAt || d <= 0 || d > 2000) return;
    secs += d / 1000; if (d > 33.4) n33++; if (d > 50) n50++;
    // js: 바로 앞 화면을 그리는 데 쓴 계산 시간. 이 값이 작은데 화면이 길면 그래픽 쪽이 느린 것이다.
    const f = { t: now, d, js: s.js || 0, name: now - cast.at < 1200 ? cast.name : '', first: now - cast.at < 1200 && cast.first }; frames.push(f);
    if (d > 33.4) { worst.push(f); worst.sort((a, b) => b.d - a.d); worst.length = Math.min(worst.length, 3); }
    if (now - shown > 500) { shown = now; draw(now); }
  }
  raf = requestAnimationFrame(tick);
  return { cast(name) { if (name) { cast = { name, at: performance.now(), first: !used.has(name) }; used.add(name); } }, close() { cancelAnimationFrame(raf); box.remove(); } };
}
