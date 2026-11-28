export const ECONOMY = Object.freeze({
  startingBalance: 7235,
  day: 3,
  visitorsToday: 1,
  visitorLimit: 5,
  rentDays: 5,
  watchEstimate: 1200,
  watchBuyOffer: 840,
  saleOffer: 1200,
});

export const ITEM_DEFINITIONS = Object.freeze({
  pen: {
    definitionId: 'pen', name: '万年笔', description: '一支仍能书写的旧式万年笔。', icon: 'pen', baseValue: 500, category: '文具',
    footprint: { width: 1, height: 3, cells: [[0, 0], [0, 1], [0, 2]] },
  },
  book: {
    definitionId: 'book', name: '旧书', description: '书页泛黄，装订处有明显磨损。', icon: 'book', baseValue: 400, category: '书籍',
    footprint: { width: 2, height: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  },
  crystal: {
    definitionId: 'crystal', name: '水晶碎片', description: '切面不规则的透明矿物碎片。', icon: 'crystal', baseValue: 900, category: '矿物',
    footprint: { width: 2, height: 2, cells: [[0, 0], [1, 0], [1, 1]] },
  },
  incense: {
    definitionId: 'incense', name: '香炉', description: '带有使用痕迹的小型香炉。', icon: 'cup', baseValue: 1000, category: '器物',
    footprint: { width: 2, height: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  },
  fan: {
    definitionId: 'fan', name: '折扇', description: '扇骨完整，扇面略有褪色。', icon: 'fan', baseValue: 700, category: '日用品',
    footprint: { width: 2, height: 1, cells: [[0, 0], [1, 0]] },
  },
  watch: {
    definitionId: 'watch', name: '旧怀表', description: '走时偶尔停顿的旧式怀表。', icon: 'watch', baseValue: 1200, category: '机械器物',
    footprint: { width: 1, height: 2, cells: [[0, 0], [0, 1]] },
  },
  salvagedGear: {
    definitionId: 'salvagedGear', name: '旧齿轮', description: '从旧式机械中回收的齿轮。', icon: 'gear', baseValue: 250, category: '机械零件',
    footprint: { width: 2, height: 2, cells: [[0, 0], [1, 0], [1, 1]] },
  },
  precisionSpring: {
    definitionId: 'precisionSpring', name: '精密发条', description: '弹性尚存的精密发条。', icon: 'spring', baseValue: 800, category: '机械零件',
    footprint: { width: 1, height: 2, cells: [[0, 0], [0, 1]] },
  },
  blueCup: {
    definitionId: 'blueCup', name: '青花杯', description: '绘有青花纹样的瓷杯。', icon: 'cup', baseValue: 1100, category: '器物',
    footprint: { width: 2, height: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  },
});

export const INITIAL_STOCK = Object.freeze([
  { id: 'pen', column: 0, row: 0 },
  { id: 'book', column: 1, row: 0 },
  { id: 'crystal', column: 3, row: 0 },
  { id: 'incense', column: 5, row: 0 },
  { id: 'fan', column: 7, row: 0 },
]);

export const INITIAL_DISPLAY_STOCK = Object.freeze([
  { id: 'blueCup', column: 0, row: 0 },
  { id: 'fan', column: 0, row: 2 },
]);

