const box = (width = 1, height = 1) => ({
  width,
  height,
  cells: Array.from({ length: width * height }, (_, index) => [index % width, Math.floor(index / width)]),
});

const item = (definitionId, name, description, icon, baseValue, category, width = 1, height = 1, extra = {}) => ({
  definitionId, name, description, icon, baseValue, category,
  footprint: box(width, height),
  ...extra,
});

const art = (footprint, frame) => Object.freeze({ atlas: `kourindou-items-${footprint}`, frame });
const art11 = (frame) => art('1x1', frame);
const art12 = (frame) => art('1x2', frame);
const art21 = (frame) => art('2x1', frame);
const art22 = (frame) => art('2x2', frame);

export const ECONOMY = Object.freeze({
  startingBalance: 1200,
  startingDay: 1,
  baselineValue: 100,
  shopBuyRate: 1,
  retailRate: 1.2,
  bulkBuyDiscount: Object.freeze([15, 25]),
});

// Prototype recipe only. Quantities remain subject to production/economy calibration.
export const TALISMAN_RECIPE = Object.freeze({
  outputId: 'talisman',
  inputs: Object.freeze([
    Object.freeze({ definitionId: 'paper', quantity: 1 }),
    Object.freeze({ definitionId: 'inkIngot', quantity: 1 }),
    Object.freeze({ definitionId: 'youkiCrystal', quantity: 1 }),
  ]),
  provisional: true,
});

export const SMELTING_RECIPES = Object.freeze([
  Object.freeze({
    id: 'iron-ore-ingot',
    inputs: Object.freeze([Object.freeze({ definitionId: 'ironOre', quantity: 1 })]),
    outputId: 'ironIngot',
    quantity: 1,
    moldId: 'ironIngotMold',
    defaultMold: true,
  }),
  Object.freeze({
    id: 'iron-ore-gear',
    inputs: Object.freeze([Object.freeze({ definitionId: 'ironOre', quantity: 1 })]),
    outputId: 'salvagedGear',
    quantity: 1,
    moldId: 'gearMold',
  }),
  Object.freeze({
    id: 'copper-ore-ingot',
    inputs: Object.freeze([Object.freeze({ definitionId: 'copperOre', quantity: 1 })]),
    outputId: 'copperIngot',
    quantity: 1,
    moldId: 'copperIngotMold',
    defaultMold: true,
  }),
  Object.freeze({
    id: 'copper-ore-spring',
    inputs: Object.freeze([Object.freeze({ definitionId: 'copperOre', quantity: 1 })]),
    outputId: 'precisionSpring',
    quantity: 1,
    moldId: 'precisionSpringMold',
  }),
  Object.freeze({
    id: 'scrap',
    inputs: Object.freeze([Object.freeze({ definitionId: 'scrap', quantity: 2 })]),
    outputId: 'ironIngot',
    quantity: 1,
    moldId: 'ironIngotMold',
    defaultMold: true,
  }),
]);

export const MANUFACTURING_RECIPES = Object.freeze([
  Object.freeze({
    id: 'alarm-clock',
    inputs: Object.freeze([
      Object.freeze({ definitionId: 'salvagedGear', quantity: 1 }),
      Object.freeze({ definitionId: 'precisionSpring', quantity: 1 }),
      Object.freeze({ definitionId: 'ironIngot', quantity: 1 }),
    ]),
    outputId: 'alarmClock',
    quantity: 1,
    actionPoints: 3,
  }),
]);

export const REPAIR_RECIPES = Object.freeze([
  Object.freeze({
    id: 'alarm-clock-light', definitionId: 'alarmClock', severity: 'light', condition: 0.75,
    dismantleOutputs: Object.freeze(['salvagedGear', 'precisionSpring', 'scrap']),
    purchaseMultiplier: 1.3, inputs: Object.freeze([]), actionPoints: 1,
  }),
  Object.freeze({
    id: 'alarm-clock-medium', definitionId: 'alarmClock', severity: 'medium', condition: 0.5,
    dismantleOutputs: Object.freeze(['salvagedGear', 'scrap']),
    purchaseMultiplier: 1.2,
    inputs: Object.freeze([Object.freeze({ definitionId: 'precisionSpring', quantity: 1 })]), actionPoints: 2,
  }),
  Object.freeze({
    id: 'alarm-clock-severe', definitionId: 'alarmClock', severity: 'severe', condition: 0.25,
    dismantleOutputs: Object.freeze(['scrap', 'scrap']),
    purchaseMultiplier: 1.05,
    inputs: Object.freeze([
      Object.freeze({ definitionId: 'salvagedGear', quantity: 1 }),
      Object.freeze({ definitionId: 'precisionSpring', quantity: 1 }),
    ]), actionPoints: 2,
  }),
  Object.freeze({
    id: 'camera-light', definitionId: 'camera', severity: 'light', condition: 0.75,
    dismantleOutputs: Object.freeze(['salvagedGear', 'precisionSpring']),
    purchaseMultiplier: 1.3, inputs: Object.freeze([]), actionPoints: 1,
  }),
  Object.freeze({
    id: 'camera-medium', definitionId: 'camera', severity: 'medium', condition: 0.5,
    dismantleOutputs: Object.freeze(['salvagedGear', 'scrap']),
    purchaseMultiplier: 1.2,
    inputs: Object.freeze([Object.freeze({ definitionId: 'precisionSpring', quantity: 1 })]), actionPoints: 2,
  }),
  Object.freeze({
    id: 'camera-severe', definitionId: 'camera', severity: 'severe', condition: 0.25,
    dismantleOutputs: Object.freeze(['scrap', 'scrap']),
    purchaseMultiplier: 1.05,
    inputs: Object.freeze([
      Object.freeze({ definitionId: 'salvagedGear', quantity: 1 }),
      Object.freeze({ definitionId: 'precisionSpring', quantity: 1 }),
    ]), actionPoints: 2,
  }),
]);

