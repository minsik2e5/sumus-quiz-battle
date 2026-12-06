// 체크리스트형: 저장해서 하나씩 지워 가는 카드. 표지 + 체크 4장 + 행동 1장. 주제와 항목만 바꿔 쓰세요.
window.DECK = {
  series: '시험 대비 체크리스트',
  slides: [
    { type: 'cover', html: `
      <div class="giant">14</div>
      <div class="sticker">저장 필수</div>
      <span class="kicker">기말고사 D-14</span>
      <h1>시험 2주 전,<br>영어는 이것부터<br><span class="hl">확인</span>하세요</h1>
      <p class="lead">체크리스트 4장.<br>저장해 두고 하나씩 지워 가세요.</p>
      <span class="swipe">넘겨서 보기 →</span>` },
    { html: `
      <span class="kicker">01 · 범위</span>
      <h2>먼저 <span class="hl">시험 범위</span>부터</h2>
      <div class="chk">
        <div><i></i><p><b>시험 범위 확인</b><span>학교 공지나 시험 안내문에서</span></p></div>
        <div><i></i><p><b>출제 유형 확인</b><span>객관식, 서술형, 듣기 비율</span></p></div>
        <div><i></i><p><b>지난 시험지 한 번 풀기</b><span>우리 학교 스타일에 익숙해져요</span></p></div>
      </div>` },
    { html: `
      <span class="kicker">02 · 교과서</span>
      <h2>본문은 <span class="hl">세 번</span> 돌려요</h2>
      <div class="chk">
        <div><i></i><p><b>소리 내어 읽기</b><span>끊어 읽는 곳을 표시해요</span></p></div>
        <div><i></i><p><b>핵심 표현 정리</b><span>시험에 나올 문장에 형광펜</span></p></div>
        <div><i></i><p><b>빈칸 써 보기</b><span>보지 않고 직접 채워요</span></p></div>
      </div>` },
    { html: `
      <span class="kicker">03 · 단어·문법</span>
      <h2>틀린 것만 <span class="hl">모아요</span></h2>
      <div class="chk">
        <div><i></i><p><b>단어 시험 스스로 보기</b><span>80%를 넘을 때까지 반복</span></p></div>
        <div><i></i><p><b>문법 오답 모으기</b><span>한 곳에 모아서 다시 풀어요</span></p></div>
        <div><i></i><p><b>틀린 문장 다시 쓰기</b><span>고쳐서 직접 써 봐요</span></p></div>
      </div>` },
    { html: `
      <span class="kicker">04 · 서술형</span>
      <h2>서술형은 <span class="hl">직접 써야</span> 늘어요</h2>
      <div class="chk">
        <div><i></i><p><b>철자·시제 확인</b><span>작은 실수가 감점이 돼요</span></p></div>
        <div><i></i><p><b>주어와 동사 맞추기</b><span>쓴 문장을 한 번 더 읽어요</span></p></div>
        <div><i></i><p><b>교과서 문장 영작</b><span>우리말을 보고 영어로 써 봐요</span></p></div>
      </div>` },
    { type: 'end', html: `
      <span class="kicker">안산 선부동 · 썸어스학원</span>
      <h2>우리 학교 시험은<br><span class="hl">분석 1장</span>으로 받으세요</h2>
      <div class="ticket">
        <div class="l"><span class="k">학교별 시험 분석</span><span class="v">선부고 · 단원고<br>강서고</span><span class="d">카카오톡 채널을 추가해 주세요</span></div>
        <div class="r"><div><b>무료</b><span>분석 1장</span></div></div>
      </div>
      <div class="pts">
        <div><b>학교별 반</b><span>우리 학교 시험만</span></div>
        <div><b>밤 10시</b><span>자습까지 관리</span></div>
        <div><b>같은 선생님</b><span>고1부터 쭉</span></div>
      </div>` }
  ]
};
