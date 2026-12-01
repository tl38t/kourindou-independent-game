import { ECONOMY, ITEM_DEFINITIONS } from './catalog.js';

export const ORDINARY_VISITORS = [
  {
    species: '人间之里村民', variants: ['村民·农夫', '村民·小摊贩', '村民·老婆婆'],
    sells: ['whiteRice', 'pickledVegetables', 'teaLeaf', 'teaPot', 'teaCup', 'incenseBurner', 'medicinalHerb', 'flowerSeed', 'riceSeed', 'pocketWatch'],
    interests: ['食物', '日用品', '自然素材', '种子'], canSeeYouki: false,
  },
  {
    species: '妖怪猫', variants: ['黑猫妖怪', '三花猫妖怪'],
    sells: ['mushroom', 'medicinalHerb', 'dango', 'oldBook', 'freshFlower', 'flowerSeed'],
    interests: ['食物', '自然素材', '日用品', '书籍'], canSeeYouki: true,
  },
  {
    species: '妖怪狸', variants: ['商贩装扮的狸妖', '旅人装扮的狸妖'],
    sells: ['oldBook', 'oilUmbrella', 'teaPot', 'incenseBurner', 'compass', 'pickledVegetables', 'pocketWatch', 'lantern'],
    interests: ['日用品', '书籍', '外界商品', '食物'], canSeeYouki: true,
  },
  {
    species: '河童', variants: ['河童修理工', '河童小贩'],
    sells: ['ironOre', 'copperOre', 'oldBattery', 'salvagedGear', 'radio', 'camera', 'alarmClock', 'precisionSpring'],
    interests: ['外界商品', '机械零件', '自然素材', '特殊素材'], canSeeYouki: true,
  },
  {
    species: '普通妖精', variants: ['普通妖精·红', '普通妖精·蓝'],
    sells: ['mushroom', 'medicinalHerb', 'flowerSeed', 'riceSeed', 'dango', 'freshFlower'],
    interests: ['食物', '自然素材', '日用品', '种子'], canSeeYouki: true,
  },
  {
    species: '向日葵妖精', variants: ['向日葵妖精·黄', '向日葵妖精·橙'],
    sells: ['freshFlower', 'flowerSeed', 'medicinalHerb', 'teaLeaf', 'riceSeed'],
    interests: ['日用品', '自然素材', '食物', '种子'], canSeeYouki: true,
  },
];

export const SPECIAL_VISITORS = [
  { name: '雾雨魔理沙', species: '魔法使', sells: ['magicCrystal', 'oldBook', 'mushroom', 'youkiCrystal'], interests: ['自然素材', '书籍', '外界商品', '特殊素材'], canSeeYouki: true, lines: { seller: '听说你这里收稀奇玩意儿？我带了点材料来。', buyer: '听说你这儿有稀奇玩意儿，给我看看。' } },
  { name: '博丽灵梦', species: '巫女', sells: ['medicinalHerb', 'oldBook', 'compass', 'lantern'], interests: ['食物', '日用品', '自然素材'], canSeeYouki: false, lines: { seller: '今天顺路过来，把几件闲置物品带来了。', buyer: '今天顺路过来看看有没有合用的东西。' } },
  { name: '上白泽慧音', species: '人间之里教师', sells: ['oldBook', 'whiteRice', 'teaLeaf', 'teaCup'], interests: ['书籍', '日用品', '食物'], canSeeYouki: false, lines: { seller: '我整理出几件闲置物品，想看看店里收不收。', buyer: '我来看看店里有没有书或日用品。' } },
  { name: '爱丽丝·玛格特罗伊德', species: '魔法使', sells: ['wood', 'magicCrystal', 'oldBook', 'precisionSpring'], interests: ['自然素材', '书籍', '外界商品', '机械零件'], canSeeYouki: true, lines: { seller: '这些材料对你或许有用。', buyer: '我想找些适合制作人偶的材料。' } },
  { name: '妖怪之山商人', species: '流动商人', sells: ['ironOre', 'copperOre', 'magicCrystal', 'oldBattery', 'camera', 'youkiCrystal'], interests: ['自然素材', '外界商品', '机械零件', '特殊素材'], canSeeYouki: true, lines: { seller: '山里的货刚到，今天带了几样稀罕货。', buyer: '香霖堂今天有什么值得带回山里的货？' } },
];

