import { api, esc, icon, toast, num, rangeLabel, modal, dialogOpen, buttonBusy } from './ui.js';
import { CHARACTERS, PET_FORMS, seasonStage, petReady } from './core.js';
import { avatar, petKey, showPose, holdPose, preloadPoses } from './character.js';
import { getRanges, periodFolders, periodGroups, noWordsYet, wordsComingCard } from './student.js';
import { isSharedCode, sharedCount, effectiveKind, withKind, kindChips, loadUnits, sharedWords, setKind } from './common-book.js';
import { openSheet } from './sheet.js';
import { openFriendSheet } from './friend-sheet.js';
import { petJosa } from './pet-moments.js';
import { startPractice } from './sessions.js';
import { TITLES, TITLE_KEYS, titleProgress } from './titles.js';
import { titleBadge, titleEmblem, tierEmblem, coin, trophy, artOr, uiArt } from './emblems.js';
import { titleState, openTitleDetail } from './titles-ui.js';
import { mountLeagueBoard, clearLeagueCache, shownTitle } from './league-ui.js';
import { createPracticeMatch, practiceQuestions, BOT_LEVELS } from './battle-bot.js';
import { BATTLE, BATTLE_MODES, PET_SKILLS, PET_SKILL_NEED, petSkill } from './battle-engine.js';
import { BOT_WIN_REWARDS, BOT_TRY_REWARD, BOT_DAILY, BOT_MIN_RIGHT } from './rewards.js';
import { tournamentCard, openBracket } from './tournament-ui.js';
import { openMiniGame } from './word-minigame-ui.js';
import { bonusText } from './word-minigame.js';
import { elementOf, paletteOf, tierOf, fxCap, fxLite, fxShot, fxImpact, fxSpeedLines, fxPunch, fxSkillCutIn, fxSignature, fxLunge, fxRecoil, fxShield, fxHeal, fxPowerUp, fxToxic, fxEdge, fxRank, comboRank, auraLevel } from './battle-fx.js';
import { monsterInfo, MONSTER_ART, MONSTER_LEVELS, MONSTER_LEVEL_KEYS, MONSTER_DAILY, MONSTER_TRY, monsterOpen, stageLevel, stageMonster, isBossStage } from './monsters.js';
import { playSound, unlockSound, preloadSound } from './sound.js';
import { openDungeon } from './dungeon.js';

// Yacha battle screens: lobby (create / join / practice, league, my record), waiting room,
// the match, and the result. A match runs in a battle room on the server (or, for a practice
// match, on the phone: battle-bot.js); this module only draws what the room says and sends
// answers. Pet skills fire by themselves (V13.72). It owns #app while A.screen === 'battle'.

const STAKES = [10, 30, 50];
// V13.94: full HP comes with the match (250; a room started before V13.94 had 100).
const maxHp = () => B?.view?.max_hp || 100;
const matchMs = mode => BATTLE_MODES[mode === 'skill' ? 'skill' : 'speed'].match_ms;
const clockText = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const minutesText = ms => `${Math.floor(ms / 60000) ? `${Math.floor(ms / 60000)}분` : ''}${ms % 60000 ? ` ${Math.round(ms % 60000 / 1000)}초` : ''}`.trim();
// V13.72 "3번 연속 맞히면" (토리: 2번).
const skillWhen = s => `${s.need}번 연속 맞히면`;
// Why a match ended, from the point of view of the player reading the result.
const REASONS = { end: () => '시간 종료', forfeit: mine => mine ? '대결을 포기했어요' : '상대가 대결을 포기했어요', disconnect: mine => mine ? '연결이 끊겨 패배했어요' : '상대의 연결이 끊겼어요', cancelled: () => '대결이 취소됐어요' };

// V13.82: who won a match that ended on equal HP.
const TIEBREAKS = {
  ko_first: mine => mine ? '먼저 쓰러뜨려서 이겼어요' : '상대가 먼저 쓰러뜨렸어요',
  correct: mine => mine ? '더 많이 맞혀서 이겼어요' : '상대가 더 많이 맞혔어요',
  speed: mine => mine ? '정답 속도가 더 빨라서 이겼어요' : '상대의 정답 속도가 더 빨랐어요'
};
const EMOTES = { lol: 'ㅋㅋ', come: '덤벼!', gg: 'GG', nice: '좋았어!' };
// V13.67 modes: 스피드전 (the original) and 실력전 (spelling words typed on the phone's keyboard, V13.103).
const MODE_ICONS = {
  speed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  skill: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>'
};
const modeName = mode => BATTLE_MODES[mode === 'skill' ? 'skill' : 'speed'].name;
const modeTag = mode => `<span class="yb-mode-tag ${mode === 'skill' ? 'skill' : 'speed'}">${MODE_ICONS[mode === 'skill' ? 'skill' : 'speed']}${modeName(mode)}</span>`;
const REMATCH_MS = 2 * 60000;

let B = null; // current screen state

/* ---------- sound and vibration (one switch, remembered on this phone) ---------- */
const pref = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const setPref = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const soundOn = () => pref('sumus-yacha-sound', 'on') === 'on';
const emotesShown = () => pref('sumus-yacha-emotes', 'on') === 'on';
let audio = null;
// Short synthesized tones: no sound files to download. iPhones ignore vibration.
const SFX = {
  tick: [[880], { len: .08, vol: .035 }], go: [[660, 990], {}],
  hit: [[520, 780], { type: 'triangle' }], crit: [[520, 780, 1040], { type: 'square', vol: .03 }],
  hurt: [[190, 120], { type: 'sawtooth', vol: .035, len: .18 }], wrong: [[220], { type: 'square', vol: .03, len: .2 }],
  skill: [[660, 880, 1320], { gap: .05 }], fever: [[440, 660, 880, 1100], { type: 'square', gap: .06, vol: .03 }],
  win: [[523, 659, 784, 1047], { gap: .1, len: .22 }], lose: [[392, 330, 262], { gap: .14, len: .26, type: 'triangle' }],
  emote: [[990], { len: .06, vol: .025 }]
};
// V13.116: the same moments play recorded sound files first (sound.js); the tones above are the
// fallback while a file is not downloaded yet.
const SFX_FILE = {
  tick: ['tick'], go: ['combo'], hit: ['hit', { vary: .04 }], crit: ['smash'], hurt: ['hurt', { vary: .03 }], wrong: ['wrong'],
  skill: ['skill'], fever: ['combo', { rate: 1.12 }], win: ['clear'], lose: ['fail'], emote: ['tap', { gain: .7 }]
};
function unlockAudio() {
  if (!soundOn()) return;
  unlockSound(); preloadSound(['smash', 'clear', 'fail', 'burst']);
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch {}
}
function sfx(name, buzz = 0) {
  if (!soundOn()) return;
  const file = SFX_FILE[name];
  if (file && playSound(...file)) { if (buzz) try { navigator.vibrate?.(buzz); } catch {} return; }
  const [notes, { type = 'sine', gap = .07, len = .14, vol = .045 } = {}] = SFX[name] || [[]];
  try {
    unlockAudio();
    const t0 = audio.currentTime;
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = t0 + i * gap;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + len + .02);
    });
  } catch {}
  if (buzz) try { navigator.vibrate?.(buzz); } catch {}
}
// V13.105 전투 화면 효과 소리: a falling low tone (a thump, heavier with the damage), a tick that
// climbs with the combo and a KO boom with a noise burst. Vibration only with the sound on.
function buzzFx(pattern) { if (soundOn() && 'vibrate' in navigator) try { navigator.vibrate(pattern); } catch {} }
function sweep(f0, f1, len, vol, type = 'sine', at = 0) {
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + len + .02);
}
function noise(len, vol, at = 0) {
  const t = audio.currentTime + at, n = Math.floor(audio.sampleRate * len), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = audio.createBufferSource(), g = audio.createGain(), lp = audio.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 900; s.buffer = buf; g.gain.value = vol;
  s.connect(lp); lp.connect(g); g.connect(audio.destination); s.start(t);
}
function sfxThump(dmg, crit = false) {
  if (!soundOn()) return;
  const tier = dmgTier(dmg);
  if (playSound(tier >= 3 || crit ? 'smash' : 'hit', { rate: 1.06 - tier * .04, gain: .8 + tier * .07, vary: .04 })) {
    if (crit) playSound('slash', { gain: .6, at: .02 });
    if (tier >= 3 || crit) buzzFx(crit ? [35, 25, 60] : 45);
    return;
  }
  try { unlockAudio(); sweep(150 + tier * 10, 42, .16 + tier * .05, .05 + tier * .025); if (tier > 1 || crit) noise(.09 + tier * .03, .05 + tier * .03); if (crit) sweep(1400, 700, .12, .03, 'square', .02); } catch {}
  if (tier >= 3 || crit) buzzFx(crit ? [35, 25, 60] : 45);
}
// V13.115 the shot of an element leaves with its own whoosh (water bubbles up, ice rings high, fire roars low).
const SHOT_SFX = { flame: [320, 120, 'sawtooth', .03], ice: [2400, 1500, 'triangle', .025], water: [380, 900, 'sine', .04], leaf: [900, 500, 'triangle', .025], earth: [160, 70, 'square', .035], wind: [1200, 380, 'triangle', .03], toxic: [260, 520, 'sine', .035], star: [900, 1700, 'triangle', .03] };
function sfxShot(el, big = false) {
  if (!soundOn()) return;
  const [f0, f1, type, vol] = SHOT_SFX[el] || SHOT_SFX.star;
  try { unlockAudio(); noise(.11, .03 + (big ? .02 : 0)); sweep(f0, f1, .18, vol + (big ? .015 : 0), type); } catch {}
}
function sfxCombo(n) {
  if (!soundOn()) return;
  // two semitones higher per combo step, at most an octave
  if (playSound('correct', { rate: 2 ** (Math.min(Math.max(n - 2, 0), 6) / 6), gain: .7 })) return;
  const f = 620 * 2 ** (Math.min(n - 2, 10) / 12 * 2);
  try { unlockAudio(); sweep(f, f * 1.5, .09, .035, 'triangle'); sweep(f * 1.5, f * 2, .08, .025, 'triangle', .06); } catch {}
}
function sfxKO() {
  if (!soundOn()) return;
  if (playSound('smash', { rate: .8, gain: 1.1 })) { playSound('burst', { at: .06, rate: .9 }); buzzFx([90, 50, 180]); return; }
  try { unlockAudio(); sweep(110, 28, .9, .14); sweep(220, 40, .5, .05, 'sawtooth'); noise(.5, .16); noise(.3, .08, .18); } catch {}
  buzzFx([90, 50, 180]);
}

// V13.68: the lobby is drawn inside the 야차전 tab (`host`, with the app's menu around it);
// a room or a match takes the whole screen (#app).
let host = null;
const root = () => host || document.getElementById('app');
const serverNow = () => Date.now() + (B?.clockOffset || 0);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Timers that draw on this screen; they do nothing once the screen (or a newer one) took over.
function later(fn, ms) {
  const cur = B;
  const id = setTimeout(() => { if (B === cur && !cur.closing) fn(); }, ms);
  cur.timers = [...(cur.timers || []), id];
}
const petName = pet => pet?.name || CHARACTERS[petKey(pet?.key)]?.ko || '';
// V13.94 몬스터 잡기: a monster's picture (its own art once it arrives, until then a pet picture
// recoloured), and who a player is in the match lines (a monster has no pet name).
// V13.95 the art sits in the same box as a pet picture (avatar-img), so showPose() can swap it.
// V13.105 a monster coming round again stronger (level 19 and up, `round`) is tinted.
function monsterPic(m, { size = '', pose = '' } = {}) {
  const mon = monsterInfo(m?.key), round = Math.min(9, Math.max(0, Number(m?.round) || 0));
  const cls = round ? ' mon-round' : '', tint = round ? `;--mon-round:${round * 40}deg` : '';
  if (MONSTER_ART.has(mon.key)) return `<div class="avatar-art avatar-img mon-art ${size}${cls}" style="--pet-grow:1${tint}"><img src="/assets/monsters/${mon.key}${pose ? '-' + pose : ''}.webp" alt="${esc(mon.name)}" width="512" height="512" decoding="async" draggable="false"></div>`;
  return `<div class="mon-temp ${size}${cls}" style="--mon-filter:${mon.temp.filter};--mon-color:${mon.color}${tint}">${avatar(mon.temp.pet, { size, form: mon.temp.form })}</div>`;
}
// V13.109 전투 배경: a monster fight in the forest (a boss in the boss hall), the robot in its
// training room, a match on the rooftop arena; until 11/7 (the Halloween part of the 가을 이벤트) the matches use the Halloween stage.
const arenaBg = f => f?.monster ? (f.monster.boss ? 'bg-boss' : 'bg-forest') : seasonStage() ? `bg-${seasonStage()}` : B.room?.practice || B.local ? 'bg-practice' : 'bg-arena';
const petArt = (p, opts = {}) => p?.monster ? monsterPic(p.monster, opts) : avatar(p?.pet?.key, { form: p?.pet?.form ?? 1, ...opts });
const whoName = p => p?.monster ? (p.name || monsterInfo(p.monster.key).name) : petName(p?.pet);

// opts.accept: a challenge from the home screen ({ code, stake, host }) to confirm right away.
// opts.tournament: { tid, mid } a tournament match to start or join (V13.66).
export async function openBattle(A, exit, opts = {}) {
  closeSocket();
  host = opts.embedded || null;
  const startTab = opts.tab || A.yachaTab;
  B = { A, exit, embedded: !!host, stake: 10, ranges: null, joinCode: '', help: {}, tab: tabOf(startTab), recordSub: startTab === 'me' ? 'me' : 'league', botLevel: 'normal', mode: pref('sumus-yacha-mode', 'speed') === 'skill' ? 'skill' : 'speed' };
  root().innerHTML = shell('<div class="yb-loading">야차전을 준비하고 있어요…</div>');
  bindRoot();
  try {
    const [{ battle }, history] = await Promise.all([api('/battle/current'), api('/battle/history')]);
    B.history = history;
    if (battle) return enterRoom(battle);
    lobby();
    if (opts.accept) acceptChallenge(opts.accept);
    if (opts.tournament) playTournament(opts.tournament.tid, opts.tournament.mid);
  } catch (err) {
    toast(err.message);
    // V13.71: inside the 야차전 tab, leaving re-rendered the tab, which opened the lobby again and
    // failed again in a loop. Show the error in the tab and let the student retry instead.
    if (B?.embedded) {
      root().innerHTML = shell(`<div class="yb-loading yb-error-v1371"><p>야차전을 불러오지 못했어요.<br><small>${esc(err.message || '잠시 후 다시 시도해 주세요.')}</small></p><button type="button" class="btn primary" data-yb-retry>다시 시도</button></div>`);
      root().querySelector('[data-yb-retry]')?.addEventListener('click', () => openBattle(A, exit, opts));
      return;
    }
    leaveScreen();
  }
}

// The 야차전 tab: draws the lobby in `el` (a fresh element on every app render).
export function mountYacha(el, A, exit, opts = {}) {
  if (!el || el.dataset.mounted) return;
  el.dataset.mounted = '1';
  openBattle(A, exit, { ...(opts || {}), embedded: el });
}
// Leaves the tab for the full screen when a room opens or a match starts.
function goFull() {
  if (!B?.embedded) return;
  if (host) { host.onclick = null; host.oninput = null; }
  host = null;
  B.embedded = false;
  B.A.screen = 'battle';
  root().innerHTML = shell('');
  bindRoot();
  window.scrollTo(0, 0);
}
function shell(content) {
  if (B?.embedded) return `<div class="battle-app yb-embedded"><header class="yb-top yb-top-tab"><strong>야차전</strong><span class="yb-top-note" id="yb-top-note"></span><button type="button" class="yb-sound" data-yb="sound" aria-pressed="${soundOn()}" aria-label="효과음과 진동">${soundOn() ? '소리 켜짐' : '소리 꺼짐'}</button></header><main class="yb-main" id="yb-main">${content}</main></div>`;
  return `<div class="session-app battle-app"><header class="yb-top"><button type="button" class="yb-back" data-yb="exit" aria-label="나가기">${icon('back')}</button><strong>야차전</strong><span class="yb-top-note" id="yb-top-note"></span><button type="button" class="yb-sound" data-yb="sound" aria-pressed="${soundOn()}" aria-label="효과음과 진동">${soundOn() ? '소리 켜짐' : '소리 꺼짐'}</button></header><main class="yb-main" id="yb-main">${content}</main></div>`;
}
function main(html) { const m = document.getElementById('yb-main'); if (m) m.innerHTML = html; }

function bindRoot() {
  root().onclick = event => {
    // Tournament cards use the app's own data-action names; inside the battle screen they are
    // handled here (the app's click handler steps aside while a screen is open).
    const card = event.target.closest('[data-action="tournament-play"],[data-action="tournament-bracket"]');
    if (card && !card.disabled) return card.dataset.action === 'tournament-play' ? playTournament(card.dataset.tournament, card.dataset.match, card) : showBracket(card.dataset.tournament);
    const b = event.target.closest('[data-yb]'); if (!b || b.disabled) return;
    const act = b.dataset.yb;
    unlockAudio(); // phones start audio only from a tap
    if (act === 'sound') { setPref('sumus-yacha-sound', soundOn() ? 'off' : 'on'); b.setAttribute('aria-pressed', soundOn()); b.textContent = soundOn() ? '소리 켜짐' : '소리 꺼짐'; return; }
    if (act === 'emote') return sendEmote(b);
    if (act === 'emotes-toggle') { setPref('sumus-yacha-emotes', emotesShown() ? 'off' : 'on'); drawEmotes(); return; }
    if (act === 'rematch') return askRematch(b);
    if (act === 'offer-yes') return acceptOffer(b);
    if (act === 'offer-no') return declineOffer(b);
    if (act === 'review') return reviewWords();
    if (act === 'exit') return tryExit();
    if (act === 'home') { B.A.tab = 'home'; return leaveScreen(); }
    if (act === 'range') { toggleRange(b.dataset.code); return; }
    if (act === 'kind') { setKind(B.A, b.dataset.kind); lobby(); return; } // V13.253 [전체] [표제어만] [파생어만]
    if (act === 'stake') { B.stake = Number(b.dataset.stake); lobby(); return; }
    if (act === 'range-mode') { setPref('sumus-yacha-range-mode', b.dataset.rangeMode === 'same' ? 'same' : 'each'); lobby(); return; }
    if (act === 'tab') { B.tab = B.A.yachaTab = tabOf(b.dataset.tab); if (b.dataset.sub) B.recordSub = b.dataset.sub === 'me' ? 'me' : 'league'; lobby(); window.scrollTo(0, 0); return; }
    if (act === 'sub') { B.recordSub = b.dataset.sub === 'me' ? 'me' : 'league'; lobby(); return; }
    if (act === 'help') { B.help[b.dataset.key] = !B.help[b.dataset.key]; lobby(); return; }
    if (act === 'range-sheet') return openRangeSheet();
    if (act === 'join-sheet') return openJoinSheet();
    if (act === 'bot-level') { B.botLevel = b.dataset.level; lobby(); return; }
    if (act === 'mode') { B.mode = b.dataset.mode === 'skill' ? 'skill' : 'speed'; setPref('sumus-yacha-mode', B.mode); lobby(); return; }
    if (act === 'key') return spellKey(b.dataset.key);
    if (act === 'spell-go') return spellSubmit();
    if (act === 'bot') return startBotMatch(b);
    if (act === 'bot-again') return botAgain(b);
    if (act === 'reward-retry') return retryReward(b);
    if (act === 'monster-go') return askMonster(Number(b.dataset.stage), b.dataset.level);
    if (act === 'monster-again') { const m = B.monsterSetup; nextScreen(); return m ? startMonster(m.stage, m.level, b) : null; }
    if (act === 'monster-more') { B.monsterAll = !B.monsterAll; lobby(); return; }
    if (act === 'monster-words') { B.monsterWordsOpen = !(B.monsterWordsOpen || !monsterWords().ok); lobby(); return; }
    // V13.128 던전: 탭에서 던전 화면(dungeon.js, 전체 화면)으로 넘어간다. 나오면 야차전 던전 탭으로 돌아온다.
    if (act === 'dungeon') { const { A, exit } = B; clearInterval(B.offerTimer); closeSocket(); root().onclick = null; root().oninput = null; B = null; host = null; A.yachaTab = 'dungeon'; return openDungeon(A, exit); }
    // V13.149 게임 탭: 짝 맞추기 · 단어 낚시(전체 화면), 교실 게임(선생님 TV의 보물 사냥 · 반 낚시) 참가.
    if (act === 'monster-list') { B.A.tab = 'yacha'; B.A.yachaTab = 'monster'; return leaveScreen(); }
    if (act === 'title') return openTitleDetail(B.A, b.dataset.key);
    if (act === 'create') return createRoom(b);
    if (act === 'challenge') return pickFriend(b);
    if (act === 'join') return joinRoom(b);
    if (act === 'cancel') return cancelRoom(b);
    if (act === 'answer') return pickChoice(Number(b.dataset.choice), b);
    if (act === 'leave') return confirmLeave();
    if (act === 'reconnect') return reconnect();
    if (act === 'again') { B.A.tab = 'yacha'; return leaveScreen(); }
  };
}

