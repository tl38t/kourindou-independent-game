import { ECONOMY, INITIAL_DISPLAY_STOCK, INITIAL_STOCK, ITEM_DEFINITIONS } from './catalog.js';

export const ORDINARY_VISITORS = [
  {
    species: '人间之里村民', variants: ['村民·农夫', '村民·小摊贩', '村民·老婆婆'],
    sells: ['whiteRice', 'pickledVegetables', 'teaLeaf', 'teaPot', 'teaCup', 'incenseBurner', 'medicinalHerb', 'flowerSeed', 'riceSeed', 'pocketWatch'],
    featuredSellItems: ['whiteRice', 'pickledVegetables', 'teaLeaf', 'medicinalHerb', 'flowerSeed', 'riceSeed'],
    interests: ['食物', '日用品', '种子'], canSeeYouki: false,
  },
  {
    species: '妖怪猫', variants: ['黑猫妖怪', '三花猫妖怪'],
    sells: ['mushroom', 'medicinalHerb', 'dango', 'oldBook', 'freshFlower', 'flowerSeed'],
    featuredSellItems: ['mushroom', 'medicinalHerb', 'dango', 'freshFlower'],
    interests: ['食物', '自然素材'], canSeeYouki: true,
  },
  {
    species: '妖怪狸', variants: ['商贩装扮的狸妖', '旅人装扮的狸妖'],
    sells: ['oldBook', 'oilUmbrella', 'teaPot', 'incenseBurner', 'compass', 'pickledVegetables', 'pocketWatch', 'lantern'],
    featuredSellItems: ['oldBook', 'oilUmbrella', 'teaPot', 'compass', 'pickledVegetables', 'lantern'],
    interests: ['日用品', '书籍', '外界商品'], canSeeYouki: true,
  },
  {
    species: '河童', variants: ['河童修理工', '河童小贩'],
    sells: ['ironOre', 'copperOre', 'oldBattery', 'salvagedGear', 'radio', 'camera', 'alarmClock', 'precisionSpring', 'gearMold', 'precisionSpringMold'],
    featuredSellItems: ['ironOre', 'copperOre', 'oldBattery', 'salvagedGear', 'gearMold', 'precisionSpringMold'],
    interests: ['外界商品', '机械零件', '自然素材'], canSeeYouki: true,
  },
  {
    species: '普通妖精', variants: ['普通妖精·红', '普通妖精·蓝'],
    sells: ['mushroom', 'medicinalHerb', 'flowerSeed', 'riceSeed', 'dango', 'freshFlower'],
    featuredSellItems: ['mushroom', 'medicinalHerb', 'flowerSeed', 'riceSeed', 'dango', 'freshFlower'],
    interests: ['食物', '自然素材', '种子'], canSeeYouki: true,
  },
  {
    species: '向日葵妖精', variants: ['向日葵妖精·黄', '向日葵妖精·橙'],
    sells: ['freshFlower', 'flowerSeed', 'medicinalHerb', 'teaLeaf', 'riceSeed'],
    featuredSellItems: ['freshFlower', 'flowerSeed', 'medicinalHerb', 'teaLeaf', 'riceSeed'],
    interests: ['自然素材', '种子', '日用品'], canSeeYouki: true,
  },
];

