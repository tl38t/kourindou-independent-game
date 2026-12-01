import Phaser from 'phaser';
import { assetUrl } from './asset-url.js';
import {
  ECONOMY,
  INITIAL_DISPLAY_STOCK,
  INITIAL_STOCK,
  ITEM_DEFINITIONS,
} from './data/catalog.js';
import { createDailyVisitors } from './data/visitor-catalog.js';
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
import { SAVE_KEY } from './data/save-storage.js';
import { createButtonSkin } from './ui/button-skin.js';
import { renderMobileShop } from './ui/mobile-shop-view.js';

const W = 1280;
const H = 720;
const SHOP_BACKGROUND_ZOOM = 1.5;
const SHOP_BACKGROUND_OFFSET_Y = 130;
const CUSTOMER_POSE = { x: 402, y: 190, cropHeight: 330, scale: 0.9 };
const FAIRY_SPRITE_SIZE = 1254;
const FAIRY_CROP_HEIGHT = FAIRY_SPRITE_SIZE;
const FAIRY_SPRITE_SCALE = 0.44;
const FAIRY_FRONT_SIZE = { width: 998, height: 1575, scale: 0.36 };
const VISITOR_SPRITE_SIZE = { width: 688, height: 768, scale: 0.7 };
const VISITOR_SPRITES = Object.freeze({
  '普通妖精·蓝': { enter: 'ordinary-fairy-blue-enter', leave: 'ordinary-fairy-blue-leave' },
  '向日葵妖精·黄': { enter: 'sunflower-fairy-yellow-enter', leave: 'sunflower-fairy-yellow-leave' },
  '向日葵妖精·橙': { enter: 'sunflower-fairy-orange-enter', leave: 'sunflower-fairy-orange-leave' },
  '村民·农夫': { enter: 'village-farmer-enter', leave: 'village-farmer-leave' },
  '村民·小摊贩': { enter: 'village-peddler-enter', leave: 'village-peddler-leave' },
  '村民·老婆婆': { enter: 'village-elder-enter', leave: 'village-elder-leave', bob: 1.6 },
  '黑猫妖怪': { enter: 'yokai-cat-black-enter', leave: 'yokai-cat-black-leave' },
  '三花猫妖怪': { enter: 'yokai-cat-calico-enter', leave: 'yokai-cat-calico-leave' },
  '商贩装扮的狸妖': { enter: 'tanuki-merchant-enter', leave: 'tanuki-merchant-leave' },
  '旅人装扮的狸妖': { enter: 'tanuki-traveler-enter', leave: 'tanuki-traveler-leave' },
  '河童小贩': { enter: 'kappa-vendor-enter', leave: 'kappa-vendor-leave' },
  '河童修理工': { enter: 'kappa-repairer-enter', leave: 'kappa-repairer-leave' },
  雾雨魔理沙: { enter: 'marisa-enter', leave: 'marisa-leave' },
  博丽灵梦: { enter: 'reimu-enter', leave: 'reimu-leave' },
  上白泽慧音: { enter: 'keine-enter', leave: 'keine-leave' },
  '爱丽丝·玛格特罗伊德': { enter: 'alice-enter', leave: 'alice-leave' },
});
const CUSTOMER_STEP_BOB = 3;
const CUSTOMER_STEP_DURATION = 180;
const CUSTOMER_WALK_DURATION = 2800;
const C = {
  ink: 0x17110f,
  inkDeep: 0x100b0a,
  panel: 0x241a16,
  panelSoft: 0x30211c,
  line: 0x896747,
  paper: 0xd7caa8,
  text: 0xe8e0cd,
  muted: 0xb7a58e,
  amber: 0xe2b86f,
  mint: 0xa5cbb6,
  red: 0xc98270,
  disabled: 0x30373c,
};

const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", monospace';
const STORAGE_PANEL_Y = 465;
const STOCK_GRID = { x: 42, y: 510, columns: 22, rows: 6, cellWidth: 39, cellHeight: 34, gap: 1 };

export class ShopScene extends Phaser.Scene {
  constructor() {
    super('shop');
  }