/* ---------- lobby ---------- */
// V13.94: the ranges a student battles with are remembered on the phone. The first time they
// are the ranges picked on the 학습 screen (what the student is memorizing now).
const rangesKey = () => `sumus-yacha-ranges:${B.A.data.profile.id}`;
function lobbyRanges() {
  const A = B.A, grade = A.data.profile.class_name;
  const { codes, selected, count } = getRanges(A, A.school, grade);
  const counts = new Map(); for (const code of codes) counts.set(code, count(code));
  if (!B.ranges) {
    let saved = []; try { saved = JSON.parse(pref(rangesKey(), '[]')); } catch {}
    const known = list => (Array.isArray(list) ? list : []).map(String).filter(code => codes.includes(code));
    const pick = [known(saved), known(selected)].find(list => list.reduce((n, c) => n + (counts.get(c) || 0), 0) >= 8);
    B.ranges = new Set(pick || codes.filter(c => (counts.get(c) || 0) >= 8).slice(0, 1));
  }
  // V13.253 공용 단어장(능률VOCA 어원편) 단원: 표제어만 · 파생어만이면 그 유형 수(그 유형이 없는 단원은 0).
  const kind = effectiveKind(A, [...B.ranges]);
  if (kind) for (const code of codes) if (isSharedCode(A, code)) counts.set(code, sharedCount(A, code, kind));
  return { codes, counts, studying: (selected || []).map(String) };
}
function toggleRange(code) { B.ranges.has(code) ? B.ranges.delete(code) : B.ranges.add(code); setPref(rangesKey(), JSON.stringify([...B.ranges])); lobby(); }
// V13.94 단어 범위: 'each' — a friend who studies another range gets the words of their own range
// on every turn; 'same' — the friend plays my words.
const rangeMode = () => pref('sumus-yacha-range-mode', 'each') === 'same' ? 'same' : 'each';
const myRanges = () => (B.ranges ? withKind(B.A, [...B.ranges]) : []); // V13.253 공용 단원은 'DAY 01@h'처럼 유형을 붙여 보낸다
// V13.253 로보 대결 · 몬스터처럼 이 폰이 문제를 만드는 판: 고른 공용 단원을 먼저 받아 그 단어(유형 반영)를 쓴다.
async function pickedWords(codes) {
  const A = B.A;
  await loadUnits(A, codes);
  const { words } = getRanges(A, A.school, A.data.profile.class_name);
  return withKind(A, codes).flatMap(code => isSharedCode(A, code) ? sharedWords(A, code) : words.filter(word => String(word.range_code) === code));
}
// What the joining student is told about the words before saying yes.
// V13.125: a room of another school is always 각자 내 범위 (its codes are that school's 과).
function rangeDeal(room) {
  const hostRanges = room.host_ranges || [], mine = myRanges();
  const same = !mine.length || (mine.length === hostRanges.length && mine.every(code => hostRanges.includes(code)));
  if (room.cross_school) return `<p class="ya-deal each"><b>각자 내 범위</b>로 겨뤄요. 학교가 달라서 각자 우리 학교 단어가 나와요.<span>나: ${esc(mine.length ? rangesText(mine) : '범위를 골라 주세요')} · ${esc(room.host)}(${esc(room.host_school)}): ${esc(rangesText(hostRanges, room.host_school))}</span></p>`;
  if (room.range_mode === 'each' && !same) return `<p class="ya-deal each"><b>각자 내 범위</b>로 겨뤄요.<span>나: ${esc(rangesText(mine))} · ${esc(room.host)}: ${esc(rangesText(hostRanges))}</span></p>`;
  return hostRanges.length ? `<p class="ya-deal"><b>${esc(rangesText(hostRanges))}</b> 단어로 겨뤄요.</p>` : '';
}

// V13.132 야차전 탭 (Design A안): 대결 · 몬스터 · 던전 · 기록 한 줄. 기록 안에 [리그 | 내 전적].
// V13.151 '게임' 탭(짝 맞추기 · 교실 게임)은 놀이터로 옮겼다(arcade-games.js). 예전 'games'로 열면 대결이 열린다.
// 이전 탭 이름(league · me)은 기록으로 열린다. 설명 문장은 작은 ? 안에 들어 있다.
const LOBBY_TABS = [['play', '대결', 'nav-yacha'], ['monster', '몬스터', 'monster-tab'], ['dungeon', '던전', 'dungeon-tab'], ['record', '기록', 'trophy-s']];
const tabOf = key => key === 'league' || key === 'me' ? 'record' : LOBBY_TABS.some(([k]) => k === key) ? key : 'play';
const tierLabel = name => /리그$/.test(name) ? name : `${name} 리그`;
const helpButton = key => `<button type="button" class="yl-q${B.help[key] ? ' on' : ''}" data-yb="help" data-key="${key}" aria-expanded="${!!B.help[key]}" aria-label="설명 ${B.help[key] ? '닫기' : '보기'}">?</button>`;
const helpNote = (key, html) => B.help[key] ? `<p class="yl-help" role="note">${html}</p>` : '';

function lobby() {
  const A = B.A, g = A.data.stats, h = B.history || { record: { wins: 0, losses: 0, draws: 0 }, battles: [], lost_today: 0, daily_loss_cap: 150 };
  const tab = tabOf(B.tab), sub = B.recordSub === 'me' ? 'me' : 'league';
  const pet = g.pet, league = h.league || A.data.league, r = h.record;
  const played = r.wins + r.losses + r.draws;
  // V13.251 위쪽 카드는 대결 탭에서만 크게, 몬스터 · 던전 · 기록 탭에서는 작은 한 줄(같은 카드가 탭마다 반복되지 않게).
  main(`
    <section class="yl-hero${tab === 'play' ? '' : ' yl-hero-slim'}" style="--arena:url(/assets/battle/${arenaBg()}.webp)" aria-label="야차전">
      <div class="yl-hero-pet">${pet ? avatar(pet.key, { form: pet.form }) : ''}</div>
      <div class="yl-hero-copy">
        <h1><span>${pet ? esc(`${petJosa(petName(pet), '과', '와')} 출전 준비!`) : '야차전'}</span>${pet ? helpButton('skill') : ''}</h1>
        <div class="yl-record" role="group" aria-label="내 전적"><span><b>${num(r.wins)}</b> 승</span><span><b>${num(r.losses)}</b> 패</span><span><b>${played ? `${r.win_rate}%` : '—'}</b> 승률</span></div>
      </div>
      ${league?.tier ? `<button type="button" class="yl-league" data-yb="tab" data-tab="record" data-sub="league" aria-label="이번 주 리그 ${esc(league.tier.name)} ${num(league.points)}점${league.rank ? ` ${league.rank}위` : ''}">${esc(tierLabel(league.tier.name))}</button>` : ''}
    </section>
    ${pet && B.help.skill ? petSkillChip(pet) : ''}
    <div class="yl-tabs" role="group" aria-label="야차전 메뉴">${LOBBY_TABS.map(([key, label, art]) => `<button type="button" data-yb="tab" data-tab="${key}" class="${tab === key ? 'on' : ''}" aria-pressed="${tab === key}">${uiArt(art, 'yl-tab-art')}<span>${label}</span></button>`).join('')}</div>
    ${tab === 'record' ? recordTab(h, sub) : tab === 'dungeon' ? dungeonCard() : tab === 'monster' ? monsterTab() : playTab(h)}`);
  if (tab === 'record' && sub === 'league') mountLeagueBoard(document.querySelector('#yb-main [data-league-board]'), period => { B.leaguePeriod = period; });
}
// V13.72: what my pet does in a match, and what every pet does (the other player's too).
function petSkillChip(pet) {
  const s = petSkill(pet);
  return `<div class="yl-note-card"><b>${esc(s.name)}</b><p>${skillWhen(s)} 저절로 · ${esc(s.desc)}<br>버튼을 누르지 않아도 돼요. 틀리거나 시간이 지나면 게이지가 처음부터 다시 차요. 펫 레벨과 상관없이 세기는 같아요.</p>
    <details><summary>모든 펫의 특기</summary><ul>${Object.entries(PET_SKILLS).filter(([key]) => petReady(key)).map(([key, x]) => `<li class="${key === s.key ? 'mine' : ''}"><span class="yl-skill-pet">${avatar(key, { size: 'mini', form: 1 })}</span><span><b>${esc(CHARACTERS[key]?.ko || '')} · ${esc(x.name)}</b><small>${x.need || PET_SKILL_NEED}번 연속 · ${esc(x.desc)}</small></span></li>`).join('')}</ul></details>
  </div>`;
}
const MODE_FACTS = {
  speed: ['4지선다', '빠를수록 세게'],
  skill: ['철자 쓰기 섞임', '정확도 승부']
};
// "3·4과": the short form a chip shows (numbers joined, the unit once; more than two end with 외 N).
function rangeShort(codes) {
  const parts = codes.map(code => rangeLabel(B.A.data.profile.school, code).match(/^(\d+)(과|번)$/));
  if (parts.length && parts.every(Boolean) && new Set(parts.map(p => p[2])).size === 1) return `${parts.slice(0, 2).map(p => p[1]).join('·')}${parts[0][2]}${parts.length > 2 ? ` 외 ${parts.length - 2}` : ''}`;
  return rangesText(codes);
}
function playTab(h) {
  const A = B.A, g = A.data.stats, pet = g.pet;
  const { codes, counts } = lobbyRanges();
  // History is fetched each time the lobby opens, so its balance is fresher than stats.
  const balance = Number(h.points_balance ?? g.points_balance ?? 0), lossLeft = Math.max(0, h.daily_loss_cap - h.lost_today);
  const picked = codes.filter(code => B.ranges.has(code)), selectedWords = picked.reduce((n, c) => n + (counts.get(c) || 0), 0);
  const wordsOk = B.ranges.size && selectedWords >= 8;
  const canCreate = wordsOk && balance >= B.stake && B.stake <= lossLeft;
  const mine = B.ranges.size ? rangeShort(picked) : '범위';
  // Running tournaments, and finished ones for three days (their results).
  const tourneys = A.data.tournaments || [];
  const modeHint = [minutesText(BATTLE_MODES[B.mode].match_ms), ...MODE_FACTS[B.mode]].join(' · ');
  const botLeft = A.data.rewards?.bot?.left ?? BOT_DAILY;
  return `${tourneys.map(t => tournamentCard(t)).join('')}${!codes.length && noWordsYet(A) ? wordsComingCard(A, '단어가 올라오면 친구와 야차전 대결을 할 수 있어요.') : ''}
    <section class="yl-card yl-setup" aria-label="대결 설정">
      <div class="yl-blk">
      <div class="yl-row">
        <span class="yl-k">${uiArt('stopwatch')}방식</span>
        <div class="yl-modes" role="group" aria-label="대결 방식">${Object.entries(BATTLE_MODES).map(([key, m]) => `<button type="button" class="yl-mode ${key}${B.mode === key ? ' on' : ''}" data-yb="mode" data-mode="${key}" aria-pressed="${B.mode === key}">${artOr('mode-' + key, MODE_ICONS[key], 'yl-mode-art')}<b>${m.name.replace(/전$/, '')}</b></button>`).join('')}</div>
      </div>
      <p class="yl-hint">${modeHint}${helpButton('mode')}</p>
      ${helpNote('mode', `${B.mode === 'skill' ? '두 문제에 한 번은 <b>뜻을 보고 철자를 써요</b>. 쓰기 정답은 두 배로 세요.' : '뜻을 골라 공격해요. <b>2초 안에 맞히면 크리티컬!</b>'} 마지막 ${Math.round(BATTLE.FEVER_MS / 1000)}초는 피버 타임(공격력 ${BATTLE.FEVER_MULT}배). HP ${num(BATTLE.MAX_HP)}에서 시작해요. 둘 다 맞히면 둘 다 공격하고, 시간이 끝나면 HP가 많은 쪽이 이겨요. HP가 같으면 먼저 쓰러뜨린 쪽, 더 많이 맞힌 쪽, 더 빨리 맞힌 쪽 순서로 이겨요.`)}
      </div>

      <div class="yl-blk">
      <button type="button" class="yl-words${wordsOk ? '' : ' need'}" data-yb="range-sheet" aria-haspopup="dialog">
        <span class="yl-k">${uiArt('study-vocab')}단어</span>
        <b>${B.ranges.size ? `${esc(rangesText(picked))} <span>${num(selectedWords)}단어${wordsOk ? '' : ' · 8단어 이상 필요'}</span>` : '범위를 골라 주세요'}</b>
        ${icon('chevron')}
      </button>
      <div class="yl-rms" role="group" aria-label="친구 단어">${[['each', '각자 내 범위', true], ['same', '같은 범위로', false]].map(([key, title, best]) => `<div class="yl-rm"><button type="button" class="${key}${rangeMode() === key ? ' on' : ''}" data-yb="range-mode" data-range-mode="${key}" aria-pressed="${rangeMode() === key}">
          <span class="yl-duel" aria-hidden="true">${pet ? avatar(pet.key, { size: 'mini', form: Math.max(1, pet.form) }) : ''}<i>vs</i><em>?</em></span>
          <span class="yl-chips" aria-hidden="true"><i class="mine">${esc(mine)}</i><i class="${key === 'each' ? 'friend' : 'mine'}">${key === 'each' ? '친구 번호' : esc(mine)}</i></span>
          <b>${title}${best ? '<small>추천</small>' : ''}</b>
        </button>${helpButton('rm-' + key)}</div>`).join('')}</div>
      ${helpNote('rm-each', '같은 학년이면 외우는 부분이 달라도 괜찮아요. 매 턴 <b>둘 다 자기가 외우는 단어</b>가 나와서 공평해요.')}
      ${helpNote('rm-same', '친구가 내 번호를 같이 외웠을 때 좋아요. 다른 학교 친구와는 학교마다 번호가 달라서 늘 각자 내 범위로 겨뤄요.')}
      </div>

      <div class="yl-blk">
      <div class="yl-row yl-row-stake">
        <span class="yl-k">${uiArt('coin')}판돈</span>
        <div class="yl-stakes" role="group" aria-label="판돈">${STAKES.map(s => `<button type="button" class="yl-stake${B.stake === s ? ' on' : ''}" data-yb="stake" data-stake="${s}" aria-pressed="${B.stake === s}" aria-label="판돈 ${s}코인" ${balance < s || s > lossLeft ? 'disabled' : ''}>${uiArt('coin')}<b>${s}</b></button>`).join('')}</div>
      </div>
      <p class="yl-hint">${balance < STAKES[0] ? `코인이 모자라요 · 가진 코인 ${num(balance)}` : `가진 코인 ${num(balance)} · 이기면 +${num(B.stake)}, 지면 −${num(B.stake)}`}${helpButton('stake')}</p>
      ${helpNote('stake', `오늘 더 잃을 수 있는 코인은 <b>${num(lossLeft)}코인</b>이에요(하루에 ${num(h.daily_loss_cap)}코인까지만 잃어요).`)}
      </div>
    </section>

    <button type="button" class="yl-cta" data-yb="challenge" ${canCreate ? '' : 'disabled'}>${uiArt('nav-yacha', 'yl-cta-art')}친구에게 도전장</button>
    <div class="yl-pair">
      <button type="button" class="yl-sm" data-yb="create" ${canCreate ? '' : 'disabled'}>방 만들기</button>
      <button type="button" class="yl-sm" data-yb="join-sheet" aria-haspopup="dialog">코드로 참가</button>
    </div>

    <section class="yl-card yl-bot" aria-label="로보와 연습 대결">
      <div class="yl-bot-head"><span class="yl-bot-pet" aria-hidden="true">${avatar('robot', { form: BOT_LEVELS[B.botLevel]?.form || 2 })}<i>AI</i></span><div><h3>로보와 연습 대결</h3><span>${botLeft > 0 ? `오늘 보상 ${botLeft}/${BOT_DAILY}판 남음` : '오늘 보상은 다 받았어요'}</span></div>${helpButton('bot')}</div>
      ${helpNote('bot', `판돈 없이 ${modeName(B.mode)}으로 몸풀기. 기록·리그에는 안 들어가요. ${botLeft > 0 ? `단어 ${BOT_MIN_RIGHT}개 이상 맞히면 보상을 받아요.` : '연습은 계속할 수 있어요!'}`)}
      <div class="yl-levels" role="group" aria-label="연습 상대 난이도">${Object.entries(BOT_LEVELS).map(([key, lv]) => `<button type="button" class="yl-level ${key}${B.botLevel === key ? ' on' : ''}" data-yb="bot-level" data-level="${key}" aria-pressed="${B.botLevel === key}"><b>${lv.name}</b><span>정답률 ${Math.round(lv.accuracy * 100)}%</span></button>`).join('')}</div>
      ${botRewardLine()}
      <button type="button" class="yl-go" data-yb="bot" ${wordsOk ? '' : 'disabled'}>연습 대결 시작 ${icon('arrow')}</button>
    </section>`;
}
// 기록: [리그 | 내 전적].
function recordTab(h, sub) {
  return `<div class="ya-seg yl-record-seg" role="group" aria-label="기록 보기">${[['league', '리그'], ['me', '내 전적']].map(([key, label]) => `<button type="button" data-yb="sub" data-sub="${key}" class="${sub === key ? 'on' : ''}" aria-pressed="${sub === key}">${label}</button>`).join('')}</div>
    ${sub === 'me' ? myRecord(h) : `<div class="lg-board" data-league-board data-period="${B.leaguePeriod === 'all' ? 'all' : 'week'}" data-fresh="1"></div>`}`;
}
// 단어 범위 창: 기말고사 · 중간고사, 단어장 번호, 친구 단어(각자 내 범위 · 같은 범위로). Closing it redraws the lobby.
function openRangeSheet() {
  const cur = B, A = B.A, { codes, counts } = lobbyRanges();
  if (!codes.length) { toast(noWordsYet(A) ? `${A.data.profile.class_name || ''} 새 단어 준비 중이에요. 단어가 올라오면 고를 수 있어요.` : '고를 수 있는 단어 범위가 없어요.'); return; } // V13.249
  const groups = periodGroups(A, codes), tabbed = !!groups[0].period;
  let period = tabbed ? (groups.find(group => group.codes.some(code => B.ranges.has(code))) || groups[0]).period : null;
  // V13.253 표제어만 · 파생어만을 바꾸면 단원 수가 바뀌어서 그릴 때마다 다시 센다.
  let counts2 = counts;
  const total = () => [...B.ranges].reduce((n, c) => n + (counts2.get(c) || 0), 0);
  const draw = () => {
    counts2 = lobbyRanges().counts;
    const shown = tabbed ? groups.find(group => group.period === period).codes : codes, ok = B.ranges.size && total() >= 8;
    const kinds = shown.some(code => isSharedCode(A, code)) ? kindChips(A, [...B.ranges], { attr: 'data-rs-kind' }) : '';
    return `<div class="rs-head"><h2>${uiArt('study-vocab', 'rs-art')}단어 범위</h2></div>
      ${tabbed ? `<div class="ya-seg" role="group" aria-label="시험 구분">${groups.map(group => `<button type="button" data-rs-period="${group.period}" class="${period === group.period ? 'on' : ''}" aria-pressed="${period === group.period}">${group.label}</button>`).join('')}</div>` : ''}
      ${kinds}<div class="rs-codes">${shown.map(code => `<button type="button" data-rs-code="${esc(code)}" class="${B.ranges.has(code) ? 'on' : ''}" aria-pressed="${B.ranges.has(code)}"><b>${esc(rangeLabel(A.data.profile.school, code))}</b><span>${counts2.get(code) || 0}단어</span></button>`).join('') || '<p class="yb-muted">학습할 단어 범위가 없어요.</p>'}</div>
      <div class="rs-friend"><b>친구 단어</b><div class="ya-seg" role="group" aria-label="친구 단어">${[['each', '각자 내 범위'], ['same', '같은 범위로']].map(([key, label]) => `<button type="button" data-rs-mode="${key}" class="${rangeMode() === key ? 'on' : ''}" aria-pressed="${rangeMode() === key}">${label}</button>`).join('')}</div></div>
      <p class="yl-hint rs-hint">${rangeMode() === 'each' ? '친구는 친구가 외우는 단어, 나는 내 단어가 나와요.' : '친구도 내가 고른 단어로 겨뤄요.'}</p>
      <button type="button" class="yl-cta" data-rs-done ${ok ? '' : 'disabled'}>${ok ? `${esc(rangesText(codes.filter(code => B.ranges.has(code))))} · ${num(total())}단어로 대결` : `${num(total())}단어 · 8단어 이상 골라 주세요`}</button>`;
  };
  const sheet = openSheet(draw(), '단어 범위', { className: 'rs-sheet', onClose: () => { if (B === cur) lobby(); } });
  const redraw = focus => { sheet.set(draw()); if (focus) sheet.box.querySelector(focus)?.focus(); };
  sheet.box.addEventListener('click', event => {
    const kindButton = event.target.closest('[data-rs-kind]');
    if (kindButton && !kindButton.disabled) { setKind(A, kindButton.dataset.rsKind); return redraw(`[data-rs-kind="${kindButton.dataset.rsKind}"]`); } // V13.253
    const periodButton = event.target.closest('[data-rs-period]');
    if (periodButton) { period = periodButton.dataset.rsPeriod; return redraw(`[data-rs-period="${period}"]`); }
    const codeButton = event.target.closest('[data-rs-code]');
    if (codeButton) {
      const code = codeButton.dataset.rsCode;
      B.ranges.has(code) ? B.ranges.delete(code) : B.ranges.add(code);
      setPref(rangesKey(), JSON.stringify([...B.ranges]));
      return redraw(`[data-rs-code="${CSS.escape(code)}"]`);
    }
    const modeButton = event.target.closest('[data-rs-mode]');
    if (modeButton) { setPref('sumus-yacha-range-mode', modeButton.dataset.rsMode === 'same' ? 'same' : 'each'); return redraw(`[data-rs-mode="${modeButton.dataset.rsMode}"]`); }
    if (event.target.closest('[data-rs-done]')) sheet.close();
  });
}
// 코드로 참가 창: the 6 digits of a friend's room.
function openJoinSheet() {
  const sheet = openSheet(`<div class="rs-head"><h2>${uiArt('nav-yacha', 'rs-art')}코드로 참가</h2></div>
    <p class="yl-hint rs-hint">친구가 만든 방의 6자리 코드</p>
    <input id="yb-code" class="rs-code" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="000000" value="${esc(B.joinCode)}" aria-label="대결 방 코드 6자리">
    <button type="button" class="yl-cta" data-join-go>참가하기</button>`, '코드로 참가', { className: 'rs-sheet' });
  const input = sheet.box.querySelector('#yb-code'), go = sheet.box.querySelector('[data-join-go]');
  input.addEventListener('input', () => { B.joinCode = input.value.replace(/\D/g, '').slice(0, 6); if (input.value !== B.joinCode) input.value = B.joinCode; });
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); go.click(); } });
  go.onclick = () => joinRoom(go, sheet.close);
  input.focus();
}
function historyList(h) {
  if (!h.battles.length) return '<p class="yb-muted">아직 대결 기록이 없어요. 첫 대결에 도전해요!</p>';
  return `<ul class="yb-history">${h.battles.slice(0, 12).map(b => `<li class="${b.outcome}"><b>${b.outcome === 'win' ? '승' : b.outcome === 'lose' ? '패' : '무'}</b><span>${esc(b.opponent || '친구')}${b.tournament ? ` <em class="yb-tn-tag">${esc(b.tournament)}</em>` : ''}${b.mode === 'skill' ? ' <em class="yb-mode-mini">실력전</em>' : ''}</span><small>${b.tournament ? '대회' : `${b.outcome === 'win' ? '+' : b.outcome === 'lose' ? '−' : '±'}${b.outcome === 'draw' ? 0 : b.stake}코인`}</small></li>`).join('')}</ul>`;
}
// My record: totals, win rate, special wins and the yacha titles with their progress.
function myRecord(h) {
  const r = h.record, t = titleState(B.A), stats = t.stats || {};
  const played = r.wins + r.losses + r.draws;
  const keys = TITLE_KEYS.filter(key => TITLES[key].group === 'yacha');
  return `<section class="yb-card yb-me-v1366">
      <h2>내 야차전 기록${r.streak >= 2 ? ` <small>지금 ${num(r.streak)}연승 중</small>` : ''}</h2>
      <div class="yb-me-rate"><div class="yb-me-ring" style="--p:${played ? r.win_rate : 0}"><b>${played ? `${r.win_rate}%` : '—'}</b><small>승률</small></div>
        <div class="yb-me-grid"><div><b>${num(r.wins)}</b><span>승</span></div><div><b>${num(r.losses)}</b><span>패</span></div><div><b>${num(r.draws)}</b><span>무</span></div><div><b>${num(r.best_streak)}</b><span>최고 연승</span></div><div><b>${num(stats.comebacks || 0)}</b><span>역전승</span></div><div><b>${num(stats.flawless || 0)}</b><span>완벽승</span></div></div></div>
    </section>
    <section class="yb-card">
      <h2>야차전 칭호 <small>${keys.filter(key => t.unlocked.includes(key)).length}/${keys.length}</small></h2>
      <div class="yb-me-titles">${keys.map(key => {
        const on = t.unlocked.includes(key), prog = on ? null : titleProgress(key, stats);
        return `<button type="button" class="yb-me-title${on ? ' on' : ''}" data-yb="title" data-key="${key}">${titleEmblem(key, { size: 'sm', locked: !on })}<span class="yb-me-copy"><b>${esc(TITLES[key].name)}</b><small>${esc(TITLES[key].how)}</small>${prog ? `<i class="tt-prog"><i style="width:${Math.round(prog[0] / prog[1] * 100)}%"></i></i>` : ''}</span></button>`;
      }).join('')}</div>
      <p class="yb-note">칭호와 리그의 승리는 같은 친구에게 하루 3번까지만 세어요.</p>
    </section>
    <section class="yb-card"><h2>최근 대결</h2>${historyList(h)}</section>`;
}

