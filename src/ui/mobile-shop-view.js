import { ECONOMY, ITEM_DEFINITIONS } from '../data/catalog.js';
import { ITEM_OWNER, ITEM_STATE } from '../data/item-model.js';

const W = 1280;
const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const COLORS = {
  paper: '#d7caa8', text: '#e8e0cd', muted: '#b7a58e', amber: '#e2b86f',
  mint: '#a5cbb6', red: '#c98270', panel: 0x151a1d, line: 0x896747,
};

const TABS = [
  ['shop', '店铺'], ['storage', '储物柜'], ['workshop', '工坊'],
  ['research', '研究室'], ['garden', '土地'],
];

export function renderMobileShop(scene) {
  if (!scene.mobileMode) return;
  scene.mobileLayer?.destroy(true);
  const layer = scene.add.container(0, 0).setDepth(40);
  scene.mobileLayer = layer;

  const graphics = (x, y, width, height, fill = COLORS.panel, alpha = 0.98, stroke = COLORS.line) => {
    const g = scene.add.graphics();
    g.fillStyle(fill, alpha).fillRect(x, y, width, height);
    g.lineStyle(2, stroke, 0.95).strokeRect(x + 1, y + 1, width - 2, height - 2);
    g.lineStyle(1, 0x3c3026, 0.9).strokeRect(x + 5, y + 5, width - 10, height - 10);
    layer.add(g);
    return g;
  };
  const label = (x, y, value, size = 22, color = COLORS.text, extra = {}) => {
    const t = scene.add.text(x, y, value, {
      fontFamily: FONT, fontSize: `${size}px`, color, lineSpacing: 5, ...extra,
    }).setOrigin(0, 0);
    layer.add(t);
    return t;
  };
  const button = (x, y, width, height, title, onClick, options = {}) => {
    const { enabled = true, selected = false, accent = COLORS.amber, size = 22, detail = '' } = options;
    const art = scene.buttonSkin(x + width / 2, y + height / 2, width, height, 0)
      .setTint(!enabled ? 0x8b8980 : selected ? 0xffefcb : 0xffffff)
      .setAlpha(enabled ? (selected ? 1 : 0.9) : 0.48);
    const titleText = scene.add.text(x + width / 2, y + (detail ? 13 : height / 2), title, {
      fontFamily: FONT, fontSize: `${size}px`, color: enabled ? COLORS.text : '#858b85',
      fontStyle: 'bold', align: 'center', wordWrap: { width: width - 22 },
    }).setOrigin(0.5, detail ? 0 : 0.5);
    layer.add([art, titleText]);
    if (detail) {
      const detailText = scene.add.text(x + width / 2, y + height - 29, detail, {
        fontFamily: FONT, fontSize: '16px', color: enabled ? COLORS.muted : '#737873',
        align: 'center', wordWrap: { width: width - 20 },
      }).setOrigin(0.5, 0);
      layer.add(detailText);
    }
    const zone = scene.add.zone(x, y, width, height).setOrigin(0);
    if (enabled) {
      zone.setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => onClick?.());
    }
    layer.add(zone);
    return { art, titleText, zone };
  };
  const itemCard = (item, x, y, width, height, onClick, { selected = false, canSeeYouki = true, hint = '' } = {}) => {
    graphics(x, y, width, height, selected ? 0x30271d : 0x17191a, 0.98,
      selected ? 0xe2b86f : 0x70543a);
    const definition = scene.itemDefinition(item);
    scene.addItemArtwork(layer, definition, x + 52, y + height / 2, 58, 0);
    label(x + 96, y + 12, definition.name, 21, selected ? COLORS.paper : COLORS.text, {
      fontStyle: 'bold', wordWrap: { width: width - 110 },
    });
    const youki = canSeeYouki && item.youkiLevel > 0 ? ` · 妖力 ${item.youkiLevel}纹` : '';
    label(x + 96, y + 43, `${definition.category} · ${definition.baseValue}文${youki}`, 16,
      canSeeYouki && item.youkiLevel > 0 ? '#c99bea' : COLORS.muted, { wordWrap: { width: width - 110 } });
    if (hint) label(x + 96, y + height - 23, hint, 14, COLORS.amber, { wordWrap: { width: width - 110 } });
    const zone = scene.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', onClick);
    layer.add(zone);
  };

  // Darken the illustration enough to keep the touch interface readable.
  const wash = scene.add.rectangle(W / 2, 360, W, 720, 0x0a0a09, 0.76);
  layer.add(wash);
  graphics(0, 0, W, 86, 0x111518, 0.99, 0x765638);
  label(26, 15, '香霖堂', 29, COLORS.paper, { fontStyle: 'bold' });
  label(186, 22, `第 ${scene.day} 天`, 21);
  label(350, 22, `人气 ${scene.popularity}`, 20, COLORS.amber);
  label(548, 22, scene.phase === 'prep' ? '准备营业' : scene.phase === 'closed' ? '今日已打烊' : '营业中', 19, COLORS.mint);
  label(746, 22, `余额 ${scene.tradeService.balance.toLocaleString('zh-CN')} 文`, 20, COLORS.paper);
  button(1088, 14, 164, 58, '存档', () => scene.saveGameState(true), { size: 21 });

  if (scene.mobileTab === 'shop') renderShop(scene);
  else if (scene.mobileTab === 'storage') renderItemRoom(scene, 'storage');
  else if (scene.mobileTab === 'workshop') renderWorkshop(scene);
  else if (scene.mobileTab === 'research') renderResearch(scene);
  else if (scene.mobileTab === 'garden') renderGarden(scene);

  // A thumb-sized bottom bar replaces the desktop's small top navigation.
  const navY = 621;
  const navGap = 8;
  const navX = 25;
  const navWidth = (W - navX * 2 - navGap * (TABS.length - 1)) / TABS.length;
  TABS.forEach(([id, name], index) => {
    const current = scene.mobileTab === id;
    button(navX + index * (navWidth + navGap), navY, navWidth, 84, name,
      () => setTab(scene, id), { selected: current, size: 20, accent: COLORS.amber });
  });

  if (scene.mobileToastMessage) {
    graphics(260, 91, 760, 46, 0x111719, 0.98, 0x9b794c);
    label(280, 101, scene.mobileToastMessage, 18, COLORS.paper, {
      align: 'center', wordWrap: { width: 720 },
    }).setOrigin(0.5, 0);
  }

  function renderShop(s) {
    graphics(24, 96, 1232, 126, 0x151a1d, 0.98, 0x896747);
    if (s.currentGuest) {
      const role = s.currentGuest.role === 'seller' ? '来客 · 卖家' : '来客 · 买家';
      label(48, 111, `${s.currentGuest.name}  ·  ${s.currentGuest.species}  ·  ${role}`, 24, COLORS.paper, { fontStyle: 'bold' });
      label(48, 151, s.currentGuest.line, 20, COLORS.text, { wordWrap: { width: 1160 } });
      let status = s.phase === 'arriving' ? '来客正在进店…'
        : s.phase === 'prepared' ? `议价中：${s.customerWatchItem ? s.itemName(s.customerWatchItem) : '来客商品'} · 收购报价 ${s.currentTradePrice || 0} 文`
          : s.phase === 'sellPrepared' ? `议价中：${s.activeSaleItem ? s.itemName(s.activeSaleItem) : '店内商品'} · 售价 ${s.currentTradePrice || 0} 文`
            : s.currentGuest.role === 'seller' ? `带来 ${s.sellerOfferItems.length} 件商品 · 点选一件上柜`
              : `兴趣：${s.currentGuest.interests.join('、')} · 预算 ${s.currentGuest.remainingBudget ?? s.currentGuest.budget} 文`;
      label(48, 188, status, 17, COLORS.amber);
    } else {
      label(48, 116, s.phase === 'prep' ? '今天的店铺还没开门' : '今天的来客已经接待完毕', 24, COLORS.paper, { fontStyle: 'bold' });
      label(48, 158, s.phase === 'prep' ? '整理好储物柜里的商品后，开门接待来店顾客。' : '选择夜间行动，完成后进入下一天。', 19, COLORS.muted);
    }

    if (!s.currentGuest && s.phase === 'prep') {
      graphics(24, 234, 1232, 352, 0x151a1d, 0.96, 0x654a32);
      label(64, 280, '每日经营', 26, COLORS.paper, { fontStyle: 'bold' });
      label(64, 333, '来店顾客会带来商品，也会从储物柜挑选商品。交易完成后，人气和余额会即时更新。', 20, COLORS.text,
        { wordWrap: { width: 1120 } });
      button(360, 420, 560, 104, '开门营业 · 开始接待', () => s.handleDayControl(), { size: 27, accent: COLORS.mint });
      return;
    }
    if (!s.currentGuest && s.phase === 'closed') {
      graphics(24, 234, 1232, 352, 0x151a1d, 0.96, 0x654a32);
      label(64, 280, '店铺已打烊', 26, COLORS.paper, { fontStyle: 'bold' });
      label(64, 333, '今晚可以给土地浇水、进行鉴定或拆解一件旧物。', 20, COLORS.text);
      button(360, 420, 560, 104, '选择夜间行动', () => s.handleDayControl(), { size: 27, accent: COLORS.mint });
      return;
    }

    if (s.currentGuest?.role === 'seller') {
      const offers = s.sellerOfferItems.filter((item) => [ITEM_STATE.CUSTOMER_HELD, ITEM_STATE.PENDING_PURCHASE].includes(item.state));
      offers.slice(0, 6).forEach((item, index) => {
        const x = 38 + (index % 3) * 405;
        const y = 239 + Math.floor(index / 3) * 108;
        const prepared = item.state === ITEM_STATE.PENDING_PURCHASE;
        itemCard(item, x, y, 392, 96, () => prepared ? null : prepareSellerItem(s, item), {
          selected: prepared || s.customerWatchItem === item,
          canSeeYouki: Boolean(s.currentGuest.canSeeYouki),
          hint: prepared ? `当前报价 ${s.currentTradePrice} 文` : '轻触，放上议价台',
        });
      });
      if (s.phase === 'presented' || s.phase === 'prepared') {
        const actionY = 476;
        const ids = s.phase === 'prepared' ? ['bargain', 'buy', 'buyLot', 'decline'] : ['decline'];
        const widths = ids.length === 1 ? [420] : [276, 276, 276, 276];
        const total = widths.reduce((sum, width) => sum + width, 0) + 12 * (widths.length - 1);
        let x = (W - total) / 2;
        ids.forEach((id, index) => {
          const api = s.actionButtons.find((entry) => entry.id === id);
          const labelById = { bargain: '议价', buy: api?.label.text || '单件收购', buyLot: api?.label.text || '整批收购', decline: api?.label.text || '婉拒' };
          button(x, actionY, widths[index], 78, labelById[id], () => s.activate(id), {
            enabled: Boolean(api?.enabled), size: 20,
            accent: id === 'decline' ? COLORS.red : id === 'bargain' ? COLORS.mint : COLORS.amber,
          });
          x += widths[index] + 12;
        });
      }
      return;
    }

    const candidates = s.stock.filter((item) => !s.isSaleQuoted(item)
      && s.currentGuest?.interests.includes(s.itemDefinition(item).category));
    const pageSize = 6;
    const pageCount = Math.max(1, Math.ceil(candidates.length / pageSize));
    s.mobileShopPage = Math.max(0, Math.min(s.mobileShopPage || 0, pageCount - 1));
    candidates.slice(s.mobileShopPage * pageSize, (s.mobileShopPage + 1) * pageSize).forEach((item, index) => {
      const x = 38 + (index % 3) * 405;
      const y = 239 + Math.floor(index / 3) * 108;
      itemCard(item, x, y, 392, 96, () => {
        s.mobileSelectedItemId = item.instanceId;
        s.setAppraisalItem(item);
        s.updateState();
      }, { selected: s.mobileSelectedItemId === item.instanceId,
        canSeeYouki: Boolean(s.currentGuest.canSeeYouki), hint: '储物柜 · 轻触选中' });
    });
    if (!candidates.length) {
      graphics(38, 252, 1198, 220, 0x17191a, 0.98, 0x70543a);
      label(74, 300, '没有符合这位顾客兴趣的可售商品。', 23, COLORS.muted);
      label(74, 350, `顾客正在寻找：${s.currentGuest.interests.join('、')}`, 18, COLORS.text);
    }
    button(38, 468, 170, 64, '上一页', () => { s.mobileShopPage = Math.max(0, s.mobileShopPage - 1); s.updateState(); }, { enabled: s.mobileShopPage > 0, size: 18 });
    label(224, 485, `商品 ${candidates.length} 件 · ${s.mobileShopPage + 1}/${pageCount}`, 17, COLORS.muted);
    button(492, 468, 438, 64, '放上议价台', () => prepareSale(s, candidates.find((item) => item.instanceId === s.mobileSelectedItemId)), {
      enabled: s.phase === 'presented' && Boolean(candidates.find((item) => item.instanceId === s.mobileSelectedItemId)),
      selected: true, size: 22, accent: COLORS.mint,
    });
    button(1068, 468, 170, 64, '下一页', () => { s.mobileShopPage = Math.min(pageCount - 1, s.mobileShopPage + 1); s.updateState(); }, { enabled: s.mobileShopPage < pageCount - 1, size: 18 });
    if (s.phase === 'sellPrepared') {
      const actions = ['bargain', 'buy', 'decline'];
      const widths = [360, 360, 360];
      actions.forEach((id, index) => {
        const api = s.actionButtons.find((entry) => entry.id === id);
        const x = 80 + index * 374;
        const actionTitle = id === 'buy' ? '确认出售' : id === 'decline' ? '撤回商品' : '议价';
        button(x, 535, widths[index], 70, actionTitle, () => s.activate(id), {
          enabled: Boolean(api?.enabled), size: 20, accent: id === 'decline' ? COLORS.red : id === 'bargain' ? COLORS.mint : COLORS.amber,
        });
      });
    }
  }

  function renderItemRoom(s, kind) {
    const items = s.stock;
    const title = '储物柜';
    graphics(24, 96, 1232, 505, 0x151a1d, 0.98, 0x896747);
    label(48, 112, title, 25, COLORS.paper, { fontStyle: 'bold' });
    label(48, 151, `已占用 ${s.countCells(s.stock)} / ${88} 格 · 选择商品查看详情`, 17, COLORS.muted);
    const pageSize = 12;
    const pages = Math.max(1, Math.ceil(items.length / pageSize));
    s.mobileItemsPage = Math.max(0, Math.min(s.mobileItemsPage || 0, pages - 1));
    const shown = items.slice(s.mobileItemsPage * pageSize, (s.mobileItemsPage + 1) * pageSize);
    shown.forEach((item, index) => {
      const x = 42 + (index % 3) * 403;
      const y = 184 + Math.floor(index / 3) * 82;
      const selected = s.mobileSelectedItemId === item.instanceId;
      itemCard(item, x, y, 390, 74, () => {
        s.mobileSelectedItemId = item.instanceId;
        s.setAppraisalItem(item);
        s.updateState();
      }, { selected, canSeeYouki: true, hint: `${s.getFootprint(item).width}×${s.getFootprint(item).height}格${s.isSaleQuoted(item) ? ' · 议价中' : ''}` });
    });
    if (!items.length) label(58, 226, '储物柜目前没有商品。', 22, COLORS.muted);
    button(42, 524, 160, 58, '上一页', () => { s.mobileItemsPage = Math.max(0, s.mobileItemsPage - 1); s.updateState(); }, { enabled: s.mobileItemsPage > 0, size: 18 });
    label(218, 542, `${items.length} 件 · ${s.mobileItemsPage + 1}/${pages}`, 17, COLORS.muted);
    button(478, 524, 756, 58, '去店铺议价 / 零售', () => setTab(s, 'shop'), { size: 19 });
  }

  function renderWorkshop(s) {
    graphics(24, 96, 1232, 505, 0x151a1d, 0.98, 0x896747);
    label(48, 112, '河童工坊', 25, COLORS.paper, { fontStyle: 'bold' });
    label(48, 151, s.furnaceBusy ? '回收炉正在运作。' : '选择可拆解物品，产物会自动放入库存或暂存在工坊。', 17, COLORS.muted);
    const candidates = s.stock.filter((item) => (ITEM_DEFINITIONS[item.definitionId]?.dismantleOutput || item.youkiLevel > 0)
      && item.state === ITEM_STATE.PLAYER_INVENTORY && !s.isSaleQuoted(item));
    label(48, 189, '可拆解物品', 19, COLORS.amber);
    candidates.slice(0, 3).forEach((item, index) => itemCard(item, 42 + index * 403, 222, 390, 88,
      () => { s.mobileSelectedItemId = item.instanceId; s.setAppraisalItem(item); s.updateState(); }, {
        selected: s.mobileSelectedItemId === item.instanceId, canSeeYouki: true,
        hint: '点选作为投入物',
      }));
    if (!candidates.length) label(52, 230, '库存中没有可拆解的商品。', 19, COLORS.muted);
    graphics(42, 332, 1196, 94, 0x17191a, 0.98, 0x70543a);
    label(64, 350, `工坊状态：${s.furnaceBusy ? '拆解中…' : candidates.length ? '可投入物品' : '等待可拆解物品'}`, 18, s.furnaceBusy ? COLORS.amber : COLORS.text);
    label(64, 386, `待领取产物 ${s.pendingOutputs.length} 件`, 17, s.pendingOutputs.length ? COLORS.mint : COLORS.muted);
    button(52, 460, 530, 86, s.furnaceBusy ? '拆解中…' : '开始拆解选中物品', () => {
      const selected = candidates.find((item) => item.instanceId === s.mobileSelectedItemId);
      s.startFurnace(selected || null);
    }, { enabled: Boolean(!s.furnaceBusy && candidates.length), size: 22, accent: COLORS.amber });
    button(612, 460, 596, 86, `领取产物${s.pendingOutputs.length ? ` · ${s.pendingOutputs.length}件` : ''}`, () => {
      s.tryStorePendingOutputs();
      s.showToast(s.pendingOutputs.length ? '储物柜空间不足 · 产物暂留工坊' : '产物已收进储物柜', 1800);
      s.updateState();
    }, { enabled: s.pendingOutputs.length > 0, size: 22, accent: COLORS.mint });
    const crystal = s.stock.find((item) => item.definitionId === 'youkiCrystal' && item.state === ITEM_STATE.PLAYER_INVENTORY);
    const target = s.stock.find((item) => item.instanceId === s.mobileSelectedItemId);
    if (crystal || target?.youkiLevel) {
      button(52, 548, 1156, 46, crystal ? `向选中物品注入妖力（结晶 ${s.stock.filter((item) => item.definitionId === 'youkiCrystal').length} 枚）` : '选择有妖力的商品后可提取结晶', () => {
        const selectedTarget = s.stock.find((item) => item.instanceId === s.mobileSelectedItemId);
        if (selectedTarget?.youkiLevel > 0) {
          const outputIds = Array(selectedTarget.youkiLevel).fill('youkiCrystal');
          selectedTarget.youkiLevel = 0;
          for (const id of outputIds) s.itemStore.create(id, { state: ITEM_STATE.WORKSHOP_OUTPUT, owner: ITEM_OWNER.PLAYER, acquiredAt: { day: s.day, source: 'youki_extraction' } });
          s.tryStorePendingOutputs();
          s.showToast(`已提取 ${outputIds.length} 枚妖力结晶`, 1700);
          s.updateState();
          return;
        }
        s.infuseYouki(selectedTarget, crystal);
      }, { enabled: Boolean(target && target.definitionId !== 'youkiCrystal'
        && (target.youkiLevel > 0 || (crystal && target.owner === ITEM_OWNER.PLAYER && target.youkiLevel < 3))),
        size: 18, accent: COLORS.mint });
    }
  }

  function renderResearch(s) {
    graphics(24, 96, 1232, 505, 0x151a1d, 0.98, 0x896747);
    label(48, 112, '研究室 · 课题 K-01', 25, COLORS.paper, { fontStyle: 'bold' });
    label(48, 162, '旧式怀表的异常走时', 22, COLORS.amber, { fontStyle: 'bold' });
    label(48, 211, '记录怀表内部结构，完成后解锁工坊精密回收配方。研究不会消耗样本。', 18, COLORS.text,
      { wordWrap: { width: 1160 } });
    const sample = s.stock.find((item) => item.definitionId === 'pocketWatch' && item.state === ITEM_STATE.PLAYER_INVENTORY && !s.isSaleQuoted(item));
    graphics(42, 286, 1196, 112, 0x17191a, 0.98, 0x70543a);
    label(68, 306, `样本：${sample ? '旧怀表 × 1（留在储物柜）' : '尚未收购旧怀表'}`, 19, sample ? COLORS.text : COLORS.muted);
    label(68, 352, `研究结果：${s.researchComplete ? '已完成 · 洞察 +1 · 精密回收配方已解锁' : '等待分析'}`, 18, s.researchComplete ? COLORS.mint : COLORS.amber);
    label(48, 430, `当前洞察：${s.insight} 点`, 18, COLORS.paper);
    button(320, 482, 640, 92, s.researchComplete ? '研究已完成' : '开始分析', () => {
      if (!sample || s.researchComplete) return;
      s.itemStore.transition(sample, ITEM_STATE.RESEARCHING, { expectedState: ITEM_STATE.PLAYER_INVENTORY });
      s.itemStore.transition(sample, ITEM_STATE.PLAYER_INVENTORY, { expectedState: ITEM_STATE.RESEARCHING });
      s.researchComplete = true;
      s.insight += 1;
      s.showToast('研究完成 · 精密回收配方已解锁', 1900);
      s.updateState();
    }, { enabled: Boolean(sample && !s.researchComplete), size: 24, accent: COLORS.mint });
  }

  function renderGarden(s) {
    graphics(24, 96, 1232, 505, 0x151a1d, 0.98, 0x896747);
    label(48, 112, '香霖堂土地', 25, COLORS.paper, { fontStyle: 'bold' });
    label(48, 151, '每天夜间选择“给土地浇水”推进作物生长。', 17, COLORS.muted);
    graphics(42, 188, 1196, 122, 0x17191a, 0.98, 0x70543a);
    if (s.gardenCrop) {
      const seed = s.itemStore.find(s.gardenCrop.seedInstanceId);
      label(68, 212, `生长中：${seed ? s.itemName(seed) : '作物'} · ${s.gardenCrop.daysGrown}/${s.gardenCrop.growthDays} 天`, 22, COLORS.mint);
      label(68, 258, `成熟收获：${ITEM_DEFINITIONS[s.gardenCrop.harvestItemId]?.name || '作物'}`, 18, COLORS.text);
    } else {
      label(68, 214, '土地空闲', 22, COLORS.paper);
      label(68, 260, '选择库存中的稻种或花种播种。', 18, COLORS.text);
    }
    const seeds = s.stock.filter((item) => ITEM_DEFINITIONS[item.definitionId]?.harvestItemId);
    label(48, 332, '可用种子', 19, COLORS.amber);
    seeds.slice(0, 3).forEach((seed, index) => itemCard(seed, 42 + index * 403, 366, 390, 82,
      () => { s.mobileSelectedItemId = seed.instanceId; s.updateState(); }, {
        selected: s.mobileSelectedItemId === seed.instanceId, canSeeYouki: true,
        hint: `${ITEM_DEFINITIONS[seed.definitionId].growthDays}天成熟 → ${ITEM_DEFINITIONS[ITEM_DEFINITIONS[seed.definitionId].harvestItemId]?.name}`,
      }));
    if (!seeds.length) label(52, 374, '当前没有种子；可以从来店顾客处收购。', 18, COLORS.muted);
    button(320, 482, 640, 92, s.gardenCrop ? '土地正在生长' : '播种选中的种子', () => {
      const seed = seeds.find((item) => item.instanceId === s.mobileSelectedItemId);
      if (seed) s.plantSeed(seed);
    }, { enabled: Boolean(!s.gardenCrop && seeds.find((item) => item.instanceId === s.mobileSelectedItemId)), size: 22, accent: COLORS.mint });
  }
}

