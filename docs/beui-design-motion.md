# BeUI 设计与动效规范

采样日期为 2026-12-10。范围为 [beUI.dev](https://beui.dev/) 公开 Web React 目录。官方索引有 **205 个组件家族、243 个安装项**，包括 **194 个界面或可视化项、49 个音效项**。同一家族下可独立安装的变体各占一行。React Native 和 beUI Pro 有各自的目录。〔文档〕[公开注册表索引](https://beui.dev/r) · [接入文档](https://beui.dev/docs/ai-agents)

**来源标记** · 〔文档〕官方推荐值或组件说明 · 〔实测〕在 Chromium 读取元素 CSS 盒和计算样式，或实际操作演示 · 〔源码〕官方主题 CSS、注册表组件文件或演示用法 · 〔拾艺〕本次迁移决定及本仓库实现。实测默认采用 1280 × 720 CSS px 视口、深色主题和 16px 根字号。表中 Tailwind 的 rem 以该根字号换算。像素带小数表示浏览器布局精度。

## 1. 视觉语言

### V1 · 色值和状态

| 语义 | 浅色 | 深色 | 来源 |
| --- | --- | --- | --- |
| 页面 / 主文字 | `oklch(99% 0 0)` / `oklch(15% 0 0)` | `#151515` / `oklch(96% 0 0)` | 〔源码〕[theme.css][theme] · 〔实测〕[首页背景与标题][home] |
| 卡片 / 次级文字 | `oklch(97% 0 0)` / `oklch(50% 0 0)` | `#1c1c1c` / `oklch(62% 0 0)` | 〔源码〕[theme.css][theme] · 〔实测〕[Card 默认和 muted 演示][card-demo] |
| 主按钮底 / 字 | `#171717` / `#fafafa` | `#f5f5f5` / `#151515` | 〔源码〕[theme.css][theme] · 〔实测〕[Button Continue][button-demo] |
| 分隔线 / 强调边线 | `oklch(15% 0 0 / 6%)` / `oklch(15% 0 0 / 12%)` | `rgb(255 255 255 / 5%)` / `rgb(255 255 255 / 10%)` | 〔源码〕[theme.css][theme] · 〔实测〕[Card 常态边线][card-demo] |
| 强调底 / 字 | `oklch(72% 0.18 195)` / `oklch(15% 0 0)` | `oklch(80% 0.18 195)` / `#151515` | 〔源码〕[theme.css][theme] |
| 危险 / 成功 / 警告 / 荧光 | `oklch(62% 0.22 25)` / `oklch(70% 0.18 155)` / `oklch(78% 0.18 75)` / `oklch(80% 0.22 145)` | 继承左列四个值 | 〔源码〕[theme.css][theme] |
| 卡片变体 | outlined 用画布色及 1px 边框 · muted 用卡片色及透明边框 · 选中使用主色边线和 `0 0 0 1px var(--primary)` | 选中卡实测该阴影色为 `#f5f5f5`，普通卡外投影为 `none` | 〔源码〕[Card][card-code] · 〔实测〕[Card Signed contract 与 Invoice][card-demo] |

### V2 · 材质、圆角与阴影

| 表面 | 数值 | 来源 |
| --- | --- | --- |
| 实底控件 | Button 胶囊 `rounded-full`，高度为 32 / 40 / 48px，几何端部半径分别为 16 / 20 / 24px · 默认 `box-shadow: none`。Button 实测 CSS 半径序列化为 `1.67772e+07px`，绘制时按盒宽高裁定。 | 〔源码〕[Button][button-code] · 〔实测〕[Small、Medium、Large][button-demo] |
| 普通面板 | Card、Alert 圆角 16px · Prompt Input 外框圆角 24px、1px 边线。 | 〔源码〕[Card][card-code] · [Alert][alert] · [Prompt Input][prompt-code] · 〔实测〕[Card][card-demo] · [Prompt Input][prompt-demo] |
| 开关滑块阴影 | `0 4px 6px -1px rgb(0 0 0 / 10%)`、`0 2px 4px -2px rgb(0 0 0 / 10%)`。 | 〔实测〕[Switch 滑块][switch-demo] |
| `.glass` | 浅底 `oklch(99% 0 0 / 55%)`、深底 `rgb(28 28 28 / 55%)` · 1px 描边浅 `oklch(15% 0 0 / 8%)`、深 `rgb(255 255 255 / 8%)` · 背板 `blur(20px) saturate(160%)` · 内阴影 `0 1px 0 0 rgb(255 255 255 / 6%) inset`，外阴影 `0 24px 60px -24px rgb(0 0 0 / 45%)`。 | 〔源码〕[theme.css][theme] |
| `.glass-strong` / `.glass-thin` | strong `blur(16px)`，浅 `rgb(255 255 255 / 70%)`、深 `rgb(28 28 28 / 60%)`。thin `blur(12px)`，浅 `rgb(255 255 255 / 45%)`、深 `rgb(21 21 21 / 45%)`，描边沿用 `.glass` 的 1px 和 8% 色值。 | 〔源码〕[theme.css][theme] |

## 2. 组件核心交互

### I1 · 拾艺使用的模式

| 组件 | 触发 → 状态变化 | 验证来源 |
| --- | --- | --- |
| Button | 指针按下 → 缩至 0.97 · 释放 → 回到 1 · 点击、Enter 或 Space → 执行按钮动作。链接由 Enter 激活。 | 〔源码〕[Button / ButtonLink][button-code] · 〔文档〕[按压示例][guide] |
| Tabs | 点击或方向键 → 指示器移到目标并同步选中态。第一个 Pill 演示实测 ArrowRight 将 Overview 变为 Activity，并显示对应内容。 | 〔实测〕[Tabs][tabs-demo] · 〔源码〕[Tabs][tabs] |
| Card | 普通卡组合标题、内容和动作 · 可选卡按压到 0.985、选中显示 1px 主色阴影环和边框。 | 〔源码〕[Card][card-code] · 〔实测〕[卡片选中态][card-demo] |
| Input / Prompt Input | Input 聚焦显示外圈，校验改变描边与提示。Prompt Input 增长上限由行数决定 · 实测键入 `/` 显示命令列表，选中项由键盘或点击确认。 | 〔源码〕[Input][input] · [Prompt Input][prompt-code] · 〔实测〕[斜杠菜单][prompt-demo] |
| Switch | 点击或 Space → 在关与开之间切换，滑块从距左 4px 移到 24px，位移 20px · 按下时滑块比例 0.9。实测 Space 将 Enable notifications 从开切到关。 | 〔源码〕[Switch][switch] · 〔实测〕[Switch][switch-demo] |
| Collapsible / Alert | 点击标题 → 展开或收起内容。Alert 显示状态，带 dismiss 动作时可关闭。 | 〔源码〕[Collapsible][collapse] · [Alert][alert] |
| Modal / Streaming Response | Modal 打开层、收拢关闭，Esc 关闭并回到触发位置。Streaming Response 保持流式区域，结束后显示反馈、复制和来源。 | 〔源码〕[Center Morph Modal][modal] · [Streaming Response][stream] |

### I2 · 公开 Web 安装项逐项索引

每行给出触发与反馈，并附同一安装项的官方文档及源码。动效、布局列记录**可静态定位的代表性声明**，包含组件内子控件的值。它们的适用对象以同一行源码为准。布局列的多个尺寸可能属于不同元素。共享弹簧和缓动见第 3 节。源码中的 `rounded-full` 在索引记为「胶囊」，实际端部半径取决于该元素盒尺寸。音效列只列音频时长，视觉布局不适用。


#### 基础与动效

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `bookshelf` | 点击书脊抽出并翻转到封面，方向键浏览，Esc 放回。 | SPRING_MOUSE · 420ms，EASE_OUT · 500ms，EASE_OUT · 200ms，EASE_OUT | 宽 0px、内距 0px、圆角 2px、纵内距 12px、高 1px、最小高 0px、内距 20px | [文档](https://beui.dev/components/motion/bookshelf.md) · [源码](https://beui.dev/r/bookshelf/raw) |
| `dropdown-menu` | 点击触发器打开，移动焦点带动高亮，进入子菜单，可勾选或单选。 | SPRING_PANEL · 100ms | 方形 16px、方形 14px、横内距 12px、纵内距 6px、高 1px | [文档](https://beui.dev/components/motion/dropdown-menu.md) · [源码](https://beui.dev/r/dropdown-menu/raw) |
| `before-after-slider` | 拖动或点击分隔位置，方向键微调，触屏保留纵向滚动。 | SPRING_PRESS · SPRING_MOUSE · SPRING_GLIDE | 胶囊，半径随盒、横内距 10px、纵内距 4px、圆角 16px、方形 40px、方形 14px | [文档](https://beui.dev/components/motion/before-after-slider.md) · [源码](https://beui.dev/r/before-after-slider/raw) |
| `timeline` | 拖拽或轻甩事件轨道，选中项吸附到中心。 | k 120, c 24, m 1 | 圆角 24px、横内距 14px、横内距 8px、圆角 16px、间距 6px、纵内距 10px、高 8px、宽 1px、胶囊，半径随盒 | [文档](https://beui.dev/components/motion/timeline.md) · [源码](https://beui.dev/r/timeline/raw) |
| `alert` | 显示信息、成功、警告或错误，点击关闭按钮撤下提示。 | 位移进入 200ms / 退出 120ms，EASE_OUT · SPRING_PRESS · SPRING_LAYOUT · 120ms，EASE_OUT · 180ms，EASE_OUT · 200ms，EASE_OUT · 100ms，EASE_OUT · CSS 200ms | 圆角 16px、内距 16px、最小宽 0px、间距 12px、方形 16px、间距 8px、方形 32px、胶囊，半径随盒 | [文档](https://beui.dev/components/motion/alert.md) · [源码](https://beui.dev/r/alert/raw) |
| `collapsible` | 点击标题展开或收起内容，展开态更新图标和布局。 | SPRING_LAYOUT · 180ms / 120ms，EASE_OUT | 最小宽 0px、最小高 40px、间距 12px、圆角 16px、横内距 12px、纵内距 8px、方形 16px | [文档](https://beui.dev/components/motion/collapsible.md) · [源码](https://beui.dev/r/collapsible/raw) |
| `aspect-ratio` | 随 ratio 属性改变容器比例并重新裁切媒体。 | SPRING_LAYOUT | 最小宽 0px | [文档](https://beui.dev/components/motion/aspect-ratio.md) · [源码](https://beui.dev/r/aspect-ratio/raw) |
| `arc-picker` | 滚轮、拖动或方向键沿弧排列的选项移动，滚动时更新选中值。 | SPRING_LAYOUT · SPRING_GLIDE | 胶囊，半径随盒、横内距 12px、纵内距 4px、高 0px、宽 0px、最小宽 0px | [文档](https://beui.dev/components/motion/arc-picker.md) · [源码](https://beui.dev/r/arc-picker/raw) |
| `sortable-stack` | 拖排序手柄或用键盘移动项目，播报位置，支持撤销。 | SPRING_LAYOUT | 间距 12px、圆角 16px、内距 12px、方形 36px、胶囊，半径随盒、最小宽 0px、间距 6px、横内距 8px、纵内距 4px | [文档](https://beui.dev/components/motion/sortable-stack.md) · [源码](https://beui.dev/r/sortable-stack/raw) |
| `morphing-lightbox` | 点缩略图打开，滑动或方向键切图，缩放、平移、Esc 退出。 | SPRING_PRESS · SPRING_LAYOUT · 280ms，EASE_DRAWER · 100ms，EASE_OUT · 100ms / 180ms，EASE_OUT | 方形 40px、胶囊，半径随盒、间距 12px、圆角 16px、最小宽 0px、最小高 0px、内距 16px | [文档](https://beui.dev/components/motion/image-viewer.md) · [源码](https://beui.dev/r/morphing-lightbox/raw) |
| `date-range-picker` | 选择起止日期或单日，用日历网格或预设切换，可清空。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/date-range-picker.md) · [源码](https://beui.dev/r/date-range-picker/raw) |
| `card` | 普通卡呈现内容和操作，可选卡按压并切换选中轮廓。 | SPRING_PRESS · CSS 200ms | 间距 24px、纵内距 24px、间距 16px、纵内距 16px、横内距 24px、横内距 16px、圆角 16px、间距 6px、间距 8px | [文档](https://beui.dev/components/motion/card.md) · [源码](https://beui.dev/r/card/raw) |
| `color-picker` | 打开色块，拖动饱和度、亮度、色相及透明度，也能键入颜色数值。 | k 520, c 24, m 0.6 · 500ms，bounce 0.2 · SPRING_PRESS · SPRING_LAYOUT · SPRING_GLIDE · 120ms，EASE_OUT · 400ms，EASE_OUT，延迟 60ms · CSS 150ms | 最小宽 0px、最大宽 288px、间距 12px、内距 0px、方形 18px、胶囊，半径随盒、方形 40px、高 160px、高 14px、方形 36px | [文档](https://beui.dev/components/motion/color-picker.md) · [源码](https://beui.dev/r/color-picker/raw) |
| `color-selector` | 点击或用方向键切换色样，圆形选中框移动。 | SPRING_PRESS · SPRING_LAYOUT | 最小宽 0px、内距 0px、间距 12px、内距 4px、胶囊，半径随盒、方形 44px、方形 20px | [文档](https://beui.dev/components/motion/color-selector.md) · [源码](https://beui.dev/r/color-selector/raw) |
| `pagination` | 选择页码、上下页或省略号跳页，活动页胶囊移动。 | SPRING_LAYOUT · 120ms / 160ms，EASE_OUT · CSS 150ms | 高 32px、最小宽 32px、胶囊，半径随盒、横内距 8px、间距 2px、方形 16px | [文档](https://beui.dev/components/motion/pagination.md) · [源码](https://beui.dev/r/pagination/raw) |
| `avatar-group` | 悬停分开叠放头像并显示名字，点计数展开全部头像。 | SPRING_PRESS · SPRING_LAYOUT · 140ms，EASE_OUT · 180ms，EASE_OUT · 160ms，EASE_OUT | 方形 28px、方形 36px、方形 44px、胶囊，半径随盒 | [文档](https://beui.dev/components/motion/avatar-group.md) · [源码](https://beui.dev/r/avatar-group/raw) |
| `breadcrumb` | 点击层级返回上游，打开溢出菜单查看折叠路径。 | SPRING_LAYOUT · 200ms，EASE_OUT · CSS 150ms | 最小宽 0px、横间距 4px、纵间距 4px、间距 4px、最小高 32px、间距 6px、胶囊，半径随盒、横内距 12px、方形 32px、方形 16px | [文档](https://beui.dev/components/motion/breadcrumb.md) · [源码](https://beui.dev/r/breadcrumb/raw) |
| `tilt-card` | 指针移入时卡片倾转且反光跟随，离开后复位。 | SPRING_MOUSE | 圆角 16px | [文档](https://beui.dev/components/motion/tilt-card.md) · [源码](https://beui.dev/r/tilt-card/raw) |
| `button-metallic` | 悬停触发边框反光扫过，按下执行动作。 | 见运行时 | 胶囊，半径随盒、间距 8px | [文档](https://beui.dev/components/motion/button/metallic.md) · [源码](https://beui.dev/r/button-metallic/raw) |
| `button-base` | 点击或键盘激活，按下收缩，启用 ripple 时从触点扩散。 | SPRING_PRESS · 800ms，EASE_OUT | 高 32px、横内距 12px、间距 6px、胶囊，半径随盒、高 40px、横内距 20px、间距 8px、高 48px、横内距 24px、宽 32px | [文档](https://beui.dev/components/motion/button/base.md) · [源码](https://beui.dev/r/button-base/raw) |
| `button-stateful` | 激活后依次呈现等待、成功或失败，替换内容时调整宽度。 | SPRING_SWAP · 160ms，EASE_OUT · 150ms | 高 16px、宽 16px | [文档](https://beui.dev/components/motion/button/stateful.md) · [源码](https://beui.dev/r/button-stateful/raw) |
| `button-magnetic` | 指针靠近时按钮向指针偏移，离开后回弹。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/button/magnetic.md) · [源码](https://beui.dev/r/button-magnetic/raw) |
| `expanding-arrow-button` | 悬停或聚焦展开箭头区域，激活执行操作。 | SPRING_PRESS · SPRING_LAYOUT · 0ms / 100ms，EASE_OUT · 0ms / 180ms，EASE_OUT · 0ms / 120ms，EASE_OUT · 150ms / 240ms，EASE_OUT · 1100ms，linear | 高 64px、最小宽 288px、胶囊，半径随盒、内距 6px、高 28px、宽 20px、横内距 12px、横内距 32px、宽 24px、高 24px | [文档](https://beui.dev/components/motion/expanding-arrow-button/expanding-arrow.md) · [源码](https://beui.dev/r/expanding-arrow-button/raw) |
| `hold-action-button` | 按住让填充累积到完成，提前放开撤销进度。 | SPRING_PRESS · 150ms / 240ms，EASE_OUT · 1100ms，linear · 0ms / 120ms，EASE_OUT | 高 64px、最小宽 288px、横内距 32px、宽 24px、高 24px | [文档](https://beui.dev/components/motion/expanding-arrow-button/hold-action.md) · [源码](https://beui.dev/r/hold-action-button/raw) |
| `slide-action-button` | 将滑块拖到终点确认，未达终点松手回弹。 | SPRING_PRESS · SPRING_LAYOUT · 0ms / 150ms，EASE_OUT | 高 64px、宽 288px、圆角 22px、内距 4px、方形 56px、圆角 18px、方形 20px | [文档](https://beui.dev/components/motion/expanding-arrow-button/slide-action.md) · [源码](https://beui.dev/r/slide-action-button/raw) |
| `expandable-control` | 点击展开按钮或标签，露出文字或尾部操作。 | k 220, c 17, m 0.85 | 高 44px、最小宽 44px、胶囊，半径随盒、内距 4px、方形 36px、高 40px、纵内距 0px、宽 32px、宽 0px | [文档](https://beui.dev/components/motion/expandable-control.md) · [源码](https://beui.dev/r/expandable-control/raw) |
| `adaptive-stepper` | 减值或增值，数字滚动，到边界后调整控件布局。 | SPRING_PRESS · 600ms，cubic-bezier(0.22, 1.3, 0.71, 1) · 0ms / 150ms，EASE_OUT · 0ms / 120ms，EASE_OUT · 0ms / 180ms，EASE_OUT | 高 48px、宽 216px、内距 0px、胶囊，半径随盒、方形 20px、最小宽 0px、横内距 16px | [文档](https://beui.dev/components/motion/adaptive-stepper.md) · [源码](https://beui.dev/r/adaptive-stepper/raw) |
| `marquee` | 挂载后循环滚动，悬停暂停。 | 主题循环 30000ms，linear | 依内容/容器 | [文档](https://beui.dev/components/motion/marquee.md) · [源码](https://beui.dev/r/marquee/raw) |
| `tabs` | 点击或方向键切换选中项，指示器移位，溢出时可滚动。 | k 245, c 36, m 1.2 · SPRING_SWAP · 180ms，EASE_OUT | 间距 4px、胶囊，半径随盒、内距 4px、间距 0px、内距 2px、宽 36px、最小宽 0px、宽 40px、横内距 12px、最小高 44px | [文档](https://beui.dev/components/motion/tabs.md) · [源码](https://beui.dev/r/tabs/raw) |
| `switch` | 点击或 Space 切换开关，滑块移位，禁用态维持原值。 | k 800, c 80, m 4 · 600ms，延迟 200ms · CSS 200ms | 间距 12px、高 28px、宽 48px、横内距 4px、胶囊，半径随盒、高 20px、宽 20px、方形 20px | [文档](https://beui.dev/components/motion/switch.md) · [源码](https://beui.dev/r/switch/raw) |
| `input` | 输入和校验，错误显示提示及位移，成功绘制对勾。 | 450ms · 350ms，EASE_OUT · 200ms · CSS 200ms | 间距 6px、横内距 4px、高 44px、胶囊，半径随盒、高 20px、宽 20px、最小高 16px | [文档](https://beui.dev/components/motion/input.md) · [源码](https://beui.dev/r/input/raw) |
| `select` | 打开选项面板，键盘或指针移动高亮，提交选择后收起。 | 150ms，EASE_OUT · 120ms，EASE_OUT · 80ms，EASE_OUT · 120ms | 高 40px、间距 8px、横内距 16px、高 16px、宽 16px、最小宽 0px、内距 8px、高 14px、宽 14px | [文档](https://beui.dev/components/motion/select/default.md) · [源码](https://beui.dev/r/select/raw) |
| `select-morph` | 触发面变为选项面板，选择或退出后沿同一路径折回。 | SPRING_MORPH | 高 40px、间距 8px、横内距 16px、胶囊，半径随盒、高 16px、宽 16px、最小宽 0px、高 1px、内距 8px、高 14px | [文档](https://beui.dev/components/motion/select/morph.md) · [源码](https://beui.dev/r/select-morph/raw) |
| `combobox` | 键入过滤分组候选，通过键盘或点击提交所选项。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/combobox.md) · [源码](https://beui.dev/r/combobox/raw) |
| `multi-select` | 搜索并加入多个选项，删除标签可取消对应项。 | SPRING_SWAP · SPRING_LAYOUT · 160ms，EASE_OUT · 150ms，EASE_OUT · 180ms，EASE_OUT · 140ms，EASE_OUT · CSS 150ms | 最小高 44px、最小宽 208px、间距 8px、圆角 22px、横内距 10px、纵内距 6px、最小宽 0px、间距 6px、方形 16px、高 28px | [文档](https://beui.dev/components/motion/multi-select.md) · [源码](https://beui.dev/r/multi-select/raw) |
| `checkbox` | 选中、取消或呈现混合态，绘制相应标记。 | SPRING_PRESS · 160ms，EASE_OUT · 200ms / 300ms，EASE_OUT，延迟 40ms · CSS 200ms | 间距 12px、高 20px、宽 20px、圆角 6px、最小宽 0px、间距 2px | [文档](https://beui.dev/components/motion/checkbox.md) · [源码](https://beui.dev/r/checkbox/raw) |
| `radio` | 点击或方向键单选，圆点移动到目标。 | SPRING_PRESS · SPRING_LAYOUT · CSS 200ms | 间距 12px、高 20px、宽 20px、胶囊，半径随盒、最小宽 0px、间距 2px | [文档](https://beui.dev/components/motion/radio.md) · [源码](https://beui.dev/r/radio/raw) |
| `bottom-sheet` | 拉出底部面板，拖动切换吸附点或关闭。 | 500ms，EASE_DRAWER · 180ms，EASE_DRAWER | 横内距 16px、纵内距 4px、高 6px、宽 40px、胶囊，半径随盒 | [文档](https://beui.dev/components/motion/bottom-sheet.md) · [源码](https://beui.dev/r/bottom-sheet/raw) |
| `pull-to-refresh` | 向下拖动超过阈值并释放启动刷新，等待完成后复位。 | SPRING_SWAP · SPRING_PANEL · CSS 150ms | 高 36px、宽 36px、高 68px、间距 2px、高 16px、最小宽 96px | [文档](https://beui.dev/components/motion/pull-to-refresh.md) · [源码](https://beui.dev/r/pull-to-refresh/raw) |
| `shared-layout-bg` | 指针移过不同选项时共享底板跟随，离开后淡出。 | SPRING_LAYOUT | 圆角 16px | [文档](https://beui.dev/components/motion/shared-layout-bg.md) · [源码](https://beui.dev/r/shared-layout-bg/raw) |
| `bounce-sidebar` | 导航切换时选中圆点沿曲线移动到目标。 | k 280, c 18, m 0.3 | 间距 6px、高 6px、宽 6px、胶囊，半径随盒、最小高 36px、间距 8px、圆角 8px、横内距 8px | [文档](https://beui.dev/components/motion/bounce-sidebar.md) · [源码](https://beui.dev/r/bounce-sidebar/raw) |
| `animated-sidebar` | 展开/折叠嵌套导航，桌面切换图标栏，手机打开侧面板。 | SPRING_LAYOUT · 120ms | 最小宽 0px、圆角 16px、方形 40px、胶囊，半径随盒、宽 16px、间距 8px、内距 12px、最小高 0px、横内距 8px、纵内距 8px | [文档](https://beui.dev/components/motion/animated-sidebar.md) · [源码](https://beui.dev/r/animated-sidebar/raw) |
| `file-tree` | 用指针或键盘展开文件夹、沿树移动并选择项目。 | SPRING_SWAP · SPRING_LAYOUT · 300ms，EASE_OUT | 方形 16px、胶囊，半径随盒、高 36px、最小宽 0px、间距 8px、宽 1px、方形 14px | [文档](https://beui.dev/components/motion/file-tree.md) · [源码](https://beui.dev/r/file-tree/raw) |
| `preview-rail` | 悬停导航刻度放大相邻项并显示目标预览，点击跳转。 | SPRING_LAYOUT · 120ms，EASE_OUT · 0ms / 180ms，EASE_OUT | 圆角 16px、内距 16px、最小高 256px、最小高 320px、高 48px、宽 48px、宽 2px、高 2px、宽 24px、高 24px | [文档](https://beui.dev/components/motion/preview-rail.md) · [源码](https://beui.dev/r/preview-rail/raw) |
| `dock` | 在不同动作间移动选择，有效项底板跟随。 | SPRING_LAYOUT | 间距 6px、胶囊，半径随盒、横内距 8px、纵内距 4px、内距 0px、高 24px、宽 1px | [文档](https://beui.dev/components/motion/dock.md) · [源码](https://beui.dev/r/dock/raw) |
| `tooltip` | 指针悬停、键盘聚焦或点按显示标签，离开或关闭时隐藏。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/tooltip.md) · [源码](https://beui.dev/r/tooltip/raw) |
| `context-menu` | 右键或长按从指针点打开菜单，支持键盘搜索和勾选。 | SPRING_PANEL · 100ms，EASE_OUT · 80ms | 最小宽 224px、圆角 16px、内距 8px、间距 10px、高 16px、宽 16px、高 14px、宽 14px、横内距 12px、高 1px | [文档](https://beui.dev/components/motion/context-menu.md) · [源码](https://beui.dev/r/context-menu/raw) |
| `popover` | 点击或悬停触发器，面板经 SVG 滤镜从触发处展开。 | 150ms · 120ms | 方形 0px、内距 16px | [文档](https://beui.dev/components/motion/popover/gooey.md) · [源码](https://beui.dev/r/popover/raw) |
| `popover-morph` | 由靠近触发器的角落裁切展开，关闭时反向裁切。 | 0.26ms，bounce 0 · 200ms，EASE_OUT · 120ms | 依内容/容器 | [文档](https://beui.dev/components/motion/popover/morph.md) · [源码](https://beui.dev/r/popover-morph/raw) |
| `morphing-modal` | 打开面板并切换内部视图，容器改高且内容交叉淡入淡出。 | SPRING_PANEL · 150ms，EASE_OUT · 200ms，EASE_OUT · 180ms，EASE_OUT · 240ms，EASE_OUT · 140ms，EASE_OUT · 160ms，EASE_OUT | 圆角 16px、内距 20px | [文档](https://beui.dev/components/motion/morphing-modal.md) · [源码](https://beui.dev/r/morphing-modal/raw) |
| `center-morph-modal` | 打开时从中心向边缘展开，点击关闭或 Esc 收回中心。 | 展开 430ms / 收回 300ms，cubic-bezier(0.2, 0, 0.2, 1) · 430ms · 300ms · 100ms / 200ms，EASE_OUT · 100ms / 280ms，EASE_OUT · 140ms，EASE_OUT · 100ms，EASE_OUT · 120ms / 200ms，EASE_OUT，延迟 0ms / 160ms | 内距 16px、纵内距 32px、最大宽 416px、圆角 16px、高 32px、宽 32px、胶囊，半径随盒、高 16px、宽 16px | [文档](https://beui.dev/components/motion/center-morph-modal.md) · [源码](https://beui.dev/r/center-morph-modal/raw) |
| `text-scramble` | 受控文本更新后替换目标字符，完成时显示最终字符串。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/text-animation/text-scramble.md) · [源码](https://beui.dev/r/text-scramble/raw) |
| `chromatic-text-reveal` | 末尾词循环更换，每次由带色条扫出。 | 280ms，EASE_OUT · 360ms，EASE_OUT | 依内容/容器 | [文档](https://beui.dev/components/motion/text-animation/chromatic-reveal.md) · [源码](https://beui.dev/r/chromatic-text-reveal/raw) |
| `text-reveal` | 触发后按字或词上移、去模糊并显示。 | k 140, c 26, m 1.2 · 250ms，EASE_OUT · 700ms，EASE_OUT · 900ms，EASE_OUT | 依内容/容器 | [文档](https://beui.dev/components/motion/text-animation/reveal.md) · [源码](https://beui.dev/r/text-reveal/raw) |
| `text-shimmer` | 挂载后用渐变反复扫过字形。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/text-animation/shimmer.md) · [源码](https://beui.dev/r/text-shimmer/raw) |
| `text-cascade` | 旧字母下落，新字母按序进入。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/text-animation/cascade.md) · [源码](https://beui.dev/r/text-cascade/raw) |
| `digit-swap` | 值改变后按固定字符槽滚动数字，可重播。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/number/digit-swap.md) · [源码](https://beui.dev/r/digit-swap/raw) |
| `number-ticker` | 数字变化时各位滚轮错时转到目标。 | 默认 900ms，EASE_OUT · 退场上限 320ms | 依内容/容器 | [文档](https://beui.dev/components/motion/number/ticker.md) · [源码](https://beui.dev/r/number-ticker/raw) |
| `animated-number` | 进入视口后从起值变化至目标值。 | 默认 1200ms，EASE_OUT | 依内容/容器 | [文档](https://beui.dev/components/motion/number/animated.md) · [源码](https://beui.dev/r/animated-number/raw) |
| `animated-badge` | 状态改变时替换状态图标并触发脉冲。 | SPRING_SWAP · SPRING_LAYOUT · 140ms，EASE_OUT · 1600ms，EASE_IN_OUT · 1000ms，linear · CSS 300ms | 高 24px、间距 6px、横内距 8px、高 32px、间距 8px、横内距 12px、高 12px、宽 12px、高 14px、宽 14px | [文档](https://beui.dev/components/motion/animated-badge.md) · [源码](https://beui.dev/r/animated-badge/raw) |
| `action-swap-cascade` | 触发后文字按字母顺序滚动到新文案。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/action-swap/cascade.md) · [源码](https://beui.dev/r/action-swap-cascade/raw) |
| `action-swap-blur` | 触发后旧内容模糊淡出，新图标或文字进入。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/action-swap/blur.md) · [源码](https://beui.dev/r/action-swap-blur/raw) |
| `action-swap-roll` | 切换状态时新文字或图标由下方滚入。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/action-swap/roll.md) · [源码](https://beui.dev/r/action-swap-roll/raw) |
| `animated-toast-stack` | 提示由胶囊扩成卡片，指针展开列表，横划消除。 | 450ms，bounce 0.08 · 250ms，EASE_OUT · 120ms，EASE_OUT · 180ms，EASE_OUT，延迟 50ms · 220ms，EASE_OUT，延迟 50ms · 100ms，EASE_OUT · 150ms，EASE_OUT | 宽 352px | [文档](https://beui.dev/components/motion/animated-toast-stack.md) · [源码](https://beui.dev/r/animated-toast-stack/raw) |
| `theme-toggle` | 切换主题后全页用圆形、矩形或条带裁切揭示。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/theme-toggle.md) · [源码](https://beui.dev/r/theme-toggle/raw) |
| `wave-reveal` | 按下控件后从触点传播波形并切换到目标视图。 | SPRING_PRESS | 内距 1.5px、方形 112px、胶囊，半径随盒、方形 0px | [文档](https://beui.dev/components/motion/wave-reveal.md) · [源码](https://beui.dev/r/wave-reveal/raw) |
| `qr-code` | 显示或隐藏时沿选定顺序构建点阵，进行中再次触发会反向播放。 | 见运行时 | 圆角 16px | [文档](https://beui.dev/components/motion/qr-code.md) · [源码](https://beui.dev/r/qr-code/raw) |
| `bouncy-accordion` | 点击标题让条目展开并合上前一条，箭头翻转。 | 550ms，bounce 0.38 · 580ms，bounce 0.32 · 420ms，bounce 0.28 · 180ms，EASE_OUT | 最小高 54px、间距 16px、横内距 20px、圆角 14px、高 28px、宽 28px、最小宽 0px、高 24px、宽 24px、高 16px | [文档](https://beui.dev/components/motion/bouncy-accordion.md) · [源码](https://beui.dev/r/bouncy-accordion/raw) |
| `drawer` | 打开侧面板，从左或右进入，Esc 或关闭控件退出。 | 300ms，EASE_DRAWER · 200ms，EASE_OUT · 250ms，EASE_OUT · 150ms，EASE_OUT | 宽 320px | [文档](https://beui.dev/components/motion/drawer.md) · [源码](https://beui.dev/r/drawer/raw) |
| `smooth-scroll` | 滚轮或滚动命令由 Lenis 插值，输出位置、进度和速度。 | 默认 1200ms | 依内容/容器 | [文档](https://beui.dev/components/motion/scroll-animation/smooth-scroll.md) · [源码](https://beui.dev/r/smooth-scroll/raw) |
| `scroll-progress` | 滚动驱动进度条或环，填充随当前阅读比例变化。 | k 120, c 30, m 0.6 | 依内容/容器 | [文档](https://beui.dev/components/motion/scroll-animation/scroll-progress.md) · [源码](https://beui.dev/r/scroll-progress/raw) |
| `parallax` | 滚动经过内容时，按速度系数改变内容位移。 | k 120, c 30, m 0.6 | 依内容/容器 | [文档](https://beui.dev/components/motion/scroll-animation/parallax.md) · [源码](https://beui.dev/r/parallax/raw) |
| `scroll-to` | 点击按钮滚动至目标，减少动态效果模式直接定位。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/scroll-animation/scroll-to.md) · [源码](https://beui.dev/r/scroll-to/raw) |
| `scroll-reveal` | 内容进入视口后由偏移和模糊状态显示。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/scroll-animation/scroll-reveal.md) · [源码](https://beui.dev/r/scroll-reveal/raw) |
| `range-slider-inline` | 点击轨道或拖拽，内嵌标签保留，填充绕过覆盖位置。 | k 500, c 14, m 0.7 · SPRING_GLIDE | 高 40px、圆角 8px、方形 4px、胶囊，半径随盒、高 24px、宽 4px | [文档](https://beui.dev/components/motion/range-slider/inline.md) · [源码](https://beui.dev/r/range-slider-inline/raw) |
| `range-slider` | 点击、拖动或方向键改变档位，手柄落到刻度。 | k 500, c 14, m 0.7 · SPRING_GLIDE | 高 40px、圆角 8px、方形 4px、胶囊，半径随盒、高 24px、宽 4px | [文档](https://beui.dev/components/motion/range-slider/stepped.md) · [源码](https://beui.dev/r/range-slider/raw) |
| `range-slider-fluid` | 拖动或点选移动液面，标签的前景随填充覆盖而变色。 | SPRING_PRESS · SPRING_GLIDE | 高 48px、胶囊，半径随盒、横内距 20px | [文档](https://beui.dev/components/motion/range-slider/fluid.md) · [源码](https://beui.dev/r/range-slider-fluid/raw) |
| `range-slider-wave` | 拖动或方向键移动值，附近竖线随手柄起落。 | k 420, c 20, m 0.5 | 高 80px、间距 4px、高 56px、胶囊，半径随盒、圆角 16px | [文档](https://beui.dev/components/motion/range-slider/wave.md) · [源码](https://beui.dev/r/range-slider-wave/raw) |
| `range-slider-bubble` | 拖住手柄弹出数值气泡，气泡随速度变形，释放后复位。 | k 260, c 22, m 0.4 · SPRING_PRESS · SPRING_PANEL · SPRING_GLIDE · 120ms | 高 80px、横内距 20px、高 8px、胶囊，半径随盒、方形 20px、横内距 12px、纵内距 4px、方形 10px、圆角 3px | [文档](https://beui.dev/components/motion/range-slider/bubble.md) · [源码](https://beui.dev/r/range-slider-bubble/raw) |
| `range-slider-ruler` | 拖动刻度尺或快速划动，刻度带移动后吸附到指针。 | k 500, c 40, m 0.6 | 圆角 16px、间距 4px、高 48px、宽 1px、胶囊，半径随盒、高 28px、高 14px、高 36px、宽 3px | [文档](https://beui.dev/components/motion/range-slider/ruler.md) · [源码](https://beui.dev/r/range-slider-ruler/raw) |
| `wheel-picker` | 拖动、滚轮或方向键转动选项鼓，以最近刻度吸附。 | 见运行时 | 圆角 16px、高 0px、内距 0px、圆角 6px | [文档](https://beui.dev/components/motion/wheel-picker.md) · [源码](https://beui.dev/r/wheel-picker/raw) |
| `table` | 滚动虚拟列表，点标题排序，可选择行并拖动列改变宽度及顺序。 | 见运行时 | 横内距 16px、内距 40px | [文档](https://beui.dev/components/motion/table.md) · [源码](https://beui.dev/r/table/raw) |
| `table-editable` | 进入单元格编辑，通过边缘控件增加或删除行列。 | 见运行时 | 横内距 16px、内距 40px | [文档](https://beui.dev/components/motion/table.md) · [源码](https://beui.dev/r/table-editable/raw) |
| `table-async` | 滚近列表尾部加载下一页，首批请求时显示骨架。 | 见运行时 | 横内距 16px、内距 40px | [文档](https://beui.dev/components/motion/table.md) · [源码](https://beui.dev/r/table-async/raw) |
| `shader-background` | 渲染指定着色器并按帧更新，减少动态效果时冻结动态变体。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/motion/shader-background.md) · [源码](https://beui.dev/r/shader-background/raw) |
| `cylinder-carousel` | 拖、滚或按方向键转动环形卡片，松手后吸附。 | k 40, c 20, m 3 | 依内容/容器 | [文档](https://beui.dev/components/motion/cylinder-carousel.md) · [源码](https://beui.dev/r/cylinder-carousel/raw) |
| `loader` | 加载状态驱动所选循环图案，减少动态效果时使用透明度。 | 1400ms，EASE_IN_OUT | 胶囊，半径随盒 | [文档](https://beui.dev/components/motion/loader.md) · [源码](https://beui.dev/r/loader/raw) |

#### AI 交互

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `voice-orb` | 音频电平驱动球体和颜色，离开视口暂停。 | SPRING_GLIDE | 宽 256px、胶囊，半径随盒、内距 32px | [文档](https://beui.dev/components/agents/voice-orb.md) · [源码](https://beui.dev/r/voice-orb/raw) |
| `voice-note` | 点击麦克风展开记录，选择丢弃或发送。 | SPRING_PRESS · 200ms，EASE_OUT，延迟 80ms · 100ms，EASE_OUT · 150ms / 0ms · 1200ms，easeInOut | 高 40px、方形 40px、胶囊，半径随盒、方形 16px、内距 1px、间距 8px、横内距 19px、方形 32px、间距 6px、方形 6px | [文档](https://beui.dev/components/agents/voice-note.md) · [源码](https://beui.dev/r/voice-note/raw) |
| `context-meter` | 点击用量环查看分段及剩余空间，支持压缩操作。 | 120ms，EASE_OUT · 220ms，EASE_OUT · CSS 200ms | 高 32px、间距 6px、高 8px、胶囊，半径随盒、宽 2px、方形 16px、宽 288px、横内距 12px、间距 8px、最小宽 0px | [文档](https://beui.dev/components/agents/context-meter.md) · [源码](https://beui.dev/r/context-meter/raw) |
| `message-bubble` | 按语义呈现消息，长内容可展开，嵌入链接或按钮可用。 | k 520, c 27, m 0.52 · SPRING_SWAP · SPRING_LAYOUT · 120ms，EASE_OUT，延迟 40ms · 320ms，EASE_OUT · 120ms · 120ms，EASE_OUT · CSS 150ms | 最小宽 36px、圆角 16px、横内距 14px、纵内距 10px、圆角 0px、横内距 0px、纵内距 0px、间距 6px、间距 12px、高 28px | [文档](https://beui.dev/components/agents/message-bubble.md) · [源码](https://beui.dev/r/message-bubble/raw) |
| `message` | 新消息挂载时出现，分组、头像和元数据由调用方提供。 | k 480, c 32, m 0.62 · 120ms · 1050ms，EASE_OUT | 间距 8px、间距 6px、间距 16px、方形 28px、胶囊，半径随盒、最小宽 0px、最小高 20px、间距 4px、圆角 12px、横内距 10px | [文档](https://beui.dev/components/agents/message.md) · [源码](https://beui.dev/r/message/raw) |
| `message-scroller` | 流式输出自动跟随末尾，用户上滚时暂停，可跳回末尾。 | 140ms，EASE_OUT | 最小高 0px、宽 256px、宽 28px、纵内距 4px、方形 32px、胶囊，半径随盒、方形 16px | [文档](https://beui.dev/components/agents/message-scroller.md) · [源码](https://beui.dev/r/message-scroller/raw) |
| `prompt-input` | 输入触发自动增高，斜杠打开命令，支持发送和停止。 | 命令列表打开 180ms / 退出 120ms，EASE_OUT · SPRING_SWAP · SPRING_LAYOUT · 120ms，EASE_OUT · 100ms，EASE_OUT · 160ms，EASE_OUT · 150ms，EASE_OUT · 200ms，EASE_OUT | 圆角 24px、内距 8px、横内距 8px、最大高 240px、间距 10px、最小宽 0px、最小高 32px、间距 4px、宽 288px、高 32px | [文档](https://beui.dev/components/agents/prompt-input.md) · [源码](https://beui.dev/r/prompt-input/raw) |
| `todo-list` | 展开任务计划，任务状态变动时更新符号和完成计数。 | SPRING_SWAP · SPRING_LAYOUT · 240ms，EASE_OUT · 180ms，EASE_OUT · 200ms，EASE_OUT · 140ms，EASE_OUT · 280ms，EASE_OUT，延迟 60ms | 方形 24px、方形 22px、方形 16px、方形 20px、高 44px、间距 10px、圆角 16px、横内距 14px、最小宽 0px、方形 14px | [文档](https://beui.dev/components/agents/todo-list.md) · [源码](https://beui.dev/r/todo-list/raw) |
| `code-block` | 流式更新代码及行号，支持跟随输出、聚焦行和复制。 | SPRING_PRESS | 圆角 16px、高 40px、间距 10px、横内距 12px、方形 14px、最小宽 0px、间距 4px、方形 12px、方形 28px、胶囊，半径随盒 | [文档](https://beui.dev/components/agents/code-block.md) · [源码](https://beui.dev/r/code-block/raw) |
| `approval-card` | 选择批准项、填写文字或在审核步骤间移动。 | SPRING_SWAP · 200ms，EASE_OUT · 120ms，EASE_OUT · 140ms，EASE_OUT · 200ms，EASE_OUT，延迟 60ms | 间距 2px、最小高 36px、圆角 8px、横内距 6px、纵内距 4px、内距 2px、高 40px、胶囊，半径随盒、横内距 16px、间距 6px | [文档](https://beui.dev/components/agents/approval-card.md) · [源码](https://beui.dev/r/approval-card/raw) |
| `file-diff` | 展开文件变更，渐进显示变更行，支持跟随及完成后折叠。 | SPRING_PRESS · SPRING_SWAP · CSS 200ms · CSS 150ms | 间距 2px、方形 6px、圆角 2px、最小高 36px、间距 8px、胶囊，半径随盒、纵内距 4px、方形 16px、最小宽 0px、方形 14px | [文档](https://beui.dev/components/agents/file-diff.md) · [源码](https://beui.dev/r/file-diff/raw) |
| `tool-result` | 展开查看终端或响应，完成后折叠为摘要。 | SPRING_PRESS · SPRING_SWAP | 方形 16px、方形 12px、方形 28px、胶囊，半径随盒、最小高 36px、间距 8px、纵内距 4px、最小宽 0px、间距 4px、方形 14px | [文档](https://beui.dev/components/agents/tool-result.md) · [源码](https://beui.dev/r/tool-result/raw) |
| `streaming-response` | 在同一面板更新正文，完成后出现操作和来源摘要。 | SPRING_PRESS · SPRING_SWAP · 120ms / 220ms，EASE_OUT | 方形 28px、胶囊，半径随盒、间距 2px、方形 14px、最小高 28px、间距 8px、横内距 6px、方形 12px、圆角 16px、内距 8px | [文档](https://beui.dev/components/agents/streaming-response.md) · [源码](https://beui.dev/r/streaming-response/raw) |
| `image-generation` | 从排队转为逐步出图和完成，容器保留空间。 | SPRING_PRESS · 2400ms，EASE_IN_OUT · 0ms / 400ms，EASE_OUT · 400ms，EASE_OUT · 0ms / 250ms，EASE_OUT · 0ms / 150ms，EASE_OUT | 方形 14px、间距 2px、方形 4px、圆角 1px、最大宽 208px、圆角 16px、胶囊，半径随盒、横内距 8px、纵内距 2px、最小高 20px | [文档](https://beui.dev/components/agents/image-generation.md) · [源码](https://beui.dev/r/image-generation/raw) |
| `tool-approval` | 查看工具详情，选择允许一次、记住选择或拒绝。 | SPRING_PRESS · SPRING_SWAP · 120ms / 180ms，EASE_OUT · 120ms / 220ms，EASE_OUT | 圆角 8px、横内距 10px、纵内距 8px、圆角 16px、间距 12px、内距 16px、方形 32px、胶囊，半径随盒、方形 16px、最小宽 0px | [文档](https://beui.dev/components/agents/tool-approval.md) · [源码](https://beui.dev/r/tool-approval/raw) |
| `citations` | 选择引用标记，展开对应来源列表。 | SPRING_SWAP · SPRING_LAYOUT · 180ms，EASE_OUT · CSS 200ms | 最小宽 16px、胶囊，半径随盒、横内距 4px、纵内距 2px、方形 20px、方形 16px、圆角 4px、方形 14px、方形 24px、最小宽 0px | [文档](https://beui.dev/components/agents/citations.md) · [源码](https://beui.dev/r/citations/raw) |
| `agent-activity` | 随推理、搜索或工具状态新增活动项，可打开各项详情。 | SPRING_SWAP · SPRING_LAYOUT · 180ms，EASE_OUT | 高 28px、最小宽 0px、间距 6px、胶囊，半径随盒、方形 14px、纵内距 8px | [文档](https://beui.dev/components/agents/agent-activity.md) · [源码](https://beui.dev/r/agent-activity/raw) |
| `reasoning-text` | 推理过程中循环替换短句。 | SPRING_SWAP · 140ms，EASE_OUT · 300ms，EASE_OUT · 100ms，EASE_OUT · 120ms / 200ms，EASE_OUT | 间距 8px、方形 12px | [文档](https://beui.dev/components/agents/loading-states/reasoning-text.md) · [源码](https://beui.dev/r/reasoning-text/raw) |
| `thinking-shimmer` | 等待时让文字载入光带循环扫过。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/agents/loading-states/thinking-shimmer.md) · [源码](https://beui.dev/r/thinking-shimmer/raw) |
| `agent-progress` | 状态被更新时推进阶段和活动标识。 | 1550ms，EASE_IN_OUT | 间距 12px、方形 20px、间距 2px、圆角 1px | [文档](https://beui.dev/components/agents/loading-states/agent-progress.md) · [源码](https://beui.dev/r/agent-progress/raw) |
| `ai-sidebar` | 折叠侧栏，用键盘选择文件或项目，支持改名与移动。 | 见运行时 | 最小宽 0px、间距 2px、高 32px、圆角 8px | [文档](https://beui.dev/components/agents/ai-sidebar.md) · [源码](https://beui.dev/r/ai-sidebar/raw) |
| `chat-app` | 发送输入后呈现消息、流式进度及审批，可查看工具和来源。 | k 480, c 32, m 0.62 · k 520, c 27, m 0.52 · SPRING_SWAP · SPRING_LAYOUT · SPRING_PRESS · 180ms，EASE_OUT · 200ms，EASE_OUT · CSS 200ms · CSS 150ms | 最小高 0px、圆角 16px、高 28px、最小宽 0px、间距 6px、胶囊，半径随盒、方形 14px、纵内距 8px、间距 2px、高 32px | [文档](https://beui.dev/components/agents/chat-app.md) · [源码](https://beui.dev/r/chat-app/raw) |

#### 组合区块

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `infinite-masonry` | 滚近列表底部时加载下一批，按卡片高度布局。 | SPRING_PANEL · 200ms，EASE_OUT | 圆角 16px、内距 12px、高 12px、胶囊，半径随盒、高 8px、最小高 256px、横内距 24px、方形 32px、圆角 24px、最小高 144px | [文档](https://beui.dev/components/blocks/infinite-masonry.md) · [源码](https://beui.dev/r/infinite-masonry/raw) |
| `notification-stack` | 悬停、聚焦或点按展开堆叠，再收回摘要。 | SPRING_LAYOUT · 320ms，EASE_OUT · 260ms，EASE_OUT | 最小宽 0px、间距 6px、纵内距 16px、间距 12px、最大宽 352px、间距 8px、圆角 24px、横内距 20px、纵内距 32px、高 16px | [文档](https://beui.dev/components/blocks/notification-stack.md) · [源码](https://beui.dev/r/notification-stack/raw) |
| `project-folder` | 悬停或聚焦后文件扇开，点击展开全层内容并可关闭。 | SPRING_PRESS · SPRING_LAYOUT · 180ms | 最大宽 976px、间距 16px、方形 40px、胶囊，半径随盒、方形 16px、间距 12px、最大宽 160px、圆角 12px、高 224px、宽 288px | [文档](https://beui.dev/components/blocks/project-folder.md) · [源码](https://beui.dev/r/project-folder/raw) |
| `card-folder` | 抬起袋中的卡片，打开详情或使用单独的溢出操作。 | 300ms，bounce 0 · SPRING_PRESS · SPRING_LAYOUT · 280ms，EASE_IN_OUT · 160ms，EASE_OUT · 120ms | 宽 384px、圆角 16px、圆角 12px、最小宽 0px、纵内距 12px、方形 36px、胶囊，半径随盒、方形 16px、间距 14px、间距 2px | [文档](https://beui.dev/components/blocks/card-folder.md) · [源码](https://beui.dev/r/card-folder/raw) |
| `knockout-wheel` | 在环形赛程视图查看不同轮次和晋级。 | SPRING_PANEL · 180ms · 240ms · 300ms | 胶囊，半径随盒、最大宽 320px、最小宽 512px、最大宽 544px、圆角 16px、横内距 12px、纵内距 4px | [文档](https://beui.dev/components/blocks/knockout-bracket/knockout-wheel.md) · [源码](https://beui.dev/r/knockout-wheel/raw) |
| `knockout-bracket` | 翻页切换轮次并追踪晋级路径。 | k 260, c 32, m 0.9 · SPRING_PANEL · 280ms，EASE_OUT · 180ms · 240ms · 300ms | 高 1px、高 20px、宽 28px、圆角 4px、宽 20px、方形 20px、胶囊，半径随盒、高 8px、宽 6px、间距 12px | [文档](https://beui.dev/components/blocks/knockout-bracket/knockout-bracket.md) · [源码](https://beui.dev/r/knockout-bracket/raw) |
| `availability-scheduler` | 切换日期可用性、增删时段，或复制到其他日期。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/components/blocks/availability-scheduler.md) · [源码](https://beui.dev/r/availability-scheduler/raw) |
| `flight-seat-map` | 点击或方向键选择座位，查看占用与价格汇总。 | k 90, c 19, m 1 · SPRING_SWAP · SPRING_PANEL · 700ms，EASE_OUT · 160ms，EASE_OUT · 150ms · 120ms，EASE_OUT · CSS 200ms | 宽 6px、胶囊，半径随盒、方形 7px、圆角 12px、横内距 12px、纵内距 8px、圆角 10px、高 1px、高 9px、间距 16px | [文档](https://beui.dev/components/blocks/flight-seat-map.md) · [源码](https://beui.dev/r/flight-seat-map/raw) |
| `swap` | 选择网络和代币、交换方向并更新报价。 | 见运行时 | 最大宽 420px、圆角 24px、高 48px、横内距 12px、横内距 8px、高 32px、宽 32px、胶囊，半径随盒、高 16px、宽 16px | [文档](https://beui.dev/components/blocks/swap.md) · [源码](https://beui.dev/r/swap/raw) |
| `dynamic-island` | 切换活动视图时胶囊改尺寸，内容交叉淡入淡出。 | 800ms，bounce 0.2 · 800ms，bounce 0.35 · 100ms · 80ms，EASE_OUT · 150ms | 最小高 37px、最小宽 126px、间距 8px、横内距 16px、纵内距 6px、横内距 24px、纵内距 16px | [文档](https://beui.dev/components/blocks/dynamic-island.md) · [源码](https://beui.dev/r/dynamic-island/raw) |
| `command-palette` | 快捷键打开，键入模糊筛选，用键盘或指针选择命令。 | 180ms，EASE_OUT · 140ms，EASE_OUT · 150ms，EASE_OUT · CSS 150ms | 高 36px、高 20px、最小宽 20px、圆角 6px、横内距 4px、圆角 16px、间距 12px、横内距 16px、方形 16px、高 48px | [文档](https://beui.dev/components/blocks/command-palette.md) · [源码](https://beui.dev/r/command-palette/raw) |
| `morphing-search-chips` | 打开搜索后输入或选择过滤标签以缩小结果。 | k 380, c 28, m 0.8 · k 520, c 40, m 0.6 · SPRING_SWAP · SPRING_LAYOUT · SPRING_MORPH · 100ms · 120ms，延迟 100ms · CSS 150ms | 内距 8px、高 36px、横内距 12px、胶囊，半径随盒、横内距 8px、纵内距 2px、高 40px、间距 12px、方形 16px、最小宽 0px | [文档](https://beui.dev/components/blocks/morphing-search/chips.md) · [源码](https://beui.dev/r/morphing-search-chips/raw) |
| `morphing-search` | 点击图标或按快捷键，由触发器展开搜索结果。 | 580ms，bounce 0.22 · SPRING_LAYOUT · 320ms，EASE_OUT · 160ms，EASE_OUT，延迟 180ms · 160ms，EASE_OUT · 100ms，EASE_OUT，延迟 100ms / 120ms | 方形 0px、圆角 16px、高 48px、间距 10px、横内距 16px、横内距 14px、方形 16px、高 40px、最小宽 0px、高 28px | [文档](https://beui.dev/components/blocks/morphing-search/overlay.md) · [源码](https://beui.dev/r/morphing-search/raw) |
| `expandable-action-bar` | 悬停或聚焦把图标按钮展开为带文字的控件。 | SPRING_SWAP · SPRING_LAYOUT · CSS 150ms | 最小高 36px、间距 4px、内距 4px、最小高 44px、间距 6px、内距 6px、高 28px、最小宽 28px、横内距 6px、高 32px | [文档](https://beui.dev/components/blocks/expandable-action-bar.md) · [源码](https://beui.dev/r/expandable-action-bar/raw) |
| `overflow-actions` | 点击打开连接的操作栏，露出附加选项。 | k 220, c 17, m 0.85 · 180ms，EASE_OUT | 间距 4px、内距 4px、间距 6px、内距 6px、高 32px、最小宽 32px、横内距 12px、高 36px、最小宽 36px、间距 8px | [文档](https://beui.dev/components/blocks/overflow-actions.md) · [源码](https://beui.dev/r/overflow-actions/raw) |
| `expandable-tabs` | 选择图标标签后展开文字，内容面板随之切换。 | 580ms，bounce 0.06 · 460ms，bounce 0.04 · 380ms，bounce 0.03 · 460ms，bounce 0.08 · 160ms，EASE_OUT · 80ms，EASE_OUT · 150ms，EASE_OUT | 内距 8px、高 36px、圆角 26px、横内距 8px、间距 4px、最小宽 32px、圆角 18px、最小宽 0px | [文档](https://beui.dev/components/blocks/expandable-tabs.md) · [源码](https://beui.dev/r/expandable-tabs/raw) |
| `morphing-tabs` | 拖动标签重排，激活项变形到内容面内。 | SPRING_PRESS · SPRING_GLIDE · 80ms，EASE_OUT · 120ms，EASE_OUT · CSS 200ms | 高 108px、最小宽 0px、圆角 32px、高 80px、间距 12px、圆角 20px、间距 8px、横内距 12px、圆角 16px、方形 32px | [文档](https://beui.dev/components/blocks/morphing-tabs.md) · [源码](https://beui.dev/r/morphing-tabs/raw) |
| `swipe-deck` | 左右划卡片或用按钮选择喜欢/略过，支持撤销。 | k 180, c 30, m 0.6 · k 260, c 12, m 0.6 · k 320, c 16, m 0.8 · SPRING_PRESS · SPRING_LAYOUT · 200ms，EASE_OUT · 150ms，EASE_OUT · CSS 150ms | 最大宽 240px、圆角 16px、内距 24px、间距 12px、方形 48px、方形 20px、方形 36px、方形 16px、胶囊，半径随盒、横内距 10px | [文档](https://beui.dev/components/blocks/swipe-deck.md) · [源码](https://beui.dev/r/swipe-deck/raw) |
| `swipeable-list` | 向左或右划动列表行露出相关操作。 | k 560, c 48, m 0.82 · CSS 150ms | 高 36px、宽 36px、胶囊，半径随盒、最小宽 0px、间距 12px、圆角 16px、最小高 72px、横内距 16px、纵内距 12px、高 16px | [文档](https://beui.dev/components/blocks/swipeable-list.md) · [源码](https://beui.dev/r/swipeable-list/raw) |
| `attachment-upload` | 拖文件、链接或媒体到附件区，可查看、重试或删除。 | SPRING_PRESS · CSS 200ms | 最小高 208px、圆角 24px、内距 8px、圆角 16px、方形 44px、胶囊，半径随盒、方形 18px | [文档](https://beui.dev/components/blocks/file-upload/attachment-upload.md) · [源码](https://beui.dev/r/attachment-upload/raw) |
| `file-upload` | 选择或拖入文件，排队显示进度，支持重试与移除。 | SPRING_PRESS · 220ms，EASE_OUT · 160ms，EASE_OUT · 280ms，EASE_OUT · CSS 150ms · CSS 200ms | 高 16px、宽 16px、高 24px、宽 24px、圆角 16px、内距 12px、间距 12px、高 44px、宽 44px、胶囊，半径随盒 | [文档](https://beui.dev/components/blocks/file-upload/upload-queue.md) · [源码](https://beui.dev/r/file-upload/raw) |
| `prediction-market-card` | 打开事件、选择结果或收藏，更新机会时切换读数。 | SPRING_PRESS · 250ms，EASE_OUT · 220ms，EASE_OUT | 最小宽 0px、圆角 24px、间距 12px、横内距 16px、纵内距 12px、方形 48px、胶囊，半径随盒、间距 6px、方形 6px、圆角 16px | [文档](https://beui.dev/components/blocks/prediction-market/market-cards.md) · [源码](https://beui.dev/r/prediction-market-card/raw) |
| `prediction-market` | 在交易面板切换买卖、结果和金额。 | SPRING_PRESS · 180ms，EASE_OUT · 380ms，EASE_OUT · 250ms，EASE_OUT · 220ms，EASE_OUT · CSS 200ms · CSS 150ms | 最小宽 0px、最大宽 260px、最大宽 400px、圆角 24px、横内距 16px、间距 16px、间距 20px、内距 0px、横内距 0px、高 2px | [文档](https://beui.dev/components/blocks/prediction-market/trade-ticket.md) · [源码](https://beui.dev/r/prediction-market/raw) |
| `wallet-card` | 展开账户切换器和搜索，复制地址或隐藏余额。 | 见运行时 | 圆角 32px、内距 24px、间距 8px、间距 4px、高 16px、宽 16px、高 8px、宽 8px、胶囊，半径随盒、间距 6px | [文档](https://beui.dev/components/blocks/wallet-card.md) · [源码](https://beui.dev/r/wallet-card/raw) |
| `otp-input` | 输入、粘贴验证码并移动焦点，错误或成功时更新反馈。 | SPRING_PRESS · 450ms，EASE_OUT · 220ms，EASE_OUT · 350ms，EASE_OUT，延迟 100ms · CSS 200ms | 间距 8px、内距 0px、高 56px、宽 48px、胶囊，半径随盒、高 24px、宽 1px | [文档](https://beui.dev/components/blocks/otp-input.md) · [源码](https://beui.dev/r/otp-input/raw) |
| `signup-form` | 离开字段时校验，修改后清理错误，可切换密码明文并提交。 | SPRING_LAYOUT · 180ms，EASE_OUT · 200ms | 间距 20px、圆角 24px、内距 24px、间距 4px、间距 8px、间距 6px、横内距 4px、高 4px、胶囊，半径随盒、圆角 16px | [文档](https://beui.dev/components/blocks/signup-form.md) · [源码](https://beui.dev/r/signup-form/raw) |
| `card-dealer` | 发牌、弃牌或排序时卡片在牌堆、手牌和弃牌区之间移动。 | 见运行时 | 圆角 12px、高 320px | [文档](https://beui.dev/components/blocks/card-dealer.md) · [源码](https://beui.dev/r/card-dealer/raw) |
| `bloom-menu` | 点击菜单触发器从中心按辐射次序显示选项。 | k 300, c 32, m 0.9 · SPRING_SWAP · 200ms，延迟 0ms / 120ms · 450ms，EASE_OUT，延迟 0ms / 80ms | 高 44px、宽 144px、高 300px、横内距 16px、纵内距 12px、胶囊，半径随盒、高 16px、宽 16px、横内距 12px、纵内距 24px | [文档](https://beui.dev/components/blocks/bloom-menu.md) · [源码](https://beui.dev/r/bloom-menu/raw) |
| `feedback-widget` | 角落入口展开表单，可填意见、发送或失败后重试。 | SPRING_PRESS · 180ms，EASE_OUT · 240ms，EASE_OUT · 140ms，EASE_OUT · 160ms，EASE_OUT · 600ms，EASE_OUT · 350ms，EASE_OUT，延迟 150ms | 内距 8px、高 48px、宽 48px、内距 0px、间距 6px、圆角 20px、横内距 16px、纵内距 24px、高 6px、宽 6px | [文档](https://beui.dev/components/blocks/feedback-widget.md) · [源码](https://beui.dev/r/feedback-widget/raw) |
| `not-found-glitch` | 进入错误页时数字重组，悬停触发色差。 | CSS 150ms | 间距 8px | [文档](https://beui.dev/components/blocks/not-found/glitch.md) · [源码](https://beui.dev/r/not-found-glitch/raw) |
| `not-found-magnetic` | 指针移动吸引字符，离开后弹回。 | 见运行时 | 横内距 4px、间距 8px | [文档](https://beui.dev/components/blocks/not-found/magnetic.md) · [源码](https://beui.dev/r/not-found-magnetic/raw) |
| `not-found-spotlight` | 指针移动改变聚光区域，露出亮色错误码。 | 见运行时 | 圆角 24px、间距 8px | [文档](https://beui.dev/components/blocks/not-found/spotlight.md) · [源码](https://beui.dev/r/not-found-spotlight/raw) |
| `not-found-stacked` | 悬停错误卡时，背后卡片弹出成扇形。 | SPRING_PANEL | 圆角 24px、高 176px、宽 256px、间距 4px、间距 8px | [文档](https://beui.dev/components/blocks/not-found/stacked.md) · [源码](https://beui.dev/r/not-found-stacked/raw) |
| `not-found-terminal` | 进入错误页后逐字符输出命令和结果，光标闪烁。 | k 320, c 30, m 0.6 | 圆角 12px、间距 6px、横内距 16px、纵内距 12px、高 12px、宽 12px、胶囊，半径随盒、内距 16px、间距 8px | [文档](https://beui.dev/components/blocks/not-found/terminal.md) · [源码](https://beui.dev/r/not-found-terminal/raw) |

#### 微交互

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `like-button` | 点赞或取消，心形填充，计数改变，点赞时出现火花。 | SPRING_PRESS · 320ms，EASE_OUT · 180ms，EASE_OUT · 420ms，EASE_OUT · 400ms，EASE_OUT · CSS 200ms | 方形 4px、方形 3px、高 32px、间距 6px、胶囊，半径随盒、横内距 10px、方形 16px | [文档](https://beui.dev/micro-interactions/like-button.md) · [源码](https://beui.dev/r/like-button/raw) |
| `bookmark-button` | 收藏或取消，填充书签并切换已保存文案。 | k 520, c 26, m 0.7 · SPRING_PRESS · 200ms，EASE_IN · 220ms，EASE_OUT，延迟 160ms · 100ms，EASE_OUT · 150ms · CSS 200ms | 高 32px、胶囊，半径随盒、横内距 8px、方形 16px、横内距 6px | [文档](https://beui.dev/micro-interactions/bookmark-button.md) · [源码](https://beui.dev/r/bookmark-button/raw) |
| `upvote-button` | 投票或撤票，箭头反馈后滚动更新计数。 | SPRING_PRESS · SPRING_SWAP · 160ms，EASE_OUT · 240ms，EASE_OUT · 600ms，EASE_OUT · CSS 200ms | 最小宽 48px、间距 2px、圆角 16px、横内距 10px、纵内距 8px、高 36px、间距 6px、胶囊，半径随盒、方形 18px | [文档](https://beui.dev/micro-interactions/upvote-button.md) · [源码](https://beui.dev/r/upvote-button/raw) |
| `copy-button` | 点击写入剪贴板，成功时绘对勾并换标签。 | SPRING_PRESS · SPRING_SWAP · 120ms，EASE_OUT · CSS 200ms | 高 32px、胶囊，半径随盒、横内距 8px、方形 16px、横内距 6px | [文档](https://beui.dev/micro-interactions/copy-button.md) · [源码](https://beui.dev/r/copy-button/raw) |
| `text-morph` | 新字符串传入后重排共有字母并添加或移除不同字母。 | k 520, c 22, m 0.6 · SPRING_SWAP · SPRING_LAYOUT · 160ms，EASE_OUT · 120ms，EASE_OUT | 依内容/容器 | [文档](https://beui.dev/micro-interactions/text-morph.md) · [源码](https://beui.dev/r/text-morph/raw) |
| `follow-button` | 点击关注，依次显示等待、对勾和已关注。 | SPRING_PRESS · SPRING_SWAP · 120ms，EASE_OUT · 260ms，EASE_OUT，延迟 40ms · CSS 200ms | 高 32px、胶囊，半径随盒、横内距 8px、方形 16px | [文档](https://beui.dev/micro-interactions/follow-button.md) · [源码](https://beui.dev/r/follow-button/raw) |
| `star-rating` | 选择评分，星星按更新方向依次改变填充。 | SPRING_PRESS · 180ms，EASE_OUT · 120ms，EASE_OUT · 420ms，EASE_OUT · 450ms，EASE_OUT · CSS 150ms | 胶囊，半径随盒、内距 2px、方形 4px、方形 3px | [文档](https://beui.dev/micro-interactions/star-rating.md) · [源码](https://beui.dev/r/star-rating/raw) |
| `add-to-cart` | 点击添加后按钮变为计数器，可增减数量。 | SPRING_SWAP · 140ms，EASE_OUT · 120ms，EASE_OUT | 方形 32px、胶囊，半径随盒、高 40px、间距 4px、横内距 4px、方形 16px、最小宽 32px、间距 8px、横内距 20px | [文档](https://beui.dev/micro-interactions/add-to-cart.md) · [源码](https://beui.dev/r/add-to-cart/raw) |
| `delete-button` | 点击展开确认/取消，确认后等待并显示删除完成。 | SPRING_SWAP · 120ms，EASE_OUT · 300ms，EASE_OUT，延迟 80ms | 方形 28px、胶囊，半径随盒、高 36px、方形 36px、方形 16px、间距 4px、横内距 4px、间距 6px | [文档](https://beui.dev/micro-interactions/delete-button.md) · [源码](https://beui.dev/r/delete-button/raw) |
| `download-button` | 点击开始，按钮本身显示进度，完成变为对勾。 | SPRING_PRESS · SPRING_SWAP · SPRING_GLIDE · 140ms，EASE_OUT · 160ms，EASE_OUT · 300ms，EASE_OUT · CSS 200ms | 间距 8px、方形 16px、间距 4px、高 40px、胶囊，半径随盒、宽 40px、方形 20px | [文档](https://beui.dev/micro-interactions/download-button.md) · [源码](https://beui.dev/r/download-button/raw) |
| `send-button` | 点击发送，纸飞机离场，等待结束后显示完成。 | SPRING_PRESS · SPRING_SWAP · 140ms，EASE_OUT · 160ms，EASE_OUT · 280ms，EASE_OUT，延迟 80ms · 550ms · 800ms，延迟 140ms · CSS 200ms | 高 36px、胶囊，半径随盒、方形 16px、方形 40px、间距 2px、方形 3px、横内距 6px | [文档](https://beui.dev/micro-interactions/send-button.md) · [源码](https://beui.dev/r/send-button/raw) |
| `refresh-button` | 点击刷新，箭头旋转，结束后变成完成对勾。 | SPRING_PRESS · 140ms，EASE_OUT · 160ms，EASE_OUT · 280ms，EASE_OUT，延迟 60ms · 300ms，EASE_OUT · 140ms，EASE_IN · CSS 200ms | 高 36px、胶囊，半径随盒、方形 16px、横内距 6px | [文档](https://beui.dev/micro-interactions/refresh-button.md) · [源码](https://beui.dev/r/refresh-button/raw) |
| `message-status` | 随发送、送达、已读更新环和对勾。 | SPRING_PRESS · SPRING_SWAP · 160ms，EASE_OUT · 120ms，EASE_IN · 240ms，EASE_OUT，延迟 240ms · 340ms，EASE_OUT · CSS 300ms | 方形 20px、高 20px、间距 6px | [文档](https://beui.dev/micro-interactions/message-status.md) · [源码](https://beui.dev/r/message-status/raw) |
| `notification-bell` | 收到通知时摆动并更新计数，读完收回角标。 | SPRING_PRESS · 400ms，EASE_OUT · 600ms，EASE_OUT · 180ms，EASE_IN · 300ms，EASE_OUT · 120ms，EASE_OUT | 方形 40px、胶囊，半径随盒、方形 20px、高 18px、最小宽 18px、横内距 4px | [文档](https://beui.dev/micro-interactions/notification-bell.md) · [源码](https://beui.dev/r/notification-bell/raw) |
| `reaction-picker` | 展开反应托盘，选择表情，随后更新图标和计数。 | k 520, c 22, m 0.6 · k 600, c 26, m 0.5 · k 340, c 32, m 0.8 · k 520, c 34, m 0.6 · k 620, c 14, m 0.6 · SPRING_PRESS · SPRING_PANEL · CSS 200ms | 方形 20px、高 36px、间距 6px、胶囊，半径随盒、方形 4px、方形 3px、间距 2px、内距 4px、方形 36px、横内距 8px | [文档](https://beui.dev/micro-interactions/reaction-picker.md) · [源码](https://beui.dev/r/reaction-picker/raw) |
| `share-button` | 展开扇形分享选项，选择后执行外部处理并显示反馈。 | k 480, c 24, m 0.6 · k 600, c 26, m 0.5 · SPRING_PRESS · 180ms，EASE_OUT · 120ms，EASE_OUT · CSS 200ms | 方形 16px、方形 40px、胶囊，半径随盒、横内距 8px、纵内距 2px | [文档](https://beui.dev/micro-interactions/share-button.md) · [源码](https://beui.dev/r/share-button/raw) |
| `mute-toggle` | 按键切换静音，声波收起或展开，斜杠随状态更新。 | SPRING_PRESS · 160ms，EASE_IN · 220ms，EASE_OUT · 160ms，EASE_OUT · 600ms，EASE_OUT，延迟 200ms · 300ms，EASE_OUT · 340ms，EASE_OUT · CSS 200ms | 方形 40px、胶囊，半径随盒、方形 20px | [文档](https://beui.dev/micro-interactions/mute-toggle.md) · [源码](https://beui.dev/r/mute-toggle/raw) |
| `lock-toggle` | 按键切换锁定状态，锁梁入位或抬起。 | SPRING_PRESS · 500ms，EASE_OUT · 460ms，EASE_OUT · 340ms，EASE_IN_OUT · 200ms，EASE_OUT · CSS 200ms | 高 36px、胶囊，半径随盒、宽 36px、方形 16px、横内距 6px | [文档](https://beui.dev/micro-interactions/lock-toggle.md) · [源码](https://beui.dev/r/lock-toggle/raw) |
| `poll-vote` | 选择投票项，选中标记和各选项比例更新。 | SPRING_PRESS · SPRING_LAYOUT · 260ms，EASE_OUT，延迟 80ms · 200ms，EASE_OUT · 220ms，EASE_IN · 140ms，EASE_IN · 100ms · CSS 200ms | 方形 16px、胶囊，半径随盒、方形 10px、最小宽 0px、间距 8px、高 40px、间距 12px、横内距 12px、间距 10px、横内距 4px | [文档](https://beui.dev/micro-interactions/poll-vote.md) · [源码](https://beui.dev/r/poll-vote/raw) |
| `status-icon` | 根据同步、成功、警告或错误改变环形和内部路径。 | SPRING_SWAP · 240ms，EASE_OUT，延迟 180ms · 300ms，EASE_OUT · 140ms，EASE_OUT · 120ms · 150ms · CSS 200ms | 依内容/容器 | [文档](https://beui.dev/micro-interactions/status-icon.md) · [源码](https://beui.dev/r/status-icon/raw) |
| `confetti` | 回调调用后，从指定触点在画布抛出纸屑。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/micro-interactions/confetti.md) · [源码](https://beui.dev/r/confetti/raw) |
| `click-burst` | 点击被包装的控件，从触点发出粒子。 | 见运行时 | 胶囊，半径随盒 | [文档](https://beui.dev/micro-interactions/click-burst.md) · [源码](https://beui.dev/r/click-burst/raw) |
| `clap-button` | 点按或按住鼓掌，更新总数和连击，达到上限时反馈。 | k 520, c 15, m 0.6 · SPRING_PRESS · 240ms，EASE_OUT · 220ms，EASE_OUT · 320ms，EASE_OUT · 360ms，EASE_OUT · 160ms，EASE_OUT · CSS 200ms | 方形 14px、高 36px、间距 6px、胶囊，半径随盒、方形 16px、方形 0px、高 5px、宽 1.5px、高 28px、横内距 10px | [文档](https://beui.dev/micro-interactions/clap-button.md) · [源码](https://beui.dev/r/clap-button/raw) |
| `password-reveal` | 点击眼睛切换明文和掩码，字符逐槽变形。 | k 520, c 13, m 0.6 · k 640, c 15, m 0.5 · k 480, c 17, m 0.6 · k 600, c 14, m 0.5 · SPRING_PRESS · SPRING_MOUSE · 200ms，EASE_OUT · CSS 200ms | 高 36px、胶囊，半径随盒、方形 28px、方形 18px | [文档](https://beui.dev/micro-interactions/password-reveal.md) · [源码](https://beui.dev/r/password-reveal/raw) |
| `task-check` | 切换完成状态，绘制或撤回划线及对勾。 | k 520, c 14, m 0.6 · k 600, c 13, m 0.5 · k 260, c 11, m 0.6 · SPRING_PRESS · 140ms，EASE_OUT，延迟 80ms · 220ms，EASE_OUT，延迟 60ms · 120ms，EASE_OUT，延迟 40ms · CSS 200ms | 最小宽 0px、间距 12px、方形 20px、胶囊，半径随盒、方形 14px、高 6px | [文档](https://beui.dev/micro-interactions/task-check.md) · [源码](https://beui.dev/r/task-check/raw) |
| `resend-button` | 倒计时结束后可重发，送出后显示完成。 | k 300, c 12, m 0.8 · k 520, c 14, m 0.6 · SPRING_PRESS · SPRING_SWAP · 120ms，EASE_OUT · 160ms，EASE_OUT · CSS 200ms | 高 40px、间距 8px、胶囊，半径随盒、横内距 16px、方形 16px | [文档](https://beui.dev/micro-interactions/resend-button.md) · [源码](https://beui.dev/r/resend-button/raw) |
| `pin-button` | 点击固定或取消固定，图钉落下或抬起。 | k 640, c 12, m 0.6 · SPRING_PRESS · 140ms，EASE_OUT · 300ms，EASE_OUT，延迟 120ms · 240ms，EASE_OUT · 200ms，EASE_OUT · 120ms，EASE_OUT · CSS 200ms | 高 32px、胶囊，半径随盒、宽 32px、方形 16px、高 4px、宽 10px、方形 6px、横内距 6px | [文档](https://beui.dev/micro-interactions/pin-button.md) · [源码](https://beui.dev/r/pin-button/raw) |
| `back-to-top` | 滚动超过阈值后出现，按下后回到顶部。 | k 420, c 15, m 0.7 · k 520, c 14, m 0.6 · SPRING_PRESS · 180ms，EASE_OUT · 150ms，EASE_OUT · 160ms，EASE_IN · 360ms，EASE_OUT · CSS 200ms | 方形 40px、胶囊，半径随盒、方形 16px | [文档](https://beui.dev/micro-interactions/back-to-top.md) · [源码](https://beui.dev/r/back-to-top/raw) |

#### 图表

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `line-chart` | 移过绘图区定位最近数据点，十字线和提示显示数值。 | 见运行时 | 最小宽 0px | [文档](https://beui.dev/charts/line-chart.md) · [源码](https://beui.dev/r/line-chart/raw) |
| `bar-chart` | 数据更新后条形伸缩或重排，指针可读具体值。 | 见运行时 | 最小宽 0px | [文档](https://beui.dev/charts/bar-chart.md) · [源码](https://beui.dev/r/bar-chart/raw) |
| `sparkline` | 数据变化后更新迷你曲线及变化读数。 | SPRING_LAYOUT · 120ms，EASE_OUT | 最小宽 0px、间距 8px、圆角 4px、胶囊，半径随盒、横内距 8px、纵内距 2px | [文档](https://beui.dev/charts/sparkline.md) · [源码](https://beui.dev/r/sparkline/raw) |
| `sankey-chart` | 数据变化时重绘流向与权重，查看路径分布。 | 见运行时 | 最小宽 0px | [文档](https://beui.dev/charts/sankey-chart.md) · [源码](https://beui.dev/r/sankey-chart/raw) |
| `treemap` | 指针指向色块查看值及占比，更新数据重排面积。 | 见运行时 | 最小宽 0px | [文档](https://beui.dev/charts/treemap.md) · [源码](https://beui.dev/r/treemap/raw) |
| `candlestick-chart` | 更新时重绘 OHLC、量能和现价，指针移动十字读数。 | 见运行时 | 间距 12px | [文档](https://beui.dev/charts/candlestick-chart.md) · [源码](https://beui.dev/r/candlestick-chart/raw) |
| `donut-chart` | 移到分段或图例，中心读数切到对应项。 | 见运行时 | 间距 24px | [文档](https://beui.dev/charts/donut-chart.md) · [源码](https://beui.dev/r/donut-chart/raw) |
| `volume-profile` | 更新价格成交量分布，标记成交峰及价值区域。 | 见运行时 | 最小宽 0px | [文档](https://beui.dev/charts/volume-profile.md) · [源码](https://beui.dev/r/volume-profile/raw) |
| `status-bar` | 移到对应时段显示该段状态提示。 | 见运行时 | 最小宽 0px | [文档](https://beui.dev/charts/status-bar.md) · [源码](https://beui.dev/r/status-bar/raw) |
| `composition-chart` | 按周期查看构成，操作图例突出对应序列。 | 见运行时 | 间距 16px | [文档](https://beui.dev/charts/composition-chart.md) · [源码](https://beui.dev/r/composition-chart/raw) |
| `funnel-chart` | 指向某阶段查看值，数据更新改变阶段尺寸。 | 0ms / 280ms，EASE_OUT | 纵内距 64px、最小高 0px、最小宽 0px、间距 6px、胶囊，半径随盒、横内距 8px、纵内距 4px、横间距 24px、纵间距 12px、间距 8px | [文档](https://beui.dev/charts/funnel-chart.md) · [源码](https://beui.dev/r/funnel-chart/raw) |
| `liquidity-heatmap` | 指向价格与时间格读取深度，价格线更新。 | 280ms，EASE_OUT · 0ms / 280ms，EASE_OUT | 纵内距 64px、内距 0px、高 24px、圆角 2px、宽 64px、间距 4px、间距 12px、间距 8px、间距 2px、高 8px | [文档](https://beui.dev/charts/liquidity-heatmap.md) · [源码](https://beui.dev/r/liquidity-heatmap/raw) |
| `bump-chart` | 点到或指向排名节点，查看名次及走势。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/charts/bump-chart.md) · [源码](https://beui.dev/r/bump-chart/raw) |
| `order-book` | 买卖盘数据更新后刷新深度、价差和量差。 | SPRING_PANEL | 最大宽 560px、圆角 16px、纵内距 12px、横内距 16px、纵内距 24px、横间距 16px、纵间距 4px、高 4px、胶囊，半径随盒、最小高 40px | [文档](https://beui.dev/charts/order-book.md) · [源码](https://beui.dev/r/order-book/raw) |
| `heat-calendar` | 在 UTC 日期网格选择区间，查看活动量及累计。 | 见运行时 | 依内容/容器 | [文档](https://beui.dev/charts/heat-calendar.md) · [源码](https://beui.dev/r/heat-calendar/raw) |
| `returns-calendar` | 选择月或年，查看收益率及复利合计。 | 见运行时 | 宽 480px | [文档](https://beui.dev/charts/returns-calendar.md) · [源码](https://beui.dev/r/returns-calendar/raw) |
| `price-target-fan` | 沿价格时间轴用指针或键盘移动光标，读历史与目标。 | 见运行时 | 宽 520px | [文档](https://beui.dev/charts/price-target-fan.md) · [源码](https://beui.dev/r/price-target-fan/raw) |

#### 游戏演示

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `crash` | 开始回合后手动或按目标退出，演示纸飞机出场及结束。 | 150ms，EASE_OUT · 200ms，EASE_OUT · 600ms，EASE_IN · 600ms · 250ms，EASE_OUT，延迟 0ms / 800ms · CSS 200ms · CSS 150ms | 依内容/容器 | [文档](https://beui.dev/casino/crash/plane.md) · [源码](https://beui.dev/r/crash/raw) |
| `crash-balloon` | 回合过程中升高读数，退出时显示降落伞，结束时气球破裂。 | 200ms，EASE_OUT · 600ms，EASE_IN · 250ms，EASE_OUT · CSS 200ms · CSS 150ms | 依内容/容器 | [文档](https://beui.dev/casino/crash/balloon.md) · [源码](https://beui.dev/r/crash-balloon/raw) |
| `crash-tower` | 按回合倍率叠放方块，记录退出位置，结束时倒塌。 | 350ms，bounce 0.25 · 300ms，bounce 0.3 · 600ms，EASE_IN · 600ms · 150ms，EASE_OUT · CSS 150ms | 高 8px、宽 112px、圆角 3px、圆角 4px、高 10px、宽 14px | [文档](https://beui.dev/casino/crash/tower.md) · [源码](https://beui.dev/r/crash-tower/raw) |
| `mines` | 点开格子查看结果，可提前结束回合，结束后揭开全板。 | 300ms，bounce 0 · 350ms，bounce 0.4 · 300ms，bounce 0.3 · 120ms，EASE_OUT · 200ms，EASE_OUT · 450ms，EASE_OUT · 150ms，EASE_OUT，延迟 100ms · CSS 150ms | 间距 16px、间距 12px、间距 6px、方形 16px、圆角 24px、内距 12px、最小宽 0px、间距 8px、内距 0px、圆角 12px | [文档](https://beui.dev/casino/mines.md) · [源码](https://beui.dev/r/mines/raw) |
| `plinko` | 释放球，球经过碰撞后落槽，碰到的钉与最终槽改变状态。 | 300ms，EASE_OUT · 120ms，EASE_OUT · 150ms，EASE_OUT | 间距 16px、间距 8px、宽 40px、横内距 0px、方形 16px | [文档](https://beui.dev/casino/plinko.md) · [源码](https://beui.dev/r/plinko/raw) |
| `slide-game` | 开始回合后倍率卡列滚动并停到结果。 | 默认 4000ms · 350ms，bounce 0.2 · CSS 200ms · CSS 150ms | 间距 12px、圆角 24px、内距 12px、最小宽 0px、间距 6px、高 40px、间距 2px、胶囊，半径随盒、高 32px、横内距 10px | [文档](https://beui.dev/casino/slide-game.md) · [源码](https://beui.dev/r/slide-game/raw) |

#### 音效

| 安装项 | 核心动作 | 可量化动效〔源码〕 | 代表性布局〔源码〕 | 来源 |
| --- | --- | --- | --- | --- |
| `sound-kit` | 装入音效集合，供交互回调调用，可由全局音量与静音控制。 | 音效集合，按音色确定 | 音频无布局 | [文档](https://beui.dev/sounds/sound-kit.md) · [源码](https://beui.dev/r/sound-kit/raw) |
| `tap-sound` | 轻点控件时播放。 | Tap 80.00ms | 音频无布局 | [文档](https://beui.dev/sounds/tap-sound.md) · [源码](https://beui.dev/r/tap-sound/raw) |
| `press-sound` | 按下控件时播放。 | Press 100.0ms | 音频无布局 | [文档](https://beui.dev/sounds/press-sound.md) · [源码](https://beui.dev/r/press-sound/raw) |
| `type-sound` | 文字键入时播放。 | Type 50.00ms | 音频无布局 | [文档](https://beui.dev/sounds/type-sound.md) · [源码](https://beui.dev/r/type-sound/raw) |
| `select-sound` | 选中列表项时播放。 | Select 50.00ms | 音频无布局 | [文档](https://beui.dev/sounds/select-sound.md) · [源码](https://beui.dev/r/select-sound/raw) |
| `toggle-sound` | 切换开关，开与关各有音色。 | Toggle on 100.0ms、Toggle off 100.0ms | 音频无布局 | [文档](https://beui.dev/sounds/toggle-sound.md) · [源码](https://beui.dev/r/toggle-sound/raw) |
| `open-sound` | 打开面板时播放。 | Open 200.0ms | 音频无布局 | [文档](https://beui.dev/sounds/open-sound.md) · [源码](https://beui.dev/r/open-sound/raw) |
| `close-sound` | 关闭面板时播放。 | Close 160.00ms | 音频无布局 | [文档](https://beui.dev/sounds/close-sound.md) · [源码](https://beui.dev/r/close-sound/raw) |
| `navigate-sound` | 改变导航位置时播放。 | Navigate 100.0ms | 音频无布局 | [文档](https://beui.dev/sounds/navigate-sound.md) · [源码](https://beui.dev/r/navigate-sound/raw) |
| `success-sound` | 操作成功后播放。 | Success 500.0ms | 音频无布局 | [文档](https://beui.dev/sounds/success-sound.md) · [源码](https://beui.dev/r/success-sound/raw) |
| `error-sound` | 操作失败后播放。 | Error 350.00ms | 音频无布局 | [文档](https://beui.dev/sounds/error-sound.md) · [源码](https://beui.dev/r/error-sound/raw) |
| `warning-sound` | 出现警告时播放。 | Warning 300.0ms | 音频无布局 | [文档](https://beui.dev/sounds/warning-sound.md) · [源码](https://beui.dev/r/warning-sound/raw) |
| `notify-sound` | 收到提醒时播放。 | Notify 550.00ms | 音频无布局 | [文档](https://beui.dev/sounds/notify-sound.md) · [源码](https://beui.dev/r/notify-sound/raw) |
| `copy-sound` | 拷贝完成后播放。 | Copy 100.0ms | 音频无布局 | [文档](https://beui.dev/sounds/copy-sound.md) · [源码](https://beui.dev/r/copy-sound/raw) |
| `delete-sound` | 被删除后播放。 | Delete 200.0ms | 音频无布局 | [文档](https://beui.dev/sounds/delete-sound.md) · [源码](https://beui.dev/r/delete-sound/raw) |
| `drop-sound` | 释放拖动项目时播放。 | Drop 140.00ms | 音频无布局 | [文档](https://beui.dev/sounds/drop-sound.md) · [源码](https://beui.dev/r/drop-sound/raw) |
| `tick-sound` | 经过刻度时播放。 | Tick 20.00ms | 音频无布局 | [文档](https://beui.dev/sounds/tick-sound.md) · [源码](https://beui.dev/r/tick-sound/raw) |
| `bell-sound` | 铃铛类提醒触发时播放。 | Bell 500.0ms | 音频无布局 | [文档](https://beui.dev/sounds/bell-sound.md) · [源码](https://beui.dev/r/bell-sound/raw) |
| `bubble-sound` | 气泡反馈触发时播放。 | Bubble 70.00ms | 音频无布局 | [文档](https://beui.dev/sounds/bubble-sound.md) · [源码](https://beui.dev/r/bubble-sound/raw) |
| `burst-sound` | 粒子或爆发反馈触发时播放。 | Burst 280.00ms | 音频无布局 | [文档](https://beui.dev/sounds/burst-sound.md) · [源码](https://beui.dev/r/burst-sound/raw) |
| `buzz-sound` | 触发嗡鸣反馈时播放。 | Buzz 90.00ms | 音频无布局 | [文档](https://beui.dev/sounds/buzz-sound.md) · [源码](https://beui.dev/r/buzz-sound/raw) |
| `camera-sound` | 触发拍摄反馈时播放。 | Camera 120.00ms | 音频无布局 | [文档](https://beui.dev/sounds/camera-sound.md) · [源码](https://beui.dev/r/camera-sound/raw) |
| `check-sound` | 勾选完成时播放。 | Check 120.00ms | 音频无布局 | [文档](https://beui.dev/sounds/check-sound.md) · [源码](https://beui.dev/r/check-sound/raw) |
| `chime-sound` | 触发提示铃时播放。 | Chime 400.0ms | 音频无布局 | [文档](https://beui.dev/sounds/chime-sound.md) · [源码](https://beui.dev/r/chime-sound/raw) |
| `coin-sound` | 触发硬币或奖励反馈时播放。 | Coin 450.00ms | 音频无布局 | [文档](https://beui.dev/sounds/coin-sound.md) · [源码](https://beui.dev/r/coin-sound/raw) |
| `collapse-sound` | 折叠内容时播放。 | Collapse 130.00ms | 音频无布局 | [文档](https://beui.dev/sounds/collapse-sound.md) · [源码](https://beui.dev/r/collapse-sound/raw) |
| `connect-sound` | 建立连接时播放。 | Connect 250.00ms | 音频无布局 | [文档](https://beui.dev/sounds/connect-sound.md) · [源码](https://beui.dev/r/connect-sound/raw) |
| `disconnect-sound` | 结束连接时播放。 | Disconnect 180.00ms | 音频无布局 | [文档](https://beui.dev/sounds/disconnect-sound.md) · [源码](https://beui.dev/r/disconnect-sound/raw) |
| `dismiss-sound` | 消除提示时播放。 | Dismiss 140.00ms | 音频无布局 | [文档](https://beui.dev/sounds/dismiss-sound.md) · [源码](https://beui.dev/r/dismiss-sound/raw) |
| `dock-sound` | 控件停靠时播放。 | Dock 110.00ms | 音频无布局 | [文档](https://beui.dev/sounds/dock-sound.md) · [源码](https://beui.dev/r/dock-sound/raw) |
| `expand-sound` | 展开内容时播放。 | Expand 150.00ms | 音频无布局 | [文档](https://beui.dev/sounds/expand-sound.md) · [源码](https://beui.dev/r/expand-sound/raw) |
| `heart-sound` | 触发心形反应时播放。 | Heart 300.0ms | 音频无布局 | [文档](https://beui.dev/sounds/heart-sound.md) · [源码](https://beui.dev/r/heart-sound/raw) |
| `lift-sound` | 提起可拖动元素时播放。 | Lift 100.0ms | 音频无布局 | [文档](https://beui.dev/sounds/lift-sound.md) · [源码](https://beui.dev/r/lift-sound/raw) |
| `lock-sound` | 锁定时播放。 | Lock 120.00ms | 音频无布局 | [文档](https://beui.dev/sounds/lock-sound.md) · [源码](https://beui.dev/r/lock-sound/raw) |
| `ping-sound` | 触发轻量提示时播放。 | Ping 350.00ms | 音频无布局 | [文档](https://beui.dev/sounds/ping-sound.md) · [源码](https://beui.dev/r/ping-sound/raw) |
| `pop-sound` | 弹出反馈触发时播放。 | Pop 60.00ms | 音频无布局 | [文档](https://beui.dev/sounds/pop-sound.md) · [源码](https://beui.dev/r/pop-sound/raw) |
| `receive-sound` | 收到消息时播放。 | Receive 320.00ms | 音频无布局 | [文档](https://beui.dev/sounds/receive-sound.md) · [源码](https://beui.dev/r/receive-sound/raw) |
| `refresh-sound` | 触发刷新时播放。 | Refresh 280.00ms | 音频无布局 | [文档](https://beui.dev/sounds/refresh-sound.md) · [源码](https://beui.dev/r/refresh-sound/raw) |
| `reveal-sound` | 揭示内容时播放。 | Reveal 220.00ms | 音频无布局 | [文档](https://beui.dev/sounds/reveal-sound.md) · [源码](https://beui.dev/r/reveal-sound/raw) |
| `send-sound` | 送出消息时播放。 | Send 180.00ms | 音频无布局 | [文档](https://beui.dev/sounds/send-sound.md) · [源码](https://beui.dev/r/send-sound/raw) |
| `shutter-sound` | 快门动作时播放。 | Shutter 90.00ms | 音频无布局 | [文档](https://beui.dev/sounds/shutter-sound.md) · [源码](https://beui.dev/r/shutter-sound/raw) |
| `snap-sound` | 抵达吸附位置时播放。 | Snap 50.00ms | 音频无布局 | [文档](https://beui.dev/sounds/snap-sound.md) · [源码](https://beui.dev/r/snap-sound/raw) |
| `star-sound` | 点亮星标或评分时播放。 | Star 400.0ms | 音频无布局 | [文档](https://beui.dev/sounds/star-sound.md) · [源码](https://beui.dev/r/star-sound/raw) |
| `swipe-sound` | 横划操作时播放。 | Swipe 120.00ms | 音频无布局 | [文档](https://beui.dev/sounds/swipe-sound.md) · [源码](https://beui.dev/r/swipe-sound/raw) |
| `switch-sound` | 拨动控件时播放。 | Switch 70.00ms | 音频无布局 | [文档](https://beui.dev/sounds/switch-sound.md) · [源码](https://beui.dev/r/switch-sound/raw) |
| `timer-sound` | 计时事件触发时播放。 | Timer 60.00ms | 音频无布局 | [文档](https://beui.dev/sounds/timer-sound.md) · [源码](https://beui.dev/r/timer-sound/raw) |
| `trash-sound` | 移入废纸篓时播放。 | Trash 180.00ms | 音频无布局 | [文档](https://beui.dev/sounds/trash-sound.md) · [源码](https://beui.dev/r/trash-sound/raw) |
| `unlock-sound` | 解锁时播放。 | Unlock 140.00ms | 音频无布局 | [文档](https://beui.dev/sounds/unlock-sound.md) · [源码](https://beui.dev/r/unlock-sound/raw) |
| `whisper-sound` | 触发低音量提示时播放。 | Whisper 80.00ms | 音频无布局 | [文档](https://beui.dev/sounds/whisper-sound.md) · [源码](https://beui.dev/r/whisper-sound/raw) |

## 3. 动画具体参数

### M1 · 缓动与时长

| 规则 / 对象 | 时长与曲线 | 来源 |
| --- | --- | --- |
| 官方时间带 | 按压 100–160ms · 提示/浮层 125–200ms · 下拉/选择 150–250ms · 模态/抽屉 200–500ms · 普通界面动效默认低于 300ms。 | 〔文档〕[Motion Guides][guide] |
| 公用缓动 | `EASE_OUT cubic-bezier(0.16, 1, 0.3, 1)` · `EASE_IN cubic-bezier(0.55, 0, 1, 0.45)` · `EASE_IN_OUT cubic-bezier(0.77, 0, 0.175, 1)` · `EASE_DRAWER cubic-bezier(0.32, 0.72, 0, 1)`。 | 〔源码〕[theme.css][theme] · [Button 注册表附带 lib/ease.ts][button-reg] |
| CSS 触点 | `.press` 120ms / EASE_OUT，比例 0.97。网页 Button 演示换色 150ms / `cubic-bezier(0.4,0,0.2,1)`，源码按压比例 0.97 / SPRING_PRESS，启用涟漪时 800ms / EASE_OUT，透明度 0.3 → 0，比例 0.05 → 1。 | 〔源码〕[theme.css][theme] · [Button][button-code] · 〔实测〕[Button Continue][button-demo] |
| Tabs / Collapsible | Tabs 指示器用 M2 指定弹簧，面板进入 180ms / EASE_OUT，Y 4px → 0px、透明度 0 → 1。Collapsible 用 SPRING_LAYOUT，透明度展开 180ms、收起 120ms，均为 EASE_OUT。 | 〔源码〕[Tabs][tabs] · [Collapsible][collapse] |
| Bouncy Accordion | 行位移与关闭 550ms / bounce 0.38 · 内容展开 580ms / 0.32 · 箭头 420ms / 0.28 · 说明文字 180ms / EASE_OUT。 | 〔源码〕[Bouncy Accordion][accordion] |
| Alert / Card | Alert 入场透明度 180ms、位置 200ms，退出 120ms，均为 EASE_OUT。Card 边框、底色和阴影 200ms，交互卡按压使用 SPRING_PRESS。 | 〔源码〕[Alert][alert] · [Card][card-code] |
| Input / Prompt Input | Input 边框状态 200ms，错误抖动 450ms / 组件调用未显式写 ease，成功勾线 350ms / EASE_OUT。Prompt 命令列表入 180ms、出 120ms，单行出 100ms，重排透明度 160ms，均为 EASE_OUT。 | 〔源码〕[Input][input] · [Prompt Input][prompt-code] |
| Center Morph Modal | 中心裁切开 430ms、合 300ms，`cubic-bezier(0.2,0,0.2,1)`，遮罩进入 280ms、退出 200ms / EASE_OUT · 减少动态效果时遮罩 100ms。 | 〔源码〕[Center Morph Modal][modal] |
| Streaming Response | 完成操作进入时 Y 4px → 0px，透明度 0 → 1，220ms / EASE_OUT · 减少动态效果时位移 0px，淡入 120ms。 | 〔源码〕[Streaming Response][stream] |
| 循环 | `.marquee` 横/纵周期 30,000ms / linear · `.shimmer` 周期 2,500ms / linear。 | 〔源码〕[theme.css][theme] |

### M2 · 弹簧

Motion 原始参数依次为 stiffness、damping、mass。时长型弹簧使用 duration 和 bounce 配置。物理弹簧到稳态的时间取决于起终点、初速和停止阈值。

| 变量 / 对象 | 刚度 | 阻尼 | 质量 | 时长 / bounce | 来源 |
| --- | ---: | ---: | ---: | --- | --- |
| SPRING_PRESS | 500 | 30 | 0.6 | 物理弹簧 | 〔源码〕[lib/ease.ts][button-reg] |
| SPRING_SWAP | 460 | 30 | 0.55 | 物理弹簧 | 〔源码〕[lib/ease.ts][button-reg] |
| SPRING_PANEL | 420 | 40 | 0.5 | 物理弹簧 | 〔源码〕[lib/ease.ts][button-reg] |
| SPRING_LAYOUT | 360 | 32 | 0.6 | 物理弹簧 | 〔源码〕[lib/ease.ts][button-reg] |
| SPRING_MOUSE | 200 | 15 | 0.3 | 物理弹簧 | 〔源码〕[lib/ease.ts][button-reg] |
| SPRING_GLIDE | 700 | 50 | 0.5 | 物理弹簧 | 〔源码〕[lib/ease.ts][button-reg] |
| SPRING_MORPH | — | — | — | 500ms / 0.22 | 〔源码〕[lib/ease.ts][button-reg] |
| Tabs 指示器 | 245 | 36 | 1.2 | 物理弹簧 | 〔源码〕[Tabs 专用 transition][tabs] |
| Switch 滑块 | 800 | 80 | 4 | 物理弹簧，轨道换色 200ms | 〔源码〕[Switch 专用 THUMB_SPRING][switch] |
| Timeline 松手吸附 | 120 | 24 | 1 | 物理弹簧，包含释放速度 | 〔源码〕[Timeline][timeline] |

### M3 · 减少动态效果

官方建议保留状态变化和不带位移的淡入/换色。具体组件各自实现。例如 Tabs 指示器切换配置为 0ms、内容只淡入。Button 将 0.97 压缩回退为无缩放。Collapsible 的箭头在减少动态效果模式下使用 0ms。〔文档〕[Motion Guides][guide] · 〔源码〕[Tabs][tabs] · [Button][button-code] · [Collapsible][collapse]

## 4. 布局规则

| 编号 / 对象 | 档位、间距和尺寸 | 来源 |
| --- | --- | --- |
| L1 · 首页内容 | 桌面演示网格宽 1120px，3 列各约 365.33px，列/行距 12px。首页头部高 57px。标题宽上限 672px、字 48px、行高 51.84px。 | 〔实测〕[BeUI 首页][home] |
| L2 · Button | sm 高 32px、横内距 12px、内部 gap 6px、字/行高 12/16px · md 为 40px、20px、8px、14/20px · lg 为 48px、24px、8px、16/24px · icon 32 × 32px。 | 〔源码〕[Button][button-code] · 〔实测〕[Button 档位][button-demo] |
| L3 · Card | default 的内距和块间距 24px，compact 16px，标题/说明间距 6px，操作间距 8px。 | 〔源码〕[Card][card-code] · 〔实测〕[Card][card-demo] |
| L4 · 输入 | Input 高 44px、左右图标 16 × 16px、预留错误行高至少 16px。Prompt Input 行高 24px，默认 2–8 行，即 48–192px · 外壳内距 8px，动作行至少 32px，动作项间距 4px。 | 〔源码〕[Input][input] · [Prompt Input][prompt-code] · 〔实测〕[Prompt Input][prompt-demo] |
| L5 · Tabs / Switch | Tabs pill/segment 标签横内距 14px、纵内距 6px · pill 条目间距 4px、容器内距 4px · segment 条目间距 0px、容器内距 2px。Underline 的触控高度 ≥44px、左右内距 12px、上 4px、下 10px、指示线高 1px。Switch 轨道 48 × 28px、滑块 20 × 20px、横内距 4px、与标签间隔 12px。 | 〔源码〕[Tabs][tabs] · [Switch][switch] · 〔实测〕[Tabs 下划线演示][tabs-demo] · [Switch][switch-demo] |
| L6 · 折叠与弹层 | Collapsible 标题行高度 ≥40px、横/纵内距 12/8px、图文间距 12px。Center Morph Modal 默认宽上限 416px、关闭按钮 32 × 32px、距上边及右边各 16px。 | 〔源码〕[Collapsible][collapse] · [Center Morph Modal][modal] |

## 无法给出单一数值的项目

| 项目 | 原因与记录方式 |
| --- | --- |
| 弹簧结束毫秒数 | 组件以停止阈值判定结束，拖动还会注入速度。报告源码给出的刚度、阻尼、质量或 duration/bounce。 |
| 胶囊半径、遮罩最终像素颜色 | 胶囊半径会被盒子尺寸裁剪 · 透明或磨砂颜色随背景混合。记录源 CSS 半径、盒子尺寸、色值/透明度和滤镜。 |
| 文字宽度、自动高度、图表/虚拟列表、画布和拖拽距离 | 它们由内容、props、容器宽度、设备或用户输入计算。记录可辨认的档位、比例和固定上限 · 索引的「依内容/容器」表示没有提取到可作为该项基线的 px 值。 |
| 索引中的「见运行时」 | 该项可能引用共享模块、浏览器滚动、定时/数据、SVG 或 Canvas 逐帧计算。当前静态索引无法可靠归属时长或缓动，链接指向组件实现。只写时长的条目对应声明未同时给出可提取的缓动，实际以 Motion/CSS 或辅助函数配置为准。 |
| 声音的体感与时长 | 音效包可组合多个音色，播放还受 Web Audio 上下文和参数变化影响。个别时长仅在代码能定位 `defineSound.duration` 时记录。 |
| 实测覆盖范围 | 首页与 Button、Tabs、Switch、Prompt Input、Card 演示做了抽样。完整目录采用文档及源码交叉索引。键盘、触屏、断点和每个变体的浏览器行为均受具体演示配置影响。 |

[home]: https://beui.dev/
[theme]: https://beui.dev/theme.css
[guide]: https://beui.dev/docs/motion-patterns
[button-demo]: https://beui.dev/components/motion/button/base
[button-code]: https://beui.dev/r/button-base/raw
[button-reg]: https://beui.dev/r/button-base
[tabs-demo]: https://beui.dev/components/motion/tabs
[tabs]: https://beui.dev/r/tabs/raw
[switch-demo]: https://beui.dev/components/motion/switch
[switch]: https://beui.dev/r/switch/raw
[card-demo]: https://beui.dev/components/motion/card
[card-code]: https://beui.dev/r/card/raw
[prompt-demo]: https://beui.dev/components/agents/prompt-input
[prompt-code]: https://beui.dev/r/prompt-input/raw
[input]: https://beui.dev/r/input/raw
[alert]: https://beui.dev/r/alert/raw
[collapse]: https://beui.dev/r/collapsible/raw
[accordion]: https://beui.dev/r/bouncy-accordion/raw
[modal]: https://beui.dev/r/center-morph-modal/raw
[stream]: https://beui.dev/r/streaming-response/raw
[timeline]: https://beui.dev/r/timeline/raw

## 迁移应用方案

拾艺以浅色主题落地。品牌主色 `#603e59`、按压加深色 `#492f45`、主按钮字 `#fffdf8`、焦点 `#75466c` 取自已有拾艺主题。背景与组件层级采用下表的本地适配值。

| 优先级 / 模块 | 对应条目 | 站内落地及核对值 |
| --- | --- | --- |
| P0 · 主题和组件外壳 | V1、V2、L1、L3 | 页面 `#fcfcfc`，面板 `#ffffff`，分组 `#f5f5f5`，主文 `#171717`，次文 `#565458`，辅助字 `#656268`，边线 `#e3e0e4` / 1px，输入边线 `#90768a` / 1px。面板圆角 16px、特色面圆角 24px、次级字段圆角 12px。〔拾艺〕[色值](../src/theme-colors.css) · [组件变量](../src/beui/theme.css) |
| P0 · 站点导航 | I1、M2、L5 | 导航使用 2px 容器内距、4px 项距、16px 图标，操作高度至少 44px · 白色胶囊随当前链接移动，245 / 36 / 1.2，减少动态效果直接定位。站壳最大 1184px，32px 侧距下内容最多 1120px · ≤640px 时侧距 16px。〔拾艺〕[导航](../src/App.tsx) · [布局](../src/roadmap/roadmap.css) |
| P0 · 首页、Prompt Input、示例和路线列表 | V2、I1、M1、L2、L4 | 内容轴 896px · 标题 36–56px · 输入壳圆角 24px、横内距 24px，≤640px 时 16px。多行区 3–8 行 × 24px，即 72–192px。示例项最小高 44px，间距 8px，窄屏两列。列表行最小高 64px · 箭头悬停位移 3px / 180ms / EASE_OUT。按压缩放 0.97 / 120ms / EASE_OUT，常态切换 180ms / EASE_OUT。〔拾艺〕[首页布局](../src/roadmap/roadmap.css) · [输入计量](../src/beui/components/prompt-input.tsx) · [交互](../src/beui/interaction.css) |
| P1 · 路线总览、等级及编辑器 | V2、I1、M1、L3、L6 | 示例和自建路线的总览为 24px 圆角及 1px 边线，概览卡 16px 圆角、24px 内距，等级导航为 44px 胶囊。保留原生 disclosure，展开/收起用 200ms / EASE_OUT，内容透明度 0 ↔ 1 · 箭头以 180ms 旋转 180°。编辑器两面板外框和保存栏用 16px 圆角。〔拾艺〕[路线样式](../src/roadmap/roadmap.css) |
| P1 · 生成进度、提示、设置和确认框 | I1、M1、M3、L4 | 生成摘要 180ms / EASE_OUT，位移 4px → 0px、透明度 0 → 1。设置卡内距 16–24px、段内间距 12px。确认框最大宽 540px、圆角 24px · 背景 `rgb(23 23 23 / 42%)` + `blur(12px)` · 面板用 220ms / EASE_OUT、位移 8px → 0px、比例 0.98 → 1、透明度 0 → 1。投影 `0 1px 0 rgb(255 255 255 / 70%) inset, 0 24px 60px -24px rgb(23 23 23 / 35%)`。保留原生 Escape 与焦点返回。〔拾艺〕[主题](../src/beui/theme.css) · [动效](../src/beui/interaction.css) · [原生对话框](../src/beui/Dialog.tsx) |
| P2 · 课程卡与乐谱控件 | V1、V2、I1、M2 | 在现有课程可见性条件下，课程壳沿用 1060px 上限、卡片用 16px 圆角。播放器开关复用 800 / 80 / 4、0 ↔ 20px 滑块，减少动态效果为 0ms · Space 行为沿用站内适配。〔拾艺〕[课程外框](../src/roadmap/roadmap.css) · [Switch](../src/beui/components/motion/switch.tsx) |

### 验收记录

- 〔拾艺实测〕1280 × 720px 下，首页内容轴为 896px，输入框圆角 24px。点击示例会填入并聚焦文本框，切换设置后导航指示器跟到当前链接。
- 〔拾艺实测〕390 × 844px 下，三个导航项均高 44px，首页示例列宽均为 175px，页面滚动宽与可视宽均为 390px。示例路线可用 Enter 展开等级并进入详情。设置安装说明和示例等级的折叠内容计算时长均为 200ms。
- 〔拾艺计算〕正文对画布 17.47:1，次正文对分组底 6.87:1，辅助字对白色 6.00:1，按钮文字对主色 8.86:1，输入边线和焦点环对白色分别为 4.08:1 和 7.37:1。按 [主题色值](../src/theme-colors.css) 的 sRGB 相对亮度计算。
