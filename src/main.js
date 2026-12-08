import Phaser from 'phaser';
import { ShopScene } from './shop-scene.js';
import { TitleScene } from './title-scene.js';
import { HubScene } from './hub-scene.js';
import { TalismanDrawingScene } from './talisman-drawing-scene.js';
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
  scene: [TitleScene, HubScene, ShopScene, TalismanDrawingScene],
});

game.canvas.setAttribute('aria-label', '香霖堂奇货录主菜单。可继续游戏、开始新游戏或读取浏览器本地存档。');
game.canvas.setAttribute('role', 'application');
game.canvas.setAttribute('tabindex', '0');

const fullscreenButton = document.getElementById('fullscreen-toggle');
const updateFullscreenButton = () => {
  if (!fullscreenButton) return;
  const isFullscreen = Boolean(document.fullscreenElement);
  const label = isFullscreen ? '退出全屏' : '进入全屏';
  fullscreenButton.textContent = isFullscreen ? '退出全屏' : '⛶ 全屏';
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.title = label;
};

if (fullscreenButton) {
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) {
    fullscreenButton.hidden = true;
  } else {
    fullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        fullscreenButton.title = '此浏览器未允许全屏';
      }
    });
    document.addEventListener('fullscreenchange', updateFullscreenButton);
    updateFullscreenButton();
  }
}

window.addEventListener('beforeunload', () => game.destroy(true));
