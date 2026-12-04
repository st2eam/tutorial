# 拾艺

拾艺是一个学习路线 PWA。输入学习目标后，拾艺会搜索资料、编排学习阶段，并给出先修要求、练习、完成标准和参考来源。课程入口目前隐藏，课程内容和已有进度仍保留。

## 本地运行

本地开发和 GitHub Pages 部署使用同一套静态前端。建议使用与部署流程一致的 Node.js 22 LTS（22.18 或更新版本）。

```bash
npm ci
npm run dev              # http://127.0.0.1:5173
npm test                 # 仅使用模拟响应，不调用计费 API
npm run build            # 构建 dist，预览与部署使用同一份产物
npm run preview          # http://127.0.0.1:4173
```

开发模式适合调试界面。验证安装和离线查看时，请先构建，再使用 `npm run preview`，因为 Service Worker 只在生产构建中注册。

## 使用学习路线

### 生成路线

1. 在首页输入学习目标，或点选一个示例再修改。也可以直接打开「AI 工程师学习路线」浏览示例。
2. 首次生成前，在「设置」的「DeepSeek API 密钥」区填写自己的密钥。由生成入口进入设置时，点击「保存并返回」会回到原页面。之后可在设置中更换密钥，或确认移除。 [获取 DeepSeek API 密钥](https://platform.deepseek.com/api_keys)
3. 点击「生成路线」。生成页依次显示搜索资料、编排路线和保存路线。搜索调用和 DeepSeek 返回的思考内容可展开查看。等级预览从上到下追加并自动跟随最新内容，向上回看时可点击「跳到最新」恢复跟随。
4. 生成通过校验后，完整路线直接显示在思考内容下方。可原地展开等级，也可进入路线详情。

密钥保存在当前浏览器的站点数据中，刷新后可继续使用。浏览器直接向 DeepSeek 发起搜索和模型请求，网页端的密钥通过「设置」配置。搜索和编排分别计费，取消操作可能已有用量。有权限的扩展或页面脚本可能读取密钥，请只在信任的站点填写密钥，并避免在学习目标或修改意见中输入个人敏感信息。

### 编辑路线和记录进度

- 在生成结果或已保存路线的总览中打开「编辑路线」。同一个窗口内可以手动修改路线名称、学习目标和阶段名称，也可切换到「AI 修正模块」。
- AI 修正时，先选择模块并填写修改意见，点击「重新生成模块」后可预览结果，点击「应用到模块」才会保存这次修正。切换编辑方式时，窗口内的草稿和预览会保留。
- 等级详情默认展开学习内容。在「编辑等级」中可手动修改当前等级的信息，或用 AI 修正当前等级的模块。标记完成后，路线总览会更新必修进度。

### 导入、导出与离线查看

- 首页「学习路线」区的「导出路线」会下载所有已保存路线及其完成进度。路线总览的「下载」用于备份单条路线。
- 点击「导入路线」可读取这两种 JSON 文件。导入后，新增路线会出现在首页列表。重复路线按 ID 跳过，已有记录继续保留。
- 自行生成和导入的路线保存在当前站点的 IndexedDB。示例路线供浏览。更换浏览器或站点地址（包括端口）时，可用 JSON 备份迁移路线。
- 在「设置」的「此设备」区可查看离线是否就绪，以及安装拾艺的方法。离线就绪后可查看已保存路线，生成和 AI 修正需要联网。

## 实现说明

生成时，浏览器整理学习目标中的空白字符，取前 128 个 Unicode 字符查询 DeepSeek Search，再把完整目标和筛选后的资料交给 `deepseek-flash`。路线生成和模块修正共用改编自 Humanizer-zh 的文案校对规则。模型响应经过数据校验后才可保存。如果模型输出不合法，应用会复用同一批检索资料，把具体校验问题交给模型并自动修正最多两次；仍不通过时显示最后一次校验的问题位置和原因。自动修正会发起额外模型请求，不会重复搜索。 [路线 SKILL](.agents/skills/learning-roadmap/SKILL.md) · [提示词实现](src/roadmap/generationPrompt.ts) · [Humanizer-zh](https://github.com/op7418/Humanizer-zh)

界面复用 beUI 的按钮、卡片、通知和表单组件。编辑与确认窗口使用原生 `dialog`，路线折叠和进度使用原生 `details` 与 `progress`。 [beUI 源码说明](src/beui/README.md) · [界面设计说明](DESIGN.md)

### 路线数据契约 v2

[Zod schema](src/roadmap/schema.ts) 是字段、类型和校验的唯一来源。模型输出 `title: string`、`goal: string` 和 `stages: Stage[]`，应用补上 `version: 2` 与 `sources: { id: string, title: string, url: string }[]`。阶段、等级、模块和主题按数组顺序展示，等级编号由前端从 0 推导。

- `Stage`：`id: string`、`title: string`、`levels: Level[]`。
- `Level`：`id: string`、`title: string`、`outcome: string`、`optional: boolean`、`prerequisites: string[]`（等级 ID）、`resources: { sourceId: string, use: string }[]`、`modules: Module[]`。AI 草稿还必须提供三个字符串：`exercise`、`success`、`review`。
- `Module`：`id: string`、`title: string`、`topics: { label: string, detail: string }[]`。AI 生成的等级至少有一个模块，每个模块至少有一个主题。

读取 v1 保存记录时，应用把原 `nodes` 转为 `levels`，保留 ID、学习进度和练习内容；修改或下载时使用 v2。颜色、图标和布局不属于数据契约，由两种路线共用的视图决定。

## GitHub Pages 部署

在仓库 Settings → Pages 中把 Build and deployment 的 Source 设为 **GitHub Actions**。推送到 `main` 或手动触发工作流后，GitHub Actions 会构建并发布 `dist`。线上和本地使用同一套路线生成入口和密钥设置。 [部署工作流](.github/workflows/deploy.yml)

## 添加课程

每个通用步骤课程是 `src/data/guided-courses/` 下的一个 TypeScript 文件；目录会自动发现课程。该文件导出课程分类、技能、标题、简介和步骤，字段与示例结构见[课程编写规范](docs/course-authoring.md)。

半音阶口琴课程入口为「技能 → 音乐 → 半音阶口琴 → 天空之城：开头乐句入门」。适用 C 调 12 孔标准独奏式排列，包含孔位对照、吹吸与推键、弱起、短句连接和录音自查八个步骤；每步提供简化练习与节拍器，进度与尤克里里课程独立保存。练习范围为开头三个教学小节，选音来自站内已有谱面，节奏仍待校对，不代表完整原曲教学。

尤克里里现在有两段原创互动练习：`#/workshop/original-fingerstyle-practice` 和 `#/workshop/original-singalong-practice`。点谱可查看动作并试听，练习可选择听示范、跟着练、自弹、慢速和循环。两份 MusicXML 由 `scripts/build-practice-scores.mjs` 生成，谱面和声音共用同一文件；乐句与教学提示位于 `src/data/interactive-course.ts`，进度独立保存并随第 3 版备份导出。旧版备份仍可导入。

原有七首尤克里里歌曲保留为旧版课程，继续使用 `src/data/course.ts`、`src/data/score-manifest.ts` 与 `public/scores/<song-id>.musicxml`。旧进度保留，不计入新版互动练习的掌握状态。新版《天空之城》完整独奏仍未启用：旧版 45 小节转录的音符和时值尚无可完整核对的旋律参考。新增或修改歌曲课程前，请先阅读[课程编写规范](docs/course-authoring.md)，并查看[歌曲来源核对记录](docs/song-source-audit.md)。

歌曲练习页可查看当前任务谱段或切换到完整课程曲谱，并使用试听、变速、循环小节和自动跟谱。《天空之城》有独立的 45 小节连续滚动曲谱页；详情页与练习页都提供入口。

开发或排查乐谱播放器时，可从 [alphaTab LLM Wiki](docs/alphatab-llm-wiki/README.md) 查阅上游文档索引、MusicXML / TAB 指南和项目适配示例。
