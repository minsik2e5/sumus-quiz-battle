// 캐릭터 꾸미기 (시안 3-avatar): 묶음 탭(동물·색 / 얼굴 / 몸 / 소품 / 이름 / 세리머니) → 칸 탭 → 아이템 타일
// openEditor(opts) 로 상태를 채우고, getSpec() 으로 결과를 읽는다. 저장/입장 버튼은 play.js 가 맡는다.
import { ITEM_SLOTS, SLOT_NAMES, SLOTS, SLOTS_3D, SLOT_GROUPS, VEST_COLORS, FREE_ITEMS, DEFAULT_RULES, ruleLabel, normAvatar } from '/clay/catalog.js';
import { icon } from '/clay/icons.js';
import { plateHtml } from '/clay/plate.js';
import { ANIMALS, PALETTE, COLOR_NAMES, fillAvatar, cachedAvatar, renderAvatar, itemThumb, cachedThumb, blobHtml, SLOT_IC, flatPreview, itemLabel } from './avatar.js';
import { playDance, stopDance } from './dance.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GROUP_IC = { base: 'paw', head: 'mood-smile', body: 'shirt', item: 'backpack', name: 'id', move: 'confetti' };
// SUMUS ISLAND: 이름표·칭호·세리머니는 게임 화면에 안 나와서 뺀다
const HIDE_GROUPS = ['name', 'move'];
const GROUPS = [{ id: 'base', name: '동물·색', slots: ['animal', 'color'] }, ...SLOT_GROUPS].filter((g) => !HIDE_GROUPS.includes(g.id)).map((g) => ({ ...g, ic: GROUP_IC[g.id] || 'star' }));
const SUB_NAME = { animal: '동물', color: '색', ...SLOT_NAMES };
const groupOf = (k) => GROUPS.find((g) => g.slots.includes(k)) || GROUPS[0];
const STAT_UNIT = (stat) => (stat === 'days' ? '일' : stat === 'correct' ? '개' : '번');
const is3D = (k) => SLOTS_3D.includes(k);
// 주사위: 칸마다 아이템을 걸 확률 (이름표·칭호·세리머니는 그대로 둔다)
const DICE_P = { hat: 0.5, face: 0.3, outfit: 0.45, hand: 0.4, fx: 0.2, eyes: 0.4, mouth: 0.4, pattern: 0.3, back: 0.25, shoes: 0.3, pet: 0.2 };

const E = {
  spec: null, group: 'base', tab: 'animal', last: {}, hist: [], unlocked: new Set(FREE_ITEMS), rules: DEFAULT_RULES, stats: null, name: '',
  toast: () => {}, vibrate: () => {}, onChange: () => {}, renderTimer: 0, thumbOk: null,
};

export function initEditor({ toast, vibrate, onChange }) {
  E.toast = toast || E.toast; E.vibrate = vibrate || E.vibrate; E.onChange = onChange || E.onChange;
  $('edTabs').innerHTML = GROUPS.map((g) => `<button type="button" class="etab" data-group="${g.id}">${icon(g.ic)}<span>${g.name}</span></button>`).join('');
  $('edTabs').addEventListener('click', (e) => { const b = e.target.closest('.etab'); if (b) { setGroup(b.dataset.group); E.vibrate(6); } });
  $('edSubs').addEventListener('click', (e) => { const b = e.target.closest('.esub'); if (b) { setTab(b.dataset.tab); E.vibrate(6); } });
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
 * opts: { spec, unlocked:Set|array, rules, stats, focus:'hat:wizard'|slot, name }
 */
export function openEditor(opts = {}) {
  setData(opts);
  if (opts.name !== undefined) E.name = opts.name;
  E.spec = normAvatar(opts.spec || randomSpec(), E.unlocked);
  E.hist = [];
  E.last = {};
  let tab = 'animal';
  if (opts.focus) {
    const [slot, id] = String(opts.focus).split(':');
    // 새 아이템을 바로 입혀서 보여 준다 (되돌리기로 원래대로)
    if (SLOTS.includes(slot)) { tab = slot; if (id && E.unlocked.has(`${slot}:${id}`) && E.spec[slot] !== id) { E.hist = [{ ...E.spec }]; E.spec[slot] = id; } }
  }
  E.tab = ''; E.group = '';
  setGroup(groupOf(tab).id, tab);
  paint(false);
  if (opts.focus && tab === 'dance' && E.spec.dance !== 'none') setTimeout(() => dance(E.spec.dance), 450);
}

/** 이름표에 쓰는 이름 (손님이 이름을 쓰는 동안 바로 반영) */
export function setEditorName(name) {
  E.name = name || '';
  paintWho();
  if (E.tab === 'plate') renderGrid();
}

/** 잠금 정보만 바꾸기 (서버 응답이 늦게 왔을 때) */
export function updateUnlocks(opts = {}) {
  setData(opts);
  if (opts.spec) E.spec = normAvatar(opts.spec, E.unlocked);
  renderSubs();
  renderGrid();
  paint(false);
}

function setData(opts) {
  if (opts.unlocked) E.unlocked = new Set([...FREE_ITEMS, ...opts.unlocked]);
  if (Array.isArray(opts.rules)) E.rules = opts.rules;
  if (opts.stats !== undefined) E.stats = opts.stats;
}

export function getSpec() { return normAvatar(E.spec, E.unlocked); }
export { stopDance };

function push() { E.hist.push({ ...E.spec }); if (E.hist.length > 40) E.hist.shift(); }

function randomSpec() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const a = pick(ANIMALS);
  const cur = E.spec || {};
  const s = { animal: a.id, color: Math.random() < 0.45 ? a.color : Math.floor(Math.random() * PALETTE.length), vestColor: pick(VEST_COLORS), vestNum: Math.floor(Math.random() * 100) };
  for (const k of SLOTS) {
    if (!(k in DICE_P)) { s[k] = cur[k] || 'none'; continue; }
    const have = ITEM_SLOTS[k].filter((i) => i.id !== 'none' && E.unlocked.has(`${k}:${i.id}`));
    s[k] = have.length && Math.random() < DICE_P[k] ? pick(have).id : 'none';
  }
  return s;
}

