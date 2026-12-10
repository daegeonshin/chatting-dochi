// 따님이 정한 선택지 그대로
export const HAIR_STYLES = [
  { id: 'twin', name: '양쪽 땋은 머리' },
  { id: 'long', name: '길게 푼 머리' },
  { id: 'pony', name: '한 개로 묶은 머리' },
  { id: 'bald', name: '대머리' },
  { id: 'short', name: '짧은 머리' },
  { id: 'bob', name: '단발머리' },
  { id: 'bun', name: '똥머리' },
  { id: 'pigtail', name: '양갈래 묶음' },
  { id: 'curly', name: '곱슬머리' },
];
// 옷 모양 (26.11.29). code는 친구에게 보낼 때 쓰는 한 글자
export const OUTFITS = [
  { id: 'dress', code: 'd', name: '원피스' },
  { id: 'pants', code: 'p', name: '티셔츠와 바지' },
  { id: 'skirt', code: 's', name: '블라우스와 치마' },
  { id: 'overall', code: 'o', name: '멜빵바지' },
  { id: 'hoodie', code: 'h', name: '후드티' },
];
// 집 모양 (26.11.29)
export const HOUSE_STYLES = [
  { id: 'basic', code: 'b', name: '기본 집' },
  { id: 'gable', code: 'g', name: '세모 지붕' },
  { id: 'dome', code: 'm', name: '버섯 집' },
  { id: 'castle', code: 'c', name: '성' },
];
export const HAIR_COLORS = [
  { id: 'red', name: '빨강', hex: 0xd9433f },
  { id: 'yellow', name: '노랑', hex: 0xf2c94c },
  { id: 'black', name: '검정', hex: 0x2e2a2b },
  { id: 'brown', name: '갈색', hex: 0x7a4a2a },
  { id: 'gray', name: '회색', hex: 0x9b9b9b },
  { id: 'white', name: '흰색', hex: 0xf4f2ec },
  { id: 'pink', name: '분홍', hex: 0xff8fc0 },
  { id: 'blue', name: '파랑', hex: 0x5a8fe0 },
  { id: 'purple', name: '보라', hex: 0x9a6ad0 },
  { id: 'orange', name: '주황', hex: 0xf08a3a },
  { id: 'mint', name: '민트', hex: 0x6fd6bf },
];
export const EYE_COLORS = [
  { id: 'darkbrown', name: '진갈색', hex: 0x4a2a12 },
  { id: 'lightbrown', name: '연갈색', hex: 0xa8743a },
  { id: 'blue', name: '파랑', hex: 0x3a7bd5 },
  { id: 'green', name: '초록', hex: 0x3aa35a },
  { id: 'purple', name: '보라', hex: 0x8a5ad0 },
  { id: 'gray', name: '회색', hex: 0x7a8088 },
  { id: 'pink', name: '분홍', hex: 0xe86a9a },
  { id: 'black', name: '검정', hex: 0x2a2020 },
];
// 집 색과 옷 색
export const COLORS7 = [
  { id: 'sky', name: '하늘색', hex: 0x8fd3ff },
  { id: 'red', name: '빨간색', hex: 0xff6b6b },
  { id: 'lilac', name: '연보라색', hex: 0xc9a7ff },
  { id: 'yellow', name: '노랑색', hex: 0xffd84d },
  { id: 'green', name: '초록색', hex: 0x6fcf6f },
  { id: 'blue', name: '파란색', hex: 0x4a7dff },
  { id: 'white', name: '하얀색', hex: 0xffffff },
];
// 집 색과 옷 색 (26.11.29 늘림). 앞 7개는 COLORS7 그대로 (열매 색과 같은 이름)
export const PALETTE = [
  ...COLORS7,
  { id: 'pink', name: '분홍색', hex: 0xff9ec8 },
  { id: 'mint', name: '민트색', hex: 0x8fe3c8 },
  { id: 'orange', name: '주황색', hex: 0xffa64d },
  { id: 'peach', name: '살구색', hex: 0xffc8a8 },
  { id: 'coral', name: '산호색', hex: 0xff7f6e },
  { id: 'lime', name: '연두색', hex: 0xc8ec6a },
  { id: 'brown', name: '갈색', hex: 0xb07a50 },
  { id: 'navy', name: '남색', hex: 0x34428a },
  { id: 'gray', name: '회색', hex: 0xb8b8c0 },
  { id: 'black', name: '검정색', hex: 0x3a3a44 },
];
export const paletteHex = id => (PALETTE.find(c => c.id === id) || PALETTE[0]).hex;
// 친구에게 보낼 때 : 색 + '.' + 모양 한 글자 (서버 규칙의 12글자 안)
export const packStyle = (color, list, id) => color + '.' + ((list.find(x => x.id === id) || list[0]).code);
export function unpackStyle(v, list) {
  const [c, k] = String(v || '').split('.');
  return { color: c, style: (list.find(x => x.code === k) || list[0]).id };
}

