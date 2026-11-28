import Phaser from 'phaser';
import {
  ECONOMY,
  INITIAL_DISPLAY_STOCK,
  INITIAL_STOCK,
} from './data/catalog.js';
import {
  ItemStore,
  ITEM_LOCATION,
  ITEM_OWNER,
  ITEM_STATE,
  flipItem,
  getItemDefinition,
  getItemFootprint,
  rotateItem,
} from './data/item-model.js';
import { TradeService } from './data/trade-service.js';

const W = 1280;
const H = 720;
const C = {
  ink: 0x11171d,
  inkDeep: 0x0b1015,
  panel: 0x151c22,
  panelSoft: 0x202a31,
  line: 0x68716f,
  paper: 0xd7caa8,
  text: 0xe8e0cd,
  muted: 0xa8a798,
  amber: 0xe2b86f,
  mint: 0xa5cbb6,
  red: 0xc98270,
  disabled: 0x30373c,
};

const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", monospace';
const STOCK_GRID = { x: 42, y: 512, columns: 16, rows: 4, cellWidth: 37, cellHeight: 30, gap: 3 };
const DISPLAY_GRID = { x: 744, y: 532, columns: 3, rows: 3, cellWidth: 56, cellHeight: 31, gap: 3 };

export class ShopScene extends Phaser.Scene {
  constructor() {
    super('shop');
  }

  preload() {
    this.load.image('shop-background', '/assets/kourindou-bg-empty.png');
    this.load.spritesheet('reimu-customer', '/assets/reimu-walksheet.png', {
      frameWidth: 627,
      frameHeight: 627,
    });
    this.load.image('kappa-furnace', '/assets/kappa-salvage-furnace.png');
  }

  create() {
    this.phase = 'arriving';
    this.customerState = 'arriving';
    this.customerTween = null;
    this.focusedAction = 0;
    this.activeSaleItem = null;
    this.activeSaleOrigin = null;
    this.saleCounterCard = null;
    this.initializeItems();
    this.activeRoom = 'shop';
    this.researchComplete = false;
    this.insight = 0;
    this.furnaceBusy = false;
    this.furnaceUsed = false;
    this.pendingOutputs = [];

    this.add.image(W / 2, H / 2, 'shop-background')
      .setDisplaySize(W, H)
      .setDepth(0);
    this.add.rectangle(W / 2, H / 2, W, H, 0x06090c, 0.17).setDepth(1);
    this.createCustomerCharacter();

    this.drawHeader();
    this.drawAppraisalPanel();
    this.drawConversation();
    this.drawCounterItem();
    this.drawInventory();
    this.drawDisplayCase();
    this.drawTradePanel();
    this.drawToast();
    this.createActions();
    this.createRoomNavigation();
    this.updateState();
    this.bindInput();
    this.startCustomerArrival();
  }

  initializeItems() {
    this.itemStore = new ItemStore();
    this.tradeService = new TradeService(this.itemStore, ECONOMY.startingBalance);
    this.stock = this.itemStore.at(ITEM_LOCATION.INVENTORY);
    this.displayStock = this.itemStore.at(ITEM_LOCATION.DISPLAY_CASE);
    this.pendingOutputs = this.itemStore.at(ITEM_LOCATION.WORKSHOP_OUTPUT);
    for (const entry of INITIAL_STOCK) {
      this.itemStore.create(entry.id, {
        state: ITEM_STATE.PLAYER_INVENTORY,
        owner: ITEM_OWNER.PLAYER,
        column: entry.column,
        row: entry.row,
        acquiredAt: { day: ECONOMY.day, source: 'starting_stock' },
      });
    }
    for (const entry of INITIAL_DISPLAY_STOCK) {
      this.itemStore.create(entry.id, {
        state: ITEM_STATE.DISPLAY_CASE,
        owner: ITEM_OWNER.PLAYER,
        column: entry.column,
        row: entry.row,
        acquiredAt: { day: ECONOMY.day, source: 'starting_display' },
      });
    }
    this.customerWatchItem = this.itemStore.create('watch', {
      state: ITEM_STATE.CUSTOMER_HELD,
      owner: ITEM_OWNER.CUSTOMER_REIMU,
      condition: 0.32,
      quality: 'unassessed',
      appraisal: { status: 'unappraised', authenticity: null, notes: [] },
      acquiredAt: null,
    });
  }

  itemDefinition(item) {
    return getItemDefinition(item);
  }

  itemName(item) {
    return this.itemDefinition(item).name;
  }

  isSaleQuoted(item) {
    return this.tradeService.hasSaleQuote(item);
  }

  setAppraisalItem(item) {
    this.appraisalItem = item;
    this.renderAppraisalRecord();
  }

  renderAppraisalRecord() {
    const item = this.appraisalItem;
    if (!item || !this.itemState) return;
    const definition = this.itemDefinition(item);
    this.appraisalNameText.setText(definition.name);
    this.appraisalOwnerText.setText(item.owner === ITEM_OWNER.PLAYER ? '香霖堂'
      : item.owner === ITEM_OWNER.CUSTOMER_REIMU ? '博丽灵梦' : '无持有人');
    this.appraisalIconGraphics.clear();
    this.appraisalIconGraphics.fillStyle(0x22292a, 1).fillRect(42, 164, 108, 108);
    this.appraisalIconGraphics.lineStyle(1, 0x6d6551, 1).strokeRect(42, 164, 108, 108);
    this.drawInventoryIcon(this.appraisalIconGraphics, definition.icon, 96, 218);

    const appraisalResult = item.appraisal.status === 'appraised'
      ? `${item.appraisal.authenticity === 'authentic' ? '真品' : '已鉴定'}${item.appraisal.notes.length ? ` · ${item.appraisal.notes.join(' · ')}` : ''}`
      : null;
    const status = this.isSaleQuoted(item) ? '议价中 · 尚未成交' : ({
      [ITEM_STATE.CUSTOMER_HELD]: appraisalResult || '尚未鉴定',
      [ITEM_STATE.PENDING_PURCHASE]: appraisalResult || '待收购',
      [ITEM_STATE.PLAYER_INVENTORY]: appraisalResult ? `已收购 · ${appraisalResult}` : '玩家库存',
      [ITEM_STATE.DISPLAY_CASE]: '陈列中',
      [ITEM_STATE.APPRAISING]: '鉴定中',
      [ITEM_STATE.RESEARCHING]: '研究中',
      [ITEM_STATE.DISMANTLING]: '拆解中',
      [ITEM_STATE.WORKSHOP_OUTPUT]: '工坊待领取',
      [ITEM_STATE.SOLD]: '已出售 · 交易完成',
      [ITEM_STATE.DISASSEMBLED]: '已拆解',
    }[item.state] || '状态未知');
    this.itemState.setText(status).setColor(
      [ITEM_STATE.SOLD, ITEM_STATE.DISASSEMBLED].includes(item.state) ? '#a5cbb6' : '#e2b86f',
    );
  }

