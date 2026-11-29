# UI 素材套件

界面材质沿用香霖堂场景的暖木、暗红棕、旧铜和像素描边。标题、店铺、房间、确认弹窗、夜间行动、议价和通知共用木框面板贴图；按钮边框由 Phaser 图形绘制，按实际按钮尺寸出边框，避免九宫格把木框拉出纹路。文字和状态仍由 Phaser 绘制。

| 素材 | 用途 | 处理方式 |
|---|---|---|
| `public/assets/ui/kourindou-title-bg.webp` | 标题主菜单背景 | 保留原像素场景 |
| `public/assets/ui/panel-frame-pixel.png` | 标题、普通信息面板、各类弹窗 | NineSlice，边角固定 |
| `public/assets/ui/button-frame-pixel.png` | 旧按钮画风参考 | 保留作视觉参考，当前按钮运行时使用 Phaser 图形绘制 |

贴图由 ImageGen 按游戏背景的像素画风生成。面板九宫格切边为 24 px；按钮悬停、选中和禁用状态使用对应的铜金色、纸色和灰棕色图形状态。
