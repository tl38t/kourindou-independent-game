import { ECONOMY, ITEM_DEFINITIONS } from './catalog.js';

import { ordinary, specials, order, supply, roll, matchesCategory, meiling, maid } from './market.js';

export const ORDINARY_VISITORS = ordinary;
const dialogue = [
  { seller: '听说你这里收稀奇玩意儿？我带了点材料来。', buyer: '听说你这儿有稀奇玩意儿，给我看看。' },
  { seller: '今天顺路过来，把几件闲置物品带来了。', buyer: '今天顺路过来看看有没有合用的东西。' },
  { seller: '我整理出几件闲置物品，想看看店里收不收。', buyer: '我来看看店里有没有书或日用品。' },
  { seller: '这些材料对你或许有用。', buyer: '我想找些适合制作人偶的材料。' },
  { seller: '山里的货刚到，今天带了几样稀罕货。', buyer: '香霖堂今天有什么值得带回山里的货？' }
];
export const SPECIAL_VISITORS = specials.map((profile,i)=>({...profile,lines:dialogue[i]}));

const pick = (list, random) => list[Math.floor(random() * list.length)];

function preferredPurchaseBudget(itemId, bonusRate = 0.3) {
  const definition = ITEM_DEFINITIONS[itemId];
  if (!definition) return 0;
  const retailPrice = Math.max(1, Math.round(definition.baseValue * ECONOMY.retailRate));
  return Math.round(retailPrice * (1 + bonusRate));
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
  if (visitor.npcId) return supply(visitor,random);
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
  const notices = role==='seller' ? buyNotices : sellNotices;
  const focus = notices.length && random()<0.7 ? pick(notices,random).category : null;
  const demand = role==='buyer' && profile.buys ? order(profile,random,focus) : null;
  const interests = demand ? Object.keys(demand).map(k=>ITEM_DEFINITIONS[k].name) : [...profile.interests];
  const budget = roll(random,...(profile.budget || [180,599]));
  const candidates = demand ? Object.keys(demand) : Object.keys(ITEM_DEFINITIONS).filter(k=>interests.some(c=>matchesCategory(k,c)));
  const affordable = candidates.filter(k=>preferredPurchaseBudget(k)<=budget);
  const preferredPurchaseItemId = role==='buyer' && special && affordable.length ? pick(affordable,random) : null;
  const preferredPurchaseBonusRate = preferredPurchaseItemId ? 0.3 : 0;
  const purchaseLimit = profile.npcId==='N026' ? 1 : demand ? Object.values(demand).reduce((a,b)=>a+b,0) : 1;
  const sellItems = [...profile.sells];
  const sellFocusCategory = focus;
  const bonusOfferItemIds = [];
  return {
    id: `day-${day}-visitor-${serial}`,
    name: visitorName,
    npcId: profile.npcId, day, demand,
    youkiPremium: profile.canSeeYouki ? roll(random,0,Math.floor(ITEM_DEFINITIONS.youkiCrystal.baseValue/2)) : 0,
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
    line: role === 'buyer' && preferredPurchaseItemId
      ? `${profile.lines?.[role] || '我想找些用得上的东西，可以看看店里的陈列吗？'} 我特别想要${ITEM_DEFINITIONS[preferredPurchaseItemId].name}，这件我愿意多付三成。`
      : profile.lines?.[role] || (role === 'seller' ? (profile.line || '我带了些用不上的东西，想问问香霖堂收不收。') : '我想找些用得上的东西，可以看看店里的陈列吗？'),
    budget,
    remainingBudget: budget,
    purchaseLimit,
    preferredPurchaseItemId,
    preferredPurchaseBonusRate,
    bulkDiscount: role === 'seller'
      ? ECONOMY.bulkBuyDiscount[0] + Math.floor(random() * (ECONOMY.bulkBuyDiscount[1] - ECONOMY.bulkBuyDiscount[0] + 1))
      : 0,
    purchasesMade: 0,
    purchasedDefinitionIds: [],
    offerItemId: null,
  };
}

function makeDayOneMarisaMaterialsVisit(day, random) {
  const profile = SPECIAL_VISITORS.find((visitor) => visitor.name === '雾雨魔理沙');
  const guest = makeVisit(profile, day, 99, random, true, [], 'seller');
  guest.id = 'day-1-marisa-materials-return';
  guest.eventType = 'day-one-marisa-materials-return';
  guest.tutorialId = 'day-one-marisa-materials';
  guest.fixedOfferItemIds = [
    'mushroom', 'mushroom', 'mushroom',
    'medicinalHerb', 'medicinalHerb',
    'wood', 'freshFlower',
    'riceSeed',
    'flowerSeed', 'flowerSeed', 'flowerSeed',
  ];
  guest.interests = ['自然素材', '种子'];
  guest.line = '我从妖怪之山回来了，带了些自然素材和种子，想看看你收不收。';
  return guest;
}

