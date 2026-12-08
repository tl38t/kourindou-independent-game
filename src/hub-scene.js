import Phaser from 'phaser';
import { assetUrl } from './asset-url.js';

const W = 1280;
const H = 720;
const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", monospace';
const BUILDING_OUTLINE_PADDING = 12;
const SHOP_HIT_POINTS = [
  [70, 192], [102, 174], [170, 144], [305, 92], [455, 32],
  [472, 36], [489, 47], [506, 62], [524, 81], [541, 103],
  [554, 127], [565, 153], [572, 181], [576, 211], [573, 239], [566, 266],
  [559, 286], [556, 316], [552, 346], [559, 369], [571, 386],
  [549, 401], [526, 416], [500, 431], [470, 447], [440, 461], [410, 474],
  [378, 484], [346, 490], [313, 491], [282, 482], [253, 468], [225, 452],
  [198, 438], [171, 424], [145, 409], [121, 392], [100, 374], [84, 355],
  [74, 333], [70, 310],
];
const WORKSHOP_HIT_POINTS = [
  [861, 136], [1239, 231], [1236, 258], [1228, 440], [1238, 460],
  [1217, 477], [1190, 482], [1168, 475], [1148, 459], [1134, 438],
  [1114, 422], [1088, 412], [1063, 407], [1040, 413], [1020, 430],
  [1001, 437], [984, 420], [965, 412], [942, 408], [921, 399],
  [900, 394], [881, 390], [868, 378], [868, 359], [882, 346],
  [896, 333], [902, 314], [899, 294], [883, 283], [869, 270],
  [869, 249], [861, 136],
];

export class HubScene extends Phaser.Scene {
  constructor() {
    super('hub');
  }

  preload() {
    this.load.image('courtyard-overview', assetUrl('backgrounds/hub/courtyard-overview.png'));
    this.load.image('hub-kourindou-layer', assetUrl('backgrounds/hub/layers/kourindou-16x9.png'));
    this.load.image('hub-workshop-layer', assetUrl('backgrounds/hub/layers/workshop-16x9.png'));
  }

