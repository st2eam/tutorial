import { levelZeroModules } from './levelZeroData'
import { otherLevelData } from './otherLevelData'
import { ROADMAP_VERSION, type Roadmap } from './schema'

export interface ExampleLevel {
  number: number
  title: string
  description: string
}

export interface ExampleStage {
  title: string
  levels: ExampleLevel[]
}

// 拾艺原创示例：保留学习主题的先后顺序，内容和课程结构由本项目维护。
export const exampleStages: ExampleStage[] = [
  { title: '打好基础', levels: [
    { number: 0, title: '软件开发基本功', description: '从编程、接口与数据开始，完成一个可运行、可测试的服务。' },
    { number: 1, title: '认识语言模型', description: '理解模型的输入输出、能力边界，以及选择模型时需要考虑的问题。' },
    { number: 2, title: '连接模型与应用', description: '将模型调用接入程序，处理结构化输出、异常与多步骤流程。' },
    { number: 3, title: '设计清晰的提示', description: '通过任务说明、示例和约束，让模型输出更贴近实际需求。' },
  ] },
  { title: '连接知识', levels: [
    { number: 4, title: '构建知识检索', description: '整理资料、检索相关片段，并让回答能够回到依据。' },
  ] },
  { title: '让系统行动', levels: [
    { number: 5, title: '制作工具型智能体', description: '让模型在明确边界内选择工具、执行任务并处理失败。' },
    { number: 6, title: '管理上下文', description: '组织信息、压缩历史并管理状态，让长任务保持连贯。' },
  ] },
  { title: '质量与安全', levels: [
    { number: 7, title: '评估应用表现', description: '建立测试样本与评价标准，比较不同版本的实际表现。' },
    { number: 8, title: '保护应用与数据', description: '识别输入、权限和数据处理中的风险，设计分层防护。' },
  ] },
  { title: '走向生产', levels: [
    { number: 9, title: '设计完整系统', description: '结合用户需求，在质量、响应速度、成本与可靠性之间做取舍。' },
    { number: 10, title: '部署与持续运维', description: '建立发布、监控和回滚流程，让应用可以持续运行和改进。' },
    { number: 11, title: '选择托管能力', description: '比较托管模型与基础设施的能力、限制、成本和迁移需求。' },
  ] },
  { title: '拓展与实践', levels: [
    { number: 12, title: '处理图像与声音', description: '探索文本以外的输入输出，并检验多模态结果的可靠性。' },
    { number: 13, title: '模型适配与微调', description: '判断何时需要微调，准备数据并用对照实验验证效果。' },
    { number: 14, title: '完成综合项目', description: '将前面的技能组合成可运行的作品，记录设计和测试过程。' },
  ] },
  { title: '整理与表达', levels: [
    { number: 15, title: '复盘与技术表达', description: '围绕项目解释设计选择、排查过程和工程取舍。' },
  ] },
]

export const featuredRoadmap: Roadmap = {
  version: ROADMAP_VERSION,
  title: '从基础到生产环境，一步步掌握 AI 工程。',
  goal: '从软件工程基础出发，经过大语言模型、检索、智能体和生产部署，探索一条完整的 AI 工程学习路线。',
  sources: [],
  stages: exampleStages.map(({ title, levels }, stageIndex) => ({
    id: `stage-${stageIndex}`,
    title,
    levels: levels.map(({ number, title, description }) => ({
      id: `level-${number}`,
      title,
      outcome: description,
      optional: false,
      prerequisites: [],
      resources: [],
      modules: (number === 0 ? levelZeroModules : otherLevelData[number]).map(({ title, topics }, moduleIndex) => ({
        id: `module-${moduleIndex + 1}`,
        title,
        topics: topics.map(({ label, detail }) => ({ label, detail })),
      })),
    })),
  })),
}