// ---------------------------------------------------------------- 탭
function setGroup(gid, tab) {
  const g = GROUPS.find((x) => x.id === gid) || GROUPS[0];
  const want = tab && g.slots.includes(tab) ? tab : (E.last[g.id] || g.slots[0]);
  if (E.group !== g.id) {
    E.group = g.id;
    document.querySelectorAll('#edTabs .etab').forEach((b) => b.classList.toggle('on', b.dataset.group === g.id));
    E.tab = '';
  }
  renderSubs();
  setTab(want);
}

function renderSubs() {
  const g = GROUPS.find((x) => x.id === E.group) || GROUPS[0];
  const box = $('edSubs');
  box.innerHTML = g.slots.map((k) => {
    const used = E.spec && SLOTS.includes(k) && E.spec[k] && E.spec[k] !== 'none';
    return `<button type="button" class="esub${k === E.tab ? ' on' : ''}" data-tab="${k}">${esc(SUB_NAME[k] || k)}${used ? '<i class="dot"></i>' : ''}</button>`;
  }).join('');
}

function setTab(k) {
  if (E.tab === k) return;
  E.tab = k;
  E.last[E.group] = k;
  document.querySelectorAll('#edSubs .esub').forEach((b) => b.classList.toggle('on', b.dataset.tab === k));
  const on = document.querySelector('#edSubs .esub.on');
  if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* */ } }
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
  paintWho();
  preview(false, changed);
  $('edUndo').disabled = !E.hist.length;
  if (changed) { E.onChange(getSpec()); refreshDots(); }
}

// 이름표·칭호만 바뀜: 캐릭터 그림은 그대로, 이름표만 톡
function paintFlat() {
  renderSel();
  paintWho();
  const np = $('edName').firstElementChild;
  if (np) { np.classList.remove('np-pop'); void np.offsetWidth; np.classList.add('np-pop'); }
  $('edUndo').disabled = !E.hist.length;
  E.onChange(getSpec());
  refreshDots();
}

function paintWho() {
  const el = $('edName');
  if (!el || !E.spec) return;
  el.innerHTML = plateHtml(E.name || '이름을 써요', E.spec, { size: 'md' });
}

