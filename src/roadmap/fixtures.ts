import { ROADMAP_VERSION, type LegacyRoadmap, type Roadmap, type RoadmapDraftLevel } from './schema'

export const legacyRoadmap: LegacyRoadmap = {
  version: 1,
  title: '从零做一个个人网站',
  goal: '做出包含自我介绍、作品和联系方式的响应式网页，并验证手机和桌面都能使用。',
  sources: [
    { id: 'source-1', title: 'MDN · HTML 基础', url: 'https://developer.mozilla.org/zh-CN/docs/Learn_web_development/Getting_started/Your_first_website/Creating_the_content' },
    { id: 'source-2', title: 'MDN · CSS 布局', url: 'https://developer.mozilla.org/zh-CN/docs/Learn_web_development/Core/CSS_layout' },
  ],
  stages: [
    { id: 'foundation', title: '写出页面结构', nodes: [
      {
        id: 'html', title: 'HTML 语义结构', optional: false, prerequisites: [],
        outcome: '用合适的标签表达页面中的内容，而不是只改变外观。',
        exercise: '新建一个 HTML 文件，用主标题、段落和列表写一段自我介绍。',
        success: '不打开样式表，也能分辨页面标题、内容与列表。',
        review: '明天合上资料，从空白文件重新写出同样的结构。',
        resources: [{ sourceId: 'source-1', use: '先读标题、段落和列表的示例。' }],
      },
      {
        id: 'links', title: '图片和链接', optional: false, prerequisites: ['html'],
        outcome: '给网页添加带替代文字的图片，并用链接连接作品。', exercise: '插入一张图片和一条作品链接。', success: '图像不可用时仍能读懂它的用途。',
        review: '不看原文件，写一条带可读链接文字的锚点。', resources: [{ sourceId: 'source-1', use: '对照图片和超链接示例。' }],
      },
      {
        id: 'css', title: 'CSS 排版', optional: false, prerequisites: ['html'], outcome: '设置页面的字体、间距与内容宽度。', exercise: '用独立样式表限制段落宽度、统一标题间距。',
        success: '浏览器缩窄时没有横向滚动。', review: '下一次改页面前先说出各个间距用在哪。', resources: [{ sourceId: 'source-2', use: '参考布局的正常流。' }],
      },
    ] },
    { id: 'build', title: '完成网站', nodes: [
      {
        id: 'responsive', title: '响应式布局', optional: false, prerequisites: ['css', 'links'], outcome: '在不同屏幕上清楚展示同一份内容。', exercise: '让项目列表在桌面并排、在手机上下排列。',
        success: '宽度 390px 和 1440px 时，内容完整且键盘可以打开链接。', review: '第二天先用键盘测试，再用手机打开。', resources: [{ sourceId: 'source-2', use: '参考响应式布局章节。' }],
      },
      {
        id: 'grid', title: '试用 CSS 网格', optional: true, prerequisites: ['css'], outcome: '用 Grid 排列多个作品。', exercise: '把两个作品卡片放进同一网格。',
        success: '改变窗口宽度时，网格不会盖住文字。', review: '不看示例重写一遍列定义。', resources: [{ sourceId: 'source-2', use: '阅读网格基础。' }],
      },
    ] },
  ],
}

export const exampleRoadmap = {
  version: ROADMAP_VERSION,
  title: legacyRoadmap.title,
  goal: legacyRoadmap.goal,
  sources: legacyRoadmap.sources,
  stages: legacyRoadmap.stages.map(({ nodes, ...stage }) => ({
    ...stage,
    levels: nodes.map((node): RoadmapDraftLevel => ({
      ...node,
      modules: [{ id: 'learning', title: '学习要点', topics: [{ label: '阅读案例', detail: '阅读示例并解释它解决的问题。' }] }],
    })),
  })),
} satisfies Roadmap