export const SPECIAL_VISITORS = [
  { name: '雾雨魔理沙', species: '魔法使', sells: ['magicCrystal', 'oldBook', 'mushroom', 'medicinalHerb', 'wood', 'freshFlower', 'flowerSeed', 'youkiCrystal'], featuredSellItems: ['oldBook', 'mushroom', 'medicinalHerb', 'flowerSeed'], interests: ['自然素材', '书籍', '特殊素材'], purchaseStyle: 'selective', canSeeYouki: true, lines: { seller: '听说你这里收稀奇玩意儿？我带了点材料来。', buyer: '听说你这儿有稀奇玩意儿，给我看看。' } },
  { name: '博丽灵梦', species: '巫女', sells: ['medicinalHerb', 'oldBook', 'compass', 'lantern'], featuredSellItems: ['medicinalHerb', 'lantern'], interests: ['食物', '日用品', '自然素材'], purchaseStyle: 'selective', canSeeYouki: false, lines: { seller: '今天顺路过来，把几件闲置物品带来了。', buyer: '今天顺路过来看看有没有合用的东西。' } },
  { name: '上白泽慧音', species: '人间之里教师', sells: ['oldBook', 'whiteRice', 'teaLeaf', 'teaCup'], featuredSellItems: ['oldBook', 'whiteRice', 'teaLeaf', 'teaCup'], interests: ['书籍', '日用品', '食物'], purchaseStyle: 'selective', canSeeYouki: false, lines: { seller: '我整理出几件闲置物品，想看看店里收不收。', buyer: '我来看看店里有没有书或日用品。' } },
  { name: '爱丽丝·玛格特罗伊德', species: '魔法使', sells: ['wood', 'magicCrystal', 'oldBook', 'precisionSpring'], featuredSellItems: ['wood', 'oldBook'], interests: ['自然素材', '书籍', '机械零件'], purchaseStyle: 'selective', canSeeYouki: true, lines: { seller: '这些材料对你或许有用。', buyer: '我想找些适合制作人偶的材料。' } },
  { name: '妖怪之山商人', species: '流动商人', sells: ['ironOre', 'copperOre', 'magicCrystal', 'oldBattery', 'camera', 'youkiCrystal'], featuredSellItems: ['ironOre', 'copperOre', 'oldBattery'], supplyStyle: 'wholesale', purchaseStyle: 'wholesale', interests: ['自然素材', '外界商品', '机械零件', '特殊素材'], canSeeYouki: true, lines: { seller: '山里的货刚到，今天带了几样稀罕货。', buyer: '香霖堂今天有什么值得带回山里的货？' } },
];

const pick = (list, random) => list[Math.floor(random() * list.length)];

function dayOneMarisaBudget() {
  const startingDailyGoods = [...INITIAL_STOCK, ...INITIAL_DISPLAY_STOCK]
    .map((entry) => entry.id)
    .filter((itemId) => ITEM_DEFINITIONS[itemId]?.category === '日用品');
  const twoMostValuable = startingDailyGoods
    .map((itemId) => ITEM_DEFINITIONS[itemId].baseValue)
    .sort((left, right) => right - left)
    .slice(0, 2);
  return twoMostValuable.reduce((sum, baseValue) => sum + Math.round(baseValue * ECONOMY.retailRate), 0);
}

const RARE_SELL_ITEM_IDS = new Set([
  'pocketWatch', 'camera', 'radio', 'magicCrystal', 'precisionSpring', 'youkiCrystal',
  'gearMold', 'precisionSpringMold',
]);
const DAILY_USE_ITEM_IDS = Object.values(ITEM_DEFINITIONS)
  .filter((definition) => definition.category === '日用品')
  .map((definition) => definition.definitionId);
const MAX_SELLER_ITEM_TYPES = 3;
const MAX_WHOLESALE_ITEM_TYPES = 4;

function sellerItemTier(itemId) {
  const definition = ITEM_DEFINITIONS[itemId];
  if (!definition) return 'regular';
  if (RARE_SELL_ITEM_IDS.has(itemId) || definition.baseValue >= 260) return 'rare';
  if (definition.baseValue <= 100) return 'common';
  return 'regular';
}