function refreshDots() {
  document.querySelectorAll('#edSubs .esub').forEach((b) => {
    const k = b.dataset.tab;
    const used = SLOTS.includes(k) && E.spec[k] && E.spec[k] !== 'none';
    const dot = b.querySelector('.dot');
    if (used && !dot) b.insertAdjacentHTML('beforeend', '<i class="dot"></i>');
    else if (!used && dot) dot.remove();
  });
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
  $('edSlotName').textContent = SUB_NAME[k] || '';
  g.className = 'egrid ' + (k === 'color' ? 'colors' : k === 'animal' ? 'animals' : `items s-${k}`);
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
    $('edHint').textContent = k === 'dance' ? '누르면 춤을 춰요' : have < real.length ? '게임하면 더 열려요' : '';
    // 가진 것 먼저, 잠긴 것은 뒤 (가까운 것부터)
    const open = list.filter((i) => i.id === 'none' || E.unlocked.has(`${k}:${i.id}`));
    const locked = real.filter((i) => !E.unlocked.has(`${k}:${i.id}`)).sort((a, b) => progress(`${k}:${b.id}`) - progress(`${k}:${a.id}`));
    g.innerHTML = [...open, ...locked].map((i) => tileHtml(k, i)).join('');
    if (is3D(k)) fillItemThumbs(k);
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
  const badge = `<span class="badge">${icon('check', '', 3)}</span>`;
  const flat = !is3D(slot);
  if (it.id === 'none' && !(slot === 'plate')) {
    const ic = slot === 'eyes' || slot === 'mouth' ? 'paw' : 'x';
    return `<button type="button" class="it none" data-k="${key}"><span class="th">${icon(ic)}</span><span class="nm">${esc(it.name)}</span>${badge}</button>`;
  }
  const locked = it.id !== 'none' && !E.unlocked.has(key);
  const r = locked ? ruleOf(key) : null;
  const cond = locked ? `<span class="cond">${r ? esc((r.label || ruleLabel(r))) : '잠김'}</span>` : '';
  const corner = locked ? `<span class="lk">${icon('lock')}</span>` : badge;
  const aria = `${esc(it.name)}${locked ? ' (잠김)' : ''}`;
  if (flat) {
    // 이름표·칭호·세리머니: 그림 대신 HTML 미리보기
    const pv = flatPreview(slot, it.id, { name: E.name || '이름', size: 'sm', iconFn: (n) => icon(n) });
    const nm = slot === 'title' ? '' : `<span class="nm">${esc(it.name)}</span>`;
    return `<button type="button" class="it flat f-${slot}${locked ? ' lock' : ''}" data-k="${key}" aria-label="${aria}">
      <span class="th">${pv || ''}</span>${locked ? cond : nm}${corner}</button>`;
  }
  const th = cachedThumb(slot, it.id, 96);
  const thumb = th ? `<img alt="" src="${th}">` : (E.thumbOk === false ? `<span class="tx">${esc(it.name)}</span>` : `<span class="ph">${icon(SLOT_IC[slot] || 'star')}</span>`);
  return `<button type="button" class="it${locked ? ' lock' : ''}${th ? '' : ' nothumb'}" data-k="${key}" aria-label="${aria}">
    <span class="th">${thumb}</span>${locked ? cond : `<span class="nm">${esc(it.name)}</span>`}${corner}</button>`;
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
        b.querySelector('.th').innerHTML = `<span class="tx">${esc(itemLabel(s, id))}</span>`;
      });
      return;
    }
  }
}

function dance(id) {
  if (!id || id === 'none') { stopDance(); return; }
  playDance($('preview'), getSpec(), id).then((ok) => {
    if (ok === false && !E.danceWarned) { E.danceWarned = true; E.toast('세리머니는 빔 화면 시상대에서 볼 수 있어요', '', 2400, 'confetti'); }
  });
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
      const name = itemLabel(slot, id);
      if (r) {
        const now = E.stats ? Math.min(r.n, Number(E.stats[r.stat]) || 0) : null;
        E.toast(`${name}: ${(r.label || ruleLabel(r))} 하면 열려요${now != null ? ` (지금 ${now}/${r.n}${STAT_UNIT(r.stat)})` : ''}`);
      } else E.toast(`${name}: 아직 잠겨 있어요`);
      E.vibrate(30);
      b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      return;
    }
    if (slot === 'dance') {
      // 세리머니: 누르면 고르고 바로 춤 (이미 고른 것을 누르면 다시 춤)
      if (E.spec.dance !== id) { push(); E.spec = { ...E.spec, dance: id }; E.vibrate(8); paintFlat(); }
      else E.vibrate(6);
      dance(id);
      return;
    }
    if (E.spec[slot] === id) { if (id === 'none') return; push(); E.spec = { ...E.spec, [slot]: 'none' }; }
    else { push(); E.spec = { ...E.spec, [slot]: id }; }
    if (!is3D(slot)) { E.vibrate(8); paintFlat(); return; } // 이름표·칭호는 그림을 다시 그릴 필요 없음
  }
  stopDance();
  E.vibrate(8);
  paint(true);
}

/** 사용자가 이번에 뭔가 바꿨는지 */
export const isDirty = () => E.hist.length > 0;