function setTab(scene, tab) {
  scene.mobileTab = tab;
  if (['shop', 'workshop', 'research', 'garden'].includes(tab)) {
    scene.setRoom(tab);
  } else {
    scene.setRoom('shop');
    scene.mobileTab = tab;
    scene.updateState();
  }
}

function prepareSellerItem(scene, item) {
  if (scene.phase !== 'presented' || scene.currentGuest?.role !== 'seller'
    || item?.state !== ITEM_STATE.CUSTOMER_HELD) return;
  try {
    scene.itemStore.transition(item, ITEM_STATE.PENDING_PURCHASE, {
      expectedState: ITEM_STATE.CUSTOMER_HELD,
      owner: ITEM_OWNER.CUSTOMER,
    });
  } catch {
    scene.showToast('客人物品状态已变化 · 无法放上议价台', 1600);
    return;
  }
  scene.customerWatchItem = item;
  scene.currentTradePrice = Math.max(1, Math.round(scene.itemDefinition(item).baseValue * ECONOMY.shopBuyRate));
  scene.bargainUsed = false;
  scene.phase = 'prepared';
  scene.setAppraisalItem(item);
  scene.renderSellerOfferCards();
  scene.counterPrompt.setVisible(false);
  scene.refreshTradeQuoteDisplay(item);
  scene.showToast('物品已放上议价柜台 · 尚未成交', 1800);
  scene.updateState();
}

