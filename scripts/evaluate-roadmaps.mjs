// Dry run by default. No personal data or browser credentials are read.
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'

const topics = [
  '学 Python',
  '零基础，用 Python 把每周的 CSV 销售记录合并并找出重复行，不能上传文件',
  '熟悉 JavaScript，希望用 TypeScript 为一个现有前端项目添加静态类型检查',
  '只有手机，学习自然光人像，完成三张不同光线方向的照片',
  '已经会手动曝光，想用长曝光拍出夜间车流',
  '零基础学习尤克里里，每天只有 15 分钟，希望能弹唱一首简单的歌',
  '会吹基本单音，想用半音阶口琴练习换气和连奏',
  '英语基础一般，四周后需要用英语介绍自己的产品并回答问题',
  '学画画',
  '仅使用纸笔，学习两点透视并画出一条街道',
  '零基础，用 Excel 透视表整理月度家庭开销，不使用宏',
  '已学微积分，用图形和推导理解线性回归的最小二乘法',
]
const live = process.argv.includes('--live')
const key = process.env.DEEPSEEK_API_KEY
if (live && !key) throw new Error('缺少评测密钥，未发起请求。')
const server = await createServer({ configFile: false, envDir: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } })
try {
  const { requestRoadmap } = await server.ssrLoadModule('/src/roadmap/generationFlow.ts')
  const { newCheckpoint, checkpointSchema } = await server.ssrLoadModule('/src/roadmap/generationContracts.ts')
  const { requestBaseline } = await server.ssrLoadModule('/scripts/roadmapBaseline.ts')
  const { exampleRoadmap } = await server.ssrLoadModule('/src/roadmap/fixtures.ts')
  const { sources, stages, title, goal } = exampleRoadmap
  const outline = { title, goal, stages: stages.map(s => ({ ...s, levels: s.levels.map(l => ({
    id: l.id, title: l.title, outcome: l.outcome, optional: l.optional, prerequisites: l.prerequisites,
    sourceIds: l.resources.map(r => r.sourceId),
  })) })) }
  function mock(body) {
    if (body.query) return Response.json({ results: sources.map(s => ({ ...s, summary: '示例', snippet: '示例' })) })
    const input = JSON.parse(body.messages[1].content)
    const result = input.research ? { title, goal, stages }
      : input.roadmap ? { scores: { goal: 90, coverage: 90, sequence: 90, teaching: 90, practice: 90, assessment: 90, evidence: 90, concision: 90 }, issues: [] }
      : input.target ? { stages: stages.filter(s => s.id === input.target.id) }
      : input.outline ? { issues: [] }
      : input.candidates ? { sourceIds: sources.map(s => s.id), supplement: [] }
      : input.sources ? outline
      : { goal, background: '入门', constraints: [], assumptions: [], questions: [], queries: ['结构', '布局', '示例'] }
    const frame = (delta, finish_reason) => 'data: ' + JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] }) + '\n\n'
    return new Response(frame({ content: JSON.stringify(result) }, null) + frame({}, 'stop') + 'data: [DONE]\n\n',
      { headers: { 'Content-Type': 'text/event-stream' } })
  }
  const dir = 'node_modules/.tmp/roadmap-evaluation-' + Date.now()
  if (live) await mkdir(dir, { recursive: true })
  for (const [i, topic] of topics.entries()) {
    for (const mode of ['baseline', 'staged']) {
      const state = checkpointSchema.parse(newCheckpoint(topic))
      let requests = 0, searches = 0, reportedTokens = 0, metered = 0
      const accounting = []
      const request = async (url, init) => {
        requests++
        const body = JSON.parse(init.body)
        if (body.query) searches++
        if (!live) return mock(body)
        if (!body.query) {
          body.stream_options = { include_usage: true }
          init.body = JSON.stringify(body)
        }
        const response = await fetch(url, init)
        if (!body.query && response.ok) accounting.push(response.clone().text().then(text => {
          for (const line of text.split('\n')) {
            if (!line.startsWith('data:') || !line.includes('"usage"')) continue
            const total = JSON.parse(line.slice(5)).usage?.total_tokens
            if (typeof total === 'number') { reportedTokens += total; metered++; break }
          }
        }).catch(() => {}))
        return response
      }
      const apiKey = live ? key : 'mock'
      const signal = AbortSignal.timeout(30 * 60_000)
      let repairs = 0, structuralChecks = 0, reviews = 0
      const notify = event => {
        if (event.type === 'retry') repairs++
        if (event.type === 'step' && event.step === 'checking') structuralChecks++
        if (event.type === 'step' && event.step === 'reviewing') reviews++
      }
      const options = { key: apiKey, signal, state, request, notify, save: () => {} }
      const start = Date.now()
      let roadmap, failure
      try {
        if (mode === 'baseline') roadmap = await requestBaseline(apiKey, topic, signal, notify, request)
        else {
          roadmap = await requestRoadmap(options)
          if (!roadmap) {
            state.answers = []
            roadmap = await requestRoadmap(options)
          }
        }
      } catch (error) {
        if (!live) throw error
        failure = error.code ?? 'unavailable'
      }
      await Promise.all(accounting)
      const stats = { topic, mode, requests, searches, repairs, structuralChecks, reviews,
        firstPass: !!roadmap && !repairs && structuralChecks <= 1 && reviews <= 1, ms: Date.now() - start, failure,
        tokens: metered === requests - searches ? reportedTokens : null }
      if (live) {
        await writeFile(dir + '/' + (i + 1) + '-' + mode + '.json', JSON.stringify({ ...stats, roadmap, report: state.report }, null, 2))
        console.log(i + 1, mode, failure ?? '完成', requests)
        if (['unconfigured', 'rate_limit', 'balance', 'unavailable'].includes(failure)) throw new Error('评测已暂停。')
      } else if (!roadmap) throw new Error('模拟生成失败。')
    }
  }
  console.log(live ? dir : '12 组对照流程模拟通过，未调用外部 API，未评估教学质量。')
} finally { await server.close() }