  text(x, y, value, size = 18, color = C.text, extra = {}) {
    return this.add.text(x, y, value, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color: `#${color.toString(16).padStart(6, '0')}`,
      lineSpacing: 5,
      ...extra,
    }).setOrigin(0, 0).setDepth(20);
  }

  panel(x, y, width, height, fill = C.panel, alpha = 0.93) {
    const g = this.add.graphics().setDepth(10);
    g.fillStyle(fill, alpha).fillRect(x, y, width, height);
    g.lineStyle(2, C.line, 0.95).strokeRect(x + 1, y + 1, width - 2, height - 2);
    g.lineStyle(1, 0x28343b, 0.9).strokeRect(x + 6, y + 6, width - 12, height - 12);
    return g;
  }

  drawHeader() {
    this.add.rectangle(W / 2, 30, W, 60, C.inkDeep, 0.96).setDepth(10);
    const g = this.add.graphics().setDepth(11);
    g.lineStyle(2, 0x73756b, 0.9).lineBetween(0, 59, W, 59);
    g.lineStyle(1, 0x302f2b, 1).lineBetween(0, 62, W, 62);

    this.text(26, 15, '香霖堂', 23, C.paper, { fontStyle: 'bold' });
    this.text(169, 19, `第 ${ECONOMY.day} 天`, 18, C.text);
    this.text(365, 20, `来客 ${String(ECONOMY.visitorsToday).padStart(2, '0')} / ${String(ECONOMY.visitorLimit).padStart(2, '0')}`, 16, C.muted);

    this.add.rectangle(926, 30, 1, 28, 0x6c6e67, 0.8).setDepth(12);
    this.text(958, 20, '余额', 15, C.muted);
    this.cashText = this.text(1012, 16, `${this.tradeService.balance.toLocaleString('zh-CN')} 円`, 20, C.amber, { fontStyle: 'bold' });
    this.text(1155, 20, `租金 ${ECONOMY.rentDays} 天`, 16, C.text);
  }

  createRoomNavigation() {
    this.roomLayer = this.add.container(0, 0).setDepth(29).setVisible(false);
    this.roomTabs = [];
    const tabs = [
      { id: 'shop', label: '店铺' },
      { id: 'workshop', label: '工坊' },
      { id: 'research', label: '研究室' },
    ];
    tabs.forEach((tab, index) => {
      const x = 515 + index * 102;
      const y = 9;
      const width = tab.id === 'research' ? 92 : 82;
      const graphics = this.add.graphics().setDepth(30);
      const label = this.text(x + width / 2, y + 8, tab.label, 14, C.muted, { fontStyle: 'bold' }).setOrigin(0.5, 0);
      label.setDepth(31);
      const zone = this.add.zone(x, y, width, 42).setOrigin(0).setDepth(32)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.setRoom(tab.id));
      this.roomTabs.push({ ...tab, x, y, width, height: 42, graphics, label, zone });
    });
    this.paintRoomTabs();
  }

  paintRoomTabs() {
    for (const tab of this.roomTabs || []) {
      const active = this.activeRoom === tab.id;
      tab.graphics.clear();
      tab.graphics.fillStyle(active ? 0x35433c : 0x171e22, active ? 1 : 0.92)
        .fillRect(tab.x, tab.y, tab.width, tab.height);
      tab.graphics.lineStyle(active ? 2 : 1, active ? C.amber : 0x525d5b, 1)
        .strokeRect(tab.x + 0.5, tab.y + 0.5, tab.width - 1, tab.height - 1);
      tab.label.setColor(`#${(active ? C.paper : C.muted).toString(16).padStart(6, '0')}`);
    }
  }

  setRoom(room) {
    this.activeRoom = room;
    this.roomLayer.setVisible(room !== 'shop');
    if (room === 'shop') this.roomLayer.removeAll(true);
    this.paintRoomTabs();
    if (room === 'workshop') this.renderWorkshopRoom();
    if (room === 'research') this.renderResearchRoom();
    this.updateState();
  }

  roomPanel(x, y, width, height, fill = C.panel, alpha = 0.96) {
    const g = this.add.graphics();
    g.fillStyle(fill, alpha).fillRect(x, y, width, height);
    g.lineStyle(2, C.line, 0.95).strokeRect(x + 1, y + 1, width - 2, height - 2);
    g.lineStyle(1, 0x28343b, 0.9).strokeRect(x + 6, y + 6, width - 12, height - 12);
    this.roomLayer.add(g);
    return g;
  }

  roomText(x, y, value, size = 17, color = C.text, extra = {}) {
    const text = this.add.text(x, y, value, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color: `#${color.toString(16).padStart(6, '0')}`,
      lineSpacing: 6,
      ...extra,
    }).setOrigin(0, 0);
    this.roomLayer.add(text);
    return text;
  }

  roomButton(x, y, width, height, label, enabled, onClick, accent = C.amber) {
    const g = this.add.graphics();
    const text = this.add.text(x + width / 2, y + height / 2, label, {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
    const paint = () => {
      g.clear();
      g.fillStyle(enabled ? 0x26352f : C.disabled, 1).fillRect(x, y, width, height);
      g.lineStyle(enabled ? 2 : 1, enabled ? accent : 0x454d4c, 1).strokeRect(x + 1, y + 1, width - 2, height - 2);
      text.setColor(enabled ? '#e8e0cd' : '#a8a798');
      if (enabled) zone.setInteractive({ useHandCursor: true });
      else zone.disableInteractive();
    };
    paint();
    zone.on('pointerdown', () => { if (enabled) onClick(); });
    this.roomLayer.add([g, text, zone]);
    return { setEnabled(value) { enabled = value; paint(); }, setLabel(value) { text.setText(value); } };
  }

  beginRoomFrame(title, subtitle) {
    this.roomLayer.removeAll(true);
    const backdrop = this.add.graphics();
    backdrop.fillStyle(0x0b1015, 0.985).fillRect(0, 64, W, H - 64);
    this.roomLayer.add(backdrop);
    const blocker = this.add.zone(0, 64, W, H - 64).setOrigin(0).setInteractive();
    blocker.on('pointerdown', (_pointer, _x, _y, event) => event.stopPropagation());
    this.roomLayer.add(blocker);
    this.roomPanel(28, 80, 1224, 616, 0x11181d, 0.98);
    this.roomText(54, 96, title, 23, C.paper, { fontStyle: 'bold' });
    this.roomText(54, 128, subtitle, 13, C.muted);
    const rule = this.add.graphics();
    rule.lineStyle(1, 0x58625e, 0.85).lineBetween(54, 153, 1225, 153);
    this.roomLayer.add(rule);
  }

  renderWorkshopRoom() {
    this.beginRoomFrame('河童工坊', '把收来的异物拆解成可用零件。研究过物件后，会多回收一份精密部件。');
    this.roomPanel(54, 170, 535, 490, 0x141b20, 0.98);
    this.roomText(78, 187, '回收炉 · K-02', 18, C.paper, { fontStyle: 'bold' });
    this.roomText(78, 216, '河童式改造炉 / 手动进料', 12, C.muted);
    this.roomLayer.add(this.add.image(322, 423, 'kappa-furnace').setDisplaySize(434, 406));
    this.roomText(78, 630, '检修备注：炉门关闭后再拨动泄压阀。', 12, C.muted);

    this.roomPanel(612, 170, 614, 490, 0x151c22, 0.98);
    this.roomText(640, 192, '拆解作业单', 18, C.paper, { fontStyle: 'bold' });
    this.roomText(640, 232, '投入物', 12, C.muted);
    this.roomText(786, 229, '旧怀表  × 1', 17, C.text);
    this.roomText(640, 278, '当前状态', 12, C.muted);
    const watchAvailable = this.stock.some((item) => item.definitionId === 'watch'
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
    let status = '储物柜中没有旧怀表';
    let statusColor = C.red;
    if (this.furnaceBusy) { status = '炉温上升 · 正在拆解'; statusColor = C.amber; }
    else if (this.furnaceUsed) {
      status = this.pendingOutputs.length ? '加工完成 · 有产物待领取' : '本次演示的回收作业已完成';
      statusColor = C.mint;
    }
    else if (watchAvailable) { status = '材料已就位 · 可以开始'; statusColor = C.mint; }
    this.roomText(786, 275, status, 16, statusColor);
    this.roomText(640, 328, '预计产物', 12, C.muted);
    this.roomText(786, 325, this.researchComplete ? '精密发条 + 旧齿轮' : '旧齿轮', 16, C.text);
    this.roomText(640, 371, '研究加成', 12, C.muted);
    this.roomText(786, 368, this.researchComplete ? '已解锁 · 多回收一份精密发条' : '未解锁 · 前往研究室分析怀表', 13, this.researchComplete ? C.mint : C.muted);
    const line = this.add.graphics();
    line.lineStyle(1, 0x505b59, 0.8).lineBetween(640, 415, 1198, 415);
    this.roomLayer.add(line);
    this.roomText(640, 437, this.furnaceBusy
      ? '拆解需要一点时间。离开工坊后，作业仍会继续。'
      : '拆解会消耗怀表。产物进不了储物柜时会留在工坊，之后可再领取。', 13, C.muted);
    this.roomText(640, 489, `待领取产物：${this.pendingOutputs.length} 件`, 14, this.pendingOutputs.length ? C.amber : C.muted);

    this.roomButton(640, 545, 258, 56, this.furnaceBusy ? '拆解中…' : '开始拆解',
      watchAvailable && !this.furnaceBusy && !this.furnaceUsed, () => this.startFurnace(), C.amber);
    this.roomButton(914, 545, 284, 56, this.pendingOutputs.length ? '领取产物' : '暂无待领取产物',
      this.pendingOutputs.length > 0, () => {
        this.tryStorePendingOutputs();
        this.renderWorkshopRoom();
        this.showToast(this.pendingOutputs.length ? '储物柜仍无足够空格 · 产物留在工坊' : '产物已收进储物柜', 1900);
      }, C.mint);
    this.roomText(640, 620, `储物柜占用 ${this.countCells(this.stock)} / ${STOCK_GRID.columns * STOCK_GRID.rows} 格`, 12, C.muted);
  }

  renderResearchRoom() {
    this.beginRoomFrame('研究室', '记录异物的来历与结构。完成研究后会积累洞察并解锁配方，样本仍留在储物柜。');
    this.roomPanel(74, 177, 1132, 454, 0x151c22, 0.98);
    this.roomText(108, 205, '课题 K-01', 13, C.amber, { fontStyle: 'bold' });
    this.roomText(108, 238, '旧式怀表的异常走时', 25, C.paper, { fontStyle: 'bold' });
    this.roomText(108, 292, '灵梦说它偶尔停摆。拆开后发现，齿轮并非磨损，而是被一种陌生的灵力扰乱。', 15, C.text);
    this.roomText(108, 326, '先记录擒纵结构，再交给回收炉处理，可以保留下仍有弹性的精密发条。', 15, C.text);
    const rule = this.add.graphics();
    rule.lineStyle(1, 0x505b59, 0.8).lineBetween(108, 374, 1167, 374);
    this.roomLayer.add(rule);
    this.roomText(108, 402, '样本', 12, C.muted);
    this.roomText(256, 398, '旧怀表 × 1（留在储物柜，不会被研究消耗）', 15, C.text);
    this.roomText(108, 447, '研究结果', 12, C.muted);
    this.roomText(256, 443, this.researchComplete ? '已完成 · 洞察 +1 · 解锁精密回收配方' : '记录怀表内部结构，解锁工坊的精密回收配方', 15, this.researchComplete ? C.mint : C.text);
    this.roomText(108, 492, '当前洞察', 12, C.muted);
    this.roomText(256, 488, `${this.insight} 点`, 16, C.amber, { fontStyle: 'bold' });
    const canResearch = !this.researchComplete && this.stock.some((item) => item.definitionId === 'watch'
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
    this.roomButton(846, 525, 320, 60, this.researchComplete ? '研究已完成' : '开始分析', canResearch,
      () => {
        const sample = this.stock.find((item) => item.definitionId === 'watch'
          && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
        if (!sample) return;
        this.itemStore.transition(sample, ITEM_STATE.RESEARCHING, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
        if (this.appraisalItem === sample) this.renderAppraisalRecord();
        this.itemStore.transition(sample, ITEM_STATE.PLAYER_INVENTORY, { expectedState: ITEM_STATE.RESEARCHING });
        if (this.appraisalItem === sample) this.renderAppraisalRecord();
        this.researchComplete = true;
        this.insight += 1;
        this.renderResearchRoom();
        this.showToast('研究完成 · 精密回收配方已解锁', 2100);
        this.updateState();
      }, C.mint);
    this.roomText(108, 567, canResearch || this.researchComplete
      ? '研究样本仍会留在库存，可以继续交易或送往工坊。'
      : '先在店铺完成收购，再把旧怀表放入储物柜。', 13, C.muted);
  }

  startFurnace() {
    const watch = this.stock.find((item) => item.definitionId === 'watch'
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
    if (!watch || this.furnaceBusy || this.furnaceUsed) return;
    try {
      this.itemStore.transition(watch, ITEM_STATE.DISMANTLING, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
      if (this.appraisalItem === watch) this.renderAppraisalRecord();
    } catch {
      this.showToast('怀表状态已变化 · 无法开始拆解', 1800);
      return;
    }
    this.activeDismantlingItemId = watch.instanceId;
    this.renderStock();
    this.furnaceBusy = true;
    this.furnaceUsed = true;
    this.renderWorkshopRoom();
    this.showToast('回收炉启动 · 怀表已投入', 1700);
    this.updateState();
    this.furnaceTimer = this.time.delayedCall(3200, () => {
      this.furnaceTimer = null;
      this.furnaceBusy = false;
      const dismantledItem = this.itemStore.find(this.activeDismantlingItemId);
      if (!dismantledItem || dismantledItem.state !== ITEM_STATE.DISMANTLING) {
        this.activeDismantlingItemId = null;
        this.updateState();
        return;
      }
      this.itemStore.transition(dismantledItem, ITEM_STATE.DISASSEMBLED, {
        expectedState: ITEM_STATE.DISMANTLING,
        owner: null,
      });
      if (this.appraisalItem === dismantledItem) this.renderAppraisalRecord();
      this.activeDismantlingItemId = null;
      const outputIds = this.researchComplete ? ['precisionSpring', 'salvagedGear'] : ['salvagedGear'];
      for (const id of outputIds) {
        this.itemStore.create(id, {
          state: ITEM_STATE.WORKSHOP_OUTPUT,
          owner: ITEM_OWNER.PLAYER,
          acquiredAt: { day: ECONOMY.day, source: 'dismantling' },
        });
      }
      const stored = this.tryStorePendingOutputs();
      if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
      this.showToast(stored ? '回收完成 · 产物已归入储物柜' : '回收完成 · 储物柜无空位，产物暂存工坊', 2400);
      this.updateState();
    });
  }

  tryStorePendingOutputs() {
    let stored = false;
    for (let index = 0; index < this.pendingOutputs.length;) {
      const item = this.pendingOutputs[index];
      const placement = this.findFreePlacement(this.stock, item, STOCK_GRID);
      if (!placement) { index += 1; continue; }
      try {
        this.itemStore.transition(item, ITEM_STATE.PLAYER_INVENTORY, {
          expectedState: ITEM_STATE.WORKSHOP_OUTPUT,
          owner: ITEM_OWNER.PLAYER,
          column: placement.column,
          row: placement.row,
        });
        stored = true;
      } catch {
        index += 1;
      }
    }
    if (stored) this.renderStock();
    return stored;
  }

  drawAppraisalPanel() {
    this.panel(24, 91, 296, 278, 0x151a1d, 0.94);
    this.text(42, 106, '鉴定记录', 20, C.paper, { fontStyle: 'bold' });
    this.text(42, 136, '收件编号  K-0031', 13, C.muted);

    this.appraisalIconGraphics = this.add.graphics().setDepth(15);
    this.appraisalNameText = this.text(166, 169, this.itemName(this.customerWatchItem), 21, C.text, { fontStyle: 'bold' });
    this.text(166, 202, '持有人', 12, C.muted);
    this.appraisalOwnerText = this.text(166, 220, '博丽灵梦', 15, C.text);
    this.itemState = this.text(166, 247, '尚未鉴定', 14, C.amber);

    const rule = this.add.graphics().setDepth(14);
    rule.lineStyle(1, 0x535b58, 0.85).lineBetween(42, 291, 301, 291);
    this.text(42, 304, '客人说它走时偶尔会停。', 14, C.text);
    this.text(42, 333, '先验货，再决定要不要收。', 13, C.muted);
    this.setAppraisalItem(this.customerWatchItem);
  }

  drawConversation() {
    this.panel(388, 360, 490, 74, 0x10161a, 0.94);
    this.text(408, 371, '灵梦', 13, C.amber);
    this.dialogueText = this.text(408, 393, '门口传来脚步声，客人正走进店里……', 15, C.text);
  }

  createCustomerCharacter() {
    this.anims.create({
      key: 'customer-walk',
      frames: this.anims.generateFrameNumbers('reimu-customer', { start: 0, end: 3 }),
      frameRate: 7,
      repeat: -1,
    });
    this.customerSprite = this.add.sprite(-100, 314, 'reimu-customer', 0)
      .setOrigin(0.5, 0.5)
      .setScale(0.48)
      .setDepth(4)
      .setVisible(false);
  }

  startCustomerArrival() {
    if (this.customerTween) this.customerTween.stop();
    this.phase = 'arriving';
    this.customerState = 'arriving';
    this.customerWatch.setPosition(887, 398).setVisible(false).setActive(false).disableInteractive();
    this.customerSprite.setPosition(-100, 314).setFlipX(false).setVisible(true).setActive(true).play('customer-walk');
    this.dialogueText.setText('门口传来脚步声，客人正走进店里……');
    this.counterPrompt.setText('等待客人進店').setVisible(true);
    this.actionHint.setText('等靈夢走到櫃台前，再把她帶來的物品放上櫃台。');
    this.updateState();
    this.customerTween = this.tweens.add({
      targets: this.customerSprite,
      x: 400,
      y: 314,
      duration: 2500,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.customerTween = null;
        this.customerState = 'waiting';
        this.phase = 'presented';
        this.customerSprite.anims.stop();
        this.customerSprite.setFrame(1);
        this.customerWatch.setPosition(887, 398).setVisible(true).setActive(true)
          .setInteractive(new Phaser.Geom.Rectangle(0, 0, 94, 58), Phaser.Geom.Rectangle.Contains);
        this.input.setDraggable(this.customerWatch);
        this.counterPrompt.setText('把客人物品拖到此处').setVisible(true);
        this.dialogueText.setText('我想把这只旧表卖掉。把它放上议价柜台看看吧。');
        this.actionHint.setText('拖入客人物品后开启议价。');
        this.updateState();
      },
    });
  }

  departCustomer() {
    if (!this.customerSprite.visible || this.customerState === 'departing' || this.customerState === 'away') return;
    this.customerState = 'departing';
    this.customerWatch.setVisible(false).setActive(false).disableInteractive();
    this.counterPrompt.setVisible(false);
    this.customerSprite.setFlipX(true).play('customer-walk');
    this.actionHint.setText('交易已结束，灵梦正在离店。按 R 可重新演示。');
    this.updateState();
    this.customerTween = this.tweens.add({
      targets: this.customerSprite,
      x: -110,
      duration: 2200,
      ease: 'Sine.easeIn',
      onComplete: () => {
        this.customerTween = null;
        this.customerState = 'away';
        this.customerSprite.anims.stop();
        this.customerSprite.setVisible(false);
        this.updateState();
      },
    });
  }

  drawCounterItem() {
    const definition = this.itemDefinition(this.customerWatchItem);
    this.customerWatch = this.add.container(887, 398).setDepth(16);
    const g = this.add.graphics();
    g.fillStyle(0x20292d, 0.96).fillRect(0, 0, 94, 58);
    g.lineStyle(2, 0xb28a4c, 1).strokeRect(1, 1, 92, 56);
    this.drawWatchIcon(g, 29, 29, 0.47);
    this.customerWatch.add(g);
    this.customerWatch.add(this.add.text(53, 19, definition.name, {
      fontFamily: FONT, fontSize: '12px', color: '#e8e0cd',
    }).setDepth(17));
    this.customerWatch.setSize(94, 58)
      .setInteractive(new Phaser.Geom.Rectangle(0, 0, 94, 58), Phaser.Geom.Rectangle.Contains);
    this.customerWatch.setVisible(false).disableInteractive();
    this.customerWatch.setData('origin', { x: 887, y: 398 });
    this.customerWatch.setData('customerWatch', true);
    this.customerWatch.setData('itemInstanceId', this.customerWatchItem.instanceId);
  }

  drawInventory() {
    this.panel(24, 465, 690, 230, 0x10161b, 0.97);
    this.text(42, 478, '储物柜 · 网格库存', 17, C.paper, { fontStyle: 'bold' });
    this.text(224, 482, '物品按形状占格 · 滚轮旋转 / 中键翻面', 11, C.muted);
    this.stockCapacityText = this.text(574, 482, '', 11, C.amber, { align: 'right' }).setOrigin(1, 0);
    this.drawGridSurface(STOCK_GRID);
    this.stockCards = [];
    this.renderStock();
    this.text(42, 665, '拖放到空格整理；格子不足或重叠时会退回原位。', 11, C.muted);
  }

  renderStock() {
    for (const card of this.stockCards || []) card.destroy();
    this.stockCards = [];
    for (const item of this.stock) {
      if (!this.isSaleQuoted(item)) this.stockCards.push(this.createItemCard(item, STOCK_GRID, 'stock'));
    }
    if (this.stockCapacityText) {
      this.stockCapacityText.setText(`占用 ${this.countCells(this.stock)} / ${STOCK_GRID.columns * STOCK_GRID.rows} 格`);
    }
  }

  drawDisplayCase() {
    this.panel(726, 465, 230, 230, 0x10161b, 0.97);
    this.text(744, 478, '陈列柜', 17, C.paper, { fontStyle: 'bold' });
    this.text(744, 501, '按形状摆放 · 影响明日来客', 11, C.muted);
    this.drawGridSurface(DISPLAY_GRID);
    this.displayCards = [];
    this.renderDisplayCase();
    this.text(744, 665, '营业中调整，次日生效', 11, C.amber);
  }

  renderDisplayCase() {
    for (const card of this.displayCards || []) card.destroy();
    this.displayCards = [];
    for (const item of this.displayStock) {
      if (!this.isSaleQuoted(item)) this.displayCards.push(this.createItemCard(item, DISPLAY_GRID, 'display'));
    }
  }

  drawGridSurface(grid) {
    const g = this.add.graphics().setDepth(11);
    const stepX = grid.cellWidth + grid.gap;
    const stepY = grid.cellHeight + grid.gap;
    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const x = grid.x + column * stepX;
        const y = grid.y + row * stepY;
        g.fillStyle(0x171e22, 0.95).fillRect(x, y, grid.cellWidth, grid.cellHeight);
        g.lineStyle(1, 0x353e41, 0.95).strokeRect(x + 0.5, y + 0.5, grid.cellWidth - 1, grid.cellHeight - 1);
      }
    }
  }

  getFootprint(item) {
    return getItemFootprint(item);
  }

  countCells(items) {
    return items.reduce((total, item) => total + this.getFootprint(item).cells.length, 0);
  }

  gridStep(grid) {
    return { x: grid.cellWidth + grid.gap, y: grid.cellHeight + grid.gap };
  }

  getCellAt(x, y, grid) {
    const step = this.gridStep(grid);
    if (x < grid.x || y < grid.y) return null;
    const column = Math.floor((x - grid.x) / step.x);
    const row = Math.floor((y - grid.y) / step.y);
    if (column < 0 || column >= grid.columns || row < 0 || row >= grid.rows) return null;
    return { column, row };
  }

  canPlaceItem(items, item, column, row, grid, ignoreItem = null) {
    const footprint = this.getFootprint(item);
    if (column < 0 || row < 0 || column + footprint.width > grid.columns || row + footprint.height > grid.rows) return false;
    const occupied = new Set();
    for (const other of items) {
      if (other === ignoreItem) continue;
      const otherShape = this.getFootprint(other);
      for (const [x, y] of otherShape.cells) occupied.add(`${other.column + x},${other.row + y}`);
    }
    return footprint.cells.every(([x, y]) => !occupied.has(`${column + x},${row + y}`));
  }

  findFreePlacement(items, item, grid) {
    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        if (this.canPlaceItem(items, item, column, row, grid)) return { column, row };
      }
    }
    return null;
  }

  createItemCard(item, grid, zone) {
    const card = this.add.container(0, 0).setDepth(14);
    this.paintItemCard(card, item, grid);
    const step = this.gridStep(grid);
    const x = grid.x + item.column * step.x;
    const y = grid.y + item.row * step.y;
    card.setPosition(x, y);
    card.setData('itemCard', { zone, item });
    card.setData('origin', {
      zone, column: item.column, row: item.row,
      rotation: item.rotation || 0, flipped: Boolean(item.flipped),
    });
    this.input.setDraggable(card);
    return card;
  }

  paintItemCard(card, item, grid) {
    card.removeAll(true);
    const footprint = this.getFootprint(item);
    const step = this.gridStep(grid);
    const width = footprint.width * grid.cellWidth + (footprint.width - 1) * grid.gap;
    const height = footprint.height * grid.cellHeight + (footprint.height - 1) * grid.gap;
    const definition = this.itemDefinition(item);
    const fills = { pen: 0x3d382c, book: 0x46312e, crystal: 0x34334a, cup: 0x304047, fan: 0x413b2c, watch: 0x4a3d2b, gear: 0x3c4140, spring: 0x394840 };
    const strokes = { pen: 0xa88e5f, book: 0x9f7667, crystal: 0x8986be, cup: 0x729ba0, fan: 0xb29c6f, watch: 0xc0a166, gear: 0xbca06d, spring: 0x8eb49a };
    const g = this.add.graphics();
    for (const [column, row] of footprint.cells) {
      const x = column * step.x;
      const y = row * step.y;
      g.fillStyle(fills[definition.icon] || 0x353b3c, 0.98).fillRect(x + 1, y + 1, grid.cellWidth - 2, grid.cellHeight - 2);
      g.lineStyle(1, strokes[definition.icon] || 0x83877b, 1).strokeRect(x + 1.5, y + 1.5, grid.cellWidth - 3, grid.cellHeight - 3);
    }
    card.add(g);

    const small = grid === DISPLAY_GRID || height <= 34;
    const icon = this.add.graphics();
    const iconScale = height <= 34 ? 0.28 : Math.min(
      0.52,
      grid.cellWidth * footprint.width / 60 * 0.72,
      grid.cellHeight * footprint.height / 60 * 0.72,
    );
    const iconX = width / 2;
    const iconY = height <= 34 ? 9 : Math.max(footprint.height > 1 ? 13 : 9, height / 2 - 5);
    this.drawInventoryIcon(icon, definition.icon, iconX, iconY);
    icon.setScale(iconScale).setPosition(iconX * (1 - iconScale), iconY * (1 - iconScale));
    card.add(icon);

    const rectangular = footprint.cells.length === footprint.width * footprint.height;
    const sizeText = `${footprint.width}×${footprint.height}${rectangular ? '' : ` · ${footprint.cells.length}格`}`;
    const sizeLabel = this.add.text(width - 4, 3, sizeText, {
      fontFamily: FONT, fontSize: small ? '8px' : '9px', color: '#d3c7aa',
      backgroundColor: '#171d21', padding: { x: 2, y: 1 },
    }).setOrigin(1, 0);
    card.add(sizeLabel);
    const label = this.add.text(4, Math.max(3, height - 13), definition.name, {
      fontFamily: FONT, fontSize: small ? '9px' : '10px', color: '#f0e7d1',
      backgroundColor: '#11171d', padding: { x: 2, y: 0 },
    });
    card.add(label);

    const hitShape = (_shape, x, y) => {
      const column = Math.floor(x / step.x);
      const row = Math.floor(y / step.y);
      return x >= 0 && y >= 0
        && x - column * step.x < grid.cellWidth
        && y - row * step.y < grid.cellHeight
        && footprint.cells.some(([cellX, cellY]) => cellX === column && cellY === row);
    };
    card.setSize(width, height)
      .setInteractive(new Phaser.Geom.Rectangle(0, 0, width, height), hitShape);
  }

  rotateDraggedItem(direction) {
    const card = this.draggingItem;
    if (!card?.active) return;
    const data = card.getData('itemCard');
    if (!data) return;
    rotateItem(data.item, direction);
    this.paintItemCard(card, data.item, data.zone === 'display' ? DISPLAY_GRID : STOCK_GRID);
    card.setData('itemCard', data);
    this.showToast(`已旋转 · ${this.getFootprint(data.item).width}×${this.getFootprint(data.item).height} 格`, 900);
  }

  flipDraggedItem() {
    const card = this.draggingItem;
    if (!card?.active) return;
    const data = card.getData('itemCard');
    if (!data) return;
    flipItem(data.item);
    this.paintItemCard(card, data.item, data.zone === 'display' ? DISPLAY_GRID : STOCK_GRID);
    card.setData('itemCard', data);
    this.showToast('已翻面', 900);
  }

  handleInventoryDrop(x, y, card) {
    const data = card.getData('itemCard');
    const item = data.item;
    const origin = card.getData('origin');
    if (x >= 970 && x <= 1256 && y >= 465 && y <= 695) {
      if (this.phase !== 'presented') {
        this.restoreItemToOrigin(data);
        return;
      }
      const reservation = this.tradeService.quoteSale(item, ECONOMY.saleOffer);
      if (!reservation.ok) {
        this.restoreItemToOrigin(data);
        this.showToast('物品状态已变化 · 无法准备出售', 1700);
        return;
      }
      this.activeSaleItem = reservation.item;
      this.activeSaleOrigin = {
        ...reservation.origin,
        zone: data.zone,
        instanceId: item.instanceId,
      };
      this.phase = 'sellPrepared';
      this.customerWatch.setVisible(false).disableInteractive();
      this.counterPrompt.setVisible(false);
      this.setAppraisalItem(item);
      this.estimateText.setText(`${ECONOMY.saleOffer.toLocaleString('zh-CN')} 円`).setColor('#e2b86f');
      this.offerText.setText(`${ECONOMY.saleOffer.toLocaleString('zh-CN')} 円`).setColor('#e2b86f');
      this.dialogueText.setText(`灵梦：这件${this.itemName(item)}我愿意按柜台价买下。`);
      this.actionHint.setText('物品已上柜，交易还未完成；确认出售后才会入账。');
      this.createSaleCounterCard(item);
      this.renderGrid(data.zone);
      this.showToast('自有商品已放上议价柜台 · 尚未成交', 2100);
      this.updateState();
      return;
    }
    const targetZone = x >= 726 && x <= 956 && y >= 465 && y <= 695 ? 'display'
      : x >= 24 && x <= 714 && y >= 465 && y <= 695 ? 'stock' : null;
    if (!targetZone) {
      this.restoreItemToOrigin(data);
      return;
    }
    const targetGrid = targetZone === 'display' ? DISPLAY_GRID : STOCK_GRID;
    const targetItems = this.getZoneItems(targetZone);
    const cell = this.getCellAt(x, y, targetGrid);
    if (!cell) {
      this.restoreItemToOrigin(data);
      this.showToast('请把物品放到网格内', 1400);
      return;
    }
    const ignoreItem = targetZone === data.zone ? item : null;
    if (!this.canPlaceItem(targetItems, item, cell.column, cell.row, targetGrid, ignoreItem)) {
      this.restoreItemToOrigin(data);
      this.showToast('空间不足或与其他物品重叠 · 已退回原位', 1700);
      return;
    }
    if (targetZone !== data.zone) {
      const nextState = targetZone === 'display' ? ITEM_STATE.DISPLAY_CASE : ITEM_STATE.PLAYER_INVENTORY;
      try {
        this.itemStore.transition(item, nextState, {
          expectedState: item.state,
          column: cell.column,
          row: cell.row,
        });
      } catch {
        this.restoreItemToOrigin(data);
        this.showToast('物品状态已变化 · 已退回原位', 1700);
        return;
      }
    } else {
      item.column = cell.column;
      item.row = cell.row;
    }
    this.renderGrid(data.zone);
    this.renderGrid(targetZone);
    if (targetZone !== data.zone) {
      this.showToast(targetZone === 'display' ? '已放入陈列柜 · 明日客流将参考商品类别' : '商品已收回储物柜 · 次日客流会随陈列调整', 2100);
    }
  }

  getZoneItems(zone) {
    return zone === 'display' ? this.displayStock : this.stock;
  }

  restoreItemToOrigin(data) {
    const origin = this.draggingItem?.getData('origin');
    if (origin) {
      data.item.column = origin.column;
      data.item.row = origin.row;
      data.item.rotation = origin.rotation;
      data.item.flipped = origin.flipped;
    }
    this.renderGrid(data.zone);
  }

  renderGrid(zone) {
    if (zone === 'display') this.renderDisplayCase();
    else this.renderStock();
  }

  createSaleCounterCard(item) {
    if (this.saleCounterCard) this.saleCounterCard.destroy();
    const card = this.add.container(990, 516).setDepth(16);
    const bg = this.add.graphics();
    bg.fillStyle(0x20292d, 1).fillRect(0, 0, 94, 58);
    bg.lineStyle(1, 0xb28a4c, 1).strokeRect(1, 1, 92, 56);
    card.add(bg);
    const icon = this.add.graphics();
    const definition = this.itemDefinition(item);
    this.drawInventoryIcon(icon, definition.icon, 27, 29);
    icon.setScale(0.47).setPosition(27 * 0.53, 29 * 0.53);
    card.add(icon);
    card.add(this.add.text(52, 20, definition.name, {
      fontFamily: FONT, fontSize: '10px', color: '#e8e0cd',
    }));
    this.saleCounterCard = card;
  }

  drawTradePanel() {
    this.panel(970, 465, 286, 230, 0x141a1e, 0.97);
    this.text(988, 478, '议价柜台', 17, C.paper, { fontStyle: 'bold' });
    this.text(1167, 481, '待交易', 11, C.muted);

    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x20292d, 1).fillRect(988, 510, 250, 70);
    g.lineStyle(1, 0x7e7257, 1).strokeRect(989, 511, 248, 68);
    this.counterPrompt = this.text(1000, 536, '把客人物品拖到此处', 11, C.muted);
    this.text(1090, 520, '估价', 10, C.muted);
    this.estimateText = this.text(1133, 518, '——', 13, C.text);
    this.text(1090, 550, '收购报价', 10, C.muted);
    this.offerText = this.text(1133, 548, '——', 13, C.text);

    this.actionButtons = [];
    const actions = [
      { id: 'inspect', label: '鉴定', accent: C.mint },
      { id: 'buy', label: '确认收购', accent: C.amber },
      { id: 'decline', label: '婉拒', accent: C.red },
    ];
    const x0 = 988;
    const y = 595;
    const width = 78;
    const gap = 8;
    actions.forEach((action, index) => {
      const x = x0 + index * (width + gap);
      const graphics = this.add.graphics().setDepth(16);
      const label = this.text(x, y + 12, action.label, action.id === 'buy' ? 12 : 14, C.text, { fontStyle: 'bold' }).setOrigin(0.5, 0);
      label.setX(x + width / 2);
      const zone = this.add.zone(x, y, width, 54).setOrigin(0, 0).setDepth(18)
        .setInteractive({ useHandCursor: true });
      const button = { ...action, x, y, width, height: 54, graphics, label, zone, enabled: false };
      zone.on('pointerover', () => {
        if (button.enabled) {
          this.focusedAction = index;
          this.paintActions();
        }
      });
      zone.on('pointerdown', () => {
        this.focusedAction = index;
        this.activate(action.id);
      });
      this.actionButtons.push(button);
    });

    this.actionHint = this.text(988, 652, '拖入客人物品后开启议价。', 11, C.muted);
    const resetZone = this.add.zone(1222, 478, 22, 25).setOrigin(0).setDepth(18)
      .setInteractive({ useHandCursor: true });
    this.text(1221, 482, 'R', 12, C.muted).setDepth(19);
    resetZone.on('pointerdown', () => this.resetDeal());
  }

  drawToast() {
    this.toastGraphics = this.add.graphics().setDepth(27);
    this.toastText = this.text(640, 448, '', 13, C.paper, { align: 'center' }).setOrigin(0.5, 0.5).setDepth(28);
    this.toastText.setAlpha(0);
  }

  drawWatchIcon(g, cx, cy, scale = 1) {
    const r = 25 * scale;
    g.lineStyle(Math.max(2, 4 * scale), 0x2c2118, 1).strokeCircle(cx, cy, r + 2 * scale);
    g.fillStyle(0xb28a4c, 1).fillCircle(cx, cy, r + 1 * scale);
    g.fillStyle(0xe6d5aa, 1).fillCircle(cx, cy, r - 3 * scale);
    g.lineStyle(Math.max(1, 1.4 * scale), 0x624d31, 1).strokeCircle(cx, cy, r - 3 * scale);
    g.lineStyle(Math.max(1, 2 * scale), 0x4a3828, 1);
    g.lineBetween(cx, cy, cx, cy - 14 * scale);
    g.lineBetween(cx, cy, cx + 12 * scale, cy + 5 * scale);
    g.fillStyle(0x4a3828, 1).fillCircle(cx, cy, 2 * scale);
    g.lineStyle(Math.max(2, 3 * scale), 0xb28a4c, 1).strokeCircle(cx + 1 * scale, cy - 30 * scale, 6 * scale);
    g.lineStyle(Math.max(1, 2 * scale), 0xb28a4c, 1).lineBetween(cx + 1 * scale, cy - 24 * scale, cx + 1 * scale, cy - 20 * scale);
  }

  drawInventoryIcon(g, type, cx, cy) {
    const ink = 0x29251f;
    switch (type) {
      case 'pen':
        g.lineStyle(7, ink, 1).lineBetween(cx - 22, cy + 21, cx + 21, cy - 22);
        g.lineStyle(4, 0xd8c391, 1).lineBetween(cx - 18, cy + 18, cx + 17, cy - 17);
        g.fillStyle(0xb28a4c, 1).fillTriangle(cx + 20, cy - 23, cx + 26, cy - 29, cx + 24, cy - 18);
        break;
      case 'cup':
        g.fillStyle(0xd7d1bd, 1).fillRoundedRect(cx - 22, cy - 17, 40, 37, 4);
        g.lineStyle(5, 0xd7d1bd, 1).strokeCircle(cx + 20, cy, 10);
        g.fillStyle(0x527682, 1).fillRect(cx - 15, cy - 10, 24, 5);
        g.lineStyle(2, 0x527682, 1).lineBetween(cx - 13, cy + 3, cx + 10, cy + 3);
        break;
      case 'book':
        g.fillStyle(0x704943, 1).fillRect(cx - 24, cy - 24, 49, 48);
        g.fillStyle(0xd2bd8e, 1).fillRect(cx - 17, cy - 17, 35, 34);
        g.lineStyle(2, 0x8c6949, 1).lineBetween(cx - 11, cy - 9, cx + 11, cy - 9);
        g.lineStyle(2, 0x8c6949, 1).lineBetween(cx - 11, cy - 1, cx + 11, cy - 1);
        break;
      case 'crystal':
        g.fillStyle(0x8f8dd0, 1).fillTriangle(cx, cy - 29, cx - 22, cy + 17, cx + 22, cy + 17);
        g.fillStyle(0xb4b1ec, 1).fillTriangle(cx, cy - 29, cx + 3, cy + 17, cx + 22, cy + 17);
        g.fillStyle(0x665e9d, 1).fillTriangle(cx - 22, cy + 17, cx + 22, cy + 17, cx + 14, cy + 26);
        break;
      case 'fan':
        g.fillStyle(0xcbb98c, 1).fillTriangle(cx, cy + 20, cx - 28, cy - 15, cx + 28, cy - 15);
        g.lineStyle(2, 0x7b563a, 1);
        for (let i = -2; i <= 2; i++) g.lineBetween(cx, cy + 18, cx + i * 10, cy - 14);
        break;
      case 'watch':
        this.drawWatchIcon(g, cx, cy, 0.82);
        break;
      case 'gear':
        g.lineStyle(5, 0xc0a166, 1).strokeCircle(cx, cy, 18);
        g.lineStyle(3, 0x403326, 1).strokeCircle(cx, cy, 7);
        for (let i = 0; i < 8; i += 1) {
          const angle = (Math.PI * 2 * i) / 8;
          g.lineStyle(4, 0xc0a166, 1).lineBetween(cx + Math.cos(angle) * 19, cy + Math.sin(angle) * 19, cx + Math.cos(angle) * 25, cy + Math.sin(angle) * 25);
        }
        break;
      case 'spring':
        g.lineStyle(5, 0x9bbd9e, 1);
        for (let i = 0; i < 5; i += 1) {
          const y = cy - 22 + i * 11;
          g.lineBetween(cx - 13, y, cx + 13, y + 6);
          g.lineBetween(cx + 13, y + 6, cx - 13, y + 11);
        }
        break;
      default:
        g.lineStyle(2, 0x555e5d, 1).strokeRect(cx - 22, cy - 22, 44, 44);
        g.lineStyle(2, 0x555e5d, 1).lineBetween(cx - 13, cy, cx + 13, cy);
        break;
    }
  }

  createActions() {
    this.input.on('pointerdown', () => this.game.canvas.focus({ preventScroll: true }));
    this.input.keyboard.on('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.setRoom('shop');
        return;
      }
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        this.setRoom(({ 1: 'shop', 2: 'workshop', 3: 'research' })[event.key]);
        return;
      }
      if (this.draggingItem && ['q', 'e', 'f'].includes(event.key.toLowerCase())) {
        event.preventDefault();
        if (event.key.toLowerCase() === 'q') this.rotateDraggedItem(-1);
        if (event.key.toLowerCase() === 'e') this.rotateDraggedItem(1);
        if (event.key.toLowerCase() === 'f') this.flipDraggedItem();
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const direction = event.key === 'ArrowLeft' ? -1 : 1;
        let candidate = this.focusedAction;
        for (let i = 0; i < this.actionButtons.length; i += 1) {
          candidate = (candidate + direction + this.actionButtons.length) % this.actionButtons.length;
          if (this.actionButtons[candidate].enabled) {
            this.focusedAction = candidate;
            break;
          }
        }
        this.paintActions();
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const button = this.actionButtons[this.focusedAction];
        if (button?.enabled) this.activate(button.id);
      }
      if (event.key.toLowerCase() === 'r') this.resetDeal();
    });
  }

  activate(id) {
    if (id === 'inspect' && this.phase === 'prepared') {
      const item = this.customerWatchItem;
      if (item.state !== ITEM_STATE.PENDING_PURCHASE) return;
      this.itemStore.transition(item, ITEM_STATE.APPRAISING, { expectedState: ITEM_STATE.PENDING_PURCHASE });
      this.setAppraisalItem(item);
      this.itemStore.transition(item, ITEM_STATE.PENDING_PURCHASE, {
        expectedState: ITEM_STATE.APPRAISING,
        quality: 'standard',
        condition: 0.32,
        appraisal: { status: 'appraised', authenticity: 'authentic', notes: ['真品', '走时略慢'] },
      });
      this.renderAppraisalRecord();
      this.phase = 'appraised';
      this.estimateText.setText(`${ECONOMY.watchEstimate.toLocaleString('zh-CN')} 円`).setColor('#e2b86f');
      this.offerText.setText(`${ECONOMY.watchBuyOffer.toLocaleString('zh-CN')} 円`).setColor('#e2b86f');
      this.dialogueText.setText(`灵梦：${ECONOMY.watchBuyOffer.toLocaleString('zh-CN')} 円的话，我就把它卖给你。`);
      this.actionHint.setText('核对报价后确认收购；成交前可以婉拒。');
      this.showToast('鉴定完成 · 确认为真品', 1800);
    } else if (id === 'buy' && this.phase === 'appraised') {
      const item = this.customerWatchItem;
      if (this.tradeService.balance < ECONOMY.watchBuyOffer) {
        this.showToast('余额不足 · 交易未提交', 1900);
        this.updateState();
        return;
      }
      const placement = this.findFreePlacement(this.stock, item, STOCK_GRID);
      if (!placement) {
        this.showToast('储物柜没有可用空间 · 怀表仍在柜台', 2000);
        this.updateState();
        return;
      }
      const result = this.tradeService.purchase({
        itemOrId: item.instanceId,
        price: ECONOMY.watchBuyOffer,
        placement,
        canPlace: (_candidate, point) => this.canPlaceItem(this.stock, item, point.column, point.row, STOCK_GRID),
        acquiredAt: { day: ECONOMY.day, source: 'customer_purchase' },
      });
      if (!result.ok) {
        const message = result.reason === 'insufficient-funds' ? '余额不足 · 交易未提交'
          : result.reason === 'inventory-full' ? '储物柜没有可用空间 · 怀表仍在柜台'
            : '交易状态已变化 · 请重新确认';
        this.showToast(message, 2000);
        this.updateState();
        return;
      }
      this.phase = 'bought';
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 円`);
      this.renderAppraisalRecord();
      this.dialogueText.setText('森近霖之助：收下了，修好以后再上架。');
      this.actionHint.setText('成交后怀表进入储物柜。');
      this.renderStock();
      this.customerWatch.setVisible(false).disableInteractive();
      this.departCustomer();
      this.showToast(`收购成功 · 余额减少 ${ECONOMY.watchBuyOffer.toLocaleString('zh-CN')} 円`, 2200);
    } else if (id === 'buy' && this.phase === 'sellPrepared' && this.activeSaleItem) {
      const item = this.activeSaleItem;
      const result = this.tradeService.sell(item.instanceId, ECONOMY.saleOffer);
      if (!result.ok) {
        this.showToast('物品状态已变化 · 出售未提交', 1900);
        this.updateState();
        return;
      }
      const soldZone = this.activeSaleOrigin?.zone;
      this.phase = 'sold';
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 円`);
      this.renderAppraisalRecord();
      this.dialogueText.setText(`灵梦：成交，我收下这件${this.itemName(item)}了。`);
      this.actionHint.setText('交易已完成，货品离开库存。按 R 重置试玩。');
      this.saleCounterCard?.destroy();
      this.saleCounterCard = null;
      this.activeSaleItem = null;
      this.activeSaleOrigin = null;
      this.renderGrid(soldZone);
      this.departCustomer();
      this.showToast(`出售成功 · 收入增加 ${ECONOMY.saleOffer.toLocaleString('zh-CN')} 円`, 2200);
    } else if (id === 'decline' && (this.phase === 'prepared' || this.phase === 'appraised')) {
      if (this.customerWatchItem.state === ITEM_STATE.PENDING_PURCHASE) {
        this.itemStore.transition(this.customerWatchItem, ITEM_STATE.CUSTOMER_HELD, {
          expectedState: ITEM_STATE.PENDING_PURCHASE,
          owner: ITEM_OWNER.CUSTOMER_REIMU,
        });
      }
      this.phase = 'declined';
      this.setAppraisalItem(this.customerWatchItem);
      this.dialogueText.setText('灵梦：好吧，我再去问问别家。');
      this.actionHint.setText('交易已结束。');
      this.departCustomer();
      this.showToast('已婉拒 · 没有发生金钱变化', 2000);
    } else if (id === 'decline' && this.phase === 'sellPrepared' && this.activeSaleItem) {
      const origin = this.activeSaleOrigin;
      const item = this.activeSaleItem;
      const result = this.tradeService.cancelSale(item.instanceId, origin);
      if (!result.ok) {
        this.showToast('暂时无法安全撤回 · 商品仍保留在柜台', 1900);
        this.updateState();
        return;
      }
      this.activeSaleItem = null;
      this.activeSaleOrigin = null;
      this.saleCounterCard?.destroy();
      this.saleCounterCard = null;
      this.phase = 'presented';
      this.customerWatch.setPosition(887, 398).setVisible(true).setActive(true)
        .setInteractive(new Phaser.Geom.Rectangle(0, 0, 94, 58), Phaser.Geom.Rectangle.Contains);
      this.input.setDraggable(this.customerWatch);
      this.counterPrompt.setText('把客人物品拖到此处').setVisible(true);
      this.setAppraisalItem(this.customerWatchItem);
      this.estimateText.setText('——').setColor('#e8e0cd');
      this.offerText.setText('——').setColor('#e8e0cd');
      this.dialogueText.setText('灵梦：好吧，这件商品先放回去。我的旧表还想请你看看。');
      this.actionHint.setText('左侧物品回到储物柜。也可以拖客人的怀表上柜。');
      this.activeSaleItem = null;
      this.renderStock();
      this.renderDisplayCase();
      this.showToast('已撤回商品 · 物品回到储物柜', 1900);
    }
    this.updateState();
  }

  resetDeal() {
    this.furnaceTimer?.remove(false);
    this.furnaceTimer = null;
    this.initializeItems();
    this.researchComplete = false;
    this.insight = 0;
    this.furnaceBusy = false;
    this.furnaceUsed = false;
    this.activeDismantlingItemId = null;
    this.setRoom('shop');
    this.phase = 'presented';
    this.activeSaleItem = null;
    this.activeSaleOrigin = null;
    this.saleCounterCard?.destroy();
    this.saleCounterCard = null;
    this.customerWatch.setData('itemInstanceId', this.customerWatchItem.instanceId);
    this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 円`);
    this.setAppraisalItem(this.customerWatchItem);
    this.estimateText.setText('——').setColor('#e8e0cd');
    this.offerText.setText('——').setColor('#e8e0cd');
    this.renderStock();
    this.renderDisplayCase();
    this.startCustomerArrival();
    this.showToast('店面已复位 · 灵梦从店门口进场', 1900);
  }

  updateState() {
    for (const button of this.actionButtons) {
      if (button.id === 'inspect') button.enabled = this.phase === 'prepared';
      if (button.id === 'buy') {
        const watchFits = this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE
          && this.findFreePlacement(this.stock, this.customerWatchItem, STOCK_GRID) !== null;
        button.enabled = (this.phase === 'appraised' && this.tradeService.balance >= ECONOMY.watchBuyOffer && watchFits)
      || (this.phase === 'sellPrepared' && this.activeSaleItem && this.isSaleQuoted(this.activeSaleItem));
      }
      if (button.id === 'decline') button.enabled = this.phase === 'prepared' || this.phase === 'appraised' || this.phase === 'sellPrepared';
      if (button.id === 'buy') button.label.setText(this.activeSaleItem ? '确认出售' : '确认收购');
      if (button.id === 'decline') button.label.setText(this.activeSaleItem ? '撤回商品' : '婉拒');
    }
    if (!this.actionButtons[this.focusedAction]?.enabled) {
      const firstEnabled = this.actionButtons.findIndex((button) => button.enabled);
      this.focusedAction = firstEnabled >= 0 ? firstEnabled : 0;
    }
    this.paintActions();
    const live = document.getElementById('game-status');
    if (live) live.textContent = this.describeState();
  }

  describeState() {
    const phaseText = {
      arriving: '客人正从店门口走向柜台。',
      presented: '客人带来旧式怀表，请拖到议价柜台。',
      prepared: '旧式怀表已放上议价柜台，尚未成交。',
      appraised: `鉴定为真品，估价${ECONOMY.watchEstimate.toLocaleString('zh-CN')}円，收购报价${ECONOMY.watchBuyOffer.toLocaleString('zh-CN')}円。`,
      sellPrepared: `库存商品${this.activeSaleItem ? this.itemName(this.activeSaleItem) : ''}已放上议价柜台，尚未出售。`,
      sold: `库存商品已售出，余额为 ${this.tradeService.balance} 円。`,
      bought: '已收购旧式怀表，余额为 ' + this.tradeService.balance + ' 円。',
      declined: '已婉拒这笔交易，没有发生金钱变化。',
    };
    const customerText = {
      arriving: '博丽灵梦正在进店。',
      waiting: '博丽灵梦在柜台前等待。',
      departing: '博丽灵梦正在离店。',
      away: '博丽灵梦已离店。',
    }[this.customerState] || '店铺营业中。';
    const researchText = this.researchComplete ? '怀表研究已完成。' : '怀表研究尚未完成。';
    const workshopText = this.furnaceBusy ? '回收炉正在加工。'
      : this.pendingOutputs.length ? `工坊暂存 ${this.pendingOutputs.length} 件产物。` : '';
    return `第 ${ECONOMY.day} 天，余额 ${this.tradeService.balance} 円。${customerText}${phaseText[this.phase]}${researchText}${workshopText}`;
  }

  paintActions() {
    if (!this.actionButtons) return;
    for (let i = 0; i < this.actionButtons.length; i += 1) {
      const button = this.actionButtons[i];
      const focused = i === this.focusedAction && button.enabled;
      const fill = !button.enabled ? C.disabled : focused ? 0x334943 : 0x20292d;
      const stroke = !button.enabled ? 0x454d4c : focused ? button.accent : 0x68716f;
      const color = !button.enabled ? C.muted : focused ? C.text : button.accent;
      button.graphics.clear();
      button.graphics.fillStyle(fill, 1).fillRect(button.x, button.y, button.width, button.height);
      button.graphics.lineStyle(focused ? 3 : 1, stroke, 1).strokeRect(button.x + 1, button.y + 1, button.width - 2, button.height - 2);
      button.label.setColor(`#${color.toString(16).padStart(6, '0')}`);
      if (button.enabled) button.zone.setInteractive({ useHandCursor: true });
      else button.zone.disableInteractive();
    }
  }

  showToast(message, duration) {
    this.toastGraphics.clear();
    this.toastGraphics.fillStyle(0x10161b, 0.97).fillRect(486, 440, 308, 26);
    this.toastGraphics.lineStyle(1, 0x8b7751, 1).strokeRect(487, 441, 306, 24);
    this.toastText.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.toastText);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: duration, duration: 260, ease: 'Linear' });
  }

  bindInput() {
    this.input.keyboard.enabled = true;
    this.input.setDefaultCursor('default');
    this.input.on('dragstart', (_pointer, gameObject) => {
      if (gameObject.getData('itemCard')) {
        this.draggingItem = gameObject;
        gameObject.setDepth(24);
      }
    });
    this.input.on('drag', (_pointer, gameObject, dragX, dragY) => {
      if (gameObject === this.customerWatch && this.phase !== 'presented') return;
      if (gameObject === this.customerWatch || gameObject.getData('itemCard')) {
        gameObject.setPosition(dragX, dragY);
      }
    });
    this.input.on('wheel', (_pointer, _objects, _deltaX, deltaY) => {
      if (this.draggingItem && deltaY !== 0) this.rotateDraggedItem(deltaY > 0 ? 1 : -1);
    });
    this.input.on('pointerdown', (pointer) => {
      if (this.draggingItem && pointer.middleButtonDown()) this.flipDraggedItem();
    });
    this.input.on('dragend', (pointer, gameObject) => {
      if (gameObject === this.customerWatch) {
        const inside = pointer.x >= 970 && pointer.x <= 1256 && pointer.y >= 465 && pointer.y <= 695;
        if (inside && this.phase === 'presented') {
          try {
            this.itemStore.transition(this.customerWatchItem, ITEM_STATE.PENDING_PURCHASE, {
              expectedState: ITEM_STATE.CUSTOMER_HELD,
            });
          } catch {
            const origin = gameObject.getData('origin');
            gameObject.setPosition(origin.x, origin.y);
            this.showToast('客人物品状态已变化 · 无法放上柜台', 1800);
            return;
          }
          this.setAppraisalItem(this.customerWatchItem);
          gameObject.setPosition(990, 516);
          this.phase = 'prepared';
          this.counterPrompt.setVisible(false);
          this.dialogueText.setText('灵梦：这表应该还能走一阵。你看看值多少？');
          this.actionHint.setText('议价界面已打开。先鉴定，再决定是否收购。');
          this.showToast('物品已放上议价柜台 · 尚未成交', 2100);
          this.updateState();
        } else if (this.phase === 'presented') {
          const origin = gameObject.getData('origin');
          gameObject.setPosition(origin.x, origin.y);
        }
      } else if (gameObject.getData('itemCard')) {
        this.handleInventoryDrop(pointer.x, pointer.y, gameObject);
        if (gameObject.active) gameObject.setDepth(14);
        this.draggingItem = null;
      }
    });
  }
}
