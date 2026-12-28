#!/usr/bin/env node
// 섬 대기실 시험용 봇: 가짜 학생 N명이 들어와 조이스틱(lv)을 보낸다.  node scripts/isle-bots.mjs --base http://localhost:8896 --code 1234 --n 30 --sec 40 [--wild 0.2 (바다로 뛰어드는 비율)]
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const WS = String(opt('base', 'http://localhost:8896')).replace(/^http/, 'ws'), code = opt('code'), N = +opt('n', 30), SEC = +opt('sec', 40), WILD = +opt('wild', 0.2);
const FAKE = ['홍길동', '김하나', '이두리', '박세찬', '강바다', '윤나래', '정다솜', '한별이', '오누리', '임초롱', '조은비', '문가람'];
const ANIMALS = ['bear', 'bunny', 'cat', 'penguin', 'chick', 'frog', 'pig', 'panda', 'fox', 'hamster', 'koala', 'tiger'];
const COLORS = ['#ffc6d9', '#ffe08a', '#bfe8c8', '#bfdcff', '#dcc9ff', '#ffffff', '#ffcfa8'];
let sent = 0, closed = 0, errs = 0, isle = 0;
for (let i = 0; i < N; i++) setTimeout(() => {
  const ws = new WebSocket(`${WS}/ws/${code}?role=player`); let ok = false, j = 0;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: FAKE[i % 12] + (i >= 12 ? i : ''), avatar: { v: 2, animal: ANIMALS[i % 12], color: COLORS[i % 7] } }));
  ws.onclose = () => { closed++; };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.isle) { if (!ok) isle++; ok = true; } if (m.isle === false) ok = false; if (m.t === 'error') { errs++; console.log('err', m.msg); } };
  let a = Math.random() * 6.28, on = true, n = 0; const wild = Math.random() < WILD;
  setInterval(() => {
    if (!ok || ws.readyState !== 1) return;
    if (n++ % 8 === 0) { on = Math.random() < .65; a = Math.random() * 6.28; if (Math.random() < .3) j++; }
    if (!wild && on) a += .5; const q = (v) => Math.round(v * 5) * 20;
    ws.send(JSON.stringify({ t: 'lv', x: on ? q(Math.cos(a)) : 0, y: on ? q(Math.sin(a)) : 0, j })); sent++;
  }, 250);
}, i * 120);
setTimeout(() => { console.log(JSON.stringify({ sent, closed, errs, isle })); process.exit(0); }, SEC * 1000);
