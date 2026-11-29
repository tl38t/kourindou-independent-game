# 天气与红雾背景素材

## 红雾异变背景（待用）

已保存六张阶段背景。文件目前只作为素材归档，尚未接入运行时。

| 阶段 | 时段 | 素材 |
|---|---|---|
| 初期 | 白昼 | `public/assets/weather/red-mist/red-mist-early-day.png` |
| 初期 | 夜晚 | `public/assets/weather/red-mist/red-mist-early-night.png` |
| 中期 | 白昼 | `public/assets/weather/red-mist/red-mist-mid-day.png` |
| 中期 | 夜晚 | `public/assets/weather/red-mist/red-mist-mid-night.png` |
| 后期 | 白昼 | `public/assets/weather/red-mist/red-mist-late-day.png` |
| 后期 | 夜晚 | `public/assets/weather/red-mist/red-mist-late-night.png` |

阶段名称是项目里的视觉分段，不表示原作有明确的三阶段命名。后期白昼图为当前候选，接入前可再确认窗外雾层是否需要保留更多景物轮廓。

## 天气选择规则（待实现）

- 红雾异变期间：根据异变进度阶段与昼夜，使用对应的固定红雾背景；不参与普通天气随机抽选。
- 红雾异变以外的时段：按游戏时间随机抽选天气，例如晴、阴、雨，并使用匹配时段的背景表现。
- 随机抽选的具体频率与天气权重尚未确定；接入逻辑时再定。

## 设定参考

原作文本描述红雾在夏日开始覆盖幻想乡，数日后浓度继续增加、阳光几乎被遮断；约半个月后，地表附近视野受阻且浓度分布不均。当前三阶段是依据这些描述做的项目视觉分段。