function makeReimuTalismanVisit(day, serial, random) {
  const profile = SPECIAL_VISITORS.find((visitor) => visitor.name === '博丽灵梦');
  const guest = makeVisit(profile, day, serial, random, true, [], 'buyer');
  guest.id = `day-${day}-reimu-talisman-request`;
  guest.eventType = 'reimu-talisman-request';
  guest.tutorialId = 'reimu-talisman-delivery';
  guest.demand = {talisman:1};
  guest.interests = ['灵札'];
  guest.preferredPurchaseItemId = 'talisman';
  guest.preferredPurchaseBonusRate = 0.3;
  guest.remainingBudget = guest.budget;
  guest.purchaseLimit = 1;
  guest.line = '解决红雾要用三张灵札，麻烦你一起卖给我吧。';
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

function makeRepairCommissionVisit(day, serial, repairCommission, random) {
  const requester = repairCommission?.requester || '上白泽慧音';
  const profile = SPECIAL_VISITORS.find((visitor) => visitor.name === requester) || {
    name: requester,
    species: '修理委托人',
    sells: [],
    featuredSellItems: [],
    interests: [],
    canSeeYouki: false,
    lines: {},
  };
  const itemName = repairCommission?.itemName
    || ITEM_DEFINITIONS[repairCommission?.itemDefinitionId || 'alarmClock']?.name
    || '委托物品';
  const repairStage = repairCommission?.status === 'ready' ? 'return'
    : repairCommission ? 'followup' : 'request';
  const guest = makeVisit(profile, day, serial, random, true, [], 'repair');
  guest.id = `day-${day}-repair-${repairCommission?.itemInstanceId || 'tutorial-clock'}-${repairStage}`;
  guest.eventType = 'repair-commission';
  guest.repairStage = repairStage;
  guest.repairItemId = repairCommission?.itemInstanceId || null;
  guest.repairItemName = itemName;
  guest.interests = [];
  guest.line = repairStage === 'request'
    ? '寺子屋的机械闹钟坏了，能请你修好吗？这件闹钟只委托修理，不出售。'
    : repairStage === 'return'
      ? `${requester}：我来取回修好的${itemName}。`
      : `${requester}：${itemName}还在修理中吗？我之后再来取。`;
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
  guest.budget = Math.max(240, preferredPurchaseBudget(guest.preferredPurchaseItemId));
  guest.remainingBudget = guest.budget;
  guest.purchaseLimit = 1;
  guest.line = `${profile.lines.buyer} 我特别想要${ITEM_DEFINITIONS[guest.preferredPurchaseItemId]?.name || '这件日用品'}，这件我愿意多付三成。`;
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
    ...meiling,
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
  return guest;
}

export function createDailyVisitors(options) {
  const {day, random = Math.random, inkSeedObtained = false} = options;
  const queue = schedule(options);
  // A repair follow-up must not displace a scheduled story delivery.
  if(day>=14 && day<=24 && day%2===0 && !options.talismanDelivered &&
      !queue.some(g=>g.eventType==='reimu-talisman-request')) {
    queue.push(makeReimuTalismanVisit(day, 89, random));
  }
  if(day>=6 && random()<0.25) queue.push(makeVisit(maid,day,91,random,false,[],'buyer'));
  if(day===18 && !inkSeedObtained) {
    const farmer = makeVisit(ordinary[0],day,90,random,false,[],'seller');
    farmer.fixedOfferItemIds = ['inkGrassSeed'];
    farmer.eventType = 'ink-seed-guarantee';
    farmer.line = '这粒墨染草种子给你留着，今天一百文。';
    queue.unshift(farmer);
  }
  const story = options.story;
  if (!story) return queue;
  const removeRandom = id => {
    for (let i = queue.length - 1; i >= 0; i--) {
      const guest = queue[i];
      if (guest.npcId === id && !guest.eventType && guest.role !== 'repair') queue.splice(i, 1);
    }
  };
  if (day >= 10 && story.garlic < 5) {
    removeRandom('N009');
    if ((day - 10) % 3 === 0) {
      const teacher = makeVisit(specials.find(p => p.npcId === 'N009'), day, 92, random, true, [], 'buyer');
      const count = 5 - story.garlic;
      const gift = !story.seedGift;
      queue.unshift({...teacher, preferredPurchaseItemId: null, preferredPurchaseBonusRate: 0,
        role: gift ? 'story' : 'buyer', eventType: gift ? 'garlic-gift' : 'garlic-order',
        demand: gift ? null : {onion: count}, interests: ['大蒜'], purchaseLimit: count,
        budget: count * 90, remainingBudget: count * 90,
        line: gift ? '听说大蒜能驱赶吸血鬼。送你两粒蒜种，三天后我来收，一共要五头。'
          : `还差 ${count} 头大蒜，每头 90 文。三天后我再来。`});
    }
  }
  if (day >= 15 && (day <= 23 || (story.endless && story.furnace !== 'none')) && day % 2 && story.furnace !== 'delivered') {
    removeRandom('N007');
    const witch = makeVisit(specials.find(p => p.npcId === 'N007'), day, 93, random, true, [], 'buyer');
    const line = {none: '八卦炉坏了，能帮我修修吗？报价 900 文，取件时按当日预算付。',
      accepted: '凑齐旧齿轮、精密发条、铁锭和铜锭，就能动工了。', working: '再修一个晚上就好了吧？',
      ready: `八卦炉修好了？报价 900 文，今天我能付 ${witch.budget} 文。`};
    queue.unshift({...witch, role: 'story', eventType: 'furnace-order', demand: null,
      interests: ['八卦炉'], preferredPurchaseItemId: null, line: line[story.furnace]});
  }
  return queue;
}

function schedule({
  day,
  popularity,
  signboardNotices = [],
  repairCommission = null,
  youkiUmbrellaPurchased = false,
  talismanDelivered = false,
  random = Math.random,
}) {
  if (day === 1) {
    // Marisa opens the day with a guided umbrella sale and returns last with natural materials.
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
    marisa.demand = {oilUmbrella:1};
    marisa.interests = ['日用品'];
    marisa.preferredPurchaseItemId = 'oilUmbrella';
    marisa.preferredPurchaseBonusRate = 0.3;
    marisa.budget = preferredPurchaseBudget('oilUmbrella', marisa.preferredPurchaseBonusRate);
    marisa.remainingBudget = marisa.budget;
    marisa.purchaseLimit = 1;
    marisa.line = '我准备去妖怪之山寻找魔法材料，想要一把伞。';
    marisa.tutorialId = 'day-one-marisa-exchange';
    marisa.tutorialPhase = 'buying';
    const regularVisitors = createRegularVisitors({
      day,
      popularity,
      signboardNotices,
      random,
      excludedSpecialNames: ['雾雨魔理沙'],
    });
    return [marisa, ...regularVisitors, makeDayOneMarisaMaterialsVisit(day, random)];
  }

  const repairAccepted = repairCommission?.status === 'accepted';
  const repairReady = repairCommission?.status === 'ready';
  const hasRepairCompletionNotice = repairReady && signboardNotices.some((notice) => (
    notice?.action === 'repair-complete'
      && notice.commissionItemId === repairCommission.itemInstanceId
  ));
  const shouldScheduleRepairVisit = (day === 2 && !repairCommission) || repairAccepted || hasRepairCompletionNotice;
  if (shouldScheduleRepairVisit && day !== 3) {
    // Keep repair commission visits fixed; do not draw a second named character that day.
    const repairVisitor = makeRepairCommissionVisit(day, 1, repairCommission, random);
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
      repairVisitor,
      ...(umbrellaVisit ? [umbrellaVisit] : []),
      ...ordinary,
      ...(meilingVisit ? [meilingVisit] : []),
    ];
  }

  if (day === 3) {
    const repairVisitor = shouldScheduleRepairVisit ? makeRepairCommissionVisit(day, 1, repairCommission, random) : null;
    const peddler = makeDayThreePeddlerVisit(day, 2, random);
    const count = Math.min(8, 3 + Math.floor(Math.max(0, popularity) / 5));
    const fixedCount = 1 + Number(Boolean(repairVisitor)) + 1; // peddler, optional repair follow-up, A-Qiu
    const ordinaryCount = Math.max(0, count - fixedCount);
    const ordinary = Array.from({ length: ordinaryCount }, (_, index) => {
      const profile = pick(ORDINARY_VISITORS, random);
      return makeVisit(profile, day, index + 3, random, false, signboardNotices);
    });
    const aqiu = makeAkyuuVisit(day, count + 2, random);
    return [...(repairVisitor ? [repairVisitor] : []), peddler, ...ordinary, aqiu];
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
