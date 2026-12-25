// 오늘의 리그 + SUMUS RECORD (선생님 화면 공용 — session-bar.js 가 불러옴)
// - 리그: 한 판이 끝날 때마다 서버가 순위로 리그 점수를 기록. 이 창에서 누적 순위·판 목록·반영 여부·최종 정산·CSV.
// - SUMUS RECORD: 게임별 역대 최고 기록을 이 PC 브라우저(localStorage)에 영구 저장. 깨지면 빵빠레 + 학생 폰에도 축하.
(() => {
  if (window.__sumusLeague) return; window.__sumusLeague = true;
  let sess = null; try { sess = JSON.parse(sessionStorage.getItem('sumus-sess') || 'null'); } catch (e) {}
  if (!sess || typeof socket === 'undefined') return;
  const cur = window.SUMUS_GAMES ? SUMUS_GAMES.cur().id : location.pathname.startsWith('/mg') ? 'mg' : location.pathname.startsWith('/jr') ? 'jr' : location.pathname.startsWith('/bk') ? 'bk' : 'quiz';
  const LKEY = 'sumus-league:' + sess.pin + ':' + sess.key, RKEY = 'sumus-records';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const muted = () => localStorage.getItem('sumus-island-mute') === '1' || localStorage.getItem('sumus-island-mute') === 'true';
  let league = load(LKEY, { rounds: [], standings: [] });

  /* ── 스타일 ── */
  const css = document.createElement('style');
  css.textContent = `
  #lgBtn{border:0;cursor:pointer;font:inherit;font-weight:800;font-size:13px;line-height:1;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,.12);color:#ffe79a;white-space:nowrap}
  #lgBtn:hover{background:rgba(255,255,255,.22)}
  #lgOv{position:fixed;inset:0;z-index:90;background:rgba(24,20,56,.72);backdrop-filter:blur(4px);display:none;font-family:Pretendard,'Malgun Gothic',sans-serif;color:#3A3046}
  #lgOv.on{display:grid;place-items:center}
  #lgOv .box{width:min(1180px,94vw);height:min(760px,90vh);background:#fff;border-radius:30px;border:0;box-shadow:0 10px 0 #EFE2D4,0 30px 80px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden}
  #lgOv header{display:flex;align-items:center;gap:12px;padding:22px 24px 26px;min-height:96px;color:#3A3046;background:url(/img/deco/league.webp) right center/auto 100% no-repeat,linear-gradient(#d9c3f6,#e1c7f4 10%,#eecdf1 20%,#fbcfee 30%,#ffcfe4 40%,#ffd2dd 50%,#fedad6 60%,#fee2d5 70%,#ffead3 78%,#ffedd4 83.5%,#cdf7f4 84%,#c4f8f9 86%,#c6f8fa 95%,#cdf8f9)}
  #lgOv header h2{margin:0;font-size:30px;font-weight:400;font-family:Ssurround,Pretendard,sans-serif;letter-spacing:0;color:#fff;-webkit-text-stroke:6px #3A3046;paint-order:stroke fill;text-shadow:0 4px 0 #3A3046}
  #lgOv header small{color:#5a4d6b;font-weight:800;background:rgba(255,255,255,.9);border-radius:999px;padding:5px 12px;box-shadow:0 3px 0 #EFE2D4}
  #lgOv header .sp{flex:1}
  #lgOv .x{border:0;background:#fff;color:#3A3046;border-radius:14px;width:44px;height:44px;font-size:20px;font-weight:900;cursor:pointer;box-shadow:0 4px 0 #EFE2D4,0 8px 18px -8px rgba(40,20,60,.4)}
  #lgOv .body{flex:1;display:grid;grid-template-columns:1.25fr 1fr;gap:16px;padding:16px 20px;min-height:0}
  #lgOv .col{display:flex;flex-direction:column;min-height:0}
  #lgOv h3{margin:4px 0 8px;font-size:16px;font-weight:400;font-family:Ssurround,Pretendard,sans-serif;color:#3A3046;display:flex;align-items:center;gap:8px}
  #lgOv .scroll{overflow:auto;flex:1;border:0;border-radius:18px;background:#fff;box-shadow:inset 0 0 0 2px #F1E6DA}
  #lgOv table{width:100%;border-collapse:collapse;font-size:15px}
  #lgOv th{position:sticky;top:0;background:#FFF5EA;text-align:left;font-size:12px;color:#7a6e88;padding:8px 10px;font-weight:800}
  #lgOv td{padding:8px 10px;border-top:1px solid #F4ECE2;font-weight:700}
  #lgOv td.rk{width:46px;font-weight:400;font-family:Ssurround,Pretendard,sans-serif;font-size:17px;color:#3A3046}
  #lgOv tr.g1 td.rk{color:#d18a00}#lgOv tr.g2 td.rk{color:#6f7f96}#lgOv tr.g3 td.rk{color:#b8682a}#lgOv tr.g1 td{background:#FFF7DC}#lgOv tr.g2 td{background:#F4F6FA}#lgOv tr.g3 td{background:#FFF0E6}
  #lgOv td.tot{font-weight:400;font-family:Ssurround,Pretendard,sans-serif;font-size:19px;color:#E0507F}
  #lgOv .dot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:7px;vertical-align:-1px}
  #lgOv .rd{display:flex;align-items:center;gap:10px;padding:9px 12px;border-top:1px solid #F4ECE2;font-weight:700;font-size:14px}
  #lgOv .rd:first-child{border-top:0}
  #lgOv .rd .n{width:26px;height:26px;border-radius:9px;background:#FF6FA0;color:#fff;box-shadow:0 2px 0 #E0507F;display:grid;place-items:center;font-size:12px;font-weight:900}
  #lgOv .rd .t{flex:1}#lgOv .rd .t small{display:block;color:#7a6e88;font-weight:700;font-size:12px}
  #lgOv .rd.off{opacity:.45}
  #lgOv .rd label{display:flex;align-items:center;gap:6px;font-size:12px;color:#5a4d6b;cursor:pointer;white-space:nowrap}
  #lgOv .rec{display:flex;align-items:center;gap:10px;padding:8px 12px;border-top:1px solid #F4ECE2;font-size:14px;font-weight:700}
  #lgOv .rec:first-child{border-top:0}#lgOv .rec .v{margin-left:auto;font-weight:400;font-family:Ssurround,Pretendard,sans-serif;font-size:16px;color:#b8620a}
  #lgOv .empty{padding:24px;text-align:center;color:#8a99ad;font-weight:700}
  #lgOv footer{display:flex;gap:10px;padding:14px 20px 18px;border-top:0;background:#FFF8F1;align-items:center}
  #lgOv footer button{border:0;cursor:pointer;font:inherit;font-weight:900;border-radius:14px;padding:13px 18px;font-size:16px;background:#fff;color:#3A3046;box-shadow:0 4px 0 #EFE2D4,0 8px 18px -10px rgba(40,20,60,.4)}
  #lgOv footer .final{background:#FFC23C;color:#5B3B00;font-size:18px;padding:14px 24px;box-shadow:0 5px 0 #E5A00F,0 10px 20px -10px rgba(229,160,15,.7)}
  #lgOv footer .sp{flex:1}#lgOv footer .warn{background:#fff;color:#c2364f;border:0;box-shadow:inset 0 0 0 2px #f8c9d2,0 3px 0 #f3dde1;font-size:13px;padding:10px 12px}
  #recPill{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:7;background:#fff;color:#3A3046;border:0;border-radius:999px;padding:9px 18px;font:800 clamp(13px,1.15vw,19px) Pretendard,sans-serif;display:none;gap:10px;align-items:center;box-shadow:0 4px 0 #EFE2D4,0 10px 24px -8px rgba(40,20,60,.45);pointer-events:none;white-space:nowrap}
  #recPill.on{display:flex}#recPill b{color:#E0507F}#recPill .k{font-size:.72em;letter-spacing:1.5px;color:#fff;background:#FFC23C;color:#5B3B00;border-radius:999px;padding:3px 9px}
  #recOv{position:fixed;inset:0;z-index:95;display:none;place-items:center;background:radial-gradient(circle at 50% 45%,rgba(70,36,0,.9),rgba(0,0,0,.95));font-family:Pretendard,sans-serif;cursor:pointer}
  #recOv.on{display:grid}
  #recOv canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  #recOv .c{position:relative;text-align:center;color:#fff;animation:recIn .7s cubic-bezier(.2,1.5,.4,1)}
  #recOv .k{font-weight:900;letter-spacing:6px;font-size:clamp(16px,1.8vw,30px);color:#ffe15a;text-shadow:0 0 20px rgba(255,200,0,.8)}
  #recOv .t{font-weight:900;font-size:clamp(46px,6.8vw,124px);line-height:1;margin:8px 0 14px;background:linear-gradient(180deg,#fff7c2,#ffcf33 55%,#e89b00);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 0 rgba(0,0,0,.35))}
  #recOv .nm{font-weight:900;font-size:clamp(34px,4.6vw,84px)}
  #recOv .lb{font-weight:800;font-size:clamp(16px,1.6vw,28px);color:#cfe0f5;margin-top:10px}
  #recOv .v{display:inline-block;margin-top:14px;font-weight:400;font-family:Ssurround,Pretendard,sans-serif;font-size:clamp(30px,3.6vw,64px);background:#fff;color:#3A3046;border-radius:24px;padding:8px 30px;border:0;box-shadow:0 7px 0 #E5A00F,0 0 0 5px #FFC23C}
  #recOv .pv{margin-top:12px;color:#9fb6d3;font-weight:700;font-size:clamp(13px,1.1vw,19px)}
  @keyframes recIn{from{transform:scale(.3);opacity:0}}`;
  document.head.appendChild(css);

  /* ── 리그 버튼 + 창 ── */
  const btn = document.createElement('button'); btn.id = 'lgBtn'; btn.textContent = '🏆 리그'; btn.title = '오늘의 리그 · SUMUS RECORD';
  btn.onmousedown = (e) => e.preventDefault();
  const mountBtn = () => { const bar = document.getElementById('gameSwitch'); if (bar && !bar.contains(btn)) bar.appendChild(btn); else if (!bar && !btn.parentNode) { const h = document.querySelector('.hud-tr') || document.getElementById('hudR'); if (h) h.prepend(btn); } };
  mountBtn(); setTimeout(mountBtn, 500);
  const ov = document.createElement('div'); ov.id = 'lgOv';
  ov.innerHTML = `<div class="box"><header><h2>🏆 오늘의 리그</h2><small id="lgSub"></small><span class="sp"></span><button class="x" id="lgX">✕</button></header>
    <div class="body"><div class="col"><h3>누적 순위 <span style="font-weight:700;font-size:12px;color:#8a99ad">1등 10 · 2등 8 · 3등 6 · 상위 30% 4 · 참가 2점</span></h3><div class="scroll" id="lgSt"></div></div>
    <div class="col"><h3>지금까지 한 판</h3><div class="scroll" id="lgRd" style="flex:1.3"></div><h3 style="margin-top:12px">🏅 SUMUS RECORD <span style="font-weight:700;font-size:12px;color:#8a99ad">이 PC에 저장된 역대 최고 기록</span></h3><div class="scroll" id="lgRec"></div></div></div>
    <footer><button class="final" id="lgFinal">🎉 최종 정산</button><button id="lgCsv">CSV 저장</button><button id="lgExp" title="SUMUS RECORD·오늘의 리그를 파일로 저장 (PC를 바꿀 때 옮기기용)">💾 기록 백업</button><button id="lgImp" title="백업 파일에서 기록 불러오기">📂 불러오기</button><input type="file" id="lgFile" accept=".json,application/json" hidden><span class="sp"></span><button class="warn" id="lgReset">리그 새로 시작</button><button class="warn" id="lgRecReset">기록 초기화</button></footer></div>`;
  document.body.appendChild(ov);
  const $ = (id) => document.getElementById(id);
  btn.onclick = () => { render(); ov.classList.add('on'); };
  $('lgX').onclick = () => ov.classList.remove('on');
  ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('on'); };

  const fmtTime = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function render() {
    $('lgSub').textContent = `방 ${sess.pin} · ${league.rounds.filter(r => r.counted).length}판 반영`;
    const st = league.standings || [];
    $('lgSt').innerHTML = st.length ? `<table><tr><th>순위</th><th>이름</th><th>총점</th><th>참가</th><th>1등</th></tr>${st.map((s, i) => `<tr class="g${i + 1}"><td class="rk">${i + 1}</td><td><span class="dot" style="background:${esc(s.color)}"></span>${esc(s.name)}</td><td class="tot">${s.total}</td><td>${s.played}판</td><td>${s.golds ? '🥇×' + s.golds : ''}</td></tr>`).join('')}</table>`
      : '<div class="empty">아직 끝난 판이 없어요.<br>게임을 한 판 끝내면 여기에 점수가 쌓여요.</div>';
    $('lgRd').innerHTML = league.rounds.length ? league.rounds.slice().reverse().map(r => {
      const w = r.entries[0];
      return `<div class="rd ${r.counted ? '' : 'off'}"><span class="n">${r.id}</span><span class="t">${esc(r.name)} · ${esc(r.label)}<small>${fmtTime(r.at)} · ${r.entries.length}명 · 1등 ${esc(w ? w.name : '-')}${r.why === 'stop' ? ' · 중간에 멈춤' : ''}</small></span><label><input type="checkbox" data-id="${r.id}" ${r.counted ? 'checked' : ''}> 리그에 반영</label></div>`;
    }).join('') : '<div class="empty">아직 없어요</div>';
    const recs = load(RKEY, {}), keys = Object.keys(recs).sort();
    $('lgRec').innerHTML = keys.length ? keys.map(k => { const r = recs[k]; return `<div class="rec"><span>${esc(r.label)}</span><span class="dot" style="background:${esc(r.color)};margin-left:8px"></span>${esc(r.name)}<span class="v">${esc(r.text)}</span></div>`; }).join('') : '<div class="empty">아직 기록이 없어요</div>';
  }
  $('lgRd').onchange = (e) => { const c = e.target.closest('input[data-id]'); if (c) socket.emit('league:toggle', { id: +c.dataset.id, counted: c.checked }); };
  $('lgReset').onclick = () => { if (confirm('오늘의 리그 점수를 모두 지우고 새로 시작할까요? (SUMUS RECORD 는 지워지지 않아요)')) socket.emit('league:reset'); };
  $('lgRecReset').onclick = () => { if (confirm('이 PC에 저장된 SUMUS RECORD 를 모두 지울까요? 되돌릴 수 없어요.')) { store(RKEY, {}); render(); pill(); } };
  $('lgCsv').onclick = () => {
    const rds = league.rounds.filter(r => r.counted), st = league.standings || [];
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['순위', '이름', '총점', '참가 판 수', '1등 횟수', ...rds.map(r => `${r.id}. ${r.name} ${r.label}`)];
    const rows = st.map((s, i) => [i + 1, s.name, s.total, s.played, s.golds, ...rds.map(r => (s.by && s.by[r.id] != null ? s.by[r.id] : ''))]);
    const csv = '﻿' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const d = new Date(); a.download = `수업리그_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_방${sess.pin}.csv`; a.click();
  };
  // 백업: SUMUS RECORD(학원 전체) + 지금 방의 리그 사본을 파일 하나로. 불러올 때 기록은 더 좋은 쪽만 남김
  const ymd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  $('lgExp').onclick = () => {
    const data = { app: 'sumus-island', v: 1, at: Date.now(), records: load(RKEY, {}), league: { rounds: league.rounds } };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = `SUMUS기록백업_${ymd()}.json`; a.click();
  };
  $('lgImp').onclick = () => $('lgFile').click();
  $('lgFile').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let data; try { data = JSON.parse(await f.text()); } catch (x) { return alert('백업 파일을 읽을 수 없어요.'); }
    if (!data || data.app !== 'sumus-island' || typeof data.records !== 'object') return alert('SUMUS 기록 백업 파일이 아니에요.');
    const recs = load(RKEY, {}); let n = 0;
    for (const [k, r] of Object.entries(data.records || {})) {
      if (!r || typeof r.v !== 'number') continue;
      const old = recs[k], low = k.startsWith('mg:');
      if (!old || (low ? r.v < old.v : r.v > old.v)) { recs[k] = r; n++; }
    }
    store(RKEY, recs);
    let msg = `SUMUS RECORD ${n}개를 불러왔어요.`;
    const rds = data.league && Array.isArray(data.league.rounds) ? data.league.rounds : [];
    if (rds.length && confirm(`${msg}\n\n백업에 리그 ${rds.length}판도 있어요. 지금 방의 리그를 이걸로 바꿀까요?\n(취소하면 기록만 불러와요)`)) {
      socket.emit('league:reset');
      socket.emit('league:restore', { rounds: rds }, (x) => { if (x && x.ok) { league = x; store(LKEY, league); render(); } }); // 소켓 메시지는 순서대로 처리됨
    } else if (!rds.length) alert(msg);
    render(); pill();
  };
  $('lgFinal').onclick = () => {
    const st = (league.standings || []).filter(s => !s.bot || true);
    if (!st.length) return alert('아직 끝난 판이 없어요.');
    if (!confirm('최종 정산을 할까요? 프로젝터와 학생 폰에 오늘의 최종 순위가 나와요.')) return;
    socket.emit('league:final');
    ov.classList.remove('on');
    const entries = st.map(s => ({ id: s.id, name: s.name, color: s.color, av: s.av, main: s.total + '점', stats: [s.golds ? `1등 ${s.golds}회` : null, `${s.played}판 참가`].filter(Boolean) }));
    if (window.CEREMONY && CEREMONY.show) CEREMONY.show({ title: '오늘의 리그 최종 정산', subtitle: `${league.rounds.filter(r => r.counted).length}판 · ${st.length}명`, badge: 'SUMUS LEAGUE', ask: '오늘의 MVP는', stop: false, ranking: entries, buttons: [{ label: '닫기', primary: true, onClick: () => CEREMONY.hide() }], muted });
    else { render(); ov.classList.add('on'); }
  };

  // 결과 발표에서 1등·특별상·리그가 실제로 나온 순간을 폰에 알림 (PC 가 느려도 폰이 먼저 열리지 않게, 건너뛰면 폰도 바로)
  addEventListener('cer:cue', (e) => socket.emit('cer:cue', e.detail));

  /* ── 서버와 동기화 (서버가 비었으면 이 PC 사본으로 되살림) ── */
  socket.on('league:update', (m) => { if (!m || !Array.isArray(m.rounds)) return;
    if (m.scene && window.CEREMONY && CEREMONY.feed) CEREMONY.feed({ league: m.scene }); delete m.scene; delete m.fresh;   // 방금 끝난 판의 점수·순위 변화 → 결과 발표의 리그 장면
    league = m; store(LKEY, league); if (ov.classList.contains('on')) render(); });
  let synced = false;
  function sync() {
    socket.emit('league:get', null, (r) => {
      if (!r || !r.ok) { setTimeout(sync, 1500); return; } // 아직 호스트로 연결 전
      synced = true;
      if (!r.rounds.length && league.rounds.length) socket.emit('league:restore', { rounds: league.rounds }, (x) => { if (x && x.ok) { league = x; store(LKEY, league); } });
      else { league = r; store(LKEY, league); }
    });
  }
  socket.on('connect', () => { synced = false; setTimeout(sync, 800); });
  if (socket.connected) setTimeout(sync, 800);

  /* ── SUMUS RECORD ── */
  const isBot = (e) => e.bot || /\(봇\)$/.test(e.name || '');
  const DIST = { 1: '보통', 1.5: '길게', 2: '아주 길게' };
  // 게임 결과 → 이번 판 최고 기록 후보
  function candidate(kind, res, ph) {
    const rk = (res.ranking || []).filter(e => !isBot(e));
    if (!rk.length) return null;
    if (kind === 'quiz') { const b = rk.reduce((a, e) => ((e.correct ?? Math.round((e.score || 0) / 100)) > (a.correct ?? Math.round((a.score || 0) / 100)) ? e : a)); const v = b.correct ?? Math.round((b.score || 0) / 100); return v > 0 && { key: 'quiz', label: 'PART 1 퀴즈쇼 · 한 판 최다 정답', v, text: v + '개', low: false, e: b }; }
    if (kind === 'mg') { const f = rk.filter(e => e.fin && e.t); if (!f.length) return null; const b = f.reduce((a, e) => (e.t < a.t ? e : a)); const d = res.dist || ph.dist || 1.5; return { key: 'mg:' + d, label: `PART 2 무궁화 · 최단 결승 (거리 ${DIST[d] || d})`, v: b.t, text: b.t.toFixed(1) + '초', low: true, e: b }; }
    if (kind === 'jr') { const b = rk.reduce((a, e) => ((e.score || 0) > (a.score || 0) ? e : a)); return b.score > 0 && { key: 'jr', label: 'PART 3 줄넘기 · 한 판 최고 점수', v: b.score, text: b.score.toLocaleString() + '점', low: false, e: b }; }
    if (res.rec && res.rec.e) return res.rec; // PART 5~ : 서버가 봇을 빼고 골라 둔 후보
    if (kind === 'bk') { const b = rk.reduce((a, e) => ((e.score || 0) > (a.score || 0) ? e : a)); const k = res.mode === 'score' ? String(res.time) : 'out'; return b.score > 0 && { key: 'bk:' + k, label: `PART 4 바나나킥 · 최고 점수 (${res.mode === 'score' ? '점수전 ' + Math.round(res.time / 60) + '분' : '탈락'})`, v: b.score, text: b.score.toLocaleString() + '점', low: false, e: b }; }
    return null;
  }
  let lastPhase = {}, seen = new Set(), recT = 0;
  function onPhase(p) {
    if (!p) return; lastPhase = p; pill();
    if (p.phase !== 'end' && p.phase !== 'lobby') { clearTimeout(recT); rOv.classList.remove('on'); }   // 다음 판을 바로 시작하면 신기록 축하가 게임을 가리지 않게 (기록은 이미 저장됨)
    if (p.phase !== 'end' || !p.result) return;
    const sig = cur + ':' + (p.result.at || '') + JSON.stringify((p.result.ranking || []).slice(0, 5).map(e => [e.id, e.score, e.t]));
    if (seen.has(sig) || sessionStorage.getItem('sumus-recsig') === sig) return;
    seen.add(sig); sessionStorage.setItem('sumus-recsig', sig);
    const c = candidate(cur, p.result, p); if (!c) return;
    const recs = load(RKEY, {}), old = recs[c.key];
    const better = !old || (c.low ? c.v < old.v : c.v > old.v);
    if (!better) return;
    recs[c.key] = { label: c.label, v: c.v, text: c.text, name: c.e.name, color: c.e.color, at: Date.now() };
    store(RKEY, recs);
    const prev = old ? `이전 기록 ${old.name} · ${old.text}` : '첫 기록!';
    const tell = () => { celebrate(c, prev); socket.emit('rec:new', { kind: cur, label: c.label, value: c.text, prev, name: c.e.name, id: c.e.id }); };
    const wait = () => { recT = window.CEREMONY && CEREMONY.showing && !CEREMONY.state.done ? setTimeout(wait, 300) : setTimeout(tell, 2500); };   // 결과 발표(특별상·리그까지)가 다 끝난 뒤
    clearTimeout(recT); recT = setTimeout(wait, 1500);
  }
  for (const ev of window.SUMUS_GAMES ? [...new Set(SUMUS_GAMES.map(g => g.ev))] : ['phase', 'mg:phase', 'jr:phase', 'bk:phase']) socket.on(ev, onPhase);

  // 대기실에서 이 게임의 현재 기록 보여 주기 (도전 목표)
  const pillEl = document.createElement('div'); pillEl.id = 'recPill'; document.body.appendChild(pillEl);
  function recKey() {
    if (cur === 'mg') return 'mg:' + (lastPhase.dist || 1.5);
    if (cur === 'bk') return 'bk:' + (lastPhase.mode === 'score' ? String(lastPhase.time || 120) : 'out');
    if (lastPhase.recKey) return lastPhase.recKey;
    return cur;
  }
  function pill() {
    const r = load(RKEY, {})[recKey()];
    const show = lastPhase.phase === 'lobby' && r;
    pillEl.classList.toggle('on', !!show);
    if (show) pillEl.innerHTML = `<span class="k">SUMUS RECORD</span> ${esc(r.name)} · <b>${esc(r.text)}</b> <span style="opacity:.75;font-size:.85em">도전해 보세요!</span>`;
  }

  // 신기록 축하 (빵빠레 + 폭죽)
  const rOv = document.createElement('div'); rOv.id = 'recOv'; rOv.innerHTML = '<canvas></canvas><div class="c"></div>'; document.body.appendChild(rOv);
  rOv.onclick = () => rOv.classList.remove('on');
  function celebrate(c, prev) {
    rOv.querySelector('.c').innerHTML = `<div class="k">★ NEW SUMUS RECORD ★</div><div class="t">신기록!</div><div class="nm" style="color:${esc(c.e.color)}">${esc(c.e.name)}</div><div class="lb">${esc(c.label)}</div><div class="v">${esc(c.text)}</div><div class="pv">${esc(prev)}</div>`;
    rOv.classList.add('on'); fanfare(); fireworks(rOv.querySelector('canvas'), 6500);
    setTimeout(() => rOv.classList.remove('on'), 9000);
  }
  let AC = null;
  function fanfare() {
    if (muted()) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const t0 = AC.currentTime + 0.05;
      const note = (f, t, d, type, v) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'square'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(v || 0.12, t0 + t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + t + d); o.connect(g).connect(AC.destination); o.start(t0 + t); o.stop(t0 + t + d + 0.05); };
      // 빰-빰-빰-빠아암! (도-도-도-솔↑ 화음)
      [[523, 0], [523, 0.16], [523, 0.32]].forEach(([f, t]) => { note(f, t, 0.13); note(f * 1.5, t, 0.13, 'triangle', 0.06); });
      [523, 659, 784, 1047].forEach((f) => note(f, 0.5, 1.4, f > 900 ? 'square' : 'triangle', 0.1));
      note(1319, 0.9, 1.1, 'triangle', 0.08); note(1568, 1.15, 1.2, 'triangle', 0.08);
      for (let i = 0; i < 14; i++) note(180 + Math.random() * 120, 0.5 + i * 0.04, 0.05, 'sawtooth', 0.03); // 드럼 롤 꼬리
    } catch (e) {}
  }
  function fireworks(cv, ms) {
    const ctx = cv.getContext('2d'), DPR = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; ctx.scale(DPR, DPR);
    const P = [], cols = ['#ffe15a', '#ff6b8a', '#6be3ff', '#9dff7a', '#ffffff', '#ffb347'], t0 = performance.now();
    const burst = () => { const x = innerWidth * (0.15 + Math.random() * 0.7), y = innerHeight * (0.12 + Math.random() * 0.4), c = cols[(Math.random() * cols.length) | 0]; for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 6; P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c }); } };
    let next = 0;
    (function f(now) {
      if (now - t0 > ms + 2000 || !rOv.classList.contains('on')) { ctx.clearRect(0, 0, innerWidth, innerHeight); return; }
      if (now - t0 < ms && now > next) { burst(); next = now + 260 + Math.random() * 420; }
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.09; p.vx *= 0.985; p.l -= 0.012; if (p.l <= 0) { P.splice(i, 1); continue; } ctx.globalAlpha = p.l; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 6.29); ctx.fill(); }
      ctx.globalAlpha = 1; requestAnimationFrame(f);
    })(t0);
  }
  window.SUMUS_LEAGUE = { open: () => btn.click(), celebrate, candidate };
})();
