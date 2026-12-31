// 보기 화면 · 영상이 함께 쓰는 것: 자료 읽기, '지금' 쪽 움직임(앱의 CSS를 그대로 옮긴 것)
import { petInfo } from './engine/pet-live.js';
export const ART = new URL('../../public/assets/pets/', import.meta.url).href;
export const LABEL = { idle: '가만히', pet: '쓰다듬기', eat: '밥 먹기', sad: '오래 안 왔을 때', cheer: '정답 폴짝' };
const json = async path => (await fetch(new URL(path, import.meta.url))).json();
let shared, autos = new Map();
export async function load(pet, form, plain = false) {
  shared ||= Promise.all([json('rigs/kinds.json'), json('rigs/rigs.json')]); if (!autos.has(pet)) autos.set(pet, json(`rigs/auto/${pet}.json`));
  const [[kinds, rigs], auto] = await Promise.all([shared, autos.get(pet)]); return petInfo(pet, form, { auto, kinds: plain === 'raw' ? {} : kinds, rigs: plain ? {} : rigs });
}
export const srcOf = (pet, form) => pose => `${ART}${pet}-${form}${pose ? '-' + pose : ''}.webp`;
// 지금 앱: 홈 카드의 숨쉬기 · 폴짝 · 톡 누르기(public/v1362.css)와 그림 바꾸기(character.js showPose)
export const NOW_CSS = `.now img{transform-origin:50% 92%;animation:petBreath 3.4s ease-in-out infinite,petHop 11s ease-in-out 1.5s infinite}.now.poke img{animation:petPoke .7s cubic-bezier(.3,1.4,.5,1)}
@keyframes petBreath{0%,100%{scale:1 1}50%{scale:.985 1.03}}@keyframes petHop{0%,84%,100%{translate:0 0;rotate:0deg}87%{translate:0 2%;rotate:0deg}90%{translate:0 -10%;rotate:-4deg}93%{translate:0 0;rotate:3deg}95%{translate:0 1.5%;rotate:0deg}97%{translate:0 -2%}}
@keyframes petPoke{0%{translate:0 0;scale:1 1;rotate:0deg}18%{translate:0 4%;scale:1.08 .9}45%{translate:0 -16%;scale:.95 1.07;rotate:-6deg}70%{translate:0 0;scale:1.05 .95;rotate:4deg}100%{translate:0 0;scale:1 1;rotate:0deg}}
@media(prefers-reduced-motion:reduce){.now img{animation:none}}`;
export function nowScene(box, info, src, name) {
  const pose = { pet: 'happy', eat: 'eat', sad: 'sad', cheer: 'cheer' }[name], img = box.querySelector('img'); img.src = src(pose && info.has(pose) ? pose : '');
  clearTimeout(box._poke); box.classList.remove('poke'); if (name === 'pet' || name === 'cheer' || name === 'eat') { requestAnimationFrame(() => box.classList.add('poke')); box._poke = setTimeout(() => box.classList.remove('poke'), 720); }
}
