#!/usr/bin/env node
// 비공개 지문 묶음(pack) 만들기 — 학평·교과서 지문은 공개 저장소에 올리지 않는다.
// 결과 JSON 은 Cloudflare KV(CONTENT)의 'packs' 키에 넣고, 선생님 로그인한 빔만 /api/teacher/packs 로 받는다.
//
//   node scripts/private/build-pack.mjs <내신교재 data 폴더> <출력.json> [id] [이름] [접두어 LS9]
//   예) node scripts/private/build-pack.mjs ../../sumus-naeshin-books/books/강서고1-공통영어2-기말/data /tmp/packs.json
//
// 입력: data_l{접두어 소문자}.json (문장 en/ko), u_{접두어}_{n}.json (choose, choose_why, choose_order, ox, blank, syn, vocab)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out, packId = 'gangseo-2026-2-final', packName = '강서고 1-2 기말 · 9월 학평', prefix = 'LS9'] = process.argv.slice(2);
if (!dir || !out) { console.error('사용법: build-pack.mjs <data 폴더> <출력.json> [id] [이름] [접두어]'); process.exit(1); }

const sentFile = join(dir, `data_l${prefix.slice(1)}.json`.replace('data_lS', 'data_lS'));
const sentPath = existsSync(join(dir, `data_${prefix[0].toLowerCase()}${prefix.slice(1)}.json`)) ? join(dir, `data_${prefix[0].toLowerCase()}${prefix.slice(1)}.json`) : sentFile;
const S = Object.fromEntries(JSON.parse(readFileSync(sentPath, 'utf8')).sentences.map((s) => [s.id, s]));

let rnd = 7;
const rand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const clean = (t) => String(t).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const PAIR = /\{\{(.+?)\}\}/g;

const parts = [];
const vocab = [];
for (let n = 1; n < 30; n++) {
  const f = join(dir, `u_${prefix}_${n}.json`);
  if (!existsSync(f)) break;
  const u = JSON.parse(readFileSync(f, 'utf8'));
  const label = String(u.label || n);
  const pid = `p${label}`;
  const items = [];
  // 1) 어법 선택: {{정답|오답}} 하나씩 문제로 (나머지 괄호는 정답으로 채움)
  for (const [sid, sent] of Object.entries(u.choose || {})) {
    const pairs = [...sent.matchAll(PAIR)].map((m) => m[1].split('|'));
    const why = (u.choose_why || {})[sid] || [];
    const order = (u.choose_order || {})[sid] || [];
    pairs.forEach(([right, wrong], k) => {
      if (!right || !wrong) return;
      let i = 0;
      const prompt = clean(sent.replace(PAIR, (m, inner) => (i++ === k ? '___' : inner.split('|')[0])));
      const swap = order[k] === 1;
      items.push({
        id: `${pid}-c${sid}-${k}`, type: 'choose', prompt, choices: swap ? [clean(wrong), clean(right)] : [clean(right), clean(wrong)], answer: swap ? 1 : 0,
        explain: clean(why[k] || ''), ko: clean(S[sid]?.ko || ''),
      });
    });
  }
  // 2) 내용 O/X
  (u.ox || []).forEach((o, k) => {
    items.push({ id: `${pid}-ox${k}`, type: 'ox', prompt: clean(o.t), ask: '지문 내용과 맞으면 O', choices: ['O', 'X'], answer: o.a === 'O' ? 0 : 1, explain: clean(o.why || (o.a === 'O' ? '지문 내용과 같아요' : '')) });
  });
  // 3) 어휘 빈칸: 문장에서 {{단어}} 하나를 비우고, 같은 지문의 다른 빈칸 단어 3개를 오답으로
  const blankWords = [...new Set(Object.values(u.blank || {}).flatMap((s) => [...s.matchAll(PAIR)].map((m) => clean(m[1]))))];
  Object.entries(u.blank || {}).forEach(([sid, sent]) => {
    const ws = [...sent.matchAll(PAIR)].map((m) => clean(m[1]));
    if (!ws.length) return;
    // 문장마다 가장 긴(내용어) 빈칸 하나
    const target = ws.slice().sort((a, b) => b.length - a.length)[0];
    const others = shuffle(blankWords.filter((w) => w.toLowerCase() !== target.toLowerCase() && !ws.map((x) => x.toLowerCase()).includes(w.toLowerCase())));
    if (others.length < 3) return;
    let done = false;
    const prompt = clean(sent.replace(PAIR, (m, inner) => { if (!done && clean(inner) === target) { done = true; return '___'; } return inner; }));
    const choices = shuffle([target, ...others.slice(0, 3)]);
    items.push({ id: `${pid}-b${sid}`, type: 'blank', prompt, choices, answer: choices.indexOf(target), explain: `정답: ${target}`, ko: clean(S[sid]?.ko || '') });
  });
  // 4) 동의어
  const syns = (u.syn || []).filter((x) => x.w && x.syn);
  syns.forEach((x, k) => {
    const others = shuffle(syns.filter((y) => y.syn !== x.syn && y.w !== x.syn).map((y) => y.syn));
    if (others.length < 3) return;
    const choices = shuffle([x.syn, ...others.slice(0, 3)]);
    items.push({ id: `${pid}-s${k}`, type: 'concept', prompt: `${clean(x.w)}(${clean(x.ko)})와 뜻이 비슷한 말은?`, choices, answer: choices.indexOf(x.syn), explain: `${x.w} ≈ ${x.syn} (${x.syn_ko || ''})${x.ant ? ` · 반대: ${x.ant}` : ''}` });
  });
  // 어휘 → 단어 교재
  for (const v of u.vocab || []) {
    if (!v.w || !v.ko) continue;
    vocab.push({ n: vocab.length + 1, word: clean(v.w), pos: '', meaning: clean(v.ko), pic: '', unit: `${label}번` });
  }
  parts.push({ id: pid, label, title: clean(u.title_ko || ''), short: `${label}번 ${clean(u.title_ko || '').slice(0, 14)}`, hint: '', items });
}

const pack = {
  id: packId, name: packName, cat: '지문', builtAt: new Date().toISOString(),
  parts,
  books: vocab.length ? [{ id: `${packId}-vocab`, name: `${packName} 어휘`, level: '고1', private: true, words: vocab }] : [],
};
const counts = parts.map((p) => `${p.label}:${p.items.length}`).join(' ');
writeFileSync(out, JSON.stringify([pack]));
console.log(`pack ${packId}: ${parts.length}지문 · 문제 ${parts.reduce((a, p) => a + p.items.length, 0)}개 (${counts}) · 어휘 ${vocab.length}개`);
const byType = {};
for (const p of parts) for (const it of p.items) byType[it.type] = (byType[it.type] || 0) + 1;
console.log('유형별', JSON.stringify(byType));
