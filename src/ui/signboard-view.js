import Phaser from 'phaser';
import {
  normalizeSignboardNotice,
  normalizeSignboardNotices,
  SIGNBOARD_ACTIONS,
  SIGNBOARD_CATEGORIES,
} from '../data/signboard-notices.js';

const W = 1280;
const H = 720;
const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const COLORS = {
  ink: 0x100b0a, panel: 0x241a16, panelSoft: 0x30211c,
  line: 0x896747, paper: 0xd7caa8, text: 0xe8e0cd,
  muted: 0xb7a58e, amber: 0xe2b86f, mint: 0xa5cbb6,
};

// Match the visible board face in the current zoomed shop background. Keep the
// suspension cords outside the hit area, but include both papers and the frame.
const ENTRY_BOARD = [
  { x: 211, y: 203 }, { x: 281, y: 191 },
  { x: 283, y: 275 }, { x: 212, y: 275 },
];

const BOARD_ART = { x: 405, y: 372, width: 380, height: 255 };
const SOURCE_SIZE = { width: 1264, height: 848 };
const FRAME_POLYGON = [
  [190, 64], [1086, 64], [1154, 119], [1154, 774],
  [1085, 815], [185, 815], [185, 140],
].map(([x, y]) => ({ x, y }));
const PAPER_POLYGONS = [
  [[300, 192], [660, 167], [708, 626], [332, 647]],
  [[676, 340], [960, 352], [949, 676], [654, 686]],
].map((points) => points.map(([x, y]) => ({ x, y })));

function makePolygonZone(scene, parent, points, depth, handlers = {}) {
  const minX = Math.min(...points.map(({ x }) => x));
  const minY = Math.min(...points.map(({ y }) => y));
  const maxX = Math.max(...points.map(({ x }) => x));
  const maxY = Math.max(...points.map(({ y }) => y));
  const local = points.map(({ x, y }) => ({ x: x - minX, y: y - minY }));
  const zone = scene.add.zone(minX, minY, maxX - minX, maxY - minY).setOrigin(0).setDepth(depth);
  zone.setInteractive({
    hitArea: new Phaser.Geom.Rectangle(0, 0, maxX - minX, maxY - minY),
    hitAreaCallback: (_area, x, y) => pointInPolygon({ x, y }, local),
    useHandCursor: true,
  });
  parent.add(zone);
  for (const [event, handler] of Object.entries(handlers)) zone.on(event, handler);
  return zone;
}

function pointInPolygon(point, vertices) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const a = vertices[i];
    const b = vertices[j];
    const crosses = ((a.y > point.y) !== (b.y > point.y))
      && point.x < ((b.x - a.x) * (point.y - a.y)) / ((b.y - a.y) || Number.EPSILON) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function mapBoardPoint({ x, y }) {
  return {
    x: BOARD_ART.x + (x / SOURCE_SIZE.width - 0.5) * BOARD_ART.width,
    y: BOARD_ART.y + (y / SOURCE_SIZE.height - 0.5) * BOARD_ART.height,
  };
}

function mapBoardPolygon(points) {
  return points.map(mapBoardPoint);
}

function drawOutline(graphics, points, bright = false, faint = false) {
  graphics.clear();
  if (faint) {
    graphics.lineStyle(7, COLORS.amber, 0.16);
    drawClosedPath(graphics, points);
  }
  graphics.lineStyle(bright ? 3 : 2, COLORS.amber, bright ? 0.98 : 0.72);
  drawClosedPath(graphics, points);
  if (bright) {
    graphics.lineStyle(1, 0xfff0c8, 0.92);
    drawClosedPath(graphics, points);
  }
}

function drawClosedPath(graphics, points) {
  for (let index = 0; index < points.length; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    graphics.lineBetween(from.x, from.y, to.x, to.y);
  }
}

function addFittedImage(scene, parent, key, x, y, maxWidth, maxHeight, rotation = 0) {
  const image = scene.add.image(x, y, key).setRotation(rotation);
  const source = image.texture.getSourceImage();
  const scale = Math.min(maxWidth / source.width, maxHeight / source.height);
  image.setScale(scale);
  parent.add(image);
  return image;
}

