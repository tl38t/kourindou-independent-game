import Phaser from 'phaser';
import { ShopScene } from './shop-scene.js';
import { TitleScene } from './title-scene.js';
import './style.css';

const WIDTH = 1280;
const HEIGHT = 720;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#10151b',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true,
  },
  scene: [TitleScene, ShopScene],
});

game.canvas.setAttribute('aria-label', '香霖堂奇货录主菜单。可继续游戏、开始新游戏或读取浏览器本地存档。');
game.canvas.setAttribute('role', 'application');
game.canvas.setAttribute('tabindex', '0');

window.addEventListener('beforeunload', () => game.destroy(true));
