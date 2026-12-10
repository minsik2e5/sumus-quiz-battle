// 시즌 스킨 (겨울 · 시험 D-day) — 말랑 워드 레이스 공통. DOM/CSS 만 쓴다 (three.js 와 무관).
//   Season.apply({ season: 'off' | 'winter' | 'auto', examDate: 'YYYY-MM-DD' | '' })
//   · 여러 번 불러도 같은 결과(멱등). 방 설정이 없는 화면(첫 화면, /me)에서는 자동으로 { season: 'auto' } 로 켜진다.
//   · auto = 12월 1일 ~ 2월 말 겨울. off = 겨울 끔. 시험 날짜가 있고 0~14일 남았으면 D-day 띠가 뜬다 (겨울 끔과 따로).
//   · 눈은 CSS 애니메이션 조각 최대 40개(약한 기기는 18개), 탭이 숨겨지면 멈춤, 움직임 줄이기 설정이면 안 내린다.
//   · 점검용: 주소에 ?dbg&today=2026-12-30 을 붙이면 오늘 날짜를 바꿔서 볼 수 있다 (?dbg 가 없으면 무시).
// 일반 <script> 로 불러도 되고 (window.Season), 모듈에서도 window.Season?.apply(...) 로 부른다.
(function () {
  'use strict';
  var D = document, R = D.documentElement;
  var STORE = 'wr.season';           // 폰/빔이 마지막으로 받은 시즌 설정 (방이 없는 화면에서 이어 쓰려고)
  var STORE_DAYS = 30;               // 이 기간이 지나면 잊는다
  var MAX_FLAKES = 40, LITE_FLAKES = 18;

  var cur = { season: 'auto', examDate: '' };
  var built = null;                  // { winter: bool, key }
  var fx = null, bar = null, snowOn = false;

  /* ---------- 날짜 ---------- */
  function dbg() { try { return /(^|[?&])dbg(=|&|$)/.test(location.search); } catch (e) { return false; } }
  function dayNum(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
  function parseYmd(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y: y, m: mo, d: d, n: dayNum(y, mo, d) } : null;
  }
  function today() {
    if (dbg()) { try { var t = parseYmd(new URLSearchParams(location.search).get('today')); if (t) return t; } catch (e) { /* */ } }
    var n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), n: dayNum(n.getFullYear(), n.getMonth() + 1, n.getDate()) };
  }
  /** 시험까지 남은 날 (날짜가 없거나 이상하면 null) */
  function daysLeft(examDate) { var e = parseYmd(examDate); return e ? e.n - today().n : null; }
  function isWinterDate() { var m = today().m; return m === 12 || m === 1 || m === 2; }

  // [많이 남은 날, 적게 남은 날, 응원 문구, 좁은 폰에서 쓰는 짧은 문구]
  var CHEERS = [
    [14, 8, '차근차근 가요', '차근차근 가요'],
    [7, 4, '마무리 단계!', '마무리 단계!'],
    [3, 1, '내일을 위해 마지막 점검!', '마지막 점검!'],
    [0, 0, '오늘 해낼 거예요! 파이팅!', '오늘 파이팅!'],
  ];
  /** { n, label, cheer, text } 또는 null — 0 ≤ 남은 날 ≤ 14 일 때만 */
  function exam(examDate) {
    var n = daysLeft(examDate);
    if (n == null || n < 0 || n > 14) return null;
    var cheer = '파이팅!', short = cheer;
    for (var i = 0; i < CHEERS.length; i++) if (n <= CHEERS[i][0] && n >= CHEERS[i][1]) { cheer = CHEERS[i][2]; short = CHEERS[i][3]; break; }
    var label = n === 0 ? 'D-day' : 'D-' + n;
    return { n: n, label: label, cheer: cheer, short: short, text: n === 0 ? label + ' · ' + cheer : '시험까지 ' + label + ' · ' + cheer };
  }

  /* ---------- 설정 정리 ---------- */
  function clean(c) {
    c = c && typeof c === 'object' ? c : {};
    var s = c.season === 'off' || c.season === 'winter' ? c.season : 'auto';
    var e = parseYmd(c.examDate) ? String(c.examDate) : '';
    return { season: s, examDate: e };
  }
  function wantWinter(c) { return c.season === 'winter' || (c.season === 'auto' && isWinterDate()); }

  /* ---------- 저장 (방이 없는 화면에서 이어 쓰기) ---------- */
  function load() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (v && typeof v === 'object' && Date.now() - (+v.at || 0) < STORE_DAYS * 864e5) return clean(v);
    } catch (e) { /* 사생활 모드 */ }
    return null;
  }
  function save(c) {
    try { localStorage.setItem(STORE, JSON.stringify({ season: c.season, examDate: c.examDate, at: Date.now() })); } catch (e) { /* */ }
  }

  /* ---------- 그림 (직접 그린 SVG, 외부 그림 없음) ---------- */
  var SVG_NS = 'http://www.w3.org/2000/svg';
  // 눈 쌓인 땅: 둥실한 하얀 언덕 두 겹
  var GROUND = '<svg viewBox="0 0 1200 64" preserveAspectRatio="none" aria-hidden="true">'
    + '<path d="M0 64V34C90 16 150 40 240 28S400 10 490 30S660 44 750 26S930 8 1020 28S1140 38 1200 22V64Z" fill="#CFE0F5"/>'
    + '<path d="M0 64V44C70 30 140 50 230 40S390 26 480 42S650 54 740 40S920 24 1010 40S1130 50 1200 36V64Z" fill="#fff"/></svg>';
  // 작은 트리: 눈 쌓인 3단 + 별 + 장식 공
  var TREE = '<svg viewBox="0 0 110 150" aria-hidden="true">'
    + '<rect x="49" y="124" width="12" height="20" rx="3" fill="#B98558"/>'
    + '<path d="M55 40 24 86H86Z" fill="#3E9C78"/><path d="M55 62 16 112H94Z" fill="#35906F"/><path d="M55 86 8 138H102Z" fill="#2D8564"/>'
    + '<path d="M55 40 41 60Q55 55 69 60Z" fill="#fff"/><path d="M55 62 36 88Q55 82 74 88Z" fill="#fff" opacity=".95"/><path d="M55 86 28 118Q55 111 82 118Z" fill="#fff" opacity=".95"/>'
    + '<path transform="translate(41 14) scale(1.1)" d="M12 17.75l-6.172 3.245 1.179-6.873-4.993-4.867 6.9-1.002L12 2l3.086 6.253 6.9 1.002-4.993 4.867 1.179 6.873Z" fill="#FFC23C"/>'
    + '<circle cx="40" cy="104" r="5" fill="#FF6286"/><circle cx="70" cy="96" r="5" fill="#4FA3FF"/><circle cx="55" cy="124" r="5" fill="#FFC23C"/><circle cx="28" cy="128" r="4.5" fill="#fff"/><circle cx="84" cy="126" r="4.5" fill="#FF6286"/></svg>';
  // 전구 줄: 반복 무늬 (한 칸 130px). 전구는 두 묶음이 번갈아 깜빡
  function lights() {
    var swag = 'M0 5Q65 34 130 5';
    var pts = [[22, 17], [65, 20], [108, 17]];
    function bulbs(list, colors) {
      return list.map(function (i, k) { var p = pts[i]; return '<g><path d="M' + p[0] + ' ' + (p[1] - 1) + 'v3" stroke="#6B7A8F" stroke-width="2"/><ellipse cx="' + p[0] + '" cy="' + (p[1] + 6) + '" rx="4.5" ry="6" fill="' + colors[k % colors.length] + '"/></g>'; }).join('');
    }
    function pat(id, inner, line) {
      return '<pattern id="' + id + '" width="130" height="40" patternUnits="userSpaceOnUse">' + (line ? '<path d="' + swag + '" fill="none" stroke="#6B7A8F" stroke-width="2"/>' : '') + inner + '</pattern>';
    }
    return '<svg class="sf-lights" width="100%" height="40" aria-hidden="true"><defs>'
      + pat('sfL0', '', true) + pat('sfLa', bulbs([0, 2], ['#FF6286', '#4FA3FF'])) + pat('sfLb', bulbs([1], ['#FFC23C']))
      + '</defs><rect width="100%" height="40" fill="url(#sfL0)"/>'
      + '<rect class="sf-tw a" width="100%" height="40" fill="url(#sfLa)"/><rect class="sf-tw b" width="100%" height="40" fill="url(#sfLb)"/></svg>';
  }

  /* ---------- 겨울 켜기 / 끄기 ---------- */
  function reduced() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function lite() {
    try { return (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2); } catch (e) { return false; }
  }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function buildSnow(box) {
    box.textContent = '';
    if (reduced()) return;
    var n = lite() ? LITE_FLAKES : MAX_FLAKES, frag = D.createDocumentFragment();
    for (var i = 0; i < n; i++) {
      var f = D.createElement('i'), s = rand(3.5, 8.5), d = rand(11, 22);
      f.className = 'sf-flake';
      f.style.cssText = '--x:' + rand(0, 100).toFixed(1) + '%;--s:' + s.toFixed(1) + 'px;--o:' + rand(.55, .95).toFixed(2) + ';--d:' + d.toFixed(1) + 's;--dl:' + (-rand(0, d)).toFixed(1) + 's;--dx:' + rand(-9, 9).toFixed(1) + 'vw';
      frag.appendChild(f);
    }
    box.appendChild(frag);
  }

  function ensureFx() {
    if (fx && fx.isConnected) return fx;
    fx = D.createElement('div');
    fx.id = 'seasonFx';
    fx.setAttribute('aria-hidden', 'true');
    // 빔 화면은 3D 무대(#stageLayer) 위, 화면 UI(#frame) 아래. 다른 화면은 내용 뒤.
    if (D.getElementById('stageLayer')) fx.className = 'on-host';
    fx.innerHTML = '<div class="sf-tint"></div><div class="sf-snow"></div><div class="sf-top">' + lights() + '</div>'
      + '<div class="sf-ground">' + GROUND + '</div><div class="sf-tree">' + TREE + '</div>';
    (D.body || R).appendChild(fx);
    return fx;
  }

  function winterOn() {
    ensureFx();
    R.classList.add('season-winter');
    snowOn = true;
    buildSnow(fx.querySelector('.sf-snow'));
    setPaused(D.hidden);
  }
  function winterOff() {
    R.classList.remove('season-winter');
    snowOn = false;
    if (fx) { fx.remove(); fx = null; }
  }
  function setPaused(p) { if (fx) fx.classList.toggle('paused', !!p); }

  /* ---------- D-day 띠 ---------- */
  function ribbonOn(info) {
    if (!bar || !bar.isConnected) {
      bar = D.createElement('div');
      bar.id = 'seasonDday';
      bar.setAttribute('role', 'status');
      bar.className = D.getElementById('stageLayer') ? 'on-host' : 'on-phone';
      bar.innerHTML = '<span class="sd-t"></span>';
      (D.body || R).appendChild(bar);
    }
    bar.dataset.range = info.n === 0 ? 'day' : info.n <= 3 ? 'near' : info.n <= 7 ? 'mid' : 'far';
    var t = bar.firstChild;
    t.textContent = '';
    function part(cls, text) { var e = D.createElement('span'); e.className = cls; e.textContent = text; return e; }
    if (info.n > 0) t.appendChild(part('sd-pre', '시험까지 '));
    var b = D.createElement('b'); b.textContent = info.label; t.appendChild(b);
    t.appendChild(D.createTextNode(' · '));
    t.appendChild(part('sd-long', info.cheer));
    t.appendChild(part('sd-short', info.short));
    bar.title = info.text;
    R.classList.add('season-dday');
    R.dataset.ddayRange = bar.dataset.range;
  }
  function ribbonOff() {
    if (bar) { bar.remove(); bar = null; }
    R.classList.remove('season-dday');
    delete R.dataset.ddayRange;
  }

  /* ---------- 적용 ---------- */
  function render() {
    var w = wantWinter(cur), info = exam(cur.examDate);
    var key = (w ? 'w' : '-') + '|' + (info ? info.n : '-');
    if (built && built.key === key && (!w || (fx && fx.isConnected)) && (!info || (bar && bar.isConnected))) return;
    var wasW = built && built.w;
    if (w && !wasW) winterOn(); else if (!w && wasW) winterOff(); else if (w && (!fx || !fx.isConnected)) winterOn();
    if (info) ribbonOn(info); else ribbonOff();
    built = { key: key, w: w };
  }

  var api = {
    /** 설정 적용. cfg 에 season/examDate 가 없으면 건드리지 않고 그대로 둔다 (방 설정이 아닌 메시지가 와도 안전). */
    apply: function (cfg, opt) {
      if (cfg && typeof cfg === 'object' && !('season' in cfg) && !('examDate' in cfg)) return api.state();
      var next = clean(cfg), same = next.season === cur.season && next.examDate === cur.examDate;
      cur = next;
      if (!same && !(opt && opt.remember === false)) save(cur);
      if (D.body || D.readyState !== 'loading') render(); else D.addEventListener('DOMContentLoaded', render, { once: true });
      return api.state();
    },
    state: function () { var info = exam(cur.examDate); return { season: cur.season, examDate: cur.examDate, winter: !!(built && built.w), daysLeft: daysLeft(cur.examDate), exam: info ? info.text : '' }; },
    daysLeft: daysLeft,
    exam: exam,
  };
  window.Season = api;

  // 방 설정이 없는 화면은 스스로 시작 (마지막으로 받은 설정 → 없으면 auto). 방 설정이 오면 apply 가 덮어쓴다.
  function boot() { var s = load(); cur = s || { season: 'auto', examDate: '' }; render(); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();

  // 탭이 숨겨지면 눈을 멈추고, 다시 보이면(밤새 켜 둔 화면) 날짜가 바뀌었는지 다시 확인
  D.addEventListener('visibilitychange', function () { setPaused(D.hidden); if (!D.hidden && built) render(); });
  try {
    var mq = matchMedia('(prefers-reduced-motion: reduce)');
    var onMq = function () { if (snowOn && fx) buildSnow(fx.querySelector('.sf-snow')); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  } catch (e) { /* */ }
})();
