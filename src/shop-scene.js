import { restoreTalismanJobs, harvest, planBatch, repairPayment } from './data/production.js';
import { accepts, appraisal, saleTerms, canStack } from './data/market.js';
import Phaser from 'phaser';
import { assetUrl } from './asset-url.js';
import {
  ECONOMY,
  INITIAL_DISPLAY_STOCK,
  INITIAL_STOCK,
  ITEM_DEFINITIONS,
  MANUFACTURING_RECIPES,
  REPAIR_RECIPES,
  SMELTING_RECIPES,
  TALISMAN_RECIPE,
} from './data/catalog.js';
import { createDailyVisitors, createSellerManifest } from './data/visitor-catalog.js';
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
import { CAMPAIGN_RULES, getCampaignState, resolveEnding } from './data/campaign-schedule.js';
import {
  getTimeOfDay,
  getWeatherForDay,
  WEATHER_LIGHTING,
} from './data/environment-cycle.js';
import { createButtonSkin } from './ui/button-skin.js';
import {
  closeSignboardBoard,
  createSignboardEntry,
  openSignboardBoard,
} from './ui/signboard-view.js';
import { normalizeSignboardNotices } from './data/signboard-notices.js';

const W = 1280;
const H = 720;
const GARDEN_ASSET_WIDTH = 1376;
const GARDEN_ASSET_HEIGHT = 768;
const GARDEN_PLOT_COUNT = 4;
const NIGHT_ACTION_POINT_BUDGET = 2;
const GARDEN_SEED_IDS = Object.freeze(['riceSeed', 'flowerSeed', 'onionSeed', 'inkGrassSeed']);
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
  '商贩狸妖': { enter: 'tanuki-merchant-enter', leave: 'tanuki-merchant-leave' },
  '旅人狸妖': { enter: 'tanuki-traveler-enter', leave: 'tanuki-traveler-leave' },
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
const REPAIR_SEVERITY_LABELS = Object.freeze({ light: '轻微', medium: '中等', severe: '严重' });

function itemHasDismantleOutputs(definition) {
  return Boolean(definition?.dismantleOutput?.length || Object.keys(definition?.dismantleOutputRange || {}).length);
}

function rollDismantleOutputs(definition, random = Math.random) {
  const outputs = [...(definition?.dismantleOutput || [])];
  for (const [definitionId, range] of Object.entries(definition?.dismantleOutputRange || {})) {
    const [minimum, maximum] = range;
    const quantity = minimum + Math.floor(random() * (maximum - minimum + 1));
    outputs.push(...Array(quantity).fill(definitionId));
  }
  return outputs;
}

const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", monospace';
const STORAGE_PANEL_Y = 465;
const STOCK_GRID = { x: 42, y: 510, columns: 22, rows: 6, cellWidth: 39, cellHeight: 34, gap: 1 };
const SELLER_OFFER_COUNTER = {
  x: 340, y: 405, width: 610, pageSize: 5, cardWidth: 104, cardHeight: 56, gap: 8,
};

export class ShopScene extends Phaser.Scene {
  constructor() {
    super('shop');
  }