function prepareSale(scene, item) {
  if (!item || scene.phase !== 'presented' || scene.currentGuest?.role !== 'buyer') return;
  const definition = scene.itemDefinition(item);
  if (!scene.currentGuest.interests.includes(definition.category)) {
    scene.showToast(`${scene.currentGuest.name}对${definition.category}没有购买意向`, 1700);
    return;
  }
  const price = Math.min(Math.round(definition.baseValue * ECONOMY.retailRate),
    scene.currentGuest.remainingBudget ?? scene.currentGuest.budget);
  const reservation = scene.tradeService.quoteSale(item, price);
  if (!reservation.ok) {
    scene.showToast('物品状态已变化 · 无法准备出售', 1600);
    return;
  }
  scene.activeSaleItem = reservation.item;
  scene.currentTradePrice = price;
  scene.bargainUsed = false;
  scene.activeSaleOrigin = {
    ...reservation.origin,
    zone: 'stock',
    instanceId: item.instanceId,
  };
  scene.phase = 'sellPrepared';
  scene.mobileSelectedItemId = item.instanceId;
  scene.hideSellerOfferCards();
  scene.counterPrompt.setVisible(false);
  scene.setAppraisalItem(item);
  scene.refreshTradeQuoteDisplay(item);
  scene.createSaleCounterCard(item);
  scene.renderStock();
  scene.showToast('商品已放上议价柜台 · 尚未成交', 1800);
  scene.updateState();
}
