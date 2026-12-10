---
name: 拾艺
description: 用紧凑的学习入口和可操作的路径呈现课程与练习。
colors:
  paper: "#fcfcfc"
  surface: "#ffffff"
  surface-2: "#f5f5f5"
  ink: "#171717"
  muted: "#565458"
  primary: "#603e59"
  primary-dark: "#492f45"
  primary-soft: "#f1e8ef"
  line: "#e3e0e4"
  connector: "#90768a"
  control-border: "#90768a"
  focus: "#75466c"
  on-primary: "#fffdf8"
  success: "#236249"
  warning: "#76510f"
  danger: "#963c43"
typography:
  display:
    fontFamily: "Songti SC, Noto Serif SC, STSong, SimSun, serif"
    fontWeight: 650
    lineHeight: 1.21
    letterSpacing: "-.025em"
  body:
    fontFamily: "PingFang SC, Noto Sans SC, Microsoft YaHei, sans-serif"
rounded:
  inset-control: "6px"
  control: "8px"
  progress: "9px"
  course-link: "12px"
  panel: "16px"
  feature: "24px"
  pill: "9999px"
spacing:
  phone-gutter: "16px"
  desktop-gutter: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#fffdf8"
    rounded: "{rounded.pill}"
    height: "44px"
---

# Design System: 拾艺

## Overview

拾艺使用梅紫主操作色、衬线中文标题和中性表面。页顶导航用共享胶囊指示当前位置。组件参数与来源见 [BeUI 设计与动效规范](docs/beui-design-motion.md)。

## Colors

页面用 `#fcfcfc`，输入和面板用 `#ffffff`，分组用 `#f5f5f5`。主题变量集中在 `src/theme-colors.css`，beUI 通过 `src/beui/theme.css` 读取同一套配色。

| 场景 | 使用规则 |
| --- | --- |
| 页面、面板和文字 | `paper` / `surface` 区分层级；`ink` 用于正文，`muted` 和 `muted-2` 用于说明、计数及占位。 |
| 按钮、链接和选中状态 | 梅紫 `primary` 搭配 `on-primary` 作为实心主操作；链接使用 `primary` 或 `primary-dark`，浅色选中底使用 `primary-soft`。 |
| 边框和焦点 | `line` / `line-soft` 用于装饰分隔，`line-control` 用于依赖轮廓识别的输入；键盘焦点统一为 `focus`，强制配色沿用系统色。 |
| 状态提示 | 信息使用品牌色；成功、警告、错误各自使用深色前景和浅色背景，并沿用图标与文字。 |
| 路线阶段 | 七组分类色只用于阶段识别和对应标记，阶段文字和编号继续提供非颜色线索。示例和生成路线使用同一套色值。 |
| 品牌标识和浏览器外壳 | 页面 meta 与 PWA manifest 使用 `#603e59` 作为主题色，PWA 启动底色使用 `#fcfcfc`。 |

普通文字、占位和按钮标签按 4.5:1 核验，关键控件边界和焦点按 3:1 核验。装饰边线和禁用控件不作为识别状态的唯一线索。

## Typography

中文衬线用于页面、阶段和节点详情的标题；表单、控制项和正文使用系统无衬线。不加载远程字体，保证离线与系统回退。标题允许换行；详情正文用易扫读的短段落。

## Layout

路线页外框最大 1184px，首页与生成工作区内容最大 896px，课程页外框最大 1060px。桌面侧边距 32px，视口宽度不超过 640px 时为 16px。示例路线在 900px 起将阶段标题放到左栏，窄屏放在相应卡片上方。

## Elevation & Depth

常态卡片用 1px 边线和 16px 圆角。输入壳的阴影为 `0 1px 2px rgb(23 23 23 / 0.06)`。确认框用 24px 圆角，遮罩带 `blur(12px)`。

## Components

- **首页：** 目标输入、可点击示例和生成操作位于同一阅读轴。页面问题兼作输入的可访问名称，示例填入可编辑内容。下方的「学习路线」把已保存路线和示例放进同一列表，用进度或「示例」区分。课程区启用时复用列表行样式。
- **节点：** 用按钮打开详情；连线显示先修，详情提供文字版的可跳转先修项。完成或撤销需由学习者操作。
- **生成阶段：** 搜索、编排、保存放在同一进度区，当前状态和已用时放在阶段下方。搜索请求和思考文本各有折叠入口，开始输出时收起思考面板。实时预览按阶段归组，自动跟随到末尾，向上翻阅时可暂停跟随并跳回最新内容。正式路线在思考内容下方接替预览，保留等级详情。
- **路线编辑：** 生成结果、已保存总览和等级详情只在各自页顶提供一个编辑入口；路线信息、路线列表和阅读正文不放编辑按钮。进入编辑页后，桌面沿阶段和等级切换内容，手机在目录和当前表单间切换；草稿保留在当前浏览器，路线本身在点击保存后才更新。AI 修正模块在编辑页打开。
- **课程与曲谱：** 共享页顶导航和基本颜色，不改变谱面、播放控件或练习行为。