const pick = (list, random) => list[Math.floor(random() * list.length)];

function makeVisit(profile, day, serial, random, special = false, signboardNotices = []) {
  const buyNotices = signboardNotices.filter((notice) => notice.action === 'buy');
  const sellNotices = signboardNotices.filter((notice) => notice.action === 'sell');
  const sellerChance = Math.max(0.26, Math.min(0.78, 0.52 + 0.13 * (buyNotices.length - sellNotices.length)));
  const role = random() < sellerChance ? 'seller' : 'buyer';
  const roleNotices = role === 'seller' ? buyNotices : sellNotices;
  const interests = [...profile.interests];
  if (roleNotices.length && random() < 0.7) {
    const displayed = pick(roleNotices, random).category;
    if (!interests.includes(displayed)) interests.unshift(displayed);
  }
  let sellItems = [...profile.sells];
  if (role === 'seller' && buyNotices.length && random() < 0.7) {
    const category = pick(buyNotices, random).category;
    const profileItems = profile.sells.filter((itemId) => ITEM_DEFINITIONS[itemId]?.category === category);
    const categoryItems = profileItems.length
      ? profileItems
      : Object.entries(ITEM_DEFINITIONS)
        .filter(([, definition]) => definition.category === category)
        .map(([itemId]) => itemId);
    if (categoryItems.length) sellItems = categoryItems;
  }
  const budget = 180 + Math.floor(random() * 420);
  return {
    id: `day-${day}-visitor-${serial}`,
    name: profile.name || pick(profile.variants, random),
    species: profile.species,
    role,
    interests,
    sellItems,
    offerItemIds: [],
    offerCursor: 0,
    special,
    canSeeYouki: profile.canSeeYouki,
    line: profile.lines?.[role] || (role === 'seller' ? (profile.line || '我带了些用不上的东西，想问问香霖堂收不收。') : '我想找些用得上的东西，可以看看店里的陈列吗？'),
    budget,
    remainingBudget: budget,
    purchaseLimit: 1 + Math.floor(random() * 3),
    bulkDiscount: role === 'seller'
      ? ECONOMY.bulkBuyDiscount[0] + Math.floor(random() * (ECONOMY.bulkBuyDiscount[1] - ECONOMY.bulkBuyDiscount[0] + 1))
      : 0,
    purchasesMade: 0,
    purchasedDefinitionIds: [],
    acceptsBargain: random() < 0.7,
    offerItemId: null,
  };
}

export function createDailyVisitors({ day, popularity, signboardNotices = [], random = Math.random }) {
  // Temporary pacing values for the playable prototype; balance can be tuned after the loop is tested.
  const count = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
  const specialCount = Math.min(count, SPECIAL_VISITORS.length,
    Math.max(1, 1 + Math.floor(Math.max(0, popularity) / 12)));
  const specials = [];
  const specialStart = Math.max(0, day - 1);
  for (let index = 0; index < specialCount; index += 1) {
    const profile = SPECIAL_VISITORS[(specialStart + index) % SPECIAL_VISITORS.length];
    specials.push(makeVisit(profile, day, index + 1, random, true, signboardNotices));
  }

  const guests = [...specials];
  for (let serial = specialCount + 1; serial <= count; serial += 1) {
    const isOpeningFairy = day === 1 && serial === specialCount + 1;
    const profile = isOpeningFairy
      ? ORDINARY_VISITORS.find((visitor) => visitor.species === '普通妖精')
      : pick(ORDINARY_VISITORS, random);
    const guest = makeVisit(profile, day, serial, random, false, signboardNotices);
    if (isOpeningFairy) guest.name = '普通妖精·红';
    guests.push(guest);
  }

  // Put ordinary foot traffic before the guaranteed named visitor, so the special arrival feels like a daily event.
  const ordinary = guests.filter((guest) => !guest.special);
  const named = guests.filter((guest) => guest.special);
  return [...ordinary, ...named];
}
