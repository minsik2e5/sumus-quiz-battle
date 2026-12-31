import { petKey } from './character.js';

// V13.281 펫이 사는 곳: 홈 펫 카드 · 내 펫 · 펫 도감 자세히 보기에서 펫 뒤에 놓는 배경(/assets/habitat/<곳>.webp, 640×480).
// 지금 보이는 펫의 한 장만 CSS 배경으로 받는다. 표는 docs/pet-habitats.md, 검사는 server/habitat-check.mjs(빠진 펫이 없는지 본다).
export const HABITATS = {
  forest: '숲', field: '들판', beach: '해변', sea: '바닷속', ice: '얼음 나라', sky: '하늘', night: '밤 숲', volcano: '노을 화산',
  nightfield: '밤 들판', nightsea: '달빛 바다', desert: '사막', pumpkin: '호박 마을'
};
const LIVES = {
  forest: 'panda snake fox squirrel deer bear redpanda hedgehog koala parrot frog monkey tiger longtit capybara sloth chameleon hummingbird chinchilla rhinobeetle beetle momonga stego brachio',
  field: 'dog pig cat rabbit duck sheep sapsaree elephant mouse calf pony rooster hamster alpaca guineapig quokka ladybug bee ant butterfly tricera hachiware usagi chiikawa kurimanju horned anoko riceball tissue glue furuhonya',
  beach: 'turtle otter crocodile platypus hippo flamingo rakko shisa kani islandman',
  sea: 'shark octopus axolotl',
  ice: 'penguin arcticfox seal polarbear snowleopard hyeonmu',
  sky: 'cheonma qilin cheongryong hwangryong ptera',
  night: 'owl gumiho baekho',
  volcano: 'dragon phoenix haechi jujak samjogo tyranno',
  nightfield: 'wolf raccoondog firefly',
  nightsea: 'whale siren',
  desert: 'meerkat ankylo',
  pumpkin: 'pumpkincat ghost'
};
export const PET_HABITAT = Object.fromEntries(Object.entries(LIVES).flatMap(([place, keys]) => keys.split(' ').map(key => [key, place])));
// 표에 없는 새 펫은 들판.
export const petHabitat = key => PET_HABITAT[petKey(key)] || 'field';
export const habitatName = key => HABITATS[petHabitat(key)];
export const habitatStyle = key => `--home:url(/assets/habitat/${petHabitat(key)}.webp)`;
