import Phaser from 'phaser';
import { ShopScene } from './shop-scene.js';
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
  scene: [ShopScene],
});

game.canvas.setAttribute('aria-label', '香霖堂独立经营游戏。按 1、2、3 切换店铺、工坊、研究室，按 Esc 返回店铺。');
game.canvas.setAttribute('role', 'application');
game.canvas.setAttribute('tabindex', '0');

window.addEventListener('beforeunload', () => game.destroy(true));
