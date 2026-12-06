// 뉴스 해설형: 표지 질문 → 사실 → 예시 → 그래서 → 행동. 주제 문구만 바꿔 쓰세요.
window.DECK = {
  series: '예비고1 가이드',
  slides: [
  { type: 'cover', html: `
    <div class="giant">A</div>
    <div class="sticker">저장 필수</div>
    <span class="kicker">예비 고1 학부모님께</span>
    <h1>중학교 A,<br>고등학교에선<br><span class="hl">몇 등급</span>일까요?</h1>
    <p class="lead">지금 고1부터 적용되는<br>내신 5등급제, 6장이면 끝나요.</p>
    <span class="swipe">넘겨서 보기 →</span>` },
  { html: `
    <span class="kicker">01 · 차이</span>
    <h2>중학교는 <span class="hl">점수</span>,<br>고등학교는 <span class="hl">순서</span></h2>
    <div class="compare">
      <div class="cmp a"><span class="k">중학교</span><span class="v">90점↑<br>= A</span><span class="d">반 친구 절반이<br>90점을 넘으면<br>절반이 A</span></div>
      <div class="cmp b"><span class="k">고등학교</span><span class="v">상위 10%<br>= 1등급</span><span class="d">점수가 높아도<br>순서가 밀리면<br>2등급</span></div>
    </div>
    <p class="lead">그래서 중학교 A는 흔하고,<br>고등학교 1등급은 드물어요.</p>` },
  { html: `
    <span class="kicker">02 · 100명이라면</span>
    <h2>1등급은 <span class="hl">딱 10명</span></h2>
    <div class="panel">
      <div class="waffle">${(function () {
        var s = ''; for (var i = 0; i < 100; i++) s += '<i class="' + (i < 10 ? 'g1' : i < 34 ? 'g2' : i < 66 ? 'g3' : i < 90 ? 'g4' : 'g5') + '"></i>'; return s;
      })()}</div>
      <div class="wlegend" style="margin-top:30px">
        <div><i class="g1"></i><b>10명</b>1등급</div>
        <div><i class="g2"></i><b>24명</b>2등급</div>
        <div><i class="g3"></i><b>32명</b>3등급</div>
        <div><i class="g4"></i><b>24명</b>4등급</div>
        <div><i class="g5"></i><b>10명</b>5등급</div>
      </div>
    </div>` },
  { html: `
    <span class="kicker">03 · 예를 들면</span>
    <h2>A 받던 100명 중<br><span class="hl">1등급은 30명</span></h2>
    <div class="funnel">
      <div class="fn a"><span class="k">중학교 A</span><span class="v">100<small>명</small></span><span class="d">300명 중 (예시)</span></div>
      <div class="arrow">→</div>
      <div class="fn b"><span class="k">고1 1등급</span><span class="v">30<small>명</small></span><span class="d">300명의 10%</span></div>
    </div>
    <div class="note">⚠&nbsp; 나머지 70명은 2등급부터 시작해요</div>` },
  { html: `
    <span class="kicker">04 · 그래서</span>
    <h2>고1 첫 시험 전에<br>할 일 <span class="hl">3가지</span></h2>
    <div class="list">
      <div class="li"><span class="n">1</span><div><b>우리 학교 시험부터 알기</b><span>범위 · 출제 경향 · 서술형 비율</span></div></div>
      <div class="li"><span class="n">2</span><div><b>교과서와 외부지문 반복</b><span>고등 시험은 외부지문 비중이 커요</span></div></div>
      <div class="li"><span class="n">3</span><div><b>겨울방학에 1학기 범위 미리</b><span>3월에 시작하면 늦어요</span></div></div>
    </div>
    <div class="save"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>저장해 두고 3월 전에 다시 보세요</div>` },
  { type: 'end', html: `
    <span class="kicker">안산 선부동 · 썸어스학원</span>
    <h2>선부고 · 단원고 · 강서고<br><span class="hl">학교별</span> 예비고1반</h2>
    <div class="ticket">
      <div class="l"><span class="k">예비고1 설명회</span><span class="v">내신 5등급제,<br>우리 학교는?</span><span class="d">신청은 카카오톡 채널로</span></div>
      <div class="r"><div><b>12.19</b><span>토요일</span></div></div>
    </div>
    <div class="pts">
      <div><b>학교별 반</b><span>우리 학교 시험만</span></div>
      <div><b>밤 10시</b><span>자습까지 관리</span></div>
      <div><b>같은 선생님</b><span>고1부터 쭉</span></div>
    </div>` }
  ]
};