// Prototype estimates in mon (文). 100 文 is the agreed reference value;
// the special seed and flower prices are the values already decided in discussion.
export const ITEM_DEFINITIONS = Object.freeze({
  teaLeaf: item('teaLeaf', '茶叶', '人间之里常见的炒制茶叶。', 'tea', 80, '日用品', 1, 1, { sprite: art11(0) }),
  teaPot: item('teaPot', '茶壶', '耐用的日式陶制茶壶。', 'pot', 120, '日用品', 2, 2, { sprite: art22(0) }),
  teaCup: item('teaCup', '茶杯', '一只朴素的日式茶杯。', 'cup', 60, '日用品', 1, 1, { sprite: art11(1) }),
  oilUmbrella: item('oilUmbrella', '油纸伞', '经过桐油处理的旧纸伞。', 'umbrella', 180, '日用品', 2, 1, { sprite: art21(0) }),
  lantern: item('lantern', '提灯', '夜路用的小型纸灯笼。', 'lantern', 140, '日用品', 1, 2, { sprite: art12(0) }),
  oldBook: item('oldBook', '旧书', '书页泛黄，装订处略有磨损。', 'book', 150, '书籍', 2, 2, {
    canHoldYouki: true,
    dismantleOutputRange: Object.freeze({ paper: Object.freeze([1, 3]) }),
    sprite: art22(1),
  }),
  incenseBurner: item('incenseBurner', '香炉', '带有使用痕迹的小型香炉。', 'censer', 220, '日用品', 2, 2, { sprite: art22(2) }),

  pocketWatch: item('pocketWatch', '旧怀表', '走时偶尔停顿的外界旧式怀表。', 'watch', 300, '外界商品', 1, 2, { canHoldYouki: true, dismantleOutput: ['salvagedGear'], sprite: art12(1) }),
  camera: item('camera', '旧照相机', '金属机身的外界照相机。', 'camera', 520, '外界商品', 2, 2, { canRepair: true, canHoldYouki: true, dismantleOutput: ['salvagedGear', 'precisionSpring'], sprite: art22(3) }),
  radio: item('radio', '旧收音机', '需要检修的木壳收音机。', 'radio', 340, '外界商品', 2, 2, { dismantleOutput: ['salvagedGear'], sprite: art22(4) }),
  compass: item('compass', '指南针', '指针偶尔会轻微偏转。', 'compass', 180, '外界商品', 1, 1, { sprite: art11(2) }),
  alarmClock: item('alarmClock', '机械闹钟', '发条还能上紧的旧闹钟。', 'clock', 640, '外界商品', 2, 1, { canRepair: true, dismantleOutput: ['salvagedGear'], sprite: art21(1) }),
  oldBattery: item('oldBattery', '旧电池', '外壳有锈，仍残留微弱电量。', 'battery', 60, '外界商品', 1, 1, { sprite: art11(3) }),

  wood: item('wood', '木材', '适合修补和制作的小段木料。', 'wood', 70, '自然素材', 2, 1, { sprite: art21(2) }),
  ironOre: item('ironOre', '铁矿石', '从山中采出的普通铁矿。', 'ironOre', 70, '自然素材', 2, 1, { sprite: art21(3) }),
  copperOre: item('copperOre', '铜矿石', '带有绿色矿脉的铜矿石。', 'copperOre', 70, '自然素材', 2, 1, { sprite: art21(4) }),
  medicinalHerb: item('medicinalHerb', '药草', '晒干后仍保留清香的山野药草。', 'herb', 60, '自然素材', 1, 1, { sprite: art11(4) }),
  mushroom: item('mushroom', '山菇', '常见的山野菌类，适合食用或加工。', 'mushroom', 70, '自然素材', 1, 1, { canHoldYouki: true, sprite: art11(5) }),
  magicCrystal: item('magicCrystal', '魔法水晶', '蕴含微弱魔力的半透明晶体。', 'crystal', 260, '自然素材', 2, 2, { canHoldYouki: true, sprite: art22(5) }),
  freshFlower: item('freshFlower', '鲜花', '从香霖堂土地采收的新鲜花朵。', 'flower', 50, '自然素材', 1, 2, { canHoldYouki: true, sprite: art12(2) }),

  whiteRice: item('whiteRice', '白米', '由稻种收获并舂出的白米。', 'rice', 100, '食物', 1, 1, { sprite: art11(6) }),
  pickledVegetables: item('pickledVegetables', '腌菜', '装在小罐里的家常腌菜。', 'pickles', 70, '食物', 2, 1, { sprite: art21(5) }),
  dango: item('dango', '三色团子', '人间之里摊贩制作的甜团子。', 'dango', 50, '食物', 1, 1, { sprite: art11(7) }),

  riceSeed: item('riceSeed', '稻种', '可种在香霖堂土地里的稻种，生长约两天。', 'riceSeed', 100, '种子', 1, 1, { growthDays: 2, harvestItemId: 'whiteRice', sprite: art11(8) }),
  flowerSeed: item('flowerSeed', '花种', '适合在香霖堂土地栽种的花种。', 'flowerSeed', 25, '自然素材', 1, 1, { growthDays: 1, harvestItemId: 'freshFlower', sprite: art11(9) }),
  inkGrassSeed: item('inkGrassSeed', '墨染草种子', '墨染草种子，种下后约三天成熟，可收获墨染锭。', 'inkGrassSeed', 100, '种子', 1, 1, {
    growthDays: 3,
    harvestItemId: 'inkIngot',
    pricePending: true,
  }),

  paper: item('paper', '符纸', '从旧书中拆出的纸页，可用于制作灵札。', 'paper', 100, '制札素材', 1, 1, { pricePending: true }),
  inkIngot: item('inkIngot', '墨染锭', '由墨染草收获加工而成的墨质材料，可用于制札。', 'inkIngot', 100, '制札素材', 1, 1, { pricePending: true }),
  talisman: item('talisman', '灵札', '以符纸、墨染锭和妖力结晶制成的灵札。', 'talisman', 100, '灵札', 1, 2, { pricePending: true }),

  salvagedGear: item('salvagedGear', '齿轮', '从外界机械中回收、可用于制造与修理的齿轮。', 'gear', 100, '机械零件', 1, 1, { sprite: art11(10) }),
  precisionSpring: item('precisionSpring', '精密发条', '弹性尚存的精密发条。', 'spring', 180, '机械零件', 1, 2, { sprite: art12(3) }),
  gearMold: item('gearMold', '齿轮模具', '可重复使用的河童式齿轮铸造模具。', 'gearMold', 300, '生产模具', 2, 1),
  precisionSpringMold: item('precisionSpringMold', '精密发条模具', '可重复使用的精密发条铸造模具。', 'springMold', 540, '生产模具', 2, 1),
  ironIngot: item('ironIngot', '铁锭', '由铁矿石或废料熔铸出的铁制材料。', 'ironIngot', 100, '金属材料', 1, 1),
  copperIngot: item('copperIngot', '铜锭', '由铜矿石熔铸出的铜制材料。', 'copperIngot', 120, '金属材料', 1, 1),
  scrap: item('scrap', '废料', '旧物拆解后留下的可熔炼残料。', 'scrap', 30, '机械材料', 1, 1),
  youkiCrystal: item('youkiCrystal', '妖力结晶', '从附着妖力的物品中提取出的结晶。', 'youkiCrystal', 300, '特殊素材', 1, 2, { sprite: art12(4) }),
});

export const INITIAL_STOCK = Object.freeze([
  { id: 'teaLeaf', column: 0, row: 0 },
  { id: 'teaPot', column: 1, row: 0 },
  { id: 'medicinalHerb', column: 3, row: 0 },
  { id: 'flowerSeed', column: 4, row: 0 },
  { id: 'oilUmbrella', column: 5, row: 0 },
  { id: 'pickledVegetables', column: 7, row: 0 },
  { id: 'riceSeed', column: 9, row: 0 },
]);

export const INITIAL_DISPLAY_STOCK = Object.freeze([
  { id: 'teaCup', column: 0, row: 0 },
  { id: 'dango', column: 1, row: 0 },
  { id: 'oldBook', column: 1, row: 1 },
]);