function addText(scene, parent, x, y, text, size, color = COLORS.text, options = {}) {
  const label = scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color: `#${color.toString(16).padStart(6, '0')}`,
    ...options,
  });
  parent.add(label);
  return label;
}

function addRect(scene, parent, x, y, width, height, fill, alpha = 1, stroke = null) {
  const graphics = scene.add.graphics();
  graphics.fillStyle(fill, alpha).fillRect(x, y, width, height);
  if (stroke) graphics.lineStyle(2, stroke, 0.95).strokeRect(x + 1, y + 1, width - 2, height - 2);
  parent.add(graphics);
  return graphics;
}

function addButtonZone(scene, parent, x, y, width, height, onClick) {
  const zone = scene.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
  zone.on('pointerdown', onClick);
  parent.add(zone);
  return zone;
}

function getRepairNoticeSubject(scene, notice) {
  const commission = scene.repairCommission?.itemInstanceId === notice.commissionItemId
    ? scene.repairCommission
    : null;
  const item = scene.itemStore?.find(notice.commissionItemId);
  const itemName = item ? scene.itemName(item) : commission?.itemName || '委托物品';
  return `${commission?.requester || '委托人'} · ${itemName}`;
}

function drawEntryHover(scene, hoverKey) {
  const graphics = scene.signboardEntryHighlight;
  graphics.clear();
  if (hoverKey === 'board') drawOutline(graphics, ENTRY_BOARD, true, false);
}

function getEntryTooltipLabel(scene) {
  const posted = normalizeSignboardNotices(scene.signboardNotices)
    .filter(Boolean)
    .map((notice) => {
      const action = SIGNBOARD_ACTIONS.find((entry) => entry.key === notice.action);
      return notice.action === 'repair-complete'
        ? `${action?.label || ''}：${getRepairNoticeSubject(scene, notice)}`
        : `${action?.label || ''}：${notice.category}`;
    });
  return posted.length ? `看板·${posted.join(' / ')}` : '看板·张贴求购售卖信息';
}

function setEntryTooltip(scene, label, pointer) {
  const background = scene.signboardTooltipBackground;
  const text = scene.signboardTooltipText;
  text.setText(label);
  const width = Math.max(136, text.width + 26);
  background.clear();
  background.fillStyle(COLORS.ink, 0.94).fillRoundedRect(0, 0, width, 34, 3);
  background.lineStyle(1, COLORS.amber, 0.9).strokeRoundedRect(0, 0, width, 34, 3);
  background.setPosition(Math.min(W - width - 6, Math.max(6, pointer.x + 14)), Math.min(H - 39, pointer.y + 13));
  text.setPosition(background.x + 13, background.y + 7);
  background.setVisible(true);
  text.setVisible(true);
}

export function createSignboardEntry(scene) {
  const layer = scene.add.container(0, 0).setDepth(12);
  scene.signboardEntryLayer = layer;
  scene.signboardEntryHighlight = scene.add.graphics().setDepth(14);
  layer.add(scene.signboardEntryHighlight);
  scene.signboardTooltipBackground = scene.add.graphics().setDepth(15).setVisible(false);
  scene.signboardTooltipText = scene.add.text(0, 0, '', {
    fontFamily: FONT, fontSize: '13px', color: '#e8e0cd',
  }).setDepth(16).setVisible(false);
  layer.add([scene.signboardTooltipBackground, scene.signboardTooltipText]);

  const board = makePolygonZone(scene, layer, ENTRY_BOARD, 0, {
    pointerover: (pointer) => {
      scene.input.setDefaultCursor('pointer');
      drawEntryHover(scene, 'board');
      setEntryTooltip(scene, getEntryTooltipLabel(scene), pointer);
    },
    pointermove: (pointer) => setEntryTooltip(scene, getEntryTooltipLabel(scene), pointer),
    pointerout: () => {
      scene.input.setDefaultCursor('default');
      drawEntryHover(scene, null);
      scene.signboardTooltipBackground.setVisible(false);
      scene.signboardTooltipText.setVisible(false);
    },
    pointerdown: () => openSignboardBoard(scene),
  });
  board.setName('signboard-entry-board');
}