async function createRoom(button) {
  button.disabled = true;
  try {
    const room = await api('/battle/rooms', { stake: B.stake, range_codes: myRanges(), mode: B.mode, range_mode: rangeMode() });
    enterRoom({ ...room, host: true });
  } catch (err) { toast(err.message); button.disabled = false; }
}
// V13.125: who a student can battle (the teacher's 다른 학교와 야차전 switch, on by default).
const whoCanBattle = () => B.A.data.battle_cross_school === false ? '같은 학교·학년 친구' : '같은 학년 친구(다른 학교도 가능)';
// V13.61 challenge: pick a friend of the same grade (V13.125: other schools too); the room is only for them.
async function pickFriend(button) {
  button.disabled = true;
  let friends;
  try { ({ friends } = await api('/battle/friends')); }
  catch (err) { toast(err.message); button.disabled = false; return; }
  button.disabled = false;
  const cur = B;
  openFriendSheet({
    art: uiArt('nav-yacha'), title: '누구에게 도전할까요?', sub: `${modeName(B.mode)} · 판돈 ${num(B.stake)}코인`,
    friends, mySchool: B.A.data.profile.school, goLabel: '도전',
    status: f => f.busy ? '대결 중' : f.invited ? '도전장 받는 중' : '',
    empty: `${whoCanBattle()}가 아직 없어요. 아래 로보와 먼저 겨뤄 봐요!`,
    onPick: async (f, ui) => {
      try {
        const room = await api('/battle/challenge', { friend_id: f.id, stake: B.stake, range_codes: myRanges(), mode: B.mode, range_mode: rangeMode() });
        ui.close();
        if (B === cur) enterRoom({ ...room, host: true });
      } catch (err) { toast(err.message); ui.reset(); }
    }
  });
}
// A challenge accepted on the home screen: show the stake once more, then join.
function acceptChallenge(invite) {
  const cur = B;
  const text = invite.tournament
    ? `<h2>${esc(invite.tournament.name)}</h2>${modeTag(invite.mode)}<p><b>${esc(invite.tournament.round)}</b> · ${esc(petJosa(invite.host, '과', '와'))} 겨뤄요.<br>판돈 없는 대회 경기예요. 들어가면 바로 시작해요.</p>`
    : `<h2>${invite.host_school ? `<small class="yb-from-school-v13125">${esc(invite.host_school)}</small>` : ''}${esc(invite.host)}의 도전장</h2>${modeTag(invite.mode)}${rangeDeal(invite)}<p>판돈 <b>${num(invite.stake)}코인</b>을 걸고 대결해요.<br>들어가면 바로 시작하고, 지면 ${num(invite.stake)}코인을 잃어요.</p>`;
  if (invite.tournament) B.tournament = { tid: invite.tournament.id };
  confirmBox(text, '나중에', invite.tournament ? '입장하기' : '도전 받기', async yes => {
    if (B !== cur || !yes) return;
    try {
      const joined = await api('/battle/join', { code: invite.code, stake: invite.stake, range_codes: myRanges() });
      if (B === cur) enterRoom({ ...joined, host: false });
    } catch (err) { toast(err.message); }
  }, false, invite.tournament ? '대회 경기 입장' : '도전장 받기');
}
// Joining shows the stake and the host first; the match can start as soon as we connect.
async function joinRoom(button, closeSheet) {
  if (!/^\d{6}$/.test(B.joinCode)) return toast('6자리 코드를 입력해주세요.');
  button.disabled = true;
  let room;
  try { room = await api(`/battle/preview?code=${B.joinCode}`); }
  catch (err) { toast(err.message); button.disabled = false; return; }
  const cur = B;
  closeSheet?.();
  confirmBox(`<h2>${room.host_school ? `<small class="yb-from-school-v13125">${esc(room.host_school)}</small>` : ''}${esc(room.host)}의 방</h2>${modeTag(room.mode)}${rangeDeal(room)}<p>판돈 <b>${num(room.stake)}코인</b>을 걸고 대결해요.<br>들어가면 바로 시작하고, 지면 ${num(room.stake)}코인을 잃어요.</p>`, '돌아가기', '참가하기', async yes => {
    if (B !== cur) return;
    if (!yes) { button.disabled = false; return; }
    try {
      const joined = await api('/battle/join', { code: room.code, stake: room.stake, range_codes: myRanges() });
      if (B === cur) enterRoom({ ...joined, host: false });
    } catch (err) { toast(err.message); button.disabled = false; }
  }, false, '대결 방 참가');
}
// V13.101: the confirm boxes are the app's dialog (ui.js modal: named, Tab stays inside, Escape
// closes, focus goes back). Closing it any other way than the yes button is a no. Returns close.
function confirmBox(html, noLabel, yesLabel, done, danger = false, title = '확인') {
  let answered = false;
  const answer = yes => { if (answered) return; answered = true; done(yes); };
  const close = modal(`<div class="yb-confirm-card">${html}<div class="btn-row"><button type="button" class="btn" data-confirm="no">${noLabel}</button><button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-confirm="yes">${yesLabel}</button></div></div>`, title, { className: 'yb-modal-v13101', onClose: () => answer(false) });
  const card = document.querySelector('#modal-root .yb-modal-v13101');
  card.querySelector('[data-confirm="no"]').onclick = () => close();
  card.querySelector('[data-confirm="yes"]').onclick = () => { answered = true; close(); done(true); };
  card.querySelector('[data-confirm="no"]').focus();
  return close;
}
async function cancelRoom(button) {
  button.disabled = true;
  try { await api(`/battle/rooms/${B.room.id}/cancel`, {}); } catch (err) { toast(err.message); }
  closeSocket(); openBattle(B.A, B.exit);
}

/* ---------- V13.66 practice match against the app ---------- */
// V13.70 what a robot match pays (coins and 경험치), by level; the first few matches a day.
function botRewardLine() {
  const win = BOT_WIN_REWARDS[B.botLevel] || BOT_WIN_REWARDS.normal;
  return `<div class="yl-bot-reward"><span><b>이기면</b>${uiArt('coin')}${win.coins} · 경험치 ${win.xp}</span><span><b>져도</b>${uiArt('coin')}${BOT_TRY_REWARD.coins} · 경험치 ${BOT_TRY_REWARD.xp}</span></div>`;
}
function meAsPlayer() {
  const A = B.A, pet = A.data.stats.pet;
  return { id: A.data.profile.id, name: A.data.profile.display_name, pet: pet ? { key: pet.key, form: pet.form, name: pet.name || '' } : null, streak: 0, title: titleState(A).equipped, tier: A.data.league?.tier?.key || null };
}
// V13.101: the start is registered before the match begins (the server pays only a match it
// knows). If that fails the student is told now, not on the result screen, and picks whether to
// play without a reward.
async function startBotMatch(button) {
  const A = B.A, cur = B;
  let picked; try { picked = await pickedWords([...B.ranges]); } catch (error) { return toast(error.message || '단어를 불러오지 못했어요.'); }
  if (B !== cur) return;
  const questions = practiceQuestions(picked, B.mode);
  if (questions.length < 8) return toast('뜻이 서로 다른 단어가 부족해요. 범위를 더 골라주세요.');
  const setup = { ranges: [...B.ranges], level: B.botLevel, mode: B.mode };
  buttonBusy(button);
  const reg = await registerStart('/battle/practice/start', { level: setup.level, mode: setup.mode });
  buttonBusy(button, false);
  if (B !== cur) return;
  if (reg.error) return startFailed(reg.error, () => { if (B === cur) beginBotMatch(questions, setup, null); });
  beginBotMatch(questions, setup, reg.id);
}
// V13.104 단어 미니게임: the practice match asks for a word game between two words (see
// createPracticeMatch); the battle screen draws it over the match. The clock under it stands
// still (loop() skips while B.mini) and the match runs on when the card closes.
function miniGameHook({ kind, words, finish }) {
  const cur = B;
  cur.mini = true;
  const cancel = openMiniGame({ kind, words, reduced: reduced(), sfx, finish: result => { cur.mini = false; finish(result); } });
  return () => { cur.mini = false; cancel(); };
}
function beginBotMatch(questions, setup, ticket) {
  goFull();
  closeSocket(false);
  B.room = { id: 'practice', practice: true, stake: 0 };
  B.view = null;
  B.practiceSetup = setup;
  B.botReward = ticket ? null : { paid: false, reason: 'unregistered' };
  B.local = createPracticeMatch({ me: meAsPlayer(), questions, level: setup.level, mode: setup.mode, onMessage, minigame: miniGameHook });
  B.local.ticket = ticket;
  main('<div class="yb-loading">로보를 부르고 있어요…</div>');
  B.local.start();
}
function botAgain(button) {
  const setup = B.practiceSetup;
  nextScreen();
  if (setup) { B.ranges = new Set(setup.ranges); B.botLevel = setup.level; B.mode = setup.mode || 'speed'; }
  startBotMatch(button);
}

/* ---------- V13.101 reward receipts ---------- */
// A finished match's result is kept on the phone (localStorage) from the moment it is sent until
// the server answers. The server keeps a receipt per match id (rewards.mjs), so sending it again
// returns the same answer and never pays twice: a lost connection only shows 다시 받기, and a
// result that never got an answer is sent again when the app opens or before the next match.
const UNCLAIMED_KEY = 'sumus-yacha-unclaimed';
const UNCLAIMED_DAYS = 7; // the server keeps receipts that long (RECEIPT_DAYS)
const FINISH_PATHS = { bot: '/battle/practice/finish', monster: '/monster/finish' };
function unclaimed() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(UNCLAIMED_KEY) || '[]'); } catch {}
  const cut = Date.now() - UNCLAIMED_DAYS * 86400000;
  return (Array.isArray(list) ? list : []).filter(x => x?.id && FINISH_PATHS[x.kind] && Number(x.at || 0) >= cut);
}
function saveUnclaimed(list) {
  try { if (list.length) localStorage.setItem(UNCLAIMED_KEY, JSON.stringify(list.slice(-10))); else localStorage.removeItem(UNCLAIMED_KEY); } catch {}
}
const isUnclaimed = id => unclaimed().some(x => x.id === id);
// The server answered for good (paid, not paid, or never heard of it): nothing left to send.
const settledError = err => [400, 404, 409].includes(Number(err?.status));
async function sendClaim(entry) {
  saveUnclaimed([...unclaimed().filter(x => x.id !== entry.id), entry]);
  try {
    const res = await api(FINISH_PATHS[entry.kind], { id: entry.id, result: entry.result, right: entry.right });
    saveUnclaimed(unclaimed().filter(x => x.id !== entry.id));
    return res;
  } catch (err) {
    if (settledError(err)) saveUnclaimed(unclaimed().filter(x => x.id !== entry.id));
    throw err;
  }
}
// Sends the results this student never got an answer for. Returns the coins they paid, and
// `failed` when the server could not be reached (the rest waits for the next time).
export async function resendUnclaimed(profileId) {
  let coins = 0, xp = 0, sent = 0;
  for (const entry of unclaimed().filter(x => x.profile === profileId)) {
    try { const res = await sendClaim(entry); sent++; if (res.paid) { coins += Number(res.coins || 0); xp += Number(res.xp || 0); } }
    catch (err) { if (!settledError(err)) return { coins, xp, sent, failed: err }; }
  }
  return { coins, xp, sent, failed: null };
}
// Before a new start: the server keeps one open match per kind, so a result still waiting on
// this phone is sent first (a new start would replace the match it belongs to).
async function registerStart(path, body) {
  const before = await resendUnclaimed(B.A.data.profile.id);
  if (before.failed) return { error: before.failed };
  if (before.coins) toast(`지난 대결 보상 ${num(before.coins)}코인을 받았어요.`);
  try { return { id: (await api(path, body)).id }; }
  catch (err) { return { error: err }; }
}
function startFailed(err, playAnyway) {
  if (!err.transient) return toast(err.message);
  confirmBox(`<h2>보상 등록을 하지 못했어요</h2><p>${esc(err.message || '연결을 확인해주세요.')}<br>지금 시작하면 이번 판은 <b>보상을 받을 수 없어요</b>. 연결을 확인하고 다시 눌러도 돼요.</p>`, '그만두기', '보상 없이 시작', yes => { if (yes) playAnyway(); }, false, '보상 등록 실패');
}
// The 다시 받기 button on a result card.
function retryReward(button) {
  const local = B?.claimLocal;
  if (!local || local.claimed) return;
  buttonBusy(button);
  if (B.room?.monster) claimMonsterReward(local.outcome, local); else claimBotReward(local.outcome, local);
}
const retryButton = () => ' <button type="button" class="btn small yb-retry-v13101" data-yb="reward-retry">다시 받기</button>';

