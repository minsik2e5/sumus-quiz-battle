// V13.269 선생님 결과 → 듣기: 자료 하나의 문항별 결과표(GET /api/teacher/listen) · 자료 올리기와 열기/닫기(관리자).
// 화면이 1분 동안 다시 묻지 않는다. 자동 새로고침 없음.
import { api, esc, num, icon, toast } from './ui.js';
import { CONF, SELF_CHECKS, resultOf, itemLabel, readPack, packMeta } from './listen-rules.js';

const FRESH_MS = 60000, cache = new Map();
let loaded = null, busy = '', sel = '', current = '';
export const onListenLoaded = fn => { loaded = fn; };
export const forgetListen = () => { cache.clear(); };
export const leaveListen = () => { cache.clear(); sel = ''; current = ''; }; // 로그아웃: 다음 선생님에게 앞 결과가 보이지 않게
function fetchTable(scope, set) {
  const key = `${scope}|${set}`;
  let e = cache.get(key);
  if (!e || (!e.promise && Date.now() - e.at > (e.error ? 5000 : FRESH_MS))) {
    e = { data: e?.data || null, at: 0, error: '', promise: null };
    e.promise = api(`/teacher/listen?school=${encodeURIComponent(scope)}&set=${encodeURIComponent(set)}`)
      .then(data => { e.data = data; }).catch(err => { e.error = err.message; }).finally(() => { e.at = Date.now(); e.promise = null; loaded?.(); });
    cache.set(key, e);
  }
  return e;
}
const MARK = { O: ['o', '○', '맞음'], G: ['g', '△', '찍어서 맞음'], X: ['x', '✕', '틀림'] };

