---
name: 拾艺
description: 用紧凑的学习入口和可操作的路径呈现课程与练习。
colors:
  paper: "#f7f4f0"
  surface: "#fffdfa"
  ink: "#282029"
  muted: "#645864"
  primary: "#603e59"
  primary-dark: "#492f45"
  primary-soft: "#f1e8ef"
  line: "#d9cdd5"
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
  panel: "14px"
spacing:
  phone-gutter: "16px"
  desktop-gutter: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#fffdf8"
    rounded: "{rounded.control}"
    height: "44px"
---

# Design System: 拾艺

## Overview

保留拾艺原有标识、衬线标题和梅紫色系。新的页顶导航以同一条阅读轴串联学习路线和原有课程；内容靠位置、字号、留白和边线区分，不为每层信息加标签。

## Colors

暖纸色为背景，较亮的表面放输入、节点和面板。主题变量集中在 `src/theme-colors.css`，beUI 通过 `src/beui/theme.css` 读取同一套配色。

| 场景 | 使用规则 |
| --- | --- |
| 页面、面板和文字 | `paper` / `surface` 区分层级；`ink` 用于正文，`muted` 和 `muted-2` 用于说明、计数及占位。 |
| 按钮、链接和选中状态 | 梅紫 `primary` 搭配 `on-primary` 作为实心主操作；链接使用 `primary` 或 `primary-dark`，浅色选中底使用 `primary-soft`。 |
| 边框和焦点 | `line` / `line-soft` 用于装饰分隔，`line-control` 用于依赖轮廓识别的输入；键盘焦点统一为 `focus`，强制配色沿用系统色。 |
| 状态提示 | 信息使用品牌色；成功、警告、错误各自使用深色前景和浅色背景，并沿用图标与文字。 |
| 路线阶段 | 七组分类色只用于阶段识别和对应标记，阶段文字和编号继续提供非颜色线索。示例和生成路线使用同一套色值。 |
| 品牌标识和浏览器外壳 | 保留原有标识图稿；页面 meta 与 PWA manifest 使用与主题相同的梅紫和暖纸色。 |

普通文字、占位和按钮标签按 4.5:1 核验，关键控件边界和焦点按 3:1 核验。装饰边线和禁用控件不作为识别状态的唯一线索。

## Typography

中文衬线用于页面、阶段和节点详情的标题；表单、控制项和正文使用系统无衬线。不加载远程字体，保证离线与系统回退。标题允许换行；详情正文用易扫读的短段落。

## Layout

路线页面最大宽度 1200px，课程页面 1060px，首页输入和内容靠同一阅读轴。宽屏左侧显示按阶段分组的依赖图，右侧展开当前节点；低于 850px 在对应节点下就地展开，避免横向拖动。手机侧边距 16px，桌面 32px。

## Elevation & Depth

新页面以 1px 边线和背景色区分层级，不用大范围投影把同一组内容拆成浮层。

## Components

- **首页：** 目标输入、可点击示例和生成操作位于同一阅读轴。页面问题兼作输入的可访问名称，示例填入可编辑内容。下方的「学习路线」把已保存路线和示例放进同一列表，用进度或「示例」区分。课程区启用时复用列表行样式。
- **节点：** 用按钮打开详情；连线显示先修，详情提供文字版的可跳转先修项。完成或撤销需由学习者操作。
- **生成阶段：** 搜索、编排、保存放在同一进度区，当前状态和已用时放在阶段下方。搜索请求和思考文本各有折叠入口，开始输出时收起思考面板。实时预览按阶段归组，自动跟随到末尾，向上翻阅时可暂停跟随并跳回最新内容。正式路线在思考内容下方接替预览，保留等级详情。
- **路线编辑：** 生成结果、已保存总览和等级详情只在各自页顶提供一个编辑入口；路线信息、路线列表和阅读正文不放编辑按钮。进入编辑页后，桌面沿阶段和等级切换内容，手机在目录和当前表单间切换；草稿保留在当前浏览器，路线本身在点击保存后才更新。AI 修正模块在编辑页打开。
- **课程与曲谱：** 共享页顶导航和基本颜色，不改变谱面、播放控件或练习行为。