/* ---------- V13.94 몬스터 잡기 → V13.105 끝없는 레벨 ---------- */
// Levels 1, 2, 3 … without end; a level's 이지 → 노말 → 하드 open in order and its 하드 opens the
// next level. The fight is the robot practice match with the monster as the opponent (its own HP
// and skill, knocked out before time runs out), on the words the student picked (B.ranges, the
// same ranges as 야차전 and the robot practice).
const monsterState = () => {
  const st = B.A.data.rewards?.monster || {};
  return { stage: Math.max(1, Number(st.stage) || 1), clear: st.clear || {}, best: Number(st.best || 0), left: st.left ?? MONSTER_DAILY, daily: st.daily ?? MONSTER_DAILY, wins: Number(st.wins || 0), hard_wins: Number(st.hard_wins || 0) };
};
const stageWon = (st, stage, level) => stage < st.stage || (stage === st.stage && !!st.clear[level]);
const stageOpen = (st, stage, level) => stage < st.stage || (stage === st.stage && monsterOpen(st.clear, level));
function monsterWords() {
  const { codes, counts } = lobbyRanges();
  const picked = codes.filter(code => B.ranges.has(code));
  const n = picked.reduce((a, code) => a + (counts.get(code) || 0), 0);
  return { codes, counts, picked, n, ok: n >= 8 };
}
// V13.95 이지 · 노말 · 하드 badges: a mint, blue and burning crimson shield with 1–3 stars.
const levelBadge = (level, cls) => uiArt('monster-' + level, cls);
// V13.105 a level number on its plate (open · locked · cleared · boss); drawn in CSS until the
// plate pictures of sheet 12-10 arrive.
const stagePlate = (stage, kind) => `<span class="ms-plate ${kind}" aria-hidden="true">${artOr('monster-stage' + (kind === 'open' ? '' : '-' + kind), '', 'ms-plate-art')}<b>${stage}</b></span>`;
function monsterTab() {
  const st = monsterState(), w = monsterWords(), A = B.A;
  const cur = stageMonster(st.stage), boss = isBossStage(st.stage);
  const shown = B.monsterAll ? st.stage - 1 : Math.min(st.stage - 1, 5);
  const past = Array.from({ length: shown }, (_, i) => st.stage - 1 - i);
  return `${!w.codes.length && noWordsYet(A) ? wordsComingCard(A, '단어가 올라오면 몬스터와 싸울 수 있어요.') : ''}<section class="mh-hero ms-hero ms-region-hero" style="--rg:${cur.region.bg}" aria-label="몬스터 레벨">
      <div class="mh-hero-art" aria-hidden="true">${monsterPic(cur)}</div>
      <span class="ms-region-chip" aria-label="지역 ${esc(cur.region.name)}">${cur.region.icon} ${esc(cur.region.name)}<small>${cur.region.slot + 1}/${cur.region.size}</small></span>
      <h2>몬스터 레벨 <b class="ms-now">${num(st.stage)}</b></h2>
      <p>레벨마다 <b>이지 → 노말 → 하드</b>를 깨면 다음 레벨이 열려요. 레벨이 오를수록 몬스터가 세지고 <b>처음 잡을 때 보상</b>도 커져요.</p>
      <div class="mh-stats"><div><b>${num(st.best)}</b><span>깬 레벨</span></div><div class="hard"><b>${num(st.hard_wins)}</b><span>하드 처치</span></div><div><b>${num(st.left)}</b><span>/ ${num(st.daily)} 오늘 다시 보상</span></div></div>
    </section>
    ${newRegionNotice(st.stage, cur)}
    <section class="ya-panel ms-words${B.monsterWordsOpen || !w.ok ? ' open' : ''}" aria-label="싸울 단어">
      <div class="ms-words-row"><span class="ms-words-k">싸울 단어</span><b class="${w.ok ? 'ok' : 'need'}">${w.picked.length ? `${esc(rangesText(w.picked))} · ${num(w.n)}단어` : '아직 안 골랐어요'}</b><button type="button" class="btn small" data-yb="monster-words" aria-expanded="${!!(B.monsterWordsOpen || !w.ok)}">${B.monsterWordsOpen || !w.ok ? '접기' : '바꾸기'}</button></div>
      ${B.monsterWordsOpen || !w.ok ? `<p class="ms-words-tip">야차전·연습 대결과 같은 범위예요. 지금 외우는 번호를 골라요.</p>
      ${periodFolders(A, w.codes, { wrap: 'ya-ranges', selected: [...B.ranges], count: c => w.counts.get(c) || 0, kinds: { attr: 'data-kind', extra: 'data-yb="kind"' }, option: c => `<button type="button" class="ya-chip ${B.ranges.has(c) ? 'on' : ''}" data-yb="range" data-code="${esc(c)}" aria-pressed="${B.ranges.has(c)}" aria-label="${esc(rangeLabel(A.data.profile.school, c))} ${w.counts.get(c) || 0}단어">${esc(rangeLabel(A.data.profile.school, c))}<small>${w.counts.get(c) || 0}</small></button>` })}
      <div class="ya-picked ${w.ok ? 'ok' : 'need'}" aria-live="polite">${w.picked.length ? `${w.ok ? icon('check') : '!'}<span><b>${esc(rangesText(w.picked))}</b> · ${num(w.n)}단어${w.ok ? '로 싸워요' : ' — 8단어 이상이 되게 더 골라 주세요'}</span>` : '!<span>단어장 번호를 하나 이상 눌러 주세요</span>'}</div>` : ''}
    </section>
    <div class="ms-list">
      ${[2, 1].map(k => stageLocked(st.stage + k)).join('')}
      ${stageCard(st, st.stage, w.ok, true)}
      ${past.map(stage => stageCard(st, stage, w.ok, false)).join('')}
      ${st.stage - 1 > 5 ? `<button type="button" class="btn full ms-more" data-yb="monster-more">${B.monsterAll ? '접기' : `지난 레벨 모두 보기 (${num(st.stage - 1)})`}</button>` : ''}
    </div>`;
}
// V13.174 "새 지역!": the first time a student stands on the first level of a new region (not the very first one)
// the tab says so, once. The region number is kept per phone (a pref), and stays on screen while the tab is open.
function newRegionNotice(stage, cur) {
  const r = cur.region;
  if (!r.first || stage <= 1) return '';
  if (B.regionNoticeShown !== r.number && String(pref('sumus-region-seen', '')) !== String(r.number)) { B.regionNoticeShown = r.number; setPref('sumus-region-seen', String(r.number)); }
  if (B.regionNoticeShown !== r.number) return '';
  return `<div class="ms-newregion" role="status" style="--rg:${r.bg}"><span aria-hidden="true">${r.icon}</span><div><b>새 지역! ${esc(r.name)}</b><small>레벨 ${num(stage)}부터 ${cur.region.size}레벨, 새 몬스터들이 기다려요</small></div></div>`;
}
// A level not open yet: the monster's shadow.
function stageLocked(stage) {
  const m = stageMonster(stage), boss = isBossStage(stage);
  return `<article class="ms-stage locked${boss ? ' boss' : ''}" aria-label="레벨 ${stage} 잠김"><div class="ms-head">${stagePlate(stage, 'lock')}<div class="ms-shadow" aria-hidden="true">${monsterPic(m)}</div><div class="ms-info"><h3>${boss ? '<em class="ms-boss">BOSS</em>' : ''}???</h3><p>${m.region.first ? `새 지역 · ${esc(m.region.name)}` : '앞 레벨의 하드를 깨면 열려요'}</p></div></div></article>`;
}
function stageCard(st, stage, wordsOk, now) {
  const m = stageMonster(stage), boss = isBossStage(stage), done = stage < st.stage;
  return `<article class="ms-stage ${now ? 'now' : 'done'}${boss ? ' boss' : ''}" style="--mc:${m.color};--rg:${m.region.bg}" aria-label="레벨 ${stage}${done ? ' 깸' : ' 도전 중'}">
    <div class="ms-head">
      ${stagePlate(stage, done ? 'clear' : boss ? 'boss' : 'open')}
      <div class="ms-mon">${monsterPic(m)}</div>
      <div class="ms-info"><h3>${boss ? '<em class="ms-boss">BOSS</em>' : ''}${esc(m.title)}</h3>${now ? `<p>${esc(m.line)}</p>` : done ? '<p>처치 완료 · 다시 잡기</p>' : ''}<small class="ms-reg">${m.region.icon} ${esc(m.region.name)}</small></div>
    </div>
    <div class="mh-levels ms-levels">${MONSTER_LEVEL_KEYS.map(k => {
      const L = stageLevel(stage, k), open = stageOpen(st, stage, k), won = stageWon(st, stage, k), go = open && wordsOk;
      const sub = won ? `다시 ${coin()}${num(L.again.coins)}` : open ? `첫 처치 ${coin()}${num(L.first.coins)}` : k === 'hard' ? '노말을 먼저' : '이지를 먼저';
      return `<button type="button" class="mh-lv ${k}${won ? ' won' : ''}${open ? '' : ' locked'}" data-yb="monster-go" data-stage="${stage}" data-level="${k}" ${go ? '' : 'disabled'} aria-label="레벨 ${stage} ${esc(m.title)} ${L.name}${won ? ' 처치 완료' : open ? '' : ' 잠김'}"><b>${won ? icon('check') : open ? '' : icon('lock')}${L.name}</b>${now ? levelBadge(k, 'mh-lv-art') : ''}<small>${sub}</small></button>`;
    }).join('')}</div>
  </article>`;
}
// What a fight means, before it starts.
function askMonster(stage, level) {
  const st = monsterState(), L = stageLevel(stage, level), m = stageMonster(stage), w = monsterWords();
  if (!L || !stageOpen(st, stage, level)) return toast('아직 열리지 않은 몬스터예요.');
  if (!w.ok) return toast('싸울 단어를 8개 이상 골라 주세요.');
  const first = !stageWon(st, stage, level), reward = first ? L.first : L.again;
  confirmBox(`<div class="mh-ask ${level}${L.boss ? ' boss' : ''}" style="--mc:${m.color}">
      <div class="mh-ask-mon">${monsterPic(m)}</div>
      <span class="mh-ask-lv">${levelBadge(level, 'mh-ask-lv-art')}레벨 ${num(stage)} · ${L.name}${L.boss ? ' · <b>보스</b>' : ''}</span>
      <h2>${esc(m.title)}</h2>
      <ul class="mh-ask-facts">
        <li><b>${L.mode === 'skill' ? '실력전' : '스피드전'}</b>${L.mode === 'skill' ? '뜻 고르기 + 철자 쓰기' : '뜻 고르기 4지선다'}</li>
        <li><b>HP</b>나 ${num(L.hp)} · 몬스터 ${num(L.monsterHp)}</li>
        <li><b>시간</b>${minutesText(matchMs(L.mode))} 안에 쓰러뜨려야 이겨요</li>
        <li><b>단어</b>${esc(rangesText(w.picked))} · ${num(w.n)}단어</li>
        <li class="reward"><b>${first ? '첫 처치' : '다시 처치'}</b>${coin()}${num(reward.coins)} · 경험치 ${num(reward.xp)}${first ? '' : ` <small>(오늘 ${st.left}번 남음)</small>`}</li>
      </ul>
      ${level === 'hard' ? `<p class="mh-warn">하드는 철자 쓰기까지 나와요. 깨면 <b>레벨 ${num(stage + 1)}</b>이 열려요!</p>` : ''}
    </div>`, '그만두기', '도전!', yes => { if (yes) startMonster(stage, level); }, false, `레벨 ${stage} ${m.title} ${L.name} 도전`);
}
async function startMonster(stage, level, button) {
  const A = B.A, cur = B, L = stageLevel(stage, level), w = monsterWords();
  if (!L) return toast('몬스터를 찾지 못했어요.');
  let picked; try { picked = await pickedWords(w.picked); } catch (error) { return toast(error.message || '단어를 불러오지 못했어요.'); }
  if (B !== cur) return;
  const questions = practiceQuestions(picked, L.mode);
  if (questions.length < 8) return toast('뜻이 서로 다른 단어가 부족해요. 범위를 더 골라 주세요.');
  // V13.101: registered before the fight (see startBotMatch).
  buttonBusy(button);
  w.picked = withKind(A, w.picked); // V13.253 공용 단원은 'DAY 01@h'처럼 유형을 붙여 서버가 다시 거른다
  const reg = await registerStart('/monster/start', { stage, level, range_codes: w.picked });
  buttonBusy(button, false);
  if (B !== cur) return;
  if (reg.error) return startFailed(reg.error, () => { if (B === cur) beginMonster(stage, level, questions, null); });
  beginMonster(stage, level, questions, reg.id);
}
function beginMonster(stage, level, questions, ticket) {
  const L = stageLevel(stage, level), m = stageMonster(stage);
  goFull();
  closeSocket(false);
  B.room = { id: 'monster', practice: true, monster: { stage, level }, stake: 0 };
  B.view = null;
  B.monsterSetup = { stage, level };
  B.monsterReward = ticket ? null : { paid: false, reason: 'unregistered' };
  const foe = { name: m.title, pet: { key: m.temp.pet, form: m.temp.form, skill: L.skill }, monster: { key: m.key, level, stage, round: m.round, boss: L.boss }, hp: L.monsterHp };
  B.local = createPracticeMatch({ me: meAsPlayer(), questions, mode: L.mode, onMessage, foe, skill: L, hp: L.hp, ko: true, label: `레벨 ${stage}${L.boss ? ' · 보스' : ''} · ${L.name}`, minigame: miniGameHook });
  B.local.ticket = ticket;
  main(`<div class="yb-loading">${esc(m.title)}이(가) 나타났어요…</div>`);
  B.local.start();
}
function drawMonsterResult() {
  const v = B.view, r = v.result || {}, me_ = me(), f = foe(), local = B.local, setup = B.monsterSetup || { stage: 1, level: 'easy' };
  const won = r.winner === v.me, L = stageLevel(setup.stage, setup.level) || stageLevel(1, 'easy');
  const mon = stageMonster(setup.stage);
  closeSocket();
  if (!B.resultSounded) { B.resultSounded = true; sfx(won ? 'win' : 'lose', won ? [60, 50, 120] : 0); }
  const why = won ? (r.reason === 'forfeit' ? '' : `${esc(mon.title)}을(를) 쓰러뜨렸어요!`) : r.reason === 'forfeit' ? '도전을 그만뒀어요' : f.hp > 0 && me_.hp > 0 ? '시간 안에 쓰러뜨리지 못했어요' : '내 펫이 쓰러졌어요';
  const missed = r.review?.[v.me] || [];
  const right = local?.myRight?.() ?? me_.correct ?? 0;
  // V13.107: one framed scene (monster and pet on the same floor), the result title, three small
  // numbers, then the reward panel and the buttons.
  main(`<section class="yb-card mh-result ${won ? 'win' : 'lose'} ${setup.level || ''}${L.boss ? ' boss' : ''}" style="--mc:${mon.color}">
    <span class="yb-result-kind">몬스터 레벨 ${num(setup.stage)}${L.boss ? ' · 보스' : ''} · ${esc(L.name)}</span>
    <div class="mh-result-stage">
      ${won ? `<div class="mh-result-down${MONSTER_ART.has(mon.key) ? ' art' : ''}">${monsterPic(f.monster, { pose: 'down' })}</div>` : `<div class="mh-result-mon">${monsterPic(f.monster, { pose: 'attack' })}</div>`}
      <div class="mh-result-pet">${avatar(me_.pet?.key, { form: me_.pet?.form ?? 1, expression: won ? 'win' : 'hurt' })}</div>
    </div>
    <div class="mh-result-badge">${won ? '처치 성공!' : '실패…'}</div>
    ${why ? `<p class="mh-result-why">${why}</p>` : ''}
    <div class="mh-stats">
      <span><small>내 HP</small><b>${num(Math.max(0, me_.hp))}</b></span>
      <span><small>몬스터 HP</small><b>${num(Math.max(0, f.hp))}</b></span>
      <span><small>맞힌 단어</small><b>${num(right)}</b></span>
    </div>
    <div class="mh-reward" id="mh-reward">${monsterRewardText()}</div>
    <div class="mh-next" id="mh-next">${monsterNextButton(won)}</div>
    <div class="btn-row yb-result-actions"><button type="button" class="btn" data-yb="home">홈으로</button><button type="button" class="btn" data-yb="monster-list">몬스터 레벨</button></div>
  </section>
  ${missed.length ? `<section class="yb-card yb-review mh-review"><h2>이번 전투에서 놓친 단어 <small>${missed.length}개</small></h2><ul>${missed.slice(0, 10).map(w => `<li><b>${esc(w.word)}</b><span>${esc(w.meaning)}</span></li>`).join('')}</ul><button type="button" class="btn primary full" data-yb="review">놓친 단어 연습하기</button></section>` : ''}`);
  if (won && !reduced()) burstConfetti(document.querySelector('.mh-result-stage'));
  claimMonsterReward(won ? 'win' : 'lose', local);
}
// After a fight: the next level when this one opened it, otherwise the same fight again.
function monsterNextButton(won) {
  const r = B.monsterReward, setup = B.monsterSetup || { stage: 1, level: 'easy' }, L = stageLevel(setup.stage, setup.level);
  if (r?.stage_up) return `<div class="ms-up" role="status"><b>레벨 ${num(r.stage_up)} 열림!</b><span>${stageMonster(r.stage_up).region.first ? `새 지역! ${esc(stageMonster(r.stage_up).region.name)} · ` : ''}${esc(stageMonster(r.stage_up).title)}이(가) 기다려요</span></div><button type="button" class="btn primary full" data-yb="monster-list">다음 레벨 보러 가기</button>`;
  return `<button type="button" class="btn primary full" data-yb="monster-again">${won ? '한 번 더' : '다시 도전'} <small>레벨 ${num(setup.stage)} · ${esc(L?.name || '')}</small></button>`;
}
function monsterRewardText() {
  const r = B.monsterReward;
  if (!r) return '<p class="mh-rw-note wait">보상 확인 중…</p>';
  if (r.paid) return `${r.first ? `<span class="mh-rw-tag">${r.boss ? '보스 첫 처치 보상' : '첫 처치 보상'}</span>` : '<span class="mh-rw-tag again">처치 보상</span>'}
    <div class="mh-rw-row"><span class="mh-rw-chip coin">${coin()}<b>+${num(r.coins)}</b><small>코인</small></span><span class="mh-rw-chip xp"><i>EXP</i><b>+${num(r.xp)}</b><small>경험치</small></span></div>`;
  const need = stageLevel(B.monsterSetup?.stage || 1, B.monsterSetup?.level || 'easy')?.need || 5;
  if (r.reason === 'error') return `<p class="mh-rw-note">${r.retry ? `보상을 받지 못했어요.${retryButton()}` : '보상을 확인하지 못했어요'}</p>`;
  const text = { few: `단어를 <b>${need}개 이상</b> 맞히면 보상을 받아요`, daily: '오늘 다시 잡기 보상은 다 받았어요 (첫 처치는 언제나 받아요)', short: '너무 빨리 끝난 전투예요', unregistered: '보상 등록 없이 한 전투예요' }[r.reason] || '이번 전투는 보상이 없어요';
  return `<p class="mh-rw-note">${text}</p>`;
}
async function claimMonsterReward(outcome, local) {
  const cur = B;
  if (!local || local.claimed) return;
  local.claimed = true;
  local.outcome = outcome;
  cur.claimLocal = local;
  const id = await local.ticket;
  if (!id) return;
  let res;
  try { res = await sendClaim({ kind: 'monster', id, result: outcome, right: local.myRight(), profile: cur.A.data.profile.id, at: Date.now() }); }
  catch (err) {
    // V13.101: not lost — kept on the phone; 다시 받기 (or the next app start) sends it again.
    const retry = isUnclaimed(id);
    if (retry) local.claimed = false;
    res = { paid: false, reason: 'error', retry };
  }
  if (B !== cur) return;
  B.monsterReward = res;
  if (res.stage !== undefined && B.A.data.rewards) B.A.data.rewards.monster = { stage: res.stage, clear: res.clear || {}, best: res.best, left: res.left, daily: res.daily, wins: res.wins, hard_wins: res.hard_wins };
  if (res.paid && res.stats) Object.assign(B.A.data.stats, res.stats);
  const el = document.getElementById('mh-reward');
  if (el) { el.innerHTML = monsterRewardText(); if (res.paid) el.classList.add('paid'); if (res.first) el.classList.add('first'); }
  const next = document.getElementById('mh-next');
  if (next && res.stage_up) next.innerHTML = monsterNextButton(outcome === 'win');
}
// A small burst of paper pieces over an element (the monster went down).
function burstConfetti(el) {
  if (!el) return;
  const colors = ['#f4c64f', '#7fe0b8', '#ff8a65', '#b9a3ff', '#5ec7ff'];
  for (let i = 0; i < 26; i++) {
    const bit = document.createElement('i');
    bit.className = 'mh-bit';
    bit.style.cssText = `--x:${Math.round(Math.random() * 260 - 130)}px;--y:${Math.round(-60 - Math.random() * 120)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;background:${colors[i % colors.length]};animation-delay:${Math.round(Math.random() * 180)}ms`;
    el.appendChild(bit);
    setTimeout(() => bit.remove(), 1600);
  }
}

