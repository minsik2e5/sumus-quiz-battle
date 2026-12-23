// PART 10 그림 맞히기 (서버)
// 차례가 된 학생 폰에만 단어 3개가 가고, 하나를 골라 그림을 그린다 → 획이 실시간으로 선생님 화면과 다른 폰에 그려짐.
// 나머지는 폰으로 정답을 입력. 빨리 맞힐수록 점수가 높고, 그린 사람도 맞힌 사람 수만큼 점수.
// 단어: 기본 한국어/영어 목록 + 선생님이 넣은 단어 ('사과/apple' 처럼 / 로 여러 답 허용).
const makeGame = require('./minigame');

// 기본 단어 묶음: [한국어, 영어] — 초등~중등 수준, 그리기 쉬운 것. 선생님이 묶음(cats)을 골라 쓴다(안 고르면 전부)
const CATS = {
  animal: ['동물', [['고양이', 'cat'], ['강아지', 'dog'], ['물고기', 'fish'], ['새', 'bird'], ['토끼', 'rabbit'], ['거북이', 'turtle'], ['코끼리', 'elephant'], ['기린', 'giraffe'],
    ['뱀', 'snake'], ['돼지', 'pig'], ['곰', 'bear'], ['사자', 'lion'], ['원숭이', 'monkey'], ['오리', 'duck'], ['나비', 'butterfly'], ['거미', 'spider'], ['문어', 'octopus'],
    ['상어', 'shark'], ['고래', 'whale'], ['펭귄', 'penguin'], ['개구리', 'frog'], ['달팽이', 'snail'], ['소', 'cow'], ['말', 'horse'], ['닭', 'chicken'], ['쥐', 'mouse'], ['호랑이', 'tiger'], ['게', 'crab']]],
  school: ['학교 물건', [['책', 'book'], ['연필', 'pencil'], ['가방', 'bag'], ['의자', 'chair'], ['책상', 'desk'], ['지우개', 'eraser'], ['자', 'ruler'], ['가위', 'scissors'], ['풀', 'glue'],
    ['공책', 'notebook'], ['칠판', 'blackboard'], ['시계', 'clock'], ['컴퓨터', 'computer'], ['학교', 'school'], ['필통', 'pencil case'], ['크레용', 'crayon'], ['지도', 'map'], ['종', 'bell'], ['붓', 'brush']]],
  food: ['음식', [['사과', 'apple'], ['바나나', 'banana'], ['피자', 'pizza'], ['케이크', 'cake'], ['아이스크림', 'ice cream'], ['햄버거', 'hamburger'], ['계란', 'egg'], ['당근', 'carrot'],
    ['수박', 'watermelon'], ['포도', 'grape'], ['빵', 'bread'], ['우유', 'milk'], ['치즈', 'cheese'], ['딸기', 'strawberry'], ['밥', 'rice'], ['사탕', 'candy'], ['쿠키', 'cookie'], ['핫도그', 'hot dog'],
    ['국수', 'noodles'], ['레몬', 'lemon'], ['컵', 'cup']]],
  job: ['직업', [['선생님', 'teacher'], ['의사', 'doctor'], ['간호사', 'nurse'], ['경찰관', 'police officer'], ['소방관', 'firefighter'], ['요리사', 'cook'], ['농부', 'farmer'], ['가수', 'singer'],
    ['화가', 'painter'], ['조종사', 'pilot'], ['우주비행사', 'astronaut'], ['어부', 'fisher'], ['운전기사', 'driver'], ['과학자', 'scientist'], ['제빵사', 'baker'], ['우체부', 'mail carrier'], ['치과의사', 'dentist'], ['댄서', 'dancer']]],
  nature: ['날씨·자연', [['해', 'sun'], ['달', 'moon'], ['별', 'star'], ['구름', 'cloud'], ['비', 'rain'], ['눈', 'snow'], ['눈사람', 'snowman'], ['무지개', 'rainbow'], ['나무', 'tree'], ['꽃', 'flower'],
    ['산', 'mountain'], ['섬', 'island'], ['바다', 'sea'], ['바람', 'wind'], ['번개', 'lightning'], ['우산', 'umbrella'], ['강', 'river'], ['불', 'fire'], ['잎', 'leaf'], ['화산', 'volcano'], ['폭풍', 'storm'], ['모래', 'sand']]],
  verb: ['동사(동작)', [['달리다', 'run'], ['점프하다', 'jump'], ['수영하다', 'swim'], ['자다', 'sleep'], ['먹다', 'eat'], ['마시다', 'drink'], ['울다', 'cry'], ['웃다', 'laugh'], ['춤추다', 'dance'],
    ['노래하다', 'sing'], ['읽다', 'read'], ['쓰다', 'write'], ['요리하다', 'cook'], ['날다', 'fly'], ['차다', 'kick'], ['던지다', 'throw'], ['앉다', 'sit'], ['걷다', 'walk'], ['씻다', 'wash'], ['그리다', 'draw'], ['낚시하다', 'fish'], ['밀다', 'push']]],
  thing: ['집·탈것·물건', [['집', 'house'], ['자동차', 'car'], ['버스', 'bus'], ['자전거', 'bike'], ['비행기', 'airplane'], ['배', 'ship'], ['기차', 'train'], ['모자', 'hat'], ['안경', 'glasses'],
    ['신발', 'shoes'], ['침대', 'bed'], ['전화기', 'phone'], ['열쇠', 'key'], ['칼', 'knife'], ['다리', 'bridge'], ['텐트', 'tent'], ['성', 'castle'], ['로켓', 'rocket']]],
  fun: ['놀이·몸·상상', [['공', 'ball'], ['풍선', 'balloon'], ['선물', 'gift'], ['로봇', 'robot'], ['왕관', 'crown'], ['기타', 'guitar'], ['피아노', 'piano'], ['북', 'drum'], ['축구', 'soccer'],
    ['눈(얼굴)', 'eye'], ['손', 'hand'], ['발', 'foot'], ['귀', 'ear'], ['유령', 'ghost'], ['괴물', 'monster'], ['외계인', 'alien']]],
};
const CAT_KEYS = Object.keys(CATS);
const BASE = []; // [한국어, 영어, 묶음]
for (const k of CAT_KEYS) for (const [ko, en] of CATS[k][1]) BASE.push([ko, en, k]);
const cleanCats = (v) => { const a = (Array.isArray(v) ? v : String(v || '').split(',')).filter(k => CAT_KEYS.includes(k)); return a.length === CAT_KEYS.length ? [] : [...new Set(a)]; };