  create(data = {}) {
    this.shopData = data.shopData || { loadSave: true };
    this.hoveredBuildings = new Set();
    this.add.image(W / 2, H / 2, 'courtyard-overview')
      .setDisplaySize(W, H)
      .setDepth(0);

    this.createBuildingTarget({
      id: 'kourindou',
      label: '香霖堂',
      sourceTexture: 'hub-kourindou-layer',
      outlineTexture: 'hub-kourindou-outline',
      hitPoints: SHOP_HIT_POINTS,
      tagX: 350,
      tagY: 535,
      room: 'shop',
    });
    this.createBuildingTarget({
      id: 'workshop',
      label: '工坊',
      sourceTexture: 'hub-workshop-layer',
      outlineTexture: 'hub-workshop-outline',
      hitPoints: WORKSHOP_HIT_POINTS,
      tagX: 1050,
      tagY: 112,
      room: 'workshop',
    });

    this.input.on('gameout', this.clearBuildingHover, this);

    this.enterShopKeyboard = () => this.enterBuilding('shop');
    this.input.keyboard.on('keydown-ENTER', this.enterShopKeyboard);
    this.input.keyboard.on('keydown-SPACE', this.enterShopKeyboard);
    this.input.keyboard.on('keydown-ESC', this.returnToTitle, this);
    this.input.on('pointerdown', () => this.game.canvas.focus({ preventScroll: true }));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard.off('keydown-ENTER', this.enterShopKeyboard);
      this.input.keyboard.off('keydown-SPACE', this.enterShopKeyboard);
      this.input.keyboard.off('keydown-ESC', this.returnToTitle, this);
      this.input.off('gameout', this.clearBuildingHover, this);
    });

    this.game.canvas.setAttribute('aria-label', '据点总览。鼠标悬停香霖堂或工坊可查看入口高亮，点击进入对应场景；按回车进入香霖堂，按 Esc 返回主菜单。');
  }

  createBuildingTarget({ id, label, sourceTexture, outlineTexture, hitPoints, tagX, tagY, room }) {
    const outlineCanvas = this.createAlphaOutlineTexture(sourceTexture, outlineTexture);
    const scaleX = W / outlineCanvas.sourceWidth;
    const scaleY = H / outlineCanvas.sourceHeight;
    const outline = this.add.image(W / 2, H / 2, outlineTexture)
      .setDisplaySize(outlineCanvas.width * scaleX, outlineCanvas.height * scaleY)
      .setDepth(5)
      .setAlpha(0);

    const hitPolygon = new Phaser.Geom.Polygon(hitPoints);
    const zone = this.add.zone(0, 0, W, H).setOrigin(0).setDepth(8)
      .setInteractive(hitPolygon, Phaser.Geom.Polygon.Contains);
    zone.input.cursor = 'pointer';

    const tag = this.createLocationTag(label, tagX, tagY);
    zone.on('pointerover', () => this.setBuildingHovered(id, true));
    zone.on('pointerout', () => this.setBuildingHovered(id, false));
    zone.on('pointerdown', (pointer, _localX, _localY, event) => {
      if (pointer.button !== 0) return;
      event?.stopPropagation?.();
      this.enterBuilding(room);
    });

    this.buildingTargets ??= {};
    this.buildingTargets[id] = { outline, tag, zone, hitPolygon };
  }

  createLocationTag(label, x, y) {
    const width = label === '香霖堂' ? 166 : 126;
    const tag = this.add.container(x, y).setDepth(12).setVisible(false);
    const plate = this.add.graphics();
    plate.fillStyle(0x211a13, 0.93).fillRoundedRect(-width / 2, -17, width, 34, 6);
    plate.lineStyle(1, 0xb18a53, 0.95).strokeRoundedRect(-width / 2 + 0.5, -16.5, width - 1, 33, 6);
    const text = this.add.text(0, -8, `${label}  ·  点击进入`, {
      fontFamily: FONT,
      fontSize: '13px',
      color: '#f1e4c6',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0);
    tag.add([plate, text]);
    return tag;
  }

  createAlphaOutlineTexture(sourceTextureKey, textureKey) {
    const source = this.textures.get(sourceTextureKey).getSourceImage();
    const padding = BUILDING_OUTLINE_PADDING;
    const width = source.width + padding * 2;
    const height = source.height + padding * 2;

    if (!this.textures.exists(textureKey)) {
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = width;
      glowCanvas.height = height;
      const glowContext = glowCanvas.getContext('2d');
      glowContext.shadowColor = 'rgba(255, 217, 139, 0.9)';
      glowContext.shadowBlur = 5;
      glowContext.drawImage(source, padding, padding);
      glowContext.shadowBlur = 0;
      glowContext.globalCompositeOperation = 'destination-out';
      glowContext.drawImage(source, padding, padding);
      glowContext.globalCompositeOperation = 'source-in';
      glowContext.fillStyle = 'rgba(255, 217, 139, 0.56)';
      glowContext.fillRect(0, 0, width, height);

      const edgeCanvas = document.createElement('canvas');
      edgeCanvas.width = width;
      edgeCanvas.height = height;
      const edgeContext = edgeCanvas.getContext('2d');
      for (let index = 0; index < 16; index += 1) {
        const angle = (Math.PI * 2 * index) / 16;
        edgeContext.drawImage(
          source,
          padding + Math.cos(angle) * 2,
          padding + Math.sin(angle) * 2,
        );
      }
      edgeContext.globalCompositeOperation = 'destination-out';
      edgeContext.drawImage(source, padding, padding);
      edgeContext.globalCompositeOperation = 'source-in';
      edgeContext.fillStyle = 'rgba(255, 217, 139, 0.94)';
      edgeContext.fillRect(0, 0, width, height);

      const texture = this.textures.createCanvas(textureKey, width, height);
      const context = texture.getContext();
      context.drawImage(glowCanvas, 0, 0);
      context.drawImage(edgeCanvas, 0, 0);
      texture.refresh();
    }

    return { width, height, sourceWidth: source.width, sourceHeight: source.height };
  }

  setBuildingHovered(id, hovered) {
    const target = this.buildingTargets?.[id];
    if (!target) return;
    if (hovered) this.hoveredBuildings.add(id);
    else this.hoveredBuildings.delete(id);
    target.outline.setAlpha(hovered ? 1 : 0);
    target.tag.setVisible(hovered);
    this.input.setDefaultCursor(this.hoveredBuildings.size ? 'pointer' : 'default');
  }

  clearBuildingHover() {
    for (const id of this.hoveredBuildings) this.setBuildingHovered(id, false);
  }

  enterBuilding(initialRoom) {
    this.scene.start('shop', { ...this.shopData, initialRoom });
  }

  returnToTitle() {
    this.scene.start('title');
  }
}