/* ---------- V13.66 academy tournament ---------- */
async function playTournament(tid, mid, button) {
  if (!tid || !mid) return;
  if (button) button.disabled = true;
  try {
    const room = await api('/tournament/play', { tournament_id: tid, match_id: mid });
    if (!B) return;
    B.tournament = { tid, mid };
    enterRoom({ ...room, tournament: room.tournament || '대회' });
  } catch (err) { toast(err.message); if (button) button.disabled = false; }
}
function showBracket(tid) {
  if (!B || !tid) return;
  openBracket(tid, B.A.data.profile.id, (B.A.data.tournaments || []).find(item => item.id === tid) || null);
}

// V13.128 던전 탭: 입구 카드(킬러 골렘 그림, 규칙 요약). 방 만들기 · 초대는 던전 화면에서.
// V13.149 게임 탭.
function dungeonCard() {
  return `<section class="yb-card dg-tab-card"><img src="/assets/monsters/killergolem.webp" alt="" width="512" height="512" decoding="async" draggable="false"><div><span class="dg-kicker">2~3명 실시간 파티 · 같은 학년</span><h2>기말고사 지옥 던전</h2><p>친구와 함께 1층부터 보스 킬러 골렘까지! 맞히면 공격, 동료가 기절하면 3연속 정답으로 살려요. 빈자리는 봇 동료로 채울 수 있어요.</p><button type="button" class="btn primary full" data-yb="dungeon">던전 입장</button></div></section>`;
}

/* ---------- room connection ---------- */
function enterRoom(room) {
  goFull();
  B.room = room;
  B.view = null;
  if (room.status === 'waiting' && room.host) waitingRoom();
  else main('<div class="yb-loading">대결 방에 연결하고 있어요…</div>');
  openSocket();
}

function openSocket() {
  closeSocket(false);
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/battle/ws/${B.room.id}?ticket=${encodeURIComponent(B.room.ticket)}`;
  const ws = new WebSocket(url);
  B.ws = ws;
  ws.onmessage = event => { let msg; try { msg = JSON.parse(event.data); } catch { return; } onMessage(msg); };
  ws.onclose = event => {
    if (B?.ws !== ws || B.closing) return;
    if (B.view?.phase === 'finished') return;
    // Opened on another tab or phone: that one keeps the match; this one stops fighting it.
    if (event.code === 4000) { setNote(''); main('<section class="yb-card yb-waiting"><h2>다른 화면에서 대결을 열었어요</h2><p>이 대결은 방금 연 화면에서 이어서 할 수 있어요.</p><button type="button" class="btn full" data-yb="exit">나가기</button></section>'); B.closing = true; return; }
    B.retries = (B.retries || 0) + 1;
    if (B.retries > 8) return lostCard();
    setNote('연결이 끊겨 다시 연결하는 중…');
    setTimeout(() => { if (B?.ws === ws) openSocket(); }, Math.min(4000, 600 * B.retries));
  };
  ws.onopen = () => { B.retries = 0; B.lost = false; setNote(''); };
  clearInterval(B.pinger);
  B.pinger = setInterval(() => { if (ws.readyState === 1) ws.send('{"type":"ping"}'); }, 20000);
}
// V13.265 여덟 번 다 실패하면: 멈춘 화면 대신 '다시 연결'과 '나가기'. 인터넷이 돌아오면 저절로 한 번 더 이어 본다.
function lostCard() {
  B.lost = true; setNote('');
  clearInterval(B.waitTimer);
  main('<section class="yb-card yb-waiting"><h2>대결 방과 연결이 끊겼어요</h2><p>인터넷을 확인하고 다시 연결해 주세요.<br>연결되면 지금 대결 상태를 바로 보여 줘요.</p><button type="button" class="btn primary full" data-yb="reconnect">다시 연결</button><button type="button" class="btn full" data-yb="exit">나가기</button></section>');
}
function reconnect() {
  if (!B?.room || B.closing || B.local || B.view?.phase === 'finished') return;
  if (B.lost) main('<div class="yb-loading">대결 방에 다시 연결하고 있어요…</div>');
  B.retries = 0;
  openSocket();
}
window.addEventListener('online', () => { if (B?.room && B.ws?.readyState !== 1) reconnect(); });
function closeSocket(final = true) {
  if (!B) return;
  if (final) { const ask = B.leaveAsk; B.leaveAsk = null; ask?.(); }
  if (final) { B.closing = true; clearInterval(B.pinger); cancelAnimationFrame(B.raf); clearInterval(B.waitTimer); (B.timers || []).forEach(clearTimeout); B.timers = []; }
  try { B.ws?.close(); } catch {}
  B.ws = null;
  B.local?.close();
  B.local = null;
}
// Returns whether the message left the phone.
function send(message, button) {
  if (B?.local) { if (button) button.classList.add('picked'); B.local.send(message); return true; }
  if (B?.ws?.readyState !== 1) { toast('대결 방과 연결되지 않았어요.'); return false; }
  if (button) button.classList.add('picked');
  B.ws.send(JSON.stringify(message));
  return true;
}
// V13.99: an answer carries the number of its word (idx), so a tap that arrives after the word
// closed is not counted for the next one, and the word takes no more taps once one was sent.
function pickChoice(choice, button) {
  const q = B?.view?.question;
  if (!q || q.locked || q.answer !== undefined) return;
  // `picked` before sending: a practice match answers at once and draws from it.
  const before = q.picked;
  q.picked = choice;
  if (!send({ type: 'answer', choice, ...(Number.isInteger(q.idx) ? { idx: q.idx } : {}) }, button)) { q.picked = before; return; }
  q.locked = true;
  document.querySelectorAll('.yb-answer').forEach(b => { b.disabled = true; });
}
function setNote(text) { const n = document.getElementById('yb-top-note'); if (n) n.textContent = text; }

function onMessage(msg) {
  if (typeof msg.now === 'number') B.clockOffset = msg.now - Date.now();
  if (msg.type === 'lobby') { if (B.room.host) waitingRoom(msg.expires_at); return; }
  if (msg.type === 'cancelled' || msg.type === 'expired') { toast(msg.type === 'expired' ? '10분 동안 아무도 들어오지 않아 방이 닫혔어요.' : msg.reason === 'tournament' ? '선생님이 이 대회 경기를 정리했어요.' : msg.reason === 'declined' ? (B.room?.tournament ? '상대가 대회 경기를 다음에 하기로 했어요.' : B.room?.challenge ? '친구가 이번에는 도전을 거절했어요.' : '상대가 이번에는 설욕전을 거절했어요.') : '대결 방이 취소됐어요.'); closeSocket(); return openBattle(B.A, B.exit); }
  if (msg.type === 'view') {
    // A view after a reconnect or reload has the word but not what this phone typed for it.
    const q = msg.view?.question;
    if (q) Object.assign(q, { typed: [], hint: q.hint || '', options: q.options || [], opDone: !!q.opDone, judged: !!q.locked });
    B.view = msg.view; return drawMatch();
  }
  if (msg.type === 'events' && B.view) { for (const e of msg.events) applyEvent(e); }
}

/* ---------- waiting room ---------- */
function waitingRoom(expiresAt = B.room.expires_at) {
  const code = String(B.room.code || '');
  if (B.room.tournament) main(`<section class="yb-card yb-waiting yb-waiting-tn">
    <span class="yb-eyebrow">${esc(B.room.tournament)}</span>
    ${trophy('lg')}
    <h2>${esc(B.room.friend || '상대')}의 입장을 기다리는 중</h2>
    <p>상대 홈 화면에 대회 경기 알림이 떴어요.<br>들어오면 바로 시작해요.</p>
    <p class="yb-note">판돈 없는 대회 경기 · <span id="yb-wait-left"></span></p>
    <button type="button" class="btn full" data-yb="cancel">나가기</button>
  </section>`);
  else if (B.room.challenge) main(`<section class="yb-card yb-waiting">
    <span class="yb-eyebrow">도전장 보냄</span>
    <h2>${esc(B.room.friend || '친구')}의 답을 기다리는 중</h2>
    <p>친구 홈 화면에 도전장이 떴어요.<br>받으면 바로 시작해요.</p>
    <p class="yb-note">판돈 ${B.room.stake}코인 · <span id="yb-wait-left"></span></p>
    <button type="button" class="btn full" data-yb="cancel">도전장 취소</button>
  </section>`);
  else if (B.room.rematch) main(`<section class="yb-card yb-waiting">
    <span class="yb-eyebrow">설욕전 신청 완료</span>
    <h2>상대의 답을 기다리는 중</h2>
    <p>상대 화면에 설욕전 신청이 떴어요.<br>수락하면 바로 시작해요.</p>
    <p class="yb-note">판돈 ${B.room.stake}코인 · <span id="yb-wait-left"></span></p>
    <button type="button" class="btn full" data-yb="cancel">신청 취소</button>
  </section>`);
  else main(`<section class="yb-card yb-waiting">
    <span class="yb-eyebrow">친구를 기다리는 중</span>
    <div class="yb-code" aria-label="대결 방 코드 ${esc(code)}">${esc(code.slice(0, 3))}<i></i>${esc(code.slice(3))}</div>
    <p>${whoCanBattle()}에게 이 코드를 알려주세요.<br>친구가 <b>야차전 → 코드로 참가</b>에 입력하면 시작해요.</p>
    <p class="yb-note">판돈 ${B.room.stake}코인 · <span id="yb-wait-left"></span></p>
    <button type="button" class="btn full" data-yb="cancel">방 취소</button>
  </section>`);
  clearInterval(B.waitTimer);
  const tickWait = () => { const left = Math.max(0, (expiresAt || 0) - serverNow()); const el = document.getElementById('yb-wait-left'); if (el) el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')} 뒤에 방이 닫혀요`; };
  tickWait(); B.waitTimer = setInterval(tickWait, 1000);
}

/* ---------- match ---------- */
const me = () => B.view.players[B.view.me];
const foe = () => B.view.players[B.view.order.find(id => id !== B.view.me)];

function drawMatch() {
  clearInterval(B.waitTimer);
  hookKeys();
  const v = B.view;
  if (v.phase === 'finished') return drawResult();
  const m = me(), f = foe();
  // The lobby may have been scrolled; the arena starts at the top of the screen.
  if (!document.getElementById('yb-arena')) window.scrollTo(0, 0);
  // V13.70 easier to read: a smaller arena, one line for what is happening next to the clock,
  // and the answers right under the word (V13.72: my pet's skill below them, no buttons).
  main(`
    <div class="yb-arena has-bg" id="yb-arena" style="--yb-bg:url('/assets/battle/${arenaBg(f)}.webp')">
      <div class="yb-banner">夜叉</div><div class="yb-centerline"></div><div class="yb-ring"></div>
      ${hud(f, 'op')}
      <div class="yb-pet op${f.monster ? ' monster' : ''}" id="yb-pet-op">${petArt(f)}</div>
      <div class="yb-pet me" id="yb-pet-me">${petArt(m)}</div>
      ${hud(m, 'me')}
      <div class="yb-flash" id="yb-flash"></div>
      <div class="yb-vs-v1366" id="yb-vs" hidden>${vsSide(f, 'op')}<b class="yb-vs-mark">VS</b>${vsSide(m, 'me')}</div>
      <div class="yb-countdown" id="yb-countdown" hidden></div>
      <div class="yb-fever-banner" id="yb-fever" hidden>피버 타임!<small>공격력 1.5배</small></div>
      <div class="yb-skill-banner-v1372" id="yb-skill-banner" hidden></div>
    </div>
    <div class="yb-strip-v1370">
      <div class="yb-msg" aria-live="polite"><div class="yb-msg-main" id="yb-msg-main"></div><div class="yb-msg-sub" id="yb-msg-sub"></div></div>
      <div class="yb-clock"><b>남은 시간</b><span id="yb-clock">${clockText(matchMs(v.mode))}</span><em class="yb-fever-tag">피버 1.5배</em></div>
    </div>
    <div class="yb-question"><div class="yb-q-head"><span id="yb-q-n"></span><span>${v.own_words ? `<em class="yb-own-tag">내 범위 단어</em>${v.label ? esc(v.label) : `판돈 ${num(v.stake)}`}` : `${modeName(v.mode)} · ${v.label ? esc(v.label) : `판돈 ${num(v.stake)}코인`}`}</span></div><div class="yb-q-word" id="yb-q-word">…</div><div class="yb-turnbar"><i id="yb-turnbar"></i></div><div class="yb-status"><span id="yb-status-me"></span><span id="yb-status-op"></span></div></div>
    <div class="yb-answers" id="yb-answers"></div>
    <div class="yb-myskill-v1372" id="yb-myskill"></div>
    <div class="yb-emotes" id="yb-emotes"></div>
    <button type="button" class="yb-leave" data-yb="leave">대결 포기하기</button>`);
  watchGeo();
  // V13.217: the attack · hurt pictures are fetched and decoded now, not on the first hit.
  for (const side of ['me', 'op']) preloadPoses(document.getElementById('yb-pet-' + side));
  readyLamp();
  refreshHud();
  drawEmotes();
  if (v.phase === 'waiting') say('상대가 들어오기를 기다리는 중…', '둘 다 연결되면 3초 뒤에 시작해요.');
  if (v.phase === 'countdown') showCountdown(v.deadline);
  if (v.question) drawQuestion();
  drawCombo(false);
  loop();
}

// "24번 · 25번 외 2": the ranges a player plays with (V13.94 각자 내 범위).
// V13.125: another school's codes are labelled with that school's names (선부고 외부 21 ...).
function rangesText(codes, school = B.A.data.profile.school) {
  const labels = (codes || []).map(code => rangeLabel(school || B.A.data.profile.school, code));
  return labels.length > 2 ? `${labels.slice(0, 2).join(' · ')} 외 ${labels.length - 2}` : labels.join(' · ');
}
// V13.66: both players' names come with their title and league tier.
function vsSide(p, side) {
  const otherSchool = p.school && p.school !== B.A.data.profile.school ? p.school : '';
  return `<div class="yb-vs-side ${side}">${B.view?.own_words && p.ranges?.length ? `<span class="yb-vs-range">${esc(rangesText(p.ranges, p.school))}</span>` : ''}<span class="yb-vs-pet">${petArt(p, { size: 'mini' })}</span><b>${esc(p.name)}${p.bot ? ' <i class="yb-ai">AI</i>' : ''}</b>${otherSchool ? `<small class="yb-vs-school-v13125">${esc(otherSchool)}</small>` : ''}${shownTitle(p.title) ? titleBadge(p.title, { size: 'xs' }) : ''}${p.tier ? `<span class="yb-vs-tier">${tierEmblem(p.tier, { size: 'xs' })}${esc({ bronze: '브론즈', silver: '실버', gold: '골드', diamond: '다이아' }[p.tier] || '')}</span>` : ''}</div>`;
}
function hud(p, side) {
  return `<div class="yb-hud ${side}" id="yb-hud-${side}">
    <div class="yb-hud-row"><span class="yb-hud-name">${esc(whoName(p))}</span><span class="yb-hud-lv">${p.monster ? esc((p.monster.stage ? `Lv.${p.monster.stage} ` : '') + (MONSTER_LEVELS[p.monster.level]?.name || '')) : PET_FORMS[p.pet?.form ?? 1] || ''}</span></div>
    <div class="yb-hud-who">${p.monster ? `<b class="mh-hud-tag">${p.monster.boss ? 'BOSS' : 'MONSTER'}</b>${p.monster.stage ? `레벨 ${p.monster.stage} · ` : ''}${esc(MONSTER_LEVELS[p.monster.level]?.name || '')} 몬스터` : `${p.tier ? tierEmblem(p.tier, { size: 'xs' }) : ''}${esc(p.name)}${side === 'me' ? ' · 나' : ''}${p.bot ? ' <i class="yb-ai">AI</i>' : ''}${p.streak >= 2 ? ` <span class="yb-streak">${p.streak}연승</span>` : ''}`}</div>
    ${shownTitle(p.title) ? `<div class="yb-hud-title">${titleBadge(p.title, { size: 'xs' })}</div>` : ''}
    <div class="yb-hpbar"><i>HP</i><div class="yb-track"><div class="yb-fill" id="yb-hp-${side}"></div></div><b class="yb-hp-num" id="yb-hpn-${side}">${Math.max(0, p.hp)}</b></div>
    <div class="yb-hud-foot"><div class="yb-gauge-v1372" id="yb-gauge-${side}"></div><div class="yb-fx" id="yb-fx-${side}"></div></div>
  </div>`;
}

// Pet skill effects still waiting: a bonus on my next attacks, a guard, poison.
// 파도's bite hurts over a few words like 초롱's poison; it is named after the pet.
const dotName = pet => pet?.key === 'shark' ? '물기' : '독';
function effectBadges(fx = {}, pet = null) {
  const list = (xs, sign) => xs.length > 1 && xs.every(x => x === xs[0]) ? `${sign}${xs[0]} ×${xs.length}` : xs.map(x => sign + x).join(' ');
  return [fx.boost?.length && `<b class="boost">공격 ${list(fx.boost, '+')}</b>`, fx.guard?.length && `<b class="guard">방어 ${list(fx.guard, '−')}</b>`, fx.poison > 0 && `<b class="poison">${dotName(pet)} ${fx.poison}번</b>`].filter(Boolean);
}
// V13.217: only what changed is written (a HUD refresh runs several times per answer); the same
// text or markup again is skipped, so the browser has nothing to lay out again.
function setHtml(el, html) { if (el && el._html !== html) { el._html = html; el.innerHTML = html; } }
function setText(el, text) { text = String(text); if (el && el.textContent !== text) el.textContent = text; }
function setHp(fill, pct) {
  // The bar shrinks with clip-path (painted, no layout each frame); width stays 100% (v13217.css).
  const clip = `inset(0 ${(100 - pct).toFixed(2)}% 0 0 round 99px)`, color = pct > 50 ? '#2fbf71' : pct > 20 ? '#f2b233' : '#e5484d';
  if (fill._clip !== clip) { fill._clip = clip; fill.style.clipPath = clip; }
  if (fill._color !== color) { fill._color = color; fill.style.backgroundColor = color; }
}
function refreshHud() {
  for (const [side, p] of [['me', me()], ['op', foe()]]) {
    const pct = Math.min(100, Math.max(0, p.hp) / (p.max_hp || maxHp()) * 100), fill = document.getElementById('yb-hp-' + side);
    if (fill) setHp(fill, pct);
    setText(document.getElementById('yb-hpn-' + side), Math.max(0, p.hp));
    if (side === 'me') fxEdge(document.getElementById('yb-arena'), 'low', p.hp > 0 && pct <= 25 && B.view?.phase !== 'finished');
    const skill = p.skill || petSkill(p.pet), gauge = skill.need > 0 ? Math.min(p.gauge || 0, skill.need) : 0;
    const box = document.getElementById('yb-gauge-' + side);
    if (box) {
      // V13.185: every pet (전설 · 신화 · 한정 too) has a skill, so there is always a gauge.
      setHtml(box, '<i>스킬</i>' + Array.from({ length: skill.need }, (_, i) => `<span class="${i < gauge ? 'on' : ''}"></span>`).join(''));
      box.classList.toggle('near', gauge === skill.need - 1);
      const label = `${skill.name} 게이지 ${gauge}/${skill.need}`;
      if (box.getAttribute('aria-label') !== label) box.setAttribute('aria-label', label);
    }
    setHtml(document.getElementById('yb-fx-' + side), [...effectBadges(p.effects, p.pet), !p.connected && B.view.phase !== 'waiting' && '<b class="off">연결 끊김</b>'].filter(Boolean).join(''));
    document.getElementById('yb-pet-' + side)?.classList.toggle('buff', !!p.effects?.boost?.length);
    document.getElementById('yb-pet-' + side)?.classList.toggle('guarded', !!p.effects?.guard?.length);
  }
  drawMySkill();
}
// Under the answers: my pet's skill and how close it is, so nobody has to look for a button.
function drawMySkill() {
  const box = document.getElementById('yb-myskill'); if (!box) return;
  const p = me(), s = p.skill || petSkill(p.pet), gauge = Math.min(p.gauge || 0, s.need), left = s.need - gauge;
  setHtml(box, `<span class="yb-myskill-name"><span aria-hidden="true">✦</span> ${esc(s.name)}</span><span class="yb-myskill-desc">${esc(s.desc)}</span><span class="yb-myskill-left ${left === 1 ? 'near' : ''}">${left === 1 ? '한 번만 더!' : `${left}번 더 맞히면`}</span>`);
}
// A pet skill went off: a banner across the arena for a moment.
function skillBanner(side, name, text) {
  const box = document.getElementById('yb-skill-banner'); if (!box) return;
  box.className = `yb-skill-banner-v1372 ${side}`;
  box.innerHTML = `<b>${name}</b><small>${esc(text)}</small>`;
  box.hidden = false;
  clearTimeout(B.skillBannerTimer);
  B.skillBannerTimer = setTimeout(() => { box.hidden = true; }, reduced() ? 1200 : 1500);
}