const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/[\s\-_.,!?'"~·]/g, '');
function lev(a, b) { // 편집 거리 (짧은 문자열용)
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function parseWords(text) { // 한 줄(또는 쉼표)에 하나, '사과/apple' 은 첫 단어를 보여 주고 모두 정답
  const out = [], seen = new Set();
  for (const line of String(text || '').split(/[\n,]/)) {
    const alts = line.split('/').map(s => s.trim().slice(0, 16)).filter(Boolean);
    if (!alts.length || seen.has(norm(alts[0]))) continue;
    seen.add(norm(alts[0])); out.push(alts.slice(0, 4));
    if (out.length >= 300) break;
  }
  return out;
}

module.exports = function createDR(ctx) {
  const { rand } = ctx;
  const PICK_MS = 10000, REVEAL_MS = 5500, MAX_PTS = 40000;

  const humans = (r) => [...r.players.values()].filter(p => !p.bot);
  const guessers = (r) => [...r.players.values()].filter(p => p.id !== r.g.drawer && (p.bot || p.connected));

  function pool(r) {
    const mine = r.words || [], lang = r.cfg.lang;
    const cats = r.cfg.cats.length ? r.cfg.cats : CAT_KEYS;
    const base = BASE.filter(w => cats.includes(w[2])).map(([k, e]) => { k = k.replace(/\(.*\)$/, ''); return lang === 'en' ? [e] : lang === 'ko' ? [k] : (Math.random() < 0.5 ? [k] : [e]); });
    if (r.cfg.src === 'mine' && mine.length >= 3) return mine;
    if (r.cfg.src === 'both') return base.concat(mine);
    return base;
  }
  function choices(r) {
    const g = r.g, all = pool(r).filter(w => !g.used.has(norm(w[0])));
    const src = all.length >= 3 ? all : pool(r);
    const out = [];
    while (out.length < 3 && out.length < src.length) { const w = src[Math.floor(Math.random() * src.length)]; if (!out.some(o => o[0] === w[0])) out.push(w); }
    return out;
  }
  function nextDrawer(r) {
    const g = r.g, hs = humans(r).filter(p => p.connected);
    if (!hs.length) return null;
    hs.sort((a, b) => a.drew - b.drew || g.order.indexOf(a.id) - g.order.indexOf(b.id));
    return hs[0];
  }
  function hintOf(r) {
    const g = r.g; if (!g.word) return null;
    const w = g.word[0], chars = [...w];
    return chars.map((c, i) => c === ' ' ? ' ' : g.shown.has(i) ? c : '_');
  }

  function beginTurn(r, now) {
    const g = r.g;
    if (g.turn >= g.turns) return game.finish(r, 'done');
    const d = nextDrawer(r);
    if (!d) return game.finish(r, 'done');
    g.turn++; g.drawer = d.id; d.drew++;
    g.sub = 'pick'; g.subEnd = now + PICK_MS; g.word = null; g.opts = choices(r);
    g.strokes = []; g.npts = 0; g.hits = []; g.shown = new Set(); g.chatN = 0; g.offSince = 0; g.why = '';
    for (const p of r.players.values()) { p.got = false; p.gotMs = 0; p.turnPts = 0; p.bp = null; }
    game.emit(r, 'clear', {});
    game.emitPhase(r); game.emitRoster(r);
    game.toPlayer(d, 'pick', { opts: g.opts.map(w => w[0]), end: g.subEnd });
  }
  function pickWord(r, idx, now) {
    const g = r.g; if (g.sub !== 'pick') return;
    const w = g.opts[clampI(idx, 0, g.opts.length - 1)] || g.opts[0];
    g.word = w; g.used.add(norm(w[0]));
    g.sub = 'draw'; g.drawAt = now; g.subEnd = now + r.cfg.time * 1000;
    const len = [...w[0]].filter(c => c !== ' ').length;
    g.hintAt = len <= 2 ? [0.6] : len <= 4 ? [0.5, 0.75] : [0.4, 0.6, 0.8];
    g.hintAt = g.hintAt.slice(0, Math.max(0, len - 1));
    planBots(r, now);
    game.emitPhase(r);
    const d = r.players.get(g.drawer); game.toPlayer(d, 'word', { word: w[0] });
  }
  const clampI = (v, a, b) => Math.max(a, Math.min(b, v | 0));
  function planBots(r, now) {
    const g = r.g, T = r.cfg.time * 1000, others = pool(r);
    for (const p of r.players.values()) if (p.bot && p.id !== g.drawer) {
      const will = Math.random() < 0.4 + 0.5 * p.skill;
      p.bp = { at: will ? now + T * (0.12 + (1 - p.skill) * 0.55 + Math.random() * 0.25) : Infinity, wrong: [] };
      const n = Math.floor(rand(0, 2.6));
      for (let k = 0; k < n; k++) { const w = others[Math.floor(Math.random() * others.length)][0]; if (norm(w) !== norm(g.word[0])) p.bp.wrong.push([now + T * rand(0.08, 0.7), w]); }
    }
  }
  function reveal(r, now, why) {
    const g = r.g; if (g.sub !== 'draw' && g.sub !== 'pick') return;
    if (!g.word) { g.word = g.opts[0]; g.used.add(norm(g.word[0])); }
    g.sub = 'reveal'; g.subEnd = now + REVEAL_MS; g.why = why;
    const d = r.players.get(g.drawer);
    g.log.push({ turn: g.turn, word: g.word[0], drawer: d ? d.name : '', drawerId: g.drawer, hits: g.hits.length, of: guessers(r).length });
    game.emitPhase(r); game.emitRoster(r);
  }
  function guess(r, p, text, now) {
    const g = r.g;
    if (r.phase !== 'play' || g.sub !== 'draw' || p.id === g.drawer || p.got) return 'no';
    const t = String(text || '').trim().slice(0, 20); const n = norm(t); if (!n) return 'no';
    if (g.word.some(a => norm(a) === n)) {
      const ms = now - g.drawAt, T = r.cfg.time * 1000;
      const pts = 50 + Math.round(50 * Math.max(0, 1 - ms / T));
      p.got = true; p.gotMs = ms; p.hits++; p.score += pts; p.turnPts = pts;
      if (p.fastest == null || ms < p.fastest) p.fastest = ms;
      const d = r.players.get(g.drawer), add = g.hits.length === 0 ? 20 : 8;
      if (d) { const give = Math.min(add, 80 - d.turnPts); if (give > 0) { d.score += give; d.turnPts += give; d.drawPts += give; } }
      g.hits.push(p.id);
      game.emit(r, 'ok', { id: p.id, ms, pts, order: g.hits.length });
      game.toPlayer(p, 'me', { res: 'ok', pts, ms, word: g.word[0] });
      game.emitRoster(r);
      const left = guessers(r).filter(x => !x.got);
      if (!left.length) reveal(r, now, 'all');
      return 'ok';
    }
    p.wrong++;
    if (g.word.some(a => { const b = norm(a); return b.length >= 3 && lev(n, b) === 1; })) { game.toPlayer(p, 'me', { res: 'close', text: t }); return 'close'; }
    game.toPlayer(p, 'me', { res: 'no', text: t });
    if (g.chatN++ < 400) game.emit(r, 'chat', { id: p.id, text: t });
    return 'no';
  }

  const game = makeGame(ctx, {
    kind: 'dr', name: 'PART 10 그림 맞히기', readyMs: 3600, recKey: () => 'dr',
    cfg(c) {
      return { lang: ['ko', 'en', 'mix'].includes(c.lang) ? c.lang : 'mix', src: ['base', 'mine', 'both'].includes(c.src) ? c.src : 'base',
        turns: [3, 5, 8, 12].includes(+c.turns) ? +c.turns : 5, time: [45, 60, 80, 100].includes(+c.time) ? +c.time : 80, cats: cleanCats(c.cats) };
    },
    label: (res) => `${{ ko: '한국어', en: '영어', mix: '한+영' }[res.cfg.lang]} · ${res.turnsDone}턴` + (res.cfg.src !== 'mine' && res.cfg.cats && res.cfg.cats.length ? ' · ' + res.cfg.cats.map(k => CATS[k][0]).join('·') : ''),
    initPlayer(r, p) { Object.assign(p, { score: 0, hits: 0, wrong: 0, fastest: null, drew: 0, drawPts: 0, got: false, gotMs: 0, turnPts: 0, bp: null }); },
    pub: (p) => ({ score: p.score, got: !!p.got, drew: p.drew }),
    canStart(r) {
      if (!humans(r).some(p => p.connected)) return '그림 그릴 학생(봇 말고)이 1명 이상 있어야 해요.';
      if (r.players.size < 2) return '2명 이상 있어야 해요.';
      if (r.cfg.src === 'mine' && (r.words || []).length < 3) return '내 단어가 3개 이상 있어야 해요.';
      return true;
    },
    phaseExtra(r) {
      const g = r.g;
      return { sub: g.sub || null, turn: g.turn || 0, turns: g.turns || r.cfg.turns, drawer: g.drawer || null, subEnd: g.subEnd || 0,
        hint: g.sub === 'draw' ? hintOf(r) : null, wordLen: g.word ? [...g.word[0]].filter(c => c !== ' ').length : 0,
        word: g.sub === 'reveal' ? g.word[0] : null, why: g.why || '', hits: g.hits || [], myWords: (r.words || []).length,
        log: g.log || [], catInfo: r.phase === 'lobby' ? CAT_KEYS.map(k => [k, CATS[k][0], CATS[k][1].length]) : null };
    },
    start(r) {
      const g = r.g; g.turns = r.cfg.turns; g.turn = 0; g.used = new Set(); g.log = [];
      g.order = humans(r).map(p => p.id).sort(() => Math.random() - 0.5);
    },
    play(r, now) { beginTurn(r, now); },
    tick(r, now) {
      const g = r.g; if (r.phase !== 'play') return;
      const d = r.players.get(g.drawer);
      if (g.sub === 'pick' || g.sub === 'draw') { // 그리는 사람이 나가면 6초 기다렸다가 넘김
        if (!d || !d.connected) { if (!g.offSince) g.offSince = now; else if (now - g.offSince > 6000) return reveal(r, now, 'left'); } else g.offSince = 0;
      }
      if (g.sub === 'pick') { if (now >= g.subEnd) pickWord(r, 0, now); return; }
      if (g.sub === 'draw') {
        const T = r.cfg.time * 1000, f = (now - g.drawAt) / T;
        if (g.hintAt.length && f >= g.hintAt[0]) {
          g.hintAt.shift();
          const chars = [...g.word[0]], hid = chars.map((c, i) => i).filter(i => chars[i] !== ' ' && !g.shown.has(i));
          if (hid.length > 1) { g.shown.add(hid[Math.floor(Math.random() * hid.length)]); game.emitPhase(r); }
        }
        for (const p of r.players.values()) if (p.bot && p.bp && !p.got) {
          while (p.bp.wrong.length && now >= p.bp.wrong[0][0]) guess(r, p, p.bp.wrong.shift()[1], now);
          if (r.g.sub !== 'draw') return;
          if (now >= p.bp.at) guess(r, p, g.word[0], now);
          if (r.g.sub !== 'draw') return;
        }
        if (now >= g.subEnd) reveal(r, now, 'time');
        return;
      }
      if (g.sub === 'reveal' && now >= g.subEnd) beginTurn(r, now);
    },
    act: {
      pick(r, p, d, now) { if (r.phase === 'play' && r.g.drawer === p.id) pickWord(r, d.i, now); },
      s(r, p, d) { // 획: {id, c, w, pts:[x,y,...] 0~1000}
        const g = r.g; if (r.phase !== 'play' || g.sub !== 'draw' || g.drawer !== p.id || !Array.isArray(d.pts)) return;
        const id = d.id | 0, pts = d.pts.slice(0, 400).map(v => clampI(v, 0, 1000)); if (pts.length % 2) pts.pop();
        if (!pts.length || g.npts + pts.length > MAX_PTS) return;
        let s = g.strokes.find(x => x.id === id);
        if (!s) { s = { id, c: clampI(d.c, 0, 7), w: clampI(d.w, 0, 2), pts: [] }; g.strokes.push(s); }
        s.pts.push(...pts); g.npts += pts.length;
        game.emit(r, 's', { id, c: s.c, w: s.w, pts });
      },
      undo(r, p) { const g = r.g; if (r.phase !== 'play' || g.drawer !== p.id || !g.strokes.length) return; const s = g.strokes.pop(); g.npts -= s.pts.length; game.emit(r, 'undo', { id: s.id }); },
      clear(r, p) { const g = r.g; if (r.phase !== 'play' || g.drawer !== p.id) return; g.strokes = []; g.npts = 0; game.emit(r, 'clear', {}); },
      g(r, p, d, now) { guess(r, p, d.text, now); },
    },
    host: {
      words(r, d, ack) { r.words = parseWords(d.text); game.emitPhase(r); ack({ ok: true, n: r.words.length }); },
      skip(r, d, ack) { if (r.phase !== 'play') return ack({ ok: false }); const now = Date.now(); if (r.g.sub === 'reveal') beginTurn(r, now); else reveal(r, now, 'skip'); ack({ ok: true }); },
    },
    sendState(r, socket) { if (r.phase === 'play' && r.g.strokes) socket.emit('dr:all', { strokes: r.g.strokes }); },
    sendPlayer(r, p) {
      const g = r.g; if (r.phase !== 'play' || g.drawer !== p.id) return;
      if (g.sub === 'pick') game.toPlayer(p, 'pick', { opts: g.opts.map(w => w[0]), end: g.subEnd });
      if (g.sub === 'draw') game.toPlayer(p, 'word', { word: g.word[0] });
    },
    onLeave(r, p) { if (r.phase === 'play' && r.g.drawer === p.id) reveal(r, Date.now(), 'left'); },
    rank(r) {
      const g = r.g;
      const ranking = [...r.players.values()].sort((a, b) => b.score - a.score || b.hits - a.hits || (a.fastest ?? 1e9) - (b.fastest ?? 1e9))
        .map(p => ({ id: p.id, name: p.name, color: p.color, av: p.av, bot: !!p.bot, score: p.score, hits: p.hits, fastest: p.fastest, drew: p.drew, drawPts: p.drawPts, wrong: p.wrong }));
      return { turnsDone: g.log ? g.log.length : 0, log: g.log || [], ranking };
    },
    rec(res) {
      const rk = res.ranking.filter(e => !e.bot && e.fastest != null); if (!rk.length) return null;
      const b = rk.reduce((a, e) => (e.fastest < a.fastest ? e : a));
      return { key: 'dr', label: 'PART 10 그림 맞히기 · 가장 빨리 맞힌 시간', v: b.fastest, text: (b.fastest / 1000).toFixed(1) + '초', low: true, e: { id: b.id, name: b.name, color: b.color } };
    },
  });
  game.BASE = BASE; game.CATS = CATS; game.parseWords = parseWords; game.norm = norm;
  return game;
};
