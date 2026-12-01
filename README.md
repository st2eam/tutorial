# 拾艺

一个给自己用的学习路线与课程 PWA。在本机输入学习目标，AI 先搜索学习资料，再按 [路线 SKILL](.agents/skills/learning-roadmap/SKILL.md) 组织阶段、先修、练习和来源。已有尤克里里与半音阶口琴课程仍可直接打开，不依赖 AI。

## 本地运行

需要 Node.js 22.18 或以上版本。先安装依赖：

```bash
npm ci
```

在一个终端运行 `npm run dev:api`，另一个运行 `npm run dev`，然后打开 **http://127.0.0.1:5173**。服务只监听本机，不供公网调用；没有密钥时仍可浏览已有课程和已保存的路线。

要生成路线，打开 **设置 → DeepSeek**，粘贴你的 [DeepSeek API 密钥](https://platform.deepseek.com/api_keys)，点击「保存密钥」。无需重启即可用于下一次生成。保存时不会向 DeepSeek 发请求，密钥是否有效在生成时确认。密钥仅保留在本机服务内存，可在设置中清除；浏览器刷新不影响，服务重启后需重新输入。

如需让密钥在重启后仍可用，也可在环境变量或项目根目录的 `.env` 中设置 `DEEPSEEK_API_KEY`（见 [.env.example](.env.example)），修改后重启 `npm run dev:api`。网页设置的密钥优先，清除后回退到环境变量。`.env` 不会被 Git 跟踪；不要使用 `VITE_` 前缀配置密钥。

生成时，服务先将目标的前 128 个 Unicode 字符作为查询发送给 DeepSeek Search API，再把完整目标和通过校验的搜索摘要交给启用思考模式的 `deepseek-flash` 编排。搜索和生成分别计费；请勿在目标中填写密钥或个人敏感信息。路线、资源和完成状态保存到当前浏览器的 IndexedDB，详情页可下载 JSON。连续使用同一网址：`localhost`、`127.0.0.1`、不同端口和 GitHub Pages 均有各自的浏览器存储，不会自动迁移；旧课程可用「设置」中的备份迁移，课程备份不包含生成路线。

```bash
npm test                 # 用测试数据验证，不调用计费 API
npm run build            # GitHub Pages 静态构建，不启用生成
npm run build:local      # 构建支持生成和离线缓存的本机生产版本
npm run preview          # http://127.0.0.1:4173；生成仍需 npm run dev:api
```

## GitHub Pages 部署

将项目推送到 GitHub 仓库的 `main` 分支，在仓库 Settings → Pages 中把 Build and deployment 的 Source 设为 **GitHub Actions**。`.github/workflows/deploy.yml` 会自动构建并发布 `dist`。

GitHub Pages 版本不提供 AI 生成。站内课程和练习在首次缓存后可离线使用；课程进度保存在当前浏览器，可在设置页导出或导入「拾艺」JSON 备份。

## 添加课程

每个通用步骤课程是 `src/data/guided-courses/` 下的一个 TypeScript 文件；目录会自动发现课程。该文件导出课程分类、技能、标题、简介和步骤，字段与示例结构见[课程编写规范](docs/course-authoring.md)。

半音阶口琴课程入口为「技能 → 音乐 → 半音阶口琴 → 天空之城：开头乐句入门」。适用 C 调 12 孔标准独奏式排列，包含孔位对照、吹吸与推键、弱起、短句连接和录音自查八个步骤；每步提供简化练习与节拍器，进度与尤克里里课程独立保存。练习范围为开头三个教学小节，选音来自站内已有谱面，节奏仍待校对，不代表完整原曲教学。

尤克里里现在有两段原创互动练习：`#/workshop/original-fingerstyle-practice` 和 `#/workshop/original-singalong-practice`。点谱可查看动作并试听，练习可选择听示范、跟着练、自弹、慢速和循环。两份 MusicXML 由 `scripts/build-practice-scores.mjs` 生成，谱面和声音共用同一文件；乐句与教学提示位于 `src/data/interactive-course.ts`，进度独立保存并随第 3 版备份导出。旧版备份仍可导入。

原有七首尤克里里歌曲保留为旧版课程，继续使用 `src/data/course.ts`、`src/data/score-manifest.ts` 与 `public/scores/<song-id>.musicxml`。旧进度保留，不计入新版互动练习的掌握状态。新版《天空之城》完整独奏仍未启用：旧版 45 小节转录的音符和时值尚无可完整核对的旋律参考。新增或修改歌曲课程前，请先阅读[课程编写规范](docs/course-authoring.md)，并查看[歌曲来源核对记录](docs/song-source-audit.md)。

歌曲练习页可查看当前任务谱段或切换到完整课程曲谱，并使用试听、变速、循环小节和自动跟谱。《天空之城》有独立的 45 小节连续滚动曲谱页；详情页与练习页都提供入口。

开发或排查乐谱播放器时，可从 [alphaTab LLM Wiki](docs/alphatab-llm-wiki/README.md) 查阅上游文档索引、MusicXML / TAB 指南和项目适配示例。