// The line shown when a word is revealed: "word = meaning".
function revealLine(q, answer) {
  return q.kind === 'spell' ? `${answer} = ${q.prompt}` : `${q.prompt} = ${q.options[answer]}`;
}

/* ---------- V13.67 실력전 spelling words ---------- */
// The hint shows the first letter of each word (already filled in); the player types the
// rest on the phone's own keyboard (V13.103; before, an in-app keyboard).
const blanks = q => [...q.hint].filter(ch => ch === '_').length;
function spelled(q) {
  let i = 0;
  return [...q.hint].map(ch => ch === '_' ? (q.typed[i++] || '') : ch).join('');
}
function spellSlots(q) {
  let i = 0;
  const reveal = typeof q.answer === 'string' ? q.answer : null;
  return [...q.hint].map((ch, k) => {
    if (ch === ' ') return '<span class="yb-slot gap" aria-hidden="true"></span>';
    const typed = ch === '_' ? q.typed[i++] : null;
    const shown = reveal ? reveal[k] || '' : ch === '_' ? (typed || '') : ch;
    const cls = ch !== '_' ? 'fixed' : typed ? 'typed' : i - 1 === q.typed.length ? 'next' : '';
    return `<span class="yb-slot ${cls}">${esc(shown)}</span>`;
  }).join('');
}
function drawSpell(q) {
  const done = q.answer !== undefined, closed = q.locked || done;
  const full = q.typed.length === blanks(q);
  // Once the word is revealed the right spelling shows (in yellow), even after a wrong try.
  const state = q.right ? 'right' : done ? 'reveal' : q.wrong ? 'wrong' : '';
  const box = document.getElementById('yb-answers');
  // V13.103: the letters are typed on the phone's own keyboard, the one the tests use. The input
  // lies invisibly over the letter boxes; a tap on them opens the keyboard. It stays in place from
  // one spelling word to the next, so the keyboard does not close and open between words.
  let input = box.querySelector('#yb-spell-input');
  if (!input) {
    box.innerHTML = `<div class="yb-spell" id="yb-spell">
      <div class="yb-spell-field">
        <div class="yb-spell-slots" id="yb-spell-slots"></div>
        <input id="yb-spell-input" class="yb-spell-input" type="text" inputmode="text" lang="en" enterkeyhint="send" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="영어 철자 입력">
      </div>
      <p class="yb-spell-tip" id="yb-spell-tip">글자 칸을 눌러 <b>영어</b>로 써요 · Enter로 공격</p>
      <button type="button" class="yb-key go yb-spell-go" data-yb="spell-go" id="yb-spell-go">공격!</button>
    </div>`;
    input = box.querySelector('#yb-spell-input');
    bindSpellInput(input);
  }
  box.querySelector('#yb-spell').className = `yb-spell ${state}`;
  const slots = document.getElementById('yb-spell-slots');
  slots.innerHTML = spellSlots(q);
  slots.setAttribute('aria-label', `입력한 철자 ${spelled(q)}`);
  const go = document.getElementById('yb-spell-go');
  go.disabled = closed || !full;
  // V13.108: written only when it differs. Writing the same text again (each redraw: the other
  // player answering, the clock…) breaks an Android keyboard's word in progress (Samsung, Gboard).
  if (input.value !== q.typed.join('')) input.value = q.typed.join('');
  // A spelling word right after a word typed on the keyboard keeps typing; otherwise a phone waits for a tap.
  // (Computers and pads with a keyboard always focus; a phone opens the keyboard only from a tap.)
  if (!closed && (B.typing || window.matchMedia?.('(pointer: fine)').matches)) input.focus({ preventScroll: true });
  if (B.typing && !closed && !full && !q.typed.length) fitTypingSoon();
}
// Letters typed (or pasted) are turned into the answer: only a-z, as many as there are blanks.
// Korean letters (한/영 key) are dropped with a hint.
// V13.108: Android keyboards (Samsung, Gboard) type English as a word "in progress" (composition)
// too, so every input counts at once, composing or not; while a word is in progress the input
// itself is left alone (the boxes follow it), and it is cleaned when the word ends.
function spellType(raw, composing = false) {
  const q = B?.view?.question, input = document.getElementById('yb-spell-input');
  if (!q || q.kind !== 'spell' || !input) return;
  if (q.locked || q.answer !== undefined) { if (!composing && input.value !== q.typed.join('')) input.value = q.typed.join(''); return; }
  q.typed = [...String(raw).toLowerCase().replace(/[^a-z]/g, '')].slice(0, blanks(q));
  const tip = document.getElementById('yb-spell-tip');
  if (tip) tip.classList.toggle('warn', /[ㄱ-ㆎ가-힣]/.test(raw));
  syncSpell(q, composing);
}
function syncSpell(q, composing = false) {
  const input = document.getElementById('yb-spell-input');
  if (input && !composing && input.value !== q.typed.join('')) input.value = q.typed.join('');
  const slots = document.getElementById('yb-spell-slots');
  if (slots) { slots.innerHTML = spellSlots(q); slots.setAttribute('aria-label', `입력한 철자 ${spelled(q)}`); }
  const go = document.getElementById('yb-spell-go');
  if (go) go.disabled = q.typed.length !== blanks(q);
}
function bindSpellInput(input) {
  let composing = false;
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('input', event => spellType(input.value, composing || !!event.isComposing));
  input.addEventListener('compositionend', () => { composing = false; spellType(input.value); });
  // Enter (보내기) attacks, even in the middle of a word on an Android keyboard.
  const go = event => { event.preventDefault(); spellType(input.value); spellSubmit(); };
  input.addEventListener('keydown', event => { if (event.key === 'Enter' || event.keyCode === 13) go(event); });
  input.addEventListener('beforeinput', event => { if (event.inputType === 'insertLineBreak' || event.inputType === 'insertParagraph') go(event); });
  // The arena shrinks while the keyboard is up, so the fight stays on screen above it.
  hookFit();
  input.addEventListener('focus', () => {
    B.typing = true;
    document.querySelector('.battle-app')?.classList.add('yb-typing');
    fitTypingSoon();
  });
  input.addEventListener('blur', () => {
    // Moving to a dialog or to the next word's input is not leaving the keyboard; a tap elsewhere is.
    setTimeout(() => {
      const now = document.getElementById('yb-spell-input');
      if (now && document.activeElement === now) return;
      if (!dialogOpen()) B.typing = false;
      document.querySelector('.battle-app')?.classList.remove('yb-typing');
    }, 120);
  });
}
// V13.108: with the phone keyboard up, the fight stays in sight: the page scrolls so the arena
// starts right under the top bar; on a short screen 공격! sits just above the keyboard instead.
// It follows the keyboard (visualViewport) as it opens and closes.
function fitTyping() {
  const arena = document.getElementById('yb-arena'), go = document.getElementById('yb-spell-go');
  if (!B?.typing || !arena || !go || !document.querySelector('.battle-app.yb-typing')) return;
  const vv = window.visualViewport, top = vv ? vv.offsetTop : 0, bottom = top + (vv ? vv.height : window.innerHeight);
  const bar = document.querySelector('.yb-top')?.getBoundingClientRect().bottom ?? 0;
  const a = arena.getBoundingClientRect(), g = go.getBoundingClientRect();
  let d = a.top - Math.max(top, bar) - 4;
  if (g.bottom - d > bottom - 6) d = g.bottom - (bottom - 6);
  if (Math.abs(d) > 2) window.scrollBy(0, d);
}
let fitTimers = [];
function fitTypingSoon() {
  fitTimers.forEach(clearTimeout);
  fitTimers = [60, 260, 600].map(ms => setTimeout(fitTyping, ms));
}
let fitHooked = false;
function hookFit() {
  if (fitHooked || !window.visualViewport) return;
  fitHooked = true;
  window.visualViewport.addEventListener('resize', () => { if (B?.typing) fitTypingSoon(); });
}
function spellKey(key) {
  const q = B?.view?.question;
  if (!q || q.kind !== 'spell' || q.locked || q.answer !== undefined) return;
  if (key === 'back') q.typed.pop();
  else if (/^[a-z]$/.test(key) && q.typed.length < blanks(q)) q.typed.push(key);
  else return;
  syncSpell(q);
}
function spellSubmit() {
  const q = B?.view?.question;
  if (!q || q.kind !== 'spell' || q.locked || q.answer !== undefined || q.typed.length !== blanks(q)) return;
  if (!send({ type: 'answer', choice: spelled(q), ...(Number.isInteger(q.idx) ? { idx: q.idx } : {}) })) return;
  q.locked = true;
  // The input stays enabled (a disabled one closes the keyboard); typed letters are ignored while locked.
  document.querySelectorAll('#yb-spell button').forEach(b => { b.disabled = true; });
}
// A hardware keyboard (tablets, computers) types too.
let keysHooked = false;
function hookKeys() {
  if (keysHooked) return;
  keysHooked = true;
  window.addEventListener('keydown', event => {
    // V13.101: a dialog on screen (giving up, …) gets the keys: Enter is its button, not the answer.
    if (!document.getElementById('yb-spell') || dialogOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
    // Typing into the input is handled there (V13.103); this is only for a keyboard with nothing focused.
    if (event.target?.id === 'yb-spell-input') return;
    const key = event.key === 'Backspace' ? 'back' : event.key === 'Enter' ? 'go' : event.key.toLowerCase();
    if (key === 'go') { event.preventDefault(); return spellSubmit(); }
    if (key === 'back' || /^[a-z]$/.test(key)) { event.preventDefault(); spellKey(key); }
  });
}

function drawQuestion() {
  const q = B.view.question; if (!q) return;
  document.getElementById('yb-q-n').textContent = `${q.n}번째 단어 · ${q.kind === 'spell' ? '철자 쓰기' : '뜻 고르기'}`;
  document.getElementById('yb-q-word').textContent = q.prompt;
  document.getElementById('yb-q-word').classList.toggle('meaning', q.kind === 'spell');
  document.querySelector('.battle-app')?.classList.toggle('yb-spelling', q.kind === 'spell');
  if (q.kind === 'spell') drawSpell(q);
  else { B.typing = false; document.querySelector('.battle-app')?.classList.remove('yb-typing'); drawAnswers(q); }
  // The word itself is in the question card; the line only says what to do.
  if (q.answer === undefined && !q.locked) say(q.kind === 'spell' ? '뜻을 보고 <em>영어 철자</em>를 써요!' : '알맞은 <em>뜻</em>을 누르면 바로 공격!', q.kind === 'spell' ? '쓰기 정답은 두 배로 세요.' : '');
}

// V13.217: the four answer buttons stay; a new word or a hit only changes their words and
// classes (before, every answer, hit and reveal rebuilt all four with innerHTML).
const answerClass = (q, i) => ['yb-answer', q.answer === i && 'right', q.answer !== undefined && q.answer !== i && 'dim', q.picked === i && 'picked', q.picked === i && q.hit && 'hit'].filter(Boolean).join(' ');
function drawAnswers(q) {
  const box = document.getElementById('yb-answers'); if (!box) return;
  const off = !!(q.locked || q.answer !== undefined), buttons = box.querySelectorAll('.yb-answer');
  if (buttons.length !== q.options.length || box.firstElementChild?.tagName !== 'BUTTON' || box.children.length !== buttons.length) {
    box._html = null;
    box._n = q.n;
    box.innerHTML = q.options.map((o, i) => `<button type="button" class="${answerClass(q, i)}" data-yb="answer" data-choice="${i}" aria-label="${i + 1}번 ${esc(o)} 공격" ${off ? 'disabled' : ''}><span class="yb-tag"><b>${i + 1}</b></span><span class="yb-ko">${esc(o)}</span></button>`).join('');
    return;
  }
  // A new word: a button still focused from the last tap lets go of it (like a freshly drawn one).
  if (box._n !== q.n) { box._n = q.n; if (box.contains(document.activeElement)) document.activeElement.blur(); }
  buttons.forEach((b, i) => {
    const cls = answerClass(q, i), label = `${i + 1}번 ${q.options[i]} 공격`;
    if (b.className !== cls) b.className = cls;
    if (b.disabled !== off) b.disabled = off;
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
    setText(b.querySelector('.yb-ko'), q.options[i]);
  });
}
function say(mainHtml, sub = '') {
  setHtml(document.getElementById('yb-msg-main'), mainHtml); setText(document.getElementById('yb-msg-sub'), sub);
}
function setStatus(side, text) { const el = document.getElementById('yb-status-' + side); if (el) el.textContent = text; }
function flash(color) { const f = document.getElementById('yb-flash'); if (!f) return; f.style.setProperty('--flash', color); replay(f, 'on', 620, ['ybFlash']); }
// ---------- V13.217 렉 줄이기(보이는 연출은 그대로, 비용만) ----------
// Restarts a CSS animation class without reading layout. Before, reading offsetWidth forced a
// whole layout on every hit, shake, flash and combo (several times per answer).
// A class still on (the animation running) restarts by rewinding its own animations (`names`);
// otherwise it is simply added, and a timer takes it off once it has played.
function replay(el, cls, ms, names, others = []) {
  if (!el) return;
  const drop = others.filter(c => c !== cls && el.classList.contains(c));
  if (drop.length) el.classList.remove(...drop);
  if (el.classList.contains(cls)) { try { for (const an of el.getAnimations({ subtree: true })) if (names.includes(an.animationName)) { an.currentTime = 0; an.play(); } } catch {} }
  else el.classList.add(cls);
  clearTimeout(el['_fx_' + cls]); el['_fx_' + cls] = setTimeout(() => el.classList.remove(cls), ms);
}
// Where the arena, both pets and both HUDs are, read once after the browser laid them out
// (ResizeObserver), not with getBoundingClientRect on every hit (a forced layout each time).
const GEO_IDS = ['yb-arena', 'yb-pet-me', 'yb-pet-op', 'yb-hud-me', 'yb-hud-op'];
let geoWatch = null;
function watchGeo() {
  geoWatch?.disconnect(); geoWatch = null;
  if (typeof ResizeObserver !== 'function') return;
  geoWatch = new ResizeObserver(() => measureGeo());
  for (const id of GEO_IDS) { const el = document.getElementById(id); if (el) geoWatch.observe(el); }
}
function measureGeo() {
  const arena = document.getElementById('yb-arena'); if (!arena || !B) return null;
  const a = arena.getBoundingClientRect();
  const rel = id => { const r = document.getElementById(id)?.getBoundingClientRect(); return r ? { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height } : null; };
  B.geo = { arena, w: a.width, h: a.height, me: rel('yb-pet-me'), op: rel('yb-pet-op'), hudMe: rel('yb-hud-me'), hudOp: rel('yb-hud-op') };
  return B.geo;
}
const geo = () => (B?.geo && B.geo.arena === document.getElementById('yb-arena') && B.geo.arena.isConnected ? B.geo : measureGeo());
// A big damage number is kept inside the arena once its width is known (after layout, same frame).
let popWatch = null;
function fitPop(d, center) {
  if (typeof ResizeObserver !== 'function') return;
  popWatch ||= new ResizeObserver(list => {
    for (const { target } of list) {
      popWatch.unobserve(target);
      const g = B?.geo, w = target.offsetWidth; if (!g || !target.isConnected) continue;
      target.style.left = Math.max(6, Math.min(g.w - w - 6, target._center - w / 2)) + 'px';
    }
  });
  d._center = center; popWatch.observe(d);
}
function pop(side, text, kind = '') {
  const g = geo(), arena = g?.arena, r = g?.[side]; if (!arena || !r) return;
  const d = document.createElement('div');
  // V13.105 the damage number grows with the damage (t1~t3); fever hits burn red.
  const dmg = /^-(\d+)/.exec(text)?.[1];
  d.className = 'yb-pop ' + kind + (dmg ? ` fx-num t${dmgTier(+dmg)}${B.fever ? ' fever' : ''}` : ''); d.textContent = text;
  if (dmg) d.innerHTML = `<b>-${dmg}</b>${text.length > dmg.length + 1 ? `<small>${esc(text.slice(dmg.length + 1).trim())}</small>` : ''}`;
  d.style.left = (r.x + r.w * .22) + 'px'; d.style.top = (r.y + r.h * .1) + 'px';
  // V13.105 a big number stays inside the arena (centred on the pet, never cut off at the side).
  if (dmg) { d.style.top = Math.max(46, r.y + r.h * .05) + 'px'; fitPop(d, r.x + r.w / 2); }
  arena.appendChild(d); setTimeout(() => d.remove(), 1050);
}
// V13.85 the pets act out the hit: the attacker shows its attack (cheer) pose, the one hit its
// hurt (sad) pose, for a moment (로보 has its own punch and flinch).
function hit(side) { const el = document.getElementById('yb-pet-' + side); if (!el) return; if (!reduced()) fxRecoil(el, side === 'me' ? -1 : 1); replay(el, 'hit', 560, ['ybHit']); showPose(el, 'hurt', 900); }
function lunge(side) { const el = document.getElementById('yb-pet-' + side); if (!el) return; showPose(el, 'attack', 900); if (reduced()) return; fxLunge(el, side === 'me' ? 1 : -1); el.classList.add('lunge'); setTimeout(() => el.classList.remove('lunge'), 240); }
const sideOf = pid => pid === B.view.me ? 'me' : 'op';

// V13.94 attack effects: a shot flies from the attacker to the one hit (a thick beam for a pet
// skill, claw marks from a monster), then an impact ring, sparks and a shake that grows with
// the damage. Everything is drawn over the arena and removed by itself.
function fxColor(p) { return p?.monster ? (monsterInfo(p.monster.key).color || '#e5484d') : (CHARACTERS[petKey(p?.pet?.key)]?.color || '#f4c64f'); }
// V13.115 which element a pet's skill is drawn with, and what else it shows (heal, shield, power-up, poison).
const skillElement = p => p?.monster ? 'flame' : elementOf(p?.pet?.key);
function skillExtras(side, other, p, e) {
  const arena = document.getElementById('yb-arena'); if (!arena || reduced()) return;
  const s = petSkill(p.pet), at = fxCenter(side, arena), el = skillElement(p);
  if (!at) return;
  if (e.heal) fxHeal(arena, at);
  if (s.guard?.length) fxShield(arena, at, '#7fd0ff');
  if (s.boost?.length) fxPowerUp(arena, at, el);
  if (s.poison) { const foeAt = fxCenter(other, arena); if (foeAt) fxToxic(arena, foeAt); }
}
function fxCenter(side, arena) {
  const r = geo()?.[side]; if (!r || !arena) return null;
  return { x: r.x + r.w / 2, y: r.y + r.h * .52 };
}
// V13.105: at most FX_MAX effect pieces at once; extra sparks are simply not drawn.
const FX_MAX = 24;
function fxAdd(arena, cls, css, ms) { const el = document.createElement('div'); if (cls === 'fx-spark' && arena.querySelectorAll('[data-fx]').length >= FX_MAX) return el; el.dataset.fx = ''; el.className = cls; for (const [key, value] of Object.entries(css)) key.startsWith('--') ? el.style.setProperty(key, value) : (el.style[key] = value); arena.appendChild(el); setTimeout(() => el.remove(), ms); return el; }
// V13.285 타격 빛(battle-light.js): 대결 화면이 뜰 때 받아 두 펫의 속성만 준비한다. 준비 전 · 크기가 바뀐 동안 · 몬스터 공격은 예전 그대로 그린다.
// 화면을 그린 바로 뒤에는 바쁘니 0.4초 쉬었다가(3초 세는 동안) 준비한다.
let lamp = null, lampFor = null, lampTimer = 0;
function readyLamp() { lamp?.stop(); lamp = null; lampFor = null; clearTimeout(lampTimer); lampTimer = setTimeout(makeLamp, 400); }
function makeLamp() {
  if (!B || !document.getElementById('yb-arena')) return;
  const g = geo();
  if (!g?.arena || !g.w || reduced()) return;
  const arena = lampFor = g.arena, els = [me(), foe()].filter(p => p && !p.monster).map(p => elementOf(p.pet?.key));
  import('./battle-light.js').then(m => m.battleLight(arena, g, els)).then(l => { if (!l) return; if (lampFor === arena && arena.isConnected) lamp = l; else l.stop(); }).catch(() => {});
}
function lampOn(arena, el) {
  if (!lamp || !el || lamp.arena !== arena || !lamp.has(el)) return null;
  const g = geo(); if (g && (g.w !== lamp.w || g.h !== lamp.h)) { readyLamp(); return null; }
  return lamp;
}
function strike(atk, def, { dmg = 0, crit = false, skill = false, attacker = null } = {}) {
  const arena = document.getElementById('yb-arena'); if (!arena || reduced()) return;
  const from = fxCenter(atk, arena), to = fxCenter(def, arena); if (!from || !to) return;
  // V13.115 속성: a pet attacks with the element of its look (battle-fx.js); a monster keeps its own claws.
  const el = attacker?.monster ? null : elementOf(attacker?.pet?.key);
  // V13.115 등급: a rarer pet (영웅 · 전설 · 신화) gets a grander show (battle-fx.js).
  const rank = el ? tierOf(CHARACTERS[petKey(attacker.pet.key)]) : 0;
  fxCap(rank);
  const color = el ? paletteOf(attacker.pet.key).c1 : fxColor(attacker), big = skill || crit || dmg >= 22;
  const glow = lampOn(arena, el), power = skill || crit ? 4 : big ? 3 : dmgTier(dmg);
  if (el) sfxShot(el, big);
  if (skill) {
    const len = Math.hypot(to.x - from.x, to.y - from.y), ang = Math.atan2(to.y - from.y, to.x - from.x);
    fxAdd(arena, 'fx-beam', { left: from.x + 'px', top: from.y + 'px', width: len + 'px', rotate: `${ang}rad`, '--fx': color }, 520);
    if (glow) glow.shot(from, to, el, { big: true, ms: 180 }); else if (el) fxShot(arena, from, to, el, { big: true, ms: 180, rank });
  } else if (glow) {
    glow.shot(from, to, el, { big });
  } else if (el) {
    fxShot(arena, from, to, el, { big, rank });
  } else {
    const shot = fxAdd(arena, 'fx-shot' + (big ? ' big' : ''), { left: from.x + 'px', top: from.y + 'px', '--fx': color }, 400);
    shot.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: .4 }, { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(${big ? 1.5 : 1.1})`, opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'forwards' });
  }
  setTimeout(() => {
    if (glow) glow.hit(to, from, el, power); else fxAdd(arena, 'fx-ring' + (big ? ' big' : ''), { left: to.x + 'px', top: to.y + 'px', '--fx': color }, 600);
    if (el) {
      fxImpact(arena, to, el, big ? 3 : dmgTier(dmg), rank, !!glow);
      if (rank >= 3 && (skill || crit)) fxSignature(arena, from, to, petKey(attacker.pet.key));
      if (big) { fxSpeedLines(arena, to, el); fxPunch(arena, skill ? .06 : .04); }
    } else for (let i = 0; i < (big ? 12 : 7); i++) {
      const a = Math.PI * 2 * i / (big ? 12 : 7) + Math.random() * .4, dist = (big ? 70 : 46) + Math.random() * 24;
      fxAdd(arena, 'fx-spark', { left: to.x + 'px', top: to.y + 'px', '--fx': color, '--dx': Math.cos(a) * dist + 'px', '--dy': Math.sin(a) * dist + 'px' }, 560);
    }
    if (attacker?.monster) fxAdd(arena, 'fx-claw', { left: to.x + 'px', top: to.y + 'px' }, 620);
    // V13.105 타격감: a white flash on the one hit, a short hit-stop, then a shake by damage.
    impact(arena, def, to, { dmg, crit, skill, glow });
  }, skill ? 180 : 230);
}
// ---------- V13.105 전투 화면 효과 (presentation only; the rules are in battle-engine.js) ----------
// Damage tiers: small (a plain hit), medium, big (a fast or fever hit, a skill).
function dmgTier(dmg) { return dmg >= 28 ? 3 : dmg >= 16 ? 2 : 1; }
const SHAKES = ['fx-shake-s', 'fx-shake-m', 'fx-shake-l', 'fx-shake-xl'];
function shake(arena, cls) {
  if (reduced()) return;
  replay(arena, cls, 600, SHAKES, SHAKES);
}
// Hit-stop: the arena's animations hold for a blink (~90 ms) so the hit lands, then go on.
function hitStop(arena, ms = 90) {
  if (reduced()) return;
  arena.classList.add('fx-stop');
  clearTimeout(arena.fxStopTimer); arena.fxStopTimer = setTimeout(() => arena.classList.remove('fx-stop'), ms);
}
function impact(arena, def, at, { dmg = 0, crit = false, skill = false, glow = null } = {}) {
  const tier = Math.max(dmgTier(dmg), skill ? 3 : 1);
  if (!glow) fxAdd(arena, 'fx-impact' + (tier >= 2 ? ' big' : ''), { left: at.x + 'px', top: at.y + 'px' }, 380);
  const pet = document.getElementById('yb-pet-' + def);
  if (pet) replay(pet, 'fx-white', 260, ['fx-white']);
  const stop = tier >= 3 || crit ? 110 : 70;
  hitStop(arena, stop); glow?.freeze(stop / 1600);
  shake(arena, crit ? 'fx-shake-xl' : SHAKES[tier - 1]);
}
// 크리티컬: a fast answer (the engine's `fast` flag) stamps CRITICAL! over the one hit.
function critStamp(def) {
  const arena = document.getElementById('yb-arena'); if (!arena) return;
  // In the free band between the two HUDs, so it covers neither the damage number nor the combo.
  const g = geo(); if (!g) return;
  const y = g.hudOp && g.hudMe ? (g.hudOp.y + g.hudOp.h + g.hudMe.y) / 2 : g.h * .45;
  fxAdd(arena, 'fx-crit' + (def === 'me' ? ' on-me' : ''), { left: g.w * (def === 'me' ? .62 : .4) + 'px', top: y + 'px' }, 900).textContent = 'CRITICAL!';
}
// Per-match display state: my combo and whether the cut-in played (reset for a new match).
function fxState() {
  const id = B.view?.id || B.view?.started_at || 'local';
  if (B.fx?.id !== id) B.fx = { id, combo: 0, cut: false, finish: false };
  return B.fx;
}
// 콤보: my right answers in a row (a wrong answer or a missed word resets it). Display only.
function comboUp() {
  const s = fxState(); s.combo++;
  if (s.combo >= 2) sfxCombo(s.combo);
  drawCombo(true);
  // V13.115 a rank word at 3 · 5 · 8 · 12 in a row, and a glow around my pet from 5.
  const rank = comboRank(s.combo), arena = document.getElementById('yb-arena');
  if (rank && arena && !reduced()) { const at = fxCenter('me', arena); if (at) fxRank(arena, { x: at.x, y: at.y - 74 }, rank[1], rank[2]); }
  setAura(auraLevel(s.combo));
}
function comboReset() { const s = fxState(); if (!s.combo) return; s.combo = 0; drawCombo(false); setAura(0); }
// The glow (CSS classes fx-aura-1..3) around my pet while the combo is hot.
function setAura(level) { const pet = document.getElementById('yb-pet-me'); if (pet) { pet.classList.remove('fx-aura-1', 'fx-aura-2', 'fx-aura-3'); if (level) pet.classList.add('fx-aura-' + level); } }
function drawCombo(bump) {
  const hud = document.getElementById('yb-hud-me'); if (!hud) return;
  let box = document.getElementById('yb-combo');
  const n = fxState().combo;
  if (n < 2) { if (box) { box.classList.add('out'); setTimeout(() => box.remove(), 260); box.id = ''; } return; }
  if (!box) { box = document.createElement('div'); box.id = 'yb-combo'; box.className = 'fx-combo'; box.setAttribute('aria-live', 'polite'); hud.appendChild(box); }
  box.innerHTML = `<b>${n}</b><span>COMBO</span>`;
  box.style.setProperty('--heat', String(Math.min(1, (n - 2) / 6)));
  box.className = 'fx-combo' + (n >= 5 ? ' hot' : '') + (n >= 8 ? ' max' : '');
  if (bump && !reduced()) replay(box, 'bump', 380, ['fx-combo-bump']);
}
// 입장 컷인: who I fight and in what match, once at the countdown. A monster comes in bigger
// and redder; a boss darker, with a shake. Never blocks taps (pointer-events: none).
function cutIn() {
  const s = fxState(); if (s.cut) return; s.cut = true;
  const arena = document.getElementById('yb-arena'); if (!arena) return;
  const f = foe(), v = B.view, label = v.label || modeName(v.mode);
  const boss = !!(v.boss || /보스/.test(label)), monster = !!f.monster;
  const el = fxAdd(arena, 'fx-cutin' + (monster ? ' monster' : '') + (boss ? ' boss' : ''), {}, 1200);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="fx-cutin-band"><span class="fx-cutin-label">${esc(label)}</span><b class="fx-cutin-name">${monster ? '' : 'VS '}${esc(whoName(f))}</b>${monster ? `<span class="fx-cutin-tag">${boss ? 'BOSS' : 'MONSTER'}</span>` : ''}</div>`;
  if (boss) { shake(arena, 'fx-shake-l'); sfxThump(40); }
}
// 피니셔: the blow that empties an HP bar: a short slow motion on the arena, a flash, and K.O.
function finisher(side) {
  const s = fxState(); if (s.finish) return; s.finish = true;
  const arena = document.getElementById('yb-arena'); if (!arena || reduced()) return;
  arena.classList.add('fx-finish');
  fxAdd(arena, 'fx-vignette', {}, 900);
  // Slow every running arena animation for ~0.4 s (Web Animations: CSS ones included).
  const anims = arena.getAnimations?.({ subtree: true }) || [];
  anims.forEach(a => { try { a.playbackRate = .3; } catch {} });
  setTimeout(() => { anims.forEach(a => { try { a.playbackRate = 1; } catch {} }); arena.classList.remove('fx-finish'); }, 420);
  const at = fxCenter(side, arena);
  if (at) fxAdd(arena, 'fx-impact big ko', { left: at.x + 'px', top: at.y + 'px' }, 600);
}
function knockout(side) {
  const arena = document.getElementById('yb-arena'); if (!arena) return;
  const s = fxState(); if (s.ko) return; s.ko = true;
  arena.classList.add('fx-ko-on');
  // V13.105 K.O. comes with a white flash, rays behind the letters and a boom.
  if (!reduced()) { flash('rgba(255,255,255,.95)'); fxAdd(arena, 'fx-ko-rays', {}, 1300); }
  sfxKO();
  fxAdd(arena, 'fx-ko', {}, 1300).textContent = 'K.O.!';
  shake(arena, 'fx-shake-xl');
  const pet = document.getElementById('yb-pet-' + side);
  pet?.classList.add('fx-down');
  // V13.95 a monster with its own pictures falls into its drawn 쓰러짐 pose (no tilt, see v1395.css).
  if (pet?.classList.contains('monster') && holdPose(pet, 'down')) pet.classList.add('mon-down');
}

function showCountdown(deadline) {
  const box = document.getElementById('yb-countdown'); if (!box) return;
  box.hidden = false;
  const vs = document.getElementById('yb-vs');
  if (vs) vs.hidden = false;
  const step = () => {
    const left = Math.ceil((deadline - serverNow()) / 1000);
    if (left <= 0 || B.view.phase !== 'countdown') { box.hidden = true; if (vs) vs.hidden = true; return; }
    if (box.textContent !== String(left)) sfx('tick');
    box.textContent = left; later(step, 150);
  };
  step();
  cutIn();
  say('곧 시작해요!', '연속으로 맞히면 펫 스킬이 저절로 나가요.');
}

// Clock and word timer, drawn from the room's deadlines.
// V13.217 저사양 자동 단계: in a match, more than LITE_LONG_COUNT frames over LITE_LONG_MS within
// LITE_WINDOW_MS mean this phone cannot keep up. It switches to a lighter look (fewer effect pieces,
// no blend · glow filters, see battle-fx.js fxLite and v13217.css .yb-lite) and remembers it for
// LITE_DAYS. Phones that keep up keep the full look. 'off' in the pref turns the switch off (for tests).
const LITE_KEY = 'sumus-yacha-lite', LITE_LONG_MS = 50, LITE_WINDOW_MS = 3000, LITE_LONG_COUNT = 8, LITE_DAYS = 7;
const liteOn = () => { const at = Number(pref(LITE_KEY, 0)); return at > 0 && Date.now() - at < LITE_DAYS * 86400000; };
function applyLite() { const on = liteOn(); document.querySelector('.battle-app')?.classList.toggle('yb-lite', on); fxLite(on); }
function lagWatch(t) {
  const L = B.lag ||= { last: 0, longs: [] };
  if (L.last && !document.hidden) {
    const d = t - L.last;
    // (A gap over a second is the phone asleep or the tab hidden, not a slow frame.)
    if (d > LITE_LONG_MS && d < 1000) {
      L.longs.push(t);
      while (L.longs[0] < t - LITE_WINDOW_MS) L.longs.shift();
      if (L.longs.length > LITE_LONG_COUNT && pref(LITE_KEY, '') !== 'off' && !liteOn()) { setPref(LITE_KEY, String(Date.now())); applyLite(); }
    }
  }
  L.last = t;
}
function loop() {
  cancelAnimationFrame(B.raf);
  applyLite();
  const frame = t => {
    if (!B?.view || B.view.phase === 'finished') return;
    // V13.104: a word game is open: the match clock stands still behind it.
    if (B.mini) { turnBar(null); B.raf = requestAnimationFrame(frame); return; }
    const v = B.view, now = serverNow();
    lagWatch(t);
    const clock = document.getElementById('yb-clock');
    // V13.217: the clock text and its colour are written only when they change (once a second),
    // not on every frame (each write made the browser recompute styles and lay the page out again).
    if (clock) { const left = v.ends_at ? Math.max(0, v.ends_at - now) : matchMs(v.mode); setText(clock, clockText(left)); const warn = left <= (v.fever_ms || 15000) && !!v.ends_at; if (clock._warn !== warn) { clock._warn = warn; clock.parentElement.classList.toggle('warn', warn); } }
    // Fever time: the room deals 1.5x damage in the last seconds; show it once it starts.
    const fever = !!v.ends_at && v.ends_at - now <= (v.fever_ms || 15000);
    if (fever !== !!B.fever) {
      B.fever = fever;
      document.getElementById('yb-arena')?.classList.toggle('fever', fever);
      fxEdge(document.getElementById('yb-arena'), 'fever', fever);
      clock?.parentElement.classList.toggle('fever', fever);
      if (fever) { flash('rgba(255,90,90,.55)'); sfx('fever', [60, 40, 60]); const banner = document.getElementById('yb-fever'); if (banner) { banner.hidden = false; later(() => { banner.hidden = true; }, 1800); } }
    }
    turnBar(v, now);
    B.raf = requestAnimationFrame(frame);
  };
  B.raf = requestAnimationFrame(frame);
}
// V13.217: the word timer bar runs as one animation on the compositor for each word (the same
// shrinking bar), instead of a style written on every frame. It is set again only when the word,
// its deadline or the clock correction changes; it holds while a word game is open (v = null).
function turnBar(v, now) {
  const bar = document.getElementById('yb-turnbar'); if (!bar) return;
  if (!v) { if (bar._anim?.playState === 'running') bar._anim.pause(); return; }
  const on = v.phase === 'question' && v.deadline && v.question;
  const key = on ? `${v.question.n}:${v.deadline}:${Math.round((B.clockOffset || 0) / 120)}` : 'off';
  if (bar._key === key) { if (bar._anim?.playState === 'paused') bar._anim.play(); return; }
  bar._key = key;
  bar._anim?.cancel(); bar._anim = null;
  if (!on) { bar.style.transform = 'scaleX(0)'; return; }
  const left = Math.max(0, v.deadline - now), from = Math.max(0, Math.min(1, left / Math.max(1, v.deadline - v.question.started_at)));
  bar.style.transform = `scaleX(${from})`;
  if (!left) return;
  try { bar._anim = bar.animate([{ transform: `scaleX(${from})` }, { transform: 'scaleX(0)' }], { duration: left, easing: 'linear', fill: 'forwards' }); } catch { bar._anim = null; }
}

function applyEvent(e) {
  const v = B.view;
  if (e.seq && e.seq <= v.seq) return; // already in the view
  v.seq = e.seq || v.seq;
  const P = v.players;
  if (e.type === 'presence') { P[e.player].connected = e.connected; if (e.player !== v.me) setStatus('op', e.connected ? '' : '상대 연결이 끊겼어요. 15초 기다려요'); refreshHud(); return; }
  if (e.type === 'countdown') { v.phase = 'countdown'; v.deadline = e.deadline; if (!document.getElementById('yb-arena')) drawMatch(); showCountdown(e.deadline); drawEmotes(); return; }
  if (e.type === 'start') { v.ends_at = e.ends_at; return; }
  // V13.104: a word game was played; the match clock moved on by its length and the prize
  // (a bonus on the next attacks or a guard) shows under my HP bar like a pet skill's.
  if (e.type === 'minibonus') {
    if (e.ends_at) v.ends_at = e.ends_at;
    if (e.effects) for (const id of Object.keys(e.effects)) if (P[id]) P[id].effects = e.effects[id];
    refreshHud();
    if (e.stars) { sfx('skill', 30); skillBanner('me', '미니게임 성공!', bonusText(e.kind, e.stars)); }
    return;
  }
  if (e.type === 'question') {
    v.phase = 'question'; v.deadline = e.deadline;
    // V13.94 각자 내 범위: each player has a word of their own range on the same turn.
    const mine = e.own?.[v.me] || e;
    v.question = { n: e.n, idx: e.idx, kind: mine.kind || 'choice', prompt: mine.prompt, hint: mine.hint || '', options: mine.options || [], started_at: e.started_at, locked: false, opDone: false, answer: undefined, typed: [] };
    if (!document.getElementById('yb-arena')) return drawMatch();
    setStatus('me', ''); setStatus('op', '');
    const vs = document.getElementById('yb-vs'); if (vs) vs.hidden = true;
    if (e.n === 1) sfx('go');
    drawQuestion(); refreshHud(); drawEmotes(); return;
  }
  if (e.type === 'emote') return showEmote(e);
  if (e.type === 'wrong') {
    P[e.player].gauge = 0;
    if (e.player !== v.me) v.question.opDone = true;
    if (e.player === v.me) {
      sfx('wrong', 40);
      comboReset();
      v.question.locked = true; v.question.judged = true;
      document.querySelector('.yb-answer.picked')?.classList.add('wrong');
      document.querySelectorAll('.yb-answer').forEach(b => { b.disabled = true; });
      if (v.question.kind === 'spell') { v.question.wrong = true; drawQuestion(); }
      setStatus('me', '틀렸어요! 이번 단어는 공격 불가');
    } else setStatus('op', '상대가 틀렸어요!');
    refreshHud(); return;
  }
  // V13.59: a hit no longer ends the word; the answer arrives with 'reveal' (someone hit)
  // or 'miss' (nobody did) once both players answered or the time ran out.
  if (e.type === 'reveal' || e.type === 'miss') {
    v.phase = 'reveal'; v.question.answer = e.answers?.[v.me] ?? e.answer;
    const line = revealLine(v.question, v.question.answer);
    // A word left to run out empties the gauge, like a wrong answer.
    if (e.type === 'miss') {
      for (const id of v.order) P[id].gauge = 0;
      comboReset();
      say(e.timeout ? '시간 초과!' : '둘 다 놓쳤어요!', line);
    } else {
      // `judged`: the room took my answer (V13.99: the word locks as soon as an answer is sent).
      if (e.timeout && !v.question.judged) { P[v.me].gauge = 0; setStatus('me', '시간 초과!'); comboReset(); }
      if (e.timeout && !v.question.opDone) foe().gauge = 0;
      say('정답 공개', line);
    }
    drawQuestion(); refreshHud(); return;
  }
  if (e.type === 'attack') {
    {
      const atk = sideOf(e.attacker), def = sideOf(e.defender);
      P[e.attacker].hp = e.hp[e.attacker]; P[e.defender].hp = e.hp[e.defender];
      P[e.attacker].gauge = e.gauge ?? P[e.attacker].gauge;
      if (e.effects) for (const id of Object.keys(e.effects)) P[id].effects = e.effects[id];
      if (atk === 'me') { v.question.locked = true; v.question.hit = true; v.question.judged = true; } else v.question.opDone = true;
      if (e.spell && atk === 'me') v.question.right = true;
      const need = (P[e.attacker].skill || petSkill(P[e.attacker].pet)).need;
      setStatus(atk, `${(e.ms / 1000).toFixed(1)}초 ${e.spell ? '철자 ' : ''}정답!${atk === 'me' && e.gauge ? ` 스킬 ${e.gauge}/${need}` : ''}`);
      if (atk === 'op' && !v.question.locked) setStatus('me', '나도 맞히면 반격!');
      const strong = e.boost || e.fast || e.fever;
      const label = e.boost ? '<em>스킬</em> 공격!' : e.fast ? '<em>크리티컬</em> 공격!' : e.spell ? '<em>철자</em> 공격!' : '공격!';
      if (atk === 'me') sfx(strong ? 'crit' : 'hit', e.boost || e.fever ? 30 : 0);
      else later(() => sfx('hurt', e.boost || e.fever ? [80, 40, 80] : 70), reduced() ? 0 : 230);
      say(`${atk === 'op' && !P[e.attacker].monster ? '상대 ' : ''}${esc(whoName(P[e.attacker]))}의 ${label}`, `${atk === 'me' ? '정답! 상대를 기다려요' : '상대가 맞혔어요'}${e.guard ? ` · ${def === 'me' ? '내' : '상대'} 펫이 ${e.guard}만큼 막았어요` : ''}`);
      lunge(atk);
      if (e.guard && !reduced()) later(() => { const arena = document.getElementById('yb-arena'), at = arena && fxCenter(def, arena); if (at) fxShield(arena, at); }, 240);
      if (e.dmg) strike(atk, def, { dmg: e.dmg, crit: e.fast || e.fever, attacker: P[e.attacker] });
      // V13.105: my combo, the CRITICAL! stamp, a thump by damage and the finishing blow.
      if (atk === 'me') comboUp();
      const lethal = e.dmg && Number(e.hp[e.defender]) <= 0;
      // The K.O. plays right on the blow; the room's 'end' may come a moment later.
      if (lethal) { fxState().lethalAt = Date.now(); later(() => finisher(def), reduced() ? 0 : 200); later(() => knockout(def), reduced() ? 0 : 620); }
      later(() => { if (e.dmg) sfxThump(e.dmg, e.fast); if (e.fast && e.dmg) critStamp(def); }, reduced() ? 0 : 230);
      later(() => { if (e.boost || e.fast || e.spell) flash(e.boost ? 'rgba(255,214,90,.9)' : e.spell ? 'rgba(150,230,210,.75)' : 'rgba(255,236,160,.8)'); if (e.dmg) { hit(def); pop(def, `-${e.dmg}${e.boost ? ' 스킬!' : e.fast ? (reduced() ? ' 크리티컬!' : '') : e.spell ? ' 철자!' : e.fever ? ' 피버!' : ''}`, strong || e.spell ? 'crit' : ''); } if (e.guard) pop(def, e.dmg ? `막기 ${e.guard}` : '다 막았다!', 'info'); refreshHud(); }, reduced() ? 0 : 230);
      // Redraw only my own buttons: the other player's hit must not replace my question.
      if (atk === 'me') drawQuestion();
    }
    refreshHud(); return;
  }
  // V13.72: a full gauge sets off the pet's own skill.
  if (e.type === 'petskill') {
    const p = P[e.player], side = sideOf(e.player), other = side === 'me' ? 'op' : 'me', foeId = v.order.find(id => id !== e.player);
    p.gauge = 0; p.effects = e.effects;
    P[e.player].hp = e.hp[e.player]; P[foeId].hp = e.hp[foeId];
    // V13.115 컷인: the skill's band (element colors, the pet's picture, its name) sweeps in first, then the blow.
    // V13.280 컷인이 스킬 이름을 이미 보여 주면 같은 내용의 알림은 띄우지 않는다. 앞 공격의 피해 숫자는 이름을 가리지 않게 먼저 사라진다.
    let cut = false;
    later(() => {
      sfx('skill', side === 'me' ? 30 : 50);
      flash(side === 'me' ? 'rgba(255,214,90,.8)' : 'rgba(170,160,255,.65)');
      const arena = document.getElementById('yb-arena');
      if (arena && !reduced()) { cut = true; arena.querySelectorAll('.yb-pop').forEach(d => { d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }); }); }
      if (arena && !reduced()) fxSkillCutIn(arena, { side, portrait: petArt(p, { size: 'mini' }), name: esc(e.name), desc: esc(e.desc), petName: esc(whoName(p)), el: skillElement(p), rank: p.monster ? 0 : tierOf(CHARACTERS[petKey(p.pet?.key)]) });
    }, reduced() ? 0 : 380);
    later(() => {
      if (!cut) skillBanner(side, `${side === 'op' && !p.monster ? '상대 ' : ''}${esc(whoName(p))}의 ${esc(e.name)}!`, e.desc);
      if (e.dmg) { strike(side, other, { dmg: e.dmg, skill: true, attacker: p }); hit(other); pop(other, `-${e.dmg} 스킬!`, 'crit'); }
      if (e.dmg) later(() => sfxThump(Math.max(28, e.dmg)), reduced() ? 0 : 180);
      if (e.heal) pop(side, `+${e.heal}`, 'heal');
      skillExtras(side, other, p, e);
      refreshHud();
    }, reduced() ? 0 : 880);
    refreshHud(); return;
  }
  // 초롱's poison bites as a word closes.
  if (e.type === 'poison') {
    const side = sideOf(e.target);
    P[e.target].hp = e.hp;
    P[e.player].effects = { ...(P[e.player].effects || {}), poison: e.left };
    later(() => { const arena = document.getElementById('yb-arena'), at = arena && !reduced() && fxCenter(side, arena); if (at) fxToxic(arena, at); hit(side); pop(side, `-${e.dmg} ${dotName(P[e.player].pet)}`, 'poison'); refreshHud(); }, reduced() ? 0 : 700);
    refreshHud(); return;
  }
  if (e.type === 'end') {
    v.phase = 'finished'; v.result = e.result;
    const loser = e.result.loser ? sideOf(e.result.loser) : null;
    if (loser) document.getElementById('yb-pet-' + loser)?.classList.add('faint');
    // A knock-out (not time running out) gets its own moment before the result.
    const ko = loser && Number(e.result.hp?.[e.result.loser]) <= 0 && e.result.reason === 'end';
    // V13.105 피니셔: slow motion on the last blow, then K.O.; the result waits 0.3 s more
    // than before (2.0 s in all after a K.O.), never longer.
    if (ko && !reduced()) later(() => finisher(loser), 200);
    if (ko) later(() => knockout(loser), reduced() ? 0 : 620);
    cancelAnimationFrame(B.raf);
    const since = Date.now() - (fxState().lethalAt || Date.now());
    later(drawResult, reduced() ? 0 : ko ? Math.max(700, 2000 - since) : 1100);
  }
}

