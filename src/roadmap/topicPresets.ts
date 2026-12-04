const presetGroups = [
  // AI 智能体与工作流
  [
    '学习 MCP，做一个只读笔记查询工具',
    '构建 AI 智能体，让它调用工具并处理失败',
    '用 AI 做文献助手，输出可核查的引用',
    '学习结构化输出，把文本转成可验证的数据',
    '做一个带人工确认的 AI 工作流',
    '学习智能体记忆，让助手记住项目决策',
    '比较单智能体与多智能体的任务完成效果',
    '学习 AI 工具调用，做一个会查资料的助手',
  ],
  // AI 模型、检索与评测
  [
    '搭建 RAG 知识库，评测检索和引用准确率',
    '比较本地模型量化方案的速度和效果',
    '学习 LoRA 微调，做一个小数据实验',
    '用固定任务集比较推理模型的表现',
    '为 AI 应用设计一套可复跑的回归评测',
    '比较关键词检索、向量检索和混合检索',
    '练习读 AI 论文，复现一张实验结果图',
    '学习模型蒸馏，比较压缩前后的效果',
  ],
  // 多模态 AI 与创意工具
  [
    '用多模态模型给摄影作品生成图片描述',
    '用本地 AI 做相册语义搜索',
    '比较图像放大模型的细节和伪影',
    '用语音模型转写采访，核对时间戳和人名',
    '做一个看图点评助手，评估构图建议',
    '用图像生成模型做摄影布光参考',
    '学习音频识别，为乐器练习标出节拍',
    '用本地 AI 整理摄影笔记并保留来源',
  ],
  // 拍摄与用光
  [
    '练城市街拍，完成一组街区故事',
    '学习自然光人像，拍一组窗边肖像',
    '学习风光长曝光，拍一组海边日落',
    '练黑白摄影，用明暗讲一个故事',
    '拍一组抽象照片，练习线条和留白',
    '练蓝调时刻街拍，拍出城市层次',
    '学习逆光人像，保留轮廓和肤色',
    '练极简风光，用负空间组织画面',
  ],
  // 后期与作品编辑
  [
    '用 Lightroom 统一一组街拍的色调',
    '练 Photoshop 蒙版，精修一张人像',
    '学习黑白后期，让暗部保留细节',
    '学习照片编辑，从百张筛出九张',
    '做一本小画册，练习照片排序',
    '给摄影作品集策划一个专题页',
    '练习风光调色，保留日落的层次',
    '测试本地照片放大，对比细节和伪影',
  ],
  // 乐器演奏与录音
  [
    '练尤克里里指弹，完整弹一首曲子',
    '学半音阶口琴，吹一段连贯的旋律',
    '练吉他分解和弦，用节拍器弹稳一首歌',
    '学键盘伴奏，为一段旋律配和弦',
    '练尤克里里弹唱，解决换和弦时的停顿',
    '学口琴运舌和换气，录一段练习对比',
    '学习乐器录音，做一版干净的独奏小样',
    '练习听音，听辨并弹出一段短旋律',
  ],
] as const

const storageKey = 'shiyi:recent-topic-presets'

export function pickTopicPresets(previous: readonly string[] = []) {
  return presetGroups.map((group) => {
    const remaining = group.filter((topic) => !previous.includes(topic))
    const choices = remaining.length ? remaining : group
    return choices[Math.floor(Math.random() * choices.length)]
  })
}

export function initialTopicPresets() {
  try {
    const previous: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    return pickTopicPresets(Array.isArray(previous) ? previous : [])
  } catch {
    return pickTopicPresets()
  }
}

export function rememberTopicPresets(presets: readonly string[]) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(presets))
  } catch {
    // The suggestions still work when browser storage is unavailable.
  }
}
