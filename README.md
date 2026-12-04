# 拾艺

一个学习路线与课程 PWA。输入学习目标后，先搜索学习资料，再按[路线 SKILL](.agents/skills/learning-roadmap/SKILL.md)编排阶段、先修、练习和来源。课程模块暂时隐藏，课程内容和已有进度保留。

## 本地运行

需要 Node.js 22.18 或以上版本安装依赖和构建，不需要运行应用后端：

```bash
npm ci
npm run dev              # http://127.0.0.1:5173
npm test                 # 仅使用模拟响应，不调用计费 API
npm run build            # 构建 dist，预览与部署使用同一份产物
npm run preview          # http://127.0.0.1:4173
```

## 界面组件

首页、路线总览与详情、生成页及设置页使用 beUI 的 Card、Button、ButtonLink、Input、Prompt Input 和 Alert。多行输入随内容增高，Enter 用于换行。编辑与删除确认使用 beUI Card 作为弹窗面板，浏览器的原生 `dialog` 管理背景交互、Escape 和焦点恢复。

页面导航保留 `nav` 与真实链接，以支持浏览器历史和当前页标识。路线折叠与进度分别使用原生 `details` 和 `progress`，保留键盘操作及辅助技术语义。生成阶段使用有序列表，短时通知和页面顶部的应用更新提示共用 Alert 样式。组件来源、主题映射和替代方案见 [beUI 源码说明](src/beui/README.md)。

## 生成路线

在 **设置 → DeepSeek** 中填写自己的 [DeepSeek API 密钥](https://platform.deepseek.com/api_keys)并点击「保存密钥」。密钥保存在当前浏览器的站点数据中，刷新或重新打开同一站点后会自动读取，可随时点击「清除密钥」删除。保存时无需联网，也不需要 `.env` 或内置公用密钥；生成路线时浏览器会直连 `https://api.deepseek.com`。有权限的扩展或页面脚本可能读取密钥，请只在信任的站点填写，不要在学习目标中填写密钥或个人敏感信息。

浏览器先将目标的前 128 个 Unicode 字符作为查询发给 DeepSeek Search，再把完整目标及筛选后的资料交给 `deepseek-flash`。编排时实时显示等级的学习成果、练习和达标标准；完整路线通过校验后才保存。搜索和编排分别计费，取消不保证撤销已产生的用量。

首页提供拾艺原创的 AI 工程师 16 级示例路线。示例与 AI 路线共用总览时间线、等级详情和模块折叠交互。示例不保存进度。自行生成的路线和完成状态存入当前浏览器的 IndexedDB；总览可编辑路线和阶段、下载 JSON 或在确认后删除路线，等级页可编辑学习内容并标记完成。不同域名和端口的浏览器存储不会自动迁移。恢复课程模块后，可在「设置」中导入和导出课程进度。

### 路线数据契约 v2

[Zod schema](src/roadmap/schema.ts) 是字段、类型和校验的唯一来源。模型输出 `title: string`、`goal: string` 和 `stages: Stage[]`，应用补上 `version: 2` 与 `sources: { id: string, title: string, url: string }[]`。阶段、等级、模块和主题按数组顺序展示，等级编号由前端从 0 推导。

- `Stage`：`id: string`、`title: string`、`levels: Level[]`。
- `Level`：`id: string`、`title: string`、`outcome: string`、`optional: boolean`、`prerequisites: string[]`（等级 ID）、`resources: { sourceId: string, use: string }[]`、`modules: Module[]`。AI 草稿还必须提供三个字符串：`exercise`、`success`、`review`。
- `Module`：`id: string`、`title: string`、`topics: { label: string, detail: string }[]`。AI 生成的等级至少有一个模块，每个模块至少有一个主题。

读取 v1 保存记录时，应用把原 `nodes` 转为 `levels`，保留 ID、学习进度和练习内容；修改或下载时使用 v2。颜色、图标和布局不属于数据契约，由两种路线共用的视图决定。

## GitHub Pages 部署

将项目推送到 GitHub 仓库的 `main` 分支，在仓库 Settings → Pages 中把 Build and deployment 的 Source 设为 **GitHub Actions**。[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) 会自动构建并发布 `dist`。线上与本地使用同一套路线生成入口和密钥设置。离线时仍可查看已保存路线；生成新路线需要联网。

## 添加课程

每个通用步骤课程是 `src/data/guided-courses/` 下的一个 TypeScript 文件；目录会自动发现课程。该文件导出课程分类、技能、标题、简介和步骤，字段与示例结构见[课程编写规范](docs/course-authoring.md)。

半音阶口琴课程入口为「技能 → 音乐 → 半音阶口琴 → 天空之城：开头乐句入门」。适用 C 调 12 孔标准独奏式排列，包含孔位对照、吹吸与推键、弱起、短句连接和录音自查八个步骤；每步提供简化练习与节拍器，进度与尤克里里课程独立保存。练习范围为开头三个教学小节，选音来自站内已有谱面，节奏仍待校对，不代表完整原曲教学。

尤克里里现在有两段原创互动练习：`#/workshop/original-fingerstyle-practice` 和 `#/workshop/original-singalong-practice`。点谱可查看动作并试听，练习可选择听示范、跟着练、自弹、慢速和循环。两份 MusicXML 由 `scripts/build-practice-scores.mjs` 生成，谱面和声音共用同一文件；乐句与教学提示位于 `src/data/interactive-course.ts`，进度独立保存并随第 3 版备份导出。旧版备份仍可导入。

原有七首尤克里里歌曲保留为旧版课程，继续使用 `src/data/course.ts`、`src/data/score-manifest.ts` 与 `public/scores/<song-id>.musicxml`。旧进度保留，不计入新版互动练习的掌握状态。新版《天空之城》完整独奏仍未启用：旧版 45 小节转录的音符和时值尚无可完整核对的旋律参考。新增或修改歌曲课程前，请先阅读[课程编写规范](docs/course-authoring.md)，并查看[歌曲来源核对记录](docs/song-source-audit.md)。

歌曲练习页可查看当前任务谱段或切换到完整课程曲谱，并使用试听、变速、循环小节和自动跟谱。《天空之城》有独立的 45 小节连续滚动曲谱页；详情页与练习页都提供入口。

开发或排查乐谱播放器时，可从 [alphaTab LLM Wiki](docs/alphatab-llm-wiki/README.md) 查阅上游文档索引、MusicXML / TAB 指南和项目适配示例。