export const PETS = [
  { id: 'dog', name: '강아지', emo: '🐶', colors: [['black', '검정', 0x2e2a2b], ['white', '하얀색', 0xfaf8f2]], food: '🦴', foodName: '강아지 사료', special: 'run' },
  { id: 'cat', name: '고양이', emo: '🐱', colors: [['yellow', '노란색', 0xf2b84b], ['gray', '회색', 0x9b9b9b], ['white', '흰색', 0xfaf8f2]], food: '🐟', foodName: '생선', special: 'run' },
  { id: 'chick', name: '병아리', emo: '🐥', colors: [['yellow', '노랑색', 0xffe14d], ['white', '흰색', 0xfaf8f2]], food: '🌾', foodName: '모이', special: 'run' },
  { id: 'rabbit', name: '토끼', emo: '🐰', colors: [['white', '흰색', 0xfaf8f2]], food: '🥕', foodName: '당근', special: 'run' },
  { id: 'parrot', name: '앵무새', emo: '🦜', colors: [['green', '초록색', 0x4cc35a], ['rainbow', '빨강 노랑 파랑', 0xe8433f], ['yellow', '노랑색', 0xffd84d], ['white', '흰색', 0xfaf8f2]], food: '🌻', foodName: '해바라기씨', special: 'fly' },
  { id: 'redpanda', name: '레서판다', emo: '🦊', colors: [['orange', '주황색', 0xe0702a], ['apricot', '살구색', 0xf2b48a]], food: '🎋', foodName: '대나무', special: 'climb' },
  { id: 'sloth', name: '나무늘보', emo: '🦥', colors: [['brown', '갈색', 0x9a7a5a]], food: '🍃', foodName: '나뭇잎', special: 'climb' },
  // 26.12.6 따님 : 원숭이, 밥은 바나나 (집꾸미기 🍌 바나나를 먹음)
  { id: 'monkey', name: '원숭이', emo: '🐵', colors: [['brown', '갈색', 0x8a5a3a], ['beige', '베이지색', 0xd8b48a]], food: '🍌', foodName: '바나나', special: 'climb' },
];

export const VEHICLES = [
  // 26.12.10 따님 : 탈것마다 속도 차등 (걷기 5.5 < 스케이트보드 < 자전거 < 자동차 < 비행기)
  { id: 'skate', name: '스케이트보드', emo: '🛹', speed: 9 },
  { id: 'bike', name: '자전거', emo: '🚲', speed: 12 },
  { id: 'car', name: '자동차', emo: '🚗', speed: 15, roadSpeed: 20, seats: 4 },
  { id: 'plane', name: '비행기', emo: '✈️', speed: 26 },
  // 26.12.10 5단계 : 배는 바닷가 선착장에서만 탐 (탈것 메뉴에는 안 나옴)
  { id: 'boat', name: '배', emo: '⛵', speed: 8, hidden: true },
];

// 집 꾸미기 가구
export const FURNITURE = [
  { id: 'chair', name: '의자', emo: '🪑' },
  { id: 'table', name: '탁자', emo: '🟫' },
  { id: 'sofa', name: '소파', emo: '🛋️' },
  { id: 'shelf', name: '책장', emo: '📚' },
  { id: 'plant', name: '화분', emo: '🪴' },
  { id: 'lamp', name: '스탠드', emo: '💡' },
  { id: 'rug', name: '동그란 러그', emo: '⭕' },
  { id: 'bear', name: '곰인형', emo: '🧸' },
  { id: 'wardrobe', name: '옷장', emo: '🚪' },
  { id: 'flower', name: '꽃병', emo: '💐' },
  { id: 'tv', name: 'TV', emo: '📺' },
  { id: 'piano', name: '피아노', emo: '🎹' },
  { id: 'clock', name: '괘종시계', emo: '🕰️' },
  { id: 'cushion', name: '방석', emo: '🟪' },
  { id: 'cake', name: '케이크', emo: '🎂' },
  { id: 'sapling', name: '작은 나무', emo: '🌱' },
  { id: 'pond', name: '연못', emo: '💧' },
  { id: 'banana', name: '바나나 (원숭이 밥)', emo: '🍌' },
  { id: 'storebox', name: '보관 상자', emo: '🗃️' },
  { id: 'tank', name: '수조', emo: '🐠' }, // 26.12.10 5단계 : 잡은 물고기 키우기 // 26.12.10 4차 : 봉지 물건을 넣고 꺼냄
];
export const FURN_COLORS = [0xffb3c8, 0x8fd3ff, 0xc9a7ff, 0xffd84d, 0x8fdc8f, 0xffffff, 0xc89060];

