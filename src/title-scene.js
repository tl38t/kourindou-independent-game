import Phaser from 'phaser';
import { assetUrl } from './asset-url.js';
import { ECONOMY } from './data/catalog.js';
import { readSavedGame, SAVE_KEY } from './data/save-storage.js';
import { createButtonSkin } from './ui/button-skin.js';

const W = 1280;
const H = 720;
const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", monospace';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  preload() {
    this.load.image('title-background', assetUrl('ui/kourindou-title-bg.webp'));
    this.load.image('ui-panel-pixel', assetUrl('ui/panel-frame-pixel.webp'));
  }

  create() {
    this.mobileMediaQuery = window.matchMedia?.('(orientation: landscape) and ((max-width: 959px) or (max-height: 539px))');
    this.mobileMode = this.mobileMediaQuery?.matches || false;
    if (this.mobileMediaQuery) {
      this.mobileModeChangeHandler = (event) => {
        if (event.matches !== this.mobileMode) this.scene.restart();
      };
      this.mobileMediaQuery.addEventListener('change', this.mobileModeChangeHandler);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.mobileMediaQuery?.removeEventListener('change', this.mobileModeChangeHandler);
      });
    }
    this.save = readSavedGame();
    this.modal = null;
    this.focusedMenuIndex = this.save ? 0 : 1;

    this.add.image(W / 2, H / 2, 'title-background').setDisplaySize(W, H).setDepth(0);
    this.add.rectangle(W / 2, H / 2, W, H, 0x070a0d, 0.24).setDepth(1);
    if (this.mobileMode) {
      this.createMobileMenu();
      this.game.canvas.setAttribute('aria-label', '香霖堂奇货录主菜单。可继续游戏、开始新游戏或读取浏览器本地存档。');
      this.input.keyboard.on('keydown', (event) => this.handleMenuKey(event));
      return;
    }
    this.add.rectangle(1018, H / 2, 524, H, 0x0b1015, 0.32).setDepth(2);
    const frame = this.add.graphics().setDepth(3);
    frame.lineStyle(1, 0xa8905e, 0.36).lineBetween(74, 104, 1206, 104);
    frame.lineStyle(1, 0x68716f, 0.3).lineBetween(74, 626, 1206, 626);

    this.add.text(120, 130, '森近霖之助的古董店', {
      fontFamily: FONT, fontSize: '15px', color: '#d7caa8',
    }).setDepth(4);
    this.add.text(120, 206, '幻想乡 · 山间旧店', {
      fontFamily: FONT, fontSize: '16px', color: '#e2b86f',
    }).setDepth(4);
    this.add.text(112, 252, '香霖堂奇货录', {
      fontFamily: FONT, fontSize: '48px', color: '#f1e8d4', fontStyle: 'bold',
      stroke: '#11171d', strokeThickness: 6,
    }).setDepth(4);
    this.add.text(120, 326, '外界旧物与幻想乡居民的买卖经营', {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd',
    }).setDepth(4);

    const chapter = this.add.graphics().setDepth(4);
    chapter.fillStyle(0x141a1e, 0.88).fillRect(120, 404, 192, 38);
    chapter.lineStyle(1, 0xa8905e, 0.9).strokeRect(120.5, 404.5, 191, 37);
    this.add.text(138, 414, '第一篇  ·  红雾异变', {
      fontFamily: FONT, fontSize: '13px', color: '#e2b86f',
    }).setDepth(5);

    this.drawMenuPanel();
    this.game.canvas.setAttribute('aria-label', '香霖堂奇货录主菜单。可继续游戏、开始新游戏或读取浏览器本地存档。');
    this.input.keyboard.on('keydown', (event) => this.handleMenuKey(event));
  }

  createMobileMenu() {
    this.add.rectangle(1018, H / 2, 524, H, 0x0b1015, 0.32).setDepth(2);
    const frame = this.add.graphics().setDepth(3);
    frame.lineStyle(1, 0xa8905e, 0.36).lineBetween(74, 104, 1206, 104);
    frame.lineStyle(1, 0x68716f, 0.3).lineBetween(74, 626, 1206, 626);

    this.add.text(120, 130, '森近霖之助的古董店', {
      fontFamily: FONT, fontSize: '20px', color: '#d7caa8',
    }).setDepth(4);
    this.add.text(120, 204, '幻想乡 · 山间旧店', {
      fontFamily: FONT, fontSize: '24px', color: '#e2b86f',
    }).setDepth(4);
    this.add.text(112, 252, '香霖堂奇货录', {
      fontFamily: FONT, fontSize: '56px', color: '#f1e8d4', fontStyle: 'bold',
      stroke: '#11171d', strokeThickness: 6,
    }).setDepth(4);
    this.add.text(120, 332, '外界旧物与幻想乡居民的买卖经营', {
      fontFamily: FONT, fontSize: '21px', color: '#e8e0cd',
    }).setDepth(4);

    const chapter = this.add.graphics().setDepth(4);
    chapter.fillStyle(0x141a1e, 0.88).fillRect(120, 404, 220, 42);
    chapter.lineStyle(1, 0xa8905e, 0.9).strokeRect(120.5, 404.5, 219, 41);
    this.add.text(138, 415, '第一篇  ·  红雾异变', {
      fontFamily: FONT, fontSize: '16px', color: '#e2b86f',
    }).setDepth(5);

    this.panelSkin(1000, 360, 530, 624, 5, true);
    this.add.text(770, 76, '主菜单', {
      fontFamily: FONT, fontSize: '32px', color: '#d7caa8', fontStyle: 'bold',
    }).setDepth(6);
    const startLine = this.save
      ? `自动存档 · 第 ${Number.isSafeInteger(this.save.day) ? this.save.day : ECONOMY.startingDay} 天`
      : '红雾异变篇 · 新游戏从第一天开始';
    this.add.text(772, 120, startLine, {
      fontFamily: FONT, fontSize: '18px', color: '#a8a798',
    }).setDepth(6);

    this.menuButtons = [];
    this.addMobileMenuButton({ id: 'continue', label: '继续游戏', description: '接着最近的自动存档继续经营',
      enabled: Boolean(this.save), x: 760, y: 172, action: () => this.continueGame() });
    this.addMobileMenuButton({ id: 'new', label: '开始新游戏', description: '从第一天开始经营香霖堂',
      enabled: true, x: 760, y: 276, action: () => this.requestNewGame() });
    this.addMobileMenuButton({ id: 'load', label: '读取存档', description: '查看并载入浏览器中的存档',
      enabled: true, x: 760, y: 380, action: () => this.openLoadMenu() });
    this.paintMenuButtons();

    const line = this.add.graphics().setDepth(6);
    line.lineStyle(1, 0x505b59, 0.78).lineBetween(770, 488, 1230, 488);
    this.add.text(772, 508, this.save ? this.getSaveCaption(this.save) : '尚无存档 · 新游戏将从第一天开始', {
      fontFamily: FONT, fontSize: '19px', color: this.save ? '#a5cbb6' : '#a8a798',
      wordWrap: { width: 460 },
    }).setDepth(6);
    this.add.text(772, 564, '存档保存在当前浏览器', {
      fontFamily: FONT, fontSize: '18px', color: '#777f7b',
    }).setDepth(6);
  }

  addMobileMenuButton({ id, label, description, enabled, x, y, action }) {
    const width = 460;
    const height = 92;
    const art = this.buttonSkin(x + width / 2, y + height / 2, width, height, 5);
    const title = this.add.text(x + 24, y + 10, label, {
      fontFamily: FONT, fontSize: '28px', color: '#e8e0cd', fontStyle: 'bold',
    }).setDepth(9);
    const detail = this.add.text(x + 24, y + 52, description, {
      fontFamily: FONT, fontSize: '20px', color: enabled ? '#a8a798' : '#707874',
    }).setDepth(9);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setDepth(10);
    if (enabled) {
      zone.setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        this.focusedMenuIndex = this.menuButtons.findIndex((button) => button.id === id);
        this.paintMenuButtons();
      });
      zone.on('pointerdown', action);
    }
    this.menuButtons.push({ id, enabled, art, title, detail, zone, action });
  }

  drawMenuPanel() {
    this.panelSkin(1000, 364, 420, 528, 5, true);
    this.add.text(819, 160, '主菜单', {
      fontFamily: FONT, fontSize: '25px', color: '#d7caa8', fontStyle: 'bold',
    }).setDepth(6);
    const startLine = this.save
      ? `自动存档 · 第 ${Number.isSafeInteger(this.save.day) ? this.save.day : ECONOMY.startingDay} 天`
      : '红雾异变篇 · 新游戏从第一天开始';
    this.add.text(820, 198, startLine, {
      fontFamily: FONT, fontSize: '13px', color: '#a8a798',
    }).setDepth(6);

    this.menuButtons = [];
    this.addMenuButton({
      id: 'continue', label: '继续游戏', description: '接着最近的自动存档继续经营',
      enabled: Boolean(this.save), x: 818, y: 238, action: () => this.continueGame(),
    });
    this.addMenuButton({
      id: 'new', label: '开始新游戏', description: '从第一天开始经营香霖堂',
      enabled: true, x: 818, y: 324, action: () => this.requestNewGame(),
    });
    this.addMenuButton({
      id: 'load', label: '读取存档', description: '查看并载入浏览器中的存档',
      enabled: true, x: 818, y: 410, action: () => this.openLoadMenu(),
    });
    this.paintMenuButtons();

    const line = this.add.graphics().setDepth(6);
    line.lineStyle(1, 0x505b59, 0.78).lineBetween(818, 500, 1168, 500);
    this.add.text(818, 520, this.save ? this.getSaveCaption(this.save) : '尚无存档 · 新游戏将从第一天开始', {
      fontFamily: FONT, fontSize: '11px', color: this.save ? '#a5cbb6' : '#a8a798',
      wordWrap: { width: 350 },
    }).setDepth(6);
    this.add.text(818, 563, '存档保存在当前浏览器', {
      fontFamily: FONT, fontSize: '11px', color: '#777f7b',
    }).setDepth(6);
  }

  addMenuButton({ id, label, description, enabled, x, y, action }) {
    const width = 350;
    const height = 66;
    const art = this.buttonSkin(x + width / 2, y + height / 2, width, height, 7);
    const title = this.add.text(x + 18, y + 11, label, {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd', fontStyle: 'bold',
    }).setDepth(9);
    const detail = this.add.text(x + 18, y + 35, description, {
      fontFamily: FONT, fontSize: '11px', color: enabled ? '#a8a798' : '#707874',
    }).setDepth(9);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setDepth(10);
    if (enabled) {
      zone.setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => {
        this.focusedMenuIndex = this.menuButtons.findIndex((button) => button.id === id);
        this.paintMenuButtons();
      });
      zone.on('pointerdown', action);
    }
    this.menuButtons.push({ id, enabled, art, title, detail, zone, action });
  }

  paintMenuButtons() {
    for (let index = 0; index < (this.menuButtons || []).length; index += 1) {
      const button = this.menuButtons[index];
      const focused = index === this.focusedMenuIndex && button.enabled;
      button.art.setTint(!button.enabled ? 0x8b8980 : focused ? 0xffefcb : 0xffffff)
        .setAlpha(button.enabled ? (focused ? 1 : 0.82) : 0.44);
      button.title.setColor(button.enabled ? '#e8e0cd' : '#858b85');
      if (!button.enabled) button.zone.disableInteractive();
    }
  }

  handleMenuKey(event) {
    if (event.key === 'Escape' && this.modal) {
      event.preventDefault();
      this.closeModal();
      return;
    }
    if (this.modal) {
      if (event.key === 'Enter' && this.modalPrimaryAction) {
        event.preventDefault();
        this.modalPrimaryAction();
      }
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      let index = this.focusedMenuIndex;
      for (let tries = 0; tries < this.menuButtons.length; tries += 1) {
        index = (index + direction + this.menuButtons.length) % this.menuButtons.length;
        if (this.menuButtons[index].enabled) {
          this.focusedMenuIndex = index;
          break;
        }
      }
      this.paintMenuButtons();
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      this.menuButtons[this.focusedMenuIndex]?.action();
    }
    if (event.key === '1' && this.save) this.continueGame();
    if (event.key === '2') this.requestNewGame();
    if (event.key === '3') this.openLoadMenu();
  }

  continueGame() {
    this.save = readSavedGame();
    if (!this.save) {
      this.refreshMenuState();
      return;
    }
    this.scene.start('shop', { loadSave: true });
  }

  requestNewGame() {
    this.save = readSavedGame();
    if (!this.save) {
      this.startNewGame();
      return;
    }
    this.openConfirmation({
      title: '开始新游戏？',
      body: '当前自动存档会被新游戏覆盖。若想保留进度，请先取消并选择“读取存档”。',
      confirmLabel: '覆盖并开始',
      onConfirm: () => this.startNewGame(),
    });
  }

  startNewGame() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ShopScene will attempt a fresh start as well; storage may be unavailable in private contexts.
    }
    this.scene.start('shop', { newGame: true });
  }

  openLoadMenu() {
    this.save = readSavedGame();
    const modal = this.openModal('读取存档');
    if (this.mobileMode) {
      if (!this.save) {
        this.addModalText(modal, 180, 270, '当前浏览器中没有可读取的存档。', 22, '#a8a798');
        this.addModalButton(modal, 526, 434, 228, 76, '返回', () => this.closeModal(), false);
        this.modalPrimaryAction = () => this.closeModal();
        return;
      }
      const save = this.save;
      const inventoryCount = save.items.filter((item) => ['player_inventory', 'display_case'].includes(item.state)).length;
      const day = Number.isSafeInteger(save.day) ? save.day : ECONOMY.startingDay;
      this.addModalPanel(modal, 164, 240, 952, 142);
      this.addModalText(modal, 198, 260, '自动存档  ·  1', 22, '#d7caa8');
      this.addModalText(modal, 198, 301, `第 ${day} 天    余额 ${Number(save.balance || 0).toLocaleString('zh-CN')} 文    物品 ${inventoryCount} 件`, 18, '#e8e0cd');
      this.addModalText(modal, 198, 340, this.formatSavedAt(save.savedAt), 16, '#a8a798');
      this.addModalButton(modal, 354, 432, 244, 78, '读取', () => this.continueGame(), true);
      this.addModalButton(modal, 682, 432, 244, 78, '返回', () => this.closeModal(), false);
      this.modalPrimaryAction = () => this.continueGame();
      return;
    }
    if (!this.save) {
      this.addModalText(modal, 398, 278, '当前浏览器中没有可读取的存档。', 15, '#a8a798');
      this.addModalButton(modal, 790, 432, 124, 48, '返回', () => this.closeModal(), false);
      this.modalPrimaryAction = () => this.closeModal();
      return;
    }

    const save = this.save;
    const inventoryCount = save.items.filter((item) => ['player_inventory', 'display_case'].includes(item.state)).length;
    const day = Number.isSafeInteger(save.day) ? save.day : ECONOMY.startingDay;
    this.addModalPanel(modal, 386, 260, 508, 132);
    this.addModalText(modal, 410, 280, '自动存档  ·  1', 16, '#d7caa8');
    this.addModalText(modal, 410, 314, `第 ${day} 天    余额 ${Number(save.balance || 0).toLocaleString('zh-CN')} 文    物品 ${inventoryCount} 件`, 13, '#e8e0cd');
    this.addModalText(modal, 410, 347, this.formatSavedAt(save.savedAt), 11, '#a8a798');
    this.addModalButton(modal, 638, 432, 124, 48, '读取', () => this.continueGame(), true);
    this.addModalButton(modal, 778, 432, 124, 48, '返回', () => this.closeModal(), false);
    this.modalPrimaryAction = () => this.continueGame();
  }

  openConfirmation({ title, body, confirmLabel, onConfirm }) {
    const modal = this.openModal(title);
    if (this.mobileMode) {
      this.addModalText(modal, 180, 266, body, 21, '#e8e0cd', { wordWrap: { width: 910 }, lineSpacing: 10 });
      this.addModalButton(modal, 300, 432, 368, 78, confirmLabel, () => {
        this.closeModal();
        onConfirm();
      }, true);
      this.addModalButton(modal, 714, 432, 264, 78, '返回', () => this.closeModal(), false);
      this.modalPrimaryAction = () => {
        this.closeModal();
        onConfirm();
      };
      return;
    }
    this.addModalText(modal, 392, 286, body, 14, '#e8e0cd', { wordWrap: { width: 490 }, lineSpacing: 8 });
    this.addModalButton(modal, 610, 426, 148, 50, confirmLabel, () => {
      this.closeModal();
      onConfirm();
    }, true);
    this.addModalButton(modal, 774, 426, 116, 50, '返回', () => this.closeModal(), false);
    this.modalPrimaryAction = () => {
      this.closeModal();
      onConfirm();
    };
  }

  openModal(title) {
    this.closeModal();
    const modal = this.add.container(0, 0).setDepth(30);
    modal.add(this.add.rectangle(W / 2, H / 2, W, H, 0x070a0d, 0.78).setInteractive());
    const panel = this.panelSkin(W / 2, H / 2, this.mobileMode ? 1100 : 620, this.mobileMode ? 500 : 336, 0, true);
    modal.add(panel);
    this.addModalText(modal, this.mobileMode ? 180 : 382, this.mobileMode ? 156 : 237, title,
      this.mobileMode ? 30 : 22, '#d7caa8', { fontStyle: 'bold' });
    this.modal = modal;
    this.modalPrimaryAction = null;
    return modal;
  }

  addModalPanel(modal, x, y, width, height) {
    const panel = this.panelSkin(x + width / 2, y + height / 2, width, height, 0, true).setAlpha(0.86);
    modal.add(panel);
  }

  addModalText(modal, x, y, value, size, color, extra = {}) {
    const text = this.add.text(x, y, value, {
      fontFamily: FONT, fontSize: `${size}px`, color, ...extra,
    });
    modal.add(text);
    return text;
  }

  addModalButton(modal, x, y, width, height, label, action, primary) {
    const art = this.buttonSkin(x + width / 2, y + height / 2, width, height);
    const text = this.add.text(x + width / 2, y + height / 2, label, {
      fontFamily: FONT, fontSize: this.mobileMode ? '21px' : '14px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const zone = this.add.zone(x, y, width, height).setOrigin(0)
      .setInteractive({ useHandCursor: true });
    const paint = (hover = false) => {
      art.setTint(primary ? (hover ? 0xffefca : 0xf1d9a6) : (hover ? 0xffefca : 0xffffff))
        .setAlpha(primary ? 1 : 0.82);
    };
    zone.on('pointerover', () => paint(true));
    zone.on('pointerout', () => paint(false));
    zone.on('pointerdown', action);
    modal.add([art, text, zone]);
  }

  panelSkin(x, y, width, height, depth = 0, centered = false) {
    return this.add.nineslice(
      x, y, 'ui-panel-pixel', undefined, width, height, 24, 24, 24, 24,
    ).setOrigin(centered ? 0.5 : 0).setDepth(depth);
  }

  buttonSkin(x, y, width, height, depth = 0) {
    return createButtonSkin(this, x, y, width, height, depth);
  }

  closeModal() {
    this.modal?.destroy(true);
    this.modal = null;
    this.modalPrimaryAction = null;
  }

  refreshMenuState() {
    this.scene.restart();
  }

  getSaveCaption(save) {
    const day = Number.isSafeInteger(save.day) ? save.day : ECONOMY.startingDay;
    return `自动存档 · 第 ${day} 天 · 最近保存 ${this.formatSavedAt(save.savedAt)}`;
  }

  formatSavedAt(value) {
    if (!value) return '保存时间未知';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '保存时间未知' : date.toLocaleString('zh-CN');
  }
}
