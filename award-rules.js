// 특별상 — 한 판이 끝나면 4등부터의 친구들 가운데 1~3명에게 (선생님 화면 시상식·학생 폰에서 씀)
// - 서버에 실제로 남은 기록(result.ranking 의 숫자)으로만 고른다. 이유 한 줄에는 그 숫자를 그대로 쓰고, 「가장」은 정말 그 판 전체에서 혼자 1등일 때만 붙인다
// - 순위·점수는 건드리지 않는다. 한 사람이 두 개 받지 않고, 그 수업 방에서 이미 받은 사람은 뒤로, 봇은 학생 다음
// - 놀리는 것처럼 들리는 상은 만들지 않는다 (꼴찌상·실수상 없음)
// 규칙 한 줄: key, icon(public/awards.js 의 리본: bolt ice heart star shield), award 상 이름,
//   v(e, res) 클수록 좋은 값 (받을 만한 기록이 없으면 null), why(e, res) 이유, top(e, res) 그 판에서 정말 1등일 때의 이유(없으면 why)
const sec = (ms) => (ms / 1000).toFixed(2) + '초';
const min = (v, m) => (v != null && v >= m ? v : null);
const fast = (ms) => (ms != null && ms > 0 ? -ms : null);
const num = (n) => Math.round(+n || 0).toLocaleString('ko-KR');

