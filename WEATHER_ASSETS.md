# 天气背景状态

完整素材目录和项目路径见 [`ART_ASSETS.md`](ART_ASSETS.md)。

当前 `public/assets/backgrounds/weather/red-mist/` 有 6 张红雾异变内景：初期、中期、后期各有白昼和夜晚版本。它们只属于正式红雾异变阶段。

普通天气背景位于 `public/assets/backgrounds/weather/`：晴天 `clear-day.png`、阴天 `cloudy-day.png`、雨天 `rainy-day.png`；夜间统一使用 `clear-night.png`，不区分白天抽到的天气。

非红雾时，每天根据存档天气种子从晴、阴、雨三种天气中伪随机抽选，白天按天气切换对应背景，夜间统一切换到晴朗夜景。红雾状态默认关闭；异变开始后优先使用上述六张红雾背景。初、中、后期是本项目视觉分段，不是原作明确命名的章节阶段。
