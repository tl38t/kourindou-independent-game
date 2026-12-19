# 美术资源总索引

本文是项目运行时美术资源的唯一总目录。正式资源放在 `public/assets/` 并按用途分类；`outputs/` 保存生成过程、预览和检查图，不直接由游戏加载；`dist/` 与 `dist-pages/` 是构建产物，不作为编辑源。

## 场景与背景

| 场景 | 文件 | 状态与说明 |
|---|---|---|
| 香霖堂店内 | `public/assets/backgrounds/shop/kourindou-bg-counter-flush-left.webp` | 当前运行中的普通店内背景；画面里含固定的霖之助。 |
| 香霖堂店内候选 | `public/assets/backgrounds/shop/variants/kourindou-bg.png` | 未接入；含顾客和店主。 |
| 香霖堂店内候选 | `public/assets/backgrounds/shop/variants/kourindou-bg-empty.png` | 未接入；仍含固定店主。 |
| 香霖堂柜台候选 | `public/assets/backgrounds/shop/variants/kourindou-bg-counter-update.png` | 未接入的柜台版本。 |
| 香霖堂柜台候选 | `public/assets/backgrounds/shop/variants/kourindou-bg-counter-pixel.png` | 未接入的像素柜台版本。 |
| 标题背景 | `public/assets/backgrounds/title/kourindou-title-bg.webp` | 标题主菜单使用。 |
| 据点总览 | `public/assets/backgrounds/hub/courtyard-overview.png` | 标题菜单后的据点入口；香霖堂与工坊都能悬停和点击。 |
| 后院花圃图层 | `public/assets/backgrounds/garden/method-a/` | 土地页将据点总览作为背景，依次叠加空置耕地、未开垦地块荒草、作物与前景围栏；作物复用坐标来自 `plot_offsets_16x9.json`。 |
| 香霖堂对齐图层 | `public/assets/backgrounds/hub/layers/kourindou-16x9.png` | 1376×768 透明全画布图层，与据点总览同坐标；运行时从 alpha 生成悬停描边。 |
| 工坊对齐图层 | `public/assets/backgrounds/hub/layers/workshop-16x9.png` | 1376×768 透明全画布图层，与据点总览同坐标；运行时从 alpha 生成悬停描边。 |
| 香霖堂旧单体 | `public/assets/backgrounds/hub/kourindou-building-cutout.png` | 旧版单体素材；已由 16:9 对齐图层替代，不再由据点场景加载。 |
| 红雾异变 | `public/assets/backgrounds/weather/red-mist/red-mist-{early,mid,late}-{day,night}.png` | 6 张事件背景；按异变阶段和昼夜使用，正式异变开始前不显示。 |

### 已确认的背景缺口

- 普通天气目前只有一张普通店内背景；没有普通店内的雨天背景，也没有专门绘制的普通夜景背景。
- 红雾目录里的六张图是异变专用内景，不代表雨天，也不应替代普通雨天内景。
- 后院目前复用据点总览作为环境背景，花圃使用透明图层组装；没有独立绘制的工坊室内背景。
- 生成雨线或调暗普通背景不等于拥有雨天内景图。普通雨景资源补齐前，不把“小雨”当作已完成的背景状态。

## 角色

- `public/assets/npcs/`：顾客进店与离店立绘、妖怪猫、妖精、村民、狸妖、河童及特别来访者。
- `public/assets/npcs/reimu-walksheet.webp`：博丽灵梦顾客行走序列图。
- 运行时场景入口：`src/shop-scene.js`。

## 物品与机器

- `public/assets/items/footprints/`：按 1×1、1×2、2×1、2×2 占格尺寸拆分的物品图集。
- `public/assets/machines/kappa-salvage-furnace.webp`：河童回收炉独立素材。

## 界面素材

- `public/assets/ui/`：木框面板、按钮和菜单材质。
- `public/assets/ui/signboard/`：看板木框、求购/出售/修理完成标记、商品类别图标及 `manifest.json`。
- 细项和运行时用途见 [`UI_ASSETS.md`](UI_ASSETS.md)。

## 运行时入口

- `src/title-scene.js` 加载 `backgrounds/title/kourindou-title-bg.webp`；`src/hub-scene.js` 加载据点总览与香霖堂、工坊对齐图层，并分别从图层 alpha 生成外描边高亮。
- `src/shop-scene.js` 加载当前店内背景、红雾事件背景、NPC、物品与回收炉。
- `src/data/environment-cycle.js` 负责游戏日天气与时段选择。普通天气当前只随机晴朗或阴天；雨天背景缺失，尚不进入随机池。

## 生成与检查素材

`../outputs/` 中按用途保存工作文件：`item_spritesheets/`、`npc_spritesheets_whiteedge_clean/`、`signboard-calligraphy-v2/`、`signboard-modular-v1/` 和 `background-inspection/`。`01a22242-8c0f-7ad3-9420-d1f5024b5bf1/` 是表格工作输出，不属于运行时美术素材。确认采用的资源才复制到 `public/assets/`，并在本索引更新状态和运行时路径。