export function openSignboardBoard(scene, paperIndex = null) {
  if (scene.signboardModalLayer) {
    if (paperIndex === null || paperIndex === undefined) return;
    scene.signboardSelectedPaper = paperIndex;
    scene.signboardDraft = { ...(scene.signboardNotices[paperIndex] || {}) };
    renderSignboardModal(scene);
    return;
  }
  scene.signboardSelectedPaper = Number.isInteger(paperIndex) ? paperIndex : null;
  scene.signboardDraft = Number.isInteger(paperIndex)
    ? { ...(scene.signboardNotices[paperIndex] || {}) }
    : null;
  const fullscreenButton = document.getElementById('fullscreen-toggle');
  scene.signboardFullscreenButton = fullscreenButton;
  scene.signboardFullscreenButtonWasHidden = fullscreenButton?.hidden;
  if (fullscreenButton) fullscreenButton.hidden = true;
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => restoreFullscreenButton(scene));
  scene.signboardEntryLayer?.setVisible(false);
  renderSignboardModal(scene);
}

function restoreFullscreenButton(scene) {
  if (scene.signboardFullscreenButton && scene.signboardFullscreenButtonWasHidden !== undefined) {
    scene.signboardFullscreenButton.hidden = scene.signboardFullscreenButtonWasHidden;
  }
  scene.signboardFullscreenButton = null;
  scene.signboardFullscreenButtonWasHidden = undefined;
}

export function closeSignboardBoard(scene) {
  scene.signboardModalLayer?.destroy(true);
  scene.signboardModalLayer = null;
  scene.signboardSelectedPaper = null;
  scene.signboardDraft = null;
  scene.signboardEntryLayer?.setVisible(true);
  scene.input.setDefaultCursor('default');
  restoreFullscreenButton(scene);
}