// 하루 리듬 (분)
export const DAY_MIN = 25;
export const NIGHT_MIN = 5;

// 펫 집 (가구) : 어떤 동물의 집인지
export const PET_HOMES = [
  { id: 'cattower', name: '캣타워', emo: '🐱', for: ['cat'] },
  { id: 'birdcage', name: '새장', emo: '🦜', for: ['parrot'] },
  { id: 'grasscage', name: '잔디 케이지', emo: '🐰', for: ['rabbit', 'redpanda'] },
  { id: 'doghouse', name: '개집', emo: '🐶', for: ['dog'] },
  { id: 'slothtree', name: '나무늘보 나무', emo: '🦥', for: ['sloth'] },
  { id: 'monkeytree', name: '원숭이 나무', emo: '🐵', for: ['monkey'] },
  { id: 'chickbox', name: '병아리 상자', emo: '🐥', for: ['chick'] },
  { id: 'nest', name: '둥지', emo: '🪺', for: ['magpie'] },
];
export const homeFor = type => PET_HOMES.find(h => h.for.includes(type));

// 까치 색 (검정 부분 색). 열매 색과 교배 색은 3단계에서 사용
export const MAGPIE_COLORS = {
  black: { name: '검정', hex: 0x1a1a24 }, white: { name: '하양', hex: 0xf4f4f0 },
  green: { name: '초록', hex: 0x3aa35a }, blue: { name: '파랑', hex: 0x3a6bd5 }, pink: { name: '핑크', hex: 0xff7aa8 },
  purple: { name: '보라', hex: 0x8a5ad5 }, yellow: { name: '노랑', hex: 0xf2c94c }, red: { name: '빨강', hex: 0xe8433f },
  lime: { name: '연두', hex: 0x9ad448 }, sky: { name: '하늘', hex: 0x8fd3ff }, lightpink: { name: '연핑크', hex: 0xffc0d8 },
  lavender: { name: '연보라', hex: 0xc9a7ff }, gray: { name: '회색', hex: 0x9b9ba4 }, teal: { name: '청록', hex: 0x2aa8a0 }, mint: { name: '민트', hex: 0x9ff0d0 },
  // 26.12.6 따님 : 노랑 + 하양 = 연노랑, 빨강 + 노랑 = 주황, 주황 + 연노랑 = 베이지
  lightyellow: { name: '연노랑', hex: 0xfff09a }, orange: { name: '주황', hex: 0xff9a3c }, beige: { name: '베이지', hex: 0xe6cfa6 },
};

// 시간 (분)
export const EGG_HATCH_MIN = 10;   // 둥지에 둔 까치 알이 깨기까지
export const MAGPIE_GROW_MIN = 15; // 아기 까치가 어른이 되기까지

// 열매 색 (숲의 열매 나무)
export const BERRY_COLORS = ['green', 'blue', 'white', 'yellow', 'pink', 'purple', 'red'];
export const BERRY_REGROW_MIN = 5;
export const SAPLING_WATER = 3;     // 작은 나무가 자라려면 물 주는 횟수
export const HOME_LAY_MIN = 8;      // 집 까치가 다시 알을 낳기까지

// 까치 교배 색 (따님이 정한 규칙, 정해지지 않은 조합은 엄마 아빠 중 하나)
export function breedColor(a, b) {
  if (a === b) return a;
  const has = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (has('yellow', 'green')) return 'lime';
  if (has('blue', 'white')) return 'sky';
  if (has('pink', 'white')) return 'lightpink';
  if (has('purple', 'white')) return 'lavender';
  if (has('black', 'white')) return 'gray';
  if (has('sky', 'gray')) return 'teal';
  if (has('teal', 'white')) return 'mint';
  if (has('yellow', 'white')) return 'lightyellow';
  if (has('red', 'yellow')) return 'orange';
  if (has('orange', 'lightyellow')) return 'beige';
  return Math.random() < 0.5 ? a : b;
}