const RULES = {
  quiz: [
    { key: 'streak', icon: 'bolt', award: '연속 정답상', v: (e) => min(e.best, 2), why: (e) => `${e.best}문제를 연속으로 맞혔어요`, top: (e) => `가장 길게! ${e.best}문제 연속 정답` },
    { key: 'rare', icon: 'star', award: '반짝 정답상', v: (e) => min(e.rare, 1), why: (e) => (e.rare > 1 ? `어려운 문제를 ${e.rare}번이나 맞혔어요` : '친구들이 헷갈린 문제를 맞혔어요') },
    { key: 'again', icon: 'heart', award: '오뚝이상', v: (e) => min(e.again, 1), why: () => '틀린 다음 문제를 바로 맞혔어요' },
    { key: 'correct', icon: 'shield', award: '집중상', v: (e) => min(e.correct, 1), why: (e) => `${e.correct > 1 ? e.correct : '한 '}문제를 맞혔어요` },
  ],
  mg: [
    { key: 'ice', icon: 'ice', award: '얼음상', v: (e) => (e.backs === 0 && (e.fin || (e.timeout && e.z >= 25)) ? e.z : null), why: () => '한 번도 안 걸렸어요' },
    { key: 'fast', icon: 'bolt', award: '번개상', v: (e) => (e.fin ? fast(e.t) : null), why: (e) => `${(+e.t).toFixed(1)}초 만에 통과했어요` },
    { key: 'again', icon: 'heart', award: '끈기상', v: (e) => min(e.backs, 1), why: (e) => `출발선에서 ${e.backs}번 다시 도전했어요`, top: (e) => `가장 많이! ${e.backs}번 다시 도전했어요` },
    { key: 'far', icon: 'shield', award: '한 걸음상', v: (e) => (!e.fin ? min(e.z, 40) : null), why: (e) => `결승선까지 ${e.z}%나 갔어요` },
  ],
  jr: [
    { key: 'perfect', icon: 'star', award: '딱 맞춤상', v: (e) => min(e.perfect, 1), why: (e) => `PERFECT 점프를 ${e.perfect}번 했어요`, top: (e) => `PERFECT 점프 ${e.perfect}번, 가장 많아요!` },
    { key: 'combo', icon: 'bolt', award: '연속 점프상', v: (e) => min(e.best, 3), why: (e) => `${e.best}번 연속으로 넘었어요`, top: (e) => `가장 길게! ${e.best}번 연속 점프` },
    { key: 'safe', icon: 'ice', award: '안 걸림상', v: (e, r) => (r.mode === 'life' && e.alive && e.hearts >= 3 && e.jumps >= 3 ? e.jumps : null), why: () => '하트 3개를 모두 지켰어요' },
    { key: 'jumps', icon: 'heart', award: '튼튼 다리상', v: (e) => min(e.jumps, 3), why: (e) => `줄을 ${e.jumps}번 넘었어요`, top: (e) => `줄을 ${e.jumps}번, 가장 많이 넘었어요` },
  ],
  bk: [
    { key: 'saves', icon: 'shield', award: '철벽상', v: (e) => min(e.saves, 2), why: (e) => `공을 ${e.saves}번 막았어요`, top: (e) => `공을 ${e.saves}번, 가장 많이 막았어요` },
    { key: 'wow', icon: 'star', award: '와우상', v: (e) => min(e.perfect, 1), why: (e) => `WOW 선방을 ${e.perfect}번 했어요`, top: (e) => `WOW 선방 ${e.perfect}번, 가장 많아요!` },
    { key: 'combo', icon: 'bolt', award: '연속 선방상', v: (e) => min(e.best, 2), why: (e) => `${e.best}번 연속으로 막았어요`, top: (e) => `가장 길게! ${e.best}번 연속 선방` },
    { key: 'long', icon: 'heart', award: '끈기상', v: (e, r) => (r.mode === 'out' && !e.late ? min(e.survived, 15) : null), why: (e) => `${e.survived}초 동안 골문을 지켰어요` },
  ],
  tw: [
    { key: 'perfect', icon: 'star', award: '박자상', on: (r) => r.cfg.mode !== 'quiz', v: (e) => min(e.perfect, 3), why: (e) => `PERFECT를 ${e.perfect}번 맞혔어요`, top: (e) => `PERFECT ${e.perfect}번, 가장 많아요!` },
    { key: 'combo', icon: 'bolt', award: '연속 영차상', on: (r) => r.cfg.mode !== 'quiz', v: (e) => min(e.best, 4), why: (e) => `${e.best}번 연속으로 박자를 맞혔어요`, top: (e) => `가장 길게! ${e.best}번 연속 박자` },
    { key: 'sure', icon: 'shield', award: '정확상', on: (r) => r.cfg.mode !== 'quiz', v: (e) => { const n = e.perfect + e.good + e.miss; return n >= 10 ? min(Math.round((e.perfect + e.good) / n * 100), 70) : null; }, why: (e) => `박자를 ${Math.round((e.perfect + e.good) / (e.perfect + e.good + e.miss) * 100)}% 맞혔어요` },
    { key: 'power', icon: 'heart', award: '영차상', v: (e) => min(e.power, 5), why: (e) => `팀에 힘을 ${e.power}만큼 보탰어요`, top: (e) => `힘 ${e.power}, 가장 많이 보탰어요` },
    { key: 'correct', icon: 'star', award: '정답상', on: (r) => r.cfg.mode === 'quiz', v: (e) => min(e.correct, 2), why: (e) => `${e.correct}문제를 맞혔어요`, top: (e) => `${e.correct}문제, 가장 많이 맞혔어요` },
    { key: 'qcombo', icon: 'bolt', award: '연속 정답상', on: (r) => r.cfg.mode === 'quiz', v: (e) => min(e.best, 2), why: (e) => `${e.best}문제를 연속으로 맞혔어요`, top: (e) => `가장 길게! ${e.best}문제 연속 정답` },
    { key: 'nowrong', icon: 'ice', award: '침착상', on: (r) => r.cfg.mode === 'quiz', v: (e) => (e.wrong === 0 ? min(e.correct, 2) : null), why: () => '한 문제도 안 틀렸어요' },
  ],
  nc: [
    { key: 'brave', icon: 'bolt', award: '배짱상', v: (e) => min(e.wait, 3), why: (e) => `숫자 ${e.wait}까지 기다렸다 눌렀어요`, top: (e) => `가장 큰 숫자! ${e.wait}까지 기다렸어요` },
    { key: 'calm', icon: 'ice', award: '얼음상', v: (e) => (e.crashes === 0 ? min(e.survived, 1) : null), why: () => '아무와도 안 부딪쳤어요' },
    { key: 'safe', icon: 'shield', award: '눈치상', v: (e) => min(e.survived, 1), why: (e) => `${e.survived}판을 무사히 넘겼어요` },
    { key: 'score', icon: 'star', award: '반짝상', v: (e) => min(e.score, 100), why: (e) => `눈치 점수 ${num(e.score)}점을 모았어요`, top: (e) => `눈치 점수 ${num(e.score)}점, 가장 높아요!` },
  ],
  ch: [
    { key: 'fast', icon: 'bolt', award: '번개상', v: (e) => fast(e.best), why: (e) => `${sec(e.best)} 만에 앉았어요`, top: (e) => `가장 빨리! ${sec(e.best)} 만에 앉았어요` },
    { key: 'calm', icon: 'ice', award: '얼음상', v: (e) => (e.earlies === 0 ? min(e.survived, 1) : null), why: () => '음악이 멈출 때까지 꾹 참았어요' },
    { key: 'long', icon: 'shield', award: '끈기상', v: (e) => min(e.survived, 1), why: (e) => `${e.survived}판을 앉아서 버텼어요` },
    { key: 'steady', icon: 'star', award: '한결같음상', v: (e) => (e.survived >= 2 ? fast(e.avg) : null), why: (e) => `앉는 데 평균 ${sec(e.avg)}`, top: (e) => `평균 ${sec(e.avg)}, 가장 빨랐어요` },
  ],
  rx: [
    { key: 'fast', icon: 'bolt', award: '번개상', v: (e) => fast(e.best), why: (e) => `${(e.best / 1000).toFixed(3)}초 만에 눌렀어요`, top: (e) => `가장 빠른 반응! ${(e.best / 1000).toFixed(3)}초` },
    { key: 'calm', icon: 'ice', award: '얼음상', v: (e) => (e.falses === 0 ? min(e.survived, 1) : null), why: () => '신호 전에 한 번도 안 눌렀어요' },
    { key: 'long', icon: 'shield', award: '끈기상', v: (e) => min(e.survived, 1), why: (e) => `${e.survived}판을 이겨 냈어요` },
    { key: 'steady', icon: 'star', award: '한결같음상', v: (e) => (e.survived >= 2 ? fast(e.avg) : null), why: (e) => `평균 ${(e.avg / 1000).toFixed(3)}초로 눌렀어요`, top: (e) => `평균 ${(e.avg / 1000).toFixed(3)}초, 가장 빨랐어요` },
  ],
  ld: [
    { key: 'caps', icon: 'star', award: '탐험상', v: (e) => min(e.caps - e.steals, 2), why: (e) => `빈 땅 ${e.caps - e.steals}칸을 칠했어요`, top: (e) => `빈 땅 ${e.caps - e.steals}칸, 가장 많이 칠했어요` },
    { key: 'steal', icon: 'bolt', award: '번개상', v: (e) => min(e.steals, 1), why: (e) => `상대 땅 ${e.steals}칸을 가져왔어요`, top: (e) => `상대 땅 ${e.steals}칸, 가장 많이 가져왔어요` },
    { key: 'guard', icon: 'shield', award: '지킴이상', v: (e) => min(e.ups, 2), why: (e) => `우리 땅을 ${e.ups}번 튼튼하게 했어요`, top: (e) => `우리 땅을 가장 많이! ${e.ups}번 지켰어요` },
    { key: 'busy', icon: 'heart', award: '부지런상', v: (e) => min(e.taps, 10), why: (e) => `쉬지 않고 ${e.taps}번 눌렀어요`, top: (e) => `가장 부지런히! ${e.taps}번 눌렀어요` },
  ],
  zb: [
    { key: 'bites', icon: 'bolt', award: '좀비왕', v: (e) => min(e.bites, 1), why: (e) => `친구 ${e.bites}명을 잡았어요`, top: (e) => `${e.bites}명, 가장 많이 잡았어요` },
    { key: 'lamps', icon: 'star', award: '등대지기상', v: (e) => min(e.lamps, 1), why: (e) => `등불을 ${e.lamps}개 켰어요`, top: (e) => `등불을 ${e.lamps}개, 가장 많이 켰어요` },
    { key: 'life', icon: 'shield', award: '끈기상', v: (e) => min(e.life, 15), why: (e) => `${e.life}초 동안 안 잡혔어요`, top: (e) => `가장 오래! ${e.life}초 동안 안 잡혔어요` },
    { key: 'rolls', icon: 'heart', award: '구르기상', v: (e) => min(e.rolls, 2), why: (e) => `${e.rolls}번 굴러서 피했어요`, top: (e) => `${e.rolls}번, 가장 많이 굴렀어요` },
  ],
  zt: [
    { key: 'bites', icon: 'bolt', award: '좀비왕', v: (e) => min(e.bites, 1), why: (e) => `친구 ${e.bites}명을 잡았어요`, top: (e) => `${e.bites}명, 가장 많이 잡았어요` },
    { key: 'lamps', icon: 'star', award: '전기기사상', v: (e) => min(e.lamps, 1), why: (e) => `스위치를 ${e.lamps}개 켰어요`, top: (e) => `스위치를 ${e.lamps}개, 가장 많이 켰어요` },
    { key: 'life', icon: 'shield', award: '끈기상', v: (e) => min(e.life, 20), why: (e) => `${e.life}초 동안 안 잡혔어요`, top: (e) => `가장 오래! ${e.life}초 동안 안 잡혔어요` },
    { key: 'cures', icon: 'heart', award: '구조상', v: (e) => min(e.cures, 1), why: (e) => `좀비가 된 친구 ${e.cures}명을 되돌렸어요`, top: (e) => `${e.cures}명, 가장 많이 되돌렸어요` },
    { key: 'nears', icon: 'bolt', award: '아슬아슬상', v: (e) => min(e.nears, 2), why: (e) => `좀비 코앞에서 ${e.nears}번 벗어났어요`, top: (e) => `코앞에서 ${e.nears}번, 가장 많이 벗어났어요` },
    { key: 'rolls', icon: 'heart', award: '구르기상', v: (e) => min(e.rolls, 2), why: (e) => `${e.rolls}번 굴러서 피했어요`, top: (e) => `${e.rolls}번, 가장 많이 굴렀어요` },
  ],
  cr: [
    { key: 'jewels', icon: 'star', award: '보석왕', v: (e) => min(e.jewels, 1), why: (e) => `보석을 ${e.jewels}개 날랐어요`, top: (e) => `보석을 ${e.jewels}개, 가장 많이 날랐어요` },
    { key: 'saves', icon: 'heart', award: '구조대상', v: (e) => min(e.saves, 1), why: (e) => `갇힌 친구 ${e.saves}명을 구했어요`, top: (e) => `${e.saves}명, 가장 많이 구했어요` },
    { key: 'catches', icon: 'shield', award: '명탐정상', v: (e) => min(e.catches, 1), why: (e) => `도둑을 ${e.catches}번 잡았어요`, top: (e) => `${e.catches}번, 가장 많이 잡았어요` },
    { key: 'nears', icon: 'bolt', award: '아슬아슬상', v: (e) => min(e.nears, 2), why: (e) => `경찰 코앞에서 ${e.nears}번 벗어났어요`, top: (e) => `코앞에서 ${e.nears}번, 가장 많이 벗어났어요` },
  ],
  dr: [
    { key: 'fast', icon: 'bolt', award: '번개상', v: (e) => fast(e.fastest), why: (e) => `${(e.fastest / 1000).toFixed(1)}초 만에 맞혔어요`, top: (e) => `가장 빨리! ${(e.fastest / 1000).toFixed(1)}초 만에 정답` },
    { key: 'hits', icon: 'star', award: '탐정상', v: (e) => min(e.hits, 1), why: (e) => `그림을 ${e.hits}번 맞혔어요`, top: (e) => `그림을 ${e.hits}번, 가장 많이 맞혔어요` },
    { key: 'draw', icon: 'heart', award: '화가상', v: (e) => min(e.drawPts, 1), why: (e) => `그림으로 ${e.drawPts}점을 모았어요`, top: (e) => `그림으로 ${e.drawPts}점, 가장 많이 모았어요` },
    { key: 'try', icon: 'shield', award: '도전상', v: (e) => min(e.wrong + e.hits, 3), why: (e) => `답을 ${e.wrong + e.hits}번이나 적어 봤어요` },
  ],
};