function renderSignboardModal(scene) {
  scene.signboardModalLayer?.destroy(true);
  const layer = scene.add.container(0, 0).setDepth(100);
  scene.signboardModalLayer = layer;

  const backdrop = scene.add.rectangle(W / 2, H / 2, W, H, 0x080605, 0.2).setInteractive();
  backdrop.on('pointerdown', () => closeSignboardBoard(scene));
  layer.add(backdrop);
  const panelInput = scene.add.zone(W / 2, H / 2, 880, 540).setInteractive();
  layer.add(panelInput);
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x000000, 0.42).fillRoundedRect(208, 98, 880, 540, 4);
  layer.add(shadow);
  const panel = scene.add.graphics();
  panel.fillStyle(COLORS.ink, 0.98).fillRoundedRect(200, 90, 880, 540, 4);
  panel.lineStyle(3, COLORS.line, 0.98).strokeRoundedRect(200, 90, 880, 540, 4);
  panel.lineStyle(1, 0xc49b63, 0.8).strokeRoundedRect(207, 97, 866, 526, 3);
  layer.add(panel);

  addText(scene, layer, 226, 108, '檐下看板', 25, COLORS.paper, { fontStyle: 'bold' });
  addText(scene, layer, 226, 144, '点一张纸，选择张贴内容。', 14, COLORS.muted);
  const closeArt = scene.add.graphics();
  closeArt.fillStyle(COLORS.panelSoft, 0.97).fillRect(1034, 104, 34, 34);
  closeArt.lineStyle(1, COLORS.line, 1).strokeRect(1034, 104, 34, 34);
  layer.add(closeArt);
  addText(scene, layer, 1042, 104, '×', 26, COLORS.paper, { fontStyle: 'bold' });
  addButtonZone(scene, layer, 1034, 104, 34, 34, () => closeSignboardBoard(scene));

  const boardImage = scene.add.image(BOARD_ART.x, BOARD_ART.y, 'signboard-frame')
    .setDisplaySize(BOARD_ART.width, BOARD_ART.height);
  layer.add(boardImage);

  const framePolygon = mapBoardPolygon(FRAME_POLYGON);
  const paperPolygons = PAPER_POLYGONS.map(mapBoardPolygon);
  const outlines = scene.add.graphics();
  layer.add(outlines);
  const hovered = { value: null };
  const redrawOutlines = () => {
    outlines.clear();
    if (hovered.value === 'frame') drawOutline(outlines, framePolygon, true, false);
    paperPolygons.forEach((points, index) => {
      if (hovered.value === index || scene.signboardSelectedPaper === index) {
        drawOutline(outlines, points, hovered.value === index, false);
      }
    });
  };
  const frameZone = makePolygonZone(scene, layer, framePolygon, 0, {
    pointerover: () => { hovered.value = 'frame'; redrawOutlines(); scene.input.setDefaultCursor('pointer'); },
    pointerout: () => { hovered.value = null; redrawOutlines(); scene.input.setDefaultCursor('default'); },
  });
  frameZone.setName('signboard-modal-frame');
  paperPolygons.forEach((points, index) => {
    const zone = makePolygonZone(scene, layer, points, index + 1, {
      pointerover: () => { hovered.value = index; redrawOutlines(); scene.input.setDefaultCursor('pointer'); },
      pointerout: () => { hovered.value = null; redrawOutlines(); scene.input.setDefaultCursor('default'); },
      pointerdown: () => {
        scene.signboardSelectedPaper = index;
        scene.signboardDraft = { ...(scene.signboardNotices[index] || {}) };
        renderSignboardModal(scene);
      },
    });
    zone.setName(`signboard-modal-paper-${index}`);
  });

  scene.signboardNotices = scene.signboardNotices || [null, null];
  const selectedIndex = scene.signboardSelectedPaper;
  const shownNotices = [...scene.signboardNotices];
  if (Number.isInteger(selectedIndex)) {
    shownNotices[selectedIndex] = normalizeSignboardNotice(scene.signboardDraft) || scene.signboardDraft || null;
  }
  shownNotices.forEach((notice, index) => {
    if (notice?.action && (notice?.category || notice.action === 'repair-complete')) {
      drawPaperNotice(scene, layer, index, notice);
    }
  });
  redrawOutlines();

  addRect(scene, layer, 630, 145, 424, 440, COLORS.panel, 0.99, COLORS.line);
  addText(scene, layer, 650, 162, Number.isInteger(selectedIndex)
    ? `编辑${selectedIndex === 0 ? '左' : '右'}纸`
    : '选择告示纸', 22, COLORS.paper, { fontStyle: 'bold' });
  if (!Number.isInteger(selectedIndex)) {
    addText(scene, layer, 650, 202, '两张纸可分别张贴一条告示。', 15, COLORS.text);
    addText(scene, layer, 650, 232, '求购招来卖家，出售招来买家；修理完成可通知委托人。', 14, COLORS.muted);
    drawNoticeSummary(scene, layer, scene.signboardNotices);
    addText(scene, layer, 650, 438, '空纸不影响客流。', 14, COLORS.amber);
    addText(scene, layer, 650, 544, scene.phase === 'prep'
      ? '本次开门后，告示开始招徕顾客。'
      : '今日队列已生成，改动从下次开门生效。', 14, COLORS.mint);
    return;
  }

  addText(scene, layer, 650, 198, '告示方向', 14, COLORS.muted);
  const repairReady = scene.repairCommission?.status === 'ready'
    && Boolean(scene.repairCommission.itemInstanceId);
  const availableActions = SIGNBOARD_ACTIONS.filter((action) => (
    action.key !== 'repair-complete' || repairReady
  ));
  const actionWidth = availableActions.length === 3 ? 124 : 174;
  const actionGap = availableActions.length === 3 ? 6 : 8;
  availableActions.forEach((action, index) => {
    const x = 650 + index * (actionWidth + actionGap);
    const y = 215;
    drawChoiceCard(scene, layer, x, y, actionWidth, 54,
      scene.signboardDraft?.action === action.key, () => {
        scene.signboardDraft = action.key === 'repair-complete'
          ? { action: action.key, commissionItemId: scene.repairCommission.itemInstanceId }
          : { action: action.key, ...(scene.signboardDraft?.category
            ? { category: scene.signboardDraft.category }
            : {}) };
        renderSignboardModal(scene);
      });
    addFittedImage(scene, layer, action.asset, x + actionWidth / 2, y + 27, 112, 38);
    addButtonZone(scene, layer, x, y, actionWidth, 54, () => {
      scene.signboardDraft = action.key === 'repair-complete'
        ? { action: action.key, commissionItemId: scene.repairCommission.itemInstanceId }
        : { action: action.key, ...(scene.signboardDraft?.category
          ? { category: scene.signboardDraft.category }
          : {}) };
      renderSignboardModal(scene);
    });
  });
  if (scene.signboardDraft?.action === 'repair-complete') {
    const notice = normalizeSignboardNotice(scene.signboardDraft);
    addText(scene, layer, 650, 294,
      `张贴后，本次开门会通知${getRepairNoticeSubject(scene, notice)}来取件。`, 14, COLORS.mint,
      { wordWrap: { width: 370 } });
  } else {
    addText(scene, layer, 650, 282, '告示品类', 14, COLORS.muted);
    SIGNBOARD_CATEGORIES.forEach((category, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = 650 + column * 182;
      const y = 306 + row * 43;
      drawChoiceCard(scene, layer, x, y, 174, 37,
        scene.signboardDraft?.category === category.key, () => {
          scene.signboardDraft = { ...scene.signboardDraft, category: category.key };
          renderSignboardModal(scene);
        });
      addFittedImage(scene, layer, category.asset, x + 87, y + 18, 148, 32);
      addButtonZone(scene, layer, x, y, 174, 37, () => {
        scene.signboardDraft = { ...scene.signboardDraft, category: category.key };
        renderSignboardModal(scene);
      });
    });
  }

  const draftNotice = normalizeSignboardNotice(scene.signboardDraft);
  const ready = Boolean(draftNotice && (draftNotice.action !== 'repair-complete'
    || (repairReady && draftNotice.commissionItemId === scene.repairCommission.itemInstanceId)));
  const applyY = 486;
  drawActionButton(scene, layer, 650, applyY, 220, 42, ready);
  addText(scene, layer, 760, applyY + 8, '贴上告示', 16, ready ? COLORS.paper : COLORS.muted,
    { fontStyle: 'bold', align: 'center' }).setOrigin(0.5, 0);
  addButtonZone(scene, layer, 650, applyY, 220, 42, () => {
    const notice = normalizeSignboardNotice(scene.signboardDraft);
    if (notice?.action === 'repair-complete'
      && (!repairReady || notice.commissionItemId !== scene.repairCommission.itemInstanceId)) {
      return scene.showToast('修理委托状态已变化 · 无法张贴完成告示', 1600);
    }
    if (!notice) {
      return scene.showToast('先选告示方向和品类', 1400);
    }
    scene.signboardNotices[selectedIndex] = notice;
    scene.saveGameState();
    scene.showToast(notice.action === 'repair-complete'
      ? `修理完成告示已贴好 · 本次开门会通知${getRepairNoticeSubject(scene, notice)}来取件`
      : '告示已贴好 · 下次开门开始招徕顾客', 1600);
    renderSignboardModal(scene);
  }).setVisible(ready);
  if (!ready) {
    const disabledZone = scene.add.zone(650, applyY, 220, 42).setOrigin(0).setInteractive();
    disabledZone.on('pointerdown', () => scene.showToast('先选告示方向和品类', 1400));
    layer.add(disabledZone);
  }
  const hasNotice = Boolean(scene.signboardNotices[selectedIndex]);
  drawActionButton(scene, layer, 882, applyY, 152, 42, hasNotice);
  addText(scene, layer, 958, applyY + 8, '撕下', 16, hasNotice ? COLORS.paper : COLORS.muted,
    { fontStyle: 'bold', align: 'center' }).setOrigin(0.5, 0);
  const removeZone = addButtonZone(scene, layer, 882, applyY, 152, 42, () => {
    scene.signboardNotices[selectedIndex] = null;
    scene.signboardDraft = {};
    scene.saveGameState();
    renderSignboardModal(scene);
  });
  removeZone.setVisible(hasNotice);
  if (!hasNotice) {
    const emptyZone = scene.add.zone(882, applyY, 152, 42).setOrigin(0).setInteractive();
    emptyZone.on('pointerdown', () => scene.showToast('这张纸目前是空的', 1200));
    layer.add(emptyZone);
  }
  addText(scene, layer, 650, 544, scene.phase === 'prep'
    ? '现在贴好，本次开门就会生效。'
    : '今日来客已经排定，改动从下次开门生效。', 13, COLORS.mint);
}