function drawResult() {
  if (B.room?.monster) return drawMonsterResult();
  const v = B.view, r = v.result || {}, m = me(), local = B.local;
  const outcome = !r.winner ? 'draw' : r.winner === v.me ? 'win' : 'lose';
  const practice = !!B.room?.practice, tournament = !practice && /^대회/.test(v.label || '');
  const delta = practice ? `<span id="yb-bot-reward">${botRewardText()}</span>`
    : tournament ? (outcome === 'win' ? '다음 라운드 진출!' : outcome === 'lose' ? '여기까지! 멋진 경기였어요' : '무승부 · 다시 겨뤄요')
    : `${coin()}${outcome === 'win' ? `+${num(r.stake)}` : outcome === 'lose' ? `−${num(r.stake)}` : '±0'}`;
  closeSocket();
  if (!practice) clearLeagueCache();
  if (!B.resultSounded) { B.resultSounded = true; if (outcome !== 'draw') sfx(outcome, outcome === 'win' ? [60, 50, 120] : 0); }
  const missed = r.review?.[v.me] || [];
  const finishedAt = Number(r.finished_at || Date.now());
  const canRematch = !practice && !tournament && r.reason !== 'cancelled' && serverNow() - finishedAt < REMATCH_MS;
  const hpMe = r.hp?.[v.me] ?? m.hp, special = !practice && outcome === 'win' && r.reason === 'end' ? (hpMe === (r.max_hp || 100) ? '퍼펙트 게임!' : hpMe > 0 && hpMe <= (r.max_hp || 100) / 5 ? '기적의 역전승!' : '') : '';
  main(`<section class="yb-card yb-result ${outcome}${practice ? ' practice' : ''}${tournament ? ' tournament' : ''}">
    <span class="yb-result-kind">${practice || tournament ? `${esc(v.label || '')} · ` : ''}${modeName(v.mode)}</span>
    <div class="yb-result-pet">${avatar(m.pet?.key, { form: m.pet?.form ?? 1, expression: outcome === 'win' ? 'win' : outcome === 'lose' ? 'hurt' : 'normal' })}</div>
    <div class="yb-result-badge">${{ win: '승리!', lose: '패배', draw: r.reason === 'cancelled' ? '취소' : '무승부' }[outcome]}</div>
    ${special ? `<div class="yb-result-special">${special}</div>` : ''}
    <p class="yb-result-lead">${esc(REASONS[r.reason]?.(r.loser === v.me) || '')}${r.hp ? ` · 내 HP ${hpMe} · 상대 HP ${r.hp[foe().id] ?? foe().hp}` : ''}</p>
    ${TIEBREAKS[r.tiebreak] ? `<p class="yb-tiebreak-v1382">⚖️ HP 동점 · ${esc(TIEBREAKS[r.tiebreak](r.winner === v.me))}</p>` : ''}
    <div class="yb-result-points ${outcome}">${delta}</div>
    ${practice ? `<button type="button" class="btn primary full" data-yb="bot-again">한 판 더 <small>${esc(BOT_LEVELS[B.practiceSetup?.level]?.name || '')}</small></button>` : ''}
    ${canRematch ? `<button type="button" class="btn primary full yb-rematch" data-yb="rematch">${outcome === 'lose' ? '설욕전 신청' : '한 판 더'} <small>판돈 ${num(r.stake)}코인</small></button><div id="yb-offer"></div>` : ''}
    ${tournament && B.tournament ? `<button type="button" class="btn full" data-action="tournament-bracket" data-tournament="${esc(B.tournament.tid)}">대진표 보기</button>` : ''}
    <div class="btn-row yb-result-actions"><button type="button" class="btn" data-yb="home">홈으로</button><button type="button" class="btn" data-yb="again">로비로</button></div>
  </section>
  ${missed.length ? `<section class="yb-card yb-review"><h2>이번 대결에서 놓친 단어 <small>${missed.length}개</small></h2><ul>${missed.slice(0, 10).map(w => `<li><b>${esc(w.word)}</b><span>${esc(w.meaning)}</span></li>`).join('')}</ul>${missed.length > 10 ? `<p class="yb-note">외 ${missed.length - 10}개</p>` : ''}<button type="button" class="btn primary full" data-yb="review">놓친 단어 연습하기</button></section>` : ''}`);
  if (canRematch) watchOffers(v.id, finishedAt);
  if (practice && r.reason === 'forfeit' && r.loser === v.me && !B.botReward) { B.botReward = { paid: false, reason: 'forfeit' }; document.getElementById('yb-bot-reward').innerHTML = botRewardText(); }
  else if (practice) claimBotReward(outcome, local);
}
// V13.70 the robot match reward: asked once per match, shown on the result card.
function botRewardText() {
  const r = B.botReward;
  if (!r) return '보상 확인 중…';
  if (r.paid) return `${coin()}+${num(r.coins)} · 경험치 +${num(r.xp)}`;
  if (r.reason === 'error' && r.retry) return `보상을 받지 못했어요.${retryButton()}`;
  return { few: `단어를 ${BOT_MIN_RIGHT}개 이상 맞히면 보상을 받아요`, daily: '오늘 연습 보상은 다 받았어요', forfeit: '포기한 경기는 보상이 없어요', unregistered: '보상 등록 없이 한 연습이에요', error: '보상을 확인하지 못했어요' }[r.reason] || '연습 경기 · 보상 없음';
}
async function claimBotReward(outcome, local) {
  const cur = B;
  if (!local || local.claimed) return;
  local.claimed = true;
  local.outcome = outcome;
  cur.claimLocal = local;
  const id = await local.ticket;
  if (!id) return;
  let res;
  try { res = await sendClaim({ kind: 'bot', id, result: outcome, right: local.myRight(), profile: cur.A.data.profile.id, at: Date.now() }); }
  catch (err) {
    // V13.101: not lost — kept on the phone; 다시 받기 (or the next app start) sends it again.
    const retry = isUnclaimed(id);
    if (retry) local.claimed = false;
    res = { paid: false, reason: 'error', retry };
  }
  if (B !== cur) return;
  B.botReward = res;
  if (res.left !== undefined && B.A.data.rewards) B.A.data.rewards.bot = { left: res.left, daily: res.daily };
  if (res.paid && res.stats) Object.assign(B.A.data.stats, res.stats);
  const el = document.getElementById('yb-bot-reward');
  if (el) el.innerHTML = botRewardText();
  if (res.paid) el?.closest('.yb-result-points')?.classList.add('paid');
}

