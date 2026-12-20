import { GOODS } from './economy-sheet.js';
const box = (width = 1, height = 1) => ({
  width,
  height,
  cells: Array.from({ length: width * height }, (_, index) => [index % width, Math.floor(index / width)]),
});

const item = (definitionId, description, icon, width = 1, height = 1, extra = {}) => ({
  definitionId, description, icon, name: GOODS[definitionId].name,
  baseValue: GOODS[definitionId].price ?? (definitionId === 'talisman' ? 600 : 0), category: GOODS[definitionId].category,
  stackable: GOODS[definitionId].stackable, sheetId: GOODS[definitionId].id,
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

export const TALISMAN_VALUES = Object.freeze({粗制:480, 普通:600, 良品:690, 上品:780});
export const TALISMAN_RECIPE = Object.freeze({
  outputId: 'talisman',
  inputs: Object.freeze([
    Object.freeze({ definitionId: 'paper', quantity: 1 }),
    Object.freeze({ definitionId: 'inkIngot', quantity: 1 }),
    Object.freeze({ definitionId: 'youkiCrystal', quantity: 1 }),
  ]),
  quantity: 1, actionPoints: 1, unlockDay: 14,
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
  cloth: item('cloth', '用于缝制与修补的布料。', 'cloth'),
  seasonalVegetables: item('seasonalVegetables', '按整篮计价。', 'vegetables'),
  riceBall: item('riceBall', '用白米捏成的饭团。', 'riceBall'),
  onionSeed: item('onionSeed', '种植三天收获大蒜。', 'riceSeed', 1, 1, {growthDays:3,harvestItemId:'onion', harvestQuantity: 3, seedReturnChance: 0.1}),
  onion: item('onion', '可用于慧音的采购委托。', 'garlic'),
  hakkero: item('hakkero', '魔理沙的修理委托物，禁止交易。', 'hakkero', 2, 2, {questOnly:true}),
  teaLeaf: item('teaLeaf', '人间之里常见的炒制茶叶。拥有让一盏清水染上茶香程度的能力。', 'tea', 1, 1, { sprite: art11(0) }),
  teaPot: item('teaPot', '耐用的日式陶制茶壶。拥有将片刻闲暇沏进茶里程度的能力。', 'pot', 2, 2, { sprite: art22(0) }),
  teaCup: item('teaCup', '一只朴素的日式茶杯。拥有盛住一杯茶与片刻清闲程度的能力。', 'cup', 1, 1, { sprite: art11(1) }),
  oilUmbrella: item('oilUmbrella', '经过桐油处理的旧纸伞。拥有隔开头顶一小片雨天程度的能力。', 'umbrella', 2, 1, { sprite: art21(0) }),
  lantern: item('lantern', '夜路用的小型纸灯笼。拥有照亮脚边一段夜路程度的能力。', 'lantern', 1, 2, { sprite: art12(0) }),
  oldBook: item('oldBook', '书页泛黄，装订处略有磨损。拥有让旧日言语留在纸上程度的能力。', 'book', 2, 2, {
    canHoldYouki: true,
    dismantleOutputRange: Object.freeze({ paper: Object.freeze([1, 3]) }),
    sprite: art22(1),
  }),
  incenseBurner: item('incenseBurner', '带有使用痕迹的小型香炉。拥有将一缕香气留在屋中程度的能力。', 'censer', 2, 2, { sprite: art22(2) }),

  pocketWatch: item('pocketWatch', '走时偶尔停顿的外界旧式怀表。拥有将时辰藏进口袋程度的能力。', 'watch', 1, 2, { canHoldYouki: true, dismantleOutput: ['salvagedGear'], sprite: art12(1) }),
  camera: item('camera', '金属机身的外界照相机。拥有将眼前光景留在方寸之间程度的能力。', 'camera', 2, 2, { canRepair: true, canHoldYouki: true, dismantleOutput: ['salvagedGear', 'precisionSpring'], sprite: art22(3) }),
  radio: item('radio', '需要检修的木壳收音机。拥有从杂音里拾来远方话语程度的能力。', 'radio', 2, 2, { dismantleOutput: ['salvagedGear'], sprite: art22(4) }),
  compass: item('compass', '指针偶尔会轻微偏转。拥有在陌生地方指认南北程度的能力。', 'compass', 1, 1, { sprite: art11(2) }),
  alarmClock: item('alarmClock', '发条还能上紧的旧闹钟。拥有在约定时辰打断好梦程度的能力。', 'clock', 2, 1, { canRepair: true, dismantleOutput: ['salvagedGear'], sprite: art21(1) }),
  oldBattery: item('oldBattery', '外壳有锈，仍残留微弱电量。拥有留住外界的一丝电力程度的能力。', 'battery', 1, 1, { sprite: art11(3) }),

  wood: item('wood', '适合修补和制作的小段木料。拥有撑起尚未成形的小物程度的能力。', 'wood', 2, 1, { sprite: art21(2) }),
  ironOre: item('ironOre', '从山中采出的普通铁矿。拥有在炉火中显露铁的本色程度的能力。', 'ironOre', 2, 1, { sprite: art21(3) }),
  copperOre: item('copperOre', '带有绿色矿脉的铜矿石。拥有在炉火中显露铜的本色程度的能力。', 'copperOre', 2, 1, { sprite: art21(4) }),
  medicinalHerb: item('medicinalHerb', '晒干后仍保留清香的山野药草。拥有为药方添一味草木气息程度的能力。', 'herb', 1, 1, { sprite: art11(4) }),
  mushroom: item('mushroom', '常见的山野菌类，适合食用或加工。拥有给山野的饭桌添些鲜味程度的能力。', 'mushroom', 1, 1, { canHoldYouki: true, sprite: art11(5) }),
  magicCrystal: item('magicCrystal', '蕴含微弱魔力的半透明晶体。拥有将微弱魔力藏进晶体程度的能力。', 'crystal', 2, 2, { canHoldYouki: true, sprite: art22(5) }),
  freshFlower: item('freshFlower', '从香霖堂土地采收的新鲜花朵。拥有让寻常屋角添上一点春意程度的能力。', 'flower', 1, 2, { canHoldYouki: true, sprite: art12(2) }),

  whiteRice: item('whiteRice', '由稻种收获并舂出的白米。拥有填饱一小份肚子程度的能力。', 'rice', 1, 1, { sprite: art11(6) }),
  pickledVegetables: item('pickledVegetables', '装在小罐里的家常腌菜。拥有让一碗白饭不再寡淡程度的能力。', 'pickles', 2, 1, { sprite: art21(5) }),
  dango: item('dango', '人间之里摊贩制作的甜团子。拥有用一点甜味挽留路人程度的能力。', 'dango', 1, 1, { sprite: art11(7) }),

  riceSeed: item('riceSeed', '可种在香霖堂土地里的稻种，生长约两天。拥有把几日光阴酿成稻米程度的能力。', 'riceSeed', 1, 1, { growthDays: 2, harvestItemId: 'whiteRice', harvestQuantity: 1, seedReturnChance: 0.3, sprite: art11(8) }),
  flowerSeed: item('flowerSeed', '适合在香霖堂土地栽种的花种。拥有将一点春色藏进泥土程度的能力。', 'flowerSeed', 1, 1, { growthDays: 1, harvestItemId: 'freshFlower', harvestQuantity: 1, seedReturnChance: 0.3, sprite: art11(9) }),
  inkGrassSeed: item('inkGrassSeed', '墨染草种子，种下后约三天成熟，可收获墨染锭。拥有从泥土中孕育墨色程度的能力。', 'inkGrassSeed', 1, 1, {
    growthDays: 3,
    harvestItemId: 'inkIngot', harvestQuantity: 1, seedReturnChance: 0.1,

  }),

  paper: item('paper', '从旧书中拆出的纸页，可用于制作灵札。拥有承载墨迹与符纹程度的能力。', 'paper', 1, 1),
  inkIngot: item('inkIngot', '每锭能画三张灵札，每张消耗一份墨。拥有让符纹在纸上留下形迹程度的能力。', 'inkIngot', 1, 1),
  talisman: item('talisman', '以符纸、墨染锭和妖力结晶制成的灵札。拥有将符纹与妖力寄于一纸程度的能力。', 'talisman', 1, 2),

  salvagedGear: item('salvagedGear', '从外界机械中回收、可用于制造与修理的齿轮。拥有让相邻的齿轮一同转动程度的能力。', 'gear', 1, 1, { sprite: art11(10) }),
  precisionSpring: item('precisionSpring', '弹性尚存的精密发条。拥有把蓄起的力气慢慢交还程度的能力。', 'spring', 1, 2, { sprite: art12(3) }),
  gearMold: item('gearMold', '可重复使用的河童式齿轮铸造模具。拥有让熔融金属记住齿轮的形状程度的能力。', 'gearMold', 2, 1),
  precisionSpringMold: item('precisionSpringMold', '可重复使用的精密发条铸造模具。拥有让熔融金属记住发条的形状程度的能力。', 'springMold', 2, 1),
  ironIngot: item('ironIngot', '由铁矿石或废料熔铸出的铁制材料。拥有成为铁器尚未成形的模样程度的能力。', 'ironIngot', 1, 1),
  copperIngot: item('copperIngot', '由铜矿石熔铸出的铜制材料。拥有成为铜器尚未成形的模样程度的能力。', 'copperIngot', 1, 1),
  scrap: item('scrap', '旧物拆解后留下的可熔炼残料。拥有在炉火中换一次模样程度的能力。', 'scrap', 1, 1),
  youkiCrystal: item('youkiCrystal', '从附着妖力的物品中提取出的结晶。拥有将游离妖力凝作一块结晶程度的能力。', 'youkiCrystal', 1, 2, { sprite: art12(4) }),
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