function drawChoiceCard(scene, layer, x, y, width, height, selected, _onClick) {
  const graphics = scene.add.graphics();
  graphics.fillStyle(selected ? 0xf1dfad : COLORS.paper, 0.98).fillRect(x, y, width, height);
  graphics.lineStyle(selected ? 3 : 1, selected ? COLORS.amber : 0x8a6c45, selected ? 0.98 : 0.88)
    .strokeRect(x + 1, y + 1, width - 2, height - 2);
  if (selected) graphics.lineStyle(1, 0xffe6b4, 0.78).strokeRect(x + 5, y + 5, width - 10, height - 10);
  layer.add(graphics);
}

function drawActionButton(scene, layer, x, y, width, height, emphasized) {
  const graphics = scene.add.graphics();
  graphics.fillStyle(emphasized ? 0x39291b : 0x171210, 0.98).fillRect(x, y, width, height);
  graphics.lineStyle(emphasized ? 2 : 1, emphasized ? COLORS.amber : COLORS.line, 0.95)
    .strokeRect(x + 1, y + 1, width - 2, height - 2);
  layer.add(graphics);
}

function drawPaperNotice(scene, layer, index, notice) {
  const isLeft = index === 0;
  const action = SIGNBOARD_ACTIONS.find((entry) => entry.key === notice.action);
  if (notice.action === 'repair-complete') {
    const rotation = isLeft ? -0.055 : 0.035;
    const point = mapBoardPoint(isLeft ? { x: 486, y: 365 } : { x: 815, y: 485 });
    const label = mapBoardPoint(isLeft ? { x: 486, y: 475 } : { x: 815, y: 620 });
    const [requester, itemName] = getRepairNoticeSubject(scene, notice).split(' · ');
    addFittedImage(scene, layer, action.asset, point.x, point.y, isLeft ? 118 : 100, 46, rotation);
    addText(scene, layer, label.x, label.y, `${requester}\n${itemName}`, 9, COLORS.ink,
      { fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setRotation(rotation);
    return;
  }
  const category = SIGNBOARD_CATEGORIES.find((entry) => entry.key === notice.category);
  if (!action || !category) return;
  const scale = BOARD_ART.width / 700;
  const addScaled = (key, x, y, width, height, rotation) => addFittedImage(
    scene,
    layer,
    key,
    BOARD_ART.x + (x - 380) * scale,
    BOARD_ART.y + (y - 387) * scale,
    width * scale,
    height * scale,
    rotation,
  );
  if (isLeft) {
    addScaled(action.asset, 301, 331, 118, 62, -0.055);
    addScaled(category.asset, 301, 408, 186, 58, -0.055);
  } else {
    addScaled(action.asset, 477, 397, 100, 54, 0.035);
    addScaled(category.asset, 477, 462, 148, 48, 0.035);
  }
}

function drawNoticeSummary(scene, layer, notices) {
  const labels = ['左纸', '右纸'];
  notices.forEach((notice, index) => {
    const y = 274 + index * 72;
    addRect(scene, layer, 650, y, 384, 52, COLORS.panelSoft, 0.96, COLORS.line);
    if (!notice) return addText(scene, layer, 666, y + 16, `${labels[index]} · 空`, 15, COLORS.muted);
    const action = SIGNBOARD_ACTIONS.find((entry) => entry.key === notice.action);
    const subject = notice.action === 'repair-complete'
      ? getRepairNoticeSubject(scene, notice)
      : notice.category;
    addText(scene, layer, 666, y + 16, `${labels[index]} · ${action?.label || ''} ${subject}`, 15, COLORS.paper);
  });
}