// 자료 전체의 숫자(시안의 카드와 같은 셈). 찍어서 맞힌 답은 틀린 것으로 센다.
export function listenNumbers(items, rows) {
  const cols = items.flatMap(x => [...x.k].map((_, i) => ({ item: x, i, no: x.n + i }))), miss = new Map();
  let guess = 0, sent = 0, heard = 0, gaps = 0;
  const stuck = cols.map(c => {
    let bad = 0;
    for (const r of rows) { const v = resultOf(c.item, r.r[c.item.n], c.i); if (v !== '.') sent++; if (v === 'G') guess++; if (v === 'G' || v === 'X') bad++; }
    return [c.no, bad];
  }).filter(x => x[1]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3);
  for (const x of items) if (x.b) for (const r of rows) {
    const rec = r.r[x.n];
    if (!(rec?.s >= 3) || rec.k) continue;
    gaps += x.b.length; heard += x.b.length - (rec.m || []).length;
    for (const i of rec.m || []) { const w = x.b[i]; if (w) miss.set(w, (miss.get(w) || 0) + 1); }
  }
  return { cols, stuck, guess, sent, gaps, heard, miss: [...miss].sort((a, b) => b[1] - a[1]).slice(0, 8) };
}
const gapText = (items, r) => { let g = 0, h = 0; for (const x of items) { const rec = r.r[x.n]; if (x.b && rec?.s >= 3 && !rec.k) { g += x.b.length; h += x.b.length - (rec.m || []).length; } } return g ? `${h}/${g}` : '–'; };
function detail(items, rows, schools, all) {
  const [id, no] = sel.split('|'), r = rows.find(x => x.id === id), item = r && items.find(x => Number(no) >= x.n && Number(no) < x.n + x.k.length), rec = item && r.r[item.n];
  if (!rec) return '칸을 누르면 고른 답과 들은 횟수가 나와요.';
  const i = Number(no) - item.n, step = ['', '답만 냄', '정답을 보고 연습 중', '끝냄'][rec.s];
  return `<b>${esc(r.name)}${all ? ` (${esc(schools.find(s => s.id === r.school_id)?.name || '')})` : ''} · ${no}번</b> ${MARK[resultOf(item, rec, i)][2]} · 고른 답 ${rec.a[i]}번, 정답 ${item.k[i]}번 · ${CONF[rec.c][1]} · ${rec.n}번 들음 · ${rec.k ? '맞아서 건너뜀' : step}`
    + (item.b && rec.s >= 3 && !rec.k ? `<br>빈칸 ${item.b.length}개 중 ${item.b.length - (rec.m || []).length}개를 힌트 없이 맞힘${rec.m?.length ? ` · 놓친 소리: ${rec.m.map(x => esc(item.b[x] || '')).join(', ')}` : ''}` : '')
    + (rec.f?.length ? `<br>스스로 원음과 다르다고 한 것: ${rec.f.map(x => SELF_CHECKS[x]).join(', ')}` : '');
}
export function listenPage(A, { schools, all, scope, admin, cls = '' }) {
  const e = fetchTable(scope || 'all', current), d = e.data;
  const upload = admin ? `<label class="btn secondary tl-up${busy ? ' busy' : ''}">${icon('download')} ${busy ? esc(busy) : '자료 올리기'}<input type="file" id="tl-file" accept=".listen" ${busy ? 'disabled' : ''}></label>` : '';
  if (!d) return `<section class="panel tl"><p class="tt-empty" role="status">${e.error ? esc(e.error) : '듣기 결과를 불러오는 중…'}</p></section>`;
  if (!d.set) return `<section class="panel tl"><div class="tl-head"><div><h2>아직 듣기 자료가 없어요</h2><p>${admin ? '자료 파일(.listen)을 올리고 열면 고등부 학생의 학습 화면에 듣기가 나와요.' : '관리자 선생님이 자료를 올리면 여기에 결과가 나와요.'}</p></div>${upload}</div></section>`;
  const items = d.set.items, rows = cls ? d.rows.filter(r => r.class_name === cls) : d.rows, n = listenNumbers(items, rows);
  const tabs = d.sets.length > 1 ? `<div class="tt-seg tl-sets">${d.sets.map(s => `<button type="button" data-tl-set="${esc(s.id)}" class="${s.id === d.set.id ? 'on' : ''}">${esc(s.title)}${s.on ? '' : ' (닫힘)'}</button>`).join('')}</div>` : '';
  return `<section class="panel tl"><div class="tl-head"><div><h2>${esc(d.set.title)} 듣기</h2><p>${d.set.lv}단계 · ${d.set.on ? '고등부 학생에게 열려 있어요' : '닫혀 있어서 학생에게 안 보여요'}</p></div>${admin ? `<div class="tl-acts"><button type="button" class="btn ${d.set.on ? 'secondary' : 'primary'}" data-tl-switch="${d.set.on ? 'off' : 'on'}" data-tl-id="${esc(d.set.id)}" ${busy ? 'disabled' : ''}>${d.set.on ? '닫기' : '학생에게 열기'}</button>${upload}</div>` : ''}</div>${tabs}
    ${!rows.length ? '<p class="tt-empty">아직 답을 낸 학생이 없어요.</p>' : `
    <div class="tl-kpi"><div><small>많이 막힌 문항</small><b>${n.stuck.length ? n.stuck.map(x => `${x[0]}번`).join(', ') : '없음'}</b></div><div><small>찍어서 맞힌 답</small><b>${num(n.guess)}개</b></div><div><small>힌트 없이 맞힌 빈칸</small><b>${n.gaps ? `${Math.round(n.heard / n.gaps * 100)}%` : '–'}</b></div><div><small>낸 답</small><b>${num(n.sent)}개</b></div></div>
    ${n.miss.length ? `<div class="tl-miss"><b>자주 놓친 소리</b>${n.miss.map(([w, c]) => `<span>${esc(w)} <em>${c}명</em></span>`).join('')}</div>` : ''}
    <div class="table-scroll tl-scroll"><table class="tl-table"><thead><tr><th>학생</th>${n.cols.map(c => `<th title="${esc(c.item.t)}">${c.no}</th>`).join('')}<th>빈칸</th><th>끝냄</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.name)}</b><small>${esc(r.class_name || '')}</small></td>${n.cols.map(c => { const v = resultOf(c.item, r.r[c.item.n], c.i), key = `${r.id}|${c.no}`; return `<td>${v === '.' ? '<i aria-label="아직 안 함">·</i>' : `<button type="button" class="tl-c ${MARK[v][0]}${sel === key ? ' sel' : ''}" data-tl-cell="${esc(key)}" aria-label="${esc(r.name)} ${c.no}번 ${MARK[v][2]}">${MARK[v][1]}</button>`}</td>`; }).join('')}<td>${gapText(items, r)}</td><td>${items.filter(x => r.r[x.n]?.s >= 3).length}/${items.length}</td></tr>`).join('')}</tbody></table></div>
    ${d.more ? `<p class="tt-note">학생이 많아 200명까지만 보여요. 학교를 골라 주세요.</p>` : ''}
    <div class="tl-legend">${Object.entries(MARK).map(([k, [c, m, t]]) => `<span><i class="tl-c ${c}">${m}</i>${t}${k === 'G' ? ' (틀린 것으로 셈)' : ''}</span>`).join('')}</div>
    <div class="tl-detail" role="status">${detail(items, rows, schools, all)}</div>`}
  </section>`;
}

// 자료 올리기: 목록 등록 → 문항마다 음원 · 대본을 보관함으로 바로. 다 올라가면 "학생에게 열기"를 누를 수 있다.
export async function uploadPack(file, redraw) {
  if (busy) return;
  const say = text => { busy = text; redraw(); };
  try {
    say('파일 읽는 중');
    const pack = readPack(await file.arrayBuffer());
    const saved = await api('/teacher/listen/save', packMeta(pack));
    if (!saved.upload) throw new Error('이 서버에는 음원 보관함이 없어요.');
    const put = async (item, what, body) => {
      const url = saved.upload.replace(/\/0\?/, `/${item.n}?`) + `&w=${what}`;
      for (let tries = 0; ; tries++) {
        const res = await fetch(url, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body }).catch(() => null);
        if (res?.ok) return;
        if (tries >= 2 || (res && res.status < 500)) throw new Error((await res?.json().catch(() => null))?.error || '연결이 끊겨 다 올리지 못했어요. 파일을 다시 올려 주세요.');
        await new Promise(r => setTimeout(r, 800));
      }
    };
    let n = 0;
    for (const item of pack.items) {
      say(`올리는 중 ${++n}/${pack.items.length}`);
      await put(item, 'a', item.audio);
      if (item.script) await put(item, 's', new TextEncoder().encode(JSON.stringify(item.script)));
    }
    current = pack.id; toast(`${pack.title} 자료를 올렸어요. 이제 학생에게 열 수 있어요.`);
  } catch (err) { toast(err.message || '자료를 올리지 못했어요.'); }
  finally { busy = ''; forgetListen(); redraw(); }
}
export async function listenClick(d, redraw) {
  if (d.tlSet) { current = d.tlSet; sel = ''; redraw(); return true; }
  if (d.tlCell) { sel = sel === d.tlCell ? '' : d.tlCell; redraw(); return true; }
  if (d.tlSwitch) {
    if (busy) return true;
    busy = '바꾸는 중'; redraw();
    try { await api('/teacher/listen/switch', { id: d.tlId, on: d.tlSwitch === 'on' }); current = d.tlId; toast(d.tlSwitch === 'on' ? '고등부 학생에게 열었어요.' : '닫았어요. 학생 기록은 그대로 있어요.'); }
    catch (err) { toast(err.message); }
    busy = ''; forgetListen(); redraw(); return true;
  }
  return false;
}
