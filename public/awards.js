/* 특별상 리본 그림 — 선생님 화면(ceremony.js)과 폰(reveal-wait.js)이 같이 씀. 캔버스 2D 만, 외부 그림 없음.
   AWARDS.ribbon(ctx, x, y, R, icon)  가운데 (x, y), 반지름 R
   AWARDS.of(icon) → { c, d, bg }     리본 색(밝은·진한), 폰 배경 두 색
   어떤 상을 누구에게 줄지는 서버 awards.js 가 정함 (기록 그대로) */
(() => {
  const K = {
    bolt: { c: '#ffb020', d: '#d98a00', bg: ['#ffe08a', '#ffc0a0'] },     // 번개: 빠르기
    ice: { c: '#4fa3ff', d: '#2f7fdb', bg: ['#9fd2ff', '#c9b6ff'] },      // 얼음: 안 걸림
    heart: { c: '#ff6286', d: '#e0416a', bg: ['#ffc2d4', '#d9b8ff'] },    // 하트: 끈기
    star: { c: '#a57bff', d: '#7a4fe0', bg: ['#d6c2ff', '#ffc7e2'] },     // 별: 정확·솜씨
    shield: { c: '#22c39c', d: '#12a07e', bg: ['#a9f0d6', '#a8d8ff'] },   // 방패: 지키기
  };
  const of = (i) => K[i] || K.star;
  function ribbon(g, x, y, R, icon) {
    const { c, d } = of(icon), r = R * .4;
    g.save(); g.translate(x, y); g.shadowColor = 'rgba(30,8,60,.45)'; g.shadowBlur = R * .25; g.shadowOffsetY = R * .1;
    for (const s of [-1, 1]) { g.save(); g.rotate(s * .28); g.fillStyle = d; g.beginPath(); [[-.32, .3], [.32, .3], [.36, 1.75], [0, 1.45], [-.36, 1.75]].forEach(([a, b]) => g.lineTo(a * R, b * R)); g.fill(); g.restore(); }
    g.shadowColor = 'transparent';
    for (let k = 0; k < 2; k++) { const n = 18, q = R * (k ? .86 : 1.06); g.fillStyle = k ? c : d; g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI, z = q * (i % 2 ? .9 : 1); g.lineTo(Math.cos(a) * z, Math.sin(a) * z); } g.fill(); }
    g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(0, 0, R * .62, 0, 7); g.fill();
    g.fillStyle = g.strokeStyle = d; g.lineJoin = g.lineCap = 'round';
    if (icon === 'bolt') { g.lineWidth = R * .07; g.beginPath(); [[.25, -1], [-.6, .15], [-.08, .15], [-.25, 1], [.62, -.2], [.08, -.2]].forEach(([a, b]) => g.lineTo(a * r, b * r)); g.closePath(); g.fill(); g.stroke(); }
    else if (icon === 'ice') { g.lineWidth = R * .1; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(-r * .3, -r * .86); g.lineTo(0, -r * .56); g.lineTo(r * .3, -r * .86); g.stroke(); g.restore(); } }
    else if (icon === 'heart') { g.beginPath(); g.moveTo(0, r * .85); g.bezierCurveTo(-r * 1.5, -r * .1, -r * .8, -r * 1.15, 0, -r * .4); g.bezierCurveTo(r * .8, -r * 1.15, r * 1.5, -r * .1, 0, r * .85); g.fill(); }
    else if (icon === 'shield') { g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .5, -r * .62, r * .86, -r * .66); g.quadraticCurveTo(r * .95, r * .45, 0, r); g.quadraticCurveTo(-r * .95, r * .45, -r * .86, -r * .66); g.quadraticCurveTo(-r * .5, -r * .62, 0, -r); g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = R * .09; g.beginPath(); g.moveTo(-r * .36, 0); g.lineTo(-r * .06, r * .32); g.lineTo(r * .42, -r * .28); g.stroke(); }
    else { g.lineWidth = R * .08; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, z = i % 2 ? r * .48 : r; g.lineTo(Math.cos(a) * z, Math.sin(a) * z); } g.closePath(); g.fill(); g.stroke(); }
    g.restore();
  }
  window.AWARDS = { of, ribbon };
})();