  preload() {
    this.load.image('shop-background', assetUrl('backgrounds/shop/kourindou-bg-counter-flush-left.webp'));
    this.load.image('weather-clear-day', assetUrl('backgrounds/weather/clear-day.png'));
    this.load.image('weather-clear-night', assetUrl('backgrounds/weather/clear-night.png'));
    this.load.image('weather-cloudy-day', assetUrl('backgrounds/weather/cloudy-day.png'));
    this.load.image('weather-rainy-day', assetUrl('backgrounds/weather/rainy-day.png'));
    this.load.image('weather-red-mist-early-day', assetUrl('backgrounds/weather/red-mist/red-mist-early-day.png'));
    this.load.image('weather-red-mist-mid-day', assetUrl('backgrounds/weather/red-mist/red-mist-mid-day.png'));
    this.load.image('weather-red-mist-late-day', assetUrl('backgrounds/weather/red-mist/red-mist-late-day.png'));
    this.load.image('weather-red-mist-early-night', assetUrl('backgrounds/weather/red-mist/red-mist-early-night.png'));
    this.load.image('weather-red-mist-mid-night', assetUrl('backgrounds/weather/red-mist/red-mist-mid-night.png'));
    this.load.image('weather-red-mist-late-night', assetUrl('backgrounds/weather/red-mist/red-mist-late-night.png'));
    this.load.image('garden-scene-background', assetUrl('backgrounds/hub/courtyard-overview.png'));
    this.load.image('garden-base', assetUrl('backgrounds/garden/method-a/00_garden_base_4of4_tilled.png'));
    this.load.image('garden-foreground', assetUrl('backgrounds/garden/method-a/01_garden_foreground_fence.png'));
    this.load.json('garden-plot-offsets', assetUrl('backgrounds/garden/method-a/plot_offsets_16x9.json'));
    [1, 2, 3, 4].forEach((plot) => {
      this.load.image(`garden-overgrown-${plot}`, assetUrl(`backgrounds/garden/method-a/overlay_overgrown_plot_${plot}.png`));
    });
    ['rice', 'flower'].forEach((crop) => {
      [1, 2, 3].forEach((stage) => {
        const suffix = crop === 'rice'
          ? ['seedling', 'growing', 'ripe'][stage - 1]
          : ['sprout', 'bud', 'bloom'][stage - 1];
        this.load.image(`garden-crop-${crop}-${stage}`, assetUrl(`backgrounds/garden/method-a/crop_${crop}_${stage}_${suffix}.png`));
      });
    });
    this.load.image('ui-panel-pixel', assetUrl('ui/panel-frame-pixel.webp'));
    this.load.image('signboard-frame', assetUrl('ui/signboard/notice-board-frame.png'));
    this.load.image('signboard-action-buy', assetUrl('ui/signboard/action-buy.png'));
    this.load.image('signboard-action-sell', assetUrl('ui/signboard/action-sell.png'));
    this.load.image('signboard-action-repair-complete', assetUrl('ui/signboard/action-repair-complete.png'));
    [
      ['signboard-category-food', 'category-food.png'],
      ['signboard-category-daily-goods', 'category-daily-goods.png'],
      ['signboard-category-natural-materials', 'category-natural-materials.png'],
      ['signboard-category-seeds', 'category-seeds.png'],
      ['signboard-category-books', 'category-books.png'],
      ['signboard-category-external-goods', 'category-external-goods.png'],
      ['signboard-category-machine-parts', 'category-machine-parts.png'],
      ['signboard-category-special-materials', 'category-special-materials.png'],
    ].forEach(([key, file]) => this.load.image(key, assetUrl(`ui/signboard/${file}`)));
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
    this.load.spritesheet('reimu-customer', assetUrl('npcs/reimu-walksheet.webp'), {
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
    this.load.image('kappa-furnace', assetUrl('machines/kappa-salvage-furnace.webp'));
  }

  create(data = {}) {
    this.game.canvas.setAttribute('aria-label', '香霖堂经营画面。点击窗边看板张贴求购或出售告示。按 1、2、3 切换土地、工坊和店铺，按 4 打开工坊研究室，按 N 查看夜间行动，按 Esc 返回店铺。');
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
    this.redMistStarted = getCampaignState(this.day).redMistStarted;
    this.weatherSeed = Math.floor(Math.random() * 0x100000000);
    this.popularity = 0;
    this.currentGuest = null;
    this.visitorQueue = [];
    this.visitorsServed = 0;
    this.visitorsToday = 0;
    this.currentTradePrice = null;
    this.initializeItems();
    this.activeRoom = 'shop';
    this.researchComplete = false;
    this.insight = 0;
    this.furnaceBusy = false;
    this.furnaceUsed = false;
    this.activeFurnaceJob = null;
    this.talismanJobs = [];
    this.activeManufacturingJob = null;
    this.workshopMode = 'dismantle';
    this.selectedSmeltingRecipeId = SMELTING_RECIPES[0].id;
    this.nightChoice = null;
    this.selectedNightActions = [];
    this.nightMenuControls = [];
    this.nightFocusIndex = 0;
    this.nightPage = 0;
    this.gardenPlotOpen = [true, false, false, false];
    this.plotCareDays = Array(GARDEN_PLOT_COUNT).fill(0);
    this.gardenCrops = Array.from({ length: GARDEN_PLOT_COUNT }, () => null);
    this.repairCommission = null;
    this.repairJobs = [];
    this.selectedRepairItemId = null;
    this.story = { seedGift: false, garlic: 0, furnace: 'none', ending: null, endless: false };
    this.endingLayer = null;
    this.talismanDelivered = false;
    this.inkSeedObtained = false;
    this.youkiUmbrellaPurchased = false;
    this.youkiUmbrellaItemId = null;
    this.kogasaUnlocked = false;
    this.lastRainwateredDay = 0;
    this.selectedGardenSeedType = 'riceSeed';
    this.gardenPlotOffsets = this.cache.json.get('garden-plot-offsets');
    this.signboardNotices = [null, null];
    this.openSignboardBoard = (paperIndex = null) => openSignboardBoard(this, paperIndex);
    this.closeSignboardBoard = () => closeSignboardBoard(this);
    this.saveReady = false;
    if (data.newGame) {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* Continue with fresh in-memory state. */ }
    }
    this.loadedSave = data.newGame ? false : this.restoreGameState();

    this.environmentInitialized = false;
    this.shopBackground = this.add.image(W / 2, H / 2 + SHOP_BACKGROUND_OFFSET_Y, 'shop-background')
      .setDisplaySize(W * SHOP_BACKGROUND_ZOOM, H * SHOP_BACKGROUND_ZOOM)
      .setDepth(0);
    this.shopDimmer = this.add.rectangle(W / 2, H / 2, W, H, 0x06090c, 0.17).setDepth(1);
    this.backgroundTransition = null;
    this.backgroundOutgoing = null;
    createSignboardEntry(this);
    this.createCustomerCharacter();

    this.drawHeader();
    this.drawConversation();
    this.drawHoverDetails();
    this.setAppraisalItem(this.appraisalItem || this.stock[0] || null);
    this.drawCounterItem();
    this.drawInventory();
    this.drawTradePanel();
    this.drawToast();
    this.createActions();
    this.createRoomNavigation();
    this.createHubReturnButton();
    this.createUtilityControls();
    this.updateState();
    this.bindInput();
    this.saveReady = true;
    if (this.loadedSave) {
      this.applyRestoredSceneState();
      this.updateState();
    } else this.beginBusinessDay();
    if (data.initialRoom === 'shop' || data.initialRoom === 'workshop') {
      this.setRoom(data.initialRoom);
    }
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
      this.tradeService.saleQuotes = new Map();
      this.story = { ...this.story, ...saved.story };
      this.day = Number.isSafeInteger(saved.day) ? saved.day : ECONOMY.startingDay;
      this.redMistStarted = getCampaignState(this.day, this.story?.endless).redMistStarted;
      this.repairCommission = saved.repairCommission || null;
      this.repairJobs = Array.isArray(saved.repairJobs)
        ? saved.repairJobs.filter((job) => REPAIR_RECIPES.some((recipe) => recipe.id === job.recipeId)
          && store.find(job.itemInstanceId)?.state === ITEM_STATE.REPAIRING)
          .map((job) => ({ ...job }))
        : [];
      if (this.repairCommission?.status === 'accepted'
        && !this.repairJobs.some((job) => job.itemInstanceId === this.repairCommission.itemInstanceId)) {
        this.repairJobs.push({
          id: `repair-${this.repairCommission.itemInstanceId}`,
          itemInstanceId: this.repairCommission.itemInstanceId,
          recipeId: 'alarm-clock-light',
          kind: 'commission',
          startedDay: this.repairCommission.acceptedDay || this.day,
        });
      }
      this.selectedRepairItemId = saved.selectedRepairItemId || null;
      this.talismanDelivered = Boolean(saved.talismanDelivered);
      this.inkSeedObtained = saved.inkSeedObtained ?? store.all().some(i => i.definitionId==='inkGrassSeed' && i.acquiredAt);
      this.youkiUmbrellaPurchased = Boolean(saved.youkiUmbrellaPurchased);
      this.youkiUmbrellaItemId = saved.youkiUmbrellaItemId || null;
      this.kogasaUnlocked = Boolean(saved.kogasaUnlocked);
      this.lastRainwateredDay = Number.isSafeInteger(saved.lastRainwateredDay) ? saved.lastRainwateredDay : 0;
      if (Number.isSafeInteger(saved.weatherSeed)) this.weatherSeed = saved.weatherSeed >>> 0;
      this.popularity = Number.isSafeInteger(saved.popularity) ? saved.popularity : 0;
      this.currentGuest = saved.currentGuest || null;
      for (const guest of [this.currentGuest, ...(Array.isArray(saved.visitorQueue) ? saved.visitorQueue : [])]) {
        if (guest?.eventType === 'reimu-talisman-request' && guest.budget === 0) {
          // Restore the old fixed quote once for visits saved before normal wallets.
          Object.assign(guest, {budget:468, remainingBudget:468, preferredPurchaseItemId:'talisman',
            preferredPurchaseBonusRate:0.3, line:'解决红雾要用三张灵札，麻烦你一起卖给我吧。'});
        }
      }
      this.visitorQueue = Array.isArray(saved.visitorQueue) ? saved.visitorQueue : [];
      this.visitorsServed = Number.isSafeInteger(saved.visitorsServed) ? saved.visitorsServed : 0;
      this.visitorsToday = Number.isSafeInteger(saved.visitorsToday) ? saved.visitorsToday : this.visitorQueue.length + (this.currentGuest ? 1 : 0);
      this.currentTradePrice = Number.isSafeInteger(saved.currentTradePrice) ? saved.currentTradePrice : null;
      this.stock = store.at(ITEM_LOCATION.INVENTORY);
      this.displayStock = store.at(ITEM_LOCATION.DISPLAY_CASE);
      this.pendingOutputs = store.at(ITEM_LOCATION.WORKSHOP_OUTPUT);
      this.repairGridPlacements(this.stock, STOCK_GRID);
      this.migrateDisplayStockToInventory();
      this.customerWatchItem = store.find(saved.customerWatchItemId) || null;
      const currentGuestHasOfferItems = this.currentGuest?.role === 'seller';
      if (currentGuestHasOfferItems) {
        const savedOfferItems = Array.isArray(saved.sellerOfferItemIds)
          ? saved.sellerOfferItemIds.map((id) => store.find(id)).filter(Boolean)
          : [];
        this.sellerOfferItems = savedOfferItems;
        if (!this.sellerOfferItems.length) {
          const ids = this.currentGuest.offerItemIds || [];
          const cursor = this.currentGuest.offerCursor || 0;
          const pendingIds = ids.slice(cursor);
          const reusedInstanceIds = new Set();
          for (const definitionId of pendingIds) {
            const existing = [
              ...store.at(ITEM_LOCATION.CUSTOMER),
              ...store.at(ITEM_LOCATION.COUNTER),
            ].find((item) => item.definitionId === definitionId
              && item.owner === ITEM_OWNER.CUSTOMER
              && !reusedInstanceIds.has(item.instanceId));
            if (existing) reusedInstanceIds.add(existing.instanceId);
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
        if (currentGuestHasOfferItems && !Array.isArray(this.currentGuest.offerItemIds)) {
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
      this.activeFurnaceJob = saved.activeFurnaceJob && saved.activeFurnaceJob.type === 'smelt'
        ? { ...saved.activeFurnaceJob, inputIds: [...(saved.activeFurnaceJob.inputIds || [])] }
        : null;
      this.talismanJobs = restoreTalismanJobs(saved);
      const savedManufacturingJob = saved.activeManufacturingJob;
      const restoredManufacturingRecipe = MANUFACTURING_RECIPES.find((recipe) => recipe.id === savedManufacturingJob?.recipeId);
      this.activeManufacturingJob = restoredManufacturingRecipe ? {
        ...savedManufacturingJob,
        outputId: restoredManufacturingRecipe.outputId,
        quantity: restoredManufacturingRecipe.quantity,
        actionPoints: restoredManufacturingRecipe.actionPoints,
        progressPoints: Math.floor(Math.max(0, Math.min(restoredManufacturingRecipe.actionPoints,
          Number.isFinite(savedManufacturingJob.progressPoints) ? savedManufacturingJob.progressPoints : 0))),
      } : null;
      this.workshopMode = ['dismantle', 'smelting', 'manufacturing', 'repair'].includes(saved.workshopMode)
        ? saved.workshopMode : 'dismantle';
      this.selectedSmeltingRecipeId = SMELTING_RECIPES.some((recipe) => recipe.id === saved.selectedSmeltingRecipeId)
        ? saved.selectedSmeltingRecipeId
        : SMELTING_RECIPES[0].id;
      this.activeRoom = ['shop', 'workshop', 'research', 'garden', 'talisman'].includes(saved.activeRoom) ? saved.activeRoom : 'shop';
      this.nightChoice = saved.nightChoice || null;
      this.selectedNightActions = Array.isArray(saved.selectedNightActions)
        ? [...saved.selectedNightActions]
        : saved.nightChoice ? [saved.nightChoice] : [];
      if (this.selectedNightActions.includes('repair')) {
        const commissionJob = this.repairJobs.find((job) => job.kind === 'commission');
        this.selectedNightActions = this.selectedNightActions
          .filter((id) => id !== 'repair')
          .concat(commissionJob ? [commissionJob.id] : []);
      }
      this.gardenPlotOpen = Array.isArray(saved.gardenPlotOpen) && saved.gardenPlotOpen.length === GARDEN_PLOT_COUNT
        ? saved.gardenPlotOpen.map(Boolean)
        : [true, false, false, false];
      const restoredCrops = Array.isArray(saved.gardenCrops)
        ? saved.gardenCrops
        : [saved.gardenCrop || null];
      this.gardenCrops = Array.from({ length: GARDEN_PLOT_COUNT }, (_, index) => restoredCrops[index] || null);
      this.plotCareDays = this.gardenCrops.map((crop,i) => saved.plotCareDays?.[i] ??
        (crop && this.lastRainwateredDay === this.day ? this.day : 0));
      this.gardenCrops.forEach((crop, index) => {
        if (crop) this.gardenPlotOpen[index] = true;
      });
      this.signboardNotices = normalizeSignboardNotices(saved.signboardNotices).map((notice) => (
        notice?.action === 'repair-complete'
          && notice.commissionItemId !== this.repairCommission?.itemInstanceId
          ? null
          : notice
      ));
      const legacyMarisaTutorial = this.day === 1
        && this.currentGuest?.id === 'day-1-marisa-tutorial'
        && this.currentGuest?.role === 'buyer'
        && this.currentGuest?.tutorialId === 'day-one-marisa-exchange'
        && this.currentGuest?.tutorialPhase === 'buying'
        && this.visitorsToday === 1
        && this.visitorQueue.length === 0
        && (this.currentGuest.purchasesMade || 0) === 0;
      if (legacyMarisaTutorial) {
        const updatedSchedule = createDailyVisitors({
          day: this.day,
          popularity: this.popularity,
          signboardNotices: this.signboardNotices,
          repairCommission: this.repairCommission,
          inkSeedObtained: this.inkSeedObtained,
          youkiUmbrellaPurchased: this.youkiUmbrellaPurchased,
          story: this.story,
          talismanDelivered: this.talismanDelivered,
        });
        const updatedMarisa = updatedSchedule[0];
        this.visitorQueue = updatedSchedule.slice(1);
        this.visitorsToday = updatedSchedule.length;
        Object.assign(this.currentGuest, {
          ...updatedMarisa,
          purchasesMade: this.currentGuest.purchasesMade || 0,
          purchasedDefinitionIds: this.currentGuest.purchasedDefinitionIds || [],
          remainingBudget: updatedMarisa.budget,
        });
      }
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
      if (this.phase === 'prepared' && this.currentGuest?.role === 'seller'
        && this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE) {
        this.appraiseOffer(this.customerWatchItem);
        this.currentTradePrice = this.getSellerAskPrice(this.customerWatchItem);
      } else if (this.phase === 'sellPrepared' && this.activeSaleItem && this.currentGuest?.role === 'buyer') {
        const {price} = this.getSaleTerms(this.activeSaleItem);
        const quote = accepts(this.currentGuest,this.activeSaleItem) ? this.tradeService.quoteSale(this.activeSaleItem, price) : {ok:false};
        if (quote.ok) {
          this.currentTradePrice = price;
          this.activeSaleOrigin = {
            ...quote.origin,
            zone: this.activeSaleOrigin?.zone,
            instanceId: this.activeSaleItem.instanceId,
          };
        } else {
          this.activeSaleItem = null;
          this.activeSaleOrigin = null;
          this.currentTradePrice = null;
          this.phase = 'presented';
        }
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
      redMistStarted: this.redMistStarted,
      weatherSeed: this.weatherSeed,
      popularity: this.popularity,
      currentGuest: this.currentGuest,
      visitorQueue: this.visitorQueue,
      visitorsServed: this.visitorsServed,
      visitorsToday: this.visitorsToday,
      currentTradePrice: this.currentTradePrice,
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
      activeFurnaceJob: this.activeFurnaceJob ? { ...this.activeFurnaceJob, inputIds: [...this.activeFurnaceJob.inputIds] } : null,
      talismanJobs: this.talismanJobs,
      activeManufacturingJob: this.activeManufacturingJob ? { ...this.activeManufacturingJob } : null,
      workshopMode: this.workshopMode,
      selectedSmeltingRecipeId: this.selectedSmeltingRecipeId,
      activeSaleItemId: this.activeSaleItem?.instanceId || null,
      activeSaleOrigin: this.activeSaleOrigin,
      saleQuotes: [...this.tradeService.saleQuotes.entries()],
      nightChoice: this.nightChoice,
      selectedNightActions: [...this.selectedNightActions],
      gardenPlotOpen: [...this.gardenPlotOpen],
      plotCareDays: [...this.plotCareDays],
      gardenCrops: this.gardenCrops.map((crop) => (crop ? { ...crop } : null)),
      repairCommission: this.repairCommission ? { ...this.repairCommission } : null,
      repairJobs: this.repairJobs.map((job) => ({ ...job })),
      selectedRepairItemId: this.selectedRepairItemId,
      story: this.story,
      talismanDelivered: this.talismanDelivered,
      inkSeedObtained: this.inkSeedObtained,
      youkiUmbrellaPurchased: this.youkiUmbrellaPurchased,
      youkiUmbrellaItemId: this.youkiUmbrellaItemId,
      kogasaUnlocked: this.kogasaUnlocked,
      lastRainwateredDay: this.lastRainwateredDay,
      signboardNotices: normalizeSignboardNotices(this.signboardNotices),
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
    this.refreshContextDetails();
    this.renderStock();
    if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
    if (this.activeRoom === 'research') this.renderResearchRoom();
    if (this.activeRoom === 'garden') this.renderGardenRoom();
    if (this.activeRoom === 'talisman') this.renderTalismanRoom();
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
          this.counterPrompt.setText('客人把带来的商品都摆在柜台上 · 可逐件收购或整批收购').setVisible(true);
        }
        if (this.phase === 'prepared' && this.customerWatchItem) {
          this.refreshTradeQuoteDisplay(this.customerWatchItem);
        }
      } else if (this.phase === 'presented' && this.currentGuest.role === 'story') {
        this.counterPrompt.setText(this.currentGuest.interests[0] + ' · 专属委托').setVisible(true);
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
    if (this.story.ending && !this.story.endless) return;
    if (this.phase !== 'closed') {
      this.showToast('先接待完今日来客，再选择夜间行动', 1700);
      return;
    }
    if (this.nightLayer) this.nightLayer.destroy(true);
    this.nightLayer = this.add.container(0, 0).setDepth(50);
    this.nightMenuControls = [];
    const overlay = this.add.rectangle(W / 2, H / 2, W, H, 0x070b0f, 0.76).setInteractive();
    this.nightLayer.add(overlay);
    const panel = this.panelSkin(W / 2, H / 2, 760, 520, 1, 1, true);
    this.nightLayer.add(panel);
    const title = this.add.text(292, 118, '夜间行动', {
      fontFamily: FONT, fontSize: '24px', color: '#d7caa8', fontStyle: 'bold',
    });
    this.nightLayer.add(title);
    const { choices, todayRain } = this.getNightActionChoices();
    const usedPoints = this.getSelectedNightActionPoints(choices);
    const subtitle = this.add.text(292, 157, `今晚可用 ${NIGHT_ACTION_POINT_BUDGET} 点行动 · 已安排 ${usedPoints} 点${todayRain ? ' · 今日雨水已自动照料作物' : ''}`, {
      fontFamily: FONT, fontSize: '13px', color: '#a8a798',
    });
    this.nightLayer.add(subtitle);

    const pageCount = Math.max(1, Math.ceil(choices.length / 9));
    this.nightPage = Math.min(this.nightPage, pageCount-1);
    if (pageCount > 1) {
      for (const step of [-1,1]) {
        const label = step < 0 ? '‹ 上一页' : '下一页 ›';
        const button = this.add.text(step < 0 ? 764 : 918, 468, label, {
          fontFamily:FONT, fontSize:'14px', color:'#e2b86f',
        }).setInteractive({useHandCursor:true});
        button.on('pointerdown',()=>{
          this.nightPage = (this.nightPage + step + pageCount) % pageCount;
          this.openNightActions();
        });
        this.nightLayer.add(button);
      }
      this.nightLayer.add(this.add.text(842,468,`${this.nightPage+1}/${pageCount}`,{fontSize:'14px'}));
    }
    choices.slice(this.nightPage*9, this.nightPage*9+9).forEach((choice, index) => {
      const x = 292 + (index % 3) * 228;
      const y = 207 + Math.floor(index / 3) * 82;
      const width = 216;
      const height = 70;
      const graphics = this.add.graphics();
      const art = this.buttonSkin(x + width / 2, y + height / 2, width, height);
      const selected = this.selectedNightActions.includes(choice.id);
      art.setTint(selected ? 0xffe6b3 : 0xffffff).setAlpha(selected ? 1 : 0.82);
      const label = this.add.text(x + 14, y + 10, choice.title, {
        fontFamily: FONT, fontSize: '14px', color: '#e8e0cd', fontStyle: 'bold',
      });
      const detail = this.add.text(x + 14, y + 39, `${choice.detail} · ${choice.actionPoints}点`, {
        fontFamily: FONT, fontSize: '12px', color: '#a8a798',
        wordWrap: { width: width - 28 }, lineSpacing: 2,
      });
      const zone = this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
      const control = { kind: 'choice', choice, art, graphics, zone, x, y, width, height };
      this.nightMenuControls.push(control);
      zone.on('pointerdown', () => this.activateNightMenuControl(control));
      zone.on('pointerover', () => this.focusNightMenuControl(control));
      this.nightLayer.add([art, graphics, label, detail, zone]);
    });

    if (!choices.length) {
      const empty = this.add.text(292, 235, '今晚没有需要执行的行动，可以直接结束夜晚。', {
        fontFamily: FONT, fontSize: '14px', color: '#a8a798',
      });
      this.nightLayer.add(empty);
    }
    const status = this.add.text(292, 468,
      usedPoints ? `已安排 ${usedPoints} / ${NIGHT_ACTION_POINT_BUDGET} 点行动` : '选择行动后统一结算；未使用的点数不会扣除。', {
        fontFamily: FONT, fontSize: '13px', color: usedPoints ? '#a5cbb6' : '#e2b86f',
    });
    const confirmArt = this.buttonSkin(640, 548, 226, 48);
    const confirmGraphics = this.add.graphics();
    const confirmLabel = usedPoints
      ? `结束夜晚 · 消耗 ${usedPoints} 点行动`
      : '结束夜晚 · 未消耗行动点';
    const confirmText = this.add.text(640, 548, confirmLabel, {
      fontFamily: FONT, fontSize: '15px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const confirmZone = this.add.zone(527, 524, 226, 48).setInteractive({ useHandCursor: true });
    const confirmControl = { kind: 'confirm', art: confirmArt, graphics: confirmGraphics,
      zone: confirmZone, x: 527, y: 524, width: 226, height: 48 };
    this.nightMenuControls.push(confirmControl);
    this.nightFocusIndex = Math.min(this.nightFocusIndex, this.nightMenuControls.length - 1);
    confirmZone.on('pointerdown', () => this.activateNightMenuControl(confirmControl));
    confirmZone.on('pointerover', () => this.focusNightMenuControl(confirmControl));
    const closeArt = this.buttonSkin(968, 126, 72, 36).setAlpha(0.8);
    const close = this.add.text(968, 126, '返回', {
      fontFamily: FONT, fontSize: '12px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => {
      this.nightLayer?.destroy(true);
      this.nightLayer = null;
      this.nightMenuControls = [];
      this.updateEnvironment();
    });
    this.nightLayer.add([status, confirmArt, confirmGraphics, confirmText, confirmZone, closeArt, close]);
    this.paintNightMenuFocus();
    this.updateEnvironment();
  }

  paintNightMenuFocus() {
    for (let index = 0; index < this.nightMenuControls.length; index += 1) {
      const control = this.nightMenuControls[index];
      const selected = control.kind === 'choice' && this.selectedNightActions.includes(control.choice.id);
      const focused = index === this.nightFocusIndex;
      control.graphics.clear();
      if (selected) {
        control.graphics.lineStyle(1, control.choice.color, 0.96)
          .strokeRect(control.x + 8.5, control.y + 8.5, control.width - 17, control.height - 17);
      }
      if (focused) {
        control.graphics.lineStyle(2, 0xffefc9, 0.98)
          .strokeRect(control.x + 3.5, control.y + 3.5, control.width - 7, control.height - 7);
      }
      control.art.setTint(focused ? 0xffedc8 : selected ? 0xffe6b3 : 0xffffff)
        .setAlpha(focused || selected ? 1 : 0.82);
    }
  }

  focusNightMenuControl(control) {
    const index = this.nightMenuControls.indexOf(control);
    if (index < 0) return;
    this.nightFocusIndex = index;
    this.paintNightMenuFocus();
  }

  activateNightMenuControl(control) {
    if (control.kind === 'confirm') this.confirmNightActions();
    else this.toggleNightAction(control.choice.id);
  }

  getNightActionChoices() {
    const todayRain = getWeatherForDay(this.day, getCampaignState(this.day, this.story?.endless).redMistStarted, this.weatherSeed).id === 'rainy';
    const choices = [];
    const activeCrops = this.gardenCrops
      .map((crop, plotIndex) => ({ crop, plotIndex }))
      .filter(({ crop }) => crop);

    if (!todayRain) {
      activeCrops.forEach(({ crop, plotIndex }) => {
        const seed = this.itemStore.find(crop.seedInstanceId);
        choices.push({
          id: `water-plot-${plotIndex}`,
          kind: 'water-plot',
          plotIndex,
          title: `照料第 ${plotIndex + 1} 块田`,
          detail: seed ? this.itemName(seed) : '推进作物生长',
          actionPoints: 1,
          color: C.mint,
        });
      });
      if (this.kogasaUnlocked && activeCrops.length) {
        choices.push({
          id: 'kogasa-care', kind: 'kogasa-care', title: '雇佣小伞照料',
          detail: `照料全部 ${activeCrops.length} 块作物田`, actionPoints: 1, color: 0xb879d8,
        });
      }
    }

    this.repairJobs.forEach((job) => {
      const item = this.itemStore.find(job.itemInstanceId);
      const recipe = REPAIR_RECIPES.find((candidate) => candidate.id === job.recipeId);
      if (!item || item.state !== ITEM_STATE.REPAIRING || !recipe) return;
      const isCommission = job.kind === 'commission';
      choices.push({
        id: job.id, kind: 'repair', title: isCommission
          ? `修理${this.repairCommission?.requester || '委托人'}的${this.itemName(item)}`
          : `修理${this.itemName(item)}`,
        detail: `${REPAIR_SEVERITY_LABELS[recipe.severity]}破损 · ${recipe.actionPoints}点行动`,
        actionPoints: recipe.actionPoints, color: C.amber,
      });
    });

    if (this.activeManufacturingJob) {
      const remaining = Math.max(0, this.activeManufacturingJob.actionPoints - this.activeManufacturingJob.progressPoints);
      if (remaining > 0) {
        choices.push({
          id: 'manufacture', kind: 'manufacture', title: `制造${ITEM_DEFINITIONS[this.activeManufacturingJob.outputId].name}`,
          detail: `进度 ${this.activeManufacturingJob.progressPoints}/${this.activeManufacturingJob.actionPoints}`,
          actionPoints: Math.min(NIGHT_ACTION_POINT_BUDGET, remaining), color: C.amber,
        });
      }
    }
    if (['accepted', 'working'].includes(this.story.furnace)) {
      const first = this.story.furnace === 'accepted';
      const missing = this.furnaceParts().filter(p => !p.item).map(p => ITEM_DEFINITIONS[p.id].name);
      choices.unshift({id: 'furnace', kind: 'furnace', actionPoints: 2, color: C.amber,
        title: first ? '八卦炉 · 拆修' : '八卦炉 · 组装',
        detail: !first ? '完工后交还魔理沙' : missing.length ? '缺 ' + missing.join('、') : '消耗齿轮、发条、铁锭、铜锭各一'});
    }
    this.talismanJobs.forEach((job,index)=>{
      choices.push({id:'talisman-'+index, kind:'talisman', job, actionPoints:1, color:C.mint,
        title:`制符 · 第 ${index+1} 份`,
        detail:`${job.metrics.grade || '普通'} · ${job.quantity} 张`});
    });
    return { choices, todayRain };
  }

  getSelectedNightActionPoints(choices = this.getNightActionChoices().choices) {
    const selected = new Set(this.selectedNightActions);
    return choices.reduce((sum, choice) => sum + (selected.has(choice.id) ? choice.actionPoints : 0), 0);
  }

  toggleNightAction(choiceId) {
    const choices = this.getNightActionChoices().choices;
    const choice = choices.find((candidate) => candidate.id === choiceId);
    if (!choice) return;
    if (this.selectedNightActions.includes(choiceId)) {
      this.selectedNightActions = this.selectedNightActions.filter((id) => id !== choiceId);
    } else {
      if (choice.kind === 'kogasa-care'
        && this.selectedNightActions.some((id) => id.startsWith('water-plot-'))) {
        this.selectedNightActions = this.selectedNightActions.filter((id) => !id.startsWith('water-plot-'));
      }
      if (choice.kind === 'water-plot' && this.selectedNightActions.includes('kogasa-care')) {
        this.showToast('小伞已负责全部作物田 · 无需重复安排单块浇水', 1700);
        return;
      }
      const otherPoints = this.getSelectedNightActionPoints(choices);
      if (otherPoints + choice.actionPoints > NIGHT_ACTION_POINT_BUDGET) {
        this.showToast(`行动点不足 · 每晚最多 ${NIGHT_ACTION_POINT_BUDGET} 点`, 1700);
        return;
      }
      this.selectedNightActions.push(choiceId);
    }
    this.saveGameState();
    this.openNightActions();
  }

  advanceTalisman(job) {
    const index = this.talismanJobs.indexOf(job);
    if (index < 0) return '';
    this.talismanJobs.splice(index,1);
    for (let i=0; i<job.quantity; i++) {
      this.itemStore.create('talisman', {
        state:ITEM_STATE.WORKSHOP_OUTPUT, owner:ITEM_OWNER.PLAYER,
        quality:job.metrics.grade, qualityMetrics:job.metrics,
        acquiredAt:{day:this.day+1,source:'talisman_crafting'},
      });
    }
    this.tryStorePendingOutputs();
    this.renderStock();
    return `制成灵札 ×${job.quantity} · ${job.metrics.grade}`;
  }

  confirmNightActions() {
    if (this.story.ending && !this.story.endless) return;
    if (this.phase !== 'closed') return;
    const choices = this.getNightActionChoices().choices;
    const selected = choices.filter((choice) => this.selectedNightActions.includes(choice.id));
    if (selected.some(c => c.kind === 'furnace') && this.story.furnace === 'accepted'
      && this.furnaceParts().some(p => !p.item)) {
      this.showToast('八卦炉材料不足，请取消该项或备齐材料', 2000);
      return;
    }
    const spentPoints = selected.reduce((sum, choice) => sum + choice.actionPoints, 0);
    if (spentPoints > NIGHT_ACTION_POINT_BUDGET) {
      this.showToast('行动点安排超出上限 · 请重新选择', 1700);
      this.selectedNightActions = [];
      this.openNightActions();
      return;
    }
    this.nightLayer?.destroy(true);
    this.nightLayer = null;
    this.nightMenuControls = [];
    const outcomes = [];
    for (const choice of selected) {
      if (choice.kind === 'furnace') {
        if (this.story.furnace === 'accepted') {
          for (const {item} of this.furnaceParts()) this.itemStore.transition(item, ITEM_STATE.DISASSEMBLED,
            {expectedState: ITEM_STATE.PLAYER_INVENTORY, owner: null});
          this.story.furnace = 'working';
          outcomes.push('八卦炉已拆修 · 还需一晚');
        } else {
          this.story.furnace = 'ready';
          outcomes.push('八卦炉修复完成 · 等待交还');
        }
      }
      if (choice.kind === 'water-plot') outcomes.push(this.waterGarden({ plotIndices: [choice.plotIndex] }));
      if (choice.kind === 'talisman') outcomes.push(this.advanceTalisman(choice.job));
      if (choice.kind === 'repair') outcomes.push(this.performNightRepair(choice.id));
      if (choice.kind === 'kogasa-care') outcomes.push(this.performKogasaGardenCare());
      if (choice.kind === 'manufacture') {
        const job = this.activeManufacturingJob;
        if (job) {
          job.progressPoints = Math.min(job.actionPoints, job.progressPoints + choice.actionPoints);
          outcomes.push(`制造进度 ${job.progressPoints}/${job.actionPoints}`);
        }
      }
    }
    if (!outcomes.length) outcomes.push('休息一晚');
    this.nightChoice = null;
    this.selectedNightActions = [];
    this.day += 1;
    const smeltingOutcome = this.completeOvernightSmelting();
    const manufacturingOutcome = this.completeOvernightManufacturing();
    this.beginBusinessDay();
    this.saveGameState();
    const campaign = getCampaignState(this.day, this.story?.endless);
    const weatherOutcome = this.dailyWeatherOutcome ? ` · ${this.dailyWeatherOutcome}` : '';
    const productionOutcomes = [smeltingOutcome, manufacturingOutcome].filter(Boolean);
    const productionMessage = productionOutcomes.length ? ` · ${productionOutcomes.join(' · ')}` : '';
    this.showToast(`${outcomes.join(' · ')} · 行动点 ${spentPoints}/${NIGHT_ACTION_POINT_BUDGET}${productionMessage}${weatherOutcome} · 第${campaign.week}周 第${campaign.dayOfWeek}天开门营业`, 3000);
  }

  showKogasaWelcomeEvent() {
    this.kogasaEventLayer?.destroy(true);
    this.kogasaEventLayer = this.add.container(0, 0).setDepth(60);
    const overlay = this.add.rectangle(W / 2, H / 2, W, H, 0x070b0f, 0.78).setInteractive();
    const panel = this.panelSkin(W / 2, H / 2, 620, 340, 1, 1, true);
    const title = this.add.text(W / 2, 246, '伞妖现身', {
      fontFamily: FONT, fontSize: '26px', color: '#dfc7ec', fontStyle: 'bold',
    }).setOrigin(0.5);
    const message = this.add.text(W / 2, 310,
      '“我是多多良小伞！刚才的妖力把我唤醒了。\n以后每晚都可以雇我照料后院的田地！”', {
        fontFamily: FONT, fontSize: '17px', color: '#e8e0cd', align: 'center',
        lineSpacing: 12, wordWrap: { width: 500 },
      }).setOrigin(0.5);
    const button = this.buttonSkin(W / 2, 456, 240, 50);
    const buttonText = this.add.text(W / 2, 456, '知道了', {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const zone = this.add.zone(W / 2 - 120, 431, 240, 50).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => {
      this.kogasaEventLayer?.destroy(true);
      this.kogasaEventLayer = null;
      this.updateState();
    });
    this.kogasaEventLayer.add([overlay, panel, title, message, button, buttonText, zone]);
  }

  performNightRepair(jobId) {
    const job = this.repairJobs.find((candidate) => candidate.id === jobId);
    const item = this.itemStore.find(job?.itemInstanceId);
    const recipe = REPAIR_RECIPES.find((candidate) => candidate.id === job?.recipeId);
    if (!job || !item || item.state !== ITEM_STATE.REPAIRING || !recipe) return '修理工单状态异常，修理未完成';
    item.condition = 1;
    if (job.kind === 'commission') {
      if (this.repairCommission?.itemInstanceId !== item.instanceId) return '委托状态异常，修理未完成';
      this.repairCommission.status = 'ready';
      this.repairCommission.completedDay = this.day;
      delete item.repairSeverity;
      this.repairJobs = this.repairJobs.filter((candidate) => candidate.id !== job.id);
      this.setAppraisalItem(item);
      if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
      return `${this.repairCommission.requester || '委托人'}的${this.itemName(item)}已修好，等待交还`;
    }
    const placement = this.findFreePlacement(this.stock, item, STOCK_GRID);
    this.itemStore.transition(item, placement ? ITEM_STATE.PLAYER_INVENTORY : ITEM_STATE.WORKSHOP_OUTPUT, {
      expectedState: ITEM_STATE.REPAIRING,
      owner: ITEM_OWNER.PLAYER,
      condition: 1,
      quality: 'good',
      ...(placement || {}),
    });
    delete item.repairSeverity;
    this.repairJobs = this.repairJobs.filter((candidate) => candidate.id !== job.id);
    this.setAppraisalItem(item);
    if (!placement) this.tryStorePendingOutputs();
    this.renderStock();
    if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
    return placement || item.state === ITEM_STATE.PLAYER_INVENTORY
      ? `${this.itemName(item)}修理完成，已放回储物柜`
      : `${this.itemName(item)}修理完成，储物柜已满，暂存工坊`;
  }

  performKogasaGardenCare() {
    if (!this.kogasaUnlocked) return '小伞还没有加入香霖堂';
    const outcome = this.waterGarden({ caregiver: '小伞' });
    return outcome;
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

  waterGarden({ automatic = false, caregiver = null, plotIndices = null } = {}) {
    const selectedPlots = plotIndices ? new Set(plotIndices) : null;
    const activeCrops = this.gardenCrops
      .map((crop, index) => ({ crop, index }))
      .filter(({ crop, index }) => crop && (!selectedPlots || selectedPlots.has(index)));
    if (!activeCrops.length) {
      return automatic
        ? `雨水照料了土地 · ${this.gardenPlotOpen.filter(Boolean).length} 块已开垦地暂时空置`
        : caregiver
          ? `${caregiver}照料了土地 · ${this.gardenPlotOpen.filter(Boolean).length} 块已开垦地暂时空置`
        : `已给土地浇水 · ${this.gardenPlotOpen.filter(Boolean).length} 块已开垦地暂时空置`;
    }

    const harvested = [];
    for (const { crop, index } of activeCrops) {
      if (this.plotCareDays[index] === this.day) continue;
      this.plotCareDays[index] = this.day;
      crop.daysGrown += 1;
      if (crop.daysGrown < crop.growthDays) continue;

      const seed = this.itemStore.find(crop.seedInstanceId);
      if (seed?.state !== ITEM_STATE.PLANTED) {
        this.gardenCrops[index] = null;
        continue;
      }
      this.itemStore.transition(seed, ITEM_STATE.DISASSEMBLED, { expectedState: ITEM_STATE.PLANTED, owner: null });
      for (const id of harvest(seed.definitionId)) {
        harvested.push(this.itemStore.create(id, {
          state: ITEM_STATE.WORKSHOP_OUTPUT,
          owner: ITEM_OWNER.PLAYER,
          acquiredAt: { day: this.day, source: id === seed.definitionId ? 'seed_return' : 'garden' },
        }));
      }
      this.gardenCrops[index] = null;
    }
    this.tryStorePendingOutputs();
    if (this.activeRoom === 'garden') this.renderGardenRoom();

    const stillGrowing = this.gardenCrops.filter(Boolean).length;
    if (harvested.length) {
      const harvestNames = harvested.map((item) => this.itemName(item)).join('、');
      const actionVerb = automatic ? '雨水后收获' : caregiver ? `${caregiver}照料后收获` : '浇水后收获';
      return stillGrowing
        ? `${actionVerb}${harvestNames} · 另有 ${stillGrowing} 块地继续生长`
        : `${actionVerb}${harvestNames}`;
    }
    return automatic
      ? `雨水照料了 ${activeCrops.length} 块地 · 作物继续生长`
      : caregiver
        ? `${caregiver}照料了 ${activeCrops.length} 块地 · 作物继续生长`
      : `已给 ${activeCrops.length} 块地浇水 · 作物继续生长`;
  }

  itemDefinition(item) {
    return getItemDefinition(item);
  }

  getRepairRecipe(itemOrId, severity = itemOrId?.repairSeverity) {
    const definitionId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.definitionId;
    return REPAIR_RECIPES.find((recipe) => recipe.definitionId === definitionId && recipe.severity === severity) || null;
  }

  getDamagedValue(item) {
    return appraisal(item);
  }

  appraiseOffer(item) {
    if (item.appraisal.status !== 'appraised') {
      item.appraisal = { ...item.appraisal, status:'appraised', notes:['柜台基础估价 ' + appraisal(item) + ' 文'] };
    }
  }

  getSellerAskPrice(item) {
    return Math.max(1, Math.round(this.getDamagedValue(item) * ECONOMY.shopBuyRate));
  }

  getRetailPrice(item) {
    return Math.max(1, Math.round((appraisal(item))
      * ECONOMY.retailRate));
  }

  getVisitorSalePrice(item, guest = this.currentGuest) {
    return this.getSaleTerms(item, guest).price;
  }

  getSaleTerms(item, guest = this.currentGuest) {
    const companions = guest.eventType === 'reimu-talisman-request' ? this.batchCompanions(item) : [];
    return saleTerms(item, guest, companions);
  }

  getDismantleOutputDefinition(item) {
    const definition = this.itemDefinition(item);
    const recipe = this.getRepairRecipe(item);
    return recipe
      ? { ...definition, dismantleOutput: [...recipe.dismantleOutputs], dismantleOutputRange: {} }
      : definition;
  }

  getRepairCandidates() {
    return this.stock.filter((item) => item.state === ITEM_STATE.PLAYER_INVENTORY
      && item.owner === ITEM_OWNER.PLAYER && !this.isSaleQuoted(item)
      && Boolean(this.getRepairRecipe(item)));
  }

  getRepairPlan(item) {
    const recipe = this.getRepairRecipe(item);
    if (!recipe || !item || this.isSaleQuoted(item) || item.state !== ITEM_STATE.PLAYER_INVENTORY) return { ok: false, recipe, inputs: [] };
    const inputs = [];
    const reservedIds = new Set([item.instanceId]);
    for (const requirement of recipe.inputs) {
      const available = this.stock.filter((candidate) => candidate.definitionId === requirement.definitionId
        && candidate.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(candidate)
        && !reservedIds.has(candidate.instanceId));
      if (available.length < requirement.quantity) {
        return { ok: false, recipe, inputs: [], missing: requirement.definitionId,
          required: requirement.quantity, available: available.length };
      }
      const selected = available.slice(0, requirement.quantity);
      selected.forEach((candidate) => reservedIds.add(candidate.instanceId));
      inputs.push(...selected);
    }
    return { ok: true, recipe, inputs };
  }

  getDismantleCandidate() {
    const canDismantle = (item) => (itemHasDismantleOutputs(ITEM_DEFINITIONS[item.definitionId]) || item.youkiLevel > 0)
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item);
    const kogasaUmbrella = this.youkiUmbrellaItemId
      ? this.itemStore.find(this.youkiUmbrellaItemId)
      : null;
    if (kogasaUmbrella && canDismantle(kogasaUmbrella)) return kogasaUmbrella;
    return this.stock.find(canDismantle) || null;
  }

  getSmeltingRecipe(recipeId = this.selectedSmeltingRecipeId) {
    return SMELTING_RECIPES.find((recipe) => recipe.id === recipeId) || SMELTING_RECIPES[0];
  }

  hasSmeltingMold(recipe) {
    if (recipe.defaultMold) return true;
    return this.stock.some((item) => item.definitionId === recipe.moldId
      && item.state === ITEM_STATE.PLAYER_INVENTORY
      && !this.isSaleQuoted(item));
  }

  getSmeltingPlan(recipeId = this.selectedSmeltingRecipeId) {
    const recipe = this.getSmeltingRecipe(recipeId);
    if (!this.hasSmeltingMold(recipe)) {
      return { ok: false, recipe, inputs: [], missingMold: recipe.moldId };
    }
    const inputs = [];
    const reservedIds = new Set();
    for (const requirement of recipe.inputs) {
      const available = this.stock.filter((item) => item.definitionId === requirement.definitionId
        && item.state === ITEM_STATE.PLAYER_INVENTORY
        && !this.isSaleQuoted(item)
        && !reservedIds.has(item.instanceId));
      if (available.length < requirement.quantity) {
        return { ok: false, recipe, inputs: [], missing: requirement.definitionId, required: requirement.quantity, available: available.length };
      }
      const selected = available.slice(0, requirement.quantity);
      selected.forEach((item) => reservedIds.add(item.instanceId));
      inputs.push(...selected);
    }
    return { ok: true, recipe, inputs };
  }

  getManufacturingRecipe(recipeId = MANUFACTURING_RECIPES[0].id) {
    return MANUFACTURING_RECIPES.find((recipe) => recipe.id === recipeId) || MANUFACTURING_RECIPES[0];
  }

  getManufacturingPlan(recipeId = MANUFACTURING_RECIPES[0].id) {
    const recipe = this.getManufacturingRecipe(recipeId);
    const inputs = [];
    const reservedIds = new Set();
    for (const requirement of recipe.inputs) {
      const available = this.stock.filter((item) => item.definitionId === requirement.definitionId
        && item.state === ITEM_STATE.PLAYER_INVENTORY
        && !this.isSaleQuoted(item)
        && !reservedIds.has(item.instanceId));
      if (available.length < requirement.quantity) {
        return { ok: false, recipe, inputs: [], missing: requirement.definitionId,
          required: requirement.quantity, available: available.length };
      }
      const selected = available.slice(0, requirement.quantity);
      selected.forEach((item) => reservedIds.add(item.instanceId));
      inputs.push(...selected);
    }
    return { ok: true, recipe, inputs };
  }

  selectWorkshopMode(mode) {
    if (this.furnaceBusy || !['dismantle', 'smelting', 'manufacturing', 'repair'].includes(mode)) return;
    this.workshopMode = mode;
    this.renderWorkshopRoom();
    this.saveGameState();
  }

  selectSmeltingRecipe(recipeId) {
    if (this.furnaceBusy || !SMELTING_RECIPES.some((recipe) => recipe.id === recipeId)) return;
    this.selectedSmeltingRecipeId = recipeId;
    this.renderWorkshopRoom();
    this.saveGameState();
  }

  recordKogasaUmbrellaPurchase(item) {
    if (this.currentGuest?.eventType !== 'kogasa-umbrella' || !item) return false;
    this.youkiUmbrellaPurchased = true;
    this.youkiUmbrellaItemId = item.instanceId;
    return true;
  }

  itemName(item) {
    const name = this.itemDefinition(item).name;
    return item?.definitionId==='inkIngot' ? `${name} ${item.inkUses}/3` : name;
  }

  isSaleQuoted(item) {
    return this.tradeService.hasSaleQuote(item);
  }

  hasBuyerStockInterest() {
    if (!this.currentGuest?.interests?.length) return false;
    return this.stock.some((item) => !this.isSaleQuoted(item)
      && accepts(this.currentGuest,item));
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
      gross += candidate === this.customerWatchItem && Number.isSafeInteger(this.currentTradePrice)
        ? this.currentTradePrice : this.getSellerAskPrice(candidate);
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
    this.refreshContextDetails();
  }

  refreshContextDetails() {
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

    this.text(55, 15, '香霖堂', 23, C.paper, { fontStyle: 'bold' });
    const campaign = getCampaignState(this.day, this.story?.endless);
    this.dayText = this.text(160, 19, `第${campaign.week}周 第${campaign.dayOfWeek}天`, 16, C.text);
    this.popularityText = this.text(292, 21, `人气 ${this.popularity}`, 12, C.muted);
    this.visitorText = this.text(366, 21, `来客 ${this.visitorsServed} / ${this.visitorsToday}`, 12, C.muted);
    this.weatherText = this.text(152, 41, '天候 晴朗', 10, C.muted);
    this.timeOfDayText = this.text(244, 41, '时刻 清晨', 10, C.paper);

    this.add.rectangle(986, 30, 1, 28, 0x8b6748, 0.8).setDepth(12);
    this.text(1000, 20, '余额', 13, C.muted);
    this.cashText = this.text(1040, 17, `${this.tradeService.balance.toLocaleString('zh-CN')} 文`, 17, C.amber, { fontStyle: 'bold' });
    this.text(1160, 20, '自动存档', 13, C.text);
  }

  createHubReturnButton() {
    const x = 7;
    const y = 12;
    const width = 38;
    const height = 36;
    const art = this.buttonSkin(x + width / 2, y + height / 2, width, height, 15);
    const label = this.text(x + width / 2, y + 7, '←', 20, C.text, { fontStyle: 'bold' })
      .setOrigin(0.5, 0);
    label.setDepth(16);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setDepth(17)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => art.setTint(0xffe5b1).setAlpha(1));
    zone.on('pointerout', () => art.setTint(0xffffff).setAlpha(0.86));
    zone.on('pointerdown', () => {
      this.saveGameState();
      this.scene.start('hub', { shopData: { loadSave: true } });
    });
  }

  createRoomNavigation() {
    this.roomLayer = this.add.container(0, 0).setDepth(29).setVisible(false);
    this.roomTabs = [];
    const tabs = [
      { id: 'shop', label: '店铺' },
      { id: 'workshop', label: '工坊' },
      { id: 'research', label: '研究室' },
      { id: 'garden', label: '土地' },
      { id: 'talisman', label: '制符台' },
    ];
    tabs.forEach((tab, index) => {
      const x = [490, 568, 646, 748, 832][index];
      const y = 9;
      const width = tab.id === 'research' ? 92 : tab.id === 'garden' || tab.id === 'talisman' ? 76 : 72;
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
    if (room === 'talisman') this.renderTalismanRoom();
    this.updateState();
  }

  renderGardenRoom() {
    this.roomLayer.removeAll(true);
    this.roomLayer.add(this.add.image(W / 2, H / 2, 'garden-scene-background').setDisplaySize(W, H));
    this.roomLayer.add(this.add.image(W / 2, H / 2, 'garden-base').setDisplaySize(W, H));

    for (let index = 0; index < GARDEN_PLOT_COUNT; index += 1) {
      if (this.gardenPlotOpen[index]) continue;
      this.roomLayer.add(this.add.image(W / 2, H / 2, `garden-overgrown-${index + 1}`).setDisplaySize(W, H));
    }

    const scaleX = W / GARDEN_ASSET_WIDTH;
    const scaleY = H / GARDEN_ASSET_HEIGHT;
    this.gardenCrops.forEach((crop, index) => {
      if (!crop || !this.gardenPlotOpen[index]) return;
      const offset = this.gardenPlotOffsets?.[`plot_${index + 1}`]?.offset_from_plot_1 || [0, 0];
      const texture = this.gardenCropTexture(crop);
      const cropSprite = this.add.image(
        W / 2 + offset[0] * scaleX,
        H / 2 + offset[1] * scaleY,
        texture,
      ).setDisplaySize(W, H);
      if (this.itemStore.find(crop.seedInstanceId)?.definitionId === 'inkGrassSeed') cropSprite.setTint(0xb590d2);
      if (crop.harvestItemId === 'onion') cropSprite.setTint(0xd3e88f);
      this.roomLayer.add(cropSprite);
    });
    this.roomLayer.add(this.add.image(W / 2, H / 2, 'garden-foreground').setDisplaySize(W, H));

    this.roomPanel(434, 76, 812, 70, 0x111912, 0.84);
    this.roomText(456, 87, '香霖堂后院 · 花圃', 21, C.paper, { fontStyle: 'bold' });
      this.roomText(456, 119, '开垦荒地后播种；夜间可逐块照料，每块消耗 1 点。雨天自动照料，成熟作物自动收获。', 13, C.text);

    this.roomPanel(28, 174, 390, 500, 0x141b20, 0.94);
    this.roomText(54, 190, '花圃管理', 19, C.paper, { fontStyle: 'bold' });
    const openCount = this.gardenPlotOpen.filter(Boolean).length;
    const growingCount = this.gardenCrops.filter(Boolean).length;
    this.roomText(54, 220, `已开垦 ${openCount} / 4 · 生长中 ${growingCount}`, 13, C.muted);
    this.roomText(54, 245, '选择种子，再点击空地播种。荒废地块可随时开垦。', 12, C.text);

    const seedsById = Object.fromEntries(GARDEN_SEED_IDS.map((definitionId) => [
      definitionId,
      this.stock.filter((seed) => seed.definitionId === definitionId && seed.state === ITEM_STATE.PLAYER_INVENTORY),
    ]));
    const selectedSeeds = seedsById[this.selectedGardenSeedType] || [];
    this.roomButton(52, 268, 166, 38,
      `${this.selectedGardenSeedType === 'riceSeed' ? '选中 · ' : ''}稻种 ×${seedsById.riceSeed.length}`,
      seedsById.riceSeed.length > 0,
      () => { this.selectedGardenSeedType = 'riceSeed'; this.renderGardenRoom(); }, C.mint);
    this.roomButton(228, 268, 166, 38,
      `${this.selectedGardenSeedType === 'flowerSeed' ? '选中 · ' : ''}花种 ×${seedsById.flowerSeed.length}`,
      seedsById.flowerSeed.length > 0,
      () => { this.selectedGardenSeedType = 'flowerSeed'; this.renderGardenRoom(); }, C.mint);
    this.roomButton(228, 309, 166, 32,
      `${this.selectedGardenSeedType === 'onionSeed' ? '选中 · ' : ''}蒜种 ×${seedsById.onionSeed.length}`,
      seedsById.onionSeed.length > 0,
      () => { this.selectedGardenSeedType = 'onionSeed'; this.renderGardenRoom(); }, C.mint);
    this.roomButton(52, 309, 166, 32,
      `${this.selectedGardenSeedType === 'inkGrassSeed' ? '选中 · ' : ''}墨染草种子 ×${seedsById.inkGrassSeed.length}`,
      seedsById.inkGrassSeed.length > 0,
      () => { this.selectedGardenSeedType = 'inkGrassSeed'; this.renderGardenRoom(); }, 0xb879d8);

    for (let index = 0; index < GARDEN_PLOT_COUNT; index += 1) {
      const y = 348 + index * 73;
      const isOpen = this.gardenPlotOpen[index];
      const crop = this.gardenCrops[index];
      const selectedSeed = selectedSeeds[0];
      this.roomPanel(46, y, 354, 64, 0x1d241f, 0.96);
      this.roomText(61, y + 10, `地块 ${index + 1} · ${!isOpen ? '荒废' : crop ? '生长中' : '空置'}`,
        14, !isOpen ? C.amber : crop ? C.mint : C.paper, { fontStyle: 'bold' });

      let detail = '荒草覆盖 · 开垦后可播种';
      let actionLabel = '开垦';
      let canAct = true;
      let action = () => this.openGardenPlot(index);
      if (isOpen && crop) {
        const seed = this.itemStore.find(crop.seedInstanceId);
        const seedDefinition = seed ? this.itemDefinition(seed) : null;
        const daysLeft = Math.max(0, crop.growthDays - crop.daysGrown);
        detail = `${seedDefinition?.name || '作物'} · 还需浇水 ${daysLeft} 次`;
        actionLabel = '生长中';
        canAct = false;
      } else if (isOpen) {
        detail = selectedSeed
          ? `空置耕土 · ${this.itemDefinition(selectedSeed).name}可播种`
          : '空置耕土 · 先从来客处取得种子';
        actionLabel = selectedSeed ? '播种' : '缺少种子';
        canAct = Boolean(selectedSeed);
        action = () => this.plantSeed(selectedSeed, index);
      }
      this.roomText(61, y + 34, detail, 12, C.muted, { wordWrap: { width: 178 } });
      this.roomButton(260, y + 12, 128, 40, actionLabel, canAct, action, C.mint);
    }
    this.roomText(54, 642, '晴天夜间可逐块照料，每块消耗 1 点行动；雨天会自动照料全部作物。', 12, C.muted);
  }

  gardenCropTexture(crop) {
    const seedDefinitionId = this.itemStore.find(crop.seedInstanceId)?.definitionId;
    const isFlower = crop.harvestItemId === 'freshFlower'
      || ['flowerSeed', 'inkGrassSeed'].includes(seedDefinitionId);
    const growthDays = Math.max(1, crop.growthDays || 1);
    const daysGrown = Math.max(0, crop.daysGrown || 0);
    const stage = Math.min(3, Math.floor((daysGrown / growthDays) * 2) + 1);
    return `garden-crop-${isFlower ? 'flower' : 'rice'}-${stage}`;
  }

  openGardenPlot(index) {
    if (index < 0 || index >= GARDEN_PLOT_COUNT || this.gardenPlotOpen[index]) return;
    this.gardenPlotOpen[index] = true;
    this.renderGardenRoom();
    this.saveGameState();
    this.showToast(`已开垦第 ${index + 1} 块地`, 1500);
  }

  plantSeed(seed, plotIndex) {
    const definition = ITEM_DEFINITIONS[seed.definitionId];
    if (!definition?.harvestItemId || !this.gardenPlotOpen[plotIndex] || this.gardenCrops[plotIndex]
      || seed.state !== ITEM_STATE.PLAYER_INVENTORY || this.isSaleQuoted(seed)) return;
    try {
      this.itemStore.transition(seed, ITEM_STATE.PLANTED, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
    } catch {
      this.showToast('种子状态已变化 · 无法播种', 1500);
      return;
    }
    this.gardenCrops[plotIndex] = {
      seedInstanceId: seed.instanceId,
      harvestItemId: definition.harvestItemId,
      growthDays: definition.growthDays,
      daysGrown: 0,
    };
    const wet = this.lastRainwateredDay === this.day && this.plotCareDays[plotIndex] !== this.day;
    const message = wet ? this.waterGarden({automatic:true,plotIndices:[plotIndex]}) : '夜间浇水可推进生长';
    this.renderStock();
    this.renderGardenRoom();
    this.showToast(`已播种${definition.name} · ${message}`, 1900);
    this.saveGameState();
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
    this.beginRoomFrame('河童工坊', '拆解旧物，或选择模具把矿石与废料熔铸成金属锭和机械零件。');
    this.roomPanel(54, 170, 535, 490, 0x141b20, 0.98);
    this.roomText(78, 187, '回收熔炼炉 · K-02', 18, C.paper, { fontStyle: 'bold' });
    this.roomText(78, 216, '河童式改造炉 / 手动进料', 12, C.muted);
    this.roomLayer.add(this.add.image(322, 423, 'kappa-furnace').setDisplaySize(434, 406));
    this.roomText(78, 630, '检修备注：炉门关闭后再拨动泄压阀。', 12, C.muted);

    this.roomPanel(612, 170, 614, 490, 0x151c22, 0.98);
    this.roomText(640, 192, '工坊作业单', 18, C.paper, { fontStyle: 'bold' });
    this.roomButton(762, 179, 88, 34, this.workshopMode === 'dismantle' ? '拆解 · 当前' : '拆解',
      !this.furnaceBusy, () => this.selectWorkshopMode('dismantle'), C.amber);
    this.roomButton(856, 179, 80, 34, this.workshopMode === 'smelting' ? '熔炼 · 当前' : '熔炼',
      !this.furnaceBusy, () => this.selectWorkshopMode('smelting'), C.mint);
    this.roomButton(942, 179, 104, 34, this.workshopMode === 'manufacturing' ? '制造 · 当前' : '制造',
      !this.furnaceBusy, () => this.selectWorkshopMode('manufacturing'), C.amber);
    this.roomButton(1052, 179, 108, 34, this.workshopMode === 'repair' ? '修理 · 当前' : '修理',
      !this.furnaceBusy, () => this.selectWorkshopMode('repair'), C.red);

    if (this.workshopMode === 'smelting') this.renderSmeltingWorkOrder();
    else if (this.workshopMode === 'manufacturing') this.renderManufacturingWorkOrder();
    else if (this.workshopMode === 'repair') this.renderRepairWorkOrder();
    else this.renderDismantleWorkOrder();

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

  renderDismantleWorkOrder() {
    this.roomText(640, 232, '投入物', 12, C.muted);
    const dismantleItem = this.getDismantleCandidate();
    this.roomText(786, 229, dismantleItem ? `${this.itemName(dismantleItem)} × 1` : '尚未收购可拆解物品', 17, C.text);
    this.roomText(640, 278, '当前状态', 12, C.muted);
    const dismantleAvailable = Boolean(dismantleItem);
    let status = '储物柜中没有可拆解物品';
    let statusColor = C.red;
    if (this.furnaceBusy) {
      status = this.activeFurnaceJob?.type === 'smelt' ? '已装炉 · 等待夜间熔炼' : '炉温上升 · 正在拆解';
      statusColor = C.amber;
    }
    else if (this.pendingOutputs.length) {
      status = '加工完成 · 有产物待领取';
      statusColor = C.mint;
    }
    else if (dismantleAvailable) { status = '材料已就位 · 可以开始'; statusColor = C.mint; }
    this.roomText(786, 275, status, 16, statusColor);
    this.roomText(640, 328, '预计产物', 12, C.muted);
    const dismantleDefinition = dismantleItem ? this.getDismantleOutputDefinition(dismantleItem) : null;
    const expectedOutputs = dismantleItem ? [
      ...(dismantleDefinition?.dismantleOutput || []).map((id) => ITEM_DEFINITIONS[id]?.name),
      ...Object.entries(dismantleDefinition?.dismantleOutputRange || {}).map(([id, [minimum, maximum]]) =>
        `${ITEM_DEFINITIONS[id]?.name} × ${minimum}–${maximum}`),
      ...Array(dismantleItem.youkiLevel || 0).fill(ITEM_DEFINITIONS.youkiCrystal.name),
    ] : [];
    this.roomText(786, 325, dismantleItem ? (expectedOutputs.join(' + ') || '无可回收产物') : '依投入物而定', 14, C.text);
    this.roomText(640, 371, '研究加成', 12, C.muted);
    this.roomText(786, 368, this.researchComplete ? '已解锁 · 研究结果可增加回收产物' : '未研究 · 按物品配方回收素材', 13, this.researchComplete ? C.mint : C.muted);
    const line = this.add.graphics();
    line.lineStyle(1, 0x505b59, 0.8).lineBetween(640, 415, 1198, 415);
    this.roomLayer.add(line);
    const operationHint = this.furnaceBusy
      ? this.activeFurnaceJob?.type === 'smelt'
        ? '材料已装入熔炉 · 夜间自动完成，次日白天出炉。'
        : '拆解需要一点时间。离开工坊后，作业仍会继续。'
      : '拆解会消耗投入物。产物进不了储物柜时会留在工坊，之后可再领取。';
    this.roomText(640, 437, operationHint, 13, C.muted);
    this.roomText(640, 489, `待领取产物：${this.pendingOutputs.length} 件`, 14, this.pendingOutputs.length ? C.amber : C.muted);

    this.roomButton(640, 545, 258, 56, this.furnaceBusy
      ? this.activeFurnaceJob?.type === 'smelt' ? '熔炼占用中…' : '拆解中…'
      : '开始拆解',
      dismantleAvailable && !this.furnaceBusy, () => this.startFurnace(), C.amber);
  }

  renderSmeltingWorkOrder() {
    const selectedRecipe = this.getSmeltingRecipe();
    const selectedPlan = this.getSmeltingPlan(selectedRecipe.id);
    this.roomText(640, 228, '熔炼配方 · 每批选择一种模具与成品', 12, C.muted);
    const rowStartY = 235;
    SMELTING_RECIPES.forEach((recipe, index) => {
      const y = rowStartY + index * 45;
      const isSelected = recipe.id === selectedRecipe.id;
      const plan = this.getSmeltingPlan(recipe.id);
      if (isSelected) this.roomPanel(640, y - 3, 558, 43, 0x202923, 0.92);
      const inputText = recipe.inputs.map((input) =>
        `${ITEM_DEFINITIONS[input.definitionId].name} × ${input.quantity}`).join(' + ');
      const outputText = `${ITEM_DEFINITIONS[recipe.outputId].name} × ${recipe.quantity}`;
      const inputCounts = recipe.inputs.map((input) => {
        const available = this.stock.filter((item) => item.definitionId === input.definitionId
          && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item)).length;
        return `${ITEM_DEFINITIONS[input.definitionId].name} ${available}/${input.quantity}`;
      }).join('　');
      const moldName = recipe.defaultMold ? '熔炼开放时配发' : ITEM_DEFINITIONS[recipe.moldId].name;
      const moldStatus = recipe.defaultMold ? '已配发' : this.hasSmeltingMold(recipe) ? '已拥有' : '需向河童购买';
      const detailColor = plan.ok ? C.mint : plan.missingMold ? C.amber : C.muted;
      this.roomText(656, y - 1, `${inputText}  →  ${outputText}`, 14, C.text, { fontStyle: 'bold' });
      this.roomText(656, y + 20, `${inputCounts}　·　${moldName}：${moldStatus}`, 11, detailColor);
      this.roomButton(1050, y + 2, 134, 36, isSelected ? '当前配方' : '选择配方',
        !this.furnaceBusy && !isSelected, () => this.selectSmeltingRecipe(recipe.id), C.mint);
    });

    const dividerY = rowStartY + SMELTING_RECIPES.length * 45 - 2;
    const divider = this.add.graphics();
    divider.lineStyle(1, 0x505b59, 0.8).lineBetween(640, dividerY, 1198, dividerY);
    this.roomLayer.add(divider);
    let status = selectedPlan.ok ? '材料与模具齐备 · 可以熔炼'
      : selectedPlan.missingMold ? `缺少${ITEM_DEFINITIONS[selectedPlan.missingMold].name} · 可向河童购买`
        : `材料不足 · 还需要${ITEM_DEFINITIONS[selectedPlan.missing].name} × ${selectedPlan.required - selectedPlan.available}`;
    let statusColor = selectedPlan.ok ? C.mint : selectedPlan.missingMold ? C.amber : C.red;
    if (this.furnaceBusy) {
      status = this.activeFurnaceJob?.type === 'smelt' ? '已装炉 · 今晚熔炼，次日白天出炉' : '回收炉忙碌 · 当前正在拆解';
      statusColor = C.amber;
    }
    this.roomText(640, 473, status, 13, statusColor);
    this.roomText(640, 498, '白天装炉，夜间熔炼，次日领取；模具可重复使用，不占夜间行动。', 11, C.muted);
    this.roomButton(640, 545, 258, 56, this.furnaceBusy
      ? this.activeFurnaceJob?.type === 'smelt' ? '已装炉 · 等待夜间' : '回收炉忙碌'
      : '装炉 · 今晚熔炼',
      selectedPlan.ok && !this.furnaceBusy, () => this.startSmelting(selectedRecipe.id), C.amber);
  }

  renderManufacturingWorkOrder() {
    const recipe = this.getManufacturingRecipe();
    const job = this.activeManufacturingJob;
    const plan = job ? null : this.getManufacturingPlan(recipe.id);
    this.roomText(640, 232, '新制配方', 12, C.muted);
    this.roomText(640, 260, `${ITEM_DEFINITIONS[recipe.outputId].name} × ${recipe.quantity}`, 20, C.paper, { fontStyle: 'bold' });
    this.roomText(640, 302, recipe.inputs.map((input) =>
      `${ITEM_DEFINITIONS[input.definitionId].name} × ${input.quantity}`).join('　+　'), 14, C.text);
    recipe.inputs.forEach((input, index) => {
      const available = this.stock.filter((item) => item.definitionId === input.definitionId
        && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item)).length;
      this.roomText(640 + (index % 2) * 270, 345 + Math.floor(index / 2) * 31,
        `${ITEM_DEFINITIONS[input.definitionId].name}　${available} / ${input.quantity}`,
        13, job || available >= input.quantity ? C.mint : C.red);
    });
    const divider = this.add.graphics();
    divider.lineStyle(1, 0x505b59, 0.8).lineBetween(640, 415, 1198, 415);
    this.roomLayer.add(divider);

    if (job) {
      const remaining = Math.max(0, job.actionPoints - job.progressPoints);
      const nightsRemaining = Math.ceil(remaining / 2);
      this.roomText(640, 438, `制造进度　${job.progressPoints} / ${job.actionPoints} 行动点`, 15, C.amber, { fontStyle: 'bold' });
      this.roomText(640, 469, `已投入材料 · 还需 ${remaining} 点，约 ${nightsRemaining} 晚完成`, 13, C.muted);
      this.roomText(640, 497, '在夜间行动中选择“制造闹钟”推进进度；完成后可领取。', 12, C.muted);
    } else {
      const status = plan.ok ? '材料齐备 · 准备后可安排夜间制造'
        : `材料不足 · 还需要${ITEM_DEFINITIONS[plan.missing].name} × ${plan.required - plan.available}`;
      this.roomText(640, 440, status, 14, plan.ok ? C.mint : C.red);
      this.roomText(640, 471, '制造共需3点夜间行动；每晚最多投入2点，跨夜完成。', 12, C.muted);
      this.roomButton(640, 545, 258, 56, plan.ok ? '投入材料 · 准备制造' : '材料不足 · 暂不能制造',
        plan.ok && !this.furnaceBusy, () => this.startManufacturing(recipe.id), C.amber);
    }
  }

  renderRepairWorkOrder() {
    const candidates = this.getRepairCandidates();
    let selected = candidates.find((item) => item.instanceId === this.selectedRepairItemId) || candidates[0] || null;
    if (selected && selected.instanceId !== this.selectedRepairItemId) this.selectedRepairItemId = selected.instanceId;
    this.roomText(640, 228, '可修理的破损物品', 12, C.muted);
    if (!candidates.length) {
      this.roomText(640, 258, '储物柜中没有可修理的闹钟或照相机。', 15, C.text);
      this.roomText(640, 291, '收购带有轻微、中等或严重破损标记的物品后，可在此查看材料与行动成本。', 12, C.muted,
        { wordWrap: { width: 530 } });
    } else {
      candidates.slice(0, 3).forEach((item, index) => {
        const recipe = this.getRepairRecipe(item);
        const y = 251 + index * 48;
        const isSelected = item.instanceId === selected?.instanceId;
        if (isSelected) this.roomPanel(640, y - 4, 558, 44, 0x202923, 0.94);
        this.roomText(652, y, `${this.itemName(item)} · ${REPAIR_SEVERITY_LABELS[recipe.severity]}破损`, 14,
          isSelected ? C.paper : C.text, { fontStyle: isSelected ? 'bold' : 'normal' });
        this.roomText(652, y + 20, `收购估值 ${this.getDamagedValue(item)} 文`, 11, C.muted);
        this.roomButton(1055, y + 2, 128, 34, isSelected ? '当前物品' : '选择修理',
          !isSelected, () => {
            this.selectedRepairItemId = item.instanceId;
            this.renderWorkshopRoom();
            this.saveGameState();
          }, C.mint);
      });
      if (candidates.length > 3) this.roomText(640, 396, `另有 ${candidates.length - 3} 件破损物品未显示`, 11, C.muted);
    }

    const divider = this.add.graphics();
    divider.lineStyle(1, 0x505b59, 0.8).lineBetween(640, 410, 1198, 410);
    this.roomLayer.add(divider);
    const plan = selected ? this.getRepairPlan(selected) : null;
    if (selected && plan?.recipe) {
      const { recipe } = plan;
      const materialText = recipe.inputs.length
        ? recipe.inputs.map((input) => {
          const count = this.stock.filter((item) => item.definitionId === input.definitionId
            && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item)).length;
          return `${ITEM_DEFINITIONS[input.definitionId].name} ${count}/${input.quantity}`;
        }).join('　·　')
        : '不消耗材料';
      this.roomText(640, 428, `修理耗材：${materialText}`, 13, plan.ok ? C.mint : C.red);
      this.roomText(640, 456, `夜间行动：${recipe.actionPoints}/2 点　·　修好后按完整估值出售`, 13, C.text);
      if (!plan.ok && plan.missing) {
        this.roomText(640, 484, `还缺${ITEM_DEFINITIONS[plan.missing].name} × ${plan.required - plan.available}`, 12, C.red);
      }
    } else {
      this.roomText(640, 433, this.repairJobs.length
        ? '修理工单已建立 · 在夜间行动中分配所需行动点。'
        : '先收购一件带破损等级的机械闹钟或照相机。', 13, C.muted);
    }
    const activeJobs = this.repairJobs;
    const activeText = activeJobs.map((job) => {
      const item = this.itemStore.find(job.itemInstanceId);
      const recipe = REPAIR_RECIPES.find((entry) => entry.id === job.recipeId);
      if (!item || !recipe) return '';
      const ownerLabel = job.kind === 'commission'
        ? `${this.repairCommission?.requester || '顾客'}委托`
        : '自有物品';
      return `${ownerLabel}：${this.itemName(item)}（${REPAIR_SEVERITY_LABELS[recipe.severity]}）待夜间修理`;
    }).filter(Boolean).join('　·　');
    if (activeText) this.roomText(640, 510, activeText, 11, C.amber, { wordWrap: { width: 550 } });
    const repairButtonLabel = plan?.ok ? '投入材料 · 安排修理'
      : plan?.recipe ? '材料不足 · 暂不能修理'
        : this.repairJobs.length ? '已有工单 · 夜间行动修理' : '暂无可修理物品';
    this.roomButton(640, 545, 258, 56, repairButtonLabel,
      Boolean(plan?.ok), () => this.startRepair(selected?.instanceId), C.red);
  }

  infuseYouki(target, crystal) {
    if (!target || !crystal || target.owner !== ITEM_OWNER.PLAYER || target.youkiLevel >= 3
      || target.state !== ITEM_STATE.PLAYER_INVENTORY) return;
    const shared = this.stock.some(i => i !== target && canStack(i,target)
      && i.column === target.column && i.row === target.row);
    const placement = shared ? this.findFreePlacement(this.stock.filter(i=>i!==crystal),
      {...target,youkiLevel:1},STOCK_GRID) : null;
    if (shared && !placement) {
      this.showToast('注入妖力前需要留出一格放置单件物品', 1800);
      return;
    }
    try {
      this.itemStore.transition(crystal, ITEM_STATE.DISASSEMBLED, { expectedState: ITEM_STATE.PLAYER_INVENTORY, owner: null });
      if (placement) Object.assign(target,placement);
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

  getTalismanCraftPlan() {
    if (this.day < TALISMAN_RECIPE.unlockDay) return {ok:false, reason:'第14日解锁制符'};
    return planBatch(TALISMAN_RECIPE,this.stock,item =>
      item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
  }

  renderTalismanRoom() {
    this.beginRoomFrame('制符台', '把旧书拆出的符纸、墨染草产出的墨染锭与妖力结晶合在一起，制成灵札。');
    this.roomPanel(74, 176, 1132, 464, 0x151c22, 0.98);
    this.roomText(108, 204, '单张制符', 13, C.amber, { fontStyle: 'bold' });
    this.roomText(108, 235, `${ITEM_DEFINITIONS[TALISMAN_RECIPE.outputId].name} × 1`, 25, C.paper, { fontStyle: 'bold' });
    this.roomText(108, 281, TALISMAN_RECIPE.inputs.map((input) =>
      input.definitionId==='inkIngot' ? '墨染锭 × 1/3' :
      `${ITEM_DEFINITIONS[input.definitionId].name} × ${input.quantity}`).join('　+　'), 16, C.text);

    const plan = this.getTalismanCraftPlan();
    this.roomText(108, 338, '投入材料', 12, C.muted);
    TALISMAN_RECIPE.inputs.forEach((input, index) => {
      const items = this.stock.filter(item => item.definitionId === input.definitionId
        && item.state === ITEM_STATE.PLAYER_INVENTORY && !this.isSaleQuoted(item));
      const enough = items.length >= input.quantity;
      const y = 370 + index * 42;
      this.roomText(108, y, ITEM_DEFINITIONS[input.definitionId].name, 15, C.text);
      const detail = input.definitionId === 'inkIngot' && enough
        ? `当前 ${Math.min(...items.map(i=>i.inkUses))}/3 锭 · 共可画 ${items.reduce((sum,i)=>sum+i.inkUses,0)} 张`
        : `库存 ${items.length} / 需要 ${input.quantity}`;
      this.roomText(382, y, detail,
        14, enough ? C.mint : C.red);
    });
    const divider = this.add.graphics();
    divider.lineStyle(1, 0x505b59, 0.8).lineBetween(108, 512, 1170, 512);
    this.roomLayer.add(divider);
    this.roomText(108, 532, `每张消耗 1 点夜间行动 · 待制 ${this.talismanJobs.length} 份 · 每晚最多完成两份`, 13, C.amber);
    this.roomText(108, 566, '贴合、完成、笔顺和连贯性决定单张品质。所有品质均可交付。', 13, C.muted);
    this.roomButton(844, 500, 320, 38, '试玩画符小游戏', true,
      () => this.startTalismanDemo(), C.amber);
    this.roomButton(844, 546, 320, 62, plan.ok ? '开始画符 · 一张' : plan.reason || '材料不足 · 暂不能制作',
      plan.ok, () => this.craftTalisman(), C.mint);
    this.roomText(108, 606, `待领取工坊产物：${this.pendingOutputs.length} 件 · 储物柜占用 ${this.countCells(this.stock)} / ${STOCK_GRID.columns * STOCK_GRID.rows} 格`,
      12, C.muted);
    this.roomButton(844, 610, 320, 28, '收纳待领取产物', this.pendingOutputs.length > 0, () => {
      const hadPending = this.pendingOutputs.length > 0;
      this.tryStorePendingOutputs();
      this.renderTalismanRoom();
      this.showToast(this.pendingOutputs.length ? '储物柜无足够空位 · 产物仍暂存工坊'
        : hadPending ? '工坊产物已收进储物柜' : '没有待领取产物', 1700);
    }, C.mint);
  }

  craftTalisman() {
    const plan = this.getTalismanCraftPlan();
    if (plan.reason) { this.showToast(plan.reason,1500); return false; }
    if (!plan.ok) {
      this.showToast(`缺少${ITEM_DEFINITIONS[plan.missing]?.name || '制作材料'}`, 1500);
      this.renderTalismanRoom();
      return false;
    }
    this.scene.pause('shop');
    this.scene.launch('talisman-drawing', {
      onComplete: (metrics) => this.completeTalismanCraft(metrics),
    });
    return true;
  }

  startTalismanDemo() {
    this.scene.pause('shop');
    this.scene.launch('talisman-drawing', {
      demoMode: true,
      onComplete: (metrics) => {
        this.showToast(`试玩结束 · 贴合 ${metrics.traceAdherence}% · 完成 ${metrics.strokeCompletion}%`, 2600);
      },
    });
  }

  completeTalismanCraft(metrics) {
    const plan = this.getTalismanCraftPlan();
    if (plan.reason) { this.showToast(plan.reason,1500); return false; }
    if (!plan.ok) {
      this.renderTalismanRoom();
      this.showToast(`材料发生变化 · 缺少${ITEM_DEFINITIONS[plan.missing]?.name || '制作材料'}，未消耗物品`, 1900);
      this.updateState();
      return false;
    }
    const ink = plan.inputs.find(i=>i.definitionId==='inkIngot');
    for (const input of plan.inputs) {
      if (input === ink && ink.inkUses > 1) continue;
      this.itemStore.transition(input, ITEM_STATE.DISASSEMBLED, {
        expectedState: ITEM_STATE.PLAYER_INVENTORY, owner:null,
      });
    }
    if (ink.inkUses > 1) {
      ink.inkUses--;
      // Split the open ingot from full ones, using the cell freed by the crystal.
      if (!this.canPlaceItem(this.stock,ink,ink.column,ink.row,STOCK_GRID,ink)) {
        const placement = this.findFreePlacement(this.stock.filter(i=>i!==ink),ink,STOCK_GRID);
        Object.assign(ink,placement);
      }
    }
    this.talismanJobs.push({quantity:1,metrics:{...metrics}});
    this.renderStock();
    this.renderTalismanRoom();
    this.showToast('灵札已开工 · 夜间投入 1 点行动', 2200);
    this.saveGameState();
    this.updateState();
    return true;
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
        if (this.appraisalItem === sample) this.refreshContextDetails();
        this.itemStore.transition(sample, ITEM_STATE.PLAYER_INVENTORY, { expectedState: ITEM_STATE.RESEARCHING });
        if (this.appraisalItem === sample) this.refreshContextDetails();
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
    const input = selectedInput || this.getDismantleCandidate();
    if (!input || !this.stock.includes(input) || this.isSaleQuoted(input)
      || !(itemHasDismantleOutputs(ITEM_DEFINITIONS[input.definitionId]) || input.youkiLevel > 0)) return false;
    if (this.furnaceBusy) return false;
    try {
      this.itemStore.transition(input, ITEM_STATE.DISMANTLING, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
      if (this.appraisalItem === input) this.refreshContextDetails();
    } catch {
      this.showToast('物品状态已变化 · 无法开始拆解', 1800);
      return false;
    }
    this.activeFurnaceJob = null;
    this.activeDismantlingItemId = input.instanceId;
    this.renderStock();
    this.furnaceBusy = true;
    this.renderWorkshopRoom();
    this.showToast(`回收炉启动 · ${this.itemName(input)}已投入`, 1700);
    this.updateState();
    this.scheduleFurnaceCompletion();
    return true;
  }

  startSmelting(recipeId = this.selectedSmeltingRecipeId) {
    if (this.furnaceBusy) return false;
    const plan = this.getSmeltingPlan(recipeId);
    if (!plan.ok) {
      this.showToast(plan.missingMold
        ? `缺少${ITEM_DEFINITIONS[plan.missingMold].name} · 请向河童购买`
        : `熔炼材料不足 · 还需要${ITEM_DEFINITIONS[plan.missing].name} × ${plan.required - plan.available}`, 1900);
      this.renderWorkshopRoom();
      return false;
    }
    try {
      for (const input of plan.inputs) {
        this.itemStore.transition(input, ITEM_STATE.DISMANTLING, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
        if (this.appraisalItem === input) this.refreshContextDetails();
      }
    } catch {
      this.showToast('材料状态已变化 · 熔炼未开始', 1800);
      this.renderStock();
      this.renderWorkshopRoom();
      return false;
    }
    this.activeDismantlingItemId = null;
    this.activeFurnaceJob = {
      type: 'smelt',
      recipeId: plan.recipe.id,
      inputIds: plan.inputs.map((item) => item.instanceId),
      outputId: plan.recipe.outputId,
      quantity: plan.recipe.quantity,
      startedDay: this.day,
      readyDay: this.day + 1,
    };
    this.furnaceBusy = true;
    this.renderStock();
    this.renderWorkshopRoom();
    this.showToast(`材料已装炉 · ${plan.inputs.map((item) => this.itemName(item)).join('、')}今晚熔炼`, 1800);
    this.saveGameState();
    this.updateState();
    return true;
  }

  startManufacturing(recipeId = MANUFACTURING_RECIPES[0].id) {
    if (this.activeManufacturingJob || this.furnaceBusy) return false;
    const plan = this.getManufacturingPlan(recipeId);
    if (!plan.ok) {
      this.showToast(`制造材料不足 · 还需要${ITEM_DEFINITIONS[plan.missing].name} × ${plan.required - plan.available}`, 1900);
      this.renderWorkshopRoom();
      return false;
    }
    try {
      for (const input of plan.inputs) {
        this.itemStore.transition(input, ITEM_STATE.DISASSEMBLED, {
          expectedState: ITEM_STATE.PLAYER_INVENTORY,
          owner: null,
        });
        if (this.appraisalItem === input) this.refreshContextDetails();
      }
    } catch {
      this.showToast('材料状态已变化 · 制造未开始', 1800);
      this.renderStock();
      this.renderWorkshopRoom();
      return false;
    }
    this.activeManufacturingJob = {
      recipeId: plan.recipe.id,
      outputId: plan.recipe.outputId,
      quantity: plan.recipe.quantity,
      actionPoints: plan.recipe.actionPoints,
      progressPoints: 0,
      startedDay: this.day,
    };
    this.renderStock();
    this.renderWorkshopRoom();
    this.showToast(`材料已投入 · ${ITEM_DEFINITIONS[plan.recipe.outputId].name}等待夜间制造`, 1900);
    this.saveGameState();
    this.updateState();
    return true;
  }

  startRepair(itemInstanceId = this.selectedRepairItemId) {
    const item = this.itemStore.find(itemInstanceId);
    const plan = this.getRepairPlan(item);
    if (!plan.ok) {
      const missing = plan.missing && ITEM_DEFINITIONS[plan.missing]?.name;
      this.showToast(missing ? `修理材料不足 · 还需要${missing} × ${plan.required - plan.available}` : '物品已不可修理', 1900);
      this.renderWorkshopRoom();
      return false;
    }
    try {
      for (const input of plan.inputs) {
        this.itemStore.transition(input, ITEM_STATE.DISASSEMBLED, {
          expectedState: ITEM_STATE.PLAYER_INVENTORY,
          owner: null,
        });
        if (this.appraisalItem === input) this.refreshContextDetails();
      }
      this.itemStore.transition(item, ITEM_STATE.REPAIRING, {
        expectedState: ITEM_STATE.PLAYER_INVENTORY,
        owner: ITEM_OWNER.PLAYER,
      });
    } catch {
      this.showToast('物品或材料状态已变化 · 修理未开始', 1900);
      this.renderStock();
      this.renderWorkshopRoom();
      return false;
    }
    const job = {
      id: `repair-${item.instanceId}`,
      itemInstanceId: item.instanceId,
      recipeId: plan.recipe.id,
      kind: 'player',
      startedDay: this.day,
    };
    this.repairJobs.push(job);
    this.selectedRepairItemId = null;
    this.renderStock();
    this.renderWorkshopRoom();
    this.showToast(`${this.itemName(item)}已进入修理工单 · 今晚安排 ${plan.recipe.actionPoints} 点行动`, 2000);
    this.saveGameState();
    this.updateState();
    return true;
  }

  completeOvernightManufacturing() {
    const job = this.activeManufacturingJob;
    if (!job || job.progressPoints < job.actionPoints) return '';
    for (let index = 0; index < job.quantity; index += 1) {
      this.itemStore.create(job.outputId, {
        state: ITEM_STATE.WORKSHOP_OUTPUT,
        owner: ITEM_OWNER.PLAYER,
        condition: 1,
        quality: 'good',
        acquiredAt: { day: this.day, source: 'manufacturing' },
      });
    }
    this.activeManufacturingJob = null;
    const stored = this.tryStorePendingOutputs();
    this.renderStock();
    if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
    return stored
      ? `${ITEM_DEFINITIONS[job.outputId].name}制造完成`
      : '制造完成 · 储物柜已满，成品暂存工坊';
  }

  completeOvernightSmelting() {
    const job = this.activeFurnaceJob;
    if (job?.type !== 'smelt' || this.day < job.readyDay) return '';
    const inputs = job.inputIds.map((id) => this.itemStore.find(id));
    if (inputs.some((item) => !item || item.state !== ITEM_STATE.DISMANTLING)) {
      this.furnaceBusy = false;
      this.activeFurnaceJob = null;
      this.showToast('熔炼输入状态异常 · 本批次未能完成', 2000);
      return '';
    }
    for (const input of inputs) {
      this.itemStore.transition(input, ITEM_STATE.DISASSEMBLED, {
        expectedState: ITEM_STATE.DISMANTLING,
        owner: null,
      });
    }
    for (let index = 0; index < job.quantity; index += 1) {
      this.itemStore.create(job.outputId, {
        state: ITEM_STATE.WORKSHOP_OUTPUT,
        owner: ITEM_OWNER.PLAYER,
        acquiredAt: { day: this.day, source: 'smelting' },
      });
    }
    this.furnaceBusy = false;
    this.activeFurnaceJob = null;
    const stored = this.tryStorePendingOutputs();
    this.renderStock();
    if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
    return stored
      ? `${ITEM_DEFINITIONS[job.outputId].name}熔炼完成`
      : '熔炼完成 · 储物柜已满，成品暂存工坊';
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
      if (this.appraisalItem === dismantledItem) this.refreshContextDetails();
      this.activeDismantlingItemId = null;
      const outputIds = rollDismantleOutputs(this.getDismantleOutputDefinition(dismantledItem));
      if (this.researchComplete && !dismantledItem.repairSeverity
        && outputIds.includes('salvagedGear') && !outputIds.includes('precisionSpring')) outputIds.push('precisionSpring');
      for (let index = 0; index < (dismantledItem.youkiLevel || 0); index += 1) outputIds.push('youkiCrystal');
      for (const id of outputIds) {
        this.itemStore.create(id, {
          state: ITEM_STATE.WORKSHOP_OUTPUT,
          owner: ITEM_OWNER.PLAYER,
          acquiredAt: { day: this.day, source: 'dismantling' },
        });
      }
      const kogasaAwakens = !this.kogasaUnlocked
        && Boolean(this.youkiUmbrellaItemId)
        && dismantledItem.instanceId === this.youkiUmbrellaItemId;
      if (kogasaAwakens) {
        this.kogasaUnlocked = true;
        this.youkiUmbrellaItemId = null;
      }
      const stored = this.tryStorePendingOutputs();
      if (this.activeRoom === 'workshop') this.renderWorkshopRoom();
      this.showToast(stored ? '回收完成 · 产物已归入储物柜' : '回收完成 · 储物柜无空位，产物暂存工坊', 2400);
      if (kogasaAwakens) this.showKogasaWelcomeEvent();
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

  drawConversation() {
    this.panel(388, 74, 490, 74, 0x10161a, 0.94);
    this.dialogueNameText = this.text(408, 85, '来客', 13, C.amber);
    this.dialogueText = this.text(408, 105, '门口传来脚步声，客人正走进店里……', 14, C.text, {
      wordWrap: { width: 450, useAdvancedWrap: true }, lineSpacing: 2,
    }).setMaxLines(2);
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
    const stateLabel = this.isSaleQuoted(item) ? '待成交' : ({
      [ITEM_STATE.CUSTOMER_HELD]: '来客带来',
      [ITEM_STATE.PENDING_PURCHASE]: '待收购',
      [ITEM_STATE.PLAYER_INVENTORY]: '库存',
      [ITEM_STATE.DISPLAY_CASE]: '陈列中',
      [ITEM_STATE.APPRAISING]: '鉴定中',
      [ITEM_STATE.RESEARCHING]: '研究中',
      [ITEM_STATE.DISMANTLING]: '拆解中',
      [ITEM_STATE.REPAIRING]: '修理中',
      [ITEM_STATE.WORKSHOP_OUTPUT]: '工坊待领取',
      [ITEM_STATE.PLANTED]: '种植中',
      [ITEM_STATE.SOLD]: '已出售',
      [ITEM_STATE.DISASSEMBLED]: '已消耗',
      [ITEM_STATE.RETURNED]: '已退还',
    }[item.state] || '状态未知');
    const lines = [
      `持有人：${item.owner === ITEM_OWNER.PLAYER ? '香霖堂' : this.currentGuest?.name || '来店顾客'} · ${stateLabel}`,
      item.repairSeverity
        ? `${definition.category} · 完整估值 ${definition.baseValue} 文`
        : definition.pricePending
        ? `${definition.category} · 估值待标定（原型价 ${definition.baseValue} 文）`
        : `${definition.category} · 估值 ${appraisal(item)} 文`,
      definition.description,
    ];
    if (item.owner === ITEM_OWNER.CUSTOMER && this.currentGuest?.role === 'seller') {
      const selectedQuote = item.instanceId === this.customerWatchItem?.instanceId
        && Number.isSafeInteger(this.currentTradePrice)
        ? this.currentTradePrice
        : this.getSellerAskPrice(item);
      lines.push(`本店收购价：${selectedQuote} 文/件`);
    } else if (item.owner === ITEM_OWNER.PLAYER && this.isSaleQuoted(item)) {
      lines.push(`本次实收：${this.currentTradePrice ?? 0} 文`);
    }
    if (item.repairSeverity) {
      lines.push(`破损程度：${REPAIR_SEVERITY_LABELS[item.repairSeverity] || '未知'}`);
      lines.push(`破损估值：${this.getDamagedValue(item)} 文 · 修好零售 ${this.getRetailPrice({ ...item, repairSeverity: null })} 文`);
    }
    if (item.youkiLevel > 0) lines.push(`附着妖力：${item.youkiLevel} 纹`);
    if (item.qualityMetrics) {
      const metrics = item.qualityMetrics;
      lines.push(`画符记录：贴合 ${metrics.traceAdherence}% · 完成 ${metrics.strokeCompletion}%`);
      lines.push(`顺序 ${metrics.strokeOrder}% · 连贯 ${metrics.continuity}%${metrics.templateProvisional ? ' · 临时符样' : ''}`);
      lines.push(`品质：${metrics.grade || '未评定'} · ${metrics.score ?? '—'} 分`);
    }
    if (item.appraisal?.status === 'appraised') {
      const notes = item.appraisal.notes?.length ? ` · ${item.appraisal.notes.join(' · ')}` : '';
      lines.push(`鉴定：${item.appraisal.authenticity === 'authentic' ? '真品' : '已鉴定'}${notes}`);
    }
    Object.assign(this.hoverDetail, { type: 'item', item, source, pointer, pinned });
    this.hoverDetail.title.setText(this.itemName(item));
    this.hoverDetail.body.setText(lines.join('\n'));
    this.hoverDetail.container.setVisible(true);
    this.positionHoverDetail(pointer);
  }

  showGuestHoverDetail(pointer, source, pinned = false) {
    const guest = this.currentGuest;
    if (!guest || !this.hoverDetail) return;
    const role = guest.role === 'story' ? '专属委托' : guest.role === 'seller' ? '出售物品' : guest.role === 'repair' ? '修理委托' : '购买商品';
    const lines = [`${guest.special ? '特别来访' : guest.species} · ${role}`];
    if (guest.role === 'story') {
      lines.push(guest.line);
    } else if (guest.role === 'repair') {
      const repairItem = this.itemStore.find(guest.repairItemId || this.repairCommission?.itemInstanceId);
      const repairItemName = repairItem ? this.itemName(repairItem) : guest.repairItemName || '委托物品';
      if (guest.repairStage === 'request') {
        const severity = repairItem?.repairSeverity
          ? REPAIR_SEVERITY_LABELS[repairItem.repairSeverity]
          : '待检查';
        lines.push(`${guest.name}委托：${repairItemName} · ${severity}破损 · 仅委托修理`);
      } else {
        lines.push(`${guest.name}委托：${repairItemName}修理`);
      }
      lines.push('轻微修理消耗1点夜间行动；不需要修理材料。');
    } else if (guest.role === 'seller') {
      const currentItem = this.customerWatchItem;
      lines.push(`带来 ${this.sellerOfferItems.length} 件商品${currentItem
        ? ` · 单件收购价：${this.itemName(currentItem)} ${this.currentTradePrice ?? this.getSellerAskPrice(currentItem)} 文`
        : ''}`);
    } else {
      lines.push(`兴趣：${guest.interests.join('、')}`);
      if (guest.preferredPurchaseItemId) {
        lines.push(`指定商品：${this.itemName(guest.preferredPurchaseItemId)} · 售价 +${Math.round((guest.preferredPurchaseBonusRate || 0.3) * 100)}%`);
      }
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
          if (this.currentGuest.tutorialId === 'day-one-marisa-materials') {
            this.counterPrompt.setText('魔理沙带来自然素材 · 稻种 ×1 · 鲜花种子 ×3').setVisible(true);
            this.actionHint.setText('单件按基准价值收购，或整批收购享受折扣。');
          } else if (this.currentGuest.tutorialId === 'day-three-youki-extraction') {
            this.counterPrompt.setText('人间之里小贩带来一件随机日用品').setVisible(true);
            this.actionHint.setText('小贩按普通货价出售；紫色纹路表示附着妖力，收购后可在工坊提取。');
          } else if (this.currentGuest.eventType === 'kogasa-umbrella') {
            this.counterPrompt.setText('村民带来一把古怪的旧油纸伞').setVisible(true);
            this.actionHint.setText('村民看不出伞上的妖力；紫色纹路可见，按普通货价收购后送入工坊拆解。');
          } else {
            this.counterPrompt.setText('客人把带来的商品都摆在柜台上 · 可逐件收购或整批收购').setVisible(true);
            this.actionHint.setText('单件按基准价值收购，整批收购享受折扣。');
          }
        } else if (this.currentGuest.role === 'story') {
          this.counterPrompt.setText(this.currentGuest.interests[0] + ' · 专属委托').setVisible(true);
          this.actionHint.setText(this.currentGuest.eventType === 'garlic-gift' ? '免费领取蒜种 ×2' : this.story.endless ? '交还后按当日预算结算' : '两晚各2行动点 · 最迟第23日交还');
        } else if (this.currentGuest.role === 'repair') {
          const repairItem = this.itemStore.find(this.currentGuest.repairItemId
            || this.repairCommission?.itemInstanceId);
          const repairItemName = repairItem ? this.itemName(repairItem)
            : this.currentGuest.repairItemName || '委托物品';
          if (this.currentGuest.repairStage === 'request') {
            this.renderSellerOfferCards();
            this.counterPrompt.setText(`${this.currentGuest.name}委托修理${repairItemName} · 此物不可买断`).setVisible(true);
            this.actionHint.setText(`悬停${repairItemName}查看破损程度，再选择接下修理委托或拒绝。`);
          } else if (this.currentGuest.repairStage === 'return') {
            this.hideSellerOfferCards();
            this.counterPrompt.setText(`${repairItemName}已修好 · ${this.currentGuest.name}来取回`).setVisible(true);
            this.actionHint.setText(`交还${repairItemName}后收取 ${repairPayment(this.repairCommission)} 文。`);
          } else {
            this.hideSellerOfferCards();
            this.counterPrompt.setText(`${this.currentGuest.name}的${repairItemName}仍待修理`).setVisible(true);
            this.actionHint.setText(`修理委托保留中；修好${repairItemName}后，${this.currentGuest.name}会再来取回。`);
          }
        } else if (this.currentGuest.eventType === 'meiling-food-purchase') {
          this.hideSellerOfferCards();
          this.counterPrompt.setText('红美铃来采购食品').setVisible(true);
          this.actionHint.setText('把库存中的食物放上柜台；红美铃会谈起红魔馆与红雾的近况。');
        } else if (this.currentGuest.eventType === 'reimu-talisman-request') {
          this.hideSellerOfferCards();
          this.counterPrompt.setText('博丽灵梦来收购灵札').setVisible(true);
          this.actionHint.setText('拖入一张灵札，另两张优先选低价品，三张一起报价。');
        } else if (this.currentGuest.preferredPurchaseItemId) {
          this.hideSellerOfferCards();
          const preferredName = this.itemName(this.currentGuest.preferredPurchaseItemId);
          this.counterPrompt.setText(`特别指定：${preferredName} · 售价 +30%`).setVisible(true);
          this.actionHint.setText(`把${preferredName}放上柜台并确认出售；此件成交收益提高 30%。`);
        } else {
          this.hideSellerOfferCards();
          this.counterPrompt.setText(`来客想买：${this.currentGuest.interests.join('、')}`).setVisible(true);
          this.actionHint.setText('从储物柜拖一件符合兴趣的商品到交易柜台。');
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
    if (this.currentGuest.npcId==='N026' && this.currentGuest.role==='buyer') {
      const guest = this.currentGuest;
      const priority = ['alarmClock','camera'].find(id=>this.stock.some(item=>
        item.definitionId===id && !item.repairSeverity));
      if (priority) guest.demand = {[priority]:1};
      else { delete guest.demand.alarmClock; delete guest.demand.camera; }
      guest.interests = Object.keys(guest.demand).map(id=>ITEM_DEFINITIONS[id].name);
    }
    this.visitorsServed += 1;
    if (this.currentGuest.role === 'seller') {
      this.currentGuest.offerItemIds = this.currentGuest.fixedOfferItemIds
        ? [...this.currentGuest.fixedOfferItemIds]
        : createSellerManifest(this.currentGuest);
      this.currentGuest.offerItemIds.push(...(this.currentGuest.bonusOfferItemIds || []));
      this.currentGuest.offerCursor = 0;
      this.currentGuest.offerItemId = this.currentGuest.offerItemIds[0] || null;
      this.sellerOfferItems = this.currentGuest.offerItemIds.map((id) => this.createSellerOfferItem(id, {
        fixed: ['day-one-marisa-materials', 'day-three-youki-extraction', 'day-six-kogasa-unlock']
          .includes(this.currentGuest.tutorialId),
        forcedYoukiLevel: this.currentGuest.tutorialYoukiItemId === id ? this.currentGuest.tutorialYoukiLevel : 0,
      }));
      this.customerWatchItem = this.sellerOfferItems[0] || null;
      this.setAppraisalItem(this.customerWatchItem);
    } else if (this.currentGuest.role === 'repair') {
      this.currentGuest.offerItemIds = [];
      this.currentGuest.offerCursor = 0;
      this.sellerOfferItems = [];
      if (this.currentGuest.repairStage === 'request') {
        const clock = this.itemStore.create('alarmClock', {
          state: ITEM_STATE.CUSTOMER_HELD,
          owner: ITEM_OWNER.CUSTOMER,
          condition: 0.75,
          repairSeverity: 'light',
          youkiLevel: 0,
          acquiredAt: null,
        });
        this.currentGuest.repairItemId = clock.instanceId;
        this.currentGuest.repairItemName = this.itemName(clock);
        this.customerWatchItem = clock;
        this.setAppraisalItem(clock);
      } else {
        this.customerWatchItem = this.repairCommission
          ? this.itemStore.find(this.repairCommission.itemInstanceId)
          : null;
        this.setAppraisalItem(this.customerWatchItem);
      }
    } else {
      this.currentGuest.offerItemIds = [];
      this.setAppraisalItem(null);
    }
    this.renderStock();
    this.startCustomerArrival();
  }

  createSellerOfferItem(itemId, { fixed = false, forcedYoukiLevel = 0 } = {}) {
    if (!itemId) return null;
    const definition = ITEM_DEFINITIONS[itemId];
    const hasYouki = forcedYoukiLevel > 0 || (!fixed && Boolean(definition?.canHoldYouki) && Math.random() < 0.1);
    let repairSeverity = null;
    if (!fixed && definition?.canRepair) {
      const roll = Math.random();
      repairSeverity = roll < 0.5 ? 'light' : roll < 0.8 ? 'medium' : 'severe';
    }
    const repairRecipe = repairSeverity ? this.getRepairRecipe(itemId, repairSeverity) : null;
    return this.itemStore.create(itemId, {
      state: ITEM_STATE.CUSTOMER_HELD,
      owner: ITEM_OWNER.CUSTOMER,
      condition: fixed ? 1 : repairRecipe?.condition ?? 0.45 + Math.random() * 0.5,
      ...(repairSeverity ? { repairSeverity } : {}),
      youkiLevel: forcedYoukiLevel || (hasYouki ? (Math.random() < 0.7 ? 1 : Math.random() < 5/6 ? 2 : 3) : 0),
      acquiredAt: null,
    });
  }

  beginBusinessDay() {
    this.visitorQueue = [];
    this.visitorsToday = 0;
    this.visitorsServed = 0;
    this.currentGuest = null;
    this.currentTradePrice = null;
    this.customerState = 'away';
    this.phase = 'prep';
    this.applyDailyWeatherEffects();
    this.renderDayPrep();
    this.updateState();
  }

  applyDailyWeatherEffects() {
    this.dailyWeatherOutcome = null;
    const weather = getWeatherForDay(this.day, getCampaignState(this.day, this.story?.endless).redMistStarted, this.weatherSeed);
    if (weather.id !== 'rainy' || this.lastRainwateredDay === this.day) return;
    this.lastRainwateredDay = this.day;
    this.dailyWeatherOutcome = this.waterGarden({ automatic: true });
  }

  openShop() {
    if (this.phase !== 'prep') return;
    this.visitorQueue = createDailyVisitors({
      day: this.day,
      popularity: this.popularity,
      signboardNotices: normalizeSignboardNotices(this.signboardNotices).filter(Boolean),
      repairCommission: this.repairCommission,
      inkSeedObtained: this.inkSeedObtained,
      youkiUmbrellaPurchased: this.youkiUmbrellaPurchased,
      story: this.story,
      talismanDelivered: this.talismanDelivered,
    });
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
    const furnace = {none: '未接', accepted: '待拆修', working: '待组装', ready: '待交还', delivered: '已交还'};
    this.dialogueText.setAlpha(1).setText(this.story.endless ? '红雾散去，香霖堂照常营业。' :
      this.day < 8 ? '先整理储物柜。开门后，来客会按今日客流队列进店交易。' :
      `第${this.day}日 · 第24日打烊结算  灵札${this.talismanDelivered ? '已交付' : '未交付'} · 八卦炉${furnace[this.story.furnace]} · 大蒜 ${this.story.garlic}/5`);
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
    this.dialogueText.setAlpha(1).setText('店铺暂时安静下来。今晚有 2 点行动额度，可以安排照料田地、修理或制造。');
    this.actionHint.setText('今晚有 2 点行动额度，可分配给田地照料、修理或跨夜制造。');
    this.renderVisitorHeader();
    this.updateDayButton();
    this.updateState();
    if (this.day >= CAMPAIGN_RULES.totalDays && !this.story.endless) this.showStoryEnding();
  }

  showStoryEnding() {
    if (this.endingLayer) return;
    this.story.ending ??= resolveEnding(this.talismanDelivered, this.story.furnace);
    this.saveGameState();
    const ending = this.story.ending;
    const failed = ending === 'failure';
    const layer = this.endingLayer = this.add.container(0, 0).setDepth(2000);
    const label = (y, text, size, color) => this.add.text(W / 2, y, text,
      {fontFamily: FONT, fontSize: size + 'px', color, align: 'center'}).setOrigin(0.5);
    const titles = {A: '灵札破雾', B: '炉火照夜', C: '巫女与魔法使', failure: '红雾失控'};
    const lines = {A: '灵梦带着三张灵札飞向红魔馆。天亮时，雾散了。',
      B: '八卦炉再次亮起。魔理沙划破红雾，带回了晴空。',
      C: '灵札开路，炉火紧随。两人归来时，店前已洒满晨光。',
      failure: '灵札与八卦炉都没能及时送出。店外的红雾吞没了道路。'};
    const button = label(488, failed ? '返回标题' : '继续经营', 23, '#18232a')
      .setBackgroundColor('#dec89a').setPadding(30, 12).setInteractive({useHandCursor: true});
    layer.add([this.add.rectangle(W/2, H/2, W, H, 0x090e16, .91).setInteractive(),
      this.panelSkin(W/2, H/2, 780, 400, 1, 1, true),
      label(232, '第24日 · ' + (failed ? '未能解决异变' : '结局 ' + ending), 19, '#dfc698'),
      label(292, titles[ending], 34, '#f4e4bc'), label(362, lines[ending], 20, '#eee5d3'),
      label(417, `持有 ${this.tradeService.balance} 文   ·   人气 ${this.popularity}   ·   大蒜 ${this.story.garlic}/5`, 18, '#b9daca'), button]);
    button.once('pointerup', () => failed ? this.scene.start('title') : this.continueEndless());
  }

  continueEndless() {
    if (!this.endingLayer || this.story.ending === 'failure' || this.story.endless) return;
    this.endingLayer.destroy(true);
    this.endingLayer = null;
    this.story.endless = true;
    this.renderVisitorHeader();
    this.saveGameState();
    this.openNightActions();
  }

  renderVisitorHeader() {
    const campaign = getCampaignState(this.day, this.story?.endless);
    this.dayText?.setText(this.story.endless ? `无限 · 第${this.day}日` : `第${campaign.week}周 第${campaign.dayOfWeek}天`);
    this.visitorText?.setText(this.phase === 'prep' ? '准备营业' : `来客 ${Math.min(this.visitorsServed, this.visitorsToday)} / ${this.visitorsToday}`);
    this.popularityText?.setText(`人气 ${this.popularity}`);
    this.redMistStarted = campaign.redMistStarted;
    this.updateEnvironment();
  }

  updateEnvironment() {
    if (!this.shopBackground || !this.shopDimmer || !this.weatherText || !this.timeOfDayText) return;

    const campaign = getCampaignState(this.day, this.story?.endless);
    this.redMistStarted = campaign.redMistStarted;
    const weather = getWeatherForDay(this.day, campaign.redMistStarted, this.weatherSeed);
    const timeOfDay = getTimeOfDay({
      day: this.day,
      startingDay: ECONOMY.startingDay,
      phase: this.phase,
      visitorsServed: this.visitorsServed,
      visitorsToday: this.visitorsToday,
      hasCurrentGuest: Boolean(this.currentGuest),
      nightActionOpen: Boolean(this.nightLayer),
    });
    const backgroundKey = weather.id === 'red-mist'
      ? `weather-red-mist-${timeOfDay.id}`
      : timeOfDay.id.includes('night')
        ? 'weather-clear-night'
        : `weather-${weather.id}-day`;

    if (this.shopBackground.texture.key !== backgroundKey) {
      if (!this.environmentInitialized) {
        this.shopBackground.setTexture(backgroundKey).setAlpha(1);
      } else {
        if (this.backgroundTransition) {
          this.backgroundTransition.stop();
          this.backgroundTransition = null;
          this.backgroundOutgoing?.destroy();
          this.backgroundOutgoing = null;
          this.shopBackground.setAlpha(1);
        }
        const outgoing = this.shopBackground;
        this.shopBackground = this.add.image(W / 2, H / 2 + SHOP_BACKGROUND_OFFSET_Y, backgroundKey)
          .setDisplaySize(W * SHOP_BACKGROUND_ZOOM, H * SHOP_BACKGROUND_ZOOM)
          .setDepth(0)
          .setAlpha(0);
        this.backgroundOutgoing = outgoing;
        this.backgroundTransition = this.tweens.add({
          targets: this.shopBackground,
          alpha: 1,
          duration: 520,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            if (this.backgroundOutgoing === outgoing) {
              outgoing.destroy();
              this.backgroundOutgoing = null;
              this.backgroundTransition = null;
            }
          },
        });
      }
    }
    this.environmentInitialized = true;

    const lighting = weather.id === 'red-mist'
      ? { color: 0x06090c, alpha: 0.12 }
      : WEATHER_LIGHTING[timeOfDay.id.includes('night') ? 'clear' : weather.id][timeOfDay.id];
    const weatherColor = {
      clear: '#e2b86f',
      cloudy: '#b7a58e',
      rainy: '#91b6c2',
      'red-mist': '#c98270',
    }[weather.id];
    this.shopDimmer.setFillStyle(lighting.color, lighting.alpha);
    this.weatherText.setText(`天候 ${weather.label}`)
      .setColor(weatherColor);
    this.timeOfDayText.setText(`时刻 ${timeOfDay.label}`)
      .setColor(timeOfDay.id.includes('night') ? '#a5cbb6' : '#d7caa8');
    this.currentWeather = weather;
    this.currentTimeOfDay = timeOfDay;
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
    if (this.hoverDetail?.type === 'guest') this.refreshHoverDetail();
  }

  refreshTradeQuoteDisplay(item) {
    if (!item || !this.currentGuest) return;
    const definition = this.itemDefinition(item);
    const sellingToShop = this.currentGuest.role === 'seller';
    const terms = sellingToShop ? null : this.getSaleTerms(item);
    this.estimateLabel?.setText(sellingToShop ? '参考价值' : '原售价');
    this.offerLabel?.setText(sellingToShop ? '收购报价' : '实收');
    this.estimateText?.setText(`${terms?.listed ?? this.getDamagedValue(item)} 文`).setColor('#e2b86f');
    this.offerText?.setText(`${(this.currentTradePrice ?? 0).toLocaleString('zh-CN')} 文`).setColor('#e2b86f');
    const bulkPlan = sellingToShop ? this.getBulkPurchasePlan() : null;
    this.bulkQuoteText?.setText(bulkPlan?.ok
      ? `整批 ${bulkPlan.offers.length} 件 · 优惠 ${bulkPlan.discount}% · ${bulkPlan.totalPrice} 文`
      : bulkPlan?.reason === 'inventory-full' ? '整批收购需要更多储物空间' : '');
    this.counterPrompt?.setVisible(false);
    this.setAppraisalItem(item);
    if (sellingToShop) {
      this.dialogueText?.setText(`${this.currentGuest.name}：${definition.name}按 ${this.currentTradePrice} 文收购，可以吗？`);
      this.actionHint?.setText(item.repairSeverity
        ? `按${REPAIR_SEVERITY_LABELS[item.repairSeverity]}破损估值收购；整批收购另有优惠。`
        : '单件按基准价值收购；整批收购按总价优惠。');
    } else {
      if (terms.difference > 0) {
        this.dialogueText?.setText(terms.price ? `${this.currentGuest.name}：我只剩 ${terms.price} 文了。这个价能卖给我吗？`
          : `${this.currentGuest.name}：我身上没钱了。你愿意把${definition.name}送给我吗？`);
        this.offerText?.setColor('#ffac87');
        this.actionHint?.setText(`${terms.delivery ? [item,...this.batchCompanions(item)].map(i=>i.qualityMetrics?.grade || i.quality).join('、') : terms.label} · 原价 ${terms.listed} 文，实收 ${terms.price} 文，少收 ${terms.difference} 文。可撤回。`);
        return;
      }
      if (terms.delivery) {
        this.dialogueText?.setText(`博丽灵梦：三张灵札一共 ${terms.price} 文，成交吗？`);
        this.actionHint?.setText(`确认后一次交付三张，实收 ${terms.price} 文。可撤回。`);
        return;
      }
      const preferred = this.currentGuest.preferredPurchaseItemId === item.definitionId;
      this.dialogueText?.setText(preferred
        ? `${this.currentGuest.name}：正是我指定的${definition.name}，这件愿意多付三成，${this.currentTradePrice} 文。`
        : `${this.currentGuest.name}：我想买${definition.name}，这件标价 ${this.currentTradePrice} 文。`);
      this.actionHint?.setText(preferred
        ? `指定商品售价提高 30% · 顾客剩余预算 ${this.currentGuest.remainingBudget ?? this.currentGuest.budget} 文。`
        : `顾客剩余预算 ${this.currentGuest.remainingBudget ?? this.currentGuest.budget} 文 · 按物品当前估值加价 20%。`);
    }
  }

  departCustomer() {
    if (!this.currentGuest || this.customerState === 'departing' || this.customerState === 'away') return;
    if (this.currentGuest.role === 'repair' && this.currentGuest.repairStage === 'request') {
      const offeredClock = this.itemStore.find(this.currentGuest.repairItemId);
      if (offeredClock?.state === ITEM_STATE.CUSTOMER_HELD) {
        this.itemStore.transition(offeredClock, ITEM_STATE.RETURNED, {
          expectedState: ITEM_STATE.CUSTOMER_HELD,
          owner: null,
        });
      }
    }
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
      if (this.appraisalItem?.state === ITEM_STATE.RETURNED) this.refreshContextDetails();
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
    this.sellerOfferPagerControls = [];
    this.sellerOfferPage = 0;
    this.sellerOfferPageSignature = null;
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
    for (const control of this.sellerOfferPagerControls || []) control.destroy();
    this.sellerOfferPagerControls = [];
    this.customerWatch = null;
    const repairInspectionOnly = this.currentGuest?.role === 'repair' && this.phase === 'presented';
    const sourceItems = repairInspectionOnly ? [this.customerWatchItem].filter(Boolean) : this.sellerOfferItems;
    const outstanding = sourceItems.filter((item) => item.owner === ITEM_OWNER.CUSTOMER
      && [ITEM_STATE.CUSTOMER_HELD, ITEM_STATE.PENDING_PURCHASE].includes(item.state));
    const preparedItem = this.phase === 'prepared' ? this.customerWatchItem : null;
    const trayItems = outstanding.filter((item) => item !== preparedItem);
    const groupedTrayItems = new Map();
    for (const item of trayItems) {
      const groupKey = `${item.definitionId}:${item.repairSeverity || 'normal'}`;
      if (!groupedTrayItems.has(groupKey)) groupedTrayItems.set(groupKey, []);
      groupedTrayItems.get(groupKey).push(item);
    }
    const trayGroups = [...groupedTrayItems.values()];
    const offerSignature = outstanding.map((item) => item.instanceId).join('|');
    if (offerSignature !== this.sellerOfferPageSignature) {
      this.sellerOfferPage = 0;
      this.sellerOfferPageSignature = offerSignature;
    }
    const { x: counterX, y: counterY, width: counterWidth, pageSize, cardWidth, cardHeight, gap: cardGap }
      = SELLER_OFFER_COUNTER;
    const pageCount = Math.max(1, Math.ceil(trayGroups.length / pageSize));
    this.sellerOfferPage = Phaser.Math.Clamp(this.sellerOfferPage || 0, 0, pageCount - 1);
    const pageStart = this.sellerOfferPage * pageSize;
    const visibleTrayGroups = trayGroups.slice(pageStart, pageStart + pageSize);
    const visibleRowWidth = visibleTrayGroups.length * cardWidth
      + Math.max(0, visibleTrayGroups.length - 1) * cardGap;
    const rowStartX = counterX + Math.floor((counterWidth - visibleRowWidth) / 2);
    const cardEntries = visibleTrayGroups.map((items, index) => ({
      item: items[0],
      quantity: items.length,
      isPrepared: false,
      x: rowStartX + index * (cardWidth + cardGap),
      y: counterY,
    }));
    if (preparedItem) cardEntries.push({ item: preparedItem, quantity: 1, isPrepared: true, x: 990, y: 516 });

    if (pageCount > 1) {
      const addPagerButton = (x, label, enabled, pageDelta) => {
        const button = this.add.container(x, counterY + Math.floor((cardHeight - 34) / 2));
        const background = this.add.graphics();
        background.fillStyle(enabled ? 0x30211c : 0x211a16, 0.98)
          .fillRoundedRect(0, 0, 24, 34, 3);
        background.lineStyle(1, enabled ? C.amber : C.line, enabled ? 0.96 : 0.5)
          .strokeRoundedRect(0.5, 0.5, 23, 33, 3);
        const arrow = this.add.text(12, 4, label, {
          fontFamily: FONT, fontSize: '20px', fontStyle: 'bold',
          color: enabled ? '#e8e0cd' : '#756657',
        }).setOrigin(0.5, 0);
        button.add([background, arrow]);
        if (enabled) {
          const hitZone = this.add.zone(0, 0, 24, 34).setOrigin(0)
            .setInteractive({ useHandCursor: true });
          hitZone.on('pointerdown', () => {
            this.sellerOfferPage += pageDelta;
            this.renderSellerOfferCards();
          });
          button.add(hitZone);
        }
        this.sellerOfferLayer.add(button);
        this.sellerOfferPagerControls.push(button);
      };

      addPagerButton(counterX, '‹', this.sellerOfferPage > 0, -1);
      addPagerButton(counterX + counterWidth - 24, '›', this.sellerOfferPage < pageCount - 1, 1);
      const firstVisible = pageStart + 1;
      const lastVisible = Math.min(pageStart + visibleTrayGroups.length, trayGroups.length);
      const pageLabel = this.add.text(counterX + counterWidth / 2, counterY - 18,
        `${firstVisible}–${lastVisible} / ${trayGroups.length} 类`, {
          fontFamily: FONT, fontSize: '10px', color: '#b7a58e',
        }).setOrigin(0.5, 0);
      this.sellerOfferLayer.add(pageLabel);
      this.sellerOfferPagerControls.push(pageLabel);
    }

    for (const { item, quantity, isPrepared, x, y } of cardEntries) {
      const definition = this.itemDefinition(item);
      const aura = item.youkiLevel > 0;
      const iconX = 21;
      const textX = 42;
      const visibleCardWidth = cardWidth;
      const card = this.add.container(x, y);
      const g = this.add.graphics();
      g.fillStyle(0x30211c, 0.96).fillRoundedRect(0, 0, visibleCardWidth, cardHeight, 4);
      g.lineStyle(2, aura ? 0xb879d8 : 0xb28a4c, 1).strokeRoundedRect(1, 1, visibleCardWidth - 2, cardHeight - 2, 4);
      card.add(g);
      if (definition.sprite && this.textures.exists(definition.sprite.atlas)) {
        this.addItemArtwork(card, definition, iconX, 28, 32, 0);
      } else {
        const icon = this.add.graphics();
        this.drawInventoryIcon(icon, definition.icon, 0, 0);
        icon.setPosition(iconX, 28).setScale(0.42);
        card.add(icon);
      }
      card.add(this.add.text(textX, 8, definition.name, {
        fontFamily: FONT, fontSize: definition.name.length > 4 ? '9px' : '10px',
        color: '#e8e0cd', fontStyle: 'bold',
        wordWrap: { width: visibleCardWidth - textX - 6, useAdvancedWrap: true },
      }).setMaxLines(2));
      if (item.youkiLevel > 0 && !repairInspectionOnly) {
        const auraMarks = this.add.graphics();
        auraMarks.lineStyle(2, 0xb879d8, 0.96);
        for (let trace = 0; trace < item.youkiLevel; trace += 1) {
          auraMarks.lineBetween(iconX - 10 + trace * 5, 39, iconX + 2 + trace * 5, 17);
        }
        card.add(auraMarks);
      }
      card.add(this.add.text(textX, cardHeight - 18, `× ${quantity}`, {
        fontFamily: FONT, fontSize: '10px', color: '#b8d19b',
      }));
      card.setSize(visibleCardWidth, cardHeight).setData('sellerOfferCard', true)
        .setData('sellerOfferItem', item)
        .setData('sellerOfferQuantity', quantity)
        .setData('itemInstanceId', item.instanceId)
        .setData('origin', { x, y });
      card.setInteractive(this.containerHitArea(visibleCardWidth, cardHeight), Phaser.Geom.Rectangle.Contains);
      card.on('pointerover', (pointer) => this.showItemHoverDetail(item, pointer, card));
      card.on('pointermove', (pointer) => this.moveHoverDetail(pointer, card));
      card.on('pointerdown', (pointer) => {
        if (pointer.wasTouch) this.showItemHoverDetail(item, pointer, card, true);
      });
      card.on('pointerout', () => {
        if (!this.hoverDetail?.pinned) this.hideHoverDetail(card);
      });
      if (!isPrepared && this.phase === 'presented') {
        if (!repairInspectionOnly) this.input.setDraggable(card);
      } else if (!isPrepared) card.disableInteractive();
      this.sellerOfferLayer.add(card);
      this.sellerOfferCards.push(card);
      if (isPrepared) this.customerWatch = card;
      else if (!this.customerWatch) this.customerWatch = card;
    }
    this.sellerOfferLayer.setVisible(outstanding.length > 0);
    this.customerWatchItem = preparedItem || this.customerWatch?.getData('sellerOfferItem') || null;
    if (this.phase === 'presented' && this.customerWatchItem) this.setAppraisalItem(this.customerWatchItem);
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
      if (this.isSaleQuoted(item)) continue;
      const stack = this.stock.filter(i=>!this.isSaleQuoted(i) && canStack(item,i) && i.column===item.column && i.row===item.row);
      if (stack.length && stack[0]!==item) continue;
      const card = this.createItemCard(item, STOCK_GRID, 'stock');
      if (stack.length>1) card.add(this.add.text(2,2,'×'+stack.length,{fontSize:'12px',backgroundColor:'#30211c'}));
      this.stockCards.push(card);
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
    const cells = new Set();
    for (const item of items) for (const [x,y] of this.getFootprint(item).cells) {
      cells.add([item.column+x,item.row+y].join(','));
    }
    return cells.size;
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
      if (canStack(item,other) && other.column===column && other.row===row) continue;
      const otherShape = this.getFootprint(other);
      for (const [x, y] of otherShape.cells) occupied.add(`${other.column + x},${other.row + y}`);
    }
    return footprint.cells.every(([x, y]) => !occupied.has(`${column + x},${row + y}`));
  }

  findFreePlacement(items, item, grid) {
    const stack = items.find(other=>canStack(item,other) && other!==item);
    if (stack && this.canPlaceItem(items,item,stack.column,stack.row,grid)) return {column:stack.column,row:stack.row};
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
    const iconX = width / 2;
    const iconY = height / 2;
    this.addItemArtwork(card, definition, iconX, iconY, {
      width: width * 0.94,
      height: height * 0.94,
      rotation: (item.rotation || 0) * (Math.PI / 2),
      flipX: Boolean(item.flipped),
    }, 15);
    if (item.definitionId==='inkIngot') {
      card.add(this.add.text(width-2,height-1,`${item.inkUses}/3`,{
        fontSize:'12px',color:'#fff2d6',backgroundColor:'#231b32',
      }).setOrigin(1,1));
    }
    if (item.youkiLevel > 0) {
      const aura = this.add.graphics();
      for (const [column, row] of footprint.cells) {
        const x = column * step.x;
        const y = row * step.y;
        aura.lineStyle(1.8, 0xb879d8, 0.98);
        for (let trace = 0; trace < item.youkiLevel; trace += 1) {
          aura.lineBetween(x + 4 + trace * 5, y + grid.cellHeight - 5, x + 13 + trace * 5, y + 5);
        }
      }
      card.add(aura);
    }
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
    const occupied = new Set(footprint.cells.map(([column, row]) => `${column},${row}`));
    overlay.fillStyle(0xf0d79b, dragging ? 0.24 : 0.12);
    for (const [column, row] of footprint.cells) {
      const x = column * step.x;
      const y = row * step.y;
      overlay.fillRect(x + 1, y + 1, grid.cellWidth - 2, grid.cellHeight - 2);
    }
    overlay.lineStyle(dragging ? 2 : 1, dragging ? 0xffe8b7 : 0xe0c184, dragging ? 1 : 0.82);
    for (const [column, row] of footprint.cells) {
      const left = column * step.x + 1.5;
      const top = row * step.y + 1.5;
      const right = column * step.x + grid.cellWidth - 1.5;
      const bottom = row * step.y + grid.cellHeight - 1.5;
      if (!occupied.has(`${column},${row - 1}`)) overlay.lineBetween(left, top, right, top);
      if (!occupied.has(`${column + 1},${row}`)) overlay.lineBetween(right, top, right, bottom);
      if (!occupied.has(`${column},${row + 1}`)) overlay.lineBetween(left, bottom, right, bottom);
      if (!occupied.has(`${column - 1},${row}`)) overlay.lineBetween(left, top, left, bottom);
    }
    card.addAt(overlay, 0);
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
      if (item.instanceId === this.youkiUmbrellaItemId && !this.kogasaUnlocked) {
        this.restoreItemToOrigin(data);
        this.showToast('这把妖伞关系到工坊里的异变 · 先完成提取再决定如何处理', 1900);
        return;
      }
      const definition = this.itemDefinition(item);
      if (!accepts(this.currentGuest,item)) {
        this.restoreItemToOrigin(data);
        this.showToast(`${this.currentGuest.name}本次不再需要${definition.name}`, 1800);
        return;
      }
      if (this.currentGuest.eventType === 'reimu-talisman-request' && this.batchCompanions(item).length !== 2) {
        this.restoreItemToOrigin(data);
        this.showToast('灵梦需要一次交齐三张灵札',1800);
        return;
      }
      const price = this.getVisitorSalePrice(item);
      const reservation = this.tradeService.quoteSale(item, price);
      if (!reservation.ok) {
        this.restoreItemToOrigin(data);
        this.showToast('物品状态已变化 · 无法准备出售', 1700);
        return;
      }
      this.activeSaleItem = reservation.item;
      this.currentTradePrice = price;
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
      this.showToast('自有商品已放上交易柜台 · 尚未成交', 2100);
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
    this.text(988, 478, '交易柜台', 17, C.paper, { fontStyle: 'bold' });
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
      { id: 'buy', label: '单件收购', accent: C.amber },
      { id: 'buyLot', label: '整批收购', accent: C.amber },
      { id: 'decline', label: '婉拒', accent: C.red },
    ];
    const x0 = 988;
    const y = 595;
    const width = 78;
    const gap = 8;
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

    this.actionHint = this.text(988, 652, '拖入客人物品后查看单件报价或整批优惠。', 11, C.muted, {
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
      case 'garlic':
        g.fillStyle(0xc5ac86).fillTriangle(cx - 10, cy, cx + 9, cy, cx + 4, cy - 25);
        for (const x of [-12, 12, 0]) {
          g.fillStyle(x ? 0xddd0c2 : 0xfff1d9).fillEllipse(cx + x, cy + 6, 20, 32);
          g.lineStyle(2, 0xa28476).strokeEllipse(cx + x, cy + 6, 20, 32);
        }
        break;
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
      case 'paper':
        g.fillStyle(0xdbcda9, 1).fillPoints([
          { x: cx - 18, y: cy - 24 }, { x: cx + 13, y: cy - 24 },
          { x: cx + 20, y: cy - 17 }, { x: cx + 20, y: cy + 24 }, { x: cx - 18, y: cy + 24 },
        ], true);
        g.lineStyle(2, 0x8a7554, 0.9).lineBetween(cx - 10, cy - 7, cx + 10, cy - 7)
          .lineBetween(cx - 10, cy + 1, cx + 10, cy + 1).lineBetween(cx - 10, cy + 9, cx + 6, cy + 9);
        break;
      case 'inkIngot':
        g.fillStyle(0x55435f, 1).fillPoints([
          { x: cx - 23, y: cy - 12 }, { x: cx - 13, y: cy - 22 }, { x: cx + 17, y: cy - 19 },
          { x: cx + 24, y: cy + 11 }, { x: cx + 12, y: cy + 20 }, { x: cx - 19, y: cy + 16 },
        ], true);
        g.lineStyle(2, 0xb590d2, 1).lineBetween(cx - 12, cy - 8, cx + 13, cy - 8)
          .lineBetween(cx - 8, cy + 1, cx + 15, cy + 1);
        break;
      case 'ironIngot':
        g.fillStyle(0x737b7b, 1).fillPoints([
          { x: cx - 24, y: cy - 10 }, { x: cx - 12, y: cy - 21 }, { x: cx + 17, y: cy - 18 },
          { x: cx + 24, y: cy + 9 }, { x: cx + 12, y: cy + 19 }, { x: cx - 19, y: cy + 15 },
        ], true);
        g.lineStyle(2, 0xb8c0bb, 1).lineBetween(cx - 12, cy - 8, cx + 13, cy - 8)
          .lineBetween(cx - 8, cy + 1, cx + 15, cy + 1);
        break;
      case 'copperIngot':
        g.fillStyle(0x9d5e3d, 1).fillPoints([
          { x: cx - 24, y: cy - 10 }, { x: cx - 12, y: cy - 21 }, { x: cx + 17, y: cy - 18 },
          { x: cx + 24, y: cy + 9 }, { x: cx + 12, y: cy + 19 }, { x: cx - 19, y: cy + 15 },
        ], true);
        g.lineStyle(2, 0xd79c6d, 1).lineBetween(cx - 12, cy - 8, cx + 13, cy - 8)
          .lineBetween(cx - 8, cy + 1, cx + 15, cy + 1);
        break;
      case 'scrap':
        g.fillStyle(0x77817e, 1).fillPoints([
          { x: cx - 25, y: cy + 10 }, { x: cx - 17, y: cy - 19 }, { x: cx - 3, y: cy - 6 },
          { x: cx + 4, y: cy - 23 }, { x: cx + 24, y: cy - 4 }, { x: cx + 16, y: cy + 19 },
          { x: cx - 6, y: cy + 13 },
        ], true);
        g.lineStyle(2, 0xb6b8a9, 1).lineBetween(cx - 12, cy + 6, cx - 4, cy - 8)
          .lineBetween(cx + 2, cy + 10, cx + 11, cy - 2);
        break;
      case 'talisman':
        g.fillStyle(0xe4d5b5, 1).fillPoints([
          { x: cx - 14, y: cy - 26 }, { x: cx + 14, y: cy - 26 },
          { x: cx + 14, y: cy + 19 }, { x: cx, y: cy + 27 }, { x: cx - 14, y: cy + 19 },
        ], true);
        g.lineStyle(2, 0x9b514c, 1).strokeRect(cx - 8, cy - 16, 16, 30);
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
      case 'gearMold':
        g.fillStyle(0x59645f, 1).fillRoundedRect(cx - 24, cy - 22, 48, 44, 5);
        g.lineStyle(3, 0xc0a166, 1).strokeCircle(cx, cy, 16);
        g.lineStyle(3, 0x29251f, 1).strokeCircle(cx, cy, 7);
        for (let i = 0; i < 8; i += 1) {
          const angle = (Math.PI * 2 * i) / 8;
          g.lineStyle(3, 0xc0a166, 1).lineBetween(cx + Math.cos(angle) * 16, cy + Math.sin(angle) * 16, cx + Math.cos(angle) * 22, cy + Math.sin(angle) * 22);
        }
        break;
      case 'springMold':
        g.fillStyle(0x59645f, 1).fillRoundedRect(cx - 24, cy - 22, 48, 44, 5);
        g.lineStyle(3, 0xc0a166, 1).strokeRect(cx - 17, cy - 16, 34, 32);
        g.lineStyle(4, 0x9bbd9e, 1);
        for (let i = 0; i < 4; i += 1) {
          const y = cy - 14 + i * 9;
          g.lineBetween(cx - 11, y, cx + 10, y + 5);
          g.lineBetween(cx + 10, y + 5, cx - 11, y + 10);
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
      case 'inkGrassSeed':
        g.fillStyle(type === 'riceSeed' ? 0xd3bd77 : type === 'inkGrassSeed' ? 0xb590d2 : 0x889b5e, 1)
          .fillEllipse(cx - 9, cy, 10, 5).fillEllipse(cx + 4, cy - 5, 10, 5).fillEllipse(cx + 8, cy + 8, 10, 5);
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
      return image;
    }
    const icon = this.add.graphics().setDepth(depth);
    const bounds = typeof size === 'number' ? { width: size, height: size } : size;
    const scale = Math.min(bounds.width, bounds.height) / 60;
    this.drawInventoryIcon(icon, definition.icon, x, y);
    icon.setScale(scale).setPosition(x * (1 - scale), y * (1 - scale));
    if (target !== this) target.add(icon);
    return icon;
  }

  createActions() {
    this.input.on('pointerdown', () => this.game.canvas.focus({ preventScroll: true }));
    this.input.keyboard.on('keydown', (event) => {
    if (this.story.ending && !this.story.endless) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (this.signboardModalLayer) {
          this.closeSignboardBoard();
          return;
        }
        if (this.nightLayer) {
          this.nightLayer.destroy(true);
          this.nightLayer = null;
          this.nightMenuControls = [];
          this.updateEnvironment();
          return;
        }
        this.setRoom('shop');
        return;
      }
      if (this.nightLayer) {
        const count = this.nightMenuControls.length;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(event.key)) {
          event.preventDefault();
          if (count) {
            const reverse = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
              || (event.key === 'Tab' && event.shiftKey);
            this.nightFocusIndex = (this.nightFocusIndex + (reverse ? -1 : 1) + count) % count;
            this.paintNightMenuFocus();
          }
          return;
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          const control = this.nightMenuControls[this.nightFocusIndex];
          if (control) this.activateNightMenuControl(control);
        }
        return;
      }
      if (event.ctrlKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        this.saveGameState(true);
        return;
      }
      if (['1', '2', '3', '4', '5'].includes(event.key)) {
        this.setRoom(({ 1: 'shop', 2: 'workshop', 3: 'research', 4: 'garden', 5: 'talisman' })[event.key]);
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

  acceptRepairCommission() {
    const guest = this.currentGuest;
    const item = this.itemStore.find(guest?.repairItemId);
    if (guest?.repairStage !== 'request' || !item || item.state !== ITEM_STATE.CUSTOMER_HELD
      || !this.itemDefinition(item).canRepair) {
      this.showToast('委托物品状态已变化 · 无法接修', 1900);
      this.updateState();
      return;
    }
    this.itemStore.transition(item, ITEM_STATE.REPAIRING, {
      expectedState: ITEM_STATE.CUSTOMER_HELD,
      owner: ITEM_OWNER.CUSTOMER,
    });
    this.repairCommission = {
      requester: guest.name,
      itemInstanceId: item.instanceId,
      itemDefinitionId: item.definitionId,
      itemName: this.itemName(item),
      status: 'accepted',
      severity: 'light',
      acceptedDay: this.day,
      completedDay: null,
    };
    this.repairJobs = this.repairJobs.filter((job) => job.itemInstanceId !== item.instanceId);
    this.repairJobs.push({
      id: `repair-${item.instanceId}`,
      itemInstanceId: item.instanceId,
      recipeId: 'alarm-clock-light',
      kind: 'commission',
      startedDay: this.day,
    });
    guest.repairStage = 'followup';
    guest.line = `谢谢你帮我修理${this.itemName(item)}，我之后再来取。`;
    guest.repairItemId = null;
    this.customerWatchItem = null;
    this.sellerOfferItems = [];
    this.currentTradePrice = null;
    this.phase = 'sold';
    this.dialogueText.setText(guest.line);
    this.actionHint.setText(`委托已接下 · ${this.itemName(item)}已锁定，只能修复后交还。`);
    this.departCustomer();
    this.showToast(`已接下${guest.name}的${this.itemName(item)}修理委托`, 2000);
  }

  returnRepairCommission() {
    const commission = this.repairCommission;
    const commissionItemId = commission?.itemInstanceId;
    const item = this.itemStore.find(commissionItemId);
    if (this.repairCommission?.status !== 'ready' || !item || item.state !== ITEM_STATE.REPAIRING) {
      this.showToast('委托物品尚未修好 · 仍保留在工坊', 1800);
      this.updateState();
      return;
    }
    this.itemStore.transition(item, ITEM_STATE.RETURNED, {
      expectedState: ITEM_STATE.REPAIRING,
      owner: null,
    });
    this.signboardNotices = normalizeSignboardNotices(this.signboardNotices).map((notice) => (
      notice?.action === 'repair-complete' && notice.commissionItemId === commissionItemId ? null : notice
    ));
    const payment = repairPayment(commission);
    this.tradeService.balance += payment;
    this.cashText.setText(this.tradeService.balance.toLocaleString('zh-CN')+' 文');
    this.repairCommission = null;
    this.currentGuest.repairStage = 'followup';
    this.currentGuest.line = `谢谢你修好了${this.itemName(item)}，我这就带回去。`;
    this.phase = 'sold';
    this.dialogueText.setText(this.currentGuest.line);
    this.actionHint.setText(`${this.itemName(item)}已交还${commission.requester || '委托人'} · 修理委托完成。`);
    this.departCustomer();
    this.showToast(`${this.itemName(item)}已交还${commission.requester || '委托人'} · 收入 ${payment} 文`, 2000);
  }

  batchCompanions(item) {
    return this.stock.filter(i=>i!==item && i.definitionId==='talisman' && i.state===ITEM_STATE.PLAYER_INVENTORY
      && i.owner===ITEM_OWNER.PLAYER && !this.isSaleQuoted(i))
      .sort((a,b)=>appraisal(a)-appraisal(b)).slice(0,2);
  }

  furnaceParts() {
    return ['salvagedGear', 'precisionSpring', 'ironIngot', 'copperIngot'].map(id => ({
      id, item: this.stock.find(i => i.definitionId === id && i.state === ITEM_STATE.PLAYER_INVENTORY)
    }));
  }

  acceptStoryVisit() {
    const guest = this.currentGuest;
    if (guest.eventType === 'garlic-gift' && !this.story.seedGift) {
      this.story.seedGift = true;
      for (let i = 0; i < 2; i++) this.itemStore.create('onionSeed', {
        state: ITEM_STATE.WORKSHOP_OUTPUT, owner: ITEM_OWNER.PLAYER, acquiredAt: {day: this.day, source: '慧音'}
      });
      this.tryStorePendingOutputs();
      this.renderStock();
      this.showToast('收到蒜种 ×2 · 三日后慧音回访', 2200);
    } else if (guest.eventType === 'furnace-order' && this.story.furnace === 'none') {
      const stove = this.itemStore.create('hakkero', {state: ITEM_STATE.CUSTOMER_HELD, owner: ITEM_OWNER.CUSTOMER});
      this.itemStore.transition(stove, ITEM_STATE.REPAIRING, {expectedState: ITEM_STATE.CUSTOMER_HELD});
      this.story.stoveId = stove.instanceId;
      this.story.furnace = 'accepted';
      this.showToast('已接下八卦炉 · 打烊后选择拆修', 2000);
    } else if (guest.eventType === 'furnace-order' && this.story.furnace === 'ready') {
      this.itemStore.transition(this.itemStore.find(this.story.stoveId), ITEM_STATE.RETURNED,
        {expectedState: ITEM_STATE.REPAIRING, owner: null});
      const payment = Math.min(900, guest.remainingBudget);
      guest.remainingBudget -= payment;
      this.tradeService.balance += payment;
      this.cashText.setText(this.tradeService.balance.toLocaleString('zh-CN') + ' 文');
      this.story.furnace = 'delivered';
      this.showToast('八卦炉已交还 · 收入 ' + payment + ' 文', 2200);
    } else return;
    this.phase = 'sold';
    this.departCustomer();
    this.updateState();
  }

  activate(id) {
    if (id === 'buy' && this.currentGuest?.role === 'story' && this.phase === 'presented') return this.acceptStoryVisit();
    if (id === 'buy' && this.currentGuest?.role === 'repair') {
      if (this.currentGuest.repairStage === 'request') this.acceptRepairCommission();
      else if (this.currentGuest.repairStage === 'return') this.returnRepairCommission();
      return;
    }
    if (id === 'buyLot' && this.phase === 'prepared' && this.currentGuest?.role === 'seller') {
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
        this.appraiseOffer(item);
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

      if (result.items.some(i=>i.definitionId==='inkGrassSeed')) this.inkSeedObtained = true;
      const boughtNames = result.items.map((item) => this.itemName(item));
      const boughtKogasaUmbrella = this.currentGuest.eventType === 'kogasa-umbrella'
        ? this.recordKogasaUmbrellaPurchase(result.items[0])
        : false;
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
      this.dialogueText.setText(boughtKogasaUmbrella
        ? '森近霖之助：这把伞我收下了。工坊的回收炉或许能查清它的古怪之处。'
        : `森近霖之助：这批货我全收了，共 ${boughtNames.length} 件。`);
      this.actionHint.setText(boughtKogasaUmbrella
        ? '妖伞已收购 · 送入工坊拆解提取妖力，完成后会引出伞妖。'
        : `整批收购成功 · ${boughtNames.join('、')} · 优惠 ${plan.discount}%`);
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
      if (item.definitionId==='inkGrassSeed') this.inkSeedObtained = true;
      const boughtKogasaUmbrella = this.recordKogasaUmbrellaPurchase(item);
      this.popularity += 1;
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 文`);
      this.refreshContextDetails();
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
        this.counterPrompt.setText('其余商品仍在柜台上 · 可继续逐件收购或整批收购').setVisible(true);
        this.actionHint.setText(`已收购 ${this.itemName(item)} · 剩余 ${remainingOffers} 件商品可选。`);
        this.showToast(`单件收购成功 · 支出 ${price} 文 · 其他商品仍在柜台`, 1800);
      } else {
        this.phase = 'bought';
        this.dialogueText.setText(boughtKogasaUmbrella
          ? '森近霖之助：这把伞我收下了。工坊的回收炉或许能查清它的古怪之处。'
          : `森近霖之助：收下${this.itemName(item)}，记入库存。`);
        this.actionHint.setText(boughtKogasaUmbrella
          ? '妖伞已收购 · 送入工坊拆解提取妖力，完成后会引出伞妖。'
          : '本次来货已处理；商品已记入储物柜。');
        this.showToast(`收购成功 · 支出 ${price} 文 · 人气 +1`, 1900);
        this.customerWatchItem = item;
        this.departCustomer();
      }
    } else if (id === 'buy' && this.phase === 'sellPrepared' && this.activeSaleItem && this.currentGuest?.role === 'buyer') {
      const item = this.activeSaleItem;
      const price = this.currentTradePrice;
      const terms = this.getSaleTerms(item);
      if (!accepts(this.currentGuest,item) || terms.price !== price) {
        this.showToast('需求或预算有变化，请撤回商品重新确认',1800);
        return;
      }
      const batch = terms.delivery;
      const companions = batch ? this.batchCompanions(item) : [];
      if (batch && (item.definitionId !== 'talisman' || companions.length !== 2)) {
        this.showToast('请撤回报价，备齐三张灵札后再交付',1800);
        return;
      }
      const result = this.tradeService.sell(item.instanceId, price, ITEM_OWNER.CUSTOMER);
      if (!result.ok) {
        this.showToast('物品状态已变化 · 出售未提交', 1700);
        this.updateState();
        return;
      }
      const soldZone = this.activeSaleOrigin?.zone;
      if (this.currentGuest.eventType === 'garlic-order' && item.definitionId === 'onion') this.story.garlic++;
      const meilingFoodPurchase = this.currentGuest.eventType === 'meiling-food-purchase';
      const reimuTalismanDelivery = this.currentGuest.eventType === 'reimu-talisman-request'
        && item.definitionId === 'talisman';
      if (reimuTalismanDelivery) {
        for (const extra of companions) this.itemStore.transition(extra,ITEM_STATE.SOLD,{
          expectedState:ITEM_STATE.PLAYER_INVENTORY,owner:ITEM_OWNER.CUSTOMER,
        });
        this.talismanDelivered = true;
      }
      this.popularity += 1;
      this.cashText.setText(`${this.tradeService.balance.toLocaleString('zh-CN')} 文`);
      this.dialogueText.setText(reimuTalismanDelivery
        ? '博丽灵梦：三张灵札我收下了。'
        : meilingFoodPurchase
        ? '红美铃：谢谢。红雾异变确实是红魔馆引发的。'
        : `${this.currentGuest.name}：成交，我收下${this.itemName(item)}了。`);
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
        && this.hasBuyerStockInterest();
      if (canContinueShopping) {
        this.phase = 'presented';
        this.customerState = 'waiting';
        this.estimateText.setText('——').setColor('#e8e0cd');
        this.offerText.setText('——').setColor('#e8e0cd');
        this.setAppraisalItem(null);
        this.counterPrompt.setText(`还想看看：${this.currentGuest.interests.join('、')} · 剩余预算 ${this.currentGuest.remainingBudget} 文`).setVisible(true);
        this.actionHint.setText(`已买 ${this.currentGuest.purchasesMade}/${this.currentGuest.purchaseLimit} 件 · 可继续从储物柜挑选。`);
        this.showToast(price === 0 ? '赠送成功 · 顾客还可继续挑选' : `零售成交 · 收入 ${price} 文 · 顾客还可继续挑选`, 1900);
      } else {
        this.phase = 'sold';
        this.actionHint.setText(reimuTalismanDelivery
          ? '灵札已交付 · 灵梦的采购请求完成。'
          : meilingFoodPurchase
          ? '食品已售出 · 红美铃透露红雾异变由红魔馆引发。'
          : '成交后商品离开库存，资金已入账。');
        this.showToast(batch ? `已交付三张灵札 · 收入 ${price} 文 · 人气 +1` : price === 0 ? '赠送成功 · 人气 +1'
          : `零售成交 · 收入 ${price} 文 · 人气 +1`, 1900);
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
        this.phase = 'presented';
        this.customerWatchItem = null;
        this.estimateText.setText('——').setColor('#e8e0cd');
        this.offerText.setText('——').setColor('#e8e0cd');
        this.renderSellerOfferCards();
        this.setAppraisalItem(this.sellerOfferItems[0] || null);
        this.counterPrompt.setText('客人把带来的商品都摆在柜台上 · 可逐件收购或整批收购').setVisible(true);
        this.dialogueText.setText(`森近霖之助：${this.itemName(declinedItem)}我先不收，其他商品可以再看看。`);
        this.actionHint.setText('已婉拒这件商品；其他商品仍可继续收购。');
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

  updateState() {
    this.updateGuestRecord();
    this.updateDayButton();
    this.updateEnvironment();
    for (const button of this.actionButtons) {
      if (this.currentGuest?.role === 'story') {
        const gift = this.currentGuest.eventType === 'garlic-gift';
        const ready = this.story.furnace === 'ready';
        button.enabled = this.phase === 'presented' && (button.id === 'decline' ||
          (button.id === 'buy' && (gift || ready || this.story.furnace === 'none')));
        button.label.setText(button.id === 'decline' ? '送客' : button.id !== 'buy' ? '—' :
          gift ? '领取蒜种' : ready ? '确认交还' : this.story.furnace === 'none' ? '接受委托' : '修理中');
        continue;
      }
      const isRepairGuest = this.currentGuest?.role === 'repair';
      if (button.id === 'buy') {
        const customerItemFits = this.customerWatchItem?.state === ITEM_STATE.PENDING_PURCHASE
          && this.findFreePlacement(this.stock, this.customerWatchItem, STOCK_GRID) !== null;
        const repairActionEnabled = isRepairGuest && this.phase === 'presented'
          && ['request', 'return'].includes(this.currentGuest.repairStage);
        button.enabled = repairActionEnabled || (this.phase === 'prepared' && this.currentGuest?.role === 'seller'
          && this.tradeService.balance >= (this.currentTradePrice || 0) && customerItemFits)
          || (this.phase === 'sellPrepared' && this.activeSaleItem && this.isSaleQuoted(this.activeSaleItem));
      }
      if (button.id === 'buyLot') {
        const plan = this.getBulkPurchasePlan();
        button.enabled = !isRepairGuest && Boolean(plan?.ok && this.tradeService.balance >= plan.totalPrice);
        button.label.setText(isRepairGuest ? '不可买断' : plan?.ok ? `整批收购\n${plan.offers.length}件 ${plan.totalPrice}文` : '整批收购')
          .setFontSize(!isRepairGuest && plan?.ok ? '9px' : '10px');
        this.bulkQuoteText?.setText(isRepairGuest ? '委托物品只能修复后交还' : plan?.ok
          ? `整批 ${plan.offers.length} 件 · 优惠 ${plan.discount}% · ${plan.totalPrice} 文`
          : plan?.reason === 'inventory-full' ? '整批收购需要更多储物空间' : '');
      }
      if (button.id === 'decline') button.enabled = ['presented', 'prepared', 'sellPrepared'].includes(this.phase);
      if (button.id === 'buy') button.label.setText(isRepairGuest
        ? this.currentGuest.repairStage === 'request' ? '接下修理' : this.currentGuest.repairStage === 'return' ? '交还物品' : '待修复'
        : this.activeSaleItem && this.currentGuest?.role === 'buyer'
          ? this.getSaleTerms(this.activeSaleItem).label
          : this.currentGuest?.role === 'buyer' ? '确认出售' : '单件收购');
      if (button.id === 'decline') button.label.setText(isRepairGuest
        ? this.currentGuest.repairStage === 'request' ? '拒绝委托' : this.currentGuest.repairStage === 'return' ? '稍后交还' : '送客'
        : this.activeSaleItem ? '撤回商品'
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
  }

  describeState() {
    const activeRepairItem = this.itemStore.find(this.currentGuest?.repairItemId
      || this.repairCommission?.itemInstanceId);
    const activeRepairItemName = activeRepairItem ? this.itemName(activeRepairItem)
      : this.currentGuest?.repairItemName || this.repairCommission?.itemName || '委托物品';
    const phaseText = {
      arriving: '来客来到柜台前。',
      presented: this.currentGuest?.role === 'repair'
        ? this.currentGuest.repairStage === 'request' ? `${this.currentGuest.name}提出修理${activeRepairItemName}；物品不能买断。`
          : this.currentGuest.repairStage === 'return' ? `${this.currentGuest.name}来取回修好的${activeRepairItemName}。`
            : `${this.currentGuest.name}的${activeRepairItemName}仍在等待修理。`
        : this.currentGuest?.role === 'seller' ? `${this.currentGuest.name}把 ${this.sellerOfferItems.length} 件商品都摆在柜台上，可逐件收购或整批收购。`
        : `${this.currentGuest?.name || '来客'}在寻找${this.currentGuest?.interests.join('、') || '商品'}。`,
      prepared: `${this.customerWatchItem ? this.itemName(this.customerWatchItem) : '来客商品'}已放上交易柜台，收购价 ${this.currentTradePrice || 0} 文。`,
      sellPrepared: `库存商品${this.activeSaleItem ? this.itemName(this.activeSaleItem) : ''}已放上交易柜台，售价 ${this.currentTradePrice || 0} 文。`,
      sold: `商品已售出，余额为 ${this.tradeService.balance} 文。`,
      bought: `已收购${this.customerWatchItem ? this.itemName(this.customerWatchItem) : '来客物品'}，余额为 ${this.tradeService.balance} 文。`,
      declined: '来客已离店，没有发生交易。',
      closed: '今日来客已接待完毕，等待夜间行动。',
    };
    const customerRole = this.currentGuest?.role === 'seller' ? '卖家'
      : this.currentGuest?.role === 'repair' ? '委托人' : '买家';
    const customerText = this.currentGuest ? `${this.currentGuest.name}（${customerRole}）${this.customerState === 'arriving' ? '正在进店。' : '在店内。'}` : '当前没有来客。';
    const researchText = this.researchComplete ? '研究已完成。' : '';
    const workshopText = this.furnaceBusy
      ? this.activeFurnaceJob?.type === 'smelt' ? '熔炼材料已装炉，等待夜间结算。' : '回收炉正在拆解。'
      : this.activeManufacturingJob
        ? `闹钟制造进度 ${this.activeManufacturingJob.progressPoints}/${this.activeManufacturingJob.actionPoints} 点。`
        : this.pendingOutputs.length ? `工坊暂存 ${this.pendingOutputs.length} 件产物。` : '';
    const environmentText = this.currentWeather && this.currentTimeOfDay
      ? `天气${this.currentWeather.label}，时刻${this.currentTimeOfDay.label}。`
      : '';
    const campaign = getCampaignState(this.day, this.story?.endless);
    return `${environmentText}第${campaign.week}周 第${campaign.dayOfWeek}天，人气 ${this.popularity}，余额 ${this.tradeService.balance} 文。${customerText}${phaseText[this.phase] || ''}${researchText}${workshopText}`;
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
          this.appraiseOffer(item);
          this.currentTradePrice = this.getSellerAskPrice(item);
          this.phase = 'prepared';
          this.renderSellerOfferCards();
          this.counterPrompt.setVisible(false);
          this.refreshTradeQuoteDisplay(item);
          this.showToast('物品已放上交易柜台 · 尚未成交', 2100);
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