  preload() {
    this.load.image('shop-background', assetUrl('kourindou-bg-counter-flush-left.webp'));
    this.load.image('ui-panel-pixel', assetUrl('ui/panel-frame-pixel.webp'));
    this.load.spritesheet('kourindou-items-1x1', assetUrl('items/footprints/items-1x1.webp'), {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('kourindou-items-1x2', assetUrl('items/footprints/items-1x2.webp'), {
      frameWidth: 64,
      frameHeight: 128,
    });
    this.load.spritesheet('kourindou-items-2x1', assetUrl('items/footprints/items-2x1.webp'), {
      frameWidth: 128,
      frameHeight: 64,
    });
    this.load.spritesheet('kourindou-items-2x2', assetUrl('items/footprints/items-2x2.webp'), {
      frameWidth: 128,
      frameHeight: 128,
    });
    this.load.spritesheet('reimu-customer', assetUrl('reimu-walksheet.webp'), {
      frameWidth: 627,
      frameHeight: 627,
    });
    this.load.spritesheet('ordinary-fairy-red', assetUrl('npcs/ordinary-fairy-red.webp'), {
      frameWidth: FAIRY_SPRITE_SIZE,
      frameHeight: FAIRY_SPRITE_SIZE,
    });
    this.load.image('ordinary-fairy-front', assetUrl('npcs/ordinary-fairy-front.webp'));
    this.load.image('ordinary-fairy-blue-enter', assetUrl('npcs/ordinary-fairy-blue-enter.webp'));
    this.load.image('ordinary-fairy-blue-leave', assetUrl('npcs/ordinary-fairy-blue-leave.webp'));
    this.load.image('sunflower-fairy-yellow-enter', assetUrl('npcs/sunflower-fairy-yellow-enter.webp'));
    this.load.image('sunflower-fairy-yellow-leave', assetUrl('npcs/sunflower-fairy-yellow-leave.webp'));
    this.load.image('sunflower-fairy-orange-enter', assetUrl('npcs/sunflower-fairy-orange-enter.webp'));
    this.load.image('sunflower-fairy-orange-leave', assetUrl('npcs/sunflower-fairy-orange-leave.webp'));
    this.load.image('village-farmer-enter', assetUrl('npcs/village-farmer-enter.webp'));
    this.load.image('village-farmer-leave', assetUrl('npcs/village-farmer-leave.webp'));
    this.load.image('village-peddler-enter', assetUrl('npcs/village-peddler-enter.webp'));
    this.load.image('village-peddler-leave', assetUrl('npcs/village-peddler-leave.webp'));
    this.load.image('village-elder-enter', assetUrl('npcs/village-elder-enter.webp'));
    this.load.image('village-elder-leave', assetUrl('npcs/village-elder-leave.webp'));
    this.load.image('yokai-cat-black-enter', assetUrl('npcs/yokai-cat-black-enter.webp'));
    this.load.image('yokai-cat-black-leave', assetUrl('npcs/yokai-cat-black-leave.webp'));
    this.load.image('yokai-cat-calico-enter', assetUrl('npcs/yokai-cat-calico-enter.webp'));
    this.load.image('yokai-cat-calico-leave', assetUrl('npcs/yokai-cat-calico-leave.webp'));
    this.load.image('tanuki-traveler-enter', assetUrl('npcs/tanuki-traveler-enter.webp'));
    this.load.image('tanuki-traveler-leave', assetUrl('npcs/tanuki-traveler-leave.webp'));
    this.load.image('tanuki-merchant-enter', assetUrl('npcs/tanuki-merchant-enter.webp'));
    this.load.image('tanuki-merchant-leave', assetUrl('npcs/tanuki-merchant-leave.webp'));
    this.load.image('kappa-vendor-enter', assetUrl('npcs/kappa-vendor-enter.webp'));
    this.load.image('kappa-vendor-leave', assetUrl('npcs/kappa-vendor-leave.webp'));
    this.load.image('kappa-repairer-enter', assetUrl('npcs/kappa-repairer-enter.webp'));
    this.load.image('kappa-repairer-leave', assetUrl('npcs/kappa-repairer-leave.webp'));
    this.load.image('marisa-enter', assetUrl('npcs/marisa-enter.webp'));
    this.load.image('marisa-leave', assetUrl('npcs/marisa-leave.webp'));
    this.load.image('reimu-enter', assetUrl('npcs/reimu-enter.webp'));
    this.load.image('reimu-leave', assetUrl('npcs/reimu-leave.webp'));
    this.load.image('keine-enter', assetUrl('npcs/keine-enter.webp'));
    this.load.image('keine-leave', assetUrl('npcs/keine-leave.webp'));
    this.load.image('alice-enter', assetUrl('npcs/alice-enter.webp'));
    this.load.image('alice-leave', assetUrl('npcs/alice-leave.webp'));
    this.load.image('kappa-furnace', assetUrl('kappa-salvage-furnace.webp'));
  }

  create(data = {}) {
    this.game.canvas.setAttribute('aria-label', '香霖堂经营画面。按 1、2、3 切换土地、工坊和店铺，按 4 打开工坊研究室，按 N 查看夜间行动，按 Esc 返回店铺。');
    this.touchMode = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    this.phase = 'prep';
    this.customerState = 'away';
    this.customerTween = null;
    this.customerIdleTween = null;
    this.customerWalkTween = null;
    this.focusedAction = 0;
    this.activeSaleItem = null;
    this.activeSaleOrigin = null;
    this.saleCounterCard = null;
    this.day = ECONOMY.startingDay;
    this.popularity = 0;
    this.currentGuest = null;
    this.visitorQueue = [];
    this.visitorsServed = 0;
    this.visitorsToday = 0;
    this.currentTradePrice = null;
    this.bargainUsed = false;
    this.initializeItems();
    this.activeRoom = 'shop';
    this.researchComplete = false;
    this.insight = 0;
    this.furnaceBusy = false;
    this.furnaceUsed = false;
    this.pendingOutputs = [];
    this.nightChoice = null;
    this.gardenCrop = null;
    this.saveReady = false;
    if (data.newGame) {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* Continue with fresh in-memory state. */ }
    }
    this.loadedSave = data.newGame ? false : this.restoreGameState();

    this.shopBackground = this.add.image(W / 2, H / 2 + SHOP_BACKGROUND_OFFSET_Y, 'shop-background')
      .setDisplaySize(W * SHOP_BACKGROUND_ZOOM, H * SHOP_BACKGROUND_ZOOM)
      .setDepth(0);
    this.shopDimmer = this.add.rectangle(W / 2, H / 2, W, H, 0x06090c, 0.17).setDepth(1);
    this.createCustomerCharacter();

    this.drawHeader();
    this.drawAppraisalPanel();
    this.drawConversation();
    this.drawHoverDetails();
    this.drawCounterItem();
    this.drawInventory();
    this.drawTradePanel();
    this.drawToast();
    this.createActions();
    this.createRoomNavigation();
    this.createUtilityControls();
    this.mobileTab = ['workshop', 'research', 'garden'].includes(this.activeRoom) ? this.activeRoom : 'shop';
    if (this.mobileMode) {
      // Keep the illustrated room behind the compact touch interface. Existing desktop
      // controls remain available to the same state code but cannot intercept touches.
      this.hideDesktopSceneObjects();
      this.mobileViewReady = true;
    }
    this.updateState();
    this.bindInput();
    this.saveReady = true;
    if (this.loadedSave) {
      this.applyRestoredSceneState();
      this.updateState();
    } else this.beginBusinessDay();
  }

  hideDesktopSceneObjects() {
    if (!this.mobileMode) return;
    const keepVisible = new Set([
      this.shopBackground, this.shopDimmer, this.mobileLayer, this.nightLayer, this.bargainLayer,
    ]);
    for (const child of this.children.list) {
      if (keepVisible.has(child)) continue;
      child.setVisible(false);
      child.disableInteractive?.();
    }
    this.sellerOfferLayer?.setVisible(false);
    this.sellerOfferLayer?.setAlpha(0);
    for (const card of this.sellerOfferCards || []) card.setVisible(false).disableInteractive();
    for (const card of this.sellerOfferCards || []) card.setAlpha(0);
    this.saleCounterCard?.setVisible(false).setAlpha(0).disableInteractive?.();
    this.roomLayer?.setVisible(false);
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
        acquiredAt: { day: this.day, source: 'starting_stock' },
      });
    }
    for (const entry of INITIAL_DISPLAY_STOCK) {
      const startingItem = { definitionId: entry.id, rotation: 0, flipped: false };
      const placement = this.findFreePlacement(this.stock, startingItem, STOCK_GRID);
      this.itemStore.create(entry.id, {
        state: ITEM_STATE.PLAYER_INVENTORY,
        owner: ITEM_OWNER.PLAYER,
        column: placement?.column ?? 0,
        row: placement?.row ?? 0,
        acquiredAt: { day: this.day, source: 'starting_stock' },
      });
    }
    this.customerWatchItem = null;
    this.sellerOfferItems = [];
  }

  restoreGameState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (saved.version !== 2 || !Array.isArray(saved.items) || !saved.items.length) return false;

      const store = new ItemStore();
      for (const item of saved.items) store.create(item.definitionId, item);
      this.itemStore = store;
      this.tradeService = new TradeService(store,
        Number.isSafeInteger(saved.balance) ? saved.balance : ECONOMY.startingBalance);
      this.tradeService.saleQuotes = new Map(Array.isArray(saved.saleQuotes) ? saved.saleQuotes : []);
      this.day = Number.isSafeInteger(saved.day) ? saved.day : ECONOMY.startingDay;
      this.popularity = Number.isSafeInteger(saved.popularity) ? saved.popularity : 0;
      this.currentGuest = saved.currentGuest || null;
      this.visitorQueue = Array.isArray(saved.visitorQueue) ? saved.visitorQueue : [];
      this.visitorsServed = Number.isSafeInteger(saved.visitorsServed) ? saved.visitorsServed : 0;
      this.visitorsToday = Number.isSafeInteger(saved.visitorsToday) ? saved.visitorsToday : this.visitorQueue.length + (this.currentGuest ? 1 : 0);
      this.currentTradePrice = Number.isSafeInteger(saved.currentTradePrice) ? saved.currentTradePrice : null;
      this.bargainUsed = Boolean(saved.bargainUsed);
      this.stock = store.at(ITEM_LOCATION.INVENTORY);
      this.displayStock = store.at(ITEM_LOCATION.DISPLAY_CASE);
      this.pendingOutputs = store.at(ITEM_LOCATION.WORKSHOP_OUTPUT);
      this.repairGridPlacements(this.stock, STOCK_GRID);
      this.migrateDisplayStockToInventory();
      this.customerWatchItem = store.find(saved.customerWatchItemId) || null;
      if (this.currentGuest?.role === 'seller') {
        const savedOfferItems = Array.isArray(saved.sellerOfferItemIds)
          ? saved.sellerOfferItemIds.map((id) => store.find(id)).filter(Boolean)
          : [];
        this.sellerOfferItems = savedOfferItems;
        if (!this.sellerOfferItems.length) {
          const ids = this.currentGuest.offerItemIds || [];
          const cursor = this.currentGuest.offerCursor || 0;
          const pendingIds = ids.slice(cursor);
          for (const definitionId of pendingIds) {
            const existing = store.at(ITEM_LOCATION.CUSTOMER).find((item) => item.definitionId === definitionId && item.owner === ITEM_OWNER.CUSTOMER)
              || store.at(ITEM_LOCATION.COUNTER).find((item) => item.definitionId === definitionId && item.owner === ITEM_OWNER.CUSTOMER);
            this.sellerOfferItems.push(existing || this.createSellerOfferItem(definitionId));
          }
        }
        if (!this.sellerOfferItems.length && this.customerWatchItem?.owner === ITEM_OWNER.CUSTOMER
          && [ITEM_STATE.CUSTOMER_HELD, ITEM_STATE.PENDING_PURCHASE].includes(this.customerWatchItem.state)) {
          this.sellerOfferItems.push(this.customerWatchItem);
        }
        this.currentGuest.offerItemIds = this.sellerOfferItems.map((item) => item.definitionId);
        this.currentGuest.offerCursor = 0;
        this.customerWatchItem = this.customerWatchItem || this.sellerOfferItems.find((item) => item.state === ITEM_STATE.PENDING_PURCHASE)
          || this.sellerOfferItems[0] || null;
      } else this.sellerOfferItems = [];
      if (this.currentGuest) {
        this.currentGuest.remainingBudget ??= this.currentGuest.budget;
        this.currentGuest.purchasesMade ??= 0;
        this.currentGuest.purchaseLimit ??= 2;
        this.currentGuest.purchasedDefinitionIds ??= [];
        if (this.currentGuest.role === 'seller' && !Array.isArray(this.currentGuest.offerItemIds)) {
          const legacyOffer = this.customerWatchItem?.definitionId || this.currentGuest.offerItemId;
          this.currentGuest.offerItemIds = legacyOffer ? [legacyOffer] : [];
          this.currentGuest.offerCursor = 0;
        }
        this.currentGuest.offerCursor ??= 0;
      }
      this.phase = saved.phase || 'arriving';
      this.customerState = saved.customerState || 'arriving';
      this.researchComplete = Boolean(saved.researchComplete);
      this.insight = Number.isSafeInteger(saved.insight) ? saved.insight : 0;
      this.furnaceBusy = Boolean(saved.furnaceBusy);
      this.furnaceUsed = Boolean(saved.furnaceUsed);
      this.activeDismantlingItemId = saved.activeDismantlingItemId || null;
      this.activeRoom = ['shop', 'workshop', 'research', 'garden'].includes(saved.activeRoom) ? saved.activeRoom : 'shop';
      this.nightChoice = saved.nightChoice || null;
      this.gardenCrop = saved.gardenCrop || null;
      this.appraisalItem = store.find(saved.appraisalItemId) || this.customerWatchItem || this.stock?.[0] || null;
      this.activeSaleItem = store.find(saved.activeSaleItemId) || null;
      this.activeSaleOrigin = saved.activeSaleOrigin || null;
      if (this.activeSaleOrigin?.location === ITEM_LOCATION.DISPLAY_CASE) {
        this.activeSaleOrigin = {
          ...this.activeSaleOrigin,
          state: ITEM_STATE.PLAYER_INVENTORY,
          location: ITEM_LOCATION.INVENTORY,
          zone: 'stock',
        };
      }
      return true;
    } catch (error) {
      console.warn('Could not restore the Kourindou save; starting a fresh demo.', error);
      return false;
    }
  }

  saveGameState(showFeedback = false) {
    if (!this.saveReady || !this.itemStore || !this.tradeService) return false;
    const snapshot = {
      version: 2,
      savedAt: new Date().toISOString(),
      day: this.day,
      popularity: this.popularity,
      currentGuest: this.currentGuest,
      visitorQueue: this.visitorQueue,
      visitorsServed: this.visitorsServed,
      visitorsToday: this.visitorsToday,
      currentTradePrice: this.currentTradePrice,
      bargainUsed: this.bargainUsed,
      balance: this.tradeService.balance,
      items: this.itemStore.all().map((item) => ({
        ...item,
        appraisal: { ...item.appraisal, notes: [...item.appraisal.notes] },
      })),
      customerWatchItemId: this.customerWatchItem?.instanceId,
      sellerOfferItemIds: this.sellerOfferItems.map((item) => item.instanceId),
      appraisalItemId: this.appraisalItem?.instanceId,
      phase: this.phase,
      customerState: this.customerState,
      activeRoom: this.activeRoom,
      researchComplete: this.researchComplete,
      insight: this.insight,
      furnaceBusy: this.furnaceBusy,
      furnaceUsed: this.furnaceUsed,
      activeDismantlingItemId: this.activeDismantlingItemId,
      activeSaleItemId: this.activeSaleItem?.instanceId || null,
      activeSaleOrigin: this.activeSaleOrigin,
      saleQuotes: [...this.tradeService.saleQuotes.entries()],
      nightChoice: this.nightChoice,
      gardenCrop: this.gardenCrop,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
      if (showFeedback) {
        this.saveButton?.text.setText('已存档');
        this.time.delayedCall(1400, () => this.saveButton?.text.setText('存档'));
        this.showToast('经营进度已保存', 1500);
      }
      return true;
    } catch (error) {
      this.saveButton?.text.setText('失败');
      if (showFeedback) this.showToast('存档失败 · 浏览器空间不可用', 1900);
      console.warn('Could not save the Kourindou demo.', error);
      return false;
    }
  }

  applyRestoredSceneState() {
    this.renderAppraisalRecord();
    this.renderStock();
    if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
    if (this.activeRoom === 'research') this.renderResearchRoom();
    if (this.activeRoom === 'garden') this.renderGardenRoom();
    this.roomLayer.setVisible(this.activeRoom !== 'shop');
    this.paintRoomTabs();
    this.renderVisitorHeader();

    this.hideSellerOfferCards();
    this.counterPrompt.setVisible(false);
    this.customerSprite.setVisible(false).setActive(false);
    if (this.phase === 'prep') {
      this.renderDayPrep();
    } else if (this.phase === 'closed' || (!this.currentGuest && !this.visitorQueue.length)) {
      this.closeBusinessDay();
    } else if (!this.currentGuest) {
      this.startNextVisitor();
    } else if (this.phase === 'arriving' || this.customerState === 'arriving') {
      this.startCustomerArrival();
    } else {
      this.customerState = 'waiting';
      const hasCustomerArt = this.hasCustomerArt();
      if (hasCustomerArt) {
        this.customerSprite.setPosition(CUSTOMER_POSE.x, CUSTOMER_POSE.y)
          .setFlipX(false).setVisible(true).setActive(true).setAlpha(1);
        this.setCustomerBustFrame();
        this.startCustomerIdle();
      }
      this.dialogueNameText.setText(this.currentGuest.name);
      this.dialogueText.setAlpha(1).setText(this.currentGuest.line);
      if (['presented', 'prepared'].includes(this.phase) && this.currentGuest.role === 'seller' && this.sellerOfferItems.length) {
        this.renderSellerOfferCards();
        if (this.phase === 'presented') {
          this.counterPrompt.setText('客人把带来的商品都摆在柜台上 · 拖选一件议价').setVisible(true);
        }
        if (this.phase === 'prepared' && this.customerWatchItem) {
          this.refreshTradeQuoteDisplay(this.customerWatchItem);
        }
      } else if (this.phase === 'presented') {
        this.counterPrompt.setText(`来客想买：${this.currentGuest.interests.join('、')}`).setVisible(true);
      } else if (this.phase === 'sellPrepared' && this.activeSaleItem) {
        this.createSaleCounterCard(this.activeSaleItem);
        this.refreshTradeQuoteDisplay(this.activeSaleItem);
      }
      this.updateGuestRecord();
    }
    if (this.furnaceBusy && this.activeDismantlingItemId) this.scheduleFurnaceCompletion();
  }

  createUtilityControls() {
    const makeButton = (x, width, label, onClick, accent) => {
      const y = 9;
      const art = this.buttonSkin(x + width / 2, y + 21, width, 42, 30);
      const graphics = this.add.graphics().setDepth(31);
      const text = this.text(x + width / 2, y + 8, label, 13, C.text, { fontStyle: 'bold' }).setOrigin(0.5, 0);
      text.setDepth(32);
      const zone = this.add.zone(x, y, width, 42).setOrigin(0).setDepth(33)
        .setInteractive({ useHandCursor: true });
      const paint = (hover = false) => {
        graphics.clear();
        art.setTint(hover ? 0xffefca : 0xffffff).setAlpha(hover ? 1 : 0.86);
        if (hover) graphics.lineStyle(1, accent, 0.95).strokeRect(x + 5.5, y + 4.5, width - 11, 33);
        text.setColor(hover ? '#fff3d6' : '#e8e0cd');
      };
      zone.on('pointerover', () => paint(true));
      zone.on('pointerout', () => paint(false));
      zone.on('pointerdown', onClick);
      paint();
      return { art, graphics, text, zone };
    };
    this.nightButton = makeButton(832, 76, this.phase === 'prep' ? '开门营业' : '夜间行动', () => this.handleDayControl(), C.mint);
    this.saveButton = makeButton(914, 70, '存档', () => this.saveGameState(true), C.amber);
  }

  openNightActions() {
    if (this.phase !== 'closed') {
      this.showToast('先接待完今日来客，再选择夜间行动', 1700);
      return;
    }
    if (this.nightLayer) this.nightLayer.destroy(true);
    this.nightLayer = this.add.container(0, 0).setDepth(50);
    if (this.mobileMode) {
      this.drawMobileNightActions();
      return;
    }
    const overlay = this.add.rectangle(W / 2, H / 2, W, H, 0x070b0f, 0.76).setInteractive();
    this.nightLayer.add(overlay);
    const panel = this.panelSkin(W / 2, H / 2, 640, 380, 1, 1, true);
    this.nightLayer.add(panel);
    const title = this.add.text(368, 203, '夜间行动', {
      fontFamily: FONT, fontSize: '24px', color: '#d7caa8', fontStyle: 'bold',
    });
    this.nightLayer.add(title);
    const subtitle = this.add.text(368, 241, '今日来客已接待完毕。选择一项行动后，时间推进到下一天。', {
      fontFamily: FONT, fontSize: '13px', color: '#a8a798',
    });
    this.nightLayer.add(subtitle);

    const choices = [
      { id: 'water', title: '给土地浇水', detail: '照料香霖堂后院的种植地', color: C.mint },
      { id: 'appraise', title: '夜间鉴定', detail: '集中处理待鉴定物品', color: C.amber },
      { id: 'dismantle', title: '工坊拆解', detail: '把旧物加工成可用素材', color: C.red },
    ];
    choices.forEach((choice, index) => {
      const x = 368 + index * 180;
      const y = 298;
      const width = 166;
      const height = 126;
      const graphics = this.add.graphics();
      const art = this.buttonSkin(x + width / 2, y + height / 2, width, height);
      const selected = this.nightChoice === choice.id;
      art.setTint(selected ? 0xffe6b3 : 0xffffff).setAlpha(selected ? 1 : 0.82);
      if (selected) graphics.lineStyle(1, choice.color, 0.96).strokeRect(x + 8.5, y + 8.5, width - 17, height - 17);
      const label = this.add.text(x + 14, y + 18, choice.title, {
        fontFamily: FONT, fontSize: '16px', color: '#e8e0cd', fontStyle: 'bold',
      });
      const detail = this.add.text(x + 14, y + 56, choice.detail, {
        fontFamily: FONT, fontSize: '12px', color: '#a8a798',
        wordWrap: { width: width - 28 }, lineSpacing: 4,
      });
      const zone = this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.chooseNightAction(choice));
      zone.on('pointerover', () => art.setTint(0xffedc8).setAlpha(1));
      zone.on('pointerout', () => art.setTint(selected ? 0xffe6b3 : 0xffffff).setAlpha(selected ? 1 : 0.82));
      this.nightLayer.add([art, graphics, label, detail, zone]);
    });
    const stateLine = this.nightChoice
      ? `昨夜行动：${choices.find((choice) => choice.id === this.nightChoice)?.title || '夜间行动'}`
      : '每晚选择一项行动 · 结束后自动开门';
    const status = this.add.text(368, 450, stateLine, {
      fontFamily: FONT, fontSize: '13px', color: this.nightChoice ? '#a5cbb6' : '#e2b86f',
    });
    const closeArt = this.buttonSkin(878, 211, 72, 36).setAlpha(0.8);
    const close = this.add.text(878, 211, '返回', {
      fontFamily: FONT, fontSize: '12px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => { this.nightLayer?.destroy(true); this.nightLayer = null; });
    this.nightLayer.add([status, closeArt, close]);
  }

  drawMobileNightActions() {
    const layer = this.nightLayer;
    layer.add(this.add.rectangle(W / 2, H / 2, W, H, 0x070b0f, 0.86).setInteractive());
    layer.add(this.panelSkin(W / 2, H / 2, 1120, 500, 0, 1, true));
    layer.add(this.add.text(112, 144, '夜间行动', {
      fontFamily: FONT, fontSize: '30px', color: '#d7caa8', fontStyle: 'bold',
    }));
    layer.add(this.add.text(112, 190, '今日来客已接待完毕。选择一项行动后，时间推进到下一天。', {
      fontFamily: FONT, fontSize: '20px', color: '#a8a798',
    }));
    const choices = [
      { id: 'water', title: '给土地浇水', detail: '照料后院种植地', color: C.mint },
      { id: 'appraise', title: '夜间鉴定', detail: '记录一件待鉴定物品', color: C.amber },
      { id: 'dismantle', title: '工坊拆解', detail: '拆解一件旧物并收集素材', color: C.red },
    ];
    choices.forEach((choice, index) => {
      const x = 104 + index * 360;
      const y = 266;
      const width = 332;
      const height = 164;
      const art = this.buttonSkin(x + width / 2, y + height / 2, width, height, 0);
      const title = this.add.text(x + width / 2, y + 36, choice.title, {
        fontFamily: FONT, fontSize: '23px', color: '#e8e0cd', fontStyle: 'bold', align: 'center',
      }).setOrigin(0.5);
      const detail = this.add.text(x + width / 2, y + 98, choice.detail, {
        fontFamily: FONT, fontSize: '17px', color: '#a8a798', align: 'center',
      }).setOrigin(0.5);
      const zone = this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => art.setTint(0xffedc8).setAlpha(1));
      zone.on('pointerout', () => art.setTint(0xffffff).setAlpha(0.9));
      zone.on('pointerdown', () => this.chooseNightAction(choice));
      layer.add([art, title, detail, zone]);
    });
    const closeArt = this.buttonSkin(640, 507, 260, 70, 0).setAlpha(0.9);
    const closeText = this.add.text(640, 507, '返回店铺', {
      fontFamily: FONT, fontSize: '21px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const close = this.add.zone(510, 472, 260, 70).setOrigin(0).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => { this.nightLayer?.destroy(true); this.nightLayer = null; });
    layer.add([closeArt, closeText, close]);
  }

  chooseNightAction(choice) {
    this.nightChoice = choice.id;
    this.nightLayer?.destroy(true);
    this.nightLayer = null;
    let outcome = choice.title;
    if (choice.id === 'appraise') outcome = this.performNightAppraisal();
    if (choice.id === 'dismantle') outcome = this.startFurnace() ? '工坊已开始拆解作业' : '工坊暂无可拆解的外界物品';
    if (choice.id === 'water') outcome = this.waterGarden();
    this.day += 1;
    this.nightChoice = null;
    this.beginBusinessDay();
    this.showToast(`${outcome} · 第 ${this.day} 天开门营业`, 2100);
  }

  performNightAppraisal() {
    const item = this.itemStore.all().find((candidate) => candidate.state === ITEM_STATE.PLAYER_INVENTORY
      && candidate.appraisal.status !== 'appraised');
    if (!item) return '今晚没有待记录的物品';
    item.appraisal = { status: 'appraised', authenticity: 'authentic', notes: ['基础用途已记录'] };
    item.quality = item.condition > 0.8 ? 'good' : 'standard';
    this.setAppraisalItem(item);
    this.renderStock();
    return `已记录${this.itemName(item)}的基础信息`;
  }

  waterGarden() {
    if (this.gardenCrop) {
      this.gardenCrop.daysGrown += 1;
      if (this.gardenCrop.daysGrown >= this.gardenCrop.growthDays) {
        const seed = this.itemStore.find(this.gardenCrop.seedInstanceId);
        if (seed?.state === ITEM_STATE.PLANTED) {
          this.itemStore.transition(seed, ITEM_STATE.DISASSEMBLED, { expectedState: ITEM_STATE.PLANTED, owner: null });
        }
        const output = this.itemStore.create(this.gardenCrop.harvestItemId, {
          state: ITEM_STATE.WORKSHOP_OUTPUT,
          owner: ITEM_OWNER.PLAYER,
          acquiredAt: { day: this.day, source: 'garden' },
        });
        this.gardenCrop = null;
        this.tryStorePendingOutputs();
        if (this.activeRoom === 'garden') this.renderGardenRoom();
        return `浇水后收获${this.itemName(output)}`;
      }
      if (this.activeRoom === 'garden') this.renderGardenRoom();
      return `已给作物浇水 · 还需 ${this.gardenCrop.growthDays - this.gardenCrop.daysGrown} 天成熟`;
    }
    return '已给土地浇水 · 当前没有种植作物';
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

  hasBuyerStockInterest() {
    if (!this.currentGuest?.interests?.length) return false;
    return this.stock.some((item) => !this.isSaleQuoted(item)
      && this.currentGuest.interests.includes(this.itemDefinition(item).category));
  }

  getBulkPurchasePlan() {
    if (this.phase !== 'prepared' || this.currentGuest?.role !== 'seller'
      || !this.customerWatchItem || this.customerWatchItem.state !== ITEM_STATE.PENDING_PURCHASE) return null;
    const outstanding = this.sellerOfferItems.filter((item) => item.owner === ITEM_OWNER.CUSTOMER
      && [ITEM_STATE.CUSTOMER_HELD, ITEM_STATE.PENDING_PURCHASE].includes(item.state));
    if (outstanding.length < 2 || !outstanding.includes(this.customerWatchItem)) return null;

    const plannedStock = [...this.stock];
    const offers = [];
    let gross = 0;
    for (const candidate of outstanding) {
      const definitionId = candidate.definitionId;
      const placement = this.findFreePlacement(plannedStock, candidate, STOCK_GRID);
      if (!placement) return { ok: false, reason: 'inventory-full', offers: [], totalPrice: 0 };
      offers.push({ definitionId, item: candidate, placement });
      plannedStock.push({ ...candidate, ...placement });
      const baseValue = ITEM_DEFINITIONS[definitionId]?.baseValue || 0;
      gross += candidate === this.customerWatchItem && Number.isSafeInteger(this.currentTradePrice)
        ? this.currentTradePrice : Math.max(1, Math.round(baseValue * ECONOMY.shopBuyRate));
    }
    const discount = this.currentGuest.bulkDiscount || 20;
    return {
      ok: true,
      offers,
      gross,
      discount,
      totalPrice: Math.max(1, Math.floor(gross * (100 - discount) / 100)),
    };
  }

  setAppraisalItem(item) {
    this.appraisalItem = item;
    this.renderAppraisalRecord();
  }

  renderAppraisalRecord() {
    const item = this.appraisalItem;
    if (!this.itemState) return;
    this.appraisalSprite?.destroy();
    this.appraisalSprite = null;
    if (!item) {
      this.appraisalNameText.setText(this.currentGuest?.name || '等待来客');
      this.appraisalOwnerText.setText(this.currentGuest?.species || '香霖堂');
      this.itemState.setText(this.currentGuest ? (this.currentGuest.role === 'seller' ? '准备出售物品' : '正在寻找商品') : '商品与来客会显示在这里');
      this.appraisalIconGraphics.clear();
      this.appraisalIconGraphics.fillStyle(0x2a1e19, 1).fillRect(42, 164, 108, 108);
      this.appraisalIconGraphics.lineStyle(1, 0x8d6948, 1).strokeRect(42, 164, 108, 108);
      this.updateGuestRecord();
      this.refreshHoverDetail();
      return;
    }
    const definition = this.itemDefinition(item);
    this.appraisalNameText.setText(definition.name);
    this.appraisalOwnerText.setText(item.owner === ITEM_OWNER.PLAYER ? '香霖堂'
      : this.currentGuest?.name || '来店顾客');
    this.appraisalIconGraphics.clear();
    this.appraisalIconGraphics.fillStyle(0x2a1e19, 1).fillRect(42, 164, 108, 108);
    this.appraisalIconGraphics.lineStyle(1, 0x8d6948, 1).strokeRect(42, 164, 108, 108);
    this.addItemArtwork(this, definition, 96, 218, 86, 16);

    const appraisalResult = item.appraisal.status === 'appraised'
      ? `${item.appraisal.authenticity === 'authentic' ? '真品' : '已鉴定'}${item.appraisal.notes.length ? ` · ${item.appraisal.notes.join(' · ')}` : ''}`
      : null;
    const stateLabel = this.isSaleQuoted(item) ? '议价中' : ({
      [ITEM_STATE.CUSTOMER_HELD]: '来客带来',
      [ITEM_STATE.PENDING_PURCHASE]: '待收购',
      [ITEM_STATE.PLAYER_INVENTORY]: '库存',
      [ITEM_STATE.APPRAISING]: '鉴定中',
      [ITEM_STATE.RESEARCHING]: '研究中',
      [ITEM_STATE.DISMANTLING]: '拆解中',
      [ITEM_STATE.WORKSHOP_OUTPUT]: '工坊待领取',
      [ITEM_STATE.PLANTED]: '种植中',
      [ITEM_STATE.SOLD]: '已出售',
      [ITEM_STATE.DISASSEMBLED]: '已消耗',
      [ITEM_STATE.RETURNED]: '已退还',
    }[item.state] || '状态未知');
    this.itemState.setFontSize('11px').setText(`${definition.category} · ${definition.baseValue}文 · ${stateLabel}`).setColor(
      [ITEM_STATE.SOLD, ITEM_STATE.DISASSEMBLED].includes(item.state) ? '#a5cbb6' : '#e2b86f',
    );
    this.updateGuestRecord();
    this.refreshHoverDetail();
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

  panelSkin(x, y, width, height, depth = 10, alpha = 1, centered = false) {
    return this.add.nineslice(
      x, y, 'ui-panel-pixel', undefined, width, height, 24, 24, 24, 24,
    ).setOrigin(centered ? 0.5 : 0).setDepth(depth).setAlpha(alpha);
  }

  buttonSkin(x, y, width, height, depth = 15) {
    return createButtonSkin(this, x, y, width, height, depth);
  }

  panel(x, y, width, height, _fill = C.panel, alpha = 0.93) {
    return this.panelSkin(x, y, width, height, 10, alpha);
  }

  drawHeader() {
    this.panelSkin(0, 0, W, 64, 10, 0.98);
    const g = this.add.graphics().setDepth(11);
    g.lineStyle(2, 0x9a7049, 0.9).lineBetween(0, 61, W, 61);
    g.lineStyle(1, 0x3c2921, 1).lineBetween(0, 63, W, 63);

    this.text(26, 15, '香霖堂', 23, C.paper, { fontStyle: 'bold' });
    this.dayText = this.text(151, 19, `第 ${this.day} 天`, 16, C.text);
    this.text(240, 21, '红雾异变篇', 13, C.amber);
    this.popularityText = this.text(350, 21, `人气 ${this.popularity}`, 12, C.muted);
    this.visitorText = this.text(424, 21, `来客 ${this.visitorsServed} / ${this.visitorsToday}`, 12, C.muted);

    this.add.rectangle(986, 30, 1, 28, 0x8b6748, 0.8).setDepth(12);
    this.text(1000, 20, '余额', 13, C.muted);
    this.cashText = this.text(1040, 17, `${this.tradeService.balance.toLocaleString('zh-CN')} 文`, 17, C.amber, { fontStyle: 'bold' });
    this.text(1160, 20, '自动存档', 13, C.text);
  }

  createRoomNavigation() {
    this.roomLayer = this.add.container(0, 0).setDepth(29).setVisible(false);
    this.roomTabs = [];
    const tabs = [
      { id: 'shop', label: '店铺' },
      { id: 'workshop', label: '工坊' },
      { id: 'research', label: '研究室' },
      { id: 'garden', label: '土地' },
    ];
    tabs.forEach((tab, index) => {
      const x = [490, 568, 646, 748][index];
      const y = 9;
      const width = tab.id === 'research' ? 92 : tab.id === 'garden' ? 76 : 72;
      const art = this.buttonSkin(x + width / 2, y + 21, width, 42, 30);
      const graphics = this.add.graphics().setDepth(31);
      const label = this.text(x + width / 2, y + 8, tab.label, 14, C.muted, { fontStyle: 'bold' }).setOrigin(0.5, 0);
      label.setDepth(32);
      const zone = this.add.zone(x, y, width, 42).setOrigin(0).setDepth(33)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.setRoom(tab.id));
      this.roomTabs.push({ ...tab, x, y, width, height: 42, art, graphics, label, zone });
    });
    this.paintRoomTabs();
  }

  paintRoomTabs() {
    for (const tab of this.roomTabs || []) {
      const active = this.activeRoom === tab.id;
      tab.graphics.clear();
      tab.art.setTint(active ? 0xffe8bc : 0xffffff).setAlpha(active ? 1 : 0.72);
      if (active) {
        tab.graphics.lineStyle(1, C.amber, 0.96)
          .strokeRect(tab.x + 5.5, tab.y + 4.5, tab.width - 11, tab.height - 9);
      }
      tab.label.setColor(`#${(active ? C.paper : C.muted).toString(16).padStart(6, '0')}`);
    }
  }

  setRoom(room) {
    this.hideHoverDetail();
    this.activeRoom = room;
    this.roomLayer.setVisible(room !== 'shop');
    if (room === 'shop') this.roomLayer.removeAll(true);
    this.paintRoomTabs();
    if (room === 'workshop') this.renderWorkshopRoom();
    if (room === 'research') this.renderResearchRoom();
    if (room === 'garden') this.renderGardenRoom();
    this.updateState();
  }

  renderGardenRoom() {
    this.beginRoomFrame('香霖堂土地', '种子来自来店顾客；夜间选择“给土地浇水”推进生长。花种一晚成熟，稻种两晚成熟。');
    this.roomPanel(78, 177, 490, 450, 0x141b20, 0.98);
    this.roomText(108, 202, '后院小块土地', 20, C.paper, { fontStyle: 'bold' });
    this.roomPanel(112, 252, 420, 170, 0x28271f, 0.98);
    this.roomText(136, 272, '种植格', 13, C.muted);
    if (this.gardenCrop) {
      const seed = this.itemStore.find(this.gardenCrop.seedInstanceId);
      const seedDef = seed ? this.itemDefinition(seed) : null;
      this.roomText(136, 310, `${seedDef?.name || '作物'} · 生长 ${this.gardenCrop.daysGrown} / ${this.gardenCrop.growthDays} 天`, 18, C.mint);
      this.roomText(136, 352, `成熟后收获：${ITEM_DEFINITIONS[this.gardenCrop.harvestItemId]?.name || '作物'}`, 14, C.text);
    } else {
      this.roomText(136, 310, '土地空闲', 18, C.muted);
      this.roomText(136, 352, '从库存选择稻种或花种播种。', 14, C.text);
    }
    this.roomText(108, 470, '可用种子', 15, C.paper, { fontStyle: 'bold' });
    const seeds = this.stock.filter((seed) => ITEM_DEFINITIONS[seed.definitionId]?.harvestItemId);
    if (!seeds.length) {
      this.roomText(108, 508, '库存中没有种子。农夫、妖精和特殊来客可能带来种子。', 13, C.muted, { wordWrap: { width: 405 } });
    } else {
      seeds.slice(0, 3).forEach((seed, index) => {
        const def = this.itemDefinition(seed);
        const label = `${def.name} · ${def.growthDays} 天 → ${ITEM_DEFINITIONS[def.harvestItemId]?.name}`;
        this.roomButton(108, 505 + index * 55, 420, 44, this.gardenCrop ? `${label}（土地占用中）` : `播种：${label}`,
          !this.gardenCrop, () => this.plantSeed(seed), C.mint);
      });
    }
    this.roomPanel(608, 177, 592, 450, 0x151c22, 0.98);
    this.roomText(640, 202, '土地经营说明', 18, C.paper, { fontStyle: 'bold' });
    this.roomText(640, 254, '种植流程', 13, C.amber, { fontStyle: 'bold' });
    this.roomText(640, 284, '1. 营业时从库存播种。\n2. 打烊后选择“给土地浇水”。\n3. 成熟后作物自动收入储物柜；若储物柜已满，会暂存在工坊待领取。', 15, C.text, { lineSpacing: 11, wordWrap: { width: 510 } });
    this.roomText(640, 414, '当前进度', 13, C.amber, { fontStyle: 'bold' });
    this.roomText(640, 448, this.gardenCrop
      ? `土地上种着${ITEM_DEFINITIONS[this.gardenCrop.harvestItemId]?.name || '作物'}，还需 ${Math.max(0, this.gardenCrop.growthDays - this.gardenCrop.daysGrown)} 次浇水。`
      : '尚未播种。花种与稻种都可以从顾客交易中获得。', 15, C.text, { wordWrap: { width: 510 } });
    this.roomText(640, 544, '种植与店铺经营共用储物柜；收获品可以零售或继续加工。', 13, C.muted, { wordWrap: { width: 510 } });
  }

  plantSeed(seed) {
    const definition = ITEM_DEFINITIONS[seed.definitionId];
    if (!definition?.harvestItemId || this.gardenCrop || seed.state !== ITEM_STATE.PLAYER_INVENTORY) return;
    try {
      this.itemStore.transition(seed, ITEM_STATE.PLANTED, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
    } catch {
      this.showToast('种子状态已变化 · 无法播种', 1500);
      return;
    }
    this.gardenCrop = {
      seedInstanceId: seed.instanceId,
      harvestItemId: definition.harvestItemId,
      growthDays: definition.growthDays,
      daysGrown: 0,
    };
    this.renderStock();
    this.renderGardenRoom();
    this.showToast(`已播种${definition.name} · 夜间浇水可推进生长`, 1900);
    this.updateState();
  }

  roomPanel(x, y, width, height, _fill = C.panel, alpha = 0.96) {
    const panel = this.panelSkin(x, y, width, height, 0, alpha);
    this.roomLayer.add(panel);
    return panel;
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
    const art = this.buttonSkin(x + width / 2, y + height / 2, width, height);
    const text = this.add.text(x + width / 2, y + height / 2, label, {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
    const paint = (hover = false) => {
      g.clear();
      art.setTint(!enabled ? 0x7f817c : hover ? 0xffedc5 : 0xffffff)
        .setAlpha(enabled ? (hover ? 1 : 0.88) : 0.42);
      if (enabled && hover) g.lineStyle(1, accent, 0.96).strokeRect(x + 7.5, y + 5.5, width - 15, height - 11);
      text.setColor(enabled ? (hover ? '#fff2d2' : '#e8e0cd') : '#999b94');
      if (enabled) zone.setInteractive({ useHandCursor: true });
      else zone.disableInteractive();
    };
    paint();
    zone.on('pointerover', () => { if (enabled) paint(true); });
    zone.on('pointerout', () => paint(false));
    zone.on('pointerdown', () => { if (enabled) onClick(); });
    this.roomLayer.add([art, g, text, zone]);
    return { setEnabled(value) { enabled = value; paint(); }, setLabel(value) { text.setText(value); } };
  }

  beginRoomFrame(title, subtitle) {
    this.roomLayer.removeAll(true);
    const backdrop = this.add.graphics();
    backdrop.fillStyle(0x140d0b, 0.965).fillRect(0, 64, W, H - 64);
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
    const dismantleItem = this.stock.find((item) => (ITEM_DEFINITIONS[item.definitionId]?.dismantleOutput || item.youkiLevel > 0)
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
    this.roomText(640, 232, '投入物', 12, C.muted);
    this.roomText(786, 229, dismantleItem ? `${this.itemName(dismantleItem)} × 1` : '尚未收购可拆解物品', 17, C.text);
    this.roomText(640, 278, '当前状态', 12, C.muted);
    const dismantleAvailable = Boolean(dismantleItem);
    let status = '储物柜中没有可拆解物品';
    let statusColor = C.red;
    if (this.furnaceBusy) { status = '炉温上升 · 正在拆解'; statusColor = C.amber; }
    else if (this.pendingOutputs.length) {
      status = '加工完成 · 有产物待领取';
      statusColor = C.mint;
    }
    else if (dismantleAvailable) { status = '材料已就位 · 可以开始'; statusColor = C.mint; }
    this.roomText(786, 275, status, 16, statusColor);
    this.roomText(640, 328, '预计产物', 12, C.muted);
    const expectedOutputs = dismantleItem
      ? [...(ITEM_DEFINITIONS[dismantleItem.definitionId].dismantleOutput || []), ...Array(dismantleItem.youkiLevel || 0).fill('youkiCrystal')]
      : [];
    this.roomText(786, 325, dismantleItem ? (expectedOutputs.map((id) => ITEM_DEFINITIONS[id]?.name).join(' + ') || '无可回收产物') : '依投入物而定', 14, C.text);
    this.roomText(640, 371, '研究加成', 12, C.muted);
    this.roomText(786, 368, this.researchComplete ? '已解锁 · 研究结果可增加回收产物' : '未研究 · 按物品配方回收素材', 13, this.researchComplete ? C.mint : C.muted);
    const line = this.add.graphics();
    line.lineStyle(1, 0x505b59, 0.8).lineBetween(640, 415, 1198, 415);
    this.roomLayer.add(line);
    this.roomText(640, 437, this.furnaceBusy
      ? '拆解需要一点时间。离开工坊后，作业仍会继续。'
      : '拆解会消耗投入物。产物进不了储物柜时会留在工坊，之后可再领取。', 13, C.muted);
    this.roomText(640, 489, `待领取产物：${this.pendingOutputs.length} 件`, 14, this.pendingOutputs.length ? C.amber : C.muted);

    this.roomButton(640, 545, 258, 56, this.furnaceBusy ? '拆解中…' : '开始拆解',
      dismantleAvailable && !this.furnaceBusy, () => this.startFurnace(), C.amber);
    this.roomButton(914, 545, 284, 56, this.pendingOutputs.length ? '领取产物' : '暂无待领取产物',
      this.pendingOutputs.length > 0, () => {
        this.tryStorePendingOutputs();
        this.renderWorkshopRoom();
        this.showToast(this.pendingOutputs.length ? '储物柜仍无足够空格 · 产物留在工坊' : '产物已收进储物柜', 1900);
      }, C.mint);
    const selectedTarget = this.appraisalItem;
    const youkiCrystal = this.stock.find((item) => item.definitionId === 'youkiCrystal' && item.state === ITEM_STATE.PLAYER_INVENTORY);
    const canInfuse = Boolean(youkiCrystal && selectedTarget && selectedTarget.owner === ITEM_OWNER.PLAYER
      && selectedTarget.state === ITEM_STATE.PLAYER_INVENTORY
      && selectedTarget.definitionId !== 'youkiCrystal' && selectedTarget.youkiLevel < 3);
    this.roomButton(914, 610, 284, 38, canInfuse ? `注入妖力：${this.itemName(selectedTarget)}` : '选中物品并准备妖力结晶后可注入',
      canInfuse, () => this.infuseYouki(selectedTarget, youkiCrystal), C.mint);
    this.roomText(640, 620, `储物柜占用 ${this.countCells(this.stock)} / ${STOCK_GRID.columns * STOCK_GRID.rows} 格`, 12, C.muted);
  }

  infuseYouki(target, crystal) {
    if (!target || !crystal || target.owner !== ITEM_OWNER.PLAYER || target.youkiLevel >= 3
      || target.state !== ITEM_STATE.PLAYER_INVENTORY) return;
    try {
      this.itemStore.transition(crystal, ITEM_STATE.DISASSEMBLED, { expectedState: ITEM_STATE.PLAYER_INVENTORY, owner: null });
      target.youkiLevel = Math.min(3, (target.youkiLevel || 0) + 1);
    } catch {
      this.showToast('妖力结晶状态已变化 · 注入未完成', 1600);
      return;
    }
    this.renderStock();
    this.renderWorkshopRoom();
    this.showToast(`${this.itemName(target)}附着的妖力增加到 ${target.youkiLevel} 纹`, 1900);
    this.updateState();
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
    const canResearch = !this.researchComplete && this.stock.some((item) => item.definitionId === 'pocketWatch'
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
    this.roomButton(846, 525, 320, 60, this.researchComplete ? '研究已完成' : '开始分析', canResearch,
      () => {
        const sample = this.stock.find((item) => item.definitionId === 'pocketWatch'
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

  startFurnace(selectedInput = null) {
    const input = selectedInput || this.stock.find((item) => (ITEM_DEFINITIONS[item.definitionId]?.dismantleOutput || item.youkiLevel > 0)
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
    if (!input || !this.stock.includes(input) || this.isSaleQuoted(input)
      || !(ITEM_DEFINITIONS[input.definitionId]?.dismantleOutput || input.youkiLevel > 0)) return false;
    if (this.furnaceBusy) return false;
    try {
      this.itemStore.transition(input, ITEM_STATE.DISMANTLING, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
      if (this.appraisalItem === input) this.renderAppraisalRecord();
    } catch {
      this.showToast('物品状态已变化 · 无法开始拆解', 1800);
      return false;
    }
    this.activeDismantlingItemId = input.instanceId;
    this.renderStock();
    this.furnaceBusy = true;
    this.renderWorkshopRoom();
    this.showToast(`回收炉启动 · ${this.itemName(input)}已投入`, 1700);
    this.updateState();
    this.scheduleFurnaceCompletion();
    return true;
  }

  scheduleFurnaceCompletion() {
    this.furnaceTimer?.remove(false);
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
      const outputIds = [...(ITEM_DEFINITIONS[dismantledItem.definitionId]?.dismantleOutput || [])];
      if (this.researchComplete && outputIds.includes('salvagedGear') && !outputIds.includes('precisionSpring')) outputIds.push('precisionSpring');
      for (let index = 0; index < (dismantledItem.youkiLevel || 0); index += 1) outputIds.push('youkiCrystal');
      for (const id of outputIds) {
        this.itemStore.create(id, {
          state: ITEM_STATE.WORKSHOP_OUTPUT,
          owner: ITEM_OWNER.PLAYER,
          acquiredAt: { day: this.day, source: 'dismantling' },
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
    this.text(42, 106, '来客与商品', 20, C.paper, { fontStyle: 'bold' });
    this.guestRecordText = this.text(42, 136, '店内交易记录', 13, C.muted);

    this.appraisalIconGraphics = this.add.graphics().setDepth(15);
    this.appraisalNameText = this.text(166, 169, '等待来客', 21, C.text, { fontStyle: 'bold' });
    this.text(166, 202, '持有人', 12, C.muted);
    this.appraisalOwnerText = this.text(166, 220, '香霖堂', 15, C.text);
    this.itemState = this.text(166, 247, '商品与来客会显示在这里', 12, C.amber);

    const rule = this.add.graphics().setDepth(14);
    rule.lineStyle(1, 0x535b58, 0.85).lineBetween(42, 291, 301, 291);
    this.guestDetailText = this.text(42, 304, '收购、库存管理与零售构成每日经营循环。', 13, C.text, { wordWrap: { width: 260 } });
    this.youkiText = this.text(42, 341, '', 12, C.muted);
    this.setAppraisalItem(this.appraisalItem || this.stock[0] || null);
  }

  drawConversation() {
    this.panel(388, 74, 490, 74, 0x10161a, 0.94);
    this.dialogueNameText = this.text(408, 85, '来客', 13, C.amber);
    this.dialogueText = this.text(408, 107, '门口传来脚步声，客人正走进店里……', 15, C.text);
    this.guestDetailHint = this.text(858, 85, this.touchMode ? '触碰查看来客详情' : '来客详情 · 悬停', 11, C.muted)
      .setOrigin(1, 0).setVisible(false);
    this.guestInfoZone = this.add.zone(388, 74, 490, 74).setOrigin(0).setDepth(21)
      .setInteractive({ useHandCursor: false });
    this.guestInfoZone.on('pointerover', (pointer) => this.showGuestHoverDetail(pointer, this.guestInfoZone));
    this.guestInfoZone.on('pointermove', (pointer) => this.moveHoverDetail(pointer, this.guestInfoZone));
    this.guestInfoZone.on('pointerdown', (pointer) => {
      if (pointer.wasTouch) this.showGuestHoverDetail(pointer, this.guestInfoZone, true);
    });
    this.guestInfoZone.on('pointerout', () => {
      if (!this.hoverDetail?.pinned) this.hideHoverDetail(this.guestInfoZone);
    });
  }

  drawHoverDetails() {
    const container = this.add.container(0, 0).setDepth(70).setVisible(false);
    const panel = this.add.nineslice(0, 0, 'ui-panel-pixel', undefined, 320, 184, 24, 24, 24, 24)
      .setOrigin(0).setAlpha(0.98);
    const title = this.add.text(32, 27, '', {
      fontFamily: FONT, fontSize: '17px', color: '#d7caa8', fontStyle: 'bold',
    }).setOrigin(0);
    const body = this.add.text(32, 58, '', {
      fontFamily: FONT, fontSize: '12px', color: '#e8e0cd', lineSpacing: 3,
      wordWrap: { width: 256 },
    }).setOrigin(0);
    container.add([panel, title, body]);
    this.hoverDetail = {
      container, title, body, width: 320, height: 184,
      source: null, type: null, item: null, pointer: null, pinned: false,
    };
  }

  showItemHoverDetail(item, pointer, source, pinned = false) {
    if (!item || !this.hoverDetail) return;
    const definition = this.itemDefinition(item);
    const stateLabel = this.isSaleQuoted(item) ? '议价中' : ({
      [ITEM_STATE.CUSTOMER_HELD]: '来客带来',
      [ITEM_STATE.PENDING_PURCHASE]: '待收购',
      [ITEM_STATE.PLAYER_INVENTORY]: '库存',
      [ITEM_STATE.DISPLAY_CASE]: '陈列中',
      [ITEM_STATE.APPRAISING]: '鉴定中',
      [ITEM_STATE.RESEARCHING]: '研究中',
      [ITEM_STATE.DISMANTLING]: '拆解中',
      [ITEM_STATE.WORKSHOP_OUTPUT]: '工坊待领取',
      [ITEM_STATE.PLANTED]: '种植中',
      [ITEM_STATE.SOLD]: '已出售',
      [ITEM_STATE.DISASSEMBLED]: '已消耗',
      [ITEM_STATE.RETURNED]: '已退还',
    }[item.state] || '状态未知');
    const lines = [
      `持有人：${item.owner === ITEM_OWNER.PLAYER ? '香霖堂' : this.currentGuest?.name || '来店顾客'} · ${stateLabel}`,
      `${definition.category} · 估值 ${definition.baseValue} 文`,
      definition.description,
    ];
    if (item.youkiLevel > 0) lines.push(`附着妖力：${item.youkiLevel} 纹`);
    if (item.appraisal?.status === 'appraised') {
      const notes = item.appraisal.notes?.length ? ` · ${item.appraisal.notes.join(' · ')}` : '';
      lines.push(`鉴定：${item.appraisal.authenticity === 'authentic' ? '真品' : '已鉴定'}${notes}`);
    }
    Object.assign(this.hoverDetail, { type: 'item', item, source, pointer, pinned });
    this.hoverDetail.title.setText(definition.name);
    this.hoverDetail.body.setText(lines.join('\n'));
    this.hoverDetail.container.setVisible(true);
    this.positionHoverDetail(pointer);
  }

  showGuestHoverDetail(pointer, source, pinned = false) {
    const guest = this.currentGuest;
    if (!guest || !this.hoverDetail) return;
    const role = guest.role === 'seller' ? '出售物品' : '购买商品';
    const lines = [`${guest.special ? '特别来访' : guest.species} · ${role}`];
    if (guest.role === 'seller') {
      const currentItem = this.customerWatchItem;
      lines.push(`带来 ${this.sellerOfferItems.length} 件商品${currentItem
        ? ` · 当前议价：${this.itemName(currentItem)} ${this.currentTradePrice ?? this.itemDefinition(currentItem).baseValue} 文`
        : ''}`);
    } else {
      lines.push(`兴趣：${guest.interests.join('、')}`);
      lines.push(`剩余预算：${guest.remainingBudget ?? guest.budget} 文`);
    }
    if (guest.canSeeYouki) lines.push('能察觉附着在商品上的妖力。');
    Object.assign(this.hoverDetail, { type: 'guest', item: null, source, pointer, pinned });
    this.hoverDetail.title.setText(guest.name);
    this.hoverDetail.body.setText(lines.join('\n'));
    this.hoverDetail.container.setVisible(true);
    this.positionHoverDetail(pointer);
  }

  moveHoverDetail(pointer, source) {
    if (!this.hoverDetail?.container.visible || this.hoverDetail.source !== source) return;
    this.hoverDetail.pointer = pointer;
    this.positionHoverDetail(pointer);
  }

  positionHoverDetail(pointer) {
    const detail = this.hoverDetail;
    if (!pointer || !detail) return;
    if (detail.type === 'guest') {
      detail.container.setPosition(24, 82);
      return;
    }
    const bounds = detail.source?.active ? detail.source.getBounds?.() : null;
    const pointerX = pointer.worldX ?? pointer.x;
    const pointerY = pointer.worldY ?? pointer.y;
    const anchorX = bounds ? bounds.x + bounds.width / 2 : pointerX;
    const anchorY = bounds ? bounds.y : pointerY;
    const x = Phaser.Math.Clamp(anchorX - detail.width / 2, 12, W - detail.width - 12);
    let y = anchorY - detail.height - 8;
    if (y < 72) {
      y = bounds
        ? Phaser.Math.Clamp(bounds.y + bounds.height + 8, 72, H - detail.height - 12)
        : Phaser.Math.Clamp(pointerY + 8, 72, H - detail.height - 12);
    }
    detail.container.setPosition(x, y);
  }

  refreshHoverDetail() {
    const detail = this.hoverDetail;
    if (!detail?.container.visible || !detail.pointer) return;
    if (detail.type === 'item') {
      this.showItemHoverDetail(detail.item, detail.pointer, detail.source, detail.pinned);
    } else if (detail.type === 'guest') {
      this.showGuestHoverDetail(detail.pointer, detail.source, detail.pinned);
    }
  }

  hideHoverDetail(source = null) {
    const detail = this.hoverDetail;
    if (!detail || (source && detail.source !== source)) return;
    detail.container.setVisible(false);
    detail.type = null;
    detail.item = null;
    detail.source = null;
    detail.pointer = null;
    detail.pinned = false;
  }

  createCustomerCharacter() {
    this.customerSprite = this.add.sprite(CUSTOMER_POSE.x, CUSTOMER_POSE.y, 'reimu-customer', 1)
      .setOrigin(0.5, 0)
      .setCrop(0, 0, 627, CUSTOMER_POSE.cropHeight)
      .setScale(CUSTOMER_POSE.scale)
      .setDepth(4)
      .setVisible(false);
  }

  setCustomerBustFrame() {
    const visitorSprite = VISITOR_SPRITES[this.currentGuest?.name];
    if (visitorSprite) {
      this.customerSprite.setTexture(visitorSprite.enter)
        .setCrop(0, 0, VISITOR_SPRITE_SIZE.width, VISITOR_SPRITE_SIZE.height)
        .setScale(VISITOR_SPRITE_SIZE.scale)
        .setOrigin(0.5, 0)
        .setFlipX(false);
      return;
    }
    if (this.currentGuest?.name === '普通妖精·红') {
      this.customerSprite.setTexture('ordinary-fairy-red').setFrame(0)
        .setCrop(0, 0, FAIRY_SPRITE_SIZE, FAIRY_CROP_HEIGHT)
        .setScale(FAIRY_SPRITE_SCALE);
      return;
    }
    this.customerSprite.setTexture('reimu-customer').setFrame(1)
      .setCrop(0, 0, 627, CUSTOMER_POSE.cropHeight)
      .setScale(CUSTOMER_POSE.scale);
  }

  hasCustomerArt(guest = this.currentGuest) {
    return guest?.name === '博丽灵梦' || guest?.name === '普通妖精·红'
      || Boolean(VISITOR_SPRITES[guest?.name]);
  }

  startCustomerIdle() {
    this.customerIdleTween?.stop();
    if (!this.customerSprite?.visible) return;
    const baseY = CUSTOMER_POSE.y;
    this.customerSprite.y = baseY;
    this.customerIdleTween = this.tweens.add({
      targets: this.customerSprite,
      y: baseY - 2.5,
      duration: 900,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  stopCustomerIdle() {
    this.customerIdleTween?.stop();
    this.customerIdleTween = null;
  }

  startCustomerArrival() {
    if (this.customerTween) this.customerTween.stop();
    this.customerWalkTween?.stop();
    this.customerWalkTween = null;
    this.stopCustomerIdle();
    if (!this.currentGuest) {
      this.startNextVisitor();
      return;
    }
    this.phase = 'arriving';
    this.customerState = 'arriving';
    this.hideSellerOfferCards();
    const hasCustomerArt = this.hasCustomerArt();
    this.customerSprite.setVisible(hasCustomerArt).setActive(hasCustomerArt);
    if (hasCustomerArt) {
      this.setCustomerBustFrame();
      const entryStartX = -this.customerSprite.displayWidth / 2 - 8;
      this.customerSprite.setPosition(entryStartX, CUSTOMER_POSE.y).setFlipX(false).setAlpha(1);
      const stepBob = VISITOR_SPRITES[this.currentGuest.name]?.bob ?? CUSTOMER_STEP_BOB;
      this.customerWalkTween = this.tweens.add({
        targets: this.customerSprite,
        y: CUSTOMER_POSE.y - stepBob,
        duration: CUSTOMER_STEP_DURATION,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
    }
    this.dialogueNameText.setText(this.currentGuest.name);
    this.dialogueText.setText(this.currentGuest.line);
    this.counterPrompt.setText('来客正在进店').setVisible(true);
    this.actionHint.setText('来客到柜台后，按其交易方向收购或出售商品。');
    this.renderVisitorHeader();
    this.updateState();
    this.customerTween = this.tweens.add({
      targets: hasCustomerArt ? this.customerSprite : this.dialogueText,
      ...(hasCustomerArt ? { x: CUSTOMER_POSE.x } : { alpha: 0.65 }),
      duration: hasCustomerArt ? CUSTOMER_WALK_DURATION : 700,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.customerTween = null;
        this.customerWalkTween?.stop();
        this.customerWalkTween = null;
        this.customerState = 'waiting';
        this.phase = 'presented';
        if (hasCustomerArt) {
          this.customerSprite.setPosition(CUSTOMER_POSE.x, CUSTOMER_POSE.y).setAlpha(1);
          this.setCustomerBustFrame();
          this.startCustomerIdle();
        }
        if (this.currentGuest.role === 'seller' && this.sellerOfferItems.length) {
          this.renderSellerOfferCards();
          this.counterPrompt.setText('客人把带来的商品都摆在柜台上 · 拖选一件议价').setVisible(true);
          this.actionHint.setText('收购价以商品基准价值为参考，可与来客议价。');
        } else {
          this.hideSellerOfferCards();
          this.counterPrompt.setText(`来客想买：${this.currentGuest.interests.join('、')}`).setVisible(true);
          this.actionHint.setText('从储物柜拖一件符合兴趣的商品到议价柜台。');
        }
        this.dialogueText.setAlpha(1).setText(this.currentGuest.line);
        this.updateGuestRecord();
        this.updateState();
      },
    });
  }

  startNextVisitor() {
    this.activeSaleItem = null;
    this.activeSaleOrigin = null;
    this.currentTradePrice = null;
    this.bargainUsed = false;
    this.saleCounterCard?.destroy();
    this.saleCounterCard = null;
    this.customerWatchItem = null;
    this.sellerOfferItems = [];
    this.hideSellerOfferCards();
    this.bulkQuoteText?.setText('');
    if (!this.visitorQueue.length) {
      this.closeBusinessDay();
      return;
    }
    this.currentGuest = this.visitorQueue.shift();
    this.currentGuest.remainingBudget ??= this.currentGuest.budget;
    this.currentGuest.purchasesMade ??= 0;
    this.currentGuest.purchasedDefinitionIds ??= [];
    this.visitorsServed += 1;
    if (this.currentGuest.role === 'seller') {
      const pool = [...this.currentGuest.sellItems];
      for (let index = pool.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
      }
      const offerCount = Math.min(pool.length, 2 + (Math.random() < 0.42 ? 1 : 0));
      this.currentGuest.offerItemIds = pool.slice(0, offerCount);
      this.currentGuest.offerCursor = 0;
      this.currentGuest.offerItemId = this.currentGuest.offerItemIds[0] || null;
      this.sellerOfferItems = this.currentGuest.offerItemIds.map((id) => this.createSellerOfferItem(id));
      this.customerWatchItem = this.sellerOfferItems[0] || null;
      this.setAppraisalItem(this.customerWatchItem);
    } else {
      this.currentGuest.offerItemIds = [];
      this.setAppraisalItem(null);
    }
    this.renderStock();
    this.startCustomerArrival();
  }

  createSellerOfferItem(itemId) {
    if (!itemId) return null;
    const definition = ITEM_DEFINITIONS[itemId];
    const hasYouki = Boolean(definition?.canHoldYouki) && Math.random() < 0.4;
    return this.itemStore.create(itemId, {
      state: ITEM_STATE.CUSTOMER_HELD,
      owner: ITEM_OWNER.CUSTOMER,
      condition: 0.45 + Math.random() * 0.5,
      youkiLevel: hasYouki ? 1 + Math.floor(Math.random() * 3) : 0,
      acquiredAt: null,
    });
  }

  beginBusinessDay() {
    this.visitorQueue = [];
    this.visitorsToday = 0;
    this.visitorsServed = 0;
    this.currentGuest = null;
    this.currentTradePrice = null;
    this.bargainUsed = false;
    this.customerState = 'away';
    this.phase = 'prep';
    this.renderDayPrep();
    this.updateState();
  }

  openShop() {
    if (this.phase !== 'prep') return;
    this.visitorQueue = createDailyVisitors({ day: this.day, popularity: this.popularity });
    this.visitorsToday = this.visitorQueue.length;
    this.visitorsServed = 0;
    this.currentGuest = null;
    this.startNextVisitor();
  }

  renderDayPrep() {
    this.currentGuest = null;
    this.customerWatchItem = null;
    this.customerSprite.setVisible(false).setActive(false);
    this.hideSellerOfferCards();
    this.counterPrompt.setText('开门后，来客将依次到店').setVisible(true);
    this.dialogueNameText.setText('开门准备');
    this.dialogueText.setAlpha(1).setText('先整理储物柜。开门后，来客会按今日客流队列进店交易。');
    this.actionHint.setText('整理库存后按顶部“开门营业”，接待来客并完成收购与零售。');
    this.estimateText?.setText('——').setColor('#e8e0cd');
    this.offerText?.setText('——').setColor('#e8e0cd');
    this.renderVisitorHeader();
    this.updateDayButton();
  }

  handleDayControl() {
    if (this.phase === 'prep') {
      this.openShop();
    } else if (this.phase === 'closed') {
      this.openNightActions();
    } else {
      this.showToast(`正在营业 · 还有 ${this.visitorQueue.length + 1} 位来客待接待`, 1500);
    }
  }

  updateDayButton() {
    if (!this.nightButton?.text) return;
    this.nightButton.text.setText(this.phase === 'prep' ? '开门营业'
      : this.phase === 'closed' ? '夜间行动' : '营业中');
  }

  closeBusinessDay() {
    this.currentGuest = null;
    this.customerWatchItem = null;
    this.customerState = 'away';
    this.phase = 'closed';
    this.customerSprite.setVisible(false).setActive(false);
    this.hideSellerOfferCards();
    this.counterPrompt.setText('今日来客已接待完毕').setVisible(true);
    this.dialogueNameText.setText('打烊');
    this.dialogueText.setAlpha(1).setText('店铺暂时安静下来。整理好库存后，可以选择一项夜间行动。');
    this.actionHint.setText('完成人气与商品准备后，进入夜间行动推进到下一天。');
    this.renderVisitorHeader();
    this.updateDayButton();
    this.updateState();
  }

  renderVisitorHeader() {
    this.dayText?.setText(`第 ${this.day} 天`);
    this.visitorText?.setText(this.phase === 'prep' ? '准备营业' : `来客 ${Math.min(this.visitorsServed, this.visitorsToday)} / ${this.visitorsToday}`);
    this.popularityText?.setText(`人气 ${this.popularity}`);
  }

  updateGuestRecord() {
    if (!this.currentGuest) {
      this.guestDetailHint?.setVisible(false);
      this.guestInfoZone?.setVisible(false);
      if (this.hoverDetail?.type === 'guest') this.hideHoverDetail();
      return;
    }
    this.dialogueNameText?.setText(this.currentGuest.name);
    this.guestDetailHint?.setText(this.touchMode ? '触碰查看来客详情' : '来客详情 · 悬停').setVisible(true);
    this.guestInfoZone?.setVisible(true);
    if (this.guestRecordText) this.guestRecordText.setText(`${this.currentGuest.special ? '特别来访' : this.currentGuest.species} · ${this.currentGuest.role === 'seller' ? '出售物品' : '购买商品'}`);
    if (this.guestDetailText) this.guestDetailText.setText(this.currentGuest.role === 'seller'
      ? `${this.currentGuest.name}带来 ${this.sellerOfferItems.length} 件商品。${this.customerWatchItem ? `当前查看：${this.itemName(this.customerWatchItem)}。` : ''}`
      : `兴趣：${this.currentGuest.interests.join('、')}\n预算：${this.currentGuest.remainingBudget ?? this.currentGuest.budget} 文`);
    const visibleYouki = this.appraisalItem?.youkiLevel || this.customerWatchItem?.youkiLevel || 0;
    if (this.youkiText) this.youkiText.setText(this.currentGuest.canSeeYouki && visibleYouki
      ? `来客察觉到物品上有 ${visibleYouki} 道紫色妖力纹路。` : '');
    if (this.hoverDetail?.type === 'guest') this.refreshHoverDetail();
  }

  refreshTradeQuoteDisplay(item) {
    if (!item || !this.currentGuest) return;
    const definition = this.itemDefinition(item);
    const sellingToShop = this.currentGuest.role === 'seller';
    this.estimateLabel?.setText(sellingToShop ? '参考价值' : '商品价值');
    this.offerLabel?.setText(sellingToShop ? '收购报价' : '出售价格');
    this.estimateText?.setText(`${definition.baseValue} 文`).setColor('#e2b86f');
    this.offerText?.setText(`${(this.currentTradePrice ?? 0).toLocaleString('zh-CN')} 文`).setColor('#e2b86f');
    const bulkPlan = sellingToShop ? this.getBulkPurchasePlan() : null;
    this.bulkQuoteText?.setText(bulkPlan?.ok
      ? `整批 ${bulkPlan.offers.length} 件 · 优惠 ${bulkPlan.discount}% · ${bulkPlan.totalPrice} 文`
      : bulkPlan?.reason === 'inventory-full' ? '整批收购需要更多储物空间' : '');
    this.counterPrompt?.setVisible(false);
    this.setAppraisalItem(item);
    if (sellingToShop) {
      this.dialogueText?.setText(`${this.currentGuest.name}：${definition.name}按 ${this.currentTradePrice} 文收购，可以吗？`);
      this.actionHint?.setText('可还价一次，也可确认收购或婉拒。');
    } else {
      this.dialogueText?.setText(`${this.currentGuest.name}：我想买${definition.name}，这件标价 ${this.currentTradePrice} 文。`);
      this.actionHint?.setText(`顾客剩余预算 ${this.currentGuest.remainingBudget ?? this.currentGuest.budget} 文 · 可还价一次或结束交易。`);
    }
  }

  departCustomer() {
    if (!this.currentGuest || this.customerState === 'departing' || this.customerState === 'away') return;
    if (this.currentGuest.role === 'seller') {
      for (const item of this.sellerOfferItems) {
        if (item.owner !== ITEM_OWNER.CUSTOMER) continue;
        try {
          if (item.state === ITEM_STATE.PENDING_PURCHASE) {
            this.itemStore.transition(item, ITEM_STATE.CUSTOMER_HELD, {
              expectedState: ITEM_STATE.PENDING_PURCHASE,
              owner: ITEM_OWNER.CUSTOMER,
            });
          }
          if (item.state === ITEM_STATE.CUSTOMER_HELD) {
            this.itemStore.transition(item, ITEM_STATE.RETURNED, {
              expectedState: ITEM_STATE.CUSTOMER_HELD,
              owner: null,
            });
          }
        } catch { /* A completed purchase is already owned by the shop. */ }
      }
      this.sellerOfferItems = [];
      this.currentGuest.offerItemIds = [];
      if (this.appraisalItem?.state === ITEM_STATE.RETURNED) this.renderAppraisalRecord();
    }
    this.customerState = 'departing';
    this.stopCustomerIdle();
    this.hideSellerOfferCards();
    this.counterPrompt.setVisible(false);
    const hasCustomerArt = this.hasCustomerArt();
    const visitorSprite = VISITOR_SPRITES[this.currentGuest?.name];
    const isOrdinaryFairy = this.currentGuest?.name === '普通妖精·红';
    if (hasCustomerArt) {
      if (visitorSprite) {
        this.customerSprite.setTexture(visitorSprite.leave)
          .setCrop(0, 0, VISITOR_SPRITE_SIZE.width, VISITOR_SPRITE_SIZE.height)
          .setScale(VISITOR_SPRITE_SIZE.scale)
          .setOrigin(0.5, 0)
          .setFlipX(false).setAlpha(1).setY(CUSTOMER_POSE.y);
      } else if (isOrdinaryFairy) {
        this.customerSprite.setTexture('ordinary-fairy-front')
          .setCrop(0, 0, FAIRY_FRONT_SIZE.width, FAIRY_FRONT_SIZE.height)
          .setScale(FAIRY_FRONT_SIZE.scale)
          .setOrigin(0.5, 0)
          .setFlipX(false).setAlpha(1).setY(CUSTOMER_POSE.y);
      } else {
        this.customerSprite.setFlipX(true).setAlpha(1).setY(CUSTOMER_POSE.y);
      }
      const stepBob = visitorSprite?.bob ?? CUSTOMER_STEP_BOB;
      this.customerWalkTween = this.tweens.add({
        targets: this.customerSprite,
        y: CUSTOMER_POSE.y - stepBob,
        duration: CUSTOMER_STEP_DURATION,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
    }
    this.actionHint.setText(`交易已结束，${this.currentGuest?.name || '来客'}正在离店。`);
    this.updateState();
    const next = () => {
      this.customerTween = null;
      this.customerWalkTween?.stop();
      this.customerWalkTween = null;
      this.customerState = 'away';
      this.customerSprite.setVisible(false).setAlpha(1).setPosition(CUSTOMER_POSE.x, CUSTOMER_POSE.y);
      this.currentGuest = null;
      this.phase = 'arriving';
      this.renderVisitorHeader();
      this.updateState();
      this.time.delayedCall(400, () => this.startNextVisitor());
    };
    if (!hasCustomerArt) {
      this.time.delayedCall(500, next);
      return;
    }
    this.customerTween = this.tweens.add({
      targets: this.customerSprite,
      x: -this.customerSprite.displayWidth / 2 - 8,
      duration: CUSTOMER_WALK_DURATION,
      ease: 'Sine.easeIn',
      onComplete: next,
    });
  }

  drawCounterItem() {
    this.sellerOfferLayer = this.add.container(0, 0).setDepth(16).setVisible(false);
    this.sellerOfferCards = [];
    this.customerWatch = null;
  }

  hideSellerOfferCards() {
    if (this.hoverDetail?.source && this.sellerOfferCards?.includes(this.hoverDetail.source)) this.hideHoverDetail();
    this.sellerOfferLayer?.setVisible(false);
    for (const card of this.sellerOfferCards || []) {
      card.setVisible(false).setActive(false).disableInteractive();
    }
  }

  renderSellerOfferCards() {
    if (!this.sellerOfferLayer) return;
    for (const card of this.sellerOfferCards || []) card.destroy();
    this.sellerOfferCards = [];
    this.customerWatch = null;
    const outstanding = this.sellerOfferItems.filter((item) => item.owner === ITEM_OWNER.CUSTOMER
      && [ITEM_STATE.CUSTOMER_HELD, ITEM_STATE.PENDING_PURCHASE].includes(item.state));
    const preparedItem = this.phase === 'prepared' ? this.customerWatchItem : null;
    const trayItems = outstanding.filter((item) => item !== preparedItem);
    const rowStartX = trayItems.length >= 3 ? 804 : trayItems.length === 2 ? 880 : 958;

    for (const [index, item] of outstanding.entries()) {
      const isPrepared = item === preparedItem;
      const x = isPrepared ? 990 : rowStartX + trayItems.indexOf(item) * 146;
      const y = isPrepared ? 516 : 394;
      const definition = this.itemDefinition(item);
      const aura = Boolean(this.currentGuest?.canSeeYouki && item.youkiLevel > 0);
      const card = this.add.container(x, y);
      const g = this.add.graphics();
      g.fillStyle(0x30211c, 0.98).fillRect(0, 0, 138, 72);
      g.lineStyle(2, aura ? 0xb879d8 : 0xb28a4c, 1).strokeRect(1, 1, 136, 70);
      card.add(g);
      if (definition.sprite && this.textures.exists(definition.sprite.atlas)) {
        this.addItemArtwork(card, definition, 29, 36, 48, 0);
      } else {
        const icon = this.add.graphics();
        this.drawInventoryIcon(icon, definition.icon, 0, 0);
        icon.setPosition(29, 36).setScale(0.62);
        card.add(icon);
      }
      card.add(this.add.text(58, 15, definition.name, {
        fontFamily: FONT, fontSize: definition.name.length > 6 ? '10px' : '12px',
        color: '#e8e0cd', fontStyle: 'bold',
      }));
      card.add(this.add.text(58, 39, `参考 ${definition.baseValue} 文`, {
        fontFamily: FONT, fontSize: '10px', color: '#e2b86f',
      }));
      card.setSize(138, 72).setData('sellerOfferCard', true)
        .setData('sellerOfferItem', item)
        .setData('itemInstanceId', item.instanceId)
        .setData('origin', { x, y });
      card.setInteractive(this.containerHitArea(138, 72), Phaser.Geom.Rectangle.Contains);
      card.on('pointerover', (pointer) => this.showItemHoverDetail(item, pointer, card));
      card.on('pointermove', (pointer) => this.moveHoverDetail(pointer, card));
      card.on('pointerdown', (pointer) => {
        if (pointer.wasTouch) this.showItemHoverDetail(item, pointer, card, true);
      });
      card.on('pointerout', () => {
        if (!this.hoverDetail?.pinned) this.hideHoverDetail(card);
      });
      if (!isPrepared && this.phase === 'presented') this.input.setDraggable(card);
      else card.disableInteractive();
      this.sellerOfferLayer.add(card);
      this.sellerOfferCards.push(card);
      if (isPrepared) this.customerWatch = card;
      else if (!this.customerWatch) this.customerWatch = card;
    }
    this.sellerOfferLayer.setVisible(outstanding.length > 0);
    this.customerWatchItem = preparedItem || this.customerWatch?.getData('sellerOfferItem') || null;
    if (this.phase === 'presented' && this.customerWatchItem) this.setAppraisalItem(this.customerWatchItem);
    if (this.mobileMode) this.hideSellerOfferCards();
  }

  drawInventory() {
    this.panel(24, STORAGE_PANEL_Y, 930, H - STORAGE_PANEL_Y, 0x10161b, 0.97);
    this.text(42, 478, '储物柜 · 网格库存', 17, C.paper, { fontStyle: 'bold' });
    this.text(260, 482, this.touchMode ? '触碰查看详情 · 按住拖动整理'
      : '拖放整理 · 滚轮旋转 / 中键翻面 · 放不下自动退回', 11, C.muted);
    this.stockCapacityText = this.text(938, 482, '', 11, C.amber, { align: 'right' }).setOrigin(1, 0);
    this.drawGridSurface(STOCK_GRID);
    this.stockCards = [];
    this.renderStock();
  }

  renderStock() {
    this.hideHoverDetail();
    for (const card of this.stockCards || []) card.destroy();
    this.stockCards = [];
    for (const item of this.stock) {
      if (!this.isSaleQuoted(item)) this.stockCards.push(this.createItemCard(item, STOCK_GRID, 'stock'));
    }
    if (this.stockCapacityText) {
      this.stockCapacityText.setText(`占用 ${this.countCells(this.stock)} / ${STOCK_GRID.columns * STOCK_GRID.rows} 格`);
    }
  }

  drawGridSurface(grid) {
    const g = this.add.graphics().setDepth(11);
    const stepX = grid.cellWidth + grid.gap;
    const stepY = grid.cellHeight + grid.gap;
    const width = grid.columns * grid.cellWidth + (grid.columns - 1) * grid.gap;
    const height = grid.rows * grid.cellHeight + (grid.rows - 1) * grid.gap;
    g.fillStyle(0x17110f, 0.98).fillRect(grid.x, grid.y, width, height);
    g.lineStyle(1, 0x946b47, 0.9).strokeRect(grid.x - 1, grid.y - 1, width + 2, height + 2);
    g.lineStyle(1, 0x45312a, 0.94);
    for (let column = 1; column < grid.columns; column += 1) {
      const x = grid.x + column * stepX - grid.gap / 2;
      g.lineBetween(x, grid.y, x, grid.y + height);
    }
    for (let row = 1; row < grid.rows; row += 1) {
      const y = grid.y + row * stepY - grid.gap / 2;
      g.lineBetween(grid.x, y, grid.x + width, y);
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

  containerHitArea(width, height) {
    // Phaser Containers use a centered input origin while these cards are drawn from local (0, 0).
    return new Phaser.Geom.Rectangle(width / 2, height / 2, width, height);
  }

  getCellAt(x, y, grid) {
    const step = this.gridStep(grid);
    const column = Math.round((x - grid.x) / step.x);
    const row = Math.round((y - grid.y) / step.y);
    if (column < 0 || column >= grid.columns || row < 0 || row >= grid.rows) return null;
    const snapX = grid.x + column * step.x;
    const snapY = grid.y + row * step.y;
    if (Math.abs(x - snapX) > step.x / 2 || Math.abs(y - snapY) > step.y / 2) return null;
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

  repairGridPlacements(items, grid, overflowItems = null, overflowGrid = null) {
    const placed = [];
    const ordered = [...items].sort((a, b) => a.row - b.row || a.column - b.column);
    for (const item of ordered) {
      if (this.canPlaceItem(placed, item, item.column, item.row, grid)) {
        placed.push(item);
        continue;
      }

      const placement = this.findFreePlacement(placed, item, grid);
      if (placement) {
        item.column = placement.column;
        item.row = placement.row;
        placed.push(item);
        continue;
      }

      if (overflowItems && overflowGrid) {
        const overflowPlacement = this.findFreePlacement(overflowItems, item, overflowGrid);
        if (overflowPlacement) {
          try {
            this.itemStore.transition(item, ITEM_STATE.PLAYER_INVENTORY, {
              expectedState: ITEM_STATE.DISPLAY_CASE,
              column: overflowPlacement.column,
              row: overflowPlacement.row,
            });
            overflowItems.push(item);
            continue;
          } catch {
            // Keep the item in its current location if a save contains an unsupported state.
          }
        }
      }

      // A completely full or damaged save has no safe automatic destination.
      placed.push(item);
    }
  }

  migrateDisplayStockToInventory() {
    for (const item of [...this.displayStock].sort((a, b) => a.row - b.row || a.column - b.column)) {
      const placement = this.findFreePlacement(this.stock, item, STOCK_GRID);
      if (!placement) continue;
      try {
        this.itemStore.transition(item, ITEM_STATE.PLAYER_INVENTORY, {
          expectedState: ITEM_STATE.DISPLAY_CASE,
          column: placement.column,
          row: placement.row,
        });
        const quote = this.tradeService.saleQuotes.get(item.instanceId);
        if (quote) {
          this.tradeService.saleQuotes.set(item.instanceId, {
            ...quote,
            origin: {
              ...quote.origin,
              state: ITEM_STATE.PLAYER_INVENTORY,
              location: ITEM_LOCATION.INVENTORY,
              column: placement.column,
              row: placement.row,
            },
          });
        }
      } catch {
        // Keep a legacy item in its original state if its save data is malformed.
      }
    }
    this.displayStock = this.itemStore.at(ITEM_LOCATION.DISPLAY_CASE);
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
    card.on('pointerover', (pointer) => {
      this.setItemCardHover(card, true);
      this.showItemHoverDetail(item, pointer, card);
    });
    card.on('pointermove', (pointer) => this.moveHoverDetail(pointer, card));
    card.on('pointerdown', (pointer) => {
      this.setAppraisalItem(item);
      if (pointer.wasTouch) this.showItemHoverDetail(item, pointer, card, true);
    });
    card.on('pointerout', () => {
      this.setItemCardHover(card, false);
      if (!this.hoverDetail?.pinned) this.hideHoverDetail(card);
    });
    if (card.input) card.input.cursor = 'grab';
    this.input.setDraggable(card);
    return card;
  }

  paintItemCard(card, item, grid) {
    card.setData('hoverHighlight', null);
    card.removeAll(true);
    const footprint = this.getFootprint(item);
    const step = this.gridStep(grid);
    const width = footprint.width * grid.cellWidth + (footprint.width - 1) * grid.gap;
    const height = footprint.height * grid.cellHeight + (footprint.height - 1) * grid.gap;
    const definition = this.itemDefinition(item);
    if (item.youkiLevel > 0 && this.currentGuest?.canSeeYouki) {
      const g = this.add.graphics();
      for (const [column, row] of footprint.cells) {
        const x = column * step.x;
        const y = row * step.y;
        g.lineStyle(1.2, 0xb879d8, 0.9);
        for (let trace = 0; trace < item.youkiLevel; trace += 1) {
          g.lineBetween(x + 4 + trace * 4, y + grid.cellHeight - 5, x + 11 + trace * 4, y + 5);
        }
      }
      card.add(g);
    }

    const iconX = width / 2;
    const iconY = height / 2;
    this.addItemArtwork(card, definition, iconX, iconY, {
      width: width * 0.94,
      height: height * 0.94,
      rotation: (item.rotation || 0) * (Math.PI / 2),
      flipX: Boolean(item.flipped),
    }, 15);
    if (card.getData('hovered') || this.draggingItem === card) {
      this.drawItemCardHighlight(card, item, grid, this.draggingItem === card);
    }

    card.setSize(width, height)
      .setInteractive(this.containerHitArea(width, height), Phaser.Geom.Rectangle.Contains);
  }

  setItemCardHover(card, hovered) {
    if (!card?.active) return;
    card.setData('hovered', hovered);
    const data = card.getData('itemCard');
    if (!data) return;
    const grid = STOCK_GRID;
    const highlight = card.getData('hoverHighlight');
    highlight?.destroy();
    card.setData('hoverHighlight', null);
    if (hovered || this.draggingItem === card) {
      this.drawItemCardHighlight(card, data.item, grid, this.draggingItem === card);
    }
  }

  drawItemCardHighlight(card, item, grid, dragging = false) {
    const footprint = this.getFootprint(item);
    const step = this.gridStep(grid);
    const overlay = this.add.graphics();
    overlay.fillStyle(0xf0d79b, dragging ? 0.24 : 0.14);
    overlay.lineStyle(dragging ? 2 : 1, dragging ? 0xffe8b7 : 0xe0c184, dragging ? 1 : 0.86);
    for (const [column, row] of footprint.cells) {
      const x = column * step.x;
      const y = row * step.y;
      overlay.fillRect(x + 1, y + 1, grid.cellWidth - 2, grid.cellHeight - 2);
      overlay.strokeRect(x + 1.5, y + 1.5, grid.cellWidth - 3, grid.cellHeight - 3);
    }
    card.add(overlay);
    card.setData('hoverHighlight', overlay);
  }

  rotateDraggedItem(direction) {
    const card = this.draggingItem;
    if (!card?.active) return;
    const data = card.getData('itemCard');
    if (!data) return;
    rotateItem(data.item, direction);
    this.paintItemCard(card, data.item, STOCK_GRID);
    card.setData('itemCard', data);
    this.saveGameState();
    this.showToast(`已旋转 · ${this.getFootprint(data.item).width}×${this.getFootprint(data.item).height} 格`, 900);
  }

  flipDraggedItem() {
    const card = this.draggingItem;
    if (!card?.active) return;
    const data = card.getData('itemCard');
    if (!data) return;
    flipItem(data.item);
    this.paintItemCard(card, data.item, STOCK_GRID);
    card.setData('itemCard', data);
    this.saveGameState();
    this.showToast('已翻面', 900);
  }

  handleInventoryDrop(x, y, card) {
    const data = card.getData('itemCard');
    const item = data.item;
    const origin = card.getData('origin');
    if (x >= 970 && x <= 1256 && y >= 465 && y <= 695) {
      if (this.phase !== 'presented' || this.currentGuest?.role !== 'buyer') {
        this.restoreItemToOrigin(data);
        if (this.currentGuest?.role !== 'buyer') this.showToast('当前来客是卖家 · 请将来客带来的物品放上柜台', 1700);
        return;
      }
      const definition = this.itemDefinition(item);
      if (!this.currentGuest.interests.includes(definition.category)) {
        this.restoreItemToOrigin(data);
        this.showToast(`${this.currentGuest.name}对${definition.category}没有购买意向`, 1800);
        return;
      }
      const retailPrice = Math.round(definition.baseValue * ECONOMY.retailRate);
      const price = Math.min(retailPrice, this.currentGuest.remainingBudget ?? this.currentGuest.budget);
      const reservation = this.tradeService.quoteSale(item, price);
      if (!reservation.ok) {
        this.restoreItemToOrigin(data);
        this.showToast('物品状态已变化 · 无法准备出售', 1700);
        return;
      }
      this.activeSaleItem = reservation.item;
      this.currentTradePrice = price;
      this.bargainUsed = false;
      this.activeSaleOrigin = {
        ...reservation.origin,
        zone: data.zone,
        instanceId: item.instanceId,
      };
      this.phase = 'sellPrepared';
      this.hideSellerOfferCards();
      this.counterPrompt.setVisible(false);
      this.setAppraisalItem(item);
      this.refreshTradeQuoteDisplay(item);
      this.createSaleCounterCard(item);
      this.renderGrid(data.zone);
      this.showToast('自有商品已放上议价柜台 · 尚未成交', 2100);
      this.updateState();
      return;
    }
    const targetZone = x >= 24 && x <= 956 && y >= 465 && y <= 695 ? 'stock' : null;
    if (!targetZone) {
      this.restoreItemToOrigin(data);
      return;
    }
    const targetGrid = STOCK_GRID;
    const targetItems = this.getZoneItems(targetZone);
    // Drag coordinates preserve the original grab offset. Place using the card's
    // top-left, then snap that origin to the nearest grid cell.
    const cell = this.getCellAt(card.x, card.y, targetGrid);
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
      const nextState = ITEM_STATE.PLAYER_INVENTORY;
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
      this.showToast('商品已放入储物柜', 1500);
    }
    this.saveGameState();
  }

  getZoneItems(zone) {
    return this.stock;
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
    this.saveGameState();
  }

  renderGrid(zone) {
    this.renderStock();
  }

  createSaleCounterCard(item) {
    if (this.saleCounterCard) this.saleCounterCard.destroy();
    const card = this.add.container(990, 516).setDepth(16);
    const bg = this.add.graphics();
    bg.fillStyle(0x30211c, 1).fillRect(0, 0, 94, 58);
    bg.lineStyle(1, 0xb28a4c, 1).strokeRect(1, 1, 92, 56);
    card.add(bg);
    const definition = this.itemDefinition(item);
    this.addItemArtwork(card, definition, 27, 27, 38, 17);
    card.add(this.add.text(52, 16, definition.name, {
      fontFamily: FONT, fontSize: '10px', color: '#e8e0cd',
    }));
    this.saleCounterCard = card;
  }

  drawTradePanel() {
    this.panel(970, STORAGE_PANEL_Y, 286, H - STORAGE_PANEL_Y, 0x141a1e, 0.97);
    this.text(988, 478, '议价柜台', 17, C.paper, { fontStyle: 'bold' });
    this.text(1167, 481, '待交易', 11, C.muted);

    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x30211c, 1).fillRect(988, 510, 250, 70);
    g.lineStyle(1, 0x8d6948, 1).strokeRect(989, 511, 248, 68);
    this.counterPrompt = this.text(1000, 536, '把客人物品拖到此处', 11, C.muted);
    this.estimateLabel = this.text(1090, 520, '参考价值', 10, C.muted);
    this.estimateText = this.text(1133, 518, '——', 13, C.text);
    this.offerLabel = this.text(1090, 550, '收购报价', 10, C.muted);
    this.offerText = this.text(1133, 548, '——', 13, C.text);
    this.bulkQuoteText = this.text(988, 581, '', 10, C.mint);

    this.actionButtons = [];
    const actions = [
      { id: 'bargain', label: '议价', accent: C.mint },
      { id: 'buy', label: '单件收购', accent: C.amber },
      { id: 'buyLot', label: '整批收购', accent: C.amber },
      { id: 'decline', label: '婉拒', accent: C.red },
    ];
    const x0 = 988;
    const y = 595;
    const width = 59;
    const gap = 4;
    actions.forEach((action, index) => {
      const x = x0 + index * (width + gap);
      const art = this.buttonSkin(x + width / 2, y + 27, width, 54, 16);
      const graphics = this.add.graphics().setDepth(17);
      const label = this.text(x + width / 2, y + 13, action.label, 10, C.text, {
        fontStyle: 'bold', align: 'center', wordWrap: { width: width - 8 },
      }).setOrigin(0.5, 0);
      const zone = this.add.zone(x, y, width, 54).setOrigin(0, 0).setDepth(19)
        .setInteractive({ useHandCursor: true });
      const button = { ...action, x, y, width, height: 54, art, graphics, label, zone, enabled: false };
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

    this.actionHint = this.text(988, 652, '拖入客人物品后开启议价。', 11, C.muted, {
      wordWrap: { width: 250, useAdvancedWrap: true },
      lineSpacing: 3,
    }).setMaxLines(2);
  }

  drawToast() {
    this.toastArt = this.buttonSkin(640, 448, 360, 78, 27).setAlpha(0);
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
      case 'tea':
        g.fillStyle(0x82905a, 1).fillEllipse(cx - 8, cy + 3, 18, 10).fillEllipse(cx + 7, cy - 4, 18, 10);
        g.lineStyle(2, 0xb8a66f, 1).lineBetween(cx - 17, cy + 15, cx + 15, cy - 14);
        break;
      case 'pot':
        g.fillStyle(0x7c5141, 1).fillRoundedRect(cx - 20, cy - 7, 40, 27, 7);
        g.fillStyle(0x9d7153, 1).fillRect(cx - 17, cy - 13, 34, 6);
        g.lineStyle(4, 0x5f3c32, 1).strokeCircle(cx + 22, cy + 3, 8);
        break;
      case 'umbrella':
        g.fillStyle(0x8e483d, 1).fillTriangle(cx, cy - 23, cx - 25, cy + 3, cx + 25, cy + 3);
        g.lineStyle(2, 0xc49d67, 1).lineBetween(cx, cy - 21, cx, cy + 20);
        g.lineStyle(3, 0xb28a4c, 1).lineBetween(cx, cy + 18, cx + 7, cy + 24);
        break;
      case 'lantern':
        g.lineStyle(3, 0xb28a4c, 1).strokeCircle(cx, cy - 14, 10);
        g.fillStyle(0xc2954f, 1).fillRoundedRect(cx - 15, cy - 10, 30, 29, 7);
        g.fillStyle(0xf1d690, 0.8).fillRect(cx - 5, cy - 4, 10, 17);
        g.lineStyle(2, 0x554032, 1).lineBetween(cx - 15, cy - 3, cx + 15, cy - 3).lineBetween(cx - 15, cy + 11, cx + 15, cy + 11);
        break;
      case 'censer':
        g.fillStyle(0x807658, 1).fillRoundedRect(cx - 21, cy - 2, 42, 24, 8);
        g.fillStyle(0x4c4939, 1).fillEllipse(cx, cy - 5, 43, 10);
        g.lineStyle(2, 0xaaa07a, 1).lineBetween(cx - 12, cy - 14, cx + 11, cy - 14).lineBetween(cx - 8, cy - 20, cx + 8, cy - 20);
        break;
      case 'camera':
        g.fillStyle(0x33383a, 1).fillRoundedRect(cx - 24, cy - 16, 48, 33, 4);
        g.fillStyle(0xb28a4c, 1).fillRect(cx - 13, cy - 22, 22, 7);
        g.lineStyle(4, 0xb8b7ab, 1).strokeCircle(cx + 2, cy, 12);
        g.lineStyle(2, 0x64777b, 1).strokeCircle(cx + 2, cy, 6);
        break;
      case 'radio':
        g.fillStyle(0x765037, 1).fillRoundedRect(cx - 24, cy - 18, 48, 36, 4);
        g.lineStyle(2, 0xc0a166, 1).strokeRect(cx - 17, cy - 10, 23, 18);
        g.fillStyle(0x3d3328, 1).fillCircle(cx + 14, cy - 3, 4).fillCircle(cx + 14, cy + 9, 3);
        g.lineStyle(2, 0xd0bc8a, 1).lineBetween(cx - 18, cy + 13, cx + 18, cy + 13);
        break;
      case 'compass':
        g.fillStyle(0xc6b282, 1).fillCircle(cx, cy, 23);
        g.lineStyle(3, 0x5a4735, 1).strokeCircle(cx, cy, 20);
        g.fillStyle(0x9e5144, 1).fillTriangle(cx, cy - 16, cx - 5, cy + 6, cx + 4, cy + 4);
        g.fillStyle(0x4d6984, 1).fillTriangle(cx, cy + 16, cx - 5, cy - 3, cx + 4, cy - 2);
        break;
      case 'clock':
        this.drawWatchIcon(g, cx, cy, 0.78);
        break;
      case 'battery':
        g.fillStyle(0x556451, 1).fillRoundedRect(cx - 15, cy - 22, 30, 44, 4);
        g.fillStyle(0xbca06d, 1).fillRect(cx - 6, cy - 26, 12, 5);
        g.fillStyle(0x879274, 1).fillRect(cx - 9, cy - 11, 18, 5).fillRect(cx - 9, cy + 1, 18, 5);
        break;
      case 'wood':
        g.fillStyle(0x7c5734, 1).fillRoundedRect(cx - 24, cy - 13, 48, 25, 12);
        g.fillStyle(0xb38b5a, 1).fillEllipse(cx - 18, cy, 12, 22);
        g.lineStyle(2, 0x5b402a, 1).lineBetween(cx - 4, cy - 7, cx + 17, cy - 7).lineBetween(cx - 4, cy + 2, cx + 17, cy + 2);
        break;
      case 'ironOre':
      case 'copperOre':
        g.fillStyle(type === 'ironOre' ? 0x666d6d : 0x9b6940, 1).fillPoints([
          { x: cx - 22, y: cy - 5 }, { x: cx - 8, y: cy - 22 }, { x: cx + 15, y: cy - 19 },
          { x: cx + 24, y: cy + 3 }, { x: cx + 7, y: cy + 22 }, { x: cx - 18, y: cy + 17 },
        ], true);
        g.fillStyle(type === 'ironOre' ? 0xb0b5b0 : 0xd4a16b, 1).fillCircle(cx - 7, cy - 7, 4).fillCircle(cx + 11, cy + 7, 3);
        break;
      case 'herb':
        g.lineStyle(3, 0x7da06d, 1).lineBetween(cx, cy + 21, cx, cy - 17);
        for (let index = 0; index < 4; index += 1) {
          const y = cy + 11 - index * 9;
          g.fillStyle(index % 2 ? 0x718d57 : 0x92a96c, 1).fillEllipse(cx - 9, y, 18, 8).fillEllipse(cx + 9, y - 4, 18, 8);
        }
        break;
      case 'mushroom':
        g.fillStyle(0xe0cfaa, 1).fillRoundedRect(cx - 8, cy - 3, 16, 25, 5);
        g.fillStyle(0x98684d, 1).fillEllipse(cx, cy - 8, 42, 24);
        g.fillStyle(0xc39a6b, 1).fillCircle(cx - 10, cy - 9, 3).fillCircle(cx + 8, cy - 13, 3);
        break;
      case 'flower':
        g.lineStyle(3, 0x758e55, 1).lineBetween(cx, cy + 23, cx, cy + 1);
        g.fillStyle(0xe5c76e, 1).fillCircle(cx, cy - 7, 7);
        for (let index = 0; index < 8; index += 1) {
          const angle = index * Math.PI / 4;
          g.fillStyle(0xe5c76e, 1).fillCircle(cx + Math.cos(angle) * 11, cy - 7 + Math.sin(angle) * 11, 5);
        }
        g.fillStyle(0x73925a, 1).fillEllipse(cx - 9, cy + 12, 15, 7);
        break;
      case 'rice':
        g.fillStyle(0xe4d9bd, 1).fillEllipse(cx, cy + 2, 40, 26);
        for (let index = -2; index <= 2; index += 1) g.fillStyle(0xf3ebd7, 1).fillEllipse(cx + index * 6, cy - 2, 6, 12);
        break;
      case 'pickles':
        g.fillStyle(0xd9cbaa, 1).fillRoundedRect(cx - 17, cy - 17, 34, 37, 5);
        g.fillStyle(0x728642, 1).fillRect(cx - 11, cy - 11, 22, 25);
        g.lineStyle(2, 0x8d6747, 1).lineBetween(cx - 18, cy - 12, cx + 18, cy - 12).lineBetween(cx - 12, cy - 21, cx + 12, cy - 21);
        break;
      case 'dango':
        g.lineStyle(3, 0xb28a4c, 1).lineBetween(cx - 20, cy + 20, cx + 16, cy - 18);
        g.fillStyle(0x9e5345, 1).fillCircle(cx + 12, cy - 13, 9);
        g.fillStyle(0xe5d8ba, 1).fillCircle(cx, cy - 1, 9);
        g.fillStyle(0x78916a, 1).fillCircle(cx - 12, cy + 12, 9);
        break;
      case 'riceSeed':
      case 'flowerSeed':
        g.fillStyle(type === 'riceSeed' ? 0xd3bd77 : 0x889b5e, 1).fillEllipse(cx - 9, cy, 10, 5).fillEllipse(cx + 4, cy - 5, 10, 5).fillEllipse(cx + 8, cy + 8, 10, 5);
        break;
      case 'youkiCrystal':
        g.fillStyle(0x844db2, 1).fillTriangle(cx, cy - 25, cx - 20, cy + 17, cx + 20, cy + 17);
        g.fillStyle(0xc18be5, 1).fillTriangle(cx, cy - 25, cx + 2, cy + 17, cx + 20, cy + 17);
        g.lineStyle(2, 0xe0b8ff, 1).lineBetween(cx - 2, cy - 15, cx - 2, cy + 12);
        break;
      default:
        g.lineStyle(2, 0x555e5d, 1).strokeRect(cx - 22, cy - 22, 44, 44);
        g.lineStyle(2, 0x555e5d, 1).lineBetween(cx - 13, cy, cx + 13, cy);
        break;
    }
  }

  addItemArtwork(target, definition, x, y, size, depth = 15) {
    const sprite = definition.sprite;
    if (sprite && this.textures.exists(sprite.atlas)) {
      const bounds = typeof size === 'number' ? { width: size, height: size } : size;
      const rotation = bounds.rotation || 0;
      const baseAspect = definition.footprint.width / definition.footprint.height;
      const quarterTurns = Math.round(rotation / (Math.PI / 2));
      const isQuarterTurn = Math.abs(quarterTurns) % 2 === 1;
      const visibleAspect = isQuarterTurn
        ? 1 / baseAspect
        : baseAspect;
      const displayWidth = Math.min(bounds.width, bounds.height * visibleAspect);
      const displayHeight = Math.min(bounds.height, bounds.width / visibleAspect);
      const image = this.add.image(x, y, sprite.atlas, sprite.frame)
        .setDisplaySize(isQuarterTurn ? displayHeight : displayWidth, isQuarterTurn ? displayWidth : displayHeight)
        .setRotation(rotation)
        .setFlipX(Boolean(bounds.flipX))
        .setDepth(depth);
      if (target !== this) target.add(image);
      else this.appraisalSprite = image;
      return image;
    }
    const icon = this.add.graphics().setDepth(depth);
    const bounds = typeof size === 'number' ? { width: size, height: size } : size;
    const scale = Math.min(bounds.width, bounds.height) / 60;
    this.drawInventoryIcon(icon, definition.icon, x, y);
    icon.setScale(scale).setPosition(x * (1 - scale), y * (1 - scale));
    if (target !== this) target.add(icon);
    else this.appraisalSprite = icon;
    return icon;
  }

  createActions() {
    this.input.on('pointerdown', () => this.game.canvas.focus({ preventScroll: true }));
    this.input.keyboard.on('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (this.bargainLayer) {
          this.closeBargainMenu();
          return;
        }
        if (this.nightLayer) {
          this.nightLayer.destroy(true);
          this.nightLayer = null;
          return;
        }
        this.setRoom('shop');
        return;
      }
      if (event.ctrlKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        this.saveGameState(true);
        return;
      }
      if (event.key === '1' || event.key === '2' || event.key === '3' || event.key === '4') {
        this.setRoom(({ 1: 'shop', 2: 'workshop', 3: 'research', 4: 'garden' })[event.key]);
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
      if (event.key.toLowerCase() === 'n') this.openNightActions();
    });
  }

  activate(id) {
    if (id === 'bargain' && ['prepared', 'sellPrepared'].includes(this.phase) && !this.bargainUsed) {
      this.openBargainMenu();
      return;
    } else if (id === 'buyLot' && this.phase === 'prepared' && this.currentGuest?.role === 'seller') {
      const plan = this.getBulkPurchasePlan();
      if (!plan?.ok) {
        this.showToast(plan?.reason === 'inventory-full' ? '储物柜空间不足 · 请逐件挑选' : '当前没有可整批收购的货单', 1900);
        this.updateState();
        return;
      }
      if (this.tradeService.balance < plan.totalPrice) {
        this.showToast(`整批收购需要 ${plan.totalPrice} 文 · 余额不足`, 1900);
        this.updateState();
        return;
      }

      const offers = plan.offers.map((offer) => {
        const item = offer.item;
        if (item.state === ITEM_STATE.CUSTOMER_HELD) {
          this.itemStore.transition(item, ITEM_STATE.PENDING_PURCHASE, {
            expectedState: ITEM_STATE.CUSTOMER_HELD,
            owner: ITEM_OWNER.CUSTOMER,
          });
        }
        return { itemOrId: item.instanceId, placement: offer.placement, definitionId: offer.definitionId };
      });
      const result = this.tradeService.purchaseBatch({
        offers,
        totalPrice: plan.totalPrice,
        canPlace: (_item, point, index) => point.column === offers[index]?.placement.column
          && point.row === offers[index]?.placement.row,
        acquiredAt: { day: this.day, source: `customer:${this.currentGuest.id}:bulk` },
      });
      if (!result.ok) {
        for (const offer of offers) {
          const item = this.itemStore.find(offer.itemOrId);
          if (item?.state === ITEM_STATE.PENDING_PURCHASE) {
            this.itemStore.transition(item, ITEM_STATE.CUSTOMER_HELD, {
              expectedState: ITEM_STATE.PENDING_PURCHASE,
              owner: ITEM_OWNER.CUSTOMER,
            });
          }
        }
        this.showToast(result.reason === 'insufficient-funds' ? '余额不足 · 整批收购未提交'
          : result.reason === 'inventory-full' ? '储物柜空间不足 · 整批收购未提交' : '货单状态已变化 · 请重新确认', 1900);
        this.updateState();
        return;
      }

      const boughtNames = result.items.map((item) => this.itemName(item));
      this.currentGuest.offerItemIds = [];
      this.currentGuest.offerCursor = 0;
      this.currentGuest.offerItemId = null;
      this.sellerOfferItems = [];
      this.phase = 'bought';
      this.popularity += 1;
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 文`);
      this.renderStock();
      this.renderVisitorHeader();
      this.setAppraisalItem(result.items[0]);
      this.dialogueText.setText(`森近霖之助：这批货我全收了，共 ${boughtNames.length} 件。`);
      this.actionHint.setText(`整批收购成功 · ${boughtNames.join('、')} · 优惠 ${plan.discount}%`);
      this.hideSellerOfferCards();
      this.showToast(`整批收购 ${boughtNames.length} 件 · 优惠 ${plan.discount}% · 支出 ${plan.totalPrice} 文`, 2200);
      this.customerWatchItem = result.items[0];
      this.departCustomer();
    } else if (id === 'buy' && this.phase === 'prepared' && this.currentGuest?.role === 'seller') {
      const item = this.customerWatchItem;
      const price = this.currentTradePrice;
      if (!item || this.tradeService.balance < price) {
        this.showToast('余额不足 · 交易未提交', 1900);
        this.updateState();
        return;
      }
      const placement = this.findFreePlacement(this.stock, item, STOCK_GRID);
      if (!placement) {
        this.showToast('储物柜没有可用空间 · 物品仍在柜台', 1900);
        this.updateState();
        return;
      }
      const result = this.tradeService.purchase({
        itemOrId: item.instanceId,
        price,
        placement,
        canPlace: (_candidate, point) => this.canPlaceItem(this.stock, item, point.column, point.row, STOCK_GRID),
        acquiredAt: { day: this.day, source: `customer:${this.currentGuest.id}` },
      });
      if (!result.ok) {
        this.showToast(result.reason === 'insufficient-funds' ? '余额不足 · 交易未提交'
          : result.reason === 'inventory-full' ? '储物柜没有可用空间 · 物品仍在柜台' : '交易状态已变化 · 请重新确认', 1900);
        this.updateState();
        return;
      }
      this.popularity += 1;
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 文`);
      this.renderAppraisalRecord();
      this.renderStock();
      this.hideSellerOfferCards();
      this.renderVisitorHeader();
      this.sellerOfferItems = this.sellerOfferItems.filter((offerItem) => offerItem !== item);
      this.currentGuest.offerItemIds = this.sellerOfferItems.map((offerItem) => offerItem.definitionId);
      this.currentGuest.offerCursor = 0;
      this.customerWatchItem = null;
      this.currentTradePrice = null;
      const remainingOffers = this.sellerOfferItems.length;
      if (remainingOffers > 0) {
        this.dialogueText.setText(`森近霖之助：收下${this.itemName(item)}。${this.currentGuest.name}还有 ${remainingOffers} 件货。`);
        this.phase = 'presented';
        this.customerState = 'waiting';
        this.renderSellerOfferCards();
        this.setAppraisalItem(this.sellerOfferItems[0]);
        this.counterPrompt.setText('其余商品仍在柜台上 · 拖选一件议价').setVisible(true);
        this.actionHint.setText(`已收购 ${this.itemName(item)} · 剩余 ${remainingOffers} 件商品可选。`);
        this.showToast(`单件收购成功 · 支出 ${price} 文 · 其他商品仍在柜台`, 1800);
      } else {
        this.phase = 'bought';
        this.dialogueText.setText(`森近霖之助：收下${this.itemName(item)}，记入库存。`);
        this.actionHint.setText('本次来货已处理；商品已记入储物柜。');
        this.showToast(`收购成功 · 支出 ${price} 文 · 人气 +1`, 1900);
        this.customerWatchItem = item;
        this.departCustomer();
      }
    } else if (id === 'buy' && this.phase === 'sellPrepared' && this.activeSaleItem && this.currentGuest?.role === 'buyer') {
      const item = this.activeSaleItem;
      const price = this.currentTradePrice;
      const result = this.tradeService.sell(item.instanceId, price, ITEM_OWNER.CUSTOMER);
      if (!result.ok) {
        this.showToast('物品状态已变化 · 出售未提交', 1700);
        this.updateState();
        return;
      }
      const soldZone = this.activeSaleOrigin?.zone;
      this.popularity += 1;
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 文`);
      this.dialogueText.setText(`${this.currentGuest.name}：成交，我收下${this.itemName(item)}了。`);
      this.currentGuest.remainingBudget = Math.max(0, (this.currentGuest.remainingBudget ?? this.currentGuest.budget) - price);
      this.currentGuest.purchasesMade = (this.currentGuest.purchasesMade || 0) + 1;
      this.currentGuest.purchasedDefinitionIds = [...(this.currentGuest.purchasedDefinitionIds || []), item.definitionId];
      this.saleCounterCard?.destroy();
      this.saleCounterCard = null;
      this.activeSaleItem = null;
      this.activeSaleOrigin = null;
      this.currentTradePrice = null;
      this.renderGrid(soldZone);
      this.renderVisitorHeader();
      const canContinueShopping = this.currentGuest.purchasesMade < this.currentGuest.purchaseLimit
        && this.currentGuest.remainingBudget > 0
        && this.hasBuyerStockInterest();
      if (canContinueShopping) {
        this.phase = 'presented';
        this.customerState = 'waiting';
        this.bargainUsed = false;
        this.estimateText.setText('——').setColor('#e8e0cd');
        this.offerText.setText('——').setColor('#e8e0cd');
        this.setAppraisalItem(null);
        this.counterPrompt.setText(`还想看看：${this.currentGuest.interests.join('、')} · 剩余预算 ${this.currentGuest.remainingBudget} 文`).setVisible(true);
        this.actionHint.setText(`已买 ${this.currentGuest.purchasesMade}/${this.currentGuest.purchaseLimit} 件 · 可继续从储物柜挑选。`);
        this.showToast(`零售成交 · 收入 ${price} 文 · 顾客还可继续挑选`, 1900);
      } else {
        this.phase = 'sold';
        this.actionHint.setText('成交后商品离开库存，资金已入账。');
        this.showToast(`零售成交 · 收入 ${price} 文 · 人气 +1`, 1900);
        this.departCustomer();
      }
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
      this.currentTradePrice = null;
      this.estimateText.setText('——').setColor('#e8e0cd');
      this.offerText.setText('——').setColor('#e8e0cd');
      this.dialogueText.setText(`${this.currentGuest?.name || '来客'}：我再看看别的商品。`);
      const remainingBudget = this.currentGuest?.remainingBudget ?? this.currentGuest?.budget ?? 0;
      this.actionHint.setText(`兴趣：${this.currentGuest?.interests.join('、') || '—'} · 剩余预算 ${remainingBudget} 文`);
      this.counterPrompt.setText(`来客想买：${this.currentGuest?.interests.join('、') || '商品'} · 预算 ${remainingBudget} 文`).setVisible(true);
      this.activeSaleItem = null;
      this.renderStock();
      this.showToast('已撤回商品 · 顾客仍在挑选', 1500);
    } else if (id === 'decline' && ['presented', 'prepared'].includes(this.phase)) {
      if (this.currentGuest?.role === 'seller' && this.phase === 'prepared' && this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE) {
        this.itemStore.transition(this.customerWatchItem, ITEM_STATE.CUSTOMER_HELD, {
          expectedState: ITEM_STATE.PENDING_PURCHASE,
          owner: ITEM_OWNER.CUSTOMER,
        });
        const declinedItem = this.customerWatchItem;
        this.currentTradePrice = null;
        this.bargainUsed = false;
        this.phase = 'presented';
        this.customerWatchItem = null;
        this.estimateText.setText('——').setColor('#e8e0cd');
        this.offerText.setText('——').setColor('#e8e0cd');
        this.renderSellerOfferCards();
        this.setAppraisalItem(this.sellerOfferItems[0] || null);
        this.counterPrompt.setText('客人把带来的商品都摆在柜台上 · 拖选一件议价').setVisible(true);
        this.dialogueText.setText(`森近霖之助：${this.itemName(declinedItem)}我先不收，其他商品可以再看看。`);
        this.actionHint.setText('已婉拒这件商品；其他商品仍可继续议价。');
        this.showToast(`已婉拒${this.itemName(declinedItem)} · 客人仍在店内`, 1700);
      } else {
        if (this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE) {
          this.itemStore.transition(this.customerWatchItem, ITEM_STATE.CUSTOMER_HELD, {
            expectedState: ITEM_STATE.PENDING_PURCHASE,
            owner: ITEM_OWNER.CUSTOMER,
          });
        }
        this.phase = 'declined';
        this.dialogueText.setText(`${this.currentGuest?.name || '来客'}：好吧，我再去别家看看。`);
        this.actionHint.setText('交易结束，没有发生资金变化。');
        this.departCustomer();
        this.showToast('来客离店 · 没有发生交易', 1700);
      }
    }
    this.updateState();
  }

  openBargainMenu() {
    if (this.bargainLayer) this.bargainLayer.destroy(true);
    const item = this.phase === 'prepared' ? this.customerWatchItem : this.activeSaleItem;
    if (!item || !this.currentGuest) return;
    const isBuyer = this.currentGuest.role === 'buyer';
    const steps = ECONOMY.bargainSteps;
    const odds = ECONOMY.bargainAcceptance.map((chance) => Math.round(chance * 100));
    this.bargainLayer = this.add.container(0, 0).setDepth(60);
    if (this.mobileMode) {
      this.drawMobileBargainMenu(item, isBuyer, steps, odds);
      return;
    }
    this.bargainLayer.add(this.add.rectangle(W / 2, H / 2, W, H, 0x070a0d, 0.79).setInteractive());
    this.bargainLayer.add(this.panelSkin(W / 2, H / 2, 660, 324, 0, 1, true));
    this.bargainLayer.add(this.add.text(350, 235, '议价幅度', {
      fontFamily: FONT, fontSize: '22px', color: '#d7caa8', fontStyle: 'bold',
    }));
    this.bargainLayer.add(this.add.text(350, 273,
      isBuyer ? `提高售价 · 当前 ${this.currentTradePrice} 文 · 剩余预算 ${this.currentGuest.remainingBudget ?? this.currentGuest.budget} 文`
        : `降低收购价 · 当前 ${this.currentTradePrice} 文`,
      { fontFamily: FONT, fontSize: '13px', color: '#a8a798' }));
    steps.forEach((percent, index) => {
      const proposed = Math.max(1, Math.round(this.currentTradePrice * (isBuyer ? 1 + percent / 100 : 1 - percent / 100)));
      const overBudget = isBuyer && proposed > (this.currentGuest.remainingBudget ?? this.currentGuest.budget);
      const acceptedPercent = overBudget || !this.currentGuest.acceptsBargain ? 0 : odds[index];
      const x = 350 + index * 137;
      const y = 332;
      const art = this.buttonSkin(x + 58, y + 38, 118, 76)
        .setAlpha(acceptedPercent ? 0.9 : 0.38);
      const title = this.add.text(x + 58, y + 11, `${isBuyer ? '+' : '−'}${percent}%`, {
        fontFamily: FONT, fontSize: '18px', color: acceptedPercent ? '#e8e0cd' : '#999b94', fontStyle: 'bold',
      }).setOrigin(0.5, 0);
      const price = this.add.text(x + 58, y + 36, `${proposed} 文`, {
        fontFamily: FONT, fontSize: '13px', color: acceptedPercent ? '#e2b86f' : '#999b94',
      }).setOrigin(0.5, 0);
      const probability = this.add.text(x + 58, y + 56, overBudget ? '超出预算' : `接受率 ${acceptedPercent}%`, {
        fontFamily: FONT, fontSize: '10px', color: acceptedPercent ? '#a5cbb6' : '#c98270',
      }).setOrigin(0.5, 0);
      const zone = this.add.zone(x, y, 118, 76).setOrigin(0);
      if (!overBudget) {
        zone.setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => { if (acceptedPercent) art.setTint(0xffedc5).setAlpha(1); });
        zone.on('pointerout', () => art.setTint(0xffffff).setAlpha(acceptedPercent ? 0.9 : 0.38));
        zone.on('pointerdown', () => this.submitBargain(percent, index, proposed, overBudget, item));
      }
      this.bargainLayer.add([art, title, price, probability, zone]);
    });
    const closeArt = this.buttonSkin(930, 241, 72, 34).setAlpha(0.82);
    const closeText = this.add.text(930, 241, '返回', {
      fontFamily: FONT, fontSize: '12px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const closeZone = this.add.zone(894, 224, 72, 34).setOrigin(0).setInteractive({ useHandCursor: true });
    closeZone.on('pointerdown', () => this.closeBargainMenu());
    this.bargainLayer.add([closeArt, closeText, closeZone]);
  }

  drawMobileBargainMenu(item, isBuyer, steps, odds) {
    const layer = this.bargainLayer;
    layer.add(this.add.rectangle(W / 2, H / 2, W, H, 0x070a0d, 0.86).setInteractive());
    layer.add(this.panelSkin(W / 2, H / 2, 1120, 500, 0, 1, true));
    layer.add(this.add.text(112, 143, '议价幅度', {
      fontFamily: FONT, fontSize: '30px', color: '#d7caa8', fontStyle: 'bold',
    }));
    layer.add(this.add.text(112, 193, isBuyer
      ? `提高售价 · 当前 ${this.currentTradePrice} 文 · 剩余预算 ${this.currentGuest.remainingBudget ?? this.currentGuest.budget} 文`
      : `降低收购价 · 当前 ${this.currentTradePrice} 文`,
    { fontFamily: FONT, fontSize: '20px', color: '#a8a798' }));
    steps.forEach((percent, index) => {
      const proposed = Math.max(1, Math.round(this.currentTradePrice * (isBuyer ? 1 + percent / 100 : 1 - percent / 100)));
      const overBudget = isBuyer && proposed > (this.currentGuest.remainingBudget ?? this.currentGuest.budget);
      const acceptedPercent = overBudget || !this.currentGuest.acceptsBargain ? 0 : odds[index];
      const x = 104 + index * 360;
      const y = 274;
      const width = 332;
      const height = 154;
      const art = this.buttonSkin(x + width / 2, y + height / 2, width, height, 0)
        .setAlpha(overBudget ? 0.42 : 0.92);
      const title = this.add.text(x + width / 2, y + 22, `${isBuyer ? '+' : '−'}${percent}%`, {
        fontFamily: FONT, fontSize: '26px', color: overBudget ? '#999b94' : '#e8e0cd', fontStyle: 'bold',
      }).setOrigin(0.5, 0);
      const price = this.add.text(x + width / 2, y + 66, `${proposed} 文`, {
        fontFamily: FONT, fontSize: '20px', color: overBudget ? '#999b94' : '#e2b86f',
      }).setOrigin(0.5, 0);
      const probability = this.add.text(x + width / 2, y + 110, overBudget ? '超出预算' : `接受率 ${acceptedPercent}%`, {
        fontFamily: FONT, fontSize: '17px', color: acceptedPercent ? '#a5cbb6' : '#c98270',
      }).setOrigin(0.5, 0);
      const zone = this.add.zone(x, y, width, height).setOrigin(0);
      if (!overBudget) {
        zone.setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => art.setTint(0xffedc5).setAlpha(1));
        zone.on('pointerout', () => art.setTint(0xffffff).setAlpha(0.92));
        zone.on('pointerdown', () => this.submitBargain(percent, index, proposed, overBudget, item));
      }
      layer.add([art, title, price, probability, zone]);
    });
    const closeArt = this.buttonSkin(640, 507, 260, 70, 0).setAlpha(0.9);
    const closeText = this.add.text(640, 507, '返回', {
      fontFamily: FONT, fontSize: '21px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const closeZone = this.add.zone(510, 472, 260, 70).setOrigin(0).setInteractive({ useHandCursor: true });
    closeZone.on('pointerdown', () => this.closeBargainMenu());
    layer.add([closeArt, closeText, closeZone]);
  }

  submitBargain(percent, index, proposed, overBudget, item) {
    this.closeBargainMenu();
    const chance = ECONOMY.bargainAcceptance[index];
    const accepted = !overBudget && this.currentGuest?.acceptsBargain && Math.random() < chance;
    this.bargainUsed = true;
    if (accepted && this.phase === 'sellPrepared') {
      const origin = this.activeSaleOrigin;
      const cancelled = this.tradeService.cancelSale(item.instanceId, origin);
      const requoted = cancelled.ok ? this.tradeService.quoteSale(item, proposed) : { ok: false };
      if (requoted.ok) {
        this.currentTradePrice = proposed;
        this.activeSaleOrigin = { ...requoted.origin, zone: origin.zone, instanceId: item.instanceId };
      } else {
        this.showToast('议价更新失败 · 原报价仍有效', 1600);
        this.updateState();
        return;
      }
    } else if (accepted) this.currentTradePrice = proposed;

    if (accepted) {
      this.refreshTradeQuoteDisplay(item);
      this.dialogueText.setText(`${this.currentGuest.name}：好吧，就按 ${proposed} 文成交。`);
      this.showToast(`议价成功 · ${proposed} 文`, 1500);
    } else {
      const leaves = Math.random() < ECONOMY.bargainLeaveChance[index];
      this.currentGuest.acceptsBargain = false;
      this.dialogueText.setText(overBudget ? `${this.currentGuest.name}：这个价格超出我的预算。`
        : `${this.currentGuest.name}：这个幅度我不能接受。`);
      if (leaves) {
        if (this.phase === 'sellPrepared' && this.activeSaleItem) {
          this.tradeService.cancelSale(this.activeSaleItem.instanceId, this.activeSaleOrigin);
          this.activeSaleItem = null;
          this.activeSaleOrigin = null;
          this.saleCounterCard?.destroy();
          this.saleCounterCard = null;
          this.renderStock();
        } else if (this.phase === 'prepared' && this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE) {
          this.itemStore.transition(this.customerWatchItem, ITEM_STATE.CUSTOMER_HELD, {
            expectedState: ITEM_STATE.PENDING_PURCHASE,
            owner: ITEM_OWNER.CUSTOMER,
          });
        }
        this.phase = 'declined';
        this.actionHint.setText('来客拒绝议价并离店。');
        this.departCustomer();
      }
      this.showToast(leaves ? '议价被拒 · 来客离店' : '议价被拒 · 原报价仍有效', 1700);
    }
    this.updateState();
  }

  closeBargainMenu() {
    this.bargainLayer?.destroy(true);
    this.bargainLayer = null;
  }

  updateState() {
    this.updateGuestRecord();
    this.updateDayButton();
    for (const button of this.actionButtons) {
      if (button.id === 'bargain') button.enabled = ['prepared', 'sellPrepared'].includes(this.phase) && !this.bargainUsed;
      if (button.id === 'buy') {
        const customerItemFits = this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE
          && this.findFreePlacement(this.stock, this.customerWatchItem, STOCK_GRID) !== null;
        button.enabled = (this.phase === 'prepared' && this.currentGuest?.role === 'seller'
          && this.tradeService.balance >= (this.currentTradePrice || 0) && customerItemFits)
          || (this.phase === 'sellPrepared' && this.activeSaleItem && this.isSaleQuoted(this.activeSaleItem));
      }
      if (button.id === 'buyLot') {
        const plan = this.getBulkPurchasePlan();
        button.enabled = Boolean(plan?.ok && this.tradeService.balance >= plan.totalPrice);
        button.label.setText(plan?.ok ? `整批收购\n${plan.offers.length}件 ${plan.totalPrice}文` : '整批收购')
          .setFontSize(plan?.ok ? '9px' : '10px');
        this.bulkQuoteText?.setText(plan?.ok
          ? `整批 ${plan.offers.length} 件 · 优惠 ${plan.discount}% · ${plan.totalPrice} 文`
          : plan?.reason === 'inventory-full' ? '整批收购需要更多储物空间' : '');
      }
      if (button.id === 'decline') button.enabled = ['presented', 'prepared', 'sellPrepared'].includes(this.phase);
      if (button.id === 'buy') button.label.setText(this.activeSaleItem || this.currentGuest?.role === 'buyer' ? '确认出售' : '单件收购');
      if (button.id === 'decline') button.label.setText(this.activeSaleItem ? '撤回商品'
        : this.phase === 'prepared' && this.currentGuest?.role === 'seller' ? '婉拒此件'
          : this.currentGuest?.role === 'seller' ? '送客' : '婉拒');
    }
    if (!this.actionButtons[this.focusedAction]?.enabled) {
      const firstEnabled = this.actionButtons.findIndex((button) => button.enabled);
      this.focusedAction = firstEnabled >= 0 ? firstEnabled : 0;
    }
    this.paintActions();
    const live = document.getElementById('game-status');
    if (live) live.textContent = this.describeState();
    this.saveGameState();
    if (this.mobileMode && this.mobileViewReady) {
      this.hideDesktopSceneObjects();
      renderMobileShop(this);
    }
  }

  describeState() {
    const phaseText = {
      arriving: '来客来到柜台前。',
      presented: this.currentGuest?.role === 'seller' ? `${this.currentGuest.name}把 ${this.sellerOfferItems.length} 件商品都摆在柜台上，可任选一件议价。`
        : `${this.currentGuest?.name || '来客'}在寻找${this.currentGuest?.interests.join('、') || '商品'}。`,
      prepared: `${this.customerWatchItem ? this.itemName(this.customerWatchItem) : '来客商品'}已放上议价柜台，报价 ${this.currentTradePrice || 0} 文。`,
      sellPrepared: `库存商品${this.activeSaleItem ? this.itemName(this.activeSaleItem) : ''}已放上议价柜台，售价 ${this.currentTradePrice || 0} 文。`,
      sold: `商品已售出，余额为 ${this.tradeService.balance} 文。`,
      bought: `已收购${this.customerWatchItem ? this.itemName(this.customerWatchItem) : '来客物品'}，余额为 ${this.tradeService.balance} 文。`,
      declined: '来客已离店，没有发生交易。',
      closed: '今日来客已接待完毕，等待夜间行动。',
    };
    const customerText = this.currentGuest ? `${this.currentGuest.name}（${this.currentGuest.role === 'seller' ? '卖家' : '买家'}）${this.customerState === 'arriving' ? '正在进店。' : '在店内。'}` : '当前没有来客。';
    const researchText = this.researchComplete ? '研究已完成。' : '';
    const workshopText = this.furnaceBusy ? '回收炉正在加工。'
      : this.pendingOutputs.length ? `工坊暂存 ${this.pendingOutputs.length} 件产物。` : '';
    return `第 ${this.day} 天，人气 ${this.popularity}，余额 ${this.tradeService.balance} 文。${customerText}${phaseText[this.phase] || ''}${researchText}${workshopText}`;
  }

  paintActions() {
    if (!this.actionButtons) return;
    for (let i = 0; i < this.actionButtons.length; i += 1) {
      const button = this.actionButtons[i];
      const focused = i === this.focusedAction && button.enabled;
      const stroke = !button.enabled ? 0x454d4c : focused ? button.accent : 0x68716f;
      const color = !button.enabled ? C.muted : focused ? C.text : button.accent;
      button.graphics.clear();
      button.art.setTint(!button.enabled ? 0x85847d : focused ? 0xffedc4 : 0xffffff)
        .setAlpha(!button.enabled ? 0.42 : focused ? 1 : 0.84);
      if (focused) {
        button.graphics.lineStyle(1, stroke, 0.96)
          .strokeRect(button.x + 6.5, button.y + 6.5, button.width - 13, button.height - 13);
      }
      button.label.setColor(`#${color.toString(16).padStart(6, '0')}`);
      if (button.enabled) button.zone.setInteractive({ useHandCursor: true });
      else button.zone.disableInteractive();
    }
  }

  showToast(message, duration) {
    this.toastText.setText(message).setAlpha(1);
    this.toastArt.setAlpha(1);
    this.tweens.killTweensOf([this.toastArt, this.toastText]);
    this.tweens.add({ targets: [this.toastArt, this.toastText], alpha: 0, delay: duration, duration: 260, ease: 'Linear' });
    if (this.mobileMode && this.mobileViewReady) {
      this.mobileToastMessage = message;
      this.mobileToastTimer?.remove(false);
      this.mobileToastTimer = this.time.delayedCall(duration + 260, () => {
        this.mobileToastMessage = null;
        renderMobileShop(this);
      });
      this.hideDesktopSceneObjects();
      renderMobileShop(this);
    }
  }

  bindInput() {
    this.input.keyboard.enabled = true;
    this.input.setDefaultCursor('default');
    this.input.on('dragstart', (_pointer, gameObject) => {
      this.hideHoverDetail();
      if (gameObject.getData('sellerOfferCard')) {
        if (this.phase !== 'presented' || this.currentGuest?.role !== 'seller') return;
        this.customerWatchItem = gameObject.getData('sellerOfferItem');
        this.setAppraisalItem(this.customerWatchItem);
        gameObject.setDepth(24);
      } else if (gameObject.getData('itemCard')) {
        this.draggingItem = gameObject;
        this.setItemCardHover(gameObject, true);
        if (gameObject.input) gameObject.input.cursor = 'grabbing';
        gameObject.setDepth(24);
      }
    });
    this.input.on('drag', (_pointer, gameObject, dragX, dragY) => {
      if (gameObject.getData('sellerOfferCard') && this.phase !== 'presented') return;
      if (gameObject.getData('sellerOfferCard') || gameObject.getData('itemCard')) {
        gameObject.setPosition(dragX, dragY);
      }
    });
    this.input.on('wheel', (_pointer, _objects, _deltaX, deltaY) => {
      if (this.draggingItem && deltaY !== 0) this.rotateDraggedItem(deltaY > 0 ? 1 : -1);
    });
    this.input.on('pointerdown', (pointer, currentlyOver = []) => {
      if (pointer.wasTouch && this.hoverDetail?.pinned
        && !currentlyOver.includes(this.hoverDetail.source)) this.hideHoverDetail();
      if (this.draggingItem && pointer.middleButtonDown()) this.flipDraggedItem();
    });
    this.input.on('dragend', (pointer, gameObject) => {
      if (gameObject.getData('sellerOfferCard')) {
        const inside = pointer.x >= 970 && pointer.x <= 1256 && pointer.y >= 465 && pointer.y <= 695;
        const item = gameObject.getData('sellerOfferItem');
        if (inside && this.phase === 'presented' && this.currentGuest?.role === 'seller' && item) {
          try {
            this.itemStore.transition(item, ITEM_STATE.PENDING_PURCHASE, {
              expectedState: ITEM_STATE.CUSTOMER_HELD,
              owner: ITEM_OWNER.CUSTOMER,
            });
          } catch {
            const origin = gameObject.getData('origin');
            gameObject.setPosition(origin.x, origin.y);
            this.showToast('客人物品状态已变化 · 无法放上柜台', 1800);
            return;
          }
          this.customerWatchItem = item;
          this.currentTradePrice = Math.max(1, Math.round(this.itemDefinition(item).baseValue * ECONOMY.shopBuyRate));
          this.bargainUsed = false;
          this.phase = 'prepared';
          this.renderSellerOfferCards();
          this.counterPrompt.setVisible(false);
          this.refreshTradeQuoteDisplay(item);
          this.showToast('物品已放上议价柜台 · 尚未成交', 2100);
          this.updateState();
        } else if (this.phase === 'presented') {
          const origin = gameObject.getData('origin');
          gameObject.setPosition(origin.x, origin.y);
        }
      } else if (gameObject.getData('itemCard')) {
        this.handleInventoryDrop(pointer.x, pointer.y, gameObject);
        this.draggingItem = null;
        if (gameObject.active) {
          gameObject.setDepth(14);
          this.setItemCardHover(gameObject, false);
          if (gameObject.input) gameObject.input.cursor = 'grab';
        }
      }
    });
  }
}