// 고르기. got: 그 수업 방에서 상을 받은 횟수 Map(id → 번) — 여기서 늘려 줌
function pickAwards(kind, res, got) {
  const all = (res && res.ranking) || [], pool = all.slice(3), rules = (RULES[kind] || []).filter(r => !r.on || r.on(res));
  if (!pool.length || !rules.length) return [];
  const val = (r, e) => { try { const v = r.v(e, res); return typeof v === 'number' && isFinite(v) ? v : null; } catch (x) { return null; } };
  const n = Math.min(3, pool.length < 2 ? 1 : pool.length < 6 ? 2 : 3), times = (e) => got.get(e.id) || 0, out = [], used = new Set();
  while (out.length < n) {
    let best = null;
    rules.forEach((r, ri) => {
      if (used.has(r.key)) return;
      const l = pool.map((e, i) => ({ e, i, v: val(r, e) })).filter(x => x.v != null && !out.some(o => o.id === x.e.id)).sort((a, b) => !!a.e.bot - !!b.e.bot || b.v - a.v || a.i - b.i);   // 학생 먼저, 봇은 자리가 남을 때만
      if (!l.length) return;
      const team = l.filter(x => !x.e.bot === !l[0].e.bot), vals = all.map(e => val(r, e)).filter(v => v != null), topV = Math.max(...vals), only = vals.filter(v => v === topV).length === 1, cut = team[Math.min(team.length, Math.max(3, Math.ceil(team.length * 0.5))) - 1].v;   // 그 기록에서 위쪽(3명 또는 절반)에 든 사람만, 그 가운데 덜 받은 사람부터
      for (const x of team) {
        if (x.v < cut) continue;
        const c = { r, e: x.e, top: only && x.v === topV, t: times(x.e), key: [x.e.bot ? 1 : 0, times(x.e), x.v === topV ? 0 : 1, team.indexOf(x), ri] };
        if (!best || c.key.reduce((d, k, i) => d || k - best.key[i], 0) < 0) best = c;
      }
    });
    if (!best) break;
    const { r, e, top } = best; used.add(r.key);
    out.push({ id: e.id, name: e.name, color: e.color, av: e.av, bot: !!e.bot, key: r.key, icon: r.icon, award: r.award, why: ((top && r.top) || r.why)(e, res) });
  }
  for (const a of out) got.set(a.id, (got.get(a.id) || 0) + 1);
  return out;
}
module.exports = { RULES, pickAwards };
