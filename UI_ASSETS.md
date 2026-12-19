# UI 素材套件

界面材质沿用香霖堂场景的暖木、暗红棕、旧铜和像素描边。完整资源位置见 [`ART_ASSETS.md`](ART_ASSETS.md)。标题、店铺、房间、确认弹窗、夜间行动、交易和通知共用木框面板贴图；按钮边框由 Phaser 图形绘制，按实际按钮尺寸绘制。文字和状态仍由 Phaser 绘制。

| 素材 | 状态 | 用途 |
|---|---|---|
| `public/assets/ui/panel-frame-pixel.webp` | 运行中 | 标题、普通信息面板、各类弹窗；NineSlice，边角固定 |
| `public/assets/ui/signboard/notice-board-frame.png` | 运行中 | 店铺窗边告示板木框 |
| `public/assets/ui/signboard/action-buy.png`、`action-sell.png`、`action-repair-complete.png` | 运行中 | 告示板求购、出售和修理完成标记；修理完成为参照现有字贴绘制的透明底毛笔字 |
| `public/assets/ui/signboard/category-*.png` | 运行中 | 告示板商品类别图标；完整名称与映射见同目录 `manifest.json` |
| `public/assets/ui/button-frame-pixel.png` | 参考稿 | 像素按钮边框参考；当前运行时按钮由 Phaser 绘制 |
| `public/assets/ui/button-action-lacquer.webp`、`button-compact-lacquer.webp` | 候选 | 漆木按钮贴图；当前未接入运行时 |
| `public/assets/ui/menu-button-lacquer.webp`、`menu-panel-lacquer.webp`、`popup-panel-lacquer.webp` | 候选 | 菜单与弹窗贴图；当前未接入运行时 |

标题背景单独归档于 `public/assets/backgrounds/title/`，不与 UI 控件贴图混放。面板九宫格切边为 24 px；按钮悬停、选中和禁用状态使用铜金色、纸色和灰棕色图形状态。