/* ---------- rematch ---------- */
// The room is closed after the match, so the other player's rematch request is read
// from the server every few seconds while the result is on screen.
function watchOffers(battleId, finishedAt) {
  const cur = B;
  clearInterval(cur.offerTimer);
  const poll = async () => {
    if (B !== cur || serverNow() - finishedAt >= REMATCH_MS) { clearInterval(cur.offerTimer); if (B === cur) document.querySelector('.yb-rematch')?.remove(); return; }
    try {
      const { offer } = await api(`/battle/rematch-offer?battle_id=${encodeURIComponent(battleId)}`);
      if (B !== cur || !offer || cur.offer?.code === offer.code) return;
      cur.offer = offer;
      const box = document.getElementById('yb-offer');
      if (box) box.innerHTML = `<div class="yb-offer" role="alert"><b>${esc(offer.host)}의 설욕전 신청!</b><p>판돈 <b>${num(offer.stake)}코인</b>을 걸고 한 번 더 겨뤄요. 지면 ${num(offer.stake)}코인을 잃어요.</p><div class="btn-row"><button type="button" class="btn" data-yb="offer-no">이번엔 쉬기</button><button type="button" class="btn primary" data-yb="offer-yes">수락하기</button></div></div>`;
      document.querySelector('.yb-rematch')?.remove();
      sfx('skill', 60);
    } catch {}
  };
  cur.offerTimer = setInterval(poll, 3000);
  poll();
}
function nextScreen() {
  const { A, exit, history, botLevel } = B;
  clearInterval(B.offerTimer);
  B = { A, exit, stake: 10, ranges: null, joinCode: '', history, tab: 'play', botLevel: botLevel || 'normal' };
}
async function askRematch(button) {
  button.disabled = true;
  try {
    const room = await api('/battle/rematch', { battle_id: B.view.id });
    nextScreen();
    enterRoom({ ...room, host: true });
  } catch (err) {
    toast(err.message);
    // The other player asked first: their request appears here within a moment.
    if (/먼저/.test(err.message)) button.remove(); else button.disabled = false;
  }
}
async function acceptOffer(button) {
  const offer = B.offer; if (!offer) return;
  button.disabled = true;
  try {
    const joined = await api('/battle/join', { code: offer.code, stake: offer.stake });
    nextScreen();
    enterRoom({ ...joined, host: false });
  } catch (err) { toast(err.message); button.disabled = false; }
}
async function declineOffer(button) {
  button.disabled = true;
  try { await api('/battle/rematch/decline', { battle_id: B.view.id }); } catch {}
  clearInterval(B.offerTimer);
  const box = document.getElementById('yb-offer'); if (box) box.innerHTML = '<p class="yb-note">설욕전 신청을 거절했어요.</p>';
}

/* ---------- review the words missed in the match ---------- */
async function reviewWords() {
  const ids = (B.view?.result?.review?.[B.view.me] || []).map(w => w.word_id);
  if (!ids.length) return;
  const A = B.A;
  await leaveScreen();
  try { await startPractice({ wordIds: ids, mode: A.mode || 'write_meaning', runMode: 'practice' }); }
  catch (err) { toast(err.message); }
}

/* ---------- emotes ---------- */
function drawEmotes() {
  const bar = document.getElementById('yb-emotes'); if (!bar) return;
  const live = ['countdown', 'question', 'reveal'].includes(B.view?.phase);
  // V13.217: drawn once, then only switched on and off (it was rebuilt on every word).
  setHtml(bar, `${Object.entries(EMOTES).map(([id, text]) => `<button type="button" class="yb-emote" data-yb="emote" data-emote="${id}" ${live ? '' : 'disabled'}>${esc(text)}</button>`).join('')}<button type="button" class="yb-emote-toggle" data-yb="emotes-toggle" aria-pressed="${!emotesShown()}">${emotesShown() ? '상대 이모트 끄기' : '상대 이모트 켜기'}</button>`);
}
function sendEmote(button) {
  if (Date.now() - (B.emoteAt || 0) < 3000) return;
  B.emoteAt = Date.now();
  send({ type: 'emote', emote: button.dataset.emote });
  document.querySelectorAll('.yb-emote').forEach(b => { b.disabled = true; });
  later(drawEmotes, 3000);
}
function showEmote(e) {
  const side = sideOf(e.player);
  if (side === 'op' && !emotesShown()) return;
  const text = EMOTES[e.emote]; if (!text) return;
  pop(side, text, 'emote');
  if (side === 'op') sfx('emote');
}

/* ---------- leaving ---------- */
function confirmLeave() {
  if (!B.view || B.view.phase === 'finished') return leaveScreen();
  const cur = B;
  // Before the match starts, leaving calls it off without moving any points.
  if (B.view.phase === 'waiting') {
    cur.leaveAsk = confirmBox('<h2>대결을 취소할까요?</h2><p>아직 시작 전이라 코인은 그대로예요.</p>', '기다릴게요', '취소하기', yes => {
      if (!yes || B !== cur) return;
      send({ type: 'leave' });
      later(leaveScreen, 200);
    }, false, '대결 취소 확인');
    return;
  }
  const lossText = B.room?.practice ? '연습 경기라 코인은 그대로예요.' : B.view.stake ? `판돈 ${num(B.view.stake)}코인을 잃어요.` : '대회 경기는 상대가 다음 라운드에 올라가요.';
  // V13.101: the app's dialog (named, Tab stays inside, Escape is 계속할게요, focus goes back), and
  // the spelling keys wait while it is open (hookKeys). It closes by itself when the match ends.
  cur.leaveAsk = confirmBox(`<h2>대결을 포기할까요?</h2><p>지금 나가면 <b>패배</b>로 처리돼요. ${lossText}</p>`, '계속할게요', '포기하기', yes => { if (yes && B === cur) send({ type: 'leave' }); }, true, '대결 포기 확인');
}
function tryExit() {
  if (B?.lost) return leaveScreen(); // 연결이 끊긴 카드에서는 방에 물어볼 수 없으니 바로 나간다
  if (B?.view && B.view.phase !== 'finished' && !B.closing) return confirmLeave();
  leaveScreen();
}
async function leaveScreen() {
  const exit = B?.exit;
  clearInterval(B?.offerTimer);
  closeSocket();
  root().onclick = null; root().oninput = null;
  B = null;
  await exit?.();
}
