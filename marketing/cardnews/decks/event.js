// 일정·행사형: 설명회, 대회, 특강 안내. 표지 + 대상 + 내용 + 일정 + 신청 + 마지막.
// 날짜·시간은 확정 후 입력하세요. '○○'는 아직 정해지지 않은 칸이에요.
window.DECK = {
  series: '설명회 안내',
  slides: [
    { type: 'cover', html: `
      <div class="giant">D</div>
      <div class="sticker">초대합니다</div>
      <span class="kicker">예비 고1 학부모님께</span>
      <h1>내신 5등급제,<br>우리 학교는<br><span class="hl">어떻게 다를까요?</span></h1>
      <p class="lead">선부고 · 단원고 · 강서고<br>예비고1 설명회에 오세요.</p>
      <span class="swipe">넘겨서 보기 →</span>` },
    { html: `
      <span class="kicker">01 · 이런 분께</span>
      <h2>이런 고민<br><span class="hl">있으세요?</span></h2>
      <div class="list">
        <div class="li"><span class="n">✓</span><div><b>고1 첫 시험이 걱정돼요</b><span>어떻게 준비해야 할지 막막해요</span></div></div>
        <div class="li"><span class="n">✓</span><div><b>중학교 점수가 통할까요?</b><span>등급은 어떻게 나뉘는지 궁금해요</span></div></div>
        <div class="li"><span class="n">✓</span><div><b>우리 학교 시험 스타일이 궁금해요</b><span>범위와 서술형 비율을 알고 싶어요</span></div></div>
      </div>` },
    { html: `
      <span class="kicker">02 · 설명회 내용</span>
      <h2>설명회에서<br><span class="hl">이 3가지</span>를 알려 드려요</h2>
      <div class="list">
        <div class="li"><span class="n">1</span><div><b>내신 5등급제, 쉽게</b><span>등급이 어떻게 나뉘는지</span></div></div>
        <div class="li"><span class="n">2</span><div><b>우리 학교 시험 경향</b><span>선부고 · 단원고 · 강서고</span></div></div>
        <div class="li"><span class="n">3</span><div><b>겨울방학 공부 순서</b><span>무엇부터 시작할지</span></div></div>
      </div>` },
    { html: `
      <span class="kicker">03 · 일정과 장소</span>
      <h2>일정과 <span class="hl">장소</span></h2>
      <div class="info">
        <div><span class="k">날짜</span><b>12월 19일 (토)<small>확정 후 수정하세요</small></b></div>
        <div><span class="k">시간</span><b>오전 ○○시<small>정해지면 입력하세요</small></b></div>
        <div><span class="k">장소</span><b>썸어스학원<small>선부동 삼희프라자 4층</small></b></div>
        <div><span class="k">대상</span><b>예비고1 학부모님·학생</b></div>
      </div>` },
    { html: `
      <span class="kicker">04 · 신청 방법</span>
      <h2>신청은<br><span class="hl">카카오톡 채널</span>로</h2>
      <div class="list">
        <div class="li"><span class="n">1</span><div><b>카카오톡 채널 추가</b><span>"썸어스학원"을 검색해요</span></div></div>
        <div class="li"><span class="n">2</span><div><b>"설명회 신청" 보내기</b><span>학년과 학교를 알려 주세요</span></div></div>
        <div class="li"><span class="n">3</span><div><b>확정 안내 받기</b><span>시간과 준비물을 안내해요</span></div></div>
      </div>
      <div class="save"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>저장해 두고 날짜 전에 다시 확인하세요</div>` },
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
