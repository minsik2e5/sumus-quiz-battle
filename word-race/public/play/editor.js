// 캐릭터 꾸미기 (시안 3-avatar): 동물 · 색 · 모자/얼굴/옷/손/효과 + 등번호 조끼
// openEditor(opts) 로 상태를 채우고, getSpec() 으로 결과를 읽는다. 저장/입장 버튼은 play.js 가 맡는다.
import { ITEM_SLOTS, SLOT_NAMES, SLOTS, VEST_COLORS, FREE_ITEMS, DEFAULT_RULES, ruleLabel, normAvatar } from '/shared/catalog.js';
import { icon } from '/shared/icons.js';
import { ANIMALS, PALETTE, COLOR_NAMES, fillAvatar, cachedAvatar, renderAvatar, itemThumb, cachedThumb, blobHtml } from './avatar.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TABS = [
  { k: 'animal', name: '동물', ic: 'paw' }, { k: 'color', name: '색', ic: 'palette' },
  { k: 'hat', name: SLOT_NAMES.hat, ic: 'crown' }, { k: 'face', name: SLOT_NAMES.face, ic: 'mood-smile' },
  { k: 'outfit', name: SLOT_NAMES.outfit, ic: 'shirt' }, { k: 'hand', name: SLOT_NAMES.hand, ic: 'backpack' },
  { k: 'fx', name: SLOT_NAMES.fx, ic: 'wand' },
];
const STAT_UNIT = (stat) => (stat === 'days' ? '일' : stat === 'correct' ? '개' : '번');

const E = {
  spec: null, tab: 'animal', hist: [], unlocked: new Set(FREE_ITEMS), rules: DEFAULT_RULES, stats: null,
  toast: () => {}, vibrate: () => {}, onChange: () => {}, renderTimer: 0, thumbOk: null,
};

export function initEditor({ toast, vibrate, onChange }) {
  E.toast = toast || E.toast; E.vibrate = vibrate || E.vibrate; E.onChange = onChange || E.onChange;
  $('edTabs').innerHTML = TABS.map((t) => `<button type="button" class="etab" data-tab="${t.k}">${icon(t.ic)}<span>${t.name}</span></button>`).join('');
  $('edTabs').addEventListener('click', (e) => { const b = e.target.closest('.etab'); if (b) { setTab(b.dataset.tab); E.vibrate(6); } });
  $('edGrid').addEventListener('click', onGrid);
  $('diceBtn').addEventListener('click', () => { push(); E.spec = randomSpec(); E.vibrate(10); paint(true); });
  $('edUndo').addEventListener('click', () => {
    if (!E.hist.length) return;
    E.spec = E.hist.pop(); E.vibrate(8); paint(true);
  });
  $('vestColors').innerHTML = VEST_COLORS.map((c) => `<button type="button" class="vsw" data-vc="${c}" style="--vc:${c}" aria-label="조끼 색"></button>`).join('');
  $('vestColors').addEventListener('click', (e) => {
    const b = e.target.closest('.vsw'); if (!b) return;
    push(); E.spec = { ...E.spec, vestColor: b.dataset.vc }; paintVest(); preview(true);
  });
  $('edVest').addEventListener('click', (e) => {
    const b = e.target.closest('.sbtn'); if (!b) return;
    push(); E.spec = { ...E.spec, vestNum: (E.spec.vestNum + Number(b.dataset.d) + 100) % 100 }; paintVest(); preview(true);
  });
  $('vestNum').addEventListener('input', (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 2);
    if (v !== e.target.value) e.target.value = v;
    if (v === '') return;
    push(); E.spec = { ...E.spec, vestNum: Number(v) }; preview(true);
  });
}

/**
 * opts: { spec, unlocked:Set|array, rules, stats, focus:'hat:wizard'|slot }
 */
export function openEditor(opts = {}) {
  setData(opts);
  E.spec = normAvatar(opts.spec || randomSpec(), E.unlocked);
  E.hist = [];
  let tab = 'animal';
  if (opts.focus) {
    const [slot, id] = String(opts.focus).split(':');
    // 새 아이템을 바로 입혀서 보여 준다 (되돌리기로 원래대로)
    if (SLOTS.includes(slot)) { tab = slot; if (id && E.unlocked.has(`${slot}:${id}`) && E.spec[slot] !== id) { E.hist = [{ ...E.spec }]; E.spec[slot] = id; } }
  }
  E.tab = '';
  setTab(tab);
  paint(false);
}

/** 잠금 정보만 바꾸기 (서버 응답이 늦게 왔을 때) */
export function updateUnlocks(opts = {}) {
  setData(opts);
  if (opts.spec) E.spec = normAvatar(opts.spec, E.unlocked);
  renderGrid();
  paint(false);
}

function setData(opts) {
  if (opts.unlocked) E.unlocked = new Set([...FREE_ITEMS, ...opts.unlocked]);
  if (Array.isArray(opts.rules)) E.rules = opts.rules;
  if (opts.stats !== undefined) E.stats = opts.stats;
}