function weightedPickItem(items, visitor, random) {
  const featured = visitor.featuredSellItems?.filter((itemId) => items.includes(itemId)) || [];
  const candidates = featured.length ? featured : items;
  const weights = candidates.map((itemId) => {
    const tierWeight = { common: 5, regular: 3, rare: 1 }[sellerItemTier(itemId)];
    const focusWeight = visitor.sellFocusCategory
      && ITEM_DEFINITIONS[itemId]?.category === visitor.sellFocusCategory ? 1.8 : 1;
    return tierWeight * focusWeight;
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let ticket = random() * totalWeight;
  for (let index = 0; index < candidates.length; index += 1) {
    ticket -= weights[index];
    if (ticket < 0) return candidates[index];
  }
  return candidates[candidates.length - 1];
}

function quantityForSellerItem(itemId, random, wholesale, featured = false) {
  const tier = sellerItemTier(itemId);
  if (tier === 'rare') return 1;
  if (wholesale && tier === 'common') {
    return featured ? 2 + Math.floor(random() * 3) : 1 + Math.floor(random() * 3);
  }
  if (wholesale && tier === 'regular') return featured && random() < 0.5 ? 2 : 1;
  if (tier === 'common') {
    if (featured) return 1 + (random() < 0.4 ? 1 : 0) + (random() < 0.12 ? 1 : 0);
    return 1 + (random() < 0.4 ? 1 : 0) + (random() < 0.1 ? 1 : 0);
  }
  return featured && random() < 0.2 ? 2 : 1;
}

export function createSellerManifest(visitor, random = Math.random) {
  const candidates = [...new Set((visitor.sellItems || []).filter((itemId) => ITEM_DEFINITIONS[itemId]))];
  if (!candidates.length) return [];

  const wholesale = visitor.supplyStyle === 'wholesale';
  const maxTypes = wholesale ? MAX_WHOLESALE_ITEM_TYPES : MAX_SELLER_ITEM_TYPES;
  const featuredItem = weightedPickItem(candidates, visitor, random);
  const selected = [{ itemId: featuredItem, featured: true }];
  const remaining = candidates.filter((itemId) => itemId !== featuredItem);
  for (let index = remaining.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [remaining[index], remaining[swapIndex]] = [remaining[swapIndex], remaining[index]];
  }

  for (const itemId of remaining) {
    if (selected.length >= maxTypes) break;
    const tier = sellerItemTier(itemId);
    const baseChance = tier === 'common' ? (wholesale ? 0.6 : 0.45)
      : tier === 'regular' ? (wholesale ? 0.35 : 0.16)
        : (wholesale ? 0.1 : 0.05);
    const focusMultiplier = visitor.sellFocusCategory
      && ITEM_DEFINITIONS[itemId]?.category === visitor.sellFocusCategory ? 1.7 : 1;
    if (random() < baseChance * focusMultiplier) selected.push({ itemId, featured: false });
  }

  return selected.flatMap(({ itemId, featured: isFeatured }) => Array.from(
    { length: quantityForSellerItem(itemId, random, wholesale, isFeatured) },
    () => itemId,
  ));
}

function makeVisit(profile, day, serial, random, special = false, signboardNotices = [], forcedRole = null) {
  const buyNotices = signboardNotices.filter((notice) => notice.action === 'buy');
  const sellNotices = signboardNotices.filter((notice) => notice.action === 'sell');
  const sellerChance = Math.max(0.26, Math.min(0.78, 0.52 + 0.13 * (buyNotices.length - sellNotices.length)));
  const role = forcedRole || (random() < sellerChance ? 'seller' : 'buyer');
  const visitorName = profile.name || pick(profile.variants, random);
  const roleNotices = role === 'seller' ? buyNotices : sellNotices;
  const interests = [...profile.interests];
  if (roleNotices.length && random() < 0.7) {
    const displayed = pick(roleNotices, random).category;
    if (!interests.includes(displayed)) interests.unshift(displayed);
  }
  let sellItems = [...profile.sells];
  let sellFocusCategory = null;
  const bonusOfferItemIds = role === 'seller'
    && visitorName === '村民·农夫'
    && day >= 14
    && random() < 0.2
    ? ['inkGrassSeed']
    : [];
  if (role === 'seller' && buyNotices.length && random() < 0.7) {
    const category = pick(buyNotices, random).category;
    const profileItems = profile.sells.filter((itemId) => ITEM_DEFINITIONS[itemId]?.category === category);
    if (profileItems.length) sellFocusCategory = category;
  }
  const budget = 180 + Math.floor(random() * 420);
  const purchaseLimit = profile.purchaseStyle === 'wholesale'
    ? 4 + Math.floor(random() * 3)
    : profile.purchaseStyle === 'selective'
      ? 1 + Math.floor(random() * 3)
      : 2 + Math.floor(random() * 3);
  return {
    id: `day-${day}-visitor-${serial}`,
    name: visitorName,
    species: profile.species,
    role,
    interests,
    sellItems,
    bonusOfferItemIds,
    featuredSellItems: [...(profile.featuredSellItems || [])],
    sellFocusCategory,
    supplyStyle: profile.supplyStyle || 'ordinary',
    offerItemIds: [],
    offerCursor: 0,
    special,
    canSeeYouki: profile.canSeeYouki,
    line: profile.lines?.[role] || (role === 'seller' ? (profile.line || '我带了些用不上的东西，想问问香霖堂收不收。') : '我想找些用得上的东西，可以看看店里的陈列吗？'),
    budget,
    remainingBudget: budget,
    purchaseLimit,
    bulkDiscount: role === 'seller'
      ? ECONOMY.bulkBuyDiscount[0] + Math.floor(random() * (ECONOMY.bulkBuyDiscount[1] - ECONOMY.bulkBuyDiscount[0] + 1))
      : 0,
    purchasesMade: 0,
    purchasedDefinitionIds: [],
    offerItemId: null,
  };
}

function makeReimuTalismanVisit(day, serial, random) {
  const profile = SPECIAL_VISITORS.find((visitor) => visitor.name === '博丽灵梦');
  const guest = makeVisit(profile, day, serial, random, true, [], 'buyer');
  guest.id = `day-${day}-reimu-talisman-request`;
  guest.eventType = 'reimu-talisman-request';
  guest.tutorialId = 'reimu-talisman-delivery';
  guest.interests = ['灵札'];
  guest.budget = Math.ceil(ITEM_DEFINITIONS.talisman.baseValue * ECONOMY.retailRate);
  guest.remainingBudget = guest.budget;
  guest.purchaseLimit = 1;
  guest.line = '我来收一枚灵札。做好了的话，就卖给我吧。';
  return guest;
}

function createRegularVisitors({ day, popularity, signboardNotices, random, reservedSlots = 0, excludedSpecialNames = [] }) {
  const totalCount = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
  const count = Math.max(0, totalCount - reservedSlots);
  const specialPool = SPECIAL_VISITORS.filter((visitor) => !excludedSpecialNames.includes(visitor.name));
  const specialCount = Math.min(count, specialPool.length,
    Math.max(1, 1 + Math.floor(Math.max(0, popularity) / 12)));
  const specials = [];
  const specialStart = Math.max(0, day - 1);
  for (let index = 0; index < specialCount; index += 1) {
    const profile = specialPool[(specialStart + index) % specialPool.length];
    specials.push(makeVisit(profile, day, index + 1, random, true, signboardNotices));
  }

  const ordinary = Array.from({ length: count - specialCount }, (_, index) => {
    const profile = pick(ORDINARY_VISITORS, random);
    return makeVisit(profile, day, index + specialCount + 1, random, false, signboardNotices);
  });
  return [...ordinary, ...specials];
}

function makeKeineRepairVisit(day, serial, repairCommission, random) {
  const profile = SPECIAL_VISITORS.find((visitor) => visitor.name === '上白泽慧音');
  const repairStage = repairCommission?.status === 'ready' ? 'return'
    : repairCommission ? 'followup' : 'request';
  const guest = makeVisit(profile, day, serial, random, true, [], 'repair');
  guest.id = `day-${day}-keine-clock-${repairStage}`;
  guest.eventType = 'repair-commission';
  guest.repairStage = repairStage;
  guest.interests = [];
  guest.line = repairStage === 'request'
    ? '寺子屋的机械闹钟坏了，能请你修好吗？这件闹钟只委托修理，不出售。'
    : repairStage === 'return'
      ? '寺子屋的机械闹钟修好了吗？我来取回去。'
      : '寺子屋的机械闹钟还在修理中吗？我明天再来取。';
  return guest;
}

function makeDayThreePeddlerVisit(day, serial, random) {
  const itemId = pick(DAILY_USE_ITEM_IDS, random);
  const profile = {
    name: '人间之里小贩',
    species: '人间之里村民',
    sells: [itemId],
    featuredSellItems: [itemId],
    interests: ['日用品'],
    canSeeYouki: false,
    lines: { seller: '我从市集带来一件日用品，按普通货价卖给你。' },
  };
  const guest = makeVisit(profile, day, serial, random, false, [], 'seller');
  guest.id = 'day-3-village-peddler-youki-sample';
  guest.eventType = 'youki-extraction-tutorial-sample';
  guest.tutorialId = 'day-three-youki-extraction';
  guest.fixedOfferItemIds = [itemId];
  guest.tutorialYoukiItemId = itemId;
  guest.tutorialYoukiLevel = 1;
  guest.line = '我从市集带来一件日用品，按普通货价卖给你。';
  return guest;
}

function makeAkyuuVisit(day, serial, random) {
  const profile = {
    name: '稗田阿求',
    species: '人间之里记录者',
    sells: [],
    featuredSellItems: [],
    interests: ['日用品'],
    purchaseStyle: 'selective',
    canSeeYouki: false,
    lines: { buyer: '我来看看香霖堂最近的日用品。等店铺经营稳定些，我再和你谈经营服务的事。' },
  };
  const guest = makeVisit(profile, day, serial, random, true, [], 'buyer');
  guest.id = 'day-3-akyuu-final-visit';
  guest.eventType = 'business-service-introduction';
  guest.tutorialId = 'day-three-akyuu-introduction';
  guest.interests = ['日用品'];
  guest.budget = 240;
  guest.remainingBudget = guest.budget;
  guest.purchaseLimit = 1;
  guest.line = profile.lines.buyer;
  return guest;
}

function makeKogasaUmbrellaVisit(day, serial, random) {
  const profile = {
    name: pick(['村民·小摊贩', '村民·农夫', '村民·老婆婆'], random),
    species: '人间之里村民',
    sells: ['oilUmbrella'],
    featuredSellItems: ['oilUmbrella'],
    interests: ['日用品'],
    canSeeYouki: false,
    lines: { seller: '我带来一把有点古怪的旧油纸伞，按普通日用品的价钱卖给你。' },
  };
  const guest = makeVisit(profile, day, serial, random, false, [], 'seller');
  guest.id = `day-${day}-village-kogasa-umbrella`;
  guest.eventType = 'kogasa-umbrella';
  guest.tutorialId = 'day-six-kogasa-unlock';
  guest.fixedOfferItemIds = ['oilUmbrella'];
  guest.tutorialYoukiItemId = 'oilUmbrella';
  guest.tutorialYoukiLevel = 1;
  guest.line = profile.lines.seller;
  return guest;
}

function makeMeilingFoodVisit(day, serial, random) {
  const profile = {
    name: '红美铃',
    species: '红魔馆门番',
    sells: [],
    featuredSellItems: [],
    interests: ['食物'],
    purchaseStyle: 'selective',
    canSeeYouki: true,
    lines: {
      buyer: '我是红美铃，替红魔馆来采购食品。红雾异变由红魔馆引发。',
    },
  };
  const guest = makeVisit(profile, day, serial, random, true, [], 'buyer');
  guest.id = 'day-10-meiling-food-purchase';
  guest.eventType = 'meiling-food-purchase';
  guest.tutorialId = 'day-ten-meiling-food';
  guest.interests = ['食物'];
  guest.budget = 320;
  guest.remainingBudget = guest.budget;
  guest.purchaseLimit = 1;
  guest.line = profile.lines.buyer;
  return guest;
}

export function createDailyVisitors({
  day,
  popularity,
  signboardNotices = [],
  repairCommission = null,
  youkiUmbrellaPurchased = false,
  talismanDelivered = false,
  random = Math.random,
}) {
  if (day === 1) {
    // Marisa occupies the fixed tutorial visit; named-character selection is skipped for this day.
    const marisa = makeVisit(
      SPECIAL_VISITORS.find((visitor) => visitor.name === '雾雨魔理沙'),
      day,
      1,
      random,
      true,
      [],
      'buyer',
    );
    marisa.id = 'day-1-marisa-tutorial';
    marisa.interests = ['日用品'];
    marisa.budget = dayOneMarisaBudget();
    marisa.remainingBudget = marisa.budget;
    marisa.purchaseLimit = 2;
    marisa.line = '我想看看店里的日用品，茶叶或茶壶都可以。';
    marisa.tutorialId = 'day-one-marisa-exchange';
    marisa.tutorialPhase = 'buying';
    marisa.tutorialOfferItemIds = [
      'mushroom', 'mushroom', 'mushroom',
      'medicinalHerb', 'medicinalHerb',
      'wood', 'freshFlower',
      'flowerSeed', 'flowerSeed',
    ];
    return [marisa];
  }

  const hasRepairCommission = ['accepted', 'ready'].includes(repairCommission?.status);
  if (((day === 2 && !repairCommission) || hasRepairCommission) && day !== 3) {
    // Keine is the fixed repair tutorial/follow-up; do not draw another named character that day.
    const fixedKeine = makeKeineRepairVisit(day, 1, repairCommission, random);
    const umbrellaVisit = day >= 6 && !youkiUmbrellaPurchased
      ? makeKogasaUmbrellaVisit(day, 2, random)
      : null;
    const meilingVisit = day === 10 ? makeMeilingFoodVisit(day, 3, random) : null;
    const count = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
    const fixedCount = 1 + Number(Boolean(umbrellaVisit)) + Number(Boolean(meilingVisit));
    const ordinaryCount = Math.max(0, count - fixedCount);
    const ordinary = Array.from({ length: ordinaryCount }, (_, index) => {
      const profile = pick(ORDINARY_VISITORS, random);
      return makeVisit(profile, day, index + fixedCount + 1, random, false, signboardNotices);
    });
    return [
      fixedKeine,
      ...(umbrellaVisit ? [umbrellaVisit] : []),
      ...ordinary,
      ...(meilingVisit ? [meilingVisit] : []),
    ];
  }

  if (day === 3) {
    const fixedKeine = hasRepairCommission ? makeKeineRepairVisit(day, 1, repairCommission, random) : null;
    const peddler = makeDayThreePeddlerVisit(day, 2, random);
    const count = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
    const fixedCount = 1 + Number(Boolean(fixedKeine)) + 1; // peddler, optional repair follow-up, A-Qiu
    const ordinaryCount = Math.max(0, count - fixedCount);
    const ordinary = Array.from({ length: ordinaryCount }, (_, index) => {
      const profile = pick(ORDINARY_VISITORS, random);
      return makeVisit(profile, day, index + 3, random, false, signboardNotices);
    });
    const aqiu = makeAkyuuVisit(day, count + 2, random);
    return [...(fixedKeine ? [fixedKeine] : []), peddler, ...ordinary, aqiu];
  }

  if (day === 10) {
    const umbrellaVisit = !youkiUmbrellaPurchased ? makeKogasaUmbrellaVisit(day, 1, random) : null;
    const meilingVisit = makeMeilingFoodVisit(day, 3, random);
    const count = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
    const fixedCount = 1 + Number(Boolean(umbrellaVisit));
    const ordinaryCount = Math.max(0, count - fixedCount);
    const ordinary = Array.from({ length: ordinaryCount }, (_, index) => {
      const profile = pick(ORDINARY_VISITORS, random);
      return makeVisit(profile, day, index + fixedCount + 1, random, false, signboardNotices);
    });
    return [...(umbrellaVisit ? [umbrellaVisit] : []), ...ordinary, meilingVisit];
  }

  const reimuTalismanDay = day >= 14 && day <= 24 && (day - 14) % 2 === 0;
  if (reimuTalismanDay && !talismanDelivered) {
    const reimu = makeReimuTalismanVisit(day, 9, random);
    const umbrellaVisit = !youkiUmbrellaPurchased ? makeKogasaUmbrellaVisit(day, 8, random) : null;
    const regular = createRegularVisitors({
      day,
      popularity,
      signboardNotices,
      random,
      reservedSlots: 1 + Number(Boolean(umbrellaVisit)),
      excludedSpecialNames: ['博丽灵梦'],
    });
    return [...regular, ...(umbrellaVisit ? [umbrellaVisit] : []), reimu];
  }

  if (day >= 6 && !youkiUmbrellaPurchased) {
    const umbrellaVisit = makeKogasaUmbrellaVisit(day, 1, random);
    const count = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
    const remainingSlots = Math.max(0, count - 1);
    const specialCount = Math.min(remainingSlots, SPECIAL_VISITORS.length,
      Math.max(1, 1 + Math.floor(Math.max(0, popularity) / 12)));
    const specials = [];
    const specialStart = Math.max(0, day - 1);
    for (let index = 0; index < specialCount; index += 1) {
      const profile = SPECIAL_VISITORS[(specialStart + index) % SPECIAL_VISITORS.length];
      specials.push(makeVisit(profile, day, index + 2, random, true, signboardNotices));
    }

    const ordinaryCount = remainingSlots - specialCount;
    const ordinary = Array.from({ length: ordinaryCount }, (_, index) => {
      const profile = pick(ORDINARY_VISITORS, random);
      return makeVisit(profile, day, index + specialCount + 2, random, false, signboardNotices);
    });
    return [...ordinary, umbrellaVisit, ...specials];
  }

  // Temporary pacing values for the playable prototype; balance can be tuned after the loop is tested.
  return createRegularVisitors({ day, popularity, signboardNotices, random });
}