export function getSpec() { return normAvatar(E.spec, E.unlocked); }

function push() { E.hist.push({ ...E.spec }); if (E.hist.length > 40) E.hist.shift(); }

function randomSpec() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const a = pick(ANIMALS);
  const s = { animal: a.id, color: Math.random() < 0.45 ? a.color : Math.floor(Math.random() * PALETTE.length), vestColor: pick(VEST_COLORS), vestNum: Math.floor(Math.random() * 100) };
  for (const k of SLOTS) {
    const have = ITEM_SLOTS[k].filter((i) => i.id !== 'none' && E.unlocked.has(`${k}:${i.id}`));
    s[k] = have.length && Math.random() < (k === 'fx' ? 0.3 : 0.55) ? pick(have).id : 'none';
  }
  return s;
}

function setTab(k) {
  if (E.tab === k) return;
  E.tab = k;
  document.querySelectorAll('#edTabs .etab').forEach((b) => b.classList.toggle('on', b.dataset.tab === k));
  renderGrid();
  paintVest();
  const tabs = $('edTabs');
  // 탭이 화면 위로 지나갔으면 탭이 보이게
  const body = $('edBody');
  if (body && tabs.offsetTop - body.scrollTop < 0) body.scrollTo({ top: tabs.offsetTop - 8, behavior: 'smooth' });
}

// ---------------------------------------------------------------- 그리기
function paint(changed) {
  renderSel();
  paintVest();
  preview(false, changed);
  $('edUndo').disabled = !E.hist.length;
  if (changed) E.onChange(getSpec());
}

function preview(debounce, pop = false) {
  clearTimeout(E.renderTimer);
  const go = () => fillAvatar($('preview'), getSpec(), 256, { render: true, pop });
  if (debounce) E.renderTimer = setTimeout(go, 380); else go();
  $('edUndo').disabled = !E.hist.length;
}

function paintVest() {
  const on = E.tab === 'outfit' && E.spec.outfit === 'vest';
  $('edVest').hidden = !on;
  if (!on) return;
  document.querySelectorAll('#vestColors .vsw').forEach((b) => b.classList.toggle('sel', b.dataset.vc === E.spec.vestColor));
  if (document.activeElement !== $('vestNum')) $('vestNum').value = String(E.spec.vestNum);
}

function ruleOf(key) { return E.rules.find((r) => r.item === key); }

function renderGrid() {
  const g = $('edGrid');
  const k = E.tab;
  const tab = TABS.find((t) => t.k === k);
  $('edSlotName').textContent = tab ? tab.name : '';
  g.className = 'egrid ' + (k === 'color' ? 'colors' : k === 'animal' ? 'animals' : 'items');
  if (k === 'animal') {
    $('edCount').textContent = `${ANIMALS.length}종`;
    $('edHint').textContent = '';
    g.innerHTML = ANIMALS.map((a) => {
      const sp = { animal: a.id, color: a.color };
      const u = cachedAvatar(sp, 128);
      return `<button type="button" class="it" data-animal="${a.id}"><span class="th av">${u ? `<img alt="" src="${u}">` : blobHtml(sp)}</span><span class="nm">${esc(a.name)}</span><span class="badge">${icon('check', '', 3)}</span></button>`;
    }).join('');
    fillAnimalThumbs();
  } else if (k === 'color') {
    $('edCount').textContent = `${PALETTE.length}가지`;
    $('edHint').textContent = '';
    g.innerHTML = PALETTE.map((c, i) => `<button type="button" class="it sw" data-color="${i}"><span class="dot" style="background:${c}"></span><span class="nm">${COLOR_NAMES[i]}</span><span class="badge">${icon('check', '', 3)}</span></button>`).join('');
  } else {
    const list = ITEM_SLOTS[k] || [];
    const real = list.filter((i) => i.id !== 'none');
    const have = real.filter((i) => E.unlocked.has(`${k}:${i.id}`)).length;
    $('edCount').textContent = `${real.length}개 중 ${have}개 가짐`;
    $('edHint').textContent = have < real.length ? '게임하면 더 열려요' : '';
    // 가진 것 먼저, 잠긴 것은 뒤 (가까운 것부터)
    const open = list.filter((i) => i.id === 'none' || E.unlocked.has(`${k}:${i.id}`));
    const locked = real.filter((i) => !E.unlocked.has(`${k}:${i.id}`)).sort((a, b) => progress(`${k}:${b.id}`) - progress(`${k}:${a.id}`));
    g.innerHTML = [...open, ...locked].map((i) => tileHtml(k, i)).join('');
    fillItemThumbs(k);
  }
  renderSel();
}

function progress(key) {
  const r = ruleOf(key);
  if (!r || !E.stats) return -1;
  return Math.min(1, (Number(E.stats[r.stat]) || 0) / r.n);
}

function tileHtml(slot, it) {
  const key = `${slot}:${it.id}`;
  if (it.id === 'none') return `<button type="button" class="it none" data-k="${key}"><span class="th">${icon('x')}</span><span class="nm">없음</span><span class="badge">${icon('check', '', 3)}</span></button>`;
  const locked = !E.unlocked.has(key);
  const th = cachedThumb(slot, it.id, 96);
  const thumb = th ? `<img alt="" src="${th}">` : (E.thumbOk === false ? `<span class="tx">${esc(it.name)}</span>` : `<span class="ph">${icon(TABS.find((t) => t.k === slot).ic)}</span>`);
  const r = locked ? ruleOf(key) : null;
  const lab = locked ? `<span class="cond">${r ? esc((r.label || ruleLabel(r))) : '잠김'}</span>` : `<span class="nm">${esc(it.name)}</span>`;
  return `<button type="button" class="it${locked ? ' lock' : ''}${th ? '' : ' nothumb'}" data-k="${key}" aria-label="${esc(it.name)}${locked ? ' (잠김)' : ''}">
    <span class="th">${thumb}</span>${lab}${locked ? `<span class="lk">${icon('lock')}</span>` : `<span class="badge">${icon('check', '', 3)}</span>`}</button>`;
}

function renderSel() {
  const s = E.spec;
  if (!s) return;
  document.querySelectorAll('#edGrid .it').forEach((b) => {
    let on = false;
    if (b.dataset.animal) on = b.dataset.animal === s.animal;
    else if (b.dataset.color != null) on = Number(b.dataset.color) === s.color || PALETTE[b.dataset.color] === s.color;
    else if (b.dataset.k) { const [slot, id] = b.dataset.k.split(':'); on = s[slot] === id; }
    b.classList.toggle('on', on);
  });
}

async function fillAnimalThumbs() {
  const tab = E.tab;
  for (const a of ANIMALS) {
    if (E.tab !== tab || !$('s-join').classList.contains('on')) return;
    const sp = { animal: a.id, color: a.color };
    if (cachedAvatar(sp, 128)) continue;
    const u = await renderAvatar(sp, 128);
    const cell = document.querySelector(`#edGrid [data-animal="${a.id}"] .th`);
    if (u && cell) cell.innerHTML = `<img alt="" src="${u}">`;
  }
}

async function fillItemThumbs(slot) {
  for (const it of ITEM_SLOTS[slot]) {
    if (it.id === 'none') continue;
    if (E.tab !== slot || !$('s-join').classList.contains('on')) return;
    if (cachedThumb(slot, it.id, 96)) continue;
    const u = await itemThumb(slot, it.id, 96);
    const btn = document.querySelector(`#edGrid [data-k="${slot}:${it.id}"]`);
    if (!btn) continue;
    if (u) { btn.querySelector('.th').innerHTML = `<img alt="" src="${u}">`; btn.classList.remove('nothumb'); E.thumbOk = true; }
    else {
      // clay.itemThumb 이 아직 없으면 이름 타일로
      E.thumbOk = false;
      document.querySelectorAll('#edGrid .it.nothumb').forEach((b) => {
        const [s, id] = b.dataset.k.split(':');
        const nm = (ITEM_SLOTS[s] || []).find((x) => x.id === id)?.name || id;
        b.querySelector('.th').innerHTML = `<span class="tx">${esc(nm)}</span>`;
      });
      return;
    }
  }
}

function onGrid(e) {
  const b = e.target.closest('.it');
  if (!b) return;
  if (b.dataset.animal) { if (E.spec.animal === b.dataset.animal) return; push(); E.spec = { ...E.spec, animal: b.dataset.animal }; }
  else if (b.dataset.color != null) { const c = Number(b.dataset.color); if (E.spec.color === c) return; push(); E.spec = { ...E.spec, color: c }; }
  else if (b.dataset.k) {
    const [slot, id] = b.dataset.k.split(':');
    if (b.classList.contains('lock')) {
      const r = ruleOf(b.dataset.k);
      const name = (ITEM_SLOTS[slot] || []).find((x) => x.id === id)?.name || id;
      if (r) {
        const now = E.stats ? Math.min(r.n, Number(E.stats[r.stat]) || 0) : null;
        E.toast(`${name}: ${(r.label || ruleLabel(r))} 하면 열려요${now != null ? ` (지금 ${now}/${r.n}${STAT_UNIT(r.stat)})` : ''}`);
      } else E.toast(`${name}: 아직 잠겨 있어요`);
      E.vibrate(30);
      b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      return;
    }
    if (E.spec[slot] === id) { if (id === 'none') return; push(); E.spec = { ...E.spec, [slot]: 'none' }; }
    else { push(); E.spec = { ...E.spec, [slot]: id }; }
  }
  E.vibrate(8);
  paint(true);
}

/** 사용자가 이번에 뭔가 바꿨는지 */
export const isDirty = () => E.hist.length > 0;
